import { mockExercisePresentations } from "./mock-content";
import { mockExerciseAttempts, mockExercises } from "./mock-data";
import type { Exercise, ExerciseAttempt, ExercisePresentation } from "./types";

export async function getExercisesByLessonId(lessonId: string): Promise<Exercise[]> {
  return mockExercises
    .filter((exercise) => exercise.lessonId === lessonId && exercise.status === "published")
    .sort((a, b) => a.order - b.order);
}

export async function getExerciseById(lessonId: string, exerciseId: string): Promise<Exercise | null> {
  return (await getExercisesByLessonId(lessonId)).find((exercise) => exercise.id === exerciseId) ?? null;
}

export async function getExerciseAttempts(learnerId: string, exerciseId: string): Promise<ExerciseAttempt[]> {
  return mockExerciseAttempts
    .filter((attempt) => attempt.learnerId === learnerId && attempt.exerciseId === exerciseId)
    .sort((a, b) => a.startedAt.localeCompare(b.startedAt));
}

export async function getExerciseAttemptById(
  learnerId: string,
  exerciseId: string,
  attemptId: string,
): Promise<ExerciseAttempt | null> {
  return (await getExerciseAttempts(learnerId, exerciseId)).find((attempt) => attempt.id === attemptId) ?? null;
}

export async function getExercisePresentation(
  lessonId: string,
  exerciseId: string,
): Promise<ExercisePresentation | null> {
  if (!(await getExerciseById(lessonId, exerciseId))) {
    return null;
  }

  return mockExercisePresentations.find((presentation) => presentation.exerciseId === exerciseId) ?? null;
}

/** Presentations for a lesson's published exercises, in exercise order. Exercises without one are omitted. */
export async function getExercisePresentationsByLessonId(lessonId: string): Promise<ExercisePresentation[]> {
  const exercises = await getExercisesByLessonId(lessonId);

  return exercises.flatMap((exercise) => {
    const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === exercise.id);

    // A presentation of the wrong type cannot be rendered for this exercise, so treat it as missing.
    return presentation && presentation.type === exercise.type ? [presentation] : [];
  });
}
