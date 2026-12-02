import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { getCachedCities } from "@/lib/data-cache";
import { Venue } from "@/models";

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const cityParam = searchParams.get("city");
    const areaParam = searchParams.get("area");
    const venueType = searchParams.get("venueType");
    const guestCapacity = searchParams.get("guestCapacity");
    const minPrice = searchParams.get("minPrice");
    const maxPrice = searchParams.get("maxPrice");
    const amenities = searchParams.get("amenities")?.split(",");
    const search = searchParams.get("search");
    const sort = searchParams.get("sort") || "recommended";
    const isFeatured = searchParams.get("featured") === "true";

    const page = parseInt(searchParams.get("page") || "1", 10);
    const limit = parseInt(searchParams.get("limit") || "12", 10);
    const skip = (page - 1) * limit;

    const query: any = { isArchived: { $ne: true } };

    if (isFeatured) {
      query.isFeatured = true;
    }

    if (venueType) {
      query.venueType = venueType;
    }

    if (guestCapacity) {
      const cap = parseInt(guestCapacity, 10);
      if (!isNaN(cap)) {
        query.maxCapacity = { $gte: cap };
      }
    }

    if (minPrice || maxPrice) {
      query.rentPerDay = {};
      if (minPrice) query.rentPerDay.$gte = parseFloat(minPrice);
      if (maxPrice) query.rentPerDay.$lte = parseFloat(maxPrice);
    }

    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [{ name: regex }, { description: regex }, { address: regex }];
    }

    if (amenities && amenities.length > 0) {
      query["amenities.name"] = { $in: amenities };
    }

    const [, cities] = await Promise.all([connectMongo(), getCachedCities()]);
    const cityMap: Record<string, any> = {};
    cities.forEach((c: any) => {
      cityMap[c._id] = c;
      cityMap[c.slug] = c;
      cityMap[c.name.toLowerCase()] = c;
    });

    if (cityParam) {
      const matchedCity = cityMap[cityParam.toLowerCase()];
      if (matchedCity) {
        query.cityId = matchedCity._id;
      } else {
        query.cityId = cityParam;
      }
    }

    if (areaParam) {
      query.areaId = areaParam;
    }

    let sortOption: any = { rating: -1 };
    if (sort === "price-low") sortOption = { rentPerDay: 1 };
    else if (sort === "price-high") sortOption = { rentPerDay: -1 };
    else if (sort === "rating") sortOption = { rating: -1 };
    else if (sort === "popular") sortOption = { reviewCount: -1 };
    else if (sort === "newest") sortOption = { createdAt: -1 };

    const [rawVenues, total] = await Promise.all([
      Venue.find(query)
        .select("_id name slug venueType type maxCapacity capacity rentPerDay startingPrice pricePerPlateVeg pricePerPlateNonVeg rating reviewCount cityId cityName areaId address coverImage images isFeatured isVerified")
        .sort(sortOption)
        .skip(skip)
        .limit(limit)
        .lean(),
      Venue.countDocuments(query),
    ]);

    const formattedVenues = rawVenues.map((v: any) => {
      const c = cityMap[v.cityId] || { name: v.cityId, id: v.cityId, areas: [] };
      const matchingArea = c.areas?.find((a: any) => a._id === v.areaId || a.id === v.areaId || a.slug === v.areaId);

      return {
        ...v,
        id: v._id,
        type: v.venueType,
        capacity: v.maxCapacity,
        startingPrice: v.rentPerDay || (v.pricePerPlateVeg ? v.pricePerPlateVeg * 100 : 50000),
        city: { id: c._id || c.id || v.cityId, name: c.name || v.cityId, slug: c.slug || v.cityId },
        area: matchingArea ? { id: matchingArea._id || matchingArea.id, name: matchingArea.name, slug: matchingArea.slug } : null,
        images: (v.images || []).map((img: any) => ({
          ...img,
          id: img._id || img.id,
          isPrimary: img.isCover,
        })),
        amenities: (v.amenities || []).map((a: any) => ({ ...a, id: a._id || a.id })),
        packages: (v.packages || []).map((p: any) => ({ ...p, id: p._id || p.id })),
      };
    });

    return NextResponse.json({
      venues: formattedVenues,
      pagination: {
        total,
        page,
        limit,
        totalPages: Math.ceil(total / limit),
      },
    });
  } catch (error: any) {
    console.error("GET /api/venues error:", error);
    return NextResponse.json({ error: "Failed to fetch venues" }, { status: 500 });
  }
}
