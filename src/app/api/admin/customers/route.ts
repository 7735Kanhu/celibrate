import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { User, Enquiry, Booking, Review } from "@/models";
import { authenticateApi } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const auth = await authenticateApi(["ADMIN"]);
    if (!auth.authenticated) return auth.errorResponse!;

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search") || "";
    const status = searchParams.get("status");

    const query: any = { role: "CUSTOMER" };

    if (status === "ACTIVE") query.isActive = true;
    if (status === "INACTIVE") query.isActive = false;

    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [{ name: regex }, { email: regex }, { phone: regex }, { city: regex }];
    }

    const customers = await User.find(query).sort({ createdAt: -1 }).lean();

    const emails = customers.map((c: any) => c.email.toLowerCase());
    const userIds = customers.map((c: any) => c.prismaId || String(c._id));

    // Enquiry counts
    const enqCounts = await Enquiry.aggregate([
      {
        $match: {
          $or: [{ customerEmail: { $in: emails } }, { userId: { $in: userIds } }],
        },
      },
      {
        $group: {
          _id: { $toLower: "$customerEmail" },
          count: { $sum: 1 },
        },
      },
    ]);
    const enqMap: Record<string, number> = {};
    enqCounts.forEach((ec: any) => {
      enqMap[ec._id] = ec.count;
    });

    // Booking counts
    const bookings = await Booking.find({
      customerEmail: { $in: emails },
    })
      .select("customerEmail")
      .lean();

    const bookingMap: Record<string, number> = {};
    bookings.forEach((b: any) => {
      const email = b.customerEmail.toLowerCase();
      bookingMap[email] = (bookingMap[email] || 0) + 1;
    });

    // Review counts
    const reviewCounts = await Review.aggregate([
      { $match: { userId: { $in: userIds } } },
      { $group: { _id: "$userId", count: { $sum: 1 } } },
    ]);
    const reviewMap: Record<string, number> = {};
    reviewCounts.forEach((rc: any) => {
      reviewMap[rc._id] = rc.count;
    });

    const enrichedCustomers = customers.map((c: any) => {
      const id = c.prismaId || String(c._id);
      const email = c.email.toLowerCase();
      return {
        id,
        _id: String(c._id),
        name: c.name,
        email: c.email,
        phone: c.phone || null,
        city: c.city || null,
        isActive: Boolean(c.isActive),
        isVerified: Boolean(c.isVerified),
        createdAt: c.createdAt,
        _count: {
          enquiries: enqMap[email] || 0,
          reviews: reviewMap[id] || 0,
        },
        totalBookings: bookingMap[email] || 0,
      };
    });

    return NextResponse.json({
      success: true,
      data: { customers: enrichedCustomers },
      customers: enrichedCustomers,
    });
  } catch (error) {
    console.error("GET /api/admin/customers error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch customers" } },
      { status: 500 }
    );
  }
}
