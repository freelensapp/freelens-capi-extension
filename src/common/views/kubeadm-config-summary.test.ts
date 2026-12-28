import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { kubeadmConfigSummaryOf } from "./kubeadm-config-summary";

import type { KubeObjectData } from "../status/index";
import type { KubeadmConfigSummary } from "./kubeadm-config-summary";

// The cases of SPEC-0014, "Tests", "Unit", for `kubeadmConfigSummaryOf` (P10; "Safety", 3): each row of the table set,
// unset, empty and of another type than its schema, the template, another kind, and the canary, that no text of a spec
// is in the result. The values are made up; the canary reads the set `bootstrap-content`.

const API = "bootstrap.cluster.x-k8s.io/v1beta2";

function configOf(spec: unknown): KubeObjectData {
  return { apiVersion: API, kind: "KubeadmConfig", metadata: { name: "demo" }, spec };
}

function summaryOf(spec: unknown): KubeadmConfigSummary {
  const summary = kubeadmConfigSummaryOf(configOf(spec));

  if (summary === undefined) throw new Error("no summary of a KubeadmConfig");
  return summary;
}

const EMPTY: KubeadmConfigSummary = {
  format: "cloud-config (default)",
  verbosity: undefined,
  kubeadmSections: [],
  fileCounts: undefined,
  userCounts: undefined,
  commandCounts: undefined,
  mountCount: undefined,
  diskCounts: undefined,
  timeSync: undefined,
  ignitionSet: undefined,
};

