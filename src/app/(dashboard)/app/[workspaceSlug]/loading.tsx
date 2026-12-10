import { getTranslations } from "next-intl/server";
import { Loader2 } from "lucide-react";

export default async function WorkspaceLoading() {
  const tCommon = await getTranslations("common");

  return (
    <div className="space-y-6 animate-fade-up" aria-busy="true" aria-live="polite">
      {/* Header Skeleton + Branded Spinner */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="space-y-2.5">
          <div className="h-8 w-56 animate-pulse rounded-xl bg-amethyst-400/20" />
          <div className="h-4 w-80 animate-pulse rounded-lg bg-amethyst-400/10" />
        </div>
        <div className="inline-flex items-center gap-2 rounded-xl border border-amethyst-400/30 bg-amethyst-600/15 px-3.5 py-2 text-xs font-semibold text-amethyst-300">
          <Loader2 className="h-4 w-4 animate-spin text-amethyst-400" />
          <span>{tCommon("loading")}</span>
        </div>
      </div>

      {/* KPI Skeletons */}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[1, 2, 3, 4].map((item) => (
          <div
            key={item}
            className="glass-card flex h-[92px] items-center gap-4 animate-pulse p-5"
          >
            <div className="h-11 w-11 rounded-xl bg-amethyst-400/20" />
            <div className="flex-1 space-y-2">
              <div className="h-3 w-20 rounded bg-amethyst-400/15" />
              <div className="h-6 w-12 rounded bg-amethyst-400/25" />
            </div>
          </div>
        ))}
      </div>

      {/* Main Surface Skeletons */}
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="glass-card h-[300px] animate-pulse lg:col-span-7" />
        <div className="glass-card h-[300px] animate-pulse lg:col-span-5" />
      </div>
    </div>
  );
}
