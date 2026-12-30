import { defineConfig } from "vitest/config";
import { HEALTH_CHECKS_SESSIONS } from "./vitest.integration.config";

// The session of the health checks and of the drain rules in Freelens dev (SPEC-0013, "Tests", "In Freelens, on the
// definitions and the fixtures"), on the cluster of the definitions with the fixtures of every state. It is not part of
// `pnpm test:integration` and runs only via `pnpm test:integration:health-checks`, a step of the long suite
// (docs/development/TESTING.md, "The long suite").
export default defineConfig({
  test: {
    name: "integration-health-checks",
    environment: "node",
    include: HEALTH_CHECKS_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
