import ExcelJS from "exceljs";
import { describe, expect, it } from "vitest";
import {
  buildTasksCsv,
  buildWorkspaceXlsxBuffer,
  escapeCsvCell,
  type WorkspaceExportDataset,
} from "@/lib/export/workspace-export";

const sampleDataset: WorkspaceExportDataset = {
  workspaceName: "Design Team",
  workspaceSlug: "design-team",
  exportedAt: new Date("2026-12-12T10:00:00.000Z"),
  tasks: [
    {
      id: "t1",
      title: "طراحی صفحه ورود",
      description: "تکمیل فرم ورود با پشتیبانی فارسی، ویرگول و \"نقل‌قول\"",
      projectName: "Web Redesign 2.0",
      status: "in_progress",
      priority: "urgent",
      assignees: ["Ali", "Sara"],
      createdAt: new Date("2026-12-01T09:00:00.000Z"),
      dueDate: new Date("2026-12-20T09:00:00.000Z"),
      completedAt: null,
      subtasksDone: 2,
      subtasksTotal: 3,
    },
    {
      id: "t2",
      title: "Setup RBAC API",
      description: "Verify server-side workspace checks",
      projectName: "API Core",
      status: "done",
      priority: "high",
      assignees: ["David"],
      createdAt: new Date("2026-11-28T09:00:00.000Z"),
      dueDate: new Date("2026-12-05T09:00:00.000Z"),
      completedAt: new Date("2026-12-04T12:00:00.000Z"),
      subtasksDone: 4,
      subtasksTotal: 4,
    },
  ],
  members: [
    {
      name: "Ali",
      email: "ali@cadence.app",
      role: "owner",
      assignedTasks: 1,
      completedTasks: 0,
      inProgressTasks: 1,
      joinedAt: new Date("2026-10-01T00:00:00.000Z"),
    },
  ],
  projects: [
    {
      name: "Web Redesign 2.0",
      status: "active",
      priority: "high",
      requireManagerApproval: true,
      totalTasks: 1,
      completedTasks: 0,
      pendingApprovalTasks: 0,
      dueDate: new Date("2026-12-30T00:00:00.000Z"),
    },
  ],
};

describe("Language-Aware XLSX & CSV Workspace Export System", () => {
  it("generates a valid multi-sheet English XLSX workbook with frozen headers and LTR view", async () => {
    const buffer = await buildWorkspaceXlsxBuffer(sampleDataset, "en");
    expect(buffer.byteLength).toBeGreaterThan(2000);

    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    const names = wb.worksheets.map((ws) => ws.name);
    expect(names).toEqual([
      "Tasks Overview",
      "Tasks by Status",
      "Team Members",
      "Project Summary",
    ]);

    const tasksSheet = wb.getWorksheet("Tasks Overview")!;
    expect(tasksSheet.views[0]?.rightToLeft).toBe(false);
    expect(tasksSheet.getRow(1).getCell(3).value).toBe("Task Title");
    // Preserves original user-entered Persian title without machine-translating it
    expect(tasksSheet.getRow(2).getCell(3).value).toBe("طراحی صفحه ورود");
    // Translates status & priority labels to English
    expect(tasksSheet.getRow(2).getCell(5).value).toBe("In Progress");
    expect(tasksSheet.getRow(2).getCell(6).value).toBe("Urgent");
  });

  it("generates a valid Persian RTL XLSX workbook with Persian sheet names, labels, and Jalali dates", async () => {
    const buffer = await buildWorkspaceXlsxBuffer(sampleDataset, "fa");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    const names = wb.worksheets.map((ws) => ws.name);
    expect(names).toEqual([
      "نمای کلی تسک‌ها",
      "تسک‌ها بر اساس وضعیت",
      "اعضای تیم",
      "خلاصه پروژه‌ها",
    ]);

    const tasksSheet = wb.getWorksheet("نمای کلی تسک‌ها")!;
    expect(tasksSheet.views[0]?.rightToLeft).toBe(true);
    expect(tasksSheet.getRow(1).getCell(3).value).toBe("عنوان تسک");
    // Preserves original user-entered English title
    expect(tasksSheet.getRow(3).getCell(3).value).toBe("Setup RBAC API");
    // Translates status & priority labels to Persian
    expect(tasksSheet.getRow(2).getCell(5).value).toBe("در حال انجام");
    expect(tasksSheet.getRow(2).getCell(6).value).toBe("فوری");
    // Uses Jalali (1405/...) formatted date in Persian export
    const jalaliCreated = String(tasksSheet.getRow(2).getCell(9).value);
    expect(jalaliCreated).toMatch(/^140\d\/\d{2}\/\d{2}$/);
  });

  it("handles empty datasets cleanly without creating fake rows or empty optional sheets", async () => {
    const empty: WorkspaceExportDataset = {
      workspaceName: "Empty WS",
      workspaceSlug: "empty-ws",
      exportedAt: new Date(),
      tasks: [],
      members: [],
      projects: [],
    };
    const buffer = await buildWorkspaceXlsxBuffer(empty, "en");
    const wb = new ExcelJS.Workbook();
    await wb.xlsx.load(buffer as unknown as ArrayBuffer);

    expect(wb.worksheets.map((ws) => ws.name)).toEqual(["Tasks Overview"]);
    expect(wb.getWorksheet("Tasks Overview")!.rowCount).toBe(1);
  });

  it("generates UTF-8 BOM localized CSV with proper escaping and formula-injection protection", () => {
    const faCsv = buildTasksCsv(sampleDataset, "fa");
    expect(faCsv.startsWith("\uFEFF")).toBe(true);
    expect(faCsv).toContain("عنوان تسک");
    expect(faCsv).toContain("در حال انجام");
    expect(faCsv).toContain('""نقل‌قول""');

    expect(escapeCsvCell("=SUM(A1:A5)")).toBe(`"'=SUM(A1:A5)"`);
    expect(escapeCsvCell("+cmd|' /C calc'!A0")).toBe(`"'+cmd|' /C calc'!A0"`);
    expect(escapeCsvCell("@HYPERLINK")).toBe(`"'@HYPERLINK"`);
  });
});
