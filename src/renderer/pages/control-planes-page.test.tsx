// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_DEFINITIONS,
  definition,
  FakeStore,
  hostObject,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  OLDER_KUBEADM_CONTROL_PLANES_API,
  OTHER_CONTROL_PLANE_API,
  OTHER_CONTROL_PLANE_DEFINITION,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  TREE_APIS,
} from "../../../test/host-stores";
import { withoutProvidersRead } from "../../../test/provider-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { ControlPlanePanel } from "../details/control-plane-details-drawer";
import { mountedPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { COLUMNS, ControlPlanePageSource, ControlPlanesPage, TABLE_ID } from "./control-planes-page";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";
import type { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";

// The cases of SPEC-0011, "Tests", "Unit", `control-planes-page.test.tsx`, the part of the first pull request: the
// Clusters as the store of the layout and the control planes of every provider as its rows (P1), in the default order
// of P9; the reads through the adapters of the page, with no KubeadmConfig, none of its templates and no
// KubeadmControlPlaneTemplate among them (P13); the cells (P2, P8, P9); the four cases of SPEC-0004, P20, told from the
// Clusters, with the notice of the KubeadmControlPlanes at an older version alone; the states that are not the happy
// one, each refusal with its permission; the budget of the watches of a page (SPEC-0004, P19); the read of the
// providers; the details that the address of P7 opens, those of a KubeadmControlPlane with its sections, which
// `control-plane-details.test.tsx` checks, with the states of an address that opens none, with their focus (SPEC-0004,
// P6, P13, P15) and the events that they end with (SPEC-0017, P1); the templates of the infrastructure machines, which
// the page reads for those sections, the part of the third pull request; and what the page reads of the Machines and of
// the MachineHealthChecks for the Members (P10), whose count and names open the page of the Machines (P11), the part of
// the fourth, and for the Rollout, the Remediation and the Certificates (P12), that of the fifth; the details of a
// KubeadmControlPlane over stores of their own, for a namespace that the page does not read or a kind that it does not
// follow, and the reads that the page publishes, with the panel over them (P15), those of the sixth; and the details of
// a KubeadmControlPlaneTemplate, which the page opens by its address and which read that one template by one `get`
// (P13, P15), that of the eighth, whose states are the cases of `control-plane-template-details-drawer.test.tsx`; and the
// details of a control plane of another provider (P14), whose sections `other-control-plane-details.test.tsx` checks, over
// the reads of the page and over stores of their own, with the tenant of a KamajiControlPlane (SPEC-0028, P16), and the
// filter by Cluster with its chip (P2), those of the seventh.
// The layout of the stub records its props and renders the parts where the host calls back into the page; the
// subscription is the host's, which the stub does not run: the test drives the loads through the adapters, as the host
// would. The rows of every set of the fixtures are checked in `control-plane-cells.test.ts`, where a set with no line
// fails with the line to check: the cases here take the sets that they name.

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isReady: boolean;
  isSelectable: boolean;
  hasDetailsView?: boolean;
  onDetails?: (plane: HostObject) => void;
  renderItemMenu: unknown;
  addRemoveButtons: { onRemove?: unknown };
  subscribeStores?: boolean;
  tableId: string;
  resourceName?: string;
  renderHeaderTitle: string;
  searchFilters: ((plane: HostObject) => unknown[])[];
  sortingCallbacks: Record<string, (plane: HostObject) => unknown>;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string }; noItems?: unknown };
  customizeHeader?: unknown;
};

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

const layout = Renderer.Component.KubeObjectListLayout;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const GROUP = "controlplane.cluster.x-k8s.io";
const HEALTHY = "freelens-capi-healthy";
const KUBEADM_PLANE = "freelens-capi-healthy-d2lgq";
// The namespace of kamaji-healthy, its Cluster and its control plane have one name.
const KAMAJI = "freelens-capi-kamaji-healthy";
const KUBEADM_ADDRESS = `${GROUP}/KubeadmControlPlane/${HEALTHY}/${KUBEADM_PLANE}`;
const KAMAJI_ADDRESS = `${GROUP}/KamajiControlPlane/${KAMAJI}/${KAMAJI}`;
// The two sets that most cases read, one control plane of each provider.
const BOTH = ["healthy", "kamaji-healthy"];
const EVERY_DEFINITION = [...DEFINITIONS, KAMAJI_CONTROL_PLANES];
const LABEL = "cluster.x-k8s.io/cluster-name";
// The kind of the infrastructure templates that the KubeadmControlPlanes of the fixtures name.
const TEMPLATE_KIND = "DevMachineTemplate";

// The API of the KubeadmControlPlaneTemplates as the host registers it. Its `get` answers with the template of healthy,
// under the name and in the namespace asked, unless the case gives another answer.
function templatesApi(answer?: () => Promise<unknown>) {
  const [template] = objectsOf(["healthy"], "KubeadmControlPlaneTemplate");
  const get = vi.fn(async ({ name, namespace }: { name: string; namespace: string }) =>
    answer === undefined
      ? hostObject({ ...template, metadata: { ...template.metadata, uid: `uid-of-${name}`, name, namespace } })
      : answer(),
  );

  return {
    kind: "KubeadmControlPlaneTemplate",
    apiVersionWithGroup: `${GROUP}/v1beta2`,
    apiBase: `/apis/${GROUP}/v1beta2/kubeadmcontrolplanetemplates`,
    apiResource: "kubeadmcontrolplanetemplates",
    isNamespaced: true,
    get,
    list: vi.fn(),
    watch: vi.fn(),
  };
}

const templateAddress = (name: string, namespace = HEALTHY) =>
  `${GROUP}/KubeadmControlPlaneTemplate/${namespace}/${name}`;

// The parameter of the page as the host gives it, with its writes recorded.
function detailsParam(initial = "") {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: vi.fn((next: string) => runInAction(() => value.set(next))),
    clear: vi.fn(() => runInAction(() => value.set(""))),
  };
}

function pageOf(param = detailsParam(), cluster = detailsParam()) {
  return (
    <ControlPlanesPage
      params={{
        cluster: cluster as unknown as Extensions.Navigation.PageParam<string>,
        details: param as unknown as Extensions.Navigation.PageParam<string>,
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

function kindsOf(props: LayoutProps): string[] {
  return adaptersOf(props).map((adapter) => adapter.api.kind);
}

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

// The namespaces that the frame knows, and those of them that the filter selects, with what the host answers from them.
function selectAmong(known: string[], namespaces: string[]) {
  runInAction(() => {
    host.context.allNamespaces = known;
    host.context.contextNamespaces = namespaces;
    host.context.hasSelectedAll = false;
    host.context.isLoadingAll = (asked) => known.length > 1 && known.every((namespace) => asked.includes(namespace));
  });
}

// Namespaces that a filter selects beside those that hold the objects of a case, and that hold none.
const more = (count: number) => Array.from({ length: count }, (_, index) => `more-${index + 1}`);

type Stores = Partial<Record<ApiName, FakeStore>> & {
  kamajiControlPlanes: FakeStore;
  devMachineTemplates?: FakeStore;
};

// The host of a cluster that serves Cluster API and the control planes of the Kamaji provider; without the names of the
// kinds that a case leaves out.
function serving(definitions = EVERY_DEFINITION, without: ApiName[] = []): Stores {
  const names = (Object.keys(APIS) as ApiName[]).filter((name) => !without.includes(name));
  const stores = serve(names, definitions);
  const kamajiControlPlanes = new FakeStore(TREE_APIS.kamajiControlPlanes);

  host.registerApi(TREE_APIS.kamajiControlPlanes, kamajiControlPlanes);
  return { ...stores, kamajiControlPlanes };
}

// The host of that cluster with the infrastructure templates of the development provider too, which the
// KubeadmControlPlanes of the fixtures name, those of the states in their store.
function servingTemplates(states: string[]): Stores & { devMachineTemplates: FakeStore } {
  const stores = serving([...EVERY_DEFINITION, ...DEV_DEFINITIONS]);
  const devMachineTemplates = new FakeStore(TREE_APIS.devMachineTemplates);

  host.registerApi(TREE_APIS.devMachineTemplates, devMachineTemplates);
  devMachineTemplates.set(objectsOf(states, TEMPLATE_KIND));
  return { ...stores, devMachineTemplates };
}

type Fields = Record<string, unknown>;

function objectsOf(states: string[], kind: string, change: (object: Fields) => Fields = (object) => object) {
  return ofKind<KubeObject>(
    states.flatMap((state) => fixtureSet(state)),
    kind,
  ).map((object) => hostObject(change(object as unknown as Fields)));
}

// The objects of a state of the fixtures in the stores of the host, as it holds them.
function hold(stores: Stores, states: string[]) {
  const kinds: Record<string, ApiName> = {
    Cluster: "clusters",
    KubeadmControlPlane: "kubeadmControlPlanes",
    Machine: "machines",
    MachineHealthCheck: "healthChecks",
  };

  for (const [kind, name] of Object.entries(kinds)) stores[name]?.set(objectsOf(states, kind));
  stores.kamajiControlPlanes.set(objectsOf(states, "KamajiControlPlane"));
}

// A change of the fields of an object, over those that it has.
const withFields = (object: Fields, part: "metadata" | "spec", fields: Fields): Fields => ({
  ...object,
  [part]: { ...(object[part] as Fields), ...fields },
});

const refusal = (resource: string, namespace: string, group = "cluster.x-k8s.io") =>
  new Error(`Failed to load the ${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.${group} is forbidden: cannot list resource "${resource}" in the namespace "${namespace}"`,
    },
  });

// The page with the control planes of the states read, every store loaded, the store of the control planes of the other
// provider after the Clusters that name its kind.
async function opened(value = "", states = BOTH, filter = "") {
  const namespaces = states.map((state) => `freelens-capi-${state}`);
  const stores = serving();
  const param = detailsParam(value);
  const cluster = detailsParam(filter);

  hold(stores, states);
  select(namespaces);
  render(pageOf(param, cluster));
  await loadEvery(namespaces);
  await loadEvery(namespaces, ["KamajiControlPlane"]);
  return { stores, param, cluster, namespaces };
}

// The test ids of the sections of the details, in their order.
function sectionsShown(): (string | null)[] {
  return [...screen.getByTestId("capi-control-plane-details-view").querySelectorAll("[data-testid*='-section-']")].map(
    (section) => section.getAttribute("data-testid"),
  );
}

// The events of the control plane, which the details read as they open, come last (SPEC-0017, P1, P2).
const KUBEADM_SECTIONS = [
  "capi-details-section-metadata",
  "capi-details-section-status",
  "capi-control-plane-section-place",
  "capi-control-plane-section-replicas",
  "capi-control-plane-section-members",
  "capi-control-plane-section-rollout",
  "capi-control-plane-section-remediation",
  "capi-control-plane-section-versions",
  "capi-control-plane-section-certificates",
  "capi-control-plane-section-template",
  "capi-details-section-conditions",
  "capi-details-section-events",
];

// Those of a control plane of another provider with no `spec.machineTemplate`, as every one of the fixtures (P14).
const OTHER_SECTIONS = [
  "capi-details-section-metadata",
  "capi-details-section-status",
  "capi-control-plane-section-place",
  "capi-control-plane-section-replicas",
  "capi-control-plane-section-versions",
  "capi-control-plane-section-contract",
  "capi-details-section-conditions",
  "capi-details-section-events",
];

// The words of a section of one that is not there any more, or whose Cluster is not: its button Scale is off, and says
// which of the two went (SPEC-0018, P4).
const withScaleOff = (gone: "KamajiControlPlane" | "Cluster") => (words: string | null) =>
  words?.replace(/(?<= )Scale/, `ScaleThe ${gone} is not there any more.`) ?? null;

// The kinds that the details of a KamajiControlPlane read through stores of their own (P15), sorted.
const OTHER_KINDS = ["Cluster", "KamajiControlPlane", "Machine", "MachineHealthCheck"];

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-control-plane-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-control-plane-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

// The text of a cell of a row, and that of its tooltip, by the end of its test id.
const cellOf = (name: string, cell: string) =>
  within(rowOf(name)).getByTestId(`capi-control-plane-${cell}`).textContent ?? "";
const tooltipOf = (name: string, cell: string) => cellOf(name, `${cell}-tooltip`);

// The lines of the tooltip of a cell, each in an element of its own.
function linesOf(name: string, cell: string): (string | null)[] {
  const [box] = within(rowOf(name)).getByTestId(`capi-control-plane-${cell}-tooltip`).children;

  return [...box.children].map((line) => line.textContent);
}

// The object of a row, by its name.
function planeOf(name: string): HostObject {
  const found = lastLayout().items.find((plane) => plane.getName() === name);

  if (found === undefined) throw new Error(`No control plane ${name}`);
  return found;
}

// An event about a control plane, in its namespace, whose message is its name unless the case gives another.
const eventOf = (plane: HostObject, name: string, fields: Fields = {}) => ({
  apiVersion: "v1",
  kind: "Event",
  metadata: { name, namespace: plane.getNs(), uid: `uid-of-${name}` },
  involvedObject: { kind: plane.kind, name: plane.getName(), uid: plane.getId() },
  type: "Normal",
  reason: "Refused",
  message: name,
  ...fields,
});

// The objects of some states in the cluster, for the stores that the details build of their own.
function holdInCluster(states: string[]) {
  for (const api of [
    ...Object.values(APIS),
    TREE_APIS.devMachineTemplates,
    TREE_APIS.kamajiControlPlanes,
    TENANT_API,
  ]) {
    host.cluster.set(api.apiBase, { items: objectsOf(states, api.kind), failures: [] });
  }
}

interface OwnStore {
  readonly api: { readonly kind?: string; readonly apiBase: string };
  readonly loadAll: ReturnType<typeof vi.fn>;
  readonly subscribe: ReturnType<typeof vi.fn>;
}

// The stores that the details built of their own in this case, that of the events left out, which the details have in
// every place; and their kinds.
let builtBefore = 0;
const ownStores = () =>
  (withoutProvidersRead(host.builtStores.slice(builtBefore)) as OwnStore[]).filter(
    ({ api }) => api.apiBase !== "/api/v1/events",
  );
const ownKinds = () => ownStores().map(({ api }) => api.kind);

async function settle() {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
}

// The page over the sets of both providers, in a cluster that serves the templates of the infrastructure machines and
// holds the objects of other states too, in namespaces that the filter does not select.
async function openedBeside(value: string, beside: string[]) {
  const stores = servingTemplates(BOTH);
  const param = detailsParam(value);

  hold(stores, BOTH);
  holdInCluster(beside);
  select([HEALTHY, KAMAJI]);
  render(pageOf(param));
  await loadEvery([HEALTHY, KAMAJI]);
  await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane", TEMPLATE_KIND]);
  return { stores, param };
}

// The details of the control plane of an address, opened by it, once the read of its events has answered.
async function openWithEvents(param: ReturnType<typeof detailsParam>, address: string, events: Fields[]) {
  host.cluster.set("/api/v1/events", { items: events, failures: [] });
  act(() => param.set(address));
  await settled();
}

// The end of what the details read by themselves as they open.
async function settled() {
  for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
}

const eventMessages = () => screen.getAllByTestId("capi-event-message").map((message) => message.textContent);

function nameOf(address: string): HTMLButtonElement {
  const found = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-control-plane]")].find(
    (button) => button.dataset.capiControlPlane === address,
  );

  if (found === undefined) throw new Error(`No name ${address}`);
  return found;
}

function title(): string | null {
  return within(screen.getByTestId("capi-control-plane-details")).getByTestId("host-drawer-title").textContent;
}

