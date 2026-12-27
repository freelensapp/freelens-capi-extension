/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the ClusterResourceSets (SPEC-0014, "Which kind gets what", P1 and P2; "The list of the
// ClusterResourceSets", P3): the list layout of the host, without the selection, the menus and the remove button of the
// host, whose rows are the sets of the namespaces that the page has loaded, each with the Clusters that it reaches and
// what it applied to them, with the resources that it names, by their kind and their name, and with the marks that the
// status model of SPEC-0003 gives it, made by the cells of `cluster-resource-set-cells.ts` from a row that
// `clusterResourceSetRowOf` computes.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves ClusterResourceSets at `v1beta2` (SPEC-0004, P20). The store of the layout is that of the sets, and
// the Clusters and the ClusterResourceSetBindings, which say what a set reaches and what it applied (P5), are its
// dependent stores. The page reads them through the subscription of the layout (SPEC-0004, P19), each through one
// adapter, within the budget of the watches of a page, holds the read of the providers as the page of the Clusters holds
// it (SPEC-0006, P20), and says what the host hands it of the reads in words, in the place of the rows or over the list
// (SPEC-0004, P25, P34). It reads no Secret and no ConfigMap that a set names, no MachineHealthCheck, which no rule of
// the model of a set takes, and no KubeadmConfig ("Safety"). It is an `observer`, and follows when the host registers
// the API of a kind that it reads (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters: `cluster`, the address of the Cluster whose sets alone the list shows, with its chip in
// the header of the list (P3; SPEC-0008, P2), and `details`, the address of the set whose details are open over the list
// (SPEC-0004, P6). No field of a set names a Cluster: what the list shows under the chip rests on the two kinds that it
// joins, and the page says what it goes without when one of them, or both, could not be read (`add-on-filter.ts`). The
// details take the reads of the page, which it publishes while it is mounted, for the panel of a set in the details of
// the host too, or stores of their own for a set outside the namespaces of the filter (P4).
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx`.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useMemo, useRef, useState } from "react";
import { chipNoticeOf, listedSetsOf, neitherReadLines } from "../../common/views/add-on-filter";
import { rowCells } from "../../common/views/cluster-resource-set-cells";
import { clusterResourceSetRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { REPLICA_WORDS } from "../../common/views/words";
import { ClusterResourceSet } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import { NoticeView } from "../components/notice";
import { ClusterResourceSetDetailsDrawer } from "../details/cluster-resource-set-details-drawer";
import { storeKey, storesKey } from "../reads/page-reads";
import { clusterResourceSetPageKinds, clusterResourceSetsKind, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-resource-sets-page.module.scss";
import { noticeKindsOf, objectsOf, PENDING_RANK } from "./clusters-page-v1beta2";
import {
  ActivityCellView,
  ClusterChip,
  head as columnHead,
  FilterEmptyWords,
  HeadlineCellView,
  HealthCellView,
  headerWith,
  KindListModel,
  kindAvailability,
  kindAvailabilityWords,
  LinesCellView,
  PageState,
  SEARCH,
  useKindListReads,
} from "./kind-list";
import { ReplicaPageSource, replicaDetailsOf } from "./replica-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ClusterResourceSetObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ClusterResourceSetRowCells } from "../../common/views/cluster-resource-set-cells";
import type { ContextObjects, KindObjects } from "../../common/views/context";
import type { ReadsState } from "../../common/views/read-state";
import type { ClusterResourceSetApi } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import type { ClusterResourceSetSource } from "../details/cluster-resource-set-details";
import type { ClusterResourceSetPageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";
import type { NotListed } from "./kind-list";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort (SPEC-0014, P1; SPEC-0004, P5).
export const TABLE_ID = "clusterApiClusterResourceSetsTable";

// The title of the page and of its sidebar entry, "Cluster Resource Sets" (SPEC-0014, P1).
export const PAGE_TITLE = ClusterResourceSet.crd.title;

// The group of the ClusterResourceSets, and their definition, by its name (SPEC-0001, A2).
const GROUP = "addons.cluster.x-k8s.io";
const SET_DEFINITION = `clusterresourcesets.${GROUP}`;

// The plural of the kind, as the words of the page name it.
const NOUN = "ClusterResourceSets";

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-cluster-resource-sets";
const CELL_TEST_ID = "capi-cluster-resource-set";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (P2; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Clusters"), id: "clusters", sortBy: "clusters", className: styles.clusters },
  { title: head("Resources"), id: "resources", sortBy: "resources", className: styles.resources },
  { title: head("Strategy"), id: "strategy", sortBy: "strategy", className: styles.strategy },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves ClusterResourceSets at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
function availability(): Availability {
  return kindAvailability(ClusterResourceSet.kind, SET_DEFINITION, GROUP);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  tooltip: styles.tooltip,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20), with the group of
// the kind (SPEC-0014, P1).
function NotListedState({ availability: state }: { availability: NotListed }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, ClusterResourceSet.kind, NOUN, GROUP)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (SPEC-0014, "What the views read"). The model of a set takes its bindings, each with whether
// the set reaches its Cluster, and the read of the providers (SPEC-0003, "What it takes and returns"; SPEC-0014, P6).
// Every other kind, which the page does not read, is given as not served, so that the indexes build nothing of it.
function contextObjectsOf(
  reads: ReadsState,
  kinds: ClusterResourceSetPageKinds,
  sets: KindObjects<ClusterResourceSetObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: NONE,
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: NONE,
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
    addOns: { sets, bindings: objectsOf(kinds.bindings) },
  };
}

// The reads of the page (`ReplicaPageSource`), with the sets as its `clusterResourceSets`, by which a view of one set
// knows them.
class ClusterResourceSetPageSource
  extends ReplicaPageSource<ClusterResourceSet, ClusterResourceSetPageKinds>
  implements ClusterResourceSetSource
{
  constructor(model: KindListModel<ClusterResourceSet>) {
    super(model, {
      rowsKind: clusterResourceSetsKind,
      kindsOf: (_items, store) => clusterResourceSetPageKinds(store),
      contextOf: contextObjectsOf,
    });
  }

  clusterResourceSets(): KindObjects<ClusterResourceSetObject> {
    return this.rows();
  }
}

// The details over the list, over the reads of the page, which it publishes while it is mounted (P4; SPEC-0004, P31).
const ClusterResourceSetDetails = replicaDetailsOf(
  (model: KindListModel<ClusterResourceSet>) => new ClusterResourceSetPageSource(model),
  ClusterResourceSetDetailsDrawer,
);

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// The Clusters of a set (P2, P5), with what their number leaves out in the tooltip; the spinner of the host, never a
// number, until the Clusters and the bindings have answered.
function ClustersView({ cell }: { cell: ClusterResourceSetRowCells["clusters"] }) {
  if (cell.state === "pending") return <Spinner data-testid={cellId("clusters-pending")} />;
  return <LinesCellView cell={cell} testId={cellId("clusters")} classes={CLASSES} />;
}

// The words in the place of the rows under the chip of a Cluster when neither the Clusters nor the bindings of its
// namespace were read, with the permission that each read takes (P3).
function NeitherRead({ lines }: { lines: readonly string[] }) {
  return (
    <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-filter-neither`}>
      {lines.map((line) => (
        <div key={line}>{line}</div>
      ))}
    </div>
  );
}

