/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the MachinePools at v1beta2 (SPEC-0010, "The page and its sidebar entry", "The list", "The reads", "The
// states that are not the happy one"): the list layout of the host, with no selection, no menu and no remove button of
// the host, whose rows are the MachinePools of the namespaces that the page has loaded, each with the marks that the
// status model of SPEC-0003 gives it, made by the cells of `machine-pool-cells.ts` from a row that `machinePoolRowOf`
// computes and from how the page read the infrastructure pool that the MachinePool names (P6).
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves MachinePools at v1beta2 (SPEC-0004, P20); it reads no feature gate, since no API exposes one
// (SPEC-0001, A10). It reads its stores through the subscription of the layout (SPEC-0004, P19), each through one
// adapter of the page: the MachinePools, and as dependent stores the Clusters, the Machines, the MachineHealthChecks,
// and the kinds of infrastructure pool that the pools read name, each at the version of its contract through the
// definitions read by name (SPEC-0004, P3), no bootstrap config until the second pull request of the spec shows one,
// and never a KubeadmConfig, which the tree alone lists (P11); it holds the read of the providers as the page of the
// Clusters holds it (SPEC-0006, P20). Of an infrastructure pool it reads `status.infrastructureMachineKind`, through one function of the cells, and
// nothing else (P6). It keys the layout by the set of its stores, and says what the host hands it of the reads in
// words, in the place of the rows or over the list (SPEC-0004, P25, P34). The rows and the indexes of the context of
// the model are computed once for each change of their inputs; the model is evaluated with the time of each render,
// and again at the earliest time that a result names. It is an `observer`, and follows when the host registers the API
// of MachinePools (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters, those of the page of the Machines. `details` holds `<namespace>/<name>` of the
// MachinePool whose details are open (SPEC-0004, P6): the list sets it, from a click on a row or on its name, which is
// a button that the keyboard reaches (SPEC-0004, P13), and closing the details clears it; the details are a drawer
// over the list (SPEC-0004, P15), minimal until the second pull request of the spec. `cluster` holds
// `<namespace>/<name>` of a Cluster (SPEC-0008, P2): the list then shows the MachinePools of that Cluster alone, under
// a chip in its header, a button that a click, Enter or Space removes, which clears the parameter. The page publishes
// no reads: they serve the panel in the details of the host, which the second pull request registers.

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { versionRanks } from "../../common/views/cluster-cells";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { holdsOf } from "../../common/views/cluster-view";
import { contextVersions, indexContext, machinePoolRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { PoolSearchLists, rowCells } from "../../common/views/machine-pool-cells";
import { fieldsOf, namespaceOf, textOf } from "../../common/views/objects";
import { isListReady, isLoaded, listNotices, namespaceRead } from "../../common/views/read-state";
import { contractReferenceOf, targetReadOf } from "../../common/views/references";
import { MACHINE_POOL_WORDS } from "../../common/views/words";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { MachinePool } from "../api/machine-pool/machine-pool-v1beta2";
import { Instant, MarkLine, MarksCell, MarkView, ReadOnce } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MachinePoolDetailsDrawer, machinePoolDrawerStateOf } from "../details/machine-pool-details-drawer";
import { DefinitionReads } from "../reads/definitions";
import { frameContextOf } from "../reads/frame-context";
import { PageReads, storeKey, storesKey } from "../reads/page-reads";
import { machinePoolPageKinds, machinePoolsKind, storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK, replaceCount } from "./clusters-page-v1beta2";
import {
  ClusterChip,
  head as columnHead,
  FilterEmptyWords,
  kindAvailability,
  kindAvailabilityWords,
  PageState,
  SEARCH,
} from "./kind-list";
import styles from "./machine-pools-page.module.scss";
import { CLUSTERS_PAGE } from "./page-ids";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { KubeObjectData, MachinePoolObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, KindObjects } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { InfrastructurePoolRead, MachinePoolRowCells } from "../../common/views/machine-pool-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { MachinePoolApi } from "../api/machine-pool/machine-pool-v1beta2";
import type { ShownMachinePool } from "../details/machine-pool-details-drawer";
import type { MachinePoolPageKinds, PageStore, ProviderKind } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachinePoolsTable";

// The title of the page and of its sidebar entry, "Machine Pools" (SPEC-0010, P10).
export const PAGE_TITLE = MachinePool.crd.title;

// The definition of MachinePools, by its name (SPEC-0001, A2).
const MACHINE_POOL_DEFINITION = "machinepools.cluster.x-k8s.io";

// The prefix of the test ids of the page, and the test id of a cell of a row.
const PAGE_TEST_ID = "capi-machine-pools";

// The title of a column, as the lists of two kinds make it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0010, "The list"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Replicas"), id: "replicas", sortBy: "replicas", className: styles.replicas },
  { title: head(MACHINE_POOL_WORDS.nodes), id: "nodes", sortBy: "nodes", className: styles.nodes },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves MachinePools at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
export function availability(): Availability {
  return kindAvailability(MachinePool.kind, MACHINE_POOL_DEFINITION);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  chip: styles.chip,
  chipText: styles.chipText,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, MachinePool.kind, "MachinePools")}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The MachinePools of the page as the context holds them: the items of their store, under the key of its reads.
