import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, fixtureSetWithClass, STATES } from "../../../test/fixture-sets";
import { providersOf, source } from "../../../test/provider-sources";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { clusterDetailsOf, UNREAD_WORDS } from "./cluster-details";
import { topologySectionOf } from "./cluster-topology";
import { clusterPartsOf, indexContext, StatusMemo } from "./context";
import { REPLICA_WORDS, TOPOLOGY_WORDS } from "./words";

import type { SourceOptions } from "../../../test/view-sources";
import type { ClusterObject } from "../status/index";
import type { TopologyPart, TopologySection } from "./cluster-topology";
import type { ContextObjects } from "./context";

// The section Topology of the details of a Cluster (SPEC-0012, P11, P12, "Tests", "Unit"), from the fixtures of
// SPEC-0002 and from objects made up on them, each case saying what it changes: the class, Reconciled, the version
// asked, the parts with their versions, their marks and what holds them, the variables by their names alone, the
// upgrade with its headline, its plans and its step, and the stage of each part.

type Fields = Record<string, any>;

// The objects of a set by their kind, which a case changes before the view reads them.
class Found {
  constructor(readonly objects: Fields[]) {}

  get cluster(): Fields {
    return this.one("Cluster");
  }

  get controlPlane(): Fields {
    return this.one("KubeadmControlPlane");
  }

  get topology(): Fields {
    return this.cluster.spec.topology;
  }

  one(kind: string): Fields {
    return this.objects.find((object) => object.kind === kind) as Fields;
  }

  // The object of an entry of the workers, by the label of its kind.
  worker(entry: string): Fields {
    return this.objects.find(
      ({ kind, metadata }) =>
        (kind === "MachineDeployment" && metadata.labels["topology.cluster.x-k8s.io/deployment-name"] === entry) ||
        (kind === "MachinePool" && metadata.labels["topology.cluster.x-k8s.io/pool-name"] === entry),
    ) as Fields;
  }

  remove(object: Fields): void {
    this.objects.splice(this.objects.indexOf(object), 1);
  }

  // `TopologyReconciled` with other fields, or none for `undefined`.
  reconciled(change: Fields | undefined): void {
    const { status } = this.cluster;
    const others = status.conditions.filter(({ type }: Fields) => type !== "TopologyReconciled");
    const own = status.conditions.find(({ type }: Fields) => type === "TopologyReconciled");

    status.conditions = change === undefined ? others : [...others, { ...own, ...change }];
  }
}

function sectionOf(
  state: string,
  change: (found: Found) => void = () => undefined,
  options: SourceOptions = {},
  reads: (objects: ContextObjects) => ContextObjects = (objects) => objects,
): TopologySection | undefined {
  const found = new Found(structuredClone(fixtureSetWithClass(state)) as unknown as Fields[]);

  change(found);

  const objects = hostObjects(found.objects as never);
  const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;
  const index = indexContext(reads(sourceOf(objects, options).objects()));
  const parts = clusterPartsOf(index, cluster, CAPTURE, new StatusMemo());

  return topologySectionOf(clusterDetailsOf(parts, index, []), parts, index);
}

function topologyOf(...given: Parameters<typeof sectionOf>): TopologySection {
  const section = sectionOf(...given);

  if (section === undefined) throw new Error("no section Topology");
  return section;
}

// The part of the control plane, and that of an entry of the workers.
function controlPlaneOf(...given: Parameters<typeof sectionOf>): TopologyPart {
  return topologyOf(...given).parts[0];
}

function entryOf(section: TopologySection, name: string): TopologyPart {
  return section.parts.find((part) => part.name === name && part.role === "workers") as TopologyPart;
}

function stagesOf(section: TopologySection): Record<string, string | undefined> {
  return Object.fromEntries(
    section.parts.map((part) => [part.role === "workers" ? (part.name ?? "") : "control plane", part.stage?.words]),
  );
}

// A set whose upgrade is on by its plans alone, at rest otherwise: `healthy` with a plan of the workers.
const PLANNED = (found: Found) => {
  found.cluster.status.workers.upgradePlan = [{ version: "v1.38.0" }];
};

// A control plane read through its contract, on the Cluster of `healthy` with an upgrade on: the KamajiControlPlane of
// its set, whose status has a version and no list.
function changeToKamaji(found: Found, change: (controlPlane: Fields) => void = () => undefined): void {
  const object = structuredClone(fixtureSet("kamaji-healthy")).find(
    ({ kind }) => kind === "KamajiControlPlane",
  ) as unknown as Fields;

  object.metadata.namespace = found.cluster.metadata.namespace;
  object.spec.version = AT;
  change(object);
  found.objects.push(object);
  found.cluster.spec.controlPlaneRef = {
    apiGroup: "controlplane.cluster.x-k8s.io",
    kind: "KamajiControlPlane",
    name: object.metadata.name,
  };
  PLANNED(found);
}

const CONTROL_PLANE = "control plane";
const REFUSED = { refused: true, message: "forbidden" };
const AT = "v1.37.0";
const BEFORE = "v1.36.4";

// What a set at rest shows of its parts, one entry of the workers at the version asked unless the set has none.
const REST = { [CONTROL_PLANE]: undefined, "md-0": undefined };
const YES = ["Yes", undefined, "ok"];

