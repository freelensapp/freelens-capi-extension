/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The numbers of the overview (SPEC-0006, P4), what needs a look (P5), and the evaluation of a large management cluster
// in slices (P12), as pure functions of the results of the model, which the overview takes as every view takes them
// and to which it adds no rule of status (SPEC-0003, "How a view uses it").
//
// - The numbers: six panels, the Clusters, the control planes, the MachineDeployments, the MachinePools, the Machines
//   and the ClusterClasses, each object of the Clusters read counted once, in one of the thirteen groups of P4, from
//   healthy to failing, each with the variable of the token of its mark (SPEC-0003, P31), `transparent` for the group
//   with no health alone, and the tone of the card. The stale objects of a group other than Healthy are said after its
//   words; those of Healthy are a group of their own, out of the share that the card calls healthy. An object whose
//   result waits for an input is in no group, and its panel waits.
// - What needs a look: an object whose health is Unhealthy, Degraded or Unknown, whose health has a mark of freshness
//   other than Paused, that is paused by its own annotation, that has no health and whose Deleting is past its
//   threshold or Blocked, or that the overview cannot read; and a Cluster that does, or one of whose objects does. No
//   other activity is a reason: the overview shows them apart (P9).
// - The slices: whole Clusters in the order of the list, until a slice holds at least 200 Machines or they run out;
//   and the passes, in which a change that comes during a pass is folded into one more pass after it ends, at most one
//   waiting, and never restarts one.

import { fieldsOf, labelOf, nameOf, namespaceOf, textOf } from "./objects";

import type { Activity, KubeObjectData, ObjectStatus } from "../status/index";

// The groups of the numbers of P4, from healthy to failing, as the cards of the host order their statuses (H3): the
// words of each, the variable of the token of its mark, `transparent` for the group with no health (SPEC-0003, P31),
// and the tone of the card.
export const OVERVIEW_GROUPS = [
  { words: "Healthy", token: "var(--colorOk)", tone: "healthy" },
  { words: "Healthy, stale", token: "var(--colorVague)", tone: "neutral" },
  { words: "With no health", token: "transparent", tone: "neutral" },
  { words: "Not found", token: "var(--colorVague)", tone: "neutral" },
  { words: "Not read", token: "var(--colorVague)", tone: "neutral" },
  { words: "Unknown", token: "var(--colorVague)", tone: "neutral" },
  { words: "Degraded, in progress", token: "var(--colorInfo)", tone: "neutral" },
  { words: "Unhealthy, in progress", token: "var(--colorInfo)", tone: "neutral" },
  { words: "Degraded", token: "var(--colorWarning)", tone: "neutral" },
  { words: "With no health, past its threshold", token: "var(--colorWarning)", tone: "neutral" },
  { words: "Degraded, past its threshold", token: "var(--colorWarning)", tone: "neutral" },
  { words: "Unhealthy, past its threshold", token: "var(--colorWarning)", tone: "failing" },
  { words: "Unhealthy", token: "var(--colorError)", tone: "failing" },
] as const;

export type OverviewGroup = (typeof OVERVIEW_GROUPS)[number];
export type GroupWords = OverviewGroup["words"];

// The id of a group in the address: its words in lower case, the commas dropped and the spaces made hyphens, as
// `unhealthy-in-progress` (P4).
export function groupId(words: GroupWords): string {
  return words.toLowerCase().replaceAll(",", "").replaceAll(" ", "-");
}

export function groupNamed(words: GroupWords): OverviewGroup {
  return OVERVIEW_GROUPS.find((group) => group.words === words) as OverviewGroup;
}

// The Deleting of an object that has no health, in the tone of a warning: past its 15 minutes, or Blocked (SPEC-0003,
// D2, P31).
export function stuckDeletion(status: ObjectStatus): Activity | undefined {
  return status.activities.state === "read"
    ? status.activities.activities.find((activity) => activity.name === "Deleting" && activity.tone === "warning")
    : undefined;
}

