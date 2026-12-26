/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of a kind that keeps a number of Machines, the MachineDeployments and the MachineSets, with the body of its
// list, in one place (SPEC-0009, "The pages and their sidebar entries", "The lists", "The reads", "The states that are
// not the happy one"; "Notes and deviations", the third pull request): the list layout of the host, with no selection,
// no menu and no remove button of the host, whose rows are the objects of the kind in the namespaces that the page has
// loaded, each with its cells. A page gives it one object, `ReplicaListSpec`, with what is its own: its kind and its
// words, its columns, its reads, its rows with their cells, and its details. That object is a constant of the module of
// the page: a drawer made inside a render would be another component at each one, and would mount again.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves the kind at v1beta2 (SPEC-0004, P20). It reads its stores through the subscription of the layout
// (SPEC-0004, P19), each through one adapter of the page: that of the kind, and as dependent stores those that the page
// names (`page-stores.ts`); it holds the read of the providers as the page of the Clusters holds it (SPEC-0006, P20).
// It keys the layout by the set of its stores, and says what the host hands it of the reads in words, in the place of
// the rows or over the list (SPEC-0004, P25, P34). The rows and the indexes of the context of the model are computed
// once for each change of their inputs; the model is evaluated with the time of each render, and again at the earliest
// time that a result names. It is an `observer`, and follows when the host registers the API of the kind (AGENTS.md,
// "Rules That Fail Silently").
//
// The page has two parameters, those of the page of the Machines. `details` holds `<namespace>/<name>` of the object
// whose details are open (SPEC-0004, P6): the list sets it, from a click on a row or on its name, which is a button
// that the keyboard reaches (SPEC-0004, P13), and closing the details clears it; the details are a drawer over the list
// (SPEC-0004, P15): the view of a kind over the reads of the page, which takes the model of the list and evaluates its
// object itself (SPEC-0009, P13), or, for a kind whose whole details are not there yet, the shell that shows the row
// that the page has of the object. `cluster` holds `<namespace>/<name>` of a Cluster (SPEC-0009, P5): the list then
// shows the objects of that Cluster alone, under a chip in its header, a button that a click, Enter or Space removes,
// which clears the parameter.
//
// What the lists of every kind of a Cluster share is in `kind-list.tsx`, which this module builds on. Which objects are
// of a Cluster, `src/common/views/cluster-filter.ts` says (P5).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useMemo, useRef, useState } from "react";
import { versionRanks } from "../../common/views/cluster-cells";
import { listedOf } from "../../common/views/cluster-filter";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { nextChangeOf } from "../../common/views/next-change";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { REPLICA_WORDS } from "../../common/views/words";
import { NoticeView } from "../components/notice";
import { kindDrawerStateOf } from "../details/kind-details-drawer";
import { storeKey, storesKey } from "../reads/page-reads";
import { storeOfModel } from "../reads/page-stores";
import { providersObjects } from "../reads/providers-read";
import { noticeKindsOf, PENDING_RANK } from "./clusters-page-v1beta2";
import {
  ActivityCellView,
  ClusterCellView,
  ClusterChip,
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
  TooltipLines,
  useKindListReads,
} from "./kind-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ComponentType, ReactElement } from "react";

import type { KubeObjectData, ObjectStatus } from "../../common/status/index";
import type { ActivityCell, StatusCell } from "../../common/views/cluster-cells";
import type { ContextIndex, ContextObjects, KindObjects, StatusMemo } from "../../common/views/context";
import type { DetailsAddress } from "../../common/views/details-address";
import type { ReadsState } from "../../common/views/read-state";
import type {
  ReplicaClusterCell,
  ReplicaHealthCell,
  ReplicasCell,
  ReplicaVersionCell,
} from "../../common/views/replica-cells";
import type { ViewHost } from "../details/cluster-details-v1beta2";
import type { KindDrawerState } from "../details/kind-details-drawer";
import type { DefinitionReads } from "../reads/definitions";
import type { PageStore, ReadKind } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";
import type { NotListed } from "./kind-list";

