import { describe, expect, it } from "vitest";
import {
  inventoryEntry,
  operatorOfVersions,
  providerDeployment,
  providersOf,
  REFUSAL,
  source,
} from "../../../test/provider-sources";
import { controllersOf } from "./context";
import {
  clustersCell,
  definitionsNotice,
  matchesSearch,
  noMatchLines,
  providerRowCells,
  servedReadOf,
  stateCells,
} from "./provider-cells";
import { controllerWhy, namespaceWords, providerRows, typeWords, versionWords } from "./provider-rows";
import { PROVIDER_LABEL } from "./providers";
import { NO_READS, reduceReads } from "./read-state";
import { PROVIDER_WORDS, PROVIDERS_PAGE_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ServedRead, ServedReads } from "./provider-cells";
import type { ProviderRow, ProvidersPartInput } from "./provider-rows";
import type { ProvidersObjects } from "./providers";
import type { KindDescriptor, ReadEvent, ReadFailure } from "./read-state";

// The cases of SPEC-0016, "Tests", "Unit", for the cells of the list of the providers (P5, P6, P11, "The page and its
// list"), on the rows that `provider-rows.ts` gives from the data of `test/provider-sources.ts`.

const DOCKER = "infrastructure-docker";
const READ: ServedReads = { clusters: { state: "read" }, machines: { state: "read" } };
const NOW = Date.parse("2026-01-01T00:01:00Z");
const PERMISSION = "list and watch on clusters of cluster.x-k8s.io";

type Condition = {
  readonly type: string;
  readonly status: string;
  readonly reason?: string;
  readonly message?: string;
};

// An object of the operator, with the messages of its conditions, which the operator writes.
function operator(
  kind: string,
  name: string,
  namespace: string,
  conditions: readonly Condition[],
  options: {
    readonly deleting?: boolean;
    readonly createdAt?: string;
    readonly installed?: string;
    readonly wanted?: string;
  } = {},
): KubeObjectData {
  const { installed = "v1.14.4", wanted = installed } = options;
  const object = operatorOfVersions(kind, name, namespace, { installed, wanted }, conditions);

  return {
    ...object,
    metadata: {
      ...object.metadata,
      ...(options.createdAt === undefined ? {} : { creationTimestamp: options.createdAt }),
      ...(options.deleting === true
        ? { deletionTimestamp: "2026-01-01T00:00:30Z", finalizers: ["provider.cluster.x-k8s.io"] }
        : {}),
    },
  } as KubeObjectData;
}

const docker = (namespace: string, conditions: readonly Condition[], options?: Parameters<typeof operator>[4]) =>
  operator("InfrastructureProvider", "docker", namespace, conditions, options);

const HEALTHY: readonly Condition[] = ["PreflightCheckPassed", "ProviderInstalled", "Ready"].map((type) => ({
  type,
  status: "True",
}));
const conditionsWith = (...changed: readonly Condition[]): Condition[] => [
  ...HEALTHY.filter(({ type }) => !changed.some((each) => each.type === type)),
  ...changed,
];
const UNHEALTHY = conditionsWith({
  type: "Ready",
  status: "False",
  reason: "DeploymentUnavailable",
  message: "no replica",
});
const DEGRADED = conditionsWith({
  type: "ProviderInstalled",
  status: "False",
  reason: "ComponentsFetchError",
  message: "* fetch failed\n  * twice",
});

function definition(label: string, group: string, kind: string): KubeObjectData {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: `${kind.toLowerCase()}s.${group}`, labels: { [PROVIDER_LABEL]: label } },
    spec: { group, names: { kind }, versions: [] },
  };
}

const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
const BOOTSTRAP = "bootstrap.cluster.x-k8s.io";
const DEFINITIONS = [
  definition("cluster-api", "cluster.x-k8s.io", "Cluster"),
  definition(DOCKER, INFRASTRUCTURE, "DevCluster"),
  definition("bootstrap-kubeadm", BOOTSTRAP, "KubeadmConfig"),
  definition("ipam-demo", "ipam.dev.example", "DemoPool"),
  definition("other", "dev.example", "Other"),
];

function clusterOf(namespace: string, name: string): KubeObjectData {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name, namespace },
    spec: { infrastructureRef: { apiGroup: INFRASTRUCTURE, kind: "DevCluster", name } },
  };
}

