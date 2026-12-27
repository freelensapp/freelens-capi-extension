import { defineConfig } from "vitest/config";
import { CONTROL_PLANES_SESSIONS } from "./vitest.integration.config";

// The session of the control planes in Freelens dev (SPEC-0011, "Tests", "In Freelens, on the definitions and the
// fixtures"), on the cluster of the definitions with the fixtures of every state, which it reads within 25 minutes of
// their apply. It is not part of `pnpm test:integration` and runs only via `pnpm test:integration:control-planes`, which
// the integration workflow runs in its full scope alone, in a step of its own, with a limit of its own, after the
// session of the MachinePools (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-control-planes",
    environment: "node",
    include: CONTROL_PLANES_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
