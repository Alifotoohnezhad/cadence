import mongoose from "mongoose";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { isValidLocale, LOCALE_COOKIE_NAME } from "@/i18n/request";
import { AppError, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { assertPermission, hasPermission } from "@/lib/permissions/rbac";
import {
  buildAuditLogsCsv,
  buildTasksCsv,
  buildWorkspaceXlsxBuffer,
  type ExportAuditRow,
  type WorkspaceExportDataset,
} from "@/lib/export/workspace-export";
import {
  ActivityLogModel,
  MembershipModel,
  ProjectModel,
  TaskModel,
  UserModel,
} from "@/models";
import type { LocaleCode } from "@/types/domain";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

/**
 * Authorized, Language-Aware Workspace Export Endpoint:
 * Supports `?format=xlsx|csv` and `?scope=workspace|audit` (audit strictly Owner-only)
 * with `?locale=fa|en` (falling back to the user's `CADENCE_LOCALE` cookie).
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format") === "csv" ? "csv" : "xlsx";
    const scope = searchParams.get("scope") === "audit" ? "audit" : "workspace";

    assertPermission(access, "reports:export");

    if (scope === "audit" && !hasPermission(access, "audit:view_full")) {
      throw new AppError(
        "OWNER_ONLY",
        "Only the Workspace Owner can export full workspace audit logs.",
        403
      );
    }

    const canViewEmails = hasPermission(access, "member:view_emails");

    const cookieStore = await cookies();
    const rawLocale = searchParams.get("locale") ?? cookieStore.get(LOCALE_COOKIE_NAME)?.value;
    const locale: LocaleCode = isValidLocale(rawLocale) ? rawLocale : "en";

    await connectToDatabase();
    const wsObjectId = new mongoose.Types.ObjectId(access.workspaceId);

    const [tasks, projects, memberships] = await Promise.all([
      TaskModel.find({ workspaceId: wsObjectId, deletedAt: null })
        .sort({ status: 1, position: 1, updatedAt: -1 })
        .lean(),
      ProjectModel.find({ workspaceId: wsObjectId, deletedAt: null })
        .sort({ createdAt: -1 })
        .lean(),
      MembershipModel.find({ workspaceId: wsObjectId }).lean(),
    ]);

    const userIdSet = new Set<string>(memberships.map((m) => m.userId.toString()));
    for (const t of tasks) {
      t.assigneeIds.forEach((id) => userIdSet.add(id.toString()));
    }

    let auditLogs: ExportAuditRow[] | undefined;
    if (scope === "audit" && access.role === "owner") {
      const logs = await ActivityLogModel.find({ workspaceId: wsObjectId })
        .sort({ createdAt: -1 })
        .limit(500)
        .lean();
      logs.forEach((l) => userIdSet.add(l.actorId.toString()));

      const users = await UserModel.find({ _id: { $in: Array.from(userIdSet) } })
        .select("_id name email")
        .lean();
      const userMap = new Map(users.map((u) => [u._id.toString(), u]));
      const roleMap = new Map(memberships.map((m) => [m.userId.toString(), m.role]));

      auditLogs = logs.map((l) => {
        const uid = l.actorId.toString();
        const actor = userMap.get(uid);
        return {
          createdAt: l.createdAt,
          actorName: actor?.name ?? "Unknown User",
          actorEmail: actor?.email ?? "",
          actorRole: roleMap.get(uid) ?? "member",
          entityType: l.entityType,
          action: l.action,
          details: JSON.stringify(l.metadata ?? {}),
        };
      });

      if (format === "csv") {
        const csv = buildAuditLogsCsv(auditLogs, locale);
        return new NextResponse(csv, {
          status: 200,
          headers: {
            "Content-Type": "text/csv; charset=utf-8",
            "Content-Disposition": `attachment; filename="cadence-${access.workspaceSlug}-audit-logs-${locale}.csv"`,
            "Cache-Control": "no-store",
          },
        });
      }
    }

    const users = await UserModel.find({ _id: { $in: Array.from(userIdSet) } })
      .select("_id name email")
      .lean();
    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const projectNameById = new Map(projects.map((p) => [p._id.toString(), p.name]));

    const workloadByUser = new Map<string, { assigned: number; completed: number; inProgress: number }>();
    for (const m of memberships) {
      workloadByUser.set(m.userId.toString(), { assigned: 0, completed: 0, inProgress: 0 });
    }
    for (const t of tasks) {
      for (const id of t.assigneeIds) {
        const key = id.toString();
        const stats = workloadByUser.get(key) ?? { assigned: 0, completed: 0, inProgress: 0 };
        stats.assigned += 1;
        if (t.status === "done") stats.completed += 1;
        if (t.status === "in_progress" || t.status === "pending_approval") stats.inProgress += 1;
        workloadByUser.set(key, stats);
      }
    }

    const dataset: WorkspaceExportDataset = {
      workspaceName: access.workspaceName,
      workspaceSlug: access.workspaceSlug,
      exportedAt: new Date(),
      tasks: tasks.map((t) => ({
        id: t._id.toString(),
        title: t.title,
        description: t.description ?? "",
        projectName: projectNameById.get(t.projectId.toString()) ?? "",
        status: t.status,
        priority: t.priority,
        assignees: t.assigneeIds
          .map((id) => userMap.get(id.toString())?.name)
          .filter((name): name is string => Boolean(name)),
        createdAt: t.createdAt,
        dueDate: t.dueDate ?? null,
        completedAt: t.approvedAt ?? (t.status === "done" ? t.updatedAt : null),
        subtasksDone: (t.subtasks ?? []).filter((s) => s.completed).length,
        subtasksTotal: (t.subtasks ?? []).length,
      })),
      members: memberships.map((m) => {
        const uid = m.userId.toString();
        const u = userMap.get(uid);
        const stats = workloadByUser.get(uid) ?? { assigned: 0, completed: 0, inProgress: 0 };
        return {
          name: u?.name ?? "Member",
          email: canViewEmails || uid === user.id ? (u?.email ?? "") : "",
          role: m.role,
          assignedTasks: stats.assigned,
          completedTasks: stats.completed,
          inProgressTasks: stats.inProgress,
          joinedAt: m.createdAt,
        };
      }),
      projects: projects.map((p) => {
        const pTasks = tasks.filter((t) => t.projectId.toString() === p._id.toString());
        return {
          name: p.name,
          status: p.status,
          priority: p.priority,
          requireManagerApproval: p.requireManagerApproval,
          totalTasks: pTasks.length,
          completedTasks: pTasks.filter((t) => t.status === "done").length,
          pendingApprovalTasks: pTasks.filter((t) => t.status === "pending_approval").length,
          dueDate: p.dueDate ?? null,
        };
      }),
      auditLogs,
    };

    if (format === "csv") {
      const csv = buildTasksCsv(dataset, locale);
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="cadence-${access.workspaceSlug}-tasks-${locale}.csv"`,
          "Cache-Control": "no-store",
        },
      });
    }

    const buffer = await buildWorkspaceXlsxBuffer(dataset, locale);
    const suffix = scope === "audit" ? "audit-report" : "report";
    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "Content-Disposition": `attachment; filename="cadence-${access.workspaceSlug}-${suffix}-${locale}.xlsx"`,
        "Cache-Control": "no-store",
      },
    });
  } catch (error) {
    return handleApiError(error);
  }
}
