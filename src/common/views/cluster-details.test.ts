import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, REFUSAL, source } from "../../../test/provider-sources";
import { descriptorOf, hostObjects, objectsOfStates, readsOf, sourceOf } from "../../../test/view-sources";
import { Cluster } from "../../renderer/api/cluster/cluster-v1beta2";
import { CONTEXT_MODELS, TREE_MODELS } from "../../renderer/api/context/context-models";
import { parseConditionMessage } from "../parsers/condition-message";
import {
  clusterDetailsOf,
  endpointTextOf,
  isClusterApiObject,
  messageLines,
  noteWords,
  pauseFormOf,
  readFailuresOf,
  subjectKindsOf,
  subjectTarget,
  UNREAD_WORDS,
  weightTone,
} from "./cluster-details";
import { clusterPartsOf, indexContext, StatusMemo } from "./context";
import { NO_READS, reduceReads } from "./read-state";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { ClusterObject, Note } from "../status/index";
import type { ClusterDetails } from "./cluster-details";
import type { ReadEvent } from "./read-state";

// The pure functions of the details of a Cluster (SPEC-0004, "The details", P17, P18, P27): the words of the notes of
// the model, the tone of a weight, the form of a pause, the objects of Cluster API that stay text, the names of a
// subject whatever the number of its kind, the parts and their counters, and the reads that failed in the namespace of
// the Cluster; and what they say of the Machines for the page of their kind (SPEC-0008, P2, "Changes to the approved
// specs"): the count of each link "n Machines", the rows that are Machines, and a Machine named in a message; and of
// the MachineDeployments, the MachineSets, the MachinePools and the MachineHealthChecks, for the doors of the Workers to
// the pages of theirs (SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry"; SPEC-0013, P12).

type Fields = Record<string, any>;

function detailsOf(states: string[], change?: (cluster: Fields) => void, options = {}): ClusterDetails {
  const objects = objectsOfStates(states);
  const cluster = objects.find((object) => object.kind === "Cluster") as unknown as Fields;

  change?.(cluster);

  const source = sourceOf(objects, options);
  const index = indexContext(source.objects());
  const parts = clusterPartsOf(index, cluster as unknown as ClusterObject, CAPTURE, new StatusMemo());

  return clusterDetailsOf(
    parts,
    index,
    readFailuresOf(source.reads, source.kinds(), cluster.metadata.namespace),
    source
      .clusters()
      .items.filter((item) => item.metadata?.namespace === cluster.metadata.namespace)
      .map((item) => item.metadata?.name ?? ""),
  );
}

// The control plane of the Cluster of `healthy`, as the parameter `owner` of the page of the Machines names it.
const HEALTHY_CONTROL_PLANE = {
  group: "controlplane.cluster.x-k8s.io",
  kind: "KubeadmControlPlane",
  namespace: "freelens-capi-healthy",
  name: "freelens-capi-healthy-d2lgq",
};

// The doors of the workers of the Cluster of `healthy` (SPEC-0009, P5), whose view read the objects of its set, or
// these.
function doorsOf(
  given: readonly KubeObject[] = fixtureSet("healthy"),
  options: SourceOptions = {},
  notServed: readonly ("machineDeployments" | "machineSets" | "healthChecks")[] = [],
) {
  const objects = hostObjects([...given]);
  const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;
  const none = { key: undefined, items: [] };
  const index = indexContext({
    ...sourceOf(objects, options).objects(),
    ...(notServed.includes("machineDeployments") ? { machineDeployments: none } : {}),
    ...(notServed.includes("machineSets") ? { machineSets: none } : {}),
    ...(notServed.includes("healthChecks") ? { healthChecks: none } : {}),
  });

  return countedDoors(clusterDetailsOf(clusterPartsOf(index, cluster, CAPTURE, new StatusMemo()), index, []));
}

// The doors of the workers to the kinds that the view of a Cluster reads: those to the MachineDrainRules and to the
// IPAddressClaims, which every Cluster has, last and with no count (SPEC-0013, P12; SPEC-0015, P13), have a case of
// their own.
function countedDoors({ workers }: ClusterDetails) {
  return workers.doors.filter(({ page }) => page !== "machine-drain-rules" && page !== "ip-addresses");
}

// An object of a kind beside that of `healthy`, a copy of it with a name of its own, changed by a function.
function anotherOf(
  kind: "MachineDeployment" | "MachineSet",
  change: (object: Fields) => void = () => undefined,
): KubeObject {
  const [object] = ofKind<KubeObject>(fixtureSet("healthy"), kind);
  const copy = structuredClone(object) as unknown as Fields;

  copy.metadata.name = "freelens-capi-healthy-md-1";
  change(copy);
  return copy as unknown as KubeObject;
}

describe("the notes of the model, in words (SPEC-0003, What it takes and returns)", () => {
  it.each<[Note, string | undefined]>([
    [
      { code: "input-not-given", input: "clusterClass" },
      "Not read, so not given to the status model: its ClusterClass, whose availability gates apply to it.",
    ],
    [
      { code: "input-not-given", input: "controllers" },
      "Not read, so not given to the status model: the availability of the controllers of its providers.",
    ],
    [
      { code: "field-unreadable", field: "status.phase" },
      "The field status.phase holds a value of the wrong type, read as unknown.",
    ],
    [{ code: "kind-unknown" }, "The status model does not know this kind."],
    [
      { code: "never-available", missing: ["spec.controlPlaneRef", "spec.infrastructureRef"] },
      "The project never reports this Cluster available: it has no managed topology, and no spec.controlPlaneRef and no spec.infrastructureRef.",
    ],
    [
      { code: "no-machine", deprecatedReady: undefined },
      "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
    ],
    [{ code: "applied-to-no-cluster" }, "This ClusterResourceSet applied to no Cluster."],
    [{ code: "no-contract-status" }, "No contract of the project names the status of this object."],
    [
      { code: "controller-unknown", provider: "cluster-api" },
      "The availability of the controller of cluster-api is not known.",
    ],
    [
      { code: "stale-condition", type: "ProviderUpgraded" },
      "ProviderUpgraded records a past failure: no issue, and at rest.",
    ],
    [{ code: "machines-differ-from-spec" }, "Its Machines differ from its spec while nothing rolls them out."],
    // On a Machine and on a MachineSet, whose owner can be rolling them out (SPEC-0003, P4).
    [{ code: "not-up-to-date", type: "UpToDate" }, "It is not up to date with its owner: UpToDate says why."],
    [
      { code: "not-up-to-date", type: "MachinesUpToDate" },
      "Its Machines are not up to date: MachinesUpToDate says why.",
    ],
    // The words of SPEC-0028, P9, on the control plane itself, and on its Cluster, which names it.
    [
      { code: "activities-not-written", types: ["RollingOut", "ScalingUp", "ScalingDown"] },
      "This control plane has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.",
    ],
    [
      {
        code: "activities-not-written",
        types: ["RollingOut", "ScalingUp", "ScalingDown"],
        controlPlane: { kind: "KamajiControlPlane", name: "freelens-capi-kamaji-healthy" },
      },
      "Its control plane, KamajiControlPlane freelens-capi-kamaji-healthy, has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.",
    ],
    // Shown in rows of their own, and next to the health.
    [{ code: "deprecated-failure", reason: "a", message: "b" }, undefined],
    [{ code: "machine-pools-unknown", count: 1 }, undefined],
    [
      { code: "deprecated-reason", type: "ResourcesApplied", reason: "ApplyFailed", time: { state: "absent" } },
      undefined,
    ],
  ])("say %j", (note, words) => {
    expect(noteWords(note)).toBe(words);
  });
});

// A Cluster that somebody deleted ten seconds before the capture, when nothing else of it is changed: the DELETE writes
// the deletion timestamp alone.
function deleted(cluster: Fields): void {
  cluster.metadata.deletionTimestamp = "2025-12-31T23:59:50Z";
}

// The `Deleting` condition of a Cluster of the fixtures, to change.
function deletingOf(cluster: Fields): Fields {
  const condition = cluster.status.conditions.find((one: Fields) => one.type === "Deleting");

  if (condition === undefined) throw new Error("No condition Deleting in the Cluster");
  return condition;
}

