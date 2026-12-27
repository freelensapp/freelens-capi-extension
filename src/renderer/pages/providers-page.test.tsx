// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { StrictMode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEV_CLUSTERS, definition, FakeStore, hostObject, INVENTORY_API, serve } from "../../../test/host-stores";
import { inventoryEntry, operatorOfVersions, providerDeployment } from "../../../test/provider-sources";
import { statusOf } from "../../common/status/index";
import { providerRows } from "../../common/views/provider-rows";
import { heldProvidersRead, holdProvidersRead, providersObjects } from "../reads/providers-read";
import { COLUMNS, FILTER_ID, PAGE_TITLE, ProvidersPage, TABLE_ID } from "./providers-page";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { ApiName } from "../../../test/host-stores";
import type { KubeObjectData } from "../../common/status/index";
import type { ProviderRowCells } from "../../common/views/provider-cells";

// The cases of SPEC-0016, "Tests", `providers-page.test.tsx`, for the second pull request: the states of the table, the
// sort of each column, the name by the keyboard and the row by the pointer, the search, what the namespace filter
// changes, and the life of the reads. The words of each cell are cases of `provider-cells.test.ts` and of
// `provider-rows.test.ts`, the reads those of `served-clusters-read.test.ts`, and the details those of
// `provider-details-drawer.test.tsx` and of `provider-details.test.tsx`: here, what they open from this page. The table
// of the stub records its props and does not sort, so the order of a column is asserted by the function that the page
// gives for it, in the order that the host makes of its values.

vi.mock("../../common/views/provider-rows", { spy: true });

const table = vi.mocked(Renderer.Component.Table);

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const DEPLOYMENTS = "/apis/apps/v1/deployments";
const INFRASTRUCTURE_API = {
  kind: "InfrastructureProvider",
  apiVersionWithGroup: "operator.cluster.x-k8s.io/v1alpha2",
  apiBase: "/apis/operator.cluster.x-k8s.io/v1alpha2/infrastructureproviders",
  isNamespaced: true,
};

const PROVIDER = "cluster.x-k8s.io/provider";
const CORE = "cluster-api";
const KUBEADM = "bootstrap-kubeadm";
const CONTROL_PLANE = "control-plane-kubeadm";
const DOCKER = "infrastructure-docker";
const IPAM = "ipam-in-cluster";
const EVERY = [CORE, KUBEADM, CONTROL_PLANE, DOCKER, IPAM];

// The definitions of the providers of the fixtures, each with the label of its provider.
const DEFINITIONS = [
  definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster", { [PROVIDER]: CORE }),
  definition("kubeadmconfigs.bootstrap.cluster.x-k8s.io", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", {
    [PROVIDER]: KUBEADM,
    "cluster.x-k8s.io/v1beta2": "v1beta2",
  }),
  definition(
    "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
    "controlplane.cluster.x-k8s.io",
    "KubeadmControlPlane",
    { [PROVIDER]: CONTROL_PLANE, "cluster.x-k8s.io/v1beta2": "v1beta2" },
  ),
  DEV_CLUSTERS,
];

// The two sets of fixtures that the cases read, each in its namespace.
const SETS = ["healthy", "rolling-out"];
const NAMESPACES = SETS.map((state) => `freelens-capi-${state}`);
const objectsOf = (kind: string, sets = SETS) => ofKind<KubeObjectData>(sets.flatMap(fixtureSet), kind);
const CLUSTERS = objectsOf("Cluster").length;

const READY = ["PreflightCheckPassed", "ProviderInstalled", "Ready"].map((type) => ({ type, status: "True" }));

const dockerOf = (namespace: string, conditions = READY) =>
  operatorOfVersions(
    "InfrastructureProvider",
    "docker",
    namespace,
    { installed: "v1.15.1", wanted: "v1.15.1" },
    conditions,
  );

// The parameter of the page as the host gives it, with its writes recorded.
function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

function pageOf(param = detailsParam()) {
  return (
    <ProvidersPage
      params={{ details: param as unknown as Extensions.Navigation.PageParam<string> }}
      extension={EXTENSION}
    />
  );
}

function select(namespaces: string[]) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = [...NAMESPACES, "capi-system", "team-a", "team-b", "default"];
    host.context.hasSelectedAll = false;
    // Every namespace that the frame knows is read over the whole cluster, those of the filter one by one.
    host.context.isLoadingAll = (asked) => asked.length === host.context.allNamespaces.length;
  });
}

// What the cluster holds of a kind, as the API of the host builds its objects.
const holdItems = (apiBase: string, items: readonly KubeObjectData[]) =>
  host.cluster.set(apiBase, { items: items.map((item) => hostObject({ ...item })), failures: [] });

// A cluster with five providers: the core and that of the IP addresses, which the inventory records, that of the
// development infrastructure, which the operator records, and the two of kubeadm, which their definitions alone name.
function serving(without: ApiName[] = []) {
  serve(
    (Object.keys(APIS) as ApiName[]).filter((name) => !without.includes(name)),
    DEFINITIONS,
  );
  host.registerApi(INVENTORY_API, new FakeStore(INVENTORY_API));
  host.registerApi(INFRASTRUCTURE_API);
  holdItems(APIS.clusters.apiBase, objectsOf("Cluster"));
  holdItems(APIS.machines.apiBase, objectsOf("Machine"));
  holdItems(INVENTORY_API.apiBase, [
    inventoryEntry(CORE, "capi-system", { providerName: CORE, type: "CoreProvider", version: "v1.14.4" }),
    inventoryEntry(IPAM, "capi-system", { providerName: "in-cluster", type: "IPAMProvider", version: "v1.0.0" }),
  ]);
  holdItems(INFRASTRUCTURE_API.apiBase, [dockerOf("team-a")]);
  holdItems(DEPLOYMENTS, [
    providerDeployment("capi-controller-manager", "capi-system", CORE, "True", { availableReplicas: 1 }),
    providerDeployment("capd-controller-manager", "team-a", DOCKER, "False", { reason: "NoReplicas" }),
  ]);
  select(NAMESPACES);
}

