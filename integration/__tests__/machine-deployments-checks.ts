/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the MachineDeployments and of the MachineSets decides from what it reads in the frame of a cluster
// (SPEC-0009, "Tests", "In Freelens, on the definitions and the fixtures"), as pure functions, which their unit test checks
// with no app: the rows of the two lists against `machine-deployment-expectations.ts` and against what the model and the
// cells give on the objects read back, their default orders, the details, the Machines of an owner, and the objects of the
// namespace of the session. Each check returns what differs, empty when nothing does. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { indexContext, machineDeploymentRowOf, machineSetRowOf, StatusMemo } from "../../src/common/views/context";
import { rowCells as deploymentCells } from "../../src/common/views/machine-deployment-cells";
import { machineDeploymentDetailsOf } from "../../src/common/views/machine-deployment-details";
import { rowCells as setCells } from "../../src/common/views/machine-set-cells";
import { machineSetDetailsOf } from "../../src/common/views/machine-set-details";
import {
  MACHINE_DEPLOYMENT_DETAIL_WORDS,
  MACHINE_DEPLOYMENT_WORDS,
  MACHINE_SET_DETAIL_WORDS,
} from "../../src/common/views/words";
import { READ_NO_DEPLOYMENT } from "../../test/provider-sources";
import { STAND_ALONE } from "./machine-deployment-expectations";
import { activityProblems, readsOf } from "./machines-checks";
import { TREE_CLUSTERS } from "./tree-expectations";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { HealthCell } from "../../src/common/views/cluster-cells";
import type { MachineCounts } from "../../src/common/views/machine-counts";
import type { ReplicaReplicas } from "../../src/common/views/replica-details";
import type { VersionRows } from "../../src/common/views/replica-sections";
import type {
  ExpectedReplicaDetails,
  ExpectedRolloutReason,
  ExpectedRolloutSet,
  MachineDeploymentExpectation,
  MachineSetExpectation,
} from "./machine-deployment-expectations";
import type {
  ReadMachineDeploymentRow,
  ReadMachineSetRow,
  ReadReplicaRow,
  ReadReplicaStatus,
} from "./machine-deployments-page";

/** The kinds that the two pages read for their rows, by kind and by the resource that kubectl lists. */
export const REPLICA_ROW_KINDS: Readonly<Record<string, string>> = {
  Cluster: "clusters.v1beta2.cluster.x-k8s.io",
  MachineDeployment: "machinedeployments.v1beta2.cluster.x-k8s.io",
  MachineSet: "machinesets.v1beta2.cluster.x-k8s.io",
  Machine: "machines.v1beta2.cluster.x-k8s.io",
  MachineHealthCheck: "machinehealthchecks.v1beta2.cluster.x-k8s.io",
};

/** The name of an object of a row, from the name of the Cluster of its state and the end that the row writes. */
export function nameOfRow([state, end]: readonly [state: string, end: string, ...rest: unknown[]]): string {
  const cluster = TREE_CLUSTERS[state];

  if (cluster === undefined) throw new Error(`No Cluster of the state ${state}`);
  return `${cluster}-${end}`;
}

// The tones that the word of a health allows: that of an Unhealthy or of a Degraded one follows what makes it so, within
// a threshold, past it or an issue (SPEC-0003, P31); the N/A of a deleting object is no mark, and has none.
const HEALTH_TONES: Readonly<Record<string, readonly string[]>> = {
  Healthy: ["ok"],
  Degraded: ["info", "warning", "error"],
  Unhealthy: ["info", "warning", "error"],
  Unknown: ["vague"],
  "N/A": [""],
};

// What the rows of the two lists have alike, as an expectation writes it.
interface ExpectedAlike {
  readonly state: string;
  readonly name: string;
  readonly replicas: string;
  readonly version: string;
  readonly health: string;
  readonly activities: string;
  readonly status: string;
}

