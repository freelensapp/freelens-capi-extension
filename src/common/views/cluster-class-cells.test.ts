import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSetWithClass, ofKind, STATES } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, READ_NO_DEPLOYMENT, source } from "../../../test/provider-sources";
import { withCondition, withMetadata, withoutCondition, withSpec } from "../../../test/status-objects";
import { rowCells } from "./cluster-class-cells";
import { clusterClassRowOf, indexContext, StatusMemo } from "./context";
import { NO_READS, reduceReads } from "./read-state";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";
import type { ClusterClassRowCells } from "./cluster-class-cells";
import type { ClusterClassRow } from "./context";
import type { ProvidersObjects } from "./providers";
import type { ReadEvent } from "./read-state";

// The cases of SPEC-0012, "Tests", "Unit", `cluster-class-cells.test.ts`: the cells of the list of the ClusterClasses
// (P4 to P6, "The list") from every ClusterClass of the fixtures of SPEC-0002, those of P15 among them, with what the
// status model gives each and each Cluster of it, and from objects that a case changes for what no set holds. The
// number of the Clusters is what the page read, so the cases below say how it read them.

const CLUSTERS = "Cluster";
const CLASSES = "ClusterClass";

// A load of the Clusters: its namespaces, and what the cluster answers.
interface Load {
  readonly namespaces: readonly string[];
  readonly overWholeCluster?: boolean;
  readonly refused?: string;
  readonly failed?: string;
  readonly running?: boolean;
}

interface Read {
  readonly objects: readonly KubeObject[];
  // The namespaces of the filter, those of the objects when none is given, and whether it selects every one.
  readonly filter?: readonly string[];
  readonly selectedAll?: boolean;
  // The loads of the Clusters, one of the namespaces of the filter when none is given; null when none is served.
  readonly loads?: readonly Load[] | null;
  readonly providers?: ProvidersObjects;
}

function loadEvents(kind: string, id: number, load: Load): ReadEvent[] {
  const { namespaces, overWholeCluster = false, refused, failed, running = false } = load;
  const message = refused ?? failed;

  return [
    { type: "load-started", kind, id, namespaces: [...namespaces] },
    ...(message === undefined
      ? []
      : namespaces.map(
          (): ReadEvent => ({
            type: "load-failed",
            kind,
            id,
            failure: { refused: refused !== undefined, message },
          }),
        )),
    ...(running ? [] : [{ type: "load-ended", kind, id, overWholeCluster, followed: true, at: CAPTURE } as const]),
  ];
}

// The rows of the ClusterClasses, as their page gives them: the Clusters and the classes read, every other kind not
// served.
function rowsOf({ objects, filter, selectedAll = false, loads, providers = READ_NO_DEPLOYMENT }: Read) {
  const namespaces = filter ?? [...new Set(objects.map((object) => object.metadata.namespace ?? ""))];
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...namespaces], selectedAll },
    ...loadEvents(CLASSES, 1, { namespaces }),
    ...(loads === undefined ? [{ namespaces }] : (loads ?? [])).flatMap((load, index) =>
      loadEvents(CLUSTERS, index + 2, load),
    ),
  ];
  const none = { key: undefined, items: [] };
  const index = indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: loads === null ? none : { key: CLUSTERS, items: ofKind(objects, CLUSTERS) as never[] },
    machines: none,
    machineSets: none,
    machineDeployments: none,
    machinePools: none,
    healthChecks: none,
    clusterClasses: { key: CLASSES, items: ofKind(objects, CLASSES) as never[] },
    providers,
    controlPlanes: new Map(),
  });

  return index.objects.clusterClasses.items.map((clusterClass) =>
    clusterClassRowOf(index, clusterClass, CAPTURE, new StatusMemo()),
  );
}

const nameOf = (row: ClusterClassRow) => row.clusterClass.metadata.name ?? "";

