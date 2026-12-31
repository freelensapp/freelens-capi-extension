import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, source } from "../../../test/provider-sources";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { deletionOf, deletionPlanOf, deletionReadsOf } from "./cluster-deletion";
import { StatusMemo } from "./context";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { ManagementNode, ManagementNodes } from "./self-managed";
import type { WriteTarget } from "./write-requests";

// Whether the deletion of a Cluster is offered, and what its confirmation says (SPEC-0026, U2, and U3 as far as it is
// pure), from the fixtures of SPEC-0002 as a view of one Cluster reads them. Every sentence is written by hand.

const UID = "uid-of-the-opening";
const NO_NODES: ManagementNodes = { state: "read", nodes: [] };
const REFUSED = { refused: true, message: "forbidden" };

const LOOK = "Look at this first";
const AT_PROVIDER =
  "Load balancers and volumes that its workloads asked for can stay at your provider, and cost. Delete them from inside the cluster first.";
const ENTRY = "Its entry in Freelens, if you added one, which opens nothing any more, until you remove it.";
const MADE_BY_KUBEADM =
  "What was made for it alone: health checks, templates, certificates and the Secret of its kubeconfig";
const MADE_ELSEWHERE = "What was made for it alone: health checks, templates and what its control plane keeps";
const DELETING = "It is already being deleted.";
const PAUSED =
  "This Cluster is paused: its deletion would wait, and start by itself when somebody resumes it. Resume it first, in the toolbar of its details.";
const STALE = "This Cluster could not be read again: whether it is paused or being deleted now is not known.";
const READING_PARTS = "Reading what goes with this Cluster.";
const READING_NODES = "Looking whether this is the cluster that you are in.";
const MACHINES_NOT_COMPARED =
  "Not checked whether this is the cluster that you are in: its Machines could not be read.";
const NODES_NOT_READ = "Not checked whether this is the cluster that you are in: its Nodes could not be read.";

interface Metadata {
  uid?: string;
  annotations?: Record<string, string>;
  finalizers?: string[];
  managedFields?: unknown;
  deletionTimestamp?: string;
}

/** The objects of a set, which a case may change, with the uid of the Cluster. */
function setOf(state: string, change: (objects: KubeObject[]) => void = () => {}): KubeObject[] {
  const objects = structuredClone(fixtureSet(state));

  metadataOf(clusterOf(objects)).uid = UID;
  change(objects);
  return objects;
}

const metadataOf = (object: KubeObject) => object.metadata as Metadata;
const allOf = (objects: readonly KubeObject[], kind: string) => objects.filter((object) => object.kind === kind);

function oneOf(objects: readonly KubeObject[], kind: string): KubeObject {
  const [found] = allOf(objects, kind);

  if (found === undefined) throw new Error(`The set has no ${kind}`);
  return found;
}

const clusterOf = (objects: readonly KubeObject[]) => oneOf(objects, "Cluster");

function specOf(object: KubeObject): Record<string, unknown> {
  object.spec ??= {};
  return object.spec;
}

function annotate(object: KubeObject, annotation: string, value = "") {
  metadataOf(object).annotations = { ...metadataOf(object).annotations, [annotation]: value };
}

function remove(objects: KubeObject[], kind: string) {
  for (const object of allOf(objects, kind)) objects.splice(objects.indexOf(object), 1);
}

/** A copy of an object under another name. */
function copyOf(object: KubeObject, name: string): KubeObject {
  const copy = structuredClone(object);

  copy.metadata.name = name;
  return copy;
}

function readsOf(objects: readonly KubeObject[], options: SourceOptions = {}, name = clusterOf(objects).metadata.name) {
  const { namespace } = clusterOf(objects).metadata;

  return deletionReadsOf(sourceOf(hostObjects(objects), options), namespace ?? "", name, CAPTURE, new StatusMemo());
}

function targetOf(objects: readonly KubeObject[]): WriteTarget {
  const { name, namespace } = clusterOf(objects).metadata;

  return {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "clusters",
    kind: "Cluster",
    namespace: namespace ?? "",
    name,
    uid: UID,
  };
}

const planOf = (objects: readonly KubeObject[], options: SourceOptions = {}, nodes: ManagementNodes = NO_NODES) =>
  deletionPlanOf(targetOf(objects), readsOf(objects, options), nodes);

type Plan = ReturnType<typeof planOf>;

const linesOf = (plan: Plan, title: string) => plan.lists.find((list) => list.title === title)?.lines;
const goes = (plan: Plan) => linesOf(plan, "What goes");
const stays = (plan: Plan) => linesOf(plan, "What stays");
const look = (plan: Plan) => linesOf(plan, LOOK);