// What differs in the cells that the two kinds have alike, and `own`, those of one kind alone, each with the words read
// and those expected.
function rowProblems(
  read: ReadReplicaRow,
  expected: ExpectedAlike,
  own: readonly (readonly [what: string, shown: string, wanted: string])[],
): string[] {
  const { name, state } = expected;
  const cluster = TREE_CLUSTERS[state] ?? "";
  const [condition, stale] = expected.health.split(" ");
  const tones = HEALTH_TONES[read.health] ?? [];

  return [
    ...(
      [
        ["the name", read.name, name],
        ["the Cluster", read.cluster, cluster],
        ["the Replicas", read.replicas, expected.replicas],
        ["the Version", read.version, expected.version],
        ["the Condition", read.health, condition],
        ["the Status", read.status, expected.status],
        ...own,
      ] as const
    ).flatMap(([what, shown, wanted]) =>
      shown === wanted ? [] : [`${name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`],
    ),
    ...(read.clusterIsLink ? [] : [`${name}: the Cluster is text, expected a link`]),
    ...(read.stale === (stale === "stale")
      ? []
      : [
          `${name}: the Condition is ${read.stale ? "marked" : "not marked"} stale, expected ${stale === "stale" ? "the mark" : "no mark"}`,
        ]),
    ...(tones.includes(read.tone)
      ? []
      : [
          `${name}: the Condition ${read.health} is in the tone ${JSON.stringify(read.tone)}, expected one of ${tones.join(", ")}`,
        ]),
    // No object of the two kinds is Blocked in the fixtures: each activity of the tables is Progressing.
    ...activityProblems(name, read.activities, expected.activities.split(", ")),
  ];
}

/** What differs between a row of the MachineDeployments and its expectation, each tone one that its word allows. */
export function deploymentRowProblems(
  read: ReadMachineDeploymentRow,
  expected: MachineDeploymentExpectation,
): string[] {
  const [state, , replicas, upToDate, version, , health, activities, status] = expected;

  return rowProblems(read, { state, name: nameOfRow(expected), replicas, version, health, activities, status }, [
    ["the Up to date", read.upToDate, upToDate],
  ]);
}

/** What differs between a row of the MachineSets and its expectation, each tone one that its word allows. */
export function setRowProblems(read: ReadMachineSetRow, expected: MachineSetExpectation): string[] {
  const [state, , machineDeployment, revision, replicas, version, health, activities, status] = expected;
  const name = nameOfRow(expected);
  const controlled = machineDeployment !== STAND_ALONE;

  return [
    ...rowProblems(read, { state, name, replicas, version, health, activities, status }, [
      [
        "the MachineDeployment",
        read.machineDeployment,
        controlled ? nameOfRow([state, machineDeployment]) : STAND_ALONE,
      ],
      ["the Revision", read.revision, revision],
    ]),
    ...(read.machineDeploymentIsLink === controlled
      ? []
      : [
          `${name}: the MachineDeployment is ${read.machineDeploymentIsLink ? "a link" : "text"}, expected ${controlled ? "a link" : "text"}`,
        ]),
  ];
}

/**
 * What differs between a row and what the model and the cells give its object at one of the times around the moment at
 * which the session read the row, since a word that a threshold moves may move between them: none when it agrees with
 * one, else the differences from the first.
 */
export function modelProblems<Read extends { readonly name: string }, Expected>(
  read: Read,
  atTimes: readonly Expected[],
  problemsOf: (read: Read, expected: Expected) => string[],
): string[] {
  const each = atTimes.map((expected) => problemsOf(read, expected));

  return each.some((problems) => problems.length === 0) ? [] : (each[0] ?? [`${read.name}: no row of the model`]);
}

const NONE = { key: undefined, items: [] };

