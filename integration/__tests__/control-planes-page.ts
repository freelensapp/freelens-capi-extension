/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the control planes and of the details of a control plane and of a KubeadmControlPlaneTemplate
// (SPEC-0011), shared by the session of the control planes, the restricted session, the session of the real tier and the
// walk of the pass: what `list-page.ts` shares, with the cells, the sections and the table of the Members. A cell of the
// page is found by its test id, never by the class of its column (TESTING.md, "How a session finds a cell"). Its name
// does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { drawersScrollAround, settledView } from "./cluster-classes-page";
import { extensionPageAddress } from "./extension-helpers";
import { drawerDetailsOf, everyRow, openListPage, rowBySearch, rowsOfList, sectionTexts } from "./list-page";
import { linesOf, partsProblems } from "./tree-checks";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";

/** The id of the page of the control planes, which its registration gives (SPEC-0011, "The page and its sidebar entry"). */
export const CONTROL_PLANES_PAGE = "control-planes";

/** The drawer of the details over the page, of a control plane or of a template, titled "<kind>: <name>" (P7). */
export const CONTROL_PLANE_DRAWER = "capi-control-plane-details";

/** The view of a KubeadmControlPlaneTemplate inside that drawer (P13). */
export const CONTROL_PLANE_TEMPLATE_VIEW = "capi-template-details-view";

/** The list of the control planes, for the readers of `list-page.ts`: its rows are of every provider (P1). */
export const CONTROL_PLANE_LIST: ListKind = {
  kind: "KubeadmControlPlane",
  plural: "control planes",
  pageTestId: "capi-control-planes",
  cellTestId: "capi-control-plane",
  nameAttribute: "data-capi-control-plane",
  drawerTestId: CONTROL_PLANE_DRAWER,
};

/** The titles of the columns of the list, in their order (SPEC-0011, "The list"). */
export const CONTROL_PLANE_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Kind",
  "Replicas",
  "Version",
  "Initialized",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/** The sections of the details of a KubeadmControlPlane that are its own, in their order (P5). */
export const KUBEADM_CONTROL_PLANE_SECTIONS: readonly string[] = [
  "status",
  "place",
  "replicas",
  "members",
  "rollout",
  "remediation",
  "versions",
  "certificates",
  "template",
  "conditions",
];

/** The sections of the details of a control plane of another provider that are its own, in their order (P14). */
export const OTHER_CONTROL_PLANE_SECTIONS: readonly string[] = [
  "status",
  "place",
  "replicas",
  "versions",
  "contract",
  "machines",
  "conditions",
];

/** The test id of a section of the details of a control plane, by its name in one of the two lists above. */
export function controlPlaneSectionTestId(section: string): string {
  return section === "status" || section === "conditions"
    ? `capi-details-section-${section}`
    : `capi-control-plane-section-${section}`;
}

/** The sections of the details of a KubeadmControlPlaneTemplate, in their order (P13). */
export const CONTROL_PLANE_TEMPLATE_SECTIONS: readonly string[] = ["status", "rollout", "remediation", "template"];

/** The test id of a section of the details of a KubeadmControlPlaneTemplate, all of them its own. */
export function templateSectionTestId(section: string): string {
  return `capi-template-details-section-${section}`;
}

/** What the address of an object of the page names, `<group>/<kind>/<namespace>/<name>` (P7). */
export interface ControlPlaneAddress {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
}

/** The value of the parameter `details` that names a control plane or a template. */
export function controlPlaneAddressOf({ kind, namespace, name }: ControlPlaneAddress): string {
  return `controlplane.cluster.x-k8s.io/${kind}/${namespace}/${name}`;
}

/** The parameters of the page: the Cluster of its filter, `<namespace>/<name>`, and the object of its details. */
export interface ControlPlanesParams {
  readonly cluster?: string;
  readonly details?: string;
}

