import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IPlatformSetting {
  _id?: string;
  id?: string;
  key: string;
  value: string;
  description?: string | null;
  updatedAt: Date;
}

const PlatformSettingSchema = new Schema<IPlatformSetting>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    key: { type: String, required: true, unique: true, index: true },
    value: { type: String, required: true },
    description: { type: String },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

PlatformSettingSchema.virtual("id").get(function () {
  return this._id;
});

export const PlatformSetting: Model<IPlatformSetting> =
  (mongoose.models && mongoose.models.PlatformSetting) ||
  mongoose.model<IPlatformSetting>("PlatformSetting", PlatformSettingSchema);
