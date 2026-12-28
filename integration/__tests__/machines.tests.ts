/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the Machines (SPEC-0008, "Tests", "In Freelens, on the definitions and the fixtures"), on the cluster
// of the definitions of Cluster API with the fixtures of every state, each state in its namespace, which the
// integration workflow applies with `pnpm e2e:fixtures:up all` less than 25 minutes before its end, again just before
// it in the full scope and once, before the step of the tests, in the short one: the rows of every set that holds
// Machines, in the default order, those of the sets that `machine-expectations.ts` writes by hand against it, and every
// row against what the model and the cells give its Machine on the objects read back through the scripts (`modelRows`
// of `machines-checks.ts`), whose Status carries times that the apply moved; the tooltips of the
// cells that cut or mark; the details of a Machine of `healthy`, `machine-without-node`, `provisioning` and
// `deleting`, and of the five Machines of the set of P9, `machine-states`; the filter of P2 from the details of a
// Cluster and back, removed by the mouse and by the keyboard, and told from a filter by namespace by two addresses
// that cross a namespace with the Cluster of another; the Infrastructure link to the details of the host and the
// Bootstrap button to the tree; the panel in the details of the host; the same Machine from the tree with the shared
// sections equal (P1); the details of a worker Machine of a namespace that the filter does not select, opened from the
// button of the details of its Cluster, through the stores of P7, with the control plane of its Cluster read, and what
// they show once the Machine is deleted; the focus and the keys of the page; and, last, the check of "Safety". The
// cases of the restricted identity are in `clusters-restricted.tests.ts`.
//
// It reaches the cluster through the scripts alone, with `openDefinitions`, which check the target before every
// request, and writes once: the case of P7 removes the finalizers of the worker of `deleting`, so that the API server
// lets the Machine go, and at its end, also when a check failed, applies the set of `deleting` again with the command
// of the scripts, `fixtures-up deleting`, after it released the lock that its session of the scripts holds; the
// versions that the apply gives the objects of that namespace are recorded as writes of the session. It never acts on
// the current context, and fails on any error of either process.
//
// Its check of "Safety" (SPEC-0008, "Safety"): every request of the frame to the groups that the views read is a GET,
// a list or a watch, and every object of the fixtures has the version that it had or that a write of the session gave
// it; no request reads a Secret, and none asks for a kind of Cluster API at `v1beta1`, from the moment at which the
// frame first showed the page of the Machines; and none asks for a KubeadmConfig while the frame shows the page of the
// Machines, the details of a Machine or the panel of a Machine in the details of the host (the tree, which reads them,
// is left out), in windows that open before the frame navigates to them, so that the lists of a mount are inside. Its
// planted runs: TEST_PLANT_WRITE patches a label of a Machine of `healthy` from the frame, which both checks of the
// writes see; TEST_PLANT_SECRET_READ lists the Secrets of the namespace of `healthy` from the frame;
// TEST_PLANT_V1BETA1_READ lists the Machines of that namespace at `v1beta1` from the frame;
// TEST_PLANT_KUBEADM_CONFIG_READ lists its KubeadmConfigs from the frame as the page of the Machines mounts, before the
// head of its list shows; TEST_PLANT_MODEL_ROW gives the model a copy of the objects read back with the Node of a
// Machine of `rolling-out` renamed, so that the first case fails on that row; and TEST_PLANT_FILTER_CROSSED opens the
// filter of P2 on the Cluster of the namespace of `healthy` where the case expects no Machine, as a filter by namespace
// alone would list them.
//
// The rows of step 1 hold while the fixtures are young, as those of the sessions of the Clusters and of the tree: the
// session fails at its start, saying so, when the Clusters of the fixtures were created more than 25 minutes before it.
// It fails at its start too when the profile holds the Kamaji extension.

import { execFileSync } from "node:child_process";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, fixtureResourcesOn, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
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
import { DEFAULT_ORDER, EXPECTED_MACHINES, EXPECTED_STATUSES, MACHINE_STATES } from "./machine-expectations";
import {
  certificatesProblems,
  comparableText,
  modelRowProblems,
  modelRows,
  orderProblems,
  ROW_KINDS,
  rowProblems,
  sharedSectionDifferences,
  stageProblems,
} from "./machines-checks";
import {
  MACHINE_COLUMNS,
  MACHINE_SECTIONS,
  MACHINES_PAGE,
  machineDetailsOf,
  machineDrawer,
  machineRow,
  machineRows,
  openMachinesPage,
  readSections,
  readStages,
  sectionTestId,
} from "./machines-page";
import {
  kubeadmConfigRequests,
  requestLines,
  requestsBetween,
  requestsWithin,
  secretRequests,
  v1beta1Requests,
} from "./request-checks";
import { writesOfTheFrame } from "./tree-checks";
import { TREE_CLUSTERS } from "./tree-expectations";
import { openTree, rendered, TREE_PAGE, titleOf, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession } from "./extension-helpers";
import type { ExpectedMachine } from "./machine-expectations";
import type { ReadCertificates } from "./machines-checks";

const viewTimeout = { timeout: 60 * 1000 };

// The size of the window of the session, as the sessions of the tree and of the overview have it.
const VIEWPORT = { width: 1280, height: 900 };

// The minutes after the apply of the fixtures within which the rows of step 1 hold.
const WINDOW_MINUTES = 25;

const repository = path.resolve(import.meta.dirname, "..", "..");
const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

// The label of a control plane Machine (SPEC-0008, fact 3).
const CONTROL_PLANE_LABEL = "cluster.x-k8s.io/control-plane";

// The resource of the Machines at v1beta2, as kubectl names it.
const MACHINES = "machines.v1beta2.cluster.x-k8s.io";

type Fields = Record<string, unknown>;

const fields = (value: unknown): Fields | undefined =>
  typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : undefined;

const listOf = (value: unknown): unknown[] => (Array.isArray(value) ? value : []);

// The namespace of a state.
function namespaceOf(state: string): string {
  const found = states.find((each) => each.name === state);

  if (found === undefined) throw new Error(`No state ${state}`);
  return found.namespace;
}

// The Machines of a state, from the files of its set.
function machinesOf(state: string): KubeObject[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state)).filter((object) => object.kind === "Machine");
}

function machineOf(state: string, name: string): KubeObject {
  const found = machinesOf(state).find((machine) => machine.metadata.name === name);

  if (found === undefined) throw new Error(`No Machine ${name} in the files of ${state}`);
  return found;
}

// The file of a Machine as the cases of the details compare their Node, their Versions and their drain with it. The
// planted run of those comparisons, TEST_PLANT_DETAILS_FILE: a copy of the file with its Node renamed, another version
// and a Pod more in the message of its `Deleting`, so that each comparison fails with the words that the details show.
function comparedFile(machine: KubeObject): KubeObject {
  if (!process.env.TEST_PLANT_DETAILS_FILE) return machine;

  const copy = structuredClone(machine);
  const status = fields(copy.status);
  const node = fields(status?.nodeRef);
  const spec = fields(copy.spec);

  if (node !== undefined) node.name = "planted-node";
  if (spec !== undefined) spec.version = "v0.0.0-planted";
  for (const condition of listOf(status?.conditions).map(fields)) {
    if (condition?.type === "Deleting" && typeof condition.message === "string") {
      condition.message = `${condition.message}\n* Pod default/planted-0: planted`;
    }
  }
  return copy;
}

function expectedOf(state: string, name: string): ExpectedMachine {
  const found = EXPECTED_MACHINES[state]?.find((machine) => machine.name === name);

  if (found === undefined) throw new Error(`No expectation of the Machine ${name} of ${state}`);
  return found;
}

// The condition of a type of a Machine of the files.
function conditionOf(machine: KubeObject, type: string): Fields | undefined {
  return listOf(fields(machine.status)?.conditions)
    .map(fields)
    .find((condition) => condition?.type === type);
}

