import { NextResponse } from "next/server";
import { connectMongo } from "@/lib/mongodb";
import { Enquiry, Venue, Quotation } from "@/models";
import { getCurrentUser } from "@/lib/auth";
import { convertOrDirectBooking } from "@/lib/bookingService";

export async function POST(request: Request) {
  try {
    const currentUser = await getCurrentUser();
    if (!currentUser || currentUser.role !== "ADMIN") {
      return NextResponse.json(
        {
          success: false,
          error: { code: "FORBIDDEN", message: "Only Admin can convert enquiries into bookings" },
        },
        { status: 403 }
      );
    }

    await connectMongo();

    const body = await request.json();
    const {
      enquiryId,
      quotationId,
      totalAmount,
      advanceAmount = 0,
      paymentMethod = "UPI",
      referenceNumber,
      specialNotes,
      timeSlot,
    } = body;

    if (!enquiryId) {
      return NextResponse.json(
        { success: false, error: { code: "VALIDATION_ERROR", message: "Enquiry ID is required" } },
        { status: 400 }
      );
    }

    const enquiry = await Enquiry.findByIdOrPrismaId(enquiryId);

    if (!enquiry) {
      return NextResponse.json(
        { success: false, error: { code: "NOT_FOUND", message: "Enquiry not found" } },
        { status: 404 }
      );
    }

    const enqId = enquiry.prismaEnquiryId || String(enquiry._id);

    const [venue, quotations] = await Promise.all([
      Venue.findOne({ $or: [{ _id: enquiry.venueId }, { id: enquiry.venueId }] }).lean(),
      Quotation.find({ enquiryId: enqId, status: "ACCEPTED" }).limit(1).lean(),
    ]);

    // Determine final total amount
    let finalTotal = Number(totalAmount);
    if (!finalTotal || isNaN(finalTotal)) {
      if (quotations.length > 0) {
        finalTotal = quotations[0].grandTotal || quotations[0].total || 50000;
      } else {
        finalTotal = venue?.rentPerDay || 50000;
      }
    }

    const booking = await convertOrDirectBooking({
      enquiryId: enqId,
      quotationId: quotationId || (quotations[0] ? quotations[0]._id : undefined),
      venueId: enquiry.venueId,
      customerId: enquiry.userId || undefined,
      customerName: enquiry.customerName,
      customerPhone: enquiry.customerPhone,
      customerEmail: enquiry.customerEmail,
      eventType: enquiry.eventType,
      eventDate: enquiry.eventDate,
      timeSlot: timeSlot || enquiry.preferredTime || "Full Day",
      guestCount: enquiry.guestCount,
      totalAmount: finalTotal,
      advanceAmount: Number(advanceAmount) || 0,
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
      message: `Enquiry converted into Confirmed Booking ${booking.bookingNumber}`,
    });
  } catch (error: any) {
    console.error("POST /api/enquiries/convert-to-booking error:", error);
    if (error.message?.includes("already booked")) {
      return NextResponse.json(
        { success: false, error: { code: "DOUBLE_BOOKING_CONFLICT", message: error.message } },
        { status: 409 }
      );
    }
    return NextResponse.json(
      { success: false, error: { code: "SERVER_ERROR", message: error.message || "Failed to convert enquiry to booking" } },
      { status: 500 }
    );
  }
}
