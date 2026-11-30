import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, City, User, Enquiry, Booking, Review, AuditLog } from "@/models";
import { authenticateApi } from "@/lib/auth";
import crypto from "crypto";

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");
    const cityName = searchParams.get("city");
    const type = searchParams.get("type");

    const query: any = { isArchived: { $ne: true } };

    if (status && status !== "ALL") {
      query.status = status;
    }
    if (type && type !== "ALL") {
      query.venueType = type;
    }
    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [{ name: regex }, { address: regex }];
    }

    const [rawVenues, cities] = await Promise.all([
      Venue.find(query).sort({ createdAt: -1 }).lean(),
      City.find().select("name slug areas").lean(),
    ]);

    const cityMap: Record<string, any> = {};
    cities.forEach((c: any) => {
      cityMap[c._id] = c;
      cityMap[c.slug] = c;
      cityMap[c.name] = c;
    });

    const ownerIds = rawVenues.map((v: any) => v.ownerId).filter(Boolean);
    const owners = await User.find({
      $or: [{ prismaId: { $in: ownerIds } }, { _id: { $in: ownerIds } }],
    })
      .select("name email phone ownerProfile")
      .lean();

    const ownerMap: Record<string, any> = {};
    owners.forEach((o: any) => {
      const uId = o.prismaId || String(o._id);
      ownerMap[uId] = o;
      ownerMap[String(o._id)] = o;
    });

    const venueIds = rawVenues.map((v: any) => v._id);
    const [enqCounts, bookCounts, reviewCounts] = await Promise.all([
      Enquiry.aggregate([
        { $match: { venueId: { $in: venueIds } } },
        { $group: { _id: "$venueId", count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
        { $match: { venueId: { $in: venueIds } } },
        { $group: { _id: "$venueId", count: { $sum: 1 } } },
      ]),
      Review.aggregate([
        { $match: { venueId: { $in: venueIds } } },
        { $group: { _id: "$venueId", count: { $sum: 1 } } },
      ]),
    ]);

    const enqMap: Record<string, number> = {};
    enqCounts.forEach((ec: any) => {
      enqMap[ec._id] = ec.count;
    });

    const bookMap: Record<string, number> = {};
    bookCounts.forEach((bc: any) => {
      bookMap[bc._id] = bc.count;
    });

    const reviewMap: Record<string, number> = {};
    reviewCounts.forEach((rc: any) => {
      reviewMap[rc._id] = rc.count;
    });

    let formattedVenues = rawVenues.map((v: any) => {
      const vId = v._id;
      const c = cityMap[v.cityId] || { name: v.cityId, id: v.cityId };
      const owner = ownerMap[v.ownerId] || null;

      return {
        ...v,
        id: vId,
        type: v.venueType,
        city: { id: c._id || c.id || v.cityId, name: c.name || v.cityId },
        area: { id: v.areaId || "", name: v.areaId || "" },
        owner: owner
          ? {
              id: owner.prismaId || String(owner._id),
              name: owner.name,
              email: owner.email,
              phone: owner.phone,
              ownerProfile: owner.ownerProfile
                ? {
                    businessName: owner.ownerProfile.businessName,
                    status: owner.ownerProfile.status,
                  }
                : null,
            }
          : null,
        _count: {
          enquiries: enqMap[vId] || 0,
          bookings: bookMap[vId] || 0,
          reviews: reviewMap[vId] || 0,
          images: v.images?.length || 0,
        },
      };
    });

    if (cityName && cityName !== "ALL") {
      formattedVenues = formattedVenues.filter(
        (v) => v.city.name.toLowerCase() === cityName.toLowerCase()
      );
    }

    const formattedCities = cities.map((c: any) => ({
      id: c._id || c.id,
      name: c.name,
    }));

    return NextResponse.json({
      success: true,
      data: { venues: formattedVenues, cities: formattedCities },
      venues: formattedVenues,
      cities: formattedCities,
    });
  } catch (error) {
    console.error("GET /api/admin/venues error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch venues" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const body = await request.json();
    const { name, type, address, cityId, areaId, capacity, startingPrice, description, ownerId, images } = body;

    if (!name || !type || !cityId || !startingPrice) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Required fields missing" } },
        { status: 400 }
      );
    }

    const slugBase = name.toLowerCase().replace(/[^a-z0-9]+/g, "-");
    const slug = `${slugBase}-${Math.floor(1000 + Math.random() * 9000)}`;

    const venueImages =
      Array.isArray(images) && images.length > 0
        ? images.map((img: any, idx: number) => ({
            _id: crypto.randomUUID(),
            url: img.url,
            caption: img.caption || `${img.category || "Main Hall"} view`,
            category: img.category || "Main Hall",
            isCover: img.isPrimary !== undefined ? Boolean(img.isPrimary) : idx === 0,
            displayOrder: idx,
          }))
        : [];

    const venueId = crypto.randomUUID();
    const venue = await Venue.create({
      _id: venueId,
      name,
      slug,
      type: type || "Banquet Hall",
      venueType: type || "Banquet Hall",
      address: address || "City Center",
      cityId,
      areaId: areaId || null,
      capacity: Number(capacity) || 500,
      maxCapacity: Number(capacity) || 500,
      minCapacity: Math.round((Number(capacity) || 500) * 0.25),
      startingPrice: Number(startingPrice) || 50000,
      rentPerDay: Number(startingPrice),
      description: description || `${name} is an event venue suitable for weddings and celebrations.`,
      ownerId: ownerId || null,
      status: "APPROVED",
      isVerified: true,
      images: venueImages,
      coverImage: venueImages[0]?.url || "https://images.unsplash.com/photo-1519167758481-83f550bb49b3?q=80&w=1200",
    });

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: auth.user!.id,
      userName: auth.user!.name,
      userRole: "ADMIN",
      action: "CREATED_VENUE",
      entity: "Venue",
      entityId: venueId,
      newValue: JSON.stringify({ name: venue.name, status: "APPROVED" }),
    });

    return NextResponse.json({
      success: true,
      data: { venue },
      message: "Venue created successfully",
    });
  } catch (error) {
    console.error("POST /api/admin/venues error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to create venue" } },
      { status: 500 }
    );
  }
}
