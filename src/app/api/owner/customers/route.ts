import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Venue, Enquiry, Booking } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "VENUE_OWNER" && currentUser.role !== "ADMIN")) {
      return NextResponse.json({ success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } }, { status: 403 });
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const search = searchParams.get("search");
    const venueId = searchParams.get("venueId");

    const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);
    const venueFilter: any = { isArchived: { $ne: true } };
    if (currentUser.role !== "ADMIN") {
      venueFilter.ownerId = { $in: ownerIds };
    }
    if (venueId && venueId !== "ALL") {
      venueFilter.$or = [{ _id: venueId }, { id: venueId }];
    }

    const venues = await Venue.find(venueFilter).select("name cityId").lean();
    const venueIds = venues.map((v: any) => v._id);
    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    if (venueIds.length === 0) {
      return NextResponse.json({
        success: true,
        data: {
          customers: [],
          stats: {
            totalCustomers: 0,
            bookedCustomers: 0,
            leadCustomers: 0,
            repeatCustomers: 0,
            totalRevenue: 0,
          },
        },
      });
    }

    const [enquiries, bookings] = await Promise.all([
      Enquiry.find({ venueId: { $in: venueIds } }).sort({ createdAt: -1 }).lean(),
      Booking.find({ venueId: { $in: venueIds } }).sort({ eventDate: -1 }).lean(),
    ]);

    const customerMap = new Map<string, any>();

    for (const enq of enquiries) {
      const cleanPhone = enq.customerPhone?.trim() || "";
      const cleanEmail = enq.customerEmail?.toLowerCase().trim() || "";
      const key = cleanPhone || cleanEmail || String(enq._id);

      if (!customerMap.has(key)) {
        customerMap.set(key, {
          id: key,
          name: enq.customerName,
          phone: enq.customerPhone,
          email: enq.customerEmail,
          city: "Bhubaneswar",
          enquiryCount: 0,
          bookingCount: 0,
          totalSpent: 0,
          latestEvent: enq.eventType,
          latestDate: enq.eventDate,
          firstSeen: enq.createdAt,
          enquiries: [],
          bookings: [],
        });
      }
      const existing = customerMap.get(key);
      existing.enquiryCount += 1;
      existing.enquiries.push({
        id: enq.prismaEnquiryId || String(enq._id),
        enquiryNumber: enq.enquiryNumber,
        eventType: enq.eventType,
        eventDate: enq.eventDate,
        guestCount: enq.guestCount,
        budget: enq.budget,
        status: enq.status,
        venueName: venueMap[enq.venueId]?.name || enq.venueName,
        createdAt: enq.createdAt,
      });

      if (!existing.latestDate || new Date(enq.eventDate) > new Date(existing.latestDate)) {
        existing.latestDate = enq.eventDate;
        existing.latestEvent = enq.eventType;
      }
    }

    for (const bk of bookings) {
      const cleanPhone = bk.customerPhone?.trim() || "";
      const cleanEmail = bk.customerEmail?.toLowerCase().trim() || "";
      const key = cleanPhone || cleanEmail || String(bk._id);

      if (!customerMap.has(key)) {
        customerMap.set(key, {
          id: key,
          name: bk.customerName,
          phone: bk.customerPhone,
          email: bk.customerEmail,
          city: "Bhubaneswar",
          enquiryCount: 0,
          bookingCount: 0,
          totalSpent: 0,
          latestEvent: bk.eventType,
          latestDate: bk.eventDate,
          firstSeen: bk.createdAt,
          enquiries: [],
          bookings: [],
        });
      }
      const existing = customerMap.get(key);
      existing.bookingCount += 1;
      existing.totalSpent += bk.totalAmount || 0;
      existing.bookings.push({
        id: bk._id,
        bookingNumber: bk.bookingNumber,
        eventType: bk.eventType,
        eventDate: bk.eventDate,
        timeSlot: bk.timeSlot,
        totalAmount: bk.totalAmount,
        paidAmount: bk.paidAmount,
        balanceAmount: bk.balanceAmount,
        paymentStatus: bk.paymentStatus,
        status: bk.status,
        venueName: venueMap[bk.venueId]?.name,
        createdAt: bk.createdAt,
      });

      if (!existing.latestDate || new Date(bk.eventDate) > new Date(existing.latestDate)) {
        existing.latestDate = bk.eventDate;
        existing.latestEvent = bk.eventType;
      }
    }

    let customers = Array.from(customerMap.values());

    const stats = {
      totalCustomers: customers.length,
      bookedCustomers: customers.filter((c) => c.bookingCount > 0).length,
      leadCustomers: customers.filter((c) => c.bookingCount === 0 && c.enquiryCount > 0).length,
      repeatCustomers: customers.filter((c) => c.bookingCount > 1 || (c.bookingCount >= 1 && c.enquiryCount > 1)).length,
      totalRevenue: customers.reduce((sum, c) => sum + c.totalSpent, 0),
    };

    if (search) {
      const q = search.toLowerCase();
      customers = customers.filter(
        (c) =>
          c.name.toLowerCase().includes(q) ||
          c.phone?.includes(q) ||
          c.email?.toLowerCase().includes(q) ||
          c.city?.toLowerCase().includes(q) ||
          c.latestEvent?.toLowerCase().includes(q)
      );
    }

    return NextResponse.json({
      success: true,
      data: { customers, stats },
      customers,
      stats,
    });
  } catch (error) {
    console.error("GET /api/owner/customers error:", error);
    return NextResponse.json({ success: false, error: { code: "SERVER_ERROR", message: "Failed to load customers" } }, { status: 500 });
  }
}
