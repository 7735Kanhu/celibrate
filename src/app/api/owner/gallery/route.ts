import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function GET(request: Request) {
  try {
    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");
    if (!venueId) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Venue ID required" } }, { status: 400 });
    }

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] }).lean();

    const images = (venue?.images || []).map((img: any) => ({
      ...img,
      id: img._id || img.id,
      isPrimary: img.isCover,
    }));

    const categories = [
      "Exterior",
      "Main Hall",
      "Stage",
      "Dining",
      "Rooms",
      "Parking",
      "Garden",
      "Decoration",
    ];

    return NextResponse.json({
      success: true,
      data: { images, categories },
      images,
    });
  } catch (error) {
    console.error("GET /api/owner/gallery error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch gallery" } }, { status: 500 });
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
    const { venueId, url, images, category = "Main Hall", caption, isPrimary = false } = body;

    if (!venueId) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Venue ID required" } }, { status: 400 });
    }

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] });
    if (!venue) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Venue not found" } }, { status: 404 });
    }

    if (Array.isArray(images) && images.length > 0) {
      const createdImages: any[] = [];
      const existingCount = venue.images?.length || 0;

      images.forEach((img: any, idx: number) => {
        if (img.url) {
          const newImg = {
            _id: crypto.randomUUID(),
            url: img.url,
            caption: img.caption || `${img.category || category} view`,
            isCover: Boolean(img.isPrimary),
            displayOrder: existingCount + idx,
          };
          venue.images.push(newImg as any);
          createdImages.push({ ...newImg, id: newImg._id, isPrimary: newImg.isCover });
        }
      });

      await venue.save();

      return NextResponse.json({
        success: true,
        data: { images: createdImages },
        message: `${createdImages.length} image(s) added to gallery`,
      });
    }

    if (!url) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Image URL or images array required" } }, { status: 400 });
    }

    const newImg = {
      _id: crypto.randomUUID(),
      url,
      caption: caption || `${category} view`,
      isCover: Boolean(isPrimary),
      displayOrder: venue.images?.length || 0,
    };

    if (isPrimary) {
      venue.images.forEach((img: any) => {
        img.isCover = false;
      });
      venue.coverImage = url;
    }

    venue.images.push(newImg as any);
    await venue.save();

    return NextResponse.json({
      success: true,
      data: { image: { ...newImg, id: newImg._id, isPrimary: newImg.isCover } },
      message: "Image added to gallery",
    });
  } catch (error) {
    console.error("POST /api/owner/gallery error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to upload image" } }, { status: 500 });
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
    const { id, venueId, setPrimary } = body;

    const venue = await Venue.findOne(venueId ? { $or: [{ _id: venueId }, { id: venueId }] } : { "images._id": id });
    if (!venue) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Venue not found" } }, { status: 404 });
    }

    if (setPrimary) {
      let coverUrl = "";
      venue.images.forEach((img: any) => {
        if (img._id === id) {
          img.isCover = true;
          coverUrl = img.url;
        } else {
          img.isCover = false;
        }
      });
      if (coverUrl) venue.coverImage = coverUrl;
      await venue.save();
    }

    return NextResponse.json({ success: true, message: "Cover image set successfully" });
  } catch (error) {
    console.error("PATCH /api/owner/gallery error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to update image" } }, { status: 500 });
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
      { "images._id": id },
      { $pull: { images: { _id: id } } }
    );

    return NextResponse.json({ success: true, message: "Image removed from gallery" });
  } catch (error) {
    console.error("DELETE /api/owner/gallery error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to delete image" } }, { status: 500 });
  }
}
