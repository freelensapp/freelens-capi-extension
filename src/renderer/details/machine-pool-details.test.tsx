// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  EXPECTED_MACHINE_POOLS,
  EXPECTED_POOL_DETAILS,
  MACHINE_POOL_STATES,
} from "../../../integration/__tests__/machine-pool-expectations";
import { poolDetailsProblems, poolStatusProblems } from "../../../integration/__tests__/machine-pools-checks";
import {
  BOOTSTRAP_HEALTH,
  drawnNames,
  MACHINE_POOL_SECTIONS,
  poolSectionTestId,
  readPoolDetails,
  readPoolSections,
  readPoolStatus,
} from "../../../integration/__tests__/machine-pools-page";
import { locatorOf } from "../../../test/dom-locator";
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
import { indexContext, machinePoolRowOf, StatusMemo } from "../../common/views/context";
import { infrastructurePoolReads } from "../../common/views/machine-pool-cells";
import { machinePoolDetailsOf } from "../../common/views/machine-pool-details";
import { nodeDetailsOf } from "../../common/views/node-details";
import { publishPageSource } from "../reads/cluster-source";
import { clustersKind, machinePoolsKind, machinesKind } from "../reads/page-stores";
import { closeAction, openedAction } from "../writes/action-state";
import { MachinePoolPanel, MachinePoolSections, MachinePoolView, SourcedMachinePoolView } from "./machine-pool-details";
import { NODE_DOOR } from "./node-door";
import { ObjectDetails } from "./object-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { ClusterObject, KubeObjectData, MachinePoolObject } from "../../common/status/index";
import type { ClusterTree, NodeStatus } from "../../common/views/cluster-tree";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { MachinePoolDetails } from "../../common/views/machine-pool-details";
import type { ReadsState } from "../../common/views/read-state";
import type { MachinePool } from "../api/machine-pool/machine-pool-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachinePoolLinks, MachinePoolSource } from "./machine-pool-details";

// The cases of SPEC-0010, "Tests", "Unit", `machine-pool-details.test.tsx`: the sections of the details of a
// MachinePool from the pools of the fixtures, `machine-pools`, whose provider keeps Machines,
// `machine-pool-without-machines`, whose provider keeps none, `no-status` and `machine-pool-states`, and from copies of
// them for the states that no fixture holds, each left out when it has nothing to show and inside its error boundary;
// the lists of names with the button that adds more, the disclosure and the copy controls; the link of the
// infrastructure pool to the details of the host and that of a KubeadmConfig to its node in the tree, never to the
// host, with no read and no mark of it on the page and in the panel (P11); the count of the Machines, a button that
// opens the page of the Machines with `owner` on the page and in the panel, text in the tree (P9); the shared sections
// of P1 equal between the page, a view with stores of its own, the panel and the tree for the same pool, the row
// Topology among them, and the targets of their links different; and the states of a view of one MachinePool. What the
// sections hold is the case of `machine-pool-details.test.ts`; these cases render it. And those of SPEC-0017 for these
// details (P1, P4, P7): the section Events last, where the details have it; its cases are in `events-section.test.tsx`.

// The function of the details of a MachinePool, as its view imports it, which a case makes give what throws.
vi.mock("../../common/views/machine-pool-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-pool-details")>();

  return { ...actual, machinePoolDetailsOf: vi.fn(actual.machinePoolDetailsOf) };
});