beforeEach(() => {
  host.reset();
  builtBefore = host.builtStores.length;
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the list layout of the page (SPEC-0011, The page and its sidebar entry, The list; SPEC-0004, P5, P19)", () => {
  it("gets no selection, no menu of the host but an empty cell of the menu in each row, no remove button, the details of the extension on a click, the id of its list, its own name for the words of the search of the host, and the Cluster column as its default sort (P1, P9)", async () => {
    await opened();

    const props = lastLayout();
    const [row] = screen.getAllByTestId("host-row");

    expect(props.tableId).toBe(TABLE_ID);
    expect(props.tableId).toBe("clusterApiControlPlanesTable");
    expect(props.renderHeaderTitle).toBe("Control Planes");
    // The host words its search from the kind of the store, here that of the Clusters, for a layout with no name.
    expect(props.resourceName).toBe("Control Planes");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu).toBeTypeOf("function");
    expect((props.renderItemMenu as (item: HostObject) => unknown)(props.items[0])).toBeNull();
    expect(within(row).getByTestId("host-row-menu").childNodes).toHaveLength(0);
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(screen.queryByTestId("host-remove")).toBeNull();
    expect(props.hasDetailsView).toBeUndefined();
    expect(props.onDetails).toBeTypeOf("function");
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "cluster", orderBy: "asc" });
    expect(props.subscribeStores).toBeUndefined();
  });

  it("gets a title for each column in a flat badge of the host, the eleven columns of the spec in their order (SPEC-0004, P7)", () => {
    const titles = [
      "Name",
      "Namespace",
      "Cluster",
      "Kind",
      "Replicas",
      "Version",
      "Initialized",
      "Activity",
      "Condition",
      "Status",
      "Age",
    ];

    expect(COLUMNS.map(({ id }) => id)).toEqual(titles.map((text) => text.toLowerCase()));
    expect(COLUMNS.map(({ sortBy }) => sortBy)).toEqual(titles.map((text) => text.toLowerCase()));
    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((text) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-control-planes-head", children: text },
      ]),
    );
  });

  it("gets the adapter of the Clusters as its store, and those of the KubeadmControlPlanes, of each kind of another provider that the Clusters read name, of the Machines and of the MachineHealthChecks as its dependent stores, each store once, and loads nothing itself (P1, The reads)", async () => {
    const stores = serving();

    hold(stores, ["healthy", "kamaji-healthy", "kamaji-paused"]);
    select([HEALTHY, KAMAJI, "freelens-capi-kamaji-paused"]);
    render(pageOf());
    // The page loads and subscribes nothing itself: the layout does, through the host (SPEC-0004, P19).
    for (const store of Object.values(stores)) {
      expect(store?.loadAll).not.toHaveBeenCalled();
      expect(store?.subscribe).not.toHaveBeenCalled();
    }
    // No kind of another provider before a Cluster is read: the Clusters name them.
    expect(lastLayout().store.api.kind).toBe("Cluster");
    expect(kindsOf(lastLayout())).toEqual(["Cluster", "KubeadmControlPlane", "Machine", "MachineHealthCheck"]);

    await loadEvery([HEALTHY, KAMAJI, "freelens-capi-kamaji-paused"]);

    // The Clusters of kamaji-healthy and of kamaji-paused name one kind, one store.
    expect(kindsOf(lastLayout())).toEqual([
      "Cluster",
      "KubeadmControlPlane",
      "KamajiControlPlane",
      "Machine",
      "MachineHealthCheck",
    ]);
    expect(lastLayout().dependentStores.map(({ api }) => api.apiBase)).toContain(
      "/apis/controlplane.cluster.x-k8s.io/v1alpha2/kamajicontrolplanes",
    );
    expect(new Set(adaptersOf(lastLayout())).size).toBe(5);
    // The definition of the KubeadmControlPlanes is never asked for, whatever the store of definitions holds.
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  // The host of a cluster that serves the kinds of Cluster API that no page lists too, each with its definition.
  function servingUnread() {
    const labels = { "cluster.x-k8s.io/v1beta2": "v1beta2" };
    const templates = templatesApi();
    const stores = serving([
      ...EVERY_DEFINITION,
      definition("kubeadmconfigs.bootstrap.cluster.x-k8s.io", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", labels),
      definition(
        "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
        "bootstrap.cluster.x-k8s.io",
        "KubeadmConfigTemplate",
        labels,
      ),
      definition(`kubeadmcontrolplanetemplates.${GROUP}`, GROUP, "KubeadmControlPlaneTemplate", labels),
    ]);
    const unread = [TREE_APIS.kubeadmConfigs, TREE_APIS.kubeadmConfigTemplates, templates].map((api) => {
      const store = new FakeStore(api);

      host.registerApi(api, store);
      return store;
    });

    return { stores, unread, templates };
  }

  async function expectUnread(unread: readonly FakeStore[], address: string) {
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(address)));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
    expect(kindsOf(lastLayout())).toEqual([
      "Cluster",
      "KubeadmControlPlane",
      "KamajiControlPlane",
      "Machine",
      "MachineHealthCheck",
    ]);
    for (const store of unread) {
      expect(store.loadAll).not.toHaveBeenCalled();
      expect(store.subscribe).not.toHaveBeenCalled();
    }
    expect(host.crdGet).not.toHaveBeenCalled();
  }

  // The stores of BOTH, with the Cluster of healthy naming an object of a kind of Cluster API that is no control plane.
  function holdNaming(stores: Stores, apiGroup: string, kind: string) {
    hold(stores, BOTH);
    stores.clusters?.set([
      ...objectsOf(["healthy"], "Cluster", (object) =>
        withFields(object, "spec", { controlPlaneRef: { apiGroup, kind, name: "some-name" } }),
      ),
      ...objectsOf(["kamaji-healthy"], "Cluster"),
    ]);
  }

  it.each([
    ["that no Cluster names", (stores: Stores) => hold(stores, BOTH)],
    [
      "that a Cluster names as its control plane",
      (stores: Stores) => holdNaming(stores, GROUP, "KubeadmControlPlaneTemplate"),
    ],
  ])(
    "gets no store of a KubeadmConfig, of a KubeadmConfigTemplate or of a KubeadmControlPlaneTemplate, with each served and defined, and opens the details of a template %s, by one get of that template and no list, no watch (P13, P15, Safety)",
    async (_name, holdStores) => {
      const { stores, unread, templates } = servingUnread();

      holdStores(stores);
      await expectUnread(unread, templateAddress("some-name"));

      expect(title()).toBe("KubeadmControlPlaneTemplate: some-name");
      expect(
        within(screen.getByTestId("capi-control-plane-details")).getByTestId("capi-template-details-view"),
      ).toBeDefined();
      expect(screen.queryByTestId("capi-details-no-control-plane")).toBeNull();
      expect(templates.get.mock.calls).toEqual([[{ name: "some-name", namespace: HEALTHY }]]);
      expect(templates.list).not.toHaveBeenCalled();
      expect(templates.watch).not.toHaveBeenCalled();
    },
  );

  it("reads no KubeadmControlPlaneTemplate while the details of none are open", async () => {
    const { stores, unread, templates } = servingUnread();

    hold(stores, BOTH);
    await expectUnread(unread, KUBEADM_ADDRESS);

    expect(templates.get).not.toHaveBeenCalled();
  });

  it("gets no store of a KubeadmConfig that a Cluster names as its control plane, and says in the details that it is none (P13, Safety)", async () => {
    const { stores, unread } = servingUnread();

    holdNaming(stores, "bootstrap.cluster.x-k8s.io", "KubeadmConfig");
    await expectUnread(unread, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${HEALTHY}/some-name`);

    expect(screen.getByTestId("capi-details-no-control-plane").textContent).toBe(
      `The address names no control plane: a Cluster of the namespace ${HEALTHY} names KubeadmConfig some-name as its control plane, but a KubeadmConfig is none, so the page does not read it.`,
    );
  });

  it("sends the GET of the definition of the kind of another provider by its name, from an effect, when the store of definitions fails after the page mounted, and none for the KubeadmControlPlanes (SPEC-0004, P3)", async () => {
    await opened();
    host.crdGet.mockResolvedValue(KAMAJI_CONTROL_PLANES);

    expect(host.crdGet).not.toHaveBeenCalled();

    await act(async () => {
      runInAction(() => {
        host.crdStore.items = [];
        host.crdStore.failedLoading = true;
      });
    });

    expect(host.crdGet.mock.calls).toEqual([["kamajicontrolplanes.controlplane.cluster.x-k8s.io"]]);
  });

  it("drops the store of a kind that no Cluster names any more, with what it loaded, and reads it anew when one names it again (SPEC-0004, P19)", async () => {
    const { stores, namespaces } = await opened();

    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);

    act(() => stores.clusters?.set(objectsOf(["healthy"], "Cluster")));

    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(kindsOf(lastLayout())).not.toContain("KamajiControlPlane");

    act(() => stores.clusters?.set(objectsOf(BOTH, "Cluster")));

    // The objects that nothing watched meanwhile wait for the next load of the store.
    expect(kindsOf(lastLayout())).toContain("KamajiControlPlane");
    expect(rowNames()).toEqual([KUBEADM_PLANE]);

    await loadEvery(namespaces, ["KamajiControlPlane"]);

    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
  });

  it("searches the fields that getSearchFields() of the host gives and the words that the columns show (P9)", async () => {
    await opened();

    const props = lastLayout();
    const [kubeadm, kamaji] = [KUBEADM_PLANE, KAMAJI].map(
      (name) => props.items.find((item) => item.getName() === name) as HostObject,
    );
    const wordsOf = (plane: HostObject) => props.searchFilters.flatMap((filter) => filter(plane));

    expect(props.searchFilters).toHaveLength(2);
    expect(wordsOf(kubeadm)).toEqual(expect.arrayContaining(kubeadm.getSearchFields()));
    expect(wordsOf(kubeadm)).toEqual(
      expect.arrayContaining([
        HEALTHY,
        "KubeadmControlPlane",
        GROUP,
        "v1.37.0",
        "Initialized: Yes",
        "Idle",
        "Healthy",
        "Available",
        "set by the topology of its Cluster",
      ]),
    );
    expect(wordsOf(kamaji)).toEqual(
      expect.arrayContaining(["KamajiControlPlane", "externally managed", "Unknown", "Healthy"]),
    );
  });
});

describe("the rows of the list (SPEC-0011, P1, P2, P8, P9)", () => {
  it("are every KubeadmControlPlane of the namespaces loaded and the control planes of another provider that a Cluster names, counted in the header, in the default order of the Cluster and the name", async () => {
    const stores = serving();
    const unnamed = (object: Fields) => withFields(object, "metadata", { name: "a-first", uid: undefined });

    hold(stores, BOTH);
    // One more control plane of each provider, which no Cluster names: that of kubeadm is a row, that of the other
    // provider is none (P1).
    stores.kubeadmControlPlanes?.set([
      ...objectsOf(["healthy"], "KubeadmControlPlane", unnamed),
      ...objectsOf(["healthy"], "KubeadmControlPlane"),
    ]);
    stores.kamajiControlPlanes.set([
      ...objectsOf(["kamaji-healthy"], "KamajiControlPlane", unnamed),
      ...objectsOf(["kamaji-healthy"], "KamajiControlPlane"),
    ]);
    select([HEALTHY, KAMAJI]);
    render(pageOf());
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    const { items, sortingCallbacks } = lastLayout();
    const sorted = [...items].sort((a, b) => {
      const [x, y] = [a, b].map((item) => sortingCallbacks.cluster(item) as string[]);

      for (let index = 0; index < 2; index++) if (x[index] !== y[index]) return x[index] < y[index] ? -1 : 1;
      return 0;
    });

    // The Cluster, then the name; a control plane that no Cluster read names comes last.
    expect(sorted.map((item) => [item.kind, item.getName()])).toEqual([
      ["KubeadmControlPlane", KUBEADM_PLANE],
      ["KamajiControlPlane", KAMAJI],
      ["KubeadmControlPlane", "a-first"],
    ]);
    // The header counts the rows, not the two Clusters that the store of the layout holds.
    expect(screen.getByTestId("host-header").textContent).toContain("3 items");
    expect(screen.getByTestId("host-header").textContent).not.toContain("2 items");
  });

  it("show each cell of a KubeadmControlPlane on one line with its tooltip: the Cluster as a link, the kind with its group, the counters in Machines with who sets them, the version, Initialized, and the marks of the status model", async () => {
    await opened();

    expect(within(rowOf(KUBEADM_PLANE)).getByTestId("capi-control-plane-cluster-link").textContent).toBe(HEALTHY);
    // With no tooltip the host gives the cell its own text, whole.
    expect(within(rowOf(KUBEADM_PLANE)).queryByTestId("capi-control-plane-cluster-tooltip")).toBeNull();
    expect(within(rowOf(KUBEADM_PLANE)).getByTestId("host-namespace").textContent).toBe(HEALTHY);
    expect(cellOf(KUBEADM_PLANE, "kind")).toBe("KubeadmControlPlane");
    expect(linesOf(KUBEADM_PLANE, "kind")).toEqual([`KubeadmControlPlane of ${GROUP}`]);
    expect(cellOf(KUBEADM_PLANE, "replicas")).toBe("1/1");
    expect(linesOf(KUBEADM_PLANE, "replicas")).toEqual([
      "Desired: 1 Machine, set by the topology of its Cluster",
      "Current: 1 Machine",
      "Ready: 1 Machine",
      "Available: 1 Machine",
      "Up to date: 1 Machine",
    ]);
    expect(cellOf(KUBEADM_PLANE, "version")).toBe("v1.37.0");
    expect(linesOf(KUBEADM_PLANE, "version")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 1 Machine"]);
    expect(cellOf(KUBEADM_PLANE, "initialized")).toBe("Yes");
    expect(linesOf(KUBEADM_PLANE, "initialized")).toEqual(["Initialized: Yes"]);
    expect(cellOf(KUBEADM_PLANE, "activity")).toBe("Idle");
    expect(cellOf(KUBEADM_PLANE, "health")).toBe("Healthy");
    expect(tooltipOf(KUBEADM_PLANE, "condition")).toBe("Healthy");
    expect(cellOf(KUBEADM_PLANE, "status")).toBe("Available");
  });

  it("show the control plane of another provider the same way, externally managed, its counters in replicas, and its Activity Unknown with why (P8; SPEC-0028, P9, P10)", async () => {
    await opened();

    expect(within(rowOf(KAMAJI)).getByTestId("capi-control-plane-cluster-link").textContent).toBe(KAMAJI);
    expect(cellOf(KAMAJI, "kind")).toBe("KamajiControlPlane");
    expect(linesOf(KAMAJI, "kind")).toEqual([
      `KamajiControlPlane of ${GROUP}`,
      "externally managed: its instances are no Nodes of the workload cluster",
    ]);
    expect(cellOf(KAMAJI, "replicas")).toBe("1/1");
    expect(linesOf(KAMAJI, "replicas")).toEqual([
      "Desired: 1 replica",
      "Current: 1 replica",
      "Ready: 1 replica",
      "Available: 1 replica",
      "Up to date: 1 replica",
    ]);
    expect(cellOf(KAMAJI, "version")).toBe("v1.36.4");
    expect(cellOf(KAMAJI, "activity")).toBe("Unknown");
    expect(tooltipOf(KAMAJI, "activities")).toMatch(/^Unknown: ./);
    expect(cellOf(KAMAJI, "health")).toBe("Healthy");
    expect(cellOf(KAMAJI, "status")).toBe("Available");
  });

  it("read a control plane at the contract v1beta1 by the fields of that contract, its replicas with no count named as such and its Initialized from status.initialized (P8)", async () => {
    const stores = serving([...EVERY_DEFINITION, OTHER_CONTROL_PLANE_DEFINITION]);
    const others = new FakeStore(OTHER_CONTROL_PLANE_API);
    const naming = (object: Fields) =>
      withFields(object, "spec", {
        controlPlaneRef: { apiGroup: "controlplane.dev.example", kind: "ExampleControlPlane", name: "example" },
      });

    host.registerApi(OTHER_CONTROL_PLANE_API, others);
    stores.clusters?.set(objectsOf(["healthy"], "Cluster", naming));
    others.set([
      hostObject({
        apiVersion: "controlplane.dev.example/v1alpha3",
        kind: "ExampleControlPlane",
        metadata: { name: "example", namespace: HEALTHY, creationTimestamp: "2025-12-31T23:00:00Z" },
        spec: { version: "v1.37.0" },
        status: { initialized: true, ready: true, version: "v1.37.0" },
      }),
    ]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    await loadEvery([HEALTHY], ["ExampleControlPlane"]);

    expect(rowNames()).toEqual(["example"]);
    expect(linesOf("example", "kind")).toEqual(["ExampleControlPlane of controlplane.dev.example"]);
    expect(cellOf("example", "replicas")).toBe("N/A");
    expect(linesOf("example", "replicas")).toEqual(["a kind that keeps no replicas"]);
    expect(cellOf("example", "initialized")).toBe("Yes");
    expect(linesOf("example", "version")).toEqual(["Wanted: v1.37.0", "Reported (deprecated): v1.37.0"]);
  });

  it("give each column a sort of its own, the pending ranks aside: the kind and the replicas by their pairs, Initialized No first, the Condition worst first, the version by its order and the age as the lists of the host", async () => {
    const states = ["healthy", "kamaji-healthy", "provisioning"];

    await opened("", states);

    const { items, sortingCallbacks } = lastLayout();
    const [kubeadm, kamaji, provisioning] = [KUBEADM_PLANE, KAMAJI, "freelens-capi-provisioning-5cqww"].map(
      (name) => items.find((item) => item.getName() === name) as HostObject,
    );

    expect(sortingCallbacks.name(kubeadm)).toBe(KUBEADM_PLANE);
    expect(sortingCallbacks.namespace(kubeadm)).toBe(HEALTHY);
    expect(sortingCallbacks.cluster(kubeadm)).toEqual([HEALTHY, KUBEADM_PLANE]);
    expect(sortingCallbacks.kind(kamaji)).toEqual(["KamajiControlPlane", KAMAJI]);
    expect(sortingCallbacks.replicas(kubeadm)).toEqual([1, 1]);
    expect(sortingCallbacks.replicas(provisioning)).toEqual([0, 1]);
    // v1.36.4 of the control plane of the other provider comes before v1.37.0.
    expect([kamaji, kubeadm, provisioning].map(sortingCallbacks.version)).toEqual([0, 1, 1]);
    expect([kubeadm, provisioning].map(sortingCallbacks.initialized)).toEqual([2, 0]);
    expect(sortingCallbacks.condition(provisioning)).toBeLessThan(sortingCallbacks.condition(kubeadm) as number);
    expect(sortingCallbacks.activity(provisioning)).toBeLessThan(sortingCallbacks.activity(kubeadm) as number);
    expect(sortingCallbacks.status(provisioning)).toBe("Control plane not yet initialized");
    expect(sortingCallbacks.age(kubeadm)).toBe(-kubeadm.getCreationTimestamp());
  });

  it("say N/A with not written yet for a control plane with no status, in the counters and in the Status, Unknown for Initialized, and leave no cell empty", async () => {
    await opened("", ["no-status"]);

    const [row] = screen.getAllByTestId("host-row");
    const name = "freelens-capi-no-status-control-plane";

    expect(cellOf(name, "replicas")).toBe("N/A/1");
    expect(linesOf(name, "replicas")[1]).toBe("Current: N/A, not written yet");
    expect(cellOf(name, "initialized")).toBe("Unknown");
    expect(linesOf(name, "initialized")).toEqual(["Initialized: Unknown, no status yet"]);
    expect(cellOf(name, "status")).toBe("N/A");
    expect(tooltipOf(name, "status")).toBe("not written yet");
    for (const cell of [...row.children].filter((child) => child.getAttribute("data-testid") !== "host-row-menu")) {
      expect(cell.textContent === "" && cell.children.length === 0).toBe(false);
    }
  });

  it("say in the tooltip of the Condition the types of the issues that the model returns, and in that of the Status the whole message, whose first line the cell shows (P9; SPEC-0004, P11)", async () => {
    await opened("", ["control-plane-remediating"]);

    const name = "freelens-capi-control-plane-remediating-r8m2q";

    expect(cellOf(name, "health")).toBe("Degraded");
    expect(tooltipOf(name, "condition")).toBe(
      "DegradedIssues: EtcdClusterHealthy, ControlPlaneComponentsHealthy, MachinesReady",
    );
    expect(cellOf(name, "status")).toBe(
      "2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
    );
    expect(linesOf(name, "status")).toEqual([
      "* 2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
      "* 2 of 3 Machines have healthy control plane components, at least 1 required",
    ]);
  });

  it("say that a control plane that is deleting has no health, with N/A and never the health of a control plane that is up", async () => {
    await opened("", ["kamaji-deleting"]);

    const name = "freelens-capi-kamaji-deleting";

    expect(cellOf(name, "health")).toBe("N/A");
    expect(tooltipOf(name, "health")).toMatch(/^No health: the KamajiControlPlane is deleting/);
    expect(cellOf(name, "activity")).toMatch(/^Deleting/);
  });

  it("open the details of the Cluster on the page of the Clusters from the link of the Cluster column, by its namespace and its name, and stop the click at it (SPEC-0004, P6)", async () => {
    const { stores, param } = await opened();

    // A Cluster of the fixtures has the name of its namespace, which would not tell the two apart.
    act(() =>
      stores.clusters?.set(
        objectsOf(["healthy"], "Cluster", (object) => withFields(object, "metadata", { name: "some-cluster" })),
      ),
    );
    fireEvent.click(within(rowOf(KUBEADM_PLANE)).getByTestId("capi-control-plane-cluster-link"));

    expect(host.navigateExtension).toHaveBeenCalledTimes(1);
    expect(host.navigateExtension).toHaveBeenCalledWith("clusters", { details: `${HEALTHY}/some-cluster` });
    expect(param.set).not.toHaveBeenCalled();
  });

  it("show the Cluster as the text of its label, with why, when no Cluster read names the control plane, and never a link (P2)", async () => {
    const { stores } = await opened("", ["healthy"]);

    act(() => stores.clusters?.set([]));

    expect(within(rowOf(KUBEADM_PLANE)).queryByTestId("capi-control-plane-cluster-link")).toBeNull();
    expect(cellOf(KUBEADM_PLANE, "cluster")).toBe(HEALTHY);
    expect(linesOf(KUBEADM_PLANE, "cluster")).toEqual([
      `No Cluster that the view read in the namespace ${HEALTHY} names this control plane.`,
      `The name ${HEALTHY} is that of its label ${LABEL}.`,
    ]);
    expect(linesOf(KUBEADM_PLANE, "replicas").slice(0, 2)).toEqual([
      "Desired: 1 Machine, Not read.",
      `No Cluster that the view read in the namespace ${HEALTHY} names this control plane.`,
    ]);
  });

  it("show one row for a control plane that two Clusters name, linked to the first by name, with its name and those of the others in the tooltip (P2)", async () => {
    const { stores } = await opened("", ["healthy"]);
    const another = (object: Fields) => withFields(object, "metadata", { name: "a-first", uid: undefined });

    act(() =>
      stores.clusters?.set([...objectsOf(["healthy"], "Cluster"), ...objectsOf(["healthy"], "Cluster", another)]),
    );

    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(within(rowOf(KUBEADM_PLANE)).getByTestId("capi-control-plane-cluster-link").textContent).toBe("a-first");
    expect(linesOf(KUBEADM_PLANE, "cluster")).toEqual([
      "a-first",
      `Other Clusters name this control plane too: ${HEALTHY}.`,
    ]);
  });
});

describe("what a read that is pending shows (SPEC-0011, The states that are not the happy one, Loading; SPEC-0004, P19)", () => {
  it("shows the spinner in the Activity and in the Condition while the Machines of the namespace load, never Unknown, sorted last, and keeps the other cells", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY], ["Cluster", "KubeadmControlPlane", "MachineHealthCheck"]);

    const row = rowOf(KUBEADM_PLANE);

    expect(within(row).getAllByTestId("host-cell-spinner")).toHaveLength(2);
    expect(within(row).queryByTestId("capi-control-plane-activities")).toBeNull();
    expect(within(row).queryByTestId("capi-control-plane-condition")).toBeNull();
    expect(row.textContent).not.toMatch(/Unknown/);
    expect(cellOf(KUBEADM_PLANE, "replicas")).toBe("1/1");
    expect(cellOf(KUBEADM_PLANE, "status")).toBe("Available");
    for (const column of ["activity", "condition"]) {
      expect(lastLayout().sortingCallbacks[column](lastLayout().items[0])).toBe(Number.MAX_SAFE_INTEGER);
    }

    await loadEvery([HEALTHY], ["Machine"]);

    expect(cellOf(KUBEADM_PLANE, "activity")).toBe("Idle");
    expect(cellOf(KUBEADM_PLANE, "health")).toBe("Healthy");
  });

  it("says in the row Desired of the details, and not in the list, the number that the topology asks for and the control plane does not have yet (SPEC-0018, P9)", async () => {
    const { stores } = await opened(KUBEADM_ADDRESS, ["healthy"]);
    const desired = () => screen.getByTestId("capi-control-plane-set-by").textContent;
    const set = "set by the topology of its Cluster";

    expect(desired()).toBe(set);

    const asking = objectsOf(["healthy"], "Cluster", (object) => {
      const { topology } = object.spec as { topology: { controlPlane?: Fields } };

      return withFields(object, "spec", {
        topology: { ...topology, controlPlane: { ...topology.controlPlane, replicas: 3 } },
      });
    });

    act(() => stores.clusters?.set(asking));
    expect(desired()).toBe(`${set}, which asks for 3`);
    expect(linesOf(KUBEADM_PLANE, "replicas")[0]).toBe(`Desired: 1 Machine, ${set}`);
  });

  it("shows the spinner in the place of who sets the replicas while the Clusters load, with the Cluster as the text of its label, and the words once they are read (P2, P8)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY], ["KubeadmControlPlane"]);

    const tooltip = () => within(rowOf(KUBEADM_PLANE)).getByTestId("capi-control-plane-replicas-tooltip");

    // The spinner stands on the first line, after the desired.
    expect(within(tooltip()).getByTestId("capi-control-plane-set-by-pending").parentElement?.textContent).toBe(
      "Desired: 1 Machine",
    );
    expect(cellOf(KUBEADM_PLANE, "cluster")).toBe(HEALTHY);
    expect(linesOf(KUBEADM_PLANE, "cluster")[0]).toBe("The Clusters of this namespace are still loading.");

    await loadEvery([HEALTHY], ["Cluster"]);

    expect(within(tooltip()).queryByTestId("capi-control-plane-set-by-pending")).toBeNull();
    expect(linesOf(KUBEADM_PLANE, "replicas")[0]).toBe("Desired: 1 Machine, set by the topology of its Cluster");
  });

  it("lists the KubeadmControlPlanes while the control planes of another provider load, which join them once they are read", async () => {
    const stores = serving();

    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf());
    await loadEvery([HEALTHY, KAMAJI]);

    expect(lastLayout().isReady).toBe(true);
    expect(rowNames()).toEqual([KUBEADM_PLANE]);

    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
  });

  it("turns the tone of a control plane at the time that its result names, and not before (SPEC-0003, What it takes and returns)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);
    await opened("", ["provisioning"]);

    const name = "freelens-capi-provisioning-5cqww";
    const tone = () => within(rowOf(name)).getByTestId("capi-control-plane-health").getAttribute("data-tone");
    const first = tone();
    const mounts = host.layoutMounts;

    // The first provisioning of a Cluster has 30 minutes from its start (SPEC-0003, D2).
    act(() => {
      vi.advanceTimersByTime(29 * 60 * 1000);
    });
    expect(tone()).toBe(first);
    act(() => {
      vi.advanceTimersByTime(60 * 1000);
    });
    expect(tone()).not.toBe(first);
    expect(tone()).toBe("warning");
    expect(host.layoutMounts).toBe(mounts);
  });
});

describe("the details of the extension (SPEC-0011, P7, Pull requests, 1; SPEC-0004, P6, P13, P15)", () => {
  it("make the name of a row a button, which opens the details of its control plane by the address with its kind, titled with the kind, with the metadata of the host, the Cluster among the owners a link, and the sections of a KubeadmControlPlane, and stops at it (P5)", async () => {
    const { param } = await opened();
    const name = nameOf(KUBEADM_ADDRESS);

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    expect(screen.queryByTestId("capi-control-plane-details")).toBeNull();

    fireEvent.click(name);

    expect(param.get()).toBe(KUBEADM_ADDRESS);
    expect(param.set).toHaveBeenCalledTimes(1);
    expect(title()).toBe(`KubeadmControlPlane: ${KUBEADM_PLANE}`);
    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`Cluster ${HEALTHY}`);
    expect(within(screen.getByTestId("capi-details-owners")).getByRole("button").getAttribute("data-capi-opens")).toBe(
      `cluster:${HEALTHY}/${HEALTHY}`,
    );
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();

    fireEvent.click(screen.getByTestId("capi-control-plane-details-close"));

    expect(param.get()).toBe("");
    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-control-plane-details")).toBeNull();
  });

  it("open from the Members the page of the Machines with the control plane, by the parameter owner alone, and the details of a member, by those of the extension, and stay open (P10, P11)", async () => {
    const { param } = await opened(KUBEADM_ADDRESS);
    const [{ metadata }] = ofKind<KubeObject>(fixtureSet("healthy"), "Machine").filter(({ metadata: { name = "" } }) =>
      name.startsWith(`${KUBEADM_PLANE}-`),
    );

    fireEvent.click(screen.getByTestId("capi-control-plane-open-machines"));
    expect(host.navigateExtension.mock.calls.at(-1)).toEqual(["machines", { owner: KUBEADM_ADDRESS }]);
    // The sections after the Members may name it too, with the same test id.
    fireEvent.click(
      within(
        within(screen.getByTestId("capi-control-plane-section-members")).getByTestId("capi-control-plane-member-name"),
      ).getByRole("button"),
    );
    expect(host.navigateExtension.mock.calls.at(-1)).toEqual(["machines", { details: `${HEALTHY}/${metadata.name}` }]);
    expect(host.navigateExtension).toHaveBeenCalledTimes(2);
    expect(param.get()).toBe(KUBEADM_ADDRESS);
  });

  it("open the details of a control plane of another provider on a click on its row, titled with its kind, with its sections between the metadata and the events, and the Cluster that names it a link in its place (P14; SPEC-0017, P1)", async () => {
    const { param } = await opened();

    fireEvent.click(rowOf(KAMAJI));

    expect(param.get()).toBe(KAMAJI_ADDRESS);
    expect(title()).toBe(`KamajiControlPlane: ${KAMAJI}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(ownKinds()).toEqual([]);

    // The Cluster among its owners, as that of its place, opens the details of the Cluster.
    fireEvent.click(within(screen.getByTestId("capi-details-owners")).getByRole("button"));
    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { details: `${KAMAJI}/${KAMAJI}` }]]);
  });

  it("tell apart two rows of one namespace that share their name, each opened by its kind (P7)", async () => {
    const stores = serving();
    const param = detailsParam();

    hold(stores, ["kamaji-healthy"]);
    stores.kubeadmControlPlanes?.set(
      objectsOf(["healthy"], "KubeadmControlPlane", (object) =>
        withFields(object, "metadata", { name: KAMAJI, namespace: KAMAJI }),
      ),
    );
    select([KAMAJI]);
    render(pageOf(param));
    await loadEvery([KAMAJI]);
    await loadEvery([KAMAJI], ["KamajiControlPlane"]);

    expect(rowNames()).toEqual([KAMAJI, KAMAJI]);

    // The object that each opens is told by its owner, which the KubeadmControlPlane of healthy kept.
    fireEvent.click(nameOf(KAMAJI_ADDRESS));
    expect(title()).toBe(`KamajiControlPlane: ${KAMAJI}`);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`Cluster ${KAMAJI}`);

    fireEvent.click(nameOf(`${GROUP}/KubeadmControlPlane/${KAMAJI}/${KAMAJI}`));
    expect(title()).toBe(`KubeadmControlPlane: ${KAMAJI}`);
    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`Cluster ${HEALTHY}`);
  });

  it("give the focus back to the name on the close icon and on Escape", async () => {
    await opened();
    nameOf(KUBEADM_ADDRESS).focus();
    fireEvent.click(nameOf(KUBEADM_ADDRESS));

    const close = screen.getByTestId("capi-control-plane-details-close");

    fireEvent.mouseDown(close);
    close.focus();
    fireEvent.click(close);
    expect(screen.queryByTestId("capi-control-plane-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(KUBEADM_ADDRESS));

    fireEvent.click(nameOf(KAMAJI_ADDRESS));
    nameOf(KUBEADM_ADDRESS).focus();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-control-plane-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(KAMAJI_ADDRESS));
  });

  it("say, of a value of another form, that it names no control plane, as written, and read nothing for it", async () => {
    const { stores } = await opened(`${HEALTHY}/${KUBEADM_PLANE}`);

    expect(title()).toBe("Control plane");
    expect(screen.getByTestId("capi-details-invalid").textContent).toBe(
      `The address names no control plane: the value of details is "${HEALTHY}/${KUBEADM_PLANE}", which is not <group>/<Kind>/<namespace>/<name>.`,
    );
    expect(kindsOf(lastLayout())).toHaveLength(5);
    expect(host.crdGet).not.toHaveBeenCalled();
    expect(stores.clusters?.loadAll).toHaveBeenCalledTimes(1);
  });

  it("say, of a kind of another provider that no Cluster of its namespace names, that the address names no control plane, once those Clusters are read, the spinner before", async () => {
    const stores = serving();

    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(`${GROUP}/KamajiControlPlane/${HEALTHY}/some-name`)));
    await loadEvery([HEALTHY, KAMAJI], ["KubeadmControlPlane"]);

    expect(title()).toBe(`KamajiControlPlane: some-name`);
    expect(screen.queryByTestId("capi-details-unnamed")).toBeNull();
    expect(within(screen.getByTestId("capi-control-plane-details")).getByTestId("capi-details-spinner")).toBeDefined();

    await loadEvery([HEALTHY, KAMAJI]);

    expect(screen.getByTestId("capi-details-unnamed").textContent).toBe(
      `The address names no control plane: no Cluster of the namespace ${HEALTHY}, which was read, names KamajiControlPlane some-name as its control plane.`,
    );
  });

  it("open the details of a KubeadmControlPlaneTemplate whatever the filter selects, before anything of the page is read (P7, P13, P15)", async () => {
    const templates = templatesApi();

    serving();
    host.registerApi(templates);
    select([KAMAJI]);
    render(pageOf(detailsParam(templateAddress("some-template"))));
    await settled();

    expect(title()).toBe("KubeadmControlPlaneTemplate: some-template");
    expect(screen.getByTestId("capi-template-details-view")).toBeDefined();
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(templates.get.mock.calls).toEqual([[{ name: "some-template", namespace: HEALTHY }]]);
  });

  it("say, of a KubeadmControlPlaneTemplate that is not found, both sentences, and not those of a control plane (P7)", async () => {
    serving();
    host.registerApi(templatesApi(() => Promise.reject(Object.assign(new Error("not found"), { code: 404 }))));
    select([HEALTHY]);
    render(pageOf(detailsParam(templateAddress("some-template"))));
    await settled();

    expect(title()).toBe("KubeadmControlPlaneTemplate: some-template");
    expect([...screen.getByTestId("capi-details-not-found").children].map((line) => line.textContent)).toEqual([
      `No KubeadmControlPlaneTemplate some-template in the namespace ${HEALTHY}.`,
      "What named it, as the annotations of a control plane made from it, may name a template that is gone since.",
    ]);
  });

  it("read a KubeadmControlPlaneTemplate again each time they open, and another one as its own, and give the focus to no row as they close (P13, P15)", async () => {
    const templates = templatesApi();
    const { param } = await opened();
    const open = async (value: string) => {
      act(() => param.set(value));
      await settled();
    };
    const names = () => templates.get.mock.calls.map(([{ name }]) => name);
    const shownName = () => screen.getByTestId("capi-details-section-metadata").textContent;

    host.registerApi(templates);
    await open(templateAddress("one"));
    expect(shownName()).toContain("one");
    await open(templateAddress("two"));
    expect(shownName()).toContain("two");
    expect(names()).toEqual(["one", "two"]);

    fireEvent.click(screen.getByTestId("capi-control-plane-details-close"));
    expect(screen.queryByTestId("capi-control-plane-details")).toBeNull();
    expect(document.activeElement?.hasAttribute("data-capi-control-plane")).toBe(false);

    await open(templateAddress("two"));
    expect(names()).toEqual(["one", "two", "two"]);
  });

  it("say, of a KubeadmControlPlaneTemplate in a cluster that serves its provider at an older version alone, that the cluster serves no such kind, and read none", async () => {
    const templates = templatesApi();

    serving(EVERY_DEFINITION, ["kubeadmControlPlanes"]);
    host.registerApi(OLDER_KUBEADM_CONTROL_PLANES_API);
    host.registerApi(templates);
    select([HEALTHY]);
    render(pageOf(detailsParam(templateAddress("some-template"))));
    await settled();

    expect(screen.getByTestId("capi-details-not-served").textContent).toBe(
      `This cluster serves no KubeadmControlPlaneTemplate at ${GROUP}/v1beta2.`,
    );
    expect(templates.get).not.toHaveBeenCalled();
  });

  it.each([
    ["KubeadmControlPlaneTemplate", templateAddress("some-template")],
    ["KubeadmControlPlane", KUBEADM_ADDRESS],
  ])(
    "say, of a %s in a cluster that does not have its provider, that the cluster serves no such kind, and read none",
    async (kind, address) => {
      const templates = templatesApi();

      serving([DEFINITIONS[0], KAMAJI_CONTROL_PLANES], ["kubeadmControlPlanes"]);
      host.registerApi(templates);
      select([HEALTHY]);
      render(pageOf(detailsParam(address)));
      await settled();

      expect(screen.getByTestId("capi-details-not-served").textContent).toBe(
        `This cluster serves no ${kind} at ${GROUP}/v1beta2.`,
      );
      expect(templates.get).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["a KubeadmControlPlane", `${GROUP}/KubeadmControlPlane/${HEALTHY}/gone`, "KubeadmControlPlane gone", HEALTHY],
    // The Cluster of kamaji-healthy names it, and its namespace, which was read, holds none.
    [
      "a control plane of another provider that a Cluster names",
      KAMAJI_ADDRESS,
      `KamajiControlPlane ${KAMAJI}`,
      KAMAJI,
    ],
  ])("say that %s is not in its namespace, which was read", async (_name, address, object, namespace) => {
    const stores = serving();

    hold(stores, BOTH);
    stores.kamajiControlPlanes.set([]);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(address)));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `The address names no control plane that the view read: no ${object} in the namespace ${namespace}, which it read.`,
    );
  });

  it("show a KubeadmControlPlane outside the namespaces of the filter with every section, over stores of their own in its namespace alone, never registered, and end these when they close (P15)", async () => {
    const [paused] = objectsOf(["paused"], "KubeadmControlPlane");
    const address = `${GROUP}/KubeadmControlPlane/${paused.getNs()}/${paused.getName()}`;
    const { stores, param } = await openedBeside("", ["paused"]);

    for (const store of Object.values(stores)) store.loadAll.mockClear();
    act(() => param.set(address));

    expect(title()).toBe(`KubeadmControlPlane: ${paused.getName()}`);
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(within(screen.getByTestId("capi-control-plane-details")).getByTestId("capi-details-spinner")).toBeDefined();
    await settle();

    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);

    const built = ownStores();

    // No KubeadmConfig, no template of a kubeadm provider and no kind of another provider (P13, P15, Safety).
    expect(built.map(({ api }) => api.kind).sort()).toEqual([
      "Cluster",
      TEMPLATE_KIND,
      "KubeadmControlPlane",
      "Machine",
      "MachineHealthCheck",
    ]);
    for (const { loadAll } of built) {
      expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([["freelens-capi-paused"]]);
    }
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const store of Object.values(stores)) expect(store.loadAll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("capi-control-plane-details-close"));
    expect(param.get()).toBe("");
    for (const { subscribe } of built) {
      expect((subscribe.mock.calls[0][0].abortController as AbortController).signal.aborted).toBe(true);
    }
  });

  it("open from a KubeadmControlPlane outside the namespaces of the filter the template that it was made from, in the namespace of the class of its Cluster, read it by one get, and end the stores of the control plane (P13, P15)", async () => {
    const [paused] = objectsOf(["paused"], "KubeadmControlPlane");
    const template = templateAddress("quick-start-control-plane", paused.getNs());
    const templates = templatesApi();
    const { param } = await openedBeside(`${GROUP}/KubeadmControlPlane/${paused.getNs()}/${paused.getName()}`, [
      "paused",
    ]);

    host.registerApi(templates);
    await settle();

    const built = ownStores();

    expect(built).toHaveLength(5);
    fireEvent.click(within(screen.getByTestId("capi-control-plane-place-made-from")).getByRole("button"));
    expect(host.navigateExtension.mock.calls).toEqual([["control-planes", { details: template }]]);
    expect(templates.get).not.toHaveBeenCalled();

    // The host gives the page the address that the button opens.
    act(() => param.set(template));
    await settled();
    expect(title()).toBe("KubeadmControlPlaneTemplate: quick-start-control-plane");
    expect(screen.getByTestId("capi-template-details-view")).toBeDefined();
    expect(templates.get.mock.calls).toEqual([[{ name: "quick-start-control-plane", namespace: paused.getNs() }]]);
    expect(ownStores()).toEqual(built);
    for (const { subscribe } of built) {
      expect((subscribe.mock.calls[0][0].abortController as AbortController).signal.aborted).toBe(true);
    }
  });

  it("close, over a control plane that the list does not show, with no name to give the focus to", async () => {
    const [paused] = objectsOf(["paused"], "KubeadmControlPlane");
    const { param } = await openedBeside(`${GROUP}/KubeadmControlPlane/${paused.getNs()}/${paused.getName()}`, [
      "paused",
    ]);

    await settle();
    fireEvent.click(screen.getByTestId("capi-control-plane-details-close"));

    expect(param.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-control-plane-details")).toBeNull();
    expect(document.activeElement?.hasAttribute("data-capi-control-plane")).toBe(false);
  });

  it("build no stores of their own for a KubeadmControlPlane that the page reads, whose filter it knows from its first render", async () => {
    await opened(KUBEADM_ADDRESS);
    await settle();

    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(ownKinds()).toEqual([]);
  });

  it("say that the cluster does not serve the KubeadmControlPlanes at v1beta2, for an address outside the filter too, with no store", async () => {
    const stores = serving(EVERY_DEFINITION, ["kubeadmControlPlanes"]);

    host.registerApi(OLDER_KUBEADM_CONTROL_PLANES_API, new FakeStore(OLDER_KUBEADM_CONTROL_PLANES_API));
    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(`${GROUP}/KubeadmControlPlane/freelens-capi-paused/some-name`)));
    await loadEvery([HEALTHY, KAMAJI]);
    await settle();

    expect(screen.getByTestId("capi-details-not-served").textContent).toBe(
      "This cluster serves no KubeadmControlPlane at controlplane.cluster.x-k8s.io/v1beta2.",
    );
    expect(ownKinds()).toEqual([]);
  });

  it("say what is held back after a read that failed, the KubeadmControlPlanes for one of them, and the Clusters, which name the others, for a control plane of another provider", async () => {
    const stores = serving();
    const param = detailsParam(KUBEADM_ADDRESS);

    // A store of the host holds no object of a namespace that the cluster refused to list.
    stores.clusters?.set(objectsOf(["healthy"], "Cluster"));
    select([HEALTHY, KAMAJI]);
    render(pageOf(param));
    stores.kubeadmControlPlanes && (stores.kubeadmControlPlanes.failures = [refusal("kubeadmcontrolplanes", HEALTHY)]);
    stores.clusters && (stores.clusters.failures = [refusal("clusters", KAMAJI)]);
    await loadEvery([HEALTHY, KAMAJI]);

    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The KubeadmControlPlanes of the namespace ${HEALTHY} could not be read, and are held back until a load of them ends well.`,
    );

    act(() => param.set(KAMAJI_ADDRESS));

    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The Clusters of the namespace ${KAMAJI}, which name the control planes of other providers, could not be read, and are held back until a load of them ends well.`,
    );
  });

  it("say that a KubeadmControlPlane is not in its namespace, which was read, also when those of another namespace were refused (SPEC-0004, P25)", async () => {
    const stores = serving();

    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(`${GROUP}/KubeadmControlPlane/${HEALTHY}/gone`)));
    stores.kubeadmControlPlanes &&
      (stores.kubeadmControlPlanes.failures = [refusal("kubeadmcontrolplanes", KAMAJI, GROUP)]);
    await loadEvery([HEALTHY, KAMAJI]);

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `The address names no control plane that the view read: no KubeadmControlPlane gone in the namespace ${HEALTHY}, which it read.`,
    );
  });

  it("keep every section of a control plane that is not there any more as it was, and say so, and nothing of it once another is opened", async () => {
    const { stores, param } = await opened(KUBEADM_ADDRESS);
    const shown = () => KUBEADM_SECTIONS.map((id) => screen.getByTestId(id).textContent);
    const before = shown();

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    act(() => stores.kubeadmControlPlanes?.set([]));

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This KubeadmControlPlane is not there any more: what it showed is kept until the details close.",
    );
    expect(title()).toBe(`KubeadmControlPlane: ${KUBEADM_PLANE}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    // But for its two buttons, which are off and say why (SPEC-0018, SPEC-0020, P4).
    expect(shown()).toEqual(
      before.map((words) =>
        words?.replace(/(?<= )(Scale|Restart rollout)/, "$1The KubeadmControlPlane is not there any more."),
      ),
    );

    // What is kept is of its address alone.
    act(() => param.set(`${GROUP}/KubeadmControlPlane/${HEALTHY}/never-there`));
    expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
    expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
  });

  it("keep the time left of the certificates of a control plane that is gone as it was said, while it moves for one that is there (P12)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(CAPTURE);

    const { stores } = await opened(KUBEADM_ADDRESS);
    const left = () => screen.getByTestId("capi-control-plane-certificates-left").textContent;
    const hours = (words: string | null) => Number(/^in (\d+)h$/.exec(words ?? "")?.[1]);
    const pass = (count: number) =>
      act(() => {
        vi.advanceTimersByTime(count * 3_600_000);
      });
    const first = hours(left());

    pass(4);
    expect(hours(left())).toBe(first - 4);

    act(() => stores.kubeadmControlPlanes?.set([]));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    pass(4);
    // An event of the Machines renders the page again.
    act(() => stores.machines?.set(objectsOf(BOTH, "Machine")));
    expect(hours(left())).toBe(first - 4);
  });

  it("follow the Machines: a member that is written as not up to date takes its row with no other event (P12)", async () => {
    const { stores } = await opened(KUBEADM_ADDRESS);
    const rollout = () => within(screen.getByTestId("capi-control-plane-section-rollout"));

    expect(rollout().queryByTestId("capi-control-plane-not-up-to-date")).toBeNull();
    act(() =>
      stores.machines?.set(
        objectsOf(BOTH, "Machine", (machine) => {
          const status = machine.status as { conditions?: Fields[] };

          return {
            ...machine,
            status: {
              ...status,
              conditions: (status.conditions ?? []).map((condition) =>
                condition.type === "UpToDate"
                  ? {
                      ...condition,
                      status: "False",
                      reason: "NotUpToDate",
                      message: "* Version v1.36.0, v1.37.0 required",
                    }
                  : condition,
              ),
            },
          };
        }),
      ),
    );

    expect(rollout().getByTestId("capi-control-plane-not-up-to-date").textContent).toMatch(
      new RegExp(`^Not up to date${KUBEADM_PLANE}-\\w+Not up to date.*Version v1\\.36\\.0, v1\\.37\\.0 required$`),
    );
  });

  it("say Not read, with the answer of the cluster and the permission, in the place of the members of each section whose Machines are refused, and keep the settings (P12)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    stores.machines?.set([]);
    select([HEALTHY]);
    render(pageOf(detailsParam(KUBEADM_ADDRESS)));
    stores.machines && (stores.machines.failures = [refusal("machines", HEALTHY)]);
    await loadEvery([HEALTHY]);

    for (const [section, members, kept] of [
      ["rollout", "not-up-to-date", "RollingUpdate, max surge 1"],
      ["remediation", "remediation-pending", "none yet"],
      ["certificates", "certificates-members", "no threshold"],
    ]) {
      const shown = within(screen.getByTestId(`capi-control-plane-section-${section}`));
      const row = shown.getByTestId(`capi-control-plane-${members}`);

      expect(within(row).getByTestId(`capi-control-plane-${members}-unread`).textContent).toMatch(/^Not read\./);
      expect(row.textContent).toContain(`cannot list resource "machines" in the namespace "${HEALTHY}"`);
      expect(within(row).getByTestId("capi-control-plane-permission").textContent).toMatch(
        /get, list and watch on machines of cluster\.x-k8s\.io/,
      );
      expect(screen.getByTestId(`capi-control-plane-section-${section}`).textContent).toContain(kept);
    }
  });

  it("keep what the details showed of a control plane of another provider that no Cluster names any more, and say so, never that it is not there", async () => {
    const { stores } = await opened(KAMAJI_ADDRESS);
    const contents = () => OTHER_SECTIONS.map((id) => screen.getByTestId(id).textContent);
    const before = contents();

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    act(() => stores.clusters?.set(objectsOf(["healthy"], "Cluster")));

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "No Cluster that the view read names this KamajiControlPlane any more: what it showed is kept until the details close.",
    );
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(contents()).toEqual(before.map(withScaleOff("Cluster")));
  });

  it.each([
    [
      "a KubeadmControlPlane that is not there any more",
      { name: KUBEADM_PLANE, address: KUBEADM_ADDRESS },
      (stores: Stores) => stores.kubeadmControlPlanes?.set([]),
      "This KubeadmControlPlane is not there any more",
    ],
    [
      "a control plane of another provider that is not there any more",
      { name: KAMAJI, address: KAMAJI_ADDRESS },
      (stores: Stores) => stores.kamajiControlPlanes.set([]),
      "This KamajiControlPlane is not there any more",
    ],
    [
      "a control plane of another provider that no Cluster names any more",
      { name: KAMAJI, address: KAMAJI_ADDRESS },
      (stores: Stores) => stores.clusters?.set(objectsOf(["healthy"], "Cluster")),
      "No Cluster that the view read names this KamajiControlPlane any more",
    ],
  ])(
    "end with the events of the control plane, under the line of its newest Warning, and keep them, still live, for %s (SPEC-0017, P1, P4, P6)",
    async (_name, { name, address }, leave, words) => {
      const { stores, param } = await opened();
      const plane = planeOf(name);
      const view = () => screen.getByTestId("capi-control-plane-details-view");

      await openWithEvents(param, address, [eventOf(plane, "before", { type: "Warning" })]);

      const [events] = (host.builtStores as { api: { apiBase: string }; items: unknown[] }[])
        .filter(({ api }) => api.apiBase === "/api/v1/events")
        .slice(-1);

      expect(plane.getId()).toBeTruthy();
      expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
      expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
      expect(eventMessages()).toEqual(["before"]);
      expect(screen.queryByTestId("capi-details-gone")).toBeNull();

      act(() => leave(stores));
      act(() => runInAction(() => events.items.push(eventOf(plane, "long after"))));

      expect(view().firstElementChild?.textContent).toBe("Newest warning: Refused");
      expect(view().children[1]).toBe(screen.getByTestId("capi-details-gone"));
      expect(view().children[1].textContent).toContain(words);
      expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
      expect(eventMessages()).toEqual(["before", "long after"]);
    },
  );

  it.each([
    [
      "a KubeadmControlPlane, about which Cluster API writes events",
      KUBEADM_ADDRESS,
      "No events. The cluster keeps an event for a limited time, one hour unless its administrator set another, so an object that has not changed lately usually has none.",
    ],
    [
      "a control plane of another provider, about which it writes none",
      KAMAJI_ADDRESS,
      "No events. Cluster API writes none about this kind; another controller may.",
    ],
  ])(
    "say why there is no event, for %s, with no line over the sections (SPEC-0017, P6)",
    async (_name, address, words) => {
      const { param } = await opened();

      await openWithEvents(param, address, []);

      expect(screen.getByTestId("capi-events-empty").textContent).toBe(words);
      expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
    },
  );

  // The store of the host keeps the objects of a namespace that the filter drops, which the page counts as loaded no
  // more: they do not prove that it read them, while the hold over that namespace lasts, until the next load ends.
  it("show a KamajiControlPlane over stores of their own once the filter drops its namespace, and never say that it is gone, though a refusal in another one holds back the Clusters of the page that tell it (P15; SPEC-0004, P25)", async () => {
    const stores = serving();
    const { clusters } = stores;
    const failure = refusal("clusters", HEALTHY);

    if (clusters === undefined) throw new Error("The stub serves no Clusters.");
    hold(stores, BOTH);
    holdInCluster(["kamaji-healthy"]);
    clusters.set(clusters.items.filter((item) => item.getNs() === KAMAJI));
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KAMAJI_ADDRESS)));
    clusters.failures = [failure];
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");

    act(() => select([HEALTHY]));

    // With no control plane to show, the details show no event of it either (SPEC-0017, P1).
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-details-section-events")).toBeNull();
    expect(within(screen.getByTestId("capi-control-plane-details")).getByTestId("capi-details-spinner")).toBeDefined();
    await settle();

    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(ownKinds().sort()).toEqual(OTHER_KINDS);
  });

  it("show a KubeadmControlPlane over stores of their own once the filter drops its namespace, the spinner before, and never say that it is gone, though a refusal in another one holds back the KubeadmControlPlanes of the page (P15; SPEC-0004, P25)", async () => {
    const stores = servingTemplates(BOTH);
    const { kubeadmControlPlanes } = stores;

    if (kubeadmControlPlanes === undefined) throw new Error("The stub serves no KubeadmControlPlanes.");
    hold(stores, BOTH);
    holdInCluster(["healthy"]);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KUBEADM_ADDRESS)));
    kubeadmControlPlanes.failures = [refusal("kubeadmcontrolplanes", KAMAJI, GROUP)];
    await loadEvery([HEALTHY, KAMAJI]);

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(ownKinds()).toEqual([]);

    act(() => select([KAMAJI]));

    // Nothing passes from the reads of the page to those of the view.
    expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
    expect(within(screen.getByTestId("capi-control-plane-details")).getByTestId("capi-details-spinner")).toBeDefined();
    await settle();

    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(rowNames()).toEqual([]);
    expect(ownKinds()).toHaveLength(5);
  });

  it("show the error view of the host in the details alone when they throw, leave the list, and show the details of another control plane once it is opened, the boundary being keyed by the address", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    if (metadata === undefined) throw new Error("The stub of the metadata of the host draws nothing.");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation((props) => {
      if (props.object.getName() === KUBEADM_PLANE) throw new TypeError("the metadata failed");
      return metadata(props);
    });
    onTestFinished(() => {
      Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const { param } = await opened(KUBEADM_ADDRESS);
    const drawer = () => within(screen.getByTestId("capi-control-plane-details"));

    expect(drawer().getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);

    act(() => param.set(KAMAJI_ADDRESS));

    expect(drawer().queryByText("TypeError: the metadata failed")).toBeNull();
    expect(drawer().getByTestId("capi-control-plane-details-view")).toBeDefined();
  });

  it("leave no error of the details of one control plane of another provider over those of the next, the boundary being keyed by the address", async () => {
    const SECOND = "freelens-capi-kamaji-paused";

    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const { stores, param } = await opened("", ["kamaji-healthy", "kamaji-paused"]);
    const drawer = () => within(screen.getByTestId("capi-control-plane-details"));
    const [plane] = stores.kamajiControlPlanes.items;

    // The object of the first throws as the details read what the list does not: its link to the details of the host.
    Object.defineProperty(plane.metadata, "selfLink", {
      get: () => {
        throw new TypeError("the control plane failed");
      },
    });
    act(() => param.set(KAMAJI_ADDRESS));
    expect(drawer().getByText("TypeError: the control plane failed").className).toBe("ErrorBoundary");
    expect(drawer().queryByTestId("capi-control-plane-details-view")).toBeNull();
    expect(rowNames()).toHaveLength(2);

    act(() => param.set(`${GROUP}/KamajiControlPlane/${SECOND}/${SECOND}`));
    expect(drawer().queryByText("TypeError: the control plane failed")).toBeNull();
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
  });
});

describe("the details of a control plane of another provider outside the namespaces of the filter (SPEC-0011, P7, P14, P15)", () => {
  const PAUSED = "freelens-capi-kamaji-paused";
  const ADDRESS = `${GROUP}/KamajiControlPlane/${PAUSED}/${PAUSED}`;
  const drawer = () => within(screen.getByTestId("capi-control-plane-details"));
  const inCluster = (api: { apiBase: string }, items: HostObject[], failures: Error[] = []) =>
    host.cluster.set(api.apiBase, { items, failures: failures.map((error) => ({ namespace: PAUSED, error })) });
  // The Cluster of the set, whose reference names another control plane.
  const naming = (reference: Fields) =>
    objectsOf(["kamaji-paused"], "Cluster", (object) => withFields(object, "spec", { controlPlaneRef: reference }));

  // The page over the two sets, with the details of this address over what the cluster holds once `change` changed it.
  async function outside(change: () => void = () => undefined, address = ADDRESS, definitions = EVERY_DEFINITION) {
    const stores = serving(definitions);
    const param = detailsParam();

    hold(stores, BOTH);
    holdInCluster(["kamaji-paused"]);
    change();
    select([HEALTHY, KAMAJI]);
    render(pageOf(param));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);
    for (const store of Object.values(stores)) store.loadAll.mockClear();
    act(() => param.set(address));
    return { stores, param };
  }

  it("show every section over stores of their own in its namespace alone, never registered, the spinner before, and end these when they close", async () => {
    const { stores, param } = await outside();

    expect(title()).toBe(`KamajiControlPlane: ${PAUSED}`);
    expect(drawer().getByTestId("capi-details-spinner")).toBeDefined();
    for (let turn = 0; turn < 8; turn++) {
      await act(async () => undefined);
      expect(screen.queryByTestId("capi-details-unread")).toBeNull();
      expect(screen.queryByTestId("capi-details-unnamed")).toBeNull();
    }

    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);

    const built = ownStores();

    expect(ownKinds()[0]).toBe("Cluster");
    expect(ownKinds().sort()).toEqual(OTHER_KINDS);
    for (const { loadAll } of built) {
      expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[PAUSED]]);
    }
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const store of Object.values(stores)) expect(store.loadAll).not.toHaveBeenCalled();

    fireEvent.click(screen.getByTestId("capi-control-plane-details-close"));
    expect(param.get()).toBe("");
    for (const { subscribe } of built) {
      expect((subscribe.mock.calls[0][0].abortController as AbortController).signal.aborted).toBe(true);
    }
  });

  it("say that no Cluster of the namespace names it, from the Clusters alone", async () => {
    await outside(() =>
      inCluster(APIS.clusters, naming({ apiGroup: GROUP, kind: "KamajiControlPlane", name: "other" })),
    );
    await settle();

    expect(screen.getByTestId("capi-details-unnamed").textContent).toBe(
      `The address names no control plane: no Cluster of the namespace ${PAUSED}, which was read, names KamajiControlPlane ${PAUSED} as its control plane.`,
    );
    expect(ownKinds()).toEqual(["Cluster"]);
  });

  it("say that the Clusters that name it could not be read, with the answer and the permission, and read nothing more", async () => {
    await outside(() => inCluster(APIS.clusters, [], [refusal("clusters", PAUSED)]));
    await settle();

    const words = screen.getByTestId("capi-details-not-read").textContent;

    expect(words).toContain(
      "The Clusters of the namespace, which name the control planes of other providers, could not be read.",
    );
    expect(words).toContain(`The namespace ${PAUSED} cannot be read: you may not list its Clusters.`);
    expect(words).toContain("clusters.cluster.x-k8s.io is forbidden");
    expect(words).toContain(
      "get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster",
    );
    expect(ownKinds()).toEqual(["Cluster"]);
  });

  it("say that the objects of its kind could not be read, with the answer and the permission on the plural of its definition", async () => {
    await outside(() => inCluster(TREE_APIS.kamajiControlPlanes, [], [refusal("kamajicontrolplanes", PAUSED, GROUP)]));
    await settle();

    const words = screen.getByTestId("capi-details-not-read").textContent;

    expect(words).toContain(`The namespace ${PAUSED} cannot be read: you may not list its KamajiControlPlane objects.`);
    expect(words).toContain(`kamajicontrolplanes.${GROUP} is forbidden`);
    expect(words).toContain(`get, list and watch on kamajicontrolplanes of ${GROUP}`);
    expect(words).not.toContain("Clusters");
  });

  it("say that it is not in its namespace, which was read, though a Cluster names it", async () => {
    await outside(() => inCluster(TREE_APIS.kamajiControlPlanes, []));
    await settle();

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `The address names no control plane that the view read: no KamajiControlPlane ${PAUSED} in the namespace ${PAUSED}, which it read.`,
    );
  });

  it("say of a kind of Cluster API that a Cluster names as its control plane that it is none, and never read it", async () => {
    const reference = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig", name: "one" };

    await outside(
      () => inCluster(APIS.clusters, naming(reference)),
      `${reference.apiGroup}/${reference.kind}/${PAUSED}/${reference.name}`,
    );
    await settle();

    expect(screen.getByTestId("capi-details-no-control-plane").textContent).toContain("but a KubeadmConfig is none");
    expect(ownKinds()).toEqual(["Cluster"]);
  });

  it.each([
    ["the cluster serves no such kind", DEFINITIONS, "This cluster serves no such kind."],
    [
      "the cluster does not serve it at the version of its contract",
      [
        ...DEFINITIONS,
        definition(`kamajicontrolplanes.${GROUP}`, GROUP, "KamajiControlPlane", {
          "cluster.x-k8s.io/v1beta2": "v1alpha9",
        }),
      ],
      "This cluster does not serve this kind at the version that the contract label of its definition names.",
    ],
  ])("say why its kind could not be read, once a Cluster names it: %s", async (_, definitions, words) => {
    await outside(undefined, ADDRESS, definitions);
    await settle();

    expect([...screen.getByTestId("capi-details-unread").children].map((line) => line.textContent)).toEqual([
      `The KamajiControlPlane ${PAUSED} of the namespace ${PAUSED}, which a Cluster names as its control plane, could not be read.`,
      words,
    ]);
  });

  it("show the spinner while the definition of its kind is still read, then the control plane", async () => {
    await outside();
    // The definitions of the cluster load again, before the Clusters of the details have ended their load.
    runInAction(() => {
      host.crdStore.isLoaded = false;
      host.crdStore.items = [];
    });
    await settle();
    expect(drawer().getByTestId("capi-details-spinner")).toBeDefined();
    expect(screen.queryByTestId("capi-details-unread")).toBeNull();

    act(() =>
      runInAction(() => {
        host.crdStore.items = [...EVERY_DEFINITION];
        host.crdStore.isLoaded = true;
      }),
    );
    await settle();
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
  });

  it.each([
    [
      "is not there any more",
      TREE_APIS.kamajiControlPlanes,
      "This KamajiControlPlane is not there any more: what it showed is kept until the details close.",
      "KamajiControlPlane",
    ],
    [
      "no Cluster names any more",
      APIS.clusters,
      "No Cluster that the view read names this KamajiControlPlane any more: what it showed is kept until the details close.",
      "Cluster",
    ],
  ] as const)("keep what they showed of one that %s, with a line that says so", async (_, api, words, gone) => {
    await outside();
    await settle();

    const contents = () => OTHER_SECTIONS.map((id) => screen.getByTestId(id).textContent);
    const before = contents();
    const own = ownStores().find((store) => store.api.apiBase === api.apiBase) as unknown as {
      items: { replace(items: unknown[]): void };
    };

    act(() => runInAction(() => own.items.replace([])));
    await settle();

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(words);
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(contents()).toEqual(before.map(withScaleOff(gone)));
  });

  it("link the tenant of a KamajiControlPlane from a store of their own, the last one (SPEC-0028, P16, P17)", async () => {
    await outside(undefined, ADDRESS, [...EVERY_DEFINITION, TENANT_CONTROL_PLANES]);
    host.registerApi(TENANT_API, new FakeStore(TENANT_API));
    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    await settle();

    expect(ownKinds().at(-1)).toBe("TenantControlPlane");
    expect(within(screen.getByTestId("capi-control-plane-place-tenant")).getByRole("link").textContent).toBe(PAUSED);
  });
});

// SPEC-0028, P15 to P17, on the page of the control planes: a dependent store of the list, for the row Tenant alone.
describe("the tenant of a KamajiControlPlane in its details (SPEC-0011, P14; SPEC-0028, P16)", () => {
  // The page with the details of the KamajiControlPlane, in a cluster that serves the TenantControlPlanes.
  async function openedTenant(enabled: boolean) {
    const stores = serving([...EVERY_DEFINITION, TENANT_CONTROL_PLANES]);
    const tenants = new FakeStore(TENANT_API);

    host.registerApi(TENANT_API, tenants);
    tenants.set(objectsOf(["kamaji-healthy"], "TenantControlPlane"));
    if (enabled) host.enableExtension(KAMAJI_EXTENSION_NAME);
    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KAMAJI_ADDRESS)));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);
    return tenants;
  }

  const row = () => within(screen.getByTestId("capi-control-plane-place-tenant"));

  it("is text while the Kamaji extension is not enabled, and nothing of kamaji.clastix.io is read", async () => {
    const tenants = await openedTenant(false);

    expect(row().getByTestId("capi-details-tenant-not-enabled")).toBeDefined();
    expect(kindsOf(lastLayout())).not.toContain("TenantControlPlane");
    expect(tenants.loadAll).not.toHaveBeenCalled();
  });

  it("is the spinner while its store loads, then the link, through the last store of the page, which holds back no row", async () => {
    await openedTenant(true);

    expect(kindsOf(lastLayout()).at(-1)).toBe("TenantControlPlane");
    expect(row().getByTestId("capi-details-spinner")).toBeDefined();
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);

    await loadEvery([HEALTHY, KAMAJI], ["TenantControlPlane"]);
    expect(row().getByRole("link").textContent).toBe(KAMAJI);
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("follows its tenant in the store of the page: one that goes away is said so", async () => {
    const tenants = await openedTenant(true);

    await loadEvery([HEALTHY, KAMAJI], ["TenantControlPlane"]);
    act(() => tenants.set([]));

    expect(row().getByTestId("capi-details-tenant-not-found")).toBeDefined();
  });

  it("says a refusal in the notice over the list, with the permission, and as text in the row", async () => {
    const tenants = await openedTenant(true);

    tenants.failures = [refusal("tenantcontrolplanes", KAMAJI, "kamaji.clastix.io")];
    await loadEvery([HEALTHY, KAMAJI], ["TenantControlPlane"]);

    const notice = screen.getByTestId("capi-notice-kind-TenantControlPlane").textContent;

    expect(notice).toContain("get, list and watch on tenantcontrolplanes of kamaji.clastix.io");
    expect(notice).toContain("the details of a KamajiControlPlane of those namespaces show its tenant as text");
    expect(row().getByTestId("capi-details-tenant-not-read").textContent).toContain("is forbidden");
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
  });
});

// The filter by Cluster of the exit of M2, by the rule of P2; no view opens the page with it.
describe("the filter by Cluster (SPEC-0011, P2, The page and its sidebar entry; SPEC-0009, P5, P15)", () => {
  const chip = () => screen.queryByTestId("capi-control-planes-cluster-chip") as HTMLButtonElement | null;
  const header = () => screen.getByTestId("host-header").textContent ?? "";
  const words = (part: string) => screen.getByTestId(`capi-control-planes-${part}`).textContent;

  it("shows no chip without the parameter, and with it the control plane of that Cluster alone, counted in the header, of either provider, with the same stores and no list mounted again", async () => {
    const { cluster } = await opened();
    const mounts = host.layoutMounts;
    const adapters = adaptersOf(lastLayout());

    expect(chip()).toBeNull();
    for (const [address, name] of [
      [`${HEALTHY}/${HEALTHY}`, KUBEADM_PLANE],
      [`${KAMAJI}/${KAMAJI}`, KAMAJI],
    ]) {
      act(() => cluster.set(address));
      expect(rowNames()).toEqual([name]);
      expect(header()).toMatch(/1 item/);
      expect(header()).not.toMatch(/2 items/);
      expect(chip()?.textContent).toBe(`Cluster ${address.split("/")[1]}`);
      expect(chip()?.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${address.split("/")[1]}`);
    }
    // A button of the browser, which Enter and Space press as a click does.
    expect(chip()?.tagName).toBe("BUTTON");
    expect(chip()?.type).toBe("button");
    expect(adaptersOf(lastLayout())).toEqual(adapters);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("clears its own parameter once on a click on the chip, and gives the focus that the chip held to the search of the layout", async () => {
    const { cluster, param } = await opened("", BOTH, `${KAMAJI}/${KAMAJI}`);

    chip()?.focus();
    act(() => chip()?.click());

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(param.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
  });

  // jsdom runs no default of a key, so the case checks that the keys reach the chip untouched and makes the press of the
  // browser itself, as the pages of the other kinds do.
  it.each([
    ["Enter", { key: "Enter", code: "Enter" }],
    ["Space", { key: " ", code: "Space" }],
  ])(
    "clears its parameter once on the press that %s makes of the chip, and gives the focus to the search of the layout",
    async (_name, key) => {
      const { cluster } = await opened("", BOTH, `${KAMAJI}/${KAMAJI}`);
      const button = chip() as HTMLButtonElement;

      button.focus();
      expect(document.activeElement).toBe(button);
      expect(button.tabIndex).toBe(0);
      expect(fireEvent.keyDown(button, key)).toBe(true);
      expect(fireEvent.keyUp(button, key)).toBe(true);
      expect(cluster.clear).not.toHaveBeenCalled();

      act(() => button.click());

      expect(cluster.clear).toHaveBeenCalledTimes(1);
      expect(chip()).toBeNull();
      expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
      expect(document.activeElement).toBe(screen.getByTestId("host-search"));
    },
  );

  it("leaves the focus where it is when the chip did not hold it", async () => {
    await opened("", BOTH, `${KAMAJI}/${KAMAJI}`);
    nameOf(KAMAJI_ADDRESS).focus();
    act(() => chip()?.click());

    expect(document.activeElement).toBe(nameOf(KAMAJI_ADDRESS));
  });

  it("says that a Cluster has no control plane, in the singular, that its namespace is not selected, and that a value names no Cluster, as written", async () => {
    const { cluster } = await opened("", BOTH, `${KAMAJI}/another`);

    expect(rowNames()).toEqual([]);
    expect(words("empty")).toBe(`No control plane of another in ${KAMAJI}`);

    act(() => cluster.set("elsewhere/another"));
    expect(words("filter-outside")).toBe(
      "The namespace elsewhere of the Cluster another is not selected in the namespace filter, so the page has not read its control planes.",
    );

    act(() => cluster.set("no-slash"));
    expect(chip()?.textContent).toBe("Cluster no-slash");
    expect(words("filter-invalid")).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
    expect(rowNames()).toEqual([]);
  });

  it("names the Clusters when these are held back in the namespace of the filter, since they alone tell its control plane", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(), detailsParam(`${KAMAJI}/${KAMAJI}`)));
    if (stores.clusters !== undefined) {
      stores.clusters.set([]);
      stores.clusters.failures = [HEALTHY, KAMAJI].map((namespace) => refusal("clusters", namespace));
    }
    await loadEvery([HEALTHY, KAMAJI]);

    expect(words("filter-held")).toBe(
      `The Clusters of the namespace ${KAMAJI} could not be read, and are held back until a load of them ends well.`,
    );

    // The page read a control plane that the filter hides, so the notice of the refusal stands over the list.
    const notice = screen.getByTestId("capi-notice-list-restricted-cluster-x-k8s-io-Cluster");

    expect(screen.getByTestId("host-layout").contains(notice)).toBe(false);
  });

  it("shows its own spinner while the kind that the Cluster names is still to load, and none of the words, and says of another Cluster that it has none while that load runs, since the page read a control plane that it hides", async () => {
    const stores = serving();
    const cluster = detailsParam(`${KAMAJI}/${KAMAJI}`);

    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(), cluster));
    await loadEvery([HEALTHY, KAMAJI]);

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-control-planes-filter-pending")).toBeDefined();
    for (const part of ["empty", "filter-outside", "filter-held", "filter-unread"]) {
      expect(screen.queryByTestId(`capi-control-planes-${part}`)).toBeNull();
    }

    act(() => cluster.set(`${HEALTHY}/another`));
    expect(words("empty")).toBe(`No control plane of another in ${HEALTHY}`);
  });

  it("says that the cluster does not serve the KubeadmControlPlanes, for a Cluster that names one, and never that a load of them holds it back", async () => {
    const stores = serving(EVERY_DEFINITION, ["kubeadmControlPlanes"]);

    host.registerApi(OLDER_KUBEADM_CONTROL_PLANES_API, new FakeStore(OLDER_KUBEADM_CONTROL_PLANES_API));
    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(), detailsParam(`${HEALTHY}/${HEALTHY}`)));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    expect(rowNames()).toEqual([]);
    expect(words("filter-unread")).toBe(
      "This cluster serves no KubeadmControlPlane at controlplane.cluster.x-k8s.io/v1beta2.",
    );
    expect(screen.queryByTestId("capi-control-planes-filter-held")).toBeNull();
  });

  it("says why the kind of another provider that the Cluster names could not be read, in the words of the details", async () => {
    const stores = serving(DEFINITIONS);

    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KAMAJI_ADDRESS), detailsParam(`${KAMAJI}/${KAMAJI}`)));
    await loadEvery([HEALTHY, KAMAJI]);

    const lines = [...screen.getByTestId("capi-control-planes-filter-unread").children].map((line) => line.textContent);

    expect(lines).toEqual([
      `The KamajiControlPlane ${KAMAJI} of the namespace ${KAMAJI}, which a Cluster names as its control plane, could not be read.`,
      "This cluster serves no such kind.",
    ]);
    expect([...screen.getByTestId("capi-details-unread").children].map((line) => line.textContent)).toEqual(lines);
  });

  it("keeps the details of a control plane that it hides open, live, from the reads of the page", async () => {
    const { stores } = await opened(KUBEADM_ADDRESS, BOTH, `${KAMAJI}/${KAMAJI}`);

    expect(rowNames()).toEqual([KAMAJI]);
    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(ownKinds()).toEqual([]);

    act(() => stores.kubeadmControlPlanes?.set([]));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
  });

  it("evaluates again the control plane of the details that it hides, at the time that its status names (SPEC-0003, How a view uses it)", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(CAPTURE);

    const { stores } = await opened(KAMAJI_ADDRESS, BOTH, `${HEALTHY}/${HEALTHY}`);

    act(() =>
      stores.kamajiControlPlanes.set(
        objectsOf(["kamaji-healthy"], "KamajiControlPlane", (object) =>
          withFields(object, "metadata", {
            deletionTimestamp: new Date(Date.now()).toISOString(),
            finalizers: ["kamaji"],
            resourceVersion: "deleting",
          }),
        ),
      ),
    );

    const tone = () => screen.getByTestId("capi-details-activity").getAttribute("data-tone");
    const first = tone();

    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    act(() => {
      vi.advanceTimersByTime(60 * 60_000);
    });
    expect(tone()).not.toBe(first);
  });
});

