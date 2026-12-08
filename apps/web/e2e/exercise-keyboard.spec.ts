import { expect, test } from "@playwright/test";

import { waitForHydration } from "./support";

const LESSON_URL = "/protected/learner/catalogue/letters-and-words/theme/everyday-animals/lesson/animal-names";

test("a learner can answer, retry and continue using only the keyboard", async ({ page }) => {
  const feedback = page.getByRole("status", { name: "Feedback" });

  await page.goto(LESSON_URL);
  await waitForHydration(page);

  // Radio groups are operated with the arrow keys; focus starts on the first option once the group is entered.
  await page.getByRole("radio", { name: "Cat" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page.getByRole("radio", { name: "Dog" })).toBeChecked();

  // Radio -> exit link -> Check answer.
  await page.keyboard.press("Tab");
  await expect(page.getByRole("link", { name: "Back to lessons" })).toBeFocused();
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Check answer" })).toBeFocused();
  await page.keyboard.press("Enter");

  // The result is announced and focus moves to it.
  await expect(feedback).toContainText("Not quite");
  await expect(feedback).toBeFocused();

  // Feedback -> exit link -> Try again, which keeps the answer and returns focus to the exercise heading.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Tab");
  await expect(page.getByRole("button", { name: "Try again" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(feedback).not.toContainText("Not quite");
  await expect(page.getByRole("heading", { level: 2, name: "Recognize the animal" })).toBeFocused();
  await expect(page.getByRole("radio", { name: "Dog" })).toBeChecked();

  // Change the answer and check it with the Space key.
  await page.getByRole("radio", { name: "Dog" }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(page.getByRole("radio", { name: "Cat" })).toBeChecked();
  await page.getByRole("button", { name: "Check answer" }).focus();
  await page.keyboard.press("Space");
  await expect(feedback).toContainText("Correct");
  await page.getByRole("button", { name: /Next exercise/ }).focus();
  await page.keyboard.press("Enter");

  // The typed answer is submitted with Enter and the input stops at the maximum length.
  await expect(page.getByText("Exercise 2 of 2")).toBeVisible();
  const input = page.getByLabel("Your answer");

  await input.focus();
  await input.pressSequentially("x".repeat(250));
  await expect(input).toHaveValue("x".repeat(200));
  await input.fill("dog");
  await input.press("Enter");
  await expect(feedback).toContainText("Correct");
});

test("tiles are toggled with Space and keep focus", async ({ page }) => {
  await page.goto("/protected/learner/catalogue/letters-and-words/theme/everyday-animals/lesson/describing-animals");
  await waitForHydration(page);

  const tile = page.getByRole("button", { name: "big" });

  await tile.focus();
  await page.keyboard.press("Space");
  await expect(tile).toHaveAttribute("aria-pressed", "true");
  await expect(tile).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(tile).toHaveAttribute("aria-pressed", "false");
  await expect(tile).toBeFocused();
});
