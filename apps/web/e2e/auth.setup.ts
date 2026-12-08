import { randomUUID } from "node:crypto";

import { expect, test as setup } from "@playwright/test";

import { AUTH_FILE } from "./auth-file";
import { waitForHydration } from "./support";

/**
 * The learner area needs a signed-in user, and the seeded users have no passwords on purpose. So this signs a fresh
 * learner up through the real sign-up form, which also covers that path. It needs email confirmations to be off, as
 * they are in `supabase/config.toml`.
 */
setup("sign up a learner", async ({ page }) => {
  const id = randomUUID().slice(0, 8);
  const password = `Smoke-${randomUUID()}`;

  await page.goto("/auth/sign-up");
  await waitForHydration(page);
  await page.getByLabel("Email").fill(`e2e-${id}@word-wizards.test`);
  await page.getByLabel("Username").fill(`e2e-${id}`);
  await page.getByLabel("Password", { exact: true }).fill(password);
  await page.getByLabel("Confirm password").fill(password);
  await page.getByRole("checkbox", { name: /I agree to the/ }).check();
  await page.getByRole("button", { name: "Create account" }).click();

  await page.waitForURL(/\/(protected\/learner|auth\/sign-up-success)/);

  expect(
    page.url(),
    "Supabase asked for email confirmation. Turn it off for local testing: [auth.email] enable_confirmations = false.",
  ).toContain("/protected/learner");

  await page.context().storageState({ path: AUTH_FILE });
});
