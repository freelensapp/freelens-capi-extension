import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { replicasSetBy } from "./machine-pool-cells";
import { fieldsOf } from "./objects";
import {
  answerTexts,
  countersOf,
  MACHINE_DEPLOYMENT_WORKERS,
  replicasSetByTopology,
  reportedVersions,
  versionsDiffer,
  versionsOf,
  versionText,
} from "./replica-cells";
import {
  counterRows,
  rolloutAfterOf,
  templateFieldsOf,
  templateRows,
  topologyRow,
  versionRows,
} from "./replica-sections";

import type { ClusterObject, KubeObjectData } from "../status/index";
import type { TemplateFields, TemplateKind, TemplateRow } from "./replica-sections";

// The cases of SPEC-0010, "Tests", "Unit", `replica-sections.test.ts` (P2): the four groups of rows, for a MachinePool
// and, by the same functions, for a MachineSet and a MachineDeployment of the fixtures of SPEC-0002, the kinds that
// SPEC-0009 gives them, but for who sets the replicas of a MachineSet, whose function comes with its list ("Notes and
// deviations"); the format of each row of the template, set and unset; and the words of each kind. With them the
// instant of the row Rollout after, of a KubeadmControlPlane and of a MachineDeployment (SPEC-0011, P12; SPEC-0009,
// P9), and the rows of the three parts of a class (SPEC-0012, P10). A value that the fixtures do not hold is written by
// the case. The rules under the rows, of `replica-cells.ts`, are read here as the rows take them.

function objectOf(state: string, kind: string): KubeObjectData {
  const [object] = ofKind<KubeObjectData>(fixtureSet(state), kind);

  if (object === undefined) throw new Error(`no ${kind} in ${state}`);
  return object;
}

const KINDS: readonly (readonly [TemplateKind, KubeObjectData])[] = [
  ["MachinePool", objectOf("machine-pools", "MachinePool")],
  ["MachineSet", objectOf("healthy", "MachineSet")],
  ["MachineDeployment", objectOf("healthy", "MachineDeployment")],
];

// The parts of a class, whose rows of a template are those of the kinds with replicas (SPEC-0012, P10).
const CLASS_KINDS = ["ControlPlaneClass", "MachineDeploymentClass", "MachinePoolClass"] as const;

function templateOf(object: KubeObjectData): Readonly<Record<string, unknown>> | undefined {
  return fieldsOf(fieldsOf(object.spec)?.template);
}

// The duration of the host, whose words the host tests: here the seconds.
const seconds = (milliseconds: number) => `${milliseconds / 1000}s`;

function rowsOf(kind: TemplateKind, fields: TemplateFields): TemplateRow[] {
  return templateRows(kind, fields, seconds);
}

// A row as its label and the texts of its values.
function textsOf(rows: readonly TemplateRow[]): Record<string, string[]> {
  return Object.fromEntries(rows.map(({ label, values }) => [label, values.map(({ text }) => text)]));
}

describe("the rows of the counters (SPEC-0010, The details, 4; P4)", () => {
  const counters = [
    { label: "Desired", count: 3, tooltip: ["asked"] },
    { label: "Ready", count: 1, tooltip: ["counted"] },
    { label: "Available", count: 0, tooltip: ["counted"] },
    { label: "Up to date", count: undefined, tooltip: ["counted"] },
  ];

  it.each(KINDS)(
    "of a %s of the fixtures: the five that the project writes on every kind with replicas",
    (kind, object) => {
      const rows = counterRows(
        countersOf(object, "Machines").map(({ label, count }) => ({ label, count, tooltip: [] })),
        "Machines",
      );

      // The one Machine of the pool of `machine-pools` is not ready yet, and the two of `healthy` are.
      expect(rows.map(({ label, text }) => `${label}: ${text}`)).toEqual(
        kind === "MachinePool"
          ? [
              "Desired: 1 Machine",
              "Current: 1 Machine",
              "Ready: 0 Machines",
              "Available: 0 Machines",
              "Up to date: 1 Machine",
            ]
          : ["Desired", "Current", "Ready", "Available", "Up to date"].map((label) => `${label}: 2 Machines`),
      );
    },
  );

  it("hold each count with its word, one of them alone, a 0 that is written, and N/A for one that is not", () => {
    expect(counterRows(counters, "Machines").map(({ label, text }) => `${label}: ${text}`)).toEqual([
      "Desired: 3 Machines",
      "Ready: 1 Machine",
      "Available: 0 Machines",
      "Up to date: N/A, not written yet",
    ]);
    expect(counterRows(counters, "replicas").map(({ text }) => text)).toEqual([
      "3 replicas",
      "1 replica",
      "0 replicas",
      "N/A, not written yet",
    ]);
  });

  it("hold the tooltip of the caller, and no spinner", () => {
    const rows = counterRows(counters, "Machines");

    expect(rows.map(({ tooltip }) => tooltip)).toEqual([["asked"], ["counted"], ["counted"], ["counted"]]);
    expect(rows.some(({ pending }) => pending)).toBe(false);
  });

  it("hold the number alone, with the spinner after it and no tooltip, while the word is pending, and none after N/A", () => {
    expect(counterRows(counters, "pending")).toEqual([
      { label: "Desired", text: "3", pending: true, tooltip: [] },
      { label: "Ready", text: "1", pending: true, tooltip: [] },
      { label: "Available", text: "0", pending: true, tooltip: [] },
      { label: "Up to date", text: "N/A, not written yet", pending: false, tooltip: [] },
    ]);
  });
});