// The group of P4 of an object that the model evaluated: its health and the tone of its mark.
export function groupOfStatus(status: ObjectStatus): GroupWords {
  const { health, tone, freshness } = status;

  switch (health.health) {
    case "none":
      return stuckDeletion(status) === undefined ? "With no health" : "With no health, past its threshold";
    case "Healthy":
      return freshness.length > 0 ? "Healthy, stale" : "Healthy";
    case "Unknown":
      return "Unknown";
    case "Degraded":
      return tone.tone === "progress"
        ? "Degraded, in progress"
        : tone.tone === "warning"
          ? "Degraded, past its threshold"
          : "Degraded";
    case "Unhealthy":
      return tone.tone === "progress"
        ? "Unhealthy, in progress"
        : tone.tone === "warning"
          ? "Unhealthy, past its threshold"
          : "Unhealthy";
  }
}

// An object of the overview, as its numbers, what needs a look and "Why" read it.
export interface OverviewObject {
  readonly kind: string;
  readonly name: string;
  readonly namespace: string;
  // The Cluster that holds it, `<namespace>/<name>`, or the Cluster itself.
  readonly cluster: string;
  readonly read: // Its result waits for an input.
    | { readonly state: "pending" }
    | { readonly state: "read"; readonly status: ObjectStatus; readonly pausedByAnnotation: boolean }
    // A reference that the overview cannot read, or whose object it does not find, with the reason in the words of
    // SPEC-0004, P18.
    | { readonly state: "not read" | "not found"; readonly reason: string };
}

// Whether an object needs a look (P5): its health is Unhealthy, Degraded or Unknown; its health has a mark of
// freshness other than Paused; it is paused by its own annotation; it has no health and its Deleting is past its
// threshold, or Blocked; or the overview cannot read it, or does not find it. The other activities are no reason: the
// overview shows them apart (P9).
export function needsLook(object: OverviewObject): boolean {
  const { read } = object;

  if (read.state === "pending") return false;
  if (read.state !== "read") return true;

  const { health, freshness } = read.status;

  if (health.health === "Unhealthy" || health.health === "Degraded" || health.health === "Unknown") return true;
  if (freshness.some((mark) => mark.cause !== "Paused")) return true;
  if (read.pausedByAnnotation) return true;
  return health.health === "none" && stuckDeletion(read.status) !== undefined;
}

// The group of an object that is counted: by its result, or Not read and Not found for a reference that the overview
// cannot read or does not find; none while its result waits.
export function groupOfObject(object: OverviewObject): GroupWords | undefined {
  switch (object.read.state) {
    case "pending":
      return undefined;
    case "not read":
      return "Not read";
    case "not found":
      return "Not found";
    case "read":
      return groupOfStatus(object.read.status);
  }
}

// The kinds of the panels, in the order of P4.
export const PANEL_KINDS = [
  "Cluster",
  "ControlPlane",
  "MachineDeployment",
  "MachinePool",
  "Machine",
  "ClusterClass",
] as const;

export type PanelKind = (typeof PANEL_KINDS)[number];

// A group of a panel that holds objects: its words, with its stale objects after them for a group other than Healthy,
// as `Unhealthy (1 stale)`, its id, its color, its tone and its count.
export interface PanelGroup {
  readonly words: GroupWords;
  readonly label: string;
  readonly id: string;
  readonly token: OverviewGroup["token"];
  readonly tone: OverviewGroup["tone"];
  readonly count: number;
  readonly stale: number;
}

