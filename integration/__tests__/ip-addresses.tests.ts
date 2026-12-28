/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the IP addresses and of the runtime extensions in Freelens dev (SPEC-0015, "Tests", "In Freelens"), on
// the cluster of the definitions, in the full scope alone. It reads the fixtures of `ip-addresses` and the ExtensionConfigs,
// applied a few minutes before it: the tone of a claim that names no Cluster, or one that is not there, changes
// `IP_ADDRESSES_WINDOW_SECONDS` seconds after the creation of the claim, and the session fails at its start, with the
// command to run, when too little of that time is left. What it expects is in `ip-address-expectations.ts` and in
// `extension-config-expectations.ts`. It checks:
//
// 1. every row of the claims in the default order, cell by cell, with the tooltips that say why; the titles of the columns;
//    and at three widths of the window that no text is cut without an ellipsis and that nothing scrolls sideways (P1, P2);
// 2. the details of five claims, section by section, their Cluster, their Machine and the copy of the address; the address
//    of a row, which opens the details of its IPAddress and gets the focus back; the narrowest drawer (P5, P7, P8);
// 3. the pool of a row, which opens in the details of the host (P4);
// 4. the door of the details of a Cluster, which gives the chip and the claims of that Cluster; the chip goes away, and
//    comes back with the history (P1, P13);
// 5. the notice of the addresses with no claim, the address opened from it, and the search of an address (P3, P9);
// 6. a claim in the tree of its Cluster, whose sections Pool and Address say what its details say (P7);
// 7. a claim and an address in the details of the host (P7);
// 8. every row of the ExtensionConfigs, as in 1, and the details of each, with the last discovery that worked and the count
//    of the namespaces that a selector takes; the narrowest drawer; one of them in the details of the host (P10, P11);
// 9. the door from the class whose upgrade plan names a handler to its ExtensionConfig and back, that of the class whose plan
//    names a handler that the ExtensionConfig no longer has, and an ExtensionConfig that is not there (P11, P13);
// 10. last, "Safety": no request of the frame that is not a GET, none for a Secret or for a Service, and none at a version
//    that no view reads, in the whole session. Every text that the steps read, the tooltips and the metadata of the drawers
//    of the extension among them, holds no value that the fixtures mark as one that no view may show (P14); the
//    metadata of the host in its own drawer are its own.
//
// Its planted runs: TEST_PLANT_IP_ADDRESSES_ROW expects another address in a row, which step 1 sees;
// TEST_PLANT_IP_ADDRESSES_DETAILS another message in the details of `exhausted`, step 2; TEST_PLANT_IP_ADDRESSES_NOTICE
// another count in the notice, step 5; TEST_PLANT_IP_ADDRESSES_TREE another address in the tree, step 6;
// TEST_PLANT_RUNTIME_EXTENSIONS_ROW other handlers in a row and TEST_PLANT_RUNTIME_EXTENSIONS_DETAILS another handler in the
// details of `not-discovered`, step 8; TEST_PLANT_NEVER_SHOWN writes a marker into an attribute of the page of the claims,
// step 1, and TEST_PLANT_NEVER_SHOWN_TOOLTIP into a tooltip of the page of the runtime extensions, step 8; and, each
// a branch of step 10, which fails on its own assertion, TEST_PLANT_WRITE patches a label of a claim from the frame, which
// the end of the session removes; TEST_PLANT_SECRET_READ lists the Secrets of the namespace of the fixtures;
// TEST_PLANT_SERVICE_READ its Services; and TEST_PLANT_V1BETA1_READ its IPAddressClaims at `v1beta1`. That namespace holds
// no Secret and no Service.
//
// With TEST_SCREENSHOTS_DIR it takes screenshots of the two lists, of the notice, of the chip, of the details, of the node
// and of the panels, in the theme of the profile, which TEST_THEME and TEST_THEME_VARIANT check: a run for each theme gives
// both.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { clusterClassDetailsOf, drawersScrollAround, openClusterClassesPage } from "./cluster-classes-page";
import { clusterDetailsOf, openClusterDetails } from "./cluster-topology-page";
import { firstDrawerWidth, LEAST_DRAWER_WIDTH, setDrawerWidth } from "./drawer-width";
import {
  EXPECTED_EXTENSION_CONFIGS,
  GONE_PLAN_CLASS,
  PLAN_CLASS,
  SELECTED_NAMESPACE,
} from "./extension-config-expectations";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  extensionPageAddress,
  installExtension,
  navigateCluster,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import {
  claimsInTheDefaultOrder,
  EXPECTED_IP_ADDRESS_CLAIMS,
  EXPECTED_IP_ADDRESSES,
  EXPECTED_UNCLAIMED,
  IP_ADDRESSES_MACHINE,
  IP_ADDRESSES_STATE,
} from "./ip-address-expectations";
import {
  claimListProblems,
  extensionListProblems,
  keptProblems,
  LEAST_SECONDS_FOR_THE_ROWS,
  listBoxesProblems,
  neverShownProblems,
  POOL_NOT_READ_IN_TREE,
  requestProblems,
  sectionProblems,
  treeSectionProblems,
  windowProblem,
} from "./ip-addresses-checks";
import {
  drawnIn,
  IP_ADDRESS_CLAIM_VIEW,
  IP_ADDRESS_COLUMNS,
  IP_ADDRESS_LIST,
  IP_ADDRESS_VIEW,
  IP_ADDRESSES_CHIP,
  IP_ADDRESSES_PAGE,
  ipAddressCell,
  ipAddressClaimAddresses,
  ipAddressDetailsOf,
  ipAddressDrawer,
  ipAddressRows,
  openIPAddressesPage,
  readIPAddressSections,
  tooltipsIn,
  UNCLAIMED_ALL,
  UNCLAIMED_ENTRY,
  UNCLAIMED_NOTICE,
  unclaimedNotice,
} from "./ip-addresses-page";
import { cutCells, listBoxesIn, searchList } from "./list-page";
import { machineDetailsOf } from "./machines-page";
import { expandRootEntry } from "./pre-review-walk";
import { requestsBetween } from "./request-checks";
import {
  EXTENSION_CONFIG_COLUMNS,
  EXTENSION_CONFIG_LIST,
  EXTENSION_CONFIG_VIEW,
  extensionConfigCell,
  extensionConfigDetailsOf,
  extensionConfigDrawer,
  extensionConfigRows,
  openRuntimeExtensionsPage,
  RUNTIME_EXTENSIONS_PAGE,
  readExtensionConfigSections,
} from "./runtime-extensions-page";
import { checkTheme, makeScreenshotsFolder, screenshotsFolder, settle, shoot } from "./theme-shots";
import { openTree, rendered, titleOf, tooltipLines, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession } from "./extension-helpers";
import type { ExpectedIPAddress, ExpectedIPAddressClaim } from "./ip-address-expectations";
import type { WholeColumn } from "./ip-addresses-checks";
import type { ReadDetailsSections, ReadTooltips } from "./ip-addresses-page";
import type { ListKind } from "./list-page";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

