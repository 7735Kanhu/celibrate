import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { VisitorLog, VisitorDeviceType } from "@/models";
import crypto from "crypto";

interface GeoInfo {
  city: string;
  region: string;
  country: string;
  countryCode: string;
  latitude: number | null;
  longitude: number | null;
}

declare global {
  // eslint-disable-next-line no-var
  var __venuzaIpGeoCache: Map<string, { data: GeoInfo; expiresAt: number }> | undefined;
}

const ipGeoCache =
  global.__venuzaIpGeoCache || new Map<string, { data: GeoInfo; expiresAt: number }>();
if (!global.__venuzaIpGeoCache) {
  global.__venuzaIpGeoCache = ipGeoCache;
}

const GEO_CACHE_TTL_MS = 6 * 60 * 60 * 1000; // 6 hours

function extractClientIp(request: Request): string {
  const headers = request.headers;
  const forwarded = headers.get("x-forwarded-for");
  if (forwarded) {
    const first = forwarded.split(",")[0]?.trim();
    if (first) return first;
  }
  const realIp =
    headers.get("cf-connecting-ip") ||
    headers.get("x-real-ip") ||
    headers.get("x-vercel-forwarded-for") ||
    "";
  return realIp.trim() || "127.0.0.1";
}

function isLocalOrPrivateIp(ip: string): boolean {
  if (!ip) return true;
  const clean = ip.replace(/^::ffff:/, "");
  return (
    clean === "::1" ||
    clean === "127.0.0.1" ||
    clean === "localhost" ||
    clean.startsWith("10.") ||
    clean.startsWith("192.168.") ||
    /^172\.(1[6-9]|2\d|3[0-1])\./.test(clean) ||
    clean.startsWith("fc") ||
    clean.startsWith("fd")
  );
}

function maskIpAddress(ip: string): string {
  const clean = ip.replace(/^::ffff:/, "");
  if (clean.includes(".")) {
    const parts = clean.split(".");
    if (parts.length === 4) {
      return `${parts[0]}.${parts[1]}.${parts[2]}.xxx`;
    }
  }
  return clean.slice(0, 18);
}

function parseUserAgent(ua: string, clientDeviceHint?: string): {
  deviceType: VisitorDeviceType;
  browser: string;
  os: string;
} {
  const lower = ua.toLowerCase();

  let deviceType: VisitorDeviceType = "Other";
  if (/bot|crawl|spider|slurp|curl|wget|headless|lighthouse|pingdom/i.test(ua)) {
    deviceType = "Other";
  } else if (/ipad|tablet|playbook|silk|(android(?!.*mobile))/i.test(ua)) {
    deviceType = "Tablet";
  } else if (/mobile|iphone|ipod|android.*mobile|blackberry|iemobile|opera mini/i.test(ua)) {
    deviceType = "Mobile";
  } else if (/windows|macintosh|linux|cros|x11/i.test(ua)) {
    deviceType = "PC";
  } else if (clientDeviceHint === "PC" || clientDeviceHint === "Mobile" || clientDeviceHint === "Tablet") {
    deviceType = clientDeviceHint;
  }

  let browser = "Other";
  if (lower.includes("edg/")) browser = "Edge";
  else if (lower.includes("opr/") || lower.includes("opera")) browser = "Opera";
  else if (lower.includes("chrome/") && !lower.includes("edg/")) browser = "Chrome";
  else if (lower.includes("safari/") && !lower.includes("chrome/")) browser = "Safari";
  else if (lower.includes("firefox/")) browser = "Firefox";

  let os = "Other";
  if (lower.includes("windows")) os = "Windows";
  else if (lower.includes("iphone") || lower.includes("ipad") || lower.includes("ios")) os = "iOS";
  else if (lower.includes("android")) os = "Android";
  else if (lower.includes("mac os") || lower.includes("macintosh")) os = "macOS";
  else if (lower.includes("linux")) os = "Linux";

  return { deviceType, browser, os };
}

function safeDecodeHeader(val: string | null): string {
  if (!val) return "";
  try {
    return decodeURIComponent(val).trim();
  } catch {
    return val.trim();
  }
}

