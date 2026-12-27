import { isDeepStrictEqual } from "node:util";
import { describe, expect, it, vi } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind, STATES } from "../../../test/fixture-sets";
import {
  operatorObject,
  providerDeployment,
  providersOf,
  READ_NO_DEPLOYMENT,
  REFUSAL,
  source,
} from "../../../test/provider-sources";
import { withCondition, withMetadata, withStatus } from "../../../test/status-objects";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import {
  extensionConfigFixtures,
  extensionSourceOf,
  hostObjects,
  ipamObjectsOf,
  POOL_DEFINITIONS,
} from "../../../test/view-sources";
import { conditionsOf, healthCheckOf, statusOf } from "../status/index";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import {
  clusterClassRowOf,
  clusterContextOf,
  clusterObjectsOf,
  clusterPartsOf,
  clusterResourceSetRowOf,
  clusterRowOf,
  contextKeyOf,
  contextVersions,
  controlledMachinesOf,
  controllersOf,
  controlPlaneRowOf,
  deploymentSetsOf,
  drainRuleRowOf,
  extensionConfigRowOf,
  healthCheckRowOf,
  indexContext,
  ipAddressClaimRowOf,
  ipAddressRowOf,
  listedControlPlanesOf,
  machineDeploymentNamed,
  machineDeploymentRowOf,
  machinePoolRowOf,
  machineSetRowOf,
  poolObjectPartOf,
  StatusMemo,
} from "./context";
import { NO_READS, reduceReads } from "./read-state";
import { classReferenceOf, definitionOf } from "./references";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { IpamKind, IpamOptions } from "../../../test/view-sources";
import type {
  ClusterClassObject,
  ClusterObject,
  ClusterResourceSetBindingObject,
  ExtensionConfigObject,
  IPAddressClaimObject,
  KubeObjectData,
  MachineDeploymentObject,
  MachineHealthCheckObject,
  MachinePoolObject,
  MachineSetObject,
  OperatorProviderObject,
  StatusContext,
} from "../status/index";
import type {
  ContextIndex,
  ContextObjects,
  ControlPlaneRow,
  HealthCheckRow,
  IPAddressClaimRow,
  MachineDeploymentRow,
  MachineSetRow,
} from "./context";
import type { ProvidersObjects } from "./providers";
import type { ReadEvent, ReadFailure, ReadsState } from "./read-state";
import type { DefinitionData, DefinitionRead, ResolvedPool, ResolvedReference } from "./references";

// The cases of SPEC-0004, "Tests", "Unit", `context.test.ts`: the context of the status model for each Cluster of the
// fixtures of SPEC-0002, built from the stores that the page reads, in the namespaces that each store has loaded.

const KEYS = {
  machines: "/apis/cluster.x-k8s.io/v1beta2/machines",
  machineSets: "/apis/cluster.x-k8s.io/v1beta2/machinesets",
  machineDeployments: "/apis/cluster.x-k8s.io/v1beta2/machinedeployments",
  machinePools: "/apis/cluster.x-k8s.io/v1beta2/machinepools",
  healthChecks: "/apis/cluster.x-k8s.io/v1beta2/machinehealthchecks",
  clusterClasses: "/apis/cluster.x-k8s.io/v1beta2/clusterclasses",
  kubeadmControlPlanes: "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes",
  kamajiControlPlanes: "/apis/controlplane.cluster.x-k8s.io/v1alpha2/kamajicontrolplanes",
  coreProviders: "/apis/operator.cluster.x-k8s.io/v1alpha2/coreproviders",
  infrastructureProviders: "/apis/operator.cluster.x-k8s.io/v1alpha2/infrastructureproviders",
  devClusters: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclusters",
} as const;

// The reference to a DevCluster, resolved from the labels of its definition on the first tier.
const DEV_CLUSTER = "infrastructure.cluster.x-k8s.io/DevCluster";
const DEV_RESOLVED: ResolvedReference = {
  state: "resolved",
  reference: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "" },
  apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
  plural: "devclusters",
  contract: "v1beta2",
  provider: "infrastructure-docker",
};

const KCP = "controlplane.cluster.x-k8s.io/KubeadmControlPlane";

const KCP_RESOLVED: ResolvedReference = {
  state: "resolved",
  reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "" },
  apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
  plural: "kubeadmcontrolplanes",
  contract: "v1beta2",
  provider: "control-plane-kubeadm",
};

const KAMAJI = "controlplane.cluster.x-k8s.io/KamajiControlPlane";

// The reference to a KamajiControlPlane, resolved from the labels of its definition on the first tier (SPEC-0028, K2,
// P8).
const KAMAJI_RESOLVED: ResolvedReference = {
  state: "resolved",
  reference: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: "" },
  apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
  plural: "kamajicontrolplanes",
  contract: "v1beta2",
  provider: "control-plane-kamaji",
};

const NAMES_LABEL = "cluster.x-k8s.io/cluster-name";

// The metadata of an object as the host hands it, with the version that the API server gives it, which the model does
// not read and the key of a result does.
function hostMetadata(metadata: KubeObjectData["metadata"] & { resourceVersion?: string }): KubeObjectData["metadata"] {
  return metadata;
}

function namespacesOf(objects: readonly KubeObjectData[]): string[] {
  return [...new Set(objects.map((object) => object.metadata.namespace ?? ""))].sort();
}

// The state of the reads after a load of every kind of the context that ended in these namespaces, with the filter
// on the namespaces that it gives.
function readsOf(
  loaded: readonly string[],
  options: { filter?: readonly string[]; keys?: readonly string[]; failures?: Record<string, ReadFailure[]> } = {},
): ReadsState {
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...(options.filter ?? loaded)], selectedAll: false },
  ];
  let id = 0;

  for (const key of options.keys ?? Object.values(KEYS)) {
    id++;
    events.push({ type: "load-started", kind: key, id, namespaces: [...loaded] });
    for (const failure of options.failures?.[key] ?? []) events.push({ type: "load-failed", kind: key, id, failure });
    events.push({ type: "load-ended", kind: key, id, overWholeCluster: false, followed: true, at: CAPTURE });
  }
  return events.reduce(reduceReads, NO_READS);
}

// The objects of the context, with what the read of the providers holds, none for `null`.
function objectsOf(
  objects: readonly KubeObjectData[],
  reads: ReadsState,
  providers: ProvidersObjects | null = READ_NO_DEPLOYMENT,
): ContextObjects {
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];

  return {
    reads,
    machines: { key: KEYS.machines, items: items("Machine") },
    machineSets: { key: KEYS.machineSets, items: items("MachineSet") },
    machineDeployments: { key: KEYS.machineDeployments, items: items("MachineDeployment") },
    machinePools: { key: KEYS.machinePools, items: items("MachinePool") },
    healthChecks: { key: KEYS.healthChecks, items: items("MachineHealthCheck") },
    clusterClasses: { key: KEYS.clusterClasses, items: items("ClusterClass") },
    ...(providers === null ? {} : { providers }),
    controlPlanes: new Map([
      [KCP, { key: KEYS.kubeadmControlPlanes, items: items("KubeadmControlPlane"), resolution: KCP_RESOLVED }],
      [KAMAJI, { key: KEYS.kamajiControlPlanes, items: items("KamajiControlPlane"), resolution: KAMAJI_RESOLVED }],
    ]),
  };
}

function names(objects: readonly { readonly metadata: { readonly name: string } }[] | undefined): string[] | undefined {
  return objects?.map((object) => object.metadata.name).sort();
}

function partNames(statuses: readonly { readonly object: { readonly name: string | undefined } }[] | undefined) {
  return statuses?.map((status) => status.object.name).sort();
}

describe("the context of each Cluster of the fixtures (SPEC-0003, What it takes and returns)", () => {
  it.each(STATES)("gives the Cluster of %s what the model takes, found as the project finds it", (state) => {
    const objects = fixtureSetWithClass(state);
    const reads = readsOf(namespacesOf(objects));
    const index = indexContext(objectsOf(objects, reads));

    for (const cluster of ofKind<ClusterObject>(objects, "Cluster")) {
      const { name, namespace } = cluster.metadata;
      const labelled = (kind: string) =>
        ofKind<KubeObject>(objects, kind).filter(
          (object) => object.metadata.namespace === namespace && object.metadata.labels?.[NAMES_LABEL] === name,
        );
      const { context, inputs, pending } = clusterContextOf(index, cluster, CAPTURE, new StatusMemo());
      const controlPlaneRef = cluster.spec.controlPlaneRef;
      const classRef = cluster.spec.topology?.classRef;

      expect(pending).toBe(false);
      expect(names(context.machines)).toEqual(names(labelled("Machine")));
      expect(partNames(context.parts?.machineDeployments)).toEqual(names(labelled("MachineDeployment")));
      expect(partNames(context.machinePools)).toEqual(names(labelled("MachinePool")));
      expect(context.parts?.controlPlane?.object.name).toBe(controlPlaneRef?.name);
      expect(names(context.healthChecks)).toEqual(
        names(
          ofKind<KubeObject>(objects, "MachineHealthCheck").filter((check) => check.metadata.namespace === namespace),
        ),
      );
      // The model reads of a class its gates alone, and of none when the Cluster has gates of its own (R2.21).
      expect(context.clusterClass?.metadata.name).toBe(
        cluster.spec.availabilityGates === undefined ? classRef?.name : undefined,
      );
      expect(context.controllers).toEqual({});
      expect(Object.values(inputs).every((input) => input === "given")).toBe(true);
    }
  });

  it("finds the class of topology-shared-class where the topology of its Cluster names it, in the set of topology-states (SPEC-0012, P15)", () => {
    const files = fixtureSet("topology-shared-class");
    const objects = fixtureSetWithClass("topology-shared-class");
    const [cluster] = ofKind<ClusterObject>(files, "Cluster");
    const [clusterClass, ...others] = objects.filter(
      (object) => !files.some((file) => isDeepStrictEqual(file, object)),
    );

    expect(ofKind(files, "ClusterClass")).toEqual([]);
    expect(cluster.spec.topology?.classRef).toEqual({
      name: "topology-full",
      namespace: "freelens-capi-topology-states",
    });
    expect(others).toEqual([]);
    expect(clusterClass).toMatchObject({
      kind: "ClusterClass",
      metadata: { name: "topology-full", namespace: "freelens-capi-topology-states" },
    });

    // The context finds it there too, for a Cluster with no gates of its own.
    const { availabilityGates: _, ...spec } = cluster.spec;
    const index = indexContext(objectsOf(objects, readsOf(namespacesOf(objects))));

    expect(clusterContextOf(index, { ...cluster, spec }, CAPTURE, new StatusMemo()).context.clusterClass).toBe(
      clusterClass,
    );
  });

  it.each(STATES.filter((state) => state !== "topology-shared-class"))(
    "reads the files of %s alone, whose Cluster names no class of another namespace",
    (state) => {
      expect(fixtureSetWithClass(state)).toEqual(fixtureSet(state));
    },
  );

  it.each([
    ["kamaji-provisioning", "Unknown"],
    ["kamaji-healthy", "Healthy"],
    ["kamaji-scaling", "Unhealthy"],
    ["kamaji-upgrading", "Healthy"],
    ["kamaji-version-refused", "Degraded"],
    ["kamaji-sleeping", "Unhealthy"],
    ["kamaji-not-ready", "Unhealthy"],
    ["kamaji-paused", "Healthy"],
    ["kamaji-deleting", undefined],
  ])(
    "gives the KamajiControlPlane of %s to its Cluster in parts, with the role control plane and the contract of its definition (SPEC-0028, P10)",
    (state, health) => {
      const objects = fixtureSet(state);
      const index = indexContext(objectsOf(objects, readsOf(namespacesOf(objects))));
      const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
      // The context that the views give the model for each object, as the memo of its results receives it.
      const given = new Map<unknown, StatusContext>();
      const memo = new (class extends StatusMemo {
        status(...args: Parameters<StatusMemo["status"]>) {
          given.set(args[0], args[1]);
          return super.status(...args);
        }
      })();
      const parts = clusterPartsOf(index, cluster, CAPTURE, memo);
      const controlPlane = parts.controlPlane;

      if (typeof controlPlane !== "object") throw new Error(`no control plane given: ${controlPlane}`);
      expect(controlPlane.object.kind).toBe("KamajiControlPlane");
      // The role, the contract of its definition and its provider, in the context that the model evaluates it with:
      // asserted there for every state, since the KamajiControlPlane of kamaji-deleting, a deleting object, reaches
      // no rule that reads a field by the contract, so that its notes cannot tell a context without one.
      expect(given.get(controlPlane.object)).toMatchObject({
        role: "control-plane",
        contract: "v1beta2",
        provider: "control-plane-kamaji",
      });
      if (health === undefined) {
        // Deleting, it has no health, and no activity but Deleting, so no note on the conditions of its activities.
        const { activities } = controlPlane.status;

        if (activities.state === "none") throw new Error("no activities read");
        expect(activities.activities.map((activity) => activity.name)).toEqual(["Deleting"]);
        expect(activities.unknown).toBe(false);
      } else {
        expect(controlPlane.status.health).toMatchObject({ health });
        // The note that only the role of a control plane of a provider gives.
        expect(controlPlane.status.notes.map((note) => note.code)).toContain("activities-not-written");
      }
      // The rule of a control plane of a provider, by its role: never the kind that the model does not know.
      expect(controlPlane.status.notes.map((note) => note.code)).not.toContain("kind-unknown");
      // The contract of its definition, v1beta2 by the label of the release (P8): the rules that read a field by the
      // contract read it, where a context without one notes that it was not given.
      expect(controlPlane.status.notes).not.toContainEqual({ code: "input-not-given", input: "contract" });
      // The row of the Cluster holds the same object, from which the list reads its unit and its version (P10, P11).
      expect(typeof parts.row.controlPlane === "object" && parts.row.controlPlane?.object).toBe(controlPlane.object);
    },
  );

  it("gives the Cluster of machine-pools Degraded, with its Available True, from the health of its MachinePool (H1)", () => {
    const objects = fixtureSet("machine-pools");
    const index = indexContext(objectsOf(objects, readsOf(namespacesOf(objects))));
    const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
    const row = clusterRowOf(index, cluster, CAPTURE, new StatusMemo());

    expect(cluster.status?.conditions?.find((condition) => condition.type === "Available")?.status).toBe("True");
    expect(row.status.health).toMatchObject({ health: "Degraded" });
  });

  it("finds the Machines of a part by their owner, never by a label whose value can be a hash (SPEC-0001, R3.6)", () => {
    const objects = fixtureSet("healthy");
    const machine = ofKind<KubeObject>(objects, "Machine").find((each) =>
      each.metadata.ownerReferences?.some((owner) => owner.kind === "MachineSet"),
    ) as KubeObject;
    const owner = machine.metadata.ownerReferences?.find((each) => each.kind === "MachineSet");
    const hashed: KubeObject = {
      ...machine,
      metadata: {
        ...machine.metadata,
        name: `${machine.metadata.name}-hashed`,
        labels: { ...machine.metadata.labels, "cluster.x-k8s.io/set-name": "hash-a1b2c3d4e5" },
      },
    };
    const index = indexContext(objectsOf([...objects, hashed], readsOf(namespacesOf(objects))));
    const owned = index.machinesByController.get(
      `${machine.metadata.namespace}/cluster.x-k8s.io/MachineSet/${owner?.name}`,
    );

    expect(names(owned)).toContain(`${machine.metadata.name}-hashed`);
    expect(
      index.machinesByController.has(`${machine.metadata.namespace}/cluster.x-k8s.io/MachineSet/hash-a1b2c3d4e5`),
    ).toBe(false);
  });

  it("keeps apart the objects of two Clusters of one name in two namespaces", () => {
    const objects = fixtureSet("healthy");
    const copies = objects.map((object) => ({ ...object, metadata: { ...object.metadata, namespace: "elsewhere" } }));
    const both = [...objects, ...copies];
    const index = indexContext(objectsOf(both, readsOf(namespacesOf(both))));
    const [own, copy] = ofKind<ClusterObject>(both, "Cluster");
    const ownContext = clusterContextOf(index, own, CAPTURE, new StatusMemo()).context;
    const copyContext = clusterContextOf(index, copy, CAPTURE, new StatusMemo()).context;

    expect(ownContext.machines?.every((machine) => machine.metadata.namespace === "freelens-capi-healthy")).toBe(true);
    expect(copyContext.machines?.every((machine) => machine.metadata.namespace === "elsewhere")).toBe(true);
    expect(ownContext.machines).toHaveLength(3);
    expect(copyContext.machines).toHaveLength(3);
  });
});

describe("an input that is not read (P19, P25)", () => {
  const healthy = fixtureSet("healthy");
  const paused = fixtureSet("paused");
  const both = [...healthy, ...paused];
  const namespaces = namespacesOf(both);

  it("is left out while its namespace is not loaded, never given empty, and the marks show the spinner", () => {
    const reads = readsOf(namespaces, { keys: Object.values(KEYS).filter((key) => key !== KEYS.machines) });
    const [cluster] = ofKind<ClusterObject>(healthy, "Cluster");
    const { context, inputs, pending } = clusterContextOf(
      indexContext(objectsOf(both, reads)),
      cluster,
      CAPTURE,
      new StatusMemo(),
    );

    expect(context.machines).toBeUndefined();
    expect(inputs.machines).toBe("pending");
    expect(pending).toBe(true);
  });

  it("is given to no Cluster of the namespaces of a load refused in one of them, whose activities read Unknown, never Idle", () => {
    const refused: ReadFailure = { refused: true, message: "machines.cluster.x-k8s.io is forbidden" };
    const reads = readsOf(namespaces, { failures: { [KEYS.machines]: [refused] } });
    const index = indexContext(objectsOf(both, reads));

    for (const cluster of ofKind<ClusterObject>(both, "Cluster")) {
      const row = clusterRowOf(index, cluster, CAPTURE, new StatusMemo());
      const { context, inputs, pending } = clusterContextOf(index, cluster, CAPTURE, new StatusMemo());

      expect(context.machines).toBeUndefined();
      expect(inputs.machines).toBe("held");
      expect(pending).toBe(false);
      expect(row.status.activities).toMatchObject({ state: "read", idle: false, unknown: true });
      // The parts of the Cluster, given no Machines either, say so in their results, which the details show.
      for (const part of [context.parts?.controlPlane, ...(context.parts?.machineDeployments ?? [])]) {
        expect(part?.activities).toMatchObject({ state: "read", unknown: true });
        expect(part?.notes).toContainEqual({ code: "input-not-given", input: "machines" });
      }
    }
  });

  it("is given again once a load of that kind ends with no failure", () => {
    const refused: ReadFailure = { refused: true, message: "machines.cluster.x-k8s.io is forbidden" };
    const held = readsOf(namespaces, { failures: { [KEYS.machines]: [refused] } });
    const read = reduceReads(reduceReads(held, { type: "load-started", kind: KEYS.machines, id: 99, namespaces }), {
      type: "load-ended",
      kind: KEYS.machines,
      id: 99,
      overWholeCluster: false,
      followed: true,
      at: CAPTURE,
    });
    const [cluster] = ofKind<ClusterObject>(healthy, "Cluster");

    expect(
      clusterContextOf(indexContext(objectsOf(both, read)), cluster, CAPTURE, new StatusMemo()).inputs.machines,
    ).toBe("given");
  });
});

