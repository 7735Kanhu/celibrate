import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IVenueImage {
  _id: any;
  id?: string;
  url: string;
  caption?: string;
  category?: string;
  isPrimary?: boolean;
  isCover?: boolean;
  sortOrder?: number;
  displayOrder?: number;
}

export interface IVenueAmenity {
  _id: any;
  id?: string;
  name: string;
  icon?: string;
  category?: string;
}

export interface IVenuePackage {
  _id: any;
  id?: string;
  name: string;
  price: number;
  guestLimit?: number;
  description?: string;
  includes?: any;
  inclusions?: any;
  isActive?: boolean;
  toJSON?: any;
}

export interface IVenue {
  _id?: string;
  id?: string;
  save?: any;
  toJSON?: any;
  ownerId?: string | null;
  name: string;
  slug: string;
  type: string;
  venueType?: string;
  description: string;
  address: string;
  cityId: string;
  cityName?: string;
  areaId?: string | null;
  areaName?: string;
  rating: number;
  reviewCount: number;
  capacity: number;
  minCapacity?: number;
  maxCapacity?: number;
  coverImage?: string;
  features?: string[];
  indoorCap?: number | null;
  outdoorCap?: number | null;
  parkingCap?: number | null;
  roomCount?: number | null;
  startingPrice: number;
  rentPerDay?: number;
  pricePerPlateVeg?: number;
  pricePerPlateNonVeg?: number;
  status: "PENDING" | "APPROVED" | "REJECTED" | "SUSPENDED" | "INACTIVE" | string;
  isVerified: boolean;
  isFeatured: boolean;
  isArchived: boolean;
  latitude?: number | null;
  longitude?: number | null;
  nearbyInfo?: string | null;
  policies?: string | null;
  faqs?: string | null;
  images: IVenueImage[];
  amenities: IVenueAmenity[];
  packages: IVenuePackage[];
  categories?: string[];
  createdAt: Date;
  updatedAt: Date;
}

const VenueImageSchema = new Schema<IVenueImage>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    url: { type: String, required: true },
    caption: { type: String },
    category: { type: String, default: "Main Hall" },
    isPrimary: { type: Boolean, default: false },
    sortOrder: { type: Number, default: 0 },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
VenueImageSchema.virtual("id").get(function () {
  return this._id;
});

const VenueAmenitySchema = new Schema<IVenueAmenity>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true },
    icon: { type: String },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
VenueAmenitySchema.virtual("id").get(function () {
  return this._id;
});

const VenuePackageSchema = new Schema<IVenuePackage>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    guestLimit: { type: Number, default: 200 },
    description: { type: String },
    includes: { type: Schema.Types.Mixed, default: [] },
    isActive: { type: Boolean, default: true },
  },
  {
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);
VenuePackageSchema.virtual("id").get(function () {
  return this._id;
});

const VenueSchema = new Schema<IVenue>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    ownerId: { type: String, index: true },
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, index: true },
    type: { type: String, default: "Banquet Hall", index: true },
    venueType: { type: String },
    maxCapacity: { type: Number },
    rentPerDay: { type: Number },
    pricePerPlateVeg: { type: Number },
    pricePerPlateNonVeg: { type: Number },
    description: { type: String, required: true },
    address: { type: String, required: true },
    cityId: { type: String, required: true, index: true },
    cityName: { type: String },
    areaId: { type: String },
    areaName: { type: String },
    rating: { type: Number, default: 4.5 },
    reviewCount: { type: Number, default: 0 },
    capacity: { type: Number, default: 500 },
    minCapacity: { type: Number },
    coverImage: { type: String },
    features: [{ type: String }],
    indoorCap: { type: Number },
    outdoorCap: { type: Number },
    parkingCap: { type: Number },
    roomCount: { type: Number },
    startingPrice: { type: Number, default: 50000 },
    status: { type: String, default: "APPROVED", index: true },
    isVerified: { type: Boolean, default: true },
    isFeatured: { type: Boolean, default: false },
    isArchived: { type: Boolean, default: false },
    latitude: { type: Number },
    longitude: { type: Number },
    nearbyInfo: { type: String },
    policies: { type: String },
    faqs: { type: String },
    images: [VenueImageSchema],
    amenities: [VenueAmenitySchema],
    packages: [VenuePackageSchema],
    categories: [{ type: String }],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

VenueSchema.virtual("id").get(function () {
  return this._id;
});

VenueSchema.pre("validate", function () {
  if (!this.type && this.venueType) this.type = this.venueType;
  if (!this.venueType && this.type) this.venueType = this.type;
  if (!this.capacity && this.maxCapacity) this.capacity = this.maxCapacity;
  if (!this.startingPrice && this.rentPerDay) this.startingPrice = this.rentPerDay;
});

export const Venue: Model<IVenue> =
  (mongoose.models && mongoose.models.Venue) || mongoose.model<IVenue>("Venue", VenueSchema);
