import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Notification } from "@/models";
import { getCurrentUser } from "@/lib/auth";

function buildNotificationQuery(
  currentUser: { id: string; _id?: string; role: string },
  scopeRole?: string | null
) {
  const userIds = [currentUser.id, currentUser._id].filter(Boolean) as string[];
  const effectiveRole =
    currentUser.role === "ADMIN" &&
    (scopeRole === "ADMIN" || scopeRole === "VENUE_OWNER" || scopeRole === "CUSTOMER")
      ? scopeRole
      : currentUser.role;

  if (effectiveRole === "ADMIN") {
    return {
      role: "ADMIN",
      $or: [
        { userId: { $in: userIds } },
        { userId: null },
        { userId: { $exists: false } },
      ],
    };
  }

  return {
    role: effectiveRole,
    userId: { $in: userIds },
  };
}

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json({
        success: true,
        data: { notifications: [], unreadCount: 0, unreadEnquiryCount: 0 },
      });
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const scopeRole = searchParams.get("scope");
    const query = buildNotificationQuery(currentUser, scopeRole);

    const notifications = await Notification.find(query)
      .sort({ createdAt: -1 })
      .limit(20)
      .lean();

    const unreadCount = await Notification.countDocuments({
      ...query,
      isRead: false,
    });

    const unreadEnquiryCount =
      currentUser.role === "ADMIN" && (!scopeRole || scopeRole === "ADMIN")
        ? await Notification.countDocuments({
            $and: [
              query,
              { isRead: false },
              {
                $or: [
                  { "meta.enquiryId": { $exists: true } },
                  { link: { $regex: "^/admin/enquiries" } },
                ],
              },
            ],
          })
        : 0;

    const formattedNotifications = notifications.map((n: any) => ({
      ...n,
      id: n._id,
    }));

    return NextResponse.json({
      success: true,
      data: { notifications: formattedNotifications, unreadCount, unreadEnquiryCount },
    });
  } catch (error) {
    console.error("GET /api/notifications error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch notifications" } },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Not authenticated" } },
        { status: 401 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const { id, markAllAsRead, scope } = body;
    const scopeQuery = buildNotificationQuery(currentUser, scope);

    if (markAllAsRead) {
      await Notification.updateMany(scopeQuery, { $set: { isRead: true } });
    } else if (id) {
      await Notification.updateOne(
        {
          $and: [{ $or: [{ _id: id }, { id }] }, scopeQuery],
        },
        { $set: { isRead: true } }
      );
    }

    return NextResponse.json({ success: true, message: "Notifications updated" });
  } catch (error) {
    console.error("PATCH /api/notifications error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update notifications" } },
      { status: 500 }
    );
  }
}
