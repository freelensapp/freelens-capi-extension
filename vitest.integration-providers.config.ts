import { defineConfig } from "vitest/config";
import { PROVIDERS_SESSIONS } from "./vitest.integration.config";

// The session of the providers in Freelens dev (SPEC-0016, "Tests", "In Freelens"), on the cluster of the definitions,
// with objects of a namespace of its own. It is not part of `pnpm test:integration` and runs only via
// `pnpm test:integration:providers`, which the integration workflow runs in a step of its own of its full scope
// (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-providers",
    environment: "node",
    include: PROVIDERS_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
