import { describe, expect, it } from "vitest";

import { isExerciseResponse, isValidIdentifier, MAX_IDENTIFIER_LENGTH, MAX_RESPONSE_TEXT_LENGTH } from "./response";

const repeat = (length: number) => "a".repeat(length);

describe("isValidIdentifier", () => {
  it("accepts a normal identifier and one at the maximum length", () => {
    expect(isValidIdentifier("cat")).toBe(true);
    expect(isValidIdentifier(repeat(MAX_IDENTIFIER_LENGTH))).toBe(true);
  });

  it.each([
    ["an empty string", ""],
    ["spaces only", "   "],
    ["a tab and newline", "\t\n"],
    ["a string over the limit", repeat(MAX_IDENTIFIER_LENGTH + 1)],
    ["null", null],
    ["undefined", undefined],
    ["a number", 5],
    ["an object", {}],
  ])("rejects %s", (_name, value) => {
    expect(isValidIdentifier(value)).toBe(false);
  });
});

describe("isExerciseResponse", () => {
  it("accepts each response shape", () => {
    expect(isExerciseResponse({ optionId: "cat", type: "recognition" })).toBe(true);
    expect(isExerciseResponse({ optionId: "cow", type: "multiple_choice" })).toBe(true);
    expect(isExerciseResponse({ text: "dog", type: "spelling" })).toBe(true);
    expect(isExerciseResponse({ tileIds: ["the", "elephant"], type: "direct_manipulation" })).toBe(true);
  });

  it("accepts values exactly at the limits", () => {
    expect(isExerciseResponse({ text: repeat(MAX_RESPONSE_TEXT_LENGTH), type: "spelling" })).toBe(true);
    expect(isExerciseResponse({ optionId: repeat(MAX_IDENTIFIER_LENGTH), type: "recognition" })).toBe(true);
    expect(isExerciseResponse({ tileIds: new Array(50).fill("a"), type: "direct_manipulation" })).toBe(true);
  });

  it.each([
    ["null", null],
    ["a string", "x"],
    ["an empty object", {}],
    ["an unknown type", { text: "x", type: "essay" }],
    ["a spelling response without text", { type: "spelling" }],
    ["spelling text that is not a string", { text: 5, type: "spelling" }],
    ["blank spelling text", { text: "   ", type: "spelling" }],
    ["empty spelling text", { text: "", type: "spelling" }],
    ["over-long spelling text", { text: repeat(MAX_RESPONSE_TEXT_LENGTH + 1), type: "spelling" }],
    ["a choice without an option id", { type: "recognition" }],
    ["an empty option id", { optionId: "", type: "recognition" }],
    ["a whitespace-only option id", { optionId: "  ", type: "multiple_choice" }],
    ["an over-long option id", { optionId: repeat(MAX_IDENTIFIER_LENGTH + 1), type: "recognition" }],
    ["tile ids that are not an array", { tileIds: "ab", type: "direct_manipulation" }],
    ["no tiles", { tileIds: [], type: "direct_manipulation" }],
    ["too many tiles", { tileIds: new Array(51).fill("a"), type: "direct_manipulation" }],
    ["a non-string tile id", { tileIds: [1], type: "direct_manipulation" }],
    ["an empty tile id", { tileIds: ["the", ""], type: "direct_manipulation" }],
    ["a whitespace-only tile id", { tileIds: ["the", " "], type: "direct_manipulation" }],
    ["an over-long tile id", { tileIds: [repeat(MAX_IDENTIFIER_LENGTH + 1)], type: "direct_manipulation" }],
  ])("rejects %s", (_name, value) => {
    expect(isExerciseResponse(value)).toBe(false);
  });
});