const CORE = "cluster.x-k8s.io";
const WITH_MACHINES = "machine-pools";
const WITHOUT_MACHINES = "machine-pool-without-machines";
const NO_STATUS = "no-status";
const POOLS = "freelens-capi-machine-pools";
const POOL = `${POOLS}-mp-0-th24z`;
const CONFIG_NODE = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${POOLS}-mp-0-p8zd8`;
const INFRASTRUCTURE = `${POOLS}-mp-0-j85p6`;
const INFRASTRUCTURE_KIND = "infrastructure.cluster.x-k8s.io/DevMachinePool";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };

type Writable = Record<string, any>;

// A pool of the fixtures with what the page read of it: its objects, their reads, and the tree of its Cluster.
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
  // The kinds of a provider that the page reads, those that its pools name whatever the read of the Clusters answers,
  // where the reads of a tree follow its Cluster.
  readonly kinds: ReadonlyMap<string, ProviderKindObjects>;
  readonly reads: ReadsState;
}

type Change = (objects: Writable[], pool: Writable) => void;

function named(objects: readonly Writable[], kind: string): Writable {
  const found = objects.find((object) => object.kind === kind);

  if (found === undefined) throw new Error(`No ${kind} in the set`);
  return found;
}

// The Machines that the pool of a set controls.
function machinesOf(objects: readonly Writable[]): Writable[] {
  return objects.filter(
    (object) =>
      object.kind === "Machine" &&
      (object.metadata.ownerReferences ?? []).some((owner: Writable) => owner.kind === "MachinePool"),
  );
}

// The pool of a state with the change of the case, over the reads that the case gives: the one of the set, or the one of
// the name where a set holds more.
function viewOf(
  state: string,
  change: Change = () => undefined,
  options: TreeSourceOptions = {},
  poolName?: string,
): View {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const pool = named(
    objects.filter((object) => poolName === undefined || object.metadata.name === poolName),
    "MachinePool",
  );
  const { name: cluster, namespace } = named(objects, "Cluster").metadata;

  change(objects, pool);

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
    name: pool.metadata.name,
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

// The descriptors of the kinds of a page, which a view of one object takes without their stores.
const NO_STORE = undefined as never;

// One of the eight pools of the set of SPEC-0010, P12, by what it is.
function stateView(pool: keyof typeof MACHINE_POOL_STATES.pools): View {
  return viewOf(MACHINE_POOL_STATES.state, undefined, {}, MACHINE_POOL_STATES.pools[pool]);
}

// The reads of the page of the MachinePools over the objects of a view, whose kinds of a provider hold no KubeadmConfig,
// which the page does not read (P11).
function sourceOf(view: View, reads: ReadsState = view.reads): MachinePoolSource {
  const objects: ContextObjects = { ...view.objects, reads, clusters: view.clusters };
  const index = indexContext(objects);

  return {
    reads,
    definitions: undefined as unknown as MachinePoolSource["definitions"],
    clusters: () => view.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      { ...machinePoolsKind(NO_STORE), key: objects.machinePools.key ?? "" },
      { ...clustersKind(NO_STORE, "pool-clusters"), key: view.clusters.key ?? "" },
      { ...machinesKind(NO_STORE), feeds: "pool-machines", key: objects.machines.key ?? "" },
      {
        kind: "MachineHealthCheck",
        noun: "MachineHealthChecks",
        feeds: "health-checks",
        group: CORE,
        resource: "machinehealthchecks",
        key: objects.healthChecks.key ?? "",
      },
    ],
    machinePools: () => objects.machinePools as KindObjects<MachinePoolObject>,
    providerObjects: () => view.kinds,
  };
}

// The details of the extension over the list of the page, with the metadata, from the reads of the page.
function page(view: View, viewHost: ViewHost = viewHostOfMocks()) {
  return render(
    <MachinePoolView
      source={sourceOf(view)}
      namespace={view.namespace}
      name={view.name}
      host={viewHost}
      metadata={true}
    />,
  );
}

// The pool at a version, with the `uid` that it keeps from one version to the next.
function atVersion(resourceVersion: string): Change {
  return (_objects, pool) => Object.assign(pool.metadata, { uid: "the-pool", resourceVersion });
}

// The details of the extension over the pool of `machine-pools` at a version, in new objects each time, as the store of
// the host replaces them, with what stands around the details.
function pageAt(resourceVersion: string) {
  const view = viewOf(WITH_MACHINES, atVersion(resourceVersion));

  return (
    <>
      <MachinePoolView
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

// The details of the node of the pool in the tree of its Cluster.
function nodeOf(view: View, openNode: (node: string) => void = () => undefined) {
  const id = `${CORE}/MachinePool/${view.name}`;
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
      machinePool={{ index: view.context, objects: view.objects.tree?.providers }}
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
  place: "capi-machine-pool-section-place",
  replicas: "capi-machine-pool-section-replicas",
  nodes: "capi-machine-pool-section-nodes",
  machines: "capi-machine-pool-section-machines",
  versions: "capi-machine-pool-section-versions",
  bootstrap: "capi-machine-pool-section-bootstrap",
  infrastructure: "capi-machine-pool-section-infrastructure",
  template: "capi-machine-pool-section-template",
  providerIds: "capi-machine-pool-section-provider-ids",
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
  vi.unstubAllGlobals();
});

describe("the sections of the details of a MachinePool (SPEC-0010, The details)", () => {
  it("show the pool of machine-pools, whose provider keeps Machines, every section in its order with its rows", () => {
    page(viewOf(WITH_MACHINES));

    expect(sectionIds()).toEqual(Object.values(SECTIONS));
    expect(rows("metadata")).toEqual([`Namespace: ${POOLS}`, `Controlled By: Cluster ${POOLS}`]);
    expect(rows("status").slice(0, 2)).toEqual(["Health: Unhealthy", "Rests on: 0 of 1 Machines available"]);
    expect(rows("place")).toEqual([`Cluster: ${POOLS}`, "Topology: mp-0, managed by the topology of its Cluster"]);
    expect(rows("replicas")).toEqual([
      "Desired: 1 Machine, set by the topology of its Cluster Scale",
      "Current: 1 Machine",
      "Ready: 0 Machines",
      "Available: 0 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(tooltip("capi-machine-pool-counter-ready-value")).toBe(
      "The Machines of this MachinePool whose Ready is True.",
    );
    expect(rows("nodes")).toEqual(["Count: 1", `Names: ${POOLS}-worker-bpnyd0copy`]);
    expect(rows("machines")).toEqual(["Count: 1 Machine: 1 Unhealthykept by its provider as DevMachine"]);
    expect(rows("versions")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 1 Machine"]);
    expect(rows("bootstrap")).toEqual([
      `Object: KubeadmConfig ${POOLS}-mp-0-p8zd8`,
      `Data Secret: ${POOLS}-mp-0-p8zd8, not read: this extension never reads the Secret of the bootstrap data`,
      "Data Secret created: Yes",
    ]);
    expect(rows("infrastructure")).toEqual([
      `Object: DevMachinePool ${INFRASTRUCTURE}`,
      "Health: Healthy",
      "Provisioned: Yes",
    ]);
    expect(rows("template")).toEqual([
      "Node deletion: limit 10s",
      `Labels: cluster.x-k8s.io/cluster-name=${POOLS}topology.cluster.x-k8s.io/owned=topology.cluster.x-k8s.io/pool-name=mp-0`,
    ]);
    expect(rows("providerIds")).toEqual(["Count: 1 provider ID, 1 Node referenceShow the provider IDs"]);
    expect(rows("conditions")).toEqual([
      "MachinesUpToDate: OkTrue, UpToDate since 2025-12-31T23:58:03Z",
      "Paused: At restFalse, NotPaused since 2025-12-31T23:57:59Z",
    ]);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("show the pool of machine-pool-without-machines, whose provider keeps none, in replicas, with its ready Nodes labelled deprecated (P16) and why it has no Machines (P9)", () => {
    page(viewOf(WITHOUT_MACHINES));

    expect(sectionIds()).toEqual(Object.values(SECTIONS));
    expect(rows("status")[0]).toBe("Health: Unknown");
    expect(rows("replicas")).toEqual([
      "Desired: 1 replica, set by the topology of its Cluster Scale",
      "Current: 1 replica",
      "Ready: 1 replica",
      "Available: 1 replica",
      "Up to date: 1 replica",
      "Ready Nodes: 0 of 1deprecated",
    ]);
    expect(tooltip("capi-machine-pool-counter-ready-value")).toMatch(
      /^Its provider keeps no Machines .* copies Current/,
    );
    expect(tooltip("capi-machine-pool-ready-nodes-value")).toMatch(/^Available \(deprecated\), the Nodes ready for/);
    expect(rows("machines")).toEqual(["Count: None: its provider keeps no Machines for this pool."]);
    expect(tooltip("capi-machine-pool-no-machines")).toBe(
      "Its ready and available counters copy the count of its provider, whatever the readiness of its Nodes." +
        "While the pool is asked replicas, the status model cannot read its health from Machines, and says Unknown.",
    );
    expect(rows("versions")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 1 replica"]);
  });

  it("show the pool of no-status, with no provider ID and no condition, whose sections are left out, N/A for what is not written and Unknown for its flags", () => {
    page(viewOf(NO_STATUS));

    expect(sectionIds()).toEqual(
      Object.values(SECTIONS).filter((id) => id !== SECTIONS.providerIds && id !== SECTIONS.conditions),
    );
    expect(rows("status").slice(0, 2)).toEqual(["Health: Unknown", "Rests on: N/A"]);
    expect(screen.getByTestId("capi-details-rests-on").querySelector("[hidden]")?.textContent).toBe("not written yet");
    expect(rows("place")).toEqual(["Cluster: freelens-capi-no-status", "Topology: Not managed by a topology"]);
    expect(rows("replicas")).toEqual([
      "Desired: 1 replica Scale",
      "Current: N/A, not written yet",
      "Ready: N/A, not written yet",
      "Available: N/A, not written yet",
      "Up to date: N/A, not written yet",
    ]);
    // Its infrastructure pool has no status either: its provider has not said whether it keeps Machines.
    expect(rows("machines")).toEqual([
      "Count: None found. Whether its provider keeps Machines is not known.The field status.infrastructureMachineKind is not written yet.",
    ]);
    expect(rows("nodes")).toEqual(["Count: No Node references yet. This MachinePool lists no provider ID."]);
    expect(rows("versions")).toEqual(["Wanted: v1.37.0", "Reported: N/A"]);
    expect(rows("bootstrap")).toEqual([
      "Object: KubeadmConfig freelens-capi-no-status-mp-0",
      "Data Secret created: Unknown",
    ]);
    expect(rows("infrastructure")).toEqual([
      "Object: DevMachinePool freelens-capi-no-status-mp-0",
      "Health: Unknown",
      "Provisioned: Unknown",
    ]);
    for (const flag of ["bootstrap", "infrastructure"]) {
      expect(screen.getByTestId(`capi-machine-pool-${flag}-flag`).querySelector("[hidden]")?.textContent, flag).toBe(
        "This MachinePool has no status yet.",
      );
    }
    expect(rows("template")).toEqual(["Node deletion: limit 10s"]);
  });

  it("leave out the Bootstrap and the Infrastructure of a pool that names neither, and the metadata and the Place where the caller shows its own", () => {
    const view = viewOf(NO_STATUS, (_objects, pool) => {
      pool.spec.template.spec.bootstrap = {};
      delete pool.spec.template.spec.infrastructureRef;
    });
    const { unmount } = page(view);

    expect(sectionIds()).not.toContain(SECTIONS.bootstrap);
    expect(sectionIds()).not.toContain(SECTIONS.infrastructure);
    unmount();

    const { row, details } = detailsOf(viewOf(WITH_MACHINES));

    render(
      <MachinePoolSections
        details={details}
        row={row}
        links={linksOf()}
        unit="Machines"
        place={false}
        providers={{ lines: [], readOnce: undefined }}
      />,
    );
    // Nor the events, which the details that hold the sections draw after them (SPEC-0017, P1).
    expect(sectionIds()).toEqual(
      Object.values(SECTIONS).filter(
        (id) => id !== SECTIONS.metadata && id !== SECTIONS.place && id !== SECTIONS.events,
      ),
    );
  });

  // The row of each section that throws as it renders, by its test id or by its name.
  it.each([
    ["metadata", "Namespace"],
    ["status", "Rests on"],
    ["place", "Topology"],
    ["replicas", "Desired"],
    ["nodes", "Names"],
    ["machines", "capi-machine-pool-machine-count"],
    ["versions", "Wanted"],
    ["bootstrap", "Data Secret"],
    ["infrastructure", "Provisioned"],
    ["template", "Node deletion"],
    ["providerIds", "capi-machine-pool-provider-id-count"],
    ["conditions", "capi-details-condition"],
  ] as const)(
    "keep every other section when the section %s throws as it renders, the error view of the host in its place alone, and draw it again once the pool has a new resourceVersion",
    (id, broken) => {
      const restore = breakRow(broken, `the ${id} broke`);
      const failed = () => screen.queryAllByText(`Error: the ${id} broke`);
      const { rerender } = render(pageAt("1"));

      expect(failed().map((view) => view.className)).toEqual(["ErrorBoundary"]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((each) => each !== SECTIONS[id]));

      // What made the section fail is gone: the error stays at the same version of the pool, and not at a new one.
      restore();
      rerender(pageAt("1"));
      expect(failed()).toHaveLength(1);
      rerender(pageAt("2"));
      expect(failed()).toEqual([]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS));
    },
  );
});

describe("the readers of the session of the MachinePools on the details (SPEC-0010, Tests)", () => {
  const OPENED = [WITH_MACHINES, WITHOUT_MACHINES, NO_STATUS, MACHINE_POOL_STATES.state].flatMap((state) =>
    EXPECTED_MACHINE_POOLS[state].map((expected) => ({ state, name: expected.name, expected })),
  );

  it.each(OPENED)(
    "read by the test ids that the view writes the words that the session expects of $name, its Status and its sections",
    async ({ state, name, expected }) => {
      const { container } = page(viewOf(state, undefined, {}, name));
      const view = locatorOf(container);
      const { details, readyNodesLabelled } = await readPoolDetails(view);
      const words = EXPECTED_POOL_DETAILS[name];
      const sections = await readPoolSections(view);

      expect(poolDetailsProblems(name, details, words)).toEqual([]);
      expect(readyNodesLabelled).toBe(words.readyNodes === undefined ? undefined : true);
      expect(poolStatusProblems(await readPoolStatus(view), expected)).toEqual([]);
      // Every section of the view but the first, the metadata, and the last, the events (SPEC-0017, P1), which the
      // session does not read.
      expect(sectionIds(container).slice(1, -1)).toEqual(Object.keys(sections).map(poolSectionTestId));
      expect(Object.keys(sections)).toEqual(MACHINE_POOL_SECTIONS.filter((section) => section in sections));
    },
  );

  it("read the names of the Nodes and the provider IDs of a pool that the view draws, and in the tree alone the mark of its KubeadmConfig", async () => {
    const view = stateView("many");
    const { container, unmount } = page(view);
    const read = locatorOf(container);

    expect(await drawnNames(read, "node-names")).toHaveLength(20);
    fireEvent.click(screen.getByTestId("capi-machine-pool-show-provider-ids"));
    expect(await drawnNames(read, "provider-ids")).toHaveLength(20);
    expect(await read.getByTestId(BOOTSTRAP_HEALTH).count()).toBe(0);
    unmount();
    expect(await locatorOf(inTree(view).container).getByTestId(BOOTSTRAP_HEALTH).count()).toBe(1);
  });
});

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

// The error boundaries of the host around the view of one MachinePool and around the row Topology of its node in the
// tree, beside those of the sections, which the cases above prove, as in the view of a Machine (SPEC-0004, P15): the
// stub draws its error view as the text of the error.
describe("an error in the view of one MachinePool and in its node in the tree", () => {
  it("shows the error view of the host in the place of the view when what the sections share fails, leaves the list, and draws the view again once the pool has a new resourceVersion", () => {
    const detailsOfPool = vi.mocked(machinePoolDetailsOf);
    const real = detailsOfPool.getMockImplementation() as typeof machinePoolDetailsOf;
    const failed = () => screen.queryByText("TypeError: the sections failed");
    const shown = () => sectionIds(screen.getByTestId("capi-machine-pool-details-view"));

    quietConsole();
    detailsOfPool.mockImplementation((inputs) =>
      Object.defineProperty({ ...real(inputs) }, "replicas", {
        get: () => {
          throw new TypeError("the sections failed");
        },
      }),
    );
    onTestFinished(() => {
      detailsOfPool.mockImplementation(real);
    });

    const { rerender } = render(pageAt("1"));

    expect(failed()?.className).toBe("ErrorBoundary");
    expect(shown()).toEqual([]);
    expect(screen.getByText("the list")).toBeDefined();

    // What made it fail is gone: the error stays at the same version of the pool, and not at a new one.
    detailsOfPool.mockImplementation(real);
    rerender(pageAt("1"));
    expect(failed()).not.toBeNull();
    rerender(pageAt("2"));
    expect(failed()).toBeNull();
    expect(shown()).toEqual(Object.values(SECTIONS));
  });

  it("shows it in the place of the row Topology of the node in the tree alone, and draws the row again once the pool has a new resourceVersion", () => {
    const restore = breakRow("Topology", "the topology broke");
    const failed = () => screen.queryAllByText("Error: the topology broke");
    const at = (resourceVersion: string) => nodeOf(viewOf(WITH_MACHINES, atVersion(resourceVersion)));
    const topology = () => screen.queryByTestId("capi-machine-pool-place-topology");
    const { rerender } = render(at("1"));

    expect(failed().map((view) => view.className)).toEqual(["ErrorBoundary"]);
    expect(topology()).toBeNull();
    expect(screen.getByTestId("capi-node-section-place")).toBeDefined();
    expect(screen.getByTestId(SECTIONS.replicas)).toBeDefined();

    restore();
    rerender(at("1"));
    expect(failed()).toHaveLength(1);
    rerender(at("2"));
    expect(failed()).toEqual([]);
    expect(topology()).not.toBeNull();
  });
});

// The details of the pool of a view as the page computes them, with its row.
function detailsOf(view: View): { row: ReturnType<typeof machinePoolRowOf>; details: MachinePoolDetails } {
  const source = sourceOf(view);
  const memo = new StatusMemo();
  const pool = source.machinePools().items.find((item) => item.metadata.name === view.name);

  if (pool === undefined) throw new Error(`No MachinePool ${view.name}`);

  const row = machinePoolRowOf(source.index(), pool, CAPTURE, memo);
  const kinds = source.providerObjects();

  return {
    row,
    details: machinePoolDetailsOf({
      index: source.index(),
      row,
      now: CAPTURE,
      memo,
      kinds,
      infrastructure: infrastructurePoolReads(source.reads, kinds)(pool),
    }),
  };
}

function linksOf(): MachinePoolLinks {
  const open = () => undefined;

  return {
    cluster: (namespace, name) => ({ open, opens: `cluster:${namespace}/${name}` }),
    machine: (name) => ({ open, opens: `machine:${POOLS}/${name}` }),
    machines: undefined,
    openNode: open,
    messages: { target: () => ({ form: "text" }), openCluster: open, openNode: open },
  };
}

describe("the Status section (SPEC-0010, The details, 2; P4, P9, P15)", () => {
  const PENDING = { pending: [INFRASTRUCTURE_KIND] };

  it("shows the spinner of the host in the place of the word of the counters while the infrastructure pools load, in what the health rests on, in the counters and in the versions, never Not read. and never replicas", () => {
    page(viewOf(WITH_MACHINES, undefined, PENDING));

    expect(rows("status")[1]).toBe("Rests on: 0 of 1 (spinner) available");
    expect(rows("replicas")).toEqual([
      "Desired: 1 (spinner), set by the topology of its Cluster Scale",
      "Current: 1 (spinner)",
      "Ready: 0 (spinner)",
      "Available: 0 (spinner)",
      "Up to date: 1 (spinner)",
    ]);
    expect(screen.queryByTestId("capi-machine-pool-counter-ready-value-tooltip")).toBeNull();
    expect(rows("versions")[1]).toBe("Reported: v1.37.0: 1 (spinner)");
    expect(document.body.textContent).not.toMatch(/Not read\.|replica/);
  });

  it("shows the spinner in the place of the note of a pool with no Machines and of the sentence of its section while the infrastructure pools load, before the other notes", () => {
    page(viewOf(WITHOUT_MACHINES, undefined, PENDING));

    expect(rows("status")[1]).toBe("Rests on: (spinner)");
    expect(wordsOf(screen.getByTestId("capi-details-notes"))).toMatch(
      /^Notes\(spinner\)Ready \(deprecated\): False, WaitingForReplicasReady/,
    );
    expect(screen.getAllByTestId("capi-details-note-pending")).toHaveLength(1);
    expect(rows("machines")).toEqual(["Count: (spinner)"]);
  });

  it("holds that spinner, the other notes and the lines of the read of the providers in one row, the lines last", () => {
    const { row, details } = detailsOf(viewOf(WITHOUT_MACHINES, undefined, PENDING));
    const text = "The providers could not be read.";
    const line = { id: "providers:held", text, messages: [], lines: [], at: undefined } as const;

    render(
      <MachinePoolSections
        details={details}
        row={row}
        links={linksOf()}
        unit="Machines"
        place={true}
        providers={{ lines: [line], readOnce: undefined }}
      />,
    );

    // One element for the test id of the notes, which the sessions read.
    expect(wordsOf(screen.getByTestId("capi-details-notes"))).toMatch(
      /^Notes\(spinner\)Ready \(deprecated\): False, WaitingForReplicasReady.*The providers could not be read\.$/s,
    );
    expect(rows("status").filter((each) => each.startsWith("Notes:"))).toHaveLength(1);
  });

  it("shows the activities and the marks of freshness before the issues, then the notes, the deprecated conditions and the phase", () => {
    page(
      viewOf(WITH_MACHINES, (_objects, pool) => {
        // A status that is older than the spec, and an activity of a pool that is asked more replicas than it has.
        pool.metadata.generation = 3;
        pool.status.observedGeneration = 2;
        pool.spec.replicas = 2;
      }),
    );

    const shown = rows("status");

    expect(shown.map((row) => row.slice(0, row.indexOf(":")))).toEqual([
      "Health",
      "Rests on",
      "Tone",
      "Activities",
      "Freshness",
      "Issues",
      "Notes",
      "ReplicasReady",
      "Phase",
    ]);
    expect(shown[4]).toBe("Freshness: stale Older generation, generation 3, observed 2");
    expect(shown[5]).toMatch(/^Issues: Machine .*: Ready False$/);
  });

  it("shows each condition of the deprecated status that is False after the notes and before the phase, with its status, its reason and its message as written and the label deprecated (P15)", () => {
    page(
      viewOf(WITHOUT_MACHINES, (_objects, pool) => {
        const conditions = pool.status.deprecated.v1beta1.conditions as Writable[];

        Object.assign(conditions.find((condition) => condition.type === "InfrastructureReady") as Writable, {
          status: "False",
          reason: "QuotaExceeded",
          severity: "Error",
          message: "* zone-a:\n  * no capacity",
        });
      }),
    );

    const names = rows("status").map((row) => row.slice(0, row.indexOf(":")));

    expect(names.slice(names.indexOf("Notes"))).toEqual(["Notes", "InfrastructureReady", "ReplicasReady", "Phase"]);

    const row = screen.getByTestId("capi-details-deprecated-InfrastructureReady");

    expect(wordsOf(row)).toMatch(/^InfrastructureReadyFalse, QuotaExceededdeprecated since /);
    // The message, each line nested as the project wrote it.
    expect([...row.querySelectorAll("[data-testid='capi-details-line']")].map((line) => line.textContent)).toEqual([
      "* zone-a:",
      "* no capacity",
    ]);
    expect(row.querySelector("ul ul")).not.toBeNull();
    expect(screen.queryByTestId("capi-details-deprecated-Ready")).toBeNull();
  });

  it("shows InfrastructureReady alone of a pool that provisions, whose infrastructure pool is not ready, with the issue of that pool in its section (P15)", () => {
    page(stateView("provisioning"));

    const names = rows("status").map((row) => row.slice(0, row.indexOf(":")));

    expect(names.slice(names.indexOf("Notes"))).toEqual(["Notes", "InfrastructureReady", "Phase"]);

    const row = screen.getByTestId("capi-details-deprecated-InfrastructureReady");

    expect(wordsOf(row)).toMatch(/^InfrastructureReadyFalse, NotReadydeprecated since /);
    expect([...row.querySelectorAll("[data-testid='capi-details-line']")].map((line) => line.textContent)).toEqual([
      "Waiting for the instances of the pool",
    ]);
    expect(rows("infrastructure").join(" ")).toMatch(/ReplicasReady.*Waiting for the instances of the pool/);
    expect(rows("infrastructure")).toContain("Provisioned: No");
  });

  it("names a Machine of the pool that is not Ready as a button to its details on the page of the Machines, and to its node in the tree (P9)", () => {
    const view = viewOf(WITH_MACHINES);
    const name = machinesOf(view.held as unknown as Writable[])[0].metadata.name as string;
    const viewHost = viewHostOfMocks();
    const { unmount } = page(view, viewHost);
    const button = within(screen.getByTestId("capi-details-issue")).getByRole("button");

    expect(button.textContent).toBe(name);
    expect(button.getAttribute("data-capi-opens")).toBe(`machine:${POOLS}/${name}`);
    fireEvent.click(button);
    expect(viewHost.openMachine.mock.calls).toEqual([[POOLS, name]]);
    unmount();

    const openNode = vi.fn<(node: string) => void>();

    inTree(view, openNode);

    const node = within(screen.getByTestId("capi-details-issue")).getByRole("button");

    expect(node.getAttribute("data-capi-opens")).toBe(`node:${CORE}/Machine/${name}`);
    fireEvent.click(node);
    expect(openNode.mock.calls).toEqual([[`${CORE}/Machine/${name}`]]);
    expect(viewHost.openMachine).toHaveBeenCalledTimes(1);
  });
});

describe("the sections Place and Replicas (SPEC-0010, The details, 3 and 4; P7)", () => {
  it("open the Cluster of the pool from the metadata, from its row and from who sets the replicas, each a button", () => {
    const viewHost = viewHostOfMocks();

    page(viewOf(WITH_MACHINES), viewHost);
    for (const testId of ["capi-details-owners", "capi-machine-pool-place-cluster", "capi-machine-pool-set-by"]) {
      const button = within(screen.getByTestId(testId)).getByRole("button");

      expect(button.getAttribute("data-capi-opens"), testId).toBe(`cluster:${POOLS}/${POOLS}`);
      viewHost.openCluster.mockClear();
      fireEvent.click(button);
      expect(viewHost.openCluster.mock.calls, testId).toEqual([[POOLS, POOLS]]);
    }
  });

  it("show an owner of another group as text, also with the kind and the name of the Cluster of the pool", () => {
    page(
      viewOf(WITH_MACHINES, (_objects, pool) => {
        pool.metadata.ownerReferences = [
          { apiVersion: "other.example/v1", kind: "Cluster", name: POOLS, uid: "another" },
        ];
      }),
    );

    expect(rows("metadata")).toContain(`Controlled By: Cluster ${POOLS}`);
    expect(targetsOf(screen.getByTestId(SECTIONS.metadata))).toEqual([]);
  });

  it("say a Cluster that the view did not read as text, Not read. with the answer of the cluster and the permission, one that its namespace does not hold with why alone, and one still loading with the spinner", () => {
    const refused = page(viewOf(WITH_MACHINES, undefined, { failures: { [`${CORE}/Cluster`]: [FORBIDDEN] } }));

    expect(rows("place")[0]).toBe(
      `Cluster: ${POOLS}Not read. The Clusters of this namespace could not be read, and are held back until a load of them ends well.` +
        FORBIDDEN.message +
        "Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(targetsOf(screen.getByTestId(SECTIONS.place))).toEqual([]);
    // The owner of the metadata is text too, and who sets the replicas is not known.
    expect(targetsOf(screen.getByTestId(SECTIONS.metadata))).toEqual([]);
    expect(rows("replicas")[0]).toBe("Desired: 1 Machine, Not read. Scale");
    refused.unmount();

    const missing = page(
      viewOf(WITH_MACHINES, (_objects, pool) => {
        pool.spec.clusterName = "gone";
      }),
    );

    expect(rows("place")[0]).toBe(`Cluster: goneNo Cluster named gone in the namespace ${POOLS}, which was read.`);
    expect(screen.queryByTestId("capi-machine-pool-permission")).toBeNull();
    missing.unmount();

    page(viewOf(WITH_MACHINES, undefined, { pending: [`${CORE}/Cluster`] }));
    expect(rows("place")[0]).toBe(`Cluster: ${POOLS} (spinner)`);
    expect(rows("replicas")[0]).toBe("Desired: 1 Machine (spinner) Scale");
  });

  it.each([
    ["scalingUp", "Desired: 5 replicas, set by the topology of its Cluster Scale", 1],
    ["twoVersions", "Desired: 2 replicas, not set by the topology Scale", 0],
    ["deleting", "Desired: 2 replicas, no entry of the topology found Scale", 0],
  ] as const)(
    "show the answer of the topology for the pool %s of machine-pool-states, a button where the topology sets the replicas alone",
    (pool, desired, links) => {
      page(stateView(pool));

      expect(rows("replicas")[0]).toBe(desired);
      expect(targetsOf(screen.getByTestId(SECTIONS.replicas))).toHaveLength(links);
    },
  );

  it("show the value of the annotation of a pool that an autoscaler scales, and its bounds, as text", () => {
    page(stateView("autoscaled"));

    expect(screen.getByTestId("capi-machine-pool-set-by").textContent).toMatch(
      /set outside Cluster API: external-autoscaler/,
    );
    expect(screen.getByTestId("capi-machine-pool-autoscaler-bounds").textContent).toMatch(/^Autoscaler bounds: 2 to 6/);
    expect(targetsOf(screen.getByTestId(SECTIONS.replicas))).toEqual([]);
  });

  it("show both answers of a pool that the topology and something outside Cluster API scale, with the bounds of an autoscaler on a line of their own, and the line of a pool that is deleting", () => {
    page(
      viewOf(WITH_MACHINES, (_objects, pool) => {
        pool.metadata.deletionTimestamp = at(-60);
        pool.metadata.annotations = {
          "cluster.x-k8s.io/replicas-managed-by": "example",
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size": "1",
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size": "5",
        };
      }),
    );

    const [desired] = rows("replicas");
    const answers = screen.getAllByTestId("capi-machine-pool-set-by").map((answer) => answer.textContent);

    expect(desired).toMatch(/^Desired: 1 Machine, set by the topology of its Cluster, .*example/);
    expect(answers).toHaveLength(2);
    expect(screen.getByTestId("capi-machine-pool-autoscaler-bounds").textContent).toMatch(/1.*5/);
    // The topology alone has a target: its answer opens the Cluster.
    expect(targetsOf(screen.getByTestId(SECTIONS.replicas))).toEqual([`cluster:${POOLS}/${POOLS}`]);
    expect(screen.getByTestId("capi-machine-pool-as-it-was").textContent).toBe(
      "This MachinePool is deleting: its counters, its versions and its Nodes are as they were when the deletion started.",
    );
  });
});

describe("the lists of names (SPEC-0010, P8; Keyboard and focus)", () => {
  const nodes =
    (count: number): Change =>
    (_objects, pool) => {
      pool.status.nodeRefs = Array.from({ length: count }, (_, index) => ({
        apiVersion: "v1",
        kind: "Node",
        name: `node-${index}`,
      }));
      pool.spec.providerIDList = Array.from({ length: count }, (_, index) => `docker:////node-${index}`);
    };
  const entries = (list: string) => screen.getAllByTestId(`capi-machine-pool-${list}-entry`);
  const more = () => screen.queryByTestId("capi-machine-pool-node-names-more") as HTMLButtonElement | null;

  it("show the first 20 names of the Nodes, each a button, and up to 500 more at each press of a button that says how many, its state and its list, and that keeps the focus while names are left", () => {
    page(viewOf(WITH_MACHINES, nodes(600)));

    expect(rows("nodes")[0]).toBe("Count: 600");
    expect(entries("node-names")).toHaveLength(20);
    expect(wordsOf(entries("node-names")[19])).toBe("node-19copy");
    expect(targetsOf(screen.getByTestId(SECTIONS.nodes))).toEqual([]);

    const button = more() as HTMLButtonElement;

    expect(button.textContent).toBe("Show 500 more");
    expect(button.type).toBe("button");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById(button.getAttribute("aria-controls") ?? "")).toBe(
      screen.getByTestId("capi-machine-pool-node-names"),
    );
    button.focus();
    fireEvent.click(button);
    expect(entries("node-names")).toHaveLength(520);
    expect(more()?.textContent).toBe("Show 80 more");
    expect(document.activeElement).toBe(more());

    // The last press takes the button away: the focus goes on to the first name that it added.
    fireEvent.click(more() as HTMLButtonElement);
    expect(entries("node-names")).toHaveLength(600);
    expect(more()).toBeNull();
    expect(document.activeElement).toBe(within(entries("node-names")[520]).getByTestId(NODE_DOOR));
  });

  it("show the names of the pool of 30 instances in the order of its status, 20 and then the 10 left, and its provider IDs alike", () => {
    const view = stateView("many");
    const pool = view.held.find(
      ({ kind, metadata }) => kind === "MachinePool" && metadata.name === view.name,
    ) as unknown as Writable;
    const names = pool.status.nodeRefs.map(({ name }: Writable) => `${name}copy`);

    page(view);

    expect(rows("nodes")[0]).toBe("Count: 30");
    expect(entries("node-names").map(wordsOf)).toEqual(names.slice(0, 20));
    expect(more()?.textContent).toBe("Show 10 more");
    fireEvent.click(more() as HTMLButtonElement);
    expect(entries("node-names").map(wordsOf)).toEqual(names);
    expect(more()).toBeNull();

    fireEvent.click(screen.getByTestId("capi-machine-pool-show-provider-ids"));
    expect(entries("provider-ids").map((entry) => entry.textContent)).toEqual(
      pool.spec.providerIDList.slice(0, 20).map((id: string) => `${id}copy`),
    );
    expect(screen.getByTestId("capi-machine-pool-provider-ids-more").textContent).toBe("Show 10 more");
  });

  it("show every name of a short list with no button, and N/A with why for a reference with no name, which counts and has no copy", () => {
    page(
      viewOf(WITH_MACHINES, (objects, pool) => {
        nodes(20)(objects, pool);
        delete pool.status.nodeRefs[3].name;
      }),
    );

    expect(rows("nodes")[0]).toBe("Count: 20");
    expect(entries("node-names")).toHaveLength(20);
    expect(more()).toBeNull();
    expect(wordsOf(entries("node-names")[3])).toBe("N/A");
    expect(entries("node-names")[3].querySelector("[hidden]")?.textContent).toBe("The reference holds no name.");
    expect(within(entries("node-names")[3]).queryByRole("button")).toBeNull();
  });

  it("say why a pool has no Node reference, with no list", () => {
    page(
      viewOf(WITH_MACHINES, (_objects, pool) => {
        pool.status.nodeRefs = [];
      }),
    );

    expect(rows("nodes")).toEqual(["Count: No Node references yet. None of its 1 provider IDs has a Node reference."]);
    expect(rows("providerIds")).toEqual(["Count: 1 provider ID, 0 Node referencesShow the provider IDs"]);
  });

  it("keep the provider IDs closed at first, behind a button with its state, which a press opens and closes, the first 20 drawn while it is open alone", () => {
    page(viewOf(WITH_MACHINES, nodes(23)));

    const button = screen.getByTestId("capi-machine-pool-show-provider-ids");
    const lines = screen.getByTestId("capi-machine-pool-show-provider-ids-lines");

    expect(rows("providerIds")).toEqual(["Count: 23 provider IDs, 23 Node referencesShow the provider IDs"]);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById(button.getAttribute("aria-controls") ?? "")).toBe(lines);
    expect(lines.hidden).toBe(true);
    expect(screen.queryAllByTestId("capi-machine-pool-provider-ids-entry")).toEqual([]);

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(lines.hidden).toBe(false);
    expect(entries("provider-ids")).toHaveLength(20);
    expect(entries("provider-ids")[0].textContent).toBe("docker:////node-0copy");
    expect(screen.getByTestId("capi-machine-pool-provider-ids-more").textContent).toBe("Show 3 more");

    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryAllByTestId("capi-machine-pool-provider-ids-entry")).toEqual([]);
  });

  it("copy a name and a provider ID from a button with its label, and select the text where the frame has no clipboard", async () => {
    const writeText = vi.fn(async (_text: string) => undefined);

    page(viewOf(WITH_MACHINES));
    fireEvent.click(screen.getByTestId("capi-machine-pool-show-provider-ids"));

    const name = screen.getByTestId("capi-machine-pool-node-names-copy");
    const id = screen.getByTestId("capi-machine-pool-provider-ids-copy");

    expect(name.getAttribute("aria-label")).toBe(`Copy the name of the Node ${POOLS}-worker-bpnyd0`);
    expect(id.getAttribute("aria-label")).toBe(`Copy the provider ID docker:////${POOLS}-worker-bpnyd0`);

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    fireEvent.click(name);
    fireEvent.click(id);
    await act(async () => undefined);
    expect(writeText.mock.calls).toEqual([[`${POOLS}-worker-bpnyd0`], [`docker:////${POOLS}-worker-bpnyd0`]]);
    expect(name.textContent).toBe("copied");

    vi.stubGlobal("navigator", {});
    fireEvent.click(id);
    expect(window.getSelection()?.toString()).toBe(`docker:////${POOLS}-worker-bpnyd0`);
    // The name alone, without the words of its tooltip.
    fireEvent.click(name);
    expect(window.getSelection()?.toString()).toBe(`${POOLS}-worker-bpnyd0`);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });
});

