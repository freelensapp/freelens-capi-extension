/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the controllers (SPEC-0006, P21), on the cluster of the definitions with the fixtures of every state,
// the namespaces of `healthy` and of `no-status` selected. It makes through the scripts, in a namespace of its own, the
// three Deployments of `controllers-deployments.ts`, reads back the status that the cluster wrote on each, and fails
// there when it is not the one that SPEC-0006, H20 found; then it checks every view, the overview, the page of the
// Clusters, their details, the panel in the details of the host and the tree of a Cluster with the details of a node:
//
// 1. the overview: in its part of the providers, the row `cluster-api` Not available, with the time of the transition
//    and the reason that the cluster wrote, and the row `bootstrap-kubeadm` Not available, with no time and the reason
//    that no replica runs, each with a tooltip that names its Deployment and its namespace; the other rows Not known,
//    with why;
// 2. one mark on every view: the Cluster of healthy stale for Controller not available, `cluster-api` and the reason
//    that the cluster wrote, in its row of the page of the Clusters and of the list of the overview, in its details over
//    each page, in the panel in the details of the host, in its node in the tree, in the details of that node and on the
//    node of a Machine, the same words, provider and time in all of them, which the step compares; and a KubeadmConfig
//    of a Machine, an object of `bootstrap-kubeadm`, with the reason that no replica runs; and, from the details of the
//    Cluster, the link beside the cause to the details of `cluster-api`, whose Controller is Not available (SPEC-0016,
//    P14);
// 3. one read, by the selector: from the overview through the page of the Clusters and its details to the tree, one
//    list and one watch of the Deployments, each with the selector of the label of a provider, so that the Deployment
//    with no label of a provider never reaches the frame: it is in no row of the part of the providers; given the label
//    of a provider through the scripts, it brings a row of that provider there, and taken away, the label takes the row
//    with it; and the tree open with the nodes of the objects that the marks make stale expanded;
// 4. live: the Deployment of `cluster-api` scaled to none keeps the mark, its reason now that no replica runs, in the
//    row, the details and the node, and the row `cluster-api` of the part of the providers Not available with that
//    reason; deleted, it takes the mark away from them, and the row says Not known, with no reload: no list of the
//    Deployments after the first mark of the step;
// 5. the check of "Safety": every request of the frame to the groups that the views read, those of the overview among
//    them, is a GET, a list or a watch, and every request for Deployments carries the selector; the host itself posts
//    its reviews of access. The session records its own writes, made through the scripts and never from the frame, each
//    with its time, and prints them.
//
// The end of the session, also when a step failed, deletes the namespace of the Deployments and checks that it is gone.

import { mkdirSync } from "node:fs";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  BOOTSTRAP_DEPLOYMENT,
  CONTROLLERS_NAMESPACE,
  CORE_DEPLOYMENT,
  controllerDeployments,
  deploymentRequests,
  detailsSay,
  hiddenStaleProblems,
  PROVIDER_LABEL,
  scaledDownProblems,
  staleCauseOf,
  statusProblems,
  UNLABELLED_DEPLOYMENT,
} from "./controllers-deployments";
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
import { LIST_HEAD } from "./list-search";
import {
  detailsOf,
  expandAll,
  openTree,
  rowInView,
  rowOf,
  settledRows,
  TREE_PAGE,
  tooltipLines,
  treeAddress,
  treeOf,
} from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { StaleCause } from "./controllers-deployments";
import type { AppSession, SentRequest } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 300 * 1000;

const [healthyState, noStatusState] = statesOf(["healthy", "no-status"]);
const HEALTHY = healthyState.namespace;
const NO_STATUS = noStatusState.namespace;
// The Cluster of healthy has the name of its namespace, as every Cluster of the fixtures has.
const HEALTHY_CLUSTER = HEALTHY;
const ROOT = `cluster.x-k8s.io/Cluster/${HEALTHY_CLUSTER}`;

