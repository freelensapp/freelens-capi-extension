/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the Clusters (SPEC-0004, "Tests", "In Freelens, on the definitions and the fixtures"), on the
// cluster of the definitions of Cluster API with the fixtures of every state of SPEC-0002, each state in its
// namespace, which the integration workflow applies with `pnpm e2e:fixtures:up all` (P33). It checks the rows of the
// page and their marks, A7 and S5, the details of the extension and their focus, the panel in the details of the
// host, the references between the objects of a Cluster, the sections of the details of the states that have their
// own, a list and details that stay live, the Custom Resources tree of the host, and that the frame of the cluster
// only reads.
//
// The session writes to the cluster of the tests alone: a label on three Clusters of the fixtures, which it removes
// at its end, and the annotation `cluster.x-k8s.io/paused` on one, which it removes at the end of its step, both also
// when a check failed. It records the version that the answer to each of its writes gives, so that the check of
// "Safety" can tell them from a write of the frame, and fails at once when a version that it records is the one
// before the write, which a write always changes. With TEST_PLANT_WRITE set, it patches a label of a fixture from the
// frame of the cluster, through the API of the host, and both checks of "Safety" fail: the run that shows them
// failing once.
//
// It installs no Kamaji extension, so the row Tenant of the details of a Kamaji Cluster is the text of an extension
// not enabled, and the frame asks the cluster for nothing of `kamaji.clastix.io` (SPEC-0028, P16, P17, "Safety"): at
// its end the session fails when the renderer sent such a request, or one that reads a Secret, from the moment at
// which the frame first showed the page of the Clusters, before which the host may still show the page that it
// restored as the cluster opened. With TEST_PLANT_TENANT_READ set, it lists the TenantControlPlanes of the namespace
// of `kamaji-healthy` from the frame, and with TEST_PLANT_SECRET_READ the Secrets of that namespace, each through the
// API of the host: the runs that show those two checks failing once.
//
// Step 1 holds while the fixtures are young: the first change of the words of a row of the fixtures comes 30 minutes
// after their apply, when a Provisioning, which counts from the creation of a Machine, ends (SPEC-0002, "Notes and
// deviations"). The session fails at its start, saying so, when the Clusters of the fixtures were created more than 25
// minutes before it.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import {
  CAPTURE_TIME,
  FIXTURES_FOLDER,
  fixtureResourcesOn,
  readFixtureSet,
  secondsBetween,
  shiftTimes,
} from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import { CONTRACT_FIELDS, contractFieldsOf } from "./definition-fields";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  extensionPageAddress,
  hostLists,
  installExtension,
  kubectl,
  navigateCluster,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { LIST_HEAD, listedRows, waitForRow, writeSearch } from "./list-search";
import {
  countedObjects,
  namesOf,
  PAUSE_ICON,
  PAUSED_ANNOTATION,
  PAUSED_OBJECTS,
  pausedRowOf,
  RESUME_ICON,
  RESUME_TEXT,
} from "./pause-checks";
import { KAMAJI_GROUP, kamajiRequests, requestLines, requestsBetween, secretRequests } from "./request-checks";
import { TENANT_NOT_ENABLED } from "./tree-expectations";

import type { Frame, Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession, SentRequest } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };

// The test id of the details of the extension, the drawer over the page of the Clusters (P15).
const DETAILS = "capi-cluster-details";

// The title of a drawer of the host, without the icon that copies it, which the drawer renders after it; null while
// the drawer is not open.
function titleOf(drawer: Locator): Promise<string | null> {
  return drawer.locator(".drawer-title-text").evaluateAll((elements) => elements[0]?.firstChild?.textContent ?? null);
}

const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

// The objects of each state, from the files of the fixtures, and the Cluster among them, which the page lists.
const clusters = new Map(
  states.map((state) => {
    const objects = readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state.name));
    const cluster = objects.find((object) => object.kind === "Cluster") as KubeObject;

    return [state.name, { namespace: state.namespace, cluster, objects }];
  }),
);

interface FixtureCluster {
  namespace: string;
  name: string;
  // The parameter `details` of the page that opens the details of the Cluster (P6).
  address: string;
  cluster: KubeObject;
  objects: KubeObject[];
}

function clusterOf(state: string): FixtureCluster {
  const entry = clusters.get(state);

  if (!entry) {
    throw new Error(`No Cluster in the fixtures of ${state}`);
  }

  const { namespace, cluster, objects } = entry;

  return { namespace, name: cluster.metadata.name, address: `${namespace}/${cluster.metadata.name}`, cluster, objects };
}

// What the row of the Cluster of each state shows, by the table of SPEC-0003, "The fixtures of SPEC-0002 give these
// results", and, for `machine-without-node`, whose fixture has its `Available` `True`, as the model gives it on the
// fixture (SPEC-0004, "Notes and deviations"): the word of its health, the tones that the table allows it at the time
// of the session, which the workflow runs minutes after it applied the fixtures, so within or past a threshold, its
// activities, in the order of the closed set, the word stale, and how many MachinePools of unknown health. A Cluster
// that is deleting has no health.
interface ExpectedRow {
  state: string;
  health: string;
  tones: string[];
  activities: string[];
  // The words of its activities that are Blocked, each in the tone of a warning (SPEC-0003, P31); every other is
  // Progressing.
  blocked?: string[];
  stale: boolean;
  poolsUnknown: number;
}

const IN_FLIGHT = ["info", "warning"];

// The minutes after the apply of the fixtures within which step 1 holds.
const WINDOW_MINUTES = 25;

// The tones of each activity of the fixtures that is Progressing: one in flight in the tone of progress within its
// threshold and of a warning past it, Deleting in that of a deletion within its threshold; one that is Blocked is in the
// tone of a warning (SPEC-0003, P31).
const ACTIVITY_TONES: Record<string, string[]> = {
  Idle: ["info"],
  Unknown: ["vague"],
  Paused: ["terminated"],
  Deleting: ["terminated", "warning"],
};

function activityTones(word: string): string[] {
  return ACTIVITY_TONES[word] ?? IN_FLIGHT;
}

// The titles of the columns, in their order (P7).
const TITLES = [
  "Name",
  "Namespace",
  "Control plane",
  "Workers",
  "Version",
  "ClusterClass",
  "Activity",
  "Condition",
  "Status",
  "Age",
];