describe("the name of a Node, a button (SPEC-0023, P1, P3, P9)", () => {
  const frame = { id: "frame-cluster", name: "management", status: "connected", labels: {} } as const;
  const change: Change = (_objects, pool) => {
    pool.status.nodeRefs = [
      { name: "node-0", uid: "uid-0" },
      { name: "node-1", uid: "uid-1" },
      { name: "../x", uid: "uid-2" },
    ];
    pool.spec.providerIDList = ["docker:////node-0", "docker:////node-1", "docker:////x"];
  };
  const doorsOf = () => screen.getAllByTestId(NODE_DOOR);

  function inPlace(where: "page" | "panel" | "tree") {
    const view = viewOf(WITH_MACHINES, change);
    const viewHost = viewHostOfMocks();
    const openNode = vi.fn<(node: string) => void>();

    if (where === "page") page(view, viewHost);
    else if (where === "tree") inTree(view, openNode);
    else {
      published(sourceOf(view));
      panelOf(view, viewHost);
    }
    return { viewHost, openNode };
  }

  it.each(["page", "panel", "tree"] as const)(
    "opens the one of that name from the %s, by its uid, with no request before the press, and is text for a name that is none",
    async (where) => {
      inPlace(where);
      await settle();
      host.setClusters([frame]);
      host.getResource.mockResolvedValue({
        apiVersion: "v1",
        kind: "Node",
        metadata: { name: "node-1", uid: "uid-1" },
      });

      expect(doorsOf().map((door) => door.textContent)).toEqual(["node-0", "node-1"]);
      expect(screen.getAllByTestId("capi-machine-pool-node-names-entry").map(wordsOf)).toEqual([
        "node-0copy",
        "node-1copy",
        "../xcopy",
      ]);
      expect(host.getResource).not.toHaveBeenCalled();
      expect(host.ipc.sent).toEqual([]);

      await act(async () => fireEvent.click(doorsOf()[1]));

      expect(host.getResource.mock.calls).toEqual([[frame.id, { apiVersion: "v1", kind: "Node", name: "node-1" }]]);
      expect(host.showDetails.mock.calls.map(([path]) => path)).toEqual(["/api/v1/nodes/node-1"]);
    },
  );

  it.each(["page", "panel", "tree"] as const)(
    "names in its line, from the %s, the Cluster to connect, a button to its details, or to its node in the tree",
    async (where) => {
      const { viewHost, openNode } = inPlace(where);
      const root = `${CORE}/Cluster/${POOLS}`;

      await settle();
      host.setClusters([frame]);
      host.getResource.mockResolvedValue(null);
      await act(async () => fireEvent.click(doorsOf()[0]));

      const [first] = screen.getAllByTestId("capi-machine-pool-node-names-entry");
      const cluster = within(first).getByRole("button", { name: POOLS });

      fireEvent.click(cluster);
      if (where === "tree") {
        expect(cluster.getAttribute("data-capi-opens")).toBe(`node:${root}`);
        expect(openNode.mock.calls).toEqual([[root]]);
      } else {
        expect(cluster.getAttribute("data-capi-opens")).toBe(`cluster:${POOLS}/${POOLS}`);
        expect(viewHost.openCluster.mock.calls).toEqual([[POOLS, POOLS]]);
      }
    },
  );

  it("leaves the provider IDs, the other list, text", async () => {
    inPlace("page");
    fireEvent.click(screen.getByTestId("capi-machine-pool-show-provider-ids"));

    const [first] = screen.getAllByTestId("capi-machine-pool-provider-ids-entry");

    expect(within(first).queryByTestId(NODE_DOOR)).toBeNull();
    expect(within(first).getAllByRole("button")).toHaveLength(1);
  });
});

