import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { City } from "@/models";
import { getCityVenueCountMap } from "@/lib/data-cache";

export async function GET() {
  try {
    await connectMongo();

    const rawCities = await City.find().sort({ isPopular: -1, name: 1 }).lean();
    const countsByCity = await getCityVenueCountMap(rawCities);

    const cities = rawCities.map((c: any) => ({
      ...c,
      id: c._id || c.id,
      venueCount: countsByCity[String(c._id)] ?? 0,
      areas: (c.areas || []).map((a: any) => ({ ...a, id: a._id || a.id })),
    }));

    return NextResponse.json({ cities });
  } catch (error: any) {
    console.error("GET /api/cities error:", error);
    return NextResponse.json({ error: "Failed to fetch cities" }, { status: 500 });
  }
}
