import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IRefreshSession extends Document {
  userId: Types.ObjectId;
  sessionId: string;
  familyId: string;
  tokenHash: string;
  userAgent: string;
  ipAddress: string;
  expiresAt: Date;
  lastUsedAt: Date;
  revokedAt: Date | null;
  revokedReason?: string | null;
  createdAt: Date;
  updatedAt: Date;
}

const RefreshSessionSchema = new Schema<IRefreshSession>(
  {
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    sessionId: { type: String, required: true, unique: true, index: true },
    familyId: { type: String, required: true, index: true },
    tokenHash: { type: String, required: true, unique: true, index: true },
    userAgent: { type: String, default: "Unknown", maxlength: 300 },
    ipAddress: { type: String, default: "unknown", maxlength: 64 },
    expiresAt: { type: Date, required: true, index: true },
    lastUsedAt: { type: Date, default: () => new Date() },
    revokedAt: { type: Date, default: null },
    revokedReason: { type: String, maxlength: 120, default: null },
  },
  { timestamps: true }
);

RefreshSessionSchema.index({ userId: 1, revokedAt: 1, expiresAt: -1 });

export const RefreshSessionModel: Model<IRefreshSession> =
  (mongoose.models.RefreshSession as Model<IRefreshSession>) ||
  mongoose.model<IRefreshSession>("RefreshSession", RefreshSessionSchema);
