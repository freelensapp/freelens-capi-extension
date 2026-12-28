/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the health checks and of the drain rules (SPEC-0013, "Tests", "In Freelens, on the definitions and the
// fixtures"), on the cluster of the definitions of Cluster API with the fixtures of every state, each state in its
// namespace, which the integration workflow applies with `pnpm e2e:fixtures:up all` before it, in its full scope alone.
// Its cases, each with what it would show of a view that is wrong:
// 1. every row of the health checks, the namespaces of every state selected, in the default order, against the rows that
//    `health-check-expectations.ts` writes and against what the model and the cells give each check on the objects read
//    back through the scripts, and the tooltips of the cells whose words are elsewhere: a check that is missing, a row out
//    of its place, other words in a cell, a Cluster that is no link, a tooltip that lost its names (P2);
// 2. the same of the drain rules, whose cell Machines is a door to them (P9);
// 3. the search: the name of a Machine finds the checks that watch it and no rule, a behavior finds its rules, and a text
//    of no row leaves the list with its words of no row (P2, P9);
// 4. the details of every check of `health-check-states` and of those of `no-status`, `paused`, `provisioning` and
//    `remediation`: a section that is missing or out of its place, or that says other words, a value that no view may
//    show, a line of Next that the model gives at no time of the read (P4 to P7);
// 5. the details of every rule (P10);
// 6. the panel in the details of the host, with `default` alone selected, of the checks and of the rules of 4 and 5, and
//    the same checks at their nodes in the tree of their Cluster: a section that one place words in its own way, a rule
//    that the tree draws (P6, P10);
// 7. each door of P12 and the links beside them, there and back, by a click and by Enter: a door to another place, a step
//    that the history lost; and the focus, back on the name that opened the details as they close. One is of the unit
//    tests alone, "and <n> more" of a check, which needs more unhealthy targets than any check of the fixtures has;
// 8. the page of the Machines under a health check and under a drain rule, and each of the two pages under a Cluster,
//    against the model, with the chip removed by the mouse, by Enter and by Space (P3, P8);
// 9. a check and a rule of a namespace that the filter does not select, opened by their address, and one of each that does
//    not exist (P13);
// 10. the cells that are whole in a window 1280 px and 1024 px wide, and the details at the least width of their drawer: a
//    word that is cut, a list or a drawer that scrolls sideways, an instant that a line ends inside;
// 11. both pages on the cluster with no definition of Cluster API;
// 12. last, "Safety".
// The cases of the restricted identity are in `clusters-restricted.tests.ts`, and those of the real project in
// `machine-health-checks-real.tests.ts`.
//
// It reaches the cluster through the scripts alone, with `openDefinitions`, which check the target before every request,
// never on the current context, and fails on any error of either process. It writes nothing on the cluster, and asks for
// no age of the fixtures: what follows the clock, the row Next of three checks (`CLOCK_PARTS`), is held to the model at the
// times before and after it was read. The width that case 10 gives the drawer is kept by the host in the storage of its
// profile, so the case puts the first one back, also when a check failed.
//
// Its check of "Safety" (SPEC-0013, "Safety"): every request of the frame to the groups that the views read is a GET, a
// list or a watch, and every object of the fixtures has the version that it had; and, from the moment at which the frame
// first showed the page of the health checks, no request of the frame of the cluster reads a Secret, a Node, a Pod, a
// remediation template or a request made from one, none asks for a kind of Cluster API at `v1beta1`, and none for a
// KubeadmConfig, those of the tree, which lists them, left out. Its planted runs, each a branch of a case, which fails on
// its own assertion, so that a run with none registers no planted case: TEST_PLANT_WRITE patches a label of the check
// `no-targets` from the frame, removed at the end of the session, also after a failure; TEST_PLANT_SECRET_READ lists the
// Secrets of its namespace; TEST_PLANT_NODE_READ lists the Nodes; TEST_PLANT_KUBEADM_CONFIG_READ lists the KubeadmConfigs
// of its namespace; and TEST_PLANT_V1BETA1_READ lists its checks at `v1beta1`. Two more are of other cases:
// TEST_PLANT_HEALTH_CHECK_ROWS swaps the first two rows that case 1 expects, and TEST_PLANT_HEALTH_CHECK_PARAMETER leaves
// the parameter of the check out of the address that case 8 opens.

import * as path from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, fixtureResourcesOn, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import { drawersScrollAround } from "./cluster-classes-page";
import { clusterDetailsOf, openClusterDetails } from "./cluster-topology-page";
import { DRAWER_WIDTH, firstDrawerWidth, LEAST_DRAWER_WIDTH, setDrawerWidth } from "./drawer-width";
import {
  appReady,
  catalogLists,
  connectApp,
  disconnectCluster,
  disconnectKindCluster,
  expectNoKamajiExtension,
  extensionPageAddress,
  hostLists,
  installExtension,
  navigateCluster,
  openCluster,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import {
  CHECK_STATES,
  DRAIN_RULES_ORDER,
  EXPECTED_DRAIN_RULE_DETAILS,
  EXPECTED_DRAIN_RULES,
  EXPECTED_HEALTH_CHECK_DETAILS,
  EXPECTED_HEALTH_CHECKS,
  HEALTH_CHECKS_ORDER,
  workerOf,
} from "./health-check-expectations";
import {
  atEveryTime,
  checkDetailsProblems,
  drainRuleRowProblems,
  HEALTH_CHECK_ROW_KINDS,
  healthCheckRequestsNotAllowed,
  healthCheckRowProblems,
  modelDrainRuleRows,
  modelFilteredMachines,
  modelHealthCheckRows,
  modelNextLines,
  modelUnderCluster,
  nextLinesProblems,
} from "./health-checks-checks";
import {
  closeHealthCheckDetails,
  countedDrainRules,
  cutCells,
  DRAIN_RULE_COLUMNS,
  DRAIN_RULE_LIST,
  DRAIN_RULES_CHIP,
  DRAIN_RULES_PAGE,
  drainRuleRows,
  HEALTH_CHECK_COLUMNS,
  HEALTH_CHECK_LIST,
  HEALTH_CHECKS_CHIP,
  HEALTH_CHECKS_PAGE,
  healthCheckDetailsOf,
  healthCheckDrawer,
  healthCheckRows,
  instantsIn,
  MACHINES_DRAIN_RULE_CHIP,
  MACHINES_HEALTH_CHECK_CHIP,
  NEXT_LINE,
  openDrainRulesPage,
  openHealthChecksPage,
  readHealthCheckSections,
  readNextLines,
  settledCheckView,
} from "./health-checks-page";
import { rowsOfList, searchList } from "./list-page";
import { listedRows } from "./list-search";
import { orderProblems, sharedSectionDifferences } from "./machines-checks";
import { MACHINE_LIST, MACHINES_PAGE, machineDetailsOf, openMachinesPage } from "./machines-page";
import {
  kubeadmConfigRequests,
  requestLines,
  requestsBetween,
  requestsWithin,
  secretRequests,
  v1beta1Requests,
} from "./request-checks";
import { writesOfTheFrame } from "./tree-checks";
import { allRows, openTree, rendered, titleOf, tooltipLines, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession } from "./extension-helpers";
import type { HealthChecksParams, KeptCells } from "./health-checks-page";
import type { ListKind } from "./list-page";

const viewTimeout = { timeout: 60 * 1000 };

// The size of the window of the session, as the sessions of the other lists have it, and the narrow one in which their
// widths were measured (SPEC-0013, "Notes and deviations", the widths of the list).
const VIEWPORT = { width: 1280, height: 900 };
const NARROW = { width: 1024, height: 900 };

const GROUP = "cluster.x-k8s.io";

// The cluster with no definition of Cluster API, which `pnpm e2e:cluster:up:bare` makes.
const BARE_CLUSTER = "kind-freelens-capi-bare";

const repository = path.resolve(import.meta.dirname, "..", "..");
const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

function namespaceOf(state: string): string {
  const found = states.find(({ name }) => name === state);

  if (found === undefined) throw new Error(`No set of the fixtures has the state ${state}`);
  return found.namespace;
}

// The objects of a kind that the files of every state hold.
const OBJECTS_OF_THE_FILES = states.flatMap(({ name }) => readFixtureSet(path.join(repository, FIXTURES_FOLDER, name)));
const inTheFiles = (kind: string) => OBJECTS_OF_THE_FILES.filter((object) => object.kind === kind);

const addressOfObject = ({ metadata: { namespace, name } }: KubeObject) => `${namespace}/${name}`;
const nameIn = (address: string) => address.slice(address.indexOf("/") + 1);
const namespaceIn = (address: string) => address.slice(0, address.indexOf("/"));

// The namespace of the set of P14, whose Cluster has its name, and the objects of it that the cases name.
const STATES = namespaceOf(CHECK_STATES);
const CLUSTER = `${STATES}/${STATES}`;
const AT_THE_BOUND = `${STATES}/at-the-bound`;
const EXTERNAL = `${STATES}/external`;
const NO_TARGETS = `${STATES}/no-targets`;
const ABOVE_THE_LIMIT = `${STATES}/above-the-limit`;
const SKIP_RULE = `${STATES}/20-skip-monitoring`;
const WAIT_RULE = `${STATES}/30-wait-jobs`;
const REST_RULE = `${STATES}/40-drain-rest`;

// The target of `at-the-bound` that is unhealthy, which `external` watches too.
const UNHEALTHY_TARGET = workerOf("c7fpx");

// The checks whose panel and whose node case 6 reads, and the rules whose panel it reads: every one whose details the two
// cases before it read ("Tests", "in each place").
const IN_THE_HOST = EXPECTED_HEALTH_CHECK_DETAILS.map(({ address }) => address);
const RULES_IN_THE_HOST = EXPECTED_DRAIN_RULE_DETAILS.map(({ address }) => address);

// The parts of the row Watched that are the place's own: the count, a door to the page of the Machines, on the page and in
// the panel, and the names of the targets, each a link to its node, in the tree.
const WATCHED = "capi-machine-health-check-watched";

// The cells of each list that its widths keep, in the window of the session and in the narrow one: whole, or the word of
// their first mark. The duration after "Paused", "stale" after a health and, in the narrow window, the number beside
// "Allowed" and "All of the namespace" are cut, and the tooltips of their cells carry them (SPEC-0013, "Notes and
// deviations").
const KEPT_CELLS: readonly { readonly list: ListKind; readonly wide: KeptCells; readonly narrow: KeptCells }[] = [
  {
    list: HEALTH_CHECK_LIST,
    wide: { whole: ["targets", "unhealthy", "remediation"], word: ["activities", "health"] },
    narrow: { whole: ["targets"], word: ["health"] },
  },
  {
    list: DRAIN_RULE_LIST,
    wide: { whole: ["behavior", "order", "machines", "pods"], word: [] },
    narrow: { whole: ["behavior", "order", "pods"], word: [] },
  },
];

// The details that case 10 reads at the least width of the drawer: those with the longest words.
const NARROW_DETAILS = [
  { list: HEALTH_CHECK_LIST, address: AT_THE_BOUND },
  { list: HEALTH_CHECK_LIST, address: EXTERNAL },
  { list: HEALTH_CHECK_LIST, address: `${STATES}/not-shown` },
  { list: DRAIN_RULE_LIST, address: WAIT_RULE },
] as const;

const openPageOf = (list: ListKind) => (list === DRAIN_RULE_LIST ? openDrainRulesPage : openHealthChecksPage);
const pageIdOf = (list: ListKind) => (list === DRAIN_RULE_LIST ? DRAIN_RULES_PAGE : HEALTH_CHECKS_PAGE);
const kindOf = (list: ListKind) => (list === DRAIN_RULE_LIST ? "MachineDrainRule" : "MachineHealthCheck");

// The button of a view that opens an object, by what it says that it opens.
const doorOf = (view: Locator, opens: string) => view.locator(`button[data-capi-opens="${opens}"]`);

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the health checks: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const reachable = await appReady({ cluster: true, namespace: STATES });
const definitions = reachable ? await open() : undefined;

describe.skipIf(definitions === undefined)("the pages of the health checks and of the drain rules", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of P13: the first time that the frame showed the page of the
  // health checks.
  let safetyFrom = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows the tree of a Cluster, which reads the KubeadmConfigs.
  const treeWindows: { from: number; to?: number }[] = [];
  let before: Map<string, string> | undefined;
  // What the session wrote and did not undo yet, by what it is, with how to undo it, which its end runs: the planted write.
  const pending = new Map<string, () => void | Promise<void>>();

  function scripts(): DefinitionsSession {
    if (definitions === undefined) throw new Error("No session of the scripts on the cluster of the definitions");
    return definitions;
  }

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // The address of the frame: its page and the parameters that the pages read.
  function addressOf() {
    const url = new URL(opened().frame.url());
    const read = (parameter: string) => url.searchParams.get(parameter) ?? "";

    return {
      page: url.pathname,
      cluster: read("cluster"),
      details: read("details"),
      healthCheck: read("health-check"),
      drainRule: read("drain-rule"),
    };
  }

  type Address = ReturnType<typeof addressOf>;

  async function untilAddress(what: string, address: Address) {
    await until(`the address of ${what}`, async () => JSON.stringify(addressOf()) === JSON.stringify(address)).catch(
      (error: unknown) => {
        throw new Error(
          `${error instanceof Error ? error.message : String(error)}: it is ${JSON.stringify(addressOf())}, expected ${JSON.stringify(address)}`,
        );
      },
    );
  }

  // An address of a page of the extension with the parameters given and no other.
  const at = (page: string, params: Partial<Address> = {}): Address => ({
    page: extensionPageAddress(page),
    cluster: "",
    details: "",
    healthCheck: "",
    drainRule: "",
    ...params,
  });

  // One Back in the history of the frame, which the router of the host follows on its `popstate` event, to an address
  // that the frame had.
  async function backTo(what: string, address: Address) {
    await opened().frame.evaluate(() => history.back());
    await untilAddress(`${what} again after one Back`, address);
  }

  // The page of the Clusters, shown in the place of a page whose requests a window of the session is for, or of the page
  // that the host restored as the cluster opened.
  async function throughTheClusters() {
    const { frame } = opened();

    await navigateCluster(frame, extensionPageAddress("clusters"));
    await until(
      "the page of the Clusters to show in the place of the page before, with no tree left",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0,
    );
  }

  // The details of an object of one of the two lists on its page, opened by their address, once they show it.
  async function detailsByAddress(list: ListKind, address: string): Promise<Locator> {
    await openPageOf(list)(opened().frame, { details: address });
    return healthCheckDetailsOf(opened().frame, list, nameIn(address));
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

  // The objects that the rows of the two pages read, as the cluster holds them, read back through the scripts in one
  // request, those of the namespaces of the fixtures alone.
  function rowObjects(): KubeObject[] {
    const listed = JSON.parse(
      scripts().kubectl([
        "get",
        Object.values(HEALTH_CHECK_ROW_KINDS).join(","),
        "--all-namespaces",
        "--output",
        "json",
      ]),
    ) as { items?: KubeObject[] };

    return (listed.items ?? []).filter((object) => namespaces.includes(object.metadata.namespace ?? ""));
  }

  // The addresses of the rows that a list draws, sorted: a list of a few rows, which the window draws at once.
  const addressesDrawn = async (list: ListKind) =>
    (await listedRows(opened().frame.getByTestId(`${list.pageTestId}-page`), list.nameAttribute))
      .map(({ address }) => address)
      .sort();

  async function listsOnly(what: string, list: ListKind, addresses: readonly string[]) {
    const expected = [...addresses].sort().join(", ");

    await until(what, async () => (await addressesDrawn(list)).join(", ") === expected).catch(
      async (error: unknown) => {
        throw new Error(
          `${error instanceof Error ? error.message : String(error)}: the list has ${(await addressesDrawn(list)).join(", ") || "no row"}, expected ${expected || "no row"}`,
        );
      },
    );
  }

  const titlesOf = async (page: Locator, list: ListKind) =>
    (await page.getByTestId(`${list.pageTestId}-head`).allTextContents()).map((title) => title.trim());

  // What is wrong with the rows of a list, read once between two moments: their order; those written by hand; and every
  // one against what the model gives its object, read back before the rows, at either moment.
  function rowsProblems<Read extends { namespace: string; name: string }, Expected extends object>(
    rows: readonly Read[],
    order: readonly string[],
    byHand: readonly (Expected & { namespace: string; name: string })[],
    byModel: readonly (readonly (Expected & { namespace: string; name: string })[])[],
    problemsOf: (read: Read, expected: Expected & { namespace: string; name: string }) => string[],
  ): string[] {
    const address = ({ namespace, name }: { namespace: string; name: string }) => `${namespace}/${name}`;
    const problems = orderProblems(rows.map(address), order);
    const readOf = (expected: { namespace: string; name: string }) =>
      rows.find((row) => address(row) === address(expected));

    for (const expected of byHand) {
      const read = readOf(expected);

      problems.push(...(read === undefined ? [`${address(expected)} has no row`] : problemsOf(read, expected)));
    }
    for (const expected of byModel[0] ?? []) {
      const read = readOf(expected);

      if (read === undefined) {
        problems.push(`the cluster holds ${address(expected)} and the list shows no row of it`);
        continue;
      }
      problems.push(
        ...atEveryTime(
          byModel.map((each) => {
            const now = each.find((row) => address(row) === address(expected));

            return now === undefined ? [`the model gives no row of ${address(expected)}`] : problemsOf(read, now);
          }),
        ).map((problem) => `against the model on the object read back, ${problem}`),
      );
    }
    return problems;
  }

  // The text of the tooltip of a cell of the row of an object.
  async function tooltipOf(page: Locator, list: ListKind, address: string, cell: string): Promise<string> {
    const { session, frame } = opened();
    const row = page.locator(`.TableRow:has([${list.nameAttribute}="${address}"])`);

    return (await tooltipLines(frame, session.window, row.getByTestId(`${list.cellTestId}-${cell}`))).join(" ");
  }

  // The lines of Next of a check in one of the places of its details, against the model at the moments around the read:
  // they follow the clock (`CLOCK_PARTS`).
  async function nextProblems(
    view: Locator,
    address: string,
    objects: readonly KubeObject[],
  ): Promise<readonly string[]> {
    const from = Date.now();
    const next = await readNextLines(view);
    const to = Date.now();

    return nextLinesProblems(
      address,
      next,
      [from, to].map((now) => modelNextLines(objects, address, now)),
    );
  }

  // The details of objects of one of the two lists, each opened by its address, against their expectations and, for a
  // check, its lines of Next against the model.
  async function detailsProblems(
    list: ListKind,
    expected: typeof EXPECTED_HEALTH_CHECK_DETAILS,
    objects: readonly KubeObject[],
  ): Promise<string[]> {
    const problems: string[] = [];

    for (const each of expected) {
      const view = await detailsByAddress(list, each.address);
      const read = await readHealthCheckSections(view, list);

      problems.push(...checkDetailsProblems(Object.keys(read), read, each));
      if (list === HEALTH_CHECK_LIST) problems.push(...(await nextProblems(view, each.address, objects)));
    }
    return problems;
  }

  // The sections of the details of the host, in their order on the page, by the first element of each: the metadata of
  // the host, the panel of the extension and the custom resource section of the host (SPEC-0004, P16).
  function hostSections(view: string): Promise<string[]> {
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
    }, view);
  }

  beforeAll(async () => {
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
    await openHealthChecksPage(frame);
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

      await attempt(() => app.window.setViewportSize(VIEWPORT), undefined);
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
    "lists every MachineHealthCheck of the fixtures, the namespaces of every state selected, in the default order, each row with its Cluster, Targets, Unhealthy, Remediation, Activity and Condition, and in the tooltips the names of the unhealthy targets and why there is no target (1; P2)",
    async () => {
      const { frame } = opened();
      const page = await openHealthChecksPage(frame);

      expect(await titlesOf(page, HEALTH_CHECK_LIST), "the titles of the columns").toEqual([...HEALTH_CHECK_COLUMNS]);

      const [first, second, ...others] = HEALTH_CHECKS_ORDER;
      const order = process.env.TEST_PLANT_HEALTH_CHECK_ROWS ? [second, first, ...others] : HEALTH_CHECKS_ORDER;
      const objects = rowObjects();
      const from = Date.now();
      const rows = await healthCheckRows(page);
      const to = Date.now();
      const problems = rowsProblems(
        rows,
        order,
        Object.values(EXPECTED_HEALTH_CHECKS).flat(),
        [from, to].map((now) => modelHealthCheckRows(objects, now)),
        healthCheckRowProblems,
      );

      console.log(`the list of the health checks read ${rows.length} rows`);
      expect(rows.length, "the rows of the list, and the checks of the files").toBe(
        inTheFiles("MachineHealthCheck").length,
      );
      problems.push(
        ...rows
          .filter(({ clusterIsLink }) => !clusterIsLink)
          .map(({ namespace, name }) => `${namespace}/${name}: the Cluster is not a link`),
      );
      expect(problems).toEqual([]);

      // The words that a cell does not show, on the few rows of one namespace, each in view.
      await selectNamespaces(frame, [STATES]);

      const few = await openHealthChecksPage(frame);

      await listsOnly(
        "the checks of one namespace alone",
        HEALTH_CHECK_LIST,
        HEALTH_CHECKS_ORDER.filter((address) => namespaceIn(address) === STATES),
      );
      expect(await tooltipOf(few, HEALTH_CHECK_LIST, NO_TARGETS, "targets")).toContain(
        "no Machine matches its selector, or each is skipped",
      );
      expect(await tooltipOf(few, HEALTH_CHECK_LIST, AT_THE_BOUND, "unhealthy")).toContain(UNHEALTHY_TARGET);

      const above = await tooltipOf(few, HEALTH_CHECK_LIST, ABOVE_THE_LIMIT, "unhealthy");

      for (const end of ["l6tkd", "m9xhs"]) expect(above).toContain(workerOf(end));
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "lists every MachineDrainRule of the fixtures in the order in which a namespace tries them, each row with its Behavior, Order, Machines and Pods, and in the tooltip of an order what gave it (2; P9)",
    async () => {
      const { frame } = opened();

      await selectNamespaces(frame, namespaces);

      const page = await openDrainRulesPage(frame);

      expect(await titlesOf(page, DRAIN_RULE_LIST), "the titles of the columns").toEqual([...DRAIN_RULE_COLUMNS]);
      // The cell of the Machines has its number once the Machines and the Clusters are read.
      await countedDrainRules(page);

      const objects = rowObjects();
      const from = Date.now();
      const rows = await drainRuleRows(page);
      const to = Date.now();

      expect(rows.length, "the rows of the list, and the rules of the files").toBe(
        inTheFiles("MachineDrainRule").length,
      );
      expect(
        rowsProblems(
          rows,
          DRAIN_RULES_ORDER,
          Object.values(EXPECTED_DRAIN_RULES).flat(),
          [from, to].map((now) => modelDrainRuleRows(objects, now)),
          drainRuleRowProblems,
        ),
      ).toEqual([]);
      for (const [address, words] of [
        [SKIP_RULE, "its Pods are not waited for"],
        [WAIT_RULE, "fixed by the project"],
        [REST_RULE, "not set: 0"],
      ] as const) {
        expect(await tooltipOf(page, DRAIN_RULE_LIST, address, "order"), address).toContain(words);
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "finds by the name of a Machine the checks that watch it and no rule, by a behavior its rules, and says that nothing matches a text of no row (3; P2, P9)",
    async () => {
      const { frame } = opened();
      const ofTarget = inTheFiles("MachineHealthCheck")
        .filter((check) =>
          ((check as { status?: { targets?: string[] } }).status?.targets ?? []).includes(UNHEALTHY_TARGET),
        )
        .map(addressOfObject);
      const skips = Object.values(EXPECTED_DRAIN_RULES)
        .flat()
        .filter(({ behavior }) => behavior === "Skip")
        .map(({ namespace, name }) => `${namespace}/${name}`);

      expect(ofTarget.length, "the checks that watch the Machine").toBeGreaterThan(1);
      await selectNamespaces(frame, namespaces);
      for (const { list, found } of [
        { list: HEALTH_CHECK_LIST, found: [[UNHEALTHY_TARGET, ofTarget] as const] },
        {
          list: DRAIN_RULE_LIST,
          // "Skip" is in the name of the rule that has that behavior too, in small letters, as the search reads both.
          found: [["Skip", skips] as const, [UNHEALTHY_TARGET, []] as const],
        },
      ]) {
        const page = await openPageOf(list)(frame);

        await rowsOfList(page, list).first().waitFor(viewTimeout);
        for (const [text, addresses] of [...found, ["no-row-has-this-text", []] as const]) {
          await searchList(page, text);
          await listsOnly(`the ${list.plural} that the search of ${text} keeps`, list, addresses);
          // The words of the host for a list whose rows the search left out.
          if (addresses.length === 0) await page.locator(".NoItems").first().waitFor(viewTimeout);
        }
        await searchList(page, "");
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the details of every check of health-check-states, no-status, paused, provisioning and remediation, their sections in order, each with its words and with no value that no view may show (4; P4, P5, P6, P7)",
    async () => {
      await selectNamespaces(opened().frame, namespaces);
      expect(await detailsProblems(HEALTH_CHECK_LIST, EXPECTED_HEALTH_CHECK_DETAILS, rowObjects())).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    420 * 1000,
  );

  it(
    "shows the details of every drain rule: its behavior, its order, the Machines that it applies to, its Pods and the rules tried before it (5; P10)",
    async () => {
      await selectNamespaces(opened().frame, namespaces);
      expect(await detailsProblems(DRAIN_RULE_LIST, EXPECTED_DRAIN_RULE_DETAILS, rowObjects())).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the same checks and rules in the details of the host, under the metadata and before the custom resource section, and the checks at their nodes in the tree, with the sections of the page, and draws no rule in the tree (6; P6, P10)",
    async () => {
      const { frame } = opened();
      const hostDetails = frame.locator(".KubeObjectDetails");
      const objects = rowObjects();
      const problems: string[] = [];

      for (const { list, plural, addresses } of [
        { list: HEALTH_CHECK_LIST, plural: "machinehealthchecks", addresses: IN_THE_HOST },
        { list: DRAIN_RULE_LIST, plural: "machinedrainrules", addresses: RULES_IN_THE_HOST },
      ]) {
        const onPage = new Map<string, Record<string, string>>();
        const withoutWatched = new Map<string, Record<string, string>>();
        const say = (address: string, place: string, found: readonly string[]) =>
          problems.push(...found.map((problem) => `${address}, ${place}: ${problem}`));

        await selectNamespaces(frame, [...new Set(addresses.map(namespaceIn))]);
        for (const address of addresses) {
          const view = await detailsByAddress(list, address);

          onPage.set(address, await readHealthCheckSections(view, list, [NEXT_LINE]));
          withoutWatched.set(address, await readHealthCheckSections(view, list, [WATCHED, NEXT_LINE]));
        }

        // The list of the host with `default` alone selected, so that no list of the host reads the namespace of the
        // object and the panel reads through stores of its own.
        await selectNamespaces(frame, ["default"]);
        await hostLists(frame, { group: GROUP, plural }, "default", []);
        for (const address of addresses) {
          const name = nameIn(address);
          const selfLink = `/apis/${GROUP}/v1beta2/namespaces/${namespaceIn(address)}/${plural}/${name}`;
          const viewId = `${list.cellTestId}-details-view`;
          const panel = hostDetails.getByTestId(viewId);
          const page = onPage.get(address) ?? {};

          await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
          await until(`the details of the host of ${name}`, async () =>
            ((await hostDetails.locator(".drawer-title-text").textContent()) ?? "").includes(name),
          );
          await settledCheckView(panel, list, `the panel of the ${list.kind} ${name} in the details of the host`);
          await hostDetails.locator(".CustomResourceDetails").waitFor(viewTimeout);
          expect(await hostSections(viewId), `the sections of the details of the host of ${name}`).toEqual([
            "metadata",
            "panel",
            "custom resource",
          ]);

          const inPanel = await readHealthCheckSections(panel, list, [NEXT_LINE]);

          expect(Object.keys(inPanel), `the sections of the panel of ${name}`).toEqual(Object.keys(page));
          say(address, "the panel", sharedSectionDifferences(page, inPanel));
          if (list === HEALTH_CHECK_LIST) say(address, "the panel", await nextProblems(panel, address, objects));
          await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
          await hostDetails.waitFor({ state: "detached", ...viewTimeout });
        }
        if (list === DRAIN_RULE_LIST) continue;

        // The same checks in the trees of their Clusters, whose names their files give.
        await selectNamespaces(frame, [...new Set(addresses.map(namespaceIn))]);
        treeWindows.push({ from: Date.now() });
        for (const address of addresses) {
          const name = nameIn(address);
          const check = inTheFiles(list.kind).find((object) => addressOfObject(object) === address) as
            | { spec?: { clusterName?: string } }
            | undefined;
          const tree = await openTree(frame, namespaceIn(address), check?.spec?.clusterName ?? "", {
            details: `${GROUP}/${list.kind}/${name}`,
          });
          const drawer = treeDetailsOf(frame);

          await until(
            `the details of the node of ${name}`,
            async () => (await titleOf(drawer)) === `${list.kind}: ${name}`,
          );
          await settledCheckView(drawer, list, `the details of the node of ${name}`);

          const inTree = await readHealthCheckSections(drawer, list, [WATCHED, NEXT_LINE]);
          const { place: _ofThePage, ...shared } = withoutWatched.get(address) ?? {};

          expect(Object.keys(inTree), `the sections of the node of ${name}`).toEqual(Object.keys(shared));
          say(address, "the node of the tree", sharedSectionDifferences(shared, inTree));
          say(address, "the node of the tree", await nextProblems(drawer, address, objects));

          // The row Watched names every target in the tree, each a link to its node when the tree has it.
          const targets = await drawer.getByTestId("capi-machine-health-check-target").allTextContents();
          const watched = modelFilteredMachines(OBJECTS_OF_THE_FILES, "MachineHealthCheck", address);

          expect(targets.map((target) => target.trim()).sort(), `the targets of ${name} in the tree`).toEqual(watched);
          expect(
            (await allRows(tree)).filter(({ id }) => id.includes("MachineDrainRule")).map(({ id }) => id),
            "the drain rules that the tree draws",
          ).toEqual([]);
        }
        await throughTheClusters();

        const last = treeWindows.at(-1);

        if (last !== undefined) last.to = Date.now();
      }
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    600 * 1000,
  );

  // A door of the views: the view that holds it, what it says that it opens, and the address and the view that it leads to.
  interface Door {
    readonly from: string;
    readonly view: () => Promise<Locator>;
    readonly opens: string;
    readonly to: Address;
    readonly shows: () => Promise<unknown>;
  }

  function doors(): Door[] {
    const { frame } = opened();
    const [checks, rules, machines, clusters] = [HEALTH_CHECKS_PAGE, DRAIN_RULES_PAGE, MACHINES_PAGE, "clusters"];
    const machine = `${STATES}/${UNHEALTHY_TARGET}`;
    const skipped = workerOf("h8wqj");
    const details = (list: ListKind, address: string, part: string) => async () =>
      (await detailsByAddress(list, address)).getByTestId(`${list.cellTestId}-${part}`);
    const machineRow = (row: string) => async () => {
      await openMachinesPage(frame, { details: machine });
      return (await machineDetailsOf(frame, UNHEALTHY_TARGET)).getByTestId(`capi-machine-place-${row}`);
    };
    const cluster = async () => openClusterDetails(frame, STATES, STATES);
    const chip = (testId: string) => () => frame.getByTestId(testId).waitFor(viewTimeout);
    const showsCheck = () => healthCheckDetailsOf(frame, HEALTH_CHECK_LIST, nameIn(AT_THE_BOUND));
    const showsRule = () => healthCheckDetailsOf(frame, DRAIN_RULE_LIST, nameIn(SKIP_RULE));
    const showsCluster = () => clusterDetailsOf(frame, STATES);
    const underRule = { to: at(machines, { drainRule: SKIP_RULE }), shows: chip(MACHINES_DRAIN_RULE_CHIP) };

    return [
      {
        from: "the row Health checks of a Machine",
        view: machineRow("health-checks"),
        opens: `machine-health-check:${AT_THE_BOUND}`,
        to: at(checks, { details: AT_THE_BOUND }),
        shows: showsCheck,
      },
      {
        from: "the words also watched by of an unhealthy target",
        view: details(HEALTH_CHECK_LIST, EXTERNAL, "also-watched-by"),
        opens: `machine-health-check:${AT_THE_BOUND}`,
        to: at(checks, { details: AT_THE_BOUND }),
        shows: showsCheck,
      },
      {
        from: "the row Drain rules of a Machine",
        view: machineRow("drain-rules"),
        opens: `machine-drain-rule:${SKIP_RULE}`,
        to: at(rules, { details: SKIP_RULE }),
        shows: showsRule,
      },
      {
        from: "the row Tried before this rule",
        view: details(DRAIN_RULE_LIST, REST_RULE, "section-order-among"),
        opens: `machine-drain-rule:${SKIP_RULE}`,
        to: at(rules, { details: SKIP_RULE }),
        shows: showsRule,
      },
      {
        from: "the MachineHealthChecks of the details of a Cluster",
        view: cluster,
        opens: `machine-health-checks:${CLUSTER}`,
        to: at(checks, { cluster: CLUSTER }),
        shows: chip(HEALTH_CHECKS_CHIP),
      },
      {
        from: "the MachineDrainRules of the details of a Cluster",
        view: cluster,
        opens: `machine-drain-rules:${CLUSTER}`,
        to: at(rules, { cluster: CLUSTER }),
        shows: chip(DRAIN_RULES_CHIP),
      },
      {
        from: "the row Watched of a check",
        view: details(HEALTH_CHECK_LIST, AT_THE_BOUND, "watched"),
        opens: `health-check:${AT_THE_BOUND}`,
        to: at(machines, { healthCheck: AT_THE_BOUND }),
        shows: chip(MACHINES_HEALTH_CHECK_CHIP),
      },
      {
        from: "the cell Machines of the list of the rules",
        view: () => openDrainRulesPage(frame),
        opens: `drain-rule:${SKIP_RULE}`,
        ...underRule,
      },
      {
        from: "the row Applies to of a rule",
        view: details(DRAIN_RULE_LIST, SKIP_RULE, "applies-to"),
        opens: `drain-rule:${SKIP_RULE}`,
        ...underRule,
      },
      // The links beside the doors of P12, which open as SPEC-0008 sends its references.
      {
        from: "an unhealthy target of a check",
        view: details(HEALTH_CHECK_LIST, AT_THE_BOUND, "unhealthy-target"),
        opens: `machine:${machine}`,
        to: at(machines, { details: machine }),
        shows: () => machineDetailsOf(frame, UNHEALTHY_TARGET),
      },
      {
        from: "a Machine that a check skips",
        view: details(HEALTH_CHECK_LIST, AT_THE_BOUND, "skipped"),
        opens: `machine:${STATES}/${skipped}`,
        to: at(machines, { details: `${STATES}/${skipped}` }),
        shows: () => machineDetailsOf(frame, skipped),
      },
      {
        from: "the Cluster of a check",
        view: details(HEALTH_CHECK_LIST, AT_THE_BOUND, "place-cluster"),
        opens: `cluster:${CLUSTER}`,
        to: at(clusters, { details: CLUSTER }),
        shows: showsCluster,
      },
      {
        from: "a Cluster of the Machines of a rule",
        view: details(DRAIN_RULE_LIST, SKIP_RULE, "clusters"),
        opens: `cluster:${CLUSTER}`,
        to: at(clusters, { details: CLUSTER }),
        shows: showsCluster,
      },
    ];
  }

  it(
    "opens every door of the two kinds but that of more unhealthy targets, which no fixture has, by a click and by Enter, each to its page with its parameter, and goes back, and gives the focus back to the name that opened the details as they close (7; P12, P13)",
    async () => {
      const { frame } = opened();
      const { keyboard } = frame.page();

      await selectNamespaces(frame, [STATES]);
      for (const { from, view, opens, to, shows } of doors()) {
        for (const by of ["a click", "Enter"] as const) {
          const door = doorOf(await view(), opens);
          const what = `${from}, by ${by}`;

          await door.waitFor(viewTimeout).catch((error: unknown) => {
            throw new Error(`${from} has no door ${opens}: ${error instanceof Error ? error.message : String(error)}`);
          });

          const start = addressOf();

          if (by === "a click") {
            await door.click();
          } else {
            await door.focus();
            await keyboard.press("Enter");
          }
          await untilAddress(what, to);
          await shows();
          await backTo(from, start);
        }
      }

      // The name of a row opens the details by a click and by Enter, and has the focus again once their icon, or Escape,
      // closes them.
      for (const { list, address } of [
        { list: HEALTH_CHECK_LIST, address: AT_THE_BOUND },
        { list: DRAIN_RULE_LIST, address: SKIP_RULE },
      ]) {
        const page = await openPageOf(list)(frame);
        const name = page.locator(`button[${list.nameAttribute}="${address}"]`);
        const focused = () => name.evaluate((element) => element === document.activeElement);

        await name.click();
        await healthCheckDetailsOf(frame, list, nameIn(address));
        expect(addressOf()).toEqual(at(pageIdOf(list), { details: address }));
        await closeHealthCheckDetails(frame, list);
        await until(`the focus on the name of ${address} as its icon closed the details`, focused);
        await keyboard.press("Enter");
        await healthCheckDetailsOf(frame, list, nameIn(address));
        await keyboard.press("Escape");
        await healthCheckDrawer(frame, list).waitFor({ state: "detached", ...viewTimeout });
        await until(`the focus on the name of ${address} as Escape closed the details`, focused);
        expect(addressOf()).toEqual(at(pageIdOf(list)));
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    600 * 1000,
  );

  it(
    "lists the Machines of a health check and of a drain rule, and the checks and the rules of a Cluster, under a chip that names the object, and removes the chip by the mouse, by Enter and by Space, each an entry of the history (8; P3, P8)",
    async () => {
      const { frame } = opened();
      const objects = rowObjects();
      const everyIn = (kind: string, selected: readonly string[]) =>
        objects
          .filter((object) => object.kind === kind && selected.includes(object.metadata.namespace ?? ""))
          .map(addressOfObject);
      const machinesUnder = (kind: "MachineHealthCheck" | "MachineDrainRule", address: string) =>
        modelFilteredMachines(objects, kind, address).map((name) => `${STATES}/${name}`);
      const under = (list: ListKind) => (params: HealthChecksParams) => openPageOf(list)(frame, params);
      const withCheck = process.env.TEST_PLANT_HEALTH_CHECK_PARAMETER ? {} : { healthCheck: AT_THE_BOUND };

      for (const { list, chipId, subject, selected, address, filtered, openFiltered } of [
        ...(
          [
            [HEALTH_CHECK_LIST, HEALTH_CHECKS_CHIP, namespaceOf("healthy")],
            [DRAIN_RULE_LIST, DRAIN_RULES_CHIP, namespaceOf("no-status")],
          ] as const
        ).map(([list, chipId, other]) => ({
          list,
          chipId,
          subject: `Cluster ${STATES}`,
          selected: [STATES, other],
          address: at(pageIdOf(list), { cluster: CLUSTER }),
          filtered: modelUnderCluster(objects, kindOf(list), CLUSTER),
          openFiltered: () => under(list)({ cluster: CLUSTER }),
        })),
        {
          list: MACHINE_LIST,
          chipId: MACHINES_HEALTH_CHECK_CHIP,
          subject: `MachineHealthCheck ${nameIn(AT_THE_BOUND)}`,
          selected: [STATES],
          address: at(MACHINES_PAGE, { healthCheck: AT_THE_BOUND }),
          filtered: machinesUnder("MachineHealthCheck", AT_THE_BOUND),
          openFiltered: () => openMachinesPage(frame, withCheck),
        },
        {
          list: MACHINE_LIST,
          chipId: MACHINES_DRAIN_RULE_CHIP,
          subject: `MachineDrainRule ${nameIn(SKIP_RULE)}`,
          selected: [STATES],
          address: at(MACHINES_PAGE, { drainRule: SKIP_RULE }),
          filtered: machinesUnder("MachineDrainRule", SKIP_RULE),
          openFiltered: () => openMachinesPage(frame, { drainRule: SKIP_RULE }),
        },
      ]) {
        const every = everyIn(list.kind, selected);
        const chip = frame.getByTestId(chipId);
        const what = `the ${list.plural} of ${subject}`;
        const press = async (key: string) => {
          await chip.focus();
          await frame.page().keyboard.press(key);
        };

        expect(filtered.length, what).toBeGreaterThan(0);
        expect(filtered.length, `${what}, among all those of the namespaces`).toBeLessThan(every.length);
        await selectNamespaces(frame, selected);
        await openFiltered();
        await listsOnly(`${what} alone`, list, filtered);
        await chip.waitFor(viewTimeout);
        expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by ${subject}`);
        expect(await chip.textContent()).toContain(subject);
        for (const [by, remove] of [
          ["the mouse", () => chip.click()],
          ["Enter", () => press("Enter")],
          ["Space", () => press("Space")],
        ] as const) {
          await remove();
          await chip.waitFor({ state: "detached", ...viewTimeout });
          await untilAddress(`the ${list.plural} with no filter after a removal by ${by}`, {
            ...at(MACHINES_PAGE),
            page: address.page,
          });
          await listsOnly(`every one of the ${list.plural} after a removal by ${by}`, list, every);
          if (by !== "the mouse") {
            // The chip held the focus: the search of the layout, the control after it in the header, takes it.
            const focused = await frame.evaluate(() =>
              document.activeElement instanceof HTMLInputElement ? document.activeElement.placeholder : null,
            );

            expect(focused ?? "", `the focus after a removal by ${by}`).toMatch(/^Search/);
          }
          // One Back brings the filter back: the removal was an entry of the history, not a replacement.
          await backTo(what, address);
          await chip.waitFor(viewTimeout);
          await listsOnly(`${what} again after a removal by ${by}`, list, filtered);
        }
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    420 * 1000,
  );

  it(
    "opens the details of a check and of a rule of a namespace out of the filter by their address, and says of one that does not exist that it was not found (9; P13)",
    async () => {
      const { frame } = opened();
      const other = namespaceOf("no-status");
      const objects = rowObjects();

      await selectNamespaces(frame, [other]);
      for (const { list, address, expected } of [
        { list: HEALTH_CHECK_LIST, address: AT_THE_BOUND, expected: EXPECTED_HEALTH_CHECK_DETAILS },
        { list: DRAIN_RULE_LIST, address: SKIP_RULE, expected: EXPECTED_DRAIN_RULE_DETAILS },
      ]) {
        expect(
          await detailsProblems(
            list,
            expected.filter((each) => each.address === address),
            objects,
          ),
        ).toEqual([]);
        // The list keeps to the filter: the object of the details has no row.
        await listsOnly(
          `the ${list.plural} of the filter alone`,
          list,
          objects
            .filter(({ kind, metadata }) => kind === list.kind && metadata.namespace === other)
            .map(addressOfObject),
        );
        await openPageOf(list)(frame, { details: `${STATES}/not-there` });

        const drawer = healthCheckDrawer(frame, list);

        await until(
          `the details of a ${list.kind} that is not there`,
          async () => (await titleOf(drawer)) === `${list.kind}: not-there`,
        );

        const words = drawer.getByTestId("capi-details-not-found");

        await words.waitFor(viewTimeout);
        expect((await words.textContent())?.trim()).toBe(
          `No ${list.kind} ${STATES}/not-there is in the namespace ${STATES}, which was read.`,
        );
        expect(await drawer.locator(".Spinner").count(), "the spinners of the details").toBe(0);
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "keeps the words of the state whole in a window 1280 px and 1024 px wide, scrolls no list sideways, and wraps the details at the least width of their drawer with every instant that they write on one line (10; P2, P6, P9, P10)",
    async () => {
      const { session, frame } = opened();
      const selected = [STATES, namespaceOf("paused"), namespaceOf("no-status")];
      const problems: string[] = [];

      await selectNamespaces(frame, selected);
      try {
        for (const [size, cells] of [
          [VIEWPORT, "wide"],
          [NARROW, "narrow"],
        ] as const) {
          await session.window.setViewportSize(size);
          for (const { list, [cells]: kept } of KEPT_CELLS) {
            const page = await openPageOf(list)(frame);

            await listsOnly(
              `the ${list.plural} of ${selected.length} namespaces`,
              list,
              (list === DRAIN_RULE_LIST ? DRAIN_RULES_ORDER : HEALTH_CHECKS_ORDER).filter((address) =>
                selected.includes(namespaceIn(address)),
              ),
            );
            await until(
              `the rows of the ${list.plural} to show no spinner`,
              async () => (await rowsOfList(page, list).locator(".Spinner").count()) === 0,
            );
            // The words measured are those with their number, longer than what the cell says before.
            if (list === DRAIN_RULE_LIST) await countedDrainRules(page);
            await rendered(page);
            problems.push(
              ...(await cutCells(page, list, kept)).map(
                ({ address, cell, text }) => `${size.width} px wide, ${address}: the cell ${cell} cuts "${text}"`,
              ),
            );
            for (const [what, part] of [
              ["the list", page.locator(".ItemListLayout .Table").first()],
              ["the page", frame.locator("html")],
            ] as const) {
              const { held, shown } = await part.evaluate((element) => ({
                held: element.scrollWidth,
                shown: element.clientWidth,
              }));

              if (held > shown + 1) {
                problems.push(
                  `${size.width} px wide, ${what} of the ${list.plural} holds ${held} px and shows ${shown} px`,
                );
              }
            }
          }
        }
      } finally {
        await session.window.setViewportSize(VIEWPORT);
      }

      let instants = 0;

      for (const { list, address } of NARROW_DETAILS) {
        const drawer = healthCheckDrawer(frame, list);
        const view = await detailsByAddress(list, address);

        try {
          for (const width of [DRAWER_WIDTH, LEAST_DRAWER_WIDTH]) {
            if (width !== DRAWER_WIDTH) await setDrawerWidth(session.window, drawer, width);

            const sideways = await view.locator('[data-testid*="-section-"]').evaluateAll(drawersScrollAround);
            const { shown, broken } = await view.evaluateAll(instantsIn);

            expect(sideways.length, `the sections of ${address} that the check read`).toBeGreaterThan(0);
            if (sideways.includes(true)) problems.push(`${address}: its drawer scrolls sideways at ${width} px`);
            problems.push(...broken.map((each) => `${address}: a line ends inside ${each} at ${width} px`));
            instants += shown;
          }
        } finally {
          await firstDrawerWidth(drawer);
        }
      }
      console.log(`the widths of the details read ${instants} instants`);
      expect(instants, "the instants that the check read").toBeGreaterThan(0);
      expect(problems).toEqual([]);
      expect(await opened().session.newErrors()).toEqual([]);
    },
    420 * 1000,
  );

  it(
    "says on both pages of the cluster with no definition of Cluster API that it is not installed (11; the states that are not the happy one)",
    async () => {
      const { session } = opened();

      // The catalog lists the cluster once the sync of the profile has read its kubeconfig; outside CI a profile with no
      // such entry skips the case.
      try {
        await until("the catalog to list the cluster with no Cluster API", () => catalogLists(session, BARE_CLUSTER));
      } catch (error) {
        if (process.env.CI) throw error;
        console.warn(`Skipping case 11: the catalog does not list ${BARE_CLUSTER}, made by pnpm e2e:cluster:up:bare`);
        return;
      }
      try {
        const bare = await openCluster(session, BARE_CLUSTER);

        for (const list of [HEALTH_CHECK_LIST, DRAIN_RULE_LIST]) {
          const state = bare.getByTestId(`${list.pageTestId}-not-installed`);

          await openExtensionPage(bare, pageIdOf(list));
          await state.waitFor(viewTimeout);
          expect(((await state.textContent()) ?? "").replace(/\s+/g, " ").trim()).toBe(
            `Cluster API is not installed in this cluster: it serves no ${list.kind} at ${GROUP}/v1beta2`,
          );
          expect(await rowsOfList(bare.locator("body"), list).count(), `the rows of the ${list.plural}`).toBe(0);
        }
      } finally {
        await disconnectCluster(session, BARE_CLUSTER);
      }
      expect(await session.newErrors()).toEqual([]);
    },
    300 * 1000,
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

  // The planted runs of the check of "Safety", each what its variable asks for.
  async function plants() {
    if (process.env.TEST_PLANT_WRITE) {
      pending.set("the planted label", () => {
        scripts().kubectl([
          ...["patch", HEALTH_CHECK_ROW_KINDS.MachineHealthCheck, nameIn(NO_TARGETS), "--namespace", STATES],
          ...["--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name, group }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "MachineHealthCheck" && item.apiVersionWithGroup === `${group}/v1beta2`,
          );

          if (!api) throw new Error("The host registered no API of the MachineHealthChecks at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace: STATES, name: nameIn(NO_TARGETS), group: GROUP },
      );
    }
    for (const [plant, address] of [
      ["TEST_PLANT_SECRET_READ", `/api/v1/namespaces/${STATES}/secrets`],
      ["TEST_PLANT_NODE_READ", "/api/v1/nodes"],
      [
        "TEST_PLANT_KUBEADM_CONFIG_READ",
        `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${STATES}/kubeadmconfigs`,
      ],
      ["TEST_PLANT_V1BETA1_READ", `/apis/${GROUP}/v1beta1/namespaces/${STATES}/machinehealthchecks`],
    ] as const) {
      if (process.env[plant]) await plantedRead(plant, address);
    }
  }

  it("sends no request but a GET, a list or a watch, to the groups that the views read, none that reads a Secret, a Node, a Pod, a remediation template or a request made from one, none at v1beta1, none for a KubeadmConfig outside the tree, and leaves every object of the fixtures at the version that it had (12; Safety)", async () => {
    await plants();

    const requests = recorder?.requests() ?? [];
    // Those of the frame of the cluster of the fixtures: the cluster of case 11 opens on the page of the host for a
    // cluster, which lists the Nodes and the Pods.
    const { host } = new URL(opened().frame.url());
    const inSession = requestsBetween(requests, safetyFrom).filter(
      ({ url }) => URL.canParse(url) && new URL(url).host === host,
    );
    const inTree = new Set(requestsWithin(requests, treeWindows));
    const outOfTheTree = inSession.filter((request) => !inTree.has(request));
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== version)
      .map(([key, version]) => `${key}: ${version} before, ${after.get(key) ?? "gone"} after`);
    const secrets = new Set(secretRequests(inSession));
    const ofTheKinds = inSession.filter(({ url }) => /\/machine(?:healthcheck|drainrule)s(?:\?|\/|$)/.test(url));
    const failed = (
      [
        ["The frame sent requests other than a GET", requestLines(writesOfTheFrame(requests))],
        ["Objects of the fixtures changed their version", changed.join("\n")],
        ["The frame read a Secret", requestLines([...secrets])],
        [
          "The frame read a Node, a Pod, a remediation template or a request of a remediation",
          requestLines(healthCheckRequestsNotAllowed(inSession).filter((request) => !secrets.has(request))),
        ],
        ["The frame asked for a kind of Cluster API at v1beta1", requestLines(v1beta1Requests(inSession))],
        [
          "The frame asked for a KubeadmConfig while it showed no tree",
          requestLines(kubeadmConfigRequests(outOfTheTree)),
        ],
      ] as const
    ).flatMap(([what, lines]) => (lines === "" ? [] : [`${what}:\n${lines}`]));

    console.log(
      `the check of Safety read ${requests.length} requests, ${inSession.length} of the frame of the cluster, ${inTree.size} of them in the tree, ${ofTheKinds.length} for the two kinds, and ${after.size} objects`,
    );
    // Checks that read nothing would find nothing.
    expect(ofTheKinds.length, "the requests for the two kinds that the check read").toBeGreaterThan(0);
    expect(outOfTheTree.length, "the requests out of the tree that the check read").toBeGreaterThan(0);
    expect(before?.size ?? 0, "the objects of the fixtures that the check read").toBeGreaterThan(0);
    expect(failed).toEqual([]);
  });
});
