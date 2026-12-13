import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/types/domain";

const objectIdString = z.string().regex(/^[a-f\d]{24}$/i, "Invalid identifier format");

export const subtaskInputSchema = z.object({
  title: z.string().trim().min(1).max(200),
  completed: z.boolean().default(false),
});

export const createTaskSchema = z.object({
  projectId: objectIdString,
  title: z.string().trim().min(2, "Title must be at least 2 characters").max(180),
  description: z.string().trim().max(5000).optional(),
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  assigneeIds: z.array(objectIdString).max(10).default([]),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(32)).max(8).default([]),
  subtasks: z.array(subtaskInputSchema).max(20).default([]),
});

export const updateTaskSchema = z.object({
  title: z.string().trim().min(2).max(180).optional(),
  description: z.string().trim().max(5000).nullable().optional(),
  status: z.enum(TASK_STATUSES).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  assigneeIds: z.array(objectIdString).max(10).optional(),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
  labels: z.array(z.string().trim().min(1).max(32)).max(8).optional(),
  subtasks: z.array(subtaskInputSchema).max(20).optional(),
  expectedVersion: z.number().int().positive().optional(),
});

export const moveTaskSchema = z.object({
  status: z.enum(TASK_STATUSES),
  position: z.number().int().min(0).max(10000).default(0),
  expectedVersion: z.number().int().positive().optional(),
});

export const approvalDecisionSchema = z
  .object({
    decision: z.enum(["approve", "request_changes"]),
    reason: z.string().trim().max(1000).optional(),
  })
  .refine(
    (data) => data.decision === "approve" || (data.reason && data.reason.trim().length >= 3),
    {
      message: "Please provide a clear reason (at least 3 characters) when requesting changes.",
      path: ["reason"],
    }
  );

export const createCommentSchema = z.object({
  content: z.string().trim().min(1, "Comment cannot be empty").max(3000),
  mentionUserIds: z.array(objectIdString).max(10).default([]),
});

export const updateProjectSchema = z.object({
  name: z.string().trim().min(2).max(140).optional(),
  description: z.string().trim().max(2000).nullable().optional(),
  status: z.enum(["planning", "active", "on_hold", "completed", "archived"]).optional(),
  priority: z.enum(TASK_PRIORITIES).optional(),
  requireManagerApproval: z.boolean().optional(),
  dueDate: z.string().datetime({ offset: true }).or(z.string().regex(/^\d{4}-\d{2}-\d{2}$/)).nullable().optional(),
});

export const updateMemberRoleSchema = z.object({
  role: z.enum(["admin", "manager", "member", "guest"]).optional(),
  customPermissions: z
    .object({
      canCreateAndAssignTasks: z.boolean().optional(),
      canApproveTasks: z.boolean().optional(),
      canCreateProjects: z.boolean().optional(),
    })
    .optional(),
});

const safeAvatarImageSchema = z
  .string()
  .max(700_000, "Profile photo must be under 500 KB")
  .refine(
    (val) =>
      val.startsWith("https://") ||
      /^data:image\/(jpeg|jpg|png|webp);base64,[a-zA-Z0-9+/=]+$/.test(val),
    "Unsupported image format"
  )
  .nullable();

export const updateProfileSchema = z.object({
  name: z.string().trim().min(2).max(80).optional(),
  image: safeAvatarImageSchema.optional(),
  preferredLocale: z.enum(["en", "fa"]).optional(),
  preferredTheme: z.enum(["dark", "light", "system"]).optional(),
  emailNotificationsEnabled: z.boolean().optional(),
});

export const changePasswordSchema = z.object({
  currentPassword: z.string().min(1, "Current password is required"),
  newPassword: z
    .string()
    .min(8, "New password must be at least 8 characters")
    .max(72)
    .regex(/[A-Z]/, "Must include an uppercase letter")
    .regex(/[a-z]/, "Must include a lowercase letter")
    .regex(/\d/, "Must include a number"),
});

export const updateWorkspaceSettingsSchema = z.object({
  name: z.string().trim().min(2).max(100).optional(),
  defaultInviteRole: z.enum(["admin", "manager", "member", "guest"]).optional(),
  publicStatusEnabled: z.boolean().optional(),
});
