import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Favorite, Venue } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ favorites: [] });
    }

    await connectMongo();

    const userIds = [user.id, user._id].filter(Boolean);
    const favorites = await Favorite.find({ userId: { $in: userIds } })
      .sort({ createdAt: -1 })
      .lean();

    const venueIds = favorites.map((f: any) => f.venueId);
    const venues = await Venue.find({ _id: { $in: venueIds } }).lean();

    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const formattedFavorites = favorites.map((f: any) => {
      const v = venueMap[f.venueId];
      return {
        ...f,
        id: f._id,
        venue: v
          ? {
              ...v,
              id: v._id,
              city: { name: v.cityId },
              images: (v.images || []).filter((img: any) => img.isCover),
            }
          : null,
      };
    });

    return NextResponse.json({ favorites: formattedFavorites });
  } catch (error: any) {
    console.error("GET /api/favorites error:", error);
    return NextResponse.json({ error: "Failed to fetch favorites" }, { status: 500 });
  }
}

export async function POST(request: Request) {
  try {
    const body = await request.json();
    const { venueId } = body;

    if (!venueId) {
      return NextResponse.json({ error: "Venue ID is required" }, { status: 400 });
    }

    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Please log in to save favorites" }, { status: 401 });
    }

    await connectMongo();

    const userId = user.id;
    const userIds = [user.id, user._id].filter(Boolean);

    const existing = await Favorite.findOne({
      userId: { $in: userIds },
      venueId,
    });

    if (existing) {
      await Favorite.deleteOne({ _id: existing._id });
      return NextResponse.json({ success: true, isFavorite: false });
    }

    const favoriteId = crypto.randomUUID();
    const favorite = await Favorite.create({
      _id: favoriteId,
      userId,
      venueId,
    });

    return NextResponse.json({
      success: true,
      isFavorite: true,
      favorite: { ...favorite.toJSON(), id: favoriteId },
    });
  } catch (error: any) {
    console.error("POST /api/favorites error:", error);
    return NextResponse.json({ error: "Failed to update favorite" }, { status: 500 });
  }
}