describe("the objects of a namespace that a store has not loaded (P19)", () => {
  const objects = fixtureSet("healthy");
  const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
  const namespace = cluster.metadata.namespace as string;
  const elsewhere: ClusterObject = {
    ...cluster,
    spec: {
      ...cluster.spec,
      topology: { classRef: { name: "quick-start", namespace: "classes" }, version: "v1.37.0" },
    },
  };
  const classElsewhere = ofKind<KubeObject>(objects, "ClusterClass").map((each) => ({
    ...each,
    metadata: { ...each.metadata, namespace: "classes" },
  }));
  const all = [...objects, ...classElsewhere];

  it("are not in the context when the filter no longer selects their namespace, though the store holds them", () => {
    const reads = reduceReads(readsOf([namespace, "classes"]), {
      type: "filter-changed",
      namespaces: [namespace],
      selectedAll: false,
    });
    const { context, inputs } = clusterContextOf(
      indexContext(objectsOf(all, reads)),
      elsewhere,
      CAPTURE,
      new StatusMemo(),
    );

    expect(context.clusterClass).toBeUndefined();
    expect(inputs.clusterClass).toBe("not-read");
  });

  it("are not in the context before the store has loaded their namespace", () => {
    const reads = readsOf([namespace], { filter: [namespace, "classes"] });
    const { context, inputs, pending } = clusterContextOf(
      indexContext(objectsOf(all, reads)),
      elsewhere,
      CAPTURE,
      new StatusMemo(),
    );

    expect(context.clusterClass).toBeUndefined();
    expect(inputs.clusterClass).toBe("pending");
    expect(pending).toBe(true);
  });
});

describe("the class among the parts of a Cluster (SPEC-0012, P11)", () => {
  const OWN = "freelens-capi-topology-shared-class";
  const SHARED = "freelens-capi-topology-states";
  const objects = fixtureSetWithClass("topology-shared-class");
  const [cluster] = ofKind<ClusterObject>(objects, "Cluster");

  function indexOf(reads: ReadsState, change: Partial<ContextObjects> = {}): ContextIndex {
    return indexContext({ ...objectsOf(objects, reads), ...change });
  }

  function classOf(index: ContextIndex, of = cluster) {
    return clusterPartsOf(index, of, CAPTURE, new StatusMemo()).clusterClass;
  }

  function named(name: string): ClusterObject {
    return {
      ...cluster,
      spec: { ...cluster.spec, topology: { ...cluster.spec.topology, classRef: { name } } },
    } as never;
  }

  it("is the class that the topology names, with its status, in the namespace that it names", () => {
    const found = classOf(indexOf(readsOf([OWN, SHARED])));

    expect(found).toMatchObject({
      object: { kind: "ClusterClass", metadata: { name: "topology-full", namespace: SHARED } },
      status: { health: { health: "Healthy" } },
      pending: false,
    });
  });

  it("is why it is not given: not found, outside the namespaces read, still loading, held back or not served", () => {
    const both = [OWN, SHARED];

    expect(classOf(indexOf(readsOf(both)), named("topology-full"))).toEqual({ unread: "not-found" });
    expect(classOf(indexOf(readsOf([OWN])))).toBe("not-read");
    expect(classOf(indexOf(readsOf([OWN], { filter: both })))).toBe("pending");
    expect(
      classOf(
        indexOf(readsOf(both, { failures: { [KEYS.clusterClasses]: [{ refused: true, message: "forbidden" }] } })),
      ),
    ).toEqual({ unread: "kind-not-read" });
    expect(classOf(indexOf(readsOf(both), { clusterClasses: { key: undefined, items: [] } }))).toEqual({
      unread: "not-served",
    });
  });

  it("is none for a Cluster with no topology", () => {
    const { topology: _, ...spec } = cluster.spec;

    expect(classOf(indexOf(readsOf([OWN, SHARED])), { ...cluster, spec })).toBeUndefined();
  });

  it("is the one that the overview gives, with one result of the model", () => {
    const index = indexOf(readsOf([OWN, SHARED]));
    const memo = new StatusMemo();
    const given = clusterPartsOf(index, cluster, CAPTURE, memo).clusterClass as { status: unknown };
    const overview = clusterObjectsOf(index, cluster, CAPTURE, memo).clusterClass as { status: unknown };

    expect(overview).toEqual(given);
    expect(overview.status).toBe(given.status);
  });
});

describe("the controllers, from the read of the providers (SPEC-0006, P10, P20)", () => {
  const objects = fixtureSet("healthy");
  const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
  const namespace = cluster.metadata.namespace as string;
  const reads = readsOf([namespace]);
  const core = operatorObject("CoreProvider", "cluster-api", "capi-system", "True");
  const docker = operatorObject("InfrastructureProvider", "docker", "capd-system", "False", "DeploymentUnavailable");
  const coreDown = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False", {
    reason: "MinimumReplicasUnavailable",
    since: "2026-12-01T09:00:00Z",
  });

  // The objects of the context with the DevCluster of the Cluster, which its details read as its infrastructure.
  function withInfrastructure(providers: ProvidersObjects | null): ContextObjects {
    const context = objectsOf(objects, reads, providers);

    return {
      ...context,
      infrastructures: new Map([
        [
          DEV_CLUSTER,
          {
            key: KEYS.devClusters,
            items: objects.filter((object) => object.kind === "DevCluster") as never[],
            resolution: DEV_RESOLVED,
          },
        ],
      ]),
    };
  }

  function contextWith(providers: ProvidersObjects | null) {
    return clusterContextOf(indexContext(withInfrastructure(providers)), cluster, CAPTURE, new StatusMemo());
  }

  function partsWith(providers: ProvidersObjects | null) {
    return clusterPartsOf(indexContext(withInfrastructure(providers)), cluster, CAPTURE, new StatusMemo());
  }

  function controllerMarks(status: { readonly freshness: readonly { readonly cause: string }[] }) {
    return status.freshness.filter((mark) => mark.cause === "Controller not available");
  }

  it("are the same from the read of the providers alone, as the page of the providers takes them (SPEC-0016, P4)", () => {
    const down = providersOf(source("deployments", [coreDown]), source("InfrastructureProvider", [docker]));
    const held = providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] }));

    for (const providers of [down, held, READ_NO_DEPLOYMENT, providersOf()]) {
      expect(controllersOf({ providers })).toEqual(indexContext(withInfrastructure(providers)).controllers);
    }
    expect(controllersOf({ providers: down })).toMatchObject({
      state: "given",
      record: { "cluster-api": { available: false }, "infrastructure-docker": { available: false } },
    });
    expect(controllersOf({ providers: held }).state).toBe("held");
    expect(controllersOf({ providers: undefined }).state).toBe("not-read");
  });

  it("come from the Deployments of a provider, by the label of each, with the reason that the cluster wrote", () => {
    const { context, inputs } = contextWith(providersOf(source("deployments", [coreDown])));

    expect(inputs.controllers).toBe("given");
    expect(context.controllers).toEqual({
      "cluster-api": { available: false, since: "2026-12-01T09:00:00Z", reason: "MinimumReplicasUnavailable" },
    });
  });

  it("mark the Cluster of healthy, its MachineDeployment and its Machines for a Deployment of cluster-api not available", () => {
    const parts = partsWith(providersOf(source("deployments", [coreDown])));
    const expected = {
      cause: "Controller not available",
      provider: "cluster-api",
      reason: "MinimumReplicasUnavailable",
      since: expect.objectContaining({ state: "accepted" }),
    };

    expect(controllerMarks(parts.row.status)).toEqual([expected]);
    expect(
      (parts.machineDeployments as readonly { status: { freshness: readonly { cause: string }[] } }[]).flatMap((part) =>
        controllerMarks(part.status),
      ),
    ).toEqual([expected]);
    expect(
      (parts.workerMachines as readonly { status: { freshness: readonly { cause: string }[] } }[]).every(
        (part) => controllerMarks(part.status).length === 1,
      ),
    ).toBe(true);
  });

  it("mark the DevCluster alone for a Deployment of infrastructure-docker not available", () => {
    const parts = partsWith(
      providersOf(
        source("deployments", [
          providerDeployment("capd-controller-manager", "capd-system", "infrastructure-docker", "False"),
        ]),
      ),
    );
    const infrastructure = parts.infrastructure as { status: { freshness: readonly { cause: string }[] } };

    expect(controllerMarks(infrastructure.status)).toHaveLength(1);
    expect(controllerMarks(parts.row.status)).toEqual([]);
  });

  it("are not available, with no instant and the reason that no replica runs, for a Deployment that writes Available True with no available replica (H20)", () => {
    const scaledDown = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "True");
    const zero = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "True", {
      availableReplicas: 0,
    });
    const running = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "True", {
      availableReplicas: 1,
    });

    expect(contextWith(providersOf(source("deployments", [scaledDown]))).context.controllers).toEqual({
      "cluster-api": { available: false, reason: "no replica runs" },
    });
    expect(contextWith(providersOf(source("deployments", [zero]))).context.controllers).toEqual({
      "cluster-api": { available: false, reason: "no replica runs" },
    });
    expect(contextWith(providersOf(source("deployments", [running]))).context.controllers).toEqual({
      "cluster-api": { available: true, since: "2026-12-01T09:00:00Z" },
    });
    expect(controllerMarks(partsWith(providersOf(source("deployments", [scaledDown]))).row.status)).toEqual([
      {
        cause: "Controller not available",
        provider: "cluster-api",
        since: { state: "absent" },
        reason: "no replica runs",
      },
    ]);
  });

  it("are not known for a Deployment that writes no Available, and the model notes them and marks nothing", () => {
    const row = clusterRowOf(
      indexContext(
        objectsOf(
          objects,
          reads,
          providersOf(
            source("deployments", [
              providerDeployment("capi-controller-manager", "capi-system", "cluster-api", undefined),
            ]),
          ),
        ),
      ),
      cluster,
      CAPTURE,
      new StatusMemo(),
    );

    expect(controllerMarks(row.status)).toEqual([]);
    expect(row.status.notes).toContainEqual({ code: "controller-unknown", provider: "cluster-api" });
  });

  it("take, of two Deployments of one provider, the later transition while both are available, and the earlier False while one is not", () => {
    const one = providerDeployment("a", "capi-system", "cluster-api", "True", {
      availableReplicas: 1,
      since: "2026-12-01T08:00:00Z",
    });
    const two = providerDeployment("b", "capi-system", "cluster-api", "True", {
      availableReplicas: 1,
      since: "2026-12-01T09:00:00Z",
    });
    const down = providerDeployment("c", "capi-system", "cluster-api", "False", { since: "2026-12-01T07:00:00Z" });
    const unknown = providerDeployment("d", "capi-system", "cluster-api", undefined);
    const scaled = providerDeployment("e", "capi-system", "cluster-api", "True");

    expect(contextWith(providersOf(source("deployments", [one, two]))).context.controllers).toEqual({
      "cluster-api": { available: true, since: "2026-12-01T09:00:00Z" },
    });
    expect(contextWith(providersOf(source("deployments", [one, down, scaled]))).context.controllers).toEqual({
      "cluster-api": {
        available: false,
        since: "2026-12-01T07:00:00Z",
        reason: "MinimumReplicasUnavailable; no replica runs",
      },
    });
    const later = providerDeployment("f", "capi-system", "cluster-api", "False", {
      since: "2026-12-01T08:30:00Z",
      reason: "ProgressDeadlineExceeded",
    });

    expect(contextWith(providersOf(source("deployments", [later, down]))).context.controllers).toEqual({
      "cluster-api": {
        available: false,
        since: "2026-12-01T07:00:00Z",
        reason: "MinimumReplicasUnavailable; ProgressDeadlineExceeded",
      },
    });
    expect(contextWith(providersOf(source("deployments", [one, unknown]))).context.controllers).toEqual({
      "cluster-api": { available: "unknown" },
    });
  });

  it("take a Deployment not available over one not known (P10)", () => {
    const down = providerDeployment("c", "capi-system", "cluster-api", "False", { since: "2026-12-01T07:00:00Z" });
    const unknown = providerDeployment("d", "capi-system", "cluster-api", undefined);

    // Not known while none is not available and one is not known: a Deployment not available wins.
    expect(contextWith(providersOf(source("deployments", [down, unknown]))).context.controllers).toEqual({
      "cluster-api": { available: false, since: "2026-12-01T07:00:00Z", reason: "MinimumReplicasUnavailable" },
    });
  });

  it("say each reason once for one provider, and take an `Available` `Unknown` as not known, never not available (P10)", () => {
    const one = providerDeployment("a", "capi-system", "cluster-api", "True", {
      availableReplicas: 1,
      since: "2026-12-01T08:00:00Z",
    });
    const down = providerDeployment("c", "capi-system", "cluster-api", "False", { since: "2026-12-01T07:00:00Z" });
    const downToo = providerDeployment("g", "capi-system", "cluster-api", "False", { since: "2026-12-01T08:00:00Z" });
    const statusUnknown = providerDeployment("h", "capi-system", "cluster-api", "Unknown", {
      reason: "DeadlineExceeded",
      since: "2026-12-01T06:00:00Z",
    });

    // One provider, several Deployments: each reason once.
    expect(contextWith(providersOf(source("deployments", [downToo, down]))).context.controllers).toEqual({
      "cluster-api": { available: false, since: "2026-12-01T07:00:00Z", reason: "MinimumReplicasUnavailable" },
    });
    // `Available` with another status than `True` or `False` is not known.
    expect(contextWith(providersOf(source("deployments", [one, statusUnknown]))).context.controllers).toEqual({
      "cluster-api": { available: "unknown" },
    });
  });

  it("take the Deployment over the object of the operator of the same provider", () => {
    const scaled = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "True");
    const { context } = contextWith(
      providersOf(
        source("deployments", [scaled]),
        source("CoreProvider", [core]),
        source("InfrastructureProvider", [docker]),
      ),
    );

    expect(context.controllers).toEqual({
      "cluster-api": { available: false, reason: "no replica runs" },
      "infrastructure-docker": { available: false, since: "2025-12-31T23:00:00Z", reason: "DeploymentUnavailable" },
    });
  });

  it("come from the object of the operator while the Deployments are refused, the others noted as not known", () => {
    const row = clusterRowOf(
      indexContext(
        objectsOf(
          objects,
          reads,
          providersOf(
            source("deployments", [], { state: "held", failures: [REFUSAL] }),
            source("CoreProvider", [core]),
          ),
        ),
      ),
      cluster,
      CAPTURE,
      new StatusMemo(),
    );
    const { context, inputs } = contextWith(
      providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] }), source("CoreProvider", [core])),
    );

    expect(inputs.controllers).toBe("held");
    expect(context.controllers).toEqual({ "cluster-api": { available: true, since: "2025-12-31T23:00:00Z" } });
    expect(controllerMarks(row.status)).toEqual([]);
  });

  it("are held back, with every controller noted as not known and no mark, when every source is refused or failed", () => {
    const held = (failure = REFUSAL) => ({ state: "held" as const, failures: [failure] });
    const both = providersOf(
      source("deployments", [coreDown], held()),
      source("CoreProvider", [core], held({ refused: false, message: "timeout" })),
    );
    const namespaceRefused = providersOf(
      source("deployments", [coreDown], {
        state: "held",
        failures: [REFUSAL],
        cover: { over: "namespaces", namespaces: ["capi-system"], after: [] },
      }),
    );

    for (const providers of [both, namespaceRefused]) {
      const parts = partsWith(providers);
      const { inputs, context } = contextWith(providers);

      expect(inputs.controllers).toBe("held");
      expect(context.controllers).toEqual({});
      expect(controllerMarks(parts.row.status)).toEqual([]);
      expect(parts.row.status.notes).toContainEqual({ code: "controller-unknown", provider: "cluster-api" });
    }
  });

  it("hold back a kind of the operator that is refused alone, the other kinds and the Deployments still giving theirs", () => {
    const { context, inputs } = contextWith(
      providersOf(
        source("deployments", [coreDown]),
        source("CoreProvider", [], { state: "held", failures: [REFUSAL] }),
        source("InfrastructureProvider", [docker]),
      ),
    );
    const parts = partsWith(
      providersOf(
        source("deployments", [coreDown]),
        source("CoreProvider", [], { state: "held", failures: [REFUSAL] }),
        source("InfrastructureProvider", [docker]),
      ),
    );

    expect(inputs.controllers).toBe("held");
    expect(Object.keys(context.controllers ?? {}).sort()).toEqual(["cluster-api", "infrastructure-docker"]);
    expect(controllerMarks(parts.row.status)).toHaveLength(1);
    expect(controllerMarks((parts.infrastructure as { status: ObjectStatusLike }).status)).toHaveLength(1);
  });

  it("are given from a read that the host does not follow, with its marks and its time", () => {
    const providers = providersOf(source("deployments", [coreDown], { notFollowed: true, readAt: 5_000 }));
    const index = indexContext(objectsOf(objects, reads, providers));
    const row = clusterRowOf(index, cluster, CAPTURE, new StatusMemo());

    expect(clusterContextOf(index, cluster, CAPTURE, new StatusMemo()).inputs.controllers).toBe("given");
    expect(controllerMarks(row.status)).toHaveLength(1);
    expect(row.controllersReadOnce).toBe(5_000);
  });

  it("are given from the namespaces that a read namespace by namespace reached, the others noted as not known, never available", () => {
    const providers = providersOf(
      source("deployments", [coreDown], {
        cover: { over: "namespaces", namespaces: ["capi-system"], after: [REFUSAL] },
      }),
    );
    const parts = partsWith(providers);

    expect(controllerMarks(parts.row.status)).toHaveLength(1);
    expect(contextWith(providers).context.controllers).toEqual({
      "cluster-api": { available: false, since: "2026-12-01T09:00:00Z", reason: "MinimumReplicasUnavailable" },
    });
    expect((parts.infrastructure as { status: ObjectStatusLike }).status.notes).toContainEqual({
      code: "controller-unknown",
      provider: "infrastructure-docker",
    });
  });

  it("are not given yet while a source of the read loads, and the marks of the Cluster and of its Machines wait", () => {
    const providers = providersOf(source("deployments", [], { state: "pending" }), source("CoreProvider", [core]));
    const parts = partsWith(providers);
    const { context, inputs, pending } = contextWith(providers);

    expect(inputs.controllers).toBe("pending");
    expect(context.controllers).toBeUndefined();
    expect(pending).toBe(true);
    expect((parts.workerMachines as readonly { pending: boolean }[]).every((machine) => machine.pending)).toBe(true);
  });

  it("are not given yet before the read has built its stores", () => {
    expect(contextWith(providersOf()).inputs.controllers).toBe("pending");
  });

  it("are one value with one version for the context of a list and for that of a view of one Cluster on the same objects", () => {
    const providers = providersOf(source("deployments", [coreDown]), source("CoreProvider", [core]));
    const list = indexContext(objectsOf(objects, reads, providers));
    const own = indexContext({ ...objectsOf(objects, readsOf([namespace]), providers) });

    expect(own.controllers).toEqual(list.controllers);
    expect(clusterContextOf(own, cluster, CAPTURE, new StatusMemo()).key).toBe(
      clusterContextOf(list, cluster, CAPTURE, new StatusMemo()).key,
    );
  });

  it("are not read by a context with no read of the providers, which the model notes as not read", () => {
    const row = clusterRowOf(indexContext(objectsOf(objects, reads, null)), cluster, CAPTURE, new StatusMemo());

    expect(contextWith(null).inputs.controllers).toBe("not-read");
    expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "controllers" });
  });
});

type ObjectStatusLike = {
  readonly freshness: readonly { readonly cause: string }[];
  readonly notes: readonly unknown[];
};

