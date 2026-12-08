import { type ExerciseResponse, isExerciseResponse, isValidIdentifier } from "./response";

export type CheckExerciseInput = {
  exerciseId: string;
  lessonId: string;
  response: ExerciseResponse;
};

/** Validates the untrusted argument of the check action. Returns `null` for anything malformed or out of bounds. */
export function parseCheckExerciseInput(input: unknown): CheckExerciseInput | null {
  if (typeof input !== "object" || input === null) {
    return null;
  }

  const { exerciseId, lessonId, response } = input as Record<string, unknown>;

  if (!(isValidIdentifier(exerciseId) && isValidIdentifier(lessonId) && isExerciseResponse(response))) {
    return null;
  }

  return { exerciseId, lessonId, response };
}
