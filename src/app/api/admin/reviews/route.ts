import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Review, Venue, User } from "@/models";
import { authenticateApi } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const status = searchParams.get("status");
    const venueId = searchParams.get("venueId");

    const query: any = {};
    if (status && status !== "ALL") query.status = status;
    if (venueId && venueId !== "ALL") query.venueId = venueId;

    const reviews = await Review.find(query).sort({ createdAt: -1 }).lean();

    const venueIds = reviews.map((r: any) => r.venueId);
    const userIds = reviews.map((r: any) => r.userId).filter(Boolean);

    const [venues, users] = await Promise.all([
      Venue.find({ _id: { $in: venueIds } }).select("name").lean(),
      User.find({ $or: [{ prismaId: { $in: userIds } }, { _id: { $in: userIds } }] }).select("name email").lean(),
    ]);

    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const userMap: Record<string, any> = {};
    users.forEach((u: any) => {
      userMap[u.prismaId || String(u._id)] = u;
      userMap[String(u._id)] = u;
    });

    const formattedReviews = reviews.map((r: any) => ({
      ...r,
      id: r._id,
      venue: { id: r.venueId, name: venueMap[r.venueId]?.name || "Venue" },
      user: r.userId ? { id: r.userId, name: userMap[r.userId]?.name || r.userName, email: userMap[r.userId]?.email } : null,
    }));

    return NextResponse.json({ success: true, data: { reviews: formattedReviews }, reviews: formattedReviews });
  } catch (error) {
    console.error("GET /api/admin/reviews error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch reviews" } }, { status: 500 });
  }
}

export async function PATCH(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const body = await request.json();
    const { id, status } = body;

    const updated = await Review.findOneAndUpdate(
      { $or: [{ _id: id }, { id }] },
      { $set: { status } },
      { new: true }
    );

    return NextResponse.json({ success: true, data: { review: updated }, message: `Review marked as ${status}` });
  } catch (error) {
    console.error("PATCH /api/admin/reviews error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to update review" } }, { status: 500 });
  }
}

export async function DELETE(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const id = searchParams.get("id");
    if (!id) return NextResponse.json({ success: false, error: { code: "VALIDATION_ERROR", message: "ID is required" } }, { status: 400 });

    await Review.findOneAndDelete({ $or: [{ _id: id }, { id }] });

    return NextResponse.json({ success: true, message: "Review deleted successfully" });
  } catch (error) {
    console.error("DELETE /api/admin/reviews error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to delete review" } }, { status: 500 });
  }
}