// The activities of the details, each with its mark and the words of its stage.
function stagesOf(details: ClusterDetails) {
  return details.status.activities.map(({ mark, stage }) => [mark.word, mark.state, stage?.words]);
}

describe("the stage of a deletion (SPEC-0004, The details, 1; SPEC-0026, P9, U5)", () => {
  const NONE = { words: "none written yet", lines: [] };

  it("is none written yet while Deleting is still False, as the project wrote it before the DELETE", () => {
    const details = detailsOf(["healthy"], (cluster) => {
      deleted(cluster);
      expect(deletingOf(cluster)).toMatchObject({ status: "False", reason: "NotDeleting" });
    });

    expect(details.status.activities.map(({ mark, stage }) => [mark.word, stage])).toEqual([["Deleting", NONE]]);
  });

  it("is none written yet with no condition Deleting, with no conditions and with no status", () => {
    const changes: ((cluster: Fields) => void)[] = [
      (cluster) => {
        const condition = deletingOf(cluster);

        cluster.status.conditions = cluster.status.conditions.filter((one: Fields) => one !== condition);
      },
      (cluster) => delete cluster.status.conditions,
      (cluster) => delete cluster.status,
    ];

    for (const change of changes) {
      const details = detailsOf(["healthy"], (cluster) => {
        deleted(cluster);
        change(cluster);
      });

      expect(details.status.activities.find(({ mark }) => mark.word === "Deleting")?.stage).toEqual(NONE);
    }
  });

  it("is none written yet on a Cluster that was paused and then deleted, by either form, Blocked with Paused beside it", () => {
    for (const [form, pause] of [
      ["spec.paused", (cluster: Fields) => (cluster.spec.paused = true)],
      ["annotation", (cluster: Fields) => (cluster.metadata.annotations = { "cluster.x-k8s.io/paused": "" })],
    ] as const) {
      const details = detailsOf(["healthy"], (cluster) => {
        deleted(cluster);
        pause(cluster);
      });
      const paused = details.status.activities.find(({ mark }) => mark.word === "Paused");

      expect(stagesOf(details)).toContainEqual(["Deleting", "Blocked", "none written yet"]);
      expect(paused).toMatchObject({ pause: form, stage: undefined });
    }
  });

  it("is the reason of Deleting with the lines of its message once the project wrote one", () => {
    const deleting = detailsOf(["deleting"]).status.activities.find(({ mark }) => mark.word === "Deleting")?.stage;
    const kamaji = detailsOf(["kamaji-deleting"]).status.activities.find(({ mark }) => mark.word === "Deleting")?.stage;

    expect(deleting?.words).toBe("WaitingForWorkersDeletion");
    expect(deleting?.lines[0]?.text).toBe("MachineDeployments: freelens-capi-deleting-md-0-8dcql");
    expect(kamaji?.words).toBe("WaitingForControlPlaneDeletion");
    expect(kamaji?.lines.map(({ text }) => text)).toEqual(["Waiting for KamajiControlPlane to be deleted"]);
  });

  it("is N/A for a Deleting that is True with no reason, and the reason of one that is Unknown", () => {
    const noReason = detailsOf(["deleting"], (cluster) => delete deletingOf(cluster).reason);
    const unknown = detailsOf(["deleting"], (cluster) =>
      Object.assign(deletingOf(cluster), {
        status: "Unknown",
        reason: "InternalError",
        message: "Please check controller logs for errors",
      }),
    );

    expect(stagesOf(noReason).find(([word]) => word === "Deleting")?.[2]).toBe("N/A");
    expect(stagesOf(unknown)).toContainEqual(["Deleting", "Unknown", "InternalError"]);
  });

  it("is on no Cluster that is not being deleted, and an upgrade keeps the reason of TopologyReconciled", () => {
    for (const state of ["healthy", "paused", "upgrading"]) {
      const { status } = detailsOf([state]);

      expect(status.activities.map(({ mark }) => mark.word)).not.toContain("Deleting");
      expect(JSON.stringify(status)).not.toContain("none written yet");
    }
    expect(stagesOf(detailsOf(["upgrading"])).find(([word]) => word === "Upgrading")?.[2]).toBe("ClusterUpgrading");
  });

  it("is of Deleting alone: an Upgrading with no condition, which the model gives to no Cluster today, has no stage", () => {
    const source = sourceOf(objectsOfStates(["upgrading"]));
    const index = indexContext(source.objects());
    const [cluster] = source.clusters().items;
    const parts = clusterPartsOf(index, cluster, CAPTURE, new StatusMemo());
    const { activities } = parts.row.status;

    if (activities.state !== "read") throw new Error("The activities of the Cluster were not read");

    const bare = activities.activities.map((activity) => ({ ...activity, condition: undefined }));
    const status = { ...parts.row.status, activities: { ...activities, activities: bare } };
    const details = clusterDetailsOf({ ...parts, row: { ...parts.row, status } }, index, [], []);

    expect(parts.row.conditions.state).toBe("read");
    expect(stagesOf(details)).toContainEqual(["Upgrading", undefined, undefined]);
  });

  it("is not said of conditions that could not be read, which say nothing of what is written", () => {
    const details = detailsOf(["healthy"], (cluster) => {
      deleted(cluster);
      cluster.status.conditions = "not a list";
    });
    const deleting = details.status.activities.find(({ mark }) => mark.word === "Deleting");

    expect(deleting).toBeDefined();
    expect(deleting?.stage).toBeUndefined();
  });
});

