import type { Metadata } from "next";
import mongoose from "mongoose";
import { redirect } from "next/navigation";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { hasPermission } from "@/lib/permissions/rbac";
import { connectToDatabase } from "@/lib/db/connect";
import { ProjectModel } from "@/models/Project.model";
import { TaskModel } from "@/models/Task.model";
import { ProjectsManager } from "@/features/projects/components/projects-manager";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("projects");
}

interface ProjectsPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function ProjectsPage({ params }: ProjectsPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();

  const [projects, taskStats] = await Promise.all([
    ProjectModel.find({ workspaceId: access.workspaceId, deletedAt: null })
      .sort({ createdAt: -1 })
      .lean(),
    TaskModel.aggregate<{ _id: mongoose.Types.ObjectId; total: number; done: number; pending: number }>([
      {
        $match: {
          workspaceId: new mongoose.Types.ObjectId(access.workspaceId),
          deletedAt: null,
        },
      },
      {
        $group: {
          _id: "$projectId",
          total: { $sum: 1 },
          done: { $sum: { $cond: [{ $eq: ["$status", "done"] }, 1, 0] } },
          pending: { $sum: { $cond: [{ $eq: ["$status", "pending_approval"] }, 1, 0] } },
        },
      },
    ]),
  ]);

  const statsMap = new Map(taskStats.map((s) => [s._id.toString(), s]));
  const canViewApprovalQueue = hasPermission(access, "approvals:view_queue");

  return (
    <ProjectsManager
      workspaceId={access.workspaceId}
      workspaceSlug={access.workspaceSlug}
      canCreate={hasPermission(access, "project:create")}
      canDelete={hasPermission(access, "project:delete")}
      initialProjects={projects.map((p) => {
        const s = statsMap.get(p._id.toString());
        return {
          id: p._id.toString(),
          name: p.name,
          description: p.description ?? "",
          status: p.status,
          priority: p.priority,
          requireManagerApproval: p.requireManagerApproval,
          dueDate: p.dueDate ? p.dueDate.toISOString() : null,
          createdAt: p.createdAt.toISOString(),
          taskCount: s?.total ?? 0,
          doneCount: s?.done ?? 0,
          pendingApprovalCount: canViewApprovalQueue ? (s?.pending ?? 0) : 0,
        };
      })}
    />
  );
}
