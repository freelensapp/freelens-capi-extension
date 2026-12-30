// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { ROW_ID_PREFIX, readDrawnRows } from "../../../integration/__tests__/tree-outline";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  definition,
  hostObject,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { withoutProvidersRead } from "../../../test/provider-sources";
import { readRows } from "../../../test/tree-read-rows";
import { viewHostOfMocks } from "../../../test/view-host";
import { objectsOfStates } from "../../../test/view-sources";
import { TreeBuilds } from "../../common/views/cluster-tree";
import { nodeDetailsOf } from "../../common/views/node-details";
import { COLUMN_TITLES, TREE_COLUMNS } from "../../common/views/tree-cells";
import { eventsCellOf } from "../../common/views/tree-events";
import { rowDomId } from "../../common/views/tree-keys";
import { ROW_HEIGHT } from "../../common/views/tree-rows";
import { ClusterPanel } from "../details/cluster-details-v1beta2";
import { DELETE_CLUSTER } from "../details/delete-cluster-button";
import { mountedPageSource } from "../reads/cluster-source";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import styles from "./cluster-tree.module.scss";
import { ClusterTreePage } from "./cluster-tree-page";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { ReadRow } from "../../../integration/__tests__/tree-outline";
import type { StubWatch, StubWatchOptions } from "../../../test/freelens-extensions";
import type { HostObject } from "../../../test/host-stores";
import type { Cluster } from "../api/cluster/cluster-v1beta2";

// The cases of SPEC-0005, "Tests", "Unit", `cluster-tree-page.test.tsx` (P1, P2, P6, P9, P13 to P19, P23): the page
// with its parameters and its title; the states of P19; the spinner until the first loads end; the `Table` of the host,
// its `selectedItemId` and the scroll of the list's element; the element of the tree, its keys and the attributes of
// its rows and cells; the text of every cell inside the element that cuts it; the names, the buttons and the focus; the
// details of a node, their closing and the focus back; the clicks on the rows and the details of the host; the search;
// the reads of the page, which it publishes to no one; and the refresh. Then those of SPEC-0017, "Tests", "Unit" (P8 to
// P13): the column Events, its reads and its notices.
// The `Table` of the stub draws the rows that `getTableRow` gives inside an element of the class `VirtualList`, around
// the element of the class `list` that scrolls, as the virtual list of the host does, and records its props. jsdom lays
// nothing out: a case gives that element its height and its scroll, and the frames that the page asks for run when the
// case says, through `requestAnimationFrame`, which the cases replace.

// The function of the details of a node, as the page imports it, which a case makes throw (P17, P19).
vi.mock("../../common/views/node-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/node-details")>();

  return { ...actual, nodeDetailsOf: vi.fn(actual.nodeDetailsOf) };
});

