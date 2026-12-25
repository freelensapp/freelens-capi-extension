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
// plane reads; no KubeadmConfig, which the tree alone lists, and no KubeadmControlPlaneTemplate, which no page lists
// (P13, "Safety"), also when a Cluster names one of them as its control plane; and no field of the kubeadm
// configuration of a control plane (P4).
// The page reads them through the subscription of the layout (SPEC-0004, P19), each through one adapter, keys the
// layout by the set of its stores, holds the read of the providers as the page of the Clusters holds it (SPEC-0006,
// P20), and says what the host hands it of the reads in words, in the place of the rows or over the list (SPEC-0004,
// P25, P34). The rows and the indexes of the context of the model are computed once for each change of their inputs;
// the model is evaluated with the time of each render, and again at the earliest time that a result names. It is an
// `observer`, and follows when the host registers the API of a kind that it reads (AGENTS.md, "Rules That Fail
// Silently").
//
// The page has one parameter, `details`, which holds `<group>/<Kind>/<namespace>/<name>` of the control plane whose
// details are open, since two rows of a namespace can share a name (P7): the list sets it, from a click on a row or on
// its name, which is a button that the keyboard reaches (SPEC-0004, P13), and closing the details clears it; the
// details are a drawer over the list (SPEC-0004, P15), minimal until the third pull request of the spec. The parameter
// `cluster` comes with the seventh, with its chip. The page publishes no reads: they would serve the panel in the
// details of the host, which the sixth registers.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { CLUSTER_DEFINITION } from "../../common/views/availability";
import { versionRanks } from "../../common/views/cluster-cells";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { controlPlaneRowOf, listedControlPlanesOf } from "../../common/views/context";
import { rowCells } from "../../common/views/control-plane-cells";
import { detailsAddressOf, objectAddressOf, parseObjectAddress } from "../../common/views/details-address";
import { isListOfSourcesReady, listNoticesOfSources } from "../../common/views/read-state";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { NoticeView } from "../components/notice";
import { ControlPlaneDetailsDrawer, controlPlaneDrawerStateOf } from "../details/control-plane-details-drawer";
import { storeKey, storesKey } from "../reads/page-reads";
import { controlPlanePageKinds, storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import {
  ListModel,
  noticeKindsOf,
  objectsOf,
  PENDING_RANK,
  providerObjectsOf,
  replaceCount,
} from "./clusters-page-v1beta2";
import styles from "./control-planes-page.module.scss";
import {
  ActivityView,
  ClusterView,
  ConditionView,
  head as columnHead,
  FilterEmptyWords,
  HeadlineView,
  kindAvailability,
  kindAvailabilityWords,
  olderVersionWords,
  PageState,
  TooltipLines,
} from "./kind-list";
import { CLUSTERS_PAGE } from "./page-ids";

import type { Common } from "@freelensapp/extensions";

import type { ReactElement } from "react";

import type { KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextObjects, ControlPlaneRow, KindObjects } from "../../common/views/context";
import type { ControlPlaneRowCells } from "../../common/views/control-plane-cells";
import type { Notice, ReadsState, RowSource } from "../../common/views/read-state";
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

// The title of a column, as the lists that share `kind-list.tsx` make it.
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
// it takes and returns"). The MachineSets, the MachineDeployments, the MachinePools and the ClusterClasses, which no
// rule of the model of a control plane reads, are given as not served, so that the indexes build nothing of them.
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
  };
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