describe("the templates of the infrastructure machines that the control planes name (SPEC-0011, The reads, The details, 10)", () => {
  const SCALING = "freelens-capi-scaling-up";
  const KINDS = ["Cluster", "KubeadmControlPlane", "KamajiControlPlane", "Machine", "MachineHealthCheck"];

  // The page over the sets given, in a cluster that serves the templates of the development provider, with what the read
  // of these ends with.
  async function openedWithTemplates(states: string[], failures: Error[] = []) {
    const namespaces = states.map((state) => `freelens-capi-${state}`);
    const stores = servingTemplates(failures.length === 0 ? states : []);
    const templates = stores.devMachineTemplates;

    hold(stores, states);
    templates.failures = failures;
    select(namespaces);
    render(pageOf(detailsParam(KUBEADM_ADDRESS)));
    await loadEvery(namespaces);
    // The kinds that a Cluster and a control plane name join once these are read.
    await loadEvery(namespaces, ["KamajiControlPlane", TEMPLATE_KIND]);
    return { templates, namespaces };
  }

  const reference = () => screen.getByTestId("capi-control-plane-infrastructure-reference");

  it("give one store for each kind, whatever the number of the control planes that name it, and link the template from the details", async () => {
    const { templates } = await openedWithTemplates(["healthy", "scaling-up", "kamaji-healthy"]);

    expect(rowNames()).toHaveLength(3);
    expect(kindsOf(lastLayout())).toEqual([...KINDS, TEMPLATE_KIND]);
    expect(templates.loadAll).toHaveBeenCalledTimes(1);
    expect(within(reference()).getByRole("link").getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(`/apis/test/${TEMPLATE_KIND}/${HEALTHY}/${HEALTHY}-rclml`)}`,
    );
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("give none for the control planes of another provider that name none", async () => {
    await openedWithTemplates(["kamaji-healthy"]);

    expect(kindsOf(lastLayout())).toEqual(KINDS);
  });

  // No fixture holds a `spec.machineTemplate` on a control plane of another provider (P14).
  it("give the store of the kind that a control plane of another provider names, and link the template from its section Machines", async () => {
    const stores = servingTemplates(["healthy"]);
    const infrastructureRef = {
      apiGroup: "infrastructure.cluster.x-k8s.io",
      kind: TEMPLATE_KIND,
      name: `${HEALTHY}-rclml`,
    };

    hold(stores, ["kamaji-healthy"]);
    stores.kamajiControlPlanes.set(
      objectsOf(["kamaji-healthy"], "KamajiControlPlane", (object) =>
        withFields(object, "spec", { machineTemplate: { spec: { infrastructureRef } } }),
      ),
    );
    stores.devMachineTemplates.set(
      objectsOf(["healthy"], TEMPLATE_KIND, (object) => withFields(object, "metadata", { namespace: KAMAJI })),
    );
    select([KAMAJI]);
    render(pageOf(detailsParam(KAMAJI_ADDRESS)));
    await loadEvery([KAMAJI]);
    await loadEvery([KAMAJI], ["KamajiControlPlane"]);
    await loadEvery([KAMAJI], [TEMPLATE_KIND]);

    expect(kindsOf(lastLayout())).toEqual([...KINDS, TEMPLATE_KIND]);
    expect(within(reference()).getByRole("link").textContent).toContain(infrastructureRef.name);
  });

  it("keep their store, and mount no list again, when the filter changes", async () => {
    await openedWithTemplates(["healthy", "scaling-up"]);

    const adapters = adaptersOf(lastLayout());
    const mounts = host.layoutMounts;

    act(() => select([SCALING]));
    await loadEvery([SCALING]);

    expect(rowNames()).toHaveLength(1);
    expect(adaptersOf(lastLayout())).toEqual(adapters);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("say a refusal over the list, with the permission alone, and why in their row, and change no row of the list", async () => {
    await openedWithTemplates(
      ["healthy"],
      [refusal("devmachinetemplates", HEALTHY, "infrastructure.cluster.x-k8s.io")],
    );

    const notice = screen.getByTestId(`capi-notice-kind-${TEMPLATE_KIND}`);
    const words = `devmachinetemplates.infrastructure.cluster.x-k8s.io is forbidden: cannot list resource "devmachinetemplates" in the namespace "${HEALTHY}"`;

    expect([...notice.querySelectorAll("p")].map((line) => line.textContent)).toEqual([
      words,
      "Reading them takes get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(cellOf(KUBEADM_PLANE, "health")).toBe("Healthy");
    expect(within(reference()).queryByRole("link")).toBeNull();
    expect(reference().textContent).toBe(`${TEMPLATE_KIND} ${HEALTHY}-rclml`);
    expect(screen.getByTestId("capi-control-plane-infrastructure-reference-unread").textContent).toBe(
      "Not read. Its kind could not be read in the namespace of the Cluster.",
    );
    expect(screen.getByTestId("capi-control-plane-infrastructure").textContent).toContain(words);
  });
});

describe("what the page never shows (SPEC-0011, P4, Safety; SPEC-0005, P20)", () => {
  it("shows no text of the kubeadm configuration of a KubeadmControlPlane, nor of the annotation in which kubectl apply copies it, in the list, in its tooltips, in the details or in the fields that the search matches", async () => {
    const marked = ["marked-content-of-a-file", "marked-hash-of-a-password", "marked-command"];
    const kubeadmConfigSpec = {
      files: [{ path: "/etc/kubernetes/some-file", content: marked[0] }],
      users: [{ name: "some-user", passwd: marked[1] }],
      preKubeadmCommands: [marked[2]],
    };
    const stores = serving();
    const holding = (object: Fields) => {
      const metadata = object.metadata as { annotations?: Record<string, string> };
      const applied = JSON.stringify({ spec: { kubeadmConfigSpec } });

      return withFields(withFields(object, "spec", { kubeadmConfigSpec }), "metadata", {
        annotations: { ...metadata.annotations, "kubectl.kubernetes.io/last-applied-configuration": applied },
      });
    };

    hold(stores, ["healthy"]);
    stores.kubeadmControlPlanes?.set(objectsOf(["healthy"], "KubeadmControlPlane", holding));
    select([HEALTHY]);
    render(pageOf(detailsParam(KUBEADM_ADDRESS)));
    await loadEvery([HEALTHY]);

    const { items, searchFilters } = lastLayout();
    const shown = [
      document.documentElement.outerHTML,
      JSON.stringify(searchFilters.flatMap((filter) => filter(items[0]))),
    ].join("\n");

    // The object of the row holds them, and the details of it are open.
    expect(JSON.stringify(items[0])).toContain(marked[0]);
    expect(title()).toBe(`KubeadmControlPlane: ${KUBEADM_PLANE}`);
    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(screen.getByTestId("capi-control-plane-kubeadm-configuration").textContent).toContain("not shown");
    for (const text of marked) expect(shown).not.toContain(text);
    // The annotation is said as held, by its key alone, and the metadata of the host, whose stub draws no annotation,
    // are asked for none.
    expect(screen.getByTestId("capi-details-annotation-held").textContent).toBe(
      "kubectl.kubernetes.io/last-applied-configuration: held, and not shown, since it copies the spec of the object as it was applied",
    );
    for (const meta of screen.getAllByTestId("host-meta")) {
      expect(meta.dataset.fields?.split(" ")).not.toContain("annotations");
    }
  });

  it.each(["FailedInitialization", "FailedScaleUp"])(
    "keeps back the message of an event %s about a KubeadmControlPlane, in which its controller can repeat that configuration, says so in its place, and shows every other message (SPEC-0017, P4)",
    async (reason) => {
      const marked = "marked-content-of-a-file";
      const { param } = await opened();
      const plane = planeOf(KUBEADM_PLANE);

      await openWithEvents(param, KUBEADM_ADDRESS, [
        eventOf(plane, "a", { type: "Warning", reason, message: `files[0]: Invalid value: {"content":"${marked}"}` }),
        eventOf(plane, "b", { type: "Warning", reason: "ControlPlaneUnhealthy" }),
      ]);

      expect(screen.getByTestId("capi-events-newest-warning").textContent).toBe(`Newest warning: ${reason}`);
      expect(eventMessages()).toEqual([
        "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.",
        "b",
      ]);
      expect(document.documentElement.outerHTML).not.toContain(marked);
    },
  );
});

describe("the states of the page (SPEC-0011, The states that are not the happy one; SPEC-0004, P20, P25, P26, P34)", () => {
  it("say, under the title alone, that the host is checking, that Cluster API is not installed, or that it serves Clusters at an older version alone, told from the Clusters", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-control-planes-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Control Planes");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    // The KubeadmControlPlanes alone do not tell it: a cluster that serves no Cluster has no Cluster API.
    runInAction(() => {
      host.crdStore.items = [DEFINITIONS[1]];
      host.crdStore.isLoaded = true;
    });
    host.registerApi(APIS.kubeadmControlPlanes, new FakeStore(APIS.kubeadmControlPlanes));
    render(pageOf());
    expect(screen.getByTestId("capi-control-planes-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no Cluster at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = DEFINITIONS;
    });
    host.registerApi({
      ...APIS.clusters,
      apiVersionWithGroup: "cluster.x-k8s.io/v1beta1",
      apiBase: "/apis/cluster.x-k8s.io/v1beta1/clusters",
    });
    render(pageOf());
    expect(screen.getByTestId("capi-control-planes-older").textContent).toBe(
      "This cluster serves Clusters at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("follows when the host registers the API of Clusters after the page rendered", () => {
    runInAction(() => {
      host.crdStore.items = EVERY_DEFINITION;
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-control-planes-checking")).toBeDefined();

    act(() => {
      serve();
    });

    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("say over the list that the cluster serves the KubeadmControlPlanes at v1beta1 alone, read none of them, and list the control planes of the other providers, with the words of its details", async () => {
    const stores = serving(EVERY_DEFINITION, ["kubeadmControlPlanes"]);
    const older = new FakeStore(OLDER_KUBEADM_CONTROL_PLANES_API);

    host.registerApi(OLDER_KUBEADM_CONTROL_PLANES_API, older);
    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KUBEADM_ADDRESS)));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    const [first] = screen.getAllByTestId(/^capi-notice-list-/);

    expect(first.getAttribute("data-testid")).toBe(
      "capi-notice-list-older-controlplane-cluster-x-k8s-io-KubeadmControlPlane",
    );
    expect(first.textContent).toBe(
      "This cluster serves KubeadmControlPlanes at v1beta1 alone, which this extension does not read: it reads controlplane.cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
    expect(rowNames()).toEqual([KAMAJI]);
    expect(kindsOf(lastLayout())).toEqual(["Cluster", "KamajiControlPlane", "Machine", "MachineHealthCheck"]);
    expect(older.loadAll).not.toHaveBeenCalled();
    expect(screen.getByTestId("capi-details-not-served").textContent).toBe(
      "This cluster serves no KubeadmControlPlane at controlplane.cluster.x-k8s.io/v1beta2.",
    );
  });

  it("say nothing of the KubeadmControlPlanes in a cluster that does not serve them, which runs the control planes of another provider alone and lacks nothing", async () => {
    const stores = serving([DEFINITIONS[0], KAMAJI_CONTROL_PLANES], ["kubeadmControlPlanes"]);

    hold(stores, ["kamaji-healthy"]);
    select([KAMAJI]);
    render(pageOf());
    await loadEvery([KAMAJI]);
    await loadEvery([KAMAJI], ["KamajiControlPlane"]);

    expect(rowNames()).toEqual([KAMAJI]);
    expect(screen.queryAllByTestId(/^capi-notice-/)).toHaveLength(0);
  });

  it("say Empty once nothing can still bring a row, the spinner of the host before each load that may, and give the host no words of its own to replace while a control plane is a row", async () => {
    const stores = serving();

    hold(stores, ["kamaji-healthy"]);
    select([KAMAJI]);
    render(pageOf());

    const spinning = () => {
      expect(lastLayout().isReady).toBe(false);
      expect(lastLayout().tableProps.noItems).toBeUndefined();
      expect(screen.getByTestId("host-spinner")).toBeDefined();
      // No count before the list is ready, never "0 items", the marks of the host kept (SPEC-0004, P25).
      expect(screen.getByTestId("host-header").textContent).not.toContain("item");
      expect(within(screen.getByTestId("host-header")).getByTestId("host-mark")).toBeDefined();
    };

    spinning();
    await loadEvery([KAMAJI], ["KubeadmControlPlane"]);
    // The Clusters may name a control plane of another provider.
    spinning();
    stores.kamajiControlPlanes.set([]);
    await loadEvery([KAMAJI], ["Cluster"]);
    // The Cluster names a kind whose store has not loaded yet.
    expect(kindsOf(lastLayout())).toContain("KamajiControlPlane");
    spinning();
    await loadEvery([KAMAJI], ["KamajiControlPlane"]);

    expect(lastLayout().isReady).toBe(true);
    expect(screen.getByTestId("capi-control-planes-empty").textContent).toBe(
      "No control planes in the selected namespaces",
    );
    expect(screen.getByTestId("host-header").textContent).toContain("0 items");

    // With a row, a search that matches none shows the words of the host, with the reset of its filters.
    act(() => stores.kamajiControlPlanes.set(objectsOf(["kamaji-healthy"], "KamajiControlPlane")));
    expect(rowNames()).toEqual([KAMAJI]);
    expect(lastLayout().tableProps.noItems).toBeUndefined();
  });

  it("wait with the spinner for a definition that may bring a row, that of a kind that a Cluster names and that of the KubeadmControlPlanes, whose API the host is still registering", async () => {
    // The definition of the kind that the Cluster names is asked by its name, and its answer has not come.
    const stores = serving(DEFINITIONS);
    let answer: (value: HostObject) => void = () => undefined;

    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.crdGet.mockImplementation(() => new Promise((resolve) => (answer = resolve)));
    hold(stores, ["kamaji-healthy"]);
    stores.kamajiControlPlanes.set([]);
    select([KAMAJI]);
    render(pageOf());
    await loadEvery([KAMAJI]);

    expect(host.crdGet.mock.calls).toEqual([["kamajicontrolplanes.controlplane.cluster.x-k8s.io"]]);
    expect(lastLayout().isReady).toBe(false);

    await act(async () => answer(KAMAJI_CONTROL_PLANES));
    await loadEvery([KAMAJI], ["KamajiControlPlane"]);
    expect(lastLayout().isReady).toBe(true);
    cleanup();
    host.reset();

    // The definition of the KubeadmControlPlanes is there, and the host has registered no API of them yet.
    serving(EVERY_DEFINITION, ["kubeadmControlPlanes"]);
    select([HEALTHY]);
    render(pageOf());
    await loadEvery([HEALTHY]);
    expect(lastLayout().isReady).toBe(false);
    expect(screen.queryByTestId("capi-control-planes-empty")).toBeNull();

    act(() => host.registerApi(APIS.kubeadmControlPlanes, new FakeStore(APIS.kubeadmControlPlanes)));
    await loadEvery([HEALTHY]);
    expect(screen.getByTestId("capi-control-planes-empty")).toBeDefined();
  });

  it("say a refusal of the Clusters over the list, once, with its permission and with what the page cannot find, and keep the KubeadmControlPlanes with their Cluster as the text of its label", async () => {
    const stores = serving();

    hold(stores, BOTH);
    stores.clusters?.set([]);
    select([HEALTHY, KAMAJI]);
    render(pageOf());
    stores.clusters && (stores.clusters.failures = [refusal("clusters", HEALTHY), refusal("clusters", KAMAJI)]);
    await loadEvery([HEALTHY, KAMAJI]);

    const notices = screen.getAllByTestId("capi-notice-list-restricted-cluster-x-k8s-io-Cluster");

    expect(notices).toHaveLength(1);
    expect(notices[0].textContent).toMatch(/You may not list the Clusters of the namespaces that the filter selects/);
    expect(notices[0].textContent).toMatch(/clusters\.cluster\.x-k8s\.io is forbidden/);
    expect(notices[0].textContent).toMatch(/get, list and watch on clusters of cluster\.x-k8s\.io/);
    expect(notices[0].textContent).toMatch(
      /the page cannot find the control planes of other providers, which only a Cluster names, in the namespaces that could not be read, and the Cluster of a control plane is the text of its label\./,
    );
    expect(within(screen.getByTestId("host-layout")).queryByTestId(/^capi-notice-/)).toBeNull();
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(within(rowOf(KUBEADM_PLANE)).queryByTestId("capi-control-plane-cluster-link")).toBeNull();
    expect(cellOf(KUBEADM_PLANE, "cluster")).toBe(HEALTHY);
    expect(linesOf(KUBEADM_PLANE, "cluster")[0]).toBe(
      "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
    );
    expect(screen.getByTestId("host-header").textContent).toContain("1 item");
  });

  it("keep the control planes of another provider in a namespace that was read when the Clusters of another were refused, and say in the details which of the two was read (SPEC-0004, P25)", async () => {
    const stores = serving();
    const param = detailsParam();

    hold(stores, BOTH);
    // The host empties the namespace whose list failed, and that one alone.
    stores.clusters?.set(objectsOf(["kamaji-healthy"], "Cluster"));
    select([HEALTHY, KAMAJI]);
    render(pageOf(param));
    stores.clusters && (stores.clusters.failures = [refusal("clusters", HEALTHY)]);
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    expect(screen.getByTestId("capi-notice-list-partial-cluster-x-k8s-io-Cluster").textContent).toMatch(
      /The Clusters could not all be read/,
    );
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
    // The Clusters are still held back for the cell and for the status, as on the pages of the other kinds.
    expect(cellOf(KAMAJI, "cluster")).toBe(KAMAJI);
    expect(within(rowOf(KAMAJI)).queryByTestId("capi-control-plane-cluster-link")).toBeNull();

    act(() => param.set(KAMAJI_ADDRESS));

    expect(title()).toBe(`KamajiControlPlane: ${KAMAJI}`);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");

    act(() => param.set(`${GROUP}/KamajiControlPlane/${KAMAJI}/another`));

    expect(screen.getByTestId("capi-details-unnamed").textContent).toBe(
      `The address names no control plane: no Cluster of the namespace ${KAMAJI}, which was read, names KamajiControlPlane another as its control plane.`,
    );

    act(() => param.set(`${GROUP}/KamajiControlPlane/${HEALTHY}/another`));

    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The Clusters of the namespace ${HEALTHY}, which name the control planes of other providers, could not be read, and are held back until a load of them ends well.`,
    );
  });

  it("keep a control plane of another provider and its open details through a refresh of the Clusters that failed, its Cluster the text of its label, and a link again once the reload works (SPEC-0004, P25, P26)", async () => {
    const { stores } = await opened(KAMAJI_ADDRESS);
    const link = () => within(rowOf(KAMAJI)).queryByTestId("capi-control-plane-cluster-link");

    expect(link()).not.toBeNull();
    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });

    // The reload after a 410 fails: the store keeps what it had, and tries it again.
    act(() => stores.clusters?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    const notice = screen.getByTestId("capi-notice-list-refresh-cluster-x-k8s-io-Cluster").textContent;

    expect(notice).toMatch(/The Clusters could not be read again, at/);
    expect(notice).toMatch(/Until they can be read again, the Cluster of a control plane is the text of its label\./);
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
    expect(link()).toBeNull();
    expect(cellOf(KAMAJI, "cluster")).toBe(KAMAJI);
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");

    act(() => stores.clusters?.recoverReload());

    expect(screen.queryByTestId("capi-notice-list-refresh-cluster-x-k8s-io-Cluster")).toBeNull();
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
    expect(link()).not.toBeNull();
  });

  it("say the first refusal in the place of the rows, and not counted in the header, when no control plane could be read, the other over the list", async () => {
    const stores = serving();

    select([HEALTHY]);
    render(pageOf());
    stores.clusters && (stores.clusters.failures = [refusal("clusters", HEALTHY)]);
    stores.kubeadmControlPlanes &&
      (stores.kubeadmControlPlanes.failures = [refusal("kubeadmcontrolplanes", HEALTHY, GROUP)]);
    await loadEvery([HEALTHY]);

    const inPlace = within(screen.getByTestId("host-layout")).getByTestId(/^capi-notice-/);
    const kubeadm = screen.getByTestId("capi-notice-list-restricted-controlplane-cluster-x-k8s-io-KubeadmControlPlane");

    expect(inPlace.getAttribute("data-testid")).toBe("capi-notice-list-restricted-cluster-x-k8s-io-Cluster");
    expect(screen.getByTestId("host-layout").contains(kubeadm)).toBe(false);
    expect(kubeadm.textContent).toMatch(
      /get, list and watch on kubeadmcontrolplanes of controlplane\.cluster\.x-k8s\.io/,
    );
    expect(within(screen.getByTestId("host-header")).getByTestId("capi-control-planes-not-counted").textContent).toBe(
      "not counted",
    );
    // The mark of the host for both stays beside it (SPEC-0004, P19).
    expect(
      within(screen.getByTestId("host-header")).getByTestId("kube-object-list-layout-load-errors").dataset.errors,
    ).toBe("Failed to load the clusters\nFailed to load the kubeadmcontrolplanes");
    expect(screen.queryByTestId("capi-control-planes-empty")).toBeNull();
  });

  it("say a refusal of the KubeadmControlPlanes over the list with its permission, and keep the control planes of the other providers", async () => {
    const stores = serving();

    hold(stores, BOTH);
    stores.kubeadmControlPlanes?.set([]);
    select([HEALTHY, KAMAJI]);
    render(pageOf());
    stores.kubeadmControlPlanes &&
      (stores.kubeadmControlPlanes.failures = [HEALTHY, KAMAJI].map((namespace) =>
        refusal("kubeadmcontrolplanes", namespace, GROUP),
      ));
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    const notice = screen.getByTestId(
      "capi-notice-list-restricted-controlplane-cluster-x-k8s-io-KubeadmControlPlane",
    ).textContent;

    expect(notice).toMatch(/You may not list the KubeadmControlPlanes of the namespaces that the filter selects/);
    expect(notice).toMatch(/kubeadmcontrolplanes\.controlplane\.cluster\.x-k8s\.io is forbidden/);
    expect(notice).toMatch(/get, list and watch on kubeadmcontrolplanes of controlplane\.cluster\.x-k8s\.io/);
    expect(notice).toMatch(/The list holds none of those that could not be read\./);
    expect(rowNames()).toEqual([KAMAJI]);
  });

  it("say a refusal of a kind of another provider with the kind and the permission on its resource, the plural of its definition, and keep the KubeadmControlPlanes", async () => {
    const stores = serving();

    hold(stores, BOTH);
    select([HEALTHY, KAMAJI]);
    render(pageOf());
    await loadEvery([HEALTHY, KAMAJI]);
    stores.kamajiControlPlanes.set([]);
    stores.kamajiControlPlanes.failures = [HEALTHY, KAMAJI].map((namespace) =>
      refusal("kamajicontrolplanes", namespace, GROUP),
    );
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    const notice = screen.getByTestId(
      "capi-notice-list-restricted-controlplane-cluster-x-k8s-io-KamajiControlPlane",
    ).textContent;

    expect(notice).toMatch(/get, list and watch on kamajicontrolplanes of controlplane\.cluster\.x-k8s\.io/);
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
  });

  it("say that the definition of a kind of another provider could not be read, with the answer of the cluster and the permission, in the notice of the kind and in the details of one of its control planes, and give the kind no store (SPEC-0004, P18)", async () => {
    const stores = serving();

    hold(stores, BOTH);
    // The user may not list the definitions, and the GET of the definition of the kind, by its name, is refused too.
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.crdGet.mockRejectedValue(
      new Error("Failed to get the definition", {
        cause: { kind: "Status", code: 403, message: "customresourcedefinitions is forbidden: cannot get it" },
      }),
    );
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KAMAJI_ADDRESS)));
    await loadEvery([HEALTHY, KAMAJI]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

    const permission =
      "Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.";
    const notice = screen.getByTestId(
      "capi-notice-list-unread-controlplane-cluster-x-k8s-io-KamajiControlPlane",
    ).textContent;

    expect(host.crdGet.mock.calls).toEqual([["kamajicontrolplanes.controlplane.cluster.x-k8s.io"]]);
    expect(notice).toContain("customresourcedefinitions is forbidden: cannot get it");
    expect(notice).toContain(permission);
    expect(notice).toContain("The list holds none of those that could not be read.");
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(kindsOf(lastLayout())).not.toContain("KamajiControlPlane");
    expect(stores.kamajiControlPlanes.loadAll).not.toHaveBeenCalled();
    expect([...screen.getByTestId("capi-details-unread").children].map((line) => line.textContent)).toEqual([
      `The KamajiControlPlane ${KAMAJI} of the namespace ${KAMAJI}, which a Cluster names as its control plane, could not be read.`,
      "customresourcedefinitions is forbidden: cannot get it",
      permission,
    ]);
  });

  it("say that the cluster does not serve a kind of another provider at the version of its contract, in the notice of the kind and in the details", async () => {
    // The definition is there, and the host registered no API at the version that its label names.
    const stores = serve(undefined, EVERY_DEFINITION) as Stores;
    const words =
      "This cluster does not serve this kind at the version that the contract label of its definition names.";

    stores.clusters?.set(objectsOf(BOTH, "Cluster"));
    stores.kubeadmControlPlanes?.set(objectsOf(BOTH, "KubeadmControlPlane"));
    select([HEALTHY, KAMAJI]);
    render(pageOf(detailsParam(KAMAJI_ADDRESS)));
    await loadEvery([HEALTHY, KAMAJI]);

    expect(
      screen.getByTestId("capi-notice-list-unread-controlplane-cluster-x-k8s-io-KamajiControlPlane").textContent,
    ).toContain(words);
    expect(screen.getByTestId("capi-details-unread").textContent).toContain(words);
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
  });

  it("say a refusal of the Machines with what the rows leave out, and keep the rows, their Activity Unknown and never Idle, their counters and their Status as the control plane reports them (SPEC-0003, P1)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf());
    stores.machines && (stores.machines.failures = [refusal("machines", HEALTHY)]);
    await loadEvery([HEALTHY]);

    const notice = screen.getByTestId("capi-notice-kind-Machine").textContent;

    expect(notice).toMatch(/get, list and watch on machines of cluster\.x-k8s\.io/);
    expect(notice).toMatch(/the control planes of those namespaces are evaluated without them/);
    expect(cellOf(KUBEADM_PLANE, "activity")).toBe("Unknown");
    expect(tooltipOf(KUBEADM_PLANE, "activities")).not.toMatch(/Idle/);
    expect(cellOf(KUBEADM_PLANE, "replicas")).toBe("1/1");
    expect(cellOf(KUBEADM_PLANE, "status")).toBe("Available");
  });

  it("say Partial over the list when rows of the kind remain, and Failed, with the error of the client of the host, when every namespace failed", async () => {
    const stores = serving();

    hold(stores, ["healthy", "paused"]);
    stores.kubeadmControlPlanes?.set(objectsOf(["healthy"], "KubeadmControlPlane"));
    select([HEALTHY, "freelens-capi-paused"]);
    render(pageOf());
    stores.kubeadmControlPlanes &&
      (stores.kubeadmControlPlanes.failures = [refusal("kubeadmcontrolplanes", "freelens-capi-paused", GROUP)]);
    await loadEvery([HEALTHY, "freelens-capi-paused"]);

    expect(
      screen.getByTestId("capi-notice-list-partial-controlplane-cluster-x-k8s-io-KubeadmControlPlane").textContent,
    ).toMatch(/The KubeadmControlPlanes could not all be read/);
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    cleanup();

    const again = serving();

    select([HEALTHY]);
    render(pageOf());
    again.kubeadmControlPlanes && (again.kubeadmControlPlanes.failures = [new Error("Failed to load: timeout")]);
    await loadEvery([HEALTHY]);

    const failed = within(screen.getByTestId("host-layout")).getByTestId(
      "capi-notice-list-failed-controlplane-cluster-x-k8s-io-KubeadmControlPlane",
    ).textContent;

    expect(failed).toMatch(/The KubeadmControlPlanes could not be read/);
    expect(failed).toMatch(/timeout/);
  });

  it.each([
    { kind: "Cluster", resource: "clusters", group: "cluster.x-k8s.io", name: "clusters" },
    { kind: "KubeadmControlPlane", resource: "kubeadmcontrolplanes", group: GROUP, name: "kubeadmControlPlanes" },
    { kind: "KamajiControlPlane", resource: "kamajicontrolplanes", group: GROUP, name: "kamajiControlPlanes" },
    { kind: "Machine", resource: "machines", group: "cluster.x-k8s.io", name: "machines" },
    { kind: "MachineHealthCheck", resource: "machinehealthchecks", group: "cluster.x-k8s.io", name: "healthChecks" },
  ] as const)(
    "show in the header the mark of the host for a list of the kind $kind that failed in one namespace, which the layout draws from the loadErrors that the adapter of the kind hands on, until a load of it ends well (SPEC-0004, P19)",
    async ({ kind, resource, group, name }) => {
      const { stores, namespaces } = await opened();
      const mark = () => within(screen.getByTestId("host-header")).queryByTestId("kube-object-list-layout-load-errors");

      expect(mark()).toBeNull();
      stores[name] && (stores[name].failures = [refusal(resource, HEALTHY, group)]);
      await loadEvery(namespaces, [kind]);

      expect(mark()?.dataset.errors).toBe(`Failed to load the ${resource}`);

      await loadEvery(namespaces, [kind]);

      expect(mark()).toBeNull();
    },
  );

  it("keep the rows of a refresh that failed, the reload after a 410, and say over them when and why until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened("", ["healthy"]);
    const adapter = lastLayout().dependentStores.find(({ api }) => api.kind === "KubeadmControlPlane");
    const refreshed = "capi-notice-list-refresh-controlplane-cluster-x-k8s-io-KubeadmControlPlane";

    adapter?.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() =>
      stores.kubeadmControlPlanes?.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })),
    );

    const notice = screen.getByTestId(refreshed).textContent;

    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(notice).toMatch(/The KubeadmControlPlanes could not be read again, at/);
    expect(notice).toMatch(/socket hang up/);
    // The words of a load that failed, whose namespaces the host empties, are not those of a refresh.
    expect(notice).not.toMatch(/The list holds none/);

    act(() => stores.kubeadmControlPlanes?.recoverReload());

    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(screen.queryByTestId(refreshed)).toBeNull();
  });

  it("say over the list, with rows and without, that the host read it once over the whole cluster and does not follow it (SPEC-0004, P34)", async () => {
    const stores = serving();

    hold(stores, ["healthy"]);
    select([HEALTHY, "default"], true);
    runInAction(() => {
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery([HEALTHY, "default"]);

    // The read of the providers, read over the whole cluster by the same identity, is not followed either: one notice
    // says both (SPEC-0006, P20).
    expect(screen.getByTestId("capi-notice-list-not-followed").textContent).toMatch(
      /This list and the controllers of the providers were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed/,
    );
    expect(rowNames()).toEqual([KUBEADM_PLANE]);

    act(() => stores.kubeadmControlPlanes?.set([]));

    expect(screen.getByTestId("capi-notice-list-not-followed")).toBeDefined();
    expect(screen.getByTestId("capi-control-planes-empty")).toBeDefined();
  });
});

