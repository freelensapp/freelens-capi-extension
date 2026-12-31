import { describe, expect, it } from "vitest";
import {
  atIndex,
  bodyProblemOf,
  causesOf,
  changesNothing,
  deleteOptionsOf,
  fromOf,
  holdsEveryValue,
  indexOfItem,
  itemOf,
  jsonPatchOf,
  jsonPatchOfAnnotation,
  jsonPatchOfCheck,
  outcomeWordsOf,
  placeOfItem,
  placeOfPath,
  questionOf,
  quietRefusalOf,
  SERVER_NOW,
  shownOf,
  valueAt,
  valueWordsOf,
  warningsOf,
  writeLineOf,
} from "./write-requests";

import type { AnnotationPatch, DeleteRequest, FieldPatch, ObjectCreate } from "./write-requests";

const inTopology: FieldPatch = {
  verb: "patch",
  target: {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "clusters",
    kind: "Cluster",
    namespace: "default",
    name: "md",
    uid: "uid-md",
  },
  guards: [{ path: "/spec/topology/workers/machineDeployments/0/name", value: "md-0" }],
  path: "/spec/topology/workers/machineDeployments/0/replicas",
  label: "spec.topology.workers.machineDeployments[md-0].replicas",
  from: 3,
  to: 5,
};

const MARK = "cluster.x-k8s.io/delete-machine";
const machine = {
  group: "cluster.x-k8s.io",
  version: "v1beta2",
  resource: "machines",
  kind: "Machine",
  namespace: "default",
  name: "md-0-x7k2p",
  uid: "uid-machine",
};
const marked: AnnotationPatch = { verb: "annotate", target: machine, key: MARK, from: null, to: "", bare: false };
const unmarked: AnnotationPatch = { ...marked, from: "yes", to: null };
const deletion: DeleteRequest = { verb: "delete", target: machine };
const creation: ObjectCreate = {
  verb: "create",
  target: {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "clusters",
    kind: "Cluster",
    namespace: "default",
    name: "demo",
  },
  body: {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name: "demo", namespace: "default", labels: { team: "a" } },
    spec: { topology: { classRef: { name: "quick-start" }, version: "v1.36.1" } },
  },
};

// U2 of SPEC-0018.
describe("the operations of a write", () => {
  it("tests the uid, what places the field and the value shown, then replaces it", () => {
    expect(jsonPatchOf(inTopology)).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-md" },
      { op: "test", path: "/spec/topology/workers/machineDeployments/0/name", value: "md-0" },
      { op: "test", path: "/spec/topology/workers/machineDeployments/0/replicas", value: 3 },
      { op: "replace", path: "/spec/topology/workers/machineDeployments/0/replicas", value: 5 },
    ]);
  });

  it("tests a value that is not set with null, then adds it", () => {
    expect(jsonPatchOf({ ...inTopology, guards: [], path: "/spec/replicas", from: null, to: 1 })).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-md" },
      { op: "test", path: "/spec/replicas", value: null },
      { op: "add", path: "/spec/replicas", value: 1 },
    ]);
  });

  it("replaces a value of 0 and one of false, which are set", () => {
    expect(jsonPatchOf({ ...inTopology, from: 0 }).at(-1)?.op).toBe("replace");
    expect(jsonPatchOf({ ...inTopology, from: false, to: true }).at(-1)?.op).toBe("replace");
  });

  it("checks with the uid and an add alone", () => {
    expect(jsonPatchOfCheck({ ...inTopology, path: "/spec/replicas" })).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-md" },
      { op: "add", path: "/spec/replicas", value: 5 },
    ]);
  });
});

