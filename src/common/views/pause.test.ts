import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { ObjectSet } from "../../../test/status-views";
import { pausedObjectsOf, pausePlanOf, pauseVerbsOf } from "./pause";
import { PAUSE_ACTION_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ClusterObject, KubeObjectData } from "../status/index";
import type { Part } from "./context";
import type { PauseInput, PausePlan, PauseReads, PauseVerb } from "./pause";

// Pause and Resume of a Cluster, and the row "Paused objects" (SPEC-0019, U2, U3), over the fixtures, whose objects a case
// changes. The words are written here as the spec has them.

// An object of the fixtures, which a case changes.
interface Writable {
  apiVersion: string;
  kind: string;
  metadata: Record<string, any>;
  spec: any;
  status?: any;
}

type Change = (objects: Writable[]) => void;

const ANNOTATION = "cluster.x-k8s.io/paused";
const WORKER = "freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm";
const MEMBER = "freelens-capi-paused-q6kg9-lsjbh";
const DEPLOYMENT = "freelens-capi-paused-md-0-vzf8f";
const SET = "freelens-capi-paused-md-0-vzf8f-62l5g";
const CONTROL_PLANE = "freelens-capi-paused-q6kg9";
const DELETED = "2025-12-31T23:59:50Z";
// What no pause of a Cluster stops, which the reads leave out.
const LEFT_OUT = /^(Cluster|ClusterClass|ClusterResourceSet|ClusterResourceSetBinding|IPAddress|.*Template)$/;

const named = (objects: Writable[], kind: string, name?: string): Writable => {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
};
const edit =
  (kind: string, name: string | undefined, change: (object: Writable) => void): Change =>
  (objects) =>
    change(named(objects, kind, name));
const onCluster = (change: (object: Writable) => void) => edit("Cluster", undefined, change);
const annotate = (kind: string, name: string | undefined, key: string, value = ""): Change =>
  edit(kind, name, ({ metadata }) => {
    metadata.annotations = { ...metadata.annotations, [key]: value };
  });
const remove = (kind: string, name?: string): Change =>
  edit(kind, name, ({ metadata }) => {
    metadata.deletionTimestamp = DELETED;
  });
const paused = (value: boolean | undefined) =>
  onCluster(({ spec }) => {
    if (value === undefined) delete spec.paused;
    else spec.paused = value;
  });
const pausedCondition = (kind: string, name: string | undefined, status: string | undefined): Change =>
  edit(kind, name, (object) => {
    object.status.conditions = object.status.conditions.flatMap((condition: { type: string }) =>
      condition.type !== "Paused" ? [condition] : status === undefined ? [] : [{ ...condition, status }],
    );
  });
const wroteBy = (manager: string, fieldsV1: unknown, time = "2026-01-01T00:00:00Z") =>
  onCluster(({ metadata }) => {
    metadata.managedFields = [...(metadata.managedFields ?? []), { manager, operation: "Update", time, fieldsV1 }];
  });
const FIELD = { "f:spec": { "f:paused": {} } };
const OWN = { "f:metadata": { "f:annotations": { [`f:${ANNOTATION}`]: {} } } };

// The input of a view over a set of the fixtures, the Cluster with its uid, as the reads of a view give it.
function inputOf(state: string, changes: readonly Change[] = [], more: Partial<PauseReads> = {}): PauseReads {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  named(objects, "Cluster").metadata.uid = "the-uid";
  for (const change of changes) change(objects);

  const set = new ObjectSet(state, objects as unknown as KubeObject[]);
  const partOf = (object: KubeObject): Part => ({
    object: object as unknown as KubeObjectData,
    status: set.statusOf(object, CAPTURE),
    pending: false,
  });
  const parts = set.objects.filter(({ kind }) => !LEFT_OUT.test(kind)).map(partOf);

  return {
    state: "read",
    place: "tree",
    cluster: partOf(set.ofKind("Cluster")[0]) as Part & { readonly object: ClusterObject },
    parts,
    loading: [],
    notRead: [],
    machines: parts.filter(({ object }) => object.kind === "Machine").length,
    addOns: false,
    ...more,
  };
}

const CLUSTER = { namespace: "ns", name: "md" };
const planOf = (verb: PauseVerb, input: PauseInput, now = CAPTURE): PausePlan => pausePlanOf(verb, CLUSTER, input, now);
const byField = (changes: readonly Change[] = [], more?: Partial<PauseReads>) => inputOf("paused", changes, more);
const byAnnotation = (changes: readonly Change[] = [], more?: Partial<PauseReads>) =>
  inputOf("paused", [paused(undefined), annotate("Cluster", undefined, ANNOTATION), ...changes], more);
const byBoth = (changes: readonly Change[] = []) =>
  inputOf("paused", [annotate("Cluster", undefined, ANNOTATION), ...changes]);
