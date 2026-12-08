import { mockExercisePresentations, mockExerciseSolutions } from "./mock-content";
import { mockExerciseAttempts, mockExercises } from "./mock-data";
import { evaluateExerciseResponse, isExerciseContentConsistent } from "./mock-evaluation";
import type { ExerciseResponse } from "./response";
import type { Exercise, ExerciseAttempt, ExerciseEvaluation, ExercisePresentation, ExerciseSolution } from "./types";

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

/**
 * The content needed to play and check an exercise, or `null` when the exercise cannot be checked: it has no
 * presentation or no solution, their types do not match the exercise, or the solution refers to things the learner
 * cannot see. This is the single definition of "checkable" shared by what the player is given and what the server
 * checks.
 */
function findCheckableContent(
  exercise: Exercise,
): { presentation: ExercisePresentation; solution: ExerciseSolution } | null {
  const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === exercise.id);
  const solution = mockExerciseSolutions.find((candidate) => candidate.exerciseId === exercise.id);

  if (!(presentation && solution) || presentation.type !== exercise.type) {
    return null;
  }

  return isExerciseContentConsistent(presentation, solution) ? { presentation, solution } : null;
}

/**
 * Presentations for a lesson's published exercises that can be checked, in exercise order.
 *
 * Exercises that cannot be checked are omitted, which the player treats as skippable, so a learner is never stuck on
 * an exercise they cannot get past.
 */
export async function getExercisePresentationsByLessonId(lessonId: string): Promise<ExercisePresentation[]> {
  const exercises = await getExercisesByLessonId(lessonId);

  return exercises.flatMap((exercise) => findCheckableContent(exercise)?.presentation ?? []);
}

/**
 * Evaluates a learner's response to an exercise. Returns `null` when the exercise cannot be checked, or when the
 * response is of the wrong type.
 */
export async function checkExerciseResponse(
  lessonId: string,
  exerciseId: string,
  response: ExerciseResponse,
): Promise<ExerciseEvaluation | null> {
  const exercise = await getExerciseById(lessonId, exerciseId);
  const content = exercise ? findCheckableContent(exercise) : null;

  return content ? evaluateExerciseResponse(content.presentation, content.solution, response) : null;
}
