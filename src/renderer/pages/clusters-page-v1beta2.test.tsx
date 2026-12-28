// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, addOnObjects } from "../../../integration/__tests__/add-on-objects";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  definition,
  FakeStore,
  hostObject,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  TREE_APIS,
} from "../../../test/host-stores";
import { withoutProvidersRead } from "../../../test/provider-sources";
import { deletionOf } from "../../common/views/cluster-deletion";
import { clusterViewOf } from "../../common/views/cluster-view";
import { indexContext } from "../../common/views/context";
import { pauseVerbsOf } from "../../common/views/pause";
import markStyles from "../components/marks.module.scss";
import * as CreateForm from "../details/create-cluster-form";
import { DELETE_CLUSTER } from "../details/delete-cluster-button";
import { heldProvidersRead } from "../reads/providers-read";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import styles from "./clusters-page.module.scss";
import { ClustersPage, COLUMNS, TABLE_ID } from "./clusters-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";
import type * as Deletion from "../../common/views/cluster-deletion";
import type * as View from "../../common/views/cluster-view";
import type * as Context from "../../common/views/context";
import type * as Pause from "../../common/views/pause";

// The indexes of the context, counted where the page builds them.
vi.mock("../../common/views/context", async (importOriginal) => {
  const actual = await importOriginal<typeof Context>();

  return { ...actual, indexContext: vi.fn(actual.indexContext) };
});

// The function of the state of a view of one Cluster, which a case makes throw (P15).
vi.mock("../../common/views/cluster-view", async (importOriginal) => {
  const actual = await importOriginal<typeof View>();

  return { ...actual, clusterViewOf: vi.fn(actual.clusterViewOf) };
});

// The function of the actions of a pause, which a case makes throw (SPEC-0019).
vi.mock("../../common/views/pause", async (importOriginal) => {
  const actual = await importOriginal<typeof Pause>();

  return { ...actual, pauseVerbsOf: vi.fn(actual.pauseVerbsOf) };
});

// Whether a Cluster may be deleted, which a case makes throw (SPEC-0026, P1).
vi.mock("../../common/views/cluster-deletion", async (importOriginal) => {
  const actual = await importOriginal<typeof Deletion>();

  return { ...actual, deletionOf: vi.fn(actual.deletionOf) };
});

// The cases of SPEC-0004, "Tests", "Unit", `clusters-page-v1beta2.test.tsx`: the props that the layout of the host
// gets, the reads through the adapters of the page, the states and their words, and the details that the page opens
// over its list, with their parameter and their focus.
// The layout of the stub records its props and renders the parts where the host calls back into the page; the
// subscription is the host's, which the stub does not run: the test drives the loads through the adapters, as the
// host would.

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isReady: boolean;
  isSelectable: boolean;
  hasDetailsView?: boolean;
  onDetails?: (cluster: HostObject) => void;
  renderItemMenu: unknown;
  addRemoveButtons: { onRemove?: unknown; onAdd?: () => void; addTooltip?: unknown };
  subscribeStores?: boolean;
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((cluster: HostObject) => unknown[])[];
  sortingCallbacks: Record<string, (cluster: HostObject) => unknown>;
  renderTableHeader: unknown[];
  tableProps: Record<string, unknown>;
  customizeHeader?: unknown;
};

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

const layout = Renderer.Component.KubeObjectListLayout;

// The extension, which the registration gives the page.
const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

// The parameter `details` of the page, as the host gives it: its value in the address of the frame (P6).

// The stores of the extension's own class built since a count, but those of the read of the providers (SPEC-0006,
// P20).
function ownStoresSince(count: number): unknown[] {
  return withoutProvidersRead(host.builtStores.slice(count));
}

function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

// The page as the host renders it, with its parameters, `details` and the `class` of its filter (SPEC-0012, P4), given
// the extension from its registration.
function pageOf(param = detailsParam(), clusterClass = detailsParam()) {
  return (
    <ClustersPage
      params={{
        details: param as unknown as Extensions.Navigation.PageParam<string>,
        class: clusterClass as unknown as Extensions.Navigation.PageParam<string>,
      }}
      extension={EXTENSION}
    />
  );
}

function lastLayout(): LayoutProps {
  const calls = layout.mock.calls;

  return calls[calls.length - 1][0] as unknown as LayoutProps;
}

function adaptersOf(props: LayoutProps): Adapter[] {
  return [props.store, ...props.dependentStores];
}

// A load of every store of the layout, of these namespaces, as the host runs it when it subscribes them.
async function loadEvery(namespaces: string[], onlyKinds?: string[]) {
  const props = lastLayout();

  await act(async () => {
    await Promise.all(
      adaptersOf(props)
        .filter((adapter) => onlyKinds === undefined || onlyKinds.includes(adapter.api.kind))
        .map((adapter) =>
          adapter.loadAll({ namespaces, reqInit: { signal: new AbortController().signal }, onLoadFailure: vi.fn() }),
        ),
    );
  });
}

function select(namespaces: string[], selectedAll = false) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = selectedAll ? namespaces : [...new Set([...namespaces, "default"])];
    host.context.hasSelectedAll = selectedAll;
  });
}

// The objects of a state of the fixtures in the stores of the host, as it holds them.
function hold(stores: Partial<Record<ApiName, FakeStore>>, states: string[]) {
  const objects = states.flatMap((state) => fixtureSet(state));
  const kinds: Record<string, ApiName> = {
    Cluster: "clusters",
    Machine: "machines",
    MachineSet: "machineSets",
    MachineDeployment: "machineDeployments",
    MachinePool: "machinePools",
    KubeadmControlPlane: "kubeadmControlPlanes",
    MachineHealthCheck: "healthChecks",
    ClusterClass: "clusterClasses",
  };

  for (const [kind, name] of Object.entries(kinds)) {
    stores[name]?.set(
      ofKind<KubeObject>(objects, kind).map((object) => hostObject(object as unknown as Record<string, unknown>)),
    );
  }
}

// Namespaces that a filter selects beside those that hold the objects of a case: with them the eight stores of the page
// would take more watches than its budget (P19).
const MORE = Array.from({ length: 25 }, (_, index) => `more-${index + 1}`);

// The namespaces that the frame knows, and those of them that the filter selects, with what the host answers from them.
function selectAmong(known: string[], namespaces: string[]) {
  runInAction(() => {
    host.context.allNamespaces = known;
    host.context.contextNamespaces = namespaces;
    host.context.hasSelectedAll = false;
    host.context.isLoadingAll = (asked) => known.length > 1 && known.every((namespace) => asked.includes(namespace));
  });
}

const refused = (namespace: string) =>
  new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/clusters", {
    cause: {
      kind: "Status",
      code: 403,
      message: `clusters.cluster.x-k8s.io is forbidden: cannot list resource "clusters" in the namespace "${namespace}"`,
    },
  });

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (P5, P19; SPEC-0001, A7)", () => {
  it("gets no selection, no menu of the host but an empty cell of the menu in each row, and the details of the extension on a click", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);

    const props = lastLayout();
    const [row] = screen.getAllByTestId("host-row");

    expect(props.tableId).toBe(TABLE_ID);
    expect(props.tableId).toBe("clusterApiClustersTable");
    expect(props.renderHeaderTitle).toBe("Workload Clusters");
    expect(props.isSelectable).toBe(false);
    // The rows keep the cell of the menu that the header always has, empty, so that the columns line up.
    expect(props.renderItemMenu).toBeTypeOf("function");
    expect((props.renderItemMenu as (item: HostObject) => unknown)(props.items[0])).toBeNull();
    expect(within(row).getByTestId("host-row-menu").childNodes).toHaveLength(0);
    expect(within(screen.getByTestId("host-header")).getByTestId("host-head-menu")).toBeDefined();
    // A click on a row opens the details of the extension: the layout keeps its rows clickable, and calls the page,
    // which opens no details of the host (P13, P15).
    expect(props.hasDetailsView).toBeUndefined();
    expect(props.onDetails).toBeTypeOf("function");
    expect(props.renderTableHeader).toBe(COLUMNS);
  });

  it("gets a title for each column in a flat badge of the host that never expands, whose tooltip carries it whole", () => {
    const titles = [
      "Name",
      "Namespace",
      "Control plane",
      "Workers",
      "Version",
      "ClusterClass",
      "Activity",
      "Condition",
      "Status",
      "Age",
    ];

    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((title) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-clusters-head", children: title },
      ]),
    );
  });

  it("gets addRemoveButtons with an own key onRemove that holds undefined, which the layout spreads over its own", () => {
    serve();
    render(pageOf());

    const props = lastLayout();

    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
  });

  it("creates a Cluster by the round button of the host, alone there, from the one namespace that the page shows", () => {
    // The action has cases of its own, and reads of its own that no case here needs.
    const action = { title: "the form" } as unknown as ReturnType<typeof CreateForm.createClusterAction>;
    const start = vi.spyOn(CreateForm, "createClusterAction").mockReturnValue(action);
    const param = detailsParam();

    onTestFinished(() => start.mockRestore());
    serve();
    select(["team-a"]);
    render(pageOf(param));

    const button = screen.getByTestId("host-add");

    expect(button.textContent).toContain("Create Cluster");
    expect(screen.queryByTestId("host-remove")).toBeNull();
    button.focus();
    fireEvent.click(button);
    expect(openedAction()?.action).toBe(action);
    expect(openedAction()?.opener).toBe(button);
    expect(start.mock.calls[0][0].namespace).toBe("team-a");
    act(() => closeAction());
    // Of two, the user chooses.
    select(["team-a", "default"]);
    fireEvent.click(button);
    act(() => closeAction());
    expect(start.mock.calls[1][0].namespace).toBeUndefined();
    // The new Cluster opens in the page itself.
    expect(param.set).not.toHaveBeenCalled();
    start.mock.calls[1][0].openCluster("default", "demo");
    expect(param.set.mock.calls).toEqual([["default/demo"]]);
    expect(host.navigateExtension).not.toHaveBeenCalled();
  });

  it("gets as its stores the adapters of the Clusters and of the context, no kind of the operator among them, subscribed (SPEC-0006, P20)", () => {
    serve();
    render(pageOf());

    const props = lastLayout();

    expect(props.store.api.kind).toBe("Cluster");
    expect(props.dependentStores.map((adapter) => adapter.api.kind)).toEqual([
      "Machine",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "MachineHealthCheck",
      "ClusterClass",
    ]);
    expect(props.subscribeStores).toBeUndefined();
    // The store of definitions is only read: the host subscribes it itself (P19).
    expect(adaptersOf(props).some((adapter) => adapter.api.kind === "CustomResourceDefinition")).toBe(false);
  });

  it("loads and subscribes nothing itself", () => {
    const stores = serve();

    render(pageOf());

    for (const store of Object.values(stores)) {
      expect(store?.loadAll).not.toHaveBeenCalled();
      expect(store?.subscribe).not.toHaveBeenCalled();
    }
  });

  it("gives one adapter to a store that two references name", async () => {
    const stores = serve();

    hold(stores, ["healthy", "paused"]);
    select(["freelens-capi-healthy", "freelens-capi-paused"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy", "freelens-capi-paused"]);

    const props = lastLayout();

    expect(props.items).toHaveLength(2);
    expect(adaptersOf(props).filter((adapter) => adapter.api.kind === "KubeadmControlPlane")).toHaveLength(1);
  });

  it("searches the fields that getSearchFields() of the host gives and the words that the columns show (P14)", async () => {
    const stores = serve();

    hold(stores, ["paused"]);
    select(["freelens-capi-paused"]);
    render(pageOf());
    await loadEvery(["freelens-capi-paused"]);

    const props = lastLayout();
    const [cluster] = props.items;
    const words = props.searchFilters.flatMap((filter) => filter(cluster));

    expect(words).toEqual(expect.arrayContaining(cluster.getSearchFields()));
    expect(words).toEqual(expect.arrayContaining(["freelens-capi-paused", "Healthy", "stale", "Paused", "v1.37.0"]));
    expect(words.some((word) => typeof word === "string" && word.startsWith("cluster.x-k8s.io/cluster-name="))).toBe(
      true,
    );
  });
});

describe("the search of the Status (P14)", () => {
  it("finds the rows of the text that their Status shows, whole, and gives no word for a Cluster that reports none", async () => {
    const stores = serve();
    const states = ["healthy", "topology-failed", "rolling-out"];
    const namespaces = states.map((state) => `freelens-capi-${state}`);

    hold(stores, states);
    // The Cluster of rolling-out before its first condition: its Status reads N/A, which is no word of the search.
    stores.clusters?.set(
      states.map((state) => {
        const [cluster] = ofKind<KubeObject>(fixtureSet(state), "Cluster");

        return hostObject({
          ...(cluster as unknown as Record<string, unknown>),
          ...(state === "rolling-out" ? { status: {} } : {}),
        });
      }),
    );
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);

    const { items, searchFilters } = lastLayout();
    const wordsOf = (cluster: HostObject) => searchFilters.flatMap((filter) => filter(cluster));
    const shown = screen.getAllByTestId("capi-cluster-status").map((status) => status.textContent);

    expect(items).toHaveLength(3);
    expect(shown).toHaveLength(3);
    for (const [index, cluster] of items.entries()) {
      if (cluster.getNs() === "freelens-capi-rolling-out") {
        expect(shown[index]).toBe("N/A");
        expect(wordsOf(cluster)).not.toContain("N/A");
      } else {
        expect(shown[index]).not.toBe("N/A");
        expect(wordsOf(cluster)).toContain(shown[index]);
      }
    }
  });
});

