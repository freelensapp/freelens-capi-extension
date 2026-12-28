// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, definition, FakeStore, hostObject, serve, TREE_APIS } from "../../../test/host-stores";
import { heldProvidersRead } from "../reads/providers-read";
import { COLUMNS, MachineHealthChecksPage, TABLE_ID } from "./machine-health-checks-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0013, "Tests", "Unit", of the page of the health checks, the part of the second pull request: the
// four cases of SPEC-0004, P20 (P1); the columns of P2, each with its sort, on every check of `health-check-states`,
// and the rows of every set that holds the kind; the search (P2); the filter by Cluster with its chip and a Cluster not
// found (P3); the stores that the page asks for and those that it never does (P13); each state of the table of the
// states; the budget of the watches of the page (SPEC-0004, P19); the clock of the page, with the time that the outputs
// of a check name themselves (P5); and the details with their focus (SPEC-0004, P6, P13, P15), their sections and the
// events that they end with (SPEC-0017, P1). The words of each cell in each state are cases of
// `health-check-cells.test.ts`: the cases here say that the page shows what the cells give. The layout of the stub
// records its props and renders the parts where the host calls back into the page; the subscription is the host's,
// which the stub does not run: the test drives the loads through the adapters, as the host would.

type Fields = Record<string, unknown>;

interface Adapter {
  api: { kind: string; apiBase: string };
  loadAll(opts: unknown): Promise<unknown>;
  subscribe(opts: unknown): () => void;
}

type SortKey = string | number;

type LayoutProps = {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  isSelectable: boolean;
  renderItemMenu: (check: HostObject) => unknown;
  addRemoveButtons: { onRemove?: unknown };
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((check: HostObject) => string[])[];
  sortingCallbacks: Record<string, (check: HostObject) => SortKey | SortKey[]>;
  renderTableHeader: unknown[];
  tableProps: { sortByDefault?: { sortBy?: string; orderBy?: string }; noItems?: unknown };
};

const layout = Renderer.Component.KubeObjectListLayout;

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const STATE = "health-check-states";
const NAMESPACE = "freelens-capi-health-check-states";
// The Cluster of the set has the name of its namespace.
const CLUSTER = NAMESPACE;
const HEALTHY = "freelens-capi-healthy";
const GROUP = "cluster.x-k8s.io";
const CHECKS = definition(`machinehealthchecks.${GROUP}`, GROUP, "MachineHealthCheck");
const CHECK = (name: string) => `${NAMESPACE}/${name}`;
const WORKER = (end: string) => `${CLUSTER}-workers-${end}`;
const MINUTE = 60 * 1000;

// The kinds that the page reads, in the order of its stores (P13).
const EVERY_KIND = ["MachineHealthCheck", "Cluster", "Machine"];

// The rows of the set in the default order: the Cluster, one here, then the name.
const ORDER = [
  "above-the-limit",
  "at-the-bound",
  "below-the-range",
  "external",
  "no-owner",
  "no-targets",
  "not-shown",
  "own-pause",
  "range-reversed",
];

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

  return <MachineHealthChecksPage params={params} extension={EXTENSION} />;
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

type Stores = Record<ApiName, FakeStore>;

// The host of a cluster that serves Cluster API, with the definition of the health checks.
function serving(): Stores {
  return serve(Object.keys(APIS) as ApiName[], [...DEFINITIONS, CHECKS]) as Stores;
}

function objectsOf(states: readonly string[], kind: string, change: (object: Fields) => Fields = (object) => object) {
  return ofKind<KubeObject>(
    states.flatMap((state) => fixtureSet(state)),
    kind,
  ).map((object) => hostObject(change(object as unknown as Fields)));
}

function hold(stores: Stores, states: readonly string[]) {
  stores.healthChecks.set(objectsOf(states, "MachineHealthCheck"));
  stores.clusters.set(objectsOf(states, "Cluster"));
  stores.machines.set(objectsOf(states, "Machine"));
}

const refusal = (resource: string, namespace: string) =>
  new Error(`Failed to load the ${resource}`, {
    cause: {
      kind: "Status",
      code: 403,
      message: `${resource}.${GROUP} is forbidden: cannot list resource "${resource}" in the namespace "${namespace}"`,
    },
  });

interface Opening {
  readonly details?: string;
  readonly cluster?: string;
  readonly states?: readonly string[];
  // What a case changes of the stores before their loads.
  readonly change?: (stores: Stores) => void;
}

// The page with the checks of the states read, every store loaded.
async function opened({ details = "", cluster = "", states = [STATE], change }: Opening = {}) {
  const namespaces = [...new Set(objectsOf(states, "MachineHealthCheck").map((check) => check.getNs() ?? ""))];
  const stores = serving();
  const params = { details: paramOf(details), cluster: paramOf(cluster) };

  hold(stores, states);
  change?.(stores);
  select(namespaces);
  render(pageOf(params.details, params.cluster));
  await loadEvery(namespaces);
  return { ...params, stores, namespaces };
}

// One check of the set, changed as a case needs it, alone in its store.
const only =
  (name: string, change?: (object: Fields) => Fields) =>
  ({ healthChecks }: Stores) =>
    healthChecks.set(objectsOf([STATE], "MachineHealthCheck", change).filter((check) => check.getName() === name));

// A check whose deletion began at the time of the capture.
const deleting = (object: Fields): Fields => ({
  ...object,
  metadata: { ...(object.metadata as Fields), deletionTimestamp: new Date(CAPTURE).toISOString() },
});

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-machine-health-check-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-machine-health-check-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

const partOf = (name: string, part: string) => within(rowOf(name)).getByTestId(`capi-machine-health-check-${part}`);
const cellOf = (name: string, cell: string) => partOf(name, cell).textContent ?? "";

// The lines of the tooltip of a cell, each in an element of its own.
function linesOf(name: string, cell: string): (string | null)[] {
  const [box] = partOf(name, `${cell}-tooltip`).children;

  return [...box.children].map((line) => line.textContent);
}

function checkOf(name: string): HostObject {
  const found = lastLayout().items.find((check) => check.getName() === name);

  if (found === undefined) throw new Error(`No check ${name}`);
  return found;
}

