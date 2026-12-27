// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, addOnObjects } from "../../../integration/__tests__/add-on-objects";
import { CAPTURE } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, serve, TREE_APIS } from "../../../test/host-stores";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects } from "../../../test/view-sources";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { indexContext, StatusMemo } from "../../common/views/context";
import { nodeDetailsOf } from "../../common/views/node-details";
import { publishPageSource } from "../reads/cluster-source";
import { clusterResourceSetsKind, clustersKind } from "../reads/page-stores";
import { ClusterResourceSetPanel, SourcedClusterResourceSetView } from "./cluster-resource-set-details";
import { ClusterResourceSetDetailsDrawer } from "./cluster-resource-set-details-drawer";
import { ObjectDetails } from "./object-details";

import type { Mock } from "vitest";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { ClusterResourceSetObject, KubeObjectData } from "../../common/status/index";
import type { ContextObjects, KindObjects } from "../../common/views/context";
import type { ReadsState } from "../../common/views/read-state";
import type { ClusterResourceSet } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { ClusterResourceSetSource } from "./cluster-resource-set-details";

// The cases of SPEC-0014, "Tests", "Unit", for the components of the details of a ClusterResourceSet (P4, P5, P7, P8): the
// sections and their order in the drawer, in the panel and at the node of the tree; what each control opens; the complete
// Clusters under a button; each section inside its error boundary, which a change of a Cluster or of a binding alone
// starts again; whose reads a view takes; its states; and its events (SPEC-0017, P1, P4, P7). What the sections say is
// the case of `cluster-resource-set-details.test.ts`.

const ADDONS = "addons.cluster.x-k8s.io";
const SET = `${ADDONS}/ClusterResourceSet`;
const BINDING = `${ADDONS}/ClusterResourceSetBinding`;
const CLUSTER = "cluster.x-k8s.io/Cluster";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const NAMESPACE = ADD_ON_NAMESPACE;
const ID = "capi-cluster-resource-set";
const { a, b, c } = ADD_ON_CLUSTERS;

type Writable = Record<string, any>;
type Change = (objects: Writable[]) => void;

const SECTIONS = {
  metadata: "capi-details-section-metadata",
  status: "capi-details-section-status",
  selection: "capi-details-section-selection",
  clusters: "capi-details-section-clusters",
  resources: "capi-details-section-resources",
  conditions: "capi-details-section-conditions",
  events: "capi-details-section-events",
} as const;

const SHARED = [
  SECTIONS.status,
  SECTIONS.selection,
  SECTIONS.clusters,
  SECTIONS.resources,
  SECTIONS.conditions,
] as const;

function find(objects: readonly Writable[], kind: string, name: string): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name === name);

  if (found === undefined) throw new Error(`No ${kind} ${name}`);
  return found;
}

interface View {
  readonly name: string;
  readonly held: readonly KubeObjectData[];
  readonly objects: ContextObjects;
  readonly source: ReturnType<typeof treeSourceOf>;
}

// A set of `add-on-states` with what the page read of it, with the change of the case, over the reads that it gives. Each
// object keeps its identity and its version from one reading to the next, but the ones that the case changes.
function viewOf(name: string, change: Change = () => undefined, options: TreeSourceOptions = {}): View {
  const objects = addOnObjects() as unknown as Writable[];

  for (const object of objects) {
    Object.assign(object.metadata, { uid: `${object.kind}-${object.metadata.name}`, resourceVersion: "1" });
  }
  change(objects);

  const held = hostObjects(objects as unknown as KubeObject[]) as unknown as KubeObjectData[];
  const source = treeSourceOf(held, {
    providers: READ_NO_DEPLOYMENT,
    cluster: { namespace: NAMESPACE, name: a },
    ...options,
  });
  const { tree, ...others } = source.objects;

  if (tree === undefined) throw new Error("no kinds of the add-ons");
  return {
    name,
    held,
    source,
    objects: {
      ...others,
      clusters: source.clusters,
      addOns: { sets: tree.clusterResourceSets, bindings: tree.clusterResourceSetBindings },
    },
  };
}

