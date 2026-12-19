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

/** What happened to the exercises of a lesson the learner reached the end of. */
export type ExerciseOutcomes = Record<SkipReason, number> & {
  /** Exercises the learner answered correctly. */
  passed: number;
};

export const NO_OUTCOMES: ExerciseOutcomes = { check_failed: 0, passed: 0, unavailable: 0 };

/**
 * Whether a finished lesson is recorded as completed. This is the only place that decides it.
 *
 * The rule was decided in review of the #70 pull request; the issue itself does not say what skipped exercises mean.
 *
 * - An exercise that was not available does not stop the lesson being completed. The learner never saw it, so it is
 *   not held against them.
 * - An exercise skipped because checking failed does. The learner chose to move on without a checked answer.
 * - At least one exercise must have been answered correctly, so a lesson in which nothing could be answered is never
 *   recorded as completed.
 *
 * To change the rule, change this function and its tests; the player and the completion screen follow it.
 */
export function isLessonCompleted(outcomes: ExerciseOutcomes): boolean {
  return outcomes.passed >= 1 && outcomes.check_failed === 0;
}
