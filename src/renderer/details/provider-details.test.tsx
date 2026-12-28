// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { definition } from "../../../test/host-stores";
import {
  inventoryEntry,
  operatorOfVersions,
  operatorWithSettings,
  providerDeployment,
  providersOf,
  REFUSAL,
  SENTINEL,
  source,
} from "../../../test/provider-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { controllersOf } from "../../common/views/context";
import * as sections from "../../common/views/provider-details";
import { providerRows } from "../../common/views/provider-rows";
import styles from "./cluster-details.module.scss";
import { ProviderSections } from "./provider-details";

import type { KubeObjectData } from "../../common/status/index";
import type { ServedReads } from "../../common/views/provider-cells";
import type { ProviderDefinitions, ProviderRow } from "../../common/views/provider-rows";
import type { ProviderSource } from "../../common/views/providers";

// The sections of the details of a provider after its Summary (SPEC-0016, "The details", 2 to 6; P7 to P10, P14): what
// each draws of its data, what its links open, and what an error in one leaves of the others. The words of each value are
// cases of `provider-details.test.ts` and of `operator-settings.test.ts`.

vi.mock("../../common/views/provider-details", { spy: true });

const SERVED: ServedReads = { clusters: { state: "read" }, machines: { state: "read" } };
const LABEL = "infrastructure-docker";
const CORE = "cluster-api";
const PROVIDER = "cluster.x-k8s.io/provider";
const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
const SINCE = "2026-01-01T00:00:00Z";

// A definition with the versions that it serves, the last one stored.
function versioned(kind: string, group: string, label: string, versions: string[], contract?: string): KubeObjectData {
  const object = definition(`${kind.toLowerCase()}s.${group}`, group, kind, {
    [PROVIDER]: label,
    ...(contract === undefined ? {} : { [`cluster.x-k8s.io/${contract}`]: contract }),
  }) as unknown as KubeObjectData & { spec: object };

  return {
    ...object,
    spec: {
      ...object.spec,
      versions: versions.map((name) => ({ name, served: true, storage: name === versions.at(-1) })),
    },
  } as KubeObjectData;
}

const DEFINITIONS: KubeObjectData[] = [
  versioned("DevMachine", INFRASTRUCTURE, LABEL, ["v1beta1", "v1beta2"], "v1beta2"),
  versioned("DevCluster", INFRASTRUCTURE, LABEL, ["v1beta2"]),
  versioned("Cluster", "cluster.x-k8s.io", CORE, ["v1beta1", "v1beta2"]),
];

const DEPLOYMENTS = [
  providerDeployment("capd-second", "capd-system", LABEL, "False", { reason: "NoReplicas", since: SINCE }),
  providerDeployment("capd-first", "capd-system", LABEL, "True", { availableReplicas: 1, since: SINCE }),
];

type Condition = readonly [type: string, status: string, reason?: string, message?: string];

const READY: readonly Condition[] = [
  ["PreflightCheckPassed", "True"],
  ["ProviderInstalled", "True"],
  ["Ready", "True"],
];

// An object of the operator for the provider, with the conditions and the fields that a case gives.
function operator(
  conditions: readonly Condition[] = READY,
  {
    namespace = "team-a",
    generation = 1,
    status = {},
    ...versions
  }: { namespace?: string; generation?: number; status?: object; installed?: string; wanted?: string } = {},
): KubeObjectData {
  const object = operatorOfVersions("InfrastructureProvider", "docker", namespace, versions);

  return {
    ...object,
    metadata: { ...object.metadata, generation },
    status: {
      ...(object.status as object),
      conditions: conditions.map(([type, value, reason = `${type}Reason`, message = ""]) => ({
        type,
        status: value,
        reason,
        message,
        lastTransitionTime: SINCE,
      })),
      ...status,
    },
  } as KubeObjectData;
}

interface Given {
  readonly label?: string;
  readonly operators?: readonly KubeObjectData[];
  readonly deployments?: ProviderSource;
  readonly inventory?: ProviderSource;
  readonly definitions?: ProviderDefinitions;
  readonly clusters?: readonly string[];
}

