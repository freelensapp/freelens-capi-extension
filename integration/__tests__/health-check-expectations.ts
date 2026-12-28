/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the health checks and of the drain rules expects of the rows and of the details of the fixtures
// (SPEC-0013, "Tests"), written by hand from the spec and from the files of each set, never from the code under test: a
// count of the objects of a set, or one that a status holds, is read from the files. Its unit test holds it against the
// views on the objects of the sets, at the times of a session. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.
//
// No cell of a row of either list changes with the clock, and one part of the details does, the row Next
// (`CLOCK_PARTS`): the step of the session may begin more than 25 minutes after the last apply of the fixtures.

import { fixtureSet, ofKind } from "../../test/fixture-sets";
import { DRAIN_RULE_SECTIONS, HEALTH_CHECK_SECTIONS } from "./health-checks-page";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

/** A row of the list of the health checks, by the texts of its cells. */
export interface ExpectedHealthCheck {
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string;
  readonly targets: string;
  readonly unhealthy: string;
  readonly remediation: string;
  readonly activities: readonly string[];
  readonly condition: string;
  readonly stale?: boolean;
}

/** A row of the list of the drain rules, by the texts of its cells. */
export interface ExpectedDrainRule {
  readonly namespace: string;
  readonly name: string;
  readonly behavior: string;
  readonly order: string;
  readonly machines: string;
  readonly pods: string;
}

/** The words that sections of the details of an object must hold, by section, and the sections in their order. */
export interface ExpectedCheckDetails {
  readonly address: string;
  readonly sections: readonly string[];
  readonly words: Readonly<Record<string, readonly string[]>>;
}

/** The set of P14, which has its nine checks and four rules in the namespace and the Cluster of one name. */
export const CHECK_STATES = "health-check-states";

// The namespace of each set, by its state, which its Cluster has for its name.
const namespaceOf = (state: string) => `freelens-capi-${state}`;

const STATES = namespaceOf(CHECK_STATES);

/** The end of the name of a worker of the set of P14, as its README names it, whole. */
export const workerOf = (end: string) => `${STATES}-workers-${end}`;

const counted = (count: number, noun: string) => `${count} ${noun}${count === 1 ? "" : "s"}`;

// The fields of a check that an expectation reads in the files.
type Check = KubeObject & {
  readonly status?: { readonly currentHealthy?: number; readonly expectedMachines?: number };
};

// The files of each state that an expectation reads, once.
const SETS = new Map<string, readonly KubeObject[]>();

function setOf(state: string): readonly KubeObject[] {
  const set = SETS.get(state) ?? fixtureSet(state);

  SETS.set(state, set);
  return set;
}

// How many targets a check has, and how many are healthy, as its status in the files says.
function countsOf(state: string, name: string): { readonly healthy: number; readonly targets: number } {
  const check = ofKind<Check>(setOf(state), "MachineHealthCheck").find(({ metadata }) => metadata.name === name);
  const { currentHealthy, expectedMachines } = check?.status ?? {};

  if (currentHealthy === undefined || expectedMachines === undefined) {
    throw new Error(`The MachineHealthCheck ${name} of ${state} has no counts in its file`);
  }
  return { healthy: currentHealthy, targets: expectedMachines };
}

// How many Machines the files of a state hold.
const machinesIn = (state: string) => ofKind(setOf(state), "Machine").length;

type Words = Pick<ExpectedHealthCheck, "unhealthy" | "remediation" | "condition"> &
  Partial<Pick<ExpectedHealthCheck, "targets" | "activities" | "stale">>;

// The row of a check: its names, and the count of its targets from its file, its other words by hand.
function check(state: string, name: string, words: Words): ExpectedHealthCheck {
  const { targets, ...others } = words;
  const counts = targets === undefined ? countsOf(state, name) : undefined;

  return {
    namespace: namespaceOf(state),
    name,
    cluster: namespaceOf(state),
    targets: targets ?? `${counts?.healthy} of ${counts?.targets} healthy`,
    activities: ["Idle"],
    ...others,
  };
}

