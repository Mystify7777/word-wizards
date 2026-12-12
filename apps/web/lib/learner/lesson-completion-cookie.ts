/**
 * The format of the cookie that holds a learner's mock lesson completions.
 *
 * Pure functions only, so the format can be tested without a request. Reading and writing the cookie happens in
 * `lesson-completion.ts`. See DOCS/mock-progress-state.md for the lifetime and limitations.
 */

export const LESSON_COMPLETION_COOKIE_PREFIX = "ww_progress_";

/** The cookie lives for 30 days after the learner's most recent completion. */
export const LESSON_COMPLETION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

/**
 * The longest cookie value that is read or written, in bytes.
 *
 * Browsers refuse a cookie larger than 4,096 bytes counting its name, value and attributes. The name is at most 76
 * bytes and the attributes about 60, so a value of up to 3,500 bytes keeps the whole cookie safely under the limit.
 */
export const MAX_COOKIE_VALUE_BYTES = 3500;

const FORMAT_PREFIX = "v1:";
const LESSON_ID_PATTERN = /^[a-z0-9][a-z0-9-]{0,99}$/;
const LEARNER_ID_PATTERN = /^[A-Za-z0-9_-]{1,64}$/;

/** Lesson ids are lowercase slugs. Anything else is never stored. */
export function isLessonId(value: unknown): value is string {
  return typeof value === "string" && LESSON_ID_PATTERN.test(value);
}

/**
 * The cookie name for one learner, or `null` if their id is not safe to put in a cookie name.
 *
 * Each learner gets their own cookie, so two accounts in the same browser never see each other's progress.
 */
export function lessonCompletionCookieName(learnerId: string): string | null {
  return LEARNER_ID_PATTERN.test(learnerId) ? `${LESSON_COMPLETION_COOKIE_PREFIX}${learnerId}` : null;
}

/**
 * Reads a cookie value. Anything malformed is ignored rather than trusted.
 *
 * A value over the size limit is rejected before it is split, so an oversized or crafted value costs almost nothing
 * to refuse. It is rejected whole, never truncated.
 */
export function parseCompletedLessonIds(raw: string | undefined): string[] {
  // A string's length is never more than its size in bytes, so this never rejects a value that fits.
  if (!raw || raw.length > MAX_COOKIE_VALUE_BYTES || !raw.startsWith(FORMAT_PREFIX)) {
    return [];
  }

  return [...new Set(raw.slice(FORMAT_PREFIX.length).split(",").filter(isLessonId))];
}

export function serializeCompletedLessonIds(ids: Iterable<string>): string {
  return `${FORMAT_PREFIX}${[...new Set(ids)].filter(isLessonId).join(",")}`;
}

/** Whether a serialized value is small enough to be written to, and read back from, a cookie. */
export function fitsInCookie(value: string): boolean {
  return new TextEncoder().encode(value).length <= MAX_COOKIE_VALUE_BYTES;
}
