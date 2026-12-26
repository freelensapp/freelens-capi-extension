import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURE_STATES, fixtureRelease } from "../e2e/scripts/states.mts";
import { coherenceProblems } from "./fixture-coherence";
import { fixtureSet, fixtureSetWithClass, STATES } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

// The cases of the agreement inside a fixture set (SPEC-0012, P15): sets captured from the real project, on which a
// rule that finds something is wrong; the six sets of a managed topology, the one of the IP addresses (SPEC-0015, P15)
// and `bootstrap-content` (SPEC-0014), written by hand, with the words of their messages; and each rule with a copy of
// a set that a case changes, and every line that the change gives.

// An object of a set, which a case changes.
type Writable = Record<string, any>;

const HEALTHY = "freelens-capi-healthy";
const UPGRADING = "freelens-capi-upgrading";
const POOLS = "freelens-capi-machine-pools";
const WITHOUT_MACHINES = "freelens-capi-pool-without-machines";
const POOL_STATES = "freelens-capi-pool-states";
const TWO_STEPS = "freelens-capi-topology-states";
const BLOCKED = "freelens-capi-topology-hook-blocked";
const CHECKS = "freelens-capi-health-check-states";
const BOOTSTRAP_CONTENT = "freelens-capi-bootstrap-content";
const WEIGHT = "devmachine.infrastructure.cluster.x-k8s.io/weight";
const STEP = "topology.internal.cluster.x-k8s.io/upgrade-step";
const HOOKS = "runtime.cluster.x-k8s.io/pending-hooks";

