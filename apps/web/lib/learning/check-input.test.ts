import { describe, expect, it } from "vitest";

import { parseCheckExerciseInput } from "./check-input";
import { MAX_IDENTIFIER_LENGTH } from "./response";

const valid = {
  exerciseId: "animal-names-spelling",
  lessonId: "animal-names",
  response: { text: "dog", type: "spelling" },
} as const;

describe("parseCheckExerciseInput", () => {
  it("returns well-formed input", () => {
    expect(parseCheckExerciseInput(valid)).toEqual(valid);
  });

  it("drops unknown properties", () => {
    expect(parseCheckExerciseInput({ ...valid, admin: true })).toEqual(valid);
  });

  it.each([
    ["null", null],
    ["a string", "x"],
    ["an array", []],
    ["an empty object", {}],
    ["a missing exerciseId", { lessonId: valid.lessonId, response: valid.response }],
    ["a missing lessonId", { exerciseId: valid.exerciseId, response: valid.response }],
    ["a missing response", { exerciseId: valid.exerciseId, lessonId: valid.lessonId }],
    ["an empty exerciseId", { ...valid, exerciseId: "" }],
    ["a whitespace-only exerciseId", { ...valid, exerciseId: "   " }],
    ["a whitespace-only lessonId", { ...valid, lessonId: "\t" }],
    ["a numeric exerciseId", { ...valid, exerciseId: 5 }],
    ["an over-long exerciseId", { ...valid, exerciseId: "a".repeat(MAX_IDENTIFIER_LENGTH + 1) }],
    ["a huge lessonId", { ...valid, lessonId: "a".repeat(1_000_000) }],
    ["a malformed response", { ...valid, response: { type: "essay" } }],
  ])("returns null for %s", (_name, input) => {
    expect(parseCheckExerciseInput(input)).toBeNull();
  });
});
