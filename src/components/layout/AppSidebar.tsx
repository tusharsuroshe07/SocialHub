"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bell,
  Compass,
  Home,
  LogOut,
  PlusSquare,
  Search,
  Settings,
  User,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { useUnreadNotifications } from "@/components/layout/UnreadNotificationsProvider";
import { BrandLogo } from "@/components/shared/BrandLogo";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  username?: string;
}

export function AppSidebar({ username }: AppSidebarProps) {
  const pathname = usePathname();
  const { unreadCount } = useUnreadNotifications();
  const profileHref = username ? `/u/${username}` : "/settings/profile";
  const badgeLabel = unreadCount > 9 ? "9+" : String(unreadCount);

  const navItems = [
    { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
    {
      href: "/search",
      label: "Search",
      icon: Search,
      match: (p: string) => p.startsWith("/search"),
    },
    {
      href: "/explore",
      label: "Explore",
      icon: Compass,
      match: (p: string) => p.startsWith("/explore"),
    },
    {
      href: "/notifications",
      label: "Notifications",
      icon: Bell,
      match: (p: string) => p.startsWith("/notifications"),
      badge: unreadCount > 0 ? badgeLabel : null,
    },
    {
      href: "/create",
      label: "Create",
      icon: PlusSquare,
      match: (p: string) => p.startsWith("/create"),
    },
    {
      href: profileHref,
      label: "Profile",
      icon: User,
      match: (p: string) => p.startsWith("/u/"),
    },
    {
      href: "/settings/profile",
      label: "Settings",
      icon: Settings,
      match: (p: string) => p.startsWith("/settings"),
    },
  ];

  return (
    <aside className="fixed inset-y-0 left-0 z-30  w-[72px] flex-col border-r border-border bg-background px-3 py-6 md:flex lg:w-[244px]">
      <Link
        href="/"
        className="mb-8 flex items-center justify-center px-1 text-foreground lg:justify-start lg:px-2"
        aria-label="Social Hub home"
      >
        <BrandLogo variant="compact" hideTextOnTablet />
      </Link>

      <nav aria-label="Primary navigation" className="flex flex-1 flex-col gap-1">
        {navItems.map((item) => {
          const active = item.match(pathname);
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              className={cn(
                "flex items-center justify-center gap-3 rounded-lg px-3 py-2.5 text-[15px] transition-colors hover:bg-muted lg:justify-start",
                active ? "font-semibold text-foreground" : "font-normal text-foreground/85"
              )}
            >
              <span className="relative shrink-0">
                <Icon className={cn("size-6", active && "stroke-[2.5]")} />
                {"badge" in item && item.badge ? (
                  <span
                    aria-label={`${unreadCount} unread notifications`}
                    className="absolute -right-1.5 -top-1.5 flex h-4 min-w-4 items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold leading-none text-white"
                  >
                    {item.badge}
                  </span>
                ) : null}
              </span>
              <span className="hidden lg:inline">{item.label}</span>
            </Link>
          );
        })}
      </nav>

      <div className="mt-auto space-y-1">
        {username ? (
          <p className="hidden truncate px-3 pb-1 text-xs text-muted-foreground lg:block">
            @{username}
          </p>
        ) : null}
        <ThemeToggle showLabel />
        <form action={signOutAction}>
          <Button
            type="submit"
            variant="ghost"
            aria-label="Sign out"
            className="h-auto w-full justify-center gap-3 px-3 py-2.5 text-[15px] font-normal text-foreground/85 hover:text-destructive lg:justify-start"
          >
            <LogOut className="size-5 shrink-0" />
            <span className="hidden lg:inline">Log out</span>
          </Button>
        </form>
      </div>
    </aside>
  );
}
