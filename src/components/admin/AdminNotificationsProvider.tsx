"use client";

import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
} from "react";
import { useRouter } from "next/navigation";
import { X, BellRing, ExternalLink } from "lucide-react";
import {
  playNotificationSound,
  unlockNotificationAudio,
} from "@/lib/notification-sound";

export interface AdminNotificationMeta {
  enquiryId?: string;
  enquiryNumber?: string;
  customerName?: string;
  customerPhone?: string;
  venueName?: string;
  eventType?: string;
  eventDate?: string;
  submittedAt?: string;
}

export interface AdminNotificationItem {
  id: string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: string;
  meta?: AdminNotificationMeta | null;
}

type PermissionState = NotificationPermission | "unsupported";
type ConnectionState = "connecting" | "connected" | "reconnecting";

interface AdminNotificationsContextValue {
  notifications: AdminNotificationItem[];
  unreadCount: number;
  unreadEnquiryCount: number;
  permissionState: PermissionState;
  soundEnabled: boolean;
  connectionState: ConnectionState;
  requestPermission: () => Promise<PermissionState>;
  sendTestNotification: () => Promise<void>;
  toggleSound: () => void;
  markAsRead: (id: string) => Promise<void>;
  markAllAsRead: () => Promise<void>;
  refreshNotifications: () => Promise<void>;
}

const AdminNotificationsContext =
  createContext<AdminNotificationsContextValue | null>(null);

const SEEN_STORAGE_KEY = "venuza_admin_seen_notifications_v1";
const SOUND_STORAGE_KEY = "venuza_admin_sound_enabled_v1";
const BROADCAST_CHANNEL_NAME = "venuza_admin_notifications_channel";

function getStoredSeenIds(): Set<string> {
  try {
    const raw = localStorage.getItem(SEEN_STORAGE_KEY);
    if (!raw) return new Set();
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? new Set(parsed) : new Set();
  } catch {
    return new Set();
  }
}

/**
 * Atomically claim a notification ID in localStorage so multiple open tabs
 * do not trigger duplicate desktop notifications or overlapping chimes.
 */
function claimNotificationForDesktop(notifId: string): boolean {
  try {
    const seen = getStoredSeenIds();
    if (seen.has(notifId)) return false;
    seen.add(notifId);
    const trimmed = Array.from(seen).slice(-120);
    localStorage.setItem(SEEN_STORAGE_KEY, JSON.stringify(trimmed));
    return true;
  } catch {
    return true;
  }
}

