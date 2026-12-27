// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, serve, TREE_APIS } from "../../../test/host-stores";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects } from "../../../test/view-sources";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { healthCheckRowOf, indexContext, StatusMemo } from "../../common/views/context";
import { machineHealthCheckDetailsOf } from "../../common/views/health-check-details";
import { nodeDetailsOf } from "../../common/views/node-details";
import { HEALTH_CHECK_DETAIL_WORDS, HEALTH_CHECK_WORDS } from "../../common/views/words";
import { publishPageSource } from "../reads/cluster-source";
import { clustersKind, machineHealthChecksKind, machinesKind } from "../reads/page-stores";
import styles from "./cluster-details.module.scss";
import { MachineHealthCheckPanel, SourcedMachineHealthCheckView } from "./machine-health-check-details";
import { MachineHealthCheckDetailsDrawer } from "./machine-health-check-details-drawer";
import { ObjectDetails } from "./object-details";
import { permissionSentence } from "./reference-sections";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { ClusterObject, KubeObjectData, MachineHealthCheckObject } from "../../common/status/index";
import type { ClusterTree, NodeStatus } from "../../common/views/cluster-tree";
import type { ContextIndex, ContextObjects, KindObjects } from "../../common/views/context";
import type { ReadsState } from "../../common/views/read-state";
import type { MachineHealthCheck } from "../api/machine-health-check/machine-health-check-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { MachineHealthCheckSource } from "./machine-health-check-details";

// The cases of SPEC-0013, "Tests", "Unit", for the details of a MachineHealthCheck: the sections of P6 and their order
// from the sets of the fixtures, and from copies of them for the states that no fixture holds; each inside its error
// boundary, which a change of a Machine or of the Cluster alone starts again too; the sections equal between the page, a
// view with stores of its own, the panel and the tree, and the targets of their links different; its states; its clock;
// and its events (SPEC-0017, P1, P4, P7). What the sections hold is the case of `health-check-details.test.ts`, and the
// view of one object that the kinds share has its cases in `machine-set-details.test.tsx` too.

// The function of the details, as the view imports it, which a case makes give what throws.
vi.mock("../../common/views/health-check-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/health-check-details")>();

  return { ...actual, machineHealthCheckDetailsOf: vi.fn(actual.machineHealthCheckDetailsOf) };
});

const CORE = "cluster.x-k8s.io";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const WORDS = HEALTH_CHECK_DETAIL_WORDS;
const ID = "capi-machine-health-check";

const CHECKS = "freelens-capi-health-check-states";
const WORKERS = `${CHECKS}-workers`;
const UNHEALTHY = `${WORKERS}-c7fpx`;

type Writable = Record<string, any>;

// A MachineHealthCheck of the fixtures with what the page read of it: its objects, their reads, and the tree of its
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
}

type Change = (objects: Writable[], check: Writable) => void;

function named(objects: readonly Writable[], kind: string, end = ""): Writable {
  const found = objects.find((object) => object.kind === kind && object.metadata.name.endsWith(end));

  if (found === undefined) throw new Error(`No ${kind} ${end} in the set`);
  return found;
}

// The first check of a state whose name ends with `end`, with the change of the case, over the reads that the case gives.
function viewOf(state: string, end = "", change: Change = () => undefined, options: TreeSourceOptions = {}): View {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const check = named(objects, "MachineHealthCheck", end);
  const { name: cluster, namespace } = named(objects, "Cluster").metadata;

  change(objects, check);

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

  return {
    namespace,
    name: check.metadata.name,
    held,
    tree,
    statuses: outcome.state === "found" ? evaluateTree(tree, index, CAPTURE, memo) : new Map(),
    memo,
    clusters: source.clusters,
    objects: source.objects,
    context: index.context,
  };
}

// A check of `health-check-states`.
function checkView(name: string, change?: Change, options?: TreeSourceOptions): View {
  return viewOf("health-check-states", name, change, options);
}

// The check and its Cluster with an identity and a version of their own, which they keep from one reading of the set to the
// next, where each gives new ones, and then the change of the case.
function versioned(change: Change = () => undefined): Change {
  return (objects, check) => {
    Object.assign(check.metadata, { uid: "the-check", resourceVersion: "1" });
    Object.assign(named(objects, "Cluster").metadata, { uid: "the-cluster", resourceVersion: "1" });
    change(objects, check);
  };
}

// The stores of the reads of a page, of which its views take the kinds alone.
const NO_STORE = undefined as never;

// The reads of the page of the MachineHealthChecks over the objects of a view.
function sourceOf(view: View, reads: ReadsState = view.objects.reads): MachineHealthCheckSource {
  const objects: ContextObjects = { ...view.objects, reads, clusters: view.clusters };
  const index = indexContext(objects);

  return {
    reads,
    definitions: undefined as unknown as MachineHealthCheckSource["definitions"],
    clusters: () => view.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      { ...machineHealthChecksKind(NO_STORE), key: objects.healthChecks.key ?? "" },
      { ...clustersKind(NO_STORE, "check-clusters"), key: view.clusters.key ?? "" },
      { ...machinesKind(NO_STORE), feeds: "check-machines", key: objects.machines.key ?? "" },
    ],
    healthChecks: () => objects.healthChecks as KindObjects<MachineHealthCheckObject>,
    providerObjects: () => new Map(),
  };
}