type HostObject = Renderer.K8sApi.KubeObject;

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, Spinner, WithTooltip },
} = Renderer;

// What a sorting callback of the layout of the host returns.
type SortValue = string | number | (string | number)[];

// The class names of the stylesheet of the page, which keeps the rules and the widths of its columns.
interface ReplicaListClasses {
  readonly page: string;
  readonly notices: string;
  readonly list: string;
  readonly title: string;
  readonly state: string;
  readonly tooltip: string;
  readonly nameButton: string;
  readonly link: string;
}

// The cells that the two lists have alike, whose sort is a field of each; the Version is sorted by `versionRanks` over
// `version.wanted`, and the Status by its text.
export interface ReplicaListCells {
  readonly cluster: Omit<ReplicaClusterCell, "sort"> & { readonly sort: readonly (string | number)[] };
  readonly replicas: ReplicasCell;
  readonly version: ReplicaVersionCell;
  readonly activity: ActivityCell;
  readonly health: ReplicaHealthCell;
  readonly status: StatusCell;
  readonly search: readonly string[];
  // An input of the model is not loaded yet: the marks of state show the spinner (SPEC-0004, P19).
  readonly pending: boolean;
}

// A column of the list that is of one of the two kinds alone: its cell and its sort. `at` says where its row is, with
// the ways to the other views (`view-doors.ts`), for a cell that opens one.
export interface OwnColumn<Cells> {
  view(cells: Cells, at: { readonly namespace: string; readonly doors: ViewHost }): ReactElement;
  sort(cells: Cells): SortValue;
}

// What the page shows of an object, for its details too: the object of the host and its row.
interface Shown<Kind, Row> {
  readonly object: Kind;
  readonly row: Row;
}

// What the list gives the details over it, whatever their form.
interface DetailsProps {
  readonly address: DetailsAddress;
  // Clears the parameter of the page.
  readonly close: () => void;
  // Gives the focus to the name of an object in the list, by its address.
  readonly focusName: (address: string) => void;
}

// The details of a kind whose whole details are not there yet: what the address shows, with the row that the page has
// of the object (`kind-details-drawer.tsx`).
type RowDetailsProps<Kind, Row> = DetailsProps & { readonly state: KindDrawerState<Shown<Kind, Row>> };

// The details of a kind that has a view of its own, over the reads of the page (SPEC-0009, P13; SPEC-0004, P31), which
// its page makes from the model of the list, with the ways to the other views.
export interface ReadsDetailsProps<Kind extends HostObject> extends DetailsProps {
  readonly model: KindListModel<Kind>;
  readonly host: ViewHost;
}

// What a page says of its kind, a constant of its module.
export interface ReplicaListSpec<Kind extends HostObject, Kinds extends ReplicaKinds, Row extends ReplicaRow, Cells> {
  // The model of the kind, whose store the page reads, its definition, by its name (SPEC-0001, A2), and its plural, as
  // the words of the page name it.
  readonly model: Parameters<typeof storeOfModel>[0] & { readonly kind: string };
  readonly definition: string;
  readonly noun: string;
  // The title of the page and of its sidebar entry.
  readonly title: string;
  // The id of the list, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
  readonly tableId: string;
  // The prefix of the test ids of the page and that of the cells of a row, for the parts of `kind-list.tsx` too, and
  // the attribute by which the name of a row says its object.
  readonly pageTestId: string;
  readonly cellTestId: string;
  readonly nameAttribute: `data-capi-${string}`;
  readonly classes: ReplicaListClasses;
  // The columns in their order, each with a cell of its own (`own`) or one of those that the two lists have alike.
  readonly columns: { title: ReactElement; id: string; sortBy: string; className: string }[];
  readonly own: Readonly<Record<string, OwnColumn<Cells>>>;
  // The kind of the rows and those that the page reads beside them, from every object that it read.
  rowsKind(store: PageStore): ReadKind;
  kindsOf(items: readonly KubeObjectData[], store: PageStore, definitions: DefinitionReads): Kinds;
  // The context of the model, from the reads of the page.
  contextOf(reads: ReadsState, kinds: Kinds, rows: KindObjects<never>): ContextObjects;
  // The row of an object, and its cells.
  rowOf(index: ContextIndex, object: Kind, now: number, memo: StatusMemo): Row;
  cellsOf(row: Row): Cells;
  // The details over the list, in one of the two forms: from the row, or over the reads of the page.
  readonly details:
    | { readonly from: "row"; readonly Drawer: ComponentType<RowDetailsProps<Kind, Row>> }
    | { readonly from: "reads"; readonly Drawer: ComponentType<ReadsDetailsProps<Kind>> };
}

