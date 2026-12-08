import { cleanup } from "@testing-library/react";
import { afterEach } from "vitest";

// Tell React it is running under a test environment so state updates are wrapped in `act()`.
(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT = true;

afterEach(() => {
  cleanup();
});
