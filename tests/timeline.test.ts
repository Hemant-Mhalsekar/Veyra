import { describe, expect, it } from "vitest";
import { STORY_PINNED, storyTime } from "@/three/timeline";

describe("home story scroll", () => {
  const at = Array.from({ length: 801 }, (_, i) => storyTime((i / 800) * STORY_PINNED));
  it("starts at the beginning, reaches the end and stays inside", () => {
    expect(at[0]).toBe(0);
    expect(at[800]).toBeCloseTo(5.15);
    expect(storyTime(-3)).toBe(0);
    expect(storyTime(99)).toBeCloseTo(5.15);
  });
  it("never stops or jumps", () => {
    const speed = at.slice(1).map((t, i) => ((t - at[i]) * 800) / STORY_PINNED);
    expect(Math.min(...speed)).toBeGreaterThan(0.35);
    expect(Math.max(...speed)).toBeLessThan(1.1);
  });
});
