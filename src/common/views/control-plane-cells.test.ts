import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import {
  at,
  withAddedCondition,
  withCondition,
  withMetadata,
  withoutCondition,
  withoutStatus,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { hostObjects, RESOLVED, sourceOf } from "../../../test/view-sources";
import { controlPlaneRowOf, listedControlPlanesOf, StatusMemo } from "./context";
import {
  clusterCell,
  conditionCell,
  initializedCell,
  kindCell,
  replicasCell,
  replicasSetBy,
  rowCells,
  statusCell,
  summaryTypeOf,
  versionCell,
  versionsOf,
} from "./control-plane-cells";
import { versionRows } from "./replica-sections";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { ControlPlaneRow } from "./context";
import type { ResolvedReference } from "./references";

// The cases of SPEC-0011, "Tests", "Unit", `control-plane-cells.test.ts`: the cells of the list (P2, P8, P9, "The
// list") from the control planes of the fixtures of SPEC-0002, a KubeadmControlPlane or a KamajiControlPlane, with what
// the status model gives them, and from objects made here for the states that no fixture holds.

type Change = (object: KubeObject) => KubeObject;

function rowsOf(objects: readonly KubeObject[], options: SourceOptions = {}): ControlPlaneRow[] {
  const index = sourceOf(hostObjects(objects), options).index();
  const memo = new StatusMemo();

  return listedControlPlanesOf(index).map((listed) => controlPlaneRowOf(index, listed, CAPTURE, memo));
}

function isControlPlane(object: KubeObject): boolean {
  return object.kind === "KubeadmControlPlane" || object.kind === "KamajiControlPlane";
}

// A change of the control plane of a set, or of its Cluster.
function changing(change: Change, which: (object: KubeObject) => boolean = isControlPlane): Change {
  return (object) => (which(object) ? change(object) : object);
}

function changingCluster(change: Change): Change {
  return changing(change, (object) => object.kind === "Cluster");
}

// The one control plane of a set.
function rowOf(state: string, change: Change = (object) => object, options: SourceOptions = {}): ControlPlaneRow {
  const [row] = rowsOf(fixtureSet(state).map(change), options);

  if (row === undefined) throw new Error(`no control plane in ${state}`);
  return row;
}

// The labels of an object without one of them.
function withoutLabel(object: KubeObject, key: string): KubeObject {
  const labels = Object.entries(object.metadata.labels ?? {}).filter(([label]) => label !== key);

  return withMetadata(object, { labels: Object.fromEntries(labels) });
}

const LABEL = "cluster.x-k8s.io/cluster-name";
const OWNED = "topology.cluster.x-k8s.io/owned";
const GROUP = "controlplane.cluster.x-k8s.io";
const NOT_FOUND = "No Cluster that the view read in the namespace freelens-capi-healthy names this control plane.";
const LAST = "\uffff";

// A Cluster that names another control plane.
const namingAnother = changingCluster((cluster) =>
  withSpec(cluster, { controlPlaneRef: { apiGroup: GROUP, kind: "KubeadmControlPlane", name: "another" } }),
);

// The definition of the KamajiControlPlane at the contract `v1beta1`, which no capture holds (P8).
const AT_V1BETA1: SourceOptions = {
  resolutions: { kamajiControlPlanes: { ...RESOLVED.kamajiControlPlanes, contract: "v1beta1" } as ResolvedReference },
};

// What the list shows of a control plane, its cells in the order of the columns: the name, the Cluster, the kind, the
// replicas with who sets them, the version, Initialized, the activities, the health with the word stale and the types
// of its issues, and the Status.
function lineOf(row: ControlPlaneRow): string {
  const { cluster, kind, replicas, version, initialized, activity, condition, status } = rowCells(row);

  return [
    row.object.metadata.name,
    cluster.text,
    kind.text,
    [replicas.text, replicas.setBy].filter((words) => words !== undefined).join(", "),
    version.text,
    initialized.text,
    activity.marks.map(({ word, state }) => (state === undefined ? word : `${word} ${state}`)).join(", "),
    [condition.mark?.word ?? "N/A", ...(condition.stale.length > 0 ? ["stale"] : []), ...condition.issues].join(", "),
    status.text,
  ].join(" | ");
}

// The control planes of each set, one line for each, checked against the objects of the set: the columns of the domain
// against the fields of the control plane and of its Cluster, those of state against its conditions and against the
// marks of its node in the tree (`integration/__tests__/tree-expectations.ts`).
const LINES: Readonly<Record<string, readonly string[]>> = {
  "bootstrap-content": [
    "freelens-capi-bootstrap-content-control-plane | freelens-capi-bootstrap-content | KubeadmControlPlane | 1/1 | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "control-plane-external-etcd": [
    "freelens-capi-control-plane-external-etcd-v6d2s | freelens-capi-control-plane-external-etcd | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "control-plane-remediating": [
    "freelens-capi-control-plane-remediating-r8m2q | freelens-capi-control-plane-remediating | KubeadmControlPlane | 2/3, set by the topology of its Cluster | v1.37.0 | Yes | Provisioning, Rolling out, Remediating | Degraded, EtcdClusterHealthy, ControlPlaneComponentsHealthy, MachinesReady | 2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
  ],
  "control-plane-single": [
    "freelens-capi-control-plane-single-k4n7w | freelens-capi-control-plane-single | KubeadmControlPlane | 0/1, set by the topology of its Cluster | v1.37.0 | Yes | Provisioning, Remediating Blocked | Degraded, MachinesReady | Available",
  ],
  deleting: [
    "freelens-capi-deleting-4kcdh | freelens-capi-deleting | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "health-check-states": [
    "freelens-capi-health-check-states-control-plane | freelens-capi-health-check-states | KubeadmControlPlane | 1/1 | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  healthy: [
    "freelens-capi-healthy-d2lgq | freelens-capi-healthy | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "ip-addresses": [
    "freelens-capi-ip-addresses-control-plane | freelens-capi-ip-addresses | KubeadmControlPlane | 1/1 | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "kamaji-deleting": [
    "freelens-capi-kamaji-deleting | freelens-capi-kamaji-deleting | KamajiControlPlane | 1/1 | v1.36.4 | Yes | Deleting | N/A, stale | Available",
  ],
  "kamaji-healthy": [
    "freelens-capi-kamaji-healthy | freelens-capi-kamaji-healthy | KamajiControlPlane | 1/1 | v1.36.4 | Yes | Unknown | Healthy | Available",
  ],
  "kamaji-not-ready": [
    "freelens-capi-kamaji-not-ready | freelens-capi-kamaji-not-ready | KamajiControlPlane | 0/1 | v1.36.4 | Yes | Unknown | Unhealthy, stale, KamajiControlPlaneIsReady | NotAvailable",
  ],
  "kamaji-paused": [
    "freelens-capi-kamaji-paused | freelens-capi-kamaji-paused | KamajiControlPlane | 1/1 | v1.36.4 | Yes | Paused, Unknown | Healthy, stale | Available",
  ],
  "kamaji-provisioning": [
    "freelens-capi-kamaji-provisioning | freelens-capi-kamaji-provisioning | KamajiControlPlane | N/A/1 | v1.36.4 | No | Provisioning, Unknown | Unknown, TenantControlPlaneAddressReady | N/A",
  ],
  "kamaji-scaling": [
    "freelens-capi-kamaji-scaling | freelens-capi-kamaji-scaling | KamajiControlPlane | 1/3 | v1.36.4 | Yes | Unknown | Unhealthy, KamajiControlPlaneIsReady | NotAvailable",
  ],
  "kamaji-sleeping": [
    "freelens-capi-kamaji-sleeping | freelens-capi-kamaji-sleeping | KamajiControlPlane | 0/0 | v1.36.4 | Yes | Unknown | Unhealthy, stale, KamajiControlPlaneIsReady | NotAvailable",
  ],
  "kamaji-upgrading": [
    "freelens-capi-kamaji-upgrading | freelens-capi-kamaji-upgrading | KamajiControlPlane | 1/1 | wanted v1.37.0, reported v1.36.4 | Yes | Upgrading, Unknown | Healthy | Available",
  ],
  "kamaji-version-refused": [
    "freelens-capi-kamaji-version-refused | freelens-capi-kamaji-version-refused | KamajiControlPlane | 1/1 | wanted v1.38.0, reported v1.36.4 | Yes | Upgrading, Unknown | Degraded, stale, TenantControlPlaneCreated | Available",
  ],
  "machine-pool-states": [
    "freelens-capi-pool-states-ft5nz | freelens-capi-pool-states | KubeadmControlPlane | 0/1, set by the topology of its Cluster | v1.37.0 | Yes | Provisioning | Degraded, MachinesReady | Available",
  ],
  "machine-pool-without-machines": [
    "freelens-capi-pool-without-machines-ft5nz | freelens-capi-pool-without-machines | KubeadmControlPlane | 0/1, set by the topology of its Cluster | v1.37.0 | Yes | Provisioning | Degraded, MachinesReady | Available",
  ],
  "machine-pools": [
    "freelens-capi-machine-pools-ft5nz | freelens-capi-machine-pools | KubeadmControlPlane | 0/1, set by the topology of its Cluster | v1.37.0 | Yes | Provisioning | Degraded, MachinesReady | Available",
  ],
  "machine-states": [
    "freelens-capi-machine-states-x7k2p | freelens-capi-machine-states | KubeadmControlPlane | 2/3, set by the topology of its Cluster | v1.37.0 | Yes | Rolling out, Scaling up | Healthy | Available",
  ],
  "machine-without-node": [
    "freelens-capi-without-node-glvg7 | freelens-capi-without-node | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "no-status": [
    "freelens-capi-no-status-control-plane | freelens-capi-no-status | KubeadmControlPlane | N/A/1 | v1.37.0 | Unknown | Unknown | Unknown | N/A",
  ],
  paused: [
    "freelens-capi-paused-q6kg9 | freelens-capi-paused | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Paused | Healthy, stale | Available",
  ],
  provisioning: [
    "freelens-capi-provisioning-5cqww | freelens-capi-provisioning | KubeadmControlPlane | 0/1, set by the topology of its Cluster | v1.37.0 | No | Provisioning | Unhealthy, Initialized, MachinesReady | Control plane not yet initialized",
  ],
  remediation: [
    "freelens-capi-remediation-glx8b | freelens-capi-remediation | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "rolling-out": [
    "freelens-capi-rolling-out-hsfpd | freelens-capi-rolling-out | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "rollout-states": [
    "freelens-capi-rollout-states-control-plane | freelens-capi-rollout-states | KubeadmControlPlane | 1/1 | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "scaling-down": [
    "freelens-capi-scaling-down-z8tnq | freelens-capi-scaling-down | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "scaling-up": [
    "freelens-capi-scaling-up-dzqt7 | freelens-capi-scaling-up | KubeadmControlPlane | 1/3, set by the topology of its Cluster | v1.37.0 | Yes | Provisioning, Scaling up | Degraded, EtcdClusterHealthy, MachinesReady | 1 of 2 Machines has healthy control plane components, at least 1 required",
  ],
  "scaling-up-held": [
    "freelens-capi-scaling-up-held-jr7rd | freelens-capi-scaling-up-held | KubeadmControlPlane | 1/1, set by the topology of its Cluster | wanted v1.37.0, reported v1.36.4, v1.37.0 | Yes | Provisioning, Upgrading, Rolling out, Scaling down | Degraded, MachinesReady | 1 of 2 Machines has healthy control plane components, at least 1 required",
  ],
  "topology-deferred": [
    "freelens-capi-topology-deferred-n4wzk | freelens-capi-topology-deferred | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "topology-failed": [
    "freelens-capi-topology-failed-tlqr9 | freelens-capi-topology-failed | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "topology-hook-blocked": [
    "freelens-capi-topology-hook-blocked-tgp7l | freelens-capi-topology-hook-blocked | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.36.4 | Yes | Idle | Healthy | Available",
  ],
  "topology-pending": [
    "freelens-capi-topology-pending-w9tbc | freelens-capi-topology-pending | KubeadmControlPlane | 1/1, set by the topology of its Cluster | wanted v1.37.0, reported v1.36.4, v1.37.0 | Yes | Provisioning, Upgrading, Rolling out, Scaling down | Degraded, MachinesReady | 1 of 2 Machines has healthy control plane components, at least 1 required",
  ],
  "topology-shared-class": [
    "freelens-capi-topology-shared-class-b6njv | freelens-capi-topology-shared-class | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
  "topology-states": [
    "freelens-capi-topology-states-7wq2k | freelens-capi-topology-states | KubeadmControlPlane | 1/1, set by the topology of its Cluster | v1.36.4 | Yes | Idle | Healthy | Available",
  ],
  upgrading: [
    "freelens-capi-upgrading-52g8b | freelens-capi-upgrading | KubeadmControlPlane | 1/1, set by the topology of its Cluster | wanted v1.37.0, reported v1.36.4, v1.37.0 | Yes | Provisioning, Upgrading, Rolling out, Scaling down | Degraded, MachinesReady | 1 of 2 Machines has healthy control plane components, at least 1 required",
  ],
  "without-topology": [
    "freelens-capi-without-topology-control-plane | freelens-capi-without-topology | KubeadmControlPlane | 1/1 | v1.37.0 | Yes | Idle | Healthy | Available",
  ],
};

// The control planes that a set must give the list (P1), told from its files alone: its KubeadmControlPlanes, and the
// objects that a Cluster of the set names as its control plane.
function controlPlanesOf(objects: readonly KubeObject[]): string[] {
  const named = objects.flatMap((object) => {
    const reference = (object as { spec?: { controlPlaneRef?: { kind: string; name: string } } }).spec?.controlPlaneRef;

    return object.kind === "Cluster" && reference !== undefined ? [`${reference.kind}/${reference.name}`] : [];
  });

  return objects
    .filter(
      (object) => object.kind === "KubeadmControlPlane" || named.includes(`${object.kind}/${object.metadata.name}`),
    )
    .map((object) => object.metadata.name);
}

describe("the rows of the list of the control planes, for every set of the fixtures (SPEC-0011, The list)", () => {
  it.each(STATES)("shows the control planes of %s", (state) => {
    const objects = fixtureSet(state);
    const names = controlPlanesOf(objects);
    const rows = rowsOf(objects);
    const lines = rows.map(lineOf);

    expect(rows.map((row) => row.object.metadata.name)).toEqual(names);
    if (names.length > 0 && LINES[state] === undefined) {
      throw new Error(
        `LINES has no line for the control planes of the set ${state}. Check each cell against the objects of the set, and write:\n${JSON.stringify({ [state]: lines }, undefined, 2)}`,
      );
    }
    expect(lines).toEqual(LINES[state] ?? []);
  });

  it("holds lines for the sets of the fixtures alone", () => {
    expect(Object.keys(LINES).filter((state) => !STATES.includes(state))).toEqual([]);
  });

  it("shows, in the Status of every control plane that has a health, the condition on which the model rests it", () => {
    const withNone = STATES.filter((state) => {
      const rows = rowsOf(fixtureSet(state));

      for (const row of rows) {
        const { health } = row.status;

        if (health.health === "none") continue;
        expect(health.restsOn, `${state}, ${row.object.metadata.name}`).toMatchObject({
          form: "condition",
          type: summaryTypeOf(row),
        });
      }
      return rows.some(({ status }) => status.health.health === "none");
    });

    // The sets with a control plane to which the model gives no health, since it is deleting.
    expect(withNone).toEqual(["kamaji-deleting"]);
  });
});

describe("the Cluster of a control plane (P2)", () => {
  it("is a link to the Cluster that names it, with no more to say", () => {
    expect(clusterCell(rowOf("healthy"))).toEqual({
      text: "freelens-capi-healthy",
      link: true,
      tooltip: [],
      sort: ["freelens-capi-healthy", "freelens-capi-healthy-d2lgq"],
    });
  });

  it("is the name of its label as text when no Cluster read names it, with both sentences, and sorts last", () => {
    expect(clusterCell(rowOf("healthy", namingAnother))).toEqual({
      text: "freelens-capi-healthy",
      link: false,
      tooltip: [NOT_FOUND, "The name freelens-capi-healthy is that of its label cluster.x-k8s.io/cluster-name."],
      sort: [LAST, "freelens-capi-healthy-d2lgq"],
    });
  });

  it("is N/A with the first sentence when no Cluster read names it and it has no label, or an empty one", () => {
    const expected = { text: "N/A", link: false, tooltip: [NOT_FOUND], sort: [LAST, "freelens-capi-healthy-d2lgq"] };
    const unlabelled = changing((object) => withoutLabel(object, LABEL));
    const empty = changing((object) => withMetadata(object, { labels: { ...object.metadata.labels, [LABEL]: "" } }));

    expect(clusterCell(rowOf("healthy", (object) => namingAnother(unlabelled(object))))).toEqual(expected);
    expect(clusterCell(rowOf("healthy", (object) => namingAnother(empty(object))))).toEqual(expected);
  });

  it("is the first by name of the Clusters that name it, with the names of the others", () => {
    const objects = fixtureSet("healthy");
    const others = ["z-last", "a-first"].flatMap((name) =>
      objects.filter((object) => object.kind === "Cluster").map((cluster) => withMetadata(cluster, { name })),
    );
    const [row, ...more] = rowsOf([...objects, ...others]);

    expect(more).toEqual([]);
    expect(clusterCell(row)).toEqual({
      text: "a-first",
      link: true,
      tooltip: ["Other Clusters name this control plane too: freelens-capi-healthy, z-last."],
      sort: ["a-first", "freelens-capi-healthy-d2lgq"],
    });
  });

  it.each([
    ["load", { pending: ["clusters"] }, "The Clusters of this namespace are still loading."],
    [
      "are held back",
      { failures: { clusters: [{ refused: true, message: "clusters.cluster.x-k8s.io is forbidden" }] } },
      "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
    ],
  ] as const)(
    "is the name of its label as text while the Clusters %s, with why, never that none names it",
    (_, options, why) => {
      expect(clusterCell(rowOf("healthy", undefined, options))).toEqual({
        text: "freelens-capi-healthy",
        link: false,
        tooltip: [why, "The name freelens-capi-healthy is that of its label cluster.x-k8s.io/cluster-name."],
        sort: [LAST, "freelens-capi-healthy-d2lgq"],
      });
    },
  );

  it("says that the Clusters of its namespace are not read, for a view that did not read them", () => {
    const row: ControlPlaneRow = { ...rowOf("healthy"), cluster: { state: "not-read", label: undefined } };

    expect(clusterCell(row)).toMatchObject({
      text: "N/A",
      link: false,
      tooltip: [
        "The Clusters of the namespace freelens-capi-healthy are not read: it is not selected in the namespace filter.",
      ],
    });
  });
});

describe("the Kind of a control plane (P8)", () => {
  it("is the kind as written, with its group in the tooltip", () => {
    expect(kindCell(rowOf("healthy"))).toEqual({
      text: "KubeadmControlPlane",
      tooltip: ["KubeadmControlPlane of controlplane.cluster.x-k8s.io"],
      externallyManaged: false,
      sort: ["KubeadmControlPlane", "freelens-capi-healthy-d2lgq"],
    });
  });

  it("says that a control plane is externally managed while it reports so, and only for true", () => {
    const reporting = (value: unknown) =>
      kindCell(
        rowOf(
          "kamaji-healthy",
          changing((object) => withStatus(object, { externalManagedControlPlane: value })),
        ),
      );

    expect(kindCell(rowOf("kamaji-healthy"))).toEqual({
      text: "KamajiControlPlane",
      tooltip: [
        "KamajiControlPlane of controlplane.cluster.x-k8s.io",
        "externally managed: its instances are no Nodes of the workload cluster",
      ],
      externallyManaged: true,
      sort: ["KamajiControlPlane", "freelens-capi-kamaji-healthy"],
    });
    for (const value of [false, undefined, "true"]) {
      expect(reporting(value)).toMatchObject({
        externallyManaged: false,
        tooltip: ["KamajiControlPlane of controlplane.cluster.x-k8s.io"],
      });
    }
  });
});

describe("the Replicas of a control plane (P8; SPEC-0028, P10)", () => {
  it("are the available of the desired, with every counter in Machines for a KubeadmControlPlane", () => {
    expect(replicasCell(rowOf("machine-states"))).toEqual({
      text: "2/3",
      tooltip: [
        "Desired: 3 Machines, set by the topology of its Cluster",
        "Current: 2 Machines",
        "Ready: 2 Machines",
        "Available: 2 Machines",
        "Up to date: 0 Machines",
      ],
      setBy: "set by the topology of its Cluster",
      setByPending: false,
      sort: [2, 3],
    });
  });

  it("count replicas for a control plane of another provider, and Machines for one with a machineTemplate", () => {
    const templated = changing((object) => withSpec(object, { machineTemplate: {} }));

    expect(replicasCell(rowOf("kamaji-scaling"))).toEqual({
      text: "1/3",
      tooltip: [
        "Desired: 3 replicas",
        "Current: 1 replica",
        "Ready: 1 replica",
        "Available: 1 replica",
        "Up to date: 1 replica",
      ],
      setBy: undefined,
      setByPending: false,
      sort: [1, 3],
    });
    expect(replicasCell(rowOf("kamaji-scaling", templated)).tooltip.slice(0, 2)).toEqual([
      "Desired: 3 Machines",
      "Current: 1 Machine",
    ]);
  });

  it("show N/A in the place of a number that is not written, and sort it last", () => {
    expect(replicasCell(rowOf("kamaji-provisioning"))).toMatchObject({
      text: "N/A/1",
      tooltip: [
        "Desired: 1 replica",
        "Current: N/A, not written yet",
        "Ready: N/A, not written yet",
        "Available: N/A, not written yet",
        "Up to date: N/A, not written yet",
      ],
      sort: [Number.POSITIVE_INFINITY, 1],
    });
  });

  it("are N/A alone for a kind that keeps none, and not written yet for a KubeadmControlPlane, which keeps them", () => {
    const unset = changing((object) => withSpec(object, { replicas: undefined }));

    expect(replicasCell(rowOf("kamaji-provisioning", unset))).toEqual({
      text: "N/A",
      tooltip: ["a kind that keeps no replicas"],
      setBy: undefined,
      setByPending: false,
      sort: [Number.POSITIVE_INFINITY, Number.POSITIVE_INFINITY],
    });
    // A scale in its definition says that its kind keeps them too (SPEC-0018, P1).
    expect(replicasCell({ ...rowOf("kamaji-provisioning", unset), scalesReplicas: true })).toMatchObject({
      text: "N/A",
      tooltip: expect.arrayContaining(["Desired: N/A, not written yet"]),
    });
    // One counter, or the desired alone, is enough for a kind that keeps them.
    expect(replicasCell(rowOf("kamaji-healthy", unset)).text).toBe("1/N/A");
    expect(replicasCell(rowOf("no-status", unset))).toMatchObject({
      text: "N/A",
      tooltip: [
        "Desired: N/A, not written yet",
        "Current: N/A, not written yet",
        "Ready: N/A, not written yet",
        "Available: N/A, not written yet",
        "Up to date: N/A, not written yet",
      ],
    });
  });

  it("come from the fields of the contract v1beta1 for a control plane read at it", () => {
    const old = changing((object) => ({
      ...withSpec(object, { replicas: 3 }),
      status: { replicas: 3, readyReplicas: 2, updatedReplicas: 1, unavailableReplicas: 1, availableReplicas: 9 },
    }));

    expect(replicasCell(rowOf("kamaji-healthy", old, AT_V1BETA1))).toMatchObject({
      text: "2/3",
      tooltip: [
        "Desired: 3 replicas",
        "Current: 3 replicas",
        "Ready: 2 replicas",
        "Available: 2 replicas, the desired less 1 unavailable",
        "Up to date: 1 replica",
      ],
      sort: [2, 3],
    });
  });
});

describe("who sets the replicas of a control plane (P8; SPEC-0009, P8)", () => {
  const topology = (change: (topology: Record<string, unknown>) => unknown) =>
    changingCluster((cluster) =>
      withSpec(cluster, {
        topology: change((cluster as { spec?: { topology?: Record<string, unknown> } }).spec?.topology ?? {}),
      }),
    );
  const answerOf = (row: ControlPlaneRow) => {
    const { setBy, setByPending, tooltip } = replicasCell(row);

    return { setBy, setByPending, lines: tooltip.slice(0, 2) };
  };

  it("is said for a control plane that a topology owns alone", () => {
    const disowned = changing((object) => withoutLabel(object, OWNED));

    expect(answerOf(rowOf("healthy", disowned))).toEqual({
      setBy: undefined,
      setByPending: false,
      lines: ["Desired: 1 Machine", "Current: 1 Machine"],
    });
  });

  it("is the topology while it holds a number, zero included, and not the topology while it holds none", () => {
    const set = (replicas: unknown) =>
      rowOf(
        "healthy",
        topology((all) => ({ ...all, controlPlane: { replicas } })),
      );

    for (const replicas of [3, 0]) {
      expect(answerOf(set(replicas))).toEqual({
        setBy: "set by the topology of its Cluster",
        setByPending: false,
        lines: ["Desired: 1 Machine, set by the topology of its Cluster", "Current: 1 Machine"],
      });
    }
    for (const row of [
      set(undefined),
      set(null),
      rowOf(
        "healthy",
        topology(({ controlPlane: _, ...rest }) => rest),
      ),
    ]) {
      expect(answerOf(row)).toEqual({
        setBy: "not set by the topology",
        setByPending: false,
        lines: ["Desired: 1 Machine, not set by the topology", "Current: 1 Machine"],
      });
    }
  });

  // SPEC-0018, P9.
  it("holds the number that the topology asks for, only while the control plane has another", () => {
    const asks = (replicas: unknown) =>
      replicasSetBy(
        rowOf(
          "healthy",
          topology((all) => ({ ...all, controlPlane: { replicas } })),
        ),
      ).answers[0];
    const SET = "set by the topology of its Cluster";

    expect(asks(3)).toStrictEqual({ text: SET, tooltip: [], target: "cluster", asks: 3 });
    expect(asks(1)).toStrictEqual({ text: SET, tooltip: [], target: "cluster" });
    expect(asks(undefined)).not.toHaveProperty("asks");
    for (const state of STATES) {
      for (const row of rowsOf(fixtureSet(state))) {
        for (const answer of replicasSetBy(row).answers) expect(answer, state).not.toHaveProperty("asks");
      }
    }
  });

  it("is no topology found when its Cluster has none", () => {
    expect(
      answerOf(
        rowOf(
          "healthy",
          topology(() => undefined),
        ),
      ),
    ).toEqual({
      setBy: "no topology found",
      setByPending: false,
      lines: ["Desired: 1 Machine, no topology found", "Current: 1 Machine"],
    });
  });

  it("is Not read, with why, when the view read no Cluster of it", () => {
    const failures = { clusters: [{ refused: true, message: "clusters.cluster.x-k8s.io is forbidden" }] };

    expect(answerOf(rowOf("healthy", undefined, { failures }))).toEqual({
      setBy: "Not read.",
      setByPending: false,
      lines: [
        "Desired: 1 Machine, Not read.",
        "The Clusters of this namespace could not be read, and are held back until a load of them ends well.",
      ],
    });
    expect(answerOf(rowOf("healthy", namingAnother))).toEqual({
      setBy: "Not read.",
      setByPending: false,
      lines: ["Desired: 1 Machine, Not read.", NOT_FOUND],
    });
  });

  it("is no answer yet while the Clusters load, never Not read", () => {
    expect(answerOf(rowOf("healthy", undefined, { pending: ["clusters"] }))).toEqual({
      setBy: undefined,
      setByPending: true,
      lines: ["Desired: 1 Machine", "Current: 1 Machine"],
    });
  });
});

describe("the Version of a control plane (P8; SPEC-0010, P5; SPEC-0028, P11)", () => {
  const versions = (...entries: readonly { version: string; replicas?: number }[]) =>
    changing((object) => withStatus(object, { versions: entries }));

  it("is the version wanted alone while the versions reported hold no other", () => {
    expect(versionCell(rowOf("machine-states"))).toEqual({
      text: "v1.37.0",
      wanted: "v1.37.0",
      reported: ["v1.37.0"],
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 2 Machines"],
    });
  });

  it("is both while they hold another, in the order written, with the count of each in the word of the counters", () => {
    const written = versions({ version: "v1.37.0", replicas: 1 }, { version: "v1.36.4", replicas: 2 });

    expect(versionCell(rowOf("upgrading"))).toEqual({
      text: "wanted v1.37.0, reported v1.36.4, v1.37.0",
      wanted: "v1.37.0",
      reported: ["v1.36.4", "v1.37.0"],
      tooltip: ["Wanted: v1.37.0", "Reported: v1.36.4: 1 Machine, v1.37.0: 1 Machine"],
    });
    expect(versionCell(rowOf("upgrading", written)).text).toBe("wanted v1.37.0, reported v1.37.0, v1.36.4");
    expect(versionCell(rowOf("kamaji-healthy", written))).toMatchObject({
      text: "wanted v1.36.4, reported v1.37.0, v1.36.4",
      tooltip: ["Wanted: v1.36.4", "Reported: v1.37.0: 1 replica, v1.36.4: 2 replicas"],
    });
  });

  it("takes status.version, labelled deprecated, of a control plane that writes no status.versions", () => {
    expect(versionCell(rowOf("kamaji-upgrading"))).toEqual({
      text: "wanted v1.37.0, reported v1.36.4",
      wanted: "v1.37.0",
      reported: ["v1.36.4"],
      tooltip: ["Wanted: v1.37.0", "Reported (deprecated): v1.36.4"],
    });
    expect(versionCell(rowOf("kamaji-healthy"))).toMatchObject({
      text: "v1.36.4",
      tooltip: ["Wanted: v1.36.4", "Reported (deprecated): v1.36.4"],
    });
    // The same with an empty list, and never beside a list that holds a version.
    expect(versionCell(rowOf("kamaji-upgrading", versions())).tooltip[1]).toBe("Reported (deprecated): v1.36.4");
    expect(versionCell(rowOf("kamaji-upgrading", versions({ version: "v1.37.0" })))).toMatchObject({
      text: "v1.37.0",
      tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0"],
    });
  });

  it("is N/A with not set when no version is wanted, and says so when none is reported", () => {
    const unset = changing((object) => withSpec(object, { version: undefined }));

    expect(versionCell(rowOf("no-status", unset))).toEqual({
      text: "N/A",
      wanted: undefined,
      reported: [],
      tooltip: ["Wanted: not set", "Reported: N/A, not written yet"],
    });
    // An empty status.version, as the KamajiControlPlane of kamaji-provisioning writes it, is none.
    expect(versionCell(rowOf("kamaji-provisioning")).tooltip).toEqual([
      "Wanted: v1.36.4",
      "Reported: N/A, not written yet",
    ]);
  });

  it("says why none is reported by the current count, in the word of the counters", () => {
    const none = (replicas: number) =>
      changing((object) => withStatus(object, { replicas, versions: undefined, version: undefined }));

    expect(versionCell(rowOf("machine-states", none(0))).tooltip[1]).toBe(
      "Reported: N/A, no Machine reports a version",
    );
    expect(versionCell(rowOf("machine-states", none(2))).tooltip[1]).toBe(
      "Reported: N/A, status.versions is not written",
    );
    expect(versionCell(rowOf("kamaji-healthy", none(0))).tooltip[1]).toBe(
      "Reported: N/A, no replica reports a version",
    );
  });
});

// The row Desired and the rows of the versions of the details take these two (SPEC-0011, "The details", 4, 8), so that
// they never differ from the cells of the list.
describe("what the details take of the cells, for every set of the fixtures (P8)", () => {
  it.each(Object.keys(LINES))("is, for %s, who sets the replicas and the versions of its cells", (state) => {
    for (const row of rowsOf(fixtureSet(state))) {
      const cell = versionCell(row);
      const { wanted, reported } = versionRows(versionsOf(row));
      const setBy = replicasSetBy(row);

      // A control plane of another provider that keeps no replicas has no words of who sets them in its cell.
      if (replicasCell(row).text !== "N/A") {
        expect([setBy.text, setBy.pending]).toEqual([replicasCell(row).setBy, replicasCell(row).setByPending]);
      }
      expect(setBy.bounds).toBeUndefined();
      expect(wanted.text).toBe(cell.wanted ?? "N/A");
      expect(reported.map(({ text }) => text.split(": ")[0])).toEqual(cell.reported);
      expect(reported.some((entry) => entry.deprecated === true)).toBe(cell.tooltip[1].includes("(deprecated)"));
    }
  });

  it("leaves an empty status.version out, and waits for the Clusters that would tell who sets the replicas", () => {
    expect(versionsOf(rowOf("kamaji-provisioning"))).not.toHaveProperty("deprecated");
    expect(versionsOf(rowOf("kamaji-healthy"))).toMatchObject({ word: "replicas", deprecated: "v1.36.4" });
    expect(replicasSetBy(rowOf("healthy", undefined, { pending: ["clusters"] }))).toMatchObject({
      answers: [],
      pending: true,
    });
  });
});

describe("Initialized of a control plane (P8; SPEC-0004, P27)", () => {
  const YES = { text: "Yes", tooltip: "Initialized: Yes", sort: 2 };
  const NO = { text: "No", tooltip: "Initialized: No", sort: 0 };

  it("is Yes while the field is true, and No on an object with a status where it is false or unset", () => {
    const saying = (initialization: unknown) =>
      initializedCell(
        rowOf(
          "healthy",
          changing((object) => withStatus(object, { initialization })),
        ),
      );

    expect(initializedCell(rowOf("healthy"))).toEqual(YES);
    expect(initializedCell(rowOf("provisioning"))).toEqual(NO);
    expect(saying({ controlPlaneInitialized: false })).toEqual(NO);
    expect(saying(undefined)).toEqual(NO);
  });

  it("is Unknown on an object with no status yet, and says so", () => {
    expect(initializedCell(rowOf("no-status"))).toEqual({
      text: "Unknown",
      tooltip: "Initialized: Unknown, no status yet",
      sort: 1,
    });
  });

  it("reads status.initialized at the contract v1beta1, never No where that field is true", () => {
    const old = (initialized: unknown) =>
      initializedCell(
        rowOf(
          "kamaji-healthy",
          changing((object) => withStatus(object, { initialized, initialization: undefined })),
          AT_V1BETA1,
        ),
      );

    expect(old(true)).toEqual(YES);
    expect(old(false)).toEqual(NO);
    // At its own contract the field of the other says nothing.
    expect(
      initializedCell(
        rowOf(
          "kamaji-healthy",
          changing((object) => withStatus(object, { initialized: true, initialization: undefined })),
        ),
      ),
    ).toEqual(NO);
  });
});

describe("the Condition of a control plane (The list, Condition; SPEC-0004, P12)", () => {
  const deletingWith = (changes: Record<string, unknown>) =>
    conditionCell(
      rowOf(
        "healthy",
        changing((object) => withCondition(withMetadata(object, { deletionTimestamp: at(-30) }), "Deleting", changes)),
      ),
    );

  it("is the health in its tone, with the types of its issues in the tooltip, as written", () => {
    expect(conditionCell(rowOf("control-plane-remediating"))).toMatchObject({
      mark: { word: "Degraded" },
      none: undefined,
      tooltip: ["Issues: EtcdClusterHealthy, ControlPlaneComponentsHealthy, MachinesReady"],
      issues: ["EtcdClusterHealthy", "ControlPlaneComponentsHealthy", "MachinesReady"],
    });
  });

  it("has nothing in the tooltip for a health that nothing weighs on", () => {
    expect(conditionCell(rowOf("healthy"))).toMatchObject({
      mark: { word: "Healthy", tone: "ok" },
      tooltip: [],
      issues: [],
    });
  });

  it("is N/A for a deleting one, with the reason of its Deleting and the first line of its message", () => {
    expect(
      deletingWith({
        status: "True",
        reason: "WaitingForWorkersDeletion",
        message: "Waiting for worker Machines and MachinePools to be deleted:\n* worker Machines: a-worker",
      }),
    ).toMatchObject({
      mark: undefined,
      none: "deleting",
      tooltip: [
        "No health: the KubeadmControlPlane is deleting",
        "WaitingForWorkersDeletion",
        "Waiting for worker Machines and MachinePools to be deleted:",
      ],
      issues: [],
    });
    expect(deletingWith({ status: "True", reason: "WaitingForMachineDeletion", message: "" }).tooltip).toEqual([
      "No health: the KubeadmControlPlane is deleting",
      "WaitingForMachineDeletion",
    ]);
  });

  it("leaves out a Deleting that is still False, written before the deletion, and one that is not written", () => {
    expect(deletingWith({ status: "False", reason: "NotDeleting", message: "" }).tooltip).toEqual([
      "No health: the KubeadmControlPlane is deleting",
    ]);
    expect(conditionCell(rowOf("kamaji-deleting")).tooltip).toEqual(["No health: the KamajiControlPlane is deleting"]);
  });
});

describe("the Status of a control plane (The list, Status; SPEC-0004, P11)", () => {
  it("is the first line of the message of Available, with every line for the tooltip", () => {
    expect(statusCell(rowOf("control-plane-remediating"))).toEqual({
      text: "2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
      lines: [
        {
          indentation: 0,
          text: "* 2 of 3 etcd members are healthy, at least 2 healthy member required for etcd quorum",
        },
        { indentation: 0, text: "* 2 of 3 Machines have healthy control plane components, at least 1 required" },
      ],
      reported: true,
      none: undefined,
    });
  });

  it("is the reason of Available when its message is empty", () => {
    expect(statusCell(rowOf("control-plane-single"))).toEqual({
      text: "Available",
      lines: [],
      reported: true,
      none: undefined,
    });
  });

  it("is that of Ready for a control plane of another provider that writes no Available, and for no other", () => {
    const ready = changing((object) =>
      withAddedCondition(withoutCondition(object, "Available"), {
        type: "Ready",
        status: "False",
        reason: "NotReady",
        message: "Waiting for the tenant",
        lastTransitionTime: at(-60),
      }),
    );
    const both = changing((object) =>
      withAddedCondition(object, {
        type: "Ready",
        status: "False",
        reason: "NotReady",
        message: "Waiting for the tenant",
        lastTransitionTime: at(-60),
      }),
    );
    const row = rowOf("kamaji-healthy", ready);

    expect(statusCell(row)).toMatchObject({ text: "Waiting for the tenant", reported: true });
    expect(row.status.health).toMatchObject({ health: "Unhealthy", restsOn: { type: "Ready" } });
    expect(statusCell(rowOf("kamaji-healthy", both)).text).toBe("Available");
    expect(statusCell(rowOf("healthy", ready))).toEqual({
      text: "N/A",
      lines: [],
      reported: false,
      none: "not written yet",
    });
  });

  it("is that it is ready by its contract, with the field, for one of another provider that writes neither", () => {
    const writing = (initialized: boolean) =>
      changing((object) => ({
        ...object,
        status: { ...object.status, conditions: [], initialization: { controlPlaneInitialized: initialized } },
      }));
    const row = rowOf("kamaji-healthy", writing(true));

    expect(statusCell(row)).toEqual({
      text: "Ready by its contract",
      lines: [
        { indentation: 0, text: "status.initialization.controlPlaneInitialized: true" },
        { indentation: 0, text: "It writes no condition that sums it up." },
      ],
      reported: true,
      none: undefined,
    });
    expect(conditionCell(row).mark).toMatchObject({ word: "Healthy" });
    expect(statusCell(rowOf("kamaji-healthy", writing(false)))).toMatchObject({ text: "N/A", none: "not written yet" });
  });

  it("is N/A with not written yet while the control plane writes none", () => {
    for (const state of ["no-status", "kamaji-provisioning"]) {
      expect(statusCell(rowOf(state))).toMatchObject({ text: "N/A", none: "not written yet" });
    }
  });
});

describe("the Activity of a control plane (The list, Activity)", () => {
  it("is the marks of the model, with why the one of another provider is Unknown", () => {
    const { activity } = rowCells(rowOf("kamaji-healthy"));

    expect(activity.marks).toEqual([
      {
        word: "Unknown",
        tone: "vague",
        why: "This control plane has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.",
      },
    ]);
  });
});

describe("the sorts of the list (The list, Sorts by; P9)", () => {
  type Sort = string | number | readonly (string | number)[];

  // The order of the layout of the host for the value that a sorting callback returns: a value, or an array compared
  // item by item.
  const compare = (one: Sort, other: Sort): number => {
    const [first, second] = [one, other].map((value) => (Array.isArray(value) ? value : [value]));

    for (const [index, value] of first.entries()) {
      if (value !== second[index]) return value < second[index] ? -1 : 1;
    }
    return 0;
  };
  const sorted = (rows: readonly ControlPlaneRow[], by: (row: ControlPlaneRow) => Sort) =>
    [...rows]
      .sort((one, other) => compare(by(one), by(other)))
      .map((row) => (row.object.metadata.name ?? "").replace("freelens-capi-", ""));

  it("puts the Clusters in the order of their names, then the control planes that no Cluster read names", () => {
    const unnamed = rowOf("healthy", namingAnother);
    const rows = [unnamed, rowOf("upgrading"), rowOf("kamaji-healthy")];

    expect(sorted(rows, (row) => clusterCell(row).sort)).toEqual([
      "kamaji-healthy",
      "upgrading-52g8b",
      "healthy-d2lgq",
    ]);
  });

  it("puts the kinds in the order of their names, then the control planes of one kind", () => {
    const rows = [rowOf("upgrading"), rowOf("healthy"), rowOf("kamaji-healthy")];

    expect(sorted(rows, (row) => kindCell(row).sort)).toEqual(["kamaji-healthy", "healthy-d2lgq", "upgrading-52g8b"]);
  });

  it("puts the replicas by the available, then the desired, a number not written last", () => {
    const rows = ["kamaji-provisioning", "machine-states", "kamaji-scaling", "healthy", "kamaji-not-ready"];

    expect(
      sorted(
        rows.map((state) => rowOf(state)),
        (row) => replicasCell(row).sort,
      ),
    ).toEqual(["kamaji-not-ready", "healthy-d2lgq", "kamaji-scaling", "machine-states-x7k2p", "kamaji-provisioning"]);
  });

  it("puts No, then Unknown, then Yes for Initialized", () => {
    const rows = ["healthy", "no-status", "provisioning"].map((state) => rowOf(state));

    expect(sorted(rows, (row) => initializedCell(row).sort)).toEqual([
      "provisioning-5cqww",
      "no-status-control-plane",
      "healthy-d2lgq",
    ]);
  });
});

describe("the search words of a control plane (P9)", () => {
  const wordsOf = (row: ControlPlaneRow) => [...rowCells(row).search].sort();

  it("are the words that the row shows, each once, with its group, Initialized, its issues and who sets the replicas", () => {
    expect(wordsOf(rowOf("upgrading"))).toEqual(
      [
        "freelens-capi-upgrading",
        "KubeadmControlPlane",
        "controlplane.cluster.x-k8s.io",
        "v1.37.0",
        "v1.36.4",
        "Initialized: Yes",
        "Degraded",
        "Provisioning",
        "Upgrading",
        "Rolling out",
        "Scaling down",
        "MachinesReady",
        "1 of 2 Machines has healthy control plane components, at least 1 required",
        "set by the topology of its Cluster",
      ].sort(),
    );
  });

  it("are, of a control plane of another provider, externally managed, stale and the Unknown of its Activity too", () => {
    expect(wordsOf(rowOf("kamaji-paused"))).toEqual(
      [
        "freelens-capi-kamaji-paused",
        "KamajiControlPlane",
        "controlplane.cluster.x-k8s.io",
        "v1.36.4",
        "Initialized: Yes",
        "externally managed",
        "Healthy",
        "stale",
        "Paused",
        "Unknown",
        "Available",
      ].sort(),
    );
  });

  it("hold no stale for a deleting one, whose Condition is N/A alone, with no health for the word to stand beside", () => {
    const row = rowOf("kamaji-deleting");

    expect(conditionCell(row)).toMatchObject({ mark: undefined, none: "deleting" });
    expect(conditionCell(row).stale).not.toEqual([]);
    expect(wordsOf(row)).toContain("Deleting");
    expect(wordsOf(row)).not.toContain("stale");
  });

  it("hold the state of an activity that is not Progressing", () => {
    expect(wordsOf(rowOf("control-plane-single"))).toEqual(expect.arrayContaining(["Remediating", "Blocked"]));
  });

  it("hold no N/A, of the Cluster, of the version or of the Status", () => {
    const bare = rowOf("no-status", (object) =>
      namingAnother(changing((each) => withSpec(withoutLabel(each, LABEL), { version: undefined }))(object)),
    );

    expect(wordsOf(bare)).toEqual(
      ["KubeadmControlPlane", "controlplane.cluster.x-k8s.io", "Initialized: Unknown", "Unknown"].sort(),
    );
  });

  it("give no word of a mark while an input loads, and keep those of the domain and of the Status", () => {
    const row = rowOf("upgrading", undefined, { pending: ["machines"] });

    expect(row.pending).toBe(true);
    expect(rowCells(row).pending).toBe(true);
    expect(wordsOf(row)).toEqual(
      [
        "freelens-capi-upgrading",
        "KubeadmControlPlane",
        "controlplane.cluster.x-k8s.io",
        "v1.37.0",
        "v1.36.4",
        "Initialized: Yes",
        "1 of 2 Machines has healthy control plane components, at least 1 required",
        "set by the topology of its Cluster",
      ].sort(),
    );
  });

  it("follow the result of the row, not the version of the control plane", () => {
    const paused = changingCluster((cluster) => withSpec(cluster, { paused: true }));

    expect(wordsOf(rowOf("healthy"))).not.toContain("Paused");
    expect(wordsOf(rowOf("healthy", paused))).toEqual(expect.arrayContaining(["Paused", "stale"]));
  });
});

describe("the cells of a control plane with no status", () => {
  it("say what is missing in every column, and leave none empty", () => {
    const cells = rowCells(rowOf("healthy", changing(withoutStatus)));

    expect(cells).toMatchObject({
      replicas: { text: "N/A/1" },
      version: { text: "v1.37.0" },
      initialized: { text: "Unknown" },
      condition: { mark: { word: "Unknown" }, tooltip: [] },
      status: { text: "N/A", none: "not written yet" },
    });
    expect(cells.activity.marks.map((mark) => mark.word)).toEqual(["Unknown"]);
  });
});
