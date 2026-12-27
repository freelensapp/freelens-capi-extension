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
// MachineHealthChecks, the MachineDrainRules, the owner kinds, the kinds of control plane that the Clusters read name,
// and the kinds of bootstrap object and of infrastructure machine that the Machines read name, each kind of a provider
// at the version of its contract through the definitions read by name (P8; SPEC-0004, P3); it holds the read of the
// providers as the page of the Clusters holds it (SPEC-0006, P20). It keys the layout by the set of its stores, and
// says what the host hands it of the reads in words, in the place of the rows or over the list (SPEC-0004, P25, P34).
// The rows and the indexes of the context of the model are computed once for each change of their inputs; the model is
// evaluated with the time of each render, and again at the earliest time that a result names. It is an `observer`, and
// follows when the host registers the API of Machines (AGENTS.md, "Rules That Fail Silently").
//
// The page has five parameters. `details` holds `<namespace>/<name>` of the Machine whose details are open (SPEC-0004,
// P6): the list sets it, from a click on a row or on its name, which is a button that the keyboard reaches (SPEC-0004,
// P13), and closing the details clears it; the details are a drawer over the list (SPEC-0004, P15). `cluster` holds
// `<namespace>/<name>` of a Cluster (P2): the list then shows the Machines of that Cluster alone, under a chip in its
// header, a button that a click, Enter or Space removes, which clears the parameter; the details of a Cluster set it,
// as an address of the frame, so that Back gives the list of before. `owner` holds `<group>/<Kind>/<namespace>/<name>`
// of an object that controls Machines (SPEC-0009, P10; SPEC-0010, P3): the list then shows the Machines of that owner
// alone, by their owner references, those of a MachineDeployment through the MachineSets that it controls, under a chip
// of its own, which works as that of the Cluster; the details of the owner set it, alone. A control plane of any
// provider that a Cluster read names is such an owner (SPEC-0011, P11), and the page reads nothing more for it.
// `health-check` holds `<namespace>/<name>` of a MachineHealthCheck (SPEC-0013, P8): the list then shows its targets
// alone, by its `status.targets`, under a chip of its own; the details of the check set it, alone, and the page reads
// nothing more for it. `drain-rule` holds `<namespace>/<name>` of a MachineDrainRule (SPEC-0013, P8): the list then shows
// the Machines that the rule applies to, by their labels and by those of their Clusters, under a chip of its own; the
// list and the details of the rules set it, alone, and the page reads nothing more for it. The filters that are on hold
// together, and each shows its chip. The page publishes its reads while it is mounted, for the panel of a Machine in the
// details of the host (P7; SPEC-0004, P16).
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx` (SPEC-0010, "Notes and deviations"): the head of
// a column, the four cases before the list, the chip of a filter and the words of an empty filter by Cluster, the
// customizer of the header, the model of the list and the effects of its reads, and the cells of the Cluster, of the
// activities, of the health and of the status. Which Machines are of a Cluster, `src/common/views/cluster-filter.ts`
// says (SPEC-0009, P5); what the filter by owner reads of its value, and its words,
// `src/common/views/owner-address.ts`; the words of the filters by a health check and by a drain rule,
// `src/common/views/object-filter.ts`; which Machines are the targets of a check,
// `src/common/views/health-check-targets.ts`, and to which a rule applies, `src/common/views/drain-rule-machines.ts`.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useMemo, useRef, useState } from "react";
import { versionRanks } from "../../common/views/cluster-cells";
import { listedOf } from "../../common/views/cluster-filter";
import { machineRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { drainRuleIsValid, listedMachinesOfDrainRule } from "../../common/views/drain-rule-machines";
import { isTargetOf } from "../../common/views/health-check-targets";
import { noHealthWords, rowCells } from "../../common/views/machine-cells";
import { nextChangeOf } from "../../common/views/next-change";
import { OBJECT_FILTERS, objectChipWords, objectEmptyWords } from "../../common/views/object-filter";
import { nameOf, namespaceOf, versionOf } from "../../common/views/objects";
import {
  controlledBy,
  controllersOf,
  ownerAddressOf,
  ownerChipWords,
  ownerEmptyWords,
  parseOwnerAddress,
  throughOf,
} from "../../common/views/owner-address";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { MACHINE_WORDS } from "../../common/views/words";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { Machine } from "../api/machine/machine-v1beta2";
import { MachineVersionView } from "../components/machine-version";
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
  FilterChip,
  FilterEmptyWords,
  HeadlineCellView,
  HealthCellView,
  headerWith,
  KindListModel,
  kindAvailability,
  kindAvailabilityWords,
  PageState,
  SEARCH,
  useKindListReads,
} from "./kind-list";
import styles from "./machines-page.module.scss";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactElement, ReactNode } from "react";

import type { ClusterObject, KubeObjectData, MachineObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { ListedDrainRuleMachines } from "../../common/views/drain-rule-machines";
import type { MachineRowCells } from "../../common/views/machine-cells";
import type { ObjectFilter, ObjectListRead, SetObjectFilter } from "../../common/views/object-filter";
import type { NamedControlPlanes, OwnerAddress, OwnerFilter } from "../../common/views/owner-address";
import type { KindDescriptor, NamespaceRead, ReadsState } from "../../common/views/read-state";
import type { MachineApi } from "../api/machine/machine-v1beta2";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { DefinitionReads } from "../reads/definitions";
import type { MachinePageKinds, PageStore, ReadKind } from "../reads/page-stores";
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
  tooltip: styles.tooltip,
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
// The details of a Machine read the rest: the Machines of the page, for the control plane Machines that its Cluster has
// left (P6), the owner kinds, for the owner of the section Place, as the filter by owner takes them (SPEC-0009, P10),
// and the kinds of control plane that the Clusters read name, for the owner of a control plane Machine, the threshold
// of its certificates (P5) and the causes that skip the stages of a deletion (P6). The ClusterClasses, which neither
// reads, are given as not served, so that the indexes build nothing of them.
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
    drainRules: objectsOf(kinds.drainRules),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: providerObjectsOf(kinds.controlPlanes),
  };
}

// The Machines that the list shows, those that each filter that is on keeps: that by Cluster as every list of a kind
// has it (`listedOf`; P2), and that by owner, which keeps the Machines that this owner controls, by their owner
// references (SPEC-0009, P10; SPEC-0010, P3): those of which one of `controllers` is the controller, the owner itself,
// or the MachineSets of a MachineDeployment (`controllersOf`). A value that names no owner shows none, as one that
// names no Cluster does, and the page says so in the place of the rows.
export function listedMachines(
  items: readonly Machine[],
  filter: DetailsAddress,
  owner: OwnerFilter,
  controllers: readonly OwnerAddress[],
): Machine[] {
  if (owner.state === "invalid" || owner.state === "unknown-kind") return [];

  const listed = listedOf(items, filter);

  return owner.state === "closed"
    ? listed
    : listed.filter((machine) =>
        controllers.some((controller) => controlledBy(machine as unknown as KubeObjectData, controller)),
      );
}

// Those of the Machines that are targets of the health check of the third filter (SPEC-0013, P4, P8), by its
// `status.targets` alone: every one without that filter, and none for a value that names no check and for a check that
// the page has not, whose words then stand in the place of the rows.
export function targetsAmong(
  machines: Machine[],
  filter: DetailsAddress,
  check: KubeObjectData | undefined,
): Machine[] {
  if (filter.state === "closed") return machines;
  return filter.state === "invalid" || check === undefined
    ? []
    : machines.filter((machine) => isTargetOf(check, machine as unknown as KubeObjectData));
}

// Those of the Machines to which the drain rule of the fourth filter applies (SPEC-0013, P8, P10): every one without that
// filter, and none while the page does not know them, whose words then stand in the place of the rows.
export function drainedAmong(
  machines: Machine[],
  filter: DetailsAddress,
  applied: ListedDrainRuleMachines | undefined,
): Machine[] {
  if (filter.state === "closed") return machines;
  if (applied?.state !== "read") return [];

  const addresses = new Set(
    applied.machines.map((machine) => detailsAddressOf(namespaceOf(machine) ?? "", nameOf(machine) ?? "")),
  );

  return machines.filter((machine) => addresses.has(detailsAddressOf(machine.getNs() ?? "", machine.getName())));
}

// What a filter by an object of a kind of the page names (SPEC-0013, P8): the object, among those of the namespaces that
// the page has loaded, and how the page read the kind in its namespace, `missing` once it read it and holds no such
// object. Read, for a cluster that does not serve the kind, where there is none, as `setsReadOf` says of the MachineSets,
// and for a filter that names none.
interface NamedObject {
  readonly object: KubeObjectData | undefined;
  readonly read: NamespaceRead["state"] | "missing";
}

function namedObjectOf(
  model: MachineListModel,
  { store }: ReadKind,
  filter: DetailsAddress,
  state: ReadsState,
): NamedObject {
  if (filter.state !== "cluster" || store === undefined) return { object: undefined, read: "read" };

  const { namespace, name } = filter;
  const { state: read } = namespaceRead(state, storeKey(store), namespace);
  const object = model
    .loadedOf(store)
    .find((item) => (item.getNs() ?? "") === namespace && item.getName() === name) as unknown as
    | KubeObjectData
    | undefined;

  return { object, read: read === "read" && object === undefined ? "missing" : read };
}

// How the page stands with the drain rule of the fourth filter: with the rule itself, then with its selectors, one of
// which not valid selects no Machine (SPEC-0013, P11), then with the Clusters, when it asks their labels. The Machines, whose
// words come before these, are read by the page itself (`ObjectEmptyWords`).
function ruleReadOf(
  { object, read }: NamedObject,
  applied: ListedDrainRuleMachines | undefined,
): ObjectListRead | "pending" {
  if (object === undefined || applied === undefined || read !== "read") return read;
  if (!drainRuleIsValid(object)) return "not-valid";
  if (applied.state === "unread") return applied.kind === "clusters" ? "unread-clusters" : "read";
  return applied.state;
}

// How the page read the objects through which the owner of the filter controls its Machines, in the namespace of the
// owner: the MachineSets of a MachineDeployment (SPEC-0009, P10). Read, for an owner that controls its Machines itself,
// and for a cluster that serves no MachineSets, where there is none, as the context of the model says
// (`controlledSetsOf`; decided while implementing under the delegation for M2).
function setsReadOf(state: ReadsState, { owners }: MachinePageKinds, owner: OwnerFilter): NamespaceRead["state"] {
  const { store } = owners.machineSets;

  if (owner.state !== "owner" || throughOf(owner) === undefined || store === undefined) return "read";
  return namespaceRead(state, storeKey(store), owner.namespace).state;
}

// The kinds of control plane that the Clusters read name, and of which namespaces the page read the Clusters, by which
// the filter by owner takes a control plane of another provider (SPEC-0011, P11).
function namedControlPlanesOf(state: ReadsState, { clusters, controlPlanes }: MachinePageKinds): NamedControlPlanes {
  const { store } = clusters;

  return {
    kinds: controlPlanes,
    clustersRead: (namespace) =>
      store !== undefined && namespaceRead(state, storeKey(store), namespace).state === "read",
  };
}

// Whether the page knows that the owner of the filter is not there: it read the kind of the owner, one of the owner
// kinds, the MachineDeployment and the MachineSet among them (SPEC-0009, P10), or of the control planes that the
// Clusters read name (SPEC-0011, P11), in the namespace of the owner, and holds no such object (SPEC-0009, P10). While
// that kind is not served, not selected, named by no Cluster read, still loading or held back, the page does not know
// it and never says it: it shows the Machines whose owner references name the owner, or the words of a list with none
// (SPEC-0009, P15; decided while implementing under the delegation for M2).
function isOwnerMissing(state: ReadsState, { owners, controlPlanes }: MachinePageKinds, owner: OwnerFilter): boolean {
  if (owner.state !== "owner") return false;

  const store = [...Object.values(owners), ...controlPlanes.values()].find(
    (kind) => kind.group === owner.group && kind.kind === owner.kind,
  )?.store;

  return (
    store !== undefined &&
    namespaceRead(state, storeKey(store), owner.namespace).state === "read" &&
    !store.items.some((item) => (item.getNs() ?? "") === owner.namespace && item.getName() === owner.name)
  );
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
    return this.loadedOf<Cluster>(storeOfModel(Cluster)) as unknown as readonly ClusterObject[];
  }

  // What the page reads beside its rows, from every Machine that it read, whatever the filters show of them, so that a
  // filter changes no store of the layout. It is read in the render: the host makes the store of a kind of a definition
  // when it is first asked for it, which a derivation of mobx may not do.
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

// The health, and N/A for a deleting Machine, with the stage of its deletion (SPEC-0008, "The list").
function ConditionView({ cell }: { cell: MachineRowCells["health"] }) {
  return <HealthCellView cell={cell} none={noHealthWords(cell)} cellTestId={CELL_TEST_ID} />;
}

// What the list says in the place of its rows when it is ready with none. With no filter, or with that by Cluster, the
// words of every list of a kind of a Cluster (`FilterEmptyWords`). With the filter by owner, why it gives no row
// (SPEC-0009, P10, P15; SPEC-0010, P3): a value that names no owner, a namespace that is not selected, an owner that is
// not there, or an owner with no Machine; a namespace whose Machines still load, or are held back after a read that
// failed, says so as it does under the filter by Cluster. So do the MachineSets that tell the Machines of a
// MachineDeployment, once its Machines are read: while they load the page knows no Machine of it, and held back after a
// read that failed it says that, never that there is none. With both, a value of `cluster` that names no Cluster, and a
// namespace of the Cluster that the page did not read, come first, since no owner gives a row there (decided while
// implementing under the delegation for M2). The filter by a health check says the same of its check (SPEC-0013, P8),
// after the two others: once each of them could give a row, why the value names no check, that its namespace is not
// selected, that the check is not there, that the checks still load or are held back, or that no Machine is of all that
// the filters name. The filter by a drain rule says the same of its rule, last, and that a selector of the rule is not
// valid, or that the Clusters whose labels it asks could not be read.
function EmptyWords({
  filter,
  owner,
  missing,
  setsRead,
  healthCheck,
  checkRead,
  drainRule,
  ruleRead,
  readOf,
}: {
  filter: DetailsAddress;
  owner: OwnerFilter;
  missing: boolean;
  // How the page read the objects through which the owner controls its Machines (`setsReadOf`).
  setsRead: NamespaceRead["state"];
  healthCheck: DetailsAddress;
  // How the page stands with that check (`namedObjectOf`).
  checkRead: ObjectListRead | "pending";
  drainRule: DetailsAddress;
  // How the page stands with that rule (`ruleReadOf`).
  ruleRead: ObjectListRead | "pending";
  // How the page read the Machines of a namespace.
  readOf: (namespace: string) => NamespaceRead["state"];
}) {
  const list = { noun: "Machines", testIdPrefix: "capi-machines", classes: CLASSES };
  const cluster = filter.state === "cluster" ? filter : undefined;
  const ofCluster = cluster === undefined ? "read" : readOf(cluster.namespace);
  const others = [
    ...(cluster === undefined ? [] : [`${cluster.name} in ${cluster.namespace}`]),
    ...(owner.state === "owner" ? [`${owner.kind} ${owner.name}`] : []),
  ];
  // The words of the filters by an object, none with neither of them: those of the check, then those of the rule once
  // the check could give a row.
  const objectWords = (): ReactElement | undefined => {
    const { healthCheck: ofCheck, drainRule: ofRule } = OBJECT_FILTERS;
    const checkGives =
      healthCheck.state === "closed" ||
      (healthCheck.state === "cluster" && readOf(healthCheck.namespace) === "read" && checkRead === "read");

    if (healthCheck.state !== "closed" && (drainRule.state === "closed" || !checkGives)) {
      return <ObjectEmptyWords of={ofCheck} filter={healthCheck} read={checkRead} readOf={readOf} others={others} />;
    }
    if (drainRule.state === "closed") return undefined;

    const beside = healthCheck.state === "cluster" ? [...others, `${ofCheck.kind} ${healthCheck.name}`] : others;

    return <ObjectEmptyWords of={ofRule} filter={drainRule} read={ruleRead} readOf={readOf} others={beside} />;
  };

  if (filter.state === "invalid" || ofCluster !== "read") {
    return <FilterEmptyWords filter={filter} read={ofCluster} {...list} />;
  }
  if (owner.state === "closed") {
    return objectWords() ?? <FilterEmptyWords filter={filter} read={ofCluster} {...list} />;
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

  if (ofOwner === "read" && !missing && setsRead === "pending") {
    return <FilterEmptyWords filter={{ state: "cluster", namespace, name }} read={setsRead} {...list} />;
  }

  const read = ofOwner !== "read" ? ofOwner : missing ? "missing" : setsRead === "held" ? "sets-held" : "read";

  const ofObjects = read === "read" ? objectWords() : undefined;

  if (ofObjects !== undefined) return ofObjects;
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

// The words of the filter by a health check or by a drain rule in the place of the rows (SPEC-0013, P8), as those of the
// filter by owner. `read` says how the page stands with the object, and "pending" while it still loads what tells its
// Machines: the spinner then, and never that it has none.
function ObjectEmptyWords({
  of,
  filter,
  read,
  readOf,
  others,
}: {
  of: ObjectFilter;
  filter: SetObjectFilter;
  read: ObjectListRead | "pending";
  readOf: (namespace: string) => NamespaceRead["state"];
  // What the other filters that are on name, for the words (`objectEmptyWords`).
  others: readonly string[];
}) {
  const machines = filter.state === "cluster" ? readOf(filter.namespace) : "read";
  // What the page still loads, or holds back, before it knows the Machines of the object: the Machines of that
  // namespace, then what tells which of them, whose held state has words of its own.
  const waits = machines === "read" && read === "pending" ? "pending" : machines;

  if (waits === "pending" || waits === "held") {
    const list = { noun: "Machines", testIdPrefix: "capi-machines", classes: CLASSES };

    return <FilterEmptyWords filter={filter} read={waits} {...list} />;
  }

  const said = waits === "outside" ? "outside" : read === "pending" ? "read" : read;
  const state = filter.state === "invalid" ? "invalid" : said;

  return (
    <div
      className={CLASSES.state}
      role="status"
      data-testid={state === "read" ? "capi-machines-empty" : `capi-machines-${of.param}-${state}`}
    >
      {objectEmptyWords(of, filter, said, others)}
    </div>
  );
}

// The parameters of the page, as the host gives them: the address of the details (SPEC-0004, P6), the address of the
// Cluster of the filter (P2), that of the owner of the second filter (SPEC-0009, P10; SPEC-0010, P3), that of the
// health check of the third and that of the drain rule of the fourth (SPEC-0013, P8).
type DetailsParam = Renderer.Navigation.PageParam<string>;
type ClusterParam = Renderer.Navigation.PageParam<string>;
type OwnerParam = Renderer.Navigation.PageParam<string>;
type HealthCheckParam = Renderer.Navigation.PageParam<string>;
type DrainRuleParam = Renderer.Navigation.PageParam<string>;

interface MachinesListProps {
  readonly machineStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly owner: OwnerParam | undefined;
  readonly healthCheck: HealthCheckParam | undefined;
  readonly drainRule: DrainRuleParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the Machines, from the store of the host for Machines at v1beta2.
const MachinesList = observer((props: MachinesListProps) => {
  const { machineStore, details, cluster, owner, healthCheck, drainRule, extension } = props;
  const [model] = useState(() => new MachineListModel(machineStore));
  const [source] = useState(() => new MachinePageSource(model));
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
  // Read at each render, since the Clusters that load change whether the page takes the kind of the owner, and kept by
  // the value and the state that it gives, which tell all of it, so that the rows are not computed again for nothing.
  const readOwner = parseOwnerAddress(ownerValue, namedControlPlanesOf(state, kinds));
  const ownerFilter = useMemo(() => readOwner, [ownerValue, readOwner.state]);
  const ownerMissing = isOwnerMissing(state, kinds, ownerFilter);
  // Whose Machines the filter by owner keeps, from the MachineSets as last read, and how the page read them (SPEC-0009,
  // P10).
  const setsRead = setsReadOf(state, kinds, ownerFilter);
  const controllers =
    ownerFilter.state === "owner"
      ? controllersOf(
          ownerFilter,
          model.loadedOf(kinds.owners.machineSets.store) as unknown as readonly KubeObjectData[],
        )
      : [];
  // The health check of the third filter, and how the page stands with it (SPEC-0013, P8).
  const checkValue = healthCheck?.get();
  const checkFilter = useMemo(() => parseDetailsAddress(checkValue), [checkValue]);
  const { object: check, read: checkRead } = namedObjectOf(model, kinds.healthChecks, checkFilter, state);
  // The drain rule of the fourth, with the Machines that it applies to, which the index of the page tells: it is built
  // again only when what it reads changes, the rules, the Machines and the Clusters among it.
  const ruleValue = drainRule?.get();
  const ruleFilter = useMemo(() => parseDetailsAddress(ruleValue), [ruleValue]);
  const namedRule = namedObjectOf(model, kinds.drainRules, ruleFilter, state);
  const { object: rule } = namedRule;
  const index = model.indexOf(contextObjectsOf(state, kinds, machinesOf(machineStore)));
  const ruleMachines = useMemo(
    () => (rule === undefined ? undefined : listedMachinesOfDrainRule(index, rule)),
    [index, rule === undefined ? "" : versionOf(rule)],
  );
  const ruleRead = ruleReadOf(namedRule, ruleMachines);
  // Keyed on the array that the model computes anew for each change of the Machines or of the reads, never on the array
  // of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently"), and on the addresses of the
  // controllers as one text, since their array is new at each render: a MachineSet that arrives brings its Machines;
  // and on the version of the health check, whose targets change with its status, and on the Machines of the drain rule.
  const items = useMemo(
    () =>
      ownerMissing
        ? []
        : drainedAmong(
            targetsAmong(listedMachines(read, filter, ownerFilter, controllers), checkFilter, check),
            ruleFilter,
            ruleMachines,
          ),
    [
      read,
      filter,
      ownerFilter,
      ownerMissing,
      controllers.map(ownerAddressOf).join(" "),
      checkFilter,
      check === undefined ? "" : versionOf(check),
      ruleFilter,
      ruleMachines,
    ],
  );

  model.shows(items.length);

  const { referenceIds, stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const machineAdapter = model.reads.adapterOf(machineStore as unknown as HostStore<Machine>);
  const dependentAdapters = stores
    .filter((store) => store !== machineStore)
    .map((store) => model.reads.adapterOf(store));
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
  // With no row under an owner whose MachineSets the page has not read, a count of 0 would be an answer that it does
  // not have: none while they load, and "not counted" while they are held back, as SPEC-0004, P25 says of the rows
  // (decided while implementing under the delegation for M2). So with no row under a health check whose kind the page
  // has not read, and under a drain rule whose kind, or whose Clusters when it asks
  // their labels, it has not read: the first of them that says it.
  const uncounted =
    items.length === 0 && !ownerMissing ? [setsRead, checkRead, ruleRead].find((each) => each !== "read") : undefined;
  const header =
    !ready || uncounted === "pending"
      ? "none"
      : notices.notCounted || uncounted === "held" || uncounted === "unread-clusters"
        ? "not-counted"
        : "count";
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // Every way from the rows and from the details to another view (`view-doors.ts`); a Machine opens in the page itself.
  const host: ViewHost = { ...viewDoors(extension), openMachine: openDetails };
  // Removing a chip clears its parameter, an entry of the history of the frame as the filter of the overview is (P2;
  // SPEC-0006, P2; SPEC-0009, P10), and leaves the other filters on. The chip leaves with it: when it held the focus,
  // the search of the layout, the control after the chips in the header, takes it, so that the keyboard stays where it
  // was.
  const removeFilter = (param: Renderer.Navigation.PageParam<string> | undefined) => (focused: boolean) => {
    param?.clear();
    if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
  };
  const chips = [filter, ownerFilter, checkFilter, ruleFilter].every((each) => each.state === "closed") ? undefined : (
    <>
      {filter.state === "closed" ? null : (
        <ClusterChip
          cluster={filter.state === "cluster" ? filter.name : filter.value}
          onRemove={removeFilter(cluster)}
          testId="capi-machines-cluster-chip"
        />
      )}
      {ownerFilter.state === "closed" ? null : (
        <FilterChip {...ownerChipWords(ownerFilter)} onRemove={removeFilter(owner)} testId="capi-machines-owner-chip" />
      )}
      {checkFilter.state === "closed" ? null : (
        <FilterChip
          {...objectChipWords(OBJECT_FILTERS.healthCheck, checkFilter)}
          onRemove={removeFilter(healthCheck)}
          testId="capi-machines-health-check-chip"
        />
      )}
      {ruleFilter.state === "closed" ? null : (
        <FilterChip
          {...objectChipWords(OBJECT_FILTERS.drainRule, ruleFilter)}
          onRemove={removeFilter(drainRule)}
          testId="capi-machines-drain-rule-chip"
        />
      )}
    </>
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
        // The chips of the filters, that of the Cluster first, and the count of the rows that the list shows (P2;
        // SPEC-0009, P10; SPEC-0004, P25).
        customizeHeader={headerWith({ header, chip: chips, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Cluster column, which orders by the Cluster, the Role and then the name (P3). With no
        // row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of the
        // Empty state (SPEC-0008, "The states that are not the happy one"), with the filter of P2 those of its Cluster,
        // with that of SPEC-0009, P10 those of its owner and with those of SPEC-0013, P8 those of its check or of its
        // rule, given to the host only then, so that its spinner shows before, and its own words, with the reset of the
        // filters, when a search matches no row.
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
                      setsRead={setsRead}
                      healthCheck={checkFilter}
                      checkRead={checkRead}
                      drainRule={ruleFilter}
                      ruleRead={ruleRead}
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
              <ClusterCellView
                cell={cells.cluster}
                open={() => host.openCluster(namespace, cells.cluster.text)}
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
            cells === undefined ? null : (
              <MachineVersionView cell={cells.version} cellTestId={CELL_TEST_ID} tooltipClass={styles.tooltip} />
            ),
            cells === undefined || cells.pending ? (
              <Spinner />
            ) : (
              <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />
            ),
            cells === undefined || cells.pending ? <Spinner /> : <ConditionView cell={cells.health} />,
            // The headline of the message of `Ready`; N/A, with "Ready is not written yet" in the tooltip, while the
            // Machine has none (SPEC-0008, "The list").
            cells === undefined ? null : (
              <HeadlineCellView
                cell={cells.status}
                none="Ready is not written yet"
                cellTestId={CELL_TEST_ID}
                classes={CLASSES}
              />
            ),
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
  const healthCheck = params[OBJECT_FILTERS.healthCheck.param] as HealthCheckParam | undefined;
  const drainRule = params[OBJECT_FILTERS.drainRule.param] as DrainRuleParam | undefined;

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
      healthCheck={healthCheck}
      drainRule={drainRule}
      extension={extension}
    />
  );
});
