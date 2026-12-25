/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The overview of a management cluster (SPEC-0006): one page, "Management Cluster", the first child of the root entry
// of the sidebar (P1), whose address holds the Cluster whose details are open over it, `details`, and what its list
// shows, `show` (P2). Under its header, which holds the namespace filter of the host once for every part (P14; H4, H9),
// it shows, each part inside an error boundary of its own keyed by the address of the page (P15):
//
// - the numbers of six kinds, by health, as the cards or the charts of the host by the choice of the user (P4; H2, H3,
//   H5), each card, or the title of each ring, a door to the Clusters that hold an object of its kind that needs a look;
// - "Why", the objects that need a look grouped by kind, group and what their health rests on (P8), and beside it "What
//   is changing", the activities of the Clusters (P9);
// - the providers, from the definitions, the inventory of `clusterctl`, the objects of the operator and the
//   Deployments that carry the label of a provider, as the read of the providers holds them (P10);
// - the buttons of the filter of the list (P7), and the list of the Clusters, the list layout of the host, which is
//   also the read of the page (P3, P6), with the details of a Cluster over the page (P11).
//
// It reads in two reads (P3): the list, through the subscription of the list layout of the host, with the kinds of the
// page of the Clusters from the one function of `page-stores.ts`, and the read of the providers, which it holds while
// it is mounted with the inventory of `clusterctl` (P20). The results of the model are kept under the keys of
// SPEC-0003 (`StatusMemo`); the Clusters, their control planes, MachineDeployments, MachinePools and classes are
// evaluated once for each change of what they read, and the Machines, with the objects whose results rest on theirs,
// in slices of whole Clusters, one task each, queued once the browser has drawn a frame, the parts that need them
// showing the values of the last complete pass, and the spinner of the host until the first pass ends (P12). The model
// is evaluated again at the earliest time that a result names (P13). The view authors no color: the statuses of a card
// take the variables of the tokens of their groups, and the arcs of a ring the values that the active theme gives
// them, read in the render of an observer (P16).