// The function of the cell Events of a node, which a case makes give what the fixtures hold in no state (SPEC-0017,
// P10).
vi.mock("../../common/views/tree-events", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/tree-events")>();

  return { ...actual, eventsCellOf: vi.fn(actual.eventsCellOf) };
});

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const HEALTHY = "freelens-capi-healthy";
const ADDRESS = `${HEALTHY}/${HEALTHY}`;
const ROOT = `cluster.x-k8s.io/Cluster/${HEALTHY}`;
const DEV_CLUSTER = `infrastructure.cluster.x-k8s.io/DevCluster/${HEALTHY}-8fgcf`;
const CONTROL_PLANE = `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${HEALTHY}-d2lgq`;
const WORKERS = "virtual:workers";
const DEPLOYMENT = `cluster.x-k8s.io/MachineDeployment/${HEALTHY}-md-0-m9x7h`;
const MACHINE_SET = `cluster.x-k8s.io/MachineSet/${HEALTHY}-md-0-m9x7h-m5gtb`;
const MACHINE = `cluster.x-k8s.io/Machine/${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const OTHER_MACHINE = `cluster.x-k8s.io/Machine/${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`;
const DEV_MACHINE = `infrastructure.cluster.x-k8s.io/DevMachine/${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const CONFIG = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;

const REFRESH_WAIT = "The tree is still being read: it can be read again once it is";

// The Cluster of the state machine-pools, and the spinner in the place of a word (SPEC-0010).
const POOLS = "freelens-capi-machine-pools";
const WORD_SPINNER = "capi-tree-word-spinner";

interface TableProps {
  readonly className?: string;
  readonly virtual?: boolean;
  readonly selectable?: boolean;
  readonly items: readonly { getId(): string }[];
  readonly getTableRow?: (uid: string) => unknown;
  readonly selectedItemId?: string;
}

// A store of the extension's own class that the read of the page built.
interface OwnStore {
  readonly api: { readonly kind: string; readonly apiBase: string };
  readonly items: HostObject[] & { push(item: HostObject): void; replace(items: HostObject[]): void };
  readonly loadAll: ReturnType<typeof vi.fn>;
  // The reload of a watch of the store, which fails, and which works when the store tries it again.
  failReload(error: Error): void;
  recoverReload(): void;
}

type Writable = Record<string, any>;

const table = Renderer.Component.Table;
const { ErrorBoundary } = Renderer.Component;

function tableProps(): TableProps[] {
  return table.mock.calls.map(([props]) => props as unknown as TableProps);
}

function lastTable(): TableProps {
  const calls = tableProps();

  return calls[calls.length - 1];
}

// The ids of the rows that the page gave the table last.
function rowIds(): string[] {
  return lastTable().items.map((item) => item.getId());
}

// A parameter of the page, as the host gives it: its value in the address of the frame (P2).
function pageParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

type Param = ReturnType<typeof pageParam>;

interface Params {
  readonly cluster: Param;
  readonly details: Param;
}

function paramsOf(cluster = ADDRESS, details = ""): Params {
  return { cluster: pageParam(cluster), details: pageParam(details) };
}

// The page as the host renders it, with the parameters of its registration, given the extension from it.
function pageOf(params: Params) {
  return (
    <ClusterTreePage
      params={params as unknown as Record<string, Extensions.Navigation.PageParam<string>>}
      extension={EXTENSION}
    />
  );
}

// The host of a cluster that serves Cluster API and the kinds of the tree, with the definitions of the kinds of the
// development provider that the fixtures name, and the objects that the stores of the extension's own class read, with
// the failures of the first load of a kind, by its name, in the namespace of the Cluster.
function serveTree(objects: readonly HostObject[], failures: Partial<Record<string, unknown[]>> = {}) {
  serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
  for (const api of Object.values(TREE_APIS)) host.registerApi(api);
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.cluster.set(api.apiBase, {
      items: objects.filter((object) => object.kind === api.kind),
      failures: (failures[api.kind] ?? []).map((error) => ({ namespace: HEALTHY, error })),
    });
  }
}

// The store of a kind that the read of the page built, of those built since a count.
function ownStore(kind: string, since: number): OwnStore {
  const found = (host.builtStores.slice(since) as OwnStore[]).find((store) => store.api.kind === kind);

  if (found === undefined) throw new Error(`No store of ${kind}`);
  return found;
}

// Lets the loads, their ends and the subscriptions that follow them run.
async function settle() {
  for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
}

// The page of the tree of healthy, with the parameter details given, once its reads have settled.
async function opened(details = "") {
  const built = host.builtStores.length;

  serveTree(objectsOfStates(["healthy"]));

  const params = paramsOf(ADDRESS, details);
  const view = render(pageOf(params));

  await settle();
  return { params, built, view };
}

let frames: FrameRequestCallback[] = [];

// Runs the frames that the page asked for; those that they ask for wait for the next.
function nextFrame() {
  const due = frames.splice(0);

  act(() => {
    for (const callback of due) callback(0);
  });
}

// The element of the virtual list that scrolls, with the height and the scroll that the case gives it, since jsdom
// lays nothing out.
function layOut(height: number, scrollTop = 0): HTMLElement {
  const list = document.querySelector<HTMLElement>(".VirtualList > .list");
  let top = scrollTop;
  let tall = height;

  if (list === null) throw new Error("No list");
  Object.defineProperty(list, "clientHeight", {
    configurable: true,
    get: () => tall,
    set: (value: number) => {
      tall = value;
    },
  });
  Object.defineProperty(list, "scrollTop", {
    configurable: true,
    get: () => top,
    set: (value: number) => {
      top = value;
    },
  });
  return list;
}

// The element of the virtual list that scrolls, laid out as Chromium lays it out: its rows of 33 px, the height that
// the case gives it, and a scroll that the browser keeps within what the list holds, clamped to the shorter list as
// soon as rows go.
function layOutClamped(height: number): HTMLElement {
  const list = document.querySelector<HTMLElement>(".VirtualList > .list");
  const max = () => Math.max(0, (list?.children.length ?? 0) * ROW_HEIGHT - height);
  let top = 0;

  if (list === null) throw new Error("No list");
  Object.defineProperty(list, "clientHeight", { configurable: true, get: () => height });
  Object.defineProperty(list, "scrollTop", {
    configurable: true,
    get: () => Math.min(top, max()),
    set: (value: number) => {
      top = Math.max(0, Math.min(value, max()));
    },
  });
  return list;
}

function tree(): HTMLElement {
  return screen.getByTestId("capi-tree");
}

function rowOf(id: string): HTMLElement {
  const row = document.getElementById(rowDomId(id));

  if (row === null) throw new Error(`No row of ${id}`);
  return row;
}

function rowElements(): HTMLElement[] {
  return [...document.querySelectorAll<HTMLElement>('.VirtualList > .list > [role="row"]')];
}

// Without the toolbar, which stands after the title.
function drawerTitle(): string | null | undefined {
  return within(screen.getByTestId("capi-tree-details")).getByTestId("host-drawer-title").firstChild?.textContent;
}

function search(): HTMLInputElement {
  return screen.getByTestId("host-search-input") as HTMLInputElement;
}

function escapeIn(element: Element | Window) {
  return fireEvent.keyDown(element, { code: "Escape", key: "Escape" });
}

// A copy of an object of healthy, with the change of the case, as a watch brings it.
function changed(kind: string, name: string, change: (object: Writable) => void): HostObject {
  const object = structuredClone(
    fixtureSet("healthy").find((each) => each.kind === kind && each.metadata.name === name),
  ) as unknown as Writable | undefined;

  if (object === undefined) throw new Error(`No ${kind} ${name}`);
  delete object.metadata.uid;
  change(object);
  return hostObject(object);
}

const refusal = (resource: string) =>
  new Error("Failed to load", {
    cause: { kind: "Status", code: 403, message: `${resource} is forbidden in "${HEALTHY}"` },
  });

const answerOf = (message: string) => new Error("Failed to load", { cause: { kind: "Status", code: 403, message } });

beforeEach(() => {
  host.reset();
  table.mockClear();
  Common.logger.error.mockClear();
  frames = [];
  vi.stubGlobal("requestAnimationFrame", (callback: FrameRequestCallback) => frames.push(callback));
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the page and its parameters (P1, P2)", () => {
  it("shows the tree of the Cluster that its parameter cluster names, titled with its name and its namespace as text", async () => {
    await opened();

    const title = screen.getByTestId("capi-tree-title");

    expect(title.tagName).toBe("H5");
    expect(title.textContent).toBe("Cluster Tree: freelens-capi-healthy, freelens-capi-healthy");
    // Text: no badge of the namespace, no link.
    expect(title.children).toHaveLength(0);
    expect(rowIds()[0]).toBe(ROOT);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("titles a Cluster that is not found with its name, then its namespace", async () => {
    serveTree(objectsOfStates(["healthy"]));
    render(pageOf(paramsOf(`${HEALTHY}/freelens-capi-other`)));
    await settle();

    expect(screen.getByTestId("capi-tree-title").textContent).toBe(
      "Cluster Tree: freelens-capi-other, freelens-capi-healthy",
    );
  });

  it("says what it shows when its address names no Cluster, and that a value that is not <namespace>/<name> names none, and reads nothing", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const built = host.builtStores.length;
    const { unmount } = render(pageOf(paramsOf("")));

    await settle();
    expect(screen.getByTestId("capi-tree-no-cluster").textContent).toBe(
      "This page shows the tree of one Cluster, which the details of that Cluster open, from their row Tree. Open the page of the Clusters",
    );
    expect(screen.getByRole("heading").textContent).toBe("Cluster Tree");
    // The button says that it opens the page of the Clusters (SPEC-0007, P10).
    expect(within(screen.getByTestId("capi-tree-no-cluster")).getByRole("button").getAttribute("data-capi-opens")).toBe(
      "page",
    );
    fireEvent.click(within(screen.getByTestId("capi-tree-no-cluster")).getByRole("button"));
    expect(host.navigateExtension.mock.calls.map(([page]) => page)).toEqual(["clusters"]);
    unmount();

    render(pageOf(paramsOf("a/b/c")));
    await settle();
    expect(screen.getByTestId("capi-tree-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "a/b/c", which is not <namespace>/<name>.',
    );
    expect(host.builtStores.length).toBe(built);
  });

  it("says, under its title alone, that the host is checking, that Cluster API is not installed, or is older", () => {
    const { unmount } = render(pageOf(paramsOf()));

    expect(screen.getByTestId("capi-tree-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Cluster Tree");
    expect(screen.queryByTestId("capi-tree")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf(paramsOf()));
    expect(screen.getByTestId("capi-tree-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no Cluster at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster")];
    });
    host.registerApi({
      ...APIS.clusters,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/clusters",
    });
    render(pageOf(paramsOf()));
    expect(screen.getByTestId("capi-tree-older").textContent).toMatch(/serves Clusters at v1beta1 alone/);
  });
});

describe("the states of the tree (P13, P19)", () => {
  it("shows the spinner of the host in the place of the tree until the first load of every kind has ended, and no row before", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const release = host.deferLoads();

    render(pageOf(paramsOf(ADDRESS, MACHINE)));
    await settle();

    expect(screen.getByTestId("capi-tree-loading")).toBeDefined();
    expect(screen.queryByTestId("capi-tree")).toBeNull();
    expect(table).not.toHaveBeenCalled();
    expect(document.querySelectorAll('[role="row"]')).toHaveLength(0);
    // The details of the node of the address wait as well, with the spinner, titled as the address names it.
    expect(screen.getByTestId("capi-tree-details-loading")).toBeDefined();
    expect(drawerTitle()).toBe(`Machine: ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`);

    release();
    await settle();

    expect(screen.queryByTestId("capi-tree-loading")).toBeNull();
    expect(rowElements().length).toBeGreaterThan(0);
    expect(screen.queryByTestId("capi-tree-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-node-details")).toBeDefined();
  });

  it("says that the Cluster is not found once it is gone, after the tree was shown", async () => {
    const { built } = await opened();
    const clusters = ownStore("Cluster", built);

    expect(rowIds()[0]).toBe(ROOT);
    act(() => {
      runInAction(() => clusters.items.replace([]));
    });

    expect(screen.getByTestId("capi-tree-not-found").textContent).toMatch(
      /^No Cluster freelens-capi-healthy\/freelens-capi-healthy is in the namespace freelens-capi-healthy, which was read\./,
    );
    expect(screen.queryByTestId("capi-tree")).toBeNull();
  });

  it("shows the error view of the host in the place of the tree when it throws, the header kept", async () => {
    const implementation = table.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    table.mockImplementation(() => {
      throw new TypeError("the table failed");
    });
    onTestFinished(() => {
      if (implementation !== undefined) table.mockImplementation(implementation);
    });
    await opened();

    expect(screen.getByText("TypeError: the table failed")).toBeDefined();
    expect(screen.getByTestId("capi-tree-title").textContent).toBe(
      "Cluster Tree: freelens-capi-healthy, freelens-capi-healthy",
    );
    expect(screen.getByTestId("host-search-input")).toBeDefined();
    expect(screen.getByTestId("capi-tree-refresh")).toBeDefined();
    expect(screen.queryByTestId("capi-tree")).toBeNull();
  });

  it("keeps the details open when the Cluster goes, saying that their object is gone, until the user closes them", async () => {
    const { params, built } = await opened(MACHINE);
    const clusters = ownStore("Cluster", built);

    expect(screen.getByTestId("capi-node-details")).toBeDefined();
    act(() => {
      runInAction(() => clusters.items.replace([]));
    });

    expect(screen.getByTestId("capi-tree-not-found")).toBeDefined();
    expect(params.details.get()).toBe(MACHINE);
    expect(drawerTitle()).toBe(`Machine: ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`);
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      `No such object is in the tree of the Cluster ${HEALTHY}/${HEALTHY} any longer: Machine ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg was there, and is gone.`,
    );

    fireEvent.click(screen.getByTestId("capi-tree-details-close"));
    expect(params.details.get()).toBe("");
    expect(screen.queryByTestId("capi-tree-details")).toBeNull();
  });

  it("shows the error view of the host in the place of the tree when what the tree computes throws, the header kept", async () => {
    const treeOf = vi.spyOn(TreeBuilds.prototype, "treeOf").mockImplementation(() => {
      throw new TypeError("the tree failed");
    });

    onTestFinished(() => treeOf.mockRestore());
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    serveTree(objectsOfStates(["healthy"]));
    // The page inside a boundary around the whole of it, as the host puts one around a page: that of the tree, inside,
    // catches first.
    render(<ErrorBoundary>{pageOf(paramsOf(ADDRESS, MACHINE))}</ErrorBoundary>);
    await settle();

    expect(treeOf).toHaveBeenCalled();
    expect(screen.getByText("TypeError: the tree failed")).toBeDefined();
    expect(screen.getByTestId("capi-tree-title").textContent).toBe(
      "Cluster Tree: freelens-capi-healthy, freelens-capi-healthy",
    );
    expect(screen.getByTestId("host-search-input")).toBeDefined();
    expect(screen.getByTestId("capi-tree-refresh")).toBeDefined();
    expect(screen.queryByTestId("capi-tree")).toBeNull();
  });

  it("draws the tree again on the refresh of the header once the error view of the host shows in its place, the refresh enabled", async () => {
    let fail = true;
    const real = TreeBuilds.prototype.treeOf;
    const treeOf = vi.spyOn(TreeBuilds.prototype, "treeOf").mockImplementation(function (
      this: TreeBuilds,
      ...args: Parameters<TreeBuilds["treeOf"]>
    ) {
      if (fail) throw new TypeError("the tree failed once");
      return real.apply(this, args);
    });

    onTestFinished(() => treeOf.mockRestore());
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    serveTree(objectsOfStates(["healthy"]));
    render(pageOf(paramsOf()));
    await settle();

    expect(screen.getByText("TypeError: the tree failed once")).toBeDefined();
    expect(screen.queryByTestId("capi-tree")).toBeNull();

    // What made the tree throw is gone, as a change of the reads takes it away; the refresh is enabled.
    fail = false;
    expect(screen.getByTestId("capi-tree-refresh").dataset.disabled).toBeUndefined();
    fireEvent.click(screen.getByTestId("capi-tree-refresh"));
    await settle();

    expect(screen.queryByText("TypeError: the tree failed once")).toBeNull();
    expect(screen.getByTestId("capi-tree")).toBeDefined();
    expect(rowIds()[0]).toBe(ROOT);
  });

  it("shows the error view of the host in the drawer alone when the details of a node throw, the tree and the header kept", async () => {
    const details = vi.mocked(nodeDetailsOf);
    const real = details.getMockImplementation() as typeof nodeDetailsOf;

    details.mockImplementation((found, node, inputs) => {
      if (node.kind === "Machine") throw new TypeError("the details failed");
      return real(found, node, inputs);
    });
    onTestFinished(() => {
      details.mockImplementation(real);
    });
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    serveTree(objectsOfStates(["healthy"]));
    render(<ErrorBoundary>{pageOf(paramsOf(ADDRESS, MACHINE))}</ErrorBoundary>);
    await settle();

    const drawer = screen.getByTestId("capi-tree-details");

    expect(within(drawer).getByText("TypeError: the details failed")).toBeDefined();
    expect(drawerTitle()).toBe(`Machine: ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`);
    expect(rowIds()).toContain(MACHINE);
    expect(within(tree()).getAllByRole("row").length).toBeGreaterThan(5);
    expect(screen.getByTestId("capi-tree-title")).toBeDefined();

    // The details of another node show, the boundary of the drawer being keyed by the node.
    fireEvent.click(rowOf(DEV_CLUSTER));
    expect(within(screen.getByTestId("capi-tree-details")).queryByText("TypeError: the details failed")).toBeNull();
    expect(screen.getByTestId("capi-node-details")).toBeDefined();
  });

  it("says that no such Cluster is in its namespace, which was read, with a button to the page of the Clusters", async () => {
    serveTree(objectsOfStates(["healthy"]));
    render(pageOf(paramsOf(`${HEALTHY}/freelens-capi-other`)));
    await settle();

    const state = screen.getByTestId("capi-tree-not-found");

    expect(state.textContent).toBe(
      "No Cluster freelens-capi-healthy/freelens-capi-other is in the namespace freelens-capi-healthy, which was read. Open the page of the Clusters",
    );
    expect(within(state).getByRole("button").getAttribute("data-capi-opens")).toBe("page");
    fireEvent.click(within(state).getByRole("button"));
    expect(host.navigateExtension.mock.calls.map(([page]) => page)).toEqual(["clusters"]);
    expect(screen.queryByTestId("capi-tree")).toBeNull();
    expect(screen.queryByTestId("capi-tree-details")).toBeNull();
  });

  it("shows no details for the node of the address once its Cluster is not found, which the tree never showed, after their spinner while the tree loaded", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const release = host.deferLoads();

    render(pageOf(paramsOf(`${HEALTHY}/freelens-capi-other`, MACHINE)));
    await settle();
    expect(screen.getByTestId("capi-tree-details-loading")).toBeDefined();

    release();
    await settle();

    expect(screen.getByTestId("capi-tree-not-found")).toBeDefined();
    expect(screen.queryByTestId("capi-tree-details")).toBeNull();
  });

  it("says Restricted in the place of the tree when the Clusters of its namespace are refused, with the permission, and Failed otherwise", async () => {
    serveTree(objectsOfStates(["healthy"]), { Cluster: [refusal("clusters.cluster.x-k8s.io")] });

    const { unmount } = render(pageOf(paramsOf()));

    await settle();

    const restricted = screen.getByTestId("capi-tree-restricted");

    expect(restricted.textContent).toBe(
      [
        "You may not list the Clusters of the namespace freelens-capi-healthy.",
        `clusters.cluster.x-k8s.io is forbidden in "${HEALTHY}"`,
        "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace.",
      ].join(""),
    );
    expect(screen.queryByTestId("capi-tree")).toBeNull();
    unmount();

    serveTree(objectsOfStates(["healthy"]), {
      Cluster: [new Error("Failed to load", { cause: new Error("socket hang up") })],
    });
    render(pageOf(paramsOf()));
    await settle();

    const failed = screen.getByTestId("capi-tree-failed");

    expect(failed.textContent).toMatch(/^The Clusters of the namespace freelens-capi-healthy could not be read\./);
    expect(failed.textContent).toMatch(/socket hang up/);
    expect(failed.textContent).not.toMatch(/Reading them takes/);
  });

  it("says Partial above the tree when a kind could not be read, the tree kept", async () => {
    serveTree(objectsOfStates(["healthy"]), { KubeadmConfig: [refusal("kubeadmconfigs.bootstrap.cluster.x-k8s.io")] });
    render(pageOf(paramsOf()));
    await settle();

    const notices = [...document.querySelectorAll<HTMLElement>('[data-testid^="capi-notice-"]')];
    const kind = "kind:bootstrap.cluster.x-k8s.io/KubeadmConfig";

    expect(notices).toHaveLength(1);
    expect(notices[0].textContent).toMatch(/KubeadmConfig/);
    expect(notices[0].textContent).toMatch(/kubeadmconfigs\.bootstrap\.cluster\.x-k8s\.io is forbidden/);
    expect(notices[0].compareDocumentPosition(tree()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    expect(rowIds()[0]).toBe(ROOT);
    // The node of the kind under the Cluster, whose tooltip carries the notice whole, with what it leaves unread (P7, P12).
    expect(rowOf(kind).getAttribute("aria-level")).toBe("2");
    expect(within(rowOf(kind)).getByTestId("capi-tree-status-tooltip").textContent).toMatch(
      /kubeadmconfigs\.bootstrap\.cluster\.x-k8s\.io is forbidden/,
    );
    expect(within(rowOf(kind)).getByTestId("capi-tree-status-tooltip").textContent).toContain(
      "Until they can be read, their nodes in the tree read as not read.",
    );
  });

  it("says in the place of the tree that the Clusters could not be read again when a refresh of them fails, never Restricted", async () => {
    await opened();

    host.cluster.get(APIS.clusters.apiBase)?.failures.push({
      namespace: HEALTHY,
      error: refusal("clusters.cluster.x-k8s.io"),
    });
    fireEvent.click(screen.getByTestId("capi-tree-refresh"));
    await settle();

    const state = screen.getByTestId("capi-tree-not-read-again");

    expect(state.textContent).toMatch(
      /^The Clusters of the namespace freelens-capi-healthy could not be read again, at /,
    );
    expect(state.textContent).not.toMatch(/You may not list/);
    expect(screen.queryByTestId("capi-tree-restricted")).toBeNull();
    expect(screen.queryByTestId("capi-tree")).toBeNull();
    // The page says it once, in the place of the tree, with no notice above.
    expect(screen.queryByTestId("capi-notice-kind-Cluster")).toBeNull();
  });

  it("keeps the tree when the reload of the watch of the Clusters fails, and says above it when and why, until the reload works", async () => {
    const { built } = await opened();
    const clusters = ownStore("Cluster", built);
    const rows = rowIds();

    act(() => clusters.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    const notice = screen.getByTestId("capi-notice-kind-Cluster");

    expect(notice.textContent).toMatch(/^The Clusters could not be read again, at /);
    expect(notice.textContent).toContain("Failed to load: socket hang up");
    expect(notice.textContent).toContain("The tree shows its Cluster as it was last read.");
    expect(screen.queryByTestId("capi-tree-not-read-again")).toBeNull();
    expect(rowIds()).toEqual(rows);

    act(() => clusters.recoverReload());
    expect(screen.queryByTestId("capi-notice-kind-Cluster")).toBeNull();
    expect(rowIds()).toEqual(rows);
  });
});

describe("the table of the tree (P9, P13, P16)", () => {
  it("is the Table of the host with virtual rows, getTableRow and selectable, one item for each node shown", async () => {
    await opened();

    const props = lastTable();

    expect(props.virtual).toBe(true);
    expect(props.selectable).toBe(true);
    expect(typeof props.getTableRow).toBe("function");
    expect(props.className).toBe(styles.table);
    // The expansion at first of healthy, whose objects are all Healthy and Idle: the Cluster alone.
    expect(rowIds()).toEqual([
      ROOT,
      DEV_CLUSTER,
      CONTROL_PLANE,
      WORKERS,
      "cluster.x-k8s.io/ClusterClass/quick-start",
      "virtual:add-ons",
      "virtual:health-checks",
    ]);
    expect(rowElements().map((row) => row.id)).toEqual(rowIds().map(rowDomId));
  });

  it("says in the tooltip of the Condition of the class, whose generation is not observed, that the topology of its Clusters is not reconciled until the class is (SPEC-0003, P8)", async () => {
    const objects = structuredClone(fixtureSet("healthy")) as unknown as Writable[];
    const clusterClass = objects.find((object) => object.kind === "ClusterClass") as Writable;

    clusterClass.metadata.generation = 2;
    serveTree(objects.map(hostObject));
    render(pageOf(paramsOf()));
    await settle();

    const row = rowOf("cluster.x-k8s.io/ClusterClass/quick-start");

    expect(within(row).getByTestId("capi-tree-condition-tooltip").textContent).toContain(
      "Stale: Older generation, generation 2, observed 1. The topology of its Clusters is not reconciled until the class is.",
    );
  });

  it("puts the attributes of a tree item on each row in the DOM, the header a row of columnheader cells, every cell of a row a gridcell", async () => {
    await opened(DEV_CLUSTER);

    const head = document.querySelector<HTMLElement>(".TableHead");

    expect(head?.getAttribute("role")).toBe("row");
    expect([...(head?.children ?? [])].map((cell) => cell.getAttribute("role"))).toEqual(
      TREE_COLUMNS.map(() => "columnheader"),
    );
    expect(
      within(head as HTMLElement)
        .getAllByTestId("capi-tree-head")
        .map((title) => title.textContent),
    ).toEqual(TREE_COLUMNS.map((column) => COLUMN_TITLES[column]));

    for (const row of rowElements()) {
      expect(row.getAttribute("role")).toBe("row");
      expect([...row.children].map((cell) => cell.getAttribute("role"))).toEqual(TREE_COLUMNS.map(() => "gridcell"));
    }

    expect(rowOf(ROOT).getAttribute("aria-level")).toBe("1");
    expect(rowOf(ROOT).getAttribute("aria-expanded")).toBe("true");
    expect(rowOf(ROOT).getAttribute("aria-selected")).toBe("false");
    expect(rowOf(WORKERS).getAttribute("aria-level")).toBe("2");
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("false");
    // A leaf carries no aria-expanded; the row whose details are open is selected.
    expect(rowOf(DEV_CLUSTER).hasAttribute("aria-expanded")).toBe(false);
    expect(rowOf(DEV_CLUSTER).getAttribute("aria-selected")).toBe("true");
    expect(rowOf(DEV_CLUSTER).className.split(" ")).toContain("selected");
  });

  // What the sessions in Freelens read of a row in the DOM (`readDrawnRows` of `tree-outline.ts`), against the rows that
  // the unit tests of the sessions make from the cells of the page (`test/tree-read-rows.ts`): the ids and the attributes
  // of the rows, the cells found by their test ids, the name and the role apart, the marks by their attributes, the
  // condition as its whole text, the counts and the status. jsdom lays nothing out, so the places of the rows are left
  // out, and the stub of the host writes the instant of an entry applied as it is given.
  it("gives the sessions the rows that their unit tests make from the cells of the page (SPEC-0005, Tests, In Freelens)", async () => {
    await opened();

    const fields = (row: ReadRow) => ({
      id: row.id,
      level: row.level,
      expanded: row.expanded,
      selected: row.selected,
      name: row.name,
      role: row.role,
      activities: row.activities,
      activityWords: row.activityWords,
      health: row.health,
      stale: row.stale,
      condition: row.condition,
      counts: row.counts,
      status: row.status.replace(/ at .+$/, " at <instant>"),
      events: row.events,
      eventsBelow: row.eventsBelow,
      pending: row.pending,
    });
    const read = () => readDrawnRows(tree(), { prefix: ROW_ID_PREFIX, height: ROW_HEIGHT });

    expect(read().map(fields)).toEqual(readRows("healthy", { expansion: "first" }).rows.map(fields));

    // Add-ons and its ClusterResourceSet expanded: the ClusterResourceSet, the entry of its resource, applied at an
    // instant, and the binding, each as the rows of every node expanded have them, but whether it is expanded.
    const crs = "addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet";

    fireEvent.click(within(rowOf("virtual:add-ons")).getByTestId("capi-tree-expander"));
    fireEvent.click(within(rowOf(crs)).getByTestId("capi-tree-expander"));

    const every = new Map(readRows("healthy").rows.map((row) => [row.id, { ...fields(row), expanded: null }]));
    const added = read().filter((row) => row.level >= 3);

    expect(added.map((row) => row.id)).toEqual([
      crs,
      expect.stringMatching(/^entry:/),
      "addons.cluster.x-k8s.io/ClusterResourceSetBinding/freelens-capi-healthy",
    ]);
    expect(added.map((row) => ({ ...fields(row), expanded: null }))).toEqual(added.map((row) => every.get(row.id)));
    expect(added[1].status).toMatch(/^Applied at /);
  });

  it("leaves the section Add-ons out of the details of the root, whose tree has the node Add-ons (SPEC-0014, P3)", async () => {
    await opened(ROOT);

    expect(screen.getByTestId("capi-details-section-conditions")).toBeDefined();
    expect(rowOf("virtual:add-ons")).toBeDefined();
    expect(screen.queryByTestId("capi-details-section-add-ons")).toBeNull();
  });

  it("opens the details of the node of a ClusterResourceSet with the sections of its page, on the Cluster of the tree alone, whose name opens the root (SPEC-0014, The details of a ClusterResourceSet)", async () => {
    const { params } = await opened("addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet");

    expect(screen.getByTestId("capi-details-section-selection")).toBeDefined();
    expect(screen.getByTestId("capi-cluster-resource-set-in-tree")).toBeDefined();
    expect([...document.querySelectorAll("[data-capi-set-cluster]")]).toHaveLength(1);
    expect(screen.queryByTestId("capi-set-cluster-tree")).toBeNull();
    fireEvent.click(within(screen.getByTestId("capi-set-cluster-name")).getByRole("button"));
    expect(params.details.get()).toBe(ROOT);
  });

  it("says in the tooltip of the replicas of Workers that a MachinePool of the Cluster has no Machines, as the list does", async () => {
    const name = "freelens-capi-pool-without-machines";

    serveTree(objectsOfStates(["machine-pool-without-machines"]));
    render(pageOf(paramsOf(`${name}/${name}`)));
    await settle();

    expect(within(rowOf(WORKERS)).getByTestId("capi-tree-replicas-tooltip").textContent).toMatch(
      /A MachinePool of this Cluster has no Machines: its counters count the instances of its provider/,
    );
  });

  it("shows the spinner of the host in the place of the word of what the counters of a MachinePool count, in its Status and in the tooltips of both cells, while the infrastructure pool that it names loads, then the word (SPEC-0010, P4)", async () => {
    // The pool arrives by a watch, once the tree is shown: no object named the kind of its infrastructure pool before.
    const objects = objectsOfStates(["machine-pools"]);
    const pool = objects.find((object) => object.kind === "MachinePool");

    if (pool === undefined) throw new Error("No MachinePool in machine-pools");

    const id = `cluster.x-k8s.io/MachinePool/${pool.getName()}`;
    const built = host.builtStores.length;

    serveTree(objects.filter((object) => object !== pool));
    render(pageOf(paramsOf(`${POOLS}/${POOLS}`, id)));
    await settle();

    const release = host.deferLoadsOf(TREE_APIS.devMachinePools.apiBase);

    act(() => {
      runInAction(() => ownStore("MachinePool", built).items.push(pool));
    });
    await settle();

    const lines = (testId: string) =>
      [...(within(rowOf(id)).getByTestId(testId).firstElementChild?.children ?? [])].map((line) => line.textContent);
    const spinners = (testId: string) => within(within(rowOf(id)).getByTestId(testId)).queryAllByTestId(WORD_SPINNER);

    expect(within(rowOf(id)).getByTestId("capi-tree-replicas").textContent).toBe("0/1");
    expect(within(rowOf(id)).getByTestId("capi-tree-status").textContent).toBe("0 of 1  available");
    expect(spinners("capi-tree-status")).toHaveLength(1);
    expect(lines("capi-tree-status-tooltip")).toEqual(["0 of 1  available"]);
    expect(spinners("capi-tree-status-tooltip")).toHaveLength(1);
    expect(lines("capi-tree-replicas-tooltip")).toEqual([
      "Desired: 1 ",
      "Current: 1 ",
      "Ready: 0 ",
      "Available: 0 ",
      "Up to date: 1 ",
    ]);
    expect(spinners("capi-tree-replicas-tooltip")).toHaveLength(5);

    release();
    await settle();

    expect(within(rowOf(id)).queryAllByTestId(WORD_SPINNER)).toEqual([]);
    expect(within(rowOf(id)).getByTestId("capi-tree-status").textContent).toBe("0 of 1 Machines available");
    expect(lines("capi-tree-replicas-tooltip")).toEqual([
      "Desired: 1 Machine",
      "Current: 1 Machine",
      "Ready: 0 Machines",
      "Available: 0 Machines",
      "Up to date: 1 Machine",
    ]);
  });

  it("holds the text of every cell, the counts included, inside the element that cuts it with an ellipsis", async () => {
    await opened(MACHINE);

    // The text of a cell outside that element, but for its tooltip, hidden next to it in the stub.
    const outside = (cell: Element): string[] => {
      const walker = document.createTreeWalker(cell, NodeFilter.SHOW_TEXT);
      const found: string[] = [];

      for (let text = walker.nextNode(); text !== null; text = walker.nextNode()) {
        const parent = text.parentElement;
        const content = parent?.closest(`.${styles.content}`);

        if ((text.textContent ?? "").trim() === "" || parent?.closest("[hidden]")) continue;
        if (content === null || content === undefined || !cell.contains(content)) found.push(text.textContent ?? "");
      }
      return found;
    };
    const rows = rowElements();

    for (const row of rows) {
      for (const cell of row.children) expect(outside(cell), `${row.id} ${cell.className}`).toEqual([]);
    }

    // The counts of the rows whose children are collapsed, such as those of the control plane.
    const counts = within(rowOf(CONTROL_PLANE)).getByTestId("capi-tree-counts");

    expect(counts.textContent).toMatch(/^\d+ objects: /);
    expect(counts.closest(`.${styles.content}`)).not.toBeNull();
    expect(rows.length).toBeGreaterThan(8);
  });

  it("gives selectedItemId in the first render of the tree for the node of the address and in the render after a key move, clears it once the row is drawn, and never at a render of a change of state", async () => {
    const { built } = await opened(MACHINE);
    const first = tableProps();

    expect(first[0].selectedItemId).toBe(MACHINE);
    expect(lastTable().selectedItemId).toBe(MACHINE);

    // The frame after the row is drawn clears it.
    nextFrame();
    expect(lastTable().selectedItemId).toBeUndefined();

    // A change of state: the other Machine changes, as a watch brings it, and the tree renders again.
    const count = table.mock.calls.length;
    const machines = ownStore("Machine", built);

    act(() => {
      runInAction(() =>
        machines.items.replace(
          machines.items.map((machine) =>
            machine.getName() === `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`
              ? changed("Machine", machine.getName(), (object) => {
                  object.metadata.labels.changed = "true";
                  object.metadata.resourceVersion = "2";
                })
              : machine,
          ),
        ),
      );
    });
    expect(table.mock.calls.length).toBeGreaterThan(count);
    expect(
      tableProps()
        .slice(count)
        .map((props) => props.selectedItemId),
    ).toEqual(
      tableProps()
        .slice(count)
        .map(() => undefined),
    );

    // A key move: the render after it gives the row that it moves to, until the row is drawn.
    fireEvent.keyDown(tree(), { key: "ArrowDown" });
    expect(lastTable().selectedItemId).toBe(OTHER_MACHINE);
    nextFrame();
    expect(lastTable().selectedItemId).toBeUndefined();
  });

  it("shows and scrolls to a node that the address names later, as a link names it, but not the node of a row clicked", async () => {
    const { params } = await opened();

    expect(rowIds()).not.toContain(MACHINE);

    // The address names the Machine: its row is shown, the nodes above it expanded, and the list scrolls to it.
    act(() => params.details.set(MACHINE));
    expect(rowIds()).toContain(MACHINE);
    expect(lastTable().selectedItemId).toBe(MACHINE);
    nextFrame();
    expect(lastTable().selectedItemId).toBeUndefined();

    // A click on a row sets the address too, which shows a row already in view: the list scrolls nothing.
    const count = table.mock.calls.length;

    fireEvent.click(rowOf(CONTROL_PLANE));
    expect(params.details.get()).toBe(CONTROL_PLANE);
    expect(
      tableProps()
        .slice(count)
        .map((props) => props.selectedItemId),
    ).toEqual(
      tableProps()
        .slice(count)
        .map(() => undefined),
    );
  });

  it("shows and scrolls to a node that the address names once it appears", async () => {
    const name = `${HEALTHY}-md-0-m9x7h-m5gtb-0aaaa`;
    const { built } = await opened(`cluster.x-k8s.io/Machine/${name}`);

    expect(screen.getByTestId("capi-tree-details-absent")).toBeDefined();
    expect(rowIds()).not.toContain(MACHINE_SET);

    const machines = ownStore("Machine", built);

    act(() => {
      runInAction(() =>
        machines.items.push(
          changed("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`, (object) => {
            object.metadata.name = name;
          }),
        ),
      );
    });

    expect(rowIds()).toContain(`cluster.x-k8s.io/Machine/${name}`);
    expect(lastTable().selectedItemId).toBe(`cluster.x-k8s.io/Machine/${name}`);
    expect(drawerTitle()).toBe(`Machine: ${name}`);
  });

  it("brings the row of the node of the address whole into view once the element of the list has its height", async () => {
    await opened(MACHINE);

    const list = layOut(0);

    // The list has no height yet: the page scrolls nothing, and asks for another frame.
    nextFrame();
    nextFrame();
    expect(list.scrollTop).toBe(0);

    // The list gets its height, as the layout of the host gives it.
    (list as { clientHeight: number }).clientHeight = 3 * ROW_HEIGHT;
    nextFrame();

    const index = rowIds().indexOf(MACHINE);

    expect(index).toBeGreaterThan(3);
    expect(list.scrollTop).toBe((index + 1) * ROW_HEIGHT - 3 * ROW_HEIGHT);
  });

  it("brings the row that a key move leaves partly in view whole into view, by the scroll of the list", async () => {
    await opened();

    // Three rows and a part of the fourth in view.
    const list = layOut(3 * ROW_HEIGHT + 10);

    for (let move = 0; move < 2; move++) {
      fireEvent.keyDown(tree(), { key: "ArrowDown" });
      nextFrame();
      expect(list.scrollTop).toBe(0);
    }
    fireEvent.keyDown(tree(), { key: "ArrowDown" });
    nextFrame();
    expect(list.scrollTop).toBe(4 * ROW_HEIGHT - (3 * ROW_HEIGHT + 10));

    // A move up to a row above the view brings its top to the top of the view.
    list.scrollTop = 2 * ROW_HEIGHT;
    fireEvent.keyDown(tree(), { key: "Home" });
    nextFrame();
    expect(list.scrollTop).toBe(0);
  });

  it("keeps the rows in view in place, in a layout effect, when the reads insert or remove rows above the first row in view", async () => {
    const { built } = await opened(MACHINE);

    nextFrame();

    const list = layOut(5 * ROW_HEIGHT);
    const before = rowIds();
    const first = before.indexOf(OTHER_MACHINE) + 1;
    const machines = ownStore("Machine", built);
    const added = changed("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`, (object) => {
      object.metadata.name = `${HEALTHY}-md-0-m9x7h-m5gtb-0aaaa`;
    });

    list.scrollTop = first * ROW_HEIGHT;
    // A Machine that sorts before the others arrives under the MachineSet, above the first row in view.
    act(() => {
      runInAction(() => machines.items.push(added));
    });
    expect(rowIds().indexOf(`cluster.x-k8s.io/Machine/${HEALTHY}-md-0-m9x7h-m5gtb-0aaaa`)).toBeLessThan(first);
    expect(rowIds()).toHaveLength(before.length + 1);
    expect(list.scrollTop).toBe((first + 1) * ROW_HEIGHT);

    // It goes, and the rows in view stay in place.
    act(() => {
      runInAction(() => machines.items.replace(machines.items.filter((machine) => machine !== added)));
    });
    expect(rowIds()).toEqual(before);
    expect(list.scrollTop).toBe(first * ROW_HEIGHT);

    // An expansion moves no row in view and scrolls nothing.
    fireEvent.click(within(rowOf("virtual:health-checks")).getByTestId("capi-tree-expander"));
    expect(rowIds().length).toBeGreaterThan(before.length);
    expect(list.scrollTop).toBe(first * ROW_HEIGHT);
  });

  it("keeps the first row in view in place when rows go above it at the end of the list, whose scroll the browser clamps to the shorter list", async () => {
    const { built } = await opened(MACHINE);

    nextFrame();

    // A list three rows high, scrolled to its end, the user sitting at the bottom of the tree.
    const list = layOutClamped(3 * ROW_HEIGHT);

    list.scrollTop = 1_000_000;

    const before = rowIds();
    const first = before[Math.floor(list.scrollTop / ROW_HEIGHT)];

    expect(first).toBe("cluster.x-k8s.io/ClusterClass/quick-start");
    expect(before.indexOf(OTHER_MACHINE)).toBeLessThan(before.indexOf(first));

    // The other Machine goes, above the first row in view, with its infrastructure machine and its bootstrap config,
    // as the watches bring their deletion.
    const other = `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`;

    act(() => {
      runInAction(() => {
        for (const kind of ["Machine", "DevMachine", "KubeadmConfig"]) {
          const store = ownStore(kind, built);

          store.items.replace(store.items.filter((object) => object.getName() !== other));
        }
      });
    });

    const after = rowIds();

    expect(after).not.toContain(OTHER_MACHINE);
    expect(after[Math.floor(list.scrollTop / ROW_HEIGHT)]).toBe(first);
  });

  it("keeps the first row in view in place, cut at its top, when a row arrives above it at the end of the list, which the table of the host draws in the commit after the page", async () => {
    const { built } = await opened(MACHINE);

    nextFrame();

    // A list a little shorter than three rows, scrolled to its end, the first row in view cut by 5 px at its top, as
    // the session of the tree has it when it creates its Machine (step 6).
    const list = layOutClamped(3 * ROW_HEIGHT - 5);

    list.scrollTop = 1_000_000;

    const before = rowIds();
    const offset = list.scrollTop;
    const first = before[Math.floor(offset / ROW_HEIGHT)];
    const machines = ownStore("Machine", built);
    const added = changed("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`, (object) => {
      object.metadata.name = `${HEALTHY}-md-0-m9x7h-m5gtb-0aaaa`;
    });

    expect(offset % ROW_HEIGHT).toBe(5);

    // A Machine that sorts before the others arrives under the MachineSet, above the first row in view, as a watch
    // brings it: the list grows by its row, and the page scrolls by it, in the commit in which the table draws it.
    act(() => {
      runInAction(() => machines.items.push(added));
    });

    const after = rowIds();

    expect(after).toHaveLength(before.length + 1);
    expect(after.indexOf(`cluster.x-k8s.io/Machine/${HEALTHY}-md-0-m9x7h-m5gtb-0aaaa`)).toBeLessThan(
      after.indexOf(first),
    );
    expect(after[Math.floor(list.scrollTop / ROW_HEIGHT)]).toBe(first);
    expect(list.scrollTop).toBe(offset + ROW_HEIGHT);
  });

  it("gives no selectedItemId and sets no scroll after a search that keeps the row of the active node out of view", async () => {
    await opened(MACHINE);

    // The row of the address is brought into view.
    const list = layOut(3 * ROW_HEIGHT);

    nextFrame();
    expect(list.scrollTop).toBeGreaterThan(0);

    // The user scrolls back to the top: the window of the list draws its first three rows, and the row of the Machine,
    // the active node, is out of it.
    list.scrollTop = 0;
    host.drawnRows = (ids) => ids.slice(0, 3);

    const count = table.mock.calls.length;

    fireEvent.change(search(), { target: { value: "2xxxg" } });

    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT, MACHINE_SET, MACHINE, DEV_MACHINE, CONFIG]);
    expect(
      tableProps()
        .slice(count)
        .map((props) => props.selectedItemId),
    ).toEqual(
      tableProps()
        .slice(count)
        .map(() => undefined),
    );
    nextFrame();
    expect(list.scrollTop).toBe(0);
    expect(tree().getAttribute("aria-activedescendant")).toBeNull();
  });
});