async function settle() {
  await act(async () => {
    for (let turn = 0; turn < 20; turn++) await Promise.resolve();
  });
}

async function opened(value = "") {
  const param = detailsParam(value);
  const view = render(pageOf(param));

  await settle();
  return { param, view };
}

const forbidden = (resource: string) =>
  new Error(`Failed to load the ${resource}`, {
    cause: { kind: "Status", code: 403, message: `${resource} is forbidden: cannot list resource "${resource}"` },
  });

const refuse = (apiBase: string, resource: string, namespaces: string[]) =>
  host.cluster.set(apiBase, {
    items: [],
    failures: namespaces.map((namespace) => ({ namespace, error: forbidden(resource) })),
  });

const rows = () => screen.queryAllByTestId("capi-provider-row");
const labels = () => rows().map((row) => row.querySelector<HTMLElement>("[data-capi-provider]")?.dataset.capiProvider);

function rowOf(label: string): HTMLElement {
  const row = rows().find((each) => each.querySelector(`[data-capi-provider="${label}"]`) !== null);

  if (row === undefined) throw new Error(`No row ${label}`);
  return row;
}

function nameOf(label: string): HTMLButtonElement {
  const name = rowOf(label).querySelector<HTMLButtonElement>("[data-capi-provider]");

  if (name === null) throw new Error(`No name ${label}`);
  return name;
}

const cellOf = (label: string, cell: string) => within(rowOf(label)).getByTestId(`capi-provider-${cell}`).textContent;
const tooltipOf = (label: string, cell: string) => cellOf(label, `${cell}-tooltip`) ?? "";
const count = () => screen.getByTestId("capi-providers-count").textContent;
const type = (text: string) => fireEvent.change(screen.getByTestId("host-search-input"), { target: { value: text } });
const sourceNotices = () => screen.queryAllByTestId("capi-providers-notice").map((notice) => notice.textContent ?? "");

interface Item {
  readonly row: { readonly label: string };
  readonly cells: ProviderRowCells;
}

interface TableProps {
  tableId: string;
  selectable?: boolean;
  virtual?: boolean;
  noItems?: unknown;
  sortable: Record<string, (item: Item) => (string | number)[]>;
  sortByDefault: { sortBy: string; orderBy: string };
}

function lastTable(): TableProps {
  const [props] = table.mock.lastCall ?? [];

  if (props === undefined) throw new Error("The page drew no table");
  return props as unknown as TableProps;
}

// The items of the rows, as the page gives them to the host in `sortItem`.
function itemsOf(): Item[] {
  const [props] = table.mock.lastCall ?? [];
  const children = [(props as { children?: unknown }).children].flat(3) as { props?: { sortItem?: Item } }[];

  return children.flatMap((child) => (child?.props?.sortItem === undefined ? [] : [child.props.sortItem]));
}

// The labels in the ascending order of a column, compared pair by pair as the host compares them
// (freelens:packages/core/src/renderer/components/table/sorting.ts:11-60 at v2.2.0).
function sortedBy(column: string): string[] {
  const keyOf = lastTable().sortable[column];
  const compare = (one: string | number, other: string | number) => (one < other ? -1 : one > other ? 1 : 0);

  return itemsOf()
    .map((item) => ({ label: item.row.label, key: keyOf(item) }))
    .sort((one, other) => one.key.map((value, at) => compare(value, other.key[at])).find((order) => order !== 0) ?? 0)
    .map(({ label }) => label);
}

beforeEach(() => {
  host.reset();
  table.mockClear();
  vi.mocked(providerRows).mockClear();
  // The stub spreads `sortItem`, which the row of the host keeps for itself, on its element, and React says so.
  vi.spyOn(console, "error").mockImplementation(() => undefined);
  vi.setSystemTime(CAPTURE);
});

afterEach(async () => {
  cleanup();
  await settle();
  vi.mocked(console.error).mockRestore();
  vi.useRealTimers();
});

