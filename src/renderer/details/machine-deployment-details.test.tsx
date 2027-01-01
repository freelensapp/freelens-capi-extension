// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  definition,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { at } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects } from "../../../test/view-sources";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { indexContext, StatusMemo } from "../../common/views/context";
import { machineDeploymentDetailsOf } from "../../common/views/machine-deployment-details";
import { nodeDetailsOf } from "../../common/views/node-details";
import { mountedPageSource, publishPageSource } from "../reads/cluster-source";
import { clustersKind, machineDeploymentsKind, machineSetsKind, machinesKind } from "../reads/page-stores";
import { closeAction, openedAction } from "../writes/action-state";
import { hearServerDate } from "../writes/server-clock";
import styles from "./cluster-details.module.scss";
import {
  MachineDeploymentPanel,
  MachineDeploymentView,
  SourcedMachineDeploymentView,
} from "./machine-deployment-details";
import { MachineDeploymentDetailsDrawer } from "./machine-deployment-details-drawer";
import { ObjectDetails } from "./object-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { ClusterObject, KubeObjectData, MachineDeploymentObject } from "../../common/status/index";
import type { ClusterTree, NodeStatus } from "../../common/views/cluster-tree";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { ReadsState } from "../../common/views/read-state";
import type { MachineDeployment } from "../api/machine-deployment/machine-deployment-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachineDeploymentSource } from "./machine-deployment-details";

// The cases of SPEC-0009, "Tests", "Unit", `machine-deployment-details.test.tsx`: the sections of the details of a
// MachineDeployment from the sets of the fixtures, and from copies of them for the states that no fixture holds, each
// inside its error boundary; the nested table of the MachineSets, whose names open their details on the page and in the
// panel and their nodes in the tree, with the Machines of each a button to their list on the page and in the panel, and
// words in the tree (P7, P10); a KubeadmConfigTemplate, which
// every view opens at its node in the tree, never in the details of the host (P11, P12); the shared sections of P7
// equal between the page, a view with stores of its own, the panel and the tree, and the targets of their links
// different; whose reads a view takes (P13); its states; and its clock. What the sections hold is the case of
// `machine-deployment-details.test.ts`; these cases render it. And those of SPEC-0017 for these details (P1, P4, P7):
// the section Events last, where the details have it; its cases are in `events-section.test.tsx`.

// The function of the details, as the view imports it, which a case makes give what throws.
vi.mock("../../common/views/machine-deployment-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-deployment-details")>();

  return { ...actual, machineDeploymentDetailsOf: vi.fn(actual.machineDeploymentDetailsOf) };
});

const CORE = "cluster.x-k8s.io";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };

type Writable = Record<string, any>;

// A MachineDeployment of the fixtures with what the page read of it: its objects, their reads, and the tree of its
// Cluster.
interface View {
  readonly namespace: string;
  readonly name: string;
  readonly held: readonly KubeObjectData[];
  readonly tree: ClusterTree;
  readonly statuses: ReadonlyMap<string, NodeStatus>;
  readonly memo: StatusMemo;
  readonly clusters: KindObjects<ClusterObject>;
  readonly objects: ContextObjects;
  readonly context: ContextIndex;
  // The kinds of a provider that the page reads, those that its templates name whatever the read of the Clusters
  // answers, where the reads of a tree follow its Cluster.
  readonly kinds: ReadonlyMap<string, ProviderKindObjects>;
  readonly reads: ReadsState;
}

type Change = (objects: Writable[], deployment: Writable) => void;

function named(objects: readonly Writable[], kind: string, end = ""): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name.endsWith(end));

  if (found === undefined) throw new Error(`No ${kind} ${end} in the set`);
  return found;
}

// The MachineDeployment of a state whose name ends with `end`, with the change of the case, over the reads that the case
// gives.
function viewOf(state: string, change: Change = () => undefined, options: TreeSourceOptions = {}, end = ""): View {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const deployment = named(objects, "MachineDeployment", end);
  const { name: cluster, namespace } = named(objects, "Cluster").metadata;

  change(objects, deployment);

  const held = hostObjects(objects as unknown as KubeObject[]) as unknown as KubeObjectData[];
  const source = treeSourceOf(held, {
    providers: READ_NO_DEPLOYMENT,
    cluster: { namespace, name: cluster },
    ...options,
  });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, namespace, cluster);
  const tree = outcome.state === "found" ? outcome.tree : ({ nodes: new Map() } as unknown as ClusterTree);
  const memo = new StatusMemo();
  const { [`${CORE}/Cluster`]: _cluster, ...failures } = options.failures ?? {};
  const pending = (options.pending ?? []).filter((kind) => kind !== `${CORE}/Cluster`);
  const ofPage = treeSourceOf(held, { ...options, cluster: { namespace, name: cluster }, failures, pending });

  return {
    namespace,
    name: deployment.metadata.name,
    kinds: ofPage.objects.tree?.providers ?? new Map(),
    reads: {
      ...source.objects.reads,
      kinds: { ...ofPage.objects.reads.kinds, ...source.objects.reads.kinds },
    } as ReadsState,
    held,
    tree,
    statuses: outcome.state === "found" ? evaluateTree(tree, index, CAPTURE, memo) : new Map(),
    memo,
    clusters: source.clusters,
    objects: source.objects,
    context: index.context,
  };
}

// The stores of the reads of a page, of which its views take the kinds alone.
const NO_STORE = undefined as never;

// The reads of the page of the MachineDeployments over the objects of a view, whose kinds of a provider hold no
// KubeadmConfigTemplate, which the page does not read (P12).
function sourceOf(view: View, reads: ReadsState = view.reads): MachineDeploymentSource {
  const objects: ContextObjects = { ...view.objects, reads, clusters: view.clusters };
  const index = indexContext(objects);

  return {
    reads,
    definitions: undefined as unknown as MachineDeploymentSource["definitions"],
    clusters: () => view.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      { ...machineDeploymentsKind(NO_STORE), key: objects.machineDeployments.key ?? "" },
      { ...clustersKind(NO_STORE, "deployment-clusters"), key: view.clusters.key ?? "" },
      { ...machineSetsKind(NO_STORE), feeds: "deployment-sets", key: objects.machineSets.key ?? "" },
      { ...machinesKind(NO_STORE), feeds: "machines", key: objects.machines.key ?? "" },
      {
        kind: "MachineHealthCheck",
        noun: "MachineHealthChecks",
        feeds: "health-checks",
        group: CORE,
        resource: "machinehealthchecks",
        key: objects.healthChecks.key ?? "",
      },
    ],
    machineDeployments: () => objects.machineDeployments as KindObjects<MachineDeploymentObject>,
    providerObjects: () => view.kinds,
  };
}

// The details of the extension over the list of the page, with the metadata, from the reads of the page.
function page(view: View, viewHost: ViewHost = viewHostOfMocks()) {
  return render(
    <MachineDeploymentView
      source={sourceOf(view)}
      namespace={view.namespace}
      name={view.name}
      host={viewHost}
      metadata={true}
    />,
  );
}

// The MachineDeployment at a version, with the `uid` that it keeps from one version to the next, and its MachineSets as
// they were, where each reading of the set gives new identities.
function atVersion(resourceVersion: string): Change {
  return (objects, deployment) => {
    for (const { kind, metadata } of objects) {
      if (kind === "MachineSet") Object.assign(metadata, { uid: `of-${metadata.name}`, resourceVersion: "1" });
    }
    Object.assign(deployment.metadata, { uid: "the-object", resourceVersion });
  };
}

// The details of the node of the MachineDeployment in the tree of its Cluster.
function nodeOf(view: View, openNode: (node: string) => void = () => undefined) {
  const id = `${CORE}/MachineDeployment/${view.name}`;
  const node = view.tree.nodes.get(id);
  const status = view.statuses.get(id);

  if (node?.form !== "object" || status === undefined) throw new Error(`No node of ${view.name}`);

  const details = nodeDetailsOf(view.tree, node, {
    status,
    conditions: view.memo.conditions(node.object, status.context, status.key),
    statusOf: (each) => view.statuses.get(each),
    context: view.objects,
  });

  return (
    <ObjectDetails
      details={details}
      links={{ target: () => ({ form: "text" }), openCluster: () => undefined, openNode }}
      openNode={openNode}
      machineDeployment={{ index: view.context, objects: view.objects.tree?.providers }}
    />
  );
}

function inTree(view: View, openNode?: (node: string) => void) {
  return render(nodeOf(view, openNode));
}

// The words of an element, without those of its tooltips and of what is closed, with the spinner of the host as one.
function wordsOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;

  for (const hidden of copy.querySelectorAll("[hidden]")) hidden.remove();
  for (const spinner of copy.querySelectorAll('[data-testid="capi-details-spinner"]')) {
    spinner.textContent = "(spinner)";
  }
  return copy.textContent ?? "";
}

