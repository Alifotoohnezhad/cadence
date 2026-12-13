import mongoose from "mongoose";
import { NextResponse } from "next/server";
import { handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { assertPermission } from "@/lib/permissions/rbac";
import { MembershipModel, ProjectModel, TaskModel, UserModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /^[=+\-@]/.test(safe) ? `"'${safe}"` : `"${safe}"`;
}

export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    assertPermission(access, "analytics:view");

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");

    if (format === "csv") {
      assertPermission(access, "reports:export");
    }

    const wsObjectId = new mongoose.Types.ObjectId(access.workspaceId);

    const [tasks, projects, memberships] = await Promise.all([
      TaskModel.find({ workspaceId: wsObjectId, deletedAt: null }).lean(),
      ProjectModel.find({ workspaceId: wsObjectId, deletedAt: null }).lean(),
      MembershipModel.find({ workspaceId: wsObjectId }).lean(),
    ]);

    if (format === "csv") {
      const projectNameById = new Map(projects.map((p) => [p._id.toString(), p.name]));
      const headers = ["Task ID", "Title", "Project", "Status", "Priority", "Due Date", "Updated At"];
      const rows = tasks.map((t) => [
        escapeCsvCell(t._id.toString()),
        escapeCsvCell(t.title),
        escapeCsvCell(projectNameById.get(t.projectId.toString()) ?? "Unknown"),
        escapeCsvCell(t.status),
        escapeCsvCell(t.priority),
        escapeCsvCell(t.dueDate ? t.dueDate.toISOString().slice(0, 10) : ""),
        escapeCsvCell(t.updatedAt.toISOString()),
      ]);
      const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");

      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="cadence-${access.workspaceSlug}-analytics.csv"`,
        },
      });
    }

    const now = Date.now();
    const statusCounts: Record<string, number> = {
      backlog: 0,
      todo: 0,
      in_progress: 0,
      pending_approval: 0,
      done: 0,
    };

    const priorityCounts: Record<string, number> = {
      low: 0,
      medium: 0,
      high: 0,
      urgent: 0,
    };

    let overdueCount = 0;
    const workloadByUser = new Map<string, { assigned: number; completed: number; inProgress: number }>();

    for (const m of memberships) {
      workloadByUser.set(m.userId.toString(), { assigned: 0, completed: 0, inProgress: 0 });
    }

    for (const t of tasks) {
      statusCounts[t.status] = (statusCounts[t.status] ?? 0) + 1;
      priorityCounts[t.priority] = (priorityCounts[t.priority] ?? 0) + 1;
      if (t.dueDate && t.dueDate.getTime() < now && t.status !== "done") {
        overdueCount++;
      }
      for (const assigneeId of t.assigneeIds) {
        const key = assigneeId.toString();
        const entry = workloadByUser.get(key) ?? { assigned: 0, completed: 0, inProgress: 0 };
        entry.assigned += 1;
        if (t.status === "done") entry.completed += 1;
        if (t.status === "in_progress" || t.status === "pending_approval") entry.inProgress += 1;
        workloadByUser.set(key, entry);
      }
    }

    const memberUsers = await UserModel.find({ _id: { $in: Array.from(workloadByUser.keys()) } })
      .select("_id name email")
      .lean();
    const userMap = new Map(memberUsers.map((u) => [u._id.toString(), u]));
    const roleMap = new Map(memberships.map((m) => [m.userId.toString(), m.role]));

    // Build 7-day completion trend window
    const trend = Array.from({ length: 7 }, (_, idx) => {
      const date = new Date(now - (6 - idx) * 24 * 60 * 60 * 1000);
      const dayKey = date.toISOString().slice(0, 10);
      const created = tasks.filter((t) => t.createdAt.toISOString().slice(0, 10) <= dayKey).length;
      const completed = tasks.filter(
        (t) => t.status === "done" && (t.approvedAt ?? t.updatedAt).toISOString().slice(0, 10) <= dayKey
      ).length;
      return {
        day: dayKey.slice(5),
        created,
        completed,
      };
    });

    const projectBreakdown = projects.map((p) => {
      const pTasks = tasks.filter((t) => t.projectId.toString() === p._id.toString());
      const done = pTasks.filter((t) => t.status === "done").length;
      return {
        id: p._id.toString(),
        name: p.name,
        total: pTasks.length,
        done,
        completionRate: pTasks.length > 0 ? Math.round((done / pTasks.length) * 100) : 0,
      };
    });

    return ok({
      kpis: {
        totalProjects: projects.length,
        totalTasks: tasks.length,
        completedTasks: statusCounts.done ?? 0,
        pendingApprovals: statusCounts.pending_approval ?? 0,
        overdueTasks: overdueCount,
        completionRate:
          tasks.length > 0 ? Math.round(((statusCounts.done ?? 0) / tasks.length) * 100) : 0,
      },
      statusDistribution: Object.entries(statusCounts).map(([status, count]) => ({ status, count })),
      priorityDistribution: Object.entries(priorityCounts).map(([priority, count]) => ({
        priority,
        count,
      })),
      trend,
      workload: Array.from(workloadByUser.entries()).map(([uid, stats]) => ({
        userId: uid,
        name: userMap.get(uid)?.name ?? "Member",
        role: roleMap.get(uid) ?? "member",
        ...stats,
      })),
      projectBreakdown,
    });
  } catch (error) {
    return handleApiError(error);
  }
}
