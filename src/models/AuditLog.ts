import mongoose, { Schema, Document, Model } from "mongoose";
import crypto from "crypto";

export interface IAuditLog {
  _id?: string;
  id?: string;
  userId?: string | null;
  userName?: string | null;
  userRole?: string | null;
  action: string;
  entity: string;
  entityId?: string | null;
  oldValue?: string | null;
  newValue?: string | null;
  ipAddress?: string | null;
  createdAt: Date;
}

const AuditLogSchema = new Schema<IAuditLog>(
  {
    _id: { type: String, default: () => crypto.randomUUID() },
    userId: { type: String, index: true },
    userName: { type: String },
    userRole: { type: String },
    action: { type: String, required: true },
    entity: { type: String, required: true },
    entityId: { type: String, index: true },
    oldValue: { type: String },
    newValue: { type: String },
    ipAddress: { type: String },
  },
  {
    timestamps: { createdAt: true, updatedAt: false },
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

AuditLogSchema.virtual("id").get(function () {
  return this._id;
});

export const AuditLog: Model<IAuditLog> =
  (mongoose.models && mongoose.models.AuditLog) ||
  mongoose.model<IAuditLog>("AuditLog", AuditLogSchema);
