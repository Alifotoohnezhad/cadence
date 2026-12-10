import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import {
  TASK_PRIORITIES,
  TASK_STATUSES,
  type TaskPriority,
  type TaskStatus,
} from "@/types/domain";

export interface ISubtask {
  title: string;
  completed: boolean;
}

export interface ITask extends Document {
  workspaceId: Types.ObjectId;
  projectId: Types.ObjectId;
  title: string;
  description?: string;
  status: TaskStatus;
  priority: TaskPriority;
  assigneeIds: Types.ObjectId[];
  reporterId: Types.ObjectId;
  startDate?: Date;
  dueDate?: Date;
  labels: string[];
  subtasks: ISubtask[];
  position: number;
  /** Optimistic concurrency counter incremented on each update */
  version: number;
  // Manager Approval Workflow Metadata
  submittedForApprovalAt?: Date | null;
  submittedById?: Types.ObjectId | null;
  approvedAt?: Date | null;
  approvedById?: Types.ObjectId | null;
  changeRequestedAt?: Date | null;
  changeRequestedById?: Types.ObjectId | null;
  changeRequestReason?: string | null;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const SubtaskSchema = new Schema<ISubtask>(
  {
    title: { type: String, required: true, trim: true, maxlength: 200 },
    completed: { type: Boolean, default: false },
  },
  { _id: true }
);

const TaskSchema = new Schema<ITask>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    projectId: { type: Schema.Types.ObjectId, ref: "Project", required: true, index: true },
    title: { type: String, required: true, trim: true, maxlength: 180 },
    description: { type: String, maxlength: 5000 },
    status: { type: String, enum: TASK_STATUSES, default: "todo", index: true },
    priority: { type: String, enum: TASK_PRIORITIES, default: "medium", index: true },
    assigneeIds: [{ type: Schema.Types.ObjectId, ref: "User", index: true }],
    reporterId: { type: Schema.Types.ObjectId, ref: "User", required: true },
    startDate: { type: Date },
    dueDate: { type: Date, index: true },
    labels: [{ type: String, trim: true }],
    subtasks: [SubtaskSchema],
    position: { type: Number, default: 0 },
    version: { type: Number, default: 1 },
    submittedForApprovalAt: { type: Date, default: null },
    submittedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    approvedAt: { type: Date, default: null },
    approvedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    changeRequestedAt: { type: Date, default: null },
    changeRequestedById: { type: Schema.Types.ObjectId, ref: "User", default: null },
    changeRequestReason: { type: String, maxlength: 1000, default: null },
    deletedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Compound indexes for Kanban sorting, Approval Queue, and Tenant Isolation
TaskSchema.index({ workspaceId: 1, projectId: 1, status: 1, position: 1 });
TaskSchema.index({ workspaceId: 1, status: 1, dueDate: 1 });

export const TaskModel: Model<ITask> =
  (mongoose.models.Task as Model<ITask>) || mongoose.model<ITask>("Task", TaskSchema);
