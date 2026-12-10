import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { connectMongo } from "@/lib/mongodb";
import { Notification } from "@/models";
import {
  subscribeAdminInquiryNotifications,
  AdminInquiryNotificationPayload,
} from "@/lib/admin-events";

export const dynamic = "force-dynamic";
export const runtime = "nodejs";

export async function GET(request: Request) {
  const user = await getCurrentUser();

  if (!user) {
    return NextResponse.json(
      { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
      { status: 401 }
    );
  }

  if (user.role !== "ADMIN") {
    return NextResponse.json(
      { success: false, error: { code: "FORBIDDEN", message: "Admin access required" } },
      { status: 403 }
    );
  }

  const { searchParams } = new URL(request.url);
  const sinceParam = searchParams.get("since");
  const lastEventId = request.headers.get("last-event-id");

  let cursorTime = Date.now() - 2000;
  if (sinceParam) {
    const parsed = Date.parse(sinceParam);
    if (!Number.isNaN(parsed)) {
      cursorTime = parsed;
    }
  }

  const encoder = new TextEncoder();
  const sentIds = new Set<string>();
  if (lastEventId) {
    sentIds.add(lastEventId);
  }

  let closed = false;
  let unsubscribeBus: (() => void) | null = null;
  let pollInterval: ReturnType<typeof setInterval> | null = null;
  let keepaliveInterval: ReturnType<typeof setInterval> | null = null;

  const cleanup = () => {
    if (closed) return;
    closed = true;
    if (unsubscribeBus) {
      unsubscribeBus();
      unsubscribeBus = null;
    }
    if (pollInterval) {
      clearInterval(pollInterval);
      pollInterval = null;
    }
    if (keepaliveInterval) {
      clearInterval(keepaliveInterval);
      keepaliveInterval = null;
    }
  };

  const stream = new ReadableStream<Uint8Array>({
    async start(controller) {
      const sendRaw = (chunk: string) => {
        if (closed) return;
        try {
          controller.enqueue(encoder.encode(chunk));
        } catch {
          cleanup();
        }
      };

      const pushNotification = (payload: AdminInquiryNotificationPayload) => {
        if (closed || !payload?.id) return;
        if (sentIds.has(payload.id)) return;
        sentIds.add(payload.id);

        const ts = Date.parse(payload.createdAt);
        if (!Number.isNaN(ts) && ts > cursorTime) {
          cursorTime = ts;
        }

        sendRaw(
          `id: ${payload.id}\nevent: new_inquiry\ndata: ${JSON.stringify(payload)}\n\n`
        );
      };

      // Initial handshake event
      sendRaw(
        `event: connected\ndata: ${JSON.stringify({
          ok: true,
          serverTime: new Date().toISOString(),
        })}\n\n`
      );

      // 1. Instant same-instance EventBus push
      unsubscribeBus = subscribeAdminInquiryNotifications((payload) => {
        pushNotification(payload);
      });

      // 2. Cross-instance MongoDB poll fallback (for serverless/multi-worker production)
      const checkNewInquiries = async () => {
        if (closed) return;
        try {
          const conn = await connectMongo();
          if (!conn) return;

          const adminUserIds = [user.id, user._id].filter(Boolean) as string[];
          const docs = await Notification.find({
            role: "ADMIN",
            $or: [
              { userId: { $in: adminUserIds } },
              { userId: null },
              { userId: { $exists: false } },
            ],
            createdAt: { $gt: new Date(cursorTime) },
            "meta.enquiryId": { $exists: true },
          })
            .sort({ createdAt: 1 })
            .limit(20)
            .lean();

          for (const doc of docs as any[]) {
            const id = String(doc._id);
            const createdAtIso = new Date(doc.createdAt).toISOString();
            pushNotification({
              id,
              title: doc.title,
              message: doc.message,
              link: doc.link || "/admin/enquiries",
              isRead: Boolean(doc.isRead),
              createdAt: createdAtIso,
              meta: {
                enquiryId: doc.meta?.enquiryId || "",
                enquiryNumber: doc.meta?.enquiryNumber || "",
                customerName: doc.meta?.customerName || "",
                customerPhone: doc.meta?.customerPhone || "",
                venueName: doc.meta?.venueName || "",
                eventType: doc.meta?.eventType || "",
                eventDate: doc.meta?.eventDate || createdAtIso,
                submittedAt: doc.meta?.submittedAt || createdAtIso,
              },
            });
          }
        } catch (err) {
          console.warn("[Admin SSE] Poll error:", err);
        }
      };

      // Run one immediate catch-up check (e.g. if reconnecting with ?since=)
      await checkNewInquiries();

      pollInterval = setInterval(checkNewInquiries, 2500);
      keepaliveInterval = setInterval(() => {
        sendRaw(`: keepalive ${Date.now()}\n\n`);
      }, 15000);

      request.signal.addEventListener("abort", () => {
        cleanup();
        try {
          controller.close();
        } catch {}
      });
    },
    cancel() {
      cleanup();
    },
  });

  return new Response(stream, {
    headers: {
      "Content-Type": "text/event-stream; charset=utf-8",
      "Cache-Control": "no-cache, no-transform",
      Connection: "keep-alive",
      "X-Accel-Buffering": "no",
    },
  });
}