describe("the key of a result (SPEC-0003, How a view uses it)", () => {
  const objects = fixtureSet("healthy");
  const paused = fixtureSet("paused");
  const all = [...objects, ...paused];
  const reads = readsOf(namespacesOf(all));
  const [cluster] = ofKind<ClusterObject>(objects, "Cluster");

  function keyWith(changed: readonly KubeObjectData[], operator: readonly OperatorProviderObject[] = []): string {
    return clusterContextOf(
      indexContext(
        objectsOf(
          changed,
          reads,
          operator.length > 0 ? providersOf(source("CoreProvider", operator)) : READ_NO_DEPLOYMENT,
        ),
      ),
      cluster,
      CAPTURE,
      new StatusMemo(),
    ).key;
  }

  function withVersion(object: KubeObject, resourceVersion: string): KubeObject {
    return { ...object, metadata: { ...object.metadata, resourceVersion } };
  }

  it("changes with the resourceVersion of any object of the context, and with nothing of another Cluster", () => {
    const base = keyWith(all);
    const machine = ofKind<KubeObject>(objects, "Machine")[0];
    const otherMachine = ofKind<KubeObject>(paused, "Machine")[0];

    expect(keyWith(all.map((object) => (object === machine ? withVersion(machine, "2") : object)))).not.toBe(base);
    expect(keyWith(all.map((object) => (object === otherMachine ? withVersion(otherMachine, "2") : object)))).toBe(
      base,
    );
    expect(keyWith([...all])).toBe(base);
  });

  it("changes with the version of the controllers", () => {
    const core: OperatorProviderObject = {
      apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
      kind: "CoreProvider",
      metadata: hostMetadata({
        name: "cluster-api",
        namespace: "freelens-capi-healthy",
        uid: "core",
        resourceVersion: "1",
      }),
    };
    const changed = { ...core, metadata: hostMetadata({ ...core.metadata, resourceVersion: "2" }) };

    expect(keyWith(all, [core])).not.toBe(keyWith(all, [changed]));
  });

  it("changes with whether a ClusterResourceSet reaches the Cluster of a binding, alone (SPEC-0014, P6)", () => {
    const [set] = ofKind<KubeObjectData>(objects, "ClusterResourceSet");
    const [binding] = ofKind<ClusterResourceSetBindingObject>(objects, "ClusterResourceSetBinding");
    const keyOf = (reached?: boolean) => contextKeyOf(set, { now: CAPTURE, bindings: [{ binding, reached }] }, "1");

    expect(new Set([keyOf(true), keyOf(false), keyOf()]).size).toBe(3);
    expect(keyOf(false)).toBe(keyOf(false));
  });

  it("keeps a result until the time that it names, then computes it again", () => {
    const provisioning = fixtureSet("provisioning");
    const index = indexContext(objectsOf(provisioning, readsOf(namespacesOf(provisioning))));
    const [cluster] = ofKind<ClusterObject>(provisioning, "Cluster");
    const memo = new StatusMemo();
    const first = clusterRowOf(index, cluster, CAPTURE, memo);
    const computed = memo.computed;
    const changesAt = first.status.changesAt as number;

    expect(changesAt).toBeGreaterThan(CAPTURE);
    expect(clusterRowOf(index, cluster, changesAt - 1, memo).status).toBe(first.status);
    expect(memo.computed).toBe(computed);
    expect(clusterRowOf(index, cluster, changesAt, memo).status).not.toBe(first.status);
    expect(memo.computed).toBeGreaterThan(computed);
  });
});

describe("the indexes of the context", () => {
  it("are built once for each change of the stores, and the context of every row reads them, never the stores", () => {
    const objects = [...fixtureSet("healthy"), ...fixtureSet("paused"), ...fixtureSet("upgrading")];
    const contextObjects = objectsOf(objects, readsOf(namespacesOf(objects)));
    let reads = 0;
    const counted: ContextObjects = {
      ...contextObjects,
      machines: {
        key: contextObjects.machines.key,
        get items() {
          reads++;
          return contextObjects.machines.items;
        },
      },
    };
    const index = indexContext(counted);
    const afterIndex = reads;

    for (const cluster of ofKind<ClusterObject>(objects, "Cluster"))
      clusterRowOf(index, cluster, CAPTURE, new StatusMemo());

    expect(afterIndex).toBe(1);
    expect(reads).toBe(afterIndex);
  });

  it("are keyed on the version of every object they read and on how each reference resolves, never on an array", () => {
    const objects = fixtureSet("healthy");
    const contextObjects = objectsOf(objects, readsOf(namespacesOf(objects)));
    const versions = contextVersions(contextObjects);
    const [machine, ...others] = contextObjects.machines.items;
    const withMachines = (items: readonly KubeObjectData[]): ContextObjects => ({
      ...contextObjects,
      machines: { ...contextObjects.machines, items: items as never[] },
    });
    const kcp = contextObjects.controlPlanes.get(KCP) as NonNullable<
      ReturnType<typeof contextObjects.controlPlanes.get>
    >;

    // The same objects in a new array are the same key; a new version, an object more or less, are another.
    expect(contextVersions(withMachines([machine, ...others]))).toBe(versions);
    expect(
      contextVersions(
        withMachines([
          { ...machine, metadata: { ...machine.metadata, resourceVersion: "changed" } } as never,
          ...others,
        ]),
      ),
    ).not.toBe(versions);
    expect(contextVersions(withMachines(others))).not.toBe(versions);
    expect(
      contextVersions({
        ...contextObjects,
        controlPlanes: new Map([[KCP, { ...kcp, resolution: { state: "unresolved", reason: "refused" } as never }]]),
      }),
    ).not.toBe(versions);
  });

  it("are keyed on the gate of the read of the TenantControlPlanes and on the key of their store, and not on their objects, which no index holds (SPEC-0028, P16)", () => {
    const objects = fixtureSet("kamaji-healthy");
    const contextObjects = objectsOf(objects, readsOf(namespacesOf(objects)));
    const [tenant] = ofKind<KubeObjectData>(objects, "TenantControlPlane");
    const key = "/apis/kamaji.clastix.io/v1alpha1/tenantcontrolplanes#1";
    const withTenants = (tenants: ContextObjects["tenants"]): ContextObjects => ({ ...contextObjects, tenants });
    const served = contextVersions(withTenants({ gate: "served", key, items: [tenant] }));

    // No tenants, each gate, and a store built or not, are each another key.
    expect(
      new Set([
        contextVersions(contextObjects),
        contextVersions(withTenants({ gate: "not-enabled", key: undefined, items: [] })),
        contextVersions(withTenants({ gate: "pending", key: undefined, items: [] })),
        contextVersions(withTenants({ gate: "not-served", key: undefined, items: [] })),
        contextVersions(withTenants({ gate: "not-in-discovery", key: undefined, items: [] })),
        contextVersions(withTenants({ gate: "served", key: undefined, items: [] })),
        served,
      ]).size,
    ).toBe(7);
    // A TenantControlPlane that changes, comes or goes builds no index again: the views read the store itself.
    expect(
      contextVersions(
        withTenants({
          gate: "served",
          key,
          items: [{ ...tenant, metadata: { ...tenant.metadata, resourceVersion: "changed" } } as never],
        }),
      ),
    ).toBe(served);
    expect(contextVersions(withTenants({ gate: "served", key, items: [] }))).toBe(served);
  });
});

describe("the parts of a Cluster in its details (P17)", () => {
  const DEV = "infrastructure.cluster.x-k8s.io/DevCluster";
  const DEV_RESOLVED: ResolvedReference = {
    state: "resolved",
    reference: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "" },
    apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    plural: "devclusters",
    contract: "v1beta2",
    provider: "infrastructure-docker",
  };
  const DEV_KEY = "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclusters";

  // The objects of a state, with the kind of its infrastructure cluster, read in the namespaces of the state.
  function partsOf(objects: readonly KubeObjectData[]) {
    const reads = readsOf(namespacesOf(objects), { keys: [...Object.values(KEYS), DEV_KEY] });
    const contextObjects: ContextObjects = {
      ...objectsOf(objects, reads),
      infrastructures: new Map([
        [
          DEV,
          {
            key: DEV_KEY,
            items: objects.filter((object) => object.kind === "DevCluster") as never[],
            resolution: DEV_RESOLVED,
          },
        ],
      ]),
    };
    const cluster = objects.find((object) => object.kind === "Cluster") as ClusterObject;

    return clusterPartsOf(indexContext(contextObjects), cluster, CAPTURE, new StatusMemo());
  }

  // A worker Machine that the Cluster owns, from a Machine of the set, with the labels that the controller gives it.
  function ownedMachine(objects: readonly KubeObject[], name: string, labels: Record<string, string> = {}): KubeObject {
    const [machine] = ofKind<KubeObject>(objects, "Machine");
    const cluster = ofKind<ClusterObject>(objects, "Cluster")[0].metadata.name;
    const copy = structuredClone(machine) as unknown as { metadata: Record<string, unknown> };

    copy.metadata.name = name;
    copy.metadata.labels = { [NAMES_LABEL]: cluster, ...labels };
    copy.metadata.ownerReferences = [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: cluster }];
    return copy as unknown as KubeObject;
  }

  it("are the MachineSets that the Cluster owns, apart from those of its MachineDeployments", () => {
    const parts = partsOf(fixtureSet("machine-without-node"));

    expect(
      typeof parts.machineSets === "string"
        ? parts.machineSets
        : names(parts.machineSets.map((part) => part.object as never)),
    ).toEqual(["freelens-capi-without-node-without-node"]);
    expect(
      typeof parts.machineDeployments === "string"
        ? parts.machineDeployments
        : names(parts.machineDeployments.map((part) => part.object as never)),
    ).toEqual(["freelens-capi-without-node-md-0-glbqj"]);
  });

  it("are the worker Machines that the Cluster owns, and not those of its control plane or of a MachinePool", () => {
    const objects = fixtureSet("machine-without-node");
    const parts = partsOf([
      ...objects,
      ownedMachine(objects, "a-stand-alone-worker"),
      ownedMachine(objects, "of-the-control-plane", { "cluster.x-k8s.io/control-plane": "" }),
      ownedMachine(objects, "of-a-pool", { "cluster.x-k8s.io/pool-name": "a-pool" }),
    ]);

    expect(
      typeof parts.workerMachines === "string"
        ? parts.workerMachines
        : parts.workerMachines.map((part) => part.object.metadata.name),
    ).toEqual(["a-stand-alone-worker"]);
  });

  it("are the control plane Machines of a Cluster that names no control plane, and none for one that names it", () => {
    const objects = fixtureSet("without-topology");
    const unnamed = objects.map((object) => {
      if (object.kind !== "Cluster") return object;

      const copy = structuredClone(object) as unknown as { spec: Record<string, unknown> };

      delete copy.spec.controlPlaneRef;
      return copy as unknown as KubeObject;
    });
    const parts = partsOf(unnamed);
    const expected = ofKind<KubeObject>(objects, "Machine")
      .filter((machine) => machine.metadata.labels?.["cluster.x-k8s.io/control-plane"] !== undefined)
      .map((machine) => machine.metadata.name);

    expect(parts.controlPlane).toBeUndefined();
    expect(
      typeof parts.controlPlaneMachines === "string" || parts.controlPlaneMachines === undefined
        ? parts.controlPlaneMachines
        : parts.controlPlaneMachines.map((part) => part.object.metadata.name),
    ).toEqual(expected);
    expect(partsOf(objects).controlPlaneMachines).toBeUndefined();
  });

  it("are the infrastructure cluster, with the role and the contract that its reference gives, or how it is not read", () => {
    const objects = fixtureSet("healthy");
    const parts = partsOf(objects);
    const devCluster = ofKind<KubeObject>(objects, "DevCluster")[0];

    expect(typeof parts.infrastructure === "object" ? parts.infrastructure.object : parts.infrastructure).toBe(
      devCluster,
    );
    expect(typeof parts.infrastructure === "object" ? parts.infrastructure.status.health.health : undefined).toBe(
      "Healthy",
    );
    // An infrastructure cluster that the Cluster names and that is not in its namespace, which was read.
    expect(partsOf(objects.filter((object) => object.kind !== "DevCluster")).infrastructure).toBe("not-read");
  });

  it("show the spinner while their Machines are loading", () => {
    const objects = fixtureSet("machine-without-node");
    const reads = readsOf(namespacesOf(objects), { keys: Object.values(KEYS).filter((key) => key !== KEYS.machines) });
    const parts = clusterPartsOf(
      indexContext(objectsOf(objects, reads)),
      ofKind<ClusterObject>(objects, "Cluster")[0],
      CAPTURE,
      new StatusMemo(),
    );

    expect(
      typeof parts.machineSets === "string" ? parts.machineSets : parts.machineSets.map((part) => part.pending),
    ).toEqual([true]);
  });
});

describe("the key of the indexes and the infrastructure clusters", () => {
  it("changes with the objects of an infrastructure cluster and with how its reference resolves", () => {
    const objects = fixtureSet("healthy");
    const contextObjects = objectsOf(objects, readsOf(namespacesOf(objects)));
    const devClusters = ofKind<KubeObject>(objects, "DevCluster");
    const resolution: ResolvedReference = {
      state: "resolved",
      reference: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "" },
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      plural: "devclusters",
      contract: "v1beta2",
      provider: "infrastructure-docker",
    };
    const withDev = (items: readonly KubeObject[], resolved: ResolvedReference = resolution): ContextObjects => ({
      ...contextObjects,
      infrastructures: new Map([
        [
          "infrastructure.cluster.x-k8s.io/DevCluster",
          { key: "/apis/devclusters", items: items as never[], resolution: resolved },
        ],
      ]),
    });
    const versions = contextVersions(withDev(devClusters));

    expect(contextVersions(withDev([...devClusters]))).toBe(versions);
    expect(contextVersions(withDev([]))).not.toBe(versions);
    expect(contextVersions(withDev(devClusters, { ...resolution, state: "pending" } as never))).not.toBe(versions);
  });
});

// The key of the Clusters, which the pages of the other kinds read beside the kinds of the list of the Clusters.
const CLUSTERS = "/apis/cluster.x-k8s.io/v1beta2/clusters";
const EVERY_KEY = [...Object.values(KEYS), CLUSTERS];

