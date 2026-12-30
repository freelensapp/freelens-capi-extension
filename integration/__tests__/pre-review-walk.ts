/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the walks of the pass before a milestone review share (SPEC-0007, P1): the readers of the page, which take
// cells, rows, links, marks and widths from the frame of a cluster and give them, as plain data, to the functions of
// `e2e/scripts/pre-review-checks.mts`, which judge them (P9 to P11). A reader changes nothing that the page shows: it
// reads boxes, texts and computed styles, and the token of a tone through an element made for it, which it removes
// (F5). And the loop over the entries of the catalog: how an entry is opened, the namespaces of its filter, its
// address and its steps, the checks that run on it, and the references that it follows, with the recorder of the
// responses to the requests of the frames. The planted runs of `pre-review-plants.tests.ts` try the readers ("Seen
// failing"). The readers of the resize of a column and of the keyboard path, which run under the command and on the demo
// cluster, are the last two of this module (P10, P11). Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { appendFileSync, readFileSync, realpathSync } from "node:fs";
import { homedir, tmpdir } from "node:os";
import * as path from "node:path";
import {
  CLUSTER_CLASSES_COLUMN_IDS,
  CLUSTER_RESOURCE_SETS_COLUMN_IDS,
  CLUSTERS_COLUMN_IDS,
  CONTROL_PLANES_COLUMN_IDS,
  DEMO_NAMESPACE,
  entryName,
  IP_ADDRESSES_COLUMN_IDS,
  MACHINE_DEPLOYMENTS_COLUMN_IDS,
  MACHINE_DRAIN_RULES_COLUMN_IDS,
  MACHINE_HEALTH_CHECKS_COLUMN_IDS,
  MACHINE_POOLS_COLUMN_IDS,
  MACHINE_SETS_COLUMN_IDS,
  MACHINES_COLUMN_IDS,
  nodeByRole,
  nodeKindOf,
  OVERVIEW_COLUMN_IDS,
  PROVIDERS_COLUMNS,
  RUNTIME_EXTENSIONS_COLUMN_IDS,
  shotName,
  TREE_COLUMNS,
} from "../../e2e/scripts/pre-review-catalog.mts";
import {
  colorProblems,
  contrastProblems,
  dragProblems,
  emptyCellProblems,
  emptyRowProblems,
  emptyStateProblems,
  failedRequestProblems,
  focusBackProblems,
  inheritedColors,
  judgedCells,
  keyboardProblems,
  largeSizeProblems,
  missingParts,
  NOT_FOUND_STATES,
  nestedLinkProblems,
  nothingRead,
  openedProblems,
  opensOf,
  overflowProblems,
  overlapProblems,
  partProblems,
  pngSize,
  rawDigitProblems,
  readsAsItOpens,
  rowCountProblems,
  savedProblems,
  storageFileOf,
  storageProblems,
  storedColumns,
  tooltipProblems,
  treeWindowProblems,
  underOf,
  widthProblems,
} from "../../e2e/scripts/pre-review-checks.mts";
import { cleanLine } from "../../e2e/scripts/pre-review-report.mts";
import { SET_STATES } from "../../e2e/scripts/sets.mts";
import { PROVIDERS_PAGE_WORDS } from "../../src/common/views/words";
import { ROOT_MENU, SIDEBAR_ENTRIES } from "../../src/renderer/pages/page-ids";
import { ACTION, SCALE_BUTTON } from "./actions-page";
import {
  CLUSTER_CLASS_DRAWER,
  CLUSTER_CLASS_LIST,
  CLUSTER_CLASSES_PAGE,
  clusterClassesAddress,
} from "./cluster-classes-page";
import {
  CLUSTER_RESOURCE_SET_DRAWER,
  CLUSTER_RESOURCE_SET_LIST,
  CLUSTER_RESOURCE_SETS_PAGE,
  clusterResourceSetsAddress,
} from "./cluster-resource-sets-page";
import { CLUSTER_DRAWER } from "./cluster-topology-page";
import {
  CONTROL_PLANE_DRAWER,
  CONTROL_PLANE_LIST,
  CONTROL_PLANES_PAGE,
  controlPlaneAddressOf,
  controlPlaneRows,
  controlPlanesAddress,
  openControlPlanesPage,
} from "./control-planes-page";
import { CREATION_IDS, ROUND_BUTTON } from "./creation-page";
import { isMetricsOfHost } from "./expected-refusals";
import {
  extensionPageAddress,
  hostLists,
  navigateCluster,
  openExtensionPage,
  selectNamespaces,
} from "./extension-helpers";
import { CLUSTER_SIDEBAR, parentsOf, sidebarItemOf } from "./extension-pages";
import {
  DRAIN_RULE_DRAWER,
  DRAIN_RULE_LIST,
  DRAIN_RULES_PAGE,
  drainRulesNotCounted,
  HEALTH_CHECK_DRAWER,
  HEALTH_CHECK_LIST,
  HEALTH_CHECKS_PAGE,
  healthCheckRows,
  healthChecksAddress,
  openHealthChecksPage,
} from "./health-checks-page";
import {
  IP_ADDRESS_CLAIM_VIEW,
  IP_ADDRESS_DRAWER,
  IP_ADDRESS_LIST,
  IP_ADDRESS_VIEW,
  IP_ADDRESSES_PAGE,
  ipAddressesAddress,
} from "./ip-addresses-page";
import { writeSearch } from "./list-search";
import { MACHINE_DELETE } from "./machine-deletion-checks";
import {
  MACHINE_DEPLOYMENT_DRAWER,
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_SET_DRAWER,
  MACHINE_SET_LIST,
  MACHINE_SETS_PAGE,
  machineDeploymentRows,
  machineSetRows,
  openMachineDeploymentsPage,
  openMachineSetsPage,
  replicasAddress,
} from "./machine-deployments-page";
import { MACHINE_MARKS_BUTTON, MARK_ITEMS } from "./machine-marks-checks";
import {
  MACHINE_POOL_DRAWER,
  MACHINE_POOL_LIST,
  MACHINE_POOLS_PAGE,
  machinePoolRows,
  machinePoolsAddress,
  openMachinePoolsPage,
} from "./machine-pools-page";
import { MACHINES_PAGE, machineRows, machinesAddress, openMachinesPage } from "./machines-page";
import { NODE_DOOR } from "./node-visits-page";
import { PAUSE_ICON, RESUME_ICON, RESUME_TEXT } from "./pause-checks";
import {
  PROVIDER_DRAWER,
  PROVIDERS_LIST,
  PROVIDERS_PAGE,
  PROVIDERS_PAGE_ROOT,
  providersAddress,
  providersCount,
} from "./providers-page";
import { PAUSE_ROLLOUTS, RESUME_ROLLOUTS } from "./rollout-pause-checks";
import {
  EXTENSION_CONFIG_DRAWER,
  EXTENSION_CONFIG_LIST,
  EXTENSION_CONFIG_VIEW,
  RUNTIME_EXTENSIONS_PAGE,
  runtimeExtensionsAddress,
} from "./runtime-extensions-page";
import { settle, shoot } from "./theme-shots";
import { lineProblems, partsProblems } from "./tree-checks";
import {
  allRows,
  detailsOf,
  expandAll,
  firstLine,
  listOf,
  navigateTreeAnew,
  rendered,
  TREE_PAGE,
  tooltipLines,
  treeAddress,
  treeOf,
  until,
} from "./tree-page";
import { UPGRADE_BUTTON } from "./upgrade-page";

import type { Response as Answered, Frame, Locator, Page, Request } from "playwright";

import type { Entry, Part, Rule, ShotWidth } from "../../e2e/scripts/pre-review-catalog.mts";
import type {
  Box,
  Cell,
  Control,
  CutCell,
  DetailsRow,
  FocusControl,
  FoundPart,
  MarkColors,
  MarkContrast,
  Opened,
  Response,
  Text,
  Widths,
} from "../../e2e/scripts/pre-review-checks.mts";
import type { WalkRecord } from "../../e2e/scripts/pre-review-report.mts";
import type { AppSession } from "./extension-helpers";
import type { NameAttribute } from "./list-search";
import type { MeasuredCell, MeasuredMarksCell } from "./tree-checks";

// Every `a` and `button` of a subtree, by its text, with the tag of the nearest `a` or `button` that holds it (P10).
export async function readControls(root: Locator): Promise<Control[]> {
  return root.evaluate((element) =>
    [...element.querySelectorAll("a, button")].map((control) => ({
      tag: control.tagName.toLowerCase(),
      text: (control.textContent ?? "").trim(),
      inside: control.parentElement?.closest("a, button")?.tagName.toLowerCase() ?? null,
    })),
  );
}

// The bound within which an entry draws its controls once its parts are there.
const CONTROLS_BOUND = 10 * 1000;

// The controls of an entry once it draws one. A list draws its rows, and the controls of its rows, a frame or more
// after the parts that the walk waits for, so a first read can find none: the first run of `main` after the walk came
// there read none on the list of every state, where the run of its pull request had read 24. An entry gets the rule of
// nested links only when its view draws an `a` or a `button` (P10), so the reader reads again until it finds one,
// within `CONTROLS_BOUND`, and an entry that draws none by then still reads nothing.
async function readControlsOnceDrawn(root: Locator): Promise<Control[]> {
  const deadline = Date.now() + CONTROLS_BOUND;
  let controls = await readControls(root);

  while (controls.length === 0 && Date.now() < deadline) {
    await new Promise((resolve) => setTimeout(resolve, 100));
    controls = await readControls(root);
  }
  return controls;
}

// The section of the events in the details of an object, which the panel in the details of the host has not (SPEC-0017,
// P1, P7).
const EVENTS_SECTION = '[data-testid="capi-details-section-events"]';

// A reference of the details as the walk reads it: a link, and whether it is one of the section of the events, or a
// button that says what it opens.
export type ReadReference =
  | { readonly tag: "a"; readonly text: string; readonly href: string; readonly ofEvents: boolean }
  | { readonly tag: "button"; readonly text: string; readonly opens: string };

// The references of the details of the extension, or of the panel: an `a` with an `href`, which `MaybeLink` of the
// host draws, or a `button` with the attribute `data-capi-opens`, which `TextButton` draws (P10).
export async function readReferences(root: Locator): Promise<ReadReference[]> {
  return root.evaluate(
    (element, events) =>
      [...element.querySelectorAll("a[href], button[data-capi-opens]")].map((control) =>
        control.tagName === "A"
          ? {
              tag: "a" as const,
              text: (control.textContent ?? "").trim(),
              href: control.getAttribute("href") ?? "",
              ofEvents: control.closest(events) !== null,
            }
          : {
              tag: "button" as const,
              text: (control.textContent ?? "").trim(),
              opens: control.getAttribute("data-capi-opens") ?? "",
            },
      ),
    EVENTS_SECTION,
  );
}

function isOfEvents(reference: ReadReference): boolean {
  return reference.tag === "a" && reference.ofEvents;
}

// The references that the walk follows, of those that it read in the details of an entry (P10): every one, but of the
// links of the section of the events, one for each row, the first alone, that of the newest event, since the section
// draws the newest first (SPEC-0017, P4). Each of them opens the details of the host for its Event in the same way, and
// each would open the entry once more, where a live cluster keeps many events about one object.
export function followedReferences(references: readonly ReadReference[]): ReadReference[] {
  const newest = references.find(isOfEvents);

  return references.filter((reference) => !isOfEvents(reference) || reference === newest);
}

// What a reader of a list read of the rows drawn: the cells by the id of the head of their column, null for a cell
// under no head with an id, such as that of the menu; the boxes of the cells of each row; the cells whose content is
// wider than their box, with the text of their tooltip; and the texts of the cells.
export interface ListRead {
  readonly rows: readonly string[];
  readonly cells: readonly Cell[];
  readonly boxes: readonly (readonly Box[])[];
  readonly cut: readonly ReadCutCell[];
  readonly texts: readonly Text[];
}

// A cell as the rule of the tooltips reads it, with its row, its place in the row, and the test id of the element
// that cuts its content, which is hovered, when that element or one around it in the cell has one.
export interface ReadCutCell extends CutCell {
  readonly row: string;
  readonly place: number;
  readonly target?: string;
}

// The cells of the rows that a list of the host draws now, each under the head of its column by its place: the host
// gives each head of a column its id (freelens:packages/core/src/renderer/components/item-object-list/content.tsx:
// 176), and a row has one cell for each head, in the same order. A row is told by the address of its Machine, which the
// page of the Machines carries in `data-capi-machine` on the button of its name, by that of its MachineDeployment or of
// its MachineSet, which their pages carry in `data-capi-machine-deployment` and in `data-capi-machine-set` the same way
// (SPEC-0009, "The lists"), by that of its MachinePool, which the page of the MachinePools carries in
// `data-capi-machine-pool` (SPEC-0010, "The list"), by that of its control plane, which the page of the control planes
// carries in `data-capi-control-plane` (SPEC-0011, P9), by that of its ClusterClass, which the page of the
// ClusterClasses carries in `data-capi-cluster-class` (SPEC-0012, "The list"), by that of its MachineHealthCheck or of
// its MachineDrainRule, which their pages carry in `data-capi-machine-health-check` and in
// `data-capi-machine-drain-rule` (SPEC-0013, P2, P9), by that of its ClusterResourceSet, which their page carries in
// `data-capi-cluster-resource-set` (SPEC-0014, P2), by that of its IPAddressClaim and by the name of its
// ExtensionConfig, which their pages carry in `data-capi-ip-address-claim` and in `data-capi-extension-config`
// (SPEC-0015, P2, P10), by the label of its provider, which the page of the providers carries in `data-capi-provider`
// (SPEC-0016, P12), by the name of its Cluster, which the page of the
// Clusters carries in `data-capi-cluster` (R13), or by its place: a row of the page of the Machines, of the
// MachineDeployments, of the MachineSets or of the MachinePools is told by its own object first, since several share a
// Cluster.
export async function readListRows(list: Locator): Promise<ListRead> {
  return list.evaluate((element) => {
    // A head of a list of the host carries the id of its column; one of the tree, its title alone.
    const heads = [...element.querySelectorAll(".TableHead .TableCell")].map((head) => {
      const copy = head.cloneNode(true) as Element;

      // The icon of a sort holds the name of its glyph as text, and the handle of a resize holds none.
      for (const icon of copy.querySelectorAll(".Icon, .resize-handle")) icon.parentNode?.removeChild(icon);
      return head.id || (copy.textContent ?? "").trim() || null;
    });
    const read = {
      rows: [] as string[],
      cells: [] as Cell[],
      boxes: [] as Box[][],
      cut: [] as ReadCutCell[],
      texts: [] as Text[],
    };

    [...element.querySelectorAll(".TableRow")].forEach((row, index) => {
      const name =
        row.querySelector("[data-capi-machine]")?.getAttribute("data-capi-machine") ??
        row.querySelector("[data-capi-machine-deployment]")?.getAttribute("data-capi-machine-deployment") ??
        row.querySelector("[data-capi-machine-set]")?.getAttribute("data-capi-machine-set") ??
        row.querySelector("[data-capi-machine-pool]")?.getAttribute("data-capi-machine-pool") ??
        row.querySelector("[data-capi-control-plane]")?.getAttribute("data-capi-control-plane") ??
        row.querySelector("[data-capi-cluster-class]")?.getAttribute("data-capi-cluster-class") ??
        row.querySelector("[data-capi-machine-health-check]")?.getAttribute("data-capi-machine-health-check") ??
        row.querySelector("[data-capi-machine-drain-rule]")?.getAttribute("data-capi-machine-drain-rule") ??
        row.querySelector("[data-capi-provider]")?.getAttribute("data-capi-provider") ??
        row.querySelector("[data-capi-cluster-resource-set]")?.getAttribute("data-capi-cluster-resource-set") ??
        row.querySelector("[data-capi-ip-address-claim]")?.getAttribute("data-capi-ip-address-claim") ??
        row.querySelector("[data-capi-extension-config]")?.getAttribute("data-capi-extension-config") ??
        row.querySelector("[data-capi-cluster]")?.getAttribute("data-capi-cluster") ??
        (row.id === "" ? `row ${index + 1}` : row.id);
      const boxes: Box[] = [];

      read.rows.push(name);
      [...row.querySelectorAll(":scope > .TableCell")].forEach((cell, place) => {
        const column = heads[place] ?? null;
        const box = cell.getBoundingClientRect();
        // The element that cuts the content of the cell: the cell, or an element in it, such as the badge of a name,
        // which clips what is wider than its box, as the sessions measure a name that is cut (`clusters.tests.ts`,
        // `cluster-tree.tests.ts`). The host wraps in `.content` the cells of the head alone.
        const cutting = [cell, ...cell.querySelectorAll("*")].find(
          (each) => each.scrollWidth > each.clientWidth + 1 && getComputedStyle(each).overflowX !== "visible",
        );
        const named = cutting?.closest("[data-testid]");
        const text = (cell.textContent ?? "").trim();
        const icon = cell.querySelector("[aria-label], [title]");

        read.cells.push({
          row: name,
          column,
          text,
          icon: icon?.getAttribute("aria-label") ?? icon?.getAttribute("title") ?? undefined,
        });
        if (column === null) return;
        boxes.push({
          name: `the cell ${column} of ${name}`,
          left: box.left,
          top: box.top,
          right: box.right,
          bottom: box.bottom,
        });
        read.texts.push({ where: `the cell ${column} of ${name}`, text });
        read.cut.push({
          where: `the cell ${column} of ${name}`,
          row: name,
          place,
          target:
            named !== null && named !== undefined && cell.contains(named)
              ? (named.getAttribute("data-testid") ?? undefined)
              : undefined,
          cut: cutting !== undefined,
          tooltip:
            cell.querySelector("[data-capi-tooltip]")?.getAttribute("data-capi-tooltip") ??
            cell.querySelector("[title]")?.getAttribute("title") ??
            (cell.querySelector("[id^='tooltip'], [aria-describedby]") === null ? "" : "a tooltip"),
        });
      });
      read.boxes.push(boxes);
    });
    return read;
  });
}

