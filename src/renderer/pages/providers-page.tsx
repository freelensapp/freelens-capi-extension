/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the providers (SPEC-0016, "The page and its list"): a row for each provider that a definition, an entry
// of the inventory of `clusterctl`, an object of the Cluster API Operator or a Deployment names, in the rows and the
// words of `provider-rows.ts`, which the part of the overview shares, with the cells of this list from
// `provider-cells.ts`. A provider is a manifest label and no object, so the page draws the `Table` of the host with its
// sort, and not its list layout, which shows the objects of a store (P12).
//
// Its header holds the count of the rows in the words of the lists of the host, the namespace filter of the host, which
// selects the namespaces of the Clusters that are counted and leaves out no provider, and the search (P6). Its one
// parameter is `details`, the manifest label of the provider whose details are open over the list: the name of a row,
// a button that the keyboard reaches, and a click on the row for the pointer set it, and closing the details clears it.
//
// It holds the read of the providers with the inventory while it is mounted, draws no row before each of its first
// reads has ended (P13), and reads the Clusters and the Machines of the namespaces selected for the Clusters that each
// provider serves (`served-clusters-read.ts`). On a cluster that does not serve the Clusters at `v1beta2` none of them
// starts, and the rows come from the definitions alone. What a source could not give is said over the table and in each
// cell that lacks it, never as an empty list or a "no" (P11).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useEffect, useRef, useState } from "react";
import { CLUSTER_DEFINITION } from "../../common/views/availability";
import { versionRanks } from "../../common/views/cluster-cells";
import { controllersOf } from "../../common/views/context";
import { nextChangeOf } from "../../common/views/next-change";
import { versionOf } from "../../common/views/objects";
import {
  definitionsNotice,
  matchesSearch,
  noMatchLines,
  providerRowCells,
  servedReadOf,
} from "../../common/views/provider-cells";
import { providerDrawerStateOf } from "../../common/views/provider-details";
import {
  providerRows,
  providersNoneWords,
  providersNotices,
  providersPartEnded,
} from "../../common/views/provider-rows";
import { NO_PROVIDERS, providersVersion } from "../../common/views/providers";
import { servedClustersNotices } from "../../common/views/read-state";
import { PROVIDERS_PAGE_WORDS } from "../../common/views/words";
import { Cluster } from "../api/cluster/cluster-v1beta2";
import { NoticeView } from "../components/notice";
import { ProviderDetailsDrawer } from "../details/provider-details-drawer";
import { storeKey } from "../reads/page-reads";
import { storeOfModel } from "../reads/page-stores";
import { holdProvidersRead, providersObjects } from "../reads/providers-read";
import { ServedClustersRead } from "../reads/served-clusters-read";
import {
  ActivityCellView,
  head as columnHead,
  HeadlineCellView,
  HealthCellView,
  kindAvailability,
  kindAvailabilityWords,
  PageState,
  TooltipLines,
} from "./kind-list";
import {
  ControllerView,
  definitionsKey,
  definitionsOf,
  operatorServedWords,
  ProvidersNoticeView,
  useDefinitionsFailure,
  Words,
} from "./provider-parts";
import styles from "./providers-page.module.scss";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { ProviderRowCells, ServedReads, SortKey } from "../../common/views/provider-cells";
import type { ProviderRow } from "../../common/views/provider-rows";
import type { ProvidersObjects } from "../../common/views/providers";
import type { ClusterApi } from "../api/cluster/cluster-v1beta2";
import type { PageStore } from "../reads/page-stores";
import type { ServedKind } from "../reads/served-clusters-read";
import type { NotListed } from "./kind-list";

const {
  Component: { KubeObjectAge, NamespaceSelectFilter, SearchInput, Spinner, Table, TableCell, TableHead, TableRow },
} = Renderer;

// The id of the table, under which the host keeps its sort, in one place that every extension shares (SPEC-0004, P5).
export const TABLE_ID = "clusterApiProvidersTable";

// The id of the namespace filter in the header of the page.
export const FILTER_ID = "capi-providers-namespace-filter";

