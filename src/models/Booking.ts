import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IPaymentSchedule {
  _id: string;
  id: string;
  milestone: string;
  amount: number;
  dueDate?: Date | null;
  status: "PENDING" | "PAID" | "OVERDUE" | string;
}

export interface IEventDetails {
  decorationInstructions?: string;
  cateringInstructions?: string;
  djInstructions?: string;
  photographyInstructions?: string;
  guestRequirements?: string;
  specialRequests?: string;
}

export interface IBooking {
  _id?: string;
  id?: string;
  bookingNumber: string;
  enquiryId?: string | null;
  customerId?: string | null;
  venueId: string;
  quotationId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  eventType: string;
  eventDate: Date;
  timeSlot: string;
  guestCount: number;
  totalAmount: number;
  advanceAmount: number;
  paidAmount: number;
  balanceAmount: number;
  paymentStatus: "PENDING" | "PARTIAL" | "PAID" | string;
  status: "PENDING" | "CONFIRMED" | "UPCOMING" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED" | string;
  specialNotes?: string | null;
  schedules: IPaymentSchedule[];
  eventDetails?: IEventDetails;
  createdAt: Date;
  updatedAt: Date;
}

const PaymentScheduleSchema = new Schema<IPaymentSchedule>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    milestone: { type: String, required: true },
    amount: { type: Number, required: true },
    dueDate: { type: Date },
    status: { type: String, default: "PENDING" },
  },
  { timestamps: true }
);

const EventDetailsSchema = new Schema<IEventDetails>({
  decorationInstructions: { type: String },
  cateringInstructions: { type: String },
  djInstructions: { type: String },
  photographyInstructions: { type: String },
  guestRequirements: { type: String },
  specialRequests: { type: String },
});

const BookingSchema = new Schema<IBooking>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    bookingNumber: { type: String, required: true, unique: true, index: true },
    enquiryId: { type: String, unique: true, sparse: true, index: true },
    customerId: { type: String, index: true },
    venueId: { type: String, required: true, index: true },
    quotationId: { type: String, index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String, required: true },
    customerEmail: { type: String, required: true },
    eventType: { type: String, required: true },
    eventDate: { type: Date, required: true, index: true },
    timeSlot: { type: String, default: "Full Day" },
    guestCount: { type: Number, required: true },
    totalAmount: { type: Number, required: true },
    advanceAmount: { type: Number, default: 0 },
    paidAmount: { type: Number, default: 0 },
    balanceAmount: { type: Number, required: true },
    paymentStatus: { type: String, default: "PENDING", index: true },
    status: { type: String, default: "CONFIRMED", index: true },
    specialNotes: { type: String },
    schedules: [PaymentScheduleSchema],
    eventDetails: { type: EventDetailsSchema, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

BookingSchema.virtual("id").get(function () {
  return this._id;
});

export const Booking: Model<IBooking> =
  (mongoose.models && mongoose.models.Booking) || mongoose.model<IBooking>("Booking", BookingSchema);