describe("the marks and the words of the details", () => {
  it("give each weight the tone of SPEC-0003, P31, a negative condition at rest never that of an issue", () => {
    expect(weightTone("Ok")).toBe("ok");
    expect(weightTone("Issue")).toBe("error");
    expect(weightTone("Activity")).toBe("info");
    expect(weightTone("At rest")).toBe("info");
    expect(weightTone("Unknown")).toBe("vague");
  });

  it("tell the form of a pause: spec.paused, the annotation, both, or none (SPEC-0003, P19)", () => {
    const cluster = (spec: Fields, annotations?: Fields) =>
      ({ kind: "Cluster", metadata: { name: "a", annotations }, spec }) as unknown as ClusterObject;

    expect(pauseFormOf(cluster({ paused: true }))).toBe("spec.paused");
    expect(pauseFormOf(cluster({}, { "cluster.x-k8s.io/paused": "" }))).toBe("annotation");
    expect(pauseFormOf(cluster({ paused: true }, { "cluster.x-k8s.io/paused": "true" }))).toBe("both");
    expect(pauseFormOf(cluster({ paused: false }, { other: "" }))).toBeUndefined();
  });

  it("tell the objects of Cluster API, every kind of R1, from those of a provider (P18; SPEC-0005, P5)", () => {
    for (const [group, kind] of [
      ["cluster.x-k8s.io", "MachineDeployment"],
      ["cluster.x-k8s.io", "ClusterClass"],
      ["controlplane.cluster.x-k8s.io", "KubeadmControlPlane"],
      ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"],
      ["bootstrap.cluster.x-k8s.io", "KubeadmConfig"],
      ["bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"],
      ["addons.cluster.x-k8s.io", "ClusterResourceSet"],
      ["addons.cluster.x-k8s.io", "ClusterResourceSetBinding"],
      ["ipam.cluster.x-k8s.io", "IPAddress"],
      ["ipam.cluster.x-k8s.io", "IPAddressClaim"],
      ["runtime.cluster.x-k8s.io", "ExtensionConfig"],
      ["clusterctl.cluster.x-k8s.io", "Provider"],
      ["operator.cluster.x-k8s.io", "CoreProvider"],
    ]) {
      expect(isClusterApiObject(group, kind), `${group}/${kind}`).toBe(true);
    }
    expect(isClusterApiObject("infrastructure.cluster.x-k8s.io", "DevCluster")).toBe(false);
    expect(isClusterApiObject("controlplane.example.com", "ExampleControlPlane")).toBe(false);
    // A kind of a provider in a group of Cluster API is of a provider (SPEC-0005, P5).
    expect(isClusterApiObject("bootstrap.cluster.x-k8s.io", "ExampleConfig")).toBe(false);
    expect(isClusterApiObject("controlplane.cluster.x-k8s.io", "ExampleControlPlane")).toBe(false);
  });

  it("say why a reference opens nothing, for every reason", () => {
    expect(Object.keys(UNREAD_WORDS).sort()).toEqual(
      [
        "definition-refused",
        "definition-failed",
        "no-known-version",
        "not-served",
        "kubeadm-configuration",
        "version-not-served",
        "kind-not-read",
        "not-found",
      ].sort(),
    );
  });

  it("read the names of the subject of a line, as the parser gives them, with the length of the subject", () => {
    const [line] = messageLines({
      state: "read",
      headline: "* Machines a, b: not ready",
      lines: [
        {
          written: "* Machines a, b: not ready",
          indentation: 0,
          bullet: true,
          text: "Machines a, b: not ready",
          subject: { form: "aggregate", text: "Machines a, b:", kind: "Machines", names: ["a", "b"], others: 0 },
          children: [],
        },
      ],
    });

    expect(line).toEqual({
      text: "Machines a, b: not ready",
      bullet: true,
      subject: { kind: "Machines", names: ["a", "b"], length: "Machines a, b:".length },
      children: [],
    });
  });

  it("link a Cluster named in a subject to its details, an object of Cluster API of the Cluster to its node in the tree, a Machine among them told as one, and the object of a provider that the Cluster names, when the view read them", () => {
    const details = detailsOf(["healthy"]);
    const devCluster = details.infrastructure?.reference;
    const controlPlane = details.controlPlane?.reference?.name ?? "";

    expect(subjectTarget(details, "Cluster", "freelens-capi-healthy")).toEqual({
      form: "cluster",
      namespace: "freelens-capi-healthy",
      name: "freelens-capi-healthy",
    });
    // A Cluster that the view did not read in the namespace is text.
    expect(subjectTarget(details, "Cluster", "another")).toEqual({ form: "text" });
    expect(subjectTarget(details, "DevCluster", devCluster?.name ?? "")).toEqual({
      form: "host",
      selfLink: devCluster?.selfLink,
    });
    expect(subjectTarget(details, "DevCluster", "not-this-one")).toEqual({ form: "text" });
    // The objects of Cluster API of the Cluster that the view read open the tree at their node (SPEC-0005, P5); a name
    // that the view did not read stays text. A Machine is told as one, with its namespace and its name beside its node,
    // for the view that opens it at its details on the page of the Machines (SPEC-0008, "Changes to the approved
    // specs").
    expect(subjectTarget(details, "Machine", "a-machine")).toEqual({ form: "text" });
    expect(subjectTarget(details, "Machine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg")).toEqual({
      form: "machine",
      namespace: "freelens-capi-healthy",
      name: "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      node: "cluster.x-k8s.io/Machine/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
    });
    expect(subjectTarget(details, "MachineDeployment", "freelens-capi-healthy-md-0-m9x7h")).toEqual({
      form: "tree",
      node: "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
    });
    expect(subjectTarget(details, "MachineSet", "freelens-capi-healthy-md-0-m9x7h-m5gtb")).toEqual({
      form: "tree",
      node: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
    });
    expect(subjectTarget(details, "KubeadmControlPlane", controlPlane)).toEqual({
      form: "tree",
      node: `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${controlPlane}`,
    });
    expect(subjectTarget(details, "KubeadmControlPlane", "another")).toEqual({ form: "text" });
  });

  it("leave as text a KubeadmControlPlane that the Cluster names and that the view did not read (SPEC-0005, P5)", () => {
    // healthy, the control plane reference of its Cluster naming a KubeadmControlPlane that its namespace does not
    // hold, as the case writes it.
    const gone = "freelens-capi-healthy-gone";
    const details = detailsOf(["healthy"], (cluster) => {
      cluster.spec.controlPlaneRef.name = gone;
    });

    expect(details.controlPlane?.reference?.name).toBe(gone);
    expect(subjectTarget(details, "KubeadmControlPlane", gone)).toEqual({ form: "text" });
  });

  it("write a kind as a subject writes it, alone and in the plural, the plural of each kind that the extension models being that of its definition in the capitals of the kind (SPEC-0005, P5)", () => {
    for (const model of [Cluster, ...CONTEXT_MODELS, ...TREE_MODELS]) {
      const [kind, plural] = subjectKindsOf(model.kind);

      expect(kind).toBe(model.kind);
      expect(plural.startsWith(model.kind), model.kind).toBe(true);
      expect(plural.toLowerCase(), model.kind).toBe(model.crd.plural);
    }
    expect(subjectKindsOf("ClusterClass")).toEqual(["ClusterClass", "ClusterClasses"]);
    expect(subjectKindsOf("IPAddress")).toEqual(["IPAddress", "IPAddresses"]);
    expect(subjectKindsOf("Machine")).toEqual(["Machine", "Machines"]);
  });

  it("tell a Machine from each name of a subject whatever the number of its kind, as the messages of rolling-out write its Machines, with its node for the tree (SPEC-0005, P5; SPEC-0008, Changes to the approved specs)", () => {
    const details = detailsOf(["rolling-out"]);
    const subjectOf = (type: string) =>
      details.conditions?.find((view) => view.condition.type === type)?.lines[0]?.subject;
    // One Machine that is not ready, `* Machine <name>:`, and two that are not up to date, `* Machines <a>, <b>:`, as
    // the parser gives them.
    const one = subjectOf("WorkerMachinesReady");
    const two = subjectOf("WorkerMachinesUpToDate");

    expect(one?.kind).toBe("Machine");
    expect(one?.names).toHaveLength(1);
    expect(two?.kind).toBe("Machines");
    expect(two?.names).toHaveLength(2);
    for (const subject of [one, two]) {
      for (const name of subject?.names ?? []) {
        expect(subjectTarget(details, subject?.kind ?? "", name), `${subject?.kind} ${name}`).toEqual({
          form: "machine",
          namespace: "freelens-capi-rolling-out",
          name,
          node: `cluster.x-k8s.io/Machine/${name}`,
        });
      }
    }
  });

  it("open the target of each name of a subject in the plural on lines that the case writes, every other name text (SPEC-0004, P18; SPEC-0005, P5)", () => {
    const details = detailsOf(["healthy"]);
    const devCluster = details.infrastructure?.reference;
    const controlPlane = details.controlPlane?.reference?.name ?? "";
    const message = parseConditionMessage(
      [
        "* MachineSets freelens-capi-healthy-md-0-m9x7h-m5gtb, not-read-here: waiting",
        "* MachineDeployments a, freelens-capi-healthy-md-0-m9x7h, b, ... (2 more): waiting",
        `* KubeadmControlPlanes ${controlPlane}, another: waiting`,
        "* Clusters freelens-capi-healthy, another: waiting",
        `* DevClusters ${devCluster?.name}, not-this-one: waiting`,
        // A word that the parser reads as the kind of a subject and that names no kind, as `deleting` writes it.
        "* Worker Machines: freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      ].join("\n"),
    );
    const targets = messageLines(message).flatMap(({ subject }) =>
      (subject?.names ?? []).map((name) => [
        `${subject?.kind} ${name}`,
        subjectTarget(details, subject?.kind ?? "", name),
      ]),
    );

    expect(targets).toEqual([
      [
        "MachineSets freelens-capi-healthy-md-0-m9x7h-m5gtb",
        { form: "tree", node: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb" },
      ],
      ["MachineSets not-read-here", { form: "text" }],
      ["MachineDeployments a", { form: "text" }],
      [
        "MachineDeployments freelens-capi-healthy-md-0-m9x7h",
        { form: "tree", node: "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h" },
      ],
      ["MachineDeployments b", { form: "text" }],
      [
        `KubeadmControlPlanes ${controlPlane}`,
        { form: "tree", node: `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${controlPlane}` },
      ],
      ["KubeadmControlPlanes another", { form: "text" }],
      [
        "Clusters freelens-capi-healthy",
        { form: "cluster", namespace: "freelens-capi-healthy", name: "freelens-capi-healthy" },
      ],
      ["Clusters another", { form: "text" }],
      [`DevClusters ${devCluster?.name}`, { form: "host", selfLink: devCluster?.selfLink }],
      ["DevClusters not-this-one", { form: "text" }],
      ["Worker Machines", { form: "text" }],
    ]);
  });
});

describe("the sections of the details", () => {
  it("count a worker Machine as the Cluster counts it: one desired, available when its Available is True (P17)", () => {
    const [machine] = ofKind<KubeObject>(fixtureSet("healthy"), "Machine").filter(
      (object) => object.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined,
    );
    const owned = (available: string) => {
      const copy = structuredClone(machine) as unknown as Fields;

      copy.metadata.name = `stand-alone-${available}`;
      copy.metadata.labels = { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" };
      copy.metadata.ownerReferences = [
        { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "freelens-capi-healthy" },
      ];
      copy.status.conditions = copy.status.conditions.map((condition: Fields) =>
        condition.type === "Available" ? { ...condition, status: available } : condition,
      );
      return copy as unknown as KubeObject;
    };
    const objects = hostObjects([...fixtureSet("healthy"), owned("True"), owned("False")]);
    const source = sourceOf(objects);
    const index = indexContext(source.objects());
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;
    const details = clusterDetailsOf(clusterPartsOf(index, cluster, CAPTURE, new StatusMemo()), index, []);
    const rows = (details.workers?.rows ?? []).filter((row) => row.kind === "Machine");

    expect(rows.map((row) => [row.name, row.available, row.desired])).toEqual([
      ["stand-alone-True", 1, 1],
      ["stand-alone-False", 0, 1],
    ]);
  });

  it("say which rows of the parts are Machines, the stand-alone workers and the control plane Machines of a Cluster with no control plane reference, and no other part (SPEC-0008, Changes to the approved specs)", () => {
    const [machine] = ofKind<KubeObject>(fixtureSet("healthy"), "Machine").filter(
      (object) => object.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined,
    );
    const standAlone = structuredClone(machine) as unknown as Fields;

    standAlone.metadata.name = "stand-alone";
    standAlone.metadata.labels = { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" };
    standAlone.metadata.ownerReferences = [
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "freelens-capi-healthy" },
    ];

    const objects = hostObjects([...fixtureSet("healthy"), standAlone as unknown as KubeObject]);
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as Fields;

    // A Cluster that names no control plane shows the control plane Machines of its own (SPEC-0001, R3.7).
    delete cluster.spec.controlPlaneRef;

    const index = indexContext(sourceOf(objects).objects());
    const details = clusterDetailsOf(
      clusterPartsOf(index, cluster as unknown as ClusterObject, CAPTURE, new StatusMemo()),
      index,
      [],
    );
    const own = details.controlPlane?.machines;

    expect((details.workers?.rows ?? []).map((row) => [row.kind, row.machine])).toEqual([
      ["MachineDeployment", false],
      ["Machine", true],
    ]);
    expect(own?.state === "rows" ? own.rows.map((row) => [row.name, row.machine]) : own?.state).toEqual([
      ["freelens-capi-healthy-d2lgq-zqlcx", true],
    ]);
  });

  it("count the Machines of the control plane, by their label, and every other Machine of the Cluster as a worker, for the links to the page of the Machines with the filter by the Cluster (SPEC-0008, P2)", () => {
    const healthy = detailsOf(["healthy"]);
    const link = { namespace: "freelens-capi-healthy", cluster: "freelens-capi-healthy" };

    expect(healthy.controlPlane?.machinesLink).toEqual({ ...link, count: 1, owner: HEALTHY_CONTROL_PLANE });
    expect(healthy.workers?.machinesLink).toEqual({ ...link, count: 2 });

    // The Machines of another Cluster of the views, read beside those of healthy, count for neither link.
    const both = detailsOf(["healthy", "rolling-out"]);

    expect(both.cluster.metadata?.name).toBe("freelens-capi-healthy");
    expect(both.controlPlane?.machinesLink.count).toBe(1);
    expect(both.workers?.machinesLink.count).toBe(2);

    // A control plane that has no Machine of its own, as that of Kamaji, counts none.
    const kamaji = detailsOf(["kamaji-healthy"]);
    const machines = ofKind<KubeObject>(fixtureSet("kamaji-healthy"), "Machine");

    expect(kamaji.controlPlane?.machinesLink.count).toBe(0);
    expect(kamaji.workers?.machinesLink.count).toBe(machines.length);
    expect(machines.length).toBeGreaterThan(0);
  });

  it("give the links no count while the Machines of the namespace load, and when the view did not read them (SPEC-0008, P2)", () => {
    const link = { namespace: "freelens-capi-healthy", cluster: "freelens-capi-healthy", count: undefined };
    const pending = detailsOf(["healthy"], undefined, { pending: ["machines"] });
    const refused = detailsOf(["healthy"], undefined, {
      failures: { machines: [{ refused: true, message: "forbidden" }] },
    });
    // A namespace that the namespace filter does not select is not read (SPEC-0004, P19).
    const outside = detailsOf(["healthy"], undefined, { loaded: ["freelens-capi-healthy"], filter: [] });

    for (const details of [pending, refused, outside]) {
      expect(details.controlPlane?.machinesLink).toEqual({ ...link, owner: HEALTHY_CONTROL_PLANE });
      expect(details.workers?.machinesLink).toEqual(link);
    }
  });

  it("name the control plane whose Machines its link opens, of any provider, while the Machines that the link counts are those that it controls, and none otherwise, so that the link opens the list of the Cluster (SPEC-0008, P2; SPEC-0011, P11)", () => {
    const linkOf = (change: (objects: KubeObject[]) => KubeObject[], cluster?: (cluster: Fields) => void) => {
      const objects = hostObjects(change(structuredClone([...fixtureSet("healthy")])));
      const own = objects.find((object) => object.kind === "Cluster") as unknown as Fields;

      cluster?.(own);

      const index = indexContext(sourceOf(objects).objects());

      return clusterDetailsOf(
        clusterPartsOf(index, own as unknown as ClusterObject, CAPTURE, new StatusMemo()),
        index,
        [],
      ).controlPlane?.machinesLink;
    };
    const isControlPlane = (object: KubeObject) =>
      object.metadata.labels?.["cluster.x-k8s.io/control-plane"] !== undefined;
    const machineWith =
      (change: (machine: Fields) => void, of: (machine: KubeObject) => boolean) => (objects: KubeObject[]) => {
        const machine = objects.find((object) => object.kind === "Machine" && of(object));

        if (machine === undefined) throw new Error("No such Machine in the fixtures of healthy");
        change(machine as unknown as Fields);
        return objects;
      };

    expect(linkOf((objects) => objects)).toMatchObject({ count: 1, owner: HEALTHY_CONTROL_PLANE });

    // One of another provider that has no Machine: the list of its Machines is empty, and says so, where that of the
    // Cluster holds the workers.
    const kamaji = detailsOf(["kamaji-healthy"]).controlPlane;

    expect(kamaji?.machinesLink).toMatchObject({
      count: 0,
      owner: {
        group: "controlplane.cluster.x-k8s.io",
        kind: "KamajiControlPlane",
        namespace: "freelens-capi-kamaji-healthy",
        name: kamaji?.reference?.name,
      },
    });

    // An object that is not there: the page of the Machines shows no row of an owner that it knows is missing.
    expect(linkOf((objects) => objects.filter((object) => object.kind !== "KubeadmControlPlane"))).toMatchObject({
      count: 1,
      owner: undefined,
    });
    // A Machine of the control plane by its label that no object controls, and a worker that the control plane controls.
    expect(
      linkOf(
        machineWith((machine) => {
          delete machine.metadata.ownerReferences;
        }, isControlPlane),
      ),
    ).toMatchObject({ count: 1, owner: undefined });
    expect(
      linkOf(
        machineWith((machine) => {
          delete machine.metadata.labels["cluster.x-k8s.io/control-plane"];
        }, isControlPlane),
      ),
    ).toMatchObject({ count: 0, owner: undefined });
    // A reference to a kind of the core group, which is of no provider and which that page refuses.
    expect(
      linkOf(
        (objects) => objects.filter((object) => object.kind !== "Machine"),
        (cluster) => {
          cluster.spec.controlPlaneRef.apiGroup = "cluster.x-k8s.io";
        },
      ),
    ).toMatchObject({ count: 0, owner: undefined });
    // No reference: the control plane Machines are the Cluster's own.
    expect(
      linkOf(
        (objects) => objects,
        (cluster) => {
          delete cluster.spec.controlPlaneRef;
        },
      ),
    ).toMatchObject({ count: 1, owner: undefined });
  });

  // The doors of the Workers to the pages of the kinds (SPEC-0009, P5; SPEC-0010, "The page and its sidebar entry"): the
  // page of each with its count, in their order.
  const countsOf = (doors: ClusterDetails["workers"]["doors"]) => doors.map(({ page, count }) => [page, count]);
  const CHECKS_PAGE = "machine-health-checks";
  // The same, of the kinds of the workers alone: the health checks have cases of their own below.
  const workersOf = (doors: ReturnType<typeof doorsOf>) => doors.filter(({ page }) => page !== CHECKS_PAGE);
  // The doors to the drain rules and to the claims, after the others, which every Cluster has (SPEC-0013, P12;
  // SPEC-0015, P13).
  const RULES_DOOR = {
    page: "machine-drain-rules",
    kind: "MachineDrainRule",
    noun: "MachineDrainRules",
    count: undefined,
  };
  const CLAIMS_DOOR = {
    page: "ip-addresses",
    kind: "IPAddressClaim",
    noun: "IPAddressClaims",
    count: undefined,
  };

  it("count the MachineDeployments of the Cluster, then its MachineSets, those that the page of each lists under the filter by the Cluster, for the doors of the workers (SPEC-0009, P5)", () => {
    const own = { namespace: "freelens-capi-healthy", cluster: "freelens-capi-healthy" };
    const deployments = { page: "machine-deployments", kind: "MachineDeployment", noun: "MachineDeployments", ...own };
    const sets = { page: "machine-sets", kind: "MachineSet", noun: "MachineSets", ...own };
    const doorsWith = (...more: readonly KubeObject[]) => workersOf(doorsOf([...fixtureSet("healthy"), ...more]));

    expect(workersOf(doorsOf())).toEqual([
      { ...deployments, count: 1 },
      { ...sets, count: 1 },
    ]);
    expect(doorsWith(anotherOf("MachineDeployment"))).toEqual([
      { ...deployments, count: 2 },
      { ...sets, count: 1 },
    ]);
    expect(doorsWith(anotherOf("MachineSet"))).toEqual([
      { ...deployments, count: 1 },
      { ...sets, count: 2 },
    ]);

    // One of another namespace that names the same Cluster, and one that carries the label of the Cluster and names
    // another, are not of it.
    for (const kind of ["MachineDeployment", "MachineSet"] as const) {
      const elsewhere = anotherOf(kind, (object) => {
        object.metadata.namespace = "freelens-capi-rolling-out";
      });
      const labelled = anotherOf(kind, (object) => {
        object.spec.clusterName = "freelens-capi-rolling-out";
      });

      expect(labelled.metadata.labels?.["cluster.x-k8s.io/cluster-name"]).toBe("freelens-capi-healthy");
      expect(countsOf(doorsWith(elsewhere, labelled))).toEqual([
        ["machine-deployments", 1],
        ["machine-sets", 1],
      ]);
    }
  });

  it.each([
    ["rolling-out", 1, 2],
    // One that its Cluster owns, and no MachineDeployment, among them.
    ["machine-without-node", 1, 2],
    ["rollout-states", 3, 4],
  ])(
    "count every MachineSet of the Cluster of %s, whatever controls it: %d and %d (SPEC-0009, P5)",
    (state, deployments, sets) => {
      expect(countsOf(workersOf(countedDoors(detailsOf([state]))))).toEqual([
        ["machine-deployments", deployments],
        ["machine-sets", sets],
      ]);
    },
  );

  it("leave the door to a kind out of the workers of a Cluster that has none of it, once that kind was read (SPEC-0009, P5)", () => {
    const details = detailsOf(["machine-pools"]);
    const without = (kind: string) =>
      workersOf(doorsOf(fixtureSet("healthy").filter((object) => object.kind !== kind)));

    expect(details.workers.rows.map((row) => row.kind)).toContain("MachinePool");
    // The MachinePool of the set has a door of its own (SPEC-0010).
    expect(workersOf(countedDoors(details)).map(({ page }) => page)).toEqual(["machine-pools"]);
    expect(countsOf(without("MachineDeployment"))).toEqual([["machine-sets", 1]]);
    expect(countsOf(without("MachineSet"))).toEqual([["machine-deployments", 1]]);
  });

  it("give the door to a kind no count while it loads and when the view did not read it (SPEC-0009, P5)", () => {
    for (const [kind, expected] of [
      [
        "machineDeployments",
        [
          ["machine-deployments", undefined],
          ["machine-sets", 1],
        ],
      ],
      [
        "machineSets",
        [
          ["machine-deployments", 1],
          ["machine-sets", undefined],
        ],
      ],
    ] as const) {
      const refused = { failures: { [kind]: [{ refused: true, message: "forbidden" }] } };

      expect(countsOf(workersOf(doorsOf(undefined, { pending: [kind] })))).toEqual(expected);
      expect(countsOf(workersOf(doorsOf(undefined, refused)))).toEqual(expected);
    }
    // A namespace that the namespace filter does not select is not read (SPEC-0004, P19), whatever the kind.
    expect(countsOf(doorsOf(undefined, { loaded: ["freelens-capi-healthy"], filter: [] }))).toEqual([
      ["machine-deployments", undefined],
      ["machine-sets", undefined],
      ["machine-pools", undefined],
      [CHECKS_PAGE, undefined],
    ]);
  });

  it("give no door to a kind on a cluster that serves none of it, whose page has no list to open", () => {
    expect(countsOf(workersOf(doorsOf(undefined, {}, ["machineDeployments"])))).toEqual([["machine-sets", 1]]);
    expect(countsOf(workersOf(doorsOf(undefined, {}, ["machineSets"])))).toEqual([["machine-deployments", 1]]);
    expect(doorsOf(undefined, {}, ["machineDeployments", "machineSets", "healthChecks"])).toEqual([]);
  });

  it("count the MachineHealthChecks of the Cluster, that of its control plane too, for the door after those of the workers, by spec.clusterName in the namespace of the Cluster (SPEC-0013, P12)", () => {
    const checks = ofKind<KubeObject>(fixtureSet("healthy"), "MachineHealthCheck");
    const [first] = checks;
    const door = {
      page: CHECKS_PAGE,
      kind: "MachineHealthCheck",
      noun: "MachineHealthChecks",
      namespace: "freelens-capi-healthy",
      cluster: "freelens-capi-healthy",
    };
    const doorWith = (...changes: ((check: Fields) => void)[]) => {
      const others = fixtureSet("healthy").filter((object) => object.kind !== "MachineHealthCheck");
      const changed = changes.map((change, index) => {
        const copy = structuredClone(first) as unknown as Fields;

        copy.metadata.name = `check-${index}`;
        change(copy);
        return copy as unknown as KubeObject;
      });

      return doorsOf([...others, ...changed]).filter(({ page }) => page === CHECKS_PAGE);
    };
    const own = () => undefined;

    expect(doorsOf().at(-1)).toEqual({ ...door, count: checks.length });
    expect(checks.length).toBeGreaterThan(1);
    expect(doorWith(own)).toEqual([{ ...door, count: 1 }]);
    expect(
      doorWith(
        own,
        (check) => {
          check.spec.clusterName = "another";
        },
        (check) => {
          check.metadata.namespace = "another";
        },
      ),
    ).toEqual([{ ...door, count: 1 }]);
    // No door with none, once they were read, and one with no number while they load and when they were refused.
    expect(doorWith()).toEqual([]);
    for (const options of [
      { pending: ["healthChecks"] },
      { failures: { healthChecks: [{ refused: true, message: "forbidden" }] } },
    ] as SourceOptions[]) {
      expect(doorsOf(undefined, options).at(-1)).toEqual({ ...door, count: undefined });
    }
    expect(countsOf(doorsOf(undefined, {}, ["healthChecks"]))).toEqual([
      ["machine-deployments", 1],
      ["machine-sets", 1],
    ]);
  });

  it("stand after the MachinePools, and keep the section Workers of a Cluster whose one check is that of its control plane (SPEC-0013, P12)", () => {
    const pools = detailsOf(["machine-pools"]).workers.doors;

    expect(pools.map(({ page }) => page)).toEqual(["machine-pools", CHECKS_PAGE, RULES_DOOR.page, CLAIMS_DOOR.page]);

    const { workers } = detailsOf(["control-plane-single"], (cluster) => {
      delete cluster.status.workers;
    });

    expect(workers).toMatchObject({ rows: [], counters: undefined });
    expect(countsOf(workers.doors)).toEqual([
      [CHECKS_PAGE, 1],
      [RULES_DOOR.page, undefined],
      [CLAIMS_DOOR.page, undefined],
    ]);
  });

  it("give the doors to the MachineDrainRules and to the IPAddressClaims last and with no count to every Cluster, also with no worker, since the view of a Cluster reads neither (SPEC-0013, P12; SPEC-0015, P13)", () => {
    const allDoorsOf = (states: string[]) => detailsOf(states).workers.doors;
    const own = { namespace: "freelens-capi-healthy", cluster: "freelens-capi-healthy" };

    expect(allDoorsOf(["healthy"]).slice(-2)).toEqual([
      { ...RULES_DOOR, ...own },
      { ...CLAIMS_DOOR, ...own },
    ]);
    expect(allDoorsOf(["healthy"]).filter(({ page }) => page === "machine-drain-rules")).toHaveLength(1);
    expect(allDoorsOf(["healthy"]).filter(({ page }) => page === "ip-addresses")).toHaveLength(1);
    // The Cluster of the claims has a control plane and no worker.
    expect(allDoorsOf(["ip-addresses"])).toEqual([
      { ...RULES_DOOR, namespace: "freelens-capi-ip-addresses", cluster: "freelens-capi-ip-addresses" },
      { ...CLAIMS_DOOR, namespace: "freelens-capi-ip-addresses", cluster: "freelens-capi-ip-addresses" },
    ]);
  });

  const POOLS_DOOR = {
    page: "machine-pools",
    kind: "MachinePool",
    noun: "MachinePools",
    namespace: "freelens-capi-machine-pools",
    cluster: "freelens-capi-machine-pools",
  };
  const withPools = (change: (pools: Fields[]) => void, options = {}): ClusterDetails => {
    const plain = structuredClone(fixtureSet("machine-pools")) as Fields[];
    const [pool] = plain.filter((object) => object.kind === "MachinePool");
    const pools = [pool, structuredClone(pool), structuredClone(pool)];

    pools.forEach((copy, index) => {
      copy.metadata.name = `freelens-capi-machine-pools-mp-${index}`;
      copy.metadata.uid = `uid-of-pool-${index}`;
    });
    change(pools);

    const objects = hostObjects([...plain.filter((object) => object !== pool), ...pools] as unknown as KubeObject[]);
    const source = sourceOf(objects, options);
    const index = indexContext(source.objects());
    const cluster = objects.find((object) => object.kind === "Cluster");

    return clusterDetailsOf(
      clusterPartsOf(index, cluster as unknown as ClusterObject, CAPTURE, new StatusMemo()),
      index,
      [],
    );
  };

  it("count the MachinePools of the Cluster for the door to their page: one, several, and no door with none (SPEC-0010, The page and its sidebar entry)", () => {
    expect(workersOf(countedDoors(detailsOf(["machine-pools"])))).toEqual([{ ...POOLS_DOOR, count: 1 }]);
    expect(workersOf(countedDoors(withPools(() => undefined)))).toEqual([{ ...POOLS_DOOR, count: 3 }]);

    const none = detailsOf(["healthy"]);

    expect(none.workers.rows.length).toBeGreaterThan(0);
    expect(workersOf(countedDoors(none)).map(({ page }) => page)).toEqual(["machine-deployments", "machine-sets"]);
  });

  it("count for the door the MachinePools that the page lists under its chip, by spec.clusterName in the namespace of the Cluster, and never one of another Cluster or of another namespace", () => {
    const other = withPools(([, second, third]) => {
      second.spec.clusterName = "another";
      third.metadata.namespace = "another";
    });

    expect(workersOf(countedDoors(other))).toEqual([{ ...POOLS_DOOR, count: 1 }]);
  });

  it("keep the section Workers for its door alone, with a MachinePool that names the Cluster and carries no label of it", () => {
    const objects = structuredClone(fixtureSet("machine-pools")) as Fields[];
    const pool = objects.find((object) => object.kind === "MachinePool") as Fields;
    const cluster = objects.find((object) => object.kind === "Cluster") as Fields;

    pool.metadata.labels = {};
    delete cluster.status.workers;

    const read = (kinds: string[]) => {
      const host = hostObjects(
        objects.filter((object) => kinds.includes(object.kind as string)) as unknown as KubeObject[],
      );
      const index = indexContext(sourceOf(host).objects());
      const row = host.find((object) => object.kind === "Cluster") as unknown as ClusterObject;

      const details = clusterDetailsOf(clusterPartsOf(index, row, CAPTURE, new StatusMemo()), index, []);

      return { workers: { ...details.workers, doors: workersOf(countedDoors(details)) } };
    };

    expect(read(["Cluster", "MachinePool"]).workers).toMatchObject({ rows: [], doors: [{ ...POOLS_DOOR, count: 1 }] });
    // With no pool either, the section stays for the door to the claims alone (SPEC-0015, P13).
    expect(read(["Cluster"]).workers).toMatchObject({ rows: [], counters: undefined, doors: [] });
  });

  it("give the door no count while the MachinePools of the namespace load, and when the view did not read them", () => {
    const pending = detailsOf(["machine-pools"], undefined, { pending: ["machinePools"] });
    const refused = detailsOf(["machine-pools"], undefined, {
      failures: { machinePools: [{ refused: true, message: "forbidden" }] },
    });
    const outside = detailsOf(["machine-pools"], undefined, { loaded: ["freelens-capi-machine-pools"], filter: [] });

    for (const details of [pending, refused, outside]) {
      expect(workersOf(countedDoors(details)).at(-1)).toEqual({ ...POOLS_DOOR, count: undefined });
    }
  });

  it("give no door in a cluster that serves no MachinePool", () => {
    const source = sourceOf(objectsOfStates(["machine-pools"]));
    const { machinePools, ...objects } = source.objects();
    const index = indexContext({ ...objects, machinePools: { key: undefined, items: [] } });
    const cluster = source.clusters().items[0] as unknown as ClusterObject;
    const details = clusterDetailsOf(clusterPartsOf(index, cluster, CAPTURE, new StatusMemo()), index, []);

    expect(machinePools.items).toHaveLength(1);
    expect(workersOf(countedDoors(details))).toEqual([]);
  });

  it("read Provisioned No while the field is unset on a Cluster with a status, and Unknown with none (P27)", () => {
    expect(
      detailsOf(["healthy"], (cluster) => {
        cluster.status.initialization = {};
      }).infrastructure?.provisioned,
    ).toEqual({ answer: "No", reason: undefined });
    expect(detailsOf(["no-status"]).infrastructure?.provisioned).toEqual({
      answer: "Unknown",
      reason: undefined,
      written: false,
    });
  });

  it("sort the versions of the control plane oldest first, each with its Machines", () => {
    expect(detailsOf(["upgrading"]).controlPlane?.versions).toEqual([
      { version: "v1.36.4", replicas: 1 },
      { version: "v1.37.0", replicas: 1 },
    ]);
  });

  it("leave out the network when the Cluster sets none of its fields", () => {
    expect(
      detailsOf(["healthy"], (cluster) => {
        cluster.spec.clusterNetwork = {};
      }).network,
    ).toBeUndefined();
  });

  it("name every kind that failed in the namespace of the Cluster, and no other", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: true, message: "forbidden" };
    const reads = readsOf(objects, { failures: { machines: [failure] } });
    const failures = readFailuresOf(
      reads,
      [descriptorOf("machines"), descriptorOf("machineSets")],
      "freelens-capi-healthy",
    );

    expect(failures.map((view) => view.descriptor.kind)).toEqual(["Machine"]);
    expect(failures[0].load?.failures).toEqual([failure]);
    expect(readFailuresOf(reads, [descriptorOf("machines")], "freelens-capi-paused")).toEqual([]);
  });

  it("name a kind whose read over the whole cluster failed in a namespace that the filter adds while it selects every one (P25)", () => {
    const { key } = descriptorOf("machines");
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const events: ReadEvent[] = [
      { type: "filter-changed", namespaces: ["a"], selectedAll: true },
      { type: "load-started", kind: key, id: 1, namespaces: ["a"] },
      { type: "load-ended", kind: key, id: 1, overWholeCluster: true, followed: true, at: CAPTURE },
      { type: "refresh-failed", kind: key, failure, at: CAPTURE + 60_000 },
      { type: "filter-changed", namespaces: ["a", "added"], selectedAll: true },
    ];
    const failures = readFailuresOf(events.reduce(reduceReads, NO_READS), [descriptorOf("machines")], "added");

    expect(failures.map(({ descriptor, refresh }) => [descriptor.kind, refresh?.failures])).toEqual([
      ["Machine", [failure]],
    ]);
  });

  it("leave out a load of the Clusters that failed, which was that of another namespace, and name a refresh of them that failed, after which their store keeps the Cluster (P25, P26)", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const load = readsOf(objects, { failures: { clusters: [failure] } });
    const both = readsOf(objects, { failures: { clusters: [failure] }, refreshes: { clusters: failure } });
    const of = (reads: ReturnType<typeof readsOf>) =>
      readFailuresOf(reads, [descriptorOf("clusters")], "freelens-capi-healthy");

    expect(of(load)).toEqual([]);
    expect(of(both)).toEqual([
      {
        descriptor: descriptorOf("clusters"),
        load: undefined,
        refresh: { namespaces: ["freelens-capi-healthy"], failures: [failure], at: CAPTURE + 60_000 },
      },
    ]);
  });
});