import { Common, Renderer } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import { observer } from "mobx-react";
import React, { useEffect, useRef, useState } from "react";
import { rowCells } from "../../common/views/cluster-cells";
import { clusterObjectsOf } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { versionOf } from "../../common/views/objects";
import { parseOverviewAddress, showValueOf } from "../../common/views/overview-address";
import { NONE_TOOLTIP, objectsOfCluster, overviewClusterOf, whereCell } from "../../common/views/overview-cells";
import { changeRows, changesNextAt } from "../../common/views/overview-changes";
import {
  clusterIdOf,
  emptyWordsOf,
  needsLook,
  PANEL_KINDS,
  panelOf,
  slicedEvaluation,
  slicesOf,
} from "../../common/views/overview-counts";
import { filterButtons, filteredClusters } from "../../common/views/overview-filter";
import {
  clustersWords,
  contractWords,
  controllerWhy,
  kindsWords,
  namespaceWords,
  providerRows,
  providersNoneWords,
  providersNotices,
  providersPartEnded,
  typeWords,
  versionWords,
} from "../../common/views/overview-providers";
import { reasonsOf, shownReasons } from "../../common/views/overview-reasons";
import { providersVersion } from "../../common/views/providers";
import { failureOf, isListReady, listNotices, listOutcome, namespaceRead, TIME } from "../../common/views/read-state";
import { addressOf, treeParams } from "../../common/views/tree-address";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Instant, MarkView } from "../components/marks";
import { NoticeView } from "../components/notice";
import { ClusterDetailsDrawer } from "../details/cluster-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { storeKey, storesKey } from "../reads/page-reads";
import { clustersKind, pageKinds, storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import {
  ActivityView,
  availability,
  availabilityWords,
  contextObjectsOf,
  HealthView,
  ListModel,
  noticeKindsOf,
  PageSource,
  PENDING_RANK,
  replaceCount,
  StatusView,
} from "./clusters-page-v1beta2";
import styles from "./overview-page.module.scss";
import { MACHINES_PAGE, TREE_PAGE } from "./page-ids";
import { poolDoors } from "./view-doors";

import type { ComponentProps } from "react";

import type { ClusterObject, KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { RowCells } from "../../common/views/cluster-cells";
import type { ClusterRow, ContextIndex, StatusMemo } from "../../common/views/context";
import type { Show, ShowKind } from "../../common/views/overview-address";
import type { OverviewCluster, WhereCell } from "../../common/views/overview-cells";
import type { ChangeRow } from "../../common/views/overview-changes";
import type { OverviewObject, Panel, PanelKind, PanelRead } from "../../common/views/overview-counts";
import type { FilterButton, FilterCluster } from "../../common/views/overview-filter";
import type { ProviderDefinitions, ProviderRow, ProvidersNotice } from "../../common/views/overview-providers";
import type { ReasonGroup, Reasons } from "../../common/views/overview-reasons";
import type { ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { PageStore, ReadKind } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: {
    ErrorBoundary,
    KubeObjectAge,
    KubeObjectListLayout,
    LocaleDate,
    NamespaceSelectBadge,
    NamespaceSelectFilter,
    PieChart,
    Spinner,
    StatusCard,
    Table,
    TableCell,
    TableHead,
    TableRow,
    WithTooltip,
  },
} = Renderer;

// The title of the page and of its sidebar entry (P1).
export const OVERVIEW_TITLE = "Management Cluster";

// The id of the list, under which the host keeps its sort, a qualified literal (P6; SPEC-0004, P5).
export const OVERVIEW_TABLE_ID = "clusterApiOverviewTable";

// The id of the namespace filter of the header of the page (P14).
export const OVERVIEW_FILTER_ID = "capi-overview-namespace-filter";

// The nouns of the panels (P4).
export const PANEL_NOUNS: Readonly<Record<PanelKind, string>> = {
  Cluster: "Clusters",
  ControlPlane: "Control planes",
  MachineDeployment: "MachineDeployments",
  MachinePool: "MachinePools",
  Machine: "Machines",
  ClusterClass: "ClusterClasses",
};

// The tokens of the groups of P4, by the variable that a card takes, for the value that the active theme gives a ring
// (P16; H6).
function tokenName(token: string): string | undefined {
  const match = /^var\(--(\w+)\)$/.exec(token);

  return match?.[1];
}

// Queues a task once the browser has drawn a frame, the slices of the evaluation of the Machines (P12).
export function queueAfterFrame(task: () => void): void {
  if (typeof requestAnimationFrame === "function") requestAnimationFrame(() => setTimeout(task, 0));
  else setTimeout(task, 0);
}

function head(title: string) {
  return (
    <WithTooltip expandable={false} data-testid="capi-overview-head">
      {title}
    </WithTooltip>
  );
}

// The columns of the list (P6).
export const OVERVIEW_COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Where"), id: "where", sortBy: "where", className: styles.where },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// The evaluation of the Machines in slices (P12): the values of the last complete pass, by Cluster, and the number of
// the passes that have ended, observable, so that the parts that show them render again at the end of a pass alone.
class MachinesEvaluation {
  readonly #shown = observable.box<ReadonlyMap<string, OverviewCluster>>(new Map(), { deep: false });
  readonly #ended = observable.box(0);
  #building = new Map<string, OverviewCluster>();
  #latest: { index: ContextIndex; clusters: readonly ClusterObject[]; now: number; ready: boolean } | undefined;
  // Whether the pass that runs took its slices once the first loads of the list had ended: the first such pass to end
  // is the first pass of P12, before which a pass over no Cluster read counts for nothing.
  #passReady = false;
  readonly #evaluation;

  constructor(memo: StatusMemo, queue: (task: () => void) => void) {
    this.#evaluation = slicedEvaluation({
      slices: () => {
        const latest = this.#latest;

        this.#building = new Map();
        this.#passReady = latest?.ready ?? false;
        if (latest === undefined) return [];
        return slicesOf(
          latest.clusters.map((cluster) => ({
            id: clusterIdOf(cluster),
            machines: latest.index.machinesByCluster.get(clusterIdOf(cluster))?.length ?? 0,
          })),
        );
      },
      evaluate: (id) => {
        const latest = this.#latest;
        const cluster = latest?.clusters.find((each) => clusterIdOf(each) === id);

        if (latest === undefined || cluster === undefined) return;
        this.#building.set(id, overviewClusterOf(clusterObjectsOf(latest.index, cluster, latest.now, memo)));
      },
      queue,
      passEnded: () => {
        const built = this.#building;

        memo.sweep();
        if (!this.#passReady) return;
        runInAction(() => {
          this.#shown.set(built);
          this.#ended.set(this.#ended.get() + 1);
        });
      },
    });
  }

  // A change of what the results read: the next pass takes it, a pass that runs going on (P12).
  changed(index: ContextIndex, clusters: readonly ClusterObject[], now: number, ready: boolean): void {
    this.#latest = { index, clusters, now, ready };
    this.#evaluation.changed();
  }

  // Stops the evaluation as the page unmounts, its queued slice cancelled, and starts it again as it mounts.
  stop(): void {
    this.#evaluation.stop();
  }

  start(): void {
    this.#evaluation.start();
  }

  get shown(): ReadonlyMap<string, OverviewCluster> {
    return this.#shown.get();
  }

  get ended(): number {
    return this.#ended.get();
  }
}

// A Cluster of the list as the parts read it before the slices: its objects but its Machines, its row and its cells.
interface EarlyCluster {
  readonly cluster: OverviewCluster;
  readonly row: ClusterRow;
  readonly cells: RowCells;
}

// What the page keeps for its mount, beside the reads of the list: the evaluation of the Machines, the time of the
// evaluation, and what the parts compute, each once for each change of what it reads (P12, P13).
class OverviewModel extends ListModel {
  readonly machines: MachinesEvaluation;
  #time: { index: ContextIndex; clusters: string; tick: number; now: number } | undefined;
  #early: { index: ContextIndex; clusters: string; now: number; result: readonly EarlyCluster[] } | undefined;
  #picture: { key: string; picture: Picture; providers: readonly ProviderRow[] } | undefined;
  #filter:
    | {
        picture: Picture;
        show: string;
        filtered: ReturnType<typeof filteredClusters>;
        buttons: readonly FilterButton[];
      }
    | undefined;
  readonly #ids = new WeakMap<ContextIndex, number>();
  #nextId = 0;

  // The rows that the list shows, those that its filter keeps, which the header of the list counts (P6).
  readonly #rows: { count: number };

  constructor(clusterStore: PageStore, queue: (task: () => void) => void) {
    const rows = { count: 0 };

    super(clusterStore, () => rows.count);
    this.#rows = rows;
    this.machines = new MachinesEvaluation(this.memo, queue);
  }

  shows(count: number): void {
    this.#rows.count = count;
  }

  // The identity and the version of every Cluster of the list, as one text: the indexes of the context hold the objects
  // of the Clusters alone, so a change of a Cluster itself changes this text and not them.
  clustersVersion(): string {
    return this.items.map(versionOf).join(" ");
  }

  // The time of the evaluation: a new one when what the results read changes, the Clusters among it, or at the earliest
  // time that a result names, and the same at a render that changes none of them (P13).
  timeOf(index: ContextIndex, clusters: string, tick: number): number {
    const time = this.#time;

    if (time === undefined || time.index !== index || time.clusters !== clusters || time.tick !== tick) {
      this.#time = { index, clusters, tick, now: Date.now() };
    }
    return (this.#time as { now: number }).now;
  }

  idOf(index: ContextIndex): number {
    let id = this.#ids.get(index);

    if (id === undefined) {
      id = this.#nextId++;
      this.#ids.set(index, id);
    }
    return id;
  }

  // The Clusters, their control planes, MachineDeployments, MachinePools, infrastructure clusters and classes, once for
  // each change of what they read or of the time of the evaluation, and never at a render that changes none (P12).
  early(index: ContextIndex, clusters: string, now: number): readonly EarlyCluster[] {
    const early = this.#early;

    if (early === undefined || early.index !== index || early.clusters !== clusters || early.now !== now) {
      this.#early = {
        index,
        clusters,
        now,
        result: this.items.map((cluster) => {
          const objects = clusterObjectsOf(index, cluster, now, this.memo, { machines: false });

          return { cluster: overviewClusterOf(objects), row: objects.row, cells: rowCells(objects.row) };
        }),
      };
    }
    return (this.#early as { result: readonly EarlyCluster[] }).result;
  }

  // The rows that the filter keeps and its buttons, computed again only when what the parts show or the value of `show`
  // changes, and never at a render that changes neither (P7, P12).
  filterOf(
    picture: Picture,
    show: Show,
  ): { readonly filtered: ReturnType<typeof filteredClusters>; readonly buttons: readonly FilterButton[] } {
    const value = JSON.stringify(show);

    if (this.#filter === undefined || this.#filter.picture !== picture || this.#filter.show !== value) {
      this.#filter = {
        picture,
        show: value,
        filtered: filteredClusters(show, picture.filter, picture.firstPassEnded),
        buttons: filterButtons(show, picture.filter, picture.firstPassEnded, picture.reasons),
      };
    }
    return this.#filter;
  }

  // What the parts show, computed again only when its key changes.
  picture(
    key: string,
    compute: () => { readonly picture: Picture; readonly providers: readonly ProviderRow[] },
  ): { readonly picture: Picture; readonly providers: readonly ProviderRow[] } {
    if (this.#picture === undefined || this.#picture.key !== key) this.#picture = { key, ...compute() };
    return this.#picture;
  }
}

// How the kind of a panel was read in this mount (P4, "A panel that cannot count"), from the state of the reads of the
// list.
function panelReadOf(reads: ReadsState, kind: ReadKind | undefined): PanelRead {
  if (kind === undefined || kind.store === undefined) return { state: "not-served" };

  const key = storeKey(kind.store);
  const outcome = listOutcome(reads, key);

  if (outcome.state === "loading") return { state: "loading" };

  // The page holds a kind back in every namespace of a load that failed, since the store names no namespace in a
  // failure (SPEC-0004, P25): what the panel counts is what the namespaces that are not held back gave.
  const namespaces = reads.filter?.namespaces ?? [];
  const held = namespaces.filter((namespace) => namespaceRead(reads, key, namespace).state === "held");
  // The answers of a load that failed, or, for a kind that its last load read, those of the refresh that failed after
  // it, which its notice gives too.
  const failures = outcome.state === "read" ? (reads.kinds[key]?.refreshHold?.failures ?? []) : outcome.failures;

  if (namespaces.length > 0 && held.length === namespaces.length) {
    return {
      state: "not-counted",
      reason: failures[0]?.message ?? "",
      permission:
        failures.length > 0 && failures.every((failure) => failure.refused)
          ? `list and watch on ${kind.resource} of ${kind.group}`
          : "",
    };
  }
  return held.length > 0 || outcome.state === "partial" ? { state: "in-part" } : { state: "read" };
}

// The panels of the numbers, from the Clusters read, their objects, and how each kind was read (P4).
function panelsOf(
  reads: ReadsState,
  kinds: ReturnType<typeof pageKinds>,
  clusterStore: PageStore,
  early: readonly OverviewCluster[],
  shown: ReadonlyMap<string, OverviewCluster> | undefined,
): Panel[] {
  const clusterRead = panelReadOf(reads, { ...clustersKind(clusterStore), store: clusterStore } as ReadKind);
  const classes = new Map<string, OverviewObject>();

  for (const cluster of early) {
    for (const object of cluster.roles.clusterClass) classes.set(`${object.namespace}/${object.name}`, object);
  }

  // A kind of control plane with no store, its definition being read, refused or failed, naming no version that the
  // extension knows, not served, or resolved before the host registered its API, counts as P4 says for that kind alone:
  // its control planes wait, or are Not read or Not found with their reasons (SPEC-0004, P18), and the reads of the
  // kinds with a store alone give the state of the panel, which keeps their counts. "Not served" stays for the kinds of
  // cluster.x-k8s.io, whose group and version its words name.
  const controlPlaneRead = [...kinds.controlPlanes.values()]
    .filter((kind) => kind.store !== undefined)
    .map((kind) => panelReadOf(reads, kind))
    .find((read) => read.state !== "read") ?? { state: "read" };

  return PANEL_KINDS.map((kind) => {
    switch (kind) {
      case "Cluster":
        return panelOf(
          kind,
          early.map((cluster) => cluster.cluster),
          clusterRead,
        );
      case "ControlPlane":
        return panelOf(
          kind,
          early.flatMap((cluster) => cluster.roles.controlPlane),
          clusterRead.state === "read" ? controlPlaneRead : clusterRead,
        );
      case "MachineDeployment":
        return panelOf(
          kind,
          early.flatMap((cluster) => cluster.roles.machineDeployments),
          panelReadOf(reads, kinds.context.machineDeployments),
        );
      case "MachinePool":
        return panelOf(
          kind,
          early.flatMap((cluster) => cluster.roles.machinePools),
          panelReadOf(reads, kinds.context.machinePools),
        );
      case "Machine":
        return shown === undefined
          ? { kind, state: "pending" }
          : panelOf(
              kind,
              [...shown.values()].flatMap((cluster) => cluster.roles.machines),
              panelReadOf(reads, kinds.context.machines),
            );
      case "ClusterClass":
        return panelOf(kind, [...classes.values()], panelReadOf(reads, kinds.context.clusterClasses));
    }
  });
}

// What the parts of the page compute from the results of the model, once for each change of them (P12).
interface Picture {
  readonly panels: readonly Panel[];
  // Undefined until the first pass of the evaluation of the Machines has ended.
  readonly reasons: Reasons | undefined;
  readonly where: ReadonlyMap<string, WhereCell>;
  readonly filter: readonly FilterCluster[];
  readonly changes: ReturnType<typeof changeRows>;
  readonly next: number | undefined;
  readonly firstPassEnded: boolean;
}

// The kinds of the numbers of which a Cluster holds an object that needs a look, `Cluster` when it needs one itself.
function holdsOf(cluster: OverviewCluster): ShowKind[] {
  const holds: ShowKind[] = [];

  if (needsLook(cluster.cluster)) holds.push("Cluster");
  if (cluster.roles.controlPlane.some(needsLook)) holds.push("ControlPlane");
  if (cluster.roles.machineDeployments.some(needsLook)) holds.push("MachineDeployment");
  if (cluster.roles.machinePools.some(needsLook)) holds.push("MachinePool");
  if (cluster.roles.machines.some(needsLook)) holds.push("Machine");
  if (cluster.roles.clusterClass.some(needsLook)) holds.push("ClusterClass");
  return holds;
}

function pictureOf(
  reads: ReadsState,
  kinds: ReturnType<typeof pageKinds>,
  clusterStore: PageStore,
  clusters: readonly EarlyCluster[],
  evaluation: MachinesEvaluation,
  providers: readonly ProviderRow[],
  now: number,
): Picture {
  const early = clusters.map(({ cluster }) => cluster);
  const rows = new Map(clusters.map(({ cluster, row }) => [cluster.id, row]));
  const firstPassEnded = evaluation.ended > 0;
  // The values of the last complete pass, of the Clusters that the list still reads alone: a Cluster that the filter
  // left since is counted nowhere, while the pass that follows the change runs (P3; H19).
  const read = new Set(early.map((cluster) => cluster.id));
  const shown = firstPassEnded ? new Map([...evaluation.shown].filter(([id]) => read.has(id))) : undefined;
  const panels = panelsOf(reads, kinds, clusterStore, early, shown);
  const everything = shown === undefined ? [] : [...shown.values()].flatMap(objectsOfCluster);
  const reasons = shown === undefined ? undefined : reasonsOf(everything.filter(needsLook));
  const groupsOf = new Map<string, string[]>();

  for (const group of reasons?.groups ?? []) {
    for (const cluster of group.clusters) {
      const held = groupsOf.get(cluster);

      if (held === undefined) groupsOf.set(cluster, [group.id]);
      else held.push(group.id);
    }
  }

  const servedBy = new Map<string, string[]>();

  for (const row of providers) {
    for (const cluster of row.clusters) {
      const held = servedBy.get(cluster);

      if (held === undefined) servedBy.set(cluster, [row.label]);
      else held.push(row.label);
    }
  }

  const where = new Map<string, WhereCell>();
  const filter = early.map((cluster): FilterCluster => {
    const row = rows.get(cluster.id);
    const full = shown?.get(cluster.id);
    const objects = full === undefined ? undefined : objectsOfCluster(full);
    const pending = objects === undefined || objects.some((object) => object.read.state === "pending");

    if (full !== undefined) where.set(cluster.id, whereCell(full));
    return {
      id: cluster.id,
      status: row === undefined || row.pending ? undefined : row.status,
      needsLook: pending ? undefined : objects.some(needsLook),
      holds: pending || full === undefined ? undefined : holdsOf(full),
      reasons: pending ? undefined : (groupsOf.get(cluster.id) ?? []),
      providers: servedBy.get(cluster.id) ?? [],
    };
  });
  const evaluated = [...rows.values()].filter((row) => !row.pending);

  return {
    panels,
    reasons,
    where,
    filter,
    changes: changeRows(evaluated.map((row) => ({ cluster: row.cluster, status: row.status }))),
    next: nextChangeOf(
      changesNextAt(evaluated.map((row) => ({ cluster: row.cluster, status: row.status }))),
      [...early.flatMap(objectsOfCluster), ...everything],
      now,
    ),
    firstPassEnded,
  };
}

// The earliest time after the evaluation at which a result of the Clusters or of their objects changes with the
// passing of time alone, at which the overview evaluates the model again (P13): the threshold of a Machine as well
// as that of its Cluster.
export function nextChangeOf(
  clusters: number | undefined,
  objects: readonly OverviewObject[],
  now: number,
): number | undefined {
  let next = clusters !== undefined && clusters > now ? clusters : undefined;

  for (const object of objects) {
    const instant = object.read.state === "read" ? object.read.status.changesAt : undefined;

    if (instant !== undefined && instant > now && (next === undefined || instant < next)) next = instant;
  }
  return next;
}

// The definitions as the part of the providers reads them (P10, P15).
function definitionsOf(): ProviderDefinitions {
  const store = Renderer.K8sApi.crdStore;

  return store.failedLoading
    ? { state: "not-listed" }
    : { state: "read", items: store.items as unknown as KubeObjectData[] };
}

// What the part of the providers reads of the definitions, as one text: whether they could be listed, and the name and
// the version of each.
function definitionsKey(definitions: ProviderDefinitions): string {
  return definitions.state === "not-listed"
    ? "not-listed"
    : definitions.items
        .map((definition) => {
          const metadata = definition.metadata as { readonly name?: unknown; readonly resourceVersion?: unknown };

          return `${String(metadata?.name ?? "")}@${String(metadata?.resourceVersion ?? "")}`;
        })
        .join(",");
}

// The parts

// A part of the page, inside an error boundary of its own, the one of the host, keyed by the address of the page, so
// that an error in it leaves the other parts drawn (P15). The boundary draws its children in the commit after the
// render of the page, so an effect of the page finds no element that the same render adds to a part.
function Part({
  resetKey,
  children,
}: {
  resetKey: string;
  children: ComponentProps<typeof ErrorBoundary>["children"];
}) {
  return <ErrorBoundary resetKey={resetKey}>{children}</ErrorBoundary>;
}

// The buttons of the filter of the list, and the focus on the one that a door pressed, once it is drawn (P7, P14): from
// an effect of this view, inside the boundary of its part, since a door may add the button that it presses, which an
// effect of the page would look for one commit before the boundary draws it.
function FilterView({
  buttons,
  show,
  focus,
  setFocus,
}: {
  buttons: readonly FilterButton[];
  show: (value: Show) => void;
  // The value of the button that takes the focus, undefined once it has it.
  focus: string | undefined;
  setFocus: (value: string | undefined) => void;
}) {
  const group = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (focus === undefined) return;
    group.current?.querySelector<HTMLElement>(`[data-capi-filter="${CSS.escape(focus)}"]`)?.focus();
    setFocus(undefined);
  }, [focus, setFocus]);

  return (
    <div className={styles.filter} role="group" aria-label="Which Clusters the list shows" ref={group}>
      {buttons.map((button) => (
        <button
          key={showValueOf(button.show) || "look"}
          type="button"
          className={styles.filterButton}
          aria-pressed={button.pressed}
          data-capi-filter={showValueOf(button.show)}
          data-testid="capi-overview-filter"
          onClick={() => (button.pressed ? show({ show: "look" }) : show(button.show))}
        >
          {button.words}{" "}
          {button.count === undefined ? <Spinner data-testid="capi-overview-filter-spinner" /> : button.count}
        </button>
      ))}
    </div>
  );
}

