/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the control planes (SPEC-0011, "Tests", "In Freelens, on the definitions and the fixtures"), on the
// cluster of the definitions of Cluster API with the fixtures of every state, each state in its namespace, which the
// integration workflow applies with `pnpm e2e:fixtures:up all` less than 25 minutes before its end, in its full scope
// alone. Its cases, each with what it would show of a view that is wrong:
// 1. every row of the list, the namespaces of every state selected, in the default order, against the rows that
//    `control-plane-expectations.ts` writes and against what the model and the cells give each control plane on the
//    objects read back through the scripts, and the tooltip of the Status of `control-plane-remediating`, both lines of
//    the message of its `Available`: a control plane of a provider that is missing, a row out of its place, other words
//    in a cell, a Cluster that is no link, a message cut to its first line (P1, P2, P3, P9, P16);
// 2. the details of ten control planes, of both forms: a section that is missing or out of its place, or that says other
//    words (P5, P12, P14, P16);
// 3. the table of the Members of every KubeadmControlPlane of case 2, cell by cell, against what the model gives its
//    Machines: a Machine left out or out of its place, the health of one before what it is doing, a condition of another
//    one, a reason that is not that of the Machine (P10);
// 4. the boxes of that table at the width at which the drawer of the host opens, at three widths under it, at the floor of
//    the table and at the least width of the drawer, which its handle sets, for a table of one Machine, of two, of three
//    and for the widest: a mark that is cut, a step taken before its turn or late, a floor that is another one, a drawer
//    that scrolls sideways (P10);
// 5. the count of the Machines, which opens the page of the Machines under the chip of the control plane, and back, and a
//    member, which opens the details of its Machine, and back: a door to another place, a step that the history lost
//    (P11);
// 6. the template that a control plane was made from, with "not set" in each row that its spec leaves unset, the
//    threshold of another one, and the ClusterClass among its owners, whose details open the template again: a value that
//    the view made up, a door to another object (P13);
// 7. a template that is not there: a spinner that never ends, words that blame the cluster, or a second `get` (P13);
// 8. the panel in the details of the host of a control plane, with `default` alone selected, and the same control plane
//    from the tree of its Cluster, with the sections of the details of the page: a section that one place words in its own
//    way, a door in the tree that leaves it (P5, P15);
// 9. a control plane of a namespace that the filter does not select, opened by its address: details that need the row (P7);
// 10. a condition of a member that a write changes while its control plane is open: a table that follows its control plane
//    alone, or that the page has to load again to follow its Machines (P10, P15);
// 11. last, "Safety".
// The cases of the restricted identity are in `clusters-restricted.tests.ts`.
//
// It reaches the cluster through the scripts alone, with `openDefinitions`, which check the target before every request,
// never on the current context, and fails on any error of either process. It writes one thing on the cluster, the reason
// of one condition of one Machine, in case 10, which puts it back, also after a failure.
//
// Its check of "Safety" (SPEC-0011, "Safety"): every request of the frame to the groups that the views read is a GET, a
// list or a watch, and every object of the fixtures has the version that it had, but for the Machine that case 10 wrote,
// which has the one that the last write of the session gave it; from the moment at which the frame first showed the page
// of the control planes, no request reads a Secret, none asks for a kind of Cluster API at `v1beta1`, none asks for a
// KubeadmConfig or a KubeadmConfigTemplate, those of the tree, which lists them, left out, and the only requests for the
// KubeadmControlPlaneTemplates are the `get`s of the templates that the session opened, by their names; and none asks for
// a KubeadmControlPlaneTemplate or a KubeadmConfigTemplate while the frame shows the page of the ClusterClasses. Its
// planted runs, each a branch of that case, which fails on its own assertion, so that a run with none registers no
// planted case: TEST_PLANT_WRITE patches a label of the control plane of `healthy` from the frame, removed at the end of
// the session, also after a failure; TEST_PLANT_SECRET_READ lists the Secrets of its namespace;
// TEST_PLANT_KUBEADM_CONFIG_READ lists its KubeadmConfigs and its KubeadmConfigTemplates; TEST_PLANT_V1BETA1_READ lists
// its KubeadmControlPlanes at `v1beta1`; TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST lists its KubeadmControlPlaneTemplates;
// and TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES gets the template of `healthy`, which the session opened, by its
// name while the frame shows the page of the ClusterClasses.
//
// The rows hold while the fixtures are young, as those of the session of the Machines: the session fails at its start,
// saying so, when the Clusters of the fixtures were created more than 25 minutes before it. It fails at its start too
// when the profile holds the Kamaji extension. The width that case 4 gives the drawer is kept by the host in the storage
// of its profile, so the case puts the first one back, also when a check failed.