// The details of the extension over the list of the page, with the metadata, from the reads of the page.
function pageOf(source: MachineHealthCheckSource, { namespace, name }: View, viewHost: ViewHost = viewHostOfMocks()) {
  return (
    <SourcedMachineHealthCheckView page={source} namespace={namespace} name={name} host={viewHost} metadata={true} />
  );
}

function page(view: View, viewHost?: ViewHost) {
  return render(pageOf(sourceOf(view), view, viewHost));
}

// The details of the node of the check in the tree of its Cluster.
function nodeOf(view: View, openNode: (node: string) => void = () => undefined) {
  const id = `${CORE}/MachineHealthCheck/${view.name}`;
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
      healthCheck={{ index: view.context, objects: view.objects.tree?.providers }}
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
  place: `${ID}-section-place`,
  targets: `${ID}-section-targets`,
  unhealthy: `${ID}-section-unhealthy`,
  remediation: `${ID}-section-remediation`,
  checks: `${ID}-section-checks`,
  conditions: "capi-details-section-conditions",
  events: "capi-details-section-events",
} as const;

function sectionIds(root: Element = document.body): (string | null)[] {
  return [...root.querySelectorAll("[data-testid*='-section-']")].map((section) => section.getAttribute("data-testid"));
}

function rows(section: keyof typeof SECTIONS): string[] {
  return rowsOf(screen.getByTestId(SECTIONS[section]));
}

// The words of the row of a name in a section; undefined with no such row.
function rowOf(section: keyof typeof SECTIONS, name: string): string | undefined {
  return rows(section)
    .find((row) => row.startsWith(`${name}: `))
    ?.slice(name.length + 2);
}