describe("the row of a MachinePool of its own list (SPEC-0010, What the view reads; SPEC-0003, P10)", () => {
  const POOL_NAME = "cluster.x-k8s.io/pool-name";

  // The objects of the context as the page of the MachinePools gives them: those of the list of the Clusters, and the
  // Clusters, which the model of a pool takes as its `cluster`.
  function poolObjects(
    objects: readonly KubeObjectData[],
    reads: ReadsState,
    options: { clustersKey?: string | undefined; providers?: ProvidersObjects } = {},
  ): ContextObjects {
    return {
      ...objectsOf(objects, reads, options.providers ?? READ_NO_DEPLOYMENT),
      clusters: {
        key: "clustersKey" in options ? options.clustersKey : CLUSTERS,
        items: objects.filter((object) => object.kind === "Cluster") as never[],
      },
    };
  }

  function poolOf(objects: readonly KubeObjectData[]): MachinePoolObject {
    return ofKind<MachinePoolObject>(objects as KubeObject[], "MachinePool")[0];
  }

  it.each([
    ["machine-pools", { "freelens-capi-machine-pools-mp-0-th24z": "Unhealthy" }],
    ["machine-pool-without-machines", { "freelens-capi-pool-without-machines-mp-0-th24z": "Unknown" }],
    ["no-status", { "freelens-capi-no-status-mp-0": "Unknown" }],
    [
      // The set of SPEC-0010, P12: no pool of it has Machines, and one is deleting, with no health.
      "machine-pool-states",
      {
        "freelens-capi-pool-states-scaling-up-k7v2m": "Unknown",
        "freelens-capi-pool-states-autoscaled": "Unknown",
        "freelens-capi-pool-states-two-versions-b5n8k": "Unknown",
        "freelens-capi-pool-states-many": "Unknown",
        "freelens-capi-pool-states-removed-w4f6j": "none",
        "freelens-capi-pool-states-paused": "Unknown",
        "freelens-capi-pool-states-provisioning": "Unknown",
        "freelens-capi-pool-states-no-machine-yet": "Unknown",
      },
    ],
  ])("gives each pool of %s the same status as the part of the row of its Cluster", (state, healths) => {
    const objects = fixtureSet(state);
    const pools = ofKind<MachinePoolObject>(objects as KubeObject[], "MachinePool");

    expect(pools.map((pool) => pool.metadata.name).sort()).toEqual(Object.keys(healths).sort());
    for (const pool of pools) {
      expectAsItsPart(objects, pool, (healths as Record<string, string>)[pool.metadata.name]);
    }
  });

  // The row of a pool of its own list, against the part of the row of its Cluster.
  function expectAsItsPart(objects: readonly KubeObject[], pool: MachinePoolObject, health: string): void {
    const index = indexContext(poolObjects(objects, readsOf(namespacesOf(objects), { keys: EVERY_KEY })));
    const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
    const row = machinePoolRowOf(index, pool, CAPTURE, new StatusMemo());
    const parts = clusterContextOf(index, cluster, CAPTURE, new StatusMemo()).parts.machinePools;
    const part = typeof parts === "string" ? undefined : parts.find((each) => each.object === pool);

    expect(part).toBeDefined();
    expect(row.status).toEqual(part?.status);
    expect(row.status.health).toMatchObject({ health });
    expect(row.pool).toBe(pool);
    expect(row.cluster).toEqual({ object: cluster });
    expect(row.inputs).toEqual({ cluster: "given", machines: "given", healthChecks: "given", controllers: "given" });
    expect(row.pending).toBe(false);
    expect(row.conditions.state).toBe("read");
  }

  it("gives the pool of machine-pool-without-machines the note of the model, and the pool of machine-pools none", () => {
    const noted = (state: string) => {
      const objects = fixtureSet(state);
      const index = indexContext(poolObjects(objects, readsOf(namespacesOf(objects), { keys: EVERY_KEY })));

      return machinePoolRowOf(index, poolOf(objects), CAPTURE, new StatusMemo()).status.notes.map((note) => note.code);
    };

    expect(noted("machine-pool-without-machines")).toContain("no-machine");
    expect(noted("machine-pools")).not.toContain("no-machine");
  });

  it.each([
    ["machines", KEYS.machines],
    ["cluster", CLUSTERS],
    ["healthChecks", KEYS.healthChecks],
  ] as const)("is pending while the %s of its namespace load, with no mark computed without them", (input, key) => {
    const objects = fixtureSet("machine-pools");
    const reads = readsOf(namespacesOf(objects), { keys: EVERY_KEY.filter((each) => each !== key) });
    const row = machinePoolRowOf(indexContext(poolObjects(objects, reads)), poolOf(objects), CAPTURE, new StatusMemo());

    expect(row.pending).toBe(true);
    expect(row.inputs[input]).toBe("pending");
    if (input === "cluster") expect(row.cluster).toBe("pending");
  });

  it("is pending while the read of the providers has not answered", () => {
    const objects = fixtureSet("machine-pools");
    const index = indexContext(
      poolObjects(objects, readsOf(namespacesOf(objects), { keys: EVERY_KEY }), {
        providers: providersOf(source("deployments", [], { state: "pending" })),
      }),
    );
    const row = machinePoolRowOf(index, poolOf(objects), CAPTURE, new StatusMemo());

    expect(row.inputs.controllers).toBe("pending");
    expect(row.pending).toBe(true);
  });

  it("gives no Machines when they were not read, and the model notes it, never a pool with no Machines", () => {
    const objects = fixtureSet("machine-pool-without-machines");
    const refused: ReadFailure = { refused: true, message: "machines.cluster.x-k8s.io is forbidden" };
    const reads = readsOf(namespacesOf(objects), { keys: EVERY_KEY, failures: { [KEYS.machines]: [refused] } });
    const row = machinePoolRowOf(indexContext(poolObjects(objects, reads)), poolOf(objects), CAPTURE, new StatusMemo());

    expect(row.inputs.machines).toBe("held");
    expect(row.pending).toBe(false);
    expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "machines" });
    expect(row.status.notes.map((note) => note.code)).not.toContain("no-machine");
    expect(row.status.health).toMatchObject({ health: "Unknown" });
  });

  it("tells a Cluster that is not found, not read and not served apart, and gives the model none", () => {
    const objects = fixtureSet("machine-pools") as KubeObjectData[];
    const namespaces = namespacesOf(objects);
    const pool = poolOf(objects);
    const read = readsOf(namespaces, { keys: EVERY_KEY });
    const rowWith = (contextObjects: ContextObjects, of: MachinePoolObject = pool) =>
      machinePoolRowOf(indexContext(contextObjects), of, CAPTURE, new StatusMemo());
    const elsewhere = { ...pool, spec: { ...pool.spec, clusterName: "another" } };
    const notFound = rowWith(
      poolObjects(
        objects.map((object) => (object === pool ? elsewhere : object)),
        read,
      ),
      elsewhere,
    );
    const notRead = rowWith(poolObjects(objects, readsOf(namespaces, { keys: EVERY_KEY, filter: ["elsewhere"] })));
    const notServed = rowWith(poolObjects(objects, read, { clustersKey: undefined }));

    expect(notFound.cluster).toBe("not-found");
    expect(notRead.cluster).toBe("not-read");
    expect(notServed.cluster).toBe("not-served");
    for (const row of [notFound, notRead, notServed]) {
      expect(row.inputs.cluster).toBe("not-read");
      expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "cluster" });
    }
  });

  it("leaves out a Machine that carries the label of the pool and has another controller", () => {
    const objects = fixtureSet("machine-pools");
    const pool = poolOf(objects);
    const [own] = (objects as KubeObjectData[]).filter(
      (object) => object.kind === "Machine" && object.metadata.labels?.[POOL_NAME] === pool.metadata.name,
    );
    const stranger: KubeObjectData = {
      ...own,
      metadata: {
        ...own.metadata,
        name: "stranger",
        ownerReferences: [
          { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachineSet", name: "a-set", controller: true },
        ],
      },
    } as KubeObjectData;
    const rowOf = (all: readonly KubeObjectData[], memo = new StatusMemo()) => {
      machinePoolRowOf(
        indexContext(poolObjects(all, readsOf(namespacesOf(all), { keys: EVERY_KEY }))),
        pool,
        CAPTURE,
        memo,
      );
      return memo;
    };

    expect(own).toBeDefined();
    // The stranger changes nothing of the key of the result: with the same memo, nothing is computed again.
    const memo = rowOf(objects);

    expect(memo.computed).toBe(1);
    rowOf([...objects, stranger], memo);
    expect(memo.computed).toBe(1);
    // A Machine that the pool controls does: the result is computed again.
    const second = { ...own, metadata: { ...own.metadata, name: "second" } } as KubeObjectData;

    rowOf([...objects, second], memo);
    expect(memo.computed).toBe(2);
  });

  it("finds the Machines of a pool whose name is longer than 63 characters by their owner references", () => {
    const objects = fixtureSet("machine-pools") as KubeObjectData[];
    const pool = poolOf(objects);
    const long = `${"a-long-name-of-a-machine-pool-".repeat(3)}mp-0`;
    const renamed = { ...pool, metadata: { ...pool.metadata, name: long } } as MachinePoolObject;
    const all = objects.map((object) => {
      if (object === pool) return renamed;
      if (object.kind !== "Machine" || object.metadata.labels?.[POOL_NAME] !== pool.metadata.name) return object;
      // The label holds a hash of a name that it cannot hold; the owner reference holds the name.
      return {
        ...object,
        metadata: {
          ...object.metadata,
          labels: { ...object.metadata.labels, [POOL_NAME]: "hash-0123456789" },
          ownerReferences: object.metadata.ownerReferences?.map((owner) =>
            owner.kind === "MachinePool" ? { ...owner, name: long } : owner,
          ),
        },
      } as KubeObjectData;
    });
    const index = indexContext(poolObjects(all, readsOf(namespacesOf(all), { keys: EVERY_KEY })));
    const row = machinePoolRowOf(index, renamed, CAPTURE, new StatusMemo());

    expect(long.length).toBeGreaterThan(63);
    expect(row.inputs.machines).toBe("given");
    expect(row.status.notes.map((note) => note.code)).not.toContain("no-machine");
    expect(row.status.health).toMatchObject({ health: "Unhealthy" });
  });

  it("keeps the result while its key holds, and computes it again when a Machine of the pool changes", () => {
    const objects = fixtureSet("machine-pools") as KubeObjectData[];
    const pool = poolOf(objects);
    const memo = new StatusMemo();
    const reads = readsOf(namespacesOf(objects), { keys: EVERY_KEY });
    const bumped = objects.map((object) =>
      object.kind === "Machine" && object.metadata.labels?.[POOL_NAME] === pool.metadata.name
        ? ({ ...object, metadata: hostMetadata({ ...object.metadata, resourceVersion: "2" }) } as KubeObjectData)
        : object,
    );

    machinePoolRowOf(indexContext(poolObjects(objects, reads)), pool, CAPTURE, memo);
    machinePoolRowOf(indexContext(poolObjects(objects, reads)), pool, CAPTURE, memo);
    expect(memo.computed).toBe(1);
    machinePoolRowOf(indexContext(poolObjects(bumped, reads)), pool, CAPTURE, memo);
    expect(memo.computed).toBe(2);
  });

  it("gives the details of the pool the Machines that it controls, and none for a label alone (P9)", () => {
    const objects = fixtureSet("machine-pools") as KubeObjectData[];
    const pool = poolOf(objects);
    const [own] = objects.filter(
      (object) => object.kind === "Machine" && object.metadata.labels?.[POOL_NAME] === pool.metadata.name,
    );
    const withOwners = (name: string, ownerReferences: KubeObjectData["metadata"]["ownerReferences"]) =>
      ({ ...own, metadata: { ...own.metadata, name, ownerReferences } }) as KubeObjectData;
    const other = { ...pool, metadata: { ...pool.metadata, namespace: "elsewhere" } } as MachinePoolObject;
    const all = [
      ...objects,
      other,
      withOwners("orphan", []),
      withOwners("stranger", [
        { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachinePool", name: "b", controller: true },
      ]),
      // An owner that is not the controller of the Machine.
      withOwners("owned", [
        { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachinePool", name: pool.metadata.name ?? "" },
      ]),
    ];
    const index = indexContext(poolObjects(all, readsOf(namespacesOf(all), { keys: EVERY_KEY })));

    expect(controlledMachinesOf(index, pool, "cluster.x-k8s.io", pool.metadata.namespace ?? "")).toEqual([own]);
    // A pool of the same name in another namespace, which was read, is another pool.
    expect(controlledMachinesOf(index, other, "cluster.x-k8s.io", "elsewhere")).toEqual([]);
  });

  it("says of those Machines how they are not read, never that there is none, but on a cluster that serves no Machine", () => {
    const objects = fixtureSet("machine-pools") as KubeObjectData[];
    const pool = poolOf(objects);
    const namespaces = namespacesOf(objects);
    const machinesWith = (contextObjects: ContextObjects) =>
      controlledMachinesOf(indexContext(contextObjects), pool, "cluster.x-k8s.io", pool.metadata.namespace ?? "");
    const refused: ReadFailure = { refused: true, message: "machines.cluster.x-k8s.io is forbidden" };
    const read = poolObjects(objects, readsOf(namespaces, { keys: EVERY_KEY }));

    expect(
      machinesWith(
        poolObjects(objects, readsOf(namespaces, { keys: EVERY_KEY.filter((key) => key !== KEYS.machines) })),
      ),
    ).toBe("pending");
    expect(
      machinesWith(
        poolObjects(objects, readsOf(namespaces, { keys: EVERY_KEY, failures: { [KEYS.machines]: [refused] } })),
      ),
    ).toBe("held");
    expect(machinesWith(poolObjects(objects, readsOf(namespaces, { keys: EVERY_KEY, filter: ["elsewhere"] })))).toBe(
      "not-read",
    );
    expect(machinesWith({ ...read, machines: { key: undefined, items: [] } })).toEqual([]);
  });

  // The two objects that a pool names, of a provider: its infrastructure pool, of the fixtures, and a bootstrap config
  // that the case writes in the place of its KubeadmConfig, each with an issue and in a Cluster that is paused.
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io/DevMachinePool";
  const CONFIG = "bootstrap.cluster.x-k8s.io/ExampleConfig";

  function namedObjects(): KubeObjectData[] {
    const objects = structuredClone(fixtureSet("machine-pools")) as any[];
    const [pool] = objects.filter((object) => object.kind === "MachinePool");
    const [infrastructure] = objects.filter((object) => object.kind === "DevMachinePool");
    const failed = { type: "Checked", status: "False", reason: "R", lastTransitionTime: "2025-12-31T23:59:00Z" };

    objects.find((object) => object.kind === "Cluster").spec.paused = true;
    infrastructure.status.conditions.push(failed);
    pool.spec.template.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.cluster.x-k8s.io",
      kind: "ExampleConfig",
      name: "example",
    };
    objects.push({
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "ExampleConfig",
      metadata: { ...infrastructure.metadata, name: "example" },
      spec: {},
      // The field of its contract, which the model reads for its role alone: it is no longer provisioning.
      status: {
        initialization: { dataSecretCreated: true },
        conditions: [{ ...failed, type: "Ready", status: "True" }, failed],
      },
    });
    return objects;
  }

  const ROLES = [
    ["infrastructure-machine-pool", INFRASTRUCTURE],
    ["bootstrap-config", CONFIG],
  ] as const;

  it.each(ROLES)(
    "gives an object of a provider that the pool names, %s, the result of its node in the tree",
    (role, id) => {
      const objects = namedObjects();
      const read = treeSourceOf(objects, { providers: READ_NO_DEPLOYMENT });
      const index = indexTree(read.clusters, read.objects);
      const pool = poolOf(objects);
      const outcome = buildTree(index, pool.metadata.namespace ?? "", pool.spec.clusterName ?? "");

      if (outcome.state !== "found") throw new Error(outcome.state);

      const object = objects.find((each) => id.endsWith(`/${each.kind}`)) as KubeObjectData;
      const node = evaluateTree(outcome.tree, index, CAPTURE, new StatusMemo()).get(`${id}/${object.metadata.name}`);
      // The same reads as those of the page of the MachinePools, which holds the Clusters among them.
      const page = indexContext({ ...read.objects, clusters: read.clusters });
      const memo = new StatusMemo();
      const row = machinePoolRowOf(page, pool, CAPTURE, memo);
      const resolution = resolved(id) as Extract<ResolvedReference, { state: "resolved" }>;
      const part = poolObjectPartOf(page, row, object, resolution, role, CAPTURE, memo);

      expect(node).toBeDefined();
      expect(part).toEqual({ object, status: node?.status, pending: false });
      expect(part.status.health).toMatchObject({ health: "Degraded", issues: [{ condition: { type: "Checked" } }] });
      expect(part.status.freshness.map(({ cause }) => cause)).toEqual(["Paused"]);
    },
  );

  it.each([
    ["cluster", ["infrastructure-machine-pool", "bootstrap-config"]],
    ["healthChecks", ["infrastructure-machine-pool", "bootstrap-config"]],
    ["controllers", ["infrastructure-machine-pool", "bootstrap-config"]],
    // The model takes the Machines for a bootstrap config alone, whose owner a Machine can be.
    ["machines", ["bootstrap-config"]],
  ] as const)("keeps that result pending while the %s that the model takes for its role load", (input, waiting) => {
    const objects = namedObjects();
    const key = { cluster: CLUSTERS, healthChecks: KEYS.healthChecks, machines: KEYS.machines, controllers: "" }[input];
    const index = indexContext(
      poolObjects(objects, readsOf(namespacesOf(objects), { keys: EVERY_KEY.filter((each) => each !== key) }), {
        providers:
          input === "controllers" ? providersOf(source("deployments", [], { state: "pending" })) : READ_NO_DEPLOYMENT,
      }),
    );
    const memo = new StatusMemo();
    const row = machinePoolRowOf(index, poolOf(objects), CAPTURE, memo);
    const pending = ROLES.filter(([role, id]) => {
      const object = objects.find((each) => id.endsWith(`/${each.kind}`)) as KubeObjectData;
      const resolution = resolved(id) as Extract<ResolvedReference, { state: "resolved" }>;

      return poolObjectPartOf(index, row, object, resolution, role, CAPTURE, memo).pending;
    }).map(([role]) => role);

    expect(row.inputs[input]).toBe("pending");
    expect(pending).toEqual(waiting);
  });

  it("gives the model no Cluster for it while the view did not read that of the pool, which the model then notes", () => {
    const objects = namedObjects();
    const index = indexContext(
      poolObjects(objects, readsOf(namespacesOf(objects), { keys: EVERY_KEY, filter: ["elsewhere"] })),
    );
    const memo = new StatusMemo();
    const row = machinePoolRowOf(index, poolOf(objects), CAPTURE, memo);

    for (const [role, id] of ROLES) {
      const object = objects.find((each) => id.endsWith(`/${each.kind}`)) as KubeObjectData;
      const resolution = resolved(id) as Extract<ResolvedReference, { state: "resolved" }>;
      const { status, pending } = poolObjectPartOf(index, row, object, resolution, role, CAPTURE, memo);

      expect(pending).toBe(false);
      expect(status.notes).toContainEqual({ code: "input-not-given", input: "cluster" });
      expect(status.freshness).toEqual([]);
    }
  });
});

const REVISION = "machinedeployment.clusters.x-k8s.io/revision";

interface IndexOptions {
  // The kinds whose load has not ended, and those refused, by the keys of their stores.
  readonly pending?: readonly string[];
  readonly refused?: readonly string[];
  readonly filter?: readonly string[];
  readonly providers?: ProvidersObjects;
  readonly change?: (objects: ContextObjects) => ContextObjects;
}

// The index of the context as the pages of the MachineDeployments and of the MachineSets give it: the kinds of the list
// of the Clusters, and the Clusters, which the model of the two kinds takes as its `cluster`.
function indexWith(objects: readonly KubeObjectData[], options: IndexOptions = {}): ContextIndex {
  const refusal: ReadFailure = { refused: true, message: "forbidden" };
  const reads = readsOf(namespacesOf(objects), {
    keys: EVERY_KEY.filter((key) => !options.pending?.includes(key)),
    failures: Object.fromEntries((options.refused ?? []).map((key) => [key, [refusal]])),
    ...(options.filter === undefined ? {} : { filter: options.filter }),
  });
  const contextObjects: ContextObjects = {
    ...objectsOf(objects, reads, options.providers ?? READ_NO_DEPLOYMENT),
    clusters: { key: CLUSTERS, items: objects.filter((object) => object.kind === "Cluster") as never[] },
  };

  return indexContext(options.change?.(contextObjects) ?? contextObjects);
}