/** The address of the page of the control planes. */
export function controlPlanesAddress(params: ControlPlanesParams = {}): string {
  const search = new URLSearchParams({
    ...(params.cluster === undefined ? {} : { cluster: params.cluster }),
    ...(params.details === undefined ? {} : { details: params.details }),
  });

  return `${extensionPageAddress(CONTROL_PLANES_PAGE)}${search.size === 0 ? "" : `?${search}`}`;
}

/** Opens the page of the control planes by its address and waits until its list shows its head. */
export async function openControlPlanesPage(
  frame: Frame,
  params: ControlPlanesParams = {},
  options: { readonly navigated?: () => Promise<void> } = {},
): Promise<Locator> {
  return openListPage(frame, CONTROL_PLANE_LIST, controlPlanesAddress(params), options);
}

/** A row of the list as the sessions read it from the cells of the page. */
export interface ReadControlPlaneRow {
  readonly name: string;
  readonly namespace: string;
  readonly cluster: string;
  // Whether the Cluster is a link to its details, or text with why (P2).
  readonly clusterIsLink: boolean;
  readonly kind: string;
  readonly replicas: string;
  readonly version: string;
  readonly initialized: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for a control plane with none.
  readonly health: string;
  readonly tone: string;
  readonly stale: boolean;
  readonly status: string;
}

// Each row that the list draws now, read in the frame from its cells by their test ids. The address of a row is
// `<group>/<kind>/<namespace>/<name>`, so its namespace is the third part (P7).
function drawnRows(page: Locator): Promise<ReadControlPlaneRow[]> {
  return rowsOfList(page, CONTROL_PLANE_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (testId: string) => row.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
      const text = (testId: string) => (one(testId)?.textContent ?? "").trim();
      const address = row.querySelector<HTMLElement>("[data-capi-control-plane]")?.dataset.capiControlPlane ?? "";
      const health = one("capi-control-plane-health");

      return {
        name: text("capi-control-plane-name"),
        namespace: address.split("/")[2] ?? "",
        cluster: text("capi-control-plane-cluster"),
        clusterIsLink: one("capi-control-plane-cluster-link") !== null,
        kind: text("capi-control-plane-kind"),
        replicas: text("capi-control-plane-replicas"),
        version: text("capi-control-plane-version"),
        initialized: text("capi-control-plane-initialized"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-control-plane-activity"]')].map(
          (mark) => ({
            word: mark.dataset.word ?? "",
            state: mark.dataset.state ?? "",
            tone: mark.dataset.tone ?? "",
          }),
        ),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        tone: health?.dataset.tone ?? "",
        stale: one("capi-control-plane-stale") !== null,
        status: text("capi-control-plane-status"),
      };
    }),
  );
}

/**
 * Every row of the list, in its order, read by scrolling the virtual list of the host. A row is kept once by its
 * namespace and its name: no two control planes of the fixtures, whatever their kinds, share both.
 */
export async function controlPlaneRows(page: Locator): Promise<ReadControlPlaneRow[]> {
  return everyRow(page, CONTROL_PLANE_LIST, drawnRows);
}

/** The row of a control plane, found by a search of its name once the list shows only the rows that the search keeps. */
export async function controlPlaneRow(page: Locator, name: string): Promise<Locator> {
  return rowBySearch(page, CONTROL_PLANE_LIST, name);
}

/** The row of a control plane as the sessions read it, found by `controlPlaneRow`. */
export async function readControlPlaneRow(page: Locator, name: string): Promise<ReadControlPlaneRow> {
  await controlPlaneRow(page, name);

  const rows = (await drawnRows(page)).filter((each) => each.name === name);

  if (rows.length !== 1) {
    throw new Error(`The search of ${name} kept ${rows.length} rows of that name, not one`);
  }
  return rows[0];
}

/** The drawer of the details over the page. */
export function controlPlaneDrawer(frame: Frame): Locator {
  return frame.getByTestId(CONTROL_PLANE_DRAWER);
}

/** Waits until the drawer shows the control plane of a kind and a name with no spinner, and gives its view. */
export async function controlPlaneDetailsOf(
  frame: Frame,
  { kind, name }: Pick<ControlPlaneAddress, "kind" | "name">,
): Promise<Locator> {
  const view = await drawerDetailsOf(frame, { ...CONTROL_PLANE_LIST, kind }, name);

  await settledView(view, `the details of the ${kind} ${name}`);
  return view;
}

