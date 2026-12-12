import { describe, expect, it } from "vitest";

import type { LearnerLessonContext } from "@/lib/catalogue/service";
import type { LessonAvailability, LessonProgressStatus } from "@/lib/catalogue/types";

import { selectContinueLearning } from "./continue-learning";

function context(
  id: string,
  status: LessonProgressStatus,
  availability: LessonAvailability = "available",
  progress = status === "completed" ? 100 : status === "in_progress" ? 50 : 0,
): LearnerLessonContext {
  return {
    catalogue: { id: "cat", name: "Catalogue" },
    lesson: { availability, id, progress: { lessonId: id, progress, status }, title: `Lesson ${id}` },
    theme: { id: "theme", name: "Theme" },
  } as unknown as LearnerLessonContext;
}

describe("selectContinueLearning", () => {
  it("returns null when there are no lessons", () => {
    expect(selectContinueLearning([])).toBeNull();
  });

  it("picks the first lesson that has not been started", () => {
    expect(selectContinueLearning([context("a", "not_started"), context("b", "not_started")])?.lessonId).toBe("a");
  });

  it("prefers a lesson already in progress over an earlier one not yet started", () => {
    expect(selectContinueLearning([context("a", "not_started"), context("b", "in_progress")])?.lessonId).toBe("b");
  });

  it("picks the first of several lessons in progress", () => {
    expect(selectContinueLearning([context("a", "in_progress"), context("b", "in_progress")])?.lessonId).toBe("a");
  });

  it("moves on once a lesson is completed, so Continue never reopens a finished lesson", () => {
    expect(selectContinueLearning([context("a", "completed"), context("b", "not_started")])?.lessonId).toBe("b");
  });

  it("never picks a locked lesson", () => {
    expect(
      selectContinueLearning([
        context("a", "in_progress", "locked"),
        context("b", "not_started", "locked"),
        context("c", "not_started"),
      ])?.lessonId,
    ).toBe("c");
  });

  it("returns null when everything is completed or locked", () => {
    expect(selectContinueLearning([context("a", "completed"), context("b", "not_started", "locked")])).toBeNull();
  });

  it("describes where the lesson is, so it can be linked to", () => {
    expect(selectContinueLearning([context("a", "in_progress", "available", 60)])).toEqual({
      catalogue: "Catalogue",
      catalogueId: "cat",
      lesson: "Lesson a",
      lessonId: "a",
      progress: 60,
      status: "in_progress",
      theme: "Theme",
      themeId: "theme",
    });
  });
});