// The answer, its reason and its tone; the headline of the upgrade with its state, undefined with no upgrade; and the
// stage of each part, of every set of the fixtures whose Cluster has a topology.
const SETS: Record<string, [unknown[], string | undefined, Record<string, string | undefined>]> = {
  "control-plane-external-etcd": [YES, undefined, { [CONTROL_PLANE]: undefined }],
  "control-plane-remediating": [YES, undefined, { [CONTROL_PLANE]: undefined }],
  "control-plane-single": [YES, undefined, { [CONTROL_PLANE]: undefined }],
  deleting: [["No", "Deleting", "info"], undefined, REST],
  healthy: [YES, undefined, REST],
  // Its control plane and one of its two entries are at the version asked: the upgrade is that of the pool that reports
  // two versions. Its MachinePool that is of the topology and in no entry, and those of a user, are no parts (P11).
  "machine-pool-states": [
    ["No", "ClusterUpgrading", "info"],
    "Upgrading",
    { [CONTROL_PLANE]: "done", "scaling-up": "done", "two-versions": "in progress" },
  ],
  "machine-pool-without-machines": [YES, undefined, { [CONTROL_PLANE]: undefined, "mp-0": undefined }],
  "machine-pools": [YES, undefined, { [CONTROL_PLANE]: undefined, "mp-0": undefined }],
  "machine-states": [YES, undefined, REST],
  "machine-without-node": [YES, undefined, REST],
  paused: [["No", "Paused", "info"], undefined, REST],
  provisioning: [YES, undefined, REST],
  remediation: [YES, undefined, REST],
  "rolling-out": [YES, undefined, REST],
  "scaling-down": [YES, undefined, REST],
  "scaling-up": [YES, undefined, REST],
  "scaling-up-held": [
    ["No", "ClusterUpgrading", "info"],
    "Upgrading",
    { [CONTROL_PLANE]: "in progress", "md-0": "not yet" },
  ],
  "topology-deferred": [
    ["No", "MachineDeploymentsUpgradeDeferred", "info"],
    "Upgrading Blocked",
    { [CONTROL_PLANE]: "done", "md-0": "done", "md-1": "not yet", "md-2": "not yet" },
  ],
  "topology-failed": [["No", "ReconcileFailed", "error"], undefined, REST],
  "topology-hook-blocked": [
    ["No", "ClusterUpgrading", "info"],
    "Upgrading Blocked",
    { [CONTROL_PLANE]: "not yet", "md-0": "not yet" },
  ],
  // The message of this set names three MachineDeployments and how many more: the stage of each of the five is the one
  // that its versions give (fact 11).
  "topology-pending": [
    ["No", "ClusterUpgrading", "info"],
    "Upgrading",
    {
      [CONTROL_PLANE]: "in progress",
      "md-0": "not yet",
      "md-1": "not yet",
      "md-2": "not yet",
      "md-3": "not yet",
      "md-4": "not yet",
    },
  ],
  "topology-shared-class": [YES, undefined, REST],
  "topology-states": [
    ["No", "ClusterUpgrading", "info"],
    "Upgrading",
    {
      [CONTROL_PLANE]: "at the step v1.36.4",
      "md-0": "in progress",
      "md-1": "not yet",
      "mp-0": "in progress",
    },
  ],
  upgrading: [["No", "ClusterUpgrading", "info"], "Upgrading", { [CONTROL_PLANE]: "in progress", "md-0": "not yet" }],
};

describe("the section Topology of each set of the fixtures (SPEC-0012, P11, P12)", () => {
  it.each(Object.entries(SETS))("%s: Reconciled, the headline and the stages", (state, [answer, headline, stages]) => {
    const section = topologyOf(state);
    const { answer: given, tone } = section.reconciled;
    const head = section.upgrade?.headline;

    expect([given.answer, "reason" in given ? given.reason : undefined, tone]).toEqual(answer);
    expect(head?.state === "upgrading" ? [head.mark.word, head.mark.state].join(" ").trim() : head).toBe(headline);
    expect(stagesOf(section)).toEqual(stages);
    expect(section.parts.every(({ object }) => object.state === "found")).toBe(true);
    expect(section.topologyClass.read).toMatchObject({ state: "found", health: { mark: { word: "Healthy" } } });
  });

  it.each(STATES.filter((state) => !Object.hasOwn(SETS, state)))("%s: none, with no topology", (state) => {
    const cluster = fixtureSet(state).find((object) => object.kind === "Cluster") as Fields | undefined;

    expect(cluster?.spec?.topology).toBeUndefined();
    if (cluster !== undefined) expect(sectionOf(state)).toBeUndefined();
  });

  it("is none for a topology that names no class", () => {
    expect(
      sectionOf("healthy", ({ topology }) => {
        topology.classRef = {};
      }),
    ).toBeUndefined();
  });
});

