/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The page of the tree of one Cluster (SPEC-0005, P1, P2, P9 to P19, P23): `cluster-tree`, with no entry in the
// sidebar, titled "Cluster Tree" with the name of its Cluster and its namespace as text, and two parameters, `cluster`,
// `<namespace>/<name>` of the Cluster, and `details`, the node whose details are open (P2).
//
// It reads its Cluster and the objects of its Cluster through the read of one Cluster with the kinds of the tree, stores
// of its own that it starts in an effect and that follow their watches (P6, P23), and never publishes that read as the
// source of the mounted page, which the panel in the details of the host would then take (P6). The spinner of the host
// stands in the place of the tree until the first load of every kind that the tree reads has ended (P13); then the
// tree is the `Table` of the host with virtual rows, `selectable`, one row for each node shown, inside an element with
// the role `treegrid`, the one stop of Tab of the tree, which takes the keys of a tree and the focus as it is drawn,
// unless a control holds it (P9, P15, P18). That element owns the rows that the list draws, by `aria-owns`, since the
// virtual list of the host puts them in an element with the role `list`, and names them again as the list draws other
// rows, which it does on a scroll with no render of the page (P18; "Notes and deviations"). The indexes and the tree
// are built once for each change of what they read, and the model is evaluated with the time of each render, and
// again at the earliest time that a result names (P16).
//
// The column Events says of each object whether the cluster keeps a Warning about it, and how many objects under it
// have one, from the one read of the Warning events of the namespace that the read of the tree makes once its first
// loads have ended (SPEC-0017, P8 to P13). An event changes its cell, those of the rows above it, their match in the
// search and the notices of the events, and nothing else of the page: no other cell, no expansion and no order of the
// rows.
//
// The scroll of the list:
//
// - the virtual list of the host scrolls to its `selectedItemId` at every render, so the page gives it only in the
//   render after a key move, after the details close and for a node that the address names, and clears it once the
//   row is drawn; it then brings the row whole into view itself, by the scroll of the list's element, which the list
//   leaves half under its head at its first mount (P16; H6, H17);
// - rows that the reads insert or remove above the first row in view leave the rows in view in place: the page reads
//   the offset of the list before React changes the rows, since the browser clamps it to a shorter list once rows are
//   removed, and, in the same commit, before the paint, moves the scroll from that offset by their height (P13; H18),
//   from the head of the table, which the table of the host renders in the commit in which it draws the rows, the one
//   after the page's own; an expansion, a collapse and a search move no row and scroll nothing.
//
// What the page computes is computed inside the error boundary that P17 and P19 give it, so that an error leaves the
// header, and the tree when it is in the details: the page renders its header and, inside the boundary of the tree, a
// child that builds the tree, evaluates the model, counts and searches, and renders the tree and the drawer; the drawer
// computes the details of the node inside a boundary of its own (P17, P19). The key of the boundary of the tree counts
// the refreshes, so that the refresh of the header draws the tree again after an error (P23).
//
// The details of a node are the `Drawer` of the host over the tree (`tree-details-drawer.tsx`). A click on a row stops
// there as it opens them, so that the listener of the host on the window does not close them at once (H11), and while
// the details of the host are open over them, which the address says by `kube-details` with a value, a click on a row
// and an Escape in the empty search close those of the host first (P15, P17; H20). The names and the buttons that
// expand take no stop of Tab and no focus on a press of the mouse, whose default is prevented: their click, and that of
// a row, give the focus to the element of the tree, which keeps it through every scroll (P18; H7, H13). While the search
// holds words, what the user expands or collapses acts on what the search shows, at once, and leaves the expansions of
// the user as they were, and a node that the address names, as a link of the details names it, is shown among the rows
// of the search, the nodes above it that the search hid joining those that it expands (P2, P5, P15).

import { Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import React, { createRef, useEffect, useLayoutEffect, useReducer, useState } from "react";
import { addressKindRead, evaluateTree, TreeBuilds } from "../../common/views/cluster-tree";
import { CLUSTERS_PERMISSION } from "../../common/views/cluster-view";
import { poolsWithoutMachinesOf, StatusMemo } from "../../common/views/context";
import { detailsAddressOf } from "../../common/views/details-address";
import { nodeDetailsOf, subjectNodes } from "../../common/views/node-details";
import { treePauseInputOf } from "../../common/views/pause-reads";
import { readOnceAt, treeNotices } from "../../common/views/read-state";
import { parseNodeAddress, parseTreeCluster } from "../../common/views/tree-address";
import { COLUMN_TITLES, objectText, searchWordsOf, TREE_COLUMNS, treeCellsOf } from "../../common/views/tree-cells";
import { eventsBelowOf, hasWarning, TREE_EVENT_WORDS } from "../../common/views/tree-events";
import {
  activeDescendant,
  activeOf,
  CELL_ATTRIBUTES,
  HEAD_CELL_ATTRIBUTES,
  HEAD_ROW_ATTRIBUTES,
  keyAction,
  ownedRows,
  revealScroll,
  rowAttributes,
  windowRows,
} from "../../common/views/tree-keys";
import {
  ancestorsOf,
  countsOf,
  NO_REVEALS,
  ROW_HEIGHT,
  revealed,
  revealedInSearch,
  rowsOf,
  rowsStateOf,
  scrollOffset,
  searchTree,
  toggled,
  toggledInSearch,
  withReveals,
} from "../../common/views/tree-rows";
import {
  Duration,
  Instant,
  MarkLine,
  MarkNote,
  MarkSpinner,
  MarksCell,
  MarkView,
  ReadOnce,
  TopologiesHeld,
} from "../components/marks";
import { NoticeView } from "../components/notice";
import { TextButton } from "../details/cluster-details-v1beta2";
import { hostDetailsOpen } from "../details/host-details";
import { TreeDetailsDrawer } from "../details/tree-details-drawer";
import { ClusterNamespaceRead, TREE_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { providersObjects } from "../reads/providers-read";
import styles from "./cluster-tree.module.scss";
import { availability, availabilityWords } from "./clusters-page-v1beta2";
import { CLUSTERS_PAGE } from "./page-ids";
import { viewDoors } from "./view-doors";

import type { Common } from "@freelensapp/extensions";

import type { CSSProperties, ReactNode } from "react";

import type { ConditionsResult } from "../../common/status/index";
import type { Time } from "../../common/views/cluster-cells";
import type { ClusterTree, NodeStatus, TreeIndex, TreeNode, TreeOutcome } from "../../common/views/cluster-tree";
import type { ClusterViewState } from "../../common/views/cluster-view";
import type { NodeDetails } from "../../common/views/node-details";
import type { PauseSource } from "../../common/views/pause";
import type { Notice } from "../../common/views/read-state";
import type { NodeAddress } from "../../common/views/tree-address";
import type {
  ConditionView,
  PendingWord,
  StatusView,
  TooltipLine,
  TreeCells,
  WordsCell,
} from "../../common/views/tree-cells";
import type { EventsCell } from "../../common/views/tree-events";
import type { RowsChange, RowsState, SearchReveals, TreeRow, TreeSearch } from "../../common/views/tree-rows";
import type { MessageLinks, ViewHost } from "../details/cluster-details-v1beta2";
import type { DrawerContent } from "../details/tree-details-drawer";

const {
  Component: {
    Badge,
    ErrorBoundary,
    Icon,
    KubeObjectAge,
    LocaleDate,
    SearchInput,
    Spinner,
    Table,
    TableCell,
    TableHead,
    TableRow,
    WithTooltip,
  },
  Navigation,
} = Renderer;

export const PAGE_TITLE = "Cluster Tree";

const REFRESH_WORDS = "Read the tree again";
const REFRESH_WAIT = "The tree is still being read: it can be read again once it is";

// A parameter of the page, as the host gives it.
type Param = Renderer.Navigation.PageParam<string>;

// The element of the virtual list of the table that scrolls, under its `.VirtualList` (virtual-list.tsx of Freelens).
function listElementOf(tree: HTMLElement | null): HTMLElement | null {
  return tree?.querySelector<HTMLElement>(".VirtualList > .list") ?? null;
}

// A state in the place of the tree, under the title (P19).
function TreeState({ title, testId, children }: { title: string; testId: string; children: ReactNode }) {
  return (
    <div className={styles.page} data-testid="capi-tree-page">
      <div className={styles.header}>
        <h5 className={styles.title}>{title}</h5>
      </div>
      <div className={styles.state} role="status" data-testid={testId}>
        {children}
      </div>
    </div>
  );
}

// The words of a cell or of a line of its tooltip: the text, or, while the read of what the counters of a MachinePool
// count is pending, the spinner of the host in the place of their word, between what comes before it and what comes
// after it (SPEC-0010, P4).
function wordsOf({
  text,
  pending,
}: {
  readonly text: string;
  readonly pending?: PendingWord;
}): string | React.JSX.Element {
  if (pending === undefined) return text;
  return (
    <>
      {pending.before === "" ? null : `${pending.before} `}
      <MarkSpinner data-testid="capi-tree-word-spinner" />
      {pending.after === "" ? null : ` ${pending.after}`}
    </>
  );
}

function tooltipOf(lines: readonly TooltipLine[]): React.JSX.Element {
  return (
    <div className={styles.tooltip}>
      {lines.map((line, index) => (
        <div key={`${index}-${line.text}`} style={{ paddingLeft: `${line.indentation / 2}em` }}>
          {wordsOf(line)}
        </div>
      ))}
    </div>
  );
}

// The words of a cell, inside the element of the extension that cuts them with an ellipsis, a flat badge of the host
// that never expands, with the whole of them in its tooltip (P9).
function WordsView({ cell, testId }: { cell: WordsCell; testId: string }) {
  return (
    <Badge
      flat
      expandable={false}
      className={styles.content}
      label={wordsOf(cell)}
      tooltip={tooltipOf(cell.tooltip)}
      data-testid={testId}
    />
  );
}

function ActivityView({ cells }: { cells: TreeCells }) {
  const { activity } = cells;

  if (activity.form === "pending") return <Spinner />;
  if (activity.form === "words") return <WordsView cell={activity.words} testId="capi-tree-activity" />;
  return (
    <MarksCell
      className={styles.content}
      tooltip={activity.cell.marks.map((mark, index) => <MarkLine key={`${mark.word}-${index}`} mark={mark} />)}
      data-testid="capi-tree-activity"
    >
      {activity.cell.marks.map((mark, index) => (
        <MarkView key={`${mark.word}-${index}`} mark={mark} data-testid="capi-tree-activity-mark" />
      ))}
    </MarksCell>
  );
}

function poolsWords(count: number): string {
  return `${count === 1 ? "1 MachinePool" : `${count} MachinePools`} of unknown health`;
}

// The cell Condition: the marks of the node, or its words, then the counts of what it holds, on one line in one element
// that cuts them, the whole of them in its tooltip (P9, P11, P12).
function ConditionCellView({ condition }: { condition: ConditionView }) {
  const { own, counts } = condition;

  if (own?.form === "pending" && counts === undefined) return <Spinner />;

  const tooltip = (
    <>
      {own?.form === "health" && own.cell.mark !== undefined ? <MarkLine mark={own.cell.mark} /> : null}
      {own?.form === "health"
        ? own.cell.stale.map((cause) => (
            <div key={cause.cause}>
              {`Stale: ${cause.cause}`}
              {cause.detail === undefined ? null : `, ${cause.detail}`}
              {cause.since === undefined ? null : (
                <>
                  {", since "}
                  <Instant since={cause.since} />
                </>
              )}
              {/* The time of a read of the providers that is not followed (SPEC-0006, P20). */}
              <ReadOnce at={cause.cause === "Controller not available" ? readOnceAt(providersObjects()) : undefined} />
              <TopologiesHeld held={cause.topologiesHeld} />
            </div>
          ))
        : null}
      {own?.form === "health" && own.cell.poolsUnknown > 0 ? <div>{poolsWords(own.cell.poolsUnknown)}</div> : null}
      {own?.form === "words" ? tooltipOf(own.words.tooltip) : null}
      {counts?.form === "counts" ? <div data-testid="capi-tree-counts-tooltip">{counts.tooltip}</div> : null}
    </>
  );

  return (
    <MarksCell className={styles.content} tooltip={tooltip} data-testid="capi-tree-condition">
      {own?.form === "pending" ? <MarkSpinner /> : null}
      {own?.form === "health" && own.cell.mark !== undefined ? (
        <MarkView mark={own.cell.mark} data-testid="capi-tree-health" />
      ) : null}
      {own?.form === "health" && own.cell.stale.length > 0 ? (
        <MarkView mark={{ word: "stale", tone: "vague" }} data-testid="capi-tree-stale" />
      ) : null}
      {own?.form === "health" && own.cell.poolsUnknown > 0 ? (
        <MarkNote>{poolsWords(own.cell.poolsUnknown)}</MarkNote>
      ) : null}
      {own?.form === "words" ? <MarkNote>{own.words.text}</MarkNote> : null}
      {counts === undefined ? null : counts.form === "pending" ? (
        <MarkSpinner data-testid="capi-tree-counts-spinner" />
      ) : (
        <MarkNote>
          <span data-testid="capi-tree-counts">{counts.text}</span>
        </MarkNote>
      )}
    </MarksCell>
  );
}

function StatusCellView({ status }: { status: StatusView }) {
  if (status.form === "pending") return <Spinner />;

  const { words, since } = status;

  return (
    <Badge
      flat
      expandable={false}
      className={styles.content}
      label={
        since === undefined ? (
          wordsOf(words)
        ) : (
          <>
            {wordsOf(words)}
            {" at "}
            <Instant since={since} />
          </>
        )
      }
      tooltip={tooltipOf(words.tooltip)}
      data-testid="capi-tree-status"
    />
  );
}

// The age of an event after the words that it dates, in the duration component of the host, which ages by itself;
// nothing for an event with no time or with one that is not valid (SPEC-0017, P10).
function EventAge({ lastSeen }: { lastSeen: Time | undefined }) {
  if (lastSeen?.state !== "written") return null;
  return (
    <>
      {", "}
      <Duration since={lastSeen} />
    </>
  );
}

// The cell Events (SPEC-0017, P10): what the row says of its own object, then how many objects under it have a Warning,
// in words with no tone, on one line in one element that cuts them, the whole of them in its tooltip: each reason with
// its age, or why the words say what they say, then the newest Warning under the row. Never a message ("Safety").
function EventsCellView({ cell }: { cell: EventsCell }) {
  const { own, below } = cell;

  const spinner = own?.form === "pending" ? <MarkSpinner data-testid="capi-tree-events-loading" /> : null;

  if (spinner !== null && below === undefined) return spinner;

  const tooltip = (
    <>
      {own?.form === "warning"
        ? own.warnings.map(({ reason, lastSeen }, index) => (
            <div key={`${index}-${reason}`}>
              {reason ?? TREE_EVENT_WORDS.notApplicable}
              <EventAge lastSeen={lastSeen} />
            </div>
          ))
        : null}
      {own?.form === "words" ? own.tooltip.map((line, index) => <div key={`${index}-${line}`}>{line}</div>) : null}
      {below === undefined ? null : (
        <div data-testid="capi-tree-events-below-tooltip">
          {TREE_EVENT_WORDS.newestBelow(
            below.count,
            below.newest.reason ?? TREE_EVENT_WORDS.notApplicable,
            objectText(below.node),
          )}
          <EventAge lastSeen={below.newest.lastSeen} />
        </div>
      )}
    </>
  );

  return (
    <MarksCell className={styles.content} tooltip={tooltip} data-testid="capi-tree-events">
      {spinner}
      {own?.form === "warning" ? (
        <MarkNote>
          {TREE_EVENT_WORDS.warning}
          <EventAge lastSeen={own.warnings[0]?.lastSeen} />
        </MarkNote>
      ) : null}
      {own?.form === "words" ? <MarkNote>{own.text}</MarkNote> : null}
      {below === undefined ? null : (
        <MarkNote>
          <span data-testid="capi-tree-events-below">{TREE_EVENT_WORDS.below(below.count)}</span>
        </MarkNote>
      )}
    </MarksCell>
  );
}

// What the page knows of the rows between its renders, which no render reads as a dependency of its own: the
// element of the tree, the expansions of the user, the active node, the row that the list scrolls to and the one that
// the page brings whole into view, the address revealed last, the rows of the last commit and what changed them, and
// which rows are drawn.
class TreePage {
  // The element of the tree, around the table, which takes the focus and the keys (P18).
  readonly tree = createRef<HTMLDivElement>();
  rows: RowsState | undefined;
  active: string | undefined;
  // The `selectedItemId` of the table, until its row is drawn.
  target: string | undefined;
  clearing = false;
  // The row that the page brings whole into view once it is drawn, and whether the focus then goes back to the tree.
  reveal: string | undefined;
  focusBack = false;
  revealedAddress: string | undefined;
  // The address that the page itself set from the row of its node, which it does not reveal.
  openedByRow: string | undefined;
  before: readonly TreeRow[] | undefined;
  change: RowsChange = "reads";
  // What the user expanded or collapsed while the search holds its words, against what the search expands; a change of
  // the words starts with none (P15).
  searchToggles: ReadonlySet<string> = new Set();
  // What the page added to the search for the nodes that the address named while it held its words, each shown with
  // the nodes above it; a change of the words starts with none (P2, P15).
  searchReveals: SearchReveals = NO_REVEALS;
  // The nodes above the active node in the tree of the last render, nearest first, for when the reads remove it (P18).
  activeAbove: readonly string[] = [];
  // The nodes of the tree seen in this mount, for the details of one that is gone.
  readonly seen = new Set<string>();
  // Whether the tree was shown in this mount: the details that are open stay once its Cluster goes, while a Cluster
  // that was never found shows none (P19, P23).
  treeShown = false;
  // The rows drawn, from a reference to an element of each row, which the virtual list mounts and unmounts with it.
  readonly drawn = new Map<string, boolean>();
  readonly #refs = new Map<string, (element: HTMLElement | null) => void>();
  // Whether the rows that the tree owns are to be named again, once the list has drawn every row of this commit.
  #owning = false;

  // A reference to an element of the row of a node, the same function for each node, so that a render attaches none
  // again. A row drawn or taken away names the rows that the tree owns again, once the list has drawn all of its rows.
  refOf(id: string, changed: () => void): (element: HTMLElement | null) => void {
    let ref = this.#refs.get(id);

    if (ref === undefined) {
      ref = (element) => {
        const drawn = element !== null;

        if (this.drawn.get(id) === drawn) return;
        this.drawn.set(id, drawn);
        this.#ownRowsSoon();
        if (id === this.active || id === this.target) changed();
      };
      this.#refs.set(id, ref);
    }
    return ref;
  }

  #ownRowsSoon(): void {
    if (this.#owning) return;
    this.#owning = true;
    queueMicrotask(() => {
      this.#owning = false;
      this.ownRows();
    });
  }

  // Names in `aria-owns` of the element of the tree the rows that the list draws, in their order in the document (P18).
  // The page alone writes the attribute, which React does not render, so that no render of the page clears it.
  ownRows(): void {
    const element = this.tree.current;

    if (element === null) return;

    const rows = listElementOf(element)?.querySelectorAll<HTMLElement>('[role="row"][id]') ?? [];
    const owned = ownedRows([...rows].map((row) => row.id));

    if (owned === undefined) element.removeAttribute("aria-owns");
    else if (element.getAttribute("aria-owns") !== owned) element.setAttribute("aria-owns", owned);
  }

  // The state of the rows for this render: the expansion at first, once, with the node that the address names shown and
  // scrolled to in the first render of the tree; and a node that the address names later, as one that appears later or
  // that a link names, shown and scrolled to as it is first found, unless the page set the address itself from its
  // row (P2, P13, P16). While the search holds words, the node is shown among the rows of the search as well, the nodes
  // above it that the search hid joining those that it expands (P15).
  rowsFor(
    tree: ClusterTree,
    statuses: ReadonlyMap<string, NodeStatus>,
    address: string | undefined,
    search: TreeSearch | undefined,
  ): RowsState {
    const cluster = `${tree.root.namespace}/${tree.root.name}`;
    const named = address !== undefined && tree.nodes.has(address) ? address : undefined;

    this.treeShown = true;
    if (named !== undefined) this.seen.add(named);
    if (this.rows === undefined || this.rows.cluster !== cluster) {
      this.rows = rowsStateOf(undefined, tree, statuses, named);
      if (named !== undefined) {
        this.#revealInSearch(tree, search, named);
        this.#showNode(named);
      }
      this.revealedAddress = named;
      return this.rows;
    }
    if (named !== undefined && named !== this.revealedAddress) {
      this.revealedAddress = named;
      if (named !== this.openedByRow) {
        this.rows = revealed(this.rows, tree, named);
        this.#revealInSearch(tree, search, named);
        this.#showNode(named);
      }
    }
    if (address === undefined) this.revealedAddress = undefined;
    return this.rows;
  }

  #revealInSearch(tree: ClusterTree, search: TreeSearch | undefined, id: string): void {
    if (search === undefined) return;

    const next = revealedInSearch(tree, search, this.searchToggles, this.searchReveals, id);

    this.searchToggles = next.toggles;
    this.searchReveals = next.reveals;
  }

  // The words of the search change: what the user expanded or collapsed and what the page added for an address start
  // again, with none (P15).
  searchChanged(): void {
    this.change = "search";
    this.searchToggles = new Set();
    this.searchReveals = NO_REVEALS;
  }

  #showNode(id: string): void {
    this.active = id;
    this.target = id;
    this.reveal = id;
  }

  // A key move, or the closing of the details: the row of the node is scrolled to, then brought whole into view.
  moveTo(id: string, focusBack = false): void {
    this.#showNode(id);
    this.focusBack = focusBack;
  }

  // Gives the focus to the element of the tree, with no scroll (P18).
  focusTree(): void {
    this.tree.current?.focus({ preventScroll: true });
  }
}

