import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSetWithClass, STATES } from "../../../test/fixture-sets";
import { withMetadata, withSpec } from "../../../test/status-objects";
import { hostObjects, RESOLVED, sourceOf } from "../../../test/view-sources";
import { clusterDetailsOf } from "./cluster-details";
import { topologySectionOf } from "./cluster-topology";
import { clusterPartsOf, indexContext, StatusMemo } from "./context";
import { goneParts, partNowOf, partScalingsOf, whyNoObject } from "./part-scaling";
import { scalePlanOf } from "./scaling";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { ClusterObject } from "../status/index";
import type { PartScaling } from "./part-scaling";
import type { OfferedScaling } from "./scaling";

// The buttons of the table Parts (SPEC-0018, "Tests", U3; P1, P2, P4), on the Clusters of the fixtures with a topology,
// read as the details of a Cluster read them.

interface Options {
  readonly change?: (object: KubeObject) => KubeObject | undefined;
  readonly source?: SourceOptions;
  readonly gone?: boolean;
}

/** The entries of the table and their scalings; undefined for a set whose Cluster has no topology. */
function partsIn(state: string, { change = (each) => each, source, gone = false }: Options = {}) {
  const objects = hostObjects(fixtureSetWithClass(state).flatMap((object) => change(object) ?? []));
  const cluster = objects.find(({ kind }) => kind === "Cluster") as unknown as ClusterObject | undefined;

  if (cluster === undefined) return undefined;

  const index = indexContext(sourceOf(objects, source).objects());
  const parts = clusterPartsOf(index, cluster, CAPTURE, new StatusMemo());
  const details = clusterDetailsOf(parts, index, []);
  const section = topologySectionOf(details, parts, index);

  if (section === undefined) return undefined;

  const scalings = partScalingsOf(section, details, parts, index);

  return { entries: section.parts, scalings: gone ? goneParts(scalings) : scalings };
}

function scalingsIn(...given: Parameters<typeof partsIn>): readonly PartScaling[] {
  const parts = partsIn(...given);

  if (parts === undefined) throw new Error(`${given[0]} has no topology`);
  return parts.scalings;
}

function wordOf(part: PartScaling): string {
  if (part.state === "no-object") return `${part.name}: ${part.why}`;

  const { scaling } = part;

  if (scaling.state === "off") return scaling.why;
  if (scaling.state === "none") return "none";
  return `${scaling.from} of ${scaling.place?.label ?? "the object"}`;
}

const wordsIn = (...given: Parameters<typeof partsIn>) => scalingsIn(...given).map(wordOf);

const DEPLOYMENT = "spec.topology.workers.machineDeployments[md-0].replicas";
const POOL = "spec.topology.workers.machinePools[mp-0].replicas";
const CONTROL_PLANE = "spec.topology.controlPlane.replicas";
const CLUSTER_GONE = "The Cluster is not there any more.";

const ofKind = (kind: string, change: (object: KubeObject) => KubeObject | undefined) => (object: KubeObject) =>
  object.kind === kind ? change(object) : object;
const without = (kind: string) => ofKind(kind, () => undefined);

