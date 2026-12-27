/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the ClusterResourceSets (SPEC-0014, "In Freelens", case 1 for the list), on the cluster of the
// definitions, in the full scope alone. It reads no state of the fixtures: it makes through the scripts, in a namespace of
// its own, the objects of `add-on-objects.ts`, three Clusters, a ClusterResourceSet in each of its states and the
// bindings, and the filter of the host holds that namespace alone. It checks:
//
// 1. the entry of the sidebar, which opens the page, and every row of the list in the default order, cell by cell, against
//    what `cluster-resource-sets-checks.ts` works out from the objects with nothing of the views; the tooltip of the
//    Clusters column of a set not complete, of one that no longer reaches a Cluster and of one that reaches none, and why
//    a set has no Status (P1, P2, P5, P6);
// 2. the sort by Clusters, the least complete first, and the search by "Degraded" and by the name of a Cluster (P2);
// 3. the chip of a Cluster, from the address of the page: the sets that select the Cluster and those that its binding
//    names (P3, P5);
// 4. the drawer of a set, opened by its name: its metadata, Status, Conditions and events, each once, with the health and
//    what it rests on ("Pull requests", 2; SPEC-0017, P7);
// 5. last, "Safety": no request of the frame that is not a GET, none that reads a Secret or a ConfigMap, which the sets
//    name, none at `v1beta1`, and none for a KubeadmConfig or for a template of the kubeadm providers. No text of the
//    page or of the drawer that steps 1 and 4 read holds the message of a deprecated condition or the hash of a binding.
//
// The third pull request of the spec adds the details section by section, the section Add-ons of a Cluster and case 2.
//
// Its planted runs: TEST_PLANT_SETS_ROW expects another strategy in a row, which step 1 sees; and, each a branch of step
// 5, which fails on its own assertion, TEST_PLANT_WRITE patches a label of a set from the frame; TEST_PLANT_SECRET_READ
// lists the Secrets of the namespace of the session; TEST_PLANT_CONFIG_MAP_READ its ConfigMaps;
// TEST_PLANT_V1BETA1_READ its ClusterResourceSets at `v1beta1`; and TEST_PLANT_CONFIG_READ its KubeadmConfigs. That
// namespace holds no KubeadmConfig, and no Secret of the project.
//
// With TEST_SCREENSHOTS_DIR it takes three screenshots, the list, the chip and the drawer, in the theme of the profile,
// which TEST_THEME and TEST_THEME_VARIANT check: a run for each theme gives both.
//
// The end of the session, also when a step failed, takes the finalizers off its objects, one of which is deleting, deletes
// the namespace, and checks that it is gone.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, ADD_ON_SETS, addOnObjects } from "./add-on-objects";
import {
  clustersSortProblems,
  expectedClusterResourceSets,
  keptSetsProblems,
  neverShownProblems,
  setDetailsProblems,
  setListProblems,
  setsRequestProblems,
} from "./cluster-resource-sets-checks";
import {
  CLUSTER_RESOURCE_SET_COLUMNS,
  CLUSTER_RESOURCE_SETS_CHIP,
  CLUSTER_RESOURCE_SETS_PAGE,
  clusterResourceSetAddresses,
  clusterResourceSetCell,
  clusterResourceSetDrawer,
  clusterResourceSetRows,
  openClusterResourceSetsPage,
  readClusterResourceSetDetails,
} from "./cluster-resource-sets-page";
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
import { CLUSTER_SIDEBAR, entryBeforeOpening, ROOT_ENTRY } from "./extension-pages";
import { searchList } from "./list-page";
import { LIST_HEAD } from "./list-search";
import { expandRootEntry } from "./pre-review-walk";
import { requestsBetween } from "./request-checks";
import { checkTheme, makeScreenshotsFolder, screenshotsFolder, settle, shoot } from "./theme-shots";
import { titleOf, tooltipLines, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { ExpectedClusterResourceSet } from "./cluster-resource-sets-checks";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

// The size of the window of the session, as the sessions of the tree and of the Machines have it.
const VIEWPORT = { width: 1280, height: 900 };

const OBJECTS = addOnObjects();
const EXPECTED = expectedClusterResourceSets(OBJECTS);

type SetName = (typeof ADD_ON_SETS)[number];

// The set of a state, as the page must show it.
function expectedSet(name: SetName): ExpectedClusterResourceSet {
  const found = EXPECTED.find((set) => set.name === name);

  if (found === undefined) throw new Error(`The objects of the session hold no ClusterResourceSet ${name}`);
  return found;
}

const addressOf = (name: string) => `${ADD_ON_NAMESPACE}/${name}`;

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

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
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
      const root = entryBeforeOpening(extensionPageAddress(CLUSTER_RESOURCE_SETS_PAGE)) ?? "";
      const entry = `${root.slice(0, -ROOT_ENTRY.length)}${CLUSTER_RESOURCE_SETS_PAGE}`;
      const link = frame.getByTestId(CLUSTER_SIDEBAR).getByTestId(`link-for-${entry}`);
      const page = frame.getByTestId("capi-cluster-resource-sets-page");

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
    "step 4: a name opens the details of its set, with the metadata, the Status, the Conditions and the events, each once ('Pull requests', 2; SPEC-0017, P7)",
    async () => {
      const { session, frame } = opened();
      const page = await openClusterResourceSetsPage(frame);
      const drawer = clusterResourceSetDrawer(frame);

      for (const name of ["missing", "apply-failed"] as const) {
        await clusterResourceSetCell(page, addressOf(name), "name").locator("button").click(viewTimeout);

        const read = await readClusterResourceSetDetails(frame, name);

        expect(setDetailsProblems(read, expectedSet(name))).toEqual([]);
        expect(neverShownProblems(`the details of ${name}`, (await drawer.textContent()) ?? "")).toEqual([]);
        if (name === "missing") await shot("cluster-resource-sets-details.png");
        await drawer.getByTestId("capi-cluster-resource-set-details-close").click();
        await until(`the details of ${name} to close`, async () => (await titleOf(drawer)) === null);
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

  // The planted runs of step 5, each what its variable asks for, while the frame shows the page.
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

  it("step 5: sends no request but a GET from the frame, to any group, none that reads a Secret or a ConfigMap, none at v1beta1, and none for a KubeadmConfig or for a template of the kubeadm providers (Safety)", async () => {
    await plants();

    const requests = requestsBetween(recorder?.requests() ?? [], from);
    // What the page reads beside its rows, so that a check of requests that recorded none of the page says so.
    const read = ["clusterresourcesets", "clusterresourcesetbindings", "clusters"].filter((plural) =>
      requests.some(({ url }) => new URL(url).pathname.endsWith(`/namespaces/${ADD_ON_NAMESPACE}/${plural}`)),
    );

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(read, "the kinds of the page that the requests name").toEqual([
      "clusterresourcesets",
      "clusterresourcesetbindings",
      "clusters",
    ]);
    expect(setsRequestProblems(requests)).toEqual([]);
    expect(await opened().session.newErrors()).toEqual([]);
  });
});