describe("the class of the topology (P11)", () => {
  const SHARED = "freelens-capi-topology-states";

  it("opens its node, with its namespace only when it is not that of the Cluster", () => {
    expect(topologyOf("healthy").topologyClass).toMatchObject({
      name: "quick-start",
      namespace: undefined,
      node: "cluster.x-k8s.io/ClusterClass/quick-start",
    });
    expect(topologyOf("topology-shared-class").topologyClass).toMatchObject({
      name: "topology-full",
      namespace: SHARED,
      node: `cluster.x-k8s.io/ClusterClass/${SHARED}/topology-full`,
      read: { state: "found" },
    });
  });

  it("has the mark Older generation when the class has it", () => {
    const stale = (state: string, change?: (found: Found) => void) => {
      const { read } = topologyOf(state, change).topologyClass;

      return read.state === "found" ? read.health.stale.map(({ cause }) => cause) : undefined;
    };

    expect(stale("healthy")).toEqual([]);
    expect(stale("topology-failed")).toEqual(["Older generation"]);
    expect(
      stale("topology-states", ({ topology }) => {
        topology.classRef.name = "topology-older-generation";
      }),
    ).toEqual(["Older generation"]);
  });

  it("is not found in the namespace that the view read, in the words that name it", () => {
    const gone = (state: string) =>
      topologyOf(state, ({ topology }) => {
        topology.classRef.name = "gone";
      }).topologyClass.read;

    expect(gone("healthy")).toEqual({
      state: "not-found",
      words: "Not found in freelens-capi-healthy, which the view read",
    });
    expect(gone("topology-shared-class")).toEqual({
      state: "not-found",
      words: `Not found in ${SHARED}, which the view read`,
    });
  });

  it("is not read in a namespace that the view does not read", () => {
    const own = ["freelens-capi-topology-shared-class"];

    expect(topologyOf("topology-shared-class", undefined, { loaded: own }).topologyClass.read).toEqual({
      state: "not-read",
      why: `This view does not read the ClusterClasses of the namespace ${SHARED}.`,
      messages: [],
    });
    expect(
      topologyOf("topology-shared-class", undefined, { loaded: own, filter: [...own, SHARED] }).topologyClass.read,
    ).toEqual({ state: "pending" });
  });

  it("is not read when its kind is refused, with the message, in the words of its own namespace", () => {
    expect(
      topologyOf("topology-shared-class", undefined, { failures: { clusterClasses: [REFUSED] } }).topologyClass.read,
    ).toEqual({
      state: "not-read",
      why: `The ClusterClasses of the namespace ${SHARED} could not be read.`,
      messages: ["forbidden"],
    });
  });

  it("is not read, with the message, when a refresh of its kind failed, as an entry of the workers is", () => {
    const section = topologyOf("healthy", undefined, {
      refreshes: { clusterClasses: REFUSED, machineDeployments: { refused: false, message: "timed out" } },
    });

    expect(section.topologyClass.read).toMatchObject({ state: "not-read", messages: ["forbidden"] });
    expect(entryOf(section, "md-0").object).toMatchObject({ state: "not-read", messages: ["timed out"] });
  });

  it("is not read on a cluster that serves no ClusterClass", () => {
    const section = topologyOf("healthy", undefined, {}, (objects) => ({
      ...objects,
      clusterClasses: { key: undefined, items: [] },
    }));

    expect(section.topologyClass.read).toEqual({
      state: "not-read",
      why: UNREAD_WORDS["not-served"],
      messages: [],
    });
    expect(section.unsetNames).toBeUndefined();
  });

  it("waits for its kind, and for the controllers that its marks take", () => {
    expect(topologyOf("healthy", undefined, { pending: ["clusterClasses"] }).topologyClass.read).toEqual({
      state: "pending",
    });
    expect(
      topologyOf("healthy", undefined, { providers: providersOf(source("deployments", [], { state: "pending" })) })
        .topologyClass.read,
    ).toEqual({ state: "pending" });
  });
});

describe("Reconciled (P11)", () => {
  const reconciledOf = (change: Fields | undefined, state = "healthy") =>
    topologyOf(state, (found) => found.reconciled(change)).reconciled;

  it.each([
    ["Paused", "info"],
    ["ReconcileFailed", "error"],
    ["Deleting", "info"],
    ["ClusterClassNotReconciled", "error"],
    ["ClusterCreating", "info"],
    ["ClusterUpgrading", "info"],
    ["MachineDeploymentsUpgradeDeferred", "info"],
    ["MachinePoolsUpgradeDeferred", "info"],
    // One of the six that the release deprecates and never sets, which it defines all the same.
    ["LifecycleHookBlocking", "info"],
  ])("is No with the reason %s, in the tone %s of its weight, with its instant and its message", (reason, tone) => {
    expect(
      reconciledOf({ status: "False", reason, message: "One line", lastTransitionTime: "2025-12-31T23:00:00Z" }),
    ).toEqual({
      answer: { answer: "No", reason },
      tone,
      since: { state: "written", text: "2025-12-31T23:00:00Z" },
      lines: [expect.objectContaining({ text: "One line" })],
    });
  });

  it("nests the lines of its message", () => {
    const [headline] = topologyOf("topology-states").reconciled.lines;

    expect(headline.text).toBe("Cluster is upgrading to v1.37.0");
    expect(headline.children).toHaveLength(4);
  });

  it("is Yes since its transition when it is True, with no message", () => {
    expect(reconciledOf({ message: "One line" })).toEqual({
      answer: { answer: "Yes", since: { state: "written", text: "2025-12-31T23:58:27Z" } },
      tone: "ok",
      since: undefined,
      lines: [],
    });
  });

  it.each([
    ["with a reason that the release does not define", { status: "False", reason: "Another" }, "Another"],
    ["with no reason", { status: "False", reason: undefined }, undefined],
    ["when the status is Unknown", { status: "Unknown", reason: "InternalError" }, "InternalError"],
  ])("is Unknown %s, with its reason, its instant and its message", (_, change, reason) => {
    expect(reconciledOf({ ...change, message: "One line" })).toEqual({
      answer: { answer: "Unknown", reason, written: true },
      tone: "vague",
      since: { state: "written", text: "2025-12-31T23:58:27Z" },
      lines: [expect.objectContaining({ text: "One line" })],
    });
  });

  it("is Unknown, not written, on a Cluster that has not written it", () => {
    const unwritten = {
      answer: { answer: "Unknown", reason: undefined, written: false },
      tone: undefined,
      since: undefined,
      lines: [],
    };

    expect(reconciledOf(undefined)).toEqual(unwritten);
    expect(
      topologyOf("healthy", ({ cluster }) => {
        delete cluster.status;
      }).reconciled,
    ).toEqual(unwritten);
  });
});

