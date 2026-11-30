import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, City, EventCategory } from "@/models";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);
    const q = searchParams.get("q")?.trim() || "";

    if (!q || q.length < 2) {
      return NextResponse.json({
        venues: [],
        cities: [],
        categories: [],
      });
    }

    await connectMongo();

    const regex = new RegExp(q, "i");

    const [venuesRaw, citiesRaw, categoriesRaw] = await Promise.all([
      Venue.find({
        $or: [{ name: regex }, { venueType: regex }, { address: regex }],
        isArchived: { $ne: true },
      })
        .limit(5)
        .lean(),
      City.find({ name: regex }).limit(5).lean(),
      EventCategory.find({ name: regex }).limit(5).lean(),
    ]);

    const venues = venuesRaw.map((v: any) => ({
      id: v._id,
      name: v.name,
      slug: v.slug,
      type: v.venueType,
      startingPrice: v.rentPerDay,
      city: { name: v.cityId },
    }));

    const cities = citiesRaw.map((c: any) => ({
      id: c._id || c.id,
      name: c.name,
      slug: c.slug,
      venueCount: c.areas?.length || 0,
    }));

    const categories = categoriesRaw.map((cat: any) => ({
      id: cat._id || cat.id,
      name: cat.name,
      slug: cat.slug,
    }));

    return NextResponse.json({ venues, cities, categories });
  } catch (error: any) {
    console.error("GET /api/search error:", error);
    return NextResponse.json({ error: "Failed search query" }, { status: 500 });
  }
}