function poolsOf(poolStore: PageStore): KindObjects<MachinePoolObject> {
  return { key: storeKey(poolStore), items: poolStore.items as unknown as readonly MachinePoolObject[] };
}

// The context of the page (SPEC-0010, "What the view reads"). The model of a MachinePool takes its Cluster, the
// Machines that it controls, the MachineHealthChecks of its namespace and the read of the providers (SPEC-0003, "What
// it takes and returns"). The MachineSets, the MachineDeployments, the ClusterClasses and the control planes, which no
// rule of the model of a pool reads, are given as not served, so that the indexes build nothing of them.
export function contextObjectsOf(
  reads: ReadsState,
  kinds: MachinePoolPageKinds,
  pools: KindObjects<MachinePoolObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: pools,
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// The MachinePools that the list shows (SPEC-0008, P2, applied to this list): every MachinePool that the page read,
// or, with the parameter `cluster`, those of that Cluster alone, which `spec.clusterName` names in the namespace of the
// pool; a value that names no Cluster shows none, and the page says so in the place of the rows.
export function listedPools(items: MachinePool[], filter: DetailsAddress): MachinePool[] {
  if (filter.state === "closed") return items;
  if (filter.state === "invalid") return [];
  return items.filter(
    (pool) => (pool.getNs() ?? "") === filter.namespace && textOf(fieldsOf(pool.spec)?.clusterName) === filter.name,
  );
}

// Why the view did not read an infrastructure pool that names no object: the schema requires the reference, so this
// only guards an object stored before a definition that required it (AGENTS.md, "Adding an API", step 1).
const NO_REFERENCE = "The MachinePool names no infrastructure pool.";

// How the page read the infrastructure pool that each MachinePool names (SPEC-0010, P6, "The reads"), for the one
// function of the cells that reads its field: the object, when the store of its kind holds it in the namespace of the
// pool, which the page read; pending while its definition or its store has not answered; else not read, with why, in
// the words that the views give a reference that they could not read (SPEC-0004, P18), followed by the message of each
// answer that holds its kind back. Each store is indexed once for a render, by namespace and name, on first use. The
// page finds the object by its namespace and its name, hands it on as plain data, and reads no other field of it.
export function infrastructureReads(
  reads: ReadsState,
  kinds: ReadonlyMap<string, ProviderKind>,
): (pool: KubeObjectData) => InfrastructurePoolRead {
  const indexes = new Map<string, Map<string, KubeObjectData>>();
  const indexOf = (id: string, kind: ProviderKind): Map<string, KubeObjectData> => {
    let index = indexes.get(id);

    if (index === undefined) {
      index = new Map(
        (kind.store?.items ?? []).map((object) => [`${object.getNs() ?? ""}/${object.getName()}`, object]),
      ) as unknown as Map<string, KubeObjectData>;
      indexes.set(id, index);
    }
    return index;
  };

  return (pool) => {
    const reference = contractReferenceOf(fieldsOf(fieldsOf(fieldsOf(pool.spec)?.template)?.spec)?.infrastructureRef);

    if (reference === undefined) return { state: "unread", why: NO_REFERENCE };

    const id = `${reference.apiGroup}/${reference.kind}`;
    const kind = kinds.get(id);
    const namespace = namespaceOf(pool) ?? "";
    const key = kind?.store === undefined ? undefined : storeKey(kind.store);
    const kindRead = key === undefined ? "not-served" : namespaceRead(reads, key, namespace);
    const object =
      kind !== undefined && kindRead !== "not-served" && kindRead.state === "read"
        ? indexOf(id, kind).get(`${namespace}/${reference.name}`)
        : undefined;
    const holds = key === undefined ? { load: undefined, refresh: undefined } : holdsOf(reads, key, namespace);
    const read = targetReadOf(
      kind?.resolution,
      kindRead,
      [...(holds.load?.failures ?? []), ...(holds.refresh?.failures ?? [])],
      object !== undefined,
    );

    if (read.state === "found") return object === undefined ? { state: "pending" } : { state: "found", object };
    if (read.state === "pending") return { state: "pending" };
    return {
      state: "unread",
      why: [UNREAD_WORDS[read.reason], ...read.failures.map((failure) => failure.message)].join(" "),
    };
  };
}

// What the page keeps for its mount: the reads of its stores, the definitions it read, the results of the model, the
// search texts of the Nodes and of the provider IDs of each pool (SPEC-0010, P13), and the indexes of the context of
// the model, computed once for each change of their inputs.
export class MachinePoolListModel {
  readonly reads: PageReads;
  readonly definitions = new DefinitionReads();
  readonly memo = new StatusMemo();
  readonly searchLists = new PoolSearchLists();
  readonly poolStore: PageStore;
  readonly poolsKey: string;
  #index: { readonly reads: ReadsState; readonly versions: string; readonly index: ContextIndex } | undefined;
  // The rows that the list shows, those that the filter by Cluster keeps, which the header of the list counts.
  readonly #rows: { count: number };

  // The MachinePools of the namespaces that the page has loaded: the rows of the list (SPEC-0004, P19).
  readonly #items = computed(() =>
    (this.poolStore.items as MachinePool[]).filter((pool) =>
      isLoaded(this.reads.state, this.poolsKey, pool.getNs() ?? ""),
    ),
  );

  constructor(poolStore: PageStore) {
    this.poolStore = poolStore;
    this.poolsKey = storeKey(poolStore);
    // The context of the frame, from the one store that the frame builds for it (SPEC-0004, P34): with the API of
    // Clusters when the host registered it, as the page of the Clusters builds it, else with that of MachinePools, of
    // which the store reads nothing but its `context`. The header of the layout counts the rows that the page gives it.
    const rows = { count: 0 };

    this.#rows = rows;
    this.reads = new PageReads(
      frameContextOf((storeOfModel(Cluster) ?? poolStore).api as ClusterApi),
      () => rows.count,
    );
  }

  get items(): MachinePool[] {
    return this.#items.get();
  }

  shows(count: number): void {
    this.#rows.count = count;
  }

  // What the page reads beside its rows, from every MachinePool that it read, whatever the filter by Cluster shows of
  // them, so that the filter changes no store of the layout. It is read in the render: the host makes the store of a
  // kind of a definition when it is first asked for it, which a derivation of mobx may not do.
  kinds(): MachinePoolPageKinds {
    return machinePoolPageKinds(this.items as unknown as readonly KubeObjectData[], this.poolStore, this.definitions);
  }

  // The indexes of the context of the model, built again only when what they read changes, never at a render or a
  // tick of the timer that changes none of them, and never keyed on the arrays of the stores, which the host changes
  // in place (AGENTS.md, "Rules That Fail Silently").
  indexOf(objects: ContextObjects): ContextIndex {
    const versions = contextVersions(objects);

    if (this.#index === undefined || this.#index.reads !== objects.reads || this.#index.versions !== versions) {
      this.#index = { reads: objects.reads, versions, index: indexContext(objects) };
    }
    return this.#index.index;
  }
}

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `capi-machine-pool-${cell}`;
}