describe("the version asked (P11)", () => {
  it("is marked in the versions that the class allows, as the class lists them", () => {
    expect(topologyOf("topology-states").version).toEqual({
      version: AT,
      allowed: [
        { version: "v1.35.2", asked: false },
        { version: BEFORE, asked: false },
        { version: AT, asked: true },
      ],
    });
  });

  it("marks none when the class does not list it", () => {
    const { version, allowed } = topologyOf("topology-states", ({ topology }) => {
      topology.version = "v1.38.0";
    }).version;

    expect(version).toBe("v1.38.0");
    expect(allowed?.map(({ asked }) => asked)).toEqual([false, false, false]);
  });

  it("stands alone when the class lists no version, and when the view did not read the class", () => {
    expect(topologyOf("healthy").version).toEqual({ version: AT, allowed: undefined });
    expect(
      topologyOf("topology-states", (found) => {
        for (const { spec } of found.objects.filter(({ kind }) => kind === "ClusterClass")) {
          spec.kubernetesVersions = [];
        }
      }).version.allowed,
    ).toBeUndefined();
    expect(
      topologyOf("topology-states", undefined, { failures: { clusterClasses: [REFUSED] } }).version.allowed,
    ).toBeUndefined();
  });
});

describe("the row of the control plane (P11)", () => {
  it("stands first, with the kind and the name of the object that the Cluster names, no class and no mark", () => {
    const [first, ...others] = topologyOf("topology-states").parts;

    expect(first).toMatchObject({
      role: "control-plane",
      kind: "KubeadmControlPlane",
      name: "freelens-capi-topology-states-7wq2k",
      className: undefined,
      replicas: 1,
      object: {
        state: "found",
        node: "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-topology-states-7wq2k",
        pending: false,
        health: { mark: { word: "Healthy" } },
        activity: { marks: [{ word: "Idle" }] },
      },
      marks: [],
      heldBy: undefined,
    });
    expect(others.map(({ kind, name }) => [kind, name])).toEqual([
      ["MachineDeployment", "md-0"],
      ["MachineDeployment", "md-1"],
      ["MachinePool", "mp-0"],
    ]);
  });

  it("is there with no control plane in the topology, its replicas not set", () => {
    const part = controlPlaneOf("healthy", ({ topology }) => {
      delete topology.controlPlane;
    });

    expect(part).toMatchObject({ role: "control-plane", replicas: undefined, overrideNames: [] });
    expect(part.object.state).toBe("found");
  });

  it("has no object while the Cluster names none, and when the view did not find the one that it names", () => {
    expect(
      controlPlaneOf("healthy", (found) => {
        PLANNED(found);
        delete found.cluster.spec.controlPlaneRef;
      }),
    ).toMatchObject({
      kind: undefined,
      name: undefined,
      object: { state: "no-object" },
      versions: undefined,
      stage: { state: "no-object", words: "no object yet" },
    });
    expect(
      controlPlaneOf("healthy", (found) => {
        found.remove(found.controlPlane);
      }),
    ).toMatchObject({
      kind: "KubeadmControlPlane",
      name: "freelens-capi-healthy-d2lgq",
      object: { state: "no-object" },
    });
  });

  it("is not read with its kind refused or its definition refused, with why and the messages, and has no stage", () => {
    expect(controlPlaneOf("healthy", PLANNED, { failures: { kubeadmControlPlanes: [REFUSED] } })).toMatchObject({
      object: { state: "not-read", why: UNREAD_WORDS["kind-not-read"], messages: ["forbidden"] },
      versions: undefined,
      stage: undefined,
    });
    expect(
      controlPlaneOf("healthy", PLANNED, {
        resolutions: {
          kubeadmControlPlanes: {
            state: "unresolved",
            reason: "definition-refused",
            reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "" },
          } as never,
        },
      }),
    ).toMatchObject({ object: { state: "not-read", why: UNREAD_WORDS["definition-refused"] }, stage: undefined });
  });

  it("is pending while its kind loads, with no stage", () => {
    expect(controlPlaneOf("healthy", PLANNED, { pending: ["kubeadmControlPlanes"] })).toMatchObject({
      object: { state: "pending" },
      versions: undefined,
      stage: undefined,
    });
  });
});

