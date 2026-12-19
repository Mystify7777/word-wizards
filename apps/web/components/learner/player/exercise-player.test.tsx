import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it, vi } from "vitest";

import { ExercisePlayer } from "@/components/learner/player/exercise-player";
import { completeLesson } from "@/lib/learner/actions";
import { mockExercisePresentations, mockExerciseSolutions } from "@/lib/learning/mock-content";
import { mockExercises } from "@/lib/learning/mock-data";
import { getExercisePresentationsByLessonId, getExercisesByLessonId } from "@/lib/learning/service";
import { createClient } from "@/lib/supabase/server";

// Only the Supabase client is replaced: the real server action, validation, service and evaluator run in these tests.
vi.mock("@/lib/supabase/server", () => ({ createClient: vi.fn() }));

// Recording a completion needs a request, so the action is replaced here. Its own tests cover what it does.
vi.mock("@/lib/learner/actions", () => ({ completeLesson: vi.fn() }));

const lessonIds = [...new Set(mockExercises.map((exercise) => exercise.lessonId))];

function signInAs(user: { id: string } | null) {
  vi.mocked(createClient).mockResolvedValue({
    auth: { getUser: async () => ({ data: { user } }) },
  } as unknown as Awaited<ReturnType<typeof createClient>>);
}

/** How many checks have reached the server so far. */
const checksSent = () => vi.mocked(createClient).mock.calls.length;

async function renderLesson(lessonId: string, options: { withoutPresentationFor?: string | string[] } = {}) {
  const exercises = await getExercisesByLessonId(lessonId);
  const presentations = (await getExercisePresentationsByLessonId(lessonId)).filter(
    (presentation) => ![options.withoutPresentationFor ?? []].flat().includes(presentation.exerciseId),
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
  vi.mocked(completeLesson).mockResolvedValue({ ok: true });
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

    expect(screen.getByRole("heading", { name: /End of lesson/ })).toBeTruthy();
    expect(
      screen.getByText(
        "You reached the end of this lesson. You skipped 1 exercise because checking failed. The lesson is not marked complete.",
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/You completed all/)).toBeNull();
  });
});

describe("ExercisePlayer with an exercise that cannot be checked", () => {
  it("shows a notice, offers Next instead of Check, and completes the lesson without claiming every exercise was done", async () => {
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
    expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
    expect(screen.getByText("You completed 1 of 2 exercises. 1 exercise was not available.")).toBeTruthy();
    expect(screen.queryByText(/You completed all/)).toBeNull();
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

    expect(screen.getByText(/1 exercise was not available/)).toBeTruthy();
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

describe("ExercisePlayer recording completion", () => {
  type User = ReturnType<typeof userEvent.setup>;

  async function passFirstAnimalNamesExercise(user: User) {
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
  }

  async function finishAnimalNames(user: User) {
    await passFirstAnimalNamesExercise(user);
    await user.type(screen.getByLabelText("Your answer"), "dog");
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));
  }

  it("does not record anything before the last exercise is finished", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await passFirstAnimalNamesExercise(user);

    expect(completeLesson).not.toHaveBeenCalled();
  });

  it("records the lesson once, for the right lesson, when every exercise was passed", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await finishAnimalNames(user);

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(completeLesson).toHaveBeenCalledTimes(1);
    expect(completeLesson).toHaveBeenCalledWith({ lessonId: "animal-names" });
  });

  it("says progress is being saved while it is", async () => {
    const user = userEvent.setup();
    let finishSaving: (result: { ok: true }) => void = () => {};

    vi.mocked(completeLesson).mockReturnValue(new Promise((resolve) => (finishSaving = resolve)));
    await renderLesson("animal-names");
    await finishAnimalNames(user);

    expect(await screen.findByText("Saving your progress…")).toBeTruthy();

    finishSaving({ ok: true });

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(screen.queryByText("Saving your progress…")).toBeNull();
  });

  it("tells the learner when saving fails, keeps the way out, and lets them try again", async () => {
    const user = userEvent.setup();

    vi.mocked(completeLesson).mockResolvedValueOnce({
      error: "This lesson can't be marked complete right now.",
      ok: false,
    });
    await renderLesson("animal-names");
    await finishAnimalNames(user);

    expect(await screen.findByText("We couldn't save your progress.")).toBeTruthy();
    expect(screen.getByRole("link", { name: "Back to lessons" })).toBeTruthy();

    await user.click(screen.getByRole("button", { name: "Try saving again" }));

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(completeLesson).toHaveBeenCalledTimes(2);
    expect(screen.queryByRole("button", { name: "Try saving again" })).toBeNull();
  });

  it("treats a thrown error the same as a failed save", async () => {
    const user = userEvent.setup();

    vi.mocked(completeLesson).mockRejectedValueOnce(new Error("network down"));
    await renderLesson("animal-names");
    await finishAnimalNames(user);

    expect(await screen.findByText("We couldn't save your progress.")).toBeTruthy();
  });

  it("records a lesson completed despite an unavailable exercise, without claiming every exercise was done", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names", { withoutPresentationFor: "animal-names-spelling" });
    await passFirstAnimalNamesExercise(user);
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(completeLesson).toHaveBeenCalledTimes(1);
    expect(completeLesson).toHaveBeenCalledWith({ lessonId: "animal-names" });
    expect(screen.getByText("You completed 1 of 2 exercises. 1 exercise was not available.")).toBeTruthy();
    expect(screen.queryByText(/You completed all/)).toBeNull();
  });

  it("clears the save status on replay and records again when the replay is completed", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await finishAnimalNames(user);
    await screen.findByText("Progress saved.");
    await user.click(screen.getByRole("button", { name: "Replay lesson" }));

    expect(screen.queryByText("Progress saved.")).toBeNull();

    await finishAnimalNames(user);

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(completeLesson).toHaveBeenCalledTimes(2);
  });
});

