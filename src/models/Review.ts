import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IReview {
  _id?: string;
  id?: string;
  venueId: string;
  userId?: string | null;
  bookingId?: string | null;
  userName: string;
  rating: number;
  comment: string;
  reply?: string | null;
  replyDate?: Date | null;
  status: "APPROVED" | "PENDING" | "HIDDEN" | "FLAGGED" | string;
  isVerified: boolean;
  createdAt: Date;
}

const ReviewSchema = new Schema<IReview>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    venueId: { type: String, required: true, index: true },
    userId: { type: String, index: true },
    bookingId: { type: String, index: true },
    userName: { type: String, required: true },
    rating: { type: Number, required: true, min: 1, max: 5 },
    comment: { type: String, required: true },
    reply: { type: String },
    replyDate: { type: Date },
    status: { type: String, default: "APPROVED", index: true },
    isVerified: { type: Boolean, default: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

ReviewSchema.virtual("id").get(function () {
  return this._id;
});

export const Review: Model<IReview> =
  (mongoose.models && mongoose.models.Review) ||
  mongoose.model<IReview>("Review", ReviewSchema);
