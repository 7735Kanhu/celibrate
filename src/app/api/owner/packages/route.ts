import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } }, { status: 403 });
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");

    const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);
    const venueQuery: any = { isArchived: { $ne: true } };
    if (venueId) {
      venueQuery.$or = [{ _id: venueId }, { id: venueId }];
    } else if (currentUser.role === "VENUE_OWNER") {
      venueQuery.ownerId = { $in: ownerIds };
    }

    const venues = await Venue.find(venueQuery).lean();

    const allPackages: any[] = [];
    venues.forEach((v: any) => {
      (v.packages || []).forEach((p: any) => {
        allPackages.push({
          ...p,
          id: p._id || p.id,
          venueId: v._id,
          venue: { id: v._id, name: v.name },
        });
      });
    });

    allPackages.sort((a, b) => (a.price || 0) - (b.price || 0));

    return NextResponse.json({ success: true, data: { packages: allPackages }, packages: allPackages });
  } catch (error) {
    console.error("GET /api/owner/packages error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch packages" } }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } }, { status: 403 });
    }

    await connectMongo();

    const body = await request.json();
    const { venueId, name, price, guestLimit = 200, description, includes = [] } = body;

    if (!venueId || !name || !price) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Venue, Package Name, and Price are required" } },
        { status: 400 }
      );
    }

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] });
    if (!venue) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Venue not found" } }, { status: 404 });
    }

    const pkgId = crypto.randomUUID();
    const newPkg = {
      _id: pkgId,
      name,
      price: Number(price),
      description: description || null,
      inclusions: Array.isArray(includes) ? includes : typeof includes === "string" ? JSON.parse(includes || "[]") : [],
      isPopular: false,
    };

    venue.packages.push(newPkg as any);
    await venue.save();

    return NextResponse.json({
      success: true,
      data: { package: { ...newPkg, id: pkgId, venueId } },
      message: "Package created successfully",
    });
  } catch (error) {
    console.error("POST /api/owner/packages error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to create package" } }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } }, { status: 403 });
    }

    await connectMongo();

    const body = await request.json();
    const { id, name, price, description, includes } = body;

    const venue = await Venue.findOne({ "packages._id": id });
    if (!venue) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Package not found" } }, { status: 404 });
    }

    const pkg = venue.packages.find((p: any) => p._id === id);
    if (pkg) {
      if (name !== undefined) pkg.name = name;
      if (price !== undefined) pkg.price = Number(price);
      if (description !== undefined) pkg.description = description;
      if (includes !== undefined) {
        pkg.inclusions = Array.isArray(includes) ? includes : typeof includes === "string" ? JSON.parse(includes || "[]") : [];
      }
      await venue.save();
    }

    return NextResponse.json({
      success: true,
      data: { package: pkg ? { ...pkg.toJSON(), id: pkg._id } : null },
      message: "Package updated successfully",
    });
  } catch (error) {
    console.error("PATCH /api/owner/packages error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to update package" } }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } }, { status: 403 });
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID is required" } }, { status: 400 });
    }

    await Venue.updateOne(
      { "packages._id": id },
      { $pull: { packages: { _id: id } } }
    );

    return NextResponse.json({ success: true, message: "Package deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/owner/packages error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to delete package" } }, { status: 500 });
  }
}