interface TreeItem {
  getId(): string;
  getName(): string;
}

interface RowsInPlaceProps {
  readonly rows: readonly TreeRow[];
  readonly change: RowsChange;
  // The element of the virtual list that scrolls.
  readonly list: () => HTMLElement | null;
}

// Keeps the rows in view in place when the reads insert or remove rows above the first row in view (P13; H18). It reads
// the offset of the list's element before React changes the rows, since the browser clamps that offset to the shorter
// list once rows are removed, at the end of the list; then, once the rows are in the document and before the browser
// paints them, it takes the first row in view from that offset, never from the offset that the browser clamped, and
// moves the scroll from it by the height of the rows inserted or removed above that row. It sits in the head of the
// table, which the table of the host renders with its rows: the table of the extension API renders the props that a
// layout effect of its own stored, so it draws the rows of a render of the page in the commit after that render, and a
// scroll set in the commit of the page would move the rows of before, which at the end of the list hold no room for the
// rows that arrive, and the browser would clamp it ("Notes and deviations"). A class component, since only one reads the
// document before React changes it (`getSnapshotBeforeUpdate`); it renders nothing and reads no observable.
class RowsInPlace extends React.Component<RowsInPlaceProps> {
  getSnapshotBeforeUpdate(): number | null {
    return this.props.list()?.scrollTop ?? null;
  }