// The one kind whose controllers the annotation of the Cluster stops too.
const claimsByAnnotation = (changes: readonly Change[] = []) =>
  inputOf("ip-addresses", [annotate("Cluster", undefined, ANNOTATION), ...changes]);
const running = (changes: readonly Change[] = [], more?: Partial<PauseReads>) => inputOf("healthy", changes, more);

const TARGET = {
  group: "cluster.x-k8s.io",
  version: "v1beta2",
  resource: "clusters",
  kind: "Cluster",
  namespace: "ns",
  name: "md",
  uid: "the-uid",
};
const FIELD_PATH = "/spec/paused";
const ANNOTATION_PATH = "/metadata/annotations/cluster.x-k8s.io~1paused";
const FIELD_LABEL = "spec.paused";
const ANNOTATION_LABEL = "metadata.annotations[cluster.x-k8s.io/paused]";

describe("the action that is offered (SPEC-0019, P2, P3)", () => {
  it.each([
    ["no form", running(), ["pause"]],
    ["the field false", running([paused(false)]), ["pause"]],
    ["the field", byField(), ["resume"]],
    ["the annotation alone", byAnnotation(), ["pause", "resume"]],
    [
      "the annotation, whatever its value",
      running([annotate("Cluster", undefined, ANNOTATION, "false")]),
      ["pause", "resume"],
    ],
    ["both", byBoth(), ["resume"]],
    ["the field, while the Cluster is being deleted", byField([remove("Cluster")]), ["resume"]],
    ["no form, while the Cluster is being deleted", running([remove("Cluster")]), ["pause"]],
    ["a Cluster that is not there", { state: "gone" }, []],
    ["a Cluster that was not read", { state: "not-read" }, []],
  ] as const)("is, with %s, %j", (_, input, verbs) => {
    expect(pauseVerbsOf(input as PauseInput)).toEqual(verbs);
  });
});

describe("the requests (SPEC-0019, P1)", () => {
  const fieldOf = (from: boolean | null, to: boolean | null) => ({ path: FIELD_PATH, label: FIELD_LABEL, from, to });
  const annotationOf = (from: string | null) => ({ path: ANNOTATION_PATH, label: ANNOTATION_LABEL, from, to: null });

  it("pause by the field, from what it is, over the annotation too", () => {
    const base = { verb: "patch", target: TARGET, guards: [] };

    expect(planOf("pause", running()).writes).toEqual([{ ...base, ...fieldOf(null, true) }]);
    expect(planOf("pause", running([paused(false)])).writes).toEqual([{ ...base, ...fieldOf(false, true) }]);
    expect(planOf("pause", byAnnotation()).writes).toEqual([{ ...base, ...fieldOf(null, true) }]);
  });

  it("resume by the field, with a test of the annotation only when the Cluster has annotations", () => {
    const bare = onCluster(({ metadata }) => delete metadata.annotations);
    const guard = { path: ANNOTATION_PATH, value: null };

    expect(planOf("resume", byField([bare])).writes).toEqual([
      { verb: "patch", target: TARGET, guards: [], ...fieldOf(true, null) },
    ]);
    expect(planOf("resume", byField([annotate("Cluster", undefined, "another", "x")])).writes).toEqual([
      { verb: "patch", target: TARGET, guards: [guard], ...fieldOf(true, null) },
    ]);
  });

  it.each(["", "false", "true"])("resume by the annotation %j, with a test of the field as it is", (value) => {
    const annotated = annotate("Cluster", undefined, ANNOTATION, value);
    const writesOf = (field: boolean | undefined) => planOf("resume", running([paused(field), annotated])).writes;
    const write = { verb: "patch", target: TARGET, ...annotationOf(value) };

    expect(writesOf(undefined)).toEqual([{ ...write, guards: [{ path: FIELD_PATH, value: null }] }]);
    expect(writesOf(false)).toEqual([{ ...write, guards: [{ path: FIELD_PATH, value: false }] }]);
  });

  it("resume by both in one request", () => {
    expect(planOf("resume", byBoth()).writes).toEqual([
      { verb: "patch", target: TARGET, guards: [], ...fieldOf(true, null), also: [annotationOf("")] },
    ]);
  });

  it("rest on the forms that the action writes, and offer those of now when they changed", () => {
    const bases = (verb: PauseVerb, inputs: readonly PauseInput[]) =>
      new Set(inputs.map((input) => planOf(verb, input).basis)).size;

    expect(bases("pause", [running(), running([paused(false)]), byField()])).toBe(3);
    // Pause says the same request with the annotation and without it.
    expect(bases("pause", [running(), byAnnotation()])).toBe(1);
    expect(bases("resume", [byField(), byAnnotation(), byBoth(), running(), running([paused(false)])])).toBe(5);
    expect(bases("resume", [byAnnotation(), running([annotate("Cluster", undefined, ANNOTATION, "other")])])).toBe(2);
    expect(planOf("resume", byField()).changed).toEqual({
      words: "The pause changed while you were here.",
      button: "Show it as it is now",
    });
    expect(planOf("pause", running()).changed).toEqual(planOf("resume", byField()).changed);
  });

  it("change nothing when nothing is left to do, on each field that the action may have asked to change", () => {
    const pause = planOf("pause", byField());
    const resume = planOf("resume", running());

    expect(pause.changed).toEqual({ words: "This Cluster is paused already." });
    expect(pause.writes).toEqual([{ verb: "patch", target: TARGET, guards: [], ...fieldOf(true, true) }]);
    expect(resume.changed).toEqual({ words: "This Cluster is not paused any more." });
    expect(resume.writes).toEqual([
      { verb: "patch", target: TARGET, guards: [], ...fieldOf(null, null) },
      { verb: "patch", target: TARGET, guards: [], ...annotationOf(null) },
    ]);
    expect([pause.then, resume.then, resume.notUndone]).toEqual([[], [], []]);
  });

  it("are none for a Cluster that went, or that is not read any more", () => {
    for (const verb of ["pause", "resume"] as const) {
      const gone = planOf(verb, { state: "gone" });
      const notRead = planOf(verb, { state: "not-read" });

      expect(gone).toMatchObject({ gone: "The Cluster is not there any more.", writes: [] });
      expect(gone.problem).toBeUndefined();
      expect(notRead).toMatchObject({ problem: "The Cluster could not be read.", writes: [] });
      expect(notRead.gone).toBeUndefined();
    }
  });

  it("carry the words of the button and of the notification", () => {
    expect(planOf("pause", running())).toMatchObject({
      confirm: "Pause",
      accepted: "Asked to pause Cluster md. Its details say which objects have stopped.",
      acceptedLate: "Cluster md is paused.",
    });
    expect(planOf("resume", byField())).toMatchObject({
      confirm: "Resume",
      accepted: "Asked to resume Cluster md.",
      acceptedLate: "Cluster md is not paused any more.",
    });
  });
});

