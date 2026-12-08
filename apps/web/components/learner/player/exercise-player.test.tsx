import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExercisePlayer } from "@/components/learner/player/exercise-player";
import { mockExercisePresentations, mockExerciseSolutions } from "@/lib/learning/mock-content";
import { mockExercises } from "@/lib/learning/mock-data";
import { getExercisePresentationsByLessonId, getExercisesByLessonId } from "@/lib/learning/service";
import { createClient } from "@/lib/supabase/server";

// Only the Supabase client is replaced: the real server action, validation, service and evaluator run in these tests.
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

const lessonIds = [...new Set(mockExercises.map((exercise) => exercise.lessonId))];

function signInAs(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

/** How many checks have reached the server so far. */
const checksSent = () => vi.mocked(createClient).mock.calls.length;

async function renderLesson(lessonId: string, options: { withoutPresentationFor?: string } = {}) {
  const exercises = await getExercisesByLessonId(lessonId);
  const presentations = (await getExercisePresentationsByLessonId(lessonId)).filter(
    (presentation) => presentation.exerciseId !== options.withoutPresentationFor,
  );

  return render(
    <ExercisePlayer
      exercises={exercises}
      exitHref="/theme"
      exitLabel="Back to lessons"
      lessonTitle="Test lesson"
      lessonType="tutorial"
      presentations={presentations}
    />,
  );
}

const checkButton = () => screen.getByRole("button", { name: "Check answer" }) as HTMLButtonElement;
// The feedback region is named so it can be told apart from other live regions, such as a renderer's answer.
const statusRegion = () => screen.getByRole("status", { name: "Feedback" });
const isDisabled = (element: HTMLElement) => element.matches(":disabled");

beforeEach(() => {
  signInAs({ id: "learner-1" });
});

describe("ExercisePlayer layout", () => {
  it("starts on the first exercise with Check disabled and no way to skip ahead", async () => {
    await renderLesson("animal-names");

    expect(screen.getByText("Exercise 1 of 2")).toBeTruthy();
    expect(screen.getByText("Tutorial · Test lesson")).toBeTruthy();
    expect(isDisabled(checkButton())).toBe(true);
    expect(screen.queryByRole("button", { name: /Next exercise|Finish lesson/ })).toBeNull();
    expect(screen.getByText("Check your answer to see feedback.")).toBeTruthy();
  });

  it("exposes the position as a progressbar", async () => {
    await renderLesson("animal-names");

    const bar = screen.getByRole("progressbar");

    expect(bar.getAttribute("aria-valuenow")).toBe("1");
    expect(bar.getAttribute("aria-valuemax")).toBe("2");
    expect(bar.getAttribute("aria-valuetext")).toBe("Exercise 1 of 2");
  });

  it("always offers a way out", async () => {
    await renderLesson("animal-names");

    expect(screen.getByRole("link", { name: "Back to lessons" }).getAttribute("href")).toBe("/theme");
  });

  it("explains a lesson with no exercises", () => {
    render(
      <ExercisePlayer
        exercises={[]}
        exitHref="/theme"
        exitLabel="Back to lessons"
        lessonTitle="Empty"
        lessonType="lab"
        presentations={[]}
      />,
    );

    expect(screen.getByRole("heading", { name: "No exercises yet" })).toBeTruthy();
    expect(screen.getByText("Lab · Empty")).toBeTruthy();
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByRole("link", { name: "Back to lessons" })).toBeTruthy();
  });
});