// The names of the rows as the table of the host orders them by a column, the keys of two rows compared element by
// element (freelens:packages/core/src/renderer/components/table/sorting.ts:11-52, at v2.2.0).
function orderBy(column: string): string[] {
  const { items, sortingCallbacks } = lastLayout();
  const keyOf = (check: HostObject) => [sortingCallbacks[column](check)].flat();

  return [...items]
    .sort((left, right) => {
      const [keys, others] = [keyOf(left), keyOf(right)];
      const at = keys.findIndex((key, index) => key !== others[index]);

      return at === -1 ? 0 : keys[at] < others[at] ? -1 : 1;
    })
    .map((check) => check.getName());
}

// The names of the rows that the search of the host keeps, by the fields that the page gives it.
function found(search: string): string[] {
  const { items, searchFilters } = lastLayout();

  return items
    .filter((check) =>
      searchFilters.some((filter) => filter(check).some((text) => text.toLowerCase().includes(search.toLowerCase()))),
    )
    .map((check) => check.getName())
    .sort();
}

// The turns that the reads of a view of its own take.
const settle = async () => {
  for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
};

const chip = () => screen.queryByTestId("capi-machine-health-checks-cluster-chip") as HTMLButtonElement | null;
const header = () => screen.getByTestId("host-header").textContent ?? "";

function nameOf(address: string): HTMLButtonElement {
  const button = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine-health-check]")].find(
    (each) => each.dataset.capiMachineHealthCheck === address,
  );

  if (button === undefined) throw new Error(`No name ${address}`);
  return button;
}

const drawer = () => within(screen.getByTestId("capi-machine-health-check-details"));
const title = () => drawer().getByTestId("host-drawer-title").textContent;

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

// The names of the checks of a set.
const namesOf = (state: string) =>
  objectsOf([state], "MachineHealthCheck")
    .map((check) => check.getName())
    .sort();

describe("the list layout of the page (SPEC-0013, P1, P2; SPEC-0004, P19)", () => {
  it("gets no selection, no menu but an empty cell in each row, no remove button, the id of its list, its title, and the Cluster column as its default sort", async () => {
    await opened();

    const props = lastLayout();

    expect(props.tableId).toBe(TABLE_ID);
    expect(TABLE_ID).toBe("clusterApiMachineHealthChecksTable");
    expect(props.renderHeaderTitle).toBe("Machine Health Checks");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu(props.items[0])).toBeNull();
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "cluster", orderBy: "asc" });
  });

  it("gets a title for each column in a flat badge of the host, the nine columns of the spec in their order, with no Status, each with a sort of its own", async () => {
    const titles = [
      "Name",
      "Namespace",
      "Cluster",
      "Targets",
      "Unhealthy",
      "Remediation",
      "Activity",
      "Condition",
      "Age",
    ];

    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((text) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machine-health-checks-head", children: text },
      ]),
    );
    expect(COLUMNS.map(({ id }) => id)).toEqual(titles.map((text) => text.toLowerCase()));
    await opened();
    expect(Object.keys(lastLayout().sortingCallbacks).sort()).toEqual(COLUMNS.map(({ sortBy }) => sortBy).sort());
  });

  it("gets the checks as its store, and the Clusters and the Machines as its dependent stores, each once, and loads nothing itself (P13)", () => {
    const stores = serving();

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf());

    expect(kindsRead()).toEqual(EVERY_KIND);
    for (const store of Object.values(stores)) {
      expect(store.loadAll).not.toHaveBeenCalled();
      expect(store.subscribe).not.toHaveBeenCalled();
    }
  });

  it("asks for no store of the KubeadmConfigs, of the Secrets, of the Nodes, of the Pods, of a template or a request of a remediation, of the MachineDrainRules nor of any other kind that the cluster serves, and for no definition (P13)", async () => {
    const other = (kind: string, group: string, version: string, plural: string) => ({
      kind,
      apiVersionWithGroup: group === "" ? version : `${group}/${version}`,
      apiBase: group === "" ? `/api/${version}/${plural}` : `/apis/${group}/${version}/${plural}`,
      isNamespaced: true,
    });
    const unread = [
      TREE_APIS.kubeadmConfigs,
      TREE_APIS.devMachines,
      other("Secret", "", "v1", "secrets"),
      other("Node", "", "v1", "nodes"),
      other("Pod", "", "v1", "pods"),
      // The template that the check `external` names, and what its controller makes of it.
      other("ExampleRemediationTemplate", "infrastructure.example.com", "v1beta1", "exampleremediationtemplates"),
      other("ExampleRemediation", "infrastructure.example.com", "v1beta1", "exampleremediations"),
      other("MachineDrainRule", GROUP, "v1beta2", "machinedrainrules"),
    ].map((api) => [api, new FakeStore(api)] as const);

    await opened({
      change: () => {
        for (const [api, store] of unread) host.registerApi(api, store);
        // Without the store of definitions a page that follows a reference asks for its definition by a GET.
        runInAction(() => {
          host.crdStore.items = [];
          host.crdStore.failedLoading = true;
        });
        host.crdGet.mockImplementation(() => new Promise(() => undefined));
      },
    });

    expect(rowNames()).toContain("external");
    expect(kindsRead()).toEqual(EVERY_KIND);
    for (const [, store] of unread) expect(store.loadAll).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
  });
});