// The section Control plane of the Kamaji Clusters (SPEC-0028, P10 to P12): its counters in the unit of what it counts,
// or the spinner while its object loads, its versions from its object, with the field and the label, Initialized and
// the endpoint, as the details show them for any Cluster.
describe("the section Control plane of a Cluster of Kamaji (SPEC-0028, P10 to P12)", () => {
  const COUNTERS = ["desired", "current", "ready", "available", "up to date"];

  it.each([
    ["kamaji-healthy", [1, 1, 1, 1, 1]],
    ["kamaji-scaling", [3, 1, 1, 1, 1]],
    ["kamaji-sleeping", [0, 0, 0, 0, 0]],
    ["kamaji-not-ready", [1, 0, 0, 0, 0]],
    ["kamaji-provisioning", [1, undefined, undefined, undefined, undefined]],
    ["kamaji-paused", [1, 1, 1, 1, 1]],
  ] as const)("%s: its counters in replicas, each as the Cluster copies it", (state, counts) => {
    const section = detailsOf([state]).controlPlane;

    expect(section?.unit).toBe("replicas");
    expect(section?.counters).toEqual(
      COUNTERS.map((label, index) =>
        counts[index] === undefined
          ? { label, count: undefined, why: "not written yet" }
          : { label, count: counts[index] },
      ),
    );
  });

  it("show the spinner in the place of the unit while the KamajiControlPlane loads, and replicas when it is not read", () => {
    expect(detailsOf(["kamaji-healthy"], undefined, { pending: ["kamajiControlPlanes"] }).controlPlane?.unit).toBe(
      "pending",
    );
    expect(
      detailsOf(["kamaji-healthy"], undefined, { failures: { kamajiControlPlanes: [{ refused: true, message: "x" }] } })
        .controlPlane?.unit,
    ).toBe("replicas");
    expect(detailsOf(["healthy"]).controlPlane?.unit).toBe("Machines");
    expect(detailsOf(["healthy"], undefined, { pending: ["kubeadmControlPlanes"] }).controlPlane?.unit).toBe(
      "Machines",
    );
  });

  it.each(["kamaji-healthy", "kamaji-upgrading", "kamaji-version-refused", "kamaji-paused", "kamaji-deleting"])(
    "%s: its versions from the status.version of the KamajiControlPlane, which the row names, deprecated",
    (state) => {
      const section = detailsOf([state]).controlPlane;

      expect(section).toMatchObject({
        versions: [{ version: "v1.36.4", replicas: undefined }],
        versionsFrom: "status.version",
        versionsPending: false,
      });
    },
  );

  it("kamaji-healthy: its notes say, in the words of P9, why the activity of its Cluster is Unknown, naming its control plane", () => {
    expect(detailsOf(["kamaji-healthy"]).status.notes).toContain(
      "Its control plane, KamajiControlPlane freelens-capi-kamaji-healthy, has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.",
    );
  });

  it("kamaji-provisioning: no row Versions, its status.version empty", () => {
    expect(detailsOf(["kamaji-provisioning"]).controlPlane).toMatchObject({
      versions: [],
      versionsFrom: undefined,
      versionsPending: false,
    });
  });

  it("wait for the KamajiControlPlane before its versions, and take those that the Cluster copies first", () => {
    expect(
      detailsOf(["kamaji-healthy"], undefined, { pending: ["kamajiControlPlanes"] }).controlPlane?.versionsPending,
    ).toBe(true);
    expect(
      detailsOf(
        ["kamaji-healthy"],
        (cluster) => {
          cluster.status.controlPlane.versions = [{ version: "v1.35.0", replicas: 1 }];
        },
        { pending: ["kamajiControlPlanes"] },
      ).controlPlane,
    ).toMatchObject({
      versions: [{ version: "v1.35.0", replicas: 1 }],
      versionsFrom: undefined,
      versionsPending: false,
    });
  });

  it("say Initialized from the ControlPlaneInitialized of the Cluster, and the endpoint of its tenant", () => {
    expect(detailsOf(["kamaji-healthy"]).controlPlane).toMatchObject({
      initialized: { answer: "Yes" },
      endpoint: "172.18.255.200:6443",
    });
    expect(detailsOf(["kamaji-provisioning"]).controlPlane).toMatchObject({
      initialized: { answer: "No", reason: "NotInitialized" },
      endpoint: "172.18.0.4:6443",
    });
  });
});

