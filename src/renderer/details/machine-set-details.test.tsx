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
import { machineSetDetailsOf } from "../../common/views/machine-set-details";
import { nodeDetailsOf } from "../../common/views/node-details";
import { MACHINE_SET_DETAIL_WORDS } from "../../common/views/words";
import { publishPageSource } from "../reads/cluster-source";
import { clustersKind, machineDeploymentsKind, machineSetsKind, machinesKind } from "../reads/page-stores";
import { closeAction, openedAction } from "../writes/action-state";
import { MachineSetPanel, MachineSetView, SourcedMachineSetView } from "./machine-set-details";
import { MachineSetDetailsDrawer } from "./machine-set-details-drawer";
import { ObjectDetails } from "./object-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { ClusterObject, KubeObjectData, MachineSetObject } from "../../common/status/index";
import type { ClusterTree, NodeStatus } from "../../common/views/cluster-tree";
import type { ContextIndex, ContextObjects, KindObjects, ProviderKindObjects } from "../../common/views/context";
import type { ReadsState } from "../../common/views/read-state";
import type { MachineSet } from "../api/machine-set/machine-set-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachineSetSource } from "./machine-set-details";

// The cases of SPEC-0009, "Tests", "Unit", `machine-set-details.test.tsx`: the sections of the details of a MachineSet
// from the sets of the fixtures, and from copies of them for the states that no fixture holds, each inside its error
// boundary, which a change of the MachineDeployment alone starts again too; the MachineDeployment that controls it, a
// link from the metadata, from Place, from the row Desired, from the Template and from a message, by its owner reference,
// and never by the label that the Remediation reads; the shared sections of P7 equal between the page, a view with stores
// of its own, the panel and the tree, and the targets of their links different, the count of its Machines a button to
// their list on the page and in the panel, and words in the tree (P7, P10); whose reads a view takes (P13); its
// states; its clock; and its events (SPEC-0017, P1, P4, P7). What the sections hold is the case of
// `machine-set-details.test.ts`, and the view of one object that the two kinds share has its cases in
// `machine-deployment-details.test.tsx` too.

// The function of the details, as the view imports it, which a case makes give what throws.
vi.mock("../../common/views/machine-set-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-set-details")>();

  return { ...actual, machineSetDetailsOf: vi.fn(actual.machineSetDetailsOf) };
});

const CORE = "cluster.x-k8s.io";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };

type Writable = Record<string, any>;

// A MachineSet of the fixtures with what the page read of it: its objects, their reads, and the tree of its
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

type Change = (objects: Writable[], set: Writable) => void;

function named(objects: readonly Writable[], kind: string, end = ""): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name.endsWith(end));

  if (found === undefined) throw new Error(`No ${kind} ${end} in the set`);
  return found;
}

// The MachineSet of a state whose name ends with `end`, with the change of the case, over the reads that the case
// gives.
function viewOf(state: string, change: Change = () => undefined, options: TreeSourceOptions = {}, end = ""): View {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const set = named(objects, "MachineSet", end);
  const { name: cluster, namespace } = named(objects, "Cluster").metadata;

  change(objects, set);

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
    name: set.metadata.name,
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

// The reads of the page of the MachineSets over the objects of a view, whose kinds of a provider hold no
// KubeadmConfigTemplate, which the page does not read (P12).
function sourceOf(view: View, reads: ReadsState = view.reads): MachineSetSource {
  const objects: ContextObjects = { ...view.objects, reads, clusters: view.clusters };
  const index = indexContext(objects);

  return {
    reads,
    definitions: undefined as unknown as MachineSetSource["definitions"],
    clusters: () => view.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      { ...machineSetsKind(NO_STORE), key: objects.machineSets.key ?? "" },
      { ...clustersKind(NO_STORE, "set-clusters"), key: view.clusters.key ?? "" },
      { ...machineDeploymentsKind(NO_STORE), feeds: "set-owners", key: objects.machineDeployments.key ?? "" },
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
    machineSets: () => objects.machineSets as KindObjects<MachineSetObject>,
    providerObjects: () => view.kinds,
  };
}

// The details of the extension over the list of the page, with the metadata, from the reads of the page.
function page(view: View, viewHost: ViewHost = viewHostOfMocks()) {
  return render(
    <MachineSetView
      source={sourceOf(view)}
      namespace={view.namespace}
      name={view.name}
      host={viewHost}
      metadata={true}
    />,
  );
}

// The MachineDeployment at a version, with the `uid` that it keeps from one version to the next, and its MachineSets as

// The MachineSet at a version, with the `uid` that it keeps from one version to the next, and the MachineDeployment at
// one of its own, where each reading of the set gives new identities.
function atVersion(resourceVersion: string, ofDeployment = "1"): Change {
  return (objects, set) => {
    Object.assign(set.metadata, { uid: "the-object", resourceVersion });
    Object.assign(named(objects, "MachineDeployment").metadata, {
      uid: "the-controller",
      resourceVersion: ofDeployment,
    });
  };
}

// The details of the node of the MachineSet in the tree of its Cluster.
function nodeOf(view: View, openNode: (node: string) => void = () => undefined) {
  const id = `${CORE}/MachineSet/${view.name}`;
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
      machineSet={{ index: view.context, objects: view.objects.tree?.providers }}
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
  place: "capi-machine-set-section-place",
  replicas: "capi-machine-set-section-replicas",
  versions: "capi-machine-set-section-versions",
  machines: "capi-machine-set-section-machines",
  template: "capi-machine-set-section-template",
  remediation: "capi-machine-set-section-remediation",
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
});