const PAUSE = "cluster.x-k8s.io/paused";
const HOOK = "pre-terminate.delete.hook.machine.cluster.x-k8s.io";

const pauseByField = (objects: KubeObject[]) => {
  specOf(clusterOf(objects)).paused = true;
};
const pauseByAnnotation = (objects: KubeObject[]) => annotate(clusterOf(objects), PAUSE);

describe("what the deletion reads of a Cluster (SPEC-0026, P1, P2)", () => {
  const objects = setOf("healthy");

  it("is the Cluster with its row, and its parts computed once", () => {
    const reads = readsOf(objects);

    if (reads.state !== "read") throw new Error(reads.state);
    expect(reads).toMatchObject({ stale: false, cluster: { metadata: { uid: UID } } });
    expect(reads.row.cluster).toBe(reads.cluster);
    expect(reads.parts()).toBe(reads.parts());
    expect(reads.parts().objects.machines).toHaveLength(3);
  });

  it("is gone when its namespace was read and it is not there, and not read while it loads or after a failure", () => {
    expect(readsOf(objects, {}, "another")).toEqual({ state: "gone" });
    expect(readsOf(objects, { pending: ["clusters"] }, "another")).toEqual({ state: "not-read" });
    expect(readsOf(objects, { failures: { clusters: [REFUSED] } }, "another")).toEqual({ state: "not-read" });
    expect(readsOf(objects, { refreshes: { clusters: REFUSED } }, "another")).toEqual({ state: "not-read" });
  });

  it("is stale after a refresh that failed, and not after a load that failed in another namespace", () => {
    expect(readsOf(objects, { refreshes: { clusters: REFUSED } })).toMatchObject({ state: "read", stale: true });
    // The Cluster is in the store, so the list that failed is that of the other namespace of the load.
    expect(
      readsOf(objects, { loaded: ["freelens-capi-healthy", "other"], failures: { clusters: [REFUSED] } }),
    ).toMatchObject({ state: "read", stale: false });
  });
});

describe("whether the deletion is offered (SPEC-0026, P1, P2)", () => {
  const stateOf = (objects: readonly KubeObject[], options?: SourceOptions) => deletionOf(readsOf(objects, options));

  it("is with the target whole, the uid of the Cluster of now in it", () => {
    const objects = setOf("healthy");

    expect(stateOf(objects)).toEqual({ state: "offered", target: targetOf(objects) });
    expect(targetOf(objects)).toEqual({
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "clusters",
      kind: "Cluster",
      namespace: "freelens-capi-healthy",
      name: "freelens-capi-healthy",
      uid: UID,
    });
  });

  it("is not there for a Cluster that is loading, not found or not read", () => {
    expect(deletionOf({ state: "gone" })).toEqual({ state: "none" });
    expect(deletionOf({ state: "not-read" })).toEqual({ state: "none" });
  });

  it.each([
    ["spec.paused", pauseByField],
    ["the annotation", pauseByAnnotation],
    [
      "both",
      (objects: KubeObject[]) => {
        pauseByField(objects);
        pauseByAnnotation(objects);
      },
    ],
  ])("is off for a pause by %s", (_, pause) => {
    const objects = setOf("healthy", pause);

    expect(stateOf(objects)).toEqual({ state: "off", target: targetOf(objects), why: PAUSED });
  });

  it("is off while the project still says Paused, with neither form there any more", () => {
    const objects = setOf("paused", (each) => {
      delete specOf(clusterOf(each)).paused;
      delete metadataOf(clusterOf(each)).annotations;
    });

    expect(stateOf(objects)).toMatchObject({ state: "off", why: PAUSED });
  });

  it("is off for a Cluster that is being deleted, that being said before a pause and a refresh that failed", () => {
    expect(stateOf(setOf("deleting"))).toMatchObject({ state: "off", why: DELETING });
    expect(
      stateOf(
        setOf("healthy", (objects) => {
          metadataOf(clusterOf(objects)).deletionTimestamp = "2025-12-31T23:59:47Z";
          pauseByField(objects);
        }),
        { refreshes: { clusters: REFUSED } },
      ),
    ).toMatchObject({ state: "off", why: DELETING });
  });

  it("is off in the same way for a Cluster whose controller wrote no status", () => {
    const withNoStatus = (change: (objects: KubeObject[]) => void) =>
      stateOf(
        setOf("healthy", (objects) => {
          delete clusterOf(objects).status;
          change(objects);
        }),
      );

    expect(withNoStatus(pauseByField)).toMatchObject({ state: "off", why: PAUSED });
    expect(withNoStatus(pauseByAnnotation)).toMatchObject({ state: "off", why: PAUSED });
    expect(
      withNoStatus((objects) => {
        metadataOf(clusterOf(objects)).deletionTimestamp = "2025-12-31T23:59:47Z";
      }),
    ).toMatchObject({ state: "off", why: DELETING });
    expect(withNoStatus(() => {})).toMatchObject({ state: "offered" });
  });

  it("is off after a refresh that failed, a pause being said before it", () => {
    expect(stateOf(setOf("healthy"), { refreshes: { clusters: REFUSED } })).toMatchObject({ state: "off", why: STALE });
    expect(stateOf(setOf("healthy", pauseByField), { refreshes: { clusters: REFUSED } })).toMatchObject({
      why: PAUSED,
    });
  });
});

