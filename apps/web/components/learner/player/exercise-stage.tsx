import type { Exercise, ExerciseType } from "@/lib/learning/types";

export const exerciseTypeLabels: Record<ExerciseType, string> = {
  direct_manipulation: "Direct manipulation",
  multiple_choice: "Multiple choice",
  recognition: "Recognition",
  spelling: "Spelling",
};

/**
 * The interaction area of the exercise player.
 *
 * This is the single seam between the player shell and the exercise renderers: the shell hands over the current
 * exercise and renders whatever this returns. Per-type renderers replace the placeholder below.
 */
export function ExerciseStage({ exercise }: { exercise: Exercise }) {
  return (
    <div className="border border-dashed border-border bg-muted/40 p-5" data-exercise-type={exercise.type}>
      <p className="text-sm font-medium">{exerciseTypeLabels[exercise.type]} exercise</p>
      <p className="mt-1 text-sm text-muted-foreground">The interactive exercise will appear here.</p>
    </div>
  );
}