const ROLLING = "freelens-capi-rolling-out";
const DEPLOYMENT = `${ROLLING}-md-0-t96dp`;
const CURRENT_SET = `${DEPLOYMENT}-k525t`;
const OLD_SET = `${DEPLOYMENT}-xkg62`;
const BOOTSTRAP = `${ROLLING}-md-0-zq7j4`;
const BOOTSTRAP_NODE = `bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${BOOTSTRAP}`;
const INFRASTRUCTURE = `${ROLLING}-md-0-hcxz5`;
const DOOR = `machine-deployment:${ROLLING}/${DEPLOYMENT}`;
// The one of the fixtures that a Cluster owns, with no MachineDeployment and no label of one.
const WITHOUT_NODE = "freelens-capi-without-node";
const STAND_ALONE = `${WITHOUT_NODE}-without-node`;
// Why the button Scale of a MachineSet that a MachineDeployment controls is off.
const SET_BACK = "Its MachineDeployment sets this number back. Scale the MachineDeployment.";

// The view of the MachineSet that the rollout of `rolling-out` makes the current one.
function currentView(change?: Change, options?: TreeSourceOptions): View {
  return viewOf("rolling-out", change, options, CURRENT_SET);
}

// The address of the details of the host of an object of the infrastructure provider.
function hostAddress(kind: string, namespace: string, name: string): string {
  return `?kube-details=${encodeURIComponent(`/apis/test/${kind}/${namespace}/${name}`)}`;
}

