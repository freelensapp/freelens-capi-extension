import { defineConfig } from "vitest/config";
import { EVENTS_SESSIONS } from "./vitest.integration.config";

// The session of the events in Freelens dev (SPEC-0017, "Tests", "In Freelens, on the definitions"), on the cluster of
// the definitions, in a namespace of its own, with no state of the fixtures. It is not part of `pnpm test:integration`
// and runs only via `pnpm test:integration:events`, which the integration workflow runs in a step of its own of its full
// scope (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-events",
    environment: "node",
    include: EVENTS_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
