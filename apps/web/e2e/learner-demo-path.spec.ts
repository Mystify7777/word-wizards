import { expect, type Page, test } from "@playwright/test";

import { waitForHydration } from "./support";

/** Fails if the page can be scrolled sideways, which is how a layout breaks on a phone. */
async function expectNoHorizontalOverflow(page: Page) {
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);

  expect(overflow).toBeLessThanOrEqual(0);
}

test("a learner works through a lesson from the catalogue to completion", async ({ page }) => {
  const feedback = page.getByRole("status", { name: "Feedback" });

  // Catalogue -> theme -> lesson, by following the links a learner would.
  await page.goto("/protected/learner/catalogue");
  await expect(page.getByRole("heading", { name: "Choose what to learn next." })).toBeVisible();
  await page.getByRole("link", { name: /Letters & Words/ }).click();
  await page.getByRole("link", { name: /Everyday Animals/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Everyday Animals" })).toBeVisible();
  await page.getByRole("link", { name: /Animal Names/ }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Animal Names" })).toBeVisible();
  await waitForHydration(page);
  await expect(page.getByText("Exercise 1 of 2")).toBeVisible();
  await expectNoHorizontalOverflow(page);

  // Exercise 1 (recognition): a wrong answer explains itself and can be retried.
  await expect(page.getByRole("button", { name: "Check answer" })).toBeDisabled();
  await page.getByRole("radio", { name: "Dog" }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(feedback).toContainText("Not quite");
  await expect(feedback).toContainText("Expected answer: Cat");
  await expect(page.getByRole("button", { name: /Next exercise/ })).toHaveCount(0);
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(feedback).not.toContainText("Not quite");
  await page.getByRole("radio", { name: "Cat" }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(feedback).toContainText("Correct");
  await page.getByRole("button", { name: /Next exercise/ }).click();

  // Exercise 2 (spelling): a wrong spelling is refused, a correct one ignores case and spaces.
  await expect(page.getByText("Exercise 2 of 2")).toBeVisible();
  await page.getByLabel("Your answer").fill("cat");
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(feedback).toContainText("Expected answer: dog");
  await page.getByRole("button", { name: "Try again" }).click();
  await page.getByLabel("Your answer").fill("  DOG ");
  await page.getByLabel("Your answer").press("Enter");
  await expect(feedback).toContainText("Correct");
  await page.getByRole("button", { name: /Finish lesson/ }).click();

  // Completion, then back to the theme's lessons.
  await expect(page.getByRole("heading", { name: /Lesson complete/ })).toBeVisible();
  await expect(page.getByText("You completed all 2 exercises in this lesson.")).toBeVisible();
  await expect(page.getByText("Progress saved.")).toBeVisible();
  await expectNoHorizontalOverflow(page);
  await page.getByRole("link", { name: "Back to lessons" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Everyday Animals" })).toBeVisible();
});
