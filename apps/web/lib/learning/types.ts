import type { ContentStatus } from "@/lib/catalogue/types";

export type ExerciseType = "direct_manipulation" | "multiple_choice" | "recognition" | "spelling";

export type Exercise = {
  id: string;
  lessonId: string;
  type: ExerciseType;
  title: string;
  order: number;
  status: ContentStatus;
};

export type ExerciseAttemptStatus = "in_progress" | "completed";

export type ExerciseAttempt = {
  id: string;
  learnerId: string;
  exerciseId: string;
  status: ExerciseAttemptStatus;
  score?: number;
  startedAt: string;
  completedAt?: string;
};

/**
 * Mock presentation data for an exercise: what the learner sees and can interact with.
 *
 * This is deliberately separate from `Exercise` (the content contract) and never contains expected answers.
 */
export type ExerciseVisual = {
  /** A glyph standing in for an image. */
  symbol: string;
  /**
   * Accessible description of the picture. It says what the picture shows without naming the answer, so a
   * screen-reader user can solve the exercise too.
   */
  label: string;
};

export type ExerciseChoiceOption = {
  id: string;
  label: string;
};

export type ExerciseTile = {
  id: string;
  label: string;
};

type ExercisePresentationBase = {
  exerciseId: string;
  instruction: string;
};

export type RecognitionPresentation = ExercisePresentationBase & {
  type: "recognition";
  options: ExerciseChoiceOption[];
  visual: ExerciseVisual;
};

export type MultipleChoicePresentation = ExercisePresentationBase & {
  type: "multiple_choice";
  options: ExerciseChoiceOption[];
  prompt: string;
};

export type SpellingPresentation = ExercisePresentationBase & {
  type: "spelling";
  prompt: string;
  visual?: ExerciseVisual;
};

export type DirectManipulationPresentation = ExercisePresentationBase & {
  type: "direct_manipulation";
  prompt: string;
  tiles: ExerciseTile[];
};

export type ExercisePresentation =
  | RecognitionPresentation
  | MultipleChoicePresentation
  | SpellingPresentation
  | DirectManipulationPresentation;
