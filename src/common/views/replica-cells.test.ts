import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { contextOf, withCondition, withMetadata, withSpec, withStatus } from "../../../test/status-objects";
import { conditionsOf, statusOf } from "../status/index";
import {
  clusterCell,
  countersOf,
  fractionOf,
  MACHINE_DEPLOYMENT_WORKERS,
  MACHINE_POOL_WORKERS,
  NOT_WRITTEN,
  replicaHealthCell,
  replicasSetByOwner,
  replicasSetByTopology,
  replicasStatusCell,
  versionCell,
} from "./replica-cells";
import { REPLICA_WORDS } from "./words";

import type { ClusterObject, KubeObjectData } from "../status/index";
import type { MachineClusterInput } from "./context";

// The cases of the cells that the kinds with replicas share (SPEC-0009, "Tests", "Unit", P3, P8; SPEC-0010, P5, P7), on
// the MachineDeployments and the MachineSets of the fixtures of SPEC-0002, and on objects that a case changes for what
// no set holds. The same cells on a MachinePool, with the unit that its field gives and "set outside Cluster API", are
// in `machine-pool-cells.test.ts`, and those of each MachineSet of the fixtures in `machine-set-cells.test.ts`.

const HEALTHY = "freelens-capi-healthy";

// The one MachineDeployment of a set, or the one of a name.
function deploymentOf(state: string, name?: string): KubeObjectData {
  const found = ofKind<KubeObjectData>(fixtureSet(state), "MachineDeployment").filter(
    (object) => name === undefined || (object.metadata as { name?: string }).name === name,
  );

  if (found.length !== 1) throw new Error(`${found.length} MachineDeployments in ${state}`);
  return found[0];
}

function clusterOf(state: string): ClusterObject {
  const [cluster] = ofKind<ClusterObject>(fixtureSet(state), "Cluster");

  if (cluster === undefined) throw new Error(`no Cluster in ${state}`);
  return cluster;
}

const deployment = deploymentOf("healthy");
const cluster = clusterOf("healthy");
const setBy = (object: KubeObjectData, given: MachineClusterInput) =>
  replicasSetByTopology(object, given, MACHINE_DEPLOYMENT_WORKERS);
const withLabels = (labels: Record<string, string>) => withMetadata(deployment, { labels });
const withAnnotations = (annotations: Record<string, string>) => withMetadata(deployment, { annotations });
const withTopology = (topology: unknown): MachineClusterInput => ({ object: withSpec(cluster, { topology }) });
const withWorkers = (...machineDeployments: unknown[]) => withTopology({ workers: { machineDeployments } });