// The page is bound by the budget of the watches of a page as every other (SPEC-0004, P19), with its own kinds: the
// Clusters, the KubeadmControlPlanes, the Machines and the MachineHealthChecks from its start, which take the 200
// watches of the budget in 50 namespaces; each kind of another provider that a Cluster names; and, the last that it
// follows, each kind of infrastructure template that a KubeadmControlPlane names. One of either makes the namespaces
// 40, and one of both, those of the fixtures here, 33.
describe("the budget of the watches of the page (SPEC-0004, P19, P34; SPEC-0011, The reads)", () => {
  const PAUSED = "freelens-capi-paused";
  const KAMAJI_PAUSED = "freelens-capi-kamaji-paused";
  const noticeIds = () =>
    [...document.querySelectorAll('[data-testid^="capi-notice-"]')].map((notice) => notice.getAttribute("data-testid"));

  // The namespaces that each store of the page was asked, load by load, for the stores that were asked any.
  const askedOf = (stores: Stores) =>
    Object.fromEntries(
      Object.values(stores)
        .filter((store) => store.loadAll.mock.calls.length > 0)
        .map((store) => [store.api.kind, store.loadAll.mock.calls.map(([options]) => options?.namespaces)]),
    );

  it("reads every namespace over the whole cluster in the place of those of the filter, in every store, once the kinds that a Cluster and a control plane name take the page past it, with no word of it, and lists and marks nothing of a namespace that the filter does not select, whose control planes open over stores of their own (P15)", async () => {
    const stores = servingTemplates([...BOTH, "paused", "kamaji-paused"]);
    // Four kinds in 45 namespaces are 180 watches, and six 270.
    const filter = [HEALTHY, KAMAJI, ...more(43)];
    const known = [...filter, PAUSED, KAMAJI_PAUSED, "default"];
    const param = detailsParam();
    const rows = () => screen.getAllByTestId("host-row").map((row) => row.innerHTML);

    hold(stores, [...BOTH, "paused", "kamaji-paused"]);
    selectAmong(known, [HEALTHY, KAMAJI]);
    render(pageOf());
    await loadEvery([HEALTHY, KAMAJI]);
    await loadEvery([HEALTHY, KAMAJI], ["KamajiControlPlane"]);

    const alone = rows();

    cleanup();
    for (const store of Object.values(stores)) store.loadAll.mockClear();
    selectAmong(known, filter);
    render(pageOf(param));
    await loadEvery(filter);
    // The two kinds joined, and the layout mounted again, which loads every store anew.
    await loadEvery(filter);

    expect(askedOf(stores)).toEqual({
      Cluster: [filter, known],
      KubeadmControlPlane: [filter, known],
      Machine: [filter, known],
      MachineHealthCheck: [filter, known],
      KamajiControlPlane: [known],
      DevMachineTemplate: [known],
    });
    expect(stores.kubeadmControlPlanes?.items).toHaveLength(2);
    expect(stores.kamajiControlPlanes.items).toHaveLength(2);
    expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
    expect(rows()).toEqual(alone);
    expect(screen.getByTestId("host-header").textContent).toMatch(/2 items/);
    expect(noticeIds()).toEqual([]);

    // The stores of the page hold these two, and the page shows neither: it follows nothing of their namespaces.
    const [paused] = objectsOf(["paused"], "KubeadmControlPlane");

    holdInCluster(["paused", "kamaji-paused"]);
    act(() => param.set(`${GROUP}/KamajiControlPlane/${KAMAJI_PAUSED}/${KAMAJI_PAUSED}`));
    await settle();
    expect(title()).toBe(`KamajiControlPlane: ${KAMAJI_PAUSED}`);
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(ownKinds().sort()).toEqual(OTHER_KINDS);
    for (const { loadAll } of ownStores()) {
      expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[KAMAJI_PAUSED]]);
    }

    const before = ownStores().length;

    act(() => param.set(`${GROUP}/KubeadmControlPlane/${PAUSED}/${paused.getName()}`));
    // From stores of their own, though that of the page holds the object: the spinner first.
    expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
    await settle();
    expect(title()).toBe(`KubeadmControlPlane: ${paused.getName()}`);
    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(ownStores().slice(before)).toHaveLength(5);
    for (const { loadAll } of ownStores().slice(before)) {
      expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[PAUSED]]);
    }
    expect(rows()).toEqual(alone);
  });

  it("counts the kind of the infrastructure templates that a KubeadmControlPlane names, which alone takes the page past it (SPEC-0011, The reads)", async () => {
    const stores = servingTemplates(["healthy"]);
    // Four kinds in 45 namespaces are 180 watches, and five 225.
    const filter = [HEALTHY, ...more(44)];
    const known = [...filter, "default"];

    hold(stores, ["healthy"]);
    selectAmong(known, filter);
    render(pageOf());
    await loadEvery(filter);
    await loadEvery(filter);

    expect(askedOf(stores)).toEqual({
      Cluster: [filter, known],
      KubeadmControlPlane: [filter, known],
      Machine: [filter, known],
      MachineHealthCheck: [filter, known],
      DevMachineTemplate: [known],
    });
    expect(rowNames()).toEqual([KUBEADM_PLANE]);
    expect(noticeIds()).toEqual([]);
  });

  it.each([
    {
      naming: "a Cluster",
      kind: "KamajiControlPlane",
      selected: HEALTHY,
      outside: KAMAJI,
      kinds: ["Cluster", "KubeadmControlPlane", "Machine", "MachineHealthCheck", TEMPLATE_KIND],
      row: KUBEADM_PLANE,
    },
    {
      naming: "a KubeadmControlPlane",
      kind: TEMPLATE_KIND,
      selected: KAMAJI,
      outside: HEALTHY,
      kinds: ["Cluster", "KubeadmControlPlane", "KamajiControlPlane", "Machine", "MachineHealthCheck"],
      row: KAMAJI,
    },
  ])(
    "reads no $kind that only $naming of a namespace outside the filter names, though the store of the page holds it",
    async ({ kind, selected, outside, kinds, row }) => {
      const stores = servingTemplates(BOTH);
      // Four kinds in 51 namespaces are 204 watches.
      const filter = [selected, ...more(50)];
      const known = [...filter, outside, "default"];

      hold(stores, BOTH);
      selectAmong(known, filter);
      render(pageOf());
      await loadEvery(filter);
      await loadEvery(filter);

      expect(stores.clusters?.items).toHaveLength(2);
      expect(stores.kubeadmControlPlanes?.items).toHaveLength(1);
      expect(kindsOf(lastLayout())).toEqual(kinds);
      expect(Object.keys(askedOf(stores)).sort()).toEqual([...kinds].sort());
      // Each of them every namespace, in every load, which is what brings the one outside the filter into the stores.
      for (const asked of Object.values(askedOf(stores)).flat()) expect(asked).toEqual(known);
      expect(askedOf(stores)).not.toHaveProperty(kind);
      expect(host.crdGet).not.toHaveBeenCalled();
      expect(rowNames()).toEqual([row]);
      expect(noticeIds()).toEqual([]);
    },
  );

  describe("in the details of a KubeadmControlPlane, its Machines and the state of their remediation (SPEC-0011, P10, P12)", () => {
    const SET = "control-plane-remediating";
    const SELECTED = `freelens-capi-${SET}`;
    const OUTSIDE = "outside";
    const ADDRESS = `${GROUP}/KubeadmControlPlane/${SELECTED}/${SELECTED}-r8m2q`;
    // Four kinds in 51 namespaces are 204 watches.
    const filter = [SELECTED, ...more(50)];
    const known = [...filter, OUTSIDE, "default"];
    const sections = () =>
      ["members", "rollout", "remediation", "certificates"].map(
        // But for the ids that React gives, which each render counts on.
        (section) => screen.getByTestId(`capi-control-plane-section-${section}`).innerHTML.replace(/_r_\w+_/g, "id"),
      );
    const members = () => screen.queryAllByTestId("capi-control-plane-member");
    const certificates = () => screen.queryAllByTestId("capi-control-plane-certificates-member");
    const pending = () => screen.getByTestId("capi-control-plane-remediation-pending-member");
    const mark = () => pending().querySelector<HTMLElement>("[data-tone]")?.dataset;

    it("come from the namespaces of the filter alone, though the stores hold a control plane, Machines and a MachineHealthCheck of the same names in another", async () => {
      const stores = servingTemplates([SET]);

      hold(stores, [SET]);
      // Created long before the remediation, whose tone then hangs on the timeout of the health check alone.
      stores.clusters?.set(
        objectsOf([SET], "Cluster", (cluster) =>
          withFields(cluster, "metadata", { creationTimestamp: "2025-12-30T00:00:00Z" }),
        ),
      );
      selectAmong(known, [SELECTED]);
      render(pageOf(detailsParam(ADDRESS)));
      await loadEvery([SELECTED]);
      await loadEvery([SELECTED]);

      const alone = sections();

      expect(members()).toHaveLength(3);
      expect(certificates()).toHaveLength(3);
      expect(mark()?.tone).toBe("info");
      cleanup();
      // Those outside first, their health check with a timeout that has passed for every Machine.
      const elsewhere = (object: Fields) => withFields(object, "metadata", { namespace: OUTSIDE });
      const both = (kind: string, change = elsewhere) => [...objectsOf([SET], kind, change), ...objectsOf([SET], kind)];

      stores.kubeadmControlPlanes?.set(both("KubeadmControlPlane"));
      stores.machines?.set(both("Machine"));
      stores.healthChecks?.set(
        both("MachineHealthCheck", (check) =>
          withFields(elsewhere(check), "spec", { checks: { nodeStartupTimeoutSeconds: 1 } }),
        ),
      );
      selectAmong(known, filter);
      render(pageOf(detailsParam(ADDRESS)));
      await loadEvery(filter);
      await loadEvery(filter);

      // Past the budget the page asked for every namespace.
      for (const kind of ["Machine", "MachineHealthCheck"]) expect(askedOf(stores)[kind]?.at(-1)).toEqual(known);
      expect(stores.machines?.items).toHaveLength(6);
      expect(stores.healthChecks?.items).toHaveLength(2);
      expect(sections()).toEqual(alone);
      // Every kind is followed, over the whole cluster: the details stay with the page.
      expect(ownKinds()).toEqual([]);
    });

    it("wait with the spinner until the page loaded the Machines, and the state of a remediation until it loaded the MachineHealthChecks, though the stores hold both", async () => {
      const stores = servingTemplates([SET]);
      const waits = () =>
        ["machine-count", "not-up-to-date", "remediation-pending", "certificates-members"].map(
          (row) =>
            within(screen.getByTestId(`capi-control-plane-${row}`)).queryByTestId("capi-details-spinner") !== null,
        );
      // Of each row of the table, whether its State waits.
      const states = () => members().map((member) => within(member).queryByTestId("capi-details-spinner") !== null);

      hold(stores, [SET]);
      selectAmong(known, filter);
      render(pageOf(detailsParam(ADDRESS)));
      await loadEvery(filter, ["Cluster", "KubeadmControlPlane"]);

      expect(stores.machines?.items).toHaveLength(3);
      expect(waits()).toEqual([true, true, true, true]);
      expect(members()).toHaveLength(0);
      expect(certificates()).toHaveLength(0);

      await loadEvery(filter, ["Machine"]);
      expect(certificates()).toHaveLength(3);
      expect(stores.healthChecks?.items).toHaveLength(1);
      expect(within(pending()).getByTestId("capi-details-spinner")).toBeDefined();
      expect(mark()).toBeUndefined();
      expect(states()).toEqual([true, true, true]);

      await loadEvery(filter, ["MachineHealthCheck"]);
      expect(within(pending()).queryByTestId("capi-details-spinner")).toBeNull();
      expect(mark()?.word).toBe("Progressing");
      expect(states()).toEqual([false, false, false]);
      expect(screen.getByTestId("capi-control-plane-machine-count").textContent).toContain("3 Machines");
    });
  });

  it.each([
    { namespaces: 40, once: [TEMPLATE_KIND], nouns: "DevMachineTemplate objects" },
    {
      namespaces: 45,
      once: [TEMPLATE_KIND, "MachineHealthCheck"],
      nouns: "MachineHealthChecks and the DevMachineTemplate objects",
    },
    {
      namespaces: 70,
      once: [TEMPLATE_KIND, "KamajiControlPlane", "Machine", "MachineHealthCheck"],
      nouns: "KamajiControlPlane objects, the Machines, the MachineHealthChecks and the DevMachineTemplate objects",
    },
  ])(
    "follows, in $namespaces namespaces read one by one, the kinds that fit in the order of the page, the Clusters and the KubeadmControlPlanes first and the infrastructure templates last, and names the others over the list, whose rows stay",
    async ({ namespaces, once, nouns }) => {
      const stores = servingTemplates(BOTH);
      const filter = [HEALTHY, KAMAJI, ...more(namespaces - 2)];

      hold(stores, BOTH);
      selectAmong([...filter, "default"], filter);
      // A user who may not watch every resource of the core group, for whom the host reads what the filter selects.
      runInAction(() => {
        host.context.isGlobalWatchEnabled = () => false;
      });
      render(pageOf());
      await loadEvery(filter);
      await loadEvery(filter);
      for (const adapter of adaptersOf(lastLayout())) adapter.subscribe({ abortController: new AbortController() });

      expect(askedOf(stores).KamajiControlPlane).toEqual([filter]);
      expect(askedOf(stores).DevMachineTemplate).toEqual([filter]);
      expect(rowNames()).toEqual([KUBEADM_PLANE, KAMAJI]);
      // The read of the providers, which the host does not follow for that user either, has a notice of its own.
      expect(noticeIds()).toEqual(["capi-notice-kinds-not-followed", "capi-notice-providers-not-followed"]);
      expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toBe(
        `The ${nouns} were read once, at 2026-01-01T00:00:00.000Z, and are not followed` +
          "A change of them reaches this page when the namespace filter changes or the page opens again." +
          `Freelens watches each kind in each namespace selected: 6 kinds in ${namespaces} namespaces take more watches than one page may hold open.` +
          "Select 33 namespaces or fewer to have every kind followed.",
      );
      expect(
        Object.values(stores)
          .filter((store) => store.loadAll.mock.calls.length > 0 && store.subscribe.mock.calls.length === 0)
          .map((store) => store.api.kind)
          .sort(),
      ).toEqual(once);
    },
  );
});

