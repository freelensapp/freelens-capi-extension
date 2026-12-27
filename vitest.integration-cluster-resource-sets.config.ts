import { defineConfig } from "vitest/config";
import { CLUSTER_RESOURCE_SETS_SESSIONS } from "./vitest.integration.config";

// The session of the ClusterResourceSets in Freelens dev (SPEC-0014, "Tests", "In Freelens"), on the cluster of the
// definitions, in a namespace of its own, with no state of the fixtures. It is not part of `pnpm test:integration` and
// runs only via `pnpm test:integration:cluster-resource-sets`, which the integration workflow runs in a step of its own
// of its full scope (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-cluster-resource-sets",
    environment: "node",
    include: CLUSTER_RESOURCE_SETS_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