describe("the answers to who sets the replicas (SPEC-0009, P8; SPEC-0010, P7)", () => {
  it("of a MachinePool of the fixtures are read as the caller words them", () => {
    const [[, pool]] = KINDS;
    const { answers } = replicasSetBy(pool, { object: objectOf("machine-pools", "Cluster") as ClusterObject });

    expect(answerTexts(answers)).toEqual(["set by the topology of its Cluster"]);
  });

  it("of a MachineDeployment of the fixtures are read by the same rule, from the workers of its kind", () => {
    const [, , [, deployment]] = KINDS;
    const cluster = { object: objectOf("healthy", "Cluster") as ClusterObject };
    const { answers } = replicasSetByTopology(deployment, cluster, MACHINE_DEPLOYMENT_WORKERS);

    expect(answers).toEqual([{ text: "set by the topology of its Cluster", tooltip: [], target: "cluster" }]);
  });

  it("are read in one line, joined by a comma, with no full stop before the comma and one kept at the end", () => {
    const notRead = { text: "Not read.", tooltip: [] };
    const outside = { text: "set outside Cluster API", tooltip: [] };

    expect(answerTexts([notRead, outside]).join(", ")).toBe("Not read, set outside Cluster API");
    expect(answerTexts([outside, notRead]).join(", ")).toBe("set outside Cluster API, Not read.");
    expect(answerTexts([])).toEqual([]);
  });
});

describe("the rows of the versions (SPEC-0010, The details, 7; P5)", () => {
  it.each(KINDS)("of a %s of the fixtures: the one wanted, and the one reported with its count", (_kind, object) => {
    const rows = versionRows(versionsOf(object, "Machines"));

    expect(rows.wanted).toEqual({ text: "v1.37.0", tooltip: undefined });
    expect(rows.reported[0]?.text).toMatch(/^v1\.37\.0: \d+ Machines?$/);
    expect(rows.reported).toHaveLength(1);
    expect(rows.noneWhy).toBeUndefined();
  });

  it("keep the order of the status, never sorted again", () => {
    const versions = [
      { version: "v1.37.0", replicas: 1 },
      { version: "v1.35.1", replicas: 2 },
      { version: "v1.36.0", replicas: 3 },
    ];

    expect(reportedVersions(versions)).toEqual([
      { version: "v1.37.0", count: 1 },
      { version: "v1.35.1", count: 2 },
      { version: "v1.36.0", count: 3 },
    ]);
    expect(
      versionRows({ wanted: "v1.37.0", versions, word: "replicas", noneWhy: "" }).reported.map(({ text }) => text),
    ).toEqual(["v1.37.0: 1 replica", "v1.35.1: 2 replicas", "v1.36.0: 3 replicas"]);
  });

  it("read N/A with why with none wanted, and say why of the caller with none reported", () => {
    const rows = versionRows({
      wanted: "",
      versions: [],
      word: "Machines",
      noneWhy: "This MachineSet has no Machine.",
    });

    expect(rows.wanted).toEqual({ text: "N/A", tooltip: "Not set: its spec wants no version." });
    expect(rows.reported).toEqual([]);
    expect(rows.noneWhy).toBe("This MachineSet has no Machine.");
  });

  it("hold the count alone with the spinner while the word is pending, and a version with no count without it", () => {
    const versions = [{ version: "v1.37.0", replicas: 2 }, { version: "v1.36.0" }];

    expect(versionRows({ wanted: "v1.37.0", versions, word: "pending", noneWhy: "" }).reported).toEqual([
      { text: "v1.37.0: 2", pending: true },
      { text: "v1.36.0", pending: false },
    ]);
    expect(versionText({ version: "v1.36.0", count: undefined }, "Machines")).toBe("v1.36.0");
  });

  it("show the deprecated version alone, with its label and no count, only while no other is reported (SPEC-0028, P11)", () => {
    const rows = (versions: unknown, deprecated: unknown) =>
      versionRows({ wanted: "v1.37.0", versions, word: "pending", noneWhy: "why", deprecated });

    expect(rows([], "v1.36.0")).toMatchObject({
      reported: [{ text: "v1.36.0", pending: false, deprecated: true }],
      noneWhy: undefined,
    });
    expect(rows([{ version: "v1.37.0" }], "v1.36.0").reported).toEqual([{ text: "v1.37.0", pending: false }]);
    expect(rows(undefined, "")).toMatchObject({ reported: [], noneWhy: "why" });
  });

  it("are compared by their text alone: a build metadata differs, and a version that does not parse is no error", () => {
    const reported = (...versions: string[]) => versions.map((version) => ({ version, count: 1 }));

    expect(versionsDiffer("v1.37.0", reported("v1.37.0"))).toBe(false);
    expect(versionsDiffer("v1.37.0", reported("v1.37.0", "v1.36.0"))).toBe(true);
    expect(versionsDiffer("v1.37.0", reported("v1.37.0+build.1"))).toBe(true);
    expect(versionsDiffer("latest", reported("latest"))).toBe(false);
    expect(versionsDiffer("v1.37.0", [])).toBe(false);
  });
});