describe("the keys and the focus of the tree (P18)", () => {
  it("is a treegrid with its label and the one stop of Tab of the tree, which takes the keys of a tree, their default prevented", async () => {
    const { params } = await opened();
    const element = tree();

    expect(element.getAttribute("role")).toBe("treegrid");
    expect(element.getAttribute("aria-label")).toBe("Tree of the Cluster freelens-capi-healthy");
    expect(element.tabIndex).toBe(0);
    expect(
      [...element.querySelectorAll<HTMLElement>("button, a, input, [tabindex]")].filter((each) => each.tabIndex >= 0),
    ).toEqual([]);

    layOut(3 * ROW_HEIGHT);

    const rows = rowIds();
    const active = () => element.getAttribute("aria-activedescendant");
    const press = (key: string) => {
      const kept = fireEvent.keyDown(element, { key });

      nextFrame();
      return kept;
    };

    expect(active()).toBe(rowDomId(ROOT));
    expect(press("ArrowDown")).toBe(false);
    expect(active()).toBe(rowDomId(rows[1]));
    expect(press("ArrowUp")).toBe(false);
    expect(active()).toBe(rowDomId(ROOT));
    expect(press("End")).toBe(false);
    expect(active()).toBe(rowDomId(rows[rows.length - 1]));
    expect(press("Home")).toBe(false);
    expect(active()).toBe(rowDomId(ROOT));
    // A window of the list holds three rows.
    expect(press("PageDown")).toBe(false);
    expect(active()).toBe(rowDomId(rows[3]));
    expect(press("PageUp")).toBe(false);
    expect(active()).toBe(rowDomId(ROOT));

    // Right expands the Workers, Left collapses them, and Left again goes to the Cluster.
    press("PageDown");
    expect(active()).toBe(rowDomId(WORKERS));
    expect(press("ArrowRight")).toBe(false);
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("true");
    expect(rowIds()).toContain(DEPLOYMENT);
    expect(press("ArrowLeft")).toBe(false);
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("false");
    expect(press("ArrowLeft")).toBe(false);
    expect(active()).toBe(rowDomId(ROOT));

    // Enter opens the details of an object.
    press("ArrowDown");
    expect(press("Enter")).toBe(false);
    expect(params.details.get()).toBe(DEV_CLUSTER);

    // A key that the tree does not take keeps its default.
    expect(fireEvent.keyDown(element, { key: "a" })).toBe(true);
  });

  it("gives the focus to the element of the tree as it is drawn, with no scroll, unless a control holds it, as the search in which the user typed while the tree loaded", async () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");

    onTestFinished(() => focus.mockRestore());
    await opened();

    const at = focus.mock.contexts.indexOf(tree());

    expect(document.activeElement).toBe(tree());
    expect(at).toBeGreaterThan(-1);
    expect(focus.mock.calls[at]).toEqual([{ preventScroll: true }]);
    cleanup();

    serveTree(objectsOfStates(["healthy"]));

    const release = host.deferLoads();

    render(pageOf(paramsOf()));
    await settle();
    expect(screen.getByTestId("capi-tree-loading")).toBeDefined();
    search().focus();
    release();
    await settle();

    expect(screen.getByTestId("capi-tree")).toBeDefined();
    expect(document.activeElement).toBe(search());
  });

  it("owns the rows that the virtual list draws, in their order in the document, by aria-owns, and again once the list draws other rows on a scroll", async () => {
    await opened();

    const owned = () => tree().getAttribute("aria-owns")?.split(" ");

    expect(owned()).toEqual(rowElements().map((row) => row.id));
    expect(owned()).toEqual(rowIds().map(rowDomId));

    // The list draws another window of rows, on a scroll, with no render of the page.
    act(() => host.scrollRows((ids) => ids.slice(2, 5)));
    await settle();

    expect(rowElements()).toHaveLength(3);
    expect(owned()).toEqual(rowIds().slice(2, 5).map(rowDomId));

    // An expansion, which the page renders, inserts rows: they are owned in their order.
    host.drawnRows = undefined;
    fireEvent.click(within(rowOf(WORKERS)).getByTestId("capi-tree-expander"));
    await settle();

    expect(rowIds()).toContain(DEPLOYMENT);
    expect(owned()).toEqual(rowElements().map((row) => row.id));
    expect(owned()).toEqual(rowIds().map(rowDomId));
  });

  it("owns no row and names none once a search that matches nothing leaves the list with no row", async () => {
    await opened();
    nextFrame();

    expect(tree().getAttribute("aria-owns")).not.toBeNull();
    expect(tree().getAttribute("aria-activedescendant")).not.toBeNull();

    fireEvent.change(search(), { target: { value: "no-such-word" } });
    await settle();

    expect(rowIds()).toEqual([]);
    expect(rowElements()).toHaveLength(0);
    expect(screen.getByTestId("capi-tree-matches").textContent).toBe("0 nodes match");
    expect(tree().hasAttribute("aria-owns")).toBe(false);
    expect(tree().hasAttribute("aria-activedescendant")).toBe(false);
  });

  it("makes the nearest node above the active node active once the reads remove it, never the Cluster, and the next key moves from there", async () => {
    const { built } = await opened(OTHER_MACHINE);

    nextFrame();
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(OTHER_MACHINE));

    // The Machine goes, with its infrastructure machine and its bootstrap config, as the watches bring their deletion.
    act(() => {
      runInAction(() => {
        for (const kind of ["Machine", "DevMachine", "KubeadmConfig"]) {
          const store = ownStore(kind, built);

          store.items.replace(store.items.filter((object) => object.getName() !== `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`));
        }
      });
    });

    expect(rowIds()).not.toContain(OTHER_MACHINE);
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(MACHINE_SET));
    fireEvent.keyDown(tree(), { key: "ArrowDown" });
    nextFrame();
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(MACHINE));
  });

  it("names no row in aria-activedescendant while the row of the active node is not drawn", async () => {
    await opened();

    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(ROOT));

    host.drawnRows = (ids) => ids.slice(1);
    fireEvent.change(search(), { target: { value: "x" } });
    fireEvent.change(search(), { target: { value: "" } });

    expect(tree().getAttribute("aria-activedescendant")).toBeNull();
  });

  it("gives the names and the buttons of the rows no stop of Tab and no focus on a press, and a click on one gives the focus to the tree with preventScroll", async () => {
    await opened();

    const element = tree();
    const names = within(element).getAllByTestId("capi-tree-name-button");
    const expanders = within(element).getAllByTestId("capi-tree-expander");

    expect(names.length).toBeGreaterThan(1);
    expect(expanders.length).toBeGreaterThan(1);
    for (const button of [...names, ...expanders]) {
      expect(button.tabIndex).toBe(-1);
      // The default of the press, which would give the button the focus, is prevented.
      expect(fireEvent.mouseDown(button)).toBe(false);
    }

    const focus = vi.spyOn(element, "focus");

    fireEvent.click(within(rowOf(CONTROL_PLANE)).getByTestId("capi-tree-name-button"));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(element);

    focus.mockClear();
    element.blur();
    fireEvent.click(within(rowOf(WORKERS)).getByTestId("capi-tree-expander"));
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(document.activeElement).toBe(element);
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("true");
  });
});

