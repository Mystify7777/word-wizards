import type { Page } from "@playwright/test";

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
