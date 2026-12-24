import mongoose, { Schema, Model } from "mongoose";
import crypto from "crypto";

export type VisitorDeviceType = "PC" | "Mobile" | "Tablet" | "Other";

export interface IVisitorLog {
  _id?: string;
  id?: string;
  ipAddress: string;
  city: string;
  region?: string;
  country: string;
  countryCode?: string;
  latitude?: number | null;
  longitude?: number | null;
  deviceType: VisitorDeviceType;
  browser?: string;
  os?: string;
  path?: string;
  sessionId?: string;
  createdAt: Date;
}

const VisitorLogSchema = new Schema<IVisitorLog>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    ipAddress: { type: String, default: "unknown" },
    city: { type: String, default: "Unknown", index: true },
    region: { type: String, default: "" },
    country: { type: String, default: "Unknown", index: true },
    countryCode: { type: String, default: "" },
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    deviceType: {
      type: String,
      enum: ["PC", "Mobile", "Tablet", "Other"],
      default: "Other",
      index: true,
    },
    browser: { type: String, default: "Unknown" },
    os: { type: String, default: "Unknown" },
    path: { type: String, default: "/" },
    sessionId: { type: String, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

VisitorLogSchema.virtual("id").get(function () {
  return this._id;
});

export const VisitorLog: Model<IVisitorLog> =
  (mongoose.models && mongoose.models.VisitorLog) ||
  mongoose.model<IVisitorLog>("VisitorLog", VisitorLogSchema);