describe("an endpoint as text, of a Cluster or of a control plane (SPEC-0011, P14)", () => {
  it.each([
    [{ host: "10.0.0.1", port: 6443 }, "10.0.0.1:6443"],
    [{ host: "api.example.test" }, "api.example.test"],
    [{ host: "", port: 6443 }, undefined],
    [{ port: 6443 }, undefined],
    [undefined, undefined],
  ])("is, of %j, %s", (endpoint, text) => {
    expect(endpointTextOf(endpoint)).toBe(text);
  });
});

// The cases of SPEC-0028, "Tests", "Unit", `cluster-details.test.ts` (P12, P17): the row Tenant of the section Control
// plane, in each case of the table of P17, in its order, from the read state that the case gives.
describe("the row Tenant of the section Control plane (SPEC-0028, P12, P17)", () => {
  const NAME = "freelens-capi-kamaji-healthy";
  const REFUSED = {
    refused: true,
    message: 'tenantcontrolplanes.kamaji.clastix.io is forbidden: User "u" cannot list resource "tenantcontrolplanes"',
  };
  const tenantOf = (states: string[], options = {}, change?: (objects: Fields[]) => void) => {
    const objects = objectsOfStates(states) as unknown as Fields[];

    change?.(objects);

    const source = sourceOf(objects as never, options);
    const index = indexContext(source.objects());
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;

    return clusterDetailsOf(clusterPartsOf(index, cluster, CAPTURE, new StatusMemo()), index, []).controlPlane?.tenant;
  };
  const elsewhere = (objects: Fields[]) => {
    // spec.deployment.externalClusterReference, written by the case on the KamajiControlPlane: no set holds one.
    const controlPlane = objects.find((object) => object.kind === "KamajiControlPlane") as Fields;

    controlPlane.spec = { ...controlPlane.spec, deployment: { externalClusterReference: {} } };
  };

  it("a cluster of its own for the tenant: said first, whatever the extension, and no tenant looked for", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "served" }, elsewhere)).toEqual({ state: "elsewhere" });
    expect(tenantOf(["kamaji-healthy"], { tenants: "not-enabled" }, elsewhere)).toEqual({ state: "elsewhere" });
    expect(tenantOf(["kamaji-healthy"], {}, elsewhere)).toEqual({ state: "elsewhere" });
  });

  it("the Kamaji extension not enabled: text, with nothing read", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "not-enabled" })).toEqual({ state: "not-enabled" });
    expect(tenantOf(["kamaji-healthy"])).toEqual({ state: "not-enabled" });
  });

  it("enabled, the definitions of the cluster still loading: the spinner", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "pending" })).toEqual({ state: "pending" });
  });

  it("enabled, the definitions read with no TenantControlPlane served at v1alpha1: said from the definitions", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "not-served" })).toEqual({
      state: "not-served",
      from: "definitions",
    });
  });

  it("enabled, the definitions not listed, with no API of the kind from the discovery: said from the discovery", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "not-in-discovery" })).toEqual({
      state: "not-served",
      from: "discovery",
    });
  });

  it("enabled, served, the store not built yet or the kind still loading in that namespace: the spinner", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "served", tenantStore: "not-built" })).toEqual({
      state: "pending",
    });
    expect(tenantOf(["kamaji-healthy"], { tenants: "served", pending: ["tenantControlPlanes"] })).toEqual({
      state: "pending",
    });
  });

  it("enabled, served, the kind not read in that namespace: not read, with the answer of the cluster", () => {
    expect(tenantOf(["kamaji-healthy"], { tenants: "served", failures: { tenantControlPlanes: [REFUSED] } })).toEqual({
      state: "not-read",
      failures: [REFUSED],
    });
    expect(tenantOf(["kamaji-healthy"], { tenants: "served", refreshes: { tenantControlPlanes: REFUSED } })).toEqual({
      state: "not-read",
      failures: [REFUSED],
    });
  });

  it("enabled, read, and no such tenant in that namespace: not found, with the name of the control plane", () => {
    expect(
      tenantOf(["kamaji-healthy"], { tenants: "served" }, (objects) => {
        // The owner reference of the tenant taken out by the case: a TenantControlPlane that the provider did not make.
        delete objects.find((object) => object.kind === "TenantControlPlane")?.metadata.ownerReferences;
      }),
    ).toEqual({ state: "not-found", name: NAME });
  });

  it.each(STATES.filter((state) => state.startsWith("kamaji-")))(
    "%s: enabled, read, the tenant found, a link to the details of the host at v1alpha1",
    (state) => {
      const name = state.replace("kamaji-", "freelens-capi-kamaji-");

      expect(
        tenantOf([state], { tenants: "served" }, (objects) => {
          // The selfLink of the tenant as the host writes it, which the objects of a set do not hold.
          const tenant = objects.find((object) => object.kind === "TenantControlPlane") as Fields;

          tenant.metadata.selfLink = `/apis/kamaji.clastix.io/v1alpha1/namespaces/${name}/tenantcontrolplanes/${name}`;
        }),
      ).toEqual({
        state: "found",
        name,
        selfLink: `/apis/kamaji.clastix.io/v1alpha1/namespaces/${name}/tenantcontrolplanes/${name}`,
      });
    },
  );

  it("no row for a control plane that is no KamajiControlPlane, whatever the view read of the tenants", () => {
    expect(detailsOf(["healthy"], undefined, { tenants: "served" }).controlPlane).toMatchObject({ tenant: undefined });
    expect(detailsOf(["without-topology"], undefined, { tenants: "served" }).controlPlane?.tenant).toBeUndefined();
  });

  it("no row while the KamajiControlPlane is not read: its reference says why", () => {
    const pending = detailsOf(["kamaji-healthy"], undefined, { tenants: "served", pending: ["kamajiControlPlanes"] });
    const refused = detailsOf(["kamaji-healthy"], undefined, {
      tenants: "served",
      failures: { kamajiControlPlanes: [{ refused: true, message: "x" }] },
    });

    expect(pending.controlPlane?.tenant).toBeUndefined();
    expect(pending.controlPlane?.reference?.read.state).toBe("pending");
    expect(refused.controlPlane?.tenant).toBeUndefined();
    expect(refused.controlPlane?.reference?.read).toMatchObject({ state: "unread", reason: "kind-not-read" });
  });

  it("the section keeps its other rows beside the row Tenant: the reference, the counters, the versions, Initialized, the endpoint", () => {
    const section = detailsOf(["kamaji-healthy"], undefined, { tenants: "served" }).controlPlane;

    expect(Object.keys(section ?? {})).toEqual([
      "reference",
      "tenant",
      "machines",
      "counters",
      "unit",
      "versions",
      "versionsFrom",
      "versionsPending",
      "initialized",
      "initializedCondition",
      "endpoint",
      "machinesLink",
    ]);
    expect(section).toMatchObject({
      unit: "replicas",
      versionsFrom: "status.version",
      initialized: { answer: "Yes" },
      endpoint: "172.18.255.200:6443",
    });
  });
});