describe("the row of a MachineDeployment of its own list (SPEC-0009, What the view reads; SPEC-0003, P1)", () => {
  // The one MachineDeployment of a set, or the one whose name ends so.
  function deploymentOf(objects: readonly KubeObjectData[], end = ""): MachineDeploymentObject {
    const found = objects.filter(
      (object) => object.kind === "MachineDeployment" && object.metadata.name?.endsWith(end),
    ) as MachineDeploymentObject[];

    if (found.length !== 1) throw new Error(`${found.length} MachineDeployments whose name ends with "${end}"`);
    return found[0];
  }

  function rowOf(
    objects: readonly KubeObjectData[],
    options: IndexOptions & { readonly end?: string; readonly memo?: StatusMemo } = {},
  ): MachineDeploymentRow {
    return machineDeploymentRowOf(
      indexWith(objects, options),
      deploymentOf(objects, options.end),
      CAPTURE,
      options.memo ?? new StatusMemo(),
    );
  }

  const GIVEN = {
    cluster: "given",
    machineSets: "given",
    machines: "given",
    healthChecks: "given",
    controllers: "given",
  };

  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineDeployment").length > 0))(
    "gives each MachineDeployment of %s the status of the part that its Cluster gives it",
    (state) => {
      const objects = fixtureSet(state);
      const index = indexWith(objects);

      for (const deployment of ofKind<MachineDeploymentObject>(objects, "MachineDeployment")) {
        const cluster = ofKind<ClusterObject>(objects, "Cluster").find(
          (each) => each.metadata.name === (deployment.spec as { clusterName?: string }).clusterName,
        );
        const row = machineDeploymentRowOf(index, deployment, CAPTURE, new StatusMemo());
        const parts = clusterPartsOf(index, cluster as ClusterObject, CAPTURE, new StatusMemo()).machineDeployments;
        const part = typeof parts === "string" ? undefined : parts.find((each) => each.object === deployment);

        expect(part).toBeDefined();
        expect(row.status).toEqual(part?.status);
        expect(row.deployment).toBe(deployment);
        expect(row.cluster).toEqual({ object: cluster });
        expect(row.inputs).toEqual(GIVEN);
        expect(row.pending).toBe(false);
        expect(row.conditions.state).toBe("read");
      }
    },
  );

  it.each([
    ["machineSets", KEYS.machineSets],
    ["machines", KEYS.machines],
    ["cluster", CLUSTERS],
    ["healthChecks", KEYS.healthChecks],
  ] as const)("is pending while the %s of its namespace load, with no mark computed without them", (input, key) => {
    const row = rowOf(fixtureSet("healthy"), { pending: [key] });

    expect(row.pending).toBe(true);
    // Its Machines are found through its MachineSets, so they wait for both kinds.
    expect(row.inputs).toEqual({
      ...GIVEN,
      [input]: "pending",
      ...(input === "machineSets" ? { machines: "pending" } : {}),
    });
    if (input === "cluster") expect(row.cluster).toBe("pending");
  });

  it("is pending while the read of the providers has not answered", () => {
    const row = rowOf(fixtureSet("healthy"), {
      providers: providersOf(source("deployments", [], { state: "pending" })),
    });

    expect(row.inputs).toEqual({ ...GIVEN, controllers: "pending" });
    expect(row.pending).toBe(true);
  });

  it.each([
    ["MachineSets", KEYS.machineSets, { ...GIVEN, machineSets: "held", machines: "held" }],
    ["Machines", KEYS.machines, { ...GIVEN, machines: "held" }],
  ] as const)(
    "gives no Machines when its %s were not read, and its activity reads Unknown, never Idle",
    (_, key, inputs) => {
      const objects = fixtureSet("healthy");
      const row = rowOf(objects, { refused: [key] });

      expect(row.inputs).toEqual(inputs);
      expect(row.pending).toBe(false);
      expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "machines" });
      expect(row.status.activities).toMatchObject({ state: "read", activities: [], idle: false, unknown: true });
      // The same object with its Machines read is Idle.
      expect(rowOf(objects).status.activities).toMatchObject({ activities: [], idle: true, unknown: false });
    },
  );

  it.each(["machineSets", "machines"] as const)(
    "gives it no Machine, and none not read, on a cluster that serves no %s",
    (kind) => {
      const row = rowOf(fixtureSet("healthy"), {
        change: (objects) => ({ ...objects, [kind]: { key: undefined, items: [] } }),
      });

      expect(row.inputs).toEqual(GIVEN);
      expect(row.status.notes).not.toContainEqual({ code: "input-not-given", input: "machines" });
    },
  );

  it("tells a Cluster that is not found, not read and not served apart, and gives the model none", () => {
    const objects = fixtureSet("healthy") as KubeObjectData[];
    const elsewhere = objects.map((object) =>
      object.kind === "MachineDeployment"
        ? ({ ...object, spec: { ...(object.spec as object), clusterName: "another" } } as KubeObjectData)
        : object,
    );
    const notFound = rowOf(elsewhere);
    const notRead = rowOf(objects, { filter: ["elsewhere"] });
    const notServed = rowOf(objects, {
      change: (contextObjects) => ({ ...contextObjects, clusters: { key: undefined, items: [] } }),
    });

    expect(notFound.cluster).toBe("not-found");
    expect(notRead.cluster).toBe("not-read");
    expect(notServed.cluster).toBe("not-served");
    for (const row of [notFound, notRead, notServed]) {
      expect(row.inputs.cluster).toBe("not-read");
      expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "cluster" });
    }
  });

  it("finds its Machines by the owner references of its MachineSets and of theirs, and never by a label", () => {
    const objects = fixtureSet("healthy") as KubeObjectData[];
    const memo = new StatusMemo();
    const computedWith = (...added: KubeObjectData[]) => {
      rowOf([...objects, ...added], { memo });
      return memo.computed;
    };
    const [set] = objects.filter((object) => object.kind === "MachineSet");
    const [machine] = objects.filter(
      (object) =>
        object.kind === "Machine" &&
        object.metadata.ownerReferences?.some((owner) => owner.name === set.metadata.name) === true,
    );
    // They keep the labels of the MachineDeployment, and no reference of the MachineSet names it.
    const strangerSet = withMetadata(set, { name: "a-stranger", ownerReferences: undefined });
    const strangerMachine = withMetadata(machine, {
      name: "of-a-stranger",
      ownerReferences: machine.metadata.ownerReferences?.map((owner) => ({ ...owner, name: "a-stranger" })),
    });

    expect(machine).toBeDefined();
    expect(computedWith()).toBe(1);
    expect(computedWith(strangerSet, strangerMachine)).toBe(1);
    // A Machine that one of its MachineSets controls is one of its Machines, and the result is computed again.
    expect(computedWith(withMetadata(machine, { name: "another" }))).toBe(2);
  });

  it("keeps the result while its key holds, and computes it again when one of its Machines changes", () => {
    const objects = fixtureSet("healthy") as KubeObjectData[];
    const memo = new StatusMemo();
    const bumped = objects.map((object) =>
      object.kind === "Machine"
        ? ({ ...object, metadata: hostMetadata({ ...object.metadata, resourceVersion: "2" }) } as KubeObjectData)
        : object,
    );

    rowOf(objects, { memo });
    rowOf(objects, { memo });
    expect(memo.computed).toBe(1);
    rowOf(bumped, { memo });
    expect(memo.computed).toBe(2);
  });

  describe("the current MachineSet (SPEC-0009, P2, P9)", () => {
    const CURRENT = "freelens-capi-rolling-out-md-0-t96dp-k525t";
    const OLD = "freelens-capi-rolling-out-md-0-t96dp-xkg62";
    const HELD = "Scaling up from 1 to 2 replicas is blocked because:\n* a preflight check failed";
    // The set `rolling-out` with a Scaling up on its current MachineSet that a preflight check holds. No set of the
    // fixtures holds the two together: in `scaling-up-held` the MachineDeployment is not rolling out.
    const held = (fixtureSet("rolling-out") as KubeObjectData[]).map((object) =>
      object.metadata.name === CURRENT
        ? withCondition(object, "ScalingUp", { status: "True", reason: "ScalingUp", message: HELD })
        : object,
    );
    const withRevision = (name: string, revision: string) =>
      held.map((object) =>
        object.metadata.name === name
          ? withMetadata(object, { annotations: { ...object.metadata.annotations, [REVISION]: revision } })
          : object,
      );

    it("is given what the model computes for it with its own Machines, while its MachineDeployment is Rolling out", () => {
      const index = indexWith(held);
      const row = machineDeploymentRowOf(index, deploymentOf(held), CAPTURE, new StatusMemo());
      const own = held.filter(
        (object) =>
          object.kind === "Machine" &&
          object.metadata.ownerReferences?.some((owner) => owner.name === CURRENT) === true,
      );

      expect(own).toHaveLength(1);
      expect(row.status.activities).toMatchObject({
        activities: [{ name: "Provisioning" }, { name: "Rolling out" }, { name: "Scaling down" }],
      });
      expect(row.current?.object).toMatchObject({ kind: "MachineSet", name: CURRENT });
      // Provisioning comes from its own Machine, which has no Node that is ready yet.
      expect(row.current?.activities).toMatchObject({
        activities: [{ name: "Provisioning" }, { name: "Scaling up", condition: { type: "ScalingUp", message: HELD } }],
      });
      expect(row.current).toEqual(
        statusOf(held.find((object) => object.metadata.name === CURRENT) as KubeObjectData, {
          now: CAPTURE,
          cluster: held.find((object) => object.kind === "Cluster") as ClusterObject,
          machines: own as never[],
          healthChecks: held.filter((object) => object.kind === "MachineHealthCheck") as never[],
          controllers: index.controllers.record,
        }),
      );
      // A Machine of the old MachineSet that provisions since before is none of its Machines, though the MachineDeployment
      // counts both: its Provisioning keeps the start that its own Machine gives it.
      const older = held.map((object) =>
        object.metadata.name === `${OLD}-kkdsc`
          ? withStatus(object, { phase: "Provisioning", nodeRef: undefined })
          : object,
      );

      expect(rowOf(older).status.activities).not.toEqual(row.status.activities);
      expect(rowOf(older).current?.activities).toEqual(row.current?.activities);
      // As the set is, its current MachineSet has no Scaling up.
      expect(rowOf(fixtureSet("rolling-out")).current?.activities).toMatchObject({
        activities: [{ name: "Provisioning" }],
      });
    });

    it("is the first in the order of the revisions of those that read Current, whatever the order of the store", () => {
      const both = withRevision(OLD, "2");

      expect(rowOf(both).current?.object.name).toBe(CURRENT);
      expect(rowOf([...both].reverse()).current?.object.name).toBe(CURRENT);
      // The one that reads Current, and not the highest.
      expect(rowOf(withRevision(CURRENT, "9")).current).toBeUndefined();
    });

    it("is none when no MachineSet reads Current, and when the MachineSets are not read", () => {
      expect(rowOf(withRevision("freelens-capi-rolling-out-md-0-t96dp", "3")).current).toBeUndefined();
      for (const options of [{ refused: [KEYS.machineSets] }, { pending: [KEYS.machineSets] }]) {
        const row = rowOf(held, options);

        expect(row.status.activities).toMatchObject({
          activities: [{ name: "Rolling out" }, { name: "Scaling down" }],
        });
        expect(row.current).toBeUndefined();
      }
    });

    it.each([
      ["healthy", ""],
      // Its MachineSet has the activity Scaling up and a message, and its MachineDeployment rolls nothing out.
      ["scaling-up-held", ""],
      ["rollout-states", "-on-delete"],
      ["rollout-states", "-paused"],
      ["rollout-states", "-percentages"],
    ])("is not evaluated for the MachineDeployment of %s%s, which the model gives no Rolling out", (state, end) => {
      const memo = new StatusMemo();
      const row = rowOf(fixtureSet(state), { end, memo });

      expect(row.current).toBeUndefined();
      expect(memo.computed).toBe(1);
    });
  });

  describe("every MachineSet that it controls (SPEC-0009, P9)", () => {
    const CURRENT = "freelens-capi-rolling-out-md-0-t96dp-k525t";
    const OLD = "freelens-capi-rolling-out-md-0-t96dp-xkg62";
    const objects = fixtureSet("rolling-out") as KubeObjectData[];
    const setsOf = (given: readonly KubeObjectData[], options: IndexOptions = {}, memo = new StatusMemo()) =>
      deploymentSetsOf(indexWith(given, options), deploymentOf(given), CAPTURE, memo);
    const rowsOf = (given: readonly KubeObjectData[], options: IndexOptions = {}, memo = new StatusMemo()) => {
      const sets = setsOf(given, options, memo);

      if (typeof sets === "string") throw new Error(`The MachineSets are ${sets}`);
      return sets;
    };

    it("is given with the highest revision first, whatever the order of the store", () => {
      const revised = objects.map((object) =>
        object.metadata.name === OLD
          ? withMetadata(object, { annotations: { ...object.metadata.annotations, [REVISION]: "10" } })
          : object,
      );

      for (const given of [objects, [...objects].reverse()]) {
        expect(rowsOf(given).map(({ set }) => set.metadata.name)).toEqual([CURRENT, OLD]);
      }
      expect(rowsOf(revised).map(({ set }) => set.metadata.name)).toEqual([OLD, CURRENT]);
    });

    it("has the Machines that it controls alone, and what the model computes with them", () => {
      const rows = rowsOf(objects);

      for (const { set, status, machines } of rows) {
        const own = objects.filter(
          (object) =>
            object.kind === "Machine" &&
            object.metadata.ownerReferences?.some((owner) => owner.name === set.metadata.name) === true,
        );

        expect(machines).toEqual(own);
        expect(status).toEqual(
          statusOf(set, {
            now: CAPTURE,
            cluster: objects.find((object) => object.kind === "Cluster") as ClusterObject,
            machines: own as never[],
            healthChecks: objects.filter((object) => object.kind === "MachineHealthCheck") as never[],
            controllers: indexWith(objects).controllers.record,
          }),
        );
      }
      expect(rows.map(({ machines }) => machines.length)).toEqual([1, 2]);
      expect(rows.map(({ conditions }) => conditions.state)).toEqual(["read", "read"]);
    });

    it("has the one result of the current MachineSet of the row of the list, with one memo", () => {
      const memo = new StatusMemo();
      const index = indexWith(objects);
      const row = machineDeploymentRowOf(index, deploymentOf(objects), CAPTURE, memo);
      const sets = deploymentSetsOf(index, deploymentOf(objects), CAPTURE, memo);

      expect(row.current).toBeDefined();
      expect(typeof sets === "string" ? undefined : sets[0].status).toBe(row.current);
      // The MachineDeployment and its two MachineSets, each computed once.
      expect(memo.computed).toBe(3);
    });

    it("is not given while the MachineSets load, are held back or are outside the filter, and never given as none", () => {
      expect(setsOf(objects, { pending: [KEYS.machineSets] })).toBe("pending");
      expect(setsOf(objects, { refused: [KEYS.machineSets] })).toBe("held");
      expect(setsOf(objects, { filter: ["other"] })).toBe("not-read");
      expect(setsOf(fixtureSet("no-status") as KubeObjectData[])).toEqual([]);
    });

    it("stands with its Machines not given, and waits for an input of the model", () => {
      expect(rowsOf(objects, { refused: [KEYS.machines] }).map(({ machines }) => machines)).toEqual(["held", "held"]);
      expect(rowsOf(objects, { pending: [KEYS.machines] }).map(({ pending }) => pending)).toEqual([true, true]);
      expect(rowsOf(objects).map(({ pending }) => pending)).toEqual([false, false]);
    });
  });
});

describe("the rows of the list of the control planes (SPEC-0011, P1, P2, What the view reads; SPEC-0003, P15)", () => {
  const CLUSTERS = "/apis/cluster.x-k8s.io/v1beta2/clusters";
  // The kinds that the page of the control planes reads: the Clusters, the control planes, the Machines and the
  // MachineHealthChecks.
  const PAGE_KEYS = [
    CLUSTERS,
    KEYS.kubeadmControlPlanes,
    KEYS.kamajiControlPlanes,
    KEYS.machines,
    KEYS.healthChecks,
  ] as const;
  const GROUP = "controlplane.cluster.x-k8s.io";
  const FORBIDDEN: ReadFailure = { refused: true, message: "is forbidden" };

  interface PageOptions {
    readonly clustersKey?: string | undefined;
    readonly providers?: ProvidersObjects;
    readonly controlPlanes?: ContextObjects["controlPlanes"];
  }

  // The objects of the context as that page gives them, with the Clusters, which make the rows of the other providers
  // and which the model of a control plane takes as its `cluster`.
  function pageObjects(
    objects: readonly KubeObjectData[],
    reads: ReadsState,
    options: PageOptions = {},
  ): ContextObjects {
    const context = objectsOf(objects, reads, options.providers ?? READ_NO_DEPLOYMENT);

    return {
      ...context,
      clusters: {
        key: "clustersKey" in options ? options.clustersKey : CLUSTERS,
        items: objects.filter((object) => object.kind === "Cluster") as never[],
      },
      controlPlanes: options.controlPlanes ?? context.controlPlanes,
    };
  }

  function indexOf(objects: readonly KubeObjectData[], options: PageOptions = {}): ContextIndex {
    return indexContext(pageObjects(objects, readsOf(namespacesOf(objects), { keys: PAGE_KEYS }), options));
  }

  function rowsOf(index: ContextIndex, memo = new StatusMemo()): ControlPlaneRow[] {
    return listedControlPlanesOf(index).map((listed) => controlPlaneRowOf(index, listed, CAPTURE, memo));
  }

  function rowNames(index: ContextIndex): string[] {
    return listedControlPlanesOf(index).map(({ kind, object }) => {
      const { namespace, name } = object.metadata;

      return `${kind} ${namespace}/${name}`;
    });
  }

  // The objects of a set with another control plane in the reference of its Cluster.
  function naming(objects: readonly KubeObjectData[], reference: Record<string, string>): KubeObjectData[] {
    return objects.map((object) => {
      const spec = object.spec as { controlPlaneRef?: Record<string, string> } | undefined;

      return object.kind === "Cluster"
        ? { ...object, spec: { ...spec, controlPlaneRef: { ...spec?.controlPlaneRef, ...reference } } }
        : object;
    });
  }

  function clusterFrom(
    objects: readonly KubeObjectData[],
    metadata: Partial<KubeObjectData["metadata"]>,
  ): KubeObjectData {
    const [cluster] = objects.filter((object) => object.kind === "Cluster");

    return { ...cluster, metadata: { ...cluster.metadata, ...metadata } };
  }

  // The context that the model receives for each object, as the memo of the results takes it.
  class RecordingMemo extends StatusMemo {
    readonly given = new Map<unknown, StatusContext>();

    override status(...args: Parameters<StatusMemo["status"]>) {
      this.given.set(args[0], args[1]);
      return super.status(...args);
    }
  }

  describe("what is a row (P1)", () => {
    it("is every KubeadmControlPlane, one that no Cluster names too, whose Cluster is then the name of its label", () => {
      const objects = naming(fixtureSet("healthy"), { name: "another" });
      const index = indexOf(objects);
      const [row] = rowsOf(index);

      expect(rowNames(index)).toEqual(["KubeadmControlPlane freelens-capi-healthy/freelens-capi-healthy-d2lgq"]);
      expect(row.cluster).toEqual({ state: "unnamed", label: "freelens-capi-healthy" });
    });

    it("is an object of another provider only while a Cluster of its namespace names it, by its group, its kind and its name", () => {
      const objects = fixtureSet("kamaji-healthy");
      const others: readonly Record<string, string>[] = [
        { name: "another" },
        { kind: "KubeadmControlPlane" },
        { apiGroup: "controlplane.dev.example" },
      ];

      expect(rowNames(indexOf(objects))).toEqual([
        "KamajiControlPlane freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy",
      ]);
      for (const reference of others) expect(rowNames(indexOf(naming(objects, reference)))).toEqual([]);
      // A Cluster of another namespace that names the same names nothing here.
      const elsewhere = [...naming(objects, { name: "another" }), clusterFrom(objects, { namespace: "elsewhere" })];

      expect(rowNames(indexOf(elsewhere))).toEqual([]);
    });

    it("is one for a control plane that several Clusters name, with the first of them by name, and the others", () => {
      const objects = fixtureSet("kamaji-healthy");
      const others = ["z-last", "Z", "a-first"].map((name) => clusterFrom(objects, { name }));
      const [row, ...more] = rowsOf(indexOf([...objects, ...others]));

      expect(more).toEqual([]);
      // The names compare as text, by their code units, so that the first is the same wherever the host runs.
      expect(row.cluster).toMatchObject({
        state: "named",
        object: { metadata: { name: "Z" } },
        others: ["a-first", "freelens-capi-kamaji-healthy", "z-last"],
      });
    });

    it("is of the namespaces that the page has loaded alone, those of a kind whose load failed in part too", () => {
      const objects = [...fixtureSet("healthy"), ...fixtureSet("upgrading")];
      const rowsWith = (reads: ReadsState) => rowNames(indexContext(pageObjects(objects, reads)));
      const healthy = "KubeadmControlPlane freelens-capi-healthy/freelens-capi-healthy-d2lgq";
      const upgrading = "KubeadmControlPlane freelens-capi-upgrading/freelens-capi-upgrading-52g8b";
      const pending = PAGE_KEYS.filter((key) => key !== KEYS.kubeadmControlPlanes);
      const failures = { [KEYS.kubeadmControlPlanes]: [{ ...FORBIDDEN, namespace: "freelens-capi-upgrading" }] };

      expect(rowsWith(readsOf(namespacesOf(objects), { keys: PAGE_KEYS }))).toEqual([healthy, upgrading]);
      expect(rowsWith(readsOf(namespacesOf(objects), { keys: pending }))).toEqual([]);
      expect(rowsWith(readsOf(["freelens-capi-healthy"], { keys: PAGE_KEYS }))).toEqual([healthy]);
      // The store holds what a load that failed in one namespace brought from the other, which the list shows
      // (SPEC-0004, P25).
      expect(rowsWith(readsOf(namespacesOf(objects), { keys: PAGE_KEYS, failures }))).toEqual([healthy, upgrading]);
    });

    it("is one that a Cluster of a namespace that was read names, also while a failure elsewhere holds the Clusters back, which its status then does not take", () => {
      const refused = "freelens-capi-kamaji-upgrading";
      // The host empties the namespace whose list failed, and that one alone.
      const objects = [...fixtureSet("kamaji-healthy"), ...fixtureSet("kamaji-upgrading")].filter(
        (object) => object.kind !== "Cluster" || object.metadata.namespace !== refused,
      );
      const failures = { [CLUSTERS]: [{ ...FORBIDDEN, namespace: refused }] };
      const reads = readsOf(namespacesOf(objects), { keys: PAGE_KEYS, failures });
      const index = indexContext(pageObjects(objects, reads));
      const memo = new RecordingMemo();

      expect(rowNames(index)).toEqual(["KamajiControlPlane freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy"]);

      const [row] = rowsOf(index, memo);

      expect(row.cluster).toEqual({ state: "held", label: "freelens-capi-kamaji-healthy" });
      expect(memo.given.get(row.object)).not.toHaveProperty("cluster");
    });

    it("is none of a kind that the cluster does not serve, or whose definition did not resolve", () => {
      const objects = fixtureSet("healthy");
      const items = objects.filter((object) => object.kind === "KubeadmControlPlane") as KubeObjectData[];
      const rowsWith = (key: string | undefined, resolution: ResolvedReference) =>
        rowNames(indexOf(objects, { controlPlanes: new Map([[KCP, { key, items, resolution }]]) }));
      const { reference } = KCP_RESOLVED;

      expect(rowsWith(KEYS.kubeadmControlPlanes, KCP_RESOLVED)).toHaveLength(1);
      expect(rowsWith(undefined, KCP_RESOLVED)).toEqual([]);
      expect(rowsWith(KEYS.kubeadmControlPlanes, { state: "pending", reference })).toEqual([]);
    });
  });

  describe("what the model takes for it (What the view reads)", () => {
    const STATES_WITH_ONE = STATES.filter((state) =>
      fixtureSet(state).some(({ kind }) => kind === "KubeadmControlPlane" || kind === "KamajiControlPlane"),
    );

    it.each(STATES_WITH_ONE)(
      "is, for the control plane of %s, what the row of its Cluster gives it as a part",
      (state) => {
        const objects = fixtureSet(state);
        const index = indexOf(objects);
        const memo = new RecordingMemo();
        const rows = rowsOf(index, memo);

        expect(rows).not.toEqual([]);
        for (const row of rows) {
          if (row.cluster.state !== "named") throw new Error(`no Cluster names the control plane of ${state}`);

          const ofCluster = new RecordingMemo();
          const part = clusterContextOf(index, row.cluster.object, CAPTURE, ofCluster).parts.controlPlane;

          if (typeof part !== "object") throw new Error(`no control plane given: ${part}`);
          expect(row.object).toBe(part.object);
          expect(row.status).toEqual(part.status);
          // The whole context too: the role, the contract and the provider of the definition of its kind, the Cluster,
          // the Machines that it controls, the health checks and the controllers.
          expect(memo.given.get(row.object)).toEqual(ofCluster.given.get(part.object));
          expect(memo.given.get(row.object)).toMatchObject({
            role: "control-plane",
            contract: "v1beta2",
            provider: row.kind === "KubeadmControlPlane" ? "control-plane-kubeadm" : "control-plane-kamaji",
          });
          expect(row).toMatchObject({ id: `${GROUP}/${row.kind}`, group: GROUP, contract: "v1beta2", pending: false });
          expect(row.inputs).toEqual({
            cluster: "given",
            machines: "given",
            healthChecks: "given",
            controllers: "given",
          });
          expect(row.conditions.state).toBe("read");
        }
      },
    );

    it("is the contract of the definition of its kind, by whose fields the cells read it (P8)", () => {
      const objects = fixtureSet("kamaji-healthy");
      const items = objects.filter((object) => object.kind === "KamajiControlPlane") as KubeObjectData[];
      const resolution = { ...KAMAJI_RESOLVED, contract: "v1beta1" } as ResolvedReference;
      const memo = new RecordingMemo();
      const controlPlanes = new Map([[KAMAJI, { key: KEYS.kamajiControlPlanes, items, resolution }]]);
      const [row] = rowsOf(indexOf(objects, { controlPlanes }), memo);

      expect(row.contract).toBe("v1beta1");
      expect(memo.given.get(row.object)).toMatchObject({ contract: "v1beta1" });
    });

    it.each([
      ["cluster", CLUSTERS],
      ["machines", KEYS.machines],
      ["healthChecks", KEYS.healthChecks],
    ] as const)("is pending while the %s of its namespace load, with no mark computed without them", (input, key) => {
      const objects = fixtureSet("scaling-up");
      const reads = readsOf(namespacesOf(objects), { keys: PAGE_KEYS.filter((each) => each !== key) });
      const [row] = rowsOf(indexContext(pageObjects(objects, reads)));

      expect(row.pending).toBe(true);
      expect(row.inputs[input]).toBe("pending");
      if (input === "cluster") expect(row.cluster).toEqual({ state: "pending", label: "freelens-capi-scaling-up" });
    });

    it("is pending while the read of the providers has not answered", () => {
      const providers = providersOf(source("deployments", [], { state: "pending" }));
      const [row] = rowsOf(indexOf(fixtureSet("scaling-up"), { providers }));

      expect(row.inputs.controllers).toBe("pending");
      expect(row.pending).toBe(true);
    });

    it.each([
      ["cluster", CLUSTERS],
      ["machines", KEYS.machines],
      ["healthChecks", KEYS.healthChecks],
    ] as const)("is not given the %s that could not be read, which the model notes", (input, key) => {
      const objects = fixtureSet("scaling-up");
      const reads = readsOf(namespacesOf(objects), { keys: PAGE_KEYS, failures: { [key]: [FORBIDDEN] } });
      const memo = new RecordingMemo();
      const [row] = rowsOf(indexContext(pageObjects(objects, reads)), memo);

      expect(row.pending).toBe(false);
      expect(row.inputs[input]).toBe("held");
      expect(memo.given.get(row.object)).not.toHaveProperty(input);
      expect(row.status.notes).toContainEqual({ code: "input-not-given", input });
      if (input === "cluster") expect(row.cluster).toEqual({ state: "held", label: "freelens-capi-scaling-up" });
    });

    it("is no Cluster for one that none names, of a namespace not selected, or of a cluster that serves none", () => {
      const objects = fixtureSet("healthy");
      const read = readsOf(namespacesOf(objects), { keys: PAGE_KEYS });
      // The rows of a namespace that the filter does not select leave the page: the row is made by hand.
      const outside = indexContext(pageObjects(objects, readsOf([], { keys: PAGE_KEYS, filter: ["elsewhere"] })));
      const [object] = ofKind<KubeObjectData>(objects, "KubeadmControlPlane");
      const rows = {
        unnamed: rowsOf(indexOf(naming(objects, { name: "another" })))[0],
        "not-read": controlPlaneRowOf(
          outside,
          { id: KCP, group: GROUP, kind: "KubeadmControlPlane", object },
          CAPTURE,
          new StatusMemo(),
        ),
        "not-served": rowsOf(indexContext(pageObjects(objects, read, { clustersKey: undefined })))[0],
      };

      for (const [state, row] of Object.entries(rows)) {
        expect(row.cluster).toEqual({ state, label: "freelens-capi-healthy" });
        expect(row.inputs.cluster).toBe("not-read");
        expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "cluster" });
      }
    });

    it("is no label for one that carries none, or an empty one", () => {
      const labelled = (labels: Record<string, string> | undefined) =>
        rowsOf(
          indexOf(
            naming(fixtureSet("healthy"), { name: "another" }).map((object) =>
              object.kind === "KubeadmControlPlane" ? { ...object, metadata: { ...object.metadata, labels } } : object,
            ),
          ),
        )[0].cluster;

      expect(labelled(undefined)).toEqual({ state: "unnamed", label: undefined });
      expect(labelled({ [NAMES_LABEL]: "" })).toEqual({ state: "unnamed", label: undefined });
    });

    it("keeps the result while its key holds, and computes it again when a Machine that it controls changes, or its Cluster", () => {
      const objects = fixtureSet("scaling-up") as KubeObjectData[];
      const memo = new StatusMemo();
      const bumped = (which: (object: KubeObjectData) => boolean) =>
        objects.map((object) =>
          which(object)
            ? ({ ...object, metadata: hostMetadata({ ...object.metadata, resourceVersion: "2" }) } as KubeObjectData)
            : object,
        );
      const controlledBy = (kind: string) => (object: KubeObjectData) =>
        object.kind === "Machine" && object.metadata.ownerReferences?.some((owner) => owner.kind === kind) === true;

      expect(objects.some(controlledBy("KubeadmControlPlane"))).toBe(true);
      expect(objects.some(controlledBy("MachineSet"))).toBe(true);
      rowsOf(indexOf(objects), memo);
      rowsOf(indexOf(objects), memo);
      expect(memo.computed).toBe(1);
      // A worker of the same Cluster is no Machine of the control plane.
      rowsOf(indexOf(bumped(controlledBy("MachineSet"))), memo);
      expect(memo.computed).toBe(1);
      rowsOf(indexOf(bumped(controlledBy("KubeadmControlPlane"))), memo);
      expect(memo.computed).toBe(2);
      rowsOf(indexOf(bumped((object) => object.kind === "Cluster")), memo);
      expect(memo.computed).toBe(3);
    });
  });
});

