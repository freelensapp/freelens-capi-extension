import { defineConfig } from "vitest/config";
import { MACHINES_SESSIONS } from "./vitest.integration.config";

// The session of the Machines in Freelens dev (SPEC-0008, "Tests", "In Freelens, on the definitions and the fixtures"),
// on the cluster of the definitions with the fixtures of every state, which it reads within 25 minutes of their apply.
// It is not part of `pnpm test:integration` and runs only via `pnpm test:integration:machines`, which the integration
// workflow runs in a step of its own, with a limit of its own, after the step of the tests, and in its full scope after
// an apply of the fixtures of every state again too (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-machines",
    environment: "node",
    include: MACHINES_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