describe("who sets the replicas (P8)", () => {
  it("says set by the topology of its Cluster, a link, when the entry of the topology sets replicas", () => {
    expect(setBy(deployment, { object: cluster })).toEqual({
      answers: [{ text: "set by the topology of its Cluster", tooltip: [], target: "cluster" }],
      text: "set by the topology of its Cluster",
      tooltip: [],
      bounds: undefined,
      search: ["set by the topology of its Cluster"],
      pending: false,
    });
    // An entry that sets 0 sets them: the field is there.
    expect(setBy(deployment, withWorkers({ class: "default-worker", name: "md-0", replicas: 0 })).text).toBe(
      "set by the topology of its Cluster",
    );
  });

  // SPEC-0018, P9: the row Desired says it, and no list nor search.
  it("holds the number that the entry asks for, only while the object has another, or none", () => {
    const answerTo = (object: KubeObjectData, replicas: unknown) =>
      setBy(object, withWorkers({ class: "default-worker", name: "md-0", replicas }));
    const SET = "set by the topology of its Cluster";

    expect(answerTo(deployment, 5)).toEqual({
      answers: [{ text: SET, tooltip: [], target: "cluster", asks: 5 }],
      text: SET,
      tooltip: [],
      bounds: undefined,
      search: [SET],
      pending: false,
    });
    expect(answerTo(deployment, 0).answers).toMatchObject([{ asks: 0 }]);
    expect(answerTo(withSpec(deployment, { replicas: undefined }), 1).answers).toMatchObject([{ asks: 1 }]);
    for (const same of [
      answerTo(withSpec(deployment, { replicas: 5 }), 5),
      answerTo(withSpec(deployment, { replicas: 0 }), 0),
      answerTo(deployment, undefined),
      answerTo(deployment, "5"),
    ]) {
      expect(same.answers[0]).not.toHaveProperty("asks");
    }
  });

  it("holds none on the MachineDeployments and the MachinePools of the fixtures, whose topology gave its number", () => {
    for (const state of STATES) {
      const objects = fixtureSet(state);

      for (const workers of [MACHINE_DEPLOYMENT_WORKERS, MACHINE_POOL_WORKERS]) {
        for (const object of ofKind<KubeObjectData>(objects, workers.kind)) {
          const of = ofKind<ClusterObject>(objects, "Cluster").find(
            ({ metadata }) => metadata.name === (object.spec as { clusterName?: string }).clusterName,
          );

          if (of === undefined) continue;
          for (const answer of replicasSetByTopology(object, { object: of }, workers).answers) {
            expect(answer, `${state} ${object.kind}`).not.toHaveProperty("asks");
          }
        }
      }
    }
  });

  it("says not set by the topology when the entry leaves them unset", () => {
    for (const unset of [{}, { replicas: null }]) {
      expect(setBy(deployment, withWorkers({ class: "default-worker", name: "md-0", ...unset }))).toMatchObject({
        answers: [{ text: "not set by the topology", tooltip: [] }],
        text: "not set by the topology",
        tooltip: [],
      });
    }
  });

  it("says no entry of the topology found, with which of the three holds: no topology, no label, no entry", () => {
    const none = (object: KubeObjectData, given: MachineClusterInput) => {
      const answer = setBy(object, given);

      expect(answer).toMatchObject({
        answers: [{ text: "no entry of the topology found", tooltip: answer.tooltip }],
        text: "no entry of the topology found",
        pending: false,
      });
      return answer.tooltip;
    };

    expect(none(deployment, withTopology(undefined))).toEqual(["Its Cluster has no topology."]);
    expect(none(withLabels({ "topology.cluster.x-k8s.io/owned": "" }), { object: cluster })).toEqual([
      "The MachineDeployment carries no label topology.cluster.x-k8s.io/deployment-name.",
    ]);
    expect(none(deployment, withWorkers({ class: "default-worker", name: "md-1", replicas: 2 }))).toEqual([
      "No item of spec.topology.workers.machineDeployments of its Cluster is named md-0.",
    ]);
    // The workers of the pools are another list, and an entry of theirs of the same name is not one of this kind.
    expect(none(deployment, withTopology({ workers: { machinePools: [{ name: "md-0", replicas: 2 }] } }))).toHaveLength(
      1,
    );
  });

  it("says Not read. with why when the view did not read the Cluster, never another answer", () => {
    const why = {
      held: "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
      "not-read": `The Clusters of the namespace ${HEALTHY} are not read: it is not selected in the namespace filter.`,
      "not-found": `No Cluster named ${HEALTHY} in the namespace ${HEALTHY}, which was read.`,
      "not-served": "This cluster serves no Cluster at cluster.x-k8s.io/v1beta2.",
    } as const;

    for (const given of ["held", "not-read", "not-found", "not-served"] as const) {
      expect(setBy(deployment, given)).toEqual({
        answers: [{ text: "Not read.", tooltip: [why[given]] }],
        text: "Not read.",
        tooltip: [why[given]],
        bounds: undefined,
        search: ["Not read."],
        pending: false,
      });
    }
  });

  it("gives no answer while the Clusters load, and says that it is pending, never Not read.", () => {
    expect(setBy(deployment, "pending")).toEqual({
      answers: [],
      text: undefined,
      tooltip: [],
      bounds: undefined,
      search: [],
      pending: true,
    });
  });

  it("gives no answer for an object that no topology owns, whatever its Cluster and the name that it carries", () => {
    const unowned = deploymentOf("without-topology");
    const named = withLabels({ "topology.cluster.x-k8s.io/deployment-name": "md-0" });

    expect(setBy(unowned, { object: clusterOf("without-topology") })).toEqual({
      answers: [],
      text: undefined,
      tooltip: [],
      bounds: undefined,
      search: [],
      pending: false,
    });
    for (const given of [{ object: cluster }, "pending", "held"] as const) {
      expect(setBy(named, given)).toMatchObject({ answers: [], pending: false });
    }
  });

  it("shows the bounds of an autoscaler with both annotations, with one, N/A for the other, and none with neither", () => {
    const min = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
    const max = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";
    const both = setBy(deploymentOf("rollout-states", "freelens-capi-rollout-states-percentages"), {
      object: clusterOf("rollout-states"),
    });

    expect(both).toEqual({
      answers: [],
      text: undefined,
      tooltip: [],
      bounds: {
        text: "Autoscaler bounds: 1 to 5",
        tooltip:
          "The bounds are those that the annotations of the object give to an autoscaler. The view does not read whether one runs.",
      },
      search: ["Autoscaler bounds: 1 to 5"],
      pending: false,
    });
    expect(setBy(withAnnotations({ [min]: "2" }), { object: cluster }).bounds?.text).toBe(
      "Autoscaler bounds: 2 to N/A",
    );
    expect(setBy(withAnnotations({ [max]: "9" }), { object: cluster }).bounds?.text).toBe(
      "Autoscaler bounds: N/A to 9",
    );
    // The bounds stand beside the answer of the topology, each value as written.
    expect(setBy(withAnnotations({ [min]: "a few", [max]: "5" }), { object: cluster })).toMatchObject({
      text: "set by the topology of its Cluster",
      bounds: { text: "Autoscaler bounds: a few to 5" },
      search: ["set by the topology of its Cluster", "Autoscaler bounds: a few to 5"],
    });
    expect(setBy(deployment, { object: cluster }).bounds).toBeUndefined();
  });
});

