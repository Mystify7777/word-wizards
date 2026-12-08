import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ExerciseStage } from "@/components/learner/player/exercise-stage";
import { exerciseFor, presentationFor } from "@/components/learner/player/test-utils";

const noop = () => {};

describe("ExerciseStage", () => {
  it.each([
    ["recognition", "animal-names-recognition"],
    ["multiple_choice", "animal-sounds-choice"],
    ["spelling", "animal-names-spelling"],
    ["direct_manipulation", "describing-animals-manipulation"],
  ])("renders the %s renderer", (type, exerciseId) => {
    const { container } = render(
      <ExerciseStage
        exercise={exerciseFor(exerciseId)}
        onResponseChange={noop}
        presentation={presentationFor(exerciseId)}
        response={null}
      />,
    );

    expect(container.querySelector(`[data-exercise-type="${type}"]`)).toBeTruthy();
    expect(screen.queryByText("This exercise is not available yet.")).toBeNull();
  });

  it("explains that an exercise without a presentation is unavailable", () => {
    render(
      <ExerciseStage
        exercise={exerciseFor("animal-names-spelling")}
        onResponseChange={noop}
        presentation={null}
        response={null}
      />,
    );

    expect(screen.getByText("This exercise is not available yet.")).toBeTruthy();
    expect(screen.getByText("You can continue to the next one.")).toBeTruthy();
  });

  it("treats a presentation of the wrong type as unavailable instead of rendering it", () => {
    render(
      <ExerciseStage
        exercise={exerciseFor("animal-names-spelling")}
        onResponseChange={noop}
        presentation={presentationFor("animal-names-recognition")}
        response={null}
      />,
    );

    expect(screen.getByText("This exercise is not available yet.")).toBeTruthy();
    expect(screen.queryByRole("radio")).toBeNull();
  });
});
