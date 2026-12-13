import { NextResponse } from "next/server";
import { AppError, handleApiError, ok } from "@/lib/api/response";
import { requireAuthenticatedUser, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, MembershipModel, UserModel } from "@/models";

interface RouteContext {
  params: Promise<{ workspaceId: string }>;
}

function escapeCsvCell(value: string): string {
  const safe = value.replace(/"/g, '""');
  return /^[=+\-@]/.test(safe) ? `"'${safe}"` : `"${safe}"`;
}

/**
 * Owner-Only Workspace Audit Logs Endpoint.
 * Strictly blocks Admins, Managers, Members, and Guests with 403 FORBIDDEN.
 */
export async function GET(request: Request, context: RouteContext) {
  try {
    const user = await requireAuthenticatedUser(request);
    const { workspaceId } = await context.params;
    const access = await requireWorkspaceAccess(workspaceId, user.id);

    if (access.role !== "owner") {
      throw new AppError(
        "OWNER_ONLY",
        "Only the Workspace Owner can access full workspace audit logs.",
        403
      );
    }

    await connectToDatabase();
    const { searchParams } = new URL(request.url);
    const format = searchParams.get("format");
    const entityType = searchParams.get("entityType")?.trim() || "";
    const roleFilter = searchParams.get("role")?.trim() || "";

    const filter: Record<string, unknown> = { workspaceId: access.workspaceId };
    if (
      entityType &&
      ["workspace", "project", "task", "member", "invitation"].includes(entityType)
    ) {
      filter.entityType = entityType;
    }

    const [logs, memberships] = await Promise.all([
      ActivityLogModel.find(filter).sort({ createdAt: -1 }).limit(200).lean(),
      MembershipModel.find({ workspaceId: access.workspaceId }).select("userId role").lean(),
    ]);

    const actorIds = Array.from(new Set(logs.map((l) => l.actorId.toString())));
    const users = await UserModel.find({ _id: { $in: actorIds } })
      .select("_id name email")
      .lean();

    const userMap = new Map(users.map((u) => [u._id.toString(), u]));
    const roleMap = new Map(memberships.map((m) => [m.userId.toString(), m.role]));

    let items = logs.map((log) => {
      const uid = log.actorId.toString();
      const actor = userMap.get(uid);
      return {
        id: log._id.toString(),
        action: log.action,
        entityType: log.entityType,
        actorId: uid,
        actorName: actor?.name ?? "Unknown User",
        actorEmail: actor?.email ?? "",
        actorRole: roleMap.get(uid) ?? "member",
        metadata: log.metadata ?? {},
        createdAt: log.createdAt.toISOString(),
      };
    });

    if (roleFilter && ["owner", "admin", "manager", "member", "guest"].includes(roleFilter)) {
      items = items.filter((item) => item.actorRole === roleFilter);
    }

    if (format === "csv") {
      const headers = ["Timestamp", "Actor", "Email", "Role", "Entity", "Action", "Details"];
      const rows = items.map((row) => [
        escapeCsvCell(row.createdAt),
        escapeCsvCell(row.actorName),
        escapeCsvCell(row.actorEmail),
        escapeCsvCell(row.actorRole),
        escapeCsvCell(row.entityType),
        escapeCsvCell(row.action),
        escapeCsvCell(JSON.stringify(row.metadata)),
      ]);
      const csv = "\uFEFF" + [headers.join(","), ...rows.map((r) => r.join(","))].join("\r\n");
      return new NextResponse(csv, {
        status: 200,
        headers: {
          "Content-Type": "text/csv; charset=utf-8",
          "Content-Disposition": `attachment; filename="cadence-${access.workspaceSlug}-audit-logs.csv"`,
        },
      });
    }

    return ok({ logs: items });
  } catch (error) {
    return handleApiError(error);
  }
}
