import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, City, Notification, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");

    const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);
    const venuesWhere: any = { isArchived: { $ne: true } };
    if (currentUser.role === "VENUE_OWNER") {
      venuesWhere.ownerId = { $in: ownerIds };
    }

    const [allVenuesRaw, citiesRaw] = await Promise.all([
      Venue.find(venuesWhere).sort({ createdAt: -1 }).lean(),
      City.find().select("name slug areas").lean(),
    ]);

    const cities = citiesRaw.map((c: any) => ({
      id: c._id || c.id,
      name: c.name,
      slug: c.slug,
      areas: c.areas || [],
    }));

    const cityMap: Record<string, any> = {};
    cities.forEach((c) => {
      cityMap[c.id] = c;
      cityMap[c.slug] = c;
      cityMap[c.name] = c;
    });

    const allVenues = allVenuesRaw.map((v: any) => ({
      id: v._id,
      name: v.name,
      slug: v.slug,
      status: v.status,
    }));

    let targetVenueRaw = null;
    if (venueId) {
      targetVenueRaw = allVenuesRaw.find((v: any) => v._id === venueId);
    } else if (allVenuesRaw.length > 0) {
      targetVenueRaw = allVenuesRaw[0];
    }

    let venue = null;
    if (targetVenueRaw) {
      const c = cityMap[targetVenueRaw.cityId] || { name: targetVenueRaw.cityId, id: targetVenueRaw.cityId, areas: [] };
      const matchingArea = c.areas?.find((a: any) => a._id === targetVenueRaw.areaId || a.id === targetVenueRaw.areaId);

      venue = {
        ...targetVenueRaw,
        id: targetVenueRaw._id,
        type: targetVenueRaw.venueType,
        capacity: targetVenueRaw.maxCapacity,
        city: { id: c.id, name: c.name },
        area: matchingArea ? { id: matchingArea._id || matchingArea.id, name: matchingArea.name } : null,
        packages: (targetVenueRaw.packages || []).map((p: any) => ({ ...p, id: p._id || p.id })),
        amenities: (targetVenueRaw.amenities || []).map((a: any) => ({ ...a, id: a._id || a.id })),
        images: (targetVenueRaw.images || []).map((img: any) => ({ ...img, id: img._id || img.id, isPrimary: img.isCover })),
      };
    }

    return NextResponse.json({
      success: true,
      data: {
        venue,
        venues: allVenues,
        cities,
      },
    });
  } catch (error) {
    console.error("GET /api/owner/venue error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch venue details" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized. Venue Owner or Admin required." } },
        { status: 403 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const {
      name,
      type,
      cityId,
      address,
      capacity,
      startingPrice,
      description,
      parkingCap,
      roomCount,
      images,
    } = body;

    if (!name || !type || !cityId || !address || !startingPrice) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Venue Name, Type, City, Address, and Starting Price are required." } },
        { status: 400 }
      );
    }

    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const slug = `${slugBase}-${Math.floor(1000 + Math.random() * 9000)}`;

    const venueImages =
      Array.isArray(images) && images.length > 0
        ? images.map((img: any, idx: number) => ({
            _id: crypto.randomUUID(),
            url: img.url,
            caption: img.caption || `${img.category || "Main Hall"} view`,
            category: img.category || "Main Hall",
            isCover: img.isPrimary !== undefined ? Boolean(img.isPrimary) : idx === 0,
            displayOrder: idx,
          }))
        : [];

    const venueId = crypto.randomUUID();
    const venue = await Venue.create({
      _id: venueId,
      ownerId: currentUser.id,
      name,
      slug,
      venueType: type || "Kalyan Mandap",
      address,
      cityId,
      maxCapacity: Number(capacity) || 300,
      minCapacity: Math.round((Number(capacity) || 300) * 0.25),
      rentPerDay: Number(startingPrice),
      description: description || `${name} offers full-service event hosting, celebrations, and hospitality.`,
      status: currentUser.role === "ADMIN" ? "APPROVED" : "PENDING",
      isVerified: currentUser.role === "ADMIN",
      images: venueImages,
      coverImage: venueImages[0]?.url || "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200",
    });

    if (currentUser.role === "VENUE_OWNER") {
      await Notification.create({
        _id: crypto.randomUUID(),
        role: "ADMIN",
        title: "New Venue Added by Owner",
        message: `${currentUser.name} added a new venue '${venue.name}' for verification.`,
        link: "/admin/venues",
      });
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action: "CREATED_VENUE",
      entity: "Venue",
      entityId: venueId,
      newValue: JSON.stringify({ name: venue.name, status: venue.status, imageCount: venue.images?.length || 0 }),
    });

    return NextResponse.json({
      success: true,
      data: { venue },
      message: "Venue created successfully with images.",
    });
  } catch (error) {
    console.error("POST /api/owner/venue error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create new venue" } },
      { status: 500 }
    );
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const {
      venueId,
      name,
      type,
      description,
      address,
      capacity,
      startingPrice,
      imagesToAdd,
    } = body;

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] });
    if (!venue) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    if (
      currentUser.role === "VENUE_OWNER" &&
      venue.ownerId !== currentUser.id &&
      venue.ownerId !== currentUser._id
    ) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "You can only edit your own venue" } },
        { status: 403 }
      );
    }

    if (name) venue.name = name;
    if (type) venue.venueType = type;
    if (description !== undefined) venue.description = description;
    if (address) venue.address = address;
    if (capacity) venue.maxCapacity = Number(capacity);
    if (startingPrice !== undefined) venue.rentPerDay = Number(startingPrice);

    if (Array.isArray(imagesToAdd) && imagesToAdd.length > 0) {
      const existingCount = venue.images?.length || 0;
      imagesToAdd.forEach((img: any, idx: number) => {
        venue.images.push({
          _id: crypto.randomUUID(),
          url: img.url,
          caption: img.caption || `${img.category || "Main Hall"} view`,
          isCover: existingCount === 0 && idx === 0,
          displayOrder: existingCount + idx,
        });
      });
    }

    await venue.save();

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action: "UPDATED_VENUE_PROFILE",
      entity: "Venue",
      entityId: venueId,
      newValue: JSON.stringify({ name: venue.name, startingPrice: venue.rentPerDay }),
    });

    return NextResponse.json({
      success: true,
      data: { venue },
      message: "Venue details updated successfully",
    });
  } catch (error) {
    console.error("PATCH /api/owner/venue error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update venue details" } },
      { status: 500 }
    );
  }
}
