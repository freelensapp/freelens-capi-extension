import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { ObjectSet } from "../../../test/status-views";
import { objectsOfStates, sourceOf } from "../../../test/view-sources";
import { parseTime } from "../parsers/time";
import { bootstrapDataOf, kubeadmConfigRowsOf } from "./bootstrap-details";
import { rowCells as clusterCells } from "./cluster-cells";
import {
  clusterRowOf,
  machineDeploymentRowOf,
  machinePoolRowOf,
  machineRowOf,
  machineSetRowOf,
  StatusMemo,
} from "./context";
import { rowCells as machineCells } from "./machine-cells";
import { rowCells as machineDeploymentCells } from "./machine-deployment-cells";
import { rowCells as machinePoolCells } from "./machine-pool-cells";
import { rowCells as machineSetCells } from "./machine-set-cells";
import { reasonsOf } from "./overview-reasons";

import type { ClusterObject, DeprecatedReason, KubeObjectData, Note } from "../status/index";
import type { BootstrapDataSection } from "./bootstrap-details";

// The cases of SPEC-0014, "Tests", "Unit", for the sections of the node of a KubeadmConfig and of a KubeadmConfigTemplate
// (P10, P11), with the words that the spec gives, written by hand, on the set `bootstrap-content` and on values made up
// for what it does not hold. And the canary on the rows of the pages that show an object of that set (P12, "Safety", 3).

const STATE = "bootstrap-content";
const PREFIX = `freelens-capi-${STATE}`;
const SET = new ObjectSet(STATE, fixtureSet(STATE));
const API = "bootstrap.cluster.x-k8s.io/v1beta2";
const TIME = "2025-12-31T23:59:20Z";

function configOf(status: unknown, spec: unknown = {}): KubeObjectData {
  return { apiVersion: API, kind: "KubeadmConfig", metadata: { name: "demo" }, spec, status };
}

// The note of the model for a reason, with its time or, for a condition that was written with none, without it.
function notesOf(reason: DeprecatedReason, timed = true): { notes: Note[] } {
  const time = parseTime(timed ? TIME : undefined);

  return { notes: [{ code: "deprecated-reason", type: "DataSecretAvailable", reason, time }] };
}

const NONE = { notes: [] };

function dataOf(status: unknown, given: { notes: readonly Note[] } = NONE): BootstrapDataSection {
  const section = bootstrapDataOf(configOf(status), given);

  if (section === undefined) throw new Error("no section of a KubeadmConfig with a status");
  return section;
}

describe("Bootstrap data of a KubeadmConfig (SPEC-0014, P11)", () => {
  it.each([
    ["true", { initialization: { dataSecretCreated: true } }, "Yes"],
    ["unset on an object with a status", {}, "No"],
    ["unset beside another member", { initialization: {} }, "No"],
    ["false, which its controller does not write", { initialization: { dataSecretCreated: false } }, "No"],
    ["on an object with no status", undefined, "Unknown"],
    ["of another type", { initialization: { dataSecretCreated: "true" } }, "Unknown"],
    ["under a member of another type", { initialization: "made-up" }, "Unknown"],
    ["under a status of another type", "made-up", "Unknown"],
  ])("reads the field %s: %j is %s", (_name, status, created) => {
    expect(dataOf(status)).toEqual({ created, why: undefined, secretName: undefined });
  });

  it.each([
    ["WaitingForClusterInfrastructure", "Waiting for the infrastructure of the Cluster"],
    ["WaitingForControlPlaneAvailable", "Waiting for the control plane to be initialized"],
    ["DataSecretGenerationFailed", "The data could not be built from this configuration"],
    ["CertificatesGenerationFailed", "The certificates of the Cluster could not be read or made"],
    ["CertificatesCorrupted", "The certificates of the Cluster could not be read or made"],
  ] as const)("says why under it, with the time of the reason %s", (reason, words) => {
    expect(dataOf({}, notesOf(reason)).why).toEqual({ reason, words, since: { state: "written", text: TIME } });
    expect(dataOf(undefined, notesOf(reason)).why?.words).toBe(words);
  });

  it("says no why once the Secret was made, for a reason of another kind and with no reason", () => {
    expect(
      dataOf({ initialization: { dataSecretCreated: true } }, notesOf("CertificatesCorrupted")).why,
    ).toBeUndefined();
    expect(dataOf({}, notesOf("ApplyFailed")).why).toBeUndefined();
    expect(dataOf({}).why).toBeUndefined();
  });

  it("gives the reason with no time when none was written", () => {
    expect(dataOf({}, notesOf("CertificatesCorrupted", false)).why).toEqual({
      reason: "CertificatesCorrupted",
      words: "The certificates of the Cluster could not be read or made",
      since: undefined,
    });
  });

  it("names the data Secret, and leaves out a name that is empty or of another type", () => {
    expect(dataOf({ dataSecretName: "demo-secret" }).secretName).toBe("demo-secret");
    expect(dataOf({ dataSecretName: "" }).secretName).toBeUndefined();
    expect(dataOf({ dataSecretName: 5 }).secretName).toBeUndefined();
  });

  it("is not there while its status is pending", () => {
    expect(bootstrapDataOf(configOf({}), undefined)).toBeUndefined();
  });

  it("reads the four KubeadmConfigs of bootstrap-content", () => {
    const sections = ofKind(SET.objects, "KubeadmConfig").map((config) => {
      const section = bootstrapDataOf(config as unknown as KubeObjectData, SET.statusOf(config, CAPTURE));

      return [
        config.metadata.name.slice(PREFIX.length + 1),
        section?.created,
        section?.why?.words,
        section?.secretName,
      ];
    });

    expect(sections).toEqual([
      ["control-plane-n4k7d", "Yes", undefined, `${PREFIX}-control-plane-n4k7d`],
      ["md-0-x6v2r-q8wzt", "No", "The data could not be built from this configuration", undefined],
      ["mp-0", "No", "The data could not be built from this configuration", undefined],
      ["worker-1", "No", "The certificates of the Cluster could not be read or made", undefined],
    ]);
  });
});

