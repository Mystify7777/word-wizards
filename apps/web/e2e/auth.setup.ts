import { test as setup } from "@playwright/test";

import { AUTH_FILE } from "./auth-file";
import { signUpLearner } from "./support";

/**
 * The learner area needs a signed-in user, and the seeded users have no passwords on purpose. So this signs a fresh
 * learner up through the real sign-up form, which also covers that path.
 */
setup("sign up a learner", async ({ page }) => {
  await signUpLearner(page);
  await page.context().storageState({ path: AUTH_FILE });
});