/**
 * Waits until the drawer shows the KubeadmControlPlaneTemplate of a name as it was read, and gives its view (P13). The
 * drawer has its title before the template was read, so the wait is for the Status section of the view inside it, and for
 * no spinner left, that of the events among them.
 */
export async function controlPlaneTemplateOf(frame: Frame, name: string): Promise<Locator> {
  const title = `KubeadmControlPlaneTemplate: ${name}`;
  const drawer = controlPlaneDrawer(frame);
  const view = drawer.getByTestId(CONTROL_PLANE_TEMPLATE_VIEW);

  await until(`the details titled "${title}"`, async () => (await titleOf(drawer)) === title);
  await until(
    `the details of the KubeadmControlPlaneTemplate ${name}, read and with no spinner`,
    async () =>
      (await view.getByTestId(templateSectionTestId("status")).count()) > 0 &&
      (await view.locator(".Spinner").count()) === 0,
  );
  return view;
}

// The text of each section that a view shows, by its name, in the order in which the view draws the sections:
// `sectionTexts` gives them in the order in which it is asked for them, which tells one that is missing and never one out
// of its place (P5, P13, P14).
async function sectionsAsDrawn(
  view: Locator,
  sections: readonly (readonly [name: string, testId: string])[],
  leftOut?: readonly string[],
): Promise<Record<string, string>> {
  const texts = await sectionTexts(view, sections, leftOut);
  const names = new Map(sections.map(([name, testId]) => [testId, name]));
  const drawn = await view.evaluate(
    (element, testIds) =>
      [...element.querySelectorAll<HTMLElement>("[data-testid]")]
        .map(({ dataset }) => dataset.testid ?? "")
        .filter((testId) => testIds.includes(testId)),
    [...names.keys()],
  );

  return Object.fromEntries(
    drawn
      .map((testId) => names.get(testId) ?? "")
      .filter((name) => name in texts)
      .map((name) => [name, texts[name]]),
  );
}

/**
 * The text of each section that a view of a control plane shows, by its name, in the order in which the view draws them,
 * without the test ids of `leftOut`.
 */
export async function readControlPlaneSections(
  view: Locator,
  sections: readonly string[] = KUBEADM_CONTROL_PLANE_SECTIONS,
  leftOut: readonly string[] = [],
): Promise<Record<string, string>> {
  return sectionsAsDrawn(
    view,
    sections.map((section) => [section, controlPlaneSectionTestId(section)] as const),
    leftOut,
  );
}

/** The text of each section that the view of a KubeadmControlPlaneTemplate shows, by its name, in the order drawn. */
export async function readTemplateSections(view: Locator): Promise<Record<string, string>> {
  return sectionsAsDrawn(
    view,
    CONTROL_PLANE_TEMPLATE_SECTIONS.map((section) => [section, templateSectionTestId(section)] as const),
  );
}

/** A condition of a member as its cell shows it; undefined weight and reason for N/A (P10). */
export interface ReadMemberCondition {
  readonly weight: string | undefined;
  readonly reason: string | undefined;
}

/** A row of the table of the Members, as the frame draws it (P10). */
export interface ReadMember {
  // Whole, whatever the table cuts of it.
  readonly name: string;
  // The word of the mark of `UpToDate`, when the cell has one, and the versions after it.
  readonly version: string;
  // The marks of the cell State in the order in which it draws them: the word of each activity, with its state after it
  // when it is not Progressing, the health, or N/A, and the mark stale.
  readonly state: readonly string[];
  // By the title of the column, in the order of the columns.
  readonly conditions: Readonly<Record<string, ReadMemberCondition>>;
}

// The box of the table of the Members, which has the floor and the steps taken in its attributes.
const MEMBERS_BOX = "capi-control-plane-members-box";