// The title of the page and of its sidebar entry (P12).
export const PAGE_TITLE = "Providers";

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-providers";
const CELL_TEST_ID = "capi-provider";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (SPEC-0016, "The page and its list").
export const COLUMNS = [
  { title: head("Name"), id: "name", className: styles.name },
  { title: head("Version"), id: "version", className: styles.version },
  { title: head("Namespace"), id: "namespace", className: styles.namespace },
  { title: head("Recorded by"), id: "recordedBy", className: styles.recordedBy },
  // The title says what the namespace filter does here, since it leaves out no row (P12).
  {
    title: <Words text="Clusters" tooltip={PROVIDERS_PAGE_WORDS.clustersNote} testId={`${PAGE_TEST_ID}-head`} />,
    id: "clusters",
    className: styles.clusters,
  },
  { title: head("Controller"), id: "controller", className: styles.controller },
  { title: head("Activity"), id: "activity", className: styles.activity },
  { title: head("Condition"), id: "condition", className: styles.condition },
  { title: head("Status"), id: "status", className: styles.status },
  { title: head("Age"), id: "age", className: styles.age },
] as const;

type ColumnId = (typeof COLUMNS)[number]["id"];

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = { page: styles.page, title: styles.title, state: styles.state, tooltip: styles.tooltip };

// The parameter of the page that holds the label of the provider whose details are open, as the host gives it.
type DetailsParam = Renderer.Navigation.PageParam<string>;

// A provider of the list, with its cells.
interface ListRow {
  readonly row: ProviderRow;
  readonly cells: ProviderRowCells;
}

// The reads of a cluster that does not serve the Clusters at `v1beta2`, where none starts.
const NOT_STARTED: ServedReads = { clusters: { state: "not-started" }, machines: { state: "not-started" } };

const NO_KIND: Pick<ServedKind, "items"> = { items: [] };

// What the page keeps for its mount: its read of the Clusters and of the Machines, none where the cluster does not serve
// the Clusters at `v1beta2`, and the rows and their cells, made once for each change of what they read.
class ProvidersModel {
  readonly read: ServedClustersRead | undefined;
  #rows: { readonly key: string; readonly now: number; readonly rows: readonly ProviderRow[] } | undefined;
  #list: { readonly key: string; readonly list: readonly ListRow[] } | undefined;

  constructor(clusterStore: PageStore | undefined) {
    this.read = clusterStore === undefined ? undefined : new ServedClustersRead(clusterStore.api as ClusterApi);
  }

  // The rows, and the time at which the model was evaluated for them: again at a change of the key alone, never at a
  // render that changes nothing of it.
  rowsOf(
    key: string,
    compute: (now: number) => readonly ProviderRow[],
  ): { readonly now: number; readonly rows: readonly ProviderRow[] } {
    if (this.#rows?.key !== key) {
      const now = Date.now();

      this.#rows = { key, now, rows: compute(now) };
    }
    return this.#rows as { readonly now: number; readonly rows: readonly ProviderRow[] };
  }

