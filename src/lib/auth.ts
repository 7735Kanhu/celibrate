import { cookies, headers } from "next/headers";
import { cache } from "react";
import jwt from "jsonwebtoken";
import { connectMongo } from "./mongodb";
import { User, Venue } from "@/models";
import { redirect } from "next/navigation";

const JWT_SECRET = process.env.JWT_SECRET || "celibrate-super-secret-jwt-key-2026";

export interface JWTPayload {
  userId: string;
  email: string;
  role: "CUSTOMER" | "VENUE_OWNER" | "ADMIN" | string;
  name?: string;
}

export function signToken(payload: JWTPayload): string {
  return jwt.sign(payload, JWT_SECRET, { expiresIn: "30d" });
}

export function verifyToken(token: string): JWTPayload | null {
  try {
    return jwt.verify(token, JWT_SECRET) as JWTPayload;
  } catch {
    return null;
  }
}

export const getHeaderUser = cache(async () => {
  try {
    const cookieStore = await cookies();
    const token = cookieStore.get("celibrate_token")?.value;
    if (!token) return null;

    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) return null;

    // Fast path: 0ms without DB round-trip when name is embedded in JWT
    if (decoded.name && decoded.role) {
      return {
        id: decoded.userId,
        email: decoded.email,
        role: decoded.role,
        name: decoded.name,
      };
    }

    await connectMongo();
    const user: any = await User.findByIdOrPrismaId(decoded.userId);
    if (!user || !user.isActive) return null;

    return {
      id: (user.prismaId as string) || String(user._id),
      email: user.email,
      role: user.role,
      name: user.name,
    };
  } catch {
    return null;
  }
});

export const getCurrentUser = cache(async () => {
  try {
    const cookieStore = await cookies();
    let token = cookieStore.get("celibrate_token")?.value;

    if (!token) {
      try {
        const headerList = await headers();
        const authHeader = headerList.get("authorization");
        if (authHeader && authHeader.startsWith("Bearer ")) {
          token = authHeader.substring(7).trim();
        }
      } catch {}
    }

    if (!token) return null;

    const decoded = verifyToken(token);
    if (!decoded || !decoded.userId) return null;

    await connectMongo();
    let user = await User.findByIdOrPrismaId(decoded.userId);
    if (!user && decoded.email) {
      user = await User.findOne({ email: decoded.email.toLowerCase() });
    }
    if (!user || !user.isActive) return null;

    const userId = (user.prismaId as string) || String(user._id);

    // Fetch venues if owner (projected to lightweight fields only)
    let venues: any[] = [];
    if (user.role === "VENUE_OWNER" || user.role === "ADMIN") {
      const ownerIds = [userId, user.prismaId, String(user._id)].filter(Boolean);
      const rawVenues = await Venue.find({
        ownerId: { $in: ownerIds as string[] },
        isArchived: { $ne: true },
      })
        .select("_id name slug status venueType cityId")
        .sort({ createdAt: -1 })
        .lean();

      venues = rawVenues.map((v: any) => ({
        id: String(v._id),
        name: v.name,
        slug: v.slug,
        status: v.status,
        type: v.venueType,
        city: { name: v.cityId },
      }));
    }

    return {
      id: userId,
      _id: String(user._id),
      email: user.email,
      name: user.name,
      phone: user.phone || null,
      city: user.city || null,
      role: user.role,
      avatar: user.avatar || null,
      isActive: user.isActive,
      isVerified: user.isVerified,
      createdAt: user.createdAt,
      ownerProfile: user.ownerProfile
        ? {
            id: user.ownerProfile._id || userId,
            businessName: user.ownerProfile.businessName,
            ownerName: user.ownerProfile.ownerName,
            phone: user.ownerProfile.phone,
            email: user.ownerProfile.email,
            city: user.ownerProfile.city,
            address: user.ownerProfile.address,
            status: user.ownerProfile.status,
            verifiedAt: user.ownerProfile.verifiedAt,
          }
        : null,
      venues,
    };
  } catch {
    return null;
  }
});

export async function requireAuth(allowedRoles?: string[]) {
  const user = await getCurrentUser();

  if (!user) {
    if (allowedRoles?.includes("ADMIN")) {
      redirect("/admin/login");
    } else {
      redirect("/login");
    }
  }

  if (allowedRoles && allowedRoles.length > 0) {
    if (!allowedRoles.includes(user.role)) {
      if (user.role === "ADMIN") {
        redirect("/admin/dashboard");
      } else if (user.role === "VENUE_OWNER") {
        redirect("/owner/dashboard");
      } else {
        redirect("/profile");
      }
    }
  }

  return user;
}

export async function requireAdmin() {
  const user = await requireAuth(["ADMIN"]);
  return user;
}

export async function requireOwner() {
  const user = await requireAuth(["VENUE_OWNER", "ADMIN"]);
  return user;
}

export async function requireCustomer() {
  const user = await requireAuth(["CUSTOMER", "ADMIN"]);
  return user;
}

// API Authentication Helper
export async function authenticateApi(allowedRoles?: string[]) {
  const user = await getCurrentUser();

  if (!user) {
    return {
      authenticated: false,
      user: null,
      errorResponse: Response.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      ),
    };
  }

  if (allowedRoles && allowedRoles.length > 0 && !allowedRoles.includes(user.role)) {
    return {
      authenticated: false,
      user,
      errorResponse: Response.json(
        { success: false, error: { code: "FORBIDDEN", message: "You do not have permission to perform this action" } },
        { status: 403 }
      ),
    };
  }

  return { authenticated: true, user, errorResponse: null };
}

// Helper to check venue ownership
export function canManageVenue(
  user: { id: string; role: string; _id?: string },
  venueOwnerId: string | null | undefined
): boolean {
  if (user.role === "ADMIN") return true;
  if (!venueOwnerId) return true;
  if (
    user.role === "VENUE_OWNER" &&
    (venueOwnerId === user.id ||
      (user._id && venueOwnerId === user._id) ||
      String(venueOwnerId) === String(user.id) ||
      (user._id && String(venueOwnerId) === String(user._id)))
  ) {
    return true;
  }
  return false;
}
