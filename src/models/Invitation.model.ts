import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import type { CustomRolePermissions, WorkspaceRole } from "@/types/domain";

export interface IInvitation extends Document {
  workspaceId: Types.ObjectId;
  email: string;
  role: Exclude<WorkspaceRole, "owner">;
  customPermissions: CustomRolePermissions;
  tokenHash: string;
  invitedById: Types.ObjectId;
  expiresAt: Date;
  acceptedAt: Date | null;
  revokedAt: Date | null;
  createdAt: Date;
  updatedAt: Date;
}

const InvitationSchema = new Schema<IInvitation>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    email: { type: String, required: true, lowercase: true, trim: true, index: true },
    role: {
      type: String,
      enum: ["admin", "manager", "member", "guest"],
      default: "member",
      required: true,
    },
    customPermissions: {
      canCreateAndAssignTasks: { type: Boolean, default: false },
      canApproveTasks: { type: Boolean, default: false },
      canCreateProjects: { type: Boolean, default: false },
    },
    tokenHash: { type: String, required: true, unique: true, index: true },
    invitedById: { type: Schema.Types.ObjectId, ref: "User", required: true },
    expiresAt: { type: Date, required: true, index: true },
    acceptedAt: { type: Date, default: null },
    revokedAt: { type: Date, default: null },
  },
  { timestamps: true }
);

// Accelerates pending invitation queries scoped per workspace
InvitationSchema.index({ workspaceId: 1, acceptedAt: 1, revokedAt: 1, expiresAt: 1 });

export const InvitationModel: Model<IInvitation> =
  (mongoose.models.Invitation as Model<IInvitation>) ||
  mongoose.model<IInvitation>("Invitation", InvitationSchema);