describe("the row Topology (SPEC-0010, P1; SPEC-0009, The details, 3)", () => {
  const label = "topology.cluster.x-k8s.io/pool-name";

  it("names the object in its topology with the words that manage it", () => {
    expect(topologyRow(true, "mp-0", label)).toEqual({
      text: "mp-0, managed by the topology of its Cluster",
      tooltip: undefined,
    });
  });

  it("says that none manages it, whatever the label of the name", () => {
    expect(topologyRow(false, "mp-0", label)).toEqual({ text: "Not managed by a topology", tooltip: undefined });
  });

  it("holds the words alone for a kind that a topology names by no label (SPEC-0011, The details, 3)", () => {
    expect(topologyRow(true)).toEqual({ text: "managed by the topology of its Cluster", tooltip: undefined });
    expect(topologyRow(false)).toEqual({ text: "Not managed by a topology", tooltip: undefined });
  });

  it("reads N/A with why for an object that a topology owns and that carries no name", () => {
    expect(topologyRow(true, undefined, label)).toEqual({
      text: "N/A, managed by the topology of its Cluster",
      tooltip: "It carries no label topology.cluster.x-k8s.io/pool-name, which holds its name in the topology.",
    });
  });
});

describe("the instant of the row Rollout after (SPEC-0011, P12; SPEC-0009, P9)", () => {
  it.each([
    ["KubeadmControlPlane", "control-plane-remediating", "2025-12-31T23:50:00Z"],
    ["MachineDeployment", "rolling-out", "2025-12-31T23:59:38Z"],
  ])("of a %s of the fixtures is read from its spec.rollout, passed from that instant on", (kind, state, text) => {
    const rollout = fieldsOf(objectOf(state, kind).spec)?.rollout;
    const instant = Date.parse(text);
    const time = { state: "written", text };

    expect(rolloutAfterOf(rollout, instant - 1)).toEqual({ time, passed: false, at: instant });
    expect(rolloutAfterOf(rollout, instant)).toEqual({ time, passed: true, at: undefined });
    expect(rolloutAfterOf(rollout, CAPTURE)).toEqual({ time, passed: true, at: undefined });
  });

  it("is none while the field, or the rollout, is unset, and neither passed nor ahead for a text that is no time", () => {
    for (const rollout of [undefined, {}, { strategy: { type: "RollingUpdate" } }]) {
      expect(rolloutAfterOf(rollout, CAPTURE)).toBeUndefined();
    }
    expect(rolloutAfterOf({ after: "2025-02-30T00:00:00Z" }, CAPTURE)).toEqual({
      time: { state: "unavailable" },
      passed: false,
      at: undefined,
    });
  });
});