describe("the rows of the workers (P11)", () => {
  it("show the class, the replicas of the entry and its object by the label of the entry", () => {
    const md = entryOf(topologyOf("healthy"), "md-0");

    expect(md).toMatchObject({
      kind: "MachineDeployment",
      className: "default-worker",
      replicas: 2,
      object: {
        state: "found",
        node: "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
        pending: false,
        health: { mark: { word: "Healthy" } },
        activity: { marks: [{ word: "Idle" }] },
      },
    });
    // The set whose entry sets no replicas, and an entry that sets 0.
    expect(entryOf(topologyOf("scaling-up-held"), "md-0").replicas).toBeUndefined();
    expect(
      entryOf(
        topologyOf("healthy", ({ topology }) => {
          topology.workers.machineDeployments[0].replicas = 0;
        }),
        "md-0",
      ).replicas,
    ).toBe(0);
  });

  it("follow the order of the topology, without an entry that has no name", () => {
    const { parts } = topologyOf("topology-states", ({ topology }) => {
      topology.workers.machineDeployments.reverse();
      topology.workers.machineDeployments.unshift({ class: "default-worker" });
    });

    expect(parts.map(({ name }) => name).slice(1)).toEqual(["md-1", "md-0", "mp-0"]);
  });

  it("have no object when their kind was read and no object carries the name of the entry", () => {
    const section = topologyOf("topology-states", (found) => {
      found.remove(found.worker("md-0"));
      // The name of an entry of the other kind is no object of this one.
      found.worker("mp-0").metadata.labels["topology.cluster.x-k8s.io/pool-name"] = "md-0";
    });

    for (const name of ["md-0", "mp-0"]) {
      expect(entryOf(section, name)).toMatchObject({
        object: { state: "no-object" },
        versions: undefined,
        stage: { state: "no-object", words: "no object yet", tooltip: undefined },
      });
    }
  });

  it.each([
    ["refused", { failures: { machinePools: [REFUSED] } }, UNREAD_WORDS["kind-not-read"], ["forbidden"]],
    ["outside the namespaces read", { loaded: ["other"], filter: ["other"] }, UNREAD_WORDS["kind-not-read"], []],
  ] as const)("are not read with their kind %s, and have no stage", (_, options, why, messages) => {
    const part = entryOf(topologyOf("topology-states", undefined, options as never), "mp-0");

    expect(part).toMatchObject({ object: { state: "not-read", why, messages }, versions: undefined, stage: undefined });
  });

  it("are not read on a cluster that does not serve their kind, and never have no object", () => {
    const section = topologyOf("topology-states", undefined, {}, (objects) => ({
      ...objects,
      machinePools: { key: undefined, items: [] },
    }));

    expect(entryOf(section, "mp-0")).toMatchObject({
      object: { state: "not-read", why: UNREAD_WORDS["not-served"], messages: [] },
      stage: undefined,
    });
    expect(entryOf(section, "md-0").object.state).toBe("found");
  });

  it("are pending while their kind loads, with no stage", () => {
    const section = topologyOf("topology-states", undefined, { pending: ["machinePools"] });

    expect(entryOf(section, "mp-0")).toMatchObject({ object: { state: "pending" }, stage: undefined });
    expect(entryOf(section, "md-0").stage?.state).toBe("in-progress");
  });

  it("have the marks of the annotations of the entry, whatever their value, each with what it asks", () => {
    const section = topologyOf("topology-states", ({ topology }) => {
      topology.workers.machineDeployments[0].metadata = {
        annotations: {
          "topology.cluster.x-k8s.io/hold-upgrade-sequence": "false",
          "topology.cluster.x-k8s.io/defer-upgrade": "",
        },
      };
      topology.workers.machinePools[0].metadata = {
        annotations: { "topology.cluster.x-k8s.io/hold-upgrade-sequence": "" },
      };
    });

    expect(entryOf(section, "md-0").marks).toEqual([
      { word: "defer-upgrade", tooltip: TOPOLOGY_WORDS.deferUpgradeNote },
      { word: "hold-upgrade-sequence", tooltip: TOPOLOGY_WORDS.holdSequenceNote("MachineDeployment") },
    ]);
    expect(entryOf(section, "md-1").marks.map(({ word }) => word)).toEqual(["defer-upgrade"]);
    expect(entryOf(section, "mp-0").marks).toEqual([
      { word: "hold-upgrade-sequence", tooltip: TOPOLOGY_WORDS.holdSequenceNote("MachinePool") },
    ]);
    expect(entryOf(topologyOf("healthy"), "md-0").marks).toEqual([]);
  });

  it("name their overrides, of the entry alone, and never what an override holds", () => {
    const section = topologyOf("topology-states", ({ topology }) => {
      topology.controlPlane.variables = { overrides: [{ name: "nodeBanner", value: "never-shown-planted" }] };
    });

    expect(section.parts.map(({ overrideNames }) => overrideNames)).toEqual([
      ["nodeBanner"],
      ["registryMirror"],
      [],
      [],
    ]);
    expect(JSON.stringify(section)).not.toContain("never-shown-");
  });
});

describe("held by an entry before it (P11; fact 12)", () => {
  const HOLD = { annotations: { "topology.cluster.x-k8s.io/hold-upgrade-sequence": "" } };
  const heldBy = (section: TopologySection) =>
    Object.fromEntries(section.parts.slice(1).map((part) => [part.name, part.heldBy]));

  it("is said of the entries after the one that holds the sequence, and of none before it nor of itself", () => {
    expect(heldBy(topologyOf("topology-deferred"))).toEqual({
      "md-0": undefined,
      "md-1": undefined,
      "md-2": "md-1",
    });
  });

  it("names the nearest one, also on an entry that holds the sequence itself", () => {
    expect(
      heldBy(
        topologyOf("topology-pending", ({ topology }) => {
          topology.workers.machineDeployments[0].metadata = HOLD;
          topology.workers.machineDeployments[2].metadata = HOLD;
        }),
      ),
    ).toEqual({ "md-0": undefined, "md-1": "md-0", "md-2": "md-0", "md-3": "md-2", "md-4": "md-2" });
  });

  it("is not said of an entry whose object asks the version asked of it, nor of one with no object", () => {
    expect(
      heldBy(
        topologyOf("topology-pending", (found) => {
          found.topology.workers.machineDeployments[0].metadata = HOLD;
          found.worker("md-1").spec.template.spec.version = AT;
          found.remove(found.worker("md-2"));
        }),
      ),
    ).toEqual({ "md-0": undefined, "md-1": undefined, "md-2": undefined, "md-3": "md-0", "md-4": "md-0" });
  });

  it("is not said of an entry that pins its version, which the project puts outside the sequence", () => {
    const section = topologyOf("topology-deferred", ({ topology }) => {
      topology.workers.machineDeployments[2].version = "v1.36.9";
    });

    expect(entryOf(section, "md-2")).toMatchObject({ pinned: "v1.36.9", heldBy: undefined });
    expect(entryOf(section, "md-2").stage).toEqual({ state: "not-yet", words: "not yet", tooltip: undefined });
  });

  it("stays inside a kind, for the MachineDeployments and for the MachinePools", () => {
    const section = topologyOf("topology-states", (found) => {
      const pool = structuredClone(found.worker("mp-0"));

      found.topology.workers.machineDeployments[0].metadata = HOLD;
      found.topology.workers.machinePools[0].metadata = HOLD;
      found.topology.workers.machinePools.push({ class: "default-worker", name: "mp-1" });
      pool.metadata.name = "freelens-capi-topology-states-mp-1";
      pool.metadata.labels["topology.cluster.x-k8s.io/pool-name"] = "mp-1";
      found.objects.push(pool);
    });

    expect(heldBy(section)).toEqual({ "md-0": undefined, "md-1": "md-0", "mp-0": undefined, "mp-1": "mp-0" });
  });
});

