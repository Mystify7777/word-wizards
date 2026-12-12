import { cookies } from "next/headers";
import { cache } from "react";

import {
  fitsInCookie,
  LESSON_COMPLETION_MAX_AGE_SECONDS,
  lessonCompletionCookieName,
  parseCompletedLessonIds,
  serializeCompletedLessonIds,
} from "@/lib/learner/lesson-completion-cookie";
import { createClient } from "@/lib/supabase/server";

/**
 * The signed-in learner's id, or `null` when nobody is signed in. Looked up once per request.
 *
 * This is the only place identity comes from: the authenticated session, never a value the caller supplies.
 */
export const getCurrentLearnerId = cache(async (): Promise<string | null> => {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  return user?.id ?? null;
});

/**
 * Lessons the current learner has completed in this browser (mock state, see DOCS/mock-progress-state.md).
 *
 * Empty when nobody is signed in. A cookie written for another account is never read, because each learner has
 * their own cookie name.
 */
export const getCompletedLessonIds = cache(async (): Promise<ReadonlySet<string>> => {
  const learnerId = await getCurrentLearnerId();
  const cookieName = learnerId ? lessonCompletionCookieName(learnerId) : null;

  if (!cookieName) {
    return new Set();
  }

  const jar = await cookies();

  return new Set(parseCompletedLessonIds(jar.get(cookieName)?.value));
});

/**
 * Records a lesson as completed for the current learner. Calling it again for the same lesson changes nothing.
 * Returns `false`, writing nothing, if the learner id is unusable or the result would be too large for a cookie.
 * Only valid in a server action or route handler, where cookies can be written.
 */
export async function recordLessonCompletion(learnerId: string, lessonId: string): Promise<boolean> {
  const cookieName = lessonCompletionCookieName(learnerId);

  if (!cookieName) {
    return false;
  }

  const jar = await cookies();
  const completed = new Set(parseCompletedLessonIds(jar.get(cookieName)?.value));

  completed.add(lessonId);

  const value = serializeCompletedLessonIds(completed);

  // Check before writing: a cookie over the size limit would be silently dropped by the browser.
  if (!fitsInCookie(value)) {
    return false;
  }

  jar.set(cookieName, value, {
    httpOnly: true,
    maxAge: LESSON_COMPLETION_MAX_AGE_SECONDS,
    path: "/",
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
  });

  return true;
}