interface ReplicaKinds {
  readonly referenceIds: readonly string[];
  readonly readKinds: readonly ReadKind[];
  readonly stores: readonly PageStore[];
}

interface ReplicaRow {
  readonly status: ObjectStatus;
}

// The Replicas (SPEC-0009, "The lists", Replicas): the available Machines of the desired, and in the tooltip every
// counter in Machines, and after the desired who sets it, with why when the view cannot say it, and the bounds of an
// autoscaler (P8). While the Clusters of an object that a topology owns load, the spinner of the host stands in the
// place of who sets its replicas. It takes the prefix of the test ids of the cells of a row and the class names of its
// page, as the cells of `kind-list.tsx` do.
function ReplicasView({
  cell,
  cellTestId,
  classes,
}: {
  cell: ReplicasCell;
  cellTestId: string;
  classes: { readonly tooltip: string };
}) {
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

// The parameters of the page, as the host gives them: the address of the details (SPEC-0004, P6), and the address of
// the Cluster of the filter (SPEC-0009, P5).
type DetailsParam = Renderer.Navigation.PageParam<string>;
type ClusterParam = Renderer.Navigation.PageParam<string>;

interface ReplicaListProps<
  Kind extends HostObject,
  Kinds extends ReplicaKinds,
  Row extends ReplicaRow,
  Cells extends ReplicaListCells,
> {
  readonly spec: ReplicaListSpec<Kind, Kinds, Row, Cells>;
  readonly store: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list, from the store of the host for the kind at v1beta2.
const ReplicaList = observer(
  <Kind extends HostObject, Kinds extends ReplicaKinds, Row extends ReplicaRow, Cells extends ReplicaListCells>({
    spec,
    store,
    details,
    cluster,
    extension,
  }: ReplicaListProps<Kind, Kinds, Row, Cells>) => {
    const { noun, pageTestId, cellTestId, nameAttribute, classes } = spec;
    const [model] = useState(() => new KindListModel<Kind>(store));
    const root = useRef<HTMLDivElement>(null);
    const state = model.reads.state;
    const { key } = model;
    // Every object that the page read, and those that the list shows, which the filter by Cluster keeps.
    const read = model.items;
    const filterValue = cluster?.get();
    // Keyed on the array that the model computes anew for each change of the objects or of the reads, never on the
    // array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
    const [filter, items] = useMemo(() => {
      const address = parseDetailsAddress(filterValue);

      return [address, listedOf(read, address)] as const;
    }, [read, filterValue]);

    model.shows(items.length);

    // What the page reads beside its rows, from every object that it read, whatever the filter by Cluster shows of
    // them, so that the filter changes no store of the layout. It is read in the render: the host makes the store of a
    // kind of a definition when it is first asked for it, which a derivation of mobx may not do.
    const kinds = spec.kindsOf(read as unknown as readonly KubeObjectData[], store, model.definitions);
    const { referenceIds, stores } = kinds;
    // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
    // nothing again (SPEC-0004, P19).
    const layoutKey = storesKey(stores);
    const rowsAdapter = model.reads.adapterOf(store as unknown as HostStore<Kind>);
    const dependentAdapters = stores.filter((each) => each !== store).map((each) => model.reads.adapterOf(each));
    const index = model.indexOf(spec.contextOf(state, kinds, { key, items: store.items as never[] }));
    const now = Date.now();

    model.memo.sweep();

    const shownOf = (object: Kind): Shown<Kind, Row> & { readonly cells: Cells } => {
      const row = spec.rowOf(index, object, now, model.memo);

      return { object, row, cells: spec.cellsOf(row) };
    };
    // A row for every object that the list shows: under the filter by Cluster the others are not evaluated.
    const rows = new Map(items.map((object) => [object.getId(), shownOf(object)] as const));
    const ranks = versionRanks([...rows.values()].map(({ cells }) => cells.version.wanted ?? ""));
    const cellsOf = (object: Kind): Cells | undefined => rows.get(object.getId())?.cells;
    const notices = listNotices(
      state,
      { ...spec.rowsKind(store), key },
      noticeKindsOf(kinds, store),
      read.length,
      providersObjects(),
    );
    // Not ready while a load of the kind runs and the list shows no row, so that the words of the Empty state never
    // come before the objects that a running load may bring (SPEC-0004, P19).
    const ready = isListReady(state, key, items.length);
    const header = !ready ? "none" : notices.notCounted ? "not-counted" : "count";
    const address = parseDetailsAddress(details?.get());
    const openDetails = (object: Kind) => details?.set(detailsAddressOf(object.getNs() ?? "", object.getName()));
    // The ways to the other views: the details of a Cluster, on the page of the Clusters, from the Cluster column
    // (SPEC-0004, P6), what a column of one kind opens, and what the details name (SPEC-0009, P11).
    const doors = viewDoors(extension);
    // Removing the chip clears the parameter, an entry of the history of the frame (SPEC-0009, P5). The chip leaves
    // with it: when it held the focus, the search of the layout, the control after it in the header, takes it, so that
    // the keyboard stays where it was.
    const removeFilter = (focused: boolean) => {
      cluster?.clear();
      if (focused) root.current?.querySelector<HTMLElement>(SEARCH)?.focus();
    };
    const chip =
      filter.state === "closed" ? undefined : (
        <ClusterChip
          cluster={filter.state === "cluster" ? filter.name : filter.value}
          onRemove={removeFilter}
          testId={`${pageTestId}-cluster-chip`}
        />
      );
    // The name of an object in the list, which gets the focus back when its details close (SPEC-0004, P15).
    const focusName = (value: string) => {
      const names = root.current?.querySelectorAll<HTMLElement>(`[${nameAttribute}]`) ?? [];

      [...names].find((name) => name.getAttribute(nameAttribute) === value)?.focus();
    };
    // The object of the details that show its row, among those that the page read, whatever the filter by Cluster shows
    // of them. A view over the reads of the page finds its object itself: the list evaluates none for it.
    const drawerState: KindDrawerState<Shown<Kind, Row>> =
      spec.details.from === "reads"
        ? { state: "closed" }
        : kindDrawerStateOf<Shown<Kind, Row>>(address, state, key, (namespace, name) => {
            const object = read.find((item) => (item.getNs() ?? "") === namespace && item.getName() === name);

            return object === undefined ? undefined : (rows.get(object.getId()) ?? shownOf(object));
          });
    const detailsProps = { address, close: () => details?.clear(), focusName };

    useKindListReads(model, {
      layoutKey,
      referenceIds,
      // The rows, and the object of the details that show its row, which may not be one of them.
      next: nextChangeOf(
        [
          ...[...rows.values()].map(({ row }) => row.status),
          ...(drawerState.state === "shown" ? [drawerState.shown.row.status] : []),
        ],
        now,
      ),
    });

    const loaded = (cells: Cells | undefined, view: (cells: Cells) => ReactElement) =>
      cells === undefined || cells.pending ? <Spinner /> : view(cells);
    const rank = (cells: Cells | undefined, sort: (cells: Cells) => number) =>
      cells === undefined || cells.pending ? PENDING_RANK : sort(cells);
    const cellProps = { cellTestId, classes };
    // The columns that the two lists have alike, by their sort, each with its cell and its value for the sort
    // (SPEC-0009, P6, "The lists"; SPEC-0004, P28): the Cluster column by its fields and the Replicas by their pair, as
    // the counters of the Clusters return arrays; a row whose marks of state show the spinner sorts after every other.
    // The cells are undefined for an object that left the list since this render.
    const alike: Record<
      string,
      {
        view(object: Kind, cells: Cells | undefined): ReactElement | null;
        sort(object: Kind, cells?: Cells): SortValue;
      }
    > = {
      name: {
        // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
        view: (object) => (
          <WithTooltip tooltip={object.getName()} expandable={false} data-testid={`${cellTestId}-name`}>
            <button
              type="button"
              className={classes.nameButton}
              {...{ [nameAttribute]: detailsAddressOf(object.getNs() ?? "", object.getName()) }}
              onClick={(event) => {
                event.stopPropagation();
                openDetails(object);
              }}
            >
              {object.getName()}
            </button>
          </WithTooltip>
        ),
        sort: (object) => object.getName(),
      },
      namespace: {
        view: (object) => <NamespaceSelectBadge namespace={object.getNs() ?? ""} />,
        sort: (object) => object.getNs() ?? "",
      },
      cluster: {
        view: (object, cells) =>
          cells === undefined ? null : (
            <ClusterCellView
              cell={cells.cluster}
              open={() => doors.openCluster(object.getNs() ?? "", cells.cluster.text)}
              {...cellProps}
            />
          ),
        sort: (_object, cells) => [...(cells?.cluster.sort ?? [])],
      },
      replicas: {
        view: (_object, cells) => (cells === undefined ? null : <ReplicasView cell={cells.replicas} {...cellProps} />),
        sort: (_object, cells) => [...(cells?.replicas.sort ?? [])],
      },
      version: {
        // The version wanted, both when the status reports another, with the count of each in the tooltip, and no mark
        // (SPEC-0009, P3).
        view: (_object, cells) =>
          cells === undefined ? null : (
            <LinesCellView cell={cells.version} testId={`${cellTestId}-version`} classes={classes} />
          ),
        sort: (_object, cells) => ranks.get(cells?.version.wanted ?? "") ?? PENDING_RANK,
      },
      activity: {
        view: (_object, cells) =>
          loaded(cells, ({ activity }) => <ActivityCellView cell={activity} cellTestId={cellTestId} />),
        sort: (_object, cells) => rank(cells, ({ activity }) => activity.sort),
      },
      condition: {
        // The health, and N/A for an object that is deleting, with the first line of the message of its `Deleting`
        // (SPEC-0009, "The lists", Condition).
        view: (_object, cells) =>
          loaded(cells, ({ health }) => (
            <HealthCellView
              cell={health}
              none={health.lines.length === 0 ? "No health" : health.lines.join("\n")}
              cellTestId={cellTestId}
            />
          )),
        sort: (_object, cells) => rank(cells, ({ health }) => health.sort),
      },
      status: {
        // The headline of the message of the `Available` of a MachineDeployment, N/A with "not written yet" in the
        // tooltip while it has none, or what the health of a MachineSet rests on (SPEC-0009, "The lists", Status).
        view: (_object, cells) =>
          loaded(cells, ({ status }) => (
            <HeadlineCellView cell={status} none={REPLICA_WORDS.notWritten} {...cellProps} />
          )),
        sort: (_object, cells) => cells?.status.text ?? "",
      },
      age: {
        view: (object) => <KubeObjectAge object={object} />,
        // As the lists of the host sort it, so that the arrow of the column means what it means there.
        sort: (object) => -object.getCreationTimestamp(),
      },
    };
    const viewOf = (column: string, object: Kind): ReactElement | null => {
      const cells = cellsOf(object);
      const own = spec.own[column];

      if (own === undefined) return alike[column].view(object, cells);
      return cells === undefined ? null : own.view(cells, { namespace: object.getNs() ?? "", doors });
    };
    const sortOf = (column: string, object: Kind): SortValue => {
      const cells = cellsOf(object);
      const own = spec.own[column];

      if (own === undefined) return alike[column].sort(object, cells);
      return cells === undefined ? [] : own.sort(cells);
    };

    // A notice of the reads stands in the place of the rows only when the page has no object of the kind at all
    // (SPEC-0004, P25): after a list that failed, the watch of the host may still bring some. A filter by Cluster that
    // keeps none of them has the words of the filter.
    const inPlaceOfRows = ready && read.length === 0 ? notices.inPlaceOfRows : undefined;
    const filterRead = filter.state === "cluster" ? namespaceRead(state, key, filter.namespace).state : "read";

    return (
      <div className={classes.page} data-testid={`${pageTestId}-page`} ref={root}>
        {notices.overList.length === 0 ? null : (
          <div className={classes.notices}>
            {notices.overList.map((notice) => (
              <NoticeView key={notice.id} notice={notice} />
            ))}
          </div>
        )}
        <KubeObjectListLayout<Kind, Renderer.K8sApi.KubeApi<Kind>>
          key={layoutKey}
          tableId={spec.tableId}
          className={classes.list}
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
          onDetails={openDetails}
          renderHeaderTitle={spec.title}
          // The chip of the filter by Cluster, and the count of the rows that the list shows (SPEC-0009, P5; SPEC-0004,
          // P25).
          customizeHeader={headerWith({ header, chip, testIdPrefix: pageTestId })}
          // The default sort is the Cluster column, which orders by the Cluster and then as its cell says (P6). With no
          // row once the list is ready, a notice stands in the place of the rows (SPEC-0004, P25), else the words of
          // the Empty state (SPEC-0009, "The states that are not the happy one"), given to the host only then, so that
          // its spinner shows before, and its own words, with the reset of the filters, when a search matches no row.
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
                        noun={noun}
                        testIdPrefix={pageTestId}
                        classes={classes}
                      />
                    ),
                  }
                : {}),
          }}
          // The fields of the host, and the words of the cells (P6), made at each call from the row.
          searchFilters={[
            (object: Kind) => object.getSearchFields(),
            (object: Kind) => [...(cellsOf(object)?.search ?? [])],
          ]}
          sortingCallbacks={Object.fromEntries(
            spec.columns.map(({ sortBy }) => [sortBy, (object: Kind) => sortOf(sortBy, object)]),
          )}
          renderTableHeader={spec.columns}
          renderTableContents={(object: Kind) => spec.columns.map(({ sortBy }) => viewOf(sortBy, object))}
        />
        {spec.details.from === "reads" ? (
          <spec.details.Drawer {...detailsProps} model={model} host={doors} />
        ) : (
          <spec.details.Drawer {...detailsProps} state={drawerState} />
        )}
      </div>
    );
  },
);

