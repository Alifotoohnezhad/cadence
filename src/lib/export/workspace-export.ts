import ExcelJS from "exceljs";
import { format as formatGregorian } from "date-fns";
import { format as formatJalali } from "date-fns-jalali";
import enMessages from "../../../messages/en.json";
import faMessages from "../../../messages/fa.json";
import type { LocaleCode, TaskPriority, TaskStatus, WorkspaceRole } from "@/types/domain";

export interface ExportTaskRow {
  id: string;
  title: string;
  description: string;
  projectName: string;
  status: TaskStatus;
  priority: TaskPriority;
  assignees: string[];
  createdAt: Date;
  dueDate?: Date | null;
  completedAt?: Date | null;
  subtasksDone: number;
  subtasksTotal: number;
}

export interface ExportMemberRow {
  name: string;
  email: string;
  role: WorkspaceRole;
  assignedTasks: number;
  completedTasks: number;
  inProgressTasks: number;
  joinedAt: Date;
}

export interface ExportProjectRow {
  name: string;
  status: string;
  priority: TaskPriority;
  requireManagerApproval: boolean;
  totalTasks: number;
  completedTasks: number;
  pendingApprovalTasks: number;
  dueDate?: Date | null;
}

export interface ExportAuditRow {
  createdAt: Date;
  actorName: string;
  actorEmail: string;
  actorRole: WorkspaceRole;
  entityType: string;
  action: string;
  details: string;
}

export interface WorkspaceExportDataset {
  workspaceName: string;
  workspaceSlug: string;
  exportedAt: Date;
  tasks: ExportTaskRow[];
  members: ExportMemberRow[];
  projects: ExportProjectRow[];
  auditLogs?: ExportAuditRow[];
}

function getDict(locale: LocaleCode) {
  return locale === "fa" ? faMessages : enMessages;
}

export function formatExportDate(date: Date | null | undefined, locale: LocaleCode): string {
  if (!date || Number.isNaN(date.getTime())) return "";
  return locale === "fa" ? formatJalali(date, "yyyy/MM/dd") : formatGregorian(date, "yyyy-MM-dd");
}

export function formatExportDateTime(date: Date | null | undefined, locale: LocaleCode): string {
  if (!date || Number.isNaN(date.getTime())) return "";
  return locale === "fa"
    ? formatJalali(date, "yyyy/MM/dd HH:mm")
    : formatGregorian(date, "yyyy-MM-dd HH:mm");
}

