/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the Clusters at v1beta2 (SPEC-0004, "The page and its sidebar entry", "The list", "The reads", "The
// states that are not the happy one"): the list layout of the host, with no selection, no menu and no remove button of
// the host, whose rows are the Clusters of the namespaces that the page has loaded, each with the marks that the status
// model of SPEC-0003 gives it.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves Clusters at v1beta2 (P20). It reads its stores through the subscription of the layout (P19), each
// through one adapter of the page, and keys the layout by the set of its stores, each store object by its identity,
// so that a store that appears later, or that the host replaces, mounts the layout again with it; and it says what the
// host hands it of the reads in words, in the place of the rows or over the list (P25, P34). The rows and the indexes
// of the context of the model are computed once for each change of their inputs; the model is evaluated with the time
// of each render, and again at the earliest time that a result names. It is an `observer`, and follows when the host
// registers the API of Clusters (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters. `class` holds `<namespace>/<name>` of a ClusterClass (SPEC-0012, P4): the list then shows
// the Clusters of that class alone, under a chip in its header, a button that a click, Enter or Space removes, which
// clears the parameter; the page reads the same stores with the filter and without it, and says in words when it did not
// read the namespace of the class. `details` holds `<namespace>/<name>` of the Cluster whose details are open (P6): the
// list sets it, from a click on a row or on its name, which is a button that the keyboard reaches (P13), and
// closing the details clears it. The class of a row is a button too, which opens the details of the class on the page of
// the ClusterClasses (SPEC-0012, P9). The details are those of the extension, the `Drawer` of the host over the list
// (P15), and never those of the host, whose menu SPEC-0001, A7 keeps away from the list. They take their Cluster from
// the stores of the page when the page reads its namespace, and otherwise read it through stores of their own (P31);
// the page publishes its reads while it is mounted, for the panel in the details of the host (P16).

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { availabilityOf, CLUSTER_DEFINITION, CLUSTER_GROUP } from "../../common/views/availability";
import { rowCells, versionRanks } from "../../common/views/cluster-cells";
import { classFilterSays, listedOfClass } from "../../common/views/cluster-filter";
import { clusterRowOf, contextVersions, indexContext, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { isListReady, isLoaded, listNotices, namespaceRead } from "../../common/views/read-state";
import { classReferenceOf } from "../../common/views/references";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Instant, MarkLine, MarkNote, MarksCell, MarkView, ReadOnce } from "../components/marks";
import { NoticeView } from "../components/notice";
import { ClusterDetailsDrawer } from "../details/cluster-details-drawer";
import { CREATE_CLUSTER, createClusterAction } from "../details/create-cluster-form";
import { publishPageSource } from "../reads/cluster-source";
import { DefinitionReads, kindsOfIds } from "../reads/definitions";
import { frameContextOf } from "../reads/frame-context";
import { PageReads, storeKey, storesKey } from "../reads/page-reads";
import { clustersKind, clustersPageKinds, storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import { openAction } from "../writes/action-state";
import styles from "./clusters-page.module.scss";
import { head as columnHead, headerWith, KindChip, SEARCH } from "./kind-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { ClusterObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { RowCells } from "../../common/views/cluster-cells";
import type { ClassFilterSays } from "../../common/views/cluster-filter";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { KindDescriptor, Notice, ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { PageKinds, PageStore, ProviderKind, pageKinds, ReadKind } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (P5).
export const TABLE_ID = "clusterApiClustersTable";

export const PAGE_TITLE = Cluster.crd.title;

function head(title: string) {
  return columnHead(title, "capi-clusters-head");
}

// The columns, in this order (P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Control plane"), id: "control-plane", sortBy: "controlPlane", className: styles.controlPlane },
  { title: head("Workers"), id: "workers", sortBy: "workers", className: styles.workers },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("ClusterClass"), id: "cluster-class", sortBy: "clusterClass", className: styles.clusterClass },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// A row whose marks of state show the spinner sorts after every other (P28).
export const PENDING_RANK = Number.MAX_SAFE_INTEGER;

// The versions of the group of Cluster API at which the host registered an API of Clusters, from its registry, which
// sends no request (P20).
function clusterVersions(): string[] {
  const versions: string[] = [];

  Renderer.K8sApi.apiManager.getApi((api) => {
    const apiVersion = api.apiVersionWithGroup ?? "";

    if (api.kind === "Cluster" && apiVersion.startsWith(`${CLUSTER_GROUP}/`)) {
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
    hasClusterDefinition: store.items.some((definition) => definition.getName() === CLUSTER_DEFINITION),
    clusterVersions: clusterVersions(),
  });
}

// What a state before the list says (P20), which the page of the tree says as well (SPEC-0005, P19).
export function availabilityWords(state: Exclude<Availability, { state: "list" }>): ReactNode {
  switch (state.state) {
    case "checking":
      return "Checking whether this cluster serves Cluster API";
    case "not-installed":
      return (
        <>
          Cluster API is not installed in this cluster: it serves no Cluster at <code>cluster.x-k8s.io/v1beta2</code>
        </>
      );
    case "older":
      return (
        <>
          This cluster serves Clusters at {state.versions.map((version) => version).join(", ")} alone, which this
          extension does not read: it reads <code>cluster.x-k8s.io/v1beta2</code>, which came with Cluster API v1.11
        </>
      );
  }
}

// A state before the list, in the place of the layout, under the title of the page (P20).
function PageState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  const words = availabilityWords(state);

  return (
    <div className={styles.page} data-testid="capi-clusters-page">
      <h5 className={styles.title}>{PAGE_TITLE}</h5>
      <div className={styles.state} role="status" data-testid={`capi-clusters-${state.state}`}>
        {words}
      </div>
    </div>
  );
}

export function objectsOf(kind: ReadKind): KindObjects<never> {
  return {
    key: kind.store === undefined ? undefined : storeKey(kind.store),
    items: (kind.store?.items ?? []) as never[],
  };
}

// The objects of the kinds of a provider that the references of the rows name, by `group/kind`, each with how its
// references resolve; the page of the Machines gives its own the same way (SPEC-0008, P8).
export function providerObjectsOf(kinds: ReadonlyMap<string, ProviderKind>): Map<string, ProviderKindObjects> {
  return new Map(
    [...kinds].map(([id, kind]): [string, ProviderKindObjects] => [
      id,
      { ...objectsOf(kind), resolution: kind.resolution },
    ]),
  );
}

export function contextObjectsOf(
  reads: ReadsState,
  { context, controlPlanes, infrastructures, tenants, addOns }: PageKinds,
): ContextObjects {
  return {
    reads,
    machines: objectsOf(context.machines),
    machineSets: objectsOf(context.machineSets),
    machineDeployments: objectsOf(context.machineDeployments),
    machinePools: objectsOf(context.machinePools),
    healthChecks: objectsOf(context.healthChecks),
    clusterClasses: objectsOf(context.clusterClasses),
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: providerObjectsOf(controlPlanes),
    infrastructures: providerObjectsOf(infrastructures),
    ...(tenants === undefined ? {} : { tenants: { gate: tenants.gate, ...objectsOf(tenants) } }),
    // For the section Add-ons of the details alone (SPEC-0014, P3); none for the overview.
    ...(addOns === undefined ? {} : { addOns: { sets: objectsOf(addOns.sets), bindings: objectsOf(addOns.bindings) } }),
  };
}

// The kinds that the notices of the page name, each once, by its store, as its model names it when it has one; the
// rows of the page, the Clusters or the Machines, apart (SPEC-0008, "The states that are not the happy one").
export function noticeKindsOf(
  kinds: Pick<PageKinds, "readKinds">,
  clusterStore: PageStore,
): (ReadKind & { readonly key: string })[] {
  const found = new Map<string, ReadKind & { readonly key: string }>();

  for (const kind of kinds.readKinds) {
    const key = kind.store === undefined || kind.store === clusterStore ? undefined : storeKey(kind.store);

    if (key !== undefined && !found.has(key)) found.set(key, { ...kind, key });
  }
  return [...found.values()];
}

// What the page keeps for its mount: the reads of its stores, the definitions it read, the results of the model, the
// rows, computed once for each change of the items of the store of Clusters or of the state of the reads, and the
// indexes of the context of the model.
export class ListModel {
  readonly reads: PageReads;
  readonly definitions = new DefinitionReads();
  readonly memo = new StatusMemo();
  readonly clusterStore: PageStore;
  readonly clustersKey: string;
  #index: { readonly reads: ReadsState; readonly versions: string; readonly index: ContextIndex } | undefined;

  // The Clusters of the namespaces that the page has loaded: the rows of the list (P19).
  readonly #items = computed(() =>
    (this.clusterStore.items as Cluster[]).filter((cluster) =>
      isLoaded(this.reads.state, this.clustersKey, cluster.getNs() ?? ""),
    ),
  );

  // The rows that the header of the layout counts: the Clusters of the namespaces loaded, unless the page gives the
  // layout fewer, as the overview gives it those that its filter keeps (SPEC-0006, P6), and the page of the Clusters
  // those of the class of its own (SPEC-0012, P4).
  constructor(clusterStore: PageStore, rows?: () => number) {
    this.clusterStore = clusterStore;
    this.clustersKey = storeKey(clusterStore);
    // The header of the layout counts the rows that the page gives it.
    this.reads = new PageReads(frameContextOf(clusterStore.api as ClusterApi), rows ?? (() => this.items.length));
  }

  get items(): Cluster[] {
    return this.#items.get();
  }

  // The indexes of the context of the model, built again only when what they read changes: the state of the reads,
  // and the key, the identity and the version of every object of every store of the page, and how each reference of a
  // control plane resolves; never at a render or a tick of the timer that changes none of them, and never keyed on the
  // arrays of the stores, which the host changes in place (AGENTS.md, "Rules That Fail Silently"; SPEC-0004,
  // `context.test.ts`; kit, `docs/design.md`, "Interaction and performance").
  indexOf(objects: ContextObjects): ContextIndex {
    const versions = contextVersions(objects);

    if (this.#index === undefined || this.#index.reads !== objects.reads || this.#index.versions !== versions) {
      this.#index = { reads: objects.reads, versions, index: indexContext(objects) };
    }
    return this.#index.index;
  }
}

// The reads of the page, as a view of one Cluster takes them when the page reads the namespace of its Cluster: its
// details, and the panel in the details of the host while the page is mounted (P16, P31).
export class PageSource implements ClusterSource {
  readonly #model: ListModel;
  readonly #kindsOf: typeof pageKinds;

  // The kinds are those of the page of the Clusters, or those that the overview gives, which reads fewer (SPEC-0006, P3).
  constructor(model: ListModel, kindsOf: typeof pageKinds = clustersPageKinds) {
    this.#model = model;
    this.#kindsOf = kindsOf;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  #kinds(): PageKinds {
    return this.#kindsOf(this.#model.items, this.#model.clusterStore, this.#model.definitions);
  }

  clusters(): KindObjects<ClusterObject> {
    return objectsOf(clustersKind(this.#model.clusterStore));
  }

  objects(): ContextObjects {
    return contextObjectsOf(this.reads, this.#kinds());
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  kinds(): (KindDescriptor & { readonly key: string })[] {
    const clusters = clustersKind(this.#model.clusterStore);

    return [{ ...clusters, key: this.#model.clustersKey }, ...noticeKindsOf(this.#kinds(), this.#model.clusterStore)];
  }
}

// The counters, with every counter in its unit in the tooltip, or the spinner while the unit of the counters of a
// control plane is not known (SPEC-0028, P10).
function CountersView({ cell, testId }: { cell: RowCells["controlPlane"]; testId: string }) {
  if (cell.pending) return <Spinner />;
  return (
    <WithTooltip
      tooltip={<div className={styles.tooltip}>{cell.tooltip.join("\n")}</div>}
      expandable={false}
      data-testid={testId}
    >
      {cell.text}
    </WithTooltip>
  );
}

// The ClusterClass of a Cluster: a button of the page, which opens the details of the class on the page of the
// ClusterClasses, whether or not this page read the class, since a class can be in a namespace that the filter does not
// select (SPEC-0012, P9), and stops the click at it; text for a Cluster with no topology.
function ClassView({
  cell,
  cluster,
  open,
}: {
  cell: RowCells["clusterClass"];
  cluster: ClusterObject;
  open: ViewHost["openClusterClass"];
}) {
  const reference = classReferenceOf(cluster);

  return (
    <WithTooltip tooltip={cell.tooltip} expandable={false} data-testid="capi-cluster-class">
      {reference === undefined ? (
        cell.text
      ) : (
        <button
          type="button"
          className={`${styles.nameButton} ${styles.link}`}
          data-capi-opens={`cluster-class:${detailsAddressOf(reference.namespace ?? "", reference.name)}`}
          onClick={(event) => {
            event.stopPropagation();
            open(reference.namespace ?? "", reference.name);
          }}
        >
          {cell.text}
        </button>
      )}
    </WithTooltip>
  );
}

// The activities, on one line, with every activity, its state and its duration in the tooltip of the cell.
export function ActivityView({ cell }: { cell: RowCells["activity"] }) {
  return (
    <MarksCell
      tooltip={cell.marks.map((mark, index) => <MarkLine key={`${mark.word}-${index}`} mark={mark} />)}
      data-testid="capi-cluster-activities"
    >
      {cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid="capi-cluster-activity" />
      ))}
    </MarksCell>
  );
}

function poolsWords(count: number): string {
  return `${count === 1 ? "1 MachinePool" : `${count} MachinePools`} of unknown health`;
}

// The health, on one line, with the word stale and the note of the MachinePools of unknown health, and all of it in
// the tooltip of the cell, each cause of stale with when it began (P12).
export function HealthView({ cell }: { cell: RowCells["health"] }) {
  if (cell.mark === undefined) {
    return (
      <WithTooltip
        tooltip={cell.none === "deleting" ? "No health: the Cluster is deleting" : "No health"}
        expandable={false}
        data-testid="capi-cluster-health"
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
      {cell.poolsUnknown === 0 ? null : <div>{poolsWords(cell.poolsUnknown)}</div>}
    </>
  );

  return (
    <MarksCell tooltip={tooltip} data-testid="capi-cluster-condition">
      <MarkView mark={cell.mark} data-testid="capi-cluster-health" />
      {cell.stale.length === 0 ? null : (
        <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-cluster-stale" />
      )}
      {cell.poolsUnknown === 0 ? null : <MarkNote>{poolsWords(cell.poolsUnknown)}</MarkNote>}
    </MarksCell>
  );
}

export function StatusView({ cell }: { cell: RowCells["status"] }) {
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
    "This Cluster reports no Available condition yet"
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid="capi-cluster-status">
      {cell.text}
    </WithTooltip>
  );
}

// What the list says in the place of its rows under the filter by ClusterClass (SPEC-0012, P4), and the spinner while the
// Clusters of the namespace of the class are still to load.
function ClassFilterWords({ says }: { says: ClassFilterSays }) {
  if (says.state === "pending") {
    return (
      <div className={styles.state} data-testid="capi-clusters-filter-pending">
        <Spinner />
      </div>
    );
  }
  return (
    <div
      className={styles.state}
      role="status"
      data-testid={says.state === "empty" ? "capi-clusters-empty" : `capi-clusters-filter-${says.state}`}
    >
      {says.words}
    </div>
  );
}

// The same words over the rows that the filter keeps, of a page that did not read the namespace of the class (SPEC-0012,
// P4; P25).
function classNotice(state: string, words: string): Notice {
  return { id: `list:class-${state}`, tone: "info", title: words, messages: [], lines: [], at: undefined };
}

// The parameter of the page that holds the address of the details (P6), as the host gives it.
type DetailsParam = Renderer.Navigation.PageParam<string>;

// The parameter of the page that holds the ClusterClass of the filter (SPEC-0012, P4), as the host gives it.
type ClassParam = Renderer.Navigation.PageParam<string>;

interface ClustersListProps {
  readonly clusterStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly clusterClass: ClassParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the Clusters, from the store of the host for Clusters at v1beta2.
const ClustersList = observer(({ clusterStore, details, clusterClass, extension }: ClustersListProps) => {
  // How many rows the list shows, those that the filter by ClusterClass keeps, which the header counts.
  const [shown] = useState(() => ({ count: 0 }));
  const [model] = useState(() => new ListModel(clusterStore, () => shown.count));
  const [source] = useState(() => new PageSource(model));
  const [, setTick] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const clustersKey = model.clustersKey;
  // Every Cluster that the page read, from which it knows its stores, its indexes and its notices, so that a filter
  // mounts, and subscribes, nothing again; and those that the list shows, of the ClusterClass of the filter (SPEC-0012,
  // P4). Keyed on the array that the model computes anew for each change of the Clusters or of the reads, never on the
  // array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const read = model.items;
  const filterValue = clusterClass?.get();
  const [filter, items] = useMemo(() => {
    const classAddress = parseDetailsAddress(filterValue);

    return [classAddress, listedOfClass(read, classAddress)] as const;
  }, [read, filterValue]);

  shown.count = items.length;

  const kinds = clustersPageKinds(read, clusterStore, model.definitions);
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (P19).
  const layoutKey = storesKey(stores);
  const referencesKey = referenceIds.join(" ");
  const clusterAdapter = model.reads.adapterOf(clusterStore as unknown as HostStore<Cluster>);
  const dependentAdapters = stores
    .filter((store) => store !== clusterStore)
    .map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds));
  const now = Date.now();

  model.memo.sweep();

  const rows = new Map(
    items.map((cluster) => {
      const row = clusterRowOf(index, cluster, now, model.memo);

      return [cluster.getId(), { row, cells: rowCells(row) }] as const;
    }),
  );
  const ranks = versionRanks([...rows.values()].map(({ cells }) => cells.version.first));
  const cellsOf = (cluster: Cluster): RowCells | undefined => rows.get(cluster.getId())?.cells;
  const notices = listNotices(
    state,
    { ...clustersKind(clusterStore), key: clustersKey },
    noticeKindsOf(kinds, clusterStore),
    read.length,
    providersObjects(),
  );
  const ready = isListReady(state, clustersKey, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const next = [...rows.values()]
    .map(({ row }) => row.status.changesAt)
    .filter((instant): instant is number => instant !== undefined && instant > now)
    .reduce<number | undefined>(
      (earliest, instant) => (earliest === undefined ? instant : Math.min(earliest, instant)),
      undefined,
    );
  // The store of definitions failing after the mount, or the API of a kind that the host registers later, sends the GETs
  // that are missing (P3).
  const requestKey = model.definitions.requestKeyOf(kindsOfIds(referenceIds));
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // Every way from the details to another view (`view-doors.ts`); a Cluster opens in the page itself.
  const host: ViewHost = { ...viewDoors(extension), openCluster: openDetails };
  const openForm = () => {
    // The namespace that the page shows, when it is one.
    const [namespace, ...others] = frameContextOf(clusterStore.api as ClusterApi).contextNamespaces;

    openAction(
      createClusterAction({ ...(others.length === 0 ? { namespace } : {}), openCluster: openDetails }),
      document.activeElement instanceof HTMLElement ? document.activeElement : document.body,
    );
  };
  // Removing the chip clears the parameter, an entry of the history of the frame (SPEC-0012, P4). The chip leaves with
  // it: when it held the focus, the search of the layout, the control after it in the header, takes it, so that the
  // keyboard stays where it was.
  const removeFilter = (focused: boolean) => {
    clusterClass?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chip =
    filter.state === "closed" ? undefined : (
      <KindChip
        kind="ClusterClass"
        name={filter.state === "cluster" ? filter.name : filter.value}
        onRemove={removeFilter}
        testId="capi-clusters-class-chip"
      />
    );
  // The name of a Cluster in the list, which gets the focus back when its details close (P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-cluster]") ?? [];

    [...names].find((name) => name.dataset.capiCluster === value)?.focus();
  };

  useEffect(() => model.reads.followFilter(), [model]);

  // The reads of the page, for the panel in the details of the host, while the page is mounted (P16).
  useEffect(() => publishPageSource(source), [source]);

  // The read of the providers, which every view of the frame holds while it is mounted (SPEC-0006, P20).
  useEffect(() => holdProvidersRead(), []);

  // A store that leaves the set of the page loses what it loaded (P19).
  useEffect(() => model.reads.retain(layoutKey.split(" ")), [model, layoutKey]);

  // The GET of a definition that the store of definitions does not give, from an effect, never from a render (P3).
  useEffect(() => {
    model.definitions.request(kindsOfIds(referencesKey.split(" ")));
  }, [model, referencesKey, requestKey]);

  // The model is evaluated again at the earliest time that a result names, and not at every tick.
  useEffect(() => {
    if (next === undefined) return undefined;

    const timer = setTimeout(() => setTick((tick) => tick + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next]);

  const sortingCallbacks = {
    name: (cluster: Cluster) => cluster.getName(),
    namespace: (cluster: Cluster) => cluster.getNs() ?? "",
    controlPlane: (cluster: Cluster) => [...(cellsOf(cluster)?.controlPlane.sort ?? [])],
    workers: (cluster: Cluster) => [...(cellsOf(cluster)?.workers.sort ?? [])],
    version: (cluster: Cluster) => ranks.get(cellsOf(cluster)?.version.first ?? "") ?? PENDING_RANK,
    clusterClass: (cluster: Cluster) => [...(cellsOf(cluster)?.clusterClass.sort ?? [])],
    activity: (cluster: Cluster) => {
      const cells = cellsOf(cluster);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (cluster: Cluster) => {
      const cells = cellsOf(cluster);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.health.sort;
    },
    status: (cluster: Cluster) => cellsOf(cluster)?.status.text ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (cluster: Cluster) => -cluster.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no Cluster at all (P25); a filter by
  // ClusterClass that keeps none of those that it read has its own words there, and, when it keeps some while the page
  // did not read the namespace of the class, says so over them (SPEC-0012, P4).
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;
  // How the page read the Clusters of the namespace of the class. A load that fails in one namespace holds back every
  // namespace of that load, since the store names none in a failure, and a refresh that fails those of its load; the
  // Clusters that the store has of them stay in the list. So the words of the filter leave a namespace with a row under
  // them to the notice of the reads over the list. With no row of it, whatever else the store holds of that namespace, no
  // read says that no Cluster of it is of the class (decided while implementing, under the delegation for M2).
  const classRead =
    filter.state !== "cluster" || items.some((cluster) => (cluster.getNs() ?? "") === filter.namespace)
      ? "read"
      : namespaceRead(state, clustersKey, filter.namespace).state;
  const says = ready ? classFilterSays(filter, classRead, items.length) : undefined;
  const overList =
    says === undefined || says.state === "pending" || items.length === 0
      ? notices.overList
      : [...notices.overList, classNotice(says.state, says.words)];

  return (
    <div className={styles.page} data-testid="capi-clusters-page" ref={root}>
      {overList.length === 0 ? null : (
        <div className={styles.notices}>
          {overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<Cluster, ClusterApi>
        key={layoutKey}
        tableId={TABLE_ID}
        className={styles.list}
        store={clusterAdapter}
        dependentStores={dependentAdapters}
        items={items}
        isReady={ready}
        // No selection and no menu in the rows, and no remove button of the host whatever its store holds selected
        // (SPEC-0001, A7; P19). The menu of each row is an empty cell, as the header always has one, so that the
        // columns of the rows line up with their heads; with no menu of the host registered, a right click opens
        // nothing. The own key `onRemove` holds undefined, which the layout spreads over its own. A click on a row
        // opens the details of the extension, never those of the host (P13, P15). The round button of the host creates a
        // Cluster, alone there and always on: the form says what is missing (SPEC-0024, P1).
        isSelectable={false}
        renderItemMenu={() => null}
        addRemoveButtons={{ onRemove: undefined, onAdd: openForm, addTooltip: CREATE_CLUSTER }}
        onDetails={(cluster: Cluster) => openDetails(cluster.getNs() ?? "", cluster.getName())}
        renderHeaderTitle={PAGE_TITLE}
        // The chip of the filter by ClusterClass, and the count of the rows that the list shows (SPEC-0012, P4; P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: "capi-clusters" })}
        // With no row once the list is ready, a notice of the reads stands in the place of the rows (P25), else the
        // words of the filter by ClusterClass (SPEC-0012, P4); with neither, the words of the host.
        tableProps={
          inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : says !== undefined && items.length === 0
              ? { noItems: <ClassFilterWords says={says} /> }
              : {}
        }
        searchFilters={[
          (cluster: Cluster) => cluster.getSearchFields(),
          (cluster: Cluster) => [...(cellsOf(cluster)?.search ?? [])],
          // The reason of `TopologyReconciled`, a word of the search alone (SPEC-0012, P4), and nothing for a Cluster with
          // none: the host would search the text "undefined" of a value that is not there.
          (cluster: Cluster) => cellsOf(cluster)?.topologyReason ?? [],
          // The text of the Status, a column of this list as the others (P14), and nothing for its N/A.
          (cluster: Cluster) => {
            const status = cellsOf(cluster)?.status;

            return status?.reported === true ? status.text : [];
          },
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(cluster: Cluster) => {
          const cells = cellsOf(cluster);

          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (P13).
            <WithTooltip tooltip={cluster.getName()} expandable={false} data-testid="capi-cluster-name">
              <button
                type="button"
                className={styles.nameButton}
                data-capi-cluster={detailsAddressOf(cluster.getNs() ?? "", cluster.getName())}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(cluster.getNs() ?? "", cluster.getName());
                }}
              >
                {cluster.getName()}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={cluster.getNs() ?? ""} />,
            cells === undefined ? null : <CountersView cell={cells.controlPlane} testId="capi-cluster-control-plane" />,
            cells === undefined ? null : <CountersView cell={cells.workers} testId="capi-cluster-workers" />,
            cells === undefined ? null : cells.version.pending ? (
              <Spinner />
            ) : (
              <WithTooltip
                tooltip={<div className={styles.tooltip}>{cells.version.tooltip.join("\n")}</div>}
                expandable={false}
                data-testid="capi-cluster-version"
              >
                {cells.version.text}
              </WithTooltip>
            ),
            cells === undefined ? null : (
              <ClassView
                cell={cells.clusterClass}
                cluster={cluster as unknown as ClusterObject}
                open={host.openClusterClass}
              />
            ),
            cells === undefined || cells.pending ? <Spinner /> : <ActivityView cell={cells.activity} />,
            cells === undefined || cells.pending ? <Spinner /> : <HealthView cell={cells.health} />,
            cells === undefined ? null : <StatusView cell={cells.status} />,
            <KubeObjectAge object={cluster} />,
          ];
        }}
      />
      <ClusterDetailsDrawer
        address={address}
        page={source}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
        deletes
      />
    </div>
  );
});

export interface ClustersPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // other pages.
  readonly extension: Renderer.LensExtension;
}

// The page of the Clusters: the list once the cluster serves them at v1beta2, else the state that says why not. The
// list is keyed by the identity of the store of Clusters, so that a store that the host replaces starts a new list.
export const ClustersPage = observer(({ params, extension }: ClustersPageProps) => {
  const state = availability();
  const clusterStore = state.state === "list" ? storeOfModel(Cluster) : undefined;
  const details = params.details as DetailsParam | undefined;
  const clusterClass = params.class as ClassParam | undefined;

  if (state.state !== "list") return <PageState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (clusterStore === undefined) return <PageState availability={{ state: "checking" }} />;
  return (
    <ClustersList
      key={storeKey(clusterStore)}
      clusterStore={clusterStore}
      details={details}
      clusterClass={clusterClass}
      extension={extension}
    />
  );
});
