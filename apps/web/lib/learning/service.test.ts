import { afterEach, beforeEach, describe, expect, it } from "vitest";

import { mockExercisePresentations, mockExerciseSolutions } from "./mock-content";
import { mockExercises } from "./mock-data";
import { checkExerciseResponse, getExercisePresentation, getExercisePresentationsByLessonId } from "./service";
import type { ExercisePresentation, ExerciseSolution } from "./types";

const lessonIds = [...new Set(mockExercises.map((exercise) => exercise.lessonId))];

// The service reads module-level arrays, so tests that change them restore the originals afterwards.
let presentationsBackup: ExercisePresentation[];
let solutionsBackup: ExerciseSolution[];

beforeEach(() => {
  presentationsBackup = [...mockExercisePresentations];
  solutionsBackup = [...mockExerciseSolutions];
});

afterEach(() => {
  mockExercisePresentations.splice(0, mockExercisePresentations.length, ...presentationsBackup);
  mockExerciseSolutions.splice(0, mockExerciseSolutions.length, ...solutionsBackup);
});

function removeSolution(exerciseId: string) {
  const index = mockExerciseSolutions.findIndex((solution) => solution.exerciseId === exerciseId);

  mockExerciseSolutions.splice(index, 1);
}

function replaceSolution(exerciseId: string, change: Record<string, unknown>) {
  const index = mockExerciseSolutions.findIndex((solution) => solution.exerciseId === exerciseId);

  mockExerciseSolutions[index] = { ...mockExerciseSolutions[index], ...change } as ExerciseSolution;
}

async function servedIds(lessonId: string): Promise<string[]> {
  return (await getExercisePresentationsByLessonId(lessonId)).map((presentation) => presentation.exerciseId);
}

describe("getExercisePresentationsByLessonId", () => {
  it("serves a presentation for every published exercise, in exercise order", async () => {
    for (const lessonId of lessonIds) {
      const expected = mockExercises
        .filter((exercise) => exercise.lessonId === lessonId && exercise.status === "published")
        .sort((a, b) => a.order - b.order)
        .map((exercise) => exercise.id);

      expect(await servedIds(lessonId), lessonId).toEqual(expected);
    }
  });

  it("returns nothing for an unknown lesson", async () => {
    expect(await getExercisePresentationsByLessonId("nope")).toEqual([]);
  });

  it("omits an exercise that has a presentation but no solution, so the player can skip it", async () => {
    removeSolution("animal-names-spelling");

    expect(await servedIds("animal-names")).toEqual(["animal-names-recognition"]);
  });

  it("omits a presentation whose type does not match its exercise", async () => {
    const recognition = mockExercisePresentations.find((p) => p.exerciseId === "animal-names-recognition");
    const index = mockExercisePresentations.findIndex((p) => p.exerciseId === "animal-names-spelling");

    mockExercisePresentations[index] = { ...recognition, exerciseId: "animal-names-spelling" } as ExercisePresentation;

    expect(await servedIds("animal-names")).toEqual(["animal-names-recognition"]);
  });

  it.each([
    ["a choice solution pointing at a missing option", "animal-sounds-choice", { optionId: "ghost" }, "animal-sounds"],
    [
      "a tile solution with an unknown tile",
      "describing-animals-manipulation",
      { tileIds: ["the", "ghost"] },
      "describing-animals",
    ],
    [
      "a tile solution with a repeated tile",
      "describing-animals-manipulation",
      { tileIds: ["the", "the"] },
      "describing-animals",
    ],
    ["a spelling solution with no accepted answers", "animal-names-spelling", { accepted: [] }, "animal-names"],
    ["a spelling solution with a blank answer", "animal-names-spelling", { accepted: ["  "] }, "animal-names"],
  ])("omits an exercise with %s", async (_name, exerciseId, change, lessonId) => {
    replaceSolution(exerciseId, change);

    expect(await servedIds(lessonId)).not.toContain(exerciseId);
  });
});

describe("getExercisePresentation", () => {
  it("returns the presentation for an exercise in its lesson", async () => {
    expect((await getExercisePresentation("animal-names", "animal-names-spelling"))?.type).toBe("spelling");
  });

  it("returns null for an unknown exercise or one from another lesson", async () => {
    expect(await getExercisePresentation("animal-names", "nope")).toBeNull();
    expect(await getExercisePresentation("meeting-people", "animal-names-spelling")).toBeNull();
  });
});

describe("checkExerciseResponse", () => {
  const dog = { text: "dog", type: "spelling" } as const;

  it("evaluates a response to a checkable exercise", async () => {
    expect((await checkExerciseResponse("animal-names", "animal-names-spelling", dog))?.correct).toBe(true);
    expect(
      (await checkExerciseResponse("animal-names", "animal-names-spelling", { text: "cat", type: "spelling" }))
        ?.correct,
    ).toBe(false);
  });

  it.each([
    ["an unknown exercise", "animal-names", "nope"],
    ["an unknown lesson", "nope", "animal-names-spelling"],
    ["an exercise from a different lesson", "meeting-people", "animal-names-spelling"],
  ])("returns null for %s", async (_name, lessonId, exerciseId) => {
    expect(await checkExerciseResponse(lessonId, exerciseId, dog)).toBeNull();
  });

  it("returns null when the response is of the wrong type", async () => {
    expect(
      await checkExerciseResponse("animal-names", "animal-names-spelling", { optionId: "dog", type: "recognition" }),
    ).toBeNull();
  });

  it("returns null when the exercise has no solution", async () => {
    removeSolution("animal-names-spelling");

    expect(await checkExerciseResponse("animal-names", "animal-names-spelling", dog)).toBeNull();
  });

  it("returns null when the solution is inconsistent with the presentation", async () => {
    replaceSolution("animal-sounds-choice", { optionId: "ghost" });

    expect(
      await checkExerciseResponse("animal-sounds", "animal-sounds-choice", {
        optionId: "cow",
        type: "multiple_choice",
      }),
    ).toBeNull();
  });
});