// Every row of a list, not those in view (P10): the list is scrolled from its top to its end by less than its height,
// each window of rows read as it is drawn, and then scrolled back to its top. It gives the rows read once each, in
// their order, the windows, and the row drawn last with the list at its end. The readers of the other rules of the rows,
// one line and the marks, read each window too, in `onWindow`, before the list moves on.
export async function readEveryRow(
  list: Locator,
  onWindow: () => Promise<void> = async () => undefined,
): Promise<{ read: ListRead; windows: string[][]; last: string }> {
  const windows: string[][] = [];
  const seen = new Set<string>();
  const merged = {
    rows: [] as string[],
    cells: [] as Cell[],
    boxes: [] as Box[][],
    cut: [] as ReadCutCell[],
    texts: [] as Text[],
  };
  // Scrolls the element of the list that scrolls, the list itself or the first element in it that does, by a step, to
  // the top first, and says whether it was at its end; then waits two frames, in which the list draws its window.
  const scroll = (to: "top" | "step") =>
    list.evaluate(async (element, how) => {
      const scroller =
        [element, ...element.querySelectorAll("*")].find(
          (each) =>
            each.scrollHeight > each.clientHeight + 1 && ["auto", "scroll"].includes(getComputedStyle(each).overflowY),
        ) ?? element;
      let end = scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;

      if (how === "top") {
        scroller.scrollTop = 0;
        end = false;
      } else if (!end) scroller.scrollTop += Math.max(1, Math.floor(scroller.clientHeight * 0.8));
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));
      return end;
    }, to);

  await scroll("top");
  for (let guard = 0; guard < 500; guard++) {
    const now = await readListRows(list);

    windows.push([...now.rows]);
    now.rows.forEach((row, index) => {
      if (seen.has(row)) return;
      seen.add(row);
      merged.rows.push(row);
      merged.boxes.push([...(now.boxes[index] ?? [])]);
    });
    merged.cells.push(
      ...now.cells.filter((cell) => !merged.cells.some((each) => each.row === cell.row && each.column === cell.column)),
    );
    merged.cut.push(...now.cut.filter((cell) => !merged.cut.some((each) => each.where === cell.where)));
    merged.texts.push(...now.texts.filter((text) => !merged.texts.some((each) => each.where === text.where)));
    await onWindow();
    if (await scroll("step")) break;
  }

  // The row drawn last with the list scrolled to its very end, by the bottom of its box, which the last window read has
  // to end on (P10).
  const last = await list.evaluate(async (element) => {
    const scroller =
      [element, ...element.querySelectorAll("*")].find(
        (each) =>
          each.scrollHeight > each.clientHeight + 1 && ["auto", "scroll"].includes(getComputedStyle(each).overflowY),
      ) ?? element;

    scroller.scrollTop = scroller.scrollHeight;
    await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)));

    const rows = [...element.querySelectorAll(".TableRow")].sort(
      (one, other) => one.getBoundingClientRect().bottom - other.getBoundingClientRect().bottom,
    );
    const row = rows.at(-1);

    return (
      row?.querySelector("[data-capi-machine]")?.getAttribute("data-capi-machine") ??
      row?.querySelector("[data-capi-machine-deployment]")?.getAttribute("data-capi-machine-deployment") ??
      row?.querySelector("[data-capi-machine-set]")?.getAttribute("data-capi-machine-set") ??
      row?.querySelector("[data-capi-machine-pool]")?.getAttribute("data-capi-machine-pool") ??
      row?.querySelector("[data-capi-control-plane]")?.getAttribute("data-capi-control-plane") ??
      row?.querySelector("[data-capi-cluster-class]")?.getAttribute("data-capi-cluster-class") ??
      row?.querySelector("[data-capi-machine-health-check]")?.getAttribute("data-capi-machine-health-check") ??
      row?.querySelector("[data-capi-machine-drain-rule]")?.getAttribute("data-capi-machine-drain-rule") ??
      row?.querySelector("[data-capi-provider]")?.getAttribute("data-capi-provider") ??
      row?.querySelector("[data-capi-cluster-resource-set]")?.getAttribute("data-capi-cluster-resource-set") ??
      row?.querySelector("[data-capi-ip-address-claim]")?.getAttribute("data-capi-ip-address-claim") ??
      row?.querySelector("[data-capi-extension-config]")?.getAttribute("data-capi-extension-config") ??
      row?.querySelector("[data-capi-cluster]")?.getAttribute("data-capi-cluster") ??
      row?.id ??
      ""
    );
  });

  await scroll("top");
  return { read: merged, windows, last };
}

// The cells of the rows that a list draws now as the check of one line measures them, the pieces of line of each of
// their texts and an element of a cell that stands above or below its row (`lineProblems`), and the parts of each cell
// that holds marks, its marks, its notes and its spinners, along its line (`partsProblems`), each cell by its row and
// the test id of its content, or its place (P10; SPEC-0005, P9).
export async function readLayout(list: Locator): Promise<{ cells: MeasuredCell[]; marks: MeasuredMarksCell[] }> {
  return list.evaluate((element) => {
    const cells: MeasuredCell[] = [];
    const marks: MeasuredMarksCell[] = [];

    [...element.querySelectorAll(".TableRow")].forEach((row, index) => {
      const box = row.getBoundingClientRect();
      const name =
        row.querySelector("[data-capi-machine]")?.getAttribute("data-capi-machine") ??
        row.querySelector("[data-capi-machine-deployment]")?.getAttribute("data-capi-machine-deployment") ??
        row.querySelector("[data-capi-machine-set]")?.getAttribute("data-capi-machine-set") ??
        row.querySelector("[data-capi-machine-pool]")?.getAttribute("data-capi-machine-pool") ??
        row.querySelector("[data-capi-control-plane]")?.getAttribute("data-capi-control-plane") ??
        row.querySelector("[data-capi-cluster-class]")?.getAttribute("data-capi-cluster-class") ??
        row.querySelector("[data-capi-machine-health-check]")?.getAttribute("data-capi-machine-health-check") ??
        row.querySelector("[data-capi-machine-drain-rule]")?.getAttribute("data-capi-machine-drain-rule") ??
        row.querySelector("[data-capi-provider]")?.getAttribute("data-capi-provider") ??
        row.querySelector("[data-capi-cluster-resource-set]")?.getAttribute("data-capi-cluster-resource-set") ??
        row.querySelector("[data-capi-ip-address-claim]")?.getAttribute("data-capi-ip-address-claim") ??
        row.querySelector("[data-capi-extension-config]")?.getAttribute("data-capi-extension-config") ??
        row.querySelector("[data-capi-cluster]")?.getAttribute("data-capi-cluster") ??
        (row.id || `row ${index + 1}`);

      [...row.querySelectorAll(":scope > .TableCell")].forEach((cell, place) => {
        const testId = `${name} ${cell.querySelector("[data-testid]")?.getAttribute("data-testid") ?? `cell ${place + 1}`}`;
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        const texts: { top: number; height: number }[][] = [];

        for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
          if ((node.textContent ?? "").trim() === "") continue;

          const range = document.createRange();

          range.selectNodeContents(node);
          texts.push([...range.getClientRects()].map((rect) => ({ top: rect.top, height: rect.height })));
        }

        const beyond = [...cell.querySelectorAll("*")].find((child) => {
          const of = child.getBoundingClientRect();

          return (
            of.height > 0 &&
            child.getAttribute("role") !== "tooltip" &&
            (of.top < box.top - 1 || of.bottom > box.bottom + 1)
          );
        });

        cells.push({
          testId,
          text: (cell.textContent ?? "").trim(),
          texts,
          beyond: beyond === undefined ? null : `${beyond.tagName.toLowerCase()}.${[...beyond.classList].join(".")}`,
        });

        const holder = cell.querySelector("[data-tone]")?.parentElement;

        // A part is an element drawn with a width and a height, as the session of the tree reads it
        // (`drawnMarksCells` of `tree-page.ts`): after its parts the badge of the host holds an empty element of no
        // height, and the tooltip of the cell while it shows, which are no parts.
        if (holder) {
          marks.push({
            row: name,
            testId,
            parts: [...holder.children].flatMap((part) => {
              const of = part.getBoundingClientRect();

              return part.getAttribute("role") === "tooltip" || of.width === 0 || of.height === 0
                ? []
                : [{ text: (part.textContent ?? "").trim(), left: of.left, right: of.right }];
            }),
          });
        }
      });
    });
    return { cells, marks };
  });
}

// The text of the header of a list of the host that states how many rows it has (P10): that of the element of the count,
// `.info-panel` (freelens:header.tsx:87), or of the whole header when the host draws none.
export async function readHeader(frame: Frame): Promise<string> {
  const header = frame.locator(".ItemListLayout > .header").first();
  const info = header.locator(".info-panel").first();

  return ((await info.count()) > 0 ? await info.textContent() : await header.textContent())?.trim() ?? "";
}

// The pages whose header is their own first element, by their test ids.
const HEADED_PAGES: readonly string[] = ["capi-tree-page", PROVIDERS_PAGE_ROOT];

// The parts of each header in a subtree, each header a group of boxes, which do not overlap (P10): the header of a list
// of the host, its title, its count, its filters and its search (freelens:header.tsx:85-90); the header of the page of
// the tree, its title, its search, its count of matches and its refresh, the first element of the page
// (src/renderer/pages/cluster-tree-page.tsx:598-627); that of the page of the providers, its title, its count, its filter
// and its search, the first element of the page too (src/renderer/pages/providers-page.tsx); and the title of a drawer,
// its text and its icons (freelens:drawer.tsx:218-224). A part is an element drawn with a width and a height.
export async function readHeaderParts(root: Locator): Promise<Box[][]> {
  return root.evaluate((element, headed) => {
    const headers = [
      ...element.querySelectorAll(".ItemListLayout > .header, .Drawer .drawer-title"),
      ...(headed.includes(element.getAttribute("data-testid") ?? "") && element.firstElementChild !== null
        ? [element.firstElementChild]
        : []),
    ];

    return headers.map((header) =>
      [...header.children].flatMap((part) => {
        const box = part.getBoundingClientRect();
        const text = (part.textContent ?? "").trim().slice(0, 40);

        return box.width === 0 || box.height === 0
          ? []
          : [
              {
                name: `the part "${text === "" ? part.tagName.toLowerCase() : text}" of the header`,
                left: box.left,
                top: box.top,
                right: box.right,
                bottom: box.bottom,
              },
            ];
      }),
    );
  }, HEADED_PAGES);
}

// The rows of the details in a subtree, each by the text of its label and of its value (P10), with their boxes. The boxes
// are those of the rows that the views of the extension draw: the rows of the labels, the annotations and the
// finalizers that the metadata of the host draws itself, `.DrawerItem.labelsOnly`, pull their value over the column of
// the label by a negative margin, on purpose (freelens:drawer-item.scss:53-57), and are no parts of the extension.
// The section of the events, the one table of the details that it reads by its cells, gives the same for them: each as a
// row by the title of its column, and the boxes of the cells of a row, with those of its head. Two of its cells are not
// read for raw digits, the message, which is the text of the writer of the event, and the count, a number of times
// (SPEC-0007, "Notes and deviations"). A field to fill in, as that of the name in a confirmation, has no text: its row
// has its name for a screen reader, and is empty without one.
export async function readDetailsRows(root: Locator): Promise<{ rows: DetailsRow[]; boxes: Box[][]; texts: Text[] }> {
  return root.evaluate((element, eventsSection) => {
    const items = [...element.querySelectorAll(".DrawerItem")].filter(
      (item) => item.querySelector(":scope > .name") !== null && item.querySelector(":scope > .value") !== null,
    );
    const boxOf = (name: string, of: Element): Box => {
      const { left, top, right, bottom } = of.getBoundingClientRect();

      return { name, left, top, right, bottom };
    };
    const valueOf = (item: Element): string => {
      const value = item.querySelector(":scope > .value");
      const text = (value?.textContent ?? "").trim();

      return text === "" ? (value?.querySelector("input, textarea")?.getAttribute("aria-label") ?? "") : text;
    };
    // The cells of the head of the table of the events and of each of its rows, by the title of their column.
    const cellsOf = (row: Element) => [...row.querySelectorAll(":scope > .TableCell")];
    const heads = [...element.querySelectorAll(`${eventsSection} .TableHead`)];
    const titles = heads.flatMap(cellsOf).map((cell) => (cell.textContent ?? "").trim());
    const events = [...element.querySelectorAll(`${eventsSection} .TableRow`)].map((row, index) =>
      cellsOf(row).map((cell, place) => ({
        title: titles[place] ?? "",
        label: `${titles[place] ?? place} of the event ${index + 1}`,
        value: (cell.textContent ?? "").trim(),
        cell,
      })),
    );

    return {
      rows: [
        ...items.map((item) => ({
          label: (item.querySelector(":scope > .name")?.textContent ?? "").trim(),
          value: valueOf(item),
        })),
        ...events.flat().map(({ label, value }) => ({ label, value })),
      ],
      boxes: [
        ...items
          .filter((item) => !item.classList.contains("labelsOnly"))
          .map((item) => {
            const label = item.querySelector(":scope > .name") as Element;
            const value = item.querySelector(":scope > .value") as Element;
            const name = (label.textContent ?? "").trim();

            return [boxOf(`the label ${name}`, label), boxOf(`the value of ${name}`, value)];
          }),
        ...heads.map((head) => cellsOf(head).map((cell, place) => boxOf(`the title ${titles[place]}`, cell))),
        ...events.map((cells) => cells.map(({ label, cell }) => boxOf(`the cell ${label}`, cell))),
      ],
      texts: [
        ...items.map((item) => ({
          where: `the row ${(item.querySelector(":scope > .name")?.textContent ?? "").trim()}`,
          text: (item.querySelector(":scope > .value")?.textContent ?? "").trim(),
        })),
        ...events
          .flat()
          .filter(({ title }) => title !== "Message" && title !== "Count")
          .map(({ label, value }) => ({ where: `the cell ${label}`, text: value })),
      ],
    };
  }, EVENTS_SECTION);
}

// The token of each tone of a mark, by the name of its class (src/renderer/components/marks.module.scss).
const TONE_TOKENS: Readonly<Record<string, string>> = {
  ok: "--colorOk",
  info: "--colorInfo",
  warning: "--colorWarning",
  error: "--colorError",
  terminated: "--colorTerminated",
  vague: "--colorVague",
};

// A mark as the reader of the marks gives it: what it gives each rule, and a key that tells it from the other marks of
// a list that the reader reads window by window, its row and its place among the marks of its row.
export interface ReadMark {
  readonly key: string;
  readonly colors: MarkColors;
  readonly contrast: MarkContrast;
}

// The marks of a subtree, by their tone (`data-tone`): the colors of the border, of the background and of the word,
// the token of the tone read through an element made for it in the same frame, as `rgb()` (F5), the color of the
// element of the host that holds the mark, read as the token of its place (F9), and the background of the element under
// the mark, the nearest that has one.
// Each is told by its row: the Machine of a row of the page of the Machines, the MachineDeployment or the MachineSet of
// a row of the page of its kind, the MachinePool of a row of the page of the MachinePools, the control plane of a row
// of the page of the control planes, the ClusterClass of a row of the page of the ClusterClasses, the
// MachineHealthCheck or the MachineDrainRule of a row of the page of its kind, the ClusterResourceSet of a row of the
// page of the ClusterResourceSets, the IPAddressClaim of a row of the page of the IP addresses, the ExtensionConfig of a
// row of the page of the runtime extensions, the provider of a row of the page of the
// providers, the Cluster of a row of the page of the Clusters, the id of a row of the tree, or the label of a row of
// the details.
export async function readMarks(root: Locator): Promise<ReadMark[]> {
  const marks = await root.evaluate((element, tokens) => {
    const marks: ReadMark[] = [];

    // The color of a token, read through an element made for it in the frame, and removed (F5).
    const colorOf = (token: string) => {
      const probe = document.createElement("span");

      probe.style.color = `var(${token})`;
      document.body.append(probe);

      const color = getComputedStyle(probe).color;

      document.body.removeChild(probe);
      return color;
    };

    for (const mark of element.querySelectorAll("[data-tone]")) {
      const tone = mark.getAttribute("data-tone") ?? "";
      const token = colorOf(tokens[tone] ?? "--none");
      const style = getComputedStyle(mark);
      // The color of the element of the host that holds the mark, as the token of its place, not as the element of the
      // extension around the mark computes it, which a color authored on it would change with the word (P10; F9):
      // `--drawerItemValueColor` in the value of a row of the details, `--textColorPrimary` in a row of a list or of
      // the tree, and in a cell of a table in the details. Outside both, the color that the parent of the mark
      // computes.
      const standing = mark.closest(".TableRow, [role='row'], .DrawerItem > .value");
      const holder =
        standing === null
          ? mark.parentElement === null
            ? ""
            : getComputedStyle(mark.parentElement).color
          : colorOf(standing.matches(".DrawerItem > .value") ? "--drawerItemValueColor" : "--textColorPrimary");
      const row = mark.closest(".TableRow, [role='row'], .DrawerItem");
      const where =
        row === null
          ? "the view"
          : (row.querySelector("[data-capi-machine]")?.getAttribute("data-capi-machine") ??
            row.querySelector("[data-capi-machine-deployment]")?.getAttribute("data-capi-machine-deployment") ??
            row.querySelector("[data-capi-machine-set]")?.getAttribute("data-capi-machine-set") ??
            row.querySelector("[data-capi-machine-pool]")?.getAttribute("data-capi-machine-pool") ??
            row.querySelector("[data-capi-control-plane]")?.getAttribute("data-capi-control-plane") ??
            row.querySelector("[data-capi-cluster-class]")?.getAttribute("data-capi-cluster-class") ??
            row.querySelector("[data-capi-machine-health-check]")?.getAttribute("data-capi-machine-health-check") ??
            row.querySelector("[data-capi-machine-drain-rule]")?.getAttribute("data-capi-machine-drain-rule") ??
            row.querySelector("[data-capi-provider]")?.getAttribute("data-capi-provider") ??
            row.querySelector("[data-capi-cluster-resource-set]")?.getAttribute("data-capi-cluster-resource-set") ??
            row.querySelector("[data-capi-ip-address-claim]")?.getAttribute("data-capi-ip-address-claim") ??
            row.querySelector("[data-capi-extension-config]")?.getAttribute("data-capi-extension-config") ??
            row.querySelector("[data-capi-cluster]")?.getAttribute("data-capi-cluster") ??
            (row.id ||
              (row.querySelector(":scope > .name")?.textContent ?? "").trim() ||
              // The texts of its cells apart and whole, as a person reads them (P14).
              [...row.children]
                .map((cell) => ((cell as HTMLElement).innerText ?? cell.textContent ?? "").replace(/\s+/g, " ").trim())
                .filter((text) => text !== "")
                .join(" | ")));
      // Its place among the marks of its row, or among those of the subtree outside every row.
      const place = (
        row === null
          ? [...element.querySelectorAll("[data-tone]")].filter(
              (each) => each.closest(".TableRow, [role='row'], .DrawerItem") === null,
            )
          : [...row.querySelectorAll("[data-tone]")]
      ).indexOf(mark);
      // The backgrounds of the elements under the mark, from the nearest, every one that is not transparent, which
      // `underOf` composes: one with an alpha lets the next show through it.
      const layers: string[] = [];

      for (let under = mark.parentElement; under !== null; under = under.parentElement) {
        const background = getComputedStyle(under).backgroundColor;

        if (!["rgba(0, 0, 0, 0)", "transparent"].includes(background)) layers.push(background);
      }

      const word = (mark.textContent ?? "").trim();
      const unknown = tone === "vague";

      marks.push({
        key: `${where} ${place}`,
        colors: {
          where,
          word,
          unknown,
          border: style.borderTopColor,
          background: style.backgroundColor,
          color: style.color,
          token,
          holder,
        },
        contrast: {
          where,
          word,
          unknown,
          color: style.color,
          background: style.backgroundColor,
          under: layers.join(";"),
        },
      });
    }
    return marks;
  }, TONE_TOKENS);

  return marks.map((mark) => ({
    ...mark,
    contrast: { ...mark.contrast, under: underOf(mark.contrast.under.split(";").filter((layer) => layer !== "")) },
  }));
}