// A row of a table of words: said in the first input, and in no other.
type Row = readonly [title: string, words: string, said: PauseInput, ...silent: PauseInput[]];

function expectRow(verb: PauseVerb, [, words, said, ...silent]: Row): void {
  // A sentence that names objects is absent under any names.
  const stem = words.includes(": ") ? words.slice(0, words.indexOf(": ") + 1) : words;

  expect(planOf(verb, said).then).toContain(words);
  expect(silent.length).toBeGreaterThan(0);
  for (const input of silent) expect(planOf(verb, input).then.filter((line) => line.startsWith(stem))).toEqual([]);
}

describe("what the confirmation of Pause says (SPEC-0019, P4)", () => {
  const always = [
    "Cluster API stops working on this Cluster: no machine is created, replaced, repaired or deleted, and no upgrade goes on.",
    "The workload cluster, and what runs on it, keeps running.",
    "What is asked meanwhile, a deletion too, waits, and starts at the resume.",
  ];
  const plain = onCluster(({ spec }) => delete spec.topology);
  const core = (input: PauseReads): PauseReads => ({
    ...input,
    parts: input.parts.filter(({ object }) => !object.kind.startsWith("Dev")),
  });

  it("is three lines for a Cluster with nothing else to say, and the rows of the table in their order", () => {
    expect(planOf("pause", core(running([plain])))).toMatchObject({ then: always, others: [], notUndone: [] });
    expect(
      planOf("pause", running([annotate("Cluster", undefined, ANNOTATION), remove("Cluster")], { addOns: true })).then,
    ).toEqual([
      ...always,
      PAUSE_ACTION_WORDS.machinesToo,
      PAUSE_ACTION_WORDS.deletionStops,
      PAUSE_ACTION_WORDS.providers,
      PAUSE_ACTION_WORDS.addOns,
      PAUSE_ACTION_WORDS.defaults,
    ]);
  });

  it.each<Row>([
    ["the annotation alone", "The Cluster alone is paused: this stops its machines too.", byAnnotation(), running()],
    [
      "a Cluster that is being deleted",
      "Its deletion stops where it is, and goes on at the resume. What was already asked of the infrastructure goes on. The deletion is not cancelled, and nothing can cancel it.",
      running([remove("Cluster")]),
      running(),
    ],
    [
      "an object of a provider",
      "What a provider runs stops only if the provider honours the pause. The details say which objects do.",
      running(),
      core(running()),
    ],
    ["a ClusterResourceSet", "Its ClusterResourceSets go on applying.", running([], { addOns: true }), running()],
    [
      "a topology",
      "The API server may also fill in defaults of its class that this Cluster does not have yet.",
      running(),
      running([plain]),
    ],
  ])("says its row for %s, and not without", (...row) => {
    expectRow("pause", row as unknown as Row);
  });

  it("says that a claim of an address is of a provider too", () => {
    const claims = inputOf("ip-addresses");
    const only = { ...claims, parts: claims.parts.filter(({ object }) => object.kind === "IPAddressClaim") };

    expect(only.parts.length).toBeGreaterThan(0);
    expect(planOf("pause", only).then).toContain(PAUSE_ACTION_WORDS.providers);
  });

  it("says what stops halfway: the activities in progress, without a deletion", () => {
    const rolling = inputOf("rolling-out");
    const deleting = planOf("pause", inputOf("deleting")).then;
    const names =
      rolling.cluster.status.activities.state === "read"
        ? rolling.cluster.status.activities.activities.map(({ name }) => name)
        : [];

    expect(names).toContain("Rolling out");
    expect(planOf("pause", rolling).then).toContain(`Stopped halfway: ${names.join(", ")}.`);
    expect(planOf("pause", running()).then.join()).not.toContain("Stopped halfway");
    expect(deleting.join()).not.toContain("Deleting");
    // Under the annotation the conditions of the Cluster are those of when it was set: what goes on now is not known.
    expect(
      planOf("pause", inputOf("rolling-out", [annotate("Cluster", undefined, ANNOTATION)])).then.join(),
    ).not.toContain("Stopped halfway");
  });

  it("says, as not undone, that a Machine that is starting with a KubeadmConfig may never join", () => {
    const token = [
      "A Machine that is still starting may never join: its token lasts 15 minutes by default, and nobody renews it.",
    ];
    const starting = inputOf("provisioning");
    const ofAnother: Change = (objects) => {
      for (const object of objects) {
        if (object.kind === "Machine") object.spec.bootstrap.configRef.kind = "AnotherConfig";
      }
    };

    expect(planOf("pause", starting).notUndone).toEqual(token);
    expect(planOf("pause", running()).notUndone).toEqual([]);
    expect(planOf("pause", inputOf("provisioning", [ofAnother])).notUndone).toEqual([]);
  });

  it("names who wrote the field last, when it can write it again, and asks for no name", () => {
    const wrote = (manager: string) => planOf("pause", running([paused(false), wroteBy(manager, FIELD)]));

    expect(wrote("another-tool").others).toEqual(["another-tool wrote this field last, and can write it again."]);
    expect(wrote("kubectl-patch").others).toEqual([]);
    expect(wrote("clusterctl").typedName).toBeUndefined();
    expect(planOf("pause", running([remove("Cluster")])).typedName).toBeUndefined();
  });
});