describe("the section Machines (SPEC-0010, The details, 6; P9)", () => {
  // Two copies more of the Machine of the pool.
  const three: Change = (objects) => {
    const [machine] = machinesOf(objects);

    for (const name of ["copy-1", "copy-2"]) {
      const copy = structuredClone(machine);

      copy.metadata.name = name;
      objects.push(copy);
    }
  };

  it("counts them by their health in a button that opens the page of the Machines with the owner alone, on the page, and in text in the tree", () => {
    const view = viewOf(WITH_MACHINES, three);
    const viewHost = viewHostOfMocks();
    const { unmount } = page(view, viewHost);
    const button = screen.getByTestId("capi-machine-pool-open-machines");

    expect(button.tagName).toBe("BUTTON");
    expect(button.textContent).toBe("3 Machines: 3 Unhealthy");
    expect(button.getAttribute("aria-label")).toBe(`Open the 3 Machines of MachinePool ${POOL}`);
    expect(button.getAttribute("data-capi-opens")).toBe(`owner:${CORE}/MachinePool/${POOLS}/${POOL}`);
    expect(tooltip("capi-machine-pool-machine-counts")).toMatch(/^The Machines that this MachinePool controls/);
    fireEvent.click(button);
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([
      [{ group: CORE, kind: "MachinePool", namespace: POOLS, name: POOL }],
    ]);
    expect(viewHost.openList).not.toHaveBeenCalled();
    unmount();

    inTree(view);
    expect(rows("machines")).toEqual(["Count: 3 Machines: 3 Unhealthykept by its provider as DevMachine"]);
    expect(targetsOf(screen.getByTestId(SECTIONS.machines))).toEqual([]);
    expect(within(screen.getByTestId(SECTIONS.machines)).queryByRole("button")).toBeNull();
  });

  it("says that there is none yet where the provider keeps Machines, and that it is not known where the infrastructure pool is not read, with why under it", () => {
    const none: Change = (objects) => {
      for (const machine of machinesOf(objects)) objects.splice(objects.indexOf(machine), 1);
    };
    const { unmount } = page(stateView("noMachineYet"));

    expect(rows("replicas")).toContain("Ready: 0 Machines");
    expect(rows("machines")).toEqual(["Count: None yet: its provider keeps Machines for this pool, as DevMachine."]);
    expect(tooltip("capi-machine-pool-no-machines")).toMatch(/count its Machines, none yet, and read 0/);
    unmount();

    page(viewOf(WITH_MACHINES, none, { failures: { [INFRASTRUCTURE_KIND]: [FORBIDDEN] } }));
    expect(rows("machines")).toEqual([
      "Count: None found. Whether its provider keeps Machines is not known." +
        `Not read. Its kind could not be read in the namespace of the Cluster. ${FORBIDDEN.message}`,
    ]);
    expect(targetsOf(screen.getByTestId(SECTIONS.machines))).toEqual([]);
  });

  it("says that a pool that is deleting has none once its Machines are gone, with no tooltip, beside the numbers of the start of its deletion", () => {
    page(
      viewOf(WITH_MACHINES, (objects, pool) => {
        for (const machine of machinesOf(objects)) objects.splice(objects.indexOf(machine), 1);
        pool.metadata.deletionTimestamp = at(-60);
        Object.assign(pool.status, { readyReplicas: 1, availableReplicas: 1 });
      }),
    );

    expect(rows("machines")).toEqual(["Count: None: this MachinePool is deleting."]);
    expect(screen.queryByTestId("capi-machine-pool-no-machines-tooltip")).toBeNull();
    expect(rows("replicas")).toContain("Ready: 1 Machine");
    expect(screen.getByTestId("capi-machine-pool-as-it-was")).toBeDefined();
  });

  it("says that the Machines are not read, with the answer of the cluster and the permission, and shows the spinner while they load, never that there is none", () => {
    const { unmount } = page(viewOf(WITH_MACHINES, undefined, { failures: { [`${CORE}/Machine`]: [FORBIDDEN] } }));

    expect(rows("machines")[0]).toMatch(/^Count: Not read\./);
    expect(rows("machines")[0]).toContain(
      `${FORBIDDEN.message}Reading it takes get, list and watch on machines of cluster.x-k8s.io, in that namespace or over the whole cluster.`,
    );
    expect(rows("machines")[0]).not.toMatch(/None/);
    unmount();

    page(viewOf(WITH_MACHINES, undefined, { pending: [`${CORE}/Machine`] }));
    expect(rows("machines")).toEqual(["Count: (spinner)"]);
  });

  it("keeps the number, a button, with the spinner in the place of the counts, while what the model reads of a Machine loads", () => {
    page(viewOf(WITH_MACHINES, undefined, { pending: [`${CORE}/MachineHealthCheck`] }));

    expect(rows("machines")).toEqual(["Count: 1 Machine (spinner)kept by its provider as DevMachine"]);
    expect(screen.getByTestId("capi-machine-pool-open-machines").getAttribute("aria-label")).toBe(
      `Open the 1 Machine of MachinePool ${POOL}`,
    );
  });
});