// The widths of the frame: of its window and of its document, and, on the page of the tree, of the content of its list
// and of its box (F16).
export async function readWidths(frame: Frame, list?: Locator): Promise<Widths> {
  const page = await frame.evaluate(() => ({
    window: document.documentElement.clientWidth,
    document: document.documentElement.scrollWidth,
  }));

  if (list === undefined) return page;
  return {
    ...page,
    list: await list.evaluate((element) => ({ content: element.scrollWidth, box: element.clientWidth })),
  };
}

// What the frame shows once a reference was followed (P10): the page and the parameters of its address, the parameter
// of the details of the host as `kubeDetails`, the title of the drawer of the extension, with whether it shows a
// KubeadmControlPlaneTemplate that was read, by the test id of its view (SPEC-0011, P15), the title and the words of
// the details of the host over it (`.KubeObjectDetails`), the states of an object that is not found that show, by their
// test ids, with the words of each place that says that the object of the details is not found (SPEC-0015, P13), and
// the active row of the tree, whose id the element of the tree names in `aria-activedescendant`
// (`capi-tree-row-<node>`). The GETs answered 404 are counted by the recorder of the responses, apart, those of the
// metrics of the host left out: the details of a Deployment ask for the metrics of its pods, which a cluster with no
// metrics server answers so.
export async function readOpened(frame: Frame, notFound: number): Promise<Opened> {
  const shown = await frame.evaluate((states) => {
    const address = new URL(window.location.href);
    const params = Object.fromEntries(address.searchParams.entries());
    const titleOf = (drawer: Element | null | undefined) =>
      (drawer?.querySelector(".drawer-title-text")?.firstChild?.textContent ?? "").trim();
    const host = document.querySelector(".Drawer.KubeObjectDetails");
    const own = [...document.querySelectorAll(".Drawer")].find(
      (drawer) => !drawer.classList.contains("KubeObjectDetails"),
    );
    const active = document.querySelector("[data-testid='capi-tree']")?.getAttribute("aria-activedescendant") ?? "";

    return {
      page:
        address.pathname
          .split("/")
          .filter((part) => part.length > 0)
          .at(-1) ?? "",
      params: { ...params, kubeDetails: params["kube-details"] ?? "" },
      title: titleOf(own),
      templateShown: document.querySelector("[data-testid='capi-template-details-view']") !== null,
      treeTitle: document.querySelector("[data-testid='capi-tree-title']")?.textContent?.trim(),
      hostTitle: host === null ? undefined : titleOf(host),
      hostText: host === null ? undefined : (host.textContent ?? "").trim(),
      states: states.filter((id) => document.querySelector(`[data-testid="${id}"]`) !== null),
      notFoundWords: [...document.querySelectorAll("[data-testid='capi-details-not-found']")].map((state) =>
        (state.textContent ?? "").trim(),
      ),
      activeRow: active.startsWith("capi-tree-row-") ? active.slice("capi-tree-row-".length) : undefined,
    };
  }, NOT_FOUND_STATES);

  return { ...shown, notFound };
}

// The walk

// The small size of P12, at which the rule of the tooltips reads a list (P10).
const SMALL_WIDTH = 1024;

// How long the rule of the tooltips waits for the tooltip of a cell that is cut, after its hover: the sessions see one
// within a tenth of a second (`cluster-tree.tests.ts`, 27 names in 2.4 s in the first run in CI).
const TOOLTIP_BOUND = 10 * 1000;
const HOVER_BOUND = 2 * 1000;

// The text of the tooltip of a cell, empty with none, and why the hovers that showed none did not. The row that a list
// draws anew under the pointer shows no tooltip until the pointer enters it again, so a cell that showed none is hovered
// again, up to the bound: one that has none shows none at any hover.
export async function tooltipOf(hover: () => Promise<string[]>): Promise<{ text: string; misses: string[] }> {
  const end = Date.now() + TOOLTIP_BOUND;
  const misses = new Set<string>();

  while (Date.now() < end) {
    const text = await Promise.race([
      hover().then((lines) => lines.join(" ").trim()),
      new Promise<string>((_resolve, reject) =>
        setTimeout(() => reject(new Error(`no tooltip in ${HOVER_BOUND / 1000} s`)), HOVER_BOUND),
      ),
    ]).catch((error: unknown) => {
      misses.add(firstLine(error));
      return undefined;
    });

    if (text) return { text, misses: [...misses] };
    if (text === "") misses.add("an empty tooltip");
  }
  return { text: "", misses: [...misses] };
}

// Whether a request goes to the API of a cluster, which the host serves to the frame of that cluster under `/api-kube/`
// (H10).
function toTheCluster(url: string): boolean {
  return URL.canParse(url) && new URL(url).pathname.startsWith("/api-kube/");
}

// Records the responses to the requests of the frames to the API of a cluster, and the requests that failed with no
// response, each with the time at which the session saw it (P9).
export function recordResponses(window: Page): { responses(since?: number): Response[]; stop(): void } {
  const seen: (Response & { at: number })[] = [];
  const onResponse = (response: Answered) => {
    if (toTheCluster(response.url())) seen.push({ url: response.url(), status: response.status(), at: Date.now() });
  };
  const onFailed = (request: Request) => {
    if (toTheCluster(request.url())) {
      seen.push({ url: request.url(), failure: request.failure()?.errorText ?? "failed", at: Date.now() });
    }
  };

  window.on("response", onResponse);
  window.on("requestfailed", onFailed);
  return {
    responses: (since = 0) => seen.filter((response) => response.at >= since),
    stop: () => {
      window.off("response", onResponse);
      window.off("requestfailed", onFailed);
    },
  };
}

// What a walk needs of the cluster that it walks: the namespaces of every state of the fixtures, and one that holds no
// Cluster, which the session found by reading.
export interface WalkTarget {
  readonly session: AppSession;
  readonly frame: Frame;
  readonly everyState: readonly string[];
  readonly withNoCluster: string;
  // The theme of the walk, for the ratio of P11, which fails in `high-contrast` alone.
  readonly theme: string;
}

// How many times the walk pressed the button that opens a confirmation, each of which may ask the API server one question
// (`writesOfTheWalk`; SPEC-0018, G6).
let confirmations = 0;

export function confirmationsOpened(): number {
  return confirmations;
}

// The namespaces of the filter for an entry: those of every state, the one that holds no Cluster, that of the Cluster,
// of the ClusterClass, of the owner, of the MachineHealthCheck or of the MachineDrainRule that its way names, or, for a
// page of the state of the entry that names none, that of the state.
export function namespacesOf(entry: Entry, target: Pick<WalkTarget, "everyState" | "withNoCluster">): string[] {
  if (entry.namespaces === "every-state") return [...target.everyState];
  if (entry.namespaces === "with-no-cluster") return [target.withNoCluster];
  if (entry.namespaces === "demo") return [DEMO_NAMESPACE];
  // The owner of a filter of the page of the Machines, `<group>/<kind>/<namespace>/<name>` (SPEC-0010, P3).
  if ("owner" in entry.way && entry.way.owner !== undefined) return [entry.way.owner.split("/")[2]];

  // The two other filters of that page, each `<namespace>/<name>` (SPEC-0013, P8).
  if ("healthCheck" in entry.way && entry.way.healthCheck !== undefined) return [entry.way.healthCheck.split("/")[0]];
  if ("drainRule" in entry.way && entry.way.drainRule !== undefined) return [entry.way.drainRule.split("/")[0]];

  const address =
    "hostList" in entry.way
      ? entry.way.details
      : "cluster" in entry.way
        ? entry.way.cluster
        : "details" in entry.way
          ? entry.way.details
          : "class" in entry.way
            ? entry.way.class
            : undefined;
  const parts = address?.split("/") ?? [];
  // `<namespace>/<name>`, or the four parts of the address of a control plane or of its template, whose third is its
  // namespace (SPEC-0011, P7), or the three of the address of an IPAddress, `address/<namespace>/<name>` (SPEC-0015,
  // "Two pages"). A name alone is that of an object with no namespace, or names none.
  const namespace =
    parts.length === 4
      ? parts[2]
      : parts.length === 3
        ? parts[1]
        : parts.length === 2
          ? parts[0]
          : SET_STATES.find((state) => address === undefined && state.name === entry.state)?.namespace;

  return namespace === undefined ? [...target.everyState] : [namespace];
}

// The view that the panel of the extension draws in the details of the host of an object, by the list of the host that
// the entry names, each by its test id (P7).
const HOST_PANELS: Readonly<Record<Extract<Entry["way"], { hostList: string }>["hostList"], string>> = {
  "clusters.cluster.x-k8s.io": "capi-cluster-details-view",
  "machines.cluster.x-k8s.io": "capi-machine-details-view",
  "machinedeployments.cluster.x-k8s.io": "capi-machine-deployment-details-view",
  "machinesets.cluster.x-k8s.io": "capi-machine-set-details-view",
  "machinepools.cluster.x-k8s.io": "capi-machine-pool-details-view",
  "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io": "capi-control-plane-details-view",
  "clusterclasses.cluster.x-k8s.io": "capi-cluster-class-details-view",
  "machinehealthchecks.cluster.x-k8s.io": "capi-machine-health-check-details-view",
  "machinedrainrules.cluster.x-k8s.io": "capi-machine-drain-rule-details-view",
  "clusterresourcesets.addons.cluster.x-k8s.io": "capi-cluster-resource-set-details-view",
  "ipaddressclaims.ipam.cluster.x-k8s.io": IP_ADDRESS_CLAIM_VIEW,
  "ipaddresses.ipam.cluster.x-k8s.io": IP_ADDRESS_VIEW,
  "extensionconfigs.runtime.cluster.x-k8s.io": EXTENSION_CONFIG_VIEW,
};

// The attribute with which the name of a row carries the address of its object, by the place of its list, as
// `readListRows` tells the row; a row of the tree is told by its own id.
const ROW_ATTRIBUTES: Readonly<Partial<Record<Entry["place"], NameAttribute>>> = {
  clusters: "data-capi-cluster",
  overview: "data-capi-cluster",
  machines: "data-capi-machine",
  "machine-deployments": MACHINE_DEPLOYMENT_LIST.nameAttribute,
  "machine-sets": MACHINE_SET_LIST.nameAttribute,
  "machine-pools": MACHINE_POOL_LIST.nameAttribute,
  "control-planes": CONTROL_PLANE_LIST.nameAttribute,
  "cluster-classes": CLUSTER_CLASS_LIST.nameAttribute,
  "machine-health-checks": HEALTH_CHECK_LIST.nameAttribute,
  "machine-drain-rules": DRAIN_RULE_LIST.nameAttribute,
  providers: "data-capi-provider",
  "cluster-resource-sets": CLUSTER_RESOURCE_SET_LIST.nameAttribute,
  "ip-addresses": IP_ADDRESS_LIST.nameAttribute,
  "runtime-extensions": EXTENSION_CONFIG_LIST.nameAttribute,
};

// The subtree of the frame that the readers of an entry read: the page of the Clusters, the details of the extension
// over it, the panel in the details of the host alone, that of a Cluster, of a Machine, of a MachineDeployment, of a
// MachineSet, of a MachinePool, of a KubeadmControlPlane, of a ClusterClass, of a MachineHealthCheck, of a
// MachineDrainRule, of a ClusterResourceSet, of an IPAddressClaim, of an IPAddress or of an ExtensionConfig, the page of the
// tree, the details of a node over it, the page of the Machines and the details of a Machine over it, the page of the
// MachineDeployments or of the MachineSets and the details of an object of its kind over it, the page of the
// MachinePools and the details of a MachinePool over it, the page of the control planes and the details of a control
// plane or of its template over it, the page of the ClusterClasses and the details of a class over it, the page of the
// health checks or of the drain rules and the details of an object of its kind over it, the page of the providers and
// the details of a provider over it, the page of the ClusterResourceSets and the details of a set over it, the page of
// the IP addresses and the details of a claim or of an address over it, in one drawer, the page of the runtime
// extensions and the details of an ExtensionConfig over it, or the confirmation of an action over the view that opened
// it (P10; SPEC-0008; SPEC-0009; SPEC-0010; SPEC-0011; SPEC-0012; SPEC-0013; SPEC-0014; SPEC-0015; SPEC-0016; SPEC-0018).
export function rootOf(frame: Frame, entry: Entry): Locator {
  switch (entry.place) {
    case "clusters":
      return frame.getByTestId("capi-clusters-page");
    case "cluster-details":
      return frame.getByTestId("capi-cluster-details");
    case "host-details":
      return frame
        .locator(".KubeObjectDetails")
        .getByTestId(
          "hostList" in entry.way ? HOST_PANELS[entry.way.hostList] : `no panel of the host for ${entryName(entry)}`,
        );
    case "cluster-tree":
      return frame.getByTestId("capi-tree-page");
    case "node-details":
      return detailsOf(frame);
    case "sidebar":
      return frame.getByTestId(CLUSTER_SIDEBAR);
    case "overview":
      return frame.getByTestId("capi-overview-page");
    case "machines":
      return frame.getByTestId("capi-machines-page");
    case "machine-details":
      return frame.getByTestId("capi-machine-details");
    case "machine-deployments":
      return frame.getByTestId(`${MACHINE_DEPLOYMENT_LIST.pageTestId}-page`);
    case "machine-deployment-details":
      return frame.getByTestId(MACHINE_DEPLOYMENT_DRAWER);
    case "machine-sets":
      return frame.getByTestId(`${MACHINE_SET_LIST.pageTestId}-page`);
    case "machine-set-details":
      return frame.getByTestId(MACHINE_SET_DRAWER);
    case "machine-pools":
      return frame.getByTestId(`${MACHINE_POOL_LIST.pageTestId}-page`);
    case "machine-pool-details":
      return frame.getByTestId(MACHINE_POOL_DRAWER);
    case "control-planes":
      return frame.getByTestId(`${CONTROL_PLANE_LIST.pageTestId}-page`);
    case "control-plane-details":
      return frame.getByTestId(CONTROL_PLANE_DRAWER);
    case "cluster-classes":
      return frame.getByTestId(`${CLUSTER_CLASS_LIST.pageTestId}-page`);
    case "cluster-class-details":
      return frame.getByTestId(CLUSTER_CLASS_DRAWER);
    case "machine-health-checks":
      return frame.getByTestId(`${HEALTH_CHECK_LIST.pageTestId}-page`);
    case "machine-health-check-details":
      return frame.getByTestId(HEALTH_CHECK_DRAWER);
    case "machine-drain-rules":
      return frame.getByTestId(`${DRAIN_RULE_LIST.pageTestId}-page`);
    case "machine-drain-rule-details":
      return frame.getByTestId(DRAIN_RULE_DRAWER);
    case "providers":
      return frame.getByTestId(PROVIDERS_PAGE_ROOT);
    case "provider-details":
      return frame.getByTestId(PROVIDER_DRAWER);
    case "cluster-resource-sets":
      return frame.getByTestId(`${CLUSTER_RESOURCE_SET_LIST.pageTestId}-page`);
    case "cluster-resource-set-details":
      return frame.getByTestId(CLUSTER_RESOURCE_SET_DRAWER);
    case "ip-addresses":
      return frame.getByTestId(`${IP_ADDRESS_LIST.pageTestId}-page`);
    case "ip-address-details":
      return frame.getByTestId(IP_ADDRESS_DRAWER);
    case "runtime-extensions":
      return frame.getByTestId(`${EXTENSION_CONFIG_LIST.pageTestId}-page`);
    case "extension-config-details":
      return frame.getByTestId(EXTENSION_CONFIG_DRAWER);
    case "action":
      return frame.getByTestId(ACTION);
  }
}

// The empty state of the list of an entry: that of a list of the host, `.NoItems`, where the sessions read it
// (`clusters-restricted.tests.ts`), in the tree the count of its search, with no node that matches (SPEC-0005, P15), and
// on the page of the providers its own words (SPEC-0016, P6).
function emptyStateOf(frame: Frame, entry: Entry): Locator {
  const root = rootOf(frame, entry);

  if (entry.place === "providers") return root.getByTestId("capi-providers-no-match");
  return entry.place === "cluster-tree"
    ? root.getByTestId("capi-tree-matches").filter({ hasText: /^0 nodes match$/ })
    : root.locator(".NoItems");
}

// The rows of the list of an entry: those of the tree, whose rows are its own, those of the table of the page of the
// providers, which is no list of objects of the host, or those of the list of the host, on the overview those of its list
// alone, beside the tables of its parts.
function rowsOf(frame: Frame, entry: Entry): Locator {
  const root = rootOf(frame, entry);

  if (entry.place === "providers") return root.getByTestId(PROVIDERS_LIST).locator(".TableRow");
  return entry.place === "cluster-tree" ? root.locator('[role="row"][id]') : root.locator(".ItemListLayout .TableRow");
}