// The names of the checks of the sets with a topology: that of the control plane and that of the workers.
const PAUSED_CONTROL_PLANE = "freelens-capi-paused-q6kg9";
const PAUSED_WORKERS = "freelens-capi-paused-md-0-vzf8f";
const PROVISIONING_CONTROL_PLANE = "freelens-capi-provisioning-5cqww";
const PROVISIONING_WORKERS = "freelens-capi-provisioning-md-0-5cs96";
const REMEDIATION_CONTROL_PLANE = "freelens-capi-remediation-glx8b";
const REMEDIATION_WORKERS = "freelens-capi-remediation-md-0-qrjs5";
const NO_STATUS_WORKERS = "freelens-capi-no-status-md-0";

const PAUSED: Words = {
  unhealthy: "0",
  remediation: "Allowed",
  activities: ["Paused"],
  condition: "Healthy",
  stale: true,
};

/** The rows of the checks of P14 and of four other sets, by the state of their set. */
export const EXPECTED_HEALTH_CHECKS: Readonly<Record<string, readonly ExpectedHealthCheck[]>> = {
  [CHECK_STATES]: [
    // Three of its four targets are not healthy, and two have a verdict.
    check(CHECK_STATES, "above-the-limit", { unhealthy: "2", remediation: "Not allowed", condition: "Degraded" }),
    // Its limit of 2 is reached: one more target that stops being healthy stops the remediations.
    check(CHECK_STATES, "at-the-bound", { unhealthy: "1", remediation: "Allowed 0 more", condition: "Degraded" }),
    // Not allowed with nothing to remediate, which is no fault of the check (SPEC-0001, R2.72).
    check(CHECK_STATES, "below-the-range", { unhealthy: "0", remediation: "Not allowed", condition: "Healthy" }),
    check(CHECK_STATES, "external", { unhealthy: "1", remediation: "Allowed", condition: "Degraded" }),
    check(CHECK_STATES, "no-owner", { unhealthy: "1", remediation: "Allowed", condition: "Degraded" }),
    check(CHECK_STATES, "no-targets", {
      targets: "No targets",
      unhealthy: "0",
      remediation: "Allowed",
      condition: "Healthy",
    }),
    // Its one target is healthy, so none is unhealthy, though its limit is not valid.
    check(CHECK_STATES, "not-shown", { unhealthy: "0", remediation: "N/A", condition: "Unknown" }),
    check(CHECK_STATES, "own-pause", PAUSED),
    // A check that fails before it writes a verdict: a 0 would say that nothing is unhealthy.
    check(CHECK_STATES, "range-reversed", { unhealthy: "N/A", remediation: "N/A", condition: "Unknown" }),
  ],
  "no-status": [
    check("no-status", NO_STATUS_WORKERS, {
      targets: "N/A",
      unhealthy: "N/A",
      remediation: "N/A",
      activities: ["Unknown"],
      condition: "Unknown",
    }),
  ],
  paused: [check("paused", PAUSED_WORKERS, PAUSED), check("paused", PAUSED_CONTROL_PLANE, PAUSED)],
  // No Node yet, and inside the startup timeout: waiting, not unhealthy.
  provisioning: [
    check("provisioning", PROVISIONING_CONTROL_PLANE, {
      unhealthy: "0",
      remediation: "Allowed",
      condition: "Healthy",
    }),
    check("provisioning", PROVISIONING_WORKERS, { unhealthy: "0", remediation: "Allowed", condition: "Healthy" }),
  ],
  remediation: [
    check("remediation", REMEDIATION_CONTROL_PLANE, { unhealthy: "0", remediation: "Allowed", condition: "Healthy" }),
    check("remediation", REMEDIATION_WORKERS, { unhealthy: "2", remediation: "Allowed", condition: "Degraded" }),
  ],
};