describe("the reads that the page publishes, and those that it does not follow (P15; SPEC-0004, P16, P19, P31, P34)", () => {
  it("are published while the page is mounted, with its kinds of control plane, the templates that they name and no member of another page, and withdrawn as it unmounts", async () => {
    expect(mountedPageSource()).toBeUndefined();
    await openedBeside("", []);

    const source = mountedPageSource() as ControlPlanePageSource;

    expect(source).toBeInstanceOf(ControlPlanePageSource);
    expect(source.reads.filter?.namespaces).toEqual([HEALTHY, KAMAJI]);
    expect(
      [...source.controlPlanes()].map(([id, { items }]) => [id, items.map(({ metadata }) => metadata.name)]),
    ).toEqual([
      [`${GROUP}/KubeadmControlPlane`, [KUBEADM_PLANE]],
      [`${GROUP}/KamajiControlPlane`, [KAMAJI]],
    ]);
    expect([...source.providerObjects().keys()]).toEqual([`infrastructure.cluster.x-k8s.io/${TEMPLATE_KIND}`]);
    expect(source.clusters().items).toHaveLength(2);
    // The Clusters among them, whose store is that of the layout: a view asks of every kind whether the page follows it.
    expect(source.kinds().map(({ kind }) => kind)).toEqual([
      "Cluster",
      "KubeadmControlPlane",
      "KamajiControlPlane",
      "Machine",
      "MachineHealthCheck",
      TEMPLATE_KIND,
    ]);
    expect(source.kinds()[0].key).toBe(source.clusters().key);
    for (const { key } of source.kinds()) expect(source.reads.kinds[key]).toBeDefined();
    // The members by which a view of an object of another kind knows the reads of its own page.
    for (const member of ["machines", "machinePools", "machineDeployments", "machineSets", "clusterClasses"]) {
      expect(member in source, member).toBe(false);
    }

    cleanup();
    expect(mountedPageSource()).toBeUndefined();
  });

  // The panel of the details of the host beside the page, over the reads that this one publishes, for an object of a
  // namespace that the page reads: no store of its own. What it shows is looked for in its own element.
  function panelBeside(object: HostObject) {
    const before = ownStores().length;
    const { container } = render(
      <ControlPlanePanel object={object as unknown as KubeadmControlPlane} {...viewHostOfMocks()} />,
    );

    expect(ownKinds().slice(before)).toEqual([]);
    return within(container);
  }

  it("give the panel of a KubeadmControlPlane the template that it names, a link, and a refresh of its kind that failed, said in its Status", async () => {
    const { stores } = await openedBeside("", []);
    const panel = panelBeside(planeOf(KUBEADM_PLANE));

    expect(
      within(panel.getByTestId("capi-control-plane-infrastructure-reference")).getByRole("link").getAttribute("href"),
    ).toBe(`?kube-details=${encodeURIComponent(`/apis/test/${TEMPLATE_KIND}/${HEALTHY}/${HEALTHY}-rclml`)}`);
    expect(panel.queryByTestId("capi-details-freshness")).toBeNull();

    lastLayout()
      .dependentStores.find(({ api }) => api.kind === "KubeadmControlPlane")
      ?.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.kubeadmControlPlanes?.failReload(new Error("the list after the watch expired failed")));

    expect(panel.getByTestId("capi-details-section-status").textContent).toContain(
      `The KubeadmControlPlanes could not be read again, at ${new Date(CAPTURE).toISOString()}`,
    );
  });

  it("give the panel the KubeadmControlPlane of its own namespace, beside one of the same name in another that the page reads", async () => {
    const { stores } = await openedBeside("", []);
    const [plane] = objectsOf(["healthy"], "KubeadmControlPlane");
    const [other] = objectsOf(["healthy"], "KubeadmControlPlane", (object) =>
      withFields(withFields(object, "metadata", { namespace: KAMAJI, uid: "uid-of-other" }), "spec", {
        version: "v1.2.3",
      }),
    );
    const versionsIn = (object: HostObject) => {
      const panel = panelBeside(object);

      return panel.getByTestId("capi-control-plane-section-versions").textContent;
    };

    act(() => stores.kubeadmControlPlanes?.set([plane, other]));

    expect([plane.getNs(), other.getNs()]).toEqual([HEALTHY, KAMAJI]);
    expect(plane.getName()).toBe(other.getName());
    expect(versionsIn(other)).toContain("v1.2.3");
    expect(versionsIn(plane)).not.toContain("v1.2.3");
  });

  // Two kinds can give one namespace two control planes of one name (P7).
  it("give the panel of a KubeadmControlPlane that is not there any more no row of another kind with its namespace and its name", async () => {
    await openedBeside("", []);

    const [gone] = objectsOf(["healthy"], "KubeadmControlPlane", (object) =>
      withFields(object, "metadata", { namespace: KAMAJI, name: KAMAJI }),
    );
    const panel = panelBeside(gone);

    expect(rowNames()).toContain(KAMAJI);
    expect(panel.queryByTestId("capi-control-plane-details-view")).toBeNull();
    expect(panel.getByTestId("capi-details-not-found").textContent).toBe(
      `No KubeadmControlPlane ${KAMAJI}/${KAMAJI} is in the namespace ${KAMAJI}, which was read.`,
    );
  });

  it("give the details of a control plane of either provider stores of their own in its namespace alone when the page reads one kind once, though the row is in its list", async () => {
    const stores = servingTemplates(BOTH);
    const filter = [HEALTHY, KAMAJI, ...more(43)];
    const param = detailsParam();

    hold(stores, BOTH);
    holdInCluster(BOTH);
    selectAmong([...filter, "default"], filter);
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf(param));
    await loadEvery(filter);
    await loadEvery(filter);
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toContain("MachineHealthChecks");
    act(() => param.set(KAMAJI_ADDRESS));
    await settle();
    expect(sectionsShown()).toEqual(OTHER_SECTIONS);
    expect(ownKinds().sort()).toEqual(OTHER_KINDS);
    for (const { loadAll } of ownStores()) {
      expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[KAMAJI]]);
    }

    const before = ownStores().length;

    fireEvent.click(nameOf(KUBEADM_ADDRESS));
    await settle();

    expect(param.get()).toBe(KUBEADM_ADDRESS);
    expect(sectionsShown()).toEqual(KUBEADM_SECTIONS);
    expect(ownStores().slice(before)).toHaveLength(5);
    for (const { loadAll } of ownStores().slice(before)) {
      expect(loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[HEALTHY]]);
    }
  });
});

