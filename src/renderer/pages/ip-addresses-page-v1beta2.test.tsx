// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ipamPoolDefinitions } from "../../../e2e/scripts/manifests.mts";
import { parseDocuments } from "../../../e2e/scripts/yaml.mts";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_DEFINITIONS,
  definition,
  FakeStore,
  hostObject,
  serve,
  TREE_APIS,
} from "../../../test/host-stores";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { COLUMNS, IPAddressesPage, IPAddressPageSource, TABLE_ID } from "./ip-addresses-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0015, "Tests", "Unit", of the page of the IP addresses, the part of the second pull request: the
// claims as its rows, each with its Cluster, its Machine, its pool and its address (P1, P2, P4, P5, P8), in the default
// order of P2; the search (P3); the notice of the addresses with no claim (P9), under the search of the host and the
// filter by Cluster; that filter with its chip (SPEC-0008, P2); the stores that the page asks for and those that it
// never does ("Safety"); the four cases of SPEC-0004, P20, with the group of the kind; the states that are not the happy
// one; the budget of the watches of the page (SPEC-0004, P19); and those of the third: the details of a claim and of an
// address over the list, what opens each and gets the focus back (P7, P13; SPEC-0004, P6, P13, P15), and the reads that
// the page publishes for the panels of the two kinds. What the details show is the case of
// `../details/ip-address-details.test.tsx`. The words of each cell in each state are cases of `ip-address-cells.test.ts`: the cases here say that the
// page shows what the cells give.
// The layout of the stub records its props and renders the parts where the host calls back into the page; the
// subscription is the host's, which the stub does not run: the test drives the loads through the adapters, as the host
// would.

type Fields = Record<string, unknown>;

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isSelectable: boolean;
  renderItemMenu: (claim: HostObject) => unknown;
  addRemoveButtons: { onRemove?: unknown };
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((claim: HostObject) => string[])[];
  sortingCallbacks: Record<string, (claim: HostObject) => SortKey | SortKey[]>;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string }; noItems?: unknown };
};

type SortKey = string | number;

const layout = Renderer.Component.KubeObjectListLayout;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const STATE = "ip-addresses";
const NAMESPACE = "freelens-capi-ip-addresses";
// The Cluster of the set has the name of its namespace.
const CLUSTER = NAMESPACE;
const MACHINE = `${CLUSTER}-control-plane-q7m4t`;
const NO_STATUS = "freelens-capi-no-status";
const IPAM = "ipam.cluster.x-k8s.io";
const POOLS = "ipam.test-environment.freelens.app";
const CLAIMS = definition(`ipaddressclaims.${IPAM}`, IPAM, "IPAddressClaim");
const CLAIM = (name: string) => `${NAMESPACE}/${name}`;

const poolApi = (kind: string, plural: string) => ({
  kind,
  apiVersionWithGroup: `${POOLS}/v1alpha1`,
  apiBase: `/apis/${POOLS}/v1alpha1/${plural}`,
  isNamespaced: true,
});
const ADDRESS_POOLS = poolApi("AddressPool", "addresspools");
const PREFIX_POOLS = poolApi("PrefixPool", "prefixpools");

// The definitions of the kinds of pool, those that the scripts give the test environment.
const POOL_DEFINITIONS = ipamPoolDefinitions().map((text) => hostObject((parseDocuments(text) as Fields[])[0]));

const EVERY_KIND = ["IPAddressClaim", "Cluster", "IPAddress", "Machine", "AddressPool", "PrefixPool"];

// The rows of the set in the default order (P2): those that wait for an address, the oldest first; then the deleting one
// and the idle ones, by their Cluster and their name.
const WAITING = [
  "no-cluster",
  "exhausted",
  "by-label",
  "cluster-gone",
  "deprecated-ready",
  "pool-not-ready",
  "waiting",
  "no-pool",
  "no-kind",
];
const ORDER = [...WAITING, "deleting", "fulfilled", "fulfilled-v6", "no-condition"];

function paramOf(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

type Param = ReturnType<typeof paramOf>;

function pageOf(details: Param = paramOf(), cluster: Param = paramOf()) {
  const params = { details, cluster } as unknown as Record<string, Extensions.Navigation.PageParam<string>>;

  return <IPAddressesPage params={params} extension={EXTENSION} />;
}

function lastLayout(): LayoutProps {
  const calls = layout.mock.calls;

  return calls[calls.length - 1][0] as unknown as LayoutProps;
}

function adaptersOf(props: LayoutProps): Adapter[] {
  return [props.store, ...props.dependentStores];
}

const kindsRead = () => adaptersOf(lastLayout()).map(({ api }) => api.kind);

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

function select(namespaces: string[]) {
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = [...new Set([...namespaces, "default"])];
    host.context.hasSelectedAll = false;
  });
}

interface Stores {
  readonly claims: FakeStore;
  readonly addresses: FakeStore;
  readonly clusters: FakeStore;
  readonly machines: FakeStore;
  readonly addressPools: FakeStore;
  readonly prefixPools: FakeStore;
}

// The host of a cluster that serves Cluster API, the two kinds of IPAM and the pools of the test environment.
function serving(definitions = [...DEFINITIONS, CLAIMS, ...POOL_DEFINITIONS]): Stores {
  const { clusters, machines } = serve(Object.keys(APIS) as ApiName[], definitions) as Record<ApiName, FakeStore>;
  const registered = (api: ConstructorParameters<typeof FakeStore>[0]) => {
    const store = new FakeStore(api);

    host.registerApi(api, store);
    return store;
  };

  return {
    clusters,
    machines,
    claims: registered(TREE_APIS.ipAddressClaims),
    addresses: registered(TREE_APIS.ipAddresses),
    addressPools: registered(ADDRESS_POOLS),
    prefixPools: registered(PREFIX_POOLS),
  };
}

function objectsOf(states: readonly string[], kind: string, change: (object: Fields) => Fields = (object) => object) {
  return ofKind<KubeObject>(
    states.flatMap((state) => fixtureSet(state)),
    kind,
  ).map((object) => hostObject(change(object as unknown as Fields)));
}

function hold(stores: Stores, states: readonly string[]) {
  stores.claims.set(objectsOf(states, "IPAddressClaim"));
  stores.addresses.set(objectsOf(states, "IPAddress"));
  stores.clusters.set(objectsOf(states, "Cluster"));
  stores.machines.set(objectsOf(states, "Machine"));
  stores.addressPools.set(objectsOf(states, "AddressPool"));
  stores.prefixPools.set(objectsOf(states, "PrefixPool"));
}

// The objects that the stores that the details build for themselves read from the cluster.
function serveOwn(states: readonly string[]) {
  for (const api of [APIS.clusters, APIS.machines, TREE_APIS.ipAddressClaims, TREE_APIS.ipAddresses, ADDRESS_POOLS]) {
    host.cluster.set(api.apiBase, { items: objectsOf(states, api.kind), failures: [] });
  }
}

const refusal = (resource: string, namespace: string, group: string) =>
  new Error(`Failed to load the ${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.${group} is forbidden: cannot list resource "${resource}" in the namespace "${namespace}"`,
    },
  });

interface Opening {
  readonly details?: string;
  readonly cluster?: string;
  readonly states?: readonly string[];
  // What a case changes of the stores before their loads.
  readonly change?: (stores: Stores) => void;
}