describe("the summary of a kubeadm configuration (SPEC-0014, P10)", () => {
  it.each([
    ["no spec", undefined],
    ["an empty spec", {}],
    ["a spec that is a text", "made-up"],
    [
      "members that are empty",
      {
        ...{ format: "", clusterConfiguration: {}, initConfiguration: {}, joinConfiguration: {} },
        ...{ files: [], users: [], bootCommands: [], preKubeadmCommands: [], postKubeadmCommands: [], mounts: [] },
        ...{ diskSetup: { partitions: [], filesystems: [] }, ntp: { servers: [] } },
        ...{ ignition: { containerLinuxConfig: { additionalConfig: "" } } },
      },
    ],
    [
      "members of another type",
      {
        ...{ verbosity: "4", clusterConfiguration: "a", initConfiguration: ["a"], joinConfiguration: 1 },
        ...{ files: "a", users: { a: 1 }, bootCommands: "a", preKubeadmCommands: 1, postKubeadmCommands: {} },
        ...{ mounts: "a", diskSetup: ["a"], ntp: "a", ignition: { containerLinuxConfig: { strict: "yes" } } },
      },
    ],
    [
      "parts of another type",
      { diskSetup: { partitions: 1, filesystems: "a" }, ntp: { enabled: "yes", servers: "a" } },
    ],
    ["members that are null", { format: null, verbosity: null, files: null, ntp: null, ignition: null }],
  ])("holds nothing but the format of the project for %s", (_name, spec) => {
    expect(summaryOf(spec)).toEqual(EMPTY);
  });

  it.each([
    ["cloud-config", "cloud-config"],
    ["ignition", "ignition"],
    ["made-up", "another value"],
    ["Ignition", "another value"],
    [5, "another value"],
  ])("gives the format %j as %s", (format, word) => {
    expect(summaryOf({ format })).toEqual({ ...EMPTY, format: word });
  });

  it.each([0, 4])("gives the verbosity %i", (verbosity) => {
    expect(summaryOf({ verbosity })).toEqual({ ...EMPTY, verbosity });
  });

  it.each([
    ["clusterConfiguration", "cluster"],
    ["initConfiguration", "init"],
    ["joinConfiguration", "join"],
  ])("gives of %s that it is set, and nothing inside it", (member, section) => {
    expect(summaryOf({ [member]: { "made-up": "made-up" } })).toEqual({ ...EMPTY, kubeadmSections: [section] });
  });

  it("counts the files, and those that take their content from a Secret by the presence of that member alone", () => {
    const files = [{ content: "a" }, { contentFrom: { secret: { name: "a" } } }, { contentFrom: {} }, "made-up"];

    expect(summaryOf({ files })).toEqual({ ...EMPTY, fileCounts: { total: 4, fromSecret: 2 } });
    expect(summaryOf({ files: [{ passwdFrom: {} }, { contentFrom: null }] }).fileCounts).toEqual({
      total: 2,
      fromSecret: 0,
    });
  });

  it("counts the users, and those that take their password from a Secret by the presence of that member alone", () => {
    const users = [
      { name: "a", passwd: "a" },
      { name: "b", passwdFrom: { secret: { name: "a" } } },
    ];

    expect(summaryOf({ users })).toEqual({ ...EMPTY, userCounts: { total: 2, fromSecret: 1 } });
    expect(summaryOf({ users: [{ contentFrom: {} }] }).userCounts).toEqual({ total: 1, fromSecret: 0 });
  });

  it.each([
    [{ bootCommands: ["a"] }, { boot: 1, before: 0, after: 0 }],
    [{ preKubeadmCommands: ["a", "b"] }, { boot: 0, before: 2, after: 0 }],
    [{ postKubeadmCommands: ["a"] }, { boot: 0, before: 0, after: 1 }],
  ])("counts the commands of %j", (spec, commandCounts) => {
    expect(summaryOf(spec)).toEqual({ ...EMPTY, commandCounts });
  });

  it("counts the mounts, and the partitions and the filesystems of the disks", () => {
    expect(summaryOf({ mounts: [["a", "b"], ["c"]] })).toEqual({ ...EMPTY, mountCount: 2 });
    expect(summaryOf({ diskSetup: { partitions: [{}] } })).toEqual({
      ...EMPTY,
      diskCounts: { partitions: 1, filesystems: 0 },
    });
    expect(summaryOf({ diskSetup: { filesystems: [{}, {}] } })).toEqual({
      ...EMPTY,
      diskCounts: { partitions: 0, filesystems: 2 },
    });
  });

  it.each([
    [
      { enabled: true, servers: ["a"] },
      { enabled: true, serverCount: 1 },
    ],
    [{ enabled: false }, { enabled: false, serverCount: 0 }],
    [{ servers: ["a", "b"] }, { enabled: undefined, serverCount: 2 }],
  ])("gives of the NTP %j whether it is enabled and how many servers it has", (ntp, timeSync) => {
    expect(summaryOf({ ntp })).toEqual({ ...EMPTY, timeSync });
  });

  it.each([
    [
      { additionalConfig: "a", strict: true },
      { additionalConfiguration: true, strict: true },
    ],
    [{ additionalConfig: "a" }, { additionalConfiguration: true, strict: undefined }],
    [{ strict: false }, { additionalConfiguration: false, strict: false }],
  ])("gives of the Ignition %j what is set, and no text of it", (containerLinuxConfig, ignitionSet) => {
    expect(summaryOf({ ignition: { containerLinuxConfig } })).toEqual({ ...EMPTY, ignitionSet });
  });

  it("reads the configuration of a KubeadmConfigTemplate under its template, and nothing beside it", () => {
    const template = { apiVersion: API, kind: "KubeadmConfigTemplate", metadata: { name: "demo" } };

    expect(kubeadmConfigSummaryOf({ ...template, spec: { template: { spec: { verbosity: 3 } } } })).toEqual({
      ...EMPTY,
      verbosity: 3,
    });
    expect(kubeadmConfigSummaryOf({ ...template, spec: { verbosity: 3 } })).toEqual(EMPTY);
    expect(kubeadmConfigSummaryOf({ ...configOf({ template: { spec: { verbosity: 3 } } }) })).toEqual(EMPTY);
  });

  it.each([
    ["controlplane.cluster.x-k8s.io/v1beta2", "KubeadmControlPlane"],
    ["demo.example/v1", "KubeadmConfig"],
    [API, "OtherConfig"],
  ])("gives nothing for the %s %s", (apiVersion, kind) => {
    expect(kubeadmConfigSummaryOf({ ...configOf({ verbosity: 3 }), apiVersion, kind })).toBeUndefined();
  });

  it("holds none of the marked texts of the configurations of bootstrap-content (Safety, 3)", () => {
    const set = fixtureSet("bootstrap-content");
    const objects = ["KubeadmConfig", "KubeadmConfigTemplate"].flatMap((kind) => ofKind<KubeObjectData>(set, kind));

    expect(objects.map(({ kind }) => kind)).toContain("KubeadmConfigTemplate");
    for (const object of objects) {
      const summary = JSON.stringify(kubeadmConfigSummaryOf(object));

      expect(JSON.stringify(object.spec)).toContain("never-shown-");
      expect(summary).toContain('"format"');
      expect(summary).not.toContain("never-shown-");
    }
  });
});