// A panel of the numbers: the card of the host, or its ring under a title that is a button (P4).
const PanelView = observer(
  ({ panel, empty, open }: { panel: Panel; empty: string; open: (kind: ShowKind) => void }) => {
    const noun = PANEL_NOUNS[panel.kind];
    const testId = `capi-overview-panel-${panel.kind}`;
    const title = panel.state === "counted" && panel.inPart ? `${noun}, read in part` : noun;

    if (panel.state === "pending") {
      return (
        <section className={styles.panel} data-testid={testId} aria-label={noun}>
          <h6 className={styles.panelTitle}>{noun}</h6>
          <Spinner data-testid={`${testId}-spinner`} />
        </section>
      );
    }
    if (panel.state === "not-served" || panel.state === "not-counted") {
      return (
        <section className={styles.panel} data-testid={testId} aria-label={noun}>
          <h6 className={styles.panelTitle}>{noun}</h6>
          <div className={styles.panelState} data-testid={`${testId}-state`}>
            {panel.state === "not-served"
              ? "This cluster serves no such kind at cluster.x-k8s.io/v1beta2."
              : `Not counted: ${panel.reason}${panel.permission === "" ? "" : ` Reading them takes ${panel.permission}.`}`}
          </div>
        </section>
      );
    }

    if (Common.App.Preferences.getOverviewStyle() === "cards") {
      return (
        <StatusCard
          title={title}
          total={panel.total}
          statuses={panel.groups.map((group) => ({
            label: group.label,
            count: group.count,
            color: group.token,
            tone: group.tone,
          }))}
          emptyText={empty}
          onClick={() => open(panel.kind)}
          className={styles.card}
          data-testid={testId}
        />
      );
    }

    // The ring takes the values that the active theme gives the tokens of its groups, read in this render, so that a
    // change of the theme draws it again (P16; H6); `transparent` for the group with no health.
    const colors = Renderer.Theme.activeTheme.get().colors as Readonly<Record<string, string>>;
    const valueOf = (token: string) => {
      const name = tokenName(token);

      return name === undefined ? token : (colors[name] ?? token);
    };
    const data =
      panel.total === 0
        ? {
            labels: [],
            datasets: [
              { id: panel.kind, data: [1], backgroundColor: [colors.pieChartDefaultColor ?? ""], label: noun },
            ],
          }
        : {
            labels: panel.groups.map((group) => `${group.label}: ${group.count}`),
            datasets: [
              {
                id: panel.kind,
                label: noun,
                data: panel.groups.map((group) => group.count),
                backgroundColor: panel.groups.map((group) => valueOf(group.token)),
              },
            ],
          };

    return (
      <section className={styles.panel} data-testid={testId} aria-label={noun}>
        <button type="button" className={styles.door} onClick={() => open(panel.kind)} data-testid={`${testId}-title`}>
          {`${title} (${panel.total})`}
        </button>
        <PieChart data={data} data-testid={`${testId}-chart`} />
        {panel.total === 0 ? <div className={styles.panelState}>{empty}</div> : null}
      </section>
    );
  },
);

