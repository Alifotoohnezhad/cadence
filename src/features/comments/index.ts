/**
 * Feature Module: Team Collaboration, Comments & Notifications
 * Owns threaded task comments, @mentions, Socket.IO real-time inbox notifications,
 * analytics aggregations, Team Workload capacity, and immutable Audit Logs.
 */
export const COLLABORATION_MODULES = [
  "comments",
  "notifications",
  "analytics",
  "audit-logs",
] as const;