// The one MachineSet of a set.
function setOf(state: string): KubeObjectData {
  const [set, ...others] = ofKind<KubeObjectData>(fixtureSet(state), "MachineSet");

  if (set === undefined || others.length > 0) throw new Error(`not one MachineSet in ${state}`);
  return set;
}

describe("who sets the replicas of a MachineSet (P8)", () => {
  const min = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
  const max = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";
  const annotated = (annotations: Record<string, string>) => withMetadata(setOf("healthy"), { annotations });

  it("says set by its MachineDeployment while one controls it, and no bounds, whatever its annotations", () => {
    for (const set of [setOf("healthy"), annotated({ [min]: "1", [max]: "5" })]) {
      expect(replicasSetByOwner(set, true)).toEqual({
        answers: [{ text: "set by its MachineDeployment", tooltip: [], target: "controller" }],
        text: "set by its MachineDeployment",
        tooltip: [],
        bounds: undefined,
        search: ["set by its MachineDeployment"],
        pending: false,
      });
    }
  });

  it("says in the tooltip why its MachineDeployment is not read, for the caller that gives it, and nothing of it while none controls it", () => {
    const why = ["The MachineDeployments of this namespace are still loading."];

    expect(replicasSetByOwner(setOf("healthy"), true, why)).toMatchObject({
      answers: [{ text: "set by its MachineDeployment", tooltip: why, target: "controller" }],
      tooltip: why,
      search: ["set by its MachineDeployment"],
    });
    expect(replicasSetByOwner(setOf("no-status"), false, why).tooltip).toEqual([]);
  });

  it("gives no answer while none controls it, with the bounds of its own annotations, each as written", () => {
    const none = { answers: [], text: undefined, tooltip: [], pending: false };

    expect(replicasSetByOwner(setOf("no-status"), false)).toEqual({ ...none, bounds: undefined, search: [] });
    expect(replicasSetByOwner(annotated({ [min]: "1", [max]: "5" }), false)).toMatchObject({
      ...none,
      bounds: { text: "Autoscaler bounds: 1 to 5" },
      search: ["Autoscaler bounds: 1 to 5"],
    });
    expect(replicasSetByOwner(annotated({ [min]: "a few" }), false).bounds?.text).toBe(
      "Autoscaler bounds: a few to N/A",
    );
    expect(replicasSetByOwner(annotated({ [max]: "5" }), false).bounds?.text).toBe("Autoscaler bounds: N/A to 5");
  });
});

