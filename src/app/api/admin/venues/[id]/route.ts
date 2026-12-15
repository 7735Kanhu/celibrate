import { NextResponse } from "next/server";
import { revalidatePath, revalidateTag } from "next/cache";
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
    const {
      action,
      status,
      isFeatured,
      isVerified,
      name,
      type,
      address,
      cityId,
      capacity,
      startingPrice,
      description,
      ownerId,
      amenities,
      indoorCap,
      outdoorCap,
      parkingCap,
      roomCount,
    } = body;

    const existing = await Venue.findOne({ $or: [{ _id: id }, { id }] });
    if (!existing) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    if (name) existing.name = name.trim();
    if (type) {
      existing.type = type;
      existing.venueType = type;
    }
    if (address) existing.address = address.trim();
    if (cityId) existing.cityId = cityId;
    if (description !== undefined) existing.description = description;

    if (capacity !== undefined && capacity !== "") {
      const capNum = Number(capacity);
      existing.capacity = capNum;
      existing.maxCapacity = capNum;
    }
    if (startingPrice !== undefined && startingPrice !== "") {
      const priceNum = Number(startingPrice);
      existing.startingPrice = priceNum;
      existing.rentPerDay = priceNum;
    }

    if (ownerId !== undefined) {
      existing.ownerId = ownerId && ownerId !== "DIRECT" ? ownerId : null;
    }

    if (indoorCap !== undefined) {
      existing.indoorCap = indoorCap !== "" && indoorCap !== null ? Number(indoorCap) : null;
    }
    if (outdoorCap !== undefined) {
      existing.outdoorCap = outdoorCap !== "" && outdoorCap !== null ? Number(outdoorCap) : null;
    }
    if (parkingCap !== undefined) {
      existing.parkingCap = parkingCap !== "" && parkingCap !== null ? Number(parkingCap) : null;
    }
    if (roomCount !== undefined) {
      existing.roomCount = roomCount !== "" && roomCount !== null ? Number(roomCount) : null;
    }

    if (Array.isArray(amenities)) {
      existing.amenities = amenities.map((am: any) => {
        if (typeof am === "string") {
          return { _id: crypto.randomUUID(), name: am.trim(), icon: "Check", category: "General" };
        }
        return {
          _id: am._id || crypto.randomUUID(),
          name: am.name || String(am),
          icon: am.icon || "Check",
          category: am.category || "General",
        };
      });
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
      action: action ? `VENUE_${action}` : "UPDATE_VENUE",
      entity: "Venue",
      entityId: id,
      oldValue: JSON.stringify({ status: existing.status, isFeatured: existing.isFeatured }),
      newValue: JSON.stringify({ status, isFeatured, isVerified, ownerId, action }),
    });

    revalidateTag("home");
    revalidateTag("venues");
    revalidateTag("cities");
    revalidatePath("/");
    revalidatePath("/cities");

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
