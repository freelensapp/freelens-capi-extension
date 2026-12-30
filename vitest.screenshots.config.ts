import { defineConfig } from "vitest/config";

// The pictures of the README, which `pnpm screenshots` takes in the official Freelens that it starts (SPEC-0027, P7), and
// `pnpm screenshots:take` in the one that is up. It is no suite: no workflow and no step of the long suite runs it.
export default defineConfig({
  test: {
    name: "screenshots",
    environment: "node",
    include: ["integration/screenshots.tests.ts"],
    // A process of its own: the scripts of the test environment set their private umask, which a worker thread cannot.
    pool: "forks",
  },
});
