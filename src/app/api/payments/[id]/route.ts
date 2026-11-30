import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { BookingPayment, Venue, Booking } from "@/models";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  request: Request,
  { params }: { params: Promise<{ id: string }> }
) {
  try {
    const { id } = await params;
    const currentUser = await getCurrentUser();

    await connectMongo();

    const payment = await BookingPayment.findOne({
      $or: [{ _id: id }, { receiptNumber: id }],
    }).lean();

    if (!payment) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Payment receipt not found" } },
        { status: 404 }
      );
    }

    const [venue, booking, allPayments] = await Promise.all([
      Venue.findOne({ $or: [{ _id: payment.venueId }, { id: payment.venueId }] }).lean(),
      Booking.findOne({ _id: payment.bookingId }).lean(),
      BookingPayment.find({ bookingId: payment.bookingId }).sort({ paymentDate: 1 }).lean(),
    ]);

    if (
      currentUser?.role === "VENUE_OWNER" &&
      venue &&
      venue.ownerId !== currentUser.id &&
      venue.ownerId !== currentUser._id
    ) {
      return NextResponse.json(
        { success: false, error: { code: "FORBIDDEN", message: "Access denied" } },
        { status: 403 }
      );
    }

    const formattedPayment = {
      ...payment,
      id: payment._id,
      venue: venue ? { ...venue, id: venue._id, city: { name: venue.cityId } } : { name: "Venue" },
      booking: booking
        ? {
            ...booking,
            id: booking._id,
            payments: allPayments.map((p: any) => ({ ...p, id: p._id })),
          }
        : null,
    };

    return NextResponse.json({ success: true, data: { payment: formattedPayment } });
  } catch (error) {
    console.error("GET /api/payments/[id] error:", error);
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: "Failed to fetch payment details" } },
      { status: 500 }
    );
  }
}
