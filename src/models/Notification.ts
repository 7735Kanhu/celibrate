import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface INotification {
  _id?: string;
  id?: string;
  userId?: string | null;
  role: "CUSTOMER" | "VENUE_OWNER" | "ADMIN" | string;
  title: string;
  message: string;
  link?: string | null;
  isRead: boolean;
  createdAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    userId: { type: String, index: true },
    role: { type: String, required: true, index: true },
    title: { type: String, required: true },
    message: { type: String, required: true },
    link: { type: String },
    isRead: { type: Boolean, default: false },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

NotificationSchema.virtual("id").get(function () {
  return this._id;
});

export const Notification: Model<INotification> =
  (mongoose.models && mongoose.models.Notification) ||
  mongoose.model<INotification>("Notification", NotificationSchema);