// The size of the window of the session, as the other sessions have it, and the widths at which it reads the boxes of the
// lists: the narrowest that the columns are made for, the window of the session and a wide one.
const VIEWPORT = { width: 1280, height: 900 };
const WINDOW_WIDTHS = [1024, VIEWPORT.width, 1920];

const CLAIMS = "ipaddressclaims.v1beta2.ipam.cluster.x-k8s.io";
const PLANTED_LABEL = "freelens-capi-planted";

const addressOf = (name: string) => `${IP_ADDRESSES_STATE}/${name}`;
const nameOf = (address: string) => address.slice(address.indexOf("/") + 1);

function expectedClaim(name: string): ExpectedIPAddressClaim {
  const found = EXPECTED_IP_ADDRESS_CLAIMS.find((claim) => claim.name === name);

  if (found === undefined) throw new Error(`The session expects no IPAddressClaim ${name}`);
  return found;
}

function expectedAddress(name: string): ExpectedIPAddress {
  const found = EXPECTED_IP_ADDRESSES.find((address) => address.name === name);

  if (found === undefined) throw new Error(`The session expects no IPAddress ${name}`);
  return found;
}

// The sections of a view in the details of the host, which shows the metadata and the events of its own (P7, P11).
function inThePanel(sections: ExpectedIPAddress["sections"]): ExpectedIPAddress["sections"] {
  const { metadata: _metadata, events: _events, ...own } = sections;

  return own;
}

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the IP addresses: ${reason}`);
    console.warn(`Skipping the session of the IP addresses: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true })) ? await open() : undefined;