import * as path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, fixtureResourcesOn, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import { CONTROL_PLANE_TEMPLATE_WORDS } from "../../src/common/views/words";
import { kubeadmTemplateRequests } from "./cluster-classes-checks";
import {
  CLUSTER_CLASSES_PAGE,
  clusterClassDetailsOf,
  clusterClassDrawer,
  openClusterClassesPage,
  settledView,
} from "./cluster-classes-page";
import {
  CONTROL_PLANES_ORDER,
  EXPECTED_CONTROL_PLANE_DETAILS,
  EXPECTED_CONTROL_PLANES,
  linesOfAvailable,
  membersOfState,
  namedControlPlane,
  templateOfState,
} from "./control-plane-expectations";
import {
  CONTROL_PLANE_ROW_KINDS,
  controlPlaneDetailsProblems,
  controlPlaneRowProblems,
  kubeadmConfigurationRequests,
  membersBoxesProblems,
  membersProblems,
  modelControlPlaneRows,
  modelMembers,
  modelMembersLayout,
  templateRequestsNotAllowed,
} from "./control-planes-checks";
import {
  CONTROL_PLANE_COLUMNS,
  CONTROL_PLANE_DRAWER,
  CONTROL_PLANE_LIST,
  CONTROL_PLANE_TEMPLATE_SECTIONS,
  CONTROL_PLANES_PAGE,
  controlPlaneAddressOf,
  controlPlaneDetailsOf,
  controlPlaneDrawer,
  controlPlaneRow,
  controlPlaneRows,
  controlPlaneTemplateOf,
  openControlPlanesPage,
  readControlPlaneSections,
  readMembers,
  readMembersBoxes,
  readTemplateSections,
} from "./control-planes-page";
import { DRAWER_WIDTH, firstDrawerWidth, LEAST_DRAWER_WIDTH, setDrawerWidth } from "./drawer-width";
import { refusalsNotSeen } from "./expected-refusals";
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
import { rowsOfList, searchList } from "./list-page";
import { orderProblems, sharedSectionDifferences } from "./machines-checks";
import { MACHINES_PAGE, machineDetailsOf } from "./machines-page";
import { requestLines, requestsBetween, requestsWithin, secretRequests, v1beta1Requests } from "./request-checks";
import { writesOfTheFrame } from "./tree-checks";
import { TREE_CLUSTERS } from "./tree-expectations";
import { openTree, rendered, titleOf, tooltipLines, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { MemberLayout } from "../../src/common/views/member-columns";
import type { ControlPlaneAddress, ReadMembersBoxes } from "./control-planes-page";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };

// The size of the window of the session, as the sessions of the tree and of the Machines have it.
const VIEWPORT = { width: 1280, height: 900 };

// The minutes after the apply of the fixtures within which the rows of case 1 hold.
const WINDOW_MINUTES = 25;

const GROUP = "controlplane.cluster.x-k8s.io";
const TEMPLATE_KIND = "KubeadmControlPlaneTemplate";
const CONTROL_PLANES = Object.keys(CONTROL_PLANE_ROW_KINDS).filter((kind) => kind.endsWith("ControlPlane"));

// The control planes whose table of the Members case 4 measures: one Machine at rest, two that are not up to date, three
// with one that is remediated, and the widest floor of the fixtures, an upgrade.
const MEASURED = ["healthy", "machine-states", "control-plane-remediating", "topology-pending"];

// The rows of the details of a template that say "not set" of a spec that leaves them unset (P13).
const TEMPLATE_ROWS = [
  "capi-template-details-rollout-strategy",
  "capi-template-details-rollout-threshold",
  "capi-template-details-remediation-max-retries",
  "capi-template-details-remediation-retry-period",
  "capi-template-details-remediation-min-healthy-period",
];

const repository = path.resolve(import.meta.dirname, "..", "..");
const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

function setOf(state: string): KubeObject[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state));
}

// The one object of a kind that the files of a state hold, by its name.
function nameIn(state: string, kind: string): string {
  const found = setOf(state).filter((object) => object.kind === kind);

  if (found.length !== 1) throw new Error(`The files of ${state} hold ${found.length} ${kind} objects, not one`);
  return found[0].metadata.name;
}

// The control planes that the files of every state hold, of every kind that the list shows.
const CONTROL_PLANES_OF_THE_FILES = states.flatMap((state) =>
  setOf(state.name).filter((object) => CONTROL_PLANES.includes(object.kind)),
).length;

const HEALTHY_PLANE = namedControlPlane("healthy");
const HEALTHY = HEALTHY_PLANE.namespace;
const HEALTHY_CLUSTER = nameIn("healthy", "Cluster");
const HEALTHY_CLASS = nameIn("healthy", "ClusterClass");
const HEALTHY_TEMPLATE = templateOfState("healthy");
const PAGE_ADDRESS = extensionPageAddress(CONTROL_PLANES_PAGE);
const CLASSES_ADDRESS = extensionPageAddress(CLUSTER_CLASSES_PAGE);
const CLUSTERS_ADDRESS = extensionPageAddress("clusters");

// A KubeadmControlPlaneTemplate of a namespace, as the address of the page names it, and its path in the API.
const templateIn = (namespace: string, name: string) => ({ kind: TEMPLATE_KIND, namespace, name });
const templatePath = (namespace: string, name: string) =>
  `/apis/${GROUP}/v1beta2/namespaces/${namespace}/kubeadmcontrolplanetemplates/${name}`;

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the control planes: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const reachable = await appReady({ cluster: true, namespace: namedControlPlane("control-plane-single").namespace });
const definitions = reachable ? await open() : undefined;

