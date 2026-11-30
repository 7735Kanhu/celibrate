import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Venue, Enquiry, Booking } from "@/models";
import { authenticateApi } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");

    const query: any = { role: "VENUE_OWNER" };

    if (status && status !== "ALL") {
      query["ownerProfile.status"] = status;
    }

    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [
        { name: regex },
        { email: regex },
        { phone: regex },
        { city: regex },
        { "ownerProfile.businessName": regex },
        { "ownerProfile.ownerName": regex },
      ];
    }

    const owners = await User.find(query).sort({ createdAt: -1 }).lean();

    const ownerIds = owners.map((o: any) => o.prismaId || String(o._id));

    // Get venues for all these owners
    const venues = await Venue.find({
      ownerId: { $in: ownerIds },
      isArchived: { $ne: true },
    }).lean();

    // Map venues by ownerId
    const venuesByOwner: Record<string, any[]> = {};
    const venueIds: string[] = [];

    venues.forEach((v: any) => {
      const vId = v._id;
      venueIds.push(vId);
      if (!venuesByOwner[v.ownerId]) venuesByOwner[v.ownerId] = [];
      venuesByOwner[v.ownerId].push({
        id: vId,
        _id: vId,
        name: v.name,
        slug: v.slug,
        status: v.status,
        city: { name: v.cityId },
        _count: { enquiries: 0, bookings: 0 },
      });
    });

    // Count enquiries & bookings per venue
    const [enqCounts, bookCounts] = await Promise.all([
      Enquiry.aggregate([
        { $match: { venueId: { $in: venueIds } } },
        { $group: { _id: "$venueId", count: { $sum: 1 } } },
      ]),
      Booking.aggregate([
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

    // Attach counts to venues
    Object.values(venuesByOwner).forEach((vList) => {
      vList.forEach((v) => {
        v._count.enquiries = enqMap[v.id] || 0;
        v._count.bookings = bookMap[v.id] || 0;
      });
    });

    const formattedOwners = owners.map((o: any) => {
      const uId = o.prismaId || String(o._id);
      const prof = o.ownerProfile || {
        _id: uId,
        id: uId,
        businessName: o.name,
        ownerName: o.name,
        phone: o.phone,
        email: o.email,
        city: o.city,
        status: "APPROVED",
      };

      return {
        id: prof._id || uId,
        _id: prof._id || uId,
        userId: uId,
        businessName: prof.businessName,
        ownerName: prof.ownerName,
        phone: prof.phone,
        email: prof.email,
        city: prof.city,
        address: prof.address,
        status: prof.status,
        verifiedAt: prof.verifiedAt,
        createdAt: o.createdAt,
        user: {
          id: uId,
          _id: String(o._id),
          isActive: Boolean(o.isActive),
          isVerified: Boolean(o.isVerified),
          createdAt: o.createdAt,
          venues: venuesByOwner[uId] || [],
        },
      };
    });

    return NextResponse.json({
      success: true,
      data: { owners: formattedOwners },
      owners: formattedOwners,
    });
  } catch (error) {
    console.error("GET /api/admin/owners error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch venue owners" } },
      { status: 500 }
    );
  }
}
