import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 }
      );
    }

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");

    const venuesWhere = currentUser.role === "VENUE_OWNER"
      ? { ownerId: currentUser.id, isArchived: false }
      : { isArchived: false };

    const [allVenues, cities] = await Promise.all([
      prisma.venue.findMany({
        where: venuesWhere,
        select: { id: true, name: true, slug: true, status: true },
        orderBy: { createdAt: "desc" },
      }),
      prisma.city.findMany({
        select: { id: true, name: true, slug: true },
        orderBy: { name: "asc" },
      }),
    ]);

    let venue = null;
    if (venueId) {
      venue = await prisma.venue.findFirst({
        where: {
          id: venueId,
          ...(currentUser.role === "VENUE_OWNER" ? { ownerId: currentUser.id } : {}),
        },
        include: {
          city: true,
          area: true,
          packages: true,
          amenities: true,
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          },
        },
      });
    } else if (allVenues.length > 0) {
      venue = await prisma.venue.findFirst({
        where: { id: allVenues[0].id },
        include: {
          city: true,
          area: true,
          packages: true,
          amenities: true,
          images: {
            orderBy: [{ isPrimary: "desc" }, { sortOrder: "asc" }],
          },
        },
      });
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

    const venue = await prisma.venue.create({
      data: {
        ownerId: currentUser.id,
        name,
        slug,
        type: type || "Kalyan Mandap",
        address,
        cityId,
        capacity: Number(capacity) || 300,
        startingPrice: Number(startingPrice),
        description: description || `${name} offers full-service event hosting, celebrations, and hospitality.`,
        parkingCap: parkingCap ? Number(parkingCap) : 0,
        roomCount: roomCount ? Number(roomCount) : 0,
        status: currentUser.role === "ADMIN" ? "APPROVED" : "PENDING",
        isVerified: currentUser.role === "ADMIN",
        images: Array.isArray(images) && images.length > 0 ? {
          create: images.map((img: any, idx: number) => ({
            url: img.url,
            caption: img.caption || `${img.category || "Main Hall"} view`,
            category: img.category || "Main Hall",
            isPrimary: img.isPrimary !== undefined ? Boolean(img.isPrimary) : idx === 0,
            sortOrder: idx,
          })),
        } : undefined,
      },
      include: {
        images: true,
        city: true,
      },
    });

    // Notify admins if owner added a new venue
    if (currentUser.role === "VENUE_OWNER") {
      await prisma.notification.create({
        data: {
          role: "ADMIN",
          title: "New Venue Added by Owner",
          message: `${currentUser.name} added a new venue '${venue.name}' for verification.`,
          link: "/admin/venues",
        },
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        action: "CREATED_VENUE",
        entity: "Venue",
        entityId: venue.id,
        newValue: JSON.stringify({ name: venue.name, status: venue.status, imageCount: venue.images?.length || 0 }),
      },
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

    const body = await request.json();
    const {
      venueId,
      name,
      type,
      description,
      address,
      capacity,
      indoorCap,
      outdoorCap,
      parkingCap,
      roomCount,
      startingPrice,
      imagesToAdd,
    } = body;

    const venue = await prisma.venue.findUnique({ where: { id: venueId } });
    if (!venue) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Venue not found" } },
        { status: 404 }
      );
    }

    if (currentUser.role === "VENUE_OWNER" && venue.ownerId !== currentUser.id) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "You can only edit your own venue" } },
        { status: 403 }
      );
    }

    const updated = await prisma.venue.update({
      where: { id: venueId },
      data: {
        name: name || venue.name,
        type: type || venue.type,
        description: description !== undefined ? description : venue.description,
        address: address || venue.address,
        capacity: Number(capacity) || venue.capacity,
        indoorCap: indoorCap !== undefined ? Number(indoorCap) : venue.indoorCap,
        outdoorCap: outdoorCap !== undefined ? Number(outdoorCap) : venue.outdoorCap,
        parkingCap: parkingCap !== undefined ? Number(parkingCap) : venue.parkingCap,
        roomCount: roomCount !== undefined ? Number(roomCount) : venue.roomCount,
        startingPrice: startingPrice !== undefined ? Number(startingPrice) : venue.startingPrice,
      },
    });

    // If new images were also provided during update
    if (Array.isArray(imagesToAdd) && imagesToAdd.length > 0) {
      const existingImageCount = await prisma.venueImage.count({ where: { venueId } });
      await prisma.venueImage.createMany({
        data: imagesToAdd.map((img: any, idx: number) => ({
          venueId,
          url: img.url,
          caption: img.caption || `${img.category || "Main Hall"} view`,
          category: img.category || "Main Hall",
          isPrimary: existingImageCount === 0 && idx === 0,
          sortOrder: existingImageCount + idx,
        })),
      });
    }

    await prisma.auditLog.create({
      data: {
        userId: currentUser.id,
        userName: currentUser.name,
        userRole: currentUser.role,
        action: "UPDATED_VENUE_PROFILE",
        entity: "Venue",
        entityId: venueId,
        newValue: JSON.stringify({ name: updated.name, startingPrice: updated.startingPrice }),
      },
    });

    return NextResponse.json({
      success: true,
      data: { venue: updated },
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
