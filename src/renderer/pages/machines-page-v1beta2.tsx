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
// The page has three parameters. `details` holds `<namespace>/<name>` of the Machine whose details are open (SPEC-0004,
// P6): the list sets it, from a click on a row or on its name, which is a button that the keyboard reaches (SPEC-0004,
// P13), and closing the details clears it; the details are a drawer over the list (SPEC-0004, P15). `cluster` holds
// `<namespace>/<name>` of a Cluster (P2): the list then shows the Machines of that Cluster alone, under a chip in its
// header, a button that a click, Enter or Space removes, which clears the parameter; the details of a Cluster set it,
// as an address of the frame, so that Back gives the list of before. `owner` holds `<group>/<Kind>/<namespace>/<name>`
// of an object that controls Machines (SPEC-0009, P10; SPEC-0010, P3): the list then shows the Machines of that owner
// alone, by their owner references, under a chip of its own, which works as that of the Cluster; the details of the
// owner set it, alone. With both, both filters hold and both chips show. The page publishes its reads while it is
// mounted, for the panel of a Machine in the details of the host (P7; SPEC-0004, P16).
//
// What stands around the list, the head of a column, the four cases before the list, the chip of a filter and the words
// of an empty filter by Cluster, is in `kind-list.tsx`, which the page of the MachinePools takes too (SPEC-0010, "Notes
// and deviations"); what the filter by owner reads of its value, and its words, in `owner-address.ts`.

