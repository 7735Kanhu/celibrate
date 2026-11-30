import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { BookingPayment, Booking, Venue, Commission, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import crypto from "crypto";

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
    const method = searchParams.get("method");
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
      const userBookings = await Booking.find({
        $or: [
          { customerEmail: currentUser.email.toLowerCase().trim() },
          { customerId: currentUser.id },
        ],
      }).select("_id").lean();
      query.bookingId = { $in: userBookings.map((b: any) => b._id) };
    }

    if (method && method !== "ALL") {
      query.paymentMethod = method;
    }

    if (search) {
      const regex = new RegExp(search, "i");
      query.$or = [{ receiptNumber: regex }, { referenceNumber: regex }];
    }

    const payments = await BookingPayment.find(query).sort({ paymentDate: -1 }).lean();

    const venueIds = payments.map((p: any) => p.venueId);
    const bookingIds = payments.map((p: any) => p.bookingId);

    const [venues, bookings] = await Promise.all([
      Venue.find({ _id: { $in: venueIds } }).select("name cityId").lean(),
      Booking.find({ _id: { $in: bookingIds } }).lean(),
    ]);

    const venueMap: Record<string, any> = {};
    venues.forEach((v: any) => {
      venueMap[v._id] = v;
    });

    const bookingMap: Record<string, any> = {};
    bookings.forEach((b: any) => {
      bookingMap[b._id] = b;
    });

    const formattedPayments = payments.map((p: any) => {
      const v = venueMap[p.venueId] || { name: "Venue", cityId: "" };
      const b = bookingMap[p.bookingId] || {};

      return {
        ...p,
        id: p._id,
        venue: { id: p.venueId, name: v.name, city: { name: v.cityId } },
        booking: {
          id: b._id,
          bookingNumber: b.bookingNumber,
          customerName: b.customerName,
          customerPhone: b.customerPhone,
          customerEmail: b.customerEmail,
          eventType: b.eventType,
          eventDate: b.eventDate,
          totalAmount: b.totalAmount,
          balanceAmount: b.balanceAmount,
          paymentStatus: b.paymentStatus,
        },
      };
    });

    return NextResponse.json({
      success: true,
      data: { payments: formattedPayments },
      payments: formattedPayments,
    });
  } catch (error) {
    console.error("GET /api/payments error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch payments" } },
      { status: 500 }
    );
  }
}

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || (currentUser.role !== "ADMIN" && currentUser.role !== "VENUE_OWNER")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Only Admin and Venue Owners can record payments" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const {
      bookingId,
      amount,
      paymentMethod = "UPI",
      paymentType = "ADVANCE",
      paymentDate = new Date(),
      referenceNumber,
      notes,
    } = body;

    const paymentAmount = Number(amount);
    if (!bookingId || !paymentAmount || paymentAmount <= 0) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Valid booking ID and payment amount required" } },
        { status: 400 }
      );
    }

    const booking = await Booking.findOne({ $or: [{ _id: bookingId }, { id: bookingId }] });
    if (!booking) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Booking not found" } },
        { status: 404 }
      );
    }

    if (currentUser.role === "VENUE_OWNER") {
      const venue = await Venue.findOne({ $or: [{ _id: booking.venueId }, { id: booking.venueId }] });
      if (
        venue &&
        venue.ownerId !== currentUser.id &&
        venue.ownerId !== currentUser._id
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Unauthorized for this venue" } },
          { status: 403 }
        );
      }
    }

    const datePrefix = new Date().toISOString().slice(0, 7).replace("-", "");
    const count = await BookingPayment.countDocuments();
    const receiptNumber = `RCP-${datePrefix}-${500 + count + 1}`;
    const paymentId = crypto.randomUUID();

    const newPaidAmount = booking.paidAmount + paymentAmount;
    const newBalanceAmount = Math.max(0, booking.totalAmount - newPaidAmount);
    const newPaymentStatus = newPaidAmount >= booking.totalAmount ? "PAID" : "PARTIAL";

    const payment = await BookingPayment.create({
      _id: paymentId,
      receiptNumber,
      bookingId: booking._id,
      customerId: booking.customerId,
      venueId: booking.venueId,
      amount: paymentAmount,
      paymentMethod,
      paymentType,
      paymentDate: new Date(paymentDate),
      referenceNumber: referenceNumber || null,
      notes: notes || null,
      recordedById: currentUser.id,
      recordedByName: currentUser.name,
    });

    booking.paidAmount = newPaidAmount;
    booking.balanceAmount = newBalanceAmount;
    booking.paymentStatus = newPaymentStatus;

    // Update milestone
    const milestone = paymentType === "ADVANCE" ? "Advance Payment" : paymentType === "FINAL_PAYMENT" ? "Final Settlement" : "Second Payment";
    const sched = (booking.schedules || []).find((s: any) => s.milestone === milestone);
    if (sched) {
      sched.status = "PAID";
    }

    await booking.save();

    if (newPaymentStatus === "PAID") {
      await Commission.updateMany(
        { bookingId: booking._id },
        { $set: { status: "SETTLED" } }
      );
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action: "RECORDED_PAYMENT",
      entity: "BookingPayment",
      entityId: paymentId,
      newValue: JSON.stringify({ receiptNumber, amount: paymentAmount, method: paymentMethod, bookingNumber: booking.bookingNumber }),
    });

    return NextResponse.json({
      success: true,
      data: { payment: { ...payment.toJSON(), id: paymentId } },
      message: `Payment of ₹${paymentAmount.toLocaleString("en-IN")} recorded. Receipt: ${receiptNumber}`,
    });
  } catch (error) {
    console.error("POST /api/payments error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to record payment" } },
      { status: 500 }
    );
  }
}
