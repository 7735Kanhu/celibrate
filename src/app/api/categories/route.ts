import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { EventCategory, VenueCategory } from "@/models";

export async function GET() {
  try {
    await connectMongo();

    const [eventCategoriesRaw, venueCategoriesRaw] = await Promise.all([
      EventCategory.find().sort({ name: 1 }).lean(),
      VenueCategory.find().sort({ name: 1 }).lean(),
    ]);

    const eventCategories = eventCategoriesRaw.map((ec: any) => ({
      ...ec,
      id: ec._id || ec.id,
    }));

    const venueCategories = venueCategoriesRaw.map((vc: any) => ({
      ...vc,
      id: vc._id || vc.id,
    }));

    return NextResponse.json({ eventCategories, venueCategories });
  } catch (error: any) {
    console.error("GET /api/categories error:", error);
    return NextResponse.json({ error: "Failed to fetch categories" }, { status: 500 });
  }
}
