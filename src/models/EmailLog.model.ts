import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { LocaleCode } from "@/types/domain";

export type EmailEventType =
  | "workspace_invitation"
  | "task_assigned"
  | "task_reassigned"
  | "task_approved"
  | "task_rejected"
  | "task_pending_approval"
  | "role_changed"
  | "member_removed"
  | "password_changed"
  | "password_reset";

export type EmailDeliveryStatus = "sent" | "failed" | "skipped";

export interface IEmailLog extends Document {
  idempotencyKey: string;
  recipientEmail: string;
  recipientUserId?: Types.ObjectId | null;
  locale: LocaleCode;
  eventType: EmailEventType;
  status: EmailDeliveryStatus;
  provider: "resend" | "none";
  providerMessageId?: string | null;
  attempts: number;
  errorMessage?: string | null;
  sentAt?: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const EmailLogSchema = new Schema<IEmailLog>(
  {
    idempotencyKey: { type: String, required: true, unique: true, index: true },
    recipientEmail: { type: String, required: true, lowercase: true, trim: true, index: true },
    recipientUserId: { type: Schema.Types.ObjectId, ref: "User", default: null },
    locale: { type: String, enum: ["en", "fa"], required: true },
    eventType: {
      type: String,
      enum: [
        "workspace_invitation",
        "task_assigned",
        "task_reassigned",
        "task_approved",
        "task_rejected",
        "task_pending_approval",
        "role_changed",
        "member_removed",
        "password_changed",
        "password_reset",
      ],
      required: true,
      index: true,
    },
    status: { type: String, enum: ["sent", "failed", "skipped"], required: true, index: true },
    provider: { type: String, enum: ["resend", "none"], required: true },
    providerMessageId: { type: String, default: null },
    attempts: { type: Number, default: 1, min: 0 },
    errorMessage: { type: String, default: null, maxlength: 500 },
    sentAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Automatically prune delivery logs after 90 days to bound collection size
EmailLogSchema.index({ createdAt: 1 }, { expireAfterSeconds: 60 * 60 * 24 * 90 });

export const EmailLogModel: Model<IEmailLog> =
  (mongoose.models.EmailLog as Model<IEmailLog>) ||
  mongoose.model<IEmailLog>("EmailLog", EmailLogSchema);
