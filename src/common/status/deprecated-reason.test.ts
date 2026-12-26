// The reason of a deprecated condition, as a note (SPEC-0014, P6, 3; "Tests", "Unit"): each reason of each type, one
// outside its set, which condition is read and when, what the note leaves out, and that it changes neither the health
// nor the tone. The objects come from the fixtures of SPEC-0002; a case that changes one says what it changes.

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import {
  contextOf,
  healthy,
  provisioning,
  withCondition,
  withoutCondition,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { statusOf } from "./index";

import type { ClusterResourceSetBindingObject, KubeObjectData, Note, StatusContext } from "./index";

const TIME = "2025-12-31T23:59:20Z";
const PARSED = { state: "accepted", text: TIME, instant: Date.UTC(2025, 11, 31, 23, 59, 20) };

type Deprecated = readonly [type: string, status: string, reason?: string];

// The deprecated conditions of an object, each with a message that no result may hold.
function withDeprecated<T extends object>(object: T, ...conditions: readonly Deprecated[]): T {
  return withStatus(object, {
    deprecated: {
      v1beta1: {
        conditions: conditions.map(([type, status, reason]) => ({
          type,
          status,
          reason,
          severity: "Error",
          message: "never-shown-message",
          lastTransitionTime: TIME,
        })),
      },
    },
  });
}

function notesOf(object: KubeObjectData, context: Partial<StatusContext> = {}): Note[] {
  return statusOf(object, contextOf(context)).notes.filter((note) => note.code === "deprecated-reason");
}

// The ClusterResourceSet of provisioning, `ResourcesApplied` `False` `InternalError`, and its worker KubeadmConfig,
// whose `Ready` is `False`.
const failedSet = provisioning.clusterResourceSet;
const waitingConfig = provisioning.workerKubeadmConfig;

describe("the reason of a deprecated condition (SPEC-0014, P6)", () => {
  it.each([
    "ClusterMatchFailed",
    "RetrievingResourceFailed",
    "WrongSecretType",
    "RemoteClusterClientFailed",
    "ApplyFailed",
  ])("is a note of a ClusterResourceSet whose ResourcesApplied is False: %s", (reason) => {
    expect(notesOf(withDeprecated(failedSet, ["ResourcesApplied", "False", reason]))).toEqual([
      { code: "deprecated-reason", type: "ResourcesApplied", reason, time: PARSED },
    ]);
  });

  it.each([
    ["CertificatesAvailable", "CertificatesGenerationFailed"],
    ["CertificatesAvailable", "CertificatesCorrupted"],
    ["DataSecretAvailable", "WaitingForClusterInfrastructure"],
    ["DataSecretAvailable", "WaitingForControlPlaneAvailable"],
    ["DataSecretAvailable", "DataSecretGenerationFailed"],
  ])("is a note of a KubeadmConfig whose Ready is not True: %s, %s", (type, reason) => {
    expect(notesOf(withDeprecated(waitingConfig, [type, "False", reason]))).toEqual([
      { code: "deprecated-reason", type, reason, time: PARSED },
    ]);
  });

  it("is none for a reason outside the set of its type, that of another type included", () => {
    expect(notesOf(withDeprecated(failedSet, ["ResourcesApplied", "False", "SomethingElse"]))).toEqual([]);
    expect(notesOf(withDeprecated(failedSet, ["ResourcesApplied", "False"]))).toEqual([]);
    expect(notesOf(withDeprecated(failedSet, ["ResourcesApplied", "False", "CertificatesCorrupted"]))).toEqual([]);
    expect(notesOf(withDeprecated(waitingConfig, ["DataSecretAvailable", "False", "CertificatesCorrupted"]))).toEqual(
      [],
    );
    expect(
      notesOf(withDeprecated(waitingConfig, ["CertificatesAvailable", "False", "DataSecretGenerationFailed"])),
    ).toEqual([]);
  });

  it("is that of the first condition of a KubeadmConfig that is False, the certificates before the data", () => {
    const waiting = ["DataSecretAvailable", "False", "WaitingForControlPlaneAvailable"] as const;
    const both = withDeprecated(waitingConfig, waiting, ["CertificatesAvailable", "False", "CertificatesCorrupted"]);
    const data = withDeprecated(waitingConfig, waiting, ["CertificatesAvailable", "True"]);
    // The first that is `False` decides, also when its reason gives no note.
    const other = withDeprecated(waitingConfig, waiting, ["CertificatesAvailable", "False", "SomethingElse"]);

    expect(notesOf(both)).toMatchObject([{ type: "CertificatesAvailable", reason: "CertificatesCorrupted" }]);
    expect(notesOf(data)).toMatchObject([{ type: "DataSecretAvailable", reason: "WaitingForControlPlaneAvailable" }]);
    expect(notesOf(other)).toEqual([]);
  });

  it("is none for a deprecated condition that is not False", () => {
    for (const status of ["True", "Unknown"]) {
      expect(notesOf(withDeprecated(failedSet, ["ResourcesApplied", status, "ApplyFailed"]))).toEqual([]);
      expect(
        notesOf(withDeprecated(waitingConfig, ["DataSecretAvailable", status, "DataSecretGenerationFailed"])),
      ).toEqual([]);
    }
  });

  it("is none for a ClusterResourceSet whose own ResourcesApplied is not False, one that is missing included", () => {
    const failure = ["ResourcesApplied", "False", "ApplyFailed"] as const;

    expect(notesOf(withDeprecated(healthy.clusterResourceSet, failure))).toEqual([]);
    expect(notesOf(withoutCondition(withDeprecated(failedSet, failure), "ResourcesApplied"))).toEqual([]);
  });

  it("is none for a KubeadmConfig whose Ready is True, and is there when it has none", () => {
    const failure = ["DataSecretAvailable", "False", "DataSecretGenerationFailed"] as const;

    expect(notesOf(withDeprecated(healthy.kubeadmConfig, failure))).toEqual([]);
    expect(notesOf(withCondition(withDeprecated(waitingConfig, failure), "Ready", { status: "Unknown" }))).toHaveLength(
      1,
    );
    expect(notesOf(withoutCondition(withDeprecated(waitingConfig, failure), "Ready"))).toHaveLength(1);
  });

  it("is none with no deprecated condition, or with one of the wrong type", () => {
    expect(notesOf(failedSet)).toEqual([]);
    for (const deprecated of [
      null,
      7,
      { v1beta1: "conditions" },
      { v1beta1: { conditions: "ResourcesApplied" } },
      { v1beta1: { conditions: ["ResourcesApplied"] } },
    ]) {
      expect(notesOf(withStatus(failedSet, { deprecated }))).toEqual([]);
    }
  });

  it("is none when the conditions of the object cannot be read", () => {
    const object = withDeprecated(failedSet, ["ResourcesApplied", "False", "ApplyFailed"]);
    const config = withDeprecated(waitingConfig, ["DataSecretAvailable", "False", "DataSecretGenerationFailed"]);

    expect(notesOf(withStatus(object, { conditions: "ResourcesApplied" }))).toEqual([]);
    expect(notesOf(withStatus(config, { conditions: "Ready" }))).toEqual([]);
  });

  it("is none for another kind, and for a kind of the same name that the model does not know", () => {
    const deprecated: readonly Deprecated[] = [
      ["ResourcesApplied", "False", "ApplyFailed"],
      ["DataSecretAvailable", "False", "DataSecretGenerationFailed"],
    ];

    expect(notesOf(withDeprecated(provisioning.cluster, ...deprecated))).toEqual([]);
    expect(notesOf({ ...withDeprecated(waitingConfig, ...deprecated), apiVersion: "example.com/v1" })).toEqual([]);
  });

  it("gives the captured ClusterResourceSet and KubeadmConfig of provisioning their reasons, with their times", () => {
    const objects = fixtureSet("provisioning");
    const notes = [...ofKind(objects, "ClusterResourceSet"), ...ofKind(objects, "KubeadmConfig")].flatMap((object) =>
      notesOf(object as KubeObjectData),
    );

    expect(notes).toMatchObject([
      {
        type: "ResourcesApplied",
        reason: "RemoteClusterClientFailed",
        time: { state: "accepted", text: "2025-12-31T23:59:34Z" },
      },
      { type: "DataSecretAvailable", reason: "WaitingForControlPlaneAvailable", time: { state: "accepted" } },
    ]);
  });

  it("never gives the message", () => {
    for (const object of [
      withDeprecated(failedSet, ["ResourcesApplied", "False", "ApplyFailed"]),
      withDeprecated(waitingConfig, ["DataSecretAvailable", "False", "DataSecretGenerationFailed"]),
    ]) {
      const text = JSON.stringify(statusOf(object, contextOf()));

      expect(text).toContain("deprecated-reason");
      expect(text).not.toContain("never-shown-message");
    }
  });

  it("changes nothing else of the result", () => {
    const context = contextOf({ cluster: provisioning.cluster, bindings: [], machines: [] });

    for (const [object, failure] of [
      [failedSet, ["ResourcesApplied", "False", "ApplyFailed"]],
      [waitingConfig, ["CertificatesAvailable", "False", "CertificatesCorrupted"]],
    ] as const) {
      const without = statusOf(object, context);
      const noted = statusOf(withDeprecated(object, failure), context);

      expect(noted.notes).toHaveLength(without.notes.length + 1);
      expect({ ...noted, notes: [] }).toEqual({ ...without, notes: [] });
    }
  });

  it("is that of an older failure under a content that could not be read, while ResourcesApplied is still False", () => {
    // The binding of provisioning with a resource whose content could not be read, which writes no condition.
    const binding: ClusterResourceSetBindingObject = withSpec(provisioning.binding, {
      bindings: [
        {
          clusterResourceSetName: "cni-kindnet",
          resources: [{ kind: "ConfigMap", name: "cni-kindnet", applied: false, lastAppliedTime: TIME }],
        },
      ],
    });
    const older = withDeprecated(failedSet, ["ResourcesApplied", "False", "RemoteClusterClientFailed"]);
    const status = statusOf(older, contextOf({ bindings: [{ binding }] }));

    expect(status.health).toMatchObject({
      health: "Unhealthy",
      restsOn: { clusters: [{ resources: [{ state: "content not read" }] }] },
    });
    expect(notesOf(older, { bindings: [{ binding }] })).toMatchObject([{ reason: "RemoteClusterClientFailed" }]);
  });
});