export type Panel =
  // Its kind still loading in this mount, or an object that it counts waiting for an input: the panel shows the spinner
  // in the place of its numbers.
  | { readonly kind: PanelKind; readonly state: "pending" }
  // Its kind not served: the words that the cluster serves no such kind.
  | { readonly kind: PanelKind; readonly state: "not-served" }
  // Its kind refused or failed in every namespace of its load: "Not counted", with the reason and the permission in
  // the words of the notice of the kind (SPEC-0004, P25), never a zero.
  | { readonly kind: PanelKind; readonly state: "not-counted"; readonly reason: string; readonly permission: string }
  // Its groups that hold objects, in the order of P4, with its total and its healthy share, Healthy alone; read in part
  // where its kind was read in some namespaces and not in others, which its title says.
  | {
      readonly kind: PanelKind;
      readonly state: "counted";
      readonly groups: readonly PanelGroup[];
      readonly total: number;
      readonly healthy: number;
      readonly inPart: boolean;
    };

// How the kind of a panel was read in this mount, as the state of the reads of the page tells it (P4, "A panel that
// cannot count"; SPEC-0004, P25).
export type PanelRead =
  | { readonly state: "loading" }
  | { readonly state: "not-served" }
  | { readonly state: "not-counted"; readonly reason: string; readonly permission: string }
  | { readonly state: "in-part" }
  | { readonly state: "read" };

const READ: PanelRead = { state: "read" };

function isStale(object: OverviewObject): boolean {
  return object.read.state === "read" && object.read.status.freshness.length > 0;
}

// The panel of a kind from the objects that it counts, each once, and how its kind was read.
export function panelOf(kind: PanelKind, objects: readonly OverviewObject[], read: PanelRead = READ): Panel {
  if (read.state === "loading") return { kind, state: "pending" };
  if (read.state === "not-served") return { kind, state: "not-served" };
  if (read.state === "not-counted")
    return { kind, state: "not-counted", reason: read.reason, permission: read.permission };
  if (objects.some((object) => object.read.state === "pending")) return { kind, state: "pending" };

  const byGroup = new Map<GroupWords, OverviewObject[]>();

  for (const object of objects) {
    const words = groupOfObject(object);

    if (words === undefined) continue;

    // Each object pushed into the list of its group, so that a panel is built in one pass that grows with its objects
    // and never with their square (P12).
    const held = byGroup.get(words);

    if (held === undefined) byGroup.set(words, [object]);
    else held.push(object);
  }

  const groups = OVERVIEW_GROUPS.flatMap((group): PanelGroup[] => {
    const held = byGroup.get(group.words) ?? [];
    const stale = group.words === "Healthy" || group.words === "Healthy, stale" ? 0 : held.filter(isStale).length;

    return held.length === 0
      ? []
      : [
          {
            words: group.words,
            label: stale === 0 ? group.words : `${group.words} (${stale} stale)`,
            id: groupId(group.words),
            token: group.token,
            tone: group.tone,
            count: held.length,
            stale,
          },
        ];
  });

  return {
    kind,
    state: "counted",
    groups,
    total: groups.reduce((sum, group) => sum + group.count, 0),
    healthy: groups.find((group) => group.words === "Healthy")?.count ?? 0,
    inPart: read.state === "in-part",
  };
}

// The objects that the panels count

const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";

// The id of a Cluster, `<namespace>/<name>`.
export function clusterIdOf(cluster: KubeObjectData): string {
  return `${namespaceOf(cluster) ?? ""}/${nameOf(cluster) ?? ""}`;
}

// The objects of the Clusters read among those of a kind that the project labels with the name of their Cluster, the
// MachineDeployments, the MachinePools and the Machines (R3.1): an object labelled with a Cluster that the overview did
// not read counts nowhere.
export function ofClustersRead<T extends KubeObjectData>(objects: readonly T[], clusters: ReadonlySet<string>): T[] {
  return objects.filter((object) => {
    const cluster = labelOf(object, CLUSTER_NAME_LABEL);

    return cluster !== undefined && clusters.has(`${namespaceOf(object) ?? ""}/${cluster}`);
  });
}

