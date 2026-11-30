import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IEnquiryActivity {
  _id: string;
  id: string;
  type: string;
  note: string;
  userId?: string;
  userName?: string;
  createdAt: Date;
}

export interface IEnquiryStatusHistory {
  _id: string;
  id: string;
  status: string;
  note?: string;
  createdAt: Date;
}

export interface IEnquiryFollowUp {
  _id: string;
  id: string;
  venueId: string;
  customerName: string;
  date: Date;
  time: string;
  assignedToName?: string;
  note?: string;
  status: string;
  createdAt: Date;
}

export interface ISiteVisit {
  _id: string;
  id: string;
  venueId: string;
  customerName: string;
  date: Date;
  time: string;
  assignedToName?: string;
  notes?: string;
  status: string;
  createdAt: Date;
}

export interface IEnquiry {
  _id?: string;
  id?: string;
  enquiryNumber: string;
  userId?: string | null;
  prismaEnquiryId?: string | null;
  venueId: string;
  venueName?: string;
  eventCategoryId?: string | null;
  customerName: string;
  customerPhone: string;
  customerEmail: string;
  eventType: string;
  eventDate: Date;
  guestCount: number;
  preferredTime?: string | null;
  budget?: string | null;
  message?: string | null;
  status: string;
  services: string[];
  statusHistory: IEnquiryStatusHistory[];
  activities: IEnquiryActivity[];
  followUps: IEnquiryFollowUp[];
  siteVisits: ISiteVisit[];
  autoCreatedAccount?: boolean;
  createdAt: Date;
  updatedAt: Date;
  save?: any;
  toJSON?: any;
}

export interface IEnquiryModel extends Model<IEnquiry> {
  findByIdOrPrismaId(id: string): Promise<any>;
}

const EnquiryActivitySchema = new Schema<IEnquiryActivity>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    type: { type: String, required: true },
    note: { type: String, required: true },
    userId: { type: String },
    userName: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

EnquiryActivitySchema.virtual("id").get(function () {
  return this._id;
});

const EnquiryStatusHistorySchema = new Schema<IEnquiryStatusHistory>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    status: { type: String, required: true },
    note: { type: String },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

EnquiryStatusHistorySchema.virtual("id").get(function () {
  return this._id;
});

const EnquiryFollowUpSchema = new Schema<IEnquiryFollowUp>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    venueId: { type: String, required: true },
    customerName: { type: String, required: true },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    assignedToName: { type: String },
    note: { type: String },
    status: { type: String, default: "Pending" },
  },
  { timestamps: true }
);

EnquiryFollowUpSchema.virtual("id").get(function () {
  return this._id;
});

const SiteVisitSchema = new Schema<ISiteVisit>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    venueId: { type: String, required: true },
    customerName: { type: String, required: true },
    date: { type: Date, required: true },
    time: { type: String, required: true },
    assignedToName: { type: String },
    notes: { type: String },
    status: { type: String, default: "SCHEDULED" },
  },
  { timestamps: true }
);

SiteVisitSchema.virtual("id").get(function () {
  return this._id;
});

const EnquirySchema = new Schema<IEnquiry, IEnquiryModel>(
  {
    _id: { type: Schema.Types.Mixed, default: () => crypto.randomUUID() },
    enquiryNumber: { type: String, required: true, unique: true, index: true },
    userId: { type: String, index: true },
    prismaEnquiryId: { type: String, index: true },
    venueId: { type: String, required: true, index: true },
    venueName: { type: String },
    eventCategoryId: { type: String },
    customerName: { type: String, required: true, trim: true },
    customerPhone: { type: String, required: true, trim: true, index: true },
    customerEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    eventType: { type: String, required: true },
    eventDate: { type: Date, required: true },
    guestCount: { type: Number, required: true },
    preferredTime: { type: String, default: "Evening" },
    budget: { type: String, default: "Not Specified" },
    message: { type: String },
    status: {
      type: String,
      default: "NEW",
      index: true,
      enum: [
        "NEW",
        "CONTACTED",
        "INTERESTED",
        "SITE_VISIT",
        "QUOTATION_SENT",
        "NEGOTIATION",
        "ADVANCE_PENDING",
        "BOOKED",
        "COMPLETED",
        "CANCELLED",
        "LOST",
      ],
    },
    services: [{ type: String }],
    statusHistory: [EnquiryStatusHistorySchema],
    activities: [EnquiryActivitySchema],
    followUps: [EnquiryFollowUpSchema],
    siteVisits: [SiteVisitSchema],
    autoCreatedAccount: { type: Boolean, default: true },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

EnquirySchema.virtual("id").get(function () {
  return (this.prismaEnquiryId as string) || String(this._id);
});

EnquirySchema.statics.findByIdOrPrismaId = function (id: string) {
  if (!id) return Promise.resolve(null);
  const conditions: any[] = [{ prismaEnquiryId: id }, { enquiryNumber: id }, { _id: id }];
  if (/^[0-9a-fA-F]{24}$/.test(id)) {
    conditions.push({ _id: new mongoose.Types.ObjectId(id) });
  }
  return this.findOne({ $or: conditions });
};

export const Enquiry: IEnquiryModel =
  ((mongoose.models && mongoose.models.Enquiry) as unknown as IEnquiryModel) ||
  mongoose.model<IEnquiry, IEnquiryModel>("Enquiry", EnquirySchema);
