import { expect, type Page, test } from "@playwright/test";

import { logIn, logOut, signUpLearner, waitForHydration } from "./support";

const CATALOGUE_URL = "/protected/learner/catalogue/letters-and-words";
const THEME_URL = `${CATALOGUE_URL}/theme/everyday-animals`;
const ANIMAL_SOUNDS_URL = `${THEME_URL}/lesson/animal-sounds`;

/** The Continue Learning link on the learner overview. */
const continueLink = (page: Page) => page.getByRole("link", { exact: true, name: "Continue" });

/** Completes "Animal Sounds", which has one exercise, and waits for the completion to be saved. */
async function completeAnimalSounds(page: Page) {
  await page.goto(ANIMAL_SOUNDS_URL);
  await waitForHydration(page);
  await page.getByRole("radio", { name: "Cow" }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("status", { name: "Feedback" })).toContainText("Correct");
  await page.getByRole("button", { name: /Finish lesson/ }).click();
  await expect(page.getByRole("heading", { name: /Lesson complete/ })).toBeVisible();
  await expect(page.getByText("Progress saved.")).toBeVisible();
}

test("completing a lesson updates the theme, the catalogue and Continue Learning", async ({ page }) => {
  // Before: Animal Sounds is in progress, and the theme's progress is derived from its four lessons.
  await page.goto(CATALOGUE_URL);
  await expect(page.getByRole("link", { name: /Everyday Animals/ }).getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "40",
  );
  await page.goto("/protected/learner");
  await expect(continueLink(page)).toHaveAttribute("href", new RegExp(`${ANIMAL_SOUNDS_URL}$`));

  // Follow Continue into the lesson and finish it.
  await continueLink(page).click();
  await expect(page.getByRole("heading", { level: 1, name: "Animal Sounds" })).toBeVisible();
  await waitForHydration(page);
  await page.getByRole("radio", { name: "Cow" }).check();
  await page.getByRole("button", { name: "Check answer" }).click();
  await expect(page.getByRole("status", { name: "Feedback" })).toContainText("Correct");
  await page.getByRole("button", { name: /Finish lesson/ }).click();
  await expect(page.getByText("Progress saved.")).toBeVisible();

  // The theme's lesson list now offers a review, and the theme's progress has gone up.
  await page.getByRole("link", { name: "Back to lessons" }).click();
  await expect(page.getByRole("link", { name: /Animal Sounds/ })).toContainText("Review lesson");
  await page.goto(CATALOGUE_URL);
  await expect(page.getByRole("link", { name: /Everyday Animals/ }).getByRole("progressbar")).toHaveAttribute(
    "aria-valuenow",
    "50",
  );

  // Continue Learning has moved on, and never points back at the completed lesson.
  await page.goto("/protected/learner");
  await expect(continueLink(page)).toHaveAttribute("href", new RegExp(`${THEME_URL}/lesson/describing-animals$`));

  // The state is kept when the page is reloaded.
  await page.reload();
  await expect(continueLink(page)).toHaveAttribute("href", new RegExp(`${THEME_URL}/lesson/describing-animals$`));
});

test.describe("on a shared browser", () => {
  // These sign their own learners up and out, so they must not touch the learner the other tests share.
  test.use({ storageState: { cookies: [], origins: [] } });

  test("progress belongs to the account that earned it", async ({ page }) => {
    const alice = await signUpLearner(page);

    await completeAnimalSounds(page);
    await page.goto("/protected/learner");
    await expect(continueLink(page)).toHaveAttribute("href", /lesson\/describing-animals$/);
    await logOut(page);

    // A second account in the same browser starts from the beginning, not from Alice's progress.
    await signUpLearner(page);
    await expect(continueLink(page)).toHaveAttribute("href", /lesson\/animal-sounds$/);
    await logOut(page);

    // Alice gets her own progress back.
    await logIn(page, alice);
    await page.goto("/protected/learner");
    await expect(continueLink(page)).toHaveAttribute("href", /lesson\/describing-animals$/);
  });
});
