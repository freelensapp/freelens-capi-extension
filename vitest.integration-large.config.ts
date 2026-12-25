import { defineConfig } from "vitest/config";
import { LARGE_SESSIONS } from "./vitest.integration.config";

// The session of the large management cluster in Freelens dev (SPEC-0006, P17), on the cluster of the definitions, which
// makes 200 Clusters and 2,200 Machines in a namespace of its own through the scripts of the test environment and
// deletes them at its end. It is not part of `pnpm test:integration` and runs only via
// `pnpm test:integration:large`, which the integration workflow runs in its full scope, in a step of its own after the
// step of the tests, with a limit of its own (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-large",
    environment: "node",
    include: LARGE_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
