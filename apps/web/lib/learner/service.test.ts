import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockLessons } from "@/lib/catalogue/mock-data";
import { getCompletedLessonIds } from "@/lib/learner/lesson-completion";

import { mockLearnerOverview } from "./mock-data";
import { getLearnerOverview } from "./service";

vi.mock("@/lib/learner/lesson-completion", () => ({ getCompletedLessonIds: vi.fn() }));

function completed(...lessonIds: string[]) {
  vi.mocked(getCompletedLessonIds).mockResolvedValue(new Set(lessonIds));
}

const availableLessonIds = ["animal-names", "animal-sounds", "describing-animals"];

beforeEach(() => {
  completed();
});

describe("getLearnerOverview", () => {
  it("continues the lesson already in progress", async () => {
    expect((await getLearnerOverview()).currentLearning).toMatchObject({
      catalogue: "Letters & Words",
      lesson: "Animal Sounds",
      lessonId: "animal-sounds",
      progress: 60,
      status: "in_progress",
      theme: "Everyday Animals",
      themeId: "everyday-animals",
    });
  });

  it("points at a real lesson that the learner can open", async () => {
    const { currentLearning } = await getLearnerOverview();

    expect(mockLessons.some((lesson) => lesson.id === currentLearning?.lessonId)).toBe(true);
  });

  it("moves on to the next lesson once the current one is completed", async () => {
    completed("animal-sounds");

    expect((await getLearnerOverview()).currentLearning).toMatchObject({
      lesson: "Describing Animals",
      lessonId: "describing-animals",
      progress: 0,
      status: "not_started",
    });
  });

  it("never points back at a completed lesson", async () => {
    completed("animal-sounds");

    expect((await getLearnerOverview()).currentLearning?.lessonId).not.toBe("animal-sounds");
  });

  it("skips locked lessons", async () => {
    completed(...availableLessonIds.slice(0, 3));

    expect((await getLearnerOverview()).currentLearning?.lessonId).not.toBe("wild-animals");
  });

  it("is null when no lesson is left to continue", async () => {
    const everyLesson = mockLessons.map((lesson) => lesson.id);

    completed(...everyLesson);

    expect((await getLearnerOverview()).currentLearning).toBeNull();
  });

  it("keeps the rest of the overview as it was", async () => {
    completed("animal-sounds");

    const { currentLearning: _ignored, ...rest } = await getLearnerOverview();
    const { currentLearning: _seed, ...expected } = mockLearnerOverview as typeof mockLearnerOverview & {
      currentLearning?: unknown;
    };

    expect(rest).toEqual(expected);
  });
});
