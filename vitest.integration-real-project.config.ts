import { defineConfig } from "vitest/config";
import { BaseSequencer } from "vitest/node";
import { REAL_PROJECT_SESSIONS, realProjectOrder } from "./vitest.integration.config";

import type { TestSpecification } from "vitest/node";

// The sessions of the real tier in Freelens dev (SPEC-0004, "With the real project"; docs/development/TESTING.md,
// "Tests of the real tier"), which open the cluster of the real project and reach it through the scripts of the test
// environment. They are not part of `pnpm test:integration` and run only via `pnpm test:integration:real-project`,
// which the job of the real project of test-environment.yaml runs, on each release of Freelens of the integration
// tests, before it takes the environment down.

// The sessions that write a state of the real project last, after the others in the order that Vitest gives them, with
// that of the IP addresses and of the runtime extensions, which makes objects of its own and removes them (SPEC-0015,
// P16), just before them: that of the health checks, which has a worker remediated (SPEC-0013, "With the real project"),
// that of the MachineDeployments, which starts a rollout (SPEC-0009, "With the real project"), that of the MachinePools,
// which scales a pool and back (SPEC-0010, "With the real project"), then that of the Machines, which deletes a worker
// of the real project. Each ends once the project is at rest again, so no other session of the tier runs over the
// rollout, the scale or the deletion (SPEC-0008, "Notes and deviations").
class WritersLast extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return realProjectOrder(await super.sort(files));
  }
}

export default defineConfig({
  test: {
    name: "integration-real-project",
    environment: "node",
    include: REAL_PROJECT_SESSIONS,
    // One app and one real project, one session at a time: each holds the lock of the state folder of the scripts.
    fileParallelism: false,
    sequence: { sequencer: WritersLast },
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
