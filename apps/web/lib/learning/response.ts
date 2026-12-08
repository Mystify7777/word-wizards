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
