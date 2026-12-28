import { defineConfig } from "vitest/config";
import { ACTIONS_SESSIONS } from "./vitest.integration.config";

// The session of the actions in Freelens dev (SPEC-0018, "Tests", "In Freelens, on the definitions"), on the cluster of
// the definitions, in a namespace of its own, with no state of the fixtures. It is not part of `pnpm test:integration`
// and runs only via `pnpm test:integration:actions`, which the integration workflow runs in a step of its own of its full
// scope (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-actions",
    environment: "node",
    include: ACTIONS_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