describe("the rows (SPEC-0013, P2)", () => {
  it("are every check of the namespaces loaded, counted in the header, in the order of the Cluster and then of the name", async () => {
    await opened({ states: ["healthy", STATE] });

    expect(orderBy("cluster")).toEqual([...ORDER, ...rowNames().filter((name) => !ORDER.includes(name))]);
    expect(rowNames()).toHaveLength(ORDER.length + namesOf("healthy").length);
    expect(header()).toContain(`${ORDER.length + namesOf("healthy").length} items`);
  });

  it("show no check of a namespace that the page has not loaded, which a view of the host may have left in the store (SPEC-0004, P19)", async () => {
    await opened({ change: (stores) => hold(stores, [STATE, "healthy"]) });

    expect(rowNames().sort()).toEqual(ORDER);
    expect(screen.queryByText(HEALTHY)).toBeNull();
  });

  // The numbers are those of the set, as the release that its README names writes them (F14). A check is Degraded when a
  // target of it is unhealthy, and Unknown with no `RemediationAllowed` (SPEC-0003, P11). The stub of the host writes the
  // time of a duration.
  it.each([
    ["above-the-limit", "1 of 4 healthy", "2", "Not allowed", "Idle", "Degraded"],
    ["at-the-bound", "1 of 3 healthy", "1", "Allowed0 more", "Idle", "Degraded"],
    ["below-the-range", "1 of 1 healthy", "0", "Not allowed", "Idle", "Healthy"],
    ["external", "1 of 3 healthy", "1", "Allowed", "Idle", "Degraded"],
    ["no-owner", "0 of 1 healthy", "1", "Allowed", "Idle", "Degraded"],
    ["no-targets", "No targets", "0", "Allowed", "Idle", "Healthy"],
    ["not-shown", "1 of 1 healthy", "0", "N/A", "Idle", "Unknown"],
    ["own-pause", "1 of 1 healthy", "0", "Allowed", "Paused 2025-12-31T23:55:00Z", "Healthystale"],
    ["range-reversed", "0 of 1 healthy", "N/A", "N/A", "Idle", "Unknown"],
  ])(
    "show the check %s: %s, %s unhealthy, %s, %s and %s",
    async (name, targets, unhealthy, remediation, activity, condition) => {
      await opened();

      expect(cellOf(name, "cluster-link")).toBe(CLUSTER);
      expect(cellOf(name, "targets")).toBe(targets);
      expect(cellOf(name, "unhealthy")).toBe(unhealthy);
      expect(cellOf(name, "remediation")).toBe(remediation);
      expect(cellOf(name, "activities")).toBe(activity);
      expect(cellOf(name, "condition")).toBe(condition);
      expect(within(rowOf(name)).queryByTestId("host-cell-spinner")).toBeNull();
    },
  );

  it("say more in the tooltip of a cell, whose own text comes first where the column may cut it: who is unhealthy, why a remediation is held back, why a value is missing", async () => {
    await opened();

    expect(linesOf("no-targets", "targets")).toEqual([
      "No targets",
      "no Machine matches its selector, or each is skipped",
    ]);
    expect(linesOf("above-the-limit", "unhealthy")).toEqual(["2", WORKER("l6tkd"), WORKER("m9xhs")]);
    expect(linesOf("above-the-limit", "remediation").slice(0, 2)).toEqual([
      "Not allowed",
      "3 of 4 targets are not healthy, above the limit",
    ]);
    expect(linesOf("above-the-limit", "remediation").slice(2).join(" ")).toMatch(
      /^RemediationAllowed: False, TooManyUnhealthy.*Remediation is not allowed, /,
    );
    expect(linesOf("below-the-range", "remediation")[1]).toBe("0 of 1 targets are not healthy, below the range");
    expect(linesOf("at-the-bound", "remediation")).toEqual(["Allowed, 0 more"]);
    expect(linesOf("range-reversed", "unhealthy")).toEqual(["the check fails before it writes a verdict"]);
    expect(linesOf("range-reversed", "remediation")).toEqual([
      "The range ends before it begins: remediation never starts",
    ]);
    expect(linesOf("not-shown", "remediation")).toEqual(["The limit is not valid: remediation never starts"]);
  });

  it("draw the marks of the status model in their tones, and no tooltip of theirs inside that of the cell", async () => {
    await opened();

    for (const [name, word] of [
      ["at-the-bound", "Allowed"],
      ["above-the-limit", "Not allowed"],
    ]) {
      const mark = partOf(name, "remediation-mark");

      expect(mark.dataset.word).toBe(word);
      expect(mark.dataset.tone).toBeTruthy();
      expect(
        within(partOf(name, "remediation")).queryByTestId("capi-machine-health-check-remediation-mark-tooltip"),
      ).toBe(null);
    }
    expect(partOf("at-the-bound", "remediation-mark").dataset.tone).not.toBe(
      partOf("above-the-limit", "remediation-mark").dataset.tone,
    );
  });

  it("show none of the texts of a check that no view may show (P14)", async () => {
    await opened({ details: CHECK("not-shown") });

    expect(document.body.innerHTML).not.toMatch(/never-shown/);
  });

  it("say N/A with not written yet for a check with no status, and Unknown, and leave no cell empty", async () => {
    await opened({ change: only("external", ({ status: _status, ...check }) => check) });

    for (const cell of ["targets", "unhealthy", "remediation"]) {
      expect(cellOf("external", cell), cell).toBe("N/A");
      expect(linesOf("external", cell), cell).toEqual(["not written yet"]);
    }
    expect(cellOf("external", "health")).toBe("Unknown");
  });

  it("say that a check that is deleting has no health, with N/A and why, and Deleting among its activities", async () => {
    await opened({ change: only("external", deleting) });

    expect(cellOf("external", "health")).toBe("N/A");
    expect(cellOf("external", "health-tooltip")).toBe("No health: the MachineHealthCheck is deleting");
    expect(partOf("external", "activity").dataset.word).toBe("Deleting");
  });

  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineHealthCheck").length > 0))(
    "are those of the set %s, each cell with a text",
    async (state) => {
      await opened({ states: [state] });

      expect(rowNames().sort()).toEqual(namesOf(state));
      for (const name of rowNames()) {
        for (const cell of ["cluster", "targets", "unhealthy", "remediation", "activities", "health"]) {
          expect(cellOf(name, cell), `${name}, ${cell}`).not.toBe("");
        }
      }
    },
  );

  it("sort each column by what its cell gives: the most targets that are not healthy first, No targets before a count of 0, the most unhealthy first, a remediation held back above the limit first and one below the range last (P2)", async () => {
    await opened();

    expect(orderBy("name")).toEqual(ORDER);
    // Three not healthy of four, two of three twice, one of one twice, no targets, then none that is not healthy.
    expect(orderBy("targets")).toEqual([
      "above-the-limit",
      "at-the-bound",
      "external",
      "no-owner",
      "range-reversed",
      "no-targets",
      "below-the-range",
      "not-shown",
      "own-pause",
    ]);
    expect(orderBy("unhealthy").slice(0, 4)).toEqual(["above-the-limit", "at-the-bound", "external", "no-owner"]);
    expect(orderBy("unhealthy").at(-1)).toBe("range-reversed");
    expect(orderBy("remediation")).toEqual([
      "above-the-limit",
      "at-the-bound",
      "external",
      "no-owner",
      "no-targets",
      "own-pause",
      "below-the-range",
      "not-shown",
      "range-reversed",
    ]);
    expect(orderBy("activity")[0]).toBe("own-pause");
    expect(orderBy("condition").slice(0, 4)).toEqual(["above-the-limit", "at-the-bound", "external", "no-owner"]);
    expect(lastLayout().sortingCallbacks.cluster(checkOf("external"))).toEqual([CLUSTER, "external"]);
    expect(lastLayout().sortingCallbacks.namespace(checkOf("external"))).toBe(NAMESPACE);
  });

  it("sort the Age as the lists of the host do, the youngest first", async () => {
    await opened({
      change: ({ healthChecks }) =>
        healthChecks.set(
          objectsOf([STATE], "MachineHealthCheck", (object) => {
            const metadata = object.metadata as Fields;

            return metadata.name === "external"
              ? { ...object, metadata: { ...metadata, creationTimestamp: "2025-12-31T23:59:00Z" } }
              : object;
          }),
        ),
    });

    expect(orderBy("age")[0]).toBe("external");
  });

  it("open the details of the Cluster on the page of the Clusters, from a button that the keyboard reaches, and leave the row alone (SPEC-0004, P6)", async () => {
    const { details } = await opened();
    const link = partOf("external", "cluster-link") as HTMLButtonElement;

    expect(link.tagName).toBe("BUTTON");
    expect(link.type).toBe("button");
    expect(link.tabIndex).toBe(0);
    fireEvent.click(link);

    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { details: `${NAMESPACE}/${CLUSTER}` }]]);
    expect(details.set).not.toHaveBeenCalled();
  });

  it("follow a Machine that turns unhealthy (P13)", async () => {
    const { stores } = await opened();

    expect(cellOf("below-the-range", "unhealthy")).toBe("0");
    act(() =>
      stores.machines.set(
        objectsOf([STATE], "Machine", (object) => {
          const metadata = object.metadata as Fields;
          const status = object.status as { conditions: Fields[] };

          if (metadata.name !== WORKER("p7ldz")) return object;
          return {
            ...object,
            metadata: { ...metadata, resourceVersion: "changed" },
            status: {
              ...status,
              conditions: status.conditions.map((condition) =>
                condition.type === "HealthCheckSucceeded"
                  ? { ...condition, status: "False", reason: "UnhealthyNode" }
                  : condition,
              ),
            },
          };
        }),
      ),
    );

    expect(cellOf("below-the-range", "unhealthy")).toBe("1");
    expect(linesOf("below-the-range", "unhealthy")).toEqual(["1", WORKER("p7ldz")]);
  });
});

