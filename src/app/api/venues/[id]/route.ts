import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, City, Review } from "@/models";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    await connectMongo();

    const { id } = await params;

    const venueRaw = await Venue.findOne({
      $or: [{ _id: id }, { slug: id }],
    }).lean();

    if (!venueRaw) {
      return NextResponse.json({ error: "Venue not found" }, { status: 404 });
    }

    const [cityRaw, reviewsRaw, similarVenuesRaw] = await Promise.all([
      City.findOne({ $or: [{ _id: venueRaw.cityId }, { slug: venueRaw.cityId }] }).lean(),
      Review.find({ venueId: venueRaw._id, status: "APPROVED" })
        .sort({ createdAt: -1 })
        .limit(10)
        .lean(),
      Venue.find({
        _id: { $ne: venueRaw._id },
        $or: [{ cityId: venueRaw.cityId }, { venueType: venueRaw.venueType }],
        isArchived: { $ne: true },
      })
        .limit(4)
        .lean(),
    ]);

    const matchingArea = cityRaw?.areas?.find(
      (a: any) => a._id === venueRaw.areaId || a.id === venueRaw.areaId
    );

    const formattedVenue = {
      ...venueRaw,
      id: venueRaw._id,
      type: venueRaw.venueType,
      capacity: venueRaw.maxCapacity,
      startingPrice: venueRaw.rentPerDay || (venueRaw.pricePerPlateVeg ? venueRaw.pricePerPlateVeg * 100 : 50000),
      city: cityRaw ? { id: cityRaw._id, name: cityRaw.name, slug: cityRaw.slug } : { id: venueRaw.cityId, name: venueRaw.cityId },
      area: matchingArea ? { id: matchingArea._id, name: matchingArea.name } : null,
      images: (venueRaw.images || []).map((img: any) => ({
        ...img,
        id: img._id || img.id,
        isPrimary: img.isCover,
      })),
      amenities: (venueRaw.amenities || []).map((a: any) => ({ ...a, id: a._id || a.id })),
      packages: (venueRaw.packages || []).map((p: any) => ({ ...p, id: p._id || p.id })),
      reviews: reviewsRaw.map((r: any) => ({ ...r, id: r._id })),
    };

    const formattedSimilar = similarVenuesRaw.map((sv: any) => ({
      ...sv,
      id: sv._id,
      type: sv.venueType,
      city: { name: cityRaw?.name || sv.cityId },
      images: (sv.images || []).filter((img: any) => img.isCover).map((img: any) => ({
        url: img.url,
        isPrimary: true,
      })),
    }));

    return NextResponse.json({ venue: formattedVenue, similarVenues: formattedSimilar });
  } catch (error: any) {
    console.error("GET /api/venues/[id] error:", error);
    return NextResponse.json({ error: "Failed to fetch venue detail" }, { status: 500 });
  }
}
