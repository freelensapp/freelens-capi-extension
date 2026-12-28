/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the large management cluster (SPEC-0006, P17, "Tests", "A large management cluster"), on the cluster
// of the definitions, with the namespace of the set alone selected, so that it reads no fixture and the window of their
// marks does not bind it. It makes the set of `large-management-cluster.ts` through the scripts of the test environment,
// 200 Clusters and 2,200 Machines in a namespace of its own, and records how long the apply takes; then:
//
// 1. the numbers: 200 Clusters, 200 control planes, 200 MachineDeployments, no MachinePool with the empty words of the
//    host, 2,200 Machines and one ClusterClass, each in the group that the expectations of `healthy` give its original;
//    "Why" says that nothing needs a look, and "What is changing" that nothing is changing; the list with "Every
//    Cluster" counts 200, and the rows of its table in the page are far fewer (P12);
// 2. the time: from the navigation to the numbers drawn, the time, the CPU of the renderer and its long tasks, through
//    CDP, and the same for the page of the Clusters on the same namespace; and the time of the first pass of the
//    evaluation of the Machines and of its slices, read as the long tasks of the frame meanwhile, which it records for
//    the notes of the spec (P12; the facts that no probe reached, 3);
// 3. live: a status written on one worker Machine through the status subresource moves one Machine from Healthy to
//    Unhealthy, lists its Cluster among those that need a look, and adds a group of one object to "Why", with no
//    reload, within a time that the step records; the session undoes it, also when a check failed;
// 4. the check of "Safety": every request that the frame sends meanwhile to the groups that the overview reads is a
//    GET, a list or a watch;
// 5. the page of the Machines, before step 4, so that the check of "Safety" reads its requests too (SPEC-0008, "Notes and
//    deviations"): from the navigation until the header of its list counts the 2,200 Machines and the rows drawn show no
//    spinner, the same three numbers as step 2; every row that the header counts, read by scrolling the list, against the
//    Machines of the set; and the three numbers again for the filter by one Cluster (SPEC-0008, P2), applied by its
//    address to the page as it stands.
//
// Its end, also when a step failed, deletes the namespace of the set through the scripts, records how long that takes,
// and checks that it is gone. It runs in a step of its own of the full scope of the integration workflow, after the
// step of the tests, through `vitest.integration-large.config.ts`, as the sessions of the real tier have theirs.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  installExtension,
  navigateCluster,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { extensionPageAddress } from "./extension-pages";
import {
  CLUSTER_WORKERS,
  countedItems,
  LARGE_CLUSTERS,
  largeManagementCluster,
  machineNamesOf,
  nameDifferences,
  OVERVIEW_LARGE_NAMESPACE,
} from "./large-management-cluster";
import { rowsOfList } from "./list-page";
import { MACHINE_LIST, machineRows, machinesAddress } from "./machines-page";
import { EXPECTED_PANELS, parsedGroup } from "./overview-expectations";
import { until } from "./tree-page";