describe("the versions of a part (P11; SPEC-0010, P5)", () => {
  const versionsOf = (name: string, change: (found: Found) => void) =>
    entryOf(topologyOf("topology-states", change), name).versions;

  it("are the one wanted alone when the object reports no other, with the number in the tooltip", () => {
    expect(entryOf(topologyOf("healthy"), "md-0").versions).toEqual({
      text: AT,
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 2 Machines"],
    });
  });

  it("are both when it reports another, each with its number, in the order of the status, counted by its kind", () => {
    const written = [
      { version: AT, replicas: 2 },
      { version: BEFORE, replicas: 1 },
    ];

    expect(
      controlPlaneOf("upgrading", ({ controlPlane }) => {
        controlPlane.status.versions = written;
      }).versions,
    ).toEqual({
      text: "wanted v1.37.0, reported v1.37.0: 2, v1.36.4: 1",
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 2 Machines, v1.36.4: 1 Machine"],
    });
    expect(
      versionsOf("md-0", (found) => {
        found.worker("md-0").status.versions = written;
      }),
    ).toEqual({
      text: "wanted v1.36.4, reported v1.37.0: 2, v1.36.4: 1",
      tooltip: ["Wanted: v1.36.4", "Reported: v1.37.0: 2 Machines, v1.36.4: 1 Machine"],
    });
    // The details of a Cluster do not read the infrastructure pool, which says whether the pool has Machines.
    expect(topologyOf("topology-states").parts[3].versions).toEqual({
      text: "wanted v1.36.4, reported v1.35.2: 1, v1.36.4: 1",
      tooltip: ["Wanted: v1.36.4", "Reported: v1.35.2: 1 replica, v1.36.4: 1 replica"],
    });
  });

  it("have no number, and no 0, for an entry of the status with no replicas", () => {
    expect(
      versionsOf("md-0", (found) => {
        found.worker("md-0").status.versions = [{ version: "v1.35.2" }, { version: BEFORE }];
      }),
    ).toEqual({
      text: "wanted v1.36.4, reported v1.35.2, v1.36.4",
      tooltip: ["Wanted: v1.36.4", "Reported: v1.35.2, v1.36.4"],
    });
  });

  it("are N/A with why when none is wanted, or reported", () => {
    expect(
      versionsOf("md-1", (found) => {
        delete found.worker("md-1").spec.template.spec.version;
      }),
    ).toEqual({ text: "N/A", tooltip: ["Wanted: not set", "Reported: v1.35.2: 1 Machine"] });
    expect(
      versionsOf("md-1", (found) => {
        delete found.worker("md-1").status.versions;
      }),
    ).toEqual({ text: "v1.35.2", tooltip: ["Wanted: v1.35.2", `Reported: N/A, ${REPLICA_WORDS.versionsNotWritten}`] });
  });

  function throughTheContract(change: (controlPlane: Fields) => void = () => undefined) {
    return controlPlaneOf("healthy", (found) => changeToKamaji(found, change));
  }

  it("are those of a control plane read through its contract: its status.version, with no number, or its list", () => {
    expect(throughTheContract()).toMatchObject({
      kind: "KamajiControlPlane",
      versions: {
        text: "wanted v1.37.0, reported v1.36.4",
        tooltip: ["Wanted: v1.37.0", "Reported: v1.36.4"],
      },
      stage: { state: "in-progress", tooltip: undefined },
    });
    expect(
      throughTheContract(({ status }) => {
        status.versions = [{ version: BEFORE }, { version: AT, replicas: 2 }];
      }).versions,
    ).toEqual({
      text: "wanted v1.37.0, reported v1.36.4, v1.37.0: 2",
      tooltip: ["Wanted: v1.37.0", "Reported: v1.36.4, v1.37.0: 2 replicas"],
    });
  });

  it("leave a control plane of a provider the link of its reference, to the details of the host and to no node", () => {
    const selfLink = "/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/one/kamajicontrolplanes/one";

    expect(
      throughTheContract(({ metadata }) => {
        metadata.selfLink = selfLink;
      }).object,
    ).toMatchObject({ state: "found", node: undefined, selfLink });
    expect(controlPlaneOf("healthy").object).toMatchObject({
      node: expect.stringContaining("/KubeadmControlPlane/"),
      selfLink: undefined,
    });
  });

  it("take no status.version of an object of the workers, whose kinds have none", () => {
    expect(
      versionsOf("md-1", (found) => {
        delete found.worker("md-1").status.versions;
        found.worker("md-1").status.version = AT;
      })?.text,
    ).toBe("v1.35.2");
  });
});

