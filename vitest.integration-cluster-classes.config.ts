import { defineConfig } from "vitest/config";
import { CLUSTER_CLASSES_SESSIONS } from "./vitest.integration.config";

// The session of the ClusterClasses and of the topologies in Freelens dev (SPEC-0012, "Tests", "In Freelens, on the
// definitions and the fixtures"), on the cluster of the definitions with the fixtures of every state, which it reads
// within 25 minutes of their apply. It is not part of `pnpm test:integration` and runs only via
// `pnpm test:integration:cluster-classes`, a step of the long suite, after the session of the control planes
// (docs/development/TESTING.md, "The long suite").
export default defineConfig({
  test: {
    name: "integration-cluster-classes",
    environment: "node",
    include: CLUSTER_CLASSES_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