describe("the rows of the list (P7 to P12)", () => {
  it("show each Cluster of the namespaces loaded with the marks of the status model", async () => {
    const stores = serve();

    hold(stores, ["healthy", "machine-pools", "deleting"]);
    select(["freelens-capi-healthy", "freelens-capi-machine-pools", "freelens-capi-deleting"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy", "freelens-capi-machine-pools", "freelens-capi-deleting"]);

    const rows = screen.getAllByTestId("host-row");
    const health = rows.map((row) => within(row).getByTestId("capi-cluster-health").textContent);
    const activities = rows.map((row) =>
      within(row)
        .queryAllByTestId("capi-cluster-activity")
        .map((mark) => mark.textContent),
    );

    expect(health).toEqual(["Healthy", "Degraded", "N/A"]);
    expect(activities[0]).toEqual(["Idle"]);
    expect(activities[2][0]).toMatch(/^Deleting /);
    expect(within(rows[1]).getByTestId("capi-cluster-health").getAttribute("data-tone")).toBe("info");
    expect(within(rows[0]).getByTestId("capi-cluster-control-plane").textContent).toBe("1/1");
    expect(within(rows[0]).getByTestId("capi-cluster-status").textContent).toBe("Available");
  });

  it("show the spinner in the place of the counters and of the version of a Kamaji Cluster while its KamajiControlPlane loads, and the replicas and its version once it is read (SPEC-0028, P10, P11)", async () => {
    const stores = serve(undefined, [...DEFINITIONS, KAMAJI_CONTROL_PLANES]);
    const controlPlanes = new FakeStore(TREE_APIS.kamajiControlPlanes);

    host.registerApi(TREE_APIS.kamajiControlPlanes, controlPlanes);
    controlPlanes.set(
      ofKind<KubeObject>(fixtureSet("kamaji-healthy"), "KamajiControlPlane").map((object) =>
        hostObject(object as unknown as Record<string, unknown>),
      ),
    );
    hold(stores, ["kamaji-healthy"]);
    select(["freelens-capi-kamaji-healthy"]);
    render(pageOf());
    // The page reads the kind of a control plane that the Clusters that it read name, once their load has ended.
    await loadEvery(["freelens-capi-kamaji-healthy"], ["Cluster"]);

    const kinds = adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);

    expect(kinds).toContain("KamajiControlPlane");
    await loadEvery(
      ["freelens-capi-kamaji-healthy"],
      kinds.filter((kind) => kind !== "KamajiControlPlane"),
    );

    const [loading] = screen.getAllByTestId("host-row");

    // The counters of the control plane and the version are spinners, the marks too, whose input is that object; the
    // counters of the workers do not wait for it. Four spinners, each counted: the counters, the version, and the two
    // marks, the health and the activity, so that a spinner taken out of the place of the counters or of the version
    // shows, which the two of the marks alone would hide.
    expect(within(loading).queryByTestId("capi-cluster-control-plane")).toBeNull();
    expect(within(loading).queryByTestId("capi-cluster-version")).toBeNull();
    expect(within(loading).getByTestId("capi-cluster-workers")).toBeDefined();
    expect(within(loading).getAllByTestId("host-cell-spinner")).toHaveLength(4);

    await loadEvery(["freelens-capi-kamaji-healthy"], ["KamajiControlPlane"]);

    const [read] = screen.getAllByTestId("host-row");

    expect(within(read).queryAllByTestId("host-cell-spinner")).toHaveLength(0);
    expect(within(read).getByTestId("capi-cluster-control-plane").textContent).toBe("1/1");
    expect(within(read).getByTestId("capi-cluster-version").textContent).toBe("v1.36.4");
  });

  it("read the TenantControlPlanes through the store of the host, a dependent store of the list, only while the Kamaji extension is enabled, and link the tenant in the details over the list while the store holds it (SPEC-0028, P16, P17)", async () => {
    const NAME = "freelens-capi-kamaji-healthy";
    const objects = fixtureSet("kamaji-healthy");
    const stores = serve(undefined, [...DEFINITIONS, KAMAJI_CONTROL_PLANES, TENANT_CONTROL_PLANES]);
    const controlPlanes = new FakeStore(TREE_APIS.kamajiControlPlanes);
    const tenants = new FakeStore(TENANT_API);
    const held = (kind: string) =>
      ofKind<KubeObject>(objects, kind).map((object) => hostObject(object as unknown as Record<string, unknown>));
    const kinds = () => adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);
    const tenant = () => screen.getByTestId("capi-details-tenant");
    const param = detailsParam(`${NAME}/${NAME}`);

    host.registerApi(TREE_APIS.kamajiControlPlanes, controlPlanes);
    host.registerApi(TENANT_API, tenants);
    controlPlanes.set(held("KamajiControlPlane"));
    tenants.set(held("TenantControlPlane"));
    hold(stores, ["kamaji-healthy"]);
    select([NAME]);
    render(pageOf(param));
    await loadEvery([NAME], ["Cluster"]);
    await loadEvery([NAME]);

    // Not enabled: the store of the host for the TenantControlPlanes is no store of the list, nothing loads it, and
    // the row Tenant of the details says which extension shows the tenant.
    expect(kinds()).toContain("KamajiControlPlane");
    expect(kinds()).not.toContain("TenantControlPlane");
    expect(tenants.loadAll).not.toHaveBeenCalled();
    expect(tenant().textContent).toContain("@freelensapp/kamaji-extension, which is not enabled here");

    // Enabled: it joins the stores of the list; the row shows the spinner until its load ends, then the link.
    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    expect(kinds()).toContain("TenantControlPlane");
    expect(within(tenant()).getByTestId("capi-details-spinner")).toBeDefined();
    await loadEvery([NAME]);
    expect(tenants.loadAll.mock.calls.map(([options]) => options?.namespaces)).toEqual([[NAME]]);
    expect(within(tenant()).getByRole("link").textContent).toBe(NAME);
    expect(tenant().textContent).toBe(`TenantTenantControlPlane ${NAME}`);

    // The row follows the TenantControlPlane in the store, as a watch changes it, with no index of the page built
    // again: once it is gone, the reason, and the link once it is back.
    act(() => tenants.set([]));
    expect(within(tenant()).queryByRole("link")).toBeNull();
    expect(tenant().textContent).toBe(
      `TenantTenantControlPlane ${NAME}. No TenantControlPlane of this control plane is in its namespace, which was read.`,
    );
    act(() => tenants.set(held("TenantControlPlane")));
    expect(within(tenant()).getByRole("link").textContent).toBe(NAME);

    // Disabled: it leaves the stores of the list, and the row turns to its text.
    act(() => host.disableExtension(KAMAJI_EXTENSION_NAME));
    expect(kinds()).not.toContain("TenantControlPlane");
    expect(within(tenant()).queryByRole("link")).toBeNull();
    expect(tenant().textContent).toContain("@freelensapp/kamaji-extension, which is not enabled here");
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("say a refusal of the TenantControlPlanes in a notice over the list and in the row Tenant, with the answer of the cluster and the permission (SPEC-0028, P16, P17)", async () => {
    const NAME = "freelens-capi-kamaji-healthy";
    const objects = fixtureSet("kamaji-healthy");
    const stores = serve(undefined, [...DEFINITIONS, KAMAJI_CONTROL_PLANES, TENANT_CONTROL_PLANES]);
    const controlPlanes = new FakeStore(TREE_APIS.kamajiControlPlanes);
    const tenants = new FakeStore(TENANT_API);
    const message = `tenantcontrolplanes.kamaji.clastix.io is forbidden: cannot list resource "tenantcontrolplanes" in the namespace "${NAME}"`;

    host.registerApi(TREE_APIS.kamajiControlPlanes, controlPlanes);
    host.registerApi(TENANT_API, tenants);
    controlPlanes.set(
      ofKind<KubeObject>(objects, "KamajiControlPlane").map((object) =>
        hostObject(object as unknown as Record<string, unknown>),
      ),
    );
    tenants.failures = [new Error("Failed to load", { cause: { kind: "Status", code: 403, message } })];
    hold(stores, ["kamaji-healthy"]);
    select([NAME]);
    host.enableExtension(KAMAJI_EXTENSION_NAME);
    render(pageOf(detailsParam(`${NAME}/${NAME}`)));
    await loadEvery([NAME], ["Cluster"]);
    // The stores that joined once the Clusters were read, that of the TenantControlPlanes among them, whose load the
    // cluster refuses.
    expect(adaptersOf(lastLayout()).map((adapter) => adapter.api.kind)).toContain("TenantControlPlane");
    await loadEvery([NAME]);

    const notice = screen.getByTestId("capi-notice-kind-TenantControlPlane");
    const row = screen.getByTestId("capi-details-tenant");

    expect(notice.textContent).toContain("The TenantControlPlanes could not all be read");
    expect(notice.textContent).toContain(message);
    expect(notice.textContent).toContain(
      "Until they can be read, the details of the Clusters of those namespaces whose control plane is a KamajiControlPlane show its tenant as text, with the reason.",
    );
    expect(row.textContent).toContain(
      "Not read. Its kind could not be read in the namespace of the control plane: reading it takes get, list and watch on tenantcontrolplanes of kamaji.clastix.io in that namespace.",
    );
    expect(row.textContent).toContain(message);
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("show the spinner in the place of the marks whose inputs are still loading, never a mark computed without them", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"], ["Cluster"]);

    const [row] = screen.getAllByTestId("host-row");

    expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(2);
    expect(within(row).queryByTestId("capi-cluster-health")).toBeNull();
  });

  it("keep each cell on one line, cut with an ellipsis, with every mark of the cell in its tooltip (P12)", async () => {
    const stores = serve();
    const states = ["rolling-out", "paused", "machine-pool-without-machines"];
    const namespaces = ["freelens-capi-rolling-out", "freelens-capi-paused", "freelens-capi-pool-without-machines"];

    hold(stores, states);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);

    const rows = screen.getAllByTestId("host-row");
    const rowOf = (name: string) =>
      rows.find((row) => within(row).getByTestId("capi-cluster-name").textContent === name) as HTMLElement;
    const tooltip = (row: HTMLElement, testId: string) => within(row).getByTestId(`${testId}-tooltip`).textContent;

    // No content of a cell expands on a click, which would wrap it, and the marks are in a cell of one line.
    for (const row of rows) {
      expect(row.querySelectorAll('[data-expandable="true"]')).toHaveLength(0);
      expect(within(row).getByTestId("capi-cluster-activities").className).toBe(markStyles.cell);
      expect(within(row).getByTestId("capi-cluster-condition").className).toBe(markStyles.cell);
    }
    expect(tooltip(rowOf("freelens-capi-rolling-out"), "capi-cluster-activities")).toBe(
      [
        "Provisioning, for 2025-12-31T23:59:40Z, since 2025-12-31T23:59:40Z",
        "Rolling out, for 2025-12-31T23:59:40Z, since 2025-12-31T23:59:40Z",
        "Scaling down, for 2025-12-31T23:59:43Z, since 2025-12-31T23:59:43Z",
      ].join(""),
    );
    expect(tooltip(rowOf("freelens-capi-paused"), "capi-cluster-condition")).toBe(
      "HealthyStale: Paused, since 2025-12-31T23:59:45Z",
    );
    expect(tooltip(rowOf("freelens-capi-pool-without-machines"), "capi-cluster-condition")).toBe(
      "Degraded1 MachinePool of unknown health",
    );

    // The marks and the note are boxes of the line of the cell, which its stylesheet lines up at the middle.
    const condition = within(rowOf("freelens-capi-pool-without-machines")).getByTestId("capi-cluster-condition");

    expect([...condition.children].map((child) => child.className.split(" ")[0])).toEqual([
      markStyles.mark,
      markStyles.note,
    ]);
  });

  it("sort the counters by the available then the desired, the class by name then namespace, and the age as the host", async () => {
    const stores = serve();
    const namespaces = ["freelens-capi-healthy", "freelens-capi-scaling-up"];

    hold(stores, ["healthy", "scaling-up"]);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces, ["Cluster"]);

    const props = lastLayout();
    const [healthy, scalingUp] = props.items;

    expect(props.sortingCallbacks.controlPlane(scalingUp)).toEqual([1, 3]);
    expect(props.sortingCallbacks.workers(scalingUp)).toEqual([1, 2]);
    expect(props.sortingCallbacks.clusterClass(healthy)).toEqual(["quick-start", "freelens-capi-healthy"]);
    // The rows whose marks still show the spinner sort after every other (P28).
    expect(props.sortingCallbacks.activity(healthy)).toBe(Number.MAX_SAFE_INTEGER);
    expect(props.sortingCallbacks.condition(healthy)).toBe(Number.MAX_SAFE_INTEGER);
    // The lists of the host sort the age by the negative of the creation, so the arrow means the same.
    expect(props.sortingCallbacks.age(healthy)).toBe(-healthy.getCreationTimestamp());
  });

  it("sort the activities and the health worst first (P28)", async () => {
    const stores = serve();
    const namespaces = ["freelens-capi-healthy", "freelens-capi-provisioning", "freelens-capi-upgrading"];

    hold(stores, ["healthy", "provisioning", "upgrading"]);
    select(namespaces);
    render(pageOf());
    await loadEvery(namespaces);

    const props = lastLayout();
    const order = (column: string) =>
      [...props.items]
        .sort((one, other) => {
          const a = props.sortingCallbacks[column](one) as number;
          const b = props.sortingCallbacks[column](other) as number;

          return a - b;
        })
        .map((cluster) => cluster.getName());

    expect(order("condition")).toEqual([
      "freelens-capi-provisioning",
      "freelens-capi-upgrading",
      "freelens-capi-healthy",
    ]);
    expect(order("activity").at(-1)).toBe("freelens-capi-healthy");
  });
});

describe("the reads of the page (P19)", () => {
  it("pass isReady false from the mount until the first load of the Clusters ends, with a store loaded before", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    stores.clusters?.markLoaded();
    select(["freelens-capi-healthy"]);
    render(pageOf());

    expect(lastLayout().isReady).toBe(false);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery(["freelens-capi-healthy"]);

    expect(lastLayout().isReady).toBe(true);
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
  });

  it("show no count in the header until the list is ready, never 0 items, the marks of the host kept", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    stores.clusters?.markLoaded();
    select(["freelens-capi-healthy"]);
    render(pageOf());

    const header = () => screen.getByTestId("host-header");

    expect(header().textContent).not.toMatch(/\d+ items?/);
    expect(within(header()).queryByTestId("capi-clusters-not-counted")).toBeNull();
    expect(within(header()).getByTestId("host-mark")).toBeDefined();

    await loadEvery(["freelens-capi-healthy"]);

    expect(header().textContent).toMatch(/^Workload Clusters1 item/);
  });

  it("build the indexes of the context once for each change of what they read, not at a render or a tick that changes none", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    const stores = serve();

    hold(stores, ["provisioning"]);
    select(["freelens-capi-provisioning"]);
    render(pageOf());
    await loadEvery(["freelens-capi-provisioning"]);

    const built = vi.mocked(indexContext).mock.calls.length;
    const tone = () =>
      within(screen.getByTestId("host-row")).getByTestId("capi-cluster-health").getAttribute("data-tone");

    // The time that the result of the Cluster names comes: the page renders again, with nothing that the indexes read
    // changed.
    act(() => {
      vi.advanceTimersByTime(30 * 60 * 1000);
    });
    expect(tone()).toBe("warning");
    expect(vi.mocked(indexContext).mock.calls.length).toBe(built);

    // A Machine of the store changes its version: the indexes are built again, once.
    act(() => {
      const [machine, ...others] = stores.machines?.items ?? [];

      stores.machines?.set([
        hostObject({ ...machine, metadata: { ...machine.metadata, resourceVersion: "2" } } as Record<string, unknown>),
        ...others,
      ]);
    });
    expect(vi.mocked(indexContext).mock.calls.length).toBe(built + 1);
  });

  it("send the GET of a definition when the store of definitions fails after the page mounted (P3)", async () => {
    const stores = serve();

    host.crdGet.mockResolvedValue(DEFINITIONS[1]);
    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);

    expect(host.crdGet).not.toHaveBeenCalled();

    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });

    // The definitions of the kinds of a provider that the Cluster names, its control plane and its infrastructure
    // cluster, named from the APIs that the host registered from the discovery.
    expect(host.crdGet.mock.calls).toEqual([
      ["kubeadmcontrolplanes.controlplane.cluster.x-k8s.io"],
      ["devclusters.infrastructure.cluster.x-k8s.io"],
    ]);
  });

  it("send one GET of a definition for a kind of a provider whose API the host registers after the page mounted, and list its store then (P3)", async () => {
    const stores = serve();

    host.crdGet.mockImplementation(async (name: string) =>
      name === "devclusters.infrastructure.cluster.x-k8s.io" ? DEV_CLUSTERS : DEFINITIONS[1],
    );
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
      host.apis.delete(APIS.devClusters.apiBase);
    });
    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);

    const asked = () => host.crdGet.mock.calls.map(([name]) => name);
    const listed = () => lastLayout().dependentStores.map((store) => store.api.kind);

    expect(asked()).toEqual(["kubeadmcontrolplanes.controlplane.cluster.x-k8s.io"]);
    expect(listed()).not.toContain("DevCluster");

    await act(async () => host.registerApi(APIS.devClusters));
    await loadEvery(["freelens-capi-healthy"]);

    expect(asked()).toEqual([
      "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
      "devclusters.infrastructure.cluster.x-k8s.io",
    ]);
    expect(listed()).toContain("DevCluster");
  });

  it("list no row of a namespace that the filter adds until the load that reads it ends, with the spinner and no row", async () => {
    const stores = serve();

    hold(stores, ["healthy", "paused"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);

    expect(lastLayout().items.map((cluster) => cluster.getNs())).toEqual(["freelens-capi-healthy"]);

    // The store still holds the Clusters of the namespace of paused, from an earlier read that nothing has watched.
    act(() => select(["freelens-capi-paused"]));

    expect(lastLayout().items).toEqual([]);

    stores.clusters && (stores.clusters.holdLoads = true);

    let load: Promise<unknown> = Promise.resolve();

    await act(async () => {
      load = lastLayout().store.loadAll({
        namespaces: ["freelens-capi-paused"],
        reqInit: { signal: new AbortController().signal },
        onLoadFailure: vi.fn(),
      });
    });
    expect(lastLayout().isReady).toBe(false);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await act(async () => {
      stores.clusters?.finishLoads();
      await load;
    });

    expect(lastLayout().items.map((cluster) => cluster.getNs())).toEqual(["freelens-capi-paused"]);
  });

  it("count as loaded a namespace that the filter adds while every namespace stays selected, after a load over the whole cluster that the host follows", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy", "freelens-capi-paused-before"], true);
    runInAction(() => {
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => true;
    });
    render(pageOf());
    await loadEvery(["freelens-capi-healthy", "freelens-capi-paused-before"]);

    // A namespace is created, every namespace stays selected, and the watch over the whole cluster brings its Cluster.
    act(() => select(["freelens-capi-healthy", "freelens-capi-paused-before", "freelens-capi-paused"], true));
    act(() => {
      stores.clusters?.set([
        ...(stores.clusters?.items ?? []),
        ...ofKind<KubeObject>(fixtureSet("paused"), "Cluster").map((object) =>
          hostObject(object as unknown as Record<string, unknown>),
        ),
      ]);
    });

    expect(
      lastLayout()
        .items.map((cluster) => cluster.getNs())
        .sort(),
    ).toEqual(["freelens-capi-healthy", "freelens-capi-paused"]);
  });

  // The namespaces that each store of the page was asked, load by load, for the stores that were asked any.
  function askedOf(stores: Partial<Record<ApiName, FakeStore>>): unknown[] {
    return Object.values(stores)
      .filter((store) => store.loadAll.mock.calls.length > 0)
      .map((store) => store.loadAll.mock.calls.map(([options]) => options?.namespaces));
  }

  it("give no row to a Cluster of a namespace that the filter does not select, though every store reads every namespace past the budget of the watches of the page", async () => {
    const stores = serve();
    const filter = ["freelens-capi-healthy", ...MORE];
    const known = [...filter, "freelens-capi-paused", "default"];

    hold(stores, ["healthy", "paused"]);
    selectAmong(known, filter);
    render(pageOf());
    await loadEvery(filter);

    // Eight stores in 26 namespaces are 208 watches: one list of every namespace for each in the place of them.
    expect(askedOf(stores)).toEqual(Array(8).fill([known]));
    expect(stores.clusters?.items).toHaveLength(2);
    expect(lastLayout().items.map((cluster) => cluster.getNs())).toEqual(["freelens-capi-healthy"]);
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(screen.getByTestId("host-header").textContent).toMatch(/^Workload Clusters1 item/);
    expect(document.querySelector('[data-testid^="capi-notice-"]')).toBeNull();
  });

  it("give no cell an object of a namespace that the filter does not select, past that budget: the class that a Cluster names in another namespace is as little read as within it", async () => {
    const stores = serve();
    const paused = "freelens-capi-paused";
    const known = ["freelens-capi-healthy", ...MORE, paused, "default"];

    hold(stores, ["healthy", "paused"]);
    // The one object of another namespace that a row reads: the class of its Cluster. Its gate names a condition of a
    // third party, which is False here, and which then counts through Available alone (SPEC-0001, R2.21).
    stores.clusterClasses?.set([
      hostObject({
        kind: "ClusterClass",
        metadata: { name: "shared", namespace: paused },
        spec: { availabilityGates: [{ conditionType: "Example" }] },
      }),
    ]);
    stores.clusters?.set(
      stores.clusters.items.map((cluster) => {
        const { spec, status } = cluster as unknown as { spec: { topology: object }; status: { conditions: object[] } };
        const example = {
          type: "Example",
          status: "False",
          reason: "NotYet",
          lastTransitionTime: "2025-12-31T23:59:00Z",
        };

        return hostObject({
          ...cluster,
          spec: { ...spec, topology: { ...spec.topology, classRef: { name: "shared", namespace: paused } } },
          status: { ...status, conditions: [...status.conditions, example] },
        });
      }),
    );

    // The row of the Cluster of healthy, as the page draws it for some namespaces of the filter.
    const rowIn = async (filter: string[]) => {
      selectAmong(known, filter);
      render(pageOf());
      await loadEvery(filter);

      const [row] = screen.getAllByTestId("host-row");
      const drawn = { health: within(row).getByTestId("capi-cluster-health").textContent, html: row.innerHTML };

      cleanup();
      return drawn;
    };
    const alone = await rowIn(["freelens-capi-healthy"]);

    expect(alone.health).toBe("Degraded");
    expect((await rowIn(["freelens-capi-healthy", paused])).health).toBe("Healthy");
    expect(await rowIn(["freelens-capi-healthy", ...MORE])).toEqual(alone);
    expect(stores.clusterClasses?.loadAll.mock.lastCall?.[0]?.namespaces).toEqual(known);
  });

  it("read the namespaces of the filter after a refusal over the whole cluster, with no word of it, and name the kind that the budget leaves out, the one that the host does not subscribe", async () => {
    const stores = serve();
    const filter = ["freelens-capi-healthy", ...MORE];
    const known = [...filter, "default"];

    hold(stores, ["healthy"]);
    for (const store of Object.values(stores)) store.failures = [refused("default")];
    selectAmong(known, filter);
    render(pageOf());
    await loadEvery(filter);
    for (const adapter of adaptersOf(lastLayout())) adapter.subscribe({ abortController: new AbortController() });

    expect(askedOf(stores)).toEqual(Array(8).fill([known, filter]));
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(
      [...document.querySelectorAll('[data-testid^="capi-notice-"]')].map((notice) =>
        notice.getAttribute("data-testid"),
      ),
    ).toEqual(["capi-notice-kinds-not-followed"]);
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toBe(
      "The ClusterClasses were read once, at 2026-01-01T00:00:00.000Z, and are not followed" +
        "A change of them reaches this page when the namespace filter changes or the page opens again." +
        "Freelens watches each kind in each namespace selected: 8 kinds in 26 namespaces take more watches than one page may hold open." +
        "Select 25 namespaces or fewer to have every kind followed.",
    );
    expect(
      Object.values(stores)
        .filter((store) => store.subscribe.mock.calls.length > 0)
        .map((store) => store.api.kind),
    ).toEqual([
      "Cluster",
      "Machine",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "MachineHealthCheck",
    ]);
  });

  it("mount the layout again, keyed by the set of its stores, when the host registers an API later, with the rows kept and the details with the stores of the page", async () => {
    const stores = serve([
      "clusters",
      "machines",
      "machineSets",
      "machineDeployments",
      "kubeadmControlPlanes",
      "healthChecks",
      "clusterClasses",
    ]);

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf(detailsParam("freelens-capi-healthy/freelens-capi-healthy")));
    await loadEvery(["freelens-capi-healthy"]);

    // The stores that the details would build of their own: none of the read of the providers, which the page holds.
    const built = ownStoresSince(0).length;

    expect(lastLayout().dependentStores.map((adapter) => adapter.api.kind)).not.toContain("MachinePool");
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();

    const mounts = host.layoutMounts;

    act(() => host.registerApi(APIS.machinePools, new FakeStore(APIS.machinePools)));

    const props = lastLayout();

    // One new mount, in which the host subscribes the new store (kube-object-list-layout.tsx:151-166 at v2.2.0).
    expect(host.layoutMounts).toBe(mounts + 1);
    expect(props.dependentStores.map((adapter) => adapter.api.kind)).toContain("MachinePool");
    expect(props.items.map((cluster) => cluster.getName())).toEqual(["freelens-capi-healthy"]);
    expect(props.isReady).toBe(true);
    // The details stay with the stores of the page, which read their namespace: no spinner, and no store of their own
    // (P19, P31).
    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(ownStoresSince(0).length).toBe(built);
  });

  it("mount the layout again with a store that the host replaces under the same base, which it reads anew", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);

    const spinners = () => within(screen.getByTestId("host-row")).queryAllByTestId("host-cell-spinner");
    const mounts = host.layoutMounts;
    const replacing = new FakeStore(APIS.machines);

    expect(spinners()).toHaveLength(0);

    // The host registers the APIs of the definitions again, each with a new store, as when its store of definitions
    // fails (setup-auto-crd-api-creations.injectable.ts:45-54; api-manager.ts:67-75).
    replacing.set([...(stores.machines?.items ?? [])]);
    act(() => host.registerApi({ ...APIS.machines }, replacing));

    expect(host.layoutMounts).toBe(mounts + 1);
    expect(spinners()).toHaveLength(2);

    await loadEvery(["freelens-capi-healthy"], ["Machine"]);

    expect(replacing.loadAll).toHaveBeenCalledTimes(1);
    expect(spinners()).toHaveLength(0);
  });

  it("forget what a store loaded when it leaves the set of the page, and read it anew when it comes back", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);

    const spinners = () => within(screen.getByTestId("host-row")).queryAllByTestId("host-cell-spinner");

    expect(spinners()).toHaveLength(0);

    // The host drops the API of the CoreProviders, then registers it again with the store it had.
    act(() => runInAction(() => host.apis.delete(APIS.coreProviders.apiBase)));
    expect(spinners()).toHaveLength(0);
    act(() => host.registerApi(APIS.coreProviders, stores.coreProviders));

    // The objects that nothing watched meanwhile wait for the next load of the store (P19).
    expect(spinners()).toHaveLength(2);
  });
});