// "Why": the groups worst first, eight, then a button that shows them all (P8).
function ReasonsView({
  reasons,
  show,
  all,
  showAll,
}: {
  reasons: Reasons | undefined;
  show: (value: Show) => void;
  all: boolean;
  showAll: () => void;
}) {
  if (reasons === undefined || reasons.pending) {
    return (
      <section className={styles.part} data-testid="capi-overview-why" aria-label="Why">
        <h6 className={styles.partTitle}>Why</h6>
        <Spinner data-testid="capi-overview-why-spinner" />
      </section>
    );
  }

  const { shown, more } = shownReasons(reasons, all);
  const open = (group: ReasonGroup) => {
    const [kind, groupId, ...restsOn] = group.id.split(";").map(decodeURIComponent);

    show({ show: "reason", reason: { kind: kind ?? "", group: groupId ?? "", restsOn } });
  };

  return (
    <section className={styles.part} data-testid="capi-overview-why" aria-label="Why">
      <h6 className={styles.partTitle}>{`Why (${reasons.groups.length})`}</h6>
      {reasons.groups.length === 0 ? (
        <div className={styles.partState} data-testid="capi-overview-why-none">
          Nothing in the Clusters of the namespaces selected needs a look.
        </div>
      ) : (
        <Table className={styles.table} tableId="capi-overview-why">
          <TableHead>
            <TableCell className={styles.kind}>Kind</TableCell>
            <TableCell className={styles.health}>Health</TableCell>
            <TableCell className={styles.restsOn}>Rests on</TableCell>
            <TableCell className={styles.number}>Objects</TableCell>
            <TableCell className={styles.number}>Clusters</TableCell>
          </TableHead>
          {shown.map((group) => (
            <TableRow key={group.id} onClick={() => open(group)} data-testid="capi-overview-why-row">
              <TableCell className={styles.kind}>{group.kind}</TableCell>
              <TableCell className={styles.health}>
                <MarkView mark={{ word: group.group.words, tone: toneOfToken(group.group.token) }} />
              </TableCell>
              <TableCell className={styles.restsOn}>
                <WithTooltip
                  expandable={false}
                  tooltip={
                    <div className={styles.tooltip}>
                      {[
                        ...group.tooltip.objects.map(
                          (object) => `${object.name}${object.headline === undefined ? "" : `: ${object.headline}`}`,
                        ),
                        ...(group.tooltip.more > 0 ? [`and ${group.tooltip.more} more`] : []),
                      ].join("\n")}
                    </div>
                  }
                >
                  {group.restsOn}
                </WithTooltip>
              </TableCell>
              <TableCell className={styles.number}>{String(group.objects)}</TableCell>
              <TableCell className={styles.number}>
                <button
                  type="button"
                  className={styles.door}
                  data-testid="capi-overview-why-clusters"
                  onClick={(event) => {
                    event.stopPropagation();
                    open(group);
                  }}
                >
                  {String(group.clusters.length)}
                </button>
              </TableCell>
            </TableRow>
          ))}
        </Table>
      )}
      {more > 0 ? (
        <button type="button" className={styles.door} onClick={showAll} data-testid="capi-overview-why-all">
          {`Show every group (${more} more)`}
        </button>
      ) : null}
    </section>
  );
}

// The tone of a mark from the variable of the token of a group of P4: the tones of SPEC-0003, P31.
function toneOfToken(token: string): "ok" | "info" | "warning" | "error" | "vague" | "terminated" {
  switch (tokenName(token)) {
    case "colorOk":
      return "ok";
    case "colorInfo":
      return "info";
    case "colorWarning":
      return "warning";
    case "colorError":
      return "error";
    default:
      return "vague";
  }
}

