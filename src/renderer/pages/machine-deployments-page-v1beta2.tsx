/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the MachineDeployments at v1beta2 (SPEC-0009, "The pages and their sidebar entries", "The lists", "The
// reads", "The states that are not the happy one"): the list layout of the host, with no selection, no menu and no
// remove button of the host, whose rows are the MachineDeployments of the namespaces that the page has loaded, each
// with the marks that the status model of SPEC-0003 gives it, made by the cells of `machine-deployment-cells.ts` from a
// row that `machineDeploymentRowOf` computes.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves MachineDeployments at v1beta2 (SPEC-0004, P20). It reads its stores through the subscription of the
// layout (SPEC-0004, P19), each through one adapter of the page: the MachineDeployments, and as dependent stores the
// Clusters, the MachineSets, the Machines, the MachineHealthChecks, and the kinds of template of a provider that the
// MachineDeployments read name, each at the version of its contract through the definitions read by name (SPEC-0004,
// P3), of which the list shows nothing until the details show their links, and never a KubeadmConfigTemplate, whose
// list returns, in clear, the content of the files that the spec of each holds (P12); it holds the read of the
// providers as the page of the Clusters holds it (SPEC-0006, P20). It keys the layout by the set of its stores, and
// says what the host hands it of the reads in words, in the place of the rows or over the list (SPEC-0004, P25, P34).
// The rows and the indexes of the context of the model are computed once for each change of their inputs; the model is
// evaluated with the time of each render, and again at the earliest time that a result names. It is an `observer`, and
// follows when the host registers the API of MachineDeployments (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters, those of the page of the Machines. `details` holds `<namespace>/<name>` of the
// MachineDeployment whose details are open (SPEC-0004, P6): the list sets it, from a click on a row or on its name,
// which is a button that the keyboard reaches (SPEC-0004, P13), and closing the details clears it; the details are a
// drawer over the list (SPEC-0004, P15), minimal until the fourth pull request of the spec. `cluster` holds
// `<namespace>/<name>` of a Cluster (SPEC-0009, P5): the list then shows the MachineDeployments of that Cluster alone,
// under a chip in its header, a button that a click, Enter or Space removes, which clears the parameter. The page
// publishes no reads: they serve the panel in the details of the host, which the fourth pull request registers.
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx`: the head of a column, the four cases before the
// list, the chip of the filter by Cluster and the words of an empty filter, the customizer of the header, the model of
// the list and the effects of its reads, and the cells of the Cluster, of the activities and of the health. Which
// MachineDeployments are of a Cluster, `src/common/views/cluster-filter.ts` says (P5). The cells of this module that the
// list of the MachineSets draws alike take the prefix of the test ids and the class names of their page, as those do.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useMemo, useRef, useState } from "react";
import { versionRanks } from "../../common/views/cluster-cells";
import { listedOf } from "../../common/views/cluster-filter";
import { machineDeploymentRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { rowCells } from "../../common/views/machine-deployment-cells";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { MACHINE_DEPLOYMENT_WORDS, REPLICA_WORDS } from "../../common/views/words";
import { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import { NoticeView } from "../components/notice";
import {
  MachineDeploymentDetailsDrawer,
  machineDeploymentDrawerStateOf,
} from "../details/machine-deployment-details-drawer";
import { storeKey, storesKey } from "../reads/page-reads";
import { machineDeploymentPageKinds, machineDeploymentsKind, storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, objectsOf, PENDING_RANK } from "./clusters-page-v1beta2";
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
  TooltipLines,
  useKindListReads,
} from "./kind-list";
import styles from "./machine-deployments-page.module.scss";
import { CLUSTERS_PAGE } from "./page-ids";

import type { Common } from "@freelensapp/extensions";

import type { KubeObjectData, MachineDeploymentObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { FlatLine } from "../../common/views/cluster-cells";
import type { ContextObjects, KindObjects } from "../../common/views/context";
import type {
  DeploymentHealthCell,
  DeploymentReplicasCell,
  MachineDeploymentRowCells,
} from "../../common/views/machine-deployment-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { ReplicaVersionCell } from "../../common/views/replica-cells";
import type { MachineDeploymentApi } from "../api/machine-deployment/machine-deployment-v1beta2";
import type { ShownMachineDeployment } from "../details/machine-deployment-details-drawer";
import type { MachineDeploymentPageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachineDeploymentsTable";

// The title of the page and of its sidebar entry, "Machine Deployments" (SPEC-0009, "The pages and their sidebar
// entries").
export const PAGE_TITLE = MachineDeployment.crd.title;

// The definition of MachineDeployments, by its name (SPEC-0001, A2).
const MACHINE_DEPLOYMENT_DEFINITION = "machinedeployments.cluster.x-k8s.io";

// The plural of the kind, as the words of the page name it.
const NOUN = "MachineDeployments";

// The prefix of the test ids of the page, and that of the cells of a row, for the parts of `kind-list.tsx` too.
const PAGE_TEST_ID = "capi-machine-deployments";
const CELL_TEST_ID = "capi-machine-deployment";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0009, "The lists"; SPEC-0004, P7): those of the domain, then those of state.
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Replicas"), id: "replicas", sortBy: "replicas", className: styles.replicas },
  { title: head(MACHINE_DEPLOYMENT_WORDS.upToDate), id: "up-to-date", sortBy: "upToDate", className: styles.upToDate },
  { title: head("Version"), id: "version", sortBy: "version", className: styles.version },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Status"), id: "status", sortBy: "status", className: styles.status },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves MachineDeployments at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
export function availability(): Availability {
  return kindAvailability(MachineDeployment.kind, MACHINE_DEPLOYMENT_DEFINITION);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` and the cells below take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  chip: styles.chip,
  chipText: styles.chipText,
  nameButton: styles.nameButton,
  link: styles.link,
  tooltip: styles.tooltip,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: Exclude<Availability, { state: "list" }> }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, MachineDeployment.kind, NOUN)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (SPEC-0009, "What the view reads"). The model of a MachineDeployment takes its Cluster, the
