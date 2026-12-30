import { describe, expect, it } from "vitest";
import {
  canWriteAgain,
  holdsKubeadmConfiguration,
  isManagedBy,
  lastManagerOf,
  lastManagerOfEntry,
  managersOf,
  managersOfField,
  managersOfSpec,
  writerOfMark,
} from "./managed-fields";

import type { KubeObjectData, MachineMark } from "../status/index";
import type { ManagedField } from "./managed-fields";

// The cases of the managed fields of an object that holds a kubeadm configuration (SPEC-0011, P4).

const BOOTSTRAP = "bootstrap.cluster.x-k8s.io";
const CONTROL_PLANE = "controlplane.cluster.x-k8s.io";

const objectOf = (group: string, kind: string, managedFields?: unknown) =>
  ({ apiVersion: `${group}/v1beta2`, kind, metadata: { name: "some", managedFields } }) as unknown as KubeObjectData;

describe("the kinds whose spec holds a kubeadm configuration (SPEC-0011, P4)", () => {
  it.each([
    [BOOTSTRAP, "KubeadmConfig"],
    [BOOTSTRAP, "KubeadmConfigTemplate"],
    [CONTROL_PLANE, "KubeadmControlPlane"],
    [CONTROL_PLANE, "KubeadmControlPlaneTemplate"],
  ])("are, in %s, the %s", (group, kind) => {
    expect(holdsKubeadmConfiguration(group, kind)).toBe(true);
    expect(managersOf(objectOf(group, kind, []))).toEqual([]);
  });

  it.each([
    ["cluster.x-k8s.io", "Machine"],
    [CONTROL_PLANE, "KamajiControlPlane"],
    ["example.com", "KubeadmConfig"],
    ["example.com", "KubeadmConfigTemplate"],
  ])("are not, in %s, the %s, whose managed fields the host shows", (group, kind) => {
    expect(holdsKubeadmConfiguration(group, kind)).toBe(false);
    expect(managersOf(objectOf(group, kind, [{ manager: "kubectl", operation: "Apply" }]))).toBeUndefined();
  });
});

describe("the managers of such an object (SPEC-0011, P4)", () => {
  it("are in the words of the host, in the order of the object, with no field and no entry that names no one", () => {
    const fieldsV1 = { 'k:{"name":"a","value":"marked"}': {} };

    expect(
      managersOf(
        objectOf(CONTROL_PLANE, "KubeadmControlPlane", [
          { manager: "kubectl", operation: "Apply", fieldsV1 },
          { manager: "manager", operation: "Update", subresource: "status", fieldsV1 },
          { manager: "", operation: "Update", fieldsV1 },
          { manager: "of-no-operation", fieldsV1 },
          "marked",
        ]),
      ),
    ).toEqual(["kubectl: Apply", "manager: Update (status)"]);
  });

  it("are none for an object with no managed fields", () => {
    expect(managersOf(objectOf(BOOTSTRAP, "KubeadmConfig"))).toEqual([]);
  });
});

