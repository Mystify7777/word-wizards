import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { checkExercise } from "@/lib/learning/actions";
import { MAX_IDENTIFIER_LENGTH, MAX_RESPONSE_TEXT_LENGTH } from "@/lib/learning/response";
import { createClient } from "@/lib/supabase/server";
import { mockExerciseSolutions } from "./mock-content";
import type { ExerciseSolution } from "./types";

// Only the Supabase client is replaced. Authentication handling, input validation, the service and the evaluator are
// all the real code.
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const CANNOT_CHECK = "This exercise can't be checked right now.";
const NOT_SIGNED_IN = "You are not signed in.";

function signInAs(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

const spelling = {
  exerciseId: "animal-names-spelling",
  lessonId: "animal-names",
  response: { text: "dog", type: "spelling" },
} as const;

const tiles = (tileIds: unknown[]) => ({
  exerciseId: "describing-animals-manipulation",
  lessonId: "describing-animals",
  response: { tileIds, type: "direct_manipulation" },
});

let solutionsBackup: ExerciseSolution[];

beforeEach(() => {
  solutionsBackup = [...mockExerciseSolutions];
  signInAs({ id: "learner-1" });
});

afterEach(() => {
  mockExerciseSolutions.splice(0, mockExerciseSolutions.length, ...solutionsBackup);
});

describe("checkExercise authentication", () => {
  it("refuses a signed-out user without evaluating anything", async () => {
    signInAs(null);

    expect(await checkExercise(spelling)).toEqual({ error: NOT_SIGNED_IN, ok: false });
  });

  it("does not reveal answers to a signed-out user, even for a wrong answer", async () => {
    signInAs(null);

    const result = await checkExercise({ ...spelling, response: { text: "cat", type: "spelling" } });

    expect(JSON.stringify(result)).not.toContain("dog");
  });

  it("reports the authentication problem before validating the input", async () => {
    signInAs(null);

    expect(await checkExercise("garbage" as never)).toEqual({ error: NOT_SIGNED_IN, ok: false });
  });

  it("evaluates a signed-in user's correct answer", async () => {
    const result = await checkExercise(spelling);

    expect(result.ok && result.evaluation.correct).toBe(true);
  });

  it("returns the expected answer and explanation for a wrong answer, and nothing else", async () => {
    const result = await checkExercise({ ...spelling, response: { text: "cat", type: "spelling" } });

    expect(result.ok).toBe(true);

    if (result.ok) {
      expect(result.evaluation.correct).toBe(false);
      expect(result.evaluation.expected).toBe("dog");
      expect(Object.keys(result.evaluation).sort()).toEqual(["correct", "expected", "explanation"]);
    }
  });
});

describe("checkExercise input validation", () => {
  const long = (length: number) => "a".repeat(length);

  it.each([
    ["null input", null],
    ["string input", "x"],
    ["array input", []],
    ["an empty object", {}],
    ["a missing exerciseId", { lessonId: "animal-names", response: spelling.response }],
    ["a missing lessonId", { exerciseId: spelling.exerciseId, response: spelling.response }],
    ["a missing response", { exerciseId: spelling.exerciseId, lessonId: spelling.lessonId }],
    ["an empty exerciseId", { ...spelling, exerciseId: "" }],
    ["a whitespace-only exerciseId", { ...spelling, exerciseId: "   " }],
    ["an empty lessonId", { ...spelling, lessonId: "" }],
    ["a numeric exerciseId", { ...spelling, exerciseId: 5 }],
    ["an over-long exerciseId", { ...spelling, exerciseId: long(MAX_IDENTIFIER_LENGTH + 1) }],
    ["an over-long lessonId", { ...spelling, lessonId: long(MAX_IDENTIFIER_LENGTH + 1) }],
    ["a 1 MB exerciseId", { ...spelling, exerciseId: long(1_000_000) }],
    ["blank spelling text", { ...spelling, response: { text: "   ", type: "spelling" } }],
    ["empty spelling text", { ...spelling, response: { text: "", type: "spelling" } }],
    [
      "over-long spelling text",
      { ...spelling, response: { text: long(MAX_RESPONSE_TEXT_LENGTH + 1), type: "spelling" } },
    ],
    ["non-string spelling text", { ...spelling, response: { text: 42, type: "spelling" } }],
    ["an unknown response type", { ...spelling, response: { text: "x", type: "essay" } }],
    [
      "an empty option id",
      {
        exerciseId: "animal-names-recognition",
        lessonId: "animal-names",
        response: { optionId: "", type: "recognition" },
      },
    ],
    [
      "a whitespace option id",
      {
        exerciseId: "animal-names-recognition",
        lessonId: "animal-names",
        response: { optionId: "  ", type: "recognition" },
      },
    ],
    ["no tiles", tiles([])],
    ["51 tiles", tiles(new Array(51).fill("the"))],
    ["an over-long tile id", tiles([long(MAX_IDENTIFIER_LENGTH + 1)])],
    ["an empty tile id", tiles(["the", ""])],
    ["a whitespace tile id", tiles(["the", " "])],
    ["a non-string tile id", tiles([1])],
  ])("rejects %s with the generic error", async (_name, input) => {
    expect(await checkExercise(input as never)).toEqual({ error: CANNOT_CHECK, ok: false });
  });

  it("accepts values exactly at the limits", async () => {
    const result = await checkExercise({
      ...spelling,
      response: { text: long(MAX_RESPONSE_TEXT_LENGTH), type: "spelling" },
    });

    expect(result.ok).toBe(true);
  });
});

describe("checkExercise requests that cannot be answered", () => {
  it.each([
    ["an unknown exercise", { ...spelling, exerciseId: "does-not-exist" }],
    ["an exercise from a different lesson", { ...spelling, lessonId: "meeting-people" }],
    ["a response of the wrong type", { ...spelling, response: { optionId: "dog", type: "recognition" } }],
  ])("returns the generic error for %s", async (_name, input) => {
    expect(await checkExercise(input as never)).toEqual({ error: CANNOT_CHECK, ok: false });
  });

  it("returns the generic error, and leaks nothing, when the exercise has no solution", async () => {
    mockExerciseSolutions.splice(
      mockExerciseSolutions.findIndex((solution) => solution.exerciseId === "animal-names-spelling"),
      1,
    );

    const result = await checkExercise(spelling);

    expect(result).toEqual({ error: CANNOT_CHECK, ok: false });
    expect(JSON.stringify(result)).not.toContain("dog");
  });

  it("returns the generic error, never a blank expected answer, for an inconsistent solution", async () => {
    const index = mockExerciseSolutions.findIndex((solution) => solution.exerciseId === "animal-sounds-choice");

    mockExerciseSolutions[index] = { ...mockExerciseSolutions[index], optionId: "ghost" } as ExerciseSolution;

    expect(
      await checkExercise({
        exerciseId: "animal-sounds-choice",
        lessonId: "animal-sounds",
        response: { optionId: "cow", type: "multiple_choice" },
      }),
    ).toEqual({ error: CANNOT_CHECK, ok: false });
  });
});