describe("the sections Bootstrap and Infrastructure (SPEC-0010, The details, 8 and 9; P11, P15)", () => {
  // A bootstrap config of a provider in the place of that of the project, with an issue whose message is nested.
  const example: Change = (objects, pool) => {
    pool.spec.template.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.cluster.x-k8s.io",
      kind: "ExampleConfig",
      name: "example",
    };
    objects.push({
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "ExampleConfig",
      metadata: { name: "example", namespace: pool.metadata.namespace },
      spec: {},
      status: {
        conditions: [
          { type: "Ready", status: "False", reason: "TemplateFailed", lastTransitionTime: at(-60) },
          {
            type: "FilesRendered",
            status: "False",
            reason: "TemplateFailed",
            message: "* file a:\n  * not rendered",
            lastTransitionTime: at(-60),
          },
        ],
      },
    });
  };
  const hostLink = (kind: string, name: string) =>
    `?kube-details=${encodeURIComponent(`/apis/test/${kind}/${POOLS}/${name}`)}`;

  it("open the node of a KubeadmConfig in the tree of the Cluster, never the details of the host, with no mark of it on the page, and link the infrastructure pool to the details of the host, with its mark", () => {
    const viewHost = viewHostOfMocks();
    const { unmount } = page(viewOf(WITH_MACHINES), viewHost);
    const config = within(screen.getByTestId("capi-machine-pool-bootstrap-reference")).getByRole("button");

    expect(targetsOf(screen.getByTestId(SECTIONS.bootstrap))).toEqual([`node:${CONFIG_NODE}`]);
    expect(screen.queryByTestId("capi-machine-pool-bootstrap-mark")).toBeNull();
    fireEvent.click(config);
    expect(viewHost.openTree.mock.calls).toEqual([[POOLS, POOLS, CONFIG_NODE]]);
    expect(host.navigate).not.toHaveBeenCalled();

    expect(targetsOf(screen.getByTestId(SECTIONS.infrastructure))).toEqual([
      hostLink("DevMachinePool", INFRASTRUCTURE),
    ]);
    expect(screen.getByTestId("capi-machine-pool-infrastructure-mark").textContent).toBe("Healthy");
    expect(screen.queryByTestId("capi-machine-pool-infrastructure-issues")).toBeNull();
    fireEvent.click(within(screen.getByTestId("capi-machine-pool-infrastructure-reference")).getByRole("link"));
    expect(host.navigate.mock.calls).toEqual([[hostLink("DevMachinePool", INFRASTRUCTURE)]]);
    unmount();

    // The tree, which reads the KubeadmConfig, shows its mark, and both open their nodes.
    const openNode = vi.fn<(node: string) => void>();

    inTree(viewOf(WITH_MACHINES), openNode);
    expect(screen.getByTestId("capi-machine-pool-bootstrap-mark").textContent).toBe("Healthy");
    expect(targetsOf(screen.getByTestId(SECTIONS.bootstrap))).toEqual([`node:${CONFIG_NODE}`]);
    expect(targetsOf(screen.getByTestId(SECTIONS.infrastructure))).toEqual([
      `node:${INFRASTRUCTURE_KIND}/${INFRASTRUCTURE}`,
    ]);
    for (const id of ["bootstrap", "infrastructure"]) {
      fireEvent.click(within(screen.getByTestId(`capi-machine-pool-${id}-reference`)).getByRole("button"));
    }
    expect(openNode.mock.calls).toEqual([[CONFIG_NODE], [`${INFRASTRUCTURE_KIND}/${INFRASTRUCTURE}`]]);
  });

  it("show the issues of an object that the pool names after its mark, each with its message nested, a config of a provider and an infrastructure pool alike (P15)", () => {
    page(
      viewOf(WITH_MACHINES, (objects, pool) => {
        example(objects, pool);

        const { conditions } = named(objects, "DevMachinePool").status;

        Object.assign(conditions[0], { status: "False", reason: "InstancesNotReady" });
        Object.assign(conditions[1], {
          status: "False",
          reason: "InstancesNotReady",
          message: "* instance a:\n  * no capacity",
        });
      }),
    );

    expect(targetsOf(screen.getByTestId(SECTIONS.bootstrap))).toEqual([hostLink("ExampleConfig", "example")]);
    for (const [id, type, lines] of [
      ["bootstrap", "FilesRendered: False, TemplateFailed", ["* file a:", "* not rendered"]],
      ["infrastructure", "ReplicasReady: False, InstancesNotReady", ["* instance a:", "* no capacity"]],
    ] as const) {
      const issue = screen.getByTestId(`capi-machine-pool-${id}-issue`);

      expect(screen.getByTestId(`capi-machine-pool-${id}-mark`).textContent, id).toBe("Unhealthy");
      expect(issue.textContent?.startsWith(type), `${id}: ${issue.textContent}`).toBe(true);
      expect([...issue.querySelectorAll("[data-testid='capi-details-line']")].map((line) => line.textContent)).toEqual(
        lines,
      );
      expect(issue.querySelector("ul ul"), id).not.toBeNull();
      expect(
        screen.getByTestId(`capi-machine-pool-${id}-health`).compareDocumentPosition(issue) &
          Node.DOCUMENT_POSITION_FOLLOWING,
        id,
      ).toBeTruthy();
    }
  });

  it("show the spinner in the place of the mark while what the model reads for the object loads, with no issue", () => {
    page(viewOf(WITH_MACHINES, example, { pending: [`${CORE}/MachineHealthCheck`] }));

    for (const id of ["bootstrap", "infrastructure"]) {
      expect(wordsOf(screen.getByTestId(`capi-machine-pool-${id}-health`)), id).toBe("Health(spinner)");
      expect(screen.queryByTestId(`capi-machine-pool-${id}-issues`), id).toBeNull();
    }
  });

  it("say of an object that the view did not read why it is text, with the answer of the cluster and the permission, and no mark", () => {
    const { unmount } = page(viewOf(WITH_MACHINES, undefined, { failures: { [INFRASTRUCTURE_KIND]: [FORBIDDEN] } }));

    expect(rows("infrastructure")[0]).toBe(
      `Object: DevMachinePool ${INFRASTRUCTURE}Not read. Its kind could not be read in the namespace of the Cluster.` +
        FORBIDDEN.message +
        "Reading it takes get, list and watch on devmachinepools of infrastructure.cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(targetsOf(screen.getByTestId(SECTIONS.infrastructure))).toEqual([]);
    expect(screen.queryByTestId("capi-machine-pool-infrastructure-health")).toBeNull();
    unmount();

    page(viewOf(WITH_MACHINES, undefined, { failures: { [`${CORE}/Cluster`]: [FORBIDDEN] } }));
    // The node of a KubeadmConfig is in the tree of a Cluster that the view does not know: text with why.
    expect(targetsOf(screen.getByTestId(SECTIONS.bootstrap))).toEqual([]);
    expect(screen.getByTestId("capi-machine-pool-bootstrap-reference-unread").textContent).toMatch(
      /^It opens in the tree of its Cluster, which the view does not know\./,
    );
  });

  it("say in the place of the bootstrap config that the user gave the data, in a Secret that the view does not read", () => {
    const secret = "freelens-capi-pool-states-provisioning-user-data";

    page(stateView("provisioning"));

    expect(rows("bootstrap")).toEqual([
      `Object: No bootstrap config: its bootstrap data are in the Secret ${secret}, which the view does not read.`,
      `Data Secret: ${secret}, not read: this extension never reads the Secret of the bootstrap data`,
      "Data Secret created: Yes",
    ]);
    expect(targetsOf(screen.getByTestId(SECTIONS.bootstrap))).toEqual([]);
  });
});

