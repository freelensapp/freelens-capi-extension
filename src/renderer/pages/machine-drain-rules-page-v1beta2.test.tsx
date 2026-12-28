// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, definition, FakeStore, hostObject, serve, TREE_APIS } from "../../../test/host-stores";
import { DRAIN_RULE_WORDS } from "../../common/views/words";
import { COLUMNS, MachineDrainRulesPage, TABLE_ID } from "./machine-drain-rules-page-v1beta2";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ApiName, HostObject } from "../../../test/host-stores";

// The cases of SPEC-0013, "Tests", "Unit", of the page of the drain rules: the four cases of SPEC-0004, P20 (P1); the
// columns of P9, each with its sort, on every rule of `health-check-states`, and the rows of every set that holds the
// kind; the search (P9); the door of the Machines (P8); the filter by Cluster with its chip, on a Cluster that is there,
// not found, not read and still to load (P3); the stores that the page asks for and those that it never does (P13); each
// state of the table of the states; and the details with their focus (P10; SPEC-0004, P6, P13, P15). The words of each
// cell in each state are cases of `drain-rule-cells.test.ts`, and which rules a Cluster keeps of
// `drain-rule-machines.test.ts`: the cases here say that the page shows what they give. The layout of the stub records
// its props and renders the parts where the host calls back into the page; the subscription is the host's, which the stub
// does not run: the test drives the loads through the adapters, as the host would.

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
  renderItemMenu: (rule: HostObject) => unknown;
  addRemoveButtons: { onRemove?: unknown };
  tableId: string;
  renderHeaderTitle: string;
  searchFilters: ((rule: HostObject) => string[])[];
  sortingCallbacks: Record<string, (rule: HostObject) => SortKey | SortKey[]>;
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
const NO_STATUS = "freelens-capi-no-status";
const GROUP = "cluster.x-k8s.io";
const RULES = definition(`machinedrainrules.${GROUP}`, GROUP, "MachineDrainRule");
const RULE = (name: string) => `${NAMESPACE}/${name}`;

// The kinds that the page reads, in the order of its stores (P13).
const EVERY_KIND = ["MachineDrainRule", "Cluster", "Machine"];

// The rows of the set in the default order: the namespace, one here, then the name.
const ORDER = ["10-logging-first", "20-skip-monitoring", "30-wait-jobs", "40-drain-rest"];
// Those that a Machine of a Cluster with no label `stage` is of.
const EVERY = ["10-logging-first", "20-skip-monitoring", "40-drain-rest"];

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

  return <MachineDrainRulesPage params={params} extension={EXTENSION} />;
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

// The host of a cluster that serves Cluster API, with the definition of the drain rules.
function serving(): Stores {
  return serve(Object.keys(APIS) as ApiName[], [...DEFINITIONS, RULES]) as Stores;
}

function objectsOf(states: readonly string[], kind: string, change: (object: Fields) => Fields = (object) => object) {
  return ofKind<KubeObject>(
    states.flatMap((state) => fixtureSet(state)),
    kind,
  ).map((object) => hostObject(change(object as unknown as Fields)));
}