// A cell of one text whose tooltip is made of lines: the Kind, with its group and "externally managed", the Version,
// with the count of each version, and Initialized (SPEC-0011, "The list"; P8).
function LinesView({ cell, text, lines }: { cell: string; text: string; lines: readonly string[] }) {
  return (
    <WithTooltip
      tooltip={
        <div className={styles.tooltip}>
          <TooltipLines lines={lines} />
        </div>
      }
      expandable={false}
      data-testid={`${CELL_TEST_ID}-${cell}`}
    >
      {text}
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

// The parameter of the page that holds the address of the details (SPEC-0011, P7), as the host gives it.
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
  readonly extension: Renderer.LensExtension;
}

// The list of the control planes, from the store of the host for Clusters at v1beta2, that of the layout (P1).
const ControlPlanesList = observer(({ clusterStore, details, extension }: ControlPlanesListProps) => {
  // The model of the page of the Clusters, whose items are here the Clusters that name the control planes; the header
  // of the layout counts the rows that the page gives it.
  const [{ model, shown }] = useState(() => {
    const count = { count: 0 };

    return { model: new ListModel(clusterStore, () => count.count), shown: count };
  });
  const [, setTick] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const kinds = controlPlanePageKinds(
    model.items as unknown as readonly KubeObjectData[],
    clusterStore,
    model.definitions,
  );
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const referencesKey = referenceIds.join(" ");
  const dependentAdapters = stores
    .filter((store) => store !== clusterStore)
    .map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(contextObjectsOf(state, kinds));
  // The control planes of the namespaces that the page has loaded (P1), and their objects, which the layout takes as
  // its rows, keyed on the index, which the model builds anew for each change of what the page read, never on an array
  // of a store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const [listed, items] = useMemo(() => {
    const found = listedControlPlanesOf(index);

    return [found, found.map(({ object }) => object as unknown as HostObject)] as const;
  }, [index]);
  const now = Date.now();

  shown.count = items.length;
  model.memo.sweep();

  const rows = new Map(
    listed.map((plane, position): [string, ListRow] => {
      const object = items[position];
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
    noticeKindsOf({ readKinds: [kinds.machines, kinds.healthChecks] }, clusterStore),
    items.length,
    providersObjects(),
  );
  const overList = older === undefined ? notices.overList : [older, ...notices.overList];
  // Not ready with no row while anything may still bring the first one: a load of the Clusters or of a kind of control
  // plane, or a definition by which such a kind is found, that of the KubeadmControlPlanes, whose API the host
  // registers from it, among them (SPEC-0004, P19).
  const definitionsPending =
    kubeadm.state === "checking" ||
    [...kinds.controlPlanes.values()].some(({ resolution }) => resolution.state === "pending");
  const ready = isListOfSourcesReady(state, keysOf(first), keysOf(joining), definitionsPending, items.length);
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
  const address = parseObjectAddress(details?.get());
  const openDetails = (value: string | undefined) => {
    if (value !== undefined) details?.set(value);
  };
  // The details of a Cluster, on the page of the Clusters, from the Cluster column (SPEC-0004, P6).
  const openCluster = (namespace: string, name: string) =>
    void extension.navigate(CLUSTERS_PAGE, { details: detailsAddressOf(namespace, name) });
  // The name of a control plane in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-control-plane]") ?? [];

    [...names].find((name) => name.dataset.capiControlPlane === value)?.focus();
  };
  const drawerState = controlPlaneDrawerStateOf(address, { kinds, kubeadm, index }, (value) =>
    [...rows.values()].find((row) => row.address === value),
  );

  useEffect(() => model.reads.followFilter(), [model]);

  // The read of the providers, which every view of the frame holds while it is mounted (SPEC-0006, P20).
  useEffect(() => holdProvidersRead(), []);

  // A store that leaves the set of the page loses what it loaded (SPEC-0004, P19).
  useEffect(() => model.reads.retain(layoutKey.split(" ")), [model, layoutKey]);

  // The GET of a definition that the store of definitions does not give, from an effect, never from a render
  // (SPEC-0011, "The reads"; SPEC-0004, P3).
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
  const inPlaceOfRows = ready && items.length === 0 ? notices.inPlaceOfRows : undefined;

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
        // The count of the header, which counts the rows that the list shows (SPEC-0004, P25). The values come from the
        // render: the host calls the customizer from its own (AGENTS.md, "Rules That Fail Silently").
        customizeHeader={
          header === "count"
            ? undefined
            : ({ info, ...placeholders }) => ({
                ...placeholders,
                info: replaceCount(
                  info,
                  header === "none" ? null : <span data-testid={`${PAGE_TEST_ID}-not-counted`}>not counted</span>,
                ),
              })
        }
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
                    <FilterEmptyWords
                      filter={{ state: "closed" }}
                      read="read"
                      noun="control planes"
                      testIdPrefix={PAGE_TEST_ID}
                      classes={CLASSES}
                    />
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
            <ClusterView
              cell={cells.cluster}
              tooltip={clusterTooltip(cells.cluster)}
              open={() => openCluster(namespace, cells.cluster.text)}
              testIdPrefix={CELL_TEST_ID}
              classes={CLASSES}
            />,
            <LinesView cell="kind" text={cells.kind.text} lines={cells.kind.tooltip} />,
            <ReplicasView cell={cells.replicas} />,
            <LinesView cell="version" text={cells.version.text} lines={cells.version.tooltip} />,
            <LinesView cell="initialized" text={cells.initialized.text} lines={[cells.initialized.tooltip]} />,
            cells.pending ? <Spinner /> : <ActivityView cell={cells.activity} testIdPrefix={CELL_TEST_ID} />,
            // After the health and its causes of stale, the types of the issues that the model returns (P9).
            cells.pending ? (
              <Spinner />
            ) : (
              <ConditionView cell={cells.condition} none={noHealthWords(cells.condition)} testIdPrefix={CELL_TEST_ID}>
                <TooltipLines lines={cells.condition.tooltip} />
              </ConditionView>
            ),
            <HeadlineView cell={cells.status} none={cells.status.none} testIdPrefix={CELL_TEST_ID} classes={CLASSES} />,
            <KubeObjectAge object={plane} />,
          ];
        }}
      />
      {/* The details of this pull request show the control plane from the row of the page alone (SPEC-0011, "Pull
          requests", 1). */}
      <ControlPlaneDetailsDrawer
        address={address}
        state={drawerState}
        extension={extension}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface ControlPlanesPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose error boundaries the
  // details take.
  readonly extension: Renderer.LensExtension;
}

// The page of the control planes: the list once the cluster serves Clusters at v1beta2, else the state that says why
// not. The list is keyed by the identity of the store of Clusters, so that a store that the host replaces starts a new
// list.
export const ControlPlanesPage = observer(({ params, extension }: ControlPlanesPageProps) => {
  const state = availability();
  const clusterStore = state.state === "list" ? storeOfModel(Cluster) : undefined;
  const details = params.details as DetailsParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (clusterStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <ControlPlanesList
      key={storeKey(clusterStore)}
      clusterStore={clusterStore}
      details={details}
      extension={extension}
    />
  );
});
