"use client";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { GlassCard } from "@/components/ui/glass-card";

interface OverviewChartsProps {
  trend: Array<{ day: string; created: number; completed: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
}

const STATUS_LABELS: Record<string, string> = {
  backlog: "Backlog",
  todo: "Todo",
  in_progress: "In Progress",
  pending_approval: "Approval",
  done: "Done",
};

export function OverviewCharts({ trend, statusDistribution }: OverviewChartsProps) {
  const formattedStatus = statusDistribution.map((item) => ({
    name: STATUS_LABELS[item.status] ?? item.status,
    count: item.count,
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <GlassCard elevated className="space-y-4 lg:col-span-7">
        <div>
          <h2 className="text-base font-bold text-foreground">Sprint Velocity & Completion Trend</h2>
          <p className="text-xs text-muted-foreground">
            Cumulative tasks created vs approved completions (last 7 days)
          </p>
        </div>
        <div className="h-[250px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={trend} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <defs>
                <linearGradient id="cadenceCreatedGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="rgb(var(--palette-400))" stopOpacity={0.45} />
                  <stop offset="95%" stopColor="rgb(var(--palette-400))" stopOpacity={0.02} />
                </linearGradient>
                <linearGradient id="cadenceDoneGrad" x1="0" y1="0" x2="0" y2="1">
                  <stop offset="5%" stopColor="#22C55E" stopOpacity={0.4} />
                  <stop offset="95%" stopColor="#22C55E" stopOpacity={0.02} />
                </linearGradient>
              </defs>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--palette-400) / 0.16)" />
              <XAxis dataKey="day" stroke="rgb(var(--color-text-secondary))" fontSize={11} />
              <YAxis allowDecimals={false} stroke="rgb(var(--color-text-secondary))" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(var(--palette-900))",
                  borderColor: "rgb(var(--palette-400) / 0.4)",
                  borderRadius: "10px",
                  color: "rgb(var(--palette-50))",
                  fontSize: "12px",
                }}
              />
              <Area
                type="monotone"
                dataKey="created"
                name="Total Tasks"
                stroke="rgb(var(--palette-400))"
                strokeWidth={2}
                fill="url(#cadenceCreatedGrad)"
              />
              <Area
                type="monotone"
                dataKey="completed"
                name="Approved Done"
                stroke="#22C55E"
                strokeWidth={2}
                fill="url(#cadenceDoneGrad)"
              />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>

      <GlassCard elevated className="space-y-4 lg:col-span-5">
        <div>
          <h2 className="text-base font-bold text-foreground">Task Status Distribution</h2>
          <p className="text-xs text-muted-foreground">Live task breakdown across workflow stages</p>
        </div>
        <div className="h-[250px] w-full" dir="ltr">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart data={formattedStatus} margin={{ top: 8, right: 12, left: -16, bottom: 0 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="rgb(var(--palette-400) / 0.16)" />
              <XAxis dataKey="name" stroke="rgb(var(--color-text-secondary))" fontSize={11} />
              <YAxis allowDecimals={false} stroke="rgb(var(--color-text-secondary))" fontSize={11} />
              <Tooltip
                contentStyle={{
                  backgroundColor: "rgb(var(--palette-900))",
                  borderColor: "rgb(var(--palette-400) / 0.4)",
                  borderRadius: "10px",
                  color: "rgb(var(--palette-50))",
                  fontSize: "12px",
                }}
              />
              <Bar dataKey="count" name="Tasks" fill="rgb(var(--palette-500))" radius={[8, 8, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </GlassCard>
    </div>
  );
}