describe("what the confirmation of Resume says (SPEC-0019, P4, P5)", () => {
  const NOTHING_WAITS = "Nothing read here says that it waits. Other work can still start.";
  const newer = (kind: string, name?: string) =>
    edit(kind, name, (object) => {
      object.metadata.generation = 9;
    });
  const silent = (kind: string) =>
    edit(kind, undefined, (object) => {
      object.metadata.generation = 9;
      delete object.status;
    });
  const rolloutAfter = (kind: string, after: string) =>
    edit(kind, undefined, ({ spec }) => {
      spec.rollout = { ...spec.rollout, after };
    });
  const REMEDIATE = "cluster.x-k8s.io/remediate-machine";
  const PASSED = "2025-12-31T23:59:59Z";

  it("is, for a Cluster on which nothing is seen to wait, what starts, and what no view knows", () => {
    expect(planOf("resume", byField())).toMatchObject({
      then: [
        "Cluster API works on this Cluster again. What waited starts at once, all together.",
        NOTHING_WAITS,
        "The topology may change more: what changed in the Cluster or in its class is not listed here.",
        "The API server may also fill in defaults of its class that this Cluster does not have yet.",
        "A health check counts the time spent paused: a Machine that was unhealthy for longer than its limit is replaced at once.",
      ],
      others: [],
      notUndone: ["A new pause stops what has started where it is, and brings nothing back."],
    });
    expect(planOf("resume", byField()).typedName).toBeUndefined();
  });

  it("has its rows in the order of the table", () => {
    const input = byField(
      [
        wroteBy("clusterctl", FIELD),
        remove("Cluster"),
        remove("MachineSet"),
        newer("KubeadmControlPlane"),
        silent("DevCluster"),
        annotate("Machine", MEMBER, REMEDIATE),
        rolloutAfter("MachineDeployment", PASSED),
        annotate("KubeadmControlPlane", undefined, ANNOTATION),
      ],
      { notRead: ["Machines"] },
    );

    expect(planOf("resume", input).then).toEqual([
      PAUSE_ACTION_WORDS.move("2 are here now."),
      PAUSE_ACTION_WORDS.deletionGoesOn,
      PAUSE_ACTION_WORDS.resumeStarts,
      `Being deleted: MachineSet ${SET}, with its Machine.`,
      `Changed meanwhile: KubeadmControlPlane ${CONTROL_PLANE}.`,
      "These do not say whether they changed: DevCluster.",
      `Marked for remediation: Machine ${MEMBER}.`,
      `Its date for a rollout has passed: MachineDeployment ${DEPLOYMENT}.`,
      "Not read here: Machines. What waits there is not listed.",
      PAUSE_ACTION_WORDS.topologyMore,
      PAUSE_ACTION_WORDS.defaults,
      PAUSE_ACTION_WORDS.healthChecks,
      `Still paused after this, by their own annotation: KubeadmControlPlane ${CONTROL_PLANE}.`,
    ]);
  });

  it.each<Row>([
    [
      "a Cluster that is being deleted",
      "This Cluster is being deleted: its deletion goes on at once, and takes its machines.",
      byField([remove("Cluster")]),
      byField(),
    ],
    [
      "the field",
      "Cluster API works on this Cluster again. What waited starts at once, all together.",
      byBoth(),
      byAnnotation(),
    ],
    [
      "the annotation alone, with a topology",
      "The topology of the Cluster works again. Its machines were not paused: the annotation does not stop them.",
      byAnnotation(),
      byField(),
      byBoth(),
      byAnnotation([onCluster(({ spec }) => delete spec.topology)]),
    ],
    [
      "the annotation alone, without a topology",
      "Cluster API works on the Cluster object again. Its machines were not paused.",
      byAnnotation([onCluster(({ spec }) => delete spec.topology)]),
      byAnnotation(),
      byField([onCluster(({ spec }) => delete spec.topology)]),
    ],
    [
      "a claim of an address under the annotation alone",
      "Its claims of IP addresses go on too.",
      claimsByAnnotation(),
      byAnnotation(),
      inputOf("ip-addresses", [paused(true)]),
    ],
    [
      "an object that is being deleted",
      `Being deleted: Machine ${WORKER}.`,
      byField([remove("Machine", WORKER)]),
      byField(),
      byAnnotation([remove("Machine", WORKER)]),
    ],
    [
      "an object that changed",
      `Changed meanwhile: MachineDeployment ${DEPLOYMENT}.`,
      byField([newer("MachineDeployment")]),
      byField(),
      byField([newer("MachineDeployment"), remove("MachineDeployment")]),
      byAnnotation([newer("MachineDeployment")]),
      claimsByAnnotation([newer("IPAddressClaim", "fulfilled")]),
    ],
    [
      "a kind that does not say whether it changed, once",
      "These do not say whether they changed: DevMachine.",
      byField([
        (objects) => {
          for (const object of objects) if (object.kind === "DevMachine") delete object.status;
        },
      ]),
      byField(),
      byAnnotation([silent("DevMachine")]),
      claimsByAnnotation([silent("IPAddressClaim")]),
    ],
    [
      "a Machine marked for remediation, whatever the value",
      `Marked for remediation: Machine ${WORKER}.`,
      byField([annotate("Machine", WORKER, REMEDIATE, "false")]),
      byField(),
      byField([annotate("Machine", WORKER, REMEDIATE), remove("Machine", WORKER)]),
      byField([annotate("KubeadmConfig", undefined, REMEDIATE)]),
      byAnnotation([annotate("Machine", WORKER, REMEDIATE)]),
    ],
    [
      "a MachineDeployment whose date passed since the pause",
      `Its date for a rollout has passed: MachineDeployment ${DEPLOYMENT}.`,
      byField([rolloutAfter("MachineDeployment", PASSED)]),
      byField(),
      byField([rolloutAfter("MachineDeployment", "2025-12-31T23:58:00Z")]),
      byField([rolloutAfter("MachineDeployment", "2026-01-01T00:00:01Z")]),
      byField([rolloutAfter("MachineSet", PASSED)]),
      // Nothing says since when it is paused.
      byField([rolloutAfter("MachineDeployment", PASSED), pausedCondition("MachineDeployment", undefined, "False")]),
      byField([rolloutAfter("MachineDeployment", PASSED), remove("MachineDeployment")]),
      byAnnotation([rolloutAfter("MachineDeployment", PASSED)]),
    ],
    [
      "a control plane whose date passed since the pause",
      `Its date for a rollout has passed: KubeadmControlPlane ${CONTROL_PLANE}.`,
      byField([rolloutAfter("KubeadmControlPlane", PASSED)]),
      byField(),
    ],
    [
      "kinds that were not read, or still load",
      "Not read here: MachineSets, Machines. What waits there is not listed.",
      byField([], { notRead: ["MachineSets"], loading: ["Machines"] }),
      byField(),
      byAnnotation([], { notRead: ["MachineSets"] }),
    ],
    [
      "the list",
      "Not read here: bootstrap configs, infrastructure machines, IPAddressClaims. What waits there is not listed.",
      byField([], { place: "list" }),
      byField(),
    ],
    [
      "the panel of the host",
      "The tree reads more.",
      byField([], { place: "host" }),
      byField(),
      byAnnotation([], { place: "host" }),
    ],
    [
      "nothing that waits, also beside what was not read",
      NOTHING_WAITS,
      byField([silent("DevCluster")], { notRead: ["Machines"], place: "list" }),
      byField([remove("Machine", WORKER)]),
      byField([newer("MachineDeployment")]),
      byField([annotate("Machine", WORKER, REMEDIATE)]),
      byField([rolloutAfter("MachineDeployment", PASSED)]),
      byField([remove("Cluster")]),
      inputOf("rolling-out", [paused(true)]),
      byAnnotation(),
    ],
    [
      "a topology",
      "The topology may change more: what changed in the Cluster or in its class is not listed here.",
      byAnnotation(),
      byField([onCluster(({ spec }) => delete spec.topology)]),
    ],
    [
      "a health check",
      "A health check counts the time spent paused: a Machine that was unhealthy for longer than its limit is replaced at once.",
      byField(),
      { ...byField(), parts: byField().parts.filter(({ object }) => object.kind !== "MachineHealthCheck") },
      byAnnotation(),
    ],
    [
      "an object with its own annotation",
      `Still paused after this, by their own annotation: Machine ${WORKER}.`,
      byField([annotate("Machine", WORKER, ANNOTATION)]),
      byField(),
    ],
    [
      "an object with its own annotation under that of the Cluster",
      `Still paused after this, by their own annotation: Machine ${WORKER}.`,
      byAnnotation([annotate("Machine", WORKER, ANNOTATION, "false")]),
      byAnnotation(),
    ],
  ])("says its row for %s, and not without", (...row) => {
    expectRow("resume", row as unknown as Row);
  });

  it("says what goes on: the activities that the pause blocks, without the pause and a deletion", () => {
    const line = (input: PauseInput) => planOf("resume", input).then.filter((each) => each.startsWith("Goes on"));
    const rolling = inputOf("rolling-out", [paused(true)]);
    const names =
      rolling.cluster.status.activities.state === "read"
        ? rolling.cluster.status.activities.activities.map(({ name }) => name).filter((name) => name !== "Paused")
        : [];

    expect(names).toContain("Rolling out");
    expect(line(rolling)).toEqual([`Goes on from where it stopped: ${names.join(", ")}.`]);
    expect(line(byField())).toEqual([]);
    expect(line(byField([remove("Cluster")])).join()).not.toContain("Deleting");
    // The annotation alone stopped none of them: the machines of the Cluster were not paused (F2).
    expect(line(inputOf("rolling-out", [annotate("Cluster", undefined, ANNOTATION)]))).toEqual([]);
  });

  describe("of an owner that is being deleted", () => {
    it("names it once with its Machines, which it names nowhere else, nor as changed", () => {
      const { then } = planOf(
        "resume",
        byField([
          remove("MachineDeployment"),
          remove("Machine", WORKER),
          newer("MachineDeployment"),
          newer("MachineSet"),
          newer("Machine", WORKER),
          annotate("Machine", WORKER, REMEDIATE),
        ]),
      );

      expect(then).toContain(`Being deleted: MachineDeployment ${DEPLOYMENT}, with its Machine.`);
      expect(then.join()).not.toMatch(/Changed meanwhile|Marked for remediation/);
    });

    it("counts the Machines of a control plane, and names one with none alone", () => {
      const none = byField([remove("KubeadmControlPlane")]);

      expect(planOf("resume", none).then).toContain(
        `Being deleted: KubeadmControlPlane ${CONTROL_PLANE}, with its Machine.`,
      );
      expect(
        planOf("resume", { ...none, parts: none.parts.filter(({ object }) => object.kind !== "Machine") }).then,
      ).toContain(`Being deleted: KubeadmControlPlane ${CONTROL_PLANE}.`);
    });

    it("counts a Machine once when its MachineSet is being deleted too", () => {
      expect(planOf("resume", byField([remove("MachineSet"), remove("MachineDeployment")])).then).toContain(
        `Being deleted: MachineDeployment ${DEPLOYMENT}, with its Machine, MachineSet ${SET}.`,
      );
    });

    it("counts more Machines than one", () => {
      const twice: Change = (objects) => {
        const machine = structuredClone(named(objects, "Machine", WORKER));

        machine.metadata.name = "another";
        objects.push(machine);
      };

      expect(planOf("resume", byField([twice, remove("MachineSet")])).then).toContain(
        `Being deleted: MachineSet ${SET}, with its 2 Machines.`,
      );
    });
  });

  it("names five objects of a kind in the order of their names, and counts the others", () => {
    const more =
      (count: number): Change =>
      (objects) => {
        const machine = named(objects, "Machine", WORKER);

        machine.metadata.name = "m-1";
        machine.metadata.deletionTimestamp = DELETED;
        for (let at = count; at > 1; at--) {
          objects.push({ ...structuredClone(machine), metadata: { ...machine.metadata, name: `m-${at}` } });
        }
      };
    const five = "Machine m-1, Machine m-2, Machine m-3, Machine m-4, Machine m-5";

    expect(planOf("resume", byField([more(5)])).then).toContain(`Being deleted: ${five}.`);
    expect(planOf("resume", byField([more(8)])).then).toContain(`Being deleted: ${five}, and 3 more.`);
  });

  describe("of clusterctl (P5)", () => {
    const move = (machines: string) =>
      `clusterctl set this pause, as it does while it moves a Cluster to another management cluster. If a move is running, do not resume here: clusterctl resumes the Cluster by itself at its end. If a move stopped halfway, resume only in the management cluster where the Cluster is to stay, and only when all its Machines are there: ${machines} Resumed in both places, or with Machines missing, controllers can create and delete machines that are in use.`;
    const byClusterctl = wroteBy("clusterctl", FIELD);

    it("is the first line, with the Machines that are here, and the name is typed", () => {
      const plan = planOf("resume", byField([byClusterctl]));

      expect(plan.then[0]).toBe(move("2 are here now."));
      expect(plan.typedName).toBe("md");
      expect(planOf("resume", byField([byClusterctl], { machines: 1 })).then[0]).toBe(move("1 is here now."));
      expect(planOf("resume", byField([byClusterctl], { machines: undefined })).then[0]).toBe(
        move("its Machines could not be read here."),
      );
    });

    it("is said beside another manager of the same field, older or newer", () => {
      for (const time of ["2025-12-31T00:00:00Z", "2026-01-01T00:00:09Z"]) {
        const plan = planOf("resume", byField([byClusterctl, wroteBy("another-tool", FIELD, time)]));

        expect(plan.then[0]).toBe(move("2 are here now."));
        expect(plan.typedName).toBe("md");
      }
    });

    it("is not said of another manager, of another field, nor once the field is not there", () => {
      for (const input of [
        byField([wroteBy("another-tool", FIELD)]),
        byField([wroteBy("clusterctl", { "f:spec": { "f:topology": {} } })]),
        byAnnotation([byClusterctl]),
        byField([wroteBy("clusterctl", OWN)]),
      ]) {
        const plan = planOf("resume", input);

        expect(plan.then.join()).not.toContain("clusterctl set this pause");
        expect(plan.typedName).toBeUndefined();
      }
    });
  });

  it("asks for the name of a Cluster that is being deleted, by either form", () => {
    for (const input of [byField([remove("Cluster")]), byAnnotation([remove("Cluster")])]) {
      expect(planOf("resume", input).typedName).toBe("md");
      expect(planOf("resume", input).then[0]).toBe(PAUSE_ACTION_WORDS.deletionGoesOn);
    }
  });

  it("says who set each form that is there, the same sentence once", () => {
    const othersOf = (input: PauseInput) => planOf("resume", input).others;
    const tool = [wroteBy("tool", FIELD), wroteBy("tool", OWN)];

    expect(othersOf(byField(tool))).toEqual(["Set by tool. It can set it again."]);
    expect(othersOf(byBoth(tool))).toEqual(["Set by tool. It can set it again."]);
    expect(othersOf(byBoth([wroteBy("kubectl-annotate", OWN), wroteBy("tool", FIELD)]))).toEqual([
      "Set by tool. It can set it again.",
      "Set by kubectl-annotate.",
    ]);
    expect(othersOf(byAnnotation([wroteBy("tool", FIELD), wroteBy("Freelens", OWN)]))).toEqual(["Set by Freelens."]);
    expect(othersOf(byBoth())).toEqual([]);
  });

  it("never says that nothing waits, and that nothing read says it only beside no row that says it", () => {
    let said = 0;

    for (const state of STATES) {
      const count = fixtureSet(state).filter(({ kind }) => kind === "Cluster").length;

      if (count !== 1) continue;

      const { then } = planOf("resume", inputOf(state, [paused(true)]));
      const waits = then.some((line) =>
        /^(This Cluster is being deleted|Being deleted|Goes on|Changed meanwhile|Marked|Its date)/.test(line),
      );

      expect(then.join(), state).not.toMatch(/nothing waits/i);
      expect(then.includes(NOTHING_WAITS), state).toBe(!waits);
      if (!waits) said++;
    }
    expect(said).toBeGreaterThan(0);
  });
});

