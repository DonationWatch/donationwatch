import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test files share one worker environment (much faster, per `vitest
    // doctor`), so a test must undo any global or env state it changes.
    isolate: false,
    // Module mocks and module-level state must not reach the next file.
    setupFiles: ["@donationwatch/core/testing/reset-modules"],
  },
});