  componentDidUpdate(previous: RowsInPlaceProps, _state: unknown, offset: number | null) {
    const list = this.props.list();

    if (list === null || offset === null || previous.rows === this.props.rows) return;

    const first = previous.rows[Math.floor(offset / ROW_HEIGHT)]?.node.id;
    const moved = scrollOffset(previous.rows, this.props.rows, first, this.props.change);

    if (moved !== 0) list.scrollTop = offset + moved;
  }

  render() {
    return null;
  }
}

interface TreeViewProps {
  readonly namespace: string;
  readonly name: string;
  readonly details: Param | undefined;
  readonly extension: Renderer.LensExtension;
}

// What the page says in the place of the tree when its Cluster is not shown: not found, or the Clusters of its
// namespace refused, failed, or not read again after a refresh (P19).
function ClusterState({
  namespace,
  name,
  view,
  openClusters,
}: {
  namespace: string;
  name: string;
  view: Exclude<ClusterViewState<never>, { state: "found" }>;
  openClusters: () => void;
}) {
  if (view.state === "pending") return <Spinner center data-testid="capi-tree-loading" />;
  if (view.state === "not-found") {
    return (
      <div className={styles.state} role="status" data-testid="capi-tree-not-found">
        {`No Cluster ${detailsAddressOf(namespace, name)} is in the namespace ${namespace}, which was read. `}
        <TextButton onOpen={openClusters} opens="page">
          Open the page of the Clusters
        </TextButton>
      </div>
    );
  }

  const failures = [...(view.load?.failures ?? []), ...(view.refresh?.failures ?? [])];
  const refused = failures.some((failure) => failure.refused);
  const permission = `Reading them takes ${CLUSTERS_PERMISSION}, in that namespace.`;

  return (
    <div
      className={styles.state}
      role="status"
      data-testid={
        view.load === undefined
          ? "capi-tree-not-read-again"
          : view.refused
            ? "capi-tree-restricted"
            : "capi-tree-failed"
      }
    >
      <div>
        {view.load === undefined ? (
          <>
            {`The Clusters of the namespace ${namespace} could not be read again, at `}
            {view.refresh === undefined ? null : <LocaleDate date={new Date(view.refresh.at)} />}
          </>
        ) : view.refused ? (
          `You may not list the Clusters of the namespace ${namespace}.`
        ) : (
          `The Clusters of the namespace ${namespace} could not be read.`
        )}
      </div>
      {failures.map((failure, index) => (
        <p key={`failure-${index}`}>{failure.message}</p>
      ))}
      {refused ? <p>{permission}</p> : null}
    </div>
  );
}

