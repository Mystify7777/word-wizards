import { describe, expect, it } from "vitest";

import { type ExerciseOutcomes, isLessonCompleted, NO_OUTCOMES } from "./lesson-completion-rules";

const outcomes = (passed: number, unavailable = 0, checkFailed = 0): ExerciseOutcomes => ({
  check_failed: checkFailed,
  passed,
  unavailable,
});

// This table is the completion policy, decided in review of the #70 pull request. Changing the rule means changing
// this table and `isLessonCompleted` together.
describe("isLessonCompleted", () => {
  describe("the five scenarios from review", () => {
    it.each([
      ["every exercise was passed", outcomes(2), true],
      ["an exercise was not available and the rest were passed", outcomes(1, 1), true],
      ["an exercise was skipped because checking failed, even though others were passed", outcomes(1, 0, 1), false],
      ["no exercise was passed, because none could be answered", outcomes(0, 2), false],
      ["exercises were not available and another was skipped because checking failed", outcomes(1, 1, 1), false],
    ])("when %s", (_name, counts, expected) => {
      expect(isLessonCompleted(counts)).toBe(expected);
    });
  });

  describe("the rule's edges", () => {
    it("needs at least one exercise to have been passed", () => {
      expect(isLessonCompleted(NO_OUTCOMES)).toBe(false);
      expect(isLessonCompleted(outcomes(0, 1))).toBe(false);
      expect(isLessonCompleted(outcomes(1))).toBe(true);
    });

    it("lets any number of unavailable exercises through once one has been passed", () => {
      expect(isLessonCompleted(outcomes(1, 5))).toBe(true);
    });

    it("is blocked by a single check failure however much else was passed", () => {
      expect(isLessonCompleted(outcomes(10, 0, 1))).toBe(false);
    });

    it("is blocked when the only skipped exercises were check failures and nothing was passed", () => {
      expect(isLessonCompleted(outcomes(0, 0, 1))).toBe(false);
    });
  });
});