// The cases of SPEC-0006, "Tests", "Unit", `cluster-details.test.ts` (P20): the details of the Cluster of `healthy` with
// the read of the providers, the cause Controller not available next to the health with the provider, its reason and
// the time of a read that the host does not follow, and, with the read refused, no mark and the note that the
// availability of the controller is not known.
describe("the read of the providers in the details of a Cluster (SPEC-0006, P20)", () => {
  it("give the cause Controller not available with the provider, its reason and the time of a read not followed", () => {
    const down = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False");
    const details = detailsOf(["healthy"], undefined, {
      providers: providersOf(source("deployments", [down], { notFollowed: true, readAt: 7_000 })),
    });

    expect(details.status?.health.stale).toContainEqual(
      expect.objectContaining({
        cause: "Controller not available",
        detail: "cluster-api: MinimumReplicasUnavailable",
        readOnce: 7_000,
      }),
    );
  });

  it("give the mark from what a read that did not cover the whole cluster read, after a refusal there", () => {
    const down = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False");
    const details = detailsOf(["healthy"], undefined, {
      providers: providersOf(
        source("deployments", [down], {
          cover: { over: "namespaces", namespaces: ["capi-system"], after: [REFUSAL] },
        }),
      ),
    });

    expect(details.status?.health.stale).toContainEqual(
      expect.objectContaining({ cause: "Controller not available", detail: "cluster-api: MinimumReplicasUnavailable" }),
    );
  });

  it("give no mark with the read refused, and the note that the availability of the controller is not known", () => {
    const details = detailsOf(["healthy"], undefined, {
      providers: providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] })),
    });

    expect(details.status?.health.stale.map((cause) => cause.cause)).not.toContain("Controller not available");
    expect(details.status?.notes).toContain("The availability of the controller of cluster-api is not known.");
  });
});

describe("the section Add-ons of the details of a Cluster (SPEC-0014, P3)", () => {
  it("is in the details, a door with no number for a view that does not read the two kinds", () => {
    expect(detailsOf(["healthy"]).addOns).toEqual({
      form: "door",
      namespace: "freelens-capi-healthy",
      cluster: "freelens-capi-healthy",
      count: undefined,
    });
  });
});
