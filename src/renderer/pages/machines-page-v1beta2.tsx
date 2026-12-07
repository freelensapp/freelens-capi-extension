/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the Machines at v1beta2 (SPEC-0008, "The page and its sidebar entry", "The list", "The reads", "The
// states that are not the happy one"): the list layout of the host, with no selection, no menu and no remove button of
// the host, whose rows are the Machines of the namespaces that the page has loaded, each with the marks that the status
// model of SPEC-0003 gives it, made by the cells of `machine-cells.ts` from a row that `machineRowOf` computes.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves Machines at v1beta2 (SPEC-0004, P20). It reads its stores through the subscription of the layout
// (SPEC-0004, P19), each through one adapter of the page: the Machines, and as dependent stores the Clusters, the
// MachineHealthChecks and the kinds of bootstrap object and of infrastructure machine that the listed Machines name,
// each at the version of its contract through the definitions read by name (P8; SPEC-0004, P3); it holds the read of
// the providers as the page of the Clusters holds it (SPEC-0006, P20). It keys the layout by the set of its stores, and
// says what the host hands it of the reads in words, in the place of the rows or over the list (SPEC-0004, P25, P34).
// The rows and the indexes of the context of the model are computed once for each change of their inputs; the model is
// evaluated with the time of each render, and again at the earliest time that a result names. It is an `observer`, and
// follows when the host registers the API of Machines (AGENTS.md, "Rules That Fail Silently").
//
// The page has one parameter, `details`, which holds `<namespace>/<name>` of the Machine whose details are open
// (SPEC-0004, P6): the list sets it, from a click on a row or on its name, which is a button that the keyboard reaches
// (SPEC-0004, P13), and closing the details clears it. The details are the minimal drawer of the first pull request,
// over the list (SPEC-0004, P15), from the rows of the page alone; the parameter `cluster` of P2 and the stores of P7
// come with the second pull request.

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { availabilityOf, CLUSTER_GROUP } from "../../common/views/availability";
import { versionRanks } from "../../common/views/cluster-cells";
import { contextVersions, indexContext, machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { rowCells } from "../../common/views/machine-cells";
import { isListReady, isLoaded, listNotices } from "../../common/views/read-state";
import { treeParams } from "../../common/views/tree-address";
import { MACHINE_WORDS } from "../../common/views/words";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Machine } from "../api/machine/machine-v1beta2";
import { Instant, MarkLine, MarksCell, MarkView, ReadOnce } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MachineDetailsDrawer, machineDrawerStateOf } from "../details/machine-details-drawer";
import { DefinitionReads } from "../reads/definitions";
import { frameContextOf } from "../reads/frame-context";
import { PageReads, storeKey, storesKey } from "../reads/page-reads";
import { machinePageKinds, machinesKind, storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK, replaceCount } from "./clusters-page-v1beta2";
import styles from "./machines-page.module.scss";
import { CLUSTERS_PAGE, TREE_PAGE } from "./page-ids";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, KindObjects, MachineRow } from "../../common/views/context";
import type { MachineRowCells } from "../../common/views/machine-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { MachineApi } from "../api/machine/machine-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { MachinePageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachinesTable";

export const PAGE_TITLE = Machine.crd.title;

// The definition of Machines, by its name (SPEC-0001, A2).
const MACHINE_DEFINITION = "machines.cluster.x-k8s.io";

// The title of a column, in a flat badge of the host that never expands, as the content of a cell is: a title that its
// column does not hold is cut by the badge with an ellipsis, and the tooltip of the badge carries it whole.
function head(title: string) {
  return (
    <WithTooltip expandable={false} data-testid="capi-machines-head">
      {title}
    </WithTooltip>
  );
}

// The columns, in this order (SPEC-0008, "The list"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Role"), id: "role", sortBy: "role", className: styles.role },
  { title: head("Node"), id: "node", sortBy: "node", className: styles.node },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// The versions of the group of Cluster API at which the host registered an API of Machines, from its registry, which
// sends no request (SPEC-0004, P20).
function machineVersions(): string[] {
  const versions: string[] = [];

  Renderer.K8sApi.apiManager.getApi((api) => {
    const apiVersion = api.apiVersionWithGroup ?? "";

    if (api.kind === Machine.kind && apiVersion.startsWith(`${CLUSTER_GROUP}/`)) {
      versions.push(apiVersion.slice(CLUSTER_GROUP.length + 1));
    }
    return false;
  });
  return versions;
}

export function availability(): Availability {
  const store = Renderer.K8sApi.crdStore;

  return availabilityOf({
    definitions: store.failedLoading ? "failed" : store.isLoaded ? "loaded" : "loading",
    hasClusterDefinition: store.items.some((definition) => definition.getName() === MACHINE_DEFINITION),
    clusterVersions: machineVersions(),
  });
}

// What a state before the list says (SPEC-0004, P20), for the kind Machine.
export function availabilityWords(state: Exclude<Availability, { state: "list" }>): ReactNode {
  switch (state.state) {
    case "checking":
      return "Checking whether this cluster serves Cluster API";
    case "not-installed":
      return (
        <>
          Cluster API is not installed in this cluster: it serves no Machine at <code>cluster.x-k8s.io/v1beta2</code>
        </>
      );
    case "older":
      return (
        <>
          This cluster serves Machines at {state.versions.join(", ")} alone, which this extension does not read: it
          reads <code>cluster.x-k8s.io/v1beta2</code>, which came with Cluster API v1.11
        </>
      );
  }
}

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function PageState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  return (
    <div className={styles.page} data-testid="capi-machines-page">
      <h5 className={styles.title}>{PAGE_TITLE}</h5>
      <div className={styles.state} role="status" data-testid={`capi-machines-${state.state}`}>
        {availabilityWords(state)}
      </div>
    </div>
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the model for the Machines of the page (SPEC-0003, "What it takes and returns"): the Clusters and
// the MachineHealthChecks of the namespaces read, and the read of the providers; the kinds that the model of a Machine
// does not take are given as not served, so that the indexes build nothing of them.
export function contextObjectsOf(reads: ReadsState, kinds: MachinePageKinds): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: NONE,
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// What the page keeps for its mount: the reads of its stores, the definitions it read, the results of the model, and
// the indexes of the context of the model, computed once for each change of their inputs.
export class MachineListModel {
  readonly reads: PageReads;
  readonly definitions = new DefinitionReads();
  readonly memo = new StatusMemo();
  readonly machineStore: PageStore;
  readonly machinesKey: string;
  #index: { readonly reads: ReadsState; readonly versions: string; readonly index: ContextIndex } | undefined;

  // The Machines of the namespaces that the page has loaded: the rows of the list (SPEC-0004, P19).
  readonly #items = computed(() =>
    (this.machineStore.items as Machine[]).filter((machine) =>
      isLoaded(this.reads.state, this.machinesKey, machine.getNs() ?? ""),
    ),
  );

  constructor(machineStore: PageStore) {
    this.machineStore = machineStore;
    this.machinesKey = storeKey(machineStore);
    // The context of the frame, from the one store that the frame builds for it (SPEC-0004, P34): with the API of
    // Clusters when the host registered it, as the page of the Clusters builds it, else with that of Machines, of
    // which the store reads nothing but its `context`. The header of the layout counts the rows that the page gives it.
    this.reads = new PageReads(
      frameContextOf((storeOfModel(Cluster) ?? machineStore).api as ClusterApi),
      () => this.items.length,
    );
  }

  get items(): Machine[] {
    return this.#items.get();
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

// The Cluster of a Machine (SPEC-0008, "The list", Cluster): a link to its details on the page of the Clusters when
// the view read it (SPEC-0004, P6), else text, with why in the tooltip (SPEC-0004, P18).
function ClusterView({ cell, open }: { cell: MachineRowCells["cluster"]; open: () => void }) {
  return (
    <WithTooltip tooltip={cell.tooltip} expandable={false} data-testid="capi-machine-cluster">
      {cell.link ? (
        <button
          type="button"
          className={`${styles.nameButton} ${styles.link}`}
          data-testid="capi-machine-cluster-link"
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

// The Node of a Machine, with the mark Gone once the Node was deleted (SPEC-0001, R2.44), in the tone of an error, the
// tone of the health that it makes (decided while implementing, under the delegation for M2); N/A with why.
function NodeView({ cell }: { cell: MachineRowCells["node"] }) {
  const tooltip =
    cell.tooltip.length === 0 ? cell.text : <div className={styles.tooltip}>{cell.tooltip.join("\n")}</div>;

  if (!cell.gone) {
    return (
      <WithTooltip tooltip={tooltip} expandable={false} data-testid="capi-machine-node">
        {cell.text}
      </WithTooltip>
    );
  }
  return (
    <MarksCell tooltip={tooltip} data-testid="capi-machine-node">
      <span>{cell.text}</span>
      <MarkView mark={{ word: MACHINE_WORDS.gone, tone: "error" }} data-testid="capi-machine-node-gone" />
    </MarksCell>
  );
}

// The Version of a Machine (P4): the version wanted, both when the kubelet reports another, and the mark of UpToDate.
function VersionView({ cell }: { cell: MachineRowCells["version"] }) {
  const tooltip = <div className={styles.tooltip}>{cell.tooltip.join("\n")}</div>;

  if (cell.mark === undefined) {
    return (
      <WithTooltip tooltip={tooltip} expandable={false} data-testid="capi-machine-version">
        {cell.text}
      </WithTooltip>
    );
  }
  return (
    <MarksCell tooltip={tooltip} data-testid="capi-machine-version">
      <span>{cell.text}</span>
      <MarkView mark={cell.mark} data-testid="capi-machine-version-mark" />
    </MarksCell>
  );
}

// The activities, on one line, with every activity, its state and its duration in the tooltip of the cell.
function ActivityView({ cell }: { cell: MachineRowCells["activity"] }) {
  return (
    <MarksCell
      tooltip={cell.marks.map((mark, index) => <MarkLine key={`${mark.word}-${index}`} mark={mark} />)}
      data-testid="capi-machine-activities"
    >
      {cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid="capi-machine-activity" />
      ))}
    </MarksCell>
  );
}

// The health, on one line, with the word stale, and all of it in the tooltip of the cell, each cause of stale with
// when it began (SPEC-0004, P12); N/A for a deleting Machine, with the stage of its deletion (SPEC-0008, "The list").
function ConditionView({ cell }: { cell: MachineRowCells["health"] }) {
  if (cell.mark === undefined) {
    const stage = cell.deletingStage === undefined ? "" : `, at the stage ${cell.deletingStage}`;

    return (
      <WithTooltip
        tooltip={cell.none === "deleting" ? `No health: the Machine is deleting${stage}` : "No health"}
        expandable={false}
        data-testid="capi-machine-health"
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
    </>
  );

  return (
    <MarksCell tooltip={tooltip} data-testid="capi-machine-condition">
      <MarkView mark={cell.mark} data-testid="capi-machine-health" />
      {cell.stale.length === 0 ? null : (
        <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-machine-stale" />
      )}
    </MarksCell>
  );
}

// The Status of a Machine: the headline of the message of `Ready` (SPEC-0004, P11), the whole message in the tooltip;
// N/A, with "not written yet" in the tooltip, while the Machine has no `Ready` (SPEC-0008, "The list").
function StatusView({ cell }: { cell: MachineRowCells["status"] }) {
  const tooltip = cell.reported ? (
    <div className={styles.tooltip}>
      {cell.lines.length === 0
        ? cell.text
        : cell.lines.map((line, index) => (
            <div key={`line-${index}`} style={{ paddingLeft: `${line.indentation / 2}em` }}>
              {line.text}
            </div>
          ))}
    </div>
  ) : (
    "Ready is not written yet"
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid="capi-machine-status">
      {cell.text}
    </WithTooltip>
  );
}

// The parameter of the page that holds the address of the details (SPEC-0004, P6), as the host gives it.
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface MachinesListProps {
  readonly machineStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the Machines, from the store of the host for Machines at v1beta2.
const MachinesList = observer(({ machineStore, details, extension }: MachinesListProps) => {
  const [model] = useState(() => new MachineListModel(machineStore));
  const [, setTick] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const machinesKey = model.machinesKey;
  const items = model.items;
  const kinds = machinePageKinds(items, machineStore, model.definitions);
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const referencesKey = referenceIds.join(" ");
  const machineAdapter = model.reads.adapterOf(machineStore as unknown as HostStore<Machine>);
  const dependentAdapters = stores
    .filter((store) => store !== machineStore)
    .map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds));
  const now = Date.now();

  model.memo.sweep();

  const rows = new Map(
    items.map((machine) => {
      const row = machineRowOf(index, machine, now, model.memo);

      return [machine.getId(), { row, cells: rowCells(row) }] as const;
    }),
  );
  const ranks = versionRanks([...rows.values()].map(({ cells }) => cells.version.wanted ?? ""));
  const cellsOf = (machine: Machine): MachineRowCells | undefined => rows.get(machine.getId())?.cells;
  const notices = listNotices(
    state,
    { ...machinesKind(machineStore), key: machinesKey },
    noticeKindsOf(kinds, machineStore),
    items.length,
    providersObjects(),
  );
  const ready = isListReady(state, machinesKey, items.length);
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
  const openTree = (namespace: string, name: string, node?: string) =>
    void extension.navigate(TREE_PAGE, treeParams(namespace, name, node));
  const host: ViewHost = { extension, openCluster, openTree };
  // The name of a Machine in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine]") ?? [];

    [...names].find((name) => name.dataset.capiMachine === value)?.focus();
  };
  // The rows and the objects by their address, for the details (SPEC-0004, P6).
  const rowsByAddress = new Map<string, MachineRow>();
  const objectsByAddress = new Map<string, Machine>();

  for (const machine of items) {
    const found = rows.get(machine.getId());
    const key = detailsAddressOf(machine.getNs() ?? "", machine.getName());

    if (found !== undefined) {
      rowsByAddress.set(key, found.row);
      objectsByAddress.set(key, machine);
    }
  }

  const drawer = machineDrawerStateOf(address, state, machinesKey, rowsByAddress, objectsByAddress);

  useEffect(() => model.reads.followFilter(), [model]);

  // The read of the providers, which every view of the frame holds while it is mounted (SPEC-0006, P20).
  useEffect(() => holdProvidersRead(), []);

  // A store that leaves the set of the page loses what it loaded (SPEC-0004, P19).
  useEffect(() => model.reads.retain(layoutKey.split(" ")), [model, layoutKey]);

  // The GET of a definition that the store of definitions does not give, from an effect, never from a render (P8;
  // SPEC-0004, P3).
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

  // The sorting of the columns (P3; SPEC-0004, P28): the Cluster column by its triple, as the counters of the Clusters
  // return arrays; a row whose marks of state show the spinner sorts after every other.
  const sortingCallbacks = {
    name: (machine: Machine) => machine.getName(),
    namespace: (machine: Machine) => machine.getNs() ?? "",
    cluster: (machine: Machine) => [...(cellsOf(machine)?.cluster.sort ?? [])],
    role: (machine: Machine) => cellsOf(machine)?.role.sort ?? PENDING_RANK,
    node: (machine: Machine) => cellsOf(machine)?.node.sort ?? "",
    version: (machine: Machine) => ranks.get(cellsOf(machine)?.version.wanted ?? "") ?? PENDING_RANK,
    activity: (machine: Machine) => {
      const cells = cellsOf(machine);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (machine: Machine) => {
      const cells = cellsOf(machine);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.health.sort;
    },
    status: (machine: Machine) => cellsOf(machine)?.status.text ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (machine: Machine) => -machine.getCreationTimestamp(),
  };

  const inPlaceOfRows = ready && items.length === 0 ? notices.inPlaceOfRows : undefined;

  return (
    <div className={styles.page} data-testid="capi-machines-page" ref={root}>
      {notices.overList.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<Machine, MachineApi>
        key={layoutKey}
        tableId={TABLE_ID}
        className={styles.list}
        store={machineAdapter}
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
        onDetails={(machine: Machine) => openDetails(machine.getNs() ?? "", machine.getName())}
        renderHeaderTitle={PAGE_TITLE}
        customizeHeader={
          header === "count"
            ? undefined
            : ({ info, ...placeholders }) => ({
                ...placeholders,
                info: replaceCount(
                  info,
                  header === "none" ? null : <span data-testid="capi-machines-not-counted">not counted</span>,
                ),
              })
        }
        // The default sort is the Cluster column, which orders by the Cluster, the Role and then the name (P3). With no
        // row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of
        // the Empty state (SPEC-0008, "The states that are not the happy one"), given to the host only then, so that
        // its spinner shows before, and its own words, with the reset of the filters, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "cluster", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <div className={styles.state} role="status" data-testid="capi-machines-empty">
                      No Machines in the selected namespaces
                    </div>
                  ),
                }
              : {}),
        }}
        searchFilters={[
          (machine: Machine) => machine.getSearchFields(),
          (machine: Machine) => [...(cellsOf(machine)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(machine: Machine) => {
          const cells = cellsOf(machine);
          const namespace = machine.getNs() ?? "";

          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={machine.getName()} expandable={false} data-testid="capi-machine-name">
              <button
                type="button"
                className={styles.nameButton}
                data-capi-machine={detailsAddressOf(namespace, machine.getName())}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(namespace, machine.getName());
                }}
              >
                {machine.getName()}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            cells === undefined ? null : (
              <ClusterView cell={cells.cluster} open={() => openCluster(namespace, cells.cluster.text)} />
            ),
            cells === undefined ? null : (
              <WithTooltip tooltip={cells.role.text} expandable={false} data-testid="capi-machine-role">
                {cells.role.text}
              </WithTooltip>
            ),
            cells === undefined ? null : <NodeView cell={cells.node} />,
            cells === undefined ? null : <VersionView cell={cells.version} />,
            cells === undefined || cells.pending ? <Spinner /> : <ActivityView cell={cells.activity} />,
            cells === undefined || cells.pending ? <Spinner /> : <ConditionView cell={cells.health} />,
            cells === undefined ? null : <StatusView cell={cells.status} />,
            <KubeObjectAge object={machine} />,
          ];
        }}
      />
      <MachineDetailsDrawer
        address={address}
        state={drawer}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface MachinesPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose error boundaries the
  // details take.
  readonly extension: Renderer.LensExtension;
}

// The page of the Machines: the list once the cluster serves them at v1beta2, else the state that says why not. The
// list is keyed by the identity of the store of Machines, so that a store that the host replaces starts a new list.
export const MachinesPage = observer(({ params, extension }: MachinesPageProps) => {
  const state = availability();
  const machineStore = state.state === "list" ? storeOfModel(Machine) : undefined;
  const details = params.details as DetailsParam | undefined;

  if (state.state !== "list") return <PageState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (machineStore === undefined) return <PageState availability={{ state: "checking" }} />;
  return (
    <MachinesList key={storeKey(machineStore)} machineStore={machineStore} details={details} extension={extension} />
  );
});
