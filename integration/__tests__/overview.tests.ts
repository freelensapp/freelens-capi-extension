/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the overview of a management cluster (SPEC-0006, "Tests", "In Freelens, on the definitions and the
// fixtures"), on the cluster of the definitions with the fixtures of every state, each in its namespace, the
// namespaces of every state selected in the filter of the page, the root page 1280 by 900 CSS pixels. It reads what it
// expects from `overview-expectations.ts`, written by hand, added up over the states that it selects:
//
// 1. the entry and the page: the entries under the root entry and under each group, text only, in the order of the table
//    of the extension (SPEC-0008, P10), the overview first, marked active with the root entry, and the tabs of the host
//    over the page, those of the entries under the root entry; the title and the namespace filter of the host in the
//    header, whose choice loads the list again and brings the Cluster of the namespace that it adds, read from the
//    requests of the frame and from the filter of the page; no watch of the frame waiting with no answer once it is
//    quiet, each kind of the list with one watch over the whole cluster, the namespaces of every state being past the
//    budget of the watches of a page (SPEC-0004, P19); and no row of the list drawn while the counts of the filter show
//    the spinner of the host, which an observer of the DOM records from the click on the entry (P1, P12);
// 2. the numbers as charts, the legend of each ring with its counts and the color of the token of each group, its
//    title a button with the noun and the total; then as cards, picked in the preferences of the root frame with no
//    load of the frame, each card one button with its title, its total, its share healthy, its count failing and its
//    statuses in the order of P4, each part of its bar in the value of its token; and 1024 px wide, the panels in
//    fewer columns, no part scrolling inside and the page not across (P4, P9, P16);
// 3. what needs a look: the Clusters of the expectations, the Cluster of `kamaji-healthy` not among them, its activity
//    Unknown with the note of SPEC-0028, P9 with "Every Cluster"; the cell Where of each Cluster listed, every cell
//    one line, the parts of the cells of Activity and Condition apart, the rows sorted by Condition, worst first; the
//    list drawing twenty rows in a height of its own, scrolling them itself, and the page scrolling as a whole; and
//    whether the list layout draws its rows in a column whose height the page gives, which it records (P5, P6);
// 4. the filter: each button with its count, the one of the list pressed, "Every Cluster", "Unhealthy" and "Stale",
//    each press an entry of the history that Back undoes (P2, P7);
// 5. the doors of the parts: the card of the Machines, the first group of "Why", and the counts of the Clusters of
//    `control-plane-kamaji` and of `control-plane-kubeadm`, each writing `show` and moving the focus to the button of
//    the filter, in view; whether the page could bring the header of the list into view there, which it records; and
//    the same doors by the keyboard (P8, P10, P14);
// 6. what is changing: the rows of the expectations in the order of P9, those that are Blocked with the start that the
//    objects of the cluster give them, the button that shows every Cluster that is changing; the name of a Cluster
//    opening its details at 480 px of the frame, Escape closing them with the focus back on the name, and the part of
//    the column Through opening the tree at its node (P9, P11);
// 7. the providers: the five rows in their order, `infrastructure-docker` with the inventory of `no-status`, the others
//    N/A with why, their types, and Not known with why in the column Controller; the inventory read whatever the
//    filter selects (P3, P10); and the watches of the frame checked again as in step 1, once the filter goes from one
//    namespace back to those of every state;
// 8. live, on `healthy`: a status written on a worker Machine through the status subresource moves it to Unhealthy in
//    the numbers, lists its Cluster with the Machine in its cell Where, and adds a group to "Why", with no reload; the
//    session undoes it, also when a check failed (P13). It writes once the numbers of the Machines and the groups of
//    "Why" are those of the expectations, the stores loaded again after the choice of the namespaces of step 7, and
//    when the numbers do not move it logs the version that the store of the host holds, what the open watches of the
//    Machines cover and how many watches wait;
// 9. the details over the overview, from a click on a row: their row Tree opens the tree of the Cluster, a reference
//    of Cluster API opens the tree at its node, and no door opens the details of the host for an object of Cluster
//    API (P11; SPEC-0001, A7);
// 10. the check of "Safety": every request of the frame to the groups that the overview reads is a GET, a list or a
//    watch, and every object of the fixtures has the version that it had or that a write of the session gave it;
// 11. on the cluster with no definition of Cluster API of P18, opened from the catalog: the overview says that Cluster
//    API is not installed, with the words of the page of the Clusters, that `clusterctl init` or the Cluster API
//    Operator installs it, that the cluster serves no kind of the operator, and has no row of a provider; the page of
//    the Clusters says that it is not installed; and no request of the frame goes to a group of Cluster API or of the
//    operator, and none for Deployments carries the selector of the label of a provider (P3, P15; SPEC-0004, P20).
//
// The session writes to the cluster of the definitions alone, through the scripts of the test environment, which
// check the target before every request: the status of one worker Machine of `healthy`, which it undoes. It records
// the version that the answer to each write gives, and fails at once when it is the one before the write, so that the
// check of "Safety" tells its writes from those of the frame (kit, `docs/testing.md`, "Checks worth trusting").
//
// Its planted run: TEST_PLANT_WRITE patches a label of a fixture from the frame, and the check of "Safety" fails. With
// TEST_SCREENSHOTS_DIR set the session takes the screenshots of the check of the themes; with TEST_THEME and
// TEST_THEME_VARIANT set it checks the theme that the profile names (SPEC-0006, "Manual verification").
//
// The expectations of the fixtures hold for less than 15 minutes after their apply, until their deletions pass their
// threshold: the session fails at its start, saying so, when the Clusters of the fixtures were created more than 10
// minutes before it, and the integration tests run it first (SPEC-0006, "Notes and deviations", the fourth pull
// request).

import { mkdirSync } from "node:fs";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { fixtureResourcesOn } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  CLUSTERS_PAGE,
  MACHINES_PAGE,
  OVERVIEW_PAGE,
  ROOT_MENU,
  SIDEBAR_ENTRIES,
} from "../../src/renderer/pages/page-ids";
import { ADD_ONS_DOOR, ADD_ONS_SECTION } from "./cluster-resource-sets-page";
import {
  appReady,
  catalogLists,
  clusterFrameHost,
  connectApp,
  disconnectCluster,
  disconnectKindCluster,
  expectNoKamajiExtension,
  installExtension,
  navigateCluster,
  openCluster,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  selectNamespaces,
  untilQuiet,
} from "./extension-helpers";
import { extensionPageAddress, sidebarItemOf } from "./extension-pages";
import { listedRows, waitForRow, writeSearch } from "./list-search";
import {
  blockedChanges,
  EXPECTED_CHANGES,
  EXPECTED_LOOKS,
  GROUP_ORDER,
  groupLabel,
  mergedReasons,
  reasonsAfterApply,
  summedPanel,
  whereLinesOfReasons,
  whereOfReasons,
} from "./overview-expectations";
import { showEntries } from "./pre-review-walk";
import { DEFINITIONS_PROVIDER_TYPES, DEFINITIONS_PROVIDERS } from "./provider-expectations";
import { openWatches, waitingWatches, watchedNamespaces } from "./request-checks";
import { listPath, OVERVIEW_KINDS } from "./restricted-access";
import { SHORT_SCOPE } from "./scope";
import { partsProblems } from "./tree-checks";
import { TREE_CLUSTERS } from "./tree-expectations";
import { detailsOf, rendered, TREE_PAGE, titleOf, tooltipLines, treeOf, until } from "./tree-page";

import type { Frame, Locator, Page } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { AppSession, SentRequest } from "./extension-helpers";
import type { ChangingCluster } from "./overview-expectations";
import type { MeasuredMarksCell } from "./tree-checks";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 300 * 1000;
const VIEWPORT = { width: 1280, height: 900 };
const NARROW = { width: 1024, height: 900 };

// The minutes after the apply of the fixtures within which the session starts: the expectations are those of the
// capture, or those after an apply for a state that gives others (`AFTER_APPLY`), which hold until the deletions of
// `deleting` and `kamaji-deleting` pass their 15 minutes, about 14 minutes and 47 seconds after the apply, after which
// their Clusters need a look, and so do those of the draining Machines of `machine-states` and `health-check-states`,
// deleted by the scripts at the apply, past which each leaves the group with no health for the one past its threshold;
// steps 2 to 5, which read them, are estimated to end within about four minutes of the start, an estimate until a run in
// which they pass measures them. The integration tests run this session first (`vitest.integration.config.ts`).
const WINDOW_MINUTES = 10;

// The left edge of the drawer of the host in a frame 1205 px wide, as the probe of SPEC-0005 measured it (H19).
const DRAWER_LEFT = 480;

// The list draws twenty rows of 33 px in a height of its own (P6).
const LIST_ROWS = 20;

const OVERVIEW = extensionPageAddress("overview");
// The entries of the sidebar that the session names: the root entry of the extension and the first two under it (P1;
// SPEC-0008, P10).
const ROOT_ITEM = sidebarItemOf(ROOT_MENU);
const OVERVIEW_ITEM = sidebarItemOf(OVERVIEW_PAGE);
const CLUSTERS_ITEM = sidebarItemOf(CLUSTERS_PAGE);
// The entries under the root entry and under each group, by the parent, in the order of the sidebar, each with its title
// (`SIDEBAR_ENTRIES`, which the registrations of the extension come from).
const CHILDREN: readonly (readonly [parent: string, children: readonly (readonly [item: string, title: string])[]])[] =
  [{ id: ROOT_MENU, pages: SIDEBAR_ENTRIES }, ...SIDEBAR_ENTRIES].flatMap(({ id, pages }) =>
    pages === undefined
      ? []
      : [[sidebarItemOf(id), pages.map((page) => [sidebarItemOf(page.id), page.title] as const)] as const],
  );

// The panels of P4, by the kind in their test ids, with their nouns.
const PANELS: readonly (readonly [kind: string, noun: string])[] = [
  ["Cluster", "Clusters"],
  ["ControlPlane", "Control planes"],
  ["MachineDeployment", "MachineDeployments"],
  ["MachinePool", "MachinePools"],
  ["Machine", "Machines"],
  ["ClusterClass", "ClusterClasses"],
];

// The order of the health of a Cluster by which the list sorts its column Condition at first, worst first, a Cluster
// with no health last (SPEC-0004, P11).
const HEALTH_RANK = ["Unhealthy", "Degraded", "Unknown", "Healthy"];

// The `Provider` of `clusterctl` of `no-status`, the inventory of the cluster of the definitions.
const INVENTORY = { label: "infrastructure-docker", version: "v1.14.4", type: "InfrastructureProvider" };

// The status that step 8 writes on a worker Machine of `healthy`.
const NOT_READY = {
  type: "Ready",
  status: "False",
  reason: "NotReady",
  message: "Ready set to False by the session of the overview",
} as const;
const NOT_READY_WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9";

// The cluster with no definition of Cluster API, as the catalog lists it (P18): its kubeconfig is a sync entry of the
// profile of the workflow.
const BARE_CLUSTER = "kind-freelens-capi-bare";

// The note of the activity Unknown of a Kamaji Cluster (SPEC-0028, P9).
const KAMAJI_NOTE =
  "has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.";

const states = statesOf(["all"]);
const STATES = states.map((state) => state.name);
const namespaces = states.map((state) => state.namespace);
// The namespace of a state that needs no look, which the filter adds in step 1, so that the step reads what the choice
// loads, and finds its Cluster counted with the choice and not before it.
const LATE = states.find((state) => state.name === "without-topology")?.namespace ?? "";
// The paths of the kinds that the list of the overview reads, over the whole cluster: those of the page of the Clusters
// but the two of the section Add-ons (SPEC-0006, P3; SPEC-0014, P3), the kinds of the providers that the Clusters of the
// fixtures name among them.
const LIST_PATHS = OVERVIEW_KINDS.map((kind) => listPath(kind));
const folder = process.env.TEST_SCREENSHOTS_DIR || undefined;

