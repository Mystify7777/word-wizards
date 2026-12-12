/**
 * Why a learner moved past an exercise without a correct answer.
 *
 * The player has no skip that a learner can choose for no reason. Both ways of moving on exist because something
 * went wrong:
 *
 * - `unavailable`: the exercise could not be shown or checked, because its content is missing or inconsistent. The
 *   learner never had the chance to answer it.
 * - `check_failed`: the learner answered, checking failed, and the learner chose "Skip exercise".
 */
export type SkipReason = "unavailable" | "check_failed";

export type SkippedExercises = Record<SkipReason, number>;

export const NO_SKIPS: SkippedExercises = { check_failed: 0, unavailable: 0 };

export function totalSkipped(skipped: SkippedExercises): number {
  return skipped.unavailable + skipped.check_failed;
}

/**
 * Whether a finished lesson is recorded as completed. This is the only place that decides it.
 *
 * Neither #64 nor #70 says what skipped exercises mean for completion, so this is a product decision that has not been
 * confirmed. Until it is, any skipped exercise, whatever the reason, stops the lesson being recorded: a wrong
 * completion cannot be undone, while a missing one is fixed by replaying. To treat the reasons differently, change
 * this function and its tests; the player and the completion screen follow it.
 */
export function isLessonCompleted(skipped: SkippedExercises): boolean {
  return totalSkipped(skipped) === 0;
}