async function resolveGeoFromIp(request: Request, ip: string): Promise<GeoInfo> {
  // 1. Check Vercel / Cloudflare edge geolocation headers first (zero external latency)
  const headerCity =
    safeDecodeHeader(request.headers.get("x-vercel-ip-city")) ||
    safeDecodeHeader(request.headers.get("cf-ipcity"));
  const headerCountryCode =
    safeDecodeHeader(request.headers.get("x-vercel-ip-country")) ||
    safeDecodeHeader(request.headers.get("cf-ipcountry"));
  const headerRegion =
    safeDecodeHeader(request.headers.get("x-vercel-ip-country-region")) ||
    safeDecodeHeader(request.headers.get("cf-region"));
  const headerLat = parseFloat(request.headers.get("x-vercel-ip-latitude") || "");
  const headerLon = parseFloat(request.headers.get("x-vercel-ip-longitude") || "");

  if (headerCity && headerCountryCode) {
    let countryName = headerCountryCode;
    try {
      const displayNames = new Intl.DisplayNames(["en"], { type: "region" });
      countryName = displayNames.of(headerCountryCode) || headerCountryCode;
    } catch {}

    return {
      city: headerCity,
      region: headerRegion,
      country: countryName,
      countryCode: headerCountryCode,
      latitude: Number.isFinite(headerLat) ? headerLat : null,
      longitude: Number.isFinite(headerLon) ? headerLon : null,
    };
  }

  // 2. Check cached IP lookup
  const cacheKey = isLocalOrPrivateIp(ip) ? "__self__" : ip;
  const cached = ipGeoCache.get(cacheKey);
  if (cached && cached.expiresAt > Date.now()) {
    return cached.data;
  }

  // 3. Query public IP geolocation service (ipwho.is supports direct IP or server public IP on localhost)
  const lookupUrl =
    cacheKey === "__self__"
      ? "https://ipwho.is/"
      : `https://ipwho.is/${encodeURIComponent(ip)}`;

  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 2500);
    const res = await fetch(lookupUrl, {
      signal: controller.signal,
      headers: { Accept: "application/json" },
    });
    clearTimeout(timer);

    if (res.ok) {
      const data = await res.json();
      if (data && data.success !== false && data.city) {
        const resolved: GeoInfo = {
          city: String(data.city),
          region: String(data.region || ""),
          country: String(data.country || "Unknown"),
          countryCode: String(data.country_code || ""),
          latitude: typeof data.latitude === "number" ? data.latitude : null,
          longitude: typeof data.longitude === "number" ? data.longitude : null,
        };
        ipGeoCache.set(cacheKey, { data: resolved, expiresAt: Date.now() + GEO_CACHE_TTL_MS });
        return resolved;
      }
    }
  } catch {
    // Fallback below if external geo lookup fails or is offline
  }

  return {
    city: headerCity || "Unknown",
    region: headerRegion || "",
    country: headerCountryCode || "Unknown",
    countryCode: headerCountryCode || "",
    latitude: Number.isFinite(headerLat) ? headerLat : null,
    longitude: Number.isFinite(headerLon) ? headerLon : null,
  };
}

export async function POST(request: Request) {
  try {
    const body = await request.json().catch(() => ({}));
    const path = typeof body?.path === "string" ? body.path.slice(0, 200) : "/";
    const sessionId = typeof body?.sessionId === "string" ? body.sessionId.slice(0, 100) : "";
    const clientDeviceHint = typeof body?.deviceHint === "string" ? body.deviceHint : undefined;

    const ua = request.headers.get("user-agent") || "";
    const ip = extractClientIp(request);

    const [{ deviceType, browser, os }, geo, conn] = await Promise.all([
      Promise.resolve(parseUserAgent(ua, clientDeviceHint)),
      resolveGeoFromIp(request, ip),
      connectMongo(),
    ]);

    if (!conn) {
      return NextResponse.json({ success: false, tracked: false }, { status: 200 });
    }

    // Deduplicate rapid double-fires within 5 minutes for the same session & path
    if (sessionId) {
      const fiveMinsAgo = new Date(Date.now() - 5 * 60 * 1000);
      const recentSame = await VisitorLog.findOne({
        sessionId,
        path,
        createdAt: { $gte: fiveMinsAgo },
      })
        .select("_id")
        .lean();
      if (recentSame) {
        return NextResponse.json({ success: true, tracked: false, deduplicated: true });
      }
    }

    await VisitorLog.create({
      _id: crypto.randomUUID(),
      ipAddress: maskIpAddress(ip),
      city: geo.city,
      region: geo.region,
      country: geo.country,
      countryCode: geo.countryCode,
      latitude: geo.latitude,
      longitude: geo.longitude,
      deviceType,
      browser,
      os,
      path,
      sessionId: sessionId || crypto.randomUUID(),
    });

    return NextResponse.json({
      success: true,
      tracked: true,
      data: {
        city: geo.city,
        country: geo.country,
        deviceType,
      },
    });
  } catch (error) {
    console.warn("POST /api/analytics/track warning:", error);
    return NextResponse.json({ success: false, tracked: false }, { status: 200 });
  }
}
