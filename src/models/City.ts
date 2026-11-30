import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IArea {
  _id: string;
  id: string;
  name: string;
  slug: string;
  cityId: string;
  createdAt?: Date;
}

export interface ICity {
  _id?: string;
  id?: string;
  name: string;
  slug: string;
  state: string;
  image: string;
  venueCount: number;
  isPopular: boolean;
  areas: IArea[];
  createdAt: Date;
  updatedAt: Date;
}

const AreaSchema = new Schema<IArea>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true },
    slug: { type: String, required: true },
    cityId: { type: String, required: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
AreaSchema.virtual("id").get(function () {
  return this._id;
});

const CitySchema = new Schema<ICity>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    state: { type: String, required: true },
    image: { type: String, required: true },
    venueCount: { type: Number, default: 0 },
    isPopular: { type: Boolean, default: false },
    areas: [AreaSchema],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

CitySchema.virtual("id").get(function () {
  return this._id;
});

export const City: Model<ICity> =
  (mongoose.models && mongoose.models.City) || mongoose.model<ICity>("City", CitySchema);

export const Area: Model<IArea> =
  (mongoose.models && mongoose.models.Area) || mongoose.model<IArea>("Area", AreaSchema);
