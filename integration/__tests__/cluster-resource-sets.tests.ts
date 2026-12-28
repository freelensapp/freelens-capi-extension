/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the ClusterResourceSets (SPEC-0014, "In Freelens", case 1 for the list), on the cluster of the
// definitions, in the full scope alone. It makes through the scripts, in a namespace of its own, the objects of
// `add-on-objects.ts`, three Clusters, a ClusterResourceSet in each of its states and the bindings, and the filter of
// the host holds that namespace alone. Of the fixtures it reads one set, `bootstrap-content`, in step 8, as whichever
// apply before it left it: nothing that the step checks changes with time, so it needs no apply of its own. It checks:
//
// 1. the entry of the sidebar, which opens the page, and every row of the list in the default order, cell by cell, against
//    what `cluster-resource-sets-checks.ts` works out from the objects with nothing of the views; the tooltip of the
//    Clusters column of a set not complete, of one that no longer reaches a Cluster and of one that reaches none, and why
//    a set has no Status (P1, P2, P5, P6);
// 2. the sort by Clusters, the least complete first, and the search by "Degraded" and by the name of a Cluster (P2);
// 3. the chip of a Cluster, from the address of the page: the sets that select the Cluster and those that its binding
//    names (P3, P5);
// 4. the drawer of a set, opened by its name, of `missing`, `apply-failed`, `unreadable` and `stale`: every section once
//    and in its order, the events last, the issues counted, the last failure, the selector and the strategy, each row of
//    the table of the Clusters with the lines of its resources, their ages and their tooltips, the Clusters not selected
//    and the count of each resource ("The details", P5 to P8; SPEC-0017, P7);
// 5. the doors of the details of `complete`: the name of a Cluster opens its details, and "tree" the node of the set in
//    the tree of that Cluster, with the same sections on the row of that Cluster alone and no other door to a tree (P5);
// 6. the filter, from the details of a Cluster: the section Add-ons opens the page with the chip, its rows are the sets
//    that the door counted, the chip goes away; and an address that names no Cluster (P3);
// 7. the panel in the details of the host of a set, with the same sections but the metadata and the events, from stores of
//    its own, as the filter of the host does not select its namespace (P4);
// 8. the nodes of the bootstrap kinds in the tree of the Cluster of `bootstrap-content` (case 4; P10 to P12): of each
//    KubeadmConfig and of the KubeadmConfigTemplate, the sections Bootstrap data and Kubeadm configuration against what
//    `bootstrap-nodes.ts` works out from the files of the set, two of their tooltips, and, on the nodes of the Machine
//    and of the MachinePool that repeat the error of a KubeadmConfig, the words that stand in its place. With the
//    details of each of them open, the text of the whole frame holds no mark of the set ("Safety", 4);
// 9. last, "Safety": no request of the frame that is not a GET, none that reads a Secret or a ConfigMap, which the sets
//    name, none at `v1beta1`, and none for a KubeadmConfig or for a template of the kubeadm providers while the frame
//    shows the page or a set in the details of the host: the trees of steps 5 and 8 read them. No text of a set that
//    the steps read holds the message of a deprecated condition or the hash of a binding.
//
// Its planted runs: TEST_PLANT_SETS_ROW expects another strategy in a row, which step 1 sees; TEST_PLANT_SETS_DETAILS
// expects that `apply-failed` is not applied in the other Cluster, which step 4 sees; TEST_PLANT_SETS_TREE expects at
// the node of step 5 what the page shows, every Cluster; TEST_PLANT_SETS_ADD_ONS expects one set more behind the door
// of step 6; TEST_PLANT_SETS_PANEL expects the metadata in the panel of step 7; TEST_PLANT_BOOTSTRAP_NODE expects one
// file more in the first configuration of step 8, and TEST_PLANT_BOOTSTRAP_MARK writes a mark of the set into the
// details of its first node before they are read; and, each a branch of step 9, which fails on its own assertion,
// TEST_PLANT_WRITE patches a label of a set from the frame; TEST_PLANT_SECRET_READ lists the Secrets of the namespace
// of the session; TEST_PLANT_CONFIG_MAP_READ its ConfigMaps; TEST_PLANT_V1BETA1_READ its ClusterResourceSets at
// `v1beta1`; and TEST_PLANT_CONFIG_READ its KubeadmConfigs. That namespace holds no KubeadmConfig, and no Secret of the
// project.
//
// With TEST_SCREENSHOTS_DIR it takes screenshots of the list, the chip, two drawers, the section Add-ons of a Cluster,
// the node of a set in the tree, the panel in the details of the host, the node of the KubeadmConfig that failed and
// that of the template, in the theme of the profile, which TEST_THEME and TEST_THEME_VARIANT check: a run for each
// theme gives both.
//
// The end of the session, also when a step failed, takes the finalizers off its objects, one of which is deleting, deletes
// the namespace, and checks that it is gone.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, MARK, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, ADD_ON_SETS, addOnObjects } from "./add-on-objects";
import {
  BOOTSTRAP_STATE,
  bootstrapNodeOf,
  bootstrapNodeProblems,
  expectedBootstrapNodes,
  expectedMirrors,
  readBootstrapNode,
  settledNode,
  withOneMoreFile,
} from "./bootstrap-nodes";
import {
  addOnsDoorWords,
  CLUSTER_RESOURCE_SET_NODE_SECTIONS,
  CLUSTER_RESOURCE_SET_PANEL_SECTIONS,
  CLUSTER_RESOURCE_SET_SECTIONS,
  clustersSortProblems,
  expectedClusterResourceSets,
  inTheTreeOf,
  keptSetsProblems,
  neverShownProblems,
  STRATEGY_TOOLTIPS,
  setDetailsProblems,
  setListProblems,
  setsRequestProblems,
  setTablesProblems,
} from "./cluster-resource-sets-checks";
import {
  ADD_ONS_DOOR,
  ADD_ONS_SECTION,
  CLUSTER_RESOURCE_SET_COLUMNS,
  CLUSTER_RESOURCE_SETS_CHIP,
  CLUSTER_RESOURCE_SETS_PAGE,
  clusterResourceSetAddresses,
  clusterResourceSetCell,
  clusterResourceSetDrawer,
  clusterResourceSetRows,
  clusterResourceSetsAddress,
  openClusterResourceSetsPage,
  readClusterResourceSetDetails,
  readSetSections,
  readSetTables,
  setClusterRow,
  setResourceLine,
} from "./cluster-resource-sets-page";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  extensionPageAddress,
  hostLists,
  installExtension,
  navigateCluster,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { CLUSTER_SIDEBAR, sidebarItemOf } from "./extension-pages";