// The lines of a tooltip, each on a line of its own.
function TooltipLines({ lines }: { lines: readonly string[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <div key={`line-${index}`}>{line}</div>
      ))}
    </>
  );
}

// The Cluster of a MachinePool (SPEC-0010, "The list", Cluster): a link to its details on the page of the Clusters when
// the view read it (SPEC-0004, P6), else text, with why in the tooltip (SPEC-0004, P18).
function ClusterView({ cell, open }: { cell: MachinePoolRowCells["cluster"]; open: () => void }) {
  return (
    <WithTooltip tooltip={cell.tooltip} expandable={false} data-testid={cellId("cluster")}>
      {cell.link ? (
        <button
          type="button"
          className={`${styles.nameButton} ${styles.link}`}
          data-testid={cellId("cluster-link")}
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
        >
          {cell.text}
        </button>
      ) : (
        cell.text
      )}
    </WithTooltip>
  );
}

// The Replicas of a MachinePool (SPEC-0010, "The list", Replicas; P4): the available of the desired, and in the
// tooltip every counter with the word of what it counts, who sets the replicas after the desired (P7), the line of
// what the counters of this pool count, and the row of the ready Nodes with its label (P16). While the read of the
// field of P6 is pending, the spinner of the host stands in the place of the word after each number and of that line,
// and, while the Clusters of a pool that a topology owns load, in the place of who sets its replicas (P4).
function ReplicasView({ cell }: { cell: MachinePoolRowCells["replicas"] }) {
  const { setBy, readyNodes } = cell;
  const pending = cell.word === "pending";
  const tooltip = (
    <div className={styles.tooltip}>
      {cell.counters.map(({ label, value }, index) => (
        <div key={label}>
          {`${label}: ${value}`}
          {pending && /^\d+$/.test(value) ? <Spinner data-testid={cellId("word-pending")} /> : null}
          {index !== 0 ? null : (
            <>
              {setBy.text === undefined ? null : `, ${setBy.text}`}
              {setBy.pending ? <Spinner data-testid={cellId("set-by-pending")} /> : null}
              <TooltipLines lines={setBy.tooltip} />
              {setBy.bounds === undefined ? null : <TooltipLines lines={[setBy.bounds.text, setBy.bounds.tooltip]} />}
            </>
          )}
        </div>
      ))}
      {pending ? <Spinner data-testid={cellId("line-pending")} /> : <TooltipLines lines={cell.line} />}
      {readyNodes === undefined ? null : (
        <>
          <div>{`${readyNodes.text} (${readyNodes.label})`}</div>
          <TooltipLines lines={readyNodes.tooltip} />
        </>
      )}
    </div>
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={cellId("replicas")}>
      {cell.text}
    </WithTooltip>
  );
}