describe("the details of a node (P15, P17)", () => {
  it("open over the tree on a click on the row of a node, which stops there, titled by its kind and its name, and show another node on a click on another row", async () => {
    const { params } = await opened();

    fireEvent.click(rowOf(DEV_CLUSTER));
    expect(params.details.get()).toBe(DEV_CLUSTER);
    expect(drawerTitle()).toBe("DevCluster: freelens-capi-healthy-8fgcf");
    expect(rowOf(DEV_CLUSTER).getAttribute("aria-selected")).toBe("true");

    fireEvent.click(rowOf(CONTROL_PLANE));
    expect(params.details.get()).toBe(CONTROL_PLANE);
    expect(drawerTitle()).toBe("KubeadmControlPlane: freelens-capi-healthy-d2lgq");
    expect(screen.getAllByTestId("capi-tree-details")).toHaveLength(1);
    expect(rowOf(DEV_CLUSTER).getAttribute("aria-selected")).toBe("false");
  });

  it("stay open on a click on a virtual row, which expands it", async () => {
    const { params } = await opened(DEV_CLUSTER);

    fireEvent.click(rowOf(WORKERS));

    expect(params.details.get()).toBe(DEV_CLUSTER);
    expect(drawerTitle()).toBe("DevCluster: freelens-capi-healthy-8fgcf");
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("true");
  });

  it("close the details of the host first on a click on a row while kube-details holds a value, and not while it holds none", async () => {
    const { params } = await opened();

    runInAction(() => host.params.set("kube-details", "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclusters/x"));
    fireEvent.click(rowOf(DEV_CLUSTER));

    expect(host.hideDetails).toHaveBeenCalledTimes(1);
    expect(host.hideDetails.mock.invocationCallOrder[0]).toBeLessThan(params.details.set.mock.invocationCallOrder[0]);
    expect(params.details.get()).toBe(DEV_CLUSTER);

    // `hideDetails` left the parameter with an empty value.
    host.hideDetails.mockClear();
    fireEvent.click(rowOf(CONTROL_PLANE));
    expect(host.hideDetails).not.toHaveBeenCalled();
    expect(params.details.get()).toBe(CONTROL_PLANE);
  });

  it("of a node of Cluster API open no details of the host, and those of a node of a provider link to them", async () => {
    await opened();

    fireEvent.click(rowOf(CONTROL_PLANE));
    expect(screen.getByTestId("capi-node-details")).toBeDefined();
    expect(host.showDetails).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    expect(host.params.get("kube-details") ?? "").toBe("");

    fireEvent.click(rowOf(DEV_CLUSTER));

    const row = within(screen.getByTestId("capi-tree-details"))
      .getAllByTestId("capi-node-fact")
      .find((fact) => fact.querySelector("[data-drawer-item-name]")?.textContent === "In Freelens");
    const link = row?.querySelector("a");

    expect(link?.textContent).toBe(`DevCluster ${HEALTHY}-8fgcf`);
    expect(link?.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(`/apis/test/DevCluster/${HEALTHY}/${HEALTHY}-8fgcf`)}`,
    );

    // The link opens the details of the host over those of the node, and the click stops at it.
    fireEvent.click(link as HTMLAnchorElement);
    expect(host.navigate).toHaveBeenCalledWith(link?.getAttribute("href"));
    expect(screen.getByTestId("capi-tree-details")).toBeDefined();
  });

  it("of the root are those of a Cluster, from the read of the tree, without their row Tree", async () => {
    await opened(ROOT);

    expect(drawerTitle()).toBe("Cluster: freelens-capi-healthy");
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-details-section-tree")).toBeNull();
    expect(screen.queryByTestId("capi-details-open-tree")).toBeNull();
  });

  it("of a KubeadmControlPlane show the sections of its own page after those of its node, each object that they name its node, the template that it was made from text, and no fact of their own (SPEC-0011, P5)", async () => {
    const { params } = await opened(CONTROL_PLANE);
    const details = screen.getByTestId("capi-node-details");
    const parts = [...details.querySelectorAll('[data-testid*="-section-"], [data-testid*="-place-"]')];

    expect(parts.map((part) => part.getAttribute("data-testid"))).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-control-plane-place-topology",
      "capi-control-plane-place-made-from",
      "capi-details-section-status",
      "capi-control-plane-section-replicas",
      "capi-control-plane-section-members",
      "capi-control-plane-section-rollout",
      "capi-control-plane-section-remediation",
      "capi-control-plane-section-versions",
      "capi-control-plane-section-certificates",
      "capi-control-plane-section-template",
      "capi-details-section-conditions",
      // The events of the control plane, last, as those of the object of any other node (SPEC-0017, P1).
      "capi-details-section-events",
    ]);
    expect(within(details).queryByTestId("capi-node-fact")).toBeNull();
    expect(within(within(details).getByTestId("capi-control-plane-place-made-from")).queryByRole("button")).toBeNull();

    fireEvent.click(
      within(within(details).getByTestId("capi-control-plane-infrastructure-reference")).getByRole("button"),
    );
    expect(params.details.get()).toBe(`infrastructure.cluster.x-k8s.io/DevMachineTemplate/${HEALTHY}-rclml`);
    expect(drawerTitle()).toBe(`DevMachineTemplate: ${HEALTHY}-rclml`);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("of a KubeadmControlPlane select the node of a member from its name in the Certificates (SPEC-0011, P12)", async () => {
    const { params } = await opened(CONTROL_PLANE);
    const member = screen.getByTestId("capi-control-plane-certificates-member");

    fireEvent.click(within(member).getByRole("button", { name: `Open Machine ${HEALTHY}-d2lgq-zqlcx` }));
    expect(params.details.get()).toBe(`cluster.x-k8s.io/Machine/${HEALTHY}-d2lgq-zqlcx`);
    expect(drawerTitle()).toBe(`Machine: ${HEALTHY}-d2lgq-zqlcx`);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("of a Machine have the actions on it over the read of the tree, which tells the last of a control plane, and no other node has them (SPEC-0021, P1, P4)", async () => {
    await opened(`cluster.x-k8s.io/Machine/${HEALTHY}-d2lgq-zqlcx`);

    const icon = screen.getByRole("button", { name: `Delete Machine ${HEALTHY}-d2lgq-zqlcx` });

    expect(document.getElementById(icon.getAttribute("aria-describedby") ?? "")?.textContent).toMatch(
      /^It is the last control plane Machine:/,
    );
    // The menu of the marks is beside it, over the same read.
    await act(async () => screen.getByRole("button", { name: "More actions" }).click());

    const force = screen.getByRole("menuitem", { name: "Force remediation" });

    expect(document.getElementById(force.getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "It is the only Machine of its control plane, which cannot replace it.",
    );
    fireEvent.click(rowOf(CONTROL_PLANE));
    expect(screen.queryByTestId("capi-machine-delete")).toBeNull();
    expect(screen.queryByTestId("capi-machine-marks")).toBeNull();
  });

  it("of a Machine that its control plane holds say so on the stage of its deletion, as on the page of the Machines (SPEC-0021, P7)", async () => {
    const name = `${HEALTHY}-d2lgq-zqlcx`;
    const conditionOf = (machine: Writable, type: string) =>
      machine.status.conditions.find((each: Writable) => each.type === type);
    const going = changed("Machine", name, (machine) => {
      machine.metadata.deletionTimestamp = new Date(CAPTURE - 60_000).toISOString();
      machine.status.conditions = [
        ...machine.status.conditions.filter((each: Writable) => each.type !== "Deleting"),
        { type: "Deleting", status: "True", reason: "WaitingForPreTerminateHook", message: "" },
      ];
    });
    const other = changed("Machine", name, (machine) => {
      machine.metadata.name = "the-other";
      conditionOf(machine, "EtcdMemberHealthy").status = "False";
    });

    serveTree([
      ...objectsOfStates(["healthy"]).filter((object) => object.getName() !== name || object.kind !== "Machine"),
      going,
      other,
    ]);
    render(pageOf(paramsOf(ADDRESS, `cluster.x-k8s.io/Machine/${name}`)));
    await settle();

    expect(screen.getByTestId("capi-machine-stage-held").textContent).toBe(
      "Its control plane holds it: etcd, its database, has 0 healthy of the 1 member that stays, and needs 1. Not healthy: the-other.",
    );
  });

  it("of a ClusterClass show the sections of its own page after those of its node, its Cluster counted alone and as text, and no fact of their own (SPEC-0012, P7)", async () => {
    const TOPOLOGY = "freelens-capi-topology-states";

    serveTree(objectsOfStates(["topology-states"]));
    render(pageOf(paramsOf(`${TOPOLOGY}/${TOPOLOGY}`, "cluster.x-k8s.io/ClusterClass/topology-full")));
    await settle();

    const details = screen.getByTestId("capi-node-details");

    expect([...details.children].map((part) => part.getAttribute("data-testid"))).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-details-section-status",
      "capi-class-details-clusters",
      "capi-class-details-versions",
      "capi-class-details-infrastructure",
      "capi-class-details-control-plane",
      "capi-class-details-workers",
      "capi-class-details-availability-gates",
      "capi-class-details-variables",
      "capi-class-details-patches",
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
    expect(within(details).queryByTestId("capi-node-fact")).toBeNull();
    expect(within(details).getByTestId("capi-class-details-use-it").textContent).toMatch(
      /1 Cluster: 1 .*counted in this tree alone/,
    );
    // No button of the tree opens another page.
    expect(details.querySelectorAll('[data-capi-opens^="class:"], [data-capi-opens^="cluster:"], a')).toHaveLength(0);
  });

  it("of a MachinePool show the sections of its own page after those of its node, its Machines as text, its KubeadmConfig with its mark, each object that they name its node, and no fact of their own (SPEC-0010, P1, P9, P11)", async () => {
    const pool = `cluster.x-k8s.io/MachinePool/${POOLS}-mp-0-th24z`;
    const config = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${POOLS}-mp-0-p8zd8`;

    serveTree(objectsOfStates(["machine-pools"]));

    const params = paramsOf(`${POOLS}/${POOLS}`, pool);

    render(pageOf(params));
    await settle();

    const details = screen.getByTestId("capi-node-details");
    const parts = [...details.querySelectorAll('[data-testid*="-section-"], [data-testid$="-place-topology"]')];

    expect(parts.map((part) => part.getAttribute("data-testid"))).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-machine-pool-place-topology",
      "capi-details-section-status",
      "capi-machine-pool-section-replicas",
      "capi-machine-pool-section-nodes",
      "capi-machine-pool-section-machines",
      "capi-machine-pool-section-versions",
      "capi-machine-pool-section-bootstrap",
      "capi-machine-pool-section-infrastructure",
      "capi-machine-pool-section-template",
      "capi-machine-pool-section-provider-ids",
      "capi-details-section-conditions",
      // The events of the pool, last, as those of the object of any other node (SPEC-0017, P1).
      "capi-details-section-events",
    ]);
    expect(within(details).queryByTestId("capi-node-fact")).toBeNull();

    const counts = within(details).getByTestId("capi-machine-pool-machine-counts");

    expect(counts.textContent).toBe("1 Machine: 1 Unhealthy");
    expect(within(details).queryByTestId("capi-machine-pool-open-machines")).toBeNull();
    // The health of the KubeadmConfig, from the status that the tree gave its node.
    expect(within(details).getByTestId("capi-machine-pool-bootstrap-mark").textContent).toBe("Healthy");

    fireEvent.click(within(within(details).getByTestId("capi-machine-pool-bootstrap-reference")).getByRole("button"));
    expect(params.details.get()).toBe(config);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("of a MachineDeployment show the sections of its own page after those of its node, each MachineSet and each template its node, its Machines as text, and no fact of their own (SPEC-0009, P7, P10, P11)", async () => {
    const { params } = await opened(DEPLOYMENT);
    const details = screen.getByTestId("capi-node-details");
    const parts = [
      ...details.querySelectorAll(
        '[data-testid*="-section-"], [data-testid$="-place-topology"], [data-testid$="-place-selector"]',
      ),
    ];

    expect(parts.map((part) => part.getAttribute("data-testid"))).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-machine-deployment-place-topology",
      "capi-machine-deployment-place-selector",
      "capi-details-section-status",
      "capi-machine-deployment-section-replicas",
      "capi-machine-deployment-section-versions",
      "capi-machine-deployment-section-rollout",
      "capi-machine-deployment-section-machines",
      "capi-machine-deployment-section-template",
      "capi-machine-deployment-section-remediation",
      "capi-details-section-conditions",
      // The events of the node come last, as in every drawer (SPEC-0017, P1).
      "capi-details-section-events",
    ]);
    expect(within(details).queryByTestId("capi-node-fact")).toBeNull();
    expect(within(details).getByTestId("capi-machine-deployment-machine-counts").textContent).toBe(
      "2 Machines: 2 Healthy",
    );
    expect(
      within(within(details).getByTestId("capi-machine-deployment-section-machines")).queryByRole("button"),
    ).toBeNull();

    // A template, and then a MachineSet: each selects its node, with no navigation of the host.
    for (const id of ["bootstrap", "infrastructure"]) {
      const reference = within(details).getByTestId(`capi-machine-deployment-${id}-reference`);

      expect(within(reference).getByRole("button").getAttribute("data-capi-opens")).toMatch(/^node:/);
    }
    fireEvent.click(within(within(details).getByTestId("capi-machine-deployment-set")).getByRole("button"));
    expect(params.details.get()).toBe(MACHINE_SET);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("of a MachineSet show the sections of its own page after those of its node, its MachineDeployment and each template its node, its Machines as text, and no fact of their own (SPEC-0009, P7, P10, P11)", async () => {
    const { params } = await opened(MACHINE_SET);
    const details = screen.getByTestId("capi-node-details");
    const parts = [
      ...details.querySelectorAll(
        '[data-testid*="-section-"], [data-testid$="-place-topology"], [data-testid$="-place-selector"], [data-testid$="-place-revision"]',
      ),
    ];

    expect(parts.map((part) => part.getAttribute("data-testid"))).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-machine-set-place-topology",
      "capi-machine-set-place-selector",
      "capi-machine-set-place-revision",
      "capi-details-section-status",
      "capi-machine-set-section-replicas",
      "capi-machine-set-section-versions",
      "capi-machine-set-section-machines",
      "capi-machine-set-section-template",
      "capi-machine-set-section-remediation",
      "capi-details-section-conditions",
      // The events of the node come last, as in every drawer (SPEC-0017, P1).
      "capi-details-section-events",
    ]);
    expect(within(details).queryByTestId("capi-node-fact")).toBeNull();
    expect(within(details).getByTestId("capi-machine-set-machine-counts").textContent).toBe("2 Machines: 2 Healthy");
    expect(within(within(details).getByTestId("capi-machine-set-section-machines")).queryByRole("button")).toBeNull();

    // Each template, and then the MachineDeployment: each selects its node, with no navigation of the host.
    for (const id of ["bootstrap", "infrastructure"]) {
      const reference = within(details).getByTestId(`capi-machine-set-${id}-reference`);

      expect(within(reference).getByRole("button").getAttribute("data-capi-opens")).toMatch(/^node:/);
    }
    fireEvent.click(
      within(within(details).getByTestId("capi-machine-set-section-replicas")).getByRole("button", {
        name: "set by its MachineDeployment",
      }),
    );
    expect(params.details.get()).toBe(DEPLOYMENT);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("of a MachineHealthCheck show the sections of its own page after those of its node, each target its node, and no button that opens a page, nor a fact of its own (SPEC-0013, P6)", async () => {
    const check = `cluster.x-k8s.io/MachineHealthCheck/${HEALTHY}-md-0-m9x7h`;
    const { params } = await opened(check);
    const details = screen.getByTestId("capi-node-details");
    const parts = [
      ...details.querySelectorAll(
        '[data-testid*="-section-"], [data-testid$="-place-topology"], [data-testid$="-place-set-by"]',
      ),
    ];

    expect(parts.map((part) => part.getAttribute("data-testid"))).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-machine-health-check-place-topology",
      "capi-machine-health-check-place-set-by",
      "capi-details-section-status",
      "capi-machine-health-check-section-targets",
      "capi-machine-health-check-section-unhealthy",
      "capi-machine-health-check-section-remediation",
      "capi-machine-health-check-section-checks",
      "capi-details-section-conditions",
      // The events of the node come last, as in every drawer (SPEC-0017, P1).
      "capi-details-section-events",
    ]);
    expect(within(details).queryByTestId("capi-node-fact")).toBeNull();
    expect(within(details).getByTestId("capi-machine-health-check-watched-count").textContent).toBe("2 Machines");
    for (const button of details.querySelectorAll("[data-capi-opens]")) {
      expect(button.getAttribute("data-capi-opens")).toMatch(/^node:/);
    }

    // A target selects its node, with no navigation of the host.
    const targets = within(within(details).getByTestId("capi-machine-health-check-watched")).getAllByRole("button");

    expect(targets).toHaveLength(2);
    fireEvent.click(targets[0]);
    expect(params.details.get()).toBe(targets[0].getAttribute("data-capi-opens")?.slice("node:".length));
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("close on the icon of the drawer, and give the focus back to the tree once the row of the node is in view", async () => {
    const { params } = await opened();

    fireEvent.click(rowOf(DEV_CLUSTER));

    const close = screen.getByTestId("capi-tree-details-close");

    // The press gives the focus to the icon, which is in the details.
    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);

    expect(params.details.get()).toBe("");
    expect(screen.queryByTestId("capi-tree-details")).toBeNull();
    expect(lastTable().selectedItemId).toBe(DEV_CLUSTER);
    expect(document.activeElement).not.toBe(tree());

    layOut(5 * ROW_HEIGHT);
    nextFrame();

    expect(lastTable().selectedItemId).toBeUndefined();
    expect(document.activeElement).toBe(tree());
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(DEV_CLUSTER));
  });

  it("close on Escape, through the listener of the drawer on the window, with the focus back on the tree", async () => {
    const { params } = await opened(DEV_CLUSTER);

    layOut(5 * ROW_HEIGHT);
    nextFrame();
    escapeIn(window);

    expect(params.details.get()).toBe("");
    nextFrame();
    expect(document.activeElement).toBe(tree());
  });

  it("close on a click outside, with the focus back on the tree when the click leaves it on the body, and kept on the search after a click on it", async () => {
    const { params } = await opened();

    layOut(5 * ROW_HEIGHT);
    fireEvent.click(rowOf(DEV_CLUSTER));
    (document.activeElement as HTMLElement | null)?.blur();

    const title = screen.getByTestId("capi-tree-title");

    fireEvent.mouseDown(title);
    fireEvent.click(title);
    expect(params.details.get()).toBe("");
    nextFrame();
    expect(document.activeElement).toBe(tree());

    fireEvent.click(rowOf(DEV_CLUSTER));
    nextFrame();

    const input = search();

    fireEvent.mouseDown(input);
    input.focus();
    fireEvent.click(input);
    expect(params.details.get()).toBe("");
    nextFrame();
    expect(document.activeElement).toBe(input);
  });

  it("say that a value that names no node names none, as written, and that a node is not in the tree, or no longer", async () => {
    await opened("not-a-node");

    expect(drawerTitle()).toBe("Details");
    expect(screen.getByTestId("capi-tree-details-invalid").textContent).toBe(
      'The address names no object: the value of details is "not-a-node", which is not <group>/<Kind>/<name>, or <group>/<Kind>/<namespace>/<name> for a class in another namespace.',
    );
    cleanup();

    const params = paramsOf(ADDRESS, "cluster.x-k8s.io/Machine/none");
    const built = host.builtStores.length;

    render(pageOf(params));
    await settle();
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      "No such object is in the tree of the Cluster freelens-capi-healthy/freelens-capi-healthy, which was read: Machine none.",
    );

    // A Machine that was in the tree goes, while its details are open.
    act(() => params.details.set(OTHER_MACHINE));
    expect(drawerTitle()).toBe(`Machine: ${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`);

    const machines = ownStore("Machine", built);

    act(() => {
      runInAction(() =>
        machines.items.replace(
          machines.items.filter((machine) => machine.getName() !== `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`),
        ),
      );
    });
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      `No such object is in the tree of the Cluster freelens-capi-healthy/freelens-capi-healthy any longer: Machine ${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9 was there, and is gone.`,
    );
  });
});