describe.each<[ManagedField, unknown]>([
  ["replicas", { "f:spec": { "f:replicas": {} } }],
  ["rolloutAfter", { "f:spec": { "f:rollout": { ".": {}, "f:after": {} } } }],
])("who wrote the field %s (SPEC-0018, G3; SPEC-0020, F7)", (field, held) => {
  const objectWith = (managedFields?: unknown) => objectOf("cluster.x-k8s.io", "MachineDeployment", managedFields);
  const lastOf = (managedFields?: unknown) => lastManagerOf(objectWith(managedFields), field);
  const wrote = (manager: string, time?: string, fieldsV1: unknown = held) => ({
    manager,
    operation: "Update",
    fieldsV1,
    ...(time === undefined ? { subresource: "scale" } : { time }),
  });

  it("is none for an object with no managed fields, or with none that a cluster writes", () => {
    expect(lastOf()).toBeUndefined();
    expect(lastOf("another-tool")).toBeUndefined();
    expect(lastOf(["another-tool", null, { fieldsV1: held }, wrote("")])).toBeUndefined();
  });

  it.each(["manager", "capi-topology", "capi-machinedeployment", "Freelens", "kubectl", "kubectl-patch"])(
    "is none when the last is %s, also after another tool",
    (manager) => {
      expect(
        lastOf([wrote("another-tool", "2026-01-01T00:00:01Z"), wrote(manager, "2026-01-01T00:00:02Z")]),
      ).toBeUndefined();
    },
  );

  it.each(["clusterctl", "another-tool", "managers", "capi", "Freelens-other", "my-kubectl"])(
    "is %s, a name of another",
    (manager) => {
      expect(lastOf([wrote(manager, "2026-01-01T00:00:02Z")])).toBe(manager);
    },
  );

  it("is the last by its time, in either order of the list, and the last of the list at the same time", () => {
    const entries = [wrote("first", "2026-01-01T00:00:09Z"), wrote("second", "2026-01-01T00:00:10Z")];

    expect(lastOf(entries)).toBe("second");
    expect(lastOf([...entries].reverse())).toBe("second");
    expect(lastOf([wrote("one", "2026-01-01T00:00:09Z"), wrote("other", "2026-01-01T00:00:09Z")])).toBe("other");
  });

  it("is the one that can write again among those of the last second, in either order of the list", () => {
    const [before, now] = ["2026-01-01T00:00:08Z", "2026-01-01T00:00:09Z"];
    const entries = [wrote("another-tool", now), wrote("kubectl-patch", now)];

    expect(lastOf(entries)).toBe("another-tool");
    expect(lastOf([...entries].reverse())).toBe("another-tool");
    expect(lastOf([wrote("older", before), wrote("kubectl-patch", now), wrote("manager", now)])).toBeUndefined();
  });

  it("is one with no time only beside none that has one", () => {
    expect(lastOf([wrote("scaler")])).toBe("scaler");
    expect(lastOf([wrote("one"), wrote("another")])).toBe("another");
    for (const other of [wrote("untimed"), wrote("untimed", "no time")]) {
      expect(lastOf([wrote("timed", "2026-01-01T00:00:09Z"), other])).toBe("timed");
      expect(lastOf([other, wrote("timed", "2026-01-01T00:00:09Z")])).toBe("timed");
    }
  });

  it("is one that applied the value of now, whose entry has no time since the apply changed nothing", () => {
    const applied = (manager: string, time?: string) => ({
      manager,
      operation: "Apply",
      fieldsV1: held,
      ...(time === undefined ? {} : { time }),
    });
    const patched = wrote("kubectl-patch", "2026-01-01T00:00:09Z");

    expect(lastOf([applied("another-tool"), patched])).toBe("another-tool");
    expect(lastOf([patched, applied("another-tool")])).toBe("another-tool");
    expect(lastOf([applied("one"), applied("other"), patched])).toBe("other");
    expect(lastOf([applied("capi-topology"), wrote("another-tool", "2026-01-01T00:00:09Z")])).toBeUndefined();
    for (const time of ["2026-01-01T00:00:08Z", "no time"]) {
      expect(lastOf([applied("another-tool", time), patched]), time).toBeUndefined();
    }
  });

  it("follows the keys to the field alone, and no word elsewhere, so that no name of another key leaves", () => {
    for (const fieldsV1 of [
      { "f:status": (held as Record<string, unknown>)["f:spec"] },
      { "f:spec": { "f:template": (held as Record<string, unknown>)["f:spec"] } },
      { "f:spec": { "f:rollout": { "f:strategy": { "f:after": {} } } } },
      { "f:spec": { 'k:{"name":"f:replicas f:rollout f:after"}': {} } },
      { "f:metadata": { "f:annotations": { "f:replicas": {}, "f:after": {} } } },
      null,
    ]) {
      const object = objectWith([wrote("another-tool", "2026-01-01T00:00:01Z", fieldsV1)]);

      expect(lastManagerOf(object, field)).toBeUndefined();
      expect(isManagedBy(object, field, "another-tool")).toBe(false);
    }
  });

  it("is managed by each that holds it, whoever wrote it last", () => {
    const object = objectWith([wrote("capi-topology", "2026-01-01T00:00:01Z"), wrote("other", "2026-01-01T00:00:02Z")]);

    expect(isManagedBy(object, field, "capi-topology")).toBe(true);
    expect(isManagedBy(object, field, "other")).toBe(true);
    expect(isManagedBy(object, field, "capi")).toBe(false);
    expect(isManagedBy(objectWith(), field, "capi-topology")).toBe(false);
  });
});

