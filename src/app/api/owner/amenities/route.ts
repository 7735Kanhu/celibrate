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
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Venue ID is required" } }, { status: 400 });
    }

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] }).lean();

    const amenities = (venue?.amenities || []).map((a: any) => ({
      ...a,
      id: a._id || a.id,
    }));

    const standardAmenities = [
      "AC",
      "Parking",
      "Generator",
      "Kitchen",
      "Bridal Room",
      "Guest Rooms",
      "Stage",
      "Sound System",
      "Wi-Fi",
      "Dining Area",
      "Lift",
      "Outdoor Area",
      "Wheelchair Access",
    ];

    const currentNames = amenities.map((a: any) => a.name);

    return NextResponse.json({
      success: true,
      data: {
        amenities,
        standardAmenities,
        activeList: currentNames,
      },
    });
  } catch (error) {
    console.error("GET /api/owner/amenities error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch amenities" } }, { status: 500 });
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
    const { venueId, selectedAmenities } = body;

    if (!venueId || !Array.isArray(selectedAmenities)) {
      return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "Invalid payload" } }, { status: 400 });
    }

    const venue = await Venue.findOne({ $or: [{ _id: venueId }, { id: venueId }] });
    if (!venue) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Venue not found" } }, { status: 404 });
    }

    venue.amenities = selectedAmenities.map((name: string) => ({
      _id: crypto.randomUUID(),
      name,
      category: "General",
    }));

    await venue.save();

    return NextResponse.json({
      success: true,
      message: "Venue amenities updated successfully",
    });
  } catch (error) {
    console.error("POST /api/owner/amenities error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to update amenities" } }, { status: 500 });
  }
}