describe("the rows of the template (SPEC-0010, P2)", () => {
  const FULL = {
    metadata: {
      labels: { zone: "a", team: "x".repeat(41) },
      annotations: { note: "kept", "kubectl.kubernetes.io/last-applied-configuration": "{}" },
    },
    spec: {
      failureDomain: "zone-a",
      minReadySeconds: 30,
      deletion: {
        nodeDrainTimeoutSeconds: 60,
        nodeVolumeDetachTimeoutSeconds: 0,
        nodeDeletionTimeoutSeconds: 10,
      },
      readinessGates: [{ conditionType: "Backed" }, { conditionType: "Draining", polarity: "Negative" }],
      taints: [
        { key: "dedicated", value: "gpu", effect: "NoSchedule", propagation: "Always" },
        { key: "spot", effect: "PreferNoSchedule" },
      ],
    },
  };

  it("are in one order and one format, with every field set", () => {
    const rows = rowsOf("MachinePool", templateFieldsOf(FULL));

    expect(rows.map(({ id }) => id)).toEqual([
      "failure-domain",
      "min-ready",
      "node-drain",
      "volume-detach",
      "node-deletion",
      "readiness-gates",
      "taints",
      "labels",
      "annotations",
    ]);
    expect(textsOf(rows)).toEqual({
      "Failure domain": ["zone-a"],
      "Min ready": ["30s"],
      "Node drain": ["limit 60s"],
      "Volume detach": ["no limit"],
      "Node deletion": ["limit 10s"],
      "Readiness gates": ["Backed, polarity Positive", "Draining, polarity Negative"],
      Taints: ["dedicated, value gpu, effect NoSchedule, propagation Always", "spot, effect PreferNoSchedule"],
      Labels: ["zone=a", `team=${"x".repeat(40)}...`],
      Annotations: [
        "note=kept",
        "kubectl.kubernetes.io/last-applied-configuration: held, and not shown, since it copies the spec of the object as it was applied",
      ],
    });
  });

  it("show Min ready of 0, which is written, as 0s, and a limit of 0 as no limit, for every kind", () => {
    const fields = templateFieldsOf({
      spec: {
        minReadySeconds: 0,
        deletion: { nodeDrainTimeoutSeconds: 0, nodeDeletionTimeoutSeconds: 0 },
      },
    });

    for (const [kind] of KINDS) {
      expect(textsOf(rowsOf(kind, fields))).toEqual({
        "Min ready": ["0s"],
        "Node drain": ["no limit"],
        "Node deletion": ["no limit"],
      });
    }
  });

  it("cut a long value alone, and keep the whole of it", () => {
    const [labels] = rowsOf("MachineSet", { labels: [{ key: "a", value: "y".repeat(40) }] }).slice(1);
    const [long] = rowsOf("MachineSet", { labels: [{ key: "a", value: "y".repeat(41) }] }).slice(1);

    expect(labels.values).toEqual([{ text: `a=${"y".repeat(40)}` }]);
    expect(long.values).toEqual([{ text: `a=${"y".repeat(40)}...`, whole: `a=${"y".repeat(41)}` }]);
  });

  it("are left out while their field is unset, but the limit of the Node deletion, which says what holds then", () => {
    const unset = (kind: TemplateKind) => textsOf(rowsOf(kind, templateFieldsOf({ metadata: {}, spec: {} })));

    expect(unset("MachinePool")).toEqual({
      "Node deletion": ["not set: no limit for this MachinePool, whose webhook sets 10s when it admits it"],
    });
    expect(unset("MachineSet")).toEqual({ "Node deletion": ["not set: a Machine takes 10s when it is created"] });
    expect(unset("MachineDeployment")).toEqual(unset("MachineSet"));
    expect(textsOf(rowsOf("MachinePool", templateFieldsOf(undefined)))).toEqual(unset("MachinePool"));
  });

  it("say what follows the taints of a MachineDeployment and of a MachineSet, and nothing for a MachinePool", () => {
    const noteOf = (kind: TemplateKind) => rowsOf(kind, templateFieldsOf(FULL)).find(({ id }) => id === "taints")?.note;

    expect(noteOf("MachineSet")).toBe("Reach the Node only while the feature gate MachineTaintPropagation is on.");
    expect(noteOf("MachineDeployment")).toBe(noteOf("MachineSet"));
    expect(noteOf("MachinePool")).toBeUndefined();
  });

  it("say what follows the readiness gates of a KubeadmControlPlane, which adds its own, and of no other kind (SPEC-0011, The details, 10)", () => {
    const gatesOf = (kind: TemplateKind, template: unknown = FULL) =>
      rowsOf(kind, templateFieldsOf(template)).find(({ id }) => id === "readiness-gates");

    expect(gatesOf("KubeadmControlPlane")?.note).toBe(
      "The control plane adds its own to every Machine: four, and six when it manages etcd.",
    );
    for (const kind of [...KINDS.map(([name]) => name), ...CLASS_KINDS]) {
      expect(gatesOf(kind)).toBeDefined();
      expect(gatesOf(kind)?.note).toBeUndefined();
    }
    // The row stays hidden while the template sets none.
    expect(gatesOf("KubeadmControlPlane", { spec: {} })).toBeUndefined();
  });

  it("read the template of a control plane and the fields of a class by the same names, and never show the annotation that the extension holds back", () => {
    // The template of the control plane of `healthy`, with a limit of the deletion, which it leaves unset.
    const template = fieldsOf(fieldsOf(objectOf("healthy", "KubeadmControlPlane").spec)?.machineTemplate);
    const spec = { ...fieldsOf(template?.spec), deletion: { nodeDrainTimeoutSeconds: 60 } };

    expect(textsOf(rowsOf("KubeadmControlPlane", templateFieldsOf({ ...template, spec })))).toEqual({
      "Node drain": ["limit 60s"],
      "Node deletion": ["not set: a Machine takes 10s when it is created"],
      Labels: ["cluster.x-k8s.io/cluster-name=freelens-capi-healthy", "topology.cluster.x-k8s.io/owned="],
    });

    // A class of a ClusterClass holds the fields of the spec beside its metadata (SPEC-0012, "The details", 6 and 7).
    const ofClass = { class: "workers", ...FULL.spec, metadata: FULL.metadata };
    const fields = templateFieldsOf({ metadata: ofClass.metadata, spec: ofClass });

    expect(fields).toMatchObject({ failureDomain: "zone-a", minReadySeconds: 30, nodeDrainTimeoutSeconds: 60 });
    expect(fields.annotations).toEqual([{ key: "note", value: "kept" }]);
    expect(fields.heldAnnotations).toEqual(["kubectl.kubernetes.io/last-applied-configuration"]);
  });

  it.each(KINDS)(
    "of a %s of the fixtures: the limit that its template holds and the labels that its Machines take",
    (kind, object) => {
      const rows = textsOf(rowsOf(kind, templateFieldsOf(templateOf(object))));

      // The webhook of a MachinePool writes the limit, and those of the two others leave it unset.
      expect(rows["Node deletion"]).toEqual([
        kind === "MachinePool" ? "limit 10s" : "not set: a Machine takes 10s when it is created",
      ]);
      expect(rows.Labels).toContain("topology.cluster.x-k8s.io/owned=");
      expect(Object.keys(rows)).toEqual(["Node deletion", "Labels"]);
    },
  );

  it.each(CLASS_KINDS)(
    "hide every row of a %s that is unset, the limit of the Node deletion included (SPEC-0012, P10)",
    (kind) => {
      expect(rowsOf(kind, templateFieldsOf({ metadata: {}, spec: {} }))).toEqual([]);
    },
  );

  it.each(CLASS_KINDS)("of a %s are those of the other kinds, with every field set (SPEC-0012, P10)", (kind) => {
    const withoutNote = (rows: readonly TemplateRow[]) => rows.map(({ id, label, values }) => ({ id, label, values }));

    expect(withoutNote(rowsOf(kind, templateFieldsOf(FULL)))).toEqual(
      withoutNote(rowsOf("MachinePool", templateFieldsOf(FULL))),
    );
  });

  it("say what follows the taints of a part of a class, and nothing for a class of MachinePools (SPEC-0012, P10)", () => {
    const note = "Reach the Node only while the feature gate MachineTaintPropagation is on.";

    expect(
      CLASS_KINDS.map((kind) => rowsOf(kind, templateFieldsOf(FULL)).find(({ id }) => id === "taints")?.note),
    ).toEqual([note, note, undefined]);
  });

  it("of a KubeadmControlPlaneTemplate have no limit of the Node deletion while it is unset, and say what follows its taints, and nothing after readiness gates (SPEC-0011, P13)", () => {
    const rows = rowsOf("KubeadmControlPlaneTemplate", templateFieldsOf(FULL));

    expect(rowsOf("KubeadmControlPlaneTemplate", templateFieldsOf({}))).toEqual([]);
    expect(rows.find(({ id }) => id === "node-deletion")?.values).toEqual([{ text: "limit 10s" }]);
    expect(rows.find(({ id }) => id === "taints")?.note).toBe(
      "Reach the Node only while the feature gate MachineTaintPropagation is on.",
    );
    expect(rows.find(({ id }) => id === "readiness-gates")?.note).toBeUndefined();
  });
});
