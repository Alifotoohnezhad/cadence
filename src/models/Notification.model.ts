import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export type NotificationType =
  | "task_assigned"
  | "task_submitted_for_approval"
  | "task_approved"
  | "task_changes_requested"
  | "comment_mention"
  | "deadline_reminder"
  | "workspace_invite";

export interface INotification extends Document {
  workspaceId: Types.ObjectId;
  recipientId: Types.ObjectId;
  actorId?: Types.ObjectId;
  type: NotificationType;
  title: string;
  body?: string;
  linkUrl?: string;
  readAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const NotificationSchema = new Schema<INotification>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    recipientId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User" },
    type: {
      type: String,
      enum: [
        "task_assigned",
        "task_submitted_for_approval",
        "task_approved",
        "task_changes_requested",
        "comment_mention",
        "deadline_reminder",
        "workspace_invite",
      ],
      required: true,
    },
    title: { type: String, required: true, maxlength: 200 },
    body: { type: String, maxlength: 500 },
    linkUrl: { type: String },
    readAt: { type: Date, default: null },
  },
  { timestamps: true }
);

NotificationSchema.index({ recipientId: 1, readAt: 1, createdAt: -1 });

export const NotificationModel: Model<INotification> =
  (mongoose.models.Notification as Model<INotification>) ||
  mongoose.model<INotification>("Notification", NotificationSchema);