/** The rows of the drain rules, those of P14 and that of `no-status`, which are all the rules of the fixtures. */
export const EXPECTED_DRAIN_RULES: Readonly<Record<string, readonly ExpectedDrainRule[]>> = {
  [CHECK_STATES]: [
    {
      namespace: STATES,
      name: "10-logging-first",
      behavior: "Drain",
      order: "-10",
      machines: "All of the namespace",
      pods: "1 selector",
    },
    // The three targets of `at-the-bound` and the Machine that the check skips, by the label that the four have.
    {
      namespace: STATES,
      name: "20-skip-monitoring",
      behavior: "Skip",
      order: "N/A",
      machines: counted(countsOf(CHECK_STATES, "at-the-bound").targets + 1, "Machine"),
      pods: "1 selector",
    },
    // Every Machine of the namespace, by the label of their one Cluster.
    {
      namespace: STATES,
      name: "30-wait-jobs",
      behavior: "WaitCompleted",
      order: "0",
      machines: counted(machinesIn(CHECK_STATES), "Machine"),
      pods: "1 selector",
    },
    {
      namespace: STATES,
      name: "40-drain-rest",
      behavior: "Drain",
      order: "0",
      machines: "All of the namespace",
      pods: "All",
    },
  ],
  // Its selectors are empty, and an entry that is there is counted.
  "no-status": [
    {
      namespace: namespaceOf("no-status"),
      name: namespaceOf("no-status"),
      behavior: "Skip",
      order: "N/A",
      machines: counted(machinesIn("no-status"), "Machine"),
      pods: "1 selector",
    },
  ],
};

// The checks of each Cluster by their names, without what the names have in common, `<namespace>-`, but those of P14.
const CHECKS_BY_CLUSTER: readonly (readonly [cluster: string, ...names: string[]])[] = [
  ["control-plane-external-etcd", "v6d2s"],
  ["control-plane-remediating", "r8m2q"],
  ["control-plane-single", "k4n7w"],
  ["deleting", "4kcdh"],
  [
    CHECK_STATES,
    "above-the-limit",
    "at-the-bound",
    "below-the-range",
    "external",
    "no-owner",
    "no-targets",
    "not-shown",
    "own-pause",
    "range-reversed",
  ],
  ["healthy", "d2lgq", "md-0-m9x7h"],
  ["machine-pools", "ft5nz"],
  ["no-status", "md-0"],
  ["paused", "md-0-vzf8f", "q6kg9"],
  ["pool-states", "ft5nz"],
  ["pool-without-machines", "ft5nz"],
  ["provisioning", "5cqww", "md-0-5cs96"],
  ["remediation", "glx8b", "md-0-qrjs5"],
  ["rolling-out", "hsfpd", "md-0-t96dp"],
  ["scaling-down", "md-0-97cl7", "z8tnq"],
  ["scaling-up", "dzqt7", "md-0-474jl"],
  ["scaling-up-held", "jr7rd", "md-0-fn7vm"],
  ["topology-deferred", "md-0-t5lqx", "md-1-h4dxw", "md-2-r9gpz", "n4wzk"],
  ["topology-failed", "md-0-8f9bq", "tlqr9"],
  ["topology-hook-blocked", "md-0-5z68p", "tgp7l"],
  ["topology-pending", "md-0-j8xwd", "md-1-q2lpv", "md-2-v5nqr", "md-3-d9krs", "md-4-t4zdj", "w9tbc"],
  ["topology-shared-class", "b6njv", "md-0-p7cvg"],
  ["topology-states", "7wq2k", "md-0-rz8kw", "md-1-jd5hr"],
  ["upgrading", "52g8b", "md-0-82krw"],
  ["without-node", "glvg7", "md-0-glbqj"],
];

/** The addresses of the rows of the health checks in the default order, by the Cluster and then by the name (P2). */
export const HEALTH_CHECKS_ORDER: readonly string[] = CHECKS_BY_CLUSTER.flatMap(([cluster, ...names]) =>
  names.map((name) => `${namespaceOf(cluster)}/${cluster === CHECK_STATES ? name : `${namespaceOf(cluster)}-${name}`}`),
);

/** The addresses of the rows of the drain rules in the default order, by the namespace and then by the name (P9). */
export const DRAIN_RULES_ORDER: readonly string[] = [
  ...["10-logging-first", "20-skip-monitoring", "30-wait-jobs", "40-drain-rest"].map((name) => `${STATES}/${name}`),
  `${namespaceOf("no-status")}/${namespaceOf("no-status")}`,
];

// The doors of the details as the readers write them: the words of the button, then what it opens (P12).
const clusterLink = (state: string) => `[${namespaceOf(state)}](cluster:${namespaceOf(state)}/${namespaceOf(state)})`;
const machineLink = (state: string, name: string) => `[${name}](machine:${namespaceOf(state)}/${name})`;
const workerLink = (end: string) => machineLink(CHECK_STATES, workerOf(end));
const checkLink = (name: string) => `[${name}](machine-health-check:${STATES}/${name})`;
const ruleLink = (name: string) => `[${name}](machine-drain-rule:${STATES}/${name})`;
const watchedDoor = (state: string, name: string) =>
  `Watched[${counted(countsOf(state, name).targets, "Machine")}](health-check:${namespaceOf(state)}/${name})`;