describe("the details of the extension (P6, P13, P15)", () => {
  const ADDRESS = "freelens-capi-healthy/freelens-capi-healthy";

  // The page with the Clusters of healthy and paused read, and the parameter of its details.
  async function opened(value = "") {
    const stores = serve();
    const param = detailsParam(value);

    hold(stores, ["healthy", "paused"]);
    select(["freelens-capi-healthy", "freelens-capi-paused"]);
    render(pageOf(param));
    await loadEvery(["freelens-capi-healthy", "freelens-capi-paused"]);
    return param;
  }

  function nameOf(address: string): HTMLButtonElement {
    const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-cluster]")].find(
      (button) => button.dataset.capiCluster === address,
    );

    if (found === undefined) throw new Error(`No name ${address}`);
    return found;
  }

  function title(): string | null {
    return within(screen.getByTestId("capi-cluster-details")).getByTestId("host-drawer-title").textContent;
  }

  it("make the name of a row a button, which opens the details of its Cluster and stops at it", async () => {
    const param = await opened();
    const name = nameOf(ADDRESS);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(name.textContent).toBe("freelens-capi-healthy");
    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(ADDRESS);
    // The click stops at the name: the row, which opens the details too, does not set the address a second time.
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe("Cluster: freelens-capi-healthy");
    expect(screen.getByTestId("capi-details-section-metadata")).toBeDefined();
  });

  it("open the details of a Cluster on a click on its row, and show another Cluster in the same details on another", async () => {
    const param = await opened();
    const rows = screen.getAllByTestId("host-row");

    fireEvent.click(rows[0]);
    expect(param.get()).toBe(ADDRESS);
    expect(title()).toBe("Cluster: freelens-capi-healthy");

    fireEvent.click(rows[1]);
    expect(param.get()).toBe("freelens-capi-paused/freelens-capi-paused");
    expect(title()).toBe("Cluster: freelens-capi-paused");
    expect(screen.getAllByTestId("capi-cluster-details")).toHaveLength(1);
  });

  it("open the Cluster that the parameter names, and clear the parameter when the details close", async () => {
    const param = await opened(ADDRESS);

    expect(title()).toBe("Cluster: freelens-capi-healthy");
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();

    fireEvent.click(screen.getByTestId("capi-cluster-details-close"));

    expect(param.get()).toBe("");
    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
  });

  it("open the page of the tree of a Cluster from the row Tree of its details, by the parameters of that page, with one entry of the history, so that one Back brings the details again (SPEC-0005, P3)", async () => {
    await opened(ADDRESS);

    fireEvent.click(screen.getByTestId("capi-details-open-tree"));

    expect(host.navigateExtension.mock.calls).toStrictEqual([["cluster-tree", { cluster: ADDRESS }]]);
    expect(host.history).toEqual([`/cluster-tree?cluster=${encodeURIComponent(ADDRESS)}`]);
  });

  it("open the page of the MachineDeployments with the filter by the Cluster from the number of its workers in its details (SPEC-0009, P5)", async () => {
    await opened(ADDRESS);

    fireEvent.click(screen.getByTestId("capi-details-workers-machine-deployments-link"));

    expect(host.navigateExtension.mock.calls).toStrictEqual([["machine-deployments", { cluster: ADDRESS }]]);
  });

  it("open the page of the MachinePools of a Cluster from the workers of its details, by the filter of that page alone, with one entry of the history (SPEC-0010, The page and its sidebar entry)", async () => {
    const namespace = "freelens-capi-machine-pools";
    const stores = serve();

    hold(stores, ["machine-pools"]);
    select([namespace]);
    render(pageOf(detailsParam(`${namespace}/${namespace}`)));
    await loadEvery([namespace]);

    const door = screen.getByTestId("capi-details-workers-machine-pools-link");

    expect(door.textContent).toBe("1 MachinePool");
    expect(door.getAttribute("data-capi-opens")).toBe(`machine-pools:${namespace}/${namespace}`);
    fireEvent.click(door);

    expect(host.navigateExtension.mock.calls).toStrictEqual([
      ["machine-pools", { cluster: `${namespace}/${namespace}` }],
    ]);
    expect(host.history).toEqual([`/machine-pools?cluster=${encodeURIComponent(`${namespace}/${namespace}`)}`]);
  });

  it("say that a value that is not <namespace>/<name> names no Cluster, as written, and read nothing for it", async () => {
    const built = ownStoresSince(0).length;

    await opened("not-a-cluster");

    expect(title()).toBe("Cluster");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      'The address names no Cluster: the value of details is "not-a-cluster", which is not <namespace>/<name>.',
    );
    expect(ownStoresSince(0).length).toBe(built);
  });

  it("read the Cluster of a namespace that the page does not read through stores of its own (P31)", async () => {
    const built = host.builtStores.length;

    // The stores of the details are theirs, not of the frame, whose one store the case of P34 counts.
    onTestFinished(() => {
      host.builtStores.splice(built);
    });

    for (const api of Object.values(APIS)) {
      host.cluster.set(api.apiBase, {
        items: fixtureSet("upgrading")
          .filter((object) => object.kind === api.kind)
          .map((object) => hostObject(object as unknown as Record<string, unknown>)),
        failures: [],
      });
    }
    await opened("freelens-capi-upgrading/freelens-capi-upgrading");
    await act(async () => undefined);

    expect(title()).toBe("Cluster: freelens-capi-upgrading");
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(host.builtStores.length).toBeGreaterThan(built);
    // The list does not change: it lists the Clusters of the namespaces of the filter alone.
    expect(lastLayout().items.map((cluster) => cluster.getName())).toEqual([
      "freelens-capi-healthy",
      "freelens-capi-paused",
    ]);
  });

  it("give the focus back to the name on the close icon", async () => {
    await opened();
    nameOf(ADDRESS).focus();
    fireEvent.click(nameOf(ADDRESS));

    const close = screen.getByTestId("capi-cluster-details-close");

    // The press gives the focus to the icon, which is in the details.
    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);

    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(ADDRESS));
  });

  it("give the focus back to the name of the Cluster whose details close on Escape, also from another control", async () => {
    const paused = "freelens-capi-paused/freelens-capi-paused";

    await opened();
    // The details of the second row, while the focus is on the name of the first.
    fireEvent.click(nameOf(paused));
    nameOf(ADDRESS).focus();

    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });

    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(paused));
  });

  // The details of the host open over those of the extension, as the row Tenant or an object of a provider opens them
  // (SPEC-0028, P17): their parameter holds an address, and a control in them holds the focus. One Escape closes both,
  // each through its own listener on the window. The stand-in of the host closes its details as the host does, clearing
  // its parameter, and leaves the focus on the body, as the probe saw it over a drawer that gave it back to nothing
  // (SPEC-0028, H8).
  function hostDetailsOver(): { control: HTMLButtonElement; onEscape: (event: KeyboardEvent) => void } {
    const control = document.createElement("button");
    const onEscape = (event: KeyboardEvent) => {
      if (event.code !== "Escape" || (host.params.get("kube-details") ?? "") === "") return;
      runInAction(() => host.params.set("kube-details", ""));
      control.remove();
      (document.activeElement as HTMLElement | null)?.blur();
    };

    document.body.append(control);
    runInAction(() => host.params.set("kube-details", "/apis/kamaji.clastix.io/v1alpha1/namespaces/n/x"));
    onTestFinished(() => {
      window.removeEventListener("keydown", onEscape);
      control.remove();
    });
    return { control, onEscape };
  }

  it("give the focus back to the name once one Escape has closed the details of the host over them too, the details of the host closing last (SPEC-0028, P17)", async () => {
    await opened();
    fireEvent.click(nameOf(ADDRESS));

    // The listener of the details of the host comes after that of the details of the extension.
    const over = hostDetailsOver();

    window.addEventListener("keydown", over.onEscape);
    over.control.focus();
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });

    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
    expect(host.params.get("kube-details")).toBe("");
    // The details of the host, closing after those of the extension, left the focus on the body.
    expect(document.activeElement).toBe(document.body);
    act(() => {
      vi.runAllTimers();
    });
    expect(document.activeElement).toBe(nameOf(ADDRESS));
  });

  it("give the focus back to the name once one Escape has closed both, the details of the host closing first (SPEC-0028, P17)", async () => {
    // The listener of the details of the host comes before that of the details of the extension.
    const first = (event: KeyboardEvent) => over?.onEscape(event);
    let over: ReturnType<typeof hostDetailsOver> | undefined;

    window.addEventListener("keydown", first);
    onTestFinished(() => window.removeEventListener("keydown", first));
    await opened();
    fireEvent.click(nameOf(ADDRESS));
    over = hostDetailsOver();
    over.control.focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });

    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
    expect(host.params.get("kube-details")).toBe("");
    expect(document.activeElement).toBe(nameOf(ADDRESS));
  });

  it("leave the focus on a control that took it after that Escape, and give none back while the details of the host stay open (SPEC-0028, P17)", async () => {
    await opened();
    fireEvent.click(nameOf(ADDRESS));

    const search = screen.getByTestId("host-search") as HTMLInputElement;

    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(document.activeElement).toBe(nameOf(ADDRESS));
    // A control takes the focus before the timers run: it keeps it.
    search.focus();
    act(() => {
      vi.runAllTimers();
    });
    expect(document.activeElement).toBe(search);
    vi.useRealTimers();

    // The details of the host stay open after those of the extension have closed, and the focus is lost: none is given.
    fireEvent.click(nameOf(ADDRESS));
    runInAction(() => host.params.set("kube-details", "/apis/kamaji.clastix.io/v1alpha1/namespaces/n/x"));
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    (document.activeElement as HTMLElement | null)?.blur();
    act(() => {
      vi.runAllTimers();
    });
    expect(document.activeElement).toBe(document.body);
  });

  it("give the focus back to the name on a click outside that leaves the focus on the body", async () => {
    await opened();
    fireEvent.click(nameOf(ADDRESS));
    (document.activeElement as HTMLElement | null)?.blur();

    const heading = within(screen.getByTestId("host-header")).getByRole("heading");

    fireEvent.mouseDown(heading);
    fireEvent.click(heading);

    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(ADDRESS));
  });

  it("keep the focus on the search after a click on it, which closes the details, and the search takes what is typed", async () => {
    await opened();
    fireEvent.click(nameOf(ADDRESS));

    const search = screen.getByTestId("host-search") as HTMLInputElement;

    fireEvent.mouseDown(search);
    search.focus();
    fireEvent.click(search);

    expect(screen.queryByTestId("capi-cluster-details")).toBeNull();
    expect(document.activeElement).toBe(search);

    fireEvent.change(search, { target: { value: "paused" } });

    expect(search.value).toBe("paused");
    expect(document.activeElement).toBe(search);
  });

  it("give the details the indexes of the page, which a render of the details does not build again", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    const stores = serve();

    hold(stores, ["provisioning"]);
    select(["freelens-capi-provisioning"]);
    render(pageOf(detailsParam("freelens-capi-provisioning/freelens-capi-provisioning")));
    await loadEvery(["freelens-capi-provisioning"]);

    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();

    const built = vi.mocked(indexContext).mock.calls.length;

    // The time that the result of the Cluster names comes: the list and the details render again, with nothing that
    // the indexes read changed.
    act(() => {
      vi.advanceTimersByTime(30 * 60 * 1000);
    });
    expect(screen.getByTestId("capi-details-tone").textContent).toMatch(/In the tone of a warning/);
    expect(vi.mocked(indexContext).mock.calls.length).toBe(built);
  });

  it("show the error view of the host in the details alone when they throw, and leave the list", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation(() => {
      throw new TypeError("the metadata failed");
    });
    onTestFinished(() => {
      if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });
    await opened(ADDRESS);

    expect(
      within(screen.getByTestId("capi-cluster-details")).getByText("TypeError: the metadata failed"),
    ).toBeDefined();
    expect(screen.getAllByTestId("host-row")).toHaveLength(2);
  });

  it("show the details of another Cluster once it is opened after a first whose view threw, the boundary of the drawer being keyed by the address (P15)", async () => {
    const viewOf = vi.mocked(clusterViewOf);
    const real = viewOf.getMockImplementation() as typeof clusterViewOf;

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    viewOf.mockImplementation((reads, clusters, namespace, name) => {
      if (`${namespace}/${name}` === ADDRESS) throw new TypeError("the view failed");
      return real(reads, clusters, namespace, name);
    });
    onTestFinished(() => {
      viewOf.mockImplementation(real);
    });

    const param = await opened(ADDRESS);
    const drawer = () => within(screen.getByTestId("capi-cluster-details"));

    expect(drawer().getByText("TypeError: the view failed").className).toBe("ErrorBoundary");
    expect(screen.queryByTestId("capi-cluster-details-view")).toBeNull();

    act(() => param.set("freelens-capi-paused/freelens-capi-paused"));

    expect(drawer().queryByText("TypeError: the view failed")).toBeNull();
    expect(drawer().getByTestId("capi-details-section-status")).toBeDefined();
  });
});