// The page of the tree of one Cluster: its header, the title, the search, how many nodes match and the refresh, and,
// inside the error boundary of the tree, what the page computes and draws from its reads (P15, P19, P23).
const TreeView = observer(({ namespace, name, details, extension }: TreeViewProps) => {
  const [read] = useState(() => new ClusterNamespaceRead(namespace, name, TREE_VIEW_KINDS));
  const [builds] = useState(() => new TreeBuilds());
  const [memo] = useState(() => new StatusMemo());
  const [page] = useState(() => new TreePage());
  const [search, setSearch] = useState("");
  // How many nodes the search matches, which the tree says once it has searched.
  const [matches, setMatches] = useState<number | undefined>(undefined);
  const [tick, rerender] = useReducer((count: number) => count + 1, 0);
  // How many times the refresh read the tree again, in the key of the boundary of the tree, so that a refresh draws
  // the tree again after an error that the boundary caught (P19, P23).
  const [refreshes, refreshed] = useReducer((count: number) => count + 1, 0);
  // Closes the details, the same function for the life of the page, which reads the address and the rows that the page
  // drew last when it runs: the row of the node is scrolled to, then brought whole into view, and the focus goes back to
  // the tree when the closing asks for it (P17). The parameters of a page are the same for its life.
  const [closeDetails] = useState(() => (focusBack: boolean) => {
    const address = parseNodeAddress(details?.get());
    const id = address.state === "node" ? address.id : undefined;

    page.openedByRow = undefined;
    details?.clear();
    if (id !== undefined && (page.before ?? []).some((row) => row.node.id === id)) page.moveTo(id, focusBack);
    else if (focusBack) page.focusTree();
    rerender();
  });

  useEffect(() => read.start(), [read]);

  const shown = read.firstLoadsEnded();
  const refreshDisabled = !shown || read.firstLoadsRun();
  const address = parseNodeAddress(details?.get());

  // An Escape in the empty search closes the details: those of the host first, while they are open over those of a
  // node, since the search stops the Escape before the listener of their drawer on the window hears it (P15).
  const onSearchKey = (event: React.KeyboardEvent) => {
    if (event.nativeEvent.code !== "Escape" || search !== "") return;
    if (hostDetailsOpen()) Navigation.hideDetails();
    else if (address.state !== "closed") closeDetails(false);
  };

  return (
    <div className={styles.page} data-testid="capi-tree-page">
      <div className={styles.header}>
        <h5 className={styles.title} data-testid="capi-tree-title">{`${PAGE_TITLE}: ${name}, ${namespace}`}</h5>
        <div className={styles.search}>
          <SearchInput
            value={search}
            autoFocus={false}
            onChange={(value) => {
              page.searchChanged();
              setSearch(value);
            }}
            onKeyDown={onSearchKey}
          />
        </div>
        {search === "" || matches === undefined ? null : (
          <span className={styles.matches} data-testid="capi-tree-matches">
            {matches === 1 ? "1 node matches" : `${matches} nodes match`}
          </span>
        )}
        <Icon
          material="refresh"
          interactive
          role="button"
          aria-label={REFRESH_WORDS}
          aria-disabled={refreshDisabled}
          disabled={refreshDisabled}
          tooltip={refreshDisabled ? REFRESH_WAIT : REFRESH_WORDS}
          onClick={() => {
            read.refresh();
            refreshed();
          }}
          data-testid="capi-tree-refresh"
        />
      </div>
      <ErrorBoundary resetKey={`${namespace}/${name}/${refreshes}`}>
        <TreeContent
          namespace={namespace}
          name={name}
          details={details}
          extension={extension}
          read={read}
          builds={builds}
          memo={memo}
          page={page}
          search={search}
          tick={tick}
          rerender={rerender}
          closeDetails={closeDetails}
          onMatches={setMatches}
        />
      </ErrorBoundary>
    </div>
  );
});

interface TreeContentProps extends TreeViewProps {
  readonly read: ClusterNamespaceRead;
  readonly builds: TreeBuilds;
  readonly memo: StatusMemo;
  readonly page: TreePage;
  readonly search: string;
  // A count that the page moves to render the tree again after a change of what it knows of the rows.
  readonly tick: number;
  readonly rerender: () => void;
  readonly closeDetails: (focusBack: boolean) => void;
  // Tells the header how many nodes the search matches, or that it searches nothing.
  readonly onMatches: (matches: number | undefined) => void;
}

