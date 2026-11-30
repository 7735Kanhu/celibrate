import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IEventExpense {
  _id?: string;
  id?: string;
  eventId?: string | null;
  bookingId?: string | null;
  venueId: string;
  category: string;
  description: string;
  amount: number;
  date: Date;
  recordedByName?: string | null;
  createdAt: Date;
}

const EventExpenseSchema = new Schema<IEventExpense>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    eventId: { type: String, index: true },
    bookingId: { type: String, index: true },
    venueId: { type: String, required: true, index: true },
    category: { type: String, required: true },
    description: { type: String, required: true },
    amount: { type: Number, required: true },
    date: { type: Date, default: Date.now },
    recordedByName: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

EventExpenseSchema.virtual("id").get(function () {
  return this._id;
});

export const EventExpense: Model<IEventExpense> =
  (mongoose.models && mongoose.models.EventExpense) ||
  mongoose.model<IEventExpense>("EventExpense", EventExpenseSchema);

export interface IEvent {
  _id?: string;
  id?: string;
  bookingId: string;
  venueId: string;
  eventType: string;
  eventDate: Date;
  timeSlot?: string | null;
  guestCount: number;
  notes?: string | null;
  decorationInstructions?: string | null;
  cateringInstructions?: string | null;
  djInstructions?: string | null;
  photographyInstructions?: string | null;
  guestRequirements?: string | null;
  specialRequests?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const EventSchema = new Schema<IEvent>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    bookingId: { type: String, required: true, unique: true, index: true },
    venueId: { type: String, required: true, index: true },
    eventType: { type: String, required: true },
    eventDate: { type: Date, required: true },
    timeSlot: { type: String },
    guestCount: { type: Number, required: true },
    notes: { type: String },
    decorationInstructions: { type: String },
    cateringInstructions: { type: String },
    djInstructions: { type: String },
    photographyInstructions: { type: String },
    guestRequirements: { type: String },
    specialRequests: { type: String },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

EventSchema.virtual("id").get(function () {
  return this._id;
});

export const Event: Model<IEvent> =
  (mongoose.models && mongoose.models.Event) ||
  mongoose.model<IEvent>("Event", EventSchema);
