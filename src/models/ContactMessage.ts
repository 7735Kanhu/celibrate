import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IContactMessage {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  createdAt: Date;
}

const ContactMessageSchema = new Schema<IContactMessage>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true },
    email: { type: String, required: true },
    phone: { type: String, required: true },
    message: { type: String, required: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

ContactMessageSchema.virtual("id").get(function () {
  return this._id;
});

export const ContactMessage: Model<IContactMessage> =
  (mongoose.models && mongoose.models.ContactMessage) ||
  mongoose.model<IContactMessage>("ContactMessage", ContactMessageSchema);