// The words of each element of a test id.
function wordsById(testId: string): string[] {
  return screen.queryAllByTestId(`${ID}-${testId}`).map(wordsOf);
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

// The words of each shared section by its id, those of its tooltips among them, with the rows Topology and Set by, which
// the tree shows after the rows of the place of its node; without the names under Watched, which the tree alone gives for
// every target.
function sharedWords(root: Element): Record<string, string> {
  const wordsOfId = (id: string) => {
    const element = root.querySelector(`[data-testid="${id}"]`)?.cloneNode(true) as Element | undefined;

    for (const name of element?.querySelectorAll(
      `[data-testid="${ID}-target"], [data-testid="${ID}-target-missing"]`,
    ) ?? []) {
      name.remove();
    }
    return element === undefined ? [] : [[id, element.textContent ?? ""]];
  };

  return Object.fromEntries([
    ...["topology", "set-by"].flatMap((row) => wordsOfId(`${ID}-place-${row}`)),
    // Nor the events, which the details that hold the sections draw after them (SPEC-0017, P1).
    ...Object.values(SECTIONS)
      .filter((id) => id !== SECTIONS.metadata && id !== SECTIONS.place && id !== SECTIONS.events)
      .flatMap(wordsOfId),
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
  serve(undefined, DEFINITIONS);
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.registerApi(api);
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
function panelOf(view: View, viewHost: ViewHost = viewHostOfMocks()) {
  const object = view.held.find(
    (each) => each.kind === "MachineHealthCheck" && each.metadata.name === view.name,
  ) as unknown as MachineHealthCheck;

  return render(<MachineHealthCheckPanel object={object} {...viewHost} />);
}

// Makes a Machine healthy, by the verdict of the checks that watch it.
function heal(objects: Writable[], end: string) {
  const verdict = named(objects, "Machine", end).status.conditions.find(
    ({ type }: Writable) => type === "HealthCheckSucceeded",
  );

  Object.assign(verdict, { status: "True", reason: "HealthCheckSucceeded", message: "" });
}

describe("the sections of the details of a MachineHealthCheck (SPEC-0013, P6)", () => {
  it.each([
    "above-the-limit",
    "at-the-bound",
    "below-the-range",
    "range-reversed",
    "no-owner",
    "external",
    "own-pause",
    "no-targets",
    "not-shown",
  ])("show every section of %s in its order, the metadata first and the events last", (name) => {
    page(checkView(name));
    expect(sectionIds()).toEqual(Object.values(SECTIONS));
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("show of at-the-bound what it watches, what can be next, what it skips, its unhealthy target and why its remediation is at the bound", () => {
    page(checkView("at-the-bound"));

    expect(rows("status").join()).toContain("1 of 3 targets healthy");
    expect(rows("place")).toEqual([`Cluster: ${CHECKS}`, "Topology: Not managed by a topology"]);
    expect(rowOf("targets", "Watched")).toBe("3 Machines");
    expect(rowOf("targets", "Healthy")).toBe("1");
    expect(rowOf("targets", "Unhealthy")).toBe("1");
    expect(rowOf("targets", "Waiting")).toBe("1");
    expect(screen.getByTestId(`${ID}-waiting`).textContent).toContain(WORDS.waitingNote);
    expect(wordsById("next-target")).toHaveLength(1);
    expect(wordsById("next-target")[0]).toMatch(new RegExp(`^${WORKERS}-g5rnd, not before .+: NodeReady False$`));
    expect(wordsById("next-note")).toEqual([WORDS.nodeConditionsNotShown]);
    expect(wordsById("skipped-machine")).toEqual([`${WORKERS}-h8wqj, cluster.x-k8s.io/skip-remediation`]);
    expect(rowOf("targets", "Not yet in")).toBeUndefined();
    expect(rowOf("targets", "Selector")).toBe("health-check=at-the-bound");

    expect(rows("unhealthy")).toHaveLength(1);
    expect(rows("unhealthy")[0]).toMatch(new RegExp(`^${UNHEALTHY}: UnhealthyNode`));
    expect(wordsById("target-remediation")[0]).toContain(WORDS.byItsOwner);
    expect(wordsById("target-request")).toEqual([]);
    expect(wordsById("also-watched-by")).toEqual(["also watched by external"]);

    expect(rowOf("remediation", "Remediation")).toBe("Allowed");
    expect(rowOf("remediation", "Trigger")).toBe("at most 2 not healthy, now 2 of 3 not healthy");
    expect(rowOf("remediation", "Allowed now")).toBe(WORDS.noneAllowed);
    expect(rowOf("remediation", "By")).toBe(WORDS.byOwners);
    expect(rowOf("remediation", "Held back")).toBeUndefined();

    expect(rows("checks")).toEqual([
      "Node startup timeout: 10m",
      "Machine conditions: NodeReady False for more than 5m",
      "Node conditions: Ready Unknown for more than 5mReady False for more than 5m",
    ]);
    expect(wordsById("always")).toEqual([WORDS.always]);
  });

  it("show of external the template and the request as text, with no link to either, and what it did not ask yet", () => {
    page(checkView("external"));

    expect(rowOf("remediation", "By")).toBe(WORDS.byExternal("ExampleRemediationTemplate", "external"));
    expect(wordsById("target-request")).toEqual([`Request: ExampleRemediation ${UNHEALTHY}`]);
    expect(wordsById("held-cause")).toEqual([WORDS.notAsked(1)]);
    expect(targetsOf(screen.getByTestId(SECTIONS.remediation))).toEqual([]);
    expect(within(screen.getByTestId(`${ID}-target-request`)).queryByRole("button")).toBeNull();
    expect(within(screen.getByTestId(`${ID}-target-request`)).queryByRole("link")).toBeNull();
  });

  it("let the words of By and of a request, which hold names of any length, take the lines that they need", () => {
    page(checkView("external"));

    // The host cuts a text with its tooltip at the end of its line.
    for (const words of ["by-words", "target-request-words"]) {
      expect(screen.getByTestId(`${ID}-${words}`).parentElement?.className).toBe(styles.whole);
    }
  });

  it("say that no target is unhealthy, and why remediation is not allowed below the range", () => {
    page(checkView("below-the-range"));

    expect(wordsById("none-unhealthy")).toEqual([WORDS.noneUnhealthy]);
    expect(wordsById("unhealthy-target")).toEqual([]);
    expect(rowOf("remediation", "Remediation")).toMatch(/^Not allowed/);
    expect(rowOf("remediation", "Allowed now")).toBeUndefined();
    expect(wordsById("held-cause")).toEqual(["0 of 1 targets are not healthy, below the range"]);
  });

  it("say of range-reversed that no verdict is written, and never that no target is unhealthy (F6)", () => {
    page(checkView("range-reversed"));

    expect(rowOf("targets", "Unhealthy")).toBe("N/A");
    expect(screen.getByTestId(`${ID}-unhealthy`).textContent).toContain(HEALTH_CHECK_WORDS.noVerdict);
    expect(wordsById("none-unhealthy")).toEqual([WORDS.noVerdict]);
  });

  it("say of no-targets that it has none, with no door", () => {
    page(checkView("no-targets"));

    expect(rowOf("targets", "Watched")).toBe("No targets");
    expect(targetsOf(screen.getByTestId(SECTIONS.targets))).toEqual([]);
  });

  it("show nothing that a user wrote freely in not-shown, neither in a row nor in a tooltip (P7)", () => {
    const { container, unmount } = page(checkView("not-shown"));

    expect(rowOf("checks", "Node conditions")).toBe(
      WORDS.forMoreThan(WORDS.notShown("a condition type"), WORDS.notShown("a condition status"), "5m"),
    );
    expect(rowOf("remediation", "Trigger")).toContain(WORDS.notShown("a number or a percentage"));
    expect(container.innerHTML).not.toContain("never-shown");
    unmount();
    expect(inTree(checkView("not-shown")).container.innerHTML).not.toContain("never-shown");
  });

  it("leave out Unhealthy targets and Conditions while the status is not written, and keep what the spec says", () => {
    page(
      checkView("at-the-bound", (_objects, check) => {
        delete check.status;
      }),
    );

    expect(sectionIds()).toEqual(
      Object.values(SECTIONS).filter((id) => id !== SECTIONS.unhealthy && id !== SECTIONS.conditions),
    );
    for (const name of ["Watched", "Healthy", "Unhealthy"]) expect(rowOf("targets", name)).toBe("N/A");
    expect(rowOf("remediation", "Remediation")).toBe("N/A");
    expect(rowOf("remediation", "Trigger")).toBe("at most 2 not healthy");
    expect(
      targetsOf(screen.getByTestId(SECTIONS.targets)).filter((opens) => opens.startsWith("health-check:")),
    ).toEqual([]);
  });

  it("show the topology that made a check of a Cluster and where its values are set", () => {
    const view = viewOf("healthy");

    page(view);
    expect(rowOf("place", "Topology")).toMatch(/^Created by the topology of its Cluster, for its /);
    expect(rowOf("place", "Set by")).toMatch(/^The Cluster(Class|, spec\.topology\.)/);
  });

  it("name under Watched a target with no Machine, as text with why, and no other", () => {
    page(
      checkView("at-the-bound", (_objects, check) => {
        check.status.targets.push(`${CHECKS}-gone`);
      }),
    );

    expect(wordsById("target-missing")).toEqual([`${CHECKS}-gone: ${WORDS.notFound}`]);
    expect(wordsById("target")).toEqual([]);
    expect(within(screen.getByTestId(`${ID}-target-missing`)).queryByRole("button")).toBeNull();
  });

  it("give the Machines that the check did not count yet a line each", () => {
    page(
      checkView("at-the-bound", (objects) => {
        delete named(objects, "Machine", "h8wqj").metadata.annotations["cluster.x-k8s.io/skip-remediation"];
      }),
    );

    expect(rowOf("targets", "Skipped")).toBeUndefined();
    expect(wordsById("not-yet-in-machine")).toEqual([`${WORKERS}-h8wqj, ${WORDS.notYetInNote}`]);
  });
});

// A check of `no-owner` with 21 unhealthy targets, copies of its Machine.
function crowded(): View {
  return checkView("no-owner", (objects, check) => {
    const machine = named(objects, "Machine", "-alone");
    const names = [...Array(20)].map((_, index) => `${CHECKS}-copy-${String(index).padStart(2, "0")}`);

    for (const name of names) {
      objects.push({ ...structuredClone(machine), metadata: { ...structuredClone(machine.metadata), name } });
    }
    Object.assign(check.status, { targets: [machine.metadata.name, ...names], expectedMachines: 21 });
  });
}

describe("the doors of the details of a MachineHealthCheck (SPEC-0013, P12)", () => {
  it("open its targets, each Machine, each other check and its Cluster, each with its word", () => {
    const viewHost = viewHostOfMocks();

    const { container } = page(checkView("at-the-bound"), viewHost);
    const machine = (end: string) => `machine:${CHECKS}/${WORKERS}-${end}`;

    expect(screen.getByTestId(`${ID}-open-machines`).getAttribute("aria-label")).toBe(
      "Open the 3 Machines of MachineHealthCheck at-the-bound",
    );
    expect(targetsBySection(container)).toEqual({
      metadata: [`cluster:${CHECKS}/${CHECKS}`],
      place: [`cluster:${CHECKS}/${CHECKS}`],
      targets: [`health-check:${CHECKS}/at-the-bound`, machine("g5rnd"), machine("h8wqj")],
      unhealthy: [machine("c7fpx"), `machine-health-check:${CHECKS}/external`],
    });

    const opens = (value: string) => {
      const button = container.querySelector(`[data-capi-opens="${value}"]`);

      if (button === null) throw new Error(`No button opens ${value}`);
      fireEvent.click(button);
    };

    opens(`health-check:${CHECKS}/at-the-bound`);
    opens(machine("c7fpx"));
    opens(`machine-health-check:${CHECKS}/external`);
    opens(`cluster:${CHECKS}/${CHECKS}`);
    expect(viewHost.openHealthCheckMachines.mock.calls).toEqual([[CHECKS, "at-the-bound"]]);
    expect(viewHost.openMachine.mock.calls).toEqual([[CHECKS, UNHEALTHY]]);
    expect(viewHost.openMachineHealthCheck.mock.calls).toEqual([[CHECKS, "external"]]);
    expect(viewHost.openCluster.mock.calls).toEqual([[CHECKS, CHECKS]]);
    expect(viewHost.openOwnedMachines).not.toHaveBeenCalled();
  });

  it("open the details of a Machine that a message names and that the view read, and leave any other name as text (SPEC-0004, P18)", () => {
    const viewHost = viewHostOfMocks();

    page(
      checkView("at-the-bound", (_objects, check) => {
        const allowed = check.status.conditions.find(({ type }: Writable) => type === "RemediationAllowed");

        allowed.message = `* Machine ${UNHEALTHY}: waits\n* Machine ${CHECKS}-gone: waits`;
      }),
      viewHost,
    );

    const conditions = screen.getByTestId(SECTIONS.conditions);

    expect(conditions.textContent).toContain(`Machine ${CHECKS}-gone: waits`);
    expect(targetsOf(conditions)).toEqual([`machine:${CHECKS}/${UNHEALTHY}`]);
    fireEvent.click(within(conditions).getByRole("button"));
    expect(viewHost.openMachine.mock.calls).toEqual([[CHECKS, UNHEALTHY]]);
  });

  it("open the targets from how many more are unhealthy than the lines show, which is text in the tree", () => {
    const viewHost = viewHostOfMocks();
    const { unmount } = page(crowded(), viewHost);
    const more = screen.getByTestId(`${ID}-more-unhealthy`);

    expect(wordsById("unhealthy-target")).toHaveLength(20);
    expect(more.textContent).toBe("and 1 more");
    fireEvent.click(within(more).getByRole("button"));
    expect(viewHost.openHealthCheckMachines.mock.calls).toEqual([[CHECKS, "no-owner"]]);
    unmount();

    inTree(crowded());
    expect(wordsById("more-unhealthy")).toEqual(["and 1 more"]);
    expect(within(screen.getByTestId(`${ID}-more-unhealthy`)).queryByRole("button")).toBeNull();
  });
});

describe("the shared sections in the page, a view with stores of its own, the panel and the tree (SPEC-0013, P6)", () => {
  it.each([
    ["health-check-states", "above-the-limit"],
    ["health-check-states", "at-the-bound"],
    ["health-check-states", "below-the-range"],
    ["health-check-states", "range-reversed"],
    ["health-check-states", "no-owner"],
    ["health-check-states", "external"],
    ["health-check-states", "own-pause"],
    ["health-check-states", "no-targets"],
    ["health-check-states", "not-shown"],
    ["healthy", ""],
    ["remediation", ""],
    ["paused", ""],
    ["no-status", ""],
    ["provisioning", ""],
  ])("show the check %s %s alike in the four, its rows of Place among them", async (state, end) => {
    const view = viewOf(state, end);
    const ofPage = page(view);
    const words = sharedWords(ofPage.container);
    const { metadata: _metadata, ...pageTargets } = targetsBySection(ofPage.container);

    // The row Topology, and four sections at least.
    expect(Object.keys(words).length).toBeGreaterThan(4);
    ofPage.unmount();

    // The panel, from the reads of the page that is mounted, without the metadata, which the host shows above it.
    const withdraw = published(sourceOf(view));
    const panel = panelOf(view);

    await settle();
    expect(screen.queryByTestId(SECTIONS.metadata)).toBeNull();
    expect(sharedWords(panel.container)).toEqual(words);
    expect(targetsBySection(panel.container)).toEqual(pageTargets);
    panel.unmount();
    withdraw();

    // The same panel with no page mounted: its stores of its own, on the namespace of the object.
    serveObjects(view);

    const own = panelOf(view);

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
    // Every button of the tree opens a node, none a page.
    for (const opens of targetsOf(tree.container)) expect(opens).toMatch(/^node:/);
    // The rows of Place that are the check's own, after those of the node.
    expect(
      screen
        .getByTestId("capi-node-section-place")
        .compareDocumentPosition(screen.getByTestId(`${ID}-place-topology`)) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("open nodes from the tree: under Watched each target, and the other checks", () => {
    const openNode = vi.fn<(node: string) => void>();
    const machine = (end: string) => `node:${CORE}/Machine/${WORKERS}-${end}`;
    const { container } = inTree(checkView("at-the-bound"), openNode);

    expect(targetsBySection(container)).toEqual({
      targets: [machine("bk4zt"), machine("c7fpx"), machine("g5rnd"), machine("g5rnd"), machine("h8wqj")],
      unhealthy: [machine("c7fpx"), `node:${CORE}/MachineHealthCheck/external`],
    });
    expect(wordsById("target")).toEqual(["bk4zt", "c7fpx", "g5rnd"].map((end) => `${WORKERS}-${end}`));
    fireEvent.click(within(screen.getByTestId(`${ID}-also-watched-by`)).getByRole("button"));
    expect(openNode.mock.calls).toEqual([[`${CORE}/MachineHealthCheck/external`]]);
  });

  it("name in the tree as text, with why, a target that its namespace does not hold and one that the tree does not", () => {
    const view = checkView("at-the-bound", (objects, check) => {
      const machine = structuredClone(named(objects, "Machine", "bk4zt"));

      // A Machine of another Cluster now, still a target until the next pass of the check.
      Object.assign(machine.metadata, { name: `${CHECKS}-moved`, labels: {}, ownerReferences: [] });
      machine.spec.clusterName = "another";
      objects.push(machine);
      check.status.targets.push(`${CHECKS}-gone`, `${CHECKS}-moved`);
    });

    inTree(view);
    expect(wordsById("target-missing")).toEqual([
      `${CHECKS}-gone: ${WORDS.notFound}`,
      `${CHECKS}-moved: No such object is in the tree of the Cluster.`,
    ]);
    expect(targetsOf(screen.getByTestId(`${ID}-watched`))).toHaveLength(3);
  });
});

describe("an error in the view of one MachineHealthCheck and in its node in the tree", () => {
  const failed = () => screen.queryAllByText("TypeError: the sections failed").map((view) => view.className);

  it.each(["sections", "function"] as const)(
    "keeps nothing of the error of one check for the next that the same drawer opens, with its %s failing",
    async (where) => {
      const detailsOf = vi.mocked(machineHealthCheckDetailsOf);
      const real = detailsOf.getMockImplementation() as typeof machineHealthCheckDetailsOf;
      const broken = (): never => {
        throw new TypeError("the sections failed");
      };

      quietConsole();
      onTestFinished(() => {
        detailsOf.mockImplementation(real);
      });
      detailsOf.mockImplementation((input) => {
        if (input.row.check.metadata.name !== "external") return real(input);
        return where === "function" ? broken() : Object.defineProperty({ ...real(input) }, "targets", { get: broken });
      });

      const source = sourceOf(checkView("external"));
      const drawer = (name: string) => (
        <MachineHealthCheckDetailsDrawer
          address={{ state: "cluster", namespace: CHECKS, name }}
          page={source}
          host={viewHostOfMocks()}
          close={vi.fn()}
          focusName={vi.fn()}
        />
      );
      const { rerender } = render(drawer("external"));

      await settle();
      expect(failed()).toEqual(["ErrorBoundary"]);
      rerender(drawer("at-the-bound"));
      await settle();
      expect(document.querySelector(".ErrorBoundary")).toBeNull();
      expect(rowOf("targets", "Selector")).toBe("health-check=at-the-bound");
      expect(screen.getByTestId(`${ID}-details`).textContent).toContain("MachineHealthCheck: at-the-bound");
    },
  );

  const pauseCluster: Change = (objects) => {
    named(objects, "Cluster").spec.paused = true;
  };
  const newCluster: Change = (objects) => {
    named(objects, "Cluster").metadata.resourceVersion = "2";
  };

  it.each<[string, keyof typeof SECTIONS, string, Change]>([
    ["a Machine", "status", "Health", (objects) => heal(objects, "c7fpx")],
    ["the Cluster", "place", "Cluster", newCluster],
    ["a Machine", "targets", "Unhealthy", (objects) => heal(objects, "c7fpx")],
    ["a Machine", "unhealthy", `${ID}-unhealthy-target`, (objects) => heal(objects, "c7fpx")],
    ["the Cluster", "remediation", "Trigger", pauseCluster],
    [
      "the check",
      "checks",
      "Node startup timeout",
      (_objects, check) => Object.assign(check.metadata, { resourceVersion: "2" }),
    ],
    [
      "the check",
      "conditions",
      "capi-details-condition",
      (_objects, check) => Object.assign(check.metadata, { resourceVersion: "2" }),
    ],
  ])("draws again once %s changes the section %s, alone in its error", (_what, id, broken, change) => {
    const restore = breakRow(broken, `the ${id} broke`);
    const errors = () => screen.queryAllByText(`Error: the ${id} broke`);
    const shown = (changed?: Change) => {
      const view = checkView("at-the-bound", versioned(changed));

      return pageOf(sourceOf(view), view);
    };
    const { rerender } = render(shown());

    expect(errors()).toHaveLength(1);
    expect(sectionIds()).toEqual(Object.values(SECTIONS).filter((section) => section !== SECTIONS[id]));
    restore();
    rerender(shown());
    expect(errors()).toHaveLength(1);
    rerender(shown(change));
    expect(errors()).toEqual([]);
    expect(sectionIds()).toEqual(Object.values(SECTIONS));
  });

  it("shows it in the place of the rows Topology and Set by of the node in the tree alone, and draws them again once its Cluster changes", () => {
    const restore = breakRow("Topology", "the topology broke");
    const errors = () => screen.queryAllByText("Error: the topology broke");
    const { rerender } = render(nodeOf(checkView("at-the-bound", versioned())));

    expect(errors().map((view) => view.className)).toEqual(["ErrorBoundary"]);
    expect(screen.getByTestId("capi-node-section-place")).toBeDefined();
    expect(screen.getByTestId(SECTIONS.targets)).toBeDefined();
    restore();
    rerender(nodeOf(checkView("at-the-bound", versioned())));
    expect(errors()).toHaveLength(1);
    rerender(nodeOf(checkView("at-the-bound", versioned(newCluster))));
    expect(errors()).toEqual([]);
    expect(screen.getByTestId(`${ID}-place-topology`)).toBeDefined();
  });
});

describe("whose reads a view of one MachineHealthCheck takes (SPEC-0013, P13)", () => {
  // Whether the view shows the object at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = published(source);
    const { unmount } = render(
      <SourcedMachineHealthCheckView
        namespace={CHECKS}
        name="at-the-bound"
        host={viewHostOfMocks()}
        metadata={false}
      />,
    );

    await settle();

    const taken = screen.queryByTestId(`${ID}-details-view`) !== null;

    expect(screen.queryByTestId("capi-details-loading") === null).toBe(taken);
    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the MachineHealthChecks that reads its namespace, never those of another page or of another namespace", async () => {
    const source = sourceOf(checkView("at-the-bound"));
    const { healthChecks: _checks, ...ofOthers } = source;
    const filter = { namespaces: ["default"], selectedAll: false };

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(
      takesReadsOf(sourceOf(checkView("at-the-bound"), { ...source.reads, filter } as ReadsState)),
    ).resolves.toBe(false);
    await expect(takesReadsOf(ofOthers as never)).resolves.toBe(false);
  });

  it("are stores of its own with no page mounted, of the checks, the Clusters and the Machines, and of no other kind", async () => {
    const view = checkView("external");
    const built = host.builtStores.length;

    serveObjects(view);
    panelOf(view);
    await settle();

    const kinds = (host.builtStores.slice(built) as { api: { kind: string } }[]).map((store) => store.api.kind);

    expect(rowOf("targets", "Watched")).toBe("3 Machines");
    // The Deployments and the CoreProviders are the read of the providers of the frame (SPEC-0006, P20).
    expect([...new Set(kinds)].filter((kind) => !["Deployment", "CoreProvider"].includes(kind)).sort()).toEqual([
      "Cluster",
      "Machine",
      "MachineHealthCheck",
    ]);
  });
});

describe("the states of a view of one MachineHealthCheck (SPEC-0013, The states that are not the happy one)", () => {
  // The same reads with no check left in the namespace.
  const withoutIt = (source: MachineHealthCheckSource): MachineHealthCheckSource => ({
    ...source,
    healthChecks: () => ({ ...source.healthChecks(), items: [] }),
  });

  it("keeps what it showed of a check that is not there any more, with its events, with a line that says so, and nothing of it for another address", () => {
    const view = checkView("at-the-bound");
    const source = sourceOf(view);
    const { rerender, container } = render(pageOf(source, view));
    const shown = sharedWords(container);

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(pageOf(withoutIt(source), view));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineHealthCheck is not there any more: what it showed is kept until the details close.",
    );
    expect(sharedWords(container)).toEqual(shown);
    expect(screen.getByTestId(SECTIONS.events)).toBeDefined();

    rerender(pageOf(withoutIt(source), { ...view, name: "no-such" }));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineHealthCheck ${CHECKS}/no-such is in the namespace ${CHECKS}, which was read.`,
    );
    expect(screen.queryByTestId(`${ID}-details-view`)).toBeNull();
  });

  it("says a namespace whose checks the user may not read, with the permission", () => {
    const view = checkView("at-the-bound", undefined, { failures: { [`${CORE}/MachineHealthCheck`]: [FORBIDDEN] } });

    render(pageOf(withoutIt(sourceOf(view)), view));
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The namespace ${CHECKS} cannot be read: you may not list its MachineHealthChecks.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on machinehealthchecks of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  it("shows the spinner in what rests on the Machines while they load, and names no target", () => {
    const view = checkView("at-the-bound", undefined, { pending: [`${CORE}/Machine`] });

    page(view);
    for (const name of ["Unhealthy", "Waiting", "Next", "Skipped", "Not yet in"]) {
      expect(rowOf("targets", name), name).toBe("(spinner)");
    }
    expect(within(screen.getByTestId(SECTIONS.unhealthy)).getByTestId("capi-details-spinner")).toBeDefined();
    expect(rowOf("targets", "Watched")).toBe("3 Machines");
    cleanup();

    // The tree keeps each name, whose Machine loads.
    inTree(view);
    expect(wordsById("target-missing")).toEqual(
      ["bk4zt", "c7fpx", "g5rnd"].map((end) => `${WORKERS}-${end} (spinner)`),
    );
  });

  it("says of Machines that the user may not read that they are not read, with the permission, in each of their rows, and names no target on the page", () => {
    const view = checkView("at-the-bound", undefined, { failures: { [`${CORE}/Machine`]: [FORBIDDEN] } });

    page(view);

    const permission = "get, list and watch on machines of cluster.x-k8s.io";

    for (const place of [screen.getByTestId(`${ID}-unhealthy`), screen.getByTestId(SECTIONS.unhealthy)]) {
      expect(place.textContent).toContain("Not read.");
      expect(place.textContent).toContain(FORBIDDEN.message);
      expect(place.textContent).toContain(permission);
    }
    for (const name of ["Waiting", "Next", "Skipped", "Not yet in"]) {
      expect(rowOf("targets", name), name).toBe("Not read.");
    }
    // The permission is in the tooltip of each of the four.
    expect(screen.getByTestId(SECTIONS.targets).textContent?.split(permission)).toHaveLength(6);
    // The same sentence in the row Unhealthy and in the tooltips.
    expect(screen.getByTestId(SECTIONS.targets).textContent?.split(permissionSentence(permission))).toHaveLength(6);
    expect(rowOf("targets", "Watched")).toBe("3 Machines");
    expect(rowOf("targets", "Healthy")).toBe("1");
    cleanup();

    // The tree keeps each name: a link to the node of a Machine that what it read names, and text with why without one.
    inTree(view);
    expect(wordsById("target")).toEqual(["bk4zt", "c7fpx", "g5rnd"].map((end) => `${WORKERS}-${end}`));
    cleanup();

    const nodes = new Map([...view.tree.nodes].filter(([id]) => !id.startsWith(`${CORE}/Machine/`)));

    inTree({ ...view, tree: { ...view.tree, nodes } });
    expect(wordsById("target")).toEqual([]);
    expect(wordsById("target-missing")).toEqual(
      ["bk4zt", "c7fpx", "g5rnd"].map((end) => `${WORKERS}-${end}: Not read.`),
    );
  });

  it("shows the spinner in the Cluster and in who sets the values while the Clusters load", () => {
    page(viewOf("healthy", "", undefined, { pending: [`${CORE}/Cluster`] }));
    expect(within(screen.getByTestId(`${ID}-place-cluster`)).getByTestId("capi-details-spinner")).toBeDefined();
    expect(rowOf("place", "Set by")).toBe("(spinner)");
    expect(rowOf("targets", "Next")).toMatch(/^\(spinner\)/);
  });

  it("shows the Cluster as text with why while the view did not read it", () => {
    const view = checkView("at-the-bound", undefined, { failures: { [`${CORE}/Cluster`]: [FORBIDDEN] } });

    page(view);
    expect(rowOf("place", "Cluster")).toMatch(new RegExp(`^${CHECKS}Not read\\. .*${FORBIDDEN.message}`));
    expect(screen.getByTestId(`${ID}-place-cluster-unread`).textContent).toMatch(/^Not read\. ./);
    expect(within(screen.getByTestId(SECTIONS.place)).queryByRole("button")).toBeNull();
    expect(wordsById("held-cause")).toContain(WORDS.clusterNotRead);
    // The row Next says that it does not know, before what it never knows.
    expect(rowOf("targets", "Next")).toMatch(/^Not read\.A Node condition/);
    expect(wordsById("next-target")).toEqual([]);
    expect(screen.getByTestId(`${ID}-next`).textContent).toContain("The Clusters of this namespace could not be read");
    cleanup();

    // The row stands for a check that has nothing else to say in it.
    page(
      checkView("at-the-bound", (_objects, check) => void delete check.spec.checks.unhealthyNodeConditions, {
        failures: { [`${CORE}/Cluster`]: [FORBIDDEN] },
      }),
    );
    expect(rowOf("targets", "Next")).toBe("Not read.");
  });

  it.each([
    ["on the page", (view: View) => pageOf(sourceOf(view), view)],
    ["in the tree", (view: View) => nodeOf(view)],
  ])(
    "says by itself, %s, that a target can be unhealthy now at the time at which its timeout ends",
    (_where, shown) => {
      vi.useFakeTimers();
      vi.setSystemTime(CAPTURE);

      const view = checkView("at-the-bound", (objects) => {
        // On no tick of the view, which renders it every half minute too.
        const ready = named(objects, "Machine", "g5rnd").status.conditions.find(
          ({ type }: Writable) => type === "NodeReady",
        );

        ready.lastTransitionTime = new Date(CAPTURE - 283_000).toISOString().replace(".000", "");
      });
      const check = view.objects.healthChecks.items.find((item) => item.metadata.name === "at-the-bound");

      if (check === undefined) throw new Error("No check at-the-bound");

      const instant =
        healthCheckRowOf(sourceOf(view).index(), check, CAPTURE, new StatusMemo()).outputs.next?.[0]?.at ?? 0;

      expect(instant).toBe(CAPTURE + 17_000);
      render(shown(view));
      act(() => vi.advanceTimersByTime(16_999));
      expect(wordsById("next-target")[0]).toContain("not before ");
      act(() => vi.advanceTimersByTime(1));
      expect(wordsById("next-target")).toEqual([`${WORKERS}-g5rnd, ${WORDS.due("NodeReady False")}`]);
    },
  );
});

describe("the events of a MachineHealthCheck (SPEC-0017, P1, P4, P7)", () => {
  const refused = (view: View) => ({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name: "refused", namespace: CHECKS, uid: "uid-of-refused" },
    involvedObject: {
      kind: "MachineHealthCheck",
      name: view.name,
      uid: view.held.find((object) => object.metadata.name === view.name)?.metadata.uid,
    },
    type: "Warning",
    reason: "Refused",
    message: "refused",
  });

  it.each([
    ["of the extension", (view: View) => page(view)],
    ["of its node in the tree", (view: View) => inTree(view)],
  ])(
    "are the last section of the details %s, after the conditions, whose first line is that of the newest Warning",
    async (_where, rendered) => {
      const view = checkView("at-the-bound");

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
    const view = checkView("at-the-bound");

    published(sourceOf(view));

    const built = host.builtStores.length;

    host.cluster.set("/api/v1/events", { items: [refused(view)], failures: [] });
    panelOf(view);
    await settle();

    expect(sectionIds()).toContain(SECTIONS.conditions);
    expect(screen.queryByTestId(SECTIONS.events)).toBeNull();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });
});
