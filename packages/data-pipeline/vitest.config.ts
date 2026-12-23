import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [
    react(),
    {
      name: "remove-sourcemaps",
      transform(code) {
        return {
          code,
          map: { mappings: "" },
        };
      },
    },
  ],
  test: {
    // Test files share one worker environment (much faster, per `vitest
    // doctor`), so a test must undo any global or env state it changes.
    isolate: false,
    // Module mocks and module-level state must not reach the next file.
    setupFiles: ["@donationwatch/core/testing/reset-modules"],
    // Undone for every test: `vi.spyOn` spies and `vi.stubEnv` /
    // `vi.stubGlobal` stubs.
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    exclude: [...configDefaults.exclude],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
