"use client";

import * as React from "react";
import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

interface ThemeToggleProps {
  showLabel?: boolean;
  className?: string;
}

// No-op subscriber used with useSyncExternalStore to detect client hydration
// without triggering React 19's set-state-in-effect lint warning.
const emptySubscribe = () => () => {};

/** Switches between light and dark themes using next-themes. */
export function ThemeToggle({ showLabel = false, className }: ThemeToggleProps) {
  const { resolvedTheme, setTheme } = useTheme();
  const mounted = React.useSyncExternalStore(
    emptySubscribe,
    () => true,
    () => false
  );

  const isDark = mounted && resolvedTheme === "dark";

  return (
    <Button
      type="button"
      variant="ghost"
      size={showLabel ? "default" : "icon"}
      aria-label={isDark ? "Switch to light mode" : "Switch to dark mode"}
      onClick={() => setTheme(isDark ? "light" : "dark")}
      className={cn(
        showLabel && "w-full justify-start gap-3 px-3 py-2.5 h-auto text-[15px] font-normal",
        className
      )}
    >
      {isDark ? <Sun className="size-5" /> : <Moon className="size-5" />}
      {showLabel ? (
        <span className="hidden lg:inline">
          {mounted ? (isDark ? "Light mode" : "Dark mode") : "Theme"}
        </span>
      ) : null}
    </Button>
  );
}
