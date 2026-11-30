import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Enquiry, Booking, Commission, Venue } from "@/models";
import { authenticateApi } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const range = searchParams.get("range") || "THIS_MONTH";

    const now = new Date();
    let startDate: Date | undefined;

    if (range === "TODAY") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    } else if (range === "YESTERDAY") {
      startDate = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
    } else if (range === "THIS_WEEK") {
      startDate = new Date(now.getTime() - 7 * 24 * 60 * 60 * 1000);
    } else if (range === "THIS_MONTH") {
      startDate = new Date(now.getFullYear(), now.getMonth(), 1);
    } else if (range === "LAST_MONTH") {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    } else if (range === "THIS_YEAR") {
      startDate = new Date(now.getFullYear(), 0, 1);
    }

    const dateFilter = startDate ? { createdAt: { $gte: startDate } } : {};

    const [
      totalEnquiries,
      bookedEnquiries,
      totalBookings,
      bookingFinancialsRes,
      commissionsRes,
      topVenuesRaw,
    ] = await Promise.all([
      Enquiry.countDocuments(dateFilter),
      Enquiry.countDocuments({ ...dateFilter, status: "BOOKED" }),
      Booking.countDocuments(dateFilter),
      Booking.aggregate([
        { $match: dateFilter },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$totalAmount" },
            paidAmount: { $sum: "$paidAmount" },
            balanceAmount: { $sum: "$balanceAmount" },
          },
        },
      ]),
      Commission.aggregate([
        { $match: dateFilter },
        { $group: { _id: null, commissionAmount: { $sum: "$commissionAmount" } } },
      ]),
      Booking.aggregate([
        { $match: dateFilter },
        {
          $group: {
            _id: "$venueId",
            count: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
        { $sort: { count: -1 } },
        { $limit: 5 },
      ]),
    ]);

    const bookingFinancials = bookingFinancialsRes[0] || { totalAmount: 0, paidAmount: 0, balanceAmount: 0 };
    const commissions = commissionsRes[0] || { commissionAmount: 0 };

    const venueIds = topVenuesRaw.map((tv: any) => tv._id);
    const venues = await Venue.find({ _id: { $in: venueIds } }).select("name").lean();
    const venueMap: Record<string, string> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v.name;
    });

    const enrichedTopVenues = topVenuesRaw.map((tv: any) => ({
      name: venueMap[tv._id] || "Venue",
      bookings: tv.count,
      revenue: tv.revenue || 0,
    }));

    const conversionRate = totalEnquiries > 0 ? Math.round((bookedEnquiries / totalEnquiries) * 100) : 0;

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalEnquiries,
          bookedEnquiries,
          conversionRate,
          totalBookings,
          totalBookingValue: bookingFinancials.totalAmount || 0,
          totalCollected: bookingFinancials.paidAmount || 0,
          pendingPayments: bookingFinancials.balanceAmount || 0,
          platformRevenue: commissions.commissionAmount || (bookingFinancials.totalAmount || 0) * 0.05,
        },
        topVenues: enrichedTopVenues,
      },
    });
  } catch (error) {
    console.error("GET /api/admin/reports error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to generate admin reports" } }, { status: 500 });
  }
}
