"use client";

import dynamic from "next/dynamic";

const OverviewCharts = dynamic(
  () => import("@/features/analytics/components/overview-charts").then((m) => m.OverviewCharts),
  {
    ssr: false,
    loading: () => (
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-card h-[320px] animate-pulse lg:col-span-7" />
        <div className="glass-card h-[320px] animate-pulse lg:col-span-5" />
      </div>
    ),
  }
);

interface LazyOverviewChartsProps {
  trend: Array<{ day: string; created: number; completed: number }>;
  statusDistribution: Array<{ status: string; count: number }>;
}

export function LazyOverviewCharts(props: LazyOverviewChartsProps) {
  return <OverviewCharts {...props} />;
}