// The stores of the reads of a page, of which its views take the kinds alone.
const NO_STORE = undefined as never;

// The reads of the page of the ClusterResourceSets over the objects of a view.
function sourceOf(view: View, reads: ReadsState = view.objects.reads): ClusterResourceSetSource {
  const objects: ContextObjects = { ...view.objects, reads };
  const index = indexContext(objects);

  return {
    reads,
    definitions: undefined as unknown as ClusterResourceSetSource["definitions"],
    clusters: () => view.source.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      { ...clusterResourceSetsKind(NO_STORE), key: objects.addOns?.sets.key ?? "" },
      { ...clustersKind(NO_STORE, "add-on-clusters"), key: view.source.clusters.key ?? "" },
    ],
    clusterResourceSets: () => objects.addOns?.sets as KindObjects<ClusterResourceSetObject>,
    providerObjects: () => new Map(),
  };
}

function pageOf(view: View, doors: ViewHost = viewHostOfMocks(), source = sourceOf(view)) {
  return (
    <SourcedClusterResourceSetView page={source} namespace={NAMESPACE} name={view.name} host={doors} metadata={true} />
  );
}

function panelOf(view: View, doors: ViewHost = viewHostOfMocks()) {
  const object = view.held.find(
    (each) => each.kind === "ClusterResourceSet" && each.metadata.name === view.name,
  ) as unknown as ClusterResourceSet;

  return <ClusterResourceSetPanel object={object} {...doors} />;
}

// The details of the node of the set in the tree of the first Cluster.
function nodeOf(view: View, openNode: (node: string) => void = () => undefined) {
  const index = indexTree(view.source.clusters, view.source.objects);
  const outcome = buildTree(index, NAMESPACE, a);

  if (outcome.state !== "found") throw new Error("No tree");

  const memo = new StatusMemo();
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const id = `${SET}/${view.name}`;
  const node = outcome.tree.nodes.get(id);
  const status = statuses.get(id);

  if (node?.form !== "object" || status === undefined) throw new Error(`No node of ${view.name}`);
  return (
    <ObjectDetails
      details={nodeDetailsOf(outcome.tree, node, {
        status,
        conditions: memo.conditions(node.object, status.context, status.key),
        statusOf: (each) => statuses.get(each),
        context: view.source.objects,
      })}
      links={{ target: () => ({ form: "text" }), openCluster: () => undefined, openNode }}
      openNode={openNode}
    />
  );
}

const sectionIds = () =>
  [...document.querySelectorAll("[data-testid*='-section-']")].map((section) => section.getAttribute("data-testid"));

const section = (id: keyof typeof SECTIONS) => within(screen.getByTestId(SECTIONS[id]));
const clusterRows = () => [...document.querySelectorAll("[data-capi-set-cluster]")] as HTMLElement[];
const shownClusters = () => clusterRows().map((row) => row.getAttribute("data-capi-set-cluster"));

function clusterRow(name: string) {
  const row = clusterRows().find((each) => each.getAttribute("data-capi-set-cluster") === name);

  if (row === undefined) throw new Error(`No row ${name}`);
  return within(row);
}

const opensIn = (id: keyof typeof SECTIONS) =>
  [...screen.getByTestId(SECTIONS[id]).querySelectorAll("a, button[data-capi-opens]")].map((control) =>
    control.getAttribute("data-capi-opens"),
  );

const textsOf = (testId: string) => screen.queryAllByTestId(testId).map((element) => element.textContent);

// More Clusters that the label of both selects, each with a copy of the binding of the first.
function moreClusters(count: number): Change {
  return (objects) => {
    const cluster = find(objects, "Cluster", a);
    const binding = find(objects, "ClusterResourceSetBinding", a);

    for (let at = 1; at <= count; at++) {
      const name = `add-on-more-${at}`;

      objects.push(
        { ...cluster, metadata: { ...cluster.metadata, name, uid: name } },
        {
          ...binding,
          metadata: { ...binding.metadata, name, uid: `binding-${name}` },
          spec: { ...binding.spec, clusterName: name },
        },
      );
    }
  };
}

