import type { TaskPriority, TaskStatus } from "@/types/domain";

export interface UserSummaryDTO {
  id: string;
  name: string;
  email: string;
  image: string | null;
}

export interface SubtaskDTO {
  title: string;
  completed: boolean;
}

export interface TaskItemDTO {
  id: string;
  projectId: string;
  projectName: string;
  requireManagerApproval: boolean;
  title: string;
  description: string;
  status: TaskStatus;
  priority: TaskPriority;
  position: number;
  version: number;
  labels: string[];
  subtasks: SubtaskDTO[];
  assignees: UserSummaryDTO[];
  reporter: UserSummaryDTO | null;
  submittedBy: UserSummaryDTO | null;
  submittedForApprovalAt: string | null;
  approvedAt: string | null;
  changeRequestReason: string | null;
  dueDate: string | null;
  createdAt: string;
  updatedAt: string;
}

export interface ProjectItemDTO {
  id: string;
  name: string;
  description: string;
  status: string;
  priority: TaskPriority;
  requireManagerApproval: boolean;
  dueDate: string | null;
  createdAt: string;
  taskCount: number;
  doneCount: number;
  pendingApprovalCount: number;
}

export interface CommentDTO {
  id: string;
  content: string;
  author: UserSummaryDTO;
  createdAt: string;
}
