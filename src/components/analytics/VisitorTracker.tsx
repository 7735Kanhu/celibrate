"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

const SESSION_KEY = "venuza_visitor_session_v1";
const TRACKED_PREFIX = "venuza_tracked_path_";

function getDeviceHint(): "PC" | "Mobile" | "Tablet" {
  if (typeof window === "undefined") return "PC";
  const w = window.innerWidth;
  if (w < 768) return "Mobile";
  if (w < 1024) return "Tablet";
  return "PC";
}

export default function VisitorTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/admin")) return;

    try {
      let sessionId = sessionStorage.getItem(SESSION_KEY);
      if (!sessionId) {
        sessionId =
          typeof crypto !== "undefined" && typeof crypto.randomUUID === "function"
            ? crypto.randomUUID()
            : `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
        sessionStorage.setItem(SESSION_KEY, sessionId);
      }

      const pathKey = `${TRACKED_PREFIX}${pathname}`;
      const lastTrackedAt = Number(sessionStorage.getItem(pathKey) || "0");
      // Avoid re-logging identical page navigation within 5 minutes in the same tab
      if (lastTrackedAt && Date.now() - lastTrackedAt < 5 * 60 * 1000) {
        return;
      }
      sessionStorage.setItem(pathKey, String(Date.now()));

      fetch("/api/analytics/track", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          path: pathname,
          sessionId,
          deviceHint: getDeviceHint(),
        }),
        keepalive: true,
      }).catch(() => {});
    } catch {
      // Ignore storage or network errors
    }
  }, [pathname]);

  return null;
}
