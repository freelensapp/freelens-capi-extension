/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the page of the IP addresses and of the details of an IPAddressClaim and of an IPAddress (SPEC-0015, P1 to
// P9), shared by their session, by the walk of the pass, by the restricted session and by that of the events. A cell of
// the page is found by its test id, never by the class of its column (TESTING.md, "How a session finds a cell"). Its
// name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { extensionPageAddress } from "./extension-helpers";
import { everyRowOrNone, openListPage, rowsOfList } from "./list-page";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { ListKind } from "./list-page";

/** The id of the page of the IP addresses, which its registration gives (SPEC-0015, "Two pages"). */
export const IP_ADDRESSES_PAGE = "ip-addresses";

/** The one drawer of the details over the page, titled "IPAddressClaim: <name>" or "IPAddress: <name>". */
export const IP_ADDRESS_DRAWER = "capi-ip-address-claim-details";

/** The view of an IPAddressClaim, in its drawer and in the panel of the host. */
export const IP_ADDRESS_CLAIM_VIEW = "capi-ip-address-claim-details-view";

/** The view of an IPAddress, in the same drawer and in the panel of the host. */
export const IP_ADDRESS_VIEW = "capi-ip-address-details-view";

/** The chip of the filter by a Cluster in the header of the page. */
export const IP_ADDRESSES_CHIP = "capi-ip-addresses-cluster-chip";

/** The list of the IPAddressClaims, for the readers of `list-page.ts`. */
export const IP_ADDRESS_LIST: ListKind = {
  kind: "IPAddressClaim",
  plural: "IPAddressClaims",
  pageTestId: "capi-ip-addresses",
  cellTestId: "capi-ip-address-claim",
  nameAttribute: "data-capi-ip-address-claim",
  drawerTestId: IP_ADDRESS_DRAWER,
};

/** The titles of the columns of the list, in their order (SPEC-0015, P1). */
export const IP_ADDRESS_COLUMNS = [
  "Name",
  "Namespace",
  "Cluster",
  "Machine",
  "Pool",
  "Address",
  "Activity",
  "Condition",
  "Status",
  "Age",
] as const;

/** A row of the list as the sessions read it from the cells of the page. */
export interface ReadIPAddressRow {
  readonly name: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly machine: string;
  // `<Kind> <name>`, as the cell writes it.
  readonly pool: string;
  // The address with its prefix, or N/A.
  readonly address: string;
  readonly activities: readonly { readonly word: string; readonly state: string; readonly tone: string }[];
  // The word of the Condition, or N/A for a claim that is deleting.
  readonly health: string;
  readonly stale: boolean;
  readonly status: string;
}

/** The parameters of the page: the Cluster of the chip, and a claim or `address/<namespace>/<name>` in the details. */
export interface IPAddressesParams {
  readonly cluster?: string;
  readonly details?: string;
}

/**
 * The sections of a view of the details, in their order, each as many times as the view holds it, and the text of each by
 * its name, the first of a name: a line for each row, `<name>: <value>`, for each row of a table, its cells apart by
 * `" | "`, and for each other text, without the title of the section and without the controls that copy a text.
 */
export interface ReadDetailsSections {
  readonly sections: readonly string[];
  readonly texts: Readonly<Record<string, string>>;
}

/** The notice of the addresses with no claim as the page shows it (P9). */
export interface ReadUnclaimedNotice {
  readonly title: string;
  readonly lines: readonly string[];
}

/** The address of the page of the IP addresses, with its parameters. */
export function ipAddressesAddress(params: IPAddressesParams = {}): string {
  const query = new URLSearchParams();

  if (params.cluster !== undefined) query.set("cluster", params.cluster);
  if (params.details !== undefined) query.set("details", params.details);

  const search = query.toString();

  return `${extensionPageAddress(IP_ADDRESSES_PAGE)}${search === "" ? "" : `?${search}`}`;
}

/** Opens the page of the IP addresses by its address and waits until its list shows its head. */
export async function openIPAddressesPage(frame: Frame, params: IPAddressesParams = {}): Promise<Locator> {
  return openListPage(frame, IP_ADDRESS_LIST, ipAddressesAddress(params));
}

// Each row that the list draws now, read in the frame from its cells by their test ids: a link and a button give their
// text with that of their cell.
function drawnRows(page: Locator): Promise<ReadIPAddressRow[]> {
  return rowsOfList(page, IP_ADDRESS_LIST).evaluateAll((rows) =>
    rows.map((row) => {
      const one = (column: string) => row.querySelector<HTMLElement>(`[data-testid="capi-ip-address-claim-${column}"]`);
      const text = (column: string) => (one(column)?.textContent ?? "").trim();
      const address = row.querySelector<HTMLElement>("[data-capi-ip-address-claim]")?.dataset.capiIpAddressClaim ?? "";
      const health = one("health");

      return {
        name: text("name"),
        namespace: address.includes("/") ? address.slice(0, address.indexOf("/")) : "",
        cluster: text("cluster"),
        machine: text("machine"),
        pool: text("pool"),
        address: text("address"),
        activities: [...row.querySelectorAll<HTMLElement>('[data-testid="capi-ip-address-claim-activity"]')].map(
          (mark) => ({
            word: mark.dataset.word ?? "",
            state: mark.dataset.state ?? "",
            tone: mark.dataset.tone ?? "",
          }),
        ),
        health: health?.dataset.word ?? (health?.textContent ?? "").trim(),
        stale: one("stale") !== null,
        status: text("status"),
      };
    }),
  );
}

/**
 * Every row of the list, in its order, read by scrolling the virtual list of the host once no cell of a row shows the
 * spinner, those of the Machine, of the pool and of the address among them; none once the list says why it has none.
 */
export async function ipAddressRows(page: Locator): Promise<ReadIPAddressRow[]> {
  return everyRowOrNone(page, IP_ADDRESS_LIST, drawnRows);
}

/** The addresses of the claims that the list draws, each `<namespace>/<name>`, in the order of the list. */
export async function ipAddressClaimAddresses(page: Locator): Promise<string[]> {
  return page
    .locator("[data-capi-ip-address-claim]")
    .evaluateAll((names) => names.map((name) => name.getAttribute("data-capi-ip-address-claim") ?? ""));
}

/** The cell of a column of the row of a claim, by its address, `<namespace>/<name>`. */
export function ipAddressCell(page: Locator, address: string, column: string): Locator {
  return page
    .locator(`.TableRow:has([data-capi-ip-address-claim="${address}"])`)
    .getByTestId(`capi-ip-address-claim-${column}`);
}

/** The parts of the notice of the addresses with no claim (`src/renderer/pages/unclaimed-addresses.tsx`; P9). */
export const UNCLAIMED_NOTICE = "capi-unclaimed-addresses";
export const UNCLAIMED_ENTRY = "capi-unclaimed-addresses-entry";
export const UNCLAIMED_ALL = "capi-unclaimed-addresses-all";

/**
 * The notice of the addresses with no claim as the page shows it now, its title and its lines; null when the page draws
 * none. It comes with the reads of the claims and of the addresses, so a caller that expects one polls it, and one that
 * expects none reads the rows first.
 */
export async function unclaimedNotice(page: Locator): Promise<ReadUnclaimedNotice | null> {
  const [notice] = await page.getByTestId(UNCLAIMED_NOTICE).evaluateAll((notices) =>
    notices.map((element) => {
      const words = (testId: string) =>
        [...element.querySelectorAll(`[data-testid="${testId}"]`)].map((found) =>
          (found.textContent ?? "").replace(/\s+/g, " ").trim(),
        );

      return {
        title: words("capi-unclaimed-addresses-title").join(" "),
        lines: words("capi-unclaimed-addresses-entry"),
      };
    }),
  );

  return notice ?? null;
}

/** The drawer of the details of a claim or of an address over the page. */
export function ipAddressDrawer(frame: Frame): Locator {
  return frame.getByTestId(IP_ADDRESS_DRAWER);
}

/**
 * The view of a claim, `<namespace>/<name>`, or of an address, `address/<namespace>/<name>`, in the drawer over the page,
 * once its title and its view show it: an address that is not deleting has no Status section to wait for.
 */
export async function ipAddressDetailsOf(frame: Frame, details: string): Promise<Locator> {
  const parts = details.split("/");
  const isAddress = parts.length === 3;
  const title = `${isAddress ? "IPAddress" : "IPAddressClaim"}: ${parts.at(-1)}`;
  const drawer = ipAddressDrawer(frame);
  // The one drawer shows either view, each with a section Address of its own kind.
  const view = drawer.getByTestId(isAddress ? IP_ADDRESS_VIEW : IP_ADDRESS_CLAIM_VIEW);
  const section = isAddress ? "capi-ip-address-section-address" : "capi-ip-address-claim-section-address";

  await until(`the details of ${details}, titled "${title}"`, async () => (await titleOf(drawer)) === title);
  await until(
    `the details of ${details} to show the section Address`,
    async () => (await view.getByTestId(section).count()) === 1,
  );
  return view;
}

/**
 * The sections of a view, from its element, whatever stands before the name of each in its test id. The sessions run it in
 * the frame, which gets it as its text: it names nothing of this module. The unit tests read with it what the extension
 * renders.
 */
export function sectionsIn(view: Element): { name: string; text: string }[] {
  const words = (element: Element | null) => (element?.textContent ?? "").replace(/\s+/g, " ").trim();
  const row = ".DrawerItem, .TableRow, .TableHead";

  return [...view.querySelectorAll('[data-testid*="-section-"]')].map((section) => {
    const copy = section.cloneNode(true) as Element;
    const testId = section.getAttribute("data-testid") ?? "";

    for (const left of copy.querySelectorAll('.DrawerTitle, h6, [data-testid$="-copy"], .Icon')) left.remove();

    // Each row, whole with those inside it, and each child of the section that holds none, in the order of the document.
    const lines = [...copy.querySelectorAll(`:scope > *, ${row}`)]
      .filter((element) =>
        element.matches(row) ? !element.parentElement?.closest(row) : element.querySelector(row) === null,
      )
      .map((element) => {
        const name = element.querySelector(":scope > .name");
        const cells = [...element.querySelectorAll(".TableCell")];

        if (element.matches(".DrawerItem") && name !== null) {
          return `${words(name)}: ${words(element.querySelector(":scope > .value"))}`;
        }
        return cells.length > 0 ? cells.map(words).join(" | ") : words(element);
      });

    return {
      name: testId.slice(testId.indexOf("-section-") + "-section-".length),
      text: lines.filter((line) => line !== "").join("\n"),
    };
  });
}

/**
 * What a frame draws now, from its body, as it is written: the texts, and with them the attributes, as a title or a link.
 * The details of the host are left out: they show the object as it is, metadata included. The sessions run it in the
 * frame, which gets it as its text: it names nothing of this module.
 */
export function drawnIn(body: Element): string {
  const shown = body.cloneNode(true) as Element;

  for (const left of shown.querySelectorAll("script, style, .KubeObjectDetails")) left.remove();
  return shown.outerHTML;
}

/** The tooltips that a view gave when each of its elements that has one was told that the pointer is over it. */
export interface ReadTooltips {
  readonly targets: number;
  readonly tooltips: readonly string[];
}

/**
 * Every tooltip of a view, from its element, as it is written: the host draws one, in the body, only while the pointer is
 * over its target, whose id it makes (freelens:packages/ui-components/tooltip/src/withTooltip.tsx:31 and
 * tooltip.tsx:86-146), so each target is told that the pointer came, and then that it left. A caller whose view gives
 * fewer tooltips than targets reads again. The sessions run it in the frame, which gets it as its text: it names nothing
 * of this module.
 */
export async function tooltipsIn(view: Element): Promise<ReadTooltips> {
  const targets = [...view.querySelectorAll('[id^="tooltip_target_"]')];
  const tell = async (event: string) => {
    for (const target of targets) target.dispatchEvent(new MouseEvent(event));
    await new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));
  };

  await tell("mouseenter");

  const tooltips = [...view.ownerDocument.querySelectorAll('[role="tooltip"]')].map((tooltip) => tooltip.outerHTML);

  await tell("mouseleave");
  return { targets: targets.length, tooltips };
}

/**
 * The sections of a view that stands anywhere, once it shows a section, by its test id, and no spinner: a view that
 * mounts shows its frame before its sections.
 */
export async function settledSections(view: Locator, what: string, section: string): Promise<ReadDetailsSections> {
  await until(
    `${what} to show its sections, with no spinner`,
    async () =>
      (await view.locator(`[data-testid$="-section-${section}"]`).count()) === 1 &&
      (await view.locator(".Spinner").count()) === 0,
  );

  const read = await view.evaluate(sectionsIn);

  return {
    sections: read.map(({ name }) => name),
    texts: Object.fromEntries([...read].reverse().map(({ name, text }) => [name, text])),
  };
}

/** The sections of a view of a claim or of an address that stands anywhere, once it shows no spinner. */
export async function readIPAddressSections(view: Locator, what: string): Promise<ReadDetailsSections> {
  return settledSections(view, what, "address");
}
