import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { describe, expect, it, vi } from "vitest";

import { describedBy, presentationFor, StageHarness } from "@/components/learner/player/test-utils";

const exerciseId = "describing-animals-manipulation";

function tile(name: string) {
  return screen.getByRole("button", { name });
}

function answerWords() {
  return [...document.querySelectorAll("output li")].map((item) => item.textContent);
}

describe("direct manipulation renderer", () => {
  it("shows an empty answer and the available words", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    expect(document.querySelector("output")?.textContent).toContain("Select words below");
    expect(screen.getAllByRole("button", { pressed: false })).toHaveLength(4);
    expect((screen.getByRole("button", { name: "Clear answer" }) as HTMLButtonElement).disabled).toBe(true);
  });

  it("describes the group of words with the instruction", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    expect(describedBy(screen.getByRole("group", { name: "Words" }))).toBe(presentationFor(exerciseId).instruction);
  });

  it("builds the answer in the order the tiles are chosen", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);

    for (const word of ["elephant", "The", "is", "big"]) {
      await user.click(tile(word));
    }

    expect(onResponse).toHaveBeenLastCalledWith({
      tileIds: ["elephant", "the", "is", "big"],
      type: "direct_manipulation",
    });
    expect(answerWords()).toEqual(["elephant", "The", "is", "big"]);
    expect(tile("big").getAttribute("aria-pressed")).toBe("true");
  });

  it("removes a tile when it is chosen again", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.click(tile("The"));
    await user.click(tile("big"));
    await user.click(tile("The"));

    expect(onResponse).toHaveBeenLastCalledWith({ tileIds: ["big"], type: "direct_manipulation" });
    expect(tile("The").getAttribute("aria-pressed")).toBe("false");
  });

  it("works with the keyboard, and focus stays on the tile that was toggled", async () => {
    const user = userEvent.setup();

    render(<StageHarness exerciseId={exerciseId} />);
    await user.tab();

    expect(document.activeElement).toBe(tile("is"));

    await user.keyboard("[Space]");

    expect(tile("is").getAttribute("aria-pressed")).toBe("true");
    expect(document.activeElement).toBe(tile("is"));

    await user.keyboard("{Enter}");

    expect(tile("is").getAttribute("aria-pressed")).toBe("false");
    expect(document.activeElement).toBe(tile("is"));
  });

  it("reports no response once the answer is cleared", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness exerciseId={exerciseId} onResponse={onResponse} />);
    await user.click(tile("The"));
    await user.click(screen.getByRole("button", { name: "Clear answer" }));

    expect(onResponse).toHaveBeenLastCalledWith(null);
    expect(document.querySelector("output")?.textContent).toContain("Select words below");
  });

  it("announces the built answer through a status region", () => {
    render(<StageHarness exerciseId={exerciseId} />);

    expect(screen.getByRole("status").tagName).toBe("OUTPUT");
  });

  it("locks every tile and the clear button when disabled", async () => {
    const user = userEvent.setup();
    const onResponse = vi.fn();

    render(<StageHarness disabled exerciseId={exerciseId} onResponse={onResponse} />);
    await user.click(tile("The"));

    expect(onResponse).not.toHaveBeenCalled();
    expect(screen.getAllByRole("button").every((button) => (button as HTMLButtonElement).disabled)).toBe(true);
  });
});
