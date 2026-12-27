/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the two extensions together (SPEC-0028, "Tests", "The two extensions together", P18), on the cluster
// of the definitions with the fixtures, in the integration workflow: this extension next to the Kamaji extension of
// the organization, whose panel in the details of the host is the view of a tenant, which the row Tenant of the
// details of a Cluster and of the node of its control plane links (P17).
//
// 1. It installs the Kamaji extension from the file of its official package, which the scripts download and check
//    against its pin, from the Extensions page, with the `.sha256` beside it that the host checks it against: both
//    extensions enabled, the Kamaji one at the version of its pin and verified, and no error in either process.
// 2. From the page of the Clusters, with the namespace of `kamaji-healthy` alone in the filter, the details of its
//    Cluster: the row Tenant is a link; a click opens the details of the host for the TenantControlPlane at
//    `kamaji.clastix.io/v1alpha1` over those of the extension, with the custom resource section of the host, found by a
//    printer column of the kind, and after it the panel of the Kamaji extension, found by an item of its own; the close
//    icon of the host shows the details of the extension again, their parameter still in the address; and one Escape
//    closes both, clears both parameters and leaves the focus on the name of the Cluster in the list.
// 3. The same from the tree of `kamaji-healthy`, from the details of the node of the KamajiControlPlane, over the
//    drawer of the tree: what SPEC-0005 settles for its links to the details of the host, and nothing more.
// 4. The page of the tenants of the Kamaji extension lists the TenantControlPlane of `kamaji-healthy`, found by the
//    cell of its name.
// 5. A label that the session sets on that TenantControlPlane reaches the details of the host, opened from the row
//    Tenant, and its removal too, with no reload; the row Tenant stays a link; and no watch of `kamaji.clastix.io` or
//    of `cluster.x-k8s.io` fails.
// 6. The Kamaji extension disabled on the Extensions page, then enabled again, the frame of the cluster showing the
//    details of `kamaji-healthy`: the row Tenant turns to its text and back to the link in the same frame, which is
//    not loaded again; and no request of the frame goes to `kamaji.clastix.io` from the disable to the enable.
// 7. The checks of "Safety": every request of the frame to the groups that the views read, `kamaji.clastix.io` among
//    them, is a GET, a list or a watch; no request reads a Secret; and every object of the namespace has the version
//    that it had, or the one that a write of the session gave it.
// 8. At its end, also when a step failed, it removes the label and uninstalls the Kamaji extension.
//
// The session never presses an icon of the toolbar of the details of the host by its position: there the icon of the
// Kamaji extension that saves the kubeconfig of a tenant, which reads a Secret, sits beside the edit and the delete of
// the host (SPEC-0028, H8). It finds the close icon of those details by what it is, and presses nothing on the page of
// the tenants. It writes to the cluster of the definitions alone, through the scripts of the test environment, which
// check the target before every request: one label on the TenantControlPlane of `kamaji-healthy`, which it removes. It
// fails on any error that either process logs, and leaves none out: the probe of the host saw no refusal and no
// throttling answered to the Kamaji extension (SPEC-0028, H10), and one that a run shows is decided then, by the frame
// and the page that logged it, never by the group of its request, which this view reads too.
//
// With TEST_PLANT_TENANT_READ set, the session lists the TenantControlPlanes of the namespace from the frame while the
// Kamaji extension is disabled, and with TEST_PLANT_SECRET_READ the Secrets of the namespace, each through the API of
// the host: the runs that show the check of step 6 and the check of the Secrets of step 7 failing once. Each plant is
// a branch inside the case that it plants for, the first in that of step 6 and the second at the start of that of step
// 7, so that a run with neither registers no planted case and skips nothing (SPEC-0007, P8). With
// TEST_SCREENSHOTS_DIR set it takes the screenshots of the row Tenant as a link and of the details of the host of the
// tenant over those of the extension, for the check of the themes.