function hold(stores: Stores, states: readonly string[]) {
  stores.drainRules.set(objectsOf(states, "MachineDrainRule"));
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

// The page with the rules of the states read, every store loaded.
async function opened({ details = "", cluster = "", states = [STATE], change }: Opening = {}) {
  const namespaces = [...new Set(objectsOf(states, "MachineDrainRule").map((rule) => rule.getNs() ?? ""))];
  const stores = serving();
  const params = { details: paramOf(details), cluster: paramOf(cluster) };

  hold(stores, states);
  change?.(stores);
  select(namespaces);
  render(pageOf(params.details, params.cluster));
  await loadEvery(namespaces);
  return { ...params, stores, namespaces };
}

// One rule of the set, changed as a case needs it, alone in its store.
const only =
  (name: string, change?: (object: Fields) => Fields) =>
  ({ drainRules }: Stores) =>
    drainRules.set(objectsOf([STATE], "MachineDrainRule", change).filter((rule) => rule.getName() === name));

// A rule whose deletion began at the time of the capture.
const deleting = (object: Fields): Fields => ({
  ...object,
  metadata: { ...(object.metadata as Fields), deletionTimestamp: new Date(CAPTURE).toISOString() },
});

function rowNames(): string[] {
  return screen
    .queryAllByTestId("host-row")
    .map((row) => within(row).getByTestId("capi-machine-drain-rule-name").textContent ?? "");
}

function rowOf(name: string): HTMLElement {
  const found = screen
    .getAllByTestId("host-row")
    .find((row) => within(row).getByTestId("capi-machine-drain-rule-name").textContent === name);

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

const partOf = (name: string, part: string) => within(rowOf(name)).getByTestId(`capi-machine-drain-rule-${part}`);
const cellOf = (name: string, cell: string) => partOf(name, cell).textContent ?? "";

// The lines of the tooltip of a cell, each in an element of its own.
function linesOf(name: string, cell: string): (string | null)[] {
  const [box] = partOf(name, `${cell}-tooltip`).children;

  return [...box.children].map((line) => line.textContent);
}

// The Cluster of the set with these labels.
const clustersWith = (labels: Record<string, string>) =>
  objectsOf([STATE], "Cluster", (object) => ({ ...object, metadata: { ...(object.metadata as Fields), labels } }));

// The names of the rows as the table of the host orders them by a column, the keys of two rows compared element by
// element (freelens:packages/core/src/renderer/components/table/sorting.ts:11-52, at v2.2.0).
function orderBy(column: string): string[] {
  const { items, sortingCallbacks } = lastLayout();
  const keyOf = (rule: HostObject) => [sortingCallbacks[column](rule)].flat();

  return [...items]
    .sort((left, right) => {
      const [keys, others] = [keyOf(left), keyOf(right)];
      const at = keys.findIndex((key, index) => key !== others[index]);

      return at === -1 ? 0 : keys[at] < others[at] ? -1 : 1;
    })
    .map((rule) => rule.getName());
}

// The names of the rows that the search of the host keeps, by the fields that the page gives it.
function found(search: string): string[] {
  const { items, searchFilters } = lastLayout();

  return items
    .filter((rule) =>
      searchFilters.some((filter) => filter(rule).some((text) => text.toLowerCase().includes(search.toLowerCase()))),
    )
    .map((rule) => rule.getName())
    .sort();
}

// The turns that the reads of a view of its own take.
const settle = async () => {
  for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
};

const chip = () => screen.queryByTestId("capi-machine-drain-rules-cluster-chip") as HTMLButtonElement | null;
const header = () => screen.getByTestId("host-header").textContent ?? "";

function nameOf(address: string): HTMLButtonElement {
  const button = [...document.querySelectorAll<HTMLButtonElement>("[data-capi-machine-drain-rule]")].find(
    (each) => each.dataset.capiMachineDrainRule === address,
  );

  if (button === undefined) throw new Error(`No name ${address}`);
  return button;
}

const drawer = () => within(screen.getByTestId("capi-machine-drain-rule-details"));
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

// The names of the rules of a set.
const namesOf = (state: string) =>
  objectsOf([state], "MachineDrainRule")
    .map((rule) => rule.getName())
    .sort();

describe("the list layout of the page (SPEC-0013, P1, P9; SPEC-0004, P19)", () => {
  it("gets no selection, no menu but an empty cell in each row, no remove button, the id of its list, its title, and the Namespace column as its default sort", async () => {
    await opened();

    const props = lastLayout();

    expect(props.tableId).toBe(TABLE_ID);
    expect(TABLE_ID).toBe("clusterApiMachineDrainRulesTable");
    expect(props.renderHeaderTitle).toBe("Machine Drain Rules");
    expect(props.isSelectable).toBe(false);
    expect(props.renderItemMenu(props.items[0])).toBeNull();
    expect(Object.hasOwn(props.addRemoveButtons, "onRemove")).toBe(true);
    expect(props.addRemoveButtons.onRemove).toBeUndefined();
    expect(props.renderTableHeader).toBe(COLUMNS);
    expect(props.tableProps.sortByDefault).toEqual({ sortBy: "namespace", orderBy: "asc" });
  });

  it("gets a title for each column in a flat badge of the host, the seven columns of the spec in their order, with no Cluster, no Activity and no Condition, each with a sort of its own", async () => {
    const titles = ["Name", "Namespace", "Behavior", "Order", "Machines", "Pods", "Age"];

    expect(COLUMNS.map(({ title }) => title.props.children).map((badge) => [badge.type, badge.props])).toEqual(
      titles.map((text) => [
        Renderer.Component.WithTooltip,
        { expandable: false, "data-testid": "capi-machine-drain-rules-head", children: text },
      ]),
    );
    expect(COLUMNS.map(({ id }) => id)).toEqual(titles.map((text) => text.toLowerCase()));
    await opened();
    expect(Object.keys(lastLayout().sortingCallbacks).sort()).toEqual(COLUMNS.map(({ sortBy }) => sortBy).sort());
  });

  it("gets the rules as its store, and the Clusters and the Machines as its dependent stores, each once, and loads nothing itself (P13)", () => {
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

  it("asks for no store of the KubeadmConfigs, of the Secrets, of the Nodes, of the Pods nor of the Namespaces, whose labels its selectors name too, nor of any other kind that the cluster serves, and for no definition (P13)", async () => {
    const other = (kind: string, plural: string) => ({
      kind,
      apiVersionWithGroup: "v1",
      apiBase: `/api/v1/${plural}`,
      isNamespaced: true,
    });
    const unread = [
      TREE_APIS.kubeadmConfigs,
      other("Secret", "secrets"),
      other("Node", "nodes"),
      other("Pod", "pods"),
      other("Namespace", "namespaces"),
    ].map((api) => [api, new FakeStore(api)] as const);

    const { stores } = await opened({
      change: () => {
        for (const [api, store] of unread) host.registerApi(api, store);
      },
    });

    expect(kindsRead()).toEqual(EVERY_KIND);
    for (const [, store] of unread) expect(store.loadAll).not.toHaveBeenCalled();
    expect(stores.healthChecks.loadAll).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
  });
});

describe("the rows (SPEC-0013, P9)", () => {
  it("are every rule of the namespaces loaded, counted in the header, in the order of the namespace and then of the name", async () => {
    await opened({
      states: ["no-status", STATE],
      change: ({ drainRules }) =>
        // The first by name, in the last namespace.
        drainRules.set([
          ...objectsOf(["no-status"], "MachineDrainRule", (object) => ({
            ...object,
            metadata: { ...(object.metadata as Fields), name: "00-first" },
          })),
          // In another order than that of their names, so that the sort by the namespace alone leaves it.
          ...objectsOf([STATE], "MachineDrainRule").reverse(),
        ]),
    });

    expect(orderBy("namespace")).toEqual([...ORDER, "00-first"]);
    expect(rowNames()).toHaveLength(ORDER.length + 1);
    expect(header()).toContain(`${ORDER.length + 1} items`);
  });

  it("show no rule of a namespace that the page has not loaded, which a view of the host may have left in the store (SPEC-0004, P19)", async () => {
    await opened({ change: (stores) => hold(stores, ["no-status", STATE]) });

    expect(rowNames().sort()).toEqual(ORDER);
  });

  it.each([
    ["10-logging-first", "Drain", "-10", "All of the namespace", "1 selector"],
    ["20-skip-monitoring", "Skip", "N/A", /^\d+ Machines$/, "1 selector"],
    ["30-wait-jobs", "WaitCompleted", "0", /^\d+ Machines$/, "1 selector"],
    ["40-drain-rest", "Drain", "0", "All of the namespace", "All"],
  ])("show the rule %s: %s, %s, %s and %s", async (name, behavior, order, machines, pods) => {
    await opened();

    expect(cellOf(name, "behavior")).toBe(behavior);
    expect(cellOf(name, "order")).toBe(order);
    expect(cellOf(name, "machines-link")).toMatch(machines);
    expect(cellOf(name, "pods")).toBe(pods);
  });

  it("say more in the tooltip of a cell, whose own text comes first where the column may cut it", async () => {
    await opened();

    expect(linesOf("40-drain-rest", "order")).toEqual(["0", "not set: 0"]);
    // N/A is never cut.
    expect(linesOf("20-skip-monitoring", "order")).toEqual(["its Pods are not waited for"]);
    expect(linesOf("30-wait-jobs", "order")).toEqual(["0", "fixed by the project"]);
    expect(linesOf("40-drain-rest", "machines")).toEqual(["All of the namespace"]);
  });

  it("say that a rule is deleting beside its behavior", async () => {
    await opened({ change: only("40-drain-rest", deleting) });

    expect(cellOf("40-drain-rest", "behavior")).toContain("Drain");
    expect(cellOf("40-drain-rest", "deleting")).toContain("Deleting");
  });

  it("say that a selector is not valid, with no door", async () => {
    await opened({
      change: only("40-drain-rest", (object) => ({
        ...object,
        spec: { ...(object.spec as Fields), pods: [{ selector: { matchLabels: { "a b": "c" } } }] },
      })),
    });

    expect(cellOf("40-drain-rest", "machines")).toBe("Selector not valid");
    expect(within(rowOf("40-drain-rest")).queryByTestId("capi-machine-drain-rule-machines-link")).toBeNull();
  });

  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineDrainRule").length > 0))(
    "show every rule of %s with a word in every cell",
    async (state) => {
      await opened({ states: [state] });

      expect(rowNames().sort()).toEqual(namesOf(state));
      for (const name of rowNames()) {
        for (const cell of ["behavior", "order", "machines", "pods"]) {
          expect(partOf(name, cell).textContent, `${name} ${cell}`).not.toBe("");
        }
      }
    },
  );

  it("sort each column by what its cell gives: the behavior by its word, the lowest order first and none last, every Machine before a number, every Pod before a selector", async () => {
    await opened();

    expect(orderBy("name")).toEqual(ORDER);
    expect(orderBy("behavior").slice(-2)).toEqual(["20-skip-monitoring", "30-wait-jobs"]);
    expect(orderBy("order")[0]).toBe("10-logging-first");
    expect(orderBy("order").at(-1)).toBe("20-skip-monitoring");
    expect(orderBy("machines").slice(0, 2).sort()).toEqual(["10-logging-first", "40-drain-rest"]);
    // The rule of more Machines comes first.
    expect(orderBy("machines").slice(2)).toEqual(["30-wait-jobs", "20-skip-monitoring"]);
    expect(orderBy("pods")[0]).toBe("40-drain-rest");
  });

  it("sort the Age as the lists of the host do, the youngest first", async () => {
    await opened({
      change: ({ drainRules }) =>
        drainRules.set(
          objectsOf([STATE], "MachineDrainRule", (object) => ({
            ...object,
            metadata: {
              ...(object.metadata as Fields),
              // The later its name, the older the rule.
              creationTimestamp: `20${60 - Number(String((object.metadata as Fields).name).slice(0, 2))}-01-01T00:00:00Z`,
            },
          })),
        ),
    });

    expect(orderBy("age")).toEqual(ORDER);
  });

  it("open the Machines of a rule on their page, under the filter by the rule, from a button that the keyboard reaches, and leave the row alone (P8)", async () => {
    const { details } = await opened();
    const link = partOf("30-wait-jobs", "machines-link") as HTMLButtonElement;

    expect([link.tagName, link.type, link.tabIndex]).toEqual(["BUTTON", "button", 0]);
    expect(link.dataset.capiOpens).toBe(`drain-rule:${RULE("30-wait-jobs")}`);
    fireEvent.click(link);

    expect(host.navigateExtension.mock.calls).toEqual([["machines", { "drain-rule": RULE("30-wait-jobs") }]]);
    expect(details.set).not.toHaveBeenCalled();
  });

  it("follow a Machine that comes and a Cluster that changes its labels (P13)", async () => {
    const { stores } = await opened();
    const countOf = (name: string) => Number.parseInt(cellOf(name, "machines-link"), 10);
    const before = countOf("30-wait-jobs");

    expect(before).toBe(stores.machines.items.length);
    act(() => stores.machines.set(stores.machines.items.slice(1)));
    expect(countOf("30-wait-jobs")).toBe(before - 1);

    act(() => stores.clusters.set(clustersWith({})));
    expect(cellOf("30-wait-jobs", "machines-link")).toBe("0 Machines");
  });
});

describe("the search (SPEC-0013, P9)", () => {
  it.each([
    ["WaitCompleted", ["30-wait-jobs"]],
    ["skip", ["20-skip-monitoring"]],
    ["30-wait", ["30-wait-jobs"]],
    ["not valid", []],
  ])("finds, by %s, the rules %j", async (search, names) => {
    await opened();

    expect(found(search)).toEqual(names);
  });

  it("finds a rule that is deleting", async () => {
    await opened({ change: only("40-drain-rest", deleting) });

    expect(found("deleting")).toEqual(["40-drain-rest"]);
  });
});

describe("the filter by Cluster (SPEC-0013, P3)", () => {
  const FILTER = `${NAMESPACE}/${CLUSTER}`;
  const noRows = (id: string) => screen.getByTestId(`capi-machine-drain-rules-${id}`).textContent;

  it("shows no chip without the parameter", async () => {
    await opened();

    expect(chip()).toBeNull();
  });

  it("shows the rules that can apply to the Machines of the Cluster, counted in the header, under a chip that names it, and mounts nothing again", async () => {
    const { cluster, stores } = await opened({ states: [STATE, "no-status"] });
    const mounts = host.layoutMounts;

    expect(rowNames()).toHaveLength(ORDER.length + 1);
    act(() => cluster.set(FILTER));

    expect(rowNames().sort()).toEqual(ORDER);
    expect(header()).toContain(`${ORDER.length} items`);
    expect(chip()?.type).toBe("button");
    expect(chip()?.textContent).toBe(`Cluster ${CLUSTER}`);
    expect(chip()?.getAttribute("aria-label")).toBe(`Remove the filter by Cluster ${CLUSTER}`);

    // The labels of the Cluster say which.
    act(() => stores.clusters.set(clustersWith({ stage: "test" })));
    expect(rowNames().sort()).toEqual(EVERY);
    expect(header()).toContain(`${EVERY.length} items`);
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
    expect(document.activeElement).toBe(screen.getByTestId("host-search"));
  });

  it("says that the page did not find the Cluster, with no zero, and nothing of its rules", async () => {
    await opened({ cluster: `${NAMESPACE}/another` });

    expect(rowNames()).toEqual([]);
    expect(noRows("filter-cluster-unknown")).toBe(DRAIN_RULE_WORDS.clusterNotFound("another", NAMESPACE));
    expect(noRows("not-counted")).toBe("not counted");
    expect(screen.queryByTestId("capi-machine-drain-rules-empty")).toBeNull();
  });

  it("says that the Clusters were not read, and never that the Cluster is not there", async () => {
    await opened({
      cluster: FILTER,
      change: ({ clusters }) => {
        clusters.set([]);
        clusters.failures = [refusal("clusters", NAMESPACE)];
      },
    });

    expect(rowNames()).toEqual([]);
    expect(noRows("filter-cluster-unknown")).toBe(DRAIN_RULE_WORDS.clusterNotRead(CLUSTER, NAMESPACE));
    expect(noRows("not-counted")).toBe("not counted");
  });

  it("shows the spinner of the layout, with no count and no words, while the Clusters load", async () => {
    const stores = serving();

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf(paramOf(), paramOf(FILTER)));
    await loadEvery([NAMESPACE], ["MachineDrainRule", "Machine"]);

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("items");
    expect(screen.queryByTestId("capi-machine-drain-rules-filter-cluster-unknown")).toBeNull();

    await loadEvery([NAMESPACE], ["Cluster"]);
    expect(rowNames().sort()).toEqual(ORDER);
  });

  it("does not wait for the Machines, which say nothing of it", async () => {
    const stores = serving();

    hold(stores, [STATE]);
    select([NAMESPACE]);
    render(pageOf(paramOf(), paramOf(FILTER)));
    await loadEvery([NAMESPACE], ["MachineDrainRule", "Cluster"]);

    expect(rowNames().sort()).toEqual(ORDER);
    expect(cellOf("30-wait-jobs", "machines-link")).toBe("Machines");
    expect(cellOf("40-drain-rest", "machines-link")).toBe("All of the namespace");
  });

  it("says that the Cluster has no rule and what a drain does then, that its namespace is not selected, and that the address names no Cluster, as written", async () => {
    const { cluster, stores } = await opened({ cluster: FILTER, change: only("30-wait-jobs") });

    act(() => stores.clusters.set(clustersWith({})));
    expect(rowNames()).toEqual([]);
    expect(noRows("empty")).toBe(`No MachineDrainRules of ${CLUSTER} in ${NAMESPACE}`);
    expect(noRows("no-rules")).toBe("Every Pod that a drain evicts has the order 0");
    expect(header()).toContain("0 items");

    act(() => cluster.set("elsewhere/another"));
    expect(noRows("filter-outside")).toBe(
      "The namespace elsewhere of the Cluster another is not selected in the namespace filter, so the page has not read its MachineDrainRules.",
    );

    act(() => cluster.set("no-slash"));
    expect(chip()?.textContent).toBe("Cluster no-slash");
    expect(noRows("filter-invalid")).toBe(
      'The address names no Cluster: the value of cluster is "no-slash", which is not <namespace>/<name>.',
    );
    expect(rowNames()).toEqual([]);
  });

  it("says that the rules of the namespace of the Cluster are held back after a read that failed there, and never that it has none (SPEC-0004, P25)", async () => {
    await opened({
      states: [STATE, "no-status"],
      cluster: FILTER,
      change: (stores) => {
        stores.drainRules.set(objectsOf(["no-status"], "MachineDrainRule"));
        stores.drainRules.failures = [refusal("machinedrainrules", NAMESPACE)];
      },
    });

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("capi-notice-list-partial").textContent).toMatch(
      /The MachineDrainRules could not all be read/,
    );
    expect(screen.getByTestId("capi-machine-drain-rules-filter-held")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-drain-rules-empty")).toBeNull();
  });
});

describe("the states before the list (SPEC-0013, P1; SPEC-0004, P20)", () => {
  it("say that the host is checking, that the cluster serves no MachineDrainRule, and that it serves them at an older version alone", () => {
    const { unmount } = render(pageOf());

    expect(screen.getByTestId("capi-machine-drain-rules-checking").textContent).toBe(
      "Checking whether this cluster serves Cluster API",
    );
    expect(screen.getByRole("heading").textContent).toBe("Machine Drain Rules");
    expect(screen.queryByTestId("host-layout")).toBeNull();
    unmount();

    // The Clusters alone do not tell it: the page is that of another kind.
    serve(["clusters", "machines"]);
    render(pageOf());
    expect(screen.getByTestId("capi-machine-drain-rules-not-installed").textContent).toBe(
      "Cluster API is not installed in this cluster: it serves no MachineDrainRule at cluster.x-k8s.io/v1beta2",
    );
    cleanup();

    runInAction(() => {
      host.crdStore.items = [...DEFINITIONS, RULES];
    });
    host.registerApi({
      ...APIS.drainRules,
      apiVersionWithGroup: `${GROUP}/v1beta1`,
      apiBase: `/apis/${GROUP}/v1beta1/machinedrainrules`,
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-drain-rules-older").textContent).toBe(
      "This cluster serves MachineDrainRules at v1beta1 alone, which this extension does not read: it reads cluster.x-k8s.io/v1beta2, which came with Cluster API v1.11",
    );
  });

  it("give way to the list once the host registers the API and its store", () => {
    runInAction(() => {
      host.crdStore.items = [RULES];
      host.crdStore.isLoaded = true;
    });
    render(pageOf());
    expect(screen.getByTestId("capi-machine-drain-rules-checking")).toBeDefined();

    act(() => host.registerApi(APIS.drainRules, new FakeStore(APIS.drainRules)));

    expect(screen.queryByTestId("capi-machine-drain-rules-checking")).toBeNull();
    expect(screen.getByTestId("host-layout")).toBeDefined();
  });

  it("start a new list, with the rows that it reads anew, when the host replaces the store of the rules under the same base (SPEC-0004, P19)", async () => {
    const { stores } = await opened();
    const replacing = new FakeStore(APIS.drainRules);

    replacing.set(stores.drainRules.items.filter((rule) => rule.getName() === "30-wait-jobs"));
    act(() => host.registerApi({ ...APIS.drainRules }, replacing));

    expect(rowNames()).toEqual([]);
    expect(screen.getByTestId("host-spinner")).toBeDefined();

    await loadEvery([NAMESPACE]);
    expect(rowNames()).toEqual(["30-wait-jobs"]);
  });
});

describe("the states that are not the happy one (SPEC-0013; SPEC-0004, P25, P26)", () => {
  it("show the spinner of the layout and no count until the rules are read, then the words of the Empty state with what a drain does with no rule", async () => {
    serving();
    select([NAMESPACE]);
    render(pageOf());

    expect(screen.getByTestId("host-spinner")).toBeDefined();
    expect(header()).not.toContain("0 items");
    expect(screen.queryByTestId("capi-machine-drain-rules-empty")).toBeNull();

    await loadEvery([NAMESPACE]);

    expect(screen.getByTestId("capi-machine-drain-rules-empty").textContent).toContain(
      "No MachineDrainRules in the selected namespaces",
    );
    expect(screen.getByTestId("capi-machine-drain-rules-no-rules").textContent).toBe(
      "Every Pod that a drain evicts has the order 0",
    );
    expect(header()).toContain("0 items");
  });

  it.each([
    ["the Machines", "Machine", "machines", "the Machines were not read"],
    ["the Clusters", "Cluster", "clusters", "the Clusters were not read"],
  ] as const)(
    "count no Machine while %s load or once they were refused, and say why once they were",
    async (_what, kind, name, why) => {
      const stores = serving();

      hold(stores, [STATE]);
      stores[name].set([]);
      stores[name].failures = [refusal(name, NAMESPACE)];
      select([NAMESPACE]);
      render(pageOf());
      await loadEvery(
        [NAMESPACE],
        EVERY_KIND.filter((each) => each !== kind),
      );
      expect(linesOf("30-wait-jobs", "machines")).toEqual(["Machines"]);

      await loadEvery([NAMESPACE], [kind]);
      expect(linesOf("30-wait-jobs", "machines")).toEqual(["Machines", why]);
      expect(cellOf("40-drain-rest", "machines-link")).toBe("All of the namespace");
      // What it read of the rules is counted.
      expect(header()).toContain(`${ORDER.length} items`);
    },
  );

  it("say a refusal of the rules in the place of the rows, once, with its permission, and not counted in the header", async () => {
    await opened({
      change: ({ drainRules }) => {
        drainRules.set([]);
        drainRules.failures = [refusal("machinedrainrules", NAMESPACE)];
      },
    });

    const said = screen.getAllByTestId("capi-notice-list-restricted");

    expect(said).toHaveLength(1);
    expect(screen.getByTestId("host-layout").contains(said[0])).toBe(true);
    expect(said[0].textContent).toMatch(/get, list and watch on machinedrainrules of cluster\.x-k8s\.io/);
    expect(screen.getByTestId("capi-machine-drain-rules-not-counted").textContent).toBe("not counted");
    expect(screen.queryByTestId("capi-machine-drain-rules-empty")).toBeNull();
  });
});

describe("the details over the list (SPEC-0013, P10; SPEC-0004, P6, P13, P15)", () => {
  it("open from the name of a row, a button, by the address of the rule, with the sections in their order, and close on their icon", async () => {
    const { details } = await opened();
    const name = nameOf(RULE("30-wait-jobs"));

    expect([name.tagName, name.type]).toEqual(["BUTTON", "button"]);
    fireEvent.click(name);

    expect(details.set.mock.calls).toEqual([[RULE("30-wait-jobs")]]);
    expect(title()).toBe("MachineDrainRule: 30-wait-jobs");
    expect(
      [...screen.getByTestId("capi-machine-drain-rule-details").querySelectorAll("[data-testid*='-section-']")].map(
        (section) => section.getAttribute("data-testid"),
      ),
    ).toEqual([
      "capi-details-section-metadata",
      "capi-machine-drain-rule-section-rule",
      "capi-machine-drain-rule-section-machines",
      "capi-machine-drain-rule-section-pods",
      "capi-machine-drain-rule-section-order-among",
      "capi-details-section-events",
    ]);

    fireEvent.click(screen.getByTestId("capi-machine-drain-rule-details-close"));

    expect(details.clear).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("capi-machine-drain-rule-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(RULE("30-wait-jobs")));
  });

  it("open on a click on a row, and give the focus back to the name on Escape", async () => {
    const { details } = await opened();

    fireEvent.click(rowOf("10-logging-first"));
    expect(details.get()).toBe(RULE("10-logging-first"));

    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(screen.queryByTestId("capi-machine-drain-rule-details")).toBeNull();
    expect(document.activeElement).toBe(nameOf(RULE("10-logging-first")));
  });

  it("open another rule of the namespace over the same list, and a Cluster on its page (P12)", async () => {
    const { details } = await opened({ details: RULE("20-skip-monitoring") });

    fireEvent.click(within(drawer().getByTestId("capi-machine-drain-rule-tried-before-rule")).getByRole("button"));
    expect(details.get()).toBe(RULE("10-logging-first"));
    expect(title()).toBe("MachineDrainRule: 10-logging-first");
    expect(host.navigateExtension).not.toHaveBeenCalled();

    fireEvent.click(within(drawer().getByTestId("capi-machine-drain-rule-cluster")).getByRole("button"));
    expect(host.navigateExtension.mock.calls).toEqual([["clusters", { details: `${NAMESPACE}/${CLUSTER}` }]]);
  });

  it.each([
    [
      "capi-details-invalid",
      "no-slash",
      'The address names no MachineDrainRule: the value of details is "no-slash", which is not <namespace>/<name>.',
    ],
    [
      "capi-details-not-found",
      RULE("another"),
      `No MachineDrainRule ${NAMESPACE}/another is in the namespace ${NAMESPACE}, which was read.`,
    ],
  ])("say %s of an address that opens no rule", async (id, address, words) => {
    await opened({ details: address });

    expect(screen.getByTestId(id).textContent).toBe(words);
  });

  it("show a rule that the page read whatever the filter by Cluster keeps of it", async () => {
    await opened({
      cluster: `${NAMESPACE}/${CLUSTER}`,
      details: RULE("30-wait-jobs"),
      change: ({ clusters }) => clusters.set(clustersWith({})),
    });

    expect(rowNames().sort()).toEqual(EVERY);
    expect(title()).toBe("MachineDrainRule: 30-wait-jobs");
    expect(drawer().getByTestId("capi-machine-drain-rule-section-rule")).toBeDefined();
  });

  it("read a rule outside the namespaces of the filter through stores of their own, in its namespace alone, and load nothing more in the page", async () => {
    const stores = serving();
    const built = host.builtStores.length;
    const objects = fixtureSet(STATE).map((object) => hostObject(object as unknown as Fields));

    for (const api of Object.values(APIS)) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    hold(stores, ["no-status"]);
    select([NO_STATUS]);
    render(pageOf(paramOf(RULE("30-wait-jobs"))));
    await loadEvery([NO_STATUS]);
    await settle();

    expect(title()).toBe("MachineDrainRule: 30-wait-jobs");
    expect(drawer().getAllByTestId("capi-machine-drain-rule-tried-before-rule")).toHaveLength(2);

    const own = (
      host.builtStores.slice(built) as { api: { kind: string }; loadAll: { mock: { calls: unknown[][] } } }[]
    ).filter((store) => EVERY_KIND.includes(store.api.kind));

    expect(own.map((store) => store.api.kind).sort()).toEqual([...EVERY_KIND].sort());
    for (const store of own) {
      expect(
        store.loadAll.mock.calls.map(([options]) => (options as { namespaces: string[] }).namespaces),
        store.api.kind,
      ).toEqual([[NAMESPACE]]);
    }
    for (const store of [stores.drainRules, stores.clusters, stores.machines]) {
      expect(store.loadAll.mock.calls.map(([options]) => options?.namespaces)).toEqual([[NO_STATUS]]);
    }
    expect(rowNames()).toEqual([NO_STATUS]);
  });
});

describe("the behavior beside the mark Deleting (kit, Lists)", () => {
  it("stands at the middle of the line, as the marks of a cell do, so that their words line up", () => {
    const sheet = readFileSync(join(import.meta.dirname, "machine-drain-rules-page.module.scss"), "utf8");

    expect(/^\.word \{([^}]*)\}/m.exec(sheet)?.[1]).toMatch(/vertical-align: middle;/);
  });
});