function rowOf({
  label = LABEL,
  operators = [],
  deployments = source("deployments", DEPLOYMENTS),
  inventory = source("inventory", [inventoryEntry(CORE, "capi-system", { type: "CoreProvider" })]),
  definitions = { state: "read", items: DEFINITIONS },
  clusters,
}: Given = {}): ProviderRow {
  const providers = {
    ...providersOf(deployments, source("InfrastructureProvider", operators)),
    inventory,
  };
  const row = providerRows({
    now: Date.parse("2026-01-02T00:00:00Z"),
    definitions,
    providers,
    controllers: controllersOf({ providers }),
    clusters: [],
    machines: [],
  }).find((each) => each.label === label);

  if (row === undefined) throw new Error(`No row ${label}`);
  return clusters === undefined ? row : { ...row, clusters };
}

function drawn(row: ProviderRow, served = SERVED) {
  const viewHost = viewHostOfMocks();
  const element = (next: ProviderRow, reads: ServedReads) => (
    <ProviderSections row={next} served={reads} host={viewHost} />
  );
  const view = render(element(row, served));

  return { viewHost, view, show: (next: ProviderRow, reads = SERVED) => view.rerender(element(next, reads)) };
}

const part = (id: string) => screen.getByTestId(`capi-provider-details-${id}`);
const parts = (id: string) => screen.queryAllByTestId(`capi-provider-details-${id}`);
const titles = () => [...document.querySelectorAll("h6")].map((title) => title.textContent);
const cellsOf = (row: HTMLElement) => [...row.querySelectorAll(".TableCell")].map((cell) => cell.textContent);
const headsOf = (id: string) =>
  [...(part(`${id}-table-box`).querySelectorAll(".TableHead .TableCell") ?? [])].map((cell) => cell.textContent);
const opensOf = (element: Element) =>
  [...element.querySelectorAll("[data-capi-opens]")].map((each) => each.getAttribute("data-capi-opens"));
const rowsOfInstall = () =>
  parts("condition").map((row) => [
    row.querySelector('[data-testid="capi-provider-details-condition-name"]')?.textContent,
    row.querySelector(".value")?.textContent,
  ]);

const NOT_WRITTEN = {
  preflight: "Not written: the preflight checks have not passed.",
  later: "Not written: a later step has not ended. If this lasts, the log of the operator says why.",
  upgrade: "Not written: only an upgrade writes it.",
  install: "Not written: it follows the install.",
};

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
});

describe("the sections (SPEC-0016, The details, 2 to 6)", () => {
  it("are in the order of the spec, Install and upgrade for an object of the operator alone", () => {
    const { show } = drawn(rowOf());

    expect(titles()).toEqual(["Controller", "Inventory", "Kinds", "Clusters"]);

    show(rowOf({ operators: [operator()] }));
    expect(titles()).toEqual(["Controller", "Install and upgrade", "Inventory", "Kinds", "Clusters"]);
  });

  it("draw no metadata of the host, no events, and no cell that is empty", () => {
    drawn(
      rowOf({
        operators: [operator()],
        inventory: source("inventory", [inventoryEntry(LABEL, "capd-system")]),
        clusters: ["team-a/one"],
      }),
    );

    expect(screen.queryByTestId("host-meta")).toBeNull();
    expect(document.querySelector('[data-testid*="event"]')).toBeNull();

    const cells = [...document.querySelectorAll(".TableCell")].map((cell) => cell.textContent);

    expect(cells.length).toBeGreaterThan(0);
    expect(cells.filter((text) => text?.trim() === "")).toEqual([]);
  });
});