const healthyOf = (state: string, name: string) =>
  `${countsOf(state, name).healthy} of ${countsOf(state, name).targets} targets healthy`;

const NOT_MANAGED = "Not managed by a topology";
const NODES_NOT_READ =
  "A Node condition inside its timeout is not shown: the Nodes are in the workload cluster, which the extension does not read.";
const NONE_UNHEALTHY = "No target is unhealthy.";
const BY_OWNERS = "ByThe owner of each Machine";
const NO_LIMIT = "Triggerno limit (100%)";
const ALWAYS =
  "A Machine annotated cluster.x-k8s.io/remediate-machine, or whose Node was deleted, is unhealthy whatever the checks.";
// The two Node conditions that every check of P14 but one names, and the startup timeout of them all.
const NODE_CHECKS = ["Ready Unknown for more than 5m", "Ready False for more than 5m"];
const STARTUP = "Node startup timeout10m";
const MACHINE_CHECKS = ["NodeReady Unknown for more than 5m", "NodeReady False for more than 5m"];

// The details of a check of the set of P14, with what each has: its sections, whole, the place and the health of the row
// Status, the door of the row Watched when it has targets, and what it looks for.
function stateDetails(name: string, words: Readonly<Record<string, readonly string[]>>): ExpectedCheckDetails {
  const { targets } = countsOf(CHECK_STATES, name);
  const { status = [], targets: ofTargets = [], checks = NODE_CHECKS, ...others } = words;

  return {
    address: `${STATES}/${name}`,
    sections: HEALTH_CHECK_SECTIONS,
    words: {
      status: [healthyOf(CHECK_STATES, name), ...status],
      place: [clusterLink(CHECK_STATES), NOT_MANAGED],
      targets: [targets === 0 ? "WatchedNo targets" : watchedDoor(CHECK_STATES, name), NODES_NOT_READ, ...ofTargets],
      checks: [STARTUP, ALWAYS, ...checks],
      conditions: ["Paused"],
      ...others,
    },
  };
}

// The details of a check that the topology of a Cluster made, for its control plane or for its MachineDeployment `md-0`.
function topologyDetails(
  state: string,
  name: string,
  part: "control plane" | "MachineDeployment",
  words: Readonly<Record<string, readonly string[]>>,
): ExpectedCheckDetails {
  const { status = [], place = ["Set byThe ClusterClass quick-start"], targets = [], ...others } = words;
  const selected =
    part === "control plane" ? "cluster.x-k8s.io/control-plane=" : "topology.cluster.x-k8s.io/deployment-name=md-0";

  return {
    address: `${namespaceOf(state)}/${name}`,
    sections: HEALTH_CHECK_SECTIONS,
    words: {
      status: [healthyOf(state, name), ...status],
      place: [clusterLink(state), `Created by the topology of its Cluster, for its ${part} ${name}`, ...place],
      targets: [watchedDoor(state, name), selected, ...targets],
      unhealthy: [NONE_UNHEALTHY],
      remediation: ["RemediationAllowed", NO_LIMIT, BY_OWNERS],
      checks: [STARTUP, ALWAYS, ...NODE_CHECKS, ...MACHINE_CHECKS],
      conditions: ["RemediationAllowed", "Paused"],
      ...others,
    },
  };
}

const CONTROL_PLANE_HOLDS =
  "The control plane is not initialized: no worker is judged, but one annotated to be remediated";

