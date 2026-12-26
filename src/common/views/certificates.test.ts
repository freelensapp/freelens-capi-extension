import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { certificatesOf, certificatesThresholdOf, startOf } from "./certificates";
import { indexContext, machineRowOf, StatusMemo } from "./context";
import { machineDetailsOf } from "./machine-details";
import { nameOf, ownersOf } from "./objects";

import type { KubeObjectData, MachineObject } from "../status/index";
import type { CertificatesThreshold } from "./certificates";

// The cases of the certificates of a control plane Machine (SPEC-0008, P5, fact 8; SPEC-0011, P12), which the details of
// a Machine and those of its control plane share: on made-up objects, and on every control plane Machine of the
// fixtures of SPEC-0002, against the section of the details of that Machine.

const KIND = "KubeadmControlPlane";
const DAY = 86_400_000;
const NONE: CertificatesThreshold = { state: "none" };
const THIRTY: CertificatesThreshold = { state: "days", days: 30 };

function controlPlane(spec?: unknown): KubeObjectData {
  return {
    apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    kind: KIND,
    metadata: { name: "some-control-plane", namespace: "some-namespace" },
    ...(spec === undefined ? {} : { spec }),
  } as KubeObjectData;
}

function machine(status?: unknown): MachineObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: { name: "some-machine", namespace: "some-namespace" },
    ...(status === undefined ? {} : { status }),
  } as MachineObject;
}

function timeAt(instant: number): string {
  return new Date(instant).toISOString().replace(".000Z", "Z");
}

describe("the threshold that a KubeadmControlPlane sets (SPEC-0008, fact 8)", () => {
  const before = (certificatesExpiryDays: unknown) =>
    certificatesThresholdOf(controlPlane({ rollout: { before: { certificatesExpiryDays } } }));

  it("is its days", () => {
    expect(before(30)).toEqual({ state: "days", days: 30 });
    expect(before(7)).toEqual({ state: "days", days: 7 });
  });

  it("is none for a field unset or 0, which rolls nothing, for a value that is no count, and for no object", () => {
    // util/collections/machine_filters.go:235-238.
    expect(before(undefined)).toEqual(NONE);
    expect(before(0)).toEqual(NONE);
    expect(before("30")).toEqual(NONE);
    expect(certificatesThresholdOf(controlPlane({ rollout: "text" }))).toEqual(NONE);
    expect(certificatesThresholdOf(controlPlane())).toEqual(NONE);
    expect(certificatesThresholdOf(undefined)).toEqual(NONE);
  });
});