describe("the confirmation of each set (SPEC-0026, P4)", () => {
  it("is whole for healthy", () => {
    const objects = setOf("healthy");

    expect(planOf(objects)).toStrictEqual({
      writes: [{ verb: "delete", target: targetOf(objects) }],
      lists: [
        {
          title: "What goes",
          lines: [
            "1 MachineDeployment, with 2 Machines",
            "KubeadmControlPlane freelens-capi-healthy-d2lgq, with 1 Machine",
            "DevCluster freelens-capi-healthy-8fgcf, the infrastructure of the cluster",
            MADE_BY_KUBEADM,
          ],
        },
        {
          title: "What stays",
          lines: [
            AT_PROVIDER,
            "The ClusterClass quick-start, and everything else in the namespace freelens-capi-healthy.",
            ENTRY,
          ],
        },
      ],
      then: [
        "The workers go first, then the control plane, then the infrastructure.",
        "What runs on them is not moved away first: it stops with its machine.",
      ],
      others: [],
      othersTitle: "What can hold it",
      notUndone: [
        "A deletion cannot be taken back once it is asked: a pause only holds what is left. The state of the cluster, and what is stored only on its machines, are lost.",
      ],
      typedName: "freelens-capi-healthy",
      confirm: "Delete Cluster",
      accepted: "Asked to delete Cluster freelens-capi-healthy. Its details show how far it is.",
      acceptedLate: "Cluster freelens-capi-healthy is being deleted.",
    });
  });

  it("names no class for without-topology", () => {
    const plan = planOf(setOf("without-topology"));

    expect(goes(plan)).toEqual([
      "1 MachineDeployment, with 2 Machines",
      "KubeadmControlPlane freelens-capi-without-topology-control-plane, with 1 Machine",
      "DevCluster freelens-capi-without-topology, the infrastructure of the cluster",
      MADE_BY_KUBEADM,
    ]);
    expect(stays(plan)).toEqual([
      AT_PROVIDER,
      "Everything else in the namespace freelens-capi-without-topology.",
      ENTRY,
    ]);
  });

  it("counts the machines of machine-pools, and not its Machine a second time", () => {
    expect(goes(planOf(setOf("machine-pools")))).toEqual([
      "1 MachinePool, with 1 machine",
      "KubeadmControlPlane freelens-capi-machine-pools-ft5nz, with 1 Machine",
      "DevCluster freelens-capi-machine-pools-vx8j6, the infrastructure of the cluster",
      MADE_BY_KUBEADM,
    ]);
  });

  it("counts replicas for kamaji-healthy, whose control plane keeps what is its own", () => {
    expect(goes(planOf(setOf("kamaji-healthy")))).toEqual([
      "1 MachineDeployment, with 1 Machine",
      "KamajiControlPlane freelens-capi-kamaji-healthy, with 1 replica",
      "DevCluster freelens-capi-kamaji-healthy, the infrastructure of the cluster",
      MADE_ELSEWHERE,
    ]);
  });

  it("has a problem and its lists for paused, and says the deletion that is there for deleting", () => {
    const paused = planOf(setOf("paused"));
    const deleting = planOf(setOf("deleting"));

    expect(paused.problem).toBe(PAUSED);
    expect(paused).not.toHaveProperty("deleting");
    expect(goes(paused)).toEqual([
      "1 MachineDeployment, with 1 Machine",
      "KubeadmControlPlane freelens-capi-paused-q6kg9, with 1 Machine",
      "DevCluster freelens-capi-paused-mb7z2, the infrastructure of the cluster",
      MADE_BY_KUBEADM,
    ]);
    expect(deleting).toMatchObject({ problem: DELETING, deleting: true });
    expect(goes(deleting)).toEqual([
      "1 MachineDeployment, with 1 Machine",
      "KubeadmControlPlane freelens-capi-deleting-4kcdh, with 1 Machine",
      "DevCluster freelens-capi-deleting-n2jlv, the infrastructure of the cluster",
      MADE_BY_KUBEADM,
    ]);
  });
});

