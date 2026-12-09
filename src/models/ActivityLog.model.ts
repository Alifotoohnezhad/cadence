import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";

export interface IActivityLog extends Document {
  workspaceId: Types.ObjectId;
  actorId: Types.ObjectId;
  entityType: "workspace" | "project" | "task" | "member" | "invitation";
  entityId: Types.ObjectId;
  action: string;
  metadata?: Record<string, unknown>;
  createdAt: Date;
}

const ActivityLogSchema = new Schema<IActivityLog>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    actorId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    entityType: {
      type: String,
      enum: ["workspace", "project", "task", "member", "invitation"],
      required: true,
    },
    entityId: { type: Schema.Types.ObjectId, required: true },
    action: { type: String, required: true, maxlength: 120 },
    metadata: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } }
);

ActivityLogSchema.index({ workspaceId: 1, createdAt: -1 });

export const ActivityLogModel: Model<IActivityLog> =
  (mongoose.models.ActivityLog as Model<IActivityLog>) ||
  mongoose.model<IActivityLog>("ActivityLog", ActivityLogSchema);
