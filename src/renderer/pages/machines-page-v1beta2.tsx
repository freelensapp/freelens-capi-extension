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

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { availabilityOf, CLUSTER_GROUP } from "../../common/views/availability";
import { versionRanks } from "../../common/views/cluster-cells";
import { contextVersions, indexContext, machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { rowCells } from "../../common/views/machine-cells";
import { fieldsOf, textOf } from "../../common/views/objects";
import { isListReady, isLoaded, listNotices, namespaceRead } from "../../common/views/read-state";
import { treeParams } from "../../common/views/tree-address";
import { MACHINE_WORDS } from "../../common/views/words";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Machine } from "../api/machine/machine-v1beta2";
import { Instant, MarkLine, MarkNote, MarksCell, MarkView, ReadOnce } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MachineDetailsDrawer } from "../details/machine-details-drawer";
import { publishPageSource } from "../reads/cluster-source";
import { DefinitionReads } from "../reads/definitions";
import { frameContextOf } from "../reads/frame-context";
import { PageReads, storeKey, storesKey } from "../reads/page-reads";
import { clustersKind, machinePageKinds, machinesKind, storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK, providerObjectsOf, replaceCount } from "./clusters-page-v1beta2";
import styles from "./machines-page.module.scss";
import { CLUSTERS_PAGE, TREE_PAGE } from "./page-ids";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { ClusterObject, MachineObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { MachineRowCells } from "../../common/views/machine-cells";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { MachineApi } from "../api/machine/machine-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { MachinePageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { Icon, KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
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

// The Machines that the list shows (P2): every Machine that the page read, or, with the parameter `cluster`, those of
// that Cluster alone, which `spec.clusterName` names in the namespace of the Machine (fact 2); a value that names no
// Cluster shows none, and the page says so in the place of the rows.
export function listedMachines(items: Machine[], filter: DetailsAddress): Machine[] {
  if (filter.state === "closed") return items;
  if (filter.state === "invalid") return [];
  return items.filter(
    (machine) =>
      (machine.getNs() ?? "") === filter.namespace && textOf(fieldsOf(machine.spec)?.clusterName) === filter.name,
  );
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
  // The rows that the list shows, those that the filter by Cluster keeps, which the header of the list counts (P2).
  readonly #rows: { count: number };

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
    const rows = { count: 0 };

    this.#rows = rows;
    this.reads = new PageReads(
      frameContextOf((storeOfModel(Cluster) ?? machineStore).api as ClusterApi),
      () => rows.count,
    );
  }

  get items(): Machine[] {
    return this.#items.get();
  }

  shows(count: number): void {
    this.#rows.count = count;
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

// The chip of the filter by Cluster, in the header of the list (P2): a button, which a click removes, and Enter and
// Space as they press any button, with the Cluster in its words and what it does in its label. It tells the page
// whether it held the focus, so that the page keeps the focus in the header when the chip leaves. Its click goes on to
// the host as any click in the header does, so that details open over the list close on it as on a click outside them.
function ClusterChip({ cluster, onRemove }: { cluster: string; onRemove: (focused: boolean) => void }) {
  return (
    <button
      type="button"
      className={styles.chip}
      data-testid="capi-machines-cluster-chip"
      aria-label={`Remove the filter by Cluster ${cluster}`}
      onClick={(event) => onRemove(document.activeElement === event.currentTarget)}
    >
      <span className={styles.chipText}>{`Cluster ${cluster}`}</span>
      <Icon small material="close" />
    </button>
  );
}

// What the list says in the place of its rows when it is ready with none (SPEC-0008, "The states that are not the
// happy one", Empty): that the namespaces selected hold no Machine; with the filter of P2, that the Cluster has none
// in its namespace, which the page read, or that the page did not read that namespace, since the namespace filter does
// not select it or its read failed (SPEC-0004, P19, P25), the spinner while it loads; and, for a value of `cluster`
// that names no Cluster, the value as written (decided while implementing, under the delegation for M2).
function EmptyWords({ filter, read }: { filter: DetailsAddress; read: "pending" | "held" | "outside" | "read" }) {
  if (filter.state === "invalid") {
    return (
      <div className={styles.state} role="status" data-testid="capi-machines-filter-invalid">
        {`The address names no Cluster: the value of cluster is "${filter.value}", which is not <namespace>/<name>.`}
      </div>
    );
  }
  if (filter.state === "closed" || read === "read") {
    return (
      <div className={styles.state} role="status" data-testid="capi-machines-empty">
        {filter.state === "closed"
          ? "No Machines in the selected namespaces"
          : `No Machines of ${filter.name} in ${filter.namespace}`}
      </div>
    );
  }
  if (read === "pending") {
    return (
      <div className={styles.state} data-testid="capi-machines-filter-pending">
        <Spinner />
      </div>
    );
  }
  return (
    <div className={styles.state} role="status" data-testid={`capi-machines-filter-${read}`}>
      {read === "outside"
        ? `The namespace ${filter.namespace} of the Cluster ${filter.name} is not selected in the namespace filter, so the page has not read its Machines.`
        : `The Machines of the namespace ${filter.namespace} could not be read, and are held back until a load of them ends well.`}
    </div>
  );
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

// The search of the layout of the host, in its header, by the placeholder that the layout gives it, "Search" and the
// name of its resource (kube-object-list-layout.tsx:279 of Freelens): the input has no role of its own, and the
// namespace filter beside it holds an input too.
const SEARCH = 'input[placeholder^="Search"]';

// The list of the Machines, from the store of the host for Machines at v1beta2.
const MachinesList = observer(({ machineStore, details, cluster, extension }: MachinesListProps) => {
  const [model] = useState(() => new MachineListModel(machineStore));
  const [source] = useState(() => new MachinePageSource(model));
  const [, setTick] = useState(0);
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

    return [address, listedMachines(read, address)] as const;
  }, [read, filterValue]);

  model.shows(items.length);

  const kinds = model.kinds();
  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const referencesKey = referenceIds.join(" ");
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
  // The filter by a Cluster, through the parameter of the page, as the details set theirs: an entry of the history of
  // the frame (P2).
  const openMachines = (namespace: string, name: string) => cluster?.set(detailsAddressOf(namespace, name));
  const host: ViewHost = { extension, openCluster, openTree, openMachine: openDetails, openMachines };
  // Removing the chip clears the parameter, an entry of the history of the frame as the filter of the overview is
  // (P2; SPEC-0006, P2). The chip leaves with it: when it held the focus, the search of the layout, the control after
  // it in the header, takes it, so that the keyboard stays where it was.
  const removeFilter = (focused: boolean) => {
    cluster?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chip =
    filter.state === "closed" ? undefined : (
      <ClusterChip cluster={filter.state === "cluster" ? filter.name : filter.value} onRemove={removeFilter} />
    );
  // The name of a Machine in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine]") ?? [];

    [...names].find((name) => name.dataset.capiMachine === value)?.focus();
  };
  useEffect(() => model.reads.followFilter(), [model]);

  // The reads of the page, for the panel of a Machine in the details of the host, while the page is mounted (P7;
  // SPEC-0004, P16).
  useEffect(() => publishPageSource(source), [source]);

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
        // The chip of the filter by Cluster after the filters of the host, the namespace filter among them (P2), and
        // the count of the header, which counts the rows that the list shows (SPEC-0004, P25). The values come from
        // the render: the host calls the customizer from its own (AGENTS.md, "Rules That Fail Silently").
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
                        header === "none" ? null : <span data-testid="capi-machines-not-counted">not counted</span>,
                      ),
              })
        }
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
              ? { noItems: <EmptyWords filter={filter} read={filterRead} /> }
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

  if (state.state !== "list") return <PageState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (machineStore === undefined) return <PageState availability={{ state: "checking" }} />;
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