describe("what goes (SPEC-0026, P4)", () => {
  const CLUSTER_OWNER = {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    name: "freelens-capi-healthy",
    uid: UID,
  };
  const ownedByCluster = (object: KubeObject) => {
    (object.metadata as { ownerReferences?: unknown }).ownerReferences = [CLUSTER_OWNER];
    return object;
  };

  it("says many of each kind, in the order in which they go", () => {
    const objects = setOf("healthy", (each) => {
      const [deployment, set] = [oneOf(each, "MachineDeployment"), oneOf(each, "MachineSet")];
      const worker = allOf(each, "Machine")[1] as KubeObject;
      const pool = oneOf(setOf("machine-pools"), "MachinePool");

      pool.metadata = {
        ...pool.metadata,
        namespace: "freelens-capi-healthy",
        labels: { "cluster.x-k8s.io/cluster-name": "freelens-capi-healthy" },
      };
      specOf(pool).clusterName = "freelens-capi-healthy";
      each.push(
        copyOf(deployment, "md-1"),
        ownedByCluster(copyOf(set, "alone-a")),
        ownedByCluster(copyOf(set, "alone-b")),
        ownedByCluster(copyOf(worker, "worker-a")),
        ownedByCluster(copyOf(worker, "worker-b")),
        copyOf(pool, "mp-0"),
        copyOf(pool, "mp-1"),
      );
    });

    expect(goes(planOf(objects))?.slice(0, 5)).toEqual([
      "2 MachineDeployments, with 4 Machines",
      "2 MachineSets, with 4 Machines",
      "2 Machines on their own",
      "2 MachinePools, with 2 machines",
      "KubeadmControlPlane freelens-capi-healthy-d2lgq, with 1 Machine",
    ]);
  });

  it("says one of each that the Cluster owns by itself", () => {
    const objects = setOf("healthy", (each) => {
      each.push(
        ownedByCluster(copyOf(oneOf(each, "MachineSet"), "alone")),
        ownedByCluster(copyOf(allOf(each, "Machine")[1] as KubeObject, "worker")),
      );
    });

    expect(goes(planOf(objects))?.slice(1, 3)).toEqual(["1 MachineSet, with 2 Machines", "1 Machine on its own"]);
  });

  it("does not count when one has not written its replicas, and counts a 0", () => {
    const without = (kind: string) => (each: KubeObject[]) => {
      const object = oneOf(each, kind);

      each.push(copyOf(object, "second"));
      delete object.status?.replicas;
    };

    expect(goes(planOf(setOf("healthy", without("MachineDeployment"))))?.[0]).toBe(
      "2 MachineDeployments, Machines not counted",
    );
    expect(goes(planOf(setOf("machine-pools", without("MachinePool"))))?.[0]).toBe(
      "2 MachinePools, machines not counted",
    );
    expect(
      goes(
        planOf(
          setOf("healthy", (each) => {
            (oneOf(each, "MachineDeployment").status as { replicas: number }).replicas = 0;
            delete oneOf(each, "KubeadmControlPlane").status?.replicas;
          }),
        ),
      )?.slice(0, 2),
    ).toEqual(["1 MachineDeployment, with 0 Machines", "KubeadmControlPlane freelens-capi-healthy-d2lgq"]);
  });

  it("counts the control plane Machines of a Cluster that names no control plane", () => {
    const objects = setOf("healthy", (each) => {
      delete specOf(clusterOf(each)).controlPlaneRef;
    });

    expect(goes(planOf(objects))).toEqual([
      "1 MachineDeployment, with 2 Machines",
      "1 control plane Machine",
      "DevCluster freelens-capi-healthy-8fgcf, the infrastructure of the cluster",
      MADE_ELSEWHERE,
    ]);
  });

  it("says that the control plane Machines of a Cluster that names no control plane go with the workers", () => {
    const thenOf = (named: boolean, ...without: string[]) =>
      planOf(
        setOf("healthy", (each) => {
          if (!named) delete specOf(clusterOf(each)).controlPlaneRef;
          for (const kind of without) remove(each, kind);
        }),
      ).then;
    const inTurn = [
      "The workers go first, then the control plane, then the infrastructure.",
      "What runs on them is not moved away first: it stops with its machine.",
    ];

    expect(thenOf(false)).toEqual([
      "The workers and the control plane Machines go together, then the infrastructure.",
      inTurn[1],
    ]);
    // Not with none of them, nor with a control plane that is named, there or not.
    expect(thenOf(false, "Machine")).toEqual(inTurn);
    expect(thenOf(true, "KubeadmControlPlane")).toEqual(inTurn);
  });

  it("counts the control plane Machines of a Cluster whose control plane is not there, and those alone", () => {
    const goesWithout = (...kinds: string[]) =>
      goes(
        planOf(
          setOf("healthy", (each) => {
            each.push(copyOf(oneOf(each, "Machine"), "second"));
            for (const kind of kinds) remove(each, kind);
          }),
        ),
      );

    expect(goesWithout("KubeadmControlPlane", "DevCluster")).toEqual([
      "1 MachineDeployment, with 2 Machines",
      "2 control plane Machines",
      MADE_BY_KUBEADM,
    ]);
    // The control plane that is there says its own.
    expect(goesWithout("DevCluster")).toEqual([
      "1 MachineDeployment, with 2 Machines",
      "KubeadmControlPlane freelens-capi-healthy-d2lgq, with 1 Machine",
      MADE_BY_KUBEADM,
    ]);
  });

  it("has no line for a kind with no object, nor for an object that is named and not there, which is no kind not read", () => {
    const plan = planOf(
      setOf("healthy", (each) => {
        for (const kind of ["MachineDeployment", "KubeadmControlPlane", "DevCluster", "Machine"]) remove(each, kind);
      }),
    );

    expect(goes(plan)).toEqual([MADE_BY_KUBEADM]);
    expect(look(plan)).toBeUndefined();
  });

  it("names the namespace of a class that is in another one", () => {
    const objects = setOf("healthy", (each) => {
      (specOf(clusterOf(each)).topology as { classRef: unknown }).classRef = { name: "shared", namespace: "classes" };
    });

    expect(stays(planOf(objects))?.[1]).toBe(
      "The ClusterClass classes/shared, and everything else in the namespace freelens-capi-healthy.",
    );
  });
});

