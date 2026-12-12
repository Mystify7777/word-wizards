import { describe, expect, it } from "vitest";

import { isLessonCompleted, NO_SKIPS, type SkippedExercises, totalSkipped } from "./lesson-completion-rules";

const skipped = (unavailable: number, checkFailed: number): SkippedExercises => ({
  check_failed: checkFailed,
  unavailable,
});

describe("totalSkipped", () => {
  it("adds up every reason", () => {
    expect(totalSkipped(NO_SKIPS)).toBe(0);
    expect(totalSkipped(skipped(2, 3))).toBe(5);
  });
});

// This table is the completion policy. It is a default that has not been confirmed in #64 or #70: changing the rule
// means changing this table and `isLessonCompleted` together.
describe("isLessonCompleted", () => {
  it.each([
    ["nothing was skipped", NO_SKIPS, true],
    ["an exercise was not available", skipped(1, 0), false],
    ["an exercise was skipped because checking failed", skipped(0, 1), false],
    ["both kinds of exercise were skipped", skipped(2, 3), false],
  ])("when %s", (_name, counts, expected) => {
    expect(isLessonCompleted(counts)).toBe(expected);
  });
});
