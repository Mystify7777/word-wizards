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
 * A value over the size limit is rejected before it is split into ids, so an oversized or crafted value costs almost
 * nothing to refuse. It is rejected whole, never truncated. The limit is in UTF-8 bytes, as browsers count it.
 */
export function parseCompletedLessonIds(raw: string | undefined): string[] {
  if (!raw?.startsWith(FORMAT_PREFIX) || exceedsCookieLimit(raw)) {
    return [];
  }

  return [...new Set(raw.slice(FORMAT_PREFIX.length).split(",").filter(isLessonId))];
}

export function serializeCompletedLessonIds(ids: Iterable<string>): string {
  return `${FORMAT_PREFIX}${[...new Set(ids)].filter(isLessonId).join(",")}`;
}

/**
 * Whether a value is over the size limit, measured in UTF-8 bytes.
 *
 * A string's length in characters is never more than its size in bytes, so a string longer than the limit is
 * over it without being encoded. That keeps a huge value from being copied just to be refused. Anything shorter has
 * its exact byte size counted, because multibyte characters make it larger than its length suggests.
 */
function exceedsCookieLimit(value: string): boolean {
  return value.length > MAX_COOKIE_VALUE_BYTES || new TextEncoder().encode(value).length > MAX_COOKIE_VALUE_BYTES;
}

/** Whether a serialized value is small enough to be written to, and read back from, a cookie. */
export function fitsInCookie(value: string): boolean {
  return !exceedsCookieLimit(value);
}