// The namespace and the name of the Cluster of a state, and its id, `<namespace>/<name>`.
function clusterOf(state: string): { namespace: string; name: string; id: string } {
  const found = states.find((each) => each.name === state);

  if (found === undefined) throw new Error(`No state ${state}`);
  return { namespace: found.namespace, name: TREE_CLUSTERS[state], id: `${found.namespace}/${TREE_CLUSTERS[state]}` };
}

// The state of a Cluster, by its id.
function stateOfCluster(id: string): string {
  const found = STATES.find((state) => clusterOf(state).id === id);

  if (found === undefined) throw new Error(`No state has the Cluster ${id}`);
  return found;
}

// The class of a Cluster that takes it from the namespace of another state, by the id of the Cluster: the search of the
// list reads it, as that of the page of the Clusters does, and the list has no column for it (SPEC-0004, P7, P14;
// SPEC-0012, P15).
const CLASSES_ELSEWHERE: Readonly<Record<string, string>> = {
  [clusterOf("topology-shared-class").id]: `${clusterOf("topology-states").namespace}/topology-full`,
};

// The Clusters that need a look over every state, by their ids, sorted.
const LOOKS = STATES.flatMap((state) => EXPECTED_LOOKS[state] ?? []).sort();

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the overview: ${reason}`);
    console.warn(`Skipping the session of the overview: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true, namespace: clusterOf("healthy").namespace }))
  ? await open()
  : undefined;

