import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Booking, Venue, Quotation, BookingPayment, Event, EventExpense, Commission, AuditLog } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    await connectMongo();

    const booking = await Booking.findOne({
      $or: [{ _id: id }, { bookingNumber: id }],
    }).lean();

    if (!booking) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Booking not found" } },
        { status: 404 }
      );
    }

    const [venue, quotation, payments, eventDoc, expenses, commission] = await Promise.all([
      Venue.findOne({ $or: [{ _id: booking.venueId }, { id: booking.venueId }] }).lean(),
      booking.quotationId ? Quotation.findOne({ _id: booking.quotationId }).lean() : null,
      BookingPayment.find({ bookingId: booking._id }).sort({ paymentDate: -1 }).lean(),
      Event.findOne({ bookingId: booking._id }).lean(),
      EventExpense.find({ bookingId: booking._id }).sort({ date: -1 }).lean(),
      Commission.findOne({ bookingId: booking._id }).lean(),
    ]);

    // Role check
    const isCustomer = currentUser?.role === "CUSTOMER" || (!currentUser && false);
    if (isCustomer) {
      if (currentUser && booking.customerEmail !== currentUser.email && booking.customerId !== currentUser.id) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
          { status: 403 }
        );
      }
    } else if (currentUser?.role === "VENUE_OWNER") {
      if (
        venue &&
        venue.ownerId !== currentUser.id &&
        venue.ownerId !== currentUser._id
      ) {
        return NextResponse.json(
          { success: false, error: { code: "FORBIDDEN", message: "Access denied to this venue booking" } },
          { status: 403 }
        );
      }
    }

    const totalExpenses = expenses.reduce((sum: number, exp: any) => sum + exp.amount, 0);
    const estimatedProfit = booking.totalAmount - totalExpenses;

    const formattedBooking = {
      ...booking,
      id: booking._id,
      venue: venue
        ? {
            ...venue,
            id: venue._id,
            city: { name: venue.cityId },
            images: (venue.images || []).filter((img: any) => img.isCover),
          }
        : { name: "Venue", city: { name: "City" } },
      quotation: quotation ? { ...quotation, id: quotation._id } : null,
      payments: payments.map((p: any) => ({ ...p, id: p._id })),
      schedules: (booking.schedules || []).map((s: any) => ({ ...s, id: s._id || s.id })),
      eventDetails: eventDoc
        ? {
            ...eventDoc,
            id: eventDoc._id,
            expenses: isCustomer ? [] : expenses.map((e: any) => ({ ...e, id: e._id })),
          }
        : null,
      commission: isCustomer ? null : commission,
    };

    const data: any = { booking: formattedBooking };

    if (!isCustomer) {
      data.internalFinancials = {
        totalRevenue: booking.totalAmount,
        totalExpenses,
        estimatedProfit,
        platformCommission: commission?.commissionAmount || 0,
        netOwnerAmount: (commission?.ownerAmount || booking.totalAmount) - totalExpenses,
      };
    }

    return NextResponse.json({ success: true, data });
  } catch (error) {
    console.error("GET /api/bookings/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch booking details" } },
      { status: 500 }
    );
  }
}

export async function PATCH(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    if (!currentUser || (currentUser.role !== "ADMIN" && currentUser.role !== "VENUE_OWNER")) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Unauthorized" } },
        { status: 403 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const { status, specialNotes, eventOperations } = body;

    const booking = await Booking.findOne({ $or: [{ _id: id }, { id }] });
    if (!booking) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Booking not found" } },
        { status: 404 }
      );
    }

    if (status) booking.status = status;
    if (specialNotes !== undefined) booking.specialNotes = specialNotes;
    await booking.save();

    if (eventOperations) {
      await Event.findOneAndUpdate(
        { bookingId: booking._id },
        {
          $set: {
            notes: eventOperations.notes,
            decorationInstructions: eventOperations.decorationInstructions,
            cateringInstructions: eventOperations.cateringInstructions,
            djInstructions: eventOperations.djInstructions,
            photographyInstructions: eventOperations.photographyInstructions,
            guestRequirements: eventOperations.guestRequirements,
            specialRequests: eventOperations.specialRequests,
          },
        },
        { upsert: true }
      );
    }

    await AuditLog.create({
      _id: crypto.randomUUID(),
      userId: currentUser.id,
      userName: currentUser.name,
      userRole: currentUser.role,
      action: "UPDATED_BOOKING",
      entity: "Booking",
      entityId: booking._id,
      oldValue: JSON.stringify({ status: booking.status }),
      newValue: JSON.stringify({ status }),
    });

    return NextResponse.json({
      success: true,
      data: { booking: { ...booking.toJSON(), id: booking._id } },
      message: "Booking updated successfully",
    });
  } catch (error) {
    console.error("PATCH /api/bookings/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to update booking" } },
      { status: 500 }
    );
  }
}