const ACTIVITY_TONES = { progress: "info", warning: "warning", vague: "vague", terminated: "terminated" } as const;

// The tooltip of an activity: its threshold, as a duration of the host, or that it has none (P9).
function thresholdWords(row: ChangeRow): string {
  return row.threshold.state === "threshold"
    ? `A warning after ${Common.Util.formatDuration(row.threshold.seconds * 1000)}`
    : row.threshold.words;
}

// "What is changing": one row for each activity of each Cluster other than Idle and Unknown, eight, then the button
// that shows every Cluster that is changing in the list (P9).
function ChangesView({
  changes,
  pending,
  openCluster,
  openPart,
  show,
}: {
  changes: ReturnType<typeof changeRows>;
  // The first load of the Clusters has not ended, or a Cluster waits for an input: the spinner, never a zero (P15).
  pending: boolean;
  openCluster: (namespace: string, name: string, opener: HTMLElement) => void;
  openPart: (row: ChangeRow) => void;
  show: (value: Show) => void;
}) {
  if (pending) {
    return (
      <section className={styles.part} data-testid="capi-overview-changes" aria-label="What is changing">
        <h6 className={styles.partTitle}>What is changing</h6>
        <Spinner data-testid="capi-overview-changes-spinner" />
      </section>
    );
  }
  return (
    <section className={styles.part} data-testid="capi-overview-changes" aria-label="What is changing">
      <h6 className={styles.partTitle}>{`What is changing (${changes.rows.length + changes.more})`}</h6>
      {changes.rows.length === 0 ? (
        <div className={styles.partState} data-testid="capi-overview-changes-none">
          Nothing is changing in the Clusters of the namespaces selected.
        </div>
      ) : (
        <Table className={styles.table} tableId="capi-overview-changes">
          <TableHead>
            <TableCell className={styles.cluster}>Cluster</TableCell>
            <TableCell className={styles.activityPart}>Activity</TableCell>
            <TableCell className={styles.since}>Since</TableCell>
            <TableCell className={styles.through}>Through</TableCell>
          </TableHead>
          {changes.rows.map((row) => (
            <TableRow
              key={row.key}
              data-testid="capi-overview-change"
              onClick={(event: React.MouseEvent<HTMLElement>) =>
                openCluster(row.cluster.namespace, row.cluster.name, event.currentTarget)
              }
            >
              <TableCell className={styles.cluster}>
                <button
                  type="button"
                  className={styles.nameButton}
                  data-capi-cluster={detailsAddressOf(row.cluster.namespace, row.cluster.name)}
                  onClick={(event) => {
                    event.stopPropagation();
                    openCluster(row.cluster.namespace, row.cluster.name, event.currentTarget);
                  }}
                >
                  {row.cluster.name}
                </button>
                <span className={styles.namespaceText}>{row.cluster.namespace}</span>
              </TableCell>
              <TableCell className={styles.activityPart}>
                <MarkView
                  mark={{
                    word: row.activity,
                    tone: ACTIVITY_TONES[row.tone],
                    ...(row.state === "Progressing" ? {} : { state: row.state }),
                    ...(row.since === undefined ? {} : { since: row.since }),
                  }}
                  tooltip={<div className={styles.tooltip}>{thresholdWords(row)}</div>}
                  data-testid="capi-overview-change-activity"
                />
              </TableCell>
              <TableCell className={styles.since}>
                {row.since === undefined ? (
                  "No start written"
                ) : row.since.state === "written" ? (
                  <LocaleDate date={row.since.text} />
                ) : (
                  // A start that the parser reads as Unavailable (DESIGN.md, "Time and duration"; SPEC-0003, P30).
                  <WithTooltip
                    expandable={false}
                    tooltip="The project wrote a time that is not valid."
                    data-testid="capi-overview-change-since-na"
                  >
                    N/A
                  </WithTooltip>
                )}
              </TableCell>
              <TableCell className={styles.through}>
                {row.through.state === "part" ? (
                  <button
                    type="button"
                    className={styles.door}
                    data-testid="capi-overview-change-through"
                    onClick={(event) => {
                      event.stopPropagation();
                      openPart(row);
                    }}
                  >
                    {`${row.through.part.kind ?? ""} ${row.through.part.name ?? ""}`}
                  </button>
                ) : (
                  <WithTooltip expandable={false} tooltip={row.through.from}>
                    N/A
                  </WithTooltip>
                )}
              </TableCell>
            </TableRow>
          ))}
        </Table>
      )}
      {changes.more > 0 || changes.rows.length > 0 ? (
        <button
          type="button"
          className={styles.door}
          onClick={() => show({ show: "changing" })}
          data-testid="capi-overview-changes-all"
        >
          Show every Cluster that is changing
        </button>
      ) : null}
    </section>
  );
}

// A notice over the table of the part of the providers (P15).
function ProvidersNoticeView({ notice }: { notice: ProvidersNotice }) {
  const [before, after] = notice.text.split(TIME);

  return (
    <div className={styles.providersNotice} role="status" data-testid="capi-overview-providers-notice">
      <div>
        {before}
        {after === undefined ? null : (
          <>
            {notice.at === undefined ? null : <LocaleDate date={new Date(notice.at)} />}
            {after}
          </>
        )}
      </div>
      {notice.messages.map((message, index) => (
        <div key={`${notice.id}-${index}`} className={styles.message}>
          {message}
        </div>
      ))}
      {notice.permission === undefined ? null : <div>{notice.permission}</div>}
    </div>
  );
}

// The source of the column Controller, for its tooltip (P10): each Deployment of the provider with its name, its
// namespace, its `Available` and its available replicas, "no replica runs" for one that writes `Available` `True` with
// none, its object of the operator with its health, and whether the two disagree.
export function controllerSourceLines(row: ProviderRow): string[] {
  return [
    ...row.deployments.map(
      (deployment) =>
        `Deployment ${deployment.namespace}/${deployment.name}: Available ${deployment.available ?? "not written"}, ${deployment.availableReplicas} available ${deployment.availableReplicas === 1 ? "replica" : "replicas"}${deployment.noReplicaRuns ? ", no replica runs" : ""}`,
    ),
    ...(row.operator === undefined
      ? []
      : [
          `${row.operator.kind} ${row.operator.name}: Ready ${row.operator.ready ?? "not written"}, ${row.operator.health}`,
        ]),
    ...(row.disagree ? ["The Deployments and the object of the Cluster API Operator do not agree."] : []),
  ];
}

// The column Controller (P10): Available, or Not available, with the instant since when where the status gives one,
// the reason of a controller that is not available, and the source; "Not known", always with why.
function ControllerView({ row }: { row: ProviderRow }) {
  const { controller } = row;

  if (controller.state === "pending") return <Spinner />;

  const sources = controllerSourceLines(row).map((line) => <div key={line}>{line}</div>);

  if (controller.state === "not-known") {
    return (
      <MarkView
        mark={{ word: "Not known", tone: "vague" }}
        tooltip={
          <div className={styles.tooltip}>
            <div>{`Not known: ${controllerWhy(controller) ?? ""}`}</div>
            {sources}
          </div>
        }
        data-testid="capi-overview-controller"
      />
    );
  }

  const { availability: given } = controller;
  const word = given.available === true ? "Available" : given.available === false ? "Not available" : "Not known";
  const since = given.since === undefined ? undefined : ({ state: "written", text: given.since } as const);

  return (
    <MarkView
      mark={{
        word,
        tone: given.available === true ? "ok" : given.available === false ? "error" : "vague",
        ...(since === undefined ? {} : { since }),
      }}
      tooltip={
        <div className={styles.tooltip}>
          <div>
            {word}
            {since === undefined ? null : (
              <>
                {", since "}
                <Instant since={since} />
              </>
            )}
            {given.available === false && given.reason !== undefined ? `: ${given.reason}` : null}
          </div>
          {sources}
        </div>
      }
      data-testid="capi-overview-controller"
    />
  );
}