// Machines of the MachineSets that it controls, the MachineHealthChecks of its namespace and the read of the providers
// (SPEC-0003, "What it takes and returns"). The MachinePools, the ClusterClasses and the control planes, which no rule
// of its model reads, are given as not served, so that the indexes build nothing of them.
export function contextObjectsOf(
  reads: ReadsState,
  kinds: MachineDeploymentPageKinds,
  deployments: KindObjects<MachineDeploymentObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: objectsOf(kinds.machineSets),
    machineDeployments: deployments,
    machinePools: NONE,
    healthChecks: objectsOf(kinds.healthChecks),
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// What the page keeps for its mount (`kind-list.tsx`), with what it reads beside its rows.
export class MachineDeploymentListModel extends KindListModel<MachineDeployment> {
  // What the page reads beside its rows, from every MachineDeployment that it read, whatever the filter by Cluster
  // shows of them, so that the filter changes no store of the layout. It is read in the render: the host makes the
  // store of a kind of a definition when it is first asked for it, which a derivation of mobx may not do.
  kinds(): MachineDeploymentPageKinds {
    return machineDeploymentPageKinds(this.items as unknown as readonly KubeObjectData[], this.store, this.definitions);
  }
}

// What the cells that the list of the MachineSets draws alike take of their page, as the cells of `kind-list.tsx` do:
// the prefix of the test ids of the cells of a row, and the class names of its stylesheet.
interface CellProps<Cell> {
  readonly cell: Cell;
  readonly cellTestId: string;
  readonly classes: { readonly tooltip: string };
}

// The lines of a message of the project, one after the other, each nested by its indentation (SPEC-0004, P11).
export function MessageLines({ lines }: { lines: readonly FlatLine[] }) {
  return (
    <>
      {lines.map((line, index) => (
        <div key={`line-${index}`} style={{ paddingLeft: `${line.indentation / 2}em` }}>
          {line.text}
        </div>
      ))}
    </>
  );
}

// The Replicas (SPEC-0009, "The lists", Replicas): the available Machines of the desired, and in the tooltip every
// counter in Machines, and after the desired who sets it, with why when the view cannot say it, and the bounds of an
// autoscaler (P8). While the Clusters of an object that a topology owns load, the spinner of the host stands in the
// place of who sets its replicas.
export function ReplicasView({ cell, cellTestId, classes }: CellProps<DeploymentReplicasCell>) {
  const { setBy } = cell;
  const tooltip = (
    <div className={classes.tooltip}>
      {cell.counters.map(({ label, value }, index) => (
        <div key={label}>
          {`${label}: ${value}`}
          {index !== 0 ? null : (
            <>
              {setBy.text === undefined ? null : `, ${setBy.text}`}
              {setBy.pending ? <Spinner data-testid={`${cellTestId}-set-by-pending`} /> : null}
              <TooltipLines lines={setBy.tooltip} />
              {setBy.bounds === undefined ? null : <TooltipLines lines={[setBy.bounds.text, setBy.bounds.tooltip]} />}
            </>
          )}
        </div>
      ))}
    </div>
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={`${cellTestId}-replicas`}>
      {cell.text}
    </WithTooltip>
  );
}

// The Version (SPEC-0009, P3): the version wanted, both when the status reports another, with the count of each in the
// tooltip. It carries no mark.
export function VersionView({ cell, cellTestId, classes }: CellProps<ReplicaVersionCell>) {
  return (
    <WithTooltip
      tooltip={
        <div className={classes.tooltip}>
          <TooltipLines lines={cell.tooltip} />
        </div>
      }
      expandable={false}
      data-testid={`${cellTestId}-version`}
    >
      {cell.text}
    </WithTooltip>
  );
}

// The health, and N/A for an object that is deleting, with the first line of the message of its `Deleting` (SPEC-0009,
// "The lists", Condition).
export function ConditionView({ cell, cellTestId }: Omit<CellProps<DeploymentHealthCell>, "classes">) {
  return (
    <HealthCellView
      cell={cell}
      none={cell.lines.length === 0 ? "No health" : cell.lines.join("\n")}
      cellTestId={cellTestId}
    />
  );
}

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// The up-to-date Machines of the desired (SPEC-0009, P2), and in the tooltip what the status model returns of those
// that are not: an activity under its own word, with the lines of the message that it carries, the message of the
// current MachineSet under its words, or a sentence alone. With nothing to say the cell gives the host no tooltip.
function UpToDateView({ cell }: { cell: MachineDeploymentRowCells["upToDate"] }) {
  const tooltip =
    cell.tooltip.length === 0 ? undefined : (
      <div className={styles.tooltip}>
        {cell.tooltip.map((part, index) => (
          <div key={`part-${index}`}>
            {part.head === undefined ? null : <div>{part.head}</div>}
            <MessageLines lines={part.lines} />
          </div>
        ))}
      </div>
    );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={cellId("up-to-date")}>
      {cell.text}
    </WithTooltip>
  );
}