// The Nodes of a MachinePool (SPEC-0010, "The list", Nodes): the number of its node references, with the first names
// in the tooltip, or the number itself when it has none; N/A with why for a pool with no status.
function NodesView({ cell }: { cell: MachinePoolRowCells["nodes"] }) {
  return (
    <WithTooltip
      tooltip={cell.tooltip.length === 0 ? cell.text : <div className={styles.tooltip}>{cell.tooltip.join("\n")}</div>}
      expandable={false}
      data-testid={cellId("nodes")}
    >
      {cell.text}
    </WithTooltip>
  );
}

// The Version of a MachinePool (SPEC-0010, P5): the version wanted, both when the status reports another, with the
// count of each in the tooltip, in the word of P4, the spinner of the host after them while the read of that word is
// pending. It carries no mark.
function VersionView({ cell, pending }: { cell: MachinePoolRowCells["version"]; pending: boolean }) {
  const tooltip = (
    <div className={styles.tooltip}>
      {cell.tooltip.join("\n")}
      {pending && cell.reported.length > 0 ? <Spinner data-testid={cellId("version-word-pending")} /> : null}
    </div>
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={cellId("version")}>
      {cell.text}
    </WithTooltip>
  );
}

// The activities, on one line, with every activity, its state and its duration in the tooltip of the cell, and why
// the activity of a pool reads Unknown (SPEC-0010, "The list", Activity).
function ActivityView({ cell }: { cell: MachinePoolRowCells["activity"] }) {
  return (
    <MarksCell
      tooltip={cell.marks.map((mark, index) => (
        <div key={`${mark.word}-${index}`}>
          <MarkLine mark={mark} />
        </div>
      ))}
      data-testid={cellId("activities")}
    >
      {cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid={cellId("activity")} />
      ))}
    </MarksCell>
  );
}

