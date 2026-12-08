import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL(".", import.meta.url)),
    },
  },
  test: {
    environment: "jsdom",
    // Unit and component tests are `*.test.ts(x)`. Playwright specs are `*.spec.ts` and live in `e2e/`.
    exclude: ["**/node_modules/**", ".next/**", "e2e/**"],
    include: ["**/*.test.{ts,tsx}"],
    restoreMocks: true,
    setupFiles: ["./vitest.setup.ts"],
  },
});
