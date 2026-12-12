import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";

import { ContinueLearningCard } from "@/components/learner/continue-learning-card";
import type { ContinueLearning } from "@/lib/learner/types";

const lesson: ContinueLearning = {
  catalogue: "Letters & Words",
  catalogueId: "letters-and-words",
  lesson: "Animal Sounds",
  lessonId: "animal-sounds",
  progress: 60,
  status: "in_progress",
  theme: "Everyday Animals",
  themeId: "everyday-animals",
};

describe("ContinueLearningCard", () => {
  it("shows where the learner is", () => {
    render(<ContinueLearningCard continueLearning={lesson} />);

    expect(screen.getByText("Letters & Words")).toBeTruthy();
    expect(screen.getByText("Everyday Animals")).toBeTruthy();
    expect(screen.getByText("Animal Sounds")).toBeTruthy();
    expect(screen.getByText("60%")).toBeTruthy();
  });

  it("links straight to the lesson", () => {
    render(<ContinueLearningCard continueLearning={lesson} />);

    expect(screen.getByRole("link", { name: /Continue/ }).getAttribute("href")).toBe(
      "/protected/learner/catalogue/letters-and-words/theme/everyday-animals/lesson/animal-sounds",
    );
  });

  it("exposes the lesson progress to assistive technology", () => {
    render(<ContinueLearningCard continueLearning={lesson} />);

    expect(screen.getByRole("progressbar", { name: "60% complete" }).getAttribute("aria-valuenow")).toBe("60");
  });

  it("shows a lesson that has not been started at 0%", () => {
    render(<ContinueLearningCard continueLearning={{ ...lesson, progress: 0, status: "not_started" }} />);

    expect(screen.getByText("0%")).toBeTruthy();
  });

  it("says so, and offers the catalogue, when there is nothing left to continue", () => {
    render(<ContinueLearningCard continueLearning={null} />);

    expect(screen.getByText("You're all caught up")).toBeTruthy();
    expect(screen.queryByRole("progressbar")).toBeNull();
    expect(screen.getByRole("link", { name: /Explore catalogues/ }).getAttribute("href")).toBe(
      "/protected/learner/catalogue",
    );
  });
});
