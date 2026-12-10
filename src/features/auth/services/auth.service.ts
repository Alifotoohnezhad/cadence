import bcrypt from "bcryptjs";
import { AppError } from "@/lib/api/response";
import { connectToDatabase } from "@/lib/db/connect";
import {
  ActivityLogModel,
  MembershipModel,
  NotificationModel,
  ProjectModel,
  TaskModel,
  UserModel,
  WorkspaceModel,
} from "@/models";
import type { RegisterApiInput } from "@/features/auth/validations/auth.schema";

export interface SafeUserDTO {
  id: string;
  name: string;
  email: string;
  image?: string;
}

const BCRYPT_ROUNDS = 12;

export async function registerUserWithEmail(input: RegisterApiInput): Promise<SafeUserDTO> {
  await connectToDatabase();

  const existing = await UserModel.findOne({ email: input.email }).select("_id").lean();
  if (existing) {
    throw new AppError(
      "EMAIL_ALREADY_EXISTS",
      "An account with this email already exists. Please sign in instead.",
      409
    );
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_ROUNDS);
  const created = await UserModel.create({
    name: input.name,
    email: input.email,
    passwordHash,
    preferredLocale: "en",
    preferredTheme: "dark",
  });

  return {
    id: created._id.toString(),
    name: created.name,
    email: created.email,
    image: created.image,
  };
}

export async function verifyUserCredentials(
  email: string,
  plainPassword: string
): Promise<SafeUserDTO | null> {
  await connectToDatabase();

  const user = await UserModel.findOne({ email: email.toLowerCase().trim() })
    .select("+passwordHash")
    .lean();

  if (!user || !user.passwordHash) {
    return null;
  }

  const isMatch = await bcrypt.compare(plainPassword, user.passwordHash);
  if (!isMatch) {
    return null;
  }

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    image: user.image,
  };
}

export async function upsertOAuthUser(profile: {
  email: string;
  name?: string | null;
  image?: string | null;
}): Promise<SafeUserDTO> {
  await connectToDatabase();

  const email = profile.email.toLowerCase().trim();
  const user = await UserModel.findOneAndUpdate(
    { email },
    {
      $setOnInsert: {
        email,
        name: profile.name?.trim() || email.split("@")[0] || "Cadence User",
        emailVerified: new Date(),
        preferredLocale: "en",
        preferredTheme: "dark",
      },
      ...(profile.image ? { $set: { image: profile.image } } : {}),
    },
    { upsert: true, new: true }
  );

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    image: user.image,
  };
}

/**
 * Idempotently provisions the Portfolio Demo Workspace ("design-team") with
 * realistic multi-role team members, 3 projects, tasks (including pending_approval
 * and manager change requests), notifications, and audit logs.
 */