function rowsOf(providers: ProvidersObjects, input: Partial<ProvidersPartInput> = {}): ProviderRow[] {
  return providerRows({
    now: NOW,
    definitions: { state: "read", items: DEFINITIONS },
    providers,
    controllers: controllersOf({ providers }),
    clusters: [],
    machines: [],
    ...input,
  });
}

function rowOf(label: string, providers: ProvidersObjects, input?: Partial<ProvidersPartInput>): ProviderRow {
  const row = rowsOf(providers, input).find((each) => each.label === label);

  if (row === undefined) throw new Error(`No row ${label}`);
  return row;
}

// The row of the provider of the development infrastructure, with these objects of the operator.
function dockerRow(...objects: readonly KubeObjectData[]): ProviderRow {
  return rowOf(DOCKER, providersOf(source("deployments", []), source("InfrastructureProvider", objects)));
}

describe("how the page read a kind (P11)", () => {
  const KEY = "/clusters";
  const kind: KindDescriptor & { key: string } = {
    key: KEY,
    kind: "Cluster",
    noun: "Clusters",
    resource: "clusters",
    group: "cluster.x-k8s.io",
    feeds: "provider-clusters",
  };
  const refused: ReadFailure = { refused: true, message: "refused" };
  const failed: ReadFailure = { refused: false, message: "failed" };
  const filter = (...namespaces: readonly string[]): ReadEvent => ({
    type: "filter-changed",
    namespaces,
    selectedAll: false,
  });
  const load = (id: number, namespaces: readonly string[], failures: readonly ReadFailure[] = [], pastBudget = false) =>
    [
      { type: "load-started", kind: KEY, id, namespaces },
      ...failures.map((failure) => ({ type: "load-failed", kind: KEY, id, failure }) as const),
      { type: "load-ended", kind: KEY, id, overWholeCluster: false, followed: true, pastBudget, at: 1 },
    ] as readonly ReadEvent[];
  const after = (...events: readonly ReadEvent[]) => servedReadOf(events.reduce(reduceReads, NO_READS), kind);

  it("tells a read that never started, a kind that is not served, a first load that runs and one that ended", () => {
    expect(servedReadOf(NO_READS, kind)).toEqual({ state: "not-started" });
    expect(servedReadOf([filter("a")].reduce(reduceReads, NO_READS), { ...kind, key: undefined })).toEqual({
      state: "not-served",
    });
    expect(after(filter("a"))).toEqual({ state: "pending" });
    expect(after(filter("a"), ...load(1, ["a"]).slice(0, 1))).toEqual({ state: "pending" });
    expect(after(filter("a"), ...load(1, ["a"]))).toEqual({ state: "read" });
    // One that is not followed was read too.
    expect(after(filter("a"), ...load(1, ["a"], [], true))).toEqual({ state: "read" });
  });

  it("is held by one namespace selected that a refusal holds back, with the permission, and by a failure with none", () => {
    expect(after(filter("a", "b"), ...load(1, ["a", "b"], [refused]))).toEqual({
      state: "held",
      noun: "Clusters",
      permission: PERMISSION,
    });
    expect(after(filter("a", "b"), ...load(1, ["a", "b"], [failed]))).toEqual({
      state: "held",
      noun: "Clusters",
      permission: undefined,
    });
  });

  it("stays held while a namespace that the filter adds loads", () => {
    expect(after(filter("a"), ...load(1, ["a"], [refused]), filter("a", "b"))).toMatchObject({ state: "held" });
  });

  it("waits again for a namespace that the filter adds, until its load ends", () => {
    expect(after(filter("a"), ...load(1, ["a"]), filter("a", "b"))).toEqual({ state: "pending" });
    expect(after(filter("a"), ...load(1, ["a"]), filter("a", "b"), ...load(2, ["a", "b"]))).toEqual({ state: "read" });
  });
});

