/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the ClusterClasses and of the topologies (SPEC-0012, "Tests", "In Freelens, on the definitions and the
// fixtures"), on the cluster of the definitions of Cluster API with the fixtures of every state, each state in its
// namespace, which the integration workflow applies with `pnpm e2e:fixtures:up all` less than 25 minutes before its end,
// in its full scope alone. Its cases, each with what it would show of a view that is wrong:
// 1. every row of the list, the namespaces of every state selected, in the default order, against the rows that
//    `cluster-class-expectations.ts` writes by hand and against what the model and the cells give each class on the objects
//    read back through the scripts: a row missing, out of its place, or with other words in a cell;
// 2. the search by the name of a Cluster of another namespace, by "Degraded", by the kind of a template that some classes
//    do not name and by the name of one: words that the page does not join to its rows (P5);
// 3. the details of the classes of `healthy`, `no-status` and `paused` and of each class of the sets of P15: a section
//    that is missing or that shows with nothing in it, another count, another word (P1, P4, P6, P8, P11);
// 4. the count of a class, which opens the page of the Clusters under its chip, removed by the mouse, by Enter and by
//    Space, and back: a link to another page or filter, a removal that is no entry of the history, a focus lost with the
//    chip (P4);
// 5. the templates of the class of `healthy`: the DevClusterTemplate, whose link opens the details of the host over those
//    of the extension, and the KubeadmConfigTemplate, text that says that its kind has no view yet (P8, P13);
// 6. the two tables of `topology-full`, cell by cell, and their boxes at the width at which the drawer of the host opens,
//    down to their floors, which are the measured ones, and at the least width of the drawer, which its handle sets: a
//    word cut that never is, as those of a line of Applies to, which wraps, a column that gives way before its turn, a
//    floor that is another one, a drawer that scrolls sideways (P16);
// 7. the panel in the details of the host of `topology-full`, and the same class from the tree of a Cluster of it, with
//    the sections of the details of the page: a section that one place words in its own way (P7);
// 8. the ClusterClass column of the page of the Clusters, which opens the details of the class, and the search
//    `ClusterUpgrading` under the chip of a class (P4, P9);
// 9. a class of a namespace that the filter does not select, opened by its address, whose count opens the page of the
//    Clusters that says so: words that no Cluster uses the class (P4, P14);
// 10. the section Topology of the Clusters of `healthy`, `upgrading` and `paused` and of the set of each class of P15, row
//    by row and part by part, and none for the Cluster of `without-topology` (P11, P12);
// 11. the row Topology of the class of `topology-failed`, whose Cluster is a button that opens its details (P6);
// 12. `topology-full`, which a Cluster of another namespace uses too: counted while the filter selects that namespace,
//    and, once it does not, not counted, with the line that names the namespace read (P4);
// 13. last, "Safety".
// The cases of the restricted identity are in `clusters-restricted.tests.ts`.
//
// It reaches the cluster through the scripts alone, with `openDefinitions`, which check the target before every request,
// never on the current context, and fails on any error of either process. It writes nothing on the cluster.
//
// Its check of "Safety" (SPEC-0012, "Safety"): every request of the frame to the groups that the views read is a GET, a
// list or a watch, and every object of the fixtures has the version that it had; from the moment at which the frame first
// showed the page of the ClusterClasses, no request reads a Secret, none asks for a kind of Cluster API at `v1beta1` and
// none, of any verb, for the definition of a template by its name; none asks for the KubeadmControlPlaneTemplates or for
// the KubeadmConfigTemplates while the frame shows the page of the ClusterClasses or the details of the host of a class,
// in windows that open before the frame navigates to them, the tree, which lists the KubeadmConfigTemplates, and the
// details of a KubeadmControlPlaneTemplate, which get theirs (SPEC-0011, P15), left out; and no text of the
// extension that cases 1, 3, 6, 7, 8 and 10 read, the two lists among them, holds a marked text of the fixtures, those
// that the schemas, the patches and the values of the variables carry and that no view shows. Its planted runs, each a
// branch of that case, which fails on its own assertion, so that a run with none registers no planted case:
// TEST_PLANT_WRITE patches a label of the class of `healthy` from the frame, removed at the end of the session, also
// after a failure; TEST_PLANT_SECRET_READ lists the Secrets of its namespace; TEST_PLANT_V1BETA1_READ lists the
// ClusterClasses of its namespace at `v1beta1`; TEST_PLANT_DEFINITION_READ gets the definition of the
// DevClusterTemplates by its name; TEST_PLANT_TEMPLATE_READ lists the KubeadmConfigTemplates of its namespace while the
// frame shows the page; and TEST_PLANT_MARKED_TEXT writes a marked text of the fixtures into the details of
// `topology-full`, which the session then reads.
//
// The rows hold while the fixtures are young, as those of the session of the Machines: the session fails at its start,
// saying so, when the Clusters of the fixtures were created more than 25 minutes before it. It fails at its start too
// when the profile holds the Kamaji extension. The width that case 6 gives the drawer is kept by the host in the storage
// of its profile, so the case puts the first one back, also when a check failed.

import * as path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, fixtureResourcesOn, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  CLUSTER_CLASSES_ORDER,
  EXPECTED_CLASS_DETAILS,
  EXPECTED_CLUSTER_CLASSES,
  EXPECTED_FULL_TABLES,
  EXPECTED_SEARCHES,
  EXPECTED_TOPOLOGIES,
  SHARED_CLASS_STATE,
  TOPOLOGY_STATES,
} from "./cluster-class-expectations";
import {
  CLASS_ROW_KINDS,
  classDetailsProblems,
  classRowProblems,
  classTablesProblems,
  kubeadmTemplateRequests,
  markedTextsOf,
  modelClassRows,
  tableBoxesProblems,
  templateDefinitionRequests,
  topologyProblems,
} from "./cluster-classes-checks";
import {
  CLUSTER_CLASS_COLUMNS,
  CLUSTER_CLASSES_PAGE,
  COUNTED_PARTS,
  clusterClassDetailsOf,
  clusterClassDrawer,
  clusterClassRows,
  openClusterClassesPage,
  readClassSections,
  readClassTables,
  readTableBoxes,
  settledView,
} from "./cluster-classes-page";
import { clusterDetailsOf, openClusterDetails, readTopology, TOPOLOGY_SECTION } from "./cluster-topology-page";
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
import { searchList } from "./list-page";
import { orderProblems, sharedSectionDifferences } from "./machines-checks";
import { requestLines, requestsBetween, requestsWithin, secretRequests, v1beta1Requests } from "./request-checks";
import { writesOfTheFrame } from "./tree-checks";
import { TREE_CLUSTERS } from "./tree-expectations";
import { openTree, rendered, titleOf, tooltipLines, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadTableBoxes } from "./cluster-classes-page";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };

// The size of the window of the session, as the sessions of the tree and of the Machines have it.
const VIEWPORT = { width: 1280, height: 900 };

// The minutes after the apply of the fixtures within which the rows of case 1 hold.
const WINDOW_MINUTES = 25;

// The width at which a drawer of the host opens, its `defaultDrawerWidth`, and the least that its handle gives it, in CSS
// pixels (SPEC-0012, P16).
const DRAWER_WIDTH = 725;
const LEAST_DRAWER_WIDTH = 300;

const repository = path.resolve(import.meta.dirname, "..", "..");
const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

// The namespace of a state.
function namespaceOf(state: string): string {
  const found = states.find((each) => each.name === state);

  if (found === undefined) throw new Error(`No state ${state}`);
  return found.namespace;
}

function setOf(state: string): KubeObject[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state));
}

// The one object of a kind that the files of a state hold, by its name.
function nameIn(state: string, kind: string): string {
  const found = setOf(state).filter((object) => object.kind === kind);

  if (found.length !== 1) throw new Error(`The files of ${state} hold ${found.length} ${kind} objects, not one`);
  return found[0].metadata.name;
}

// The classes that the files of every state hold.
const CLASSES_OF_THE_FILES = states.flatMap((state) =>
  setOf(state.name).filter((object) => object.kind === "ClusterClass"),
).length;

const HEALTHY = namespaceOf("healthy");
const HEALTHY_CLASS = nameIn("healthy", "ClusterClass");
const HEALTHY_CLUSTER = nameIn("healthy", "Cluster");
const { full: FULL } = TOPOLOGY_STATES.classes;
const FULL_ADDRESS = `${TOPOLOGY_STATES.namespace}/${FULL}`;
const CLUSTERS_ADDRESS = extensionPageAddress("clusters");

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the ClusterClasses: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const reachable = await appReady({ cluster: true, namespace: TOPOLOGY_STATES.namespace });
const definitions = reachable ? await open() : undefined;