const EXPECTED: ExpectedRow[] = [
  {
    state: "provisioning",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning"],
    stale: false,
    poolsUnknown: 0,
  },
  { state: "healthy", health: "Healthy", tones: ["ok"], activities: ["Idle"], stale: false, poolsUnknown: 0 },
  {
    state: "machine-without-node",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Idle"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "rolling-out",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Rolling out", "Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "scaling-up",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Scaling up"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "scaling-up-held",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling up", "Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "scaling-down",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  { state: "paused", health: "Healthy", tones: ["ok"], activities: ["Paused"], stale: true, poolsUnknown: 0 },
  { state: "deleting", health: "N/A", tones: [], activities: ["Deleting"], stale: false, poolsUnknown: 0 },
  {
    state: "upgrading",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  { state: "without-topology", health: "Healthy", tones: ["ok"], activities: ["Idle"], stale: false, poolsUnknown: 0 },
  {
    state: "machine-pools",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "machine-pool-without-machines",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning"],
    stale: false,
    poolsUnknown: 1,
  },
  // The set of SPEC-0010, P12, by the rows of `src/common/status/fixtures.test.ts`: Degraded from the Machine of its
  // control plane, Provisioning through it and through the pool that has no Node, whose Provisioning has no start, and
  // Upgrading, since a pool of its topology has a Node at an older version; every pool but the one that is deleting has
  // no health to give.
  {
    state: "machine-pool-states",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Upgrading"],
    stale: false,
    poolsUnknown: 7,
  },
  {
    state: "remediation",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Remediating"],
    stale: false,
    poolsUnknown: 0,
  },
  { state: "no-status", health: "Unknown", tones: ["vague"], activities: ["Unknown"], stale: false, poolsUnknown: 1 },
  // The set of SPEC-0014: its workers have no bootstrap data, and its MachinePool, which has no Machine, no health.
  {
    state: "bootstrap-content",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning"],
    stale: false,
    poolsUnknown: 1,
  },
  // The set of SPEC-0008, P9, by the rows of `src/common/status/fixtures.test.ts`: one worker available of the two
  // asked, and the Provisioning of the Machine whose Node is gone, which holds within the 30 minutes of its Cluster from
  // the apply.
  {
    state: "machine-states",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Rolling out", "Scaling up", "Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  // The set of SPEC-0009, P14, by the rows of `src/common/status/fixtures.test.ts`: Healthy and Idle, its `RollingOut`
  // through parts none of which rolls out, one under `OnDelete` and one whose rollouts are paused.
  { state: "rollout-states", health: "Healthy", tones: ["ok"], activities: ["Idle"], stale: false, poolsUnknown: 0 },
  // The sets of SPEC-0011, P16, by the rows of `src/common/status/fixtures.test.ts`. `control-plane-single`: Degraded
  // from the readiness of the one Machine of its control plane, Remediating Blocked, since its control plane cannot
  // remediate that Machine, and Provisioning through it, created at the apply and not available, which holds within the
  // 30 minutes of its Cluster from the apply.
  {
    state: "control-plane-single",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Remediating"],
    blocked: ["Remediating"],
    stale: false,
    poolsUnknown: 0,
  },
  // `control-plane-remediating`: Degraded from the readiness of the replacement in its control plane, Provisioning
  // through it, created at the apply and not available, which holds within the 30 minutes of its Cluster from the apply,
  // Rolling out since the rollout after of its control plane, and Remediating, Progressing while the control plane
  // defers the remediation within its retry period.
  {
    state: "control-plane-remediating",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Rolling out", "Remediating"],
    stale: false,
    poolsUnknown: 0,
  },
  // `control-plane-external-etcd`: Healthy and Idle, its control plane with an `EtcdClusterHealthy` `Unknown` that
  // changes nothing.
  {
    state: "control-plane-external-etcd",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Idle"],
    stale: false,
    poolsUnknown: 0,
  },
  // The set of SPEC-0015, P15: Healthy and Idle, whatever its IPAddressClaims wait for, which are none of its parts.
  { state: "ip-addresses", health: "Healthy", tones: ["ok"], activities: ["Idle"], stale: false, poolsUnknown: 0 },
  // The Kamaji sets of SPEC-0028, by the rows of `src/common/status/fixtures.test.ts` (P1, P9): the activity Unknown,
  // for a control plane that writes none of the conditions of its activities, but while the Cluster is deleting; the
  // Provisioning of the workers of `kamaji-sleeping` and `kamaji-not-ready`, which holds within the 30 minutes of their
  // Cluster from the apply.
  {
    state: "kamaji-provisioning",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Unknown"],
    stale: false,
    poolsUnknown: 0,
  },
  { state: "kamaji-healthy", health: "Healthy", tones: ["ok"], activities: ["Unknown"], stale: false, poolsUnknown: 0 },
  {
    state: "kamaji-scaling",
    health: "Unhealthy",
    tones: ["error"],
    activities: ["Unknown"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "kamaji-upgrading",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Unknown"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "kamaji-version-refused",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Unknown"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "kamaji-sleeping",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Unknown"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "kamaji-not-ready",
    health: "Unhealthy",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Unknown"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "kamaji-paused",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Paused", "Unknown"],
    stale: true,
    poolsUnknown: 0,
  },
  { state: "kamaji-deleting", health: "N/A", tones: [], activities: ["Deleting"], stale: false, poolsUnknown: 0 },
  // The sets of SPEC-0012, P15, by the rows of `src/common/status/fixtures.test.ts`. `topology-states`: one step of an
  // upgrade in one MachineDeployment and one MachinePool, Degraded from the new Machine of the first, which has no Node.
  {
    state: "topology-states",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  // Its ClusterClass is the one of the set above, in the namespace of that set.
  {
    state: "topology-shared-class",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Idle"],
    stale: false,
    poolsUnknown: 0,
  },
  // Its topology cannot be reconciled, for its class: Unhealthy in the tone of its health, since nothing is in progress.
  {
    state: "topology-failed",
    health: "Unhealthy",
    tones: ["error"],
    activities: ["Idle"],
    stale: false,
    poolsUnknown: 0,
  },
  // The two whose upgrade waits for a user, Healthy: one for a hook that an annotation holds, one for the
  // MachineDeployments that an annotation defers.
  {
    state: "topology-hook-blocked",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Upgrading"],
    blocked: ["Upgrading"],
    stale: false,
    poolsUnknown: 0,
  },
  {
    state: "topology-deferred",
    health: "Healthy",
    tones: ["ok"],
    activities: ["Upgrading"],
    blocked: ["Upgrading"],
    stale: false,
    poolsUnknown: 0,
  },
  // As `upgrading`: its control plane upgrades, and its five MachineDeployments wait.
  {
    state: "topology-pending",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
    stale: false,
    poolsUnknown: 0,
  },
  // The set of SPEC-0013, P14: Degraded from the readiness of its workers, and Remediating for the two Machines that wait
  // for their owner; not Provisioning, since its workers are in no MachineDeployment and its control plane is available.
  {
    state: "health-check-states",
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Remediating"],
    stale: false,
    poolsUnknown: 0,
  },
];

type Fields = Record<string, unknown>;

const fields = (value: unknown): Fields | undefined =>
  typeof value === "object" && value !== null ? (value as Fields) : undefined;

// A line that is a subject alone, with no words of its own: the type of a condition, or a kind with the names of its
// objects. A line that ends with a colon can have words, as `Cluster is upgrading to v1.37.0:`, which v1.15 writes
// (cluster-api-v1.15.1:core/reconcilers/topology/cluster/status.go:228).
const SUBJECT_ALONE = /^(?:\S+|[A-Z]\w* [^\s,:]+(?:, [^\s,:]+)*(?:, \.\.\. \(\d+ more\))?):$/;

// The headline of a message (P11): its first line, without its indentation and bullet; when that line is a subject
// with no words of its own, such as `* WorkersAvailable:`, the subject and the first line under it with words, each
// without its indentation and bullet.
function headlineOf(message: string): string {
  const [first, ...rest] = message.split("\n");
  const bare = (line: string) => line.trim().replace(/^\* /, "");

  if (!/^\* \S+:$/.test(first)) return bare(first);

  const under: string[] = [];

  for (const line of rest) {
    if (!line.startsWith(" ")) break;
    under.push(line);
  }

  const worded = under.map(bare).find((text) => text !== "" && !SUBJECT_ALONE.test(text));

  return worded === undefined ? bare(first) : `${bare(first)} ${worded}`;
}

// The versions that the control plane of a set reports, when its Cluster copies none: its `status.versions`, else its
// `status.version` when it is not empty (SPEC-0028, P11).
function reportedVersionsOf(cluster: KubeObject, objects: readonly KubeObject[]): string[] {
  const reference = fields(fields(cluster.spec)?.controlPlaneRef);
  const controlPlane = objects.find(
    (object) => object.kind === reference?.kind && object.metadata.name === reference?.name,
  );
  const status = fields(controlPlane?.status);
  const versions = ((status?.versions as Fields[] | undefined) ?? []).map((entry) => String(entry.version));

  if (versions.length > 0) return versions;
  return typeof status?.version === "string" && status.version !== "" ? [status.version] : [];
}

// The cells of the domain and the status, as the fixture writes them: the available of the desired Machines (P8), the
// version of the topology, else those of the control plane that the Cluster copies, else those that its control plane
// reports (P9; SPEC-0028, P11), the class (R3.12), and the headline of the message of `Available`, else its reason
// (P11).
function cellsOf(cluster: KubeObject, objects: readonly KubeObject[] = []) {
  const status = fields(cluster.status);
  const spec = fields(cluster.spec);
  const counters = (part: string) => {
    const counted = fields(status?.[part]);
    const available = counted?.availableReplicas;
    const desired = counted?.desiredReplicas;

    return available === undefined && desired === undefined ? "N/A" : `${available ?? "N/A"}/${desired ?? "N/A"}`;
  };
  const topology = fields(spec?.topology);
  const classRef = fields(topology?.classRef);
  const available = ((status?.conditions as Fields[] | undefined) ?? []).find(
    (condition) => condition.type === "Available",
  );
  const headline = typeof available?.message === "string" ? headlineOf(available.message) : "";
  const copied = ((fields(status?.controlPlane)?.versions as Fields[] | undefined) ?? []).map((entry) => entry.version);
  const versions = copied.length > 0 ? copied : reportedVersionsOf(cluster, objects);

  return {
    controlPlane: counters("controlPlane"),
    workers: counters("workers"),
    version: typeof topology?.version === "string" ? topology.version : versions.length ? versions.join(", ") : "N/A",
    clusterClass:
      typeof classRef?.name !== "string"
        ? "N/A"
        : classRef.namespace && classRef.namespace !== cluster.metadata.namespace
          ? `${String(classRef.namespace)}/${classRef.name}`
          : classRef.name,
    status: available === undefined ? "N/A" : headline || String(available.reason),
  };
}

// The Cluster of a state as the apply wrote it: every time of its file moved to the moment of the apply of its state,
// with the time of the last probe that succeeded inside a message of core, as the apply moves them (SPEC-0028, P6). The
// moment is the one to which the apply moved every time of the set, read from the time of a condition of the Cluster
// as the cluster holds it against its file; a Cluster with no time in its status has nothing that moves.
async function appliedCluster({ namespace, name, cluster }: FixtureCluster): Promise<KubeObject> {
  const written = ((fields(cluster.status)?.conditions as Fields[] | undefined) ?? []).find(
    (condition) => typeof condition.lastTransitionTime === "string",
  );

  if (written === undefined) return cluster;

  const held = (
    JSON.parse(
      await kubectl(["get", "clusters.v1beta2.cluster.x-k8s.io", name, "--namespace", namespace, "--output", "json"]),
    ) as { status?: { conditions?: Fields[] } }
  ).status?.conditions?.find((condition) => condition.type === written.type)?.lastTransitionTime;

  if (typeof held !== "string") {
    throw new Error(`The Cluster ${namespace}/${name} has no time for its condition ${String(written.type)}`);
  }

  const appliedAt = new Date(
    Date.parse(CAPTURE_TIME) + (Date.parse(held) - Date.parse(String(written.lastTransitionTime))),
  ).toISOString();

  return shiftTimes(cluster, secondsBetween(CAPTURE_TIME, appliedAt));
}

// A condition of a Cluster of the fixtures, by its type.
function conditionOf(cluster: KubeObject, type: string): Fields | undefined {
  return ((fields(cluster.status)?.conditions as Fields[] | undefined) ?? []).find(
    (condition) => condition.type === type,
  );
}

// The sections of the details of a Cluster, in their order (SPEC-0004, "The details"), each shown when it has
// something to show, from its fixture as written: the metadata, the row Tree, which opens the tree of the Cluster
// before the status (SPEC-0005, P3), and the status always, the control plane and the infrastructure with their
// reference or a status, the access always, whose zero is an answer too (SPEC-0022, P1), the workers always, for their
// door to the IPAddressClaims (SPEC-0015, P13), the topology and
// the network with their fields of the spec, the add-ons always, whose zero is an answer (SPEC-0014, P3), and the
// conditions with one; and last the events, always, whatever the
// cluster keeps about the Cluster (SPEC-0017, P1, P6).
const SECTIONS = [
  "metadata",
  "tree",
  "status",
  "control-plane",
  "access",
  "workers",
  "infrastructure",
  "topology",
  "network",
  "add-ons",
  "conditions",
  "events",
];

function sectionsOf({ cluster }: FixtureCluster): string[] {
  const spec = fields(cluster.spec);
  const status = fields(cluster.status);
  const shown: Record<string, boolean> = {
    metadata: true,
    tree: true,
    status: true,
    "control-plane": spec?.controlPlaneRef !== undefined || status !== undefined,
    access: true,
    workers: true,
    infrastructure: spec?.infrastructureRef !== undefined || status !== undefined,
    topology: spec?.topology !== undefined,
    network: spec?.clusterNetwork !== undefined,
    "add-ons": true,
    conditions: ((status?.conditions as unknown[] | undefined) ?? []).length > 0,
    events: true,
  };

  return SECTIONS.filter((section) => shown[section]);
}

// What the details say of the form of a pause (SPEC-0004, "The details", 1; SPEC-0003, P19).
const PAUSE_WORDS = {
  spec: "Paused by spec.paused, which reaches the Cluster and every object of it whose controller honours it",
  annotation: `Paused by the annotation ${PAUSED_ANNOTATION}, which reaches the Cluster, its topology and its claims of IP addresses, not its machines`,
  both: `Paused by spec.paused, which reaches the Cluster and every object of it whose controller honours it, and by the annotation ${PAUSED_ANNOTATION}`,
};

// The words of the form of the pause of a Cluster of the fixtures, from `spec.paused` and the annotation.
function pauseWordsOf(cluster: KubeObject): string | undefined {
  const bySpec = fields(cluster.spec)?.paused === true;
  const byAnnotation = cluster.metadata.annotations?.[PAUSED_ANNOTATION] !== undefined;

  if (bySpec && byAnnotation) return PAUSE_WORDS.both;
  if (bySpec) return PAUSE_WORDS.spec;
  return byAnnotation ? PAUSE_WORDS.annotation : undefined;
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// The definition of a kind as the cluster serves it: its plural, and the versions that its label of the contract
// `v1beta2` lists, one of which the details of the host of an object of the kind are opened at (SPEC-0004, P18;
// SPEC-0001, R1.16).
async function definitionOfKind(group: string, kind: string): Promise<{ plural: string; versions: string[] }> {
  const listed = await kubectl([
    "get",
    "customresourcedefinitions.apiextensions.k8s.io",
    "--output",
    'jsonpath={range .items[*]}{.metadata.name}{"\\t"}{.spec.group}{"\\t"}{.spec.names.kind}{"\\n"}{end}',
  ]);
  const name = listed
    .split("\n")
    .map((line) => line.split("\t"))
    .find(([, itemGroup, itemKind]) => itemGroup === group && itemKind === kind)?.[0];

  if (name === undefined) {
    throw new Error(`The cluster serves no definition of ${kind} of ${group}`);
  }

  // Its plural and its label of the contract alone, and not the whole definition, with its schema.
  const { plural, label } = contractFieldsOf(
    await kubectl(["get", "customresourcedefinitions.apiextensions.k8s.io", name, "--output", CONTRACT_FIELDS]),
  );

  if (!label) {
    throw new Error(`The definition ${name} has no label of the contract v1beta2`);
  }

  return { plural, versions: label.split("_") };
}

// The groups of the kinds that the view reads, whose requests the check of "Safety" reads.
const READ_GROUPS = [
  "cluster.x-k8s.io",
  "controlplane.cluster.x-k8s.io",
  "bootstrap.cluster.x-k8s.io",
  "infrastructure.cluster.x-k8s.io",
  "operator.cluster.x-k8s.io",
  "apiextensions.k8s.io",
  // The TenantControlPlanes, which the views read while the Kamaji extension is enabled (SPEC-0028, P16).
  KAMAJI_GROUP,
];

function readsAGroupOfTheView(request: SentRequest): boolean {
  const pathname = URL.canParse(request.url) ? new URL(request.url).pathname : request.url;

  return READ_GROUPS.some((group) => pathname.includes(`/apis/${group}/`));
}

// The version of every object of the fixtures, by kind, namespace and name.
async function versionsOfFixtures(): Promise<Map<string, string>> {
  // Only the four fields that the check needs, one object a line: the objects of every state as JSON are more than
  // the default buffer of a child process holds. The kinds are those of the fixtures on the cluster of the
  // definitions, the KamajiControlPlanes and the TenantControlPlanes among them (SPEC-0028, P6).
  const listed = await kubectl([
    "get",
    fixtureResourcesOn("definitions").join(","),
    "--all-namespaces",
    "--output",
    'jsonpath={range .items[*]}{.kind}{"\\t"}{.metadata.namespace}{"\\t"}{.metadata.name}{"\\t"}{.metadata.resourceVersion}{"\\n"}{end}',
  ]);

  return new Map(
    listed
      .split("\n")
      .filter((line) => line.length > 0)
      .map((line) => line.split("\t"))
      .filter(([, namespace]) => namespaces.includes(namespace ?? ""))
      .map(([kind, namespace, name, version]) => [`${kind}/${namespace}/${name}`, version ?? ""]),
  );
}

// The version of a Cluster of the fixtures.
async function versionOf(namespace: string, name: string): Promise<string> {
  return kubectl([
    "get",
    "clusters.v1beta2.cluster.x-k8s.io",
    name,
    "--namespace",
    namespace,
    "--output",
    "jsonpath={.metadata.resourceVersion}",
  ]);
}

type MetadataField = "labels" | "annotations";

// Sets or removes a label or an annotation of a Cluster of the fixtures, and gives the version that the answer to the
// write gives it. `kubectl label` and `kubectl annotate` print the object as they read it before the write, so the
// session writes with a merge patch, whose answer is the object that the write made.
async function patchMetadata(
  namespace: string,
  name: string,
  field: MetadataField,
  key: string,
  value: string | null,
): Promise<string> {
  return kubectl([
    "patch",
    "clusters.v1beta2.cluster.x-k8s.io",
    name,
    "--namespace",
    namespace,
    "--type",
    "merge",
    "--patch",
    JSON.stringify({ metadata: { [field]: { [key]: value } } }),
    "--output",
    "jsonpath={.metadata.resourceVersion}",
  ]);
}

describe.skipIf(!(await appReady({ cluster: true, namespace: namespaces[0] })))("the list of Clusters", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of Kamaji and of the Secrets (SPEC-0028, "Safety").
  let safetyFrom = Number.POSITIVE_INFINITY;
  let before: Map<string, string> | undefined;
  // The version that each write of the session itself gave an object, by kind, namespace and name.
  const ownWrites = new Map<string, string>();
  // The labels and the annotations that the session set and did not remove yet, which its end removes.
  const written: { namespace: string; name: string; field: MetadataField; key: string }[] = [];

  // Sets or removes a label or an annotation of the Cluster of a state, and records the version that the answer to
  // the write gives it.
  async function write(state: string, field: MetadataField, key: string, value: string | null) {
    const { namespace, name } = clusterOf(state);
    const before = await versionOf(namespace, name);
    const version = await patchMetadata(namespace, name, field, key, value);

    // A write always changes the version: one recorded as it was before would make the check of "Safety" take the
    // write of the session for one of the frame.
    if (version === "" || version === before) {
      throw new Error(
        `The write of ${field} of ${namespace}/${name} gave the version ${version || "(none)"}, which it had before the write: the session cannot record its own write`,
      );
    }
    ownWrites.set(`Cluster/${namespace}/${name}`, version);
  }

  async function label(state: string, key: string, value: string) {
    const { namespace, name } = clusterOf(state);

    written.push({ namespace, name, field: "labels", key });
    await write(state, "labels", key, value);
  }

  // Runs a check with an annotation set on the Cluster of a state, and removes the annotation after it, also when the
  // check failed; the end of the session removes it when that removal fails.
  async function withAnnotation(state: string, key: string, check: () => Promise<void>) {
    const { namespace, name } = clusterOf(state);
    const entry = { namespace, name, field: "annotations" as const, key };
    const failures: unknown[] = [];

    written.push(entry);
    await write(state, "annotations", key, "");
    try {
      await check();
    } catch (error) {
      failures.push(error);
    }
    try {
      await write(state, "annotations", key, null);
      written.splice(written.indexOf(entry), 1);
    } catch (error) {
      failures.push(error);
    }

    if (failures.length > 1) throw new AggregateError(failures, `The check with the annotation ${key} failed`);
    if (failures.length === 1) throw failures[0];
  }

  function opened(): Frame {
    if (!session || !frame) {
      throw new Error("The cluster is not open");
    }

    return frame;
  }

  // Two frames of the cluster frame, once the click or the key before them has rendered what it changes.
  async function frames() {
    await opened().evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
    );
  }

  // The page of the Clusters, open with its list.
  async function openPage(): Promise<Locator> {
    const cluster = opened();

    await openExtensionPage(cluster, "clusters");

    const page = cluster.getByTestId("capi-clusters-page");

    await page.locator(LIST_HEAD).waitFor(viewTimeout);
    return page;
  }

  // The row of a Cluster, found by a search of its name, once the list shows only the rows that the search keeps and
  // the marks of the row no longer show the spinner. The search of the host filters the list 250 ms after its input
  // changes (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:41): until then the row is where
  // the whole list has it, and a hover or a click there lands on nothing once the row moves to the top. The search keeps
  // the rows that hold the name in any of their cells: that of the Cluster whose class is in the namespace of
  // `topology-states` stays beside the row of that one (P14; SPEC-0012, P15).
  async function rowOf(page: Locator, name: string): Promise<Locator> {
    await writeSearch(page.locator('input[placeholder^="Search"]'), name);
    await waitForRow(() => listedRows(page, "data-capi-cluster"), name);

    const row = rowNamed(page, name);

    await row.getByTestId("capi-cluster-health").waitFor(viewTimeout);
    return row;
  }

  // The row of a Cluster that the list shows, by its name. The locator inside a row starts from the frame: one that
  // starts from the page, an ancestor of the rows, finds nothing inside a row.
  function rowNamed(page: Locator, name: string): Locator {
    return page
      .locator(".TableRow")
      .filter({ has: opened().getByTestId("capi-cluster-name").getByText(name, { exact: true }) });
  }

  // The cell of the name in a row of the page, by the name that it holds. A cell of the list of the extension carries
  // the class that the CSS module of the page exports for its column, which the build names, and not the id of its
  // column, which the cells of a list of the host carry: `.TableCell.name` finds nothing on the page, as the first run
  // in CI showed.
  function nameCellOf(row: Locator): Locator {
    return row.locator(".TableCell").filter({ has: opened().getByTestId("capi-cluster-name") });
  }

  // Clicks a row of the list out of the buttons that it holds, at the start of the cell of its name, before the name: the
  // middle of a row is the ClusterClass of the Cluster, a button of its own (SPEC-0012, P9).
  async function clickRow(row: Locator): Promise<void> {
    await nameCellOf(row).click({ position: { x: 2, y: 2 } });
  }

  // Waits until the list shows the rows of these Clusters and no other, once the search applies: the search of the host
  // filters the list 250 ms after its input changes, and until then the rows that it leaves out are still listed.
  async function listsOnly(page: Locator, ...names: string[]) {
    await expect
      .poll(async () => {
        const listed = await page.getByTestId("capi-cluster-name").allTextContents();

        return listed.length === names.length && names.every((name) => listed.some((text) => text.includes(name)));
      }, viewTimeout)
      .toBe(true);
  }

  // The tooltip that a hover of an element shows, once it is visible. The pointer leaves the frame first, so that the
  // tooltip of a hover before it is gone.
  // The tooltip of a target, once the pointer is on it: at its start when the host lays something over the rest of it,
  // as the sort icon of a head cell, which shows only under the pointer, lies over a title that its column cuts.
  async function tooltipOf(target: Locator, { atStart = false } = {}): Promise<Locator> {
    const cluster = opened();

    await session?.window.mouse.move(5, 5);
    await expect.poll(() => cluster.locator('[role="tooltip"]').count(), viewTimeout).toBe(0);

    const box = atStart ? await target.boundingBox() : null;

    await target.hover(box === null ? undefined : { position: { x: Math.min(4, box.width / 2), y: box.height / 2 } });

    const tooltip = cluster.locator('[role="tooltip"].visible');

    await tooltip.waitFor(viewTimeout);
    return tooltip;
  }

  // The lines of the tooltip of a cell, each a block of its own.
  async function linesOf(target: Locator): Promise<string[]> {
    return (await (await tooltipOf(target)).locator(":scope > div > div").allTextContents()).map((line) => line.trim());
  }

  // The name of the Cluster of a row, the button that opens its details (P13).
  function nameOf(row: Locator): Locator {
    return row.getByTestId("capi-cluster-name").locator("button");
  }

  // The details of the extension, once they show the Cluster of a name: the drawer whose title names it (P15).
  async function detailsOf(name: string): Promise<Locator> {
    const drawer = opened().getByTestId(DETAILS);

    await expect.poll(() => titleOf(drawer), viewTimeout).toBe(`Cluster: ${name}`);
    return drawer;
  }

  // A click in the details of the extension, at the place of the search of the page, which lies under them once they
  // have slid in: the click lands in the details, which stay open, and takes the focus out of the search. The drawer
  // of the host slides in over 100 ms from the right, so the click waits until the middle of the search lies under
  // the details.
  async function clickDetailsOverSearch(search: Locator) {
    const under = () =>
      search.evaluate((input) => {
        const area = input.getBoundingClientRect();

        return (
          document
            .elementFromPoint(area.x + area.width / 2, area.y + area.height / 2)
            ?.closest(".Drawer")
            ?.getAttribute("data-testid") ?? null
        );
      });

    await expect.poll(under, viewTimeout).toBe(DETAILS);

    const box = await search.boundingBox();

    if (!box) throw new Error("The search has no box");
    await opened()
      .page()
      .mouse.click(box.x + box.width / 2, box.y + box.height / 2);
    await frames();
  }

  // Waits until the details of the extension are closed: the drawer leaves the page once it has slid out.
  async function closed() {
    await opened()
      .getByTestId(DETAILS)
      .waitFor({ state: "detached", ...viewTimeout });
  }

  // The address of the Cluster whose name in the list has the focus, or null when no name has it.
  function focusedName(): Promise<string | null> {
    return opened().evaluate(() =>
      document.activeElement instanceof HTMLElement ? (document.activeElement.dataset.capiCluster ?? null) : null,
    );
  }

  // The parameters of the address of the frame: `details`, of the details of the extension (P6), and `kube-details`, of
  // those of the host.
  function addressOf(): { details: string | null; kubeDetails: string | null } {
    const params = new URL(opened().url()).searchParams;

    return { details: params.get("details"), kubeDetails: params.get("kube-details") };
  }

  // The address of the frame as the page of the tree of a Cluster reads it (SPEC-0005, P2): the path of the page, its
  // parameters `cluster`, the Cluster, and `details`, the node whose details are open, and `kube-details` of the host.
  function treeAddressOf(): { page: string; cluster: string | null; details: string | null; kubeDetails: string } {
    const url = new URL(opened().url());

    return {
      page: url.pathname,
      cluster: url.searchParams.get("cluster"),
      details: url.searchParams.get("details"),
      kubeDetails: url.searchParams.get("kube-details") ?? "",
    };
  }

  // The drawer that shows at the middle of the details of the extension: theirs, or those of the host over them.
  function drawerOnTop(): Promise<string> {
    return opened().evaluate((testId) => {
      const own = document.querySelector(`[data-testid="${testId}"]`);

      if (!own) return "none";

      const box = own.getBoundingClientRect();
      const shown = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest(".Drawer");

      if (shown === own) return "extension";
      return shown?.classList.contains("KubeObjectDetails") ? "host" : "other";
    }, DETAILS);
  }

  // The sections of the details of the extension that show, in their order.
  function sectionsShown(drawer: Locator): Promise<string[]> {
    return drawer
      .locator('[data-testid^="capi-details-section-"]')
      .evaluateAll((elements) =>
        elements.map((element) => element.getAttribute("data-testid")?.replace("capi-details-section-", "") ?? ""),
      );
  }

  // The words of the activities of the details, in their order.
  function activitiesShown(drawer: Locator): Promise<(string | null)[]> {
    return drawer
      .getByTestId("capi-details-activity")
      .evaluateAll((marks) => marks.map((mark) => mark.getAttribute("data-word")));
  }

  // The row of an activity in the details, by its word.
  function activityRow(drawer: Locator, word: string): Locator {
    return drawer
      .getByTestId("capi-details-activity-row")
      .filter({ has: opened().locator(`[data-testid="capi-details-activity"][data-word="${word}"]`) });
  }

  // The sections of the details of the host, in their order on the page, by the first element of each: the metadata of
  // the host, the panel of the extension, the custom resource section of the host and its events (P16).
  function hostSections(): Promise<string[]> {
    return opened().evaluate(() => {
      const content = document.querySelector(".KubeObjectDetails .drawer-content");
      const items = [...(content?.querySelectorAll(".DrawerItem") ?? [])];
      const titles = [...(content?.querySelectorAll(".DrawerTitle") ?? [])];
      const sections: [string, Element | null | undefined][] = [
        ["metadata", items.find((item) => item.querySelector(":scope > .name")?.textContent === "Created")],
        ["panel", content?.querySelector('[data-testid="capi-cluster-details-view"]')],
        ["custom resource", content?.querySelector(".CustomResourceDetails")],
        ["events", titles.find((title) => title.textContent?.trim() === "Events")],
      ];

      return sections
        .filter((entry): entry is [string, Element] => entry[1] instanceof Element)
        .sort(([, one], [, other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map(([name]) => name);
    });
  }

  beforeAll(async () => {
    const { namespace, name } = clusterOf("healthy");
    const created = Date.parse(
      await kubectl([
        "get",
        "clusters.v1beta2.cluster.x-k8s.io",
        name,
        "--namespace",
        namespace,
        "--output",
        "jsonpath={.metadata.creationTimestamp}",
      ]),
    );
    const minutes = (Date.now() - created) / 60000;

    if (!(minutes <= WINDOW_MINUTES)) {
      throw new Error(
        `The fixtures were applied ${Math.round(minutes)} minutes ago: step 1 holds for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
      );
    }
    before = await versionsOfFixtures();
    session = await connectApp();
    recorder = recordRequests(session.window);
    await installExtension(session);
    // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    // The window of the checks of the requests of Kamaji and of the Secrets starts once the frame shows the page of
    // the Clusters, with its list: as a cluster opens, the host restores the last page that the frame showed, which
    // the session of the fixtures leaves on the list of the host for the TenantControlPlanes, the last kind that it
    // opens, whose requests are the host's own.
    await openPage();
    safetyFrom = Date.now();
  }, 240 * 1000);

  afterAll(async () => {
    // Every step of the end runs whatever failed before it: the labels go, with an annotation that its step could not
    // remove, the cluster is disconnected and the connection closed; what failed is thrown once the end is done.
    const failures: unknown[] = [];
    const attempt = async <T>(step: () => Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };

    // The errors stop being collected before the cluster is disconnected: what the app logs while it disconnects says
    // nothing about the extension.
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);
    const requests = recorder?.requests() ?? [];

    recorder?.stop();

    // The versions are read before the session removes its labels, so that a write of the frame after one of the
    // session shows.
    const after = await attempt(versionsOfFixtures, undefined);
    const changed =
      after === undefined
        ? []
        : [...(before ?? new Map<string, string>())]
            .filter(([key, version]) => after.get(key) !== (ownWrites.get(key) ?? version))
            .map(([key]) => key);

    for (const { namespace, name, field, key } of written) {
      await attempt(() => patchMetadata(namespace, name, field, key, null), "");
    }

    if (session) {
      const opened = session;

      await attempt(() => disconnectKindCluster(opened), undefined);
      await attempt(() => opened.close(), undefined);
    }

    // Every check of the end is reported, each that failed in one error, so that a write planted from the frame fails
    // both checks of "Safety" and shows both.
    const writes = requests.filter(readsAGroupOfTheView).filter((request) => request.method !== "GET");
    // The checks of "Safety" of SPEC-0028: with no Kamaji extension installed, nothing of `kamaji.clastix.io` is asked
    // for (P16), and no request reads a Secret, in the window of the session.
    const inWindow = requestsBetween(requests, safetyFrom);
    const ofKamaji = kamajiRequests(inWindow);
    const ofSecrets = secretRequests(inWindow);
    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      // The check of "Safety": every request of the frame to the groups that the view reads is a GET, and every object
      // of the fixtures has the version it had before, or the one that a write of the session gave it.
      ...(writes.length === 0
        ? []
        : [
            `The frame sent requests other than a GET:\n${writes.map((write) => `${write.method} ${write.url}`).join("\n")}`,
          ]),
      ...(changed.length === 0 ? [] : [`Objects of the fixtures changed their version:\n${changed.join("\n")}`]),
      ...(ofKamaji.length === 0
        ? []
        : [
            `The frame asked for something of ${KAMAJI_GROUP}, with no Kamaji extension installed:\n${requestLines(ofKamaji)}`,
          ]),
      ...(ofSecrets.length === 0 ? [] : [`The frame read a Secret:\n${requestLines(ofSecrets)}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) {
      throw new Error(
        `${failed.length === 1 ? "A check" : `${failed.length} checks`} at the end of the session failed:\n\n${failed.join("\n\n")}`,
      );
    }
  }, 240 * 1000);

  it("lists every Cluster of the fixtures with the marks that the status model gives its state (1)", async () => {
    await selectNamespaces(opened(), namespaces);

    const page = await openPage();

    for (const expected of EXPECTED) {
      const fixture = clusterOf(expected.state);
      const { name, objects } = fixture;
      const row = await rowOf(page, name);
      const health = row.getByTestId("capi-cluster-health");
      const activities = await row.getByTestId("capi-cluster-activity").evaluateAll((marks) =>
        marks.map((mark) => ({
          word: mark.getAttribute("data-word"),
          state: mark.getAttribute("data-state"),
          tone: mark.getAttribute("data-tone"),
        })),
      );
      // The status holds the message of the Cluster as the apply wrote it, with the time of a probe moved.
      const cells = cellsOf(await appliedCluster(fixture), objects);

      expect((await health.textContent())?.trim(), expected.state).toBe(expected.health);
      if (expected.tones.length) {
        expect(expected.tones, expected.state).toContain(await health.getAttribute("data-tone"));
      }
      // Every activity of the fixtures is Progressing, which the mark leaves unsaid, its state empty, but those that the
      // row names Blocked.
      expect(
        activities.map(({ word, state }) => [word, state]),
        expected.state,
      ).toEqual(expected.activities.map((word) => [word, expected.blocked?.includes(word) ? "Blocked" : ""]));
      for (const { word, state, tone } of activities) {
        expect(state === "Blocked" ? ["warning"] : activityTones(word ?? ""), `${expected.state}: ${word}`).toContain(
          tone,
        );
      }
      expect(await row.getByTestId("capi-cluster-stale").count(), expected.state).toBe(expected.stale ? 1 : 0);
      expect(await row.getByText(/MachinePools? of unknown health/).count(), expected.state).toBe(
        expected.poolsUnknown ? 1 : 0,
      );
      expect((await row.getByTestId("capi-cluster-control-plane").textContent())?.trim()).toBe(cells.controlPlane);
      expect((await row.getByTestId("capi-cluster-workers").textContent())?.trim()).toBe(cells.workers);
      expect((await row.getByTestId("capi-cluster-version").textContent())?.trim()).toBe(cells.version);
      expect((await row.getByTestId("capi-cluster-class").textContent())?.trim()).toBe(cells.clusterClass);
      expect((await row.getByTestId("capi-cluster-status").textContent())?.trim()).toBe(cells.status);
    }

    // The Cluster of machine-pools reads Degraded while the project gives its Available True (H1).
    const available = (
      clusterOf("machine-pools").cluster.status as { conditions: { type: string; status: string }[] }
    ).conditions.find((condition) => condition.type === "Available");

    expect(available?.status).toBe("True");
    expect(await session?.errors()).toEqual([]);
  });

  it("shows in the tooltip of a cell what the cell cuts: each activity, the health with stale and its note, the status (1; P11, P12)", async () => {
    const cluster = opened();

    await selectNamespaces(cluster, namespaces);

    const page = await openPage();
    const held = EXPECTED.find((row) => row.state === "scaling-up-held")?.activities ?? [];
    const activities = await linesOf(
      (await rowOf(page, clusterOf("scaling-up-held").name)).getByTestId("capi-cluster-activity").first(),
    );

    // Every activity, also those that the cell cuts, with its duration and its start.
    expect(activities).toHaveLength(held.length);
    held.forEach((word, index) => {
      expect(activities[index], word).toMatch(new RegExp(`^${word}, for \\S+, since \\S.*$`));
    });

    const paused = await linesOf((await rowOf(page, clusterOf("paused").name)).getByTestId("capi-cluster-health"));

    expect(paused).toHaveLength(2);
    expect(paused[0]).toBe("Healthy");
    expect(paused[1]).toMatch(/^Stale: Paused, since \S.*$/);
    expect(
      await linesOf(
        (await rowOf(page, clusterOf("machine-pool-without-machines").name)).getByTestId("capi-cluster-health"),
      ),
    ).toEqual(["Degraded", "1 MachinePool of unknown health"]);

    // The whole message of Available, each line as the cluster wrote it, nested.
    const message = (
      (await appliedCluster(clusterOf("upgrading"))).status as { conditions: { type: string; message?: string }[] }
    ).conditions.find((condition) => condition.type === "Available")?.message;

    expect(await linesOf((await rowOf(page, clusterOf("upgrading").name)).getByTestId("capi-cluster-status"))).toEqual(
      (message ?? "").split("\n").map((line) => line.trim()),
    );

    await session?.window.mouse.move(5, 5);
    await writeSearch(page.locator('input[placeholder^="Search"]'), "");
    expect(await session?.errors()).toEqual([]);
  });

  it(
    "says on the Kamaji Clusters why their activity is Unknown, counts their control plane in replicas and shows the version that it reports, in the list and in the details, with the row Tenant as the text of an extension that is not enabled (1, 5; SPEC-0028, P9 to P12, P17)",
    async () => {
      const cluster = opened();
      const kamaji = EXPECTED.filter((row) => row.state.startsWith("kamaji-")).map((row) => row.state);
      const words =
        "has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.";

      await selectNamespaces(
        cluster,
        kamaji.map((state) => clusterOf(state).namespace),
      );

      const page = await openPage();

      for (const state of kamaji) {
        const { name } = clusterOf(state);
        const row = await rowOf(page, name);
        const activities = await linesOf(row.getByTestId("capi-cluster-activity").first());

        // The words of the note next to the activity Unknown, which the Cluster of kamaji-deleting does not hold.
        expect(
          activities.filter((line) => line.startsWith("Unknown")),
          state,
        ).toEqual(
          state === "kamaji-deleting" ? [] : [`Unknown: Its control plane, KamajiControlPlane ${name}, ${words}`],
        );

        // The counters of the control plane in replicas, and the version that it reports, with its field.
        const counters = (await (await tooltipOf(row.getByTestId("capi-cluster-control-plane"))).textContent()) ?? "";
        const version = (await (await tooltipOf(row.getByTestId("capi-cluster-version"))).textContent()) ?? "";

        expect(counters, state).toMatch(/Desired: \d+ replicas?/);
        expect(counters, state).not.toMatch(/Machine/);
        expect(version, state).toContain(
          state === "kamaji-provisioning"
            ? "Control plane: N/A, not written yet"
            : "Control plane: v1.36.4, as the control plane reports it in status.version, a field that the contract deprecates",
        );
        // The two sets with no worker: their Cluster holds the empty `status.workers` that the project leaves there.
        const noWorker = ["kamaji-provisioning", "kamaji-deleting"].includes(state);
        const workers = (await (await tooltipOf(row.getByTestId("capi-cluster-workers"))).textContent()) ?? "";

        expect(version.includes("Workers: N/A, no Machine reports a version"), `${state}: ${version}`).toBe(noWorker);
        expect(workers.includes("Desired: N/A, the Cluster counts none"), `${state}: ${workers}`).toBe(noWorker);
      }
      expect(
        (
          await (
            await rowOf(page, clusterOf("kamaji-provisioning").name)
          )
            .getByTestId("capi-cluster-control-plane")
            .textContent()
        )?.trim(),
      ).toBe("N/A/1");

      // The details: the section Control plane of kamaji-healthy, its object a link to the details of the host at the
      // version of its contract label, its counters headed Replicas, its version with its field and the label; those of
      // kamaji-provisioning, one desired and N/A for each other counter, and no row Versions; those of kamaji-sleeping,
      // each counter 0. The mark of SPEC-0003, P25 of its control plane is in the tree, whose node shows it. In each,
      // the row Tenant, after the object of the control plane, is the text of an extension that is not enabled.
      const shown: Record<string, { counters: string; versions: string | undefined }> = {
        "kamaji-healthy": {
          counters: "Replicas1 desired, 1 current, 1 ready, 1 available, 1 up to date",
          versions: "Versionsv1.36.4 (status.version)deprecated",
        },
        "kamaji-provisioning": {
          counters: "Replicas1 desired, N/A current, N/A ready, N/A available, N/A up to date",
          versions: undefined,
        },
        "kamaji-sleeping": {
          counters: "Replicas0 desired, 0 current, 0 ready, 0 available, 0 up to date",
          versions: "Versionsv1.36.4 (status.version)deprecated",
        },
      };

      for (const [state, expected] of Object.entries(shown)) {
        const fixture = clusterOf(state);

        await navigateCluster(cluster, `?details=${encodeURIComponent(fixture.address)}`);

        const drawer = await detailsOf(fixture.name);
        const section = drawer.getByTestId("capi-details-section-control-plane");

        await section.getByTestId("capi-details-counters").waitFor(viewTimeout);
        expect((await section.getByTestId("capi-details-counters").textContent())?.trim(), state).toBe(
          expected.counters,
        );
        if (expected.versions === undefined) {
          expect(await section.getByTestId("capi-details-versions").count(), state).toBe(0);
        } else {
          expect((await section.getByTestId("capi-details-versions").textContent())?.trim(), state).toBe(
            expected.versions,
          );
        }
        if (state === "kamaji-healthy") {
          const link = section.getByTestId("capi-details-control-plane-reference").locator("a");

          await link.waitFor(viewTimeout);
          expect(decodeURIComponent((await link.getAttribute("href")) ?? "")).toContain(
            `/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/${fixture.namespace}/kamajicontrolplanes/${fixture.name}`,
          );
        }

        // The row Tenant, after the object of the control plane: the text of an extension not enabled, with the name of
        // its package and no link, since this session installs no Kamaji extension (SPEC-0028, P17).
        const tenant = section.getByTestId("capi-details-tenant");

        await tenant.waitFor(viewTimeout);
        expect((await tenant.textContent())?.trim(), state).toBe(`Tenant${TENANT_NOT_ENABLED}`);
        expect(await tenant.locator("a").count(), state).toBe(0);
        // In their order: the rows of the object of the control plane, its health and its activities, then the row
        // Tenant, then the counters (SPEC-0028, P12, P17), as the unit case of the details checks them.
        expect(
          (
            await section.locator(".DrawerItem > .name").evaluateAll((names) => names.map((name) => name.textContent))
          ).slice(0, 5),
          state,
        ).toEqual(["Object", "Health", "Activities", "Tenant", "Replicas"]);
        // The details opened by their address leave the focus where it was, in the search, which `rowOf` filled; the
        // search of the host clears itself on Escape and stops the key there
        // (freelens:packages/core/src/renderer/components/input/search-input.tsx:67-70), so the listener of the drawer
        // on the window never sees it. A click in the details takes the focus out of the search first, as a person
        // would, where the search lies under them, as in step 2.
        await clickDetailsOverSearch(page.locator('input[placeholder^="Search"]'));
        expect(await cluster.evaluate(() => document.activeElement instanceof HTMLInputElement), state).toBe(false);
        await cluster.page().keyboard.press("Escape");
        await closed();
      }

      await session?.window.mouse.move(5, 5);
      expect(await session?.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it("cuts a title of the head that its column does not hold with an ellipsis, and lines a note up with the marks of its cell (1; P7, P12)", async () => {
    const cluster = opened();

    await selectNamespaces(cluster, namespaces);

    const page = await openPage();
    const heads = page.getByTestId("capi-clusters-head");

    await heads.first().waitFor(viewTimeout);

    // Each title ends inside its cell, so that what its column does not hold is cut by its badge, with an ellipsis,
    // and not by the cell.
    const titles = await heads.evaluateAll((badges) =>
      badges.map((badge) => {
        const cell = badge.closest(".TableCell");
        const end = cell
          ? cell.getBoundingClientRect().right - Number.parseFloat(getComputedStyle(cell).paddingRight)
          : Number.NaN;

        return {
          title: badge.textContent ?? "",
          inside: badge.getBoundingClientRect().right <= end + 0.5,
          cut: badge.scrollWidth > badge.clientWidth,
          ellipsis: getComputedStyle(badge).textOverflow === "ellipsis",
        };
      }),
    );

    expect(titles.map(({ title }) => title)).toEqual(TITLES);
    expect(titles.filter(({ inside }) => !inside).map(({ title }) => title)).toEqual([]);
    expect(titles.filter(({ cut, ellipsis }) => cut && !ellipsis).map(({ title }) => title)).toEqual([]);

    // A title that its badge cuts is whole in its tooltip.
    for (const { title } of titles.filter(({ cut }) => cut)) {
      expect(
        await (await tooltipOf(heads.filter({ hasText: new RegExp(`^${title}$`) }), { atStart: true })).textContent(),
      ).toBe(title);
    }

    // The note of the MachinePools of unknown health stands at the middle of the line of its cell, as the marks do.
    const condition = (await rowOf(page, clusterOf("machine-pool-without-machines").name)).getByTestId(
      "capi-cluster-condition",
    );
    const middles = await condition.evaluate((cell) => {
      const middle = (element: Element | null | undefined) => {
        const box = element?.getBoundingClientRect();

        return box === undefined ? Number.NaN : box.top + box.height / 2;
      };
      const note = [...cell.querySelectorAll("span")].find(
        (span) => span.textContent === "1 MachinePool of unknown health",
      );

      return { mark: middle(cell.querySelector('[data-testid="capi-cluster-health"]')), note: middle(note) };
    });

    expect(Math.abs(middles.note - middles.mark), JSON.stringify(middles)).toBeLessThanOrEqual(1.5);

    await session?.window.mouse.move(5, 5);
    await writeSearch(page.locator('input[placeholder^="Search"]'), "");
    expect(await session?.errors()).toEqual([]);
  });

  it("has no selection and no menu, and a click opens the details of the extension, not those of the host (2; A7, S5, P6)", async () => {
    const cluster = opened();
    const healthy = clusterOf("healthy");

    await selectNamespaces(cluster, [healthy.namespace]);

    const page = await openPage();
    const row = await rowOf(page, healthy.name);

    // The rows keep the cell of the menu that the header always has, empty, so that the columns line up.
    expect(await page.locator(".TableCell.checkbox").count()).toBe(0);
    expect(await page.locator(".TableRow .TableCell.menu").count()).toBe(await page.locator(".TableRow").count());
    expect(await row.locator(".TableCell.menu").textContent()).toBe("");
    expect(await row.locator(".TableCell.menu button, .TableCell.menu .Icon").count()).toBe(0);
    expect(await page.locator(".TableHead .TableCell.menu").count()).toBe(1);

    await row.click({ button: "right" });
    await frames();
    expect(await cluster.locator(".Menu.MenuActions, .KubeObjectMenu").count()).toBe(0);

    // The details of the extension, titled with the name of the Cluster, which the address names in `details`.
    await clickRow(row);
    await detailsOf(healthy.name);
    expect(addressOf()).toEqual({ details: healthy.address, kubeDetails: null });
    expect(await cluster.locator(".KubeObjectDetails").count()).toBe(0);
    expect(await session?.errors()).toEqual([]);
  });

  it(
    "shows the Cluster of each row clicked, and closes on the title of the page and on Escape with the focus back on its name (2; P13, P15)",
    async () => {
      const cluster = opened();
      const keyboard = cluster.page().keyboard;
      const healthy = clusterOf("healthy");
      const paused = clusterOf("paused");

      await selectNamespaces(cluster, [healthy.namespace, paused.namespace]);

      const page = await openPage();
      const search = page.locator('input[placeholder^="Search"]');

      // Both rows at once, with a search that keeps them both, the start of their names: in the first run in CI, the
      // search that had found the row of healthy alone was in the field again when the step clicked the row of paused.
      await writeSearch(search, "freelens-capi-");
      await listsOnly(page, healthy.name, paused.name);

      const first = rowNamed(page, healthy.name);
      const second = rowNamed(page, paused.name);

      await first.getByTestId("capi-cluster-health").waitFor(viewTimeout);
      await second.getByTestId("capi-cluster-health").waitFor(viewTimeout);

      // A click on a row, then on another, which the details cover but for its start: they show the Cluster of the
      // row clicked.
      await clickRow(first);
      await detailsOf(healthy.name);
      await clickRow(second);
      await detailsOf(paused.name);
      expect(addressOf()).toEqual({ details: paused.address, kubeDetails: null });

      // A click on the title of the page closes them, and the focus goes back to the name.
      await page.locator(".header .title").click();
      await closed();
      expect(addressOf().details).toBeNull();
      expect(await focusedName()).toBe(paused.address);

      // The search is at the end of the header, which the details cover once they have slid in: a click there lands
      // in the details, which stay open, with the focus out of the search. Escape closes them, and the focus goes back
      // to the name. The drawer of the host slides in over 100 ms from the right, so the step waits until the middle of
      // the search lies under the details before it clicks there.
      await clickRow(first);

      const drawer = await detailsOf(healthy.name);

      await clickDetailsOverSearch(search);
      expect(await titleOf(drawer)).toBe(`Cluster: ${healthy.name}`);
      expect(await search.evaluate((input) => document.activeElement === input)).toBe(false);
      await keyboard.press("Escape");
      await closed();
      expect(await focusedName()).toBe(healthy.address);

      // With the details closed, the search takes what is typed after a click on it, and the list shows what it keeps.
      // The click selects what the search holds, which the typing replaces.
      await search.click({ clickCount: 3 });
      await keyboard.type(paused.name);
      expect(await search.inputValue()).toBe(paused.name);
      expect(await cluster.getByTestId(DETAILS).count()).toBe(0);
      await listsOnly(page, paused.name);

      // Tab reaches a name, and Enter opens its details.
      let focused: string | null = null;

      for (let presses = 0; presses < 20 && focused === null; presses++) {
        await keyboard.press("Tab");
        focused = await focusedName();
      }
      expect(focused).toBe(paused.address);
      await keyboard.press("Enter");
      await detailsOf(paused.name);
      await keyboard.press("Escape");
      await closed();
      expect(await focusedName()).toBe(paused.address);
      expect(await session?.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it("shows no remove button, with the Cluster selected in the list of the host, before or after a click (3; P19, S5)", async () => {
    const cluster = opened();
    const { namespace, name } = clusterOf("healthy");

    await selectNamespaces(cluster, [namespace]);
    await hostLists(cluster, { group: "cluster.x-k8s.io", plural: "clusters" }, namespace, [name]);

    const hostRow = cluster
      .locator(".TableRow")
      .filter({ has: cluster.locator(".TableCell.name").getByText(name, { exact: true }) });

    await hostRow.locator(".TableCell.checkbox").click();
    // The list of the host offers the removal of what its store holds selected.
    await cluster.locator(".AddRemoveButtons .remove-button").waitFor(viewTimeout);

    const page = await openPage();
    const row = await rowOf(page, name);

    expect(await cluster.locator(".AddRemoveButtons .remove-button").count()).toBe(0);
    await clickRow(row);
    await frames();
    expect(await cluster.locator(".AddRemoveButtons .remove-button").count()).toBe(0);
    expect(await session?.errors()).toEqual([]);
  });

  it(
    "shows its panel in the details of the host after their metadata, and both follow the Cluster in a namespace that no list of the host reads (3; P16, P31)",
    async () => {
      const cluster = opened();
      const healthy = clusterOf("healthy");
      const selfLink = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${healthy.namespace}/clusters/${healthy.name}`;
      const hostDetails = cluster.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId("capi-cluster-details-view");
      const resourceSection = hostDetails.locator(".CustomResourceDetails");

      // The list of the host of the Clusters with `default` alone selected, so that no list of the host reads the
      // namespace of the Cluster, and its details opened from their address.
      await selectNamespaces(cluster, ["default"]);
      await hostLists(cluster, { group: "cluster.x-k8s.io", plural: "clusters" }, "default", []);
      await navigateCluster(cluster, `?kube-details=${encodeURIComponent(selfLink)}`);
      await panel.getByTestId("capi-details-activity").first().waitFor(viewTimeout);
      await resourceSection.waitFor(viewTimeout);
      expect(await hostSections()).toEqual(["metadata", "panel", "custom resource", "events"]);

      // The annotation that pauses the Cluster reaches with no reload the panel, which reads the namespace with stores of
      // its own, and the metadata of the host, which shows it as a badge: the host watches the object of its open details
      // by its name, whatever its lists read, at v2.2.0
      // (freelens:packages/core/src/renderer/components/kube-object-details/current-kube-object-in-details.injectable.ts:45-87).
      const annotation = hostDetails.locator(`[title^="${PAUSED_ANNOTATION}"]`);

      expect(await annotation.count()).toBe(0);
      await withAnnotation("healthy", PAUSED_ANNOTATION, async () => {
        await activityRow(panel, "Paused").waitFor(viewTimeout);
        expect(await panel.getByTestId("capi-details-pause").textContent()).toBe(PAUSE_WORDS.annotation);
        // The button Resume at that line, and nothing of the extension in the toolbar of the host; no row of the paused
        // objects, which the annotation does not reach (SPEC-0019, P2, P6).
        expect(await panel.getByTestId(RESUME_TEXT).count()).toBe(1);
        for (const each of [PAUSE_ICON, RESUME_ICON, PAUSED_OBJECTS]) {
          expect(await hostDetails.getByTestId(each).count(), each).toBe(0);
        }
        await annotation.first().waitFor(viewTimeout);
      });
      expect(await session?.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the details of the host of the infrastructure cluster from its link, and the tree of the Cluster from the other references, at the node of the control plane from its own (4; P18, P32, S2; SPEC-0005, P3, P5)",
    async () => {
      const cluster = opened();
      const keyboard = cluster.page().keyboard;
      const rollingOut = clusterOf("rolling-out");
      const spec = fields(rollingOut.cluster.spec);
      const infrastructure = fields(spec?.infrastructureRef);
      const controlPlane = fields(spec?.controlPlaneRef);
      const group = String(infrastructure?.apiGroup);
      const kind = String(infrastructure?.kind);
      const infrastructureName = String(infrastructure?.name);
      const definition = await definitionOfKind(group, kind);
      const hostDetails = cluster.locator(".KubeObjectDetails");

      // Two namespaces, so that the badge of the namespace, at the end, has a filter to change.
      await selectNamespaces(cluster, [rollingOut.namespace, clusterOf("healthy").namespace]);

      const page = await openPage();
      const row = await rowOf(page, rollingOut.name);

      await nameOf(row).click();

      const drawer = await detailsOf(rollingOut.name);
      const link = drawer.getByTestId("capi-details-infrastructure-reference").locator("a");
      const openHostDetails = async () => {
        await link.click();
        await expect.poll(() => titleOf(hostDetails), viewTimeout).toBe(`${kind}: ${infrastructureName}`);
        await expect.poll(drawerOnTop, viewTimeout).toBe("host");
      };

      // The link opens the details of the host of the object of the provider, at a version of the contract label of
      // its definition, over those of the Cluster, which the address keeps.
      await openHostDetails();

      const { details, kubeDetails } = addressOf();
      const target = new RegExp(
        `^/apis/${escaped(group)}/([^/]+)/namespaces/${escaped(rollingOut.namespace)}/${escaped(definition.plural)}/${escaped(infrastructureName)}$`,
      ).exec(kubeDetails ?? "");

      expect(details).toBe(rollingOut.address);
      expect(target, kubeDetails ?? "no details of the host").not.toBeNull();
      expect(definition.versions).toContain(target?.[1]);

      // The close icon of the details of the host shows those of the Cluster again. The address then has no parameter
      // of the details of the host at v2.1.0, as the first run in CI showed; an empty one would say the same.
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await expect.poll(drawerOnTop, viewTimeout).toBe("extension");
      expect(await titleOf(drawer)).toBe(`Cluster: ${rollingOut.name}`);
      expect(addressOf().details).toBe(rollingOut.address);
      expect(addressOf().kubeDetails ?? "").toBe("");

      // One Escape closes both.
      await openHostDetails();
      await keyboard.press("Escape");
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await closed();
      expect(addressOf().details).toBeNull();

      // The control plane, the parts of the workers, the class and the names of the subjects of the lines of a message
      // that name the MachineDeployment are each one control, a button that opens the tree of the Cluster at the node
      // of its object, with its details, and never a link, which would open the details of the host, with their menu
      // (SPEC-0005, P3, P5; SPEC-0001, A7); no line of a message holds such a link; the metadata has no link, its
      // namespace being the badge of the host (P32). No Cluster of the fixtures has an owner, so the owners are left to
      // the unit test.
      await nameOf(row).click();
      await detailsOf(rollingOut.name);

      const controlPlaneReference = drawer.getByTestId("capi-details-control-plane-reference");
      const parts = drawer.getByTestId("capi-details-part-name");
      const clusterClass = drawer.getByTestId("capi-details-class");
      const lines = drawer.getByTestId("capi-details-line");
      const [deployment] = rollingOut.objects.filter((object) => object.kind === "MachineDeployment");
      // The lines whose subject is the MachineDeployment, `* MachineDeployment <name>:`, and not those of its Machines,
      // whose names start with its own.
      const named = lines.filter({ hasText: `MachineDeployment ${deployment.metadata.name}:` });
      // The texts of the buttons of each element that a locator finds, and how many links each holds.
      const controlsOf = (locator: Locator) =>
        locator.evaluateAll((elements) =>
          elements.map((element) => ({
            buttons: [...element.querySelectorAll("button")].map((button) => button.textContent ?? ""),
            links: element.querySelectorAll("a").length,
          })),
        );
      const className = String(fields(fields(spec?.topology)?.classRef)?.name);

      await parts.first().waitFor(viewTimeout);
      expect((await controlPlaneReference.textContent())?.trim()).toBe(`${controlPlane?.kind} ${controlPlane?.name}`);
      expect(await controlsOf(controlPlaneReference)).toEqual([{ buttons: [String(controlPlane?.name)], links: 0 }]);

      const partControls = await controlsOf(parts);

      expect(partControls.length).toBeGreaterThan(0);
      expect(partControls.filter((part) => part.buttons.length !== 1 || part.links !== 0)).toEqual([]);
      expect(partControls.map((part) => part.buttons[0])).toContain(deployment.metadata.name);
      expect(await controlsOf(clusterClass)).toEqual([{ buttons: [className], links: 0 }]);

      const namedControls = await controlsOf(named);

      expect(namedControls.length).toBeGreaterThan(0);
      expect(namedControls).toEqual(namedControls.map(() => ({ buttons: [deployment.metadata.name], links: 0 })));
      expect(await lines.locator("a").count()).toBe(0);
      expect(rollingOut.cluster.metadata.ownerReferences).toBeUndefined();
      expect(await drawer.getByTestId("capi-details-owners").count()).toBe(0);
      expect(await drawer.getByTestId("capi-details-section-metadata").locator("a").count()).toBe(0);
      expect((await drawer.getByTestId("capi-details-namespace").locator(".value").textContent())?.trim()).toBe(
        rollingOut.namespace,
      );

      // One click, on the control plane, opens the page of the tree of the Cluster, whose parameters name the Cluster
      // and the node of the KubeadmControlPlane, with the details of that node, in place of the page of the Clusters
      // (SPEC-0005, P2, P5). Each other button leaves the page the same way, at its own node, which the unit tests of
      // the details check.
      const node = `${String(controlPlane?.apiGroup)}/${String(controlPlane?.kind)}/${String(controlPlane?.name)}`;
      const tree = extensionPageAddress("cluster-tree");
      const treeDetails = cluster.getByTestId("capi-tree-details");
      const treeTitle = cluster.getByTestId("capi-tree-title");

      await controlPlaneReference.getByRole("button").click();
      await expect.poll(() => treeAddressOf().page, viewTimeout).toBe(tree);
      expect(treeAddressOf()).toEqual({ page: tree, cluster: rollingOut.address, details: node, kubeDetails: "" });
      await treeTitle.waitFor(viewTimeout);
      expect(await treeTitle.textContent()).toBe(`Cluster Tree: ${rollingOut.name}, ${rollingOut.namespace}`);
      await expect.poll(() => titleOf(treeDetails), viewTimeout).toBe(`${controlPlane?.kind}: ${controlPlane?.name}`);
      await treeDetails.getByTestId("capi-node-details").waitFor(viewTimeout);
      expect(await cluster.getByTestId(DETAILS).count()).toBe(0);
      expect(await hostDetails.count()).toBe(0);

      // The page of the Clusters and the details of the Cluster open again, as at the start of the step, for the rest
      // of it. The step does not go back through the history of the frame: after this navigation, `history.back()` did
      // not bring the details of the Cluster back within the wait of the session in a run in CI on Freelens 2.1.0
      // (SPEC-0005, "Notes and deviations").
      await nameOf(await rowOf(await openPage(), rollingOut.name)).click();
      await detailsOf(rollingOut.name);
      await drawer.getByTestId("capi-details-namespace").waitFor(viewTimeout);
      expect(addressOf().details).toBe(rollingOut.address);
      expect(addressOf().kubeDetails ?? "").toBe("");
      expect(await cluster.getByTestId("capi-tree-page").count()).toBe(0);

      // The namespace is the badge of the host, which selects that namespace alone in the filter (P32): plain text
      // would leave both namespaces selected.
      await drawer.getByTestId("capi-details-namespace").getByText(rollingOut.namespace, { exact: true }).click();
      await expect
        .poll(
          () =>
            cluster.evaluate(() => [
              ...(globalThis.FreelensExtensionApi.Renderer?.K8sApi.namespaceStore.contextNamespaces ?? []),
            ]),
          viewTimeout,
        )
        .toEqual([rollingOut.namespace]);

      await keyboard.press("Escape");
      await closed();
      expect(await session?.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the sections that the details give the Clusters of paused, deleting, upgrading, without-topology and remediation (5)",
    async () => {
      const cluster = opened();
      const shown = ["paused", "deleting", "upgrading", "without-topology", "remediation"];

      await selectNamespaces(
        cluster,
        shown.map((state) => clusterOf(state).namespace),
      );

      const page = await openPage();

      for (const state of shown) {
        const fixture = clusterOf(state);
        const row = await rowOf(page, fixture.name);

        await nameOf(row).click();

        const drawer = await detailsOf(fixture.name);

        await drawer.getByTestId("capi-details-activity").first().waitFor(viewTimeout);
        expect(await sectionsShown(drawer), state).toEqual(sectionsOf(fixture));
        expect(await activitiesShown(drawer), state).toEqual(EXPECTED.find((row) => row.state === state)?.activities);

        if (state === "paused") {
          // The form of the pause, and the instant it began.
          const paused = activityRow(drawer, "Paused");

          expect(await paused.getByTestId("capi-details-pause").textContent()).toBe(pauseWordsOf(fixture.cluster));
          expect(await paused.getByTestId("capi-details-since").textContent()).toMatch(/^ since (?!N\/A)\S/);

          // What a pause gives the details (SPEC-0019, P2, P6): Resume in the toolbar and at the line of the pause, no
          // Pause, and the row that counts the objects that the list reads, each of which says that it is paused.
          const all = namesOf(countedObjects(fixture.objects, fixture.name, "list"));

          expect(all).toHaveLength(8);
          await expect
            .poll(async () => pausedRowOf((await drawer.getByTestId(PAUSED_OBJECTS).textContent()) ?? ""), viewTimeout)
            .toEqual({ said: 8, all: 8, still: [], notYet: [], doNotSay: [], treeCounts: true });
          expect(await drawer.getByTestId(RESUME_ICON).count()).toBe(1);
          expect(await drawer.getByTestId(RESUME_TEXT).count()).toBe(1);
          expect(await drawer.getByTestId(PAUSE_ICON).count()).toBe(0);
        }

        if (state === "deleting") {
          // The stage of the deletion, the reason of Deleting, and no health.
          expect((await drawer.getByTestId("capi-details-health").textContent())?.trim()).toBe("N/A");
          expect(await activityRow(drawer, "Deleting").getByTestId("capi-details-stage").textContent()).toMatch(
            new RegExp(`^Stage: ${escaped(String(conditionOf(fixture.cluster, "Deleting")?.reason))}`),
          );
        }

        if (state === "upgrading") {
          // The reason of TopologyReconciled for the upgrade, next to the topology that the sections show.
          expect(await activityRow(drawer, "Upgrading").getByTestId("capi-details-stage").textContent()).toMatch(
            new RegExp(
              `^TopologyReconciled: ${escaped(String(conditionOf(fixture.cluster, "TopologyReconciled")?.reason))}`,
            ),
          );
        }
      }

      await cluster.page().keyboard.press("Escape");
      await closed();
      expect(await session?.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "stays live: a label that kubectl sets reaches the search and the details of a Cluster outside the namespaces of the page, also in a namespace that the filter adds (6; P14, P19, P31)",
    async () => {
      const cluster = opened();
      const value = `session-${Date.now()}`;
      const upgrading = clusterOf("upgrading");

      await selectNamespaces(cluster, [clusterOf("healthy").namespace, clusterOf("paused").namespace]);

      const page = await openPage();
      const search = page.locator('input[placeholder^="Search"]');

      await rowOf(page, clusterOf("healthy").name);

      // The details of the Cluster of upgrading, opened by their address: the page does not read its namespace, so the
      // details read it with stores of their own, which load it and then watch it (P31).
      const sent = recorder?.requests().length ?? 0;

      await navigateCluster(cluster, `?details=${encodeURIComponent(upgrading.address)}`);

      const drawer = await detailsOf(upgrading.name);

      await drawer.getByTestId("capi-details-activity").first().waitFor(viewTimeout);

      // The loads and the watches of the Clusters of its namespace that the frame sent since the details opened.
      const ownReads = (watch: boolean) =>
        (recorder?.requests() ?? [])
          .slice(sent)
          .filter((request) => URL.canParse(request.url))
          .map((request) => new URL(request.url))
          .filter(
            (url) =>
              url.pathname.endsWith(`/apis/cluster.x-k8s.io/v1beta2/namespaces/${upgrading.namespace}/clusters`) &&
              url.searchParams.has("watch") === watch,
          ).length;

      await expect.poll(() => ownReads(false), viewTimeout).toBeGreaterThan(0);
      await expect.poll(() => ownReads(true), viewTimeout).toBeGreaterThan(0);

      await label("healthy", "freelens-capi-session", value);
      await writeSearch(search, `freelens-capi-session=${value}`);
      await listsOnly(page, clusterOf("healthy").name);

      // A label set on the Cluster of upgrading reaches the metadata of its details.
      await label("upgrading", "freelens-capi-session", `${value}-details`);
      await drawer
        .getByTestId("capi-details-section-metadata")
        .locator(`[title="freelens-capi-session=${value}-details"]`)
        .waitFor(viewTimeout);

      await selectNamespaces(cluster, [
        clusterOf("healthy").namespace,
        clusterOf("paused").namespace,
        clusterOf("without-topology").namespace,
      ]);
      await label("without-topology", "freelens-capi-session", `${value}-later`);
      await writeSearch(search, `freelens-capi-session=${value}-later`);
      await listsOnly(page, clusterOf("without-topology").name);
      expect(await session?.errors()).toEqual([]);
    },
    240 * 1000,
  );

  // The kinds with a page of the extension, the Clusters, since SPEC-0008 the Machines, since SPEC-0010 the
  // MachinePools, since SPEC-0009 the MachineDeployments and the MachineSets, since SPEC-0011 the KubeadmControlPlanes
  // (P6), since SPEC-0012 the ClusterClasses, since SPEC-0013 the MachineHealthChecks and the
  // MachineDrainRules (P13), since SPEC-0014 the ClusterResourceSets (P1) and since SPEC-0015 the IPAddressClaims and
  // the ExtensionConfigs (P1), are left out of the tree. No kind of `cluster.x-k8s.io` and none of
  // `runtime.cluster.x-k8s.io` is left without a page, and the host shows no group whose every entry is out of its tree
  // (freelens:packages/cluster-sidebar/src/sidebar-items.injectable.ts:71-77, at v2.2.0), so that neither group is
  // there; the KubeadmControlPlaneTemplates, the ClusterResourceSetBindings and the IPAddresses, which have no page,
  // prove that the tree is drawn, and the group of each.
  it("leaves no entry for the Clusters, the Machines, the MachineDeployments, the MachineSets, the MachinePools, the KubeadmControlPlanes, the ClusterClasses, the MachineHealthChecks, the MachineDrainRules, the ClusterResourceSets, the IPAddressClaims and the ExtensionConfigs in the Custom Resources tree of the host, nor the groups cluster.x-k8s.io and runtime.cluster.x-k8s.io, whose every kind has a page (7; A7, R7.13; SPEC-0008; SPEC-0009; SPEC-0010; SPEC-0011; SPEC-0012; SPEC-0013; SPEC-0014; SPEC-0015)", async () => {
    const cluster = opened();
    const group = "sidebar-item-custom-resource-group-cluster.x-k8s.io";
    const controlPlanes = "sidebar-item-custom-resource-group-controlplane.cluster.x-k8s.io";
    const addOns = "sidebar-item-custom-resource-group-addons.cluster.x-k8s.io";
    const ipam = "sidebar-item-custom-resource-group-ipam.cluster.x-k8s.io";
    const runtime = "sidebar-item-custom-resource-group-runtime.cluster.x-k8s.io";
    const expand = (id: string) =>
      cluster.evaluate((target) => {
        const link = document.querySelector<HTMLElement>(`[data-testid="link-for-${target}"]`);

        if (!link) {
          throw new Error(`No entry ${target} in the sidebar`);
        }
        link.click();
      }, id);

    if (!(await cluster.getByTestId(controlPlanes).count())) {
      await expand("sidebar-item-custom-resources");
    }
    await cluster.getByTestId(controlPlanes).waitFor(viewTimeout);
    if (!(await cluster.getByTestId(`${controlPlanes}/kubeadmcontrolplanetemplates`).count())) {
      await expand(controlPlanes);
    }
    await cluster.getByTestId(`${controlPlanes}/kubeadmcontrolplanetemplates`).waitFor(viewTimeout);
    await cluster.getByTestId(addOns).waitFor(viewTimeout);
    if (!(await cluster.getByTestId(`${addOns}/clusterresourcesetbindings`).count())) {
      await expand(addOns);
    }
    await cluster.getByTestId(`${addOns}/clusterresourcesetbindings`).waitFor(viewTimeout);
    await cluster.getByTestId(ipam).waitFor(viewTimeout);
    if (!(await cluster.getByTestId(`${ipam}/ipaddresses`).count())) {
      await expand(ipam);
    }
    await cluster.getByTestId(`${ipam}/ipaddresses`).waitFor(viewTimeout);

    expect(await cluster.getByTestId(group).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/clusters`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/machines`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/machinedeployments`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/machinesets`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/machinepools`).count()).toBe(0);
    expect(await cluster.getByTestId(`${controlPlanes}/kubeadmcontrolplanes`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/clusterclasses`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/machinehealthchecks`).count()).toBe(0);
    expect(await cluster.getByTestId(`${group}/machinedrainrules`).count()).toBe(0);
    expect(await cluster.getByTestId(`${addOns}/clusterresourcesets`).count()).toBe(0);
    expect(await cluster.getByTestId(`${ipam}/ipaddressclaims`).count()).toBe(0);
    // The groups above are there, so the tree is read whole: this one is not, with its one kind.
    expect(await cluster.getByTestId(runtime).count()).toBe(0);
    expect(await cluster.getByTestId(`${runtime}/extensionconfigs`).count()).toBe(0);
    expect(await session?.errors()).toEqual([]);
  });

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, which the checks of Safety see (8)",
    async () => {
      const { namespace, name } = clusterOf("healthy");

      await opened().evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "Cluster" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          await api?.patch(
            { name, namespace },
            { metadata: { labels: { "freelens-capi-planted": "write" } } },
            "merge",
          );
        },
        { namespace, name },
      );
      written.push({ namespace, name, field: "labels", key: "freelens-capi-planted" });
    },
  );

  it.runIf(process.env.TEST_PLANT_TENANT_READ)(
    "plants a list of the TenantControlPlanes of kamaji-healthy from the frame of the cluster, which the check of the requests of Kamaji sees (9)",
    async () => {
      const { namespace } = clusterOf("kamaji-healthy");

      await opened().evaluate(async (namespace) => {
        const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
          (item) => item.kind === "TenantControlPlane" && item.apiVersionWithGroup === "kamaji.clastix.io/v1alpha1",
        );

        if (!api) throw new Error("The host registered no API of the TenantControlPlanes");
        await api.list({ namespace });
      }, namespace);
    },
  );

  it.runIf(process.env.TEST_PLANT_SECRET_READ)(
    "plants a list of the Secrets of the namespace of kamaji-healthy from the frame of the cluster, which the check of the Secrets sees (10)",
    async () => {
      const { namespace } = clusterOf("kamaji-healthy");

      await opened().evaluate(async (namespace) => {
        await globalThis.FreelensExtensionApi.Renderer?.K8sApi.secretsApi.list({ namespace });
      }, namespace);
    },
  );
});