describe("the column Clusters (P11, The page and its list)", () => {
  const CLUSTERS = [
    clusterOf("team-b", "alpha"),
    clusterOf("team-a", "delta"),
    clusterOf("team-a", "beta"),
    clusterOf("team-a", "alpha"),
    clusterOf("team-a", "gamma"),
  ];
  const MACHINES = [
    {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      metadata: { name: "m", namespace: "team-a" },
      spec: {
        clusterName: "beta",
        bootstrap: { configRef: { apiGroup: BOOTSTRAP, kind: "KubeadmConfig", name: "m" } },
      },
    },
  ] as KubeObjectData[];
  const row = (label: string, input: Partial<ProvidersPartInput> = {}) =>
    rowOf(label, providersOf(source("deployments", [])), { clusters: CLUSTERS, machines: MACHINES, ...input });
  const clusters = (read: ServedRead): ServedReads => ({ ...READ, clusters: read });
  const machines = (read: ServedRead): ServedReads => ({ ...READ, machines: read });
  const na = (...why: readonly string[]) => ({ text: "N/A", tooltip: why, sort: [1, 0], pending: false });
  const held = (noun: string): ServedRead => ({
    state: "held",
    noun,
    permission: PERMISSION,
  });

  it("counts the Clusters served, with the first three by name and how many more", () => {
    expect(clustersCell(row(DOCKER), READ)).toEqual({
      text: "5",
      tooltip: ["team-a/alpha, team-b/alpha, team-a/beta and 2 more"],
      sort: [0, 5],
      pending: false,
    });
    expect(clustersCell(row(DOCKER, { clusters: CLUSTERS.slice(0, 2) }), READ).tooltip).toEqual([
      "team-b/alpha and team-a/delta",
    ]);
    expect(clustersCell(row("bootstrap-kubeadm"), READ)).toMatchObject({ text: "1", tooltip: ["team-a/beta"] });
  });

  it("reads 0 with why where the reads ended and no Cluster names the provider", () => {
    expect(clustersCell(row(DOCKER, { clusters: [] }), READ)).toEqual({
      text: "0",
      tooltip: [PROVIDERS_PAGE_WORDS.noClusterServed],
      sort: [0, 0],
      pending: false,
    });
  });

  it("is N/A for a type that no field of a Cluster names, whatever was read, and for a type not known", () => {
    for (const reads of [READ, clusters({ state: "pending" }), clusters(held("Clusters"))]) {
      expect(clustersCell(row("ipam-demo"), reads)).toEqual(na(PROVIDERS_PAGE_WORDS.noClusterField));
    }
    expect(clustersCell(row("other"), READ)).toEqual(
      na("The type of this provider is not known, and the Clusters that a provider serves follow from its type."),
    );
  });

  it("is N/A in every row, the core among them, where the Clusters were not started, are not served or are held back", () => {
    for (const label of ["cluster-api", DOCKER, "bootstrap-kubeadm"]) {
      expect(
        clustersCell(row(label), { clusters: { state: "not-started" }, machines: { state: "not-started" } }),
      ).toEqual(na(PROVIDER_WORDS.clustersNotServed));
      expect(clustersCell(row(label), clusters({ state: "not-served" }))).toEqual(
        na(PROVIDERS_PAGE_WORDS.clustersNotServed),
      );
      expect(clustersCell(row(label), clusters(held("Clusters")))).toEqual(
        na(`The Clusters could not all be read in the namespaces selected: reading them takes ${PERMISSION}.`),
      );
    }
  });

  it("is N/A for a bootstrap provider alone where the Machines are not served or are held back", () => {
    expect(clustersCell(row("bootstrap-kubeadm"), machines({ state: "not-served" }))).toEqual(
      na(PROVIDERS_PAGE_WORDS.machinesNotServed),
    );
    expect(
      clustersCell(row("bootstrap-kubeadm"), machines({ state: "held", noun: "Machines", permission: undefined })),
    ).toEqual(na("The Machines could not all be read in the namespaces selected."));
    for (const read of [{ state: "not-served" }, held("Machines"), { state: "pending" }] as const) {
      expect(clustersCell(row(DOCKER), machines(read)).text).toBe("5");
      expect(clustersCell(row("cluster-api"), machines(read)).text).toBe("5");
    }
  });

  it("is N/A where the definitions were not listed, but for the core, which serves every Cluster", () => {
    const providers = providersOf(
      source("InfrastructureProvider", [docker("capd-system", HEALTHY)]),
      source("CoreProvider", [operator("CoreProvider", "cluster-api", "capi-system", HEALTHY)]),
    );
    const input = { definitions: { state: "not-listed" }, clusters: CLUSTERS } as const;

    expect(clustersCell(rowOf(DOCKER, providers, input), READ)).toEqual(
      na(PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission),
    );
    expect(clustersCell(rowOf("cluster-api", providers, input), READ).text).toBe("5");
  });

  it("is the spinner while the Clusters load, and for a bootstrap provider while the Machines do", () => {
    const spinner = { pending: true, sort: [1, 0] };

    expect(clustersCell(row(DOCKER), clusters({ state: "pending" }))).toMatchObject(spinner);
    expect(clustersCell(row("bootstrap-kubeadm"), machines({ state: "pending" }))).toMatchObject(spinner);
  });
});