import { searchList } from "./list-page";
import { LIST_HEAD } from "./list-search";
import { showEntries, showEntry } from "./pre-review-walk";
import { requestsBetween, requestsWithin } from "./request-checks";
import { checkTheme, makeScreenshotsFolder, screenshotsFolder, settle, shoot } from "./theme-shots";
import { openTree, TREE_PAGE, titleOf, tooltipLines, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { ExpectedClusterResourceSet } from "./cluster-resource-sets-checks";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

// The size of the window of the session, as the sessions of the tree and of the Machines have it.
const VIEWPORT = { width: 1280, height: 900 };

const repository = path.resolve(import.meta.dirname, "..", "..");
const OBJECTS = addOnObjects();
const EXPECTED = expectedClusterResourceSets(OBJECTS);

// The objects of the set of step 8, from its files.
const BOOTSTRAP_OBJECTS = readFixtureSet(path.join(repository, FIXTURES_FOLDER, BOOTSTRAP_STATE));

type SetName = (typeof ADD_ON_SETS)[number];

// The set of a state, as the page must show it.
function expectedSet(name: SetName): ExpectedClusterResourceSet {
  const found = EXPECTED.find((set) => set.name === name);

  if (found === undefined) throw new Error(`The objects of the session hold no ClusterResourceSet ${name}`);
  return found;
}

const addressOf = (name: string) => `${ADD_ON_NAMESPACE}/${name}`;

// The node of a set in the tree of a Cluster, as the parameter `details` of the page of the tree and the doors name it.
const nodeOf = (name: string) => `addons.cluster.x-k8s.io/ClusterResourceSet/${name}`;

const CLUSTERS_ADDRESS = extensionPageAddress("clusters");

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the ClusterResourceSets: ${reason}`);
    console.warn(`Skipping the session of the ClusterResourceSets: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the page of the ClusterResourceSets (SPEC-0014)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the frame shows a page of the extension: the host may show before it the page that it restored
  // as the cluster opened, whose requests are its own.
  let from = Number.POSITIVE_INFINITY;
  // The moment at which the objects were applied, from which the ages of the details count.
  let applied = Number.NaN;
  // The windows in which the frame shows the page of the ClusterResourceSets, or a set in the details of the host: the
  // requests for the kubeadm kinds are read in them, since the tree of a Cluster reads those kinds.
  const setWindows: { from: number; to?: number }[] = [];

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // A window opens before the frame goes to a view that must read no kubeadm kind, so that the lists that it sends as it
  // mounts are in it, and closes before the session takes the frame elsewhere.
  function showsSets() {
    if (setWindows.length === 0 || setWindows.at(-1)?.to !== undefined) setWindows.push({ from: Date.now() });
  }

  function leavesSets() {
    const last = setWindows.at(-1);

    if (last !== undefined) last.to ??= Date.now();
  }

  // The seconds since the objects were applied, which the ages of the details may have more than when they were written.
  const sinceApplied = () => (Date.now() - applied) / 1000;

  // The page and the parameters of the address of the frame that hold a value.
  function shownAddress(): { page: string; params: Record<string, string> } {
    const url = new URL(opened().frame.url());

    return {
      page: url.pathname,
      params: Object.fromEntries([...url.searchParams].filter(([, value]) => value !== "")),
    };
  }

  // What differs in the sections and in the tables of a view of a set, and what it shows that no view may show.
  async function viewProblems(
    view: Locator,
    what: string,
    expected: ExpectedClusterResourceSet,
    sections: readonly string[],
  ) {
    const read = await readSetSections(view, what);

    return [
      ...setDetailsProblems(read, expected, sections),
      ...setTablesProblems(await readSetTables(view, what), expected, sinceApplied()),
      ...neverShownProblems(what, (await view.textContent()) ?? ""),
    ];
  }

  // Closes the drawer of the page, and waits until it is gone.
  async function closeSet(name: string) {
    const drawer = clusterResourceSetDrawer(opened().frame);

    await drawer.getByTestId("capi-cluster-resource-set-details-close").click();
    await until(`the details of ${name} to close`, async () => (await titleOf(drawer)) === null);
  }

  // The details of a Cluster over the page of the Clusters, by their address, with its section Add-ons counted.
  async function addOnsOfCluster(name: string): Promise<Locator> {
    const { frame } = opened();
    const drawer = frame.getByTestId("capi-cluster-details");

    leavesSets();
    await navigateCluster(frame, `${CLUSTERS_ADDRESS}?${new URLSearchParams({ details: addressOf(name) })}`);
    await until(`the details of the Cluster ${name}`, async () => (await titleOf(drawer)) === `Cluster: ${name}`);

    const door = drawer.getByTestId(ADD_ONS_SECTION).getByTestId(ADD_ONS_DOOR);

    // The door has no number while the two kinds load (P3).
    await until(`the section Add-ons of the Cluster ${name} to count its sets`, async () =>
      /^\d/.test(((await door.textContent()) ?? "").trim()),
    );
    return door;
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one, through the helpers that
  // the walk of the pass and the other sessions share (SPEC-0007, P8, P12).
  async function shot(file: string) {
    if (screenshotsFolder() === undefined) return;
    expect(await settle(opened().session.window), file).toEqual([]);
    await shoot(opened().session.window, file);
  }

  // Waits until the list keeps the sets expected, and no other, in whatever order: the host filters the list a moment
  // after its search changes.
  async function keeps(page: Locator, what: string, expected: readonly ExpectedClusterResourceSet[]) {
    await expect
      .poll(async () => keptSetsProblems(await clusterResourceSetAddresses(page), expected), {
        ...viewTimeout,
        message: what,
      })
      .toEqual([]);
  }

  async function sortBy(page: Locator, column: string) {
    await page.locator(`${LIST_HEAD} .TableCell[id="${column}"]`).click(viewTimeout);
  }

  beforeAll(async () => {
    // What a run that was killed left goes first.
    removeObjects(cluster, ADD_ON_NAMESPACE);
    applied = Date.now();
    applyObjects(cluster, ADD_ON_NAMESPACE, OBJECTS);

    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    await installExtension(session);
    // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    await navigateCluster(frame, extensionPageAddress("clusters"));
    await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
    await selectNamespaces(frame, [ADD_ON_NAMESPACE]);
    from = Date.now();
    showsSets();
    if (screenshotsFolder() !== undefined) makeScreenshotsFolder();
    // Once, before a drawer is open, so that no click on the sidebar is one outside a drawer.
    await showEntries(frame);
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

    // The last errors that no case gave, before the namespace that the frame reads goes.
    const errors = await attempt(async () => {
      await session?.stopCollecting();
      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    recorder?.stop();
    await attempt(() => removeObjects(cluster, ADD_ON_NAMESPACE), undefined);

    const left = await attempt(
      () => cluster.kubectl(["get", "namespace", ADD_ON_NAMESPACE, "--ignore-not-found", "--output", "name"]).trim(),
      "",
    );

    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...(left === "" ? [] : [`The session left: ${left}`]),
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
    "step 1: the entry of the sidebar opens the page, whose list has a row for each ClusterResourceSet, in the default order, with its Clusters, Resources, Strategy, Activity, Condition and Status (P1, P2, P5, P6)",
    async () => {
      const { session, frame } = opened();
      const link = frame
        .getByTestId(CLUSTER_SIDEBAR)
        .getByTestId(`link-for-${sidebarItemOf(CLUSTER_RESOURCE_SETS_PAGE)}`);
      const page = frame.getByTestId("capi-cluster-resource-sets-page");

      // The page is one of the group Platform, which is expanded for its entry to be drawn (SPEC-0008, P10).
      await showEntry(frame, CLUSTER_RESOURCE_SETS_PAGE);
      expect(await link.textContent()).toContain("Cluster Resource Sets");
      await link.click(viewTimeout);
      await page.locator(LIST_HEAD).waitFor(viewTimeout);
      expect(new URL(frame.url()).pathname).toBe(extensionPageAddress(CLUSTER_RESOURCE_SETS_PAGE));

      const titles = await page.getByTestId("capi-cluster-resource-sets-head").allTextContents();

      expect(
        titles.map((title) => title.trim()),
        "the titles of the columns",
      ).toEqual([...CLUSTER_RESOURCE_SET_COLUMNS]);

      const expected = process.env.TEST_PLANT_SETS_ROW
        ? EXPECTED.map((set) => (set.name === "complete" ? { ...set, strategy: "Reconcile" } : set))
        : EXPECTED;
      const rows = await clusterResourceSetRows(page);

      console.log(`the list read ${rows.length} rows`);
      expect(setListProblems(rows, expected)).toEqual([]);
      expect(neverShownProblems("the list", (await page.textContent()) ?? "")).toEqual([]);

      for (const name of ["missing", "stale", "left-behind"] as const) {
        const cell = clusterResourceSetCell(page, addressOf(name), "clusters");

        expect(await tooltipLines(frame, session.window, cell), `the tooltip of the Clusters of ${name}`).toEqual(
          expectedSet(name).clustersTooltip,
        );
      }
      // A set that reaches a Cluster, applied nothing and has no condition: why its Status is N/A.
      expect(
        (await tooltipLines(frame, session.window, clusterResourceSetCell(page, addressOf("paused"), "status"))).join(
          "\n",
        ),
      ).toContain("This ClusterResourceSet applied to no Cluster.");
      await shot("cluster-resource-sets-list.png");
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 2: sorts by the Clusters, the least complete first, and finds the sets by the word Degraded and by the name of a Cluster (P2)",
    async () => {
      const { session, frame } = opened();
      const page = await openClusterResourceSetsPage(frame);

      await keeps(page, "every ClusterResourceSet", EXPECTED);
      try {
        await sortBy(page, "clusters");
        await expect
          .poll(async () => clustersSortProblems(await clusterResourceSetAddresses(page), EXPECTED), viewTimeout)
          .toEqual([]);
        await keeps(page, "every ClusterResourceSet, sorted by its Clusters", EXPECTED);

        const degraded = EXPECTED.filter((set) => set.health === "Degraded");

        // Checks that look for nothing would find nothing.
        expect(degraded.map((set) => set.name)).toEqual(["missing"]);
        await searchList(page, "Degraded");
        await keeps(page, "the sets that are Degraded", degraded);
        for (const name of [ADD_ON_CLUSTERS.b, ADD_ON_CLUSTERS.c]) {
          await searchList(page, name);
          await keeps(
            page,
            `the sets of the Cluster ${name}`,
            EXPECTED.filter((set) => set.of.includes(name)),
          );
        }
      } finally {
        // The host keeps the search and the sort of a list: the default order again, for the next run on this profile.
        await searchList(page, "");
        await sortBy(page, "namespace");
      }
      await keeps(page, "every ClusterResourceSet again", EXPECTED);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 3: keeps under the chip of a Cluster, given in the address, the sets that select it and those that its binding names (P3, P5)",
    async () => {
      const { session, frame } = opened();

      for (const name of [ADD_ON_CLUSTERS.c, ADD_ON_CLUSTERS.a]) {
        const page = await openClusterResourceSetsPage(frame, { cluster: addressOf(name) });
        const chip = frame.getByTestId(CLUSTER_RESOURCE_SETS_CHIP);

        await until(
          `the chip of the Cluster ${name}`,
          async () =>
            (await chip.count()) === 1 &&
            (await chip.getAttribute("aria-label")) === `Remove the filter by Cluster ${name}`,
        );
        await keeps(
          page,
          `the sets under the chip of ${name}`,
          EXPECTED.filter((set) => set.of.includes(name)),
        );
      }
      await shot("cluster-resource-sets-chip.png");
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 4: a name opens the details of its set, with every section once, and shows of missing, apply-failed, unreadable and stale the issues counted, the last failure, the selection, each Cluster with its resources and their ages, and the count of each resource (The details, P5 to P8; SPEC-0017, P7)",
    async () => {
      const { session, frame } = opened();
      const page = await openClusterResourceSetsPage(frame);
      const drawer = clusterResourceSetDrawer(frame);

      for (const name of ["missing", "apply-failed", "unreadable", "stale"] as const) {
        await clusterResourceSetCell(page, addressOf(name), "name").locator("button").click(viewTimeout);
        // The title of the set before its sections, so that none of the set before it is read.
        await readClusterResourceSetDetails(frame, name);

        const what = `the details of ${name}`;
        const view = drawer.getByTestId("capi-cluster-resource-set-details-view");
        const set = expectedSet(name);
        const expected =
          process.env.TEST_PLANT_SETS_DETAILS && name === "apply-failed"
            ? { ...set, tables: { ...set.tables, clusters: [...set.tables.clusters].reverse() } }
            : set;

        expect(await viewProblems(view, what, expected, CLUSTER_RESOURCE_SET_SECTIONS)).toEqual([]);

        // The tooltip of the strategy, and of the first line of each state that has one.
        const tables = await readSetTables(view, what);
        const [word] = set.tables.strategy;
        const seen = new Set<string>();

        expect(
          await tooltipLines(frame, session.window, view.getByTestId("capi-cluster-resource-set-strategy-words")),
          `the tooltip of the strategy of ${name}`,
        ).toEqual(STRATEGY_TOOLTIPS[word]);
        for (const row of set.tables.clusters) {
          for (const { resource, tooltip } of row.lines) {
            if (tooltip === undefined || seen.has(tooltip)) continue;
            seen.add(tooltip);
            expect(
              await tooltipLines(
                frame,
                session.window,
                setResourceLine(view, tables, row.name, resource).getByTestId("capi-set-resource-state"),
              ),
              `the tooltip of ${resource} on ${row.name} in ${what}`,
            ).toEqual([tooltip]);
          }
        }
        expect(seen.size, `the tooltips of the resources of ${name}`).toBeGreaterThan(0);
        if (name === "missing") await shot("cluster-resource-sets-details.png");
        if (name === "stale") await shot("cluster-resource-sets-details-stale.png");
        await closeSet(name);
      }
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 5: from the details of complete the name of a Cluster opens its details, and 'tree' the node of the set in the tree of that Cluster, with the same sections on its row alone (P5)",
    async () => {
      const { session, frame } = opened();
      const { a } = ADD_ON_CLUSTERS;
      const set = expectedSet("complete");
      const what = "the details of complete";
      const doors = [`cluster:${addressOf(a)}`, `node:${nodeOf("complete")}`];
      const open = async () => {
        await openClusterResourceSetsPage(frame, { details: addressOf("complete") });
        await readClusterResourceSetDetails(frame, "complete");
        return clusterResourceSetDrawer(frame).getByTestId("capi-cluster-resource-set-details-view");
      };
      const view = await open();

      expect(await viewProblems(view, what, set, CLUSTER_RESOURCE_SET_SECTIONS)).toEqual([]);

      const tables = await readSetTables(view, what);

      expect(tables.clusters.find((row) => row.name === a)?.opens, `the doors of ${a}`).toEqual(doors);

      // The name of the Cluster: its details over the page of the Clusters.
      const clusterDetails = frame.getByTestId("capi-cluster-details");

      leavesSets();
      await setClusterRow(view, a).locator(`[data-capi-opens="${doors[0]}"]`).click(viewTimeout);
      await until(`the details of the Cluster ${a}`, async () => (await titleOf(clusterDetails)) === `Cluster: ${a}`);
      expect(shownAddress()).toEqual({ page: CLUSTERS_ADDRESS, params: { details: addressOf(a) } });

      // "tree": the node of the set in the tree of that Cluster.
      showsSets();

      const again = await open();

      leavesSets();
      await setClusterRow(again, a).locator(`[data-capi-opens="${doors[1]}"]`).click(viewTimeout);

      const node = treeDetailsOf(frame);

      await until(
        `the details of the node of complete in the tree of ${a}`,
        async () => (await titleOf(node)) === "ClusterResourceSet: complete",
      );
      expect(shownAddress()).toEqual({
        page: extensionPageAddress("cluster-tree"),
        params: { cluster: addressOf(a), details: nodeOf("complete") },
      });

      const inTree = `the node of complete in the tree of ${a}`;

      expect(
        await viewProblems(
          node,
          inTree,
          process.env.TEST_PLANT_SETS_TREE ? set : inTheTreeOf(set, a),
          CLUSTER_RESOURCE_SET_NODE_SECTIONS,
        ),
      ).toEqual([]);

      const [row] = (await readSetTables(node, inTree)).clusters;

      // The name selects the root of the tree; there is no other door.
      expect(row.opens, "the doors of the one row of the node").toEqual([`node:cluster.x-k8s.io/Cluster/${a}`]);
      await shot("cluster-resource-sets-tree-node.png");
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 6: the section Add-ons of a Cluster opens the page with its chip and the sets that it counted, the chip goes away, and an address that names no Cluster says so (P3)",
    async () => {
      const { session, frame } = opened();

      for (const name of [ADD_ON_CLUSTERS.c, ADD_ON_CLUSTERS.a]) {
        const own = EXPECTED.filter((set) => set.of.includes(name));
        const door = await addOnsOfCluster(name);
        const count = own.length + (process.env.TEST_PLANT_SETS_ADD_ONS ? 1 : 0);

        expect((await door.textContent())?.trim(), `the door of ${name}`).toBe(addOnsDoorWords(count));
        expect(await door.getAttribute("data-capi-opens")).toBe(`cluster-resource-sets:${addressOf(name)}`);
        if (name === ADD_ON_CLUSTERS.a) {
          await door.scrollIntoViewIfNeeded(viewTimeout);
          await shot("cluster-resource-sets-add-ons.png");
        }
        showsSets();
        await door.click(viewTimeout);

        const page = frame.getByTestId("capi-cluster-resource-sets-page");
        const chip = frame.getByTestId(CLUSTER_RESOURCE_SETS_CHIP);

        await until(
          `the chip of the Cluster ${name}`,
          async () => (await chip.getAttribute("aria-label")) === `Remove the filter by Cluster ${name}`,
        );
        expect(shownAddress()).toEqual({
          page: extensionPageAddress(CLUSTER_RESOURCE_SETS_PAGE),
          params: { cluster: addressOf(name) },
        });
        await keeps(page, `the sets behind the door of ${name}`, own);
        await chip.click(viewTimeout);
        await until(`the chip of ${name} to go away`, async () => (await chip.count()) === 0);
        await keeps(page, `every set once the chip of ${name} is gone`, EXPECTED);
        expect(shownAddress().params).toEqual({});
      }

      // A value that is no address, and an address that no Cluster has.
      const page = frame.getByTestId("capi-cluster-resource-sets-page");

      for (const [value, id, words] of [
        [
          ADD_ON_CLUSTERS.a,
          "filter-invalid",
          `The address names no Cluster: the value of cluster is "${ADD_ON_CLUSTERS.a}", which is not <namespace>/<name>.`,
        ],
        [addressOf("add-on-gone"), "empty", `No ClusterResourceSets of add-on-gone in ${ADD_ON_NAMESPACE}`],
      ] as const) {
        await navigateCluster(frame, clusterResourceSetsAddress({ cluster: value }));

        const shown = page.getByTestId(`capi-cluster-resource-sets-${id}`);

        await shown.waitFor(viewTimeout);
        await expect.poll(async () => (await shown.textContent())?.trim(), viewTimeout).toBe(words);
        expect(await clusterResourceSetAddresses(page)).toEqual([]);
      }
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 7: the details of the host of a set hold the panel, with the sections of its details but the metadata and the events, from stores of its own (P4; SPEC-0004, P16)",
    async () => {
      const { session, frame } = opened();
      const name = "apply-failed";
      const hostDetails = frame.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId("capi-cluster-resource-set-details-view");
      const selfLink = `/apis/addons.cluster.x-k8s.io/v1beta2/namespaces/${ADD_ON_NAMESPACE}/clusterresourcesets/${name}`;

      showsSets();
      try {
        // The list of the host with `default` alone selected, so that no list reads the namespace of the set.
        await selectNamespaces(frame, ["default"]);
        await hostLists(frame, { group: "addons.cluster.x-k8s.io", plural: "clusterresourcesets" }, "default", []);
        await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
        await until(
          `the details of the host of ${name}`,
          async () => (await titleOf(hostDetails)) === `ClusterResourceSet: ${name}`,
        );
        expect(
          await viewProblems(
            panel,
            `the panel of ${name}`,
            expectedSet(name),
            process.env.TEST_PLANT_SETS_PANEL
              ? ["metadata", ...CLUSTER_RESOURCE_SET_PANEL_SECTIONS]
              : CLUSTER_RESOURCE_SET_PANEL_SECTIONS,
          ),
        ).toEqual([]);
        await panel.scrollIntoViewIfNeeded(viewTimeout);
        await shot("cluster-resource-sets-panel.png");
        await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
        await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      } finally {
        await selectNamespaces(frame, [ADD_ON_NAMESPACE]);
      }
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 8: the nodes of the KubeadmConfigs and of the KubeadmConfigTemplate of bootstrap-content in the tree of its Cluster, with whether the bootstrap data were made, why they were not and the summary of the configuration, and the nodes of the Machine and of the MachinePool that repeat the error of a file, with the words in its place: no text of the frame holds a mark of the set (case 4; P10 to P12; Safety, 4)",
    async () => {
      const { session, frame } = opened();
      const root = BOOTSTRAP_OBJECTS.find((object) => object.kind === "Cluster");
      const { namespace = "", name = "" } = root?.metadata ?? {};
      const nodes = expectedBootstrapNodes(BOOTSTRAP_OBJECTS);
      const mirrors = expectedMirrors(BOOTSTRAP_OBJECTS);
      const drawer = treeDetailsOf(frame);

      expect(
        cluster
          .kubectl([
            "get",
            "clusters.cluster.x-k8s.io",
            name,
            "--namespace",
            namespace,
            "--ignore-not-found",
            "--output",
            "name",
          ])
          .trim(),
        `the Cluster of ${BOOTSTRAP_STATE} is not on the cluster: apply the fixtures of every state first`,
      ).not.toBe("");

      // The details of a node over the tree, by its address, once the drawer has its title and its events.
      const openNode = async (kind: string, object: string, node: string) => {
        const what = `the node of ${kind} ${object}`;

        await openTree(frame, namespace, name, { details: node });
        await until(`the details of ${what}`, async () => (await titleOf(drawer)) === `${kind}: ${object}`);
        await settledNode(drawer, what);
        return what;
      };
      // The marks in all the text of the frame, the rows of the tree behind the drawer with it ("Safety", 4).
      const marks = async (what: string) =>
        neverShownProblems(`the frame with ${what}`, (await frame.locator("body").textContent()) ?? "");

      // The tree of a Cluster reads the KubeadmConfigs and their templates, of its own namespace whatever the filter
      // holds (SPEC-0004, P31), so no window of the page is open.
      leavesSets();
      try {
        for (const [index, expected] of nodes.entries()) {
          const what = await openNode(expected.kind, expected.name, bootstrapNodeOf(expected));

          if (process.env.TEST_PLANT_BOOTSTRAP_MARK && index === 0) {
            await drawer.evaluate((element, mark) => {
              element.append(mark);
            }, `${MARK}planted`);
          }
          expect(
            bootstrapNodeProblems(
              await readBootstrapNode(drawer, what),
              process.env.TEST_PLANT_BOOTSTRAP_NODE && index === 0 ? withOneMoreFile(expected) : expected,
            ),
          ).toEqual([]);
          expect(await marks(what)).toEqual([]);

          // The tooltip of the name of a Secret, and, on the template, that of the content.
          if (expected.secret !== null) {
            const secret = drawer.getByTestId("capi-node-bootstrap-secret").getByText(expected.secret, { exact: true });

            expect(await tooltipLines(frame, session.window, secret.first())).toEqual([
              "The extension never reads it.",
            ]);
          }
          if (expected.kind === "KubeadmConfigTemplate") {
            const content = drawer.getByTestId("capi-node-kubeadm-content").getByText("not shown", { exact: true });

            expect(await tooltipLines(frame, session.window, content.first())).toEqual([
              "This extension never shows the content of a kubeadm configuration: it can hold files, passwords and tokens. The object is in the Custom Resources of Freelens, for who may read it.",
            ]);
            await drawer.getByTestId("capi-node-section-kubeadm-configuration").scrollIntoViewIfNeeded(viewTimeout);
            await shot("cluster-resource-sets-kubeadmconfigtemplate.png");
          } else if (expected.cut !== undefined && expected.configuration.includes("Format: ignition")) {
            await drawer.getByTestId("capi-node-section-bootstrap-data").scrollIntoViewIfNeeded(viewTimeout);
            await shot("cluster-resource-sets-kubeadmconfig-failed.png");
          }
        }
        for (const mirror of mirrors) {
          const what = await openNode(mirror.kind, mirror.name, mirror.node);

          await expect
            .poll(async () => ((await drawer.textContent()) ?? "").replace(/\s+/g, " "), {
              ...viewTimeout,
              message: what,
            })
            .toContain(mirror.cut);
          expect(await marks(what)).toEqual([]);
        }
        console.log(
          `step 8 read ${nodes.length} nodes of the bootstrap kinds and ${mirrors.length} that repeat an error`,
        );
      } finally {
        // The page of the tree with no Cluster, so that no read of the tree runs into the window of the last step.
        await navigateCluster(frame, TREE_PAGE);
        await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);
      }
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

  // The planted runs of step 9, each what its variable asks for, while the frame shows the page.
  async function plants() {
    const reads = [
      ["TEST_PLANT_SECRET_READ", "/api/v1", "secrets"],
      ["TEST_PLANT_CONFIG_MAP_READ", "/api/v1", "configmaps"],
      ["TEST_PLANT_V1BETA1_READ", "/apis/addons.cluster.x-k8s.io/v1beta1", "clusterresourcesets"],
      ["TEST_PLANT_CONFIG_READ", "/apis/bootstrap.cluster.x-k8s.io/v1beta2", "kubeadmconfigs"],
    ] as const;

    if (process.env.TEST_PLANT_WRITE) {
      // The namespace goes with its objects at the end of the session, and the label with it.
      await opened().frame.evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) =>
              item.kind === "ClusterResourceSet" && item.apiVersionWithGroup === "addons.cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the ClusterResourceSets at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace: ADD_ON_NAMESPACE, name: "complete" },
      );
    }
    for (const [plant, version, plural] of reads) {
      if (process.env[plant]) await plantedRead(plant, `${version}/namespaces/${ADD_ON_NAMESPACE}/${plural}`);
    }
  }

  it("step 9: sends no request but a GET from the frame, to any group, none that reads a Secret or a ConfigMap, none at v1beta1, and, while it shows the page or a set in the details of the host, none for a KubeadmConfig or for a template of the kubeadm providers (Safety)", async () => {
    showsSets();
    await openClusterResourceSetsPage(opened().frame);
    await plants();
    leavesSets();

    const requests = requestsBetween(recorder?.requests() ?? [], from);
    const shown = requestsWithin(requests, setWindows);
    // What the page reads beside its rows, so that a check of requests that recorded none of the page says so.
    const read = ["clusterresourcesets", "clusterresourcesetbindings", "clusters"].filter((plural) =>
      shown.some(({ url }) => new URL(url).pathname.endsWith(`/namespaces/${ADD_ON_NAMESPACE}/${plural}`)),
    );

    console.log(
      `the check of Safety read ${requests.length} requests, ${shown.length} of them in ${setWindows.length} windows of the page and of the panel`,
    );
    expect(read, "the kinds of the page that the requests name").toEqual([
      "clusterresourcesets",
      "clusterresourcesetbindings",
      "clusters",
    ]);
    expect(setsRequestProblems(requests, shown)).toEqual([]);
    expect(await opened().session.newErrors()).toEqual([]);
  });
});
