import { beforeEach, describe, expect, it, vi } from "vitest";

import { getCompletedLessonIds } from "@/lib/learner/lesson-completion";

import { mockLessonProgress, mockLessons } from "./mock-data";
import {
  getAllThemes,
  getLearnerLessonById,
  getLearnerLessonContexts,
  getLessonProgress,
  getThemeById,
  getThemesByCatalogueId,
} from "./service";

// Completed lessons normally come from the learner's cookie. Here they are set directly.
vi.mock("@/lib/learner/lesson-completion", () => ({ getCompletedLessonIds: vi.fn() }));

function completed(...lessonIds: string[]) {
  vi.mocked(getCompletedLessonIds).mockResolvedValue(new Set(lessonIds));
}

beforeEach(() => {
  completed();
});

describe("getLessonProgress", () => {
  it("returns the seed state when nothing has been completed", async () => {
    expect(await getLessonProgress("animal-sounds")).toMatchObject({ progress: 60, status: "in_progress" });
    expect(await getLessonProgress("describing-animals")).toMatchObject({ progress: 0, status: "not_started" });
  });

  it("returns not started for a lesson with no seed entry", async () => {
    expect(await getLessonProgress("meeting-people")).toMatchObject({ progress: 0, status: "not_started" });
  });

  it("shows a completed lesson as completed at 100%", async () => {
    completed("animal-sounds");

    expect(await getLessonProgress("animal-sounds")).toMatchObject({ progress: 100, status: "completed" });
  });

  it("keeps the rest of the seed record for a completed lesson", async () => {
    completed("animal-sounds");

    const seed = mockLessonProgress.find((progress) => progress.lessonId === "animal-sounds");

    expect(await getLessonProgress("animal-sounds")).toMatchObject({ attemptCount: seed?.attemptCount });
  });

  it("does not change any other lesson", async () => {
    completed("animal-sounds");

    expect(await getLessonProgress("describing-animals")).toMatchObject({ progress: 0, status: "not_started" });
    expect(await getLessonProgress("animal-names")).toMatchObject({ progress: 100, status: "completed" });
  });

  it("ignores a completion for a lesson that does not exist", async () => {
    completed("not-a-lesson");

    expect(await getLessonProgress("animal-sounds")).toMatchObject({ status: "in_progress" });
  });
});

describe("theme progress", () => {
  it("is derived from the lessons, not stored", async () => {
    const theme = await getThemeById("letters-and-words", "everyday-animals");

    // animal-names 100, animal-sounds 60, describing-animals 0, wild-animals 0
    expect(theme?.progress).toBe(40);
  });

  it("goes up when a lesson in the theme is completed", async () => {
    completed("animal-sounds");

    expect((await getThemeById("letters-and-words", "everyday-animals"))?.progress).toBe(50);
  });

  it("reaches 100 only once every lesson is completed", async () => {
    const lessonIds = mockLessons.filter((lesson) => lesson.themeId === "everyday-animals").map((lesson) => lesson.id);

    completed(...lessonIds.slice(0, -1));
    expect((await getThemeById("letters-and-words", "everyday-animals"))?.progress).toBeLessThan(100);

    completed(...lessonIds);
    expect((await getThemeById("letters-and-words", "everyday-animals"))?.progress).toBe(100);
  });

  it("does not change themes the completed lesson is not in", async () => {
    const before = await getThemeById("letters-and-words", "food-and-drinks");

    completed("animal-sounds");

    expect(await getThemeById("letters-and-words", "food-and-drinks")).toEqual(before);
  });

  it("is on every theme the service returns, and is a valid percentage", async () => {
    for (const theme of await getAllThemes()) {
      expect(theme.progress, theme.id).toBeGreaterThanOrEqual(0);
      expect(theme.progress, theme.id).toBeLessThanOrEqual(100);
    }
  });

  it("is agreed between the list of themes and the single theme", async () => {
    completed("animal-sounds");

    const fromList = (await getThemesByCatalogueId("letters-and-words")).find(
      (theme) => theme.id === "everyday-animals",
    );
    const single = await getThemeById("letters-and-words", "everyday-animals");

    expect(fromList?.progress).toBe(single?.progress);
  });
});

describe("learner lessons", () => {
  it("show the completed state on the lesson page's data", async () => {
    completed("animal-sounds");

    expect(
      (await getLearnerLessonById("letters-and-words", "everyday-animals", "animal-sounds"))?.progress,
    ).toMatchObject({
      progress: 100,
      status: "completed",
    });
  });

  it("lists every published lesson in learning order, with where it lives", async () => {
    const contexts = await getLearnerLessonContexts();

    expect(contexts.length).toBe(mockLessons.filter((lesson) => lesson.status === "published").length);
    expect(contexts[0]).toMatchObject({
      catalogue: { id: "letters-and-words" },
      lesson: { id: "animal-names" },
      theme: { id: "everyday-animals" },
    });
  });

  it("keeps locked lessons locked whatever has been completed", async () => {
    completed("animal-names", "animal-sounds", "describing-animals");

    const wild = (await getLearnerLessonContexts()).find((context) => context.lesson.id === "wild-animals");

    expect(wild?.lesson.availability).toBe("locked");
  });
});
