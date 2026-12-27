import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { at } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { indexContext, machineSetOwnerOf, machineSetRowOf, StatusMemo } from "./context";
import { machineSetDetailsOf, setSubjectTarget } from "./machine-set-details";
import { nodeDetailsOf } from "./node-details";
import { templateRows } from "./replica-sections";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachineSetObject } from "../status/index";
import type { ObjectNode } from "./cluster-tree";
import type { MachineSetDetails } from "./machine-set-details";
import type { ReferenceResult } from "./reference-sections";

// The cases of SPEC-0009, "Tests", "Unit", `machine-set-details.test.ts`: the sections of the details of a MachineSet
// (P7; "The details") from the MachineSets of the fixtures of SPEC-0002, and from copies of them for what no fixture
// holds, which each case writes. The same reads give the details of the page and of the panel, and those of the node of
// the object in the tree. The cells that the list shares have the rest of their cases in `machine-set-cells.test.ts`,
// and what a MachineDeployment has alike theirs in `machine-deployment-details.test.ts` and `replica-details.test.ts`.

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
const DEPLOYMENT = `${CORE}/MachineDeployment`;
const LABEL = "cluster.x-k8s.io/deployment-name";
const REVISION = "machinedeployment.clusters.x-k8s.io/revision";
const MIN = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
const MAX = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const PERMISSION = "get, list and watch on machinedeployments of cluster.x-k8s.io";

// A MachineSet of the fixtures, by its state and, where the state holds several, the end of its name.
type Which = readonly [state: string, end?: string];

const HEALTHY: Which = ["healthy"];
const NAMESPACE = "freelens-capi-healthy";
const NAME = "freelens-capi-healthy-md-0-m9x7h-m5gtb";
const OWNER = "freelens-capi-healthy-md-0-m9x7h";
// The one that its Cluster owns, and the one with no owner and no status.
const OF_CLUSTER: Which = ["machine-without-node", "-without-node-without-node"];
const NO_OWNER: Which = ["no-status"];
const NEW: Which = ["rolling-out", "-k525t"];
const OLD: Which = ["rolling-out", "-xkg62"];
const PERCENTAGES: Which = ["rollout-states", "-percentages-6zn7d"];

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

function setIn(objects: readonly Writable[], end = ""): Writable {
  const found = objects.filter(({ kind, metadata }) => kind === "MachineSet" && metadata.name.endsWith(end));

  if (found.length !== 1) throw new Error(`${found.length} MachineSets whose name ends with "${end}"`);
  return found[0];
}

// The objects of a set, changed by the case, which writes into a copy.
type Change = (set: Writable, objects: Writable[]) => void;

function objectsOf([state, end]: Which, change: Change = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  change(setIn(objects, end), objects);
  return objects;
}

interface Options extends TreeSourceOptions {
  readonly change?: Change;
}

// The reads that a case gives, with the Deployments of the providers read and none not available.
function readsOf(objects: readonly Writable[], options: Options): ReturnType<typeof treeSourceOf> {
  return treeSourceOf(objects as unknown as KubeObjectData[], { providers: READ_NO_DEPLOYMENT, ...options });
}

// The details of the MachineSet of a set on the page and in the panel, from the reads that the case gives.
function onPage(which: Which, options: Options = {}): MachineSetDetails {
  const objects = objectsOf(which, options.change);
  const source = readsOf(objects, options);
  const index = indexContext({ ...source.objects, clusters: source.clusters });
  const memo = new StatusMemo();
  const set = setIn(objects, which[1]) as unknown as MachineSetObject;

  return machineSetDetailsOf({
    index,
    row: machineSetRowOf(index, set, CAPTURE, memo),
    now: CAPTURE,
    memo,
    kinds: source.objects.tree?.providers,
  });
}

// The details of the node of the same MachineSet in the tree of its Cluster, whose results of the nodes the case may
// change. The owner of the row comes from the index of the tree.
function inTree(
  which: Which,
  options: Options = {},
  change: (node: string, result: ReferenceResult | undefined) => ReferenceResult | undefined = (_node, result) =>
    result,
): MachineSetDetails {
  const objects = objectsOf(which, options.change);
  const source = readsOf(objects, options);
  const index = indexTree(source.clusters, source.objects);
  const cluster = named(objects, "Cluster").metadata;
  const outcome = buildTree(index, cluster.namespace ?? "", cluster.name);

  if (outcome.state !== "found") throw new Error(`No tree of ${cluster.name}: ${outcome.state}`);

  const memo = new StatusMemo();
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const id = addressOf(CORE, "MachineSet", setIn(objects, which[1]).metadata.name);
  const node = outcome.tree.nodes.get(id) as ObjectNode;
  const status = statuses.get(id);

  if (status === undefined) throw new Error("The MachineSet has no status in the tree");

  const { machineSet } = nodeDetailsOf(outcome.tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
    statusOf: (each) => statuses.get(each),
  });

  if (machineSet === undefined) throw new Error("The node has no MachineSet");

  const { set } = machineSet.row;

  return machineSetDetailsOf({
    index: index.context,
    row: { ...machineSet.row, owner: machineSetOwnerOf(index.context, set, set.metadata.namespace ?? "") },
    now: CAPTURE,
    memo,
    kinds: source.objects.tree?.providers,
    statusOf: (each) => change(each, machineSet.statusOf(each)),
  });
}

