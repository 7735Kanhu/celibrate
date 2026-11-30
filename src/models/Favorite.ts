import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IFavorite {
  _id?: string;
  id?: string;
  userId: string;
  venueId: string;
  createdAt: Date;
}

const FavoriteSchema = new Schema<IFavorite>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    userId: { type: String, required: true, index: true },
    venueId: { type: String, required: true, index: true },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

FavoriteSchema.index({ userId: 1, venueId: 1 }, { unique: true });

FavoriteSchema.virtual("id").get(function () {
  return this._id;
});

export const Favorite: Model<IFavorite> =
  (mongoose.models && mongoose.models.Favorite) ||
  mongoose.model<IFavorite>("Favorite", FavoriteSchema);
