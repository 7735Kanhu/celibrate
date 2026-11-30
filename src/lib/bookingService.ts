import { connectMongo } from "./mongodb";
import {
  Venue,
  Booking,
  Enquiry,
  BookingPayment,
  PlatformSetting,
  Commission,
  Event,
  AuditLog,
  Notification,
} from "@/models";
import crypto from "crypto";

export interface CreateBookingParams {
  enquiryId?: string;
  quotationId?: string;
  venueId: string;
  customerId?: string;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  eventType: string;
  eventDate: Date | string;
  timeSlot?: string;
  guestCount: number;
  totalAmount: number;
  advanceAmount?: number;
  paymentMethod?: string;
  referenceNumber?: string;
  specialNotes?: string;
  recordedById?: string;
  recordedByName?: string;
  actorRole: "ADMIN" | "VENUE_OWNER";
  actorUserId: string;
}

export async function convertOrDirectBooking(params: CreateBookingParams) {
  await connectMongo();

  const targetDate = new Date(params.eventDate);
  const startOfDay = new Date(targetDate);
  startOfDay.setHours(0, 0, 0, 0);
  const endOfDay = new Date(targetDate);
  endOfDay.setHours(23, 59, 59, 999);

  const slot = params.timeSlot || "Full Day";

  // 1. Verify venue existence and ownership authorization
  const venue = await Venue.findOne({
    $or: [{ _id: params.venueId }, { id: params.venueId }],
  }).lean();

  if (!venue) {
    throw new Error("Venue not found");
  }

  if (params.actorRole === "VENUE_OWNER" && venue.ownerId !== params.actorUserId) {
    throw new Error("Unauthorized: You do not own this venue");
  }

  // 2. Double-booking conflict check
  const conflicts = await Booking.find({
    venueId: params.venueId,
    status: { $ne: "CANCELLED" },
    eventDate: { $gte: startOfDay, $lte: endOfDay },
  }).lean();

  const isConflicting = conflicts.some((b: any) => {
    if (b.timeSlot === "Full Day" || slot === "Full Day") return true;
    return b.timeSlot === slot;
  });

  if (isConflicting) {
    throw new Error("This venue is already booked for the selected date/time.");
  }

  // 3. Generate unique booking number
  const count = await Booking.countDocuments();
  const datePrefix = new Date().toISOString().slice(0, 7).replace("-", "");
  const bookingNumber = `BK-${datePrefix}-${10000 + count + 1}`;

  const advance = Number(params.advanceAmount || 0);
  const total = Number(params.totalAmount);
  const paid = advance;
  const balance = total - paid;
  const paymentStatus = paid >= total ? "PAID" : paid > 0 ? "PARTIAL" : "PENDING";

  // 4. Payment Schedules
  const schedules = [
    {
      _id: crypto.randomUUID(),
      milestone: "Advance Payment",
      amount: advance > 0 ? advance : Math.round(total * 0.25),
      status: advance > 0 ? "PAID" : "PENDING",
      dueDate: new Date(),
    },
    {
      _id: crypto.randomUUID(),
      milestone: "Second Payment",
      amount: Math.round((total - advance) * 0.5),
      status: "PENDING",
      dueDate: new Date(targetDate.getTime() - 14 * 24 * 60 * 60 * 1000),
    },
    {
      _id: crypto.randomUUID(),
      milestone: "Final Settlement",
      amount: total - advance - Math.round((total - advance) * 0.5),
      status: "PENDING",
      dueDate: new Date(targetDate.getTime() - 2 * 24 * 60 * 60 * 1000),
    },
  ];

  // 5. Create Booking
  const bookingId = crypto.randomUUID();
  const booking = await Booking.create({
    _id: bookingId,
    bookingNumber,
    enquiryId: params.enquiryId || null,
    quotationId: params.quotationId || null,
    venueId: params.venueId,
    customerId: params.customerId || null,
    customerName: params.customerName,
    customerPhone: params.customerPhone,
    customerEmail: params.customerEmail,
    eventType: params.eventType,
    eventDate: targetDate,
    timeSlot: slot,
    guestCount: Number(params.guestCount),
    totalAmount: total,
    advanceAmount: advance,
    paidAmount: paid,
    balanceAmount: balance,
    paymentStatus,
    status: "CONFIRMED",
    specialNotes: params.specialNotes || null,
    schedules,
    eventDetails: {
      specialRequests: params.specialNotes || "Internal booking scheduled.",
    },
  });

  // 6. Update Enquiry if applicable
  if (params.enquiryId) {
    const enq = await Enquiry.findByIdOrPrismaId(params.enquiryId);
    if (enq) {
      enq.status = "BOOKED";
      enq.activities.push({
        _id: crypto.randomUUID(),
        id: crypto.randomUUID(),
        type: "STATUS_CHANGE",
        note: `Converted enquiry into Confirmed Booking ${bookingNumber}`,
        userId: params.actorUserId,
        userName: params.recordedByName || "Coordinator",
        createdAt: new Date(),
      });
      await enq.save();
    }
  }

  // 7. Record Advance Payment if provided
  if (advance > 0) {
    const pCount = await BookingPayment.countDocuments();
    const rcpNumber = `RCP-${datePrefix}-${500 + pCount + 1}`;

    await BookingPayment.create({
      _id: crypto.randomUUID(),
      receiptNumber: rcpNumber,
      bookingId: booking._id,
      customerId: params.customerId || null,
      venueId: params.venueId,
      amount: advance,
      paymentMethod: params.paymentMethod || "UPI",
      paymentType: "ADVANCE",
      referenceNumber: params.referenceNumber || `REF-${Date.now()}`,
      notes: "Advance payment recorded during booking confirmation",
      recordedById: params.actorUserId,
      recordedByName: params.recordedByName || "Staff",
    });
  }

  // 8. Event Management Initial Record
  await Event.create({
    _id: crypto.randomUUID(),
    bookingId: booking._id,
    venueId: params.venueId,
    eventType: params.eventType,
    eventDate: targetDate,
    timeSlot: slot,
    guestCount: Number(params.guestCount),
    notes: params.specialNotes || "Internal booking scheduled.",
  });

  // 9. Commission calculation (default 5%)
  let commissionRate = 5.0;
  const setting = await PlatformSetting.findOne({ key: "commission_rate" }).lean();
  if (setting && !isNaN(Number(setting.value))) {
    commissionRate = Number(setting.value);
  }

  const commissionAmount = Math.round((total * commissionRate) / 100);
  const ownerAmount = total - commissionAmount;

  await Commission.create({
    _id: crypto.randomUUID(),
    bookingId: booking._id,
    venueId: params.venueId,
    bookingAmount: total,
    commissionType: "PERCENTAGE",
    commissionRate,
    commissionAmount,
    ownerAmount,
    status: paid >= total ? "SETTLED" : "PENDING",
  });

  // 10. Audit Log & Notifications
  await AuditLog.create({
    _id: crypto.randomUUID(),
    userId: params.actorUserId,
    userName: params.recordedByName || "System",
    userRole: params.actorRole,
    action: "CONVERTED_BOOKING",
    entity: "Booking",
    entityId: booking._id,
    newValue: JSON.stringify({ bookingNumber, total, advance, status: "CONFIRMED" }),
  });

  await Notification.create({
    _id: crypto.randomUUID(),
    role: "ADMIN",
    title: "New Booking Created",
    message: `Booking ${bookingNumber} created for ${venue.name} (${params.eventType} on ${targetDate.toLocaleDateString()}).`,
    link: "/admin/bookings",
  });

  return booking.toJSON();
}