describe("the row Paused objects (SPEC-0019, P6)", () => {
  const linesOf = (input: PauseInput) => {
    const row = pausedObjectsOf(input);

    return row?.state === "counted" ? row.lines : row?.state;
  };
  const resumed = (changes: readonly Change[] = [], more?: Partial<PauseReads>) =>
    running([paused(false), ...changes], more);

  it("says that all say it", () => {
    expect(linesOf(byField())).toEqual(["12 of 12 say that they are paused."]);
  });

  it("names those that do not say it yet, and leaves out of both numbers those that say nothing", () => {
    expect(
      linesOf(byField([pausedCondition("Machine", WORKER, "False"), pausedCondition("Machine", MEMBER, "False")])),
    ).toEqual([`10 of 12 say that they are paused. Not yet: Machine ${WORKER}, Machine ${MEMBER}.`]);
    expect(
      linesOf(
        byField([pausedCondition("DevCluster", undefined, undefined), pausedCondition("Machine", WORKER, "False")]),
      ),
    ).toEqual([
      `10 of 11 say that they are paused. Not yet: Machine ${WORKER}.`,
      "1 does not say: DevCluster freelens-capi-paused-mb7z2.",
    ]);
  });

  it("leaves the count out when none says anything", () => {
    const input = byField([pausedCondition("DevCluster", undefined, undefined)]);
    const only = { ...input, parts: input.parts.filter(({ object }) => object.kind === "DevCluster") };

    expect(linesOf(only)).toEqual(["1 does not say: DevCluster freelens-capi-paused-mb7z2."]);
    expect(pausedObjectsOf({ ...only, parts: [] })).toBeUndefined();
  });

  it("does not count a KamajiControlPlane that says nothing", () => {
    expect(linesOf(inputOf("kamaji-paused"))).toEqual([
      "6 of 6 say that they are paused.",
      "1 does not say: KamajiControlPlane freelens-capi-kamaji-paused.",
    ]);
  });

  it("names, after the resume, those that still say it and that nothing asks", () => {
    const machine = "Machine";
    const still = resumed([pausedCondition("MachineDeployment", undefined, "True")]);
    const all = still.parts.filter(({ status }) => status.pause.said !== "nothing").length;
    const [deployment] = still.parts.filter(({ object }) => object.kind === "MachineDeployment");

    expect(linesOf(still)).toEqual([
      `1 of ${all} still say that they are paused: MachineDeployment ${deployment.object.metadata.name}.`,
    ]);
    expect(pausedObjectsOf(resumed())).toBeUndefined();
    // Its own annotation asks it still.
    expect(
      pausedObjectsOf(
        resumed([
          (objects) => {
            const { name } = named(objects, machine).metadata;

            annotate(machine, name, ANNOTATION)(objects);
            pausedCondition(machine, name, "True")(objects);
          },
        ]),
      ),
    ).toBeUndefined();
  });

  it("counts an object with its own annotation as paused, while the Cluster is", () => {
    expect(linesOf(byField([annotate("Machine", WORKER, ANNOTATION)]))).toEqual(["12 of 12 say that they are paused."]);
  });

  it("ends in the list and in the panel of the host with the tree, after the kinds that could not be read", () => {
    for (const place of ["list", "host"] as const) {
      expect(linesOf(byField([], { place, notRead: ["Machines", "DevCluster"] }))).toEqual([
        "12 of 12 say that they are paused.",
        "Not counted: Machines, DevCluster, which could not be read.",
        "The tree counts every object.",
      ]);
    }
  });

  it("waits while a kind loads, but where nothing says a pause", () => {
    expect(linesOf(byField([], { loading: ["Machines"] }))).toBe("loading");
    expect(linesOf(resumed([pausedCondition("MachineDeployment", undefined, "True")], { loading: ["Machines"] }))).toBe(
      "loading",
    );
    expect(linesOf(resumed([], { loading: ["Machines"] }))).toBeUndefined();
  });

  it("is not there under the annotation alone, nor for a Cluster that was not read", () => {
    expect(pausedObjectsOf(byAnnotation())).toBeUndefined();
    expect(pausedObjectsOf(claimsByAnnotation())).toBeUndefined();
    expect(pausedObjectsOf({ state: "gone" })).toBeUndefined();
    expect(pausedObjectsOf({ state: "not-read" })).toBeUndefined();
    expect(linesOf(byBoth())).toEqual(["12 of 12 say that they are paused."]);
  });
});