function cellsOf(read: Read, name = "quick-start"): ClusterClassRowCells {
  const found = rowsOf(read).filter((row) => nameOf(row) === name);

  if (found.length !== 1) throw new Error(`${found.length} ClusterClasses ${name}`);
  return rowCells(found[0]);
}

const HEALTHY = "freelens-capi-healthy";

// The class of `healthy`, as `change` leaves it, with Clusters of it at will: each a copy of the Cluster of a set, with
// the name and the namespace that the case gives, whose topology names the class by its namespace.
function classWith(
  clusters: readonly { readonly name: string; readonly namespace?: string; readonly of?: string }[],
  change: (clusterClass: KubeObjectData) => KubeObjectData = (clusterClass) => clusterClass,
): KubeObject[] {
  const [clusterClass] = ofKind<KubeObjectData>(fixtureSetWithClass("healthy"), CLASSES);

  return [
    change(clusterClass) as unknown as KubeObject,
    ...clusters.map(({ name, namespace = HEALTHY, of = "healthy" }) => {
      const [cluster] = ofKind<KubeObjectData & { spec: { topology: object } }>(fixtureSetWithClass(of), CLUSTERS);
      const topology = { ...cluster.spec.topology, classRef: { name: "quick-start", namespace: HEALTHY } };

      return withSpec(withMetadata(cluster, { name, namespace, uid: `uid-${namespace}-${name}` }), {
        topology,
      }) as unknown as KubeObject;
    }),
  ];
}

function named(count: number): { name: string }[] {
  return ["a", "b", "c", "d", "e"].slice(0, count).map((name) => ({ name }));
}

// The words of a cell of state: each mark with its state.
const wordsOf = (marks: ClusterClassRowCells["activity"]["marks"]) =>
  marks.map((mark) => (mark.state === undefined ? mark.word : `${mark.word} ${mark.state}`)).join(", ");

const POOLS = "Their health leaves out their MachinePools, which this page does not read.";
const NO_CLUSTER = "No Cluster of the namespaces read uses this class";
const BOTH = "1 MachineDeployment class, 1 MachinePool class";
const FULL = "2 MachineDeployment classes, 1 MachinePool class";
const ONE = "1 MachineDeployment class";
const CONFLICT = "VariableDiscovery failed: the following variables have conflicting schemas: clusterSize,networkMode";
const CALL_FAILED =
  'VariableDiscovery failed: failed to call DiscoverVariables for patch placement: failed to call extension handler "discover-variables.placement-extension": http call failed: got response with status code 503 != 200: response : "the extension is starting"';
const OLD_REFERENCE = "The following templateRefs are not using the latest apiVersion:";

// The cells of every ClusterClass of the fixtures, written by hand: the Clusters from the topology of those of its set,
// their health and that of the class as SPEC-0003 gives them ("The fixtures of SPEC-0002 give these results"), with no
// MachinePool given, the classes of workers and the Status from the file of the class.
type ExpectedRow = readonly [
  state: string,
  name: string,
  clusters: string,
  theirHealth: string | undefined,
  workers: string,
  health: string,
  status: string,
];

