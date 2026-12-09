import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { WorkspaceRole } from "@/types/domain";

export interface IWorkspace extends Document {
  name: string;
  slug: string;
  logoUrl?: string;
  ownerId: Types.ObjectId;
  defaultInviteRole: WorkspaceRole;
  publicStatusEnabled: boolean;
  deletedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const WorkspaceSchema = new Schema<IWorkspace>(
  {
    name: { type: String, required: true, trim: true, maxlength: 100 },
    slug: {
      type: String,
      required: true,
      unique: true,
      lowercase: true,
      trim: true,
      index: true,
    },
    logoUrl: { type: String },
    ownerId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    defaultInviteRole: {
      type: String,
      enum: ["admin", "manager", "member", "guest"],
      default: "member",
    },
    publicStatusEnabled: { type: Boolean, default: false },
    deletedAt: { type: Date, default: null, index: true },
  },
  { timestamps: true }
);

export const WorkspaceModel: Model<IWorkspace> =
  (mongoose.models.Workspace as Model<IWorkspace>) ||
  mongoose.model<IWorkspace>("Workspace", WorkspaceSchema);