describe("the table of the page (SPEC-0016, P12, The page and its list)", () => {
  it("is the table of the host with the id of its sort, the ten columns of the spec, each with its sort, and the name as the default", async () => {
    serving();
    await opened();

    const props = lastTable();
    const heads = screen.getAllByTestId("capi-providers-head").map((title) => title.textContent);

    expect(TABLE_ID).toBe("clusterApiProvidersTable");
    expect(props.tableId).toBe(TABLE_ID);
    expect(props.sortByDefault).toEqual({ sortBy: "name", orderBy: "asc" });
    expect(props.virtual).toBeUndefined();
    expect(heads).toEqual([
      "Name",
      "Version",
      "Namespace",
      "Recorded by",
      "Clusters",
      "Controller",
      "Activity",
      "Condition",
      "Status",
      "Age",
    ]);
    expect(Object.keys(props.sortable)).toEqual(COLUMNS.map(({ id }) => id));
    // What the namespace filter does here is in the title of the one column that it changes.
    expect(screen.getByTestId("capi-providers-head-tooltip").textContent).toBe(
      "The Clusters of the namespaces that the filter selects. The filter leaves out no provider.",
    );
  });

  it("is alone in the element that the sessions read as the list, with no header, no notice and no drawer in it, and that element is not there when no provider matches", async () => {
    serving();
    refuse(APIS.clusters.apiBase, "clusters", [NAMESPACES[0]]);
    refuse(INVENTORY_API.apiBase, "providers", ["", ...NAMESPACES]);
    await opened(DOCKER);

    const list = screen.getByTestId("capi-providers-list");
    const outside = [
      screen.getByTestId("capi-providers-count"),
      ...screen.getAllByTestId("capi-providers-notice"),
      screen.getByTestId("capi-notice-kind-Cluster"),
      screen.getByTestId("capi-provider-details-view"),
    ];

    expect(list.children).toHaveLength(1);
    // Every row of the page, but the provider that the inventory alone names, which was refused.
    expect(within(list).getAllByTestId("capi-provider-row")).toHaveLength(EVERY.length - 1);
    expect(within(list).getAllByTestId("capi-providers-head")).toHaveLength(COLUMNS.length);
    expect(outside.filter((part) => list.contains(part))).toEqual([]);

    type("nothing");
    expect(screen.queryByTestId("capi-providers-list")).toBeNull();
  });

  it("has a row for each provider that an object names, and no cell that is empty", async () => {
    serving();
    await opened();

    expect(labels()).toEqual(EVERY);
    for (const label of EVERY) {
      const cells = [...rowOf(label).children];

      expect(cells, label).toHaveLength(COLUMNS.length);
      for (const [index, cell] of cells.entries()) {
        expect(cell.querySelector("[data-expandable], [data-testid]")?.textContent, `${label} ${index}`).not.toBe("");
      }
    }
  });

  it("shows in each cell what the row and the model say: a version, what records it, the Clusters, the controller, the marks of the operator and the oldest time", async () => {
    serving();
    await opened();

    expect(cellOf(CORE, "version")).toBe("v1.14.4");
    expect(cellOf(CORE, "namespace")).toBe("capi-system");
    expect(cellOf(CORE, "recorded-by")).toBe("clusterctl");
    expect(cellOf(CORE, "clusters")).toBe(String(CLUSTERS));
    expect(within(rowOf(CORE)).getByTestId("capi-provider-controller").dataset.word).toBe("Available");
    expect(cellOf(CORE, "activities")).toBe("N/A");
    expect(tooltipOf(CORE, "activities")).toBe("The inventory of clusterctl records no status.");
    expect(tooltipOf(CORE, "health")).toBe("The inventory of clusterctl records no status.");

    expect(cellOf(DOCKER, "recorded-by")).toBe("Operator");
    expect(within(rowOf(DOCKER)).getByTestId("capi-provider-controller").dataset.word).toBe("Not available");
    expect(within(rowOf(DOCKER)).getByTestId("capi-provider-health").dataset.word).toBe("Healthy");
    expect(within(rowOf(DOCKER)).getByTestId("capi-provider-activity").dataset.word).toBe("Idle");
    // No message of a condition, so the reason of the controller that is not available (P5).
    expect(cellOf(DOCKER, "status")).toBe("NoReplicas");
    expect(within(rowOf(DOCKER)).getByTestId("host-age").textContent).toBe("2026-01-01T00:00:00Z");

    expect(cellOf(KUBEADM, "age")).toBe("N/A");
    expect(tooltipOf(KUBEADM, "age")).toBe("No object records this provider.");
    expect(tooltipOf(KUBEADM, "activities")).toBe("No object of the Cluster API Operator names this provider.");
    expect(cellOf(IPAM, "clusters")).toBe("N/A");
    expect(tooltipOf(IPAM, "clusters")).toBe("No field of a Cluster names a provider of this type.");
  });

  it("names each object of the operator with its own in the tooltips of Activity and of Condition where there are two", async () => {
    serving();
    holdItems(INFRASTRUCTURE_API.apiBase, [
      dockerOf("team-a"),
      dockerOf("team-b", [
        { type: "PreflightCheckPassed", status: "True" },
        { type: "ProviderInstalled", status: "False" },
        { type: "Ready", status: "False" },
      ]),
    ]);
    await opened();

    expect(tooltipOf(DOCKER, "condition")).toContain("InfrastructureProvider team-a/docker: Healthy");
    expect(tooltipOf(DOCKER, "condition")).toContain("InfrastructureProvider team-b/docker: Unhealthy");
    expect(tooltipOf(DOCKER, "activities")).toContain("InfrastructureProvider team-a/docker: Idle");
    expect(within(rowOf(DOCKER)).getByTestId("capi-provider-health").dataset.word).toBe("Unhealthy");
  });

  it("says why an object of the operator that is being deleted has no health, in Condition and in Status", async () => {
    serving();
    const docker = dockerOf("team-a");
    const deleting = { deletionTimestamp: "2026-01-01T00:00:00Z", finalizers: ["one"] };

    holdItems(INFRASTRUCTURE_API.apiBase, [{ ...docker, metadata: { ...docker.metadata, ...deleting } }]);
    await opened();

    const why = "This InfrastructureProvider is being deleted, and has no health.";

    expect(cellOf(DOCKER, "health")).toBe("N/A");
    expect(tooltipOf(DOCKER, "health")).toBe(why);
    expect(cellOf(DOCKER, "status")).toBe("N/A");
    expect(tooltipOf(DOCKER, "status")).toBe(why);
  });
});