describe("the managers of a pause (SPEC-0019, SPEC-0018, G3)", () => {
  const FIELD = { "f:spec": { "f:paused": {} } };
  const ANNOTATION = { "f:metadata": { "f:annotations": { "f:cluster.x-k8s.io/paused": {} } } };
  const cluster = (managedFields?: unknown) => objectOf("cluster.x-k8s.io", "Cluster", managedFields);
  const wrote = (manager: string, seconds?: number, fieldsV1: unknown = FIELD) => ({
    manager,
    operation: "Update",
    fieldsV1,
    ...(seconds === undefined ? {} : { time: `2026-01-01T00:00:0${seconds}Z` }),
  });

  it("are those of the entries that hold the field, or the annotation, each of its own form", () => {
    const object = cluster([wrote("one", 1), wrote("two", 2, ANNOTATION), wrote("three", 3, { "f:spec": {} })]);

    expect(managersOfField(object, "paused")).toEqual(["one"]);
    expect(managersOfField(object, "pausedAnnotation")).toEqual(["two"]);
  });

  it("are the last by their time first, each once, and one with no time after every one that has one", () => {
    const entries = [wrote("untimed"), wrote("first", 1), wrote("last", 3), wrote("first", 2), wrote("untimed-last")];

    expect(managersOfField(cluster(entries), "paused")).toEqual(["last", "first", "untimed-last", "untimed"]);
    expect(managersOfField(cluster([wrote("one", 1), wrote("other", 1)]), "paused")).toEqual(["other", "one"]);
    expect(managersOfField(cluster([wrote("timed", 1), { ...wrote("not a time"), time: "soon" }]), "paused")).toEqual([
      "timed",
      "not a time",
    ]);
  });

  it("follow the keys from the root, and no word elsewhere", () => {
    for (const fieldsV1 of [
      { "f:status": { "f:paused": {} } },
      { "f:spec": { "f:topology": { "f:paused": {} } } },
      { "f:paused": {} },
      { "f:metadata": { "f:labels": { "f:cluster.x-k8s.io/paused": {} } } },
      null,
      "f:spec",
    ]) {
      expect(managersOfField(cluster([wrote("another-tool", 1, fieldsV1)]), "paused")).toEqual([]);
      expect(managersOfField(cluster([wrote("another-tool", 1, fieldsV1)]), "pausedAnnotation")).toEqual([]);
    }
  });

  it("are none with no managed fields, and with entries that name no one", () => {
    expect(managersOfField(cluster(), "paused")).toEqual([]);
    expect(managersOfField(cluster(["clusterctl", null, wrote(""), { fieldsV1: FIELD }]), "paused")).toEqual([]);
  });

  it.each(["manager", "capi-topology", "capi-", "Freelens", "kubectl", "kubectl-patch"])(
    "are not said to write again when they are %s",
    (manager) => {
      expect(canWriteAgain(manager)).toBe(false);
    },
  );

  it.each(["clusterctl", "managers", "capi", "Freelens-other", "my-kubectl"])(
    "are said to write again when they are another, as %s",
    (manager) => {
      expect(canWriteAgain(manager)).toBe(true);
    },
  );
});