describe("ExercisePlayer checking an answer", () => {
  it("enables Check once there is a response", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Dog" }));

    expect(isDisabled(checkButton())).toBe(false);
  });

  it("does nothing when submitted without a response", async () => {
    await renderLesson("animal-names");

    fireEvent.submit(document.querySelector("form") as HTMLFormElement);

    expect(checksSent()).toBe(0);
  });

  it("shows the expected answer and explanation for a wrong answer and stays on the exercise", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Dog" }));
    await user.click(checkButton());

    expect(await screen.findByText("Not quite")).toBeTruthy();
    expect(statusRegion().textContent).toContain("Expected answer: Cat");
    expect(statusRegion().textContent).toContain("The picture shows a cat.");
    expect(screen.getByText("Exercise 1 of 2")).toBeTruthy();
    expect(screen.queryByRole("button", { name: /Next exercise|Finish lesson/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Try again" })).toBeTruthy();
  });

  it("locks the inputs and moves focus to the feedback while a result is shown", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Dog" }));
    await user.click(checkButton());
    await screen.findByText("Not quite");

    expect(screen.getAllByRole("radio").every(isDisabled)).toBe(true);
    await waitFor(() => expect(document.activeElement).toBe(statusRegion()));
  });

  it("lets the learner retry without re-submitting, keeping their response", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Dog" }));
    await user.click(checkButton());
    await screen.findByText("Not quite");

    const sent = checksSent();

    await user.click(screen.getByRole("button", { name: "Try again" }));

    expect(checksSent()).toBe(sent);
    expect(screen.queryByText("Not quite")).toBeNull();
    expect(screen.getAllByRole("radio").every((radio) => !isDisabled(radio))).toBe(true);
    expect((screen.getByRole("radio", { name: "Dog" }) as HTMLInputElement).checked).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2 }));
  });

  it("shows no expected answer when the learner is correct, and unlocks Next", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());

    expect(await screen.findByText("Correct")).toBeTruthy();
    expect(statusRegion().textContent).not.toContain("Expected answer");
    expect(statusRegion().textContent).toContain("The picture shows a cat.");
    expect(screen.getByRole("button", { name: /Next exercise/ })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check answer" })).toBeNull();
  });

  it("moves to the next exercise with clean state, without sending another check", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");

    const sent = checksSent();

    await user.click(screen.getByRole("button", { name: /Next exercise/ }));

    expect(checksSent()).toBe(sent);
    expect(screen.getByText("Exercise 2 of 2")).toBeTruthy();
    expect((screen.getByLabelText("Your answer") as HTMLInputElement).value).toBe("");
    expect(isDisabled(checkButton())).toBe(true);
    expect(screen.queryByText("Correct")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("heading", { level: 2 }));
  });

  it("submits a typed answer with Enter, once, ignoring case and surrounding spaces", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));

    const sent = checksSent();

    await user.type(screen.getByLabelText("Your answer"), "  DOG {Enter}");

    expect(await screen.findByText("Correct")).toBeTruthy();
    expect(checksSent()).toBe(sent + 1);
  });

  it("sends only one check when submitted twice in a row", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await user.click(screen.getByRole("radio", { name: "Cat" }));

    const form = document.querySelector("form") as HTMLFormElement;

    fireEvent.submit(form);
    fireEvent.submit(form);

    await screen.findByText("Correct");

    expect(checksSent()).toBe(1);
  });
});

describe("ExercisePlayer completion", () => {
  async function completeAnimalNames(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
    await user.type(screen.getByLabelText("Your answer"), "dog");
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));
  }

  it("finishes with a completion state, a primary exit and a replay", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await completeAnimalNames(user);

    expect(screen.getByRole("heading", { name: /Lesson complete/ })).toBeTruthy();
    expect(screen.getByText("You completed all 2 exercises in this lesson.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to lessons" }).getAttribute("href")).toBe("/theme");
    expect(document.activeElement).toBe(screen.getByRole("heading", { name: /Lesson complete/ }));
  });

  it("starts a clean second run when replayed", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await completeAnimalNames(user);
    await user.click(screen.getByRole("button", { name: "Replay lesson" }));

    expect(screen.getByText("Exercise 1 of 2")).toBeTruthy();
    expect(screen.getAllByRole("radio").every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
    expect(screen.queryByText("Correct")).toBeNull();
    expect(isDisabled(checkButton())).toBe(true);
  });
});

