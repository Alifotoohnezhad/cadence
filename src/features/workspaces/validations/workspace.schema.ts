import { z } from "zod";

export function slugifyWorkspaceName(name: string): string {
  const ascii = name
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9\s-]/g, "")
    .replace(/\s+/g, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "");

  return ascii.length >= 2 ? ascii.slice(0, 48) : `workspace-${Date.now().toString(36).slice(-5)}`;
}

export const createWorkspaceSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "Workspace name must be at least 2 characters")
    .max(100, "Workspace name must be under 100 characters"),
  slug: z
    .string()
    .trim()
    .toLowerCase()
    .regex(
      /^[a-z0-9]+(?:-[a-z0-9]+)*$/,
      "Slug must contain only lowercase English letters, numbers, and hyphens"
    )
    .min(2)
    .max(48)
    .optional(),
});

export const inviteMemberSchema = z.object({
  email: z.string().trim().email("Please enter a valid email address").toLowerCase(),
  role: z.enum(["admin", "manager", "member", "guest"]).default("member"),
  customPermissions: z
    .object({
      canCreateAndAssignTasks: z.boolean().default(false),
      canApproveTasks: z.boolean().default(false),
      canCreateProjects: z.boolean().default(false),
    })
    .optional(),
});

export const createProjectSchema = z.object({
  name: z.string().trim().min(2, "Project name must be at least 2 characters").max(140),
  description: z.string().trim().max(2000).optional(),
  priority: z.enum(["low", "medium", "high", "urgent"]).default("medium"),
  requireManagerApproval: z.boolean().default(true),
});

export type CreateWorkspaceInput = z.infer<typeof createWorkspaceSchema>;
export type InviteMemberInput = z.infer<typeof inviteMemberSchema>;
export type CreateProjectInput = z.infer<typeof createProjectSchema>;