// What the page computes from its reads and draws, inside the error boundary of the tree: the indexes and the tree,
// built once for each change of what they read, the model evaluated with the time of each render, the counts, the rows,
// the search and the notices (P13 to P16, P19); then the spinner, the state of the Cluster or the tree, and the drawer
// of the details of a node.
const TreeContent = observer((props: TreeContentProps) => {
  const { namespace, name, details, extension, read, builds, memo, page, search, rerender, closeDetails, onMatches } =
    props;
  const tree = page.tree;
  const shown = read.firstLoadsEnded();
  const now = Date.now();
  const address = parseNodeAddress(details?.get());
  const addressId = address.state === "node" ? address.id : undefined;
  const openClusters = () => void extension.navigate(CLUSTERS_PAGE);
  const { index, outcome } = shown
    ? builds.treeOf(read.clusters(), read.objects(), namespace, name)
    : { index: undefined, outcome: undefined };
  const found = outcome?.state === "found" ? outcome.tree : undefined;

  memo.sweep();

  const statuses: ReadonlyMap<string, NodeStatus> =
    found !== undefined && index !== undefined ? evaluateTree(found, index, now, memo) : new Map();
  const counts = found === undefined ? new Map() : countsOf(found, statuses);
  const poolsWithoutMachines = found === undefined ? 0 : poolsWithoutMachinesOf(statuses.get(found.root.id)?.context);
  // The Warning events of the namespace, and those of the objects under each node (SPEC-0017, P8 to P10).
  const events = read.events();
  const eventsBelow = found === undefined ? new Map() : eventsBelowOf(found, events);
  const matched: TreeSearch | undefined =
    found === undefined
      ? undefined
      : searchTree(found, search, (node) =>
          searchWordsOf(found, node, statuses.get(node.id), hasWarning(found, node, events)),
        );
  const rowsState = found === undefined ? undefined : page.rowsFor(found, statuses, addressId, matched);
  const rows =
    found === undefined || rowsState === undefined
      ? []
      : rowsOf(
          found,
          rowsState.expanded,
          matched === undefined ? undefined : withReveals(matched, page.searchReveals),
          page.searchToggles,
        );
  const active =
    found === undefined ? undefined : activeOf(found, rows, page.active ?? found.root.id, matched, page.activeAbove);
  const eventsKind = read.eventsKind();
  const notices = shown
    ? treeNotices(
        read.reads,
        [...read.kinds(), ...(eventsKind === undefined ? [] : [eventsKind])],
        providersObjects(),
        found !== undefined,
        read.eventsRefusal(),
      )
    : [];
  const next = [...statuses.values()]
    .map((status) => status.status.changesAt)
    .filter((instant): instant is number => instant !== undefined && instant > now)
    .reduce<number | undefined>(
      (earliest, instant) => (earliest === undefined ? instant : Math.min(earliest, instant)),
      undefined,
    );
  const matches = matched?.matches.size;

  page.active = active;
  page.activeAbove = found === undefined || active === undefined ? [] : ancestorsOf(found, active);

  // The node of the address, the details of the host and the focus.
  const focusTree = () => page.focusTree();
  const openDetails = (id: string) => {
    page.openedByRow = id;
    details?.set(id);
  };
  // A node that a link of the details names: it is shown, scrolled to, and its details open, in this page (P5).
  const selectNode = (id: string) => {
    page.openedByRow = undefined;
    details?.set(id);
  };
  // The user expands or collapses a node: during a search, what the search shows, at once, and otherwise the expansions
  // of the user (P15).
  const expandOrCollapse = (id: string) => {
    if (search !== "") page.searchToggles = toggledInSearch(page.searchToggles, id);
    else if (page.rows !== undefined) page.rows = toggled(page.rows, id);
    page.change = "expansion";
  };
  const toggle = (id: string) => {
    expandOrCollapse(id);
    rerender();
  };
  const clickRow = (row: TreeRow) => {
    const { node } = row;

    page.active = node.id;
    if (node.form === "object" || node.form === "reference") {
      if (hostDetailsOpen()) Navigation.hideDetails();
      openDetails(node.id);
    } else if (row.expandable && node.form !== "entry") {
      expandOrCollapse(node.id);
    }
    focusTree();
    rerender();
  };
  // Every way from the details to another view (`view-doors.ts`), the pages of the lists among them, which no row of the
  // details of the tree opens: the tree shows the objects of its Cluster and keeps its nodes (SPEC-0008, P2, "Changes to
  // the approved specs"; SPEC-0009, P5; SPEC-0010, P9, P14; SPEC-0005, P5). A node of this tree is selected in place.
  const doors = viewDoors(extension);
  const host: ViewHost = {
    ...doors,
    openTree: (clusterNamespace, clusterName, node) => {
      if (clusterNamespace === namespace && clusterName === name) {
        if (node !== undefined && node !== "") selectNode(node);
        return;
      }
      doors.openTree(clusterNamespace, clusterName, node);
    },
  };
  const subjects = found === undefined ? new Map<string, string>() : subjectNodes(found);
  const links: MessageLinks = {
    target: (kind, subject) => {
      const node = subjects.get(`${kind}/${subject}`);

      return node === undefined ? { form: "text" } : { form: "tree", node };
    },
    openCluster: host.openCluster,
    openNode: selectNode,
    openProvider: host.openProvider,
    openExtensionConfig: host.openExtensionConfig,
  };

  // The model is evaluated again at the earliest time that a result names, and not at every tick.
  useEffect(() => {
    if (next === undefined) return undefined;

    const timer = setTimeout(() => rerender(), Math.max(0, next - Date.now()));

    return () => clearTimeout(timer);
  }, [next, rerender]);

  // The element of the tree takes the focus as it is drawn, with no scroll, so that the keys of the tree work at once,
  // which the search, with `autoFocus` false, leaves to it (P15, P18); unless a control holds the focus, as the search in
  // which the user typed while the tree loaded.
  const treeDrawn = found !== undefined;

  useLayoutEffect(() => {
    if (!treeDrawn) return;

    const focused = document.activeElement;

    if (focused === null || focused === document.body) page.focusTree();
  }, [treeDrawn, page]);

  // The header says how many nodes the search matches, once the tree has searched, and nothing once the tree is gone.
  useLayoutEffect(() => onMatches(matches), [matches, onMatches]);
  useLayoutEffect(() => () => onMatches(undefined), [onMatches]);

  // After each render of the page and before the browser paints: the rows of the render, which the table of the host
  // draws in the commit after it, where `RowsInPlace` keeps the rows in view in place, and the row that the list scrolls
  // to, once a commit has drawn it, which renders the page again (`refOf`) (P13, P16).
  useLayoutEffect(() => {
    page.before = rows;
    page.change = "reads";
    // The row that the list scrolls to is drawn: the page clears `selectedItemId` once the list has scrolled, and then
    // brings the row whole into view, which a row that the list leaves partly in view needs.
    const target = page.target;

    if (target === undefined || page.drawn.get(target) !== true || page.clearing) return;
    page.clearing = true;
    requestAnimationFrame(() => {
      page.clearing = false;
      if (page.target === target) page.target = undefined;
      revealWhole(target, 0);
      rerender();
    });
  });

  // Brings the row of a node whole into view, once the list's element has its height, and gives the focus back to the
  // tree when the closing of the details asked for it.
  const revealWhole = (id: string, attempt: number) => {
    if (page.reveal !== id) return;

    const list = listElementOf(tree.current);
    const at = (page.before ?? []).findIndex((row) => row.node.id === id);

    if (list !== null && list.clientHeight <= 0 && attempt < 30) {
      requestAnimationFrame(() => revealWhole(id, attempt + 1));
      return;
    }
    if (list !== null) {
      const top = revealScroll(at, list.scrollTop, list.clientHeight);

      if (top !== undefined) list.scrollTop = top;
    }
    page.reveal = undefined;
    if (page.focusBack) {
      page.focusBack = false;
      focusTree();
    }
  };

  const onKeyDown = (event: React.KeyboardEvent<HTMLDivElement>) => {
    if (found === undefined || active === undefined) return;

    const list = listElementOf(tree.current);
    const action = keyAction(found, rows, active, event.key, windowRows(list?.clientHeight ?? 0));

    if (action === undefined) return;
    event.preventDefault();
    switch (action.type) {
      case "move":
        page.moveTo(action.to);
        rerender();
        break;
      case "expand":
      case "collapse":
        toggle(action.id);
        break;
      case "open":
        if (hostDetailsOpen()) Navigation.hideDetails();
        openDetails(action.id);
        break;
      case "none":
        break;
    }
  };

  const conditionsOf = (node: TreeNode): ConditionsResult | undefined => {
    const status = statuses.get(node.id);

    return status === undefined || node.form !== "object"
      ? undefined
      : memo.conditions(node.object, status.context, status.key);
  };
  const noticeOf = (node: TreeNode): Notice | undefined =>
    node.form === "kind" ? notices.find((notice) => notice.id === `kind:${node.kind}`) : undefined;
  const byId = new Map(rows.map((row) => [row.node.id, row]));
  const items: TreeItem[] = rows.map((row) => ({ getId: () => row.node.id, getName: () => row.node.id }));
  const rowChanged = () => rerender();

  const getTableRow = (uid: string) => {
    const row = byId.get(uid);

    if (row === undefined || found === undefined) return null;

    const { node } = row;
    const cells = treeCellsOf(found, row, {
      status: statuses.get(node.id),
      counts: counts.get(node.id),
      conditions: conditionsOf(node),
      notice: noticeOf(node),
      poolsWithoutMachines,
      events,
      eventsBelow: eventsBelow.get(node.id),
    });
    const selected = node.id === addressId;
    const stopPress = (event: React.MouseEvent) => event.preventDefault();

    return (
      <TableRow
        key={node.id}
        selected={selected}
        className={node.id === active ? styles.active : undefined}
        onClick={(event) => {
          event.stopPropagation();
          clickRow(row);
        }}
        {...(rowAttributes(row, selected) as object)}
      >
        <TableCell className={styles.name} {...(CELL_ATTRIBUTES as object)}>
          <span
            className={styles.indent}
            style={{ "--treeDepth": row.depth } as CSSProperties}
            ref={page.refOf(node.id, rowChanged)}
          />
          {row.expandable ? (
            <button
              type="button"
              tabIndex={-1}
              className={styles.expander}
              aria-label={row.expanded ? "Collapse" : "Expand"}
              data-testid="capi-tree-expander"
              onMouseDown={stopPress}
              onClick={(event) => {
                event.stopPropagation();
                page.active = node.id;
                toggle(node.id);
                focusTree();
              }}
            >
              <Icon material={row.expanded ? "expand_more" : "chevron_right"} small />
            </button>
          ) : (
            <span className={styles.expander} />
          )}
          <Badge
            flat
            expandable={false}
            className={styles.content}
            tooltip={tooltipOf(cells.name.tooltip)}
            data-testid="capi-tree-name"
            label={
              <>
                {cells.name.opens ? (
                  <button
                    type="button"
                    tabIndex={-1}
                    className={styles.nameButton}
                    data-testid="capi-tree-name-button"
                    onMouseDown={stopPress}
                    onClick={(event) => {
                      event.stopPropagation();
                      clickRow(row);
                    }}
                  >
                    {cells.name.text}
                  </button>
                ) : (
                  cells.name.text
                )}
                {cells.name.role === undefined ? null : (
                  <Badge
                    small
                    flat
                    expandable={false}
                    className={styles.role}
                    label={cells.name.role}
                    data-testid="capi-tree-role"
                  />
                )}
              </>
            }
          />
        </TableCell>
        <TableCell className={styles.replicas} {...(CELL_ATTRIBUTES as object)}>
          <WordsView cell={cells.replicas} testId="capi-tree-replicas" />
        </TableCell>
        <TableCell className={styles.version} {...(CELL_ATTRIBUTES as object)}>
          <WordsView cell={cells.version} testId="capi-tree-version" />
        </TableCell>
        <TableCell className={styles.activity} {...(CELL_ATTRIBUTES as object)}>
          <ActivityView cells={cells} />
        </TableCell>
        <TableCell className={styles.condition} {...(CELL_ATTRIBUTES as object)}>
          <ConditionCellView condition={cells.condition} />
        </TableCell>
        <TableCell className={styles.status} {...(CELL_ATTRIBUTES as object)}>
          <StatusCellView status={cells.status} />
        </TableCell>
        <TableCell className={styles.events} {...(CELL_ATTRIBUTES as object)}>
          <EventsCellView cell={cells.events} />
        </TableCell>
        <TableCell className={styles.age} {...(CELL_ATTRIBUTES as object)}>
          {cells.age === undefined ? (
            <WordsView cell={cells.ageNotApplicable ?? { text: "N/A", tooltip: [] }} testId="capi-tree-age" />
          ) : (
            <span className={styles.content} data-testid="capi-tree-age">
              <KubeObjectAge object={cells.age as unknown as Renderer.K8sApi.KubeObject} />
            </span>
          )}
        </TableCell>
      </TableRow>
    );
  };

  // What the drawer shows of the node of the address, which the drawer computes inside its own error boundary (P17).
  const contentOf = () =>
    drawerContent(outcome, index, address, namespace, page, notices, (node) =>
      nodeDetailsOf(found as ClusterTree, node, {
        status: statuses.get(node.id),
        conditions: conditionsOf(node),
        // What the tree computed for its other nodes: the counts of the Machines of a MachinePool, and the marks and the
        // issues of the objects that it names, are those of their rows (SPEC-0010, P1, P9, P15).
        statusOf: (id) => statuses.get(id),
        // What the tree read of the providers, for the time of a read that is not followed (SPEC-0006, P20).
        ...(index === undefined ? {} : { context: index.objects }),
      }),
    );

  // The same reads for the pause of the Cluster, again at each call: an open confirmation calls it later (SPEC-0019).
  // The drawer that gives it is drawn once the first loads have ended, and they do not begin again.
  const pause: PauseSource = () => {
    const { index: indexNow, outcome: outcomeNow } = builds.treeOf(read.clusters(), read.objects(), namespace, name);
    const statusesNow =
      outcomeNow.state === "found" ? evaluateTree(outcomeNow.tree, indexNow, Date.now(), memo) : new Map();

    return treePauseInputOf(outcomeNow, statusesNow, indexNow.context);
  };

  return (
    <>
      {notices.length === 0 ? null : (
        <div className={styles.notices}>
          {notices.map((notice) => (
            <NoticeView key={notice.id} notice={notice} />
          ))}
        </div>
      )}
      {!shown ? (
        <Spinner center data-testid="capi-tree-loading" />
      ) : outcome !== undefined && outcome.state !== "found" ? (
        <ClusterState namespace={namespace} name={name} view={outcome} openClusters={openClusters} />
      ) : (
        <div
          ref={tree}
          role="treegrid"
          tabIndex={0}
          aria-label={`Tree of the Cluster ${name}`}
          aria-activedescendant={activeDescendant(active, active !== undefined && page.drawn.get(active) === true)}
          className={styles.tree}
          data-testid="capi-tree"
          onKeyDown={onKeyDown}
        >
          <Table
            className={styles.table}
            virtual
            selectable
            items={items}
            getTableRow={getTableRow}
            selectedItemId={page.target}
          >
            <TableHead sticky={false} {...(HEAD_ROW_ATTRIBUTES as object)}>
              {TREE_COLUMNS.map((column) => (
                <TableCell key={column} className={styles[column]} {...(HEAD_CELL_ATTRIBUTES as object)}>
                  <WithTooltip expandable={false} data-testid="capi-tree-head">
                    {COLUMN_TITLES[column]}
                  </WithTooltip>
                </TableCell>
              ))}
              <RowsInPlace rows={rows} change={page.change} list={() => listElementOf(tree.current)} />
            </TableHead>
          </Table>
        </div>
      )}
      {!drawerShown(shown, outcome, page.treeShown) ? null : (
        <TreeDetailsDrawer
          address={address}
          contentOf={contentOf}
          namespace={namespace}
          name={name}
          source={read}
          host={host}
          links={links}
          openNode={selectNode}
          pause={pause}
          close={closeDetails}
        />
      )}
    </>
  );
});

