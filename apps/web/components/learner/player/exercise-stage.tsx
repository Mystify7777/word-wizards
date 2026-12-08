import { DirectManipulationRenderer } from "@/components/learner/player/renderers/direct-manipulation-renderer";
import { MultipleChoiceRenderer } from "@/components/learner/player/renderers/multiple-choice-renderer";
import { RecognitionRenderer } from "@/components/learner/player/renderers/recognition-renderer";
import { SpellingRenderer } from "@/components/learner/player/renderers/spelling-renderer";
import type { ExerciseResponse } from "@/lib/learning/response";
import type { Exercise, ExercisePresentation, ExerciseType } from "@/lib/learning/types";

export const exerciseTypeLabels: Record<ExerciseType, string> = {
  direct_manipulation: "Direct manipulation",
  multiple_choice: "Multiple choice",
  recognition: "Recognition",
  spelling: "Spelling",
};

type ExerciseStageProps = {
  disabled?: boolean;
  exercise: Exercise;
  onResponseChange: (response: ExerciseResponse | null) => void;
  /** Presentation data for the exercise, or `null` when none exists. */
  presentation: ExercisePresentation | null;
  response: ExerciseResponse | null;
};

/**
 * The interaction area of the exercise player.
 *
 * This is the seam between the player shell and the exercise renderers: it picks the renderer for the exercise's
 * type and passes the learner's response up. It does not evaluate anything.
 */
export function ExerciseStage({ disabled, exercise, onResponseChange, presentation, response }: ExerciseStageProps) {
  if (!presentation || presentation.type !== exercise.type) {
    return (
      <div className="border border-dashed border-border bg-muted/40 p-5" data-exercise-type={exercise.type}>
        <p className="text-sm font-medium">This exercise is not available yet.</p>
        <p className="mt-1 text-sm text-muted-foreground">You can continue to the next one.</p>
      </div>
    );
  }

  return (
    <div data-exercise-type={exercise.type}>
      {(() => {
        switch (presentation.type) {
          case "recognition":
            return (
              <RecognitionRenderer
                disabled={disabled}
                onChange={onResponseChange}
                presentation={presentation}
                value={response?.type === "recognition" ? response : null}
              />
            );
          case "multiple_choice":
            return (
              <MultipleChoiceRenderer
                disabled={disabled}
                onChange={onResponseChange}
                presentation={presentation}
                value={response?.type === "multiple_choice" ? response : null}
              />
            );
          case "spelling":
            return (
              <SpellingRenderer
                disabled={disabled}
                onChange={onResponseChange}
                presentation={presentation}
                value={response?.type === "spelling" ? response : null}
              />
            );
          case "direct_manipulation":
            return (
              <DirectManipulationRenderer
                disabled={disabled}
                onChange={onResponseChange}
                presentation={presentation}
                value={response?.type === "direct_manipulation" ? response : null}
              />
            );
        }
      })()}
    </div>
  );
}
