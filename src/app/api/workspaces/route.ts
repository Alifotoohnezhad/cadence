import { NextRequest } from "next/server";
import { AppError, apiSuccess, handleApiError } from "@/lib/api/response";
import { requireAuthenticatedUser } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { ActivityLogModel, MembershipModel, WorkspaceModel } from "@/models";
import {
  createWorkspaceSchema,
  slugifyWorkspaceName,
} from "@/features/workspaces/validations/workspace.schema";

export async function GET(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser(request);
    await connectToDatabase();

    const memberships = await MembershipModel.find({ userId: user.id }).lean();
    const workspaceIds = memberships.map((m) => m.workspaceId);
    const workspaces = await WorkspaceModel.find({
      _id: { $in: workspaceIds },
      deletedAt: null,
    }).lean();

    const roleByWs = new Map(
      memberships.map((m) => [
        m.workspaceId.toString(),
        { role: m.role, customPermissions: m.customPermissions },
      ])
    );

    const data = workspaces.map((ws) => ({
      id: ws._id.toString(),
      name: ws.name,
      slug: ws.slug,
      logoUrl: ws.logoUrl ?? null,
      role: roleByWs.get(ws._id.toString())?.role ?? "member",
      customPermissions: roleByWs.get(ws._id.toString())?.customPermissions ?? {},
    }));

    return apiSuccess(data);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const user = await requireAuthenticatedUser(request);
    await connectToDatabase();

    const body: unknown = await request.json();
    const parsed = createWorkspaceSchema.parse(body);
    const slug = parsed.slug || slugifyWorkspaceName(parsed.name);

    const existing = await WorkspaceModel.findOne({ slug }).select("_id").lean();
    if (existing) {
      throw new AppError(
        "SLUG_ALREADY_TAKEN",
        `Workspace URL "${slug}" is already in use. Please choose another slug.`,
        409
      );
    }

    const workspace = await WorkspaceModel.create({
      name: parsed.name,
      slug,
      ownerId: user.id,
      defaultInviteRole: "member",
    });

    // Creator automatically receives the `owner` role inside this Workspace
    await MembershipModel.create({
      workspaceId: workspace._id,
      userId: user.id,
      role: "owner",
      customPermissions: {},
    });

    await ActivityLogModel.create({
      workspaceId: workspace._id,
      actorId: user.id,
      entityType: "workspace",
      entityId: workspace._id,
      action: "workspace.created",
      metadata: { name: workspace.name, slug: workspace.slug },
    });

    const dto = {
      id: workspace._id.toString(),
      name: workspace.name,
      slug: workspace.slug,
      role: "owner" as const,
    };

    return apiSuccess(
      {
        ...dto,
        workspace: dto,
      },
      201
    );
  } catch (error) {
    return handleApiError(error);
  }
}