// The write of an item of a list by its name (SPEC-0018, G2).
describe("the item of a list that a write goes through", () => {
  const LIST = "/spec/topology/workers/machineDeployments";
  const item = { list: LIST, index: 0, name: "md-0", rest: "/replicas" };
  const pathOf = (path: string, ...guards: FieldPatch["guards"][number][]) => itemOf({ path, guards });

  it("is told by the guard on its name, and by no index alone", () => {
    expect(itemOf(inTopology)).toEqual(item);
    expect(pathOf(`${LIST}/12/rollout/after`, { path: `${LIST}/12/name`, value: "0" })).toEqual({
      list: LIST,
      index: 12,
      name: "0",
      rest: "/rollout/after",
    });
    for (const guards of [
      [],
      [{ path: `${LIST}/1/name`, value: "md-0" }],
      [{ path: `${LIST}/0/class`, value: "md-0" }],
      [{ path: `${LIST}/0/name`, value: null }],
      [{ path: "/spec/topology/workers/machinePools/0/name", value: "md-0" }],
    ]) {
      expect(itemOf({ ...inTopology, guards }), JSON.stringify(guards)).toBeUndefined();
    }
  });

  it("is the first with such a guard, and none of a path with no item", () => {
    expect(pathOf("/spec/0/items/3/x", { path: "/spec/0/items/3/name", value: "a" })).toMatchObject({
      list: "/spec/0/items",
      index: 3,
    });
    expect(pathOf("/spec/replicas", { path: "/spec/name", value: "a" })).toBeUndefined();
    expect(pathOf(`${LIST}/0`, { path: `${LIST}/0/name`, value: "a" })).toBeUndefined();
  });

  it("gives its guard and its path, which tell it again", () => {
    expect(placeOfItem(item)).toEqual({ guards: inTopology.guards, path: inTopology.path });
    expect(itemOf(placeOfItem({ ...item, index: 4, rest: "/rollout/after" }))).toEqual({
      ...item,
      index: 4,
      rest: "/rollout/after",
    });
  });

  it("has a place with no index, which a whole segment of digits alone is", () => {
    expect(placeOfPath(inTopology.path)).toBe(`${LIST}/<n>/replicas`);
    expect(placeOfPath("/spec/items/10/list/2")).toBe("/spec/items/<n>/list/<n>");
    for (const path of ["/spec/replicas", "/spec/v1/1a", "/metadata/annotations/a.io~12", ""]) {
      expect(placeOfPath(path)).toBe(path);
    }
  });

  it("is found by its name in its list alone, wherever it is", () => {
    const object = {
      spec: {
        topology: {
          workers: { machineDeployments: [null, { name: "md-1" }, { name: "md-0" }], machinePools: [{ name: "mp-0" }] },
        },
      },
    };

    expect(indexOfItem(object, LIST, "md-0")).toBe(2);
    expect(indexOfItem(object, LIST, "md-1")).toBe(1);
    expect(indexOfItem(object, LIST, "mp-0")).toBeUndefined();
    expect(indexOfItem({ spec: {} }, LIST, "md-0")).toBeUndefined();
    expect(indexOfItem({ spec: { topology: { workers: "none" } } }, LIST, "md-0")).toBeUndefined();
  });

  it("holds a value that a pointer reads through it, null for one that is not there", () => {
    const object = { spec: { items: [{ name: "a" }, { name: "b", "x/y": { "z~": 2 } }], "0": "of an object" } };

    expect(valueAt(object, "/spec/items/1/x~1y/z~0")).toBe(2);
    expect(valueAt(object, "/spec/0")).toBe("of an object");
    for (const path of [
      "/spec/items/2/name",
      "/spec/items/length",
      "/spec/items/-/name",
      "/spec/items/0/x",
      "/status/x",
    ]) {
      expect(valueAt(object, path), path).toBeNull();
    }
  });

  it("is written at another index with all that is of it, and nothing else moved", () => {
    const paused = { path: "/spec/paused", value: null };
    const more = { path: `${LIST}/0/class`, label: "the class", from: "a", to: "b" };
    const other = { path: `${LIST}/01/replicas`, label: "another", from: 1, to: 2 };

    expect(atIndex({ ...inTopology, guards: [...inTopology.guards, paused], also: [more, other] }, item, 7)).toEqual({
      ...inTopology,
      path: `${LIST}/7/replicas`,
      guards: [{ path: `${LIST}/7/name`, value: "md-0" }, paused],
      also: [{ ...more, path: `${LIST}/7/class` }, other],
    });
    expect(atIndex(inTopology, item, 7)).not.toHaveProperty("also");
  });
});