// The folder of the screenshots of the check of the themes, when the run takes them (SPEC-0006, "Manual verification").
const screenshots = process.env.TEST_SCREENSHOTS_DIR || undefined;

// The cause of the mark, as every view words it (SPEC-0006, P20).
const CAUSE = "Controller not available, cluster-api: MinimumReplicasUnavailable";
const NO_REPLICA = "Controller not available, cluster-api: no replica runs";
const BOOTSTRAP = "Controller not available, bootstrap-kubeadm: no replica runs";

// The providers of the cluster of the definitions, as their definitions name them, the rows of the part of the
// providers of the overview (SPEC-0006, P10; "In Freelens", step 7).
const PROVIDERS = [
  "cluster-api",
  "bootstrap-kubeadm",
  "control-plane-kamaji",
  "control-plane-kubeadm",
  "infrastructure-docker",
];
// The label of a provider that no object of the cluster names, which the session gives the Deployment with no label,
// and then takes away (SPEC-0006, P21, step 3).
const PROBE_PROVIDER = "addon-freelens-capi-probe";

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the controllers: ${reason}`);
    console.warn(`Skipping the session of the controllers: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true, namespace: HEALTHY })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the controllers of the providers on every view (SPEC-0006, P21)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: { requests(): SentRequest[]; stop(): void } | undefined;
  // The moment from which the frame shows a page of the extension, before which the host may show the page that it
  // restored as the cluster opened, whose requests are its own.
  let from = 0;
  // The writes of the session, each made through the scripts and never from the frame, with its time and what it
  // wrote, which step 5 prints beside its check of the requests of the frame (SPEC-0006, P21, step 5).
  const writes: string[] = [];

  function wrote(what: string) {
    writes.push(`${new Date().toISOString()}: ${what}`);
  }

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one: the mark Controller
  // not available in the list, in the details and in the tree (SPEC-0006, "Manual verification").
  async function shot(name: string) {
    if (screenshots === undefined) return;

    const file = path.join(screenshots, `controllers-${name}.png`);

    mkdirSync(screenshots, { recursive: true });
    // In CSS pixels, as the walk of the pass takes its own (SPEC-0007, P12).
    await opened().session.window.screenshot({ path: file, scale: "css" });
    console.log(`screenshot ${file}`);
  }

  function deploymentsJson(): string {
    return cluster.kubectl(["get", "deployments.apps", "--namespace", CONTROLLERS_NAMESPACE, "--output", "json"]);
  }

  async function openPage(): Promise<Locator> {
    await openExtensionPage(opened().frame, "clusters");

    const page = opened().frame.getByTestId("capi-clusters-page");

    await page.locator(LIST_HEAD).waitFor(viewTimeout);
    return page;
  }

  // The overview, with its part of the providers drawn (SPEC-0006, P1, P10).
  async function openOverview(): Promise<Locator> {
    await openExtensionPage(opened().frame, "overview");

    const overview = opened().frame.getByTestId("capi-overview-page");

    await overview.getByTestId("capi-overview-providers").locator(".TableHead").waitFor(viewTimeout);
    return overview;
  }

  // The row of a provider in the part of the providers, by the cell of its label.
  function providerRow(overview: Locator, label: string): Locator {
    return overview
      .getByTestId("capi-overview-provider")
      .filter({ has: opened().frame.getByTestId("capi-overview-provider-label").getByText(label, { exact: true }) });
  }

  // The word of the column Controller of a provider, and the lines of its tooltip.
  async function controllerOf(overview: Locator, label: string): Promise<{ word: string; lines: string[] }> {
    const cell = providerRow(overview, label).getByTestId("capi-overview-controller");

    await cell.waitFor(viewTimeout);
    return {
      word: (await cell.getAttribute("data-word")) ?? "",
      lines: await tooltipLines(opened().frame, opened().session.window, cell),
    };
  }

  // The labels of the rows of the part of the providers.
  async function providerLabels(overview: Locator): Promise<string[]> {
    return overview.getByTestId("capi-overview-provider-label").allTextContents();
  }

  // The row of healthy in the list of the overview, which lists it among the Clusters that need a look while its mark
  // stands (SPEC-0006, P5).
  function overviewRowOfHealthy(overview: Locator): Locator {
    return overview
      .locator(".TableRow")
      .filter({ has: opened().frame.getByTestId("capi-overview-name").getByText(HEALTHY_CLUSTER, { exact: true }) });
  }

  function rowOfHealthy(page: Locator): Locator {
    return page
      .locator(".TableRow")
      .filter({ has: opened().frame.getByTestId("capi-cluster-name").getByText(HEALTHY_CLUSTER, { exact: true }) });
  }

  // The lines of the tooltip of the cell of the condition of the row of healthy.
  async function conditionLinesOfHealthy(page: Locator): Promise<string[]> {
    const cell = rowOfHealthy(page).getByTestId("capi-cluster-condition");

    await cell.waitFor(viewTimeout);
    return tooltipLines(opened().frame, opened().session.window, cell);
  }

  async function conditionOfHealthy(page: Locator): Promise<string> {
    return (await conditionLinesOfHealthy(page)).join("\n");
  }

  async function staleOfHealthy(page: Locator): Promise<boolean> {
    await rowOfHealthy(page).getByTestId("capi-cluster-health").waitFor(viewTimeout);
    return (await rowOfHealthy(page).getByTestId("capi-cluster-stale").count()) > 0;
  }

  // The cause of stale in the details of the extension over the page, opened by a click on the name of healthy.
  async function causeInDetails(page: Locator): Promise<string> {
    await rowOfHealthy(page).getByTestId("capi-cluster-name").locator("button").click();

    const details = opened().frame.getByTestId("capi-cluster-details");
    const stale = details.getByTestId("capi-details-stale").first();

    await stale.waitFor(viewTimeout);

    const text = (await stale.textContent()) ?? "";

    await details.getByTestId("capi-cluster-details-close").click();
    await details.waitFor({ state: "detached", ...viewTimeout });
    return text;
  }

  // From the details of healthy over the page, the link beside the cause to the details of its provider, on the page of
  // the providers, whose Controller says the same mark; then back to the page of the Clusters (SPEC-0016, P14).
  async function followProvider(page: Locator) {
    const { frame } = opened();

    await rowOfHealthy(page).getByTestId("capi-cluster-name").locator("button").click();

    const cause = frame
      .getByTestId("capi-cluster-details")
      .getByTestId("capi-details-stale")
      .filter({ hasText: CAUSE });

    await cause.getByRole("button", { name: "Open the provider", exact: true }).click();

    const provider = frame.getByTestId("capi-provider-details");
    const controller = provider.getByTestId("capi-provider-details-controller");

    await controller.waitFor(viewTimeout);
    // The text of the title alone, without the icons of the host beside it.
    await expect
      .poll(
        () =>
          provider
            .locator(".drawer-title-text")
            .first()
            .evaluate((title) => (title.firstChild?.textContent ?? "").trim()),
        viewTimeout,
      )
      .toBe("cluster-api");
    await expect.poll(() => controller.getAttribute("data-word"), viewTimeout).toBe("Not available");
    await provider.getByTestId("capi-provider-details-close").click();
    await provider.waitFor({ state: "detached", ...viewTimeout });
    await openPage();
  }

  beforeAll(async () => {
    // What a run that was killed left goes first.
    removeObjects(cluster, CONTROLLERS_NAMESPACE);
    wrote(`deleted the namespace ${CONTROLLERS_NAMESPACE}, if a run that was killed left it`);
    applyObjects(cluster, CONTROLLERS_NAMESPACE, controllerDeployments());
    wrote(
      `applied ${controllerDeployments()
        .map((deployment) => deployment.metadata.name)
        .join(", ")} in ${CONTROLLERS_NAMESPACE}`,
    );
    // The status that the cluster wrote on each Deployment, before a view is read: a change of Kubernetes shows here.
    // `vi.waitFor`, since Vitest refuses `expect.poll` in a hook.
    await vi.waitFor(
      () => {
        const problems = statusProblems(deploymentsJson());

        if (problems.length > 0)
          throw new Error(`The cluster has not written the status of H20: ${problems.join("; ")}`);
      },
      { timeout: 120 * 1000, interval: 1000 },
    );

    session = await connectApp();
    recorder = recordRequests(session.window);
    await installExtension(session);
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    await openPage();
    from = Date.now();
    await selectNamespaces(frame, [HEALTHY, NO_STATUS]);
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
    await attempt(() => removeObjects(cluster, CONTROLLERS_NAMESPACE), undefined);

    const left = await attempt(
      () =>
        cluster
          .kubectl(["get", "namespace", CONTROLLERS_NAMESPACE, "--ignore-not-found", "--output", "name"])
          .split("\n")
          .filter((line) => line.length > 0),
      [] as string[],
    );

    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...(left.length === 0 ? [] : [`The session left: ${left.join(", ")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, stepTimeout);

  it(
    "step 1: says in the part of the providers of the overview that the controllers of cluster-api and of bootstrap-kubeadm are not available, each with its Deployment, and why the others are not known",
    async () => {
      const overview = await openOverview();

      await expect.poll(() => providerLabels(overview), viewTimeout).toEqual(PROVIDERS);

      // The Deployment whose Pod no node takes: the time of the transition and the reason that the cluster wrote.
      await expect
        .poll(async () => (await controllerOf(overview, "cluster-api")).word, viewTimeout)
        .toBe("Not available");

      const core = await controllerOf(overview, "cluster-api");

      expect(core.lines[0], core.lines.join("\n")).toMatch(/^Not available, since .+: MinimumReplicasUnavailable$/);
      expect(core.lines.join("\n")).toContain(
        `Deployment ${CONTROLLERS_NAMESPACE}/${CORE_DEPLOYMENT}: Available False, 0 available replicas`,
      );

      // The Deployment scaled to none: no time, and the reason that no replica runs.
      const bootstrap = await controllerOf(overview, "bootstrap-kubeadm");

      expect(bootstrap.word).toBe("Not available");
      expect(bootstrap.lines[0], bootstrap.lines.join("\n")).toBe("Not available: no replica runs");
      expect(bootstrap.lines.join("\n")).toContain(
        `Deployment ${CONTROLLERS_NAMESPACE}/${BOOTSTRAP_DEPLOYMENT}: Available True, 0 available replicas, no replica runs`,
      );

      // The others: Not known, always with why (P10).
      for (const label of PROVIDERS.filter((each) => each !== "cluster-api" && each !== "bootstrap-kubeadm")) {
        const other = await controllerOf(overview, label);

        expect(other.word, label).toBe("Not known");
        expect(other.lines[0], label).toMatch(/^Not known: \S/);
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 2: marks the Cluster of healthy for its controller not available, with the same words on every view",
    async () => {
      const { frame } = opened();
      const page = await openPage();

      await expect.poll(() => staleOfHealthy(page), viewTimeout).toBe(true);

      // The words, the provider and the time of the cause in the tooltip of the row, which every other view must say
      // alike: the time is that of the transition that the cluster wrote, the same for every object of the provider.
      const rowLines = await conditionLinesOfHealthy(page);
      const inRow = staleCauseOf(rowLines);

      expect(inRow?.words, rowLines.join("\n")).toBe(CAUSE);
      expect(inRow?.since, rowLines.join("\n")).toBeTruthy();

      const cause = inRow as StaleCause;
      const inDetails = await causeInDetails(page);

      expect(detailsSay(inDetails, cause), `the details over the page say: ${inDetails}`).toBe(true);
      await followProvider(page);

      // The panel in the details of the host, at the address of the Cluster.
      await navigateCluster(
        frame,
        `?kube-details=${encodeURIComponent(`/apis/cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/clusters/${HEALTHY_CLUSTER}`)}`,
      );

      const inPanel = frame.getByTestId("capi-details-stale").first();

      await inPanel.waitFor(viewTimeout);

      const panelText = (await inPanel.textContent()) ?? "";

      expect(detailsSay(panelText, cause), `the panel says: ${panelText}`).toBe(true);

      // The tree, every node expanded: the root and the Machines stale, the words in the tooltip of the root; a
      // KubeadmConfig, of bootstrap-kubeadm, with the reason that no replica runs.
      const tree = await openTree(frame, HEALTHY, HEALTHY_CLUSTER);

      await expandAll(tree);

      const rows = await settledRows(tree);
      const root = rows.find((row) => row.id === ROOT);

      expect(root?.stale).toBe(true);
      expect(rows.filter((row) => row.id.startsWith("cluster.x-k8s.io/Machine/")).every((row) => row.stale)).toBe(true);

      const configs = rows.filter((row) => row.id.startsWith("bootstrap.cluster.x-k8s.io/KubeadmConfig/"));

      expect(configs.length).toBeGreaterThan(0);
      expect(configs.every((row) => row.stale)).toBe(true);

      const rootLines = await tooltipLines(
        frame,
        opened().session.window,
        (await rowInView(tree, ROOT)).getByTestId("capi-tree-condition"),
      );

      expect(staleCauseOf(rootLines), rootLines.join("\n")).toEqual(cause);
      await shot("tree");

      // The node of a Machine, with the same words, provider and time.
      const machine = rows.find((row) => row.id.startsWith("cluster.x-k8s.io/Machine/"));
      const machineLines = await tooltipLines(
        frame,
        opened().session.window,
        (await rowInView(tree, machine?.id ?? "")).getByTestId("capi-tree-condition"),
      );

      expect(staleCauseOf(machineLines), machineLines.join("\n")).toEqual(cause);

      const configLines = await tooltipLines(
        frame,
        opened().session.window,
        (await rowInView(tree, configs[0].id)).getByTestId("capi-tree-condition"),
      );

      expect(configLines.join("\n")).toContain(`Stale: ${BOOTSTRAP}`);

      // The details of the node of the Cluster, opened over the tree at its address, as a click on its row opens them.
      await navigateCluster(frame, treeAddress(HEALTHY, HEALTHY_CLUSTER, ROOT));

      const nodeCause = detailsOf(frame).getByTestId("capi-details-stale").first();

      await nodeCause.waitFor(viewTimeout);

      const nodeText = (await nodeCause.textContent()) ?? "";

      expect(detailsSay(nodeText, cause), `the details of the node of the Cluster say: ${nodeText}`).toBe(true);

      // The row of the list of the overview, among the Clusters that need a look, and the details over the overview.
      const overview = await openOverview();
      const overviewRow = overviewRowOfHealthy(overview);

      await overviewRow.getByTestId("capi-cluster-condition").waitFor(viewTimeout);

      const overviewLines = await tooltipLines(
        frame,
        opened().session.window,
        overviewRow.getByTestId("capi-cluster-condition"),
      );

      expect(staleCauseOf(overviewLines), overviewLines.join("\n")).toEqual(cause);
      await shot("list");
      await overviewRow.getByTestId("capi-overview-name").locator("button").click();

      const overviewDetails = frame.getByTestId("capi-cluster-details");
      const overviewCause = overviewDetails.getByTestId("capi-details-stale").first();

      await overviewCause.waitFor(viewTimeout);

      const overviewText = (await overviewCause.textContent()) ?? "";

      expect(detailsSay(overviewText, cause), `the details over the overview say: ${overviewText}`).toBe(true);
      await shot("details");
      await overviewDetails.getByTestId("capi-cluster-details-close").click();
      await overviewDetails.waitFor({ state: "detached", ...viewTimeout });
      await navigateCluster(frame, TREE_PAGE);
      expect(await opened().session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 3: reads the Deployments once, by the selector, from the overview through the page and its details to the tree, and the Deployment with no label reaches no view but with the label of a provider",
    async () => {
      const { frame } = opened();

      // From a page of the extension that holds no read: the tree with no Cluster, whose state reads nothing.
      await navigateCluster(frame, TREE_PAGE);
      await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);

      const start = Date.now();
      // The overview first, which takes the read with the inventory, then the page of the Clusters, which takes it in
      // the run in which the overview lets it go (SPEC-0006, P20, H17).
      const overview = await openOverview();

      await expect.poll(() => providerLabels(overview), viewTimeout).toEqual(PROVIDERS);

      const page = await openPage();

      // The details over the page, by a click on the name of healthy, and from their row Tree the tree of the Cluster:
      // the details take the source of the page, which holds the read, and the tree takes the read in the run in which
      // the page lets it go (SPEC-0006, P20, H17). `openTree` goes through the page of the tree with no Cluster, which
      // holds no read, so the read would end there and the tree would build it again.
      await rowOfHealthy(page).getByTestId("capi-cluster-name").locator("button").click();

      const details = frame.getByTestId("capi-cluster-details");

      await details.getByTestId("capi-details-stale").first().waitFor(viewTimeout);
      await details.getByTestId("capi-details-section-tree").waitFor(viewTimeout);
      await details.getByTestId("capi-details-open-tree").click();

      const tree = treeOf(frame);

      await tree.locator('[role="row"][aria-level] [data-testid="capi-tree-activity"]').first().waitFor(viewTimeout);

      // The expansion at first, computed once the read of the providers has ended (SPEC-0006, P20; SPEC-0005, P13): the
      // rows of the tree as it opens show every stale node of the whole tree, which every node expanded gives, each
      // expanded where it holds rows. Computed before that read ended, the tree would open with the Cluster alone
      // expanded, the Machines hidden under collapsed nodes.
      const atFirst = await settledRows(tree);

      await expandAll(tree);

      const every = await settledRows(tree);

      expect(every.filter((row) => row.stale && row.id.startsWith("cluster.x-k8s.io/Machine/")).length).toBeGreaterThan(
        0,
      );
      expect(hiddenStaleProblems(atFirst, every)).toEqual([]);

      // The watch starts once the first load of the read has ended: the count waits for it, with no fixed wait.
      await expect
        .poll(
          () =>
            deploymentRequests((recorder?.requests() ?? []).filter((request) => request.at >= start)).watches.length,
          viewTimeout,
        )
        .toBeGreaterThan(0);

      const recorded = (recorder?.requests() ?? []).filter(
        (request) => request.at >= start && request.url.includes("/api-kube/"),
      );
      const requests = deploymentRequests(recorded);
      // Each request for Deployments that the step counts, with its time and its address, which a failure prints.
      const counted = recorded
        .filter((request) => {
          const { lists, watches } = deploymentRequests([request]);

          return lists.length + watches.length > 0;
        })
        .map(
          (request) =>
            `${new Date(request.at).toISOString()}, ${request.at - start} ms into the step: ${request.method} ${request.url}`,
        );
      const said = `the requests for Deployments of the step:\n${counted.join("\n") || "none"}\n`;

      // The read of the providers holds over every navigation: one list and one watch, each with the selector, which
      // the cluster answers with the Deployments that carry the label of a provider alone, so the Deployment with no
      // label never reaches the frame. No view of this pull request names a Deployment, and one with no label gives no
      // controller, so no check of a row or a tooltip could fail on it; the part of the providers of the overview,
      // which names Deployments, checks it with the third pull request (SPEC-0006, "Notes and deviations").
      expect(requests.lists, said).toHaveLength(1);
      expect(requests.watches, said).toHaveLength(1);
      expect(requests.withoutSelector, said).toEqual([]);

      // The Deployment with no label of a provider is in no row of the part of the providers, which names the
      // Deployments, 12 s after the session made it at least; given the label of a provider that nothing else names,
      // through the scripts, it brings a row of that provider within a few seconds, and the label taken away takes the
      // row with it (H15).
      const again = await openOverview();

      await expect.poll(() => providerLabels(again), viewTimeout).toEqual(PROVIDERS);
      // A row names its Deployments in the tooltip of its cell Controller alone, which the host draws only while it is
      // shown: each is read as that of the probe row is below, and none names the Deployment.
      for (const label of PROVIDERS) {
        expect((await controllerOf(again, label)).lines.join("\n"), label).not.toContain(UNLABELLED_DEPLOYMENT);
      }
      cluster.kubectl([
        "label",
        "deployments.apps",
        UNLABELLED_DEPLOYMENT,
        "--namespace",
        CONTROLLERS_NAMESPACE,
        `${PROVIDER_LABEL}=${PROBE_PROVIDER}`,
      ]);
      wrote(`labelled ${UNLABELLED_DEPLOYMENT} with ${PROVIDER_LABEL}=${PROBE_PROVIDER}`);
      await expect.poll(() => providerLabels(again), viewTimeout).toContain(PROBE_PROVIDER);

      const probe = await controllerOf(again, PROBE_PROVIDER);

      expect(probe.lines.join("\n")).toContain(`Deployment ${CONTROLLERS_NAMESPACE}/${UNLABELLED_DEPLOYMENT}:`);
      cluster.kubectl([
        "label",
        "deployments.apps",
        UNLABELLED_DEPLOYMENT,
        "--namespace",
        CONTROLLERS_NAMESPACE,
        `${PROVIDER_LABEL}-`,
      ]);
      wrote(`took ${PROVIDER_LABEL} away from ${UNLABELLED_DEPLOYMENT}`);
      await expect.poll(() => providerLabels(again), viewTimeout).toEqual(PROVIDERS);
      await navigateCluster(frame, TREE_PAGE);
      expect(await opened().session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 4: keeps the mark, its reason now that no replica runs, when the Deployment is scaled to none, and takes it away when it is deleted, with no reload",
    async () => {
      const { frame, session } = opened();
      const page = await openPage();
      const causeText = async (details: Locator) =>
        (await details.getByTestId("capi-details-stale").allTextContents()).join("\n");

      await expect.poll(() => staleOfHealthy(page), viewTimeout).toBe(true);

      // The details over the page, open while the cluster changes: they take the source of the page, which holds the
      // read. From here no view reads the Deployments anew: what changes reaches the views through the one watch.
      await rowOfHealthy(page).getByTestId("capi-cluster-name").locator("button").click();

      const details = frame.getByTestId("capi-cluster-details");

      await expect.poll(() => causeText(details), viewTimeout).toContain(CAUSE);

      const read = Date.now();

      cluster.kubectl([
        "scale",
        "deployments.apps",
        CORE_DEPLOYMENT,
        "--namespace",
        CONTROLLERS_NAMESPACE,
        "--replicas",
        "0",
      ]);
      wrote(`scaled ${CORE_DEPLOYMENT} to no replica`);
      await expect
        .poll(() => scaledDownProblems(deploymentsJson()), { timeout: 120 * 1000, interval: 1000 })
        .toEqual([]);

      // Scaled to none: the mark stays, its reason now that no replica runs, in the details and in the row.
      await expect.poll(() => causeText(details), viewTimeout).toContain(NO_REPLICA);
      await details.getByTestId("capi-cluster-details-close").click();
      await details.waitFor({ state: "detached", ...viewTimeout });
      await expect.poll(() => conditionOfHealthy(page), viewTimeout).toContain(`Stale: ${NO_REPLICA}`);

      // And in the row cluster-api of the part of the providers of the overview, Not available with that reason.
      const overview = await openOverview();

      await expect
        .poll(async () => (await controllerOf(overview, "cluster-api")).lines[0], viewTimeout)
        .toBe("Not available: no replica runs");
      await openPage();

      // And on the node of the Cluster, in the tree reached from the row Tree of the details, which takes the read in
      // the run in which the page lets it go (H17), with the details of the node open over the tree.
      await rowOfHealthy(page).getByTestId("capi-cluster-name").locator("button").click();
      await details.getByTestId("capi-details-section-tree").waitFor(viewTimeout);
      await details.getByTestId("capi-details-open-tree").click();

      const tree = treeOf(frame);
      const rootLines = async () =>
        (
          await tooltipLines(frame, session.window, (await rowInView(tree, ROOT)).getByTestId("capi-tree-condition"))
        ).join("\n");

      await tree.locator('[role="row"][aria-level] [data-testid="capi-tree-activity"]').first().waitFor(viewTimeout);
      await expect.poll(rootLines, viewTimeout).toContain(`Stale: ${NO_REPLICA}`);
      await navigateCluster(frame, treeAddress(HEALTHY, HEALTHY_CLUSTER, ROOT));
      await expect.poll(() => causeText(detailsOf(frame)), viewTimeout).toContain(NO_REPLICA);

      // Deleted: the mark leaves the node and the details of the node, open, and then the row of the page.
      cluster.kubectl(["delete", "deployments.apps", CORE_DEPLOYMENT, "--namespace", CONTROLLERS_NAMESPACE, "--wait"]);
      wrote(`deleted ${CORE_DEPLOYMENT}`);
      await expect
        .poll(
          async () => ({
            node: await rowOf(tree, ROOT).getByTestId("capi-tree-stale").count(),
            details: await detailsOf(frame).getByTestId("capi-details-stale").count(),
            health: (await detailsOf(frame).getByTestId("capi-details-health").count()) > 0,
          }),
          viewTimeout,
        )
        .toEqual({ node: 0, details: 0, health: true });

      // The row cluster-api of the part of the providers: Not known, with why, now that no Deployment carries its label.
      const overviewAfter = await openOverview();

      await expect
        .poll(async () => (await controllerOf(overviewAfter, "cluster-api")).word, viewTimeout)
        .toBe("Not known");
      expect((await controllerOf(overviewAfter, "cluster-api")).lines[0]).toMatch(/^Not known: \S/);

      const again = await openPage();

      await expect.poll(() => staleOfHealthy(again), viewTimeout).toBe(false);

      // With no reload: no list of the Deployments since the details first showed the mark, so every change came
      // through the watch, and no navigation of the step built the read again.
      const lists = deploymentRequests(
        (recorder?.requests() ?? []).filter((request) => request.at >= read && request.url.includes("/api-kube/")),
      ).lists;

      expect(lists, `the lists of the Deployments of the step after its first mark:\n${lists.join("\n")}`).toEqual([]);
      expect(await session.errors()).toEqual([]);
    },
    stepTimeout,
  );

  it("step 5: sends no request but a GET to the groups that the views read, and no request for Deployments without the selector, the writes of the session made through the scripts", () => {
    // The writes of the session, through the scripts, which the requests of the frame below never include.
    console.log(`The writes of the session, through the scripts:\n${writes.join("\n")}`);

    // The groups of Cluster API and of its providers, `clusterctl.cluster.x-k8s.io` of the inventory that the overview
    // reads among them, of the definitions, and `apps` of the Deployments (SPEC-0006, "Safety").
    const groups = /\/api-kube\/apis\/(?:[^/]*cluster\.x-k8s\.io|apiextensions\.k8s\.io|apps)\//;
    const requests = (recorder?.requests() ?? []).filter((request) => request.at >= from && groups.test(request.url));

    expect(
      requests.filter((request) => request.method !== "GET").map((request) => `${request.method} ${request.url}`),
    ).toEqual([]);
    expect(deploymentRequests(requests).withoutSelector).toEqual([]);
  });
});
