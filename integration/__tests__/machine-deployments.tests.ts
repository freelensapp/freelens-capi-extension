/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the MachineDeployments and of the MachineSets (SPEC-0009, "Tests", "In Freelens, on the definitions and
// the fixtures"), on the cluster of the definitions of Cluster API with the fixtures of every state, each state in its
// namespace, which the integration workflow applies with `pnpm e2e:fixtures:up all` less than 25 minutes before its end,
// in its full scope alone, after the session of the Machines. Its cases, each with what it would show of a view that is
// wrong:
// 1. every row of the MachineDeployments, the namespaces of every state selected, in the default order, against the rows
//    that `machine-deployment-expectations.ts` writes by hand and against what the model and the cells give each object
//    on the objects read back through the scripts: a row missing, out of its place, or with other words in a cell;
// 2. the same for the MachineSets, with their MachineDeployment and their revision: an old MachineSet called the current
//    one, a stand-alone one with a link (P4);
// 3. the filter by Cluster from the two doors of the Workers of the details of a Cluster and back, removed by the mouse,
//    by Enter and by Space: a door to another page or filter, a removal that is no entry of the history, a focus lost
//    with the chip (P5);
// 4. the details of the MachineDeployments of eight states: a counter, a version, a strategy, a revision, a message of
//    the current MachineSet or a bound of the remediation in other words than its object gives, a row of the MachineSets
//    in another order, a Status that is not that of the row (P2, P3, P9; fact 8);
// 5. the details of the three MachineDeployments of `rollout-states`: an OnDelete said to replace its Machines, a pause
//    of the rollouts taken for a pause of the object, a percentage read as a number, an instant of the past not said so
//    (P14); and, for the first two of them and for that of `rolling-out`, the tooltip of the cell Up to date and the
//    Status of the details: a rollout said to run where the model reads none, a line of its message left out (P2);
// 6. the details of the two MachineSets that no MachineDeployment controls: a MachineDeployment or a revision invented,
//    a counter that is not written shown as 0 (P4);
// 7. the page of the Machines from the counts of a MachineDeployment, of the rows of its MachineSets and of a MachineSet,
//    each against the Machines that the owner references give it: Machines chosen by a label, those of another MachineSet,
//    a chip that the mouse or the keyboard does not remove (P10);
// 8. the two references of the template: a DevMachineTemplate that closes the details, a KubeadmConfigTemplate that opens
//    the details of the host, which would show the files that it writes (P11, P12);
// 9. the references between the pages: the MachineDeployment and the Cluster of a row, those of the details, and the
//    owner of a Machine, each with a door to another object or to the details of the host (P11);
// 10. the panel in the details of the host of each kind, and the same objects from the tree, with the shared sections
//    equal: a section that no place shows, one that one place words in its own way, a count that is a button in the tree (P7);
// 11. a MachineDeployment of a namespace that the filter does not select, opened by its address, its Machines and those
//    of its Cluster by their doors, and what its details show once it is deleted: details that wait for the list of the
//    page, an empty list with no word of the namespace, details that go empty with their object (P13, P15);
// 12. a label that the scripts set reaches the row and the details with no reload: a page or a drawer that does not
//    follow its objects;
// 13. last, "Safety".
// The cases of the restricted identity are in `clusters-restricted.tests.ts`.
//
// It reaches the cluster through the scripts alone, with `openDefinitions`, which check the target before every
// request, never on the current context, and fails on any error of either process. It writes nothing on the fixtures:
// the objects of cases 11 and 12 are its own, made through the scripts with no finalizer in a namespace of its own, since
// those of the fixtures carry the finalizers of their controllers, which nothing removes on a cluster that runs none, and
// the namespace goes at the end of each case, also when a check failed.
//
// Its check of "Safety" (SPEC-0009, "Safety"): every request of the frame to the groups that the views read is a GET, a
// list or a watch, and every object of the fixtures has the version that it had; no request reads a Secret, none asks
// for a kind of Cluster API at `v1beta1` and none for the `scale` subresource, from the moment at which the frame first
// showed the page of the MachineDeployments; and none, of any verb, asks for a KubeadmConfigTemplate while the frame
// shows any page but the tree, which reads them: the two pages, the page of the Machines under the chip of an owner, that
// of the Clusters and the details of the host, in windows that close as the frame goes to the tree and open again once it
// has left it. Its five planted runs, each a
// branch of that case, which fails on its own assertion, so that a run with none registers no planted case:
// TEST_PLANT_WRITE patches a label of the MachineDeployment of `healthy` from the frame, removed at the end of the
// session, also after a failure; TEST_PLANT_SECRET_READ lists the Secrets of its namespace; TEST_PLANT_SCALE_READ gets
// its `scale` subresource; TEST_PLANT_V1BETA1_READ lists the MachineDeployments of its namespace at `v1beta1`; and
// TEST_PLANT_TEMPLATE_READ lists the KubeadmConfigTemplates of its namespace while the frame shows the page.
//
// The rows hold while the fixtures are young, as those of the session of the Machines: the session fails at its start,
// saying so, when the Clusters of the fixtures were created more than 25 minutes before it. It fails at its start too
// when the profile holds the Kamaji extension.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, fixtureResourcesOn, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import { kubeadmTemplateRequests } from "./cluster-classes-checks";
import { clusterDetailsOf, openClusterDetails } from "./cluster-topology-page";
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
  EXPECTED_MACHINE_DEPLOYMENT_DETAILS,
  EXPECTED_MACHINE_SET_DETAILS,
  EXPECTED_ROLLOUT_REASONS,
  EXPECTED_ROLLOUTS_AFTER,
  MACHINE_DEPLOYMENT_ROWS,
  MACHINE_SET_ROWS,
  STAND_ALONE,
} from "./machine-deployment-expectations";
import {
  deploymentRowProblems,
  deploymentsOrder,
  MACHINE_DEPLOYMENT_TEXTS,
  MACHINE_SET_TEXTS,
  machinesOfOwner,
  modelDeploymentRows,
  modelProblems,
  modelSetRows,
  nameOfRow,
  OWN_DEPLOYMENT_NAMESPACE,
  ownDeploymentObjects,
  REPLICA_ROW_KINDS,
  replicaDetailsProblems,
  replicaStatusProblems,
  rolloutReasonProblems,
  setRowProblems,
  setsOrder,
} from "./machine-deployments-checks";
import {
  MACHINE_DEPLOYMENT_COLUMNS,
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_DEPLOYMENT_SECTIONS,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_SET_COLUMNS,
  MACHINE_SET_LIST,
  MACHINE_SET_SECTIONS,
  MACHINE_SETS_PAGE,
  machineDeploymentRows,
  machineSetRows,
  openMachineDeploymentsPage,
  openMachineSetsPage,
  ROLLOUT_SET,
  readReplicaSections,
  readReplicaStatus,
  readRolloutReason,
  readRolloutSets,
  readTexts,
  readValues,
  replicaDetailsOf,
  replicaDrawer,
  replicaRow,
  settledReplicaView,
} from "./machine-deployments-page";
import { comparableText, orderProblems, sharedSectionDifferences } from "./machines-checks";
import { MACHINES_PAGE, machineDetailsOf, openMachinesPage } from "./machines-page";
import {
  requestLines,
  requestsBetween,
  requestsWithin,
  scaleRequests,
  secretRequests,
  v1beta1Requests,
} from "./request-checks";
import { writesOfTheFrame } from "./tree-checks";
import { TREE_CLUSTERS } from "./tree-expectations";
import { openTree, rendered, TREE_PAGE, titleOf, tooltipLines, detailsOf as treeDetailsOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession } from "./extension-helpers";
import type { ListKind } from "./list-page";
import type { ExpectedReplicaDetails } from "./machine-deployment-expectations";
import type { ReplicasPageParams } from "./machine-deployments-page";