const settle = async () => {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
};

// Keeps what React writes of an error out of the console until the case ends, and gives what it wrote.
function quietConsole() {
  const written = vi.spyOn(console, "error").mockImplementation(() => undefined);

  onTestFinished(() => written.mockRestore());
  return written;
}

// Publishes the reads of a mounted page until the case ends.
function published(source: Parameters<typeof publishPageSource>[0]) {
  onTestFinished(publishPageSource(source));
}

// The cluster of the objects of a view, whose APIs the host registered, for a view that reads them with stores of its
// own.
function serveObjects(view: View) {
  serve(undefined, DEFINITIONS);
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.registerApi(api);
    host.cluster.set(api.apiBase, { items: view.held.filter((object) => object.kind === api.kind), failures: [] });
  }
}

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the sections of the details of a ClusterResourceSet (SPEC-0014, The details of a ClusterResourceSet)", () => {
  it("are in their order in the page, with the metadata first and the events last", () => {
    render(pageOf(viewOf("missing")));

    expect(sectionIds()).toEqual([SECTIONS.metadata, ...SHARED, SECTIONS.events]);
  });

  it("are the same in the panel in the details of the host, without the two, from the reads of the page", async () => {
    const view = viewOf("missing");
    const { container, unmount } = render(pageOf(view));
    const words = () => SHARED.map((id) => container.ownerDocument.querySelector(`[data-testid="${id}"]`)?.textContent);
    const ofPage = words();
    const doors = opensIn("clusters");

    unmount();
    published(sourceOf(view));
    render(panelOf(view));
    await settle();

    expect(sectionIds()).toEqual([...SHARED]);
    expect(words()).toEqual(ofPage);
    expect(opensIn("clusters")).toEqual(doors);
  });

  it("are after the place of its node in the tree, on the one Cluster of the tree", () => {
    render(nodeOf(viewOf("missing")));

    expect(sectionIds()).toEqual(["capi-node-section-metadata", "capi-node-section-place", ...SHARED, SECTIONS.events]);
    expect(shownClusters()).toEqual([a]);
    expect(textsOf(`${ID}-in-tree`)).toEqual([
      "counted in this tree alone: the page Cluster Resource Sets shows every Cluster",
    ]);
    expect(screen.queryByTestId(`${ID}-not-selected`)).toBeNull();
    expect(screen.getByTestId(SECTIONS.resources).textContent).not.toContain("applied to");
    // With no count the resource is the value of its row, where the host would draw a dash.
    expect(
      [...screen.getByTestId(SECTIONS.resources).querySelectorAll("[data-drawer-item] > .value")].map(
        ({ textContent }) => textContent,
      ),
    ).toEqual(["ConfigMap network-manifests", "ConfigMap storage-manifests"]);
  });

  it("say what it selects and how it applies it", () => {
    render(pageOf(viewOf("reconcile")));

    expect(screen.getByTestId(`${ID}-selector`).textContent).toContain("test-environment.freelens.app/add-ons=true");
    expect(screen.getByTestId(`${ID}-strategy-words`).textContent).toContain(
      "Reconcile: a resource is applied again when its content changes",
    );
  });

  it("have a row for each Cluster, with its resources under it in a row of the same table, and those not selected after it", () => {
    render(pageOf(viewOf("stale")));

    expect(shownClusters()).toEqual([c, a]);

    const row = clusterRow(c);

    expect(row.getByTestId("capi-set-cluster-reached").textContent).toBe(
      "No longer selectedIts binding keeps what was applied. Nothing removes it from the Cluster.",
    );
    expect(row.getByTestId("capi-set-cluster-applied").textContent).toBe("0 of 1");

    const lines = [...(clusterRows()[0].nextElementSibling?.querySelectorAll("[data-capi-set-resource]") ?? [])];

    expect(lines.map((line) => line.getAttribute("data-capi-set-resource"))).toEqual([
      "ConfigMap/network-manifests",
      "ConfigMap/storage-manifests",
    ]);
    expect(lines[0].textContent).toContain("ConfigMap network-manifests: in no binding of this Cluster");
    expect(screen.getByTestId(`${ID}-not-selected`).textContent).toBe("Not selected in this namespace: add-on-b");
  });

  it("have the age of each resource after its words, and N/A as the last try of a Cluster with nothing recorded", () => {
    const { unmount } = render(pageOf(viewOf("apply-failed")));
    const [line] = document.querySelectorAll('[data-capi-set-resource="ConfigMap/network-manifests"]');

    expect(line.textContent).toMatch(/ConfigMap network-manifests: not applied, last tried.* 2025-12-31T23:58:30Z/);
    unmount();
    render(pageOf(viewOf("paused")));

    expect(clusterRow(a).getByTestId("capi-set-cluster-applied").textContent).toBe(
      "Nothing recordedThe ClusterResourceSet is paused: it applies nothing until it is resumed.",
    );
    expect(clusterRow(a).getByTestId("capi-set-cluster-last-try").textContent).toBe("N/A");
  });

  it("have the resources as text, with no link, each with the Clusters that have it", () => {
    render(pageOf(viewOf("missing")));

    const resources = [...document.querySelectorAll("[data-capi-set-names]")];

    expect(resources.map((each) => each.getAttribute("data-capi-set-names"))).toEqual([
      "ConfigMap/network-manifests",
      "ConfigMap/storage-manifests",
    ]);
    expect(resources[1].textContent).toContain("applied to 0 of 2 Clusters");
    expect(section("resources").queryAllByRole("button")).toEqual([]);
    expect(section("resources").queryAllByRole("link")).toEqual([]);
  });

  it("have, in the Status, one line that counts the issues, and the last failure with its age and where its error is", () => {
    const { unmount } = render(pageOf(viewOf("missing")));

    expect(screen.getByTestId("capi-details-issues-counted").textContent).toContain(
      "2 resources missing or not applied in 2 Clusters",
    );
    // In the place of a line for each, which the row Issues would have.
    expect(screen.queryByTestId("capi-details-issues")).toBeNull();
    expect(screen.queryByTestId("capi-details-last-failure")).toBeNull();
    unmount();
    render(pageOf(viewOf("wrong-type")));

    const failure = screen.getByTestId("capi-details-last-failure").textContent;

    expect(failure).toContain("A Secret is not of the type addons.cluster.x-k8s.io/resource-set");
    expect(failure).toContain("reported 2025-12-31T23:40:00Z");
    expect(failure).toContain("The controller logs hold the error.");
  });

  it("say that a set reaches no Cluster in the place of the table", () => {
    render(pageOf(viewOf("no-selector")));

    expect(screen.getByTestId(`${ID}-none`).textContent).toBe("It reaches no Cluster");
    expect(screen.queryByTestId(`${ID}-table-box`)).toBeNull();
  });

  it("nest their elements as the browser reads them", () => {
    const written = quietConsole();

    for (const name of ["complete", "stale", "missing"]) {
      const { unmount } = render(pageOf(viewOf(name, moreClusters(4))));

      for (const button of screen.queryAllByTestId(`${ID}-complete`)) fireEvent.click(button);
      unmount();
    }
    expect(written.mock.calls).toEqual([]);
  });
});

