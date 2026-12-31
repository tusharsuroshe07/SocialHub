"use client";

import Link from "next/link";
import { Bell, Search } from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useUnreadNotifications } from "@/components/layout/UnreadNotificationsProvider";
import { BrandLogo } from "@/components/shared/BrandLogo";

export function MobileHeader() {
  const { unreadCount } = useUnreadNotifications();
  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  return (
    <header className="sticky top-0 z-30 flex h-14 items-center justify-between border-b border-border bg-background/95 px-4 backdrop-blur md:hidden">
      <Link href="/" className="text-foreground" aria-label="Social Hub home">
        <BrandLogo variant="compact" />
      </Link>

      <div className="flex items-center gap-1">
        <Link
          href="/notifications"
          aria-label="Notifications"
          className="relative inline-flex size-9 items-center justify-center rounded-lg hover:bg-muted"
        >
          <Bell className="size-5" />
          {unreadCount > 0 ? (
            <span
              aria-label={`${unreadCount} unread notifications`}
              className="absolute right-0.5 top-0.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white"
            >
              {badgeLabel}
            </span>
          ) : null}
        </Link>
        <Link
          href="/search"
          aria-label="Search users"
          className="inline-flex size-9 items-center justify-center rounded-lg hover:bg-muted"
        >
          <Search className="size-5" />
        </Link>
        <ThemeToggle />
      </div>
    </header>
  );
}