function annotate(object: Writable, key: string, value: string | undefined): void {
  const { [key]: _, ...rest } = object.metadata.annotations ?? {};

  object.metadata.annotations = value === undefined ? rest : { ...rest, [key]: value };
}

function label(object: Writable, value: string | undefined): void {
  const { [LABEL]: _, ...rest } = object.metadata.labels ?? {};

  object.metadata.labels = value === undefined ? rest : { ...rest, [LABEL]: value };
}

const labelled =
  (value: string | undefined): Change =>
  (set) =>
    label(set, value);

// The MachineSet as an object of another kind, or of another group, controls it.
const controlledBy =
  (apiVersion: string, kind: string, name: string): Change =>
  (set) => {
    set.metadata.ownerReferences = [{ apiVersion, kind, name, controller: true }];
  };

// The reads with no MachineDeployment for the view, each with its state and the words that say why.
const NOT_READ: readonly (readonly [state: string, options: Options, why: string])[] = [
  ["pending", { pending: [DEPLOYMENT] }, "The MachineDeployments of this namespace are still loading."],
  [
    "held",
    { failures: { [DEPLOYMENT]: [FORBIDDEN] } },
    "The MachineDeployments of this namespace could not be read, and are held back until a load of them ends well.",
  ],
  [
    "not-read",
    { filter: ["elsewhere"], namespaces: ["elsewhere"] },
    `The MachineDeployments of the namespace ${NAMESPACE} are not read: it is not selected in the namespace filter.`,
  ],
  [
    "not-found",
    { change: (_set, objects) => void objects.splice(objects.indexOf(named(objects, "MachineDeployment")), 1) },
    `No MachineDeployment named ${OWNER} in the namespace ${NAMESPACE}, which was read.`,
  ],
];

// Every MachineSet of the fixtures, checked against the files of its set: the MachineDeployment that controls it, its
// revision with its word, the available of the desired, the version and the health of its Machines, as the conditions of
// those Machines are; and what its remediation says, the bound and which of the sentences.
type Expected = readonly [state: string, name: string, owner: string, line: string, remediation: string];

const ONE = "1 Machine: 1 Healthy";
const TWO = "2 Machines: 2 Healthy";
const CURRENT = "No bound, current";
const OLD_ONE = "no row, old";
const ONE_CURRENT = "at most 1 remediation at once, current";

