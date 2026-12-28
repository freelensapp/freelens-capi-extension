/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the events (SPEC-0017, "Tests", "In Freelens, on the definitions"), on the cluster of the definitions,
// in the full scope alone. It reads no state of the fixtures: it makes through the scripts, in a namespace of its own,
// the objects of `healthy` from their files, and beside them, each alone, the MachinePool of
// `machine-pool-without-machines` and the IPAddressClaim of `no-status`, whose Clusters are not there, reads the `uid`
// that the cluster gave each, and writes the 42 Events of `events-objects.ts`. The filter of the host holds that
// namespace alone. It checks:
//
// 1. the details of each object, from the list of its kind where one exists, and from the tree, which holds neither the
//    MachinePool nor the IPAddressClaim; and those of the KubeadmControlPlaneTemplate, which has no list and is no
//    node, from the details of the control plane and of the ClusterClass that name it: the rows, their order and their
//    words, against those written by hand in `events-objects.ts` and against those of the details of the host of the
//    same object; the line of the newest Warning, which brings the section into view; the button past 20 rows; the link
//    of a reason to the details of the host for its Event; both words of a section with none; and the content of a file
//    that a message repeats, which no text of a drawer holds. Only the tree shows a KubeadmConfig, so its rows are
//    compared with those written by hand alone;
// 2. the tree: the cell of every row, with nothing of the Warnings about the MachinePool and the IPAddressClaim,
//    "below" on expanded and collapsed rows, the search for "Warning"; and, with no reload and no new list, the open
//    section that follows a count that grows (P5), and the cells that follow a Warning that comes and one that goes
//    (P11);
// 3. the requests of the frame for Events: one list and one watch for the drawer of each object, over the page of its
//    list where there is one, over that of the control planes for the template, and over the tree otherwise, and one of
//    each for the tree, with a drawer and with none, every one with its selector, in that namespace;
// 4. the check of "Safety": no request that is not a GET, to any group, since the session itself writes Events, which
//    are of the core group; none that reads a Secret, none at `v1beta1`, and none for a KubeadmConfig from the pages of
//    the lists and their details. The session records its own writes, made through the scripts and never from the
//    frame, each with its time, and prints them.
//
// Its planted runs: TEST_PLANT_EVENTS_ROW expects another count in a row, which step 1 sees; TEST_PLANT_EVENTS_CELL
// expects a Warning less in the tree, which step 2 sees; TEST_PLANT_EVENTS_LIST lists the Events of the namespace from
// the frame with no selector while a drawer is open, which step 3 sees; and TEST_PLANT_WRITE patches a label of the
// worker from the frame, which step 4 sees.
//
// With TEST_SCREENSHOTS_DIR it takes four screenshots of the section, its first line and the column, in the theme of the
// profile, which TEST_THEME and TEST_THEME_VARIANT check.
//
// The end of the session, also when a step failed, deletes the namespace, and its Events with it, and checks that it is
// gone.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, fixtureResourcesOn, printedObjects, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import {
  cellsOfRows,
  eventRequestProblemsOfViews,
  eventRowProblems,
  eventsCellProblems,
  hostRowProblems,
  selectorOf,
  WARNINGS_SELECTOR,
  warningCells,
} from "./events-checks";
import {
  addedWarning,
  controlPlaneOpens,
  EVENTS_NAMESPACE,
  eventSubjects,
  MADE_UP_CONTENT,
  manifestOf,
  nodeIdOf,
  plannedEvents,
  selfLinkOf,
  sessionObjects,
} from "./events-objects";
import { EVENTS_IDS, eventsSectionOf, readEventsSection, readHostEventRows, recordEventRequests } from "./events-page";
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
import { IP_ADDRESS_DRAWER, IP_ADDRESS_LIST, IP_ADDRESSES_PAGE } from "./ip-addresses-page";
import { movedTo } from "./large-cluster";
import { expandRootEntry } from "./pre-review-walk";
import {
  kubeadmConfigRequests,
  requestLines,
  requestsBetween,
  requestsWithin,
  secretRequests,
  v1beta1Requests,
} from "./request-checks";
import { checkTheme, makeScreenshotsFolder, screenshotsFolder, settle, shoot } from "./theme-shots";
import { writesOfAnyGroup } from "./tree-checks";
import { EXPECTED_TREES, outlineRows } from "./tree-expectations";
import { outlineOfRows } from "./tree-outline";
import {
  detailsOf,
  expandAll,
  openTree,
  rendered,
  rowInView,
  settledRows,
  titleOf,
  tooltipLines,
  treeAddress,
  until,
} from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { ExpectedEventsCell } from "./events-checks";
import type { EventSubject, EventSubjects, ExpectedEventRow, PlannedEvents, SubjectId } from "./events-objects";
import type { ReadEventRow, ReadEventsSection } from "./events-page";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 300 * 1000;

// The size of the window of the session, as the sessions of the Machines and of the tree have it.
const VIEWPORT = { width: 1280, height: 900 };

