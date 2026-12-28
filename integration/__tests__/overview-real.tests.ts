/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the overview on the real project (SPEC-0006, "With the real project", `overview-real.tests.ts`), a
// session of the real tier, which the job of the real project of test-environment.yaml runs in Freelens dev on each
// release of the integration tests. It opens the cluster of the real project, through the copy of the kubeconfig of
// the scripts that the profile of Freelens dev syncs, with the namespace of the two workload clusters alone selected,
// and compares the overview with the tools of the project, run by the scripts with the pinned clusterctl, its
// configuration with the local repository of the scripts and no check for a newer clusterctl (kit, `docs/testing.md`,
// "Domain correctness"):
//
// 1. the providers: every row that `clusterctl upgrade plan` prints, NAME, NAMESPACE, TYPE and CURRENT VERSION, is a
//    row of the part of the providers with the same label, namespace, type and version, and the part has no other row;
//    the kinds of each are the definitions that the scripts list with its label; its column Controller says Available,
//    since its controller runs; and each provider serves both workload clusters, but the IPAM provider and the runtime
//    extension, which no field of a Cluster names: their Clusters are N/A, and so are the kinds of the runtime
//    extension, which has no definition (SPEC-0015, P16). The read of the providers is over the whole cluster, so the
//    rows match with no namespace of a provider selected (P3);
// 2. the Machines of both Clusters, in the numbers, are those that `clusterctl describe cluster` prints of them, every
//    Machine on a row of its own (`TREE_FLAGS`), and the Healthy ones those whose row shows `True`;
// 3. `freelens-capi-mp`, Degraded, is among the Clusters that need a look, and `freelens-capi-md` is not;
// 4. the controllers, on every view: no row of the list of the overview or of the page of the Clusters, no details of
//    the two Clusters and no node of the tree of `freelens-capi-md`, every node expanded, carry the mark Controller not
//    available, and the notes of those details hold no controller that is not known, since every provider of the
//    project runs there (P20).
//
// Each side is read again until they agree, five minutes at most, as the controllers still write the objects. The
// session writes nothing, and fails on any error that either process logs.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  navigateCluster,
  openExtensionPage,
  openKindCluster,
  selectNamespaces,
} from "./extension-helpers";
import { extensionPageAddress } from "./extension-pages";
import { describedTree, TREE_FLAGS, upgradePlanRows } from "./real-project-checks";
import { expandAll, openTree, rowInView, settledRows, tooltipLines } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };

// The workload clusters of the real project, in the namespace where `pnpm e2e:cluster:up` makes them.
const NAMESPACE = "default";
const MD = "freelens-capi-md";
const MP = "freelens-capi-mp";
const OVERVIEW = extensionPageAddress("overview");
const PROVIDER_LABEL = "cluster.x-k8s.io/provider";

// The types of the providers that no field of a Cluster names, and the one that brings no definition (P10).
const NAMED_BY_NO_CLUSTER = ["IPAMProvider", "RuntimeExtensionProvider"];
const WITH_NO_DEFINITION = "RuntimeExtensionProvider";

