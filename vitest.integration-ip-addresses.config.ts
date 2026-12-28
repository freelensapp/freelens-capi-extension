import { defineConfig } from "vitest/config";
import { IP_ADDRESSES_SESSIONS } from "./vitest.integration.config";

// The session of the IP addresses and of the runtime extensions in Freelens dev (SPEC-0015, "Tests", "In Freelens"), on
// the cluster of the definitions, with the fixtures of `ip-addresses` and the ExtensionConfigs applied right before it. It
// is not part of `pnpm test:integration` and runs only via `pnpm test:integration:ip-addresses`, which the integration
// workflow runs in a step of its own of its full scope (docs/development/TESTING.md, "Continuous integration").
export default defineConfig({
  test: {
    name: "integration-ip-addresses",
    environment: "node",
    include: IP_ADDRESSES_SESSIONS,
    // One app, one session at a time.
    fileParallelism: false,
    // A process of its own for each file: the scripts set their private umask, which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
