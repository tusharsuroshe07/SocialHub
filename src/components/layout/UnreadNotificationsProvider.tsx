"use client";

import * as React from "react";

interface UnreadNotificationsContextValue {
  unreadCount: number;
  refreshUnreadCount: () => Promise<void>;
}

const UnreadNotificationsContext =
  React.createContext<UnreadNotificationsContextValue | null>(null);

const POLL_INTERVAL_MS = 30_000;

interface UnreadNotificationsProviderProps {
  initialCount: number;
  children: React.ReactNode;
}

/**
 * Keeps a single live unread notification count shared by both `AppSidebar`
 * and `MobileHeader` (so the app never sends duplicate polling requests).
 * Polls every 30s only while the tab is visible, and refreshes immediately on
 * window focus or when returning to the tab.
 */
export function UnreadNotificationsProvider({
  initialCount,
  children,
}: UnreadNotificationsProviderProps) {
  const [unreadCount, setUnreadCount] = React.useState(initialCount);
  const inFlightRef = React.useRef<AbortController | null>(null);

  const refreshUnreadCount = React.useCallback(async () => {
    // Skip overlapping requests if a previous poll is still running.
    if (inFlightRef.current) return;

    const controller = new AbortController();
    inFlightRef.current = controller;

    try {
      const res = await fetch("/api/notifications/unread-count", {
        cache: "no-store",
        signal: controller.signal,
      });
      if (!res.ok) return;

      const data = (await res.json()) as { count?: unknown };
      if (typeof data.count === "number" && Number.isFinite(data.count)) {
        setUnreadCount(Math.max(0, Math.floor(data.count)));
      }
    } catch {
      // Background polling stays silent on transient network errors or aborts.
    } finally {
      if (inFlightRef.current === controller) {
        inFlightRef.current = null;
      }
    }
  }, []);

  React.useEffect(() => {
    const intervalId = window.setInterval(() => {
      if (document.visibilityState === "visible") {
        void refreshUnreadCount();
      }
    }, POLL_INTERVAL_MS);

    function handleFocus() {
      void refreshUnreadCount();
    }

    function handleVisibilityChange() {
      if (document.visibilityState === "visible") {
        void refreshUnreadCount();
      }
    }

    window.addEventListener("focus", handleFocus);
    document.addEventListener("visibilitychange", handleVisibilityChange);

    return () => {
      window.clearInterval(intervalId);
      window.removeEventListener("focus", handleFocus);
      document.removeEventListener("visibilitychange", handleVisibilityChange);
      inFlightRef.current?.abort();
      inFlightRef.current = null;
    };
  }, [refreshUnreadCount]);

  const value = React.useMemo(
    () => ({ unreadCount, refreshUnreadCount }),
    [unreadCount, refreshUnreadCount]
  );

  return (
    <UnreadNotificationsContext.Provider value={value}>
      {children}
    </UnreadNotificationsContext.Provider>
  );
}

export function useUnreadNotifications(): UnreadNotificationsContextValue {
  const ctx = React.useContext(UnreadNotificationsContext);
  if (!ctx) {
    return {
      unreadCount: 0,
      refreshUnreadCount: async () => {},
    };
  }
  return ctx;
}