describe("the read of the providers on the page (SPEC-0006, P20)", () => {
  it("is held while the page is mounted and let go as it unmounts", async () => {
    await opened("", ["healthy"]);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

    expect(heldProvidersRead()).toBeDefined();
    expect(heldProvidersRead()?.holders).toBe(1);
    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });

  it.each([
    ["a KubeadmControlPlane", "healthy", KUBEADM_PLANE, KUBEADM_ADDRESS],
    ["a control plane of another provider", "kamaji-healthy", KAMAJI, KAMAJI_ADDRESS],
  ])(
    "marks no row and gives the list no notice when it is refused, which the Status in the details of %s says with the permission",
    async (_plane, state, name, address) => {
      const deployments = "/apis/apps/v1/deployments";
      const error = () =>
        new Error(`Failed to load ${deployments}`, {
          cause: { kind: "Status", code: 403, message: "deployments.apps is forbidden", reason: "Forbidden" },
        });

      host.cluster.set(deployments, {
        items: [],
        failures: ["", `freelens-capi-${state}`].map((namespace) => ({ namespace, error: error() })),
      });
      await opened(address, [state]);
      for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

      expect(rowNames()).toEqual([name]);
      expect(within(rowOf(name)).queryByTestId("capi-control-plane-stale")).toBeNull();
      expect(
        screen.queryAllByRole("status").filter((notice) => notice.dataset.testid?.startsWith("capi-notice-")),
      ).toEqual([]);
      expect(
        within(screen.getByTestId("capi-details-section-status"))
          .getAllByTestId("capi-details-providers-held")
          .map((line) => line.textContent),
      ).toEqual([
        "The Deployments of the providers could not be read.deployments.apps is forbiddenReading them takes list and watch on deployments of apps.",
      ]);
    },
  );
});