describe("the line of a write", () => {
  it("names the verb, the object, the field and the two values", () => {
    expect(writeLineOf(inTopology)).toEqual({
      request: "PATCH Cluster default/md",
      field: "spec.topology.workers.machineDeployments[md-0].replicas: 3 -> 5",
    });
  });

  it("says that a value is not set, and nothing else of 0", () => {
    expect(writeLineOf({ ...inTopology, label: "spec.replicas", from: null, to: 0 }).field).toBe(
      "spec.replicas: not set -> 0",
    );
  });

  it("says now for the time of the API server, and a date as the object has it (SPEC-0020)", () => {
    const restart: FieldPatch = { ...inTopology, label: "spec.rollout.after", from: null, to: SERVER_NOW };

    expect(writeLineOf(restart).field).toBe("spec.rollout.after: not set -> now");
    expect(writeLineOf({ ...restart, from: "2026-12-20T10:00:00Z" }).field).toBe(
      "spec.rollout.after: 2026-12-20T10:00:00Z -> now",
    );
  });

  it.each([
    [null, "not set"],
    [undefined, "not set"],
    [0, "0"],
    [false, "false"],
    ["v1.37.0", "v1.37.0"],
    ["", '""'],
    [{ a: [1] }, '{"a":[1]}'],
  ])("writes the value %j as %s", (value, words) => {
    expect(valueWordsOf(value)).toBe(words);
  });
});