describe("Activity, Condition and Status (P5)", () => {
  it("are N/A with no object of the operator, with why, by whether the inventory names the provider", () => {
    const named = rowOf(DOCKER, {
      ...providersOf(source("deployments", [])),
      inventory: source("inventory", [inventoryEntry(DOCKER, "capd-system")]),
    });

    expect(stateCells(named)).toMatchObject({
      activity: { cell: undefined, none: PROVIDERS_PAGE_WORDS.inventoryNoStatus, lines: [] },
      condition: { cell: undefined, none: PROVIDERS_PAGE_WORDS.inventoryNoStatus, lines: [] },
      status: { text: "N/A", reported: false, none: PROVIDERS_PAGE_WORDS.noMessage },
    });
    expect(stateCells(dockerRow())).toMatchObject({
      activity: { cell: undefined, none: PROVIDERS_PAGE_WORDS.noOperatorObject },
      condition: { cell: undefined, none: PROVIDERS_PAGE_WORDS.noOperatorObject },
    });
  });

  // The kinds of the operator and the inventory as a view can hold them without having read them whole, with what each
  // cell says of it: never that no object names the provider (P11).
  const NOT_WHOLE = [
    ["refused", { state: "held", failures: [REFUSAL] }, /could not be read over the whole cluster: reading them takes/],
    [
      "read in some namespaces alone",
      { cover: { over: "namespaces", namespaces: ["team-a"], after: [REFUSAL] } },
      /were read in team-a alone, and not over the whole cluster: reading the rest takes/,
    ],
    ["not read yet", { state: "pending" }, /^The objects that record a provider were not read yet\.$/],
  ] as const;

  it.each(NOT_WHOLE)(
    "say of a kind of the operator that was %s why no object of it is known, and never that none names the provider",
    (_state, options, why) => {
      const operators = source("InfrastructureProvider", [], options);
      const available = providerDeployment("capd", "capd-system", DOCKER, "True", { availableReplicas: 1 });
      const row = rowOf(DOCKER, providersOf(source("deployments", [available]), operators));
      const cells = providerRowCells(row, READ);

      for (const none of [cells.activity.none, cells.condition.none, cells.age.none, cells.status.none]) {
        expect(none).toMatch(why);
      }
      // Beside an entry of the inventory, which records no status, the same source is named after it.
      const named = rowOf(DOCKER, {
        ...providersOf(source("deployments", [available]), operators),
        inventory: source("inventory", [inventoryEntry(DOCKER, "capd-system")]),
      });

      expect(stateCells(named).activity.none).toEqual([
        PROVIDERS_PAGE_WORDS.inventoryNoStatus,
        expect.stringMatching(why),
      ]);
      expect(stateCells(named).condition.none).toEqual(stateCells(named).activity.none);
    },
  );

  it("say that no object names the provider while the inventory alone was not read whole, whose objects have no status, and why there is no age", () => {
    const cells = providerRowCells(
      rowOf(DOCKER, {
        ...providersOf(source("deployments", []), source("InfrastructureProvider", [])),
        inventory: source("inventory", [], { state: "held", failures: [REFUSAL] }),
      }),
      READ,
    );

    expect(cells.activity.none).toBe(PROVIDERS_PAGE_WORDS.noOperatorObject);
    expect(cells.age.none).toMatch(/could not be read over the whole cluster/);
  });

  it("say on a cluster that serves no Cluster at v1beta2 that the providers are not read there", () => {
    const cells = providerRowCells(
      rowOf(DOCKER, { sources: [] }, { servesClusters: false, controllers: { state: "not-read", record: {} } }),
      { clusters: { state: "not-started" }, machines: { state: "not-started" } },
    );

    for (const none of [cells.activity.none, cells.condition.none, cells.age.none, cells.status.none]) {
      expect(none).toBe(PROVIDER_WORDS.clustersNotServed);
    }
  });

  it("say that a controller is not available with no reason, and not that none is", () => {
    const row = (...others: readonly ReturnType<typeof source>[]) =>
      rowOf(
        DOCKER,
        providersOf(
          source("deployments", [providerDeployment("capd", "capd-system", DOCKER, "False", { reason: "" })]),
          ...others,
        ),
      );

    expect(stateCells(row()).status).toMatchObject({ text: "N/A", none: PROVIDERS_PAGE_WORDS.controllerNoReason });
    expect(
      stateCells(row(source("InfrastructureProvider", [], { state: "held", failures: [REFUSAL] }))).status.none,
    ).toMatch(
      /could not be read over the whole cluster.* The controller is not available, and no reason is written\.$/,
    );
  });

  it("take the Status from the reason of a condition with no message, as the lists of the other kinds (SPEC-0004, P11)", () => {
    const fetching = { type: "ProviderInstalled", status: "False", reason: "ComponentsFetchError" };
    const { status } = stateCells(dockerRow(docker("capd-system", conditionsWith(fetching))));

    expect(status).toMatchObject({ text: "ComponentsFetchError", reported: true, none: undefined });
  });

  it.each([
    ["Healthy", HEALTHY],
    ["Degraded", DEGRADED],
    ["Unhealthy", UNHEALTHY],
    ["Unhealthy", [{ type: "ProviderInstalled", status: "False", reason: "ComponentsFetchError" }]],
    ["Unhealthy", [{ type: "PreflightCheckPassed", status: "False", reason: "IncorrectVersionFormat" }]],
    ["Unknown", [{ type: "PreflightCheckPassed", status: "False", reason: "WaitingForCoreProviderReady" }]],
    ["Unknown", conditionsWith({ type: "Ready", status: "Unknown" })],
    ["Unknown", []],
  ] as readonly (readonly [string, readonly Condition[]])[])(
    "show the outcome of the model for one object, with no line: %s (SPEC-0003, P14), case %#",
    (word, conditions) => {
      const { activity, condition } = stateCells(dockerRow(docker("capd-system", conditions)));

      expect(condition).toMatchObject({ cell: { mark: { word } }, none: undefined, lines: [] });
      expect(activity.none).toBeUndefined();
      expect(activity.lines).toEqual([]);
      expect(activity.cell?.marks.length).toBeGreaterThan(0);
    },
  );

  it("have no health for an object that is being deleted, with why in Condition and in Status", () => {
    const why = "This InfrastructureProvider is being deleted, and has no health.";

    expect(stateCells(dockerRow(docker("capd-system", UNHEALTHY, { deleting: true })))).toMatchObject({
      activity: { cell: { marks: [{ word: "Deleting" }] }, none: undefined },
      condition: { cell: { mark: undefined }, none: why },
      status: { text: "N/A", reported: false, none: why },
    });
  });

  it("show, of two objects that differ, the worst health with its Status, every activity once in the order of the model, and a line for each", () => {
    const row = dockerRow(
      docker("ns-a", HEALTHY),
      docker("ns-c", UNHEALTHY),
      docker("ns-b", DEGRADED, { deleting: true }),
    );
    const { activity, condition, status } = stateCells(row);
    const own = row.operators.map(
      (object) =>
        stateCells({ ...row, operators: [object] }).activity.cell?.marks.map((mark) =>
          [mark.word, mark.state].filter((text) => text !== undefined).join(" "),
        ) ?? [],
    );

    expect(condition.cell?.mark?.word).toBe("Unhealthy");
    expect(condition.lines).toEqual([
      "InfrastructureProvider ns-a/docker: Healthy",
      "InfrastructureProvider ns-b/docker: N/A",
      "InfrastructureProvider ns-c/docker: Unhealthy",
    ]);
    expect(status.text).toBe("no replica");
    expect(own[0]).toEqual(["Idle"]);
    expect(activity.lines).toEqual(
      ["ns-a", "ns-b", "ns-c"].map(
        (namespace, index) => `InfrastructureProvider ${namespace}/docker: ${own[index].join(", ")}`,
      ),
    );
    // Deleting comes first, and Idle stays alone: it is not beside an activity.
    expect(activity.cell?.marks[0].word).toBe("Deleting");
    expect(activity.cell?.marks.map((mark) => mark.word)).not.toContain("Idle");
    expect(activity.cell?.sort).toBe(0);
  });

  it("show the activities of two objects in the order of the model, whatever that of their namespaces", () => {
    const row = dockerRow(
      docker("ns-a", HEALTHY, { installed: "v1.14.4", wanted: "v1.15.1" }),
      docker("ns-b", HEALTHY, { deleting: true }),
    );
    const { cell, lines } = stateCells(row).activity;

    expect(cell?.marks.map((mark) => mark.word)).toEqual(["Deleting", "Upgrading"]);
    expect(cell?.sort).toBe(0);
    expect(lines[0]).toMatch(/^InfrastructureProvider ns-a\/docker: Upgrading/);
  });

  it("show an activity that two objects have once", () => {
    const two = dockerRow(docker("ns-a", HEALTHY), docker("ns-b", HEALTHY));
    const deleting = dockerRow(
      docker("ns-a", HEALTHY, { deleting: true }),
      docker("ns-b", HEALTHY, { deleting: true }),
    );

    expect(stateCells(two).activity.cell?.marks.map((mark) => mark.word)).toEqual(["Idle"]);
    expect(stateCells(deleting).activity.cell?.marks.map((mark) => mark.word)).toEqual(["Deleting"]);
  });

  it("show, of two that tie, the Status of the first by its namespace", () => {
    const says = (message: string) => conditionsWith({ type: "Ready", status: "False", reason: "R", message });

    expect(stateCells(dockerRow(docker("ns-b", says("second")), docker("ns-a", says("first")))).status.text).toBe(
      "first",
    );
  });

  it("take the Status from the first issue, then from the condition that the health rests on, then from the controller that is not available", () => {
    const down = (conditions: readonly Condition[]) =>
      stateCells(
        rowOf(
          DOCKER,
          providersOf(
            source("deployments", [
              providerDeployment("capd", "capd-system", DOCKER, "False", { reason: "MinimumReplicasUnavailable" }),
            ]),
            source("InfrastructureProvider", [docker("capd-system", conditions)]),
          ),
        ),
      ).status;
    const ready = { type: "Ready", status: "False", reason: "R", message: "the controller is down" };
    const issue = { type: "ProviderInstalled", status: "False", reason: "R", message: "* fetch failed\n  * twice" };

    expect(down(conditionsWith(ready, issue))).toEqual({
      text: "fetch failed",
      lines: [
        { indentation: 0, text: "* fetch failed" },
        { indentation: 2, text: "* twice" },
      ],
      reported: true,
      none: undefined,
    });
    expect(down(conditionsWith(ready)).text).toBe("the controller is down");
    // With no `Ready`, the health rests on the condition that says why, and it has no issue.
    expect(down([issue]).text).toBe("fetch failed");
    expect(down(HEALTHY)).toEqual({
      text: "MinimumReplicasUnavailable",
      lines: [],
      reported: true,
      none: undefined,
    });
  });

  it("have a Status of N/A with why where nothing says more, and never say of a controller that could not be read that it is available (P11)", () => {
    expect(stateCells(dockerRow(docker("capd-system", HEALTHY))).status).toEqual({
      text: "N/A",
      lines: [],
      reported: false,
      none: PROVIDERS_PAGE_WORDS.noMessage,
    });

    const unread = rowOf(DOCKER, providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] })));
    const why = controllerWhy(unread.controller);

    expect(why).toContain("could not be read");
    expect(stateCells(unread).status.none).toBe(why);
  });
});

