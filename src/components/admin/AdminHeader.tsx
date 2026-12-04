"use client";

import { useState } from "react";
import Link from "next/link";
import {
  Menu,
  Bell,
  Shield,
  ExternalLink,
  Volume2,
  VolumeX,
  BellRing,
} from "lucide-react";
import { useAdminNotifications } from "./AdminNotificationsProvider";

interface AdminHeaderProps {
  onToggleSidebar: () => void;
  adminUser: {
    id: string;
    name: string;
    email: string;
    role: string;
  };
}

export default function AdminHeader({ onToggleSidebar, adminUser }: AdminHeaderProps) {
  const [showNotifications, setShowNotifications] = useState(false);
  const {
    notifications,
    unreadCount,
    permissionState,
    soundEnabled,
    connectionState,
    requestPermission,
    sendTestNotification,
    toggleSound,
    markAsRead,
    markAllAsRead,
  } = useAdminNotifications();

  return (
    <header className="sticky top-0 z-30 h-16 bg-white border-b border-gray-100 flex items-center justify-between px-4 sm:px-6">
      {/* Left side: Hamburger on mobile + Title */}
      <div className="flex items-center gap-3">
        <button
          onClick={onToggleSidebar}
          className="lg:hidden p-2 rounded-xl text-gray-600 hover:text-gray-900 hover:bg-gray-100"
          aria-label="Toggle Navigation"
        >
          <Menu className="w-5 h-5" />
        </button>
        <div className="hidden sm:block">
          <div className="flex items-center gap-2">
            <h1 className="text-sm font-bold text-gray-900">Platform Management System</h1>
            <span
              className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-semibold border ${
                connectionState === "connected"
                  ? "bg-emerald-50 text-emerald-700 border-emerald-200"
                  : "bg-amber-50 text-amber-700 border-amber-200"
              }`}
              title="Real-time Inquiry Alert Stream Status"
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  connectionState === "connected"
                    ? "bg-emerald-500 animate-pulse"
                    : "bg-amber-500 animate-ping"
                }`}
              />
              {connectionState === "connected" ? "Live Alerts" : "Reconnecting"}
            </span>
          </div>
          <p className="text-[11px] text-gray-500">
            Eastern India Event Discovery &amp; Internal Booking ERP
          </p>
        </div>
      </div>

      {/* Right side: Permission CTA, Test System Alert, Sound Toggle, Public Site Link, Notifications, Profile */}
      <div className="flex items-center gap-2 sm:gap-3">
        {permissionState === "default" && (
          <button
            onClick={requestPermission}
            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold bg-amber-50 text-amber-800 hover:bg-amber-100 border border-amber-200 transition-colors animate-pulse"
            title="Allow browser & OS system notifications for new venue inquiries"
          >
            <BellRing className="w-3.5 h-3.5 text-amber-600" />
            <span>Enable System Alerts</span>
          </button>
        )}
        {permissionState === "denied" && (
          <span
            className="hidden md:inline-flex items-center gap-1 px-2.5 py-1 rounded-xl text-[11px] font-semibold bg-rose-50 text-rose-700 border border-rose-200"
            title="Click the lock/settings icon in your browser address bar and allow Notifications for this site"
          >
            System Alerts Blocked (Check Browser Settings)
          </span>
        )}

        <button
          onClick={toggleSound}
          className={`p-2 rounded-xl transition-colors ${
            soundEnabled
              ? "text-gray-600 hover:text-brand-600 hover:bg-gray-50"
              : "text-gray-400 bg-gray-100 hover:text-gray-600"
          }`}
          title={soundEnabled ? "Notification sound enabled (click to mute)" : "Notification sound muted (click to enable)"}
          aria-label="Toggle notification sound"
        >
          {soundEnabled ? <Volume2 className="w-4 h-4" /> : <VolumeX className="w-4 h-4" />}
        </button>

        {/* Link to public website */}
        <Link
          href="/"
          target="_blank"
          className="hidden md:flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-semibold text-gray-600 hover:text-brand-600 hover:bg-gray-50 border border-gray-200 transition-colors"
        >
          <span>Live Customer Website</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </Link>

        {/* Notifications Dropdown */}
        <div className="relative">
          <button
            onClick={() => setShowNotifications(!showNotifications)}
            className="p-2 rounded-xl text-gray-600 hover:text-brand-600 hover:bg-gray-50 relative transition-colors"
            title="Notifications"
            aria-label="Open notifications"
          >
            <Bell className="w-5 h-5" />
            {unreadCount > 0 && (
              <span className="absolute top-1 right-1 min-w-[16px] h-4 px-1 bg-brand-500 text-white rounded-full text-[10px] font-bold flex items-center justify-center ring-2 ring-white">
                {unreadCount > 99 ? "99+" : unreadCount}
              </span>
            )}
          </button>

          {showNotifications && (
            <div className="absolute right-0 mt-2 w-80 sm:w-96 bg-white rounded-2xl shadow-xl border border-gray-100 py-3 z-50 animate-in fade-in slide-in-from-top-2 duration-150">
              <div className="px-4 pb-2.5 border-b border-gray-100 flex items-center justify-between gap-2">
                <div>
                  <span className="text-xs font-bold text-gray-900 block">
                    Admin Notifications
                  </span>
                  <span className="text-[10px] text-gray-400">
                    System alerts:{" "}
                    {permissionState === "granted"
                      ? "Active (OS + Sound)"
                      : permissionState === "denied"
                      ? "Blocked in browser settings"
                      : permissionState === "unsupported"
                      ? "Not supported"
                      : "Click Enable to allow"}
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    onClick={sendTestNotification}
                    className="text-[11px] px-2 py-0.5 rounded-md bg-gray-100 hover:bg-gray-200 text-gray-700 font-semibold"
                    title="Trigger a test OS system notification & chime"
                  >
                    Test Alert
                  </button>
                  {permissionState === "default" && (
                    <button
                      onClick={requestPermission}
                      className="text-[11px] px-2 py-0.5 rounded-md bg-amber-50 text-amber-700 font-semibold border border-amber-200"
                    >
                      Enable
                    </button>
                  )}
                  {unreadCount > 0 && (
                    <button
                      onClick={markAllAsRead}
                      className="text-[11px] text-brand-600 hover:underline font-semibold"
                    >
                      Mark all read
                    </button>
                  )}
                </div>
              </div>

              <div className="max-h-96 overflow-y-auto divide-y divide-gray-50">
                {notifications.length === 0 ? (
                  <div className="p-6 text-center text-xs text-gray-500">
                    No notifications yet
                  </div>
                ) : (
                  notifications.map((n) => (
                    <Link
                      key={n.id}
                      href={
                        n.link ||
                        (n.meta?.enquiryId
                          ? `/admin/enquiries?highlight=${encodeURIComponent(n.meta.enquiryId)}${
                              n.meta.enquiryNumber
                                ? `&search=${encodeURIComponent(n.meta.enquiryNumber)}`
                                : ""
                            }`
                          : "/admin/enquiries")
                      }
                      onClick={() => {
                        if (!n.isRead) markAsRead(n.id);
                        setShowNotifications(false);
                      }}
                      className={`block px-4 py-3 hover:bg-gray-50 transition-colors text-left ${
                        !n.isRead ? "bg-brand-50/50" : ""
                      }`}
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="text-xs font-bold text-gray-900">{n.title}</div>
                        {!n.isRead && (
                          <span className="w-2 h-2 rounded-full bg-brand-500 shrink-0 mt-1" />
                        )}
                      </div>
                      <div className="text-[11px] text-gray-700 mt-0.5 line-clamp-2">
                        {n.message}
                      </div>
                      {n.meta?.eventDate && (
                        <div className="text-[10px] text-gray-500 mt-1">
                          Event:{" "}
                          {new Date(n.meta.eventDate).toLocaleDateString("en-IN", {
                            day: "numeric",
                            month: "short",
                            year: "numeric",
                          })}
                        </div>
                      )}
                      <div className="text-[10px] text-gray-400 mt-1">
                        {new Date(n.createdAt).toLocaleString("en-IN", {
                          day: "numeric",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </div>
                    </Link>
                  ))
                )}
              </div>
            </div>
          )}
        </div>

        {/* Profile Pill */}
        <div className="flex items-center gap-2 pl-2 border-l border-gray-200">
          <div className="w-8 h-8 rounded-xl bg-brand-100 text-brand-700 flex items-center justify-center font-bold text-xs">
            <Shield className="w-4 h-4" />
          </div>
          <div className="hidden sm:block text-left">
            <div className="text-xs font-bold text-gray-900 leading-tight">{adminUser.name}</div>
            <div className="text-[10px] font-semibold text-brand-600">Platform Admin</div>
          </div>
        </div>
      </div>
    </header>
  );
}