export function escapeCsvCell(value: string | number | null | undefined): string {
  const raw = value === null || value === undefined ? "" : String(value);
  const safe = raw.replace(/\r?\n/g, " ").replace(/"/g, '""');
  // Neutralize Excel formula injection (=, +, -, @) while keeping pure negative numbers valid
  const formulaProtected = /^[=+@]/.test(safe) || (/^-/.test(safe) && Number.isNaN(Number(safe)))
    ? `'${safe}`
    : safe;
  return `"${formulaProtected}"`;
}

const SHEET_LABELS: Record<
  LocaleCode,
  {
    tasksOverview: string;
    tasksByStatus: string;
    teamMembers: string;
    projectSummary: string;
    auditLogs: string;
    cols: {
      workspace: string;
      taskId: string;
      title: string;
      description: string;
      project: string;
      status: string;
      priority: string;
      assignees: string;
      subtasks: string;
      createdAt: string;
      dueDate: string;
      completedAt: string;
      count: string;
      share: string;
      memberName: string;
      email: string;
      role: string;
      assignedCount: string;
      completedCount: string;
      activeCount: string;
      completionRate: string;
      joinedAt: string;
      approvalGate: string;
      totalTasks: string;
      pendingApproval: string;
      yes: string;
      no: string;
      timestamp: string;
      actor: string;
      entity: string;
      action: string;
      details: string;
    };
  }
> = {
  en: {
    tasksOverview: "Tasks Overview",
    tasksByStatus: "Tasks by Status",
    teamMembers: "Team Members",
    projectSummary: "Project Summary",
    auditLogs: "Audit Logs",
    cols: {
      workspace: "Workspace",
      taskId: "Task ID",
      title: "Task Title",
      description: "Description",
      project: "Project",
      status: "Status",
      priority: "Priority",
      assignees: "Assignees",
      subtasks: "Subtasks",
      createdAt: "Created Date",
      dueDate: "Due Date",
      completedAt: "Completed Date",
      count: "Task Count",
      share: "Share (%)",
      memberName: "Member Name",
      email: "Email",
      role: "Role",
      assignedCount: "Assigned Tasks",
      completedCount: "Completed",
      activeCount: "In Progress",
      completionRate: "Completion Rate (%)",
      joinedAt: "Joined Date",
      approvalGate: "Manager Approval",
      totalTasks: "Total Tasks",
      pendingApproval: "Pending Approval",
      yes: "Enabled",
      no: "Disabled",
      timestamp: "Timestamp",
      actor: "Actor",
      entity: "Entity",
      action: "Action",
      details: "Details",
    },
  },
  fa: {
    tasksOverview: "نمای کلی تسک‌ها",
    tasksByStatus: "تسک‌ها بر اساس وضعیت",
    teamMembers: "اعضای تیم",
    projectSummary: "خلاصه پروژه‌ها",
    auditLogs: "گزارش فعالیت‌ها",
    cols: {
      workspace: "فضای کاری",
      taskId: "شناسه تسک",
      title: "عنوان تسک",
      description: "توضیحات",
      project: "پروژه",
      status: "وضعیت",
      priority: "اولویت",
      assignees: "مسئولان انجام",
      subtasks: "زیرتسک‌ها",
      createdAt: "تاریخ ایجاد",
      dueDate: "موعد تحویل",
      completedAt: "تاریخ تکمیل",
      count: "تعداد تسک",
      share: "سهم (درصد)",
      memberName: "نام عضو",
      email: "ایمیل",
      role: "نقش",
      assignedCount: "تسک‌های محول‌شده",
      completedCount: "تکمیل‌شده",
      activeCount: "در حال انجام",
      completionRate: "نرخ تکمیل (درصد)",
      joinedAt: "تاریخ عضویت",
      approvalGate: "تأیید نهایی مدیر",
      totalTasks: "کل تسک‌ها",
      pendingApproval: "در انتظار تأیید",
      yes: "فعال",
      no: "غیرفعال",
      timestamp: "زمان ثبت",
      actor: "کاربر",
      entity: "بخش",
      action: "عملیات",
      details: "جزئیات",
    },
  },
};

function styleWorksheet(sheet: ExcelJS.Worksheet, locale: LocaleCode, columnCount: number) {
  const isFa = locale === "fa";
  const fontName = isFa ? "Tahoma" : "Calibri";

  sheet.views = [
    {
      state: "frozen",
      ySplit: 1,
      rightToLeft: isFa,
    },
  ];

  sheet.autoFilter = {
    from: { row: 1, column: 1 },
    to: { row: Math.max(1, sheet.rowCount), column: columnCount },
  };

  // Header row styling (Royal Amethyst deep purple)
  const headerRow = sheet.getRow(1);
  headerRow.height = 28;
  headerRow.eachCell((cell) => {
    cell.font = { name: fontName, size: 11, bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF25134D" } };
    cell.alignment = {
      vertical: "middle",
      horizontal: isFa ? "right" : "left",
      wrapText: true,
    };
    cell.border = {
      top: { style: "thin", color: { argb: "FF6A2FC8" } },
      bottom: { style: "medium", color: { argb: "FF6A2FC8" } },
      left: { style: "thin", color: { argb: "FF3B2173" } },
      right: { style: "thin", color: { argb: "FF3B2173" } },
    };
  });

  // Data rows styling with subtle alternating stripes & crisp alignment
  for (let r = 2; r <= sheet.rowCount; r++) {
    const row = sheet.getRow(r);
    row.height = 22;
    const isEven = r % 2 === 0;
    row.eachCell({ includeEmpty: true }, (cell) => {
      cell.font = { name: fontName, size: 10, color: { argb: "FF1E1B4B" } };
      cell.fill = {
        type: "pattern",
        pattern: "solid",
        fgColor: { argb: isEven ? "FFF6F3FF" : "FFFFFFFF" },
      };
      cell.alignment = {
        vertical: "middle",
        horizontal: typeof cell.value === "number" ? "center" : isFa ? "right" : "left",
        wrapText: true,
      };
      cell.border = {
        bottom: { style: "thin", color: { argb: "FFE5E0FA" } },
        left: { style: "thin", color: { argb: "FFEDE9FE" } },
        right: { style: "thin", color: { argb: "FFEDE9FE" } },
      };
    });
  }

  // Auto-size columns within readable bounds
  sheet.columns.forEach((col) => {
    let maxLen = 12;
    col.eachCell?.({ includeEmpty: true }, (cell) => {
      const val = cell.value === null || cell.value === undefined ? "" : String(cell.value);
      maxLen = Math.max(maxLen, Math.min(48, val.length + 4));
    });
    col.width = Math.min(48, Math.max(14, maxLen));
  });
}

/**
 * Generates a professionally styled, multi-worksheet Excel (.xlsx) workbook
 * fully localized in Persian (RTL + Jalali dates) or English (LTR + Gregorian dates).
 */
export async function buildWorkspaceXlsxBuffer(
  dataset: WorkspaceExportDataset,
  locale: LocaleCode
): Promise<Buffer> {
  const dict = getDict(locale);
  const labels = SHEET_LABELS[locale];
  const c = labels.cols;

  const workbook = new ExcelJS.Workbook();
  workbook.creator = "Cadence SaaS";
  workbook.created = dataset.exportedAt;
  workbook.modified = dataset.exportedAt;

  // Sheet 1: Tasks Overview
  const tasksSheet = workbook.addWorksheet(labels.tasksOverview);
  tasksSheet.addRow([
    c.workspace,
    c.project,
    c.title,
    c.description,
    c.status,
    c.priority,
    c.assignees,
    c.subtasks,
    c.createdAt,
    c.dueDate,
    c.completedAt,
  ]);
  for (const t of dataset.tasks) {
    tasksSheet.addRow([
      dataset.workspaceName,
      t.projectName,
      t.title,
      t.description,
      dict.statuses[t.status] ?? t.status,
      dict.priorities[t.priority] ?? t.priority,
      t.assignees.join(locale === "fa" ? "، " : ", "),
      t.subtasksTotal > 0 ? `${t.subtasksDone}/${t.subtasksTotal}` : "0/0",
      formatExportDate(t.createdAt, locale),
      formatExportDate(t.dueDate, locale),
      formatExportDate(t.completedAt, locale),
    ]);
  }
  styleWorksheet(tasksSheet, locale, 11);

  // Sheet 2: Tasks by Status (included whenever tasks exist)
  if (dataset.tasks.length > 0) {
    const statusSheet = workbook.addWorksheet(labels.tasksByStatus);
    statusSheet.addRow([c.status, c.count, c.share]);
    const counts: Record<TaskStatus, number> = {
      backlog: 0,
      todo: 0,
      in_progress: 0,
      pending_approval: 0,
      done: 0,
    };
    for (const t of dataset.tasks) {
      counts[t.status] = (counts[t.status] ?? 0) + 1;
    }
    for (const [statusKey, count] of Object.entries(counts) as Array<[TaskStatus, number]>) {
      const pct = Math.round((count / dataset.tasks.length) * 100);
      statusSheet.addRow([dict.statuses[statusKey] ?? statusKey, count, pct]);
    }
    styleWorksheet(statusSheet, locale, 3);
  }

  // Sheet 3: Team Members (included when members exist)
  if (dataset.members.length > 0) {
    const membersSheet = workbook.addWorksheet(labels.teamMembers);
    membersSheet.addRow([
      c.memberName,
      c.email,
      c.role,
      c.assignedCount,
      c.completedCount,
      c.activeCount,
      c.completionRate,
      c.joinedAt,
    ]);
    for (const m of dataset.members) {
      const rate = m.assignedTasks > 0 ? Math.round((m.completedTasks / m.assignedTasks) * 100) : 0;
      membersSheet.addRow([
        m.name,
        m.email,
        dict.roles[m.role] ?? m.role,
        m.assignedTasks,
        m.completedTasks,
        m.inProgressTasks,
        rate,
        formatExportDate(m.joinedAt, locale),
      ]);
    }
    styleWorksheet(membersSheet, locale, 8);
  }

  // Sheet 4: Project Summary (included when projects exist)
  if (dataset.projects.length > 0) {
    const projectsSheet = workbook.addWorksheet(labels.projectSummary);
    projectsSheet.addRow([
      c.project,
      c.status,
      c.priority,
      c.approvalGate,
      c.totalTasks,
      c.completedCount,
      c.pendingApproval,
      c.completionRate,
      c.dueDate,
    ]);
    for (const p of dataset.projects) {
      const rate = p.totalTasks > 0 ? Math.round((p.completedTasks / p.totalTasks) * 100) : 0;
      const statusLabel =
        (dict.statuses as Record<string, string>)[p.status] ?? p.status;
      projectsSheet.addRow([
        p.name,
        statusLabel,
        dict.priorities[p.priority] ?? p.priority,
        p.requireManagerApproval ? c.yes : c.no,
        p.totalTasks,
        p.completedTasks,
        p.pendingApprovalTasks,
        rate,
        formatExportDate(p.dueDate, locale),
      ]);
    }
    styleWorksheet(projectsSheet, locale, 9);
  }

  // Optional Sheet 5: Owner Audit Logs (only when authorized & included)
  if (dataset.auditLogs && dataset.auditLogs.length > 0) {
    const auditSheet = workbook.addWorksheet(labels.auditLogs);
    auditSheet.addRow([c.timestamp, c.actor, c.email, c.role, c.entity, c.action, c.details]);
    for (const log of dataset.auditLogs) {
      auditSheet.addRow([
        formatExportDateTime(log.createdAt, locale),
        log.actorName,
        log.actorEmail,
        dict.roles[log.actorRole] ?? log.actorRole,
        log.entityType,
        log.action,
        log.details,
      ]);
    }
    styleWorksheet(auditSheet, locale, 7);
  }

  const arrayBuffer = await workbook.xlsx.writeBuffer();
  return Buffer.from(arrayBuffer);
}

/**
 * Generates an Excel-compatible UTF-8 BOM CSV string with localized headers/labels
 * so Persian characters never appear garbled when opened in Microsoft Excel.
 */
export function buildTasksCsv(dataset: WorkspaceExportDataset, locale: LocaleCode): string {
  const dict = getDict(locale);
  const c = SHEET_LABELS[locale].cols;

  const headers = [
    c.workspace,
    c.project,
    c.title,
    c.description,
    c.status,
    c.priority,
    c.assignees,
    c.subtasks,
    c.createdAt,
    c.dueDate,
    c.completedAt,
  ];

  const rows = dataset.tasks.map((t) => [
    escapeCsvCell(dataset.workspaceName),
    escapeCsvCell(t.projectName),
    escapeCsvCell(t.title),
    escapeCsvCell(t.description),
    escapeCsvCell(dict.statuses[t.status] ?? t.status),
    escapeCsvCell(dict.priorities[t.priority] ?? t.priority),
    escapeCsvCell(t.assignees.join(locale === "fa" ? "، " : ", ")),
    escapeCsvCell(t.subtasksTotal > 0 ? `${t.subtasksDone}/${t.subtasksTotal}` : "0/0"),
    escapeCsvCell(formatExportDate(t.createdAt, locale)),
    escapeCsvCell(formatExportDate(t.dueDate, locale)),
    escapeCsvCell(formatExportDate(t.completedAt, locale)),
  ]);

  // UTF-8 BOM (`\uFEFF`) guarantees clean Persian rendering in Excel
  return "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
}

export function buildAuditLogsCsv(logs: ExportAuditRow[], locale: LocaleCode): string {
  const dict = getDict(locale);
  const c = SHEET_LABELS[locale].cols;
  const headers = [c.timestamp, c.actor, c.email, c.role, c.entity, c.action, c.details];
  const rows = logs.map((row) => [
    escapeCsvCell(formatExportDateTime(row.createdAt, locale)),
    escapeCsvCell(row.actorName),
    escapeCsvCell(row.actorEmail),
    escapeCsvCell(dict.roles[row.actorRole] ?? row.actorRole),
    escapeCsvCell(row.entityType),
    escapeCsvCell(row.action),
    escapeCsvCell(row.details),
  ]);
  return "\uFEFF" + [headers.map(escapeCsvCell).join(","), ...rows.map((r) => r.join(","))].join("\r\n");
}
