import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { City } from "@/models";

export async function GET() {
  try {
    await connectMongo();

    const rawCities = await City.find().sort({ isPopular: -1, name: 1 }).lean();

    const cities = rawCities.map((c: any) => ({
      ...c,
      id: c._id || c.id,
      areas: (c.areas || []).map((a: any) => ({ ...a, id: a._id || a.id })),
    }));

    return NextResponse.json({ cities });
  } catch (error: any) {
    console.error("GET /api/cities error:", error);
    return NextResponse.json({ error: "Failed to fetch cities" }, { status: 500 });
  }
}
