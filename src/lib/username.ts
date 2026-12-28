/** Allowed usernames: 3–24 chars using lowercase letters, digits, or underscores. */
export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

/**
 * Turns a free-form seed (like an email or OAuth display name) into a valid
 * username slug that always satisfies USERNAME_REGEX (3–24 chars).
 * Pass `suffix` when resolving collisions against existing usernames.
 */
export function buildUniqueUsernameCandidate(seed: string, suffix?: string): string {
  // Drop email domain so "maya.patel@gmail.com" starts from "maya.patel".
  const localPart = seed.includes("@") ? seed.split("@")[0] : seed;
  let base = localPart
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (!base) {
    base = "user";
  }

  // Reserve room for `_<suffix>` so the final username never exceeds 24 chars.
  if (suffix) {
    const cleanSuffix = suffix.toLowerCase().replace(/[^a-z0-9]/g, "");
    if (cleanSuffix) {
      const maxBaseLen = Math.max(1, 24 - cleanSuffix.length - 1);
      const trimmedBase = base.slice(0, maxBaseLen).replace(/_+$/g, "") || "u";
      return `${trimmedBase}_${cleanSuffix}`.slice(0, 24);
    }
  }

  const trimmed = base.slice(0, 24).replace(/_+$/g, "");
  if (trimmed.length >= 3) {
    return trimmed;
  }

  // Pad ultra-short handles (e.g. "a" -> "axx") to meet the 3-char minimum.
  return trimmed.padEnd(3, "x");
}
