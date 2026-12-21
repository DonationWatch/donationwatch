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
    // Test files share one module graph (much faster, per `vitest doctor`), so a
    // test must undo any global, env or module-level state it changes.
    isolate: false,
    // Undone for every test: `vi.spyOn` spies and `vi.stubEnv` /
    // `vi.stubGlobal` stubs. Module-level state is still the test's job.
    restoreMocks: true,
    unstubEnvs: true,
    unstubGlobals: true,
    exclude: [...configDefaults.exclude],
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
