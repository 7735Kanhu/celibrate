import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Booking, Venue, Quotation, BookingPayment } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import { convertOrDirectBooking } from "@/lib/bookingService";

export async function GET(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser) {
      return NextResponse.json(
        { success: false, error: { code: "UNAUTHORIZED", message: "Authentication required" } },
        { status: 401 }
      );
    }

    await connectMongo();

    const { searchParams } = new URL(request.url);
    const venueId = searchParams.get("venueId");
    const status = searchParams.get("status");
    const search = searchParams.get("search");

    const query: any = {};

    if (currentUser.role === "VENUE_OWNER") {
      const ownerIds = [currentUser.id, currentUser._id].filter(Boolean);
      const ownedVenues = await Venue.find({ ownerId: { $in: ownerIds } }).select("_id").lean();
      const ownedIds = ownedVenues.map((v: any) => v._id);

      if (venueId && venueId !== "ALL") {
        query.venueId = venueId;
      } else {
        query.venueId = { $in: ownedIds };
      }
    } else if (currentUser.role === "ADMIN") {
      if (venueId && venueId !== "ALL") {
        query.venueId = venueId;
      }
    } else if (currentUser.role === "CUSTOMER") {
      query.$or = [
        { customerEmail: currentUser.email.toLowerCase().trim() },
        { customerId: currentUser.id },
      ];
      if (currentUser._id) query.$or.push({ customerId: currentUser._id });
    }

    if (status && status !== "ALL") {
      query.status = status;
    }

    if (search) {
      const regex = new RegExp(search, "i");
      const searchConditions = [
        { bookingNumber: regex },
        { customerName: regex },
        { customerPhone: regex },
        { customerEmail: regex },
      ];
      if (query.$or) {
        query.$and = [{ $or: query.$or }, { $or: searchConditions }];
        delete query.$or;
      } else {
        query.$or = searchConditions;
      }
    }

    const bookings = await Booking.find(query).sort({ eventDate: 1 }).lean();

    const venueIds = bookings.map((b: any) => b.venueId);
    const bookingIds = bookings.map((b: any) => b._id);
    const quotationIds = bookings.map((b: any) => b.quotationId).filter(Boolean);

    const [venues, quotations, payments] = await Promise.all([
      Venue.find({ _id: { $in: venueIds } }).select("name slug address cityId").lean(),
      Quotation.find({ _id: { $in: quotationIds } }).select("quotationNumber grandTotal").lean(),
      BookingPayment.find({ bookingId: { $in: bookingIds } }).sort({ paymentDate: -1 }).lean(),
    ]);

    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const quotationMap: Record<string, any> = {};
    quotations.forEach((q: any) => {
      quotationMap[q._id] = q;
    });

    const paymentMap: Record<string, any[]> = {};
    payments.forEach((p: any) => {
      if (!paymentMap[p.bookingId]) paymentMap[p.bookingId] = [];
      paymentMap[p.bookingId].push({ ...p, id: p._id });
    });

    const formattedBookings = bookings.map((b: any) => {
      const v = venueMap[b.venueId] || { name: "Venue", slug: "", address: "", cityId: "" };
      const q = quotationMap[b.quotationId];

      return {
        ...b,
        id: b._id,
        venue: {
          id: b.venueId,
          name: v.name,
          slug: v.slug,
          address: v.address,
          city: { name: v.cityId },
        },
        quotation: q ? { id: q._id, quotationNumber: q.quotationNumber, total: q.grandTotal } : null,
        payments: paymentMap[b._id] || [],
        schedules: (b.schedules || []).map((s: any) => ({ ...s, id: s._id || s.id })),
      };
    });

    return NextResponse.json({
      success: true,
      data: { bookings: formattedBookings },
      bookings: formattedBookings,
    });
  } catch (error) {
    console.error("GET /api/bookings error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch bookings" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "ADMIN" && currentUser.role !== "VENUE_OWNER")) {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Customers cannot create bookings. Only Admin and Venue Owners can confirm bookings internally." },
        },
        { status: 403 }
      );
    }

    const body = await request.json();
    const {
      enquiryId,
      quotationId,
      venueId,
      customerId,
      customerName,
      customerPhone,
      customerEmail,
      eventType,
      eventDate,
      timeSlot,
      guestCount,
      totalAmount,
      advanceAmount = 0,
      paymentMethod = "UPI",
      referenceNumber,
      specialNotes,
    } = body;

    if (!venueId || !customerName || !customerPhone || !eventType || !eventDate || !totalAmount) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Missing required booking details" } },
        { status: 400 }
      );
    }

    const booking = await convertOrDirectBooking({
      enquiryId,
      quotationId,
      venueId,
      customerId,
      customerName,
      customerPhone,
      customerEmail: customerEmail || "",
      eventType,
      eventDate,
      timeSlot,
      guestCount: Number(guestCount) || 200,
      totalAmount: Number(totalAmount),
      advanceAmount: Number(advanceAmount),
      paymentMethod,
      referenceNumber,
      specialNotes,
      actorRole: currentUser.role as "ADMIN" | "VENUE_OWNER",
      actorUserId: currentUser.id,
      recordedByName: currentUser.name,
    });

    return NextResponse.json({
      success: true,
      data: { booking },
      message: `Booking ${booking.bookingNumber} confirmed successfully!`,
    });
  } catch (error: any) {
    console.error("POST /api/bookings error:", error);
    if (error.message?.includes("already booked")) {
      return NextResponse.json(
        { success: false, error: { code: "DOUBLE_BOOKING_CONFLICT", message: error.message } },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: error.message || "Failed to create booking" } },
      { status: 500 }
    );
  }
}
