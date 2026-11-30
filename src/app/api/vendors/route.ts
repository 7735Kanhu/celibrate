import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Vendor } from "@/models";

export async function GET(request: Request) {
  try {
    await connectMongo();

    const { searchParams } = new URL(request.url);
    const category = searchParams.get("category");
    const city = searchParams.get("city");

    const query: any = {};
    if (category) query.category = category;
    if (city) query.city = city;

    const rawVendors = await Vendor.find(query).sort({ rating: -1 }).lean();

    const vendors = rawVendors.map((v: any) => ({
      ...v,
      id: v._id,
      services: (v.services || []).map((s: any) => ({ ...s, id: s._id || s.id })),
    }));

    return NextResponse.json({ vendors });
  } catch (error: any) {
    console.error("GET /api/vendors error:", error);
    return NextResponse.json({ error: "Failed to fetch vendors" }, { status: 500 });
  }
}