describe("the sort of the columns (SPEC-0016, The page and its list)", () => {
  it.each([
    // By the order of the types of clusterctl, then the label.
    ["name", EVERY],
    // v1.0.0, v1.14.4, v1.15.1, then those with none.
    ["version", [IPAM, CORE, DOCKER, KUBEADM, CONTROL_PLANE]],
    ["namespace", [CORE, IPAM, DOCKER, KUBEADM, CONTROL_PLANE]],
    ["recordedBy", [CORE, IPAM, DOCKER, KUBEADM, CONTROL_PLANE]],
    // Not available, Not known, Available.
    ["controller", [DOCKER, KUBEADM, CONTROL_PLANE, IPAM, CORE]],
    ["activity", [DOCKER, CORE, KUBEADM, CONTROL_PLANE, IPAM]],
    ["condition", [DOCKER, CORE, KUBEADM, CONTROL_PLANE, IPAM]],
    ["status", [DOCKER, CORE, KUBEADM, CONTROL_PLANE, IPAM]],
    ["age", [CORE, DOCKER, IPAM, KUBEADM, CONTROL_PLANE]],
  ])("puts the rows of %s in their order, those with no value last", async (column, order) => {
    serving();
    await opened();
    expect(sortedBy(column)).toEqual(order);
  });

  it("puts the rows of Clusters by their number, those that count none last", async () => {
    serving();
    // One of the two Clusters has its Machines, so that the bootstrap provider serves fewer than the others.
    holdItems(APIS.machines.apiBase, objectsOf("Machine", ["healthy"]));
    await opened();
    expect(sortedBy("clusters")).toEqual([KUBEADM, CORE, CONTROL_PLANE, DOCKER, IPAM]);
  });

  it("gives every row of a column a key of one length, which the host compares pair by pair", async () => {
    serving();
    await opened();
    for (const [column, keyOf] of Object.entries(lastTable().sortable)) {
      expect(new Set(itemsOf().map((item) => keyOf(item).length)).size, column).toBe(1);
    }
  });
});

describe("the name and the row (SPEC-0004, P13; SPEC-0016, P12)", () => {
  it("open the details from the name, a button that Tab reaches, and from the row, for the pointer alone", async () => {
    serving();

    const { param } = await opened();

    expect(nameOf(DOCKER).tagName).toBe("BUTTON");
    expect(nameOf(DOCKER).tabIndex).toBe(0);
    expect(nameOf(DOCKER).textContent).toBe(DOCKER);
    expect(rowOf(DOCKER).getAttribute("role")).toBeNull();
    expect(rowOf(DOCKER).getAttribute("tabindex")).toBeNull();

    fireEvent.click(nameOf(DOCKER));
    expect(param.set.mock.calls).toEqual([[DOCKER]]);
    expect(screen.getByTestId("host-drawer-title").textContent).toBe(DOCKER);

    // The row stops its click, which would close the drawer that it opens.
    fireEvent.click(rowOf(CORE).children[1]);
    expect(param.set).toHaveBeenLastCalledWith(CORE);
    expect(param.clear).not.toHaveBeenCalled();
    expect(screen.getByTestId("host-drawer-title").textContent).toBe(CORE);

    fireEvent.click(rowOf(CORE).children[1]);
    expect(screen.getByTestId("host-drawer-title").textContent).toBe(CORE);
  });

  it("get the focus back as the details close, by their icon and by Escape", async () => {
    serving();
    await opened(DOCKER);

    fireEvent.click(screen.getByTestId("capi-provider-details-close"));
    expect(screen.queryByTestId("capi-provider-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(DOCKER));

    fireEvent.click(nameOf(CORE));
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-provider-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(CORE));
  });
});

describe("the details that the address opens (SPEC-0016, P12, The states that are not the happy one)", () => {
  it("wait for the rows, then show the provider of the label", async () => {
    serving();

    const release = host.deferLoadsOf(INVENTORY_API.apiBase);

    await opened(CORE);
    expect(screen.getByTestId("host-drawer-title").textContent).toBe(CORE);
    expect(screen.queryByTestId("capi-provider-details-view")).toBeNull();

    release();
    await settle();
    expect(screen.getByTestId("capi-provider-details-type").textContent).toBe("CoreProvider");
  });

  it("say of a label that no row holds that it was not found, with the notice of a source that was refused", async () => {
    serving();
    refuse(INVENTORY_API.apiBase, "providers", ["", ...NAMESPACES]);
    await opened("infrastructure-none");

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe("No provider infrastructure-none was found.");
    expect(screen.getByTestId("capi-provider-details-notice").textContent).toContain("providers is forbidden");
  });

  it("stay open on a provider that the search leaves out of the rows", async () => {
    serving();
    await opened(DOCKER);
    type(CORE);
    expect(labels()).toEqual([CORE]);
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-provider-details-type").textContent).toBe("InfrastructureProvider");
  });
});

describe("the sections of the details and what they open (SPEC-0016, P10, P14)", () => {
  const details = () => screen.getByTestId("capi-provider-details-view");
  const press = (opens: string) => {
    const button = details().querySelector<HTMLButtonElement>(`button[data-capi-opens="${opens}"]`);

    if (button === null) throw new Error(`No button opens ${opens}`);
    fireEvent.click(button);
  };

  it("have one kind of link to the details of the host, that of a Deployment", async () => {
    serving();
    holdItems(INVENTORY_API.apiBase, [
      inventoryEntry(DOCKER, "capi-system", { providerName: "docker", type: "InfrastructureProvider" }),
    ]);
    await opened(DOCKER);

    expect(details().textContent).toContain("InfrastructureProvider team-a/docker");
    expect(within(details()).getAllByTestId("capi-provider-details-entry")).toHaveLength(1);
    expect([...details().querySelectorAll("a")].map((link) => link.getAttribute("href"))).toEqual([
      `?kube-details=${encodeURIComponent("/apis/apps/v1/namespaces/team-a/deployments/capd-controller-manager")}`,
    ]);
  });

  it("open the details of each Cluster that the provider serves, as many as the column counts", async () => {
    serving();
    await opened(DOCKER);

    const [{ metadata }] = objectsOf("Cluster") as unknown as [{ metadata: { namespace: string; name: string } }];
    const address = `${metadata.namespace}/${metadata.name}`;

    expect(within(details()).getAllByTestId("capi-provider-details-cluster")).toHaveLength(CLUSTERS);
    press(`cluster:${address}`);
    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { details: address }]]);
  });

  it("open the page of a kind, and that of the Clusters for the core, with no parameter", async () => {
    serving();
    await opened(CORE);

    press("page:clusters");
    press("page");
    expect(host.navigateExtension.mock.calls).toEqual([
      ["clusters", undefined],
      ["clusters", undefined],
    ]);
  });

  it("say why no Cluster is counted, as the column does, where the Clusters were refused", async () => {
    serving();
    refuse(APIS.clusters.apiBase, "clusters", NAMESPACES);
    await opened(DOCKER);

    const why = within(rowOf(DOCKER)).getByTestId("capi-provider-clusters-tooltip").textContent;

    expect(why).not.toBe("");
    expect(screen.getByTestId("capi-provider-details-clusters-none").textContent).toBe(`N/A${why}`);
  });
});

