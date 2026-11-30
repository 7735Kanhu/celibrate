import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, City, User, Enquiry, Booking, Review, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import crypto from "crypto";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();
    const { id } = await params;

    const venue = await Venue.findOne({ $or: [{ _id: id }, { id }] }).lean();

    if (!venue) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    const [city, owner, enqCount, bookCount, revCount] = await Promise.all([
      City.findOne({ $or: [{ _id: venue.cityId }, { id: venue.cityId }, { slug: venue.cityId }] }).lean(),
      venue.ownerId ? User.findByIdOrPrismaId(venue.ownerId) : null,
      Enquiry.countDocuments({ venueId: id }),
      Booking.countDocuments({ venueId: id }),
      Review.countDocuments({ venueId: id }),
    ]);

    const formatted = {
      ...venue,
      id: venue._id,
      type: venue.venueType,
      city: city ? { id: city._id, name: city.name } : { id: venue.cityId, name: venue.cityId },
      area: { id: venue.areaId || "", name: venue.areaId || "" },
      owner: owner
        ? {
            id: owner.prismaId || String(owner._id),
            name: owner.name,
            email: owner.email,
            phone: owner.phone,
            ownerProfile: owner.ownerProfile,
          }
        : null,
      _count: {
        enquiries: enqCount,
        bookings: bookCount,
        reviews: revCount,
      },
    };

    return NextResponse.json({ success: true, data: { venue: formatted } });
  } catch (error) {
    console.error("GET /api/admin/venues/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch venue" } },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();
    const { id } = await params;
    const body = await request.json();
    const { action, status, isFeatured, isVerified } = body;

    const existing = await Venue.findOne({ $or: [{ _id: id }, { id }] });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    if (status) existing.status = status;
    if (typeof isFeatured === "boolean") existing.isFeatured = isFeatured;
    if (typeof isVerified === "boolean") existing.isVerified = isVerified;

    if (action === "ARCHIVE") {
      existing.isArchived = true;
      existing.status = "INACTIVE";
    }

    await existing.save();

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: action ? `VENUE_${action}` : "UPDATE_VENUE_STATUS",
      entity: "Venue",
      entityId: id,
      oldValue: JSON.stringify({ status: existing.status, isFeatured: existing.isFeatured }),
      newValue: JSON.stringify({ status, isFeatured, isVerified, action }),
    });

    return NextResponse.json({
      success: true,
      data: { venue: existing.toJSON() },
      message: "Venue updated successfully",
    });
  } catch (error) {
    console.error("PATCH /api/admin/venues/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update venue" } },
      { status: 500 }
    );
  }
}