describe.skipIf(definitions === undefined)("the page of the control planes", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of the Secrets, of v1beta1, of the KubeadmConfigs and of every
  // kubeadm template: the first time that the frame showed the page of the control planes.
  let safetyFrom = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows the page of the ClusterClasses, which read no kubeadm template, and those in
  // which it shows the tree of a Cluster, which reads the KubeadmConfigs.
  const classWindows: { from: number; to?: number }[] = [];
  const treeWindows: { from: number; to?: number }[] = [];
  // The templates that the session opened, the only ones that a request may ask for.
  const templatesOpened: { namespace: string; name: string }[] = [];
  let before: Map<string, string> | undefined;
  // The version that the last write of the session gave an object, which the check of the versions expects.
  const ownWrites = new Map<string, string>();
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

  // A window opens before the frame goes to a page, so that the lists that the page sends as it mounts are in it, and
  // closes before the session takes the frame elsewhere.
  function opens(windows: { from: number; to?: number }[]) {
    if (windows.length > 0 && windows.at(-1)?.to === undefined) return;
    windows.push({ from: Date.now() });
  }

  function closes(windows: { from: number; to?: number }[]) {
    const last = windows.at(-1);

    if (last !== undefined && last.to === undefined) last.to = Date.now();
  }

  // The address of the frame: its path and the parameters that the pages read.
  function addressOf(): { page: string; owner: string; details: string; kubeDetails: string } {
    const url = new URL(opened().frame.url());
    const read = (parameter: string) => url.searchParams.get(parameter) ?? "";

    return { page: url.pathname, owner: read("owner"), details: read("details"), kubeDetails: read("kube-details") };
  }

  // The page of the Clusters, shown in the place of a page whose requests a window of the session is for, or of the page
  // that the host restored as the cluster opened.
  async function throughTheClusters() {
    const { frame } = opened();

    await navigateCluster(frame, CLUSTERS_ADDRESS);
    await until(
      "the page of the Clusters to show in the place of the page before, with no tree left",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0,
    );
  }

  // The details of a control plane on its page, opened by their address, once they show it with no spinner.
  async function detailsByAddress(controlPlane: ControlPlaneAddress): Promise<Locator> {
    await openControlPlanesPage(opened().frame, { details: controlPlaneAddressOf(controlPlane) });
    return controlPlaneDetailsOf(opened().frame, controlPlane);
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
  // those of the namespaces of the fixtures alone. The control planes among them carry their kubeadm configuration, so
  // the session writes none of them in its log.
  function rowObjects(): KubeObject[] {
    const listed = JSON.parse(
      scripts().kubectl([
        "get",
        Object.values(CONTROL_PLANE_ROW_KINDS).join(","),
        "--all-namespaces",
        "--output",
        "json",
      ]),
    ) as { items?: KubeObject[] };

    return (listed.items ?? []).filter((object) => namespaces.includes(object.metadata.namespace ?? ""));
  }

  // One Back in the history of the frame, which the router of the host follows on its `popstate` event, to an address
  // that the frame had.
  async function backTo(what: string, address: ReturnType<typeof addressOf>) {
    await opened().frame.evaluate(() => history.back());
    await until(`the address of ${what} again after one Back`, async () => {
      const now = addressOf();

      return now.page === address.page && now.details === address.details && now.owner === address.owner;
    });
  }

  // The button of a view that opens an object, by what it says that it opens.
  const doorOf = (view: Locator, opens: string) => view.locator(`button[data-capi-opens="${opens}"]`);

  // The sections of the details of the host, in their order on the page, by the first element of each: the metadata of
  // the host, the panel of the extension and the custom resource section of the host (SPEC-0004, P16).
  function hostSections(): Promise<string[]> {
    return opened().frame.evaluate((panel) => {
      const content = document.querySelector(".KubeObjectDetails .drawer-content");
      const items = [...(content?.querySelectorAll(".DrawerItem") ?? [])];
      const sections: [string, Element | null | undefined][] = [
        ["metadata", items.find((item) => item.querySelector(":scope > .name")?.textContent === "Created")],
        ["panel", content?.querySelector(`[data-testid="${panel}"]`)],
        ["custom resource", content?.querySelector(".CustomResourceDetails")],
      ];

      return sections
        .filter((entry): entry is [string, Element] => entry[1] instanceof Element)
        .sort(([, one], [, other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map(([name]) => name);
    }, `${CONTROL_PLANE_DRAWER}-view`);
  }

  // The boxes of the table of the Members once the table has the steps of the width that its box has now, which it takes
  // a frame and more after the drawer changed it. Boxes that never have them are given as they are, and the check of the
  // boxes says which steps they lack.
  async function boxesOf(view: Locator, layoutAt: (boxWidth: number) => MemberLayout): Promise<ReadMembersBoxes> {
    let boxes = await readMembersBoxes(view);

    await until("the table of the Members to have the steps of its width", async () => {
      boxes = await readMembersBoxes(view);
      return boxes.steps.join(" ") === layoutAt(boxes.boxWidth).steps.join(" ");
    }).catch(() => undefined);
    return boxes;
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
    // leaves it for the page of the Clusters before the filter changes and before the check of "Safety" begins.
    await throughTheClusters();
    await selectNamespaces(frame, namespaces);
    safetyFrom = Date.now();
    await openControlPlanesPage(frame);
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
    "lists every control plane of the fixtures, of every provider, the namespaces of every state selected, in the default order, each row with its Cluster, Kind, Replicas, Version, Initialized, Activity, Condition and Status, and the whole message of a Status in its tooltip (1; P1, P2, P3, P9, P16)",
    async () => {
      const page = await openControlPlanesPage(opened().frame);
      const titles = (await page.getByTestId("capi-control-planes-head").allTextContents()).map((title) =>
        title.trim(),
      );

      expect(titles, "the titles of the columns").toEqual([...CONTROL_PLANE_COLUMNS]);

      // The objects of the rows as the cluster holds them, read back before the rows, and the two moments between which
      // the session read the rows.
      const objects = rowObjects();
      const from = Date.now();
      const rows = await controlPlaneRows(page);
      const to = Date.now();
      const problems = orderProblems(
        rows.map((row) => `${row.namespace}/${row.name}`),
        CONTROL_PLANES_ORDER,
      );

      console.log(`the list read ${rows.length} rows`);
      expect(CONTROL_PLANES_ORDER.length, "the control planes that the session expects, and those of the files").toBe(
        CONTROL_PLANES_OF_THE_FILES,
      );
      expect(rows.length, "the rows of the list, and the control planes of the files").toBe(
        CONTROL_PLANES_OF_THE_FILES,
      );
      for (const [state, expected] of Object.entries(EXPECTED_CONTROL_PLANES)) {
        const { namespace } = namedControlPlane(state);

        for (const controlPlane of expected) {
          const read = rows.find((row) => row.namespace === namespace && row.name === controlPlane.name);

          problems.push(
            ...(read === undefined
              ? [`the control plane ${controlPlane.name} is not listed`]
              : [
                  ...controlPlaneRowProblems(read, controlPlane),
                  ...(read.clusterIsLink ? [] : [`${controlPlane.name}: the Cluster is not a link`]),
                ]
            ).map((problem) => `${state}: ${problem}`),
          );
        }
      }

      // Every row against what the model and the cells give its control plane on the objects read back, at either of the
      // two moments around the read, since a threshold may move a word between them.
      const [first, second] = [from, to].map((now) => modelControlPlaneRows(objects, now));

      for (const { namespace, expected } of first) {
        const read = rows.find((row) => row.namespace === namespace && row.name === expected.name);
        const later = second.find((row) => row.namespace === namespace && row.expected.name === expected.name);

        if (read === undefined) {
          problems.push(`${namespace}/${expected.name}: the cluster holds the control plane and the list shows none`);
          continue;
        }

        const atEither = [expected, ...(later === undefined ? [] : [later.expected])].map((each) =>
          controlPlaneRowProblems(read, each),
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
      expect(first.length, "the control planes that the cluster holds").toBe(CONTROL_PLANES_OF_THE_FILES);
      expect(problems).toEqual([]);

      // The Status whose message has two lines: the cell has the first, as the row above, and its tooltip both (P16).
      const { state, name } = namedControlPlane("control-plane-remediating");
      const status = (await controlPlaneRow(page, name)).getByTestId("capi-control-plane-status");

      expect(
        await tooltipLines(opened().frame, opened().session.window, status),
        `the tooltip of the Status of ${state}`,
      ).toEqual(linesOfAvailable(state));
      // The host keeps the search of the list, so the case leaves it empty and waits until the list no longer follows it.
      await searchList(page, "");
      await until(
        "the list to show other rows again after its search",
        async () => (await rowsOfList(page, CONTROL_PLANE_LIST).count()) > 1,
      );
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the details of the control planes of both forms, each with the sections that it has, in their order, and their words (2; P5, P12, P14, P16)",
    async () => {
      const problems: string[] = [];

      await selectNamespaces(
        opened().frame,
        EXPECTED_CONTROL_PLANE_DETAILS.map(({ namespace }) => namespace),
      );
      for (const expected of EXPECTED_CONTROL_PLANE_DETAILS) {
        // Every section that either form has, so that one of the other form is seen too.
        const read = await readControlPlaneSections(await detailsByAddress(expected), [
          ...new Set(EXPECTED_CONTROL_PLANE_DETAILS.flatMap(({ sections }) => sections)),
        ]);

        problems.push(...controlPlaneDetailsProblems(read, expected));
      }
      console.log(`read the details of ${EXPECTED_CONTROL_PLANE_DETAILS.length} control planes`);
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "shows in the Members of every KubeadmControlPlane its Machines, the oldest first, each cell as the model gives it on the objects read back (3; P10)",
    async () => {
      const planes = EXPECTED_CONTROL_PLANE_DETAILS.filter(({ kind }) => kind === "KubeadmControlPlane");
      const objects = rowObjects();
      const problems: string[] = [];
      let members = 0;

      await selectNamespaces(
        opened().frame,
        planes.map(({ namespace }) => namespace),
      );
      for (const controlPlane of planes) {
        const view = await detailsByAddress(controlPlane);
        const from = Date.now();
        const read = await readMembers(view);
        // At either of the two moments around the read, as the rows of case 1.
        const atEither = [from, Date.now()].map((now) =>
          membersProblems(read, modelMembers(objects, controlPlane, now)),
        );

        members += read.length;
        if (atEither.every((each) => each.length > 0)) {
          problems.push(...atEither[0].map((problem) => `${controlPlane.state}: ${problem}`));
        }
      }
      console.log(`compared ${members} members of ${planes.length} control planes with the model`);
      expect(members, "the Machines of the control planes in the files").toBe(
        planes.flatMap(({ state }) => membersOfState(state)).length,
      );
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "takes the steps of the table of the Members in their order as the drawer narrows, no mark, activity or end of a name cut, with the scroll in the box of the table alone under its floor (4; P10)",
    async () => {
      const { frame } = opened();
      const planes = MEASURED.map(namedControlPlane);
      const objects = rowObjects();
      const drawer = controlPlaneDrawer(frame);
      const problems: string[] = [];

      await selectNamespaces(
        frame,
        planes.map(({ namespace }) => namespace),
      );
      for (const controlPlane of planes) {
        const view = await detailsByAddress(controlPlane);
        const layoutAt = modelMembersLayout(objects, controlPlane, Date.now());

        try {
          // The profile keeps the width that a person or a run before gave the drawer.
          await firstDrawerWidth(drawer);

          const first = await boxesOf(view, layoutAt);
          const reads = [{ width: DRAWER_WIDTH, boxes: first }];
          // The width of the drawer at which the box has the width of the floor of the table, and three widths more on
          // the way down to it, where the steps are taken.
          const atFloor = Math.ceil(DRAWER_WIDTH - first.boxWidth + first.floor);
          const widths = [
            ...[0.75, 0.5, 0.25].map((part) => Math.round(atFloor + (DRAWER_WIDTH - atFloor) * part)),
            atFloor,
            LEAST_DRAWER_WIDTH,
          ].filter((width) => width >= LEAST_DRAWER_WIDTH && width < DRAWER_WIDTH);

          for (const width of [...new Set(widths)].sort((one, other) => other - one)) {
            await setDrawerWidth(opened().session.window, drawer, width);
            reads.push({ width, boxes: await boxesOf(view, layoutAt) });
          }
          for (const { width, boxes } of reads) {
            console.log(
              `${controlPlane.state} at ${width} px: a box of ${boxes.boxWidth} px, floor ${boxes.floor}, steps ${boxes.steps.join(", ") || "none"}, ${JSON.stringify(boxes.widths)}`,
            );
          }
          problems.push(...membersBoxesProblems(reads, layoutAt).map((problem) => `${controlPlane.state} ${problem}`));
        } finally {
          await firstDrawerWidth(drawer);
        }
      }
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    420 * 1000,
  );

  it(
    "opens the page of the Machines under the chip of a control plane from the count of its Machines, and the details of a member from its name, and goes back from both (5; P11)",
    async () => {
      const { frame } = opened();
      const { kind, name, state } = HEALTHY_PLANE;
      const owner = controlPlaneAddressOf(HEALTHY_PLANE);
      const machines = membersOfState(state);
      const [member] = machines;

      await selectNamespaces(frame, [HEALTHY]);

      const view = await detailsByAddress(HEALTHY_PLANE);
      const from = addressOf();
      const count = view.getByTestId("capi-control-plane-open-machines");
      const plural = `${machines.length} Machine${machines.length === 1 ? "" : "s"}`;

      expect(machines.length, "the Machines of the control plane in the files").toBeGreaterThan(0);
      expect(await count.getAttribute("data-capi-opens")).toBe(`owner:${owner}`);
      expect(await count.getAttribute("aria-label")).toBe(`Open the ${plural} of ${kind} ${name}`);
      await count.click();
      await until("the page of the Machines with the filter by the control plane", async () => {
        const now = addressOf();

        return now.page === extensionPageAddress(MACHINES_PAGE) && now.owner === owner;
      });

      const chip = frame.getByTestId("capi-machines-owner-chip");

      await chip.waitFor(viewTimeout);
      expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by ${kind} ${name}`);
      expect(await chip.textContent()).toContain(`${kind} ${name}`);
      await until(`the page of the Machines to list ${machines.join(", ")} alone`, async () => {
        const names = await frame.getByTestId("capi-machine-name").allTextContents();

        return (
          names
            .map((each) => each.trim())
            .sort()
            .join(", ") === [...machines].sort().join(", ")
        );
      });
      await backTo("the details of the control plane", from);

      // A member, in the box of the table, since the host drops the test id of a table, and the section of the certificates
      // has its name too.
      const again = await controlPlaneDetailsOf(frame, HEALTHY_PLANE);

      await doorOf(again.getByTestId("capi-control-plane-members-box"), `machine:${HEALTHY}/${member}`).click();
      await machineDetailsOf(frame, member);
      expect(addressOf()).toMatchObject({
        page: extensionPageAddress(MACHINES_PAGE),
        details: `${HEALTHY}/${member}`,
      });
      await backTo("the details of the control plane", from);
      await controlPlaneDetailsOf(frame, HEALTHY_PLANE);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the template that a control plane was made from, with not set in each row that its spec leaves unset and the threshold of one that sets it, and the ClusterClass among its owners, whose details open the template again (6; P13)",
    async () => {
      const { frame } = opened();
      const template = templateIn(HEALTHY, HEALTHY_TEMPLATE);
      const opensTemplate = `control-plane:${controlPlaneAddressOf(template)}`;
      const states = namedControlPlane("machine-states");
      const withThreshold = templateIn(states.namespace, templateOfState("machine-states"));

      await selectNamespaces(frame, [HEALTHY, states.namespace]);

      const plane = await detailsByAddress(HEALTHY_PLANE);

      templatesOpened.push(template, withThreshold);
      await doorOf(plane.getByTestId("capi-control-plane-place-made-from"), opensTemplate).click();

      const view = await controlPlaneTemplateOf(frame, HEALTHY_TEMPLATE);

      expect(addressOf()).toMatchObject({ page: PAGE_ADDRESS, details: controlPlaneAddressOf(template) });
      expect(Object.keys(await readTemplateSections(view))).toEqual([...CONTROL_PLANE_TEMPLATE_SECTIONS]);
      for (const row of TEMPLATE_ROWS) {
        expect(await view.getByTestId(row).textContent(), row).toContain(CONTROL_PLANE_TEMPLATE_WORDS.notSet);
      }

      // The class among its owners, in a window that opens before the frame leaves the template, read already.
      opens(classWindows);
      await doorOf(view, `cluster-class:${HEALTHY}/${HEALTHY_CLASS}`).click();

      const classView = await clusterClassDetailsOf(frame, HEALTHY_CLASS);

      expect(addressOf()).toMatchObject({ page: CLASSES_ADDRESS, details: `${HEALTHY}/${HEALTHY_CLASS}` });
      await rendered(clusterClassDrawer(frame));
      closes(classWindows);
      await doorOf(classView, opensTemplate).click();
      await controlPlaneTemplateOf(frame, HEALTHY_TEMPLATE);
      expect(addressOf()).toMatchObject({ page: PAGE_ADDRESS, details: controlPlaneAddressOf(template) });

      // The template of the control plane that rolls its certificates 30 days before their end (P12).
      await openControlPlanesPage(frame, { details: controlPlaneAddressOf(withThreshold) });

      const other = await controlPlaneTemplateOf(frame, withThreshold.name);
      const threshold = (await other.getByTestId("capi-template-details-rollout-threshold").textContent()) ?? "";

      expect(threshold).toContain("30 days");
      expect(threshold).not.toContain(CONTROL_PLANE_TEMPLATE_WORDS.notSet);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "says of a template that is not there that it is not, and that what named it may name one that is gone since (7; P13)",
    async () => {
      const { frame, session } = opened();
      const missing = templateIn(HEALTHY, `${HEALTHY_TEMPLATE}-not-there`);
      const path = templatePath(HEALTHY, missing.name);
      const asked = () =>
        (recorder?.requests() ?? []).filter((request) => new URL(request.url).pathname.endsWith(path)).length;

      await selectNamespaces(frame, [HEALTHY]);
      templatesOpened.push(missing);

      const expected = session.expectNotFound([{ frameHost: new URL(frame.url()).host, page: PAGE_ADDRESS, path }]);

      try {
        await openControlPlanesPage(frame, { details: controlPlaneAddressOf(missing) });

        const words = controlPlaneDrawer(frame).getByTestId("capi-details-not-found");

        await words.waitFor(viewTimeout);

        const text = (await words.textContent()) ?? "";

        expect(text).toContain(CONTROL_PLANE_TEMPLATE_WORDS.notFound(missing.name, HEALTHY));
        expect(text).toContain(CONTROL_PLANE_TEMPLATE_WORDS.goneSince);
        // The answer reaches the console after the page shows its words. The one `get` of an opening is one in
        // React.StrictMode too, which runs the effect that sends it twice (P15).
        await until(
          "the 404 of the request for the template",
          async () => refusalsNotSeen([path], session.notFoundLeftOut()).length === 0,
        );
        await rendered(controlPlaneDrawer(frame));
        expect(asked(), "the requests for the template that is not there").toBe(1);
        expect(session.notFoundLeftOut(), "the 404s left out of the errors").toHaveLength(1);
      } finally {
        expected();
      }
      expect(await session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows its panel in the details of the host of a control plane, after their metadata and before their custom resource section, and the same control plane from the tree of its Cluster, with the sections of the details of the page (8; P5, P15)",
    async () => {
      const { frame } = opened();
      const { kind, name } = HEALTHY_PLANE;
      const selfLink = `/apis/${GROUP}/v1beta2/namespaces/${HEALTHY}/kubeadmcontrolplanes/${name}`;
      const hostDetails = frame.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId(`${CONTROL_PLANE_DRAWER}-view`);

      await selectNamespaces(frame, [HEALTHY]);

      const onPage = await readControlPlaneSections(await detailsByAddress(HEALTHY_PLANE));

      // The list of the host with `default` alone selected, so that no list of the host reads the namespace of the control
      // plane and the panel reads through stores of its own.
      await selectNamespaces(frame, ["default"]);
      await hostLists(frame, { group: GROUP, plural: "kubeadmcontrolplanes" }, "default", []);
      await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
      await settledView(panel, `the panel of the ${kind} ${name} in the details of the host`);
      await hostDetails.locator(".CustomResourceDetails").waitFor(viewTimeout);
      expect(await hostSections(), "the sections of the details of the host").toEqual([
        "metadata",
        "panel",
        "custom resource",
      ]);

      const inPanel = await readControlPlaneSections(panel);

      expect(Object.keys(inPanel)).toEqual(Object.keys(onPage));
      expect(sharedSectionDifferences(onPage, inPanel)).toEqual([]);
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });

      // The same control plane from the tree of its Cluster.
      await selectNamespaces(frame, [HEALTHY]);
      opens(treeWindows);
      await openTree(frame, HEALTHY, HEALTHY_CLUSTER, { details: `${GROUP}/${kind}/${name}` });

      const drawer = treeDetailsOf(frame);

      await until(
        `the details of the node of the ${kind} ${name}`,
        async () => (await titleOf(drawer)) === `${kind}: ${name}`,
      );
      await settledView(drawer, `the details of the node of the ${kind} ${name}`);

      const { place: _onPage, ...shared } = onPage;
      const inTree = await readControlPlaneSections(drawer);
      const madeFrom = drawer.getByTestId("capi-control-plane-place-made-from");

      console.log(`the shared sections compared: ${Object.keys(inTree).join(", ")}`);
      expect(Object.keys(inTree)).toEqual(Object.keys(shared));
      expect(sharedSectionDifferences(shared, inTree)).toEqual([]);
      // The tree has the Cluster as its root, no page of the Machines to open, and no details of the template (P13).
      expect(await madeFrom.textContent()).toContain(`${TEMPLATE_KIND} ${HEALTHY_TEMPLATE}`);
      expect(await madeFrom.locator("a, [data-capi-opens]").count(), "the controls of Made from in the tree").toBe(0);
      expect(await drawer.getByTestId("capi-control-plane-place-cluster").count()).toBe(0);
      expect(await drawer.getByTestId("capi-control-plane-open-machines").count()).toBe(0);
      await throughTheClusters();
      closes(treeWindows);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the details of a control plane of a namespace out of the filter by their address, whose row the list does not show (9; P7)",
    async () => {
      const { frame } = opened();
      const expected = EXPECTED_CONTROL_PLANE_DETAILS.find(({ state }) => state === "upgrading");

      if (expected === undefined) throw new Error("The session expects no details of upgrading");
      await selectNamespaces(frame, [HEALTHY]);

      const page = await openControlPlanesPage(frame, { details: controlPlaneAddressOf(expected) });
      const view = await controlPlaneDetailsOf(frame, expected);

      expect(controlPlaneDetailsProblems(await readControlPlaneSections(view), expected)).toEqual([]);
      expect((await controlPlaneRows(page)).map(({ namespace, name }) => `${namespace}/${name}`)).toEqual([
        `${HEALTHY}/${HEALTHY_PLANE.name}`,
      ]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "follows a condition of a member that changes while its control plane is open, with no load of the page (10; P10, P15)",
    async () => {
      const { frame } = opened();
      const plane = namedControlPlane("control-plane-single");
      const [member] = membersOfState(plane.state);
      const type = "APIServerPodHealthy";
      const title = "API server";
      const reason = "Provisioning";
      const resource = "machines.v1beta2.cluster.x-k8s.io";
      const read = () =>
        JSON.parse(
          scripts().kubectl(["get", resource, member, "--namespace", plane.namespace, "--output", "json"]),
        ) as KubeObject & { status?: { conditions?: { type: string; reason: string }[] } };
      // Writes the conditions whole, as a merge patch replaces a list, and records the version that the answer gives,
      // which a write always changes: one recorded as it was before would hide a write of the frame.
      const write = (conditions: readonly { type: string; reason: string }[]) => {
        const previous = read().metadata.resourceVersion;
        const version = scripts()
          .kubectl([
            ...["patch", resource, member, "--namespace", plane.namespace, "--subresource", "status"],
            ...["--type", "merge", "--patch", JSON.stringify({ status: { conditions } })],
            ...["--output", "jsonpath={.metadata.resourceVersion}"],
          ])
          .trim();

        if (version === "" || version === previous) {
          throw new Error(`The write of the session on ${member} gave the version ${version || "(none)"}`);
        }
        ownWrites.set(`Machine/${plane.namespace}/${member}`, version);
      };
      const original = read().status?.conditions ?? [];
      const undo = `the reason of ${type} of ${member}`;

      expect(original.map((condition) => condition.type)).toContain(type);
      expect(original.find((condition) => condition.type === type)?.reason).not.toBe(reason);
      await selectNamespaces(frame, [plane.namespace]);

      const view = await detailsByAddress(plane);
      const shown = async () => (await readMembers(view)).find(({ name }) => name === member)?.conditions[title];
      const first = await shown();

      // A load of the frame would take the mark away.
      await frame.evaluate(() => document.documentElement.setAttribute("data-capi-session", "before"));
      expect(first?.weight, "the condition before the write").toBeDefined();
      pending.set(undo, () => write(original));
      try {
        write(original.map((condition) => (condition.type === type ? { ...condition, reason } : condition)));
        await expect.poll(shown, viewTimeout).toEqual({ ...first, reason });
        expect(membersProblems(await readMembers(view), modelMembers(rowObjects(), plane, Date.now()))).toEqual([]);
      } finally {
        write(original);
        pending.delete(undo);
      }
      await expect.poll(shown, viewTimeout).toEqual(first);
      expect(await frame.evaluate(() => document.documentElement.getAttribute("data-capi-session"))).toBe("before");
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  // A request of a planted run, sent from the frame, once the recorder of the session holds it.
  async function plantedRead(plant: string, address: string) {
    const from = Date.now();
    const recorded = () =>
      requestsBetween(recorder?.requests() ?? [], from).some((request) =>
        new URL(request.url).pathname.endsWith(address),
      );

    console.log(`${plant}: the frame asks for ${address}`);
    await opened().frame.evaluate(async (path) => {
      await fetch(`${location.origin}/api-kube${path}`);
    }, address);
    await until(`the request that ${plant} plants to be recorded`, async () => recorded());
  }

  // The planted runs of the check of "Safety", each what its variable asks for, while the frame shows the page of the
  // ClusterClasses, in its window: the last of them is an offence there alone.
  async function plants() {
    const { frame } = opened();

    if (process.env.TEST_PLANT_WRITE) {
      pending.set("the planted label", () => {
        scripts().kubectl([
          ...["patch", CONTROL_PLANE_ROW_KINDS.KubeadmControlPlane, HEALTHY_PLANE.name, "--namespace", HEALTHY],
          ...["--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await frame.evaluate(
        async ({ namespace, name, group }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "KubeadmControlPlane" && item.apiVersionWithGroup === `${group}/v1beta2`,
          );

          if (!api) throw new Error("The host registered no API of the KubeadmControlPlanes at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace: HEALTHY, name: HEALTHY_PLANE.name, group: GROUP },
      );
    }
    if (process.env.TEST_PLANT_SECRET_READ) {
      await plantedRead("TEST_PLANT_SECRET_READ", `/api/v1/namespaces/${HEALTHY}/secrets`);
    }
    if (process.env.TEST_PLANT_KUBEADM_CONFIG_READ) {
      // Outside the window of the ClusterClasses, so that the check outside the tree alone sees both.
      closes(classWindows);
      for (const plural of ["kubeadmconfigs", "kubeadmconfigtemplates"]) {
        await plantedRead(
          "TEST_PLANT_KUBEADM_CONFIG_READ",
          `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/${plural}`,
        );
      }
    }
    if (process.env.TEST_PLANT_V1BETA1_READ) {
      await plantedRead("TEST_PLANT_V1BETA1_READ", `/apis/${GROUP}/v1beta1/namespaces/${HEALTHY}/kubeadmcontrolplanes`);
    }
    if (process.env.TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST) {
      // Outside the window of the ClusterClasses, so that the check of the page of the control planes alone sees it.
      closes(classWindows);
      await plantedRead(
        "TEST_PLANT_CONTROL_PLANE_TEMPLATE_LIST",
        `/apis/${GROUP}/v1beta2/namespaces/${HEALTHY}/kubeadmcontrolplanetemplates`,
      );
    }
    if (process.env.TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES) {
      await plantedRead("TEST_PLANT_CONTROL_PLANE_TEMPLATE_ON_CLASSES", templatePath(HEALTHY, HEALTHY_TEMPLATE));
    }
  }

  it("sends no request but a GET, a list or a watch, to the groups that the views read, none that reads a Secret, none at v1beta1, none for a KubeadmConfig or a KubeadmConfigTemplate outside the tree, none for a KubeadmControlPlaneTemplate but the get of one that the session opened, none for a kubeadm template from the page of the ClusterClasses, and leaves every object of the fixtures at the version that it had (11; Safety)", async () => {
    await selectNamespaces(opened().frame, namespaces);
    // The page of the control planes with every namespace once more, and the page of the ClusterClasses after it.
    await rendered(await openControlPlanesPage(opened().frame));
    opens(classWindows);
    await rendered(await openClusterClassesPage(opened().frame));
    await plants();
    closes(classWindows);

    const requests = recorder?.requests() ?? [];
    const inSession = requestsBetween(requests, safetyFrom);
    const inTree = new Set(requestsWithin(requests, treeWindows));
    const outOfTheTree = inSession.filter((request) => !inTree.has(request));
    const inClasses = requestsWithin(requests, classWindows);
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== (ownWrites.get(key) ?? version))
      .map(([key, version]) => `${key}: ${ownWrites.get(key) ?? version} before, ${after.get(key) ?? "gone"} after`);
    const templates = inSession.filter((request) => request.url.includes("/kubeadmcontrolplanetemplates"));
    const failed = (
      [
        ["The frame sent requests other than a GET", requestLines(writesOfTheFrame(requests))],
        ["Objects of the fixtures changed their version", changed.join("\n")],
        ["The frame read a Secret", requestLines(secretRequests(inSession))],
        ["The frame asked for a kind of Cluster API at v1beta1", requestLines(v1beta1Requests(inSession))],
        [
          "The frame asked for a KubeadmConfig or a KubeadmConfigTemplate while it showed no tree",
          requestLines(kubeadmConfigurationRequests(outOfTheTree)),
        ],
        [
          "The frame asked for the KubeadmControlPlaneTemplates otherwise than by the get of one that the session opened",
          requestLines(templateRequestsNotAllowed(inSession, templatesOpened)),
        ],
        [
          "The frame asked for a kubeadm template while it showed the page of the ClusterClasses",
          requestLines(kubeadmTemplateRequests(inClasses)),
        ],
      ] as const
    ).flatMap(([what, lines]) => (lines === "" ? [] : [`${what}:\n${lines}`]));

    console.log(
      `the check of Safety read ${requests.length} requests, ${inTree.size} of them in the tree, ${classWindows.length} windows of the page of the ClusterClasses, ${templates.length} requests for the templates and ${after.size} objects`,
    );
    // Checks that read nothing would find nothing.
    expect(outOfTheTree.length, "the requests that the check read").toBeGreaterThan(0);
    expect(inClasses.length, "the requests of the page of the ClusterClasses that the check read").toBeGreaterThan(0);
    expect(templates.length, "the requests for the templates that the session opened").toBeGreaterThan(0);
    expect(before?.size ?? 0, "the objects of the fixtures that the check read").toBeGreaterThan(0);
    expect(failed).toEqual([]);
  });
});