describe("the words of an outcome", () => {
  const shown = { kind: "MachineDeployment", from: 3 };
  const unset = { kind: "MachineDeployment", from: null };

  it("says which object is gone", () => {
    expect(outcomeWordsOf({ state: "gone" }, shown)).toEqual({ words: "The MachineDeployment is not there any more." });
    expect(outcomeWordsOf({ state: "gone" }, { ...shown, kind: "Cluster" })).toEqual({
      words: "The Cluster is not there any more.",
    });
  });

  it("says which entry of the topology is gone, and not that the Cluster is", () => {
    expect(outcomeWordsOf({ state: "gone", item: "md-0" }, shownOf(inTopology))).toEqual({
      words: "The entry md-0 is not in the topology of the Cluster any more.",
    });
  });

  it("says the two values of a change", () => {
    expect(outcomeWordsOf({ state: "changed", now: 4 }, shown)).toEqual({
      words: "This number changed while you were here: it was 3 and is now 4.",
    });
    expect(outcomeWordsOf({ state: "changed", now: null }, shown).words).toBe(
      "This number changed while you were here: it was 3 and is now not set.",
    );
    expect(outcomeWordsOf({ state: "changed", now: 4 }, unset).words).toBe(
      "This number changed while you were here: it was not set and is now 4.",
    );
  });

  it("calls the value of a change by the noun of its request (SPEC-0025)", () => {
    const upgrade = {
      ...inTopology,
      path: "/spec/topology/version",
      from: "v1.36.4",
      to: "v1.37.0",
      noun: "version",
    } as const;

    expect(outcomeWordsOf({ state: "changed", now: "v1.36.5" }, shownOf(upgrade))).toEqual({
      words: "This version changed while you were here: it was v1.36.4 and is now v1.36.5.",
    });
    expect(outcomeWordsOf({ state: "changed", now: 4 }, shownOf(inTopology)).words).toBe(
      "This number changed while you were here: it was 3 and is now 4.",
    );
  });

  it("says that a list moved", () => {
    expect(outcomeWordsOf({ state: "moved" }, shown)).toEqual({
      words:
        "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
    });
  });

  it("says that the object was paused meanwhile, only when it is paused, and else that it changed", () => {
    const beside = (path: string, now: unknown) =>
      outcomeWordsOf({ state: "moved", beside: { path, now } }, shownOf(inTopology));
    const other = {
      words:
        "The Cluster changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
    };

    expect(beside("/spec/paused", true)).toEqual({
      words: "The Cluster was paused meanwhile, and nothing was written.",
    });
    expect(beside("/spec/paused", false)).toEqual(other);
    expect(beside("/spec/paused", null)).toEqual(other);
    expect(beside("/spec/other", true)).toEqual(other);
  });

  it("gives the message of a refusal as it came", () => {
    const message = 'admission webhook "policy.example" denied the request:\n  not on a Friday';

    expect(outcomeWordsOf({ state: "refused", code: 403, message }, shown)).toEqual({
      words: "The API server refused this. Nothing was written.",
      message,
    });
  });

  it("has no message when the API server gave none", () => {
    expect(outcomeWordsOf({ state: "refused", code: 400, message: "" }, shown)).toStrictEqual({
      words: "The API server refused this. Nothing was written.",
    });
  });

  it("says what the object still has only when it was read", () => {
    const message = "no answer in 30 seconds";

    expect(outcomeWordsOf({ state: "unknown", message, read: true }, shown)).toEqual({
      words:
        "The cluster did not say whether it was written, and the object still has 3. The request may still arrive: look at the object before you send it again.",
      message,
    });
    expect(outcomeWordsOf({ state: "unknown", message, read: true }, unset).words).toBe(
      "The cluster did not say whether it was written, and the field is still not set. The request may still arrive: look at the object before you send it again.",
    );
    expect(outcomeWordsOf({ state: "unknown", message, read: false }, shown).words).toBe(
      "The cluster did not say whether it was written. The request may still arrive: look at the object before you send it again.",
    );
  });

  // SPEC-0020, P8 and "The code".
  describe("of a date", () => {
    const date: Parameters<typeof outcomeWordsOf>[1] = {
      kind: "MachineDeployment",
      from: "2026-12-20T10:00:00Z",
      to: SERVER_NOW,
    };

    it("says the one of now, and what it can mean", () => {
      expect(outcomeWordsOf({ state: "changed", now: "2026-12-28T15:20:31Z" }, date)).toEqual({
        words: "This date changed while you were here: it is now 2026-12-28T15:20:31Z, so a restart may be on already.",
      });
    });

    it.each([null, undefined])("says that it was taken away when it is %s", (now) => {
      expect(outcomeWordsOf({ state: "changed", now }, date)).toEqual({
        words: "This date changed while you were here: it is not set any more.",
      });
    });

    it("says that it is still the one shown only when it was read, one that is not set too", () => {
      const unknown = { state: "unknown", message: "", read: true, sent: "2026-12-28T15:20:31Z" } as const;
      const still =
        "The cluster did not say whether it was written, and the date is still the one shown. The request may still arrive: look at the object before you send it again.";

      expect(outcomeWordsOf(unknown, date).words).toBe(still);
      expect(outcomeWordsOf(unknown, { ...date, from: null }).words).toBe(still);
      expect(outcomeWordsOf({ ...unknown, read: false }, date).words).toBe(
        "The cluster did not say whether it was written. The request may still arrive: look at the object before you send it again.",
      );
    });

    it("says the rest as of any write", () => {
      expect(outcomeWordsOf({ state: "gone" }, date).words).toBe("The MachineDeployment is not there any more.");
      expect(outcomeWordsOf({ state: "refused", code: 403, message: "no" }, date)).toEqual({
        words: "The API server refused this. Nothing was written.",
        message: "no",
      });
    });
  });
});

// SPEC-0021, "What is written".
describe("the operations of a mark", () => {
  it("sets it after a test that it is not there", () => {
    expect(jsonPatchOfAnnotation(marked)).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-machine" },
      { op: "test", path: "/metadata/annotations/cluster.x-k8s.io~1delete-machine", value: null },
      { op: "add", path: "/metadata/annotations/cluster.x-k8s.io~1delete-machine", value: "" },
    ]);
  });

  it("adds the annotations whole to an object that has none", () => {
    expect(jsonPatchOfAnnotation({ ...marked, bare: true })).toEqual([
      { op: "test", path: "/metadata/uid", value: "uid-machine" },
      { op: "test", path: "/metadata/annotations", value: null },
      { op: "add", path: "/metadata/annotations", value: { [MARK]: "" } },
    ]);
  });

  it("takes it off after a test of the value shown", () => {
    expect(jsonPatchOfAnnotation(unmarked)).toStrictEqual([
      { op: "test", path: "/metadata/uid", value: "uid-machine" },
      { op: "test", path: "/metadata/annotations/cluster.x-k8s.io~1delete-machine", value: "yes" },
      { op: "remove", path: "/metadata/annotations/cluster.x-k8s.io~1delete-machine" },
    ]);
  });

  it("writes each ~ of the key before its slashes", () => {
    expect(jsonPatchOfAnnotation({ ...marked, key: "a~b/c~1/d" }).at(-1)?.path).toBe(
      "/metadata/annotations/a~0b~1c~01~1d",
    );
  });
});

