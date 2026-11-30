import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IQuotationItem {
  _id?: string;
  id?: string;
  category: string;
  name: string;
  description?: string;
  quantity: number;
  unitPrice: number;
  discount: number;
  tax: number;
  total: number;
  totalPrice?: number;
  grandTotal?: number;
}

export interface IQuotation {
  _id?: string;
  id?: string;
  quotationNumber: string;
  enquiryId?: string | null;
  customerId?: string | null;
  venueId: string;
  customerName: string;
  customerPhone?: string | null;
  customerEmail?: string | null;
  eventType: string;
  eventDate: Date;
  guestCount: number;
  subtotal: number;
  discount: number;
  discountAmount?: number;
  tax: number;
  taxAmount?: number;
  total: number;
  grandTotal?: number;
  advanceRequired?: number;
  status: "DRAFT" | "SENT" | "VIEWED" | "NEGOTIATION" | "ACCEPTED" | "REJECTED" | "EXPIRED" | string;
  validUntil?: Date | null;
  terms?: string | null;
  termsAndConditions?: string | null;
  notes?: string | null;
  items: IQuotationItem[];
  createdAt: Date;
  updatedAt: Date;
  save?: any;
  toJSON?: any;
}

const QuotationItemSchema = new Schema<IQuotationItem>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    category: { type: String, default: "General" },
    name: { type: String, default: "Service" },
    description: { type: String },
    quantity: { type: Number, default: 1 },
    unitPrice: { type: Number, default: 0 },
    discount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    total: { type: Number, default: 0 },
    totalPrice: { type: Number, default: 0 },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
QuotationItemSchema.virtual("id").get(function () {
  return this._id;
});

const QuotationSchema = new Schema<IQuotation>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    quotationNumber: { type: String, required: true, unique: true, index: true },
    enquiryId: { type: String, index: true },
    customerId: { type: String, index: true },
    venueId: { type: String, required: true, index: true },
    customerName: { type: String, required: true },
    customerPhone: { type: String },
    customerEmail: { type: String },
    eventType: { type: String, required: true },
    eventDate: { type: Date, required: true },
    guestCount: { type: Number, required: true },
    subtotal: { type: Number, required: true },
    discount: { type: Number, default: 0 },
    discountAmount: { type: Number, default: 0 },
    tax: { type: Number, default: 0 },
    taxAmount: { type: Number, default: 0 },
    total: { type: Number, required: true },
    grandTotal: { type: Number },
    advanceRequired: { type: Number },
    status: { type: String, default: "DRAFT", index: true },
    validUntil: { type: Date },
    terms: { type: String },
    termsAndConditions: { type: String },
    notes: { type: String },
    items: [QuotationItemSchema],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

QuotationSchema.virtual("id").get(function () {
  return this._id;
});

export const Quotation: Model<IQuotation> =
  (mongoose.models && mongoose.models.Quotation) || mongoose.model<IQuotation>("Quotation", QuotationSchema);
