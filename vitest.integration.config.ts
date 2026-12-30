import { defineConfig } from "vitest/config";
import { BaseSequencer } from "vitest/node";

import type { TestSpecification } from "vitest/node";

// The sessions of the real tier, which run on the cluster of the real project, in its job of test-environment.yaml,
// through vitest.integration-real-project.config.ts (docs/development/TESTING.md, "Continuous integration"), in the
// order that Vitest gives them but for the one that makes the objects of the IP addresses and of the runtime extensions and
// the five that write a state of the project, which run last (`realProjectOrder`).
export const REAL_PROJECT_SESSIONS = [
  "integration/__tests__/clusters-real.tests.ts",
  "integration/__tests__/clusters-sveltos.tests.ts",
  "integration/__tests__/cluster-tree-real.tests.ts",
  "integration/__tests__/overview-real.tests.ts",
  // The walk of the pass before a milestone review on the demo cluster (SPEC-0007, P1, P4).
  "integration/__tests__/pre-review-real.tests.ts",
  // The Machines of the real project, with the deletion of a worker held by the hooks of the scripts (SPEC-0008, "With
  // the real project").
  "integration/__tests__/machines-real.tests.ts",
  // The MachinePool of the real project, with a scale of it to 2 replicas and back (SPEC-0010, "With the real project").
  "integration/__tests__/machine-pools-real.tests.ts",
  // The ClusterClass of the real project and the topologies of its two Clusters (SPEC-0012, "With the real project").
  "integration/__tests__/cluster-classes-real.tests.ts",
  // The MachineDeployment and the MachineSets of the real project, with a rollout to its end (SPEC-0009, "With the real
  // project").
  "integration/__tests__/machine-deployments-real.tests.ts",
  // The control planes of the two Clusters of the real project (SPEC-0011, "With the real project").
  "integration/__tests__/control-planes-real.tests.ts",
  // The health check of a worker of the real project, that it marks and its owner remediates, and a drain rule (SPEC-0013,
  // "With the real project").
  "integration/__tests__/machine-health-checks-real.tests.ts",
  // The providers that `clusterctl` installs on the real project (SPEC-0016, "In Freelens").
  "integration/__tests__/providers-real.tests.ts",
  // The IP addresses that the IPAM provider of the real project gives, and its runtime extension (SPEC-0015, P16).
  "integration/__tests__/ip-addresses-real.tests.ts",
  // The scaling of a MachineDeployment and of a MachineSet of its own from their views (SPEC-0018, "Tests", R2).
  "integration/__tests__/actions-real.tests.ts",
];

// The session of the real tier that runs after all but the last five (`LAST_BUT_FOUR_REAL_PROJECT_SESSION`): the one that
// makes a pool, two claims and two ExtensionConfigs in a namespace of its own, and removes them. The sessions of the
// providers and of the walk ask that the project has none, and an end of this one that failed must not reach them; it
// touches no Cluster, so it runs before those that write one (SPEC-0015, P16).
export const LAST_BUT_FIVE_REAL_PROJECT_SESSION = "ip-addresses-real.tests.ts";

// The session of the real tier that runs after all but the last four (`LAST_BUT_THREE_REAL_PROJECT_SESSION`): the one that
// asks for the remediation of a worker of the real project, which its MachineSet replaces (SPEC-0013, "With the real
// project").
export const LAST_BUT_FOUR_REAL_PROJECT_SESSION = "machine-health-checks-real.tests.ts";

// The session of the real tier that runs after all but the last three (`LAST_BUT_TWO_REAL_PROJECT_SESSION`): the one that
// starts a rollout of the MachineDeployment of the real project and waits for its end, which replaces the workers and the
// MachineSet that the sessions before it read (SPEC-0009, "With the real project").
export const LAST_BUT_THREE_REAL_PROJECT_SESSION = "machine-deployments-real.tests.ts";

// The session of the real tier that runs after all but the last two (`LAST_BUT_ONE_REAL_PROJECT_SESSION`): the one that scales the
// MachinePool of the real project and back, whose instances change the network of the machine as they come and go
// (SPEC-0010, "With the real project").
export const LAST_BUT_TWO_REAL_PROJECT_SESSION = "machine-pools-real.tests.ts";

// The session of the real tier that runs after all but the last (`LAST_REAL_PROJECT_SESSION`): the one that deletes a worker of the real project, whose
// MachineDeployment replaces it. With no results of an earlier run Vitest runs the larger files first, and that session
// is the largest: first, a case of it that failed early would leave the deletion and the replacement, which change the
// network of the machine and scale the Cluster up, under the sessions after it.
export const LAST_BUT_ONE_REAL_PROJECT_SESSION = "machines-real.tests.ts";