// Whether the page shows the drawer of the details of a node, open while the address names one (P17, P19, P23): while
// the tree loads and while it is shown; once its Cluster is gone, after the tree was shown in this mount, so that the
// details that are open say that their object went with it, until the user closes them; and never for a Cluster that
// was never found in this mount, whose tree held no node, nor while the Clusters of its namespace cannot be read, which
// the page says in the place of the tree.
function drawerShown(shown: boolean, outcome: TreeOutcome | undefined, treeShown: boolean): boolean {
  if (!shown) return true;
  if (outcome?.state === "not-read") return false;
  return outcome?.state !== "not-found" || treeShown;
}

// What the drawer shows of the node that the address names (P17, P19, P23), while the page shows it.
function drawerContent(
  outcome: TreeOutcome | undefined,
  index: TreeIndex | undefined,
  address: NodeAddress,
  namespace: string,
  page: TreePage,
  notices: readonly Notice[],
  detailsOf: (node: Extract<TreeNode, { readonly form: "object" | "reference" }>) => NodeDetails,
): DrawerContent {
  if (address.state !== "node") return { state: "loading" };
  // The Cluster is gone, after the tree was shown, and every object of its tree with it: the details stay open, and say
  // that their object is no longer in the tree, until the user closes them (P23).
  if (outcome?.state === "not-found") return { state: "absent", gone: page.seen.has(address.id) };
  if (outcome?.state !== "found" || index === undefined) return { state: "loading" };

  const { tree } = outcome;
  const node = tree.nodes.get(address.id);

  if (node === tree.root) return { state: "root" };
  if (node?.form === "object" || node?.form === "reference") return { state: "node", details: detailsOf(node) };

  // A namespace in which the tree does not read the kind of the node is never loading: the object is not read there,
  // or is no longer in the tree, for one that was there, as the class whose reference names another namespace now
  // (P19, P23).
  const read = addressKindRead(index, tree, address.group, address.kind, address.namespace ?? namespace);

  if (read.state === "pending") return { state: "loading" };
  // A kind that the tree could not read there: the object is not read, never absent, also for one that was there and
  // went with a refresh that failed, with the notice of its kind over the tree, the message of each answer and the
  // permission, as the node of that kind carries it (P12, P19). One rule whatever opened the address: a node of the
  // tree, or the page of the Machines and the panel, which open the tree at it.
  if (read.state === "unread") {
    return { state: "unread", unread: read.unread, notice: notices.find((each) => each.id === `kind:${address.kind}`) };
  }
  return {
    state: "absent",
    gone: page.seen.has(address.id),
    ...(read.state === "not-read" ? { notRead: { noun: read.noun, namespace: address.namespace ?? namespace } } : {}),
  };
}