describe("the section Template (SPEC-0010, The details, 10; P2)", () => {
  it("shows the fields of the template, the limits of the Node deletion as durations, the annotations with the one that is never shown said held, and the failure domains of the pool last", () => {
    page(
      viewOf(WITH_MACHINES, (_objects, pool) => {
        const { template } = pool.spec;

        pool.spec.failureDomains = ["zone-a", "zone-b"];
        template.metadata.annotations = {
          "example.com/team": "platform",
          "kubectl.kubernetes.io/last-applied-configuration": "{}",
        };
        template.spec.minReadySeconds = 90;
        template.spec.deletion = { nodeDrainTimeoutSeconds: 600 };
      }),
    );

    const shown = rows("template");

    expect(shown.map((row) => row.slice(0, row.indexOf(":")))).toEqual([
      "Min ready",
      "Node drain",
      "Node deletion",
      "Labels",
      "Annotations",
      "Failure domains",
    ]);
    expect(shown[0]).toBe("Min ready: 90s");
    expect(shown[1]).toMatch(/10m/);
    expect(shown[2]).toBe(
      "Node deletion: not set: no limit for this MachinePool, whose webhook sets 10s when it admits it",
    );
    expect(shown[4]).toContain("example.com/team=platform");
    expect(shown[4]).toContain("held, and not shown");
    expect(shown[5]).toBe("Failure domains: zone-a, zone-b");
  });
});

