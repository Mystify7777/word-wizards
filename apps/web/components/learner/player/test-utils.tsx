import { useState } from "react";

import { ExerciseStage } from "@/components/learner/player/exercise-stage";
import { mockExercisePresentations } from "@/lib/learning/mock-content";
import { mockExercises } from "@/lib/learning/mock-data";
import type { ExerciseResponse } from "@/lib/learning/response";
import type { Exercise, ExercisePresentation } from "@/lib/learning/types";

export function exerciseFor(exerciseId: string): Exercise {
  const exercise = mockExercises.find((candidate) => candidate.id === exerciseId);

  if (!exercise) {
    throw new Error(`No exercise ${exerciseId}`);
  }

  return exercise;
}

export function presentationFor(exerciseId: string): ExercisePresentation {
  const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === exerciseId);

  if (!presentation) {
    throw new Error(`No presentation for ${exerciseId}`);
  }

  return presentation;
}

/** The text of the element an `aria-describedby` points at. */
export function describedBy(element: Element): string | undefined {
  const id = element.getAttribute("aria-describedby");

  return id ? (document.getElementById(id)?.textContent ?? undefined) : undefined;
}

type StageHarnessProps = {
  disabled?: boolean;
  exerciseId: string;
  onResponse?: (response: ExerciseResponse | null) => void;
};

/** Holds the response like the player does, so controlled renderers behave as they do in the app. */
export function StageHarness({ disabled, exerciseId, onResponse }: StageHarnessProps) {
  const [response, setResponse] = useState<ExerciseResponse | null>(null);

  return (
    <ExerciseStage
      disabled={disabled}
      exercise={exerciseFor(exerciseId)}
      onResponseChange={(next) => {
        onResponse?.(next);
        setResponse(next);
      }}
      presentation={presentationFor(exerciseId)}
      response={response}
    />
  );
}