/**
 * The rows of the table of the Members, in their order; none for a control plane with no table. The text of a cell is
 * whole whatever the width of the table: the stylesheet cuts and hides, and takes nothing out of the document.
 */
export async function readMembers(view: Locator): Promise<ReadMember[]> {
  const tables = await view.getByTestId(MEMBERS_BOX).evaluateAll((boxes) =>
    boxes.map((box) => {
      const words = (element: Element | null | undefined) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
      const titles = [...box.querySelectorAll(".TableHead .TableCell")].map(words);

      return [...box.querySelectorAll('[data-testid="capi-control-plane-member"]')].map((row) => {
        const one = (testId: string) => row.querySelector<HTMLElement>(`[data-testid="capi-control-plane-${testId}"]`);
        const version = one("member-version");
        const versionMark = one("member-version-mark")?.dataset.word;
        const cells = [...row.querySelectorAll(".TableCell")];

        return {
          name: words(one("member-name")),
          version:
            versionMark === undefined
              ? words(version)
              : `${versionMark} ${words(version).slice(versionMark.length).trim()}`,
          state: [
            ...row.querySelectorAll<HTMLElement>(
              ["activity", "state-health", "health", "stale"]
                .map((mark) => `[data-testid="capi-control-plane-member-${mark}"]`)
                .join(", "),
            ),
          ].flatMap((mark) => {
            if (mark.dataset.testid !== "capi-control-plane-member-state-health") {
              return [[mark.dataset.word, mark.dataset.state].filter((part) => part).join(" ")];
            }
            // What stands around the health and the mark stale: with no health, a text of its own.
            return one("member-health") === null ? [(mark.firstChild?.textContent ?? "").trim()] : [];
          }),
          // The cells after those of the Machine, of its Version and of its State, each under its title.
          conditions: Object.fromEntries(
            cells.slice(3).map((cell, index) => {
              const weight = cell.querySelector<HTMLElement>('[data-testid="capi-control-plane-member-weight"]');
              const reason = cell.querySelector('[data-testid="capi-control-plane-member-reason"]');

              return [
                titles[index + 3] ?? `column ${index + 4}`,
                {
                  weight: weight?.dataset.word,
                  reason: reason === null ? undefined : words(reason),
                },
              ];
            }),
          ),
        };
      });
    }),
  );

  // A value that a cell does not have is lost on the way from the frame: it is given back here, undefined.
  return tables.flat().map((member) => ({
    ...member,
    conditions: Object.fromEntries(
      Object.entries(member.conditions).map(([title, { weight, reason }]) => [title, { weight, reason }]),
    ),
  }));
}

/** The boxes of the table of the Members at the width that the drawer has, in CSS pixels (P10). */
export interface ReadMembersBoxes {
  readonly boxWidth: number;
  readonly scrollWidth: number;
  // The floor and the steps that the box says it has, `data-floor` and `data-steps`.
  readonly floor: number;
  readonly steps: readonly string[];
  // The width of each column, by its title.
  readonly widths: Readonly<Record<string, number>>;
  // Whether the drawer around the box scrolls sideways for something that the view draws.
  readonly drawerScrolls: boolean;
  // The marks and the activities that are not whole, each by its row and its word, `<Machine>: <word>`, and the end of a
  // name, `<Machine>: its name`, in which the Machines of one control plane differ. One that a step hid is none of them.
  readonly cutMarks: readonly string[];
  // The cells of more than one line, and the parts of one cell whose boxes overlap, each by its row and its column.
  readonly severalLines: readonly string[];
  readonly overlaps: readonly string[];
}

/**
 * The boxes of the table of the Members, as the frame draws them now. The table follows the width of its box one frame
 * and more after the drawer changed it, so a session reads them until the steps are those of the width that it reads.
 */