// The plural and the group of the kind of a list of the host that an entry names, `<plural>.<group>`.
export function hostKindOf(hostList: string): { readonly group: string; readonly plural: string } {
  const [plural, ...group] = hostList.split(".");

  return { group: group.join("."), plural };
}

// The address of the details of the host of an object of Cluster API, by the list of its kind and its address,
// `<namespace>/<name>`, or its name alone for a kind with no namespace (SPEC-0015, "Two pages"), as the panel of the
// extension opens in them (P7). The version is the one of every group of Cluster API that the extension reads.
export function hostDetailsAddress(hostList: string, address: string): string {
  const { group, plural } = hostKindOf(hostList);
  const [namespace, name] = address.split("/");

  if (name === undefined) return `?kube-details=${encodeURIComponent(`/apis/${group}/v1beta2/${plural}/${address}`)}`;
  return `?kube-details=${encodeURIComponent(`/apis/${group}/v1beta2/namespaces/${namespace}/${plural}/${name}`)}`;
}

// Opens the details of the host of an object of Cluster API from the list of the host for its kind, the namespace of
// the object alone in the filter of that list and its row drawn, once the drawers before it have left. The list of a kind
// with no namespace draws no filter (freelens:packages/core/src/renderer/components/kube-object-list-layout/
// kube-object-list-layout.tsx:267-269), so nothing is selected there.
async function openHostDetails(frame: Frame, hostList: string, address: string): Promise<void> {
  const [namespace, name] = address.split("/");

  if (name === undefined) {
    const { group, plural } = hostKindOf(hostList);

    await navigateCluster(frame, `/crd/${group}/${plural}`);
    await frame
      .locator(".TableRow .TableCell.name")
      .getByText(address, { exact: true })
      .first()
      .waitFor({ state: "visible", timeout: 60 * 1000 });
  } else await hostLists(frame, hostKindOf(hostList), namespace, [name]);
  await left(frame);
  await navigateCluster(frame, hostDetailsAddress(hostList, address));
}

// The address of an entry of the page of the tree, as the catalog writes its parameters, valid or not.
function treeAddressOf(cluster: string | undefined, details: string | undefined): string {
  if (cluster === undefined) return TREE_PAGE;

  const [namespace, name] = cluster.split("/");

  if (name === undefined) return `${TREE_PAGE}?cluster=${encodeURIComponent(cluster)}`;
  return treeAddress(namespace, name, details);
}

// The error views that the frame shows, each in words, with the first line of the stack of its error (P9). The host draws
// one in the place of a page or of a panel of an extension that throws while React renders it, and in the place of the
// children of a boundary that a view draws itself; it alone gives an element the class `ErrorBoundary`
// (freelens:guard-extension-components.injectable.tsx:59-84;
// freelens:packages/ui-components/error-boundary/src/error-boundary.tsx:88-121; both at v2.2.0). The error is logged
// once, when it is caught, while the view stays until its key changes or the page leaves, so that an entry can show one
// whose error came before it opened.
export async function errorViews(frame: Frame): Promise<string[]> {
  const errors = await frame
    .locator(".ErrorBoundary")
    .evaluateAll((views) =>
      views.map((view) =>
        (view.querySelector("code:last-of-type")?.lastChild?.textContent ?? "").trim().split("\n")[0].trim(),
      ),
    );

  return errors.map((error) => `an error view of the host in the place of a part: ${error}`);
}

// Opens an entry (P5): the namespaces of the filter, the address of its page with its parameters, the page of the tree
// on a new mount, and the steps after it; and gives the subtree that its readers read.
export async function openEntry(target: WalkTarget, entry: Entry): Promise<Locator> {
  const { frame } = target;

  await selectNamespaces(frame, namespacesOf(entry, target));
  if ("hostList" in entry.way) {
    // The details of the host of a Machine of the demo, whose name is random, are opened by the step `machineOf`.
    if (entry.way.details !== undefined) {
      await openHostDetails(frame, entry.way.hostList, entry.way.details);
    }
  } else if (entry.way.page === "machines") {
    // The page of the Machines, then its parameters, the filter by Cluster of P2, that by owner, those by a health
    // check and by a drain rule, and the details of a Machine, once the drawers of the address before have left
    // (SPEC-0008, P2;
    // SPEC-0010, P3; SPEC-0013, P8).
    const { cluster, owner, healthCheck, drainRule, details } = entry.way;
    const params = { cluster, owner, healthCheck, drainRule, details };

    await openExtensionPage(frame, MACHINES_PAGE);
    if (Object.values(params).some((value) => value !== undefined)) {
      await left(frame);
      await navigateCluster(frame, machinesAddress(params));
    }
  } else if (entry.way.page === "machine-deployments" || entry.way.page === "machine-sets") {
    // The page of the MachineDeployments or that of the MachineSets, then its parameters, the same way (SPEC-0009, P5);
    // the details of the object of the demo, whose name is random, are opened by the step `replicasOf`.
    const { page, cluster, details } = entry.way;
    const sets = page === "machine-sets";

    await openExtensionPage(frame, sets ? MACHINE_SETS_PAGE : MACHINE_DEPLOYMENTS_PAGE);
    if (cluster !== undefined || details !== undefined) {
      await left(frame);
      await navigateCluster(
        frame,
        replicasAddress(sets ? MACHINE_SET_LIST : MACHINE_DEPLOYMENT_LIST, { cluster, details }),
      );
    }
  } else if (entry.way.page === "machine-pools") {
    // The page of the MachinePools, then its parameters, the same way (SPEC-0010, "The page and its sidebar entry"); the
    // details of the pool of the demo, whose name is random, are opened by the step `machinePoolOf`.
    const { cluster, details } = entry.way;

    await openExtensionPage(frame, MACHINE_POOLS_PAGE);
    if (cluster !== undefined || details !== undefined) {
      await left(frame);
      await navigateCluster(frame, machinePoolsAddress({ cluster, details }));
    }
  } else if (entry.way.page === "control-planes") {
    // The page of the control planes, then its parameters, the same way (SPEC-0011, P7); the details of the control
    // plane of the demo, whose name is random, are opened by the step `controlPlaneOf`.
    const { cluster, details } = entry.way;

    await openExtensionPage(frame, CONTROL_PLANES_PAGE);
    if (cluster !== undefined || details !== undefined) {
      await left(frame);
      await navigateCluster(frame, controlPlanesAddress({ cluster, details }));
    }
  } else if (entry.way.page === "cluster-classes") {
    // The page of the ClusterClasses, then its one parameter, the same way (SPEC-0012, P2).
    const { details } = entry.way;

    await openExtensionPage(frame, CLUSTER_CLASSES_PAGE);
    if (details !== undefined) {
      await left(frame);
      await navigateCluster(frame, clusterClassesAddress({ details }));
    }
  } else if (entry.way.page === "machine-health-checks" || entry.way.page === "machine-drain-rules") {
    // The page of the health checks or that of the drain rules, then its parameters, the same way: the Cluster of its
    // filter and the object whose details are open (SPEC-0013, P1, P3); the details of the check of the demo, whose
    // name is random, are opened by the step `healthCheckOf`.
    const { page, cluster, details } = entry.way;
    const rules = page === "machine-drain-rules";

    await openExtensionPage(frame, rules ? DRAIN_RULES_PAGE : HEALTH_CHECKS_PAGE);
    if (cluster !== undefined || details !== undefined) {
      await left(frame);
      await navigateCluster(
        frame,
        healthChecksAddress(rules ? DRAIN_RULE_LIST : HEALTH_CHECK_LIST, { cluster, details }),
      );
    }
  } else if (entry.way.page === "providers") {
    // The page of the providers, then its one parameter, the same way (SPEC-0016, P12).
    const { details } = entry.way;

    await openExtensionPage(frame, PROVIDERS_PAGE);
    if (details !== undefined) {
      await left(frame);
      await navigateCluster(frame, providersAddress({ details }));
    }
  } else if (entry.way.page === "cluster-resource-sets") {
    // The page of the ClusterResourceSets, then its parameters, the same way: the Cluster of its filter and the set whose
    // details are open (SPEC-0014, P3).
    const { cluster, details } = entry.way;

    await openExtensionPage(frame, CLUSTER_RESOURCE_SETS_PAGE);
    if (cluster !== undefined || details !== undefined) {
      await left(frame);
      await navigateCluster(frame, clusterResourceSetsAddress({ cluster, details }));
    }
  } else if (entry.way.page === "ip-addresses") {
    // The page of the IP addresses, then its parameters, the same way: the Cluster of its filter and the claim, or the
    // address, whose details are open (SPEC-0015, "Two pages").
    const { cluster, details } = entry.way;

    await openExtensionPage(frame, IP_ADDRESSES_PAGE);
    if (cluster !== undefined || details !== undefined) {
      await left(frame);
      await navigateCluster(frame, ipAddressesAddress({ cluster, details }));
    }
  } else if (entry.way.page === "runtime-extensions") {
    // The page of the runtime extensions, then its one parameter, the ExtensionConfig whose details are open.
    const { details } = entry.way;

    await openExtensionPage(frame, RUNTIME_EXTENSIONS_PAGE);
    if (details !== undefined) {
      await left(frame);
      await navigateCluster(frame, runtimeExtensionsAddress(details));
    }
  } else if (entry.way.page === "overview") {
    await openExtensionPage(frame, "overview");
    if (entry.way.show !== undefined) {
      await navigateCluster(frame, `${extensionPageAddress("overview")}?show=${encodeURIComponent(entry.way.show)}`);
    }
  } else if (entry.way.page === "clusters") {
    // The page of the Clusters, then its parameters, the Cluster whose details are open and the ClusterClass of its
    // filter (SPEC-0012, P4).
    const { details, class: clusterClass } = entry.way;
    const params = new URLSearchParams({
      ...(clusterClass === undefined ? {} : { class: clusterClass }),
      ...(details === undefined ? {} : { details }),
    });

    await openExtensionPage(frame, "clusters");
    if (params.size > 0) {
      await left(frame);
      await navigateCluster(frame, `${extensionPageAddress("clusters")}?${params}`);
    }
  } else {
    // The tree as it opens: a page of the tree that an entry before left mounted on the same Cluster keeps the words of
    // its search, which hide every node that they do not match, as the search of `freelens-capi-md` hid its
    // ClusterResourceSet from the entries after it (SPEC-0005, P15).
    await navigateTreeAnew(frame, treeAddressOf(entry.way.cluster, entry.way.details));
  }

  for (const step of entry.steps) {
    if ("expandAll" in step) await expandAll(treeOf(frame));
    else if ("search" in step) {
      const rows = rowsOf(frame, entry);

      await writeSearch(rootOf(frame, entry).locator('input[placeholder^="Search"]').first(), step.search);
      // The search of a list of the host filters a moment after its input changes: the walk waits for what a search
      // that matches nothing shows, no row (SPEC-0004, "Notes and deviations").
      await until(`the search "${step.search}" to leave no row`, async () => (await rows.count()) === 0);
    } else if ("searchMatching" in step) {
      const root = rootOf(frame, entry);

      await writeSearch(root.locator('input[placeholder^="Search"]').first(), step.searchMatching);
      // The tree says how many nodes match a moment after its search changes, and keeps their rows.
      await until(`the search "${step.searchMatching}" to match some nodes`, async () =>
        /^[1-9]\d* nodes? match(es)?$/.test(((await root.getByTestId("capi-tree-matches").textContent()) ?? "").trim()),
      );
    } else if ("refresh" in step) {
      const tree = treeOf(frame);

      const refresh = rootOf(frame, entry).getByTestId("capi-tree-refresh");

      await refresh.click();
      // The refresh reads the tree again and keeps every row drawn (SPEC-0005): the rows kept from before meet a wait
      // for rows at once, so the walk waits for the refresh to end, its control enabled again, and for its rows.
      await until(
        "the refresh of the tree to end, with its rows drawn",
        async () =>
          (await refresh.getAttribute("data-disabled")) === null &&
          (await tree.locator('[role="row"][id]').count()) > 0,
      );
    } else if ("nodeOf" in step || "nodeNotFound" in step) {
      const tree = treeOf(frame);
      let row: Awaited<ReturnType<typeof allRows>>[number] | undefined;

      // The tree draws the node of an object once it has read its kind, and it reads the kinds that other Clusters
      // share, the ClusterClass and the ClusterResourceSets, apart from the objects of the Cluster: the step looks
      // again, every node expanded, until a node of its kind is drawn, within the time of a view. What hid those two
      // from it on the demo was the search of the entry before, on a page that stayed mounted (`navigateTreeAnew`).
      // What the last look saw, for the failure: `until` takes a throw of its check for a no and reads its deadline
      // only between two looks, so that one expansion that waits in vain would otherwise hide its own error.
      let seen = "no look ended";

      await until(`a node for the step ${JSON.stringify(step)}`, async () => {
        try {
          await expandAll(tree);

          const rows = await allRows(tree);

          // On the demo cluster the node of the kind by its role, the object of the control plane, read from the ids and
          // the levels of the rows: the same object in every run (`nodeByRole`).
          const named = "nodeOf" in step && step.byRole === true ? nodeByRole(rows, step.nodeOf) : undefined;

          row = rows.find((each) =>
            named !== undefined
              ? each.id === named
              : "nodeOf" in step
                ? nodeKindOf(each.id) === step.nodeOf
                : each.activityWords === "Not found",
          );
          seen = `the last look read ${rows.length} rows, of the kinds ${[...new Set(rows.map((each) => nodeKindOf(each.id)))].filter((kind) => kind !== "").join(", ") || "none"}, the last ${rows.at(-1)?.id ?? "none"}`;
        } catch (error) {
          seen = `the last look failed: ${error instanceof Error ? error.message : String(error)}`;
          throw error;
        }
        return row !== undefined;
      }).catch((error: unknown) => {
        throw new Error(
          `${entry.place} ${entry.state}: no node for the step ${JSON.stringify(step)}: ${error instanceof Error ? error.message : String(error)}; ${seen}`,
        );
      });
      if (row === undefined)
        throw new Error(`${entry.place} ${entry.state}: no node for the step ${JSON.stringify(step)}`);
      await left(frame);
      await navigateCluster(frame, treeAddressOf("cluster" in entry.way ? entry.way.cluster : undefined, row.id));
    } else if ("machineOf" in step) {
      // On the demo cluster, the Machine of a Cluster by its role, read from the rows of the page of the Machines in the
      // namespaces of the entry, the first of that Cluster and that role in the default order of the page (SPEC-0008,
      // P3), so that a run picks the control plane Machine of a Cluster, and a worker of it, whatever their names.
      const { cluster, role } = step.machineOf;
      const [namespace, name] = cluster.split("/");
      const rows = await machineRows(await openMachinesPage(frame));
      const row = rows.find((each) => each.namespace === namespace && each.cluster === name && each.role === role);

      if (row === undefined) {
        throw new Error(
          `${entryName(entry)}: no Machine of ${cluster} with the role ${role} among the ${rows.length} rows of the page of the Machines: ${rows.map((each) => `${each.namespace}/${each.name} of ${each.cluster}, ${each.role}`).join("; ") || "none"}`,
        );
      }

      const address = `${row.namespace}/${row.name}`;

      if ("hostList" in entry.way) await openHostDetails(frame, entry.way.hostList, address);
      else {
        await left(frame);
        await navigateCluster(frame, machinesAddress({ details: address }));
      }
    } else if ("replicasOf" in step) {
      // On the demo cluster, the MachineDeployment or the MachineSet of a Cluster, read from the rows of the page of
      // its kind in the namespaces of the entry, the first of that Cluster in the default order of the page (SPEC-0009,
      // "The lists").
      const { kind, cluster } = step.replicasOf;
      const [namespace, name] = cluster.split("/");
      const sets = kind === "MachineSet";
      const rows = sets
        ? await machineSetRows(await openMachineSetsPage(frame))
        : await machineDeploymentRows(await openMachineDeploymentsPage(frame));
      const row = rows.find((each) => each.namespace === namespace && each.cluster === name);

      if (row === undefined) {
        throw new Error(
          `${entryName(entry)}: no ${kind} of ${cluster} among the ${rows.length} rows of the page of the ${kind}s: ${rows.map((each) => `${each.namespace}/${each.name} of ${each.cluster}`).join("; ") || "none"}`,
        );
      }
      await left(frame);
      await navigateCluster(
        frame,
        replicasAddress(sets ? MACHINE_SET_LIST : MACHINE_DEPLOYMENT_LIST, {
          details: `${row.namespace}/${row.name}`,
        }),
      );
    } else if ("machinePoolOf" in step) {
      // On the demo cluster, the MachinePool of a Cluster, read from the rows of the page of the MachinePools in the
      // namespaces of the entry, the first of that Cluster in the default order of the page (SPEC-0010, P13).
      const { cluster } = step.machinePoolOf;
      const [namespace, name] = cluster.split("/");
      const rows = await machinePoolRows(await openMachinePoolsPage(frame));
      const row = rows.find((each) => each.namespace === namespace && each.cluster === name);

      if (row === undefined) {
        throw new Error(
          `${entryName(entry)}: no MachinePool of ${cluster} among the ${rows.length} rows of the page of the MachinePools: ${rows.map((each) => `${each.namespace}/${each.name} of ${each.cluster}`).join("; ") || "none"}`,
        );
      }
      await left(frame);
      await navigateCluster(frame, machinePoolsAddress({ details: `${row.namespace}/${row.name}` }));
    } else if ("controlPlaneOf" in step) {
      // On the demo cluster, the control plane of a Cluster, read from the rows of the page of the control planes in the
      // namespaces of the entry (SPEC-0011, P9).
      const { cluster } = step.controlPlaneOf;
      const [namespace, name] = cluster.split("/");
      const rows = await controlPlaneRows(await openControlPlanesPage(frame));
      const row = rows.find((each) => each.namespace === namespace && each.cluster === name);

      if (row === undefined) {
        throw new Error(
          `${entryName(entry)}: no control plane of ${cluster} among the ${rows.length} rows of the page of the control planes: ${rows.map((each) => `${each.namespace}/${each.name} of ${each.cluster}`).join("; ") || "none"}`,
        );
      }
      await left(frame);
      await navigateCluster(frame, controlPlanesAddress({ details: controlPlaneAddressOf(row) }));
    } else if ("healthCheckOf" in step) {
      // On the demo cluster, the check of the workers of a Cluster, read from the rows of the page of the health checks
      // in the namespaces of the entry: the one with the name of the MachineDeployment of that Cluster, read from its
      // own page first, since the check of the control plane names the same Cluster (SPEC-0013, P2; SPEC-0009, "The
      // lists").
      const { cluster } = step.healthCheckOf;
      const [namespace, name] = cluster.split("/");
      const deployments = (await machineDeploymentRows(await openMachineDeploymentsPage(frame))).filter(
        (each) => each.namespace === namespace && each.cluster === name,
      );
      const rows = await healthCheckRows(await openHealthChecksPage(frame));
      const row = rows.find(
        (each) =>
          each.namespace === namespace &&
          each.cluster === name &&
          deployments.some((deployment) => deployment.name === each.name),
      );

      if (row === undefined) {
        throw new Error(
          `${entryName(entry)}: no MachineHealthCheck of the workers of ${cluster}, whose MachineDeployments are ${deployments.map((each) => each.name).join(", ") || "none"}, among the ${rows.length} rows of the page of the health checks: ${rows.map((each) => `${each.namespace}/${each.name} of ${each.cluster}`).join("; ") || "none"}`,
        );
      }
      await left(frame);
      await navigateCluster(frame, healthChecksAddress(HEALTH_CHECK_LIST, { details: `${row.namespace}/${row.name}` }));
    } else if ("expandParent" in step) {
      await showEntry(frame, (entry.view as { readonly id?: string }).id ?? "");
    } else if ("scale" in step || "upgrade" in step) {
      const button =
        "scale" in step
          ? frame.getByTestId(MACHINE_DEPLOYMENT_DRAWER).getByTestId(SCALE_BUTTON)
          : frame.getByTestId(CLUSTER_DRAWER).getByTestId(UPGRADE_BUTTON);

      await button.waitFor({ state: "visible", timeout: 60 * 1000 });
      await slid(frame);
      // Counted first: a press whose confirmation does not show may have asked its question all the same.
      confirmations += 1;
      await button.click();
    } else if ("deletion" in step) {
      const bin = frame.getByTestId("capi-cluster-details").getByTestId(DELETE_CLUSTER);

      await bin.waitFor({ state: "visible", timeout: 60 * 1000 });
      await slid(frame);
      // Counted first, as that of the scaling.
      confirmations += 1;
      await bin.click();
    } else if ("create" in step) {
      const button = frame.getByTestId(CLUSTERS_PAGE_ID).locator(ROUND_BUTTON);

      await button.waitFor({ state: "visible", timeout: 60 * 1000 });
      // Counted first: a press whose confirmation does not show may have asked its question all the same.
      confirmations += 1;
      await button.click();
    } else if ("marks" in step) {
      // The menu asks the cluster nothing, so it is no confirmation to count. It shows once its reads end, or a photograph
      // could hold an item that is off for what is still loading.
      const root = rootOf(frame, entry);

      await root.getByTestId(MACHINE_MARKS_BUTTON).waitFor({ state: "visible", timeout: 60 * 1000 });
      await slid(frame);
      await root.getByTestId(MACHINE_MARKS_BUTTON).click();
      await root.getByTestId(MARK_ITEMS.remediate).waitFor({ state: "visible", timeout: 60 * 1000 });
      await until(
        "the reads of the menu to end",
        async () => !((await root.getByTestId(MARK_ITEMS.remediate).textContent()) ?? "").includes("Still loading"),
      );
    } else if ("click" in step) {
      await rootOf(frame, entry)
        .getByRole(step.click.role as "button", { name: step.click.name, exact: true })
        .click();
    } else {
      await frame.page().keyboard.press(step.key);
    }
  }

  return entryDrawn(frame, entry);
}