describe("the counters (The lists, Replicas and Up to date)", () => {
  it("gives every counter, the desired from the spec, each with its number and in the unit of what it counts", () => {
    expect(countersOf(deploymentOf("rolling-out"), "Machines")).toEqual([
      { label: "Desired", count: 2, value: "2 Machines" },
      { label: "Current", count: 3, value: "3 Machines" },
      { label: "Ready", count: 2, value: "2 Machines" },
      { label: "Available", count: 2, value: "2 Machines" },
      { label: "Up to date", count: 1, value: "1 Machine" },
    ]);
    expect(countersOf(deployment, "replicas").map(({ value }) => value)).toEqual(Array(5).fill("2 replicas"));
  });

  it("says N/A, not written yet, for a counter that is not written, and never 0", () => {
    const bare = countersOf(deploymentOf("no-status"), "Machines");
    const one = countersOf(withStatus(deployment, { upToDateReplicas: undefined, readyReplicas: 0 }), "Machines");

    expect(bare[0]).toEqual({ label: "Desired", count: 2, value: "2 Machines" });
    expect(bare.slice(1).map(({ count, value }) => [count, value])).toEqual(
      Array(4).fill([undefined, "N/A, not written yet"]),
    );
    expect(one.map(({ value }) => value)).toEqual([
      "2 Machines",
      "2 Machines",
      "0 Machines",
      "2 Machines",
      "N/A, not written yet",
    ]);
    expect(NOT_WRITTEN).toBe(`N/A, ${REPLICA_WORDS.notWritten}`);
  });

  it("writes a number of the desired, N/A in the place of the one that is not written, and N/A alone with neither", () => {
    expect(fractionOf(2, 3).text).toBe("2/3");
    expect(fractionOf(0, 0).text).toBe("0/0");
    expect(fractionOf(undefined, 3).text).toBe("N/A/3");
    expect(fractionOf(2, undefined).text).toBe("2/N/A");
    expect(fractionOf(undefined, undefined).text).toBe("N/A");
  });

  it("sorts by the number, then by the desired, one that is not written last (SPEC-0004, P28)", () => {
    const last = Number.POSITIVE_INFINITY;

    expect(fractionOf(2, 3).sort).toEqual([2, 3]);
    expect(fractionOf(undefined, 3).sort).toEqual([last, 3]);
    expect(fractionOf(2, undefined).sort).toEqual([2, last]);
    expect(fractionOf(undefined, undefined).sort).toEqual([last, last]);
  });
});