// The two parameters of the page, as the host gives them: the address of the Cluster whose sets alone the list shows
// (P3; SPEC-0008, P2), and that of the details (SPEC-0004, P6).
type ClusterParam = Renderer.Navigation.PageParam<string>;
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface ClusterResourceSetsListProps {
  readonly setStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the ClusterResourceSets, from the store of the host for them at v1beta2.
const ClusterResourceSetsList = observer(({ setStore, details, cluster, extension }: ClusterResourceSetsListProps) => {
  const [model] = useState(() => new KindListModel<ClusterResourceSet>(setStore));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const { key } = model;
  // Every set that the page read, an array that the model computes anew for each change of the sets or of the reads,
  // never the array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const read = model.items;
  const kinds = clusterResourceSetPageKinds(setStore);
  const { stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const rowsAdapter = model.reads.adapterOf(setStore as unknown as HostStore<ClusterResourceSet>);
  const dependentAdapters = stores.filter((store) => store !== setStore).map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(
    contextObjectsOf(state, kinds, { key, items: setStore.items as unknown as readonly ClusterResourceSetObject[] }),
  );
  const filterValue = cluster?.get();
  // The sets that the list shows, which the filter by Cluster keeps (P3): it takes the index, since a set is of a
  // Cluster by its selector or by the binding of that Cluster, and by no field of its own.
  const [filter, listed, items] = useMemo(() => {
    const address = parseDetailsAddress(filterValue);
    const shown = listedSetsOf(read, address, index);

    return [address, shown, shown.items as readonly unknown[] as ClusterResourceSet[]] as const;
  }, [read, filterValue, index]);

  model.shows(items.length);

  const now = Date.now();

  model.memo.sweep();

  // A row for every set that the list shows: under the filter by Cluster the others are not evaluated.
  const rows = new Map(
    items.map((set) => {
      const row = clusterResourceSetRowOf(index, set, now, model.memo);

      return [set.getId(), { row, cells: rowCells(row) }] as const;
    }),
  );
  const cellsOf = (set: ClusterResourceSet): ClusterResourceSetRowCells | undefined => rows.get(set.getId())?.cells;
  const notices = listNotices(
    state,
    { ...clusterResourceSetsKind(setStore), key },
    noticeKindsOf(kinds, setStore),
    read.length,
    providersObjects(),
  );
  // How the sets of the namespace of the chip were read: what the page says of the Clusters and of the bindings under
  // the chip is of a namespace whose sets it read, and the words of the filter say the rest (`FilterEmptyWords`).
  const filterRead = filter.state === "cluster" ? namespaceRead(state, key, filter.namespace).state : "read";
  const chipped = filter.state === "cluster" && filterRead === "read" ? filter : undefined;
  const chipNotice = chipped === undefined ? undefined : chipNoticeOf(listed, chipped);
  const neither = chipped !== undefined && listed.state === "neither" ? neitherReadLines(chipped) : undefined;
  // Not ready while a load of the sets runs and the list shows no row, so that the words of the Empty state never come
  // before the sets that a running load may bring (SPEC-0004, P19), nor, under the chip, while the Clusters or the
  // bindings that tell its sets load (P3).
  const ready = isListReady(state, key, items.length) && listed.state !== "pending";
  // Under the chip no row is no zero when the Clusters or the bindings, which tell its sets, were not read: a set that
  // the page cannot tell may be of the Cluster (P3; SPEC-0004, P25).
  const untold = items.length === 0 && (neither !== undefined || chipNotice !== undefined);
  const header = !ready ? "none" : notices.notCounted || untold ? "not-counted" : "count";
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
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
      />
    );
  // The name of a set in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-cluster-resource-set]") ?? [];

    [...names].find((name) => name.dataset.capiClusterResourceSet === value)?.focus();
  };

  useKindListReads(model, {
    layoutKey,
    // A set names a Secret or a ConfigMap by its kind alone, and nothing that has a definition.
    referenceIds: [],
    next: nextChangeOf(
      [...rows.values()].map(({ row }) => row.status),
      now,
    ),
  });

  // The sorting of the columns (P2; SPEC-0004, P28): the namespace with the name, which the host compares element by
  // element; a row whose marks of state show the spinner sorts after every other.
  const sortingCallbacks = {
    name: (set: ClusterResourceSet) => set.getName(),
    namespace: (set: ClusterResourceSet) => [set.getNs() ?? "", set.getName()],
    clusters: (set: ClusterResourceSet) => cellsOf(set)?.clusters.sort ?? PENDING_RANK,
    resources: (set: ClusterResourceSet) => cellsOf(set)?.resources.sort ?? 0,
    strategy: (set: ClusterResourceSet) => cellsOf(set)?.strategy.sort ?? "",
    activity: (set: ClusterResourceSet) => {
      const cells = cellsOf(set);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (set: ClusterResourceSet) => {
      const cells = cellsOf(set);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.condition.sort;
    },
    status: (set: ClusterResourceSet) => cellsOf(set)?.status.sort ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (set: ClusterResourceSet) => -set.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no set at all (SPEC-0004, P25); a
  // filter by Cluster that keeps none of those that it read has the words of that filter.
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {notices.overList.length === 0 && chipNotice === undefined ? null : (
        <div className={styles.notices}>
          {/* What the rows under the chip go without, before what the page says of each kind (P3). */}
          {chipNotice === undefined ? null : <NoticeView notice={chipNotice} />}
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<ClusterResourceSet, ClusterResourceSetApi>
        key={layoutKey}
        tableId={TABLE_ID}
        className={styles.list}
        store={rowsAdapter}
        dependentStores={dependentAdapters}
        items={items}
        isReady={ready}
        // No selection and no menu in the rows, and no remove button of the host whatever its store holds selected
        // (SPEC-0001, A7; SPEC-0004, P19). The menu of each row is an empty cell, as the header always has one, so that
        // the columns of the rows line up with their heads. The own key `onRemove` holds undefined, which the layout
        // spreads over its own. A click on a row opens the details of the extension, never those of the host (SPEC-0004,
        // P13, P15).
        isSelectable={false}
        renderItemMenu={() => null}
        addRemoveButtons={{ onRemove: undefined }}
        onDetails={(set: ClusterResourceSet) => openDetails(set.getNs() ?? "", set.getName())}
        renderHeaderTitle={PAGE_TITLE}
        // The chip of the filter by Cluster, and the count of the rows that the list shows (SPEC-0008, P2; SPEC-0004,
        // P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Namespace column, each namespace by name (P2). With no row once the list is ready, a
        // notice stands in the place of the rows (SPEC-0004, P25), else the words of P3 when the page cannot tell the
        // sets of the Cluster, else those of the Empty state, given to the host only then, so that its spinner shows
        // before, and its own words, with the reset of the filters, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "namespace", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems:
                    neither !== undefined ? (
                      <NeitherRead lines={neither} />
                    ) : (
                      <FilterEmptyWords
                        filter={filter}
                        read={filterRead}
                        noun={NOUN}
                        testIdPrefix={PAGE_TEST_ID}
                        classes={CLASSES}
                      />
                    ),
                }
              : {}),
        }}
        // The fields of the host, and the words of the cells (P2), made at each call from the row.
        searchFilters={[
          (set: ClusterResourceSet) => set.getSearchFields(),
          (set: ClusterResourceSet) => [...(cellsOf(set)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(set: ClusterResourceSet) => {
          const cells = cellsOf(set);
          const namespace = set.getNs() ?? "";
          const name = set.getName();

          if (cells === undefined) return [];
          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-cluster-resource-set={detailsAddressOf(namespace, name)}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(namespace, name);
                }}
              >
                {name}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            <ClustersView cell={cells.clusters} />,
            <LinesCellView cell={cells.resources} testId={cellId("resources")} classes={CLASSES} />,
            <LinesCellView
              cell={{
                text: cells.strategy.text,
                tooltip: cells.strategy.tooltip === undefined ? [] : [cells.strategy.tooltip],
              }}
              testId={cellId("strategy")}
              classes={CLASSES}
            />,
            cells.pending ? <Spinner /> : <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />,
            cells.pending ? (
              <Spinner />
            ) : (
              <HealthCellView
                cell={cells.condition}
                none={
                  cells.condition.none === "deleting" ? REPLICA_WORDS.deleting(ClusterResourceSet.kind) : "No health"
                }
                cellTestId={CELL_TEST_ID}
              />
            ),
            cells.pending ? (
              <Spinner />
            ) : (
              // Why it reads N/A is the one line that the cell has then.
              <HeadlineCellView
                cell={cells.status}
                none={cells.status.lines[0]?.text}
                cellTestId={CELL_TEST_ID}
                classes={CLASSES}
              />
            ),
            <KubeObjectAge object={set} />,
          ];
        }}
      />
      <ClusterResourceSetDetails
        model={model}
        address={address}
        host={viewDoors(extension)}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface ClusterResourceSetsPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // other views from the details of a set: a Cluster, its tree, and a provider (P5; SPEC-0016, P14).
  readonly extension: Renderer.LensExtension;
}

// The page of the ClusterResourceSets: the list once the cluster serves them at v1beta2, else the state that says why
// not (SPEC-0004, P20). The list is keyed by the identity of the store of the sets, so that a store that the host
// replaces starts a new list.
export const ClusterResourceSetsPage = observer(({ params, extension }: ClusterResourceSetsPageProps) => {
  const state = availability();
  const setStore = state.state === "list" ? storeOfModel(ClusterResourceSet) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (setStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <ClusterResourceSetsList
      key={storeKey(setStore)}
      setStore={setStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
