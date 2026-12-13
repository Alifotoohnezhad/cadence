import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { getCachedSession, requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { canViewTaskItem } from "@/lib/permissions/rbac";
import { TaskModel } from "@/models/Task.model";
import { BilingualCalendar } from "@/features/calendar/components/bilingual-calendar";

import { buildPrivateMetadata } from "@/lib/seo/metadata";

export async function generateMetadata(): Promise<Metadata> {
  return buildPrivateMetadata("calendar");
}

interface CalendarPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function CalendarPage({ params }: CalendarPageProps) {
  const session = await getCachedSession();
  if (!session?.user?.id) redirect("/login");
  const currentUserId = session.user.id;

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();

  const rawTasks = await TaskModel.find({
    workspaceId: access.workspaceId,
    dueDate: { $ne: null },
    deletedAt: null,
  })
    .select("_id projectId title status priority dueDate assigneeIds reporterId submittedById")
    .lean();

  const tasks = rawTasks.filter((t) =>
    canViewTaskItem(
      access,
      {
        status: t.status,
        assigneeIds: t.assigneeIds.map((id) => id.toString()),
        reporterId: t.reporterId?.toString() ?? null,
        submittedById: t.submittedById?.toString() ?? null,
      },
      currentUserId
    )
  );

  return (
    <BilingualCalendar
      workspaceSlug={access.workspaceSlug}
      events={tasks
        .filter((t) => Boolean(t.dueDate))
        .map((t) => ({
          id: t._id.toString(),
          projectId: t.projectId.toString(),
          title: t.title,
          status: t.status,
          priority: t.priority,
          dueDate: t.dueDate!.toISOString(),
        }))}
    />
  );
}