const viewTimeout = { timeout: 60 * 1000 };

// The size of the window of the session, as the sessions of the tree and of the Machines have it.
const VIEWPORT = { width: 1280, height: 900 };

// The minutes after the apply of the fixtures within which the rows of cases 1 and 2 hold.
const WINDOW_MINUTES = 25;

const CORE = "cluster.x-k8s.io";
const MACHINE_DEPLOYMENTS = REPLICA_ROW_KINDS.MachineDeployment;

const repository = path.resolve(import.meta.dirname, "..", "..");
const states = statesOf(["all"]);
const namespaces = states.map((state) => state.namespace);

// The states of the cases that open the details of one object.
const HEALTHY = "healthy";
const ROLLING_OUT = "rolling-out";
const ROLLOUT_STATES = "rollout-states";

// The namespace of a state.
function namespaceOf(state: string): string {
  const found = states.find((each) => each.name === state);

  if (found === undefined) throw new Error(`No state ${state}`);
  return found.namespace;
}

const sets = new Map<string, KubeObject[]>();

function setOf(state: string): KubeObject[] {
  const read = sets.get(state) ?? readFixtureSet(path.join(repository, FIXTURES_FOLDER, state));

  sets.set(state, read);
  return read;
}

// The names of the objects of a kind among those of a set.
function namesOf(objects: readonly KubeObject[], kind: string): string[] {
  return objects.filter((object) => object.kind === kind).map(({ metadata }) => metadata.name);
}

// The MachineDeployment of a state that holds one alone, from the files of its set.
function deploymentOf(state: string): string {
  const [name, ...others] = namesOf(setOf(state), "MachineDeployment");

  if (name === undefined || others.length > 0) throw new Error(`The set of ${state} holds not one MachineDeployment`);
  return name;
}

// The references of the template of the MachineDeployment of a state, as its file writes them.
function templateOf(state: string): { readonly [reference in "infrastructure" | "bootstrap"]: ReferenceFields } {
  const name = deploymentOf(state);
  const found = setOf(state).find((object) => object.kind === "MachineDeployment" && object.metadata.name === name);
  const { bootstrap, infrastructureRef } = (found as unknown as DeploymentFields).spec.template.spec;

  return { infrastructure: infrastructureRef, bootstrap: bootstrap.configRef };
}

interface ReferenceFields {
  readonly kind: string;
  readonly name: string;
}

interface DeploymentFields {
  readonly spec: {
    readonly template: {
      readonly spec: {
        readonly bootstrap: { readonly configRef: ReferenceFields };
        readonly infrastructureRef: ReferenceFields;
      };
    };
  };
}

// What differs between the two kinds: their pages, their rows, the texts of their details and their plural in an address.
const KINDS = [
  { list: MACHINE_DEPLOYMENT_LIST, page: MACHINE_DEPLOYMENTS_PAGE, columns: MACHINE_DEPLOYMENT_COLUMNS },
  { list: MACHINE_SET_LIST, page: MACHINE_SETS_PAGE, columns: MACHINE_SET_COLUMNS },
] as const;

function pageOf(list: ListKind): string {
  return extensionPageAddress(list === MACHINE_DEPLOYMENT_LIST ? MACHINE_DEPLOYMENTS_PAGE : MACHINE_SETS_PAGE);
}

// The path of the kinds of Cluster API of a namespace at a version, as the frame asks for them.
function pathOf(namespace: string, plural: string, version = "v1beta2"): string {
  return `/apis/${CORE}/${version}/namespaces/${namespace}/${plural}`;
}

// "1 Machine", "3 Machines", as the views count the objects of a kind.
function counted(count: number, kind: string): string {
  return `${count} ${kind}${count === 1 ? "" : "s"}`;
}

// The cluster of the definitions through the scripts, which check it before every request; outside CI the session
// skips with a warning when it cannot reach it, in CI it fails instead.
async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the MachineDeployments: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const reachable = await appReady({ cluster: true, namespace: namespaceOf(HEALTHY) });
const definitions = reachable ? await open() : undefined;

