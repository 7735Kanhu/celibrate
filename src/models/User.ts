import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IVenueOwnerProfile {
  _id?: string;
  id?: string;
  businessName: string;
  ownerName: string;
  phone: string;
  email: string;
  city: string;
  address?: string;
  status: "PENDING_APPROVAL" | "APPROVED" | "SUSPENDED" | "REJECTED" | string;
  verifiedAt?: Date | null;
  createdAt?: Date;
  updatedAt?: Date;
}

export interface IUser {
  _id?: string;
  id?: string;
  name: string;
  email: string;
  password: string;
  phone?: string;
  role: "CUSTOMER" | "VENUE_OWNER" | "ADMIN" | string;
  city?: string;
  avatar?: string;
  isActive: boolean;
  isVerified: boolean;
  prismaId?: string;
  resetPasswordTokenHash?: string | null;
  resetPasswordExpiresAt?: Date | null;
  ownerProfile?: IVenueOwnerProfile;
  createdAt: Date;
  updatedAt: Date;
  save?: any;
  toJSON?: any;
}

export interface IUserModel extends Model<IUser> {
  findByIdOrPrismaId(id: string): Promise<any>;
}

const VenueOwnerProfileSchema = new Schema<IVenueOwnerProfile>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    businessName: { type: String, required: true },
    ownerName: { type: String, required: true },
    phone: { type: String, required: true },
    email: { type: String, required: true },
    city: { type: String, required: true },
    address: { type: String },
    status: { type: String, default: "PENDING_APPROVAL" },
    verifiedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

VenueOwnerProfileSchema.virtual("id").get(function () {
  return this._id;
});

const UserSchema = new Schema<IUser, IUserModel>(
  {
    _id: { type: Schema.Types.Mixed, default: () => crypto.randomUUID() },
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true, index: true },
    password: { type: String, required: true },
    phone: { type: String, trim: true, index: true },
    role: { type: String, default: "CUSTOMER", enum: ["CUSTOMER", "VENUE_OWNER", "ADMIN"], index: true },
    city: { type: String },
    avatar: { type: String },
    isActive: { type: Boolean, default: true },
    isVerified: { type: Boolean, default: true },
    prismaId: { type: String, index: true },
    resetPasswordTokenHash: { type: String, default: null, index: true },
    resetPasswordExpiresAt: { type: Date, default: null },
    ownerProfile: { type: VenueOwnerProfileSchema, default: null },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

UserSchema.virtual("id").get(function () {
  return (this.prismaId as string) || String(this._id);
});

UserSchema.statics.findByIdOrPrismaId = function (id: string) {
  if (!id) return Promise.resolve(null);
  const conditions: any[] = [{ prismaId: id }, { _id: id }];
  if (/^[0-9a-fA-F]{24}$/.test(id)) {
    conditions.push({ _id: new mongoose.Types.ObjectId(id) });
  }
  return this.findOne({ $or: conditions });
};

export const User: IUserModel =
  ((mongoose.models && mongoose.models.User) as unknown as IUserModel) ||
  mongoose.model<IUser, IUserModel>("User", UserSchema);