describe("the row of a MachineSet of its own list (SPEC-0009, What the view reads, P4; SPEC-0003, P1)", () => {
  const OWNER = "freelens-capi-healthy-md-0-m9x7h";

  // The one MachineSet of a set, or the one whose name ends so.
  function setOf(objects: readonly KubeObjectData[], end = ""): MachineSetObject {
    const found = objects.filter(
      (object) => object.kind === "MachineSet" && object.metadata.name?.endsWith(end),
    ) as MachineSetObject[];

    if (found.length !== 1) throw new Error(`${found.length} MachineSets whose name ends with "${end}"`);
    return found[0];
  }

  function rowOf(
    objects: readonly KubeObjectData[],
    options: IndexOptions & { readonly end?: string; readonly memo?: StatusMemo } = {},
  ): MachineSetRow {
    return machineSetRowOf(
      indexWith(objects, options),
      setOf(objects, options.end),
      CAPTURE,
      options.memo ?? new StatusMemo(),
    );
  }

  const GIVEN = { cluster: "given", machines: "given", healthChecks: "given", controllers: "given" };

  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineSet").length > 0))(
    "gives each MachineSet of %s what the model returns for it with its Cluster, its own Machines and the health checks",
    (state) => {
      const objects = fixtureSet(state) as KubeObjectData[];
      const index = indexWith(objects);

      for (const set of ofKind<MachineSetObject>(objects as unknown as KubeObject[], "MachineSet")) {
        const cluster = objects.find(
          (each) =>
            each.kind === "Cluster" && each.metadata.name === (set.spec as { clusterName?: string }).clusterName,
        ) as ClusterObject;
        const own = objects.filter(
          (each) =>
            each.kind === "Machine" &&
            each.metadata.ownerReferences?.some(
              (owner) => owner.kind === "MachineSet" && owner.name === set.metadata.name,
            ) === true,
        );
        const context: StatusContext = {
          now: CAPTURE,
          cluster,
          machines: own as never[],
          healthChecks: objects.filter((each) => each.kind === "MachineHealthCheck") as never[],
          controllers: index.controllers.record,
        };
        const row = machineSetRowOf(index, set, CAPTURE, new StatusMemo());

        expect(cluster).toBeDefined();
        expect(row.status).toEqual(statusOf(set, context));
        expect(row.conditions).toEqual(conditionsOf(set, context));
        expect(row.set).toBe(set);
        expect(row.cluster).toEqual({ object: cluster });
        expect(row.inputs).toEqual(GIVEN);
        expect(row.pending).toBe(false);
      }
    },
  );

  it("gives a MachineSet that its Cluster owns the status of the part that the details of the Cluster give it", () => {
    const objects = fixtureSet("machine-without-node");
    const index = indexWith(objects);
    const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
    const set = setOf(objects, "-without-node-without-node");
    const parts = clusterPartsOf(index, cluster, CAPTURE, new StatusMemo()).machineSets;
    const part = typeof parts === "string" ? undefined : parts.find((each) => each.object === set);

    expect(part).toBeDefined();
    expect(machineSetRowOf(index, set, CAPTURE, new StatusMemo()).status).toEqual(part?.status);
  });

  it("gives the current MachineSet of a MachineDeployment the status that the row of that one holds (P2, P9)", () => {
    const objects = fixtureSet("rolling-out");
    const index = indexWith(objects);
    const [deployment] = ofKind<MachineDeploymentObject>(objects, "MachineDeployment");
    const { current } = machineDeploymentRowOf(index, deployment, CAPTURE, new StatusMemo());

    expect(current).toBeDefined();
    expect(machineSetRowOf(index, setOf(objects, "-k525t"), CAPTURE, new StatusMemo()).status).toEqual(current);
  });

  it.each([
    ["machines", KEYS.machines],
    ["cluster", CLUSTERS],
    ["healthChecks", KEYS.healthChecks],
  ] as const)("is pending while the %s of its namespace load, with no mark computed without them", (input, key) => {
    const row = rowOf(fixtureSet("healthy"), { pending: [key] });

    expect(row.pending).toBe(true);
    expect(row.inputs).toEqual({ ...GIVEN, [input]: "pending" });
    if (input === "cluster") expect(row.cluster).toBe("pending");
  });

  it("gives no Machines when they were not read, and its activity reads Unknown, never Idle", () => {
    const objects = fixtureSet("healthy");
    const row = rowOf(objects, { refused: [KEYS.machines] });

    expect(row.inputs).toEqual({ ...GIVEN, machines: "held" });
    expect(row.pending).toBe(false);
    expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "machines" });
    expect(row.status.activities).toMatchObject({ state: "read", activities: [], idle: false, unknown: true });
    // The same object with its Machines read is Idle.
    expect(rowOf(objects).status.activities).toMatchObject({ activities: [], idle: true, unknown: false });
  });

  it("finds its Machines by their owner references, and never by a label, and keeps the result while they do not change", () => {
    const objects = fixtureSet("healthy") as KubeObjectData[];
    const memo = new StatusMemo();
    const computedWith = (...added: KubeObjectData[]) => {
      rowOf([...objects, ...added], { memo });
      return memo.computed;
    };
    const { name } = setOf(objects).metadata;
    const machine = objects.find(
      (object) =>
        object.kind === "Machine" && object.metadata.ownerReferences?.some((owner) => owner.name === name) === true,
    ) as KubeObjectData;
    // It keeps the labels of the MachineSet, and another MachineSet controls it.
    const stranger = withMetadata(machine, {
      name: "of-a-stranger",
      ownerReferences: machine.metadata.ownerReferences?.map((owner) => ({ ...owner, name: "a-stranger" })),
    });

    expect(computedWith()).toBe(1);
    expect(computedWith(stranger)).toBe(1);
    // One that it controls is one of its Machines, and the result is computed again.
    expect(computedWith(withMetadata(machine, { name: "another" }))).toBe(2);
  });

  describe("the MachineDeployment that controls it (P4, P11)", () => {
    // `healthy` with other owner references on its MachineSet.
    const ownedBy = (...ownerReferences: readonly object[]) =>
      (fixtureSet("healthy") as KubeObjectData[]).map((object) =>
        object.kind === "MachineSet" ? withMetadata(object, { ownerReferences }) : object,
      );
    const [reference] = setOf(fixtureSet("healthy")).metadata.ownerReferences ?? [];

    it("is the object that its owner reference with controller set names in its namespace, at any version", () => {
      const objects = fixtureSet("healthy");
      const [deployment] = ofKind<MachineDeploymentObject>(objects, "MachineDeployment");
      const { owner } = rowOf(objects);

      expect(owner).toEqual({ state: "given", name: OWNER, object: deployment });
      expect(owner.state === "given" && owner.object === deployment).toBe(true);
      expect(rowOf(ownedBy({ ...reference, apiVersion: "cluster.x-k8s.io/v1beta1" })).owner).toMatchObject({
        state: "given",
        name: OWNER,
      });
    });

    it("is not one of its name in another namespace", () => {
      const elsewhere = (fixtureSet("healthy") as KubeObjectData[]).map((object) =>
        object.kind === "MachineDeployment" ? withMetadata(object, { namespace: "elsewhere" }) : object,
      );

      expect(rowOf(elsewhere).owner).toEqual({ state: "not-found", name: OWNER });
    });

    it.each<[string, IndexOptions]>([
      ["pending", { pending: [KEYS.machineDeployments] }],
      ["held", { refused: [KEYS.machineDeployments] }],
      ["not-read", { filter: ["elsewhere"] }],
      ["not-served", { change: (objects) => ({ ...objects, machineDeployments: { key: undefined, items: [] } }) }],
      [
        "not-found",
        { change: (objects) => ({ ...objects, machineDeployments: { ...objects.machineDeployments, items: [] } }) },
      ],
    ])("is %s, with its name, when the view does not have it, and the row never waits for it", (state, options) => {
      const row = rowOf(fixtureSet("healthy"), options);

      expect(row.owner).toEqual({ state, name: OWNER });
      expect(row.pending).toBe(false);
    });

    // The same function gives the MachineDeployment that the label of a MachineSet names, for its remediation (SPEC-0009,
    // "The details"), whatever its owner references say.
    it("is found by its name in a namespace, and how it is not given, by one function", () => {
      const objects = fixtureSet("healthy") as KubeObjectData[];
      const deployment = objects.find(({ kind }) => kind === "MachineDeployment");
      const namespace = deployment?.metadata.namespace ?? "";
      const named = (options: IndexOptions = {}, name = OWNER, within = namespace) =>
        machineDeploymentNamed(indexWith(objects, options), within, name);

      expect(named()).toEqual({ state: "given", name: OWNER, object: deployment });
      expect(named({}, "absent")).toEqual({ state: "not-found", name: "absent" });
      expect(named({}, OWNER, "elsewhere")).toEqual({ state: "not-read", name: OWNER });
      expect(named({ pending: [KEYS.machineDeployments] })).toEqual({ state: "pending", name: OWNER });
      expect(named({ refused: [KEYS.machineDeployments] })).toEqual({ state: "held", name: OWNER });
      expect(named({ change: (given) => ({ ...given, machineDeployments: { key: undefined, items: [] } }) })).toEqual({
        state: "not-served",
        name: OWNER,
      });
    });

    it("is none for a MachineSet that its Cluster owns, that has no owner, or that another kind or group controls", () => {
      const alone = { state: "stand-alone" };

      expect(rowOf(fixtureSet("machine-without-node"), { end: "-without-node-without-node" }).owner).toEqual(alone);
      expect(rowOf(fixtureSet("no-status")).owner).toEqual(alone);
      expect(rowOf(ownedBy({ ...reference, controller: undefined })).owner).toEqual(alone);
      expect(rowOf(ownedBy({ ...reference, kind: "MachinePool" })).owner).toEqual(alone);
      expect(rowOf(ownedBy({ ...reference, apiVersion: "example.com/v1" })).owner).toEqual(alone);
    });

    it("is read anew when it changes its revision, since its version is in the key of the indexes", () => {
      const at = (resourceVersion: string, revision: string) =>
        indexWith(
          (fixtureSet("healthy") as KubeObjectData[]).map((object) =>
            object.kind === "MachineDeployment"
              ? ({
                  ...object,
                  metadata: hostMetadata({
                    ...object.metadata,
                    resourceVersion,
                    annotations: { ...object.metadata.annotations, [REVISION]: revision },
                  }),
                } as KubeObjectData)
              : object,
          ),
        );
      const before = at("1", "1");
      const after = at("2", "2");
      const revisionIn = (index: ContextIndex) => {
        const { owner } = machineSetRowOf(index, setOf(index.objects.machineSets.items), CAPTURE, new StatusMemo());

        return owner.state === "given" ? owner.object.metadata.annotations?.[REVISION] : undefined;
      };

      expect(contextVersions(at("1", "1").objects)).toBe(contextVersions(before.objects));
      expect(contextVersions(after.objects)).not.toBe(contextVersions(before.objects));
      expect([revisionIn(before), revisionIn(after)]).toEqual(["1", "2"]);
    });
  });
});

describe("the row of a ClusterClass and the Clusters of each (SPEC-0012, P4, What the view reads)", () => {
  const CLUSTERS = "/apis/cluster.x-k8s.io/v1beta2/clusters";
  const NOT_SERVED = { key: undefined, items: [] };

  // The index that the page of the ClusterClasses gives: the Clusters and the classes, every other kind not served.
  function indexOf(
    objects: readonly KubeObject[],
    options: { loaded?: readonly string[]; providers?: ProvidersObjects | null } = {},
  ): ContextIndex {
    const loaded = options.loaded ?? namespacesOf(objects as unknown as KubeObjectData[]);
    const { providers = READ_NO_DEPLOYMENT } = options;

    return indexContext({
      reads: readsOf(loaded, {
        filter: namespacesOf(objects as unknown as KubeObjectData[]),
        keys: [CLUSTERS, KEYS.clusterClasses],
      }),
      clusters: { key: CLUSTERS, items: ofKind<ClusterObject>(objects, "Cluster") },
      clusterClasses: { key: KEYS.clusterClasses, items: ofKind<ClusterClassObject>(objects, "ClusterClass") },
      machines: NOT_SERVED,
      machineSets: NOT_SERVED,
      machineDeployments: NOT_SERVED,
      machinePools: NOT_SERVED,
      healthChecks: NOT_SERVED,
      ...(providers === null ? {} : { providers }),
      controlPlanes: new Map(),
    });
  }

  function classOf(objects: readonly KubeObject[], name = "quick-start"): ClusterClassObject {
    const found = ofKind<ClusterClassObject>(objects, "ClusterClass").find((item) => item.metadata.name === name);

    if (found === undefined) throw new Error(`No ClusterClass ${name}`);
    return found;
  }

  const rowOf = (index: ContextIndex, clusterClass: ClusterClassObject, memo = new StatusMemo()) =>
    clusterClassRowOf(index, clusterClass, CAPTURE, memo);

  it.each(STATES)(
    "counts each Cluster of %s under the class that classReferenceOf gives it, and one with none nowhere",
    (state) => {
      const objects = fixtureSetWithClass(state);
      const { clustersByClass } = indexOf(objects);
      const expected = ofKind<ClusterObject>(objects, "Cluster").flatMap((cluster) => {
        const reference = classReferenceOf(cluster);

        return reference === undefined
          ? []
          : [[`${reference.namespace}/${reference.name}`, cluster.metadata.name] as const];
      });

      expect(
        [...clustersByClass].flatMap(([key, clusters]) => clusters.map((item) => [key, item.metadata.name])),
      ).toEqual(expected);
    },
  );

  it("finds the Cluster of another namespace that names the class, and not once its own namespace was not read", () => {
    const objects = fixtureSetWithClass("topology-shared-class");
    const clusterClass = classOf(objects, "topology-full");

    expect(names(rowOf(indexOf(objects), clusterClass).clusters.map(({ cluster }) => cluster) as never[])).toEqual([
      "freelens-capi-topology-shared-class",
    ]);

    const without = rowOf(indexOf(objects, { loaded: ["freelens-capi-topology-states"] }), clusterClass);

    expect(without.clusters).toEqual([]);
    expect(without.clustersRead).toMatchObject({ waiting: ["freelens-capi-topology-shared-class"] });
  });

  it("puts the Clusters in the order of their names, then of their namespaces", () => {
    const objects = fixtureSet("healthy");
    const [cluster] = ofKind<ClusterObject & { spec: { topology: object } }>(objects, "Cluster");
    const copy = (name: string, namespace: string) =>
      withMetadata(
        {
          ...cluster,
          spec: {
            ...cluster.spec,
            topology: {
              ...cluster.spec.topology,
              classRef: { name: "quick-start", namespace: "freelens-capi-healthy" },
            },
          },
        },
        { name, namespace, uid: `${namespace}/${name}` },
      ) as unknown as KubeObject;
    const held = [classOf(objects) as unknown as KubeObject, copy("b", "x"), copy("a", "z"), copy("a", "y")];

    expect(
      rowOf(indexOf(held), classOf(held)).clusters.map(({ cluster: { metadata } }) => [
        metadata.name,
        metadata.namespace,
      ]),
    ).toEqual([
      ["a", "y"],
      ["a", "z"],
      ["b", "x"],
    ]);
  });

  it("evaluates each Cluster with the class and the controllers alone, so that the model notes its MachinePools as not given, never as none", () => {
    const objects = fixtureSet("machine-pools");
    const index = indexOf(objects);
    const [cluster] = ofKind<ClusterObject>(objects, "Cluster");
    const [{ status }] = rowOf(index, classOf(objects)).clusters;

    expect(status).toEqual(
      statusOf(cluster, {
        now: CAPTURE,
        clusterClass: classOf(objects),
        controllers: index.controllers.record,
      }),
    );
    expect(status.notes).toContainEqual({ code: "input-not-given", input: "machinePools" });
    // The function of the other lists takes a kind with no key for one that the cluster does not serve, and says nothing.
    expect(
      statusOf(cluster, clusterContextOf(index, cluster, CAPTURE, new StatusMemo()).context).notes,
    ).not.toContainEqual({ code: "input-not-given", input: "machinePools" });
  });

  it("gives the class what statusOf gives it with the controllers alone, and is pending while their read has not answered", () => {
    const objects = fixtureSet("topology-states");
    const clusterClass = classOf(objects, "topology-old-reference");
    const index = indexOf(objects);
    const row = rowOf(index, clusterClass);

    expect(row.status).toEqual(statusOf(clusterClass, { now: CAPTURE, controllers: index.controllers.record }));
    expect(row.pending).toBe(false);
    expect(row.controllersReadOnce).toBeUndefined();
    expect(
      rowOf(indexOf(objects, { providers: providersOf(source("deployments", [], { state: "pending" })) }), clusterClass)
        .pending,
    ).toBe(true);
  });

  it("keeps the results while their keys hold, and computes those of the Clusters again when the class changes", () => {
    const objects = fixtureSet("healthy");
    const memo = new StatusMemo();

    rowOf(indexOf(objects), classOf(objects), memo);
    // The class, and its one Cluster.
    expect(memo.computed).toBe(2);
    rowOf(indexOf(objects), classOf(objects), memo);
    expect(memo.computed).toBe(2);

    const changed = objects.map((object) =>
      object.kind === "ClusterClass" ? withMetadata(object, { resourceVersion: "changed" }) : object,
    );

    rowOf(indexOf(changed), classOf(changed), memo);
    expect(memo.computed).toBe(4);
  });
});

