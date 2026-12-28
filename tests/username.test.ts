import { describe, expect, it } from "vitest";
import { buildUniqueUsernameCandidate } from "@/lib/username";

describe("buildUniqueUsernameCandidate", () => {
  it("lowercases and strips invalid characters", () => {
    expect(buildUniqueUsernameCandidate("Maya Patel!")).toBe("maya_patel");
    expect(buildUniqueUsernameCandidate("user.name+tag@gmail.com")).toBe("user_name_tag");
  });

  it("pads very short seeds to at least 3 characters", () => {
    const candidate = buildUniqueUsernameCandidate("a");
    expect(candidate.length).toBeGreaterThanOrEqual(3);
    expect(candidate).toMatch(/^[a-z0-9_]{3,24}$/);
  });

  it("truncates long seeds while preserving optional suffix within 24 chars", () => {
    const candidate = buildUniqueUsernameCandidate("a_very_long_display_name_exceeding_limits", "42");
    expect(candidate.length).toBeLessThanOrEqual(24);
    expect(candidate.endsWith("_42")).toBe(true);
    expect(candidate).toMatch(/^[a-z0-9_]{3,24}$/);
  });
});