describe.skipIf(definitions === undefined)("the overview of a management cluster (SPEC-0006)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: { requests(): SentRequest[]; stop(): void } | undefined;
  // The moment from which the frame shows a page of the extension, before which the host may show the page that it
  // restored as the cluster opened, whose requests are its own.
  let from = Number.POSITIVE_INFINITY;
  let before: Map<string, string> | undefined;
  // The version that each write of the session gave an object, by kind, namespace and name.
  const ownWrites = new Map<string, string>();
  // What the session wrote and did not undo yet, with how to undo it, which its end runs.
  const pending = new Map<string, () => void>();

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  function versionOf(resource: string, namespace: string, name: string): string {
    return cluster
      .kubectl([
        "get",
        resource,
        name,
        "--namespace",
        namespace,
        "--ignore-not-found",
        "--output",
        "jsonpath={.metadata.resourceVersion}",
      ])
      .trim();
  }

  function recordWrite(key: string, previous: string, version: string, what: string) {
    if (version === "" || version === previous) {
      throw new Error(
        `${what} gave the version ${version || "(none)"}, which it had before the write: the session cannot record its own write`,
      );
    }
    ownWrites.set(key, version);
  }

  // The version of every object of the fixtures, by kind, namespace and name.
  function versionsOfFixtures(): Map<string, string> {
    const listed = cluster.kubectl([
      "get",
      fixtureResourcesOn("definitions").join(","),
      "--all-namespaces",
      "--output",
      'jsonpath={range .items[*]}{.kind}{"\\t"}{.metadata.namespace}{"\\t"}{.metadata.name}{"\\t"}{.metadata.resourceVersion}{"\\n"}{end}',
    ]);

    return new Map(
      listed
        .split("\n")
        .filter((line) => line.length > 0)
        .map((line) => line.split("\t"))
        .filter(([, namespace]) => namespaces.includes(namespace ?? ""))
        .map(([kind, namespace, name, version]) => [`${kind}/${namespace}/${name}`, version ?? ""]),
    );
  }

  function recorded(): { requests(): SentRequest[] } {
    if (!recorder) throw new Error("The session records no request");
    return recorder;
  }

  // Checks the watches of the frame once it is quiet after a choice of the filter that selects the namespaces of every
  // state, and gives the requests that it sent since the choice (SPEC-0004, P19). None of its watches waits with no
  // answer, which is read first, since what the frame asks for next waits behind one that does; and each kind of the
  // list has one watch, over the whole cluster, since one for each kind and namespace, as the host opens them, is more
  // than the budget of a page: 260 for 26 namespaces, of which 15 waited (SPEC-0004, "Notes and deviations").
  async function expectOneWatchOfEachKind(words: string, chosen: number): Promise<SentRequest[]> {
    const sent = await untilQuiet(recorded(), chosen);
    const waiting = waitingWatches(sent);
    const open = openWatches(sent);
    const watched = watchedNamespaces(open);

    console.log(
      `${words}: ${namespaces.length} namespaces chosen one by one, ${LIST_PATHS.length} kinds: ${sent.length} requests sent since, ${open.length} watches open, ${waiting.length} with no answer`,
    );
    expect(watchedNamespaces(waiting)).toEqual({});
    expect(Object.fromEntries(LIST_PATHS.map((kind) => [kind, watched[kind] ?? []]))).toEqual(
      Object.fromEntries(LIST_PATHS.map((kind) => [kind, [""]])),
    );
    return sent;
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one.
  async function shot(name: string) {
    if (folder === undefined) return;

    const file = path.join(folder, `overview-${name}.png`);

    // In CSS pixels, as the walk of the pass takes its own (SPEC-0007, P12).
    await opened().session.window.screenshot({ path: file, scale: "css" });
    console.log(`screenshot ${file}`);
  }

  function overviewOf(): Locator {
    return opened().frame.getByTestId("capi-overview-page");
  }

  // The overview, opened by its address, with the value of `show` given, once its list shows rows or says that it has
  // none.
  async function openOverview(show?: string): Promise<Locator> {
    await navigateCluster(
      opened().frame,
      show === undefined ? OVERVIEW : `${OVERVIEW}?show=${encodeURIComponent(show)}`,
    );

    const overview = overviewOf();

    await overview.getByTestId("capi-overview-providers").waitFor(viewTimeout);
    return overview;
  }

  // The list of the overview, and its rows. The list layout of the host gives the class of the page to the element of
  // its layout and to its table and the virtual list inside it, so the list is the element of the layout alone.
  function listOf(overview: Locator): Locator {
    return overview.locator(".ItemListLayout.KubeObjectListLayout");
  }

  function rowsOf(overview: Locator): Locator {
    return listOf(overview)
      .locator(".TableRow")
      .filter({ has: opened().frame.getByTestId("capi-overview-name") });
  }

  // The ids of the Clusters of the rows that the list draws, in their order.
  async function rowIds(overview: Locator): Promise<string[]> {
    return rowsOf(overview).evaluateAll((rows) =>
      rows.map((row) => {
        const name = row.querySelector<HTMLElement>("[data-capi-cluster]")?.dataset.capiCluster ?? "";

        return name;
      }),
    );
  }

  // The address that a name of the list carries is that of the details, `<namespace>/<name>` or `<name>` for a Cluster
  // of `default`: the list of the fixtures has none there.
  function idsOf(addresses: readonly string[]): string[] {
    return [...addresses].sort();
  }

  // Reads the list at each place of its scroll, from its top to its end, half its height at a time, and scrolls it back
  // to its top: the list draws the rows of its window alone, fewer than the Clusters that need a look of every state.
  async function atEveryPlace(overview: Locator, read: () => Promise<void>): Promise<void> {
    const scroller = listOf(overview).locator(".VirtualList .list, .VirtualList > div").first();

    await scroller.evaluate((element) => {
      element.scrollTop = 0;
    });
    for (;;) {
      await rendered(scroller);
      await read();

      const moved = await scroller.evaluate((element) => {
        const before = element.scrollTop;

        element.scrollTop = before + element.clientHeight / 2;
        return element.scrollTop !== before;
      });

      if (!moved) break;
    }
    await scroller.evaluate((element) => {
      element.scrollTop = 0;
    });
  }

  // Every Cluster that the list keeps, read by scrolling it from its top to its end.
  async function allRowIds(overview: Locator): Promise<string[]> {
    const seen = new Set<string>();

    await atEveryPlace(overview, async () => {
      for (const id of await rowIds(overview)) seen.add(id);
    });
    return [...seen].sort();
  }

  // The button of the filter of a value, by the value that it writes, `""` for the Clusters that need a look.
  function filterButton(overview: Locator, value: string): Locator {
    return overview.locator(`[data-testid="capi-overview-filter"][data-capi-filter="${value}"]`);
  }

  // The words and the count of each button of the filter, by its value, once no count waits.
  async function filterButtons(overview: Locator): Promise<{ value: string; text: string; pressed: boolean }[]> {
    await until(
      "the counts of the filter",
      async () => (await overview.getByTestId("capi-overview-filter-spinner").count()) === 0,
    );
    return overview.getByTestId("capi-overview-filter").evaluateAll((buttons) =>
      buttons.map((button) => ({
        value: button.getAttribute("data-capi-filter") ?? "",
        text: (button.textContent ?? "").trim(),
        pressed: button.getAttribute("aria-pressed") === "true",
      })),
    );
  }

  // Waits until the button "Every Cluster" counts the Clusters of a number of states, one for each.
  async function expectEveryCluster(overview: Locator, count: number) {
    await expect
      .poll(async () => (await filterButtons(overview)).find((button) => button.value === "all")?.text, viewTimeout)
      .toMatch(new RegExp(`\\b${count}$`));
  }

  // The value of `show` in the address of the frame.
  function showOf(): string | null {
    return new URL(opened().frame.url()).searchParams.get("show");
  }

  // The test id and the value of the element that has the focus in the frame.
  function focused(): Promise<{ testId: string | null; filter: string | null; inView: boolean }> {
    return opened().frame.evaluate(() => {
      const element = document.activeElement as HTMLElement | null;
      const box = element?.getBoundingClientRect();

      return {
        testId: element?.getAttribute("data-testid") ?? null,
        filter: element?.getAttribute("data-capi-filter") ?? null,
        inView:
          box !== undefined && box.top >= 0 && box.bottom <= document.documentElement.clientHeight && box.height > 0,
      };
    });
  }

  // The lines of a tooltip, each line of a block of text a line.
  async function linesOf(target: Locator): Promise<string[]> {
    return (await tooltipLines(opened().frame, opened().session.window, target))
      .flatMap((line) => line.split("\n"))
      .map((line) => line.trim())
      .filter((line) => line.length > 0);
  }

  // The words of the groups of "Why", every group shown, each `<kind> | <group> | <rests on> | <objects> | <Clusters>`.
  async function reasonRows(overview: Locator): Promise<string[]> {
    const why = overview.getByTestId("capi-overview-why");

    await until(
      "the groups of Why",
      async () => (await why.getByTestId("capi-overview-why-spinner").count()) === 0 && (await why.count()) > 0,
    );
    if ((await why.getByTestId("capi-overview-why-all").count()) > 0) {
      await why.getByTestId("capi-overview-why-all").click();
    }
    return why
      .getByTestId("capi-overview-why-row")
      .evaluateAll((rows) =>
        rows.map((row) =>
          [...row.querySelectorAll(":scope > .TableCell")].map((cell) => (cell.textContent ?? "").trim()).join(" | "),
        ),
      );
  }

  // Back in the frame, as the button of the browser does.
  async function back() {
    await opened().frame.evaluate(() => globalThis.history.back());
  }

  // A mark in the frame of the cluster, which a load of the frame takes away.
  async function markFrame(): Promise<void> {
    await opened().frame.evaluate(() => {
      (globalThis as unknown as { capiOverviewMark?: number }).capiOverviewMark = 1;
    });
  }

  async function frameMarked(): Promise<boolean> {
    return opened().frame.evaluate(
      () => (globalThis as unknown as { capiOverviewMark?: number }).capiOverviewMark === 1,
    );
  }

  // The definitions of each provider, by the label of a provider, as the session of the overview on the real project
  // reads them: the number of its kinds, and its contracts, the versions of the contract labels that its definitions
  // carry, newest first.
  function definitionsByLabel(): Map<string, { kinds: number; contracts: string }> {
    // The label of a provider and the two contract labels of each definition alone, never the whole definition with its
    // schema (`definition-fields.ts`).
    const lines = cluster
      .kubectl([
        "get",
        "customresourcedefinitions.apiextensions.k8s.io",
        "--selector",
        "cluster.x-k8s.io/provider",
        "--output",
        'jsonpath={range .items[*]}{.metadata.labels.cluster\\.x-k8s\\.io/provider}{"\\t"}{.metadata.labels.cluster\\.x-k8s\\.io/v1beta2}{"\\t"}{.metadata.labels.cluster\\.x-k8s\\.io/v1beta1}{"\\n"}{end}',
      ])
      .split("\n")
      .filter((line) => line.length > 0);
    const byLabel = new Map<string, { kinds: number; contracts: Set<string> }>();

    for (const line of lines) {
      const [label = "", v1beta2 = "", v1beta1 = ""] = line.split("\t");
      const entry = byLabel.get(label) ?? { kinds: 0, contracts: new Set<string>() };

      entry.kinds += 1;
      if (v1beta2 !== "") entry.contracts.add("v1beta2");
      if (v1beta1 !== "") entry.contracts.add("v1beta1");
      byLabel.set(label, entry);
    }
    return new Map(
      [...byLabel].map(([label, entry]) => [
        label,
        {
          kinds: entry.kinds,
          contracts: ["v1beta2", "v1beta1"].filter((each) => entry.contracts.has(each)).join(", ") || "N/A",
        },
      ]),
    );
  }

  // The style of the overview, picked by its tile in the preferences of the root frame (H12), and the cluster shown
  // again, with no load of its frame (H2, H18).
  async function pickStyle(style: "charts" | "cards") {
    const { window } = opened().session;
    const id = new URL(opened().frame.url()).host.split(".")[0];

    await navigateRoot(window, "/preferences/personalization");
    await window.getByTestId(`overview-style-${style}`).click();
    await until(`the overview style ${style}`, () =>
      window
        .evaluate(() => globalThis.FreelensExtensionApi.Common?.App.Preferences.getOverviewStyle())
        .then((value) => value === style),
    );
    await navigateRoot(window, `/cluster/${id}`);
    await overviewOf().waitFor(viewTimeout);
  }

  beforeAll(async () => {
    const { namespace, name } = clusterOf("healthy");
    const created = Date.parse(
      cluster.kubectl([
        "get",
        "clusters.v1beta2.cluster.x-k8s.io",
        name,
        "--namespace",
        namespace,
        "--output",
        "jsonpath={.metadata.creationTimestamp}",
      ]),
    );
    const minutes = (Date.now() - created) / 60000;

    if (!(minutes <= WINDOW_MINUTES)) {
      throw new Error(
        `The fixtures were applied ${Math.round(minutes)} minutes ago: the expectations hold for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
      );
    }
    if (folder !== undefined) mkdirSync(folder, { recursive: true });
    before = versionsOfFixtures();
    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    await installExtension(session);
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    await openExtensionPage(frame, "clusters");
    await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
    from = Date.now();
    await selectNamespaces(
      frame,
      namespaces.filter((each) => each !== LATE),
    );
  }, stepTimeout);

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
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    recorder?.stop();
    for (const [what, undo] of pending) {
      await attempt(() => {
        console.log(`the end of the session undoes ${what}`);
        undo();
      }, undefined);
    }
    if (session) {
      const app = session;

      await attempt(() => app.window.setViewportSize(VIEWPORT), undefined);
      await attempt(() => disconnectCluster(app, BARE_CLUSTER), undefined);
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
  }, stepTimeout);

  it("applies the theme and the variant that the profile names, in the root frame and in that of the cluster (the theme)", async () => {
    const { session, frame } = opened();
    const theme = process.env.TEST_THEME || undefined;
    const variant = process.env.TEST_THEME_VARIANT || undefined;

    if (theme === undefined && variant === undefined) {
      console.log("TEST_THEME and TEST_THEME_VARIANT are not set: the theme is not checked");
      return;
    }
    for (const [where, page] of [
      ["the root frame", session.window],
      ["the frame of the cluster", frame],
    ] as const) {
      const active = await page.evaluate(() => {
        const current = globalThis.FreelensExtensionApi.Renderer?.Theme.activeTheme.get();

        return { name: current?.name, type: current?.type, light: document.body.classList.contains("theme-light") };
      });

      console.log(`${where}: the theme ${active.name}, ${active.type}`);
      if (theme !== undefined) expect(active.name, where).toBe(theme);
      if (variant !== undefined) expect(active.type, where).toBe(variant);
      expect(active.light, where).toBe(active.type === "light");
    }
  });

  it(
    "step 1: opens the overview from the first child of the root entry, text only and marked active, with the title and the namespace filter of the host, whose choice loads the list again and leaves no watch with no answer, one over the whole cluster for each kind, and draws no row of the list before the first pass has ended (P1, P3, P12; SPEC-0004, P19; H8, H9, H19)",
    async () => {
      const { session, frame } = opened();
      // Whether the step made the choice of the filter that adds the namespace of without-topology: a check of the step
      // that fails before it still leaves the filter on the namespaces of every state, which the next steps count.
      let selected = false;

      try {
        const childrenOf = (item: string) =>
          frame.evaluate(
            ({ parent }) =>
              [...document.querySelectorAll(`[data-testid="${parent}"] [data-parent-id-test="${parent}"]`)].map(
                (child) => ({
                  id: child.getAttribute("data-testid") ?? "",
                  // Its title, which the host draws in a span of its own
                  // (freelens:packages/core/src/renderer/components/layout/sidebar-item.tsx:97, at v2.2.0): the text of
                  // the whole link of a group holds the name of its arrow too, a ligature of the font of the icons.
                  text: (child.querySelector(":scope > a > span")?.textContent ?? "").trim(),
                  // The icons of the entry, but those that the host gives it: the pin of the favorites on a page, the
                  // arrow on a group.
                  icons: [...child.querySelectorAll(":scope > a .Icon, :scope > a svg")].filter(
                    (icon) =>
                      !/^(pin|expand)-icon-for-/.test(icon.closest("[data-testid]")?.getAttribute("data-testid") ?? ""),
                  ).length,
                  active: child.getAttribute("data-is-active-test"),
                }),
              ),
            { parent: item },
          );

        // The children show while their parent is expanded, the root entry and each group: a click on its link expands it,
        // and navigates nowhere (H8).
        const before = frame.url();

        await showEntries(frame);
        expect(frame.url(), "the address of the frame once the entries are expanded").toBe(before);
        for (const [parent, expected] of CHILDREN) {
          const children = await childrenOf(parent);

          expect(
            children.map((child) => [child.id, child.text]),
            `the entries under ${parent}`,
          ).toEqual(expected);
          expect(
            children.map((child) => child.icons),
            `the icons under ${parent}`,
          ).toEqual(expected.map(() => 0));
        }

        // An observer of the DOM records, from the click on, every list of rows that the overview draws, with whether the
        // counts of the filter show the spinner of the host meanwhile (P12).
        await frame.evaluate(() => {
          const records: { rows: number; spinner: boolean; listSpinner: boolean }[] = [];
          const read = () => {
            const page = document.querySelector('[data-testid="capi-overview-page"]');

            if (!page) return;
            records.push({
              rows: page.querySelectorAll('.KubeObjectListLayout .TableRow [data-testid="capi-overview-name"]').length,
              spinner: page.querySelector('[data-testid="capi-overview-filter-spinner"]') !== null,
              listSpinner: page.querySelector(".KubeObjectListLayout .Spinner") !== null,
            });
          };
          const observer = new MutationObserver(read);

          observer.observe(document.body, { childList: true, subtree: true, attributes: true });
          (globalThis as unknown as { capiOverviewDraws?: unknown }).capiOverviewDraws = { records, observer };
        });
        const clicked = Date.now();

        await frame.evaluate((item) => {
          document.querySelector<HTMLElement>(`[data-testid="link-for-${item}"]`)?.click();
        }, OVERVIEW_ITEM);

        const overview = overviewOf();

        await overview.waitFor(viewTimeout);
        expect(new URL(frame.url()).pathname).toBe(OVERVIEW);
        await until("the first pass of the evaluation", async () => (await rowsOf(overview).count()) > 0);

        const draws = await frame.evaluate(() => {
          const recorded = (
            globalThis as unknown as {
              capiOverviewDraws: {
                records: { rows: number; spinner: boolean; listSpinner: boolean }[];
                observer: MutationObserver;
              };
            }
          ).capiOverviewDraws;

          recorded.observer.disconnect();
          return recorded.records;
        });

        console.log(
          `step 1: ${draws.length} mutations recorded from the click; with the spinner of the counts ${draws.filter((draw) => draw.spinner).length}, of the list ${draws.filter((draw) => draw.listSpinner).length}`,
        );

        // The overview active, with the root entry, and the Clusters and the three groups not.
        const active = await frame.evaluate(
          (ids) =>
            ids.map((id) => document.querySelector(`[data-testid="${id}"]`)?.getAttribute("data-is-active-test")),
          [ROOT_ITEM, OVERVIEW_ITEM, CLUSTERS_ITEM, ...CHILDREN.slice(1).map(([group]) => group)],
        );

        expect(active).toEqual(["true", "true", "false", "false", "false", "false"]);

        // The host draws over the page a tab for each entry under the root entry, a group as one tab and its pages as none
        // (freelens:packages/core/src/renderer/routes/sibling-tabs.injectable.ts:18-23, at v2.2.0; SPEC-0008, P10).
        const tabs = await frame.locator('[data-testid^="tab-link-for-"]').allTextContents();

        expect(
          tabs.map((tab) => tab.trim()),
          "the tabs over the page",
        ).toEqual(SIDEBAR_ENTRIES.map(({ title }) => title));

        // The title and the namespace filter of the host in the header of the page (H4, H9).
        expect(((await overview.locator("h5").first().textContent()) ?? "").trim()).toBe("Management Cluster");
        await overview.locator("#capi-overview-namespace-filter").waitFor(viewTimeout);

        // The namespaces of every state but one, chosen at the start, are past the budget of the watches of a page too, so
        // the stores of the host hold the whole cluster already. The page counts the Clusters of the namespaces that the
        // filter selects all the same: once nothing loads any more, the Cluster of the last state is not among them
        // (SPEC-0004, P19).
        await untilQuiet(recorded(), clicked);
        await expectEveryCluster(overview, states.length - 1);

        // The choice of the filter that adds its namespace loads the list again, over the whole cluster, and its Cluster
        // joins "Every Cluster" (H19).
        const chosen = Date.now();

        await selectNamespaces(frame, namespaces);
        selected = true;

        const clusters = "/apis/cluster.x-k8s.io/v1beta2/clusters";
        const lists = (await expectOneWatchOfEachKind("step 1", chosen)).filter((request) => {
          const url = new URL(request.url);

          return request.method === "GET" && url.pathname.endsWith(clusters) && !url.searchParams.has("watch");
        });

        expect(lists.length, `the lists of ${clusters} since the choice`).toBeGreaterThan(0);
        await expectEveryCluster(overview, states.length);
        // The list, the last part of the page, has mounted again by now: its search has not brought it into view (P14).
        expect(await overview.evaluate((page) => page.scrollTop), "how far the page is scrolled").toBe(0);
        await shot("top-charts");
        // No row of the list drawn while the counts of the filter waited, checked once the filter holds every state.
        expect(draws.filter((draw) => draw.rows > 0 && draw.spinner)).toEqual([]);
        // The observer saw the spinner of the counts, so that the check above read the time before the first pass.
        expect(draws.some((draw) => draw.spinner)).toBe(true);
      } finally {
        if (!selected) await selectNamespaces(frame, namespaces);
      }
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 2: shows the numbers as charts and as cards, each count as the expectations give it, each group in the value of its token, and in fewer columns 1024 px wide, no part scrolling inside and the page not across (P4, P9, P16; H2, H3, H6)",
    async () => {
      const { session, frame } = opened();
      const overview = await openOverview();

      // The value of each token in the frame, as the theme gives it, in the form in which the browser computes a color.
      const tokenValues = await frame.evaluate(
        (tokens) => {
          const probe = document.createElement("span");

          document.body.append(probe);

          const values = Object.fromEntries(
            tokens.map((token) => {
              probe.style.backgroundColor = token === "transparent" ? "transparent" : `var(--${token})`;
              return [token, getComputedStyle(probe).backgroundColor];
            }),
          );

          probe.remove();
          return values;
        },
        [...new Set(GROUP_ORDER.map(([, token]) => token))],
      );
      const tokenOf = (words: string) => tokenValues[GROUP_ORDER.find(([each]) => each === words)?.[1] ?? ""] ?? "";

      // As charts, the default of the profile (H2): the title of each ring a button with the noun and the total, and
      // each badge of its legend the label and the count of a group, its mark in the value of its token (H6).
      for (const [kind, noun] of PANELS) {
        const expected = summedPanel(kind, STATES);
        const total = expected.reduce((sum, group) => sum + group.count, 0);
        const panel = overview.getByTestId(`capi-overview-panel-${kind}`);

        await expect
          .poll(
            async () => ((await panel.getByTestId(`capi-overview-panel-${kind}-title`).textContent()) ?? "").trim(),
            {
              ...viewTimeout,
              message: kind,
            },
          )
          .toBe(`${noun} (${total})`);

        const legend = await panel.locator(".LegendBadge").evaluateAll((badges) =>
          badges.map((badge) => ({
            text: (badge.textContent ?? "").trim(),
            color: getComputedStyle(badge.querySelector(".StatusBrick") ?? badge).backgroundColor,
          })),
        );

        expect(
          legend.map((badge) => badge.text),
          kind,
        ).toEqual(expected.map((group) => `${groupLabel(group)}: ${group.count}`));
        expect(
          legend.map((badge) => badge.color),
          kind,
        ).toEqual(expected.map((group) => tokenOf(group.words)));
      }

      // As cards, picked in the preferences of the root frame, with no load of the frame (H12, H18); Charts again at
      // the end, also when a check failed.
      await markFrame();
      try {
        await pickStyle("cards");
        expect(await frameMarked()).toBe(true);
        for (const [kind, noun] of PANELS) {
          const expected = summedPanel(kind, STATES);
          const counted = expected.reduce((sum, group) => sum + group.count, 0);
          const card = overview.locator(`button.StatusCard[data-testid="capi-overview-panel-${kind}"]`);

          await card.waitFor(viewTimeout);

          // A status with no items keeps its row and its segment in the card, closed, with `data-collapsed`, the row on the
          // element around it (freelens:packages/core/src/renderer/components/overview-cards/status-card.tsx:143-152,
          // 202-238 at v2.2.0): the card shows neither, and the session reads neither.
          const read = await card.evaluate((element) => ({
            title: (element.querySelector(".StatusCard-title")?.textContent ?? "").trim(),
            total: (element.querySelector(".StatusCard-total")?.textContent ?? "").trim(),
            health: (element.querySelector(".StatusCard-health")?.textContent ?? "").trim(),
            failing: (element.querySelector(".StatusCard-failing")?.textContent ?? "").trim(),
            statuses: [...element.querySelectorAll(".StatusCard-legendRow")]
              .filter((row) => row.closest("[data-collapsed]") === null)
              .map(
                (row) =>
                  `${(row.querySelector(".StatusCard-label")?.textContent ?? "").trim()} ${(row.querySelector(".StatusCard-count")?.textContent ?? "").trim()}`,
              ),
            segments: [...element.querySelectorAll<HTMLElement>(".StatusCard-segment:not([data-collapsed])")].map(
              (segment) => getComputedStyle(segment).backgroundColor,
            ),
            buttons: element.querySelectorAll("button").length,
          }));
          const healthy = expected.find((group) => group.words === "Healthy")?.count ?? 0;
          const failing = expected
            .filter((group) => group.words === "Unhealthy" || group.words === "Unhealthy, past its threshold")
            .reduce((sum, group) => sum + group.count, 0);

          expect(read.title, kind).toBe(noun);
          expect(read.total, kind).toBe(String(counted));
          expect(read.health, kind).toBe(counted === 0 ? "" : `${Math.round((healthy / counted) * 100)}% healthy`);
          expect(read.failing, kind).toBe(failing === 0 ? "" : `${failing} failing`);
          expect(read.statuses, kind).toEqual(expected.map((group) => `${groupLabel(group)} ${group.count}`));
          expect(read.segments, kind).toEqual(expected.map((group) => tokenOf(group.words)));
          // The card is one button, with no button inside it: the door to the list of the kind is after it, inside the
          // cell of the grid (P4, "Notes and deviations").
          expect(read.buttons, kind).toBe(0);
          expect(
            await card.evaluate((element) => element.nextElementSibling?.getAttribute("data-testid") ?? "none"),
            kind,
          ).toBe(`capi-overview-panel-${kind}-list`);
        }
        await shot("top-cards");
        await listOf(overview).scrollIntoViewIfNeeded();
        await shot("list-cards");
      } finally {
        await pickStyle("charts");
      }
      expect(await frameMarked()).toBe(true);

      // 1024 px wide: the panels in fewer columns, "Why" and "What is changing" as the width lets them, no part that
      // scrolls inside, and the page not across (P4, P9; kit, `docs/design.md`, "Interaction and performance").
      const layout = () =>
        overview.evaluate((page) => {
          const panels = [...page.querySelectorAll('[data-testid^="capi-overview-panel-"]')].filter((panel) =>
            /^capi-overview-panel-[A-Za-z]+$/.test(panel.getAttribute("data-testid") ?? ""),
          );
          const firstTop = panels[0]?.getBoundingClientRect().top ?? 0;
          const why = page.querySelector('[data-testid="capi-overview-why"]')?.getBoundingClientRect();
          const changes = page.querySelector('[data-testid="capi-overview-changes"]')?.getBoundingClientRect();
          const parts = [
            ...page.querySelectorAll<HTMLElement>(
              '[data-testid="capi-overview-why"], [data-testid="capi-overview-changes"], [data-testid="capi-overview-providers"], [data-testid="capi-overview-panels"]',
            ),
            ...panels,
          ];

          return {
            columns: panels.filter((panel) => Math.abs(panel.getBoundingClientRect().top - firstTop) < 1).length,
            sideBySide: why !== undefined && changes !== undefined && Math.abs(why.top - changes.top) < 1,
            scrollingInside: parts
              .filter(
                (part) =>
                  (part as HTMLElement).scrollHeight > (part as HTMLElement).clientHeight + 1 ||
                  (part as HTMLElement).scrollWidth > (part as HTMLElement).clientWidth + 1,
              )
              .map((part) => part.getAttribute("data-testid") ?? ""),
            across: page.scrollWidth > page.clientWidth + 1,
            // The outermost elements that reach past the right edge of the page, with their widths, which the step
            // logs when the page scrolls across.
            wider: (() => {
              const edge = page.getBoundingClientRect().left + page.clientWidth + 1;
              const past = (element: Element | null) =>
                element !== null && element.getBoundingClientRect().right > edge;

              return [...page.querySelectorAll("*")]
                .filter((element) => past(element) && !(element.parentElement !== page && past(element.parentElement)))
                .slice(0, 5)
                .map(
                  (element) =>
                    `${element.getAttribute("data-testid") ?? (element.getAttribute("class") || element.tagName)} ${Math.round(element.getBoundingClientRect().width)} px`,
                );
            })(),
            width: page.clientWidth,
          };
        });
      const wide = await layout();

      await session.window.setViewportSize(NARROW);
      try {
        await rendered(overview);

        const narrow = await layout();

        console.log(
          `step 2: 1280 px wide, ${wide.columns} columns of panels, Why and What is changing ${wide.sideBySide ? "side by side" : "one under the other"}; 1024 px wide, ${narrow.columns} columns, ${narrow.sideBySide ? "side by side" : "one under the other"}`,
        );
        if (wide.across || narrow.across) {
          console.log(
            `step 2: the page scrolls across, ${wide.width} px wide: ${wide.wider.join("; ")}; ${narrow.width} px wide: ${narrow.wider.join("; ")}`,
          );
        }
        expect(narrow.columns).toBeLessThan(wide.columns);
        expect(wide.scrollingInside).toEqual([]);
        expect(narrow.scrollingInside).toEqual([]);
        expect(wide.across).toBe(false);
        expect(narrow.across).toBe(false);
      } finally {
        await session.window.setViewportSize(VIEWPORT);
      }
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 3: lists the Clusters that need a look, with their cell Where, every cell one line, sorted by Condition, worst first, twenty rows in a height of their own that scroll themselves, the page scrolling as a whole, and records whether the list layout draws its rows in a column whose height the page gives (P5, P6)",
    async () => {
      const { session, frame } = opened();
      const overview = await openOverview();
      const title = async () => ((await listOf(overview).locator(".header h5").first().textContent()) ?? "").trim();

      await expect.poll(title, viewTimeout).toBe("Clusters that need a look");
      await expect.poll(async () => idsOf(await allRowIds(overview)), viewTimeout).toEqual(LOOKS);
      expect(LOOKS).not.toContain(clusterOf("kamaji-healthy").id);
      // The count of the header counts the rows that the filter keeps, as a number of its own.
      expect(((await listOf(overview).locator(".header").first().textContent()) ?? "").match(/\d+/g)).toContain(
        String(LOOKS.length),
      );

      // The cell Where of each Cluster listed, its words and the lines of its tooltip, from the groups of "Why" of its
      // state; the stale ones, which the groups of "Why" do not count, left out.
      for (const id of LOOKS) {
        const state = stateOfCluster(id);
        const row = await rowOfCluster(overview, id);
        const where = row.getByTestId("capi-overview-where");
        const text = ((await where.textContent()) ?? "").trim().replace(/ \(\d+ stale\)| \(stale\)/g, "");

        expect(text, id).toBe(whereOfReasons(reasonsAfterApply(state) ?? []));

        const said = new Map<string, number>();
        // A line names an object, the whole words of its group of P4, which may hold a comma, as "Unhealthy, in
        // progress", and after a comma what its health rests on (P6): the group is read as one of the words of the
        // groups, the longest first, never cut at its first comma.
        const groups = [...GROUP_ORDER.map(([words]) => words)].sort((one, other) => other.length - one.length);
        const linePattern = new RegExp(`^(\\S+) \\S+: (${groups.join("|")}), (.+)$`);

        for (const line of await linesOf(where)) {
          const match = linePattern.exec(line);

          if (match === null) continue;

          const key = `${match[1]} | ${match[2]} | ${match[3]}`;

          said.set(key, (said.get(key) ?? 0) + 1);
        }
        expect(Object.fromEntries(said), id).toEqual(whereLinesOfReasons(reasonsAfterApply(state) ?? []));
      }

      // The search cleared and the whole list drawn again, not the row that the last search kept. The Clusters that need a
      // look are more than the twenty rows of its height, so the checks of the cells and of the order read it by scrolling
      // (SPEC-0012, "Notes and deviations").
      await search(overview, "");
      await until("the list of every Cluster that needs a look, drawn again", async () => {
        const ids = await rowIds(overview);

        return ids.length >= Math.min(LOOKS.length, LIST_ROWS) && ids.every((id) => LOOKS.includes(id));
      });
      expect(LOOKS.length).toBeGreaterThan(1);

      // What is read of the rows drawn at each place, by Cluster, in the order of the list.
      const wrapped = new Set<string>();
      const measuredCells = new Map<string, MeasuredMarksCell>();
      const words = new Map<string, string>();

      // Every cell of the rows drawn one line, read from the lines that the browser gives each text, and the parts of
      // the cells of Activity and Condition at least 2 px apart (SPEC-0004, P12).
      const readLines = () =>
        listOf(overview).evaluate((list) =>
          [...list.querySelectorAll(".TableRow")].flatMap((row) =>
            [...row.querySelectorAll(":scope > .TableCell")].flatMap((cell) => {
              // The boxes of the lines of each text of the cell, in the order of their tops: a box that starts below
              // the bottom of the line before it starts a line of its own, so that texts of different heights on one
              // line, a mark and a note, make one line.
              const boxes: { top: number; bottom: number }[] = [];
              const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);

              for (let node = walker.nextNode(); node !== null; node = walker.nextNode()) {
                if ((node.textContent ?? "").trim() === "" || node.parentElement?.closest('[role="tooltip"]')) continue;

                const range = document.createRange();

                range.selectNodeContents(node);
                for (const rect of range.getClientRects()) {
                  if (rect.width > 0) boxes.push({ top: rect.top, bottom: rect.bottom });
                }
              }
              boxes.sort((one, other) => one.top - other.top);

              let lineCount = 0;
              let bottom = Number.NEGATIVE_INFINITY;

              for (const box of boxes) {
                if (box.top >= bottom - 1) lineCount += 1;
                bottom = Math.max(bottom, box.bottom);
              }
              return lineCount > 1 ? [`${(cell.textContent ?? "").trim()}: ${lineCount} lines`] : [];
            }),
          ),
        );

      const readCells = (): Promise<MeasuredMarksCell[]> =>
        listOf(overview).evaluate((list) =>
          [...list.querySelectorAll(".TableRow")].flatMap((row) =>
            [
              ...row.querySelectorAll<HTMLElement>(
                '[data-testid="capi-cluster-activities"], [data-testid="capi-cluster-condition"]',
              ),
            ].map((cell) => ({
              row: row.querySelector<HTMLElement>("[data-capi-cluster]")?.dataset.capiCluster ?? "",
              testId: cell.getAttribute("data-testid") ?? "",
              parts: [...cell.children].flatMap((part) => {
                const box = part.getBoundingClientRect();

                return part.getAttribute("role") === "tooltip" || box.width === 0 || box.height === 0
                  ? []
                  : [{ text: (part.textContent ?? "").trim(), left: box.left, right: box.right }];
              }),
            })),
          ),
        );

      const readWords = () =>
        rowsOf(overview).evaluateAll((rows) =>
          rows.map((row) => ({
            id: row.querySelector<HTMLElement>("[data-capi-cluster]")?.dataset.capiCluster ?? "",
            word: row.querySelector('[data-testid="capi-cluster-health"]')?.getAttribute("data-word") ?? "",
          })),
        );

      await atEveryPlace(overview, async () => {
        for (const line of await readLines()) wrapped.add(line);
        for (const cell of await readCells()) measuredCells.set(`${cell.row} ${cell.testId}`, cell);
        for (const { id, word } of await readWords()) if (!words.has(id)) words.set(id, word);
      });

      expect([...wrapped]).toEqual([]);
      expect(idsOf([...words.keys()])).toEqual(LOOKS);
      expect(measuredCells.size).toBeGreaterThan(0);
      expect(partsProblems([...measuredCells.values()])).toEqual([]);

      // Sorted by Condition at first, worst first (P6).
      const healths = [...words.values()];
      const ranks = healths.map((word) => {
        const rank = HEALTH_RANK.indexOf(word);

        return rank < 0 ? HEALTH_RANK.length : rank;
      });

      expect(ranks, healths.join(", ")).toEqual([...ranks].sort((one, other) => one - other));

      // The Cluster of kamaji-healthy, Healthy with its activity Unknown, with "Every Cluster": the note of SPEC-0028, P9.
      await filterButton(overview, "all").click();
      await expect.poll(title, viewTimeout).toBe("Every Cluster");

      const kamaji = clusterOf("kamaji-healthy");
      const kamajiRow = await rowOfCluster(overview, kamaji.id);
      const activity = await linesOf(kamajiRow.getByTestId("capi-cluster-activity").first());

      expect(activity.filter((line) => line.startsWith("Unknown"))).toEqual([
        `Unknown: Its control plane, KamajiControlPlane ${kamaji.name}, ${KAMAJI_NOTE}`,
      ]);

      // Twenty rows in a height of their own, which the list scrolls itself, the page scrolling as a whole; and whether
      // the list layout draws its rows in the column whose height the page gives, by a change of that height, which the
      // step records (the facts that no probe reached, 1).
      await search(overview, "");

      const measured = await overview.evaluate((page) => {
        const list = page.querySelector<HTMLElement>(".ItemListLayout.KubeObjectListLayout");
        const column = list?.parentElement;
        const scroller = list?.querySelector<HTMLElement>(".VirtualList .list, .VirtualList > div");
        const rows = list?.querySelectorAll('.TableRow [data-testid="capi-overview-name"]').length ?? 0;
        const read = () => ({
          column: column?.getBoundingClientRect().height ?? 0,
          scroller: scroller?.clientHeight ?? 0,
          scrollable: (scroller?.scrollHeight ?? 0) > (scroller?.clientHeight ?? 0) + 1,
        });
        const before = read();

        // The column given another height, as the page could give it: does the list of the host follow?
        const height = column?.style.height ?? "";

        if (column) column.style.height = `${(before.column || 0) - 99}px`;

        const shrunk = read();

        if (column) column.style.height = height;
        return {
          rows,
          before,
          shrunk,
          page: { scrollable: page.scrollHeight > page.clientHeight + 1, scrollTop: page.scrollTop },
        };
      });

      console.log(
        `step 3, the list in a column whose height the page gives: the column ${measured.before.column} px high, the list of the host ${measured.before.scroller} px, ${measured.rows} rows drawn, scrolling itself: ${measured.before.scrollable}; the column 99 px lower, the list ${measured.shrunk.scroller} px, so it ${Math.abs(measured.before.scroller - measured.shrunk.scroller - 99) < 2 ? "follows" : "does not follow"} the height of the column`,
      );
      expect(measured.rows).toBeGreaterThanOrEqual(LIST_ROWS);
      expect(measured.before.scrollable).toBe(true);
      expect(measured.page.scrollable).toBe(true);
      await listOf(overview).scrollIntoViewIfNeeded();
      await shot("list-charts");
      expect(await session.errors()).toEqual([]);
      void frame;
    },
    stepTimeout,
  );

  // The row of a Cluster in the list, found once the search of the host keeps only the rows that match its name: until
  // the search has filtered, a hover or a click lands where the whole list has the row (TESTING.md, "What each session
  // checks"). The name of a Cluster of the fixtures may be in another, as `freelens-capi-scaling-up` in
  // `freelens-capi-scaling-up-held`, or in the class of another, so the rows kept are those that hold the name, and the
  // row is the one of the id.
  async function rowOfCluster(overview: Locator, id: string): Promise<Locator> {
    await search(overview, id.slice(id.indexOf("/") + 1));
    await waitForRow(() => listedRows(listOf(overview), "data-capi-cluster"), id, CLASSES_ELSEWHERE);
    return rowsOf(overview).filter({ has: opened().frame.locator(`[data-capi-cluster="${id}"]`) });
  }

  async function search(overview: Locator, words: string) {
    const input = listOf(overview).locator('input[placeholder^="Search"]');

    await writeSearch(input, words);
    // The search of the host filters 250 ms after its input changes.
    await new Promise((resolve) => setTimeout(resolve, 400));
    await rendered(listOf(overview));
  }

  it(
    "step 4: gives each button of the filter its count, presses the one of the list, and adds an entry to the history at each press, which Back undoes (P2, P7)",
    async () => {
      const { session } = opened();
      const overview = await openOverview();
      const counted = (read: readonly { value: string; text: string }[]) =>
        Object.fromEntries(read.map((button) => [button.value, Number(/(\d+)$/.exec(button.text)?.[1] ?? Number.NaN)]));

      // Every button with the count that the expectations give: the Clusters that need a look; those of each health,
      // from the groups of the panel of the Clusters, a stale Healthy among the Healthy ones and a Cluster with no health
      // under no button; the stale ones; those that are changing, from the rows of "What is changing" at the capture;
      // and every Cluster. The counts are numbers from the end of the first pass, a Cluster that still waits for an
      // input left out of a count as of the list (P7, P12), so the step reads them until they are those expected.
      const clusterGroups = summedPanel("Cluster", STATES);
      const ofHealth = (health: string) =>
        clusterGroups
          .filter((group) => group.words === health || group.words.startsWith(`${health},`))
          .reduce((sum, group) => sum + group.count, 0);

      await expect
        .poll(async () => counted(await filterButtons(overview)), viewTimeout)
        .toEqual({
          "": LOOKS.length,
          "health:Unhealthy": ofHealth("Unhealthy"),
          "health:Degraded": ofHealth("Degraded"),
          "health:Unknown": ofHealth("Unknown"),
          "health:Healthy": ofHealth("Healthy"),
          stale: clusterGroups.reduce(
            (sum, group) => sum + (group.words === "Healthy, stale" ? group.count : group.stale),
            0,
          ),
          changing: new Set(
            STATES.flatMap((state) => EXPECTED_CHANGES[state]?.capture ?? []).map((line) => line.split(" | ")[0]),
          ).size,
          all: states.length,
        });

      const buttons = await filterButtons(overview);
      const countOf = (value: string) => counted(buttons)[value] ?? Number.NaN;

      expect(buttons.filter((button) => button.pressed).map((button) => button.value)).toEqual([""]);

      // Every Cluster of the fixtures with "Every Cluster".
      await filterButton(overview, "all").click();
      await expect.poll(showOf, viewTimeout).toBe("all");
      await expect
        .poll(async () => idsOf(await allRowIds(overview)), viewTimeout)
        .toEqual(STATES.map((state) => clusterOf(state).id).sort());
      expect((await filterButtons(overview)).filter((button) => button.pressed).map((button) => button.value)).toEqual([
        "all",
      ]);

      // "Unhealthy": none whose health is another.
      const unhealthy = buttons.find((button) => button.value === "health:Unhealthy");

      expect(unhealthy, buttons.map((button) => button.value).join(", ")).toBeDefined();
      await filterButton(overview, "health:Unhealthy").click();
      await expect.poll(showOf, viewTimeout).toBe("health:Unhealthy");
      await until(
        "the list of Unhealthy",
        async () => (await rowsOf(overview).count()) === countOf("health:Unhealthy"),
      );

      const healths = await rowsOf(overview).evaluateAll((rows) =>
        rows.map((row) => row.querySelector('[data-testid="capi-cluster-health"]')?.getAttribute("data-word") ?? ""),
      );

      expect(healths.filter((word) => word !== "Unhealthy")).toEqual([]);

      // "Stale": those of paused and of kamaji-paused among others.
      await filterButton(overview, "stale").click();
      await expect.poll(showOf, viewTimeout).toBe("stale");

      const stale = await allRowIds(overview);

      expect(stale).toEqual(expect.arrayContaining([clusterOf("paused").id, clusterOf("kamaji-paused").id]));
      expect(stale.length).toBe(countOf("stale"));

      // Back shows the list of before, with the button of its value pressed.
      await back();
      await expect.poll(showOf, viewTimeout).toBe("health:Unhealthy");
      await expect
        .poll(
          async () => (await filterButtons(overview)).filter((button) => button.pressed).map((button) => button.value),
          viewTimeout,
        )
        .toEqual(["health:Unhealthy"]);
      await back();
      await expect.poll(showOf, viewTimeout).toBe("all");
      await back();
      await expect.poll(showOf, viewTimeout).toBe(null);

      // An address that names no list says so in the title of the list, which shows the Clusters that need a look, and
      // one that names no Cluster in its details says so in their place (P2, P15).
      await openOverview("no-such-list");
      await expect
        .poll(
          async () => ((await listOf(overview).locator(".header h5").first().textContent()) ?? "").trim(),
          viewTimeout,
        )
        .toBe('Clusters that need a look: the address names no such list, "no-such-list"');
      await expect.poll(async () => idsOf(await allRowIds(overview)), viewTimeout).toEqual(LOOKS);
      await shot("address-no-list");
      await navigateCluster(
        opened().frame,
        `${OVERVIEW}?details=${encodeURIComponent(`${clusterOf("healthy").namespace}/freelens-capi-no-such-cluster`)}`,
      );
      await opened().frame.getByTestId("capi-cluster-details").waitFor(viewTimeout);
      // The words of the details of a Cluster that is not found, as over the page of the Clusters (SPEC-0004, P15).
      await expect
        .poll(
          async () => ((await opened().frame.getByTestId("capi-details-not-found").textContent()) ?? "").trim(),
          viewTimeout,
        )
        .toBe(
          `No Cluster ${clusterOf("healthy").namespace}/freelens-capi-no-such-cluster is in the namespace ${clusterOf("healthy").namespace}, which was read.`,
        );
      await shot("address-no-cluster");
      // Closed by the close icon of their drawer, as details that opened at their address: no click in the frame gave
      // them the keyboard.
      await opened().frame.getByTestId("capi-cluster-details").getByTestId("capi-cluster-details-close").click();
      await opened()
        .frame.getByTestId("capi-cluster-details")
        .waitFor({ state: "detached", ...viewTimeout });
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 5: opens from each door of the parts the Clusters that it names, writing show and moving the focus alone to the button of the filter, in view, by the mouse and by the keyboard, and records whether the header of the list could come into view there (P8, P10, P14)",
    async () => {
      const { session, frame } = opened();
      const overview = await openOverview();
      const keyboard = session.window.keyboard;
      const groups = mergedReasons(STATES);

      // The groups of "Why", every group shown, as the expectations of the states add up.
      expect([...(await reasonRows(overview))].sort((one, other) => one.localeCompare(other))).toEqual(groups);

      // Under each ring the door to the list of its kind, which says the page that it opens, with no parameter; that of
      // the Machines is pressed at the end of the step (P4, "Notes and deviations").
      expect(
        await overview
          .getByTestId("capi-overview-panels")
          .locator("[data-capi-opens]")
          .evaluateAll((doors) =>
            doors.map((door) => [
              door.getAttribute("data-testid"),
              door.getAttribute("data-capi-opens"),
              (door.textContent ?? "").trim(),
            ]),
          ),
      ).toEqual(
        [
          ["Cluster", "clusters"],
          ["ControlPlane", "control-planes"],
          ["MachineDeployment", "machine-deployments"],
          ["MachinePool", "machine-pools"],
          ["Machine", "machines"],
          ["ClusterClass", "cluster-classes"],
        ].map(([kind, page]) => [`capi-overview-panel-${kind}-list`, `page:${page}`, "Open the list"]),
      );

      // The card of the Machines, here the title of their ring: the Clusters that hold a Machine that needs a look.
      await overview.getByTestId("capi-overview-panel-Machine-title").click();
      await expect.poll(showOf, viewTimeout).toBe("holds:Machine");
      await expect.poll(async () => (await focused()).filter, viewTimeout).toBe("holds:Machine");
      expect((await focused()).inView).toBe(true);
      // The rows: the Clusters of the states whose groups of "Why" hold one of Machines, as the expectations give them.
      await expect
        .poll(async () => idsOf(await allRowIds(overview)), viewTimeout)
        .toEqual(
          STATES.filter((state) => (reasonsAfterApply(state) ?? []).some((line) => line.startsWith("Machine | ")))
            .map((state) => clusterOf(state).id)
            .sort(),
        );

      // Whether the page could bring the header of the list into view there (the facts that no probe reached, 2): where
      // the header stands once the door moved the focus, and where it stands once it is scrolled into view.
      const header = listOf(overview).locator(".header").first();
      const place = await header.evaluate((element) => {
        const page = element.closest<HTMLElement>('[data-testid="capi-overview-page"]');
        const box = () => element.getBoundingClientRect();
        const atDoor = { top: box().top, bottom: box().bottom, scrollTop: page?.scrollTop ?? 0 };

        element.scrollIntoView({ block: "nearest" });

        const scrolled = { top: box().top, bottom: box().bottom, scrollTop: page?.scrollTop ?? 0 };
        const height = document.documentElement.clientHeight;

        if (page) page.scrollTop = atDoor.scrollTop;
        return { atDoor, scrolled, height };
      });
      const inView = (box: { top: number; bottom: number }) => box.top >= 0 && box.bottom <= place.height;

      console.log(
        `step 5, the header of the list from a door: in view as the door moved the focus: ${inView(place.atDoor)}, at ${Math.round(place.atDoor.top)} px; scrolled into view: ${inView(place.scrolled)}, at ${Math.round(place.scrolled.top)} px, the page scrolled from ${place.atDoor.scrollTop} to ${place.scrolled.scrollTop} px`,
      );
      await shot("list-holds-machine");

      // The count of the Clusters of the first group of "Why": the Clusters of that group.
      await back();
      await expect.poll(showOf, viewTimeout).toBe(null);

      const first = overview.getByTestId("capi-overview-why-row").first();
      const firstClusters = Number(
        ((await first.getByTestId("capi-overview-why-clusters").textContent()) ?? "").trim(),
      );
      // The Clusters of that group, from the expectations: those of the states whose groups of "Why" hold its kind, its
      // group and what it rests on, the first three cells of its row.
      const firstGroup = (
        await first.evaluate((row) =>
          [...row.querySelectorAll(":scope > .TableCell")].map((cell) => (cell.textContent ?? "").trim()),
        )
      )
        .slice(0, 3)
        .join(" | ");
      const firstIds = STATES.filter((state) =>
        (reasonsAfterApply(state) ?? []).some((line) => line.startsWith(`${firstGroup} | `)),
      )
        .map((state) => clusterOf(state).id)
        .sort();

      expect(firstIds.length, firstGroup).toBe(firstClusters);
      await first.getByTestId("capi-overview-why-clusters").click();
      await expect.poll(() => (showOf() ?? "").startsWith("reason:"), viewTimeout).toBe(true);
      await expect.poll(async () => (await focused()).filter, viewTimeout).toBe(showOf());
      await expect.poll(async () => idsOf(await allRowIds(overview)), viewTimeout).toEqual(firstIds);

      // The counts of control-plane-kamaji and of control-plane-kubeadm: the nine Kamaji Clusters, and those whose
      // control plane is a KubeadmControlPlane (P10).
      const kamaji = STATES.filter((state) => state.startsWith("kamaji-")).map((state) => clusterOf(state).id);
      // Those whose control plane is a KubeadmControlPlane: every other state whose panel of the control planes counts
      // one.
      const kubeadm = STATES.filter(
        (state) => !state.startsWith("kamaji-") && summedPanel("ControlPlane", [state]).length > 0,
      ).map((state) => clusterOf(state).id);

      for (const [label, expected] of [
        ["control-plane-kamaji", kamaji],
        ["control-plane-kubeadm", kubeadm],
      ] as const) {
        const row = overview
          .getByTestId("capi-overview-provider")
          .filter({ has: frame.getByTestId("capi-overview-provider-label").getByText(label, { exact: true }) });

        await row.getByTestId("capi-overview-provider-clusters").click();
        await expect.poll(showOf, viewTimeout).toBe(`provider:${label}`);
        await expect.poll(async () => (await focused()).filter, viewTimeout).toBe(`provider:${label}`);
        await expect.poll(async () => idsOf(await allRowIds(overview)), viewTimeout).toEqual([...expected].sort());
      }

      // The same by the keyboard: a click on the title of the page gives the frame the keyboard, then Tab from the title
      // of the ring of the Clusters goes through the doors of the panels in their order, to that of the Machines, and
      // Enter presses it (P14).
      await openOverview();
      await overview.locator("h5").first().click();
      await overview.getByTestId("capi-overview-panel-Cluster-title").focus();

      const order = [(await focused()).testId ?? ""];

      for (let press = 0; press < 12 && order[order.length - 1] !== "capi-overview-panel-Machine-title"; press += 1) {
        await keyboard.press("Tab");
        order.push((await focused()).testId ?? "");
      }
      // After the title of each ring, the door to the list of its kind (P4, "Notes and deviations").
      expect(order.filter((testId) => testId.startsWith("capi-overview-panel-"))).toEqual([
        ...["Cluster", "ControlPlane", "MachineDeployment", "MachinePool"].flatMap((kind) => [
          `capi-overview-panel-${kind}-title`,
          `capi-overview-panel-${kind}-list`,
        ]),
        "capi-overview-panel-Machine-title",
      ]);
      await keyboard.press("Enter");
      await expect.poll(showOf, viewTimeout).toBe("holds:Machine");
      await expect.poll(async () => (await focused()).filter, viewTimeout).toBe("holds:Machine");

      // Tab from the title of the ring of the Clusters through every door of the page, in the order of P14: the panels,
      // the counts of "Why" and its button, the names, the parts and the button of "What is changing", the title of the
      // part of the providers with the label and the count of each (SPEC-0016, P14), the buttons of the filter, and the
      // list of the host. The namespace filter of the header, before the panels, is a select of the host that the walk
      // does not enter, and the list of the host ends it.
      await openOverview();
      await overview.locator("h5").first().click();
      await overview.getByTestId("capi-overview-panel-Cluster-title").focus();

      const partOf = () =>
        frame.evaluate(() => {
          const element = document.activeElement as HTMLElement | null;

          if (element === null) return "none";
          if (element.closest(".ItemListLayout")) return "list";
          if (element.getAttribute("data-testid") === "capi-overview-filter") return "filter";
          return (
            element
              .closest<HTMLElement>(
                '[data-testid="capi-overview-panels"], [data-testid="capi-overview-why"], [data-testid="capi-overview-changes"], [data-testid="capi-overview-providers"]',
              )
              ?.getAttribute("data-testid") ?? "elsewhere"
          );
        });
      const walked = [await partOf()];
      // The doors of the part of the providers that the walk goes through: its title, then the label of each provider,
      // and the count of its Clusters where it is counted.
      const ofProviders: string[] = [];

      for (let press = 0; press < 160 && walked[walked.length - 1] !== "list"; press += 1) {
        await keyboard.press("Tab");

        const part = await partOf();

        if (part !== walked[walked.length - 1]) walked.push(part);
        if (part === "capi-overview-providers") {
          ofProviders.push(await frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "none"));
        }
      }
      console.log(`step 5, the doors by the keyboard: ${walked.join(", ")}`);
      expect(walked).toEqual([
        "capi-overview-panels",
        "capi-overview-why",
        "capi-overview-changes",
        "capi-overview-providers",
        "filter",
        "list",
      ]);
      expect(ofProviders[0]).toBe("capi-overview-providers-title");
      expect(ofProviders.filter((door) => door === "capi-overview-provider-label")).toHaveLength(
        DEFINITIONS_PROVIDERS.length,
      );

      // The door of the Machines to their list: the page of the Machines, with no parameter that holds a value, in the
      // namespaces of the filter, which the page finds as the overview had it (P4, "Notes and deviations").
      await (await openOverview()).getByTestId("capi-overview-panel-Machine-list").click();
      await expect
        .poll(() => {
          const { pathname, searchParams } = new URL(frame.url());

          return { pathname, set: [...searchParams].filter(([, value]) => value !== "") };
        }, viewTimeout)
        .toEqual({ pathname: extensionPageAddress(MACHINES_PAGE), set: [] });
      await frame.getByTestId("capi-machines-page").getByTestId("capi-machine-name").first().waitFor(viewTimeout);
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 6: lists what is changing in the order of P9, opens the details of a Cluster over the overview at 480 px, closes them on Escape with the focus back on the name, and opens the tree at the node of a part (P9, P11)",
    async () => {
      const { session, frame } = opened();
      const overview = await openOverview();
      const changes = overview.getByTestId("capi-overview-changes");

      await until(
        "the rows of What is changing",
        async () => (await changes.getByTestId("capi-overview-changes-spinner").count()) === 0,
      );

      // The rows of the expectations at the capture, every state together: the activities that are Blocked first and
      // Paused last, the step reads the Cluster, the activity and its part of each row in order.
      const expected = STATES.flatMap((state) => EXPECTED_CHANGES[state]?.capture ?? []);
      const rows = await changes.getByTestId("capi-overview-change").evaluateAll((elements) =>
        elements.map((row) => {
          const cells = [...row.querySelectorAll(":scope > .TableCell")].map((cell) => (cell.textContent ?? "").trim());

          return { cluster: row.querySelector<HTMLElement>("[data-capi-cluster]")?.dataset.capiCluster ?? "", cells };
        }),
      );

      // Eight at first, the rest behind the count of the title.
      expect(rows.length).toBe(Math.min(8, expected.length));
      for (const row of rows) {
        expect(
          expected.some((line) => line.startsWith(`${row.cluster} | ${row.cells[1]?.split(/\s/)[0] ?? ""}`)),
          `${row.cluster}: ${row.cells.join(" | ")}`,
        ).toBe(true);
      }

      // The rows of the activities that are Blocked, in the tone of a warning when every other is within its threshold: the
      // first of the panel, the oldest of them first (P9), each with the start that the model gives it from what the
      // cluster holds of its Cluster now (`blockedChanges`). The start is the creation of the Cluster where the condition
      // is older than it, as the conditions of these sets are, and the apply creates the sets one after the other: a page
      // that read the time of the condition alone would show other starts, in the reverse of this order.
      const blocked = blockedChanges(STATES, (id) => {
        const [namespace, name] = id.split("/");

        return JSON.parse(
          cluster.kubectl([
            ...["get", "clusters.v1beta2.cluster.x-k8s.io", name],
            ...["--namespace", namespace, "--output", "json"],
          ]),
        ) as ChangingCluster;
      });
      // What a row shows of its activity, without the time since its start that follows the words, and its start, whatever
      // the time zone in which the host writes it, or its words when it has none.
      const shownOf = ([, activity = "", since = ""]: readonly string[]) =>
        `${activity.replace(/ \d.*$/, "")} | ${Number.isNaN(Date.parse(since)) ? since : new Date(since).toISOString()}`;

      expect(blocked.length, "the activities that are Blocked, whose order the step checks").toBeGreaterThan(1);
      expect(rows.slice(0, blocked.length).map(({ cluster: id, cells }) => `${id} | ${shownOf(cells)}`)).toEqual(
        blocked.slice(0, rows.length).map(({ cluster: id, activity, since }) => `${id} | ${activity} | ${since}`),
      );

      const pausedAt = rows.findIndex((row) => (row.cells[1] ?? "").startsWith("Paused"));

      if (pausedAt >= 0) {
        expect(rows.slice(pausedAt).every((row) => (row.cells[1] ?? "").startsWith("Paused"))).toBe(true);
      }

      // Its button shows every Cluster that is changing.
      await changes.getByTestId("capi-overview-changes-all").click();
      await expect.poll(showOf, viewTimeout).toBe("changing");
      await expect
        .poll(async () => (await allRowIds(overview)).length, viewTimeout)
        .toBe(new Set(expected.map((line) => line.split(" | ")[0])).size);

      // The name of a Cluster opens its details over the overview, their left edge at 480 px of the frame; Escape
      // closes them, the focus back on the name (P11; SPEC-0005, H19).
      const name = changes.getByTestId("capi-overview-change").first().locator("[data-capi-cluster]");
      const address = await name.getAttribute("data-capi-cluster");
      // The width of the name and of its cell, which the log keeps: the first run in CI found the name not visible,
      // which the notes of SPEC-0006 record as a defect of the view, left to the main session.
      const widths = await name.evaluate((button) => ({
        name: Math.round(button.getBoundingClientRect().width),
        cell: Math.round(button.parentElement?.getBoundingClientRect().width ?? 0),
      }));

      console.log(
        `step 6, the name of the first row of What is changing: ${widths.name} px in a cell of ${widths.cell} px`,
      );
      await name.click();

      const details = frame.getByTestId("capi-cluster-details");

      await details.waitFor(viewTimeout);
      await until("the drawer to end its slide", () =>
        details.evaluate(
          (element) =>
            Math.abs(
              (element.closest(".Drawer") ?? element).getBoundingClientRect().right -
                document.documentElement.clientWidth,
            ) <= 0.5,
        ),
      );

      const left = await details.evaluate(
        (element) => (element.closest(".Drawer") ?? element).getBoundingClientRect().left,
      );

      expect(Math.round(left)).toBe(DRAWER_LEFT);
      await shot("details");
      await session.window.keyboard.press("Escape");
      await details.waitFor({ state: "detached", ...viewTimeout });
      await expect
        .poll(
          () => frame.evaluate(() => (document.activeElement as HTMLElement | null)?.dataset.capiCluster ?? null),
          viewTimeout,
        )
        .toBe(address);

      // The part of the column Through opens the tree of its Cluster at its node, with its details (SPEC-0005, P2).
      const through = changes.getByTestId("capi-overview-change-through").first();

      if ((await through.count()) > 0) {
        const part = ((await through.textContent()) ?? "").trim();

        await through.click();
        await treeOf(frame).waitFor(viewTimeout);
        expect(new URL(frame.url()).pathname).toBe(TREE_PAGE);
        await expect
          .poll(async () => (await titleOf(detailsOf(frame))) ?? "", viewTimeout)
          .toContain(part.split(" ").slice(1).join(" "));
      }
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 7: shows the five providers in their order, infrastructure-docker from the inventory of no-status, the others N/A with why, every type, and Not known with why in the column Controller, the inventory read whatever the filter selects, and leaves no watch with no answer when the filter goes back to every state (P3, P10; SPEC-0004, P19)",
    async () => {
      const { frame } = opened();
      const overview = await openOverview();
      const providerRow = (label: string) =>
        overview
          .getByTestId("capi-overview-provider")
          .filter({ has: frame.getByTestId("capi-overview-provider-label").getByText(label, { exact: true }) });
      const cellsOf = (label: string) =>
        providerRow(label).evaluate((row) =>
          [...row.querySelectorAll(":scope > .TableCell")].map((cell) => (cell.textContent ?? "").trim()),
        );
      const labels = () => overview.getByTestId("capi-overview-provider-label").allTextContents();

      await expect.poll(labels, viewTimeout).toEqual(DEFINITIONS_PROVIDERS);

      const definitions = definitionsByLabel();
      // The element of a cell of the row of a provider that carries its tooltip, by the place of the cell.
      const cellOf = (label: string, place: number) =>
        providerRow(label).locator(":scope > .TableCell").nth(place).locator("> *").first();

      for (const label of DEFINITIONS_PROVIDERS) {
        const [, type, version, namespace, kinds, contract, controller] = await cellsOf(label);

        expect(type, label).toBe(DEFINITIONS_PROVIDER_TYPES[label]);
        // The kinds and the contracts of each from its definitions, read with the label of a provider (P10).
        expect(Number(kinds), label).toBe(definitions.get(label)?.kinds ?? Number.NaN);
        expect(contract, label).toBe(definitions.get(label)?.contracts ?? "");
        if (label === INVENTORY.label) {
          expect(version, label).toBe(INVENTORY.version);
          expect(namespace, label).toBe(clusterOf("no-status").namespace);
          // The whole text of the cell, which may be cut (SPEC-0016, P2).
          expect(await linesOf(cellOf(label, 3)), label).toEqual([clusterOf("no-status").namespace]);
        } else {
          // N/A, with why in the tooltip of each.
          expect(version, label).toBe("N/A");
          expect(namespace, label).toBe("N/A");
          expect(await linesOf(cellOf(label, 2)), label).toEqual([
            "No object of the inventory of clusterctl or of the Cluster API Operator names this provider.",
          ]);
          expect(await linesOf(cellOf(label, 3)), label).toEqual([
            "No object that the read of the providers holds names this provider.",
          ]);
        }
        expect(controller, label).toContain("Not known");

        const why = await linesOf(providerRow(label).getByTestId("capi-overview-controller"));

        expect(why[0], label).toMatch(/^Not known: \S/);
      }

      // The inventory is read whatever the filter selects: the namespace of healthy alone, once the choice has taken
      // effect, the button "Every Cluster" counting the Cluster of healthy alone, and not before, when the row would
      // still show what the read of every namespace drew.
      let chosen = Number.NaN;

      await selectNamespaces(frame, [clusterOf("healthy").namespace]);
      try {
        await expectEveryCluster(overview, 1);
        await expect.poll(async () => (await cellsOf(INVENTORY.label))[2], viewTimeout).toBe(INVENTORY.version);
        expect((await cellsOf(INVENTORY.label))[3]).toBe(clusterOf("no-status").namespace);
      } finally {
        chosen = Date.now();
        await selectNamespaces(frame, namespaces);
      }
      // From one namespace, watched by itself, back to those of every state: the watches of step 1 again, which step 8
      // writes a Machine under.
      await expectOneWatchOfEachKind("step 7", chosen);
      await expectEveryCluster(overview, states.length);
      expect(await opened().session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 8: moves a worker Machine of healthy to Unhealthy, lists its Cluster with the Machine in its cell Where, and adds a group to Why, with no reload (P13)",
    async () => {
      const { frame } = opened();
      const overview = await openOverview();
      const { namespace, id } = clusterOf("healthy");
      const machines = "machines.v1beta2.cluster.x-k8s.io";
      const machinesTitle = () =>
        overview
          .getByTestId("capi-overview-panel-Machine-title")
          .textContent()
          .then((text) => (text ?? "").trim());
      const unhealthyMachines = async () => {
        const legend = await overview
          .getByTestId("capi-overview-panel-Machine")
          .locator(".LegendBadge")
          .allTextContents();
        // Every group of an Unhealthy health, in progress, past its threshold or not, as the Cluster of healthy holds
        // its Machines in one of them (P4).
        return legend
          .map((text) => text.trim())
          .filter((text) => /^Unhealthy(?:, in progress|, past its threshold)?(?: \(\d+ stale\))?: \d+$/.test(text))
          .reduce((sum, text) => sum + Number(/(\d+)$/.exec(text)?.[1] ?? 0), 0);
      };
      // The counts before the write are those of the expectations, read once the panel of the Machines shows them: the
      // overview counts the Machines once the first pass of their evaluation has ended, and a read before it finds no
      // legend.
      const expectedMachines = summedPanel("Machine", STATES);
      const before = expectedMachines
        .filter((group) => group.words.startsWith("Unhealthy"))
        .reduce((sum, group) => sum + group.count, 0);
      const totalBefore = `Machines (${expectedMachines.reduce((sum, group) => sum + group.count, 0)})`;

      await expect.poll(machinesTitle, viewTimeout).toBe(totalBefore);
      await expect.poll(unhealthyMachines, viewTimeout).toBe(before);

      // The groups of "Why" before the write are those of the expectations too, read once the part shows them all:
      // step 7 ends by choosing the namespaces again, the host then loads every store of the list again
      // (SPEC-0004, P19), and until the load of a kind ends "Why" leaves out the objects that wait for it, and shows
      // the groups of the others (SPEC-0006, "Notes and deviations"). A read before that counted 3 and 6 groups of 28.
      let reasonsBefore: string[] = [];

      await expect
        .poll(async () => {
          reasonsBefore = await reasonRows(overview);
          return [...reasonsBefore].sort((one, other) => one.localeCompare(other));
        }, viewTimeout)
        .toEqual(mergedReasons(STATES));

      expect(LOOKS).not.toContain(id);
      await markFrame();

      const object = JSON.parse(
        cluster.kubectl(["get", machines, NOT_READY_WORKER, "--namespace", namespace, "--output", "json"]),
      ) as { status: { conditions: Record<string, unknown>[] } };
      const at = object.status.conditions.findIndex((condition) => condition.type === NOT_READY.type);
      const original = object.status.conditions[at];
      const setCondition = (condition: Record<string, unknown>) =>
        cluster
          .kubectl([
            ...["patch", machines, NOT_READY_WORKER, "--namespace", namespace, "--subresource", "status"],
            ...["--type", "json", "--patch"],
            JSON.stringify([
              { op: "test", path: `/status/conditions/${at}/type`, value: NOT_READY.type },
              { op: "replace", path: `/status/conditions/${at}`, value: condition },
            ]),
            ...["--output", "jsonpath={.metadata.resourceVersion}"],
          ])
          .trim();
      const key = `Machine/${namespace}/${NOT_READY_WORKER}`;

      expect(at).toBeGreaterThanOrEqual(0);
      pending.set(`the condition Ready of ${NOT_READY_WORKER}`, () => {
        setCondition(original);
      });
      try {
        recordWrite(
          key,
          versionOf(machines, namespace, NOT_READY_WORKER),
          setCondition({
            ...original,
            ...NOT_READY,
            lastTransitionTime: new Date().toISOString().replace(/\.\d+Z$/, "Z"),
          }),
          "The status of the session",
        );
        try {
          await expect.poll(unhealthyMachines, viewTimeout).toBe(before + 1);
        } catch (error) {
          // What the host held when the panel did not move, so that a run tells a store that the write never
          // reached, its watch open or not, from a view that did not follow its store. The Machines are read and watched
          // over the whole cluster, whose version the API keeps apart from that of a namespace.
          const held = await frame.evaluate(
            ({ namespace, name }) => {
              const manager = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager;
              const api = manager?.getApi(
                (item) => item.kind === "Machine" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
              );
              const store = api === undefined ? undefined : manager?.getStore(api);

              return {
                object: store?.getByName(name, namespace)?.metadata.resourceVersion ?? "(none)",
                api: api?.getResourceVersion() ?? "(none)",
              };
            },
            { namespace, name: NOT_READY_WORKER },
          );
          const waiting = waitingWatches(recorded().requests());
          const covered = (watches: readonly SentRequest[]) =>
            (watchedNamespaces(watches)["/apis/cluster.x-k8s.io/v1beta2/machines"] ?? [])
              .map((each) => each || "the whole cluster")
              .join(", ") || "nothing";

          console.log(
            `step 8: the panel of the Machines did not move: the write gave the version ${ownWrites.get(key)}, the store of the host holds the Machine at ${held.object} and its API the whole cluster at ${held.api}; the open watches of the Machines cover ${covered(openWatches(recorded().requests()))}, and those with no answer ${covered(waiting)}; ${waiting.length} watches of the frame wait with no answer`,
          );
          throw error;
        }
        expect(await machinesTitle()).toBe(totalBefore);
        let listed: string[] = [];

        try {
          await expect
            .poll(async () => {
              listed = await allRowIds(overview);
              return listed.includes(id);
            }, viewTimeout)
            .toBe(true);
        } catch (error) {
          // What the list and the filter showed, so that a run tells the filter that does not count the Cluster from
          // a list that does not draw a row that the filter counts.
          console.log(
            `step 8: the list did not show ${id}: its rows ${listed.join(", ")}; the buttons ${(await filterButtons(overview)).map((button) => `${button.value} ${button.text}`).join("; ")}`,
          );
          throw error;
        }

        const row = await rowOfCluster(overview, id);

        expect(((await row.getByTestId("capi-overview-where").textContent()) ?? "").trim()).toContain(
          "Machines: 1 Unhealthy",
        );
        await search(overview, "");

        const reasonsAfter = await reasonRows(overview);

        expect(reasonsAfter.length).toBe(reasonsBefore.length + 1);
        const added = reasonsAfter.filter((group) => !reasonsBefore.includes(group));

        expect(added).toHaveLength(1);
        expect(added[0]).toMatch(
          new RegExp(
            `^Machine \\| Unhealthy(?:, in progress|, past its threshold)? \\| Ready False ${NOT_READY.reason} \\| 1 \\| 1$`,
          ),
        );
        // With no reload: the frame keeps the mark that the session left in it.
        expect(await frameMarked()).toBe(true);
      } finally {
        recordWrite(
          key,
          versionOf(machines, namespace, NOT_READY_WORKER),
          setCondition(original),
          "The undo of the status of the session",
        );
        pending.delete(`the condition Ready of ${NOT_READY_WORKER}`);
      }
      await expect.poll(unhealthyMachines, viewTimeout).toBe(before);
      void frame;
      expect(await opened().session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 9: opens the details of a Cluster over the overview from a click on its row, whose row Tree and references of Cluster API open the tree, and no door the details of the host for an object of Cluster API (P11; SPEC-0001, A7)",
    async () => {
      const { frame } = opened();
      const overview = await openOverview("all");
      const { id, namespace, name } = clusterOf("rolling-out");
      const row = await rowOfCluster(overview, id);

      // A click on the row, off its name.
      await row.getByTestId("capi-overview-where").click();

      const details = frame.getByTestId("capi-cluster-details");

      await details.waitFor(viewTimeout);
      expect(new URL(frame.url()).searchParams.get("details")).toBe(`${namespace}/${name}`);

      // The section Add-ons counts nothing here, since the overview reads neither the ClusterResourceSets nor their
      // bindings: its door has the name of the kind and no number (SPEC-0014, P3).
      const addOns = details.getByTestId(ADD_ONS_SECTION).getByTestId(ADD_ONS_DOOR);

      await addOns.waitFor(viewTimeout);
      expect((await addOns.textContent())?.trim()).toBe("ClusterResourceSets");
      expect(await addOns.getAttribute("data-capi-opens")).toBe(`cluster-resource-sets:${namespace}/${name}`);

      // The control plane, a reference of Cluster API, opens the tree at its node, never the details of the host.
      const controlPlane = details.getByTestId("capi-details-section-control-plane").locator("button").first();

      await controlPlane.click();
      await treeOf(frame).waitFor(viewTimeout);

      const url = new URL(frame.url());

      expect(url.pathname).toBe(TREE_PAGE);
      expect(url.searchParams.get("cluster")).toBe(`${namespace}/${name}`);
      expect(url.searchParams.get("kube-details")).toBe(null);

      // The row Tree of the details opens the tree of the Cluster.
      await openOverview("all");
      await (await rowOfCluster(overview, id)).getByTestId("capi-overview-where").click();
      await details.getByTestId("capi-details-section-tree").waitFor(viewTimeout);
      await details.getByTestId("capi-details-open-tree").click();
      await treeOf(frame).waitFor(viewTimeout);
      expect(new URL(frame.url()).searchParams.get("cluster")).toBe(`${namespace}/${name}`);
      expect(new URL(frame.url()).searchParams.get("kube-details")).toBe(null);
      expect(await opened().session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, which the check of Safety sees (10)",
    async () => {
      const { namespace, name } = clusterOf("healthy");

      pending.set("the planted label", () => {
        cluster.kubectl([
          ...["patch", "clusters.v1beta2.cluster.x-k8s.io", name, "--namespace", namespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "Cluster" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          await api?.patch(
            { name, namespace },
            { metadata: { labels: { "freelens-capi-planted": "write" } } },
            "merge",
          );
        },
        { namespace, name },
      );
    },
  );

  it("step 10: sends no request but a GET, a list or a watch, to the groups that the overview reads, and leaves every object of the fixtures at the version that it had or that a write of the session gave it (Safety)", () => {
    // The groups of Cluster API and of its providers, `clusterctl.cluster.x-k8s.io` of the inventory among them, of the
    // definitions, and `apps` of the Deployments (SPEC-0006, "Safety").
    const groups = /\/api-kube\/apis\/(?:[^/]*cluster\.x-k8s\.io|apiextensions\.k8s\.io|apps)\//;
    const writes = (recorder?.requests() ?? []).filter(
      (request) => request.at >= from && groups.test(request.url) && request.method !== "GET",
    );
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== (ownWrites.get(key) ?? version))
      .map(([key]) => key);

    expect({
      writes: writes.map((write) => `${write.method} ${write.url}`),
      changed,
    }).toEqual({ writes: [], changed: [] });
  });

  // Not in the short scope, whose workflow makes no such cluster (`scope.ts`).
  it.skipIf(SHORT_SCOPE)(
    "step 11: says on the cluster with no definition of Cluster API that it is not installed, what installs it and what the definitions say, and sends no request to Cluster API, to the operator or for the Deployments of the providers (P3, P15, P18; SPEC-0004, P20)",
    async () => {
      const { session } = opened();

      // The catalog lists the cluster once the sync of the profile has read its kubeconfig; outside CI a profile with
      // no such entry skips the step.
      try {
        await until("the catalog to list the cluster with no Cluster API", () => catalogLists(session, BARE_CLUSTER));
      } catch (error) {
        if (process.env.CI) throw error;
        console.warn(`Skipping step 11: the catalog does not list ${BARE_CLUSTER}, made by pnpm e2e:cluster:up:bare`);
        return;
      }

      // The requests of the frame count from the moment that the step opens the cluster, by the host that the id of the
      // cluster in the catalog gives its frame, read before it opens. As it starts, the frame lists the definitions with
      // the other reads of the host, and neither page of the extension sends a request of its own there, since both
      // read the store of definitions of the host: a frame that starts fast has sent every request by the time its
      // sidebar shows, and a record that began then held none in some runs.
      const host = await clusterFrameHost(session, BARE_CLUSTER);
      const opening = Date.now();
      const bare = await openCluster(session, BARE_CLUSTER);

      expect(new URL(bare.url()).host).toBe(host);
      await openExtensionPage(bare, "overview");

      const state = bare.getByTestId("capi-overview-not-installed");

      await state.waitFor(viewTimeout);

      const words = ((await state.textContent()) ?? "").replace(/\s+/g, " ").trim();

      expect(words).toBe(
        "Cluster API is not installed in this cluster: it serves no Cluster at cluster.x-k8s.io/v1beta2. clusterctl init, or the Cluster API Operator, installs it. This cluster serves no kind of the Cluster API Operator.",
      );
      // The part of the providers from the definitions alone: no definition carries the label of a provider.
      await bare.getByTestId("capi-overview-providers").waitFor(viewTimeout);
      expect(((await bare.getByTestId("capi-overview-providers").locator("h6").textContent()) ?? "").trim()).toBe(
        "Providers (0)",
      );
      expect(await bare.getByTestId("capi-overview-provider").count()).toBe(0);
      // In the place of its rows, what it looked for and that it found nothing: the definitions alone, since the read
      // of the providers does not start where Cluster API is not installed (P15).
      expect(((await bare.getByTestId("capi-overview-providers-none").textContent()) ?? "").trim()).toBe(
        "No provider was found: no definition carries the label cluster.x-k8s.io/provider.",
      );
      await shot("not-installed");

      // The page of the Clusters says that it is not installed (SPEC-0004, P20).
      await openExtensionPage(bare, "clusters");
      await bare.getByTestId("capi-clusters-not-installed").waitFor(viewTimeout);

      // The frame was recorded: its reads of the definitions, the list from which both pages say that Cluster API is
      // not installed, and its watch. No request of the frame to a group of Cluster API or of the operator, and none
      // for Deployments with the selector of the label of a provider, since the read of the providers does not start
      // there (P3).
      const sent = (recorder?.requests() ?? []).filter(
        (request) => request.at >= opening && URL.canParse(request.url) && new URL(request.url).host === host,
      );
      const ofDefinitions = sent.filter(
        (request) =>
          request.method === "GET" &&
          new URL(request.url).pathname === "/api-kube/apis/apiextensions.k8s.io/v1/customresourcedefinitions",
      );
      const ofCapi = sent.filter((request) => /\/api-kube\/apis\/[^/]*cluster\.x-k8s\.io\//.test(request.url));
      const ofProviders = sent.filter(
        (request) =>
          new URL(request.url).pathname.endsWith("/deployments") &&
          decodeURIComponent(new URL(request.url).search).includes("cluster.x-k8s.io/provider"),
      );

      expect(ofDefinitions.length).toBeGreaterThan(0);
      expect(ofCapi.map((request) => `${request.method} ${request.url}`)).toEqual([]);
      expect(ofProviders.map((request) => `${request.method} ${request.url}`)).toEqual([]);
      await disconnectCluster(session, BARE_CLUSTER);
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );
});

// Navigates the root frame with the navigation of the extension API (AGENTS.md, "Driving the UI").
async function navigateRoot(window: Page, address: string) {
  await window.evaluate((address) => {
    globalThis.FreelensExtensionApi.Renderer?.Navigation.navigate(address);
  }, address);
}
