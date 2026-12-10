import fs from "node:fs";
import path from "node:path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";

function loadEnvLocal() {
  const envPath = path.resolve(process.cwd(), ".env.local");
  if (!fs.existsSync(envPath)) return;
  const content = fs.readFileSync(envPath, "utf8");
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith("#")) continue;
    const eqIndex = line.indexOf("=");
    if (eqIndex === -1) continue;
    const key = line.slice(0, eqIndex).trim();
    const val = line
      .slice(eqIndex + 1)
      .trim()
      .replace(/^["']|["']$/g, "");
    if (!process.env[key]) {
      process.env[key] = val;
    }
  }
}

loadEnvLocal();

const MONGODB_URI = process.env.MONGODB_URI || "mongodb://127.0.0.1:27017/cadence";

async function seed() {
  console.log(`[Cadence Seed] Connecting to ${MONGODB_URI} ...`);
  await mongoose.connect(MONGODB_URI, { bufferCommands: false });

  const db = mongoose.connection.db;
  if (!db) {
    throw new Error("Database connection handle is unavailable.");
  }

  const users = db.collection("users");
  const workspaces = db.collection("workspaces");
  const memberships = db.collection("memberships");
  const projects = db.collection("projects");
  const tasks = db.collection("tasks");
  const notifications = db.collection("notifications");
  const activityLogs = db.collection("activitylogs");

  const now = new Date();
  const demoOwnerEmail = "alex@cadence.app";

  let owner = await users.findOne({ email: demoOwnerEmail });
  if (!owner) {
    const passwordHash = await bcrypt.hash("DemoPass123!", 12);
    const res = await users.insertOne({
      name: "Alex Morgan",
      email: demoOwnerEmail,
      passwordHash,
      emailVerified: now,
      preferredLocale: "en",
      preferredTheme: "dark",
      createdAt: now,
      updatedAt: now,
    });
    owner = { _id: res.insertedId, name: "Alex Morgan", email: demoOwnerEmail };
    console.log("[Cadence Seed] Created Demo Owner: alex@cadence.app / DemoPass123!");
  } else {
    console.log("[Cadence Seed] Demo Owner already exists: alex@cadence.app");
  }

  let workspace = await workspaces.findOne({ slug: "design-team", deletedAt: null });
  if (!workspace) {
    const wsRes = await workspaces.insertOne({
      name: "Design Team",
      slug: "design-team",
      ownerId: owner._id,
      defaultInviteRole: "member",
      publicStatusEnabled: true,
      deletedAt: null,
      createdAt: now,
      updatedAt: now,
    });
    workspace = { _id: wsRes.insertedId, name: "Design Team", slug: "design-team" };

    const teammates = [
      { name: "Sarah Wilson", email: "sarah@cadence.app", role: "admin", customPermissions: {} },
      { name: "David Lee", email: "david@cadence.app", role: "manager", customPermissions: {} },
      {
        name: "Amir Rezaei",
        email: "amir@cadence.app",
        role: "member",
        customPermissions: { canCreateAndAssignTasks: true },
      },
    ];

    const teammateIds = [];
    for (const tm of teammates) {
      let existingUser = await users.findOne({ email: tm.email });
      if (!existingUser) {
        const uRes = await users.insertOne({
          name: tm.name,
          email: tm.email,
          emailVerified: now,
          preferredLocale: "en",
          preferredTheme: "dark",
          createdAt: now,
          updatedAt: now,
        });
        existingUser = { _id: uRes.insertedId };
      }
      teammateIds.push({ id: existingUser._id, ...tm });
    }

    await memberships.updateOne(
      { workspaceId: workspace._id, userId: owner._id },
      {
        $setOnInsert: {
          workspaceId: workspace._id,
          userId: owner._id,
          role: "owner",
          customPermissions: {},
          joinedAt: now,
          createdAt: now,
          updatedAt: now,
        },
      },
      { upsert: true }
    );

    for (const tm of teammateIds) {
      await memberships.updateOne(
        { workspaceId: workspace._id, userId: tm.id },
        {
          $setOnInsert: {
            workspaceId: workspace._id,
            userId: tm.id,
            role: tm.role,
            customPermissions: tm.customPermissions,
            invitedById: owner._id,
            joinedAt: now,
            createdAt: now,
            updatedAt: now,
          },
        },
        { upsert: true }
      );
    }

    const sarahId = teammateIds[0].id;
    const davidId = teammateIds[1].id;
    const amirId = teammateIds[2].id;
    const allMemberIds = [owner._id, sarahId, davidId, amirId];

    const projInsert = await projects.insertMany([
      {
        workspaceId: workspace._id,
        name: "Web Redesign 2.0",
        description:
          "Royal Amethyst glassmorphism design system, Drag & Drop Kanban, and Manager Approval workflow.",
        ownerId: owner._id,
        memberIds: allMemberIds,
        status: "active",
        priority: "high",
        requireManagerApproval: true,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 12),
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        name: "Multi-Tenant API Core",
        description: "Tenant isolation guards, compound MongoDB indexes, and RBAC audit trails.",
        ownerId: davidId,
        memberIds: allMemberIds,
        status: "active",
        priority: "urgent",
        requireManagerApproval: true,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 6),
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        name: "Persian RTL & Jalali Calendar",
        description: "Full right-to-left layout mirroring, Vazirmatn typography, and Shamsi dates.",
        ownerId: amirId,
        memberIds: allMemberIds,
        status: "planning",
        priority: "medium",
        requireManagerApproval: true,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 24),
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    const pWebId = projInsert.insertedIds[0];
    const pApiId = projInsert.insertedIds[1];
    const pRtlId = projInsert.insertedIds[2];

    await tasks.insertMany([
      {
        workspaceId: workspace._id,
        projectId: pWebId,
        title: "Build Analytics Dashboard Charts",
        description: "Spline task completion curve and team workload bars with real aggregations.",
        status: "pending_approval",
        priority: "urgent",
        assigneeIds: [amirId],
        reporterId: owner._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 3),
        labels: ["Frontend", "Analytics"],
        subtasks: [
          { title: "Configure TanStack Query analytics hook", completed: true },
          { title: "Build Recharts area chart", completed: true },
          { title: "Verify Dark & Light glass contrast", completed: true },
        ],
        submittedForApprovalAt: new Date(Date.now() - 1000 * 60 * 15),
        submittedById: amirId,
        position: 0,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        projectId: pWebId,
        title: "Fix Light Mode Secondary Glass Contrast",
        description: "Adjust border and text contrast on light lavender cards for WCAG 2.2 AA.",
        status: "in_progress",
        priority: "high",
        assigneeIds: [sarahId],
        reporterId: davidId,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 2),
        labels: ["UI/UX", "Accessibility"],
        subtasks: [],
        changeRequestedAt: new Date(Date.now() - 1000 * 60 * 45),
        changeRequestedById: davidId,
        changeRequestReason: "Increase contrast ratio of secondary glass button text in Light Mode.",
        position: 0,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        projectId: pApiId,
        title: "Implement Tenant Isolation Middleware",
        description: "Ensure every API handler verifies workspace membership before returning data.",
        status: "pending_approval",
        priority: "urgent",
        assigneeIds: [davidId],
        reporterId: owner._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 1),
        labels: ["Backend", "Security"],
        subtasks: [],
        submittedForApprovalAt: new Date(Date.now() - 1000 * 60 * 60),
        submittedById: davidId,
        position: 1,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        projectId: pWebId,
        title: "Setup Google & GitHub OAuth Sign-In",
        description: "Configure Auth.js v5 with Google, GitHub, and bcrypt credentials.",
        status: "done",
        priority: "high",
        assigneeIds: [owner._id],
        reporterId: owner._id,
        labels: ["Auth"],
        subtasks: [],
        approvedAt: new Date(Date.now() - 1000 * 60 * 60 * 20),
        approvedById: owner._id,
        position: 0,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        projectId: pRtlId,
        title: "Verify Jalali Calendar Saturday Week Start",
        description: "Ensure calendar columns render right-to-left from شنبه to جمعه.",
        status: "todo",
        priority: "medium",
        assigneeIds: [amirId],
        reporterId: owner._id,
        dueDate: new Date(Date.now() + 1000 * 60 * 60 * 24 * 8),
        labels: ["i18n", "RTL"],
        subtasks: [],
        position: 0,
        deletedAt: null,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await notifications.insertMany([
      {
        workspaceId: workspace._id,
        recipientId: owner._id,
        actorId: amirId,
        type: "task_submitted_for_approval",
        title: 'Amir Rezaei submitted "Build Analytics Dashboard Charts" for your approval',
        body: "All 3 subtasks are completed and awaiting manager sign-off.",
        linkUrl: "/app/design-team/approvals",
        isRead: false,
        createdAt: now,
        updatedAt: now,
      },
      {
        workspaceId: workspace._id,
        recipientId: owner._id,
        actorId: davidId,
        type: "task_submitted_for_approval",
        title: 'David Lee submitted "Implement Tenant Isolation Middleware" for review',
        linkUrl: "/app/design-team/approvals",
        isRead: false,
        createdAt: now,
        updatedAt: now,
      },
    ]);

    await activityLogs.insertMany([
      {
        workspaceId: workspace._id,
        actorId: owner._id,
        entityType: "workspace",
        entityId: workspace._id,
        action: "workspace.created",
        metadata: { name: workspace.name },
        createdAt: now,
      },
      {
        workspaceId: workspace._id,
        actorId: amirId,
        entityType: "task",
        entityId: pWebId,
        action: "task.submitted_for_approval",
        metadata: { title: "Build Analytics Dashboard Charts" },
        createdAt: now,
      },
    ]);

    console.log("[Cadence Seed] Seeded workspace 'design-team' with 4 users, 3 projects & 5 tasks.");
  } else {
    console.log("[Cadence Seed] Demo Workspace 'design-team' already exists — skipped.");
  }

  console.log("\n[Cadence Seed] Done! Open MongoDB Compass -> database 'cadence'");
  console.log("  Demo Login: alex@cadence.app / DemoPass123!\n");
  await mongoose.disconnect();
}

seed().catch((error) => {
  console.error("[Cadence Seed] Failed:", error.message);
  process.exit(1);
});