// Whether a view draws its rows, or its sections, with a spinner in the place of what it still reads.
export function readsAfterItsRows(entry: Entry): boolean {
  if ("hostList" in entry.way) return /\.(ipam|runtime)\.cluster\.x-k8s\.io$/.test(entry.way.hostList);
  return [
    "providers",
    "provider-details",
    "ip-addresses",
    "ip-address-details",
    "runtime-extensions",
    "extension-config-details",
  ].includes(entry.place);
}

// The subtree of an entry once it shows what its checks read and its photograph takes: the parts of the entry, and the
// empty state of its list where a rule judges it, or a row where a rule reads the cells. A list draws its head before it
// is loaded and its rows or its empty state only after, so that the wait for the columns let the walk read the list too
// early: a run failed for it once on the page of the Clusters with no Cluster, "empty-state: nothing read", and another
// on the overview of the demo cluster, "empty-cells: nothing read".
export async function entryDrawn(frame: Frame, entry: Entry, timeout?: number): Promise<Locator> {
  const root = rootOf(frame, entry);
  let missing: string[] = [];

  try {
    await root.waitFor({ state: "visible", timeout: 60 * 1000 });
    // The parts of the entry, each at least once, before any check reads the page: every wait is for the expected
    // content, never for a time.
    await until(
      `the parts of ${entry.place} ${entry.state}`,
      async () => {
        missing = missingParts(
          await readParts(root, entry.parts),
          entry.rules.includes("empty-state") ? await emptyStateOf(frame, entry).count() : undefined,
          entry.rules.includes("empty-cells") ? await rowsOf(frame, entry).count() : undefined,
        );
        return missing.length === 0;
      },
      timeout,
    );
    // The events of the object read, where its details have their section, and those of the tree, which its column
    // Events reads last, also behind the details of a node: so that no check, no link that the walk follows and no
    // screenshot meets the spinner that each shows until then (SPEC-0017, P6, P12).
    await until(
      `the events of ${entry.place} ${entry.state} to be read`,
      async () =>
        (await root.getByTestId("capi-events-loading").count()) === 0 &&
        (await frame.getByTestId("capi-tree-events-loading").count()) === 0,
      timeout,
    );
    // The page of the providers draws its rows before the Clusters and the Machines are read, with the spinner in the cells
    // that count them, and so does the section Clusters of the details (SPEC-0016, "The states that are not the happy
    // one"): an empty cell for the checks and a spinner in the screenshots. So do the pages of the IP addresses and of
    // the runtime extensions, their details and their panels, for what they join: the pools, the addresses, the Machines
    // and the classes of the upgrade plan (SPEC-0015, P2, P4, P11).
    if (readsAfterItsRows(entry)) {
      await until(
        `the reads of ${entry.place} ${entry.state} to end`,
        async () => (await root.locator(".Spinner").count()) === 0,
        timeout,
      );
    }
    // The lists of the other pages, and the tree, draw a row before what it joins is read, such as the Machines that a
    // health rests on, with the spinner alone in the cells that wait for it: a cell with no text for the rule of the
    // empty cells, which reads each once, and no mark for the rules of the colors and of the contrast. Only the rows
    // are looked at: a count above the list of the overview may take longer, and no such rule reads it.
    if (entry.rules.includes("empty-cells")) {
      await until(
        `the cells of the rows of ${entry.place} ${entry.state} to be read`,
        async () => (await rowsOf(frame, entry).locator(".Spinner").count()) === 0,
        timeout,
      );
    }
    // The page of the drain rules draws its rows before the Machines and the Clusters are read, with no spinner: the cell
    // that counts the Machines says the word alone (SPEC-0013, P9). A page with no rule has no such cell.
    if (entry.place === "machine-drain-rules") {
      await until(
        `the rules of ${entry.place} ${entry.state} to count their Machines`,
        async () => (await drainRulesNotCounted(root)).left === 0,
        timeout,
      );
    }
  } catch (error) {
    // The parts that the entry did not find, and the error views in the place of the page or of a part of it, so that a
    // run names them.
    throw new Error(
      [
        (error instanceof Error ? error.message : String(error)).trim(),
        ...(missing.length > 0 ? [`missing ${missing.join(", ")}`] : []),
        ...(await errorViews(frame).catch(() => [])),
      ].join(", "),
    );
  }
  await slid(frame);
  return root;
}

// Leaves an entry. The host keeps the words of the search of a list for the frame, by the namespaces of the filter and
// the placeholder of the input, and gives them back to the next list that mounts with the same ones, in its input and in
// the address (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:95-110;
// persistent-search-store.injectable.ts:12-38): the words of the entry of the page of the Clusters that matches nothing
// came back in the list of the overview, which opened filtered to no row. An entry that searches clears its search as
// it leaves, with Escape in the input, which the host clears at once, in the address and in what it keeps
// (search-input.tsx:64-80; the three files at v2.2.0). An entry of a confirmation closes it with Escape, without
// confirming, which leaves the view under it as it was (SPEC-0018, "The confirmation"); nothing was typed in it, so one
// Escape is enough (SPEC-0024, "Keyboard"). One of an open menu closes it with Escape too, which leaves the details under
// it open (SPEC-0021, P1).
export async function leaveEntry(target: WalkTarget, entry: Entry): Promise<void> {
  if (entry.place === "action") return leaveAction(target.frame, entry);
  if (entry.steps.some((step) => "marks" in step)) return leaveMarks(target.frame, entry);
  if (!entry.steps.some((step) => "search" in step)) return;

  const { frame } = target;
  const input = rootOf(frame, entry).locator('input[placeholder^="Search"]').first();
  const searched = () => frame.evaluate(() => new URLSearchParams(window.location.search).get("search") ?? "");

  await input.press("Escape");
  await until(
    "the search of the list to be empty",
    async () => (await input.inputValue()) === "" && (await searched()) === "",
  );
}

async function leaveMarks(frame: Frame, entry: Entry): Promise<void> {
  const root = rootOf(frame, entry);
  const item = root.getByTestId(MARK_ITEMS.remediate);

  if ((await item.count()) === 0) throw new Error("no menu is open");
  await root.getByTestId(MACHINE_MARKS_BUTTON).press("Escape");
  await until("the menu to close", async () => (await item.count()) === 0);
  // A drawer that closes has the class `leave` until the end of its slide (`left`).
  if ((await root.count()) !== 1 || (await frame.locator(".Drawer.leave").count()) > 0) {
    throw new Error("Escape closed the details under the menu too");
  }
}

// The page of the Clusters, over which the form that creates one opens.
const CLUSTERS_PAGE_ID = "capi-clusters-page";

async function leaveAction(frame: Frame, entry: Entry): Promise<void> {
  const root = rootOf(frame, entry);
  // What stands under the confirmation: the details of the page that the entry opens, or the page alone for the form that
  // creates a Cluster, which it opens with no details.
  const page = "page" in entry.way ? entry.way.page : undefined;
  const hasDetails = "details" in entry.way && entry.way.details !== undefined;
  const under =
    page === undefined
      ? undefined
      : hasDetails
        ? LIST_DRAWERS[page]
        : page === "clusters"
          ? CLUSTERS_PAGE_ID
          : undefined;

  if (under === undefined) throw new Error("no view opens the confirmation");
  if ((await root.count()) === 0) throw new Error("no confirmation is open");
  await root.press("Escape");
  await until("the confirmation to close", async () => (await root.count()) === 0);
  if ((await frame.getByTestId(under).count()) !== 1) {
    throw new Error("Escape closed the view under the confirmation too");
  }
}

// Waits until the frame holds no drawer, before the address that opens the details of an entry, once the address before
// it has closed those that were open. The host keeps no closed drawer: `Animate` sets the class `leave` on a drawer
// that closes, and renders nothing at the end of its slide, 100 ms (freelens:animate.tsx:70-89;
// freelens:default-leave-duration.injectable.ts:11). A drawer opened again within that slide cancels its end and
// keeps `leave`, which `Animate` clears only there, and `.leave` comes after `.enter` in its rules
// (freelens:animate.tsx:60-85; freelens:animate.scss:25-39): the drawer stays open out of the window, to its right,
// and the wait for the slide waits in vain. The two addresses are a few milliseconds apart: the entry opened again to
// follow its references, the same details at the same address, met it in CI, and another entry once.
async function left(frame: Frame): Promise<void> {
  await until("every drawer to leave", () => frame.evaluate(() => document.querySelector(".Drawer") === null));
}