describe("Pause and Resume at the root of the tree (SPEC-0019, P2, P6)", () => {
  const PAUSED = "freelens-capi-paused";

  // The tree of the state `paused`, or of `healthy`, with the details of a node open.
  async function openedOn(name: string, details: string) {
    const built = host.builtStores.length;

    serveTree(objectsOfStates([name === PAUSED ? "paused" : "healthy"]));
    render(
      <>
        {pageOf(paramsOf(`${name}/${name}`, details))}
        <ActionDialog />
      </>,
    );
    await settle();
    return ownStore("Cluster", built);
  }

  const icons = () =>
    ["capi-pause", "capi-resume"].filter(
      (testId) => within(screen.getByTestId("capi-tree-details")).queryByTestId(testId) !== null,
    );

  afterEach(() => act(() => closeAction()));

  it("are in the toolbar of the root, as the Cluster has them", async () => {
    await openedOn(HEALTHY, ROOT);
    expect(icons()).toEqual(["capi-pause"]);
    cleanup();

    await openedOn(PAUSED, `cluster.x-k8s.io/Cluster/${PAUSED}`);
    expect(icons()).toEqual(["capi-resume"]);
  });

  it.each([
    ["another object", MACHINE],
    ["a Cluster that is not the root", "cluster.x-k8s.io/Cluster/another"],
  ])("are not in that of %s", async (_name, details) => {
    await openedOn(HEALTHY, details);

    expect(screen.getByTestId("capi-tree-details")).toBeDefined();
    expect(icons()).toEqual([]);
  });

  it("count every object that the tree read, and send nobody to it", async () => {
    await openedOn(PAUSED, `cluster.x-k8s.io/Cluster/${PAUSED}`);

    const row = screen.getByTestId("capi-details-paused-objects").textContent;

    expect(row).toMatch(/^Paused objects12 of 12 say that they are paused/);
    expect(row).not.toContain("The tree counts");
  });

  it("follow the store in an open confirmation, which reads the tree again and not that of the render that opened it", async () => {
    const clusters = await openedOn(HEALTHY, ROOT);

    host.answer.mockImplementation(() => ({ status: 200, body: { status: { allowed: true } } }));
    await act(async () => void fireEvent.click(screen.getByTestId("capi-pause")));
    expect(screen.getByTestId("capi-action-state").dataset.state).toBe("ready");

    await act(async () =>
      runInAction(() =>
        clusters.items.replace(
          clusters.items.map((item) => {
            const copy = structuredClone(JSON.parse(JSON.stringify(item))) as Writable;

            copy.metadata.resourceVersion = "999999";
            copy.spec = { ...copy.spec, paused: true };
            return hostObject(copy);
          }),
        ),
      ),
    );

    expect(screen.getByTestId("capi-action-state").textContent).toBe("This Cluster is paused already.");
    expect(icons()).toEqual(["capi-resume"]);
  });

  it.each([
    ["the answer of the API server", true],
    ["the change of the Cluster in the store", false],
  ])("give the focus to Resume once the pause was accepted, when %s comes first", async (_name, answerFirst) => {
    const clusters = await openedOn(HEALTHY, ROOT);
    const [cluster] = clusters.items;
    const paused = structuredClone(JSON.parse(JSON.stringify(cluster))) as Writable;
    let answer = () => undefined as unknown;

    paused.metadata.resourceVersion = "999999";
    paused.spec = { ...paused.spec, paused: true };
    host.answer.mockImplementation(({ method }) =>
      method === "PATCH"
        ? new Promise((resolve) => {
            answer = () => resolve({ status: 200, body: structuredClone(paused) });
          })
        : { status: 200, body: { status: { allowed: true } } },
    );

    act(() => screen.getByTestId("capi-pause").focus());
    await act(async () => void fireEvent.click(screen.getByTestId("capi-pause")));

    const confirm = screen.getByTestId("capi-action-confirm");

    act(() => confirm.focus());
    await act(async () => void fireEvent.click(confirm));

    const steps = [
      () => act(async () => void answer()),
      () => act(async () => runInAction(() => clusters.items.replace([hostObject(paused)]))),
    ];

    for (const step of answerFirst ? steps : steps.reverse()) await step();
    expect(openedAction()).toBeUndefined();
    expect(icons()).toEqual(["capi-resume"]);
    expect(document.activeElement).toBe(screen.getByTestId("capi-resume"));
  });
});

