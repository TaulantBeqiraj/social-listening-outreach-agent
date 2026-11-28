import { defineConfig } from "vitest/config";

export default defineConfig({
  // Makes the "@/..." imports from tsconfig.json work in tests.
  resolve: { tsconfigPaths: true },
  test: {
    // The tests cover plain functions, so no browser environment is needed.
    environment: "node",
    include: ["tests/**/*.test.ts"],
    // There are no tests yet. Remove this when step 06 adds the first ones.
    passWithNoTests: true,
  },
});
