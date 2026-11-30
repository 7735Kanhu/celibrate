import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IVendorService {
  _id: string;
  id: string;
  name: string;
  description?: string | null;
  price?: string | null;
}

export interface IVendor {
  _id?: string;
  id?: string;
  name: string;
  category: string;
  city: string;
  rating: number;
  reviewCount: number;
  startingPrice: string;
  image: string;
  description: string;
  phone: string;
  isVerified: boolean;
  services: IVendorService[];
  createdAt: Date;
}

const VendorServiceSchema = new Schema<IVendorService>({
  _id: { type: String, default: () => crypto.randomUUID() },
  name: { type: String, required: true },
  description: { type: String },
  price: { type: String },
});

const VendorSchema = new Schema<IVendor>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true },
    category: { type: String, required: true, index: true },
    city: { type: String, required: true, index: true },
    rating: { type: Number, default: 4.8 },
    reviewCount: { type: Number, default: 32 },
    startingPrice: { type: String, required: true },
    image: { type: String, required: true },
    description: { type: String, required: true },
    phone: { type: String, required: true },
    isVerified: { type: Boolean, default: true },
    services: [VendorServiceSchema],
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

VendorSchema.virtual("id").get(function () {
  return this._id;
});

export const Vendor: Model<IVendor> =
  (mongoose.models && mongoose.models.Vendor) ||
  mongoose.model<IVendor>("Vendor", VendorSchema);