describe("the certificates of a control plane Machine at an instant (SPEC-0008, P5)", () => {
  const left = (milliseconds: number, threshold: CertificatesThreshold) =>
    certificatesOf(machine({ certificatesExpiryDate: timeAt(CAPTURE + milliseconds) }), threshold, CAPTURE);

  it("have the tone of a warning inside the threshold, and none at its instant or before it", () => {
    // util/collections/machine_filters.go:243: the reconcile time plus the days is after the expiry.
    expect(left(30 * DAY + 1000, THIRTY).tone).toBeUndefined();
    expect(left(30 * DAY, THIRTY).tone).toBeUndefined();
    expect(left(30 * DAY - 1000, THIRTY)).toEqual({
      expiresAt: { state: "written", text: "2026-01-30T23:59:59Z" },
      tone: "warning",
      threshold: THIRTY,
      why: undefined,
    });
  });

  it("have the tone of an error once the date has come, with a threshold and without one", () => {
    for (const threshold of [THIRTY, NONE]) {
      expect(left(0, threshold)).toMatchObject({ tone: "error", threshold, why: undefined });
      expect(left(-2 * DAY, threshold)).toMatchObject({ tone: "error", threshold, why: undefined });
    }
  });

  it("have no tone before the date where no threshold is known, and say why", () => {
    const whyOf = (threshold: CertificatesThreshold) => {
      const { tone, why } = left(1000, threshold);

      expect(tone).toBeUndefined();
      return why;
    };

    expect(whyOf(NONE)).toBe("Its control plane sets no threshold: nothing rolls the Machine for its certificates.");
    expect(whyOf({ state: "other-provider", kind: "SomeControlPlane" })).toBe(
      "Its control plane is a SomeControlPlane, of another provider: the view knows no threshold for it.",
    );
    expect(whyOf({ state: "not-read", why: "Some reason." })).toBe(
      "The view could not read its control plane, so it knows no threshold. Some reason.",
    );
    expect(whyOf({ state: "pending" })).toBe("Its control plane is still loading.");
  });

  it("are N/A with one of two reasons while no date is written, and the threshold stays", () => {
    const noNode = "Not set yet: the control plane provider writes the expiry once the Machine has a Node.";

    expect(certificatesOf(machine(), THIRTY, CAPTURE)).toEqual({
      expiresAt: undefined,
      tone: undefined,
      threshold: THIRTY,
      why: noNode,
    });
    expect(certificatesOf(machine({ nodeRef: { name: "" } }), THIRTY, CAPTURE).why).toBe(noNode);
    expect(certificatesOf(machine({ nodeRef: { name: "some-node" } }), THIRTY, CAPTURE).why).toBe(
      "Not set: the control plane provider of this Machine has written no expiry.",
    );
  });

  it("say of a time that is not one of the calendar that it is not valid", () => {
    expect(certificatesOf(machine({ certificatesExpiryDate: "2026-02-30T00:00:00Z" }), THIRTY, CAPTURE)).toEqual({
      expiresAt: { state: "unavailable" },
      tone: undefined,
      threshold: THIRTY,
      why: "The project wrote a time that is not valid.",
    });
  });
});

describe("a time that the project wrote (SPEC-0003, P30)", () => {
  it("has its text and its instant, no instant when it is not one of the calendar, and is nothing while unset", () => {
    expect(startOf("2026-01-01T00:00:00Z")).toEqual({
      time: { state: "written", text: "2026-01-01T00:00:00Z" },
      instant: CAPTURE,
    });
    expect(startOf("tomorrow")).toEqual({ time: { state: "unavailable" }, instant: undefined });
    expect(startOf(undefined)).toBeUndefined();
    expect(startOf("")).toBeUndefined();
  });
});

describe("the certificates of the control plane Machines of the fixtures (SPEC-0011, P12)", () => {
  // The states whose set holds a KubeadmControlPlane.
  const WITH_ONE = STATES.filter((state) => ofKind(fixtureSet(state), KIND).length > 0);

  it("are found in at least one set", () => {
    expect(WITH_ONE.length).toBeGreaterThan(0);
  });

  // Every set that holds a KubeadmControlPlane holds a Machine of it, but one whose control plane has none yet.
  const WITH_MACHINES = WITH_ONE.filter((state) => state !== "no-status");

  it.each(WITH_MACHINES)("of %s: are the section Certificates of the details of each Machine", (state) => {
    const objects = fixtureSet(state) as unknown as KubeObjectData[];
    const [cluster] = objects.filter(({ kind }) => kind === "Cluster");
    const { namespace = "", name = "" } = cluster.metadata as { namespace?: string; name?: string };
    const source = treeSourceOf(objects, { providers: READ_NO_DEPLOYMENT, cluster: { namespace, name } });
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const compared = objects
      .filter(({ kind }) => kind === KIND)
      .flatMap((owner) =>
        index.objects.machines.items
          .filter((item) =>
            ownersOf(item).some((each) => each.controller && each.kind === KIND && each.name === nameOf(owner)),
          )
          .map((item) => {
            const row = machineRowOf(index, item, CAPTURE, new StatusMemo());

            return {
              shown: certificatesOf(item, certificatesThresholdOf(owner), CAPTURE),
              ofMachine: machineDetailsOf(index, row, CAPTURE, undefined).certificates,
            };
          }),
      );

    expect(compared.length).toBeGreaterThan(0);
    for (const { shown, ofMachine } of compared) expect(shown).toEqual(ofMachine);
  });
});