// The words of each shared section by its id, those of its tooltips among them, but for the rows that the caller names,
// with the row Topology, which the tree shows after the rows of the place of its node (P1).
function sharedWords(root: Element, leftOut: readonly string[] = []): Record<string, string> {
  const copy = root.cloneNode(true) as Element;

  for (const testId of leftOut) for (const row of copy.querySelectorAll(`[data-testid="${testId}"]`)) row.remove();
  return Object.fromEntries([
    ["topology", copy.querySelector('[data-testid="capi-machine-pool-place-topology"]')?.textContent ?? ""],
    ...Object.values(SECTIONS)
      .filter((id) => id !== SECTIONS.metadata && id !== SECTIONS.place && id !== SECTIONS.events)
      .flatMap((id) => {
        const section = copy.querySelector(`[data-testid="${id}"]`);

        return section === null ? [] : [[id, section.textContent ?? ""]];
      }),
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
// own.
function serveObjects(view: View) {
  serve(undefined, [
    ...DEFINITIONS,
    definition("machinepools.cluster.x-k8s.io", CORE, "MachinePool"),
    DEV_CLUSTERS,
    ...DEV_DEFINITIONS,
    // That of the KubeadmConfigs too, with the labels of the release, so that the kind resolves and could be read (P11).
    definition("kubeadmconfigs.bootstrap.cluster.x-k8s.io", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    }),
  ]);
  for (const api of Object.values(TREE_APIS)) host.registerApi(api);
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.cluster.set(api.apiBase, { items: view.held.filter((object) => object.kind === api.kind), failures: [] });
  }
}

// Publishes the reads of a mounted page until the function that it gives is called, or until the case ends, however it
// ends, so that a case that fails leaves nothing to the next.
function published(source: Parameters<typeof publishPageSource>[0]): () => void {
  const withdraw = publishPageSource(source);

  onTestFinished(withdraw);
  return withdraw;
}

// The panel in the details of the host, given the object that the host holds.
function panelOf(view: View, viewHost: ViewHost) {
  const object = view.held.find((each) => each.kind === "MachinePool") as unknown as MachinePool;

  return render(<MachinePoolPanel object={object} {...viewHost} />);
}

describe("the shared sections in the page, a view with stores of its own, the panel and the tree (SPEC-0010, P1)", () => {
  // The states of the fixtures, and one that no fixture holds: a pool with issues in the objects that it names, a
  // deprecated condition that is False, and the replicas of an autoscaler.
  const changed: Change = (objects, pool) => {
    const { conditions } = named(objects, "DevMachinePool").status;

    Object.assign(conditions[0], { status: "False", reason: "InstancesNotReady" });
    Object.assign(conditions[1], { status: "False", reason: "InstancesNotReady", message: "* a:\n  * no capacity" });
    Object.assign(pool.status.deprecated.v1beta1.conditions[2], { status: "False", reason: "InstancesNotReady" });
    pool.metadata.annotations = { "cluster.x-k8s.io/replicas-managed-by": "example" };
    pool.spec.failureDomains = ["zone-a"];
  };

  it.each([
    ["machine-pools", WITH_MACHINES, undefined],
    ["machine-pool-without-machines", WITHOUT_MACHINES, undefined],
    ["no-status", NO_STATUS, undefined],
    ["machine-pools with issues in what it names", WITH_MACHINES, changed],
  ])("show the pool of %s alike in the four, the row Topology among them", async (_which, state, change) => {
    const view = viewOf(state, change);
    const ofPage = page(view);
    const words = sharedWords(ofPage.container);
    const pageTargets = targetsBySection(ofPage.container);

    expect(Object.keys(words).length).toBeGreaterThan(8);
    expect(words.topology).not.toBe("");
    ofPage.unmount();

    // The panel in the details of the host, from the reads of the page that is mounted, without the metadata, which the
    // host shows above it.
    const withdraw = published(sourceOf(view));
    const panel = panelOf(view, viewHostOfMocks());

    await settle();
    expect(screen.queryByTestId(SECTIONS.metadata)).toBeNull();
    expect(sharedWords(panel.container)).toEqual(words);

    const { metadata: _metadata, ...withoutMetadata } = pageTargets;

    expect(targetsBySection(panel.container)).toEqual(withoutMetadata);
    panel.unmount();
    withdraw();

    // The same panel with no page mounted: its stores of its own, on the namespace of the pool.
    serveObjects(view);

    const own = panelOf(view, viewHostOfMocks());

    await settle();
    // The line of the read of the providers of the frame, which a view with stores of its own holds, is no word of the
    // pool.
    const [line, ...others] = own.container.querySelectorAll('[data-testid^="capi-details-providers"]');

    expect(others).toEqual([]);
    line.remove();
    expect(sharedWords(own.container)).toEqual(words);
    expect(targetsBySection(own.container)).toEqual(withoutMetadata);
    own.unmount();

    // The details of the node of the pool in the tree, whose place is that of the node: the mark of its KubeadmConfig,
    // which the tree alone reads (P11), is the one row more.
    const tree = inTree(view);

    expect(sharedWords(tree.container, ["capi-machine-pool-bootstrap-health"])).toEqual(words);
    expect(screen.queryByTestId(SECTIONS.place)).toBeNull();
    expect(
      screen
        .getByTestId("capi-node-section-place")
        .compareDocumentPosition(screen.getByTestId("capi-machine-pool-place-topology")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.getAllByTestId("capi-machine-pool-place-topology")).toHaveLength(1);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("open different targets: the views of the extension and the details of the host from the page and from the panel, nodes of the tree from the tree", async () => {
    const view = viewOf(WITH_MACHINES);
    const machine = machinesOf(view.held as unknown as Writable[])[0].metadata.name as string;
    const cluster = `cluster:${POOLS}/${POOLS}`;
    const shared = {
      status: [`machine:${POOLS}/${machine}`],
      place: [cluster],
      replicas: [cluster],
      machines: [`owner:${CORE}/MachinePool/${POOLS}/${POOL}`],
      bootstrap: [`node:${CONFIG_NODE}`],
      infrastructure: [`?kube-details=${encodeURIComponent(`/apis/test/DevMachinePool/${POOLS}/${INFRASTRUCTURE}`)}`],
    };
    const ofPage = page(view);

    expect(targetsBySection(ofPage.container)).toEqual({ metadata: [cluster], ...shared });
    ofPage.unmount();

    const viewHost = viewHostOfMocks();
    const withdraw = published(sourceOf(view));
    const panel = panelOf(view, viewHost);

    await settle();
    expect(targetsBySection(panel.container)).toEqual(shared);
    // The panel opens them with the ways that the registration gives it.
    fireEvent.click(screen.getByTestId("capi-machine-pool-open-machines"));
    fireEvent.click(within(screen.getByTestId("capi-machine-pool-bootstrap-reference")).getByRole("button"));
    fireEvent.click(within(screen.getByTestId("capi-details-issue")).getByRole("button"));
    fireEvent.click(within(screen.getByTestId("capi-machine-pool-place-cluster")).getByRole("button"));
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([
      [{ group: CORE, kind: "MachinePool", namespace: POOLS, name: POOL }],
    ]);
    expect(viewHost.openTree.mock.calls).toEqual([[POOLS, POOLS, CONFIG_NODE]]);
    expect(viewHost.openMachine.mock.calls).toEqual([[POOLS, machine]]);
    expect(viewHost.openCluster.mock.calls).toEqual([[POOLS, POOLS]]);
    panel.unmount();
    withdraw();

    const tree = inTree(view);
    const root = `node:${CORE}/Cluster/${POOLS}`;

    expect(targetsBySection(tree.container)).toEqual({
      status: [`node:${CORE}/Machine/${machine}`],
      replicas: [root],
      bootstrap: [`node:${CONFIG_NODE}`],
      infrastructure: [`node:${INFRASTRUCTURE_KIND}/${INFRASTRUCTURE}`],
    });
    expect(tree.container.querySelector("a")).toBeNull();
  });

  it("open the details of another MachinePool that a message names, from the page and from the panel, where the view read it, and show any other name as text (P14)", async () => {
    const other = `${POOL}-other`;
    const view = viewOf(WITH_MACHINES, (objects, pool) => {
      const read = structuredClone(pool);

      Object.assign(read.metadata, { name: other, uid: other });
      objects.push(read);
      pool.status.conditions.push({
        type: "PoolsSettled",
        status: "False",
        reason: "Waiting",
        message: `* MachinePools ${other}, absent: waiting\n* MachineSet ${other}: waiting`,
        lastTransitionTime: at(-60),
      });
    });

    published(sourceOf(view));
    for (const shown of [page, panelOf]) {
      const viewHost = viewHostOfMocks();
      const { unmount } = shown(view, viewHost);

      await settle();

      const conditions = screen.getByTestId(SECTIONS.conditions);

      expect(targetsOf(conditions), shown.name).toEqual([`machine-pool:${POOLS}/${other}`]);
      expect(conditions.textContent, shown.name).toContain(`* MachinePools ${other}, absent: waiting`);
      fireEvent.click(within(conditions).getByRole("button", { name: other }));
      expect(viewHost.openMachinePool.mock.calls, shown.name).toEqual([[POOLS, other]]);
      expect(viewHost.openTree, shown.name).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("read no KubeadmConfig in a view with stores of its own, which opens its node in the tree all the same, with no mark (P11)", async () => {
    const view = viewOf(WITH_MACHINES);
    const built = host.builtStores.length;

    serveObjects(view);
    panelOf(view, viewHostOfMocks());
    await settle();

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map((store) => store.api.kind);

    expect(kinds).toContain("MachinePool");
    expect(kinds).toContain("DevMachinePool");
    expect(kinds).not.toContain("KubeadmConfig");
    expect(targetsOf(screen.getByTestId(SECTIONS.bootstrap))).toEqual([`node:${CONFIG_NODE}`]);
    expect(screen.queryByTestId("capi-machine-pool-bootstrap-health")).toBeNull();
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
  // The pool of the fixtures, whose provider keeps Machines, as one that no topology owns.
  const free = () =>
    viewOf(WITH_MACHINES, (_objects, pool) => {
      delete pool.metadata.labels["topology.cluster.x-k8s.io/owned"];
    });

  it.each([
    ["on for one that no topology sizes", free, "on"],
    ["on for one whose topology leaves the number unset", () => stateView("twoVersions"), "on"],
    ["on for one whose number the topology sets", () => viewOf(WITH_MACHINES), "on"],
    [
      "off for one with no entry in the topology",
      () => stateView("deleting"),
      "The topology of its Cluster has no entry for it.",
    ],
  ])("ends the row Desired of the page, of the panel and of the tree: %s", async (_what, viewOfCase, says) => {
    const view = viewOfCase();
    // The panel takes the first pool that the host holds.
    const ofPanel = { ...view, held: view.held.filter(({ metadata }) => metadata.name === view.name) };

    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(ofPanel, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();
      expect(scaleSays()).toBe(says);

      const button = screen.getByRole("button", { name: `Scale MachinePool ${view.name}` });
      const row = button.closest('[data-testid="capi-machine-pool-counter-desired"] .value');

      // Nothing that is seen comes after it.
      expect([...(row?.children ?? [])].filter((element) => !element.hasAttribute("hidden")).at(-1)).toBe(button);
      unmount();
    }
  });

  it("writes the entry of the Cluster whose topology sets the number, which a paused one holds, on the page and in the tree", () => {
    const paused = viewOf(WITH_MACHINES, (objects) => {
      Object.assign(named(objects, "Cluster").metadata, { annotations: { "cluster.x-k8s.io/paused": "" } });
    });
    const held = "The topology of the Cluster is paused: the MachinePool gets the number when the pause ends.";

    for (const show of [page, inTree] as const) {
      const { unmount } = show(paused);

      expect(thenOf("9")).toContain(held);
      expect(openedAction()?.action.plan("9").writes).toEqual([
        expect.objectContaining({
          target: expect.objectContaining({ kind: "Cluster", name: POOLS }),
          label: expect.stringMatching(/^spec\.topology\.workers\.machinePools\[[^\]]+\]\.replicas$/),
        }),
      ]);
      act(() => closeAction());
      unmount();
    }
    page(viewOf(WITH_MACHINES));
    expect(thenOf("9")).not.toContain(held);
  });

  it.each([
    ["Machines where the provider keeps them", free, "8 Machines"],
    ["replicas where it keeps none", () => stateView("twoVersions"), "7 replicas"],
  ])("counts what the counters of the pool count: %s, on the page and in the tree", (_what, viewOfCase, added) => {
    const view = viewOfCase();

    for (const show of [() => page(view), () => inTree(view)]) {
      const { unmount } = show();

      expect(thenOf("9")).toContain(`The infrastructure provider adds ${added}.`);
      unmount();
    }
  });

  it("goes off once the MachinePool is not there any more", () => {
    const view = free();
    const source = sourceOf(view);
    const of = (reads: MachinePoolSource) => (
      <MachinePoolView
        source={reads}
        namespace={view.namespace}
        name={view.name}
        host={viewHostOfMocks()}
        metadata={true}
      />
    );
    const { rerender } = render(of(source));

    expect(scaleSays()).toBe("on");
    rerender(of({ ...source, machinePools: () => ({ ...source.machinePools(), items: [] }) }));
    expect(scaleSays()).toBe("The MachinePool is not there any more.");
  });
});

describe("whose reads a view of one MachinePool takes (SPEC-0010, The reads)", () => {
  // The two ways in which a page reads a kind once and does not follow it: the host, after a list over the whole cluster
  // with no global watch (SPEC-0004, P34), and the page itself, past the budget of its watches (SPEC-0004, P19).
  const OVER_THE_WHOLE_CLUSTER = { overWholeCluster: true, followed: false };
  const PAST_THE_BUDGET = { overWholeCluster: false, followed: false, pastBudget: true };

  // Whether the view shows the pool at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = published(source);
    const { unmount } = render(
      <SourcedMachinePoolView namespace={POOLS} name={POOL} host={viewHostOfMocks()} metadata={false} />,
    );

    await settle();

    const taken = screen.queryByTestId("capi-machine-pool-details-view") !== null;

    expect(screen.queryByTestId("capi-details-loading") === null).toBe(taken);
    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the MachinePools that reads its namespace, never those of another page or of another namespace", async () => {
    const view = viewOf(WITH_MACHINES);
    const source = sourceOf(view);
    const { machinePools, providerObjects, ...ofClusters } = source;

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(
      takesReadsOf(sourceOf(view, { ...source.reads, filter: { namespaces: ["default"], selectedAll: false } })),
    ).resolves.toBe(false);
    // Nor those of a page that has not read its filter yet.
    await expect(takesReadsOf(sourceOf(view, { ...source.reads, filter: undefined }))).resolves.toBe(false);
    // The page of the Clusters publishes neither member, and that of the Machines its Machines.
    await expect(takesReadsOf(ofClusters)).resolves.toBe(false);
    await expect(
      takesReadsOf({ ...ofClusters, machines: () => view.objects.machines, providerObjects } as never),
    ).resolves.toBe(false);
    expect(machinePools().items).toHaveLength(1);
  });

  it.each([
    ["MachinePool", "read over the whole cluster and not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["Cluster", "read over the whole cluster and not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["Machine", "read over the whole cluster and not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["MachineHealthCheck", "read once past the budget of the watches of the page", PAST_THE_BUDGET],
  ])("are never those of a page with its %ss %s (SPEC-0004, P19, P34)", async (kind, _words, last) => {
    const view = viewOf(WITH_MACHINES);
    const { reads } = view.objects;
    const key =
      kind === "MachinePool"
        ? view.objects.machinePools.key
        : kind === "Cluster"
          ? view.clusters.key
          : kind === "Machine"
            ? view.objects.machines.key
            : view.objects.healthChecks.key;

    if (key === undefined) throw new Error(`No store of the ${kind}s`);

    const of = reads.kinds[key];
    const notFollowed = {
      ...reads,
      kinds: { ...reads.kinds, [key]: { ...of, last: { ...of?.last, ...last } } },
    } as ReadsState;

    await expect(takesReadsOf(sourceOf(view, notFollowed))).resolves.toBe(false);
  });

  it("are taken anew for each address: the names shown and the disclosure opened on one pool are closed on the next", () => {
    const view = viewOf(WITH_MACHINES, (objects, pool) => {
      pool.status.nodeRefs = Array.from({ length: 25 }, (_, index) => ({ name: `node-${index}` }));

      const other = structuredClone(pool);

      other.metadata.name = "other";
      objects.push(other);
    });
    const of = (name: string) => (
      <SourcedMachinePoolView
        namespace={POOLS}
        name={name}
        host={viewHostOfMocks()}
        metadata={false}
        page={sourceOf(view)}
      />
    );
    const { rerender } = render(of(POOL));

    fireEvent.click(screen.getByTestId("capi-machine-pool-node-names-more"));
    fireEvent.click(screen.getByTestId("capi-machine-pool-show-provider-ids"));
    expect(screen.getAllByTestId("capi-machine-pool-node-names-entry")).toHaveLength(25);

    rerender(of("other"));
    expect(screen.getAllByTestId("capi-machine-pool-node-names-entry")).toHaveLength(20);
    expect(screen.getByTestId("capi-machine-pool-show-provider-ids").getAttribute("aria-expanded")).toBe("false");
  });
});

describe("the states of a view of one MachinePool (SPEC-0010, The states that are not the happy one)", () => {
  const of = (source: MachinePoolSource, name = POOL) => (
    <MachinePoolView source={source} namespace={POOLS} name={name} host={viewHostOfMocks()} metadata={true} />
  );

  it("keeps what it showed of a pool that is not there any more, with a line that says so, and nothing of it for another address, which its namespace, which was read, does not hold", () => {
    const view = viewOf(WITH_MACHINES);
    const source = sourceOf(view);
    const without: MachinePoolSource = {
      ...source,
      machinePools: () => ({ ...source.machinePools(), items: [] }),
      // What the read forgets once its pool is gone: the view must not compute from it again.
      providerObjects: () => new Map(),
    };
    const { rerender, container } = render(of(source));
    const shown = sharedWords(container);
    const targets = targetsBySection(container);

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(of(without));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachinePool is not there any more: what it showed is kept until the details close.",
    );
    // Nothing can be asked of it any more: its button is off, and says why (SPEC-0018, P4).
    expect(sharedWords(container)).toEqual({
      ...shown,
      [SECTIONS.replicas]: shown[SECTIONS.replicas].replace(" Scale", " ScaleThe MachinePool is not there any more."),
    });
    expect(targetsBySection(container)).toEqual(targets);

    rerender(of(without, "no-such"));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachinePool ${POOLS}/no-such is in the namespace ${POOLS}, which was read.`,
    );
    expect(screen.queryByTestId("capi-machine-pool-details-view")).toBeNull();
  });

  it("shows the spinner of the host while the MachinePools load, and says a namespace that the user may not read, with the answer of the cluster and the permission", () => {
    const source = sourceOf(viewOf(WITH_MACHINES));
    const refused = sourceOf(viewOf(WITH_MACHINES, undefined, { failures: { [`${CORE}/MachinePool`]: [FORBIDDEN] } }));
    const { rerender } = render(of({ ...source, machinePools: () => ({ key: undefined, items: [] }) }));

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    rerender(of({ ...refused, machinePools: () => ({ ...refused.machinePools(), items: [] }) }));

    const said = screen.getByTestId("capi-details-not-read");

    expect(said.textContent).toBe(
      `The namespace ${POOLS} cannot be read: you may not list its MachinePools.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on machinepools of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(said.getAttribute("role")).toBe("status");
  });

  it("shows a pool that its store holds after a refresh of the MachinePools failed, as it was last read, and says when and why in the row Freshness, until they are read again (SPEC-0004, P25, P26)", () => {
    const source = sourceOf(viewOf(WITH_MACHINES));
    const key = source.machinePools().key ?? "";
    const machines = source.objects().machines.key ?? "";
    const kinds = () =>
      [
        { key, kind: "MachinePool", noun: "MachinePools", feeds: "rows", group: CORE, resource: "machinepools" },
        { key: machines, kind: "Machine", noun: "Machines", feeds: "pool-machines", group: CORE, resource: "machines" },
      ] satisfies ReturnType<MachinePoolSource["kinds"]>;
    const holding = (holds: object, of = key): MachinePoolSource => ({
      ...source,
      kinds,
      reads: {
        ...source.reads,
        kinds: { ...source.reads.kinds, [of]: { ...source.reads.kinds[of], ...holds } } as ReadsState["kinds"],
      },
    });
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const instant = CAPTURE + 60_000;
    const { rerender, container } = render(of(holding({})));
    const shown = sharedWords(container, ["capi-details-freshness"]);

    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();

    rerender(of(holding({ refreshHold: { namespaces: [POOLS], failures: [failure], at: instant } })));

    expect(screen.getAllByTestId("capi-details-read-failure")).toHaveLength(1);
    expect(rows("status").find((row) => row.startsWith("Freshness"))).toBe(
      `Freshness: The MachinePools could not be read again, at ${new Date(instant).toISOString()}${failure.message}`,
    );
    expect(sharedWords(container, ["capi-details-freshness"])).toEqual(shown);
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();

    // Not a refresh of another namespace, nor a load, which was that of another namespace since this pool is found, nor
    // a refresh of a kind of its context, which the sections that need the kind say.
    rerender(of(holding({ refreshHold: { namespaces: ["another"], failures: [failure], at: instant } })));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
    rerender(of(holding({ loadHold: { namespaces: [POOLS, "another"], failures: [failure] } })));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
    rerender(of(holding({ refreshHold: { namespaces: [POOLS], failures: [failure], at: instant } }, machines)));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
  });

  it("says that the MachinePools of a namespace could not be read of a pool that it showed before, never that it is not there any more (SPEC-0004, P25)", () => {
    const source = sourceOf(viewOf(WITH_MACHINES));
    const key = source.machinePools().key ?? "";
    const failure = { refused: false, message: "the server was unable to return a response in the time allotted" };
    const held: MachinePoolSource = {
      ...source,
      machinePools: () => ({ key, items: [] }),
      reads: {
        ...source.reads,
        kinds: {
          ...source.reads.kinds,
          [key]: { ...source.reads.kinds[key], loadHold: { namespaces: [POOLS], failures: [failure] } },
        } as ReadsState["kinds"],
      },
    };
    const { rerender } = render(of(source));

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    rerender(of(held));

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-machine-pool-details-view")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The MachinePools of the namespace ${POOLS} could not be read${failure.message}`,
    );

    // Read again, it is shown again.
    rerender(of(source));
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
  });

  it.each([
    ["the pool", () => undefined],
    [
      "the infrastructure pool that it names",
      // Its deletion passes its threshold before anything of the pool does.
      (objects: Writable[]) => {
        named(objects, "DevMachinePool").metadata.deletionTimestamp = at(-67);
      },
    ],
  ])(
    "renders again by itself at the time at which the result of the model for %s changes, and runs no clock for a pool that is gone",
    (which, change) => {
      vi.useFakeTimers();
      vi.setSystemTime(CAPTURE);

      const view = viewOf(WITH_MACHINES, change);
      const { row, details } = detailsOf(view);
      const ofPool = row.status.changesAt ?? Number.POSITIVE_INFINITY;
      const ofInfrastructure = details.infrastructure?.reference?.result?.status.changesAt ?? Number.POSITIVE_INFINITY;
      const next = Math.min(ofPool, ofInfrastructure);
      const source = sourceOf(view);
      const index = vi.fn(source.index);
      const { rerender } = render(of({ ...source, index }));

      expect(next).toBe(which === "the pool" ? ofPool : ofInfrastructure);
      expect(ofPool).not.toBe(ofInfrastructure);
      expect(next).toBeGreaterThan(CAPTURE);
      // The tick of the view renders it too, every half minute: the time that the case waits for is on none.
      expect((next - CAPTURE) % 30_000).not.toBe(0);
      index.mockClear();
      act(() => vi.advanceTimersByTime(next - CAPTURE - 1));

      const before = index.mock.calls.length;

      act(() => vi.advanceTimersByTime(1));
      expect(index.mock.calls.length).toBeGreaterThan(before);

      rerender(of({ ...source, index, machinePools: () => ({ ...source.machinePools(), items: [] }) }));
      expect(screen.getByTestId("capi-details-gone")).toBeDefined();
      expect(vi.getTimerCount()).toBe(0);
    },
  );
});

describe("the events of a MachinePool (SPEC-0017, P1, P4, P7)", () => {
  // An event about the pool of `machine-pools`, in its namespace.
  const refused = (view: View) => ({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name: "refused", namespace: POOLS, uid: "uid-of-refused" },
    involvedObject: {
      kind: "MachinePool",
      name: POOL,
      uid: view.held.find((object) => object.kind === "MachinePool")?.metadata?.uid,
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
      const view = viewOf(WITH_MACHINES);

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

  it("change nothing that the readers of the session of the MachinePools read of the details, with the line of the newest Warning above the other sections and their own section under them (SPEC-0010, Tests)", async () => {
    const view = viewOf(WITH_MACHINES);
    const readOf = async (container: Element) => {
      const details = locatorOf(container);

      return {
        details: await readPoolDetails(details),
        status: await readPoolStatus(details),
        sections: await readPoolSections(details),
      };
    };
    const { container: withNone, unmount } = page(view);

    await settle();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();

    const read = await readOf(withNone);

    unmount();
    host.cluster.set("/api/v1/events", { items: [refused(view)], failures: [] });

    const { container } = page(view);

    await settle();
    expect(screen.getByTestId("capi-events-newest-warning").textContent).toContain("Refused");
    expect(await readOf(container)).toEqual(read);
  });

  it("are not in the panel in the details of the host, neither the section nor the line, and it reads none", async () => {
    const view = viewOf(WITH_MACHINES);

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