describe("the managers of the spec of a Cluster (SPEC-0026, P6)", () => {
  const SPEC = { "f:spec": { "f:topology": {} } };
  const entry = (manager: string, fields: Record<string, unknown> = {}) => ({ manager, fieldsV1: SPEC, ...fields });
  const of = (managedFields?: unknown) => managersOfSpec(objectOf("cluster.x-k8s.io", "Cluster", managedFields));

  it("are those that hold a field of the spec, each once, in the order of the object", () => {
    expect(of([entry("second-tool"), entry("another-tool"), entry("second-tool", { operation: "Apply" })])).toEqual([
      "second-tool",
      "another-tool",
    ]);
  });

  it.each(["manager", "capi-topology", "Freelens", "kubectl", "kubectl-client-side-apply", "clusterctl"])(
    "leave %s out",
    (manager) => {
      expect(of([entry(manager), entry("another-tool")])).toEqual(["another-tool"]);
    },
  );

  it("leave out an entry of a subresource, and take one whose subresource is empty", () => {
    expect(of([entry("status-tool", { subresource: "status" }), entry("another-tool", { subresource: "" })])).toEqual([
      "another-tool",
    ]);
  });

  it.each([
    ["the status alone", { "f:status": { "f:spec": {} } }],
    ["the metadata alone", { "f:metadata": { "f:annotations": { "f:spec": {} } } }],
    ["no field", undefined],
  ])("leave out an entry that holds %s", (_, fieldsV1) => {
    expect(of([entry("another-tool", { fieldsV1 })])).toEqual([]);
  });

  it("are none for an object with no managed fields, or with none that a cluster writes", () => {
    expect(of()).toEqual([]);
    expect(of("another-tool")).toEqual([]);
    expect(of([null, "another-tool", { fieldsV1: SPEC }, entry("")])).toEqual([]);
  });

  it("look at no key under the spec", () => {
    expect(of([entry("another-tool", { fieldsV1: { "f:spec": {} } })])).toEqual(["another-tool"]);
  });
});

// SPEC-0025, "Who else writes this version", under the rule of the one of the replicas.
describe("the last manager of the version of a topology", () => {
  const VERSION = { "f:spec": { "f:topology": { "f:version": {} } } };
  const lastOf = (...managedFields: unknown[]) =>
    lastManagerOf(objectOf("cluster.x-k8s.io", "Cluster", managedFields), "topologyVersion");
  const wrote = (manager: string, seconds: number, fieldsV1: unknown = VERSION) => ({
    manager,
    operation: "Update",
    fieldsV1,
    time: `2026-01-01T00:00:0${seconds}Z`,
  });

  it("is another tool that wrote it last, and none of the names that are not said", () => {
    expect(lastOf()).toBeUndefined();
    expect(lastOf(wrote("a-pipeline", 1))).toBe("a-pipeline");
    expect(lastOf(wrote("another", 2), wrote("a-pipeline", 1))).toBe("another");
    for (const manager of ["manager", "capi-topology", "Freelens", "kubectl-edit"]) {
      expect(lastOf(wrote("a-pipeline", 1), wrote(manager, 2)), manager).toBeUndefined();
    }
  });

  it("follows the keys to the version of the topology alone, and no word elsewhere", () => {
    for (const fieldsV1 of [
      { "f:spec": { "f:replicas": {} } },
      { "f:spec": { "f:version": {} } },
      { "f:spec": { "f:topology": { "f:workers": { "f:version": {} } } } },
      { "f:status": { "f:topology": { "f:version": {} } } },
      { "f:spec": { "f:topology": "f:version" } },
      { "f:spec": "f:topology" },
    ]) {
      expect(lastOf(wrote("a-pipeline", 1, fieldsV1)), JSON.stringify(fieldsV1)).toBeUndefined();
    }
  });
});

