import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    // Test files share one module graph (much faster, per `vitest doctor`), so a
    // test must undo any global, env or module-level state it changes.
    isolate: false,
  },
});