describe("a kind that was not read (SPEC-0026, P4)", () => {
  it.each([
    ["machineDeployments", "The MachineDeployments could not be read: more can go than this list says."],
    ["machineSets", "The MachineSets could not be read: more can go than this list says."],
    ["machinePools", "The MachinePools could not be read: more can go than this list says."],
    ["kubeadmControlPlanes", "The KubeadmControlPlane could not be read: more can go than this list says."],
    ["devClusters", "The DevCluster could not be read: more can go than this list says."],
  ] as const)("is said for the %s, and not counted, after a load or a refresh that failed", (kind, line) => {
    const objects = setOf("healthy");

    for (const options of [{ failures: { [kind]: [REFUSED] } }, { refreshes: { [kind]: REFUSED } }]) {
      const plan = planOf(objects, options);

      expect(look(plan)).toEqual(kind === "machinePools" ? [MACHINES_NOT_COMPARED, line] : [line]);
      expect(goes(plan)).toHaveLength(kind === "machineSets" || kind === "machinePools" ? 4 : 3);
      expect(plan.problem).toBeUndefined();
      expect(plan.waiting).toBeUndefined();
    }
  });

  it("is each once, in the order in which they go", () => {
    const plan = planOf(setOf("healthy"), {
      failures: { machineDeployments: [REFUSED], machines: [REFUSED], kubeadmControlPlanes: [REFUSED] },
    });

    expect(plan.lists[0]).toEqual({
      title: LOOK,
      tone: "warning",
      lines: [
        MACHINES_NOT_COMPARED,
        "The MachineDeployments, Machines and KubeadmControlPlane could not be read: more can go than this list says.",
      ],
    });
  });

  it("is that of a reference whose definition could not be read", () => {
    const plan = planOf(setOf("kamaji-healthy"), {
      resolutions: {
        kamajiControlPlanes: {
          state: "unresolved",
          reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: "" },
          reason: "definition-refused",
          failure: REFUSED,
        },
      },
    });

    expect(look(plan)).toEqual(["The KamajiControlPlane could not be read: more can go than this list says."]);
  });
});

