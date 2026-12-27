/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the MachinePools (SPEC-0010, "Tests", "In Freelens, on the definitions and the fixtures"), on the
// cluster of the definitions of Cluster API with the fixtures of every state, each state in its namespace, which the
// integration workflow applies with `pnpm e2e:fixtures:up all` less than 25 minutes before its end, in its full scope
// alone, after the session of the Machines. Its cases, each with what it would show of a view that is wrong:
// 1. every row of the list, the namespaces of every state selected, in the default order, against the rows that
//    `machine-pool-expectations.ts` writes by hand and against what the model and the cells give each MachinePool on the
//    objects read back through the scripts: a row missing, out of its place, or with other words in a cell;
// 2. the search by the name of a Node, by a provider ID and by "Unknown": a list that the page does not join to the
//    words of its rows, or the activity Unknown of every pool taken for its health (P13);
// 3. the filter by Cluster from the details of a Cluster and back, removed by the mouse, by Enter and by Space: a link
//    to another page or filter, a removal that is no entry of the history, a focus lost with the chip (P3);
// 4. the details of the pool of `machine-pools`, whose counters count Machines, and the page of the Machines that the
//    count opens, with its chip, and back: another word, another count, Machines of another owner (P4, P9);
// 5. the details of the pool of `machine-pool-without-machines` and of `no-status`: a health taken from the counters,
//    ready Nodes with no label "deprecated", 0 for a counter that is not written (P4, P9, P16);
// 6. the details of each pool of the set of P12, `machine-pool-states`: the answers of the row Desired, the versions,
//    the issues of an infrastructure pool that is not ready, the words of a deletion, the names of 30 Nodes and
//    provider IDs drawn all at once or in another order, "None yet" (P5, P7, P8, P9, P15, P17);
// 7. the link of the infrastructure pool to the details of the host, over those of the extension, and that of the
//    KubeadmConfig to its node in the tree: a link that closes the details, or that opens the details of the host for a
//    KubeadmConfig, which would list the join tokens (P11);
// 8. the panel in the details of the host, and the same pool from the tree, with the shared sections equal: a section
//    that one place words in its own way (P1);
// 9. a pool of a namespace that the filter does not select, opened by its address, and what its details show once it is
//    deleted: details that wait for the list of the page, or that go empty with their object;
// 10. last, "Safety".
// The cases of the restricted identity are in `clusters-restricted.tests.ts`.
//
// It reaches the cluster through the scripts alone, with `openDefinitions`, which check the target before every
// request, never on the current context, and fails on any error of either process. It writes nothing on the fixtures:
// the pool of case 9 is its own, made through the scripts with no finalizer in a namespace of its own, since the pools
// of the fixtures carry the finalizer of the controller, which nothing removes on a cluster that runs no controller,
// and the namespace goes at the end of the case, also when a check failed.
//
// Its check of "Safety" (SPEC-0010, "Safety"): every request of the frame to the groups that the views read is a GET, a
// list or a watch, and every object of the fixtures has the version that it had; no request reads a Secret, none asks
// for a kind of Cluster API at `v1beta1` and none for the `scale` subresource, from the moment at which the frame first
// showed the page of the MachinePools; and none, of any verb, asks for a KubeadmConfig while the frame shows the page
// of the MachinePools, the details of the host of a pool, or the page of the Machines under the chip of a pool, whose
// own session asserts the same, in windows that open before the frame navigates to them. The tree, which reads the
// KubeadmConfigs, is left out. Its five planted runs, each a branch of that case, which fails on its own assertion, so
// that a run with none registers no planted case: TEST_PLANT_WRITE patches a label of the pool of `machine-pools` from
// the frame, removed at the end of the session, also after a failure; TEST_PLANT_SECRET_READ lists the Secrets of its
// namespace; TEST_PLANT_SCALE_READ gets its `scale` subresource; TEST_PLANT_V1BETA1_READ lists the MachinePools of its
// namespace at `v1beta1`; and TEST_PLANT_CONFIG_READ gets its KubeadmConfig by its name while the frame shows the page.
//
// The rows hold while the fixtures are young, as those of the session of the Machines: the session fails at its start,
// saying so, when the Clusters of the fixtures were created more than 25 minutes before it. It fails at its start too
// when the profile holds the Kamaji extension.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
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
import { searchList } from "./list-page";
import {
  EXPECTED_MACHINE_POOLS,
  EXPECTED_POOL_DETAILS,
  MACHINE_POOL_STATES,
  MACHINE_POOLS_ORDER,
} from "./machine-pool-expectations";
import {
  modelPoolRowProblems,
  modelPoolRows,
  OWN_POOL_NAMESPACE,
  ownPoolObjects,
  POOL_ROW_KINDS,
  poolDetailsProblems,
  poolRowProblems,
  poolStatusProblems,
} from "./machine-pools-checks";
import {
  BOOTSTRAP_HEALTH,
  drawnNames,
  MACHINE_POOL_COLUMNS,
  MACHINE_POOLS_PAGE,
  machinePoolDetailsOf,
  machinePoolDrawer,
  machinePoolRows,
  openMachinePoolsPage,
  readPoolDetails,
  readPoolSections,
  readPoolStatus,
} from "./machine-pools-page";
import { comparableText, orderProblems, sharedSectionDifferences } from "./machines-checks";
import { MACHINES_PAGE } from "./machines-page";
import {
  kubeadmConfigRequests,
  requestLines,
  requestsBetween,
  requestsWithin,
  scaleRequests,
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
import type { ExpectedMachinePool } from "./machine-pool-expectations";
import type { MachinePoolsParams } from "./machine-pools-page";

const viewTimeout = { timeout: 60 * 1000 };

// The size of the window of the session, as the sessions of the tree and of the Machines have it.
const VIEWPORT = { width: 1280, height: 900 };

// The minutes after the apply of the fixtures within which the rows of case 1 hold.
const WINDOW_MINUTES = 25;

// The resource of the MachinePools at v1beta2, as kubectl names it.
const MACHINE_POOLS = "machinepools.v1beta2.cluster.x-k8s.io";

const POOL_NODE = "cluster.x-k8s.io/MachinePool";

const repository = path.resolve(import.meta.dirname, "..", "..");
const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

// The fields of a MachinePool of the files that the session reads.
interface PoolFields {
  readonly spec: {
    readonly clusterName: string;
    readonly providerIDList?: readonly string[];
    readonly template: {
      readonly spec: {
        readonly bootstrap: { readonly configRef?: { readonly name: string } };
        readonly infrastructureRef: { readonly kind: string; readonly name: string };
      };
    };
  };
  readonly status?: { readonly nodeRefs?: readonly { readonly name: string }[] };
}

// The namespace of a state.
function namespaceOf(state: string): string {
  const found = states.find((each) => each.name === state);

  if (found === undefined) throw new Error(`No state ${state}`);
  return found.namespace;
}

function setOf(state: string): KubeObject[] {
  return readFixtureSet(path.join(repository, FIXTURES_FOLDER, state));
}

// A MachinePool of a state, from the files of its set.
function poolOf(state: string, name: string): KubeObject & PoolFields {
  const found = setOf(state).find((object) => object.kind === "MachinePool" && object.metadata.name === name);

  if (found === undefined) throw new Error(`No MachinePool ${name} in the files of ${state}`);
  return found as KubeObject & PoolFields;
}

function expectedOf(state: string, name: string): ExpectedMachinePool {
  const found = EXPECTED_MACHINE_POOLS[state]?.find((pool) => pool.name === name);

  if (found === undefined) throw new Error(`No expectation of the MachinePool ${name} of ${state}`);
  return found;
}

// The pool of `machine-pools`, whose provider keeps Machines.
const WITH_MACHINES = "machine-pools";
const WITHOUT_MACHINES = "machine-pool-without-machines";
const POOL = EXPECTED_MACHINE_POOLS[WITH_MACHINES][0].name;

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the MachinePools: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const reachable = await appReady({ cluster: true, namespace: namespaceOf(WITH_MACHINES) });
const definitions = reachable ? await open() : undefined;

describe.skipIf(definitions === undefined)("the page of the MachinePools", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of the Secrets, of v1beta1 and of `scale`: the first time that
  // the frame showed the page of the MachinePools.
  let safetyFrom = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows the page of the MachinePools, the panel of a pool in the details of the host, or
  // the page of the Machines under the chip of a pool: the requests for a KubeadmConfig are read in them.
  const poolWindows: { from: number; to?: number }[] = [];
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

  // A window of the check of the KubeadmConfigs opens before the frame goes to a page or a panel that must read none, so
  // that the lists that a view sends as it mounts are in it, and closes before the session takes the frame elsewhere.
  function showsPools() {
    if (poolWindows.length > 0 && poolWindows.at(-1)?.to === undefined) return;
    poolWindows.push({ from: Date.now() });
  }

  function leavesPools() {
    const last = poolWindows.at(-1);

    if (last !== undefined && last.to === undefined) last.to = Date.now();
  }

  // The pages that send no request for a KubeadmConfig, from which a window opens before the frame leaves them.
  function readsNoKubeadmConfig(page: string): boolean {
    return (
      [MACHINE_POOLS_PAGE, MACHINES_PAGE, "clusters"].some((id) => page === extensionPageAddress(id)) ||
      page.endsWith("/crd/cluster.x-k8s.io/machinepools")
    );
  }

  // The page of the Clusters, which reads no KubeadmConfig, shown in the place of a page that may read them: the tree,
  // or the page that the host restored as the cluster opened. A request of the page that the frame left is then sent
  // before the window that opens after it.
  async function throughTheClusters() {
    const { frame } = opened();

    leavesPools();
    await navigateCluster(frame, extensionPageAddress("clusters"));
    await until(
      "the page of the Clusters to show in the place of a page that may read the KubeadmConfigs, with no tree left",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0,
    );
  }

  // The page of the MachinePools, by its address, in a window of the check of the KubeadmConfigs that opens before the
  // frame navigates.
  async function poolsPage(params: MachinePoolsParams = {}): Promise<Locator> {
    if (!readsNoKubeadmConfig(addressOf().page)) await throughTheClusters();
    showsPools();
    return openMachinePoolsPage(opened().frame, params);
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

  // The address of the frame: its path and the parameters that the pages read.
  function addressOf(): { page: string; cluster: string; owner: string; details: string; kubeDetails: string } {
    const url = new URL(opened().frame.url());
    const read = (parameter: string) => url.searchParams.get(parameter) ?? "";

    return {
      page: url.pathname,
      cluster: read("cluster"),
      owner: read("owner"),
      details: read("details"),
      kubeDetails: read("kube-details"),
    };
  }

  // One Back in the history of the frame, which the router of the host follows on its `popstate` event.
  async function back() {
    await opened().frame.evaluate(() => history.back());
  }

  // One Back to an address that the frame had, by its page and its details.
  async function backTo(what: string, address: ReturnType<typeof addressOf>) {
    await back();
    await until(`the address of ${what} again after one Back`, async () => {
      const now = addressOf();

      return now.page === address.page && now.details === address.details && now.cluster === address.cluster;
    });
  }

  // The names that the list draws now, which a virtual list of few rows draws all.
  async function shownNames(): Promise<string[]> {
    const names = await opened().frame.getByTestId("capi-machine-pool-name").allTextContents();

    return names.map((name) => name.trim());
  }

  async function shows(what: string, names: readonly string[]) {
    const wanted = [...names].sort().join(", ");
    let shown: string[] = [];

    await until(`the list to show ${what}`, async () => {
      shown = await shownNames();
      return [...shown].sort().join(", ") === wanted;
    }).catch((error: unknown) => {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}: it shows ${JSON.stringify(shown)}, expected ${JSON.stringify(names)}`,
      );
    });
  }

  // The details of a pool, once they show it with no spinner: every read of the view has ended, so that what the session
  // reads of its sections is what they keep showing.
  async function settledDetailsOf(name: string): Promise<Locator> {
    const view = await machinePoolDetailsOf(opened().frame, name);

    await until(
      `the details of the MachinePool ${name} to show no spinner`,
      async () => (await view.locator(".Spinner").count()) === 0,
    );
    return view;
  }

  // The details of a pool on the page of the MachinePools, opened by their address.
  async function detailsByAddress(namespace: string, name: string): Promise<Locator> {
    await poolsPage({ details: `${namespace}/${name}` });
    return settledDetailsOf(name);
  }

  // What differs between the details of a pool and what the session expects of them: its Status against its row, and the
  // words of its sections, with the label of its ready Nodes (P16).
  async function detailsProblems(view: Locator, state: string, name: string): Promise<string[]> {
    const { details, readyNodesLabelled } = await readPoolDetails(view);

    return [
      ...poolStatusProblems(await readPoolStatus(view), expectedOf(state, name)),
      ...poolDetailsProblems(name, details, EXPECTED_POOL_DETAILS[name]),
      ...(readyNodesLabelled === false ? [`${name}: its row Ready Nodes carries no label "deprecated"`] : []),
    ];
  }

  // The drawer that shows at the middle of the details of a pool: theirs, or those of the host over them.
  function drawerOnTop(): Promise<string> {
    return opened().frame.evaluate(() => {
      const own = document.querySelector('[data-testid="capi-machine-pool-details"]');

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
        ["panel", content?.querySelector('[data-testid="capi-machine-pool-details-view"]')],
        ["custom resource", content?.querySelector(".CustomResourceDetails")],
      ];

      return sections
        .filter((entry): entry is [string, Element] => entry[1] instanceof Element)
        .sort(([, one], [, other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map(([name]) => name);
    });
  }

  // The objects that the rows of the page read, as the cluster holds them, read back through the scripts in one request,
  // those of the namespaces of the fixtures alone.
  function rowObjects(): KubeObject[] {
    const listed = JSON.parse(
      scripts().kubectl(["get", Object.values(POOL_ROW_KINDS).join(","), "--all-namespaces", "--output", "json"]),
    ) as { items?: KubeObject[] };

    return (listed.items ?? []).filter((object) => namespaces.includes(object.metadata.namespace ?? ""));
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
    await poolsPage();
    safetyFrom = Date.now();
  }, 300 * 1000);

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
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    leavesPools();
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
    "lists every MachinePool of the fixtures, the namespaces of every state selected, in the default order, each row with its Cluster, Replicas, Nodes, Version, Activity, Condition and Status (1; P4, P5, P13)",
    async () => {
      const page = await poolsPage();
      const titles = (await page.getByTestId("capi-machine-pools-head").allTextContents()).map((title) => title.trim());

      expect(titles, "the titles of the columns").toEqual([...MACHINE_POOL_COLUMNS]);

      // The objects of the rows as the cluster holds them, read back before the rows, and the two moments between which
      // the session read the rows.
      const objects = rowObjects();
      const from = Date.now();
      const rows = await machinePoolRows(page);
      const to = Date.now();
      const problems = orderProblems(
        rows.map((row) => `${row.namespace}/${row.name}`),
        MACHINE_POOLS_ORDER,
      );

      console.log(`the list read ${rows.length} rows`);
      for (const [state, expected] of Object.entries(EXPECTED_MACHINE_POOLS)) {
        for (const pool of expected) {
          const read = rows.find((row) => row.namespace === namespaceOf(state) && row.name === pool.name);

          if (read === undefined) {
            problems.push(`${state}: the MachinePool ${pool.name} is not listed`);
            continue;
          }
          problems.push(...poolRowProblems(read, pool));

          // Its Cluster, a link, from the file, with no code of the views.
          const { clusterName } = poolOf(state, pool.name).spec;

          if (read.cluster !== clusterName || !read.clusterIsLink) {
            problems.push(
              `${pool.name}: the Cluster ${read.cluster}, ${read.clusterIsLink ? "a link" : "text"}, expected a link to ${clusterName}`,
            );
          }
        }
      }

      // Every row against what the model and the cells give its pool on the objects read back, at either of the two
      // moments around the read, since a threshold may move a word between them.
      const [first, second] = [from, to].map((now) => modelPoolRows(objects, now));

      for (const { namespace, expected } of first) {
        const read = rows.find((row) => row.namespace === namespace && row.name === expected.name);
        const later = second.find((row) => row.namespace === namespace && row.expected.name === expected.name);

        if (read === undefined) {
          problems.push(`${namespace}/${expected.name}: the cluster holds the MachinePool and the list shows none`);
          continue;
        }
        problems.push(
          ...modelPoolRowProblems(read, [expected, ...(later === undefined ? [] : [later.expected])]).map(
            (problem) => `${namespace}: against the model on the object read back, ${problem}`,
          ),
        );
      }
      console.log(`compared ${first.length} rows with the model and the cells on the objects read back`);
      expect(first.length, "the MachinePools that the cluster holds").toBe(MACHINE_POOLS_ORDER.length);
      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "finds a MachinePool by the name of a Node, by a provider ID, and those of unknown health by Unknown (2; P13)",
    async () => {
      const { frame } = opened();
      const pool = poolOf(WITH_MACHINES, POOL);
      const node = pool.status?.nodeRefs?.[0]?.name ?? "";
      // The last of the 30 provider IDs of the pool that lists the most, which no cell and no tooltip shows.
      const { many } = MACHINE_POOL_STATES.pools;
      const providerId = poolOf(MACHINE_POOL_STATES.state, many).spec.providerIDList?.at(-1) ?? "";
      const unknown = Object.values(EXPECTED_MACHINE_POOLS)
        .flat()
        .filter(({ condition }) => condition === "Unknown")
        .map(({ name }) => name);

      expect([node, providerId], "the names of the files that the session searches").not.toContain("");
      await selectNamespaces(frame, namespaces);

      const page = await poolsPage();

      for (const [text, names] of [
        [node, [POOL]],
        [providerId, [many]],
        ["Unknown", unknown],
      ] as const) {
        await searchList(page, text);
        await shows(`the MachinePools that the search of ${text} keeps`, names);
      }
      await searchList(page, "");
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "filters by the Cluster from the link of the MachinePools of the details of a Cluster, shows the chip, goes Back, and removes the chip by the mouse, by Enter and by Space, each an entry of the history (3; P3)",
    async () => {
      const { frame } = opened();
      const { namespace, cluster, pools } = MACHINE_POOL_STATES;
      const address = `${namespace}/${cluster}`;
      const own = Object.values(pools);
      const chip = frame.getByTestId("capi-machine-pools-cluster-chip");
      const clusterDrawer = frame.getByTestId("capi-cluster-details");
      const filtered = () => shows(`the ${own.length} MachinePools of ${cluster} alone`, own);

      await selectNamespaces(frame, [namespace, namespaceOf(WITH_MACHINES)]);
      leavesPools();
      await navigateCluster(frame, `${extensionPageAddress("clusters")}?details=${encodeURIComponent(address)}`);
      await until(
        `the details of the Cluster ${cluster}`,
        async () => (await titleOf(clusterDrawer)) === `Cluster: ${cluster}`,
      );

      const link = clusterDrawer.getByTestId("capi-details-workers-machine-pools-link");

      await link.waitFor(viewTimeout);
      expect(await link.getAttribute("data-capi-opens")).toBe(`machine-pools:${address}`);

      const from = addressOf();

      // The window opens before the click: the details of a Cluster read no KubeadmConfig.
      showsPools();
      await link.click();
      await until("the page of the MachinePools with the filter by the Cluster", async () => {
        const now = addressOf();

        return now.page === extensionPageAddress(MACHINE_POOLS_PAGE) && now.cluster === address;
      });
      await chip.waitFor(viewTimeout);
      expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${cluster}`);
      await filtered();
      leavesPools();
      await backTo(`the details of the Cluster ${cluster}`, from);

      const press = async (key: string) => {
        await chip.focus();
        await frame.page().keyboard.press(key);
      };

      await poolsPage({ cluster: address });
      await chip.waitFor(viewTimeout);
      await filtered();
      for (const [by, remove] of [
        ["the mouse", () => chip.click()],
        ["Enter", () => press("Enter")],
        ["Space", () => press("Space")],
      ] as const) {
        await remove();
        await chip.waitFor({ state: "detached", ...viewTimeout });
        await until(`no filter in the address after a removal by ${by}`, async () => addressOf().cluster === "");
        await shows(`the MachinePools of both namespaces after a removal by ${by}`, [...own, POOL]);
        if (by !== "the mouse") {
          // The chip held the focus: the search of the layout, the control after it in the header, takes it.
          const focused = await frame.evaluate(() =>
            document.activeElement instanceof HTMLInputElement ? document.activeElement.placeholder : null,
          );

          expect(focused ?? "", `the focus after a removal by ${by}`).toMatch(/^Search/);
        }
        // One Back brings the filter back: the removal was an entry of the history, not a replacement.
        await back();
        await until(`the filter back after a removal by ${by}`, async () => addressOf().cluster === address);
        await chip.waitFor(viewTimeout);
        await filtered();
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "shows the pool of machine-pools with its counters in Machines, and opens the page of the Machines under its chip from their count, and back (4; P3, P4, P9)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(WITH_MACHINES);
      const owner = `${POOL_NODE}/${namespace}/${POOL}`;
      const machines = setOf(WITH_MACHINES)
        .filter(
          (object) =>
            object.kind === "Machine" &&
            (object.metadata.ownerReferences ?? []).some(({ kind, name }) => kind === "MachinePool" && name === POOL),
        )
        .map((object) => object.metadata.name);

      await selectNamespaces(frame, [namespace, MACHINE_POOL_STATES.namespace]);

      const view = await detailsByAddress(namespace, POOL);

      expect(await detailsProblems(view, WITH_MACHINES, POOL)).toEqual([]);
      expect((await view.getByTestId("capi-machine-pool-machines-kept-as").textContent())?.trim()).toBe(
        "kept by its provider as DevMachine",
      );

      const count = view.getByTestId("capi-machine-pool-open-machines");
      const from = addressOf();
      const plural = `${machines.length} Machine${machines.length === 1 ? "" : "s"}`;

      expect(machines.length, "the Machines of the pool in the files").toBeGreaterThan(0);
      expect(await count.getAttribute("data-capi-opens")).toBe(`owner:${owner}`);
      expect(await count.getAttribute("aria-label")).toBe(`Open the ${plural} of MachinePool ${POOL}`);
      await count.click();
      await until("the page of the Machines with the filter by the pool", async () => {
        const now = addressOf();

        return now.page === extensionPageAddress(MACHINES_PAGE) && now.owner === owner;
      });

      const chip = frame.getByTestId("capi-machines-owner-chip");

      await chip.waitFor(viewTimeout);
      expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by MachinePool ${POOL}`);
      expect(await chip.textContent()).toContain(`MachinePool ${POOL}`);
      await until(`the page of the Machines to list ${machines.join(", ")} alone`, async () => {
        const names = await frame.getByTestId("capi-machine-name").allTextContents();

        return (
          names
            .map((name) => name.trim())
            .sort()
            .join(", ") === [...machines].sort().join(", ")
        );
      });
      await backTo("the details of the pool", from);
      await frame.getByTestId("capi-machine-pools-page").waitFor(viewTimeout);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows a pool whose provider keeps no Machines, Unknown with its note, its counters in replicas and its ready Nodes deprecated, and a pool with no status (5; P4, P9, P16)",
    async () => {
      const { frame } = opened();
      const without = EXPECTED_MACHINE_POOLS[WITHOUT_MACHINES][0].name;
      const noStatus = EXPECTED_MACHINE_POOLS["no-status"][0].name;
      const problems: string[] = [];

      await selectNamespaces(frame, [namespaceOf(WITHOUT_MACHINES), namespaceOf("no-status")]);

      const view = await detailsByAddress(namespaceOf(WITHOUT_MACHINES), without);

      problems.push(...(await detailsProblems(view, WITHOUT_MACHINES, without)));

      // The note of the model in the words of P4, and after it the deprecated Ready, as the file writes it.
      const { notes } = await readPoolStatus(view);

      if (notes[0] !== expectedOf(WITHOUT_MACHINES, without).status) {
        problems.push(
          `${without}: the first note reads ${JSON.stringify(notes[0])}, expected the sentence of its Status`,
        );
      }
      if (!/^Ready \(deprecated\): False, \S+$/.test(notes[1] ?? "")) {
        problems.push(
          `${without}: the second note reads ${JSON.stringify(notes[1])}, expected "Ready (deprecated): False, <reason>"`,
        );
      }
      problems.push(
        ...(await detailsProblems(await detailsByAddress(namespaceOf("no-status"), noStatus), "no-status", noStatus)),
      );
      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows each pool of machine-pool-states: who sets its replicas, the versions that it reports, the issues of its infrastructure pool, its deletion, no Machine yet, and its names, 20 and then the 10 more (6; P5, P7 to P9, P15, P17)",
    async () => {
      const { frame } = opened();
      const { state, namespace, pools } = MACHINE_POOL_STATES;
      const problems: string[] = [];

      await selectNamespaces(frame, [namespace]);
      for (const name of Object.values(pools)) {
        const view = await detailsByAddress(namespace, name);

        problems.push(...(await detailsProblems(view, state, name)));
        if (name !== pools.many) continue;

        // The names of the pool of 30 in the order of the file: 20 at first, and the 10 more by the button, which goes
        // with the last of them; the provider IDs closed until they are asked for.
        const { spec, status } = poolOf(state, name);
        const show = view.getByTestId("capi-machine-pool-show-provider-ids");
        const lists = [
          ["node-names", (status?.nodeRefs ?? []).map((node) => node.name)],
          ["provider-ids", [...(spec.providerIDList ?? [])]],
        ] as const;

        expect(await show.getAttribute("aria-expanded"), "the provider IDs at first").toBe("false");
        expect(await drawnNames(view, "provider-ids"), "the provider IDs drawn while closed").toEqual([]);
        await show.click();
        await until("the provider IDs to open", async () => (await show.getAttribute("aria-expanded")) === "true");
        for (const [list, names] of lists) {
          const more = view.getByTestId(`capi-machine-pool-${list}-more`);

          expect(names.length, `the ${list} of the file`).toBe(30);
          expect(await drawnNames(view, list), `the first ${list}`).toEqual(names.slice(0, 20));
          expect((await more.textContent())?.trim()).toBe("Show 10 more");
          await more.click();
          await more.waitFor({ state: "detached", ...viewTimeout });
          expect(await drawnNames(view, list), `every one of the ${list}`).toEqual(names);
        }
        await show.click();
        await until("the provider IDs to close", async () => (await show.getAttribute("aria-expanded")) === "false");
      }
      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the details of the host of the DevMachinePool over those of the pool, and the tree of its Cluster at the node of its KubeadmConfig, and back (7; P11)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(WITH_MACHINES);
      const { clusterName, template } = poolOf(WITH_MACHINES, POOL).spec;
      const { infrastructureRef, bootstrap } = template.spec;
      const hostDetails = frame.locator(".KubeObjectDetails");
      const config = bootstrap.configRef?.name ?? "";

      await selectNamespaces(frame, [namespace]);

      const view = await detailsByAddress(namespace, POOL);

      await view.getByTestId("capi-machine-pool-infrastructure-reference").locator("a").click();
      await until(
        `the details of the host of ${infrastructureRef.kind} ${infrastructureRef.name}`,
        async () => (await titleOf(hostDetails)) === `${infrastructureRef.kind}: ${infrastructureRef.name}`,
      );
      await until("the details of the host over those of the pool", async () => (await drawerOnTop()) === "host");
      expect(addressOf().details).toBe(`${namespace}/${POOL}`);
      expect(addressOf().kubeDetails).toMatch(
        new RegExp(`/namespaces/${namespace}/devmachinepools/${infrastructureRef.name}$`),
      );
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });
      await until("the details of the pool on top again", async () => (await drawerOnTop()) === "extension");

      // The KubeadmConfig opens at its node in the tree, never in the details of the host, which would read it.
      const button = view.getByTestId("capi-machine-pool-bootstrap-reference").locator("[data-capi-opens]");
      const node = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${config}`;
      const from = addressOf();

      expect(config, "the KubeadmConfig that the file names").not.toBe("");
      expect(await button.getAttribute("data-capi-opens")).toBe(`node:${node}`);
      leavesPools();
      await button.click();
      await until("the page of the tree at the node of the KubeadmConfig", async () => {
        const now = addressOf();

        return now.page === TREE_PAGE && now.details === node;
      });
      expect(addressOf().cluster).toBe(`${namespace}/${clusterName}`);
      await until(
        `the details of the node of the KubeadmConfig ${config}`,
        async () => (await titleOf(treeDetailsOf(frame))) === `KubeadmConfig: ${config}`,
      );
      expect(addressOf().kubeDetails, "the parameter of the details of the host").toBe("");
      expect(await hostDetails.count()).toBe(0);
      await backTo("the details of the pool", from);
      // Whether the drawer shows the details again after a Back from the tree is logged, as in the session of the
      // Machines.
      console.log(
        `after one Back from the tree, the drawer is titled ${JSON.stringify(await titleOf(machinePoolDrawer(frame)))}`,
      );
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows its panel in the details of the host of a pool, after their metadata and before their custom resource section, and the same pool from the tree, with the sections of the details of the page (8; P1)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(WITH_MACHINES);
      const selfLink = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machinepools/${POOL}`;
      const hostDetails = frame.locator(".KubeObjectDetails");
      const panel = hostDetails.getByTestId("capi-machine-pool-details-view");

      await selectNamespaces(frame, [namespace]);

      const onPage = await readPoolSections(await detailsByAddress(namespace, POOL));

      // The list of the host with `default` alone selected, so that no list of the host reads the namespace of the pool,
      // in the window of the check of the KubeadmConfigs, which the panel reads none of.
      await selectNamespaces(frame, ["default"]);
      await hostLists(frame, { group: "cluster.x-k8s.io", plural: "machinepools" }, "default", []);
      await navigateCluster(frame, `?kube-details=${encodeURIComponent(selfLink)}`);
      await panel.getByTestId("capi-details-section-status").waitFor(viewTimeout);
      await hostDetails.locator(".CustomResourceDetails").waitFor(viewTimeout);
      await until("the panel to show no spinner", async () => (await panel.locator(".Spinner").count()) === 0);
      expect(await hostSections(), "the sections of the details of the host").toEqual([
        "metadata",
        "panel",
        "custom resource",
      ]);

      expect(await panel.getByTestId(BOOTSTRAP_HEALTH).count(), "the mark of the KubeadmConfig in the panel").toBe(0);

      const inPanel = await readPoolSections(panel);

      expect(Object.keys(inPanel)).toEqual(Object.keys(onPage));
      expect(sharedSectionDifferences(onPage, inPanel)).toEqual([]);
      // The section Place too, which the page and the panel both show.
      expect(comparableText(inPanel.place ?? ""), "the section Place in the panel").toBe(
        comparableText(onPage.place ?? ""),
      );
      leavesPools();
      await hostDetails.locator('.drawer-title [data-icon-name="close"]').click();
      await hostDetails.waitFor({ state: "detached", ...viewTimeout });

      // The same pool from the tree of its Cluster, whose nodes its two references open there.
      await selectNamespaces(frame, [namespace]);
      await openTree(frame, namespace, poolOf(WITH_MACHINES, POOL).spec.clusterName, {
        details: `${POOL_NODE}/${POOL}`,
      });

      const drawer = treeDetailsOf(frame);

      await until(
        `the details of the node of the MachinePool ${POOL}`,
        async () => (await titleOf(drawer)) === `MachinePool: ${POOL}`,
      );
      await drawer.getByTestId("capi-details-section-status").waitFor(viewTimeout);
      await until(
        "the details of the node to show no spinner",
        async () => (await drawer.locator(".Spinner").count()) === 0,
      );

      // The mark of the KubeadmConfig is the one row more of the tree, which alone reads it (P11).
      expect(await drawer.getByTestId(BOOTSTRAP_HEALTH).count(), "the mark of the KubeadmConfig in the tree").toBe(1);

      const inTree = await readPoolSections(drawer, [BOOTSTRAP_HEALTH]);
      const problems = sharedSectionDifferences(onPage, inTree);

      for (const reference of ["bootstrap", "infrastructure"]) {
        const opens = await drawer
          .getByTestId(`capi-machine-pool-${reference}-reference`)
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
    "opens the details of a pool of a namespace out of the filter by their address, and keeps them once the pool is deleted through the scripts (9)",
    async () => {
      const { frame } = opened();
      const name = MACHINE_POOL_STATES.pools.autoscaled;
      const what = `the namespace ${OWN_POOL_NAMESPACE}`;
      const remove = () => removeObjects(scripts(), OWN_POOL_NAMESPACE);

      await selectNamespaces(frame, [namespaceOf(WITH_MACHINES)]);
      pending.set(what, remove);
      try {
        applyObjects(scripts(), OWN_POOL_NAMESPACE, ownPoolObjects(setOf(MACHINE_POOL_STATES.state), name));

        const view = await detailsByAddress(OWN_POOL_NAMESPACE, name);
        const shown = await readPoolDetails(view);

        expect(poolDetailsProblems(name, shown.details, EXPECTED_POOL_DETAILS[name])).toEqual([]);
        expect(await view.getByTestId("capi-details-gone").count(), "the pool said gone while it is there").toBe(0);
        // The pool alone goes, and in one event: it owns none of the copies and has no finalizer. With a cascade that
        // orphans, the API server would give it a finalizer, and the view could keep the words of a pool being deleted.
        scripts().kubectl(["delete", MACHINE_POOLS, name, "--namespace", OWN_POOL_NAMESPACE, "--timeout", "60s"]);
        expect(
          scripts()
            .kubectl([
              ...["get", MACHINE_POOLS, name, "--namespace", OWN_POOL_NAMESPACE],
              ...["--ignore-not-found", "--output", "name"],
            ])
            .trim(),
          "the pool that the scripts deleted",
        ).toBe("");

        const gone = view.getByTestId("capi-details-gone");

        await gone.waitFor(viewTimeout);
        expect((await gone.textContent())?.trim()).toBe(
          "This MachinePool is not there any more: what it showed is kept until the details close.",
        );
        expect(await titleOf(machinePoolDrawer(frame))).toBe(`MachinePool: ${name}`);
        expect(poolDetailsProblems(name, (await readPoolDetails(view)).details, shown.details)).toEqual([]);
      } finally {
        // The frame leaves the details first, so that their watches do not follow the end of the namespace. A frame that
        // does not is told and not thrown: the namespace goes in any case, and the failure of the check stays the one
        // that the case reports.
        await poolsPage().catch((error: unknown) => {
          console.warn(
            `The frame did not leave the objects of ${what}: ${error instanceof Error ? error.message : error}`,
          );
        });
        remove();
        pending.delete(what);
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    600 * 1000,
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
  async function plants() {
    const { frame } = opened();
    const namespace = namespaceOf(WITH_MACHINES);
    const pools = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/machinepools`;
    const config = poolOf(WITH_MACHINES, POOL).spec.template.spec.bootstrap.configRef?.name ?? "";

    if (process.env.TEST_PLANT_WRITE) {
      pending.set("the planted label", () => {
        scripts().kubectl([
          ...["patch", MACHINE_POOLS, POOL, "--namespace", namespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await frame.evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "MachinePool" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the MachinePools at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace, name: POOL },
      );
    }
    if (process.env.TEST_PLANT_SECRET_READ) {
      await plantedRead("TEST_PLANT_SECRET_READ", `/api/v1/namespaces/${namespace}/secrets`);
    }
    if (process.env.TEST_PLANT_SCALE_READ) {
      await plantedRead("TEST_PLANT_SCALE_READ", `${pools}/${POOL}/scale`);
    }
    if (process.env.TEST_PLANT_V1BETA1_READ) {
      await plantedRead("TEST_PLANT_V1BETA1_READ", pools.replace("/v1beta2/", "/v1beta1/"));
    }
    if (process.env.TEST_PLANT_CONFIG_READ) {
      await plantedRead(
        "TEST_PLANT_CONFIG_READ",
        `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${namespace}/kubeadmconfigs/${config}`,
      );
    }
  }

  it("sends no request but a GET, a list or a watch, to the groups that the views read, none that reads a Secret, none at v1beta1, none for the scale subresource, none for a KubeadmConfig from the page of the MachinePools, the details of the host of a pool or the page of the Machines under its chip, and leaves every object of the fixtures at the version that it had (10; Safety)", async () => {
    await selectNamespaces(opened().frame, namespaces);
    await rendered(await poolsPage());
    await plants();
    leavesPools();

    const requests = recorder?.requests() ?? [];
    const inWindow = requestsBetween(requests, safetyFrom);
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== version)
      .map(([key, version]) => `${key}: ${version} before, ${after.get(key) ?? "gone"} after`);
    const failed = (
      [
        ["The frame sent requests other than a GET", requestLines(writesOfTheFrame(requests))],
        ["Objects of the fixtures changed their version", changed.join("\n")],
        ["The frame read a Secret", requestLines(secretRequests(inWindow))],
        ["The frame asked for a kind of Cluster API at v1beta1", requestLines(v1beta1Requests(inWindow))],
        ["The frame asked for a scale subresource", requestLines(scaleRequests(inWindow))],
        [
          "The frame asked for KubeadmConfigs while it showed the page of the MachinePools, the details of the host of a pool or the page of the Machines under its chip",
          requestLines(kubeadmConfigRequests(requestsWithin(requests, poolWindows))),
        ],
      ] as const
    ).flatMap(([what, lines]) => (lines === "" ? [] : [`${what}:\n${lines}`]));

    console.log(
      `the check of Safety read ${requests.length} requests, ${poolWindows.length} windows of the views of the MachinePools and ${after.size} objects`,
    );
    // Checks that read nothing would find nothing.
    expect(inWindow.length, "the requests that the check read").toBeGreaterThan(0);
    expect(before?.size ?? 0, "the objects of the fixtures that the check read").toBeGreaterThan(0);
    expect(failed).toEqual([]);
  });
});