export interface ClusterTreePageProps extends Common.Types.PageComponentProps {
  // The extension, from the registration of the page (AGENTS.md, "Renderer Components"), whose navigation opens the
  // page of the Clusters and the details of a Cluster.
  readonly extension: Renderer.LensExtension;
}

// The page of the tree: the tree of the Cluster that its address names once the cluster serves Clusters at v1beta2,
// else the state that says why not (P19). The tree is keyed by its Cluster, so that another Cluster starts a new read.
export const ClusterTreePage = observer(({ params, extension }: ClusterTreePageProps) => {
  const served = availability();
  const cluster = parseTreeCluster((params.cluster as Param | undefined)?.get());
  const details = params.details as Param | undefined;
  const openClusters = () => void extension.navigate(CLUSTERS_PAGE);

  if (served.state !== "list") {
    return (
      <TreeState title={PAGE_TITLE} testId={`capi-tree-${served.state}`}>
        {availabilityWords(served)}
      </TreeState>
    );
  }
  if (cluster.state === "none") {
    return (
      <TreeState title={PAGE_TITLE} testId="capi-tree-no-cluster">
        {"This page shows the tree of one Cluster, which the details of that Cluster open, from their row Tree. "}
        <TextButton onOpen={openClusters} opens="page">
          Open the page of the Clusters
        </TextButton>
      </TreeState>
    );
  }
  if (cluster.state === "invalid") {
    return (
      <TreeState title={PAGE_TITLE} testId="capi-tree-invalid">
        {`The address names no Cluster: the value of cluster is "${cluster.value}", which is not <namespace>/<name>.`}
      </TreeState>
    );
  }
  return (
    <TreeView
      key={detailsAddressOf(cluster.namespace, cluster.name)}
      namespace={cluster.namespace}
      name={cluster.name}
      details={details}
      extension={extension}
    />
  );
});
