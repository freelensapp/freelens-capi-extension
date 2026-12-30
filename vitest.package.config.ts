import { defineConfig } from "vitest/config";

// The checks of the package that `pnpm build` made (SPEC-0027, T1), which run after it. Their file does not match
// `*.test.ts`, so the unit suite, which needs no build, does not collect it.
export default defineConfig({
  test: {
    environment: "node",
    include: ["test/package.tests.ts"],
  },
});
