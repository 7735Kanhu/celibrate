import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Review, Venue } from "@/models";
import { getCurrentUser } from "@/lib/auth";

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
    if (currentUser.role !== "ADMIN") {
      venueQuery.ownerId = { $in: ownerIds };
    }
    if (venueId && venueId !== "ALL") {
      venueQuery.$or = [{ _id: venueId }, { id: venueId }];
    }

    const venues = await Venue.find(venueQuery).select("name").lean();
    const venueIds = venues.map((v: any) => v._id);
    const venueMap: Record<string, string> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v.name;
    });

    const reviews = await Review.find({ venueId: { $in: venueIds } }).sort({ createdAt: -1 }).lean();

    const formattedReviews = reviews.map((r: any) => ({
      ...r,
      id: r._id,
      venue: { id: r.venueId, name: venueMap[r.venueId] || "Venue" },
    }));

    return NextResponse.json({ success: true, data: { reviews: formattedReviews }, reviews: formattedReviews });
  } catch (error) {
    console.error("GET /api/owner/reviews error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch reviews" } }, { status: 500 });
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
    const { id, reply } = body;

    const review = await Review.findOne({ $or: [{ _id: id }, { id }] });
    if (!review) {
      return NextResponse.json({ success: false, error: { code: "NOT_FOUND", message: "Review not found" } }, { status: 404 });
    }

    review.reply = reply;
    review.replyDate = new Date();
    await review.save();

    return NextResponse.json({
      success: true,
      data: { review: { ...review.toJSON(), id: review._id } },
      message: "Reply saved successfully",
    });
  } catch (error) {
    console.error("PATCH /api/owner/reviews error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to reply to review" } }, { status: 500 });
  }
}
