export const USERNAME_REGEX = /^[a-z0-9_]{3,24}$/;

export function buildUniqueUsernameCandidate(seed: string, suffix?: string): string {
  const localPart = seed.includes("@") ? seed.split("@")[0] : seed;
  let base = localPart
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");

  if (!base) {
    base = "user";
  }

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

  return trimmed.padEnd(3, "x");
}