// U3 of SPEC-0019, with the request whole: the page, its details, the confirmation and the module that writes together.
describe("Pause and Resume in the details of a Cluster (SPEC-0019)", () => {
  const PAUSED = "freelens-capi-paused";
  const ANNOTATION = "cluster.x-k8s.io/paused";
  type Fields = Record<string, any>;

  let versions = 1;

  // The Cluster of `paused` as a case has it: the same object, at a version of its own.
  function pausedCluster(change: (cluster: Fields) => void = () => undefined): HostObject {
    const [cluster] = ofKind<KubeObject>(fixtureSet("paused"), "Cluster");
    const copy = structuredClone(cluster) as unknown as Fields;

    Object.assign(copy.metadata, { uid: "uid-paused", resourceVersion: String(++versions) });
    change(copy);
    return hostObject(copy);
  }

  const notPaused = (cluster: Fields) => {
    delete cluster.spec.paused;
  };
  const annotationAlone = (cluster: Fields) => {
    delete cluster.spec.paused;
    cluster.metadata.annotations = { ...cluster.metadata.annotations, [ANNOTATION]: "true" };
  };

  async function opened(cluster: HostObject) {
    const stores = serve();

    host.answer.mockImplementation(({ method }) => ({
      status: 200,
      body: method === "POST" ? { status: { allowed: true } } : { kind: "Cluster", metadata: cluster.metadata },
    }));
    hold(stores, ["healthy", "paused"]);
    stores.clusters?.set([cluster]);
    select([PAUSED]);
    render(
      <>
        {pageOf(detailsParam(`${PAUSED}/${PAUSED}`))}
        <ActionDialog />
      </>,
    );
    await loadEvery([PAUSED]);
    return (next: HostObject[]) => act(async () => stores.clusters?.set(next));
  }

  const icons = () =>
    within(screen.getByTestId("capi-cluster-details"))
      .queryAllByRole("button")
      .map((button) => button.dataset.testid)
      .filter((testId) => testId === "capi-pause" || testId === "capi-resume");
  const press = (testId: string) => act(async () => void fireEvent.click(screen.getByTestId(testId)));
  const patches = () => host.requests.filter(({ method }) => method === "PATCH");
  const stateName = () => screen.getByTestId("capi-action-state").dataset.state;

  afterEach(() => act(() => closeAction()));

  it.each<[string, (cluster: Fields) => void, string[]]>([
    ["Pause for a Cluster that is not paused", notPaused, ["capi-pause"]],
    ["Resume for one that its field pauses", () => undefined, ["capi-resume"]],
    ["both under the annotation alone", annotationAlone, ["capi-pause", "capi-resume"]],
    [
      "Resume for one that is being deleted, which only the pause holds",
      (cluster) => {
        cluster.metadata.deletionTimestamp = "2026-10-01T00:00:00Z";
      },
      ["capi-resume"],
    ],
  ])("has in its toolbar %s", async (_name, change, expected) => {
    await opened(pausedCluster(change));

    expect(icons()).toEqual(expected);
  });

  it("has none once the Cluster is not there", async () => {
    const hold = await opened(pausedCluster());

    await hold([]);
    // The details keep what they showed, and offer nothing on what is not there.
    expect(screen.getByTestId("capi-cluster-details").textContent).toContain("This Cluster is not there any more");
    expect(screen.queryByTestId("capi-details-resume")).toBeNull();
    expect(icons()).toEqual([]);
  });

  it("pauses with one request, whole, and turns to Resume with the store", async () => {
    const hold = await opened(pausedCluster(notPaused));

    await press("capi-pause");
    expect(screen.getByRole("dialog", { name: `Pause Cluster ${PAUSED}` })).toBeDefined();
    expect(patches()).toEqual([]);
    await press("capi-action-confirm");

    expect(patches().map(({ url, body }) => [url, body])).toEqual([
      [
        `/apis/cluster.x-k8s.io/v1beta2/namespaces/${PAUSED}/clusters/${PAUSED}`,
        [
          { op: "test", path: "/metadata/uid", value: "uid-paused" },
          { op: "test", path: "/spec/paused", value: null },
          { op: "add", path: "/spec/paused", value: true },
        ],
      ],
    ]);
    expect(screen.queryByRole("dialog")).toBeNull();
    expect(host.notifications).toEqual([
      { kind: "ok", message: `Asked to pause Cluster ${PAUSED}. Its details say which objects have stopped.` },
    ]);
    // The view follows the cluster alone (SPEC-0018, G7).
    expect(icons()).toEqual(["capi-pause"]);
    await hold([pausedCluster()]);
    expect(icons()).toEqual(["capi-resume"]);
  });

  it("follows the store while the confirmation is open, and takes both forms away in one request", async () => {
    const hold = await opened(pausedCluster());

    await press("capi-details-resume");
    await hold([
      pausedCluster((cluster) => {
        cluster.metadata.annotations = { ...cluster.metadata.annotations, [ANNOTATION]: "true" };
      }),
    ]);
    expect(stateName()).toBe("changed");
    await press("capi-action-use");
    await press("capi-action-confirm");

    expect(
      patches().map(({ body }) => (body as { op: string; path: string }[]).map(({ op, path }) => [op, path])),
    ).toEqual([
      [
        ["test", "/metadata/uid"],
        ["test", "/spec/paused"],
        ["test", "/metadata/annotations/cluster.x-k8s.io~1paused"],
        ["remove", "/spec/paused"],
        ["remove", "/metadata/annotations/cluster.x-k8s.io~1paused"],
      ],
    ]);
  });

  it("offers nothing more when somebody else resumed it meanwhile", async () => {
    const hold = await opened(pausedCluster());

    await press("capi-resume");
    await hold([pausedCluster(notPaused)]);

    expect([stateName(), screen.getByTestId("capi-action-state").textContent]).toEqual([
      "changed",
      "This Cluster is not paused any more.",
    ]);
    expect(screen.queryByTestId("capi-action-use")).toBeNull();
  });

  it("asks for the name of a Cluster that is being deleted before it resumes it", async () => {
    await opened(
      pausedCluster((cluster) => {
        cluster.metadata.deletionTimestamp = "2026-10-01T00:00:00Z";
      }),
    );
    await press("capi-resume");

    const confirm = screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
    const typeName = (value: string) =>
      act(async () => void fireEvent.change(screen.getByTestId("capi-action-name"), { target: { value } }));

    expect(screen.getByRole("dialog").textContent).toContain("its deletion goes on at once");
    expect([stateName(), confirm.disabled]).toEqual(["name-to-type", true]);
    await typeName(`${PAUSED}x`);
    expect(confirm.disabled).toBe(true);
    await typeName(PAUSED);
    expect(confirm.disabled).toBe(false);
  });

  it("throws in its toolbar alone, and the details stay", async () => {
    const verbsOf = vi.mocked(pauseVerbsOf);
    const real = verbsOf.getMockImplementation() as typeof pauseVerbsOf;

    verbsOf.mockImplementation(() => {
      throw new TypeError("the pause failed");
    });
    onTestFinished(() => void verbsOf.mockImplementation(real));
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    await opened(pausedCluster(notPaused));

    expect(screen.getByText("TypeError: the pause failed")).toBeDefined();
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
  });
});