// The session of the real tier that runs after the others: the one that makes a MachineDeployment and a MachineSet of its
// own in a Cluster of the real project and scales them from their views (SPEC-0018, "Tests", R2). The sessions before it
// count the MachineDeployments and the Machines of that Cluster, and its own check needs those of no other session.
export const LAST_REAL_PROJECT_SESSION = "actions-real.tests.ts";

// The sessions in the order given, with the one whose file has this name moved to the start or to the end.
export function withSessionAt<File extends { readonly moduleId: string }>(
  files: readonly File[],
  name: string,
  end: "first" | "last",
): File[] {
  const named = (file: File) => file.moduleId.endsWith(`/${name}`);
  const others = files.filter((file) => !named(file));

  return end === "first" ? [...files.filter(named), ...others] : [...others, ...files.filter(named)];
}

// The sessions of the real tier in the order in which they run: that of the IP addresses and of the runtime extensions,
// then those that write a state of the real project, last, that of the health checks, that of the MachineDeployments, that
// of the MachinePools, that of the Machines and then that of the actions, the others in the order given.
export function realProjectOrder<File extends { readonly moduleId: string }>(files: readonly File[]): File[] {
  return [
    LAST_BUT_FIVE_REAL_PROJECT_SESSION,
    LAST_BUT_FOUR_REAL_PROJECT_SESSION,
    LAST_BUT_THREE_REAL_PROJECT_SESSION,
    LAST_BUT_TWO_REAL_PROJECT_SESSION,
    LAST_BUT_ONE_REAL_PROJECT_SESSION,
    LAST_REAL_PROJECT_SESSION,
  ].reduce<File[]>((ordered, name) => withSessionAt(ordered, name, "last"), [...files]);
}

// The session of the large management cluster, which runs on the cluster of the definitions in a step of its own of
// the full scope of the integration workflow, after the step of the tests, through vitest.integration-large.config.ts
// (SPEC-0006, P17).
export const LARGE_SESSIONS = ["integration/__tests__/overview-large.tests.ts"];

// The session of the Machines (SPEC-0008, "Tests", "In Freelens, on the definitions and the fixtures"), which runs on
// the cluster of the definitions in a step of its own of the integration workflow, after the step of the tests, and in
// the full scope after an apply of the fixtures of every state again too, through vitest.integration-machines.config.ts:
// there it reads its rows inside the window of the marks of the fixtures, whatever the sessions of the step of the tests
// took, and the Machine that its case of P7 deletes and applies again harms no session of that step.
export const MACHINES_SESSIONS = ["integration/__tests__/machines.tests.ts"];

// The session of the MachineDeployments and of the MachineSets (SPEC-0009, "Tests", "In Freelens, on the definitions and
// the fixtures"), which runs on the cluster of the definitions in a step of its own of the full scope of the integration
// workflow, after the session of the Machines and inside the window of the same apply, through
// vitest.integration-machine-deployments.config.ts.
export const MACHINE_DEPLOYMENTS_SESSIONS = ["integration/__tests__/machine-deployments.tests.ts"];

// The session of the MachinePools (SPEC-0010, "Tests", "In Freelens, on the definitions and the fixtures"), which runs on
// the cluster of the definitions in a step of its own of the full scope of the integration workflow, after the session of
// the Machines and inside the window of the same apply, through vitest.integration-machine-pools.config.ts.
export const MACHINE_POOLS_SESSIONS = ["integration/__tests__/machine-pools.tests.ts"];

// The session of the control planes (SPEC-0011, "Tests", "In Freelens, on the definitions and the fixtures"), which runs on
// the cluster of the definitions in a step of its own of the full scope of the integration workflow, after the session of
// the MachinePools and inside the window of the same apply, through vitest.integration-control-planes.config.ts.
export const CONTROL_PLANES_SESSIONS = ["integration/__tests__/control-planes.tests.ts"];

// The session of the ClusterClasses and of the topologies (SPEC-0012, "Tests", "In Freelens, on the definitions and the
// fixtures"), which runs on the cluster of the definitions in a step of its own of the full scope of the integration
// workflow, after the session of the control planes and inside the window of the same apply, through
// vitest.integration-cluster-classes.config.ts.
export const CLUSTER_CLASSES_SESSIONS = ["integration/__tests__/cluster-classes.tests.ts"];

// The session of the events (SPEC-0017, "Tests", "In Freelens, on the definitions"), which runs on the cluster of the
// definitions in a step of its own of the full scope of the integration workflow, through
// vitest.integration-events.config.ts: it reads no state of the fixtures.
export const EVENTS_SESSIONS = ["integration/__tests__/events.tests.ts"];

// The session of the ClusterResourceSets (SPEC-0014, "Tests", "In Freelens"), which runs on the cluster of the definitions
// in a step of its own of the full scope of the integration workflow, after that of the events, through
// vitest.integration-cluster-resource-sets.config.ts: it reads no state of the fixtures either.
export const CLUSTER_RESOURCE_SETS_SESSIONS = ["integration/__tests__/cluster-resource-sets.tests.ts"];