import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { fixtureResourcesOn } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  environmentStep,
  extensionEnabled,
  extensionName,
  extensionPageAddress,
  extensionProvenance,
  installExtension,
  installExtensionFile,
  KAMAJI_EXTENSION,
  navigateCluster,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  recordWatchFailures,
  selectNamespaces,
  setExtensionEnabled,
  uninstallExtensionNamed,
} from "./extension-helpers";
import { LIST_HEAD } from "./list-search";
import { KAMAJI_GROUP, kamajiRequests, requestLines, requestsBetween, secretRequests } from "./request-checks";
import { settle, writeScreenshot } from "./theme-shots";
import { writesOfTheFrame } from "./tree-checks";
import { TENANT_NOT_ENABLED, TREE_CLUSTERS } from "./tree-expectations";
import { outlineTextOf } from "./tree-outline";
import { expandAll, detailsOf as nodeDetailsOf, openTree, settledRows, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
// The time within which a view that is open follows a write through its watch, which brings it in a second or two.
const followTimeout = { timeout: 20 * 1000 };
// The time that the session holds the Kamaji extension disabled, in which a request of Kamaji would show.
const DISABLED_FOR = 5 * 1000;

const KAMAJI = KAMAJI_EXTENSION;
// The page of the tenants of the Kamaji extension (kamaji-extension:src/renderer/index.tsx:26-31).
const TENANTS_PAGE = "kamaji-tenants-page";
const PAGE = extensionPageAddress("clusters");
// The details of the extension, the drawer over the page of the Clusters (SPEC-0004, P15).
const DETAILS = "capi-cluster-details";
const TENANTS = "tenantcontrolplanes.v1alpha1.kamaji.clastix.io";
const LABEL = "freelens-capi-session";

const [state] = statesOf(["kamaji-healthy"]);
const NAMESPACE = state.namespace;
const NAME = TREE_CLUSTERS["kamaji-healthy"];
const ADDRESS = `${NAMESPACE}/${NAME}`;
// The address of the details of the host for the tenant, its `selfLink` (SPEC-0028, P17).
const TENANT_LINK = `/apis/${KAMAJI_GROUP}/v1alpha1/namespaces/${NAMESPACE}/tenantcontrolplanes/${NAME}`;
const CONTROL_PLANE_NODE = `controlplane.cluster.x-k8s.io/KamajiControlPlane/${NAME}`;
const screenshots = process.env.TEST_SCREENSHOTS_DIR || undefined;

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the two extensions together: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true, namespace: NAMESPACE })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the Clusters with the Kamaji extension installed (SPEC-0028, P18)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  let clusterWatches: ReturnType<typeof recordWatchFailures> | undefined;
  let kamajiWatches: ReturnType<typeof recordWatchFailures> | undefined;
  // The folder of the package of the Kamaji extension and of its `.sha256`, outside every repository.
  let folder: string | undefined;
  // The version of the pin of the Kamaji extension, from the name of the file of its package.
  let pinned = "";
  // The moment from which the session reads the requests of the Secrets, once the frame shows the page of the Clusters.
  let safetyFrom = Number.POSITIVE_INFINITY;
  let before: Map<string, string> | undefined;
  // The version that each write of the session itself gave an object, by kind, namespace and name.
  const ownWrites = new Map<string, string>();
  // Set before the write of the label, so that the end removes a label whose write failed half way.
  let labelled = false;

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // The version of every object of the namespace of the state, by kind, namespace and name, one object a line: the
  // kinds of the fixtures on the cluster of the definitions, the two of Kamaji among them, whose TenantControlPlane the
  // session writes and no view may.
  function versionsOfNamespace(): Map<string, string> {
    const listed = cluster.kubectl([
      "get",
      fixtureResourcesOn("definitions").join(","),
      "--namespace",
      NAMESPACE,
      "--output",
      'jsonpath={range .items[*]}{.kind}{"\\t"}{.metadata.namespace}{"\\t"}{.metadata.name}{"\\t"}{.metadata.resourceVersion}{"\\n"}{end}',
    ]);

    return new Map(
      listed
        .split("\n")
        .filter((line) => line.length > 0)
        .map((line) => line.split("\t"))
        .map(([kind, namespace, name, version]) => [`${kind}/${namespace}/${name}`, version ?? ""]),
    );
  }

  // Sets the label of the session on the TenantControlPlane, or removes it, with a merge patch, whose answer is the
  // object that the write made, and records the version that it gave, which a write always changes: one recorded as
  // it was before would make the check of "Safety" take the write of the session for one of the frame.
  function setLabel(value: string | null) {
    const key = `TenantControlPlane/${NAMESPACE}/${NAME}`;
    const previous = cluster
      .kubectl(["get", TENANTS, NAME, "--namespace", NAMESPACE, "--output", "jsonpath={.metadata.resourceVersion}"])
      .trim();

    if (value !== null) labelled = true;

    const version = cluster
      .kubectl([
        ...["patch", TENANTS, NAME, "--namespace", NAMESPACE, "--type", "merge"],
        ...["--patch", JSON.stringify({ metadata: { labels: { [LABEL]: value } } })],
        ...["--output", "jsonpath={.metadata.resourceVersion}"],
      ])
      .trim();

    if (version === "" || version === previous) {
      throw new Error(
        `The write of the label gave the version ${version || "(none)"}, which the TenantControlPlane had before it: the session cannot record its own write`,
      );
    }
    ownWrites.set(key, version);
    if (value === null) labelled = false;
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one.
  async function shot(name: string, { scrolledTo }: { readonly scrolledTo?: string } = {}) {
    if (screenshots === undefined) return;

    const file = path.join(screenshots, `kamaji-${name}.png`);

    mkdirSync(screenshots, { recursive: true });
    // No tooltip open, and the page at its top as the walk photographs, but the scrollers that hold the element that the
    // case scrolled into view itself to photograph it, whose scroll the screenshot keeps (SPEC-0007, P12).
    expect(await settle(opened().session.window, { keepScroll: scrolledTo }), `kamaji-${name}.png`).toEqual([]);
    // In CSS pixels, as the walk of the pass takes its own, and whole or not at all (SPEC-0007, P12).
    await writeScreenshot(opened().session.window, file);
    console.log(`screenshot ${file}`);
  }

  // Waits until a drawer has ended its slide, its right edge at that of the frame, before a screenshot of it.
  async function slid(drawer: Locator) {
    await expect
      .poll(
        () =>
          drawer.evaluate(
            (element) => Math.abs(element.getBoundingClientRect().right - document.documentElement.clientWidth) <= 0.5,
          ),
        viewTimeout,
      )
      .toBe(true);
  }

  // The parameters of the address of the frame: `details` of the page of the extension, `cluster` of the page of the
  // tree, and `kube-details` of the details of the host.
  function addressOf(): { details: string; cluster: string; kubeDetails: string } {
    const params = new URL(opened().frame.url()).searchParams;

    return {
      details: params.get("details") ?? "",
      cluster: params.get("cluster") ?? "",
      kubeDetails: params.get("kube-details") ?? "",
    };
  }

  // The drawer that shows at the middle of a drawer of the extension: its own, or the details of the host over it.
  function drawerOnTop(testId: string): Promise<string> {
    return opened().frame.evaluate((id) => {
      const own = document.querySelector(`[data-testid="${id}"]`);

      if (!own) return "none";

      const box = own.getBoundingClientRect();
      const shown = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest(".Drawer");

      if (shown === own) return "extension";
      return shown?.classList.contains("KubeObjectDetails") ? "host" : "other";
    }, testId);
  }

  // The address of the Cluster whose name in the list has the focus, or null when no name has it.
  function focusedName(): Promise<string | null> {
    return opened().frame.evaluate(() =>
      document.activeElement instanceof HTMLElement ? (document.activeElement.dataset.capiCluster ?? null) : null,
    );
  }

  // The page of the Clusters, with the namespace of the state alone in the filter and the row of its Cluster.
  async function openClusters(): Promise<Locator> {
    const { frame } = opened();

    await openExtensionPage(frame, "clusters");

    const page = frame.getByTestId("capi-clusters-page");

    await page.locator(LIST_HEAD).waitFor(viewTimeout);
    await page.getByTestId("capi-cluster-name").getByText(NAME, { exact: true }).waitFor(viewTimeout);
    return page;
  }

  // The details of the extension, once they show the Cluster of the state.
  async function clusterDetails(): Promise<Locator> {
    const drawer = opened().frame.getByTestId(DETAILS);

    await until("the details of the Cluster", async () => (await titleOf(drawer)) === `Cluster: ${NAME}`);
    return drawer;
  }

  // The details of the host, once they show the TenantControlPlane of the state over a drawer of the extension.
  async function tenantDetails(under: string): Promise<Locator> {
    const hostDetails = opened().frame.locator(".KubeObjectDetails");

    await until(
      "the details of the host for the tenant",
      async () => (await titleOf(hostDetails)) === `TenantControlPlane: ${NAME}`,
    );
    await until(
      "the details of the host over those of the extension",
      async () => (await drawerOnTop(under)) === "host",
    );
    return hostDetails;
  }

  // What the details of the host hold of the two parts that the session looks for, in their order in the document:
  // the custom resource section of the host, by a printer column of the kind, Installed Version, and the panel of the
  // Kamaji extension, by an item of its own, Write Permissions, which is no item of that section (SPEC-0028, H8).
  function partsOf(hostDetails: Locator): Promise<{ section: boolean; panel: boolean; panelAfterSection: boolean }> {
    return hostDetails.evaluate((details) => {
      const named = (root: ParentNode, name: string) =>
        [...root.querySelectorAll(".DrawerItem > .name")].find((item) => item.textContent?.trim() === name);
      const section = [...details.querySelectorAll(".CustomResourceDetails")].find(
        (each) => named(each, "Installed Version") !== undefined,
      );
      const panel = named(details, "Write Permissions");

      return {
        section: section !== undefined,
        panel: panel !== undefined,
        panelAfterSection:
          section !== undefined &&
          panel !== undefined &&
          !section.contains(panel) &&
          (section.compareDocumentPosition(panel) & Node.DOCUMENT_POSITION_FOLLOWING) !== 0,
      };
    });
  }

  // The close icon of the details of the host, found by what it is, in their title, never by its place among the icons
  // of their toolbar.
  function closeIconOf(hostDetails: Locator): Locator {
    return hostDetails.locator('.drawer-title [data-icon-name="close"]');
  }

  beforeAll(async () => {
    // A package that cannot be downloaded or does not match its pin is a failure of the environment, not of a check
    // (SPEC-0007, P16).
    const extension = await environmentStep(() => cluster.kamajiExtension());

    // The package, as checked against its pin, with the `.sha256` that the host checks it against, in the format of
    // `sha256sum`.
    folder = mkdtempSync(path.join(tmpdir(), "freelens-capi-kamaji-"));
    writeFileSync(path.join(folder, extension.file), extension.content);
    writeFileSync(path.join(folder, `${extension.file}.sha256`), `${extension.sha256}  ${extension.file}\n`);
    pinned = /^kamaji-extension-(.+)\.tgz$/.exec(extension.file)?.[1] ?? "";

    before = versionsOfNamespace();
    session = await connectApp();
    clusterWatches = recordWatchFailures(session.window, "cluster.x-k8s.io");
    kamajiWatches = recordWatchFailures(session.window, KAMAJI_GROUP);
    recorder = recordRequests(session.window);
    await installExtension(session);
    await installExtensionFile(session, path.join(folder, extension.file), KAMAJI);
    frame = await openKindCluster(session);
    await selectNamespaces(frame, [NAMESPACE]);
    // The window of the check of the Secrets starts once the frame shows the page of the Clusters: as a cluster opens,
    // the host restores the last page that the frame showed, whose requests are the host's own.
    await openClusters();
    safetyFrom = Date.now();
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
    // The errors stop being collected before the cleanup: what the app logs while an extension goes away and the
    // cluster is disconnected says nothing about this one.
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    clusterWatches?.stop();
    kamajiWatches?.stop();
    recorder?.stop();
    if (labelled) await attempt(() => setLabel(null), undefined);
    if (session) {
      const app = session;

      // An uninstall leaves the list of the enabled extensions without the Kamaji extension, whether it was disabled
      // first or not, as the probe of the host saw on Freelens 2.1.0 (SPEC-0028, H5) and as the loader of 2.2.0 writes
      // it (freelens:packages/core/src/extensions/extension-loader/extension-loader.ts:428-446), so no session after
      // this one sees it.
      await attempt(() => uninstallExtensionNamed(app, KAMAJI), undefined);
      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    if (folder) {
      const made = folder;

      await attempt(() => rmSync(made, { recursive: true, force: true }), undefined);
    }
    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) {
      throw new Error(`${failed.length} checks at the end of the session failed:\n\n${failed.join("\n\n")}`);
    }
  }, 300 * 1000);

  it("installs the Kamaji extension next to this one, from its pinned package, verified and enabled, with no error (1)", async () => {
    const { session } = opened();

    expect(pinned).not.toBe("");
    expect(await extensionEnabled(session, extensionName)).toBe(true);
    expect(await extensionEnabled(session, KAMAJI)).toBe(true);
    expect(await extensionProvenance(session, KAMAJI)).toEqual({ version: pinned, provenance: "verified" });
    // The Extensions page left, back to the cluster, whose frame the host keeps.
    frame = await openKindCluster(session);
    expect(await session.errors()).toEqual([]);
  });

  it(
    "links the tenant from the details of the Cluster of kamaji-healthy: the details of the host over those of the extension, with the panel of the Kamaji extension, which the close icon of the host leaves and one Escape closes with them, the focus back on the name (2; P17)",
    async () => {
      const { frame } = opened();
      const keyboard = frame.page().keyboard;
      const page = await openClusters();

      await page.getByTestId("capi-cluster-name").locator("button").click();

      const drawer = await clusterDetails();
      const tenant = drawer.getByTestId("capi-details-tenant");
      const link = tenant.locator("a");

      // The row Tenant is the link of P17: the kind and the name of the tenant, the name a link to its details of the
      // host at v1alpha1.
      await link.waitFor(viewTimeout);
      expect((await tenant.textContent())?.trim()).toBe(`TenantTenantControlPlane ${NAME}`);
      expect((await link.textContent())?.trim()).toBe(NAME);
      expect(decodeURIComponent((await link.getAttribute("href")) ?? "")).toContain(TENANT_LINK);
      if (screenshots !== undefined) {
        // The screenshot shows the row Tenant: the details at the end of their slide, the row in the middle of them.
        await slid(drawer);
        await tenant.evaluate((element) => element.scrollIntoView({ block: "center" }));
        await frame.evaluate(
          () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve))),
        );
      }
      // The details scrolled to the row Tenant, which the screenshot keeps.
      await shot("tenant-link", { scrolledTo: '[data-testid="capi-details-tenant"]' });

      // A click opens the details of the host for the TenantControlPlane over those of the extension, whose parameter
      // the address keeps.
      await link.click();

      const hostDetails = await tenantDetails(DETAILS);

      expect(addressOf()).toMatchObject({ details: ADDRESS, kubeDetails: TENANT_LINK });
      await until("the panel of the Kamaji extension", async () => (await partsOf(hostDetails)).panel);
      expect(await partsOf(hostDetails)).toEqual({ section: true, panel: true, panelAfterSection: true });
      expect(await titleOf(drawer)).toBe(`Cluster: ${NAME}`);
      await shot("tenant-host-details");

      // The close icon of the host closes its details alone, and shows those of the extension again.
      await closeIconOf(hostDetails).click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await until("the details of the extension on top", async () => (await drawerOnTop(DETAILS)) === "extension");
      expect(await titleOf(drawer)).toBe(`Cluster: ${NAME}`);
      expect(addressOf()).toMatchObject({ details: ADDRESS, kubeDetails: "" });

      // One Escape closes both, clears both parameters, and leaves the focus on the name that opened the details of
      // the extension, whatever the order in which the two drawers close.
      await link.click();
      await tenantDetails(DETAILS);
      await keyboard.press("Escape");
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await drawer.waitFor({ state: "detached", ...viewTimeout });
      expect(addressOf()).toMatchObject({ details: "", kubeDetails: "" });
      await until("the focus on the name of the Cluster", async () => (await focusedName()) === ADDRESS);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "links the tenant from the details of the node of the KamajiControlPlane in the tree, as SPEC-0005 settles its links to the details of the host, in a tree that holds no row of a TenantControlPlane (3; P13, P17)",
    async () => {
      const { frame } = opened();
      const keyboard = frame.page().keyboard;
      const tree = await openTree(frame, NAMESPACE, NAME, { details: CONTROL_PLANE_NODE });

      const drawer = nodeDetailsOf(frame);

      await until(
        "the details of the node of the control plane",
        async () => (await titleOf(drawer)) === `KamajiControlPlane: ${NAME}`,
      );

      // Among the rows of its own place, the first of its sections (SPEC-0011, P14).
      const tenant = drawer.getByTestId("capi-control-plane-place-tenant");
      const link = tenant.locator("a");

      await link.waitFor(viewTimeout);
      expect((await tenant.textContent())?.trim()).toBe(`TenantTenantControlPlane ${NAME}`);
      expect(decodeURIComponent((await link.getAttribute("href")) ?? "")).toContain(TENANT_LINK);

      // The details of the host open over the drawer of the tree, with the panel of the Kamaji extension, and the
      // parameters of the page are kept.
      await link.click();

      const hostDetails = await tenantDetails("capi-tree-details");

      expect(addressOf()).toMatchObject({ cluster: ADDRESS, details: CONTROL_PLANE_NODE, kubeDetails: TENANT_LINK });
      await until("the panel of the Kamaji extension", async () => (await partsOf(hostDetails)).panel);
      expect(await partsOf(hostDetails)).toEqual({ section: true, panel: true, panelAfterSection: true });

      // The close icon of the host shows the details of the node again.
      await closeIconOf(hostDetails).click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await until(
        "the details of the node on top",
        async () => (await drawerOnTop("capi-tree-details")) === "extension",
      );
      expect(await titleOf(drawer)).toBe(`KamajiControlPlane: ${NAME}`);
      expect(addressOf()).toMatchObject({ cluster: ADDRESS, details: CONTROL_PLANE_NODE, kubeDetails: "" });

      // One Escape closes both.
      await link.click();
      await tenantDetails("capi-tree-details");
      await keyboard.press("Escape");
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await until("the details of the node to close", async () => (await titleOf(drawer)) === null);
      expect(addressOf()).toMatchObject({ cluster: ADDRESS, details: "", kubeDetails: "" });

      // The tree, which reads the TenantControlPlanes in this session alone, holds no row of one, nor of their kind,
      // every node expanded (P13).
      await expandAll(tree);
      expect(
        (await settledRows(tree))
          .filter((row) => row.id.includes(KAMAJI_GROUP) || outlineTextOf(row).includes("TenantControlPlane"))
          .map((row) => `${row.id}: ${outlineTextOf(row)}`),
      ).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it("lists the tenant of kamaji-healthy in the page of the tenants of the Kamaji extension, by the cell of its name (4)", async () => {
    const { frame } = opened();

    await openExtensionPage(frame, TENANTS_PAGE, KAMAJI);
    // The cell of the name, never the first cell of the row, which is a checkbox (SPEC-0028, H9).
    await frame.locator(".TableRow .TableCell.name").getByText(NAME, { exact: true }).waitFor(viewTimeout);
    expect((await frame.locator(".TableRow .TableCell.name").allTextContents()).map((name) => name.trim())).toEqual([
      NAME,
    ]);
    expect(await opened().session.errors()).toEqual([]);
  });

  it(
    "follows a label of the tenant in the details of the host opened from the row Tenant, and its removal, with no reload, the row still a link and no watch failed (5; P16)",
    async () => {
      const { frame } = opened();
      const value = `kamaji-${Date.now()}`;

      await openClusters();
      await navigateCluster(frame, `${PAGE}?details=${encodeURIComponent(ADDRESS)}`);

      const drawer = await clusterDetails();
      const link = drawer.getByTestId("capi-details-tenant").locator("a");

      await link.waitFor(viewTimeout);
      await link.click();

      const hostDetails = await tenantDetails(DETAILS);
      const label = hostDetails.locator(`[title="${LABEL}=${value}"]`);

      // The details of the host follow their object by a watch of their own, by its name, at v2.2.0
      // (freelens:packages/core/src/renderer/components/kube-object-details/current-kube-object-in-details.injectable.ts:45-87),
      // beside that of the store of the TenantControlPlanes of the page of the Clusters, which watches the namespace that
      // the filter selects.
      expect(await label.count()).toBe(0);
      setLabel(value);
      await label.first().waitFor(followTimeout);
      setLabel(null);
      await label.first().waitFor({ state: "detached", ...followTimeout });

      // The close icon of the host leaves the details of the extension, whose row Tenant is still the link.
      await closeIconOf(hostDetails).click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      expect(await link.count()).toBe(1);
      expect(addressOf()).toMatchObject({ details: ADDRESS, kubeDetails: "" });
      expect(kamajiWatches?.failures()).toEqual([]);
      expect(clusterWatches?.failures()).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "turns the row Tenant to its text when the Kamaji extension is disabled and back to the link when it is enabled, in the same frame, with no request of kamaji.clastix.io in between (6; P15, P16)",
    async () => {
      const { session } = opened();
      const marked = () =>
        opened().frame.evaluate(
          () => (globalThis as unknown as { freelensCapiKamajiSession?: number }).freelensCapiKamajiSession ?? null,
        );
      const tenantOf = async () => (await clusterDetails()).getByTestId("capi-details-tenant");

      // The frame shows the page of the Clusters with the details of kamaji-healthy, the details of the host closed
      // and no page of the Kamaji extension open, which a disable would send to the start page of the host
      // (SPEC-0028, H7). A mark in the frame tells a frame that was loaded again from one that was not.
      await openClusters();
      await navigateCluster(opened().frame, `${PAGE}?details=${encodeURIComponent(ADDRESS)}`);
      await (await tenantOf()).locator("a").waitFor(viewTimeout);
      expect(addressOf().kubeDetails).toBe("");
      await opened().frame.evaluate(() => {
        (globalThis as unknown as { freelensCapiKamajiSession?: number }).freelensCapiKamajiSession = 1;
      });

      await setExtensionEnabled(session, KAMAJI, false);

      const disabledAt = Date.now();

      expect(await extensionEnabled(session, KAMAJI)).toBe(false);
      frame = await openKindCluster(session);

      const text = await tenantOf();

      await until(
        "the row Tenant to turn to its text",
        async () => (await text.textContent())?.trim() === `Tenant${TENANT_NOT_ENABLED}`,
      );
      expect(await text.locator("a").count()).toBe(0);
      expect(await marked()).toBe(1);
      if (process.env.TEST_PLANT_TENANT_READ) {
        await opened().frame.evaluate(async (namespace) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "TenantControlPlane" && item.apiVersionWithGroup === "kamaji.clastix.io/v1alpha1",
          );

          if (!api) throw new Error("The host registered no API of the TenantControlPlanes");
          await api.list({ namespace });
        }, NAMESPACE);
      }
      // The Kamaji extension stays disabled for a while, in which a request of Kamaji would show.
      await new Promise((resolve) => setTimeout(resolve, DISABLED_FOR));

      const enabledAt = Date.now();

      await setExtensionEnabled(session, KAMAJI, true);
      frame = await openKindCluster(session);
      await (await tenantOf()).locator("a").waitFor(viewTimeout);
      expect(await marked()).toBe(1);

      // The condition of P16: nothing of kamaji.clastix.io is asked for from the disable to the enable, the store of
      // the page having left, and the Kamaji extension, its pages closed, asking for nothing (SPEC-0028, H10).
      const between = kamajiRequests(requestsBetween(recorder?.requests() ?? [], disabledAt, enabledAt));

      expect(requestLines(between)).toBe("");
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it("sends no request but a GET, a list or a watch, to the groups that the views read, kamaji.clastix.io among them, and none that reads a Secret, and leaves every object of the namespace at the version that it had or that a write of the session gave it (7; Safety)", async () => {
    // The planted read of the Secrets is a branch of this case, which it plants for, as the read of the
    // TenantControlPlanes is a branch of the case of step 6, so that a normal run registers no planted case and skips
    // nothing (SPEC-0007, P8).
    if (process.env.TEST_PLANT_SECRET_READ) {
      await opened().frame.evaluate(async (namespace) => {
        await globalThis.FreelensExtensionApi.Renderer?.K8sApi.secretsApi.list({ namespace });
      }, NAMESPACE);
    }

    const requests = recorder?.requests() ?? [];
    const writes = writesOfTheFrame(requests);
    const ofSecrets = secretRequests(requestsBetween(requests, safetyFrom));
    const after = versionsOfNamespace();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== (ownWrites.get(key) ?? version))
      .map(([key]) => key);
    const failed = [
      ...(writes.length === 0 ? [] : [`The frame sent requests other than a GET:\n${requestLines(writes)}`]),
      ...(ofSecrets.length === 0 ? [] : [`The frame read a Secret:\n${requestLines(ofSecrets)}`]),
      ...(changed.length === 0 ? [] : [`Objects of the namespace changed their version:\n${changed.join("\n")}`]),
    ];

    // The session did read the TenantControlPlanes through the frame, so the check read requests of their group, and
    // the versions are those of the objects of the set, its TenantControlPlane among them.
    expect(kamajiRequests(requests).length).toBeGreaterThan(0);
    expect([...after.keys()]).toContain(`TenantControlPlane/${NAMESPACE}/${NAME}`);
    console.log(`the check of Safety read ${requests.length} requests and ${after.size} objects`);
    expect(failed).toEqual([]);
  });
});
