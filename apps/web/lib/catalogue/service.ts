import { getCompletedLessonIds } from "@/lib/learner/lesson-completion";

import { mockCatalogues, mockLessonProgress, mockLessons, mockThemes } from "./mock-data";
import { deriveThemeProgress } from "./progress";
import type { Catalogue, LearnerLesson, Lesson, LessonAvailability, LessonProgress, Theme } from "./types";

const mockLessonAvailability: Record<string, LessonAvailability> = {
  "wild-animals": "locked",
};

export async function getCatalogues(): Promise<Catalogue[]> {
  return mockCatalogues.filter((catalogue) => catalogue.status === "published").sort((a, b) => a.order - b.order);
}

export async function getCatalogueById(id: string): Promise<Catalogue | null> {
  return (await getCatalogues()).find((catalogue) => catalogue.id === id) ?? null;
}

export async function getThemesByCatalogueId(catalogueId: string): Promise<Theme[]> {
  const themes = mockThemes
    .filter((theme) => theme.catalogueId === catalogueId && theme.status === "published")
    .sort((a, b) => a.order - b.order);

  // Theme progress is never stored: it is derived from the lessons' current state.
  return Promise.all(themes.map(async (theme) => ({ ...theme, progress: await getThemeProgress(theme.id) })));
}

async function getThemeProgress(themeId: string): Promise<number> {
  const lessons = await getLessonsByThemeId(themeId);

  return deriveThemeProgress(await Promise.all(lessons.map((lesson) => getLessonProgress(lesson.id))));
}

export async function getThemeById(catalogueId: string, themeId: string): Promise<Theme | null> {
  return (await getThemesByCatalogueId(catalogueId)).find((theme) => theme.id === themeId) ?? null;
}

export async function getLessonsByThemeId(themeId: string): Promise<Lesson[]> {
  return mockLessons
    .filter((lesson) => lesson.themeId === themeId && lesson.status === "published")
    .sort((a, b) => a.order - b.order);
}

export async function getLessonById(themeId: string, lessonId: string): Promise<Lesson | null> {
  return (await getLessonsByThemeId(themeId)).find((lesson) => lesson.id === lessonId) ?? null;
}

/**
 * The one place a lesson's current state is decided: the seed fixture, overridden by the learner's completions.
 * Theme, catalogue and overview progress are all derived from this.
 */
export async function getLessonProgress(lessonId: string): Promise<LessonProgress> {
  const seed = mockLessonProgress.find((progress) => progress.lessonId === lessonId) ?? {
    lessonId,
    progress: 0,
    status: "not_started" as const,
  };

  return (await getCompletedLessonIds()).has(lessonId) ? { ...seed, progress: 100, status: "completed" } : seed;
}

export async function getLearnerLessonsByThemeId(catalogueId: string, themeId: string): Promise<LearnerLesson[]> {
  const theme = await getThemeById(catalogueId, themeId);

  if (!theme) {
    return [];
  }

  const lessons = await getLessonsByThemeId(themeId);

  return Promise.all(
    lessons.map(async (lesson) => ({
      ...lesson,
      availability: theme.availability === "locked" ? "locked" : (mockLessonAvailability[lesson.id] ?? "available"),
      progress: await getLessonProgress(lesson.id),
    })),
  );
}

export async function getLearnerLessonById(
  catalogueId: string,
  themeId: string,
  lessonId: string,
): Promise<LearnerLesson | null> {
  const theme = await getThemeById(catalogueId, themeId);

  if (!theme) {
    return null;
  }

  return (await getLearnerLessonsByThemeId(catalogueId, themeId)).find((lesson) => lesson.id === lessonId) ?? null;
}

export type LearnerLessonContext = {
  catalogue: Catalogue;
  lesson: LearnerLesson;
  theme: Theme;
};

/** Every published lesson in learning order (catalogue, then theme, then lesson), with where it lives. */
export async function getLearnerLessonContexts(): Promise<LearnerLessonContext[]> {
  const contexts: LearnerLessonContext[] = [];

  for (const catalogue of await getCatalogues()) {
    for (const theme of await getThemesByCatalogueId(catalogue.id)) {
      for (const lesson of await getLearnerLessonsByThemeId(catalogue.id, theme.id)) {
        contexts.push({ catalogue, lesson, theme });
      }
    }
  }

  return contexts;
}

export async function getAllThemes(): Promise<Theme[]> {
  return (await Promise.all((await getCatalogues()).map((catalogue) => getThemesByCatalogueId(catalogue.id)))).flat();
}
