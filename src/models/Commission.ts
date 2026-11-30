import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface ICommission {
  _id?: string;
  id?: string;
  bookingId: string;
  venueId: string;
  bookingAmount: number;
  commissionType: "PERCENTAGE" | "FIXED" | string;
  commissionRate: number;
  commissionAmount: number;
  ownerAmount: number;
  status: "PENDING" | "SETTLED" | string;
  createdAt: Date;
}

const CommissionSchema = new Schema<ICommission>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    bookingId: { type: String, required: true, unique: true, index: true },
    venueId: { type: String, required: true, index: true },
    bookingAmount: { type: Number, required: true },
    commissionType: { type: String, default: "PERCENTAGE" },
    commissionRate: { type: Number, default: 5.0 },
    commissionAmount: { type: Number, required: true },
    ownerAmount: { type: Number, required: true },
    status: { type: String, default: "PENDING", index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

CommissionSchema.virtual("id").get(function () {
  return this._id;
});

export const Commission: Model<ICommission> =
  (mongoose.models && mongoose.models.Commission) ||
  mongoose.model<ICommission>("Commission", CommissionSchema);