describe("Kubeadm configuration (SPEC-0014, P10)", () => {
  const rowsOf = (object: KubeObjectData) => kubeadmConfigRowsOf(object)?.map(({ label, text }) => `${label}: ${text}`);

  it("shows the rows of the KubeadmConfigs and of the template of bootstrap-content, in the order of the table", () => {
    const rows = ["KubeadmConfig", "KubeadmConfigTemplate"].flatMap((kind) =>
      ofKind<KubeObjectData>(SET.objects, kind).map(rowsOf),
    );
    const worker = [
      "Format: ignition",
      "Kubeadm sections: join",
      "Files: 1",
      "Users: 1",
      "Commands: boot 0, before kubeadm 1, after kubeadm 0",
      "Ignition: Additional configuration set, Strict: Yes",
    ];

    expect(rows).toEqual([
      [
        "Format: cloud-config",
        "Verbosity: 4",
        "Kubeadm sections: cluster, init",
        "Files: 2, 1 from a Secret",
        "Users: 2, 1 from a Secret",
        "Commands: boot 1, before kubeadm 2, after kubeadm 1",
        "Mounts: 1",
        "Disk setup: 1 partition, 1 filesystem",
        "NTP: Enabled, 1 server",
      ],
      worker,
      [
        "Format: cloud-config (default)",
        "Verbosity: 2",
        "Kubeadm sections: join",
        "Files: 1, 1 from a Secret",
        "Users: 1, 1 from a Secret",
        "Disk setup: 1 partition, 0 filesystems",
      ],
      [
        "Format: cloud-config (default)",
        "Kubeadm sections: join",
        "Commands: boot 0, before kubeadm 0, after kubeadm 1",
        "Mounts: 2",
        "NTP: Disabled, 1 server",
      ],
      worker,
    ]);
  });

  it("shows the format alone of a configuration with nothing set", () => {
    expect(kubeadmConfigRowsOf(configOf({}))).toEqual([
      { id: "format", label: "Format", text: "cloud-config (default)" },
    ]);
  });

  it("has the singular and the plural of its numbers, the servers of an NTP with no `enabled`, and an Ignition with one part", () => {
    expect(
      rowsOf(
        configOf(
          {},
          {
            diskSetup: { partitions: [{}, {}], filesystems: [{}, {}] },
            ntp: { servers: ["a", "b"] },
            ignition: { containerLinuxConfig: { strict: false } },
          },
        ),
      ),
    ).toEqual([
      "Format: cloud-config (default)",
      "Disk setup: 2 partitions, 2 filesystems",
      "NTP: 2 servers",
      "Ignition: Strict: No",
    ]);
  });

  it("is of the two kinds alone", () => {
    expect(kubeadmConfigRowsOf({ ...configOf({}), kind: "KubeadmControlPlane" })).toBeUndefined();
  });
});

// The messages of the set go from its KubeadmConfigs up to the Machine, the MachineSet, the MachineDeployment and the
// Cluster, and into the MachinePool: the rows of the pages hold none of the marked texts (SPEC-0014, P12).
describe("the rows of bootstrap-content (SPEC-0014, Safety, 3)", () => {
  const source = sourceOf(objectsOfStates([STATE]));
  const index = source.index();
  const { clusters, machines, machineSets, machineDeployments, machinePools } = source.objects();
  const memo = new StatusMemo();
  const [infrastructure] = ofKind<KubeObjectData>(SET.objects, "DevMachinePool");
  const REST = "Failed to prepare spec.files: (the rest is not shown: it can quote a file)";
  // Each case with words that its rows show in the place of a marked text, undefined for one whose cells quote none.
  const PAGES: readonly (readonly [string, () => readonly unknown[], string | undefined])[] = [
    [
      "Clusters",
      () =>
        (clusters?.items ?? []).map((each) => clusterCells(clusterRowOf(index, each as ClusterObject, CAPTURE, memo))),
      undefined,
    ],
    ["Machines", () => machines.items.map((each) => machineCells(machineRowOf(index, each, CAPTURE, memo))), REST],
    [
      "MachineSets",
      () => machineSets.items.map((each) => machineSetCells(machineSetRowOf(index, each, CAPTURE, memo))),
      undefined,
    ],
    [
      "MachineDeployments",
      () =>
        machineDeployments.items.map((each) =>
          machineDeploymentCells(machineDeploymentRowOf(index, each, CAPTURE, memo)),
        ),
      undefined,
    ],
    [
      "MachinePools",
      () =>
        machinePools.items.map((each) =>
          machinePoolCells(machinePoolRowOf(index, each, CAPTURE, memo), { state: "found", object: infrastructure }),
        ),
      undefined,
    ],
    [
      "overview",
      () => [
        reasonsOf(
          SET.objects.map((object) => ({
            kind: object.kind,
            name: object.metadata.name,
            namespace: object.metadata.namespace ?? "",
            cluster: `${PREFIX}/${PREFIX}`,
            read: { state: "read", status: SET.statusOf(object, CAPTURE), pausedByAnnotation: false },
          })),
        ),
      ],
      undefined,
    ],
  ];

  it.each(PAGES)("hold no marked text on the page %s", (_page, rowsOf, words) => {
    const rows = JSON.stringify(rowsOf());

    expect(rows.length).toBeGreaterThan(100);
    expect(rows).toContain(words ?? "");
    expect(rows).not.toContain("never-shown-");
  });
});