describe("the Version cell (P3)", () => {
  const reporting = (...versions: (readonly [string, number | undefined])[]) =>
    withStatus(deployment, { versions: versions.map(([version, replicas]) => ({ version, replicas })) });

  it("shows the version wanted alone when no other is reported, with both and the count in its tooltip", () => {
    expect(versionCell(deployment, "Machines")).toEqual({
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: ["v1.37.0"],
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 2 Machines"],
    });
    expect(versionCell(deployment, "replicas").tooltip[1]).toBe("Reported: v1.37.0: 2 replicas");
    // The number alone while the unit is not known.
    expect(versionCell(deployment, "pending").tooltip[1]).toBe("Reported: v1.37.0: 2");
  });

  it("shows both when a version other than the one wanted is reported, alone or beside it", () => {
    expect(versionCell(reporting(["v1.36.4", 2]), "Machines").text).toBe("wanted v1.37.0, reported v1.36.4");
    expect(versionCell(reporting(["v1.36.4", 1], ["v1.37.0", 1]), "Machines")).toMatchObject({
      text: "wanted v1.37.0, reported v1.36.4, v1.37.0",
      tooltip: ["Wanted: v1.37.0", "Reported: v1.36.4: 1 Machine, v1.37.0: 1 Machine"],
    });
  });

  it("keeps the versions reported in the order of the status, as written, also in a list that is not sorted", () => {
    const cell = versionCell(reporting(["v1.37.0", 1], ["not-a-version", 1], ["v1.36.4", 2]), "Machines");

    expect(cell.text).toBe("wanted v1.37.0, reported v1.37.0, not-a-version, v1.36.4");
    expect(cell.reported).toEqual(["v1.37.0", "not-a-version", "v1.36.4"]);
    expect(cell.tooltip[1]).toBe("Reported: v1.37.0: 1 Machine, not-a-version: 1 Machine, v1.36.4: 2 Machines");
  });

  it("shows a version reported that differs by its build metadata alone as another one", () => {
    expect(versionCell(reporting(["v1.37.0+build.1", 2]), "Machines").text).toBe(
      "wanted v1.37.0, reported v1.37.0+build.1",
    );
  });

  it("shows the version wanted with none reported, and says in its tooltip that none is written yet", () => {
    expect(versionCell(deploymentOf("no-status"), "Machines")).toEqual({
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: [],
      tooltip: ["Wanted: v1.37.0", "Reported: N/A, not written yet"],
    });
    // An entry with no count is a version with no number after it.
    expect(versionCell(reporting(["v1.37.0", undefined]), "Machines").tooltip[1]).toBe("Reported: v1.37.0");
  });

  // A MachineDeployment scaled to 0, as the project writes it: every counter 0 and no `status.versions`.
  const scaledToNone = withStatus(withSpec(deployment, { replicas: 0 }), {
    replicas: 0,
    readyReplicas: 0,
    availableReplicas: 0,
    upToDateReplicas: 0,
    versions: undefined,
  });

  it("says that no Machine reports a version for an object that counts none, and never that it is not written yet", () => {
    // The MachineSet that a restart made under `OnDelete`, with no Machine, as the project wrote it.
    const [empty] = ofKind<KubeObjectData>(fixtureSet("rollout-states"), "MachineSet").filter(
      (object) => (object.metadata as { name?: string }).name === "freelens-capi-rollout-states-on-delete-9tgkt",
    );

    for (const object of [scaledToNone, empty]) {
      expect(
        countersOf(object, "Machines")
          .slice(1)
          .map(({ value }) => value),
      ).toEqual(Array(4).fill("0 Machines"));
      expect(versionCell(object, "Machines")).toEqual({
        text: "v1.37.0",
        wanted: "v1.37.0",
        reported: [],
        tooltip: ["Wanted: v1.37.0", "Reported: N/A, no Machine reports a version"],
      });
    }
  });

  it("says it in the word of what the counters count, and with no such word while it is pending", () => {
    expect(versionCell(scaledToNone, "replicas").tooltip[1]).toBe("Reported: N/A, no replica reports a version");
    expect(versionCell(scaledToNone, "pending").tooltip[1]).toBe("Reported: N/A, no version is reported");
  });

  it("names the field that is not written for an object that counts Machines, as before Cluster API v1.14", () => {
    const before = withStatus(deployment, { versions: undefined });

    for (const unit of ["Machines", "replicas", "pending"] as const) {
      expect(versionCell(before, unit).tooltip[1]).toBe("Reported: N/A, status.versions is not written");
    }
  });

  it("says not written yet while no counter is written, also with the rest of the status there", () => {
    // The first status of a MachineDeployment, before a MachineSet of it reports.
    const first = withStatus(deploymentOf("no-status"), { observedGeneration: 1, phase: "ScalingUp" });

    expect(versionCell(first, "Machines").tooltip[1]).toBe("Reported: N/A, not written yet");
  });

  it("shows N/A when no version is wanted, or an empty one, with not set in its tooltip", () => {
    for (const version of [undefined, ""]) {
      const cell = versionCell(withSpec(deployment, { template: { spec: { version } } }), "Machines");

      expect(cell.text).toBe("N/A");
      expect(cell.wanted).toBeUndefined();
      expect(cell.reported).toEqual(["v1.37.0"]);
      expect(cell.tooltip).toEqual(["Wanted: not set", "Reported: v1.37.0: 2 Machines"]);
    }
  });
});

describe("the Cluster cell (The lists, Cluster)", () => {
  it("is a link to the Cluster that the view read, sorted by the pair of the Cluster and the name (P6)", () => {
    expect(clusterCell(deployment, { object: cluster })).toEqual({
      text: HEALTHY,
      link: true,
      tooltip: undefined,
      sort: [HEALTHY, "freelens-capi-healthy-md-0-m9x7h"],
    });
  });

  it("is text with why when the view did not read the Cluster (SPEC-0004, P18)", () => {
    expect(clusterCell(deployment, "not-found")).toEqual({
      text: HEALTHY,
      link: false,
      tooltip: `No Cluster named ${HEALTHY} in the namespace ${HEALTHY}, which was read.`,
      sort: [HEALTHY, "freelens-capi-healthy-md-0-m9x7h"],
    });
    for (const given of ["pending", "held", "not-read", "not-served"] as const) {
      expect(clusterCell(deployment, given)).toMatchObject({ text: HEALTHY, link: false });
      expect(clusterCell(deployment, given).tooltip).toMatch(/Cluster/);
    }
  });

  it("is N/A with why for an object that names no Cluster, sorted after every name", () => {
    for (const clusterName of [undefined, ""]) {
      const cell = clusterCell(withSpec(deployment, { clusterName }), "not-found");

      expect(cell).toMatchObject({ text: "N/A", link: false, tooltip: "spec.clusterName is not set" });
      expect(cell.sort[0] > "zzz").toBe(true);
    }
  });
});