describe("the header and the search (SPEC-0016, P6, P12)", () => {
  it("has the title, the count of the rows, the namespace filter of the host and a search that does not take the focus", async () => {
    serving();
    await opened();

    const page = screen.getByTestId("capi-providers-page");

    expect(page.querySelector("h5")?.textContent).toBe(PAGE_TITLE);
    expect(PAGE_TITLE).toBe("Providers");
    expect(count()).toBe(`${EVERY.length} items`);
    expect(screen.getByTestId("host-namespace-filter").id).toBe(FILTER_ID);
    expect(screen.getByTestId("host-search-input").dataset.autofocus).toBe("false");
    expect(screen.getByTestId("host-search-input").getAttribute("placeholder")).toBe("Search Providers...");
  });

  it("keeps the rows that match, by the name of a Cluster served too, and says how many of them in the words of the host", async () => {
    serving();
    await opened();

    type("  OPERATOR ");
    expect(labels()).toEqual([DOCKER]);
    expect(count()).toBe(`Filtered: 1 / ${EVERY.length}`);

    const [cluster] = objectsOf("Cluster", ["healthy"]);
    const { namespace, name } = cluster.metadata as { namespace: string; name: string };

    type(`${namespace}/${name}`);
    expect(labels()).toEqual([CORE, KUBEADM, CONTROL_PLANE, DOCKER]);

    type("");
    expect(labels()).toEqual(EVERY);
    expect(count()).toBe(`${EVERY.length} items`);
  });

  it("says that no provider matches, in the place of the table, and, while the Clusters were not all read, that their names were not all searched", async () => {
    serving();
    refuse(APIS.clusters.apiBase, "clusters", [NAMESPACES[0]]);
    await opened();
    type("nothing");

    const words = screen.getByTestId("capi-providers-no-match");

    expect(words.getAttribute("role")).toBe("status");
    expect([...words.children].map((line) => line.textContent)).toEqual([
      "No providers match nothing",
      "The names of the Clusters were not all searched, since they could not all be read.",
    ]);
    expect(rows()).toHaveLength(0);
    expect(count()).toBe(`Filtered: 0 / ${EVERY.length}`);
  });

  it("says one item in the singular", async () => {
    serving();
    runInAction(() => {
      host.crdStore.items = [];
    });
    for (const base of [INFRASTRUCTURE_API.apiBase, DEPLOYMENTS]) holdItems(base, []);
    holdItems(INVENTORY_API.apiBase, [inventoryEntry(CORE, "capi-system", { type: "CoreProvider" })]);
    await opened();
    expect(count()).toBe("1 item");
  });
});