describe("the search (SPEC-0013, P2)", () => {
  it.each([
    ["the name", "at-the-b", ["at-the-bound"]],
    ["the Cluster", CLUSTER, ORDER],
    ["the name of a Machine, which finds the checks that watch it", WORKER("c7fpx"), ["at-the-bound", "external"]],
    ["the word of the Activity", "paused", ["own-pause"]],
    ["the word of the Condition", "degraded", ["above-the-limit", "at-the-bound", "external", "no-owner"]],
    ["the word stale", "stale", ["own-pause"]],
    ["No targets", "no targets", ["no-targets"]],
    ["Not allowed", "not allowed", ["above-the-limit", "below-the-range"]],
  ])("matches %s", async (_what, search, names) => {
    await opened();

    expect(found(search)).toEqual(names);
  });

  it("has no word for Allowed, which is a part of Not allowed", async () => {
    await opened({ change: only("external") });

    expect(cellOf("external", "remediation")).toBe("Allowed");
    expect(found("allowed")).toEqual([]);
  });
});

describe("the clock of the page (SPEC-0003, What it takes and returns; SPEC-0013, P5)", () => {
  beforeEach(() => {
    vi.useFakeTimers({ now: CAPTURE, toFake: ["Date", "setTimeout", "clearTimeout"] });
  });

  it("evaluates a row again at the time that its status names, and mounts nothing again", async () => {
    // A check with no target, whose outputs name no time.
    await opened({ change: only("no-targets", deleting) });

    const tone = () => partOf("no-targets", "activity").getAttribute("data-tone");
    const [first, mounts] = [tone(), host.layoutMounts];

    act(() => {
      vi.advanceTimersByTime(60 * MINUTE);
    });
    expect(tone()).not.toBe(first);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("evaluates a row again at the time that the outputs of its check name, before any of its status", async () => {
    await opened({ change: only("at-the-bound") });

    // The condition of a target that is inside its timeout of five minutes ends two minutes later, and the page has
    // no other time to wait for before.
    const renders = () => layout.mock.calls.length;
    const first = renders();

    act(() => {
      vi.advanceTimersByTime(3 * MINUTE - 1);
    });
    expect(renders()).toBe(first);
    act(() => {
      vi.advanceTimersByTime(2);
    });
    expect(renders()).toBeGreaterThan(first);
  });

  it("evaluates again the check of the details too, which the filter by Cluster keeps out of the rows, at the time of its status", async () => {
    await opened({
      cluster: `${NAMESPACE}/another`,
      details: CHECK("external"),
      change: only("external", deleting),
    });

    const tone = () => screen.getByTestId("capi-details-activity").getAttribute("data-tone");
    const first = tone();

    expect(rowNames()).toEqual([]);
    act(() => {
      vi.advanceTimersByTime(60 * MINUTE);
    });
    expect(tone()).not.toBe(first);
  });
});

describe("the filter by Cluster (SPEC-0013, P3; SPEC-0009, P5, P15)", () => {
  const FILTER = `${NAMESPACE}/${CLUSTER}`;

  it("shows no chip without the parameter", async () => {
    await opened();

    expect(chip()).toBeNull();
  });

  it("shows the checks of the Cluster alone, counted in the header, under a chip that names it, and mounts nothing again", async () => {
    const { cluster } = await opened({ states: [STATE, "healthy"] });
    const mounts = host.layoutMounts;

    expect(rowNames()).toHaveLength(ORDER.length + namesOf("healthy").length);
    act(() => cluster.set(FILTER));

    expect(rowNames().sort()).toEqual(ORDER);
    expect(header()).toContain(`${ORDER.length} items`);
    expect(chip()?.type).toBe("button");
    expect(chip()?.textContent).toBe(`Cluster ${CLUSTER}`);
    expect(chip()?.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${CLUSTER}`);
    expect(kindsRead()).toEqual(EVERY_KIND);
    expect(host.layoutMounts).toBe(mounts);
  });

  it("keeps out the checks of a Cluster of that name in another namespace: the address is the namespace and the name", async () => {
    await opened({ states: [STATE, "healthy"], cluster: `${HEALTHY}/${CLUSTER}` });

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-machine-health-checks-empty").textContent).toBe(
      `No MachineHealthChecks of ${CLUSTER} in ${HEALTHY}`,
    );
  });

  it("shows the checks of a Cluster that the page did not find, by the fields of the checks", async () => {
    await opened({ cluster: FILTER, change: ({ clusters }) => clusters.set([]) });

    expect(rowNames().sort()).toEqual(ORDER);
    expect(within(rowOf("external")).queryByTestId("capi-machine-health-check-cluster-link")).toBeNull();
  });

  it("clears the parameter once on a click on the chip, and gives the focus that the chip held to the search of the layout", async () => {
    const { cluster, details } = await opened({ cluster: FILTER });

    chip()?.focus();
    act(() => chip()?.click());

    expect(cluster.clear).toHaveBeenCalledTimes(1);
    expect(details.clear).not.toHaveBeenCalled();
    expect(chip()).toBeNull();
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
  });

  it("leaves the focus where it is when the chip did not hold it", async () => {
    await opened({ cluster: FILTER });
    nameOf(CHECK("external")).focus();

    act(() => chip()?.click());

    expect(document.activeElement).toBe(nameOf(CHECK("external")));
  });

  it("says that the Cluster has no check, that its namespace is not selected, and that the address names no Cluster, as written", async () => {
    const { cluster } = await opened({ cluster: `${NAMESPACE}/another` });

    expect(screen.getByTestId("capi-machine-health-checks-empty").textContent).toBe(
      `No MachineHealthChecks of another in ${NAMESPACE}`,
    );

    act(() => cluster.set("elsewhere/another"));
    expect(screen.getByTestId("capi-machine-health-checks-filter-outside").textContent).toBe(
      "The namespace elsewhere of the Cluster another is not selected in the namespace filter, so the page has not read its MachineHealthChecks.",
    );

    act(() => cluster.set("no-slash"));
    expect(chip()?.textContent).toBe("Cluster no-slash");
    expect(screen.getByTestId("capi-machine-health-checks-filter-invalid").textContent).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
    expect(rowNames()).toEqual([]);
  });

  it("shows the spinner while the checks of the namespace of the Cluster are still to load, and says none of the words", async () => {
    await opened({ states: ["healthy"], cluster: FILTER });
    // The filter of the host selects the namespace of the Cluster, which no load has reached yet.
    act(() => select([HEALTHY, NAMESPACE]));

    expect(
      within(screen.getByTestId("capi-machine-health-checks-filter-pending")).getByTestId("host-cell-spinner"),
    ).toBeDefined();
    for (const words of ["empty", "filter-outside", "filter-held"]) {
      expect(screen.queryByTestId(`capi-machine-health-checks-${words}`)).toBeNull();
    }
  });

  it("shows the spinner of the layout and no count while a load of the checks runs and the list shows no row, whatever other checks the page has read (SPEC-0004, P19)", async () => {
    const { stores } = await opened({ cluster: `${NAMESPACE}/another` });

    expect(header()).toContain("0 items");
    stores.healthChecks.holdLoads = true;

    let load: Promise<unknown> = Promise.resolve();

    await act(async () => {
      load = lastLayout().store.loadAll({
        namespaces: [NAMESPACE],
        reqInit: { signal: new AbortController().signal },
        onLoadFailure: vi.fn(),
      });
    });

    expect(stores.healthChecks.items.length).toBeGreaterThan(0);
    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("items");
    expect(screen.queryByTestId("capi-machine-health-checks-empty")).toBeNull();

    await act(async () => {
      stores.healthChecks.finishLoads();
      await load;
    });
    expect(header()).toContain("0 items");
    expect(screen.getByTestId("capi-machine-health-checks-empty")).toBeDefined();
  });

  it("says that the checks of the namespace of the Cluster are held back after a read that failed there, under the notice of the read, and never that the Cluster has none (SPEC-0004, P25)", async () => {
    await opened({
      states: [STATE, "healthy"],
      cluster: FILTER,
      change: (stores) => {
        stores.healthChecks.set(objectsOf(["healthy"], "MachineHealthCheck"));
        stores.healthChecks.failures = [refusal("machinehealthchecks", NAMESPACE)];
      },
    });

    const partial = screen.getByTestId("capi-notice-list-partial");
    const list = screen.getByTestId("host-layout");

    expect(rowNames()).toEqual([]);
    expect(list.contains(partial)).toBe(false);
    expect(partial.textContent).toMatch(/The MachineHealthChecks could not all be read/);
    expect(list.contains(screen.getByTestId("capi-machine-health-checks-filter-held"))).toBe(true);
    expect(screen.queryByTestId("capi-machine-health-checks-empty")).toBeNull();
  });
});

describe("the states before the list (SPEC-0013, P1; SPEC-0004, P20)", () => {
  it("say that the host is checking, that the cluster serves no MachineHealthCheck, and that it serves them at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-machine-health-checks-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Machine Health Checks");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    // The Clusters alone do not tell it: the page is that of another kind.
    serve(["clusters", "machines"]);
    render(pageOf());
    expect(screen.getByTestId("capi-machine-health-checks-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no MachineHealthCheck at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, CHECKS];
    });
    host.registerApi({
      ...APIS.healthChecks,
      apiVersionWithGroup: `${GROUP}/v1beta1`,
      apiBase: `/apis/${GROUP}/v1beta1/machinehealthchecks`,
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-health-checks-older").textContent).toBe(
      "This cluster serves MachineHealthChecks at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("give way to the list once the host registers the API and its store", () => {
    runInAction(() => {
      host.crdStore.items = [CHECKS];
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-health-checks-checking")).toBeDefined();

    act(() => host.registerApi(APIS.healthChecks, new FakeStore(APIS.healthChecks)));

    expect(screen.queryByTestId("capi-machine-health-checks-checking")).toBeNull();
    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("start a new list, with the rows that it reads anew, when the host replaces the store of the checks under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(APIS.healthChecks);

    replacing.set(stores.healthChecks.items.filter((check) => check.getName() === "external"));
    act(() => host.registerApi({ ...APIS.healthChecks }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([NAMESPACE]);
    expect(rowNames()).toEqual(["external"]);
  });
});

describe("the states that are not the happy one (SPEC-0013; SPEC-0004, P25, P26, P34)", () => {
  it("show the spinner of the layout and no count until the checks are read, then the words of the Empty state", async () => {
    serving();
    select([NAMESPACE]);
    render(pageOf());

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("0 items");
    expect(screen.queryByTestId("capi-machine-health-checks-empty")).toBeNull();

    await loadEvery([NAMESPACE]);

    expect(screen.getByTestId("capi-machine-health-checks-empty").textContent).toBe(
      "No MachineHealthChecks in the selected namespaces",
    );
    expect(header()).toContain("0 items");
  });

  it.each([
    ["the Clusters", "Cluster"],
    ["the Machines", "Machine"],
  ])(
    "show the spinner of the host in Unhealthy, Activity and Condition while %s load, and Targets and Remediation at once",
    async (_what, last) => {
      const stores = serving();

      hold(stores, [STATE]);
      select([NAMESPACE]);
      render(pageOf());
      await loadEvery(
        [NAMESPACE],
        EVERY_KIND.filter((kind) => kind !== last),
      );

      expect(within(rowOf("external")).getAllByTestId("host-cell-spinner")).toHaveLength(3);
      for (const cell of ["unhealthy", "activities", "condition"]) {
        expect(within(rowOf("external")).queryByTestId(`capi-machine-health-check-${cell}`), cell).toBeNull();
      }
      expect(cellOf("external", "targets")).toBe("1 of 3 healthy");
      expect(cellOf("external", "remediation")).toBe("Allowed");

      await loadEvery([NAMESPACE]);
      expect(within(rowOf("external")).queryByTestId("host-cell-spinner")).toBeNull();
    },
  );

  it("sort a row that shows the spinner after every other, one that reads N/A among them, in the three columns that wait", async () => {
    const stores = serving();
    const late = namesOf("healthy");

    hold(stores, ["healthy", STATE]);
    // A check with no status reads N/A in Unhealthy.
    stores.healthChecks.set(
      objectsOf(["healthy", STATE], "MachineHealthCheck", ({ status, ...check }) =>
        (check.metadata as Fields).name === "external" ? check : { ...check, status },
      ),
    );
    select([HEALTHY, NAMESPACE]);
    render(pageOf());
    await loadEvery([HEALTHY, NAMESPACE], ["MachineHealthCheck"]);
    await loadEvery([NAMESPACE], ["Cluster", "Machine"]);

    for (const name of late) expect(within(rowOf(name)).getAllByTestId("host-cell-spinner")).toHaveLength(3);
    for (const column of ["unhealthy", "activity", "condition"]) {
      expect(orderBy(column).slice(-late.length).sort(), column).toEqual(late);
    }
    expect(cellOf("external", "unhealthy")).toBe("N/A");
    // The check that writes no verdict reads N/A too.
    expect(orderBy("unhealthy").slice(-late.length - 2, -late.length)).toEqual(["external", "range-reversed"]);
  });

  it("say a refusal of the checks in the place of the rows, once, with its permission, and not counted in the header", async () => {
    await opened({
      change: ({ healthChecks }) => {
        healthChecks.set([]);
        healthChecks.failures = [refusal("machinehealthchecks", NAMESPACE)];
      },
    });

    const said = screen.getAllByTestId("capi-notice-list-restricted");

    expect(said).toHaveLength(1);
    expect(screen.getByTestId("host-layout").contains(said[0])).toBe(true);
    expect(said[0].textContent).toMatch(/get, list and watch on machinehealthchecks of cluster\.x-k8s\.io/);
    expect(
      within(screen.getByTestId("host-header")).getByTestId("capi-machine-health-checks-not-counted").textContent,
    ).toBe("not counted");
    expect(screen.queryByTestId("capi-machine-health-checks-empty")).toBeNull();
  });

  it("say Partial over the list when rows remain, and Failed in the place of the rows, with the error of the client of the host", async () => {
    const { stores } = await opened({ states: [STATE, "healthy"] });

    // The rows of the namespace that failed were read before, and are held back.
    stores.healthChecks.failures = [refusal("machinehealthchecks", HEALTHY)];
    await loadEvery([NAMESPACE, HEALTHY], ["MachineHealthCheck"]);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The MachineHealthChecks could not all be read/,
    );
    cleanup();

    await opened({
      change: ({ healthChecks }) => {
        healthChecks.set([]);
        healthChecks.failures = [new Error("Failed to load", { cause: new Error("socket hang up") })];
      },
    });

    const failed = screen.getByTestId("capi-notice-list-failed");

    expect(screen.getByTestId("host-layout").contains(failed)).toBe(true);
    expect(failed.textContent).toMatch(/socket hang up/);
  });

  it("show the Cluster as text when the Clusters are refused, and never say that it is not there, with what the page leaves out said once", async () => {
    await opened({
      change: ({ clusters }) => {
        clusters.set([]);
        clusters.failures = [refusal("clusters", NAMESPACE)];
      },
    });

    expect(rowNames().sort()).toEqual(ORDER);
    expect(within(rowOf("external")).queryByTestId("capi-machine-health-check-cluster-link")).toBeNull();
    expect(cellOf("external", "cluster")).toBe(CLUSTER);
    expect(cellOf("external", "cluster-tooltip")).toContain("The Clusters of this namespace could not be read");
    expect(screen.getByTestId("capi-notice-kind-Cluster").textContent).toMatch(/the Cluster column is text/);
  });

  it("show N/A in Unhealthy, with why, when the Machines are refused, Unknown for a check whose targets are not all healthy, and the others as they are", async () => {
    await opened({
      change: ({ machines }) => {
        machines.set([]);
        machines.failures = [refusal("machines", NAMESPACE)];
      },
    });

    expect(cellOf("external", "unhealthy")).toBe("N/A");
    expect(linesOf("external", "unhealthy")).toEqual(["the Machines were not read"]);
    expect(cellOf("external", "health")).toBe("Unknown");
    expect(cellOf("external", "targets")).toBe("1 of 3 healthy");
    expect(cellOf("below-the-range", "health")).toBe("Healthy");
    expect(screen.getByTestId("capi-notice-kind-Machine").textContent).toMatch(/the Unhealthy column reads N\/A/);
  });

  it("keep the rows of a refresh that failed, and say over them that it did until it works (SPEC-0004, P26)", async () => {
    const { stores } = await opened();
    const refresh = () => screen.queryByTestId("capi-notice-list-refresh");

    lastLayout().store.subscribe({ abortController: new AbortController(), onLoadFailure: vi.fn() });
    act(() => stores.healthChecks.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));

    expect(refresh()?.textContent).toMatch(/The MachineHealthChecks could not be read again/);
    expect(rowNames().sort()).toEqual(ORDER);

    act(() => stores.healthChecks.recoverReload());
    expect(refresh()).toBeNull();
  });

  it("say over the list that the host reads it once and does not follow it (P34)", async () => {
    const stores = serving();

    hold(stores, [STATE]);
    runInAction(() => {
      host.context.contextNamespaces = [NAMESPACE, "default"];
      host.context.allNamespaces = [NAMESPACE, "default"];
      host.context.hasSelectedAll = true;
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery([NAMESPACE, "default"]);

    expect(screen.getByTestId("capi-notice-list-not-followed").textContent).toMatch(
      /were read once, at 2026-01-01T00:00:00.000Z, over the whole cluster, and are not followed/,
    );
    expect(rowNames().sort()).toEqual(ORDER);
  });
});

describe("the read of the providers on the page (SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";

  it("is held while the page is mounted, once with its details open, and let go as it unmounts", async () => {
    await opened({ details: CHECK("external") });
    await settle();
    expect(heldProvidersRead()?.holders).toBe(1);

    cleanup();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });

  it("marks a row stale for a controller of cluster-api that is not available, with the reason in the tooltip", async () => {
    host.cluster.set(DEPLOYMENTS, {
      items: [
        {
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
        },
      ],
      failures: [],
    });

    const stores = serving();

    hold(stores, [STATE]);
    // The Deployments are read over the whole cluster, in one request.
    runInAction(() => {
      host.context.contextNamespaces = [NAMESPACE];
      host.context.allNamespaces = ["capi-system", "default", NAMESPACE];
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (asked) => asked.includes("capi-system");
      host.context.isGlobalWatchEnabled = () => true;
    });
    render(pageOf());
    await loadEvery([NAMESPACE]);
    await settle();

    expect(cellOf("below-the-range", "stale")).toBe("stale");
    expect(cellOf("below-the-range", "condition-tooltip")).toContain(
      "Controller not available, cluster-api: MinimumReplicasUnavailable",
    );
  });
});

describe("the budget of the watches of the page (SPEC-0004, P19, P34)", () => {
  // Three kinds in 67 namespaces are 201 watches, one more than those of a page.
  const filter = [NAMESPACE, ...Array.from({ length: 66 }, (_, index) => `more-${index + 1}`)];

  it("reads every namespace over the whole cluster in the place of those of the filter past it, with no word of it, and shows nothing of a namespace that the filter does not select", async () => {
    const stores = serving();
    const known = [...filter, HEALTHY, "default"];
    const details = paramOf();

    hold(stores, [STATE, "healthy"]);
    runInAction(() => {
      host.context.allNamespaces = known;
      host.context.contextNamespaces = filter;
      host.context.hasSelectedAll = false;
      host.context.isLoadingAll = (asked) => known.every((namespace) => asked.includes(namespace));
    });
    render(pageOf(details));
    await loadEvery(filter);

    for (const store of [stores.healthChecks, stores.clusters, stores.machines]) {
      expect(store.loadAll.mock.calls.map(([options]) => options?.namespaces)).toEqual([known]);
    }
    expect(rowNames().sort()).toEqual(ORDER);
    expect(document.querySelectorAll('[data-testid^="capi-notice-"]')).toHaveLength(0);

    // Not even in the details, which then read that namespace through stores of their own (SPEC-0004, P31).
    const built = host.builtStores.length;

    act(() => details.set(`${HEALTHY}/any`));
    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineHealthCheck ${HEALTHY}/any is in the namespace ${HEALTHY}, which was read.`,
    );
    expect(host.builtStores.length).toBeGreaterThan(built);
  });

  it("follows, for a user who may not watch the whole cluster, the kinds that fit, the checks first, and names the Machines over the list, whose rows stay", async () => {
    const stores = serving();

    hold(stores, [STATE]);
    select(filter);
    runInAction(() => {
      host.context.isGlobalWatchEnabled = () => false;
    });
    render(pageOf());
    await loadEvery(filter);
    for (const adapter of adaptersOf(lastLayout())) adapter.subscribe({ abortController: new AbortController() });

    expect(rowNames().sort()).toEqual(ORDER);
    expect(screen.getByTestId("capi-notice-kinds-not-followed").textContent).toMatch(
      /^The Machines were read once, at \S+, and are not followed.*3 kinds in 67 namespaces.*Select 66 namespaces or fewer/,
    );
    expect(
      [stores.healthChecks, stores.clusters, stores.machines].map((store) => store.subscribe.mock.calls.length > 0),
    ).toEqual([true, true, false]);
  });
});

describe("the details over the list (SPEC-0013, P6, P7; SPEC-0004, P6, P13, P15, P31)", () => {
  it("open from the name of a row, a button, by the address of the check, with the metadata of the host, the sections of a check in their order and the events, and close on their icon", async () => {
    const { details } = await opened();
    const name = nameOf(CHECK("external"));

    expect(name.tagName).toBe("BUTTON");
    expect(name.type).toBe("button");
    fireEvent.click(name);

    expect(details.set.mock.calls).toEqual([[CHECK("external")]]);
    expect(title()).toBe("MachineHealthCheck: external");
    expect(
      [
        ...drawer()
          .getByTestId("capi-machine-health-check-details-view")
          .querySelectorAll("[data-testid*='-section-']"),
      ].map((section) => section.getAttribute("data-testid")),
    ).toEqual([
      "capi-details-section-metadata",
      "capi-details-section-status",
      "capi-machine-health-check-section-place",
      "capi-machine-health-check-section-targets",
      "capi-machine-health-check-section-unhealthy",
      "capi-machine-health-check-section-remediation",
      "capi-machine-health-check-section-checks",
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(screen.getByTestId("capi-details-section-status").textContent).toContain("1 of 3 targets healthy");

    fireEvent.click(screen.getByTestId("capi-machine-health-check-details-close"));

    expect(details.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-machine-health-check-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(CHECK("external")));
  });

  it("open on a click on a row, and give the focus back to the name on Escape", async () => {
    const { details } = await opened();

    fireEvent.click(rowOf("at-the-bound"));
    expect(details.get()).toBe(CHECK("at-the-bound"));
    expect(title()).toBe("MachineHealthCheck: at-the-bound");

    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-machine-health-check-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(CHECK("at-the-bound")));
  });

  it.each([
    [
      "capi-details-invalid",
      "no-slash",
      'The address names no MachineHealthCheck: the value of details is "no-slash", which is not <namespace>/<name>.',
    ],
    [
      "capi-details-not-found",
      CHECK("another"),
      `No MachineHealthCheck ${NAMESPACE}/another is in the namespace ${NAMESPACE}, which was read.`,
    ],
  ])("say %s of an address that opens no check", async (id, address, words) => {
    await opened({ details: address });

    expect(screen.getByTestId(id).textContent).toBe(words);
  });

  it("say that the checks of the namespace cannot be read after a load that the cluster refused there, with its answer, and show the check once a load of them ends well", async () => {
    const stores = serving();

    hold(stores, [STATE]);

    const held = [...stores.healthChecks.items];

    stores.healthChecks.set([]);
    stores.healthChecks.failures = [refusal("machinehealthchecks", NAMESPACE)];
    select([NAMESPACE]);
    render(pageOf(paramOf(CHECK("external"))));
    expect(title()).toBe("MachineHealthCheck: external");
    expect(drawer().getByTestId("capi-details-loading")).toBeDefined();
    await loadEvery([NAMESPACE]);
    await settle();

    expect(screen.queryByTestId("capi-details-loading")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The namespace ${NAMESPACE} cannot be read: you may not list its MachineHealthChecks.` +
        `machinehealthchecks.cluster.x-k8s.io is forbidden: cannot list resource "machinehealthchecks" in the namespace "${NAMESPACE}"` +
        "Reading them takes get, list and watch on machinehealthchecks of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(screen.queryByTestId("capi-machine-health-check-section-targets")).toBeNull();

    stores.healthChecks.failures = [];
    stores.healthChecks.set(held);
    await loadEvery([NAMESPACE]);
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
    expect(screen.getByTestId("capi-machine-health-check-section-targets")).toBeDefined();
  });

  it("read a check outside the namespaces of the filter through stores of their own, in its namespace alone, with every section, and its Cluster by the door of its Place, and load nothing more in the page", async () => {
    const stores = serving();
    const built = host.builtStores.length;
    const objects = fixtureSet(STATE).map((object) => hostObject(object as unknown as Fields));
    const details = paramOf(CHECK("external"));

    for (const api of Object.values(APIS)) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["healthy"]);
    select([HEALTHY]);
    render(pageOf(details));
    await loadEvery([HEALTHY]);
    await settle();

    expect(title()).toBe("MachineHealthCheck: external");
    expect(screen.queryByTestId("capi-details-outside")).toBeNull();
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(
      ["place", "targets", "unhealthy", "remediation", "checks"].filter(
        (id) => screen.queryByTestId(`capi-machine-health-check-section-${id}`) === null,
      ),
    ).toEqual([]);

    const own = (
      host.builtStores.slice(built) as { api: { kind: string }; loadAll: { mock: { calls: unknown[][] } } }[]
    ).filter((store) => ["MachineHealthCheck", "Cluster", "Machine"].includes(store.api.kind));

    expect(own.map((store) => store.api.kind).sort()).toEqual(["Cluster", "Machine", "MachineHealthCheck"]);
    for (const store of own) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[NAMESPACE]]);
    }
    for (const store of [stores.healthChecks, stores.clusters, stores.machines]) {
      expect(store.loadAll.mock.calls.map(([options]) => options?.namespaces)).toEqual([[HEALTHY]]);
    }
    expect(rowNames()).not.toContain("external");
    expect(rowNames().length).toBeGreaterThan(0);

    act(() => details.set(CHECK("another")));
    await settle();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No MachineHealthCheck ${NAMESPACE}/another is in the namespace ${NAMESPACE}, which was read.`,
    );
  });

  it("show a check that the page read whatever the filter by Cluster keeps of it", async () => {
    await opened({ cluster: `${NAMESPACE}/another`, details: CHECK("own-pause") });

    expect(rowNames()).toEqual([]);
    expect(title()).toBe("MachineHealthCheck: own-pause");
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.getByTestId("capi-details-activity").textContent).toContain("Paused");
  });

  it("end with the events of the check, under the line of its newest Warning, and keep them and what they showed once it is not there any more, and say so (SPEC-0017, P1, P4, P6)", async () => {
    const { stores, details } = await opened();
    const uid = checkOf("external").getId();
    const eventOf = (name: string, type: string) => ({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace: NAMESPACE, uid: `uid-of-${name}` },
      involvedObject: { kind: "MachineHealthCheck", name: "external", uid },
      type,
      reason: "RemediationRestricted",
      message: name,
    });
    const view = () => screen.getByTestId("capi-machine-health-check-details-view");

    host.cluster.set("/api/v1/events", { items: [eventOf("restricted", "Warning")], failures: [] });
    act(() => details.set(CHECK("external")));
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);

    expect(uid).toBeTruthy();
    expect(view().firstElementChild?.textContent).toBe("Newest warning: RemediationRestricted");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
    expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual(["restricted"]);

    act(() => stores.healthChecks.set([]));

    expect(screen.getByTestId("capi-details-gone").textContent).toMatch(
      /This MachineHealthCheck is not there any more/,
    );
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Degraded");
    expect(view().lastElementChild).toBe(screen.getByTestId("capi-details-section-events"));
  });

  it("show the error view of the host in the details alone when they throw, leave the list, and show the details of another check once it is opened, the boundary being keyed by the address", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    if (metadata === undefined) throw new Error("The stub of the metadata of the host draws nothing.");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation((props) => {
      if (props.object.getName() === "external") throw new TypeError("the metadata failed");
      return metadata(props);
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const { details } = await opened({ details: CHECK("external") });

    expect(drawer().getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(rowNames().sort()).toEqual(ORDER);

    act(() => details.set(CHECK("at-the-bound")));

    expect(document.querySelector(".ErrorBoundary")).toBeNull();
    expect(drawer().getByTestId("capi-machine-health-check-details-view")).toBeDefined();
  });
});