describe("the bin in the toolbar of the details (SPEC-0026, P1, P2, P8)", () => {
  const HEALTHY = "freelens-capi-healthy";
  const PAUSED = "freelens-capi-paused";
  const ADDRESS = `${HEALTHY}/${HEALTHY}`;
  const bin = () => screen.queryByTestId<HTMLButtonElement>(DELETE_CLUSTER);
  const why = () => document.getElementById(bin()?.getAttribute("aria-describedby") ?? "")?.textContent;

  // The page with the Clusters of healthy and paused read, the parameter of its details and its store of the Clusters.
  async function opened(value = "") {
    const stores = serve();
    const param = detailsParam(value);

    hold(stores, ["healthy", "paused"]);
    select([HEALTHY, PAUSED]);
    render(pageOf(param));
    await loadEvery([HEALTHY, PAUSED]);
    return { param, store: stores.clusters as FakeStore };
  }

  // The Cluster of healthy as a watch brings it, the same object with a change of its spec, or none.
  function watched(store: FakeStore, change?: (cluster: Record<string, any>) => void) {
    const others = store.items.filter((item) => item.getNs() !== HEALTHY);
    const cluster = store.items.find((item) => item.getNs() === HEALTHY);

    if (change === undefined) return act(() => store.set(others));

    const copy = structuredClone(JSON.parse(JSON.stringify(cluster)));

    change(copy);
    copy.metadata.resourceVersion = "2";
    return act(() => store.set([hostObject(copy), ...others]));
  }

  afterEach(() => act(() => closeAction()));

  it("is there and on for a Cluster that can go, before the icon that closes the details", async () => {
    await opened(ADDRESS);

    const drawer = screen.getByTestId("capi-cluster-details");
    const controls = [...drawer.querySelectorAll("[data-testid]")].map((element) =>
      element.getAttribute("data-testid"),
    );

    expect(within(drawer).getByRole("button", { name: "Delete this Cluster" })).toBe(bin());
    expect(bin()?.hasAttribute("aria-disabled")).toBe(false);
    expect(controls.indexOf(DELETE_CLUSTER)).toBeLessThan(controls.indexOf("capi-cluster-details-close"));
    expect(controls.indexOf(DELETE_CLUSTER)).toBeLessThan(controls.indexOf("capi-cluster-details-view"));
    expect(screen.getAllByTestId(DELETE_CLUSTER)).toHaveLength(1);
  });

  it("is off, with why, for a Cluster that is paused, and follows the details to another one", async () => {
    const { param } = await opened(`${PAUSED}/${PAUSED}`);

    expect(bin()?.getAttribute("aria-disabled")).toBe("true");
    expect(why()).toMatch(/^This Cluster is paused: /);
    act(() => bin()?.focus());
    expect(document.activeElement).toBe(bin());
    act(() => param.set(ADDRESS));
    expect(bin()?.hasAttribute("aria-disabled")).toBe(false);
    fireEvent.click(bin() as HTMLElement);
    expect(openedAction()?.action.title).toBe(`Delete Cluster ${HEALTHY}`);
  });

  it("is off, with why, once a refresh of the Clusters failed, and on again once one works", async () => {
    const { store } = await opened(ADDRESS);

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    // The reload after a 410 fails, and the store tries it again.
    act(() => store.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));
    expect(why()).toMatch(/^This Cluster could not be read again: /);
    act(() => store.recoverReload());
    expect(bin()?.hasAttribute("aria-disabled")).toBe(false);
  });

  it.each([
    ["a Cluster that is not in its namespace, which was read", `${HEALTHY}/another`],
    ["a value that names no Cluster", "nothing"],
    ["no details", ""],
  ])("is not there for %s", async (_what, value) => {
    await opened(value);
    expect(bin()).toBeNull();
  });

  it("is not there while the Cluster is loading", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(detailsParam(ADDRESS)));
    expect(screen.getByTestId("capi-cluster-details")).toBeDefined();
    expect(bin()).toBeNull();
    await loadEvery([HEALTHY]);
    expect(bin()).not.toBeNull();
  });

  it("goes with its Cluster, whose details keep what they showed, and the confirmation that it opened reads that it is gone", async () => {
    const { store } = await opened(ADDRESS);

    fireEvent.click(bin() as HTMLElement);
    watched(store);
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(bin()).toBeNull();
    expect(openedAction()?.action.plan(undefined).gone).toBe("The Cluster is not there any more.");
  });

  it("opens the action on its Cluster, whose plan reads the stores of the page at each render", async () => {
    const { store } = await opened(ADDRESS);
    const uid = store.items.find((item) => item.getNs() === HEALTHY)?.metadata?.uid;

    fireEvent.click(bin() as HTMLElement);

    const { action, opener } = openedAction() ?? {};

    expect(opener).toBe(bin());
    expect(action?.object).toEqual({ kind: "Cluster", namespace: HEALTHY, name: HEALTHY, cluster: undefined, uid });
    expect(action?.plan(undefined).problem).toBeUndefined();
    expect(action?.plan(undefined).lists?.map(({ title }) => title)).toContain("What goes");

    watched(store, (cluster) => {
      cluster.spec.paused = true;
    });
    expect(action?.plan(undefined).problem).toMatch(/^This Cluster is paused: /);
    expect(why()).toMatch(/^This Cluster is paused: /);
    // The click in the toolbar left the details open.
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("shows the error view of the host in its own place when it throws, leaves the details, and is drawn for the next Cluster", async () => {
    const offer = vi.mocked(deletionOf);
    const real = offer.getMockImplementation() as typeof deletionOf;

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    offer.mockImplementation((reads) => {
      if (reads.state === "read" && reads.cluster.metadata?.name === HEALTHY) throw new TypeError("the bin failed");
      return real(reads);
    });
    onTestFinished(() => {
      offer.mockImplementation(real);
    });

    const { param } = await opened(ADDRESS);
    const drawer = () => within(screen.getByTestId("capi-cluster-details"));

    expect(drawer().getByText("TypeError: the bin failed").className).toBe("ErrorBoundary");
    expect(drawer().getByTestId("capi-details-section-status")).toBeDefined();
    act(() => param.set(`${PAUSED}/${PAUSED}`));
    expect(drawer().queryByText("TypeError: the bin failed")).toBeNull();
    expect(bin()?.getAttribute("aria-disabled")).toBe("true");
  });
});

