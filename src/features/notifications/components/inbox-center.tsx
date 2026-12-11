"use client";

import { useState } from "react";
import Link from "next/link";
import { useLocale, useTranslations } from "next-intl";
import { Bell, CheckCheck, Circle, ExternalLink } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { GlassCard } from "@/components/ui/glass-card";
import { useNotify } from "@/lib/notifications/use-notify";
import { useMarkNotificationsReadMutation } from "@/store/api/cadence.api";

export interface NotificationItemDTO {
  id: string;
  type: string;
  title: string;
  body: string;
  linkUrl: string | null;
  isRead: boolean;
  createdAt: string;
}

interface InboxCenterProps {
  workspaceId: string;
  initialNotifications: NotificationItemDTO[];
}

export function InboxCenter({ workspaceId, initialNotifications }: InboxCenterProps) {
  const locale = useLocale();
  const notify = useNotify();
  const t = useTranslations("inbox");
  const tCommon = useTranslations("common");
  const [markNotificationsRead] = useMarkNotificationsReadMutation();

  const [items, setItems] = useState<NotificationItemDTO[]>(initialNotifications);
  const [unreadOnly, setUnreadOnly] = useState(false);

  const visible = unreadOnly ? items.filter((n) => !n.isRead) : items;
  const unreadCount = items.filter((n) => !n.isRead).length;
  const dateLocale = locale === "fa" ? "fa-IR" : "en-US";

  async function markRead(id: string) {
    const previous = items;
    const nextUnread = Math.max(0, unreadCount - 1);
    setItems((prev) => prev.map((n) => (n.id === id ? { ...n, isRead: true } : n)));
    try {
      await markNotificationsRead({
        workspaceId,
        notificationId: id,
        nextUnreadCount: nextUnread,
      }).unwrap();
    } catch {
      setItems(previous);
    }
  }

  async function markAllRead() {
    const previous = items;
    setItems((prev) => prev.map((n) => ({ ...n, isRead: true })));
    try {
      await markNotificationsRead({
        workspaceId,
        markAll: true,
        nextUnreadCount: 0,
      }).unwrap();
      notify.success("notificationsAllRead");
    } catch (err) {
      setItems(previous);
      notify.apiError(err, "notificationsUpdateFailed");
    }
  }

  return (
    <div className="space-y-6 animate-fade-up">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2.5">
            <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
              {t("title")}
            </h1>
            <Badge variant="amethyst">{t("unreadBadge", { count: unreadCount })}</Badge>
          </div>
          <p className="mt-1 text-sm text-muted-foreground">{t("subtitle")}</p>
        </div>

        <div className="flex items-center gap-2.5">
          <Button
            variant={unreadOnly ? "primary" : "glass"}
            size="sm"
            onClick={() => setUnreadOnly((v) => !v)}
          >
            {unreadOnly ? t("showingUnread") : t("unreadOnly")}
          </Button>
          {unreadCount > 0 ? (
            <Button variant="glass" size="sm" onClick={markAllRead}>
              <CheckCheck className="h-4 w-4 text-amethyst-400" />
              <span>{t("markAllRead")}</span>
            </Button>
          ) : null}
        </div>
      </div>

      {visible.length === 0 ? (
        <GlassCard elevated className="flex flex-col items-center gap-3 py-16 text-center">
          <Bell className="h-10 w-10 text-amethyst-400/70" />
          <p className="text-base font-bold text-foreground">{t("emptyTitle")}</p>
          <p className="text-xs text-muted-foreground">{t("emptySub")}</p>
        </GlassCard>
      ) : (
        <GlassCard elevated className="divide-y divide-border/25 p-0">
          {visible.map((item) => (
            <div
              key={item.id}
              onClick={() => (!item.isRead ? markRead(item.id) : undefined)}
              className={`flex items-start justify-between gap-4 p-4 transition-colors sm:p-5 ${
                item.isRead ? "opacity-75" : "bg-amethyst-600/10"
              }`}
            >
              <div className="flex items-start gap-3">
                <Circle
                  className={`mt-1.5 h-2.5 w-2.5 shrink-0 ${
                    item.isRead
                      ? "text-muted-foreground/30"
                      : "fill-amethyst-400 text-amethyst-400"
                  }`}
                />
                <div className="space-y-1">
                  <p className="text-sm font-semibold text-foreground">{item.title}</p>
                  {item.body ? (
                    <p className="text-xs leading-relaxed text-muted-foreground">{item.body}</p>
                  ) : null}
                  <p className="text-[11px] text-muted-foreground/80">
                    {new Date(item.createdAt).toLocaleString(dateLocale)}
                  </p>
                </div>
              </div>

              {item.linkUrl ? (
                <Button variant="glass" size="sm" asChild>
                  <Link href={item.linkUrl}>
                    <span>{tCommon("open")}</span>
                    <ExternalLink className="h-3.5 w-3.5" />
                  </Link>
                </Button>
              ) : null}
            </div>
          ))}
        </GlassCard>
      )}
    </div>
  );
}
