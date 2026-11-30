import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, Enquiry, Booking, EventExpense, Commission } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } }, { status: 403 });
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");

    const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);
    const venueQuery: any = { isArchived: { $ne: true } };
    if (currentUser.role !== "ADMIN") {
      venueQuery.ownerId = { $in: ownerIds };
    }
    if (venueId && venueId !== "ALL") {
      venueQuery.$or = [{ _id: venueId }, { id: venueId }];
    }

    const venues = await Venue.find(venueQuery).select("_id").lean();
    const venueIds = venues.map((v: any) => v._id);

    const venueFilter = { venueId: { $in: venueIds } };

    const [
      totalEnquiries,
      bookedEnquiries,
      totalBookings,
      confirmedBookings,
      bookingSumsRes,
      expensesSumRes,
      commissionsRes,
      eventTypesRaw,
    ] = await Promise.all([
      Enquiry.countDocuments(venueFilter),
      Enquiry.countDocuments({ ...venueFilter, status: "BOOKED" }),
      Booking.countDocuments(venueFilter),
      Booking.countDocuments({ ...venueFilter, status: "CONFIRMED" }),
      Booking.aggregate([
        { $match: venueFilter },
        {
          $group: {
            _id: null,
            totalAmount: { $sum: "$totalAmount" },
            paidAmount: { $sum: "$paidAmount" },
            balanceAmount: { $sum: "$balanceAmount" },
          },
        },
      ]),
      EventExpense.aggregate([
        { $match: venueFilter },
        { $group: { _id: null, amount: { $sum: "$amount" } } },
      ]),
      Commission.aggregate([
        { $match: venueFilter },
        {
          $group: {
            _id: null,
            commissionAmount: { $sum: "$commissionAmount" },
            ownerAmount: { $sum: "$ownerAmount" },
          },
        },
      ]),
      Booking.aggregate([
        { $match: venueFilter },
        {
          $group: {
            _id: "$eventType",
            count: { $sum: 1 },
            revenue: { $sum: "$totalAmount" },
          },
        },
      ]),
    ]);

    const bookingSums = bookingSumsRes[0] || { totalAmount: 0, paidAmount: 0, balanceAmount: 0 };
    const expensesSum = expensesSumRes[0] || { amount: 0 };
    const commissions = commissionsRes[0] || { commissionAmount: 0, ownerAmount: 0 };

    const grossValue = bookingSums.totalAmount || 0;
    const platformCommission = commissions.commissionAmount || Math.round(grossValue * 0.05);
    const netOwnerAmount = commissions.ownerAmount || (grossValue - platformCommission);
    const totalExpenses = expensesSum.amount || 0;
    const estimatedNetProfit = netOwnerAmount - totalExpenses;
    const conversionRate = totalEnquiries > 0 ? Math.round((bookedEnquiries / totalEnquiries) * 100) : 0;

    return NextResponse.json({
      success: true,
      data: {
        summary: {
          totalEnquiries,
          bookedEnquiries,
          conversionRate,
          totalBookings,
          confirmedBookings,
          grossBookingValue: grossValue,
          totalCollected: bookingSums.paidAmount || 0,
          pendingPayments: bookingSums.balanceAmount || 0,
          platformCommission,
          netOwnerAmount,
          totalExpenses,
          estimatedNetProfit,
        },
        eventTypes: eventTypesRaw.map((et: any) => ({
          type: et._id || "Other",
          bookings: et.count,
          revenue: et.revenue || 0,
        })),
      },
    });
  } catch (error) {
    console.error("GET /api/owner/reports error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to generate owner reports" } }, { status: 500 });
  }
}
