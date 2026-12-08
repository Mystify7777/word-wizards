import type { ExerciseResponse } from "./response";
import type { ExerciseEvaluation, ExercisePresentation, ExerciseSolution } from "./types";

/** Lowercase, trim and collapse whitespace so spelling checks ignore case and stray spaces. */
export function normalizeText(text: string): string {
  return text.trim().toLowerCase().replace(/\s+/g, " ");
}

function sameSequence(a: string[], b: string[]): boolean {
  return a.length === b.length && a.every((value, index) => value === b[index]);
}

function hasUniqueIds(items: { id: string }[]): boolean {
  return new Set(items.map((item) => item.id)).size === items.length;
}

/**
 * Whether a presentation and a solution describe the same, answerable exercise.
 *
 * This is the one definition of "checkable" content: the solution must be of the same type and must only refer to
 * options or tiles that the learner can actually see.
 */
export function isExerciseContentConsistent(presentation: ExercisePresentation, solution: ExerciseSolution): boolean {
  switch (presentation.type) {
    case "recognition":
    case "multiple_choice":
      return (
        solution.type === presentation.type &&
        hasUniqueIds(presentation.options) &&
        presentation.options.some((option) => option.id === solution.optionId)
      );
    case "spelling":
      return (
        solution.type === "spelling" &&
        solution.accepted.length > 0 &&
        solution.accepted.every((accepted) => normalizeText(accepted).length > 0)
      );
    case "direct_manipulation": {
      if (solution.type !== "direct_manipulation") {
        return false;
      }

      const tileIds = new Set(presentation.tiles.map((tile) => tile.id));

      return (
        hasUniqueIds(presentation.tiles) &&
        solution.tileIds.length > 0 &&
        new Set(solution.tileIds).size === solution.tileIds.length &&
        solution.tileIds.every((id) => tileIds.has(id))
      );
    }
  }
}

/**
 * Deterministic mock evaluation: compares a response with the expected solution.
 *
 * Returns `null` when the exercise content is inconsistent or the response is of a different type, which means the
 * inputs do not belong together rather than that the learner was wrong.
 */
export function evaluateExerciseResponse(
  presentation: ExercisePresentation,
  solution: ExerciseSolution,
  response: ExerciseResponse,
): ExerciseEvaluation | null {
  if (!isExerciseContentConsistent(presentation, solution) || response.type !== presentation.type) {
    return null;
  }

  // The checks above guarantee the lookups below succeed. They still return `null` instead of falling back to an
  // empty string, so inconsistent data can never produce a blank "expected answer".
  switch (presentation.type) {
    case "recognition":
    case "multiple_choice": {
      if (solution.type !== presentation.type || response.type !== presentation.type) {
        return null;
      }

      const expected = presentation.options.find((option) => option.id === solution.optionId);

      return expected
        ? {
            correct: response.optionId === solution.optionId,
            expected: expected.label,
            explanation: solution.explanation,
          }
        : null;
    }
    case "spelling": {
      if (solution.type !== "spelling" || response.type !== "spelling") {
        return null;
      }

      const [expected] = solution.accepted;
      const given = normalizeText(response.text);

      return expected
        ? {
            correct: solution.accepted.some((accepted) => normalizeText(accepted) === given),
            expected,
            explanation: solution.explanation,
          }
        : null;
    }
    case "direct_manipulation": {
      if (solution.type !== "direct_manipulation" || response.type !== "direct_manipulation") {
        return null;
      }

      const labelById = new Map(presentation.tiles.map((tile) => [tile.id, tile.label]));
      const expectedLabels: string[] = [];

      for (const id of solution.tileIds) {
        const label = labelById.get(id);

        if (label === undefined) {
          return null;
        }

        expectedLabels.push(label);
      }

      return {
        correct: sameSequence(response.tileIds, solution.tileIds),
        expected: expectedLabels.join(" "),
        explanation: solution.explanation,
      };
    }
  }
}
