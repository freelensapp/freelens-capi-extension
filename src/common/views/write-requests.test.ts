import { describe, expect, it } from "vitest";
import { jsonPatchOf, jsonPatchOfCheck, outcomeWordsOf, valueWordsOf, writeLineOf } from "./write-requests";

import type { FieldPatch } from "./write-requests";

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

  it.each([
    [null, "not set"],
    [undefined, "not set"],
    [0, "0"],
    [false, "false"],
    ["v1.37.0", "v1.37.0"],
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

  it("says that a list moved", () => {
    expect(outcomeWordsOf({ state: "moved" }, shown)).toEqual({
      words: "The list in the topology changed meanwhile, and nothing was written. Send it again.",
    });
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
});