describe("what is read before the user can confirm (SPEC-0026, the state Reading)", () => {
  const objects = setOf("healthy");
  const READING: ManagementNodes = { state: "reading" };

  it.each([
    "machineDeployments",
    "machineSets",
    "machines",
    "machinePools",
    "kubeadmControlPlanes",
    "devClusters",
  ] as const)("is the parts while the %s load, before the Nodes and after they answered", (kind) => {
    for (const nodes of [READING, NO_NODES]) {
      const plan = planOf(objects, { pending: [kind] }, nodes);

      expect(plan.waiting).toBe(READING_PARTS);
      // Only being read is not "could not be read".
      expect(look(plan)).toBeUndefined();
    }
  });

  it("is then the Nodes, and nothing when they answered, failed or are late", () => {
    expect(planOf(objects, {}, READING).waiting).toBe(READING_NODES);
    for (const nodes of [NO_NODES, { state: "late" }, { state: "failed", message: "" }] as const) {
      expect(planOf(objects, {}, nodes)).not.toHaveProperty("waiting");
    }
  });

  it("is not the class nor the health checks, which are not counted", () => {
    expect(planOf(objects, { pending: ["clusterClasses", "healthChecks"] })).not.toHaveProperty("waiting");
  });
});

describe("the management cluster itself (SPEC-0026, P5)", () => {
  const objects = setOf("healthy");
  const ID = "docker:////freelens-capi-healthy-d2lgq-zqlcx";
  const nodesOf = (...nodes: ManagementNode[]): ManagementNodes => ({ state: "read", nodes });
  const both: ManagementNode = {
    name: "node-1",
    clusterName: "freelens-capi-healthy",
    clusterNamespace: "freelens-capi-healthy",
    providerID: ID,
  };
  const { providerID: _providerID, ...marked } = both;

  it("is refused by both proofs, with nothing to look at", () => {
    const plan = planOf(objects, {}, nodesOf(both));

    expect(plan.problem).toBe(
      "You are in this cluster: the Node node-1 is one of its machines. What deletes a Cluster runs here, and would stop halfway, leaving the rest at your provider. Move the management to another cluster first.",
    );
    expect(plan).not.toHaveProperty("deleting");
    expect(look(plan)).toBeUndefined();
  });

  it("is refused by both proofs while the parts still load, and after a pause", () => {
    expect(planOf(objects, { pending: ["devClusters"] }, nodesOf(both))).toMatchObject({
      problem: expect.stringMatching(/^You are in this cluster/),
      waiting: READING_PARTS,
    });
    expect(planOf(setOf("healthy", pauseByField), {}, nodesOf(both)).problem).toBe(PAUSED);
  });

  it("is warned about by the annotations alone, the Machines read or not", () => {
    const line =
      "This may be the cluster that you are in: the Node node-1 is marked as a machine of it. If it is, the deletion stops halfway and leaves the rest at your provider.";

    expect(look(planOf(objects, {}, nodesOf(marked)))).toEqual([line]);
    expect(planOf(objects, {}, nodesOf(marked)).problem).toBeUndefined();
    expect(look(planOf(objects, { failures: { machines: [REFUSED] } }, nodesOf(both)))).toEqual([
      line,
      "The Machines could not be read: more can go than this list says.",
    ]);
  });

  it("is warned about by the machine alone, with the Machine or the MachinePool", () => {
    const line = (machine: string) =>
      `This may be the cluster that you are in: the Node node-1 has the same machine as ${machine}. If it is, the deletion stops halfway and leaves the rest at your provider.`;

    expect(look(planOf(objects, {}, nodesOf({ name: "node-1", providerID: ID })))).toEqual([
      line("Machine freelens-capi-healthy-d2lgq-zqlcx"),
    ]);
    expect(
      look(
        planOf(
          setOf("machine-pools", (each) => {
            for (const machine of allOf(each, "Machine")) delete specOf(machine).providerID;
          }),
          {},
          nodesOf({ name: "node-1", providerID: "docker:////freelens-capi-machine-pools-worker-bpnyd0" }),
        ),
      ),
    ).toEqual([line("MachinePool freelens-capi-machine-pools-mp-0-th24z")]);
  });

  it("is said as not checked when the Nodes are late or failed, with the message of the failure, and refuses nothing", () => {
    for (const [nodes, line] of [
      [{ state: "late" }, NODES_NOT_READ],
      [{ state: "failed", message: "" }, NODES_NOT_READ],
      [{ state: "failed", message: "nodes is forbidden" }, `${NODES_NOT_READ} nodes is forbidden`],
    ] as const) {
      const plan = planOf(objects, {}, nodes);

      expect(look(plan)).toEqual([line]);
      expect(plan.problem).toBeUndefined();
    }
  });

  it("says nothing with no proof, nor while the Nodes are being read", () => {
    expect(
      look(planOf(objects, {}, nodesOf({ name: "node-1", providerID: "kind://docker/kind/node-1" }))),
    ).toBeUndefined();
    expect(look(planOf(objects, {}, { state: "reading" }))).toBeUndefined();
  });
});

