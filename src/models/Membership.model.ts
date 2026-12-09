import mongoose, { Schema, type Document, type Model, type Types } from "mongoose";
import { WORKSPACE_ROLES, type CustomRolePermissions, type WorkspaceRole } from "@/types/domain";

export interface IMembership extends Document {
  workspaceId: Types.ObjectId;
  userId: Types.ObjectId;
  role: WorkspaceRole;
  customPermissions: CustomRolePermissions;
  invitedById?: Types.ObjectId;
  createdAt: Date;
  updatedAt: Date;
}

const MembershipSchema = new Schema<IMembership>(
  {
    workspaceId: { type: Schema.Types.ObjectId, ref: "Workspace", required: true, index: true },
    userId: { type: Schema.Types.ObjectId, ref: "User", required: true, index: true },
    role: { type: String, enum: WORKSPACE_ROLES, required: true, default: "member" },
    customPermissions: {
      canCreateAndAssignTasks: { type: Boolean, default: false },
      canApproveTasks: { type: Boolean, default: false },
      canCreateProjects: { type: Boolean, default: false },
    },
    invitedById: { type: Schema.Types.ObjectId, ref: "User" },
  },
  { timestamps: true }
);

// Prevent duplicate memberships for the same user inside one workspace
MembershipSchema.index({ workspaceId: 1, userId: 1 }, { unique: true });

export const MembershipModel: Model<IMembership> =
  (mongoose.models.Membership as Model<IMembership>) ||
  mongoose.model<IMembership>("Membership", MembershipSchema);
