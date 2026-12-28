"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Compass, Home, PlusSquare, Search, User } from "lucide-react";
import { cn } from "@/lib/utils";

interface MobileBottomNavProps {
  username?: string;
}

export function MobileBottomNav({ username }: MobileBottomNavProps) {
  const pathname = usePathname();
  const profileHref = username ? `/u/${username}` : "/settings/profile";

  const items = [
    { href: "/", label: "Home", icon: Home, match: (p: string) => p === "/" },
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
      href: "/search",
      label: "Search",
      icon: Search,
      match: (p: string) => p.startsWith("/search"),
    },
    {
      href: profileHref,
      label: "Profile",
      icon: User,
      match: (p: string) => p.startsWith("/u/") || p.startsWith("/settings"),
    },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="fixed inset-x-0 bottom-0 z-30 flex h-14 items-center justify-around border-t border-border bg-background/95 backdrop-blur md:hidden"
    >
      {items.map((item) => {
        const active = item.match(pathname);
        const Icon = item.icon;
        return (
          <Link
            key={item.label}
            href={item.href}
            aria-label={item.label}
            className={cn(
              "inline-flex size-10 items-center justify-center rounded-lg transition-colors",
              active ? "text-foreground" : "text-muted-foreground hover:text-foreground"
            )}
          >
            <Icon className={cn("size-6", active && "stroke-[2.5]")} />
          </Link>
        );
      })}
    </nav>
  );
}