function Words({ text, tooltip }: { text: string; tooltip: string | readonly string[] | undefined }) {
  const lines = tooltip === undefined ? [] : typeof tooltip === "string" ? [tooltip] : tooltip;

  return lines.length === 0 ? (
    <>{text}</>
  ) : (
    <WithTooltip expandable={false} tooltip={<div className={styles.tooltip}>{lines.join("\n")}</div>}>
      {text}
    </WithTooltip>
  );
}

// The providers (P10): a row for each provider, the count of its Clusters a door; the notices of the read over the
// table (P15), each once every read that the part says has ended, in their order, so that the part says the same
// words whatever the order in which the reads end.
function ProvidersView({
  rows,
  notices,
  none,
  ended,
  show,
}: {
  rows: readonly ProviderRow[];
  notices: readonly ProvidersNotice[];
  // The words in the place of the rows when there is none (`providersNoneWords`).
  none: string;
  ended: boolean;
  show: (value: Show) => void;
}) {
  return (
    <section className={styles.part} data-testid="capi-overview-providers" aria-label="Providers">
      <h6 className={styles.partTitle}>{`Providers (${rows.length})`}</h6>
      {ended ? notices.map((notice) => <ProvidersNoticeView key={notice.id} notice={notice} />) : null}
      {!ended ? (
        <Spinner data-testid="capi-overview-providers-spinner" />
      ) : rows.length === 0 ? (
        // What the part looked for, and that it found nothing, in the place of its rows, or what could not be read,
        // never an empty part for a refusal (P15; kit, `docs/design.md`, "States that are not the happy one").
        <div className={styles.partState} data-testid="capi-overview-providers-none">
          {none}
        </div>
      ) : (
        <Table className={styles.table} tableId="capi-overview-providers">
          <TableHead>
            <TableCell className={styles.provider}>Provider</TableCell>
            <TableCell className={styles.type}>Type</TableCell>
            <TableCell className={styles.version}>Version</TableCell>
            <TableCell className={styles.namespace}>Namespace</TableCell>
            <TableCell className={styles.number}>Kinds</TableCell>
            <TableCell className={styles.contract}>Contract</TableCell>
            <TableCell className={styles.controller}>Controller</TableCell>
            <TableCell className={styles.number}>Clusters</TableCell>
          </TableHead>
          {rows.map((row) => {
            const clusters = clustersWords(row);

            return (
              <TableRow
                key={row.label}
                data-testid="capi-overview-provider"
                onClick={() =>
                  clusters.tooltip === undefined ? show({ show: "provider", provider: row.label }) : undefined
                }
              >
                <TableCell className={styles.provider}>
                  <span data-testid="capi-overview-provider-label">{row.label}</span>
                </TableCell>
                <TableCell className={styles.type}>
                  <Words {...typeWords(row)} />
                </TableCell>
                <TableCell className={styles.version}>
                  <Words {...versionWords(row.version)} />
                </TableCell>
                <TableCell className={styles.namespace}>
                  <Words {...namespaceWords(row)} />
                </TableCell>
                <TableCell className={styles.number}>
                  <Words {...kindsWords(row)} />
                </TableCell>
                <TableCell className={styles.contract}>
                  <Words {...contractWords(row)} />
                </TableCell>
                <TableCell className={styles.controller}>
                  <ControllerView row={row} />
                </TableCell>
                <TableCell className={styles.number}>
                  {clusters.tooltip === undefined ? (
                    <button
                      type="button"
                      className={styles.door}
                      data-testid="capi-overview-provider-clusters"
                      onClick={(event) => {
                        event.stopPropagation();
                        show({ show: "provider", provider: row.label });
                      }}
                    >
                      {clusters.text}
                    </button>
                  ) : (
                    <Words {...clusters} />
                  )}
                </TableCell>
              </TableRow>
            );
          })}
        </Table>
      )}
    </section>
  );
}

// The cell Where (P6).
function WhereView({ cell }: { cell: WhereCell | undefined }) {
  if (cell === undefined || cell.pending) return <Spinner />;

  const tooltip =
    cell.tooltip.length === 0
      ? NONE_TOOLTIP
      : [
          ...cell.tooltip.map((line) => `${line.object}: ${line.group}, ${line.restsOn}`),
          ...(cell.more > 0 ? [`and ${cell.more} more`] : []),
        ].join("\n");

  return (
    <WithTooltip
      expandable={false}
      tooltip={<div className={styles.tooltip}>{tooltip}</div>}
      data-testid="capi-overview-where"
    >
      {cell.text}
    </WithTooltip>
  );
}

// The title of the list, the words of the value of its filter (P6, P7): "Clusters that need a look" for the empty
// value, with the value as written when the address names no such list (P15).
export function listTitleOf(show: Show, words: string): string {
  switch (show.show) {
    case "look":
      return "Clusters that need a look";
    case "invalid":
      return `Clusters that need a look: the address names no such list, "${show.value}"`;
    case "all":
      return "Every Cluster";
    case "health":
      return `${show.health} Clusters`;
    case "stale":
      return "Stale Clusters";
    case "changing":
      return "Clusters that are changing";
    default:
      return `Clusters ${words.charAt(0).toLowerCase()}${words.slice(1)}`;
  }
}

// The parameters of the page that the host gives (P2).
type PageParam = Renderer.Navigation.PageParam<string>;

interface OverviewProps {
  readonly clusterStore: PageStore;
  readonly details: PageParam | undefined;
  readonly showParam: PageParam | undefined;
  readonly extension: Renderer.LensExtension;
  readonly queue: (task: () => void) => void;
}

