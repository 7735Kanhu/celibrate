import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, Enquiry, Booking } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Venue Owner access required" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueIdParam = searchParams.get("venueId");

    const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);

    const venueQuery: any = { isArchived: { $ne: true } };
    if (currentUser.role !== "ADMIN") {
      venueQuery.ownerId = { $in: ownerIds };
    }

    const ownedVenues = await Venue.find(venueQuery).lean();

    if (ownedVenues.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          venues: [],
          currentVenue: null,
          stats: {
            newEnquiries: 0,
            pendingFollowUps: 0,
            upcomingEvents: 0,
            confirmedBookings: 0,
            monthlyBookingValue: 0,
            pendingPayments: 0,
          },
          todayFollowUps: [],
          upcomingBookings: [],
          ownerProfile: currentUser.ownerProfile,
        },
      });
    }

    const formattedOwnedVenues = ownedVenues.map((v: any) => ({
      id: v._id,
      _id: v._id,
      name: v.name,
      slug: v.slug,
      type: v.venueType,
      status: v.status,
      capacity: v.maxCapacity,
      city: { name: v.cityId },
    }));

    const selectedVenue = venueIdParam && venueIdParam !== "ALL"
      ? formattedOwnedVenues.find((v) => v.id === venueIdParam) || formattedOwnedVenues[0]
      : formattedOwnedVenues[0];

    const todayStart = new Date();
    todayStart.setHours(0, 0, 0, 0);
    const todayEnd = new Date();
    todayEnd.setHours(23, 59, 59, 999);

    const now = new Date();
    const currentMonthStart = new Date(now.getFullYear(), now.getMonth(), 1);

    const targetVenueIds = venueIdParam && venueIdParam !== "ALL"
      ? [selectedVenue.id]
      : formattedOwnedVenues.map((v) => v.id);

    const venueFilter = { venueId: { $in: targetVenueIds } };

    const [
      newEnquiries,
      upcomingEvents,
      confirmedBookings,
      totalBalancesRes,
      monthBookingSumsRes,
      upcomingBookingsRaw,
      recentEnquiriesRaw,
      enquiriesWithFollowUps,
    ] = await Promise.all([
      Enquiry.countDocuments({ ...venueFilter, status: "NEW" }),
      Booking.countDocuments({
        ...venueFilter,
        eventDate: { $gte: now },
        status: "CONFIRMED",
      }),
      Booking.countDocuments({ ...venueFilter, status: "CONFIRMED" }),
      Booking.aggregate([
        { $match: venueFilter },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$totalAmount" },
            balanceAmount: { $sum: "$balanceAmount" },
          },
        },
      ]),
      Booking.aggregate([
        { $match: { ...venueFilter, createdAt: { $gte: currentMonthStart } } },
        { $group: { _id: null, totalAmount: { $sum: "$totalAmount" } } },
      ]),
      Booking.find({
        ...venueFilter,
        eventDate: { $gte: now },
        status: { $ne: "CANCELLED" },
      })
        .sort({ eventDate: 1 })
        .limit(5)
        .lean(),
      Enquiry.find(venueFilter).sort({ createdAt: -1 }).limit(5).lean(),
      Enquiry.find({
        ...venueFilter,
        "followUps.date": { $gte: todayStart, $lte: todayEnd },
      }).lean(),
    ]);

    const totalBalances = totalBalancesRes[0] || { totalAmount: 0, balanceAmount: 0 };
    const monthBookingSums = monthBookingSumsRes[0] || { totalAmount: 0 };

    const venueMap: Record<string, string> = {};
    formattedOwnedVenues.forEach((v) => {
      venueMap[v.id] = v.name;
    });

    const upcomingBookings = upcomingBookingsRaw.map((b: any) => ({
      ...b,
      id: b._id,
      venue: { name: venueMap[b.venueId] || "Venue" },
    }));

    const recentEnquiries = recentEnquiriesRaw.map((e: any) => ({
      ...e,
      id: e.prismaEnquiryId || String(e._id),
    }));

    // Flatten today's followups
    const todayFollowUps: any[] = [];
    enquiriesWithFollowUps.forEach((eq: any) => {
      if (Array.isArray(eq.followUps)) {
        eq.followUps.forEach((f: any) => {
          const fDate = new Date(f.date);
          if (fDate >= todayStart && fDate <= todayEnd) {
            todayFollowUps.push({
              ...f,
              id: f._id,
              enquiry: {
                enquiryNumber: eq.enquiryNumber,
                eventType: eq.eventType,
              },
            });
          }
        });
      }
    });

    let pendingFollowUps = 0;
    enquiriesWithFollowUps.forEach((eq: any) => {
      if (Array.isArray(eq.followUps)) {
        pendingFollowUps += eq.followUps.filter((f: any) => f.status === "Pending").length;
      }
    });

    return NextResponse.json({
      success: true,
      data: {
        venues: formattedOwnedVenues,
        currentVenue: selectedVenue,
        ownerProfile: currentUser.ownerProfile,
        stats: {
          newEnquiries,
          pendingFollowUps,
          upcomingEvents,
          confirmedBookings,
          monthlyBookingValue: monthBookingSums.totalAmount || (totalBalances.totalAmount || 0) * 0.4,
          pendingPayments: totalBalances.balanceAmount || 0,
          totalRevenue: totalBalances.totalAmount || 0,
        },
        todayFollowUps,
        upcomingBookings,
        recentEnquiries,
      },
    });
  } catch (error) {
    console.error("GET /api/owner/dashboard error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to load owner dashboard data" } },
      { status: 500 }
    );
  }
}