// The sections that the details of a Machine show, from its file, by the rules of "The details" (SPEC-0008): the
// Status, the section Place, the Node and the Versions always; the certificates on a control plane Machine alone (P5;
// fact 8); the deletion on a Machine that is deleting (P6); the bootstrap object and the infrastructure machine when the
// Machine names them, or the name of a data Secret (P8); the readiness gates and the taints when the spec lists some;
// and the conditions when the status writes some. The section Place is left to the place of the node in the tree.
function sectionsOf(machine: KubeObject, place = true): string[] {
  const spec = fields(machine.spec);
  const bootstrap = fields(spec?.bootstrap);
  const shown: Record<string, boolean> = {
    status: true,
    place,
    node: true,
    versions: true,
    certificates: machine.metadata.labels?.[CONTROL_PLANE_LABEL] !== undefined,
    deletion: machine.metadata.deletionTimestamp !== undefined,
    bootstrap: bootstrap?.configRef !== undefined || bootstrap?.dataSecretName !== undefined,
    infrastructure: spec?.infrastructureRef !== undefined,
    gates: listOf(spec?.readinessGates).length > 0,
    taints: listOf(spec?.taints).length > 0,
    conditions: listOf(fields(machine.status)?.conditions).length > 0,
  };

  return MACHINE_SECTIONS.filter((section) => shown[section]);
}

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the Machines: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const reachable = await appReady({ cluster: true, namespace: namespaceOf("healthy") });
let definitions = reachable ? await open() : undefined;