// The context of the two pages over objects, every kind of `REPLICA_ROW_KINDS` read in their namespaces and followed,
// and no Deployment of a provider not available.
function indexOf(objects: readonly KubeObject[], now: number) {
  const read = (kind: string) => ({
    key: kind,
    items: objects.filter((object) => object.kind === kind) as never[],
  });

  return indexContext({
    reads: readsOf(Object.keys(REPLICA_ROW_KINDS), objects, now),
    clusters: read("Cluster"),
    machines: read("Machine"),
    machineSets: read("MachineSet"),
    machineDeployments: read("MachineDeployment"),
    machinePools: NONE,
    healthChecks: read("MachineHealthCheck"),
    clusterClasses: NONE,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
}

// The state of an object and the end of its name, as the rows write them, from the Cluster that its spec names.
function rowNameOf(object: { readonly spec?: unknown; readonly metadata?: { readonly name?: string } }) {
  const cluster = (object.spec as { readonly clusterName?: string } | undefined)?.clusterName ?? "";
  const state = Object.keys(TREE_CLUSTERS).find((each) => TREE_CLUSTERS[each] === cluster);
  const name = object.metadata?.name ?? "";

  if (state === undefined || !name.startsWith(`${cluster}-`)) {
    throw new Error(`${name} is of the Cluster ${cluster || "of no name"}, which no state of the fixtures has`);
  }
  return { state, cluster, end: name.slice(cluster.length + 1) };
}

function healthWords({ mark, stale }: HealthCell): string {
  return `${mark?.word ?? "N/A"}${stale.length === 0 ? "" : " stale"}`;
}

function refuseHeldBack(pending: boolean, kind: string, name: string | undefined): void {
  if (pending) throw new Error(`The context holds back an input of the ${kind} ${name ?? ""}`);
}

/**
 * The rows that the model and the cells give the MachineDeployments of objects at an instant. As `modelRows` of
 * `machines-checks.ts`, it proves that the page shows what the cells give the objects of the cluster, never that the
 * cells are right.
 */
export function modelDeploymentRows(objects: readonly KubeObject[], now: number): MachineDeploymentExpectation[] {
  const index = indexOf(objects, now);
  const memo = new StatusMemo();

  return index.objects.machineDeployments.items.map((deployment) => {
    const { replicas, upToDate, version, health, activity, status, pending } = deploymentCells(
      machineDeploymentRowOf(index, deployment, now, memo),
    );
    const { state, end } = rowNameOf(deployment);

    refuseHeldBack(pending || replicas.setBy.pending, "MachineDeployment", deployment.metadata.name);
    return [
      ...[state, end, replicas.text, upToDate.text, version.text],
      replicas.setBy.text,
      ...[healthWords(health), activity.marks.map((mark) => mark.word).join(", "), status.text],
    ] as unknown as MachineDeploymentExpectation;
  });
}

/**
 * Why Machines are not up to date, as the model gives it each MachineDeployment of objects at an instant, in the parts of
 * the tooltip of the cell Up to date, as `EXPECTED_ROLLOUT_REASONS` writes three of them by hand: its unit case compares
 * the two.
 */
export function modelRolloutReasons(objects: readonly KubeObject[], now: number): ExpectedRolloutReason[] {
  const index = indexOf(objects, now);
  const memo = new StatusMemo();

  return index.objects.machineDeployments.items.map((deployment) => {
    const { upToDate, pending } = deploymentCells(machineDeploymentRowOf(index, deployment, now, memo));
    const { state, end } = rowNameOf(deployment);
    const [part, another] = upToDate.tooltip;

    refuseHeldBack(pending, "MachineDeployment", deployment.metadata.name);
    // A second part is the message of the current MachineSet, which no set of the fixtures gives beside a rollout.
    if (another !== undefined) throw new Error(`The cell Up to date of ${deployment.metadata.name} gives two reasons`);
    return { state, name: end, activity: part?.head, lines: part?.lines.map(({ text }) => text) ?? [] };
  });
}

/**
 * What differs between a reason read in the tooltip of the cell Up to date and in the Status of the details, and its
 * expectation. The text of a tooltip or of a message is read whole, its lines one after the other with nothing between
 * them, so the white space takes no part; the notes of the details, where no activity says it, may hold others beside it.
 */
export function rolloutReasonProblems(
  read: { readonly tooltip: string; readonly details: string },
  expected: ExpectedRolloutReason,
): string[] {
  const name = nameOfRow([expected.state, expected.name]);
  const bare = (text: string) => text.replace(/\s+/g, "");
  const lines = expected.lines.join(" ");
  const inDetails =
    expected.activity === undefined ? bare(read.details).includes(bare(lines)) : bare(read.details) === bare(lines);
  const tooltip = `${expected.activity ?? ""} ${lines}`.trim();

  return (
    [
      ["the tooltip of its Up to date", read.tooltip, tooltip, bare(read.tooltip) === bare(tooltip)],
      ["the Status of its details", read.details, lines, inDetails],
    ] as const
  ).flatMap(([what, shown, wanted, agrees]) =>
    agrees ? [] : [`${name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`],
  );
}

/** The rows that the model and the cells give the MachineSets of objects at an instant. */
export function modelSetRows(objects: readonly KubeObject[], now: number): MachineSetExpectation[] {
  const index = indexOf(objects, now);
  const memo = new StatusMemo();

  return index.objects.machineSets.items.map((set) => {
    const { machineDeployment, revision, replicas, version, health, activity, status, pending } = setCells(
      machineSetRowOf(index, set, now, memo),
    );
    const { state, cluster, end } = rowNameOf(set);
    const owner = machineDeployment.text;

    refuseHeldBack(pending, "MachineSet", set.metadata.name);
    return [
      state,
      end,
      owner.startsWith(`${cluster}-`) ? owner.slice(cluster.length + 1) : owner,
      revision.text,
      replicas.text,
      version.text,
      healthWords(health),
      activity.marks.map((mark) => mark.word).join(", "),
      status.text,
    ];
  });
}

// The controller of an object among its owner references, when it is of Cluster API and of a kind.
function controllerOf({ metadata }: KubeObject, kind: string): string | undefined {
  return metadata.ownerReferences?.find(
    (owner) =>
      (owner as { readonly controller?: boolean }).controller === true &&
      owner.kind === kind &&
      ((owner as { readonly apiVersion?: string }).apiVersion ?? "").startsWith("cluster.x-k8s.io/"),
  )?.name;
}

function clusterNameOf({ spec }: KubeObject): string {
  return String((spec as { readonly clusterName?: string } | undefined)?.clusterName ?? "");
}

// The order of two texts by their code units, as the lists compare them.
function order<Value extends string | number>(one: Value, other: Value): number {
  return one === other ? 0 : one < other ? -1 : 1;
}

function addressOf({ metadata }: KubeObject): string {
  return `${metadata.namespace ?? ""}/${metadata.name}`;
}

/** The default order of the list of the MachineDeployments, the Cluster then the name, each `<namespace>/<name>` (P6). */
export function deploymentsOrder(objects: readonly KubeObject[]): string[] {
  return objects
    .filter(({ kind }) => kind === "MachineDeployment")
    .sort(
      (one, other) => order(clusterNameOf(one), clusterNameOf(other)) || order(one.metadata.name, other.metadata.name),
    )
    .map(addressOf);
}

/**
 * The default order of the list of the MachineSets (P4, P6): the Cluster; the MachineDeployment, the stand-alone ones
 * last; the revision, the highest first by its number, with or without a sign, one that has none last; the name.
 */
export function setsOrder(objects: readonly KubeObject[]): string[] {
  const revisionOf = ({ metadata }: KubeObject): number => {
    const written =
      (metadata as { readonly annotations?: Readonly<Record<string, string>> }).annotations?.[
        "machinedeployment.clusters.x-k8s.io/revision"
      ] ?? "";

    return /^[+-]?\d+$/.test(written) ? Number(written) : Number.NEGATIVE_INFINITY;
  };

  return objects
    .filter(({ kind }) => kind === "MachineSet")
    .map((set) => ({
      set,
      cluster: clusterNameOf(set),
      owner: controllerOf(set, "MachineDeployment"),
      revision: revisionOf(set),
    }))
    .sort(
      (one, other) =>
        order(one.cluster, other.cluster) ||
        order(Number(one.owner === undefined), Number(other.owner === undefined)) ||
        order(one.owner ?? "", other.owner ?? "") ||
        order(other.revision, one.revision) ||
        order(one.set.metadata.name, other.set.metadata.name),
    )
    .map(({ set }) => addressOf(set));
}

/** The words of the details of a MachineDeployment that the session reads, each by the test id of its element or row. */
export const MACHINE_DEPLOYMENT_TEXTS: readonly string[] = [
  "place-cluster",
  "place-topology",
  "counter-desired-value",
  "counter-current-value",
  "counter-ready-value",
  "counter-available-value",
  "counter-up-to-date-value",
  "set-by",
  "autoscaler-bounds",
  "version-wanted",
  "version-reported",
  "strategy-type",
  "strategy-words",
  "rollouts",
  "revision",
  "current-held",
  "no-current",
  "machine-counts",
  "remediation",
].map((end) => `capi-machine-deployment-${end}`);

/** The words of the details of a MachineSet that the session reads, as `MACHINE_DEPLOYMENT_TEXTS`. */
export const MACHINE_SET_TEXTS: readonly string[] = [
  "place-cluster",
  "place-machine-deployment",
  "place-topology",
  "place-revision",
  "counter-desired-value",
  "counter-current-value",
  "counter-ready-value",
  "counter-available-value",
  "counter-up-to-date-value",
  "set-by",
  "autoscaler-bounds",
  "version-wanted",
  "version-reported",
  "machine-counts",
  "no-machines",
  "template-change",
  "template-written-by",
  "remediation",
].map((end) => `capi-machine-set-${end}`);

// The words that the two kinds have alike in their details, by the end of their test ids, undefined for a row that the
// details leave out.
function textsAlike(
  { counters, setBy }: ReplicaReplicas,
  { wanted, reported }: VersionRows,
  machines: MachineCounts,
): Record<string, string | undefined> {
  return {
    ...Object.fromEntries(
      counters.map(({ label, text }) => [`counter-${label.toLowerCase().replaceAll(" ", "-")}-value`, text]),
    ),
    "set-by": setBy.text,
    "autoscaler-bounds": setBy.bounds?.text,
    "version-wanted": wanted.text,
    "version-reported": reported.length === 0 ? "N/A" : reported.map(({ text }) => text).join(" "),
    "machine-counts": machines.state === "counted" ? machines.counts : undefined,
  };
}

function textsOf(testIds: string, texts: Readonly<Record<string, string | undefined>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(texts).flatMap(([end, text]) => (text === undefined ? [] : [[`${testIds}-${end}`, text]])),
  );
}

function together(...words: readonly (string | undefined)[]): string {
  return words.filter((each) => each !== undefined).join(" ");
}

/**
 * The words of the details that the model and the sections give each MachineDeployment of objects at an instant, as
 * `EXPECTED_MACHINE_DEPLOYMENT_DETAILS` writes them by hand: its unit case compares the two, so that a session that does
 * not find them in the details finds a fault of the details.
 */
export function modelDeploymentDetails(objects: readonly KubeObject[], now: number): ExpectedReplicaDetails[] {
  const index = indexOf(objects, now);
  const memo = new StatusMemo();

  return index.objects.machineDeployments.items.map((deployment) => {
    const { place, replicas, versions, rollout, machines, remediation } = machineDeploymentDetailsOf({
      index,
      row: machineDeploymentRowOf(index, deployment, now, memo),
      now,
      memo,
      kinds: undefined,
    });
    const { strategy, sets, paused, revision } = rollout;
    const { state, end } = rowNameOf(deployment);
    const words = [
      strategy.words,
      strategy.noMachinePast === undefined
        ? undefined
        : MACHINE_DEPLOYMENT_DETAIL_WORDS.noMachinePast(strategy.noMachinePast),
    ].filter((each) => each !== undefined);

    return {
      state,
      name: end,
      texts: textsOf("capi-machine-deployment", {
        "place-cluster": place.cluster.name,
        "place-topology": place.topology.text,
        ...textsAlike(replicas, versions, machines),
        "strategy-type": strategy.type ?? "N/A",
        "strategy-words": words.length === 0 ? undefined : words.join(", "),
        rollouts: paused
          ? together(MACHINE_DEPLOYMENT_WORDS.rolloutPaused, MACHINE_DEPLOYMENT_DETAIL_WORDS.stillScales)
          : undefined,
        revision,
        "current-held":
          sets.state === "rows" && sets.held.length > 0
            ? together(...sets.held.map(({ bullet, text }) => (bullet ? `* ${text}` : text)))
            : undefined,
        "no-current":
          sets.state === "rows" && !sets.hasCurrent ? MACHINE_DEPLOYMENT_DETAIL_WORDS.noCurrentMachineSet : undefined,
        remediation: together(remediation.bound, remediation.who),
      }),
      sets:
        sets.state !== "rows"
          ? []
          : sets.rows.map((set) => ({
              revision: set.revision.text,
              name: set.name,
              replicas: set.replicas.text,
              version: set.version ?? "N/A",
              activities:
                set.result.status.activities.state === "read"
                  ? set.result.status.activities.activities.map(({ name }) => name).join(", ") || "Idle"
                  : "Unknown",
              condition: set.result.status.health.health === "none" ? "N/A" : set.result.status.health.health,
              machines:
                set.machines.state === "counted"
                  ? (set.machines.counts ?? "")
                  : MACHINE_DEPLOYMENT_DETAIL_WORDS.noMachines,
            })),
    };
  });
}

/** The words of the details that the model and the sections give each MachineSet of objects at an instant. */
export function modelSetDetails(objects: readonly KubeObject[], now: number): ExpectedReplicaDetails[] {
  const index = indexOf(objects, now);
  const memo = new StatusMemo();

  return index.objects.machineSets.items.map((set) => {
    const { place, replicas, versions, machines, template, remediation } = machineSetDetailsOf({
      index,
      row: machineSetRowOf(index, set, now, memo),
      now,
      memo,
      kinds: undefined,
    });
    const { state, end } = rowNameOf(set);
    const { writtenBy } = template;

    return {
      state,
      name: end,
      texts: textsOf("capi-machine-set", {
        "place-cluster": place.cluster.name,
        "place-machine-deployment": place.machineDeployment.cell.text,
        "place-topology": place.topology.text,
        "place-revision": place.revision.text,
        ...textsAlike(replicas, versions, machines),
        "no-machines": machines.state === "none" ? MACHINE_DEPLOYMENT_DETAIL_WORDS.noMachines : undefined,
        "template-change": writtenBy === undefined ? MACHINE_SET_DETAIL_WORDS.templateChange : undefined,
        "template-written-by":
          writtenBy === undefined
            ? undefined
            : together(
                MACHINE_SET_DETAIL_WORDS.templateWrittenBy,
                writtenBy.name,
                MACHINE_SET_DETAIL_WORDS.writesTemplate,
              ),
        remediation:
          remediation.state === "known" && remediation.bound !== undefined
            ? together(remediation.bound, remediation.who)
            : undefined,
      }),
    };
  });
}

/** What differs between the details that a session read, the texts by their test ids and the rows of the Rollout, and their expectation. */
export function replicaDetailsProblems(
  read: { readonly texts: Readonly<Record<string, string>>; readonly sets?: readonly ExpectedRolloutSet[] },
  expected: ExpectedReplicaDetails,
): string[] {
  const name = nameOfRow([expected.state, expected.name]);
  const texts = [...new Set([...Object.keys(expected.texts), ...Object.keys(read.texts)])].flatMap((testId) => {
    const [shown, wanted] = [read.texts[testId], expected.texts[testId]];

    if (shown === wanted) return [];
    if (shown === undefined) return [`${name}: no ${testId}, expected ${JSON.stringify(wanted)}`];
    return [
      `${name}: ${testId} reads ${JSON.stringify(shown)}, expected ${wanted === undefined ? "none" : JSON.stringify(wanted)}`,
    ];
  });

  if (expected.sets === undefined) return texts;

  const [shown, wanted] = [read.sets ?? [], expected.sets];

  return [
    ...texts,
    ...(shown.length === wanted.length
      ? []
      : [`${name}: ${shown.length} rows of the MachineSets, expected ${wanted.length}`]),
    ...wanted.flatMap((set, index) =>
      shown[index] === undefined
        ? []
        : (Object.keys(set) as (keyof ExpectedRolloutSet)[]).flatMap((cell) =>
            shown[index][cell] === set[cell]
              ? []
              : [
                  `${name}: the ${cell} of the row ${index + 1} of the MachineSets reads ${JSON.stringify(shown[index][cell])}, expected ${JSON.stringify(set[cell])}`,
                ],
          ),
    ),
  ];
}

/** What differs between the Status of the details of an object and the row that its list shows for it ("The details", 2). */
export function replicaStatusProblems(
  read: ReadReplicaStatus,
  row: { readonly name: string; readonly health: string; readonly activities: string },
): string[] {
  const health = `${read.health}${read.stale ? " stale" : ""}`;
  const activities = read.activities.join(", ");

  return [
    ...(health === row.health ? [] : [`${row.name}: its details read the health ${health}, its row ${row.health}`]),
    ...(activities === row.activities
      ? []
      : [`${row.name}: its details read the activities ${activities}, its row ${row.activities}`]),
  ];
}

/** The names of the Machines of an owner of either kind, by the owner references that control them, never by a label (P10), sorted. */
export function machinesOfOwner(
  objects: readonly KubeObject[],
  kind: "MachineDeployment" | "MachineSet",
  name: string,
): string[] {
  const sets =
    kind === "MachineSet"
      ? [name]
      : objects
          .filter((object) => object.kind === "MachineSet" && controllerOf(object, "MachineDeployment") === name)
          .map(({ metadata }) => metadata.name);

  return objects
    .filter((object) => object.kind === "Machine" && sets.includes(controllerOf(object, "MachineSet") ?? ""))
    .map(({ metadata }) => metadata.name)
    .sort();
}

/**
 * The namespace of the MachineDeployment that the session makes, labels, reads and deletes through the scripts (P13):
 * none of a state of the fixtures, whose objects carry the finalizers of their controllers, which nothing removes there.
 */
export const OWN_DEPLOYMENT_NAMESPACE = "freelens-capi-own-deployment";

/**
 * A MachineDeployment of a set with its Cluster, its MachineSets and their Machines, in the namespace of the session,
 * with no finalizer, so that a delete of the scripts ends at once. Each keeps the owner references to those that are
 * among them, by which the views find the MachineSets and the Machines: the garbage collector takes them away after the
 * MachineDeployment, unless the delete orphans them.
 */
export function ownDeploymentObjects(set: readonly KubeObject[], name: string): KubeObject[] {
  const deployment = set.find((object) => object.kind === "MachineDeployment" && object.metadata.name === name);

  if (deployment === undefined) throw new Error(`The set holds no MachineDeployment ${name}`);

  const clusterName = clusterNameOf(deployment);
  const cluster = set.find((object) => object.kind === "Cluster" && object.metadata.name === clusterName);

  if (cluster === undefined) throw new Error(`The set holds no Cluster ${clusterName || "of no name"}`);

  const machines = machinesOfOwner(set, "MachineDeployment", name);
  const chosen = [
    cluster,
    deployment,
    ...set.filter((object) => object.kind === "MachineSet" && controllerOf(object, "MachineDeployment") === name),
    ...set.filter((object) => object.kind === "Machine" && machines.includes(object.metadata.name)),
  ];

  return chosen.map((object) => {
    const { finalizers: _finalizers, ownerReferences, ...metadata } = object.metadata;
    const owners = ownerReferences?.filter((owner) =>
      chosen.some((each) => each.kind === owner.kind && each.metadata.name === owner.name),
    );

    return {
      ...object,
      metadata: {
        ...metadata,
        namespace: OWN_DEPLOYMENT_NAMESPACE,
        ...(owners === undefined || owners.length === 0 ? {} : { ownerReferences: owners }),
      },
    };
  });
}