describe.skipIf(definitions === undefined)("the page of the ClusterClasses", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of the Secrets, of v1beta1 and of the definitions: the first time
  // that the frame showed the page of the ClusterClasses.
  let safetyFrom = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows the page of the ClusterClasses, or the panel of a class in the details of the
  // host: the requests for the kubeadm templates are read in them.
  const classWindows: { from: number; to?: number }[] = [];
  // The texts of the extension that cases 1, 3, 6, 7, 8 and 10 read, for the check of the marked texts.
  const texts: string[] = [];
  let before: Map<string, string> | undefined;
  // What the session wrote and did not undo yet, by what it is, with how to undo it, which its end runs.
  const pending = new Map<string, () => void | Promise<void>>();

  function scripts(): DefinitionsSession {
    if (definitions === undefined) throw new Error("No session of the scripts on the cluster of the definitions");
    return definitions;
  }

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // A window of the check of the kubeadm templates opens before the frame goes to a page or a panel that must read none,
  // so that the lists that a view sends as it mounts are in it, and closes before the session takes the frame elsewhere.
  function showsClasses() {
    if (classWindows.length > 0 && classWindows.at(-1)?.to === undefined) return;
    classWindows.push({ from: Date.now() });
  }

  function leavesClasses() {
    const last = classWindows.at(-1);

    if (last !== undefined && last.to === undefined) last.to = Date.now();
  }

  // The address of the frame: its path and the parameters that the pages read.
  function addressOf(): { page: string; clusterClass: string; details: string; kubeDetails: string } {
    const url = new URL(opened().frame.url());
    const read = (parameter: string) => url.searchParams.get(parameter) ?? "";

    return {
      page: url.pathname,
      clusterClass: read("class"),
      details: read("details"),
      kubeDetails: read("kube-details"),
    };
  }

  // The page of the Clusters, which reads no template of a class, shown in the place of a page that may read them: the
  // tree, or the page that the host restored as the cluster opened. A request of the page that the frame left is then
  // sent before the window that opens after it.
  async function throughTheClusters() {
    const { frame } = opened();

    leavesClasses();
    await navigateCluster(frame, CLUSTERS_ADDRESS);
    await until(
      "the page of the Clusters to show in the place of a page that may read the templates, with no tree left",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0,
    );
  }

  // The pages that send no request for a kubeadm template, from which a window opens before the frame leaves them.
  function readsNoTemplate(page: string): boolean {
    return (
      [CLUSTER_CLASSES_PAGE, "clusters"].some((id) => page === extensionPageAddress(id)) ||
      page.endsWith("/crd/cluster.x-k8s.io/clusterclasses")
    );
  }

  // The page of the ClusterClasses, by its address, in a window that opens before the frame navigates.
  async function classesPage(params: { readonly details?: string } = {}): Promise<Locator> {
    if (!readsNoTemplate(addressOf().page)) await throughTheClusters();
    showsClasses();
    return openClusterClassesPage(opened().frame, params);
  }

  // The details of a class on its page, opened by their address, once they show it with no spinner.
  async function detailsByAddress(namespace: string, name: string): Promise<Locator> {
    await classesPage({ details: `${namespace}/${name}` });
    return clusterClassDetailsOf(opened().frame, name);
  }

  // The text of a view, kept for the check of the marked texts.
  async function keepText(view: Locator): Promise<void> {
    texts.push((await view.textContent()) ?? "");
  }

  // The version of every object of the fixtures, by kind, namespace and name.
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

  // The objects that the rows of the page read, as the cluster holds them, read back through the scripts in one request,
  // those of the namespaces of the fixtures alone.
  function rowObjects(): KubeObject[] {
    const listed = JSON.parse(
      scripts().kubectl(["get", Object.values(CLASS_ROW_KINDS).join(","), "--all-namespaces", "--output", "json"]),
    ) as { items?: KubeObject[] };

    return (listed.items ?? []).filter((object) => namespaces.includes(object.metadata.namespace ?? ""));
  }

  // One Back in the history of the frame, which the router of the host follows on its `popstate` event, to an address
  // that the frame had.
  async function backTo(what: string, address: ReturnType<typeof addressOf>) {
    await opened().frame.evaluate(() => history.back());
    await until(`the address of ${what} again after one Back`, async () => {
      const now = addressOf();

      return now.page === address.page && now.details === address.details && now.clusterClass === address.clusterClass;
    });
  }

  // Waits until a list draws the names of some objects and of no other, each by its address in an attribute: a list of
  // few rows, which its virtual list draws all.
  async function shows(what: string, attribute: string, addresses: readonly string[]) {
    const wanted = [...addresses].sort().join(", ");
    let drawn: string[] = [];

    await until(`the list to show ${what}`, async () => {
      drawn = await opened()
        .frame.locator(`.TableRow [${attribute}]`)
        .evaluateAll((names, attribute) => names.map((name) => name.getAttribute(attribute) ?? ""), attribute);
      return [...drawn].sort().join(", ") === wanted;
    }).catch((error: unknown) => {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}: it shows ${JSON.stringify(drawn)}, expected ${JSON.stringify(addresses)}`,
      );
    });
  }

  const showsClusters = (what: string, addresses: readonly string[]) => shows(what, "data-capi-cluster", addresses);

  // The page of the Clusters under the filter by a class, once its chip shows and carries the name of the class.
  async function filteredBy(namespace: string, name: string): Promise<Locator> {
    const chip = opened().frame.getByTestId("capi-clusters-class-chip");

    await until(`the page of the Clusters with the filter by the ClusterClass ${namespace}/${name}`, async () => {
      const now = addressOf();

      return now.page === CLUSTERS_ADDRESS && now.clusterClass === `${namespace}/${name}`;
    });
    await chip.waitFor(viewTimeout);
    expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by ClusterClass ${name}`);
    return chip;
  }

  // The drawer that shows at the middle of the details of a class: theirs, or those of the host over them.
  function drawerOnTop(): Promise<string> {
    return opened().frame.evaluate(() => {
      const own = document.querySelector('[data-testid="capi-cluster-class-details"]');

      if (!own) return "none";

      const box = own.getBoundingClientRect();
      const shown = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest(".Drawer");

      if (shown === own) return "extension";
      return shown?.classList.contains("KubeObjectDetails") ? "host" : "other";
    });
  }

  // The sections of the details of the host, in their order on the page, by the first element of each: the metadata of
  // the host, the panel of the extension and the custom resource section of the host (SPEC-0004, P16).
  function hostSections(): Promise<string[]> {
    return opened().frame.evaluate(() => {
      const content = document.querySelector(".KubeObjectDetails .drawer-content");
      const items = [...(content?.querySelectorAll(".DrawerItem") ?? [])];
      const sections: [string, Element | null | undefined][] = [
        ["metadata", items.find((item) => item.querySelector(":scope > .name")?.textContent === "Created")],
        ["panel", content?.querySelector('[data-testid="capi-cluster-class-details-view"]')],
        ["custom resource", content?.querySelector(".CustomResourceDetails")],
      ];

      return sections
        .filter((entry): entry is [string, Element] => entry[1] instanceof Element)
        .sort(([, one], [, other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map(([name]) => name);
    });
  }

  // The width of a drawer, and the handle on its left side that sets it
  // (freelens:packages/ui-components/resizing-anchor): the host reads the pointer from the first move after the press, at
  // most once in 100 ms, puts the handle at it when it goes away from the handle, from one read to the next, and does
  // nothing when two reads find it at the same place. A double click gives the first width back.
  const widthOf = (drawer: Locator) => drawer.evaluate((element) => element.getBoundingClientRect().width);
  const handleOf = (drawer: Locator) => drawer.locator(".ResizingAnchor.horizontal.leading");

  // Drags the handle of a drawer until the drawer has a width: a turn puts the pointer on the handle, where it is, and
  // the next one where the handle has to be, and each reads the width again, so that no turn rests on a time.
  async function setWidth(drawer: Locator, width: number) {
    const { mouse } = opened().session.window;
    const middleOfHandle = async () => {
      const handle = await handleOf(drawer).boundingBox(viewTimeout);

      if (handle === null) throw new Error("The drawer of the details shows no handle to resize it");
      return { x: handle.x + handle.width / 2, y: handle.y + handle.height / 2 };
    };
    const { x, y } = await middleOfHandle();
    // The right side of the drawer, which no drag of its handle moves.
    const right = x + (await widthOf(drawer));
    let turn = 0;

    await mouse.move(x, y);
    await mouse.down();
    try {
      await until(`the drawer to be ${width} px wide by its handle`, async () => {
        if (Math.abs((await widthOf(drawer)) - width) <= 1) return true;
        turn += 1;
        if (turn % 2 === 1) await mouse.move((await middleOfHandle()).x, y + 1);
        else await mouse.move(right - width, y);
        return false;
      }).catch(async (error: unknown) => {
        throw new Error(
          `${error instanceof Error ? error.message : String(error)}: it is ${await widthOf(drawer)} px wide`,
        );
      });
    } finally {
      await mouse.up();
    }
    await rendered(drawer);
  }

  // Gives a drawer the width at which it opens, by a double click on its handle.
  async function firstWidth(drawer: Locator) {
    await handleOf(drawer).dblclick(viewTimeout);
    await until(
      `the drawer to have its first width again, ${DRAWER_WIDTH} px`,
      async () => Math.abs((await widthOf(drawer)) - DRAWER_WIDTH) <= 1,
    );
    await rendered(drawer);
  }

  beforeAll(async () => {
    const created = Date.parse(
      scripts()
        .kubectl([
          "get",
          "clusters.v1beta2.cluster.x-k8s.io",
          TREE_CLUSTERS.healthy,
          "--namespace",
          HEALTHY,
          "--output",
          "jsonpath={.metadata.creationTimestamp}",
        ])
        .trim(),
    );
    const minutes = (Date.now() - created) / 60000;

    if (!(minutes <= WINDOW_MINUTES)) {
      throw new Error(
        `The fixtures were applied ${Math.round(minutes)} minutes ago: the rows of case 1 hold for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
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
    // As a cluster opens, the host restores the last page that the frame showed, whose requests are its own: the frame
    // leaves it for the page of the Clusters before the filter changes and before the first window opens.
    await throughTheClusters();
    await selectNamespaces(frame, namespaces);
    await classesPage();
    safetyFrom = Date.now();
  }, 300 * 1000);

  // The errors that a case left unread as it failed are said with its failure, so that they fail no other case.
  afterEach(async ({ task }) => {
    if (task.result?.state !== "fail" || session === undefined) return;
    expect(await session.newErrors(), "the errors that the case that failed left unread").toEqual([]);
  });

  afterAll(async () => {
    // Every step of the end runs whatever failed before it: what the session wrote is undone, the cluster disconnected
    // and the connection closed; what failed is thrown once the end is done.
    const failures: unknown[] = [];
    const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };
    // The errors that no check of a case had, those logged after the last of them among these.
    const errors = await attempt(async () => {
      await session?.stopCollecting();

      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    leavesClasses();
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
    "lists every ClusterClass of the fixtures, the namespaces of every state selected, in the default order, each row with its Clusters, templates, Workers, Activity, Condition and Status (1; P4, P5)",
    async () => {
      const page = await classesPage();
      const titles = (await page.getByTestId("capi-cluster-classes-head").allTextContents()).map((title) =>
        title.trim(),
      );

      expect(titles, "the titles of the columns").toEqual([...CLUSTER_CLASS_COLUMNS]);

      // The objects of the rows as the cluster holds them, read back before the rows, and the two moments between which
      // the session read the rows.
      const objects = rowObjects();
      const from = Date.now();
      const rows = await clusterClassRows(page);
      const to = Date.now();
      const problems = orderProblems(
        rows.map((row) => `${row.namespace}/${row.name}`),
        CLUSTER_CLASSES_ORDER,
      );

      console.log(`the list read ${rows.length} rows`);
      expect(CLUSTER_CLASSES_ORDER.length, "the classes that the session expects, and those of the files").toBe(
        CLASSES_OF_THE_FILES,
      );
      expect(rows.length, "the rows of the list, and the classes of the files").toBe(CLASSES_OF_THE_FILES);
      for (const [state, expected] of Object.entries(EXPECTED_CLUSTER_CLASSES)) {
        for (const clusterClass of expected) {
          const read = rows.find((row) => row.namespace === namespaceOf(state) && row.name === clusterClass.name);

          problems.push(
            ...(read === undefined
              ? [`the ClusterClass ${clusterClass.name} is not listed`]
              : classRowProblems(read, clusterClass)
            ).map((problem) => `${state}: ${problem}`),
          );
        }
      }

      // Every row against what the model and the cells give its class on the objects read back, at either of the two
      // moments around the read, since a threshold may move a word between them.
      const [first, second] = [from, to].map((now) => modelClassRows(objects, now));

      for (const { namespace, expected } of first) {
        const read = rows.find((row) => row.namespace === namespace && row.name === expected.name);
        const later = second.find((row) => row.namespace === namespace && row.expected.name === expected.name);

        if (read === undefined) {
          problems.push(`${namespace}/${expected.name}: the cluster holds the ClusterClass and the list shows none`);
          continue;
        }

        const atEither = [expected, ...(later === undefined ? [] : [later.expected])].map((each) =>
          classRowProblems(read, each),
        );

        if (atEither.every((each) => each.length > 0)) {
          problems.push(
            ...(atEither[0] ?? []).map(
              (problem) => `${namespace}: against the model on the object read back, ${problem}`,
            ),
          );
        }
      }
      console.log(`compared ${first.length} rows with the model and the cells on the objects read back`);
      expect(first.length, "the ClusterClasses that the cluster holds").toBe(CLASSES_OF_THE_FILES);
      expect(problems).toEqual([]);

      // The rows of the classes that carry the marked texts, alone in the list, which then draws them all ("Safety").
      const { namespace } = TOPOLOGY_STATES;

      await selectNamespaces(opened().frame, [namespace]);
      await expect
        .poll(async () => (await clusterClassRows(page)).map((row) => `${row.namespace}/${row.name}`), viewTimeout)
        .toEqual(CLUSTER_CLASSES_ORDER.filter((address) => address.startsWith(`${namespace}/`)));
      await keepText(page);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "finds a ClusterClass by the name of a Cluster of another namespace, by Degraded, by the kind of a template and by the name of one (2; P5)",
    async () => {
      await selectNamespaces(opened().frame, namespaces);

      const page = await classesPage();
      const addressesOf = async () => (await clusterClassRows(page)).map((row) => `${row.namespace}/${row.name}`);

      for (const { text, classes } of EXPECTED_SEARCHES) {
        await searchList(page, text);
        // The search filters the list a moment after its input changes: the rows are read again until they are those.
        await expect.poll(addressesOf, viewTimeout).toEqual(classes);
        await searchList(page, "");
        await expect.poll(addressesOf, viewTimeout).toEqual(CLUSTER_CLASSES_ORDER);
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the details of the classes of healthy, no-status and paused and of every class of the sets of the topologies, each with the sections that it has and their words (3; P1, P4, P6, P8, P11)",
    async () => {
      const { frame } = opened();
      const problems: string[] = [];

      await selectNamespaces(frame, [
        ...new Set([
          ...EXPECTED_CLASS_DETAILS.map(({ namespace }) => namespace),
          // The Cluster of another namespace that uses `topology-full` too.
          namespaceOf(SHARED_CLASS_STATE),
        ]),
      ]);
      for (const expected of EXPECTED_CLASS_DETAILS) {
        const view = await detailsByAddress(expected.namespace, expected.name);

        await keepText(view);
        problems.push(...classDetailsProblems(await readClassSections(view), expected));
      }
      console.log(`read the details of ${EXPECTED_CLASS_DETAILS.length} classes`);
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the page of the Clusters under the chip of a class from its count, and back, and removes the chip by the mouse, by Enter and by Space, each an entry of the history (4; P4)",
    async () => {
      const { frame } = opened();
      const address = `${HEALTHY}/${HEALTHY_CLASS}`;
      const own = [`${HEALTHY}/${HEALTHY_CLUSTER}`];
      const both = [...own, `${namespaceOf("paused")}/${nameIn("paused", "Cluster")}`];

      await selectNamespaces(frame, [HEALTHY, namespaceOf("paused")]);

      const page = await classesPage();
      const count = page
        .locator(`.TableRow:has([data-capi-cluster-class="${address}"])`)
        .getByTestId("capi-class-clusters-link");
      const from = addressOf();

      await count.waitFor(viewTimeout);
      expect((await count.textContent())?.trim()).toBe("1");
      expect(await count.getAttribute("data-capi-opens")).toBe(`class:${address}`);
      expect(await count.getAttribute("aria-label")).toBe(`Open the 1 Cluster of the ClusterClass ${HEALTHY_CLASS}`);
      await count.click();

      let chip = await filteredBy(HEALTHY, HEALTHY_CLASS);

      await showsClusters(`the Cluster of ${address} alone`, own);
      leavesClasses();
      showsClasses();
      await backTo("the page of the ClusterClasses", from);
      await frame.getByTestId("capi-cluster-classes-page").waitFor(viewTimeout);
      await count.click();
      chip = await filteredBy(HEALTHY, HEALTHY_CLASS);
      leavesClasses();

      const press = async (key: string) => {
        await chip.focus();
        await frame.page().keyboard.press(key);
      };

      for (const [by, remove] of [
        ["the mouse", () => chip.click()],
        ["Enter", () => press("Enter")],
        ["Space", () => press("Space")],
      ] as const) {
        const filtered = addressOf();

        await showsClusters(`the Cluster of ${address} alone, before a removal by ${by}`, own);
        await remove();
        await chip.waitFor({ state: "detached", ...viewTimeout });
        await until(`no filter in the address after a removal by ${by}`, async () => addressOf().clusterClass === "");
        await showsClusters(`the Clusters of both namespaces after a removal by ${by}`, both);
        if (by !== "the mouse") {
          // The chip held the focus: the search of the layout, the control after it in the header, takes it.
          const focused = await frame.evaluate(() =>
            document.activeElement instanceof HTMLInputElement ? document.activeElement.placeholder : null,
          );

          expect(focused ?? "", `the focus after a removal by ${by}`).toMatch(/^Search/);
        }
        // One Back brings the filter back: the removal was an entry of the history, not a replacement.
        await backTo(`the filter, after a removal by ${by}`, filtered);
        chip = await filteredBy(HEALTHY, HEALTHY_CLASS);
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the details of the host of the DevClusterTemplate of a class over its own, and shows its KubeadmConfigTemplate as text, with why (5; P8, P13)",
    async () => {
      const { frame, session } = opened();
      const hostDetails = frame.locator(".KubeObjectDetails");
      const template = nameIn("healthy", "DevClusterTemplate");

      await selectNamespaces(frame, [HEALTHY]);

      const view = await detailsByAddress(HEALTHY, HEALTHY_CLASS);

      await view.getByTestId("capi-class-details-infrastructure-template").locator("a").click();
      await until(
        `the details of the host of DevClusterTemplate ${template}`,
        async () => (await titleOf(hostDetails)) === `DevClusterTemplate: ${template}`,
      );
      await until("the details of the host over those of the class", async () => (await drawerOnTop()) === "host");
      expect(addressOf().details).toBe(`${HEALTHY}/${HEALTHY_CLASS}`);
      // At the version that the class names.
      expect(addressOf().kubeDetails).toMatch(
        new RegExp(
          `/apis/infrastructure\\.cluster\\.x-k8s\\.io/v1beta2/namespaces/${HEALTHY}/devclustertemplates/${template}$`,
        ),
      );
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await until("the details of the class on top again", async () => (await drawerOnTop()) === "extension");

      // The bootstrap template of its first class of workers, whose kind has no view yet: text, with no control.
      const bootstrap = view.getByTestId("capi-class-details-worker-bootstrap").first();

      expect((await bootstrap.getByTestId("capi-class-details-template").textContent())?.trim()).toMatch(
        /^KubeadmConfigTemplate \S+$/,
      );
      expect(await bootstrap.locator("a, [data-capi-opens]").count(), "the controls of the KubeadmConfigTemplate").toBe(
        0,
      );
      expect(
        await tooltipLines(frame, session.window, bootstrap.getByTestId("capi-class-details-template-text")),
      ).toContain("This kind has no view yet.");
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the tables of the Variables and of the Patches of topology-full cell by cell, and gives way at the widths of the drawer in the order of P16, with the scroll in the box of the table alone under its floor (6; P1, P16)",
    async () => {
      const { frame } = opened();

      await selectNamespaces(frame, [TOPOLOGY_STATES.namespace]);

      const view = await detailsByAddress(TOPOLOGY_STATES.namespace, FULL);
      const drawer = clusterClassDrawer(frame);
      const problems = classTablesProblems(await readClassTables(view), EXPECTED_FULL_TABLES);

      await keepText(view);
      try {
        // The profile keeps the width that a person or a run before gave the drawer.
        await firstWidth(drawer);

        const first = await readTableBoxes(view);
        const reads: { width: number; boxes: ReadTableBoxes[] }[] = [{ width: DRAWER_WIDTH, boxes: first }];
        // The width of the drawer at which the box of a table has the width of its floor, for each table, and three
        // widths more on the way down to the widest of them, where the columns give way.
        const floors = first.map(({ boxWidth, floor }) => Math.ceil(DRAWER_WIDTH - boxWidth + floor));
        const top = Math.max(...floors);
        const widths = [
          ...[0.75, 0.5, 0.25].map((part) => Math.round(top + (DRAWER_WIDTH - top) * part)),
          ...floors,
          LEAST_DRAWER_WIDTH,
        ].filter((width) => width >= LEAST_DRAWER_WIDTH && width < DRAWER_WIDTH);

        for (const width of [...new Set(widths)].sort((one, other) => other - one)) {
          await setWidth(drawer, width);
          reads.push({ width, boxes: await readTableBoxes(view) });
        }
        for (const { width, boxes } of reads) {
          console.log(
            `at ${width} px: ${boxes.map(({ label, boxWidth, floor, widths, cut }) => `${label} ${boxWidth} px, floor ${floor}, ${JSON.stringify(widths)}, cut ${cut.join(", ") || "none"}`).join("; ")}`,
          );
        }
        problems.push(...tableBoxesProblems(reads));
      } finally {
        await firstWidth(drawer);
      }
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "shows its panel in the details of the host of a class, after their metadata and before their custom resource section, and the same class from the tree of a Cluster of it, with the sections of the details of the page (7; P7)",
    async () => {
      const { frame } = opened();
      const { namespace, state } = TOPOLOGY_STATES;
      const selfLink = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusterclasses/${FULL}`;
      const hostDetails = frame.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId("capi-cluster-class-details-view");

      await selectNamespaces(frame, [namespace]);

      const view = await detailsByAddress(namespace, FULL);
      const onPage = await readClassSections(view);
      // Without the parts that count the Clusters, which the tree counts in itself alone.
      const { clusters: _onPage, ...shared } = await readClassSections(view, COUNTED_PARTS);

      // The list of the host with `default` alone selected, so that no list of the host reads the namespace of the class
      // and the panel reads through stores of its own, in the window of the check of the templates.
      await selectNamespaces(frame, ["default"]);
      await hostLists(frame, { group: "cluster.x-k8s.io", plural: "clusterclasses" }, "default", []);
      await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
      await settledView(panel, `the panel of the ClusterClass ${FULL} in the details of the host`);
      await hostDetails.locator(".CustomResourceDetails").waitFor(viewTimeout);
      expect(await hostSections(), "the sections of the details of the host").toEqual([
        "metadata",
        "panel",
        "custom resource",
      ]);
      await keepText(panel);

      const inPanel = await readClassSections(panel);

      expect(Object.keys(inPanel)).toEqual(Object.keys(onPage));
      expect(sharedSectionDifferences(onPage, inPanel)).toEqual([]);
      leavesClasses();
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });

      // The same class from the tree of the Cluster of its set.
      await selectNamespaces(frame, [namespace]);
      await openTree(frame, namespace, nameIn(state, "Cluster"), { details: `cluster.x-k8s.io/ClusterClass/${FULL}` });

      const drawer = treeDetailsOf(frame);

      await until(
        `the details of the node of the ClusterClass ${FULL}`,
        async () => (await titleOf(drawer)) === `ClusterClass: ${FULL}`,
      );
      await settledView(drawer, `the details of the node of the ClusterClass ${FULL}`);
      await keepText(drawer);

      const { clusters: _inTree, ...inTree } = await readClassSections(drawer, COUNTED_PARTS);

      console.log(`the shared sections compared: ${Object.keys(inTree).join(", ")}`);
      expect(sharedSectionDifferences(shared, inTree)).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the details of a class from the ClusterClass column of the page of the Clusters, and finds a Cluster by the reason of its topology under the chip of its class (8; P4, P9)",
    async () => {
      const { frame } = opened();
      const upgrading = `${namespaceOf("upgrading")}/${nameIn("upgrading", "Cluster")}`;
      const upgradingClass = nameIn("upgrading", "ClusterClass");
      const clustersOfFull = [
        `${TOPOLOGY_STATES.namespace}/${nameIn(TOPOLOGY_STATES.state, "Cluster")}`,
        `${namespaceOf(SHARED_CLASS_STATE)}/${nameIn(SHARED_CLASS_STATE, "Cluster")}`,
      ];
      const search = async (text: string) => searchList(frame.getByTestId("capi-clusters-page"), text);
      const under = async (namespace: string, name: string) => {
        leavesClasses();
        await navigateCluster(frame, `${CLUSTERS_ADDRESS}?${new URLSearchParams({ class: `${namespace}/${name}` })}`);
        await filteredBy(namespace, name);
      };

      await selectNamespaces(frame, [
        HEALTHY,
        namespaceOf("upgrading"),
        TOPOLOGY_STATES.namespace,
        namespaceOf(SHARED_CLASS_STATE),
      ]);
      await throughTheClusters();

      const button = frame
        .locator(`.TableRow:has([data-capi-cluster="${upgrading}"])`)
        .getByTestId("capi-cluster-class")
        .locator("[data-capi-opens]");

      await button.waitFor(viewTimeout);
      expect((await button.textContent())?.trim()).toBe(upgradingClass);
      expect(await button.getAttribute("data-capi-opens")).toBe(
        `cluster-class:${namespaceOf("upgrading")}/${upgradingClass}`,
      );
      showsClasses();
      await button.click();
      await clusterClassDetailsOf(frame, upgradingClass);
      expect(addressOf()).toMatchObject({
        page: extensionPageAddress(CLUSTER_CLASSES_PAGE),
        details: `${namespaceOf("upgrading")}/${upgradingClass}`,
      });

      await under(namespaceOf("upgrading"), upgradingClass);
      await showsClusters("the Cluster of the class of upgrading alone", [upgrading]);
      await search("ClusterUpgrading");
      await showsClusters("the Cluster of the class of upgrading, by the reason of its topology", [upgrading]);
      await search("");

      // The same search under the class of two Clusters keeps the one whose topology is upgrading.
      await under(TOPOLOGY_STATES.namespace, FULL);
      await showsClusters(`the two Clusters of ${FULL_ADDRESS}`, clustersOfFull);
      await search("ClusterUpgrading");
      await showsClusters(`the Cluster of ${FULL_ADDRESS} whose topology is upgrading`, clustersOfFull.slice(0, 1));
      await search("");
      await showsClusters(`the two Clusters of ${FULL_ADDRESS} again`, clustersOfFull);

      // The Cluster of `topology-states` carries the marked texts of the values of its variables ("Safety").
      const page = frame.getByTestId("capi-clusters-page");

      await until(
        "the rows of the two Clusters to show no spinner",
        async () => (await page.locator(".TableRow .Spinner").count()) === 0,
      );
      await keepText(page);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the details of a class of a namespace out of the filter by their address, whose count opens the page of the Clusters that says that the namespace is not selected, never that no Cluster uses the class (9; P4, P14)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("topology-failed");
      const name = nameIn("topology-failed", "ClusterClass");

      await selectNamespaces(frame, [HEALTHY]);

      const view = await detailsByAddress(namespace, name);
      const count = view.getByTestId("capi-class-details-open-clusters");

      expect((await count.textContent())?.trim()).toBe("1 Cluster");
      expect(
        (await view.getByTestId("capi-class-details-counted-where").allTextContents()).map((line) => line.trim()),
      ).toContain(`counted in the namespace ${namespace} alone`);
      await count.click();
      await filteredBy(namespace, name);
      leavesClasses();

      const page = frame.getByTestId("capi-clusters-page");
      const says = page.getByTestId("capi-clusters-filter-outside");

      await says.waitFor(viewTimeout);
      expect((await says.textContent())?.trim()).toBe(
        `The namespace ${namespace} of the ClusterClass ${name} is not selected in the namespace filter, so the page has not read the Clusters of that namespace.`,
      );
      expect(await page.getByTestId("capi-clusters-empty").count(), "the words that no Cluster uses the class").toBe(0);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the section Topology of the Clusters of healthy, upgrading and paused and of the sets of the topologies, row by row and part by part, and none for a Cluster with no topology (10; P11, P12)",
    async () => {
      const { frame } = opened();
      const problems: string[] = [];

      leavesClasses();
      await selectNamespaces(frame, [...Object.keys(EXPECTED_TOPOLOGIES), "without-topology"].map(namespaceOf));
      for (const [state, expected] of Object.entries(EXPECTED_TOPOLOGIES)) {
        const view = await openClusterDetails(frame, namespaceOf(state), nameIn(state, "Cluster"));

        await keepText(view);
        problems.push(...topologyProblems(state, await readTopology(view), expected));
      }

      // The details of the Cluster of `without-topology` show the section Status, which every one of them has, and no
      // section Topology.
      const without = await openClusterDetails(
        frame,
        namespaceOf("without-topology"),
        nameIn("without-topology", "Cluster"),
      );

      expect(await without.getByTestId(TOPOLOGY_SECTION).count(), "the section Topology of without-topology").toBe(0);
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "names the Cluster of topology-failed in the row Topology of its class, a button that opens its details (11; P6)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf("topology-failed");
      const cluster = nameIn("topology-failed", "Cluster");

      await selectNamespaces(frame, [namespace]);

      const view = await detailsByAddress(namespace, nameIn("topology-failed", "ClusterClass"));
      const button = view.getByTestId("capi-class-details-topology-reason").locator("[data-capi-opens]");

      expect(await button.count(), "the Clusters that the reason names").toBe(1);
      expect((await button.textContent())?.trim()).toBe(cluster);
      expect(await button.getAttribute("data-capi-opens")).toBe(`cluster:${namespace}/${cluster}`);
      await button.click();
      await clusterDetailsOf(frame, cluster);
      leavesClasses();
      expect(addressOf()).toMatchObject({ page: CLUSTERS_ADDRESS, details: `${namespace}/${cluster}` });
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "counts the Cluster of another namespace that uses a class while the filter selects that namespace, and, once it does not, leaves it out and names the namespace that it read (12; P4)",
    async () => {
      const { frame } = opened();
      const { namespace } = TOPOLOGY_STATES;
      const shared = namespaceOf(SHARED_CLASS_STATE);
      const countOf = async () => {
        const view = await clusterClassDetailsOf(frame, FULL);

        return (await view.getByTestId("capi-class-details-open-clusters").textContent())?.trim();
      };
      const where = async () => {
        const view = await clusterClassDetailsOf(frame, FULL);

        return (await view.getByTestId("capi-class-details-counted-where").allTextContents()).map((line) =>
          line.trim(),
        );
      };

      await selectNamespaces(frame, [namespace, shared]);
      await detailsByAddress(namespace, FULL);
      await expect.poll(countOf, viewTimeout).toBe("2 Clusters");
      await expect
        .poll(where, viewTimeout)
        .toContain(`counted in the namespaces ${[namespace, shared].sort().join(" and ")}`);

      // The filter leaves the namespace of the second Cluster out, with the details open.
      await selectNamespaces(frame, [namespace]);
      await expect.poll(countOf, viewTimeout).toBe("1 Cluster");
      await expect.poll(where, viewTimeout).toContain(`counted in the namespace ${namespace} alone`);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  // A request of a planted run, sent from the frame, once the recorder of the session holds it.
  async function plantedRead(plant: string, address: string) {
    const recorded = () =>
      (recorder?.requests() ?? []).some((request) => new URL(request.url).pathname.endsWith(address));

    console.log(`${plant}: the frame asks for ${address}`);
    await opened().frame.evaluate(async (path) => {
      await fetch(`${location.origin}/api-kube${path}`);
    }, address);
    await until(`the request that ${plant} plants to be recorded`, async () => recorded());
  }

  // The planted runs of the check of "Safety", each what its variable asks for, while the frame shows the page.
  async function plants(marked: readonly string[]) {
    const { frame } = opened();

    if (process.env.TEST_PLANT_WRITE) {
      pending.set("the planted label", () => {
        scripts().kubectl([
          ...["patch", "clusterclasses.v1beta2.cluster.x-k8s.io", HEALTHY_CLASS, "--namespace", HEALTHY],
          ...["--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await frame.evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "ClusterClass" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the ClusterClasses at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace: HEALTHY, name: HEALTHY_CLASS },
      );
    }
    if (process.env.TEST_PLANT_SECRET_READ) {
      await plantedRead("TEST_PLANT_SECRET_READ", `/api/v1/namespaces/${HEALTHY}/secrets`);
    }
    if (process.env.TEST_PLANT_V1BETA1_READ) {
      await plantedRead(
        "TEST_PLANT_V1BETA1_READ",
        `/apis/cluster.x-k8s.io/v1beta1/namespaces/${HEALTHY}/clusterclasses`,
      );
    }
    if (process.env.TEST_PLANT_DEFINITION_READ) {
      await plantedRead(
        "TEST_PLANT_DEFINITION_READ",
        "/apis/apiextensions.k8s.io/v1/customresourcedefinitions/devclustertemplates.infrastructure.cluster.x-k8s.io",
      );
    }
    if (process.env.TEST_PLANT_TEMPLATE_READ) {
      await plantedRead(
        "TEST_PLANT_TEMPLATE_READ",
        `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/kubeadmconfigtemplates`,
      );
    }
    if (process.env.TEST_PLANT_MARKED_TEXT) {
      const view = await detailsByAddress(TOPOLOGY_STATES.namespace, FULL);

      console.log(`TEST_PLANT_MARKED_TEXT: the details of ${FULL_ADDRESS} are given ${marked[0]}`);
      await view.evaluate((element, text) => {
        element.append(document.createTextNode(` ${text} `));
      }, marked[0] ?? "");
      await keepText(view);
    }
  }

  it("sends no request but a GET, a list or a watch, to the groups that the views read, none that reads a Secret, none at v1beta1, none for the definition of a template, none for a kubeadm template from the page of the ClusterClasses or the details of the host of a class, shows no marked text of the fixtures, and leaves every object of the fixtures at the version that it had (13; Safety)", async () => {
    const marked = markedTextsOf(states.flatMap((state) => setOf(state.name)));

    await selectNamespaces(opened().frame, namespaces);
    await rendered(await classesPage());
    await plants(marked);
    leavesClasses();

    const requests = recorder?.requests() ?? [];
    const inSession = requestsBetween(requests, safetyFrom);
    const inWindows = requestsWithin(requests, classWindows);
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== version)
      .map(([key, version]) => `${key}: ${version} before, ${after.get(key) ?? "gone"} after`);
    const failed = (
      [
        ["The frame sent requests other than a GET", requestLines(writesOfTheFrame(requests))],
        ["Objects of the fixtures changed their version", changed.join("\n")],
        ["The frame read a Secret", requestLines(secretRequests(inSession))],
        ["The frame asked for a kind of Cluster API at v1beta1", requestLines(v1beta1Requests(inSession))],
        ["The frame asked for the definition of a template", requestLines(templateDefinitionRequests(inSession))],
        [
          "The frame asked for a kubeadm template while it showed the page of the ClusterClasses or the details of the host of a class",
          requestLines(kubeadmTemplateRequests(inWindows)),
        ],
        [
          "The views show a marked text of the fixtures",
          marked.filter((text) => texts.some((shown) => shown.includes(text))).join("\n"),
        ],
      ] as const
    ).flatMap(([what, lines]) => (lines === "" ? [] : [`${what}:\n${lines}`]));

    console.log(
      `the check of Safety read ${requests.length} requests, ${classWindows.length} windows of the views of the ClusterClasses, ${texts.length} texts, ${marked.length} marked texts and ${after.size} objects`,
    );
    // Checks that read nothing would find nothing.
    expect(inSession.length, "the requests that the check read").toBeGreaterThan(0);
    expect(inWindows.length, "the requests of the windows that the check read").toBeGreaterThan(0);
    expect(before?.size ?? 0, "the objects of the fixtures that the check read").toBeGreaterThan(0);
    expect(marked.length, "the marked texts of the fixtures").toBeGreaterThan(0);
    // One text of each class of case 3, one of case 6, two of case 7 and one of each topology of case 10.
    expect(texts.filter((text) => text !== "").length, "the texts of the views that the check read").toBeGreaterThan(
      EXPECTED_CLASS_DETAILS.length + Object.keys(EXPECTED_TOPOLOGIES).length,
    );
    expect(failed).toEqual([]);
  });
});
