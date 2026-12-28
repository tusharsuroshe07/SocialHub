"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Camera,
  Compass,
  Home,
  LogOut,
  PlusSquare,
  Search,
  Settings,
  User,
} from "lucide-react";
import { ThemeToggle } from "@/components/layout/ThemeToggle";
import { Button } from "@/components/ui/button";
import { signOutAction } from "@/lib/actions/auth";
import { cn } from "@/lib/utils";

interface AppSidebarProps {
  username?: string;
}

export function AppSidebar({ username }: AppSidebarProps) {
  const pathname = usePathname();
  const profileHref = username ? `/u/${username}` : "/settings/profile";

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
    <aside className="fixed inset-y-0 left-0 z-30 hidden w-[72px] flex-col border-r border-border bg-background px-3 py-6 md:flex lg:w-[244px]">
      <Link
        href="/"
        className="mb-8 flex items-center gap-3 px-2.5 text-foreground"
        aria-label="Social Hub home"
      >
        <Camera className="size-7 shrink-0" />
        <span className="hidden text-xl font-bold tracking-tight lg:inline">
          Social Hub
        </span>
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
              <Icon className={cn("size-6 shrink-0", active && "stroke-[2.5]")} />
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
