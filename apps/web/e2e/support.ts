import { randomUUID } from "node:crypto";

import { expect, type Page } from "@playwright/test";

/**
 * Waits until React has hydrated the page's form.
 *
 * Before hydration a form is plain HTML: clicking its submit button reloads the page instead of running the app's
 * handler, and anything typed or selected is lost when React takes over. Playwright cannot tell, so tests wait for
 * React's own marker on the form before they interact with it.
 */
export async function waitForHydration(page: Page) {
  await page.waitForFunction(() => {
    const form = document.querySelector("form");

    return form !== null && Object.keys(form).some((key) => key.startsWith("__reactFiber$"));
  });
}

export type LearnerCredentials = { email: string; password: string };

/**
 * Signs a new learner up through the real sign-up form and waits for the learner area.
 *
 * Needs email confirmations to be off, as they are in `supabase/config.toml`.
 */
export async function signUpLearner(page: Page): Promise<LearnerCredentials> {
  const id = randomUUID().slice(0, 8);
  const credentials = { email: `e2e-${id}@word-wizards.test`, password: `Smoke-${randomUUID()}` };

  await page.goto("/auth/sign-up");
  await waitForHydration(page);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Username").fill(`e2e-${id}`);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByLabel("Confirm password").fill(credentials.password);
  await page.getByRole("checkbox", { name: /I agree to the/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL(/\/(protected\/learner|auth\/sign-up-success)/);

  expect(
    page.url(),
    "Supabase asked for email confirmation. Turn it off for local testing: [auth.email] enable_confirmations = false.",
  ).toContain("/protected/learner");

  return credentials;
}

/** Signs an existing learner in through the real login form. */
export async function logIn(page: Page, credentials: LearnerCredentials) {
  await page.goto("/auth/login");
  await waitForHydration(page);
  await page.getByLabel("Email").fill(credentials.email);
  await page.getByLabel("Password", { exact: true }).fill(credentials.password);
  await page.getByRole("button", { name: "Continue your journey" }).click();
  await page.waitForURL(/\/protected\/learner/);
}

export async function logOut(page: Page) {
  await page.getByRole("button", { name: "Logout" }).click();
  await page.waitForURL(/\/auth\/login/);
}
