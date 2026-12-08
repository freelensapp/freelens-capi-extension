import { defineConfig } from "vitest/config";
import { BaseSequencer } from "vitest/node";
import { LAST_REAL_PROJECT_SESSION, REAL_PROJECT_SESSIONS, withSessionAt } from "./vitest.integration.config";

import type { TestSpecification } from "vitest/node";

// The sessions of the real tier in Freelens dev (SPEC-0004, "With the real project"; docs/development/TESTING.md,
// "Tests of the real tier"), which open the cluster of the real project and reach it through the scripts of the test
// environment. They are not part of `pnpm test:integration` and run only via `pnpm test:integration:real-project`,
// which the job of the real project of test-environment.yaml runs, on each release of Freelens of the integration
// tests, before it takes the environment down.

// The session of the Machines last, in the order that Vitest gives the others: it deletes a worker of the real project
// and ends once the Cluster reports what it reported before, so no other session of the tier runs over its deletion
// (SPEC-0008, "Notes and deviations").
class MachinesLast extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return withSessionAt(await super.sort(files), LAST_REAL_PROJECT_SESSION, "last");
  }
}

export default defineConfig({
  test: {
    name: "integration-real-project",
    environment: "node",
    include: REAL_PROJECT_SESSIONS,
    // One app and one real project, one session at a time: each holds the lock of the state folder of the scripts.
    fileParallelism: false,
    sequence: { sequencer: MachinesLast },
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