// The Status of a MachineDeployment (SPEC-0009, "The lists", Status): the headline of the message of `Available`, its
// reason when the message is empty (SPEC-0004, P11), the whole message nested in the tooltip; N/A, with "not written
// yet" in the tooltip, while the MachineDeployment has no `Available`.
function StatusView({ cell }: { cell: MachineDeploymentRowCells["status"] }) {
  const tooltip = cell.reported ? (
    <div className={styles.tooltip}>{cell.lines.length === 0 ? cell.text : <MessageLines lines={cell.lines} />}</div>
  ) : (
    REPLICA_WORDS.notWritten
  );

  return (
    <WithTooltip tooltip={tooltip} expandable={false} data-testid={cellId("status")}>
      {cell.text}
    </WithTooltip>
  );
}

// The parameters of the page, as the host gives them: the address of the details (SPEC-0004, P6), and the address of
// the Cluster of the filter (SPEC-0009, P5).
type DetailsParam = Renderer.Navigation.PageParam<string>;
type ClusterParam = Renderer.Navigation.PageParam<string>;

interface MachineDeploymentsListProps {
  readonly machineDeploymentStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the MachineDeployments, from the store of the host for MachineDeployments at v1beta2.
const MachineDeploymentsList = observer(
  ({ machineDeploymentStore, details, cluster, extension }: MachineDeploymentsListProps) => {
    const [model] = useState(() => new MachineDeploymentListModel(machineDeploymentStore));
    const root = useRef<HTMLDivElement>(null);
    const state = model.reads.state;
    const { key } = model;
    // Every MachineDeployment that the page read, and those that the list shows, which the filter by Cluster keeps.
    const read = model.items;
    const filterValue = cluster?.get();
    // Keyed on the array that the model computes anew for each change of the MachineDeployments or of the reads, never
    // on the array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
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
    const rowsAdapter = model.reads.adapterOf(machineDeploymentStore as unknown as HostStore<MachineDeployment>);
    const dependentAdapters = stores
      .filter((store) => store !== machineDeploymentStore)
      .map((store) => model.reads.adapterOf(store));
    const index = model.indexOf(
      contextObjectsOf(state, kinds, {
        key,
        items: machineDeploymentStore.items as unknown as readonly MachineDeploymentObject[],
      }),
    );
    const now = Date.now();

    model.memo.sweep();

    const shownOf = (
      deployment: MachineDeployment,
    ): ShownMachineDeployment & { readonly cells: MachineDeploymentRowCells } => {
      const row = machineDeploymentRowOf(index, deployment as unknown as MachineDeploymentObject, now, model.memo);

      return { object: deployment, row, cells: rowCells(row) };
    };
    // A row for every MachineDeployment that the list shows: under the filter by Cluster the others are not evaluated.
    const rows = new Map(items.map((deployment) => [deployment.getId(), shownOf(deployment)] as const));
    const ranks = versionRanks([...rows.values()].map(({ cells }) => cells.version.wanted ?? ""));
    const cellsOf = (deployment: MachineDeployment): MachineDeploymentRowCells | undefined =>
      rows.get(deployment.getId())?.cells;
    const notices = listNotices(
      state,
      { ...machineDeploymentsKind(machineDeploymentStore), key },
      noticeKindsOf(kinds, machineDeploymentStore),
      read.length,
      providersObjects(),
    );
    // Not ready while a load of the MachineDeployments runs and the list shows no row, so that the words of the Empty
    // state never come before the MachineDeployments that a running load may bring (SPEC-0004, P19).
    const ready = isListReady(state, key, items.length);
    const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
    const address = parseDetailsAddress(details?.get());
    const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
    // The details of a Cluster, on the page of the Clusters, from the Cluster column (SPEC-0004, P6).
    const openCluster = (namespace: string, name: string) =>
      void extension.navigate(CLUSTERS_PAGE, { details: detailsAddressOf(namespace, name) });
    // Removing the chip clears the parameter, an entry of the history of the frame (SPEC-0009, P5). The chip leaves with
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
          classes={CLASSES}
        />
      );
    // The name of a MachineDeployment in the list, which gets the focus back when its details close (SPEC-0004, P15).
    const focusName = (value: string) => {
      const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine-deployment]") ?? [];

      [...names].find((name) => name.dataset.capiMachineDeployment === value)?.focus();
    };
    // The MachineDeployment of the details, among those that the page read, whatever the filter by Cluster shows of
    // them.
    const drawerState = machineDeploymentDrawerStateOf(address, state, key, (namespace, name) => {
      const deployment = read.find((item) => (item.getNs() ?? "") === namespace && item.getName() === name);

      return deployment === undefined ? undefined : (rows.get(deployment.getId()) ?? shownOf(deployment));
    });