it("deletes with the policy and the uid in the body, and no dryRun", () => {
  expect(deleteOptionsOf(deletion)).toStrictEqual({
    kind: "DeleteOptions",
    apiVersion: "v1",
    propagationPolicy: "Background",
    preconditions: { uid: "uid-machine" },
  });
});

// SPEC-0024, "The modules"; SPEC-0018, G9.
describe("the body of a create", () => {
  const { body } = creation;
  const problemOf = (off: unknown) => bodyProblemOf({ ...creation, body: off as ObjectCreate["body"] });

  it("may be sent when it is that of its target, with labels and without", () => {
    expect(bodyProblemOf(creation)).toBeUndefined();
    expect(problemOf({ ...body, metadata: { name: "demo", namespace: "default" } })).toBeUndefined();
  });

  it.each([
    ["another kind", { ...body, kind: "ClusterClass" }, "not that of the target: kind"],
    ["another group", { ...body, apiVersion: "example.com/v1beta2" }, "not that of the target: apiVersion"],
    ["another version", { ...body, apiVersion: "cluster.x-k8s.io/v1" }, "not that of the target: apiVersion"],
    [
      "another name",
      { ...body, metadata: { ...body.metadata, name: "other" } },
      "not that of the target: metadata.name",
    ],
    [
      "another namespace",
      { ...body, metadata: { ...body.metadata, namespace: "other" } },
      "not that of the target: metadata.namespace",
    ],
    ["no metadata", { ...body, metadata: undefined }, "not that of the target: metadata.name, metadata.namespace"],
    ["no spec", { ...body, spec: undefined }, "it has no spec"],
    ["a status", { ...body, status: {} }, "a new object may not hold status"],
    [
      "a finalizer",
      { ...body, metadata: { ...body.metadata, finalizers: ["a"] } },
      "a new object may not hold metadata.finalizers",
    ],
    [
      "an annotation",
      { ...body, metadata: { ...body.metadata, annotations: {} } },
      "a new object may not hold metadata.annotations",
    ],
    [
      "an owner",
      { ...body, metadata: { ...body.metadata, ownerReferences: [] } },
      "a new object may not hold metadata.ownerReferences",
    ],
    ["nothing", undefined, "not that of the target: apiVersion, kind, metadata.name, metadata.namespace"],
  ])("may not with %s", (_what, off, problem) => {
    expect(problemOf(off)).toBe(problem);
  });
});

// SPEC-0024, F14.
describe("the texts of a header of warnings", () => {
  it.each([
    ["no header", null, []],
    ["an empty one", "", []],
    ["one that has no text", "299 - nothing", []],
    ["one", '299 - "unknown field"', ["unknown field"]],
    ["two, joined with a comma", '299 - "first", 299 - "second"', ["first", "second"]],
    [
      "a comma, a quote and a backslash in a text",
      String.raw`299 - "unknown field \"spec.colour\", dropped: C:\\x", 299 - "second"`,
      [String.raw`unknown field "spec.colour", dropped: C:\x`, "second"],
    ],
    ["a text that looks like one more", String.raw`299 - "a, 299 - \"b\""`, ['a, 299 - "b"']],
    ["an agent and a date", '299 api "first" "Mon, 28 Dec 2026 10:00:00 GMT", 299 api "second"', ["first", "second"]],
  ])("reads %s", (_what, header, texts) => {
    expect(warningsOf(header)).toEqual(texts);
  });
});

