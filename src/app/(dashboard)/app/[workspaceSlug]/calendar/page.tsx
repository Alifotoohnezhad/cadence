import type { Metadata } from "next";
import { redirect } from "next/navigation";
import { auth } from "@/lib/auth/config";
import { requireWorkspaceAccess } from "@/lib/auth/session";
import { connectToDatabase } from "@/lib/db/connect";
import { TaskModel } from "@/models";
import { BilingualCalendar } from "@/features/calendar/components/bilingual-calendar";

export const metadata: Metadata = {
  title: "Calendar",
  robots: { index: false, follow: false },
};

interface CalendarPageProps {
  params: Promise<{ workspaceSlug: string }>;
}

export default async function CalendarPage({ params }: CalendarPageProps) {
  const session = await auth();
  if (!session?.user?.id) redirect("/login");

  const { workspaceSlug } = await params;
  const access = await requireWorkspaceAccess(workspaceSlug, session.user.id);

  await connectToDatabase();

  const tasks = await TaskModel.find({
    workspaceId: access.workspaceId,
    dueDate: { $ne: null },
    deletedAt: null,
  })
    .select("_id projectId title status priority dueDate")
    .lean();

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