    useKindListReads(model, {
      layoutKey,
      referenceIds,
      // The rows, and the MachineDeployment of the details, which may not be one of them.
      next: nextChangeOf(
        [
          ...[...rows.values()].map(({ row }) => row.status),
          ...(drawerState.state === "shown" ? [drawerState.shown.row.status] : []),
        ],
        now,
      ),
    });

    // The sorting of the columns (SPEC-0009, P6, "The lists"; SPEC-0004, P28): the Cluster column by its pair, and the
    // Replicas and Up to date by theirs, as the counters of the Clusters return arrays; a row whose marks of state show
    // the spinner sorts after every other.
    const sortingCallbacks = {
      name: (deployment: MachineDeployment) => deployment.getName(),
      namespace: (deployment: MachineDeployment) => deployment.getNs() ?? "",
      cluster: (deployment: MachineDeployment) => [...(cellsOf(deployment)?.cluster.sort ?? [])],
      replicas: (deployment: MachineDeployment) => [...(cellsOf(deployment)?.replicas.sort ?? [])],
      upToDate: (deployment: MachineDeployment) => [...(cellsOf(deployment)?.upToDate.sort ?? [])],
      version: (deployment: MachineDeployment) => ranks.get(cellsOf(deployment)?.version.wanted ?? "") ?? PENDING_RANK,
      activity: (deployment: MachineDeployment) => {
        const cells = cellsOf(deployment);

        return cells === undefined || cells.pending ? PENDING_RANK : cells.activity.sort;
      },
      condition: (deployment: MachineDeployment) => {
        const cells = cellsOf(deployment);

        return cells === undefined || cells.pending ? PENDING_RANK : cells.health.sort;
      },
      status: (deployment: MachineDeployment) => cellsOf(deployment)?.status.text ?? "",
      // As the lists of the host sort it, so that the arrow of the column means what it means there.
      age: (deployment: MachineDeployment) => -deployment.getCreationTimestamp(),
    };

    // A notice of the reads stands in the place of the rows only when the page read no MachineDeployment at all
    // (SPEC-0004, P25); a filter by Cluster that keeps none of those that it read has the words of the Empty state.
    const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;
    const filterRead = filter.state === "cluster" ? namespaceRead(state, key, filter.namespace).state : "read";

