import { beforeEach, describe, expect, it, vi } from "vitest";

import { mockLessons, mockThemes } from "@/lib/catalogue/mock-data";
import { getCompletedLessonIds } from "@/lib/learner/lesson-completion";

import { getCatalogueProgress, getOverallProgress } from "./progress-service";

vi.mock("@/lib/learner/lesson-completion", () => ({ getCompletedLessonIds: vi.fn() }));

/** Some placeholder themes have no lessons, so they can never be completed. */
const themesWithLessons = mockThemes.filter((theme) => mockLessons.some((lesson) => lesson.themeId === theme.id));

function completed(...lessonIds: string[]) {
  vi.mocked(getCompletedLessonIds).mockResolvedValue(new Set(lessonIds));
}

beforeEach(() => {
  completed();
});

describe("catalogue progress", () => {
  it("averages the themes' derived progress", async () => {
    const lettersAndWords = (await getCatalogueProgress()).find((catalogue) => catalogue.id === "letters-and-words");

    // Everyday Animals is 40%, and the other themes in the catalogue have nothing completed.
    expect(lettersAndWords?.percentage).toBeGreaterThan(0);
    expect(lettersAndWords?.percentage).toBeLessThan(100);
  });

  it("goes up when a lesson is completed", async () => {
    const before = (await getCatalogueProgress()).find((catalogue) => catalogue.id === "letters-and-words");

    completed("animal-sounds");

    const after = (await getCatalogueProgress()).find((catalogue) => catalogue.id === "letters-and-words");

    expect(after?.percentage).toBeGreaterThan(before?.percentage ?? 0);
  });

  it("counts a theme as completed only when all of its lessons are", async () => {
    const lessonIds = mockLessons.filter((lesson) => lesson.themeId === "everyday-animals").map((lesson) => lesson.id);

    completed(...lessonIds.slice(0, -1));
    expect((await getCatalogueProgress()).find((c) => c.id === "letters-and-words")?.completedThemes).toBe(0);

    completed(...lessonIds);
    expect((await getCatalogueProgress()).find((c) => c.id === "letters-and-words")?.completedThemes).toBe(1);
  });

  it("is 100% only for a catalogue whose themes all have lessons that are all completed", async () => {
    completed(...mockLessons.map((lesson) => lesson.id));

    for (const catalogue of await getCatalogueProgress()) {
      const themes = mockThemes.filter((theme) => theme.catalogueId === catalogue.id);
      const completable = themes.filter((theme) => themesWithLessons.includes(theme));

      expect(catalogue.completedThemes, catalogue.id).toBe(completable.length);
      expect(catalogue.percentage === 100, catalogue.id).toBe(completable.length === themes.length);
    }
  });
});

describe("overall progress", () => {
  it("starts with no completed themes", async () => {
    expect(await getOverallProgress()).toMatchObject({ completedThemes: 0, percentage: 0 });
  });

  it("counts a theme once all of its lessons are completed", async () => {
    completed(...mockLessons.filter((lesson) => lesson.themeId === "everyday-animals").map((lesson) => lesson.id));

    const overall = await getOverallProgress();

    expect(overall.completedThemes).toBe(1);
    expect(overall.percentage).toBeGreaterThan(0);
  });

  it("counts every theme that has lessons once all lessons are completed, and never reaches 100% with empty themes", async () => {
    completed(...mockLessons.map((lesson) => lesson.id));

    const overall = await getOverallProgress();

    expect(overall.completedThemes).toBe(themesWithLessons.length);
    expect(overall.totalThemes).toBe(mockThemes.length);
    expect(overall.percentage === 100).toBe(themesWithLessons.length === mockThemes.length);
  });
});