// SPEC-0021, "The marks", under the rule of the one of the replicas (SPEC-0018, G3).
describe.each<[MachineMark, string]>([
  ["first", "f:cluster.x-k8s.io/delete-machine"],
  ["remediate", "f:cluster.x-k8s.io/remediate-machine"],
  ["skip", "f:cluster.x-k8s.io/skip-remediation"],
])("who set the mark %s", (mark, key) => {
  const annotations = (...keys: readonly string[]) => ({
    "f:metadata": { "f:annotations": { ".": {}, ...Object.fromEntries(keys.map((each) => [each, {}])) } },
  });
  const wrote = (manager: string, seconds?: number, fieldsV1: unknown = annotations(key), operation = "Update") => ({
    manager,
    operation,
    fieldsV1,
    ...(seconds === undefined ? {} : { time: `2026-01-01T00:00:0${seconds}Z` }),
  });
  const writerOf = (...managedFields: unknown[]) =>
    writerOfMark(objectOf("cluster.x-k8s.io", "Machine", managedFields), mark);

  it("is another manager, by its name", () => {
    expect(writerOf(wrote("a-pipeline", 1))).toEqual({ by: "another", manager: "a-pipeline" });
  });

  it.each(["manager", "capi-machineset", "capi-kubeadmcontrolplane"])("is the project, as %s", (manager) => {
    expect(writerOf(wrote(manager, 1))).toEqual({ by: "project" });
    expect(writerOf(wrote("a-pipeline", 1), wrote(manager, 2))).toEqual({ by: "project" });
  });

  it.each(["Freelens", "kubectl-annotate"])("is not said for %s, also after the project", (manager) => {
    expect(writerOf(wrote(manager, 1))).toBeUndefined();
    expect(writerOf(wrote("capi-machineset", 1), wrote(manager, 2))).toBeUndefined();
  });

  it("is the last by its time, else by the order, and one that applied the value of now with no time", () => {
    const one = { by: "another", manager: "one" };
    const other = { by: "another", manager: "other" };

    expect(writerOf(wrote("one", 2), wrote("other", 1))).toEqual(one);
    expect(writerOf(wrote("one", 1), wrote("other", 2))).toEqual(other);
    expect(writerOf(wrote("one"), wrote("other"))).toEqual(other);
    expect(writerOf(wrote("one", undefined, annotations(key), "Apply"), wrote("other", 2))).toEqual(one);
  });

  it("is none of another key, of another map or of no field, and no name but that of the manager leaves", () => {
    for (const fieldsV1 of [
      annotations("f:example.com/secret-name"),
      annotations(...["delete-machine", "remediate-machine", "skip-remediation"].map((each) => `f:${each}`)),
      { "f:metadata": { "f:labels": { [key]: {} } } },
      { "f:annotations": { [key]: {} } },
      { "f:metadata": { "f:annotations": key } },
      null,
    ]) {
      expect(writerOf(wrote("a-pipeline", 1, fieldsV1)), JSON.stringify(fieldsV1)).toBeUndefined();
    }
    expect(writerOf()).toBeUndefined();
    expect(
      JSON.stringify(writerOf(wrote("a-pipeline", 1, annotations(key, "f:example.com/secret-name")))),
    ).not.toContain("secret-name");
  });

  it("is none of the two other marks", () => {
    const others = ["delete-machine", "remediate-machine", "skip-remediation"]
      .map((each) => `f:cluster.x-k8s.io/${each}`)
      .filter((each) => each !== key);

    expect(writerOf(wrote("a-pipeline", 1, annotations(...others)))).toBeUndefined();
  });
});

// The number that a topology asks for (SPEC-0018, G3).
describe("the last manager of a number of a topology", () => {
  const TOPOLOGY = (fields: unknown) => ({ "f:spec": { "f:topology": fields } });
  const entry = (key: string, list = "f:machineDeployments", fields: unknown = { "f:replicas": {} }) =>
    TOPOLOGY({ "f:workers": { [list]: { ".": {}, [key]: fields } } });
  const wrote = (manager: string, seconds: number, fieldsV1: unknown) => ({
    manager,
    operation: "Update",
    fieldsV1,
    time: `2026-01-01T00:00:0${seconds}Z`,
  });
  const clusterWith = (...managedFields: unknown[]) => objectOf("cluster.x-k8s.io", "Cluster", managedFields);
  const lastOf = (...managedFields: unknown[]) =>
    lastManagerOfEntry(clusterWith(...managedFields), "machineDeployments", "md-0");

  it("is that of the entry of the name, by the key of its list", () => {
    expect(lastOf()).toBeUndefined();
    expect(lastOf(wrote("a-pipeline", 1, entry('k:{"name":"md-0"}')))).toBe("a-pipeline");
    // The key is read as JSON, and compared with no text that is written here.
    expect(lastOf(wrote("a-pipeline", 1, entry('k:{ "name": "md-0" }')))).toBe("a-pipeline");
    expect(
      lastManagerOfEntry(
        clusterWith(wrote("a-pipeline", 1, entry('k:{"name":"mp-0"}', "f:machinePools"))),
        "machinePools",
        "mp-0",
      ),
    ).toBe("a-pipeline");
  });

  it.each([
    ["another name", entry('k:{"name":"md-01"}')],
    ["the other list", entry('k:{"name":"md-0"}', "f:machinePools")],
    ["another field of the entry", entry('k:{"name":"md-0"}', undefined, { "f:class": {}, "f:name": {} })],
    ["a key of two members", entry('k:{"name":"md-0","class":"a"}')],
    ["a key of another member", entry('k:{"class":"md-0"}')],
    ["a key that does not parse", entry('k:{"name":"md-0"')],
    ["a key that is no object", entry('k:"md-0"')],
    ["a value in the place of a key", entry('v:{"name":"md-0"}')],
    ["the number of the control plane", TOPOLOGY({ "f:controlPlane": { "f:replicas": {} } })],
    ["the number of an object", { "f:spec": { "f:replicas": {} } }],
  ])("is not that of %s", (_of, fieldsV1) => {
    expect(lastOf(wrote("a-pipeline", 1, fieldsV1))).toBeUndefined();
  });

  it("is, of the control plane, that of its own number alone", () => {
    const own = TOPOLOGY({ "f:controlPlane": { "f:replicas": {} } });
    const ofControlPlane = (fieldsV1: unknown) =>
      lastManagerOf(clusterWith(wrote("a-pipeline", 1, fieldsV1)), "topologyControlPlaneReplicas");

    expect(ofControlPlane(own)).toBe("a-pipeline");
    expect(ofControlPlane(entry('k:{"name":"md-0"}'))).toBeUndefined();
    expect(ofControlPlane({ "f:spec": { "f:replicas": {} } })).toBeUndefined();
  });

  it("is who applied the Cluster again with no change, beside a write of this host, and nobody after one", () => {
    const applied = { manager: "a-pipeline", operation: "Apply", fieldsV1: entry('k:{"name":"md-0"}') };
    const ours = wrote("Freelens", 5, entry('k:{"name":"md-0"}'));

    expect(lastOf(applied, ours)).toBe("a-pipeline");
    expect(lastOf({ ...applied, time: "2026-01-01T00:00:01Z" }, ours)).toBeUndefined();
    expect(lastOf({ ...applied, time: "2026-01-01T00:00:09Z" }, ours)).toBe("a-pipeline");
  });
});