describe("the scalings of the entries of a topology", () => {
  it("are one for each entry, each of the object of its entry, on every set with a topology", () => {
    const found = STATES.map((state) => partsIn(state)).filter((parts) => parts !== undefined);

    expect(found.length).toBeGreaterThan(20);
    for (const { entries, scalings } of found) {
      expect(scalings).toHaveLength(entries.length);
      for (const [at, { object, kind, name }] of entries.entries()) {
        const scaling = scalings[at];

        // A control plane is named by its object; the workers have the name of their entry in the label of the number.
        if (object.state !== "found") expect(scaling).toMatchObject({ state: "no-object", name });
        else expect(scaling).toMatchObject({ state: "of-object", scaling: { object: { kind } } });
      }
    }
  });

  it("are in the topology, in the order of the table", () => {
    expect(wordsIn("healthy")).toEqual([`1 of ${CONTROL_PLANE}`, `2 of ${DEPLOYMENT}`]);
    expect(wordsIn("machine-pools").filter((words) => words.includes("machinePools"))).toEqual([`1 of ${POOL}`]);
    // An entry that sets no number leaves the object to be written.
    expect(wordsIn("scaling-up-held")).toContain("2 of the object");
  });

  it("write what the drawer of the object writes, with the check of the control plane", () => {
    const [controlPlane, workers] = scalingsIn("healthy").map(
      (part) => (part.state === "of-object" ? part.scaling : undefined) as OfferedScaling,
    );

    expect(scalePlanOf(workers, "3").writes).toMatchObject([
      {
        target: { kind: "Cluster", name: "freelens-capi-healthy" },
        guards: [{ path: "/spec/topology/workers/machineDeployments/0/name", value: "md-0" }],
        path: "/spec/topology/workers/machineDeployments/0/replicas",
      },
    ]);
    expect(workers.facts).toMatchObject({ unit: "Machines", topology: { paused: false } });
    expect(scalePlanOf(controlPlane, "3")).toMatchObject({
      writes: [{ target: { kind: "Cluster" }, path: "/spec/topology/controlPlane/replicas" }],
      check: { target: { resource: "kubeadmcontrolplanes", name: "freelens-capi-healthy-d2lgq" } },
    });
    expect(controlPlane.controlPlane).toBe("kubeadm");
  });

  it("have the states of the Cluster and of its control plane, from the reads of the details", () => {
    const factsIn = (state: string) =>
      scalingsIn(state).map(
        (part) => ((part.state === "of-object" ? part.scaling : undefined) as OfferedScaling).facts,
      );
    const [controlPlane, workers] = factsIn("upgrading");

    expect(workers).toMatchObject({ controlPlane: "upgrading", topology: { upgrading: true } });
    expect(controlPlane).toMatchObject({ health: "degraded", topology: { upgrading: true }, controlPlane: undefined });
    // The object of the control plane too, whose version tells an upgrade that waits.
    expect(factsIn("topology-hook-blocked").map((facts) => facts.controlPlane)).toEqual([
      { state: "upgrade-waits", to: "v1.37.0" },
      { state: "upgrade-waits", to: "v1.37.0" },
    ]);
  });

  it("say of a MachineDeployment whose rollouts are paused what its own MachineSets do with a new number", () => {
    // The older one asks for 2 and the current one for 1, of the 2 that it wants.
    const workersIn = (paused: boolean, source?: SourceOptions) => {
      const change = ofKind("MachineDeployment", (object) => withSpec(object, { paused }));
      const { facts } = (scalingsIn("rolling-out", { change, source })[1] as { readonly scaling: OfferedScaling })
        .scaling;

      return [facts.olderSetGrows, facts.overItsNumber];
    };

    expect(workersIn(true)).toEqual([true, 1]);
    expect(workersIn(false)).toEqual([undefined, undefined]);
    // While they load it says nothing of them.
    expect(workersIn(true, { pending: ["machineSets"] })).toEqual([undefined, undefined]);
  });

  it("count the replicas of a pool, whose infrastructure the details of a Cluster do not read", () => {
    const pool = scalingsIn("machine-pools").find(
      (part) => part.state === "of-object" && part.scaling.object.kind === "MachinePool",
    );

    expect(pool).toMatchObject({ scaling: { facts: { unit: "replicas", controlPlane: undefined } } });
  });

  it("are off with why, and with the name of the entry, for one that has no object, or whose object was not read", () => {
    const refused = [{ refused: true, message: "machinedeployments is forbidden" }];

    expect(wordsIn("healthy", { change: without("MachineDeployment") })[1]).toBe(
      "md-0: There is no object to scale yet.",
    );
    expect(wordsIn("healthy", { source: { pending: ["machineDeployments"] } })[1]).toBe(
      "md-0: Its object is still loading.",
    );
    expect(wordsIn("healthy", { source: { failures: { machineDeployments: refused } } })[1]).toBe(
      "md-0: Its object was not read.",
    );
    // A control plane that the Cluster names, and one that it names none of yet.
    expect(wordsIn("healthy", { source: { failures: { kubeadmControlPlanes: refused } } })[0]).toMatch(
      /: Its object was not read\.$/,
    );
    expect(
      wordsIn("healthy", { change: ofKind("Cluster", (each) => withSpec(each, { controlPlaneRef: undefined })) })[0],
    ).toMatch(/There is no object to scale yet\.$/);
  });

  it("say the reasons of the object and of the Cluster that are being deleted", () => {
    const deleted = (object: KubeObject) => withMetadata(object, { deletionTimestamp: "2025-12-31T23:59:00Z" });

    expect(wordsIn("healthy", { change: ofKind("MachineDeployment", deleted) })).toEqual([
      `1 of ${CONTROL_PLANE}`,
      "The MachineDeployment is being deleted.",
    ]);
    expect(wordsIn("healthy", { change: ofKind("Cluster", deleted) })).toEqual([
      "Its Cluster is being deleted.",
      "Its Cluster is being deleted.",
    ]);
  });

  it("are all off once the Cluster is gone, and say so of the Cluster, which is what they write", () => {
    expect(wordsIn("healthy", { gone: true })).toEqual([CLUSTER_GONE, CLUSTER_GONE]);
    expect(scalingsIn("healthy", { gone: true })[1]).toMatchObject({ scaling: { state: "off", gone: true } });
    expect(wordsIn("healthy", { gone: true, change: without("MachineDeployment") })[1]).toBe(`md-0: ${CLUSTER_GONE}`);
  });

  it("are none for a control plane whose kind has no number (P1)", () => {
    // The Cluster of the set, with a control plane of another provider that holds no replicas.
    const change = (object: KubeObject): KubeObject => {
      if (object.kind === "Cluster") {
        const { controlPlaneRef } = (object as unknown as { spec: { controlPlaneRef: object } }).spec;

        return withSpec(object, { controlPlaneRef: { ...controlPlaneRef, kind: "KamajiControlPlane" } });
      }
      if (object.kind !== "KubeadmControlPlane") return object;
      return {
        ...withSpec(object, { replicas: undefined }),
        kind: "KamajiControlPlane",
        apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
      };
    };
    const scales = { ...RESOLVED.kamajiControlPlanes, scalesReplicas: true } as typeof RESOLVED.kamajiControlPlanes;

    expect(wordsIn("healthy", { change })[0]).toBe("none");
    expect(
      scalingsIn("healthy", { change, source: { resolutions: { kamajiControlPlanes: scales } } })[0],
    ).toMatchObject({
      scaling: {
        controlPlane: "other",
        place: { label: CONTROL_PLANE },
        check: { target: { resource: "kamajicontrolplanes", version: "v1alpha2" }, from: null },
      },
    });
  });
});

