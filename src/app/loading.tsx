import { Loader2 } from "lucide-react";

export default function GlobalLoading() {
  return (
    <div className="flex min-h-[65vh] flex-col items-center justify-center gap-3">
      <div className="relative flex h-12 w-12 items-center justify-center rounded-2xl border border-amethyst-400/40 bg-amethyst-600/20 shadow-amethyst-glow">
        <Loader2 className="h-6 w-6 animate-spin text-amethyst-400" />
      </div>
    </div>
  );
}