describe("ExercisePlayer skipped exercises", () => {
  it("says which exercises were not available and which were skipped because checking failed", async () => {
    const user = userEvent.setup();

    // The first exercise fails to check and is skipped. The second has no usable content.
    signInAs(null);
    await renderLesson("animal-names", { withoutPresentationFor: "animal-names-spelling" });
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("You are not signed in.");
    await user.click(screen.getByRole("button", { name: "Skip exercise" }));
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(
      screen.getByText(
        "You reached the end of this lesson. 1 exercise was not available. You skipped 1 exercise because checking failed. The lesson is not marked complete.",
      ),
    ).toBeTruthy();
    expect(completeLesson).not.toHaveBeenCalled();
  });

  it("does not record the lesson for either reason", async () => {
    const user = userEvent.setup();

    signInAs(null);
    await renderLesson("animal-sounds");
    await user.click(screen.getByRole("radio", { name: "Cow" }));
    await user.click(checkButton());
    await screen.findByText("You are not signed in.");
    await user.click(screen.getByRole("button", { name: "Skip exercise" }));

    expect(screen.getByRole("heading", { name: "End of lesson" })).toBeTruthy();
    expect(completeLesson).not.toHaveBeenCalled();
  });

  it("forgets the skips on replay, so a clean second run is recorded", async () => {
    const user = userEvent.setup();

    signInAs(null);
    await renderLesson("animal-sounds");
    await user.click(screen.getByRole("radio", { name: "Cow" }));
    await user.click(checkButton());
    await screen.findByText("You are not signed in.");
    await user.click(screen.getByRole("button", { name: "Skip exercise" }));
    await user.click(screen.getByRole("button", { name: "Replay lesson" }));

    signInAs({ id: "learner-1" });
    await user.click(screen.getByRole("radio", { name: "Cow" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
    expect(completeLesson).toHaveBeenCalledTimes(1);
  });
});

describe("ExercisePlayer replaying while progress is saving", () => {
  async function finishAnimalSounds(user: ReturnType<typeof userEvent.setup>) {
    await user.click(screen.getByRole("radio", { name: "Cow" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));
  }

  it("cannot be replayed until the save has finished", async () => {
    const user = userEvent.setup();
    let finishSaving: (result: { ok: true }) => void = () => {};

    vi.mocked(completeLesson).mockReturnValue(new Promise((resolve) => (finishSaving = resolve)));
    await renderLesson("animal-sounds");
    await finishAnimalSounds(user);

    expect(await screen.findByText("Saving your progress…")).toBeTruthy();
    expect(isDisabled(screen.getByRole("button", { name: "Replay lesson" }))).toBe(true);

    await user.click(screen.getByRole("button", { name: "Replay lesson" }));

    expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();

    finishSaving({ ok: true });

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(isDisabled(screen.getByRole("button", { name: "Replay lesson" }))).toBe(false);
  });

  it("can be replayed again once a save has failed", async () => {
    const user = userEvent.setup();

    vi.mocked(completeLesson).mockResolvedValueOnce({ error: "no", ok: false });
    await renderLesson("animal-sounds");
    await finishAnimalSounds(user);

    expect(await screen.findByText("We couldn't save your progress.")).toBeTruthy();
    expect(isDisabled(screen.getByRole("button", { name: "Replay lesson" }))).toBe(false);
  });

  it("does not let a finished save change a replayed attempt", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-sounds");
    await finishAnimalSounds(user);
    await screen.findByText("Progress saved.");
    await user.click(screen.getByRole("button", { name: "Replay lesson" }));

    expect(screen.queryByText("Progress saved.")).toBeNull();
    expect(screen.getByText("Exercise 1 of 1")).toBeTruthy();
  });
});

describe("ExercisePlayer completion policy: the five scenarios from review", () => {
  type User = ReturnType<typeof userEvent.setup>;

  const NOT_MARKED = "The lesson is not marked complete.";

  async function passRecognition(user: User) {
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
  }

  it("1. completes a lesson in which every exercise was passed", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await passRecognition(user);
    await user.type(screen.getByLabelText("Your answer"), "dog");
    await user.click(checkButton());
    await screen.findByText("Correct");
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
    expect(screen.getByText("You completed all 2 exercises in this lesson.")).toBeTruthy();
    expect(completeLesson).toHaveBeenCalledTimes(1);
    expect(completeLesson).toHaveBeenCalledWith({ lessonId: "animal-names" });
  });

  it("2. completes a lesson when an exercise was not available and the rest were passed", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names", { withoutPresentationFor: "animal-names-spelling" });
    await passRecognition(user);
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(await screen.findByText("Progress saved.")).toBeTruthy();
    expect(screen.getByRole("heading", { name: "Lesson complete" })).toBeTruthy();
    expect(screen.getByText("You completed 1 of 2 exercises. 1 exercise was not available.")).toBeTruthy();
    expect(screen.queryByText(/You completed all/)).toBeNull();
    expect(completeLesson).toHaveBeenCalledTimes(1);
  });

  it("3. does not complete a lesson when an exercise was skipped because checking failed, even if others were passed", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names");
    await passRecognition(user);
    vi.mocked(createClient).mockRejectedValueOnce(new Error("network down"));
    await user.type(screen.getByLabelText("Your answer"), "dog");
    await user.click(checkButton());
    await screen.findByText("We couldn't check your answer. Please try again.");
    await user.click(screen.getByRole("button", { name: "Skip exercise" }));

    expect(screen.getByRole("heading", { name: "End of lesson" })).toBeTruthy();
    expect(
      screen.getByText(
        `You reached the end of this lesson. You skipped 1 exercise because checking failed. ${NOT_MARKED}`,
      ),
    ).toBeTruthy();
    expect(screen.queryByText("Progress saved.")).toBeNull();
    expect(completeLesson).not.toHaveBeenCalled();
  });

  it("4. does not complete a lesson in which no exercise was passed because none were available", async () => {
    const user = userEvent.setup();

    await renderLesson("animal-names", {
      withoutPresentationFor: ["animal-names-recognition", "animal-names-spelling"],
    });
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
    await user.click(screen.getByRole("button", { name: /Finish lesson/ }));

    expect(screen.getByRole("heading", { name: "End of lesson" })).toBeTruthy();
    expect(
      screen.getByText(`You reached the end of this lesson. 2 exercises were not available. ${NOT_MARKED}`),
    ).toBeTruthy();
    expect(completeLesson).not.toHaveBeenCalled();
  });

  it("5. does not complete a lesson with both an unavailable exercise and a check-failure skip, even with one passed", async () => {
    const user = userEvent.setup();
    const exercises = await getExercisesByLessonId("animal-names");
    const recognition = exercises[0];
    const presentation = mockExercisePresentations.find((candidate) => candidate.exerciseId === recognition?.id);

    if (!(recognition && presentation && presentation.type === "recognition")) {
      throw new Error("fixture shape");
    }

    // Exercise 1 is passed, exercise 2 has no presentation, and exercise 3 is unknown to the server, so checking it fails.
    const third = { ...recognition, id: "animal-names-extra", order: 3 };

    render(
      <ExercisePlayer
        exercises={[recognition, exercises[1] as typeof recognition, third]}
        exitHref="/theme"
        exitLabel="Back to lessons"
        lessonTitle="Test lesson"
        lessonType="tutorial"
        presentations={[presentation, { ...presentation, exerciseId: third.id }]}
      />,
    );
    await passRecognition(user);
    await user.click(screen.getByRole("button", { name: /Next exercise/ }));
    await user.click(screen.getByRole("radio", { name: "Cat" }));
    await user.click(checkButton());
    await screen.findByText("This exercise can't be checked right now.");
    await user.click(screen.getByRole("button", { name: "Skip exercise" }));

    expect(screen.getByRole("heading", { name: "End of lesson" })).toBeTruthy();
    expect(
      screen.getByText(
        `You reached the end of this lesson. 1 exercise was not available. You skipped 1 exercise because checking failed. ${NOT_MARKED}`,
      ),
    ).toBeTruthy();
    expect(completeLesson).not.toHaveBeenCalled();
  });
});
