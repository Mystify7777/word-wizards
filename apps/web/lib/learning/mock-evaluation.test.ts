import { describe, expect, it } from "vitest";

import { mockExercisePresentations, mockExerciseSolutions } from "./mock-content";
import { evaluateExerciseResponse, isExerciseContentConsistent, normalizeText } from "./mock-evaluation";
import type { ExerciseResponse } from "./response";
import type { ExercisePresentation, ExerciseSolution } from "./types";

function presentationFor(exerciseId: string): ExercisePresentation {
  const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === exerciseId);

  if (!presentation) {
    throw new Error(`No presentation for ${exerciseId}`);
  }

  return structuredClone(presentation);
}

function solutionFor(exerciseId: string): ExerciseSolution {
  const solution = mockExerciseSolutions.find((candidate) => candidate.exerciseId === exerciseId);

  if (!solution) {
    throw new Error(`No solution for ${exerciseId}`);
  }

  return structuredClone(solution);
}

function correctResponse(solution: ExerciseSolution): ExerciseResponse {
  switch (solution.type) {
    case "spelling":
      return { text: solution.accepted[0] ?? "", type: "spelling" };
    case "direct_manipulation":
      return { tileIds: solution.tileIds, type: "direct_manipulation" };
    default:
      return { optionId: solution.optionId, type: solution.type };
  }
}

function wrongResponse(presentation: ExercisePresentation, solution: ExerciseSolution): ExerciseResponse {
  switch (presentation.type) {
    case "spelling":
      return { text: "zzz", type: "spelling" };
    case "direct_manipulation":
      return {
        tileIds: solution.type === "direct_manipulation" ? [...solution.tileIds].reverse() : [],
        type: "direct_manipulation",
      };
    default: {
      const correctId = solution.type === "recognition" || solution.type === "multiple_choice" ? solution.optionId : "";
      const other = presentation.options.find((option) => option.id !== correctId);

      return { optionId: other?.id ?? "", type: presentation.type };
    }
  }
}

describe("normalizeText", () => {
  it("lowercases, trims and collapses whitespace", () => {
    expect(normalizeText("  A   b\tC ")).toBe("a b c");
  });
});

describe("evaluateExerciseResponse", () => {
  describe.each(mockExercisePresentations.map((presentation) => [presentation.exerciseId, presentation] as const))(
    "%s",
    (exerciseId, presentation) => {
      const solution = solutionFor(exerciseId);

      it("accepts the correct response and explains it", () => {
        const evaluation = evaluateExerciseResponse(presentation, solution, correctResponse(solution));

        expect(evaluation?.correct).toBe(true);
        expect(evaluation?.expected).not.toBe("");
        expect(evaluation?.explanation).not.toBe("");
      });

      it("rejects a wrong response and still shows the expected answer", () => {
        const evaluation = evaluateExerciseResponse(presentation, solution, wrongResponse(presentation, solution));

        expect(evaluation?.correct).toBe(false);
        expect(evaluation?.expected).not.toBe("");
      });
    },
  );

  describe("spelling", () => {
    const presentation = presentationFor("animal-names-spelling");
    const solution = solutionFor("animal-names-spelling");
    const check = (text: string) =>
      evaluateExerciseResponse(presentation, solution, { text, type: "spelling" })?.correct;

    it("ignores case and surrounding or repeated whitespace", () => {
      expect(check("dog")).toBe(true);
      expect(check("Dog")).toBe(true);
      expect(check("  DOG ")).toBe(true);
    });

    it("rejects near misses", () => {
      expect(check("dogs")).toBe(false);
      expect(check("do g")).toBe(false);
      expect(check("god")).toBe(false);
    });
  });

  describe("direct manipulation", () => {
    const presentation = presentationFor("describing-animals-manipulation");
    const solution = solutionFor("describing-animals-manipulation");
    const check = (tileIds: string[]) =>
      evaluateExerciseResponse(presentation, solution, { tileIds, type: "direct_manipulation" });

    it("requires the exact order", () => {
      expect(check(["the", "elephant", "is", "big"])?.correct).toBe(true);
      expect(check(["elephant", "the", "is", "big"])?.correct).toBe(false);
    });

    it("rejects missing and extra tiles", () => {
      expect(check(["the", "elephant", "is"])?.correct).toBe(false);
      expect(check(["the", "elephant", "is", "big", "big"])?.correct).toBe(false);
    });

    it("reports the expected answer as a readable sentence", () => {
      expect(check(["big"])?.expected).toBe("The elephant is big");
    });
  });

  describe("mismatched inputs", () => {
    it("returns null when the response type does not match the exercise", () => {
      const presentation = presentationFor("animal-names-spelling");
      const solution = solutionFor("animal-names-spelling");

      expect(evaluateExerciseResponse(presentation, solution, { optionId: "x", type: "recognition" })).toBeNull();
    });

    it("returns null when the solution type does not match the exercise", () => {
      const presentation = presentationFor("animal-names-spelling");
      const solution = solutionFor("animal-sounds-choice");

      expect(evaluateExerciseResponse(presentation, solution, { text: "a", type: "spelling" })).toBeNull();
    });
  });
});

describe("isExerciseContentConsistent", () => {
  it("accepts every mock exercise", () => {
    for (const presentation of mockExercisePresentations) {
      expect(isExerciseContentConsistent(presentation, solutionFor(presentation.exerciseId))).toBe(true);
    }
  });

  it("rejects a choice solution that points at an option the learner cannot see", () => {
    const solution = { ...solutionFor("animal-sounds-choice"), optionId: "ghost" } as ExerciseSolution;

    expect(isExerciseContentConsistent(presentationFor("animal-sounds-choice"), solution)).toBe(false);
  });

  it("rejects a choice presentation with duplicate option ids", () => {
    const presentation = presentationFor("animal-sounds-choice");

    if (presentation.type !== "multiple_choice") {
      throw new Error("expected a multiple choice fixture");
    }

    presentation.options[1] = { ...presentation.options[0], label: "Copy" } as (typeof presentation.options)[number];

    expect(isExerciseContentConsistent(presentation, solutionFor("animal-sounds-choice"))).toBe(false);
  });

  it("rejects a solution of the wrong type", () => {
    expect(
      isExerciseContentConsistent(presentationFor("animal-names-recognition"), solutionFor("animal-names-spelling")),
    ).toBe(false);
  });

  it.each([
    ["no accepted answers", []],
    ["a blank accepted answer", ["  "]],
  ])("rejects a spelling solution with %s", (_name, accepted) => {
    const solution = { ...solutionFor("animal-names-spelling"), accepted } as ExerciseSolution;

    expect(isExerciseContentConsistent(presentationFor("animal-names-spelling"), solution)).toBe(false);
  });

  it.each([
    ["an unknown tile", ["the", "ghost"]],
    ["a repeated tile", ["the", "the"]],
    ["no tiles", []],
  ])("rejects a direct manipulation solution with %s", (_name, tileIds) => {
    const solution = { ...solutionFor("describing-animals-manipulation"), tileIds } as ExerciseSolution;

    expect(isExerciseContentConsistent(presentationFor("describing-animals-manipulation"), solution)).toBe(false);
  });

  it("makes the evaluator return null instead of an empty expected answer", () => {
    const presentation = presentationFor("animal-sounds-choice");
    const solution = { ...solutionFor("animal-sounds-choice"), optionId: "ghost" } as ExerciseSolution;

    expect(evaluateExerciseResponse(presentation, solution, { optionId: "cow", type: "multiple_choice" })).toBeNull();
  });
});
