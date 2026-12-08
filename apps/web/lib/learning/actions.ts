"use server";

import { type CheckExerciseInput, parseCheckExerciseInput } from "@/lib/learning/check-input";
import { checkExerciseResponse } from "@/lib/learning/service";
import type { ExerciseCheckResult } from "@/lib/learning/types";
import { createClient } from "@/lib/supabase/server";

const CANNOT_CHECK_ERROR = "This exercise can't be checked right now.";

/**
 * Checks a learner's response on the server so expected answers never reach the client.
 *
 * The argument crosses a network boundary, so it is validated here rather than trusted.
 */
export async function checkExercise(input: CheckExerciseInput): Promise<ExerciseCheckResult> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();

  if (!user) {
    return { error: "You are not signed in.", ok: false };
  }

  const parsed = parseCheckExerciseInput(input);

  if (!parsed) {
    return { error: CANNOT_CHECK_ERROR, ok: false };
  }

  const evaluation = await checkExerciseResponse(parsed.lessonId, parsed.exerciseId, parsed.response);

  if (!evaluation) {
    return { error: CANNOT_CHECK_ERROR, ok: false };
  }

  return { evaluation, ok: true };
}