// The health, on one line, with the word stale, and all of it in the tooltip of the cell, each cause of stale with
// when it began (SPEC-0004, P12), then the note of the model in the words of P4, the spinner of the host in its place
// while the read of the field of P6 is pending; N/A for a deleting pool, with "No health: the MachinePool is deleting"
// (P17).
function ConditionView({ cell }: { cell: MachinePoolRowCells["health"] }) {
  if (cell.mark === undefined) {
    return (
      <WithTooltip
        tooltip={cell.tooltip.length === 0 ? "No health" : cell.tooltip.join("\n")}
        expandable={false}
        data-testid={cellId("health")}
      >
        N/A
      </WithTooltip>
    );
  }

  const tooltip = (
    <>
      <MarkLine mark={cell.mark} />
      {cell.stale.map((cause) => (
        <div key={cause.cause}>
          {`Stale: ${cause.cause}`}
          {cause.detail === undefined ? null : `, ${cause.detail}`}
          {cause.since === undefined ? null : (
            <>
              {", since "}
              <Instant since={cause.since} />
            </>
          )}
          <ReadOnce at={cause.readOnce} />
        </div>
      ))}
      <TooltipLines lines={cell.tooltip} />
      {cell.notePending ? <Spinner data-testid={cellId("note-pending")} /> : null}
    </>
  );

  return (
    <MarksCell tooltip={tooltip} data-testid={cellId("condition")}>
      <MarkView mark={cell.mark} data-testid={cellId("health")} />
      {cell.stale.length === 0 ? null : (
        <MarkView mark={{ word: "stale", tone: "vague" }} data-testid={cellId("stale")} />
      )}
    </MarksCell>
  );
}

// The Status of a MachinePool (SPEC-0010, "The list", Status; P4): what its health rests on, the available of the
// desired in the word of its counters, the spinner of the host in the place of the word while its read is pending;
// for a pool with no Machine that is asked replicas, the note of the model in the words of P4, with the deprecated
// `Ready` in the tooltip, the spinner in the place of the sentence while the read is pending; N/A or the reason, with
// why in the tooltip, where the model gives no count.
function StatusView({ cell }: { cell: MachinePoolRowCells["status"] }) {
  if (cell.state === "none") {
    return (
      <WithTooltip tooltip={cell.tooltip} expandable={false} data-testid={cellId("status")}>
        {cell.text}
      </WithTooltip>
    );
  }
  if (cell.state === "note") {
    return (
      <WithTooltip
        tooltip={
          <div className={styles.tooltip}>
            {cell.sentence === undefined ? <Spinner data-testid={cellId("sentence-pending")} /> : null}
            <TooltipLines lines={cell.tooltip} />
          </div>
        }
        expandable={false}
        data-testid={cellId("status")}
      >
        {cell.sentence ?? <Spinner data-testid={cellId("status-pending")} />}
      </WithTooltip>
    );
  }
  if (cell.word !== "pending") {
    return (
      <WithTooltip tooltip={cell.text} expandable={false} data-testid={cellId("status")}>
        {cell.text}
      </WithTooltip>
    );
  }

  // The read of the field of P6 is pending: the spinner of the host stands in the place of the word, between the two
  // numbers and "available", in the cell and in its tooltip (SPEC-0010, "The list", Status; P4).
  const counts = (testId: string) => (
    <>
      {`${cell.available} of ${cell.replicas} `}
      <Spinner data-testid={cellId(testId)} />
      {" available"}
    </>
  );

  return (
    <WithTooltip tooltip={counts("status-tooltip-pending")} expandable={false} data-testid={cellId("status")}>
      {counts("status-pending")}
    </WithTooltip>
  );
}

// The parameters of the page, as the host gives them: the address of the details (SPEC-0004, P6), and the address of
// the Cluster of the filter (SPEC-0008, P2).
type DetailsParam = Renderer.Navigation.PageParam<string>;
type ClusterParam = Renderer.Navigation.PageParam<string>;