// The objects of `healthy`, and the MachinePool and the IPAddressClaim of two other sets, from their files, in the
// namespace of the session, under the same names.
const setOf = (state: string) => readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state));
const OBJECTS = movedTo(
  sessionObjects(setOf("healthy"), setOf("machine-pool-without-machines"), setOf("no-status")),
  EVENTS_NAMESPACE,
);

// The rows that the section draws before its button (P4).
const NEWEST = 20;

// The words of a section with no event (P6), of a kind about which the project writes events and of any other, written
// by hand.
const NONE_KEPT =
  "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none.";
const NONE_WRITTEN = "No events. Cluster API writes none about this kind; another controller may.";

// The page of the list of a kind, with the test ids of the cell of a name and of its drawer.
interface ListOf {
  readonly page: string;
  readonly name: string;
  readonly drawer: string;
}

const CLUSTERS: ListOf = { page: "clusters", name: "capi-cluster-name", drawer: "capi-cluster-details" };
const MACHINES: ListOf = { page: "machines", name: "capi-machine-name", drawer: "capi-machine-details" };
const MACHINE_DEPLOYMENTS: ListOf = {
  page: "machine-deployments",
  name: "capi-machine-deployment-name",
  drawer: "capi-machine-deployment-details",
};
const MACHINE_SETS: ListOf = {
  page: "machine-sets",
  name: "capi-machine-set-name",
  drawer: "capi-machine-set-details",
};
const MACHINE_POOLS: ListOf = {
  page: "machine-pools",
  name: "capi-machine-pool-name",
  drawer: "capi-machine-pool-details",
};
const CONTROL_PLANES: ListOf = {
  page: "control-planes",
  name: "capi-control-plane-name",
  drawer: "capi-control-plane-details",
};
const CLUSTER_CLASSES: ListOf = {
  page: "cluster-classes",
  name: "capi-class-name",
  drawer: "capi-cluster-class-details",
};
const CLUSTER_RESOURCE_SETS: ListOf = {
  page: "cluster-resource-sets",
  name: "capi-cluster-resource-set-name",
  drawer: "capi-cluster-resource-set-details",
};
const IP_ADDRESSES: ListOf = {
  page: IP_ADDRESSES_PAGE,
  name: `${IP_ADDRESS_LIST.cellTestId}-name`,
  drawer: IP_ADDRESS_DRAWER,
};

// The objects of the session whose kind has a page with a list: every one but the KubeadmConfigs, which only the tree
// shows, and the KubeadmControlPlaneTemplate, which has no list (SPEC-0011, P13). The page of the providers has no line
// here: a provider is a label and no object, so its details have no section Events (SPEC-0016, "Notes and deviations").
const LISTED: readonly (readonly [SubjectId, ListOf])[] = [
  ["cluster", CLUSTERS],
  ["worker", MACHINES],
  ["controlPlaneMachine", MACHINES],
  ["machineDeployment", MACHINE_DEPLOYMENTS],
  ["machineSet", MACHINE_SETS],
  ["machinePool", MACHINE_POOLS],
  ["controlPlane", CONTROL_PLANES],
  ["clusterClass", CLUSTER_CLASSES],
  ["clusterResourceSet", CLUSTER_RESOURCE_SETS],
  ["ipAddressClaim", IP_ADDRESSES],
];

// The two objects whose details open those of the KubeadmControlPlaneTemplate, each with its list: the control plane
// made from it, and the ClusterClass that names it (SPEC-0011, P13; SPEC-0012, P9).
const NAME_THE_TEMPLATE: readonly (readonly [SubjectId, ListOf])[] = [
  ["controlPlane", CONTROL_PLANES],
  ["clusterClass", CLUSTER_CLASSES],
];

// The objects of the session that the tree holds, in the order in which the steps open them there: every one but the
// template, the MachinePool and the IPAddressClaim.
const IN_THE_TREE: readonly SubjectId[] = [
  "cluster",
  "controlPlane",
  "controlPlaneMachine",
  "machineDeployment",
  "machineSet",
  "worker",
  "clusterClass",
  "clusterResourceSet",
  "kubeadmConfig",
  "quietKubeadmConfig",
];

// The two that the details of the host never show here: a KubeadmConfig opens its node in the tree alone, a decision of
// the maintainer of 2026-12-08.
const TREE_ONLY: readonly SubjectId[] = ["kubeadmConfig", "quietKubeadmConfig"];

// Those of a kind about which the project writes no event (E9), whose section says so when it has none (P6).
const OF_NO_WRITER: readonly SubjectId[] = [
  ...TREE_ONLY,
  "clusterClass",
  "clusterResourceSet",
  "controlPlaneTemplate",
  "ipAddressClaim",
];

