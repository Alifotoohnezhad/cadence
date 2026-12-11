"use client";

import { useState } from "react";
import { signOut } from "next-auth/react";
import { useTranslations } from "next-intl";
import { Loader2, LogOut } from "lucide-react";
import { Button } from "@/components/ui/button";
import { cadenceApi } from "@/store/api/cadence.api";
import { useAppDispatch } from "@/store/hooks";
import { clearUser } from "@/store/slices/user.slice";
import { clearWorkspace } from "@/store/slices/workspace.slice";

export function SignOutButton() {
  const dispatch = useAppDispatch();
  const tCommon = useTranslations("common");
  const [loading, setLoading] = useState(false);

  async function handleSignOut() {
    setLoading(true);
    dispatch(clearUser());
    dispatch(clearWorkspace());
    dispatch(cadenceApi.util.resetApiState());
    await fetch("/api/auth/logout", { method: "POST", credentials: "include" }).catch(() => null);
    await signOut({ callbackUrl: "/login" });
  }

  return (
    <Button
      type="button"
      variant="glass"
      size="sm"
      className="h-9 px-3.5"
      disabled={loading}
      onClick={handleSignOut}
      aria-label={tCommon("signOut")}
    >
      {loading ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <LogOut className="h-3.5 w-3.5" />}
      <span className="hidden sm:inline">{tCommon("signOut")}</span>
    </Button>
  );
}