/** The details of the health checks that the session opens (SPEC-0013, "In Freelens, on the definitions and the fixtures"). */
export const EXPECTED_HEALTH_CHECK_DETAILS: readonly ExpectedCheckDetails[] = [
  stateDetails("above-the-limit", {
    status: ["Degraded"],
    targets: ["Unhealthy2", "Waiting1", "health-check=above-the-limit"],
    unhealthy: [
      `${workerLink("l6tkd")}NodeStartupTimeout`,
      "Node failed to report startup in 10m0s",
      `${workerLink("m9xhs")}HasRemediateAnnotation`,
      "Not marked for remediation",
    ],
    remediation: [
      "RemediationNot allowed",
      // The message of the project counts the verdicts, and the limit every target that is not healthy (F5).
      "(total: 4, unhealthy: 2, maxUnhealthy: 40%)",
      "Triggerat most 40%, 1 of 4, not healthy, now 3 of 4 not healthy",
      BY_OWNERS,
      "Held back3 of 4 targets are not healthy, above the limit",
    ],
  }),
  stateDetails("at-the-bound", {
    status: ["Degraded"],
    targets: [
      "Healthy1",
      "Unhealthy1",
      "Waiting1",
      workerLink("g5rnd"),
      `Skipped${workerLink("h8wqj")}, cluster.x-k8s.io/skip-remediation`,
      "health-check=at-the-bound",
    ],
    unhealthy: [
      `${workerLink("c7fpx")}UnhealthyNode`,
      "Condition Ready on Node is reporting status Unknown with reason NodeStatusUnknown for more than 5m0s",
      "By its owner",
      "WaitingForRemediation",
      `also watched by ${checkLink("external")}`,
    ],
    remediation: [
      "Triggerat most 2 not healthy, now 2 of 3 not healthy",
      "Allowed now0 more: one more target that stops being healthy stops remediation",
      BY_OWNERS,
    ],
    checks: [...NODE_CHECKS, "NodeReady False for more than 5m"],
  }),
  stateDetails("below-the-range", {
    status: ["Healthy"],
    targets: ["Healthy1", "Unhealthy0", "Waiting0"],
    unhealthy: [NONE_UNHEALTHY],
    remediation: [
      "RemediationNot allowed",
      "Triggerfrom 1 to 2 not healthy, now 0 of 1 not healthy",
      "Held back0 of 1 targets are not healthy, below the range",
    ],
  }),
  stateDetails("external", {
    status: ["Degraded"],
    targets: [workerLink("q3cyr"), "external-remediation=true"],
    unhealthy: [
      `${workerLink("c7fpx")}UnhealthyNode`,
      "External",
      `Request: ExampleRemediation ${workerOf("c7fpx")}`,
      `also watched by ${checkLink("at-the-bound")}`,
    ],
    remediation: [
      `${NO_LIMIT}, now 2 of 3 not healthy`,
      "ByAn external controller, by a request made from ExampleRemediationTemplate external",
      "Held back1 target is not healthy and shows no request: it waits, or the check stopped before it, at a request already open or at one that it could not create",
      "1 target already marked is not held back by this",
    ],
  }),
  stateDetails("no-owner", {
    status: ["Degraded"],
    targets: ["Unhealthy1", "Waiting0"],
    unhealthy: [
      `${machineLink(CHECK_STATES, `${STATES}-alone`)}NodeDeleted`,
      "Marked, and no owner remediates it",
      `Node ${STATES}-alone has been deleted`,
    ],
    remediation: [`${NO_LIMIT}, now 1 of 1 not healthy`],
  }),
  stateDetails("no-targets", {
    status: ["Healthy"],
    targets: ["Healthy0", "Unhealthy0", "Waiting0", "health-check=no-machine"],
    unhealthy: [NONE_UNHEALTHY],
    remediation: [`${NO_LIMIT}, now 0 of 0 not healthy`],
  }),
  stateDetails("not-shown", {
    status: ["Unknown"],
    targets: ["health-check in (below-the-range)"],
    unhealthy: [NONE_UNHEALTHY],
    remediation: [
      "RemediationN/A",
      "Triggernot shown: not a number or a percentage, now 0 of 1 not healthy",
      "Held backThe limit is not valid: remediation never starts",
    ],
    checks: ["not shown: not a condition type not shown: not a condition status for more than 5m"],
  }),
  stateDetails("own-pause", {
    status: ["Healthy", "stale", "Paused"],
    targets: [
      "health-check in (at-the-bound, below-the-range)",
      ...["bk4zt", "c7fpx", "g5rnd"].map((end) => `${workerLink(end)}, the check has not counted it yet`),
      `Skipped${workerLink("h8wqj")}`,
    ],
    unhealthy: [NONE_UNHEALTHY],
    remediation: ["Held backThe check is paused"],
    conditions: ["Paused", "MachineHealthCheck has the cluster.x-k8s.io/paused annotation"],
  }),
  stateDetails("range-reversed", {
    status: ["Unknown"],
    targets: ["Healthy0", "UnhealthyN/A", "Waiting1"],
    unhealthy: ["No verdict: the check fails before it writes one."],
    remediation: [
      "RemediationN/A",
      "Triggerfrom 5 to 2 not healthy, now 1 of 1 not healthy",
      "Held backThe range ends before it begins: remediation never starts",
    ],
  }),
  {
    address: `${namespaceOf("no-status")}/${NO_STATUS_WORKERS}`,
    // No pass has judged a Machine, and no condition is written.
    sections: HEALTH_CHECK_SECTIONS.filter((section) => !["unhealthy", "conditions"].includes(section)),
    words: {
      status: ["Unknown"],
      place: [clusterLink("no-status"), NOT_MANAGED],
      targets: ["WatchedN/A", "HealthyN/A", "UnhealthyN/A", "WaitingN/A"],
      remediation: ["RemediationN/A", NO_LIMIT, BY_OWNERS],
      checks: [STARTUP, "Ready Unknown for more than 5m", ALWAYS],
    },
  },
  topologyDetails("paused", PAUSED_WORKERS, "MachineDeployment", {
    status: ["Healthy", "stale", "Paused"],
    remediation: [NO_LIMIT, "Held backIts Cluster is paused"],
  }),
  topologyDetails("paused", PAUSED_CONTROL_PLANE, "control plane", {
    status: ["Healthy", "stale", "Paused"],
    remediation: [NO_LIMIT, "Held backIts Cluster is paused"],
  }),
  topologyDetails("provisioning", PROVISIONING_CONTROL_PLANE, "control plane", {
    status: ["Healthy"],
    targets: ["Healthy0", "Unhealthy0", "Waiting1", machineLink("provisioning", `${PROVISIONING_CONTROL_PLANE}-6fcc7`)],
    remediation: [NO_LIMIT, `Held back${CONTROL_PLANE_HOLDS}`],
  }),
  topologyDetails("provisioning", PROVISIONING_WORKERS, "MachineDeployment", {
    status: ["Healthy"],
    targets: ["Healthy0", "Unhealthy0", "Waiting1"],
    remediation: [NO_LIMIT, `Held back${CONTROL_PLANE_HOLDS}`],
  }),
  topologyDetails("remediation", REMEDIATION_CONTROL_PLANE, "control plane", {
    status: ["Healthy"],
    targets: ["Healthy1", "Unhealthy0", "Waiting0"],
  }),
  topologyDetails("remediation", REMEDIATION_WORKERS, "MachineDeployment", {
    status: ["Degraded"],
    // The Cluster gives the MachineDeployment its `maxInFlight`.
    place: ["Set byThe Cluster, spec.topology.workers.machineDeployments[name=md-0].healthCheck"],
    targets: ["Unhealthy2"],
    unhealthy: [
      `${machineLink("remediation", `${REMEDIATION_WORKERS}-t4crs-4g8dq`)}HasRemediateAnnotation`,
      "MachineDeleting",
      `${machineLink("remediation", `${REMEDIATION_WORKERS}-t4crs-bd642`)}HasRemediateAnnotation`,
      "By its owner",
      "RemediationDeferred",
      "(spec.strategy.remediation.maxInFlight is 1)",
    ],
    remediation: [`${NO_LIMIT}, now 2 of 2 not healthy`, BY_OWNERS],
    checks: [STARTUP, ALWAYS],
  }),
];

