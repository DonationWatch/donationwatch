import react from "@vitejs/plugin-react";
import { configDefaults, defineConfig } from "vitest/config";

// https://vitejs.dev/config/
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
    exclude: [...configDefaults.exclude, "e2e/**"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    alias: {
      // match tsconfig path alias
      "@/": new URL("./src/", import.meta.url).pathname,
    },
  },
});