describe("the doors of the details of a ClusterResourceSet (SPEC-0014, The details, 4)", () => {
  it("open the details of a Cluster from its name, and the node of the set in its tree beside it", () => {
    const doors = viewHostOfMocks();
    const node = `${SET}/complete`;

    render(pageOf(viewOf("complete"), doors));
    expect(opensIn("clusters")).toEqual([
      `cluster:${NAMESPACE}/${a}`,
      `node:${node}`,
      `cluster:${NAMESPACE}/${b}`,
      `node:${node}`,
    ]);

    fireEvent.click(within(clusterRow(b).getByTestId("capi-set-cluster-name")).getByRole("button"));
    expect(doors.openCluster.mock.calls).toEqual([[NAMESPACE, b]]);

    const tree = clusterRow(b).getByTestId("capi-set-cluster-tree");

    // The visible word is short: the accessible name says which tree.
    expect(tree.textContent).toBe("tree");
    expect(tree.getAttribute("aria-label")).toBe(`The node of this ClusterResourceSet in the tree of ${b}`);
    fireEvent.click(tree);
    expect(doors.openTree.mock.calls).toEqual([[NAMESPACE, b, node]]);
  });

  it("open the root of the tree from the one Cluster of the node, with no other door", () => {
    const openNode = vi.fn();

    render(nodeOf(viewOf("complete"), openNode));
    expect(opensIn("clusters")).toEqual([`node:${CLUSTER}/${a}`]);
    fireEvent.click(within(clusterRow(a).getByTestId("capi-set-cluster-name")).getByRole("button"));
    expect(openNode.mock.calls).toEqual([[`${CLUSTER}/${a}`]]);
  });

  it("are none for a Cluster of a binding that is not there, whose name is text with why", () => {
    render(
      pageOf(
        viewOf("complete", (objects) => {
          objects.splice(objects.indexOf(find(objects, "Cluster", a)), 1);
        }),
      ),
    );

    expect(opensIn("clusters")).toEqual([`cluster:${NAMESPACE}/${b}`, `node:${SET}/complete`]);
    expect(clusterRow(a).queryAllByRole("button")).toEqual([]);
    expect(clusterRow(a).getByTestId("capi-set-cluster-name").textContent).toContain(a);
    expect(clusterRow(a).getByTestId("capi-set-cluster-reached").textContent).toBe("Not found");
  });
});