const Overview = observer(({ clusterStore, details, showParam, extension, queue }: OverviewProps) => {
  const [model] = useState(() => new OverviewModel(clusterStore, queue));
  const [source] = useState(() => new PageSource(model));
  const [tick, setTick] = useState(0);
  const [allReasons, setAllReasons] = useState(false);
  const [focusFilter, setFocusFilter] = useState<string | undefined>(undefined);
  const root = useRef<HTMLDivElement>(null);
  const list = useRef<HTMLDivElement>(null);
  const opener = useRef<HTMLElement | null>(null);
  const reads = model.reads.state;
  const clustersKey = model.clustersKey;
  const items = model.items;
  const kinds = pageKinds(items, clusterStore, model.definitions);
  const { referenceIds, stores } = kinds;
  const layoutKey = storesKey(stores);
  const referencesKey = referenceIds.join(" ");
  const clusterAdapter = model.reads.adapterOf(clusterStore as unknown as HostStore<Cluster>);
  const dependentAdapters = stores
    .filter((store) => store !== clusterStore)
    .map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(reads, kinds));
  // The time of the evaluation, which changes with what the results read and at the earliest time that a result
  // names, so that a render that changes nothing computes nothing again (P12, P13).
  const clustersVersion = model.clustersVersion();
  const now = model.timeOf(index, clustersVersion, tick);
  const early = model.early(index, clustersVersion, now);
  const held = providersObjects();
  const definitions = definitionsOf();
  const ended = model.machines.ended;
  const { picture, providers } = model.picture(
    [
      model.idOf(index),
      clustersVersion,
      now,
      ended,
      providersVersion({ sources: held.inventory === undefined ? held.sources : [held.inventory, ...held.sources] }),
      definitionsKey(definitions),
    ].join("|"),
    () => {
      const rows = providerRows({
        now,
        definitions,
        providers: held,
        controllers: index.controllers,
        clusters: items,
        machines: [...index.machinesByCluster.values()].flat(),
      });

      return { providers: rows, picture: pictureOf(reads, kinds, clusterStore, early, model.machines, rows, now) };
    },
  );
  const cellsByCluster = new Map(
    early.map(({ cluster, cells, row }) => [cluster.id, { ...cells, pending: row.pending }]),
  );
  const address = parseOverviewAddress({ details: details?.get(), show: showParam?.get() });
  const notices = listNotices(
    reads,
    { ...clustersKind(clusterStore), key: clustersKey },
    noticeKindsOf(kinds, clusterStore),
    items.length,
    providersObjects(),
  );
  const outcome = listOutcome(reads, clustersKey);
  const clustersUnread = outcome.state === "restricted" || outcome.state === "failed";
  const { filtered, buttons } = model.filterOf(picture, address.show);
  const shownIds = new Set(filtered.state === "shown" ? filtered.ids : []);
  const listItems = items.filter((cluster) => shownIds.has(clusterIdOf(cluster)));

  model.shows(listItems.length);
  const ready = filtered.state === "shown" && isListReady(reads, clustersKey, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const selected = reads.filter;
  const empty = emptyWordsOf({ count: selected?.namespaces.length ?? 0, every: selected?.selectedAll ?? true });
  const cellsOf = (cluster: Cluster): (RowCells & { readonly pending: boolean }) | undefined =>
    cellsByCluster.get(clusterIdOf(cluster));
  const resetKey = `${details?.get() ?? ""}|${showParam?.get() ?? ""}`;

  // A door writes `show`, which adds an entry to the history of the frame, and moves the focus alone, to the button of
  // the filter that it pressed (P2, P14).
  const show = (value: Show) => {
    const written = showValueOf(value);

    if (written === "") showParam?.clear();
    else showParam?.set(written);
    setFocusFilter(written);
  };
  const openKind = (kind: ShowKind) => show({ show: "holds", kind });
  const openDetails = (namespace: string, name: string, from?: HTMLElement) => {
    opener.current = from ?? null;
    details?.set(detailsAddressOf(namespace, name));
  };
  const openTree = (namespace: string, name: string, node?: string) =>
    void extension.navigate(TREE_PAGE, treeParams(namespace, name, node));
  // The page of the Machines, at the details of one Machine or with the filter by a Cluster, from the rows of the
  // details that name the Machines (SPEC-0008, P2, "Changes to the approved specs"); neither passes a parameter with
  // an empty value (P2).
  const openMachine = (namespace: string, name: string) =>
    void extension.navigate(MACHINES_PAGE, { details: detailsAddressOf(namespace, name) });
  const openMachines = (namespace: string, cluster: string) =>
    void extension.navigate(MACHINES_PAGE, { cluster: detailsAddressOf(namespace, cluster) });
  const host: ViewHost = {
    openCluster: (namespace, name) => openDetails(namespace, name),
    openTree,
    openMachine,
    openMachines,
    // The doors to the MachinePools, from the row List of the details, and to the Machines of an owner, as every view
    // of the extension makes them (`view-doors.ts`; SPEC-0010, P3, "The page and its sidebar entry").
    ...poolDoors(extension),
  };
  // The name that opened the details gets the focus back as they close (P11; SPEC-0004, P15); details that a row of the
  // list opened, with no name pressed, give it to the name in that row, searched in the list before the rest of the
  // page, so never to the same Cluster in "What is changing", which stands above the list.
  const focusName = (value: string) => {
    const from = opener.current;

    if (from?.isConnected && from.dataset.capiCluster === value) {
      from.focus();
      return;
    }

    const names = [
      ...(list.current?.querySelectorAll<HTMLElement>("[data-capi-cluster]") ?? []),
      ...(root.current?.querySelectorAll<HTMLElement>("[data-capi-cluster]") ?? []),
    ];

    names.find((name) => name.dataset.capiCluster === value)?.focus();
  };
  const openPart = (row: ChangeRow) => {
    if (row.through.state !== "part") return;

    const { part } = row.through;
    const group = (part.apiVersion ?? "").split("/").slice(0, -1).join("/");

    openTree(row.cluster.namespace, row.cluster.name, addressOf(group, part.kind ?? "", part.name ?? ""));
  };

  useEffect(() => model.reads.followFilter(), [model]);

  // The reads of the page, for the details over it and the panel in the details of the host (P11; SPEC-0004, P16).
  useEffect(() => publishPageSource(source), [source]);

  // The read of the providers, with the inventory of `clusterctl`, which the overview alone needs (P3, P20).
  useEffect(() => holdProvidersRead({ inventory: true }), []);

  useEffect(() => model.reads.retain(layoutKey.split(" ")), [model, layoutKey]);

  useEffect(() => {
    model.definitions.request(
      referencesKey
        .split(" ")
        .filter((id) => id !== "")
        .map((id) => ({ group: id.slice(0, id.lastIndexOf("/")), kind: id.slice(id.lastIndexOf("/") + 1) })),
    );
  }, [model, referencesKey]);

  // The evaluation of the Machines runs while the page is mounted: its cleanup stops it, its queued slice cancelled, and
  // a mount starts it again, as React's StrictMode does on the same model (AGENTS.md, "Rules That Fail Silently").
  useEffect(() => {
    model.machines.start();
    return () => model.machines.stop();
  }, [model]);

  // A change of what the results read starts a pass of the evaluation of the Machines, or folds into the next one
  // (P12).
  const listLoaded = isListReady(reads, clustersKey, items.length);

  useEffect(() => {
    model.machines.changed(index, model.items, now, listLoaded);
    // A change of a Cluster itself, which the indexes of the context do not hold, is a change too, also within the
    // millisecond of the time of the one before.
  }, [model, index, now, listLoaded, clustersVersion]);

  useEffect(() => {
    const next = picture.next;

    if (next === undefined) return undefined;

    const timer = setTimeout(() => setTick((value) => value + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [picture.next]);

  const unreadClusters = (
    <div className={styles.partState} data-testid="capi-overview-clusters-unread">
      The Clusters could not be read, so their objects are not counted.
    </div>
  );
  const inPlaceOfRows = ready && items.length === 0 ? notices.inPlaceOfRows : undefined;
  const sortingCallbacks = {
    name: (cluster: Cluster) => cluster.getName(),
    namespace: (cluster: Cluster) => cluster.getNs() ?? "",
    where: (cluster: Cluster) => [...(picture.where.get(clusterIdOf(cluster))?.sort ?? [PENDING_RANK, 0])],
    activity: (cluster: Cluster) => {
      const cells = cellsOf(cluster);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (cluster: Cluster) => {
      const cells = cellsOf(cluster);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.health.sort;
    },
    status: (cluster: Cluster) => cellsOf(cluster)?.status.text ?? "",
    age: (cluster: Cluster) => -cluster.getCreationTimestamp(),
  };
  const shownTitle = listTitleOf(address.show, buttons.find((button) => button.pressed)?.words ?? "");

  return (
    <div className={styles.page} data-testid="capi-overview-page" ref={root}>
      <Part resetKey={resetKey}>
        <div className={styles.header}>
          <h5 className={styles.title}>{OVERVIEW_TITLE}</h5>
          <NamespaceSelectFilter id={OVERVIEW_FILTER_ID} />
        </div>
        {notices.overList.length === 0 ? null : (
          <div className={styles.notices}>
            {notices.overList.map((notice) => (
              <NoticeView key={notice.id} notice={notice} />
            ))}
          </div>
        )}
      </Part>
      <Part resetKey={resetKey}>
        {clustersUnread ? (
          unreadClusters
        ) : (
          <div className={styles.panels} data-testid="capi-overview-panels">
            {picture.panels.map((panel) => (
              <PanelView key={panel.kind} panel={panel} empty={empty} open={openKind} />
            ))}
          </div>
        )}
      </Part>
      <div className={styles.parts}>
        <Part resetKey={resetKey}>
          {clustersUnread ? (
            unreadClusters
          ) : (
            <ReasonsView reasons={picture.reasons} show={show} all={allReasons} showAll={() => setAllReasons(true)} />
          )}
        </Part>
        <Part resetKey={resetKey}>
          {clustersUnread ? (
            unreadClusters
          ) : (
            <ChangesView
              changes={picture.changes}
              pending={outcome.state === "loading" || early.some(({ row }) => row.pending)}
              openCluster={openDetails}
              openPart={openPart}
              show={show}
            />
          )}
        </Part>
      </div>
      <Part resetKey={resetKey}>
        <ProvidersView
          rows={providers}
          notices={providersNotices(held)}
          none={providersNoneWords(definitions, held)}
          ended={providersPartEnded(held)}
          show={show}
        />
      </Part>
      <Part resetKey={resetKey}>
        <FilterView buttons={buttons} show={show} focus={focusFilter} setFocus={setFocusFilter} />
        <div className={styles.list} ref={list}>
          <KubeObjectListLayout<Cluster, ClusterApi>
            key={layoutKey}
            tableId={OVERVIEW_TABLE_ID}
            className={styles.layout}
            store={clusterAdapter}
            dependentStores={dependentAdapters}
            items={listItems}
            isReady={ready}
            // No selection, no menu and no remove button of the host, as the list of the page of the Clusters (P6;
            // SPEC-0001, A7; SPEC-0004, P19). A click on a row opens the details of the extension over the overview.
            isSelectable={false}
            renderItemMenu={() => null}
            addRemoveButtons={{ onRemove: undefined }}
            onDetails={(cluster: Cluster) => openDetails(cluster.getNs() ?? "", cluster.getName())}
            renderHeaderTitle={shownTitle}
            // The header holds no namespace filter: the header of the page holds it once for every part (P6, P14).
            customizeHeader={({ info, filters: _filters, ...placeholders }) => ({
              ...placeholders,
              filters: null,
              info:
                header === "count"
                  ? info
                  : replaceCount(
                      info,
                      header === "none" ? null : <span data-testid="capi-overview-not-counted">not counted</span>,
                    ),
            })}
            tableProps={{
              // Sorted at first by Condition, worst first, until the user sorts by another column (P6).
              sortByDefault: { sortBy: "condition", orderBy: "asc" },
              ...(inPlaceOfRows === undefined ? {} : { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }),
            }}
            searchFilters={[
              (cluster: Cluster) => cluster.getSearchFields(),
              (cluster: Cluster) => [
                ...(cellsOf(cluster)?.search ?? []),
                picture.where.get(clusterIdOf(cluster))?.text ?? "",
              ],
            ]}
            sortingCallbacks={sortingCallbacks}
            renderTableContents={(cluster: Cluster) => {
              const cells = cellsOf(cluster);

              return [
                <WithTooltip tooltip={cluster.getName()} expandable={false} data-testid="capi-overview-name">
                  <button
                    type="button"
                    className={styles.nameButton}
                    data-capi-cluster={detailsAddressOf(cluster.getNs() ?? "", cluster.getName())}
                    onClick={(event) => {
                      event.stopPropagation();
                      openDetails(cluster.getNs() ?? "", cluster.getName(), event.currentTarget);
                    }}
                  >
                    {cluster.getName()}
                  </button>
                </WithTooltip>,
                <NamespaceSelectBadge namespace={cluster.getNs() ?? ""} />,
                <WhereView cell={picture.where.get(clusterIdOf(cluster))} />,
                cells === undefined || cells.pending ? <Spinner /> : <ActivityView cell={cells.activity} />,
                cells === undefined || cells.pending ? <Spinner /> : <HealthView cell={cells.health} />,
                cells === undefined ? null : <StatusView cell={cells.status} />,
                <KubeObjectAge object={cluster} />,
              ];
            }}
            renderTableHeader={OVERVIEW_COLUMNS}
          />
        </div>
      </Part>
      <ClusterDetailsDrawer
        address={address.details}
        page={source}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

// The answer of the cluster to a list of the definitions, while the store of definitions of the host could not list
// them: the store keeps no message, so the state asks once, for one definition, for the message of the answer and
// whether it is a refusal (P15). Undefined while the answer has not come, null when the list was answered.
function useDefinitionsFailure(failed: boolean): ReturnType<typeof failureOf> | null | undefined {
  const [answer, setAnswer] = useState<ReturnType<typeof failureOf> | null | undefined>(undefined);

  useEffect(() => {
    if (!failed) return undefined;

    let live = true;

    setAnswer(undefined);
    Renderer.K8sApi.crdApi.list({}, { limit: 1 }).then(
      () => {
        if (live) setAnswer(null);
      },
      (error: unknown) => {
        if (live) setAnswer(failureOf(error));
      },
    );
    return () => {
      live = false;
    };
  }, [failed]);

  return answer;
}

// The words of definitions that could not be listed, with the message of the answer and, for a refusal, the
// permission (P15).
function definitionsNotListedWords(answer: ReturnType<typeof failureOf> | null | undefined): string {
  const words =
    "The definitions of this cluster could not be listed, so whether it serves the kinds of the Cluster API Operator, and its providers, are not known";

  if (answer === undefined || answer === null) return `${words}.`;
  return `${words}: ${answer.message}${answer.refused ? " Listing them takes list on customresourcedefinitions of apiextensions.k8s.io." : ""}`;
}

// A state before the reads, under the title, in the place of every part (P15); on a cluster that does not serve the
// Clusters at v1beta2, with what the definitions say: whether the cluster serves the kinds of the Cluster API Operator,
// and the part of the providers from the definitions alone, as the read of the providers does not start there. When
// the definitions could not be listed, it says so, with the message of the answer and the permission, in the place of
// both: a refusal is never an empty part.
const OverviewState = observer(
  ({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) => {
    const notListed = state.state !== "checking" && Renderer.K8sApi.crdStore.failedLoading;
    const answer = useDefinitionsFailure(notListed);
    const rows =
      state.state === "checking" || notListed
        ? []
        : providerRows({
            servesClusters: false,
            definitions: definitionsOf(),
            providers: { sources: [] },
            controllers: { state: "not-read", record: {} },
            clusters: [],
            machines: [],
          });
    const operator = Renderer.K8sApi.crdStore.items.some((definition) =>
      definition.getName().endsWith(".operator.cluster.x-k8s.io"),
    );

    return (
      <div className={styles.page} data-testid="capi-overview-page">
        <div className={styles.header}>
          <h5 className={styles.title}>{OVERVIEW_TITLE}</h5>
        </div>
        <div className={styles.state} role="status" data-testid={`capi-overview-${state.state}`}>
          {availabilityWords(state)}
          {state.state === "not-installed" ? (
            <>
              {". "}
              <code>clusterctl init</code>
              {", or the Cluster API Operator, installs it."}
              {notListed
                ? null
                : operator
                  ? " This cluster serves the kinds of the Cluster API Operator."
                  : " This cluster serves no kind of the Cluster API Operator."}
            </>
          ) : null}
        </div>
        {state.state === "checking" ? null : notListed ? (
          <div className={styles.partState} role="status" data-testid="capi-overview-definitions-not-listed">
            {definitionsNotListedWords(answer)}
          </div>
        ) : (
          <Part resetKey={state.state}>
            <ProvidersView
              rows={rows}
              notices={[]}
              none={providersNoneWords(definitionsOf(), undefined)}
              ended
              show={() => undefined}
            />
          </Part>
        )}
      </div>
    );
  },
);

export interface OverviewPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components").
  readonly extension: Renderer.LensExtension;
  // The function that queues a slice of the evaluation of the Machines; a frame of the browser by default (P12).
  readonly queue?: (task: () => void) => void;
}

// The overview: the parts once the cluster serves the Clusters at v1beta2, else the state that says why not (P15).
export const OverviewPage = observer(({ params, extension, queue = queueAfterFrame }: OverviewPageProps) => {
  const state = availability();
  const clusterStore = state.state === "list" ? storeOfModel(Cluster) : undefined;
  const details = params.details as PageParam | undefined;
  const showParam = params.show as PageParam | undefined;

  if (state.state !== "list") return <OverviewState availability={state} />;
  if (clusterStore === undefined) return <OverviewState availability={{ state: "checking" }} />;
  return (
    <Overview
      key={storeKey(clusterStore)}
      clusterStore={clusterStore}
      details={details}
      showParam={showParam}
      extension={extension}
      queue={queue}
    />
  );
});