describe.skipIf(definitions === undefined)("the page of the Machines", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of the Secrets and of v1beta1: the first time that the frame
  // showed the page of the Machines.
  let safetyFrom = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows the page of the Machines, the details of a Machine over it, or the panel of a
  // Machine in the details of the host, and no other page: the requests for a KubeadmConfig are read in them.
  const machineWindows: { from: number; to?: number }[] = [];
  let before: Map<string, string> | undefined;
  // The version that each write of the session itself gave an object, by kind, namespace and name.
  const ownWrites = new Map<string, string>();
  // What the session wrote and did not undo yet, by what it is, with how to undo it, which its end runs.
  const pending = new Map<string, () => void | Promise<void>>();

  function scripts(): DefinitionsSession {
    if (definitions === undefined)
      throw new Error("The session of the scripts on the cluster of the definitions is closed");
    return definitions;
  }

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // A window of the check of the KubeadmConfigs opens before the frame goes to the page of the Machines, to the details
  // of a Machine or to the panel of a Machine, so that the lists that a view sends as it mounts, those of the stores of
  // P7 among them, are in it, and closes before the session takes the frame to another page. The frame leaves a page
  // that reads no KubeadmConfig: of the views of the extension the tree alone reads them
  // (`src/renderer/reads/cluster-namespace-read.ts`). After one Back from the tree, which the session cannot make from
  // another page, the window opens at the first moment at which the address is that of the page again.
  function showsMachines() {
    if (machineWindows.at(-1)?.to === undefined && machineWindows.length > 0) return;
    machineWindows.push({ from: Date.now() });
  }

  function leavesMachines() {
    const last = machineWindows.at(-1);

    if (last !== undefined && last.to === undefined) last.to = Date.now();
  }

  // The pages that send no request for a KubeadmConfig, from which a window opens before the frame leaves them: the page
  // of the Machines, the page of the Clusters, with its details, and the list of the host for the Machines.
  function readsNoKubeadmConfig(page: string): boolean {
    return (
      page === extensionPageAddress(MACHINES_PAGE) ||
      page === extensionPageAddress("clusters") ||
      page.endsWith("/crd/cluster.x-k8s.io/machines")
    );
  }

  // The page of the Clusters, which reads no KubeadmConfig, shown in the place of a page that may read them: the tree,
  // or the page that the host restored as the cluster opened. A request of the page that the frame left is then sent
  // before the window that opens after it.
  async function throughTheClusters() {
    const { frame } = opened();

    leavesMachines();
    await navigateCluster(frame, extensionPageAddress("clusters"));
    await until(
      "the page of the Clusters to show in the place of a page that may read the KubeadmConfigs, with no tree left",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0,
    );
  }

  // The page of the Machines, by its address, in a window of the check of the KubeadmConfigs that opens before the
  // frame navigates. `navigated` runs once the frame has the address, while the page mounts.
  async function machinesPage(
    params: { cluster?: string; details?: string } = {},
    options: { navigated?: () => Promise<void> } = {},
  ): Promise<Locator> {
    if (!readsNoKubeadmConfig(addressOf().page)) await throughTheClusters();
    showsMachines();
    return openMachinesPage(opened().frame, params, options);
  }

  // Another page of the frame, at its address: the window of the check of the KubeadmConfigs closes first.
  async function elsewhere(address: string) {
    leavesMachines();
    await navigateCluster(opened().frame, address);
  }

  // The version of every object of the fixtures, by kind, namespace and name, one object a line.
  function versionsOfFixtures(): Map<string, string> {
    const listed = scripts().kubectl([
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

  // The address of the frame: its path and the parameters that the pages read.
  function addressOf(): { page: string; cluster: string; details: string; kubeDetails: string } {
    const url = new URL(opened().frame.url());

    return {
      page: url.pathname,
      cluster: url.searchParams.get("cluster") ?? "",
      details: url.searchParams.get("details") ?? "",
      kubeDetails: url.searchParams.get("kube-details") ?? "",
    };
  }

  // One Back in the history of the frame, which the router of the host follows on its `popstate` event.
  async function back() {
    await opened().frame.evaluate(() => history.back());
  }

  // The lines of the tooltip that a hover of an element shows, once it is visible, from its text, each line of the
  // text a line; the pointer leaves the frame first, so that the tooltip of a hover before it is gone.
  async function tooltipLines(target: Locator): Promise<string[]> {
    const { session, frame } = opened();

    await session.window.mouse.move(5, 5);
    await until(
      "the tooltip of the hover before to go",
      async () => (await frame.locator('[role="tooltip"].visible').count()) === 0,
    );
    await target.hover();

    const tooltip = frame.locator('[role="tooltip"].visible');

    await tooltip.waitFor(viewTimeout);
    return ((await tooltip.textContent()) ?? "")
      .split("\n")
      .map((line) => line.trim())
      .filter((line) => line !== "");
  }

  // The sections of the details of the host, in their order on the page, by the first element of each: the metadata
  // of the host, the panel of the extension, the custom resource section of the host and its events (SPEC-0004, P16).
  function hostSections(): Promise<string[]> {
    return opened().frame.evaluate(() => {
      const content = document.querySelector(".KubeObjectDetails .drawer-content");
      const items = [...(content?.querySelectorAll(".DrawerItem") ?? [])];
      const titles = [...(content?.querySelectorAll(".DrawerTitle") ?? [])];
      const sections: [string, Element | null | undefined][] = [
        ["metadata", items.find((item) => item.querySelector(":scope > .name")?.textContent === "Created")],
        ["panel", content?.querySelector('[data-testid="capi-machine-details-view"]')],
        ["custom resource", content?.querySelector(".CustomResourceDetails")],
        ["events", titles.find((title) => title.textContent?.trim() === "Events")],
      ];

      return sections
        .filter((entry): entry is [string, Element] => entry[1] instanceof Element)
        .sort(([, one], [, other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map(([name]) => name);
    });
  }

  // The drawer that shows at the middle of the details of a Machine: theirs, or those of the host over them.
  function drawerOnTop(): Promise<string> {
    return opened().frame.evaluate(() => {
      const own = document.querySelector('[data-testid="capi-machine-details"]');

      if (!own) return "none";

      const box = own.getBoundingClientRect();
      const shown = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest(".Drawer");

      if (shown === own) return "extension";
      return shown?.classList.contains("KubeObjectDetails") ? "host" : "other";
    });
  }

  // The details of a Machine, once they show it with no spinner: every read of its view has ended, so that what the
  // session reads of its sections is what they keep showing.
  async function settledDetailsOf(name: string): Promise<Locator> {
    const view = await machineDetailsOf(opened().frame, name);

    await until(
      `the details of the Machine ${name} to show no spinner`,
      async () => (await view.locator(".Spinner").count()) === 0,
    );
    return view;
  }

  // The details of a Machine on the page of the Machines, opened by their address.
  async function detailsByAddress(namespace: string, name: string): Promise<Locator> {
    await machinesPage({ details: `${namespace}/${name}` });
    return settledDetailsOf(name);
  }

  // The certificates of the details as they read: the tone and the words of the time left, and the threshold.
  async function certificatesOf(view: Locator): Promise<ReadCertificates | undefined> {
    const section = view.getByTestId(sectionTestId("certificates"));

    if ((await section.count()) === 0) return undefined;
    return section.evaluate((element) => {
      const left = element.querySelector<HTMLElement>('[data-testid="capi-machine-certificates-left"]');
      const threshold = element.querySelector('[data-testid="capi-machine-certificates-threshold"] .value');

      return {
        tone: left?.dataset.tone ?? "",
        left: left?.dataset.word ?? (left?.textContent ?? "").trim(),
        threshold: (threshold?.textContent ?? "").trim(),
      };
    });
  }

  // The lines of the Pods that hold a drain, nested in the message of the stage of the drain: each line of the
  // message, without the lines under it, that names a Pod.
  function podLinesOf(view: Locator): Promise<string[]> {
    return view
      .getByTestId("capi-machine-stage")
      .filter({ has: opened().frame.locator('[data-testid="capi-machine-stage-state"][data-stage="drain"]') })
      .evaluateAll((stages) =>
        stages.flatMap((stage) =>
          [...stage.querySelectorAll("li")].map((line) => {
            const copy = line.cloneNode(true) as HTMLElement;

            for (const nested of copy.querySelectorAll("ul")) nested.remove();
            return (copy.textContent ?? "").trim();
          }),
        ),
      )
      .then((lines) => lines.filter((line) => /^(?:\* )?Pod \S+\/\S+:/.test(line)));
  }

  // What differs between the sections that a view of a Machine shows and those that its file gives it.
  async function sectionProblems(view: Locator, machine: KubeObject, place = true): Promise<string[]> {
    const shown = Object.keys(await readSections(view));
    const expected = sectionsOf(machine, place);

    return shown.join(", ") === expected.join(", ")
      ? []
      : [`${machine.metadata.name}: the sections ${shown.join(", ")}, expected ${expected.join(", ")}`];
  }

  // The objects that the rows of the page read, as the cluster holds them: every kind of `ROW_KINDS`, read back through
  // the scripts in one request, those of the namespaces of the fixtures alone.
  function rowObjects(): KubeObject[] {
    const listed = JSON.parse(
      scripts().kubectl(["get", Object.values(ROW_KINDS).join(","), "--all-namespaces", "--output", "json"]),
    ) as { items?: KubeObject[] };

    return (listed.items ?? []).filter((object) => namespaces.includes(object.metadata.namespace ?? ""));
  }

  // The planted run of the rows that the model gives, TEST_PLANT_MODEL_ROW: the objects read back with the Node of a
  // Machine of `rolling-out` renamed and the message of its `Ready` changed, in a copy that never reaches the cluster,
  // so that the row of the page differs from the row that the model gives that copy, and the case fails with the two
  // names of the Node and the two Statuses.
  function withPlantedNode(objects: readonly KubeObject[]): KubeObject[] {
    const namespace = namespaceOf("rolling-out");
    const target = objects.find(
      (object) =>
        object.kind === "Machine" &&
        object.metadata.namespace === namespace &&
        fields(fields(object.status)?.nodeRef)?.name !== undefined,
    );

    if (target === undefined) throw new Error("No Machine of rolling-out with a Node to plant on");
    console.log(
      `TEST_PLANT_MODEL_ROW: the model reads the Machine ${target.metadata.name} with the Node planted-node and the message "planted status" of Ready`,
    );
    return objects.map((object) =>
      object === target
        ? {
            ...object,
            status: {
              ...object.status,
              nodeRef: { ...fields(object.status?.nodeRef), name: "planted-node" },
              conditions: listOf(object.status?.conditions).map((condition) =>
                fields(condition)?.type === "Ready" ? { ...fields(condition), message: "planted status" } : condition,
              ),
            },
          }
        : object,
    );
  }

  beforeAll(async () => {
    const created = Date.parse(
      scripts()
        .kubectl([
          "get",
          "clusters.v1beta2.cluster.x-k8s.io",
          TREE_CLUSTERS.healthy,
          "--namespace",
          namespaceOf("healthy"),
          "--output",
          "jsonpath={.metadata.creationTimestamp}",
        ])
        .trim(),
    );
    const minutes = (Date.now() - created) / 60000;

    if (!(minutes <= WINDOW_MINUTES)) {
      throw new Error(
        `The fixtures were applied ${Math.round(minutes)} minutes ago: the rows of step 1 hold for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
      );
    }
    before = versionsOfFixtures();
    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    await installExtension(session);
    // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    // The window of the checks of the Secrets and of v1beta1 starts once the frame shows the page of the Machines: as a
    // cluster opens, the host restores the last page that the frame showed, whose requests are its own. The frame
    // leaves that page for the page of the Clusters before the filter changes, so that no load that the change starts
    // on a page that reads the KubeadmConfigs runs into the first window of their check.
    await throughTheClusters();
    await selectNamespaces(frame, namespaces);
    await machinesPage();
    safetyFrom = Date.now();
  }, 300 * 1000);

  afterAll(async () => {
    // Every step of the end runs whatever failed before it: the writes that a case could not undo are undone, the
    // cluster disconnected and the connection closed; what failed is thrown once the end is done.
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

    leavesMachines();
    recorder?.stop();
    for (const [what, undo] of pending) {
      await attempt(async () => {
        console.log(`the end of the session undoes ${what}`);
        await undo();
      }, undefined);
    }
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => definitions?.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) {
      throw new Error(
        `${failed.length === 1 ? "A check" : `${failed.length} checks`} at the end of the session failed:\n\n${failed.join("\n\n")}`,
      );
    }
  }, 600 * 1000);

  it(
    "lists every Machine of the fixtures, the namespaces of every state selected, in the default order, each row with its Cluster, Role, Node, Version, Activity, Condition and Status (1; P3, P4)",
    async () => {
      const { frame } = opened();

      await selectNamespaces(frame, namespaces);

      const page = await machinesPage();
      const titles = (await page.getByTestId("capi-machines-head").allTextContents()).map((title) => title.trim());

      expect(titles, "the titles of the columns").toEqual([...MACHINE_COLUMNS]);

      // The objects of the rows as the cluster holds them, read back through the scripts before the rows, and the two
      // moments between which the session read the rows.
      const objects = rowObjects();
      const from = Date.now();
      const rows = await machineRows(page);
      const to = Date.now();
      const problems = orderProblems(
        rows.map((row) => `${row.namespace}/${row.name}`),
        DEFAULT_ORDER,
      );

      console.log(`the list read ${rows.length} rows`);

      // The rows of the sets that `machine-expectations.ts` writes by hand, against it.
      for (const [state, expected] of Object.entries(EXPECTED_MACHINES)) {
        for (const machine of expected) {
          const read = rows.find((row) => row.namespace === namespaceOf(state) && row.name === machine.name);

          if (read === undefined) {
            problems.push(`${state}: the Machine ${machine.name} is not listed`);
            continue;
          }
          // With its Status, which the expectations write by hand apart from the rows.
          const status = EXPECTED_STATUSES[state]?.[machine.name];

          if (status === undefined) problems.push(`${machine.name}: machine-expectations.ts gives no Status`);
          problems.push(...rowProblems(read, { ...machine, status }));
          if (!read.clusterIsLink) problems.push(`${machine.name}: the Cluster ${read.cluster} is not a link`);
        }
      }

      // Every row, of every set that holds Machines: its Node with the mark Gone, its Version with its mark, the word
      // of its Condition, its activities and its Status, against what the model and the cells give its Machine on the
      // objects read back (`modelRows`), at either of the two moments around the read of the rows, since a threshold may
      // move a word between them; the Status carries times that the apply moved, so no file gives it.
      const given = process.env.TEST_PLANT_MODEL_ROW ? withPlantedNode(objects) : objects;
      const [first, second] = [from, to].map((now) => modelRows(given, now));
      const compared = new Set<string>();

      for (const { namespace, expected } of first) {
        const read = rows.find((row) => row.namespace === namespace && row.name === expected.name);
        const later = second.find((row) => row.namespace === namespace && row.expected.name === expected.name);

        if (read === undefined) {
          problems.push(`${namespace}/${expected.name}: the cluster holds the Machine and the list does not show it`);
          continue;
        }
        compared.add(namespace);
        problems.push(
          ...modelRowProblems(read, [expected, ...(later === undefined ? [] : [later.expected])]).map(
            (problem) => `${namespace}: against the model on the object read back, ${problem}`,
          ),
        );
      }
      for (const row of rows) {
        if (!first.some(({ namespace, expected }) => namespace === row.namespace && expected.name === row.name)) {
          problems.push(`${row.namespace}/${row.name}: listed, and the cluster holds no such Machine`);
        }
      }
      console.log(
        `compared ${first.length} rows of ${compared.size} namespaces with the model and the cells on the objects read back`,
      );

      // Every row: its Cluster, `spec.clusterName`, and its Role, from the label of the control plane (fact 3), as the
      // Machines read back through the scripts write them, with no code of the views.
      for (const machine of objects.filter((object) => object.kind === "Machine")) {
        const { namespace, name } = machine.metadata;
        const read = rows.find((row) => row.namespace === namespace && row.name === name);
        const cluster = String(fields(machine.spec)?.clusterName ?? "");
        const role = machine.metadata.labels?.[CONTROL_PLANE_LABEL] !== undefined ? "Control plane" : "Worker";

        if (read === undefined) continue;
        if (read.cluster !== cluster)
          problems.push(`${namespace}/${name}: the Cluster ${read.cluster}, expected ${cluster}`);
        if (read.role !== role) problems.push(`${namespace}/${name}: the Role ${read.role}, expected ${role}`);
      }

      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it("shows in the tooltips what the cells cut or mark: no Node, Gone, the two versions, the stage of a deletion (1; P4)", async () => {
    const { frame } = opened();
    const without = "freelens-capi-without-node-without-node-h5zrd";
    const deleting = EXPECTED_MACHINES.deleting?.find((machine) => machine.condition === "N/A")?.name ?? "";
    const drainingReason = String(
      conditionOf(machineOf(MACHINE_STATES.state, MACHINE_STATES.machines.draining), "Deleting")?.reason,
    );
    const deletingReason = String(conditionOf(machineOf("deleting", deleting), "Deleting")?.reason);

    await selectNamespaces(frame, [
      namespaceOf("machine-without-node"),
      namespaceOf("deleting"),
      MACHINE_STATES.namespace,
    ]);

    const page = await machinesPage();
    const problems: string[] = [];
    const lines = async (name: string, testId: string) =>
      tooltipLines((await machineRow(page, name)).getByTestId(testId).first());

    const noNode = await lines(without, "capi-machine-node");

    if (!/^No Node: /.test(noNode[0] ?? "")) {
      problems.push(
        `the Node of ${without}: the tooltip ${JSON.stringify(noNode)}, expected a first line "No Node: ..."`,
      );
    }

    const gone = await lines(MACHINE_STATES.machines.nodeGone, "capi-machine-node");

    if (gone[0] !== "Gone: NodeHealthy is False, NodeDeleted.") {
      problems.push(
        `the Node of ${MACHINE_STATES.machines.nodeGone}: the tooltip ${JSON.stringify(gone)}, expected a first line "Gone: NodeHealthy is False, NodeDeleted."`,
      );
    }

    const versions = await lines(MACHINE_STATES.machines.outdated, "capi-machine-version");

    if (
      versions[0] !== "Wanted: v1.37.0" ||
      versions[1] !== "Reported: v1.36.4" ||
      !/^Updating: /.test(versions[2] ?? "")
    ) {
      problems.push(
        `the Version of ${MACHINE_STATES.machines.outdated}: the tooltip ${JSON.stringify(versions)}, expected "Wanted: v1.37.0", "Reported: v1.36.4" and "Updating: ..."`,
      );
    }

    for (const [name, reason] of [
      [MACHINE_STATES.machines.draining, drainingReason],
      [deleting, deletingReason],
    ] as const) {
      const condition = await lines(name, "capi-machine-health");
      const wanted = `No health: the Machine is deleting, at the stage ${reason}`;

      if (condition.join(" ") !== wanted) {
        problems.push(
          `the Condition of ${name}: the tooltip ${JSON.stringify(condition)}, expected ${JSON.stringify(wanted)}`,
        );
      }
    }

    expect(problems).toEqual([]);
    expect(await opened().session.errors()).toEqual([]);
  });

  it(
    "opens the details of a Machine of healthy, of machine-without-node, of provisioning and of deleting with its stages, each section there or left out (2; P5, P6)",
    async () => {
      const { frame } = opened();
      const opens = [
        ["healthy", "freelens-capi-healthy-d2lgq-zqlcx"],
        ["machine-without-node", "freelens-capi-without-node-without-node-h5zrd"],
        ["provisioning", "freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp"],
        ["deleting", "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw"],
      ] as const;
      const problems: string[] = [];

      await selectNamespaces(
        frame,
        opens.map(([state]) => namespaceOf(state)),
      );
      for (const [state, name] of opens) {
        const view = await detailsByAddress(namespaceOf(state), name);
        const machine = machineOf(state, name);

        problems.push(...(await sectionProblems(view, machine)));

        // What the Node and the Versions sections say, against the file of the Machine: the name of its Node, or, of a
        // Machine that has none, as both of provisioning and that of machine-without-node, that it has none; and the
        // version that its spec asks for.
        const sections = await readSections(view);
        const file = comparedFile(machine);
        const node = fields(fields(file.status)?.nodeRef)?.name;
        const wanted = String(fields(file.spec)?.version ?? "");

        if (node === undefined) {
          if ((await view.getByTestId("capi-machine-node-none").count()) !== 1) {
            problems.push(
              `${name}: the Node section reads ${JSON.stringify(sections.node)}, expected it to say that the Machine has no Node`,
            );
          }
        } else if (
          !(await view.getByTestId("capi-machine-node-name").allTextContents()).join(" ").includes(String(node))
        ) {
          problems.push(
            `${name}: the Node section reads ${JSON.stringify(sections.node)}, expected the Node ${String(node)} of its file`,
          );
        }
        if (wanted === "" || !(sections.versions ?? "").includes(wanted)) {
          problems.push(
            `${name}: the Versions section reads ${JSON.stringify(sections.versions)}, expected the version ${JSON.stringify(wanted)} of its file`,
          );
        }
        if (state === "healthy") {
          // The control plane that owns the Machine is a button that opens its details on the page of the control
          // planes (SPEC-0011, P11), in the metadata and in the section Place.
          const owner = `control-plane:controlplane.cluster.x-k8s.io/KubeadmControlPlane/${namespaceOf(state)}/${TREE_CLUSTERS.healthy}-d2lgq`;

          for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
            await view.getByTestId(testId).locator(`[data-capi-opens="${owner}"]`).waitFor(viewTimeout);
          }
        }
        if (state === "deleting") {
          const expected = expectedOf(state, name).stages;

          if (expected === undefined) problems.push(`${name}: machine-expectations.ts gives no stages`);
          else
            problems.push(...stageProblems(await readStages(view), expected).map((problem) => `${name}: ${problem}`));
          if ((await view.getByTestId(sectionTestId("deletion")).locator(".Spinner").count()) !== 0) {
            problems.push(`${name}: the Deletion section still shows a spinner`);
          }
        }
      }

      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the details of the five Machines of machine-states: the two versions, the Node gone, the certificates within the threshold and expired, the drain in progress with its two Pods (2; P4 to P6, P9)",
    async () => {
      const { frame } = opened();
      const { namespace, machines } = MACHINE_STATES;
      const problems: string[] = [];

      await selectNamespaces(frame, [namespace]);
      for (const name of Object.values(machines)) {
        const view = await detailsByAddress(namespace, name);
        const expected = expectedOf(MACHINE_STATES.state, name);
        const versions = view.getByTestId(sectionTestId("versions"));
        const mark = await versions
          .getByTestId("capi-machine-version-mark")
          .evaluateAll((marks) => marks.map((each) => each.getAttribute("data-word") ?? ""));

        problems.push(...(await sectionProblems(view, machineOf(MACHINE_STATES.state, name))));
        if ((mark[0] ?? undefined) !== expected.version.mark) {
          problems.push(
            `${name}: the mark of the Versions reads ${JSON.stringify(mark)}, expected ${expected.version.mark ?? "none"}`,
          );
        }
        if (expected.certificates !== undefined) {
          problems.push(...certificatesProblems(name, await certificatesOf(view), expected.certificates));
        }
        if (name === machines.certificatesSoon || name === machines.certificatesExpired) {
          if (expected.certificates === undefined)
            problems.push(`${name}: machine-expectations.ts gives no certificates`);
        }
        if (name === machines.outdated) {
          const wanted = (
            await view.getByTestId("capi-machine-version-wanted").locator(".value").textContent()
          )?.trim();
          const reported = await view
            .getByTestId("capi-machine-version-reported")
            .locator(".value span")
            .evaluateAll((spans) =>
              spans
                .filter(
                  (span) => span.closest("[data-testid]")?.getAttribute("data-testid") !== "capi-machine-version-mark",
                )
                .map((span) => (span.textContent ?? "").trim()),
            );

          if (wanted !== "v1.37.0" || !reported.includes("v1.36.4")) {
            problems.push(
              `${name}: the Versions read wanted ${String(wanted)}, reported ${JSON.stringify(reported)}, expected v1.37.0 and v1.36.4`,
            );
          }
        }
        if (name === machines.nodeGone && (await view.getByTestId("capi-machine-node-gone").count()) !== 1) {
          problems.push(`${name}: the Node section has no mark Gone`);
        }
        if (name === machines.draining) {
          if (expected.stages === undefined) {
            problems.push(`${name}: machine-expectations.ts gives no stages`);
          } else {
            problems.push(
              ...stageProblems(await readStages(view), expected.stages).map((problem) => `${name}: ${problem}`),
            );
          }

          const pods = await podLinesOf(view);
          // The Pods that the message of `Deleting` of the file of the Machine names, each `<namespace>/<name>`.
          const named = [
            ...new Set(
              [
                ...String(
                  conditionOf(comparedFile(machineOf(MACHINE_STATES.state, name)), "Deleting")?.message ?? "",
                ).matchAll(/Pod (\S+\/[^\s:]+):/g),
              ].map((match) => match[1] ?? ""),
            ),
          ];

          if (expected.drainLines === undefined)
            problems.push(`${name}: machine-expectations.ts gives no lines of the drain`);
          else if (pods.length !== expected.drainLines || named.length !== expected.drainLines) {
            problems.push(
              `${name}: the drain reads ${pods.length} lines of Pods, and its file names ${named.length} Pods, expected ${expected.drainLines} of each: ${JSON.stringify(pods)}`,
            );
          }
          for (const pod of named) {
            if (!pods.some((line) => line.includes(`Pod ${pod}:`))) {
              problems.push(`${name}: no line of the drain names the Pod ${pod} of its file: ${JSON.stringify(pods)}`);
            }
          }
        }
      }

      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "filters by the Cluster from the link of the Machines of the details of a Cluster, shows the chip, goes Back, and removes the chip by the mouse, by Enter and by Space, each an entry of the history (3; P2)",
    async () => {
      const { frame } = opened();
      const { namespace, cluster } = MACHINE_STATES;
      const address = `${namespace}/${cluster}`;
      const clusters = extensionPageAddress("clusters");
      const own = EXPECTED_MACHINES[MACHINE_STATES.state]?.map((machine) => machine.name) ?? [];
      const chip = frame.getByTestId("capi-machines-cluster-chip");
      const page = frame.getByTestId("capi-machines-page");
      const shownNames = async () =>
        (await page.getByTestId("capi-machine-name").allTextContents()).map((name) => name.trim());
      const filtered = () =>
        until(`the list to show the ${own.length} Machines of ${cluster} alone`, async () => {
          const names = await shownNames();

          return names.length === own.length && own.every((name) => names.includes(name));
        });

      await selectNamespaces(frame, [namespace, namespaceOf("healthy")]);
      await elsewhere(`${clusters}?details=${encodeURIComponent(address)}`);

      const clusterDrawer = frame.getByTestId("capi-cluster-details");

      await until(
        `the details of the Cluster ${cluster}`,
        async () => (await titleOf(clusterDrawer)) === `Cluster: ${cluster}`,
      );

      const link = clusterDrawer.getByTestId("capi-details-workers-machines-link");

      await link.waitFor(viewTimeout);
      expect(await link.getAttribute("data-capi-opens")).toBe(`machines:${address}`);
      // The row of the control plane carries a link of its own, to the Machines of the object that the Cluster names,
      // by the filter by owner, and each says in its accessible name how many it counts and what it opens (SPEC-0008,
      // "Notes and deviations").
      // With TEST_PLANT_LINK_TARGET the session writes another target on that link in the page, and the comparison
      // fails with it.
      if (process.env.TEST_PLANT_LINK_TARGET) {
        await clusterDrawer
          .getByTestId("capi-details-control-plane-machines-link")
          .evaluate((control) => control.setAttribute("data-capi-opens", "machines:planted/planted"));
      }
      expect(
        await clusterDrawer.getByTestId("capi-details-control-plane-machines-link").getAttribute("data-capi-opens"),
        "what the link of the Machines of the control plane opens",
      ).toBe(`owner:controlplane.cluster.x-k8s.io/KubeadmControlPlane/${address}-x7k2p`);
      expect(await link.getAttribute("aria-label")).toBe(
        `${await link.textContent()}: Open the Machines of Cluster ${cluster}, those of its control plane included`,
      );

      const ofControlPlane = clusterDrawer.getByTestId("capi-details-control-plane-machines-link");

      expect(await ofControlPlane.getAttribute("aria-label")).toBe(
        `${await ofControlPlane.textContent()}: Open the Machines of KubeadmControlPlane ${cluster}-x7k2p`,
      );

      const before = addressOf();

      // The window of the check of the KubeadmConfigs opens before the click: the details of a Cluster read none.
      showsMachines();
      await link.click();
      await until("the page of the Machines with the filter by the Cluster", async () => {
        const now = addressOf();

        return now.page === extensionPageAddress(MACHINES_PAGE) && now.cluster === address;
      });
      console.log(`the address before the link: ${JSON.stringify(before)}; after it: ${JSON.stringify(addressOf())}`);
      await chip.waitFor(viewTimeout);
      expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${cluster}`);
      await filtered();

      // Back to the details of the Cluster, by the address of the frame.
      leavesMachines();
      await back();
      await until("the address of the frame to be that of the details of the Cluster again", async () => {
        const now = addressOf();

        return now.page === before.page && now.details === before.details;
      });
      console.log(`the address after Back: ${JSON.stringify(addressOf())}`);

      // The chip, removed three ways, each an entry of the history, and the filter back with one Back.
      const removals = [
        { by: "the mouse", remove: () => chip.click() },
        {
          by: "Enter",
          remove: async () => {
            await chip.focus();
            await frame.page().keyboard.press("Enter");
          },
        },
        {
          by: "Space",
          remove: async () => {
            await chip.focus();
            await frame.page().keyboard.press("Space");
          },
        },
      ];

      await machinesPage({ cluster: address });
      await chip.waitFor(viewTimeout);
      await filtered();
      for (const { by, remove } of removals) {
        await remove();
        await chip.waitFor({ state: "detached", ...viewTimeout });
        await until(
          `the address of the frame to have no filter after a removal by ${by}`,
          async () => addressOf().cluster === "",
        );
        await until(`the list to show Machines of another Cluster after a removal by ${by}`, async () => {
          const names = await shownNames();

          return names.some((name) => !own.includes(name));
        });
        if (by !== "the mouse") {
          // The chip held the focus: the search of the layout, the control after it in the header, takes it.
          const focused = await frame.evaluate(() =>
            document.activeElement instanceof HTMLInputElement ? document.activeElement.placeholder : null,
          );

          expect(focused ?? "", `the focus after a removal by ${by}`).toMatch(/^Search/);
        }
        // One Back brings the filter back: the removal was an entry of the history of the frame, not a replacement.
        await back();
        await until(
          `the filter back after one Back from a removal by ${by}`,
          async () => addressOf().cluster === address,
        );
        await chip.waitFor(viewTimeout);
        await filtered();
      }

      // The filter is by Cluster, never by namespace alone or by name alone: both namespaces are read, each holds one
      // Cluster, and an address that crosses the namespace of one with the name of the Cluster of the other lists no
      // Machine and says so, where a filter by namespace would list the Machines of that namespace and a filter by
      // name those of that Cluster. With TEST_PLANT_FILTER_CROSSED the first address names the Cluster of its own
      // namespace, as a filter by namespace alone would read it, and the check fails with the rows that it lists.
      const healthy = { namespace: namespaceOf("healthy"), cluster: TREE_CLUSTERS.healthy };
      const crossed = [
        {
          namespace: healthy.namespace,
          name: process.env.TEST_PLANT_FILTER_CROSSED ? healthy.cluster : cluster,
          wanted: cluster,
        },
        { namespace, name: healthy.cluster, wanted: healthy.cluster },
      ];

      for (const cross of crossed) {
        const crossedPage = await machinesPage({ cluster: `${cross.namespace}/${cross.name}` });
        const wanted = { rows: [] as string[], words: [`No Machines of ${cross.wanted} in ${cross.namespace}`] };
        const empty = crossedPage.getByTestId("capi-machines-empty");
        let shown = { rows: ["nothing read yet"], words: [] as string[] };

        // The page keeps its mount, and shows the rows of the address before until it renders this one: the session
        // waits for the words of this address, twenty seconds at most, and then compares what the page last showed,
        // so that a page that lists Machines here fails with their names.
        await until(
          `the page at cluster=${cross.namespace}/${cross.name} to list no Machine and to say "${wanted.words[0]}"`,
          async () => {
            shown = { rows: await shownNames(), words: (await empty.allTextContents()).map((text) => text.trim()) };
            return JSON.stringify(shown) === JSON.stringify(wanted);
          },
          20 * 1000,
        ).catch(() => undefined);
        expect(
          shown,
          `what the page lists at cluster=${cross.namespace}/${cross.name}, a namespace that holds Machines and the name of a Cluster of another namespace`,
        ).toEqual(wanted);
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the details of the host of the DevMachine of a Machine of healthy from its Infrastructure link, and the tree of its Cluster at the node of its KubeadmConfig from its Bootstrap button, and back (4; P8)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("healthy");
      const name = "freelens-capi-healthy-d2lgq-zqlcx";
      const machine = machineOf("healthy", name);
      const infrastructure = fields(fields(machine.spec)?.infrastructureRef);
      const bootstrap = fields(fields(fields(machine.spec)?.bootstrap)?.configRef);
      const hostDetails = frame.locator(".KubeObjectDetails");

      await selectNamespaces(frame, [namespace]);

      const view = await detailsByAddress(namespace, name);
      const link = view.getByTestId("capi-machine-infrastructure-reference").locator("a");

      // The link opens the details of the host of the DevMachine over those of the Machine, which the address keeps.
      await link.click();
      await until(
        `the details of the host of ${String(infrastructure?.kind)} ${String(infrastructure?.name)}`,
        async () => (await titleOf(hostDetails)) === `${String(infrastructure?.kind)}: ${String(infrastructure?.name)}`,
      );
      await until("the details of the host over those of the Machine", async () => (await drawerOnTop()) === "host");
      expect(addressOf().details).toBe(`${namespace}/${name}`);
      expect(addressOf().kubeDetails).toMatch(
        new RegExp(`/namespaces/${namespace}/devmachines/${String(infrastructure?.name)}$`),
      );
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await until("the details of the Machine on top again", async () => (await drawerOnTop()) === "extension");

      // The Bootstrap button opens the page of the tree of the Cluster at the node of the KubeadmConfig, never the
      // details of the host.
      const button = view.getByTestId("capi-machine-bootstrap-reference").locator("[data-capi-opens]");
      const node = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${String(bootstrap?.name)}`;

      expect(await button.getAttribute("data-capi-opens")).toBe(`node:${node}`);

      const before = addressOf();

      leavesMachines();
      await button.click();
      await until("the page of the tree at the node of the KubeadmConfig", async () => {
        const now = addressOf();

        return now.page === TREE_PAGE && now.details === node;
      });
      expect(addressOf().cluster).toBe(`${namespace}/${TREE_CLUSTERS.healthy}`);
      // Never the details of the host, which open from their parameter of the address: it is empty as the tree shows
      // the node, and still empty once the details of the node have their title.
      expect(addressOf().kubeDetails, "the parameter of the details of the host, as the tree opens").toBe("");
      await until(
        `the details of the node of the KubeadmConfig ${String(bootstrap?.name)}`,
        async () => (await titleOf(treeDetailsOf(frame))) === `KubeadmConfig: ${String(bootstrap?.name)}`,
      );
      expect(addressOf().kubeDetails, "the parameter of the details of the host, with the details of the node").toBe(
        "",
      );
      expect(await hostDetails.count()).toBe(0);

      // Back to the details of the Machine, by the address of the frame; whether the drawer shows them again is logged,
      // since after a Back from the tree the details of a Cluster did not show again in a run on Freelens 2.1.0
      // (`clusters.tests.ts`). The tree reads the KubeadmConfigs, so the window of their check opens at the first
      // moment at which the address is that of the page again, not before the Back.
      await back();
      await until("the address of the details of the Machine again after one Back", async () => {
        const now = addressOf();

        return now.page === before.page && now.details === before.details;
      });
      showsMachines();
      console.log(
        `after one Back from the tree: ${JSON.stringify(addressOf())}, the drawer titled ${JSON.stringify(await titleOf(machineDrawer(frame)))}`,
      );
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows its panel in the details of the host of a Machine after their metadata and before their custom resource section, with the sections of the details of the page (5; P1)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("healthy");
      const name = "freelens-capi-healthy-d2lgq-zqlcx";
      const selfLink = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machines/${name}`;
      const hostDetails = frame.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId("capi-machine-details-view");

      await selectNamespaces(frame, [namespace]);

      const onPage = await readSections(await detailsByAddress(namespace, name));

      // The list of the host of the Machines with `default` alone selected, so that no list of the host reads the
      // namespace of the Machine, and its details opened from their address.
      await selectNamespaces(frame, ["default"]);
      leavesMachines();
      await hostLists(frame, { group: "cluster.x-k8s.io", plural: "machines" }, "default", []);
      // The window of the check of the KubeadmConfigs opens before the address of the details: the list of the host
      // for the Machines reads none, and the panel builds the stores of P7 as it mounts.
      showsMachines();
      await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
      await panel.getByTestId("capi-details-section-status").waitFor(viewTimeout);
      await hostDetails.locator(".CustomResourceDetails").waitFor(viewTimeout);
      await until(
        "the panel to show its sections with no spinner",
        async () => (await panel.locator(".Spinner").count()) === 0,
      );

      const order = await hostSections();

      expect(order.slice(0, 3), "the sections of the details of the host").toEqual([
        "metadata",
        "panel",
        "custom resource",
      ]);

      const inPanel = await readSections(panel);

      expect(Object.keys(inPanel)).toEqual(Object.keys(onPage));
      expect(sharedSectionDifferences(onPage, inPanel)).toEqual([]);
      // The section Place too, which the details of the page and the panel both show, with the same targets.
      expect(comparableText(inPanel.place ?? ""), "the section Place in the panel").toBe(
        comparableText(onPage.place ?? ""),
      );
      // The close icon of the details of the host closes them, found by what it is, in their title, never by its place
      // among the icons of their toolbar. An Escape would not: the details opened by their address over the list of the
      // host, whose search takes the focus as the list mounts and stops the key there
      // (freelens:packages/core/src/renderer/components/input/search-input.tsx:67-70), and no click in the frame moved
      // it, so the listener of their drawer on the window never sees it.
      leavesMachines();
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the same Machine from the tree with the shared sections equal, its bootstrap object and infrastructure machine buttons to their nodes (6; P1)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("healthy");
      const name = "freelens-capi-healthy-d2lgq-zqlcx";

      await selectNamespaces(frame, [namespace]);

      const onPage = await readSections(await detailsByAddress(namespace, name));

      leavesMachines();
      await openTree(frame, namespace, TREE_CLUSTERS.healthy, { details: `cluster.x-k8s.io/Machine/${name}` });

      const drawer = treeDetailsOf(frame);

      await until(
        `the details of the node of the Machine ${name}`,
        async () => (await titleOf(drawer)) === `Machine: ${name}`,
      );
      await drawer.getByTestId("capi-details-section-status").waitFor(viewTimeout);
      await until(
        "the details of the node to show their sections with no spinner",
        async () => (await drawer.locator(".Spinner").count()) === 0,
      );

      const inTree = await readSections(drawer);
      const problems = [
        ...sharedSectionDifferences(onPage, inTree),
        ...(await sectionProblems(drawer, machineOf("healthy", name), false)),
      ];

      for (const reference of ["bootstrap", "infrastructure"]) {
        const opens = await drawer
          .getByTestId(`capi-machine-${reference}-reference`)
          .locator("[data-capi-opens]")
          .evaluateAll((controls) => controls.map((control) => control.getAttribute("data-capi-opens") ?? ""));

        if (opens.length !== 1 || !opens[0]?.startsWith("node:")) {
          problems.push(`the ${reference} reference in the tree opens ${JSON.stringify(opens)}, expected one node:`);
        }
      }
      console.log(`the shared sections compared: ${Object.keys(inTree).join(", ")}`);
      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "keeps the focus and the keys of the page: the name a button, Enter and Escape with the focus back on it, More, and the copy of the provider ID (8)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("healthy");
      const name = "freelens-capi-healthy-d2lgq-zqlcx";
      const keyboard = frame.page().keyboard;

      await selectNamespaces(frame, [namespace]);

      const page = await machinesPage();
      const row = await machineRow(page, name);
      const button = row.locator(`[data-capi-machine="${namespace}/${name}"]`);
      const focusedName = () =>
        frame.evaluate(() =>
          document.activeElement instanceof HTMLElement ? (document.activeElement.dataset.capiMachine ?? null) : null,
        );

      expect(await button.evaluate((element) => element.tagName)).toBe("BUTTON");
      await button.focus();
      await keyboard.press("Enter");

      const view = await machineDetailsOf(frame, name);

      expect(addressOf().details).toBe(`${namespace}/${name}`);
      await keyboard.press("Escape");
      await machineDrawer(frame).waitFor({ state: "detached", ...viewTimeout });
      expect(addressOf().details).toBe("");
      await until(
        `the focus back on the name of ${name}`,
        async () => (await focusedName()) === `${namespace}/${name}`,
      );

      // More, a native button with its state, pressed by Enter and by Space.
      await button.click();
      await machineDetailsOf(frame, name);

      const more = view.getByTestId("capi-machine-more");

      await more.focus();
      expect(await more.getAttribute("aria-expanded")).toBe("false");
      await keyboard.press("Enter");
      await until("More to open", async () => (await more.getAttribute("aria-expanded")) === "true");
      expect(
        await view.getByTestId("capi-machine-more-lines").getByTestId("capi-machine-report").count(),
      ).toBeGreaterThan(0);
      await keyboard.press("Space");
      await until("More to close", async () => (await more.getAttribute("aria-expanded")) === "false");

      // The copy of the provider ID: "copied" on the button, or, where the frame refuses the clipboard, the provider ID
      // selected beside it.
      const providerID = (
        (await view.getByTestId("capi-machine-provider-id").locator(".value span").first().textContent()) ?? ""
      ).trim();
      const copy = view.getByTestId("capi-machine-copy-provider-id");

      expect(providerID, "the provider ID of the Machine").not.toBe("");
      expect(await copy.getAttribute("aria-label")).toBe("Copy the provider ID");
      await copy.click();
      await until(
        "the copy to say copied, or the provider ID to be selected",
        async () =>
          (await copy.textContent())?.trim() === "copied" ||
          (await frame.evaluate(() => window.getSelection()?.toString() ?? "")) === providerID,
      );
      await keyboard.press("Escape");
      await machineDrawer(frame).waitFor({ state: "detached", ...viewTimeout });
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  // The requests of the frame since a mark, a list or a watch, for a resource of a namespace, by the end of its path.
  function readsSince(mark: number, resource: string, watch: boolean): number {
    return (recorder?.requests() ?? [])
      .slice(mark)
      .filter((request) => URL.canParse(request.url))
      .map((request) => new URL(request.url))
      .filter((url) => url.pathname.endsWith(resource) && url.searchParams.has("watch") === watch).length;
  }

  // The details of a Machine whose namespace the filter does not select, opened from the details of its Cluster by the
  // button that names it there (SPEC-0008, "Tests"; "Changes to the approved specs"), through the stores of P7. The
  // view of the Cluster reads that namespace through stores of its own too, and subscribes each once its load has
  // ended: the session waits for the list and the watch of the Machines and of the KubeadmControlPlanes that the view of
  // the Cluster sends, takes its mark after them, presses the button, and waits for a list and a watch more of each,
  // which the view of the Cluster, with one list and one watch of each kind, has not sent after the mark: they are
  // those of the stores of the details of the Machine. With no such button the case fails with what the details open.
  async function detailsFromTheCluster(namespace: string, cluster: string, name: string): Promise<Locator> {
    const { frame } = opened();
    const clusterDrawer = frame.getByTestId("capi-cluster-details");
    const machines = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machines`;
    const controlPlanes = `/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/${namespace}/kubeadmcontrolplanes`;
    // The two kinds whose stores the session follows, each read by the view of the Cluster and by that of the Machine.
    const read = [
      ["Machines", machines],
      ["KubeadmControlPlanes", controlPlanes],
    ] as const;
    const opening = recorder?.requests().length ?? 0;

    await elsewhere(`${extensionPageAddress("clusters")}?details=${encodeURIComponent(`${namespace}/${cluster}`)}`);
    await until(
      `the details of the Cluster ${cluster}`,
      async () => (await titleOf(clusterDrawer)) === `Cluster: ${cluster}`,
    );
    await clusterDrawer.getByTestId("capi-details-section-status").waitFor(viewTimeout);
    for (const [what, resource] of read) {
      await until(
        `the view of the Cluster ${cluster} to send a list of the ${what} of ${namespace}`,
        async () => readsSince(opening, resource, false) > 0,
      );
      await until(
        `the view of the Cluster ${cluster} to send a watch of the ${what} of ${namespace}`,
        async () => readsSince(opening, resource, true) > 0,
      );
    }

    const opens = `machine:${namespace}/${name}`;
    // The controls of the details that open the Machine and that the drawer shows, the first of which the session
    // presses.
    const button = clusterDrawer.locator(`[data-capi-opens="${opens}"]:visible`);

    if ((await button.count()) === 0) {
      const given = await clusterDrawer
        .locator("[data-capi-opens]:visible")
        .evaluateAll((controls) => [...new Set(controls.map((control) => control.getAttribute("data-capi-opens")))]);

      throw new Error(
        `The details of the Cluster ${cluster} show no control that opens ${opens}; the controls that they show open ${JSON.stringify(given)}`,
      );
    }

    let sent = recorder?.requests().length ?? 0;

    // The window of the check of the KubeadmConfigs opens before the click, so that the lists of the stores of P7,
    // which the details build as they mount, are in it: the details of a Cluster read no KubeadmConfig.
    showsMachines();
    await button.first().click();
    await until(
      `the page of the Machines at the details of ${name}, after the button of the details of its Cluster`,
      async () => {
        const now = addressOf();

        return now.page === extensionPageAddress(MACHINES_PAGE) && now.details === `${namespace}/${name}`;
      },
    );

    const view = await settledDetailsOf(name);

    // The planted run of the waits of the stores of P7, TEST_PLANT_P7_MARK: the mark taken once the details and their
    // Deletion section show with no spinner, after the lists of their stores, so that no list follows it and the first
    // wait fails with its words; a wait that requests of another view could satisfy would pass there.
    if (process.env.TEST_PLANT_P7_MARK) {
      await until(
        `the Deletion section of ${name} to show no spinner, before the planted mark`,
        async () =>
          (await view.getByTestId(sectionTestId("deletion")).count()) > 0 &&
          (await view.locator(".Spinner").count()) === 0,
      );
      sent = recorder?.requests().length ?? 0;
      console.log(`TEST_PLANT_P7_MARK: the mark of the stores of P7 taken after the details of ${name} showed`);
    }
    for (const [what, resource] of read) {
      await until(
        `the details of the Machine ${name} to send a list of the ${what} of ${namespace}, the stores of P7`,
        async () => readsSince(sent, resource, false) > 0,
      );
      await until(
        `the details of the Machine ${name} to send a watch of the ${what} of ${namespace}, the stores of P7`,
        async () => readsSince(sent, resource, true) > 0,
      );
    }

    const deletion = view.getByTestId(sectionTestId("deletion"));

    await deletion.waitFor(viewTimeout);
    await until(
      `the Deletion section of ${name} to show no spinner`,
      async () => (await deletion.locator(".Spinner").count()) === 0,
    );
    return view;
  }

  it(
    "opens the details of a worker of a namespace out of the filter from the button of the details of its Cluster, through stores of their own, its Deletion section with the control plane of its Cluster read, and keeps them once the Machine is deleted through the scripts; the set applied again at its end (7; P7)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("deleting");
      const name = "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw";
      const expected = expectedOf("deleting", name);
      const draining = expectedOf(MACHINE_STATES.state, MACHINE_STATES.machines.draining);
      const problems: string[] = [];

      await selectNamespaces(frame, [namespaceOf("healthy")]);

      // The control plane of its Cluster read: the stages of the draining worker of machine-states are those of the
      // expectations, the Node "not yet" among them, only when the stores of P7 read the KubeadmControlPlane of its
      // Cluster and its Machines; with either not read, the stages of the Node say that the view cannot tell
      // (`src/common/views/machine-details.ts`). The stages of the worker of deleting do not depend on it, since its
      // Cluster is deleting.
      const ofDraining = await detailsFromTheCluster(
        MACHINE_STATES.namespace,
        MACHINE_STATES.cluster,
        MACHINE_STATES.machines.draining,
      );

      if (draining.stages === undefined) problems.push(`${draining.name}: machine-expectations.ts gives no stages`);
      else {
        problems.push(
          ...stageProblems(await readStages(ofDraining), draining.stages).map(
            (problem) => `${draining.name}, with the control plane of its Cluster read by the stores of P7: ${problem}`,
          ),
        );
      }

      const view = await detailsFromTheCluster(namespace, TREE_CLUSTERS.deleting, name);

      if (expected.stages === undefined) problems.push(`${name}: machine-expectations.ts gives no stages`);
      else problems.push(...stageProblems(await readStages(view), expected.stages));

      const stagesBefore = await readStages(view);

      // The Machine deleted through the scripts: its finalizers removed, the API server lets it go. The set of deleting
      // is applied again at the end of the case, also when a check failed.
      pending.set("the Machine of deleting removed", () => applyDeletingAgain());
      try {
        scripts().kubectl([
          ...["patch", MACHINES, name, "--namespace", namespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { finalizers: null } })],
        ]);
        await until(
          `the Machine ${namespace}/${name} to be gone`,
          async () =>
            scripts()
              .kubectl(["get", MACHINES, name, "--namespace", namespace, "--ignore-not-found", "--output", "name"])
              .trim() === "",
        );

        const gone = view.getByTestId("capi-details-gone");

        await gone.waitFor(viewTimeout);
        expect((await gone.textContent())?.trim()).toBe(
          "This Machine is not there any more: what it showed is kept until the details close.",
        );
        expect(await titleOf(machineDrawer(frame))).toBe(`Machine: ${name}`);

        const stagesAfter = await readStages(view);

        if (
          JSON.stringify(stagesAfter.map(({ id, state }) => [id, state])) !==
          JSON.stringify(stagesBefore.map(({ id, state }) => [id, state]))
        ) {
          problems.push(
            `the kept stages ${JSON.stringify(stagesAfter)} differ from those shown before ${JSON.stringify(stagesBefore)}`,
          );
        }
        expect(problems).toEqual([]);
      } finally {
        leavesMachines();
        await navigateCluster(frame, extensionPageAddress("clusters"));
        await applyDeletingAgain();
        pending.delete("the Machine of deleting removed");
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    600 * 1000,
  );

  // The set of deleting applied again with the command of the scripts, which takes the lock of their state folder: the
  // session of the scripts releases it first and opens again after. The versions of every object of the namespace are
  // then those of a write of the session.
  async function applyDeletingAgain() {
    const namespace = namespaceOf("deleting");

    definitions?.close();
    definitions = undefined;
    console.log("apply the fixtures of deleting again with the command of the scripts");
    execFileSync(process.execPath, ["e2e/scripts/environment.mts", "fixtures-up", "deleting"], {
      cwd: repository,
      stdio: "inherit",
      timeout: 10 * 60_000,
    });
    definitions = await openDefinitions();
    for (const [key, version] of versionsOfFixtures()) {
      if (key.split("/")[1] === namespace) ownWrites.set(key, version);
    }
  }

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on a Machine of healthy, which both checks of the writes see (9)",
    async () => {
      const namespace = namespaceOf("healthy");
      const name = "freelens-capi-healthy-d2lgq-zqlcx";

      pending.set("the planted label", () => {
        scripts().kubectl([
          ...["patch", MACHINES, name, "--namespace", namespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "Machine" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the Machines at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace, name },
      );
    },
  );

  it.runIf(process.env.TEST_PLANT_SECRET_READ)(
    "plants a list of the Secrets of the namespace of healthy from the frame of the cluster, which the check of the Secrets sees (9)",
    async () => {
      await opened().frame.evaluate(async (namespace) => {
        await globalThis.FreelensExtensionApi.Renderer?.K8sApi.secretsApi.list({ namespace });
      }, namespaceOf("healthy"));
    },
  );

  it.runIf(process.env.TEST_PLANT_V1BETA1_READ)(
    "plants a list of the Machines of the namespace of healthy at v1beta1 from the frame of the cluster, which the check of v1beta1 sees (9)",
    async () => {
      await opened().frame.evaluate(async (namespace) => {
        await fetch(`${location.origin}/api-kube/apis/cluster.x-k8s.io/v1beta1/namespaces/${namespace}/machines`);
      }, namespaceOf("healthy"));
    },
  );

  it.runIf(process.env.TEST_PLANT_KUBEADM_CONFIG_READ)(
    "plants a list of the KubeadmConfigs of the namespace of healthy from the frame of the cluster as the page of the Machines mounts, which the check of the KubeadmConfigs sees (9)",
    async () => {
      const { frame } = opened();

      // The request is sent once the frame has the address of the page and before the head of its list shows, as a read
      // of its mount would send it: the check sees it only while the window opens before the navigation.
      await selectNamespaces(frame, [namespaceOf("healthy")]);
      await elsewhere(extensionPageAddress("clusters"));
      await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
      await machinesPage(
        {},
        {
          navigated: () =>
            frame.evaluate(async (namespace) => {
              await fetch(
                `${location.origin}/api-kube/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${namespace}/kubeadmconfigs`,
              );
            }, namespaceOf("healthy")),
        },
      );
      await rendered(frame.getByTestId("capi-machines-page"));
    },
  );

  it("sends no request but a GET, a list or a watch, to the groups that the views read, none that reads a Secret, none at v1beta1, none for a KubeadmConfig from the page of the Machines or the details of a Machine, and leaves every object of the fixtures at the version that it had or that a write of the session gave it (9; Safety)", () => {
    leavesMachines();

    const requests = recorder?.requests() ?? [];
    const writes = writesOfTheFrame(requests);
    const inWindow = requestsBetween(requests, safetyFrom);
    const ofSecrets = secretRequests(inWindow);
    const atV1beta1 = v1beta1Requests(inWindow);
    const ofKubeadmConfigs = kubeadmConfigRequests(requestsWithin(requests, machineWindows));
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== (ownWrites.get(key) ?? version))
      .map(([key]) => `${key}: ${before?.get(key) ?? ""} before, ${after.get(key) ?? "gone"} after`);
    const failed = [
      ...(writes.length === 0
        ? []
        : [
            `The frame sent requests other than a GET:\n${writes.map((write) => `${write.method} ${write.url}`).join("\n")}`,
          ]),
      ...(changed.length === 0 ? [] : [`Objects of the fixtures changed their version:\n${changed.join("\n")}`]),
      ...(ofSecrets.length === 0 ? [] : [`The frame read a Secret:\n${requestLines(ofSecrets)}`]),
      ...(atV1beta1.length === 0
        ? []
        : [`The frame asked for a kind of Cluster API at v1beta1:\n${requestLines(atV1beta1)}`]),
      ...(ofKubeadmConfigs.length === 0
        ? []
        : [
            `The frame asked for KubeadmConfigs while it showed the page of the Machines or the details of a Machine:\n${requestLines(ofKubeadmConfigs)}`,
          ]),
    ];

    console.log(
      `the check of Safety read ${requests.length} requests, ${machineWindows.length} windows of the page of the Machines and ${after.size} objects`,
    );
    expect(failed).toEqual([]);
  });
});