// The control plane that the reference of each Cluster read names, in the namespace of the Cluster: none for a Cluster
// with no reference, whose control plane Machines count with the Machines (P4).
export interface ControlPlaneReference {
  readonly cluster: string;
  readonly apiGroup: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
}

export function controlPlaneReferencesOf(clusters: readonly KubeObjectData[]): ControlPlaneReference[] {
  return clusters.flatMap((cluster): ControlPlaneReference[] => {
    const reference = fieldsOf(fieldsOf(cluster.spec)?.controlPlaneRef);
    const apiGroup = textOf(reference?.apiGroup);
    const kind = textOf(reference?.kind);
    const name = textOf(reference?.name);

    return apiGroup === undefined || kind === undefined || name === undefined
      ? []
      : [{ cluster: clusterIdOf(cluster), apiGroup, kind, namespace: namespaceOf(cluster) ?? "", name }];
  });
}

// The ClusterClasses that the class reference of a Cluster read names, by `<namespace>/<name>`, each once however many
// Clusters name it, in the order of the Clusters (R3.12); the namespace of the Cluster where the reference names none.
export function classReferencesOf(clusters: readonly KubeObjectData[]): string[] {
  const named = new Set<string>();

  for (const cluster of clusters) {
    const reference = fieldsOf(fieldsOf(fieldsOf(cluster.spec)?.topology)?.classRef);
    const name = textOf(reference?.name);

    if (name !== undefined) named.add(`${textOf(reference?.namespace) ?? namespaceOf(cluster) ?? ""}/${name}`);
  }
  return [...named];
}

// An object that a reference of a Cluster read names, as the panels count it: the object, where its namespace was
// read and holds it; Not found, where its namespace was read and does not; Not read, where the list does not read its
// namespace, as a ClusterClass in a namespace that the filter leaves out (P4; SPEC-0004, P18).
// A kind whose definition the overview could not read, refused or failed, has every object that a reference names Not
// read, with the reason in the words of SPEC-0004, P18, which the caller gives.
export type ReferencedObject =
  | { readonly id: string; readonly state: "read"; readonly object: KubeObjectData }
  | { readonly id: string; readonly state: "not read"; readonly reason?: string }
  | { readonly id: string; readonly state: "not found" };

export function referencedObjects(
  ids: readonly string[],
  objects: readonly KubeObjectData[],
  namespaceRead: (namespace: string) => boolean,
  definitionUnread?: string,
): ReferencedObject[] {
  const byId = new Map(objects.map((object) => [clusterIdOf(object), object]));

  return ids.map((id): ReferencedObject => {
    const object = byId.get(id);
    const namespace = id.slice(0, id.indexOf("/"));

    if (definitionUnread !== undefined) return { id, state: "not read", reason: definitionUnread };
    if (!namespaceRead(namespace)) return { id, state: "not read" };
    return object === undefined ? { id, state: "not found" } : { id, state: "read", object };
  });
}

// The words of a panel with no object, by the namespaces that the filter selects, as the host says them on its
// workloads overview (H4): every namespace, one, or several.
export function emptyWordsOf(selected: { readonly count: number; readonly every: boolean }): string {
  if (selected.every) return "None in any namespace";
  return selected.count === 1 ? "None in this namespace" : "None in these namespaces";
}

// What needs a look

// The Clusters that need a look, by `<namespace>/<name>`, in the order of their objects: those that do, or one of
// whose objects does; pending while an object waits for an input, whose Cluster may need a look once it comes.
export function clustersThatNeedALook(objects: readonly OverviewObject[]): {
  readonly pending: boolean;
  readonly clusters: readonly string[];
} {
  return {
    pending: objects.some((object) => object.read.state === "pending"),
    clusters: [...new Set(objects.filter(needsLook).map((object) => object.cluster))],
  };
}

// The slices and the passes of P12

// The size of a slice that P12 proposes: whole Clusters until it holds at least this number of Machines.
export const SLICE_MACHINES = 200;