export async function readMembersBoxes(view: Locator): Promise<ReadMembersBoxes> {
  const box = view.getByTestId(MEMBERS_BOX);
  const [drawerScrolls = false] = await box.evaluateAll(drawersScrollAround);
  const read = await box.evaluate((element) => {
    const words = (each: Element | null | undefined) => (each?.textContent ?? "").replace(/\s+/g, " ").trim();
    const shown = (each: Element) => each.getAttribute("role") !== "tooltip" && each.getClientRects().length > 0;
    const hides = (each: Element) => ["hidden", "clip"].includes(getComputedStyle(each).overflowX);
    // A part of a cell is whole when it hides nothing of itself and no element around it, up to the cell, cuts it. A
    // pixel is the rounding of the widths.
    const isCut = (part: Element, cell: Element) => {
      const { right } = part.getBoundingClientRect();

      if (hides(part) && part.scrollWidth > part.clientWidth + 1) return true;
      if (right > cell.getBoundingClientRect().right + 1) return true;
      for (let around = part.parentElement; around !== null && around !== cell; around = around.parentElement) {
        if (hides(around) && right > around.getBoundingClientRect().right + 1) return true;
      }
      return false;
    };
    // The parts of a cell of marks, in their order: each mark, and each text beside the marks. A part is an element drawn
    // with a width and a height, as the walk of the pass reads it (`readLayout` of `pre-review-walk.ts`): after the text
    // of a badge with a tooltip the host puts an empty element, as wide as the badge where it is a block and of no height.
    const partsOf = (around: Element): { text: string; left: number; right: number }[] =>
      [...around.children].filter(shown).flatMap((part) => {
        if (!part.hasAttribute("data-tone") && part.querySelector("[data-tone]") !== null) return partsOf(part);

        const { left, right, width, height } = part.getBoundingClientRect();

        return width === 0 || height === 0 ? [] : [{ text: words(part), left, right }];
      });
    const titles = [...element.querySelectorAll(".TableHead .TableCell")];
    const cutMarks: string[] = [];
    const cells: {
      row: string;
      testId: string;
      texts: { top: number; height: number }[][];
      parts: { text: string; left: number; right: number }[];
    }[] = [];

    for (const row of element.querySelectorAll('[data-testid="capi-control-plane-member"]')) {
      const name = row.querySelector('[data-testid="capi-control-plane-member-name"]');

      [...row.querySelectorAll(".TableCell")].forEach((cell, index) => {
        const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
        const texts: { top: number; height: number }[][] = [];

        for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
          const range = document.createRange();

          range.selectNodeContents(text);
          texts.push(
            [...range.getClientRects()]
              .filter(({ width, height }) => width > 0 && height > 0)
              .map(({ top, height }) => ({ top, height })),
          );
        }
        cells.push({
          row: words(name),
          testId: words(titles[index]),
          texts,
          parts: [...cell.querySelectorAll('[data-testid^="capi-control-plane-member-"]')]
            .filter((each) => each.parentElement?.closest('[data-testid^="capi-control-plane-member-"]') === null)
            .flatMap(partsOf),
        });
        for (const mark of cell.querySelectorAll<HTMLElement>("[data-tone]")) {
          if (shown(mark) && isCut(mark, cell)) cutMarks.push(`${words(name)}: ${mark.dataset.word}`);
        }

        // The end of the name is the last of its parts, an element with none inside it.
        const end = name !== null && cell.contains(name) ? [...name.querySelectorAll("span")].at(-1) : undefined;

        if (end !== undefined && isCut(end, cell)) cutMarks.push(`${words(name)}: its name`);
      });
    }
    return {
      boxWidth: element.clientWidth,
      scrollWidth: element.scrollWidth,
      floor: Number(element.getAttribute("data-floor")),
      steps: (element.getAttribute("data-steps") ?? "").split(" ").filter((step) => step !== ""),
      widths: Object.fromEntries(titles.map((title) => [words(title), title.getBoundingClientRect().width])),
      cutMarks,
      cells,
    };
  });
  const { cells, ...boxes } = read;

  return {
    ...boxes,
    drawerScrolls,
    severalLines: cells
      .filter(({ texts }) => texts.some((text) => linesOf(text) > 1))
      .map(({ row, testId }) => `${row}: ${testId}`),
    overlaps: partsProblems(cells),
  };
}