const EXPECTED: readonly ExpectedRow[] = [
  ["bootstrap-content", "bootstrap-content", "0", undefined, ONE, "Healthy", "VariablesReady"],
  [
    "control-plane-external-etcd",
    "freelens-capi-control-plane-external-etcd",
    "1",
    "1 Healthy",
    BOTH,
    "Healthy",
    "VariablesReady",
  ],
  [
    "control-plane-remediating",
    "freelens-capi-control-plane-remediating",
    "1",
    "1 Degraded",
    BOTH,
    "Healthy",
    "VariablesReady",
  ],
  ["control-plane-single", "freelens-capi-control-plane-single", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["deleting", "quick-start", "1", "1 with no health", BOTH, "Healthy", "VariablesReady"],
  ["healthy", "quick-start", "1", "1 Healthy", BOTH, "Healthy", "VariablesReady"],
  ["ip-addresses", "freelens-capi-plan-discovered", "0", undefined, ONE, "Healthy", "VariablesReady"],
  ["ip-addresses", "freelens-capi-plan-gone", "0", undefined, ONE, "Healthy", "VariablesReady"],
  ["machine-pool-states", "quick-start", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["machine-pool-without-machines", "quick-start", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["machine-pools", "quick-start", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["machine-states", "quick-start", "1", "1 Unhealthy", BOTH, "Healthy", "VariablesReady"],
  ["machine-without-node", "quick-start", "1", "1 Healthy", BOTH, "Healthy", "VariablesReady"],
  ["no-status", "freelens-capi-no-status", "0", undefined, ONE, "Unknown", "N/A"],
  ["paused", "quick-start", "1", "1 Healthy (1 stale)", BOTH, "Healthy", "VariablesReady"],
  ["provisioning", "quick-start", "1", "1 Unhealthy", BOTH, "Healthy", "VariablesReady"],
  ["remediation", "quick-start", "1", "1 Unhealthy", BOTH, "Healthy", "VariablesReady"],
  ["rolling-out", "quick-start", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["scaling-down", "quick-start", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["scaling-up", "quick-start", "1", "1 Unhealthy", BOTH, "Healthy", "VariablesReady"],
  ["scaling-up-held", "quick-start", "1", "1 Unhealthy", BOTH, "Healthy", "VariablesReady"],
  ["topology-deferred", "topology-deferred", "1", "1 Healthy", BOTH, "Healthy", "VariablesReady"],
  ["topology-failed", "topology-failed", "1", "1 Unhealthy", BOTH, "Healthy stale", "VariablesReady"],
  ["topology-hook-blocked", "topology-hook-blocked", "1", "1 Healthy", BOTH, "Healthy", "VariablesReady"],
  ["topology-pending", "topology-pending", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
  ["topology-shared-class", "topology-full", "1", "1 Healthy", FULL, "Healthy", "VariablesReady"],
  ["topology-states", "topology-call-failed", "0", undefined, ONE, "Unhealthy stale", CALL_FAILED],
  ["topology-states", "topology-conflict", "0", undefined, ONE, "Unhealthy", CONFLICT],
  ["topology-states", "topology-full", "1", "1 Degraded", FULL, "Healthy", "VariablesReady"],
  ["topology-states", "topology-old-reference", "0", undefined, ONE, "Degraded", OLD_REFERENCE],
  ["topology-states", "topology-older-generation", "0", undefined, ONE, "Healthy stale", "VariablesReady"],
  ["upgrading", "quick-start", "1", "1 Degraded", BOTH, "Healthy", "VariablesReady"],
];

describe("the cells of every ClusterClass of the fixtures (SPEC-0012, The list)", () => {
  it("are written for each of them, and for no other", () => {
    const found = STATES.flatMap((state) =>
      rowsOf({ objects: fixtureSetWithClass(state) }).map((row) => [state, nameOf(row)]),
    );

    expect(found).toEqual(EXPECTED.map(([state, name]) => [state, name]));
  });

  it.each(EXPECTED)(
    "are those of its file and of the model for %s, %s",
    (state, name, clusters, theirHealth, workers, health, status) => {
      const cells = cellsOf({ objects: fixtureSetWithClass(state) }, name);
      const { mark, stale } = cells.health;

      expect(cells.clusters.text).toBe(clusters);
      expect(cells.clusters.tooltip[0]).toBe(theirHealth ?? NO_CLUSTER);
      expect([cells.infrastructure.text, cells.controlPlane.text]).toEqual([
        "DevClusterTemplate",
        "KubeadmControlPlaneTemplate",
      ]);
      expect(cells.workers.text).toBe(workers);
      expect(`${mark?.word ?? "N/A"}${stale.length > 0 ? " stale" : ""}`).toBe(health);
      expect(wordsOf(cells.activity.marks)).toBe(state === "no-status" ? "Unknown" : "Idle");
      expect(cells.status.text).toBe(status);
      expect(cells.pending).toBe(false);
    },
  );
});

describe("the Clusters of a class (SPEC-0012, P4)", () => {
  it("are 0, as text, when none names the class, with where they were counted", () => {
    expect(cellsOf({ objects: classWith([]) }).clusters).toEqual({
      state: "none",
      text: "0",
      count: 0,
      label: undefined,
      tooltip: [NO_CLUSTER, `counted in the namespace ${HEALTHY} alone`],
    });
  });

  it("are a number that opens them, with their health worst first, the first three names and how many more", () => {
    expect(cellsOf({ objects: classWith(named(1)) }).clusters).toEqual({
      state: "counted",
      text: "1",
      count: 1,
      label: "Open the 1 Cluster of the ClusterClass quick-start",
      tooltip: ["1 Healthy", "a", `counted in the namespace ${HEALTHY} alone`, POOLS],
    });
    expect(
      cellsOf({
        objects: classWith([
          { name: "c", of: "paused" },
          { name: "a" },
          { name: "d", of: "scaling-up" },
          { name: "b", of: "rolling-out" },
          { name: "e", of: "deleting" },
        ]),
      }).clusters,
    ).toEqual({
      state: "counted",
      text: "5",
      count: 5,
      label: "Open the 5 Clusters of the ClusterClass quick-start",
      tooltip: [
        "1 Unhealthy, 1 Degraded, 2 Healthy (1 stale), 1 with no health",
        "a, b, c and 2 more",
        `counted in the namespace ${HEALTHY} alone`,
        POOLS,
      ],
    });
  });

  it.each([
    [2, "a and b"],
    [3, "a, b and c"],
    [4, "a, b, c and 1 more"],
  ])("name %i of them as %s", (count, names) => {
    expect(cellsOf({ objects: classWith(named(count)) }).clusters.tooltip[1]).toBe(names);
  });

  it("name one of another namespace, which names the class by classRef.namespace, with its namespace", () => {
    const { clusters } = cellsOf({ objects: classWith([{ name: "a" }, { name: "b", namespace: "team" }]) });

    expect(clusters.text).toBe("2");
    expect(clusters.tooltip.slice(1, 3)).toEqual(["a and team/b", `counted in the namespaces ${HEALTHY} and team`]);
  });

  it("leave out a Cluster that names a class of the same name in its own namespace, and one that names none", () => {
    const objects = classWith([{ name: "a" }, { name: "b", namespace: "team" }, { name: "c" }]).map((object) => {
      const topology =
        object.metadata.name === "b" ? { classRef: { name: "quick-start" }, version: "v1.37.0" } : undefined;

      return object.kind === CLUSTERS && object.metadata.name !== "a" ? withSpec(object, { topology }) : object;
    });

    expect(cellsOf({ objects }).clusters.tooltip[1]).toBe("a");
  });

  it("are the spinner while they load, in a namespace of the filter too, with no number and no words", () => {
    const pending = { state: "pending", text: "", count: undefined, label: undefined, tooltip: [] };
    const objects = classWith(named(1));

    expect(cellsOf({ objects, loads: [] }).clusters).toEqual(pending);
    expect(cellsOf({ objects, loads: [{ namespaces: [HEALTHY], running: true }] }).clusters).toEqual(pending);
    // The filter gained a namespace that no load read yet.
    expect(cellsOf({ objects, filter: [HEALTHY, "team"], loads: [{ namespaces: [HEALTHY] }] }).clusters).toEqual(
      pending,
    );
  });

  it("are Not counted, never 0, when they could not be read, with why, the answer and the permission", () => {
    const refused = "clusters.cluster.x-k8s.io is forbidden";

    expect(cellsOf({ objects: classWith(named(1)), loads: [{ namespaces: [HEALTHY], refused }] }).clusters).toEqual({
      state: "not-counted",
      text: "Not counted",
      count: undefined,
      label: undefined,
      tooltip: [
        `The Clusters of the namespace ${HEALTHY} could not be read, and are held back until a load of them ends well.`,
        refused,
        "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      ],
    });
    // A load that failed for another reason names no permission.
    expect(
      cellsOf({ objects: classWith([]), loads: [{ namespaces: [HEALTHY], failed: "timeout" }] }).clusters.tooltip.at(
        -1,
      ),
    ).toBe("timeout");
    expect(cellsOf({ objects: classWith([]), loads: null }).clusters).toMatchObject({
      state: "not-counted",
      text: "Not counted",
      tooltip: ["This cluster serves no Clusters at cluster.x-k8s.io/v1beta2."],
    });
  });

  it("are at least their number when some namespaces are held back, with those counted and those not", () => {
    const loads = [{ namespaces: [HEALTHY] }, { namespaces: ["team"], refused: "forbidden in team" }];
    const { clusters } = cellsOf({
      objects: classWith([{ name: "a" }, { name: "b", namespace: "team" }]),
      filter: [HEALTHY, "team"],
      loads,
    });

    expect(clusters).toEqual({
      state: "counted",
      text: "at least 1",
      count: 1,
      label: "Open the Clusters of the ClusterClass quick-start, at least 1",
      tooltip: [
        "1 Healthy",
        "a",
        `counted in the namespace ${HEALTHY} alone`,
        "The Clusters of the namespace team could not be read, and are held back until a load of them ends well.",
        "forbidden in team",
        "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
        POOLS,
      ],
    });
  });

  it("are Not counted, never 0, when the namespaces read hold none and others are held back", () => {
    const { clusters } = cellsOf({
      objects: classWith([{ name: "b", namespace: "team" }]),
      filter: [HEALTHY, "team"],
      loads: [{ namespaces: [HEALTHY] }, { namespaces: ["team"], refused: "forbidden in team" }],
    });

    expect(clusters).toMatchObject({ state: "not-counted", text: "Not counted", count: undefined });
    expect(clusters.tooltip.slice(0, 3)).toEqual([
      NO_CLUSTER,
      `counted in the namespace ${HEALTHY} alone`,
      "The Clusters of the namespace team could not be read, and are held back until a load of them ends well.",
    ]);
  });

  it.each([
    [["a"], "counted in the namespace a alone"],
    [["a", "b"], "counted in the namespaces a and b"],
    [["a", "b", "c"], "counted in the namespaces a, b and c"],
    [["a", "b", "c", "d", "e"], "counted in the namespaces a, b, c and 2 more"],
  ])("say the namespaces %j as those where they were counted", (filter, words) => {
    expect(cellsOf({ objects: classWith([]), filter }).clusters.tooltip).toEqual([NO_CLUSTER, words]);
  });

  it("say every namespace only for a load that read the whole cluster, never for a filter that selects every one of a user's own", () => {
    const objects = classWith([]);
    const filter = ["a", "b"];
    const read = (overWholeCluster: boolean) =>
      cellsOf({ objects, filter, selectedAll: true, loads: [{ namespaces: filter, overWholeCluster }] }).clusters
        .tooltip[1];

    expect(read(true)).toBe("counted in every namespace");
    expect(read(false)).toBe("counted in the namespaces a and b");
    // A filter that is narrower than the load that read the whole cluster counts in its own namespaces.
    expect(
      cellsOf({ objects, filter: ["a"], loads: [{ namespaces: filter, overWholeCluster: true }] }).clusters.tooltip[1],
    ).toBe("counted in the namespace a alone");
  });

  it("say no health while the read of the providers loads, which their marks wait for, and every other word", () => {
    const providers = providersOf(source("deployments", [], { state: "pending" }));
    const cells = cellsOf({ objects: classWith(named(2)), providers });

    expect(cells.pending).toBe(true);
    expect(cells.clusters.text).toBe("2");
    expect(cells.clusters.tooltip).toEqual(["a and b", `counted in the namespace ${HEALTHY} alone`, POOLS]);
  });
});

describe("the templates and the classes of workers (SPEC-0012, The list; facts 2 and 16)", () => {
  const specOf = (change: Record<string, unknown>) =>
    cellsOf({ objects: classWith([], (clusterClass) => withSpec(clusterClass, change)) });
  const reference = { apiVersion: "example.com/v1", kind: "ExampleControlPlaneTemplate", name: "plane" };
  const inline = { apiVersion: "example.com/v2", kind: "InlineTemplate" };

  it("are the kinds of the references, with the name and the version, and the Machines of the control plane, in the tooltip", () => {
    const cells = cellsOf({ objects: classWith([]) });

    expect(cells.infrastructure).toEqual({
      text: "DevClusterTemplate",
      kind: "DevClusterTemplate",
      tooltip: ["DevClusterTemplate quick-start-cluster", "infrastructure.cluster.x-k8s.io/v1beta2"],
    });
    expect(cells.controlPlane).toEqual({
      text: "KubeadmControlPlaneTemplate",
      kind: "KubeadmControlPlaneTemplate",
      tooltip: [
        "KubeadmControlPlaneTemplate quick-start-control-plane",
        "controlplane.cluster.x-k8s.io/v1beta2",
        "Machines: DevMachineTemplate quick-start-control-plane",
      ],
    });
  });

  it("are the kind of an inline template of v1.15, said as inline, and no line for the Machines of a control plane that names no template for them", () => {
    const { infrastructure, controlPlane } = specOf({
      infrastructure: { template: inline },
      controlPlane: { templateRef: reference },
    });

    expect(infrastructure).toEqual({
      text: "InlineTemplate",
      kind: "InlineTemplate",
      tooltip: ["InlineTemplate, inline", "example.com/v2"],
    });
    expect(controlPlane.tooltip).toEqual(["ExampleControlPlaneTemplate plane", "example.com/v1"]);
    expect(
      specOf({ controlPlane: { templateRef: reference, machineInfrastructure: { template: { kind: "M" } } } })
        .controlPlane.tooltip,
    ).toEqual(["ExampleControlPlaneTemplate plane", "example.com/v1", "Machines: M, inline"]);
  });

  it("are N/A, with why, for a class that names none", () => {
    const { infrastructure, controlPlane } = specOf({ infrastructure: {}, controlPlane: undefined });

    expect(infrastructure).toEqual({
      text: "N/A",
      kind: undefined,
      tooltip: ["the class names no infrastructure template"],
    });
    expect(controlPlane).toEqual({
      text: "N/A",
      kind: undefined,
      tooltip: ["the class names no control plane template"],
    });
  });

  it("are counted by kind for the workers, the names in the tooltip, one kind alone, and 0 with why for none", () => {
    expect(cellsOf({ objects: fixtureSetWithClass("topology-states") }, "topology-full").workers).toEqual({
      text: FULL,
      count: 3,
      tooltip: ["2 MachineDeployment classes: default-worker, batch-worker", "1 MachinePool class: default-worker"],
    });
    expect(specOf({ workers: { machinePools: [{ class: "a" }, { class: "b" }] } }).workers).toEqual({
      text: "2 MachinePool classes",
      count: 2,
      tooltip: ["2 MachinePool classes: a, b"],
    });
    for (const workers of [undefined, {}, { machineDeployments: [], machinePools: [] }]) {
      expect(specOf({ workers }).workers).toEqual({
        text: "0",
        count: 0,
        tooltip: ["the class defines no class of workers"],
      });
    }
  });
});

describe("the columns of state of a class (SPEC-0012, P6)", () => {
  const stateOf = (change: (clusterClass: KubeObjectData) => KubeObjectData) =>
    cellsOf({ objects: classWith([], change) });

  it("give the Status the message of VariablesReady first, then that of the first issue, then its reason, the whole message in the tooltip", () => {
    const outdated = (clusterClass: KubeObjectData) =>
      withCondition(clusterClass, "RefVersionsUpToDate", {
        status: "False",
        reason: "RefVersionsNotUpToDate",
        message: "The first line:\n* the second",
      });
    const failed = (clusterClass: KubeObjectData) =>
      withCondition(outdated(clusterClass), "VariablesReady", {
        status: "False",
        reason: "Failed",
        message: "Failed.",
      });

    expect(stateOf(failed).status).toMatchObject({ text: "Failed.", reported: true });
    expect(stateOf(outdated).status).toEqual({
      text: "The first line:",
      lines: [
        { indentation: 0, text: "The first line:" },
        { indentation: 0, text: "* the second" },
      ],
      reported: true,
    });
    expect(stateOf((clusterClass) => clusterClass).status).toEqual({
      text: "VariablesReady",
      lines: [],
      reported: true,
    });
  });

  it("give the reason of VariablesReady when no issue has a message, and N/A while it is not written", () => {
    const outdated = { status: "False", reason: "RefVersionsNotUpToDate", message: "" };

    expect(stateOf((clusterClass) => withCondition(clusterClass, "RefVersionsUpToDate", outdated)).status.text).toBe(
      "VariablesReady",
    );
    expect(stateOf((clusterClass) => withoutCondition(clusterClass, "VariablesReady")).status).toEqual({
      text: "N/A",
      lines: [],
      reported: false,
    });
  });

  it("mark a class of an older generation stale, with the two generations and its Clusters whose topology waits for it, and keep its health (SPEC-0003, P8)", () => {
    const { health } = cellsOf({ objects: fixtureSetWithClass("topology-states") }, "topology-older-generation");

    expect(health.mark?.word).toBe("Healthy");
    expect(health.stale).toEqual([
      { cause: "Older generation", detail: "generation 2, observed 1", topologiesHeld: true },
    ]);
  });

  it("mark a paused class stale, and the topology of its Clusters as waiting for it only while its generation is not observed (SPEC-0003, P8)", () => {
    const paused = { annotations: { "cluster.x-k8s.io/paused": "" } };

    expect(stateOf((clusterClass) => withMetadata(clusterClass, paused)).health.stale).toEqual([{ cause: "Paused" }]);
    expect(stateOf((clusterClass) => withMetadata(clusterClass, { ...paused, generation: 2 })).health.stale).toEqual([
      { cause: "Paused", topologiesHeld: true },
    ]);
  });

  it("give no health and the activity Deleting to a class that is deleting", () => {
    const { health, activity } = stateOf((clusterClass) =>
      withMetadata(clusterClass, { deletionTimestamp: "2025-12-31T23:59:50Z" }),
    );

    expect(health).toMatchObject({ mark: undefined, none: "deleting" });
    expect(wordsOf(activity.marks)).toBe("Deleting");
  });

  it("mark the Clusters and the class stale for a controller of cluster-api that is not available", () => {
    const providers = providersOf(
      source("deployments", [providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False")]),
    );
    const { health, clusters } = cellsOf({ objects: classWith(named(1)), providers });

    expect(health.stale.map(({ cause }) => cause)).toEqual(["Controller not available"]);
    expect(clusters.tooltip[0]).toBe("1 Healthy (1 stale)");
  });
});

// Every text of a value, whatever holds it.
function textsOf(value: unknown): string[] {
  if (typeof value === "string") return [value];
  return typeof value === "object" && value !== null ? Object.values(value).flatMap(textsOf) : [];
}

describe("the sorts and the words of the search of a class (SPEC-0012, P5)", () => {
  it("sort by the number of the Clusters, that of the classes of workers and the kinds, none of them for what is not known", () => {
    const states = cellsOf({ objects: classWith(named(2)) });
    const refused = cellsOf({ objects: classWith(named(2)), loads: [{ namespaces: [HEALTHY], refused: "no" }] });

    expect([states.clusters.count, states.workers.count]).toEqual([2, 2]);
    expect(refused.clusters.count).toBeUndefined();
    expect(states.infrastructure.kind).toBe("DevClusterTemplate");
  });

  it("sort the worst health first, and a class with no health last", () => {
    const sorts = ["topology-conflict", "topology-old-reference", "topology-full"].map(
      (name) => cellsOf({ objects: fixtureSetWithClass("topology-states") }, name).health.sort,
    );
    const deleting = cellsOf({
      objects: classWith([], (clusterClass) =>
        withMetadata(clusterClass, { deletionTimestamp: "2025-12-31T23:59:50Z" }),
      ),
    }).health.sort;

    expect([...sorts, deleting]).toEqual([...sorts, deleting].sort((one, other) => one - other));
    expect(new Set([...sorts, deleting]).size).toBe(4);
  });

  it("match the templates by their kinds and names, the classes of workers, the Clusters and the words of the columns of state", () => {
    const { search } = cellsOf({ objects: classWith([{ name: "a" }, { name: "b", of: "paused" }]) });

    expect([...new Set(search)]).toEqual([
      "DevClusterTemplate",
      "quick-start-cluster",
      "KubeadmControlPlaneTemplate",
      "quick-start-control-plane",
      "DevMachineTemplate",
      "KubeadmConfigTemplate",
      "quick-start-default-worker-bootstraptemplate",
      "quick-start-default-worker-machinetemplate",
      "DevMachinePoolTemplate",
      "quick-start-default-worker-machinepooltemplate",
      "default-worker",
      "a",
      "b",
      "Healthy",
      "Idle",
      "VariablesReady",
    ]);
    expect(cellsOf({ objects: fixtureSetWithClass("topology-failed") }, "topology-failed").search).toContain("stale");
    expect(cellsOf({ objects: fixtureSetWithClass("no-status") }, "freelens-capi-no-status").search).not.toContain(
      "N/A",
    );
  });

  it("match no Cluster that was not counted, and no word of state while the marks show the spinner", () => {
    const providers = providersOf(source("deployments", [], { state: "pending" }));

    expect(
      cellsOf({ objects: classWith(named(1)), loads: [{ namespaces: [HEALTHY], refused: "no" }] }).search,
    ).not.toContain("a");
    // A Cluster that the page read, while the filter has a namespace still to load: the cell shows the spinner.
    expect(
      cellsOf({ objects: classWith(named(1)), filter: [HEALTHY, "team"], loads: [{ namespaces: [HEALTHY] }] }).search,
    ).not.toContain("a");
    expect(cellsOf({ objects: classWith(named(1)), providers }).search.at(-1)).toBe("a");
  });

  it("match and show no name of a variable or of a patch, but for a message of the cluster, which is shown as written (P1)", () => {
    type Named = { readonly name: string };
    let read = 0;

    for (const state of STATES) {
      const objects = fixtureSetWithClass(state);

      for (const row of rowsOf({ objects })) {
        const { spec } = row.clusterClass as unknown as { spec: { variables?: Named[]; patches?: Named[] } };
        const names = [...(spec.variables ?? []), ...(spec.patches ?? [])].map(({ name }) => name);
        const { status, search, ...cells } = rowCells(row);
        const words = [...search.filter((word) => word !== status.text), ...textsOf(cells)].flatMap((text) =>
          text.split(/[\s,:()]+/),
        );

        read += names.length;
        for (const name of names) expect(words).not.toContain(name);
      }
    }
    // The names are there to be found: the fixtures declare some.
    expect(read).toBeGreaterThan(20);
  });
});
