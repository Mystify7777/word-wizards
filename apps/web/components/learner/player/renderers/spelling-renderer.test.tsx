import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { describedBy, presentationFor, StageHarness } from "@/components/learner/player/test-utils";
import { MAX_RESPONSE_TEXT_LENGTH } from "@/lib/learning/response";

describe("spelling renderer", () => {
  const exerciseId = "animal-names-spelling";

  it("has a labelled text input described by the instruction", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    const input = screen.getByLabelText("Your answer") as HTMLInputElement;

    expect(input.tagName).toBe("INPUT");
    expect(describedBy(input)).toBe(presentationFor(exerciseId).instruction);
    expect(input.getAttribute("autocomplete")).toBe("off");
    expect(input.getAttribute("spellcheck")).toBe("false");
  });

  it("describes the picture when there is one, and omits it when there is none", () => {
    const { unmount } = render(<StageHarness exerciseId={exerciseId} />);
    const presentation = presentationFor(exerciseId);

    if (presentation.type !== "spelling" || !presentation.visual) {
      throw new Error("fixture should have a visual");
    }

    expect(screen.getByRole("img", { name: presentation.visual.label })).toBeTruthy();
    unmount();

    render(<StageHarness exerciseId="talking-about-routines-spelling" />);

    expect(screen.queryByRole("img")).toBeNull();
  });

  it("reports the raw text as the learner types", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.type(screen.getByLabelText("Your answer"), "Dog");

    expect(onResponse).toHaveBeenLastCalledWith({ text: "Dog", type: "spelling" });
    expect((screen.getByLabelText("Your answer") as HTMLInputElement).value).toBe("Dog");
  });

  it("reports no response when the input is blank", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.type(screen.getByLabelText("Your answer"), "   ");

    expect(onResponse).toHaveBeenLastCalledWith(null);
  });

  it("stops accepting text at the maximum length", async () => {
    const user = userEvent.setup();

    render(<StageHarness exerciseId={exerciseId} />);
    await user.click(screen.getByLabelText("Your answer"));
    await user.paste("x".repeat(MAX_RESPONSE_TEXT_LENGTH + 50));

    expect((screen.getByLabelText("Your answer") as HTMLInputElement).value).toHaveLength(MAX_RESPONSE_TEXT_LENGTH);
  });

  it("cannot be edited when disabled", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness disabled exerciseId={exerciseId} onResponse={onResponse} />);
    await user.type(screen.getByLabelText("Your answer"), "dog");

    expect(onResponse).not.toHaveBeenCalled();
  });
});