// The slices of a pass: the Clusters in the order of the list, each slice whole Clusters until it holds at least
// `machines` Machines or the Clusters run out.
export function slicesOf(
  clusters: readonly { readonly id: string; readonly machines: number }[],
  machines = SLICE_MACHINES,
): string[][] {
  const slices: string[][] = [];
  let slice: string[] = [];
  let held = 0;

  for (const cluster of clusters) {
    slice.push(cluster.id);
    held += cluster.machines;
    if (held >= machines) {
      slices.push(slice);
      slice = [];
      held = 0;
    }
  }
  if (slice.length > 0) slices.push(slice);
  return slices;
}

// The state of the passes: whether one runs, whether one more waits for the changes that came during it, and how many
// have ended, the last complete one giving the values that the parts show.
export interface Passes {
  readonly running: boolean;
  readonly waiting: boolean;
  readonly ended: number;
}

export const NO_PASSES: Passes = { running: false, waiting: false, ended: 0 };

// A change of the results: a pass starts when none runs; during a pass, one more waits, at most one however many
// changes come, and the pass that runs goes on.
export function passesChanged(passes: Passes): Passes {
  return passes.running ? { ...passes, waiting: true } : { ...passes, running: true };
}

// A pass ended: the one that waits starts, taking every change that came before it began.
export function passEnded(passes: Passes): Passes {
  return { running: passes.waiting, waiting: false, ended: passes.ended + 1 };
}

// The evaluation in slices, run through the function that queues a task, which the page gives, as it queues one once
// the browser has drawn a frame (P12): a pass takes its slices as it begins, evaluates the Machines of the Clusters of
// each slice in one task, and queues the next slice; a change during a pass is folded into one more pass after it ends,
// at most one waiting, and never restarts the pass that runs.
export interface SlicedEvaluation {
  // A change of the results: a pass starts when none runs, else one more waits; nothing while stopped.
  changed(): void;
  // Stops the evaluation: the slice queued is cancelled, and no pass runs until it starts again, as when the page that
  // holds it unmounts.
  stop(): void;
  // Starts again an evaluation that was stopped, with a pass that takes every change, as when the page mounts again.
  start(): void;
  readonly passes: Passes;
}

export function slicedEvaluation(options: {
  // The slices of a pass, taken as it begins, so that it takes every change that came before.
  readonly slices: () => readonly (readonly string[])[];
  // Evaluates the model on the Machines of a Cluster.
  readonly evaluate: (cluster: string) => void;
  // Queues a task.
  readonly queue: (task: () => void) => void;
  // A pass has ended, the values of the parts to be shown.
  readonly passEnded?: (ended: number) => void;
}): SlicedEvaluation {
  let passes = NO_PASSES;
  let stopped = false;
  // The tasks of a pass queued before a stop do nothing: each knows the generation that queued it.
  let generation = 0;

  const pass = (): void => {
    const own = generation;
    const slices = options.slices();
    const slice = (index: number): void => {
      if (index < slices.length) {
        options.queue(() => {
          if (own !== generation) return;
          for (const cluster of slices[index]) options.evaluate(cluster);
          slice(index + 1);
        });
        return;
      }
      passes = passEnded(passes);

      // Whether one more pass starts is decided before the callback, so that a change that comes from it starts the
      // next pass alone, or waits for the one that starts here, and never starts a second pass at once.
      const next = passes.running;

      options.passEnded?.(passes.ended);
      if (next) pass();
    };

    slice(0);
  };

  return {
    changed() {
      if (stopped) return;

      const running = passes.running;

      passes = passesChanged(passes);
      if (!running) pass();
    },
    stop() {
      stopped = true;
      generation++;
      passes = { ...passes, running: false, waiting: false };
    },
    start() {
      if (!stopped) return;
      stopped = false;
      this.changed();
    },
    get passes() {
      return passes;
    },
  };
}
