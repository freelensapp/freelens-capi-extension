/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the ClusterClasses at v1beta2 (SPEC-0012, "The page and its sidebar entry", "The list", "The reads", "The
// states that are not the happy one"): the list layout of the host, with no selection, no menu and no remove button of
// the host, whose rows are the ClusterClasses of the namespaces that the page has loaded, each with the marks that the
// status model of SPEC-0003 gives it, made by the cells of `cluster-class-cells.ts` from a row that `clusterClassRowOf`
// computes.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves ClusterClasses at v1beta2 (SPEC-0004, P20). It reads its stores through the subscription of the layout
// (SPEC-0004, P19), each through one adapter of the page: the ClusterClasses, and as its dependent stores the Clusters,
// which it counts by class (P4), and the templates of the providers that the classes name, each kind at the version of
// its reference, for the links of the details (P13); it holds the read of the providers as the page of the Clusters
// holds it (SPEC-0006, P20). It reads no definition by its name, since the references of a class carry their version, and
// never a KubeadmConfigTemplate or a KubeadmControlPlaneTemplate (P8).
//
// A class is of no Cluster, so the page has no filter by Cluster: the names of the Clusters that use a class are among
// the words of its search (P5). The number of its Clusters opens the page of the Clusters with the filter by the class,
// its parameter `class`. The page has one parameter, `details`, `<namespace>/<name>` of the class whose details show in
// the drawer over the list (SPEC-0004, P6, P15), with the events of the class as its last section (SPEC-0017, P1): from
// the reads of the page for a namespace that the page reads, while it follows every kind that it reads, and through
// stores of their own otherwise (P14; SPEC-0004, P19). While it is mounted, the page gives its reads to the panel of a
// ClusterClass in the details of the host too (SPEC-0004, P16).
//
// What the lists of the kinds share is in `kind-list.tsx`: the head of a column, the four cases before the list, the
// words of an empty list, the customizer of the header, the model of the list and the effects of its reads, and the
// cells of the activities, of the health, of the headline of the status, and of a text with the lines of its tooltip.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { rowCells } from "../../common/views/cluster-class-cells";
import { clusterClassRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { countReadOf, isListReady, listNotices } from "../../common/views/read-state";
import { CLUSTER_CLASS_WORDS, REPLICA_WORDS } from "../../common/views/words";
import { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import { NoticeView } from "../components/notice";
import { ClusterClassDetailsDrawer } from "../details/cluster-class-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { storeKey, storesKey } from "../reads/page-reads";
import { clusterClassesKind, clusterClassPageKinds, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-classes-page.module.scss";
import { noticeKindsOf, objectsOf, PENDING_RANK } from "./clusters-page-v1beta2";
import {
  ActivityCellView,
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
  useKindListReads,
} from "./kind-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { ClusterClassObject, ClusterObject, KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ClusterClassRowCells } from "../../common/views/cluster-class-cells";
import type { ClassTemplateObjects } from "../../common/views/cluster-class-details";
import type { ClusterClassRow, ContextIndex, ContextObjects, KindObjects } from "../../common/views/context";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ClusterClassApi } from "../api/cluster-class/cluster-class-v1beta2";
import type { ClusterClassSource } from "../details/cluster-class-details";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { DefinitionReads } from "../reads/definitions";
import type { ClusterClassPageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiClusterClassesTable";

// The title of the page and of its sidebar entry, "Cluster Classes" (SPEC-0012, P3).
export const PAGE_TITLE = ClusterClass.crd.title;

// The definition of ClusterClasses, by its name (SPEC-0001, A2).
const CLUSTER_CLASS_DEFINITION = "clusterclasses.cluster.x-k8s.io";

// The plural of the kind, as the words of the page name it.
const NOUN = "ClusterClasses";

// The prefix of the test ids of the page, and that of the cells of a row, for the parts of `kind-list.tsx` too: that of
// the cells is not `capi-cluster-class`, the id of the ClusterClass column of the page of the Clusters.
const PAGE_TEST_ID = "capi-cluster-classes";
const CELL_TEST_ID = "capi-class";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0012, "The list"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Clusters"), id: "clusters", sortBy: "clusters", className: styles.clusters },
  { title: head("Infrastructure"), id: "infrastructure", sortBy: "infrastructure", className: styles.infrastructure },
  { title: head("Control plane"), id: "control-plane", sortBy: "controlPlane", className: styles.controlPlane },
  { title: head("Workers"), id: "workers", sortBy: "workers", className: styles.workers },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves ClusterClasses at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
export function availability(): Availability {
  return kindAvailability(ClusterClass.kind, CLUSTER_CLASS_DEFINITION);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  tooltip: styles.tooltip,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, ClusterClass.kind, NOUN)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The ClusterClasses of the store of the page, with its key.
function classesOf(classStore: PageStore): KindObjects<ClusterClassObject> {
  return { key: storeKey(classStore), items: classStore.items as unknown as readonly ClusterClassObject[] };
}

// The context of the page (SPEC-0012, "What the view reads"): the Clusters, which the page counts by class, and the read
// of the providers, which the model of a class takes. Every other kind, which the page does not read, is given as not
// served, so that the indexes build nothing of it; the rows never evaluate a Cluster with the context of its own list,
// which would take those kinds for empty (`clusterClassRowOf`).
export function contextObjectsOf(
  reads: ReadsState,
  kinds: ClusterClassPageKinds,
  classes: KindObjects<ClusterClassObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: NONE,
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: NONE,
    clusterClasses: classes,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// What the page keeps for its mount (`kind-list.tsx`), with what it reads beside its rows.
export class ClusterClassListModel extends KindListModel<ClusterClass> {
  // What the page reads beside its rows, from every ClusterClass that it read. It is read in the render: the host makes
  // the store of a kind of a definition when it is first asked for it, which a derivation of mobx may not do.
  kinds(): ClusterClassPageKinds {
    return clusterClassPageKinds(this.store, this.items as unknown as readonly KubeObjectData[]);
  }
}

// The reads of the page, as the details of the extension and the panel of a ClusterClass in the details of the host take
// them (SPEC-0012, "The reads"; SPEC-0004, P31): the ClusterClasses and the templates of the providers that they name,
// with what every source gives. A view tells whose reads a mounted page publishes by its members: the ClusterClasses of
// this page are its `clusterClasses`.
export class ClusterClassPageSource implements ClusterClassSource {
  readonly #model: ClusterClassListModel;

  constructor(model: ClusterClassListModel) {
    this.#model = model;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  clusters(): KindObjects<ClusterObject> {
    return objectsOf(this.#model.kinds().clusters);
  }

  clusterClasses(): KindObjects<ClusterClassObject> {
    return classesOf(this.#model.store);
  }

  // Each kind of template, by its version too, from its own store; with no store the host has no API for the version
  // (P13).
  classTemplates(): ReadonlyMap<string, ClassTemplateObjects> {
    return new Map(
      [...this.#model.kinds().templates].map(([key, template]) => [
        key,
        {
          kind: template.kind,
          apiVersion: template.apiVersion,
          served: template.store !== undefined,
          resource: template.resource,
          objects: objectsOf(template),
        },
      ]),
    );
  }

  objects(): ContextObjects {
    return contextObjectsOf(this.reads, this.#model.kinds(), this.clusterClasses());
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  kinds(): (KindDescriptor & { readonly key: string })[] {
    const { store, key } = this.#model;

    return [{ ...clusterClassesKind(store), key }, ...noticeKindsOf(this.#model.kinds(), store)];
  }
}

// The page reads no definition: a template reference of a class names its version (SPEC-0012, "What the view reads").
const NO_REFERENCES: readonly string[] = [];

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// The Clusters of a class (SPEC-0012, P4): their number, a button that opens the page of the Clusters with the filter by
// the class; 0 and Not counted, as text; the spinner of the host while the Clusters load. The tooltip says their health,
// the first names, and where they were counted, or why they were not.
function ClustersView({
  cell,
  address,
  open,
}: {
  cell: ClusterClassRowCells["clusters"];
  // The class, `<namespace>/<name>`, which the button says that it opens, for the walk of the pass (SPEC-0009, P10;
  // SPEC-0012, "Keyboard and focus").
  address: string;
  open: () => void;
}) {
  if (cell.state === "pending") return <Spinner data-testid={cellId("clusters-pending")} />;
  return (
    <LinesCellView cell={cell} testId={cellId("clusters")} classes={CLASSES}>
      {cell.state !== "counted" ? undefined : (
        <button
          type="button"
          className={`${styles.nameButton} ${styles.link}`}
          data-testid={cellId("clusters-link")}
          data-capi-opens={`class:${address}`}
          aria-label={cell.label}
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
        >
          {cell.text}
        </button>
      )}
    </LinesCellView>
  );
}

// The sentence on the feature gate, after the words of the Empty state of the page (SPEC-0012, "The page and its sidebar
// entry"): under a search the host shows its own words, with none of the gate.
function FeatureGate(): ReactNode {
  return (
    <div className={styles.gate} data-testid={`${PAGE_TEST_ID}-gate`}>
      {CLUSTER_CLASS_WORDS.featureGate}
    </div>
  );
}

// The parameter of the page, as the host gives it: the address of the details (SPEC-0004, P6).
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface ClusterClassesListProps {
  readonly classStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the ClusterClasses, from the store of the host for ClusterClasses at v1beta2.
const ClusterClassesList = observer(({ classStore, details, extension }: ClusterClassesListProps) => {
  const [model] = useState(() => new ClusterClassListModel(classStore));
  const [source] = useState(() => new ClusterClassPageSource(model));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const { key, items } = model;

  model.shows(items.length);

  const kinds = model.kinds();
  const { stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const rowsAdapter = model.reads.adapterOf(classStore as unknown as HostStore<ClusterClass>);
  const dependentAdapters = stores.filter((store) => store !== classStore).map((store) => model.reads.adapterOf(store));
  const objects = contextObjectsOf(state, kinds, classesOf(classStore));
  const index = model.indexOf(objects);
  // How the Clusters were read, the same for every row.
  const clustersRead = countReadOf(state, objects.clusters?.key);
  const now = Date.now();

  model.memo.sweep();

  const shownOf = (
    clusterClass: ClusterClass,
  ): { readonly row: ClusterClassRow; readonly cells: ClusterClassRowCells } => {
    const row = clusterClassRowOf(index, clusterClass as unknown as ClusterClassObject, now, model.memo, clustersRead);

    return { row, cells: rowCells(row) };
  };
  const rows = new Map(items.map((clusterClass) => [clusterClass.getId(), shownOf(clusterClass)] as const));
  const cellsOf = (clusterClass: ClusterClass): ClusterClassRowCells | undefined =>
    rows.get(clusterClass.getId())?.cells;
  const notices = listNotices(
    state,
    { ...clusterClassesKind(classStore), key },
    noticeKindsOf(kinds, classStore),
    items.length,
    providersObjects(),
  );
  const ready = isListReady(state, key, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // Every way from the rows and from the details to another view (`view-doors.ts`; P4, P9); a ClusterClass opens in the
  // page itself, through its own parameter.
  const host: ViewHost = { ...viewDoors(extension), openClusterClass: openDetails };
  // The name of a ClusterClass in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-cluster-class]") ?? [];

    [...names].find((name) => name.dataset.capiClusterClass === value)?.focus();
  };

  useKindListReads(model, {
    layoutKey,
    referenceIds: NO_REFERENCES,
    // The rows, and the Clusters that each counts by their health.
    next: nextChangeOf(
      [...rows.values()].flatMap(({ row }) => [row.status, ...row.clusters.map(({ status }) => status)]),
      now,
    ),
  });

  // The reads of the page, for the panel of a ClusterClass in the details of the host, while the page is mounted
  // (SPEC-0012, "The reads"; SPEC-0004, P16).
  useEffect(() => publishPageSource(source), [source]);

  // The sorting of the columns (SPEC-0012, "The list"; SPEC-0004, P28): a class not counted and a row whose marks of
  // state show the spinner sort after every other; a part that names no template sorts after every kind.
  const sortingCallbacks = {
    // The default sort, by the name and then the namespace (P5).
    name: (clusterClass: ClusterClass) => [clusterClass.getName(), clusterClass.getNs() ?? ""],
    namespace: (clusterClass: ClusterClass) => clusterClass.getNs() ?? "",
    clusters: (clusterClass: ClusterClass) => cellsOf(clusterClass)?.clusters.count ?? PENDING_RANK,
    infrastructure: (clusterClass: ClusterClass) => cellsOf(clusterClass)?.infrastructure.kind ?? "\uffff",
    controlPlane: (clusterClass: ClusterClass) => cellsOf(clusterClass)?.controlPlane.kind ?? "\uffff",
    workers: (clusterClass: ClusterClass) => cellsOf(clusterClass)?.workers.count ?? 0,
    activity: (clusterClass: ClusterClass) => {
      const cells = cellsOf(clusterClass);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (clusterClass: ClusterClass) => {
      const cells = cellsOf(clusterClass);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.health.sort;
    },
    status: (clusterClass: ClusterClass) => cellsOf(clusterClass)?.status.text ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (clusterClass: ClusterClass) => -clusterClass.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no ClusterClass (SPEC-0004, P25).
  const inPlaceOfRows = ready && items.length === 0 ? notices.inPlaceOfRows : undefined;

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {notices.overList.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<ClusterClass, ClusterClassApi>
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
        // spreads over its own. A click on a row opens the details of the extension, never those of the host, which
        // have an edit and a delete (SPEC-0004, P13, P15).
        isSelectable={false}
        renderItemMenu={() => null}
        addRemoveButtons={{ onRemove: undefined }}
        onDetails={(clusterClass: ClusterClass) => openDetails(clusterClass.getNs() ?? "", clusterClass.getName())}
        renderHeaderTitle={PAGE_TITLE}
        customizeHeader={headerWith({ header, chip: undefined, testIdPrefix: PAGE_TEST_ID })}
        // With no row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words
        // of the Empty state with those of the feature gate, given to the host only then, so that its spinner shows
        // before, and its own words, with the reset of the filters, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "name", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <FilterEmptyWords
                      filter={{ state: "closed" }}
                      read="read"
                      noun={NOUN}
                      testIdPrefix={PAGE_TEST_ID}
                      classes={CLASSES}
                    >
                      <FeatureGate />
                    </FilterEmptyWords>
                  ),
                }
              : {}),
        }}
        // The fields of the host, and the words of the cells (P5), made at each call from the row.
        searchFilters={[
          (clusterClass: ClusterClass) => clusterClass.getSearchFields(),
          (clusterClass: ClusterClass) => [...(cellsOf(clusterClass)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(clusterClass: ClusterClass) => {
          const cells = cellsOf(clusterClass);
          const namespace = clusterClass.getNs() ?? "";
          const name = clusterClass.getName();
          const value = detailsAddressOf(namespace, name);

          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-cluster-class={value}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(namespace, name);
                }}
              >
                {name}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            cells === undefined ? null : (
              <ClustersView
                cell={cells.clusters}
                address={value}
                // The page of the Clusters with the filter by the class, and no other parameter (P4).
                open={() => host.openClustersOfClass(namespace, name)}
              />
            ),
            cells === undefined ? null : (
              <LinesCellView cell={cells.infrastructure} testId={cellId("infrastructure")} classes={CLASSES} />
            ),
            cells === undefined ? null : (
              <LinesCellView cell={cells.controlPlane} testId={cellId("control-plane")} classes={CLASSES} />
            ),
            cells === undefined ? null : (
              <LinesCellView cell={cells.workers} testId={cellId("workers")} classes={CLASSES} />
            ),
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />
            ),
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <HealthCellView
                cell={cells.health}
                none={cells.health.none === "deleting" ? CLUSTER_CLASS_WORDS.deleting : "No health"}
                cellTestId={CELL_TEST_ID}
              />
            ),
            // The Status of a class (SPEC-0012, P6): N/A, with "not written yet" in the tooltip, while the class has no
            // `VariablesReady` and no issue with a message.
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <HeadlineCellView
                cell={cells.status}
                none={REPLICA_WORDS.notWritten}
                cellTestId={CELL_TEST_ID}
                classes={CLASSES}
              />
            ),
            <KubeObjectAge object={clusterClass} />,
          ];
        }}
      />
      <ClusterClassDetailsDrawer
        address={address}
        page={source}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface ClusterClassesPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // other views.
  readonly extension: Renderer.LensExtension;
}

// The page of the ClusterClasses: the list once the cluster serves them at v1beta2, else the state that says why not.
// The list is keyed by the identity of the store of ClusterClasses, so that a store that the host replaces starts a new
// list.
export const ClusterClassesPage = observer(({ params, extension }: ClusterClassesPageProps) => {
  const state = availability();
  const store = state.state === "list" ? storeOfModel(ClusterClass) : undefined;
  const details = params.details as DetailsParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (store === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return <ClusterClassesList key={storeKey(store)} classStore={store} details={details} extension={extension} />;
});