// The page with the claims of the states read, every store loaded, the pools after the claims that name their kinds.
async function opened({ details = "", cluster = "", states = [STATE], change }: Opening = {}) {
  const namespaces = states.map((state) => `freelens-capi-${state}`);
  const stores = serving();
  const params = { details: paramOf(details), cluster: paramOf(cluster) };

  hold(stores, states);
  change?.(stores);
  select(namespaces);
  render(pageOf(params.details, params.cluster));
  await loadEvery(namespaces, ["IPAddressClaim"]);
  await loadEvery(
    namespaces,
    EVERY_KIND.filter((kind) => kind !== "IPAddressClaim"),
  );
  return { ...params, stores, namespaces };
}

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-ip-address-claim-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-ip-address-claim-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

const cellOf = (name: string, cell: string) =>
  within(rowOf(name)).getByTestId(`capi-ip-address-claim-${cell}`).textContent ?? "";
const tooltipOf = (name: string, cell: string) => cellOf(name, `${cell}-tooltip`);

// The lines of the tooltip of a cell, each in an element of its own.
function linesOf(name: string, cell: string): (string | null)[] {
  const [box] = within(rowOf(name)).getByTestId(`capi-ip-address-claim-${cell}-tooltip`).children;

  return [...box.children].map((line) => line.textContent);
}

function claimOf(name: string): HostObject {
  const found = lastLayout().items.find((claim) => claim.getName() === name);

  if (found === undefined) throw new Error(`No claim ${name}`);
  return found;
}

// The names of the rows as the table of the host orders them by a column, the keys of two rows compared element by
// element (freelens:packages/core/src/renderer/components/table/sorting.ts:11-52, at v2.2.0).
function orderBy(column: string): string[] {
  const { items, sortingCallbacks } = lastLayout();
  const keyOf = (claim: HostObject) => [sortingCallbacks[column](claim)].flat();

  return [...items]
    .sort((left, right) => {
      const [keys, others] = [keyOf(left), keyOf(right)];
      const at = keys.findIndex((key, index) => key !== others[index]);

      return at === -1 ? 0 : keys[at] < others[at] ? -1 : 1;
    })
    .map((claim) => claim.getName());
}

// The names of the rows that the search of the host keeps, by the fields that the page gives it.
function found(search: string): string[] {
  const { items, searchFilters } = lastLayout();

  return items
    .filter((claim) =>
      searchFilters.some((filter) => filter(claim).some((text) => text.toLowerCase().includes(search.toLowerCase()))),
    )
    .map((claim) => claim.getName())
    .sort();
}

const notice = () => screen.queryByTestId("capi-unclaimed-addresses-title")?.textContent;
const entries = () => screen.queryAllByTestId("capi-unclaimed-addresses-entry").map((entry) => entry.textContent);
const chip = () => screen.queryByTestId("capi-ip-addresses-cluster-chip") as HTMLButtonElement | null;
const header = () => screen.getByTestId("host-header").textContent ?? "";

function nameOf(address: string): HTMLButtonElement {
  const button = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-ip-address-claim]")].find(
    (each) => each.dataset.capiIpAddressClaim === address,
  );

  if (button === undefined) throw new Error(`No name ${address}`);
  return button;
}

const title = () =>
  within(screen.getByTestId("capi-ip-address-claim-details")).getByTestId("host-drawer-title").textContent;

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0015, Two pages, P1, P2; SPEC-0004, P19)", () => {
  it("gets no selection, no menu but an empty cell in each row, no remove button, the id of its list, its title, and the Activity column as its default sort", async () => {
    await opened();

    const props = lastLayout();

    expect(props.tableId).toBe(TABLE_ID);
    expect(TABLE_ID).toBe("clusterApiIPAddressClaimsTable");
    expect(props.renderHeaderTitle).toBe("IP Addresses");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu(props.items[0])).toBeNull();
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "activity", orderBy: "asc" });
  });

  it("gets a title for each column in a flat badge of the host, the ten columns of the spec in their order, each with a sort of its own", async () => {
    const titles = [
      "Name",
      "Namespace",
      "Cluster",
      "Machine",
      "Pool",
      "Address",
      "Activity",
      "Condition",
      "Status",
      "Age",
    ];

    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((text) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-ip-addresses-head", children: text },
      ]),
    );
    expect(COLUMNS.map(({ id }) => id)).toEqual(titles.map((text) => text.toLowerCase()));
    await opened();
    expect(Object.keys(lastLayout().sortingCallbacks).sort()).toEqual(COLUMNS.map(({ sortBy }) => sortBy).sort());
  });

  it("gets the claims as its store, and the Clusters, the IPAddresses, the Machines and each kind of pool that the claims read name as its dependent stores, each once, and loads nothing itself", async () => {
    const stores = serving();

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf());
    for (const store of Object.values(stores) as FakeStore[]) {
      expect(store.loadAll).not.toHaveBeenCalled();
      expect(store.subscribe).not.toHaveBeenCalled();
    }
    // No kind of pool before a claim is read: the claims name them.
    expect(kindsRead()).toEqual(EVERY_KIND.slice(0, 4));

    await loadEvery([NAMESPACE], ["IPAddressClaim"]);

    // Twelve claims name AddressPool and RetiredPool, which has no definition and so no store.
    expect(kindsRead()).toEqual(EVERY_KIND);
    // PrefixPool has no contract label: its storage version, not the served one of the highest priority (P4).
    expect(lastLayout().dependentStores.map(({ api }) => api.apiBase)).toContain(PREFIX_POOLS.apiBase);
  });

  it("gets the kind of pool that an address alone names once the addresses are read, for the details of that address, mounted again for it once (P7; SPEC-0004, P19)", async () => {
    const stores = serving();
    const namesPrefixPool = (claim: HostObject) =>
      (claim as unknown as { spec: { poolRef: { kind: string } } }).spec.poolRef.kind === "PrefixPool";

    hold(stores, [STATE]);
    stores.claims.set(stores.claims.items.filter((claim) => !namesPrefixPool(claim)));
    expect(stores.addresses.items.some(namesPrefixPool)).toBe(true);
    select([NAMESPACE]);
    render(pageOf(paramOf(`address/${NAMESPACE}/fulfilled-v6`)));
    await loadEvery([NAMESPACE], ["IPAddressClaim"]);
    expect(kindsRead()).toEqual(EVERY_KIND.filter((kind) => kind !== "PrefixPool"));

    const mounts = host.layoutMounts;

    await loadEvery([NAMESPACE], ["IPAddress"]);
    expect(kindsRead()).toEqual(EVERY_KIND);
    expect(host.layoutMounts).toBe(mounts + 1);

    await loadEvery([NAMESPACE]);
    expect(kindsRead()).toEqual(EVERY_KIND);
    expect(host.layoutMounts).toBe(mounts + 1);
    // The pool was found: its health stands in the Place of the address.
    expect(screen.getByTestId("capi-ip-address-pool-health")).toBeDefined();
  });

  it("mounts the layout again, keyed by the set of its stores, when the definition of a kind of pool answers after the mount, so that the host subscribes the store of the pools (SPEC-0004, P19)", async () => {
    const stores = serving([...DEFINITIONS, CLAIMS]);

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf());
    await loadEvery([NAMESPACE]);
    expect(kindsRead()).toEqual(EVERY_KIND.slice(0, 4));

    const mounts = host.layoutMounts;

    act(() =>
      runInAction(() => {
        host.crdStore.items = [...DEFINITIONS, CLAIMS, ...POOL_DEFINITIONS];
      }),
    );

    // One new mount: the host subscribes the stores of a layout as it mounts, and never after
    // (kube-object-list-layout.tsx:151-166 at v2.2.0).
    expect(host.layoutMounts).toBe(mounts + 1);
    expect(kindsRead()).toEqual(EVERY_KIND);
    expect(rowNames()).toHaveLength(ORDER.length);

    await loadEvery([NAMESPACE], ["AddressPool", "PrefixPool"]);
    expect(within(rowOf("fulfilled")).getByRole("link").textContent).toBe("AddressPool ready");
  });

  it("asks for no store of the MachineHealthChecks, of the KubeadmConfigs, of the Secrets nor of any other kind that the cluster serves (Safety)", async () => {
    const unread = [
      TREE_APIS.kubeadmConfigs,
      TREE_APIS.devMachines,
      { kind: "Secret", apiVersionWithGroup: "v1", apiBase: "/api/v1/secrets", isNamespaced: true },
    ].map((api) => [api, new FakeStore(api)] as const);
    const { stores } = await opened({
      change: () => {
        for (const [api, store] of unread) host.registerApi(api, store);
      },
    });
    const read = Object.values(stores).map((store: FakeStore) => store.api.apiBase);

    expect(new Set(adaptersOf(lastLayout()).map(({ api }) => api.apiBase))).toEqual(new Set(read));
    for (const [, store] of unread) expect(store.loadAll).not.toHaveBeenCalled();
  });

  it("asks for the definition of a kind of pool by a GET, from an effect, when the store of definitions fails after the page mounted (SPEC-0004, P3)", async () => {
    await opened();
    expect(host.crdGet).not.toHaveBeenCalled();
    host.crdGet.mockImplementation(() => new Promise(() => undefined));

    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });

    // None for RetiredPool, of which the host registered no API: the cluster serves no such kind.
    expect(host.crdGet.mock.calls.map(([name]) => name).sort()).toEqual([
      `addresspools.${POOLS}`,
      `prefixpools.${POOLS}`,
    ]);
  });
});