interface MachinePoolsListProps {
  readonly poolStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The sentence on the feature gate, after the words of the Empty state of the page with no filter by Cluster
// (SPEC-0010, "The page and its sidebar entry"): under a search the host shows its own words, with none of the gate.
function FeatureGate(): ReactNode {
  return (
    <div className={styles.gate} data-testid={`${PAGE_TEST_ID}-gate`}>
      {MACHINE_POOL_WORDS.featureGate}
    </div>
  );
}

// The list of the MachinePools, from the store of the host for MachinePools at v1beta2.
const MachinePoolsList = observer(({ poolStore, details, cluster, extension }: MachinePoolsListProps) => {
  const [model] = useState(() => new MachinePoolListModel(poolStore));
  const [, setTick] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const poolsKey = model.poolsKey;
  // Every MachinePool that the page read, and those that the list shows, which the filter by Cluster keeps.
  const read = model.items;
  const filterValue = cluster?.get();
  // Keyed on the array that the model computes anew for each change of the MachinePools or of the reads, never on the
  // array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const [filter, items] = useMemo(() => {
    const address = parseDetailsAddress(filterValue);

    return [address, listedPools(read, address)] as const;
  }, [read, filterValue]);

  model.shows(items.length);

  const kinds = model.kinds();
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const referencesKey = referenceIds.join(" ");
  const poolAdapter = model.reads.adapterOf(poolStore as unknown as HostStore<MachinePool>);
  const dependentAdapters = stores.filter((store) => store !== poolStore).map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds, poolsOf(poolStore)));
  // How the page read the infrastructure pool of each MachinePool, whose one field words its counters (P6).
  const infrastructureOf = infrastructureReads(state, kinds.objects);
  const now = Date.now();

  model.memo.sweep();
  // The search texts of the pools that are gone are forgotten (P13).
  model.searchLists.sweep(new Set(read.map((pool) => PoolSearchLists.idOf(pool as unknown as KubeObjectData))));

  const shownOf = (pool: MachinePool): ShownMachinePool => {
    const data = pool as unknown as MachinePoolObject;
    const row = machinePoolRowOf(index, data, now, model.memo);

    return { object: pool, row, cells: rowCells(row, infrastructureOf(data)) };
  };
  // A row for every MachinePool that the list shows: under the filter by Cluster the others are not evaluated, and set
  // no timer of the page.
  const rows = new Map(items.map((pool) => [pool.getId(), shownOf(pool)] as const));
  const ranks = versionRanks([...rows.values()].map(({ cells }) => cells.version.wanted ?? ""));
  const cellsOf = (pool: MachinePool): MachinePoolRowCells | undefined => rows.get(pool.getId())?.cells;
  const notices = listNotices(
    state,
    { ...machinePoolsKind(poolStore), key: poolsKey },
    noticeKindsOf(kinds, poolStore),
    read.length,
    providersObjects(),
  );
  // Not ready while a load of the MachinePools runs and the list shows no row, so that the words of the Empty state
  // never come before the MachinePools that a running load may bring (SPEC-0004, P19).
  const ready = isListReady(state, poolsKey, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const next = [...rows.values()]
    .map(({ row }) => row.status.changesAt)
    .filter((instant): instant is number => instant !== undefined && instant > now)
    .reduce<number | undefined>(
      (earliest, instant) => (earliest === undefined ? instant : Math.min(earliest, instant)),
      undefined,
    );
  // The store of definitions failing after the mount sends the GETs that it no longer answers (SPEC-0004, P3).
  const definitionsFailed = Renderer.K8sApi.crdStore.failedLoading;
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // The details of a Cluster, on the page of the Clusters, from the Cluster column (SPEC-0004, P6).
  const openCluster = (namespace: string, name: string) =>
    void extension.navigate(CLUSTERS_PAGE, { details: detailsAddressOf(namespace, name) });
  // Removing the chip clears the parameter, an entry of the history of the frame (SPEC-0008, P2). The chip leaves with
  // it: when it held the focus, the search of the layout, the control after it in the header, takes it, so that the
  // keyboard stays where it was.
  const removeFilter = (focused: boolean) => {
    cluster?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chip =
    filter.state === "closed" ? undefined : (
      <ClusterChip
        cluster={filter.state === "cluster" ? filter.name : filter.value}
        onRemove={removeFilter}
        testId={`${PAGE_TEST_ID}-cluster-chip`}
        classes={CLASSES}
      />
    );
  // The name of a MachinePool in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine-pool]") ?? [];

    [...names].find((name) => name.dataset.capiMachinePool === value)?.focus();
  };
  // The MachinePool of the details, among those that the page read, whatever the filter by Cluster shows of them.
  const drawerState = machinePoolDrawerStateOf(address, state, poolsKey, (namespace, name) => {
    const pool = read.find((item) => (item.getNs() ?? "") === namespace && item.getName() === name);

    return pool === undefined ? undefined : (rows.get(pool.getId()) ?? shownOf(pool));
  });

  useEffect(() => model.reads.followFilter(), [model]);

  // The read of the providers, which every view of the frame holds while it is mounted (SPEC-0006, P20).
  useEffect(() => holdProvidersRead(), []);

  // A store that leaves the set of the page loses what it loaded (SPEC-0004, P19).
  useEffect(() => model.reads.retain(layoutKey.split(" ")), [model, layoutKey]);

  // The GET of a definition that the store of definitions does not give, from an effect, never from a render
  // (SPEC-0010, "The reads"; SPEC-0004, P3).
  useEffect(() => {
    model.definitions.request(
      referencesKey
        .split(" ")
        .filter((id) => id !== "")
        .map((id) => ({ group: id.slice(0, id.lastIndexOf("/")), kind: id.slice(id.lastIndexOf("/") + 1) })),
    );
  }, [model, referencesKey, definitionsFailed]);

  // The model is evaluated again at the earliest time that a result names, and not at every tick.
  useEffect(() => {
    if (next === undefined) return undefined;

    const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next]);

  // The sorting of the columns (SPEC-0010, P13; SPEC-0004, P28): the Cluster column by its pair and the Replicas by
  // theirs, as the counters of the Clusters return arrays; a row whose marks of state show the spinner sorts after
  // every other.
  const sortingCallbacks = {
    name: (pool: MachinePool) => pool.getName(),
    namespace: (pool: MachinePool) => pool.getNs() ?? "",
    cluster: (pool: MachinePool) => [...(cellsOf(pool)?.cluster.sort ?? [])],
    replicas: (pool: MachinePool) => [...(cellsOf(pool)?.replicas.sort ?? [])],
    nodes: (pool: MachinePool) => cellsOf(pool)?.nodes.sort ?? PENDING_RANK,
    version: (pool: MachinePool) => ranks.get(cellsOf(pool)?.version.wanted ?? "") ?? PENDING_RANK,
    activity: (pool: MachinePool) => {
      const cells = cellsOf(pool);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (pool: MachinePool) => {
      const cells = cellsOf(pool);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.health.sort;
    },
    status: (pool: MachinePool) => cellsOf(pool)?.status.text ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (pool: MachinePool) => -pool.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no MachinePool at all (SPEC-0004,
  // P25); a filter by Cluster that keeps none of those that it read has the words of the Empty state.
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;
  const filterRead = filter.state === "cluster" ? namespaceRead(state, poolsKey, filter.namespace).state : "read";

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {notices.overList.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<MachinePool, MachinePoolApi>
        key={layoutKey}
        tableId={TABLE_ID}
        className={styles.list}
        store={poolAdapter}
        dependentStores={dependentAdapters}
        items={items}
        isReady={ready}
        // No selection and no menu in the rows, and no remove button of the host whatever its store holds selected
        // (SPEC-0001, A7; SPEC-0004, P19). The menu of each row is an empty cell, as the header always has one, so that
        // the columns of the rows line up with their heads; with no menu of the host registered, a right click opens
        // nothing. The own key `onRemove` holds undefined, which the layout spreads over its own. A click on a row
        // opens the details of the extension, never those of the host (SPEC-0004, P13, P15).
        isSelectable={false}
        renderItemMenu={() => null}
        addRemoveButtons={{ onRemove: undefined }}
        onDetails={(pool: MachinePool) => openDetails(pool.getNs() ?? "", pool.getName())}
        renderHeaderTitle={PAGE_TITLE}
        // The chip of the filter by Cluster after the filters of the host, the namespace filter among them (SPEC-0008,
        // P2), and the count of the header, which counts the rows that the list shows (SPEC-0004, P25). The values
        // come from the render: the host calls the customizer from its own (AGENTS.md, "Rules That Fail Silently").
        customizeHeader={
          header === "count" && chip === undefined
            ? undefined
            : ({ filters, info, ...placeholders }) => ({
                ...placeholders,
                filters:
                  chip === undefined ? (
                    filters
                  ) : (
                    <>
                      {filters}
                      {chip}
                    </>
                  ),
                info:
                  header === "count"
                    ? info
                    : replaceCount(
                        info,
                        header === "none" ? null : <span data-testid={`${PAGE_TEST_ID}-not-counted`}>not counted</span>,
                      ),
              })
        }
        // The default sort is the Cluster column, which orders by the Cluster and then the name (SPEC-0010, P13). With
        // no row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of
        // the Empty state (SPEC-0010, "The states that are not the happy one"), with the sentence on the feature gate
        // when no filter by Cluster is set, given to the host only then, so that its spinner shows before, and its own
        // words, with the reset of the filters and no word of the gate, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "cluster", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <FilterEmptyWords
                      filter={filter}
                      read={filterRead}
                      noun="MachinePools"
                      testIdPrefix={PAGE_TEST_ID}
                      classes={CLASSES}
                    >
                      <FeatureGate />
                    </FilterEmptyWords>
                  ),
                }
              : {}),
        }}
        // The fields of the host, the words of the cells, made at each call from the row, and the two texts of the
        // Nodes and of the provider IDs of the pool, joined once for each version of the pool (SPEC-0010, P13).
        searchFilters={[
          (pool: MachinePool) => pool.getSearchFields(),
          (pool: MachinePool) => [...(cellsOf(pool)?.search ?? [])],
          (pool: MachinePool) => [...model.searchLists.of(pool as unknown as KubeObjectData)],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(pool: MachinePool) => {
          const cells = cellsOf(pool);
          const namespace = pool.getNs() ?? "";

          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={pool.getName()} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-machine-pool={detailsAddressOf(namespace, pool.getName())}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(namespace, pool.getName());
                }}
              >
                {pool.getName()}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            cells === undefined ? null : (
              <ClusterView cell={cells.cluster} open={() => openCluster(namespace, cells.cluster.text)} />
            ),
            cells === undefined ? null : <ReplicasView cell={cells.replicas} />,
            cells === undefined ? null : <NodesView cell={cells.nodes} />,
            cells === undefined ? null : (
              <VersionView cell={cells.version} pending={cells.replicas.word === "pending"} />
            ),
            cells === undefined || cells.pending ? <Spinner /> : <ActivityView cell={cells.activity} />,
            cells === undefined || cells.pending ? <Spinner /> : <ConditionView cell={cells.health} />,
            cells === undefined || cells.pending ? <Spinner /> : <StatusView cell={cells.status} />,
            <KubeObjectAge object={pool} />,
          ];
        }}
      />
      {/* The details of this pull request show the MachinePool from the row of the page alone (SPEC-0010, "Pull
          requests", 1). */}
      <MachinePoolDetailsDrawer
        address={address}
        state={drawerState}
        extension={extension}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface MachinePoolsPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose error boundaries the
  // details take.
  readonly extension: Renderer.LensExtension;
}

// The page of the MachinePools: the list once the cluster serves them at v1beta2, else the state that says why not.
// The list is keyed by the identity of the store of MachinePools, so that a store that the host replaces starts a new
// list.
export const MachinePoolsPage = observer(({ params, extension }: MachinePoolsPageProps) => {
  const state = availability();
  const poolStore = state.state === "list" ? storeOfModel(MachinePool) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (poolStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <MachinePoolsList
      key={storeKey(poolStore)}
      poolStore={poolStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