  listOf(key: string, compute: () => readonly ListRow[]): readonly ListRow[] {
    if (this.#list?.key !== key) this.#list = { key, list: compute() };
    return (this.#list as { readonly list: readonly ListRow[] }).list;
  }
}

// What the rows read, as one text of plain values, never the array of a store, which the host changes in place
// (AGENTS.md, "Rules That Fail Silently"): the sources of the providers, with the messages of their answers, which the
// words of a cell repeat, the definitions, the Clusters, the Machines, and the turn of the clock.
function rowsKeyOf(
  { inventory, sources }: ProvidersObjects,
  definitions: ReturnType<typeof definitionsOf>,
  served: readonly Pick<ServedKind, "items">[],
  tick: number,
): string {
  const all = inventory === undefined ? sources : [inventory, ...sources];

  return JSON.stringify([
    providersVersion({ sources: all }),
    all.map((source) => source.failures.map((failure) => failure.message)),
    definitionsKey(definitions),
    served.map(({ items }) => items.map(versionOf).join(" ")),
    tick,
  ]);
}

// The value of a row that has one before every row that has none, in the ascending sort, which the host makes pair by
// pair.
function sortKey(value: string | number | undefined): SortKey {
  return value === undefined ? [1, 0] : [0, value];
}

// The count of the header, in the words of the lists of the host: that of the rows, or, under a search, how many of
// them match it.
function countWords(count: number, matching: number, search: string): string {
  if (search.trim() !== "") return `Filtered: ${matching} / ${count}`;
  return count === 1 ? "1 item" : `${count} items`;
}

// The cells of a row, by their column.
function cellViews(
  { row, cells }: ListRow,
  openDetails: (label: string) => void,
): Readonly<Record<ColumnId, ReactNode>> {
  const { activity, condition, status, age } = cells;

  return {
    // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
    name: (
      <Words
        text={
          <button
            type="button"
            className={styles.nameButton}
            data-capi-provider={row.label}
            onClick={(event) => {
              event.stopPropagation();
              openDetails(row.label);
            }}
          >
            {cells.name.text}
          </button>
        }
        tooltip={cells.name.tooltip}
        testId={`${CELL_TEST_ID}-name`}
      />
    ),
    version: <Words text={cells.version.text} tooltip={cells.version.tooltip} testId={`${CELL_TEST_ID}-version`} />,
    namespace: (
      <Words text={cells.namespace.text} tooltip={cells.namespace.tooltip} testId={`${CELL_TEST_ID}-namespace`} />
    ),
    recordedBy: (
      <Words text={cells.recordedBy.text} tooltip={cells.recordedBy.tooltip} testId={`${CELL_TEST_ID}-recorded-by`} />
    ),
    clusters: cells.clusters.pending ? (
      <Spinner data-testid={`${CELL_TEST_ID}-clusters-pending`} />
    ) : (
      <Words text={cells.clusters.text} tooltip={cells.clusters.tooltip} testId={`${CELL_TEST_ID}-clusters`} />
    ),
    controller: <ControllerView row={row} testId={`${CELL_TEST_ID}-controller`} />,
    activity:
      activity.cell === undefined ? (
        <Words text="N/A" tooltip={activity.none} testId={`${CELL_TEST_ID}-activities`} />
      ) : (
        <ActivityCellView cell={activity.cell} cellTestId={CELL_TEST_ID}>
          <TooltipLines lines={activity.lines} />
        </ActivityCellView>
      ),
    condition:
      condition.cell === undefined ? (
        <Words text="N/A" tooltip={condition.none} testId={`${CELL_TEST_ID}-health`} />
      ) : (
        <HealthCellView
          cell={condition.cell}
          none={
            <div className={styles.tooltip}>
              <TooltipLines lines={[...[condition.none ?? "No health"].flat(), ...condition.lines]} />
            </div>
          }
          cellTestId={CELL_TEST_ID}
        >
          <TooltipLines lines={condition.lines} />
        </HealthCellView>
      ),
    status: <HeadlineCellView cell={status} none={status.none} cellTestId={CELL_TEST_ID} classes={CLASSES} />,
    // The age of the host, from the oldest creation time among the objects that record the provider.
    age:
      age.createdAt === undefined ? (
        <Words text="N/A" tooltip={age.none} testId={`${CELL_TEST_ID}-age`} />
      ) : (
        <KubeObjectAge object={{ metadata: { creationTimestamp: age.createdAt } }} />
      ),
  };
}

interface ProvidersListProps {
  // The store of the host for the Clusters at `v1beta2`, whose API the reads take; none where the cluster does not
  // serve them, with the words that say so.
  readonly clusterStore: PageStore | undefined;
  readonly words: ReactNode;
  readonly details: DetailsParam | undefined;
  readonly extension: Renderer.LensExtension;
}

const ProvidersList = observer(({ clusterStore, words, details, extension }: ProvidersListProps) => {
  const [model] = useState(() => new ProvidersModel(clusterStore));
  const [search, setSearch] = useState("");
  const [tick, setTick] = useState(0);
  // Whether the page holds the read of the providers: until its effect took it, the read that another view holds would
  // give rows with no inventory (P13).
  const [taken, setTaken] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const { read } = model;

  useEffect(() => {
    if (read === undefined) return undefined;

    const release = holdProvidersRead({ inventory: true });

    setTaken(true);
    return release;
  }, [read]);
  useEffect(() => read?.start(), [read]);

  const providers = read === undefined ? NO_PROVIDERS : providersObjects();
  const definitions = definitionsOf();
  const answer = useDefinitionsFailure(definitions.state === "not-listed");
  const clusters = read?.clusters();
  const machines = read?.machines();
  const served: ServedReads =
    read === undefined || clusters === undefined || machines === undefined
      ? NOT_STARTED
      : { clusters: servedReadOf(read.state, clusters), machines: servedReadOf(read.state, machines) };
  const ended = read === undefined || (taken && providersPartEnded(providers));
  const rowsKey = rowsKeyOf(providers, definitions, [clusters ?? NO_KIND, machines ?? NO_KIND], tick);
  const { now, rows } = model.rowsOf(rowsKey, (time) =>
    providerRows({
      servesClusters: read !== undefined,
      now: time,
      definitions,
      providers,
      controllers: controllersOf({ providers: read === undefined ? undefined : providers }),
      clusters: clusters?.items ?? [],
      machines: machines?.items ?? [],
    }),
  );
  const list = model.listOf(`${rowsKey}|${JSON.stringify(served)}`, () =>
    rows.map((row) => ({ row, cells: providerRowCells(row, served) })),
  );
  const shown = list.filter(({ cells }) => matchesSearch(cells, search));
  const ranks = versionRanks(list.map(({ cells }) => cells.version.first));
  // Each once every first read of the providers has ended, so that the page says the same words whatever the order in
  // which they end (SPEC-0006, P15).
  const sourceNotices = ended
    ? [...providersNotices(providers), ...(definitions.state === "not-listed" ? [definitionsNotice(answer)] : [])]
    : [];
  const servedNotices =
    read === undefined
      ? []
      : servedClustersNotices(
          read.state,
          [clusters, machines].flatMap((kind) => (kind?.key === undefined ? [] : [{ ...kind, key: kind.key }])),
        );
  const label = details?.get() || undefined;
  const openDetails = (value: string) => details?.set(value);

  // The name of a provider in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-provider]") ?? [];

    [...names].find((name) => name.dataset.capiProvider === value)?.focus();
  };

  // The model is evaluated again at the earliest time that a result of an object of the operator names (SPEC-0003, "How
  // a view uses it").
  const next = nextChangeOf(
    rows.flatMap((row) => row.operators.map((object) => object.status)),
    now,
  );

  useEffect(() => {
    if (next === undefined) return undefined;

    const timer = setTimeout(() => setTick((value) => value + 1), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next]);

  // The sort of each column (SPEC-0016, "The page and its list"): a row with no value after the others.
  const sortable: Record<ColumnId, (item: ListRow) => (string | number)[]> = {
    name: ({ cells }) => [...cells.name.sort],
    version: ({ cells }) => [
      ...sortKey(cells.version.first === undefined ? undefined : ranks.get(cells.version.first)),
    ],
    namespace: ({ cells }) => [...cells.namespace.sort],
    recordedBy: ({ cells }) => [...cells.recordedBy.sort],
    clusters: ({ cells }) => [...cells.clusters.sort],
    controller: ({ cells }) => [cells.controller],
    activity: ({ cells }) => [...sortKey(cells.activity.cell?.sort)],
    condition: ({ cells }) => [...sortKey(cells.condition.cell?.sort)],
    status: ({ cells }) => (cells.status.none === undefined ? [0, cells.status.text] : [1, ""]),
    age: ({ cells }) => [...cells.age.sort],
  };

  return (
    <div className={styles.page} data-testid={`${PAGE_TEST_ID}-page`} ref={root}>
      <div className={styles.header}>
        <h5 className={styles.title}>{PAGE_TITLE}</h5>
        <div className={styles.count} data-testid={`${PAGE_TEST_ID}-count`}>
          {/* No count while the rows load, and none of an empty list, whose words say whether it is known to be so. */}
          {ended && list.length > 0 ? countWords(list.length, shown.length, search) : null}
        </div>
        {read === undefined ? null : <NamespaceSelectFilter id={FILTER_ID} />}
        <SearchInput value={search} autoFocus={false} placeholder={`Search ${PAGE_TITLE}...`} onChange={setSearch} />
      </div>
      {words === undefined ? null : (
        <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-not-served`}>
          {words}
        </div>
      )}
      {sourceNotices.length + servedNotices.length === 0 ? null : (
        <div className={styles.notices}>
          {sourceNotices.map((notice) => (
            <ProvidersNoticeView key={notice.id} notice={notice} testId={`${PAGE_TEST_ID}-notice`} />
          ))}
          {servedNotices.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      {!ended ? (
        <div className={styles.state}>
          <Spinner data-testid={`${PAGE_TEST_ID}-spinner`} />
        </div>
      ) : list.length === 0 ? (
        // What could not be read, never an empty list for a refusal (SPEC-0006, P15).
        <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-none`}>
          {providersNoneWords(definitions, read === undefined ? undefined : providers)}
        </div>
      ) : shown.length === 0 ? (
        <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-no-match`}>
          <TooltipLines lines={noMatchLines(search.trim(), served)} />
        </div>
      ) : (
        <div className={styles.list} data-testid="capi-providers-list">
          <Table<ListRow>
            tableId={TABLE_ID}
            selectable
            sortable={sortable}
            sortByDefault={{ sortBy: "name", orderBy: "asc" }}
          >
            <TableHead nowrap>
              {COLUMNS.map(({ id, title, className }) => (
                <TableCell key={id} className={className} sortBy={id} title={title} />
              ))}
            </TableHead>
            {shown.map((item) => {
              const views = cellViews(item, openDetails);

              return (
                // A click anywhere on the row opens the details, for the pointer alone, and stops at the row, since the
                // drawer closes on a click that reaches the window (SPEC-0004, P13, P15).
                <TableRow
                  key={item.row.label}
                  nowrap
                  sortItem={item}
                  testId={`${CELL_TEST_ID}-row`}
                  onClick={(event) => {
                    event.stopPropagation();
                    openDetails(item.row.label);
                  }}
                >
                  {COLUMNS.map(({ id, className }) => (
                    <TableCell key={id} className={className}>
                      {views[id]}
                    </TableCell>
                  ))}
                </TableRow>
              );
            })}
          </Table>
        </div>
      )}
      <ProviderDetailsDrawer
        state={providerDrawerStateOf(label, { ended, rows, notices: sourceNotices })}
        served={served}
        host={viewDoors(extension)}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface ProvidersPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation the doors of
  // the details take (P14).
  readonly extension: Renderer.LensExtension;
}

// A case of SPEC-0004, P20 that ends the wait: the cluster serves no Cluster at `v1beta2`.
type NotServed = Exclude<NotListed, { state: "checking" }>;

// The words of a cluster that does not serve the Clusters at `v1beta2`, over the rows that the definitions alone give
// (SPEC-0006, P15), with what installs Cluster API where nothing of it is there, and whether the kinds of the operator
// are.
function notServedWords(state: NotServed): ReactNode {
  const operator = operatorServedWords();

  return (
    <>
      {kindAvailabilityWords(state, Cluster.kind, "Clusters")}
      {state.state === "not-installed" ? (
        <>
          {". "}
          <code>clusterctl init</code>
          {", or the Cluster API Operator, installs it."}
          {operator === undefined ? null : ` ${operator}`}
        </>
      ) : null}
    </>
  );
}

// The page of the providers: the state that says that it still waits, or the list, with its reads once the cluster
// serves the Clusters at `v1beta2` and from the definitions alone where it does not. The list is keyed by the identity
// of the store of Clusters, so that a store that the host replaces, or registers, starts a new list.
export const ProvidersPage = observer(({ params, extension }: ProvidersPageProps) => {
  const state = kindAvailability(Cluster.kind, CLUSTER_DEFINITION);
  const clusterStore = state.state === "list" ? storeOfModel(Cluster) : undefined;
  const details = params.details as DetailsParam | undefined;

  if (state.state === "checking" || (state.state === "list" && clusterStore === undefined)) {
    return (
      <PageState
        availability={{ state: "checking" }}
        title={PAGE_TITLE}
        words={kindAvailabilityWords({ state: "checking" }, Cluster.kind, "Clusters")}
        testIdPrefix={PAGE_TEST_ID}
        classes={CLASSES}
      />
    );
  }
  return (
    <ProvidersList
      key={clusterStore === undefined ? state.state : storeKey(clusterStore)}
      clusterStore={clusterStore}
      words={state.state === "list" ? undefined : notServedWords(state)}
      details={details}
      extension={extension}
    />
  );
});