describe("while the page loads (SPEC-0016, P13, The states that are not the happy one)", () => {
  it.each([
    ["the inventory", INVENTORY_API.apiBase],
    ["the Deployments", DEPLOYMENTS],
  ])(
    "shows the spinner of the host in the place of the rows, and no count, until the first read of %s has ended",
    async (_name, base) => {
      serving();

      const release = host.deferLoadsOf(base);

      await opened();
      expect(screen.getByTestId("capi-providers-spinner")).toBeDefined();
      expect(table).not.toHaveBeenCalled();
      expect(count()).toBe("");
      expect(screen.queryByTestId("capi-providers-none")).toBeNull();

      release();
      await settle();
      expect(screen.queryByTestId("capi-providers-spinner")).toBeNull();
      expect(labels()).toEqual(EVERY);
    },
  );

  it("says no notice of a source until the first read of every other has ended (SPEC-0006, P15)", async () => {
    serving();
    refuse(INVENTORY_API.apiBase, "providers", ["", ...NAMESPACES]);

    const release = host.deferLoadsOf(DEPLOYMENTS);

    await opened();
    expect(providersObjects().inventory?.state).toBe("held");
    expect(sourceNotices()).toEqual([]);
    release();
    await settle();
    expect(sourceNotices()).toHaveLength(1);
  });

  it("draws no row from the read that another view holds without the inventory, before its own effect takes it", async () => {
    serving();

    const letGo = holdProvidersRead();

    await settle();

    const release = host.deferLoadsOf(INVENTORY_API.apiBase);

    await opened();
    expect(table).not.toHaveBeenCalled();
    release();
    await settle();
    expect(labels()).toEqual(EVERY);
    letGo();
  });

  it("shows the spinner in the cells of Clusters alone while the Clusters load, and in that of a bootstrap provider while the Machines do", async () => {
    serving();

    const releaseClusters = host.deferLoadsOf(APIS.clusters.apiBase);
    const releaseMachines = host.deferLoadsOf(APIS.machines.apiBase);
    const waiting = () =>
      EVERY.filter((label) => within(rowOf(label)).queryByTestId("capi-provider-clusters-pending") !== null);

    await opened();
    expect(waiting()).toEqual([CORE, KUBEADM, CONTROL_PLANE, DOCKER]);
    expect(cellOf(CORE, "version")).toBe("v1.14.4");
    expect(count()).toBe(`${EVERY.length} items`);

    releaseClusters();
    await settle();
    expect(waiting()).toEqual([KUBEADM]);
    expect(cellOf(CORE, "clusters")).toBe(String(CLUSTERS));

    releaseMachines();
    await settle();
    expect(waiting()).toEqual([]);
    expect(cellOf(KUBEADM, "clusters")).toBe(String(CLUSTERS));
  });
});

describe("a read that ends with no object", () => {
  it("takes the spinner away from the cells of Clusters, which say 0 with why", async () => {
    serving();
    holdItems(APIS.clusters.apiBase, []);

    const release = host.deferLoadsOf(APIS.clusters.apiBase);

    await opened();
    expect(within(rowOf(CORE)).getByTestId("capi-provider-clusters-pending")).toBeDefined();
    release();
    await settle();
    expect(cellOf(CORE, "clusters")).toBe("0");
    expect(tooltipOf(CORE, "clusters")).toBe(
      "No Cluster read in the namespaces selected names a kind of this provider.",
    );
  });
});

describe("the namespace filter (SPEC-0016, P12, P13)", () => {
  it("changes the Clusters that are counted, and leaves out no provider", async () => {
    serving();
    await opened();
    expect(cellOf(CORE, "clusters")).toBe(String(CLUSTERS));

    act(() => select([NAMESPACES[0]]));
    await settle();
    expect(cellOf(CORE, "clusters")).toBe(String(objectsOf("Cluster", ["healthy"]).length));
    expect(labels()).toEqual(EVERY);
  });
});

describe("the life of the reads (SPEC-0016, P13; SPEC-0006, P20)", () => {
  // The stores of the extension's own class that this page built for a kind, which a test file keeps for its frame.
  const loadsOf = (from: number, apiBase: string) =>
    (host.builtStores.slice(from) as FakeStore[])
      .filter((store) => store.api.apiBase === apiBase)
      .reduce((sum, store) => sum + store.loadAll.mock.calls.length, 0);

  it("holds the read of the providers with the inventory from the mount to the unmount, and reads the Clusters and the Machines once each", async () => {
    serving();

    const built = host.builtStores.length;
    const { view } = await opened();

    expect(heldProvidersRead()?.inventoryHolders).toBe(1);
    for (const kind of ["clusters", "machines"] as const) expect(loadsOf(built, APIS[kind].apiBase), kind).toBe(1);

    view.unmount();
    await settle();
    expect(heldProvidersRead()).toBeUndefined();

    // A change of the filter reads nothing more.
    act(() => select([NAMESPACES[0]]));
    await settle();
    for (const kind of ["clusters", "machines"] as const) expect(loadsOf(built, APIS[kind].apiBase), kind).toBe(1);
  });

  it("draws its rows under StrictMode, which takes and lets go each read once more, as Freelens dev renders", async () => {
    serving();
    render(<StrictMode>{pageOf()}</StrictMode>);
    await settle();
    expect(labels()).toEqual(EVERY);
    expect(cellOf(KUBEADM, "clusters")).toBe(String(CLUSTERS));
    expect(heldProvidersRead()?.inventoryHolders).toBe(1);
  });

  it("makes the rows once for what they read, and not again as the search or the details change", async () => {
    serving();

    const { param } = await opened();
    const made = vi.mocked(providerRows).mock.calls.length;

    type("cluster");
    type("");
    act(() => param.set(DOCKER));
    expect(providerRows).toHaveBeenCalledTimes(made);
  });

  it("makes the rows again for a definition that comes, that changes and that can be listed again while the page is open", async () => {
    serving();
    await opened();

    const vsphere = (resourceVersion: string, label: string) => {
      const made = definition("demoes.infrastructure.dev.example", "infrastructure.dev.example", "Demo", {
        [PROVIDER]: label,
      });

      return Object.assign(made, { metadata: { ...made.metadata, resourceVersion } });
    };

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, vsphere("1", "infrastructure-demo")];
    });
    await settle();
    expect(labels()).toContain("infrastructure-demo");

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, vsphere("2", "infrastructure-later")];
    });
    await settle();
    expect(labels()).toContain("infrastructure-later");
    expect(labels()).not.toContain("infrastructure-demo");

    host.crdList.mockRejectedValue(forbidden("customresourcedefinitions"));
    runInAction(() => {
      host.crdStore.failedLoading = true;
    });
    await settle();
    expect(labels()).toEqual([CORE, DOCKER, IPAM]);
    runInAction(() => {
      host.crdStore.failedLoading = false;
    });
    await settle();
    expect(labels()).toContain("infrastructure-later");
  });

  it("leaves no timer of its next evaluation behind once it is closed", async () => {
    serving();
    holdItems(INFRASTRUCTURE_API.apiBase, [
      operatorOfVersions("InfrastructureProvider", "docker", "team-a", { wanted: "v1.15.1" }),
    ]);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    const { view } = await opened();
    const open = vi.getTimerCount();

    view.unmount();
    expect(open - vi.getTimerCount()).toBeGreaterThan(0);
    await settle();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("evaluates the model again at the time that a result of an object of the operator names", async () => {
    // Not installed yet: its Provisioning changes its tone at the end of its threshold.
    const installing = operatorOfVersions("InfrastructureProvider", "docker", "team-a", { wanted: "v1.15.1" });
    const next = statusOf(installing, { now: CAPTURE }).changesAt;

    if (next === undefined) throw new Error("The result names no time");

    serving();
    holdItems(INFRASTRUCTURE_API.apiBase, [installing]);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);
    await opened();

    const made = vi.mocked(providerRows).mock.calls.length;

    act(() => {
      vi.advanceTimersByTime(next - CAPTURE - 1);
    });
    expect(providerRows).toHaveBeenCalledTimes(made);
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(providerRows).toHaveBeenCalledTimes(made + 1);
    expect(vi.mocked(providerRows).mock.lastCall?.[0].now).toBe(next);
  });
});