// The date that a topology asks for (SPEC-0020, G3 of SPEC-0018).
describe("the last manager of a date of a topology", () => {
  const DATE = { "f:rollout": { "f:after": {} } };
  const TOPOLOGY = (fields: unknown) => ({ "f:spec": { "f:topology": fields } });
  const entry = (name: string, fields: unknown, list = "f:machineDeployments") =>
    TOPOLOGY({ "f:workers": { [list]: { [`k:{"name":"${name}"}`]: fields } } });
  const clusterWith = (...writes: unknown[]) =>
    objectOf(
      "cluster.x-k8s.io",
      "Cluster",
      writes.map((fieldsV1, index) => ({
        manager: `pipeline-${index}`,
        operation: "Update",
        fieldsV1,
        time: `2026-01-01T00:00:0${index}Z`,
      })),
    );
  const dateOf = (...writes: unknown[]) =>
    lastManagerOfEntry(clusterWith(...writes), "machineDeployments", "md-0", "rolloutAfter");
  const ofControlPlane = (...writes: unknown[]) =>
    lastManagerOf(clusterWith(...writes), "topologyControlPlaneRolloutAfter");

  it("is who wrote the date of that entry, and nobody who wrote another field, or another entry", () => {
    expect(
      dateOf(
        entry("md-0", DATE),
        entry("md-0", { "f:replicas": {} }),
        entry("md-0", { "f:rollout": { "f:strategy": {} } }),
        entry("md-1", DATE),
        entry("md-0", DATE, "f:machinePools"),
        TOPOLOGY({ "f:controlPlane": DATE }),
        { "f:spec": DATE },
      ),
    ).toBe("pipeline-0");
  });

  it("is, of the control plane, that of its own date", () => {
    expect(
      ofControlPlane(
        TOPOLOGY({ "f:controlPlane": DATE }),
        TOPOLOGY({ "f:controlPlane": { "f:replicas": {} } }),
        entry("md-0", DATE),
        { "f:spec": DATE },
      ),
    ).toBe("pipeline-0");
  });

  it("leaves the number the one that is asked with no field named", () => {
    const cluster = clusterWith(entry("md-0", { "f:replicas": {} }), entry("md-0", DATE));

    expect(lastManagerOfEntry(cluster, "machineDeployments", "md-0")).toBe("pipeline-0");
  });
});
