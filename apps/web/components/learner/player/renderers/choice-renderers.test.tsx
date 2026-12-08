import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { describedBy, presentationFor, StageHarness } from "@/components/learner/player/test-utils";

describe("recognition renderer", () => {
  const exerciseId = "animal-names-recognition";
  const presentation = presentationFor(exerciseId);

  it("shows the instruction and a picture with a useful accessible description", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    expect(screen.getAllByText(presentation.instruction).length).toBeGreaterThan(0);

    if (presentation.type !== "recognition") {
      throw new Error("fixture type");
    }

    expect(screen.getByRole("img", { name: presentation.visual.label })).toBeTruthy();
  });

  it("offers every option as a radio in a group described by the instruction", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    const group = screen.getByRole("group", { name: "Answer options" });

    expect(screen.getAllByRole("radio")).toHaveLength(4);
    expect(describedBy(group)).toBe(presentation.instruction);
    expect(screen.getAllByRole("radio").every((radio) => !(radio as HTMLInputElement).checked)).toBe(true);
  });

  it("reports the chosen option and lets the learner change it", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.click(screen.getByRole("radio", { name: "Dog" }));

    expect(onResponse).toHaveBeenLastCalledWith({ optionId: "dog", type: "recognition" });
    expect((screen.getByRole("radio", { name: "Dog" }) as HTMLInputElement).checked).toBe(true);

    await user.click(screen.getByRole("radio", { name: "Cat" }));

    expect(onResponse).toHaveBeenLastCalledWith({ optionId: "cat", type: "recognition" });
    expect((screen.getByRole("radio", { name: "Dog" }) as HTMLInputElement).checked).toBe(false);
  });

  it("can be answered with the keyboard alone", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.tab();

    expect(document.activeElement).toBe(screen.getByRole("radio", { name: "Cat" }));

    await user.keyboard("{ArrowDown}");

    expect(onResponse).toHaveBeenLastCalledWith({ optionId: "dog", type: "recognition" });
  });

  it("locks the options when disabled", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness disabled exerciseId={exerciseId} onResponse={onResponse} />);

    expect(screen.getAllByRole("radio").every((radio) => radio.matches(":disabled"))).toBe(true);

    await user.click(screen.getByRole("radio", { name: "Dog" }));

    expect(onResponse).not.toHaveBeenCalled();
  });
});

describe("multiple choice renderer", () => {
  const exerciseId = "animal-sounds-choice";
  const presentation = presentationFor(exerciseId);

  it("names the group by its question and describes it with the instruction", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    if (presentation.type !== "multiple_choice") {
      throw new Error("fixture type");
    }

    const group = screen.getByRole("group", { name: presentation.prompt });

    expect(describedBy(group)).toBe(presentation.instruction);
    expect(screen.getAllByRole("radio")).toHaveLength(4);
  });

  it("reports the chosen option", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.click(screen.getByRole("radio", { name: "Cow" }));

    expect(onResponse).toHaveBeenLastCalledWith({ optionId: "cow", type: "multiple_choice" });
  });
});