it("says why an entry has no object, and nothing of one that was found (P4)", () => {
  const found = partsIn("healthy")?.entries[0];

  expect(found?.object.state).toBe("found");
  expect(whyNoObject(found as NonNullable<typeof found>)).toBeUndefined();
});

// What a confirmation that is open rests on, by its entry and not by its row (P4, G2).
describe("the scaling of now of an entry that opened a confirmation", () => {
  const opened = scalingsIn("healthy")[1];
  const nowIn = (...given: Parameters<typeof partsIn>) => partNowOf(opened, scalingsIn(...given));

  it("is that of its entry, and no other, while the entry has the same object", () => {
    const more = ofKind("MachineDeployment", (object) => withSpec(object, { replicas: 7 }));

    expect(opened).toMatchObject({ entry: "MachineDeployment/md-0", scaling: { state: "offered" } });
    const now = scalingsIn("healthy", { change: more });

    expect(partNowOf(opened, now)).toBe(now[1]);
    // Of the same name in the list of the pools.
    expect(wordOf(partNowOf(opened, [{ ...opened, entry: "MachinePool/md-0" }]))).toBe(
      "The topology of its Cluster has no entry for it.",
    );
  });

  it("is off with the words of the button, and still of its object, once the entry or its object is not there", () => {
    const { object } = (opened as Extract<PartScaling, { readonly state: "of-object" }>).scaling;
    const off = (why: string, gone: boolean) => ({
      entry: "MachineDeployment/md-0",
      state: "of-object",
      scaling: { state: "off", object, why, gone },
    });
    const noObject = { change: without("MachineDeployment") };

    expect(partNowOf(opened, [])).toEqual(off("The topology of its Cluster has no entry for it.", false));
    expect(nowIn("healthy", noObject)).toEqual(off("There is no object to scale yet.", false));
    expect(nowIn("healthy", { source: { pending: ["machineDeployments"] } })).toEqual(
      off("Its object is still loading.", false),
    );
    expect(nowIn("healthy", { gone: true })).toEqual(off(CLUSTER_GONE, true));
    expect(nowIn("healthy", { ...noObject, gone: true })).toEqual(off(CLUSTER_GONE, true));
  });

  it("never passes to another object of the entry: its own is not there any more", () => {
    const another = ofKind("MachineDeployment", (object) => withMetadata(object, { name: "another" }));

    expect(wordOf(nowIn("healthy", { change: another }))).toBe("The MachineDeployment is not there any more.");
  });
});
