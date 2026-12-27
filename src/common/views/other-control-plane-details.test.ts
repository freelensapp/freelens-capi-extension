import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { controlPlaneRowOf, indexContext, listedControlPlanesOf, StatusMemo } from "./context";
import { controlPlaneStatusSection, nodeDetailsOf } from "./node-details";
import { otherControlPlaneDetailsOf } from "./other-control-plane-details";
import { isKubeadmControlPlane } from "./references";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { ObjectNode } from "./cluster-tree";
import type { ControlPlaneDetailsInput } from "./control-plane-details";
import type { OtherControlPlaneDetails } from "./other-control-plane-details";
import type { ObjectReferenceView } from "./reference-sections";
import type { ResolvedReference } from "./references";

// The cases of SPEC-0011, "Tests", "Unit", for the details of a control plane of another provider (P14): the sections
// Status, Place, Replicas, Versions, Contract, Machines and Conditions, from those of the fixtures of SPEC-0002, found by
// the reference of their Cluster, and from copies of them for the states that no fixture holds, which each case writes:
// no set has one with `spec.machineTemplate`, at the contract `v1beta1` or with no replicas. The same reads give the
// details of the page and those of its node in the tree.

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    labels?: Record<string, string>;
    creationTimestamp?: string;
    deletionTimestamp?: string;
    resourceVersion?: string;
    selfLink?: string;
    ownerReferences?: { apiVersion: string; kind: string; name: string; uid?: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

type Change = (controlPlane: Writable, objects: Writable[]) => void;

const CLUSTER = "cluster.x-k8s.io/Cluster";
const MACHINE = "cluster.x-k8s.io/Machine";
const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
const TEMPLATE = `${INFRASTRUCTURE}/DevMachineTemplate`;
const GROUP = "controlplane.cluster.x-k8s.io";
const KAMAJI = `${GROUP}/KamajiControlPlane`;
const NAME = "freelens-capi-kamaji-healthy";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const OWNED = "topology.cluster.x-k8s.io/owned";
const NO_ACTIVITIES =
  "This control plane has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.";

const V1BETA1: TreeSourceOptions = {
  resolutions: {
    [KAMAJI]: { ...resolved(KAMAJI, "control-plane-kamaji"), contract: "v1beta1" } as ResolvedReference,
  },
};

// The Cluster of a set whose control plane is of another provider, by its reference.
function clusterOf(objects: readonly Writable[]): Writable | undefined {
  return objects.find(({ kind, spec }) => {
    const reference = kind === "Cluster" ? spec.controlPlaneRef : undefined;

    return reference !== undefined && !isKubeadmControlPlane(reference.apiGroup, reference.kind);
  });
}

function planeOf(objects: readonly Writable[]): Writable {
  const reference = clusterOf(objects)?.spec.controlPlaneRef;
  const found = objects.find(({ kind, metadata }) => kind === reference?.kind && metadata.name === reference.name);

  if (found === undefined) throw new Error("No control plane of another provider in the set");
  return found;
}

const WITH_ONE = STATES.filter((state) => clusterOf(fixtureSet(state) as unknown as Writable[]) !== undefined);

function setOf(state: string, change: Change = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  change(planeOf(objects), objects);
  return objects;
}

// The tree is that of the Cluster of the fixture, which a case may leave naming another control plane.
function sourceOf(objects: readonly Writable[], options: TreeSourceOptions) {
  const { namespace = "", name } = (clusterOf(objects) as Writable).metadata;

  return treeSourceOf(objects as unknown as KubeObjectData[], {
    providers: READ_NO_DEPLOYMENT,
    cluster: { namespace, name },
    ...options,
  });
}

function pageInput(objects: readonly Writable[], options: TreeSourceOptions = {}): ControlPlaneDetailsInput {
  const source = sourceOf(objects, options);
  const index = indexContext({ ...source.objects, clusters: source.clusters });
  const listed = listedControlPlanesOf(index).find(({ group, kind }) => !isKubeadmControlPlane(group, kind));

  if (listed === undefined) throw new Error("No control plane of another provider is listed");

  const memo = new StatusMemo();

  return {
    index,
    row: controlPlaneRowOf(index, listed, CAPTURE, memo),
    kinds: source.objects.tree?.providers,
    now: CAPTURE,
    memo,
  };
}

const onPage = (objects: readonly Writable[], options?: TreeSourceOptions): OtherControlPlaneDetails =>
  otherControlPlaneDetailsOf(pageInput(objects, options));

// The details of its node in the tree of its Cluster.
function inTree(objects: readonly Writable[], options: TreeSourceOptions = {}): OtherControlPlaneDetails {
  const source = sourceOf(objects, options);
  const index = indexTree(source.clusters, source.objects);
  const { namespace = "", name } = (clusterOf(objects) as Writable).metadata;
  const outcome = buildTree(index, namespace, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${name}: ${outcome.state}`);

  const memo = new StatusMemo();
  const plane = planeOf(objects);
  const id = addressOf(plane.apiVersion.split("/")[0], plane.kind, plane.metadata.name);
  const node = outcome.tree.nodes.get(id) as ObjectNode;
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const status = statuses.get(id);

  if (status === undefined) throw new Error("The control plane has no status in the tree");

  const { controlPlane } = nodeDetailsOf(outcome.tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
    statusOf: (each) => statuses.get(each),
  });

  if (controlPlane === undefined) throw new Error("The node has no control plane");
  return otherControlPlaneDetailsOf({
    index: index.context,
    row: controlPlane.row,
    kinds: source.objects.tree?.providers,
    now: CAPTURE,
    memo,
    statusOf: controlPlane.statusOf,
  });
}

const kamaji = (change?: Change, options?: TreeSourceOptions) => onPage(setOf("kamaji-healthy", change), options);

const countersOf = ({ replicas }: OtherControlPlaneDetails) =>
  replicas?.counters.map(({ label, text }) => `${label}: ${text}`);

describe("every control plane of another provider of the fixtures (P14)", () => {
  it("is found by the reference of its Cluster, in some of the sets", () => {
    expect(WITH_ONE.length).toBeGreaterThan(5);
  });

  it.each(WITH_ONE)("shows of the one of %s what its object says, alike on the page and in the tree", (state) => {
    const objects = setOf(state);
    const plane = planeOf(objects);
    const input = pageInput(objects);
    const details = otherControlPlaneDetailsOf(input);
    const [group] = plane.apiVersion.split("/");
    const { spec, status = {} } = plane;
    const word = (count: unknown) =>
      count === undefined ? "N/A, not written yet" : `${count} ${count === 1 ? "replica" : "replicas"}`;

    expect(details.object.metadata.name).toBe(plane.metadata.name);
    expect(details.status).toEqual(controlPlaneStatusSection(input.row));
    expect(details.place).toMatchObject({
      cluster: { namespace: plane.metadata.namespace, name: clusterOf(objects)?.metadata.name },
      kind: { kind: plane.kind, group },
      tenant: { state: "not-enabled" },
    });
    expect(countersOf(details)).toEqual([
      `Desired: ${word(spec.replicas)}`,
      `Current: ${word(status.replicas)}`,
      `Ready: ${word(status.readyReplicas)}`,
      `Available: ${word(status.availableReplicas)}`,
      `Up to date: ${word(status.upToDateReplicas)}`,
    ]);
    expect(details.versions.wanted.text).toBe(spec.version);
    expect(details.versions.reported.map(({ text, deprecated }) => [text, deprecated])).toEqual(
      status.version ? [[`${status.version} (status.version)`, true]] : [],
    );
    expect(details.contract).toEqual({
      initialized: expect.objectContaining({
        text: status.initialization?.controlPlaneInitialized === true ? "Yes" : "No",
      }),
      endpoint: spec.controlPlaneEndpoint?.host
        ? `${spec.controlPlaneEndpoint.host}:${spec.controlPlaneEndpoint.port}`
        : undefined,
      externallyManaged: status.externalManagedControlPlane === true,
    });
    // None of the fixtures has a `spec.machineTemplate`.
    expect(details.machines).toBeUndefined();
    expect(details.machinesRevision).toBe("");
    expect(details.conditions?.map(({ condition }) => condition.type).sort()).toEqual(
      status.conditions.map(({ type }: { type: string }) => type).sort(),
    );
    expect(inTree(objects)).toEqual(details);
  });

  it("says why no activity of it can be read, by the note of the model (SPEC-0028, P9)", () => {
    expect(kamaji().status.notes).toContain(NO_ACTIVITIES);
  });
});

describe("Status (P14, 2)", () => {
  it("rests on Ready while Available is not written", () => {
    const { status } = kamaji((plane) => {
      for (const condition of plane.status.conditions) if (condition.type === "Available") condition.type = "Ready";
    });

    expect(status.restsOn.text).toBe("Ready: True");
    expect(status.summary).toMatchObject({ type: "Ready", status: "True" });
  });

  it("has no health for one that is deleting, and none with no status", () => {
    const deleting = kamaji((plane) => {
      plane.metadata.deletionTimestamp = "2026-09-01T00:00:00Z";
    });
    const none = kamaji((plane) => {
      delete plane.status;
    });

    expect(deleting.status.health.none).toBe("deleting");
    expect(deleting.status.activities.map(({ name }) => name)).toEqual(["Deleting"]);
    expect(none.status.health.mark).toMatchObject({ word: "Unknown" });
    expect(none.conditions).toBeUndefined();
    expect(none.versions).toMatchObject({ reported: [], noneWhy: "not written yet" });
    expect(countersOf(none)?.slice(0, 2)).toEqual(["Desired: 1 replica", "Current: N/A, not written yet"]);
    expect(none.contract.initialized).toEqual({ text: "Unknown", tooltip: "Initialized: Unknown, no status yet" });
  });
});

describe("Place (P14, 3)", () => {
  it("names the Clusters that name it too, after the first by name (P2)", () => {
    const { place } = kamaji((_plane, objects) => {
      const second = structuredClone(clusterOf(objects)) as Writable;

      second.metadata.name = "a-first-cluster";
      objects.push(second);
    });

    expect(place.cluster.name).toBe("a-first-cluster");
    expect(place.others).toBe(`Other Clusters name this control plane too: ${NAME}.`);
  });

  // Over the reads of the page its Cluster names it always (P1); the details that stay open after a change, and those of
  // the tree, may hold one that no Cluster names.
  it("has the name in its label for one that no Cluster names, and none with no label", () => {
    const unnamed = (label: string | undefined) => {
      const input = pageInput(setOf("kamaji-healthy"));

      return otherControlPlaneDetailsOf({ ...input, row: { ...input.row, cluster: { state: "unnamed", label } } })
        .place;
    };

    expect(unnamed(NAME)).toMatchObject({ cluster: { name: NAME, read: "not-found" }, cell: { text: NAME } });
    expect(unnamed(NAME).cell.tooltip).toContain("The name freelens-capi-kamaji-healthy is that of its label");
    expect(unnamed(undefined)).toMatchObject({ cluster: { name: "" }, cell: { text: "N/A" } });
  });

  it("says whether a topology manages it", () => {
    const topology = (labels: Record<string, string>) =>
      kamaji((plane) => {
        plane.metadata.labels = labels;
      }).place.topology;

    expect(topology({ [OWNED]: "" })).toEqual({ text: "managed by the topology of its Cluster", tooltip: undefined });
    expect(topology({})).toEqual({ text: "Not managed by a topology", tooltip: undefined });
  });

  it("links to its details of the host by its own selfLink, and to nothing without one", () => {
    const linked = kamaji((plane) => {
      plane.metadata.selfLink = "/apis/x/kamajicontrolplanes/a";
    });

    expect(linked.place.host).toEqual({
      text: `KamajiControlPlane ${NAME}`,
      selfLink: "/apis/x/kamajicontrolplanes/a",
    });
    expect(kamaji().place.host).toBeUndefined();
  });

  it.each<[string, TreeSourceOptions["tenants"], unknown]>([
    ["the Kamaji extension not enabled", { gate: "not-enabled" }, { state: "not-enabled" }],
    ["a view that reads no tenant at all", undefined, { state: "not-enabled" }],
    ["the definitions of the cluster still loading", { gate: "pending" }, { state: "pending" }],
    ["none served, as the definitions say", { gate: "not-served" }, { state: "not-served", from: "definitions" }],
    ["none served, as the discovery says", { gate: "not-in-discovery" }, { state: "not-served", from: "discovery" }],
    ["served, the kind still loading", { gate: "served", pending: true }, { state: "pending" }],
    [
      "served, the kind refused at its first load",
      { gate: "served", failures: [FORBIDDEN] },
      { state: "not-read", failures: [FORBIDDEN] },
    ],
    [
      "served, the kind held back after a refresh that failed",
      { gate: "served", refresh: FORBIDDEN },
      { state: "not-read", failures: [FORBIDDEN] },
    ],
    [
      "served, the tenant found",
      { gate: "served" },
      {
        state: "found",
        name: NAME,
        selfLink: `/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAME}/tenantcontrolplanes/${NAME}`,
      },
    ],
  ])("has the row Tenant with %s, on the page and in the tree (SPEC-0028, P17)", (_what, tenants, row) => {
    const options = tenants === undefined ? {} : { tenants };

    expect(kamaji(undefined, options).place.tenant).toEqual(row);
    expect(inTree(setOf("kamaji-healthy"), options).place.tenant).toEqual(row);
  });

  it("looks for no tenant where the control plane names a cluster of its own for it, and says one that is not there", () => {
    const served: TreeSourceOptions = { tenants: { gate: "served" } };
    const elsewhere = kamaji((plane) => {
      plane.spec.deployment = { externalClusterReference: {} };
    }, served);
    const gone = kamaji((_plane, objects) => {
      objects.splice(
        objects.findIndex(({ kind }) => kind === "TenantControlPlane"),
        1,
      );
    }, served);

    expect(elsewhere.place.tenant).toEqual({ state: "elsewhere" });
    expect(gone.place.tenant).toEqual({ state: "not-found", name: NAME });
  });

  it.each([
    ["another kind of the same group", GROUP, "OtherControlPlane"],
    ["a KamajiControlPlane of another group", "controlplane.example.test", "KamajiControlPlane"],
  ])("has no row Tenant for %s", (_what, group, kind) => {
    const { place } = kamaji(
      (plane, objects) => {
        Object.assign((clusterOf(objects) as Writable).spec.controlPlaneRef, { apiGroup: group, kind });
        Object.assign(plane, { apiVersion: `${group}/v1alpha2`, kind });
      },
      { tenants: { gate: "served" } },
    );

    expect(place.kind).toEqual({ kind, group });
    expect(place.tenant).toBeUndefined();
  });
});

describe("Replicas (P14, 4; P8; SPEC-0028, P10)", () => {
  it("are none for a kind that keeps none, and are all there with spec.replicas alone", () => {
    const without = (replicas?: number) =>
      kamaji((plane) => {
        plane.spec.replicas = replicas;
        for (const field of Object.keys(plane.status)) if (/replicas/i.test(field)) delete plane.status[field];
      });

    expect(without().replicas).toBeUndefined();
    expect(countersOf(without(3))).toEqual([
      "Desired: 3 replicas",
      "Current: N/A, not written yet",
      "Ready: N/A, not written yet",
      "Available: N/A, not written yet",
      "Up to date: N/A, not written yet",
    ]);
  });

  it("count Machines with spec.machineTemplate, and replicas without, with no tooltip of a counter", () => {
    const machines = kamaji((plane) => {
      plane.spec.machineTemplate = {};
    });

    expect(countersOf(machines)?.[0]).toBe("Desired: 1 Machine");
    expect(countersOf(kamaji())?.[0]).toBe("Desired: 1 replica");
    expect(kamaji().replicas?.counters.flatMap(({ tooltip }) => tooltip)).toEqual([]);
  });

  it("are, at the contract v1beta1, those of its fields, the available the desired less the unavailable, not below 0, and N/A while either is missing", () => {
    const counters = (replicas: number | undefined, unavailableReplicas: number | undefined) =>
      kamaji((plane) => {
        plane.spec.replicas = replicas;
        // The fields of `v1beta2` beside them, which nothing reads at this contract.
        plane.status = {
          replicas: 3,
          readyReplicas: 2,
          updatedReplicas: 1,
          unavailableReplicas,
          availableReplicas: 9,
          upToDateReplicas: 9,
        };
      }, V1BETA1);
    const available = (...given: Parameters<typeof counters>) => counters(...given).replicas?.counters[3];

    expect(countersOf(counters(3, 1))).toEqual([
      "Desired: 3 replicas",
      "Current: 3 replicas",
      "Ready: 2 replicas",
      "Available: 2 replicas",
      "Up to date: 1 replica",
    ]);
    expect(counters(3, 1).replicas?.counters.map(({ tooltip }) => tooltip)).toEqual([
      [],
      [],
      [],
      ["The desired less 1 unavailable."],
      [],
    ]);
    expect(available(1, 4)).toMatchObject({ text: "0 replicas", tooltip: ["The desired less 4 unavailable."] });
    expect(available(undefined, 1)).toMatchObject({ text: "N/A, not written yet", tooltip: [] });
    expect(available(3, undefined)).toMatchObject({ text: "N/A, not written yet", tooltip: [] });
  });

  it.each<[string, string | undefined, (spec: any) => void, TreeSourceOptions]>([
    [
      "set by the topology of its Cluster",
      "cluster",
      (spec) => {
        spec.topology = { classRef: { name: "a" }, version: "v1.36.4", controlPlane: { replicas: 1 } };
      },
      {},
    ],
    [
      "not set by the topology",
      undefined,
      (spec) => {
        spec.topology = { classRef: { name: "a" }, version: "v1.36.4" };
      },
      {},
    ],
    ["no topology found", undefined, (spec) => delete spec.topology, {}],
  ])("are %s, with the target of that answer", (text, target, write, options) => {
    const setBy = kamaji((plane, objects) => {
      plane.metadata.labels = { ...plane.metadata.labels, [OWNED]: "" };
      write((clusterOf(objects) as Writable).spec);
    }, options).replicas?.setBy;

    expect(setBy?.answers.map((answer) => [answer.text, answer.target])).toEqual([[text, target]]);
  });

  it("are set by what is not read where the view has not its Cluster, and by nothing where no topology owns it", () => {
    const input = pageInput(
      setOf("kamaji-healthy", (plane) => {
        plane.metadata.labels = { ...plane.metadata.labels, [OWNED]: "" };
      }),
    );
    const { replicas } = otherControlPlaneDetailsOf({
      ...input,
      row: { ...input.row, cluster: { state: "held", label: NAME } },
    });
    const free = kamaji((plane) => {
      delete plane.metadata.labels?.[OWNED];
    });

    expect(replicas?.setBy.answers.map(({ text }) => text)).toEqual(["Not read."]);
    expect(free.replicas?.setBy.answers).toEqual([]);
  });
});

describe("Versions (P14, 5; SPEC-0028, P11)", () => {
  const versions = (status: Record<string, unknown>, options?: TreeSourceOptions) =>
    kamaji((plane) => {
      Object.assign(plane.status, { versions: undefined, version: undefined }, status);
    }, options).versions;

  it("name status.version, which is deprecated, only where no other is reported", () => {
    const listed = [
      { version: "v1.36.4", replicas: 1 },
      { version: "v1.37.0", replicas: 2 },
    ];

    expect(versions({ version: "v1.36.4" }).reported).toEqual([
      { text: "v1.36.4 (status.version)", pending: false, deprecated: true },
    ]);
    expect(versions({ version: "v1.36.4", versions: listed }).reported).toEqual([
      { text: "v1.36.4: 1 replica", pending: false },
      { text: "v1.37.0: 2 replicas", pending: false },
    ]);
    expect(versions({ version: "v1.36.4" }, V1BETA1).reported.map(({ text }) => text)).toEqual([
      "v1.36.4 (status.version)",
    ]);
  });

  it("report none, with why, for an empty status.version", () => {
    expect(versions({ version: "" })).toMatchObject({ reported: [], noneWhy: expect.any(String) });
  });
});

describe("Contract (P14, 6)", () => {
  const contract = (write: (plane: Writable) => void, options?: TreeSourceOptions) => kamaji(write, options).contract;

  it.each([
    [{ host: "10.0.0.1", port: 6443 }, "10.0.0.1:6443"],
    [{ host: "api.example.test" }, "api.example.test"],
    [{ host: "", port: 6443 }, undefined],
    [{}, undefined],
    [undefined, undefined],
  ])("shows the endpoint %j as %s", (endpoint, text) => {
    expect(
      contract((plane) => {
        plane.spec.controlPlaneEndpoint = endpoint;
      }).endpoint,
    ).toBe(text);
  });

  it.each([
    [true, true],
    [false, false],
    [undefined, false],
  ])("is externally managed for %s: %s", (written, shown) => {
    expect(
      contract((plane) => {
        plane.status.externalManagedControlPlane = written;
      }).externallyManaged,
    ).toBe(shown);
  });

  it("reads Initialized from the field of its contract", () => {
    const initialized = (status: Record<string, unknown> | undefined, options?: TreeSourceOptions) =>
      contract((plane) => {
        plane.status = status;
      }, options).initialized.text;
    const v1beta2 = { initialization: { controlPlaneInitialized: true } };

    expect(initialized(v1beta2)).toBe("Yes");
    expect(initialized({ initialized: true })).toBe("No");
    expect(initialized({ initialized: true }, V1BETA1)).toBe("Yes");
    expect(initialized(v1beta2, V1BETA1)).toBe("No");
    expect(initialized(undefined, V1BETA1)).toBe("Unknown");
  });
});

describe("Machines (P14, 7)", () => {
  const template = (kind = "DevMachineTemplate", apiGroup = INFRASTRUCTURE) => ({ apiGroup, kind, name: "of-plane" });
  // kamaji-healthy with a machine template on its control plane, the object of that template, and copies of a Machine
  // that the control plane controls, one for each status of its Ready, on which its health rests.
  const withMachines =
    (ready: readonly string[], write: (plane: Writable, objects: Writable[]) => void = () => undefined): Change =>
    (plane, objects) => {
      const machine = objects.find(({ kind }) => kind === "Machine") as Writable;
      const held = objects.find(({ kind }) => kind === "DevMachineTemplate") as Writable;

      plane.spec.machineTemplate = { spec: { infrastructureRef: template() } };
      objects.push({
        ...structuredClone(held),
        metadata: { ...structuredClone(held.metadata), name: "of-plane", selfLink: "/apis/x/devmachinetemplates/of" },
      });
      ready.forEach((status, index) => {
        const copy = structuredClone(machine);

        copy.metadata.name = `of-plane-${index}`;
        copy.metadata.resourceVersion = `${index + 1}`;
        copy.metadata.ownerReferences = [
          { apiVersion: plane.apiVersion, kind: plane.kind, name: plane.metadata.name, controller: true },
        ];
        for (const condition of copy.status.conditions) if (condition.type === "Ready") condition.status = status;
        objects.push(copy);
      });
      write(plane, objects);
    };
  const infrastructure = (change: Change, options?: TreeSourceOptions) =>
    kamaji(change, options).machines?.infrastructure as ObjectReferenceView | undefined;

  it("are counted by their health, those that it controls alone, on the page and in the tree", () => {
    const change = withMachines(["True", "False", "Unknown"]);
    const details = kamaji(change);

    expect(details.machines?.counts).toEqual({
      state: "counted",
      total: 3,
      counts: "3 Machines: 1 Unhealthy, 1 Unknown, 1 Healthy",
    });
    expect(details.machinesRevision.split(" ")).toHaveLength(3);
    expect(inTree(setOf("kamaji-healthy", change)).machines).toEqual(details.machines);
  });

  it("are none, still loading, or not read, with why", () => {
    const counts = (options?: TreeSourceOptions) => kamaji(withMachines([]), options).machines?.counts;

    expect(counts()).toEqual({ state: "none" });
    expect(counts({ pending: [MACHINE] })).toEqual({ state: "pending" });
    expect(counts({ failures: { [MACHINE]: [FORBIDDEN] } })).toMatchObject({
      state: "not-read",
      messages: [FORBIDDEN.message],
    });
    expect(kamaji(withMachines([]), { pending: [MACHINE] }).machinesRevision).toBe("");
  });

  it("have the section by the presence of spec.machineTemplate alone, and no row Infrastructure where it names nothing", () => {
    const empty = kamaji((plane) => {
      plane.spec.machineTemplate = {};
    });

    expect(empty.machines).toEqual({ counts: { state: "none" }, infrastructure: undefined });
    expect(kamaji().machines).toBeUndefined();
  });

  it("name the template of their infrastructure in each way of its read", () => {
    const missing = withMachines([], (_plane, objects) => void objects.pop());

    expect(infrastructure(withMachines([]))).toMatchObject({
      form: "object",
      kind: "DevMachineTemplate",
      name: "of-plane",
      selfLink: "/apis/x/devmachinetemplates/of",
      read: { state: "found" },
    });
    expect(infrastructure(missing)).toMatchObject({
      selfLink: undefined,
      read: { state: "unread", reason: "not-found" },
    });
    expect(infrastructure(withMachines([]), { pending: [TEMPLATE] })?.read.state).toBe("pending");
    expect(infrastructure(withMachines([]), { failures: { [TEMPLATE]: [FORBIDDEN] } })).toMatchObject({
      read: { state: "unread", reason: "kind-not-read" },
      permission: expect.stringContaining("devmachinetemplates"),
    });
  });

  it("have no row for a template of a kind of Cluster API, which nothing reads for it (Safety)", () => {
    const change = (kind: string, group: string) =>
      withMachines([], (plane) => {
        plane.spec.machineTemplate.spec.infrastructureRef = template(kind, group);
      });

    expect(infrastructure(change("KubeadmControlPlaneTemplate", GROUP))).toBeUndefined();
    expect(infrastructure(change("KubeadmConfigTemplate", "bootstrap.cluster.x-k8s.io"))).toBeUndefined();
  });

  it("name at the contract v1beta1 the template of spec.machineTemplate.infrastructureRef", () => {
    const change = withMachines([], (plane) => {
      plane.spec.machineTemplate = {
        infrastructureRef: { apiVersion: `${INFRASTRUCTURE}/v1beta2`, kind: "DevMachineTemplate", name: "of-plane" },
      };
    });

    expect(infrastructure(change, V1BETA1)).toMatchObject({ name: "of-plane", read: { state: "found" } });
    expect(infrastructure(change)).toBeUndefined();
    expect(infrastructure(withMachines([]), V1BETA1)).toBeUndefined();
  });

  it("change the details with the passing of time by those that it controls, where the section shows them", () => {
    const input = pageInput(setOf("kamaji-healthy", withMachines(["True"])));
    const changesAt = CAPTURE + 60_000;
    const statusOf = () => {
      const memo = new StatusMemo();
      const [machine] = input.index.objects.machines.items;
      const context = { now: CAPTURE };

      return { status: { ...memo.status(machine, context, ""), changesAt }, context, key: "", pending: false } as never;
    };
    const none = pageInput(setOf("kamaji-healthy"));

    expect(otherControlPlaneDetailsOf(input).nextChange).toBeUndefined();
    expect(otherControlPlaneDetailsOf({ ...input, statusOf }).nextChange).toBe(changesAt);
    expect(otherControlPlaneDetailsOf({ ...none, statusOf }).nextChange).toBeUndefined();
    expect(
      otherControlPlaneDetailsOf({ ...none, row: { ...none.row, status: { ...none.row.status, changesAt } } })
        .nextChange,
    ).toBe(changesAt);
  });
});

it("reads the Clusters of the page for its Cluster, whose answers it carries where they are not read (P2)", () => {
  const input = pageInput(setOf("kamaji-healthy"), { failures: { [CLUSTER]: [] } });
  const { place } = otherControlPlaneDetailsOf({
    ...input,
    row: { ...input.row, cluster: { state: "pending", label: NAME } },
  });

  expect(place.cluster).toMatchObject({ name: NAME, read: "pending" });
});
