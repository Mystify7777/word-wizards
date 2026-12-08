import { describe, expect, it } from "vitest";

import { mockExercisePresentations, mockExerciseSolutions } from "./mock-content";
import { mockExercises } from "./mock-data";
import { isExerciseContentConsistent } from "./mock-evaluation";

const publishedExercises = mockExercises.filter((exercise) => exercise.status === "published");

function collectKeys(value: unknown, keys = new Set<string>()): Set<string> {
  if (Array.isArray(value)) {
    for (const item of value) {
      collectKeys(item, keys);
    }
  } else if (typeof value === "object" && value !== null) {
    for (const [key, child] of Object.entries(value)) {
      keys.add(key);
      collectKeys(child, keys);
    }
  }

  return keys;
}

describe("mock exercise content", () => {
  it("has exactly one presentation and one solution for every published exercise", () => {
    for (const exercise of publishedExercises) {
      expect(
        mockExercisePresentations.filter((p) => p.exerciseId === exercise.id),
        exercise.id,
      ).toHaveLength(1);
      expect(
        mockExerciseSolutions.filter((s) => s.exerciseId === exercise.id),
        exercise.id,
      ).toHaveLength(1);
    }
  });

  it("has no orphaned presentations or solutions", () => {
    const ids = new Set(mockExercises.map((exercise) => exercise.id));

    expect(mockExercisePresentations.filter((p) => !ids.has(p.exerciseId))).toEqual([]);
    expect(mockExerciseSolutions.filter((s) => !ids.has(s.exerciseId))).toEqual([]);
  });

  it("matches each exercise's type and is internally consistent", () => {
    for (const exercise of publishedExercises) {
      const presentation = mockExercisePresentations.find((p) => p.exerciseId === exercise.id);
      const solution = mockExerciseSolutions.find((s) => s.exerciseId === exercise.id);

      expect(presentation?.type, exercise.id).toBe(exercise.type);
      expect(presentation && solution && isExerciseContentConsistent(presentation, solution), exercise.id).toBe(true);
    }
  });

  it("never puts answers in the data sent to the client", () => {
    const forbidden = ["accepted", "answer", "correct", "expected", "explanation", "optionId", "solution", "tileIds"];
    const keys = collectKeys(mockExercisePresentations);

    expect(forbidden.filter((key) => keys.has(key))).toEqual([]);
  });
});

describe("recognition and spelling pictures", () => {
  const withVisuals = mockExercisePresentations.flatMap((presentation) =>
    "visual" in presentation && presentation.visual ? [{ presentation, visual: presentation.visual }] : [],
  );

  /** The words that would give the answer away if a description contained them. */
  function answerWords(exerciseId: string): string[] {
    const solution = mockExerciseSolutions.find((candidate) => candidate.exerciseId === exerciseId);
    const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === exerciseId);

    if (solution?.type === "spelling") {
      return solution.accepted;
    }

    if (solution && "optionId" in solution && presentation && "options" in presentation) {
      return presentation.options.filter((option) => option.id === solution.optionId).map((option) => option.label);
    }

    return [];
  }

  it("has pictures to check", () => {
    expect(withVisuals.length).toBeGreaterThan(0);
  });

  it("describes what each picture shows so a screen-reader user can solve the exercise", () => {
    for (const { presentation, visual } of withVisuals) {
      expect(visual.label.length, presentation.exerciseId).toBeGreaterThanOrEqual(30);
      expect(visual.label, presentation.exerciseId).not.toMatch(/^picture of/i);
    }
  });

  it("gives every picture its own description", () => {
    const labels = withVisuals.map(({ visual }) => visual.label);

    expect(new Set(labels).size).toBe(labels.length);
  });

  it("does not name the answer in the description", () => {
    for (const { presentation, visual } of withVisuals) {
      for (const word of answerWords(presentation.exerciseId)) {
        expect(visual.label.toLowerCase(), `${presentation.exerciseId} reveals "${word}"`).not.toMatch(
          new RegExp(`\\b${word.toLowerCase()}\\b`),
        );
      }
    }
  });
});
