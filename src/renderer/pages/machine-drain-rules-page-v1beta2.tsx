/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page "Machine Drain Rules" (SPEC-0013, P1, P3, P9, P13): the list layout of the host, with no selection, no menu and
// no remove button of the host, whose rows are the MachineDrainRules of the namespaces that the page has loaded, each made
// by the cells of `drain-rule-cells.ts` from a row that `drainRuleRowOf` computes and from the Machines that
// `drain-rule-machines.ts` says that the rule applies to. The kind has no status, so there is no Activity and no Condition
// (SPEC-0003, P16), and a rule names no Cluster, so there is no Cluster either.
//
// Before the list, the page tells from the APIs that the host registers and from its store of definitions whether the
// cluster serves MachineDrainRules at `v1beta2` (SPEC-0004, P20). The store of the layout is that of the rules, and the
// Clusters and the Machines, whose labels say what each rule applies to (P10), are its dependent stores. The page reads
// them through the subscription of the layout (SPEC-0004, P19), each through one adapter, within the budget of the watches
// of a page, and says what the host hands it of the reads in words, in the place of the rows or over the list (SPEC-0004,
// P25, P34). It gives the model no read of the providers, of which a kind with no status takes nothing. It follows no
// reference to a kind of a provider, so it asks for no definition, and reads no Secret, no KubeadmConfig, no Node and no
// Pod (P13). It is an `observer`, and follows when the host registers the API of a kind that it reads (AGENTS.md, "Rules
// That Fail Silently").
//
// The page has two parameters: `cluster`, the address of the Cluster whose rules alone the list shows, those that can
// apply to a Machine of it, with its chip in the header of the list (P3; SPEC-0009, P5), and `details`, the address of the
// rule whose details are open over the list (SPEC-0004, P6; SPEC-0013, P10).
//
// What the lists of the kinds of a Cluster share is in `kind-list.tsx`.

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { useMemo, useRef, useState } from "react";
import { drainRuleRowOf } from "../../common/views/context";
import { detailsAddressOf, parseDetailsAddress } from "../../common/views/details-address";
import { drainRuleCells } from "../../common/views/drain-rule-cells";
import { listedDrainRulesOf, machinesOfDrainRule } from "../../common/views/drain-rule-machines";
import { nextChangeOf } from "../../common/views/next-change";
import { isListReady, listNotices, namespaceRead } from "../../common/views/read-state";
import { DRAIN_RULE_WORDS } from "../../common/views/words";
import { MachineDrainRule } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import { MarkLine, MarksCell, MarkView } from "../components/marks";
import { NoticeView } from "../components/notice";
import { MachineDrainRuleDetailsDrawer } from "../details/machine-drain-rule-details-drawer";
import { storeKey, storesKey } from "../reads/page-reads";
import { machineDrainRulePageKinds, machineDrainRulesKind, storeOfModel } from "../reads/page-stores";
import { noticeKindsOf, objectsOf } from "./clusters-page-v1beta2";
import {
  ClusterChip,
  head as columnHead,
  FilterEmptyWords,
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
import styles from "./machine-drain-rules-page.module.scss";
import { ReplicaPageSource, replicaDetailsOf } from "./replica-list";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { KubeObjectData } from "../../common/status/index";
import type { Availability } from "../../common/views/availability";
import type { ContextObjects, KindObjects } from "../../common/views/context";
import type {
  DrainRuleBehaviorCell,
  DrainRuleMachinesCell,
  DrainRuleRowCells,
  DrainRuleTextCell,
} from "../../common/views/drain-rule-cells";
import type { ReadsState } from "../../common/views/read-state";
import type { MachineDrainRuleApi } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import type { MachineDrainRuleSource } from "../details/machine-drain-rule-details";
import type { MachineDrainRulePageKinds, PageStore } from "../reads/page-stores";
import type { HostStore } from "../reads/store-adapter";
import type { NotListed } from "./kind-list";

const {
  Component: { KubeObjectAge, KubeObjectListLayout, NamespaceSelectBadge, WithTooltip },
} = Renderer;

// The id of the list, under which the host keeps its sort (SPEC-0013, P1; SPEC-0004, P5).
export const TABLE_ID = "clusterApiMachineDrainRulesTable";

// The title of the page and of its sidebar entry (SPEC-0013, P1).
export const PAGE_TITLE = MachineDrainRule.crd.title;

// The definition of the MachineDrainRules, by its name (SPEC-0001, A2).
const RULE_DEFINITION = "machinedrainrules.cluster.x-k8s.io";

// The plural of the kind, as the words of the page name it.
const NOUN = "MachineDrainRules";

// The prefix of the test ids of the page, and that of the cells of a row.
const PAGE_TEST_ID = "capi-machine-drain-rules";
const CELL_TEST_ID = "capi-machine-drain-rule";

// The title of a column, as each list of a kind makes it (`kind-list.tsx`).
function head(title: string) {
  return columnHead(title, `${PAGE_TEST_ID}-head`);
}

// The columns, in this order (P9; SPEC-0004, P7).
export const COLUMNS = [
  { title: head("Name"), id: "name", sortBy: "name", className: styles.name },
  { title: head("Namespace"), id: "namespace", sortBy: "namespace", className: styles.namespace },
  { title: head("Behavior"), id: "behavior", sortBy: "behavior", className: styles.behavior },
  { title: head("Order"), id: "order", sortBy: "order", className: styles.order },
  { title: head("Machines"), id: "machines", sortBy: "machines", className: styles.machines },
  { title: head("Pods"), id: "pods", sortBy: "pods", className: styles.pods },
  { title: head("Age"), id: "age", sortBy: "age", className: styles.age },
];

// Whether the cluster serves MachineDrainRules at v1beta2, in the four cases of SPEC-0004, P20 (`kind-list.tsx`).
function availability(): Availability {
  return kindAvailability(MachineDrainRule.kind, RULE_DEFINITION);
}

// The class names of the stylesheet of the page that the parts of `kind-list.tsx` take.
const CLASSES = {
  page: styles.page,
  title: styles.title,
  state: styles.state,
  tooltip: styles.tooltip,
};

// A state before the list, in the place of the layout, under the title of the page (SPEC-0004, P20).
function NotListedState({ availability: state }: { availability: NotListed }) {
  return (
    <PageState
      availability={state}
      title={PAGE_TITLE}
      words={kindAvailabilityWords(state, MachineDrainRule.kind, NOUN)}
      testIdPrefix={PAGE_TEST_ID}
      classes={CLASSES}
    />
  );
}

const NONE: KindObjects<never> = { key: undefined, items: [] };

// The context of the page (P13): the rules, with the Clusters and the Machines that tell what each applies to. Every other
// kind, which the page does not read, is given as not served, so that the indexes build nothing of it.
function contextObjectsOf(
  reads: ReadsState,
  kinds: MachineDrainRulePageKinds,
  drainRules: KindObjects<KubeObjectData>,
): ContextObjects {
  return {
    reads,
    clusters: objectsOf(kinds.clusters),
    machines: objectsOf(kinds.machines),
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    healthChecks: NONE,
    clusterClasses: NONE,
    controlPlanes: new Map(),
    drainRules,
  };
}

// The reads of the page (`ReplicaPageSource`), with the MachineDrainRules as its `drainRules`, by which a view of one
// rule knows them.
class DrainRulePageSource
  extends ReplicaPageSource<MachineDrainRule, MachineDrainRulePageKinds>
  implements MachineDrainRuleSource
{
  constructor(model: KindListModel<MachineDrainRule>) {
    super(model, {
      rowsKind: machineDrainRulesKind,
      kindsOf: (_items, store) => machineDrainRulePageKinds(store),
      contextOf: contextObjectsOf,
    });
  }

  drainRules(): KindObjects {
    return this.rows();
  }
}

// The details over the list, over the reads of the page, which it publishes while it is mounted (P13; SPEC-0004, P31).
const DrainRuleDetails = replicaDetailsOf(
  (model: KindListModel<MachineDrainRule>) => new DrainRulePageSource(model),
  MachineDrainRuleDetailsDrawer,
);

// The test id of a cell of a row, by its column.
function cellId(cell: string): string {
  return `${CELL_TEST_ID}-${cell}`;
}

// A cell of one text, whole in its tooltip before the lines that say more of it, since the column may cut it; N/A is never
// cut, and is left out. With no line the host shows the text of the cell in a tooltip of its own.
const wholeLinesOf = ({ text, tooltip }: DrainRuleTextCell) =>
  tooltip.length === 0 || text === "N/A" ? tooltip : [text, ...tooltip];

function TextView({ cell, column }: { cell: DrainRuleTextCell; column: string }) {
  return (
    <LinesCellView cell={{ text: cell.text, tooltip: wholeLinesOf(cell) }} testId={cellId(column)} classes={CLASSES} />
  );
}

// The behavior and, for a rule that is deleting, the mark of the model after it (P9).
function BehaviorView({ cell }: { cell: DrainRuleBehaviorCell }) {
  if (cell.deleting === undefined) return <TextView cell={cell} column="behavior" />;
  return (
    <MarksCell
      tooltip={
        <>
          <TooltipLines lines={[cell.text, ...cell.tooltip]} />
          {cell.deleting.marks.map((mark) => (
            <MarkLine key={mark.word} mark={mark} />
          ))}
        </>
      }
      data-testid={cellId("behavior")}
    >
      <span className={styles.word}>{cell.text}</span>
      {cell.deleting.marks.map((mark) => (
        <MarkView key={mark.word} mark={mark} data-testid={cellId("deleting")} />
      ))}
    </MarksCell>
  );
}

// The Machines that a rule applies to (P9): a button that opens their page with the filter by the rule (P8), or text for a
// rule with a selector that is not valid, which selects none. The tooltip says the text whole, which the host does not do for
// a button.
function MachinesView({
  cell,
  address,
  open,
}: {
  cell: DrainRuleMachinesCell;
  // The rule, `<namespace>/<name>`, which the button says that it opens, for the walk of the pass (P12).
  address: string;
  open: () => void;
}) {
  return (
    <LinesCellView
      cell={{ text: cell.text, tooltip: [cell.text, ...cell.tooltip] }}
      testId={cellId("machines")}
      classes={CLASSES}
    >
      {!cell.door ? undefined : (
        <button
          type="button"
          className={`${styles.nameButton} ${styles.link}`}
          data-testid={cellId("machines-link")}
          data-capi-opens={`drain-rule:${address}`}
          onClick={(event) => {
            event.stopPropagation();
            open();
          }}
        >
          {cell.text}
        </button>
      )}
    </LinesCellView>
  );
}

// The words in the place of the rows under the chip of a Cluster that the page did not find, or whose namespace gave it no
// Clusters: which rules apply to its Machines is not known (P3).
function ClusterUnknown({ words }: { words: string }) {
  return (
    <div className={styles.state} role="status" data-testid={`${PAGE_TEST_ID}-filter-cluster-unknown`}>
      {words}
    </div>
  );
}

// What a drain does with no rule, under the words of an empty list ("The states that are not the happy one", Empty).
function NoRules() {
  return (
    <div className={styles.none} data-testid={`${PAGE_TEST_ID}-no-rules`}>
      {DRAIN_RULE_WORDS.noRules}
    </div>
  );
}

// The two parameters of the page, as the host gives them: the address of the Cluster whose rules alone the list shows
// (P3), and that of the details (SPEC-0004, P6).
type ClusterParam = Renderer.Navigation.PageParam<string>;
type DetailsParam = Renderer.Navigation.PageParam<string>;

interface DrainRulesListProps {
  readonly ruleStore: PageStore;
  readonly details: DetailsParam | undefined;
  readonly cluster: ClusterParam | undefined;
  readonly extension: Renderer.LensExtension;
}

// The list of the drain rules, from the store of the host for MachineDrainRules at v1beta2.
const DrainRulesList = observer(({ ruleStore, details, cluster, extension }: DrainRulesListProps) => {
  const [model] = useState(() => new KindListModel<MachineDrainRule>(ruleStore));
  const root = useRef<HTMLDivElement>(null);
  const state = model.reads.state;
  const { key } = model;
  // Every rule that the page read, an array that the model computes anew for each change of the rules or of the reads,
  // never the array of the store, which the host changes in place (AGENTS.md, "Rules That Fail Silently").
  const read = model.items;
  const kinds = machineDrainRulePageKinds(ruleStore);
  const { stores } = kinds;
  // The key of the layout: the set of its stores, each by its identity, so that rows that change their order mount
  // nothing again (SPEC-0004, P19).
  const layoutKey = storesKey(stores);
  const rowsAdapter = model.reads.adapterOf(ruleStore as unknown as HostStore<MachineDrainRule>);
  const dependentAdapters = stores.filter((store) => store !== ruleStore).map((store) => model.reads.adapterOf(store));
  const index = model.indexOf(
    contextObjectsOf(state, kinds, { key, items: ruleStore.items as unknown as readonly KubeObjectData[] }),
  );
  const filterValue = cluster?.get();
  // The rules that the list shows, which the filter by Cluster keeps (P3): it takes the index, since a rule is of a
  // Cluster by the labels of that Cluster, and by no field of its own.
  const [filter, listed, items] = useMemo(() => {
    const address = parseDetailsAddress(filterValue);
    const shown = listedDrainRulesOf(read as readonly unknown[] as KubeObjectData[], address, index);

    return [address, shown, shown.items as readonly unknown[] as MachineDrainRule[]] as const;
  }, [read, filterValue, index]);

  model.shows(items.length);

  const now = Date.now();

  model.memo.sweep();

  const shownOf = (rule: MachineDrainRule) => {
    const row = drainRuleRowOf(index, rule as unknown as KubeObjectData, now, model.memo);

    return { row, cells: drainRuleCells(row, machinesOfDrainRule(index, row.rule)) };
  };
  // A row for every rule that the list shows: under the filter by Cluster the others are not evaluated.
  const rows = new Map(items.map((rule) => [rule.getId(), shownOf(rule)] as const));
  const cellsOf = (rule: MachineDrainRule): DrainRuleRowCells | undefined => rows.get(rule.getId())?.cells;
  const notices = listNotices(
    state,
    { ...machineDrainRulesKind(ruleStore), key },
    noticeKindsOf(kinds, ruleStore),
    read.length,
  );
  // How the rules of the namespace of the chip were read: what the page says of the Clusters under the chip is of a
  // namespace whose rules it read, and the words of the filter say the rest (`FilterEmptyWords`).
  const filterRead = filter.state === "cluster" ? namespaceRead(state, key, filter.namespace).state : "read";
  const unknown =
    filter.state !== "cluster" || filterRead !== "read"
      ? undefined
      : listed.state === "missing"
        ? DRAIN_RULE_WORDS.clusterNotFound(filter.name, filter.namespace)
        : listed.state === "not-read"
          ? DRAIN_RULE_WORDS.clusterNotRead(filter.name, filter.namespace)
          : undefined;
  // Not ready while a load of the rules runs and the list shows no row, so that the words of the Empty state never come
  // before the rules that a running load may bring (SPEC-0004, P19), nor, under the chip, while the Clusters that tell its
  // rules load (P3).
  const ready = isListReady(state, key, items.length) && listed.state !== "pending";
  // Under the chip of a Cluster that the page does not know, no row is no zero.
  const header = !ready ? "none" : notices.notCounted || unknown !== undefined ? "not-counted" : "count";
  const address = parseDetailsAddress(details?.get());
  const openDetails = (namespace: string, name: string) => details?.set(detailsAddressOf(namespace, name));
  // The page of the Machines, from the Machines column (P8), and the views that the details open (P12).
  const doors = viewDoors(extension);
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
  // The name of a rule in the list, which gets the focus back when its details close (SPEC-0004, P15).
  const focusName = (value: string) => {
    const names = root.current?.querySelectorAll<HTMLElement>("[data-capi-machine-drain-rule]") ?? [];

    [...names].find((name) => name.dataset.capiMachineDrainRule === value)?.focus();
  };

  useKindListReads(model, {
    layoutKey,
    // No reference of a rule is followed (P13).
    referenceIds: [],
    // The rows alone: the details have a clock of their own.
    next: nextChangeOf(
      [...rows.values()].map(({ row }) => row.status),
      now,
    ),
  });

  // The sorting of the columns (P9; SPEC-0004, P28): the namespace with the name, which the host compares element by
  // element, by their code units, the order in which a drain tries the rules of a namespace (F12).
  const sortingCallbacks = {
    name: (rule: MachineDrainRule) => rule.getName(),
    namespace: (rule: MachineDrainRule) => [rule.getNs() ?? "", rule.getName()],
    behavior: (rule: MachineDrainRule) => cellsOf(rule)?.behavior.sort ?? "",
    order: (rule: MachineDrainRule) => cellsOf(rule)?.order.sort ?? 0,
    machines: (rule: MachineDrainRule) => cellsOf(rule)?.machines.sort ?? 0,
    pods: (rule: MachineDrainRule) => cellsOf(rule)?.pods.sort ?? 0,
    // As the lists of the host sort it, so that the arrow of the column means what it means there.
    age: (rule: MachineDrainRule) => -rule.getCreationTimestamp(),
  };

  // A notice of the reads stands in the place of the rows only when the page read no rule at all (SPEC-0004, P25); a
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
      <KubeObjectListLayout<MachineDrainRule, MachineDrainRuleApi>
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
        onDetails={(rule: MachineDrainRule) => openDetails(rule.getNs() ?? "", rule.getName())}
        renderHeaderTitle={PAGE_TITLE}
        // The chip of the filter by Cluster, and the count of the rows that the list shows (P3; SPEC-0004, P25).
        customizeHeader={headerWith({ header, chip, testIdPrefix: PAGE_TEST_ID })}
        // The default sort is the Namespace column, each namespace by name (P9). With no row once the list is ready, a
        // notice stands in the place of the rows (SPEC-0004, P25), else the words of P3 when the page does not know the
        // Cluster of the chip, else those of the Empty state, given to the host only then, so that its spinner shows
        // before, and its own words, with the reset of the filters, when a search matches no row.
        tableProps={{
          sortByDefault: { sortBy: "namespace", orderBy: "asc" },
          ...(inPlaceOfRows !== undefined
            ? { noItems: <NoticeView notice={inPlaceOfRows} inPlaceOfRows /> }
            : ready && items.length === 0
              ? {
                  noItems:
                    unknown !== undefined ? (
                      <ClusterUnknown words={unknown} />
                    ) : (
                      <>
                        <FilterEmptyWords
                          filter={filter}
                          read={filterRead}
                          noun={NOUN}
                          testIdPrefix={PAGE_TEST_ID}
                          classes={CLASSES}
                        >
                          <NoRules />
                        </FilterEmptyWords>
                        {/* Those words leave out what it is given under a chip, where it is true of the Cluster too. */}
                        {filter.state === "cluster" && filterRead === "read" ? <NoRules /> : null}
                      </>
                    ),
                }
              : {}),
        }}
        // The fields of the host, and the words of the cells (P9), made at each call from the row.
        searchFilters={[
          (rule: MachineDrainRule) => rule.getSearchFields(),
          (rule: MachineDrainRule) => [...(cellsOf(rule)?.search ?? [])],
        ]}
        sortingCallbacks={sortingCallbacks}
        renderTableHeader={COLUMNS}
        renderTableContents={(rule: MachineDrainRule) => {
          const cells = cellsOf(rule);
          const namespace = rule.getNs() ?? "";
          const name = rule.getName();

          if (cells === undefined) return [];
          return [
            // The name is a button, which the keyboard reaches, and a click on it stops at it (SPEC-0004, P13).
            <WithTooltip tooltip={name} expandable={false} data-testid={cellId("name")}>
              <button
                type="button"
                className={styles.nameButton}
                data-capi-machine-drain-rule={detailsAddressOf(namespace, name)}
                onClick={(event) => {
                  event.stopPropagation();
                  openDetails(namespace, name);
                }}
              >
                {name}
              </button>
            </WithTooltip>,
            <NamespaceSelectBadge namespace={namespace} />,
            <BehaviorView cell={cells.behavior} />,
            <TextView cell={cells.order} column="order" />,
            <MachinesView
              cell={cells.machines}
              address={detailsAddressOf(namespace, name)}
              // The page of the Machines with the filter by the rule, and no other parameter (P8).
              open={() => doors.openDrainRuleMachines(namespace, name)}
            />,
            <TextView cell={cells.pods} column="pods" />,
            <KubeObjectAge object={rule} />,
          ];
        }}
      />
      <DrainRuleDetails
        model={model}
        address={address}
        host={{ ...doors, openMachineDrainRule: openDetails }}
        close={() => details?.clear()}
        focusName={focusName}
      />
    </div>
  );
});

export interface MachineDrainRulesPageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the page
  // of the Machines and the details of a Cluster.
  readonly extension: Renderer.LensExtension;
}

// The page of the drain rules: the list once the cluster serves MachineDrainRules at v1beta2, else the state that says why
// not (SPEC-0004, P20). The list is keyed by the identity of the store of the rules, so that a store that the host
// replaces starts a new list.
export const MachineDrainRulesPage = observer(({ params, extension }: MachineDrainRulesPageProps) => {
  const state = availability();
  const ruleStore = state.state === "list" ? storeOfModel(MachineDrainRule) : undefined;
  const details = params.details as DetailsParam | undefined;
  const cluster = params.cluster as ClusterParam | undefined;

  if (state.state !== "list") return <NotListedState availability={state} />;
  // The host registers the store of an API with the API: until then, it is still checking.
  if (ruleStore === undefined) return <NotListedState availability={{ state: "checking" }} />;
  return (
    <DrainRulesList
      key={storeKey(ruleStore)}
      ruleStore={ruleStore}
      details={details}
      cluster={cluster}
      extension={extension}
    />
  );
});