// Waits until every drawer of the frame has ended its slide, its right edge at that of the window, as the session of
// the tree waits for one (`cluster-tree.tests.ts`): a drawer of the host enters from `translateX(100%)`
// (freelens:animate.scss:25-33), and a width of the document measured while it slides holds the part of it that is still
// out of the window. A drawer that leaves is gone at the end of its own slide (`left`), so every drawer that the
// frame holds is open or sliding.
async function slid(frame: Frame): Promise<void> {
  await until("every drawer to end its slide", () =>
    frame.evaluate(() =>
      [...document.querySelectorAll(".Drawer")].every(
        (drawer) => Math.abs(drawer.getBoundingClientRect().right - document.documentElement.clientWidth) <= 0.5,
      ),
    ),
  );
  await frame.evaluate(
    () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
}

function escaped(text: string): string {
  return text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

// How many times each part of an entry is there, or the titles of the columns of its list (P9): of the list of the host
// where the page holds one, as the overview does beside the tables of its parts, else of every head of the page.
export async function readParts(root: Locator, parts: readonly Part[]): Promise<FoundPart[]> {
  const found: FoundPart[] = [];

  for (const part of parts) {
    if ("columns" in part) {
      const list = (await root.locator(".ItemListLayout").count()) > 0 ? ".ItemListLayout " : "";
      const titles = await root.locator(`${list}.TableHead .TableCell`).evaluateAll((heads) =>
        heads
          .map((head) => {
            const copy = head.cloneNode(true) as Element;

            for (const icon of copy.querySelectorAll(".Icon, .resize-handle")) icon.parentNode?.removeChild(icon);
            return (copy.textContent ?? "").trim();
          })
          .filter((title) => title !== ""),
      );

      found.push({ label: "the columns", titles, expected: part.columns });
    } else if ("testId" in part) {
      found.push({ label: `the element ${part.testId}`, count: await root.getByTestId(part.testId).count() });
    } else if ("text" in part) {
      found.push({
        label: `the text "${part.text}"`,
        count: await root.getByText(new RegExp(`^${escaped(part.text)}`)).count(),
      });
    } else {
      found.push({
        label: `the ${part.role} "${part.name}"`,
        count: await root.getByRole(part.role as "button", { name: part.name, exact: true }).count(),
      });
    }
  }
  return found;
}

// The checks of an entry, once it is open and its parts are there (P9 to P11): what each reader read, and the problems
// of each rule that the catalog gives it, with "nothing read" for a reader that read none. The references are
// followed by `followReferences`, apart, since each opens another page. Every problem names the entry.
export async function checkEntry(
  target: WalkTarget,
  entry: Entry,
  root: Locator,
  options: {
    readonly since: number;
    readonly responses: (since: number) => Response[];
    readonly width: number;
    // How many errors the session had collected before the entry opened; those after it are the entry's.
    readonly errorsBefore: number;
  },
): Promise<{
  problems: string[];
  measured: string[];
  read: Record<string, number>;
  byRule: Record<string, string[]>;
}> {
  const where = entryName(entry);
  const problems: string[] = [];
  const measured: string[] = [];
  const read: Record<string, number> = {};
  // The problems of each check of P9 and of each rule, which the records of the walk under the command keep apart (P13).
  const byRule: Record<string, string[]> = {};
  const push = (rule: string, found: readonly string[]) => {
    problems.push(...found);
    byRule[rule] = [...(byRule[rule] ?? []), ...found];
  };
  const has = (rule: Rule) => entry.rules.includes(rule);
  const count = (rule: string, number: number) => {
    read[rule] = number;
    push(rule, nothingRead(where, rule, number));
  };
  const partsRead = await readParts(root, entry.parts);

  read.parts = partsRead.length;
  push("parts", partProblems(where, partsRead));
  read.requests = options.responses(options.since).length;
  push("requests", failedRequestProblems(where, options.responses(options.since), entry.expects));
  read.errors = 1;
  push("errors", [
    ...(await target.session.errors()).slice(options.errorsBefore).map((error) => `${where}: an error: ${error}`),
    ...(await errorViews(target.frame)).map((view) => `${where}: ${view}`),
  ]);

  if (has("nested-links")) {
    const controls = await readControlsOnceDrawn(root);

    count("nested-links", controls.length);
    push("nested-links", nestedLinkProblems(where, controls));
  }

  // The list of the page of the Clusters, of the tree, of the overview, of the page of the Machines, of that of the
  // MachineDeployments, of that of the MachineSets, of that of the MachinePools, of that of the control planes, of that
  // of the ClusterClasses, of that of the health checks, of that of the drain rules, of that of the ClusterResourceSets,
  // of that of the IP addresses, of that of the runtime extensions, or of that of the providers, whose parts above it its
  // readers leave out, as the notice of the IP addresses; each but the tree and the last, a plain table of the host in an
  // element of the page, is a list of the host.
  const ofHost =
    entry.place === "clusters" ||
    entry.place === "overview" ||
    entry.place === "machines" ||
    entry.place === "machine-deployments" ||
    entry.place === "machine-sets" ||
    entry.place === "machine-pools" ||
    entry.place === "control-planes" ||
    entry.place === "cluster-classes" ||
    entry.place === "machine-health-checks" ||
    entry.place === "machine-drain-rules" ||
    entry.place === "cluster-resource-sets" ||
    entry.place === "ip-addresses" ||
    entry.place === "runtime-extensions";
  const ofProviders = entry.place === "providers";
  const isList = ofHost || ofProviders || entry.place === "cluster-tree";
  const list = ofHost
    ? root.locator(".ItemListLayout").first()
    : ofProviders
      ? root.getByTestId(PROVIDERS_LIST)
      : treeOf(target.frame);
  // The boxes of the rule of overlap: the cells of each row of a list, or the label and the value of each row of the
  // details, and the parts of each header (P10).
  const groups: (readonly Box[])[] = [];
  // The marks of the entry: of every row of a list, window by window as the reader of every row scrolls it, and of
  // the subtree else, each once by its key.
  const marks = new Map<string, ReadMark>();
  const readsMarks = has("colors") || has("contrast");

  // A page of the tree in a state that is not the happy one draws no tree, and its header alone is read.
  if (
    isList &&
    (has("empty-cells") || has("raw-digits") || has("tooltips") || has("overlap")) &&
    (await list.count()) > 0
  ) {
    // The cells of one line and the cells of marks, each once by its row and its content, read window by window.
    const lines = new Map<string, MeasuredCell>();
    const parts = new Map<string, MeasuredMarksCell>();
    const {
      read: rows,
      windows,
      last,
    } = await readEveryRow(list, async () => {
      if (has("one-line")) {
        const layout = await readLayout(list);

        for (const cell of layout.cells) lines.set(cell.testId, cell);
        for (const cell of layout.marks) parts.set(`${cell.row} ${cell.testId}`, cell);
      }
      if (readsMarks) for (const mark of await readMarks(root)) marks.set(mark.key, mark);
    });
    const columns: readonly string[] =
      entry.place === "clusters"
        ? CLUSTERS_COLUMN_IDS
        : entry.place === "overview"
          ? OVERVIEW_COLUMN_IDS
          : entry.place === "machines"
            ? MACHINES_COLUMN_IDS
            : entry.place === "machine-deployments"
              ? MACHINE_DEPLOYMENTS_COLUMN_IDS
              : entry.place === "machine-sets"
                ? MACHINE_SETS_COLUMN_IDS
                : entry.place === "machine-pools"
                  ? MACHINE_POOLS_COLUMN_IDS
                  : entry.place === "control-planes"
                    ? CONTROL_PLANES_COLUMN_IDS
                    : entry.place === "cluster-classes"
                      ? CLUSTER_CLASSES_COLUMN_IDS
                      : entry.place === "machine-health-checks"
                        ? MACHINE_HEALTH_CHECKS_COLUMN_IDS
                        : entry.place === "machine-drain-rules"
                          ? MACHINE_DRAIN_RULES_COLUMN_IDS
                          : entry.place === "cluster-resource-sets"
                            ? CLUSTER_RESOURCE_SETS_COLUMN_IDS
                            : entry.place === "ip-addresses"
                              ? IP_ADDRESSES_COLUMN_IDS
                              : entry.place === "runtime-extensions"
                                ? RUNTIME_EXTENSIONS_COLUMN_IDS
                                : ofProviders
                                  ? PROVIDERS_COLUMNS
                                  : TREE_COLUMNS;

    if (has("empty-cells")) {
      count("empty-cells", judgedCells(rows.cells, columns).length);
      push("empty-cells", emptyCellProblems(where, rows.cells, columns));
      // Every row read, against the count of the header of the list, on the pages of the Clusters, of the Machines, of
      // the MachineDeployments, of the MachineSets, of the MachinePools, of the control planes, of the ClusterClasses, of
      // the health checks, of the drain rules, of the ClusterResourceSets, of the IP addresses and of the runtime
      // extensions, whose header counts the rows that the list shows (SPEC-0004, P25; SPEC-0008, P2; SPEC-0009, "The
      // lists"; SPEC-0010, SPEC-0011 and SPEC-0012, "The list"; SPEC-0013, P2, P9; SPEC-0014, P2; SPEC-0015, P2, P10); and
      // on that of the providers, whose header is its own (SPEC-0016, P12).
      if (ofHost && entry.place !== "overview")
        push("empty-cells", rowCountProblems(where, rows.rows.length, await readHeader(target.frame)));
      else if (ofProviders) push("empty-cells", rowCountProblems(where, rows.rows.length, await providersCount(root)));
      else if (entry.place === "cluster-tree") push("empty-cells", treeWindowProblems(where, windows, last));
    }
    if (has("raw-digits")) {
      count("raw-digits", rows.texts.length);
      push("raw-digits", rawDigitProblems(where, rows.texts));
    }
    if (has("one-line")) {
      count("one-line", lines.size);
      push("one-line", [
        ...lineProblems(where, [...lines.values()]),
        ...partsProblems([...parts.values()]).map((problem) => `${where}: ${problem}`),
      ]);
    }
    // The tooltip of each cell that is cut, at the small size of P12, in the long suite as under the command: the
    // window is made that wide for the entry, once, and given back after, the resize of a column being the one check
    // that the suite leaves out (P10). Each cell is judged as its window of rows is drawn, and a cell that is cut is
    // hovered on the element that cuts it, as the sessions read a tooltip (`tooltipLines`); a cell with none is a cell
    // with an empty tooltip. The rule counts the cells that it judged, and writes under "Measured" how many were cut.
    if (has("tooltips")) {
      const window = target.session.window;
      const size = window.viewportSize() ?? { width: options.width, height: 900 };
      const judged = new Map<string, CutCell>();

      if (size.width > SMALL_WIDTH) await window.setViewportSize({ width: SMALL_WIDTH, height: size.height });
      try {
        await rendered(list);
        await readEveryRow(list, async () => {
          for (const cell of (await readListRows(list)).cut) {
            if (judged.has(cell.where)) continue;
            if (!cell.cut) {
              judged.set(cell.where, cell);
              continue;
            }

            const attribute = ROW_ATTRIBUTES[entry.place];
            const rowOf =
              attribute === undefined
                ? list.locator(`.TableRow[id="${cell.row}"]`)
                : list.locator(".TableRow").filter({ has: target.frame.locator(`[${attribute}="${cell.row}"]`) });
            const of = rowOf.first().locator(":scope > .TableCell").nth(cell.place);
            // A tooltip shows a moment after the hover: a cell whose tooltip has not shown within the bound is a cell
            // with none, so that a page with many does not take a view timeout for each.
            const { text, misses } = await tooltipOf(() =>
              tooltipLines(
                target.frame,
                window,
                cell.target === undefined ? of : of.locator(`[data-testid="${cell.target}"]`).first(),
              ),
            );

            judged.set(cell.where, { ...cell, tooltip: text });
            if (misses.length > 0) {
              measured.push(
                `${where}: ${cell.where} showed ${text === "" ? "no tooltip" : "its tooltip at a later hover"}: ${misses.join("; ")}`,
              );
            }
          }
        });
        await window.mouse.move(5, 5);
      } finally {
        if (size.width > SMALL_WIDTH) await window.setViewportSize(size);
        await rendered(list);
      }

      const cells = [...judged.values()];

      count("tooltips", cells.length);
      push("tooltips", tooltipProblems(where, cells));
      measured.push(
        `${where}: at ${SMALL_WIDTH} px ${cells.filter((cell) => cell.cut).length} of ${cells.length} cells are cut, each read for its tooltip`,
      );
    }
    groups.push(...rows.boxes);
  } else if (!isList && (has("empty-rows") || has("raw-digits") || has("overlap"))) {
    const details = await readDetailsRows(root);

    if (has("empty-rows")) {
      count("empty-rows", details.rows.length);
      push("empty-rows", emptyRowProblems(where, details.rows));
    }
    if (has("raw-digits")) {
      count("raw-digits", details.texts.length);
      push("raw-digits", rawDigitProblems(where, details.texts));
    }
    groups.push(...details.boxes);
  }
  if (has("overlap")) {
    groups.push(...(await readHeaderParts(root)));
    count("overlap", groups.length);
    push("overlap", overlapProblems(where, groups));

    // The list of the tree, where the page draws one: a state that is not the happy one draws none.
    const treeList = listOf(treeOf(target.frame));
    const widths = await readWidths(
      target.frame,
      entry.place === "cluster-tree" && (await treeList.count()) > 0 ? treeList : undefined,
    );
    const overflow = overflowProblems(where, options.width, widths);

    push("overlap", overflow.problems);
    measured.push(...overflow.measured);
  }
  if (has("empty-state")) {
    const texts = await emptyStateOf(target.frame, entry).evaluateAll((elements) =>
      elements.map((element) => (element.textContent ?? "").trim()),
    );

    count("empty-state", texts.length);
    // The words of the host, in either of its two forms (`emptyStateProblems`): on the page of the Machines, on that of
    // the MachineDeployments, on that of the MachineSets and on that of the MachinePools for a search that matches
    // nothing, where the page leaves the words to the host (SPEC-0008, "Notes and deviations", the words of the Empty
    // state).
    if (ofHost) push("empty-state", emptyStateProblems(where, texts));
    // The words of the page of the providers name what was searched (SPEC-0016, P6).
    if (ofProviders) {
      const words = PROVIDERS_PAGE_WORDS.noMatch(
        entry.steps.flatMap((step) => ("search" in step ? [step.search] : [])).join(""),
      );

      push(
        "empty-state",
        texts
          .filter((text) => !text.startsWith(words))
          .map((text) => `${where}: the empty state of the page says "${text}", not "${words}"`),
      );
    }
    // The tree says that no node matches, with the count of its search (SPEC-0005, P15), and holds no row.
    if (entry.place === "cluster-tree") {
      const rows = await treeOf(target.frame).locator('[role="row"][id]').count();

      if (rows > 0) push("empty-state", [`${where}: a search that matches nothing leaves ${rows} rows`]);
    }
  }
  if (readsMarks) {
    // A list that is not drawn, or an entry with no list: the marks of its subtree, once.
    // Two rows of the details may share a label, so these are kept by their order.
    if (marks.size === 0) for (const [index, mark] of (await readMarks(root)).entries()) marks.set(String(index), mark);

    const found = [...marks.values()];

    if (has("colors")) {
      count("colors", found.length);
      push(
        "colors",
        colorProblems(
          where,
          found.map((mark) => mark.colors),
        ),
      );
      measured.push(
        ...inheritedColors(
          where,
          found.map((mark) => mark.colors),
        ),
      );
    }
    if (has("contrast")) {
      const contrast = contrastProblems(
        where,
        target.theme,
        found.map((mark) => mark.contrast),
      );

      count("contrast", found.length);
      push("contrast", contrast.problems);
      measured.push(...contrast.measured);
    }
  }
  return { problems, measured, read, byRule };
}

// Follows the references of the details of an entry, every one but those of the older events (`followedReferences`),
// each from the entry opened again, and judges what it opened (P10): the object that it named, and no state of an
// object that is not found.
export async function followReferences(
  target: WalkTarget,
  entry: Entry,
  responses: (since: number) => Response[],
): Promise<{ problems: string[]; followed: number }> {
  const where = entryName(entry);
  const problems: string[] = [];
  const references = followedReferences(await readReferences(await openEntry(target, entry)));
  let followed = 0;

  for (const [index, read] of references.entries()) {
    const root = index === 0 ? rootOf(target.frame, entry) : await openEntry(target, entry);
    // The link of the newest event, its text and its address, read again just before the click, since on a live cluster
    // an event comes, and one goes, between two reads (SPEC-0017, P5); where none is left there is nothing to follow.
    const reference = isOfEvents(read) ? (await readReferences(root)).find(isOfEvents) : read;

    if (reference === undefined) continue;

    const since = Date.now();
    // A second reference with the same text, or the same target, is followed through its own control, by its place
    // among those that share it.
    const same = references
      .slice(0, index)
      .filter((each) =>
        each.tag === "a"
          ? reference.tag === "a" && each.text === reference.text
          : reference.tag === "button" && each.opens === reference.opens,
      ).length;
    // The link of an event by its address, since many events share a reason, and a newer one that comes before the
    // click takes the first row.
    const control =
      reference.tag === "a"
        ? reference.ofEvents
          ? root.locator(EVENTS_SECTION).locator(`a[href="${reference.href}"]`)
          : root
              .locator("a[href]")
              .filter({ hasText: new RegExp(`^\\s*${escaped(reference.text)}\\s*$`) })
              .nth(same)
        : root.locator(`button[data-capi-opens="${reference.opens}"]`).nth(same);
    // The title of the details of the extension that the reference is followed from, under which a link of the host
    // opens its details; none for the panel, which is inside the details of the host.
    const under = entry.place === "host-details" ? undefined : (await readOpened(target.frame, 0)).title || undefined;

    const address = await target.frame.evaluate(() => window.location.href);

    await control.click();
    followed++;
    // What a reference opens, each by what shows it: the details of the host, for a link, with their title or the words
    // of a load that failed; the details of a Cluster by their title; a node by the row that the tree makes active; the
    // tree by its rows; the details of a Machine by their title (SPEC-0008, "Changes to the approved specs"), those of
    // a MachinePool (SPEC-0010, P14), those of a MachineDeployment and of a MachineSet (SPEC-0009, P9, P11), those of a
    // ClusterClass (SPEC-0012, P9), those of an IPAddressClaim or of an IPAddress, which the parts of the value tell
    // apart, and those of an ExtensionConfig (SPEC-0015, P13), and those of a control plane, whose kind the value names,
    // as that of any provider (SPEC-0011, P7, P11), with what they read as they open for a KubeadmControlPlaneTemplate,
    // whose title comes before it (SPEC-0011, P15); and, by the address, the page of the Clusters, that of the Machines, of the
    // MachineDeployments, of the MachineSets, of the MachinePools, of the ClusterResourceSets or of the IP addresses
    // with its filter by a Cluster (SPEC-0008, P2; SPEC-0009, P10; SPEC-0010, "The page and its sidebar entry";
    // SPEC-0014, P3; SPEC-0015, P13), that of the Machines with its filter by an owner (SPEC-0009, P10) or by a
    // MachineHealthCheck (SPEC-0013, P8), and that of the Clusters with its filter by a ClusterClass (SPEC-0012, P4).
    // The details of a MachineHealthCheck open by their title too, and its list with the filter by a Cluster by the
    // address (SPEC-0013, P12), and so those of a MachineDrainRule, its list, and the page of the Machines with the
    // filter by one; and the details of a provider by their drawer, and the page of a kind by its id (SPEC-0016, P14).
    // A wait that ends with nothing is judged as it is.
    await until(`the reference "${reference.text}" to open what it names`, async () => {
      const shown = await readOpened(target.frame, 0);
      const moved = (await target.frame.evaluate(() => window.location.href)) !== address;
      const { what, target: value } = reference.tag === "a" ? { what: "a", target: "" } : opensOf(reference.opens);

      if (shown.states.length > 0) return true;
      switch (what) {
        case "a":
          return (shown.hostTitle ?? "") !== "" || /Resource loading has failed/.test(shown.hostText ?? "");
        case "cluster":
          return moved && shown.title.startsWith("Cluster: ");
        case "machine":
          return moved && shown.title.startsWith("Machine: ");
        case "machine-pool":
          return moved && shown.title.startsWith("MachinePool: ");
        case "machine-deployment":
          return moved && shown.title.startsWith("MachineDeployment: ");
        case "machine-set":
          return moved && shown.title.startsWith("MachineSet: ");
        case "machine-health-check":
          return moved && shown.title.startsWith("MachineHealthCheck: ");
        case "machine-drain-rule":
          return moved && shown.title.startsWith("MachineDrainRule: ");
        case "ip-address":
          return moved && shown.title.startsWith(value.split("/").length === 3 ? "IPAddress: " : "IPAddressClaim: ");
        case "runtime-extension":
          return moved && shown.title.startsWith("ExtensionConfig: ");
        case "control-plane":
          return (
            moved &&
            shown.title.startsWith(`${value.split("/")[1]}: `) &&
            (!readsAsItOpens(value) || shown.templateShown === true)
          );
        case "cluster-class":
          return moved && shown.title.startsWith("ClusterClass: ");
        case "node":
          return moved && shown.activeRow !== undefined;
        case "tree":
          return moved && (await target.frame.locator('[role="row"][id]').count()) > 0;
        case "provider":
          return moved && shown.title !== "" && (await target.frame.getByTestId("capi-provider-details").count()) > 0;
        case "page":
          return moved && (value === "" || shown.page === value);
        default:
          return moved;
      }
    }).catch(() => undefined);

    const opened = await readOpened(
      target.frame,
      responses(since).filter(({ status, url }) => status === 404 && !isMetricsOfHost(url)).length,
    );
    const kubeDetails =
      reference.tag === "a" && URL.canParse(reference.href, "https://host")
        ? (new URL(reference.href, "https://host").searchParams.get("kube-details") ?? "")
        : "";

    problems.push(
      ...openedProblems(
        where,
        reference.tag === "a"
          ? { tag: "a", text: reference.text, kubeDetails, under }
          : { tag: "button", text: reference.text, opens: reference.opens },
        opened,
      ),
    );
  }
  return { problems, followed };
}

// The resize of a column (P10): under the command alone, on one entry of the page of the Clusters, after the last
// screenshot of that entry. It reads the width of every column of the list by the id of its head, drags the edge of the
// first one through the protocol, with the mouse of the window, and reads that its width changed (F8). The end of a drag
// saves every column of the table in the storage of the frame, so it gives back each column that the storage then
// holds, by a double click on its edge, the reset of the host, which drops one (H7; F8), and reads that every width is
// the one read before the drag and that the entry of the table in the file of the storage is `{}`. A width that is not
// back, or a storage that is not `{}`, is a failure of the environment, after which the walk ends (P16): they are given
// apart from the problems of the rule. With `skipResets`, the plant `NO_RESET` skips the resets, and gives every column
// back itself once the check has read what it left (`resetColumns`).
export async function checkResize(
  target: WalkTarget,
  entry: Entry,
  options: { readonly userData: string; readonly skipResets?: boolean },
): Promise<{ problems: string[]; environment: string[]; read: number }> {
  const where = entryName(entry);
  const list = rootOf(target.frame, entry).locator(".ItemListLayout").first();
  const before = await columnWidths(list);
  const column = Object.keys(before)[0];

  if (column === undefined) return { problems: nothingRead(where, "resize", 0), environment: [], read: 0 };

  const handle = list.locator(`.TableHead .TableCell[id="${column}"] .resize-handle`);
  const box = await handle.boundingBox();

  if (box === null) {
    return { problems: [`${where}: the column ${column} has no edge to drag`], environment: [], read: 1 };
  }

  const mouse = target.session.window.mouse;
  const x = box.x + box.width / 2;
  const y = box.y + box.height / 2;

  await mouse.move(x, y);
  await mouse.down();
  await mouse.move(x + 60, y, { steps: 6 });
  await mouse.up();
  await rendered(list);

  const problems = dragProblems(where, column, before, await columnWidths(list));
  const file = storageFileOf(options.userData, await clusterIdOf(target.frame));
  const storage = () => {
    try {
      return JSON.parse(readFileSync(file, "utf8")) as unknown;
    } catch {
      return undefined;
    }
  };

  // The host writes its storage a moment after the end of the drag: the walk waits for the columns that it saved.
  await until(
    "the storage to hold the widths of the drag",
    async () => storedColumns(storage()).length > 0,
    10 * 1000,
  ).catch(() => undefined);
  problems.push(...savedProblems(where, storage()));
  if (!options.skipResets) await resetColumns(list, storedColumns(storage()));
  await until(
    "the storage to hold no width of the table",
    async () => storageProblems(where, storage()).length === 0,
    10 * 1000,
  ).catch(() => undefined);

  return {
    problems,
    environment: [...widthProblems(where, before, await columnWidths(list)), ...storageProblems(where, storage())],
    read: Object.keys(before).length,
  };
}

// Gives back each column of a list of the host by its own reset, a double click on the edge of its head (H7; F8).
export async function resetColumns(list: Locator, columns: readonly string[]): Promise<void> {
  for (const column of columns) {
    await list.locator(`.TableHead .TableCell[id="${column}"] .resize-handle`).dblclick();
  }
  await rendered(list);
}

// The width of every column of a list of the host, by the id of its head, to a fraction of a pixel.
async function columnWidths(list: Locator): Promise<Record<string, number>> {
  return list
    .locator(".TableHead .TableCell[id]")
    .evaluateAll((heads) => Object.fromEntries(heads.map((head) => [head.id, head.getBoundingClientRect().width])));
}

// The id of the cluster of a frame, which its element in the root frame names, `cluster-frame-<id>`.
export async function clusterIdOf(frame: Frame): Promise<string> {
  const id = (await (await frame.frameElement()).getAttribute("id")) ?? "";

  return id.replace(/^cluster-frame-/, "");
}

// The user data directory that the application took, which the main process set at its start, asked for in the root
// frame, which has Node (F11).
export async function userDataOf(window: Page): Promise<string> {
  return window.evaluate(async () => {
    const electron = require("electron") as {
      ipcRenderer: { invoke(channel: string): Promise<{ userData: string }> };
    };

    return (await electron.ipcRenderer.invoke("app-paths")).userData;
  });
}

// The buttons of the events in the details of an object, which open nothing and say so by no `data-capi-opens`: the
// first line of the details, the newest Warning, and the one that draws the rows past the newest 20 (SPEC-0017, P4).
// The keyboard path names each by its test id, since it reads its name twice, and the text of the first holds an age
// and that of the second the number of the events, which change between the two reads.
const EVENTS_BUTTONS = '[data-testid="capi-events-newest-warning"], [data-testid="capi-events-more"]';

// The drawer of the details that Enter on a name opens over the page of a list, by the place of the page, each by its test
// id (P11).
const LIST_DRAWERS: Readonly<Partial<Record<Entry["place"], string>>> = {
  clusters: "capi-cluster-details",
  machines: "capi-machine-details",
  "machine-deployments": MACHINE_DEPLOYMENT_DRAWER,
  "machine-sets": MACHINE_SET_DRAWER,
  "machine-pools": MACHINE_POOL_DRAWER,
  "control-planes": CONTROL_PLANE_DRAWER,
  "cluster-classes": CLUSTER_CLASS_DRAWER,
  "machine-health-checks": HEALTH_CHECK_DRAWER,
  "machine-drain-rules": DRAIN_RULE_DRAWER,
  providers: PROVIDER_DRAWER,
  "cluster-resource-sets": CLUSTER_RESOURCE_SET_DRAWER,
  "ip-addresses": IP_ADDRESS_DRAWER,
  "runtime-extensions": EXTENSION_CONFIG_DRAWER,
};

// The boxes of the tables in the details of a provider, one for each section that holds a table, by the test ids that the
// view makes of the name of the section (SPEC-0016, "The details").
const PROVIDER_TABLE_BOXES = ["deployments", "inventory", "kinds", "clusters"]
  .map((section) => `[data-testid="capi-provider-details-${section}-table-box"]`)
  .join(", ");

// The boxes of the tables in the details of a Cluster, on its page, in the panel of the host and at the root of its
// tree: that of its control plane Machines, where it names no control plane, that of its workers and that of the parts
// of its topology (SPEC-0004, "Notes and deviations").
const CLUSTER_TABLE_BOXES = ["control-plane-machines", "workers", "topology-parts"]
  .map((section) => `[data-testid="capi-details-${section}"]`)
  .join(", ");

// The button Scale of the row Desired, or of each part of a topology, on or off.
const SCALE_CONTROL = `[data-testid="${SCALE_BUTTON}"]`;
const ACCESS_CONTROLS = '[data-testid="capi-details-section-access"] button';

// The button Restart rollout of the row Rollout after, on or off.
const RESTART_CONTROL = '[data-testid="capi-restart-rollout"]';

// The button of the row Rollouts, on or off, which is one of the two by what `spec.paused` says (SPEC-0019, P7).
const ROLLOUTS_CONTROLS = `[data-testid="${PAUSE_ROLLOUTS}"], [data-testid="${RESUME_ROLLOUTS}"]`;

// The bin in the toolbar of a Cluster, on or off, by the test id of the view.
const DELETE_CLUSTER = "capi-delete-cluster";
const DELETE_CONTROL = `[data-testid="${DELETE_CLUSTER}"]`;

// The icons Pause and Resume in the same toolbar, each while the state of the Cluster offers it (SPEC-0019, P2).
const PAUSE_CONTROLS = `[data-testid="${PAUSE_ICON}"], [data-testid="${RESUME_ICON}"]`;

// The icon Delete of a Machine in the title of its drawer, a stop of Tab on or off (SPEC-0021, P1).
const MACHINE_DELETE_CONTROL = `[data-testid="${MACHINE_DELETE}"]`;

// The button of the menu of the marks beside it, a stop of Tab wherever that icon is; its items are none until it opens.
const MACHINE_MARKS_CONTROL = `[data-testid="${MACHINE_MARKS_BUTTON}"]`;

// The button with the name of a Node, in the details of a Machine and of a MachinePool, wherever they are drawn. It says
// not what it opens, since that may be in another cluster, so the walk never presses it (SPEC-0023, P1).
const NODE_CONTROL = `[data-testid="${NODE_DOOR}"]`;

// The button Upgrade of the row Version asked, on or off.
const UPGRADE_CONTROL = `[data-testid="${UPGRADE_BUTTON}"]`;

// The controls of the extension that the keyboard path reads in a place, each where its view draws its focus (P11): the
// button of the name of each row of the page of the Clusters and that of its ClusterClass (SPEC-0012, P9), the
// `TextButton` of the details, the panel and the details of a node, the buttons that say what they open, with the boxes
// of the tables of the details of a Cluster, which Tab reaches and the arrow keys scroll, and the button Resume at the
// line of its pause, which opens a confirmation and says so by no `data-capi-opens` (SPEC-0019), and the element
// of the tree, one stop, whose focus the row of its active node draws; on the page of the Machines the button of the
// name of each row, the link of its Cluster and the chips of the filter by Cluster (SPEC-0008, "Keyboard and focus") and
// of that by owner (SPEC-0009, P10), of that by a health check and of that by a drain rule (SPEC-0013, P8), and in the
// details of a Machine the buttons that say what they open, "More" and the
// copy of the provider ID; on the page of the MachineDeployments and on that of the MachineSets the button of the name
// of each row, the link of its Cluster and the chip of the filter by Cluster, on the second the link of its
// MachineDeployment too, and in the details of either the buttons that say what they open and, in those of a
// MachineDeployment, the box of the table of its MachineSets, which Tab reaches while the table is wider than it
// (SPEC-0009, "Keyboard and focus"); on the page of the MachinePools the button of the name of each row, the link of
// its Cluster and the chip of the filter by Cluster, and in the details of a MachinePool the buttons that say what they
// open, the copy of the name of a Node, "Show n more" and "Show the provider IDs" (SPEC-0010, "Keyboard and focus"); on
// the page of the control planes the button of the name of each row, the link of its Cluster and the chip of the filter
// by Cluster, and in the details of a control plane or of its template the buttons that say what they open and the box
// of the Members, which takes the focus of Tab only while it scrolls (SPEC-0011, "Keyboard and focus"; P10); on the
// page of the ClusterClasses the button of the name of each row and that of its Clusters, and in the details of a class
// the buttons that say what they open and the boxes of its tables, which Tab reaches and the arrow keys scroll
// (SPEC-0012, "Keyboard and focus"; P16); on the page of the health checks and on that of the drain rules the button of
// the name of each row and the chip of the filter by Cluster, on the first the link of its Cluster too and on the
// second the count of its Machines, and in the details of either the buttons that say what they open (SPEC-0013, P2,
// P3, P9, P12); on the page of the providers the button of the name of each row, and in the
// details of a provider the buttons that say what they open, the copies of the names that no link opens and the boxes
// of its tables (SPEC-0016, "The theme, keyboard and focus, words"); on the page of the ClusterResourceSets the button
// of the name of each row and the chip of the filter by Cluster, and in the details of a set the buttons that say what
// they open and the box of its table (SPEC-0014, P2, P3, P5); on the page of the IP addresses the button of the name of
// each row, the links of its Cluster and of its Machine, the button of its address, the chip of the filter by Cluster and
// the buttons of the notice of the addresses with no claim (SPEC-0015, "Theme, keyboard, words"), and in the details of a
// claim or of an address the buttons that say what they open and the copy of the address; on the page of the runtime
// extensions the button of the name of each row, and in the details of an ExtensionConfig the buttons that say what they
// open, the copies of the names of its handlers and the box of their table; in the details of any object the buttons
// of its events, each a button of the extension; in those of a MachineDeployment, of a MachineSet, of a MachinePool and of a
// control plane, on their pages, in the panel and at a node of the tree, the button Scale, and in those of a Cluster one
// for each part of its topology, in the box of their table (SPEC-0018, P2); in those of a
// MachineDeployment and of a KubeadmControlPlane, in the same places, the button Restart rollout (SPEC-0020, P1), each a
// stop also while it is off (P4 of both), and in those of a MachineDeployment the button Pause rollouts or Resume rollouts
// too, on or off (SPEC-0019, P7); and in the details of a Cluster, on its page and at the root of its tree, and
// of a Machine, on its page and at its node, the bin of the toolbar, a stop on or off, and in those of a Cluster its
// icons Pause and Resume, none of which the panel has (SPEC-0026, P1, P2; SPEC-0021, P1; SPEC-0019, P2). The buttons of
// the section Access of a Cluster are in the three places, stops while they are off too (SPEC-0022, P1, P2). And in the
// details of a Machine and of a MachinePool, in the same places, the button with the name of a Node (SPEC-0023, P1).
// In the details of a Cluster, in the panel and at a node of the tree, which can be of a Cluster, the button Upgrade, a
// stop also while it is off (SPEC-0025, P2). And in the details of a ClusterClass the button that creates a Cluster
// from it, a stop also while it is off (SPEC-0024, P1); the round button of the page of the Clusters is a control of the
// host, which draws its focus as a shadow of its own.
export function keyboardControlsOf(entry: Entry): string {
  switch (entry.place) {
    case "clusters":
      return '[data-testid="capi-cluster-name"] button, [data-testid="capi-cluster-class"] button';
    case "cluster-details":
      return `button[data-capi-opens], [data-testid="${RESUME_TEXT}"], ${CLUSTER_TABLE_BOXES}, ${UPGRADE_CONTROL}, ${SCALE_CONTROL}, ${ACCESS_CONTROLS}, ${DELETE_CONTROL}, ${PAUSE_CONTROLS}, ${EVENTS_BUTTONS}`;
    case "host-details":
      return `button[data-capi-opens], [data-testid="${RESUME_TEXT}"], ${CLUSTER_TABLE_BOXES}, ${UPGRADE_CONTROL}, ${ACCESS_CONTROLS}, ${NODE_CONTROL}, ${SCALE_CONTROL}, ${RESTART_CONTROL}, ${ROLLOUTS_CONTROLS}, ${EVENTS_BUTTONS}`;
    case "node-details":
      return `button[data-capi-opens], [data-testid="${RESUME_TEXT}"], ${CLUSTER_TABLE_BOXES}, ${UPGRADE_CONTROL}, ${ACCESS_CONTROLS}, ${NODE_CONTROL}, ${SCALE_CONTROL}, ${RESTART_CONTROL}, ${ROLLOUTS_CONTROLS}, ${DELETE_CONTROL}, ${PAUSE_CONTROLS}, ${MACHINE_DELETE_CONTROL}, ${MACHINE_MARKS_CONTROL}, ${EVENTS_BUTTONS}`;
    case "cluster-tree":
      return '[data-testid="capi-tree"]';
    case "machines":
      return '[data-testid="capi-machine-name"] button, [data-testid="capi-machine-cluster-link"], [data-testid="capi-machines-cluster-chip"], [data-testid="capi-machines-owner-chip"], [data-testid="capi-machines-health-check-chip"], [data-testid="capi-machines-drain-rule-chip"]';
    case "machine-details":
      return `button[data-capi-opens], [data-testid="capi-machine-more"], [data-testid="capi-machine-copy-provider-id"], ${NODE_CONTROL}, ${MACHINE_DELETE_CONTROL}, ${MACHINE_MARKS_CONTROL}, ${EVENTS_BUTTONS}`;
    case "machine-deployments":
      return '[data-testid="capi-machine-deployment-name"] button, [data-testid="capi-machine-deployment-cluster-link"], [data-testid="capi-machine-deployments-cluster-chip"]';
    case "machine-deployment-details":
      return `button[data-capi-opens], [data-testid="capi-machine-deployment-table-box"], ${SCALE_CONTROL}, ${RESTART_CONTROL}, ${ROLLOUTS_CONTROLS}, ${EVENTS_BUTTONS}`;
    case "machine-set-details":
      return `button[data-capi-opens], ${SCALE_CONTROL}, ${EVENTS_BUTTONS}`;
    case "machine-sets":
      return '[data-testid="capi-machine-set-name"] button, [data-testid="capi-machine-set-cluster-link"], [data-testid="capi-machine-set-machine-deployment-link"], [data-testid="capi-machine-sets-cluster-chip"]';
    case "machine-pools":
      return '[data-testid="capi-machine-pool-name"] button, [data-testid="capi-machine-pool-cluster-link"], [data-testid="capi-machine-pools-cluster-chip"]';
    case "machine-pool-details":
      return `button[data-capi-opens], [data-testid="capi-machine-pool-node-names-copy"], [data-testid="capi-machine-pool-node-names-more"], [data-testid="capi-machine-pool-show-provider-ids"], ${NODE_CONTROL}, ${SCALE_CONTROL}, ${EVENTS_BUTTONS}`;
    case "control-planes":
      return '[data-testid="capi-control-plane-name"] button, [data-testid="capi-control-plane-cluster-link"], [data-testid="capi-control-planes-cluster-chip"]';
    case "control-plane-details":
      return `button[data-capi-opens], [data-testid="capi-control-plane-members-box"][tabindex="0"], ${SCALE_CONTROL}, ${RESTART_CONTROL}, ${EVENTS_BUTTONS}`;
    case "cluster-classes":
      return '[data-testid="capi-class-name"] button, [data-testid="capi-class-clusters-link"]';
    case "cluster-class-details":
      return `button[data-capi-opens], [data-testid="${CREATION_IDS.classButton}"], [data-testid="capi-class-details-table-box"], ${EVENTS_BUTTONS}`;
    case "machine-health-checks":
      return '[data-testid="capi-machine-health-check-name"] button, [data-testid="capi-machine-health-check-cluster-link"], [data-testid="capi-machine-health-checks-cluster-chip"]';
    case "machine-drain-rules":
      return '[data-testid="capi-machine-drain-rule-name"] button, [data-testid="capi-machine-drain-rule-machines-link"], [data-testid="capi-machine-drain-rules-cluster-chip"]';
    case "providers":
      return '[data-testid="capi-provider-name"] button';
    case "provider-details":
      return `button[data-capi-opens], [data-testid="capi-provider-details-copy"], ${PROVIDER_TABLE_BOXES}`;
    case "cluster-resource-sets":
      return '[data-testid="capi-cluster-resource-set-name"] button, [data-testid="capi-cluster-resource-sets-cluster-chip"]';
    case "cluster-resource-set-details":
      return `button[data-capi-opens], [data-testid="capi-cluster-resource-set-table-box"], ${EVENTS_BUTTONS}`;
    case "ip-addresses":
      return '[data-testid="capi-ip-address-claim-name"] button, [data-testid="capi-ip-address-claim-cluster-link"], [data-testid="capi-ip-address-claim-machine-link"], [data-testid="capi-ip-address-claim-address-link"], [data-testid="capi-ip-addresses-cluster-chip"], [data-testid="capi-unclaimed-addresses-entry"] button, [data-testid="capi-unclaimed-addresses-all"]';
    case "ip-address-details":
      return `button[data-capi-opens], [data-testid="capi-ip-address-claim-address-copy"], [data-testid="capi-ip-address-address-copy"], ${EVENTS_BUTTONS}`;
    case "runtime-extensions":
      return '[data-testid="capi-extension-name"] button';
    case "extension-config-details":
      return `button[data-capi-opens], [data-testid="capi-extension-config-handler-copy"], [data-testid="capi-extension-config-table-box"], ${EVENTS_BUTTONS}`;
    case "sidebar":
      throw new Error(`${entryName(entry)}: the sidebar draws no control of the extension for the keyboard path`);
    default:
      return `button[data-capi-opens], ${EVENTS_BUTTONS}`;
  }
}

// One stop of Tab as the keyboard path reads it: its name, whether it is a control of the extension of the place, and
// how it shows its focus, the outline where the view draws it for a control of the extension, as found for one of the
// host.
interface TabStop {
  readonly name: string;
  readonly ofExtension: boolean;
  readonly outline?: { readonly style: string; readonly width: number; readonly color: string };
  readonly host?: string;
}

// The bound of the Tab stops of a frame: the page of the Clusters has 37 (F10).
const TAB_BOUND = 300;

// The focus into details that are open, before Escape (P11): their first control takes it, and the path reads, in the
// frame, how many controls the details hold and whether the focus is inside them then, since `focus()` on a control that
// takes none, a disabled button or a link with no `href`, does nothing and leaves the focus on the name, and the details
// that draw no control would make it wait for the 30 s of Playwright. The waits are its own and short, `wait`
// milliseconds each.
export async function enterDetails(details: Locator, wait = 5 * 1000): Promise<{ controls: number; inside: boolean }> {
  const controls = details.locator("button, a");

  await until("the details to hold a control", async () => (await controls.count()) > 0, wait).catch(() => undefined);

  const held = await controls.count().catch(() => 0);

  if (held === 0) return { controls: 0, inside: false };
  await controls
    .first()
    .focus({ timeout: wait })
    .catch(() => undefined);

  const inside = await details
    .evaluate((element) => element.contains(document.activeElement), undefined, { timeout: wait })
    .catch(() => false);

  return { controls: held, inside };
}

// The keyboard path of an entry (P11), on the demo cluster: Tab, pressed from the start of the body of the frame until
// the focus leaves the frame, each stop read where its view draws its focus, then every control of the extension of
// the place judged by `keyboardProblems`, the controls of the host measured; and, on the page of the Clusters, Enter
// on the name of the first row and Escape from the first control of the details, and on the details of a node, Escape
// from their first control, with the focus back where it should be (`focusBackProblems`). The start of the body is a
// focusable element made for it, focused and removed, so that the next Tab goes to the first control of the frame, as
// a reader of a token makes and removes its element (F5).
export async function checkKeyboard(
  target: WalkTarget,
  entry: Entry,
): Promise<{ problems: string[]; measured: string[]; read: number }> {
  const where = entryName(entry);
  const { frame } = target;
  const keyboard = target.session.window.keyboard;
  const root = rootOf(frame, entry);
  // What both reads of the names of the controls take: the controls of the place, and those named by their test ids.
  const names = { selector: keyboardControlsOf(entry), events: EVENTS_BUTTONS };
  const { selector } = names;
  // The name of an element as the path writes it, and how it shows its focus, read in the frame.
  const stopOf = () =>
    root.evaluate((element, { selector, events }): TabStop | undefined => {
      const active = document.activeElement;

      if (!document.hasFocus() || active === null || active === document.body) return undefined;

      // Its name as a person reads it, as the tree of accessibility gives it: its label, else its text as the page
      // renders it, with no word of the font of the icons of the host, a ligature such as `keyboard_arrow_down`, and no
      // line break, which leaves out the rules of the `<style>` of an inline icon that its whole text holds; an element
      // with neither, an icon alone, is named by its title, else as an icon (P14; F10).
      const label = (each: Element) => {
        const given =
          each.getAttribute("data-capi-machine") ??
          each.getAttribute("data-capi-machine-deployment") ??
          each.getAttribute("data-capi-machine-set") ??
          each.getAttribute("data-capi-machine-pool") ??
          each.getAttribute("data-capi-control-plane") ??
          each.getAttribute("data-capi-cluster-class") ??
          each.getAttribute("data-capi-machine-health-check") ??
          each.getAttribute("data-capi-machine-drain-rule") ??
          each.getAttribute("data-capi-provider") ??
          each.getAttribute("data-capi-cluster-resource-set") ??
          each.getAttribute("data-capi-ip-address-claim") ??
          each.getAttribute("data-capi-extension-config") ??
          each.getAttribute("data-capi-cluster") ??
          (each.matches(events) ? each.getAttribute("data-testid") : null) ??
          each.getAttribute("aria-label");

        if (given !== null && given.trim() !== "") return given.trim();

        const icons = [...each.querySelectorAll("i, .Icon, .material, [data-icon-name]")]
          .map((icon) => ((icon as HTMLElement).innerText ?? "").trim())
          .filter((text) => text !== "");
        const words = ((each as HTMLElement).innerText ?? each.textContent ?? "")
          .split(/\n+/)
          .map((line) => line.trim())
          .filter((line) => line !== "" && !icons.includes(line));
        const text = each.matches("i, .Icon") ? "" : words.join(" ").replace(/\s+/g, " ").trim();

        // Whole, as a person reads it (P14).
        return (
          text ||
          each.getAttribute("title") ||
          (each.matches("input, textarea") ? each.getAttribute("placeholder") : null) ||
          (each.matches("i, .Icon") ? "an icon" : each.getAttribute("data-testid") || each.tagName.toLowerCase())
        );
      };
      const ofExtension = element.contains(active) && active.matches(selector);

      if (ofExtension) {
        const row =
          active.getAttribute("data-testid") === "capi-tree"
            ? document.getElementById(active.getAttribute("aria-activedescendant") ?? "")
            : active;
        const style = row === null ? undefined : getComputedStyle(row);

        return {
          name: `${active.tagName.toLowerCase()} ${label(active)}`,
          ofExtension,
          outline:
            style === undefined
              ? undefined
              : {
                  style: style.outlineStyle,
                  width: Number.parseFloat(style.outlineWidth) || 0,
                  color: style.outlineColor,
                },
        };
      }

      const style = getComputedStyle(active);
      const after =
        active.closest("label") === null ? undefined : getComputedStyle(active.closest("label") as Element, "::after");
      const forms = [
        style.outlineStyle !== "none" ? `an outline ${style.outlineWidth} ${style.outlineColor}` : "",
        style.boxShadow !== "none" ? `a shadow ${style.boxShadow}` : "",
        after !== undefined && after.content !== "none" && after.backgroundColor !== "rgba(0, 0, 0, 0)"
          ? `a line ${after.height} ${after.backgroundColor} under it`
          : "",
      ].filter((form) => form !== "");

      return {
        name: `${active.tagName.toLowerCase()} ${label(active)}`,
        ofExtension,
        host: forms.length === 0 ? "nothing found" : forms.join(", "),
      };
    }, names);
  const problems: string[] = [];
  const stops: TabStop[] = [];

  await frame.evaluate(() => {
    const start = document.createElement("span");

    start.tabIndex = -1;
    document.body.prepend(start);
    start.focus();
    document.body.removeChild(start);
  });
  for (let count = 0; ; count++) {
    if (count === TAB_BOUND) {
      problems.push(`${where}: Tab did not leave the frame within ${TAB_BOUND} stops`);
      break;
    }
    await keyboard.press("Tab");

    const stop = await stopOf();

    if (stop === undefined) break;
    stops.push(stop);
  }

  const controls = await root.evaluate(
    (element, { selector, events }) =>
      [...element.querySelectorAll(selector)].map((control) => ({
        name: `${control.tagName.toLowerCase()} ${
          (
            control.getAttribute("data-capi-machine") ??
              control.getAttribute("data-capi-machine-deployment") ??
              control.getAttribute("data-capi-machine-set") ??
              control.getAttribute("data-capi-machine-pool") ??
              control.getAttribute("data-capi-control-plane") ??
              control.getAttribute("data-capi-cluster-class") ??
              control.getAttribute("data-capi-machine-health-check") ??
              control.getAttribute("data-capi-machine-drain-rule") ??
              control.getAttribute("data-capi-provider") ??
              control.getAttribute("data-capi-cluster-resource-set") ??
              control.getAttribute("data-capi-ip-address-claim") ??
              control.getAttribute("data-capi-extension-config") ??
              control.getAttribute("data-capi-cluster") ??
              (control.matches(events) ? control.getAttribute("data-testid") : null) ??
              control.getAttribute("aria-label") ??
              // Whole, as the stops of Tab are named: a ClusterClass with its namespace is longer than a line.
              ((control as HTMLElement).innerText ?? control.textContent ?? "").replace(/\s+/g, " ").trim()
          ) ||
          control.getAttribute("data-testid") ||
          control.tagName.toLowerCase()
        }`,
        disabled: (control as HTMLButtonElement).disabled === true,
      })),
    names,
  );
  const token = await frame.evaluate(() => {
    const probe = document.createElement("span");

    probe.style.color = "var(--primary)";
    document.body.append(probe);

    const color = getComputedStyle(probe).color;

    document.body.removeChild(probe);
    return color;
  });
  const judged: FocusControl[] = [
    ...controls.map((control) => {
      const stop = stops.find((each) => each.ofExtension && each.name === control.name);

      return { ...control, ofExtension: true, reached: stop !== undefined, outline: stop?.outline, token };
    }),
    ...stops
      .filter((stop) => !stop.ofExtension)
      .map((stop) => ({ name: stop.name, ofExtension: false, disabled: false, reached: true, token, host: stop.host })),
  ];
  const keys = keyboardProblems(where, judged);
  // A button that the parts of the entry name is a control that the path expects, also when the page lost it: Tab does
  // not reach a button that is not there ("Seen failing", `MISSING_PART`).
  const expected = entry.parts.flatMap((part) => ("role" in part && part.role === "button" ? [part.name] : []));
  const present = await Promise.all(
    expected.map(async (name) => (await root.getByRole("button", { name, exact: true }).count()) > 0),
  );

  problems.push(
    ...nothingRead(where, "keyboard", controls.length),
    ...keys.problems,
    ...expected.flatMap((name, index) =>
      present[index] ? [] : [`${where}: Tab does not reach the button "${name}", which the page does not hold`],
    ),
  );

  // On a page of a list, Enter on the name of its first row, the first control of the place, opens the details of its
  // object, and Escape gives the focus back to it: the drawer of a Cluster, of a Machine (SPEC-0008, "Keyboard and
  // focus"), of a MachineDeployment or of a MachineSet (SPEC-0009, "Keyboard and focus"), of a MachinePool (SPEC-0010,
  // "Keyboard and focus"), of a control plane (SPEC-0011, "Keyboard and focus"), of a ClusterClass (SPEC-0012,
  // "Keyboard and focus"), of a health check or of a drain rule (SPEC-0013, P6, P10), of a provider (SPEC-0016, "The
  // theme, keyboard and focus, words"), of a ClusterResourceSet (SPEC-0014, P5), of an IPAddressClaim or of an
  // ExtensionConfig (SPEC-0015, "Theme, keyboard, words").
  const drawer = LIST_DRAWERS[entry.place];

  if (drawer !== undefined && controls.length > 0) {
    const name = root.locator(selector).first();
    const details = frame.getByTestId(drawer);

    await name.focus();
    await keyboard.press("Enter");

    const opened = await until("Enter to open the details", async () => (await details.count()) > 0, 15 * 1000)
      .then(() => true)
      .catch(() => false);

    // The focus goes into the details before Escape, to their first control, as on the details of a node: the details
    // take no focus as they open, so that with it still on the name, details that give no focus back would pass
    // ("Seen failing", `NO_FOCUS_BACK`); where it does not get there, the path says so (`enterDetails`).
    const entered = opened ? await enterDetails(details) : undefined;

    await keyboard.press("Escape");

    const closed = await until("Escape to close the details", async () => (await details.count()) === 0, 15 * 1000)
      .then(() => true)
      .catch(() => false);

    problems.push(
      ...focusBackProblems(where, {
        control: controls[0].name,
        opened,
        entered,
        closed,
        focused: (await stopOf())?.name ?? "",
        expected: controls[0].name,
      }),
    );
  } else if (entry.place === "node-details") {
    const details = detailsOf(frame);
    const entered = await enterDetails(details);

    await keyboard.press("Escape");

    const closed = await until(
      "Escape to close the details of the node",
      async () => (await details.count()) === 0,
      15 * 1000,
    )
      .then(() => true)
      .catch(() => false);
    const focused = await frame.evaluate(() =>
      document.activeElement?.getAttribute("data-testid") === "capi-tree"
        ? "the tree"
        : (document.activeElement?.tagName.toLowerCase() ?? ""),
    );

    problems.push(
      ...focusBackProblems(where, {
        control: "the details of the node",
        entered,
        closed,
        focused,
        expected: "the tree",
      }),
    );
  }
  return { problems, measured: keys.measured, read: controls.length };
}

// Draws an entry of the extension in the sidebar, in view, by its id. The host draws the children of an entry while it
// is expanded, collapsed in a new profile, which its storage of the sidebar, one for each cluster, keeps, and which a
// click on the entry toggles, opening no page (freelens:packages/core/src/renderer/components/layout/sidebar-item.tsx:
// 36-117, at v2.2.0): each entry above it, the root entry and then its group (SPEC-0008, P10), is clicked only
// while the one under it is not drawn, so that nothing is ever collapsed here.
export async function showEntry(frame: Frame, id: string): Promise<void> {
  const sidebar = frame.getByTestId(CLUSTER_SIDEBAR);
  const parents = parentsOf(id);

  await sidebar.getByTestId(sidebarItemOf(ROOT_MENU)).waitFor({ state: "visible", timeout: 60 * 1000 });
  for (const [index, parent] of parents.entries()) {
    const child = sidebar.getByTestId(sidebarItemOf(parents[index + 1] ?? id));

    if ((await child.count()) === 0) await sidebar.getByTestId(`link-for-${sidebarItemOf(parent)}`).click();
    await child.waitFor({ state: "visible", timeout: 60 * 1000 });
  }
  await sidebar.getByTestId(`link-for-${sidebarItemOf(id)}`).scrollIntoViewIfNeeded();
}

// Expands the root entry of the sidebar, "Cluster API", and every group under it, at the start of a walk or of a session
// that takes screenshots, before the first, so that the sidebar holds the entry of every page that is opened after it,
// for the rest of the walk (P12), and ends with the root entry in view. The restricted session does it the same way in
// the frame of the cluster of its identity, whose storage of the sidebar is its own.
export async function showEntries(frame: Frame): Promise<void> {
  for (const { id, pages } of SIDEBAR_ENTRIES) await showEntry(frame, pages?.[0].id ?? id);
  await showEntry(frame, ROOT_MENU);
}

// The records of a walk under the command (P13): the file that `TEST_PRE_REVIEW_RECORDS` names, in the folder of the
// theme, with the variable the walk knows that it runs under the command, which photographs and makes the check of the
// resize; none in the long suite.
export function recordsFile(): string | undefined {
  return process.env.TEST_PRE_REVIEW_RECORDS || undefined;
}

// The paths of this machine that no line of a folder holds: the checkout, the home and the temporary directory, and
// those that their links reach, such as the temporary directory of macOS under `/private` (P13).
const MACHINE = {
  checkout: path.resolve(import.meta.dirname, "..", ".."),
  home: homedir(),
  temporary: tmpdir(),
  links: Object.fromEntries(
    (
      [
        [path.resolve(import.meta.dirname, "..", ".."), "<checkout>"],
        [homedir(), "<home>"],
        [tmpdir(), "<temporary>"],
      ] as const
    ).flatMap(([folder, word]) => {
      try {
        const real = realpathSync(folder);

        return real === folder ? [] : [[real, word]];
      } catch {
        return [];
      }
    }),
  ),
};

// Appends a record as it is made, cleaned of the paths of the machine by the function that cleans the report, so that a
// walk cut by a limit leaves every record that it made (P13, P16).
export function writeRecord(record: WalkRecord): void {
  const file = recordsFile();

  if (file !== undefined) appendFileSync(file, `${cleanLine(JSON.stringify(record), MACHINE)}\n`);
}

// The sizes that the walk takes beside 1280 by 900, from `TEST_PRE_REVIEW_SIZES`: all, or 1280 alone (P2, P12).
export function walkSizes(): "all" | "base" {
  return process.env.TEST_PRE_REVIEW_SIZES === "all" ? "all" : "base";
}

// The size of the window at each width of a screenshot: 900 px high, but the large one, 1080 (P12).
function viewportOf(width: ShotWidth): { width: number; height: number } {
  return { width, height: width === 1920 ? 1080 : 900 };
}

// The screenshots of an entry under the command (P12): at each width of each of its shots that the sizes of the walk
// take, the window made that size, the pointer away from the rows, every drawer at the end of its slide, then given
// back to 1280 by 900. Each file is recorded with its size, read back from it; a file of the large size that is not 1920
// by 1080 is a failure of the environment, which it gives apart (F3; P16). At each size but 1280, which the checks of
// the entry read, the rule of the overflow reads the widths of the frame too, since a view holds at every size that the
// walk takes (P10; F16).
export async function photograph(
  target: WalkTarget,
  entry: Entry,
): Promise<{ environment: string[]; overflow: { problems: string[]; measured: string[] } }> {
  const window = target.session.window;
  const environment: string[] = [];
  const overflow = { problems: [] as string[], measured: [] as string[] };
  const treeList = listOf(treeOf(target.frame));

  for (const shot of entry.shots) {
    for (const width of shot.widths) {
      if (width !== 1280 && walkSizes() !== "all") continue;
      await window.setViewportSize(viewportOf(width));
      await window.mouse.move(1, 1);
      await slid(target.frame);

      const file = shotName(entry, shot, width);

      // The element that the screenshot shows away from the top of its page: the walk scrolls it into view, or the page
      // brought it there, and its scrollers keep their scroll (P12).
      if (shot.keep !== undefined && shot.keep.by !== "page") {
        const block = shot.keep.by;

        await target.frame
          .locator(shot.keep.selector)
          .first()
          .evaluate((element, at) => element.scrollIntoView({ block: at }), block, { timeout: 15 * 1000 })
          .catch(() => undefined);
      }

      // No tooltip open, the page and every list inside it at its top but the element kept in view, which shows from its
      // top to its bottom, each read back: what does not hold is a failure of the environment, as a screenshot of the
      // large size that is not of that size (P12; F3).
      environment.push(
        ...(await settle(window, shot.keep === undefined ? {} : { keepScroll: shot.keep.selector })).map(
          (problem) => `${entryName(entry)}: ${file}: ${problem}`,
        ),
      );

      const at = await shoot(window, file);

      if (width !== 1280 && entry.rules.includes("overlap")) {
        const found = overflowProblems(
          entryName(entry),
          width,
          await readWidths(
            target.frame,
            entry.place === "cluster-tree" && (await treeList.count()) > 0 ? treeList : undefined,
          ),
        );

        overflow.problems.push(...found.problems);
        overflow.measured.push(...found.measured);
      }
      // Under the command a screenshot that is not taken, its folder not named, is a failure of the environment (P12).
      if (at === undefined) {
        environment.push(`${entryName(entry)}: no screenshot ${file} was taken: TEST_SCREENSHOTS_DIR names no folder`);
        continue;
      }

      const size = pngSize(readFileSync(at));

      writeRecord({ type: "shot", file, width: size?.width ?? 0, height: size?.height ?? 0 });
      if (width === 1920) environment.push(...largeSizeProblems(file, size));
    }
  }
  await window.setViewportSize(viewportOf(1280));
  await slid(target.frame);
  return { environment, overflow };
}