export interface ReplicaPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // other views (`view-doors.ts`).
  readonly extension: Renderer.LensExtension;
}

// The page: the list once the cluster serves the kind at v1beta2, else, in the place of the layout, under the title,
// the state that says why not (SPEC-0004, P20). The list is keyed by the identity of the store of the kind, so that a
// store that the host replaces starts a new list.
export const ReplicaPage = observer(
  <Kind extends HostObject, Kinds extends ReplicaKinds, Row extends ReplicaRow, Cells extends ReplicaListCells>({
    spec,
    params,
    extension,
  }: ReplicaPageProps & { readonly spec: ReplicaListSpec<Kind, Kinds, Row, Cells> }) => {
    const { kind } = spec.model;
    const state = kindAvailability(kind, spec.definition);
    const store = state.state === "list" ? storeOfModel(spec.model) : undefined;

    if (state.state !== "list" || store === undefined) {
      // The host registers the store of an API with the API: until then, it is still checking.
      const notListed: NotListed = state.state === "list" ? { state: "checking" } : state;

      return (
        <PageState
          availability={notListed}
          title={spec.title}
          words={kindAvailabilityWords(notListed, kind, spec.noun)}
          testIdPrefix={spec.pageTestId}
          classes={spec.classes}
        />
      );
    }
    return (
      <ReplicaList
        key={storeKey(store)}
        spec={spec}
        store={store}
        details={params.details as DetailsParam | undefined}
        cluster={params.cluster as ClusterParam | undefined}
        extension={extension}
      />
    );
  },
);