// What the controls of a section open.
function targetsIn(section: keyof typeof SECTIONS): string[] {
  return targetsOf(screen.getByTestId(SECTIONS[section]));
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

// The words of each shared section by its id, those of its tooltips among them, with the rows Topology,
// Selector and Revision, which the tree shows after the rows of the place of its node (P7).
function sharedWords(root: Element): Record<string, string> {
  const wordsById = (id: string) => {
    const element = root.querySelector(`[data-testid="${id}"]`);

    return element === null ? [] : [[id, element.textContent ?? ""]];
  };

  return Object.fromEntries([
    ...["topology", "selector", "revision"].flatMap((row) => wordsById(`capi-machine-set-place-${row}`)),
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
    (each) => each.kind === "MachineSet" && each.metadata.name === view.name,
  ) as unknown as MachineSet;

  return render(<MachineSetPanel object={object} {...viewHost} />);
}

// The details of the extension over a MachineSet of `rolling-out`, in new objects each time, as the store of the host
// replaces them, with what stands around the details.
function pageAt(view: View) {
  return (
    <>
      <MachineSetView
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

describe("the sections of the details of a MachineSet (SPEC-0009, The details)", () => {
  it("show the current MachineSet of rolling-out, every section in its order with its rows, with no Rollout, no Available and no phase", () => {
    page(currentView());

    expect(sectionIds()).toEqual(Object.values(SECTIONS));
    expect(rows("metadata").filter((row) => !row.startsWith("Annotations"))).toEqual([
      `Namespace: ${ROLLING}`,
      `Controlled By: MachineDeployment ${DEPLOYMENT}`,
    ]);
    expect(rows("status").map((row) => row.split(":")[0])).toEqual([
      "Health",
      "Rests on",
      "Tone",
      "Activities",
      "Issues",
      "Notes",
    ]);
    expect(rows("place")).toEqual([
      `Cluster: ${ROLLING}`,
      `MachineDeployment: ${DEPLOYMENT}`,
      "Topology: md-0, managed by the topology of its Cluster",
      expect.stringMatching(/^Selector: .*cluster\.x-k8s\.io\/cluster-name=freelens-capi-rolling-out/),
      "Revision: 2 Current",
    ]);
    expect(rows("replicas")).toEqual([
      "Desired: 1 Machine, set by its MachineDeployment Scale",
      "Current: 1 Machine",
      "Ready: 0 Machines",
      "Available: 0 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(rows("versions")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 1 Machine"]);
    expect(rows("machines")).toEqual(["Count: 1 Machine: 1 Unhealthy"]);
    expect(rows("template").filter((row) => !row.startsWith("Labels"))).toEqual([
      "Node deletion: not set: a Machine takes 10s when it is created",
      `Bootstrap: KubeadmConfigTemplate ${BOOTSTRAP}`,
      `Infrastructure: DevMachineTemplate ${INFRASTRUCTURE}`,
    ]);
    expect(screen.getByTestId("capi-machine-set-template-written-by").textContent).toBe(
      `Its MachineDeployment ${DEPLOYMENT} writes this template.`,
    );
    expect(screen.queryByTestId("capi-machine-set-template-change")).toBeNull();
    expect(rows("remediation")).toEqual([
      `In flight: No bound${MACHINE_SET_DETAIL_WORDS.currentRemediates(DEPLOYMENT)}`,
    ]);
    expect(rows("conditions").length).toBeGreaterThan(3);
  });

  it("show the old one with its word and that it remediates none, and say in tooltips the revision of its MachineDeployment, what a counter counts and whose Machines are counted", () => {
    page(viewOf("rolling-out", undefined, {}, OLD_SET));

    expect(rows("place").at(-1)).toBe("Revision: 1 Old");
    expect(tooltip("capi-machine-set-revision")).toBe("Its MachineDeployment is at revision 2.");
    expect(tooltip("capi-machine-set-counter-desired-value")).toBe(MACHINE_SET_DETAIL_WORDS.countsDesired);
    expect(tooltip("capi-machine-set-machine-counts")).toBe(MACHINE_SET_DETAIL_WORDS.machinesCounted);
    expect(rows("remediation")).toEqual([]);
    expect(screen.getByTestId("capi-machine-set-section-remediation").textContent).toBe(
      `Remediation${MACHINE_SET_DETAIL_WORDS.oldRemediatesNone(DEPLOYMENT)}`,
    );
  });

  it("open the Machines that it controls from their count, on the page of the Machines with that owner alone (P10)", () => {
    const viewHost = viewHostOfMocks();

    page(viewOf("rolling-out", undefined, {}, OLD_SET), viewHost);
    expect(targetsIn("machines")).toEqual([`owner:${CORE}/MachineSet/${ROLLING}/${OLD_SET}`]);
    fireEvent.click(
      within(screen.getByTestId(SECTIONS.machines)).getByRole("button", {
        name: `Open the 2 Machines of MachineSet ${OLD_SET}`,
      }),
    );
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([
      [{ group: CORE, kind: "MachineSet", namespace: ROLLING, name: OLD_SET }],
    ]);
    // A click opens that page and nothing else.
    for (const [name, opened] of Object.entries(viewHost)) {
      expect([name, opened.mock.calls.length]).toEqual([name, name === "openOwnedMachines" ? 1 : 0]);
    }
  });

  it("show one that its Cluster owns as Stand-alone with why, its Cluster a link from the metadata, its replicas set by nobody, what a change of its template does and no bound", () => {
    const viewHost = viewHostOfMocks();
    const cluster = `cluster:${WITHOUT_NODE}/${WITHOUT_NODE}`;

    page(viewOf("machine-without-node", undefined, {}, STAND_ALONE), viewHost);

    expect(rows("place")[1]).toBe("MachineDeployment: Stand-alone");
    expect(tooltip("capi-machine-set-controller")).toBe("No MachineDeployment controls it: its Cluster owns it.");
    expect(rows("replicas")[0]).toMatch(/^Desired: \d+ Machines? Scale$/);
    expect(screen.getByTestId("capi-machine-set-template-change").textContent).toBe(
      MACHINE_SET_DETAIL_WORDS.templateChange,
    );
    expect(screen.queryByTestId("capi-machine-set-template-written-by")).toBeNull();
    expect(rows("remediation")).toEqual([`In flight: No bound${MACHINE_SET_DETAIL_WORDS.standAloneRemediates}`]);
    expect(targetsIn("metadata")).toEqual([cluster]);
    expect(targetsIn("place")).toEqual([cluster]);
    expect(targetsIn("replicas")).toEqual([]);
    fireEvent.click(within(screen.getByTestId(SECTIONS.metadata)).getByRole("button", { name: WITHOUT_NODE }));
    expect(viewHost.openCluster.mock.calls).toEqual([[WITHOUT_NODE, WITHOUT_NODE]]);
  });

  it("show the MachineSet of no-status with no selector and no condition, whose section is left out, and N/A for what is not written", () => {
    page(viewOf("no-status"));

    expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((id) => id !== SECTIONS.conditions));
    expect(rows("place").map((row) => row.split(":")[0])).toEqual([
      "Cluster",
      "MachineDeployment",
      "Topology",
      "Revision",
    ]);
    expect(rows("place").at(-1)).toBe("Revision: N/A");
    expect(rows("replicas")[1]).toBe("Current: N/A, not written yet");
    expect(rows("machines")).toEqual(["Count: 0 Machines"]);
    // Left out, not failed inside its boundary.
    expect(document.querySelector(".ErrorBoundary")).toBeNull();
  });

  // The row of each section that throws as it renders, by its test id or by its name.
  it.each([
    ["metadata", "Namespace"],
    ["status", "Rests on"],
    ["place", "Revision"],
    ["replicas", "Desired"],
    ["versions", "Wanted"],
    ["machines", "capi-machine-set-machine-count"],
    ["template", "Node deletion"],
    ["remediation", "In flight"],
    ["conditions", "capi-details-condition"],
  ] as const)(
    "keep every other section when the section %s throws as it renders, the error view of the host in its place alone, and draw it again once the MachineSet has a new resourceVersion",
    (id, broken) => {
      const restore = breakRow(broken, `the ${id} broke`);
      const failed = () => screen.queryAllByText(`Error: the ${id} broke`);
      const { rerender } = render(pageAt(currentView(atVersion("1"))));

      expect(failed().map((view) => view.className)).toEqual(["ErrorBoundary"]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((each) => each !== SECTIONS[id]));

      // What made the section fail is gone: the error stays at the same version, and not at a new one.
      restore();
      rerender(pageAt(currentView(atVersion("1"))));
      expect(failed()).toHaveLength(1);
      rerender(pageAt(currentView(atVersion("2"))));
      expect(failed()).toEqual([]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS));
    },
  );
});

describe("an error in the view of one MachineSet and in its node in the tree", () => {
  // Makes the function of the details give, for the MachineSet of a name, what throws as the sections render, or throw
  // itself, until the case ends.
  function breakDetails(name: string, where: "sections" | "function"): () => void {
    const detailsOf = vi.mocked(machineSetDetailsOf);
    const real = detailsOf.getMockImplementation() as typeof machineSetDetailsOf;
    const broken = (): never => {
      throw new TypeError("the sections failed");
    };
    const restore = () => {
      detailsOf.mockImplementation(real);
    };

    quietConsole();
    onTestFinished(restore);
    detailsOf.mockImplementation((input) => {
      const { metadata } = input.row.set;

      if (metadata.name !== name) return real(input);
      return where === "function" ? broken() : Object.defineProperty({ ...real(input) }, "replicas", { get: broken });
    });
    return restore;
  }

  const failed = () => screen.queryAllByText("TypeError: the sections failed").map((view) => view.className);

  it("shows the error view of the host in the place of the view when what the sections share fails, leaves the list, and draws the view again once the MachineSet has a new resourceVersion", () => {
    const restore = breakDetails(CURRENT_SET, "sections");
    const { rerender } = render(pageAt(currentView(atVersion("1"))));

    expect(failed()).toEqual(["ErrorBoundary"]);
    expect(sectionIds(screen.getByTestId("capi-machine-set-details-view"))).toEqual([]);
    expect(screen.getByText("the list")).toBeDefined();

    // What made it fail is gone: the error stays at the same version, and not at a new one.
    restore();
    rerender(pageAt(currentView(atVersion("1"))));
    expect(failed()).toEqual(["ErrorBoundary"]);
    rerender(pageAt(currentView(atVersion("2"))));
    expect(failed()).toEqual([]);
    expect(sectionIds(screen.getByTestId("capi-machine-set-details-view"))).toEqual(Object.values(SECTIONS));
  });

  it.each(["sections", "function"] as const)(
    "keeps nothing of the error of one MachineSet for the next that the same drawer opens, with its %s failing",
    async (where) => {
      breakDetails(OLD_SET, where);

      const source = sourceOf(currentView());
      const drawer = (name: string) => (
        <MachineSetDetailsDrawer
          address={{ state: "cluster", namespace: ROLLING, name }}
          page={source}
          host={viewHostOfMocks()}
          close={vi.fn()}
          focusName={vi.fn()}
        />
      );
      const { rerender } = render(drawer(OLD_SET));

      await settle();
      expect(failed()).toEqual(["ErrorBoundary"]);
      rerender(drawer(CURRENT_SET));
      await settle();
      expect(document.querySelector(".ErrorBoundary")).toBeNull();
      expect(rows("place").at(-1)).toBe("Revision: 2 Current");
    },
  );

  it.each([
    ["place", "MachineDeployment"],
    ["replicas", "Desired"],
    ["template", "Node deletion"],
    ["remediation", "In flight"],
  ] as const)(
    "draws the section %s again once the MachineDeployment changes, at the same resourceVersion of the MachineSet",
    (id, broken) => {
      const restore = breakRow(broken, `the ${id} broke`);
      const errors = () => screen.queryAllByText(`Error: the ${id} broke`);
      const { rerender } = render(pageAt(currentView(atVersion("1", "1"))));

      expect(errors()).toHaveLength(1);
      restore();
      rerender(pageAt(currentView(atVersion("1", "1"))));
      expect(errors()).toHaveLength(1);
      rerender(pageAt(currentView(atVersion("1", "2"))));
      expect(errors()).toEqual([]);
      expect(sectionIds()).toEqual(Object.values(SECTIONS));
    },
  );

  it("draws the section Remediation again once the MachineDeployment of its label changes what it says, which is not its controller", () => {
    // Another MachineDeployment of its namespace, with the bound of the case, that its label alone names.
    const labelled = (maxInFlight: number) =>
      currentView((objects, set) => {
        atVersion("1")(objects, set);

        const other = structuredClone(named(objects, "MachineDeployment"));

        Object.assign(other.metadata, { name: "another", uid: "another", resourceVersion: "1" });
        other.spec.remediation = { maxInFlight };
        objects.push(other);
        set.metadata.labels["cluster.x-k8s.io/deployment-name"] = "another";
      });
    const restore = breakRow("In flight", "the remediation broke");
    const errors = () => screen.queryAllByText("Error: the remediation broke");
    const { rerender } = render(pageAt(labelled(1)));

    restore();
    rerender(pageAt(labelled(1)));
    expect(errors()).toHaveLength(1);
    rerender(pageAt(labelled(2)));
    expect(errors()).toEqual([]);
    expect(rows("remediation")).toEqual([
      `In flight: at most 2 remediations at once${MACHINE_SET_DETAIL_WORDS.currentRemediates("another")}`,
    ]);
    // The link stays that of the owner reference (fact 8).
    expect(rows("place")[1]).toBe(`MachineDeployment: ${DEPLOYMENT}`);
  });

  it.each([
    ["the MachineSet", atVersion("2")],
    ["its MachineDeployment", atVersion("1", "2")],
  ])(
    "shows it in the place of the rows Topology, Selector and Revision of the node in the tree alone, and draws them again once %s has a new resourceVersion",
    (_which, changed) => {
      const restore = breakRow("Revision", "the revision broke");
      const errors = () => screen.queryAllByText("Error: the revision broke");
      const { rerender } = render(nodeOf(currentView(atVersion("1"))));

      expect(errors().map((view) => view.className)).toEqual(["ErrorBoundary"]);
      expect(screen.getByTestId("capi-node-section-place")).toBeDefined();
      expect(screen.getByTestId(SECTIONS.replicas)).toBeDefined();

      restore();
      rerender(nodeOf(currentView(atVersion("1"))));
      expect(errors()).toHaveLength(1);
      rerender(nodeOf(currentView(changed)));
      expect(errors()).toEqual([]);
      expect(screen.getByTestId("capi-machine-set-place-revision")).toBeDefined();
    },
  );
});

describe("the Status section (SPEC-0009, The details; fact 7)", () => {
  it("nests under Scaling up the message of its condition, with the preflight checks that hold it", () => {
    page(viewOf("scaling-up-held"));

    const messages = screen
      .getAllByTestId("capi-details-activity-row")
      .map((row) => within(row).queryAllByTestId("capi-details-line").map(wordsOf));

    expect(messages.flat().join("\n")).toMatch(/Scaling up from \d+ to \d+ replicas is blocked because:\n\* /);
  });

  it("says of a pause that nothing of the MachineSet is reconciled meanwhile", () => {
    page(viewOf("paused"));

    expect(screen.getAllByTestId("capi-details-activity-row").map(wordsOf).join()).toContain(
      MACHINE_SET_DETAIL_WORDS.nothingReconciled,
    );
  });

  it("opens from a message the details of a MachineDeployment that the view read, on the page of its kind, and shows any other name as text (P11)", async () => {
    const view = currentView((_objects, set) => {
      set.status.conditions.push({
        type: "ScalingUp",
        status: "True",
        reason: "ScalingUp",
        lastTransitionTime: at(-10),
        message: `* MachineDeployments ${DEPLOYMENT}, absent: waiting\n* Machine ${DEPLOYMENT}: waiting`,
      });
      set.status.conditions = set.status.conditions.filter(
        (condition: Writable, index: number, all: Writable[]) =>
          condition.type !== "ScalingUp" || index === all.length - 1,
      );
    });

    published(sourceOf(view));
    for (const shown of [page, panelOf]) {
      const viewHost = viewHostOfMocks();
      const { unmount } = shown(view, viewHost);

      await settle();

      const conditions = screen.getByTestId(SECTIONS.conditions);

      expect(targetsOf(conditions), shown.name).toEqual([DOOR]);
      fireEvent.click(within(conditions).getByRole("button", { name: DEPLOYMENT }));
      expect(viewHost.openMachineDeployment.mock.calls, shown.name).toEqual([[ROLLING, DEPLOYMENT]]);
      unmount();
    }
  });
});

describe("the MachineDeployment that controls a MachineSet (SPEC-0009, P4, P8, P11; fact 5)", () => {
  it("opens from the metadata, from Place, from who sets the replicas and from the Template, each a button, and any other owner is text", () => {
    const viewHost = viewHostOfMocks();

    page(
      currentView((_objects, set) => {
        set.metadata.ownerReferences.push(
          { apiVersion: "example.io/v1", kind: "MachineDeployment", name: DEPLOYMENT, uid: "of-another-group" },
          { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachineDeployment", name: "another", uid: "another" },
          { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: DEPLOYMENT, uid: "of-another-kind" },
        );
      }),
      viewHost,
    );

    expect(targetsIn("metadata")).toEqual([DOOR]);
    expect(targetsIn("place")).toEqual([`cluster:${ROLLING}/${ROLLING}`, DOOR]);
    expect(targetsIn("replicas")).toEqual([DOOR]);
    expect(targetsIn("template")[2]).toBe(DOOR);
    for (const section of ["metadata", "place", "replicas", "template"] as const) {
      fireEvent.click(
        within(screen.getByTestId(SECTIONS[section])).getByRole("button", {
          name: new RegExp(`^(${DEPLOYMENT}|set by its MachineDeployment)$`),
        }),
      );
    }
    expect(viewHost.openMachineDeployment.mock.calls).toEqual(Array.from({ length: 4 }, () => [ROLLING, DEPLOYMENT]));
  });

  it("gives the long name its chances to break in Place and in the Template", () => {
    page(currentView());

    for (const id of ["capi-machine-set-place-machine-deployment", "capi-machine-set-template-written-by"]) {
      expect(screen.getByTestId(id).querySelectorAll("button wbr").length).toBeGreaterThan(2);
    }
  });

  it("is text with why while the view did not read it, with the answer of the cluster and the permission after a refusal, in Place, in the Template and in the Remediation", () => {
    const held =
      "The MachineDeployments of this namespace could not be read, and are held back until a load of them ends well.";
    const refusal = `${FORBIDDEN.message}Reading it takes get, list and watch on machinedeployments of cluster.x-k8s.io, in that namespace or over the whole cluster.`;

    page(currentView(undefined, { failures: { [`${CORE}/MachineDeployment`]: [FORBIDDEN] } }));

    expect(rows("place")[1]).toBe(`MachineDeployment: ${DEPLOYMENT}${refusal}`);
    expect(tooltip("capi-machine-set-controller")).toBe(`${DEPLOYMENT}${held}`);
    expect(rows("place").at(-1)).toBe("Revision: 2");
    expect(rows("replicas")[0]).toBe("Desired: 1 Machine, set by its MachineDeployment Scale");
    expect(tooltip("capi-machine-set-set-by")).toBe(held);
    expect(screen.getByTestId("capi-machine-set-template-written-by-unread").textContent).toBe(held);
    expect(rows("remediation")).toEqual([`In flight: Not read. ${held}${refusal}`]);
    for (const section of ["metadata", "replicas"] as const) expect(targetsIn(section)).toEqual([]);
    expect([...targetsIn("place"), ...targetsIn("template")]).not.toContain(DOOR);
  });

  it("shows the spinner while the MachineDeployments load, and says one that its namespace does not hold, which its Remediation takes for no bound", () => {
    page(currentView(undefined, { pending: [`${CORE}/MachineDeployment`] }));
    expect(rows("place")[1]).toBe(`MachineDeployment: ${DEPLOYMENT} (spinner)`);
    expect(rows("remediation")).toEqual(["In flight: (spinner)"]);
    cleanup();

    page(
      currentView((objects) => {
        objects.splice(objects.indexOf(named(objects, "MachineDeployment")), 1);
      }),
    );
    expect(rows("place")[1]).toBe(`MachineDeployment: ${DEPLOYMENT}`);
    expect(tooltip("capi-machine-set-controller")).toContain(`No MachineDeployment named ${DEPLOYMENT}`);
    expect(rows("remediation")).toEqual([`In flight: No bound${MACHINE_SET_DETAIL_WORDS.labelNamesNone(DEPLOYMENT)}`]);
  });

  it("says of a label with no name that it remediates none, with no bound beside it", () => {
    page(
      currentView((_objects, set) => {
        set.metadata.labels["cluster.x-k8s.io/deployment-name"] = "";
      }),
    );

    expect(rows("remediation")).toEqual([]);
    expect(screen.getByTestId("capi-machine-set-remediation-who").textContent).toBe(
      MACHINE_SET_DETAIL_WORDS.labelEmpty,
    );
  });
});

describe("the section Template (SPEC-0009, The details, 7; P11, P12)", () => {
  it("opens the KubeadmConfigTemplate at its node in the tree of the Cluster and the infrastructure template in the details of the host, and shows the names of the Machines and the deletion order", () => {
    const viewHost = viewHostOfMocks();

    page(
      currentView((_objects, set) => {
        set.spec.machineNaming = { template: "{{ .machineSet.name }}-{{ .random }}" };
        set.spec.deletion = { order: "Oldest" };
      }),
      viewHost,
    );

    expect(targetsIn("template").slice(0, 2)).toEqual([
      `node:${BOOTSTRAP_NODE}`,
      hostAddress("DevMachineTemplate", ROLLING, INFRASTRUCTURE),
    ]);
    expect(rows("template")).toEqual(
      expect.arrayContaining(["Machine names: {{ .machineSet.name }}-{{ .random }}", "Deletion order: Oldest"]),
    );
    fireEvent.click(within(screen.getByTestId("capi-machine-set-bootstrap-reference")).getByRole("button"));
    expect(viewHost.openTree.mock.calls).toEqual([[ROLLING, ROLLING, BOOTSTRAP_NODE]]);
  });
});

describe("the shared sections in the page, a view with stores of its own, the panel and the tree (SPEC-0009, P7)", () => {
  it.each([
    ["rolling-out", CURRENT_SET],
    ["rolling-out", OLD_SET],
    ["scaling-up-held", ""],
    ["remediation", ""],
    ["paused", ""],
    ["without-topology", ""],
    ["machine-without-node", STAND_ALONE],
  ])("show the MachineSet %s %s alike in the four, its rows of Place among them", async (state, end) => {
    const view = viewOf(state, undefined, {}, end);
    const ofPage = page(view);
    const words = sharedWords(ofPage.container);
    const { metadata: _metadata, ...pageTargets } = targetsBySection(ofPage.container);

    // Two rows of Place, or three with the selector, and the seven sections.
    expect(Object.keys(words).length).toBeGreaterThan(8);
    // The count of the Machines, a button here and in the panel (P10).
    expect(pageTargets.machines).toEqual([`owner:${CORE}/MachineSet/${view.namespace}/${view.name}`]);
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
    expect(targetsBySection(tree.container).machines).toBeUndefined();
    expect(screen.queryByTestId(SECTIONS.place)).toBeNull();
    // The rows of Place that are the object's own, after those of the node.
    expect(
      screen
        .getByTestId("capi-node-section-place")
        .compareDocumentPosition(screen.getByTestId("capi-machine-set-place-topology")) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("open different targets: the views of the extension and the details of the host from the panel, nodes of the tree from the tree", async () => {
    const view = currentView();
    const viewHost = viewHostOfMocks();

    published(sourceOf(view));

    const panel = panelOf(view, viewHost);

    await settle();
    expect(targetsBySection(panel.container)).toEqual({
      place: [`cluster:${ROLLING}/${ROLLING}`, DOOR],
      replicas: [DOOR],
      machines: [`owner:${CORE}/MachineSet/${ROLLING}/${CURRENT_SET}`],
      template: [`node:${BOOTSTRAP_NODE}`, hostAddress("DevMachineTemplate", ROLLING, INFRASTRUCTURE), DOOR],
    });
    // The panel opens them with the ways that the registration gives it.
    fireEvent.click(
      within(screen.getByTestId(SECTIONS.replicas)).getByRole("button", { name: "set by its MachineDeployment" }),
    );
    expect(viewHost.openMachineDeployment.mock.calls).toEqual([[ROLLING, DEPLOYMENT]]);
    fireEvent.click(within(screen.getByTestId(SECTIONS.machines)).getByRole("button"));
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([
      [{ group: CORE, kind: "MachineSet", namespace: ROLLING, name: CURRENT_SET }],
    ]);
    panel.unmount();

    const openNode = vi.fn<(node: string) => void>();
    const node = `${CORE}/MachineDeployment/${DEPLOYMENT}`;
    const tree = inTree(view, openNode);

    expect(targetsBySection(tree.container)).toEqual({
      replicas: [`node:${node}`],
      template: [
        `node:${BOOTSTRAP_NODE}`,
        `node:infrastructure.cluster.x-k8s.io/DevMachineTemplate/${INFRASTRUCTURE}`,
        `node:${node}`,
      ],
    });
    expect(tree.container.querySelector("a")).toBeNull();
    // The count is words there (P7).
    expect(rows("machines")).toEqual(["Count: 1 Machine: 1 Unhealthy"]);
    expect(within(screen.getByTestId(SECTIONS.machines)).queryByRole("button")).toBeNull();
    fireEvent.click(
      within(screen.getByTestId(SECTIONS.replicas)).getByRole("button", { name: "set by its MachineDeployment" }),
    );
    expect(openNode.mock.calls).toEqual([[node]]);
  });

  it("count in the tree the Machines by the results of their nodes", () => {
    const view = currentView();
    const statuses = new Map(
      [...view.statuses].map(([node, result]): [string, NodeStatus] => [
        node,
        node.startsWith(`${CORE}/Machine/${CURRENT_SET}-`)
          ? {
              ...result,
              status: { ...result.status, health: { health: "Healthy", restsOn: { form: "none" }, issues: [] } },
            }
          : result,
      ]),
    );

    inTree(view);
    expect(rows("machines")).toEqual(["Count: 1 Machine: 1 Unhealthy"]);
    cleanup();
    inTree({ ...view, statuses });
    expect(rows("machines")).toEqual(["Count: 1 Machine: 1 Healthy"]);
  });

  it("show in the tree the name of a MachineDeployment that the tree does not hold as text", () => {
    const view = currentView();
    const held = [...view.statuses].filter(([node]) => node !== `${CORE}/MachineDeployment/${DEPLOYMENT}`);

    inTree({ ...view, statuses: new Map(held) });
    expect(targetsIn("replicas")).toEqual([]);
    expect(targetsIn("template")).toHaveLength(2);
    expect(screen.getByTestId("capi-machine-set-template-written-by").textContent).toContain(DEPLOYMENT);
  });

  it("read no KubeadmConfigTemplate and no MachinePool in a view with stores of its own, which opens the template in the tree all the same (P12, P13)", async () => {
    const view = currentView();
    const built = host.builtStores.length;

    serveObjects(view);
    panelOf(view, viewHostOfMocks());
    await settle();

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map((store) => store.api.kind);

    expect(kinds).toContain("MachineSet");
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

// The same view, whose tree computed one activity for the control plane of the Cluster.
function withControlPlane(view: View, name: "Provisioning" | "Upgrading"): View {
  const statuses = [...view.statuses].map(([node, result]): [string, NodeStatus] => {
    if (!node.includes("/KubeadmControlPlane/")) return [node, result];

    const activities = { state: "read", activities: [{ name }] } as unknown as NodeStatus["status"]["activities"];

    return [node, { ...result, status: { ...result.status, activities } }];
  });

  expect(statuses).not.toEqual([...view.statuses]);
  return { ...view, statuses: new Map(statuses) };
}

describe("the button Scale (SPEC-0018, P1, P2, P4)", () => {
  const alone = () => viewOf("machine-without-node", undefined, {}, STAND_ALONE);

  it.each([
    ["on for one that no MachineDeployment controls", alone, "on"],
    ["off, with the MachineDeployment to scale in its place, for one that it controls", currentView, SET_BACK],
  ])("ends the row Desired of the page, of the panel and of the tree, %s", async (_what, viewOfCase, says) => {
    const view = viewOfCase();

    published(sourceOf(view));
    for (const show of [() => page(view), () => panelOf(view, viewHostOfMocks()), () => inTree(view)]) {
      const { unmount } = show();

      await settle();

      const button = screen.getByRole("button", { name: `Scale MachineSet ${view.name}` });
      const row = button.closest('[data-testid="capi-machine-set-counter-desired"] .value');

      expect(scaleSays()).toBe(says);
      // Nothing that is seen comes after it.
      expect([...(row?.children ?? [])].filter((element) => !element.hasAttribute("hidden")).at(-1)).toBe(button);
      unmount();
    }
  });

  it("goes off once the MachineSet is not there any more", () => {
    const view = alone();
    const source = sourceOf(view);
    const of = (reads: MachineSetSource) => (
      <MachineSetView
        source={reads}
        namespace={view.namespace}
        name={view.name}
        host={viewHostOfMocks()}
        metadata={true}
      />
    );
    const { rerender } = render(of(source));

    expect(scaleSays()).toBe("on");
    rerender(of({ ...source, machineSets: () => ({ ...source.machineSets(), items: [] }) }));
    expect(scaleSays()).toBe("The MachineSet is not there any more.");
  });

  it("says in the tree alone, which reads the control plane, that new Machines can wait for it", () => {
    const view = withControlPlane(alone(), "Provisioning");
    const waits = "The control plane is provisioning: new Machines can wait until it is done.";
    const { unmount } = inTree(view);

    expect(thenOf("9")).toContain(waits);
    unmount();
    page(view);
    expect(thenOf("9")).not.toContain(waits);
    expect(thenOf("9")).not.toEqual([]);
  });
});

describe("whose reads a view of one MachineSet takes (SPEC-0009, P13)", () => {
  // Whether the view shows the object at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = published(source);
    const { unmount } = render(
      <SourcedMachineSetView namespace={ROLLING} name={CURRENT_SET} host={viewHostOfMocks()} metadata={false} />,
    );

    await settle();

    const taken = screen.queryByTestId("capi-machine-set-details-view") !== null;

    expect(screen.queryByTestId("capi-details-loading") === null).toBe(taken);
    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the MachineSets that reads its namespace, never those of the page of the MachineDeployments or of another namespace", async () => {
    const view = currentView();
    const source = sourceOf(view);
    const { machineSets: _sets, providerObjects, ...ofClusters } = source;
    const filter = { namespaces: ["default"], selectedAll: false };

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(takesReadsOf(sourceOf(view, { ...source.reads, filter }))).resolves.toBe(false);
    await expect(takesReadsOf(ofClusters)).resolves.toBe(false);
    await expect(
      takesReadsOf({
        ...ofClusters,
        machineDeployments: () => view.objects.machineDeployments,
        providerObjects,
      } as never),
    ).resolves.toBe(false);
  });

  it("are stores of its own for each MachineSet that the same panel shows, one after the other, with no page mounted", async () => {
    serveObjects(currentView());

    const panel = (name: string) => (
      <SourcedMachineSetView namespace={ROLLING} name={name} host={viewHostOfMocks()} metadata={false} />
    );
    const { rerender } = render(panel(CURRENT_SET));

    await settle();
    expect(rows("place").at(-1)).toBe("Revision: 2 Current");

    const built = host.builtStores.length;

    rerender(panel(OLD_SET));
    await settle();
    expect(rows("place").at(-1)).toBe("Revision: 1 Old");
    expect(host.builtStores.length).toBeGreaterThan(built);
  });

  // What a view holds of one object, a disclosure that the user opened among it, never passes to the next one.
  it("make a new view for each MachineSet that the same details show, one after the other, from the reads of the page", async () => {
    const page = sourceOf(currentView());
    const details = (name: string) => (
      <SourcedMachineSetView page={page} namespace={ROLLING} name={name} host={viewHostOfMocks()} metadata={false} />
    );
    const { rerender } = render(details(CURRENT_SET));

    await settle();

    const first = screen.getByTestId("capi-machine-set-details-view");

    rerender(details(CURRENT_SET));
    expect(screen.getByTestId("capi-machine-set-details-view")).toBe(first);

    rerender(details(OLD_SET));
    await settle();
    expect(rows("place").at(-1)).toBe("Revision: 1 Old");
    expect(screen.getByTestId("capi-machine-set-details-view")).not.toBe(first);
  });

  it("are those that the page hands to the details over its list, whose title names the MachineSet, and a value that names none is said as written", async () => {
    const drawer = (address: Parameters<typeof MachineSetDetailsDrawer>[0]["address"]) => (
      <MachineSetDetailsDrawer
        address={address}
        page={sourceOf(currentView())}
        host={viewHostOfMocks()}
        close={vi.fn()}
        focusName={vi.fn()}
      />
    );
    const { rerender } = render(drawer({ state: "cluster", namespace: ROLLING, name: CURRENT_SET }));

    await settle();
    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-machine-set-details-view")).toBeDefined();
    expect(screen.getByTestId("capi-machine-set-details").textContent).toContain(`MachineSet: ${CURRENT_SET}`);

    rerender(drawer({ state: "invalid", value: "nothing" }));
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no MachineSet: the value of details is "nothing", which is not <namespace>/<name>.',
    );
  });
});

describe("the states of a view of one MachineSet (SPEC-0009, The states that are not the happy one)", () => {
  const of = (source: MachineSetSource, name = OLD_SET) => (
    <MachineSetView source={source} namespace={ROLLING} name={name} host={viewHostOfMocks()} metadata={true} />
  );
  // The same reads with no MachineSet left in the namespace, and nothing of what it named.
  const withoutIt = (source: MachineSetSource): MachineSetSource => ({
    ...source,
    machineSets: () => ({ ...source.machineSets(), items: [] }),
    providerObjects: () => new Map(),
  });

  it("keeps what it showed of an old MachineSet that the end of a rollout deletes, with a line that says so, and nothing of it for another address", () => {
    const source = sourceOf(currentView());
    const { rerender, container } = render(of(source));
    const shown = sharedWords(container);

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(of(withoutIt(source)));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineSet is not there any more: what it showed is kept until the details close.",
    );
    // What it showed, but the reason of its button, which is off for another one now (SPEC-0018, P4).
    expect(sharedWords(container)).toEqual({
      ...shown,
      [SECTIONS.replicas]: shown[SECTIONS.replicas].replace(SET_BACK, "The MachineSet is not there any more."),
    });
    expect(shown[SECTIONS.replicas]).toContain(SET_BACK);

    rerender(of(withoutIt(source), "no-such"));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineSet ${ROLLING}/no-such is in the namespace ${ROLLING}, which was read.`,
    );
    expect(screen.queryByTestId("capi-machine-set-details-view")).toBeNull();
  });

  it("says that the MachineSets could not be read of one that it showed before, never that it is not there any more (SPEC-0004, P25)", () => {
    const refused = sourceOf(currentView(undefined, { failures: { [`${CORE}/MachineSet`]: [FORBIDDEN] } }));
    const { rerender } = render(of(sourceOf(currentView())));

    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
    rerender(of(withoutIt(refused)));
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toContain(FORBIDDEN.message);
  });

  it("shows the spinner of the host while the MachineSets load, and says a namespace that the user may not read, with the permission", () => {
    const source = sourceOf(currentView());
    const refused = sourceOf(currentView(undefined, { failures: { [`${CORE}/MachineSet`]: [FORBIDDEN] } }));
    const { rerender } = render(of({ ...source, machineSets: () => ({ key: undefined, items: [] }) }));

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    rerender(of(withoutIt(refused)));
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The namespace ${ROLLING} cannot be read: you may not list its MachineSets.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on machinesets of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  it("shows a MachineSet that its store holds after a refresh failed, as it was last read, and says so in the row Freshness; not a refresh of the MachineDeployments", () => {
    const source = sourceOf(currentView());
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const instant = CAPTURE + 60_000;
    const holding = (held: string): MachineSetSource => ({
      ...source,
      reads: {
        ...source.reads,
        kinds: {
          ...source.reads.kinds,
          [held]: {
            ...source.reads.kinds[held],
            refreshHold: { namespaces: [ROLLING], failures: [failure], at: instant },
          },
        } as ReadsState["kinds"],
      },
    });
    const { rerender } = render(of(holding(source.machineSets().key ?? "")));

    expect(rows("status").find((row) => row.startsWith("Freshness"))).toBe(
      `Freshness: The MachineSets could not be read again, at ${new Date(instant).toISOString()}${failure.message}`,
    );
    rerender(of(holding(source.objects().machineDeployments.key ?? "")));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
  });

  it("renders again by itself at the time at which the result of the model for a Machine of its own changes, and runs no clock for a MachineSet that is gone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    // Its deletion passes the threshold of the model before anything of the MachineSet does.
    const view = currentView((objects) => {
      const machine = objects.find(
        (object) => object.kind === "Machine" && object.metadata.ownerReferences?.[0]?.name === OLD_SET,
      );

      Object.assign(machine?.metadata ?? {}, { deletionTimestamp: at(-893) });
    });
    const changes = [...view.statuses].flatMap(([node, { status }]) =>
      node.startsWith(`${CORE}/Machine/${OLD_SET}`) && status.changesAt !== undefined ? [status.changesAt] : [],
    );
    const earliest = Math.min(...changes);
    const source = sourceOf(view);
    const index = vi.fn(source.index);
    const { rerender } = render(of({ ...source, index }));

    // The tick of the view renders it too, every half minute: the instant of the case is on none.
    expect((earliest - CAPTURE) % 30_000).not.toBe(0);
    expect(earliest).toBeLessThan(view.statuses.get(`${CORE}/MachineSet/${OLD_SET}`)?.status.changesAt ?? Infinity);
    act(() => vi.advanceTimersByTime(earliest - Date.now() - 1));
    index.mockClear();
    act(() => vi.advanceTimersByTime(1));
    expect(index).toHaveBeenCalled();

    rerender(of(withoutIt({ ...source, index })));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the events of a MachineSet (SPEC-0017, P1, P4, P7)", () => {
  // An event about the current MachineSet of `rolling-out`, in its namespace.
  const refused = (view: View) => ({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name: "refused", namespace: ROLLING, uid: "uid-of-refused" },
    involvedObject: {
      kind: "MachineSet",
      name: CURRENT_SET,
      uid: view.held.find((object) => object.metadata.name === CURRENT_SET)?.metadata.uid,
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
      const view = currentView();

      host.cluster.set("/api/v1/events", { items: [refused(view)], failures: [] });

      const { container } = rendered(view);

      await settle();

      const root = container.firstElementChild;

      expect(sectionIds(container).slice(-2)).toEqual([SECTIONS.conditions, SECTIONS.events]);
      expect(root?.lastElementChild).toBe(screen.getByTestId(SECTIONS.events));
      expect(root?.firstElementChild?.textContent).toBe("Newest warning: Refused");
    },
  );

  it("are not in the panel in the details of the host, neither the section nor the line, and it reads none", async () => {
    const view = currentView();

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