describe("the bin in the toolbar of the details of the root (SPEC-0026, P1, P2)", () => {
  const bin = () => screen.queryByTestId<HTMLButtonElement>(DELETE_CLUSTER);

  afterEach(() => act(() => closeAction()));

  it("is there for the root, and opens the action on the Cluster of the tree with what the tree read", async () => {
    await opened(ROOT);

    const drawer = screen.getByTestId("capi-tree-details");

    expect(within(drawer).getByRole("button", { name: "Delete this Cluster" })).toBe(bin());
    expect(bin()?.hasAttribute("aria-disabled")).toBe(false);
    fireEvent.click(bin() as HTMLElement);

    const action = openedAction()?.action;

    expect(action?.title).toBe(`Delete Cluster ${HEALTHY}`);
    expect(action?.object).toMatchObject({ kind: "Cluster", namespace: HEALTHY, name: HEALTHY });
    expect(action?.plan(undefined).lists?.find(({ title }) => title === "What goes")?.lines).toContain(
      "1 MachineDeployment, with 2 Machines",
    );
    expect(drawerTitle()).toBe(`Cluster: ${HEALTHY}`);
  });

  it("is off, with why, once the Cluster is paused", async () => {
    const { built } = await opened(ROOT);
    const store = ownStore("Cluster", built);

    act(() =>
      runInAction(() =>
        store.items.replace([
          changed("Cluster", HEALTHY, (cluster) => {
            cluster.spec.paused = true;
          }),
        ]),
      ),
    );
    expect(bin()?.getAttribute("aria-disabled")).toBe("true");
    expect(document.getElementById(bin()?.getAttribute("aria-describedby") ?? "")?.textContent).toMatch(
      /^This Cluster is paused: /,
    );
  });

  it.each([
    ["a control plane", CONTROL_PLANE],
    ["a Machine", MACHINE],
    ["a node that the tree does not hold", "cluster.x-k8s.io/Machine/another"],
    ["a value that names no node", "nothing"],
  ])("is not there for %s", async (_what, id) => {
    await opened(id);
    expect(screen.getByTestId("capi-tree-details")).toBeDefined();
    expect(bin()).toBeNull();
  });

  it("goes as the details show another node, and is back with the root", async () => {
    const { params } = await opened(ROOT);

    act(() => params.details.set(MACHINE));
    expect(drawerTitle()).toMatch(/^Machine: /);
    expect(bin()).toBeNull();
    act(() => params.details.set(ROOT));
    expect(bin()).not.toBeNull();
  });
});

describe("the details of a node that the tree does not hold (P19, P23)", () => {
  const CLASSES = "freelens-capi-classes";
  const OTHER = "freelens-capi-other-classes";
  const CLASS = `cluster.x-k8s.io/ClusterClass/${CLASSES}/quick-start`;

  it("say that an object of a kind that the tree could not read is not read, with why and the notice of the kind, never that it is not in the tree, also once its Machine is gone", async () => {
    const refused = refusal("kubeadmconfigs.bootstrap.cluster.x-k8s.io");
    const built = host.builtStores.length;
    const params = paramsOf(ADDRESS, CONFIG);

    serveTree(objectsOfStates(["healthy"]), { KubeadmConfig: [refused] });
    render(pageOf(params));
    await settle();

    // The node of the KubeadmConfig that the Machine names, which the section Bootstrap opens: not read (P12).
    expect(screen.getByTestId("capi-node-unread").textContent).toContain(
      "Not read. Its kind could not be read in the namespace of the Cluster.",
    );

    // The Machine goes, while the details of its KubeadmConfig are open: the tree holds no node of it, and says that
    // it is not read, not that it is not in the tree.
    const machines = ownStore("Machine", built);

    act(() => {
      runInAction(() =>
        machines.items.replace(
          machines.items.filter((machine) => machine.getName() !== `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`),
        ),
      );
    });
    await settle();

    const config = `KubeadmConfig ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
    const words = `Not read in the tree of the Cluster ${HEALTHY}/${HEALTHY}: ${config}. Its kind could not be read in the namespace of the Cluster.`;

    expect(rowIds()).not.toContain(CONFIG);
    expect(screen.queryByTestId("capi-tree-details-absent")).toBeNull();
    expect(screen.getByTestId("capi-tree-details-unread-words").textContent).toBe(words);

    const notice = screen.getByTestId("capi-tree-details-notice").textContent;

    expect(notice).toContain("The KubeadmConfigs could not all be read");
    expect(notice).toContain(`kubeadmconfigs.bootstrap.cluster.x-k8s.io is forbidden in "${HEALTHY}"`);
    expect(notice).toContain(
      "Reading them takes get, list and watch on kubeadmconfigs of bootstrap.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    );
    // The notice over the tree keeps its own test id, once, and is the live region of what both say: the copy in the
    // drawer has no role, so that a change of the hold is announced once.
    expect(document.querySelectorAll('[data-testid^="capi-notice-"]')).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-kind-KubeadmConfig").getAttribute("role")).toBe("status");
    expect(screen.getByTestId("capi-tree-details-notice").hasAttribute("role")).toBe(false);
    expect(screen.getByTestId("capi-tree-details-unread-words").getAttribute("role")).toBe("status");
    cleanup();

    // An address that no Machine of the tree names, as one given by hand.
    serveTree(objectsOfStates(["healthy"]), { KubeadmConfig: [refused] });
    render(pageOf(paramsOf(ADDRESS, "bootstrap.cluster.x-k8s.io/KubeadmConfig/none")));
    await settle();
    expect(screen.getByTestId("capi-tree-details-unread-words").textContent).toBe(
      `Not read in the tree of the Cluster ${HEALTHY}/${HEALTHY}: KubeadmConfig none. Its kind could not be read in the namespace of the Cluster.`,
    );
  });

  it("say that an object of a kind whose definition could not be read is not read, with why and the message of the answer, where the page has no notice of the kind", async () => {
    // The identity may not list the definitions, nor get that of the DevMachines by its name: the tree never reads the
    // kind, so no read of it is held, and the page shows no notice of it.
    const message =
      'customresourcedefinitions.apiextensions.k8s.io "devmachines.infrastructure.cluster.x-k8s.io" is forbidden';
    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((each) => [each.metadata?.name, each]),
    );

    serveTree(objectsOfStates(["healthy"]));
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.crdGet.mockImplementation(async (name) => {
      if (name === "devmachines.infrastructure.cluster.x-k8s.io") {
        throw new Error("Failed to get", { cause: { kind: "Status", code: 403, message } });
      }
      return definitions.get(name) ?? null;
    });
    // A DevMachine that the tree holds no node for, as an address given by hand.
    render(pageOf(paramsOf(ADDRESS, "infrastructure.cluster.x-k8s.io/DevMachine/none")));
    await settle();

    expect(screen.queryByTestId("capi-tree-details-absent")).toBeNull();
    expect(screen.getByTestId("capi-tree-details-unread-words").textContent).toBe(
      `Not read in the tree of the Cluster ${HEALTHY}/${HEALTHY}: DevMachine none. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.`,
    );
    // The message of the answer, as the cluster wrote it, once, after the words.
    expect(
      [...screen.getByTestId("capi-tree-details-unread").querySelectorAll("p")].map((each) => each.textContent),
    ).toEqual([screen.getByTestId("capi-tree-details-unread-words").textContent, message]);
    // No notice in the drawer, and none of the kind over the tree to show again.
    expect(screen.queryByTestId("capi-tree-details-notice")).toBeNull();
    expect(document.querySelector('[data-testid="capi-notice-kind-DevMachine"]')).toBeNull();
  });

  it("say that an object of a kind that the tree read is not in the tree, when its namespace holds no such object", async () => {
    await opened("bootstrap.cluster.x-k8s.io/KubeadmConfig/none");

    expect(screen.queryByTestId("capi-tree-details-unread")).toBeNull();
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      `No such object is in the tree of the Cluster ${HEALTHY}/${HEALTHY}, which was read: KubeadmConfig none.`,
    );
  });

  it("say that an object named in a namespace where the tree does not read its kind is not read, never loading", async () => {
    await opened(`cluster.x-k8s.io/Machine/other-namespace/${HEALTHY}-x`);
    await settle();

    expect(screen.queryByTestId("capi-tree-details-loading")).toBeNull();
    expect(drawerTitle()).toBe(`Machine: other-namespace/${HEALTHY}-x`);
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      `Not read: the tree of the Cluster ${HEALTHY}/${HEALTHY} reads no Machines in the namespace other-namespace: Machine other-namespace/${HEALTHY}-x.`,
    );
  });

  it("say that the class is no longer in the tree once the class reference of the Cluster names another namespace, never loading", async () => {
    // healthy, its class in two namespaces of their own, and the class reference of its Cluster naming the first.
    const objects = structuredClone(fixtureSet("healthy")) as unknown as Writable[];
    const cluster = objects.find((object) => object.kind === "Cluster") as Writable;
    const clusterClass = objects.find((object) => object.kind === "ClusterClass") as Writable;
    const copyIn = (namespace: string) => {
      const copy = structuredClone(clusterClass);

      delete copy.metadata.uid;
      copy.metadata.namespace = namespace;
      return copy;
    };

    cluster.spec.topology.classRef.namespace = CLASSES;

    const built = host.builtStores.length;

    serveTree([
      ...objects.filter((object) => object.kind !== "ClusterClass").map(hostObject),
      hostObject(copyIn(CLASSES)),
      hostObject(copyIn(OTHER)),
    ]);
    render(pageOf(paramsOf(ADDRESS, CLASS)));
    await settle();

    expect(drawerTitle()).toBe(`ClusterClass: ${CLASSES}/quick-start`);
    expect(screen.getByTestId("capi-node-details")).toBeDefined();

    // The class reference names another namespace, as a watch brings the Cluster.
    const clusters = ownStore("Cluster", built);

    act(() => {
      runInAction(() => {
        const moved = structuredClone(cluster);

        moved.spec.topology.classRef.namespace = OTHER;
        moved.metadata.resourceVersion = "2";
        clusters.items.replace([
          hostObject({ ...moved, metadata: { ...moved.metadata, uid: clusters.items[0].getId() } }),
        ]);
      });
    });
    await settle();

    expect(rowIds()).toContain(`cluster.x-k8s.io/ClusterClass/${OTHER}/quick-start`);
    expect(screen.queryByTestId("capi-tree-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      `No such object is in the tree of the Cluster ${HEALTHY}/${HEALTHY} any longer: ClusterClass ${CLASSES}/quick-start was there, and is gone.`,
    );
  });

  it("show the spinner while the kind of the node loads in the namespace where the tree reads it, then say that it is not in the tree", async () => {
    // healthy, then a Machine of its Cluster that names an infrastructure machine of a kind that no other object names,
    // ExampleMachine, as a watch brings it; the details name another object of that kind.
    const kind = "ExampleMachine";
    const examples = {
      kind,
      apiVersionWithGroup: "infrastructure.example.test/v1beta2",
      apiBase: "/apis/infrastructure.example.test/v1beta2/examplemachines",
      isNamespaced: true,
    };
    const built = host.builtStores.length;

    serveTree(objectsOfStates(["healthy"]));
    runInAction(() => {
      host.crdStore.items = [
        ...host.crdStore.items,
        definition("examplemachines.infrastructure.example.test", "infrastructure.example.test", kind, {
          "cluster.x-k8s.io/v1beta2": "v1beta2",
        }),
      ];
    });
    host.registerApi(examples);
    host.cluster.set(examples.apiBase, { items: [], failures: [] });
    render(pageOf(paramsOf(ADDRESS, `infrastructure.example.test/${kind}/other`)));
    await settle();

    // No object names the kind yet: the reads never tried it, and the object is not in the tree.
    expect(screen.getByTestId("capi-tree-details-absent")).toBeDefined();

    const release = host.deferLoads();
    const machines = ownStore("Machine", built);

    act(() => {
      runInAction(() =>
        machines.items.push(
          changed("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`, (object) => {
            object.metadata.name = `${HEALTHY}-added`;
            object.spec.infrastructureRef = { apiGroup: "infrastructure.example.test", kind, name: "added" };
          }),
        ),
      );
    });
    await settle();

    expect(ownStore(kind, built)).toBeDefined();
    expect(screen.getByTestId("capi-tree-details-loading")).toBeDefined();
    expect(screen.queryByTestId("capi-tree-details-absent")).toBeNull();

    release();
    await settle();

    expect(screen.queryByTestId("capi-tree-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-tree-details-absent").textContent).toBe(
      `No such object is in the tree of the Cluster ${HEALTHY}/${HEALTHY}, which was read: ${kind} other.`,
    );
  });
});