import type { CDPSession, Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { AppSession, SentRequest } from "./extension-helpers";

const viewTimeout = { timeout: 120 * 1000 };
const stepTimeout = 600 * 1000;
// The limit of the hooks, which apply the set and remove it: the sum of the limits of the commands of the removal, the
// finalizers of its 3,200 objects that hold one in one run of kubectl, 15 minutes, and the deletion of the namespace, 6,
// with the apply, which the first run measured at 50.2 s for the 3,607 objects, and the end of the app, about a minute
// more each: 25 minutes, until a run measures the removal in one run (SPEC-0006, "Notes and deviations", the fix round
// of the fourth pull request). Vitest fails a hook that returns past its limit.
const hookTimeout = 1500 * 1000;
const VIEWPORT = { width: 1280, height: 900 };
const OVERVIEW = extensionPageAddress("overview");
const repository = path.resolve(import.meta.dirname, "..", "..");

// The status that step 3 writes on one worker Machine.
const NOT_READY = {
  type: "Ready",
  status: "False",
  reason: "NotReady",
  message: "Ready set to False by the session of the large management cluster",
} as const;

// The panels of P4, by the kind in their test ids, with their nouns and the number of objects of the set of each.
const PANELS: readonly (readonly [kind: string, noun: string, total: number])[] = [
  ["Cluster", "Clusters", LARGE_CLUSTERS],
  ["ControlPlane", "Control planes", LARGE_CLUSTERS],
  ["MachineDeployment", "MachineDeployments", LARGE_CLUSTERS],
  ["MachinePool", "MachinePools", 0],
  ["Machine", "Machines", LARGE_CLUSTERS * (CLUSTER_WORKERS + 1)],
  ["ClusterClass", "ClusterClasses", 1],
];

// The rows that the virtual list of the host draws at most in the height of the list of the overview, twenty in view
// and those that it draws beyond them: far fewer than 200 (P6, P12).
const DRAWN_AT_MOST = 60;

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the large management cluster: ${reason}`);
    console.warn(`Skipping the session of the large management cluster: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the overview of a large management cluster (SPEC-0006, P17)", () => {
  const cluster = definitions as DefinitionsSession;
  const large = largeManagementCluster(readFixtureSet(path.join(repository, FIXTURES_FOLDER, "healthy")));
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: { requests(): SentRequest[]; stop(): void } | undefined;
  let from = Number.POSITIVE_INFINITY;
  const pending = new Map<string, () => void>();

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  function overviewOf(): Locator {
    return opened().frame.getByTestId("capi-overview-page");
  }

  // The groups of a panel of the numbers as charts, each `<words>: <count>`, and the title of its ring.
  async function panelOf(kind: string): Promise<{ title: string; groups: string[]; state: string }> {
    const panel = overviewOf().getByTestId(`capi-overview-panel-${kind}`);

    return {
      title: (
        (await panel
          .getByTestId(`capi-overview-panel-${kind}-title`)
          .textContent()
          .catch(() => "")) ?? ""
      ).trim(),
      groups: (await panel.locator(".LegendBadge").allTextContents()).map((text) => text.trim()),
      state: ((await panel.textContent()) ?? "").trim(),
    };
  }

  // The time, the CPU of the renderer and the long tasks of the frame, from a navigation to a page until a condition
  // holds, through CDP (SPEC-0005, H24): on a new mount of the page, or, with `mounted`, on the page that the frame shows.
  async function measure(
    cdp: CDPSession,
    address: string,
    drawn: () => Promise<boolean>,
    { mounted = false }: { readonly mounted?: boolean } = {},
  ): Promise<{ ms: number; cpuMs: number; longTasks: number; longest: number; longTotal: number }> {
    const { frame } = opened();

    await frame.evaluate(() => {
      const holder = globalThis as unknown as { capiLongTasks?: { entries: number[]; observer: PerformanceObserver } };

      holder.capiLongTasks?.observer.disconnect();

      const entries: number[] = [];
      const observer = new PerformanceObserver((list) => {
        for (const entry of list.getEntries()) entries.push(entry.duration);
      });

      observer.observe({ type: "longtask" });
      holder.capiLongTasks = { entries, observer };
    });

    const cpu = async () => {
      const { metrics } = (await cdp.send("Performance.getMetrics")) as { metrics: { name: string; value: number }[] };

      return (metrics.find((metric) => metric.name === "TaskDuration")?.value ?? 0) * 1000;
    };
    // From the page of the tree with no Cluster, which holds no read, so that the page measured builds its reads.
    if (!mounted) {
      await navigateCluster(frame, extensionPageAddress("cluster-tree"));
      await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);
    }

    const cpuBefore = await cpu();
    const start = Date.now();

    await navigateCluster(frame, address);
    await until(`the page drawn at ${address}`, drawn, viewTimeout.timeout);

    const ms = Date.now() - start;
    const cpuMs = (await cpu()) - cpuBefore;
    const tasks = await frame.evaluate(() => {
      const holder = globalThis as unknown as { capiLongTasks?: { entries: number[]; observer: PerformanceObserver } };

      holder.capiLongTasks?.observer.disconnect();
      return holder.capiLongTasks?.entries ?? [];
    });

    return {
      ms,
      cpuMs: Math.round(cpuMs),
      longTasks: tasks.length,
      longest: Math.round(Math.max(0, ...tasks)),
      longTotal: Math.round(tasks.reduce((sum, each) => sum + each, 0)),
    };
  }

  beforeAll(async () => {
    // What a run that was killed left goes first.
    removeObjects(cluster, OVERVIEW_LARGE_NAMESPACE);

    const applying = Date.now();

    // The undo registered before the apply, so that an apply that fails half way is undone too.
    pending.set(`the namespace ${OVERVIEW_LARGE_NAMESPACE}`, () => removeObjects(cluster, OVERVIEW_LARGE_NAMESPACE));
    applyObjects(cluster, OVERVIEW_LARGE_NAMESPACE, large.objects);
    console.log(
      `the large management cluster: applied ${large.objects.length} objects in ${((Date.now() - applying) / 1000).toFixed(1)} s`,
    );
    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    await installExtension(session);
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    await openExtensionPage(frame, "clusters");
    await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
    from = Date.now();
    await selectNamespaces(frame, [OVERVIEW_LARGE_NAMESPACE]);
  }, hookTimeout);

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
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    for (const [what, undo] of [...pending].reverse()) {
      await attempt(() => {
        const deleting = Date.now();

        console.log(`the end of the session undoes ${what}`);
        undo();
        console.log(`undone in ${((Date.now() - deleting) / 1000).toFixed(1)} s`);
      }, undefined);
    }

    const left = await attempt(
      () =>
        cluster
          .kubectl(["get", "namespace", OVERVIEW_LARGE_NAMESPACE, "--ignore-not-found", "--output", "name"])
          .split("\n")
          .filter((line) => line.length > 0),
      [] as string[],
    );

    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...(left.length === 0 ? [] : [`The session left: ${left.join(", ")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, hookTimeout);

  it(
    "step 2: records the time, the CPU and the long tasks of the overview and of the page of the Clusters on the same objects, and of the first pass of the evaluation (P12)",
    async () => {
      const { session, frame } = opened();
      // The renderer of the root window, whose process the frames of the clusters of Freelens share, the frames being
      // of one site: its metrics are those of the renderer that draws the frame.
      const cdp = await session.window.context().newCDPSession(session.window);

      await cdp.send("Performance.enable");
      try {
        // The page of the Clusters on the same namespace, first drawn with a row, then the overview, its numbers drawn
        // once the counts of the filter wait no more, the end of the first pass (P12).
        const clustersPage = await measure(
          cdp,
          extensionPageAddress("clusters"),
          async () =>
            (await frame.locator('[data-testid="capi-clusters-page"] [data-testid="capi-cluster-name"]').count()) > 0,
        );
        const overview = await measure(
          cdp,
          OVERVIEW,
          async () =>
            (await overviewOf().getByTestId("capi-overview-panel-Machine-title").count()) > 0 &&
            (await overviewOf().getByTestId("capi-overview-filter-spinner").count()) === 0 &&
            (await overviewOf().getByTestId("capi-overview-why-spinner").count()) === 0,
        );

        console.log(`the page of the Clusters, ${LARGE_CLUSTERS} Clusters: ${JSON.stringify(clustersPage)}`);
        console.log(
          `the overview, ${LARGE_CLUSTERS} Clusters and ${LARGE_CLUSTERS * (CLUSTER_WORKERS + 1)} Machines, to the end of the first pass, its long tasks the slices among them, measured after the page of the Clusters, on the stores that it loaded: ${JSON.stringify(overview)}`,
        );
        // The limits that the first runs on a runner give, as SPEC-0006, "Notes and deviations" records them; until
        // then, the time of a view (P12).
        expect(overview.ms).toBeLessThan(viewTimeout.timeout);
        expect(clustersPage.ms).toBeLessThan(viewTimeout.timeout);
      } finally {
        await cdp.detach();
      }
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 1: counts 200 Clusters, 200 control planes, 200 MachineDeployments, no MachinePool, 2,200 Machines and one ClusterClass, each in the group of the original of healthy, with nothing that needs a look or is changing, and the list of 200 drawing far fewer rows (P12)",
    async () => {
      const { session, frame } = opened();

      await navigateCluster(frame, OVERVIEW);

      const healthy = EXPECTED_PANELS.healthy ?? {};

      for (const [kind, noun, total] of PANELS) {
        // The group of the original of healthy, with every copy in it.
        const [group] = (healthy[kind] ?? []).map(parsedGroup);

        await expect
          .poll(async () => (await panelOf(kind)).title, { ...viewTimeout, message: kind })
          .toBe(`${noun} (${total})`);
        if (total === 0) {
          expect((await panelOf(kind)).groups, kind).toEqual([]);
          expect((await panelOf(kind)).state, kind).toContain("None in this namespace");
        } else {
          expect((await panelOf(kind)).groups, kind).toEqual([`${group?.words}: ${total}`]);
        }
      }
      await overviewOf().getByTestId("capi-overview-why-none").waitFor(viewTimeout);
      await overviewOf().getByTestId("capi-overview-changes-none").waitFor(viewTimeout);

      // The list with "Every Cluster" counts 200, and draws far fewer rows (P12).
      await overviewOf().locator('[data-testid="capi-overview-filter"][data-capi-filter="all"]').click();
      await expect
        .poll(
          async () =>
            (
              (await overviewOf()
                .locator('[data-testid="capi-overview-filter"][data-capi-filter="all"]')
                .textContent()) ?? ""
            ).trim(),
          viewTimeout,
        )
        .toMatch(new RegExp(` ${LARGE_CLUSTERS}$`));
      await until("the rows of Every Cluster", async () => (await rows()).length > 0);

      const drawn = (await rows()).length;

      console.log(`the list of ${LARGE_CLUSTERS} Clusters draws ${drawn} rows`);
      expect(drawn).toBeLessThan(DRAWN_AT_MOST);
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  function rows(): Promise<string[]> {
    return overviewOf()
      .locator(".KubeObjectListLayout .TableRow [data-capi-cluster]")
      .evaluateAll((names) => names.map((name) => (name as HTMLElement).dataset.capiCluster ?? ""));
  }

  it(
    "step 3: moves one Machine from Healthy to Unhealthy, lists its Cluster among those that need a look and adds a group of one object to Why, with no reload, and records the time (P12, P13)",
    async () => {
      const { session, frame } = opened();
      const machines = "machines.v1beta2.cluster.x-k8s.io";
      const [first] = large.clusters;
      const worker = large.objects.find(
        (object) =>
          object.kind === "Machine" &&
          object.metadata.name.startsWith(`${first}-`) &&
          object.metadata.ownerReferences?.some((owner) => owner.kind === "MachineSet"),
      )?.metadata.name;

      expect(worker).toBeDefined();
      await navigateCluster(frame, OVERVIEW);
      await expect
        .poll(async () => (await panelOf("Machine")).groups, viewTimeout)
        .toEqual([`Healthy: ${LARGE_CLUSTERS * (CLUSTER_WORKERS + 1)}`]);
      await frame.evaluate(() => {
        (globalThis as unknown as { capiLargeMark?: number }).capiLargeMark = 1;
      });

      const object = JSON.parse(
        cluster.kubectl(["get", machines, worker ?? "", "--namespace", OVERVIEW_LARGE_NAMESPACE, "--output", "json"]),
      ) as { status: { conditions: Record<string, unknown>[] } };
      const at = object.status.conditions.findIndex((condition) => condition.type === NOT_READY.type);
      const original = object.status.conditions[at];
      const setCondition = (condition: Record<string, unknown>) =>
        cluster.kubectl([
          ...["patch", machines, worker ?? "", "--namespace", OVERVIEW_LARGE_NAMESPACE, "--subresource", "status"],
          ...["--type", "json", "--patch"],
          JSON.stringify([
            { op: "test", path: `/status/conditions/${at}/type`, value: NOT_READY.type },
            { op: "replace", path: `/status/conditions/${at}`, value: condition },
          ]),
          ...["--output", "jsonpath={.metadata.resourceVersion}"],
        ]);

      // Each write recorded with the version that its answer gives, which must not be the one before it, as step 8 of
      // the session of the overview records its own (P17).
      const versionOf = () =>
        cluster
          .kubectl([
            ...["get", machines, worker ?? "", "--namespace", OVERVIEW_LARGE_NAMESPACE],
            ...["--output", "jsonpath={.metadata.resourceVersion}"],
          ])
          .trim();
      const recorded = (previous: string, version: string, what: string) => {
        if (version === "" || version === previous) {
          throw new Error(
            `${what} gave the version ${version || "(none)"}, which it had before the write: the session cannot record its own write`,
          );
        }
        return version;
      };

      expect(at).toBeGreaterThanOrEqual(0);
      pending.set(`the condition Ready of ${worker}`, () => {
        setCondition(original);
      });
      try {
        const wrote = Date.now();

        console.log(
          `wrote the status of ${worker}, version ${recorded(versionOf(), setCondition({ ...original, ...NOT_READY }).trim(), "The status of the session")}`,
        );
        // One Machine moves from Healthy to a group of an Unhealthy health, in progress, past its threshold or not (P4).
        await expect
          .poll(async () => (await panelOf("Machine")).groups, viewTimeout)
          .toEqual([
            `Healthy: ${LARGE_CLUSTERS * (CLUSTER_WORKERS + 1) - 1}`,
            expect.stringMatching(/^Unhealthy(?:, in progress|, past its threshold)?: 1$/),
          ]);
        console.log(`the numbers took the status in ${Date.now() - wrote} ms`);
        await expect.poll(rows, viewTimeout).toEqual([`${OVERVIEW_LARGE_NAMESPACE}/${first}`]);

        const groups = await overviewOf()
          .getByTestId("capi-overview-why-row")
          .evaluateAll((elements) =>
            elements.map((row) =>
              [...row.querySelectorAll(":scope > .TableCell")]
                .map((cell) => (cell.textContent ?? "").trim())
                .join(" | "),
            ),
          );

        expect(groups).toEqual([
          expect.stringMatching(
            new RegExp(
              `^Machine \\| Unhealthy(?:, in progress|, past its threshold)? \\| Ready False ${NOT_READY.reason} \\| 1 \\| 1$`,
            ),
          ),
        ]);
        console.log(`the list and Why took the status in ${Date.now() - wrote} ms`);
        expect(
          await frame.evaluate(() => (globalThis as unknown as { capiLargeMark?: number }).capiLargeMark === 1),
        ).toBe(true);
      } finally {
        console.log(
          `undid the status of ${worker}, version ${recorded(versionOf(), setCondition(original).trim(), "The undo of the status of the session")}`,
        );
        pending.delete(`the condition Ready of ${worker}`);
      }
      await expect
        .poll(async () => (await panelOf("Machine")).groups, viewTimeout)
        .toEqual([`Healthy: ${LARGE_CLUSTERS * (CLUSTER_WORKERS + 1)}`]);
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 5: records the time, the CPU and the long tasks of the page of the Machines on the same objects and of its filter by one Cluster, and lists the 2,200 Machines that its header counts (SPEC-0008, P2)",
    async () => {
      const { session, frame } = opened();
      const page = frame.getByTestId(`${MACHINE_LIST.pageTestId}-page`);
      const every = machineNamesOf(large);
      const name = large.clusters[LARGE_CLUSTERS / 2];
      const own = machineNamesOf(large, name);
      // The list holds a number of Machines once its header counts them and no row that it draws shows a spinner.
      const holds = async (count: number) =>
        countedItems(await page.locator(".ItemListLayout .header .info-panel").innerText({ timeout: 1000 })) ===
          count &&
        (await rowsOfList(page, MACHINE_LIST).count()) > 0 &&
        (await rowsOfList(page, MACHINE_LIST).locator(".Spinner").count()) === 0;
      const cdp = await session.window.context().newCDPSession(session.window);

      expect(every).toHaveLength(LARGE_CLUSTERS * (CLUSTER_WORKERS + 1));
      expect(own).toHaveLength(CLUSTER_WORKERS + 1);
      await cdp.send("Performance.enable");
      try {
        const list = await measure(cdp, machinesAddress(), () => holds(every.length));

        console.log(
          `the page of the Machines, ${every.length} Machines, measured after the overview, on the stores that it loaded: ${JSON.stringify(list)}`,
        );

        const reading = Date.now();
        const shown = (await machineRows(page)).map((row) => row.name);

        console.log(`read ${shown.length} rows of the page of the Machines in ${Date.now() - reading} ms`);
        expect(nameDifferences(shown, every)).toEqual({ missing: [], unexpected: [] });

        const filtered = await measure(
          cdp,
          machinesAddress({ cluster: `${OVERVIEW_LARGE_NAMESPACE}/${name}` }),
          () => holds(own.length),
          { mounted: true },
        );

        console.log(
          `the page of the Machines with the filter by the Cluster ${name}, ${own.length} Machines: ${JSON.stringify(filtered)}`,
        );
        expect(nameDifferences(await namesShown(page), own)).toEqual({ missing: [], unexpected: [] });
        // The time of a view, as in step 2: the first run in CI gives the numbers for a limit of its own.
        expect(list.ms).toBeLessThan(viewTimeout.timeout);
        expect(filtered.ms).toBeLessThan(viewTimeout.timeout);
      } finally {
        await cdp.detach();
      }
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  // The names in the rows that the list of the Machines draws: every row, when they fit in the window.
  async function namesShown(page: Locator): Promise<string[]> {
    return (await page.getByTestId(`${MACHINE_LIST.cellTestId}-name`).allTextContents()).map((text) => text.trim());
  }

  it("step 4: sends no request but a GET, a list or a watch, to the groups that the overview reads (Safety)", () => {
    const groups = /\/api-kube\/apis\/(?:[^/]*cluster\.x-k8s\.io|apiextensions\.k8s\.io|apps)\//;
    const writes = (recorder?.requests() ?? []).filter(
      (request) => request.at >= from && groups.test(request.url) && request.method !== "GET",
    );

    expect(writes.map((write) => `${write.method} ${write.url}`)).toEqual([]);
  });
});
