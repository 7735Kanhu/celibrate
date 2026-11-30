import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IBookingPayment {
  _id?: string;
  id?: string;
  receiptNumber: string;
  bookingId: string;
  customerId?: string | null;
  venueId: string;
  amount: number;
  paymentMethod: "CASH" | "UPI" | "BANK_TRANSFER" | "CHEQUE" | "CARD" | "OTHER" | string;
  paymentType: "ADVANCE" | "SECOND_PAYMENT" | "FINAL_PAYMENT" | "OTHER" | string;
  paymentDate: Date;
  referenceNumber?: string | null;
  notes?: string | null;
  recordedById?: string | null;
  recordedByName?: string | null;
  createdAt: Date;
}

const BookingPaymentSchema = new Schema<IBookingPayment>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    receiptNumber: { type: String, required: true, unique: true, index: true },
    bookingId: { type: String, required: true, index: true },
    customerId: { type: String, index: true },
    venueId: { type: String, required: true, index: true },
    amount: { type: Number, required: true },
    paymentMethod: { type: String, required: true },
    paymentType: { type: String, default: "ADVANCE" },
    paymentDate: { type: Date, default: Date.now },
    referenceNumber: { type: String },
    notes: { type: String },
    recordedById: { type: String },
    recordedByName: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

BookingPaymentSchema.virtual("id").get(function () {
  return this._id;
});

export const BookingPayment: Model<IBookingPayment> =
  (mongoose.models && mongoose.models.BookingPayment) ||
  mongoose.model<IBookingPayment>("BookingPayment", BookingPaymentSchema);