// The reason of the newest Warning of an object, which the first line of its drawer names (P4), written by hand; an
// object with none has no line.
const NEWEST_WARNING: Partial<Record<SubjectId, string>> = {
  worker: "FailedDrainNode",
  controlPlaneMachine: "Failed to retrieve Node by ProviderID",
  controlPlane: "FailedScaleUp",
  machinePool: "FailedSetNodeRef",
  ipAddressClaim: "NoFreeAddress",
  kubeadmConfig: "PolicyViolation",
};

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the events: ${reason}`);
    console.warn(`Skipping the session of the events: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the events of the objects (SPEC-0017)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  let eventRecorder: ReturnType<typeof recordEventRequests> | undefined;
  let subjects: EventSubjects | undefined;
  let planned: PlannedEvents | undefined;
  // The moment from which the frame shows a page of the extension: the host may show before it the page that it restored
  // as the cluster opened, whose requests are its own.
  let from = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows the page of a list with one drawer, or the tree, with a drawer or with none, and
  // nothing of the host, whose details send the selector of the extension too (E2), each with the selectors of the reads
  // of its views, one each (step 3).
  const windows: { what: string; from: number; to: number; fieldSelectors: string[] }[] = [];
  // Those in which it shows the page of a list, with its details or without, and never the tree (step 4).
  const listWindows: { from: number; to: number }[] = [];
  // The writes of the session, each with its time and what it wrote, which step 4 prints.
  const writes: string[] = [];

  function wrote(what: string) {
    writes.push(`${new Date().toISOString()}: ${what}`);
  }

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  function subject(id: SubjectId): EventSubject {
    if (subjects === undefined) throw new Error("The objects of the session are not there");
    return subjects[id];
  }

  function expectedRows(id: SubjectId): readonly ExpectedEventRow[] {
    if (planned === undefined) throw new Error("The Events of the session are not there");
    return planned.rows[id];
  }

  function eventsApart(args: string[], input?: string) {
    cluster.kubectl([...args, "--namespace", EVENTS_NAMESPACE], input === undefined ? {} : { input });
  }

  // The page of the Clusters, which reads neither a KubeadmConfig nor an Event, in the place of a page that may read
  // them: a request of the page that the frame left is then sent before the window that opens after it.
  async function throughTheClusters() {
    const { frame } = opened();

    await navigateCluster(frame, extensionPageAddress(CLUSTERS.page));
    await until(
      "the page of the Clusters to show alone, with no tree and no drawer",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0 &&
        (await titleOf(frame.getByTestId(CLUSTERS.drawer))) === null &&
        (await frame.locator(".KubeObjectDetails").count()) === 0,
    );
  }

  // The section of an object, once its drawer has its title: polled, since the events come with a list of their own.
  async function sectionShows(drawer: Locator, id: SubjectId): Promise<ReadEventsSection> {
    const { kind, name } = subject(id);
    const expected = expectedRows(id).slice(0, NEWEST);
    const section = eventsSectionOf(drawer);

    await until(`the details titled ${kind}: ${name}`, async () => (await titleOf(drawer)) === `${kind}: ${name}`);
    await section.waitFor(viewTimeout);
    await expect
      .poll(async () => eventRowProblems((await readEventsSection(drawer)).rows, expected), viewTimeout)
      .toEqual([]);

    const read = await readEventsSection(drawer);
    const reason = NEWEST_WARNING[id];
    const none = OF_NO_WRITER.includes(id) ? NONE_WRITTEN : NONE_KEPT;
    const line = read.newestWarning ?? "";

    expect(read.empty, `the words of a section with none, ${kind} ${name}`).toBe(expected.length > 0 ? null : none);
    expect(read.notice, `the notice of the section of ${kind} ${name}`).toBeNull();
    expect(read.more, `the button of the section of ${kind} ${name}`).toEqual(
      expectedRows(id).length > NEWEST
        ? { text: `Show all ${expectedRows(id).length} events`, expanded: "false" }
        : null,
    );
    if (reason === undefined) expect(read.newestWarning, `the first line of ${kind} ${name}`).toBeNull();
    else {
      expect(line.startsWith(`Newest warning: ${reason}, `), `the first line of ${kind} ${name}: ${line}`).toBe(true);
      expect(line.slice(`Newest warning: ${reason}, `.length)).toMatch(/^\d+[smhdy]/);
    }
    // Neither the message that a view does not show nor what it repeats is anywhere in the drawer (P4, E10).
    expect(((await drawer.textContent()) ?? "").includes(MADE_UP_CONTENT), "the drawer holds the made-up content").toBe(
      false,
    );
    return read;
  }

  // The page of a list with the drawer of one object over it, opened by a click on its name.
  async function openFromItsList(id: SubjectId, { page, name, drawer }: ListOf): Promise<ReadEventsSection> {
    const { frame } = opened();

    await navigateCluster(frame, extensionPageAddress(page));
    await frame
      .getByTestId(name)
      .locator("button")
      .filter({ hasText: new RegExp(`^\\s*${subject(id).name}\\s*$`) })
      .click(viewTimeout);
    return sectionShows(frame.getByTestId(drawer), id);
  }

  // Waits for the watch of the events of an object, which starts once the list has ended, which the rows show first.
  async function watchStarts(id: SubjectId, since: number) {
    const { kind, name, uid } = subject(id);

    await until(`the watch of the events of ${kind} ${name}`, async () =>
      requestsBetween(eventRecorder?.requests() ?? [], since).some(({ url }) => {
        const query = new URL(url).searchParams;

        return query.has("watch") && query.get("fieldSelector") === selectorOf(uid);
      }),
    );
  }

  // Closes the drawer of the last of these objects, whose details opened one after the other since a moment, and keeps
  // the window of the checks of the requests, from before the page to after the drawer closed.
  async function closeTheWindow(what: string, ids: readonly SubjectId[], testId: string, since: number) {
    const { frame } = opened();
    const last = ids[ids.length - 1];

    await watchStarts(last, since);
    await frame.getByTestId(`${testId}-close`).click();
    await until(
      `the details of ${subject(last).name} to close`,
      async () => (await titleOf(frame.getByTestId(testId))) === null,
    );

    const to = Date.now();

    windows.push({ what, from: since, to, fieldSelectors: ids.map((id) => selectorOf(subject(id).uid)) });
    listWindows.push({ from: since, to });
  }

  // The details of one object over the page of its list, `during` run while they are open, then closed.
  async function fromItsList(id: SubjectId, list: ListOf, during?: () => Promise<void>) {
    const { kind, name } = subject(id);

    await throughTheClusters();

    const start = Date.now();
    const read = await openFromItsList(id, list);

    await during?.();
    await closeTheWindow(`the details of ${kind} ${name} over its list`, [id], list.drawer, start);
    return read;
  }

  // The details of the KubeadmControlPlaneTemplate, opened by its button in those of an object that names it, over the
  // list of its kind, then closed: on the page of the control planes they take the place of those, and the window holds
  // the reads of both.
  async function theTemplateFrom(id: SubjectId, list: ListOf) {
    const { frame } = opened();
    const { kind, name } = subject(id);

    await throughTheClusters();

    const start = Date.now();

    await openFromItsList(id, list);
    // The read of the first details ends with them, so their watch is there before the click.
    await watchStarts(id, start);
    await frame
      .getByTestId(list.drawer)
      .locator(`button[data-capi-opens="${controlPlaneOpens(subject("controlPlaneTemplate"))}"]`)
      .click(viewTimeout);

    const read = await sectionShows(frame.getByTestId(CONTROL_PLANES.drawer), "controlPlaneTemplate");

    await closeTheWindow(
      `the details of the KubeadmControlPlaneTemplate from those of ${kind} ${name}`,
      [id, "controlPlaneTemplate"],
      CONTROL_PLANES.drawer,
      start,
    );
    return read;
  }

  // The tree of the Cluster of the session, and, at the address of its node, the details of an object over it.
  function theTree(id?: SubjectId): Promise<Locator> {
    const details = id === undefined ? {} : { details: nodeIdOf(subject(id)) };

    return openTree(opened().frame, EVENTS_NAMESPACE, subject("cluster").name, details);
  }

  // Opens the tree, with the details of an object over it or with none, and keeps the window of its requests once each
  // view has its list and its watch (step 3). It reads no row: the live part of step 2 changed some.
  async function windowOfTheTree(id?: SubjectId) {
    const { frame } = opened();

    await throughTheClusters();

    const start = Date.now();
    const tree = await theTree(id);
    const fieldSelectors = [WARNINGS_SELECTOR];
    let what = "the tree with no details";

    if (id !== undefined) {
      const { kind, name, uid } = subject(id);

      what = `the tree with the details of ${kind} ${name}`;
      fieldSelectors.push(selectorOf(uid));
      await until(
        `the details titled ${kind}: ${name}`,
        async () => (await titleOf(detailsOf(frame))) === `${kind}: ${name}`,
      );
    }
    await settledRows(tree);
    await expect
      .poll(
        () =>
          eventRequestProblemsOfViews(requestsBetween(eventRecorder?.requests() ?? [], start), {
            namespace: EVENTS_NAMESPACE,
            fieldSelectors,
          }),
        { ...viewTimeout, message: what },
      )
      .toEqual([]);
    await rendered(tree);
    windows.push({ what, from: start, to: Date.now(), fieldSelectors });
  }

  async function closeTheDetailsOfTheTree() {
    const { frame } = opened();

    await frame.getByTestId("capi-tree-details-close").click();
    await until("the details of the node to close", async () => (await titleOf(detailsOf(frame))) === null);
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one, through the helpers that
  // the walk of the pass and the restricted session share (SPEC-0007, P8, P12), the element of `keep` in view.
  async function shot(file: string, keep?: string) {
    const { session, frame } = opened();

    if (screenshotsFolder() === undefined) return;
    if (keep !== undefined) {
      await frame
        .locator(keep)
        .first()
        .evaluate((element) => element.scrollIntoView({ block: "end" }));
    }
    expect(await settle(session.window, { keepScroll: keep }), file).toEqual([]);
    await shoot(session.window, file);
  }

  // The cells that hold a Warning or count some, with the events of the session at a moment of its steps.
  function warningsAt(when: Parameters<typeof warningCells>[2]): ExpectedEventsCell[] {
    if (subjects === undefined) throw new Error("The objects of the session are not there");

    const cells = warningCells(subjects, secondWorkerNode(), when);

    if (!process.env.TEST_PLANT_EVENTS_CELL) return cells;
    return cells.map((cell) => (cell.id === nodeIdOf(subject("kubeadmConfig")) ? { ...cell, own: "None" } : cell));
  }

  // The node of the second worker, which is no subject of an event: the Machine that owns the KubeadmConfig with a
  // Warning, by the file of that KubeadmConfig, since no rule gives the two one name.
  function secondWorkerNode(): string {
    const { name } = subject("kubeadmConfig");
    const owner = OBJECTS.find((object) => object.kind === "KubeadmConfig" && object.metadata.name === name)?.metadata
      .ownerReferences?.[0];

    if (owner === undefined) throw new Error(`The KubeadmConfig ${name} has no owner in its file`);
    return nodeIdOf({ ...subject("worker"), name: owner.name });
  }

  beforeAll(async () => {
    // What a run that was killed left goes first.
    removeObjects(cluster, EVENTS_NAMESPACE);
    wrote(`deleted the namespace ${EVENTS_NAMESPACE}, if a run that was killed left it`);
    applyObjects(cluster, EVENTS_NAMESPACE, OBJECTS);
    wrote(
      `applied ${OBJECTS.length} objects, those of healthy, a MachinePool and an IPAddressClaim, in ${EVENTS_NAMESPACE}`,
    );
    subjects = eventSubjects(
      printedObjects(
        cluster.kubectl([
          ...["get", fixtureResourcesOn("definitions").join(",")],
          ...["--namespace", EVENTS_NAMESPACE, "--output", "json"],
        ]),
      ),
    );
    planned = plannedEvents(subjects, Date.now());
    eventsApart(["create", "--filename", "-"], manifestOf(planned.events));
    wrote(`created ${planned.events.length} Events in ${EVENTS_NAMESPACE}`);
    if (process.env.TEST_PLANT_EVENTS_ROW) {
      const [first, ...others] = planned.rows.worker;

      planned = { ...planned, rows: { ...planned.rows, worker: [{ ...first, count: "70" }, ...others] } };
    }

    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    eventRecorder = recordEventRequests(session.window);
    await installExtension(session);
    // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    await throughTheClusters();
    await selectNamespaces(frame, [EVENTS_NAMESPACE]);
    from = Date.now();
    if (screenshotsFolder() !== undefined) {
      makeScreenshotsFolder();
      // Once, before a drawer is open, so that no click of a screenshot is one outside a drawer: the entry stays so.
      await expandRootEntry(frame);
    }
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

    // The last errors that no case gave, before the namespace that the frame reads goes.
    const errors = await attempt(async () => {
      await session?.stopCollecting();
      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    recorder?.stop();
    eventRecorder?.stop();
    await attempt(() => removeObjects(cluster, EVENTS_NAMESPACE), undefined);

    const left = await attempt(
      () => cluster.kubectl(["get", "namespace", EVENTS_NAMESPACE, "--ignore-not-found", "--output", "name"]).trim(),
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
  }, 600 * 1000);

  it("shows the theme that the run names, in the root frame and in the frame of the cluster", async () => {
    const { session, frame } = opened();

    await checkTheme([
      ["the root frame", session.window],
      ["the frame of the cluster", frame],
    ]);
  });

  it(
    "step 1: shows the events of each object in its details over the list of its kind, the Cluster, two Machines, the MachineDeployment, the MachineSet, the MachinePool, the control plane, the ClusterClass, the ClusterResourceSet and the IPAddressClaim, the newest first, with their words (P1, P4, P6)",
    async () => {
      const { session, frame } = opened();

      for (const [id, list] of LISTED) await fromItsList(id, list);

      // The time of a row is that of its Event: its instant in the tooltip, read in one row (P4).
      await fromItsList("worker", MACHINES, async () => {
        const cell = frame
          .getByTestId(MACHINES.drawer)
          .getByTestId(EVENTS_IDS.row)
          .first()
          .getByTestId("capi-event-instant");
        const [instant] = await tooltipLines(frame, session.window, cell);

        expect(Date.parse(instant), `the tooltip of Last seen says ${instant}`).toBe(
          expectedRows("worker")[0].lastSeen,
        );
      });
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 1: shows the events of the KubeadmControlPlaneTemplate, which has no list, in its details, opened from those of the control plane made from it and from those of the ClusterClass that names it (P1, P6; SPEC-0011, P13)",
    async () => {
      for (const [id, list] of NAME_THE_TEMPLATE) await theTemplateFrom(id, list);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 1: shows the events of every object of the tree in the details of its node, those of a KubeadmConfig too, with the line of the newest Warning, the button past 20 rows and the link of a reason to the details of the host (P1, P4, P6)",
    async () => {
      const { session, frame } = opened();
      const drawer = detailsOf(frame);
      const hostDetails = frame.locator(".KubeObjectDetails");

      await theTree();
      for (const id of IN_THE_TREE) {
        await navigateCluster(frame, treeAddress(EVENTS_NAMESPACE, subject("cluster").name, nodeIdOf(subject(id))));
        await sectionShows(drawer, id);

        if (id === "controlPlane") {
          // The first line brings the section into view and gives its title the focus, and opens nothing (P4).
          await shot("events-first-line.png");
          await drawer.getByTestId(EVENTS_IDS.newestWarning).click();

          const title = drawer.getByTestId(EVENTS_IDS.title);

          await until("the title of the section to take the focus, in view", () =>
            title.evaluate((element) => {
              const box = element.getBoundingClientRect();

              return element === document.activeElement && box.top >= 0 && box.bottom <= window.innerHeight;
            }),
          );
          expect(await titleOf(drawer)).toBe(`KubeadmControlPlane: ${subject(id).name}`);
          await shot("events-details.png", `[data-testid="${EVENTS_IDS.section}"]`);
        }

        if (id === "machineSet") {
          const more = drawer.getByTestId(EVENTS_IDS.more);
          const isFocused = () => more.evaluate((element) => element === document.activeElement);
          const all = expectedRows(id);

          await more.click();
          await expect
            .poll(async () => eventRowProblems((await readEventsSection(drawer)).rows, all), viewTimeout)
            .toEqual([]);
          expect((await readEventsSection(drawer)).more).toEqual({
            text: `Show the newest ${NEWEST}`,
            expanded: "true",
          });
          expect(await isFocused(), "the button keeps the focus as it shows all").toBe(true);
          await shot("events-many.png", `[data-testid="${EVENTS_IDS.more}"]`);
          await more.click();
          await expect
            .poll(
              async () => eventRowProblems((await readEventsSection(drawer)).rows, all.slice(0, NEWEST)),
              viewTimeout,
            )
            .toEqual([]);
          expect((await readEventsSection(drawer)).more).toEqual({
            text: `Show all ${all.length} events`,
            expanded: "false",
          });
          expect(await isFocused(), "the button keeps the focus as it shows the newest").toBe(true);
        }

        if (id === "worker") {
          const [first] = expectedRows(id);
          const address = `/api/v1/namespaces/${EVENTS_NAMESPACE}/events/${first.name}`;

          // The details of the host for the Event, over those of the extension, which stay (SPEC-0004, P18).
          await drawer.getByTestId(EVENTS_IDS.row).first().getByTestId("capi-event-reason").locator("a").click();
          await until(
            `the details of the host for the Event ${first.name}`,
            async () => (await titleOf(hostDetails)) === `Event: ${first.name}`,
          );
          expect(new URL(frame.url()).searchParams.get("kube-details")).toBe(address);
          await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
          await hostDetails.waitFor({ state: "detached", ...viewTimeout });
          expect(await titleOf(drawer)).toBe(`Machine: ${subject(id).name}`);
        }
      }
      await closeTheDetailsOfTheTree();
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 1: shows the rows that the details of the host show of the same object, but for the type and for the message that it does not show (P4; E1)",
    async () => {
      const { session, frame } = opened();
      const hostDetails = frame.locator(".KubeObjectDetails");
      const drawer = detailsOf(frame);
      // Every row of the section of an object, in its details over the tree.
      const rowsInTheTree = async (id: SubjectId) => {
        await theTree(id);
        await sectionShows(drawer, id);
        if (expectedRows(id).length > NEWEST) {
          await drawer.getByTestId(EVENTS_IDS.more).click();
          await expect
            .poll(async () => (await readEventsSection(drawer)).rows.length, viewTimeout)
            .toBe(expectedRows(id).length);
        }
        return (await readEventsSection(drawer)).rows;
      };

      const compare = async (id: SubjectId, rows: readonly ReadEventRow[]) => {
        const object = subject(id);

        await throughTheClusters();
        await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLinkOf(object))}`);
        await until(
          `the details of the host of ${object.kind} ${object.name}`,
          async () => (await titleOf(hostDetails)) === `${object.kind}: ${object.name}`,
        );
        await expect
          .poll(async () => hostRowProblems(rows, await readHostEventRows(frame)), {
            ...viewTimeout,
            message: `the events of ${object.kind} ${object.name} in the details of the host`,
          })
          .toEqual([]);
        await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
        await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      };

      // The MachinePool and the IPAddressClaim are in no tree: their rows, fewer than the section draws before its
      // button, are those over their lists.
      for (const [id, list] of LISTED) {
        await compare(id, IN_THE_TREE.includes(id) ? await rowsInTheTree(id) : (await fromItsList(id, list)).rows);
      }

      const [[id, list]] = NAME_THE_TEMPLATE;

      await compare("controlPlaneTemplate", (await theTemplateFrom(id, list)).rows);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 2: says in the column Events of the tree which objects have a Warning, how many are under a row, expanded or not, and matches the search for Warning alone (P9, P10)",
    async () => {
      const { session, frame } = opened();
      const tree = await theTree();

      await expandAll(tree);

      const opening = await settledRows(tree);
      const ids = opening.map((row) => row.id);
      const warnings = warningsAt("first");
      const cells = cellsOfRows(ids, warnings);

      // Every node of the tree, so that no row that the check of the cells expects is one that the page chose.
      expect(outlineOfRows(opening)).toEqual(outlineRows(EXPECTED_TREES.healthy));
      expect(ids, "the rows that have a cell written by hand").toEqual(
        expect.arrayContaining(warnings.map((cell) => cell.id)),
      );
      await expect.poll(async () => eventsCellProblems(await settledRows(tree), cells), viewTimeout).toEqual([]);

      // A Warning is no state: the control plane stays Healthy (E8).
      const controlPlane = opening.find((row) => row.id === nodeIdOf(subject("controlPlane")));

      expect(controlPlane?.health?.word).toBe("Healthy");

      // The tooltip: each reason once, the newest first, with its age, then the newest under the row; never a message.
      const lines = await tooltipLines(
        frame,
        session.window,
        (await rowInView(tree, nodeIdOf(subject("controlPlane")))).getByTestId("capi-tree-events"),
      );

      expect(lines).toEqual([
        expect.stringMatching(/^FailedScaleUp, \d+[smhd]/),
        expect.stringMatching(/^ControlPlaneUnhealthy, \d+[smhd]/),
        expect.stringMatching(/^1 below, the newest: Failed to retrieve Node by ProviderID, on Machine .+, \d+[smhd]/),
      ]);
      await shot("events-tree.png");

      // A collapsed row still counts what is under it.
      const machineSet = nodeIdOf(subject("machineSet"));
      const under = (rowId: string) => settledRows(tree).then((rows) => rows.find((row) => row.id === rowId));

      await (await rowInView(tree, machineSet)).getByTestId("capi-tree-expander").click();
      await until("the row of the MachineSet to collapse", async () => (await under(machineSet))?.expanded === "false");

      const collapsed = await settledRows(tree);
      const shown = new Set(collapsed.map((row) => row.id));

      expect(shown.has(nodeIdOf(subject("worker"))), "a worker shows under the collapsed row").toBe(false);
      expect(
        eventsCellProblems(
          collapsed,
          cells.filter((cell) => shown.has(cell.id)),
        ),
      ).toEqual([]);
      await (await rowInView(tree, machineSet)).getByTestId("capi-tree-expander").click();
      await until("every row to be back", async () => (await settledRows(tree)).length === opening.length);

      // The search matches the word of the four cells, and keeps the rows above them; the counts match nothing.
      const search = frame.getByTestId("capi-tree-page").locator('input[placeholder^="Search"]');
      const matches = frame.getByTestId("capi-tree-matches");
      const matchesSay = (words: string) => async () =>
        (await matches.count()) > 0 && (await matches.textContent()) === words;

      await search.fill("Warning");
      await until("the matches of Warning", matchesSay("4 nodes match"));
      await expect
        .poll(async () => (await settledRows(tree)).map((row) => row.id), viewTimeout)
        .toEqual(ids.filter((id) => warnings.some((cell) => cell.id === id)));
      await search.fill("below");
      await until("the matches of below, which are none", matchesSay("0 nodes match"));
      await search.fill("");
      await until("the search to be cleared", async () => (await matches.count()) === 0);
      await until("every row to be back", async () => (await settledRows(tree)).length === opening.length);
      expect(outlineOfRows(await settledRows(tree))).toEqual(outlineOfRows(opening));
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 2: follows the events with no reload and no new list: the count of a row of the open section, and the cells of the tree as a Warning comes and as one goes (P5, P11)",
    async () => {
      const { session, frame } = opened();
      const tree = await theTree("worker");
      const drawer = detailsOf(frame);

      await sectionShows(drawer, "worker");
      await expandAll(tree);

      const ids = (await settledRows(tree)).map((row) => row.id);
      const cellsFollow = (when: Parameters<typeof warningCells>[2]) => {
        const cells = cellsOfRows(ids, warningsAt(when));

        return expect.poll(async () => eventsCellProblems(await settledRows(tree), cells), viewTimeout).toEqual([]);
      };

      await cellsFollow("first");
      // Both watches are there before the first write, and a reload of the frame would take the mark away.
      await expect
        .poll(
          () =>
            requestsBetween(eventRecorder?.requests() ?? [], from)
              .map(({ url }) => new URL(url).searchParams)
              .filter((query) => query.has("watch"))
              .slice(-2)
              .map((query) => query.get("fieldSelector"))
              .sort(),
          viewTimeout,
        )
        .toEqual([selectorOf(subject("worker").uid), WARNINGS_SELECTOR].sort());
      await frame.evaluate(() => {
        document.documentElement.dataset.capiEventsSession = "live";
      });

      const mark = Date.now();
      const [drained, noded] = expectedRows("worker");
      const now = Math.floor(Date.now() / 1000) * 1000;

      // The count of the newest event grows (P5).
      eventsApart([
        ...["patch", "events.v1.", drained.name, "--type", "merge"],
        ...["--patch", JSON.stringify({ count: 8, lastTimestamp: new Date(now).toISOString().replace(".000Z", "Z") })],
      ]);
      wrote(`raised the count of the Event ${drained.name} to 8`);
      await expect
        .poll(
          async () => eventRowProblems((await readEventsSection(drawer)).rows, [{ ...drained, count: "8" }, noded]),
          viewTimeout,
        )
        .toEqual([]);

      // A Warning about an object that has none (P11).
      const added = addedWarning(subject("machineDeployment"), Date.now());

      eventsApart(["create", "--filename", "-"], manifestOf([added]));
      wrote(`created the Event ${added.metadata.name}`);
      await cellsFollow("added");

      // The only Warning of an object goes, as when the cluster deletes it (E12).
      const [violation] = expectedRows("kubeadmConfig");

      eventsApart(["delete", "events.v1.", violation.name]);
      wrote(`deleted the Event ${violation.name}`);
      await cellsFollow("deleted");

      expect(await frame.evaluate(() => document.documentElement.dataset.capiEventsSession)).toBe("live");
      expect(
        requestsBetween(eventRecorder?.requests() ?? [], mark)
          .filter(({ url }) => !new URL(url).searchParams.has("watch"))
          .map(({ url }) => url),
        "the lists of the Events since the first write",
      ).toEqual([]);
      await closeTheDetailsOfTheTree();
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it.runIf(process.env.TEST_PLANT_EVENTS_LIST)(
    "plants a list of the Events of the namespace with no selector from the frame of the cluster while a drawer is open, which step 3 sees",
    async () => {
      await fromItsList("controlPlaneMachine", MACHINES, async () => {
        await opened().frame.evaluate(async (namespace) => {
          await fetch(`${location.origin}/api-kube/api/v1/namespaces/${namespace}/events`);
        }, EVENTS_NAMESPACE);
      });
    },
    stepTimeout,
  );

  it(
    "step 3: reads the events once, by a selector: one list and one watch for the details of each object, over the list of its kind or over the tree, and one of each for the tree (P2, P8)",
    async () => {
      const { session, frame } = opened();

      // The worker, whose rows the live part of step 2 changed, is left out: the control plane Machine stands for a
      // drawer of this step, beside those that the steps before it opened.
      await fromItsList("controlPlaneMachine", MACHINES);
      await windowOfTheTree();
      // Those of a kind with no list: their details open over the tree alone, whose own read goes on beside theirs.
      for (const id of TREE_ONLY) await windowOfTheTree(id);
      await navigateCluster(frame, extensionPageAddress(CLUSTERS.page));

      const requests = eventRecorder?.requests() ?? [];
      const problems = windows.flatMap(({ what, from, to, fieldSelectors }) =>
        eventRequestProblemsOfViews(requestsBetween(requests, from, to), {
          namespace: EVENTS_NAMESPACE,
          fieldSelectors,
        }).map((problem) => `${what}: ${problem}`),
      );

      console.log(`step 3 read ${requests.length} requests for Events, ${windows.length} windows`);
      expect(problems).toEqual([]);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on the worker of the session, which step 4 sees",
    async () => {
      const { namespace, name } = subject("worker");

      // The namespace goes with its objects at the end of the session, and the label with it.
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

  it("step 4: sends no request but a GET from the frames, to any group, none that reads a Secret, none at v1beta1, and none for a KubeadmConfig from the pages of the lists or their details (Safety)", async () => {
    const sent = recorder?.requests() ?? [];
    const requests = requestsBetween(sent, from);
    const written = writesOfAnyGroup(requests);
    const ofSecrets = secretRequests(requests);
    const atV1beta1 = v1beta1Requests(requests);
    const ofKubeadmConfigs = kubeadmConfigRequests(requestsWithin(requests, listWindows));

    console.log(`the writes of the session, made through the scripts:\n${writes.join("\n")}`);
    console.log(
      `the check of Safety read ${requests.length} requests, ${listWindows.length} windows of the pages of the lists`,
    );
    expect(requests.length, "the requests that the check reads").toBeGreaterThan(0);
    expect(listWindows.length, "the windows that the check reads").toBeGreaterThan(0);
    expect([
      ...(written.length === 0 ? [] : [`The frames sent requests other than a GET:\n${requestLines(written)}`]),
      ...(ofSecrets.length === 0 ? [] : [`The frame read a Secret:\n${requestLines(ofSecrets)}`]),
      ...(atV1beta1.length === 0
        ? []
        : [`The frame asked for a kind of Cluster API at v1beta1:\n${requestLines(atV1beta1)}`]),
      ...(ofKubeadmConfigs.length === 0
        ? []
        : [`The frame asked for KubeadmConfigs from the page of a list:\n${requestLines(ofKubeadmConfigs)}`]),
    ]).toEqual([]);
    expect(await opened().session.newErrors()).toEqual([]);
  });
});
