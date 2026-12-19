import type { LearnerLessonContext } from "@/lib/catalogue/service";
import type { ContinueLearning } from "./types";

/**
 * Chooses the lesson the learner should do next, from every lesson in learning order.
 *
 * 1. A lesson that is already in progress wins, because the learner has started it.
 * 2. Otherwise the first lesson that has not been started.
 * 3. Completed and locked lessons are never chosen, so "Continue" never sends a learner back into a finished lesson.
 *
 * Returns `null` when there is nothing left to do.
 */
export function selectContinueLearning(contexts: LearnerLessonContext[]): ContinueLearning | null {
  const candidates = contexts.filter(
    ({ lesson }) => lesson.availability === "available" && lesson.progress.status !== "completed",
  );
  const next = candidates.find(({ lesson }) => lesson.progress.status === "in_progress") ?? candidates[0];

  if (!next) {
    return null;
  }

  return {
    catalogue: next.catalogue.name,
    catalogueId: next.catalogue.id,
    lesson: next.lesson.title,
    lessonId: next.lesson.id,
    progress: next.lesson.progress.progress,
    status: next.lesson.progress.status === "in_progress" ? "in_progress" : "not_started",
    theme: next.theme.name,
    themeId: next.theme.id,
  };
}