async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the overview on the real project: it cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)("the overview of the real project, against clusterctl", () => {
  const real = project as RealProjectSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster of the real project is not open");
    return { session, frame };
  }

  async function openOverview(): Promise<Locator> {
    const { frame } = opened();

    await navigateCluster(frame, OVERVIEW);

    const overview = frame.getByTestId("capi-overview-page");

    await overview.getByTestId("capi-overview-providers").locator(".TableHead").waitFor(viewTimeout);
    return overview;
  }

  // The rows of the part of the providers, each with the words of its cells, by their columns.
  async function providerRows(overview: Locator): Promise<
    {
      label: string;
      type: string;
      version: string;
      namespace: string;
      kinds: string;
      contract: string;
      controller: string;
      clusters: string;
    }[]
  > {
    return overview.getByTestId("capi-overview-provider").evaluateAll((rows) =>
      rows.map((row) => {
        const cells = [...row.querySelectorAll(":scope > .TableCell")].map((cell) => (cell.textContent ?? "").trim());

        return {
          label: cells[0] ?? "",
          type: cells[1] ?? "",
          version: cells[2] ?? "",
          namespace: cells[3] ?? "",
          kinds: cells[4] ?? "",
          contract: cells[5] ?? "",
          controller: row.querySelector('[data-testid="capi-overview-controller"]')?.getAttribute("data-word") ?? "",
          clusters: cells[7] ?? "",
        };
      }),
    );
  }

  // The definitions that carry the label of a provider, by its label, as the scripts list them: how many, and the
  // contracts that their labels declare, `v1beta2` first, as the column Contract gives them (P10).
  function definitionsByLabel(): Map<string, { kinds: number; contracts: string }> {
    const listed = JSON.parse(
      real.kubectl([
        "get",
        "customresourcedefinitions.apiextensions.k8s.io",
        "--selector",
        PROVIDER_LABEL,
        "--output",
        "json",
      ]),
    ) as { items: { metadata: { labels?: Record<string, string> } }[] };
    const byLabel = new Map<string, { kinds: number; contracts: Set<string> }>();

    for (const item of listed.items) {
      const labels = item.metadata.labels ?? {};
      const label = labels[PROVIDER_LABEL] ?? "";
      const entry = byLabel.get(label) ?? { kinds: 0, contracts: new Set<string>() };

      entry.kinds += 1;
      for (const contract of ["v1beta2", "v1beta1"]) {
        if ((labels[`cluster.x-k8s.io/${contract}`] ?? "") !== "") entry.contracts.add(contract);
      }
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

  // The times at which the Deployments of a provider wrote their condition `Available`, as the scripts read them.
  function availableSince(label: string): number[] {
    const listed = JSON.parse(
      real.kubectl([
        "get",
        "deployments.apps",
        "--all-namespaces",
        "--selector",
        `${PROVIDER_LABEL}=${label}`,
        "--output",
        "json",
      ]),
    ) as { items: { status?: { conditions?: { type: string; lastTransitionTime?: string }[] } }[] };

    return listed.items.flatMap((item) =>
      (item.status?.conditions ?? [])
        .filter((condition) => condition.type === "Available" && condition.lastTransitionTime !== undefined)
        .map((condition) => Date.parse(condition.lastTransitionTime ?? "")),
    );
  }

  beforeAll(async () => {
    // clusterctl set up once, so that a setup that fails fails here, at once.
    await real.upgradePlan();
    session = await connectApp();
    await installExtension(session);
    frame = await openKindCluster(session);
    await openExtensionPage(frame, "clusters");
    await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
    await selectNamespaces(frame, [NAMESPACE]);
  }, 240 * 1000);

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

    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => real.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, 240 * 1000);

  it(
    "step 1: shows every provider that clusterctl upgrade plan prints, with its label, namespace, type and version, and no other, its kinds from its definitions, its controller available, serving both Clusters, but the IPAM provider and the runtime extension, which no Cluster names",
    async () => {
      const overview = await openOverview();
      const compared = async () => {
        const planned = upgradePlanRows(await real.upgradePlan())
          .map((row) => `${row.name} | ${row.namespace} | ${row.type} | ${row.version}`)
          .sort();
        const shown = (await providerRows(overview))
          .map((row) => `${row.label} | ${row.namespace} | ${row.type} | ${row.version}`)
          .sort();

        return { planned, shown };
      };

      await expect
        .poll(async () => {
          const { planned, shown } = await compared();

          return planned.length > 0 && JSON.stringify(planned) === JSON.stringify(shown) ? "agree" : { planned, shown };
        }, settleTimeout)
        .toBe("agree");

      // Each row against its definitions, its Deployments and the two Clusters, each side read again until they
      // agree, five minutes at most, as the controllers still write their objects: what differs, by row.
      const differences = async () => {
        const definitions = definitionsByLabel();
        const found: string[] = [];

        for (const row of await providerRows(overview)) {
          if (row.controller !== "Available") found.push(`${row.label}: the controller ${row.controller}`);

          const defined = definitions.get(row.label)?.kinds ?? 0;
          const kinds = row.type === WITH_NO_DEFINITION && defined === 0 ? "N/A" : String(defined);
          const clusters = NAMED_BY_NO_CLUSTER.includes(row.type) ? "N/A" : "2";

          if (row.kinds !== kinds) found.push(`${row.label}: ${row.kinds} kinds, the definitions ${kinds}`);
          if (row.contract !== (definitions.get(row.label)?.contracts ?? "N/A")) {
            found.push(
              `${row.label}: the contract ${row.contract}, the definitions ${definitions.get(row.label)?.contracts}`,
            );
          }
          if (row.clusters !== clusters) {
            found.push(`${row.label}: serving ${row.clusters} Clusters, not ${clusters}`);
          }

          const cell = overview
            .getByTestId("capi-overview-provider")
            .filter({
              has: opened().frame.getByTestId("capi-overview-provider-label").getByText(row.label, { exact: true }),
            })
            .getByTestId("capi-overview-controller");
          const lines = await tooltipLines(opened().frame, opened().session.window, cell);
          // The time of the transition, in the date component of the host, an instant of ISO 8601 with its offset, is
          // that of the condition Available of a Deployment of the provider, as the scripts read it.
          const since = /^Available, since (\S+)$/.exec(lines[0] ?? "")?.[1];

          if (since === undefined || !availableSince(row.label).includes(Date.parse(since))) {
            found.push(`${row.label}: ${lines.join(" ")}`);
          }
        }
        return found;
      };

      await expect.poll(differences, settleTimeout).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    6 * 60 * 1000,
  );

  it(
    "step 2: counts in the numbers the Machines of both Clusters that clusterctl describe cluster prints, the Healthy ones those whose row shows True",
    async () => {
      const overview = await openOverview();
      const machinesOf = async () => {
        const rows = [
          ...describedTree(await real.describeCluster(MD, TREE_FLAGS)),
          ...describedTree(await real.describeCluster(MP, TREE_FLAGS)),
        ].filter((row) => row.object?.kind === "Machine");

        return { total: rows.length, healthy: rows.filter((row) => row.status === "True").length };
      };
      const shown = async () => {
        const panel = overview.getByTestId("capi-overview-panel-Machine");
        const title = ((await panel.getByTestId("capi-overview-panel-Machine-title").textContent()) ?? "").trim();
        const legend = (await panel.locator(".LegendBadge").allTextContents()).map((text) => text.trim());
        const healthy = Number(
          /^Healthy: (\d+)$/.exec(legend.find((text) => text.startsWith("Healthy:")) ?? "")?.[1] ?? 0,
        );

        return { total: Number(/\((\d+)\)$/.exec(title)?.[1] ?? Number.NaN), healthy };
      };

      await expect
        .poll(async () => {
          const [expected, actual] = [await machinesOf(), await shown()];

          return JSON.stringify(expected) === JSON.stringify(actual) ? "agree" : { expected, actual };
        }, settleTimeout)
        .toBe("agree");
      expect(await opened().session.errors()).toEqual([]);
    },
    6 * 60 * 1000,
  );

  it(
    "step 3: lists freelens-capi-mp, Degraded, among the Clusters that need a look, and not freelens-capi-md",
    async () => {
      const overview = await openOverview();
      const listed = () =>
        overview
          .locator(".KubeObjectListLayout .TableRow [data-capi-cluster]")
          .evaluateAll((names) => names.map((name) => (name as HTMLElement).dataset.capiCluster ?? "").sort());

      await expect.poll(listed, settleTimeout).toEqual([`${NAMESPACE}/${MP}`]);
      // Listed as Degraded, the word of its health in its row (SPEC-0006, "With the real project", 3).
      await expect
        .poll(
          () =>
            overview
              .locator(".KubeObjectListLayout .TableRow")
              .filter({ has: opened().frame.locator(`[data-capi-cluster="${NAMESPACE}/${MP}"]`) })
              .getByTestId("capi-cluster-health")
              .first()
              .getAttribute("data-word"),
          settleTimeout,
        )
        .toBe("Degraded");
      expect(await opened().session.errors()).toEqual([]);
    },
    6 * 60 * 1000,
  );

  it(
    "step 4: carries the mark Controller not available on no view, the tree of freelens-capi-md among them, and no controller that is not known in the details of either Cluster (P20)",
    async () => {
      const { frame } = opened();
      const overview = await openOverview();

      await overview
        .locator('.KubeObjectListLayout .TableRow [data-testid="capi-cluster-health"]')
        .first()
        .waitFor(viewTimeout);
      expect(await overview.locator('.KubeObjectListLayout [data-testid="capi-cluster-stale"]').count()).toBe(0);
      await openExtensionPage(frame, "clusters");

      const page = frame.getByTestId("capi-clusters-page");

      await page.locator('.TableRow [data-testid="capi-cluster-health"]').first().waitFor(viewTimeout);
      for (const health of await page.locator('[data-testid="capi-cluster-condition"]').all()) {
        expect((await health.textContent()) ?? "").not.toContain("Controller not available");
      }
      for (const name of [MD, MP]) {
        await navigateCluster(
          frame,
          `${extensionPageAddress("clusters")}?details=${encodeURIComponent(`${NAMESPACE}/${name}`)}`,
        );

        const details = frame.getByTestId("capi-cluster-details");

        await details.getByTestId("capi-details-section-status").waitFor(viewTimeout);

        const text = (await details.textContent()) ?? "";

        expect(text, name).not.toContain("Controller not available");
        expect(await details.getByTestId("capi-details-providers-held").count(), name).toBe(0);
        expect(text, name).not.toMatch(/controller of [^.]* is not known/i);
        await details.getByTestId("capi-cluster-details-close").click();
        await details.waitFor({ state: "detached", ...viewTimeout });
      }

      // The tree of freelens-capi-md, every node expanded: no node carries the mark, each node that is stale for another
      // cause read in the tooltip of its cell Condition (SPEC-0006, "With the real project", 4).
      const tree = await openTree(frame, NAMESPACE, MD);

      await expandAll(tree);

      const rows = await settledRows(tree);

      expect(rows.length).toBeGreaterThan(0);
      for (const row of rows.filter((each) => each.stale)) {
        const lines = await tooltipLines(
          frame,
          opened().session.window,
          (await rowInView(tree, row.id)).getByTestId("capi-tree-condition"),
        );

        expect(lines.join("\n"), row.id).not.toContain("Controller not available");
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    6 * 60 * 1000,
  );
});
