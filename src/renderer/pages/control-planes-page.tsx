/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the control planes of every provider (SPEC-0011, "The page and its sidebar entry", "The list", "The
// reads", "The states that are not the happy one"): the list layout of the host, with no selection, no menu and no
// remove button of the host, whose rows are the control planes of the namespaces that the page has loaded, every
// KubeadmControlPlane and each control plane of another provider that a Cluster read names (P1), each with the marks
// that the status model of SPEC-0003 gives it, made by the cells of `control-plane-cells.ts` from a row that
// `controlPlaneRowOf` computes. Its module has no version in its name, unlike those of the other lists: the
// KubeadmControlPlanes are read at `v1beta2`, and every other kind at the version of its contract.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves Clusters at `v1beta2` (SPEC-0004, P20), as the page of the Clusters does; a cluster that serves the
// KubeadmControlPlanes at an older version alone is said so in a notice over the list. The store of the layout is that
// of the Clusters, the one store that the page always has, and the rows are objects of its dependent stores: the
// KubeadmControlPlanes, the kinds of control plane of the other providers that the Clusters read name, through the
// definitions read by name (SPEC-0004, P3), and the Machines and the MachineHealthChecks that the model of a control
// plane reads, and that of its Machines, which the details of a KubeadmControlPlane name (P12); no KubeadmConfig,
// which the tree alone lists, and no KubeadmControlPlaneTemplate, which no page lists (P13, "Safety"), also when a
// Cluster names one of them as its control plane; and no field of the kubeadm configuration of a control plane (P4).
// The page reads them through the subscription of the layout (SPEC-0004, P19), each through one adapter, within the
// budget of the watches of a page, keys the layout by the set of its stores, holds the read of the providers as the
// page of the Clusters holds it (SPEC-0006, P20), and says what the host hands it of the reads in words, in the place
// of the rows or over the list, with each kind that it read once past that budget (SPEC-0004, P25, P34). The rows and
// the indexes of the context of the model are computed once for each change of their inputs; the model is evaluated
// with the time of each render, and again at the earliest time that a result names. It is an `observer`, and follows
// when the host registers the API of a kind that it reads (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters. `cluster` is the address of the Cluster whose control plane alone the list shows, by the
// rule of P2, as a chip in the header that removes it, as on the pages of the other kinds of a Cluster (SPEC-0009, P5);
// it changes no store, and the details of a control plane that it hides stay open. `details`, which holds
// `<group>/<Kind>/<namespace>/<name>` of the control plane whose details are open, since two rows of a namespace can
// share a name (P7), or of a KubeadmControlPlaneTemplate, which is no row, whose details read that one template by its
// name, with one `get` and no store of the page (P13, P15): the list sets it, from a click on a row or on its name,
// which is a button that the keyboard reaches (SPEC-0004, P13), a button that names a template sets it too, and closing
// the details clears it; the details are a drawer over the list (SPEC-0004, P15), which reads the templates of the
// infrastructure machines that the control planes name, and the TenantControlPlanes for the row Tenant of a
// KamajiControlPlane (P14; SPEC-0028, P16), through the same subscription; no cell of the list shows one. The details
// of a control plane whose namespace the page does not read, or reads with a kind that it does not follow, read it
// through stores of their own (P15); and the page publishes its reads while it is mounted, for the panel of a
// KubeadmControlPlane in the details of the host.
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx`: the head of a column, the four cases before the
// list, the words of the Empty state, the customizer of the header, the model of the list and the effects of its reads,
// and the cells of the Cluster, of the activities, of the health, of the status and of one text with its lines.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CLUSTER_DEFINITION } from "../../common/views/availability";
import { versionRanks } from "../../common/views/cluster-cells";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { controlPlaneFilterRead, listedControlPlanesOfCluster } from "../../common/views/cluster-filter";
import { controlPlaneRowOf, listedControlPlanesOf } from "../../common/views/context";
import { rowCells } from "../../common/views/control-plane-cells";
import { objectAddressOf, parseDetailsAddress, parseObjectAddress } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { isListOfSourcesReady, listNoticesOfSources } from "../../common/views/read-state";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { NoticeView } from "../components/notice";
import {
  ControlPlaneDetailsDrawer,
  controlPlaneDrawerStateOf,
  unreadControlPlaneLines,
} from "../details/control-plane-details-drawer";
import { publishPageSource, readsNamespace } from "../reads/cluster-source";
import { storeKey, storesKey } from "../reads/page-reads";
import { controlPlanePageKinds, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK, providerObjectsOf } from "./clusters-page-v1beta2";
import styles from "./control-planes-page.module.scss";
import {
  ActivityCellView,
  ClusterCellView,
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
  olderVersionWords,
  PageState,
  SEARCH,
  TooltipLines,
  useKindListReads,
} from "./kind-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactElement } from "react";

import type { ClusterObject, KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ControlPlaneFilterRead } from "../../common/views/cluster-filter";
import type {
  ContextIndex,
  ContextObjects,
  ControlPlaneRow,
  KindObjects,
  ProviderKindObjects,
} from "../../common/views/context";
import type { ControlPlaneRowCells } from "../../common/views/control-plane-cells";
import type { DetailsAddress } from "../../common/views/details-address";
import type { KindDescriptor, Notice, ReadsState, RowSource } from "../../common/views/read-state";
import type { ControlPlaneSource } from "../details/control-plane-details-drawer";
import type { DefinitionReads } from "../reads/definitions";
import type { ControlPlanePageKinds, PageStore, ProviderKind, ReadKind } from "../reads/page-stores";
import type { NotListed } from "./kind-list";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The object of a row: an object of the host, of the kind of its provider.
type HostObject = Renderer.K8sApi.KubeObject;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiControlPlanesTable";

// The title of the page and of its sidebar entry, "Control Planes" (SPEC-0011, P6).
export const PAGE_TITLE = KubeadmControlPlane.crd.title;

// The definition of the KubeadmControlPlanes, by its name, and its group (SPEC-0001, A2).
const KUBEADM_GROUP = "controlplane.cluster.x-k8s.io";
const KUBEADM_DEFINITION = `kubeadmcontrolplanes.${KUBEADM_GROUP}`;

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-control-planes";
const CELL_TEST_ID = "capi-control-plane";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0011, "The list"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Kind"), id: "kind", sortBy: "kind", className: styles.kind },
  { title: head("Replicas"), id: "replicas", sortBy: "replicas", className: styles.replicas },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("Initialized"), id: "initialized", sortBy: "initialized", className: styles.initialized },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves Clusters at `v1beta2`, in the four cases of SPEC-0004, P20 (`kind-list.tsx`), which the
// page takes as the state of Cluster API in the cluster (SPEC-0011, "The page and its sidebar entry").
function availability(): Availability {
  return kindAvailability(Cluster.kind, CLUSTER_DEFINITION);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  tooltip: styles.tooltip,
  nameButton: styles.nameButton,
  link: styles.link,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: NotListed }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, Cluster.kind, "Clusters")}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

// The notice over the list of a cluster that serves the KubeadmControlPlanes at an older version alone, in the words of
// SPEC-0004, P20 (SPEC-0011, "The page and its sidebar entry"); none for a cluster that does not serve them, since a
// management cluster that runs the control planes of another provider alone lacks nothing ("Notes and deviations").
function olderNotice(state: Availability): Notice | undefined {
  if (state.state !== "older") return undefined;
  return {
    id: `list:older:${KUBEADM_GROUP}/${KubeadmControlPlane.kind}`,
    tone: "warning",
    title: olderVersionWords(state.versions, "KubeadmControlPlanes", KUBEADM_GROUP),
    messages: [],
    lines: [],
    at: undefined,
  };
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (SPEC-0011, "What the view reads"). The model of a control plane takes its Cluster, the
// Machines that it controls, the MachineHealthChecks of its namespace and the read of the providers (SPEC-0003, "What
// it takes and returns"), and that of a Machine, for the members in the details, no other kind. The MachineSets, the
// MachineDeployments, the MachinePools and the ClusterClasses, which no rule of the two reads, are given as not
// served, so that the indexes build nothing of them.
function contextObjectsOf(reads: ReadsState, kinds: ControlPlanePageKinds): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: providerObjectsOf(kinds.controlPlanes),
    // For the row Tenant of the details of a KamajiControlPlane alone: no model takes them (SPEC-0028, P16).
    ...(kinds.tenants === undefined ? {} : { tenants: { gate: kinds.tenants.gate, ...objectsOf(kinds.tenants) } }),
  };
}

// What the page keeps for its mount, over the store of the Clusters, that of its layout (`kind-list.tsx`).
type ControlPlaneListModel = KindListModel<Cluster>;

// The kinds that the page reads, from the Clusters and the control planes of the namespaces that it has loaded. In
// the render: the host makes the store of a kind of a definition when it is first asked for it, which a derivation of
// mobx may not do.
function kindsOf(model: ControlPlaneListModel): ControlPlanePageKinds {
  return controlPlanePageKinds(
    model.items as unknown as readonly KubeObjectData[],
    model.loadedOf(storeOfModel(KubeadmControlPlane)) as unknown as readonly KubeObjectData[],
    model.store,
    model.definitions,
    (store) => model.loadedOf(store) as unknown as readonly KubeObjectData[],
  );
}

// The reads of the page, as the panel of a KubeadmControlPlane in the details of the host takes them (SPEC-0011, P15;
// SPEC-0004, P31): the kinds of control plane and those of the templates that they name, with what every source gives. A
// view tells whose reads a mounted page publishes by its members: the kinds of control plane of this page are its
// `controlPlanes`, and it has none of the members of the pages of the other kinds.
export class ControlPlanePageSource implements ControlPlaneSource {
  readonly #model: ControlPlaneListModel;

  constructor(model: ControlPlaneListModel) {
    this.#model = model;
  }

  get reads(): ReadsState {
    return this.#model.reads.state;
  }

  get definitions(): DefinitionReads {
    return this.#model.definitions;
  }

  clusters(): KindObjects<ClusterObject> {
    return objectsOf(kindsOf(this.#model).clusters);
  }

  controlPlanes(): ReadonlyMap<string, ProviderKindObjects> {
    return providerObjectsOf(kindsOf(this.#model).controlPlanes);
  }

  providerObjects(): ReadonlyMap<string, ProviderKindObjects> {
    return providerObjectsOf(kindsOf(this.#model).templates);
  }

  objects(): ContextObjects {
    return contextObjectsOf(this.reads, kindsOf(this.#model));
  }

  // The indexes that the list builds, once for each change of what they read, and not again for the details.
  index(): ContextIndex {
    return this.#model.indexOf(this.objects());
  }

  // The Clusters first, whose store, that of the layout, `noticeKindsOf` leaves out: a view asks of every kind whether the
  // page follows it.
  kinds(): (KindDescriptor & { readonly key: string })[] {
    const kinds = kindsOf(this.#model);

    return [{ ...kinds.clusters, key: this.#model.key }, ...noticeKindsOf(kinds, this.#model.store)];
  }
}

// The key under which the reads of the page follow a kind, undefined while it has no store.
function keyOf({ store }: ReadKind): string | undefined {
  return store === undefined ? undefined : storeKey(store);
}

// Why a kind of control plane of another provider that a Cluster names has no store, for its notice (SPEC-0011, "The
// states that are not the happy one"; SPEC-0004, P18): its definition could not be read, with the message of the
// answer, or gives no version that the cluster serves; nothing while the definition is still being read.
function unreadOf({ store, resolution }: ProviderKind): RowSource["unread"] {
  if (store !== undefined || resolution.state === "pending") return undefined;
  if (resolution.state === "resolved") return { messages: [], lines: [UNREAD_WORDS["version-not-served"]] };
  return {
    messages: resolution.failure === undefined ? [] : [resolution.failure.message],
    lines: [UNREAD_WORDS[resolution.reason]],
  };
}

// The kinds that give the list its rows, for its notices and for whether it is ready, in the order of the page: those
// that it reads from its start, the Clusters, which name the control planes of the other providers, and the
// KubeadmControlPlanes, whose absence from the cluster is said by `olderNotice` or by nothing; then those that join
// once a Cluster names them, each kind of control plane of another provider.
function rowSourcesOf({ clusters, controlPlanes }: ControlPlanePageKinds): {
  readonly first: readonly RowSource[];
  readonly joining: readonly RowSource[];
} {
  const [kubeadm, ...others] = controlPlanes.values();

  return {
    first: [clusters, kubeadm].map((kind) => ({ ...kind, key: keyOf(kind) })),
    joining: others.map((kind) => ({ ...kind, key: keyOf(kind), unread: unreadOf(kind) })),
  };
}

function keysOf(sources: readonly RowSource[]): string[] {
  return sources.flatMap(({ key }) => (key === undefined ? [] : [key]));
}

// The tooltip of the Cluster of a row (SPEC-0011, P2): why it is no link, or, under its name, which the cell may cut,
// that other Clusters name the control plane too; none for a link that says it all, whose cell the host shows whole.
function clusterTooltip({ link, text, tooltip }: ControlPlaneRowCells["cluster"]): ReactElement | undefined {
  if (tooltip.length === 0) return undefined;
  return (
    <div className={styles.tooltip}>
      <TooltipLines lines={link ? [text, ...tooltip] : tooltip} />
    </div>
  );
}

// The Replicas of a control plane (SPEC-0011, "The list", Replicas; P8): the available of the desired, and in the
// tooltip every counter in the word of what it counts, with who sets the desired after the first, the spinner of the
// host in its place while the Clusters that would tell it still load.
function ReplicasView({ cell }: { cell: ControlPlaneRowCells["replicas"] }) {
  const [first, ...others] = cell.tooltip;

  return (
    <WithTooltip
      tooltip={
        <div className={styles.tooltip}>
          <div>
            {first}
            {cell.setByPending ? <Spinner data-testid={`${CELL_TEST_ID}-set-by-pending`} /> : null}
          </div>
          <TooltipLines lines={others} />
        </div>
      }
      expandable={false}
      data-testid={`${CELL_TEST_ID}-replicas`}
    >
      {cell.text}
    </WithTooltip>
  );
}

// Why a control plane has no health (SPEC-0011, "The list", Condition): N/A for a deleting one, with the reason of its
// `Deleting` and the first line of its message, where it writes them, in the tooltip.
function noHealthWords({ tooltip }: ControlPlaneRowCells["condition"]): ReactElement {
  return (
    <div className={styles.tooltip}>
      <TooltipLines lines={tooltip.length === 0 ? ["No health"] : tooltip} />
    </div>
  );
}

// What the list says in the place of its rows when it is ready with none, in the words of the lists of the other kinds;
// and, for a Cluster of the filter whose control plane is of a kind that the page could not read, why, in the words of
// the details of that control plane (SPEC-0011, "Notes and deviations").
function EmptyWords({
  filter,
  read,
  kubeadm,
}: {
  filter: DetailsAddress;
  read: ControlPlaneFilterRead;
  kubeadm: Availability;
}) {
  const lines = read.read === "unread" ? unreadControlPlaneLines(read.address, read.resolution, kubeadm) : undefined;

  if (lines !== undefined) {
    return (
      <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-filter-unread`}>
        {lines.map((line) => (
          <div key={line}>{line}</div>
        ))}
      </div>
    );
  }
  return (
    <FilterEmptyWords
      filter={filter}
      {...(read.read === "unread" ? { read: "pending", noun: "control planes" } : read)}
      one="control plane"
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

// The two parameters of the page, as the host gives them: the address of the Cluster whose control plane alone the list
// shows (SPEC-0011, P2, "The page and its sidebar entry"), and that of the details (P7).
type ClusterParam = Renderer.Navigation.PageParam<string>;
type DetailsParam = Renderer.Navigation.PageParam<string>;

// A control plane of the list: the object of the host, its row with its cells, and the address of its details.
interface ListRow {
  readonly object: HostObject;
  readonly row: ControlPlaneRow;
  readonly cells: ControlPlaneRowCells;
  readonly address: string;
}

interface ControlPlanesListProps {
  readonly clusterStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the control planes, from the store of the host for Clusters at v1beta2, that of the layout (P1).
const ControlPlanesList = observer(({ clusterStore, details, cluster, extension }: ControlPlanesListProps) => {
  // What the page keeps for its mount (`kind-list.tsx`), over the store of the layout: its items are here the Clusters
  // that name the control planes, and not the rows, whose number the page gives it for the header of the layout.
  const [model] = useState(() => new KindListModel<Cluster>(clusterStore));
  const [source] = useState(() => new ControlPlanePageSource(model));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const kinds = kindsOf(model);
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const dependentAdapters = stores
    .filter((store) => store !== clusterStore)
    .map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds));
  const filterValue = cluster?.get();
  // Every control plane of the namespaces that the page has loaded (P1), and the objects of those that the list shows,
  // which the filter by Cluster keeps (P2) and the layout takes as its rows, keyed on the index, which the model builds
  // anew for each change of what the page read, never on an array of a store, which the host changes in place (AGENTS.md,
  // "Rules That Fail Silently").
  const [listed, filter, items] = useMemo(() => {
    const found = listedControlPlanesOf(index);
    const address = parseDetailsAddress(filterValue);
    const kept = listedControlPlanesOfCluster(index, found, address);

    return [found, address, kept.map(({ object }) => object as unknown as HostObject)] as const;
  }, [index, filterValue]);
  const now = Date.now();

  model.shows(items.length);
  model.memo.sweep();

  // The rows of every one of them, for the details of one that the filter hides too.
  const rows = new Map(
    listed.map((plane): [string, ListRow] => {
      const object = plane.object as unknown as HostObject;
      const row = controlPlaneRowOf(index, plane, now, model.memo);
      const { group, kind } = plane;
      const address = objectAddressOf({ group, kind, namespace: object.getNs() ?? "", name: object.getName() });

      return [object.getId(), { object, row, cells: rowCells(row), address }];
    }),
  );
  const ranks = versionRanks([...rows.values()].map(({ cells }) => cells.version.wanted ?? ""));
  // The cells of a row, by the identity of its object: every object that the layout takes has them.
  const cellsOf = (plane: HostObject): ControlPlaneRowCells | undefined => rows.get(plane.getId())?.cells;
  const { first, joining } = rowSourcesOf(kinds);
  const kubeadm = kindAvailability(KubeadmControlPlane.kind, KUBEADM_DEFINITION, KUBEADM_GROUP);
  const older = olderNotice(kubeadm);
  const notices = listNoticesOfSources(
    state,
    { kind: "control plane", noun: "control planes" },
    [...first, ...joining],
    noticeKindsOf(
      {
        readKinds: [
          kinds.machines,
          kinds.healthChecks,
          ...kinds.templates.values(),
          ...(kinds.tenants === undefined ? [] : [kinds.tenants]),
        ],
      },
      clusterStore,
    ),
    // What the page read, whatever the filter hides.
    listed.length,
    providersObjects(),
  );
  const overList = older === undefined ? notices.overList : [older, ...notices.overList];
  // Not ready with no row while anything may still bring the first one: a load of the Clusters or of a kind of control
  // plane, or a definition by which such a kind is found, that of the KubeadmControlPlanes, whose API the host
  // registers from it, among them (SPEC-0004, P19).
  const definitionsPending =
    kubeadm.state === "checking" ||
    [...kinds.controlPlanes.values()].some(({ resolution }) => resolution.state === "pending");
  // Whatever the filter hides: with a filter that keeps none, the words of the filter say what is still loading.
  const ready = isListOfSourcesReady(state, keysOf(first), keysOf(joining), definitionsPending, listed.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const address = parseObjectAddress(details?.get());
  const openDetails = (value: string | undefined) => {
    if (value !== undefined) details?.set(value);
  };
  // The ways to the other views, from the Cluster column (SPEC-0004, P6) and from the details (P11).
  const host = viewDoors(extension);
  // The name of a control plane in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-control-plane]") ?? [];

    [...names].find((name) => name.dataset.capiControlPlane === value)?.focus();
  };
  const drawerState = controlPlaneDrawerStateOf(
    address,
    { kinds, kubeadm, index, readsNamespace: (namespace) => readsNamespace(source, namespace) },
    (value) => [...rows.values()].find((row) => row.address === value),
  );

  // The model is evaluated again at the earliest time that a result of a control plane that the page read names, that of
  // the details among them, whatever the filter hides.
  useKindListReads(model, {
    layoutKey,
    referenceIds,
    next: nextChangeOf(
      [...rows.values()].map(({ row }) => row.status),
      now,
    ),
  });

  // The panel of a KubeadmControlPlane in the details of the host takes the reads of the page while the page is mounted
  // (SPEC-0011, P15).
  useEffect(() => publishPageSource(source), [source]);

  // The sorting of the columns (SPEC-0011, "The list"; SPEC-0004, P28): the Cluster and the Kind by their pairs with
  // the name, and the Replicas by theirs, as the counters of the Clusters return arrays; a row whose marks of state
  // show the spinner sorts after every other.
  const sortingCallbacks = {
    name: (plane: HostObject) => plane.getName(),
    namespace: (plane: HostObject) => plane.getNs() ?? "",
    cluster: (plane: HostObject) => [...(cellsOf(plane)?.cluster.sort ?? [])],
    kind: (plane: HostObject) => [...(cellsOf(plane)?.kind.sort ?? [])],
    replicas: (plane: HostObject) => [...(cellsOf(plane)?.replicas.sort ?? [])],
    version: (plane: HostObject) => ranks.get(cellsOf(plane)?.version.wanted ?? "") ?? PENDING_RANK,
    initialized: (plane: HostObject) => cellsOf(plane)?.initialized.sort ?? PENDING_RANK,
    activity: (plane: HostObject) => {
      const cells = cellsOf(plane);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
    },
    condition: (plane: HostObject) => {
      const cells = cellsOf(plane);

      return cells === undefined || cells.pending ? PENDING_RANK : cells.condition.sort;
    },
    status: (plane: HostObject) => cellsOf(plane)?.status.text ?? "",
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (plane: HostObject) => -plane.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no control plane at all (SPEC-0004,
  // P25).
  const inPlaceOfRows = ready && listed.length === 0 ? notices.inPlaceOfRows : undefined;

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

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {overList.length === 0 ? null : (
        <div className={styles.notices}>
          {overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<HostObject, Renderer.K8sApi.KubeApi<HostObject>>
        key={layoutKey}
        tableId={TABLE_ID}
        className={styles.list}
        store={model.reads.adapterOf(clusterStore)}
        dependentStores={dependentAdapters}
        items={items}
        isReady={ready}
        // The name of what the list holds, for the words of the search of the host, which takes it otherwise from the
        // kind of the store of the layout, that of the Clusters (P1).
        resourceName={PAGE_TITLE}
        // No selection and no menu in the rows, and no remove button of the host whatever its store holds selected
        // (SPEC-0001, A7; SPEC-0004, P19). The menu of each row is an empty cell, as the header always has one, so that
        // the columns of the rows line up with their heads; with no menu of the host registered, a right click opens
        // nothing. The own key `onRemove` holds undefined, which the layout spreads over its own. A click on a row
        // opens the details of the extension, never those of the host (SPEC-0004, P13, P15).
        isSelectable={false}
        renderItemMenu={() => null}
        addRemoveButtons={{ onRemove: undefined }}
        onDetails={(plane: HostObject) => openDetails(rows.get(plane.getId())?.address)}
        renderHeaderTitle={PAGE_TITLE}
        // The count of the header, which counts the rows that the list shows (SPEC-0004, P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Cluster column, which orders by the Cluster and then the name (SPEC-0011, P9). With
        // no row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of
        // the Empty state (SPEC-0011, "The states that are not the happy one"), given to the host only then, so that
        // its spinner shows before, and its own words, with the reset of the filters, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "cluster", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <EmptyWords filter={filter} read={controlPlaneFilterRead(index, filter)} kubeadm={kubeadm} />
                  ),
                }
              : {}),
        }}
        // The fields of the host and the words of the cells, made at each call from the row (SPEC-0011, P9).
        searchFilters={[
          (plane: HostObject) => plane.getSearchFields(),
          (plane: HostObject) => [...(cellsOf(plane)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(plane: HostObject) => {
          const listRow = rows.get(plane.getId());

          if (listRow === undefined) return [];

          const { cells, address: value } = listRow;
          const namespace = plane.getNs() ?? "";

          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={plane.getName()} expandable={false} data-testid={`${CELL_TEST_ID}-name`}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-control-plane={value}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(value);
                }}
              >
                {plane.getName()}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            <ClusterCellView
              cell={{ ...cells.cluster, tooltip: clusterTooltip(cells.cluster) }}
              open={() => host.openCluster(namespace, cells.cluster.text)}
              cellTestId={CELL_TEST_ID}
              classes={CLASSES}
            />,
            // The Kind, with its group and "externally managed" in the tooltip, the Version, with the count of each
            // version, and Initialized (SPEC-0011, "The list"; P8).
            <LinesCellView cell={cells.kind} testId={`${CELL_TEST_ID}-kind`} classes={CLASSES} />,
            <ReplicasView cell={cells.replicas} />,
            <LinesCellView cell={cells.version} testId={`${CELL_TEST_ID}-version`} classes={CLASSES} />,
            <LinesCellView
              cell={{ text: cells.initialized.text, tooltip: [cells.initialized.tooltip] }}
              testId={`${CELL_TEST_ID}-initialized`}
              classes={CLASSES}
            />,
            cells.pending ? <Spinner /> : <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />,
            // After the health and its causes of stale, the types of the issues that the model returns (P9).
            cells.pending ? (
              <Spinner />
            ) : (
              <HealthCellView cell={cells.condition} none={noHealthWords(cells.condition)} cellTestId={CELL_TEST_ID}>
                <TooltipLines lines={cells.condition.tooltip} />
              </HealthCellView>
            ),
            <HeadlineCellView
              cell={cells.status}
              none={cells.status.none}
              cellTestId={CELL_TEST_ID}
              classes={CLASSES}
            />,
            <KubeObjectAge object={plane} />,
          ];
        }}
      />
      {/* The details, from the row of the page and from what it read, the templates of the infrastructure machines among
          them, which no cell of the list shows (SPEC-0011, "The reads"), or over stores of their own (P15). */}
      <ControlPlaneDetailsDrawer
        address={address}
        state={drawerState}
        index={index}
        templates={providerObjectsOf(kinds.templates)}
        host={host}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface ControlPlanesPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // other views.
  readonly extension: Renderer.LensExtension;
}

// The page of the control planes: the list once the cluster serves Clusters at v1beta2, else the state that says why
// not. The list is keyed by the identity of the store of Clusters, so that a store that the host replaces starts a new
// list.
export const ControlPlanesPage = observer(({ params, extension }: ControlPlanesPageProps) => {
  const state = availability();
  const clusterStore = state.state === "list" ? storeOfModel(Cluster) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (clusterStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <ControlPlanesList
      key={storeKey(clusterStore)}
      clusterStore={clusterStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