const PODS_NOT_READ = "The Pods are in the workload clusters, which the extension does not read.";

// The details of a drain rule, with the three lines that its last section always has (P10, 5).
function ruleDetails(
  state: string,
  name: string,
  { "order-among": before = [], pods = [], ...others }: Readonly<Record<string, readonly string[]>>,
): ExpectedCheckDetails {
  return {
    address: `${namespaceOf(state)}/${name}`,
    sections: DRAIN_RULE_SECTIONS,
    words: {
      ...others,
      pods: [...pods, PODS_NOT_READ],
      "order-among": [
        "are decided before any rule",
        "the first by name that matches a Pod decides",
        "A Machine annotated machine.cluster.x-k8s.io/exclude-node-draining is not drained",
        ...before,
      ],
    },
  };
}

// The row Applies to of a rule, a door to its Machines, and the one Cluster that they are of (P10, 3).
const appliesTo = (state: string, name: string, machines: number) => [
  `Applies to[${counted(machines, "Machine")} of 1 Cluster](drain-rule:${namespaceOf(state)}/${name})`,
  `Clusters${clusterLink(state)}`,
];

const IN_ORDER = "Pods of a lower order go first, and the drain waits for them";
const EVICTED = "BehaviorDrainThe Pods are evicted, in the order below";
const LEFT = "BehaviorSkipThe Pods are left on the Node and the drain does not wait for them";

