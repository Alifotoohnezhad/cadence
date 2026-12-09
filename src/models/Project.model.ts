import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  PROJECT_STATUSES,
  TASK_PRIORITIES,
  type ProjectStatus,
  type TaskPriority,
} from "@/types/domain";

export interface IProject extends Document {
  workspaceId: Types.ObjectId;
  name: string;
  description?: string;
  icon?: string;
  ownerId: Types.ObjectId;
  memberIds: Types.ObjectId[];
  status: ProjectStatus;
  priority: TaskPriority;
  startDate?: Date;
  dueDate?: Date;
  /** Locks final `done` transition so Members must submit tasks for Manager Approval */
  requireManagerApproval: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const ProjectSchema = new Schema<IProject>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    name: { type: String, required: true, trim: true, maxlength: 140 },
    description: { type: String, maxlength: 2000 },
    icon: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    memberIds: [{ type: Schema.Types.ObjectId, ref: "User" }],
    status: { type: String, enum: PROJECT_STATUSES, default: "active", index: true },
    priority: { type: String, enum: TASK_PRIORITIES, default: "medium" },
    startDate: { type: Date },
    dueDate: { type: Date, index: true },
    requireManagerApproval: { type: Boolean, default: true },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

ProjectSchema.index({ workspaceId: 1, status: 1, deletedAt: 1 });

export const ProjectModel: Model<IProject> =
  (mongoose.models.Project as Model<IProject>) ||
  mongoose.model<IProject>("Project", ProjectSchema);
