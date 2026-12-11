"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { signIn } from "next-auth/react";
import { ArrowRight, Loader2, Sparkles } from "lucide-react";
import { Button, type ButtonProps } from "@/components/ui/button";
import { useNotify } from "@/lib/notifications/use-notify";
import { cn } from "@/lib/utils";

interface DemoLoginButtonProps {
  label: string;
  variant?: ButtonProps["variant"];
  size?: ButtonProps["size"];
  showArrow?: boolean;
  className?: string;
}

export function DemoLoginButton({
  label,
  variant = "primary",
  size = "lg",
  showArrow = true,
  className,
}: DemoLoginButtonProps) {
  const router = useRouter();
  const notify = useNotify();
  const [isLoading, setIsLoading] = useState(false);

  const handleDemoLogin = async () => {
    try {
      setIsLoading(true);
      const result = await signIn("demo", {
        redirect: false,
        callbackUrl: "/app/design-team",
      });

      if (result?.error) {
        notify.error("demoLoginFailed");
        return;
      }

      await fetch("/api/auth/token/issue", { method: "POST", credentials: "include" }).catch(
        () => null
      );
      notify.success("demoLoginSuccess");
      router.push("/app/design-team");
      router.refresh();
    } catch {
      notify.error("demoLoginFailed");
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={isLoading}
      onClick={handleDemoLogin}
      className={cn(
        "group transition-all duration-200 hover:-translate-y-0.5 active:scale-[0.98]",
        className
      )}
    >
      {isLoading ? (
        <Loader2 className="h-4 w-4 animate-spin" />
      ) : (
        <Sparkles className="h-4 w-4" />
      )}
      <span>{label}</span>
      {showArrow && !isLoading && (
        <ArrowRight className="h-4 w-4 transition-transform duration-200 group-hover:translate-x-0.5 rtl:rotate-180 rtl:group-hover:-translate-x-0.5" />
      )}
    </Button>
  );
}