describe("a Cluster that changed while the confirmation is open (SPEC-0026, P3, P8)", () => {
  const objects = setOf("healthy");

  it("is gone when it is not there, or when another one has its name, and the request keeps the uid of the opening", () => {
    const opened = targetOf(objects);
    const another = setOf("healthy", (each) => {
      metadataOf(clusterOf(each)).uid = "uid-of-another";
    });

    for (const reads of [{ state: "gone" } as const, readsOf(another)]) {
      const plan = deletionPlanOf(opened, reads, NO_NODES);

      expect(plan).toMatchObject({
        gone: "The Cluster is not there any more.",
        writes: [{ verb: "delete", target: { uid: UID } }],
        typedName: "freelens-capi-healthy",
        lists: [],
        others: [],
        notUndone: [],
      });
      expect(plan.then).toEqual([]);
      expect(plan).not.toHaveProperty("problem");
      expect(plan).not.toHaveProperty("deleting");
    }
  });

  it("is refused in the words of the button, with the write still there", () => {
    const writes = [{ verb: "delete", target: targetOf(objects) }];

    expect(planOf(setOf("healthy", pauseByAnnotation))).toMatchObject({ problem: PAUSED, writes });
    expect(planOf(objects, { refreshes: { clusters: REFUSED } })).toMatchObject({ problem: STALE, writes });
    expect(deletionPlanOf(targetOf(objects), { state: "not-read" }, NO_NODES)).toMatchObject({
      problem: STALE,
      writes,
      lists: [],
    });
  });
});

describe("what can bring the Cluster back (SPEC-0026, P6)", () => {
  it("is each other manager of its spec, after a kind that was not read", () => {
    const objects = setOf("healthy", (each) => {
      metadataOf(clusterOf(each)).managedFields = ["another-tool", "manager", "clusterctl", "second-tool"].map(
        (manager) => ({ manager, operation: "Apply", fieldsV1: { "f:spec": {} } }),
      );
    });

    expect(look(planOf(objects, { failures: { machineDeployments: [REFUSED] } }, { state: "late" }))).toEqual([
      NODES_NOT_READ,
      "The MachineDeployments could not be read: more can go than this list says.",
      "another-tool also wrote this Cluster, and can create it again, new and empty.",
      "second-tool also wrote this Cluster, and can create it again, new and empty.",
    ]);
  });
});