const EXPECTED: readonly Expected[] = [
  ["bootstrap-content", "md-0-x6v2r", "md-0", "1 Current | 0/1 | v1.37.0 | 1 Machine: 1 Unhealthy", CURRENT],
  ["deleting", "md-0-8dcql-vp49h", "md-0-8dcql", "1 Current | 0/2 | v1.37.0 | 1 Machine: 1 with no health", CURRENT],
  [
    "health-check-states",
    "workers",
    "Stand-alone",
    "N/A | 5/11 | v1.37.0 | 11 Machines: 4 Unhealthy, 1 Unknown, 5 Healthy, 1 with no health",
    "No bound, stand-alone",
  ],
  ["healthy", "md-0-m9x7h-m5gtb", "md-0-m9x7h", `1 Current | 2/2 | v1.37.0 | ${TWO}`, CURRENT],
  ["kamaji-healthy", "md-0-7gpjd", "md-0", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["kamaji-not-ready", "md-0-jnlth", "md-0", "1 Current | 0/1 | v1.36.4 | 1 Machine: 1 Unknown (1 stale)", CURRENT],
  ["kamaji-paused", "md-0-tdm64", "md-0", `1 Current | 1/1 | v1.36.4 | ${ONE} (1 stale)`, CURRENT],
  ["kamaji-scaling", "md-0-4lkln", "md-0", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["kamaji-sleeping", "md-0-w82mz", "md-0", "1 Current | 0/1 | v1.36.4 | 1 Machine: 1 Unknown (1 stale)", CURRENT],
  ["kamaji-upgrading", "md-0-s75j7", "md-0", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["kamaji-version-refused", "md-0-nmk5k", "md-0", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  [
    "machine-states",
    "md-0-h6t4w-n8vkb",
    "md-0-h6t4w",
    "1 Current | 1/2 | v1.37.0 | 3 Machines: 1 Unhealthy, 1 Healthy, 1 with no health",
    CURRENT,
  ],
  [
    "machine-without-node",
    "freelens-capi-without-node-md-0-glbqj-j9nhm",
    "freelens-capi-without-node-md-0-glbqj",
    `1 Current | 1/1 | v1.37.0 | ${ONE}`,
    CURRENT,
  ],
  [
    "machine-without-node",
    "freelens-capi-without-node-without-node",
    "Stand-alone",
    "N/A | 0/1 | v1.37.0 | 1 Machine: 1 Unknown",
    "No bound, stand-alone",
  ],
  ["no-status", "set", "Stand-alone", "N/A | N/A/1 | v1.37.0 | none", "No bound, stand-alone"],
  ["paused", "md-0-vzf8f-62l5g", "md-0-vzf8f", `1 Current | 1/1 | v1.37.0 | ${ONE} (1 stale)`, CURRENT],
  ["provisioning", "md-0-5cs96-hbvpm", "md-0-5cs96", "1 Current | 0/1 | v1.37.0 | 1 Machine: 1 Unhealthy", CURRENT],
  [
    "remediation",
    "md-0-qrjs5-t4crs",
    "md-0-qrjs5",
    "1 Current | 0/2 | v1.37.0 | 2 Machines: 1 Unhealthy, 1 with no health",
    ONE_CURRENT,
  ],
  ["rolling-out", "md-0-t96dp-k525t", "md-0-t96dp", "2 Current | 0/1 | v1.37.0 | 1 Machine: 1 Unhealthy", CURRENT],
  ["rolling-out", "md-0-t96dp-xkg62", "md-0-t96dp", `1 Old | 2/2 | v1.37.0 | ${TWO}`, OLD_ONE],
  ["rollout-states", "on-delete-9tgkt", "on-delete", "2 Current | 0/0 | v1.37.0 | none", CURRENT],
  ["rollout-states", "on-delete-wrd8d", "on-delete", `1 Old | 2/2 | v1.37.0 | ${TWO}`, OLD_ONE],
  ["rollout-states", "paused-jvgt4", "paused", `1 Old | 1/1 | v1.37.0 | ${ONE}`, OLD_ONE],
  [
    "rollout-states",
    "percentages-6zn7d",
    "percentages",
    `1 Current | 2/2 | v1.37.0 | ${TWO}`,
    "at most 20% remediations at once, of the desired Machines of its MachineDeployment, current",
  ],
  [
    "scaling-down",
    "md-0-97cl7-8p6v4",
    "md-0-97cl7",
    "1 Current | 1/1 | v1.37.0 | 2 Machines: 1 Healthy, 1 with no health",
    CURRENT,
  ],
  [
    "scaling-up",
    "md-0-474jl-xnzdc",
    "md-0-474jl",
    "1 Current | 1/2 | v1.37.0 | 2 Machines: 1 Unhealthy, 1 Healthy",
    CURRENT,
  ],
  ["scaling-up-held", "md-0-fn7vm-v7kvn", "md-0-fn7vm", `1 Current | 1/2 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-deferred", "md-0-t5lqx-gw8nd", "md-0-t5lqx", `2 Current | 1/1 | v1.37.0 | ${ONE}`, CURRENT],
  ["topology-deferred", "md-1-h4dxw-z6rqk", "md-1-h4dxw", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-deferred", "md-2-r9gpz-l7csb", "md-2-r9gpz", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-failed", "md-0-8f9bq-p6hf4", "md-0-8f9bq", `1 Current | 1/1 | v1.37.0 | ${ONE}`, CURRENT],
  ["topology-hook-blocked", "md-0-5z68p-lg7kt", "md-0-5z68p", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-pending", "md-0-j8xwd-r5vcl", "md-0-j8xwd", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-pending", "md-1-q2lpv-n7dbj", "md-1-q2lpv", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-pending", "md-2-v5nqr-m8jxc", "md-2-v5nqr", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-pending", "md-3-d9krs-h5qgt", "md-3-d9krs", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-pending", "md-4-t4zdj-k9lhb", "md-4-t4zdj", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["topology-shared-class", "md-0-p7cvg-d9qtx", "md-0-p7cvg", `1 Current | 1/1 | v1.37.0 | ${ONE}`, ONE_CURRENT],
  ["topology-states", "md-0-rz8kw-5xcjq", "md-0-rz8kw", `1 Old | 1/1 | v1.35.2 | ${ONE}`, OLD_ONE],
  [
    "topology-states",
    "md-0-rz8kw-tv2md",
    "md-0-rz8kw",
    "2 Current | 0/1 | v1.36.4 | 1 Machine: 1 Unhealthy",
    ONE_CURRENT,
  ],
  [
    "topology-states",
    "md-1-jd5hr-c8wtn",
    "md-1-jd5hr",
    `1 Current | 1/1 | v1.35.2 | ${ONE}`,
    "at most 20% remediations at once, of the desired Machines of its MachineDeployment, current",
  ],
  ["upgrading", "md-0-82krw-g5cdv", "md-0-82krw", `1 Current | 1/1 | v1.36.4 | ${ONE}`, CURRENT],
  ["without-topology", "md-0-rpwxk", "md-0", `1 Current | 2/2 | v1.37.0 | ${TWO}`, CURRENT],
];

const countsOf = ({ machines }: MachineSetDetails) => (machines.state === "counted" ? machines.counts : machines.state);

// The remediation in one line: its bound, and which of the sentences, whole, follows it.
function remediationOf({ place, remediation }: MachineSetDetails): string {
  if (remediation.state !== "known") return remediation.state;

  const { bound, who } = remediation;
  const deployment = `the MachineDeployment ${place.machineDeployment.cell.text}`;
  const which = [
    [`It is the current MachineSet of ${deployment}, and so it remediates.`, "current"],
    [`It is not the current MachineSet of ${deployment}, and so it remediates none.`, "old"],
    ["It is stand-alone: it remediates with no bound.", "stand-alone"],
  ].find(([sentence]) => who === sentence);

  return `${bound ?? "no row"}, ${which?.[1] ?? who}`;
}

const MACHINE_SETS = STATES.flatMap((state) =>
  ofKind<{ metadata: { name: string } }>(fixtureSet(state), "MachineSet").map(
    ({ metadata: { name } }): readonly [string, string] => [state, name],
  ),
);

describe("the details of every MachineSet of the fixtures", () => {
  it("hold its MachineDeployment, its revision, its counters, its Machines and its remediation", () => {
    const given = MACHINE_SETS.map(([state, name]) => {
      const details = onPage([state, name]);
      const short = (text: string) => text.replace(`freelens-capi-${state}-`, "");
      const count = (label: string) =>
        details.replicas.counters.find((each) => each.label === label)?.text.replace(/( Machines?|, not .*)$/, "");

      return [
        state,
        short(name),
        short(details.place.machineDeployment.cell.text),
        `${details.place.revision.text} | ${count("Available")}/${count("Desired")} | ${details.versions.wanted.text} | ${countsOf(details)}`,
        remediationOf(details),
      ];
    });

    expect(given).toEqual(EXPECTED);
  });

  it("read in the tree as on the page", () => {
    for (const which of MACHINE_SETS) expect(inTree(which), which[1]).toEqual(onPage(which));
  });
});

describe("Status (The details; fact 7)", () => {
  it("nests under Scaling up its message, with the preflight checks, and has no Available and no phase", () => {
    const { status } = onPage(["scaling-up-held"]);
    const texts = status.activities
      .find(({ name }) => name === "Scaling up")
      ?.lines?.flatMap((line) => [line.text, ...line.children.map(({ text }) => text)]);

    expect(texts).toHaveLength(4);
    expect(texts?.[0]).toBe("Scaling up from 1 to 2 replicas is blocked because:");
    expect(texts?.[1]).toContain('"ControlPlaneIsStable" preflight check failed');
    expect(status.restsOn.text).toBe("1 of 2 Machines available");
    expect(status.summary).toBeUndefined();
    expect(status.phase).toBeUndefined();
  });

  it("holds the deprecated failure fields when the project wrote them, and none otherwise", () => {
    const failed: Change = (set) => {
      set.status.deprecated = { v1beta1: { failureReason: "InvalidConfiguration", failureMessage: "no template" } };
    };

    expect(onPage(HEALTHY, { change: failed }).status.failure).toEqual({
      reason: "InvalidConfiguration",
      message: "no template",
    });
    expect(onPage(HEALTHY).status.failure).toBeUndefined();
  });

  it("says of one that is deleting its stage, with every section still there", () => {
    const details = onPage(["deleting"]);

    expect(details.status.activities.map(({ name }) => name)).toEqual(["Deleting"]);
    expect(details.place.machineDeployment.owner.state).toBe("given");
    expect(countsOf(details)).toBe("1 Machine: 1 with no health");
    expect(details.conditions).toBeDefined();
    expect(
      onPage(HEALTHY, {
        change: (set) => {
          set.metadata.deletionTimestamp = at(-60);
        },
      }).remediation.state,
    ).toBe("known");
  });
});

describe("Place (The details; P4, P7)", () => {
  it("holds the Cluster, the MachineDeployment that controls it, the topology, the selector and the revision", () => {
    const { place } = onPage(HEALTHY);

    expect(place.cluster).toMatchObject({ namespace: NAMESPACE, name: NAMESPACE, messages: [], permission: undefined });
    expect(place.machineDeployment).toMatchObject({
      owner: { state: "given", name: OWNER },
      cell: { text: OWNER, link: true, tooltip: [OWNER] },
      messages: [],
      permission: undefined,
    });
    expect(place.topology).toEqual({ text: "md-0, managed by the topology of its Cluster", tooltip: undefined });
    expect(place.selector).toContain(`cluster.x-k8s.io/cluster-name=${NAMESPACE}`);
    expect(place.revision).toMatchObject({ text: "1 Current", word: "Current" });
    expect(onPage(["without-topology"]).place.topology.text).toBe("Not managed by a topology");
    expect(onPage(NO_OWNER).place.selector).toBeUndefined();
  });

  it("says Stand-alone with why no MachineDeployment controls it", () => {
    const placeOf = (which: Which, options: Options = {}) => onPage(which, options).place.machineDeployment;
    const alone = (tooltip: readonly string[]) => ({
      owner: { state: "stand-alone" },
      cell: { text: "Stand-alone", link: false, tooltip },
      messages: [],
      permission: undefined,
    });

    expect(placeOf(OF_CLUSTER)).toMatchObject(alone(["No MachineDeployment controls it: its Cluster owns it."]));
    expect(placeOf(NO_OWNER)).toMatchObject(alone(["No MachineDeployment controls it: it has no owner yet."]));
    expect(placeOf(HEALTHY, { change: controlledBy("example.com/v1", "Fleet", "one") })).toMatchObject(
      alone([
        "No MachineDeployment controls it: Fleet one of example.com does.",
        `Its label ${LABEL} names the MachineDeployment ${OWNER}, which has not adopted it.`,
      ]),
    );
    // Nothing of a refusal for one that no MachineDeployment controls: the row reads none.
    expect(placeOf(NO_OWNER, { failures: { [DEPLOYMENT]: [FORBIDDEN] } })).toMatchObject({
      messages: [],
      permission: undefined,
    });
  });

  it.each(NOT_READ)(
    "names a MachineDeployment that is %s, with why, and no word after the revision",
    (state, options, why) => {
      const { machineDeployment, revision } = onPage(HEALTHY, options).place;

      expect(machineDeployment).toEqual({
        owner: { state, name: OWNER },
        cell: { text: OWNER, link: false, tooltip: [OWNER, why], sort: OWNER },
        messages: state === "held" ? [FORBIDDEN.message] : [],
        permission: state === "held" ? PERMISSION : undefined,
      });
      expect(revision).toMatchObject({ text: "1", word: undefined, tooltip: [why] });
    },
  );

  it("says no permission for a read of the MachineDeployments that failed with no refusal", () => {
    const { machineDeployment } = onPage(HEALTHY, {
      failures: { [DEPLOYMENT]: [{ refused: false, message: "timeout" }] },
    }).place;

    expect(machineDeployment).toMatchObject({ messages: ["timeout"], permission: undefined });
  });

  it.each([
    ["3", "3", "3 Current", ["Its MachineDeployment is at this revision."]],
    ["3", "4", "3 Old", ["Its MachineDeployment is at revision 4."]],
    [undefined, "4", "N/A Old", ["not written yet", "Its MachineDeployment is at revision 4."]],
    [
      "3",
      undefined,
      "3 Old",
      ["Its MachineDeployment carries no revision, so this MachineSet is not the current one."],
    ],
    [
      undefined,
      undefined,
      "N/A Current",
      ["not written yet, neither here nor on its MachineDeployment: the project takes the two for equal."],
    ],
  ])("holds the revision in the cases of P4: %s, its MachineDeployment %s", (own, its, text, tooltip) => {
    const { revision } = onPage(HEALTHY, {
      change: (set, objects) => {
        annotate(set, REVISION, own);
        annotate(named(objects, "MachineDeployment"), REVISION, its);
      },
    }).place;

    expect(revision).toMatchObject({ text, tooltip });
  });
});

describe("Replicas and Versions (The details; P3, P8)", () => {
  it("hold every counter in Machines, each with what the project counts in it", () => {
    expect(onPage(["scaling-down"]).replicas.counters).toEqual([
      {
        label: "Desired",
        text: "1 Machine",
        pending: false,
        tooltip: ["The Machines that this MachineSet is asked."],
      },
      {
        label: "Current",
        text: "2 Machines",
        pending: false,
        tooltip: ["The Machines that it controls, those that are deleting among them."],
      },
      { label: "Ready", text: "1 Machine", pending: false, tooltip: ["Its Machines whose Ready is True."] },
      { label: "Available", text: "1 Machine", pending: false, tooltip: ["Its Machines whose Available is True."] },
      { label: "Up to date", text: "2 Machines", pending: false, tooltip: ["Its Machines whose UpToDate is True."] },
    ]);
  });

  it("hold the version wanted and those reported, none written yet for one with no status", () => {
    expect(onPage(["topology-states", "-5xcjq"]).versions).toMatchObject({
      wanted: { text: "v1.35.2" },
      reported: [{ text: "v1.35.2: 1 Machine" }],
    });
    expect(onPage(NO_OWNER).versions).toMatchObject({ reported: [], noneWhy: "not written yet" });
  });

  // The controller writes the annotations of a MachineDeployment on its MachineSets as a copy (fact 5).
  const bounded: Change = (set) => {
    annotate(set, MIN, "1");
    annotate(set, MAX, "5");
  };

  it("say that its MachineDeployment sets the desired, with no bounds of the autoscaler though it carries them", () => {
    expect(onPage(HEALTHY, { change: bounded }).replicas.setBy).toMatchObject({
      answers: [{ text: "set by its MachineDeployment", tooltip: [], target: "controller" }],
      bounds: undefined,
    });
  });

  it.each(NOT_READ)(
    "say the same of a MachineDeployment that is %s, from the reference alone, with why",
    (_state, options, why) => {
      const { setBy } = onPage(HEALTHY, {
        ...options,
        change: (set, objects) => {
          bounded(set, objects);
          options.change?.(set, objects);
        },
      }).replicas;

      expect(setBy).toMatchObject({
        answers: [{ text: "set by its MachineDeployment", tooltip: [why], target: "controller" }],
        tooltip: [why],
        bounds: undefined,
      });
    },
  );

  it("say nothing after the number of a stand-alone one but its own bounds", () => {
    expect(onPage(NO_OWNER).replicas.setBy).toMatchObject({ answers: [], tooltip: [], bounds: undefined });
    expect(onPage(OF_CLUSTER, { change: bounded }).replicas.setBy).toMatchObject({
      answers: [],
      tooltip: [],
      bounds: { text: "Autoscaler bounds: 1 to 5" },
    });
  });
});

describe("Machines (The details; P10)", () => {
  it("are those that it controls by the owner references, never by a label", () => {
    const adopted: Change = (_set, objects) => {
      const [first] = objects.filter(
        ({ kind, metadata }) => kind === "Machine" && metadata.ownerReferences?.some(({ name }) => name === NAME),
      );

      // It keeps every label of the MachineSet, with another controller.
      first.metadata.ownerReferences = [
        { apiVersion: `${CORE}/v1beta2`, kind: "MachineSet", name: "another", controller: true },
      ];
    };

    expect(countsOf(onPage(HEALTHY))).toBe("2 Machines: 2 Healthy");
    expect(countsOf(onPage(HEALTHY, { change: adopted }))).toBe("1 Machine: 1 Healthy");
    expect(onPage(NO_OWNER).machines).toEqual({ state: "none" });
  });

  it("take in the tree the results of their nodes", () => {
    const details = inTree(HEALTHY, {}, (node, result) =>
      node.startsWith(`${CORE}/Machine/`) && result !== undefined
        ? {
            ...result,
            status: { ...result.status, health: { health: "Unhealthy", restsOn: { form: "none" }, issues: [] } },
          }
        : result,
    );

    expect(countsOf(details)).toBe("2 Machines: 2 Unhealthy");
  });

  it("wait, or say that they are not read, with the answer of the cluster and the permission", () => {
    expect(onPage(HEALTHY, { pending: [MACHINE] }).machines).toEqual({ state: "pending" });
    expect(onPage(HEALTHY, { failures: { [MACHINE]: [FORBIDDEN] } }).machines).toEqual({
      state: "not-read",
      why: "Not read. Its kind could not be read in the namespace of the Cluster.",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on machines of cluster.x-k8s.io",
    });
  });
});

describe("Template (The details, 7; P11, P12)", () => {
  const GROUP = "bootstrap.cluster.x-k8s.io";
  const TEMPLATE = "freelens-capi-healthy-md-0-2wh2v";
  const EXAMPLE = `${GROUP}/ExampleConfigTemplate`;
  const example: Change = (set, objects) => {
    set.spec.template.spec.bootstrap.configRef = { apiGroup: GROUP, kind: "ExampleConfigTemplate", name: "example" };
    objects.push({
      apiVersion: `${GROUP}/v1beta2`,
      kind: "ExampleConfigTemplate",
      metadata: { name: "example", namespace: NAMESPACE, selfLink: "/apis/example" } as Writable["metadata"],
      spec: {},
    });
  };

  it("is written by the MachineDeployment that controls it, read or not", () => {
    expect(onPage(HEALTHY).template.writtenBy).toMatchObject({ state: "given", name: OWNER });
    expect(onPage(HEALTHY, { failures: { [DEPLOYMENT]: [FORBIDDEN] } }).template.writtenBy).toEqual({
      state: "held",
      name: OWNER,
    });
  });

  it("is written by nobody on a stand-alone one, one that an object of another kind controls among them", () => {
    expect(onPage(OF_CLUSTER).template.writtenBy).toBeUndefined();
    expect(onPage(NO_OWNER).template.writtenBy).toBeUndefined();
    // Whatever its label names.
    expect(
      onPage(HEALTHY, { change: controlledBy("example.com/v1", "Fleet", "one") }).template.writtenBy,
    ).toBeUndefined();
  });

  it("names a KubeadmConfigTemplate as its node in the tree, as text while the view does not know the Cluster", () => {
    const opens = "It opens in the tree of its Cluster, which the view does not know.";
    const cluster = (options: Options = {}) => {
      const { bootstrap } = onPage(HEALTHY, options).template;

      return bootstrap?.form === "node" ? bootstrap.cluster : undefined;
    };

    expect(onPage(HEALTHY).template.bootstrap).toMatchObject({
      form: "node",
      node: `${GROUP}/KubeadmConfigTemplate/${TEMPLATE}`,
    });
    expect(cluster()).toEqual({ state: "known" });
    expect(cluster({ pending: [CLUSTER] })).toEqual({ state: "pending" });
    expect(cluster({ failures: { [CLUSTER]: [FORBIDDEN] } })).toEqual({
      state: "unknown",
      why: expect.stringContaining(opens),
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
    expect(
      cluster({
        change: (set) => {
          set.spec.clusterName = "gone";
        },
      }),
    ).toMatchObject({
      state: "unknown",
      why: `${opens} No Cluster named gone in the namespace ${NAMESPACE}, which was read.`,
    });
  });

  it("holds the templates of a provider with their links when the view read them, and why when it did not", () => {
    expect(onPage(HEALTHY).template.infrastructure).toMatchObject({
      form: "object",
      kind: "DevMachineTemplate",
      name: "freelens-capi-healthy-md-0-xp9c7",
      read: { state: "found" },
    });
    expect(onPage(HEALTHY, { change: example }).template.bootstrap).toMatchObject({
      form: "object",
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

  it("names the data Secret in the place of the reference, the names of the Machines and the deletion order", () => {
    const { template } = onPage(HEALTHY, {
      change: (set) => {
        set.spec.template.spec.bootstrap = { dataSecretName: "mine" };
        set.spec.machineNaming = { template: "{{ .machineSet.name }}-{{ .random }}" };
        set.spec.deletion = { order: "Newest" };
      },
    });

    expect(template).toMatchObject({
      bootstrap: undefined,
      dataSecretName: "mine",
      machineNames: "{{ .machineSet.name }}-{{ .random }}",
      deletionOrder: "Newest",
    });
    expect(onPage(NO_OWNER).template).toMatchObject({ machineNames: undefined, deletionOrder: undefined });
  });

  it("gives the module the fields of its own template", () => {
    const rows = templateRows(
      "MachineSet",
      onPage(["topology-shared-class"]).template.fields,
      (milliseconds) => `${milliseconds / 1000}s`,
    );

    expect(rows.find(({ id }) => id === "failure-domain")?.values).toEqual([{ text: "fd6" }]);
  });
});

describe("Remediation, by the label of the MachineSet (The details; fact 8)", () => {
  const known = (bound: string | undefined, who: string) => ({ state: "known", bound, who });
  const rolling = "freelens-capi-rolling-out-md-0-t96dp";
  const bounded =
    (maxInFlight: unknown): Change =>
    (_set, objects) => {
      named(objects, "MachineDeployment").spec.remediation = { maxInFlight };
    };

  it("says whether it is the current one of the MachineDeployment that the label names, with the bound of that one", () => {
    expect(onPage(NEW, { change: bounded(2) }).remediation).toEqual(
      known(
        "at most 2 remediations at once",
        `It is the current MachineSet of the MachineDeployment ${rolling}, and so it remediates.`,
      ),
    );
    // An old one remediates none, so it has no bound, whatever that of its MachineDeployment.
    expect(onPage(OLD, { change: bounded(2) }).remediation).toEqual(
      known(
        undefined,
        `It is not the current MachineSet of the MachineDeployment ${rolling}, and so it remediates none.`,
      ),
    );
  });

  it("holds a percentage of the desired Machines of its MachineDeployment, 0, and no bound while unset", () => {
    const bound = (which: Which, options: Options = {}) => {
      const { remediation } = onPage(which, options);

      return remediation.state === "known" ? remediation.bound : remediation.state;
    };

    expect(bound(PERCENTAGES)).toBe(
      "at most 20% remediations at once, of the desired Machines of its MachineDeployment",
    );
    expect(bound(HEALTHY, { change: bounded(0) })).toBe("at most 0 remediations at once");
    expect(bound(HEALTHY)).toBe("No bound");
  });

  it("follows the label and never the owner references", () => {
    // The label names a MachineDeployment that the view read, and nothing controls the MachineSet.
    const orphan = onPage(HEALTHY, {
      change: (set) => {
        set.metadata.ownerReferences = [];
      },
    });

    expect(orphan.place.machineDeployment.owner.state).toBe("stand-alone");
    expect(orphan.remediation).toEqual(
      known("No bound", `It is the current MachineSet of the MachineDeployment ${OWNER}, and so it remediates.`),
    );
    // A MachineDeployment controls it, and the label names none that the view read, or is not there.
    expect(onPage(HEALTHY, { change: labelled("gone") }).remediation).toEqual(
      known(
        "No bound",
        `Its label ${LABEL} names the MachineDeployment gone, which is not in its namespace: it remediates with no bound.`,
      ),
    );
    expect(onPage(HEALTHY, { change: labelled(undefined) }).remediation).toEqual(
      known("No bound", "It is stand-alone: it remediates with no bound."),
    );
  });

  it("takes a MachineDeployment of that name in another namespace for none", () => {
    const { remediation } = onPage(HEALTHY, {
      change: (_set, objects) => {
        named(objects, "MachineDeployment").metadata.namespace = "elsewhere";
      },
    });

    expect(remediation).toMatchObject({ bound: "No bound", who: expect.stringContaining("not in its namespace") });
  });

  it("says that a stand-alone one remediates with no bound, whatever the read of the MachineDeployments", () => {
    const alone = known("No bound", "It is stand-alone: it remediates with no bound.");

    expect(onPage(OF_CLUSTER).remediation).toEqual(alone);
    expect(onPage(NO_OWNER, { failures: { [DEPLOYMENT]: [FORBIDDEN] } }).remediation).toEqual(alone);
  });

  it("says that a label with no name stops its controller, which remediates none, with no bound row", () => {
    expect(onPage(HEALTHY, { change: labelled("") }).remediation).toEqual(
      known(
        undefined,
        `Its label ${LABEL} names no MachineDeployment: its controller stops there, and remediates none.`,
      ),
    );
  });

  it("waits for the MachineDeployments, and says that they are not read, and neither of the two", () => {
    const [[, pending], [, held, heldWhy], [, outside, outsideWhy]] = NOT_READ;
    const notServed = "This cluster serves no MachineDeployment at cluster.x-k8s.io/v1beta2.";

    expect(onPage(HEALTHY, pending).remediation).toEqual({ state: "pending" });
    expect(onPage(HEALTHY, held).remediation).toEqual({
      state: "not-read",
      why: `Not read. ${heldWhy}`,
      messages: [FORBIDDEN.message],
      permission: PERMISSION,
    });
    for (const [options, why] of [
      [outside, outsideWhy],
      [{ notServed: [DEPLOYMENT] }, notServed],
    ] as const) {
      expect(onPage(HEALTHY, options).remediation).toEqual({
        state: "not-read",
        why: `Not read. ${why}`,
        messages: [],
        permission: undefined,
      });
    }
  });
});

describe("Conditions (The details)", () => {
  it("are those of the model, and none for an object with no status", () => {
    expect(onPage(HEALTHY).conditions?.map(({ condition }) => condition.type)).toContain("MachinesReady");
    expect(onPage(NO_OWNER).conditions).toBeUndefined();
  });
});

describe("a name in a message, on the page of the MachineSets and in the panel (P11)", () => {
  it("is the MachineDeployment that the view read in the namespace of the object, and text otherwise", () => {
    const deployments = [named(objectsOf(HEALTHY), "MachineDeployment")] as unknown as KubeObjectData[];
    const target = (kind: string, name: string, namespace = NAMESPACE) =>
      setSubjectTarget(deployments, namespace, kind, name);

    expect(target("MachineDeployment", OWNER)).toEqual({
      form: "machine-deployment",
      namespace: NAMESPACE,
      name: OWNER,
    });
    expect(target("MachineDeployment", "absent")).toEqual({ form: "text" });
    expect(target("MachineDeployment", OWNER, "elsewhere")).toEqual({ form: "text" });
    expect(target("MachineSet", OWNER)).toEqual({ form: "text" });
  });
});
