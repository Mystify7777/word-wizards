import type { LessonProgress } from "./types";

/**
 * The rounded mean of some percentages, or 0 when there are none.
 *
 * The result is only 100 when every input is 100. Rounding would otherwise turn an average such as 99.5 into 100 and
 * report something as finished while part of it is not.
 */
export function averageProgress(percentages: number[]): number {
  if (percentages.length === 0) {
    return 0;
  }

  const rounded = Math.round(percentages.reduce((total, percentage) => total + percentage, 0) / percentages.length);

  return rounded >= 100 && percentages.some((percentage) => percentage < 100) ? 99 : rounded;
}

/**
 * A theme's progress is the average progress of its lessons, so a theme only reaches 100% when every lesson does.
 * It is derived from lesson state and never stored.
 */
export function deriveThemeProgress(lessonProgress: LessonProgress[]): number {
  return averageProgress(lessonProgress.map((progress) => progress.progress));
}