// The lines of a copy of a set with a change: `of` gives the case the first object of a kind, or the one of a name.
function linesOf(state: string, change: (of: (kind: string, name?: string) => Writable) => void): string[] {
  const objects = structuredClone(fixtureSet(state));

  change((kind, name) => {
    const found = objects.find((each) => each.kind === kind && (name === undefined || each.metadata.name === name));

    if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in ${state}`);
    return found;
  });
  return coherenceProblems(objects as KubeObject[], releaseOf(state));
}

// The release of Cluster API that the README of a set names.
function releaseOf(state: string): string {
  return fixtureRelease(readFileSync(join(import.meta.dirname, "../integration/fixtures", state, "README.md"), "utf8"));
}

function condition(object: Writable, type: string): Writable {
  return object.status.conditions.find((each: Writable) => each.type === type);
}

function deprecated(object: Writable, type: string): Writable {
  return object.status.deprecated.v1beta1.conditions.find((each: Writable) => each.type === type);
}

// The names of some workers of health-check-states, as a message quotes a list of them.
function targets(...suffixes: readonly string[]): string {
  return JSON.stringify(suffixes.map((suffix) => `${CHECKS}-workers-${suffix}`));
}

// Other words in the message of the topology of a Cluster, in the three conditions that hold it.
function reword(cluster: Writable, words: string, others: string): void {
  for (const each of [
    condition(cluster, "TopologyReconciled"),
    condition(cluster, "Available"),
    deprecated(cluster, "TopologyReconciled"),
  ]) {
    expect(each.message).toContain(words);
    each.message = each.message.replace(words, others);
  }
}

// The lines of the messages of a set but for those of its ClusterClasses, each once, with a mark in the place of what
// differs from one set to another: the names, the versions, the numbers and the times.
function wordsOf(state: string): string[] {
  const messages: string[] = [];

  JSON.stringify(
    fixtureSet(state).map((object) => object.kind !== "ClusterClass" && object.status),
    (key, value) => {
      if (key === "message") messages.push(value);
      return value;
    },
  );
  const lines = messages
    .flatMap((message) => message.split("\n"))
    .map((line) =>
      line
        .trim()
        .replace(/\d{4}-\d\d-\d\dT[\d:]+Z/g, "TIME")
        .replace(/v\d+\.\d+\.\d+/g, "VERSION")
        .replace(/(?<![\w-])(?:freelens-capi-|worker-|default\/)[\w-]+/g, "NAME")
        .replace(/\b\d+\b/g, "N"),
    );

  return [...new Set(lines)].filter((line) => line !== "");
}

describe("the agreement of the objects of a set (SPEC-0012, P15)", () => {
  it.each(["healthy", "without-topology", "machine-pools"])(
    "is whole in %s, captured from the real project at rest",
    (state) => {
      expect(coherenceProblems(fixtureSet(state), releaseOf(state))).toEqual([]);
    },
  );

  it("is whole in machine-pool-without-machines, derived from machine-pools by hand", () => {
    const state = "machine-pool-without-machines";

    expect(coherenceProblems(fixtureSet(state), releaseOf(state))).toEqual([]);
  });

  // The controller writes the condition from v1.15 on, on a pool whose provider keeps Machines, also while there is none
  // (the rule of a MachinePool).
  it("has the condition MachinesUpToDate on a MachinePool of v1.15 whose provider keeps Machines, and on no other", () => {
    const read = STATES.flatMap((state) =>
      fixtureSet(state)
        .filter((each) => each.kind === "MachinePool" && each.status !== undefined)
        .map((each) => [each.metadata.name, releaseOf(state), condition(each, "MachinesUpToDate")?.reason]),
    );

    expect(read).toEqual([
      [`${BOOTSTRAP_CONTENT}-mp-0`, "v1.15.1", "NoReplicas"],
      [`${POOL_STATES}-autoscaled`, "v1.15.1", undefined],
      [`${POOL_STATES}-many`, "v1.15.1", undefined],
      [`${POOL_STATES}-no-machine-yet`, "v1.15.1", "NoReplicas"],
      [`${POOL_STATES}-paused`, "v1.15.1", undefined],
      [`${POOL_STATES}-provisioning`, "v1.15.1", undefined],
      [`${POOL_STATES}-removed-w4f6j`, "v1.15.1", undefined],
      [`${POOL_STATES}-scaling-up-k7v2m`, "v1.15.1", undefined],
      [`${POOL_STATES}-two-versions-b5n8k`, "v1.15.1", undefined],
      [`${WITHOUT_MACHINES}-mp-0-th24z`, "v1.15.1", undefined],
      [`${POOLS}-mp-0-th24z`, "v1.15.1", "UpToDate"],
      [`${TWO_STEPS}-mp-0-h2sgt`, "v1.14.4", undefined],
    ]);
  });

  it.each([
    ["no-status", "which no controller has read yet"],
    ["paused", "whose Cluster keeps the summary that it had"],
    ["deleting", "whose MachineDeployment keeps its deprecated counters"],
    ["rollout-states", "whose paused MachineDeployment has no newest MachineSet"],
    ["remediation", "whose MachineHealthCheck counts one unhealthy Machine"],
    ["scaling-up-held", "whose messages name an object with its namespace"],
    ["kamaji-provisioning", "whose Cluster has no workers to count"],
    ["machine-pool-without-machines", "whose MachinePool takes its replicas as ready"],
    ["machine-pool-states", "one of whose MachinePools has no provider ID and another no Machine yet"],
  ])("is whole in %s, %s", (state) => {
    expect(coherenceProblems(fixtureSet(state), releaseOf(state))).toEqual([]);
  });

  it.each([
    "health-check-states",
    "topology-states",
    "topology-failed",
    "topology-hook-blocked",
    "topology-deferred",
    "topology-pending",
    "topology-shared-class",
    "ip-addresses",
    "bootstrap-content",
  ])("is whole in %s, written by hand", (state) => {
    expect(coherenceProblems(fixtureSetWithClass(state), releaseOf(state))).toEqual([]);
  });

  it("is that of v1.15 in health-check-states too, but for the two things that its README names (SPEC-0013, F14)", () => {
    const set = fixtureSet("health-check-states");
    const withNode = set.filter((each: Writable) => each.kind === "Machine" && each.status.nodeRef !== undefined);

    expect(releaseOf("health-check-states")).toBe("v1.14.4");
    expect(withNode).toHaveLength(11);
    expect(coherenceProblems(set, "v1.15.1").sort()).toEqual([
      ...withNode.map(
        ({ metadata }) => `Machine ${metadata.name}: status.version is undefined, and should be "v1.37.0"`,
      ),
      "MachineHealthCheck at-the-bound: status.currentHealthy is 1, and should be 2",
      "MachineHealthCheck at-the-bound: status.remediationsAllowed is 0, and should be 1",
    ]);
  });

  // The release wrote the words of the captured sets, so a line written by hand says those of one of them. The lines
  // that no capture holds are here, as their controllers write them, and a line that a new capture no longer holds
  // comes here too, once it is read in the sources of the release. The cases of the sets hold the messages of the
  // classes (src/common/status/fixtures.test.ts). Those of `bootstrap-content` are the errors of the bootstrap
  // provider, the waits of a Machine and of a MachinePool with no bootstrap data.
  it.each<[string, string[]]>([
    [
      "health-check-states",
      [
        "* Machines NAME, NAME: Waiting for remediation",
        "* NodeHealthy: Node NAME has been deleted while the Machine still exists",
        "* HealthCheckSucceeded:",
        "* Health check failed:",
        "* Node NAME has been deleted",
        "* Node.AllConditions: Kubelet stopped posting node status.",
        "* Condition Ready on Node is reporting status Unknown with reason NodeStatusUnknown for more than 5m0s",
        "And N Machines with other issues",
        "And N Machine with status unknown",
        "* Machines NAME, NAME, NAME, ... (N more): Condition UpToDate not yet reported",
        "Node NAME has been deleted while the Machine still exists",
        "Health check failed:",
        "Waiting for remediation",
        "* Node.Ready: Kubelet stopped posting node status.",
        "Condition Ready on Node is reporting status Unknown with reason NodeStatusUnknown for more than 5m0s",
        "Node condition MemoryPressure is Unknown. Node condition DiskPressure is Unknown. Node condition PIDPressure is Unknown. Node condition Ready is Unknown",
        "* Node failed to report startup in 10m0s",
        "Node failed to report startup in 10m0s",
        "* Deleting: Machine deletion in progress, stage: DrainingNode",
        "Drain not completed yet (started at TIME):",
        "* Pod NAME: deletionTimestamp set, but still not removed from the Node",
        "* Pod NAME: cannot evict pod as it would violate the pod's disruption budget. The disruption budget store needs N healthy pods and has N currently",
        "Remediation is not allowed, the number of not started or unhealthy machines exceeds maxUnhealthy (total: N, unhealthy: N, maxUnhealthy: N%)",
        "Remediation is not allowed, the number of not started or unhealthy machines does not fall within the range (total: N, unhealthy: N, unhealthyRange: [N-N])",
        "MachineHealthCheck has the cluster.x-k8s.io/paused annotation",
        "* Machine NAME: Waiting for remediation",
      ],
    ],
    [
      "topology-states",
      [
        "* KubeadmControlPlane pending upgrade to version VERSION",
        "* MachineDeployment NAME upgrading to version VERSION (VERSION pending)",
        "* MachineDeployment NAME upgrade to version VERSION deferred using defer-upgrade or hold-upgrade-sequence annotations",
        "* MachinePool NAME upgrading to version VERSION (VERSION pending)",
        "* example.com/StorageReady: Condition not yet reported",
        "* Deleting: Machine deletion in progress, stage: DrainingNode",
        "Machine is being deleted",
        "Drain not completed yet (started at TIME):",
        "* Pod NAME: deletionTimestamp set, but still not removed from the Node",
      ],
    ],
    [
      "topology-failed",
      [
        "* TopologyReconciled: ClusterClass is not successfully reconciled: ClusterClass.status.observedGeneration must be N, but is N",
        "ClusterClass is not successfully reconciled: ClusterClass.status.observedGeneration must be N, but is N",
      ],
    ],
    [
      "topology-hook-blocked",
      [
        "* Following hooks are blocking upgrade: BeforeClusterUpgrade: annotation before-upgrade.hook.cluster.cluster.x-k8s.io/maintenance-window is set",
        "* KubeadmControlPlane pending upgrade to version VERSION",
      ],
    ],
    [
      "topology-deferred",
      [
        "* MachineDeployments NAME, NAME upgrade to version VERSION deferred using defer-upgrade or hold-upgrade-sequence annotations",
      ],
    ],
    ["topology-pending", ["* MachineDeployments NAME, NAME, NAME, ... (N more) pending upgrade to version VERSION"]],
    ["topology-shared-class", []],
    // The words of a pool and of the providers of the claims, which the test environment does not run.
    [
      "ip-addresses",
      [
        "The range of the pool has no prefix",
        "The address is not allocated yet",
        "No free address in AddressPool ready",
      ],
    ],
    [
      "bootstrap-content",
      [
        "* DataSecretAvailable:",
        '* Failed to prepare spec.files: failed to render templates: failed to execute template for file "/etc/never-shown-md-file-path\\n": template: /etc/never-shown-md-file-path',
        '* :N:N: executing "/etc/never-shown-md-file-path\\n" at <{{template "never-shown-md-template-name"}}>: template "never-shown-md-template-name" not defined',
        "* ContainerProvisioned: WaitingForBootstrapData",
        "* NodeHealthy: Waiting for DevMachine to report spec.providerID",
        "* CertificatesAvailable: Please check controller logs for errors",
        "* ReplicasReady: Condition not yet reported",
        'Failed to prepare spec.files: failed to render templates: failed to execute template for file "/etc/never-shown-md-file-path\\n": template: /etc/never-shown-md-file-path',
        ':N:N: executing "/etc/never-shown-md-file-path\\n" at <{{template "never-shown-md-template-name"}}>: template "never-shown-md-template-name" not defined',
        'failed to render templates: failed to execute template for file "/etc/never-shown-md-file-path\\n": template: /etc/never-shown-md-file-path',
        '* DataSecretAvailable: Failed to prepare spec.files: failed to resolve file source: secret not found: NAME/never-shown-pool-file-secret: secrets "never-shown-pool-file-secret" not found',
        'Failed to prepare spec.files: failed to resolve file source: secret not found: NAME/never-shown-pool-file-secret: secrets "never-shown-pool-file-secret" not found',
        'failed to resolve file source: secret not found: NAME/never-shown-pool-file-secret: secrets "never-shown-pool-file-secret" not found',
        "for certificate: ca: missing crt data",
        "Waiting for DevMachine to report spec.providerID",
      ],
    ],
  ])("says in the messages of %s the words of a captured set, but for these", (state, own) => {
    const captured = new Set(FIXTURE_STATES.filter((each) => each.capture).flatMap((each) => wordsOf(each.name)));

    expect(wordsOf(state).filter((line) => !captured.has(line))).toEqual(own);
  });

  it.each<[string, string, Parameters<typeof linesOf>[1], string[]]>([
    [
      "an owner that the set does not hold",
      "healthy",
      (of) => {
        of("DevCluster").metadata.ownerReferences[0].name = "freelens-capi-other";
      },
      [`DevCluster ${HEALTHY}-8fgcf: its owner cluster.x-k8s.io/v1beta2 Cluster freelens-capi-other is not in the set`],
    ],
    [
      "an owner at another version",
      "healthy",
      (of) => {
        of("KubeadmConfig").metadata.ownerReferences[0].apiVersion = "cluster.x-k8s.io/v1beta1";
      },
      [
        `KubeadmConfig ${HEALTHY}-d2lgq-zqlcx: its owner cluster.x-k8s.io/v1beta1 Machine ${HEALTHY}-d2lgq-zqlcx is not`,
      ],
    ],
    [
      "a MachineSet that counts other Machines than its own, and so the sum of its MachineDeployment",
      "healthy",
      (of) => {
        of("MachineSet").status.readyReplicas = 1;
      },
      [
        `MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb: status.readyReplicas is 1, and should be 2`,
        `MachineDeployment ${HEALTHY}-md-0-m9x7h: status.readyReplicas is 2, and should be 1`,
      ],
    ],
    [
      "a version that is not the one of the kubelet",
      "healthy",
      (of) => {
        of("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`).status.nodeInfo.kubeletVersion = "v1.36.4";
      },
      [
        `MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb: status.versions is [{"replicas":2,"version":"v1.37.0"}], and should be [{"version":"v1.36.4","replicas":1},{"version":"v1.37.0","replicas":1}]`,
      ],
    ],
    [
      "a Cluster that does not count the worker Machine that it owns itself, one replica that it wants",
      "bootstrap-content",
      (of) => {
        Object.assign(of("Cluster").status.workers, {
          desiredReplicas: 2,
          replicas: 1,
          versions: [{ version: "v1.37.0", replicas: 1 }],
        });
      },
      [
        `Cluster ${BOOTSTRAP_CONTENT}: status.workers.desiredReplicas is 2, and should be 3`,
        `Cluster ${BOOTSTRAP_CONTENT}: status.workers.replicas is 1, and should be 2`,
        `Cluster ${BOOTSTRAP_CONTENT}: status.workers.versions is [{"version":"v1.37.0","replicas":1}], and should be`,
      ],
    ],
    [
      "a count of what is missing on a MachinePool whose provider has no replicas yet",
      "bootstrap-content",
      (of) => {
        of("MachinePool").status.deprecated.v1beta1.unavailableReplicas = 1;
      },
      [
        `MachinePool ${BOOTSTRAP_CONTENT}-mp-0: status.deprecated.v1beta1.unavailableReplicas is 1, and should be undefined`,
      ],
    ],
    [
      "a Machine with no version, which its MachinePool counts in none",
      "machine-pools",
      (of) => {
        const machine = of("Machine", "worker-bpnyd0");

        machine.spec.version = undefined;
        machine.status.nodeInfo = undefined;
        machine.status.version = undefined;
      },
      [
        `MachinePool ${POOLS}-mp-0-th24z: status.versions is [{"replicas":1,"version":"v1.37.0"}], and should be undefined`,
      ],
    ],
    [
      "a Machine of v1.15 that does not repeat the version of its kubelet",
      "ip-addresses",
      (of) => {
        of("Machine").status.version = undefined;
      },
      ['Machine freelens-capi-ip-addresses-control-plane-q7m4t: status.version is undefined, and should be "v1.37.0"'],
    ],
    [
      "a Machine of v1.14 that repeats it, in a field that this release has not",
      "healthy",
      (of) => {
        of("Machine", `${HEALTHY}-d2lgq-zqlcx`).status.version = "v1.37.0";
      },
      [`Machine ${HEALTHY}-d2lgq-zqlcx: status.version is "v1.37.0", and should be undefined`],
    ],
    [
      "a KubeadmControlPlane that counts other Machines than its own, and so its Cluster",
      "healthy",
      (of) => {
        of("KubeadmControlPlane").status.availableReplicas = 0;
      },
      [
        `KubeadmControlPlane ${HEALTHY}-d2lgq: status.availableReplicas is 0, and should be 1`,
        `Cluster ${HEALTHY}: status.controlPlane.availableReplicas is 1, and should be 0`,
      ],
    ],
    [
      "a KubeadmControlPlane whose version is not its oldest",
      "upgrading",
      (of) => {
        of("KubeadmControlPlane").status.version = "v1.37.0";
      },
      [`KubeadmControlPlane ${UPGRADING}-52g8b: status.version is "v1.37.0", and should be "v1.36.4"`],
    ],
    [
      "the deprecated counters of a KubeadmControlPlane",
      "upgrading",
      (of) => {
        Object.assign(of("KubeadmControlPlane").status.deprecated.v1beta1, {
          updatedReplicas: 2,
          unavailableReplicas: 0,
        });
      },
      [
        `KubeadmControlPlane ${UPGRADING}-52g8b: status.deprecated.v1beta1.updatedReplicas is 2, and should be 1`,
        `KubeadmControlPlane ${UPGRADING}-52g8b: status.deprecated.v1beta1.unavailableReplicas is 0, and should be 1`,
      ],
    ],
    [
      "a MachineDeployment that is not the sum of its MachineSets, and so its Cluster",
      "healthy",
      (of) => {
        of("MachineDeployment").status.replicas = 3;
      },
      [
        `MachineDeployment ${HEALTHY}-md-0-m9x7h: status.replicas is 3, and should be 2`,
        `Cluster ${HEALTHY}: status.workers.replicas is 2, and should be 3`,
      ],
    ],
    [
      "the deprecated counters of a MachineDeployment",
      "healthy",
      (of) => {
        Object.assign(of("MachineDeployment").status.deprecated.v1beta1, {
          updatedReplicas: 1,
          readyReplicas: 1,
          availableReplicas: 1,
          unavailableReplicas: 1,
        });
      },
      [
        `MachineDeployment ${HEALTHY}-md-0-m9x7h: status.deprecated.v1beta1.updatedReplicas is 1, and should be 2`,
        `MachineDeployment ${HEALTHY}-md-0-m9x7h: status.deprecated.v1beta1.readyReplicas is 1, and should be 2`,
        `MachineDeployment ${HEALTHY}-md-0-m9x7h: status.deprecated.v1beta1.availableReplicas is 1, and should be 2`,
        `MachineDeployment ${HEALTHY}-md-0-m9x7h: status.deprecated.v1beta1.unavailableReplicas is 1, and should be 0`,
      ],
    ],
    [
      "nothing of a MachineSet that asks fewer Machines than it has, since none is unavailable",
      "healthy",
      (of) => {
        of("MachineSet").spec.replicas = 1;
      },
      [],
    ],
    [
      "a MachinePool that counts other Machines than its own, and so its Cluster",
      "machine-pools",
      (of) => {
        of("MachinePool").status.upToDateReplicas = 0;
        of("MachinePool").status.deprecated.v1beta1.unavailableReplicas = 2;
      },
      [
        `MachinePool ${POOLS}-mp-0-th24z: status.upToDateReplicas is 0, and should be 1`,
        `MachinePool ${POOLS}-mp-0-th24z: status.deprecated.v1beta1.unavailableReplicas is 2, and should be 1`,
        `Cluster ${POOLS}: status.workers.upToDateReplicas is 1, and should be 0`,
      ],
    ],
    [
      "nothing of a MachinePool whose replicas are all available, which leaves out the count of the others",
      "machine-pools",
      (of) => {
        Object.assign(of("MachinePool").status.deprecated.v1beta1, {
          availableReplicas: 1,
          unavailableReplicas: undefined,
        });
      },
      [],
    ],
    [
      "a MachinePool whose provider names no Machines, which takes every replica as ready, and as up to date those that it asks",
      "machine-pool-without-machines",
      (of) => {
        of("MachinePool").status.readyReplicas = 0;
        of("MachinePool").spec.replicas = 2;
      },
      [
        `MachinePool ${WITHOUT_MACHINES}-mp-0-th24z: status.readyReplicas is 0, and should be 1`,
        `MachinePool ${WITHOUT_MACHINES}-mp-0-th24z: status.upToDateReplicas is 1, and should be 2`,
        `Cluster ${WITHOUT_MACHINES}: status.workers.desiredReplicas is 1, and should be 2`,
        `Cluster ${WITHOUT_MACHINES}: status.workers.readyReplicas is 1, and should be 0`,
      ],
    ],
    [
      "a MachinePool with no provider ID that has a deprecated counter, since the controller counted no Node of it",
      "machine-pool-states",
      (of) => {
        of("MachinePool", `${POOL_STATES}-provisioning`).status.deprecated.v1beta1.readyReplicas = 1;
      },
      [
        `MachinePool ${POOL_STATES}-provisioning: status.deprecated.v1beta1.readyReplicas is 1, and should be undefined`,
      ],
    ],
    [
      "a MachinePool whose provider did not provision it that takes its replicas, and so its Cluster",
      "machine-pool-states",
      (of) => {
        of("MachinePool", `${POOL_STATES}-provisioning`).status.replicas = 0;
        of("MachinePool", `${POOL_STATES}-provisioning`).status.phase = "Running";
      },
      [
        `MachinePool ${POOL_STATES}-provisioning: status.replicas is 0, and should be undefined`,
        `MachinePool ${POOL_STATES}-provisioning: status.phase is "Running", and should be "Provisioning"`,
      ],
    ],
    [
      "a MachinePool with provider IDs that leaves out its deprecated counters, one of them that its phase reads",
      "machine-pool-states",
      (of) => {
        const counters = of("MachinePool", `${POOL_STATES}-scaling-up-k7v2m`).status.deprecated.v1beta1;

        counters.availableReplicas = undefined;
        of("MachinePool", `${POOL_STATES}-many`).status.deprecated.v1beta1.readyReplicas = undefined;
      },
      [
        `MachinePool ${POOL_STATES}-many: status.phase is "Running", and should be "ScalingUp"`,
        `MachinePool ${POOL_STATES}-scaling-up-k7v2m: status.deprecated.v1beta1.unavailableReplicas is undefined, and should be 3`,
      ],
    ],
    [
      "a MachinePool with a wrong count of the replicas that are not available, 0 written as a number among them",
      "machine-pool-states",
      (of) => {
        of("MachinePool", `${POOL_STATES}-autoscaled`).status.deprecated.v1beta1.unavailableReplicas = 1;
        of("MachinePool", `${POOL_STATES}-paused`).status.deprecated.v1beta1.unavailableReplicas = 0;
      },
      [
        `MachinePool ${POOL_STATES}-autoscaled: status.deprecated.v1beta1.unavailableReplicas is 1, and should be undefined`,
        `MachinePool ${POOL_STATES}-paused: status.deprecated.v1beta1.unavailableReplicas is 0, and should be undefined`,
      ],
    ],
    [
      "a MachinePool with a phase of another scale: of one that something else scales, of one that asks fewer, of one deleting",
      "machine-pool-states",
      (of) => {
        of("MachinePool", `${POOL_STATES}-autoscaled`).status.phase = "ScalingDown";
        of("MachinePool", `${POOL_STATES}-paused`).status.deprecated.v1beta1.readyReplicas = 2;
        of("MachinePool", `${POOL_STATES}-removed-w4f6j`).status.phase = "Running";
      },
      [
        `MachinePool ${POOL_STATES}-autoscaled: status.phase is "ScalingDown", and should be "Scaling"`,
        `MachinePool ${POOL_STATES}-paused: status.phase is "Running", and should be "ScalingDown"`,
        `MachinePool ${POOL_STATES}-removed-w4f6j: status.phase is "Running", and should be "Deleting"`,
      ],
    ],
    [
      "a MachinePool whose provider did not provision it, that waits for its bootstrap data, with the phase of one that has it",
      "machine-pool-states",
      (of) => {
        of("MachinePool", `${POOL_STATES}-provisioning`).status.initialization.bootstrapDataSecretCreated = undefined;
      },
      [`MachinePool ${POOL_STATES}-provisioning: status.phase is "Provisioning", and should be "Pending"`],
    ],
    [
      "a MachinePool whose provider did not provision it, that has Nodes, with the phase of one that has none",
      "machine-pool-states",
      (of) => {
        of("MachinePool", `${POOL_STATES}-provisioning`).status.nodeRefs = [{ name: "a-node" }];
      },
      [`MachinePool ${POOL_STATES}-provisioning: status.phase is "Provisioning", and should be "Provisioned"`],
    ],
    [
      "a Cluster that repeats other counters than those of its control plane and of its workers",
      "healthy",
      (of) => {
        of("Cluster").status.controlPlane.versions = undefined;
        of("Cluster").status.workers.desiredReplicas = 3;
      },
      [
        `Cluster ${HEALTHY}: status.controlPlane.versions is undefined, and should be [{"version":"v1.37.0","replicas":1}]`,
        `Cluster ${HEALTHY}: status.workers.desiredReplicas is 3, and should be 2`,
      ],
    ],
    [
      "a DevMachine of the control plane with no weight behind the load balancer, and one of a worker that has it",
      "healthy",
      (of) => {
        of("DevMachine", `${HEALTHY}-d2lgq-zqlcx`).metadata.annotations[WEIGHT] = undefined;
        of("DevMachine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`).metadata.annotations[WEIGHT] = "100";
      },
      [
        `DevMachine ${HEALTHY}-d2lgq-zqlcx: metadata.annotations.${WEIGHT} is undefined, and should be "100"`,
        `DevMachine ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg: metadata.annotations.${WEIGHT} is "100", and should be undefined`,
      ],
    ],
    [
      "the weight of a DevMachine whose container is not there yet, and of one whose Machine is being deleted",
      "upgrading",
      (of) => {
        condition(of("DevMachine", `${UPGRADING}-52g8b-xr8w4`), "ContainerProvisioned").status = "False";
        of("Machine", `${UPGRADING}-52g8b-2xtlv`).metadata.deletionTimestamp = "2025-12-31T23:59:59Z";
      },
      [
        `DevMachine ${UPGRADING}-52g8b-2xtlv: metadata.annotations.${WEIGHT} is "100", and should be "0"`,
        `DevMachine ${UPGRADING}-52g8b-xr8w4: metadata.annotations.${WEIGHT} is "100", and should be undefined`,
      ],
    ],
    [
      "a plan of the workers without the step that some of them have taken, whose message is the same",
      "topology-states",
      (of) => {
        of("Cluster").status.workers.upgradePlan.shift();
      },
      [
        `Cluster ${TWO_STEPS}: status.workers.upgradePlan is ["v1.37.0"], and should lead from v1.35.2 by v1.36.4 to v1.37.0`,
      ],
    ],
    [
      "a plan that does not end at the version of the topology, and the line that names another",
      "upgrading",
      (of) => {
        of("Cluster").status.workers.upgradePlan = [{ version: "v1.36.9" }];
      },
      [
        `Cluster ${UPGRADING}: status.workers.upgradePlan is ["v1.36.9"], and should lead from v1.36.4 to v1.37.0`,
        `Cluster ${UPGRADING}: TopologyReconciled says "* MachineDeployment ${UPGRADING}-md-0-82krw pending upgrade to version v1.37.0", and should say v1.36.9`,
      ],
    ],
    [
      "a plan left after the upgrade, or for workers that ask for no version, and no step for it",
      "healthy",
      (of) => {
        of("MachineDeployment").spec.template.spec.version = undefined;
        of("Cluster").status.controlPlane.upgradePlan = [{ version: "v1.37.0" }];
        of("Cluster").status.workers.upgradePlan = [{ version: "v1.37.0" }];
      },
      [
        `Cluster ${HEALTHY}: status.controlPlane.upgradePlan is ["v1.37.0"], and should lead from v1.37.0 to v1.37.0`,
        `Cluster ${HEALTHY}: status.workers.upgradePlan is ["v1.37.0"], and should lead from v1.37.0 to v1.37.0`,
        `Cluster ${HEALTHY}: metadata.annotations.${STEP} is undefined, and should be "v1.37.0"`,
      ],
    ],
    [
      "a plan that skips a minor of the control plane, and one that takes the workers four at once",
      "topology-hook-blocked",
      (of) => {
        of("KubeadmControlPlane").spec.version = "v1.35.2";
        of("MachineDeployment").spec.template.spec.version = "v1.33.1";
      },
      [
        `Cluster ${BLOCKED}: status.controlPlane.upgradePlan is ["v1.37.0"], and should lead from v1.35.2 to v1.37.0`,
        `Cluster ${BLOCKED}: status.workers.upgradePlan is ["v1.37.0"], and should lead from v1.33.1 to v1.37.0`,
      ],
    ],
    [
      "the lines of an upgrade that name other versions than those of the plans and of the step",
      "topology-states",
      (of) => {
        const cluster = of("Cluster");

        reword(
          cluster,
          "KubeadmControlPlane pending upgrade to version v1.37.0",
          "KubeadmControlPlane pending upgrade to version v1.36.4, v1.37.0",
        );
        reword(cluster, "upgrade to version v1.36.4 deferred", "upgrade to version v1.37.0 deferred");
        reword(
          cluster,
          "-mp-0-h2sgt upgrading to version v1.36.4 (v1.37.0 pending)",
          "-mp-0-h2sgt upgrading to version v1.36.4",
        );
      },
      [
        `Cluster ${TWO_STEPS}: TopologyReconciled says "* KubeadmControlPlane pending upgrade to version v1.36.4, v1.37.0", and should say v1.37.0`,
        `upgrade to version v1.37.0 deferred using defer-upgrade or hold-upgrade-sequence annotations", and should say v1.36.4`,
        `Cluster ${TWO_STEPS}: TopologyReconciled says "* MachinePool ${TWO_STEPS}-mp-0-h2sgt upgrading to version v1.36.4", and should say v1.36.4 (v1.37.0 pending)`,
      ],
    ],
    [
      "a line that counts the last names, and one of the last step that says that another waits",
      "topology-pending",
      (of) => {
        const cluster = of("Cluster");

        reword(
          cluster,
          "KubeadmControlPlane upgrading to version v1.37.0",
          "KubeadmControlPlane upgrading to version v1.37.0 (v1.38.0 pending)",
        );
        reword(cluster, "(2 more) pending upgrade to version v1.37.0", "(2 more) pending upgrade to version v1.36.4");
      },
      [
        `says "* KubeadmControlPlane upgrading to version v1.37.0 (v1.38.0 pending)", and should say v1.37.0`,
        `(2 more) pending upgrade to version v1.36.4", and should say v1.37.0`,
      ],
    ],
    [
      "a step that is not at the version of the control plane, which the hook after the upgrade waits for",
      "topology-states",
      (of) => {
        of("Cluster").metadata.annotations[STEP] = "v1.37.0";
      },
      [`Cluster ${TWO_STEPS}: metadata.annotations.${STEP} is "v1.37.0", and should be "v1.36.4"`],
    ],
    [
      "a step with other hooks than the one after the upgrade",
      "topology-states",
      (of) => {
        of("Cluster").metadata.annotations[HOOKS] = "AfterWorkersUpgrade";
      },
      [`Cluster ${TWO_STEPS}: metadata.annotations.${STEP} is "v1.36.4", and should be undefined`],
    ],
    [
      "no step in an upgrade with no hooks",
      "upgrading",
      (of) => {
        of("Cluster").metadata.annotations[STEP] = undefined;
      },
      [`Cluster ${UPGRADING}: metadata.annotations.${STEP} is undefined, and should be "v1.37.0"`],
    ],
    [
      "a step of an upgrade that a hook does not let start",
      "topology-hook-blocked",
      (of) => {
        of("Cluster").metadata.annotations[STEP] = "v1.36.4";
      },
      [`Cluster ${BLOCKED}: metadata.annotations.${STEP} is "v1.36.4", and should be undefined`],
    ],
    [
      "a MachineHealthCheck that checks other Machines than those that it selects",
      "healthy",
      (of) => {
        const { status } = of("MachineHealthCheck", `${HEALTHY}-md-0-m9x7h`);

        status.targets.pop();
        status.expectedMachines = 1;
      },
      [
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.expectedMachines is 1, and should be 2`,
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.targets is ["${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg"], and should be ["${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg","${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9"]`,
      ],
    ],
    [
      "a Machine that a MachineHealthCheck counts as healthy while its Node is not ready",
      "healthy",
      (of) => {
        condition(of("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`), "NodeReady").status = "Unknown";
      },
      [
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.currentHealthy is 2, and should be 1`,
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.remediationsAllowed is 2, and should be 1`,
      ],
    ],
    [
      "a Machine that a MachineHealthCheck counts as healthy while it is being deleted",
      "healthy",
      (of) => {
        of("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`).metadata.deletionTimestamp = "2025-12-31T23:59:59Z";
      },
      [
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.currentHealthy is 2, and should be 1`,
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.remediationsAllowed is 2, and should be 1`,
      ],
    ],
    [
      // The Node of the one Machine of the control plane is not ready yet, and its check has not failed.
      "a Machine on its way to unhealthy that a check with expressions does not count as healthy, in a set of v1.15",
      "machine-pools",
      (of) => {
        expect(condition(of("Machine", `${POOLS}-ft5nz-q58rs`), "NodeReady").status).toBe("False");
        of("MachineHealthCheck").status.currentHealthy = 0;
      },
      [`MachineHealthCheck ${POOLS}-ft5nz: status.currentHealthy is 0, and should be 1`],
    ],
    [
      // The check that the quick start of v1.15.1 gives a MachineDeployment has the lists, and no expressions.
      "a Machine on its way to unhealthy that a check with conditions does not count as healthy, in a set of v1.15",
      "machine-pools",
      (of) => {
        const check = of("MachineHealthCheck");

        check.spec.checks = {
          unhealthyMachineConditions: [{ type: "NodeReady", status: "False", timeoutSeconds: 300 }],
        };
        check.status.currentHealthy = 0;
      },
      [`MachineHealthCheck ${POOLS}-ft5nz: status.currentHealthy is 0, and should be 1`],
    ],
    [
      "a MachinePool whose provider keeps no Machines, and that has their condition",
      "machine-pool-without-machines",
      (of) => {
        of("MachinePool").status.conditions.push({ type: "MachinesUpToDate", status: "True", reason: "NoReplicas" });
      },
      [
        `MachinePool ${WITHOUT_MACHINES}-mp-0-th24z: it has the condition MachinesUpToDate, and its provider keeps no Machines`,
      ],
    ],
    [
      "a MachinePool with no Machine yet that says that not each of them is up to date",
      "machine-pool-states",
      (of) => {
        condition(of("MachinePool", `${POOL_STATES}-no-machine-yet`), "MachinesUpToDate").status = "False";
      },
      [
        `MachinePool ${POOL_STATES}-no-machine-yet: its condition MachinesUpToDate is False, and not what its Machines say`,
      ],
    ],
    [
      "a MachinePool that says its Machines up to date while one is not",
      "machine-pools",
      (of) => {
        condition(of("MachinePool"), "MachinesUpToDate").status = "False";
      },
      [`MachinePool ${POOLS}-mp-0-th24z: its condition MachinesUpToDate is False, and not what its Machines say`],
    ],
    [
      "the remediations that the trigger of a MachineHealthCheck allows, by a range or by a percentage rounded down",
      "healthy",
      (of) => {
        of("MachineHealthCheck", `${HEALTHY}-d2lgq`).spec.remediation = { triggerIf: { unhealthyInRange: "[0-3]" } };
        of("MachineHealthCheck", `${HEALTHY}-md-0-m9x7h`).spec.remediation = {
          triggerIf: { unhealthyLessThanOrEqualTo: "99%" },
        };
      },
      [
        `MachineHealthCheck ${HEALTHY}-d2lgq: status.remediationsAllowed is 1, and should be 3`,
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.remediationsAllowed is 2, and should be 1`,
      ],
    ],
    [
      "the remediations of a MachineHealthCheck whose trigger allows none, with fewer unhealthy Machines or with more",
      "healthy",
      (of) => {
        of("MachineHealthCheck", `${HEALTHY}-d2lgq`).spec.remediation = { triggerIf: { unhealthyInRange: "[1-3]" } };
        of("MachineHealthCheck", `${HEALTHY}-md-0-m9x7h`).spec.remediation = {
          triggerIf: { unhealthyLessThanOrEqualTo: 0 },
        };
        condition(of("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`), "HealthCheckSucceeded").status = "False";
      },
      [
        `MachineHealthCheck ${HEALTHY}-d2lgq: status.remediationsAllowed is 1, and should be 0`,
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.currentHealthy is 2, and should be 1`,
        `MachineHealthCheck ${HEALTHY}-md-0-m9x7h: status.remediationsAllowed is 2, and should be 0`,
      ],
    ],
    [
      "a Machine that an annotation keeps out of a MachineHealthCheck, and one of another Cluster",
      "health-check-states",
      (of) => {
        of("Machine", `${CHECKS}-workers-h8wqj`).metadata.annotations = {};
        of("Machine", `${CHECKS}-workers-j2vmc`).metadata.labels["cluster.x-k8s.io/cluster-name"] =
          "freelens-capi-other";
        of("Machine", `${CHECKS}-workers-r5snk`).metadata.annotations = { "cluster.x-k8s.io/paused": "" };
      },
      [
        "MachineHealthCheck above-the-limit: status.expectedMachines is 4, and should be 3",
        "MachineHealthCheck above-the-limit: status.currentHealthy is 1, and should be 0",
        `MachineHealthCheck above-the-limit: status.targets is ${targets("j2vmc", "l6tkd", "m9xhs", "n4bgw")}, and should be ${targets("l6tkd", "m9xhs", "n4bgw")}`,
        "MachineHealthCheck at-the-bound: status.expectedMachines is 3, and should be 4",
        `MachineHealthCheck at-the-bound: status.targets is ${targets("bk4zt", "c7fpx", "g5rnd")}, and should be ${targets("bk4zt", "c7fpx", "g5rnd", "h8wqj")}`,
        "MachineHealthCheck external: status.expectedMachines is 3, and should be 2",
        "MachineHealthCheck external: status.currentHealthy is 1, and should be 0",
        "MachineHealthCheck external: status.remediationsAllowed is 1, and should be 0",
        `MachineHealthCheck external: status.targets is ${targets("c7fpx", "q3cyr", "r5snk")}, and should be ${targets("c7fpx", "q3cyr")}`,
      ],
    ],
    [
      "a healthy Machine with no verdict, of a check that marks its Machines itself",
      "health-check-states",
      (of) => {
        of("MachineHealthCheck", "external").spec.remediation = undefined;
      },
      [
        "MachineHealthCheck external: status.currentHealthy is 1, and should be 0",
        "MachineHealthCheck external: status.remediationsAllowed is 1, and should be 0",
      ],
    ],
    [
      "a MachineHealthCheck that says whether remediation is allowed with a trigger that no pass can read",
      "health-check-states",
      (of) => {
        of("MachineHealthCheck", "at-the-bound").spec.remediation = { triggerIf: { unhealthyInRange: "[3-2]" } };
        of("MachineHealthCheck", "no-owner").spec.remediation = { triggerIf: { unhealthyLessThanOrEqualTo: "2" } };
        of("MachineHealthCheck", "range-reversed").spec.remediation = { triggerIf: { unhealthyInRange: "[2-5]" } };
      },
      [
        "MachineHealthCheck at-the-bound: status.remediationsAllowed is 0, and should be undefined",
        "MachineHealthCheck at-the-bound: it says RemediationAllowed, which no pass writes with a trigger that is not valid",
        "MachineHealthCheck no-owner: status.remediationsAllowed is 0, and should be undefined",
        "MachineHealthCheck no-owner: it says RemediationAllowed, which no pass writes with a trigger that is not valid",
        "MachineHealthCheck range-reversed: status.remediationsAllowed is undefined, and should be 0",
      ],
    ],
    [
      "a MachineHealthCheck that counted before it was paused, once it is no longer paused",
      "health-check-states",
      (of) => {
        condition(of("MachineHealthCheck", "own-pause"), "Paused").status = "False";
      },
      [
        "MachineHealthCheck own-pause: status.expectedMachines is 1, and should be 4",
        "MachineHealthCheck own-pause: status.currentHealthy is 1, and should be 3",
        "MachineHealthCheck own-pause: status.remediationsAllowed is 1, and should be 3",
        `MachineHealthCheck own-pause: status.targets is ${targets("p7ldz")}, and should be ${targets("bk4zt", "c7fpx", "g5rnd", "p7ldz")}`,
      ],
    ],
    [
      "a Cluster that does not count the MachineSet and the Machine that it owns itself",
      "health-check-states",
      (of) => {
        of("MachineSet").spec.replicas = 12;
        condition(of("Machine", `${CHECKS}-alone`), "Ready").status = "True";
      },
      [
        `Cluster ${CHECKS}: status.workers.desiredReplicas is 12, and should be 13`,
        `Cluster ${CHECKS}: status.workers.readyReplicas is 5, and should be 6`,
      ],
    ],
    [
      "a generation observed before the object has it",
      "healthy",
      (of) => {
        of("MachineSet").status.observedGeneration = 2;
        condition(of("KubeadmControlPlane"), "Available").observedGeneration = 3;
      },
      [
        `KubeadmControlPlane ${HEALTHY}-d2lgq: its condition Available observed the generation 3, after its own, 1`,
        `MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb: its status observed the generation 2, after its own, 1`,
      ],
    ],
    [
      "a topology whose deprecated condition has other words",
      "upgrading",
      (of) => {
        deprecated(of("Cluster"), "TopologyReconciled").severity = "Warning";
      },
      [`Cluster ${UPGRADING}: the deprecated TopologyReconciled is {"message":"Cluster is upgrading`],
    ],
    [
      "a topology that fails, whose deprecated reason is another, and whose Cluster is not available",
      "healthy",
      (of) => {
        const failed = { status: "False", reason: "ReconcileFailed", message: "no such class" };

        Object.assign(condition(of("Cluster"), "TopologyReconciled"), failed);
        Object.assign(deprecated(of("Cluster"), "TopologyReconciled"), { ...failed, severity: "Error" });
      },
      [
        `Cluster ${HEALTHY}: the deprecated TopologyReconciled is {"status":"False","type":"TopologyReconciled","reason":"ReconcileFailed","message":"no such class","severity":"Error"}, and should be {"type":"TopologyReconciled","status":"False","reason":"TopologyReconcileFailed","severity":"Error","message":"no such class"}`,
        `Cluster ${HEALTHY}: Available is ["True","Available",""], and should be ["False","NotAvailable","* TopologyReconciled: no such class"]`,
      ],
    ],
    [
      "a topology whose class its controller has not read yet, and whose Cluster is not available",
      "healthy",
      (of) => {
        const waiting = { status: "False", reason: "ClusterClassNotReconciled", message: "wait for the class" };

        Object.assign(condition(of("Cluster"), "TopologyReconciled"), waiting);
        Object.assign(deprecated(of("Cluster"), "TopologyReconciled"), { ...waiting, severity: "Info" });
      },
      [
        `Cluster ${HEALTHY}: Available is ["True","Available",""], and should be ["False","NotAvailable","* TopologyReconciled: wait for the class"]`,
      ],
    ],
    [
      "a ClusterClass whose deprecated conditions have other words",
      "healthy",
      (of) => {
        Object.assign(condition(of("ClusterClass"), "RefVersionsUpToDate"), { status: "Unknown", message: "see" });
        Object.assign(condition(of("ClusterClass"), "VariablesReady"), { status: "False", message: "conflict" });
      },
      [
        `ClusterClass quick-start: the deprecated RefVersionsUpToDate is {"status":"True","type":"RefVersionsUpToDate"}, and should be {"type":"RefVersionsUpToDate","status":"Unknown","reason":"InternalError","message":"see"}`,
        `ClusterClass quick-start: the deprecated VariablesReconciled is {"status":"True","type":"VariablesReconciled"}, and should be {"type":"VariablesReconciled","status":"False","reason":"VariableDiscoveryFailed","severity":"Error","message":"conflict"}`,
      ],
    ],
    [
      "a condition with no deprecated one",
      "healthy",
      (of) => {
        of("ClusterClass").status.deprecated.v1beta1.conditions.pop();
      },
      ["ClusterClass quick-start: VariablesReady and its deprecated VariablesReconciled are not both there"],
    ],
    [
      "a summary of the Cluster that leaves out a line of its topology",
      "upgrading",
      (of) => {
        const available = condition(of("Cluster"), "Available");

        available.message = available.message.split("\n").slice(0, -1).join("\n");
      },
      [`Cluster ${UPGRADING}: Available is ["True","Available","* ControlPlaneAvailable:`],
    ],
    [
      "a summary with the lines of the topology at another depth",
      "upgrading",
      (of) => {
        const available = condition(of("Cluster"), "Available");

        available.message = available.message.replace("      * KubeadmControlPlane", "    * KubeadmControlPlane");
      },
      [`Cluster ${UPGRADING}: Available is ["True","Available","* ControlPlaneAvailable:`],
    ],
    [
      "a gate of the class that the Cluster does not report",
      "healthy",
      (of) => {
        of("ClusterClass").spec.availabilityGates = [{ conditionType: "example.com/BackupReady" }];
      },
      [
        `Cluster ${HEALTHY}: Available is ["True","Available",""], and should be ["Unknown","AvailableUnknown","* example.com/BackupReady: Condition not yet reported"]`,
      ],
    ],
    [
      "a gate of the Cluster itself, in the place of those of its class, whose good value is False",
      "healthy",
      (of) => {
        const type = "example.com/InMaintenance";

        of("ClusterClass").spec.availabilityGates = [{ conditionType: "example.com/BackupReady" }];
        of("Cluster").spec.availabilityGates = [{ conditionType: type, polarity: "Negative" }];
        of("Cluster").status.conditions.push({ type, status: "True", reason: "Planned" });
      },
      [
        `Cluster ${HEALTHY}: Available is ["True","Available",""], and should be ["False","NotAvailable","* example.com/InMaintenance: Planned"]`,
      ],
    ],
    [
      "each object that messages name and the set does not hold, once",
      "healthy",
      (of) => {
        const { conditions, deprecated } = of("KubeadmControlPlane").status;

        conditions[0].message = `* MachineDeployments ${HEALTHY}-md-0-m9x7h, ${HEALTHY}-md-1-kq2vx pending upgrade`;
        conditions[1].message = `* Node ${HEALTHY}-d2lgq-zqlcx is there\n* Node ${HEALTHY}-d2lgq-other is not`;
        deprecated.v1beta1.conditions[0].message = `Node ${HEALTHY}-d2lgq-other of docker:////freelens-capi-other`;
      },
      [
        `KubeadmControlPlane ${HEALTHY}-d2lgq: a message names MachineDeployments ${HEALTHY}-md-1-kq2vx, which is not`,
        `KubeadmControlPlane ${HEALTHY}-d2lgq: a message names Node ${HEALTHY}-d2lgq-other, which is not`,
        `KubeadmControlPlane ${HEALTHY}-d2lgq: a message names docker:////freelens-capi-other, which is not`,
      ],
    ],
    [
      "a time before the creation of its object, or after the capture",
      "healthy",
      (of) => {
        condition(of("KubeadmControlPlane"), "Available").lastTransitionTime = "2025-12-31T23:50:00Z";
        of("MachineSet").metadata.creationTimestamp = "2026-01-01T00:00:01Z";
        of("MachineSet").status = undefined;
        of("MachineDeployment").status = undefined;
        of("Cluster").status = undefined;
      },
      [
        `KubeadmControlPlane ${HEALTHY}-d2lgq: .status.conditions.0.lastTransitionTime is 2025-12-31T23:50:00Z, before`,
        `MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb: .metadata.creationTimestamp is 2026-01-01T00:00:01Z, before its creation or after`,
      ],
    ],
    [
      "a claim whose address is for another claim, and one whose address is not in the set",
      "ip-addresses",
      (of) => {
        of("IPAddressClaim", "no-condition").status.addressRef.name = "gone";
        of("IPAddress", "fulfilled-v6").spec.claimRef.name = "released";
      },
      [
        "IPAddressClaim fulfilled-v6: its address fulfilled-v6 is for the claim released",
        "IPAddressClaim no-condition: its address gone is not in the set",
      ],
    ],
    [
      "an address of another pool than its claim",
      "ip-addresses",
      (of) => {
        of("IPAddress", "other").spec.poolRef.name = "not-ready";
      },
      ["IPAddress other: spec.poolRef is "],
    ],
  ])("says %s", (_what, state, change, lines) => {
    expect(linesOf(state, change)).toEqual(lines.map((line) => expect.stringContaining(line)));
  });
});
