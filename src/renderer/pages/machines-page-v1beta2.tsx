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
// MachineHealthChecks, the owner kinds, the kinds of control plane that the Clusters read name, and the kinds of
// bootstrap object and of infrastructure machine that the Machines read name, each kind of a provider at the version
// of its contract through the definitions read by name (P8; SPEC-0004, P3); it holds the read of the providers as the
// page of the Clusters holds it (SPEC-0006, P20). It keys the layout by the set of its stores, and says what the host
// hands it of the reads in words, in the place of the rows or over the list (SPEC-0004, P25, P34).
// The rows and the indexes of the context of the model are computed once for each change of their inputs; the model is
// evaluated with the time of each render, and again at the earliest time that a result names. It is an `observer`, and
// follows when the host registers the API of Machines (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters. `details` holds `<namespace>/<name>` of the Machine whose details are open (SPEC-0004,
// P6): the list sets it, from a click on a row or on its name, which is a button that the keyboard reaches (SPEC-0004,
// P13), and closing the details clears it; the details are a drawer over the list (SPEC-0004, P15). `cluster` holds
// `<namespace>/<name>` of a Cluster (P2): the list then shows the Machines of that Cluster alone, under a chip in its
// header, a button that a click, Enter or Space removes, which clears the parameter; the details of a Cluster set it,
// as an address of the frame, so that Back gives the list of before. The page publishes its reads while it is mounted,
// for the panel of a Machine in the details of the host (P7; SPEC-0004, P16).
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx` (SPEC-0010, "Notes and deviations"): the head of
// a column, the four cases before the list, the chip of the filter by Cluster and the words of an empty filter, the
// customizer of the header, the model of the list and the effects of its reads, and the cells of the Cluster, of the
// activities and of the health. Which Machines are of a Cluster, `src/common/views/cluster-filter.ts` says
// (SPEC-0009, P5).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { versionRanks } from "../../common/views/cluster-cells";
import { listedOf } from "../../common/views/cluster-filter";
import { machineRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { rowCells } from "../../common/views/machine-cells";
import { isListReady, isLoaded, listNotices, namespaceRead } from "../../common/views/read-state";
import { treeParams } from "../../common/views/tree-address";
import { MACHINE_WORDS } from "../../common/views/words";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Machine } from "../api/machine/machine-v1beta2";
import { MarkNote, MarksCell, MarkView } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MachineDetailsDrawer } from "../details/machine-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { storeKey, storesKey } from "../reads/page-reads";
import { clustersKind, machinePageKinds, machinesKind, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK, providerObjectsOf } from "./clusters-page-v1beta2";
import {
  ActivityCellView,
  ClusterCellView,
  ClusterChip,
  head as columnHead,
  FilterEmptyWords,
  HealthCellView,
  headerWith,
  KindListModel,
  kindAvailability,
  kindAvailabilityWords,
  nextChangeOf,
  PageState,
  SEARCH,
  useKindListReads,
} from "./kind-list";
import styles from "./machines-page.module.scss";
import { CLUSTERS_PAGE, TREE_PAGE } from "./page-ids";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { ClusterObject, MachineObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { MachineRowCells } from "../../common/views/machine-cells";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { MachineApi } from "../api/machine/machine-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { DefinitionReads } from "../reads/definitions";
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

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, "capi-machines-head");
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

// Whether the cluster serves Machines at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
export function availability(): Availability {
  return kindAvailability(Machine.kind, MACHINE_DEFINITION);
}

// What a state before the list says (SPEC-0004, P20), for the kind Machine.
export function availabilityWords(state: Exclude<Availability, { state: "list" }>): ReactNode {
  return kindAvailabilityWords(state, Machine.kind, "Machines");
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  chip: styles.chip,
  chipText: styles.chipText,
  nameButton: styles.nameButton,
  link: styles.link,
};

// The prefix of the test ids of the page, and that of the cells of a row, for the same parts.
const PAGE_TEST_ID = "capi-machines";
const CELL_TEST_ID = "capi-machine";

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={availabilityWords(state)}
      testIdPrefix="capi-machines"
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The Machines of the page as the context holds them: the items of their store, under the key of its reads.
function machinesOf(machineStore: PageStore): KindObjects<MachineObject> {
  return { key: storeKey(machineStore), items: machineStore.items as unknown as readonly MachineObject[] };
}

// The context of the page (SPEC-0008, "What the view reads"). The model of a Machine takes the Clusters and the
// MachineHealthChecks of the namespaces read, and the read of the providers (SPEC-0003, "What it takes and returns").
// The details of a Machine read the rest: the Machines of the page, for the control plane Machines that its Cluster
// has left (P6), the owner kinds, for the owner of the section Place, and the kinds of control plane that the Clusters
// read name, for the owner of a control plane Machine, the threshold of its certificates (P5) and the causes that skip
// the stages of a deletion (P6). The ClusterClasses, which neither reads, are given as not served, so that the indexes
// build nothing of them.
export function contextObjectsOf(
  reads: ReadsState,
  kinds: MachinePageKinds,
  machines: KindObjects<MachineObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines,
    machineSets: objectsOf(kinds.owners.machineSets),
    machineDeployments: objectsOf(kinds.owners.machineDeployments),
    machinePools: objectsOf(kinds.owners.machinePools),
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: providerObjectsOf(kinds.controlPlanes),
  };
}

// What the page keeps for its mount (`kind-list.tsx`), with the Clusters whose control planes it reads and what it reads
// beside its rows.
export class MachineListModel extends KindListModel<Machine> {
  // The store of the Machines, and the key of its reads.
  get machineStore(): PageStore {
    return this.store;
  }

  get machinesKey(): string {
    return this.key;
  }

  // The Clusters of the namespaces that the page has loaded, whose control plane references name the kinds of control
  // plane that the page reads (SPEC-0004, P3, P19).
  clustersRead(): readonly ClusterObject[] {
    const store = storeOfModel(Cluster);

    if (store === undefined) return [];

    const key = storeKey(store);

    return (store.items as unknown as Cluster[]).filter((cluster) =>
      isLoaded(this.reads.state, key, cluster.getNs() ?? ""),
    ) as unknown as readonly ClusterObject[];
  }

  // What the page reads beside its rows, from every Machine that it read, whatever the filter by Cluster shows of them,
  // so that the filter changes no store of the layout. It is read in the render: the host makes the store of a kind of
  // a definition when it is first asked for it, which a derivation of mobx may not do.
  kinds(): MachinePageKinds {
    return machinePageKinds(this.items, this.clustersRead(), this.machineStore, this.definitions);
  }
}

// The reads of the page, as the details of a Machine take them when the page reads its namespace: the drawer of the
// page, and the panel in the details of the host while the page is mounted (P7; SPEC-0004, P16, P31). Beside the
// members of every source, it gives the Machines of the page and the objects of the kinds of P8, by `group/kind`, which
// the links of the sections Bootstrap and Infrastructure take (SPEC-0004, P18).
export class MachinePageSource implements ClusterSource {
  readonly #model: MachineListModel;

  constructor(model: MachineListModel) {
    this.#model = model;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  clusters(): KindObjects<ClusterObject> {
    const store = storeOfModel(Cluster);

    return store === undefined ? NONE : objectsOf(clustersKind(store, "clusters"));
  }

  machines(): KindObjects<MachineObject> {
    return machinesOf(this.#model.machineStore);
  }

  providerObjects(): ReadonlyMap<string, ProviderKindObjects> {
    return providerObjectsOf(this.#model.kinds().objects);
  }

  objects(): ContextObjects {
    return contextObjectsOf(this.reads, this.#model.kinds(), this.machines());
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  kinds(): (KindDescriptor & { readonly key: string })[] {
    const { machineStore, machinesKey } = this.#model;

    return [{ ...machinesKind(machineStore), key: machinesKey }, ...noticeKindsOf(this.#model.kinds(), machineStore)];
  }
}

// The Node of a Machine, with the mark Gone once the Node was deleted (SPEC-0001, R2.44), in the tone of an error, the
// tone of the health that it makes (decided while implementing, under the delegation for M2); N/A with why. The mark
// stands before the name, which is its note, as the marks of every cell stand before its notes (DESIGN.md, "The status
// model in lists and details"): a cell of marks hides from the first part that its column does not hold, and the name
// of a Node is longer than its column in all but the widest windows, so that a mark after it would never show.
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
      <MarkView mark={{ word: MACHINE_WORDS.gone, tone: "error" }} data-testid="capi-machine-node-gone" />
      <MarkNote>{cell.text}</MarkNote>
    </MarksCell>
  );
}

// The Version of a Machine (P4): the version wanted, both when the kubelet reports another, and the mark of UpToDate,
// before the versions, which are its note, so that the column, which holds one version, never cuts the mark off.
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
      <MarkView mark={cell.mark} data-testid="capi-machine-version-mark" />
      <MarkNote>{cell.text}</MarkNote>
    </MarksCell>
  );
}

// The health, and N/A for a deleting Machine, with the stage of its deletion (SPEC-0008, "The list").
function ConditionView({ cell }: { cell: MachineRowCells["health"] }) {
  const stage = cell.deletingStage === undefined ? "" : `, at the stage ${cell.deletingStage}`;

  return (
    <HealthCellView
      cell={cell}
      none={cell.none === "deleting" ? `No health: the Machine is deleting${stage}` : "No health"}
      cellTestId={CELL_TEST_ID}
    />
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

// The parameters of the page, as the host gives them: the address of the details (SPEC-0004, P6), and the address of
// the Cluster of the filter (P2).
type DetailsParam = Renderer.Navigation.PageParam<string>;
type ClusterParam = Renderer.Navigation.PageParam<string>;

interface MachinesListProps {
  readonly machineStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the Machines, from the store of the host for Machines at v1beta2.
const MachinesList = observer(({ machineStore, details, cluster, extension }: MachinesListProps) => {
  const [model] = useState(() => new MachineListModel(machineStore));
  const [source] = useState(() => new MachinePageSource(model));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const machinesKey = model.machinesKey;
  // Every Machine that the page read, and those that the list shows, which the filter by Cluster keeps (P2).
  const read = model.items;
  const filterValue = cluster?.get();
  // Keyed on the array that the model computes anew for each change of the Machines or of the reads, never on the array
  // of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const [filter, items] = useMemo(() => {
    const address = parseDetailsAddress(filterValue);

    return [address, listedOf(read, address)] as const;
  }, [read, filterValue]);

  model.shows(items.length);

  const kinds = model.kinds();
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const machineAdapter = model.reads.adapterOf(machineStore as unknown as HostStore<Machine>);
  const dependentAdapters = stores
    .filter((store) => store !== machineStore)
    .map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds, machinesOf(machineStore)));
  const now = Date.now();

  model.memo.sweep();

  // A row for every Machine that the list shows: under the filter by Cluster the others are not evaluated, and set no
  // timer of the page. The details of a Machine evaluate their own, whatever the filter shows
  // (`src/renderer/details/machine-details.tsx`).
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
    read.length,
    providersObjects(),
  );
  // Not ready while a load of the Machines runs and the list shows no row, so that the words of the Empty state never
  // come before the Machines that a running load may bring (SPEC-0004, P19).
  const ready = isListReady(state, machinesKey, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // The details of a Cluster, on the page of the Clusters, from the Cluster column (SPEC-0004, P6).
  const openCluster = (namespace: string, name: string) =>
    void extension.navigate(CLUSTERS_PAGE, { details: detailsAddressOf(namespace, name) });
  const openTree = (namespace: string, name: string, node?: string) =>
    void extension.navigate(TREE_PAGE, treeParams(namespace, name, node));
  // The filter by a Cluster, through the parameter of the page, as the details set theirs: an entry of the history of
  // the frame (P2).
  const openMachines = (namespace: string, name: string) => cluster?.set(detailsAddressOf(namespace, name));
  // The page of another kind with the filter by a Cluster (SPEC-0009, P5), which nothing in the details of a Machine
  // opens: the host of a view names every way whatever the view uses of them.
  const openList: ViewHost["openList"] = (page, namespace, name) =>
    void extension.navigate(page, { cluster: detailsAddressOf(namespace, name) });
  const host: ViewHost = { openCluster, openTree, openMachine: openDetails, openMachines, openList };
  // Removing the chip clears the parameter, an entry of the history of the frame as the filter of the overview is
  // (P2; SPEC-0006, P2). The chip leaves with it: when it held the focus, the search of the layout, the control after
  // it in the header, takes it, so that the keyboard stays where it was.
  const removeFilter = (focused: boolean) => {
    cluster?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chip =
    filter.state === "closed" ? undefined : (
      <ClusterChip
        cluster={filter.state === "cluster" ? filter.name : filter.value}
        onRemove={removeFilter}
        testId="capi-machines-cluster-chip"
        classes={CLASSES}
      />
    );
  // The name of a Machine in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine]") ?? [];

    [...names].find((name) => name.dataset.capiMachine === value)?.focus();
  };

  useKindListReads(model, {
    layoutKey,
    referenceIds,
    next: nextChangeOf(
      [...rows.values()].map(({ row }) => row.status),
      now,
    ),
  });

  // The reads of the page, for the panel of a Machine in the details of the host, while the page is mounted (P7;
  // SPEC-0004, P16).
  useEffect(() => publishPageSource(source), [source]);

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

  // A notice of the reads stands in the place of the rows only when the page read no Machine at all (SPEC-0004, P25);
  // a filter by Cluster that keeps none of those that it read has the words of the Empty state.
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;
  const filterRead = filter.state === "cluster" ? namespaceRead(state, machinesKey, filter.namespace).state : "read";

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
        // The chip of the filter by Cluster, and the count of the rows that the list shows (P2; SPEC-0004, P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Cluster column, which orders by the Cluster, the Role and then the name (P3). With no
        // row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of
        // the Empty state (SPEC-0008, "The states that are not the happy one"), with the filter of P2 those of its
        // Cluster, given to the host only then, so that its spinner shows before, and its own words, with the reset of
        // the filters, when a search matches no row.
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
                      noun="Machines"
                      testIdPrefix="capi-machines"
                      classes={CLASSES}
                    />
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
              <ClusterCellView
                cell={cells.cluster}
                open={() => openCluster(namespace, cells.cluster.text)}
                cellTestId={CELL_TEST_ID}
                classes={CLASSES}
              />
            ),
            cells === undefined ? null : (
              <WithTooltip tooltip={cells.role.text} expandable={false} data-testid="capi-machine-role">
                {cells.role.text}
              </WithTooltip>
            ),
            cells === undefined ? null : <NodeView cell={cells.node} />,
            cells === undefined ? null : <VersionView cell={cells.version} />,
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />
            ),
            cells === undefined || cells.pending ? <Spinner /> : <ConditionView cell={cells.health} />,
            cells === undefined ? null : <StatusView cell={cells.status} />,
            <KubeObjectAge object={machine} />,
          ];
        }}
      />
      {/* The details take the reads of the page when it reads the namespace of their Machine, and stores of their own
          otherwise (P7). */}
      <MachineDetailsDrawer
        address={address}
        page={source}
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
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (machineStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <MachinesList
      key={storeKey(machineStore)}
      machineStore={machineStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