// SPEC-0024, F15, P9.
describe("the causes of a refusal", () => {
  const statusWith = (causes: unknown) => ({ kind: "Status", status: "Failure", code: 422, details: { causes } });
  const undefinedOne = {
    reason: "FieldValueInvalid",
    message: 'Invalid value: "1": variable is not defined',
    field: "spec.topology.variables[ghost]",
  };
  const required = (name: string) => ({
    reason: "FieldValueRequired",
    message: `Required value: required variable "${name}" must be set`,
    field: "spec.topology.variables",
  });
  const said = ({ field, message }: { field: string; message: string }) => ({ field, message });

  // As a real project answered a variable that the class has not.
  it("gives equal ones once, in the order of the first, and each of those that share a field", () => {
    const others = ["etcdImageTag", "imageRepository", "tier", "coreDNSImageTag"].map(required);

    expect(causesOf(statusWith([undefinedOne, ...others, undefinedOne]))).toEqual([undefinedOne, ...others].map(said));
  });

  it("keeps the same words at two fields", () => {
    const elsewhere = { ...undefinedOne, field: "spec.topology.variables[other]" };

    expect(causesOf(statusWith([undefinedOne, elsewhere]))).toEqual([undefinedOne, elsewhere].map(said));
  });

  it("has an empty field when there is none, and leaves out one that says nothing", () => {
    expect(causesOf(statusWith([{ message: "why" }, { reason: "Invalid" }, {}, "text", { field: "spec" }]))).toEqual([
      { field: "", message: "why" },
      { field: "spec", message: "" },
    ]);
  });

  it.each([
    ["a Status with no causes", { kind: "Status", details: {} }],
    ["one with no details", { kind: "Status" }],
    ["causes that are no list", statusWith("causes")],
    ["a text", "denied"],
    ["nothing", undefined],
  ])("has none of %s", (_what, status) => {
    expect(causesOf(status)).toEqual([]);
  });
});

// SPEC-0024, "The requests".
describe("whether an object holds every value that was sent", () => {
  const sent = { spec: { variables: [{ name: "a", value: { x: 1 } }], paused: null }, kind: "Cluster" };

  it.each([
    ["the same", sent],
    ["a default more in an object", { ...sent, status: {}, spec: { ...sent.spec, more: 1 } }],
    [
      "a default more in an item, and one at the end of a list",
      { ...sent, spec: { ...sent.spec, variables: [{ name: "a", value: { x: 1, y: 2 } }, { name: "b" }] } },
    ],
  ])("does with %s", (_what, found) => {
    expect(holdsEveryValue(sent, found)).toBe(true);
  });

  it.each([
    ["a value that differs", { ...sent, kind: "Other" }],
    ["a value of another type", { spec: { variables: [{ name: "a", value: { x: "1" } }], paused: null } }],
    ["a member less", { spec: sent.spec }],
    ["a null that is absent", { ...sent, spec: { variables: sent.spec.variables } }],
    ["a list that is shorter", { ...sent, spec: { ...sent.spec, variables: [] } }],
    [
      "an item more at the start of a list",
      { ...sent, spec: { ...sent.spec, variables: [{ name: "b" }, ...sent.spec.variables] } },
    ],
    ["an object in the place of a list", { ...sent, spec: { ...sent.spec, variables: { 0: sent.spec.variables[0] } } }],
    ["a list in the place of an object", { ...sent, spec: [] }],
    ["nothing", undefined],
    ["null", null],
  ])("does not with %s", (_what, found) => {
    expect(holdsEveryValue(sent, found)).toBe(false);
  });
});

