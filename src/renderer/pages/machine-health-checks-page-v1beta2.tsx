/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page "Machine Health Checks" (SPEC-0013, P1 to P3, P13): the list layout of the host, with no selection, no menu and
// no remove button of the host, whose rows are the MachineHealthChecks of the namespaces that the page has loaded, each
// with the marks that the status model of SPEC-0003 gives it, made by the cells of `health-check-cells.ts` from a row that
// `healthCheckRowOf` computes.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves MachineHealthChecks at `v1beta2` (SPEC-0004, P20). The store of the layout is that of the checks, and
// the stores of what their model takes are its dependent stores, the Clusters and the Machines. The page reads them
// through the subscription of the layout (SPEC-0004, P19), each through one adapter, within the budget of the watches of
// a page, holds the read of the providers as the page of the Clusters holds it (SPEC-0006, P20), and says what the host
// hands it of the reads in words, in the place of the rows or over the list (SPEC-0004, P25, P34). It follows no
// reference to a kind of a provider, so it asks for no definition, and reads no Secret, no KubeadmConfig, no Node, no Pod
// and no template or request of a remediation (SPEC-0013, P13). It is an `observer`, and follows when the host registers
// the API of a kind that it reads (AGENTS.md, "Rules That Fail Silently").
//
// The page has two parameters: `cluster`, the address of the Cluster whose checks alone the list shows, with its chip in
// the header of the list (SPEC-0013, P3; SPEC-0009, P5), and `details`, the address of the check whose details are open
// over the list (SPEC-0004, P6; SPEC-0013, P6).
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx`.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useMemo, useRef, useState } from "react";
import { listedOf } from "../../common/views/cluster-filter";
import { healthCheckRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { rowCells } from "../../common/views/health-check-cells";
import { nextChangeOf } from "../../common/views/next-change";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { MachineHealthCheck } from "../api/machine-health-check/machine-health-check-v1beta2";
import { MarkNote, MarksCell, MarkView } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MachineHealthCheckDetailsDrawer } from "../details/machine-health-check-details-drawer";
import { storeKey, storesKey } from "../reads/page-reads";
import { machineHealthCheckPageKinds, machineHealthChecksKind, storeOfModel } from "../reads/page-stores";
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
  LinesCellView,
  PageState,
  SEARCH,
  TooltipLines,
  useKindListReads,
} from "./kind-list";
import styles from "./machine-health-checks-page.module.scss";
import { ReplicaPageSource, replicaDetailsOf } from "./replica-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { MachineHealthCheckObject } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextObjects, HealthCheckRow, KindObjects } from "../../common/views/context";
import type {
  HealthCheckRemediationCell,
  HealthCheckRowCells,
  HealthCheckTextCell,
} from "../../common/views/health-check-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { MachineHealthCheckApi } from "../api/machine-health-check/machine-health-check-v1beta2";
import type { MachineHealthCheckSource } from "../details/machine-health-check-details";
import type { MachineHealthCheckPageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";
import type { NotListed } from "./kind-list";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort (SPEC-0013, P1; SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachineHealthChecksTable";

// The title of the page and of its sidebar entry (SPEC-0013, P1).
export const PAGE_TITLE = MachineHealthCheck.crd.title;

// The definition of the MachineHealthChecks, by its name (SPEC-0001, A2).
const CHECK_DEFINITION = "machinehealthchecks.cluster.x-k8s.io";

// The plural of the kind, as the words of the page name it.
const NOUN = "MachineHealthChecks";

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-machine-health-checks";
const CELL_TEST_ID = "capi-machine-health-check";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (P2; SPEC-0004, P7): those of the domain, then those of state. There is no Status column,
// since the kind has no condition that sums it up with a message (SPEC-0003, P11).
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Cluster"), id: "cluster", sortBy: "cluster", className: styles.cluster },
  { title: head("Targets"), id: "targets", sortBy: "targets", className: styles.targets },
  { title: head("Unhealthy"), id: "unhealthy", sortBy: "unhealthy", className: styles.unhealthy },
  { title: head("Remediation"), id: "remediation", sortBy: "remediation", className: styles.remediation },
  { title: head("Activity"), id: "activity", sortBy: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", sortBy: "condition", className: styles.condition },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves MachineHealthChecks at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
function availability(): Availability {
  return kindAvailability(MachineHealthCheck.kind, CHECK_DEFINITION);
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
      words={kindAvailabilityWords(state, MachineHealthCheck.kind, NOUN)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (P13). The model of a check takes its Cluster, the Machines that its targets name and the read
// of the providers (SPEC-0003, "What it takes and returns"). Every other kind, which the page does not read, is given as
// not served, so that the indexes build nothing of it.
function contextObjectsOf(
  reads: ReadsState,
  kinds: MachineHealthCheckPageKinds,
  healthChecks: KindObjects<MachineHealthCheckObject>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks,
    clusterClasses: NONE,
    // The read of the providers, which every view of the frame shares (SPEC-0006, P20).
    providers: providersObjects(),
    controlPlanes: new Map(),
  };
}

// The reads of the page (`ReplicaPageSource`), with the MachineHealthChecks as its `healthChecks`, by which a view of one
// check knows them.
class HealthCheckPageSource
  extends ReplicaPageSource<MachineHealthCheck, MachineHealthCheckPageKinds>
  implements MachineHealthCheckSource
{
  constructor(model: KindListModel<MachineHealthCheck>) {
    super(model, {
      rowsKind: machineHealthChecksKind,
      kindsOf: (_items, store) => machineHealthCheckPageKinds(store),
      contextOf: contextObjectsOf,
    });
  }

  healthChecks(): KindObjects<MachineHealthCheckObject> {
    return this.rows();
  }
}

// The details over the list, over the reads of the page, which it publishes while it is mounted (P13; SPEC-0004, P31).
const HealthCheckDetails = replicaDetailsOf(
  (model: KindListModel<MachineHealthCheck>) => new HealthCheckPageSource(model),
  MachineHealthCheckDetailsDrawer,
);

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// A cell of a count, whole in its tooltip before the lines that say more of it, since the column may cut it; N/A is never
// cut, and is left out. With no line the host shows the text of the cell in a tooltip of its own.
function CountView({ cell: { text, tooltip }, column }: { cell: HealthCheckTextCell; column: string }) {
  const lines = tooltip.length === 0 || text === "N/A" ? tooltip : [text, ...tooltip];

  return <LinesCellView cell={{ text, tooltip: lines }} testId={cellId(column)} classes={CLASSES} />;
}

// Whether remediation is allowed (P2): the mark of the model and, after Allowed, how many more are, with the words of
// why, whole, in the tooltip; or N/A with why.
function RemediationView({ cell }: { cell: HealthCheckRemediationCell }) {
  if (cell.mark === undefined) {
    return (
      <LinesCellView cell={{ text: "N/A", tooltip: cell.tooltip }} testId={cellId("remediation")} classes={CLASSES} />
    );
  }

  const whole = cell.more === undefined ? cell.mark.word : `${cell.mark.word}, ${cell.more}`;

  return (
    <MarksCell tooltip={<TooltipLines lines={[whole, ...cell.tooltip]} />} data-testid={cellId("remediation")}>
      <MarkView mark={cell.mark} data-testid={cellId("remediation-mark")} />
      {cell.more === undefined ? null : <MarkNote>{cell.more}</MarkNote>}
    </MarksCell>
  );
}

// The two parameters of the page, as the host gives them: the address of the Cluster whose checks alone the list shows
// (P3), and that of the details (SPEC-0004, P6).
type ClusterParam = Renderer.Navigation.PageParam<string>;
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface HealthChecksListProps {
  readonly checkStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the health checks, from the store of the host for MachineHealthChecks at v1beta2.
const HealthChecksList = observer(({ checkStore, details, cluster, extension }: HealthChecksListProps) => {
  const [model] = useState(() => new KindListModel<MachineHealthCheck>(checkStore));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const { key } = model;
  // Every check that the page read, and those that the list shows, which the filter by Cluster keeps (P3), keyed on the
  // array that the model computes anew for each change of the checks or of the reads, never on the array of the store,
  // which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const read = model.items;
  const filterValue = cluster?.get();
  const [filter, items] = useMemo(() => {
    const address = parseDetailsAddress(filterValue);

    return [address, listedOf(read, address)] as const;
  }, [read, filterValue]);

  model.shows(items.length);

  const kinds = machineHealthCheckPageKinds(checkStore);
  const { stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const rowsAdapter = model.reads.adapterOf(checkStore as unknown as HostStore<MachineHealthCheck>);
  const dependentAdapters = stores.filter((store) => store !== checkStore).map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(
    contextObjectsOf(state, kinds, { key, items: checkStore.items as unknown as readonly MachineHealthCheckObject[] }),
  );
  const now = Date.now();

  model.memo.sweep();

  const shownOf = (check: MachineHealthCheck) => {
    const row = healthCheckRowOf(index, check, now, model.memo);

    return { row, cells: rowCells(row) };
  };
  // A row for every check that the list shows: under the filter by Cluster the others are not evaluated.
  const rows = new Map(items.map((check) => [check.getId(), shownOf(check)] as const));
  const cellsOf = (check: MachineHealthCheck): HealthCheckRowCells | undefined => rows.get(check.getId())?.cells;
  const notices = listNotices(
    state,
    { ...machineHealthChecksKind(checkStore), key },
    noticeKindsOf(kinds, checkStore),
    read.length,
    providersObjects(),
  );
  // Not ready while a load of the checks runs and the list shows no row, so that the words of the Empty state never come
  // before the checks that a running load may bring (SPEC-0004, P19).
  const ready = isListReady(state, key, items.length);
  const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // The details of a Cluster, on the page of the Clusters, from the Cluster column (P2; SPEC-0004, P6).
  const doors = viewDoors(extension);
  const { openCluster } = doors;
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
  // The name of a check in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine-health-check]") ?? [];

    [...names].find((name) => name.dataset.capiMachineHealthCheck === value)?.focus();
  };
  // What a row says changes with its status and with the outputs of P5, which name a time of their own.
  const resultsOf = ({ status, outputs }: HealthCheckRow) => [status, outputs];

  useKindListReads(model, {
    layoutKey,
    // No reference of a check is followed (P13).
    referenceIds: [],
    // The rows alone: the details have a clock of their own.
    next: nextChangeOf(
      [...rows.values()].flatMap(({ row }) => resultsOf(row)),
      now,
    ),
  });

  // The rank of a column that shows the spinner while an input of the model loads: after every other row, one that reads
  // N/A too, whose own rank has no bound.
  const loadedRank = (check: MachineHealthCheck, rankOf: (cells: HealthCheckRowCells) => number) => {
    const cells = cellsOf(check);

    return cells === undefined || cells.pending ? PENDING_RANK : Math.min(rankOf(cells), PENDING_RANK - 1);
  };
  // The sorting of the columns (P2; SPEC-0004, P28): the Cluster and Remediation by their pairs, which the host compares
  // element by element.
  const sortingCallbacks = {
    name: (check: MachineHealthCheck) => check.getName(),
    namespace: (check: MachineHealthCheck) => check.getNs() ?? "",
    cluster: (check: MachineHealthCheck) => [...(cellsOf(check)?.cluster.sort ?? [])],
    targets: (check: MachineHealthCheck) => cellsOf(check)?.targets.sort ?? PENDING_RANK,
    unhealthy: (check: MachineHealthCheck) => loadedRank(check, ({ unhealthy }) => unhealthy.sort),
    remediation: (check: MachineHealthCheck) => [...(cellsOf(check)?.remediation.sort ?? [])],
    activity: (check: MachineHealthCheck) => loadedRank(check, ({ activity }) => activity.sort),
    condition: (check: MachineHealthCheck) => loadedRank(check, ({ condition }) => condition.sort),
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (check: MachineHealthCheck) => -check.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no check at all (SPEC-0004, P25); a
  // filter by Cluster that keeps none of those that it read has the words of that filter (`FilterEmptyWords`).
  const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      {notices.overList.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.overList.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      <KubeObjectListLayout<MachineHealthCheck, MachineHealthCheckApi>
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
        onDetails={(check: MachineHealthCheck) => openDetails(check.getNs() ?? "", check.getName())}
        renderHeaderTitle={PAGE_TITLE}
        // The chip of the filter by Cluster, and the count of the rows that the list shows (P3; SPEC-0004, P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Cluster column ("The list of the health checks"). With no row once the list is ready, a
        // notice stands in the place of the rows (SPEC-0004, P25), else the words of the Empty state, given to the host
        // only then, so that its spinner shows before, and its own words, with the reset of the filters, when a search
        // matches no row.
        tableProps={{
          sortByDefault: { sortBy: "cluster", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems: (
                    <FilterEmptyWords
                      filter={filter}
                      read={filter.state === "cluster" ? namespaceRead(state, key, filter.namespace).state : "read"}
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
          (check: MachineHealthCheck) => check.getSearchFields(),
          (check: MachineHealthCheck) => [...(cellsOf(check)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(check: MachineHealthCheck) => {
          const cells = cellsOf(check);
          const namespace = check.getNs() ?? "";
          const name = check.getName();

          if (cells === undefined) return [];
          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-machine-health-check={detailsAddressOf(namespace, name)}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(namespace, name);
                }}
              >
                {name}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            <ClusterCellView
              cell={cells.cluster}
              open={() => openCluster(namespace, cells.cluster.text)}
              cellTestId={CELL_TEST_ID}
              classes={CLASSES}
            />,
            // Targets and Remediation rest on the check alone, and wait for no other kind.
            <CountView cell={cells.targets} column="targets" />,
            cells.pending ? <Spinner /> : <CountView cell={cells.unhealthy} column="unhealthy" />,
            <RemediationView cell={cells.remediation} />,
            cells.pending ? <Spinner /> : <ActivityCellView cell={cells.activity} cellTestId={CELL_TEST_ID} />,
            cells.pending ? (
              <Spinner />
            ) : (
              <HealthCellView
                cell={cells.condition}
                none={cells.condition.lines.length === 0 ? "No health" : cells.condition.lines.join("\n")}
                cellTestId={CELL_TEST_ID}
              />
            ),
            <KubeObjectAge object={check} />,
          ];
        }}
      />
      <HealthCheckDetails
        model={model}
        address={address}
        host={{ ...doors, openMachineHealthCheck: openDetails }}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface MachineHealthChecksPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // details of a Cluster.
  readonly extension: Renderer.LensExtension;
}

// The page of the health checks: the list once the cluster serves MachineHealthChecks at v1beta2, else the state that
// says why not (SPEC-0004, P20). The list is keyed by the identity of the store of the checks, so that a store that the
// host replaces starts a new list.
export const MachineHealthChecksPage = observer(({ params, extension }: MachineHealthChecksPageProps) => {
  const state = availability();
  const checkStore = state.state === "list" ? storeOfModel(MachineHealthCheck) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (checkStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <HealthChecksList
      key={storeKey(checkStore)}
      checkStore={checkStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