describe.skipIf(definitions === undefined)("the pages of the MachineDeployments and of the MachineSets", () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the session reads the requests of the Secrets, of v1beta1 and of `scale`: the first time that
  // the frame showed the page of the MachineDeployments.
  let safetyFrom = Number.POSITIVE_INFINITY;
  // The windows in which the frame shows any page but the tree: the requests for a KubeadmConfigTemplate are read in them
  // (SPEC-0009, "In Freelens, on the definitions and the fixtures").
  const outOfTree: { from: number; to?: number }[] = [];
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

  // A window of the check of the KubeadmConfigTemplates opens once the frame shows no tree, before it goes to the page of
  // a case, so that the lists that a view sends as it mounts are in it, and closes before the frame goes to the tree.
  function leavesTree() {
    if (outOfTree.length > 0 && outOfTree.at(-1)?.to === undefined) return;
    outOfTree.push({ from: Date.now() });
  }

  function goesToTree() {
    const last = outOfTree.at(-1);

    if (last !== undefined && last.to === undefined) last.to = Date.now();
  }

  // The page of the Clusters, which reads no KubeadmConfigTemplate, shown in the place of a page that may read them: the
  // tree, or the page that the host restored as the cluster opened. A request of the page that the frame left is then
  // sent before the window that opens after it.
  async function throughTheClusters() {
    const { frame } = opened();

    goesToTree();
    await navigateCluster(frame, extensionPageAddress("clusters"));
    await until(
      "the page of the Clusters to show in the place of a page that may read the KubeadmConfigTemplates, with no tree left",
      async () =>
        (await frame.getByTestId("capi-clusters-page").count()) > 0 &&
        (await frame.getByTestId("capi-tree-page").count()) === 0,
    );
    leavesTree();
  }

  // The page of a kind, by its address, in a window of the check of the KubeadmConfigTemplates that opens before the
  // frame navigates.
  async function listPage(list: ListKind, params: ReplicasPageParams = {}): Promise<Locator> {
    if (addressOf().page === TREE_PAGE) await throughTheClusters();
    leavesTree();
    return list === MACHINE_DEPLOYMENT_LIST
      ? openMachineDeploymentsPage(opened().frame, params)
      : openMachineSetsPage(opened().frame, params);
  }

  // The details of an object of a kind on its page, opened by their address, once they show it with no spinner.
  async function detailsByAddress(list: ListKind, namespace: string, name: string): Promise<Locator> {
    await listPage(list, { details: `${namespace}/${name}` });
    return replicaDetailsOf(opened().frame, list, name);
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
      scripts().kubectl(["get", Object.values(REPLICA_ROW_KINDS).join(","), "--all-namespaces", "--output", "json"]),
    ) as { items?: KubeObject[] };

    return (listed.items ?? []).filter((object) => namespaces.includes(object.metadata.namespace ?? ""));
  }

  // The objects of a namespace among those.
  function objectsOf(objects: readonly KubeObject[], namespace: string): KubeObject[] {
    return objects.filter((object) => object.metadata.namespace === namespace);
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

  // One Back to an address that the frame had, by its page and its parameters.
  async function backTo(what: string, address: ReturnType<typeof addressOf>) {
    await back();
    await until(`the address of ${what} again after one Back`, async () => {
      const now = addressOf();

      return (
        now.page === address.page &&
        now.details === address.details &&
        now.cluster === address.cluster &&
        now.owner === address.owner
      );
    });
  }

  // Waits until the elements of a test id show these names and no other, whatever their order: those of a list, which a
  // virtual list of few rows draws all.
  async function shows(what: string, testId: string, names: readonly string[]) {
    const wanted = [...names].sort().join(", ");
    let shown: string[] = [];

    await until(`the list to show ${what}`, async () => {
      shown = (await opened().frame.getByTestId(testId).allTextContents()).map((name) => name.trim()).sort();
      return shown.join(", ") === wanted;
    }).catch((error: unknown) => {
      throw new Error(
        `${error instanceof Error ? error.message : String(error)}: it shows ${JSON.stringify(shown)}, expected ${JSON.stringify(names)}`,
      );
    });
  }

  // The rows of a list of one of the two kinds.
  function lists(what: string, list: ListKind, names: readonly string[]) {
    return shows(what, `${list.cellTestId}-name`, names);
  }

  // The one button of the references that a view draws under a test id, with what it opens.
  async function doorOf(view: Locator, testId: string): Promise<{ button: Locator; opens: string | null }> {
    const button = view.getByTestId(testId).locator("[data-capi-opens]");

    await button.waitFor(viewTimeout);
    return { button, opens: await button.getAttribute("data-capi-opens") };
  }

  // Waits until the frame shows a page with the details that an address names.
  async function reaches(what: string, page: string, details: string) {
    await until(what, async () => {
      const now = addressOf();

      return now.page === page && now.details === details;
    });
  }

  // What differs between the details of an object and what the session expects of them: its Status against its row, and
  // the words of its sections.
  async function detailsProblems(list: ListKind, view: Locator, expected: ExpectedReplicaDetails): Promise<string[]> {
    const deployments = list === MACHINE_DEPLOYMENT_LIST;
    const rows = deployments ? MACHINE_DEPLOYMENT_ROWS : MACHINE_SET_ROWS;
    const row = rows.find(([state, end]) => state === expected.state && end === expected.name);
    const name = nameOfRow([expected.state, expected.name]);

    if (row === undefined) return [`${name}: no row of the expectations`];

    const [, , , , , , health, activities] = row;
    const texts = await readValues(view, deployments ? MACHINE_DEPLOYMENT_TEXTS : MACHINE_SET_TEXTS);

    return [
      ...replicaStatusProblems(await readReplicaStatus(view), { name, health, activities }),
      ...replicaDetailsProblems(deployments ? { texts, sets: await readRolloutSets(view) } : { texts }, expected),
    ];
  }

  // What differs in the details of each object of some expectations, one after the other, the namespaces of their states
  // selected.
  async function eachDetails(list: ListKind, expected: readonly ExpectedReplicaDetails[]): Promise<string[]> {
    const problems: string[] = [];

    expect(expected.length, "the objects whose details the case opens").toBeGreaterThan(0);
    await selectNamespaces(opened().frame, [...new Set(expected.map(({ state }) => namespaceOf(state)))]);
    for (const each of expected) {
      const view = await detailsByAddress(list, namespaceOf(each.state), nameOfRow([each.state, each.name]));

      problems.push(...(await detailsProblems(list, view, each)));
    }
    return problems;
  }

  // The drawer that shows at the middle of the details of a kind: theirs, or those of the host over them.
  function drawerOnTop(list: ListKind): Promise<string> {
    return replicaDrawer(opened().frame, list).evaluate((own) => {
      const box = own.getBoundingClientRect();
      const shown = document.elementFromPoint(box.x + box.width / 2, box.y + box.height / 2)?.closest(".Drawer");

      if (shown === own) return "extension";
      return shown?.classList.contains("KubeObjectDetails") ? "host" : "other";
    });
  }

  // The sections of the details of the host, in their order on the page, by the first element of each: the metadata of
  // the host, the panel of the extension and the custom resource section of the host (SPEC-0004, P16).
  function hostSections(list: ListKind): Promise<string[]> {
    return opened().frame.evaluate((view) => {
      const content = document.querySelector(".KubeObjectDetails .drawer-content");
      const items = [...(content?.querySelectorAll(".DrawerItem") ?? [])];
      const sections: [string, Element | null | undefined][] = [
        ["metadata", items.find((item) => item.querySelector(":scope > .name")?.textContent === "Created")],
        ["panel", content?.querySelector(`[data-testid="${view}"]`)],
        ["custom resource", content?.querySelector(".CustomResourceDetails")],
      ];

      return sections
        .filter((entry): entry is [string, Element] => entry[1] instanceof Element)
        .sort(([, one], [, other]) => (one.compareDocumentPosition(other) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1))
        .map(([name]) => name);
    }, `${list.cellTestId}-details-view`);
  }

  // Closes the details of the host by their close icon.
  async function closeHostDetails() {
    const details = opened().frame.locator(".KubeObjectDetails");

    await details.locator('.drawer-title [data-icon-name="close"]').click();
    await details.waitFor({ state: "detached", ...viewTimeout });
  }

  // Runs a check on a MachineDeployment of the namespace of the session, with its Cluster, its MachineSets and their
  // Machines, copies of those of `rollout-states`, which the scripts make before it and remove after it, also when it
  // failed: the frame leaves them first, so that its watches do not follow the end of the namespace.
  async function withOwnObjects(
    check: (own: {
      objects: KubeObject[];
      name: string;
      cluster: string;
      expected: ExpectedReplicaDetails;
    }) => Promise<void>,
  ) {
    const what = `the namespace ${OWN_DEPLOYMENT_NAMESPACE}`;
    const remove = () => removeObjects(scripts(), OWN_DEPLOYMENT_NAMESPACE);
    const expected = EXPECTED_MACHINE_DEPLOYMENT_DETAILS.find(
      ({ state, name }) => state === ROLLOUT_STATES && name === "percentages",
    );

    if (expected === undefined) throw new Error("No expectation of the MachineDeployment that the session copies");

    const name = nameOfRow([expected.state, expected.name]);
    const objects = ownDeploymentObjects(setOf(ROLLOUT_STATES), name);

    pending.set(what, remove);
    try {
      applyObjects(scripts(), OWN_DEPLOYMENT_NAMESPACE, objects);
      await check({ objects, name, cluster: TREE_CLUSTERS[ROLLOUT_STATES], expected });
    } finally {
      // A frame that does not leave them, as after a check that failed because it is stuck, is told and not thrown: the
      // namespace goes in any case, and the failure of the check stays the one that the case reports.
      try {
        await listPage(MACHINE_DEPLOYMENT_LIST);
        await selectNamespaces(opened().frame, [namespaceOf(HEALTHY)]);
      } catch (error) {
        console.warn(
          `The frame did not leave the objects of ${what}: ${error instanceof Error ? error.message : error}`,
        );
      }
      remove();
      pending.delete(what);
    }
  }

  beforeAll(async () => {
    const created = Date.parse(
      scripts()
        .kubectl([
          "get",
          "clusters.v1beta2.cluster.x-k8s.io",
          TREE_CLUSTERS.healthy,
          "--namespace",
          namespaceOf(HEALTHY),
          "--output",
          "jsonpath={.metadata.creationTimestamp}",
        ])
        .trim(),
    );
    const minutes = (Date.now() - created) / 60000;

    if (!(minutes <= WINDOW_MINUTES)) {
      throw new Error(
        `The fixtures were applied ${Math.round(minutes)} minutes ago: the rows of cases 1 and 2 hold for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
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
    await listPage(MACHINE_DEPLOYMENT_LIST);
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

  // What differs between the rows of a list and their expectations: their order and their number, from the files of the
  // fixtures; each row against the one written by hand; and each against what the model and the cells give its object on
  // the objects read back, at either of the two moments around the read, since a threshold may move a word between them.
  function listProblems<
    Read extends { readonly namespace: string; readonly name: string },
    Expected extends readonly [state: string, end: string, ...rest: unknown[]],
  >(
    read: readonly Read[],
    order: readonly string[],
    byHand: readonly Expected[],
    byModel: readonly (readonly Expected[])[],
    problemsOf: (read: Read, expected: Expected) => string[],
  ): string[] {
    const addressOfRow = (row: Expected) => `${namespaceOf(row[0])}/${nameOfRow(row)}`;
    const found = new Map(read.map((row) => [`${row.namespace}/${row.name}`, row]));
    const [first, second] = byModel.map((rows) => new Map(rows.map((row) => [addressOfRow(row), row])));
    const problems = orderProblems([...found.keys()], order);

    console.log(`the list read ${read.length} rows, of which the model gives ${first.size}`);
    if (byHand.length !== order.length) problems.push(`${byHand.length} rows by hand for ${order.length} objects`);
    for (const expected of byHand) {
      const row = found.get(addressOfRow(expected));

      // A row that is not listed is one of the problems of the order.
      if (row !== undefined) problems.push(...problemsOf(row, expected));
    }
    for (const [address, expected] of first) {
      const row = found.get(address);
      const later = second.get(address);

      if (row === undefined) {
        problems.push(`${address}: the cluster holds the object and the list shows none`);
        continue;
      }
      problems.push(
        ...modelProblems(row, [expected, ...(later === undefined ? [] : [later])], problemsOf).map(
          (problem) => `${address}: against the model on the object read back, ${problem}`,
        ),
      );
    }
    if (first.size !== order.length)
      problems.push(`the cluster holds ${first.size} objects, the files ${order.length}`);
    return problems;
  }

  // The titles of the columns of a list.
  async function columnsOf(page: Locator, list: ListKind): Promise<string[]> {
    return (await page.getByTestId(`${list.pageTestId}-head`).allTextContents()).map((title) => title.trim());
  }

  it(
    "lists every MachineDeployment of the fixtures, the namespaces of every state selected, in the default order, each row with its Cluster, Replicas, Up to date, Version, Activity, Condition and Status (1; P2, P3, P6)",
    async () => {
      await selectNamespaces(opened().frame, namespaces);

      const page = await listPage(MACHINE_DEPLOYMENT_LIST);

      expect(await columnsOf(page, MACHINE_DEPLOYMENT_LIST), "the titles of the columns").toEqual([
        ...MACHINE_DEPLOYMENT_COLUMNS,
      ]);

      // The objects as the cluster holds them, read back before the rows, and the two moments between which the session
      // read the rows.
      const objects = rowObjects();
      const from = Date.now();
      const rows = await machineDeploymentRows(page);
      const to = Date.now();

      expect(
        listProblems(
          rows,
          deploymentsOrder(states.flatMap(({ name }) => setOf(name))),
          MACHINE_DEPLOYMENT_ROWS,
          [from, to].map((now) => modelDeploymentRows(objects, now)),
          deploymentRowProblems,
        ),
      ).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "lists every MachineSet of the fixtures, the namespaces of every state selected, in the default order, each row with its MachineDeployment or Stand-alone and its Revision (2; P4, P6)",
    async () => {
      await selectNamespaces(opened().frame, namespaces);

      const page = await listPage(MACHINE_SET_LIST);

      expect(await columnsOf(page, MACHINE_SET_LIST), "the titles of the columns").toEqual([...MACHINE_SET_COLUMNS]);

      const objects = rowObjects();
      const from = Date.now();
      const rows = await machineSetRows(page);
      const to = Date.now();

      expect(
        listProblems(
          rows,
          setsOrder(states.flatMap(({ name }) => setOf(name))),
          MACHINE_SET_ROWS,
          [from, to].map((now) => modelSetRows(objects, now)),
          setRowProblems,
        ),
      ).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "filters each page by the Cluster from the doors of the Workers of the details of a Cluster, shows the chip, goes Back, and removes the chip by the mouse, by Enter and by Space, each an entry of the history (3; P5)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(ROLLOUT_STATES);
      const cluster = TREE_CLUSTERS[ROLLOUT_STATES];
      const address = `${namespace}/${cluster}`;

      await selectNamespaces(frame, [namespace, namespaceOf(HEALTHY)]);
      for (const { list, page } of KINDS) {
        const own = namesOf(setOf(ROLLOUT_STATES), list.kind);
        const both = [...own, ...namesOf(setOf(HEALTHY), list.kind)];
        const chip = frame.getByTestId(`${list.pageTestId}-cluster-chip`);
        const filtered = () => lists(`the ${counted(own.length, list.kind)} of ${cluster} alone`, list, own);

        const link = (await openClusterDetails(frame, namespace, cluster)).getByTestId(
          `capi-details-workers-${page}-link`,
        );
        const words = counted(own.length, list.kind);

        await until(`the door to the ${words}`, async () => (await link.textContent())?.trim() === words);
        expect(await link.getAttribute("data-capi-opens")).toBe(`${page}:${address}`);
        expect(await link.getAttribute("aria-label")).toBe(`Open the ${words} of Cluster ${cluster}`);

        const from = addressOf();

        await link.click();
        await until(`the page of the ${list.plural} with the filter by the Cluster`, async () => {
          const now = addressOf();

          return now.page === pageOf(list) && now.cluster === address;
        });
        await chip.waitFor(viewTimeout);
        expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${cluster}`);
        await filtered();
        await backTo(`the details of the Cluster ${cluster}`, from);

        const press = async (key: string) => {
          await chip.focus();
          await frame.page().keyboard.press(key);
        };

        await listPage(list, { cluster: address });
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
          await lists(`the ${list.plural} of both namespaces after a removal by ${by}`, list, both);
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
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "shows the details of the MachineDeployments of eight states: their Status as their row, the counters and who sets them, the versions, the strategy, the MachineSets with their revisions, the message of the current one, the Machines and the bound of the remediation (4; P2, P3, P9, P10; fact 8)",
    async () => {
      const expected = EXPECTED_MACHINE_DEPLOYMENT_DETAILS.filter(({ state }) => state !== ROLLOUT_STATES);

      expect(await eachDetails(MACHINE_DEPLOYMENT_LIST, expected)).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "shows the details of the MachineDeployments of rollout-states: OnDelete with an instant that passed, the rollouts paused by spec.paused, and percentages with the bounds of the autoscaler, and says in the tooltip of the cell Up to date and in the Status why the Machines of three are not up to date (5; P2, P14)",
    async () => {
      const expected = EXPECTED_MACHINE_DEPLOYMENT_DETAILS.filter(({ state }) => state === ROLLOUT_STATES);
      const problems = await eachDetails(MACHINE_DEPLOYMENT_LIST, expected);
      const namespace = namespaceOf(ROLLOUT_STATES);
      // The words of the row, without the button that ends it.
      const rolloutAfter = "capi-machine-deployment-rollout-after-value";

      // The instant of the rollout is written in the time zone of the frame, with a "Z" at its end where that is UTC, so
      // that only what follows it is compared, and a MachineDeployment that has none says that it is not set (SPEC-0020,
      // P1, P7).
      for (const { name, ends } of EXPECTED_ROLLOUTS_AFTER) {
        const view = await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, name);
        const shown = (await readValues(view, [rolloutAfter]))[rolloutAfter] ?? "";

        if (
          ends === "not set" ? shown !== ends : !/[\dZ]$/.test(shown.slice(0, -ends.length)) || !shown.endsWith(ends)
        ) {
          problems.push(`${name}: its row Rollout after reads ${JSON.stringify(shown)}, not "${ends}"`);
        }
      }

      // Why some Machines are not up to date, in the tooltip of the cell of the row and in the Status of the details.
      await selectNamespaces(opened().frame, [
        ...new Set(EXPECTED_ROLLOUT_REASONS.map(({ state }) => namespaceOf(state))),
      ]);
      for (const reason of EXPECTED_ROLLOUT_REASONS) {
        const { session, frame } = opened();
        const name = nameOfRow([reason.state, reason.name]);
        const row = await replicaRow(await listPage(MACHINE_DEPLOYMENT_LIST), MACHINE_DEPLOYMENT_LIST, name);
        const cell = row.getByTestId("capi-machine-deployment-up-to-date");
        const tooltip = (await tooltipLines(frame, session.window, cell)).join(" ");
        const view = await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespaceOf(reason.state), name);

        problems.push(
          ...rolloutReasonProblems({ tooltip, details: await readRolloutReason(view, reason.activity) }, reason),
        );
      }
      expect(problems).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows the details of the MachineSets that no MachineDeployment controls: Stand-alone, no revision, what a change of the template does, and the counters that a status does not write (6; P4; fact 5, fact 8)",
    async () => {
      const alone = MACHINE_SET_ROWS.filter(([, , machineDeployment]) => machineDeployment === STAND_ALONE).map(
        nameOfRow,
      );

      // Each of the two is one of those that the list calls Stand-alone.
      expect(alone).toEqual(
        expect.arrayContaining(EXPECTED_MACHINE_SET_DETAILS.map(({ state, name }) => nameOfRow([state, name]))),
      );
      expect(await eachDetails(MACHINE_SET_LIST, EXPECTED_MACHINE_SET_DETAILS)).toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the page of the Machines under the chip of a MachineDeployment, of each of its MachineSets and of a MachineSet from their counts, each with the Machines that the owner references give it, removes the chip by the mouse and by Enter, and goes back (7; P10)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(ROLLING_OUT);
      const deployment = deploymentOf(ROLLING_OUT);
      const objects = objectsOf(rowObjects(), namespace);
      const every = namesOf(objects, "Machine");
      const chip = frame.getByTestId("capi-machines-owner-chip");
      const machineSets = namesOf(objects, "MachineSet");

      expect(machineSets.length, "the MachineSets of the MachineDeployment of rolling-out").toBeGreaterThan(1);
      await selectNamespaces(frame, [namespace]);

      // The button of a count, the object that it counts the Machines of, and the way to remove the chip.
      const opensMachines = async (
        button: Locator,
        kind: "MachineDeployment" | "MachineSet",
        name: string,
        remove: () => Promise<void>,
      ) => {
        const machines = machinesOfOwner(objects, kind, name);
        const owner = `${CORE}/${kind}/${namespace}/${name}`;
        const from = addressOf();
        const what = `the Machines of ${kind} ${name}`;

        expect(machines.length, what).toBeGreaterThan(0);
        expect(machines.length, `${what}, among all those of the namespace`).toBeLessThan(every.length);
        await button.waitFor(viewTimeout);
        expect(await button.getAttribute("data-capi-opens")).toBe(`owner:${owner}`);
        expect(await button.getAttribute("aria-label")).toBe(
          `Open the ${counted(machines.length, "Machine")} of ${kind} ${name}`,
        );
        await button.click();
        await until(`the page of the Machines with the filter by ${kind} ${name}`, async () => {
          const now = addressOf();

          return now.page === extensionPageAddress(MACHINES_PAGE) && now.owner === owner;
        });
        await chip.waitFor(viewTimeout);
        expect(await chip.getAttribute("aria-label")).toBe(`Remove the filter by ${kind} ${name}`);
        expect(await chip.textContent()).toContain(`${kind} ${name}`);
        await shows(what, "capi-machine-name", machines);
        await remove();
        await chip.waitFor({ state: "detached", ...viewTimeout });
        await shows("every Machine of the namespace with no chip", "capi-machine-name", every);
        await back();
        await until(`the filter by ${kind} ${name} back`, async () => addressOf().owner === owner);
        await shows(`${what} again`, "capi-machine-name", machines);
        await backTo(`the details that count ${what}`, from);
      };
      const byMouse = () => chip.click();
      const byEnter = async () => {
        await chip.focus();
        await frame.page().keyboard.press("Enter");
      };
      const details = () => detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, deployment);

      await opensMachines(
        (await details()).getByTestId("capi-machine-deployment-open-machines"),
        "MachineDeployment",
        deployment,
        byMouse,
      );
      for (const name of machineSets) {
        // The row by the name of its MachineSet: a name of the fixtures is a prefix of no other MachineSet of the table.
        const row = (await details()).getByTestId(ROLLOUT_SET).filter({ hasText: name });

        await opensMachines(row.getByTestId(`${ROLLOUT_SET}-open-machines`), "MachineSet", name, byEnter);
      }
      await opensMachines(
        (await detailsByAddress(MACHINE_SET_LIST, namespace, machineSets[0])).getByTestId(
          "capi-machine-set-open-machines",
        ),
        "MachineSet",
        machineSets[0],
        byMouse,
      );
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the details of the host of the DevMachineTemplate over those of the MachineDeployment, and the tree of its Cluster at the node of its KubeadmConfigTemplate, and back (8; P11, P12)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(HEALTHY);
      const name = deploymentOf(HEALTHY);
      const { infrastructure, bootstrap } = templateOf(HEALTHY);
      const hostDetails = frame.locator(".KubeObjectDetails");

      await selectNamespaces(frame, [namespace]);

      const view = await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, name);

      await view.getByTestId("capi-machine-deployment-infrastructure-reference").locator("a").click();
      await until(
        `the details of the host of ${infrastructure.kind} ${infrastructure.name}`,
        async () => (await titleOf(hostDetails)) === `${infrastructure.kind}: ${infrastructure.name}`,
      );
      await until(
        "the details of the host over those of the MachineDeployment",
        async () => (await drawerOnTop(MACHINE_DEPLOYMENT_LIST)) === "host",
      );
      expect(addressOf().details).toBe(`${namespace}/${name}`);
      expect(
        addressOf().kubeDetails.endsWith(`/namespaces/${namespace}/devmachinetemplates/${infrastructure.name}`),
      ).toBe(true);
      await closeHostDetails();
      await until(
        "the details of the MachineDeployment on top again",
        async () => (await drawerOnTop(MACHINE_DEPLOYMENT_LIST)) === "extension",
      );

      // The KubeadmConfigTemplate opens at its node in the tree, never in the details of the host, which would read it.
      const { button, opens } = await doorOf(view, "capi-machine-deployment-bootstrap-reference");
      const node = `bootstrap.cluster.x-k8s.io/${bootstrap.kind}/${bootstrap.name}`;
      const from = addressOf();

      expect(bootstrap.kind).toBe("KubeadmConfigTemplate");
      expect(opens).toBe(`node:${node}`);
      goesToTree();
      await button.click();
      await reaches("the page of the tree at the node of the KubeadmConfigTemplate", TREE_PAGE, node);
      expect(addressOf().cluster).toBe(`${namespace}/${TREE_CLUSTERS[HEALTHY]}`);
      await until(
        `the details of the node of ${bootstrap.kind} ${bootstrap.name}`,
        async () => (await titleOf(treeDetailsOf(frame))) === `${bootstrap.kind}: ${bootstrap.name}`,
      );
      expect(addressOf().kubeDetails, "the parameter of the details of the host").toBe("");
      expect(await hostDetails.count()).toBe(0);
      await backTo("the details of the MachineDeployment", from);
      leavesTree();
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "opens the MachineDeployment and the Cluster of a row of the MachineSets, those that the details of each kind name, and the MachineSet that owns a Machine, each on its page (9; P11)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(HEALTHY);
      const cluster = TREE_CLUSTERS[HEALTHY];
      const deployment = deploymentOf(HEALTHY);
      const [machineSet] = namesOf(setOf(HEALTHY), "MachineSet");
      const [machine] = machinesOfOwner(setOf(HEALTHY), "MachineSet", machineSet);
      const deploymentPage = pageOf(MACHINE_DEPLOYMENT_LIST);
      const setPage = pageOf(MACHINE_SET_LIST);
      const clustersPage = extensionPageAddress("clusters");

      await selectNamespaces(frame, [namespace]);

      // From a row of the MachineSets.
      const row = await replicaRow(await listPage(MACHINE_SET_LIST), MACHINE_SET_LIST, machineSet);

      await row.getByTestId("capi-machine-set-machine-deployment-link").click();
      await reaches("the details of the MachineDeployment of a row", deploymentPage, `${namespace}/${deployment}`);

      const details = await replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, deployment);
      const again = await replicaRow(await listPage(MACHINE_SET_LIST), MACHINE_SET_LIST, machineSet);

      await again.getByTestId("capi-machine-set-cluster-link").click();
      await reaches("the details of the Cluster of a row", clustersPage, `${namespace}/${cluster}`);
      await clusterDetailsOf(frame, cluster);

      // From the details of the MachineDeployment: its Cluster, and the MachineSet of a row of its table.
      await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, deployment);

      const ofCluster = await doorOf(details, "capi-machine-deployment-place-cluster");

      expect(ofCluster.opens).toBe(`cluster:${namespace}/${cluster}`);
      await ofCluster.button.click();
      await reaches("the Cluster that the details name", clustersPage, `${namespace}/${cluster}`);
      await clusterDetailsOf(frame, cluster);
      await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, deployment);

      const ofSet = await doorOf(details, `${ROLLOUT_SET}-name`);

      expect(ofSet.opens).toBe(`machine-set:${namespace}/${machineSet}`);
      await ofSet.button.click();
      await reaches("the MachineSet of a row of the Rollout", setPage, `${namespace}/${machineSet}`);

      // From the details of the MachineSet: its MachineDeployment.
      const ofDeployment = await doorOf(
        await replicaDetailsOf(frame, MACHINE_SET_LIST, machineSet),
        "capi-machine-set-place-machine-deployment",
      );

      expect(ofDeployment.opens).toBe(`machine-deployment:${namespace}/${deployment}`);
      await ofDeployment.button.click();
      await reaches("the MachineDeployment that the details name", deploymentPage, `${namespace}/${deployment}`);
      await replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, deployment);

      // From the details of a Machine: the MachineSet that owns it, on its page, no more in the details of the host.
      await openMachinesPage(frame, { details: `${namespace}/${machine}` });

      const ofOwner = await doorOf(await machineDetailsOf(frame, machine), "capi-machine-place-owner");

      expect(ofOwner.opens).toBe(`machine-set:${namespace}/${machineSet}`);
      await ofOwner.button.click();
      await reaches("the MachineSet that owns a Machine", setPage, `${namespace}/${machineSet}`);
      await replicaDetailsOf(frame, MACHINE_SET_LIST, machineSet);
      expect(await frame.locator(".KubeObjectDetails").count(), "the details of the host").toBe(0);
      expect(await opened().session.errors()).toEqual([]);
    },
    240 * 1000,
  );

  it(
    "shows its panel in the details of the host of each kind, after their metadata and before their custom resource section, and the same objects from the tree, with the sections of the details of the page and no button on a count (10; P7)",
    async () => {
      const { frame } = opened();
      const namespace = namespaceOf(HEALTHY);
      const hostDetails = frame.locator(".KubeObjectDetails");

      for (const { list } of KINDS) {
        const [name] = namesOf(setOf(HEALTHY), list.kind);
        const plural = list.plural.toLowerCase();
        const panel = hostDetails.getByTestId(`${list.cellTestId}-details-view`);

        await selectNamespaces(frame, [namespace]);

        const view = await detailsByAddress(list, namespace, name);
        const onPage = await readReplicaSections(view, list);

        // The reader leaves out a section that it does not find: with one that no place shows, the comparisons below
        // would hold on nothing.
        expect(Object.keys(onPage), `the sections of the details of the ${list.kind} on its page`).toEqual(
          list === MACHINE_SET_LIST ? MACHINE_SET_SECTIONS : MACHINE_DEPLOYMENT_SECTIONS,
        );

        const countTestId = `${list.cellTestId}-machine-counts`;
        const revisionTestId =
          list === MACHINE_SET_LIST ? "capi-machine-set-place-revision" : "capi-machine-deployment-revision";
        const textsOnPage = await readTexts(view, [countTestId, revisionTestId]);

        // The list of the host with `default` alone selected, so that no list of the host reads the namespace of the
        // object, in the window of the check of the KubeadmConfigTemplates, which the panel reads none of.
        await selectNamespaces(frame, ["default"]);
        await hostLists(frame, { group: CORE, plural }, "default", []);
        await navigateCluster(frame, `?kube-details=${encodeURIComponent(`${pathOf(namespace, plural)}/${name}`)}`);
        await panel.waitFor(viewTimeout);
        await hostDetails.locator(".CustomResourceDetails").waitFor(viewTimeout);
        await settledReplicaView(panel, `the panel of the ${list.kind}`);
        expect(await hostSections(list), `the sections of the details of the host of the ${list.kind}`).toEqual([
          "metadata",
          "panel",
          "custom resource",
        ]);
        // The section of the host draws the columns of the definition, by a key of each: whether it repeats one is
        // told, before the check of the errors at the end of the case.
        console.log(
          `the errors of the app with the details of the host of the ${list.kind}: ${JSON.stringify(await opened().session.errors())}`,
        );

        const inPanel = await readReplicaSections(panel, list);

        expect(Object.keys(inPanel)).toEqual(Object.keys(onPage));
        expect(sharedSectionDifferences(onPage, inPanel)).toEqual([]);
        // The section Place too, which the page and the panel both show.
        expect(comparableText(inPanel.place ?? ""), `the section Place of the ${list.kind} in the panel`).toBe(
          comparableText(onPage.place ?? ""),
        );
        await closeHostDetails();

        // The same object from the tree of its Cluster, whose nodes its references open there.
        await selectNamespaces(frame, [namespace]);
        goesToTree();
        await openTree(frame, namespace, TREE_CLUSTERS[HEALTHY], { details: `${CORE}/${list.kind}/${name}` });

        const drawer = treeDetailsOf(frame);

        await until(
          `the details of the node of the ${list.kind} ${name}`,
          async () => (await titleOf(drawer)) === `${list.kind}: ${name}`,
        );
        await settledReplicaView(drawer, `the details of the node of the ${list.kind} ${name}`);

        const inTree = await readReplicaSections(drawer, list);
        const problems = sharedSectionDifferences(onPage, inTree);

        for (const reference of ["bootstrap", "infrastructure"]) {
          const { opens } = await doorOf(drawer, `${list.cellTestId}-${reference}-reference`);

          if (!opens?.startsWith("node:")) {
            problems.push(`the ${reference} reference of the ${list.kind} in the tree opens ${opens}, expected a node`);
          }
        }
        console.log(`the shared sections compared: ${Object.keys(inTree).join(", ")}`);
        expect(problems).toEqual([]);
        expect(
          await readTexts(drawer, [countTestId, revisionTestId]),
          `the count and the revision of the ${list.kind} in the tree`,
        ).toEqual(textsOnPage);
        expect(Object.keys(textsOnPage).sort()).toEqual([countTestId, revisionTestId].sort());
        expect(
          await drawer.locator('[data-testid$="-open-machines"]').count(),
          `the buttons on a count of the ${list.kind} in the tree`,
        ).toBe(0);
      }
      expect(await opened().session.errors()).toEqual([]);
    },
    300 * 1000,
  );

  it(
    "opens the details of a MachineDeployment of a namespace out of the filter by their address, its Machines and the MachineDeployments of its Cluster by their doors, with the words of a namespace that is not selected, and keeps the details once the scripts delete it (11; P13, P15)",
    async () => {
      const { frame } = opened();

      await selectNamespaces(frame, [namespaceOf(HEALTHY)]);
      await withOwnObjects(async ({ objects, name, cluster, expected }) => {
        const namespace = OWN_DEPLOYMENT_NAMESPACE;
        const machines = machinesOfOwner(objects, "MachineDeployment", name);
        const outside = (of: string, kind: string) =>
          `The namespace ${namespace} of the ${of} is not selected in the namespace filter, so the page has not read its ${kind}.`;
        // The words that a page shows in the place of its rows.
        const says = async (testId: string, words: string) => {
          const state = frame.getByTestId(testId);

          await state.waitFor(viewTimeout);
          expect((await state.textContent())?.replace(/\s+/g, " ").trim()).toBe(words);
        };
        const view = await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, name);

        expect(await detailsProblems(MACHINE_DEPLOYMENT_LIST, view, expected)).toEqual([]);
        expect(await view.getByTestId("capi-details-gone").count(), "said gone while it is there").toBe(0);

        // The door of its Machines leads to a page whose filter does not select its namespace either.
        await view.getByTestId("capi-machine-deployment-open-machines").click();
        await until("the page of the Machines with the filter by the MachineDeployment", async () => {
          const now = addressOf();

          return (
            now.page === extensionPageAddress(MACHINES_PAGE) &&
            now.owner === `${CORE}/MachineDeployment/${namespace}/${name}`
          );
        });
        await says("capi-machines-owner-outside", outside(`MachineDeployment ${name}`, "Machines"));
        await selectNamespaces(frame, [namespace]);
        await shows(`the Machines of ${name}`, "capi-machine-name", machines);

        // The same from the Workers of its Cluster.
        await selectNamespaces(frame, [namespaceOf(HEALTHY)]);

        const link = (await openClusterDetails(frame, namespace, cluster)).getByTestId(
          `capi-details-workers-${MACHINE_DEPLOYMENTS_PAGE}-link`,
        );

        await link.waitFor(viewTimeout);
        await link.click();
        await says(
          `${MACHINE_DEPLOYMENT_LIST.pageTestId}-filter-outside`,
          outside(`Cluster ${cluster}`, MACHINE_DEPLOYMENT_LIST.plural),
        );
        await selectNamespaces(frame, [namespace]);
        await lists(`the MachineDeployment of ${cluster}`, MACHINE_DEPLOYMENT_LIST, [name]);

        await selectNamespaces(frame, [namespaceOf(HEALTHY)]);

        const kept = await detailsByAddress(MACHINE_DEPLOYMENT_LIST, namespace, name);

        // The MachineDeployment goes in one event, with no finalizer; the garbage collector takes its MachineSets and
        // their Machines away after it. With a cascade that orphans, the API server would give it a finalizer, and the
        // view could keep the words of an object being deleted.
        scripts().kubectl(["delete", MACHINE_DEPLOYMENTS, name, "--namespace", namespace, "--timeout", "60s"]);

        const gone = kept.getByTestId("capi-details-gone");

        await gone.waitFor(viewTimeout);
        expect((await gone.textContent())?.trim()).toBe(
          "This MachineDeployment is not there any more: what it showed is kept until the details close.",
        );
        expect(await titleOf(replicaDrawer(frame, MACHINE_DEPLOYMENT_LIST))).toBe(`MachineDeployment: ${name}`);

        // What its own spec and its own status say stays; its MachineSets and its Machines go with it.
        const own = MACHINE_DEPLOYMENT_TEXTS.filter((testId) =>
          /-(?:place|counter|autoscaler|strategy|version-wanted)/.test(testId),
        );
        const wanted = Object.fromEntries(Object.entries(expected.texts).filter(([testId]) => own.includes(testId)));

        expect(Object.keys(wanted).length, "the words that stay").toBeGreaterThan(0);
        expect(await readValues(kept, own)).toEqual(wanted);
      });
      expect(await opened().session.errors()).toEqual([]);
    },
    600 * 1000,
  );

  it(
    "stays live: a label that the scripts set with a merge patch reaches the row, found by the search of the label, and the details, with no reload, and leaves both once it is removed (12)",
    async () => {
      const { frame } = opened();

      await withOwnObjects(async ({ name }) => {
        const key = "freelens-capi-session";
        const label = `${key}=session-${Date.now()}`;
        const write = (value: string | null) =>
          scripts().kubectl([
            ...["patch", MACHINE_DEPLOYMENTS, name, "--namespace", OWN_DEPLOYMENT_NAMESPACE, "--type", "merge"],
            ...["--patch", JSON.stringify({ metadata: { labels: { [key]: value } } })],
          ]);

        // The namespace of the session alone: `rollout-states` holds a MachineDeployment of the same name.
        await selectNamespaces(frame, [OWN_DEPLOYMENT_NAMESPACE]);

        const page = await listPage(MACHINE_DEPLOYMENT_LIST);

        await lists("the MachineDeployment of the session", MACHINE_DEPLOYMENT_LIST, [name]);
        await searchList(page, label);
        await lists("no row with a label that is not set", MACHINE_DEPLOYMENT_LIST, []);
        write(label.slice(key.length + 1));
        await lists("the row of the label", MACHINE_DEPLOYMENT_LIST, [name]);
        write(null);
        await lists("no row once the label is removed", MACHINE_DEPLOYMENT_LIST, []);

        const metadata = (await detailsByAddress(MACHINE_DEPLOYMENT_LIST, OWN_DEPLOYMENT_NAMESPACE, name)).getByTestId(
          "capi-details-section-metadata",
        );
        const shown = metadata.locator(`[title="${label}"]`);

        expect(await shown.count(), "the label in the details before the write").toBe(0);
        write(label.slice(key.length + 1));
        await shown.waitFor(viewTimeout);
        write(null);
        await shown.waitFor({ state: "detached", ...viewTimeout });
      });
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
    const namespace = namespaceOf(HEALTHY);
    const name = deploymentOf(HEALTHY);

    if (process.env.TEST_PLANT_WRITE) {
      pending.set("the planted label", () => {
        scripts().kubectl([
          ...["patch", MACHINE_DEPLOYMENTS, name, "--namespace", namespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { "freelens-capi-planted": null } } })],
        ]);
      });
      await frame.evaluate(
        async ({ namespace, name }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "MachineDeployment" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the MachineDeployments at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
        },
        { namespace, name },
      );
    }
    if (process.env.TEST_PLANT_SECRET_READ) {
      await plantedRead("TEST_PLANT_SECRET_READ", `/api/v1/namespaces/${namespace}/secrets`);
    }
    if (process.env.TEST_PLANT_SCALE_READ) {
      await plantedRead("TEST_PLANT_SCALE_READ", `${pathOf(namespace, "machinedeployments")}/${name}/scale`);
    }
    if (process.env.TEST_PLANT_V1BETA1_READ) {
      await plantedRead("TEST_PLANT_V1BETA1_READ", pathOf(namespace, "machinedeployments", "v1beta1"));
    }
    if (process.env.TEST_PLANT_TEMPLATE_READ) {
      await plantedRead(
        "TEST_PLANT_TEMPLATE_READ",
        `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${namespace}/kubeadmconfigtemplates`,
      );
    }
  }

  it("sends no request but a GET, a list or a watch, to the groups that the views read, none that reads a Secret, none at v1beta1, none for the scale subresource, none for a KubeadmConfigTemplate from any page but the tree, and leaves every object of the fixtures at the version that it had (13; Safety)", async () => {
    await selectNamespaces(opened().frame, namespaces);
    await rendered(await listPage(MACHINE_SET_LIST));
    await rendered(await listPage(MACHINE_DEPLOYMENT_LIST));
    await plants();

    const requests = recorder?.requests() ?? [];
    const inWindow = requestsBetween(requests, safetyFrom);
    const notOnTree = requestsWithin(requests, outOfTree);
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
          "The frame asked for KubeadmConfigTemplates while it showed another page than the tree",
          requestLines(kubeadmTemplateRequests(notOnTree)),
        ],
      ] as const
    ).flatMap(([what, lines]) => (lines === "" ? [] : [`${what}:\n${lines}`]));

    console.log(
      `the check of Safety read ${requests.length} requests, ${notOnTree.length} of them in ${outOfTree.length} windows with no tree open, and ${after.size} objects`,
    );
    // Checks that read nothing would find nothing.
    expect(inWindow.length, "the requests that the check read").toBeGreaterThan(0);
    expect(notOnTree.length, "the requests with no tree open that the check read").toBeGreaterThan(0);
    expect(before?.size ?? 0, "the objects of the fixtures that the check read").toBeGreaterThan(0);
    expect(failed).toEqual([]);
  });
});