describe("the cells of a row (The page and its list)", () => {
  const full = rowOf(
    DOCKER,
    {
      ...providersOf(
        source("deployments", [providerDeployment("capd", "capd-system", DOCKER, "True", { availableReplicas: 1 })]),
        source("InfrastructureProvider", [
          docker("ns-b", HEALTHY, { installed: "v1.14.4", createdAt: "2026-01-01T00:00:00+01:00" }),
        ]),
      ),
      inventory: source("inventory", [
        inventoryEntry(DOCKER, "ns-a", { version: "v1.13.2", type: "InfrastructureProvider" }),
      ]),
    },
    { clusters: [clusterOf("team-a", "demo")] },
  );

  it("are the words of the rows, each with its key of the sort", () => {
    const cells = providerRowCells(full, READ);

    expect(cells.name).toEqual({ text: DOCKER, tooltip: [DOCKER, "InfrastructureProvider"], sort: [3, DOCKER] });
    expect(cells.version).toMatchObject({ text: versionWords(full).text, first: "v1.14.4" });
    expect(cells.version.tooltip).toEqual(versionWords(full).tooltip);
    expect(cells.namespace).toMatchObject({ text: namespaceWords(full).text, sort: [0, "ns-b"] });
    expect(cells.recordedBy).toEqual({
      text: "clusterctl and Operator",
      tooltip: full.recordedBy.lines,
      sort: [0, 2],
    });
    expect(cells.clusters.text).toBe("1");
    expect(cells.controller).toBe(2);
    // The oldest by its instant, and not by its text: the hour of the zone comes off.
    expect(cells.age).toEqual({
      createdAt: "2026-01-01T00:00:00+01:00",
      none: undefined,
      sort: [0, Date.parse("2025-12-31T23:00:00Z")],
    });
  });

  it("give a key of the same length to a row with no value, which comes after the others", () => {
    const refused = { state: "held", failures: [REFUSAL] } as const;
    const bare = providerRowCells(rowOf("other", providersOf(source("deployments", [], refused))), READ);

    // Every source of a record was read here, and none records its type; a refusal of one is never said so (P11).
    expect(bare.name.tooltip).toEqual(["other", expect.stringMatching(/and no object of the inventory/)]);

    const [, unread] = providerRowCells(
      rowOf("other", providersOf(source("deployments", []), source("InfrastructureProvider", [], refused))),
      READ,
    ).name.tooltip;

    expect(unread).toMatch(/^Not known: The label .* clusterctl\. The InfrastructureProviders could not be read/);
    expect(bare.name.sort).toEqual([7, "other"]);
    expect(bare.version.first).toBeUndefined();
    expect(bare.namespace).toMatchObject({ text: "N/A", sort: [1, ""] });
    expect(bare.clusters.sort).toEqual([1, 0]);
    expect(bare.age).toEqual({ createdAt: undefined, none: PROVIDERS_PAGE_WORDS.noAge, sort: [1, 0] });
    expect(bare.controller).toBe(1);
    // No N/A and no Not known without why.
    for (const cell of [bare.version, bare.namespace, bare.recordedBy, bare.clusters]) {
      expect(cell.tooltip.length).toBeGreaterThan(0);
      expect(cell.tooltip.every((line) => line !== "")).toBe(true);
    }
  });

  it("sort by the version of the inventory where nothing is installed, and by none with neither", () => {
    const entry = (version?: string) =>
      rowOf(DOCKER, {
        ...providersOf(source("deployments", [])),
        inventory: source("inventory", [inventoryEntry(DOCKER, "ns-a", { version })]),
      });

    expect(providerRowCells(entry("v1.13.2"), READ).version.first).toBe("v1.13.2");
    expect(providerRowCells(entry(), READ).version.first).toBeUndefined();
  });

  it("rank a controller that is not available first, and take no age from a Deployment nor from a time that does not parse", () => {
    const row = rowOf(DOCKER, {
      ...providersOf(source("deployments", [providerDeployment("capd", "ns", DOCKER, "False")])),
      inventory: source("inventory", [
        { ...inventoryEntry(DOCKER, "ns"), metadata: { name: DOCKER, namespace: "ns", creationTimestamp: "soon" } },
      ] as KubeObjectData[]),
    });

    expect(providerRowCells(row, READ).controller).toBe(0);
    expect(providerRowCells(row, READ).age).toMatchObject({ createdAt: undefined, sort: [1, 0] });
  });

  it.each([
    ["clusterctl", 0],
    ["Operator", 1],
    ["clusterctl and Operator", 2],
    ["Not recorded", 3],
    ["Not known", 4],
  ] as const)("sort Recorded by in the order of its words: %s", (word, rank) => {
    expect(providerRowCells({ ...full, recordedBy: { word, lines: ["why"] } }, READ).recordedBy.sort).toEqual([
      0,
      rank,
    ]);
  });
});