describe("the row of an ExtensionConfig of its own list (SPEC-0015, What the views read; SPEC-0003, What it takes and returns)", () => {
  const EXTENSIONS = extensionConfigFixtures() as unknown as readonly ExtensionConfigObject[];
  const indexOf = (providers?: ProvidersObjects) => extensionSourceOf([], { providers }).index();

  it("gives every ExtensionConfig of the fixtures what the model says of it with the controllers alone, and its conditions", () => {
    const index = indexOf();

    expect(EXTENSIONS.length).toBeGreaterThan(0);
    for (const extension of EXTENSIONS) {
      const row = extensionConfigRowOf(index, extension, CAPTURE, new StatusMemo());
      const context = { now: CAPTURE, controllers: index.controllers.record };

      expect(row.extension).toBe(extension);
      expect(row.status, extension.metadata.name).toEqual(statusOf(extension, context));
      expect(row.conditions, extension.metadata.name).toEqual(conditionsOf(extension, context));
      expect(row.pending).toBe(false);
    }
  });

  it("is pending while the read of the providers has not answered, and says the time of one that the host does not follow", () => {
    const rowWith = (options: Parameters<typeof source>[2]) =>
      extensionConfigRowOf(
        indexOf(providersOf(source("deployments", [], options))),
        EXTENSIONS[0],
        CAPTURE,
        new StatusMemo(),
      );

    expect(rowWith({ state: "pending" }).pending).toBe(true);
    expect(rowWith({}).controllersReadOnce).toBeUndefined();
    expect(rowWith({ notFollowed: true, readAt: 5_000 }).controllersReadOnce).toBe(5_000);
  });

  it("keeps the result while its key holds, and computes it again when the extension changes", () => {
    const memo = new StatusMemo();
    const computedAfter = (extension: ExtensionConfigObject) => {
      extensionConfigRowOf(indexOf(), extension, CAPTURE, memo);
      return memo.computed;
    };

    expect(computedAfter(EXTENSIONS[0])).toBe(1);
    expect(computedAfter(EXTENSIONS[0])).toBe(1);
    expect(computedAfter(withMetadata(EXTENSIONS[0], { resourceVersion: "changed" }))).toBe(2);
  });
});

describe("the row of an IPAddressClaim of its own list (SPEC-0015, P1, P4, P5, P8, What the views read)", () => {
  const NAMESPACE = "freelens-capi-ip-addresses";
  const PROVIDER = "ipam-example";

  function objectsOfSet(): KubeObjectData[] {
    return hostObjects(fixtureSet("ip-addresses")) as unknown as KubeObjectData[];
  }

  function rowIn(objects: ContextObjects, name: string, memo = new StatusMemo()): IPAddressClaimRow {
    const index = indexContext(objects);
    const claim = objects.ipam?.claims.items.find((each) => each.metadata.name === name);

    if (claim === undefined) throw new Error(`no claim ${name}`);
    return ipAddressClaimRowOf(index, claim, CAPTURE, memo);
  }

  const rowOf = (name: string, options: IpamOptions = {}) => rowIn(ipamObjectsOf(objectsOfSet(), options), name);

  // The definition of the AddressPools with the label of its provider, which no definition of the fixtures has.
  const LABELLED: DefinitionRead = {
    state: "read",
    definition: definitionOf(
      withMetadata(POOL_DEFINITIONS.AddressPool, {
        labels: { "cluster.x-k8s.io/v1beta2": "v1alpha1", "cluster.x-k8s.io/provider": PROVIDER },
      }),
    ) as DefinitionData,
  };
  const STOPPED = providersOf(
    source("deployments", [providerDeployment("ipam", "ipam-system", PROVIDER, "False", { reason: "Stopped" })]),
  );

  it("gives every claim of the fixtures what the model says of it with its Cluster, and what it is joined to", () => {
    const objects = objectsOfSet();
    const index = indexContext(ipamObjectsOf(objects));
    const cluster = objects.find((object) => object.kind === "Cluster") as ClusterObject;
    const rows = ofKind<IPAddressClaimObject>(objects as never, "IPAddressClaim").map((claim) => {
      const row = ipAddressClaimRowOf(index, claim, CAPTURE, new StatusMemo());
      const given = typeof row.cluster === "object";

      expect(row.claim).toBe(claim);
      expect(row.pending).toBe(false);
      expect(row.status).toEqual(
        statusOf(claim, { now: CAPTURE, healthChecks: [], controllers: {}, ...(given ? { cluster } : {}) }),
      );
      expect(row.inputs).toEqual({
        cluster: given ? "given" : "not-read",
        healthChecks: "given",
        controllers: "given",
      });
      return [
        claim.metadata.name,
        row.clusterName,
        given ? "given" : row.cluster,
        row.machine.state,
        row.pool.read.state,
        row.address.state,
      ];
    });

    expect(rows).toEqual([
      ["by-label", NAMESPACE, "given", "none", "found", "none"],
      ["cluster-gone", "freelens-capi-gone", "not-found", "none", "found", "none"],
      ["deleting", NAMESPACE, "given", "none", "found", "none"],
      ["deprecated-ready", NAMESPACE, "given", "none", "found", "none"],
      ["exhausted", NAMESPACE, "given", "none", "found", "none"],
      ["fulfilled", NAMESPACE, "given", "found", "found", "found"],
      ["fulfilled-v6", NAMESPACE, "given", "found", "found", "found"],
      ["no-cluster", undefined, "none", "none", "found", "none"],
      ["no-condition", NAMESPACE, "given", "none", "found", "found"],
      ["no-kind", NAMESPACE, "given", "none", "unread", "none"],
      ["no-pool", NAMESPACE, "given", "none", "unread", "none"],
      ["pool-not-ready", NAMESPACE, "given", "none", "found", "none"],
      ["waiting", NAMESPACE, "given", "none", "found", "none"],
    ]);
  });

  it("is pending while its Cluster, the read of the providers or the definition of its pool loads, and for no other read", () => {
    const pendingWith = (options: IpamOptions) => rowOf("waiting", options).pending;
    const loading = providersOf(source("deployments", [], { state: "pending" }));

    expect(pendingWith({ pending: ["clusters"] })).toBe(true);
    expect(pendingWith({ providers: loading })).toBe(true);
    expect(pendingWith({ definitions: { AddressPool: { state: "pending" } } })).toBe(true);
    expect(pendingWith({ pending: ["machines", "addresses", "addressPools"] })).toBe(false);
  });

  it("is pending for a claim whose kind of pool the page has not taken from the claims yet", () => {
    const objects = ipamObjectsOf(objectsOfSet());
    const row = rowIn(
      { ...objects, ipam: { ...(objects.ipam as NonNullable<ContextObjects["ipam"]>), pools: new Map() } },
      "waiting",
    );

    expect(row.pool.read).toEqual({ state: "pending" });
    expect(row.pending).toBe(true);
  });

  it("waits for no Cluster for a claim that names none, whose input is not read", () => {
    const row = rowOf("no-cluster", { pending: ["clusters"] });

    expect(row).toMatchObject({ pending: false, cluster: "none", clusterName: undefined });
    expect(row.inputs.cluster).toBe("not-read");
    // The model notes no Cluster that it was not given, since the claim names none.
    expect(row.status.notes.filter((note) => note.code === "input-not-given" && note.input === "cluster")).toEqual([]);
  });

  it("gives the model the Cluster of the label, so that the claim reads Paused with it (P5)", () => {
    const paused = objectsOfSet();
    const cluster = paused.find((object) => object.kind === "Cluster") as { spec?: Record<string, unknown> };

    cluster.spec = { ...cluster.spec, paused: true };
    expect(rowIn(ipamObjectsOf(paused), "by-label").status.freshness.map((mark) => mark.cause)).toEqual(["Paused"]);
    expect(rowIn(ipamObjectsOf(paused), "no-cluster").status.freshness).toEqual([]);
  });

  it("takes the provider of the definition of its pool, for Controller not available, and none from a definition with no label", () => {
    const marked = rowOf("waiting", { definitions: { AddressPool: LABELLED }, providers: STOPPED });

    expect(marked.status.freshness).toMatchObject([{ cause: "Controller not available", provider: PROVIDER }]);
    expect(rowOf("waiting", { providers: STOPPED }).status.freshness).toEqual([]);
    expect(
      rowOf("fulfilled-v6", { definitions: { AddressPool: LABELLED }, providers: STOPPED }).status.freshness,
    ).toEqual([]);
  });

  it("gives the conditions of its pool as the model reads them, by its label or without one", () => {
    const { read } = rowOf("pool-not-ready").pool;

    expect(read).toMatchObject({
      state: "found",
      conditions: {
        state: "read",
        conditions: [{ type: "Ready", status: "False", reason: "NoPrefix", weight: "Issue" }],
      },
    });
    expect(rowOf("fulfilled-v6").pool.read).toMatchObject({
      state: "found",
      conditions: { state: "read", conditions: [] },
    });

    // In the context of the role that the reference of a claim gives it, with the contract that its definition names.
    const memo = new StatusMemo();
    const asked = vi.spyOn(memo, "conditions");

    rowIn(ipamObjectsOf(objectsOfSet()), "waiting", memo);
    rowIn(ipamObjectsOf(objectsOfSet()), "fulfilled-v6", memo);
    expect(
      asked.mock.calls.flatMap(([object, { role, contract }]) =>
        object.kind === "IPAddressClaim" ? [] : [[object.kind, role, contract]],
      ),
    ).toEqual([
      ["AddressPool", "ipam-pool", "v1beta2"],
      ["PrefixPool", "ipam-pool", undefined],
    ]);
  });

  it("gives no Machine, no address and no pool of a kind that is not read, never one for another", () => {
    const states = (options: IpamOptions) => {
      const { machine, address, pool } = rowOf("fulfilled", options);

      return [machine.state, address.state, pool.read.state];
    };
    const kinds: readonly IpamKind[] = ["machines", "addresses", "addressPools"];

    expect(states({})).toEqual(["found", "found", "found"]);
    expect(states({ pending: kinds })).toEqual(["pending", "pending", "pending"]);
    expect(states({ held: kinds })).toEqual(["held", "held", "unread"]);
    expect(states({ notServed: kinds })).toEqual(["not-served", "not-served", "unread"]);
    expect(rowOf("fulfilled", { held: ["addresses"] }).address).toEqual({ state: "held", name: "fulfilled" });
  });

  it("holds an index of these kinds only for a view that gives them", () => {
    const { ipam: _, ...objects } = ipamObjectsOf(objectsOfSet());

    expect(indexContext(objects).ipam).toBeUndefined();
    expect(contextVersions({ ...objects })).not.toContain("IPAddressClaim");
    expect(indexContext(ipamObjectsOf(objectsOfSet())).ipam?.claims).toHaveLength(
      ofKind(fixtureSet("ip-addresses"), "IPAddressClaim").length,
    );
  });

  it("changes the version of the indexes with a claim, an address, a pool and the resolution of a kind, and with nothing else", () => {
    const objects = objectsOfSet();
    const versionWith = (kind: string) =>
      contextVersions(
        ipamObjectsOf(
          objects.map((object) => (object.kind === kind ? withMetadata(object, { resourceVersion: "2" }) : object)),
        ),
      );
    const before = contextVersions(ipamObjectsOf(objects));

    expect(contextVersions(ipamObjectsOf([...objects]))).toBe(before);
    for (const kind of ["IPAddressClaim", "IPAddress", "AddressPool", "PrefixPool", "Machine", "Cluster"]) {
      expect(versionWith(kind), kind).not.toBe(before);
    }
    expect(versionWith("DevMachine")).toBe(before);
    expect(contextVersions(ipamObjectsOf(objects, { definitions: { AddressPool: LABELLED } }))).not.toBe(before);
  });

  it("changes the version of the indexes with the definition of the kind of an owner, and with that of a pool of the tree, which no store holds (P7)", () => {
    const objects = objectsOfSet();
    const given = ipamObjectsOf(objects);
    const ownersWith = (state: "pending" | "not-served") =>
      contextVersions(ipamObjectsOf(objects, { owners: { DevMachine: { state } } }));
    const treeWith = (pools: ReadonlyMap<string, ResolvedPool> | undefined) => {
      const { tree } = treeSourceOf(objects).objects;

      return contextVersions({ ...given, tree: { ...(tree as NonNullable<ContextObjects["tree"]>), pools } });
    };
    const reference = { apiGroup: "a.group", kind: "APool", name: "blue" };
    const pending = new Map([["a.group/APool", { state: "pending", reference }]] as const);

    expect(new Set([contextVersions(given), ownersWith("pending"), ownersWith("not-served")]).size).toBe(3);
    expect(treeWith(pending)).toBe(treeWith(new Map(pending)));
    expect(treeWith(pending)).not.toBe(treeWith(undefined));
    expect(treeWith(pending)).not.toBe(
      treeWith(
        new Map([
          ["a.group/APool", { state: "unresolved", reference, reason: "not-served", failure: undefined }],
        ] as const),
      ),
    );
  });

  it("gives the health of its pool by the rule of its role, with the contract and the provider that its definition names (P7)", () => {
    const memo = new StatusMemo();
    const asked = vi.spyOn(memo, "status");
    const { read } = rowIn(
      ipamObjectsOf(objectsOfSet(), { definitions: { AddressPool: LABELLED }, providers: STOPPED }),
      "pool-not-ready",
      memo,
    ).pool;

    expect(read).toMatchObject({
      state: "found",
      status: { health: { health: "Unhealthy" }, freshness: [{ cause: "Controller not available" }] },
    });
    expect(asked.mock.calls.find(([object]) => object.kind === "AddressPool")?.[1]).toMatchObject({
      role: "ipam-pool",
      contract: "v1beta2",
      provider: PROVIDER,
    });
  });

  describe("the row of an IPAddress, for its details (P7)", () => {
    function addressRowIn(objects: ContextObjects, name: string, memo = new StatusMemo()) {
      const index = indexContext(objects);
      const address = objects.ipam?.addresses.items.find((each) => each.metadata.name === name);

      if (address === undefined) throw new Error(`no address ${name}`);
      return { index, row: ipAddressRowOf(index, address, CAPTURE, memo) };
    }

    it("joins every address of the fixtures to the claim that it names and to its own pool", () => {
      const objects = ipamObjectsOf(objectsOfSet());
      const rows = (objects.ipam?.addresses.items ?? []).map(({ metadata }) => {
        const { row } = addressRowIn(objects, metadata.name ?? "");

        expect(row.pending).toBe(false);
        expect(row.status.health.health).toBe("none");
        return [metadata.name, row.claim.state, row.claim.name, row.pool.kind, row.pool.name, row.pool.read.state];
      });

      expect(rows).toEqual([
        ["fulfilled", "found", "fulfilled", "AddressPool", "ready", "found"],
        ["fulfilled-v6", "found", "fulfilled-v6", "PrefixPool", "unreported", "found"],
        ["no-condition", "found", "no-condition", "AddressPool", "ready", "found"],
        ["orphan", "not-found", "released", "AddressPool", "ready", "found"],
        ["other", "found", "fulfilled", "AddressPool", "ready", "found"],
      ]);
    });

    it("has the row that its claim has in the list, computed once for the two", () => {
      const objects = ipamObjectsOf(objectsOfSet());
      const memo = new StatusMemo();
      const { index, row } = addressRowIn(objects, "fulfilled", memo);
      const { computed } = memo;
      const claim = objects.ipam?.claims.items.find(
        (each) => each.metadata.name === "fulfilled",
      ) as IPAddressClaimObject;

      // The claim, its address and the pool of the two.
      expect(computed).toBe(3);
      expect(row.claim).toEqual({
        state: "found",
        name: "fulfilled",
        row: ipAddressClaimRowOf(index, claim, CAPTURE, memo),
      });
      expect(memo.computed).toBe(computed);
    });

    it("says how the claims were not read, never that its claim is not found, and waits for none of them", () => {
      const rowWith = (options: IpamOptions) => addressRowIn(ipamObjectsOf(objectsOfSet(), options), "orphan").row;

      for (const [options, state] of [
        [{ pending: ["claims"] }, "pending"],
        [{ held: ["claims"] }, "held"],
        [{ filter: [] }, "not-read"],
        [{ notServed: ["claims"] }, "not-served"],
      ] as const) {
        expect(rowWith(options), state).toMatchObject({ claim: { state, name: "released" }, pending: false });
      }
      expect(rowWith({ providers: providersOf(source("deployments", [], { state: "pending" })) }).pending).toBe(true);
    });

    it("finds the claim in its own namespace alone", () => {
      const objects = objectsOfSet().map((object) =>
        object.kind === "IPAddressClaim" ? withMetadata(object, { namespace: "another" }) : object,
      );

      expect(addressRowIn(ipamObjectsOf(objects), "fulfilled").row.claim).toEqual({
        state: "not-found",
        name: "fulfilled",
      });

      // One of the same name in another namespace, read too, is not the claim of the address.
      const homonyms = [...objectsOfSet(), ...objects.filter((object) => object.kind === "IPAddressClaim")];

      expect(addressRowIn(ipamObjectsOf(homonyms), "fulfilled").row.claim).toMatchObject({
        state: "found",
        row: { claim: { metadata: { namespace: "freelens-capi-ip-addresses" } } },
      });
    });
  });

  it("computes a result once while nothing that it takes changes", () => {
    const objects = objectsOfSet();
    const memo = new StatusMemo();

    rowIn(ipamObjectsOf(objects), "waiting", memo);

    const { computed } = memo;

    // The claim and its pool.
    expect(computed).toBe(2);
    rowIn(ipamObjectsOf(objects), "waiting", memo);
    expect(memo.computed).toBe(computed);
    rowIn(ipamObjectsOf(objects, { definitions: { AddressPool: LABELLED } }), "waiting", memo);
    expect(memo.computed).toBe(computed + 2);
  });
});

