import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { at } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { indexContext, machineDeploymentRowOf, StatusMemo } from "./context";
import { deploymentSubjectTarget, machineDeploymentDetailsOf } from "./machine-deployment-details";
import { nodeDetailsOf } from "./node-details";
import { templateRows } from "./replica-sections";
import { rolloutsPlanOf } from "./rollout-pause";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachineDeploymentObject } from "../status/index";
import type { MessageLineView } from "./cluster-details";
import type { ObjectNode } from "./cluster-tree";
import type { MachineDeploymentDetails, RolloutSet, RolloutSets } from "./machine-deployment-details";
import type { ReferenceResult } from "./reference-sections";

// The cases of SPEC-0009, "Tests", "Unit", `machine-deployment-details.test.ts`: the sections of the details of a
// MachineDeployment (P7; "The details") from the MachineDeployments of the fixtures of SPEC-0002, those of the set of
// P14, `rollout-states`, among them, and from copies of them for what no fixture holds, which each case writes. The
// same reads give the details of the page and of the panel, and those of the node of the object in the tree. The cells
// that the list shares have the rest of their cases in `replica-cells.test.ts`, and the rows of the template theirs in
// `replica-sections.test.ts`.

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    deletionTimestamp?: string;
    ownerReferences?: { apiVersion: string; kind: string; name: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

const CORE = "cluster.x-k8s.io";
const CLUSTER = `${CORE}/Cluster`;
const MACHINE = `${CORE}/Machine`;
const MACHINE_SET = `${CORE}/MachineSet`;
const CONTROL_PLANE = `controlplane.${CORE}/KubeadmControlPlane`;
const REVISION = "machinedeployment.clusters.x-k8s.io/revision";
const MAX_REPLICAS = "machinedeployment.clusters.x-k8s.io/max-replicas";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };

// The set of the name of a MachineDeployment, by its state and, where the state holds several, the end of the name.
type Which = readonly [state: string, end?: string];

const HEALTHY: Which = ["healthy"];
const ROLLING: Which = ["rolling-out"];
const HELD: Which = ["scaling-up-held"];
const REMEDIATION: Which = ["remediation"];
const NO_STATUS: Which = ["no-status"];
const ON_DELETE: Which = ["rollout-states", "-on-delete"];
const PAUSED_ROLLOUTS: Which = ["rollout-states", "-paused"];
const PERCENTAGES: Which = ["rollout-states", "-percentages"];
// Two MachineSets with a Machine each, the current one among them.
const TWO_SETS: Which = ["topology-states", "-md-0-rz8kw"];
// The one set of the fixtures with a field in every row of the template.
const CLASS: Which = ["topology-shared-class"];

const NEW = "freelens-capi-rolling-out-md-0-t96dp-k525t";
const OLD = "freelens-capi-rolling-out-md-0-t96dp-xkg62";

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

function deploymentOf(objects: readonly Writable[], end = ""): Writable {
  const found = objects.filter(({ kind, metadata }) => kind === "MachineDeployment" && metadata.name.endsWith(end));

  if (found.length !== 1) throw new Error(`${found.length} MachineDeployments whose name ends with "${end}"`);
  return found[0];
}

// The objects of a set, changed by the case, which writes into a copy.
type Change = (deployment: Writable, objects: Writable[]) => void;

function setOf([state, end]: Which, change: Change = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  change(deploymentOf(objects, end), objects);
  return objects;
}

interface Options extends TreeSourceOptions {
  readonly change?: Change;
  readonly now?: number;
  readonly ahead?: number;
}

// The reads that a case gives, with the Deployments of the providers read and none not available.
function readsOf(objects: readonly Writable[], options: Options): ReturnType<typeof treeSourceOf> {
  return treeSourceOf(objects as unknown as KubeObjectData[], { providers: READ_NO_DEPLOYMENT, ...options });
}

// The details of the MachineDeployment of a set on the page and in the panel, from the reads that the case gives.
function onPage(which: Which, options: Options = {}): MachineDeploymentDetails {
  const objects = setOf(which, options.change);
  const source = readsOf(objects, options);
  const index = indexContext({ ...source.objects, clusters: source.clusters });
  const memo = new StatusMemo();
  const now = options.now ?? CAPTURE;
  const deployment = deploymentOf(objects, which[1]) as unknown as MachineDeploymentObject;

  return machineDeploymentDetailsOf({
    index,
    row: machineDeploymentRowOf(index, deployment, now, memo),
    now,
    ahead: options.ahead,
    memo,
    kinds: source.objects.tree?.providers,
  });
}

// The details of the node of the same MachineDeployment in the tree of its Cluster, whose results of the nodes the case
// may change.
function inTree(
  which: Which,
  options: Options = {},
  change: (node: string, result: ReferenceResult | undefined) => ReferenceResult | undefined = (_node, result) =>
    result,
): MachineDeploymentDetails {
  const objects = setOf(which, options.change);
  const source = readsOf(objects, options);
  const index = indexTree(source.clusters, source.objects);
  const cluster = named(objects, "Cluster").metadata;
  const outcome = buildTree(index, cluster.namespace ?? "", cluster.name);

  if (outcome.state !== "found") throw new Error(`No tree of ${cluster.name}: ${outcome.state}`);

  const memo = new StatusMemo();
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const id = addressOf(CORE, "MachineDeployment", deploymentOf(objects, which[1]).metadata.name);
  const node = outcome.tree.nodes.get(id) as ObjectNode;
  const status = statuses.get(id);

  if (status === undefined) throw new Error("The MachineDeployment has no status in the tree");

  const { machineDeployment } = nodeDetailsOf(outcome.tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
    statusOf: (each) => statuses.get(each),
  });

  if (machineDeployment === undefined) throw new Error("The node has no MachineDeployment");
  return machineDeploymentDetailsOf({
    index: index.context,
    row: machineDeployment.row,
    now: CAPTURE,
    memo,
    kinds: source.objects.tree?.providers,
    statusOf: (each) => change(each, machineDeployment.statusOf(each)),
  });
}

type Rows = Extract<RolloutSets, { readonly state: "rows" }>;

function rowsOf({ rollout }: MachineDeploymentDetails): Rows {
  if (rollout.sets.state !== "rows") throw new Error(`The MachineSets are ${rollout.sets.state}`);
  return rollout.sets;
}

const countsOf = ({ machines }: Pick<RolloutSet, "machines">) =>
  machines.state === "counted" ? machines.counts : machines.state;

// A row of the table in one line: its revision and word, its replicas, its version and its Machines.
const lineOf = (row: RolloutSet) => `${row.revision.text} | ${row.replicas.text} | ${row.version} | ${countsOf(row)}`;

const textsOf = (lines: readonly MessageLineView[] | undefined) => lines?.map(({ text }) => text);

// The MachineSets of a set, by the part of their names.
function setsNamed(objects: readonly Writable[], name: string): Writable {
  return named(objects, "MachineSet", name);
}