describe("the search (P6)", () => {
  const SECRET = "made-up-password";
  const row = rowOf(
    DOCKER,
    {
      ...providersOf(
        source("deployments", [providerDeployment("capd", "deployment-ns", DOCKER, "False")]),
        source("InfrastructureProvider", [
          {
            ...docker(
              "operator-ns",
              conditionsWith({
                type: "ProviderInstalled",
                status: "False",
                message: `cannot get https://reader:${SECRET}@git.example/made-up-path now`,
              }),
              { installed: "v1.14.4", deleting: false },
            ),
            spec: { version: "v1.15.1" },
          } as KubeObjectData,
        ]),
      ),
      inventory: source("inventory", [inventoryEntry(DOCKER, "entry-ns", { version: "v1.13.2" })]),
    },
    {
      definitions: {
        state: "read",
        items: DEFINITIONS.map((each) => ({
          ...each,
          metadata: {
            ...each.metadata,
            labels: { ...each.metadata?.labels, "cluster.x-k8s.io/v1beta2": "v1beta2" },
          },
        })),
      },
      clusters: [clusterOf("team-a", "served")],
    },
  );
  const cells = providerRowCells(row, READ);

  it.each([
    ["the label", "ture-dock"],
    ["the type", "InfrastructureProvider"],
    ["the version installed", "v1.14.4"],
    ["the version wanted", "v1.15.1"],
    ["the version of the inventory", "v1.13.2"],
    ["the namespace of the operator", "operator-ns"],
    ["the namespace of the inventory", "entry-ns"],
    ["the contract", "v1beta2"],
    ["the word of Recorded by", "clusterctl and Operator"],
    ["the word of Controller", "Not available"],
    ["the words of Condition", "Degraded"],
    ["the text of Status", "cannot get https://git.example now"],
    ["the kind of a definition", "DevCluster"],
    ["a Cluster served", "team-a/served"],
  ])("matches %s, whatever its case and with spaces around it", (_what, text) => {
    expect(cells.search.filter((each) => each.toLowerCase().includes(text.toLowerCase())).length).toBeGreaterThan(0);
    expect(matchesSearch(cells, `  ${text.toUpperCase()} `)).toBe(true);
  });

  it("matches the activity and its state, and the word stale", () => {
    const deleting = providerRowCells(dockerRow(docker("ns", HEALTHY, { deleting: true })), READ);
    const [mark] = deleting.activity.cell?.marks ?? [];

    expect(mark.word).toBe("Deleting");
    expect(matchesSearch(deleting, "deleting")).toBe(true);

    const older = docker("ns", HEALTHY);
    const stale = providerRowCells(
      dockerRow({
        ...older,
        metadata: { ...older.metadata, generation: 2 },
        status: { ...(older.status as object), observedGeneration: 1 },
      } as KubeObjectData),
      READ,
    );

    expect(stale.condition.cell?.stale).toHaveLength(1);
    expect(matchesSearch(stale, "stale")).toBe(true);
    expect(matchesSearch(cells, "stale")).toBe(false);
  });

  it("matches every row with no text, and none with a text that no field has, such as the namespace of a Deployment", () => {
    expect(matchesSearch(cells, "")).toBe(true);
    expect(matchesSearch(cells, "  ")).toBe(true);
    expect(matchesSearch(cells, "deployment-ns")).toBe(false);
  });

  it("holds each text once, and no Cluster while they are not counted", () => {
    expect(new Set(cells.search).size).toBe(cells.search.length);
    for (const clusters of [
      { state: "pending" },
      { state: "held", noun: "Clusters", permission: undefined },
    ] as const) {
      expect(matchesSearch(providerRowCells(row, { ...READ, clusters }), "team-a/served")).toBe(false);
    }
  });

  it("never holds the address of a message as written, and neither does a cell", () => {
    expect(JSON.stringify(cells)).toContain("https://git.example");
    for (const hidden of [SECRET, "made-up-path", "reader"]) expect(JSON.stringify(cells)).not.toContain(hidden);
  });

  it("matches the type Not known by its words", () => {
    const other = rowOf("other", providersOf(source("deployments", [])));

    expect(typeWords(other).text).toBe("Not known");
    expect(matchesSearch(providerRowCells(other, READ), "not known")).toBe(true);
  });

  it("says that nothing matches, and that the names of the Clusters were not all searched while they were not read whole", () => {
    expect(noMatchLines(" x ", READ)).toEqual(["No providers match x"]);
    for (const clusters of [
      { state: "pending" },
      { state: "held", noun: "Clusters", permission: undefined },
    ] as const) {
      expect(noMatchLines("x", { ...READ, clusters })).toEqual([
        "No providers match x",
        PROVIDERS_PAGE_WORDS.clustersNotSearched,
      ]);
    }
  });
});

describe("the notice of the definitions that could not be listed (The states that are not the happy one)", () => {
  it("gives the permission, and the message of the answer once it came", () => {
    const notice = {
      id: "definitions:not-listed",
      text: PROVIDERS_PAGE_WORDS.definitionsNotListed,
      messages: [],
      permission: "Listing them takes list on customresourcedefinitions of apiextensions.k8s.io.",
      at: undefined,
    };

    expect(definitionsNotice(undefined)).toEqual(notice);
    expect(definitionsNotice(null)).toEqual(notice);
    expect(definitionsNotice(REFUSAL)).toEqual({ ...notice, messages: [REFUSAL.message] });
  });
});
