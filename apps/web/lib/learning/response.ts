/** Longest free-text response the player accepts. Shared so the input limit and server validation agree. */
export const MAX_RESPONSE_TEXT_LENGTH = 200;

/**
 * What a learner produced for an exercise, as reported by an exercise renderer.
 *
 * This is the boundary between the renderers (which own learner input) and the evaluation layer (which decides
 * whether a response is correct). It is local to the mock player and is not part of the `Exercise` domain contract.
 */
export type RecognitionResponse = {
  optionId: string;
  type: "recognition";
};

export type MultipleChoiceResponse = {
  optionId: string;
  type: "multiple_choice";
};

export type SpellingResponse = {
  text: string;
  type: "spelling";
};

export type DirectManipulationResponse = {
  /** Ids of the chosen tiles, in the order the learner placed them. */
  tileIds: string[];
  type: "direct_manipulation";
};

export type ExerciseResponse =
  | RecognitionResponse
  | MultipleChoiceResponse
  | SpellingResponse
  | DirectManipulationResponse;

/** Longest identifier (exercise, lesson, option or tile id) accepted from a client. */
export const MAX_IDENTIFIER_LENGTH = 100;
const MAX_TILES = 50;

/** A non-blank string no longer than `MAX_IDENTIFIER_LENGTH`. */
export function isValidIdentifier(value: unknown): value is string {
  return typeof value === "string" && value.trim().length > 0 && value.length <= MAX_IDENTIFIER_LENGTH;
}

/**
 * Runtime check for untrusted input, such as a response arriving through a server action.
 *
 * It rejects the responses the player never sends: empty or blank answers and oversized values.
 */
export function isExerciseResponse(value: unknown): value is ExerciseResponse {
  if (typeof value !== "object" || value === null || !("type" in value)) {
    return false;
  }

  const candidate = value as Record<string, unknown>;

  switch (candidate.type) {
    case "recognition":
    case "multiple_choice":
      return isValidIdentifier(candidate.optionId);
    case "spelling":
      return (
        typeof candidate.text === "string" &&
        candidate.text.trim().length > 0 &&
        candidate.text.length <= MAX_RESPONSE_TEXT_LENGTH
      );
    case "direct_manipulation":
      return (
        Array.isArray(candidate.tileIds) &&
        candidate.tileIds.length > 0 &&
        candidate.tileIds.length <= MAX_TILES &&
        candidate.tileIds.every(isValidIdentifier)
      );
    default:
      return false;
  }
}