describe("what each verb is", () => {
  const { group, resource, namespace, name } = machine;

  it("asks for a patch, for a mark too, for a deletion by name, and for a create with no name (SPEC-0024, P14)", () => {
    expect(questionOf(inTopology)).toStrictEqual({
      verb: "patch",
      target: { group: "cluster.x-k8s.io", resource: "clusters", namespace: "default", name: "md" },
    });
    expect(questionOf(marked)).toStrictEqual({ verb: "patch", target: { group, resource, namespace, name } });
    expect(questionOf(deletion)).toStrictEqual({ verb: "delete", target: { group, resource, namespace, name } });
    expect(questionOf(creation)).toStrictEqual({
      verb: "create",
      target: { group: "cluster.x-k8s.io", resource: "clusters", namespace: "default" },
    });
  });

  it("has a value of before only when it changes one", () => {
    expect([inTopology, unmarked, marked, deletion, creation].map(fromOf)).toEqual([3, "yes", null, null, null]);
  });

  it("changes nothing when the value is that asked for, or the mark is there or not as asked", () => {
    expect(changesNothing(inTopology, 5)).toBe(true);
    expect(changesNothing(inTopology, 3)).toBe(false);
    expect(changesNothing(marked, "of somebody else")).toBe(true);
    expect(changesNothing(marked, "")).toBe(true);
    expect(changesNothing(marked, null)).toBe(false);
    expect(changesNothing(unmarked, null)).toBe(true);
    expect(changesNothing(unmarked, "")).toBe(false);
    expect(changesNothing(deletion, null)).toBe(false);
    expect(changesNothing(creation, null)).toBe(false);
  });

  it("has a line in the confirmation, with a field only when it changes one", () => {
    expect(writeLineOf(marked)).toEqual({
      request: "PATCH Machine default/md-0-x7k2p",
      field: 'metadata.annotations[cluster.x-k8s.io/delete-machine]: not set -> ""',
    });
    expect(writeLineOf(unmarked).field).toBe("metadata.annotations[cluster.x-k8s.io/delete-machine]: yes -> not set");
    expect(writeLineOf(deletion)).toStrictEqual({ request: "DELETE Machine default/md-0-x7k2p" });
    expect(writeLineOf(creation)).toStrictEqual({ request: "POST Cluster default/demo" });
  });
});

describe("the words of an outcome of the other verbs", () => {
  const message = "message";
  const unknown = (read: boolean) => ({ state: "unknown", message, read }) as const;

  it("says what the field of a write has, as of a kind and a value alone", () => {
    expect(outcomeWordsOf(unknown(true), shownOf(inTopology))).toEqual(
      outcomeWordsOf(unknown(true), { kind: "Cluster", from: 3 }),
    );
  });

  it.each([
    ["a mark", marked],
    ["a deletion", deletion],
  ])("says of %s that nobody knows how it ended, and what the object is only when it was read", (_what, request) => {
    expect(outcomeWordsOf(unknown(true), shownOf(request))).toEqual({
      words:
        "The cluster did not say whether it was done, and the Machine is as it was. The request may still arrive: look at it before you send it again.",
      message,
    });
    expect(outcomeWordsOf(unknown(false), shownOf(request)).words).toBe(
      "The cluster did not say whether it was done. The request may still arrive: look at it before you send it again.",
    );
  });

  it("says of a create that nobody knows how it ended, and that there is no such object only when it was read", () => {
    expect(outcomeWordsOf(unknown(true), shownOf(creation)).words).toBe(
      "The cluster did not say whether it was created, and there is no Cluster default/demo now. The request may still arrive: look at the list before you send again, under another name too.",
    );
    expect(outcomeWordsOf(unknown(false), shownOf(creation)).words).toBe(
      "The cluster did not say whether it was created. The request may still arrive: look at the list before you send again, under another name too.",
    );
  });

  it("says what became of a mark meanwhile", () => {
    expect(outcomeWordsOf({ state: "changed", now: "again" }, shownOf(unmarked)).words).toBe(
      "Somebody set this mark again meanwhile.",
    );
    expect(outcomeWordsOf({ state: "changed", now: "again" }, shownOf(marked)).words).toBe(
      "Somebody marked it meanwhile.",
    );
    expect(outcomeWordsOf({ state: "changed", now: null }, shownOf(unmarked)).words).toBe(
      "Somebody took the mark off meanwhile.",
    );
    expect(outcomeWordsOf({ state: "moved" }, shownOf(marked)).words).toBe(
      "The Machine changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
    );
  });

  it.each([marked, deletion, creation])("gives the refusal of a $verb as that of a field, and Gone too", (request) => {
    expect(outcomeWordsOf({ state: "refused", code: 403, message }, shownOf(request))).toEqual({
      words: "The API server refused this. Nothing was written.",
      message,
    });
    expect(outcomeWordsOf({ state: "gone" }, shownOf(request)).words).toBe(
      `The ${request.target.kind} is not there any more.`,
    );
  });

  it("names the object alone in a refusal that repeats no message (SPEC-0024, P13)", () => {
    expect(quietRefusalOf(creation)).toBe("The Cluster default/demo was refused, and nothing was written.");
  });
});