describe("an upgrade (P12)", () => {
  const UNREAD = {
    state: "unknown",
    mark: { word: "Unknown", tone: "vague", why: TOPOLOGY_WORDS.upgradeUnreadNote },
  };

  it("holds the versions of each plan as written, the step and the concurrency", () => {
    expect(topologyOf("topology-states").upgrade).toMatchObject({
      controlPlanePlan: [AT],
      workersPlan: [BEFORE, AT],
      step: BEFORE,
      concurrency: "2",
    });
    expect(topologyOf("topology-hook-blocked").upgrade).toMatchObject({
      controlPlanePlan: [AT],
      workersPlan: [AT],
      step: undefined,
      concurrency: undefined,
    });
    expect(topologyOf("upgrading").upgrade).toMatchObject({ controlPlanePlan: [], step: AT, concurrency: undefined });
  });

  it("is on by the activity Upgrading alone", () => {
    const upgrade = topologyOf("healthy", (found) =>
      found.reconciled({ status: "False", reason: "ClusterUpgrading" }),
    ).upgrade;

    expect(upgrade).toMatchObject({
      headline: { state: "upgrading", mark: { word: "Upgrading" }, since: { text: "2025-12-31T23:58:27Z" } },
      controlPlanePlan: [],
      workersPlan: [],
    });
  });

  it.each(["controlPlane", "workers"])("is on by the plan of %s alone, not reported as upgrading", (part) => {
    const upgrade = topologyOf("healthy", ({ cluster }) => {
      cluster.status[part].upgradePlan = [{ version: "v1.38.0" }];
    }).upgrade;

    expect(upgrade?.headline).toEqual({ state: "not-reported" });
  });

  it("is on by an object that asks another version than its part alone, and not by one that asks none", () => {
    expect(
      topologyOf("healthy", (found) => {
        found.controlPlane.spec.version = "v1.38.0";
        found.controlPlane.status.versions = [];
      }).upgrade?.headline,
    ).toEqual({ state: "not-reported" });
    expect(
      topologyOf("healthy", (found) => {
        found.worker("md-0").spec.template.spec.version = BEFORE;
      }).upgrade?.headline,
    ).toEqual({ state: "not-reported" });

    const silent = topologyOf("healthy", (found) => {
      delete found.worker("md-0").spec.template.spec.version;
    });

    expect(silent.upgrade).toBeUndefined();
    expect(silent.parts.map(({ stage }) => stage)).toEqual([undefined, undefined]);
  });

  it.each([
    ["is missing", undefined],
    ["is Unknown", { status: "Unknown", reason: "InternalError" }],
    ["has a reason that the release does not define", { status: "False", reason: "Another" }],
  ])("reads the Unknown of the model when TopologyReconciled %s, and never that it is not reported", (_, change) => {
    const section = topologyOf("healthy", (found) => {
      PLANNED(found);
      found.reconciled(change);
    });

    expect(section.upgrade?.headline).toEqual(UNREAD);
  });

  it("says of its Unknown that the condition does not tell it, and not another cause that the mark of the model holds", () => {
    const section = topologyOf("healthy", (found) => {
      changeToKamaji(found, ({ status }) => {
        status.conditions = [];
      });
      found.reconciled(undefined);
    });
    const { object } = section.parts[0];

    // The model says why the activities of such a control plane are not read, and says it of the Cluster too.
    expect(object.state === "found" && object.activity.marks.map(({ why }) => why)).toContainEqual(
      expect.stringContaining("RollingOut"),
    );
    expect(section.upgrade?.headline).toEqual(UNREAD);
  });

  it("is not reported as upgrading on a Cluster that is being deleted, of which the model reads no upgrade", () => {
    const section = topologyOf("healthy", (found) => {
      PLANNED(found);
      found.reconciled(undefined);
      found.cluster.metadata.deletionTimestamp = "2025-12-31T23:59:00Z";
    });

    expect(section.reconciled.answer.answer).toBe("Unknown");
    expect(section.upgrade?.headline).toEqual({ state: "not-reported" });
  });

  it("is not reported as upgrading when the model leaves another activity unread", () => {
    const section = topologyOf("machine-pools", (found) => {
      found.cluster.status.controlPlane.upgradePlan = [{ version: "v1.38.0" }];
      // A control plane whose version the model cannot read leaves the activities of its Cluster unread.
      found.controlPlane.spec.version = "latest";
    });

    expect(section.upgrade?.headline).toEqual({ state: "not-reported" });
  });

  it("has a headline that waits while an input of the model loads", () => {
    expect(topologyOf("upgrading", undefined, { pending: ["machines"] }).upgrade?.headline).toEqual({
      state: "pending",
    });
  });
});

