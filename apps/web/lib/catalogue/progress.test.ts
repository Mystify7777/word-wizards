import { describe, expect, it } from "vitest";

import { averageProgress, deriveThemeProgress } from "./progress";
import type { LessonProgress } from "./types";

const lesson = (progress: number): LessonProgress => ({
  lessonId: `lesson-${progress}`,
  progress,
  status: progress === 100 ? "completed" : progress === 0 ? "not_started" : "in_progress",
});

describe("averageProgress", () => {
  it("is 0 for nothing", () => {
    expect(averageProgress([])).toBe(0);
  });

  it("averages and rounds to a whole percentage", () => {
    expect(averageProgress([100, 60, 0, 0])).toBe(40);
    expect(averageProgress([100, 0, 0])).toBe(33);
    expect(averageProgress([100, 100, 0])).toBe(67);
  });

  it("is 100 only when every value is 100, even if the average rounds up to 100", () => {
    expect(averageProgress([100, 100])).toBe(100);
    expect(averageProgress([100, 99])).toBe(99);
    expect(averageProgress([100, 100, 100, 100, 99])).toBe(99);
  });
});

describe("deriveThemeProgress", () => {
  it("is 0 for a theme with no lessons", () => {
    expect(deriveThemeProgress([])).toBe(0);
  });

  it("reaches 100 only when every lesson is complete", () => {
    expect(deriveThemeProgress([lesson(100), lesson(100)])).toBe(100);
    expect(deriveThemeProgress([lesson(100), lesson(99)])).toBeLessThan(100);
  });

  it("counts partly finished lessons", () => {
    expect(deriveThemeProgress([lesson(100), lesson(60), lesson(0), lesson(0)])).toBe(40);
  });

  it("goes up when a lesson is completed", () => {
    const before = deriveThemeProgress([lesson(100), lesson(60), lesson(0), lesson(0)]);
    const after = deriveThemeProgress([lesson(100), lesson(100), lesson(0), lesson(0)]);

    expect(after).toBeGreaterThan(before);
  });
});