export function AdminNotificationsProvider({
  adminUser,
  children,
}: {
  adminUser: { id: string; role: string; name: string };
  children: React.ReactNode;
}) {
  const router = useRouter();
  const [notifications, setNotifications] = useState<AdminNotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [unreadEnquiryCount, setUnreadEnquiryCount] = useState(0);
  const [permissionState, setPermissionState] = useState<PermissionState>("default");
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [connectionState, setConnectionState] = useState<ConnectionState>("connecting");
  const [liveToast, setLiveToast] = useState<AdminNotificationItem | null>(null);

  const localSeenRef = useRef<Set<string>>(new Set());
  const soundEnabledRef = useRef(true);
  const lastCursorRef = useRef<string>(new Date(Date.now() - 2000).toISOString());
  const channelRef = useRef<BroadcastChannel | null>(null);
  const swRegRef = useRef<ServiceWorkerRegistration | null>(null);

  const isAdmin = adminUser?.role === "ADMIN";

  const refreshNotifications = useCallback(async () => {
    if (!isAdmin) return;
    try {
      const res = await fetch("/api/notifications?scope=ADMIN", { cache: "no-store" });
      if (!res.ok) return;
      const json = await res.json();
      if (json.success && json.data) {
        const list: AdminNotificationItem[] = json.data.notifications || [];
        setNotifications(list);
        setUnreadCount(json.data.unreadCount || 0);
        setUnreadEnquiryCount(
          json.data.unreadEnquiryCount ?? json.data.unreadCount ?? 0
        );
        list.forEach((n) => localSeenRef.current.add(n.id));
      }
    } catch {
      // Ignore network hiccup
    }
  }, [isAdmin]);

  const markAsRead = useCallback(async (id: string) => {
    if (!id) return;
    setNotifications((prev) => {
      const target = prev.find((n) => n.id === id);
      if (target && !target.isRead) {
        setUnreadCount((c) => Math.max(0, c - 1));
        if (target.meta?.enquiryId || target.link?.startsWith("/admin/enquiries")) {
          setUnreadEnquiryCount((c) => Math.max(0, c - 1));
        }
      }
      return prev.map((n) => (n.id === id ? { ...n, isRead: true } : n));
    });

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ id, scope: "ADMIN" }),
      });
      channelRef.current?.postMessage({ type: "MARK_READ", id });
    } catch {
      // Ignore
    }
  }, []);

  const markAllAsRead = useCallback(async () => {
    setUnreadCount(0);
    setUnreadEnquiryCount(0);
    setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));

    try {
      await fetch("/api/notifications", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ markAllAsRead: true, scope: "ADMIN" }),
      });
      channelRef.current?.postMessage({ type: "MARK_ALL_READ" });
    } catch {
      // Ignore
    }
  }, []);

  const requestPermission = useCallback(async (): Promise<PermissionState> => {
    if (typeof window === "undefined" || !("Notification" in window)) {
      setPermissionState("unsupported");
      return "unsupported";
    }
    try {
      unlockNotificationAudio();
      const result = await window.Notification.requestPermission();
      setPermissionState(result);
      return result;
    } catch {
      setPermissionState(window.Notification.permission);
      return window.Notification.permission;
    }
  }, []);

  const toggleSound = useCallback(() => {
    unlockNotificationAudio();
    setSoundEnabled((prev) => {
      const next = !prev;
      soundEnabledRef.current = next;
      try {
        localStorage.setItem(SOUND_STORAGE_KEY, String(next));
      } catch {}
      return next;
    });
  }, []);

  const navigateToEnquiry = useCallback(
    (payload: AdminNotificationItem) => {
      const enquiryId = payload.meta?.enquiryId;
      const enquiryNumber = payload.meta?.enquiryNumber;
      const targetUrl =
        payload.link ||
        (enquiryId
          ? `/admin/enquiries?highlight=${encodeURIComponent(enquiryId)}${
              enquiryNumber ? `&search=${encodeURIComponent(enquiryNumber)}` : ""
            }`
          : "/admin/enquiries");

      if (!payload.isRead) {
        markAsRead(payload.id);
      }
      setLiveToast(null);
      router.push(targetUrl);
    },
    [markAsRead, router]
  );

  const showDesktopNotification = useCallback(
    async (payload: AdminNotificationItem) => {
      if (typeof window === "undefined" || !("Notification" in window)) return;
      if (window.Notification.permission !== "granted") return;

      const meta = payload.meta || {};
      const formattedEventDate = meta.eventDate
        ? new Date(meta.eventDate).toLocaleDateString("en-IN", {
            day: "numeric",
            month: "short",
            year: "numeric",
          })
        : "Not specified";
      const formattedTime = meta.submittedAt
        ? new Date(meta.submittedAt).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          })
        : new Date(payload.createdAt).toLocaleTimeString("en-IN", {
            hour: "2-digit",
            minute: "2-digit",
          });

      const title = payload.title || "🔔 New Venue Inquiry Received!";
      const bodyLines = [
        `Customer: ${meta.customerName || "New Customer"} (${meta.customerPhone || "No phone"})`,
        `Venue: ${meta.venueName || "Venuza Venue"}`,
        `Event: ${meta.eventType || "Celebration"} • ${formattedEventDate}`,
        `Submitted: ${formattedTime}`,
      ];
      const targetUrl =
        payload.link ||
        (meta.enquiryId
          ? `/admin/enquiries?highlight=${encodeURIComponent(meta.enquiryId)}${
              meta.enquiryNumber ? `&search=${encodeURIComponent(meta.enquiryNumber)}` : ""
            }`
          : "/admin/enquiries");

      const notifOptions: NotificationOptions = {
        body: bodyLines.join("\n"),
        icon: "/images/venuza-icon.png",
        badge: "/images/venuza-icon.png",
        tag: `venuza-enquiry-${meta.enquiryId || payload.id}`,
        requireInteraction: false,
        data: { url: targetUrl },
      };

      try {
        // Prefer Service Worker registration.showNotification for reliable OS System Notification Center banners
        const swReg =
          swRegRef.current ||
          ("serviceWorker" in navigator
            ? await navigator.serviceWorker.getRegistration("/admin/")
            : null);

        if (swReg && typeof swReg.showNotification === "function") {
          await swReg.showNotification(title, notifOptions);
          return;
        }
      } catch {
        // Fallback cleanly to standard window.Notification below
      }

      try {
        const desktopNotif = new window.Notification(title, notifOptions);

        desktopNotif.onclick = () => {
          try {
            window.focus();
          } catch {}
          desktopNotif.close();
          navigateToEnquiry(payload);
        };
      } catch (err) {
        console.warn("[AdminNotifications] OS system notification failed:", err);
      }
    },
    [navigateToEnquiry]
  );

  const sendTestNotification = useCallback(async () => {
    unlockNotificationAudio();
    let perm: PermissionState = permissionState;
    if (perm === "default") {
      perm = await requestPermission();
    }

    const samplePayload: AdminNotificationItem = {
      id: `test-${Date.now()}`,
      title: "🔔 New Venue Inquiry Received!",
      message: "Test Customer (+91 98765 43210) inquired about Royal Celebration Mandap.",
      link: "/admin/enquiries",
      isRead: false,
      createdAt: new Date().toISOString(),
      meta: {
        customerName: "Test Customer",
        customerPhone: "+91 98765 43210",
        venueName: "Royal Celebration Mandap",
        eventType: "Marriage",
        eventDate: new Date().toISOString(),
        submittedAt: new Date().toISOString(),
      },
    };

    if (perm === "granted") {
      await showDesktopNotification(samplePayload);
    }
    if (soundEnabledRef.current) {
      playNotificationSound();
    }
    setLiveToast(samplePayload);
  }, [permissionState, requestPermission, showDesktopNotification]);

  const handleIncomingNotification = useCallback(
    (payload: AdminNotificationItem, fromBroadcast = false) => {
      if (!payload?.id) return;
      if (localSeenRef.current.has(payload.id)) return;
      localSeenRef.current.add(payload.id);

      if (payload.createdAt) {
        const ts = Date.parse(payload.createdAt);
        if (!Number.isNaN(ts) && ts > Date.parse(lastCursorRef.current)) {
          lastCursorRef.current = payload.createdAt;
        }
      }

      // Update local state in every tab
      setNotifications((prev) => {
        if (prev.some((n) => n.id === payload.id)) return prev;
        return [payload, ...prev].slice(0, 30);
      });
      setUnreadCount((c) => c + 1);
      setUnreadEnquiryCount((c) => c + 1);
      setLiveToast(payload);

      // Notify live /admin/enquiries page if mounted
      if (typeof window !== "undefined") {
        window.dispatchEvent(
          new CustomEvent("venuza:new-enquiry", { detail: payload })
        );
      }

      // Only one tab fires the OS Desktop Notification & sound chime
      if (!fromBroadcast) {
        const isFirstClaim = claimNotificationForDesktop(payload.id);
        if (isFirstClaim) {
          showDesktopNotification(payload);
          if (soundEnabledRef.current) {
            playNotificationSound();
          }
          channelRef.current?.postMessage({ type: "NEW_INQUIRY", payload });
        }
      }
    },
    [showDesktopNotification]
  );

  // Initialize sound preference, permission prompt after admin login, and audio unlock
  useEffect(() => {
    if (!isAdmin || typeof window === "undefined") return;

    try {
      const savedSound = localStorage.getItem(SOUND_STORAGE_KEY);
      if (savedSound !== null) {
        const enabled = savedSound === "true";
        setSoundEnabled(enabled);
        soundEnabledRef.current = enabled;
      }
    } catch {}

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw-admin.js", { scope: "/admin/" })
        .then((reg) => {
          swRegRef.current = reg;
        })
        .catch(() => {});
    }

    if ("Notification" in window) {
      setPermissionState(window.Notification.permission);
      if (window.Notification.permission === "default") {
        window.Notification.requestPermission()
          .then((res) => setPermissionState(res))
          .catch(() => {});
      }
    } else {
      setPermissionState("unsupported");
    }

    const handleUserGesture = () => unlockNotificationAudio();
    window.addEventListener("pointerdown", handleUserGesture, { once: true });
    return () => {
      window.removeEventListener("pointerdown", handleUserGesture);
    };
  }, [isAdmin]);

  // Auto-hide toast after 9 seconds
  useEffect(() => {
    if (!liveToast) return;
    const timer = setTimeout(() => setLiveToast(null), 9000);
    return () => clearTimeout(timer);
  }, [liveToast]);

  // Multi-tab BroadcastChannel + Initial fetch + Authenticated SSE Stream with Reconnect
  useEffect(() => {
    if (!isAdmin) return;

    refreshNotifications();

    if (typeof BroadcastChannel !== "undefined") {
      const bc = new BroadcastChannel(BROADCAST_CHANNEL_NAME);
      channelRef.current = bc;
      bc.onmessage = (event) => {
        const msg = event.data;
        if (!msg) return;
        if (msg.type === "NEW_INQUIRY" && msg.payload) {
          handleIncomingNotification(msg.payload, true);
        } else if (msg.type === "MARK_READ" && msg.id) {
          setNotifications((prev) =>
            prev.map((n) => (n.id === msg.id ? { ...n, isRead: true } : n))
          );
          refreshNotifications();
        } else if (msg.type === "MARK_ALL_READ") {
          setUnreadCount(0);
          setUnreadEnquiryCount(0);
          setNotifications((prev) => prev.map((n) => ({ ...n, isRead: true })));
        }
      };
    }

    let eventSource: EventSource | null = null;
    let reconnectTimer: ReturnType<typeof setTimeout> | null = null;
    let retryAttempt = 0;
    let disposed = false;

    const connectSSE = () => {
      if (disposed) return;
      setConnectionState(retryAttempt === 0 ? "connecting" : "reconnecting");

      const streamUrl = `/api/admin/notifications/stream?since=${encodeURIComponent(
        lastCursorRef.current
      )}`;
      const es = new EventSource(streamUrl);
      eventSource = es;

      es.addEventListener("connected", () => {
        retryAttempt = 0;
        setConnectionState("connected");
      });

      es.addEventListener("new_inquiry", (e: MessageEvent) => {
        try {
          const payload: AdminNotificationItem = JSON.parse(e.data);
          handleIncomingNotification(payload, false);
        } catch (err) {
          console.warn("[AdminNotifications] Failed to parse SSE event:", err);
        }
      });

      es.onerror = () => {
        es.close();
        if (disposed) return;
        setConnectionState("reconnecting");
        retryAttempt += 1;
        const delayMs = Math.min(30000, 2000 * Math.pow(2, Math.min(retryAttempt - 1, 4)));
        reconnectTimer = setTimeout(connectSSE, delayMs);
      };
    };

    connectSSE();

    return () => {
      disposed = true;
      if (reconnectTimer) clearTimeout(reconnectTimer);
      if (eventSource) eventSource.close();
      if (channelRef.current) {
        channelRef.current.close();
        channelRef.current = null;
      }
    };
  }, [isAdmin, refreshNotifications, handleIncomingNotification]);

  return (
    <AdminNotificationsContext.Provider
      value={{
        notifications,
        unreadCount,
        unreadEnquiryCount,
        permissionState,
        soundEnabled,
        connectionState,
        requestPermission,
        sendTestNotification,
        toggleSound,
        markAsRead,
        markAllAsRead,
        refreshNotifications,
      }}
    >
      {children}

      {/* Floating In-App Live Alert Toast */}
      {liveToast && (
        <div className="fixed bottom-5 right-5 z-50 max-w-sm w-[calc(100vw-2.5rem)] bg-white border-2 border-brand-500 rounded-2xl shadow-2xl p-4 animate-in slide-in-from-bottom-5 duration-200">
          <div className="flex items-start gap-3">
            <div className="w-10 h-10 rounded-xl bg-brand-50 border border-brand-100 flex items-center justify-center shrink-0">
              <BellRing className="w-5 h-5 text-brand-600 animate-bounce" />
            </div>
            <div className="flex-1 min-w-0">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-extrabold text-brand-600 uppercase tracking-wide">
                  New Venue Inquiry
                </span>
                <button
                  onClick={() => setLiveToast(null)}
                  className="text-gray-400 hover:text-gray-600 p-0.5 rounded"
                  aria-label="Dismiss notification"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>
              <p className="text-sm font-bold text-gray-900 mt-0.5 truncate">
                {liveToast.meta?.customerName || "Customer"} •{" "}
                {liveToast.meta?.customerPhone}
              </p>
              <p className="text-xs text-gray-600 mt-0.5 truncate">
                {liveToast.meta?.venueName} ({liveToast.meta?.eventType})
              </p>
              {liveToast.meta?.eventDate && (
                <p className="text-[11px] text-gray-500 mt-0.5">
                  Event Date:{" "}
                  {new Date(liveToast.meta.eventDate).toLocaleDateString("en-IN", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  })}
                </p>
              )}
              <button
                onClick={() => navigateToEnquiry(liveToast)}
                className="mt-2.5 inline-flex items-center gap-1.5 px-3 py-1.5 bg-brand-500 hover:bg-brand-600 text-white rounded-lg text-xs font-bold transition-colors"
              >
                <span>Open & Highlight Inquiry</span>
                <ExternalLink className="w-3.5 h-3.5" />
              </button>
            </div>
          </div>
        </div>
      )}
    </AdminNotificationsContext.Provider>
  );
}

export function useAdminNotifications() {
  const ctx = useContext(AdminNotificationsContext);
  if (!ctx) {
    throw new Error(
      "useAdminNotifications must be used inside AdminNotificationsProvider"
    );
  }
  return ctx;
}