describe("the row of a MachineHealthCheck of its own list (SPEC-0013, P2, P13; SPEC-0003, P11)", () => {
  const SET = "health-check-states";
  const GIVEN = { cluster: "given", machines: "given", healthChecks: "given", controllers: "given" };

  function checkOf(objects: readonly KubeObjectData[], name: string): MachineHealthCheckObject {
    const found = objects.find((object) => object.kind === "MachineHealthCheck" && object.metadata.name === name);

    if (found === undefined) throw new Error(`no MachineHealthCheck ${name}`);
    return found as MachineHealthCheckObject;
  }

  function rowOf(
    name: string,
    options: IndexOptions & {
      readonly objects?: readonly KubeObjectData[];
      readonly memo?: StatusMemo;
      readonly now?: number;
    } = {},
  ): HealthCheckRow {
    const objects = options.objects ?? fixtureSet(SET);

    return healthCheckRowOf(
      indexWith(objects, options),
      checkOf(objects, name),
      options.now ?? CAPTURE,
      options.memo ?? new StatusMemo(),
    );
  }

  const unhealthyOf = (row: HealthCheckRow) =>
    row.outputs.unhealthy?.map(({ machine }) => machine.name?.replace(`freelens-capi-${SET}-`, ""));

  // The set with the Machines whose name ends so changed.
  const withMachine = (end: string, change: (machine: KubeObjectData) => KubeObjectData | undefined) =>
    (fixtureSet(SET) as KubeObjectData[]).flatMap((object) =>
      object.kind === "Machine" && object.metadata.name?.endsWith(end) === true ? (change(object) ?? []) : [object],
    );

  it.each(STATES.filter((state) => ofKind(fixtureSet(state), "MachineHealthCheck").length > 0))(
    "gives each MachineHealthCheck of %s the status of the overview, and what the model returns with the Machines that its targets name",
    (state) => {
      const objects = fixtureSet(state) as KubeObjectData[];
      const index = indexWith(objects);
      const checks = objects.filter((object) => object.kind === "MachineHealthCheck") as MachineHealthCheckObject[];

      for (const check of checks) {
        const cluster = objects.find(
          (each) => each.kind === "Cluster" && each.metadata.name === check.spec?.clusterName,
        ) as ClusterObject;
        const targets = check.status?.targets ?? [];
        const machines = targets.map((name) =>
          objects.find((each) => each.kind === "Machine" && each.metadata.name === name),
        );
        const context: StatusContext = {
          now: CAPTURE,
          cluster,
          machines: machines.filter((machine) => machine !== undefined) as never[],
          healthChecks: checks,
          controllers: index.controllers.record,
        };
        const parts = clusterObjectsOf(index, cluster, CAPTURE, new StatusMemo()).healthChecks;
        const part = typeof parts === "string" ? undefined : parts.find((each) => each.object === check);
        const row = healthCheckRowOf(index, check, CAPTURE, new StatusMemo());

        expect(part).toBeDefined();
        expect(row.status).toEqual(part?.status);
        expect(row.status).toEqual(statusOf(check, context));
        expect(row.conditions).toEqual(conditionsOf(check, context));
        expect(row.outputs).toEqual(healthCheckOf(check, context));
        expect(row.check).toBe(check);
        expect(row.cluster).toEqual({ object: cluster });
        expect(row.inputs).toEqual(GIVEN);
        expect(row.pending).toBe(false);
      }
    },
  );

  it("holds the fields of every row and the outputs, and nothing of the context that they were computed with", () => {
    expect(Object.keys(rowOf("at-the-bound")).sort()).toEqual([
      "check",
      "cluster",
      "conditions",
      "controllersReadOnce",
      "inputs",
      "outputs",
      "pending",
      "status",
    ]);
  });

  it.each([
    ["machines", KEYS.machines],
    ["cluster", CLUSTERS],
    ["healthChecks", KEYS.healthChecks],
  ] as const)("is pending while the %s of its namespace load, with no mark computed without them", (input, key) => {
    const row = rowOf("at-the-bound", { pending: [key] });

    expect(row.pending).toBe(true);
    expect(row.inputs).toEqual({ ...GIVEN, [input]: "pending" });
    expect(row.outputs.unhealthy === undefined).toBe(input === "machines");
    if (input === "cluster") expect(row.cluster).toBe("pending");
  });

  it("is pending while the read of the providers has not answered", () => {
    const row = rowOf("at-the-bound", { providers: providersOf(source("deployments", [], { state: "pending" })) });

    expect(row.pending).toBe(true);
    expect(row.inputs).toEqual({ ...GIVEN, controllers: "pending" });
  });

  it("gives no Machines when they were not read: its unhealthy targets are not known, and it is Unknown where the counts do not say", () => {
    const row = rowOf("at-the-bound", { refused: [KEYS.machines] });

    expect(row.inputs).toEqual({ ...GIVEN, machines: "held" });
    expect(row.pending).toBe(false);
    expect(row.outputs.unhealthy).toBeUndefined();
    expect(row.status.health.health).toBe("Unknown");
    // The same check with its Machines read.
    expect(unhealthyOf(rowOf("at-the-bound"))).toEqual(["workers-c7fpx"]);
    expect(rowOf("at-the-bound").status.health.health).toBe("Degraded");
    // Every target of this one is healthy, which its counts alone say.
    expect(rowOf("below-the-range", { refused: [KEYS.machines] }).status.health.health).toBe("Healthy");
  });

  it("gives an empty list of Machines on a cluster that serves none", () => {
    const row = rowOf("at-the-bound", {
      change: (objects) => ({ ...objects, machines: { key: undefined, items: [] } }),
    });

    expect(row.inputs).toEqual(GIVEN);
    expect(row.outputs.unhealthy).toEqual([]);
  });

  it("takes the Machines that its targets name alone, each once, and leaves out a target that has no Machine", () => {
    // `m9xhs`, unhealthy too, is a target of another check of the same Cluster.
    expect(unhealthyOf(rowOf("above-the-limit"))).toEqual(["workers-l6tkd", "workers-m9xhs"]);
    expect(unhealthyOf(rowOf("above-the-limit", { objects: withMachine("-l6tkd", () => undefined) }))).toEqual([
      "workers-m9xhs",
    ]);

    const twice = (fixtureSet(SET) as KubeObjectData[]).map((object) =>
      object.kind === "MachineHealthCheck" && object.metadata.name === "above-the-limit"
        ? withStatus(object, {
            targets: [...((object as MachineHealthCheckObject).status?.targets ?? [])].flatMap((name) => [name, name]),
          })
        : object,
    );

    expect(unhealthyOf(rowOf("above-the-limit", { objects: twice }))).toEqual(["workers-l6tkd", "workers-m9xhs"]);
  });

  it("leaves out a Machine of the name of a target that is of another Cluster", () => {
    const objects = withMachine("-c7fpx", (machine) =>
      withMetadata(machine, { labels: { ...machine.metadata.labels, [NAMES_LABEL]: "another" } }),
    );

    expect(unhealthyOf(rowOf("at-the-bound", { objects }))).toEqual([]);
  });

  it("keeps what the model gave while nothing changes, and computes the outputs alone again once their own time has come", () => {
    const memo = new StatusMemo();
    const first = rowOf("at-the-bound", { memo });
    const again = rowOf("at-the-bound", { memo, now: CAPTURE + 1000 });
    const { computed } = memo;

    // The timeout of the condition of `g5rnd` passes 180 seconds after the time of the set, and the threshold of the
    // remediation of `c7fpx`, 10 minutes, began 2 seconds before it (the README of the set). The status names no time.
    const threshold = CAPTURE + 598_000;

    expect(first.outputs.changesAt).toBe(CAPTURE + 180_000);
    expect(first.status.changesAt).toBeUndefined();
    expect(again.outputs).toBe(first.outputs);
    expect(again.status).toBe(first.status);
    expect(computed).toBe(1);

    const due = rowOf("at-the-bound", { memo, now: CAPTURE + 180_000 });

    expect(due.outputs).not.toBe(first.outputs);
    expect(due.outputs.changesAt).toBe(threshold);
    expect(due.status).toBe(first.status);
    expect(due.conditions).toBe(first.conditions);
    expect(memo.computed).toBe(1);
    expect(rowOf("at-the-bound", { memo, now: threshold - 1 }).outputs).toBe(due.outputs);

    const last = rowOf("at-the-bound", { memo, now: threshold });

    expect(last.outputs.changesAt).toBeUndefined();
    // With no other time to come, they hold.
    expect(rowOf("at-the-bound", { memo, now: threshold + 1000 }).outputs).toBe(last.outputs);
    expect(last.status).toBe(first.status);
    expect(memo.computed).toBe(1);
  });

  it("computes them again when a target changes", () => {
    const memo = new StatusMemo();
    const failing = withMachine("-g5rnd", (machine) =>
      withMetadata(withCondition(machine, "HealthCheckSucceeded", { status: "False" }), { resourceVersion: "2" }),
    );

    expect(unhealthyOf(rowOf("at-the-bound", { memo }))).toEqual(["workers-c7fpx"]);
    expect(unhealthyOf(rowOf("at-the-bound", { memo, objects: failing }))).toEqual(["workers-c7fpx", "workers-g5rnd"]);
    expect(memo.computed).toBe(2);
  });

  it("computes them for a key that it does not hold, also when no status was asked with it before", () => {
    const memo = new StatusMemo();
    const check = checkOf(fixtureSet(SET), "at-the-bound");
    const machines = ofKind(fixtureSet(SET), "Machine").filter((machine) =>
      machine.metadata.name?.endsWith("-c7fpx"),
    ) as never[];

    expect(memo.healthCheck(check, { now: CAPTURE }, "without")?.unhealthy).toBeUndefined();
    expect(memo.healthCheck(check, { now: CAPTURE, machines }, "with")?.unhealthy).toHaveLength(1);
  });

  it("gives none for an object that is not a MachineHealthCheck", () => {
    const [cluster] = ofKind<ClusterObject>(fixtureSet(SET), "Cluster");

    expect(new StatusMemo().healthCheck(cluster, { now: CAPTURE }, "key")).toBeUndefined();
  });
});

describe("the row of a ClusterResourceSet of its own list (SPEC-0014, P2, P5, P6, What the views read)", () => {
  const CLUSTER = "cluster.x-k8s.io/Cluster";
  const BINDING = "addons.cluster.x-k8s.io/ClusterResourceSetBinding";
  const REFUSED = [{ refused: true, message: "forbidden" }];
  const { a, b, c } = ADD_ON_CLUSTERS;

  const everyObject = () => hostObjects(addOnObjects()) as unknown as KubeObjectData[];

  // What the page of the ClusterResourceSets gives the context for these objects.
  function pageObjects(objects: readonly KubeObjectData[], options: TreeSourceOptions = {}): ContextObjects {
    const { clusters, objects: read } = treeSourceOf(objects, {
      cluster: { namespace: ADD_ON_NAMESPACE, name: a },
      providers: READ_NO_DEPLOYMENT,
      ...options,
    });
    const { tree, ...others } = read;

    if (tree === undefined) throw new Error("no kinds of the add-ons");
    return {
      ...others,
      clusters,
      addOns: { sets: tree.clusterResourceSets, bindings: tree.clusterResourceSetBindings },
    };
  }

  function rowOf(
    name: string,
    options: TreeSourceOptions = {},
    objects: readonly KubeObjectData[] = everyObject(),
    memo = new StatusMemo(),
  ) {
    const index = indexContext(pageObjects(objects, options));
    const set = index.objects.addOns?.sets.items.find((each) => each.metadata.name === name);

    if (set === undefined) throw new Error(`no ClusterResourceSet ${name}`);
    return clusterResourceSetRowOf(index, set, CAPTURE, memo);
  }

  // The health of each set, and the Clusters that it is of, those that it no longer reaches with a mark.
  const EXPECTED: Readonly<Record<(typeof ADD_ON_SETS)[number], readonly [string, readonly string[]]>> = {
    complete: ["Healthy", [a, b]],
    missing: ["Degraded", [a, b]],
    "apply-failed": ["Unhealthy", [a, b]],
    unreadable: ["Unknown", [a, b]],
    "wrong-type": ["Unhealthy", [a]],
    "read-failed": ["Unhealthy", [a]],
    unreachable: ["Unhealthy", [b]],
    "left-behind": ["Unhealthy", []],
    stale: ["Healthy", [a, `${c}, not reached`]],
    "no-selector": ["Unknown", []],
    paused: ["Unknown", [a]],
    reconcile: ["Healthy", [a, b]],
    deleting: ["none", [a]],
  };

  it.each(ADD_ON_SETS)("gives %s its health and its Clusters", (name) => {
    const row = rowOf(name);

    expect(row.set.metadata.name).toBe(name);
    expect([
      row.status.health.health,
      row.clusters.map((cluster) => (cluster.reached ? cluster.name : `${cluster.name}, not reached`)),
    ]).toEqual(EXPECTED[name]);
    expect(row).toMatchObject({ pending: false, clustersRead: "given", bindingsRead: "given" });
    expect(row.controllersReadOnce).toBeUndefined();
  });

  it("gives the model the bindings, each with its Cluster and with whether the set reaches it, and no Cluster of its own", () => {
    const objects = everyObject();
    const row = rowOf("stale", {}, objects);
    const of = (kind: string, name: string) =>
      objects.find((object) => object.kind === kind && object.metadata.name === name) as never;
    const bound = (name: string, reached: boolean) => ({
      binding: of("ClusterResourceSetBinding", name),
      cluster: of("Cluster", name),
      reached,
    });

    expect(row.status).toEqual(
      statusOf(row.set, {
        now: CAPTURE,
        healthChecks: [],
        controllers: {},
        bindings: [bound(a, true), bound(b, false), bound(c, false)],
      }),
    );
    expect(row.inputs.cluster).toBe("not-read");
    // The model notes no input as not given: neither the bindings nor a Cluster.
    expect(row.status.notes.filter((note) => note.code === "input-not-given")).toEqual([]);
  });

  it("is pending while the Clusters, the bindings or the read of the providers loads", () => {
    const loading = providersOf(source("deployments", [], { state: "pending" }));

    expect(rowOf("complete", { pending: [CLUSTER] })).toMatchObject({ pending: true, clustersRead: "pending" });
    expect(rowOf("complete", { pending: [BINDING] })).toMatchObject({
      pending: true,
      bindingsRead: "pending",
      clusters: [
        { name: a, reached: true, recorded: undefined },
        { name: b, reached: true, recorded: undefined },
      ],
    });
    expect(rowOf("complete", { providers: loading })).toMatchObject({
      pending: true,
      clustersRead: "given",
      bindingsRead: "given",
    });
  });

  it("rests on ResourcesApplied alone with the bindings refused, which the model notes, never as if there were none", () => {
    const row = rowOf("missing", { failures: { [BINDING]: REFUSED } });

    expect(row).toMatchObject({ pending: false, bindingsRead: "held", status: { health: { health: "Healthy" } } });
    expect(row.status.notes).toContainEqual({ code: "input-not-given", input: "bindings" });
    expect(rowOf("no-selector", { failures: { [BINDING]: REFUSED } }).status.notes).not.toContainEqual({
      code: "applied-to-no-cluster",
    });
    expect(rowOf("missing", { notServed: [BINDING] }).bindingsRead).toBe("not-served");
  });

  it("counts a resource missing in every Cluster that a binding names with the Clusters refused", () => {
    // The set that is Healthy because the Cluster with a resource missing is not reached.
    const row = rowOf("stale", { failures: { [CLUSTER]: REFUSED } });

    expect(row).toMatchObject({
      pending: false,
      clustersRead: "held",
      status: { health: { health: "Degraded", issues: [{ cluster: c, state: "missing" }] } },
      clusters: [
        { name: a, object: undefined, reached: undefined },
        { name: c, object: undefined, reached: undefined },
      ],
    });
  });

  it("is of no Cluster when neither kind was read", () => {
    expect(rowOf("complete", { failures: { [CLUSTER]: REFUSED, [BINDING]: REFUSED } }).clusters).toEqual([]);
  });

  it("keeps its result while nothing changes, and computes it again when a Cluster changes its labels", () => {
    const memo = new StatusMemo();
    const objects = everyObject();

    expect(rowOf("missing", {}, objects, memo).status.health.health).toBe("Degraded");
    expect(rowOf("missing", {}, objects, memo).status.health.health).toBe("Degraded");
    expect(memo.computed).toBe(1);

    const unlabelled = objects.map((object) =>
      object.kind === "Cluster" ? withMetadata(object, { labels: {}, resourceVersion: "2" }) : object,
    );

    expect(rowOf("missing", {}, unlabelled, memo).status.health.health).toBe("Healthy");
    expect(memo.computed).toBe(2);
  });

  it("holds an index of the Clusters and of the bindings by namespace only for a view that gives them", () => {
    const { addOns: _, ...objects } = pageObjects(everyObject());
    const index = indexContext(pageObjects(everyObject())).addOns;

    expect(indexContext(objects).addOns).toBeUndefined();
    expect([...(index?.clusters ?? [])].map(([namespace, items]) => [namespace, names(items)])).toEqual([
      [ADD_ON_NAMESPACE, [a, b, c]],
    ]);
    expect([...(index?.bindings ?? [])].map(([namespace, items]) => [namespace, names(items)])).toEqual([
      [ADD_ON_NAMESPACE, [a, b, c]],
    ]);
  });

  it.each(["Cluster", "ClusterResourceSet", "ClusterResourceSetBinding"])(
    "changes the version of the indexes with a %s",
    (kind) => {
      const objects = everyObject();
      const version = (given: readonly KubeObjectData[]) => contextVersions(pageObjects(given));
      const change = objects.map((object) =>
        object.kind === kind ? withMetadata(object, { resourceVersion: "2" }) : object,
      );

      expect(version([...objects])).toBe(version(objects));
      expect(version(change)).not.toBe(version(objects));
    },
  );
});

describe("the row of a MachineDrainRule (SPEC-0013, P9, P13)", () => {
  const rules = ofKind(fixtureSet("health-check-states"), "MachineDrainRule") as unknown as KubeObjectData[];
  const [rule] = rules;
  const objectsWith = (items: readonly KubeObjectData[]): ContextObjects => ({
    ...objectsOf(fixtureSet("health-check-states"), NO_READS),
    drainRules: { key: "drain-rules", items },
  });
  const rowOf = (given: KubeObjectData, memo = new StatusMemo()) =>
    drainRuleRowOf(indexContext(objectsWith([given])), given, CAPTURE, memo);

  it("has no health, for the kind has no status, and no mark (SPEC-0003, P16)", () => {
    const row = rowOf(rule);

    expect(row.rule).toBe(rule);
    expect(row.status.health.health).toBe("none");
    expect(row.status.activities).toEqual({ state: "none" });
  });

  it("says that it is deleting, and computes it again when the rule alone changes", () => {
    const memo = new StatusMemo();
    const deleting = withMetadata(rule, {
      deletionTimestamp: new Date(CAPTURE - 60_000).toISOString(),
      resourceVersion: "deleting",
    });

    rowOf(rule, memo);
    rowOf(rule, memo);
    expect(memo.computed).toBe(1);
    expect(rowOf(deleting, memo).status.activities).toMatchObject({ activities: [{ name: "Deleting" }] });
    expect(memo.computed).toBe(2);
  });

  it("changes the version of the indexes with a rule that changes, comes or goes, and not with a new array of the same", () => {
    const version = (items: readonly KubeObjectData[]) => contextVersions(objectsWith(items));
    const changed = [withMetadata(rule, { resourceVersion: "changed" }), ...rules.slice(1)];

    expect(version([...rules])).toBe(version(rules));
    expect(version(changed)).not.toBe(version(rules));
    expect(version(rules.slice(1))).not.toBe(version(rules));
    expect(version([])).not.toBe(contextVersions({ ...objectsWith([]), drainRules: undefined }));
  });
});