// The session of the health checks and of the drain rules (SPEC-0013, "Tests", "In Freelens, on the definitions and the
// fixtures"), which runs on the cluster of the definitions in a step of its own of the full scope of the integration
// workflow, right after that of the ClusterResourceSets, through vitest.integration-health-checks.config.ts.
export const HEALTH_CHECKS_SESSIONS = ["integration/__tests__/health-checks.tests.ts"];

// The session of the providers (SPEC-0016, "Tests", "In Freelens"), which runs on the cluster of the definitions in a step
// of its own of the full scope of the integration workflow, right after that of the events, through
// vitest.integration-providers.config.ts: of the fixtures it reads only what no time changes, the entry of `clusterctl`
// of `no-status` and the Clusters.
export const PROVIDERS_SESSIONS = ["integration/__tests__/providers.tests.ts"];

// The session of the IP addresses and of the runtime extensions (SPEC-0015, "Tests", "In Freelens"), which runs on the
// cluster of the definitions in a step of its own of the full scope of the integration workflow, right after that of the
// providers and an apply of the fixtures of `ip-addresses` alone, through vitest.integration-ip-addresses.config.ts: a
// claim that names no Cluster changes its tone ten minutes after its creation.
export const IP_ADDRESSES_SESSIONS = ["integration/__tests__/ip-addresses.tests.ts"];

// The session of the actions (SPEC-0018, "Tests", "In Freelens, on the definitions"), which runs on the cluster of the
// definitions in a step of its own of the full scope of the integration workflow, right after that of the health checks,
// through vitest.integration-actions.config.ts: its frame writes, on objects of a namespace of its own.
export const ACTIONS_SESSIONS = ["integration/__tests__/actions.tests.ts"];

// The sessions of `pnpm test:integration` that its short scope, the one of a pull request, leaves out whole
// (`integration/__tests__/scope.ts`; docs/development/TESTING.md, "What a pull request runs"): the walk of the pass before
// a milestone review, with its planted cases, the restricted session, the session of the two extensions together, which
// downloads the package of the other one, and that of the controllers.
export const LONG_SCOPE_SESSIONS = [
  "integration/__tests__/pre-review.tests.ts",
  "integration/__tests__/pre-review-plants.tests.ts",
  "integration/__tests__/clusters-restricted.tests.ts",
  "integration/__tests__/clusters-kamaji.tests.ts",
  "integration/__tests__/controllers.tests.ts",
];

// The session of the overview reads the fixtures of every state as they are at the capture, which holds until the
// deletions of `deleting` and `kamaji-deleting` pass their 15 minutes, about 14 minutes and 47 seconds after the apply:
// it runs first, in the order that Vitest gives the others (SPEC-0006, "Notes and deviations", the fourth pull request).
export const FIRST_SESSION = "overview.tests.ts";

class OverviewFirst extends BaseSequencer {
  override async sort(files: TestSpecification[]): Promise<TestSpecification[]> {
    return withSessionAt(await super.sort(files), FIRST_SESSION, "first");
  }
}

// The integration tests attach to Freelens dev over CDP and drive one app, so
// they are not part of vitest.config.ts and run only via
// `pnpm test:integration`, on the cluster of the definitions.
export default defineConfig({
  test: {
    name: "integration",
    environment: "node",
    include: ["integration/__tests__/**/*.tests.ts"],
    exclude: [
      ...REAL_PROJECT_SESSIONS,
      ...LARGE_SESSIONS,
      ...MACHINES_SESSIONS,
      ...MACHINE_DEPLOYMENTS_SESSIONS,
      ...MACHINE_POOLS_SESSIONS,
      ...CONTROL_PLANES_SESSIONS,
      ...CLUSTER_CLASSES_SESSIONS,
      ...EVENTS_SESSIONS,
      ...CLUSTER_RESOURCE_SETS_SESSIONS,
      ...HEALTH_CHECKS_SESSIONS,
      ...PROVIDERS_SESSIONS,
      ...IP_ADDRESSES_SESSIONS,
      ...ACTIONS_SESSIONS,
      ...(process.env.TEST_SCOPE === "short" ? LONG_SCOPE_SESSIONS : []),
    ],
    // One app, one session at a time: each session installs the extension in
    // it, and the session of the fixtures opens its cluster.
    fileParallelism: false,
    sequence: { sequencer: OverviewFirst },
    // A process of its own for each file: a session that reaches a cluster
    // through the scripts of the test environment sets their private umask,
    // which a worker thread cannot.
    pool: "forks",
    testTimeout: 120_000,
    hookTimeout: 120_000,
  },
});