import { Renderer } from "@freelensapp/extensions";
import { computed } from "mobx";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { versionRanks } from "../../common/views/cluster-cells";
import { contextVersions, indexContext, machineRowOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { rowCells } from "../../common/views/machine-cells";
import { fieldsOf, textOf } from "../../common/views/objects";
import { controlledBy, ownerChipWords, ownerEmptyWords, parseOwnerAddress } from "../../common/views/owner-address";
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
import {
  ClusterChip,
  head as columnHead,
  FilterChip,
  FilterEmptyWords,
  kindAvailability,
  kindAvailabilityWords,
  PageState,
  SEARCH,
} from "./kind-list";
import styles from "./machines-page.module.scss";
import { CLUSTERS_PAGE, TREE_PAGE } from "./page-ids";
import { poolDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { ClusterObject, KubeObjectData, MachineObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { MachineRowCells } from "../../common/views/machine-cells";
import type { OwnerFilter } from "../../common/views/owner-address";
import type { KindDescriptor, NamespaceRead, ReadsState } from "../../common/views/read-state";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { MachineApi } from "../api/machine/machine-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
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

// The title of a column, as the lists of two kinds make it (`kind-list.tsx`).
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
};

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

// The Machines that the list shows: every Machine that the page read, or those that each filter that is on keeps. With
// the parameter `cluster`, those of that Cluster alone, which `spec.clusterName` names in the namespace of the Machine
// (P2, fact 2); with `owner`, those that this owner controls, by their owner references (SPEC-0009, P10; SPEC-0010,
// P3). A value that names no Cluster, or no owner, shows none, and the page says so in the place of the rows.
export function listedMachines(items: Machine[], filter: DetailsAddress, owner: OwnerFilter): Machine[] {
  if (filter.state === "invalid" || owner.state === "invalid" || owner.state === "unknown-kind") return [];
  if (filter.state === "closed" && owner.state === "closed") return items;
  return items.filter(
    (machine) =>
      (filter.state === "closed" ||
        ((machine.getNs() ?? "") === filter.namespace &&
          textOf(fieldsOf(machine.spec)?.clusterName) === filter.name)) &&
      (owner.state === "closed" || controlledBy(machine as unknown as KubeObjectData, owner)),
  );
}

// Whether the page knows that the owner of the filter is not there: it read the kind of the owner in the namespace of
// the owner, and holds no such object (SPEC-0009, P10). While that kind is not served, not selected, still loading or
// held back, the page does not know it and never says it: it shows the Machines whose owner references name the owner,
// or the words of a list with none (SPEC-0009, P15; decided while implementing under the delegation for M2).
function isOwnerMissing(state: ReadsState, { owners }: MachinePageKinds, owner: OwnerFilter): boolean {
  if (owner.state !== "owner") return false;

  const store = Object.values(owners).find((kind) => kind.group === owner.group && kind.kind === owner.kind)?.store;

  return (
    store !== undefined &&
    namespaceRead(state, storeKey(store), owner.namespace).state === "read" &&
    !store.items.some((item) => (item.getNs() ?? "") === owner.namespace && item.getName() === owner.name)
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
  // The rows that the list shows, those that the filters keep, which the header of the list counts (P2).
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

  // What the page reads beside its rows, from every Machine that it read, whatever the filters show of them, so that a
  // filter changes no store of the layout. It is read in the render: the host makes the store of a kind of a definition
  // when it is first asked for it, which a derivation of mobx may not do.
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

// What the list says in the place of its rows when it is ready with none. With no filter, or with that by Cluster, the
// words of every list of a kind of a Cluster (`FilterEmptyWords`). With the filter by owner, why it gives no row
// (SPEC-0009, P10, P15; SPEC-0010, P3): a value that names no owner, a namespace that is not selected, an owner that
// is not there, or an owner with no Machine; a namespace whose Machines still load, or are held back after a read that
// failed, says so as it does under the filter by Cluster. With both, a value of `cluster` that names no Cluster, and a
// namespace of the Cluster that the page did not read, come first, since no owner gives a row there (decided while
// implementing under the delegation for M2).
function EmptyWords({
  filter,
  owner,
  missing,
  readOf,
}: {
  filter: DetailsAddress;
  owner: OwnerFilter;
  missing: boolean;
  // How the page read the Machines of a namespace.
  readOf: (namespace: string) => NamespaceRead["state"];
}) {
  const list = { noun: "Machines", testIdPrefix: "capi-machines", classes: CLASSES };
  const cluster = filter.state === "cluster" ? filter : undefined;
  const ofCluster = cluster === undefined ? "read" : readOf(cluster.namespace);

  if (owner.state === "closed" || filter.state === "invalid" || ofCluster !== "read") {
    return <FilterEmptyWords filter={filter} read={ofCluster} {...list} />;
  }
  if (owner.state !== "owner") {
    return (
      <div className={CLASSES.state} role="status" data-testid={`capi-machines-owner-${owner.state}`}>
        {ownerEmptyWords(owner, "read")}
      </div>
    );
  }

  const { namespace, name } = owner;
  const ofOwner = readOf(namespace);

  if (ofOwner === "pending" || ofOwner === "held") {
    return <FilterEmptyWords filter={{ state: "cluster", namespace, name }} read={ofOwner} {...list} />;
  }

  const read = ofOwner === "read" && missing ? "missing" : ofOwner;

  return (
    <div
      className={CLASSES.state}
      role="status"
      data-testid={read === "read" ? "capi-machines-empty" : `capi-machines-owner-${read}`}
    >
      {ownerEmptyWords(owner, read, cluster)}
    </div>
  );
}

// The parameters of the page, as the host gives them: the address of the details (SPEC-0004, P6), the address of the
// Cluster of the filter (P2), and that of the owner of the other filter (SPEC-0009, P10; SPEC-0010, P3).
type DetailsParam = Renderer.Navigation.PageParam<string>;
type ClusterParam = Renderer.Navigation.PageParam<string>;
type OwnerParam = Renderer.Navigation.PageParam<string>;

interface MachinesListProps {
  readonly machineStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly owner: OwnerParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the Machines, from the store of the host for Machines at v1beta2.
const MachinesList = observer(({ machineStore, details, cluster, owner, extension }: MachinesListProps) => {
  const [model] = useState(() => new MachineListModel(machineStore));
  const [source] = useState(() => new MachinePageSource(model));
  const [, setTick] = useState(0);
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const machinesKey = model.machinesKey;
  const kinds = model.kinds();
  // Every Machine that the page read, and those that the list shows, which the filters keep (P2; SPEC-0009, P10), none
  // under an owner that the page knows not to be there, whose words then stand in the place of the rows.
  const read = model.items;
  const filterValue = cluster?.get();
  const ownerValue = owner?.get();
  const filter = useMemo(() => parseDetailsAddress(filterValue), [filterValue]);
  const ownerFilter = useMemo(() => parseOwnerAddress(ownerValue), [ownerValue]);
  const ownerMissing = isOwnerMissing(state, kinds, ownerFilter);
  // Keyed on the array that the model computes anew for each change of the Machines or of the reads, never on the array
  // of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const items = useMemo(
    () => (ownerMissing ? [] : listedMachines(read, filter, ownerFilter)),
    [read, filter, ownerFilter, ownerMissing],
  );

  model.shows(items.length);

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

  // A row for every Machine that the list shows: under a filter the others are not evaluated, and set no timer of the
  // page. The details of a Machine evaluate their own, whatever the filters show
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
  const host: ViewHost = {
    extension,
    openCluster,
    openTree,
    openMachine: openDetails,
    openMachines,
    ...poolDoors(extension),
  };
  // Removing a chip clears its parameter, an entry of the history of the frame as the filter of the overview is (P2;
  // SPEC-0006, P2; SPEC-0009, P10), and leaves the other filter on. The chip leaves with it: when it held the focus, the
  // search of the layout, the control after the chips in the header, takes it, so that the keyboard stays where it was.
  const removeFilter = (param: ClusterParam | OwnerParam | undefined) => (focused: boolean) => {
    param?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chips =
    filter.state === "closed" && ownerFilter.state === "closed" ? undefined : (
      <>
        {filter.state === "closed" ? null : (
          <ClusterChip
            cluster={filter.state === "cluster" ? filter.name : filter.value}
            onRemove={removeFilter(cluster)}
            testId="capi-machines-cluster-chip"
            classes={CLASSES}
          />
        )}
        {ownerFilter.state === "closed" ? null : (
          <FilterChip
            {...ownerChipWords(ownerFilter)}
            onRemove={removeFilter(owner)}
            testId="capi-machines-owner-chip"
            classes={CLASSES}
          />
        )}
      </>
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
  // a filter that keeps none of those that it read has the words of the Empty state.
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;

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
        // The chips of the filters, that of the Cluster first, after the filters of the host, the namespace filter among
        // them (P2; SPEC-0009, P10), and the count of the header, which counts the rows that the list shows (SPEC-0004,
        // P25). The values come from the render: the host calls the customizer from its own (AGENTS.md, "Rules That Fail
        // Silently").
        customizeHeader={
          header === "count" && chips === undefined
            ? undefined
            : ({ filters, info, ...placeholders }) => ({
                ...placeholders,
                filters:
                  chips === undefined ? (
                    filters
                  ) : (
                    <>
                      {filters}
                      {chips}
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
        // Cluster and with that of SPEC-0009, P10 those of its owner, given to the host only then, so that its spinner
        // shows before, and its own words, with the reset of the filters, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "cluster", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <EmptyWords
                      filter={filter}
                      owner={ownerFilter}
                      missing={ownerMissing}
                      readOf={(namespace) => namespaceRead(state, machinesKey, namespace).state}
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
  const owner = params.owner as OwnerParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (machineStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <MachinesList
      key={storeKey(machineStore)}
      machineStore={machineStore}
      details={details}
      cluster={cluster}
      owner={owner}
      extension={extension}
    />
  );
});