describe("the complete Clusters of a ClusterResourceSet (SPEC-0014, P5)", () => {
  it("are under a button that opens a table of theirs, where they are more than five", () => {
    render(pageOf(viewOf("complete", moreClusters(4))));

    const button = screen.getByTestId(`${ID}-complete`);

    // A button of the browser, which Enter and Space press, in the order of Tab.
    expect(button.tagName).toBe("BUTTON");
    expect(button.getAttribute("type")).toBe("button");
    expect(button.tabIndex).toBe(0);
    expect(button.textContent).toBe("6 Clusters with every resource applied");
    expect(button.getAttribute("aria-expanded")).toBe("false");
    expect(shownClusters()).toEqual([]);

    button.focus();
    fireEvent.click(button);
    expect(button.getAttribute("aria-expanded")).toBe("true");
    expect(document.activeElement).toBe(button);
    expect(shownClusters()).toHaveLength(6);
    expect(screen.getByTestId(`${ID}-table-box`).getAttribute("aria-label")).toBe(
      "6 Clusters with every resource applied",
    );
    fireEvent.click(button);
    expect(shownClusters()).toEqual([]);
  });

  it("leave the others in their table", () => {
    render(pageOf(viewOf("apply-failed", moreClusters(5))));

    expect(shownClusters()).toEqual([b]);
    expect(screen.getByTestId(`${ID}-complete`).textContent).toBe("6 Clusters with every resource applied");
  });
});

