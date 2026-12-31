export const TIME_CAPSULE_MIN_MS = 60 * 1000; // 1 minute ahead
export const TIME_CAPSULE_MAX_MS = 365 * 24 * 60 * 60 * 1000; // 1 year ahead

/** Returns true while a post's scheduled `unlockAt` timestamp is still in the future. */
export function isPostLocked(
  unlockAt: Date | string | null | undefined,
  nowMs = Date.now()
): boolean {
  if (!unlockAt) return false;
  const targetMs =
    unlockAt instanceof Date ? unlockAt.getTime() : Date.parse(unlockAt);
  if (Number.isNaN(targetMs)) return false;
  return targetMs > nowMs;
}

/** Formats remaining time until a time capsule unlocks in a compact human-readable string. */
export function formatCountdown(unlockAtIso: string, nowMs = Date.now()): string {
  const diffMs = Date.parse(unlockAtIso) - nowMs;
  if (Number.isNaN(diffMs) || diffMs <= 0) {
    return "Unlocked!";
  }

  const totalSeconds = Math.ceil(diffMs / 1000);
  const days = Math.floor(totalSeconds / 86400);
  const hours = Math.floor((totalSeconds % 86400) / 3600);
  const minutes = Math.floor((totalSeconds % 3600) / 60);
  const seconds = totalSeconds % 60;

  if (days > 0) return `${days}d ${hours}h ${minutes}m`;
  if (hours > 0) return `${hours}h ${minutes}m ${seconds}s`;
  if (minutes > 0) return `${minutes}m ${seconds}s`;
  return `${seconds}s`;
}