describe("a source that could not be read (SPEC-0016, P11, The states that are not the happy one)", () => {
  it("says the refusal of the Clusters over the table, and N/A with the permission in the cells of the types that serve them, never a number", async () => {
    serving();
    refuse(APIS.clusters.apiBase, "clusters", [NAMESPACES[0]]);
    await opened();

    const page = screen.getByTestId("capi-providers-page").textContent ?? "";

    expect(page).toContain("clusters is forbidden");
    expect(sourceNotices()).toEqual([]);
    for (const label of [CORE, KUBEADM, CONTROL_PLANE, DOCKER]) {
      expect(cellOf(label, "clusters"), label).toBe("N/A");
      expect(tooltipOf(label, "clusters"), label).toBe(
        "The Clusters could not all be read in the namespaces selected: reading them takes list and watch on clusters of cluster.x-k8s.io.",
      );
    }
    expect(labels()).toEqual(EVERY);
    expect(count()).toBe(`${EVERY.length} items`);
  });

  it("says the refusal of the Machines, and N/A for the bootstrap provider alone, whose Clusters they name", async () => {
    serving();
    refuse(APIS.machines.apiBase, "machines", [NAMESPACES[1]]);
    await opened();

    expect(screen.getByTestId("capi-providers-page").textContent).toContain("machines is forbidden");
    expect(cellOf(KUBEADM, "clusters")).toBe("N/A");
    for (const label of [CORE, CONTROL_PLANE, DOCKER]) expect(cellOf(label, "clusters")).toBe(String(CLUSTERS));
  });

  it("says the refusal of the definitions with its answer and its permission, and keeps the providers that the objects name", async () => {
    serving();
    runInAction(() => {
      host.crdStore.failedLoading = true;
      host.crdStore.items = [];
    });
    host.crdList.mockRejectedValue(forbidden("customresourcedefinitions"));
    await opened();

    const [notice, ...others] = sourceNotices();

    expect(others).toEqual([]);
    expect(notice).toContain("customresourcedefinitions is forbidden");
    expect(notice).toContain("Listing them takes list on customresourcedefinitions of apiextensions.k8s.io.");
    expect(labels()).toEqual([CORE, DOCKER, IPAM]);
    expect(cellOf(CORE, "clusters")).toBe(String(CLUSTERS));
    expect(cellOf(DOCKER, "clusters")).toBe("N/A");
    expect(tooltipOf(DOCKER, "clusters")).toContain("The definitions of this cluster could not be listed");
  });

  it("says the refusal of the inventory, and Not known for what records a provider that nothing else names", async () => {
    serving();
    refuse(INVENTORY_API.apiBase, "providers", ["", ...NAMESPACES]);
    await opened();

    expect(sourceNotices()).toHaveLength(1);
    expect(sourceNotices()[0]).toContain("The Provider objects of clusterctl could not be read.");
    expect(sourceNotices()[0]).toContain("providers is forbidden");
    expect(cellOf(KUBEADM, "recorded-by")).toBe("Not known");
    expect(cellOf(DOCKER, "recorded-by")).toBe("Operator");
  });

  it("says of a kind of the operator that was refused why no state and no age is known, and never that no object names the provider", async () => {
    serving();
    refuse(INFRASTRUCTURE_API.apiBase, "infrastructureproviders", ["", ...NAMESPACES]);
    await opened(DOCKER);

    for (const cell of ["activities", "health", "age", "recorded-by"]) {
      expect(tooltipOf(DOCKER, cell), cell).toMatch(/^The InfrastructureProviders could not be read over the whole/);
    }
    expect(screen.getByTestId("capi-provider-details-activity-tooltip").textContent).toBe(
      tooltipOf(DOCKER, "activities"),
    );
  });

  it("gives in the tooltip of a controller the answer of the last read of its source", async () => {
    serving();

    const built = host.builtStores.length;

    await opened();

    const deployments = (host.builtStores.slice(built) as FakeStore[]).find(
      (store) => store.api.apiBase === DEPLOYMENTS,
    );

    for (const message of ["made up, the first", "made up, the second"]) {
      // The read works and fails again before the page is drawn, so that its state is the same and its answer is not.
      act(() => {
        deployments?.recoverReload();
        deployments?.failReload(new Error(message));
      });
      expect(tooltipOf(KUBEADM, "controller")).toContain(message);
    }
  });

  it("says that whether the cluster holds a provider is not known, and no count, where nothing names one after a refusal", async () => {
    serving();
    runInAction(() => {
      host.crdStore.items = [];
    });
    for (const base of [INFRASTRUCTURE_API.apiBase, DEPLOYMENTS]) holdItems(base, []);
    refuse(INVENTORY_API.apiBase, "providers", ["", ...NAMESPACES]);
    await opened();

    const words = screen.getByTestId("capi-providers-none");

    expect(words.getAttribute("role")).toBe("status");
    expect(words.textContent).toMatch(/^Whether this cluster holds a provider is not known/);
    expect(count()).toBe("");
    expect(rows()).toHaveLength(0);
  });

  it("says that no provider was found where every source was read and none names one", async () => {
    serving();
    runInAction(() => {
      host.crdStore.items = [];
    });
    for (const base of [INFRASTRUCTURE_API.apiBase, DEPLOYMENTS, INVENTORY_API.apiBase]) holdItems(base, []);
    await opened();
    expect(screen.getByTestId("capi-providers-none").textContent).toMatch(/^No provider was found: /);
  });
});

