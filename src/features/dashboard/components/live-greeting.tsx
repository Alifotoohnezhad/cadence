"use client";

import { useTranslations } from "next-intl";
import { useAppSelector } from "@/store/hooks";

interface LiveGreetingProps {
  initialName: string;
}

/**
 * Lightweight Client Island that subscribes to Redux `user.name`
 * so updating the user's profile name reflects immediately in the
 * Dashboard Overview header without a full page reload.
 */
export function LiveGreeting({ initialName }: LiveGreetingProps) {
  const tDash = useTranslations("dashboard");
  const liveName = useAppSelector((state) => (state.user.hydrated ? state.user.name : initialName));

  return (
    <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
      {tDash("greeting", { name: liveName || initialName })}
    </h1>
  );
}