describe.skipIf(definitions === undefined)(
  "the IP addresses and the runtime extensions in Freelens (SPEC-0015)",
  () => {
    const cluster = definitions as DefinitionsSession;
    let session: AppSession | undefined;
    let frame: Frame | undefined;
    let recorder: ReturnType<typeof recordRequests> | undefined;
    // The moment from which the frame shows a page of the extension: the host may show before it the page that it restored
    // as the cluster opened, whose requests are its own.
    let from = Number.POSITIVE_INFINITY;
    // The creation of the oldest claim whose tone turns, on the cluster.
    let oldest = 0;
    // The names of the claims in the default order of the list, by the times that the cluster gave them.
    let order: string[] = [];
    // The planted write that the end of the session undoes, once it was sent.
    let planted = false;

    function opened(): { session: AppSession; frame: Frame } {
      if (!session || !frame) throw new Error("The cluster is not open");
      return { session, frame };
    }

    // The IPAddressClaims of the fixtures, as the cluster holds them.
    function claimsOfTheCluster(): KubeObject[] {
      const listed = cluster.kubectl(["get", CLAIMS, "--namespace", IP_ADDRESSES_STATE, "--output", "json"]);

      return (JSON.parse(listed) as { items: KubeObject[] }).items;
    }

    // The page and the parameters of the address of the frame that hold a value.
    function shownAddress(): { page: string; params: Record<string, string> } {
      const url = new URL(opened().frame.url());

      return {
        page: url.pathname,
        params: Object.fromEntries([...url.searchParams].filter(([, value]) => value !== "")),
      };
    }

    // What the frame shows now that no view may show, in a text or in an attribute, the drawers of the extension and the
    // tooltip under the pointer among it; the details of the host hold metadata of its own, so their panel is read apart
    // (`expectPanel`), and the tooltips that the pointer is not over by `neverInTooltips`.
    async function neverShown(what: string): Promise<string[]> {
      return neverShownProblems(what, await opened().frame.locator("body").evaluate(drawnIn));
    }

    // That no tooltip of a view shows what no view may show, those that nothing expects included. Gives how many it read,
    // for the caller to see that there are some.
    async function neverInTooltips(what: string, view: Locator): Promise<number> {
      const { frame, session } = opened();
      let read: ReadTooltips = { targets: 0, tooltips: [] };

      await session.window.mouse.move(5, 5);
      await until(
        "the tooltip of the hover before to go",
        async () => (await frame.locator('[role="tooltip"]').count()) === 0,
      );
      await until(`every tooltip of ${what} to be drawn`, async () => {
        read = await view.evaluate(tooltipsIn);
        return read.tooltips.length >= read.targets;
      });
      expect(neverShownProblems(`a tooltip of ${what}`, read.tooltips.join("\n"))).toEqual([]);
      return read.targets;
    }

    // Waits until a view shows the sections expected: the joins of a row come with their reads. The last problems are the
    // words of the failure.
    async function expectSections(
      what: string,
      read: () => Promise<ReadDetailsSections>,
      expected: ExpectedIPAddress["sections"],
    ) {
      await expect
        .poll(async () => sectionProblems(what, await read(), expected), { ...viewTimeout, message: what })
        .toEqual([]);
      expect(await neverShown(what)).toEqual([]);
    }

    // The planted run of `neverInTooltips`: an element of the page whose tooltip, drawn as the host draws one, holds a value
    // that no view may show.
    async function plantTooltip(page: Locator) {
      await page.evaluate((element) => {
        const target = document.createElement("span");
        const tooltip = document.createElement("div");

        target.id = "tooltip_target_planted";
        tooltip.setAttribute("role", "tooltip");
        tooltip.textContent = "never-shown-planted";
        target.addEventListener("mouseenter", () => document.body.append(tooltip));
        target.addEventListener("mouseleave", () => tooltip.remove());
        element.append(target);
      });
    }

    // The tooltip of a cell of a list, and that it shows nothing that no view may show.
    async function expectTooltip(what: string, cell: Locator, lines: readonly string[]) {
      const { frame, session } = opened();

      expect(await tooltipLines(frame, session.window, cell), what).toEqual(lines);
      expect(await neverShown(what)).toEqual([]);
    }

    // Each tooltip that the rows of a list expect, once for the same lines of a column.
    async function expectTooltips(
      rows: readonly { readonly name: string; readonly tooltips: Readonly<Record<string, readonly string[]>> }[],
      cellOf: (name: string, column: string) => Locator,
    ) {
      const seen = new Set<string>();

      for (const { name, tooltips } of rows) {
        for (const [column, lines] of Object.entries(tooltips)) {
          const key = JSON.stringify([column, lines]);

          if (seen.has(key)) continue;
          seen.add(key);
          await expectTooltip(`the tooltip of ${column} of ${name}`, cellOf(name, column), lines);
        }
      }
      expect(seen.size, "the tooltips read").toBeGreaterThan(0);
    }

    // The boxes of the columns of a list at the three widths of the window, which gets back that of the session at the end.
    // At that width the columns of `whole` cut nothing, and the first mark of each activity and of each health shows its
    // whole word: the duration after it and "stale" are cut, and the tooltip of the cell carries them.
    async function expectBoxes(what: string, page: Locator, list: ListKind, whole: readonly WholeColumn[]) {
      const { window } = opened().session;

      try {
        for (const width of WINDOW_WIDTHS) {
          const where = `${what} in a window ${width} px wide`;
          const own = width === VIEWPORT.width;

          await window.setViewportSize({ ...VIEWPORT, width });
          await rendered(page);
          await expect
            .poll(
              async () => [
                ...listBoxesProblems(where, await page.evaluate(listBoxesIn), own ? whole : []),
                ...(own ? await cutCells(page, list, { whole: [], word: ["activities", "health"] }) : []).map(
                  ({ address, cell, text }) => `${where} cuts "${text}", of the cell ${cell} of ${address}`,
                ),
              ],
              { ...viewTimeout, message: where },
            )
            .toEqual([]);

          const { columns } = await page.evaluate(listBoxesIn);

          console.log(
            `${where}: ${columns.map(({ title, width: own, cut }) => `${title} ${own} px, cut in ${cut.length}`).join("; ")}`,
          );
        }
      } finally {
        await window.setViewportSize(VIEWPORT);
        await rendered(page);
      }
    }

    // That nothing of a view scrolls its drawer sideways at the least width that its handle gives it. The profile keeps the
    // width of the drawers, so the first one is given back.
    async function expectNarrowDrawer(what: string, drawer: Locator, view: Locator) {
      try {
        await setDrawerWidth(opened().session.window, drawer, LEAST_DRAWER_WIDTH);
        expect(
          await view.evaluateAll(drawersScrollAround),
          `whether the drawer of ${what} scrolls sideways at ${LEAST_DRAWER_WIDTH} px`,
        ).toEqual([false]);
      } finally {
        await firstDrawerWidth(drawer);
      }
    }

    async function shot(file: string) {
      if (screenshotsFolder() === undefined) return;
      expect(await settle(opened().session.window), file).toEqual([]);
      await shoot(opened().session.window, file);
    }

    // Closes a drawer of the extension by its button, and waits until it is gone.
    async function closeDrawer(what: string, drawer: Locator, testId: string) {
      await drawer.getByTestId(`${testId}-close`).click(viewTimeout);
      await until(`the details of ${what} to close`, async () => (await titleOf(drawer)) === null);
    }

    // The view of the extension in the details of the host of an object, by the address of the object, read and closed.
    async function expectPanel(
      what: string,
      { title, selfLink, viewTestId, file }: { title: string; selfLink: string; viewTestId: string; file: string },
      read: (view: Locator) => Promise<ReadDetailsSections>,
      expected: ExpectedIPAddress["sections"],
    ) {
      const { frame } = opened();
      const hostDetails = frame.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId(viewTestId);

      await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
      await until(`the details of the host of ${what}`, async () => (await titleOf(hostDetails)) === title);
      await panel.waitFor(viewTimeout);
      await expectSections(what, () => read(panel), inThePanel(expected));
      expect(neverShownProblems(what, await panel.evaluate((element) => element.outerHTML))).toEqual([]);
      await neverInTooltips(what, panel);
      await panel.scrollIntoViewIfNeeded(viewTimeout);
      await shot(file);
      await closeHostDetails(hostDetails);
    }

    async function closeHostDetails(hostDetails: Locator) {
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click(viewTimeout);
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
    }

    // Waits until the list keeps the claims expected, and no other.
    async function keeps(page: Locator, what: string, expected: readonly string[]) {
      await expect
        .poll(async () => keptProblems((await ipAddressClaimAddresses(page)).map(nameOf), expected), {
          ...viewTimeout,
          message: what,
        })
        .toEqual([]);
    }

    beforeAll(async () => {
      const claims = claimsOfTheCluster();
      // The claims whose tone turns first, those of no Cluster that is there.
      const created = claims
        .filter(({ metadata }) =>
          EXPECTED_IP_ADDRESS_CLAIMS.some(
            ({ name, cluster: named }) => name === metadata.name && named !== IP_ADDRESSES_STATE,
          ),
        )
        .map(({ metadata }) => Date.parse(String(metadata.creationTimestamp)));

      if (created.length === 0) {
        throw new Error(
          `The namespace ${IP_ADDRESSES_STATE} holds none of the claims of the fixtures. Apply them with pnpm e2e:fixtures:up ip-addresses`,
        );
      }

      oldest = Math.min(...created);

      const late = windowProblem(oldest, Date.now());

      if (late !== undefined) throw new Error(late);

      const other = cluster.kubectl(["get", "namespace", SELECTED_NAMESPACE, "--ignore-not-found", "--output", "name"]);

      if (other.trim() === "") {
        throw new Error(
          `The cluster holds no namespace ${SELECTED_NAMESPACE}, which the selector of an ExtensionConfig takes. Apply all the fixtures with pnpm e2e:fixtures:up all`,
        );
      }
      order = claimsInTheDefaultOrder(claims);
      session = await connectApp();
      await session.window.setViewportSize(VIEWPORT);
      recorder = recordRequests(session.window);
      await installExtension(session);
      // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
      await expectNoKamajiExtension(session);
      frame = await openKindCluster(session);
      await navigateCluster(frame, extensionPageAddress("clusters"));
      await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
      await selectNamespaces(frame, [IP_ADDRESSES_STATE]);
      from = Date.now();
      if (screenshotsFolder() !== undefined) makeScreenshotsFolder();
      // Once, before a drawer is open, so that no click on the sidebar is one outside a drawer.
      await expandRootEntry(frame);
    }, 300 * 1000);

    afterAll(async () => {
      const failures: unknown[] = [];
      const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
        try {
          return await step();
        } catch (error) {
          failures.push(error);
          return otherwise;
        }
      };

      // The last errors that no case gave.
      const errors = await attempt(async () => {
        await session?.stopCollecting();
        return (await session?.newErrors()) ?? [];
      }, [] as string[]);

      recorder?.stop();
      if (planted) {
        await attempt(
          () =>
            cluster.kubectl([
              ...["patch", CLAIMS, "waiting", "--namespace", IP_ADDRESSES_STATE, "--type", "merge"],
              ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
            ]),
          "",
        );
      }
      if (session) {
        const app = session;

        await attempt(() => disconnectKindCluster(app), undefined);
        await attempt(() => app.close(), undefined);
      }
      await attempt(() => cluster.close(), undefined);

      const failed = [
        ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
        ...failures.map(
          (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
        ),
      ];

      if (failed.length > 0) throw new Error(failed.join("\n\n"));
    }, 300 * 1000);

    it("shows the theme that the run names, in the root frame and in the frame of the cluster", async () => {
      const { session, frame } = opened();

      await checkTheme([
        ["the root frame", session.window],
        ["the frame of the cluster", frame],
      ]);
    });

    it(
      "step 1: lists every IPAddressClaim in the default order, cell by cell, with the tooltips that say why, and cuts no text without an ellipsis at three widths of the window (P1, P2, P4, P5, P6, P8)",
      async () => {
        const { session, frame } = opened();
        const page = await openIPAddressesPage(frame);
        // Again, since the start of the app may have taken what was left: a tone that turned is no fault of the page.
        const late = windowProblem(oldest, Date.now(), LEAST_SECONDS_FOR_THE_ROWS);

        if (late !== undefined) throw new Error(late);

        const expected = process.env.TEST_PLANT_IP_ADDRESSES_ROW
          ? EXPECTED_IP_ADDRESS_CLAIMS.map((claim) =>
              claim.name === "fulfilled" ? { ...claim, address: "10.10.0.99/24" } : claim,
            )
          : EXPECTED_IP_ADDRESS_CLAIMS;

        await expect
          .poll(async () => claimListProblems(await ipAddressRows(page), expected, order), {
            ...viewTimeout,
            message: "the rows of the claims",
          })
          .toEqual([]);

        const titles = await page.getByTestId("capi-ip-addresses-head").allTextContents();

        expect(
          titles.map((title) => title.trim()),
          "the titles of the columns",
        ).toEqual([...IP_ADDRESS_COLUMNS]);
        if (process.env.TEST_PLANT_NEVER_SHOWN) {
          await page.evaluate((element) => {
            element.setAttribute("data-planted", "never-shown-planted");
          });
        }
        expect(await neverShown("the page of the claims")).toEqual([]);
        expect(await neverInTooltips("the page of the claims", page), "the tooltips of the claims").toBeGreaterThan(0);
        await shot("ip-addresses-list.png");
        await expectTooltips(EXPECTED_IP_ADDRESS_CLAIMS, (name, column) =>
          ipAddressCell(page, addressOf(name), column),
        );
        await expectBoxes("The list of the claims", page, IP_ADDRESS_LIST, [
          { title: "Age" },
          // An address of IPv6 is cut, whole in its tooltip.
          {
            title: "Address",
            rows: EXPECTED_IP_ADDRESS_CLAIMS.filter(({ address }) => !address.includes(":")).map(({ name }) => name),
          },
        ]);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "step 2: opens from its name the details of a claim with its pool, its address and why it waits, from them its Machine and its Cluster, and from the Address of a row the details of the IPAddress, which gives the focus back (P5, P7, P8, P13)",
      async () => {
        const { session, frame } = opened();
        const drawer = ipAddressDrawer(frame);

        for (const name of ["fulfilled", "waiting", "exhausted", "pool-not-ready", "cluster-gone"]) {
          const page = await openIPAddressesPage(frame);
          const { sections } = expectedClaim(name);
          const expected =
            process.env.TEST_PLANT_IP_ADDRESSES_DETAILS && name === "exhausted"
              ? { ...sections, conditions: ["False, PoolExhausted since", "One free address in AddressPool ready"] }
              : sections;

          await ipAddressCell(page, addressOf(name), "name").locator("button").click(viewTimeout);

          const view = await ipAddressDetailsOf(frame, addressOf(name));

          await expectSections(
            `the details of the claim ${name}`,
            () => readIPAddressSections(view, `the details of the claim ${name}`),
            expected,
          );
          if (name === "fulfilled" || name === "exhausted") await shot(`ip-addresses-details-${name}.png`);
          await closeDrawer(name, drawer, "capi-ip-address-claim-details");
        }

        // The copy of the address: "copied" on the button, or, where the frame refuses the clipboard, the address selected.
        await openIPAddressesPage(frame, { details: addressOf("fulfilled") });

        const view = await ipAddressDetailsOf(frame, addressOf("fulfilled"));
        const copy = view.getByTestId("capi-ip-address-claim-address-copy");

        await copy.click(viewTimeout);
        await until(
          "the copy to say copied, or the address to be selected",
          async () =>
            (await copy.textContent())?.trim() === "copied" ||
            (await frame.evaluate(() => window.getSelection()?.toString() ?? "")) ===
              expectedClaim("fulfilled").address,
        );
        await expectNarrowDrawer("the claim fulfilled", drawer, view);

        // The Machine and the Cluster of the claim, each on its page.
        await view
          .locator(`[data-capi-opens="machine:${addressOf(IP_ADDRESSES_MACHINE)}"]`)
          .first()
          .click(viewTimeout);
        await machineDetailsOf(frame, IP_ADDRESSES_MACHINE);
        expect(shownAddress().params.details).toBe(addressOf(IP_ADDRESSES_MACHINE));
        expect(await neverShown("the details of the Machine of the claim")).toEqual([]);
        await openIPAddressesPage(frame, { details: addressOf("fulfilled") });
        await (await ipAddressDetailsOf(frame, addressOf("fulfilled")))
          .locator(`[data-capi-opens="cluster:${addressOf(IP_ADDRESSES_STATE)}"]`)
          .first()
          .click(viewTimeout);
        await clusterDetailsOf(frame, IP_ADDRESSES_STATE);
        expect(shownAddress()).toEqual({
          page: extensionPageAddress("clusters"),
          params: { details: addressOf(IP_ADDRESSES_STATE) },
        });
        expect(await neverShown("the details of the Cluster of the claim")).toEqual([]);

        // The address of a row, a button to the details of its IPAddress, which gets the focus back when they close.
        const page = await openIPAddressesPage(frame);
        const address = `address/${addressOf("fulfilled")}`;

        await ipAddressCell(page, addressOf("fulfilled"), "address-link").click(viewTimeout);
        await expectSections(
          "the details of the address fulfilled",
          async () =>
            readIPAddressSections(await ipAddressDetailsOf(frame, address), "the details of the address fulfilled"),
          expectedAddress("fulfilled").sections,
        );
        await shot("ip-addresses-address.png");
        await closeDrawer("the address fulfilled", drawer, "capi-ip-address-claim-details");
        await expect
          .poll(
            () => frame.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.capiIpAddress),
            viewTimeout,
          )
          .toBe(address);
        expect(await session.newErrors()).toEqual([]);
      },
      // Five claims, and two pages beside this one.
      240 * 1000,
    );

    it(
      "step 3: opens the pool of a claim in the details of the host (P4)",
      async () => {
        const { session, frame } = opened();
        const page = await openIPAddressesPage(frame);
        const hostDetails = frame.locator(".KubeObjectDetails");

        await ipAddressCell(page, addressOf("fulfilled"), "pool").locator("a").click(viewTimeout);
        await until(
          "the details of the host of the AddressPool ready",
          async () => (await titleOf(hostDetails)) === "AddressPool: ready",
        );
        // The click opened the pool, and not the details of its row.
        expect(await titleOf(ipAddressDrawer(frame))).toBeNull();
        expect(await neverShown("the page behind the details of the pool")).toEqual([]);
        await closeHostDetails(hostDetails);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "step 4: opens from the details of a Cluster the page with the chip of that Cluster and its claims alone, every claim once the chip is gone, and the chip again with the history (P1, P13)",
      async () => {
        const { session, frame } = opened();
        const all = EXPECTED_IP_ADDRESS_CLAIMS.map(({ name }) => name);
        const own = EXPECTED_IP_ADDRESS_CLAIMS.filter(({ cluster: named }) => named === IP_ADDRESSES_STATE).map(
          ({ name }) => name,
        );
        const details = await openClusterDetails(frame, IP_ADDRESSES_STATE, IP_ADDRESSES_STATE);

        expect(await neverShown("the details of the Cluster with the door")).toEqual([]);
        // A filter that kept every claim would show nothing of itself.
        expect(own.length).toBeLessThan(all.length);
        await details
          .locator(`[data-capi-opens="ip-addresses:${addressOf(IP_ADDRESSES_STATE)}"]`)
          .first()
          .click(viewTimeout);

        const page = frame.getByTestId("capi-ip-addresses-page");
        const chip = frame.getByTestId(IP_ADDRESSES_CHIP);
        const filtered = {
          page: extensionPageAddress(IP_ADDRESSES_PAGE),
          params: { cluster: addressOf(IP_ADDRESSES_STATE) },
        };
        const chipShows = () =>
          until(
            `the chip of the Cluster ${IP_ADDRESSES_STATE}`,
            async () =>
              (await chip.getAttribute("aria-label")) === `Remove the filter by Cluster ${IP_ADDRESSES_STATE}`,
          );

        await chipShows();
        expect(shownAddress()).toEqual(filtered);
        await keeps(page, "the claims under the chip", own);
        expect(await neverShown("the page under the chip")).toEqual([]);
        await shot("ip-addresses-chip.png");
        await chip.click(viewTimeout);
        await until("the chip to go away", async () => (await chip.count()) === 0);
        await keeps(page, "every claim once the chip is gone", all);
        expect(shownAddress().params).toEqual({});
        await frame.evaluate(() => history.back());
        await chipShows();
        await keeps(page, "the claims under the chip that came back", own);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "step 5: says over the list which addresses have no claim and why, opens one from there, and finds a claim and an address by a search (P3, P9)",
      async () => {
        const { session, frame } = opened();
        const page = await openIPAddressesPage(frame);
        const notice = page.getByTestId(UNCLAIMED_NOTICE);
        const expected = process.env.TEST_PLANT_IP_ADDRESSES_NOTICE
          ? { ...EXPECTED_UNCLAIMED, title: "3 addresses with no claim" }
          : EXPECTED_UNCLAIMED;

        await expect.poll(() => unclaimedNotice(page), viewTimeout).toEqual(expected);
        // The notice shows every entry, so it has no button for the others.
        expect(await notice.getByTestId(UNCLAIMED_ALL).count()).toBe(0);
        await shot("ip-addresses-notice.png");

        const address = `address/${addressOf("other")}`;

        await notice.getByTestId(UNCLAIMED_ENTRY).locator(`[data-capi-ip-address="${address}"]`).click(viewTimeout);
        await expectSections(
          "the details of the address other",
          async () =>
            readIPAddressSections(await ipAddressDetailsOf(frame, address), "the details of the address other"),
          expectedAddress("other").sections,
        );
        await closeDrawer("the address other", ipAddressDrawer(frame), "capi-ip-address-claim-details");

        // The search takes the address of a claim, and the notice follows it with the list.
        const [, other] = EXPECTED_UNCLAIMED.lines;
        const all = EXPECTED_IP_ADDRESS_CLAIMS.map(({ name }) => name);

        try {
          await searchList(page, "10.10.0.12");
          await keeps(page, "the claim of the address searched for", ["no-condition"]);
          await expect.poll(() => unclaimedNotice(page), viewTimeout).toBeNull();
          await searchList(page, "10.10.0.14");
          await keeps(page, "no claim for the address of none", []);
          await expect
            .poll(() => unclaimedNotice(page), viewTimeout)
            .toEqual({ title: "1 address with no claim", lines: [other] });
        } finally {
          // The host keeps the search of a list: none again, for the next step.
          await searchList(page, "");
        }
        await keeps(page, "every claim again", all);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "step 6: says of a claim in the tree of its Cluster the pool and the address that its details say, but the state of the pool, which the tree does not read (P4, P7)",
      async () => {
        const { session, frame } = opened();
        const name = "fulfilled";

        await openIPAddressesPage(frame, { details: addressOf(name) });

        const read = await readIPAddressSections(
          await ipAddressDetailsOf(frame, addressOf(name)),
          `the details of the claim ${name}`,
        );
        const onPage = process.env.TEST_PLANT_IP_ADDRESSES_TREE
          ? { ...read, texts: { ...read.texts, address: read.texts.address.replace("10.10.0.11", "10.10.0.99") } }
          : read;

        await openTree(frame, IP_ADDRESSES_STATE, IP_ADDRESSES_STATE, {
          details: `ipam.cluster.x-k8s.io/IPAddressClaim/${name}`,
        });

        const node = treeDetailsOf(frame);
        const what = `the node of the claim ${name} in the tree`;

        await until(what, async () => (await titleOf(node)) === `IPAddressClaim: ${name}`);
        await expect
          .poll(async () => treeSectionProblems(what, await readIPAddressSections(node, what), onPage), viewTimeout)
          .toEqual([]);
        expect(await neverShown(what)).toEqual([]);
        await expectTooltip(`the pool of ${what}`, node.getByTestId("capi-node-pool-reference"), [
          POOL_NOT_READ_IN_TREE,
        ]);
        await shot("ip-addresses-tree-node.png");
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "step 7: shows a claim and an address in the details of the host, with the sections of their details but the metadata and the events (P7)",
      async () => {
        const { session, frame } = opened();
        const link = (plural: string) =>
          `/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/${IP_ADDRESSES_STATE}/${plural}/fulfilled`;

        await openIPAddressesPage(frame);
        await expectPanel(
          "the panel of the claim fulfilled",
          {
            title: "IPAddressClaim: fulfilled",
            selfLink: link("ipaddressclaims"),
            viewTestId: IP_ADDRESS_CLAIM_VIEW,
            file: "ip-addresses-claim-panel.png",
          },
          (view) => readIPAddressSections(view, "the panel of the claim fulfilled"),
          expectedClaim("fulfilled").sections,
        );
        await expectPanel(
          "the panel of the address fulfilled",
          {
            title: "IPAddress: fulfilled",
            selfLink: link("ipaddresses"),
            viewTestId: IP_ADDRESS_VIEW,
            file: "ip-addresses-address-panel.png",
          },
          (view) => readIPAddressSections(view, "the panel of the address fulfilled"),
          expectedAddress("fulfilled").sections,
        );
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "step 8: lists every ExtensionConfig in the default order, cell by cell, and shows of each its endpoint, its handlers, its namespaces and its use, on the page and in the details of the host (P10, P11, P14)",
      async () => {
        const { session, frame } = opened();
        const page = await openRuntimeExtensionsPage(frame);
        const expected = process.env.TEST_PLANT_RUNTIME_EXTENSIONS_ROW
          ? EXPECTED_EXTENSION_CONFIGS.map((config) =>
              config.name === "discovered" ? { ...config, handlers: "5" } : config,
            )
          : EXPECTED_EXTENSION_CONFIGS;

        await expect
          .poll(async () => extensionListProblems(await extensionConfigRows(page), expected), {
            ...viewTimeout,
            message: "the rows of the ExtensionConfigs",
          })
          .toEqual([]);

        const titles = await page.getByTestId("capi-runtime-extensions-head").allTextContents();

        expect(
          titles.map((title) => title.trim()),
          "the titles of the columns",
        ).toEqual([...EXTENSION_CONFIG_COLUMNS]);
        expect(await neverShown("the page of the runtime extensions")).toEqual([]);
        if (process.env.TEST_PLANT_NEVER_SHOWN_TOOLTIP) await plantTooltip(page);
        expect(
          await neverInTooltips("the page of the runtime extensions", page),
          "the tooltips of the ExtensionConfigs",
        ).toBeGreaterThan(0);
        await shot("runtime-extensions-list.png");
        await expectTooltips(EXPECTED_EXTENSION_CONFIGS, (name, column) => extensionConfigCell(page, name, column));
        await expectBoxes("The list of the runtime extensions", page, EXTENSION_CONFIG_LIST, [{ title: "Age" }]);

        const drawer = extensionConfigDrawer(frame);
        let tooltips = 0;

        for (const { name, sections } of EXPECTED_EXTENSION_CONFIGS) {
          const what = `the details of the ExtensionConfig ${name}`;

          await extensionConfigCell(page, name, "name").locator("button").click(viewTimeout);

          const view = await extensionConfigDetailsOf(frame, name);

          await expectSections(
            what,
            () => readExtensionConfigSections(view, what),
            process.env.TEST_PLANT_RUNTIME_EXTENSIONS_DETAILS && name === "not-discovered"
              ? { ...sections, handlers: [...sections.handlers, "after-delete.not-discovered"] }
              : sections,
          );
          tooltips += await neverInTooltips(what, view);
          if (name === "not-discovered" || name === "discovered") await shot(`runtime-extensions-details-${name}.png`);
          // Its table of the handlers has the longest names.
          if (name === "not-discovered") await expectNarrowDrawer(`the ExtensionConfig ${name}`, drawer, view);
          await closeDrawer(name, drawer, "capi-extension-config-details");
        }

        expect(tooltips, "the tooltips of the details of the ExtensionConfigs").toBeGreaterThan(0);

        // The panel reads the objects by reads of its own, so each is read there too.
        for (const { name, sections } of EXPECTED_EXTENSION_CONFIGS) {
          await expectPanel(
            `the panel of the ExtensionConfig ${name}`,
            {
              title: `ExtensionConfig: ${name}`,
              selfLink: `/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs/${name}`,
              viewTestId: EXTENSION_CONFIG_VIEW,
              file: `runtime-extensions-panel-${name}.png`,
            },
            (view) => readExtensionConfigSections(view, `the panel of the ExtensionConfig ${name}`),
            sections,
          );
        }
        expect(await session.newErrors()).toEqual([]);
      },
      // Seven drawers, the tooltips and the widths of a list, and seven panels.
      300 * 1000,
    );

    it(
      "step 9: opens from the class whose upgrade plan names a handler its ExtensionConfig, from there the class again, says there of a plan whose handler it has not that it is not discovered, and of an ExtensionConfig that is not there that it is not found (P11, P13)",
      async () => {
        const { session, frame } = opened();
        const extensionPage = extensionPageAddress(RUNTIME_EXTENSIONS_PAGE);
        // The ExtensionConfig of the plan of a class, by its door in the details of the class.
        const planOf = async (name: string) => {
          await openClusterClassesPage(frame, { details: addressOf(name) });

          const details = await clusterClassDetailsOf(frame, name);

          expect(await neverShown(`the details of the ClusterClass ${name}`)).toEqual([]);
          await details.locator('[data-capi-opens="runtime-extension:discovered"]').first().click(viewTimeout);

          const view = await extensionConfigDetailsOf(frame, "discovered");

          expect(shownAddress()).toEqual({ page: extensionPage, params: { details: "discovered" } });
          return view;
        };
        const view = await planOf(PLAN_CLASS);

        await view
          .locator(`[data-capi-opens="cluster-class:${addressOf(PLAN_CLASS)}"]`)
          .first()
          .click(viewTimeout);
        await clusterClassDetailsOf(frame, PLAN_CLASS);
        expect(shownAddress()).toEqual({
          page: extensionPageAddress("cluster-classes"),
          params: { details: addressOf(PLAN_CLASS) },
        });

        // The handler of the other plan is of the same ExtensionConfig, which has none of that name.
        const marks = (await planOf(GONE_PLAN_CLASS)).getByTestId("capi-extension-config-used-by-not-discovered");

        await expect.poll(() => marks.allTextContents(), viewTimeout).toEqual(["Not discovered"]);
        await openRuntimeExtensionsPage(frame, "gone");

        const drawer = extensionConfigDrawer(frame);
        const words = drawer.getByTestId("capi-details-not-found");

        await until(
          "the details of the ExtensionConfig gone",
          async () => (await titleOf(drawer)) === "ExtensionConfig: gone",
        );
        await words.waitFor(viewTimeout);
        expect((await words.textContent())?.trim()).toBe("ExtensionConfig gone not found");
        expect(await neverShown("the details of an ExtensionConfig that is not there")).toEqual([]);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    // A request of a planted run, sent from the frame, once the recorder of the session holds it.
    async function plantedRead(plant: string, address: string) {
      console.log(`${plant}: the frame asks for ${address}`);
      await opened().frame.evaluate(async (path) => {
        await fetch(`${location.origin}/api-kube${path}`);
      }, address);
      await until(`the request that ${plant} plants to be recorded`, async () =>
        (recorder?.requests() ?? []).some(({ url }) => new URL(url).pathname.endsWith(address)),
      );
    }

    // The planted runs of step 10, each what its variable asks for, while the frame shows the page.
    async function plants() {
      const reads = [
        ["TEST_PLANT_SECRET_READ", "/api/v1", "secrets"],
        ["TEST_PLANT_SERVICE_READ", "/api/v1", "services"],
        ["TEST_PLANT_V1BETA1_READ", "/apis/ipam.cluster.x-k8s.io/v1beta1", "ipaddressclaims"],
      ] as const;

      if (process.env.TEST_PLANT_WRITE) {
        planted = true;
        await opened().frame.evaluate(
          async ({ namespace, name, label }) => {
            const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
              (item) => item.kind === "IPAddressClaim" && item.apiVersionWithGroup === "ipam.cluster.x-k8s.io/v1beta2",
            );

            if (!api) throw new Error("The host registered no API of the IPAddressClaims at v1beta2");
            await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
          },
          { namespace: IP_ADDRESSES_STATE, name: "waiting", label: PLANTED_LABEL },
        );
      }
      for (const [plant, version, plural] of reads) {
        if (process.env[plant]) await plantedRead(plant, `${version}/namespaces/${IP_ADDRESSES_STATE}/${plural}`);
      }
    }

    it("step 10: sends no request but a GET from the frame, to any group, none that reads a Secret or a Service, and none at a version that no view reads (Safety)", async () => {
      await openIPAddressesPage(opened().frame);
      await plants();

      const requests = requestsBetween(recorder?.requests() ?? [], from);
      const paths = requests.map(({ url }) => new URL(url).pathname);
      // What the two pages read, so that a check of requests that recorded none of them says so.
      const kinds = ["ipaddressclaims", "ipaddresses", "addresspools", "clusters", "machines", "extensionconfigs"];

      console.log(`the check of Safety read ${requests.length} requests`);
      expect(
        kinds.filter((plural) => !paths.some((path) => path.endsWith(`/${plural}`))),
        "the kinds of the pages that no request names",
      ).toEqual([]);
      expect(requestProblems(requests)).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    });
  },
);