describe("the states of the page (P20, P25, P26, P34)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or is older", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-clusters-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Workload Clusters");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    runInAction(() => {
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-clusters-not-installed").textContent).toBe(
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
    render(pageOf());
    expect(screen.getByTestId("capi-clusters-older").textContent).toMatch(/serves Clusters at v1beta1 alone/);
    expect(screen.getByTestId("capi-clusters-older").textContent).toMatch(/came with Cluster API v1.11/);
  });

  it("follows when the host registers the API of Clusters after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = DEFINITIONS;
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-clusters-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("say Restricted in the place of the rows, and not counted next to the marks of the host, the header kept", async () => {
    const stores = serve();

    select(["freelens-capi-healthy", "freelens-capi-paused"]);
    render(pageOf());
    stores.clusters && (stores.clusters.failures = [refused("freelens-capi-healthy"), refused("freelens-capi-paused")]);
    await loadEvery(["freelens-capi-healthy", "freelens-capi-paused"], ["Cluster"]);

    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /You may not list the Clusters of the namespaces that the filter selects/,
    );
    expect(screen.getByTestId("capi-notice-list-restricted").textContent).toMatch(
      /get, list and watch on clusters of cluster.x-k8s.io/,
    );

    const header = screen.getByTestId("host-header");

    expect(within(header).getByRole("heading").textContent).toBe("Workload Clusters");
    expect(within(header).getByTestId("capi-clusters-not-counted").textContent).toBe("not counted");
    expect(within(header).getByTestId("host-mark")).toBeDefined();
    expect(header.textContent).not.toMatch(/\d+ items?/);
  });

  it("say Partial over the list, above the layout, when rows remain", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy", "freelens-capi-paused"]);
    render(pageOf());
    stores.clusters && (stores.clusters.failures = [refused("freelens-capi-paused")]);
    await loadEvery(["freelens-capi-healthy", "freelens-capi-paused"]);

    const notice = screen.getByTestId("capi-notice-list-partial");
    const page = screen.getByTestId("capi-clusters-page");

    expect(notice.textContent).toMatch(/The Clusters could not all be read/);
    expect(
      notice.compareDocumentPosition(screen.getByTestId("host-layout")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(page.contains(notice)).toBe(true);
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(within(screen.getByTestId("host-header")).queryByTestId("capi-clusters-not-counted")).toBeNull();
  });

  it("say Failed in the place of the rows when every namespace failed, not all refused", async () => {
    const stores = serve();

    select(["freelens-capi-healthy", "freelens-capi-paused"]);
    render(pageOf());
    stores.clusters &&
      (stores.clusters.failures = [refused("freelens-capi-healthy"), new Error("Failed to load: timeout")]);
    await loadEvery(["freelens-capi-healthy", "freelens-capi-paused"], ["Cluster"]);

    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/The Clusters could not be read/);
    expect(screen.getByTestId("capi-notice-list-failed").textContent).toMatch(/timeout/);
  });

  it("keep the rows of a refresh that failed, and say over them when and why until it works (P26)", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy"]);
    render(pageOf());
    await loadEvery(["freelens-capi-healthy"]);
    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });

    // The reload after a 410 fails: the store keeps what it had, and tries it again.
    act(() => stores.clusters?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/could not be read again, at/);
    expect(screen.getByTestId("capi-notice-list-refresh").textContent).toMatch(/socket hang up/);
    expect(screen.getByTestId("kube-object-list-layout-load-errors")).toBeDefined();

    act(() => stores.clusters?.recoverReload());

    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(screen.queryByTestId("capi-notice-list-refresh")).toBeNull();
    expect(screen.queryByTestId("kube-object-list-layout-load-errors")).toBeNull();
  });

  it("say above the layout, with rows and without, that the host reads the list once and does not follow it (P34)", async () => {
    const stores = serve();

    hold(stores, ["healthy"]);
    select(["freelens-capi-healthy", "default"], true);
    runInAction(() => {
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(["freelens-capi-healthy", "default"]);

    // The read of the providers, read over the whole cluster by the same identity, is not followed either: one notice
    // says both (SPEC-0006, P20).
    expect(screen.getByTestId("capi-notice-list-not-followed").textContent).toMatch(
      /This list and the controllers of the providers were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed/,
    );
    expect(screen.getAllByTestId("host-row")).toHaveLength(1);

    act(() => stores.clusters?.set([]));

    expect(screen.getByTestId("capi-notice-list-not-followed")).toBeDefined();
    expect(screen.getByTestId("host-no-items")).toBeDefined();
  });

  it("build the store of the context of the frame once, also when the page mounts twice, and never load, register or subscribe it", async () => {
    serve();
    render(<React.StrictMode>{pageOf()}</React.StrictMode>);
    cleanup();
    render(pageOf());

    // The stores of the read of the providers, which the page holds, are the read's own (SPEC-0006, P20), and those of
    // the events are of the details that the cases before this one opened (SPEC-0017, P2).
    const frameStores = (
      ownStoresSince(0) as {
        api: { apiBase: string };
        loadAll: ReturnType<typeof vi.fn>;
        subscribe: ReturnType<typeof vi.fn>;
      }[]
    ).filter(({ api }) => api.apiBase !== "/api/v1/events");
    const [store] = frameStores;

    expect(frameStores).toHaveLength(1);
    expect(store.api).toBe(APIS.clusters);
    expect(store.loadAll).not.toHaveBeenCalled();
    expect(store.subscribe).not.toHaveBeenCalled();
    expect(host.registerStore).not.toHaveBeenCalled();
  });
});

describe("the ClusterClass column (SPEC-0012, P9)", () => {
  const HEALTHY = "freelens-capi-healthy";
  const SHARED = "freelens-capi-topology-shared-class";
  const KAMAJI = "freelens-capi-kamaji-healthy";

  // The page with the Clusters of these states read, and with no ClusterClass at all.
  async function opened(states: readonly string[]) {
    const stores = serve();
    const namespaces = states.map((state) => `freelens-capi-${state}`);
    const param = detailsParam();

    hold(stores, [...states]);
    stores.clusterClasses?.set([]);
    select(namespaces);
    render(pageOf(param));
    await loadEvery(namespaces);
    return param;
  }

  const cellOf = (namespace: string, testId = "capi-cluster-class") => {
    const index = lastLayout().items.findIndex((cluster) => cluster.getNs() === namespace);

    return within(screen.getAllByTestId("host-row")[index]).getByTestId(testId);
  };
  const buttonOf = (namespace: string) => within(cellOf(namespace)).queryByRole("button") as HTMLButtonElement | null;

  it("is a button of the page that opens the details of the class on its page, with that parameter alone, stops the click, and says what it opens, for a class that the page did not read, of another namespace too", async () => {
    const param = await opened(["healthy", "topology-shared-class"]);
    const own = buttonOf(HEALTHY) as HTMLButtonElement;
    const shared = buttonOf(SHARED) as HTMLButtonElement;

    expect(own.type).toBe("button");
    expect(own.className.split(" ")).toContain(styles.link);
    // The text of the cell is what it was (SPEC-0004, "The list").
    expect(cellOf(HEALTHY).textContent).toBe("quick-start");
    expect(own.dataset.capiOpens).toBe(`cluster-class:${HEALTHY}/quick-start`);
    expect(shared.textContent).toBe("freelens-capi-topology-states/topology-full");
    // The cell gives the host no tooltip of its own, which would hide the name of the class that the column cuts: the
    // host then shows the text of the cell in it, whole
    // (freelens:packages/core/src/renderer/components/with-tooltip/with-tooltip.tsx:26).
    expect(() => cellOf(SHARED, "capi-cluster-class-tooltip")).toThrow(/Unable to find/);
    expect(shared.dataset.capiOpens).toBe("cluster-class:freelens-capi-topology-states/topology-full");

    fireEvent.click(own);
    fireEvent.click(shared);

    expect(host.navigateExtension.mock.calls).toEqual([
      ["cluster-classes", { details: `${HEALTHY}/quick-start` }],
      ["cluster-classes", { details: "freelens-capi-topology-states/topology-full" }],
    ]);
    // The row, whose click opens the details of the Cluster, did not get it.
    expect(param.set).not.toHaveBeenCalled();
  });

  it("is text for a Cluster with no topology", async () => {
    await opened(["kamaji-healthy"]);

    expect(cellOf(KAMAJI).textContent).toBe("N/A");
    expect(cellOf(KAMAJI, "capi-cluster-class-tooltip").textContent).toBe("This Cluster has no managed topology");
    expect(buttonOf(KAMAJI)).toBeNull();
    expect(cellOf(KAMAJI).querySelector("[data-capi-opens]")).toBeNull();
  });
});