describe("Controller (SPEC-0016, The details, 2; P10)", () => {
  it("has a row for each Deployment, its name a link to its details of the host, whose click stops there", () => {
    const clicked = vi.fn();

    window.addEventListener("click", clicked);
    drawn(rowOf());

    expect(headsOf("deployments")).toEqual(["Name", "Namespace", "Available", "Available replicas"]);
    expect(parts("deployment").map(cellsOf)).toEqual([
      ["capd-first", "capd-system", `True, MinimumReplicasAvailable since ${SINCE}`, "1"],
      ["capd-second", "capd-system", `False, NoReplicas since ${SINCE}`, "0"],
    ]);

    const link = within(parts("deployment")[0]).getByRole("link");

    expect(link.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent("/apis/apps/v1/namespaces/capd-system/deployments/capd-first")}`,
    );
    fireEvent.click(link);
    expect(host.navigate).toHaveBeenCalledTimes(1);
    expect(clicked).not.toHaveBeenCalled();
    window.removeEventListener("click", clicked);
  });

  it("says why it has no row: no Deployment read, or a read that was refused", () => {
    const { show } = drawn(rowOf({ deployments: source("deployments", []), operators: [operator()] }));

    expect(part("deployments-none").textContent).toBe("No Deployment of this provider was read.");
    expect(parts("deployments-table-box")).toEqual([]);

    show(rowOf({ deployments: source("deployments", [], { state: "held", failures: [REFUSAL] }) }));
    expect(part("deployments-none").textContent).not.toBe("");
    expect(part("deployments-none").textContent).not.toBe("No Deployment of this provider was read.");

    const held = source("deployments", [], { state: "held", failures: [REFUSAL] });
    const inPart = source("deployments", [], { cover: { over: "namespaces", namespaces: ["ns-x"], after: [] } });

    for (const deployments of [held, inPart]) {
      const row = rowOf({ deployments, operators: [operator()] });

      show(row);
      expect(row.controller.state).toBe("known");
      expect(row.unread.deployments).toHaveLength(1);
      expect(part("deployments-none").textContent).toBe(row.unread.deployments.join(""));
    }
  });

  it("says that the Deployments and the operator do not agree, in the line of the overview", () => {
    const { show } = drawn(rowOf({ operators: [operator()] }));

    expect(part("deployments-disagree").textContent).toBe(
      "The Deployments and the object of the Cluster API Operator do not agree.",
    );

    show(rowOf());
    expect(parts("deployments-disagree")).toEqual([]);
  });
});

describe("Install and upgrade (SPEC-0016, P7)", () => {
  it("gives the object, the version installed and the version wanted, with their words where one is absent", () => {
    const { show } = drawn(rowOf({ operators: [operator(READY, { installed: "v1.14.4", wanted: "v1.15.1" })] }));

    expect(part("install-object").querySelector("span.value > span")?.textContent).toBe(
      "InfrastructureProvider team-a/docker",
    );
    expect(part("installed").textContent).toBe("Version installedv1.14.4");
    expect(part("wanted").textContent).toBe("v1.15.1");
    expect(part("wanted-tooltip").textContent).toBe(
      "A version that is set can be the choice of the operator, which fills an empty one.",
    );

    show(rowOf({ operators: [operator()] }));
    expect(part("installed").textContent).toBe("Version installedNone yet");
    expect(part("wanted").textContent).toBe("Not set: the operator chooses it");
  });

  it("gives the generation with the mark of freshness, while it differs from the one observed", () => {
    const { show } = drawn(
      rowOf({ operators: [operator(READY, { generation: 3, status: { observedGeneration: 2 } })] }),
    );

    expect(part("generation").querySelector<HTMLElement>("[data-word]")?.dataset.word).toBe("stale");
    expect(part("generation").textContent).toContain("generation 3, observed 2");

    show(rowOf({ operators: [operator(READY, { generation: 3, status: { observedGeneration: 3 } })] }));
    expect(parts("generation")).toEqual([]);
  });

  it.each([
    [{}, "Not written: the operator did not read this object yet."],
    [{ observedGeneration: 1 }, "Not written: the operator read this object. If this lasts, its log says why."],
  ])("says in the place of the four why none is written, with a status %o", (status, words) => {
    drawn(rowOf({ operators: [operator([], { status })] }));

    expect(part("unwritten").textContent).toBe(words);
    expect(parts("condition")).toEqual([]);
  });

  it("draws the four in the order of the work, with the weight, the reason, the message and the time, and never the words of none", () => {
    drawn(
      rowOf({
        operators: [
          operator([
            ["Ready", "True"],
            ["ProviderUpgraded", "True"],
            ["ProviderInstalled", "True"],
            ["PreflightCheckPassed", "False", "NoVersion", "no version can be installed"],
          ]),
        ],
      }),
    );

    expect(rowsOfInstall().map(([name]) => name)).toEqual([
      "Preflight checks",
      "Installed",
      "Upgraded",
      "Controller ready",
    ]);

    const [preflight] = parts("condition");

    expect(within(preflight).getByTestId("capi-details-weight").dataset.word).toBe("Issue");
    expect(preflight.textContent).toContain("False, NoVersion");
    expect(preflight.textContent).toContain(`since ${SINCE}`);
    expect(preflight.textContent).toContain("no version can be installed");
    expect(parts("unwritten")).toEqual([]);
  });

  it("says of each that is absent why it is not written, before and after the preflight checks have passed", () => {
    const { show } = drawn(rowOf({ operators: [operator([["PreflightCheckPassed", "False"]])] }));

    expect(rowsOfInstall().slice(1)).toEqual([
      ["Installed", NOT_WRITTEN.preflight],
      ["Upgraded", NOT_WRITTEN.upgrade],
      ["Controller ready", NOT_WRITTEN.install],
    ]);

    show(rowOf({ operators: [operator([["PreflightCheckPassed", "True"]])] }));
    expect(rowsOfInstall()[1]).toEqual(["Installed", NOT_WRITTEN.later]);

    show(rowOf({ operators: [operator([["ProviderInstalled", "True"]])] }));
    expect(rowsOfInstall()[0]).toEqual(["Preflight checks", "Not written."]);
  });

  it("says beside Installed which version stays, and beside Controller ready that it is not updated, with its note in the tooltip of its name", () => {
    const failed: Condition[] = [
      ["PreflightCheckPassed", "True"],
      ["ProviderInstalled", "False", "ComponentsFetchError"],
      ["Ready", "True"],
    ];
    const { show } = drawn(rowOf({ operators: [operator(failed, { installed: "v1.14.4" })] }));
    const names = () => parts("condition-name-tooltip").map((tooltip) => tooltip.textContent);

    expect(parts("condition")[1].textContent).toContain("ComponentsFetchError");
    expect(parts("condition")[1].textContent).toContain("v1.14.4 stays installed: a later step failed.");
    expect(parts("condition")[3].textContent).toContain("Not updated while Installed is not True.");
    expect(names()).toEqual(["The operator rewrites the reason and the message only when the status changes."]);

    show(rowOf({ operators: [operator()] }));
    expect(part("install").textContent).not.toContain("stays installed");
    expect(part("install").textContent).not.toContain("Not updated while");
  });

  it("opens nothing from the message of one of the four, though it names an object", () => {
    const failed: Condition = ["ProviderInstalled", "False", "R", "* Cluster one: is not ready"];

    drawn(rowOf({ operators: [operator([["PreflightCheckPassed", "True"], failed])] }));

    const installed = parts("condition")[1];

    expect(installed.querySelector("button, a")).toBeNull();
    expect(installed.textContent).toContain("Cluster one");
  });

  it("is once for each object of the operator, whose title tells it from the other", () => {
    drawn(
      rowOf({
        operators: [
          operator(READY, { namespace: "team-b", installed: "v1.14.4" }),
          operator(READY, { namespace: "team-a", installed: "v1.15.1" }),
        ],
      }),
    );

    expect(titles().slice(1, 3)).toEqual([
      "Install and upgrade: InfrastructureProvider team-a/docker",
      "Install and upgrade: InfrastructureProvider team-b/docker",
    ]);
    expect(parts("installed").map((row) => row.textContent)).toEqual([
      "Version installedv1.15.1",
      "Version installedv1.14.4",
    ]);
  });

  it("has every other condition in the table of the conditions, whose message opens nothing", () => {
    const { show } = drawn(
      rowOf({ operators: [operator([...READY, ["Another", "False", "R", "* Cluster one: is not ready"]])] }),
    );
    const others = screen.getByTestId("capi-details-section-conditions");

    expect(within(others).getAllByTestId("capi-details-condition")).toHaveLength(1);
    expect(others.textContent).toContain("Another");
    expect(others.textContent).toContain("Cluster one");
    expect(others.querySelector("button")).toBeNull();

    show(rowOf({ operators: [operator()] }));
    expect(screen.queryByTestId("capi-details-section-conditions")).toBeNull();
  });
});

describe("the settings of an object of the operator (SPEC-0016, P9, P10)", () => {
  const settings = () =>
    parts("setting").map((row) => [
      row.querySelector(".name")?.textContent,
      [...row.querySelectorAll(".value > div")].map((line) => line.textContent),
    ]);

  it("are a row for each, those that name a Secret or a ConfigMap with a copy control for each line", () => {
    const { show } = drawn(rowOf({ operators: [operatorWithSettings("InfrastructureProvider", "docker", "team-a")] }));

    expect(titles()).toContain("Settings");
    expect(settings()).toEqual([
      ["Variables and credentials", ["Secret secrets-namespace/variablescopy"]],
      ["Additional manifests", ["ConfigMap team-a/manifestscopy"]],
      ["Components fetched by", expect.any(Array)],
      ["Patches", ["3"]],
      ["Feature gates", ["ClusterTopology Disabled", "MachinePool Enabled"]],
      ["Namespace watched", ["watched-namespace"]],
      ["Concurrent reconciles", ["7"]],
      ["Log verbosity", ["0"]],
      ["Replicas set", ["2"]],
      ["Arguments of the manager", expect.any(Array)],
      ["Container manager", expect.any(Array)],
      ["Container sidecar", expect.any(Array)],
      ["Image pull Secrets", ["pull-onecopy", "pull-twocopy"]],
      ["Additional Deployments", ["second-manager"]],
    ]);

    show(rowOf({ operators: [operator()] }));
    expect(titles()).not.toContain("Settings");
    expect(settings()).toEqual([]);
  });

  it("show no value, no address, no patch and no command, in no text, attribute or tooltip of the sections", () => {
    const { view } = drawn(rowOf({ operators: [operatorWithSettings("InfrastructureProvider", "docker", "team-a")] }));

    expect(view.container.innerHTML).toContain("PLAIN_VARIABLE");
    expect(view.container.innerHTML).toContain("REFERRED_VARIABLE");
    expect(view.container.innerHTML).not.toContain(SENTINEL);
  });
});

describe("the copy controls (SPEC-0016, P10)", () => {
  const LINES = [
    "InfrastructureProvider team-a/docker",
    "Secret secrets-namespace/variables",
    "ConfigMap team-a/manifests",
    "pull-one",
    "pull-two",
    LABEL,
  ];
  const all = () =>
    drawn(
      rowOf({
        operators: [operatorWithSettings("InfrastructureProvider", "docker", "team-a")],
        inventory: source("inventory", [inventoryEntry(LABEL, "capd-system")]),
      }),
    );

  it("copy the text of the object of the operator, of each Secret and ConfigMap, and of the entry of the inventory", async () => {
    const writeText = vi.fn(async (_text: string) => undefined);

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    all();
    expect(parts("copy").map((button) => button.getAttribute("aria-label"))).toEqual(
      LINES.map((line) => `Copy ${line}`),
    );
    await act(async () => {
      for (const button of parts("copy")) fireEvent.click(button);
    });
    expect(writeText.mock.calls).toEqual(LINES.map((line) => [line]));
  });

  it("select the text where the frame has no clipboard", () => {
    vi.stubGlobal("navigator", {});
    all();
    fireEvent.click(parts("copy")[1]);
    expect(window.getSelection()?.toString()).toBe(LINES[1]);
  });
});

describe("Inventory (SPEC-0016, The details, 4)", () => {
  it("has a row for each entry, a field that is absent as a dash, and Watched namespace where it is set alone", () => {
    drawn(
      rowOf({
        inventory: source("inventory", [
          inventoryEntry(LABEL, "team-b"),
          inventoryEntry(LABEL, "team-a", {
            providerName: "docker",
            type: "InfrastructureProvider",
            version: "v1.15.1",
            watchedNamespace: "watched",
          }),
        ]),
      }),
    );

    expect(headsOf("inventory")).toEqual(["Name", "Namespace", "Type", "Provider name", "Version", "Age"]);

    const [first, second] = parts("entry").map(cellsOf);

    expect(first[1]).toMatch(/^team-aWatched namespace watched/);
    expect([first[0], ...first.slice(2)]).toEqual([
      `${LABEL}copy`,
      "InfrastructureProvider",
      "docker",
      "v1.15.1",
      SINCE,
    ]);
    expect(second).toEqual([`${LABEL}copy`, "team-b", "-", "-", "-", SINCE]);
    expect(parts("watched-namespace-tooltip").map((tooltip) => tooltip.textContent)).toEqual([
      "Deprecated by the project",
    ]);
  });

  it("says why it has no row: no entry names the provider, or the inventory was refused", () => {
    const { show } = drawn(rowOf());

    expect(part("inventory-none").textContent).toBe("No object of the inventory of clusterctl names this provider.");

    const refused = rowOf({ inventory: source("inventory", [], { state: "held", failures: [REFUSAL] }) });

    show(refused);
    expect(refused.unread.inventory).not.toEqual([]);
    expect(part("inventory-none").textContent).toBe(refused.unread.inventory.join(""));
  });
});

describe("Kinds (SPEC-0016, P8, P14)", () => {
  it("has a row for each definition, a kind with no page of the extension as text", () => {
    drawn(rowOf());

    expect(headsOf("kinds")).toEqual(["Kind", "Group", "Served versions", "Storage version", "Contract"]);

    const [first, second] = parts("kind").map(cellsOf);

    expect(first.slice(0, 4)).toEqual(["DevCluster", INFRASTRUCTURE, "v1beta2", "v1beta2"]);
    expect(second.slice(0, 4)).toEqual(["DevMachine", INFRASTRUCTURE, "v1beta1, v1beta2", "v1beta2"]);
    expect(parts("kind-contract").map((cell) => cell.textContent)).toEqual(["N/A", "v1beta2"]);
    expect(parts("kind-contract-tooltip").map((tooltip) => tooltip.textContent)).toEqual([
      "This definition declares no contract.",
    ]);
    expect(opensOf(part("kinds"))).toEqual([]);
  });

  it("opens the page of a kind that has one, with no parameter", () => {
    const { viewHost } = drawn(rowOf({ label: CORE }));
    const button = within(part("kinds")).getByRole("button");

    expect(button.textContent).toBe("Cluster");
    expect(opensOf(part("kinds"))).toEqual(["page:clusters"]);
    fireEvent.click(button);
    expect(viewHost.openPage.mock.calls).toEqual([["clusters"]]);
  });

  it("says why it has no row where the definitions were not listed", () => {
    drawn(rowOf({ definitions: { state: "not-listed" } }));
    expect(part("kinds-none").textContent).toContain("The definitions could not be listed");
    expect(parts("kind")).toEqual([]);
  });
});

describe("Clusters (SPEC-0016, The details, 6; P11, P14)", () => {
  const named = (count: number) =>
    Array.from({ length: count }, (_, index) => `team-a/cluster-${String(index + 1).padStart(2, "0")}`);
  const long = () => part("clusters-table-box").parentElement?.className;

  it("has a row for each Cluster that it serves, a link to its details", () => {
    const { viewHost } = drawn(rowOf({ clusters: ["team-b/one", "team-a/two"] }));

    expect(parts("cluster").map(cellsOf)).toEqual([
      ["one", "team-b"],
      ["two", "team-a"],
    ]);
    expect(opensOf(part("clusters"))).toEqual(["cluster:team-b/one", "cluster:team-a/two"]);
    fireEvent.click(within(parts("cluster")[1]).getByRole("button"));
    expect(viewHost.openCluster.mock.calls).toEqual([["team-a", "two"]]);
  });

  it("scrolls in its own box, which the keyboard reaches, past 20 rows alone", () => {
    const { show } = drawn(rowOf({ clusters: named(20) }));

    expect(parts("cluster")).toHaveLength(20);
    expect(long()).toBe("");

    show(rowOf({ clusters: named(21) }));
    expect(parts("cluster")).toHaveLength(21);
    expect(long()).toBe(styles.longRows);
    expect(part("clusters-table-box").tabIndex).toBe(0);
  });

  it("is Every Cluster for the core, a link to their page", () => {
    const { viewHost } = drawn(rowOf({ label: CORE, clusters: named(2) }));
    const button = part("every-cluster");

    expect(button.textContent).toBe("Every Cluster");
    expect(button.getAttribute("data-capi-opens")).toBe("page");
    expect(parts("cluster")).toEqual([]);
    fireEvent.click(button);
    expect(viewHost.openPage.mock.calls).toEqual([["clusters"]]);
  });

  it("is the spinner while they load, then 0 or N/A with why", () => {
    const { show } = drawn(rowOf(), { ...SERVED, clusters: { state: "pending" } });

    expect(within(part("clusters")).getByTestId("capi-details-spinner")).toBeDefined();
    expect(parts("clusters-none")).toEqual([]);

    show(rowOf());
    expect(part("clusters-none").textContent).toBe(
      "0No Cluster read in the namespaces selected names a kind of this provider.",
    );

    show(rowOf(), {
      ...SERVED,
      clusters: { state: "held", noun: "Clusters", permission: "list on clusters" },
    });
    expect(part("clusters-none").textContent).toBe(
      "N/AThe Clusters could not all be read in the namespaces selected: reading them takes list on clusters.",
    );
  });
});

describe("an error in a section (SPEC-0016, The details)", () => {
  const row = () => rowOf({ operators: [operator()] });
  const TITLES = ["Controller", "Install and upgrade", "Inventory", "Kinds", "Clusters"];

  it.each([
    ["controllerSectionOf", "Controller"],
    ["installSectionsOf", "Install and upgrade"],
    ["inventorySectionOf", "Inventory"],
    ["kindsSectionOf", "Kinds"],
    ["clustersSectionOf", "Clusters"],
  ] as const)(
    "in %s leaves every section but its own, which is drawn again as the provider changes",
    (which, title) => {
      const failing = vi.spyOn(sections, which);

      vi.spyOn(console, "error").mockImplementation(() => undefined);
      failing.mockImplementation(() => {
        throw new TypeError(`${title} failed`);
      });

      const { show } = drawn(row());

      expect([...document.querySelectorAll(".ErrorBoundary")].map((error) => error.textContent)).toEqual([
        `TypeError: ${title} failed`,
      ]);
      expect(titles()).toEqual(TITLES.filter((each) => each !== title));

      failing.mockRestore();
      // The same content keeps the error: only a change draws the section again.
      show(row());
      expect(document.querySelectorAll(".ErrorBoundary")).toHaveLength(1);

      show({ ...row(), clusters: ["team-a/one"] });
      expect(document.querySelector(".ErrorBoundary")).toBeNull();
      expect(titles()).toEqual(TITLES);
    },
  );

  it("of one object of the operator leaves the section of the other", async () => {
    const { installSectionsOf } = await vi.importActual<typeof sections>("../../common/views/provider-details");

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.spyOn(sections, "installSectionsOf").mockImplementation((given) => {
      if (given.operators.some(({ namespace }) => namespace === "team-a")) throw new TypeError("team-a failed");
      return installSectionsOf(given);
    });
    drawn(rowOf({ operators: [operator(READY), operator(READY, { namespace: "team-b" })] }));

    expect(document.querySelectorAll(".ErrorBoundary")).toHaveLength(1);
    expect(titles()).toContain("Install and upgrade: InfrastructureProvider team-b/docker");
  });
});