describe("an error in a section of the details of a ClusterResourceSet", () => {
  // Makes a component of the host throw as it renders the props of a case, until the function that it gives is called or
  // the case ends.
  function breakPart(part: "Table" | "DrawerItem", isBroken: (props: Record<string, unknown>) => boolean): () => void {
    const component = Renderer.Component[part] as unknown as Mock<(props: Record<string, unknown>) => unknown>;
    const draw = component.getMockImplementation();
    const restore = () => {
      if (draw !== undefined) component.mockImplementation(draw);
    };

    quietConsole();
    onTestFinished(restore);
    component.mockImplementation((props: Record<string, unknown>) => {
      if (isBroken(props)) throw new Error("the section broke");
      return draw?.(props) ?? null;
    });
    return restore;
  }

  const TABLE = () => breakPart("Table", () => true);
  // The row of a resource, by its number of Clusters.
  const RESOURCE = () =>
    breakPart("DrawerItem", ({ children }) => typeof children === "string" && children.startsWith("applied to"));
  const row = (broken: string) => () =>
    breakPart("DrawerItem", (props) => props.name === broken || props["data-testid"] === broken);

  // A change of a Cluster, or of a binding, while the set keeps its version.
  const unlabel: Change = (objects) => {
    Object.assign(find(objects, "Cluster", b).metadata, { labels: {}, resourceVersion: "2" });
  };
  const forget: Change = (objects) => {
    const binding = find(objects, "ClusterResourceSetBinding", b);

    binding.metadata.resourceVersion = "2";
    binding.spec.bindings = [];
  };
  const edit: Change = (objects) => {
    find(objects, "ClusterResourceSet", "missing").metadata.resourceVersion = "2";
  };

  it.each<[string, keyof typeof SECTIONS, () => () => void, Change]>([
    ["a Cluster", "clusters", TABLE, unlabel],
    ["a binding", "clusters", TABLE, forget],
    ["a binding", "resources", RESOURCE, forget],
    ["the set", "selection", row("Selector"), edit],
    ["the set", "conditions", row("capi-details-condition"), edit],
  ])("draws again once %s changes the section %s, alone in its error", (_what, id, breaks, change) => {
    const restore = breaks();
    const errors = () => screen.queryAllByText("Error: the section broke");
    const { rerender } = render(pageOf(viewOf("missing")));

    expect(errors()).toHaveLength(1);
    expect(sectionIds()).toEqual(
      [SECTIONS.metadata, ...SHARED, SECTIONS.events].filter((each) => each !== SECTIONS[id]),
    );
    restore();
    rerender(pageOf(viewOf("missing")));
    expect(errors()).toHaveLength(1);
    rerender(pageOf(viewOf("missing", change)));
    expect(errors()).toEqual([]);
    expect(sectionIds()).toContain(SECTIONS[id]);
  });
});

describe("whose reads a view of one ClusterResourceSet takes (SPEC-0014, P4)", () => {
  // Whether the panel shows the set at once, from the reads that a page publishes, or waits for stores of its own, which
  // no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = publishPageSource(source);
    const { unmount } = render(panelOf(viewOf("complete")));

    await settle();

    const taken = screen.queryByTestId(`${ID}-details-view`) !== null;

    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the ClusterResourceSets that reads its namespace, never those of the page of the Clusters or of another namespace", async () => {
    const source = sourceOf(viewOf("complete"));
    const { clusterResourceSets: _sets, ...ofClusters } = source;
    const filter = { namespaces: ["default"], selectedAll: false };

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(takesReadsOf(ofClusters as never)).resolves.toBe(false);
    await expect(takesReadsOf(sourceOf(viewOf("complete"), { ...source.reads, filter } as ReadsState))).resolves.toBe(
      false,
    );
  });

  it("are stores of its own with no page mounted, of the sets, of their bindings and of the Clusters, and of no other kind (Safety)", async () => {
    const view = viewOf("missing");

    serveObjects(view);

    const built = host.builtStores.length;

    render(panelOf(view));
    await settle();

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map((store) => store.api.kind);

    expect(shownClusters()).toEqual([a, b]);
    expect(textsOf("capi-set-cluster-applied")).toEqual(["1 of 2", "1 of 2"]);
    // The Deployments and the CoreProviders are the read of the providers of the frame (SPEC-0006, P20).
    expect([...new Set(kinds)].filter((kind) => !["Deployment", "CoreProvider"].includes(kind)).sort()).toEqual([
      "Cluster",
      "ClusterResourceSet",
      "ClusterResourceSetBinding",
    ]);
  });

  it("give a set the Clusters that it reaches also when a Cluster has its name", async () => {
    const view = viewOf(a, (objects) => {
      find(objects, "ClusterResourceSet", "paused").metadata.name = a;
    });

    serveObjects(view);
    render(panelOf(view));
    await settle();

    expect(shownClusters()).toEqual([a]);
    expect(screen.getByTestId(`${ID}-not-selected`).textContent).toBe(
      "Not selected in this namespace: add-on-b and add-on-c",
    );
  });
});