/** The details of the drain rules that the session opens: every rule of the fixtures. */
export const EXPECTED_DRAIN_RULE_DETAILS: readonly ExpectedCheckDetails[] = [
  ruleDetails(CHECK_STATES, "10-logging-first", {
    rule: [EVICTED, `Order-10${IN_ORDER}`],
    machines: [
      "Every Machine of the namespace",
      ...appliesTo(CHECK_STATES, "10-logging-first", machinesIn(CHECK_STATES)),
    ],
    pods: ["Pods app=logging in Namespaces all"],
    "order-among": ["None: this rule is tried first"],
  }),
  ruleDetails(CHECK_STATES, "20-skip-monitoring", {
    rule: [LEFT, "OrderN/A"],
    machines: [
      "Machines health-check=at-the-bound of Clusters all",
      ...appliesTo(CHECK_STATES, "20-skip-monitoring", countsOf(CHECK_STATES, "at-the-bound").targets + 1),
    ],
    pods: ["Pods app=monitoring in Namespaces kubernetes.io/metadata.name=monitoring"],
    "order-among": [`Tried before this rule${ruleLink("10-logging-first")}`],
  }),
  ruleDetails(CHECK_STATES, "30-wait-jobs", {
    rule: [
      "BehaviorWaitCompletedThe Pods are not evicted, and the drain waits until they complete or are gone from the Node",
      "before Cluster API v1.15, until completed ones are gone too",
      "Order0The Pods of an order above 0 wait for these",
    ],
    machines: [
      "One of these entries is enough",
      "Machines all of Clusters stage=production",
      "Machines all of Clusters stage=staging",
      ...appliesTo(CHECK_STATES, "30-wait-jobs", machinesIn(CHECK_STATES)),
    ],
    pods: ["Pods batch.kubernetes.io/job-name in Namespaces all"],
    "order-among": [`Tried before this rule${ruleLink("10-logging-first")}${ruleLink("20-skip-monitoring")}`],
  }),
  ruleDetails(CHECK_STATES, "40-drain-rest", {
    rule: [EVICTED, `Order0${IN_ORDER}`],
    machines: ["Every Machine of the namespace", ...appliesTo(CHECK_STATES, "40-drain-rest", machinesIn(CHECK_STATES))],
    pods: ["Every Pod"],
    "order-among": [
      `Tried before this rule${["10-logging-first", "20-skip-monitoring", "30-wait-jobs"].map(ruleLink).join("")}`,
    ],
  }),
  ruleDetails("no-status", namespaceOf("no-status"), {
    rule: [LEFT, "OrderN/A"],
    machines: [
      "Machines all of Clusters all",
      ...appliesTo("no-status", namespaceOf("no-status"), machinesIn("no-status")),
    ],
    pods: ["Pods all in Namespaces all"],
    "order-among": ["None: this rule is tried first"],
  }),
];

/**
 * The details whose row Next follows the clock, "not before <duration>" and then "due": the one part of the two views
 * that does. The session holds it to the model on the objects read back, at the times before and after it read the page,
 * and its unit test fails for one of these that no time changes.
 */
export const CLOCK_PARTS: readonly { readonly address: string; readonly why: string }[] = [
  { address: `${STATES}/at-the-bound`, why: "g5rnd is inside the timeout of NodeReady False" },
  { address: `${STATES}/external`, why: "q3cyr has no Node, and is inside the startup timeout from its creation" },
  {
    address: `${namespaceOf("provisioning")}/${PROVISIONING_CONTROL_PLANE}`,
    why: "its one Machine is inside the timeout of NodeReady Unknown",
  },
];