export async function ensureDemoWorkspace(): Promise<{
  user: SafeUserDTO;
  workspaceSlug: string;
}> {
  await connectToDatabase();

  const demoOwnerEmail = "alex@cadence.app";
  let owner = await UserModel.findOne({ email: demoOwnerEmail });

  if (!owner) {
    const demoHash = await bcrypt.hash("DemoPass123!", BCRYPT_ROUNDS);
    owner = await UserModel.create({
      name: "Alex Morgan",
      email: demoOwnerEmail,
      passwordHash: demoHash,
      emailVerified: new Date(),
      preferredLocale: "en",
      preferredTheme: "dark",
    });
  }

  let workspace = await WorkspaceModel.findOne({ slug: "design-team", deletedAt: null });
  if (!workspace) {
    workspace = await WorkspaceModel.create({
      name: "Design Team",
      slug: "design-team",
      ownerId: owner._id,
      defaultInviteRole: "member",
      publicStatusEnabled: true,
    });

    const teammateSpecs = [
      { name: "Sarah Wilson", email: "sarah@cadence.app", role: "admin" as const, custom: {} },
      { name: "David Lee", email: "david@cadence.app", role: "manager" as const, custom: {} },
      {
        name: "Amir Rezaei",
        email: "amir@cadence.app",
        role: "member" as const,
        custom: { canCreateAndAssignTasks: true },
      },
    ];

    const teammateDocs = [];
    for (const tm of teammateSpecs) {
      let u = await UserModel.findOne({ email: tm.email });
      if (!u) {
        u = await UserModel.create({
          name: tm.name,
          email: tm.email,
          emailVerified: new Date(),
        });
      }
      teammateDocs.push({ user: u, role: tm.role, custom: tm.custom });
    }

    await MembershipModel.findOneAndUpdate(
      { workspaceId: workspace._id, userId: owner._id },
      { $setOnInsert: { role: "owner", customPermissions: {} } },
      { upsert: true }
    );

    for (const tm of teammateDocs) {
      await MembershipModel.findOneAndUpdate(
        { workspaceId: workspace._id, userId: tm.user._id },
        {
          $setOnInsert: {
            role: tm.role,
            customPermissions: tm.custom,
            invitedById: owner._id,
          },
        },
        { upsert: true }
      );
    }

    const memberIds = [owner._id, ...teammateDocs.map((t) => t.user._id)];
    const sarah = teammateDocs[0]!.user;
    const david = teammateDocs[1]!.user;
    const amir = teammateDocs[2]!.user;

    const [pWeb, pApi, pRtl] = await ProjectModel.create([
      {
        workspaceId: workspace._id,
        name: "Web Redesign 2.0",
        description:
          "Royal Amethyst glassmorphism design system, Drag & Drop Kanban, and Manager Approval workflow.",
        ownerId: owner._id,
        memberIds,
        status: "active",
        priority: "high",
        requireManagerApproval: true,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 12),
      },
      {
        workspaceId: workspace._id,
        name: "Multi-Tenant API Core",
        description: "Tenant isolation guards, compound MongoDB indexes, and RBAC audit trails.",
        ownerId: david._id,
        memberIds,
        status: "active",
        priority: "urgent",
        requireManagerApproval: true,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6),
      },
      {
        workspaceId: workspace._id,
        name: "Persian RTL & Jalali Calendar",
        description: "Full right-to-left layout mirroring, Vazirmatn typography, and Shamsi dates.",
        ownerId: amir._id,
        memberIds,
        status: "planning",
        priority: "medium",
        requireManagerApproval: true,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 24),
      },
    ]);

    await TaskModel.create([
      {
        workspaceId: workspace._id,
        projectId: pWeb!._id,
        title: "Build Analytics Dashboard Charts",
        description: "Spline task completion curve and team workload bars with real aggregations.",
        status: "pending_approval",
        priority: "urgent",
        assigneeIds: [amir._id],
        reporterId: owner._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
        labels: ["Frontend", "Analytics"],
        subtasks: [
          { title: "Configure TanStack Query analytics hook", completed: true },
          { title: "Build Recharts area chart", completed: true },
          { title: "Verify Dark & Light glass contrast", completed: true },
        ],
        submittedForApprovalAt: new Date(Date.now() - 1000 * 60 * 15),
        submittedById: amir._id,
        position: 0,
      },
      {
        workspaceId: workspace._id,
        projectId: pWeb!._id,
        title: "Fix Light Mode Secondary Glass Contrast",
        description: "Adjust border and text contrast on light lavender cards for WCAG 2.2 AA.",
        status: "in_progress",
        priority: "high",
        assigneeIds: [sarah._id],
        reporterId: david._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2),
        labels: ["UI/UX", "Accessibility"],
        changeRequestedAt: new Date(Date.now() - 1000 * 60 * 45),
        changeRequestedById: david._id,
        changeRequestReason: "Increase contrast ratio of secondary glass button text in Light Mode.",
        position: 0,
      },
      {
        workspaceId: workspace._id,
        projectId: pApi!._id,
        title: "Implement Tenant Isolation Middleware",
        description: "Ensure every API handler verifies workspace membership before returning data.",
        status: "pending_approval",
        priority: "urgent",
        assigneeIds: [david._id],
        reporterId: owner._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 1),
        labels: ["Backend", "Security"],
        submittedForApprovalAt: new Date(Date.now() - 1000 * 60 * 60),
        submittedById: david._id,
        position: 1,
      },
      {
        workspaceId: workspace._id,
        projectId: pWeb!._id,
        title: "Setup Google & GitHub OAuth Sign-In",
        description: "Configure Auth.js v5 with Google, GitHub, and bcrypt credentials.",
        status: "done",
        priority: "high",
        assigneeIds: [owner._id],
        reporterId: owner._id,
        labels: ["Auth"],
        approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 20),
        approvedById: owner._id,
        position: 0,
      },
      {
        workspaceId: workspace._id,
        projectId: pRtl!._id,
        title: "Verify Jalali Calendar Saturday Week Start",
        description: "Ensure calendar columns render right-to-left from شنبه to جمعه.",
        status: "todo",
        priority: "medium",
        assigneeIds: [amir._id],
        reporterId: owner._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 8),
        labels: ["i18n", "RTL"],
        position: 0,
      },
    ]);

    await NotificationModel.create([
      {
        workspaceId: workspace._id,
        recipientId: owner._id,
        actorId: amir._id,
        type: "task_submitted_for_approval",
        title: 'Amir Rezaei submitted "Build Analytics Dashboard Charts" for your approval',
        body: "All 3 subtasks are completed and awaiting manager sign-off.",
        linkUrl: "/app/design-team/approvals",
      },
      {
        workspaceId: workspace._id,
        recipientId: owner._id,
        actorId: david._id,
        type: "task_submitted_for_approval",
        title: 'David Lee submitted "Implement Tenant Isolation Middleware" for review',
        linkUrl: "/app/design-team/approvals",
      },
    ]);

    await ActivityLogModel.create([
      {
        workspaceId: workspace._id,
        actorId: owner._id,
        entityType: "workspace",
        entityId: workspace._id,
        action: "workspace.created",
        metadata: { name: workspace.name },
      },
      {
        workspaceId: workspace._id,
        actorId: amir._id,
        entityType: "task",
        entityId: pWeb!._id,
        action: "task.submitted_for_approval",
        metadata: { title: "Build Analytics Dashboard Charts" },
      },
    ]);
  }

  return {
    user: {
      id: owner._id.toString(),
      name: owner.name,
      email: owner.email,
      image: owner.image,
    },
    workspaceSlug: workspace.slug,
  };
}
