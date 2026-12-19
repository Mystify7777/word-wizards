"use server";

import { getLearnerLessonContexts } from "@/lib/catalogue/service";
import { getCurrentLearnerId, recordLessonCompletion } from "@/lib/learner/lesson-completion";
import { isLessonId } from "@/lib/learner/lesson-completion-cookie";
import type { LessonCompletionResult } from "@/lib/learner/types";

const CANNOT_COMPLETE_ERROR = "This lesson can't be marked complete right now.";

/**
 * Marks a lesson as completed for the signed-in learner (mock state, see DOCS/mock-progress-state.md).
 *
 * The learner is taken from the authenticated session, never from the request. The argument crosses a network
 * boundary, so it is validated here, and only a published lesson the learner can open can be completed.
 *
 * Completion is asserted by the caller: this mock does not check that every exercise was answered. Issue #71 replaces
 * it with server-verified, persisted progress.
 */
export async function completeLesson(input: { lessonId: string }): Promise<LessonCompletionResult> {
  const learnerId = await getCurrentLearnerId();

  if (!learnerId) {
    return { error: "You are not signed in.", ok: false };
  }

  const lessonId = typeof input === "object" && input !== null ? (input as { lessonId?: unknown }).lessonId : undefined;

  if (!isLessonId(lessonId)) {
    return { error: CANNOT_COMPLETE_ERROR, ok: false };
  }

  const lesson = (await getLearnerLessonContexts()).find((context) => context.lesson.id === lessonId)?.lesson;

  if (!lesson || lesson.availability !== "available") {
    return { error: CANNOT_COMPLETE_ERROR, ok: false };
  }

  return (await recordLessonCompletion(learnerId, lessonId))
    ? { ok: true }
    : { error: CANNOT_COMPLETE_ERROR, ok: false };
}
