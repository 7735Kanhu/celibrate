import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IVenueCategory {
  _id?: string;
  id?: string;
  name: string;
  slug: string;
  description?: string;
  createdAt: Date;
  updatedAt: Date;
}

export interface IEventCategory {
  _id?: string;
  id?: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  icon: string;
  createdAt: Date;
  updatedAt: Date;
}

const VenueCategorySchema = new Schema<IVenueCategory>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
VenueCategorySchema.virtual("id").get(function () {
  return this._id;
});

const EventCategorySchema = new Schema<IEventCategory>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    description: { type: String, required: true },
    image: { type: String, required: true },
    icon: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
EventCategorySchema.virtual("id").get(function () {
  return this._id;
});

export const VenueCategory: Model<IVenueCategory> =
  (mongoose.models && mongoose.models.VenueCategory) ||
  mongoose.model<IVenueCategory>("VenueCategory", VenueCategorySchema);

export const EventCategory: Model<IEventCategory> =
  (mongoose.models && mongoose.models.EventCategory) ||
  mongoose.model<IEventCategory>("EventCategory", EventCategorySchema);