describe("the Condition of an object that is deleting (The lists, Condition)", () => {
  const rowOf = (object: KubeObjectData) => ({
    status: statusOf(object, { now: CAPTURE }),
    conditions: conditionsOf(object, { now: CAPTURE }),
    controllersReadOnce: undefined,
  });

  it("names the kind that the caller gives while Deleting has no message, else the first line of that message", () => {
    const deleting = setOf("deleting");
    const silent = withCondition(deleting, "Deleting", { message: "" });
    const said = withCondition(deleting, "Deleting", { message: "Deleting 2 Machines\n* Machine one" });

    for (const kind of ["MachineDeployment", "MachineSet"]) {
      expect(replicaHealthCell(kind, rowOf(silent)).lines).toEqual([`No health: the ${kind} is deleting`]);
      expect(replicaHealthCell(kind, rowOf(said)).lines).toEqual(["Deleting 2 Machines"]);
      // An object with a health has none of these lines.
      expect(replicaHealthCell(kind, rowOf(setOf("healthy"))).lines).toEqual([]);
    }
  });
});

describe("the Status of an object whose health rests on its replicas (The lists, Status; SPEC-0005, P10)", () => {
  // Every input of the model of a MachineSet given, so that its notes are those of the object alone.
  const context = contextOf({ cluster, machines: [], healthChecks: [] });
  const cellOf = (object: KubeObjectData) =>
    replicasStatusCell(statusOf(object, context), conditionsOf(object, context));
  const flat = (...texts: readonly string[]) => texts.map((text) => ({ indentation: 0, text }));

  it("counts the available of those asked, N/A in the place of a count that is not written", () => {
    const set = setOf("healthy");

    expect(cellOf(set).text).toBe("2 of 2 Machines available");
    expect(cellOf(withStatus(set, { availableReplicas: undefined })).text).toBe("N/A of 2 Machines available");
    expect(cellOf(withSpec(set, { replicas: undefined })).text).toBe("2 of N/A Machines available");
    expect(cellOf(set).reported).toBe(true);
  });

  it("has MachinesReady with its message under the text, for the conditions that the caller gives alone", () => {
    const set = setOf("healthy");
    const text = "2 of 2 Machines available";
    const failing = withCondition(set, "MachinesReady", { status: "False", reason: "NotReady", message: "* one" });

    expect(cellOf(set).lines).toEqual(flat(text, "MachinesReady: True, Ready"));
    expect(cellOf(failing).lines).toEqual(flat(text, "MachinesReady: False, NotReady", "* one"));
    expect(cellOf(withStatus(set, { conditions: undefined })).lines).toEqual(flat(text));
    expect(replicasStatusCell(statusOf(failing, context), undefined).lines).toEqual(flat(text));
  });

  it("is N/A with why for an object with no health: one that is deleting, and one of a kind with no status", () => {
    const template = {
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "KubeadmConfigTemplate",
      metadata: { name: "a-template", namespace: "default" },
    } as KubeObjectData;

    expect(cellOf(setOf("deleting"))).toEqual({
      text: "N/A",
      lines: flat("No health: it is deleting. The stage of its deletion is in its details."),
      reported: true,
    });
    expect(cellOf(template)).toEqual({ text: "N/A", lines: flat("Its kind has no status."), reported: true });
  });

  it("is N/A with the note of the model for one whose status is of the wrong type, on which no health rests", () => {
    const wrong = { ...setOf("healthy"), status: "text" } as unknown as KubeObjectData;

    expect(cellOf(wrong)).toEqual({
      text: "N/A",
      lines: flat("The field status holds a value of the wrong type, read as unknown."),
      reported: true,
    });
  });
});