describe("a cluster that does not serve the Clusters at v1beta2 (SPEC-0004, P20; SPEC-0006, P15; SPEC-0016)", () => {
  // No read of the page starts, and the namespaces filter nothing.
  function expectNoRead() {
    expect(heldProvidersRead()).toBeUndefined();
    expect(screen.queryByTestId("host-namespace-filter")).toBeNull();
    expect(sourceNotices()).toEqual([]);
  }

  it("says that it checks, under the title, before the host has read the definitions, and draws no table", async () => {
    await opened();
    expect(screen.getByTestId("capi-providers-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByTestId("capi-providers-page").querySelector("h5")?.textContent).toBe("Providers");
    expect(table).not.toHaveBeenCalled();
    expect(heldProvidersRead()).toBeUndefined();
  });

  it("says that Cluster API is not installed and what installs it, over the providers of the definitions that are left, with no read", async () => {
    runInAction(() => {
      host.crdStore.items = [DEV_CLUSTERS];
      host.crdStore.isLoaded = true;
    });
    await opened(DOCKER);

    const words = screen.getByTestId("capi-providers-not-served").textContent ?? "";

    expect(words).toContain("Cluster API is not installed in this cluster");
    expect(words).toContain("clusterctl init, or the Cluster API Operator, installs it.");
    expectNoRead();
    expect(labels()).toEqual([DOCKER]);
    expect(count()).toBe("1 item");
    expect(cellOf(DOCKER, "clusters")).toBe("N/A");
    expect(words).toContain(" This cluster serves no kind of the Cluster API Operator.");
    for (const cell of ["version", "namespace", "clusters", "activities", "health", "status", "age"]) {
      expect(tooltipOf(DOCKER, cell), cell).toBe(
        "The providers are read only where the cluster serves the Clusters at v1beta2.",
      );
    }
    expect(cellOf(DOCKER, "recorded-by")).toBe("Not known");
    expect(within(rowOf(DOCKER)).getByTestId("capi-provider-controller").dataset.word).toBe("Not known");
    expect(screen.getByTestId("capi-provider-details-type").textContent).toBe("InfrastructureProvider");
  });

  it("says beside it that the cluster serves the kinds of the operator where it does", async () => {
    runInAction(() => {
      host.crdStore.items = [
        DEV_CLUSTERS,
        definition(
          "infrastructureproviders.operator.cluster.x-k8s.io",
          "operator.cluster.x-k8s.io",
          "InfrastructureProvider",
          {},
        ),
      ];
      host.crdStore.isLoaded = true;
    });
    await opened();
    expect(screen.getByTestId("capi-providers-not-served").textContent).toMatch(
      /installs it\. This cluster serves the kinds of the Cluster API Operator\.$/,
    );
  });

  it("says the versions of an older Cluster API, and nothing of what installs it, over the providers of the definitions", async () => {
    host.registerApi({
      ...APIS.clusters,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/clusters",
    });
    runInAction(() => {
      host.crdStore.items = DEFINITIONS;
      host.crdStore.isLoaded = true;
    });
    await opened();

    const words = screen.getByTestId("capi-providers-not-served").textContent ?? "";

    expect(words).toContain("This cluster serves Clusters at v1beta1 alone");
    expect(words).not.toContain("clusterctl init");
    expectNoRead();
    expect(labels()).toEqual([CORE, KUBEADM, CONTROL_PLANE, DOCKER]);
  });

  it("starts its reads, with every row, once the host registers the API of the Clusters", async () => {
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.isLoaded = true;
    });
    await opened();
    expect(screen.getByTestId("capi-providers-none").textContent).toMatch(/^No provider was found: /);

    act(() => serving());
    await settle();
    expect(screen.queryByTestId("capi-providers-not-served")).toBeNull();
    expect(labels()).toEqual(EVERY);
    expect(heldProvidersRead()?.inventoryHolders).toBe(1);
  });
});