describe("the states of a view of one ClusterResourceSet (SPEC-0014, The states that are not the happy one)", () => {
  it("keeps what it showed of a set that is not there any more, with a line that says so, and nothing of it for another", () => {
    const view = viewOf("missing");
    const { rerender } = render(pageOf(view));
    const gone = viewOf("missing", (objects) => {
      objects.splice(objects.indexOf(find(objects, "ClusterResourceSet", "missing")), 1);
    });

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(pageOf(gone));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This ClusterResourceSet is not there any more: what it showed is kept until the details close.",
    );
    expect(shownClusters()).toEqual([a, b]);

    rerender(pageOf({ ...gone, name: "no-such" }));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No ClusterResourceSet ${NAMESPACE}/no-such is in the namespace ${NAMESPACE}, which was read.`,
    );
  });

  it("says a namespace whose sets the user may not read, with the permission", () => {
    const refused = viewOf(
      "missing",
      (objects) => {
        objects.splice(0, objects.length, ...objects.filter(({ kind }) => kind !== "ClusterResourceSet"));
      },
      { failures: { [SET]: [FORBIDDEN] } },
    );

    render(pageOf(refused));
    expect(screen.queryByTestId(`${ID}-details-view`)).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The namespace ${NAMESPACE} cannot be read: you may not list its ClusterResourceSets.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on clusterresourcesets of addons.cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  it("shows the spinner in the place of the table while the bindings load, and the resources with no number", () => {
    render(pageOf(viewOf("missing", undefined, { pending: [BINDING] })));

    expect(section("clusters").getByTestId("capi-details-spinner")).toBeDefined();
    expect(shownClusters()).toEqual([]);
    expect(screen.getByTestId(SECTIONS.resources).textContent).not.toContain("applied to");
  });

  it("says of the bindings that the user may not read that they are not read, with the permission, over the Clusters that it reaches", () => {
    render(pageOf(viewOf("missing", undefined, { failures: { [BINDING]: [FORBIDDEN] } })));

    expect(textsOf(`${ID}-unread`)).toHaveLength(1);
    expect(textsOf(`${ID}-unread`)[0]).toMatch(/^ClusterResourceSetBindings: .*clusterresourcesetbindings/);
    expect(shownClusters()).toEqual([a, b]);
    expect(clusterRow(a).getByTestId("capi-set-cluster-applied").textContent).toContain("not read");
  });
});

describe("the drawer of a ClusterResourceSet", () => {
  it("shows another set of the page in the same drawer, by its address, with nothing of the first", async () => {
    const source = sourceOf(viewOf("missing"));
    const drawer = (name: string) => (
      <ClusterResourceSetDetailsDrawer
        address={{ state: "cluster", namespace: NAMESPACE, name }}
        page={source}
        host={viewHostOfMocks()}
        close={vi.fn()}
        focusName={vi.fn()}
      />
    );
    const { rerender } = render(drawer("missing"));

    await settle();
    expect(shownClusters()).toEqual([a, b]);
    rerender(drawer("wrong-type"));
    await settle();
    expect(shownClusters()).toEqual([a]);
    expect(screen.getByTestId(`${ID}-details`).textContent).toContain("ClusterResourceSet: wrong-type");
    expect(Common.logger.error).not.toHaveBeenCalled();
  });
});

describe("the events of a ClusterResourceSet (SPEC-0017, P1, P4, P7)", () => {
  it("are not in the panel in the details of the host, which reads none", async () => {
    const view = viewOf("missing");

    published(sourceOf(view));

    const built = host.builtStores.length;

    render(panelOf(view));
    await settle();

    expect(sectionIds()).toContain(SECTIONS.conditions);
    expect(screen.queryByTestId(SECTIONS.events)).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });
});
