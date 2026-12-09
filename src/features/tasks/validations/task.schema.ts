import { z } from "zod";
import { TASK_PRIORITIES, TASK_STATUSES } from "@/types/domain";

export const createTaskSchema = z.object({
  workspaceId: z.string().min(1),
  projectId: z.string().min(1),
  title: z.string().trim().min(3, "Title must be at least 3 characters").max(180),
  description: z.string().max(5000).optional(),
  status: z.enum(TASK_STATUSES).default("todo"),
  priority: z.enum(TASK_PRIORITIES).default("medium"),
  assigneeIds: z.array(z.string()).default([]),
  dueDate: z.string().datetime().optional(),
  labels: z.array(z.string().trim().max(32)).max(10).default([]),
});

export const reviewTaskDecisionSchema = z
  .object({
    decision: z.enum(["approve", "request_changes"]),
    reason: z.string().trim().max(1000).optional(),
  })
  .refine(
    (val) => val.decision === "approve" || (val.reason && val.reason.length >= 5),
    {
      message: "A clear reason (min 5 chars) is required when requesting changes.",
      path: ["reason"],
    }
  );

export type CreateTaskInput = z.infer<typeof createTaskSchema>;
export type ReviewTaskDecisionInput = z.infer<typeof reviewTaskDecisionSchema>;