describe("the stage of a part (P12)", () => {
  // The control plane of `upgrading`, whose Cluster is Upgrading whatever its versions say.
  function controlPlaneAt(wanted: string, ...reported: string[]) {
    return controlPlaneOf("upgrading", ({ controlPlane }) => {
      controlPlane.spec.version = wanted;
      controlPlane.status.versions = reported.map((version) => ({ version, replicas: 1 }));
    });
  }

  it("of a control plane is in progress when the model gives it Upgrading, with no tooltip", () => {
    const part = controlPlaneAt(AT, BEFORE);

    expect(part.object.state === "found" && part.object.activity.marks.map(({ word }) => word)).toContain("Upgrading");
    expect(part.stage).toEqual({ state: "in-progress", words: "in progress", tooltip: undefined });
  });

  it.each([
    ["a version reported above the one asked", AT, "v1.38.0", "done"],
    ["a downgrade below the version asked of it", BEFORE, AT, "not-yet"],
    ["a version that does not parse", "latest", BEFORE, "not-yet"],
    ["a difference of build metadata alone", AT, "v1.37.0+build.1", "done"],
  ])("of a control plane follows the model, which gives it none for %s", (_, wanted, reported, state) => {
    const part = controlPlaneAt(wanted, reported);

    expect(part.object.state === "found" && part.object.activity.marks.map(({ word }) => word)).not.toContain(
      "Upgrading",
    );
    expect(part.versions?.text).toBe(`wanted ${wanted}, reported ${reported}: 1`);
    expect(part.stage?.state).toBe(state);
  });

  it("of the workers is in progress while a version reported is another, toward a step and toward the version asked", () => {
    const step = topologyOf("topology-states");
    const last = topologyOf("topology-states", (found) => {
      for (const name of ["md-0", "mp-0"]) found.worker(name).spec.template.spec.version = AT;
    });

    for (const section of [step, last]) {
      expect(entryOf(section, "md-0").stage).toEqual({
        state: "in-progress",
        words: "in progress",
        tooltip: TOPOLOGY_WORDS.inProgressNote.MachineDeployment,
      });
      expect(entryOf(section, "mp-0").stage).toEqual({
        state: "in-progress",
        words: "in progress",
        tooltip: TOPOLOGY_WORDS.inProgressNote.MachinePool,
      });
    }
    // A MachinePool in progress beside a MachineDeployment in progress, and none held for one of the other kind.
    expect(step.parts.map(({ heldBy }) => heldBy)).toEqual([undefined, undefined, undefined, undefined]);
  });

  it("is done at the version asked, and at the step when the object asks that of the annotation", () => {
    const section = topologyOf("topology-states", (found) => {
      for (const [name, version] of [
        ["md-0", BEFORE],
        ["md-1", AT],
      ]) {
        found.worker(name).spec.template.spec.version = version;
        found.worker(name).status.versions = [{ version, replicas: 1 }];
      }
    });

    expect(section.parts[0].stage).toEqual({ state: "at-step", words: "at the step v1.36.4", tooltip: undefined });
    expect(entryOf(section, "md-0").stage).toEqual({
      state: "at-step",
      words: "at the step v1.36.4",
      tooltip: undefined,
    });
    expect(entryOf(section, "md-1").stage).toEqual({ state: "done", words: "done", tooltip: undefined });
    // The step of a last step is the version asked: a part there is done.
    expect(topologyOf("topology-deferred").parts[0].stage?.state).toBe("done");
  });

  it("is not yet otherwise, with the annotation at another version and with none, with its tooltip on the workers", () => {
    const notYet = { state: "not-yet", words: "not yet", tooltip: TOPOLOGY_WORDS.notYetNote };

    expect(entryOf(topologyOf("topology-states"), "md-1").stage).toEqual(notYet);

    const [controlPlane, md] = topologyOf("topology-hook-blocked").parts;

    expect(md.stage).toEqual(notYet);
    expect(controlPlane.stage).toEqual({ ...notYet, tooltip: undefined });
    expect(TOPOLOGY_WORDS.notYetNote).toContain("as many MachineDeployments, and as many MachinePools,");
    expect(TOPOLOGY_WORDS.notYetNote).toContain("one of each kind where the Cluster does not set it");
  });

  it("of an object of the workers that reports no version is that of the version that it asks", () => {
    const section = topologyOf("topology-states", (found) => {
      for (const name of ["md-0", "md-1", "mp-0"]) delete found.worker(name).status.versions;
      found.worker("mp-0").spec.template.spec.version = AT;
    });

    expect(stagesOf(section)).toEqual({
      [CONTROL_PLANE]: "at the step v1.36.4",
      "md-0": "at the step v1.36.4",
      "md-1": "not yet",
      "mp-0": "done",
    });
  });

  it("of an object of the workers that asks no version is not yet, and never in progress", () => {
    const section = topologyOf("topology-states", (found) => {
      delete found.worker("md-0").spec.template.spec.version;
    });

    expect(entryOf(section, "md-0").stage?.state).toBe("not-yet");
  });

  it("takes the version that an entry pins, of Cluster API v1.15, in the place of that of the topology", () => {
    const pinned = (held: boolean) =>
      topologyOf("healthy", (found) => {
        const [entry] = found.topology.workers.machineDeployments;
        const md = found.worker("md-0");

        PLANNED(found);
        entry.version = BEFORE;
        if (!held) return;
        md.spec.template.spec.version = BEFORE;
        md.status.versions = [{ version: BEFORE, replicas: 2 }];
      });

    expect(entryOf(pinned(true), "md-0")).toMatchObject({ pinned: BEFORE, stage: { state: "done" } });
    expect(entryOf(pinned(false), "md-0")).toMatchObject({ pinned: BEFORE, stage: { state: "not-yet" } });
    expect(entryOf(topologyOf("healthy"), "md-0").pinned).toBeUndefined();
  });

  it("keeps the upgrade off for an entry that pins its version, whether its object asks it or that of the topology", () => {
    // The object that the controller of v1.15.1, which does not read the field, leaves at the version of the topology.
    const unread = topologyOf("healthy", (found) => {
      found.topology.workers.machineDeployments[0].version = BEFORE;
    });

    expect(unread.upgrade).toBeUndefined();
    expect(entryOf(unread, "md-0")).toMatchObject({ pinned: BEFORE, versions: { text: AT }, stage: undefined });
    expect(
      topologyOf("healthy", (found) => {
        found.topology.workers.machineDeployments[0].version = BEFORE;
        found.worker("md-0").spec.template.spec.version = BEFORE;
        found.worker("md-0").status.versions = [{ version: BEFORE, replicas: 2 }];
      }).upgrade,
    ).toBeUndefined();
  });
});

describe("the variables and the hooks (P1, P11)", () => {
  it("are the names that the Cluster sets, and those of the spec and of the status of the class that it does not", () => {
    const section = topologyOf("topology-states");

    expect(section.variableNames).toEqual(["registryMirror", "nodeProfile", "controlPlanePort", "nodeBanner"]);
    expect(section.unsetNames).toEqual(["maintenance", "auditLevel"]);
    expect(topologyOf("healthy").unsetNames).toEqual([]);
  });

  it("say nothing of what is not set when the view did not read the class", () => {
    const section = topologyOf("topology-states", undefined, { failures: { clusterClasses: [REFUSED] } });

    expect(section.variableNames).toHaveLength(4);
    expect(section.unsetNames).toBeUndefined();
  });

  it("hold no value of a variable, of an override or of a default", () => {
    expect(JSON.stringify(topologyOf("topology-states"))).not.toContain("never-shown-");
  });

  it("give the items of the annotation of the hooks, none without it", () => {
    expect(topologyOf("topology-states").hooks).toEqual([
      { name: "AfterClusterUpgrade", known: true },
      { name: "AfterWorkersUpgrade", known: true },
    ]);
    expect(topologyOf("healthy").hooks).toEqual([]);
  });
});