// The rows of "The requests" of SPEC-0019, for a Cluster and for the rollouts of a MachineDeployment (U1).
describe("the request of a pause (SPEC-0019, P1, P7)", () => {
  const ANNOTATION = "/metadata/annotations/cluster.x-k8s.io~1paused";
  const LABEL = "metadata.annotations[cluster.x-k8s.io/paused]";
  const cluster: FieldPatch = {
    verb: "patch",
    target: inTopology.target,
    guards: [],
    path: "/spec/paused",
    label: "spec.paused",
    from: null,
    to: true,
  };
  const uid = { op: "test", path: "/metadata/uid", value: "uid-md" };
  const rollouts: FieldPatch = {
    ...cluster,
    target: {
      ...cluster.target,
      resource: "machinedeployments",
      kind: "MachineDeployment",
      name: "md-0",
      uid: "uid-md-0",
    },
  };
  const uidOfMd0 = { ...uid, value: "uid-md-0" };
  const both: FieldPatch = {
    ...cluster,
    from: true,
    to: null,
    also: [{ path: ANNOTATION, label: LABEL, from: "", to: null }],
  };

  it.each<[string, FieldPatch, unknown[]]>([
    [
      "Pause, of a field that is not set",
      cluster,
      [uid, { op: "test", path: "/spec/paused", value: null }, { op: "add", path: "/spec/paused", value: true }],
    ],
    [
      "Pause, of a field that is there with false",
      { ...cluster, from: false },
      [uid, { op: "test", path: "/spec/paused", value: false }, { op: "replace", path: "/spec/paused", value: true }],
    ],
    [
      "Resume, of the field alone",
      { ...cluster, guards: [{ path: ANNOTATION, value: null }], from: true, to: null },
      [
        uid,
        { op: "test", path: ANNOTATION, value: null },
        { op: "test", path: "/spec/paused", value: true },
        { op: "remove", path: "/spec/paused" },
      ],
    ],
    [
      "Resume, of the annotation alone",
      {
        ...cluster,
        guards: [{ path: "/spec/paused", value: null }],
        path: ANNOTATION,
        label: LABEL,
        from: "true",
        to: null,
      },
      [
        uid,
        { op: "test", path: "/spec/paused", value: null },
        { op: "test", path: ANNOTATION, value: "true" },
        { op: "remove", path: ANNOTATION },
      ],
    ],
    [
      "Resume, of both, with every test before every change",
      both,
      [
        uid,
        { op: "test", path: "/spec/paused", value: true },
        { op: "test", path: ANNOTATION, value: "" },
        { op: "remove", path: "/spec/paused" },
        { op: "remove", path: ANNOTATION },
      ],
    ],
    [
      "Pause rollouts, of a field that is not set (P7)",
      rollouts,
      [uidOfMd0, { op: "test", path: "/spec/paused", value: null }, { op: "add", path: "/spec/paused", value: true }],
    ],
    [
      "Pause rollouts, of a field that is there with false (P7)",
      { ...rollouts, from: false },
      [
        uidOfMd0,
        { op: "test", path: "/spec/paused", value: false },
        { op: "replace", path: "/spec/paused", value: true },
      ],
    ],
    [
      "Resume rollouts (P7)",
      { ...rollouts, from: true, to: null },
      [uidOfMd0, { op: "test", path: "/spec/paused", value: true }, { op: "remove", path: "/spec/paused" }],
    ],
  ])("%s", (_name, patch, operations) => {
    // Strictly: a `remove` holds no `value`, not even one that is undefined.
    expect(jsonPatchOf(patch)).toStrictEqual(operations);
  });

  it("has a line for each field", () => {
    expect(writeLineOf(both)).toEqual({
      request: "PATCH Cluster default/md",
      field: "spec.paused: true -> not set",
      also: [`${LABEL}: "" -> not set`],
    });
    expect(writeLineOf(cluster)).toStrictEqual({
      request: "PATCH Cluster default/md",
      field: "spec.paused: not set -> true",
    });
  });
});