    return (
      <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
        {notices.overList.length === 0 ? null : (
          <div className={styles.notices}>
            {notices.overList.map((notice) => (
              <NoticeView key={notice.id} notice={notice} />
            ))}
          </div>
        )}
        <KubeObjectListLayout<MachineDeployment, MachineDeploymentApi>
          key={layoutKey}
          tableId={TABLE_ID}
          className={styles.list}
          store={rowsAdapter}
          dependentStores={dependentAdapters}
          items={items}
          isReady={ready}
          // No selection and no menu in the rows, and no remove button of the host whatever its store holds selected
          // (SPEC-0001, A7; SPEC-0004, P19). The menu of each row is an empty cell, as the header always has one, so
          // that the columns of the rows line up with their heads; with no menu of the host registered, a right click
          // opens nothing. The own key `onRemove` holds undefined, which the layout spreads over its own. A click on a
          // row opens the details of the extension, never those of the host (SPEC-0004, P13, P15).
          isSelectable={false}
          renderItemMenu={() => null}
          addRemoveButtons={{ onRemove: undefined }}
          onDetails={(deployment: MachineDeployment) => openDetails(deployment.getNs() ?? "", deployment.getName())}
          renderHeaderTitle={PAGE_TITLE}
          // The chip of the filter by Cluster, and the count of the rows that the list shows (SPEC-0009, P5; SPEC-0004,
          // P25).
          customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
          // The default sort is the Cluster column, which orders by the Cluster and then the name (P6). With no row once
          // the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of the Empty
          // state (SPEC-0009, "The states that are not the happy one"), given to the host only then, so that its spinner
          // shows before, and its own words, with the reset of the filters, when a search matches no row.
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
                        noun={NOUN}
                        testIdPrefix={PAGE_TEST_ID}
                        classes={CLASSES}
                      />
                    ),
                  }
                : {}),
          }}
          // The fields of the host, and the words of the cells (P6), made at each call from the row.
          searchFilters={[
            (deployment: MachineDeployment) => deployment.getSearchFields(),
            (deployment: MachineDeployment) => [...(cellsOf(deployment)?.search ?? [])],
          ]}
          sortingCallbacks={sortingCallbacks}
          renderTableHeader={COLUMNS}
          renderTableContents={(deployment: MachineDeployment) => {
            const cells = cellsOf(deployment);
            const namespace = deployment.getNs() ?? "";
            const name = deployment.getName();

            return [
              // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
              <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
                <button
                  type="button"
                  className={styles.nameButton}
                  data-capi-machine-deployment={detailsAddressOf(namespace, name)}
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
                <ClusterCellView
                  cell={cells.cluster}
                  open={() => openCluster(namespace, cells.cluster.text)}
                  cellTestId={CELL_TEST_ID}
                  classes={CLASSES}
                />
              ),
              cells === undefined ? null : (
                <ReplicasView cell={cells.replicas} cellTestId={CELL_TEST_ID} classes={CLASSES} />
              ),
              cells === undefined ? null : <UpToDateView cell={cells.upToDate} />,
              cells === undefined ? null : (
                <VersionView cell={cells.version} cellTestId={CELL_TEST_ID} classes={CLASSES} />
              ),
              cells === undefined || cells.pending ? (
                <Spinner />
              ) : (
                <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />
              ),
              cells === undefined || cells.pending ? (
                <Spinner />
              ) : (
                <ConditionView cell={cells.health} cellTestId={CELL_TEST_ID} />
              ),
              cells === undefined || cells.pending ? <Spinner /> : <StatusView cell={cells.status} />,
              <KubeObjectAge object={deployment} />,
            ];
          }}
        />
        {/* The details of this pull request show the MachineDeployment from the row of the page alone (SPEC-0009, "Pull
            requests", 2). */}
        <MachineDeploymentDetailsDrawer
          address={address}
          state={drawerState}
          extension={extension}
          close={() => details?.clear()}
          focusName={focusName}
        />
      </div>
    );
  },
);

export interface MachineDeploymentsPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose error boundaries the
  // details take.
  readonly extension: Renderer.LensExtension;
}

// The page of the MachineDeployments: the list once the cluster serves them at v1beta2, else the state that says why
// not. The list is keyed by the identity of the store of MachineDeployments, so that a store that the host replaces
// starts a new list.
export const MachineDeploymentsPage = observer(({ params, extension }: MachineDeploymentsPageProps) => {
  const state = availability();
  const store = state.state === "list" ? storeOfModel(MachineDeployment) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (store === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <MachineDeploymentsList
      key={storeKey(store)}
      machineDeploymentStore={store}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