describe("the rows (SPEC-0015, P1 to P5, P8)", () => {
  it("are every claim of the namespaces loaded, counted in the header", async () => {
    await opened();

    expect(rowNames().sort()).toEqual(
      objectsOf([STATE], "IPAddressClaim")
        .map((claim) => claim.getName())
        .sort(),
    );
    expect([...ORDER].sort()).toEqual(rowNames().sort());
    expect(header()).toContain(`${ORDER.length} items`);
  });

  it("come in the default order: those that wait, the oldest first, then the others by their activity, their Cluster and their name (P2)", async () => {
    await opened();

    expect(orderBy("activity")).toEqual(ORDER);
  });

  it("show a claim with its address: the Cluster and the Machine as links, the pool as a link to the details of the host, the address with its prefix, and the marks of the status model", async () => {
    await opened();

    expect(cellOf("fulfilled", "cluster-link")).toBe(CLUSTER);
    expect(cellOf("fulfilled", "machine-link")).toBe(MACHINE);
    expect(cellOf("fulfilled", "pool")).toBe("AddressPool ready");
    expect(linesOf("fulfilled", "pool")).toEqual(["AddressPool ready", POOLS]);
    expect(within(rowOf("fulfilled")).getByRole("link").getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(`/apis/test/AddressPool/${NAMESPACE}/ready`)}`,
    );
    expect(cellOf("fulfilled", "address")).toBe("10.10.0.11/24");
    expect(cellOf("fulfilled-v6", "address")).toBe("fd00:10:10::11/64");
    expect(cellOf("fulfilled", "activity")).toBe("Idle");
    expect(cellOf("fulfilled", "health")).toBe("Healthy");
    expect(cellOf("waiting", "activities")).toMatch(/^Provisioning/);
    expect(within(rowOf("fulfilled")).getByTestId("host-namespace").textContent).toBe(NAMESPACE);
  });

  it("say why a value is missing, in the tooltip of its cell, and leave no cell empty", async () => {
    await opened();

    expect([cellOf("no-cluster", "cluster"), tooltipOf("no-cluster", "cluster")]).toEqual([
      "N/A",
      "This claim names no Cluster",
    ]);
    expect([cellOf("waiting", "machine"), linesOf("waiting", "machine")]).toEqual(["N/A", ["No controller owner"]]);
    expect([cellOf("waiting", "address"), linesOf("waiting", "address")]).toEqual(["N/A", ["No address yet"]]);
    expect([cellOf("waiting", "status"), tooltipOf("waiting", "status")]).toEqual([
      "N/A",
      "No Ready condition on this claim",
    ]);
    expect(within(rowOf("no-pool")).queryByRole("link")).toBeNull();
    expect(linesOf("no-pool", "pool")).toEqual(["AddressPool gone", POOLS, "Pool gone not found"]);
    for (const row of screen.getAllByTestId("host-row")) {
      for (const cell of [...row.children].filter((child) => child.getAttribute("data-testid") !== "host-row-menu")) {
        expect(cell.childNodes.length, row.textContent ?? "").toBeGreaterThan(0);
      }
    }
  });

  it("show the first line of the Status that holds, the whole message in the tooltip (P2)", async () => {
    await opened();

    expect(cellOf("cluster-gone", "status")).toBe(
      "Cluster freelens-capi-gone not found: the provider does not serve this claim",
    );
    expect(cellOf("exhausted", "status")).toBe("No free address in AddressPool ready");
    expect(cellOf("no-pool", "status")).toBe("Pool gone not found");
    expect(cellOf("pool-not-ready", "status")).toBe("Pool not-ready not ready: The range of the pool has no prefix");
    expect(tooltipOf("pool-not-ready", "status")).toBe("Pool not-ready not ready: The range of the pool has no prefix");
  });

  it("show the owner of a claim that no Machine names as text, whole in the tooltip with why (P5)", async () => {
    await opened({ change: ({ machines }) => machines.set([]) });

    expect(within(rowOf("fulfilled")).queryByTestId("capi-ip-address-claim-machine-link")).toBeNull();
    expect(cellOf("fulfilled", "machine")).toBe(`DevMachine ${MACHINE}`);
    expect(linesOf("fulfilled", "machine")).toEqual([
      `DevMachine ${MACHINE}`,
      "No Machine names the owner of this claim",
    ]);
  });

  it("say that a claim that is deleting has no health, with N/A and why", async () => {
    await opened();

    expect(cellOf("deleting", "health")).toBe("N/A");
    expect(tooltipOf("deleting", "health")).toBe("No health: the IPAddressClaim is deleting");
    expect(cellOf("deleting", "activity")).toMatch(/^Deleting/);
  });

  it("show a claim with no status as one that waits, and never throw on it", async () => {
    await opened({ states: ["no-status"] });

    expect(rowNames()).toEqual([NO_STATUS]);
    expect(cellOf(NO_STATUS, "activities")).toMatch(/^Provisioning/);
    expect(cellOf(NO_STATUS, "address")).toBe("N/A");
    expect(cellOf(NO_STATUS, "cluster-link")).toBe(NO_STATUS);
  });

  it("sort the Cluster, the Machine, the address and the Status with the missing ones last, and the addresses as numbers, IPv4 first (P2)", async () => {
    await opened({
      change: ({ addresses }) =>
        addresses.set(
          objectsOf([STATE], "IPAddress", (object) =>
            (object.metadata as Fields).name === "no-condition"
              ? { ...object, spec: { ...(object.spec as Fields), address: "10.10.0.9" } }
              : object,
          ),
        ),
    });

    expect(orderBy("address").slice(0, 3)).toEqual(["no-condition", "fulfilled", "fulfilled-v6"]);
    expect(orderBy("machine").slice(0, 2).sort()).toEqual(["fulfilled", "fulfilled-v6"]);
    expect(orderBy("cluster")[ORDER.length - 1]).toBe("no-cluster");

    const statuses = orderBy("status").map((name) => cellOf(name, "status"));
    const written = statuses.filter((text) => text !== "N/A");

    // N/A after "Ready", and not among the texts by its letters.
    expect(written.at(-1)).toBe("Ready");
    expect(statuses).toEqual([...[...written].sort(), ...statuses.filter((text) => text === "N/A")]);
    expect(statuses.at(-1)).toBe("N/A");
    expect(orderBy("status")[0]).toBe("cluster-gone");
    expect(orderBy("name")).toEqual([...ORDER].sort());
    // The newest first, as the arrow of the column means in the lists of the host.
    expect(orderBy("age")[0]).toBe("no-kind");
    expect(orderBy("condition")[0]).toBe("exhausted");
  });

  it("open the details of the Cluster and of the Machine on their pages, from buttons that the keyboard reaches, and leave the row alone", async () => {
    const { details } = await opened();

    for (const [cell, page, value] of [
      ["cluster", "clusters", `${NAMESPACE}/${CLUSTER}`],
      ["machine", "machines", `${NAMESPACE}/${MACHINE}`],
    ]) {
      const link = within(rowOf("fulfilled")).getByTestId(`capi-ip-address-claim-${cell}-link`) as HTMLButtonElement;

      expect(link.tagName).toBe("BUTTON");
      expect(link.type).toBe("button");
      expect(link.tabIndex).toBe(0);
      fireEvent.click(link);
      expect(host.navigateExtension).toHaveBeenLastCalledWith(page, { details: value });
    }
    expect(details.set).not.toHaveBeenCalled();
  });

  it("leave the row alone too on the link of the pool, which the host follows to its details", async () => {
    const { details } = await opened();

    fireEvent.click(within(rowOf("fulfilled")).getByRole("link"));

    expect(host.navigate).toHaveBeenCalledTimes(1);
    expect(details.set).not.toHaveBeenCalled();
  });

  it("turn the tone of a claim that waits at the time that its result names, and mount nothing again (SPEC-0003, What it takes and returns)", async () => {
    vi.useFakeTimers({ now: CAPTURE, toFake: ["Date", "setTimeout", "clearTimeout"] });
    // A claim of no Cluster waits ten minutes from its creation before its wait is over its threshold (P6).
    await opened({
      change: ({ claims }) =>
        claims.set(
          objectsOf([STATE], "IPAddressClaim", (object) => ({
            ...object,
            metadata: { ...(object.metadata as Fields), creationTimestamp: new Date(CAPTURE).toISOString() },
          })).filter((claim) => claim.getName() === "no-cluster"),
        ),
    });

    const tone = () =>
      within(rowOf("no-cluster")).getByTestId("capi-ip-address-claim-activity").getAttribute("data-tone");
    const [first, mounts] = [tone(), host.layoutMounts];

    act(() => {
      vi.advanceTimersByTime(9 * 60 * 1000);
    });
    expect(tone()).toBe(first);
    act(() => {
      vi.advanceTimersByTime(60 * 1000 + 1);
    });
    expect(tone()).not.toBe(first);
    expect(host.layoutMounts).toBe(mounts);
  });
});

describe("the search (SPEC-0015, P3)", () => {
  it.each([
    ["the name", "exhaust", ["exhausted"]],
    ["the Cluster", "freelens-capi-gone", ["cluster-gone"]],
    ["the Machine", MACHINE, ["fulfilled", "fulfilled-v6"]],
    ["the kind and the name of the pool", "PrefixPool unrep", ["fulfilled-v6"]],
    ["the address", "10.10.0.12", ["no-condition"]],
    ["the gateway", "10.10.0.1", ["fulfilled", "no-condition"]],
    ["the health", "unhealthy", ["exhausted"]],
    ["the activity", "deleting", ["deleting"]],
    ["the Status", "no prefix", ["pool-not-ready"]],
  ])("matches %s", async (_what, search, names) => {
    await opened();

    expect(found(search)).toEqual(names);
  });

  it("matches the namespace, which the fields of the host hold", async () => {
    await opened({ states: [STATE, "no-status"] });

    // The claims of the other namespace, whose names do not hold that of theirs.
    expect([...found(NAMESPACE)].sort()).toEqual([...ORDER].sort());
  });
});

describe("the notice of the addresses with no claim (SPEC-0015, P9)", () => {
  const BOTH = ["10.10.0.13/24: claim released not found", "10.10.0.14/24: claim fulfilled has another address"];

  it("holds, over the list, each address read that no row shows, with why, and a button that opens its details over the list (P13)", async () => {
    const { details } = await opened();

    expect(notice()).toBe("2 addresses with no claim");
    expect(entries()).toEqual(BOTH);
    expect(screen.getByTestId("host-layout").contains(screen.getByTestId("capi-unclaimed-addresses"))).toBe(false);

    const [button] = within(screen.getByTestId("capi-unclaimed-addresses")).getAllByRole("button");

    fireEvent.click(button);
    expect(details.set.mock.calls).toEqual([[`address/${NAMESPACE}/orphan`]]);
    expect(title()).toBe("IPAddress: orphan");
  });

  it("is not there when every address has its claim, and nothing is in its place", async () => {
    await opened({
      change: ({ addresses }) =>
        addresses.set(addresses.items.filter((address) => !["orphan", "other"].includes(address.getName()))),
    });

    expect(notice()).toBeUndefined();
    expect(screen.getByTestId("capi-ip-addresses-page").firstElementChild).toBe(screen.getByTestId("host-layout"));
  });

  it("follows the IPAddresses, those that arrive after the claims and those that leave", async () => {
    const { stores } = await opened({ change: ({ addresses }) => addresses.set([]) });
    const all = objectsOf([STATE], "IPAddress");

    expect(notice()).toBeUndefined();

    act(() => stores.addresses.set(all));
    expect(entries()).toEqual(BOTH);

    act(() => stores.addresses.set(all.filter((address) => address.getName() !== "orphan")));
    expect(entries()).toEqual(BOTH.slice(1));
  });

  it("follows the search that the host keeps in the address of the frame, as it changes", async () => {
    await opened();

    act(() => runInAction(() => host.params.set("search", "10.10.0.13")));
    expect(notice()).toBe("1 address with no claim");
    expect(entries()).toEqual(BOTH.slice(0, 1));

    act(() => runInAction(() => host.params.set("search", "nothing like it")));
    expect(notice()).toBeUndefined();

    act(() => runInAction(() => host.params.clear()));
    expect(entries()).toEqual(BOTH);
  });

  it("holds, with the filter by Cluster, those whose claim names that Cluster alone, and with an address of another form none", async () => {
    const { cluster } = await opened({ cluster: `${NAMESPACE}/${CLUSTER}` });

    expect(entries()).toEqual(BOTH.slice(1));

    act(() => cluster.set(`${NAMESPACE}/freelens-capi-gone`));
    expect(notice()).toBeUndefined();

    act(() => cluster.set("no-slash"));
    expect(notice()).toBeUndefined();
  });

  it("starts again from the first five addresses with another search, and with another filter by Cluster, once all were shown", async () => {
    const { cluster } = await opened({
      change: ({ addresses }) =>
        addresses.set(
          Array.from({ length: 7 }, (_, index) =>
            hostObject({
              apiVersion: `${IPAM}/v1beta2`,
              kind: "IPAddress",
              metadata: { name: `left-${index}`, namespace: NAMESPACE },
              spec: { address: `10.30.0.${index + 1}`, prefix: 24, claimRef: { name: "fulfilled" } },
            }),
          ),
        ),
    });

    expect(entries()).toHaveLength(5);
    fireEvent.click(screen.getByTestId("capi-unclaimed-addresses-all"));
    expect(entries()).toHaveLength(7);

    act(() => runInAction(() => host.params.set("search", "10.30.0")));
    expect(notice()).toBe("7 addresses with no claim");
    expect(entries()).toHaveLength(5);

    fireEvent.click(screen.getByTestId("capi-unclaimed-addresses-all"));
    expect(entries()).toHaveLength(7);
    act(() => cluster.set(`${NAMESPACE}/${CLUSTER}`));
    expect(notice()).toBe("7 addresses with no claim");
    expect(entries()).toHaveLength(5);
  });

  it("says nothing of a namespace whose claims are still loading, or whose addresses were refused", async () => {
    const stores = serving();

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf());
    await loadEvery([NAMESPACE], ["IPAddress"]);
    expect(notice()).toBeUndefined();

    stores.addresses.failures = [refusal("ipaddresses", NAMESPACE, IPAM)];
    await loadEvery([NAMESPACE]);
    expect(rowNames()).toHaveLength(ORDER.length);
    expect(notice()).toBeUndefined();
  });
});

describe("the filter by Cluster (SPEC-0015, P1; SPEC-0008, P2)", () => {
  const FILTER = `${NAMESPACE}/${CLUSTER}`;
  const OF_CLUSTER = ORDER.filter((name) => !["no-cluster", "cluster-gone"].includes(name)).sort();

  it("shows no chip without the parameter", async () => {
    await opened();

    expect(chip()).toBeNull();
  });

  it("shows the claims of the Cluster alone, by its field or by its label, counted in the header, under a chip that names it, and mounts nothing again", async () => {
    const { cluster } = await opened();
    const mounts = host.layoutMounts;

    act(() => cluster.set(FILTER));

    expect(rowNames().sort()).toEqual(OF_CLUSTER);
    expect(rowNames()).toContain("by-label");
    expect(header()).toContain(`${OF_CLUSTER.length} items`);
    expect(chip()?.type).toBe("button");
    expect(chip()?.textContent).toBe(`Cluster ${CLUSTER}`);
    expect(chip()?.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${CLUSTER}`);
    expect(kindsRead()).toEqual(EVERY_KIND);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("clears the parameter once on a click on the chip, and gives the focus that the chip held to the search of the layout", async () => {
    const { cluster, details } = await opened({ cluster: FILTER });

    chip()?.focus();
    act(() => chip()?.click());

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(details.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(rowNames()).toHaveLength(ORDER.length);
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
  });

  it("leaves the focus where it is when the chip did not hold it", async () => {
    await opened({ cluster: FILTER });
    nameOf(CLAIM("waiting")).focus();

    act(() => chip()?.click());

    expect(document.activeElement).toBe(nameOf(CLAIM("waiting")));
  });

  it("says that the Cluster has no claim, that its namespace is not selected, and that the address names no Cluster, as written", async () => {
    const { cluster } = await opened({ cluster: `${NAMESPACE}/another` });

    expect(screen.getByTestId("capi-ip-addresses-empty").textContent).toBe(
      `No IPAddressClaims of another in ${NAMESPACE}`,
    );

    act(() => cluster.set("elsewhere/another"));
    expect(screen.getByTestId("capi-ip-addresses-filter-outside").textContent).toBe(
      "The namespace elsewhere of the Cluster another is not selected in the namespace filter, so the page has not read its IPAddressClaims.",
    );

    act(() => cluster.set("no-slash"));
    expect(screen.getByTestId("capi-ip-addresses-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
    expect(rowNames()).toEqual([]);
  });

  it("asks for the pools of every claim read, so that the filter changes no store", async () => {
    // The only claim of that Cluster names an AddressPool, and none a PrefixPool.
    await opened({ cluster: `${NAMESPACE}/freelens-capi-gone` });

    expect(rowNames()).toEqual(["cluster-gone"]);
    expect(kindsRead()).toEqual(EVERY_KIND);
  });

  it("says its own words in the place of the rows while claims were read and it keeps none of them, and over the list that the claims of another namespace were refused (SPEC-0004, P25)", async () => {
    await opened({
      cluster: `${NAMESPACE}/another`,
      states: [STATE, "no-status"],
      change: ({ claims }) => {
        claims.set(claims.items.filter((claim) => claim.getNs() === NAMESPACE));
        claims.failures = [refusal("ipaddressclaims", NO_STATUS, IPAM)];
      },
    });

    const partial = screen.getByTestId("capi-notice-list-partial");
    const list = screen.getByTestId("host-layout");

    expect(rowNames()).toEqual([]);
    // A load that failed in one namespace holds back each that it read.
    expect(list.contains(screen.getByTestId("capi-ip-addresses-filter-held"))).toBe(true);
    expect(list.contains(partial)).toBe(false);
  });

  it("turns the tone of the claim of the details that the filter leaves out at the time that its result names (SPEC-0003, What it takes and returns)", async () => {
    vi.useFakeTimers({ now: CAPTURE, toFake: ["Date", "setTimeout", "clearTimeout"] });
    await opened({
      cluster: FILTER,
      details: CLAIM("no-cluster"),
      change: ({ claims }) =>
        claims.set(
          objectsOf([STATE], "IPAddressClaim", (object) => ({
            ...object,
            metadata: { ...(object.metadata as Fields), creationTimestamp: new Date(CAPTURE).toISOString() },
          })).filter((claim) => claim.getName() === "no-cluster"),
        ),
    });

    const tone = () => screen.getByTestId("capi-details-activity").getAttribute("data-tone");
    const first = tone();

    expect(rowNames()).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(10 * 60 * 1000 + 1);
    });
    expect(tone()).not.toBe(first);
  });

  it("keeps the details of a claim that the filter leaves out", async () => {
    await opened({ cluster: FILTER, details: CLAIM("no-cluster") });

    expect(rowNames()).not.toContain("no-cluster");
    expect(title()).toBe("IPAddressClaim: no-cluster");
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unknown");
  });
});

describe("the states before the list (SPEC-0015, Two pages; SPEC-0004, P20)", () => {
  it("start a new list, with the rows that it reads anew, when the host replaces the store of the IPAddressClaims under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(TREE_APIS.ipAddressClaims);

    expect(rowNames()).toHaveLength(ORDER.length);

    // The host registers the APIs of the definitions again, each with a new store, as when its store of definitions
    // fails.
    replacing.set(stores.claims.items.filter((claim) => claim.getName() === "waiting"));
    act(() => host.registerApi({ ...TREE_APIS.ipAddressClaims }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([NAMESPACE]);
    expect(rowNames()).toEqual(["waiting"]);
  });

  it("say that the host is checking, that the cluster serves no IPAddressClaim, and that it serves them at an older version alone, with the group of the kind", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-ip-addresses-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("IP Addresses");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    // The Clusters alone do not tell it: the page is that of another group.
    serve();
    render(pageOf());
    expect(screen.getByTestId("capi-ip-addresses-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no IPAddressClaim at ipam.cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, CLAIMS];
    });
    host.registerApi({
      ...TREE_APIS.ipAddressClaims,
      apiVersionWithGroup: `${IPAM}/v1beta1`,
      apiBase: `/apis/${IPAM}/v1beta1/ipaddressclaims`,
    });
    render(pageOf());
    expect(screen.getByTestId("capi-ip-addresses-older").textContent).toBe(
      "This cluster serves IPAddressClaims at v1beta1 alone, which this extension does not read: it reads ipam.cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("give way to the list once the host registers the API and its store", async () => {
    runInAction(() => {
      host.crdStore.items = [CLAIMS];
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-ip-addresses-checking")).toBeDefined();

    act(() => host.registerApi(TREE_APIS.ipAddressClaims, new FakeStore(TREE_APIS.ipAddressClaims)));

    expect(screen.queryByTestId("capi-ip-addresses-checking")).toBeNull();
    expect(screen.getByTestId("host-layout")).toBeDefined();
  });
});

describe("the states that are not the happy one (SPEC-0015; SPEC-0004, P25, P26)", () => {
  it("show the spinner of the layout and no count until the claims are read, then the words of the Empty state", async () => {
    serving();
    select([NAMESPACE]);
    render(pageOf());

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("0 items");
    expect(screen.queryByTestId("capi-ip-addresses-empty")).toBeNull();

    await loadEvery([NAMESPACE]);

    expect(screen.getByTestId("capi-ip-addresses-empty").textContent).toBe(
      "No IPAddressClaims in the selected namespaces",
    );
    expect(header()).toContain("0 items");
  });

  it("show the spinner of the host in the Machine, the Pool and the Address cells until their kinds answer, and in the marks of state while an input of the model loads", async () => {
    const stores = serving();
    const pending = (cell: string) => within(rowOf("fulfilled")).queryByTestId(`capi-ip-address-claim-${cell}-pending`);

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf());
    await loadEvery([NAMESPACE], ["IPAddressClaim"]);

    for (const cell of ["machine", "pool", "address"]) expect(pending(cell), cell).not.toBeNull();
    expect(within(rowOf("fulfilled")).getAllByTestId("host-cell-spinner")).toHaveLength(3);
    expect(within(rowOf("fulfilled")).queryByTestId("capi-ip-address-claim-status")).toBeNull();

    await loadEvery([NAMESPACE], ["Machine"]);
    expect(pending("machine")).toBeNull();
    expect(pending("address")).not.toBeNull();

    await loadEvery([NAMESPACE]);
    for (const cell of ["machine", "pool", "address"]) expect(pending(cell), cell).toBeNull();
    expect(within(rowOf("fulfilled")).queryByTestId("host-cell-spinner")).toBeNull();
  });

  it("sort a row whose marks of state show the spinner after every other in the Condition column", async () => {
    const stores = serving();

    hold(stores, [STATE, "no-status"]);
    select([NAMESPACE, NO_STATUS]);
    render(pageOf());
    await loadEvery([NAMESPACE, NO_STATUS], ["IPAddressClaim"]);
    // The host reads the Clusters of one of the two namespaces first.
    await loadEvery([NAMESPACE], ["Cluster"]);

    const pending = (name: string) => within(rowOf(name)).queryByTestId("capi-ip-address-claim-health") === null;

    expect(pending(NO_STATUS)).toBe(true);
    expect(pending("deleting")).toBe(false);
    expect(orderBy("condition").at(-1)).toBe(NO_STATUS);
  });

  it("say a refusal of the claims in the place of the rows, once, with its permission, and not counted in the header", async () => {
    const stores = serving();

    select([NAMESPACE]);
    render(pageOf());
    stores.claims.failures = [refusal("ipaddressclaims", NAMESPACE, IPAM)];
    await loadEvery([NAMESPACE]);

    const said = screen.getAllByTestId("capi-notice-list-restricted");

    expect(said).toHaveLength(1);
    expect(screen.getByTestId("host-layout").contains(said[0])).toBe(true);
    expect(said[0].textContent).toMatch(/get, list and watch on ipaddressclaims of ipam\.cluster\.x-k8s\.io/);
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-ip-addresses-not-counted").textContent).toBe(
      "not counted",
    );
    expect(screen.queryByTestId("capi-ip-addresses-empty")).toBeNull();
  });

  it("keep the rows when the IPAddresses are refused, the Address N/A with Not read. and the permission, with no notice of the addresses", async () => {
    await opened({
      change: ({ addresses }) => {
        addresses.set([]);
        addresses.failures = [refusal("ipaddresses", NAMESPACE, IPAM)];
      },
    });

    expect(rowNames()).toHaveLength(ORDER.length);
    for (const name of ["fulfilled", "waiting"]) {
      expect(cellOf(name, "address")).toBe("N/A");
      expect(linesOf(name, "address")).toEqual([
        "Not read.",
        "Reading them takes get, list and watch on ipaddresses of ipam.cluster.x-k8s.io.",
      ]);
    }
    expect(notice()).toBeUndefined();
    expect(screen.getByTestId("capi-notice-kind-IPAddress").textContent).toMatch(
      /the Address column of the IPAddressClaims of those namespaces reads N\/A/,
    );
  });

  it("show the owner as text when the Machines are refused, with Not read. and the permission", async () => {
    await opened({
      change: ({ machines }) => {
        machines.set([]);
        machines.failures = [refusal("machines", NAMESPACE, "cluster.x-k8s.io")];
      },
    });

    expect(cellOf("fulfilled", "machine")).toBe(`DevMachine ${MACHINE}`);
    expect(linesOf("fulfilled", "machine")).toEqual([
      `DevMachine ${MACHINE}`,
      "Not read.",
      "Reading them takes get, list and watch on machines of cluster.x-k8s.io.",
    ]);
    expect(screen.getByTestId("capi-notice-kind-Machine")).toBeDefined();
  });

  it("show the Cluster as text when the Clusters are refused, and never say that one is not there", async () => {
    await opened({
      change: ({ clusters }) => {
        clusters.set([]);
        clusters.failures = [refusal("clusters", NAMESPACE, "cluster.x-k8s.io")];
      },
    });

    expect(within(rowOf("cluster-gone")).queryByTestId("capi-ip-address-claim-cluster-link")).toBeNull();
    expect(cellOf("cluster-gone", "cluster")).toBe("freelens-capi-gone");
    expect(tooltipOf("cluster-gone", "cluster")).toContain("The Clusters of this namespace could not be read");
    expect(cellOf("cluster-gone", "status")).toBe("N/A");
    expect(screen.getByTestId("capi-notice-kind-Cluster").textContent).toMatch(/the Cluster column is text/);
  });

  it("show the pools of a kind that was refused as text, with why, and never say that one is not there", async () => {
    await opened({
      change: ({ addressPools }) => {
        addressPools.set([]);
        addressPools.failures = [refusal("addresspools", NAMESPACE, POOLS)];
      },
    });

    expect(within(rowOf("no-pool")).queryByRole("link")).toBeNull();
    expect(cellOf("no-pool", "pool")).toBe("AddressPool gone");
    expect(tooltipOf("no-pool", "pool")).not.toContain("not found");
    expect(cellOf("no-pool", "status")).toBe("N/A");
    // The other kind of pool is a link still.
    expect(within(rowOf("fulfilled-v6")).getByRole("link").textContent).toBe("PrefixPool unreported");
    expect(screen.getByTestId("capi-notice-kind-AddressPool").textContent).toMatch(
      /get, list and watch on addresspools of ipam\.test-environment\.freelens\.app/,
    );
  });

  it("show a pool whose kind has no definition as text, with why, and read nothing for it", async () => {
    await opened();

    expect(within(rowOf("no-kind")).queryByRole("link")).toBeNull();
    expect(cellOf("no-kind", "pool")).toBe("RetiredPool retired");
    expect(linesOf("no-kind", "pool")).toEqual([
      "RetiredPool retired",
      POOLS,
      "Not read. This cluster serves no such kind.",
    ]);
  });

  it("keep the rows of a refresh that failed, and say over them that it did until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened();
    const refresh = () => screen.queryByTestId("capi-notice-list-refresh");

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.claims.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(refresh()?.textContent).toMatch(/The IPAddressClaims could not be read again/);
    expect(rowNames()).toHaveLength(ORDER.length);

    act(() => stores.claims.recoverReload());
    expect(refresh()).toBeNull();
  });

  it("hold the read of the providers while the page is mounted, and let it go as it unmounts (SPEC-0006, P20)", async () => {
    await opened();
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
    expect(heldProvidersRead()?.holders).toBe(1);

    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });
});

describe("the budget of the watches of the page (SPEC-0004, P19, P34; SPEC-0015, What the views read, P9)", () => {
  // Namespaces that a filter selects beside those that hold the objects of a case, and that hold none.
  const more = (count: number) => Array.from({ length: count }, (_, index) => `more-${index + 1}`);
  const noticeIds = () =>
    [...document.querySelectorAll('[data-testid^="capi-notice-"]')].map((each) => each.getAttribute("data-testid"));

  // The namespaces that the frame knows, and those of them that the filter selects, with what the host answers from
  // them.
  function selectAmong(known: string[], namespaces: string[]) {
    runInAction(() => {
      host.context.allNamespaces = known;
      host.context.contextNamespaces = namespaces;
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (asked) => known.length > 1 && known.every((namespace) => asked.includes(namespace));
    });
  }

  // The namespaces that each store of the page was asked, load by load, for the stores that were asked any.
  const askedOf = (stores: Stores) =>
    Object.fromEntries(
      (Object.values(stores) as FakeStore[])
        .filter((store) => store.loadAll.mock.calls.length > 0)
        .map((store) => [store.api.kind, store.loadAll.mock.calls.map(([options]) => options?.namespaces)]),
    );

  it("reads every namespace over the whole cluster in the place of those of the filter, once the kinds of pool that the claims name take the page past it, with no word of it, and lists, opens and counts among the addresses with no claim nothing of a namespace that the filter does not select", async () => {
    const stores = serving();
    // Four kinds in 40 namespaces are 160 watches, and six 240.
    const filter = [NAMESPACE, ...more(39)];
    const known = [...filter, NO_STATUS, "default"];
    const details = paramOf();
    const rows = () => screen.getAllByTestId("host-row").map((row) => row.innerHTML);
    const left = hostObject({
      apiVersion: `${IPAM}/v1beta2`,
      kind: "IPAddress",
      metadata: { name: "left", namespace: NO_STATUS },
      spec: { address: "10.30.0.1", prefix: 24, claimRef: { name: "gone" } },
    });

    hold(stores, [STATE, "no-status"]);
    stores.addresses.set([...stores.addresses.items, left]);
    selectAmong(known, [NAMESPACE]);
    render(pageOf());
    await loadEvery([NAMESPACE]);
    await loadEvery([NAMESPACE]);

    const alone = [rows(), notice(), entries()];

    expect(notice()).toBe("2 addresses with no claim");
    cleanup();
    for (const store of Object.values(stores) as FakeStore[]) store.loadAll.mockClear();
    selectAmong(known, filter);
    render(pageOf(details));
    await loadEvery(filter);
    // The kinds of pool joined, and the layout mounted again, which loads every store anew.
    await loadEvery(filter);

    expect(askedOf(stores)).toEqual({
      IPAddressClaim: [filter, known],
      Cluster: [filter, known],
      IPAddress: [filter, known],
      Machine: [filter, known],
      AddressPool: [known],
      PrefixPool: [known],
    });
    // The stores of the page hold a claim and an address with none of the other namespace, and the page shows neither.
    expect(stores.claims.items).toHaveLength(ORDER.length + 1);
    expect([rows(), notice(), entries()]).toEqual(alone);
    expect(header()).toContain(`${ORDER.length} items`);
    expect(noticeIds()).toEqual([]);

    // The details of one of them read it with stores of their own, and the list and the notice stay as they are.
    serveOwn(["no-status"]);
    await act(async () => details.set(`${NO_STATUS}/${NO_STATUS}`));
    expect(title()).toBe(`IPAddressClaim: ${NO_STATUS}`);
    expect(screen.getByTestId("capi-ip-address-claim-section-place")).toBeDefined();
    expect([rows(), notice(), entries()]).toEqual(alone);
  });

  it("reads no kind of pool that the claims of a namespace outside the filter alone name, though the store of the page holds them", async () => {
    const stores = serving();
    // Four kinds in 51 namespaces are 204 watches.
    const filter = [NO_STATUS, ...more(50)];
    const known = [...filter, NAMESPACE, "default"];

    hold(stores, [STATE, "no-status"]);
    selectAmong(known, filter);
    render(pageOf());
    await loadEvery(filter);
    await loadEvery(filter);

    expect(stores.claims.items).toHaveLength(ORDER.length + 1);
    expect(kindsRead()).toEqual(EVERY_KIND.filter((kind) => kind !== "PrefixPool"));
    expect(askedOf(stores)).not.toHaveProperty("PrefixPool");
    // Each of them every namespace, in every load, which is what brings the one outside the filter into the stores.
    for (const asked of Object.values(askedOf(stores)).flat()) expect(asked).toEqual(known);
    expect(rowNames()).toEqual([NO_STATUS]);
    expect(entries()).toEqual([`10.0.0.10/24: claim ${NO_STATUS} does not own it`]);
  });

  it("follows, in 60 namespaces read one by one, the kinds that fit, the IPAddressClaims first, and names the others over the list, whose rows stay, and so do the addresses with no claim", async () => {
    const stores = serving();
    const filter = [NAMESPACE, ...more(59)];

    hold(stores, [STATE]);
    selectAmong([...filter, "default"], filter);
    // A user who may not watch every resource of the core group, for whom the host reads what the filter selects.
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(filter);
    await loadEvery(filter);
    for (const adapter of adaptersOf(lastLayout())) adapter.subscribe({ abortController: new AbortController() });

    for (const asked of Object.values(askedOf(stores)).flat()) expect(asked).toEqual(filter);
    expect(rowNames()).toHaveLength(ORDER.length);
    expect(notice()).toBe("2 addresses with no claim");
    // The read of the providers, which the host does not follow for that user either, has a notice of its own.
    expect(noticeIds()).toEqual(["capi-notice-kinds-not-followed", "capi-notice-providers-not-followed"]);
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toBe(
      "The Machines, the AddressPool objects and the PrefixPool objects were read once, at 2026-01-01T00:00:00.000Z, and are not followed" +
        "A change of them reaches this page when the namespace filter changes or the page opens again." +
        "Freelens watches each kind in each namespace selected: 6 kinds in 60 namespaces take more watches than one page may hold open." +
        "Select 33 namespaces or fewer to have every kind followed.",
    );
    expect(
      (Object.values(stores) as FakeStore[])
        .filter((store) => store.subscribe.mock.calls.length > 0)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual(["Cluster", "IPAddress", "IPAddressClaim"]);
  });
});

// What the details show, each section by its test id.
const sections = (view: string) =>
  [...screen.getByTestId(view).querySelectorAll("[data-testid*='-section-']")].map((section) =>
    section.getAttribute("data-testid"),
  );

const addressButton = (name: string) => within(rowOf(name)).getByTestId("capi-ip-address-claim-address-link");

function entryOf(name: string): HTMLButtonElement {
  const found = document.querySelector<HTMLButtonElement>(
    `[data-testid="capi-unclaimed-addresses-entry"] [data-capi-ip-address="address/${NAMESPACE}/${name}"]`,
  );

  if (found === null) throw new Error(`No entry ${name}`);
  return found;
}

function close() {
  fireEvent.click(screen.getByTestId("capi-ip-address-claim-details-close"));
}

describe("the details over the list (SPEC-0015, P1, P7, P13; SPEC-0004, P6, P13, P15)", () => {
  it("open from the name of a row, a button, by the address of the claim, with the metadata of the host, the sections of the claim and the events, and close on their icon", async () => {
    const { details } = await opened();
    const name = nameOf(CLAIM("exhausted"));

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    fireEvent.click(name);

    expect(details.set.mock.calls).toEqual([[CLAIM("exhausted")]]);
    expect(title()).toBe("IPAddressClaim: exhausted");
    expect(sections("capi-ip-address-claim-details-view")).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-ip-address-claim-section-place",
      "capi-ip-address-claim-section-pool",
      "capi-ip-address-claim-section-address",
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
    expect(screen.getByTestId("capi-details-section-status").textContent).toContain(
      "No free address in AddressPool ready",
    );

    close();

    expect(details.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-ip-address-claim-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(CLAIM("exhausted")));
  });

  it("open on a click on a row", async () => {
    const { details } = await opened();

    fireEvent.click(rowOf("waiting"));

    expect(details.get()).toBe(CLAIM("waiting"));
    expect(title()).toBe("IPAddressClaim: waiting");
  });

  it("open those of the IPAddress, and not those of the claim, from the Address of a row, a button, which a claim with no address read has not, and give it the focus back", async () => {
    const { details } = await opened();
    const button = addressButton("no-condition") as HTMLButtonElement;

    expect(button.tagName).toBe("BUTTON");
    expect(button.type).toBe("button");
    expect(button.textContent).toBe("10.10.0.12/24");
    expect(within(rowOf("waiting")).queryByTestId("capi-ip-address-claim-address-link")).toBeNull();
    fireEvent.click(button);

    expect(details.set.mock.calls).toEqual([[`address/${NAMESPACE}/no-condition`]]);
    expect(title()).toBe("IPAddress: no-condition");
    expect(sections("capi-ip-address-details-view")).toEqual([
      "capi-details-section-metadata",
      "capi-ip-address-section-place",
      "capi-ip-address-section-address",
      "capi-details-section-events",
    ]);

    close();

    // The name of the claim, of the same name, is not what opened them.
    expect(document.activeElement).toBe(addressButton("no-condition"));
  });

  it("give the focus back to the entry of the notice that opened them", async () => {
    await opened();

    fireEvent.click(entryOf("other"));
    expect(title()).toBe("IPAddress: other");
    close();

    expect(document.activeElement).toBe(entryOf("other"));
  });

  it("link the owner of a claim to the details of the host, by the definition of its kind, which the page gives", async () => {
    await opened({
      details: CLAIM("fulfilled"),
      change: () => {
        host.crdStore.items = [...host.crdStore.items, ...DEV_DEFINITIONS];
      },
    });

    const owner = screen.getByTestId("capi-ip-address-claim-section-place").querySelector("a");

    expect(owner?.textContent).toBe(`DevMachine ${MACHINE}`);
    expect(decodeURIComponent(owner?.getAttribute("href") ?? "")).toBe(
      `?kube-details=/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}/devmachines/${MACHINE}`,
    );
  });

  it("go from a claim to its address, to the claim that this names and to its Machine, the first two through the parameter of the page, which keeps the filter by Cluster, and the third on the page of the Machines", async () => {
    const { details, cluster } = await opened({ details: CLAIM("fulfilled"), cluster: `${NAMESPACE}/${CLUSTER}` });

    fireEvent.click(within(screen.getByTestId("capi-ip-address-claim-address-object")).getByRole("button"));
    expect(title()).toBe("IPAddress: fulfilled");
    fireEvent.click(within(screen.getByTestId("capi-ip-address-place-claim")).getByRole("button"));
    expect(title()).toBe("IPAddressClaim: fulfilled");
    expect(details.set.mock.calls).toEqual([[`address/${NAMESPACE}/fulfilled`], [CLAIM("fulfilled")]]);
    expect(cluster.get()).toBe(`${NAMESPACE}/${CLUSTER}`);
    expect(host.navigateExtension).not.toHaveBeenCalled();

    fireEvent.click(within(screen.getByTestId("capi-ip-address-claim-place-machine")).getByRole("button"));
    expect(host.navigateExtension.mock.calls).toEqual([["machines", { details: `${NAMESPACE}/${MACHINE}` }]]);
  });

  it.each([
    [
      "capi-details-invalid",
      "address/orphan/of/four",
      'The address names no IPAddressClaim and no IPAddress: the value of details is "address/orphan/of/four", which is neither <namespace>/<name> nor address/<namespace>/<name>.',
    ],
    [
      "capi-details-not-found",
      CLAIM("another"),
      `No IPAddressClaim ${NAMESPACE}/another is in the namespace ${NAMESPACE}, which was read.`,
    ],
    [
      "capi-details-not-found",
      `address/${NAMESPACE}/another`,
      `No IPAddress ${NAMESPACE}/another is in the namespace ${NAMESPACE}, which was read.`,
    ],
  ])("say %s of the value %s, which opens nothing", async (id, address, words) => {
    await opened({ details: address });

    expect(screen.getByTestId(id).textContent).toBe(words);
  });

  it("read a claim and an address of a namespace that the filter does not select with stores of their own, and build none for one of the page", async () => {
    const { details } = await opened({ details: CLAIM("fulfilled") });
    // The stores that the details built, but for those of the events of their object (SPEC-0017, P3).
    const built = () =>
      host.builtStores.map((store) => (store as FakeStore).api.apiBase).filter((base) => base.includes(IPAM)).length;
    const before = built();

    act(() => details.set(`address/${NAMESPACE}/fulfilled`));
    expect(built()).toBe(before);

    serveOwn(["no-status"]);
    await act(async () => details.set(`${NO_STATUS}/${NO_STATUS}`));
    expect(built()).toBeGreaterThan(before);
    expect(screen.getByTestId("capi-ip-address-claim-section-pool")).toBeDefined();

    await act(async () => details.set(`address/${NO_STATUS}/${NO_STATUS}`));
    expect(title()).toBe(`IPAddress: ${NO_STATUS}`);
    expect(screen.getByTestId("capi-ip-address-address-text").textContent).toBe("10.0.0.10/24");
  });

  it("keep what they showed of a claim that is not there any more, and say so", async () => {
    const { stores } = await opened({ details: CLAIM("exhausted") });

    act(() => stores.claims.set(stores.claims.items.filter((claim) => claim.getName() !== "exhausted")));

    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Unhealthy");
  });
});

describe("the reads that the page publishes (SPEC-0015, What the views read; SPEC-0004, P31)", () => {
  it("are those of its stores, the claims and the addresses of the namespaces that the filter selects, while it is mounted, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();
    await opened();

    const source = mountedPageSource();

    if (!(source instanceof IPAddressPageSource)) throw new Error("No reads of the page");

    const named = (items: readonly { readonly metadata: { readonly name: string } }[]) =>
      items.map(({ metadata }) => metadata.name).sort();

    expect(named(source.ipAddressClaims().items)).toEqual([...ORDER].sort());
    expect(named(source.ipAddresses().items)).toEqual(["fulfilled", "fulfilled-v6", "no-condition", "orphan", "other"]);
    expect(named(source.clusters().items)).toEqual([CLUSTER]);
    expect(source.kinds().map(({ kind }) => kind)).toEqual(EVERY_KIND);
    expect([...source.providerObjects()]).toEqual([]);

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });
});

describe("a claim of the list by its object", () => {
  it("is searched and sorted by its row, never by a field that the page reads of its own", async () => {
    await opened();

    expect(lastLayout().sortingCallbacks.pool(claimOf("fulfilled-v6"))).toEqual(["PrefixPool", "unreported"]);
    expect(lastLayout().sortingCallbacks.namespace(claimOf("fulfilled-v6"))).toBe(NAMESPACE);
  });
});