describe("ExercisePlayer when checking fails", () => {
  it("shows a message, keeps the inputs editable and recovers on the next try", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-sounds");
    await user.click(screen.getByRole("radio", { name: "Cow" }));

    vi.mocked(createClient).mockRejectedValueOnce(new Error("network down"));
    await user.click(checkButton());

    expect(await screen.findByText("We couldn't check your answer. Please try again.")).toBeTruthy();
    expect(isDisabled(checkButton())).toBe(false);
    expect(screen.getAllByRole("radio").every((radio) => !isDisabled(radio))).toBe(true);
    expect(screen.queryByText("Not quite")).toBeNull();

    await user.click(checkButton());

    expect(await screen.findByText("Correct")).toBeTruthy();
  });

  it("shows the server's reason, for example when the learner is signed out", async () => {
    const user = userEvent.setup();

    signInAs(null);
    await renderLesson("animal-sounds");
    await user.click(screen.getByRole("radio", { name: "Cow" }));
    await user.click(checkButton());

    expect(await screen.findByText("You are not signed in.")).toBeTruthy();
  });

  it("offers Skip only after a failure, counts the skip and reports it honestly", async () => {
    const user = userEvent.setup();

    signInAs(null);
    await renderLesson("animal-sounds");

    expect(screen.queryByRole("button", { name: "Skip exercise" })).toBeNull();

    await user.click(screen.getByRole("radio", { name: "Cow" }));
    await user.click(checkButton());
    await screen.findByText("You are not signed in.");
    await user.click(screen.getByRole("button", { name: "Skip exercise" }));

    expect(screen.getByRole("heading", { name: /Lesson complete/ })).toBeTruthy();
    expect(screen.getByText("You reached the end of this lesson. You skipped 1 exercise.")).toBeTruthy();
    expect(screen.queryByText(/You completed all/)).toBeNull();
  });
});

describe("ExercisePlayer with an exercise that cannot be checked", () => {
  it("shows a notice, offers Next instead of Check, and reports the skip at the end", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names", { withoutPresentationFor: "animal-names-spelling" });
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));

    expect(screen.getByText("This exercise is not available yet.")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "Check answer" })).toBeNull();

    const sent = checksSent();

    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(checksSent()).toBe(sent);
    expect(screen.getByText("You reached the end of this lesson. You skipped 1 exercise.")).toBeTruthy();
  });

  it("starts the skip count again after a replay", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names", { withoutPresentationFor: "animal-names-spelling" });
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));
    await user.click(screen.getByRole("button", { name: "Replay lesson" }));
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(screen.getByText(/You skipped 1 exercise/)).toBeTruthy();
  });
});

describe("ExercisePlayer direct manipulation", () => {
  it("shows the expected sentence for a wrong order, locks the tiles, then accepts the right order", async () => {
    const user = userEvent.setup();

    await renderLesson("describing-animals");

    for (const word of ["elephant", "The", "is", "big"]) {
      await user.click(screen.getByRole("button", { name: word }));
    }

    await user.click(checkButton());
    await screen.findByText("Not quite");

    expect(statusRegion().textContent).toContain("The elephant is big");
    expect(screen.getAllByRole("button", { pressed: true }).every(isDisabled)).toBe(true);

    await user.click(screen.getByRole("button", { name: "Try again" }));
    await user.click(screen.getByRole("button", { name: "Clear answer" }));

    for (const word of ["The", "elephant", "is", "big"]) {
      await user.click(screen.getByRole("button", { name: word }));
    }

    await user.click(checkButton());

    expect(await screen.findByText("Correct")).toBeTruthy();
    expect(screen.getByRole("button", { name: /Finish lesson/ })).toBeTruthy();
  });
});

describe("ExercisePlayer across the whole mock curriculum", () => {
  it.each(lessonIds)("lets a learner solve every exercise in %s and finish", async (lessonId) => {
    const user = userEvent.setup();
    const exercises = await getExercisesByLessonId(lessonId);

    await renderLesson(lessonId);

    for (const exercise of exercises) {
      const solution = mockExerciseSolutions.find((candidate) => candidate.exerciseId === exercise.id);
      const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === exercise.id);

      if (!(solution && presentation)) {
        throw new Error(`Missing content for ${exercise.id}`);
      }

      if (solution.type === "spelling") {
        await user.type(screen.getByLabelText("Your answer"), solution.accepted[0] ?? "");
      } else if (solution.type === "direct_manipulation" && presentation.type === "direct_manipulation") {
        for (const tileId of solution.tileIds) {
          const label = presentation.tiles.find((tile) => tile.id === tileId)?.label ?? "";

          await user.click(screen.getByRole("button", { name: label }));
        }
      } else if ("optionId" in solution && "options" in presentation) {
        const label = presentation.options.find((option) => option.id === solution.optionId)?.label ?? "";

        await user.click(screen.getByRole("radio", { name: label }));
      }

      await user.click(checkButton());
      await screen.findByText("Correct");
      await user.click(screen.getByRole("button", { name: /Next exercise|Finish lesson/ }));
    }

    expect(screen.getByRole("heading", { name: /Lesson complete/ })).toBeTruthy();
    expect(screen.getByText(/You completed all/)).toBeTruthy();
  });
});