describe("the search (P15)", () => {
  it("is the search of the host with autoFocus false, says how many nodes match, and an Escape in it clears its words", async () => {
    await opened();

    const input = search();
    const before = rowIds();

    expect(input.dataset.autofocus).toBe("false");
    expect(document.activeElement).not.toBe(input);

    fireEvent.change(input, { target: { value: "2xxxg" } });
    expect(screen.getByTestId("capi-tree-matches").textContent).toBe("3 nodes match");
    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT, MACHINE_SET, MACHINE, DEV_MACHINE, CONFIG]);

    escapeIn(input);
    expect(input.value).toBe("");
    expect(screen.queryByTestId("capi-tree-matches")).toBeNull();
    expect(rowIds()).toEqual(before);
  });

  it("says no longer how many nodes match once the tree is gone, as when it throws on a change of the reads while the search holds words", async () => {
    const { built } = await opened();

    fireEvent.change(search(), { target: { value: "Workers" } });
    expect(screen.getByTestId("capi-tree-matches").textContent).toBe("1 node matches");

    const treeOf = vi.spyOn(TreeBuilds.prototype, "treeOf").mockImplementation(() => {
      throw new TypeError("the tree failed later");
    });

    onTestFinished(() => treeOf.mockRestore());
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    // A Machine arrives, as a watch brings it, and the tree, built again, throws.
    const machines = ownStore("Machine", built);

    act(() => {
      runInAction(() =>
        machines.items.push(
          changed("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`, (object) => {
            object.metadata.name = `${HEALTHY}-later`;
          }),
        ),
      );
    });
    await settle();

    expect(screen.getByText("TypeError: the tree failed later")).toBeDefined();
    expect(search().value).toBe("Workers");
    expect(screen.queryByTestId("capi-tree-matches")).toBeNull();
  });

  it("shows at once what the user expands or collapses during a search, by a click and by the keys, and gives the expansions of the user back once it is cleared", async () => {
    await opened();

    const before = rowIds();

    fireEvent.change(search(), { target: { value: "Workers" } });
    expect(rowIds()).toEqual([ROOT, WORKERS]);

    // A click on the button of Workers, which the search shows and does not expand: every node under it shows.
    fireEvent.click(within(rowOf(WORKERS)).getByTestId("capi-tree-expander"));
    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT]);
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("true");

    // Right on the MachineDeployment expands it, and Left collapses it, at once.
    fireEvent.keyDown(tree(), { key: "ArrowDown" });
    nextFrame();
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(DEPLOYMENT));
    fireEvent.keyDown(tree(), { key: "ArrowRight" });
    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT, MACHINE_SET, `virtual:templates:${DEPLOYMENT}`]);
    fireEvent.keyDown(tree(), { key: "ArrowLeft" });
    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT]);

    // Other words start a search of their own, with nothing that the user expanded or collapsed.
    fireEvent.change(search(), { target: { value: "Worker" } });
    expect(rowIds()).toEqual([ROOT, WORKERS]);

    // Cleared, the search gives back the expansions of the user as they were.
    fireEvent.change(search(), { target: { value: "" } });
    expect(rowIds()).toEqual(before);
  });

  it("shows a node that a link names during a search, the nodes above it that the search hid expanded, active and scrolled to, the matches the search's own", async () => {
    const { params } = await opened();

    fireEvent.change(search(), { target: { value: "Workers" } });
    expect(rowIds()).toEqual([ROOT, WORKERS]);

    // A link of the details names the DevMachine, as it sets the address.
    act(() => params.details.set(DEV_MACHINE));
    await settle();

    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT, MACHINE_SET, MACHINE, DEV_MACHINE]);
    expect(lastTable().selectedItemId).toBe(DEV_MACHINE);
    expect(screen.getByTestId("capi-tree-matches").textContent).toBe("1 node matches");
    expect(drawerTitle()).toBe(`DevMachine: ${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`);
    nextFrame();
    expect(lastTable().selectedItemId).toBeUndefined();
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(DEV_MACHINE));

    // Cleared, the search gives back the rows of the user, which show the node as well, still active.
    fireEvent.change(search(), { target: { value: "" } });
    expect(rowIds()).toContain(DEV_MACHINE);
    expect(tree().getAttribute("aria-activedescendant")).toBe(rowDomId(DEV_MACHINE));
  });

  it("starts other words with nothing added for a node that a link named during the search before them", async () => {
    const { params } = await opened();

    fireEvent.change(search(), { target: { value: "Workers" } });
    act(() => params.details.set(DEV_MACHINE));
    await settle();
    expect(rowIds()).toContain(DEV_MACHINE);

    fireEvent.change(search(), { target: { value: "Worker" } });
    expect(rowIds()).toEqual([ROOT, WORKERS]);
  });

  it("leaves the details open, those of the node and those of the host, on an Escape in it with words, which clears them", async () => {
    const { params } = await opened(DEV_CLUSTER);

    fireEvent.change(search(), { target: { value: "Dev" } });
    escapeIn(search());

    expect(search().value).toBe("");
    expect(params.details.get()).toBe(DEV_CLUSTER);
    expect(screen.getByTestId("capi-tree-details")).toBeDefined();

    runInAction(() => host.params.set("kube-details", "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclusters/x"));
    fireEvent.change(search(), { target: { value: "Dev" } });
    escapeIn(search());

    expect(search().value).toBe("");
    expect(host.hideDetails).not.toHaveBeenCalled();
    expect(params.details.get()).toBe(DEV_CLUSTER);
  });

  it("closes, on an Escape in it with no words, the details of the host while kube-details holds a value, else the details of the node", async () => {
    const { params } = await opened(DEV_CLUSTER);

    runInAction(() => host.params.set("kube-details", "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclusters/x"));
    escapeIn(search());

    expect(host.hideDetails).toHaveBeenCalledTimes(1);
    expect(params.details.get()).toBe(DEV_CLUSTER);
    expect(screen.getByTestId("capi-tree-details")).toBeDefined();

    escapeIn(search());

    expect(host.hideDetails).toHaveBeenCalledTimes(1);
    expect(params.details.get()).toBe("");
    expect(screen.queryByTestId("capi-tree-details")).toBeNull();
  });
});