// The rows of an element, each by its name and its words.
function rowsOf(element: Element): string[] {
  return [...element.querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${wordsOf(row.querySelector(".value") ?? row)}`,
  );
}

const SECTIONS = {
  metadata: "capi-details-section-metadata",
  status: "capi-details-section-status",
  place: "capi-machine-deployment-section-place",
  replicas: "capi-machine-deployment-section-replicas",
  versions: "capi-machine-deployment-section-versions",
  rollout: "capi-machine-deployment-section-rollout",
  machines: "capi-machine-deployment-section-machines",
  template: "capi-machine-deployment-section-template",
  remediation: "capi-machine-deployment-section-remediation",
  conditions: "capi-details-section-conditions",
  events: "capi-details-section-events",
} as const;

function sectionIds(root: Element = document.body): (string | null)[] {
  return [...root.querySelectorAll("[data-testid*='-section-']")].map((section) => section.getAttribute("data-testid"));
}

function rows(section: keyof typeof SECTIONS): string[] {
  return rowsOf(screen.getByTestId(SECTIONS[section]));
}

function tooltip(testId: string): string {
  return screen.getByTestId(`${testId}-tooltip`).textContent ?? "";
}

// The nested table of the MachineSets, each row by the words of its cells, its head first.
function tableRows(): string[][] {
  const table = screen.getByTestId("capi-machine-deployment-table-box");

  return [...table.querySelectorAll("[data-host-table-head], [data-host-table-row]")].map((row) =>
    [...row.querySelectorAll(".TableCell")].map(wordsOf),
  );
}

// The controls of an element, each by what it says that it opens, or by its address for a link to the details of the
// host.
function targetsOf(element: Element): string[] {
  return [...element.querySelectorAll("a, button[data-capi-opens]")].map(
    (control) => control.getAttribute("data-capi-opens") ?? control.getAttribute("href") ?? "",
  );
}

const settle = async () => {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
};

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

const ROLLING = "freelens-capi-rolling-out";
const ROLLING_DEPLOYMENT = `${ROLLING}-md-0-t96dp`;
const CURRENT_SET = `${ROLLING_DEPLOYMENT}-k525t`;
const OLD_SET = `${ROLLING_DEPLOYMENT}-xkg62`;
const BOOTSTRAP = `${ROLLING}-md-0-zq7j4`;
const BOOTSTRAP_NODE = `bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${BOOTSTRAP}`;
const INFRASTRUCTURE = `${ROLLING}-md-0-hcxz5`;
const OWNED = `owner:${CORE}/MachineDeployment/${ROLLING}/${ROLLING_DEPLOYMENT}`;
const HEAD = ["Revision", "Name", "Replicas", "Version", "Activity", "Condition", "Machines"];

// The address of the details of the host of an object of the infrastructure provider.
function hostAddress(kind: string, namespace: string, name: string): string {
  return `?kube-details=${encodeURIComponent(`/apis/test/${kind}/${namespace}/${name}`)}`;
}

// What the count of the Machines of a MachineSet of the rollout opens.
function ownedBySet(name: string): string {
  return `owner:${CORE}/MachineSet/${ROLLING}/${name}`;
}

// What the controls of a section open.
function targetsIn(section: keyof typeof SECTIONS): string[] {
  return targetsOf(screen.getByTestId(SECTIONS[section]));
}

describe("the sections of the details of a MachineDeployment (SPEC-0009, The details)", () => {
  it("show the MachineDeployment of rolling-out, every section in its order with its rows, the rows of its MachineSets with the current one first", () => {
    page(viewOf("rolling-out"));

    expect(sectionIds()).toEqual(Object.values(SECTIONS));
    expect(rows("metadata").filter((row) => !row.startsWith("Annotations"))).toEqual([
      `Namespace: ${ROLLING}`,
      `Controlled By: Cluster ${ROLLING}`,
    ]);
    expect(rows("status").slice(0, 2)).toEqual(["Health: Degraded", "Rests on: Available: True"]);
    expect(rows("place")).toEqual([
      `Cluster: ${ROLLING}`,
      "Topology: md-0, managed by the topology of its Cluster",
      `Selector: cluster.x-k8s.io/cluster-name=${ROLLING},topology.cluster.x-k8s.io/deployment-name=md-0,topology.cluster.x-k8s.io/owned=`,
    ]);
    expect(rows("replicas")).toEqual([
      "Desired: 2 Machines, set by the topology of its Cluster Scale",
      "Current: 3 Machines",
      "Ready: 2 Machines",
      "Available: 2 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(rows("versions")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 3 Machines"]);
    expect(rows("rollout")).toEqual([
      "Strategy: RollingUpdatemax surge 1, max unavailable 0, no Machine created past 3 during a rollout",
      "Rollout after: 2025-12-31T23:59:38Z, passed: 1 of 2 Machines created since Restart rollout",
      "Rollouts: not paused Pause rollouts",
      "Revision: 2",
    ]);
    expect(tableRows()).toEqual([
      HEAD,
      [
        "2 Current",
        CURRENT_SET,
        "0/1",
        "v1.37.0",
        "Provisioning 2025-12-31T23:59:40Z",
        "Unhealthy",
        "1 Machine: 1 Unhealthy",
      ],
      ["1 Old", OLD_SET, "2/2", "v1.37.0", "Idle", "Healthy", "2 Machines: 2 Healthy"],
    ]);
    expect(rows("machines")).toEqual(["Count: 3 Machines: 1 Unhealthy, 2 Healthy"]);
    expect(rows("template").filter((row) => !row.startsWith("Labels"))).toEqual([
      "Node deletion: not set: a Machine takes 10s when it is created",
      `Bootstrap: KubeadmConfigTemplate ${BOOTSTRAP}`,
      `Infrastructure: DevMachineTemplate ${INFRASTRUCTURE}`,
    ]);
    expect(rows("remediation")).toEqual(["In flight: No boundOnly the current MachineSet remediates."]);
    expect(rows("conditions")).toHaveLength(9);
  });

  it("say in tooltips what the numbers of the strategy do, what a counter counts, the revision of the MachineDeployment, every counter of a MachineSet and whose Machines are counted", () => {
    page(viewOf("rolling-out"));

    expect(tooltip("capi-machine-deployment-strategy-words")).toMatch(
      /^The controller resolves a percentage .*The desired Machines plus the surge, as the controller resolved it\./,
    );
    // The host cuts a text with its tooltip at the end of its line: these words take the lines that they need.
    expect(screen.getByTestId("capi-machine-deployment-strategy-words").parentElement?.className).toBe(styles.whole);
    expect(tooltip("capi-machine-deployment-counter-ready-value")).toBe("Its Machines whose Ready is True.");
    expect(
      screen.getAllByTestId("capi-machine-deployment-set-revision-tooltip").map((element) => element.textContent),
    ).toEqual(["Its MachineDeployment is at this revision.", "Its MachineDeployment is at revision 2."]);
    expect(screen.getAllByTestId("capi-machine-deployment-set-replicas-tooltip")[0].textContent).toContain(
      "Desired: 1 MachineCurrent: 1 MachineReady: 0 MachinesAvailable: 0 MachinesUp to date: 1 Machine",
    );
    expect(tooltip("capi-machine-deployment-machine-counts")).toBe(
      "The Machines that the MachineSets of this MachineDeployment control, by their owner references.",
    );
  });

  it("show the MachineDeployment of no-status with no selector, no MachineSet, no Machine and no condition, whose section is left out, and N/A for what is not written", () => {
    page(viewOf("no-status"));

    expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((id) => id !== SECTIONS.conditions));
    expect(rows("place").map((row) => row.split(":")[0])).toEqual(["Cluster", "Topology"]);
    expect(rows("replicas").slice(0, 2)).toEqual(["Desired: 2 Machines Scale", "Current: N/A, not written yet"]);
    expect(rows("rollout")).toEqual([
      "Strategy: RollingUpdatemax surge 1, max unavailable 0",
      "Rollout after: not set Restart rollout",
      "Rollouts: not paused Pause rollouts",
      "MachineSets: No MachineSets yet",
    ]);
    expect(screen.queryByTestId("capi-machine-deployment-table-box")).toBeNull();
    expect(screen.queryByTestId("capi-machine-deployment-no-current")).toBeNull();
    expect(rows("machines")).toEqual(["Count: 0 Machines"]);
    // Left out, not failed inside its boundary.
    expect(document.querySelector(".ErrorBoundary")).toBeNull();
  });

  // The row of each section that throws as it renders, by its test id or by its name.
  it.each([
    ["metadata", "Namespace"],
    ["status", "Rests on"],
    ["place", "Selector"],
    ["replicas", "Desired"],
    ["versions", "Wanted"],
    ["rollout", "Strategy"],
    ["machines", "capi-machine-deployment-machine-count"],
    ["template", "Node deletion"],
    ["remediation", "In flight"],
    ["conditions", "capi-details-condition"],
  ] as const)(
    "keep every other section when the section %s throws as it renders, the error view of the host in its place alone, and draw it again once the MachineDeployment has a new resourceVersion",
    (id, broken) => {
      const restore = breakRow(broken, `the ${id} broke`);
      const failed = () => screen.queryAllByText(`Error: the ${id} broke`);
      const { rerender } = render(pageAt("1"));

      expect(failed().map((view) => view.className)).toEqual(["ErrorBoundary"]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((each) => each !== SECTIONS[id]));

      // What made the section fail is gone: the error stays at the same version, and not at a new one.
      restore();
      rerender(pageAt("1"));
      expect(failed()).toHaveLength(1);
      rerender(pageAt("2"));
      expect(failed()).toEqual([]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS));
    },
  );
});

// The details of the extension over the MachineDeployment of `rolling-out` at a version, in new objects each time, as
// the store of the host replaces them, with what stands around the details.
function pageAt(resourceVersion: string, view = viewOf("rolling-out", atVersion(resourceVersion))) {
  return (
    <>
      <MachineDeploymentView
        source={sourceOf(view)}
        namespace={view.namespace}
        name={view.name}
        host={viewHostOfMocks()}
        metadata={true}
      />
      <p>the list</p>
    </>
  );
}

// Keeps what React writes of an error that a boundary catches out of the console until the case ends.
function quietConsole() {
  const written = vi.spyOn(console, "error").mockImplementation(() => undefined);

  onTestFinished(() => written.mockRestore());
}

// Makes the row of a name, or of a test id, throw as it renders, until the function that it gives is called or the case
// ends.
function breakRow(broken: string, message: string): () => void {
  const item = Renderer.Component.DrawerItem;
  const draw = item.getMockImplementation();
  const restore = () => {
    if (draw !== undefined) item.mockImplementation(draw);
  };

  quietConsole();
  onTestFinished(restore);
  item.mockImplementation((props) => {
    if (props.name === broken || props["data-testid"] === broken) throw new Error(message);
    return draw?.(props) ?? null;
  });
  return restore;
}

describe("an error in the view of one MachineDeployment and in its node in the tree", () => {
  it("shows the error view of the host in the place of the view when what the sections share fails, leaves the list, and draws the view again once the MachineDeployment has a new resourceVersion", () => {
    const detailsOf = vi.mocked(machineDeploymentDetailsOf);
    const real = detailsOf.getMockImplementation() as typeof machineDeploymentDetailsOf;
    const failed = () => screen.queryByText("TypeError: the sections failed");
    const shown = () => sectionIds(screen.getByTestId("capi-machine-deployment-details-view"));

    quietConsole();
    detailsOf.mockImplementation((inputs) =>
      Object.defineProperty({ ...real(inputs) }, "replicas", {
        get: () => {
          throw new TypeError("the sections failed");
        },
      }),
    );
    onTestFinished(() => {
      detailsOf.mockImplementation(real);
    });

    const { rerender } = render(pageAt("1"));

    expect(failed()?.className).toBe("ErrorBoundary");
    expect(shown()).toEqual([]);
    expect(screen.getByText("the list")).toBeDefined();

    // What made it fail is gone: the error stays at the same version, and not at a new one.
    detailsOf.mockImplementation(real);
    rerender(pageAt("1"));
    expect(failed()).not.toBeNull();
    rerender(pageAt("2"));
    expect(failed()).toBeNull();
    expect(shown()).toEqual(Object.values(SECTIONS));
  });

  it("shows it in the place of the section Rollout alone, and draws it again once a MachineSet that it names changes or goes, at the same resourceVersion of the MachineDeployment", () => {
    // The old one, the last of its rows: any of them counts, and not the first alone.
    const oldAt = (resourceVersion: string, gone = false) =>
      pageAt(
        "1",
        viewOf("rolling-out", (objects, deployment) => {
          atVersion("1")(objects, deployment);

          const { metadata } = named(objects, "MachineSet", OLD_SET);

          metadata.resourceVersion = resourceVersion;
          // One that no MachineDeployment controls any more is none of its MachineSets.
          if (gone) metadata.ownerReferences = [];
        }),
      );
    const failed = () => screen.queryAllByText("Error: the rollout broke").map((view) => view.className);

    for (const [changed, names] of [
      [oldAt("2"), [CURRENT_SET, OLD_SET]],
      [oldAt("1", true), [CURRENT_SET]],
    ] as const) {
      const restore = breakRow("Strategy", "the rollout broke");
      const { rerender, unmount } = render(oldAt("1"));

      expect(failed()).toEqual(["ErrorBoundary"]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((id) => id !== SECTIONS.rollout));

      restore();
      // What made it fail is gone: the error stays while neither the MachineDeployment nor a MachineSet is another.
      rerender(oldAt("1"));
      expect(failed()).toEqual(["ErrorBoundary"]);
      rerender(changed);
      expect(failed()).toEqual([]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS));
      expect(tableRows().map((cells) => cells[1])).toEqual(["Name", ...names]);
      unmount();
    }
  });

  it("shows it in the place of the rows Topology and Selector of the node in the tree alone, and draws them again once the MachineDeployment has a new resourceVersion", () => {
    const restore = breakRow("Topology", "the topology broke");
    const failed = () => screen.queryAllByText("Error: the topology broke");
    const atNode = (resourceVersion: string) => nodeOf(viewOf("rolling-out", atVersion(resourceVersion)));
    const topology = () => screen.queryByTestId("capi-machine-deployment-place-topology");
    const { rerender } = render(atNode("1"));

    expect(failed().map((view) => view.className)).toEqual(["ErrorBoundary"]);
    expect(screen.getByTestId("capi-node-section-place")).toBeDefined();
    expect(screen.getByTestId(SECTIONS.replicas)).toBeDefined();

    restore();
    rerender(atNode("1"));
    expect(failed()).toHaveLength(1);
    rerender(atNode("2"));
    expect(failed()).toEqual([]);
    expect(topology()).not.toBeNull();
  });
});

// The rows of the activities of the Status, each by its words.
function activities(): string[] {
  return screen.getAllByTestId("capi-details-activity-row").map(wordsOf);
}

describe("the Status section (SPEC-0009, The details, 2)", () => {
  it("nests under Rolling out and Scaling down the message of their conditions, and nothing under an activity of a Machine", () => {
    page(viewOf("rolling-out"));

    const messages = screen
      .getAllByTestId("capi-details-activity-row")
      .map((row) => within(row).queryAllByTestId("capi-details-line").map(wordsOf));

    expect(activities().map((row) => row.split(" 2025")[0])).toEqual(["Provisioning", "Rolling out", "Scaling down"]);
    expect(messages).toEqual([
      [],
      ["Rolling out 2 not up-to-date replicas", "* MachineDeployment spec.rolloutAfter expired"],
      ["Scaling down from 3 to 2 replicas"],
    ]);
    expect(screen.queryByTestId("capi-details-activity-remark")).toBeNull();
  });

  it("says of a pause what pauses it, that nothing of the object is reconciled meanwhile, and its message as written, in this order", () => {
    page(viewOf("paused"));

    expect(activities()).toEqual([
      "Paused 2025-12-31T23:59:45Z since 2025-12-31T23:59:45Z" +
        "Paused by spec.paused of its Cluster, which reaches every object of it whose controller honours it" +
        "Nothing of this MachineDeployment is reconciled meanwhile." +
        "Cluster spec.paused is set to true",
    ]);
  });

  it("says of a paused rollout that spec.paused pauses it and that the object still scales, with the lines of RollingOut after the first", () => {
    page(viewOf("rollout-states", undefined, {}, "-paused"));

    expect(activities()).toEqual([
      "Rollout pausedPaused by spec.paused of this MachineDeployment. The rollouts stop, and the object still scales.* MachineDeployment spec.rolloutAfter expired",
    ]);
  });

  it("opens from a message the details of a MachineSet that the view read, on the page of its kind, and shows any other name as text (P11)", async () => {
    const view = viewOf("rolling-out", (_objects, deployment) => {
      deployment.status.conditions.find((condition: Writable) => condition.type === "RollingOut").message =
        `* MachineSets ${OLD_SET}, absent: waiting\n* Machine ${OLD_SET}: waiting`;
    });

    published(sourceOf(view));
    for (const shown of [page, panelOf]) {
      const viewHost = viewHostOfMocks();
      const { unmount } = shown(view, viewHost);

      await settle();

      const [message] = screen.getAllByTestId("capi-details-activity-message");

      expect(targetsOf(message), shown.name).toEqual([`machine-set:${ROLLING}/${OLD_SET}`]);
      expect(message.textContent, shown.name).toContain(`* MachineSets ${OLD_SET}, absent: waiting`);
      fireEvent.click(within(message).getByRole("button", { name: OLD_SET }));
      expect(viewHost.openMachineSet.mock.calls, shown.name).toEqual([[ROLLING, OLD_SET]]);
      unmount();
    }
  });
});

describe("the section Place and the metadata (SPEC-0009, The details, 1 and 3)", () => {
  it("open the Cluster from the metadata, from its row and from who sets the replicas, each a button, and show any other owner as text, with no error of React for two of the same kind and name", () => {
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);

    onTestFinished(() => written.mockRestore());

    const viewHost = viewHostOfMocks();
    const cluster = `cluster:${ROLLING}/${ROLLING}`;

    page(
      viewOf("rolling-out", (_objects, deployment) => {
        deployment.metadata.ownerReferences.push({
          apiVersion: "example.io/v1",
          kind: "Cluster",
          name: ROLLING,
          uid: "another",
        });
      }),
      viewHost,
    );

    expect(targetsIn("metadata")).toEqual([cluster]);
    expect(targetsIn("place")).toEqual([cluster]);
    expect(targetsIn("replicas")).toEqual([cluster]);
    expect(wordsOf(screen.getByTestId("capi-details-owners"))).toContain(`Cluster ${ROLLING}Cluster ${ROLLING}`);
    for (const section of ["metadata", "place", "replicas"] as const) {
      fireEvent.click(
        within(screen.getByTestId(SECTIONS[section])).getByRole("button", { name: /^(freelens|set by)/ }),
      );
    }
    expect(viewHost.openCluster.mock.calls).toEqual(Array.from({ length: 3 }, () => [ROLLING, ROLLING]));
    expect(written.mock.calls).toEqual([]);
  });

  it("say a Cluster that the view did not read as text, with the answer of the cluster and the permission, one that its namespace does not hold with why alone, and one still loading with the spinner", () => {
    const place = (options: TreeSourceOptions, change?: Change) => {
      cleanup();
      page(viewOf("rolling-out", change, options));
      expect(targetsIn("place")).toEqual([]);
      expect(targetsIn("metadata")).toEqual([]);
      return rows("place")[0];
    };

    expect(place({ failures: { [`${CORE}/Cluster`]: [FORBIDDEN] } })).toBe(
      `Cluster: ${ROLLING}Not read. The Clusters of this namespace could not be read, and are held back until a load of them ends well.` +
        `${FORBIDDEN.message}Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.`,
    );
    expect(place({ pending: [`${CORE}/Cluster`] })).toBe(`Cluster: ${ROLLING} (spinner)`);
    expect(
      place({}, (objects) => {
        objects.splice(objects.indexOf(named(objects, "Cluster")), 1);
      }),
    ).toBe(`Cluster: ${ROLLING}No Cluster named ${ROLLING} in the namespace ${ROLLING}, which was read.`);
  });
});

describe("the section Rollout (SPEC-0009, The details, 5; P9, P10)", () => {
  it("opens each MachineSet from its name, and the Machines of each, and those of the object, from their count, on the page of the Machines with that owner alone", () => {
    const viewHost = viewHostOfMocks();

    page(viewOf("rolling-out"), viewHost);

    expect(targetsIn("rollout")).toEqual([
      `machine-set:${ROLLING}/${CURRENT_SET}`,
      ownedBySet(CURRENT_SET),
      `machine-set:${ROLLING}/${OLD_SET}`,
      ownedBySet(OLD_SET),
    ]);
    expect(targetsIn("machines")).toEqual([OWNED]);

    const rollout = within(screen.getByTestId(SECTIONS.rollout));

    expect(rollout.getAllByRole("button").map((button) => button.getAttribute("aria-label"))).toEqual([
      `Restart rollout of MachineDeployment ${ROLLING_DEPLOYMENT}`,
      `Pause rollouts of MachineDeployment ${ROLLING_DEPLOYMENT}`,
      null,
      `Open the 1 Machine of MachineSet ${CURRENT_SET}`,
      null,
      `Open the 2 Machines of MachineSet ${OLD_SET}`,
    ]);
    fireEvent.click(rollout.getByRole("button", { name: OLD_SET }));
    expect(viewHost.openMachineSet.mock.calls).toEqual([[ROLLING, OLD_SET]]);
    expect(viewHost.openOwnedMachines).not.toHaveBeenCalled();

    fireEvent.click(rollout.getByRole("button", { name: `Open the 2 Machines of MachineSet ${OLD_SET}` }));
    fireEvent.click(
      within(screen.getByTestId(SECTIONS.machines)).getByRole("button", {
        name: `Open the 3 Machines of MachineDeployment ${ROLLING_DEPLOYMENT}`,
      }),
    );
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([
      [{ group: CORE, kind: "MachineSet", namespace: ROLLING, name: OLD_SET }],
      [{ group: CORE, kind: "MachineDeployment", namespace: ROLLING, name: ROLLING_DEPLOYMENT }],
    ]);
    // A click opens that page and nothing else.
    for (const [name, opened] of Object.entries(viewHost)) {
      expect([name, opened.mock.calls.length]).toEqual([name, { openMachineSet: 1, openOwnedMachines: 2 }[name] ?? 0]);
    }
  });

  it("stands the table alone in a box that Tab reaches, named as the table, which scrolls where the drawer is too narrow for it", () => {
    page(viewOf("rolling-out"));

    const box = within(screen.getByTestId(SECTIONS.rollout)).getByRole("region", { name: "MachineSets" });

    expect(box.getAttribute("tabindex")).toBe("0");
    expect(box.className).toBe(styles.tableBox);
    expect(box.getAttribute("data-testid")).toBe("capi-machine-deployment-table-box");
    expect([...box.children].map((child) => child.hasAttribute("data-host-table"))).toEqual([true]);
  });

  it("shows under the table the message of the Scaling up of the current MachineSet, and nothing there where it has none", () => {
    page(viewOf("scaling-up-held"));

    const held = rowsOf(screen.getByTestId(SECTIONS.rollout)).at(-1) ?? "";

    expect(held).toMatch(
      /^Current MachineSet: Scaling up from 1 to 2 replicas is blocked because:\* KubeadmControlPlane /,
    );
    expect(screen.queryByTestId("capi-machine-deployment-no-current")).toBeNull();
    cleanup();

    page(viewOf("rolling-out"));
    expect(screen.queryByTestId("capi-machine-deployment-current-held")).toBeNull();
  });

  it("says that no MachineSet is the current one while the rollouts are paused with a change pending, and that none remediates", () => {
    page(viewOf("rollout-states", undefined, {}, "-paused"));

    expect(rows("rollout").at(-1)).toBe(
      "Rollouts: paused by spec.paused Resume rolloutsThe rollouts stop, and the object still scales.No unhealthy Machine is replaced until the resume.",
    );
    expect(tableRows()[1][0]).toBe("1 Old");
    expect(screen.getByTestId("capi-machine-deployment-no-current").textContent).toBe(
      "No MachineSet is the current one",
    );
    expect(screen.getByTestId("capi-machine-deployment-remediation-who").textContent).toBe(
      "No MachineSet is the current one, and so none remediates until the rollouts resume.",
    );
  });

  it("shows an OnDelete with its words, a MachineSet with no Machine as 0 Machines, with no door, and N/A with why for a strategy and for a version that are not set", () => {
    page(viewOf("rollout-states"));

    expect(rows("rollout")[0]).toBe("Strategy: OnDeleteA Machine is replaced only once it is deleted.");
    expect(tableRows()[1].at(-1)).toBe("0 Machines");
    expect(within(screen.getAllByTestId("capi-machine-deployment-set")[0]).getAllByRole("button")).toHaveLength(1);
    cleanup();

    page(
      viewOf("rolling-out", (objects, deployment) => {
        delete deployment.spec.rollout;
        delete named(objects, "MachineSet", OLD_SET).spec.template.spec.version;
      }),
    );
    expect(rows("rollout")).toEqual([
      "Strategy: N/A",
      "Rollout after: not set Restart rollout",
      "Rollouts: not paused Pause rollouts",
      "Revision: 2",
    ]);
    expect(tooltip("capi-machine-deployment-strategy-type")).toBe("not set");
    expect(tableRows().map((cells) => cells[3])).toEqual(["Version", "v1.37.0", "N/A"]);
    expect(tooltip("capi-machine-deployment-set-version")).toBe("not set");
  });

  it.each([
    ["MachineSet", "machinesets", "sets-unread"],
    ["Machine", "machines", "machines-unread"],
  ])(
    "says that the %ss are not read, with the answer of the cluster and the permission, and shows the spinner while they load, never that there is none",
    (kind, resource, unread) => {
      const { rerender } = render(<div />);
      const show = (options: TreeSourceOptions) => {
        const view = viewOf("rolling-out", undefined, options);

        rerender(
          <MachineDeploymentView
            source={sourceOf(view)}
            namespace={view.namespace}
            name={view.name}
            host={viewHostOfMocks()}
            metadata={false}
          />,
        );
      };

      show({ failures: { [`${CORE}/${kind}`]: [FORBIDDEN] } });

      const why = `Not read. Its kind could not be read in the namespace of the Cluster.${FORBIDDEN.message}Reading it takes get, list and watch on ${resource} of cluster.x-k8s.io, in that namespace or over the whole cluster.`;

      expect(rows("machines")).toEqual([`Count: ${why}`]);
      expect(screen.getByTestId(`capi-machine-deployment-${unread}`).textContent).toMatch(/^Not read\. /);
      if (kind === "MachineSet") {
        expect(rows("rollout").at(-1)).toBe(`MachineSets: ${why}`);
        expect(screen.queryByTestId("capi-machine-deployment-remediation-who")).toBeNull();
      } else {
        // The MachineSets are there, each with N/A for its Machines, and why in the tooltip.
        expect(tableRows().map((cells) => cells.at(-1))).toEqual(["Machines", "N/A", "N/A"]);
        expect(targetsIn("rollout").filter((target) => target.startsWith("owner:"))).toEqual([]);
        expect(screen.getAllByTestId("capi-machine-deployment-set-machines-unread-tooltip")[0].textContent).toContain(
          FORBIDDEN.message,
        );
      }

      show({ pending: [`${CORE}/${kind}`] });
      expect(rows("machines")).toEqual(["Count: (spinner)"]);
      if (kind === "MachineSet") expect(rows("rollout").at(-1)).toBe("MachineSets: (spinner)");
      else expect(tableRows().map((cells) => cells.at(-1))).toEqual(["Machines", "(spinner)", "(spinner)"]);
    },
  );

  it("shows the spinner in the place of the marks of a MachineSet and beside the number of its Machines while what the model reads of them loads", () => {
    page(viewOf("rolling-out", undefined, { pending: [`${CORE}/MachineHealthCheck`] }));

    expect(tableRows()[2].slice(4)).toEqual(["(spinner)", "(spinner)", "2 Machines (spinner)"]);
    expect(rows("machines")).toEqual(["Count: 3 Machines (spinner)"]);
  });
});

describe("the section Template (SPEC-0009, The details, 7; P11, P12)", () => {
  const template = (deployment: Writable) => deployment.spec.template.spec;
  const OTHER = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "ExampleConfigTemplate", name: "example" };

  it("opens the KubeadmConfigTemplate at its node in the tree of the Cluster, with no read of it, and the infrastructure template in the details of the host", () => {
    const viewHost = viewHostOfMocks();

    page(viewOf("rolling-out"), viewHost);

    expect(targetsIn("template")).toEqual([
      `node:${BOOTSTRAP_NODE}`,
      hostAddress("DevMachineTemplate", ROLLING, INFRASTRUCTURE),
    ]);
    fireEvent.click(within(screen.getByTestId("capi-machine-deployment-bootstrap-reference")).getByRole("button"));
    expect(viewHost.openTree.mock.calls).toEqual([[ROLLING, ROLLING, BOOTSTRAP_NODE]]);
    expect(host.showDetails).not.toHaveBeenCalled();
  });

  it("shows the KubeadmConfigTemplate as text with why while the view does not know the Cluster, and with the spinner while the Clusters load", () => {
    page(viewOf("rolling-out", undefined, { failures: { [`${CORE}/Cluster`]: [FORBIDDEN] } }));

    const [bootstrap] = rows("template").filter((row) => row.startsWith("Bootstrap"));

    expect(bootstrap).toMatch(
      new RegExp(`^Bootstrap: KubeadmConfigTemplate ${BOOTSTRAP}It opens in the tree of its Cluster, which the view`),
    );
    expect(bootstrap).toContain(FORBIDDEN.message);
    expect(targetsIn("template")).toEqual([hostAddress("DevMachineTemplate", ROLLING, INFRASTRUCTURE)]);
    cleanup();

    page(viewOf("rolling-out", undefined, { pending: [`${CORE}/Cluster`] }));
    expect(rows("template").find((row) => row.startsWith("Bootstrap"))).toBe(
      `Bootstrap: KubeadmConfigTemplate ${BOOTSTRAP} (spinner)`,
    );
  });

  it("shows a template of a provider that the view did not read as text, with the answer of the cluster and the permission", () => {
    page(
      viewOf("rolling-out", undefined, {
        failures: { "infrastructure.cluster.x-k8s.io/DevMachineTemplate": [FORBIDDEN] },
      }),
    );

    const [infrastructure] = rows("template").filter((row) => row.startsWith("Infrastructure"));

    expect(infrastructure).toMatch(new RegExp(`^Infrastructure: DevMachineTemplate ${INFRASTRUCTURE}Not read\\. `));
    expect(infrastructure).toContain(FORBIDDEN.message);
    expect(screen.getByTestId("capi-machine-deployment-permission").textContent).toContain("devmachinetemplates");
  });

  it("links a bootstrap template of another provider that the view read to the details of the host", () => {
    const view = viewOf("rolling-out", (_objects, deployment) => {
      template(deployment).bootstrap.configRef = OTHER;
    });
    const object = {
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: OTHER.kind,
      metadata: { name: OTHER.name, namespace: ROLLING },
    };
    const [infrastructure] = [...view.kinds.values()];
    const key = "bootstrap.cluster.x-k8s.io/ExampleConfigTemplate";
    const items = hostObjects([object as never]) as unknown as KubeObjectData[];
    const kinds = new Map([...view.kinds, [key, { ...infrastructure, items }]]);

    page({ ...view, kinds });

    expect(targetsIn("template")[0]).toBe(hostAddress(OTHER.kind, ROLLING, OTHER.name));
  });

  it("shows the names of the Machines, the deletion order and, with no reference, the data Secret as text that the view does not read, and says once what a change does", () => {
    page(
      viewOf("rolling-out", (_objects, deployment) => {
        deployment.spec.machineNaming = { template: "{{ .machineSet.name }}-{{ .random }}" };
        deployment.spec.deletion = { order: "Oldest" };
        template(deployment).bootstrap = { dataSecretName: "user-data" };
      }),
    );

    expect(rows("template").filter((row) => !/^(Labels|Node deletion|Infrastructure)/.test(row))).toEqual([
      "Machine names: {{ .machineSet.name }}-{{ .random }}",
      "Deletion order: Oldest",
      "Bootstrap: data Secret user-data, not read: this extension never reads the Secret of the bootstrap data",
    ]);
    expect(
      screen.getAllByTestId("capi-machine-deployment-template-change").map((element) => element.textContent),
    ).toEqual([
      "A change of the version, of the bootstrap, of the infrastructure reference or of the failure domain rolls the Machines out. A change of the Machine names or of the deletion order reaches the MachineSets alone, and one of any other row reaches the Machines in place.",
    ]);
  });
});

// The words of each shared section by its id, those of its tooltips among them, with the rows Topology and Selector,
// which the tree shows after the rows of the place of its node (P7).
function sharedWords(root: Element): Record<string, string> {
  const wordsById = (id: string) => {
    const element = root.querySelector(`[data-testid="${id}"]`);

    return element === null ? [] : [[id, element.textContent ?? ""]];
  };

  return Object.fromEntries([
    ...["topology", "selector"].flatMap((row) => wordsById(`capi-machine-deployment-place-${row}`)),
    // Nor the events, which the details that hold the sections draw after them (SPEC-0017, P1).
    ...Object.values(SECTIONS)
      .filter((id) => id !== SECTIONS.metadata && id !== SECTIONS.place && id !== SECTIONS.events)
      .flatMap(wordsById),
  ]);
}

// What the controls of each section open.
function targetsBySection(root: Element): Record<string, string[]> {
  return Object.fromEntries(
    Object.entries(SECTIONS).flatMap(([id, testId]) => {
      const section = root.querySelector(`[data-testid="${testId}"]`);
      const targets = section === null ? [] : targetsOf(section);

      return targets.length === 0 ? [] : [[id, targets]];
    }),
  );
}

// The cluster of the objects of a view, whose APIs the host registered, for a view that reads them with stores of its
// own: the definition of the KubeadmConfigTemplates among them, so that the kind resolves and could be read (P12).
function serveObjects(view: View) {
  serve(undefined, [
    ...DEFINITIONS,
    DEV_CLUSTERS,
    ...DEV_DEFINITIONS,
    definition(
      "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
      "bootstrap.cluster.x-k8s.io",
      "KubeadmConfigTemplate",
      {
        "cluster.x-k8s.io/v1beta1": "v1beta1",
        "cluster.x-k8s.io/v1beta2": "v1beta2",
        "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
      },
    ),
  ]);
  for (const api of Object.values(TREE_APIS)) host.registerApi(api);
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.cluster.set(api.apiBase, { items: view.held.filter((object) => object.kind === api.kind), failures: [] });
  }
}

// Publishes the reads of a mounted page until the function that it gives is called, or until the case ends.
function published(source: Parameters<typeof publishPageSource>[0]): () => void {
  const withdraw = publishPageSource(source);

  onTestFinished(withdraw);
  return withdraw;
}

// The panel in the details of the host, given the object that the host holds.
function panelOf(view: View, viewHost: ViewHost) {
  const object = view.held.find(
    (each) => each.kind === "MachineDeployment" && each.metadata.name === view.name,
  ) as unknown as MachineDeployment;

  return render(<MachineDeploymentPanel object={object} {...viewHost} />);
}

describe("the shared sections in the page, a view with stores of its own, the panel and the tree (SPEC-0009, P7)", () => {
  it.each([
    ["rolling-out", ""],
    ["rollout-states", "-paused"],
    ["scaling-up-held", ""],
    ["remediation", ""],
    ["paused", ""],
    ["no-status", ""],
    ["without-topology", ""],
  ])("show the MachineDeployment %s%s alike in the four, its rows of Place among them", async (state, end) => {
    const view = viewOf(state, undefined, {}, end);
    const ofPage = page(view);
    const words = sharedWords(ofPage.container);
    const { metadata: _metadata, ...pageTargets } = targetsBySection(ofPage.container);

    expect(Object.keys(words).length).toBeGreaterThan(7);
    ofPage.unmount();

    // The panel, from the reads of the page that is mounted, without the metadata, which the host shows above it.
    const withdraw = published(sourceOf(view));
    const panel = panelOf(view, viewHostOfMocks());

    await settle();
    expect(screen.queryByTestId(SECTIONS.metadata)).toBeNull();
    expect(sharedWords(panel.container)).toEqual(words);
    expect(targetsBySection(panel.container)).toEqual(pageTargets);
    panel.unmount();
    withdraw();

    // The same panel with no page mounted: its stores of its own, on the namespace of the object.
    serveObjects(view);

    const own = panelOf(view, viewHostOfMocks());

    await settle();
    // The line of the read of the providers of the frame, which a view with stores of its own holds, is no word of the
    // object.
    for (const line of own.container.querySelectorAll('[data-testid^="capi-details-providers"]')) line.remove();
    expect(sharedWords(own.container)).toEqual(words);
    expect(targetsBySection(own.container)).toEqual(pageTargets);
    own.unmount();

    const tree = inTree(view);

    expect(sharedWords(tree.container)).toEqual(words);
    expect(screen.queryByTestId(SECTIONS.place)).toBeNull();
    // The rows of Place that are the object's own, after those of the node.
    expect(
      screen
        .getByTestId("capi-node-section-place")
        .compareDocumentPosition(screen.getByTestId("capi-machine-deployment-place-topology")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("open different targets: the views of the extension and the details of the host from the page and from the panel, nodes of the tree from the tree", async () => {
    const view = viewOf("rolling-out");
    const cluster = `cluster:${ROLLING}/${ROLLING}`;
    const viewHost = viewHostOfMocks();

    published(sourceOf(view));

    const panel = panelOf(view, viewHost);

    await settle();
    expect(targetsBySection(panel.container)).toEqual({
      place: [cluster],
      replicas: [cluster],
      rollout: [
        `machine-set:${ROLLING}/${CURRENT_SET}`,
        ownedBySet(CURRENT_SET),
        `machine-set:${ROLLING}/${OLD_SET}`,
        ownedBySet(OLD_SET),
      ],
      machines: [OWNED],
      template: [`node:${BOOTSTRAP_NODE}`, hostAddress("DevMachineTemplate", ROLLING, INFRASTRUCTURE)],
    });
    // The panel opens them with the ways that the registration gives it.
    fireEvent.click(within(screen.getByTestId(SECTIONS.rollout)).getByRole("button", { name: CURRENT_SET }));
    fireEvent.click(within(screen.getByTestId(SECTIONS.place)).getByRole("button"));
    fireEvent.click(within(screen.getByTestId("capi-machine-deployment-bootstrap-reference")).getByRole("button"));
    fireEvent.click(within(screen.getByTestId(SECTIONS.machines)).getByRole("button"));
    expect(viewHost.openMachineSet.mock.calls).toEqual([[ROLLING, CURRENT_SET]]);
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([
      [{ group: CORE, kind: "MachineDeployment", namespace: ROLLING, name: ROLLING_DEPLOYMENT }],
    ]);
    expect(viewHost.openCluster.mock.calls).toEqual([[ROLLING, ROLLING]]);
    expect(viewHost.openTree.mock.calls).toEqual([[ROLLING, ROLLING, BOOTSTRAP_NODE]]);
    panel.unmount();

    const openNode = vi.fn<(node: string) => void>();
    const tree = inTree(view, openNode);
    const sets = [CURRENT_SET, OLD_SET].map((name) => `${CORE}/MachineSet/${name}`);

    expect(targetsBySection(tree.container)).toEqual({
      replicas: [`node:${CORE}/Cluster/${ROLLING}`],
      rollout: sets.map((node) => `node:${node}`),
      template: [`node:${BOOTSTRAP_NODE}`, `node:infrastructure.cluster.x-k8s.io/DevMachineTemplate/${INFRASTRUCTURE}`],
    });
    expect(tree.container.querySelector("a")).toBeNull();
    // The counts are words there, of the object and of each MachineSet (P7).
    expect(within(screen.getByTestId(SECTIONS.machines)).queryByRole("button")).toBeNull();
    expect(screen.queryAllByTestId("capi-machine-deployment-set-open-machines")).toEqual([]);
    expect(tableRows().map((cells) => cells.at(-1))).toEqual([
      "Machines",
      "1 Machine: 1 Unhealthy",
      "2 Machines: 2 Healthy",
    ]);
    for (const button of within(screen.getByTestId(SECTIONS.rollout)).getAllByRole("button")) fireEvent.click(button);
    expect(openNode.mock.calls).toEqual(sets.map((node) => [node]));
  });

  it("show in the tree the name of a MachineSet that the tree does not hold as text", () => {
    const view = viewOf("rolling-out");
    const held = [...view.statuses].filter(([node]) => node !== `${CORE}/MachineSet/${OLD_SET}`);

    inTree({ ...view, statuses: new Map(held) });
    expect(targetsIn("rollout")).toEqual([`node:${CORE}/MachineSet/${CURRENT_SET}`]);
    expect(tableRows()[2][1]).toBe(OLD_SET);
  });

  it("read no KubeadmConfigTemplate and no MachinePool in a view with stores of its own, which opens the template in the tree all the same (P12, P13)", async () => {
    const view = viewOf("rolling-out");
    const built = host.builtStores.length;

    serveObjects(view);
    panelOf(view, viewHostOfMocks());
    await settle();

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map((store) => store.api.kind);

    expect(kinds).toContain("MachineDeployment");
    expect(kinds).toContain("DevMachineTemplate");
    expect(kinds).not.toContain("KubeadmConfigTemplate");
    expect(kinds).not.toContain("MachinePool");
    expect(targetsIn("template")[0]).toBe(`node:${BOOTSTRAP_NODE}`);
  });
});

// The button Scale of the view, "on", or why it is off, which is its description; undefined where there is none.
function scaleSays(): string | undefined {
  const button = screen.queryByTestId("capi-scale");

  if (button === null) return undefined;
  if (button.getAttribute("aria-disabled") !== "true") return "on";
  return document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent ?? "";
}

// What the confirmation that the button opens says that happens then, for a number typed.
function thenOf(typed: string): readonly string[] | undefined {
  fireEvent.click(screen.getByTestId("capi-scale"));
  onTestFinished(() => act(() => closeAction()));
  return openedAction()?.action.plan(typed).then;
}

describe("the button Scale (SPEC-0018, P1, P2, P4)", () => {
  const FREE = "freelens-capi-without-topology-md-0";
  const free = (change?: Change) => viewOf("without-topology", change);

  it("ends the row Desired of the page, of the panel and of the tree, on for a MachineDeployment that no topology sizes", async () => {
    const view = free();

    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(view, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();

      const button = screen.getByRole("button", { name: `Scale MachineDeployment ${FREE}` });

      expect(scaleSays()).toBe("on");
      expect(button.closest('[data-testid="capi-machine-deployment-counter-desired"] .value')?.lastElementChild).toBe(
        button,
      );
      unmount();
    }
  });

  it("is on in the three where the topology of its Cluster sets the number, and writes the entry of the Cluster", async () => {
    const view = viewOf("rolling-out");

    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(view, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();
      expect(rows("replicas")[0]).toBe("Desired: 2 Machines, set by the topology of its Cluster Scale");
      expect(scaleSays()).toBe("on");
      thenOf("9");
      expect(openedAction()?.action.plan("9").writes).toEqual([
        expect.objectContaining({
          target: expect.objectContaining({ kind: "Cluster", name: ROLLING }),
          label: "spec.topology.workers.machineDeployments[md-0].replicas",
        }),
      ]);
      act(() => closeAction());
      unmount();
    }
  });

  it("is on in the three for one whose topology leaves the number unset, and says so in the confirmation", async () => {
    const view = viewOf("scaling-up-held");

    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(view, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();
      expect(scaleSays()).toBe("on");
      unmount();
    }
    page(view);
    thenOf("9");
    expect(openedAction()?.action.plan("9").others).toContain(
      "The topology of the Cluster leaves this number unset, and does not put it back.",
    );
  });

  it("is off while the MachineDeployment is being deleted, and while the Cluster that may size it was not read", () => {
    const deleting = page(
      free((_objects, deployment) => {
        deployment.metadata.deletionTimestamp = at(-60);
      }),
    );

    expect(scaleSays()).toBe("The MachineDeployment is being deleted.");
    deleting.unmount();
    page(viewOf("rolling-out", undefined, { failures: { [`${CORE}/Cluster`]: [FORBIDDEN] } }));
    expect(scaleSays()).toBe("Its Cluster was not read, so who sets this number is not known.");
  });

  it("goes off once the MachineDeployment is not there any more", () => {
    const view = free();
    const source = sourceOf(view);
    const of = (reads: MachineDeploymentSource) => (
      <MachineDeploymentView
        source={reads}
        namespace={view.namespace}
        name={view.name}
        host={viewHostOfMocks()}
        metadata={true}
      />
    );
    const { rerender } = render(of(source));

    expect(scaleSays()).toBe("on");
    rerender(of({ ...source, machineDeployments: () => ({ ...source.machineDeployments(), items: [] }) }));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(scaleSays()).toBe("The MachineDeployment is not there any more.");
  });

  it("follows in the row Desired a number that the topology asks for and that the MachineDeployment does not have yet (P9)", () => {
    const view = viewOf("rolling-out", (objects) => {
      named(objects, "Cluster").spec.topology.workers.machineDeployments[0].replicas = 5;
    });

    for (const show of [page, inTree] as const) {
      const { unmount } = show(view);

      expect(rows("replicas")[0]).toBe(
        "Desired: 2 Machines, set by the topology of its Cluster, which asks for 5 Scale",
      );
      // The confirmation starts from the number of the entry.
      expect(thenOf("6")).toContain("1 more Machine is created.");
      act(() => closeAction());
      unmount();
    }
  });

  it("says on the page, in the panel and in the tree that the topology of a paused Cluster holds the number", async () => {
    const view = viewOf("rolling-out", (objects) => {
      Object.assign(named(objects, "Cluster").metadata, { annotations: { "cluster.x-k8s.io/paused": "" } });
    });
    const held = "The topology of the Cluster is paused: the MachineDeployment gets the number when the pause ends.";

    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(view, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();
      expect(thenOf("9")).toContain(held);
      act(() => closeAction());
      unmount();
    }
    page(viewOf("rolling-out"));
    expect(thenOf("9")).not.toContain(held);
  });

  it("says in the three, while its rollouts are paused halfway, which MachineSet grows and what is over its number", async () => {
    const paused = viewOf("rolling-out", (_objects, deployment) => {
      deployment.spec.paused = true;
    });
    const GROWS = "Its rollouts are paused: the new Machines are of an older MachineSet, and the resume replaces them.";
    const OVER = "With its rollout paused it has 1 Machine over its number, which can go too.";

    published(sourceOf(paused));
    for (const show of [() => page(paused), () => panelOf(paused, viewHostOfMocks()), () => inTree(paused)]) {
      const { unmount } = show();

      await settle();
      expect(thenOf("9")).toContain(GROWS);
      expect(openedAction()?.action.plan("1").then).toContain(OVER);
      act(() => closeAction());
      unmount();
    }
    page(viewOf("rolling-out"));
    expect(thenOf("9")).not.toContain(GROWS);
    expect(openedAction()?.action.plan("1").then).not.toContain(OVER);
  });

  it("says nothing of its MachineSets while they were not read, with its rollouts paused, and tells that it has none", () => {
    const WAITS =
      "Its rollouts are paused, with Machines of an older template: it may scale only once they are resumed.";
    const unread = { failures: { [`${CORE}/MachineSet`]: [FORBIDDEN] } };
    const paused: Change = (_objects, deployment) => {
      deployment.spec.paused = true;
    };
    // All its Machines are up to date by its counters, so that nothing waits for the resume unless its MachineSets say so.
    const onDelete: Change = (_objects, deployment) => {
      Object.assign(deployment.spec, { paused: true, rollout: { strategy: { type: "OnDelete" } } });
    };
    const withNone: Change = (objects, deployment) => {
      onDelete(objects, deployment);
      for (const set of objects.filter(({ kind }) => kind === "MachineSet")) objects.splice(objects.indexOf(set), 1);
    };
    const cases: readonly (readonly [View, readonly string[]])[] = [
      [
        viewOf("rolling-out", paused, unread),
        ["7 more Machines are created, all together.", "Its rollout is paused. Its scaling is not."],
      ],
      [viewOf("rollout-states", onDelete, unread, "-percentages"), ["7 more Machines are created, all together."]],
      [viewOf("rollout-states", withNone, {}, "-percentages"), [WAITS, "7 more Machines are created, all together."]],
    ];

    for (const [view, lines] of cases) {
      const { unmount } = page(view);

      expect(thenOf("9")).toEqual(lines);
      act(() => closeAction());
      unmount();
    }
  });

  it.each<[state: string, change: Change | undefined, waits: string]>([
    [
      "without-topology",
      (objects) => {
        named(objects, "KubeadmControlPlane").status.versions = [{ version: "v1.36.4", replicas: 1 }];
      },
      "The control plane is upgrading: new Machines can wait until it is done.",
    ],
    [
      "topology-hook-blocked",
      undefined,
      "The control plane waits for its upgrade to v1.37.0: new Machines can wait until it is done.",
    ],
  ])(
    "says in the tree alone, which reads the control plane, that new Machines can wait for it, in %s",
    (state, change, waits) => {
      const view = viewOf(state, change);
      const { unmount } = inTree(view);

      expect(thenOf("9")).toContain(waits);
      unmount();
      page(view);
      expect(thenOf("9")).not.toContain(waits);
      expect(thenOf("9")).not.toEqual([]);
    },
  );
});

describe("whose reads a view of one MachineDeployment takes (SPEC-0009, P13)", () => {
  // Whether the view shows the object at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = published(source);
    const { unmount } = render(
      <SourcedMachineDeploymentView
        namespace={ROLLING}
        name={ROLLING_DEPLOYMENT}
        host={viewHostOfMocks()}
        metadata={false}
      />,
    );

    await settle();

    const taken = screen.queryByTestId("capi-machine-deployment-details-view") !== null;

    expect(screen.queryByTestId("capi-details-loading") === null).toBe(taken);
    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the MachineDeployments that reads its namespace, never those of another page or of another namespace", async () => {
    const view = viewOf("rolling-out");
    const source = sourceOf(view);
    const { machineDeployments, providerObjects, ...ofClusters } = source;
    const filter = { namespaces: ["default"], selectedAll: false };

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(takesReadsOf(sourceOf(view, { ...source.reads, filter }))).resolves.toBe(false);
    // Nor those of a page that has not read its filter yet.
    await expect(takesReadsOf(sourceOf(view, { ...source.reads, filter: undefined }))).resolves.toBe(false);
    // The page of the Clusters publishes neither member, and that of the MachinePools its MachinePools.
    await expect(takesReadsOf(ofClusters)).resolves.toBe(false);
    await expect(
      takesReadsOf({ ...ofClusters, machinePools: () => view.objects.machinePools, providerObjects } as never),
    ).resolves.toBe(false);
    expect(machineDeployments().items).toHaveLength(1);
  });

  it("are those that the page hands to the details over its list, also when no page has published its own", async () => {
    expect(mountedPageSource()).toBeUndefined();
    render(
      <MachineDeploymentDetailsDrawer
        address={{ state: "cluster", namespace: ROLLING, name: ROLLING_DEPLOYMENT }}
        page={sourceOf(viewOf("rolling-out"))}
        host={viewHostOfMocks()}
        close={vi.fn()}
        focusName={vi.fn()}
      />,
    );
    await settle();

    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-machine-deployment-details-view")).toBeDefined();
  });

  // The two ways in which a page reads a kind once and does not follow it: the host, after a list over the whole cluster
  // with no global watch (SPEC-0004, P34), and the page itself, past the budget of its watches (SPEC-0004, P19).
  const OVER_THE_WHOLE_CLUSTER = { overWholeCluster: true, followed: false };
  const PAST_THE_BUDGET = { overWholeCluster: false, followed: false, pastBudget: true };

  it.each([
    ["machineDeployments", "over the whole cluster, not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["machineSets", "over the whole cluster, not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["machines", "once past the budget of the watches of the page", PAST_THE_BUDGET],
    ["clusters", "over the whole cluster, not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["healthChecks", "once past the budget of the watches of the page", PAST_THE_BUDGET],
  ] as const)("are never those of a page whose %s are read %s (SPEC-0004, P19, P34)", async (kind, _words, last) => {
    const view = viewOf("rolling-out");
    const { reads } = view.objects;
    const { key } = kind === "clusters" ? view.clusters : view.objects[kind];

    if (key === undefined) throw new Error(`No store of the ${kind}`);

    const of = reads.kinds[key];
    const notFollowed = {
      ...reads,
      kinds: { ...reads.kinds, [key]: { ...of, last: { ...of?.last, ...last } } },
    } as ReadsState;

    await expect(takesReadsOf(sourceOf(view, notFollowed))).resolves.toBe(false);
  });
});

describe("the states of a view of one MachineDeployment (SPEC-0009, The states that are not the happy one)", () => {
  const of = (source: MachineDeploymentSource, name = ROLLING_DEPLOYMENT) => (
    <MachineDeploymentView source={source} namespace={ROLLING} name={name} host={viewHostOfMocks()} metadata={true} />
  );
  // The same reads with no MachineDeployment left in the namespace, and nothing of what it named.
  const withoutIt = (source: MachineDeploymentSource): MachineDeploymentSource => ({
    ...source,
    machineDeployments: () => ({ ...source.machineDeployments(), items: [] }),
    providerObjects: () => new Map(),
  });

  it("keeps what it showed of a MachineDeployment that is not there any more, with a line that says so, and nothing of it for another address, which its namespace, which was read, does not hold", () => {
    const source = sourceOf(viewOf("rolling-out"));
    const { rerender, container } = render(of(source));
    const shown = sharedWords(container);
    const targets = targetsBySection(container);

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(of(withoutIt(source)));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineDeployment is not there any more: what it showed is kept until the details close.",
    );
    // Nothing can be asked of it any more: its three buttons are off, and say why (SPEC-0018, SPEC-0020, P4; SPEC-0019,
    // "Where the actions are").
    expect(sharedWords(container)).toEqual({
      ...shown,
      [SECTIONS.replicas]: shown[SECTIONS.replicas].replace(
        " Scale",
        " ScaleThe MachineDeployment is not there any more.",
      ),
      [SECTIONS.rollout]: shown[SECTIONS.rollout]
        .replace("Restart rollout", "Restart rolloutThe MachineDeployment is not there any more.")
        .replace("Pause rollouts", "Pause rolloutsThe MachineDeployment is not there any more."),
    });
    expect(targetsBySection(container)).toEqual(targets);

    rerender(of(withoutIt(source), "no-such"));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineDeployment ${ROLLING}/no-such is in the namespace ${ROLLING}, which was read.`,
    );
    expect(screen.queryByTestId("capi-machine-deployment-details-view")).toBeNull();
  });

  it("says that the MachineDeployments could not be read of one that it showed before, never that it is not there any more (SPEC-0004, P25)", () => {
    const refused = sourceOf(
      viewOf("rolling-out", undefined, { failures: { [`${CORE}/MachineDeployment`]: [FORBIDDEN] } }),
    );
    const { rerender } = render(of(sourceOf(viewOf("rolling-out"))));

    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
    rerender(of(withoutIt(refused)));
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toContain(FORBIDDEN.message);
  });

  it("shows the spinner of the host while the MachineDeployments load, and says a namespace that the user may not read, with the answer of the cluster and the permission", () => {
    const source = sourceOf(viewOf("rolling-out"));
    const refused = sourceOf(
      viewOf("rolling-out", undefined, { failures: { [`${CORE}/MachineDeployment`]: [FORBIDDEN] } }),
    );
    const { rerender } = render(of({ ...source, machineDeployments: () => ({ key: undefined, items: [] }) }));

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    rerender(of(withoutIt(refused)));

    const said = screen.getByTestId("capi-details-not-read");

    expect(said.textContent).toBe(
      `The namespace ${ROLLING} cannot be read: you may not list its MachineDeployments.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on machinedeployments of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(said.getAttribute("role")).toBe("status");
  });

  it("shows a MachineDeployment that its store holds after a refresh failed, as it was last read, and says when and why in the row Freshness; not a refresh of another namespace or of a kind of its context", () => {
    const source = sourceOf(viewOf("rolling-out"));
    const key = source.machineDeployments().key ?? "";
    const machines = source.objects().machines.key ?? "";
    const kinds = () =>
      [
        {
          key,
          kind: "MachineDeployment",
          noun: "MachineDeployments",
          feeds: "rows",
          group: CORE,
          resource: "machinedeployments",
        },
        { key: machines, kind: "Machine", noun: "Machines", feeds: "machines", group: CORE, resource: "machines" },
      ] satisfies ReturnType<MachineDeploymentSource["kinds"]>;
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const instant = CAPTURE + 60_000;
    const holding = (namespace: string, held = key): MachineDeploymentSource => ({
      ...source,
      kinds,
      reads: {
        ...source.reads,
        kinds: {
          ...source.reads.kinds,
          [held]: {
            ...source.reads.kinds[held],
            refreshHold: { namespaces: [namespace], failures: [failure], at: instant },
          },
        } as ReadsState["kinds"],
      },
    });
    const { rerender } = render(of(holding(ROLLING)));

    expect(rows("status").find((row) => row.startsWith("Freshness"))).toBe(
      `Freshness: The MachineDeployments could not be read again, at ${new Date(instant).toISOString()}${failure.message}`,
    );
    expect(tableRows()).toHaveLength(3);

    rerender(of(holding("another")));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
    rerender(of(holding(ROLLING, machines)));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
  });

  // The renders of a view, by the reads of its index, as the clock of the case goes on.
  function clockOf(view: View) {
    const source = sourceOf(view);
    const index = vi.fn(source.index);
    const { rerender } = render(of({ ...source, index }));

    return {
      // Whether the view renders again by itself at an instant, and not a millisecond before.
      rendersAt: (instant: number) => {
        // The tick of the view renders it too, every half minute: the instant of the case is on none.
        expect((instant - CAPTURE) % 30_000).not.toBe(0);
        act(() => vi.advanceTimersByTime(instant - Date.now() - 1));
        index.mockClear();
        act(() => vi.advanceTimersByTime(1));
        return index.mock.calls.length > 0;
      },
      gone: () => rerender(of(withoutIt({ ...source, index }))),
    };
  }

  it("renders again by itself at the instant of spec.rollout.after, whose row then says passed, and runs no clock for a MachineDeployment that is gone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    const after = CAPTURE + 7_000;
    const view = viewOf("rolling-out", (_objects, deployment) => {
      deployment.spec.rollout.after = new Date(after).toISOString().replace(".000", "");
    });
    const clock = clockOf(view);
    const row = () => rows("rollout").find((each) => each.startsWith("Rollout after"));

    expect(row()).toBe("Rollout after: 2026-01-01T00:00:07Z Restart rollout");
    expect(clock.rendersAt(after)).toBe(true);
    expect(row()).toBe("Rollout after: 2026-01-01T00:00:07Z, passed: 0 of 2 Machines created since Restart rollout");

    clock.gone();
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("renders again by itself at the time at which the result of the model for a Machine of an old MachineSet changes, before that of the MachineDeployment", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    // Its deletion passes the threshold of the model before anything of the MachineDeployment or of a MachineSet does.
    const view = viewOf("rolling-out", (objects) => {
      const machine = objects.find(
        (object) => object.kind === "Machine" && object.metadata.ownerReferences?.[0]?.name === OLD_SET,
      );

      Object.assign(machine?.metadata ?? {}, { deletionTimestamp: at(-893) });
    });
    const results = [...view.statuses].filter(([, { status }]) => status.changesAt !== undefined);
    const earliest = results.reduce((one, other) =>
      (one[1].status.changesAt ?? 0) <= (other[1].status.changesAt ?? 0) ? one : other,
    );

    expect(earliest[0]).toMatch(new RegExp(`^${CORE}/Machine/${OLD_SET}`));
    expect(clockOf(view).rendersAt(earliest[1].status.changesAt ?? 0)).toBe(true);
  });

  it("renders its node of the tree again at the instant of spec.rollout.after too", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);
    inTree(
      viewOf("rolling-out", (_objects, deployment) => {
        deployment.spec.rollout.after = "2026-01-01T00:00:07Z";
      }),
    );

    const row = () => screen.getByTestId("capi-machine-deployment-rollout-after-value").textContent;

    expect(row()).not.toContain("passed");
    act(() => vi.advanceTimersByTime(7_000));
    expect(row()).toContain("passed");
  });
});

describe("the restart of its rollout (SPEC-0020, P1, P3, P4, P7)", () => {
  const button = () => screen.queryByTestId("capi-restart-rollout");
  const words = () => wordsOf(screen.getByTestId("capi-machine-deployment-rollout-after"));
  const why = () => document.getElementById(button()?.getAttribute("aria-describedby") ?? "")?.textContent;
  const PLACES = [
    ["the page", (view: View) => page(view)],
    ["the tree", (view: View) => inTree(view)],
  ] as const;

  // What the API server said of its clock is kept for as long as the frame is.
  afterEach(() => {
    vi.useRealTimers();
    hearServerDate({ status: 201, headers: new Headers({ date: new Date().toUTCString() }) });
  });

  it.each(PLACES)("is on in %s, and off with why for one that is being deleted", (_name, open) => {
    open(viewOf("healthy"));
    expect(button()?.getAttribute("aria-disabled")).toBeNull();
    cleanup();
    open(viewOf("deleting"));
    expect(button()?.getAttribute("aria-disabled")).toBe("true");
    expect(why()).toBe("It is being deleted.");
  });

  it.each(PLACES)(
    "is on in %s where the topology sets the date, beside the one that it asks, and off while that is paused",
    (_name, open) => {
      const dated = (annotations?: Record<string, string>) =>
        viewOf("rolling-out", (objects) => {
          const cluster = named(objects, "Cluster");

          if (annotations !== undefined) cluster.metadata.annotations = annotations;
          for (const entry of cluster.spec.topology.workers.machineDeployments) {
            entry.rollout = { after: "2025-12-31T23:00:00Z" };
          }
        });

      open(dated());
      expect(button()?.getAttribute("aria-disabled")).toBeNull();
      expect(words()).toContain(
        "The topology of its Cluster asks for 2025-12-31T23:00:00Z, which this MachineDeployment does not have yet. Restart rollout",
      );
      cleanup();
      open(dated({ "cluster.x-k8s.io/paused": "" }));
      expect(why()).toBe(
        "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then.",
      );
    },
  );

  it.each(PLACES)(
    "counts in %s the Machines since a date just written, with the button on, when the computer is 10 minutes behind",
    (_name, open) => {
      vi.useFakeTimers();
      vi.setSystemTime(CAPTURE);

      const written = viewOf("healthy", (_objects, deployment) => {
        deployment.spec.rollout.after = "2026-01-01T00:10:00Z";
      });

      open(written);
      expect(words()).toBe("Rollout after2026-01-01T00:10:00Z Restart rollout");
      expect(why()).toBe("A rollout is already set to start at 2026-01-01T00:10:00Z.");
      act(() => hearServerDate({ status: 201, headers: new Headers({ date: "Thu, 01 Jan 2026 00:10:00 GMT" }) }));
      expect(words()).toBe("Rollout after2026-01-01T00:10:00Z, passed: 0 of 2 Machines created since Restart rollout");
      expect(button()?.getAttribute("aria-disabled")).toBeNull();
    },
  );
});

describe("the row Rollouts (SPEC-0019, P7)", () => {
  const PAUSED = "freelens-capi-rollout-states-paused";
  const row = () => screen.getByTestId("capi-machine-deployment-rollouts");
  const says = () => {
    const button = within(row()).getByRole("button");

    return [
      button.getAttribute("aria-label"),
      button.getAttribute("aria-disabled") === "true"
        ? document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent
        : "on",
    ];
  };

  // In the page, in the panel and in the tree.
  async function inEach(view: View, check: () => void) {
    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(view, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();
      check();
      unmount();
    }
  }

  it("offers a Pause in the three places, under a topology too, which does not set the field", () =>
    inEach(viewOf("rolling-out"), () => {
      expect(wordsOf(row())).toBe("Rolloutsnot paused Pause rollouts");
      expect(says()).toEqual([`Pause rollouts of MachineDeployment ${ROLLING_DEPLOYMENT}`, "on"]);
    }));

  it("offers a Resume in the three places, and says there that nothing repairs", () =>
    inEach(viewOf("rollout-states", undefined, {}, "-paused"), () => {
      expect(says()).toEqual([`Resume rollouts of MachineDeployment ${PAUSED}`, "on"]);
      expect(screen.getByTestId("capi-machine-deployment-rollouts-remarks").textContent).toBe(
        "The rollouts stop, and the object still scales.No unhealthy Machine is replaced until the resume.",
      );
    }));

  it.each<[string, View]>([
    ["with its Cluster", viewOf("deleting")],
    [
      "alone",
      viewOf("healthy", (_objects, deployment) => {
        deployment.metadata.deletionTimestamp = "2025-12-31T23:59:50Z";
      }),
    ],
    [
      "by its Cluster alone",
      viewOf("healthy", (objects) => {
        named(objects, "Cluster").metadata.deletionTimestamp = "2025-12-31T23:59:50Z";
      }),
    ],
  ])("has its button off in the three places while it is being deleted %s", (_what, view) =>
    inEach(view, () => {
      expect(says()).toEqual([`Pause rollouts of MachineDeployment ${view.name}`, "It is being deleted."]);
    }),
  );

  it("follows the MachineDeployment, with the same button", () => {
    const at = (paused?: boolean) => {
      const view = viewOf("healthy", (objects, deployment) => {
        atVersion(String(paused))(objects, deployment);
        if (paused !== undefined) deployment.spec.paused = paused;
      });

      return (
        <MachineDeploymentView
          source={sourceOf(view)}
          namespace={view.namespace}
          name={view.name}
          host={viewHostOfMocks()}
          metadata={true}
        />
      );
    };
    const { rerender } = render(at());
    const button = within(row()).getByRole("button");

    expect(wordsOf(row())).toBe("Rolloutsnot paused Pause rollouts");
    rerender(at(true));
    // Its MachineSet is the current one still, so its Machines are repaired.
    expect(wordsOf(row())).toBe(
      "Rolloutspaused by spec.paused Resume rolloutsThe rollouts stop, and the object still scales.",
    );
    expect(within(row()).getByRole("button")).toBe(button);
    rerender(at(false));
    expect(wordsOf(row())).toBe("Rolloutsnot paused Pause rollouts");
  });
});

describe("the events of a MachineDeployment (SPEC-0017, P1, P4, P7)", () => {
  // An event about the MachineDeployment of `rolling-out`, in its namespace.
  const refused = (view: View) => ({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name: "refused", namespace: ROLLING, uid: "uid-of-refused" },
    involvedObject: {
      kind: "MachineDeployment",
      name: ROLLING_DEPLOYMENT,
      uid: view.held.find((object) => object.kind === "MachineDeployment")?.metadata.uid,
    },
    type: "Warning",
    reason: "Refused",
    message: "refused",
  });

  it.each([
    ["of the extension", page],
    ["of its node in the tree", (view: View) => inTree(view)],
  ])(
    "are the last section of the details %s, after the conditions, whose first line is that of the newest Warning",
    async (_where, rendered) => {
      const view = viewOf("rolling-out");

      host.cluster.set("/api/v1/events", { items: [refused(view)], failures: [] });

      const { container } = rendered(view);

      await settle();

      const root = container.firstElementChild;

      expect(sectionIds(container).slice(-2)).toEqual([SECTIONS.conditions, SECTIONS.events]);
      expect(root?.lastElementChild).toBe(screen.getByTestId(SECTIONS.events));
      expect(root?.firstElementChild?.textContent).toBe("Newest warning: Refused");
      expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual(["refused"]);
    },
  );

  it("are not in the panel in the details of the host, neither the section nor the line, and it reads none", async () => {
    const view = viewOf("rolling-out");

    published(sourceOf(view));

    const built = host.builtStores.length;

    host.cluster.set("/api/v1/events", { items: [refused(view)], failures: [] });
    panelOf(view, viewHostOfMocks());
    await settle();

    expect(sectionIds()).toContain(SECTIONS.conditions);
    expect(screen.queryByTestId(SECTIONS.events)).toBeNull();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });
});