function annotate(object: Writable, key: string, value: string | undefined): void {
  const { [key]: _, ...rest } = object.metadata.annotations ?? {};

  object.metadata.annotations = value === undefined ? rest : { ...rest, [key]: value };
}

// Every MachineDeployment of the fixtures, checked against the files of its set: the words of its strategy with the
// Machines past which none is created, the rows of its MachineSets with the health of their Machines, as the conditions
// of those Machines are, and the bound of its remediations.
type Expected = readonly [state: string, name: string, strategy: string, sets: string, bound: string];

const ONE = "max surge 1, max unavailable 0";
const ON_DELETION = "A Machine is replaced only once it is deleted.";
const NO_BOUND = "No bound";
const AT_MOST_ONE = "at most 1 remediation at once";
const FIFTH = "at most 20% remediations at once, of the desired Machines";

const EXPECTED: readonly Expected[] = [
  ["bootstrap-content", "md-0", `${ONE}, past 2`, "1 Current | 0/1 | v1.37.0 | 1 Machine: 1 Unhealthy", NO_BOUND],
  ["deleting", "md-0-8dcql", `${ONE}, past 3`, "1 Current | 0/2 | v1.37.0 | 1 Machine: 1 with no health", NO_BOUND],
  ["healthy", "md-0-m9x7h", `${ONE}, past 3`, "1 Current | 2/2 | v1.37.0 | 2 Machines: 2 Healthy", NO_BOUND],
  ["kamaji-healthy", "md-0", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  [
    "kamaji-not-ready",
    "md-0",
    `${ONE}, past 2`,
    "1 Current | 0/1 | v1.36.4 | 1 Machine: 1 Unknown (1 stale)",
    NO_BOUND,
  ],
  ["kamaji-paused", "md-0", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy (1 stale)", NO_BOUND],
  ["kamaji-scaling", "md-0", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["kamaji-sleeping", "md-0", `${ONE}, past 2`, "1 Current | 0/1 | v1.36.4 | 1 Machine: 1 Unknown (1 stale)", NO_BOUND],
  ["kamaji-upgrading", "md-0", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["kamaji-version-refused", "md-0", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  [
    "machine-states",
    "md-0-h6t4w",
    `${ONE}, past 3`,
    "1 Current | 1/2 | v1.37.0 | 3 Machines: 1 Unhealthy, 1 Healthy, 1 with no health",
    NO_BOUND,
  ],
  [
    "machine-without-node",
    "freelens-capi-without-node-md-0-glbqj",
    `${ONE}, past 2`,
    "1 Current | 1/1 | v1.37.0 | 1 Machine: 1 Healthy",
    NO_BOUND,
  ],
  ["no-status", "md-0", ONE, "none", NO_BOUND],
  ["paused", "md-0-vzf8f", `${ONE}, past 2`, "1 Current | 1/1 | v1.37.0 | 1 Machine: 1 Healthy (1 stale)", NO_BOUND],
  ["provisioning", "md-0-5cs96", `${ONE}, past 2`, "1 Current | 0/1 | v1.37.0 | 1 Machine: 1 Unhealthy", NO_BOUND],
  [
    "remediation",
    "md-0-qrjs5",
    `${ONE}, past 3`,
    "1 Current | 0/2 | v1.37.0 | 2 Machines: 1 Unhealthy, 1 with no health",
    AT_MOST_ONE,
  ],
  [
    "rolling-out",
    "md-0-t96dp",
    `${ONE}, past 3`,
    "2 Current | 0/1 | v1.37.0 | 1 Machine: 1 Unhealthy; 1 Old | 2/2 | v1.37.0 | 2 Machines: 2 Healthy",
    NO_BOUND,
  ],
  [
    "rollout-states",
    "on-delete",
    ON_DELETION,
    "2 Current | 0/0 | v1.37.0 | none; 1 Old | 2/2 | v1.37.0 | 2 Machines: 2 Healthy",
    NO_BOUND,
  ],
  ["rollout-states", "paused", ONE, "1 Old | 1/1 | v1.37.0 | 1 Machine: 1 Healthy", NO_BOUND],
  [
    "rollout-states",
    "percentages",
    "max surge 25%, max unavailable 25%, past 3",
    "1 Current | 2/2 | v1.37.0 | 2 Machines: 2 Healthy",
    FIFTH,
  ],
  [
    "scaling-down",
    "md-0-97cl7",
    `${ONE}, past 2`,
    "1 Current | 1/1 | v1.37.0 | 2 Machines: 1 Healthy, 1 with no health",
    NO_BOUND,
  ],
  [
    "scaling-up",
    "md-0-474jl",
    `${ONE}, past 3`,
    "1 Current | 1/2 | v1.37.0 | 2 Machines: 1 Unhealthy, 1 Healthy",
    NO_BOUND,
  ],
  ["scaling-up-held", "md-0-fn7vm", `${ONE}, past 3`, "1 Current | 1/2 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-deferred", "md-0-t5lqx", `${ONE}, past 2`, "2 Current | 1/1 | v1.37.0 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-deferred", "md-1-h4dxw", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-deferred", "md-2-r9gpz", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-failed", "md-0-8f9bq", `${ONE}, past 2`, "1 Current | 1/1 | v1.37.0 | 1 Machine: 1 Healthy", NO_BOUND],
  [
    "topology-hook-blocked",
    "md-0-5z68p",
    `${ONE}, past 2`,
    "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy",
    NO_BOUND,
  ],
  ["topology-pending", "md-0-j8xwd", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-pending", "md-1-q2lpv", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-pending", "md-2-v5nqr", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-pending", "md-3-d9krs", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["topology-pending", "md-4-t4zdj", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  [
    "topology-shared-class",
    "md-0-p7cvg",
    `${ONE}, past 2`,
    "1 Current | 1/1 | v1.37.0 | 1 Machine: 1 Healthy",
    AT_MOST_ONE,
  ],
  [
    "topology-states",
    "md-0-rz8kw",
    `${ONE}, past 2`,
    "2 Current | 0/1 | v1.36.4 | 1 Machine: 1 Unhealthy; 1 Old | 1/1 | v1.35.2 | 1 Machine: 1 Healthy",
    AT_MOST_ONE,
  ],
  ["topology-states", "md-1-jd5hr", ON_DELETION, "1 Current | 1/1 | v1.35.2 | 1 Machine: 1 Healthy", FIFTH],
  ["upgrading", "md-0-82krw", `${ONE}, past 2`, "1 Current | 1/1 | v1.36.4 | 1 Machine: 1 Healthy", NO_BOUND],
  ["without-topology", "md-0", `${ONE}, past 3`, "1 Current | 2/2 | v1.37.0 | 2 Machines: 2 Healthy", NO_BOUND],
];

describe("the details of every MachineDeployment of the fixtures", () => {
  it("hold its strategy, its MachineSets and the bound of its remediations", () => {
    const given = STATES.flatMap((state) =>
      ofKind<{ metadata: { name: string } }>(fixtureSet(state), "MachineDeployment").map(({ metadata: { name } }) => {
        const { rollout, remediation } = onPage([state, name]);
        const past = rollout.strategy.noMachinePast;

        return [
          state,
          name.replace(`freelens-capi-${state}-`, ""),
          `${rollout.strategy.words}${past === undefined ? "" : `, past ${past}`}`,
          rollout.sets.state === "rows" ? rollout.sets.rows.map(lineOf).join("; ") : rollout.sets.state,
          remediation.bound,
        ];
      }),
    );

    expect(given).toEqual(EXPECTED);
  });

  it("read in the tree as on the page", () => {
    for (const state of STATES) {
      for (const { metadata } of ofKind<{ metadata: { name: string } }>(fixtureSet(state), "MachineDeployment")) {
        const which: Which = [state, metadata.name];

        expect(inTree(which), metadata.name).toEqual(onPage(which));
      }
    }
  });
});

describe("Status (The details, 2; P2, fact 9)", () => {
  const activity = (details: MachineDeploymentDetails, name: string) => {
    const found = details.status.activities.find((each) => each.name === name);

    if (found === undefined) throw new Error(`No activity ${name}`);
    return found;
  };

  it("says of a paused object the form in the message of Paused, and that nothing of it is reconciled", () => {
    const paused = activity(onPage(["paused"]), "Paused");

    expect(textsOf(paused.lines)).toEqual(["Cluster spec.paused is set to true"]);
    expect(paused.remark).toBe("Nothing of this MachineDeployment is reconciled meanwhile.");
    expect(paused.pause).toBe("cluster");
  });

  it("says of a paused rollout that spec.paused pauses it and that the object still scales, with the lines of RollingOut after the first", () => {
    const paused = activity(onPage(PAUSED_ROLLOUTS), "Rollout paused");

    expect(textsOf(paused.lines)).toEqual(["MachineDeployment spec.rolloutAfter expired"]);
    expect(paused.remark).toBe(
      "Paused by spec.paused of this MachineDeployment. The rollouts stop, and the object still scales.",
    );
  });
});

describe("Place (The details, 3)", () => {
  it("holds the row Topology by the label of the name of a MachineDeployment, and the selector as written", () => {
    const { place } = onPage(HEALTHY);

    expect(place.topology).toEqual({ text: "md-0, managed by the topology of its Cluster", tooltip: undefined });
    expect(place.selector).toBe(
      "cluster.x-k8s.io/cluster-name=freelens-capi-healthy,topology.cluster.x-k8s.io/deployment-name=md-0,topology.cluster.x-k8s.io/owned=",
    );
  });

  it("says that no topology manages one without the label, and hides the selector while it is unset or empty", () => {
    expect(onPage(["without-topology"]).place.topology.text).toBe("Not managed by a topology");
    expect(onPage(NO_STATUS).place.selector).toBeUndefined();
    expect(
      onPage(HEALTHY, {
        change: (deployment) => {
          deployment.status.selector = "";
        },
      }).place.selector,
    ).toBeUndefined();
  });

  it("names the label that an owned MachineDeployment does not carry, in the place of its name", () => {
    const { topology } = onPage(HEALTHY, {
      change: (deployment) => {
        delete deployment.metadata.labels?.["topology.cluster.x-k8s.io/deployment-name"];
      },
    }).place;

    expect(topology.text).toBe("N/A, managed by the topology of its Cluster");
    expect(topology.tooltip).toContain("topology.cluster.x-k8s.io/deployment-name");
  });

  it("holds the Cluster, with what the cluster answered when its kind is held back", () => {
    const name = "freelens-capi-healthy";

    expect(onPage(HEALTHY).place.cluster).toMatchObject({ namespace: name, name, messages: [], permission: undefined });
    expect(onPage(HEALTHY, { failures: { [CLUSTER]: [FORBIDDEN] } }).place.cluster).toEqual({
      namespace: name,
      name,
      read: "held",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
  });
});

describe("Replicas and Versions (The details, 4; P3, P8)", () => {
  it("hold every counter in Machines, each with what the project counts in it", () => {
    expect(onPage(ROLLING).replicas.counters).toEqual([
      {
        label: "Desired",
        text: "2 Machines",
        pending: false,
        tooltip: ["The Machines that this MachineDeployment is asked."],
      },
      {
        label: "Current",
        text: "3 Machines",
        pending: false,
        tooltip: ["The Machines that its MachineSets control, those that are deleting among them."],
      },
      { label: "Ready", text: "2 Machines", pending: false, tooltip: ["Its Machines whose Ready is True."] },
      { label: "Available", text: "2 Machines", pending: false, tooltip: ["Its Machines whose Available is True."] },
      { label: "Up to date", text: "1 Machine", pending: false, tooltip: ["Its Machines whose UpToDate is True."] },
    ]);
  });

  it("say N/A, not written yet, for the counters and the versions of an object with no status", () => {
    const { replicas, versions } = onPage(NO_STATUS);

    expect(replicas.counters.map(({ text }) => text)).toEqual([
      "2 Machines",
      ...Array.from({ length: 4 }, () => "N/A, not written yet"),
    ]);
    expect(versions).toEqual({
      wanted: { text: "v1.37.0", tooltip: undefined },
      reported: [],
      noneWhy: "not written yet",
    });
  });

  it("hold the version wanted and each reported, in the order of the status", () => {
    const { versions } = onPage(["topology-states", "md-0-rz8kw"]);

    expect(versions.wanted.text).toBe("v1.36.4");
    expect(versions.reported.map(({ text }) => text)).toEqual(
      expect.arrayContaining(["v1.35.2: 1 Machine", "v1.36.4: 1 Machine"]),
    );
  });

  const entryOf = (objects: readonly Writable[]) =>
    named(objects, "Cluster").spec.topology.workers.machineDeployments[0];

  it.each<
    readonly [name: string, options: Options, text: string, tooltip: readonly string[], target: string | undefined]
  >([
    ["set by the topology", {}, "set by the topology of its Cluster", [], "cluster"],
    [
      "not set by it",
      {
        change: (_deployment, objects) => {
          delete entryOf(objects).replicas;
        },
      },
      "not set by the topology",
      [],
      undefined,
    ],
    [
      "a Cluster with no topology",
      {
        change: (_deployment, objects) => {
          delete named(objects, "Cluster").spec.topology;
        },
      },
      "no entry of the topology found",
      ["Its Cluster has no topology."],
      undefined,
    ],
    [
      "no label of the name",
      {
        change: (deployment) => {
          delete deployment.metadata.labels?.["topology.cluster.x-k8s.io/deployment-name"];
        },
      },
      "no entry of the topology found",
      ["The MachineDeployment carries no label topology.cluster.x-k8s.io/deployment-name."],
      undefined,
    ],
    [
      "no entry of that name",
      {
        change: (_deployment, objects) => {
          entryOf(objects).name = "other";
        },
      },
      "no entry of the topology found",
      ["No item of spec.topology.workers.machineDeployments of its Cluster is named md-0."],
      undefined,
    ],
    [
      "the Cluster not read",
      { failures: { [CLUSTER]: [FORBIDDEN] } },
      "Not read.",
      [expect.stringContaining("could not be read")],
      undefined,
    ],
  ])("say who sets the desired: %s", (_name, options, text, tooltip, target) => {
    const { setBy } = onPage(HEALTHY, options).replicas;

    expect(setBy.answers).toEqual([{ text, tooltip, ...(target === undefined ? {} : { target }) }]);
  });

  it.each([
    ["1", "5", "Autoscaler bounds: 1 to 5"],
    ["1", undefined, "Autoscaler bounds: 1 to N/A"],
    [undefined, "many", "Autoscaler bounds: N/A to many"],
    [undefined, undefined, undefined],
  ])("show the bounds of an autoscaler as written: %s and %s", (min, max, text) => {
    const { bounds } = onPage(["without-topology"], {
      change: (deployment) => {
        annotate(deployment, "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size", min);
        annotate(deployment, "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size", max);
      },
    }).replicas.setBy;

    expect(bounds?.text).toBe(text);
  });
});

describe("Rollout: the strategy (The details, 5; P9)", () => {
  const LIMITS =
    "The controller resolves a percentage against the desired Machines, the surge rounded up and the unavailable down. It takes an unavailable of 1 when both resolve to 0, and never one above the desired Machines.";
  const PAST =
    "The desired Machines plus the surge, as the controller resolved it. It creates no Machine while its MachineSets hold that number or more, those that are deleting included, so after a scale down there may be more Machines than that.";

  it("holds the two numbers as written, with the annotation of the current MachineSet and what each says", () => {
    expect(onPage(ROLLING).rollout.strategy).toEqual({
      type: "RollingUpdate",
      words: "max surge 1, max unavailable 0",
      tooltip: [LIMITS, PAST],
      noMachinePast: "3",
    });
  });

  it("holds two percentages as written, and computes no number from them", () => {
    expect(onPage(PERCENTAGES).rollout.strategy).toMatchObject({
      words: "max surge 25%, max unavailable 25%",
      noMachinePast: "3",
    });
  });

  it("says N/A for a number that is not written", () => {
    const words = (rollingUpdate: unknown) =>
      onPage(HEALTHY, {
        change: (deployment) => {
          deployment.spec.rollout.strategy.rollingUpdate = rollingUpdate;
        },
      }).rollout.strategy.words;

    expect(words({ maxSurge: 0 })).toBe("max surge 0, max unavailable N/A");
    expect(words(undefined)).toBe("max surge N/A, max unavailable N/A");
  });

  it("takes the annotation of the first row that reads Current, and not of the first row", () => {
    const { strategy, sets } = onPage(ROLLING, {
      change: (deployment, objects) => {
        annotate(deployment, REVISION, "1");
        annotate(setsNamed(objects, OLD), MAX_REPLICAS, "7");
      },
    }).rollout;

    expect(sets.state === "rows" ? sets.rows.map(({ revision }) => revision.word) : []).toEqual(["Old", "Current"]);
    expect(strategy.noMachinePast).toBe("7");
  });

  it.each<readonly [name: string, change: Change, options: Options]>([
    [
      "the annotation is missing",
      (_deployment, objects) => annotate(setsNamed(objects, NEW), MAX_REPLICAS, undefined),
      {},
    ],
    ["it is no number", (_deployment, objects) => annotate(setsNamed(objects, NEW), MAX_REPLICAS, "3 or so"), {}],
    ["no row reads Current", (deployment) => annotate(deployment, REVISION, "9"), {}],
    ["the MachineSets are not read", () => undefined, { failures: { [MACHINE_SET]: [FORBIDDEN] } }],
  ])("hides the line of the Machines past which none is created when %s", (_name, change, options) => {
    const { strategy } = onPage(ROLLING, { change, ...options }).rollout;

    expect(strategy.noMachinePast).toBeUndefined();
    expect(strategy.tooltip).toEqual([LIMITS]);
  });

  it("says under OnDelete that a Machine is replaced only once it is deleted, and nothing of the annotation", () => {
    // Its current MachineSet carries the annotation, with a surge of 0 (fact 5).
    expect(rowsOf(onPage(ON_DELETE)).hasCurrent).toBe(true);
    expect(onPage(ON_DELETE).rollout.strategy).toEqual({
      type: "OnDelete",
      words: "A Machine is replaced only once it is deleted.",
      tooltip: [],
      noMachinePast: undefined,
    });
  });

  it("has no words for a strategy that is not written", () => {
    expect(
      onPage(HEALTHY, {
        change: (deployment) => {
          delete deployment.spec.rollout;
        },
      }).rollout.strategy,
    ).toEqual({ type: undefined, words: undefined, tooltip: [], noMachinePast: undefined });
  });
});

describe("Rollout: the instant, the pause and the revision (P9)", () => {
  const AFTER = "2025-12-31T23:59:38Z";
  const INSTANT = Date.parse(AFTER);

  it("holds spec.rollout.after with its instant while it is to come, and passed from that instant on", () => {
    const after = (now: number) => onPage(ROLLING, { now }).rollout.after;
    const time = { state: "written", text: AFTER };

    expect(after(INSTANT - 1)).toMatchObject({ date: { time, passed: false }, count: undefined, at: INSTANT });
    for (const now of [INSTANT, CAPTURE]) {
      expect(after(now)).toMatchObject({
        date: { time, passed: true },
        count: "1 of 2 Machines created since",
        at: undefined,
      });
    }
  });

  it("has no date while unset, and is neither passed nor to come for a value that is no time", () => {
    expect(onPage(HEALTHY).rollout.after).toMatchObject({ date: undefined, count: undefined, at: undefined });
    expect(
      onPage(HEALTHY, {
        change: (deployment) => {
          deployment.spec.rollout.after = "soon";
        },
      }).rollout.after,
    ).toMatchObject({ date: { time: { state: "unavailable" }, passed: false }, count: undefined, at: undefined });
  });

  it("says that the rollouts are paused while spec.paused is true, with and without a rollout pending", () => {
    const quiet = onPage(HEALTHY, {
      change: (deployment) => {
        deployment.spec.paused = true;
      },
    });

    expect(onPage(PAUSED_ROLLOUTS).rollout.rollouts).toEqual({
      value: "paused by spec.paused",
      remarks: [
        "The rollouts stop, and the object still scales.",
        "No unhealthy Machine is replaced until the resume.",
      ],
    });
    // Its MachineSet is the current one still, and repairs (SPEC-0019, F12).
    expect(quiet.rollout.rollouts).toEqual({
      value: "paused by spec.paused",
      remarks: ["The rollouts stop, and the object still scales."],
    });
    // With none pending the model reads no Rollout paused (SPEC-0003, "Activity").
    expect(quiet.status.activities).toEqual([]);
    expect(onPage(HEALTHY).rollout.rollouts).toEqual({ value: "not paused", remarks: [] });
    // The pause of its Cluster is another thing (fact 9).
    expect(onPage(["paused"]).rollout.rollouts).toEqual({ value: "not paused", remarks: [] });
  });

  it.each([
    ["pending", { pending: [MACHINE_SET] }],
    ["not read", { failures: { [MACHINE_SET]: [FORBIDDEN] } }],
  ])("does not say that nothing repairs while the MachineSets are %s", (_what, options) => {
    expect(onPage(PAUSED_ROLLOUTS, options).rollout.rollouts.remarks).toEqual([
      "The rollouts stop, and the object still scales.",
    ]);
  });

  it("says under OnDelete that it may not scale while they are paused, by its MachineSets (SPEC-0019, F12)", () => {
    const remarksOf = (which: Which, { change, ...options }: Options = {}) =>
      onPage(which, {
        change: (deployment, objects) => {
          deployment.spec.paused = true;
          deployment.spec.rollout.strategy = { type: "OnDelete" };
          change?.(deployment, objects);
        },
        ...options,
      }).rollout.rollouts.remarks;
    const MAY_NOT_SCALE =
      "The rollouts stop, and with Machines of an older template the object may not scale until the resume.";

    expect(remarksOf(TWO_SETS)).toEqual([MAY_NOT_SCALE]);
    // The two Machines of an older MachineSet beside the current one, which has none.
    expect(remarksOf(ON_DELETE)).toEqual([MAY_NOT_SCALE]);
    expect(remarksOf(HEALTHY)).toEqual(["The rollouts stop, and the object still scales."]);
    // The current MachineSet alone says it, with a counter that is not written.
    expect(
      remarksOf(HEALTHY, {
        change: (deployment) => {
          deployment.status.upToDateReplicas = undefined;
        },
      }),
    ).toEqual(["The rollouts stop, and the object still scales."]);
    // By its counters, 1 of 2 up to date and 2 of 2.
    expect(remarksOf(TWO_SETS, { pending: [MACHINE_SET] })).toEqual([MAY_NOT_SCALE]);
    expect(remarksOf(HEALTHY, { failures: { [MACHINE_SET]: [FORBIDDEN] } })).toEqual([
      "The rollouts stop, and the object still scales.",
    ]);
  });

  it("gives a Resume the date that has passed over its Machines, by the clock of the API server (SPEC-0019, F12)", () => {
    // Its MachineSet was created at 23:58:43, and both its Machines are up to date by the counters.
    const resumes = (after: string, options?: Options) =>
      rolloutsPlanOf(
        "resume",
        onPage(["without-topology"], {
          change: (deployment) => {
            deployment.spec.paused = true;
            deployment.spec.rollout.after = after;
          },
          ...options,
        }).rollout.pausing,
      ).then;
    const PASSED = "Its date for a rollout has passed: its Machines are replaced once it is resumed.";
    const ALL = "All its Machines are as its template asks.";

    expect(resumes("2025-12-31T23:59:00Z")).toEqual([PASSED]);
    expect(resumes("2025-12-31T23:58:43Z")).toEqual([ALL]);
    expect(resumes("2025-12-31T23:59:00Z", { pending: [MACHINE] })).toEqual([
      "Its rollout starts at once if a change of its template waits: how many of its Machines are up to date is not known here.",
    ]);
    // By the clock of the API server, 10 minutes ahead of that of the computer.
    expect(resumes(new Date(CAPTURE + 60_000).toISOString())).toEqual([ALL]);
    expect(resumes(new Date(CAPTURE + 60_000).toISOString(), { ahead: 600_000 })).toEqual([PASSED]);
  });

  it("gives a Resume the number that waited under OnDelete, by its MachineSets (SPEC-0019, F12)", () => {
    const { pausing } = onPage(TWO_SETS, {
      change: (deployment) => {
        deployment.spec.paused = true;
        // By its counters alone nothing would be said of a lower number.
        deployment.spec.replicas = 1;
        deployment.spec.rollout.strategy = { type: "OnDelete" };
      },
    }).rollout;

    expect(rolloutsPlanOf("resume", pausing).then).toEqual([
      "It asks for 1 Machine and has 2: the scaling starts at once.",
      "Its strategy is OnDelete: a Machine is replaced only when somebody deletes it.",
    ]);
  });

  it("gives a Resume what of the control plane holds back the new Machines, as Restart rollout has it (SPEC-0018, F12)", () => {
    // The version of its own template stays v1.37.0.
    const resumes = (asked: string, reported: string, options?: Options) =>
      rolloutsPlanOf(
        "resume",
        onPage(PAUSED_ROLLOUTS, {
          change: (_deployment, objects) => {
            const plane = named(objects, "KubeadmControlPlane");

            plane.spec.version = asked;
            plane.status.versions = [{ version: reported, replicas: 1 }];
          },
          ...options,
        }).rollout.pausing,
      ).then;
    const STARTS = "Its rollout starts at once: 0 of its 1 Machine is up to date.";

    expect(resumes("v1.37.0", "v1.37.0")).toEqual([STARTS]);
    expect(resumes("v1.38.0", "v1.37.0")).toEqual([
      STARTS,
      "The control plane is upgrading: new Machines can wait until it is done.",
    ]);
    expect(resumes("v1.38.0", "v1.38.0")).toEqual([
      STARTS,
      "It is at v1.37.0 and the control plane at v1.38.0: new Machines can wait until they are the same.",
    ]);
    // A view that could not read it says nothing of it.
    expect(resumes("v1.38.0", "v1.38.0", { failures: { [CONTROL_PLANE]: [FORBIDDEN] } })).toEqual([STARTS]);
  });

  it("offers a Pause or a Resume by the field, with what the model says of the object and of its Cluster (SPEC-0019, P7)", () => {
    const pausingOf = (which: Which, options?: Options) => onPage(which, options).rollout.pausing;

    expect(pausingOf(PAUSED_ROLLOUTS)).toMatchObject({ state: "offered", verb: "resume", from: true });
    expect(pausingOf(ROLLING)).toMatchObject({
      state: "offered",
      verb: "pause",
      from: null,
      facts: { rollingOut: true, upgradeWaits: false },
    });
    expect(pausingOf(HELD)).toMatchObject({ facts: { upgradeWaits: true } });
    // No topology sets the field (F10): a Cluster that was not read leaves the button on, and nothing is said of it.
    for (const options of [{ pending: [CLUSTER] }, { failures: { [CLUSTER]: [FORBIDDEN] } }]) {
      expect(pausingOf(HELD, options)).toMatchObject({ state: "offered", facts: { upgradeWaits: false } });
    }
  });

  it("offers neither while its Cluster alone is being deleted (SPEC-0019, Where the actions are)", () => {
    const { rollout } = onPage(HEALTHY, {
      change: (_deployment, objects) => {
        named(objects, "Cluster").metadata.deletionTimestamp = "2025-12-31T23:59:50Z";
      },
    });

    expect(rollout.pausing).toMatchObject({ state: "off", why: "It is being deleted.", gone: false });
  });

  it("holds the revision of the MachineDeployment, and none for a missing or an empty one", () => {
    expect(onPage(ROLLING).rollout.revision).toBe("2");
    expect(onPage(NO_STATUS).rollout.revision).toBeUndefined();
    // The controller writes it empty while the rollouts are paused with a change pending (P14).
    expect(onPage(PAUSED_ROLLOUTS).rollout.revision).toBeUndefined();
  });
});

describe("Rollout: the MachineSets (P4, P9)", () => {
  it("are those that it controls, the highest revision first, whatever the order of the store", () => {
    const names = (change?: Change) => rowsOf(onPage(ROLLING, { change })).rows.map(({ name }) => name);

    expect(names()).toEqual([NEW, OLD]);
    expect(names((_deployment, objects) => void objects.reverse())).toEqual([NEW, OLD]);
    expect(names((_deployment, objects) => annotate(setsNamed(objects, OLD), REVISION, "10"))).toEqual([OLD, NEW]);
  });

  it("leave out one that carries the labels of the MachineDeployment and has another controller", () => {
    const { rows } = rowsOf(
      onPage(ROLLING, {
        change: (_deployment, objects) => {
          const [owner] = setsNamed(objects, OLD).metadata.ownerReferences ?? [];

          owner.name = "another";
        },
      }),
    );

    expect(rows.map(({ name }) => name)).toEqual([NEW]);
  });

  const SAME = "Its MachineDeployment is at this revision.";
  const NONE = "Its MachineDeployment carries no revision, so this MachineSet is not the current one.";
  const AT = "Its MachineDeployment is at revision 2.";

  it.each([
    ["2", "2", "2 Current", [SAME]],
    ["1", "2", "1 Old", [AT]],
    [undefined, "2", "N/A Old", ["not written yet", AT]],
    ["", "2", "N/A Old", ["not written yet", AT]],
    ["2", undefined, "2 Old", [NONE]],
    ["2", "", "2 Old", [NONE]],
    [
      undefined,
      "",
      "N/A Current",
      ["not written yet, neither here nor on its MachineDeployment: the project takes the two for equal."],
    ],
    ["x", "x", "x Current", [SAME]],
  ])("read the revision %s under a MachineDeployment at %s as %s", (own, ofOwner, text, tooltip) => {
    const { rows } = rowsOf(
      onPage(HEALTHY, {
        change: (deployment, objects) => {
          annotate(deployment, REVISION, ofOwner);
          annotate(named(objects, "MachineSet"), REVISION, own);
        },
      }),
    );

    expect(rows.map(({ revision }) => revision.text)).toEqual([text]);
    expect(rows[0].revision.tooltip).toEqual(tooltip);
  });

  it("hold the available of the desired with every counter in the tooltip, and N/A for a version not wanted", () => {
    const { rows } = rowsOf(
      onPage(ROLLING, {
        change: (_deployment, objects) => {
          delete setsNamed(objects, OLD).spec.template.spec.version;
          delete setsNamed(objects, OLD).status.availableReplicas;
          // Its Machine is Ready and not Available yet, which no fixture holds.
          setsNamed(objects, NEW).status.readyReplicas = 1;
        },
      }),
    );

    expect(rows.map(({ replicas }) => replicas.text)).toEqual(["0/1", "N/A/2"]);
    expect(rows[0].replicas.tooltip).toEqual([
      "Desired: 1 Machine",
      "Current: 1 Machine",
      "Ready: 1 Machine",
      "Available: 0 Machines",
      "Up to date: 1 Machine",
    ]);
    expect(rows[1].replicas.tooltip[3]).toBe("Available: N/A, not written yet");
    expect(rows.map(({ version }) => version)).toEqual(["v1.37.0", undefined]);
  });

  it("hold what the model computes for each, and count the Machines that each controls", () => {
    const { rows } = rowsOf(onPage(ROLLING));

    expect(rows.map(({ result }) => result.status.object.name)).toEqual([NEW, OLD]);
    expect(rows.map(({ result }) => result.pending)).toEqual([false, false]);
    expect(rows.map(({ machines }) => (machines.state === "counted" ? machines.total : 0))).toEqual([1, 2]);
  });

  it("have in the tree the marks of their nodes, whatever their rows would say", () => {
    const node = addressOf(CORE, "MachineSet", OLD);
    const given = inTree(ROLLING, {}, (each, result) =>
      each === node && result !== undefined
        ? { pending: true, status: { ...result.status, health: { health: "none", because: "deleting" } } }
        : result,
    );
    const [current, old] = rowsOf(given).rows;

    expect(old.result).toMatchObject({ pending: true, status: { health: { health: "none" } } });
    expect(current.result.pending).toBe(false);
  });

  it("are none for a MachineDeployment that controls none, and never a missing current one", () => {
    expect(onPage(NO_STATUS).rollout.sets).toEqual({ state: "none" });
    expect(onPage(NO_STATUS).remediation.who).toBe("Only the current MachineSet remediates.");
  });

  it("say that no row reads Current while the rollouts are paused with a change pending", () => {
    const sets = rowsOf(onPage(PAUSED_ROLLOUTS));

    expect(sets.hasCurrent).toBe(false);
    expect(sets.held).toEqual([]);
    expect(sets.rows.map(({ revision }) => revision.text)).toEqual(["1 Old"]);
    expect(rowsOf(onPage(ROLLING)).hasCurrent).toBe(true);
  });

  it.each<readonly [name: string, options: Options, sets: RolloutSets]>([
    ["pending", { pending: [MACHINE_SET] }, { state: "pending" }],
    [
      "held",
      { failures: { [MACHINE_SET]: [FORBIDDEN] } },
      {
        state: "not-read",
        why: "Not read. Its kind could not be read in the namespace of the Cluster.",
        messages: [FORBIDDEN.message],
        permission: "get, list and watch on machinesets of cluster.x-k8s.io",
      },
    ],
    [
      "outside the namespace filter",
      { filter: ["other"], namespaces: ["other"] },
      {
        state: "not-read",
        why: "Not read. The MachineSets of this namespace are not read: it is not selected in the namespace filter.",
        messages: [],
        permission: undefined,
      },
    ],
  ])("that are %s are never none, and neither are the Machines nor who remediates", (_name, options, sets) => {
    const details = onPage(ROLLING, options);

    expect(details.rollout.sets).toEqual(sets);
    // The section Machines says the same: with no MachineSet read, no Machine of it is known.
    expect(details.machines).toEqual(sets);
    expect(details.remediation.who).toBeUndefined();
  });
});

describe("Rollout: what holds the current MachineSet (P9, fact 7)", () => {
  const MESSAGE = "Scaling up from 1 to 2 replicas is blocked because:\n* a preflight check failed";
  const scaling =
    (name: string, status: string): Change =>
    (_deployment, objects) => {
      const condition = setsNamed(objects, name).status.conditions.find(
        ({ type }: { type: string }) => type === "ScalingUp",
      );

      Object.assign(condition, { status, reason: "ScalingUp", message: MESSAGE });
    };

  it("is the message of its activity Scaling up, nested, with every preflight check", () => {
    const { held } = rowsOf(onPage(HELD));
    const texts = held.flatMap((line) => [line.text, ...line.children.map(({ text }) => text)]);

    expect(texts).toHaveLength(4);
    expect(texts[0]).toBe("Scaling up from 1 to 2 replicas is blocked because:");
    expect(texts[1]).toContain('"ControlPlaneIsStable" preflight check failed');
    expect(rowsOf(inTree(HELD)).held).toEqual(held);
  });

  it("is shown during a rollout for the current one, and never for an old one that scales up", () => {
    expect(textsOf(rowsOf(onPage(ROLLING, { change: scaling(NEW, "True") })).held)).toContain(
      "Scaling up from 1 to 2 replicas is blocked because:",
    );
    expect(rowsOf(onPage(ROLLING, { change: scaling(OLD, "True") })).held).toEqual([]);
  });

  it("is not shown on a ScalingUp that gives the model no activity, whatever its message", () => {
    expect(rowsOf(onPage(ROLLING, { change: scaling(NEW, "False") })).held).toEqual([]);
    expect(rowsOf(onPage(ROLLING, { change: scaling(NEW, "Unknown") })).held).toEqual([]);
  });

  it("waits for the inputs of the model, and follows the node in the tree", () => {
    const node = addressOf(CORE, "MachineSet", "freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn");

    expect(rowsOf(onPage(HELD, { pending: [`${CORE}/MachineHealthCheck`] })).held).toEqual([]);
    expect(
      rowsOf(
        inTree(HELD, {}, (each, result) =>
          each === node && result !== undefined
            ? { ...result, status: { ...result.status, activities: { state: "none" } } }
            : result,
        ),
      ).held,
    ).toEqual([]);
  });
});

describe("Machines (The details, 6; P10)", () => {
  it("counts the Machines of every MachineSet that it controls, worst first", () => {
    expect(onPage(REMEDIATION).machines).toMatchObject({ state: "counted", total: 2 });
    expect(onPage(ROLLING).machines).toMatchObject({ state: "counted", total: 3 });
    expect(countsOf(onPage(HEALTHY))).toBe("2 Machines: 2 Healthy");
  });

  it.each<readonly [name: string, others: (result: ReferenceResult | undefined) => ReferenceResult | undefined]>([
    ["the results of their nodes", (result) => result],
    ["their rows where the tree has no result for them", () => undefined],
  ])("counts them in the tree by the result of a node, and the others by %s", (_name, others) => {
    const [first] = ofKind<{ metadata: { name: string } }>(fixtureSet("healthy"), "Machine").filter(({ metadata }) =>
      metadata.name.includes("-md-0-"),
    );
    const given = inTree(HEALTHY, {}, (node, result) =>
      node === addressOf(CORE, "Machine", first.metadata.name) && result !== undefined
        ? {
            ...result,
            status: { ...result.status, health: { health: "Unhealthy", restsOn: { form: "none" }, issues: [] } },
          }
        : others(result),
    );

    expect(countsOf(given)).toBe("2 Machines: 1 Unhealthy, 1 Healthy");
    expect(countsOf(rowsOf(given).rows[0])).toBe("2 Machines: 1 Unhealthy, 1 Healthy");
  });

  it("shows the spinner in the place of the counts while a Machine waits for an input", () => {
    expect(onPage(HEALTHY, { pending: [`${CORE}/MachineHealthCheck`] }).machines).toEqual({
      state: "counted",
      total: 2,
      counts: undefined,
    });
  });

  it("is none for a MachineDeployment with no MachineSet, and for a MachineSet with no Machine", () => {
    expect(onPage(NO_STATUS).machines).toEqual({ state: "none" });
    expect(rowsOf(onPage(ON_DELETE)).rows[0].machines).toEqual({ state: "none" });
  });

  it("says that the Machines are not read, of the object and of each MachineSet, whose rows stand", () => {
    const why = {
      state: "not-read",
      why: "Not read. Its kind could not be read in the namespace of the Cluster.",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on machines of cluster.x-k8s.io",
    };
    const details = onPage(ROLLING, { failures: { [MACHINE]: [FORBIDDEN] } });

    expect(details.machines).toEqual(why);
    expect(rowsOf(details).rows.map(({ machines }) => machines)).toEqual([why, why]);
    expect(onPage(ROLLING, { pending: [MACHINE] }).machines).toEqual({ state: "pending" });
  });
});

describe("Template (The details, 7; P11, P12)", () => {
  const TEMPLATE = "freelens-capi-healthy-md-0-2wh2v";
  const GROUP = "bootstrap.cluster.x-k8s.io";
  const EXAMPLE = `${GROUP}/ExampleConfigTemplate`;
  const NODE = {
    form: "node",
    kind: "KubeadmConfigTemplate",
    name: TEMPLATE,
    group: GROUP,
    node: `${GROUP}/KubeadmConfigTemplate/${TEMPLATE}`,
  };
  const example: Change = (deployment, objects) => {
    deployment.spec.template.spec.bootstrap.configRef = {
      apiGroup: GROUP,
      kind: "ExampleConfigTemplate",
      name: "example",
    };
    objects.push({
      apiVersion: `${GROUP}/v1beta2`,
      kind: "ExampleConfigTemplate",
      metadata: {
        name: "example",
        namespace: deployment.metadata.namespace,
        selfLink: "/apis/example",
      } as Writable["metadata"],
      spec: {},
    });
  };

  it("names a KubeadmConfigTemplate as its node in the tree, the infrastructure template as the object that the view read", () => {
    const { bootstrap, infrastructure, dataSecretName } = onPage(HEALTHY).template;

    expect(bootstrap).toEqual({ ...NODE, cluster: { state: "known" } });
    expect(infrastructure).toMatchObject({
      form: "object",
      kind: "DevMachineTemplate",
      name: "freelens-capi-healthy-md-0-xp9c7",
      read: { state: "found" },
    });
    expect(dataSecretName).toBeUndefined();
  });

  it("shows it as text while the view does not know the Cluster: pending, refused, not found", () => {
    const opens = "It opens in the tree of its Cluster, which the view does not know.";
    const cluster = (options: Options) => {
      const { bootstrap } = onPage(HEALTHY, options).template;

      return bootstrap?.form === "node" ? bootstrap.cluster : undefined;
    };

    expect(cluster({ pending: [CLUSTER] })).toEqual({ state: "pending" });
    expect(cluster({ failures: { [CLUSTER]: [FORBIDDEN] } })).toEqual({
      state: "unknown",
      why: expect.stringContaining(opens),
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
    expect(
      cluster({
        change: (deployment) => {
          deployment.spec.clusterName = "gone";
        },
      }),
    ).toEqual({
      state: "unknown",
      why: `${opens} No Cluster named gone in the namespace freelens-capi-healthy, which was read.`,
      messages: [],
      permission: undefined,
    });
  });

  it("holds the bootstrap template of a provider with its link when the view read it, and why when it did not", () => {
    expect(onPage(HEALTHY, { change: example }).template.bootstrap).toMatchObject({
      form: "object",
      kind: "ExampleConfigTemplate",
      selfLink: "/apis/example",
      read: { state: "found" },
    });
    expect(onPage(HEALTHY, { change: example, failures: { [EXAMPLE]: [FORBIDDEN] } }).template.bootstrap).toMatchObject(
      {
        form: "object",
        selfLink: undefined,
        read: { state: "unread", reason: "kind-not-read" },
        permission: "get, list and watch on exampleconfigtemplates of bootstrap.cluster.x-k8s.io",
      },
    );
  });

  it("names the data Secret only in the place of the reference", () => {
    const template = (bootstrap: unknown) =>
      onPage(HEALTHY, {
        change: (deployment) => {
          deployment.spec.template.spec.bootstrap = bootstrap;
        },
      }).template;
    const configRef = { apiGroup: GROUP, kind: "KubeadmConfigTemplate", name: TEMPLATE };

    expect(template({ dataSecretName: "mine" })).toMatchObject({ bootstrap: undefined, dataSecretName: "mine" });
    expect(template({ dataSecretName: "mine", configRef }).dataSecretName).toBeUndefined();
    expect(template({ dataSecretName: "" }).dataSecretName).toBeUndefined();
  });

  it("holds the names of the Machines and the deletion order as written, and none while unset", () => {
    const { machineNames, deletionOrder } = onPage(CLASS, {
      change: (deployment) => {
        deployment.spec.machineNaming = { template: "{{ .cluster.name }}-{{ .random }}" };
      },
    }).template;

    expect(machineNames).toBe("{{ .cluster.name }}-{{ .random }}");
    expect(deletionOrder).toBe("Oldest");
    expect(onPage(HEALTHY).template).toMatchObject({ machineNames: undefined, deletionOrder: undefined });
  });

  it("gives the module the fields of its template, whose words are those of a MachineDeployment", () => {
    const rows = (which: Which) =>
      templateRows("MachineDeployment", onPage(which).template.fields, (milliseconds) => `${milliseconds / 1000}s`);
    const row = (which: Which, id: string) => rows(which).find((each) => each.id === id);

    expect(row(CLASS, "failure-domain")?.values).toEqual([{ text: "fd6" }]);
    expect(row(CLASS, "taints")?.note).toBeDefined();
    expect(row(HEALTHY, "node-deletion")?.values).toEqual([
      { text: "not set: a Machine takes 10s when it is created" },
    ]);
    for (const id of ["node-drain", "volume-detach"]) {
      expect(row(CLASS, id), id).toBeDefined();
      expect(row(HEALTHY, id), id).toBeUndefined();
    }
  });
});

describe("Remediation (The details, 8; fact 8)", () => {
  const bound = (maxInFlight: unknown) =>
    onPage(HEALTHY, {
      change: (deployment) => {
        deployment.spec.remediation = { maxInFlight };
      },
    }).remediation.bound;

  it("holds the bound as a number, as a percentage of the desired Machines, and none", () => {
    expect(onPage(REMEDIATION).remediation.bound).toBe("at most 1 remediation at once");
    expect(bound(0)).toBe("at most 0 remediations at once");
    expect(onPage(PERCENTAGES).remediation.bound).toBe("at most 20% remediations at once, of the desired Machines");
    expect(onPage(HEALTHY).remediation.bound).toBe("No bound");
    expect(bound(undefined)).toBe("No bound");
  });

  it("says that only the current MachineSet remediates, and that none does when no row reads Current", () => {
    const none = onPage(HEALTHY, { change: (deployment) => annotate(deployment, REVISION, "9") });

    expect(onPage(REMEDIATION).remediation.who).toBe("Only the current MachineSet remediates.");
    expect(none.remediation.who).toBe("No MachineSet is the current one, and so none remediates.");
    expect(onPage(PAUSED_ROLLOUTS).remediation.who).toBe(
      "No MachineSet is the current one, and so none remediates until the rollouts resume.",
    );
  });

  it("still says that the current one remediates while the rollouts are paused with a row that reads Current", () => {
    const paused = onPage(HEALTHY, {
      change: (deployment) => {
        deployment.spec.paused = true;
      },
    });

    expect(paused.remediation.who).toBe("Only the current MachineSet remediates.");
  });
});

describe("Conditions (The details, 9)", () => {
  it("are those of the model, and none for an object with no status", () => {
    expect(onPage(HEALTHY).conditions?.map(({ condition }) => condition.type)).toContain("RollingOut");
    expect(onPage(NO_STATUS).conditions).toBeUndefined();
  });
});

describe("the details of a MachineDeployment that is deleting", () => {
  it("keep every section, with the one MachineSet that is left", () => {
    const details = onPage(["deleting"]);

    expect(details.status.activities.map(({ name }) => name)).toEqual(["Deleting"]);
    expect(details.status.activities[0].stage).toMatchObject({ reason: "Deleting" });
    expect(details.status.activities[0].lines).toBeUndefined();
    expect(rowsOf(details).rows).toHaveLength(1);
    expect(
      onPage(HEALTHY, {
        change: (deployment) => {
          deployment.metadata.deletionTimestamp = at(-60);
        },
      }).rollout.sets.state,
    ).toBe("rows");
  });
});

describe("a name in a message, on the page of the MachineDeployments and in the panel (P11)", () => {
  it("is the MachineSet that the view read in the namespace of the object, alone and in the plural, and text otherwise", () => {
    const sets = [setOf(HEALTHY), setOf(HELD)].map((objects) => named(objects, "MachineSet"));
    const [{ name, namespace = "" }, elsewhere] = sets.map(({ metadata }) => metadata);
    const target = (kind: string, subject: string) =>
      deploymentSubjectTarget(sets as unknown as KubeObjectData[], namespace, kind, subject);

    for (const kind of ["MachineSet", "MachineSets"]) {
      expect(target(kind, name), kind).toEqual({ form: "machine-set", namespace, name });
      // One that the view did not read, and one that it read in another namespace.
      expect(target(kind, "absent"), kind).toEqual({ form: "text" });
      expect(target(kind, elsewhere.name), kind).toEqual({ form: "text" });
    }
    for (const kind of ["Machine", "MachineDeployment", "Machines"]) {
      expect(target(kind, name), kind).toEqual({ form: "text" });
    }
  });
});