describe("the reads of the page (P6, P23)", () => {
  it("publish no source of the mounted page, and the panel of a Cluster in the details of the host reads with stores of its own beside it", async () => {
    await opened();

    expect(mountedPageSource()).toBeUndefined();

    const page = host.builtStores.length;
    const cluster = objectsOfStates(["healthy"]).find((object) => object.kind === "Cluster");

    render(<ClusterPanel object={cluster as unknown as Cluster} {...viewHostOfMocks()} />);
    await settle();

    expect(host.builtStores.length).toBeGreaterThan(page);
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("read every store of the tree again on the refresh, disabled with the tooltip that says why until the first load of every kind has ended", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const built = host.builtStores.length;
    const release = host.deferLoads();

    render(pageOf(paramsOf()));
    await settle();

    const refresh = () => screen.getByTestId("capi-tree-refresh");

    expect(refresh().getAttribute("role")).toBe("button");
    expect(refresh().getAttribute("aria-label")).toBe("Read the tree again");
    expect(refresh().dataset.disabled).toBe("true");
    expect(refresh().getAttribute("aria-disabled")).toBe("true");
    expect(screen.getByTestId("capi-tree-refresh-tooltip").textContent).toBe(REFRESH_WAIT);

    // The stores of the tree, but those of the read of the providers, which are read and followed, and which the
    // refresh reads again only when they are held back or not followed (SPEC-0006, P20).
    const stores = withoutProvidersRead(host.builtStores.slice(built)) as OwnStore[];
    const loads = () => stores.map((store) => store.loadAll.mock.calls.length);
    const first = loads();

    fireEvent.click(refresh());
    expect(loads()).toEqual(first);

    release();
    await settle();

    expect(refresh().dataset.disabled).toBeUndefined();
    expect(refresh().getAttribute("aria-disabled")).toBe("false");
    expect(screen.getByTestId("capi-tree-refresh-tooltip").textContent).toBe("Read the tree again");

    fireEvent.click(refresh());
    await settle();

    expect(loads()).toEqual(first.map((count) => count + 1));
    expect(rowIds()[0]).toBe(ROOT);
  });

  it("disable the refresh again, with the tree shown, while the first load of a kind of a provider that a new Machine names runs", async () => {
    // healthy, and then a Machine of its Cluster that names an infrastructure machine of a kind that no other object
    // names, ExampleMachine, which arrives once the first loads have ended, as a watch brings it.
    const kind = "ExampleMachine";
    const examples = {
      kind,
      apiVersionWithGroup: "infrastructure.example.test/v1beta2",
      apiBase: "/apis/infrastructure.example.test/v1beta2/examplemachines",
      isNamespaced: true,
    };
    const built = host.builtStores.length;

    serveTree(objectsOfStates(["healthy"]));
    runInAction(() => {
      host.crdStore.items = [
        ...host.crdStore.items,
        definition("examplemachines.infrastructure.example.test", "infrastructure.example.test", kind, {
          "cluster.x-k8s.io/v1beta2": "v1beta2",
        }),
      ];
    });
    host.registerApi(examples);
    host.cluster.set(examples.apiBase, { items: [], failures: [] });
    render(pageOf(paramsOf()));
    await settle();

    const refresh = () => screen.getByTestId("capi-tree-refresh");

    expect(refresh().dataset.disabled).toBeUndefined();

    const release = host.deferLoads();
    const machines = ownStore("Machine", built);
    const added = changed("Machine", `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`, (object) => {
      object.metadata.name = `${HEALTHY}-added`;
      object.spec.infrastructureRef = { apiGroup: "infrastructure.example.test", kind, name: "added" };
    });

    act(() => {
      runInAction(() => machines.items.push(added));
    });
    await settle();

    expect(ownStore(kind, built)).toBeDefined();
    expect(screen.getByTestId("capi-tree")).toBeDefined();
    expect(refresh().dataset.disabled).toBe("true");
    expect(screen.getByTestId("capi-tree-refresh-tooltip").textContent).toBe(REFRESH_WAIT);

    release();
    await settle();

    expect(refresh().dataset.disabled).toBeUndefined();
  });
});

describe("the column Events of the tree (SPEC-0017, P8 to P13)", () => {
  const EVENTS = "/api/v1/events";
  const LIST_REFUSED = 'events is forbidden: User "reader" cannot list resource "events" in API group ""';
  const WATCH_REFUSED = 'events is forbidden: User "reader" cannot watch resource "events" in API group ""';
  const PERMISSION =
    "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster.";
  const HELD_BACK =
    "Until they can be read, the column Events reads Not read. The health, the activity and the counts of the tree do not rest on events.";
  const MESSAGE = "what the writer of the event says";
  const NONE = "No Warning is kept about it. This does not say that it is healthy.";

  interface EventsStore extends OwnStore {
    readonly api: OwnStore["api"] & {
      readonly watches: StubWatch[];
      watch(options: StubWatchOptions): () => void;
    };
    readonly subscribe: ReturnType<typeof vi.fn>;
  }

  const objects = objectsOfStates(["healthy"]);

  // An event about an object of healthy, by the identity of its node, or about the object of a uid that the case gives.
  function eventAbout(about: string, name: string, how: { reason?: string; at?: string; type?: string } = {}) {
    const [, kind, object] = about.split("/");
    const found = objects.find((each) => each.kind === kind && each.metadata?.name === object);

    return hostObject({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace: HEALTHY },
      type: how.type ?? "Warning",
      ...(how.reason === undefined ? {} : { reason: how.reason }),
      message: MESSAGE,
      involvedObject: { kind, name: object, uid: found?.metadata?.uid ?? about },
      ...(how.at === undefined ? {} : { lastTimestamp: how.at }),
    });
  }

  const OLD = "2026-01-01T00:00:00Z";
  const MIDDLE = "2026-01-01T01:00:00Z";
  const NEW = "2026-01-01T02:00:00Z";

  // Two reasons about a Machine, one of them twice; a Warning with no time about another; one about its MachineSet with
  // no reason; and those that no row says: a Normal one, one about a Pod.
  const SOME = () => [
    eventAbout(MACHINE, "drain-1", { reason: "FailedDrainNode", at: OLD }),
    eventAbout(MACHINE, "drain-2", { reason: "FailedDrainNode", at: NEW }),
    eventAbout(MACHINE, "remediation", { reason: "RemediationRestricted", at: MIDDLE }),
    eventAbout(OTHER_MACHINE, "no-time", { reason: "FailedCreate" }),
    eventAbout(MACHINE_SET, "no-reason", { at: MIDDLE }),
    eventAbout(DEPLOYMENT, "normal", { reason: "SuccessfulCreate", at: NEW, type: "Normal" }),
    eventAbout("uid-of-a-pod", "pod", { reason: "BackOff", at: NEW }),
  ];

  async function openedWith(events: readonly HostObject[], failures: readonly Error[] = [], details = "") {
    const built = host.builtStores.length;

    serveTree(objects);
    host.cluster.set(EVENTS, {
      items: [...events],
      failures: failures.map((error) => ({ namespace: HEALTHY, error })),
    });
    render(pageOf(paramsOf(ADDRESS, details)));
    await settle();
    await settle();
    return { built, store: ownStore("Event", built) as EventsStore };
  }

  const cellOf = (id: string) => within(rowOf(id)).getByTestId("capi-tree-events");
  const textOf = (id: string) => cellOf(id).textContent;
  const belowOf = (id: string) => within(rowOf(id)).queryByTestId("capi-tree-events-below")?.textContent ?? null;
  const tooltipOf = (id: string) =>
    [...(within(rowOf(id)).getByTestId("capi-tree-events-tooltip").firstElementChild?.children ?? [])].map(
      (line) => line.textContent,
    );
  const noticesShown = () => [...document.querySelectorAll<HTMLElement>('[data-testid^="capi-notice-"]')];
  // The text of each notice, its icon left out.
  const linesOf = (notice: HTMLElement) =>
    [...(notice.lastElementChild?.children ?? [])].map((line) => line.textContent ?? "");
  // What the rows say but in the column Events, with their attributes: the whole of each other cell, its tooltip too.
  const others = () =>
    rowElements().map((row) => [
      row.id,
      row.getAttribute("aria-level"),
      row.getAttribute("aria-expanded"),
      ...[...row.children].filter((cell) => !cell.classList.contains(styles.events)).map((cell) => cell.innerHTML),
    ]);

  it("has its class on its head as on its cells, so that a narrow table draws neither", async () => {
    await openedWith(SOME());

    const classed = [...screen.getByTestId("capi-tree").querySelectorAll(`.${styles.events}`)];
    const place = TREE_COLUMNS.indexOf("events");

    expect(classed.map((cell) => cell.getAttribute("role"))).toEqual([
      "columnheader",
      ...rowIds().map(() => "gridcell"),
    ]);
    for (const cell of classed) expect([...(cell.parentElement?.children ?? [])].indexOf(cell)).toBe(place);
  });

  it("stands between Status and Age, and reads one list and one watch once the tree is shown, which never waits for them, the spinner alone in the cells of the objects meanwhile", async () => {
    const release = host.deferLoadsOf(EVENTS);
    const { built, store } = await openedWith(SOME());

    expect(rowIds()[0]).toBe(ROOT);
    expect(rowOf(ROOT).children[TREE_COLUMNS.indexOf("events")].classList).toContain(styles.events);
    expect(TREE_COLUMNS.slice(-3)).toEqual(["status", "events", "age"]);
    expect(within(rowOf(ROOT)).getByTestId("capi-tree-events-loading")).toBeDefined();
    expect(within(rowOf(ROOT)).queryByTestId("capi-tree-events")).toBeNull();
    expect(within(rowOf(ROOT)).queryByTestId("capi-tree-events-tooltip")).toBeNull();
    // What no read of the events can change is said at once.
    expect(textOf(WORKERS)).toBe("N/A");
    expect(noticesShown()).toEqual([]);
    expect(store.subscribe).not.toHaveBeenCalled();

    release();
    await settle();

    expect(screen.queryByTestId("capi-tree-events-loading")).toBeNull();
    expect(rowElements().length).toBeGreaterThan(4);
    expect(store.loadAll).toHaveBeenCalledTimes(1);
    expect(store.subscribe).toHaveBeenCalledTimes(1);
    expect((host.builtStores.slice(built) as OwnStore[]).filter(({ api }) => api.kind === "Event")).toHaveLength(1);
  });

  it("says of each object its newest Warning with its age, each reason once in the tooltip, and never a message, a Normal event or an event of an object that is no node", async () => {
    await openedWith(SOME(), [], DEV_MACHINE);

    expect(textOf(MACHINE)).toBe(`Warning, ${NEW}`);
    expect(tooltipOf(MACHINE)).toEqual([`FailedDrainNode, ${NEW}`, `RemediationRestricted, ${MIDDLE}`]);
    expect(within(cellOf(MACHINE)).getByTestId("host-duration").textContent).toBe(NEW);
    // No time, then no reason.
    expect(textOf(OTHER_MACHINE)).toBe("Warning");
    expect(tooltipOf(OTHER_MACHINE)).toEqual(["FailedCreate"]);
    expect(textOf(MACHINE_SET)).toBe(`Warning, ${MIDDLE}2 below`);
    expect(tooltipOf(MACHINE_SET)[0]).toBe(`N/A, ${MIDDLE}`);
    expect(textOf(DEV_MACHINE)).toBe("None");
    expect(tooltipOf(DEV_MACHINE)).toEqual([NONE]);

    const shown = tree().textContent ?? "";

    expect(shown).not.toContain(MESSAGE);
    expect(shown).not.toContain("SuccessfulCreate");
    expect(shown).not.toContain("BackOff");
    // Words alone: no mark with a tone, no control and no stop of Tab (P10; "Theme, keyboard, words").
    for (const row of rowElements()) {
      const cell = row.children[TREE_COLUMNS.indexOf("events")];

      expect(cell.querySelectorAll("[data-tone], button, a, [tabindex]"), row.id).toHaveLength(0);
      expect(cell.textContent, row.id).not.toBe("");
    }
  });

  it("counts the objects under a row that have a Warning, expanded or not, after what it says of its own, in the place of N/A on a virtual node, and names the newest", async () => {
    await openedWith(SOME(), [], MACHINE);

    const newest = `FailedDrainNode, on Machine ${MACHINE.split("/")[2]}, ${NEW}`;

    expect(belowOf(MACHINE_SET)).toBe("2 below");
    expect(tooltipOf(MACHINE_SET)).toEqual([`N/A, ${MIDDLE}`, `2 below, the newest: ${newest}`]);
    expect(textOf(DEPLOYMENT)).toBe("None3 below");
    expect(tooltipOf(DEPLOYMENT)).toEqual([NONE, `3 below, the newest: ${newest}`]);
    expect(textOf(WORKERS)).toBe("3 below");
    expect(tooltipOf(WORKERS)).toEqual([`3 below, the newest: ${newest}`]);
    expect(textOf(ROOT)).toBe("None3 below");
    expect(belowOf(MACHINE)).toBeNull();
    expect(belowOf(CONTROL_PLANE)).toBeNull();

    fireEvent.click(within(rowOf(WORKERS)).getByTestId("capi-tree-expander"));
    expect(rowOf(WORKERS).getAttribute("aria-expanded")).toBe("false");
    expect(textOf(WORKERS)).toBe("3 below");
  });

  it("names the newest below with no age and no reason when it has none", async () => {
    await openedWith([eventAbout(OTHER_MACHINE, "bare")]);

    expect(tooltipOf(WORKERS)).toEqual([`1 below, the newest: N/A, on Machine ${OTHER_MACHINE.split("/")[2]}`]);
  });

  it("shows the spinner of an object that still loads beside the count of those under it", async () => {
    const real = vi.mocked(eventsCellOf).getMockImplementation() as typeof eventsCellOf;

    onTestFinished(() => void vi.mocked(eventsCellOf).mockImplementation(real));
    vi.mocked(eventsCellOf).mockImplementation((of, node, ...rest) => {
      const cell = real(of, node, ...rest);

      return node.id === MACHINE_SET ? { ...cell, own: { form: "pending" } } : cell;
    });
    await openedWith(SOME(), [], MACHINE);

    expect(within(cellOf(MACHINE_SET)).getByTestId("capi-tree-events-loading")).toBeDefined();
    expect(textOf(MACHINE_SET)).toBe("2 below");
    expect(tooltipOf(MACHINE_SET)).toHaveLength(1);
  });

  it("says N/A, with why, for a row that is no object, and the word of the cell Condition for a node that was not read", async () => {
    serveTree(objects, { KubeadmConfig: [refusal("kubeadmconfigs.bootstrap.cluster.x-k8s.io")] });
    host.cluster.set(EVENTS, { items: [], failures: [] });
    render(pageOf(paramsOf(ADDRESS, CONFIG)));
    await settle();
    await settle();

    expect(textOf(WORKERS)).toBe("N/A");
    expect(tooltipOf(WORKERS)).toEqual(["It is no object, so no event is about it."]);
    for (const id of [CONFIG, "kind:bootstrap.cluster.x-k8s.io/KubeadmConfig"]) {
      expect(textOf(id), id).toBe("Not read");
      expect(within(rowOf(id)).getByTestId("capi-tree-condition").textContent, id).toBe("Not read");
      expect(tooltipOf(id), id).toEqual(["Not read", "The object was not read, so its events cannot be told."]);
    }
  });

  it("lets the search match the word Warning alone of the column", async () => {
    await openedWith(SOME());

    const matching = (words: string) => {
      fireEvent.change(search(), { target: { value: words } });
      return screen.getByTestId("capi-tree-matches").textContent;
    };

    expect(matching("warning")).toBe("3 nodes match");
    expect(rowIds()).toEqual([ROOT, WORKERS, DEPLOYMENT, MACHINE_SET, MACHINE, OTHER_MACHINE]);
    for (const words of ["below", "none", "FailedDrainNode"]) expect(matching(words), words).toBe("0 nodes match");
  });

  it("follows the watch: a Warning that comes, whose time moves and that goes changes its cell and the counts above it, with no other list and no other change of the page", async () => {
    const { store } = await openedWith([], [], MACHINE);
    const before = others();

    expect(textOf(MACHINE)).toBe("None");
    expect(textOf(WORKERS)).toBe("N/A");

    act(() => runInAction(() => store.items.push(eventAbout(MACHINE, "one", { reason: "FailedDrainNode", at: OLD }))));
    expect(textOf(MACHINE)).toBe(`Warning, ${OLD}`);
    expect(textOf(WORKERS)).toBe("1 below");
    expect(others()).toEqual(before);

    act(() =>
      runInAction(() => store.items.replace([eventAbout(MACHINE, "one", { reason: "FailedDrainNode", at: NEW })])),
    );
    expect(textOf(MACHINE)).toBe(`Warning, ${NEW}`);
    expect(others()).toEqual(before);

    act(() => runInAction(() => store.items.replace([])));
    expect(textOf(MACHINE)).toBe("None");
    expect(textOf(WORKERS)).toBe("N/A");
    expect(others()).toEqual(before);
    expect(store.loadAll).toHaveBeenCalledTimes(1);
  });

  it("changes no other cell, no row, no order and no expansion at first, whatever the events", async () => {
    await openedWith([]);

    const [ids, cells] = [rowIds(), others()];

    cleanup();
    await openedWith(SOME());
    expect(rowIds()).toEqual(ids);
    expect(others()).toEqual(cells);
    expect(textOf(WORKERS)).toBe("3 below");
    expect(noticesShown()).toEqual([]);
  });

  it("reads Not read, with the message, after a refusal of the first list, under one notice with the permission, the rest of the tree as it is, and what the refresh reads once it works", async () => {
    await openedWith([]);

    const cells = others();

    cleanup();

    const { store } = await openedWith(SOME(), [answerOf(LIST_REFUSED)], ROOT);

    expect(textOf(CONTROL_PLANE)).toBe("Not read");
    expect(tooltipOf(CONTROL_PLANE)).toEqual(["Not read", LIST_REFUSED]);
    expect(textOf(WORKERS)).toBe("N/A");
    expect(noticesShown().map(linesOf)).toEqual([
      ["The events could not all be read", LIST_REFUSED, PERMISSION, HELD_BACK],
    ]);
    expect(noticesShown()[0].compareDocumentPosition(tree()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // The details of the root say nothing of it: their own section of the events reads by itself (P6).
    expect(screen.getByTestId("capi-tree-details").textContent).not.toContain(HELD_BACK);
    expect(screen.getByTestId("capi-tree-details").textContent).not.toContain("The events could not all be read");
    expect(others().map((row) => row.slice(1))).toEqual(cells.map((row) => row.slice(1)));

    fireEvent.click(screen.getByTestId("capi-tree-refresh"));
    await settle();
    expect(textOf(CONTROL_PLANE)).toBe("None");
    expect(textOf(WORKERS)).toBe("3 below");
    expect(noticesShown()).toEqual([]);
    expect(store.loadAll).toHaveBeenCalledTimes(2);
  });

  it("reads Not read after a refresh that failed, under one notice with its time and with no permission", async () => {
    const { store } = await openedWith(SOME());

    host.cluster.get(EVENTS)?.failures.push({ namespace: HEALTHY, error: new Error("socket hang up") });
    fireEvent.click(screen.getByTestId("capi-tree-refresh"));
    await settle();

    expect(textOf(ROOT)).toBe("Not read");
    expect(belowOf(WORKERS)).toBeNull();
    expect(noticesShown().map(linesOf)).toEqual([
      [expect.stringMatching(/^The events could not be read again, at .+/), "socket hang up", HELD_BACK],
    ]);
    expect(store.loadAll).toHaveBeenCalledTimes(2);
    expect(rowIds()[0]).toBe(ROOT);
  });

  it("keeps what was read when the cluster refuses the watch, under a notice with its time, the message, the permission and the refresh, which reads them again", async () => {
    const { store } = await openedWith(SOME());
    const [{ abortController }] = store.subscribe.mock.calls[0];

    store.api.watch({ namespace: HEALTHY, abortController, callback: vi.fn() });
    store.api.watches[0].options.callback?.(
      null,
      new Response(JSON.stringify({ kind: "Status", code: 403, message: WATCH_REFUSED }), { status: 403 }),
    );
    // The body of an answer takes more than the tasks of a promise.
    await act(async () => {
      for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
    });

    expect(textOf(WORKERS)).toBe("3 below");
    expect(noticesShown().map(linesOf)).toEqual([
      [
        expect.stringMatching(/^The events were read once, at .+, and are not followed$/),
        WATCH_REFUSED,
        PERMISSION,
        "Refresh the tree to read them again.",
      ],
    ]);
    expect(noticesShown()[0].dataset.testid).toBe("capi-notice-events-not-followed");

    fireEvent.click(screen.getByTestId("capi-tree-refresh"));
    await settle();
    expect(noticesShown()).toEqual([]);
    expect(textOf(WORKERS)).toBe("3 below");
    expect(store.loadAll).toHaveBeenCalledTimes(2);
  });
});

// The cases of SPEC-0006, "Tests", "Unit", the views (P20), on the tree: the page shows the spinner of the host in the
// place of its rows until the first read of the providers has ended too; with that read ending last, after every load
// of the tree, the expansion at first is computed then, as the expectations of the tree give it; with the read refused,
// the tree shows as soon as the refusal has come; and a read that the host does not follow gives its notice over the
// tree, and the line in the details of a node.
describe("the read of the providers on the tree (SPEC-0006, P20; SPEC-0005, P13, as amended)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  const ROLLING = "freelens-capi-rolling-out";

  it("waits for the read of the providers, then computes the expansion at first once, as the expectations of the tree give it", async () => {
    serveTree(objectsOfStates(["rolling-out"]));
    host.cluster.set(DEPLOYMENTS, { items: [], failures: [] });

    const release = host.deferLoadsOf(DEPLOYMENTS);

    render(pageOf(paramsOf(`${ROLLING}/${ROLLING}`)));
    await settle();

    // The loads of the tree have ended; the read of the providers has not: no row yet.
    expect(screen.queryByTestId("capi-tree-rows")).toBeNull();
    expect(tableProps().every((props) => props.items.length === 0)).toBe(true);

    release();
    await settle();

    expect(rowIds()).toEqual(readRows("rolling-out", { expansion: "first" }).rows.map((row) => row.id));
  });

  it("shows the tree as soon as a refusal of the read of the providers has come, with no notice over it", async () => {
    const refusal = new Error(`Failed to load ${DEPLOYMENTS}`, {
      cause: { kind: "Status", message: "deployments.apps is forbidden", reason: "Forbidden", code: 403 },
    });

    serveTree(objectsOfStates(["healthy"]));
    host.cluster.set(DEPLOYMENTS, {
      items: [],
      failures: [
        { namespace: "", error: refusal },
        { namespace: "default", error: refusal },
      ],
    });
    runInAction(() => {
      host.context.allNamespaces = ["capi-system", "default"];
      host.context.isLoadingAll = (namespaces: string[]) => namespaces.includes("capi-system");
    });
    render(pageOf(paramsOf()));
    await settle();

    expect(rowIds()[0]).toBe(ROOT);
    expect(screen.queryAllByTestId(/^capi-notice-/)).toEqual([]);
  });

  // A refusal of the read, as the store of the host hands it to the handler of a load (H16).
  const refused = () =>
    new Error(`Failed to load ${DEPLOYMENTS}`, {
      cause: { kind: "Status", message: "deployments.apps is forbidden", reason: "Forbidden", code: 403 },
    });

  // The Deployment of `cluster-api`, not available, as the cluster writes its status (H20).
  const notAvailable = {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name: "capi-controller-manager",
      namespace: "capi-system",
      uid: "uid-capi-controller-manager",
      resourceVersion: "1",
      selfLink: "/apis/apps/v1/namespaces/capi-system/deployments/capi-controller-manager",
      labels: { "cluster.x-k8s.io/provider": "cluster-api" },
    },
    status: {
      conditions: [
        {
          type: "Available",
          status: "False",
          reason: "MinimumReplicasUnavailable",
          lastTransitionTime: "2025-12-31T23:30:00Z",
        },
      ],
    },
  };

  it("says a refusal of the read in the details of a node, once, with the message and the permission", async () => {
    serveTree(objectsOfStates(["healthy"]));
    host.cluster.set(DEPLOYMENTS, {
      items: [],
      failures: [
        { namespace: "", error: refused() },
        { namespace: "default", error: refused() },
      ],
    });
    runInAction(() => {
      host.context.allNamespaces = ["capi-system", "default"];
      host.context.isLoadingAll = (namespaces: string[]) => namespaces.includes("capi-system");
    });
    render(pageOf(paramsOf(ADDRESS, DEPLOYMENT)));
    await settle();

    expect(screen.getAllByTestId("capi-details-providers-held")).toHaveLength(1);
    expect(screen.getByTestId("capi-details-providers-held").textContent).toBe(
      [
        "The Deployments of the providers could not be read.",
        "deployments.apps is forbidden",
        "Reading them takes list and watch on deployments of apps.",
      ].join(""),
    );
  });

  it("keeps the mark Controller not available on the rows of a read that the host does not follow, with the time of the read in the tooltip of the tree", async () => {
    serveTree(objectsOfStates(["healthy"]));
    host.cluster.set(DEPLOYMENTS, { items: [notAvailable], failures: [] });
    runInAction(() => {
      host.context.allNamespaces = ["capi-system", "default"];
      host.context.isLoadingAll = (namespaces: string[]) => namespaces.includes("capi-system");
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf(paramsOf()));
    await settle();

    const causes = within(screen.getByTestId("capi-tree")).getAllByText(/^Stale: Controller not available/);

    expect(causes.length).toBeGreaterThan(0);
    for (const cause of causes) {
      expect(cause.textContent).toContain("cluster-api");
      expect(within(cause).getByTestId("capi-read-once").textContent).toMatch(/^, read once at .+, not followed$/);
      // A tooltip takes no click: the link to the provider is in the details alone (SPEC-0016, P14).
      expect(within(cause).queryByRole("button")).toBeNull();
      expect(cause.textContent).not.toContain("Open the provider");
    }
  });

  it("names the cause with its reason next to the health in the details of the node of a Machine, for a Deployment of cluster-api not available", async () => {
    serveTree(objectsOfStates(["healthy"]));
    host.cluster.set(DEPLOYMENTS, { items: [notAvailable], failures: [] });
    runInAction(() => {
      host.context.allNamespaces = ["capi-system", "default"];
      host.context.isLoadingAll = (namespaces: string[]) => namespaces.includes("capi-system");
    });
    render(pageOf(paramsOf(ADDRESS, `cluster.x-k8s.io/Machine/${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`)));
    await settle();

    expect(screen.getByTestId("capi-details-health-stale")).toBeDefined();
    expect(screen.getByTestId("capi-details-stale").textContent).toContain(
      "Controller not available, cluster-api: MinimumReplicasUnavailable",
    );
  });

  it("gives its notice over the tree, and the line in the details of a node, for a read that the host does not follow", async () => {
    serveTree(objectsOfStates(["healthy"]));
    host.cluster.set(DEPLOYMENTS, { items: [], failures: [] });
    runInAction(() => {
      host.context.allNamespaces = ["capi-system", "default"];
      host.context.isLoadingAll = (namespaces: string[]) => namespaces.includes("capi-system");
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf(paramsOf(ADDRESS, DEPLOYMENT)));
    await settle();

    expect(screen.getByTestId("capi-notice-providers-not-followed").textContent).toMatch(
      /The controllers of the providers were read once, at .+, over the whole cluster, and are not followed/,
    );
    expect(screen.getByTestId("capi-details-providers-not-followed")).toBeDefined();
  });
});