describe("the filter by ClusterClass (SPEC-0012, P4)", () => {
  const HEALTHY = "freelens-capi-healthy";
  const FAILED = "freelens-capi-topology-failed";
  const SHARED = "freelens-capi-topology-shared-class";
  const TOPOLOGY = "freelens-capi-topology-states";
  // The class of topology-states, which the Cluster of topology-shared-class names in that namespace.
  const CLASS = `${TOPOLOGY}/topology-full`;

  // The page with the Clusters of these states read, each in its namespace, the filter of the host on those of
  // `selected`, a read refused in those of `refusals`.
  async function opened({
    clusterClass = "",
    details = "",
    states = ["healthy", "topology-shared-class", "topology-states"],
    selected = states.map((state) => `freelens-capi-${state}`),
    refusals = [],
  }: {
    clusterClass?: string;
    details?: string;
    states?: string[];
    selected?: string[];
    refusals?: string[];
  } = {}) {
    const stores = serve();
    const param = detailsParam(details);
    const filter = detailsParam(clusterClass);

    hold(stores, states);
    select(selected);
    render(pageOf(param, filter));
    if (stores.clusters) stores.clusters.failures = refusals.map(refused);
    await loadEvery(selected);
    return { stores, param, filter };
  }

  const chip = () => screen.queryByTestId("capi-clusters-class-chip") as HTMLButtonElement | null;
  const rowNamespaces = () => lastLayout().items.map((cluster) => cluster.getNs());
  const headerText = () => screen.getByTestId("host-header").textContent ?? "";
  const drawn = (testId: string) => screen.queryByTestId(testId);
  const NOT_SELECTED = `The namespace ${TOPOLOGY} of the ClusterClass topology-full is not selected in the namespace filter, so the page has not read the Clusters of that namespace.`;
  const HELD = `The Clusters of the namespace ${TOPOLOGY} could not be read, and are held back until a load of them ends well.`;

  it("shows no chip without the parameter, and every Cluster that the page read, the header of the host left as it is", async () => {
    await opened();

    expect(chip()).toBeNull();
    expect(rowNamespaces()).toEqual([HEALTHY, SHARED, TOPOLOGY]);
    expect(headerText()).toMatch(/^Workload Clusters3 items/);
    expect(lastLayout().customizeHeader).toBeUndefined();
    expect(lastLayout().tableProps).toEqual({});
  });

  it("shows the Clusters of the class alone, that of another namespace that names it among them, counted in the header, under a chip that names the class, a button after the namespace filter of the host", async () => {
    await opened({ clusterClass: CLASS });

    const button = chip() as HTMLButtonElement;
    const header = screen.getByTestId("host-header");

    expect(rowNamespaces()).toEqual([SHARED, TOPOLOGY]);
    expect(headerText()).toContain("2 items");
    expect(button.tagName).toBe("BUTTON");
    expect(button.type).toBe("button");
    expect(button.textContent).toBe("ClusterClass topology-full");
    expect(button.getAttribute("aria-label")).toBe("Remove the filter by ClusterClass topology-full");
    expect(
      within(header).getByTestId("host-list-namespace-filter").compareDocumentPosition(button) &
        Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(within(header).getByTestId("host-mark")).toBeDefined();
    for (const words of ["outside", "held"]) expect(drawn(`capi-notice-list-class-${words}`)).toBeNull();
  });

  it("lists the Clusters that name a class that the page did not read, whose namespace it read", async () => {
    const { stores } = await opened({ clusterClass: CLASS });

    act(() => stores.clusterClasses?.set([]));

    expect(rowNamespaces()).toEqual([SHARED, TOPOLOGY]);
    expect(chip()?.textContent).toBe("ClusterClass topology-full");
  });

  it("keeps the stores of every Cluster that the page read, that of a control plane that only a Cluster kept out names among them, so that a change of the filter mounts, and subscribes, nothing again (SPEC-0004, P19)", async () => {
    const KAMAJI = "freelens-capi-kamaji-healthy";
    const stores = serve(undefined, [...DEFINITIONS, KAMAJI_CONTROL_PLANES]);
    const filter = detailsParam(`${TOPOLOGY}/no-such-class`);

    host.registerApi(TREE_APIS.kamajiControlPlanes, new FakeStore(TREE_APIS.kamajiControlPlanes));
    hold(stores, ["kamaji-healthy", "topology-states"]);
    select([KAMAJI, TOPOLOGY]);
    render(pageOf(detailsParam(), filter));
    await loadEvery([KAMAJI, TOPOLOGY]);

    const mounts = host.layoutMounts;
    const kinds = () => adaptersOf(lastLayout()).map((adapter) => adapter.api.kind);
    const read = kinds();

    expect(rowNamespaces()).toEqual([]);
    expect(read).toContain("KamajiControlPlane");

    act(() => filter.set(CLASS));
    expect(rowNamespaces()).toEqual([TOPOLOGY]);
    expect(kinds()).toEqual(read);

    act(() => filter.clear());
    expect(rowNamespaces()).toEqual([KAMAJI, TOPOLOGY]);
    expect(kinds()).toEqual(read);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("removes the chip on a click, which clears the parameter, once, and nothing else: every Cluster is a row again", async () => {
    const { filter, param } = await opened({ clusterClass: CLASS });

    fireEvent.click(chip() as HTMLButtonElement);

    expect(filter.clear).toHaveBeenCalledTimes(1);
    expect(filter.set).not.toHaveBeenCalled();
    expect(param.set).not.toHaveBeenCalled();
    expect(param.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(rowNamespaces()).toEqual([HEALTHY, SHARED, TOPOLOGY]);
  });

  // jsdom runs no default of a key, so the case checks that the keys reach the chip untouched, with no handler of the
  // page that removes it a second time, and makes the press of the browser itself, as the case of the Machines does.
  it.each([
    ["Enter", { key: "Enter", code: "Enter" }],
    ["Space", { key: " ", code: "Space" }],
  ])(
    "removes the chip on the press that %s makes of a button, and gives the focus that the chip held to the search of the layout",
    async (_name, key) => {
      const { filter } = await opened({ clusterClass: CLASS });
      const button = chip() as HTMLButtonElement;

      button.focus();
      expect(document.activeElement).toBe(button);
      expect(button.tabIndex).toBe(0);
      expect(fireEvent.keyDown(button, key)).toBe(true);
      expect(fireEvent.keyUp(button, key)).toBe(true);
      expect(filter.clear).not.toHaveBeenCalled();

      act(() => button.click());

      expect(filter.clear).toHaveBeenCalledTimes(1);
      expect(chip()).toBeNull();
      expect(document.activeElement).toBe(screen.getByTestId("host-search"));
    },
  );

  it("leaves the focus where it is when the chip that a click removes did not hold it", async () => {
    await opened({ clusterClass: CLASS });

    const [name] = document.querySelectorAll<HTMLElement>("[data-capi-cluster]");

    name.focus();
    fireEvent.click(chip() as HTMLButtonElement);

    expect(chip()).toBeNull();
    expect((document.activeElement as HTMLElement).dataset.capiCluster).toBe(name.dataset.capiCluster);
    expect(document.activeElement).not.toBe(screen.getByTestId("host-search"));
  });

  it("follows the parameter as the host changes it, an entry of the history that Back and a view that opens the page write", async () => {
    const { filter } = await opened({ clusterClass: CLASS });

    act(() => filter.set("freelens-capi-healthy/no-such-class"));
    expect(rowNamespaces()).toEqual([]);
    expect(chip()?.textContent).toBe("ClusterClass no-such-class");

    act(() => filter.set(CLASS));
    expect(rowNamespaces()).toEqual([SHARED, TOPOLOGY]);

    act(() => filter.clear());
    expect(chip()).toBeNull();
    expect(rowNamespaces()).toEqual([HEALTHY, SHARED, TOPOLOGY]);
  });

  it("shows the details of a Cluster that the page read whatever the filter keeps of it, and closes them with the filter kept", async () => {
    const { param, filter } = await opened({ clusterClass: CLASS, details: `${HEALTHY}/${HEALTHY}` });

    expect(rowNamespaces()).toEqual([SHARED, TOPOLOGY]);
    expect(within(screen.getByTestId("capi-cluster-details")).getByTestId("host-drawer-title").textContent).toBe(
      "Cluster: freelens-capi-healthy",
    );
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();

    fireEvent.click(screen.getByTestId("capi-cluster-details-close"));

    expect(param.get()).toBe("");
    expect(filter.get()).toBe(CLASS);
  });

  it("says that a value that is not <namespace>/<name> names no ClusterClass, as written, under a chip that holds it, and shows no row", async () => {
    await opened({ clusterClass: "no-slash" });

    expect(rowNamespaces()).toEqual([]);
    expect(chip()?.textContent).toBe("ClusterClass no-slash");
    expect(chip()?.getAttribute("aria-label")).toBe("Remove the filter by ClusterClass no-slash");
    expect(screen.getByTestId("capi-clusters-filter-invalid").textContent).toBe(
      'The address names no ClusterClass: the value of class is "no-slash", which is not <namespace>/<name>.',
    );
    expect(screen.getByTestId("capi-clusters-filter-invalid").getAttribute("role")).toBe("status");
  });

  it("says that no Cluster of the selected namespaces is of a class, in the place of the rows, once the namespace of the class was read", async () => {
    await opened({ clusterClass: `${TOPOLOGY}/no-such-class` });

    expect(rowNamespaces()).toEqual([]);
    expect(screen.getByTestId("capi-clusters-empty").textContent).toBe(
      "No Clusters of the ClusterClass no-such-class in the selected namespaces",
    );
    expect(drawn("capi-clusters-filter-outside")).toBeNull();
  });

  it("lists no Cluster of the class from a namespace that the filter does not select, past the budget of the watches of the page, and says that the namespace of the class is not selected though every store reads it (SPEC-0004, P19)", async () => {
    const stores = serve();
    const known = [HEALTHY, SHARED, ...MORE, TOPOLOGY, "default"];
    const open = async (filter: string[]) => {
      selectAmong(known, filter);
      render(pageOf(detailsParam(), detailsParam(CLASS)));
      await loadEvery(filter);
      // Eight stores in 26 namespaces or more pass the 200 watches of the budget.
      expect(stores.clusters?.loadAll.mock.lastCall?.[0]?.namespaces).toEqual(known);
      expect(stores.clusters?.items.map((cluster) => cluster.getNs())).toContain(TOPOLOGY);
    };

    hold(stores, ["healthy", "topology-shared-class", "topology-states"]);
    await open([HEALTHY, SHARED, ...MORE]);
    expect(rowNamespaces()).toEqual([SHARED]);
    expect(screen.getByTestId("capi-notice-list-class-outside").textContent).toBe(NOT_SELECTED);
    cleanup();

    await open([HEALTHY, ...MORE]);
    expect(rowNamespaces()).toEqual([]);
    expect(screen.getByTestId("capi-clusters-filter-outside").textContent).toBe(NOT_SELECTED);
    expect(drawn("capi-clusters-empty")).toBeNull();
  });

  it("says that the namespace of the class is not selected, in the place of the rows when no Cluster read names it, and never the words of the Empty state", async () => {
    await opened({ clusterClass: CLASS, selected: [HEALTHY] });

    expect(rowNamespaces()).toEqual([]);
    expect(screen.getByTestId("capi-clusters-filter-outside").textContent).toBe(NOT_SELECTED);
    expect(drawn("capi-clusters-empty")).toBeNull();
    expect(drawn("capi-notice-list-class-outside")).toBeNull();
    expect(chip()).not.toBeNull();
  });

  it("says that the namespace of the class is not selected over the rows, above the layout, when a Cluster of a selected namespace names it", async () => {
    await opened({ clusterClass: CLASS, selected: [HEALTHY, SHARED] });

    const notice = screen.getByTestId("capi-notice-list-class-outside");

    expect(rowNamespaces()).toEqual([SHARED]);
    expect(notice.textContent).toContain(NOT_SELECTED);
    expect(
      notice.compareDocumentPosition(screen.getByTestId("host-layout")) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(drawn("capi-clusters-filter-outside")).toBeNull();
    expect(drawn("capi-clusters-empty")).toBeNull();
  });

  it("says that the Clusters of the namespace of the class are held back after a read that failed there, in the place of the rows, under the notice of the read, never that the namespace is not selected", async () => {
    await opened({
      clusterClass: CLASS,
      states: ["healthy"],
      selected: [HEALTHY, TOPOLOGY],
      refusals: [TOPOLOGY],
    });

    expect(rowNamespaces()).toEqual([]);
    expect(screen.getByTestId("capi-clusters-filter-held").textContent).toBe(HELD);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(/The Clusters could not all be read/);
    expect(screen.queryByText(/is not selected in the namespace filter/)).toBeNull();
    expect(drawn("capi-clusters-empty")).toBeNull();
  });

  it("says that they are held back over the rows, after the notice of the read, when a Cluster of another namespace names the class", async () => {
    await opened({
      clusterClass: CLASS,
      states: ["healthy", "topology-shared-class"],
      selected: [HEALTHY, SHARED, TOPOLOGY],
      refusals: [TOPOLOGY],
    });

    const notice = screen.getByTestId("capi-notice-list-class-held");

    expect(rowNamespaces()).toEqual([SHARED]);
    expect(notice.textContent).toContain(HELD);
    expect(
      screen.getByTestId("capi-notice-list-partial").compareDocumentPosition(notice) & Node.DOCUMENT_POSITION_FOLLOWING,
    ).toBeTruthy();
    expect(screen.queryByText(/is not selected in the namespace filter/)).toBeNull();
    expect(drawn("capi-clusters-filter-held")).toBeNull();
  });

  it("says no such thing of a namespace whose Clusters the list shows, when the read failed in another one or a refresh failed: the notice of the read says it", async () => {
    const { stores } = await opened({
      clusterClass: CLASS,
      states: ["topology-shared-class", "topology-states"],
      selected: [HEALTHY, SHARED, TOPOLOGY],
      refusals: [HEALTHY],
    });

    expect(rowNamespaces()).toEqual([SHARED, TOPOLOGY]);
    expect(drawn("capi-notice-list-partial")).not.toBeNull();
    expect(drawn("capi-notice-list-class-held")).toBeNull();

    if (stores.clusters) stores.clusters.failures = [];
    await loadEvery([HEALTHY, SHARED, TOPOLOGY], ["Cluster"]);
    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.clusters?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(rowNamespaces()).toEqual([SHARED, TOPOLOGY]);
    expect(drawn("capi-notice-list-refresh")).not.toBeNull();
    expect(drawn("capi-notice-list-class-held")).toBeNull();
  });

  it("says that they are held back, never the words of the Empty state, when the Clusters that the store keeps of that namespace are of no such class, after a load or a refresh that failed, and Empty once a load ends well", async () => {
    const selected = [HEALTHY, SHARED, TOPOLOGY];
    const { stores } = await opened({
      clusterClass: `${TOPOLOGY}/no-such-class`,
      states: ["topology-shared-class", "topology-states"],
      selected,
      refusals: [HEALTHY],
    });
    const saysHeld = () => {
      expect(rowNamespaces()).toEqual([]);
      expect(screen.getByTestId("capi-clusters-filter-held").textContent).toBe(HELD);
      expect(drawn("capi-clusters-empty")).toBeNull();
    };

    saysHeld();
    expect(drawn("capi-notice-list-partial")).not.toBeNull();

    if (stores.clusters) stores.clusters.failures = [];
    await loadEvery(selected, ["Cluster"]);
    expect(screen.getByTestId("capi-clusters-empty").textContent).toBe(
      "No Clusters of the ClusterClass no-such-class in the selected namespaces",
    );
    expect(drawn("capi-clusters-filter-held")).toBeNull();

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.clusters?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));
    saysHeld();
    expect(drawn("capi-notice-list-refresh")).not.toBeNull();
  });

  it("shows the spinner while the Clusters of the namespace of the class are still to load, and says none of the words", async () => {
    await opened({ clusterClass: CLASS, states: ["healthy", "topology-states"], selected: [HEALTHY] });
    // The filter of the host selects the namespace of the class, which no load has reached yet.
    act(() => select([HEALTHY, TOPOLOGY]));

    expect(within(screen.getByTestId("capi-clusters-filter-pending")).getByTestId("host-cell-spinner")).toBeDefined();
    for (const words of ["empty", "filter-outside", "filter-held"]) expect(drawn(`capi-clusters-${words}`)).toBeNull();

    await loadEvery([HEALTHY, TOPOLOGY]);
    expect(rowNamespaces()).toEqual([TOPOLOGY]);
  });

  it("shows no count until the list is ready, nor any words of the filter, and keeps the chip", () => {
    const stores = serve();

    hold(stores, ["topology-states"]);
    select([TOPOLOGY]);
    render(pageOf(detailsParam(), detailsParam(CLASS)));

    expect(lastLayout().isReady).toBe(false);
    expect(lastLayout().tableProps).toEqual({});
    expect(headerText()).not.toMatch(/\d+ items?/);
    expect(chip()).not.toBeNull();
  });

  it("keeps the notice of a read that left no Cluster at all in the place of the rows, whatever the filter, with not counted beside the chip", async () => {
    await opened({ clusterClass: CLASS, states: [], selected: [TOPOLOGY], refusals: [TOPOLOGY] });

    expect(screen.getAllByTestId("capi-notice-list-restricted")).toHaveLength(1);
    expect(drawn("capi-clusters-filter-held")).toBeNull();
    expect(drawn("capi-clusters-not-counted")).not.toBeNull();
    expect(chip()).not.toBeNull();
  });

  it("searches the reason of TopologyReconciled as written, under the chip and without it", async () => {
    const [failed] = ofKind<KubeObject>(fixtureSet("topology-failed"), "Cluster");
    const { name } = (failed as unknown as { spec: { topology: { classRef: { name: string } } } }).spec.topology
      .classRef;
    const { filter } = await opened({ states: ["healthy", "topology-failed"], clusterClass: `${FAILED}/${name}` });
    // The Clusters that the search of the host leaves for a text: it makes a text of every value that the page gives it,
    // one that is not there too, and looks for the text of the search in it, in lower case
    // (freelens:packages/core/src/renderer/components/item-object-list/list-layout.tsx:271, search-matcher.ts:10-12).
    const found = (text: string) =>
      lastLayout()
        .items.filter((cluster) =>
          lastLayout().searchFilters.some((filter) =>
            [filter(cluster)].flat().some((value) => String(value).toLowerCase().includes(text.toLowerCase())),
          ),
        )
        .map((cluster) => cluster.getNs());

    expect(rowNamespaces()).toEqual([FAILED]);
    expect(found("ReconcileFailed")).toEqual([FAILED]);

    act(() => filter.clear());
    expect(rowNamespaces()).toEqual([HEALTHY, FAILED]);
    expect(found("ReconcileFailed")).toEqual([FAILED]);
  });

  it("searches no text of a Cluster whose TopologyReconciled gives no reason, as one with no topology", async () => {
    await opened({ states: ["healthy", "kamaji-healthy"] });

    const { items, searchFilters } = lastLayout();

    expect(items).toHaveLength(2);
    // The host would match the text "undefined" of a value that is not there.
    for (const cluster of items) {
      for (const words of searchFilters.map((filter) => [filter(cluster)].flat())) {
        expect(words).not.toContain(undefined);
        expect(words).not.toContain(null);
      }
    }
    expect(searchFilters.map((filter) => [filter(items[1])].flat().length)[2]).toBe(0);
  });
});

describe("the clock of the page (SPEC-0003, What it takes and returns)", () => {
  it("turns a Cluster in the tone of progress to the tone of a warning at the time that its result names", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    const stores = serve();

    hold(stores, ["provisioning"]);
    select(["freelens-capi-provisioning"]);
    render(pageOf());
    await loadEvery(["freelens-capi-provisioning"]);

    const tone = () =>
      within(screen.getByTestId("host-row")).getByTestId("capi-cluster-health").getAttribute("data-tone");

    expect(tone()).toBe("info");

    // The first provisioning of a Cluster has 30 minutes from its start, which the fixture wrote at 23:59:34.
    act(() => {
      vi.advanceTimersByTime(29 * 60 * 1000);
    });
    expect(tone()).toBe("info");

    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(tone()).toBe("warning");
  });
});

// The cases of SPEC-0006, "Tests", "Unit", the views (P20): the page holds the read of the providers while it is
// mounted, its rows show at once, and the mark Controller not available comes from the Deployments that the read holds;
// a refusal of the read gives no mark and no notice over the list; a read that the host does not follow keeps its marks,
// with its time in the tooltip, under the notice of SPEC-0004, P34 for the controllers.
describe("the read of the providers on the page (SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  const KNOWN = ["capi-system", "default", "freelens-capi-healthy"];

  function deploymentOf(available: "True" | "False", availableReplicas?: number) {
    return {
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
        ...(availableReplicas === undefined ? {} : { availableReplicas }),
        conditions: [
          {
            type: "Available",
            status: available,
            reason: available === "True" ? "MinimumReplicasAvailable" : "MinimumReplicasUnavailable",
            lastTransitionTime: "2025-12-31T23:30:00Z",
          },
        ],
      },
    };
  }

  // A frame that knows three namespaces and reads them over the whole cluster in one request, its filter on the
  // namespace of healthy, which the list reads namespace by namespace.
  function frame(globalWatch = true) {
    runInAction(() => {
      host.context.contextNamespaces = ["freelens-capi-healthy"];
      host.context.allNamespaces = KNOWN;
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (namespaces: string[]) => KNOWN.every((namespace) => namespaces.includes(namespace));
      host.context.isGlobalWatchEnabled = () => globalWatch;
    });
  }

  async function opened(
    deployments: object[],
    failures: { namespace: string; error: unknown }[] = [],
    globalWatch = true,
    details = "",
  ) {
    const stores = serve();

    hold(stores, ["healthy"]);
    frame(globalWatch);
    host.cluster.set(DEPLOYMENTS, { items: deployments, failures });
    render(pageOf(detailsParam(details)));
    await loadEvery(["freelens-capi-healthy"]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
  }

  const refusal = () =>
    new Error(`Failed to load ${DEPLOYMENTS}`, {
      cause: {
        kind: "Status",
        apiVersion: "v1",
        status: "Failure",
        message: 'deployments.apps is forbidden: User "reader" cannot list resource "deployments"',
        reason: "Forbidden",
        code: 403,
      },
    });

  const row = () => screen.getByTestId("host-row");
  const condition = () => within(row()).getByTestId("capi-cluster-condition-tooltip").textContent;

  it("is held while the page is mounted and let go as it unmounts", async () => {
    await opened([deploymentOf("True", 1)]);

    expect(heldProvidersRead()).toBeDefined();
    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });

  it("is held by the page alone while its details are open over it, which hold nothing themselves", async () => {
    await opened([deploymentOf("True", 1)], [], true, "freelens-capi-healthy/freelens-capi-healthy");

    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(heldProvidersRead()?.holders).toBe(1);
  });

  it("marks the row of healthy stale for a Deployment of cluster-api not available, with the provider and the reason in the tooltip", async () => {
    await opened([deploymentOf("False")]);

    expect(within(row()).getByTestId("capi-cluster-stale")).toBeDefined();
    expect(condition()).toContain(
      "Stale: Controller not available, cluster-api: MinimumReplicasUnavailable, since 2025-12-31T23:30:00Z",
    );
  });

  it("marks it for a Deployment that writes Available True with no available replica, with the reason that no replica runs", async () => {
    await opened([deploymentOf("True")]);

    expect(condition()).toContain("Stale: Controller not available, cluster-api: no replica runs");
  });

  it("marks nothing for a Deployment that is available", async () => {
    await opened([deploymentOf("True", 1)]);

    expect(within(row()).queryByTestId("capi-cluster-stale")).toBeNull();
  });

  it("draws every row, with no mark and no notice over the list, when the read is refused over the whole cluster and in the namespaces of the filter", async () => {
    await opened(
      [deploymentOf("False")],
      [
        { namespace: "", error: refusal() },
        { namespace: "freelens-capi-healthy", error: refusal() },
      ],
    );

    expect(screen.getAllByTestId("host-row")).toHaveLength(1);
    expect(within(row()).queryByTestId("capi-cluster-stale")).toBeNull();
    expect(within(row()).getByTestId("capi-cluster-health").textContent).toBe("Healthy");
    expect(
      screen.queryAllByRole("status").filter((notice) => notice.dataset.testid?.startsWith("capi-notice-")),
    ).toEqual([]);
  });

  it("says the refusal in the details of healthy over the page, once, after the notes, with the message and the permission", async () => {
    await opened(
      [deploymentOf("False")],
      [
        { namespace: "", error: refusal() },
        { namespace: "freelens-capi-healthy", error: refusal() },
      ],
      true,
      "freelens-capi-healthy/freelens-capi-healthy",
    );

    const notes = screen.getByTestId("capi-details-notes");

    expect(notes.textContent).toContain("The availability of the controller of cluster-api is not known.");
    expect(within(notes).getAllByTestId("capi-details-providers-held")).toHaveLength(1);
    expect(within(notes).getByTestId("capi-details-providers-held").textContent).toBe(
      [
        "The Deployments of the providers could not be read.",
        'deployments.apps is forbidden: User "reader" cannot list resource "deployments"',
        "Reading them takes list and watch on deployments of apps.",
      ].join(""),
    );
    expect(screen.queryByTestId("capi-details-health-stale")).toBeNull();
  });

  it("names the cause with its reason next to the health in the details of healthy over the page", async () => {
    await opened([deploymentOf("False")], [], true, "freelens-capi-healthy/freelens-capi-healthy");

    expect(screen.getByTestId("capi-details-health-stale")).toBeDefined();
    expect(screen.getByTestId("capi-details-stale").textContent).toContain(
      "Controller not available, cluster-api: MinimumReplicasUnavailable",
    );
  });

  it("says in the details that the controllers were read once and are not followed, with the time beside the cause", async () => {
    await opened([deploymentOf("False")], [], false, "freelens-capi-healthy/freelens-capi-healthy");

    expect(screen.getByTestId("capi-details-stale").textContent).toContain(
      ", read once at 2026-01-01T00:00:00.000Z, not followed",
    );
    expect(screen.getByTestId("capi-details-providers-not-followed").textContent).toContain(
      "The controllers of the providers were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed.",
    );
  });

  it("keeps the mark of a read that the host does not follow, with its time, under the notice for the controllers", async () => {
    await opened([deploymentOf("False")], [], false);

    expect(condition()).toContain(
      "cluster-api: MinimumReplicasUnavailable, since 2025-12-31T23:30:00Z, read once at 2026-01-01T00:00:00.000Z, not followed",
    );
    expect(screen.getByTestId("capi-notice-providers-not-followed").textContent).toMatch(
      /The controllers of the providers were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed/,
    );
    expect(screen.queryByTestId("capi-notice-list-not-followed")).toBeNull();
  });
});

describe("the section Add-ons of the details of a Cluster (SPEC-0014, P3)", () => {
  const { a, b, c } = ADD_ON_CLUSTERS;
  const NAMESPACE = ADD_ON_NAMESPACE;
  const LINK = "capi-details-add-ons-cluster-resource-sets-link";
  const NONE = "capi-details-add-ons-none";
  const SECTION = "capi-details-section-add-ons";
  const ADD_ON_KINDS = ["ClusterResourceSet", "ClusterResourceSetBinding"];

  type Fields = Record<string, any>;

  const without = (kind: string) => (objects: Fields[]) => objects.filter((object) => object.kind !== kind);

  // The page over the objects of `add-on-states`, as the case changes them, with the details of a Cluster open; every
  // kind loaded, but those that the case leaves.
  async function openedOn(
    name: string,
    {
      change = (objects) => objects,
      served = true,
      loaded = true,
      refuse,
    }: {
      change?: (objects: Fields[]) => Fields[];
      served?: boolean;
      loaded?: boolean;
      refuse?: string;
    } = {},
  ) {
    const objects = change(addOnObjects() as unknown as Fields[]);
    const itemsOf = (kind: string) =>
      objects.filter((object) => object.kind === kind).map((object) => hostObject(object));
    const stores = serve();
    const params = detailsParam(`${NAMESPACE}/${name}`);

    stores.clusters?.set(itemsOf("Cluster"));
    if (served) {
      for (const api of [TREE_APIS.clusterResourceSets, TREE_APIS.clusterResourceSetBindings]) {
        const store = new FakeStore(api);

        store.set(refuse === api.kind ? [] : itemsOf(api.kind));
        if (refuse === api.kind) store.failures = [refused(NAMESPACE)];
        host.registerApi(api, store);
      }
    }
    select([NAMESPACE]);
    render(pageOf(params));
    await loadEvery(
      [NAMESPACE],
      loaded
        ? undefined
        : adaptersOf(lastLayout()).flatMap(({ api }) => (ADD_ON_KINDS.includes(api.kind) ? [] : [api.kind])),
    );
  }

  const rows = () => lastLayout().items.map((cluster) => cluster.getName());

  it("is a door with the number of its sets, after the Network and before the Conditions, which opens their page with the filter by the Cluster", async () => {
    await openedOn(b);

    const door = screen.getByTestId(LINK);
    const sections = [...document.querySelectorAll("[data-testid^='capi-details-section-']")].map((section) =>
      section.getAttribute("data-testid"),
    );

    expect(door.textContent).toBe("6 ClusterResourceSets");
    expect(door.getAttribute("data-capi-opens")).toBe(`cluster-resource-sets:${NAMESPACE}/${b}`);
    expect(sections.indexOf(SECTION)).toBeGreaterThan(sections.indexOf("capi-details-section-network"));
    expect(sections.indexOf(SECTION)).toBeLessThan(sections.indexOf("capi-details-section-conditions"));
    fireEvent.click(door);
    expect(host.navigateExtension.mock.calls).toStrictEqual([
      ["cluster-resource-sets", { cluster: `${NAMESPACE}/${b}` }],
    ]);
  });

  it("says one set in the singular", async () => {
    await openedOn(c);

    expect(screen.getByTestId(LINK).textContent).toBe("1 ClusterResourceSet");
  });

  it("is text at zero, that of a Cluster that is being deleted with nothing of a selector", async () => {
    await openedOn(c, { change: without("ClusterResourceSetBinding") });

    expect(screen.queryByTestId(LINK)).toBeNull();
    expect(screen.getByTestId(NONE).textContent).toBe("None: no ClusterResourceSet of its namespace selects it");

    cleanup();
    host.reset();
    await openedOn(a, {
      change: (objects) =>
        without("ClusterResourceSetBinding")(objects).map((object) =>
          object.kind === "Cluster"
            ? { ...object, metadata: { ...object.metadata, deletionTimestamp: "2026-01-01T00:00:00Z" } }
            : object,
        ),
    });

    expect(screen.getByTestId(NONE).textContent).toBe("None");
  });

  it("is a door with no number while the two kinds load, which hold back no row", async () => {
    await openedOn(a, { loaded: false });

    expect(screen.getByTestId(LINK).textContent).toBe("ClusterResourceSets");
    expect(rows()).toEqual([a, b, c]);
    expect(lastLayout().isReady).toBe(true);
  });

  it.each(ADD_ON_KINDS)(
    "is a door with no number with the %ss refused, which hold back no row, with a notice over the list",
    async (kind) => {
      await openedOn(a, { refuse: kind });

      expect(screen.getByTestId(LINK).textContent).toBe("ClusterResourceSets");
      expect(rows()).toEqual([a, b, c]);
      expect(document.body.textContent).toContain(`The ${kind}s could not all be read`);
    },
  );

  it("is left out on a cluster that does not serve them", async () => {
    await openedOn(a, { served: false });

    expect(screen.getByTestId("capi-details-section-conditions")).toBeDefined();
    expect(screen.queryByTestId(SECTION)).toBeNull();
  });
});