describe("what can hold the deletion (SPEC-0026, P6)", () => {
  const CLASS_GONE =
    "Its ClusterClass quick-start is not there: the deletion can wait until it is back, and then starts by itself.";
  // What holds a Cluster with its finalizer, each of it here.
  const heldBut = (finalizers: string[] | undefined) =>
    planOf(
      setOf("healthy", (each) => {
        metadataOf(clusterOf(each)).finalizers = finalizers;
        remove(each, "ClusterClass");
        annotate(oneOf(each, "MachineDeployment"), PAUSE);
        annotate(oneOf(each, "Machine"), `${HOOK}/drain`);
      }),
    );

  it("is a class that is not there, which does not stay", () => {
    const plan = planOf(setOf("healthy", (each) => remove(each, "ClusterClass")));

    expect(plan.others).toEqual([CLASS_GONE]);
    expect(stays(plan)?.[1]).toBe("Everything else in the namespace freelens-capi-healthy.");
  });

  it("is not a class that could not be read, or that is loading", () => {
    for (const options of [{ failures: { clusterClasses: [REFUSED] } }, { pending: ["clusterClasses"] }] as const) {
      const plan = planOf(
        setOf("healthy", (each) => remove(each, "ClusterClass")),
        options,
      );

      expect(plan.others).toEqual([]);
      expect(stays(plan)?.[1]).toMatch(/^The ClusterClass quick-start, /);
    }
  });

  it("is nothing for a Cluster with no finalizer, which goes at once", () => {
    for (const finalizers of [[], undefined]) {
      const plan = heldBut(finalizers);

      expect(plan.then).toEqual(["Nothing holds this Cluster: it goes at once, and what it owns after it."]);
      expect(plan.others).toEqual([]);
    }
  });

  it("is the finalizer of another owner for a Cluster without its own, which does not go at once", () => {
    const plan = heldBut(["example.com/another"]);

    expect(plan.then).toEqual(["The finalizer example.com/another holds this Cluster until its owner takes it away."]);
    expect(plan.others).toEqual([]);
    expect(heldBut(["example.com/another", "example.com/second"]).then).toEqual([
      "The finalizers example.com/another and example.com/second hold this Cluster until their owners take them away.",
    ]);
    // Beside that of the project it changes nothing.
    expect(heldBut(["example.com/another", "cluster.cluster.x-k8s.io"]).then[0]).toBe(
      "The workers go first, then the control plane, then the infrastructure.",
    );
  });

  it("is a part that is paused, by the model", () => {
    const plan = planOf(setOf("healthy", (each) => annotate(oneOf(each, "MachineDeployment"), PAUSE)));

    expect(plan.others).toEqual([
      "MachineDeployment freelens-capi-healthy-md-0-m9x7h is paused: the deletion waits there until it is resumed.",
    ]);
    expect(plan.problem).toBeUndefined();
  });

  it("is three paused parts at most by name, by kind and then by name, and how many more", () => {
    const pausedOf = (...kinds: string[]) =>
      planOf(
        setOf("healthy", (each) => {
          for (const kind of kinds) for (const object of allOf(each, kind)) annotate(object, PAUSE);
        }),
      ).others;

    expect(pausedOf("MachineSet", "DevCluster")).toEqual([
      "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb and DevCluster freelens-capi-healthy-8fgcf are paused: the deletion waits there until they are resumed.",
    ]);
    expect(pausedOf("KubeadmControlPlane", "Machine", "MachineDeployment")).toEqual([
      "MachineDeployment freelens-capi-healthy-md-0-m9x7h, Machine freelens-capi-healthy-d2lgq-zqlcx, Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg and 2 more are paused: the deletion waits there until they are resumed.",
    ]);
  });

  it("is each hook of a Machine but that of the KubeadmControlPlane, whatever its value", () => {
    const plan = planOf(
      setOf("healthy", (each) => {
        const [first, second] = allOf(each, "Machine");

        annotate(second as KubeObject, `${HOOK}/test-environment`, "false");
        annotate(first as KubeObject, `${HOOK}/backup`);
        annotate(first as KubeObject, "pre-drain.delete.hook.machine.cluster.x-k8s.io/other");
      }),
    );

    expect(plan.others).toEqual([
      "Machine freelens-capi-healthy-d2lgq-zqlcx has the hook backup: the deletion waits until it is done.",
      "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg has the hook test-environment: the deletion waits until it is done.",
    ]);
  });

  it("is a hook with no name after its slash, or with no slash, by its whole key, as the project looks for it", () => {
    const plan = planOf(
      setOf("healthy", (each) => {
        for (const key of [HOOK, `${HOOK}/`, `${HOOK}/kcp-cleanup`]) annotate(oneOf(each, "Machine"), key);
      }),
    );

    expect(plan.others).toEqual(
      [HOOK, `${HOOK}/`].map(
        (key) => `Machine freelens-capi-healthy-d2lgq-zqlcx has the hook ${key}: the deletion waits until it is done.`,
      ),
    );
  });

  it("is three hooks at most, and how many more", () => {
    const plan = planOf(
      setOf("healthy", (each) => {
        for (const hook of ["e", "d", "c", "b", "a"]) annotate(oneOf(each, "Machine"), `${HOOK}/${hook}`);
      }),
    );
    const line = (hook: string) =>
      `Machine freelens-capi-healthy-d2lgq-zqlcx has the hook ${hook}: the deletion waits until it is done.`;

    expect(plan.others).toEqual([line("a"), line("b"), line("c"), "and 2 more"]);
  });

  it("is a controller that is not available, of a part and of the Cluster itself", () => {
    const down = (provider: string) => ({
      providers: providersOf(
        source("deployments", [providerDeployment("controller-manager", "providers", provider, "False")]),
      ),
    });

    expect(planOf(setOf("healthy"), down("infrastructure-docker")).others).toEqual([
      "The controller of DevCluster freelens-capi-healthy-8fgcf is not available: the deletion waits there for it.",
    ]);
    expect(planOf(setOf("healthy"), down("cluster-api")).others).toEqual([
      "Cluster freelens-capi-healthy, MachineDeployment freelens-capi-healthy-md-0-m9x7h, MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb and 3 more have a controller that is not available: the deletion waits there for it.",
    ]);
  });

  it("says the class, then the pause, then the hooks, then the controllers", () => {
    const plan = planOf(
      setOf("healthy", (each) => {
        remove(each, "ClusterClass");
        annotate(oneOf(each, "MachineDeployment"), PAUSE);
        annotate(oneOf(each, "Machine"), `${HOOK}/backup`);
      }),
      {
        providers: providersOf(
          source("deployments", [providerDeployment("controller", "providers", "infrastructure-docker", "False")]),
        ),
      },
    );

    expect(plan.others.map((line) => line.split(" ").slice(0, 2).join(" "))).toEqual([
      "Its ClusterClass",
      "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
      "Machine freelens-capi-healthy-d2lgq-zqlcx",
      "The controller",
    ]);
  });
});
