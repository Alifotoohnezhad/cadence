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
    image: created.image ?? undefined,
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

  await UserModel.updateOne(
    { _id: user._id },
    { $set: { lastLoginAt: new Date(), lastActivityAt: new Date() } }
  ).catch(() => null);

  return {
    id: user._id.toString(),
    name: user.name,
    email: user.email,
    image: user.image ?? undefined,
  };
}

export async function upsertOAuthUser(profile: {
  provider: "google" | "github";
  providerAccountId: string;
  email: string;
  emailVerified: boolean;
  name?: string | null;
  image?: string | null;
  linkToUserId?: string | null;
}): Promise<SafeUserDTO> {
  await connectToDatabase();

  const email = profile.email.toLowerCase().trim();
  const now = new Date();

  // 1. Check if this exact OAuth provider account is already linked to a user
  const linkedUser = await UserModel.findOne({
    connectedAccounts: {
      $elemMatch: {
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
      },
    },
  });

  // Explicit account-linking mode from authenticated Settings page
  if (profile.linkToUserId) {
    if (linkedUser && linkedUser._id.toString() !== profile.linkToUserId) {
      throw new AppError(
        "OAUTH_ALREADY_LINKED",
        "This external account is already connected to another Cadence user.",
        409
      );
    }

    const currentUser = await UserModel.findById(profile.linkToUserId);
    if (!currentUser) {
      throw new AppError("USER_NOT_FOUND", "Account not found.", 404);
    }

    const alreadyHasProvider = (currentUser.connectedAccounts ?? []).some(
      (a) => a.provider === profile.provider
    );
    if (!alreadyHasProvider) {
      currentUser.connectedAccounts.push({
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
        email,
        connectedAt: now,
      });
    }
    if (!currentUser.image && profile.image) {
      currentUser.image = profile.image;
    }
    currentUser.lastActivityAt = now;
    await currentUser.save();

    return {
      id: currentUser._id.toString(),
      name: currentUser.name,
      email: currentUser.email,
      image: currentUser.image ?? undefined,
    };
  }

  // 2. Returning user signing in with an already-linked OAuth provider
  if (linkedUser) {
    linkedUser.lastLoginAt = now;
    linkedUser.lastActivityAt = now;
    if (!linkedUser.image && profile.image) {
      linkedUser.image = profile.image;
    }
    await linkedUser.save();

    return {
      id: linkedUser._id.toString(),
      name: linkedUser.name,
      email: linkedUser.email,
      image: linkedUser.image ?? undefined,
    };
  }

  // 3. Check if an account with the same email already exists
  const existingByEmail = await UserModel.findOne({ email });
  if (existingByEmail) {
    // SECURITY: Never auto-link OAuth to an existing account if the OAuth email is unverified!
    if (!profile.emailVerified) {
      throw new AppError(
        "OAUTH_EMAIL_UNVERIFIED",
        "Your external provider email must be verified before linking to an existing account.",
        403
      );
    }

    existingByEmail.connectedAccounts = [
      ...(existingByEmail.connectedAccounts ?? []).filter((a) => a.provider !== profile.provider),
      {
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
        email,
        connectedAt: now,
      },
    ];
    if (!existingByEmail.emailVerified) {
      existingByEmail.emailVerified = now;
    }
    if (!existingByEmail.image && profile.image) {
      existingByEmail.image = profile.image;
    }
    existingByEmail.lastLoginAt = now;
    existingByEmail.lastActivityAt = now;
    await existingByEmail.save();

    return {
      id: existingByEmail._id.toString(),
      name: existingByEmail.name,
      email: existingByEmail.email,
      image: existingByEmail.image ?? undefined,
    };
  }

  // 4. First-time registration via OAuth (always requires a verified email)
  if (!profile.emailVerified) {
    throw new AppError(
      "OAUTH_EMAIL_UNVERIFIED",
      "A verified email address is required to register with this provider.",
      403
    );
  }

  const created = await UserModel.create({
    email,
    name: profile.name?.trim() || email.split("@")[0] || "Cadence User",
    image: profile.image ?? null,
    emailVerified: now,
    preferredLocale: "en",
    preferredTheme: "dark",
    connectedAccounts: [
      {
        provider: profile.provider,
        providerAccountId: profile.providerAccountId,
        email,
        connectedAt: now,
      },
    ],
    lastLoginAt: now,
    lastActivityAt: now,
  });

  return {
    id: created._id.toString(),
    name: created.name,
    email: created.email,
    image: created.image ?? undefined,
  };
}

export async function disconnectOAuthProvider(
  userId: string,
  provider: "google" | "github"
): Promise<void> {
  await connectToDatabase();
  const user = await UserModel.findById(userId).select("+passwordHash");
  if (!user) {
    throw new AppError("USER_NOT_FOUND", "User account not found.", 404);
  }

  const remainingAccounts = (user.connectedAccounts ?? []).filter((a) => a.provider !== provider);
  const hasPassword = Boolean(user.passwordHash && user.passwordHash.length > 0);

  // SECURITY: Prevent locking users out by blocking disconnect of their sole working auth method
  if (!hasPassword && remainingAccounts.length === 0) {
    throw new AppError(
      "LAST_AUTH_METHOD",
      "You cannot disconnect your only sign-in method. Set a password first.",
      400
    );
  }

  user.connectedAccounts = remainingAccounts;
  user.lastActivityAt = new Date();
  await user.save();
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
      image: owner.image ?? undefined,
    },
    workspaceSlug: workspace.slug,
  };
}
