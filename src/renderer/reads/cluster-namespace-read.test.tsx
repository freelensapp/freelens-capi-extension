// @vitest-environment jsdom

import { act, cleanup, render, screen } from "@testing-library/react";
import { autorun, runInAction } from "mobx";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, addOnObjects } from "../../../integration/__tests__/add-on-objects";
import { TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  definition,
  hostObject,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  OTHER_BOOTSTRAP_API,
  OTHER_BOOTSTRAP_DEFINITION,
  OTHER_CONTROL_PLANE_API,
  OTHER_CONTROL_PLANE_DEFINITION,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  TREE_APIS,
  tenantDefinition,
} from "../../../test/host-stores";
import { withoutProvidersRead } from "../../../test/provider-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects, objectsOfStates, POOL_DEFINITIONS, POOL_GROUP, sourceOf } from "../../../test/view-sources";
import { readFailuresOf } from "../../common/views/cluster-details";
import { buildTree, indexTree } from "../../common/views/cluster-tree";
import {
  clusterClassRowOf,
  controlPlaneRowOf,
  healthCheckRowOf,
  ipAddressClaimRowOf,
  listedControlPlanesOf,
  machineDeploymentRowOf,
  machinePoolRowOf,
  machineRowOf,
  machineSetRowOf,
  StatusMemo,
} from "../../common/views/context";
import { machinesOfDrainRule } from "../../common/views/drain-rule-machines";
import { nameOf } from "../../common/views/objects";
import { countReadOf, namespaceRead, treeNotices } from "../../common/views/read-state";
import * as references from "../../common/views/references";
import { ClusterStore } from "../api/cluster/cluster-v1beta2";
import { ClusterClassStore } from "../api/cluster-class/cluster-class-v1beta2";
import { ClusterResourceSetStore } from "../api/cluster-resource-set/cluster-resource-set-v1beta2";
import {
  ClusterResourceSetBindingStore,
  KubeadmConfigStore,
  KubeadmConfigTemplateStore,
} from "../api/context/context-models";
import { IPAddressStore } from "../api/ip-address/ip-address-v1beta2";
import { IPAddressClaimStore } from "../api/ip-address-claim/ip-address-claim-v1beta2";
import { KubeadmControlPlaneStore } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { MachineStore } from "../api/machine/machine-v1beta2";
import { MachineDeploymentStore } from "../api/machine-deployment/machine-deployment-v1beta2";
import { MachineDrainRuleStore } from "../api/machine-drain-rule/machine-drain-rule-v1beta2";
import { MachineHealthCheckStore } from "../api/machine-health-check/machine-health-check-v1beta2";
import { MachinePoolStore } from "../api/machine-pool/machine-pool-v1beta2";
import { MachineSetStore } from "../api/machine-set/machine-set-v1beta2";
import { ClusterPanel, SourcedClusterView } from "../details/cluster-details-v1beta2";
import {
  CLUSTER_CLASS_VIEW_KINDS,
  CLUSTER_RESOURCE_SET_VIEW_KINDS,
  CLUSTER_VIEW_KINDS,
  ClusterNamespaceRead,
  controlPlaneViewKindsOf,
  IP_ADDRESS_VIEW_KINDS,
  KUBEADM_CONTROL_PLANE_VIEW_KINDS,
  MACHINE_DEPLOYMENT_VIEW_KINDS,
  MACHINE_DRAIN_RULE_VIEW_KINDS,
  MACHINE_HEALTH_CHECK_VIEW_KINDS,
  MACHINE_POOL_VIEW_KINDS,
  MACHINE_SET_VIEW_KINDS,
  MACHINE_VIEW_KINDS,
  otherControlPlaneViewKinds,
  TREE_VIEW_KINDS,
} from "./cluster-namespace-read";
import { publishPageSource } from "./cluster-source";
import { storeKey } from "./page-reads";
import { ProviderObjectStore } from "./provider-object-store";
import { heldProvidersRead } from "./providers-read";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { StubApi, StubWatch, StubWatchOptions } from "../../../test/freelens-extensions";
import type { HostObject } from "../../../test/host-stores";
import type { ClusterClassObject, KubeObjectData, MachineObject, MachinePoolObject } from "../../common/status/index";
import type { ClusterTree, TreeNode } from "../../common/views/cluster-tree";
import type { KindObjects, MachineDeploymentRow, MachineSetRow } from "../../common/views/context";
import type { Cluster } from "../api/cluster/cluster-v1beta2";
import type { ViewKinds } from "./cluster-namespace-read";

// The cases of SPEC-0004, "Tests", "Unit", `cluster-namespace-read.test.ts` (P31): a view of one Cluster whose
// namespace the page reads builds no store of its own; one whose namespace it does not read, and the panel with no
// page mounted, build one store of the model's class for each kind, the Cluster included, and one
// `ProviderObjectStore` for each kind of a provider, with the API that the host registered, never registered with the
// API manager of the host, load that namespace alone, then subscribe each store, and end the subscriptions when the
// view closes; the view shows its Cluster from its own store; the effect run twice leaves one read running; and a
// failure of the read gives the state of the view alone.

const NAMESPACE = "freelens-capi-healthy";
const NAME = "freelens-capi-healthy";

interface OwnStore {
  readonly api: { readonly apiBase: string; readonly kind: string };
  readonly loadAll: ReturnType<typeof vi.fn>;
  readonly subscribe: ReturnType<typeof vi.fn>;
  // The reload of a watch of the store, which fails, and which works when the store tries it again.
  failReload(error: Error): void;
  recoverReload(): void;
}

// The objects that the stores of the extension's own class read of the cluster, by the base of their API, with the
// failures that the next load of a kind reports, each for the namespace of the Cluster.
function serveOwn(objects: readonly HostObject[], failures: Partial<Record<string, unknown[]>> = {}) {
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.cluster.set(api.apiBase, {
      items: objects.filter((object) => object.kind === api.kind),
      failures: (failures[api.kind] ?? []).map((error) => ({ namespace: NAMESPACE, error })),
    });
  }
}

// The stores that the view built since a count, but those of the read of the providers, which `start` holds and the
// module of that read builds (SPEC-0006, P20), and those of the events of the Cluster, which the details of the
// extension read by themselves, whoever reads the namespace (SPEC-0017, P2): their cases are in `events-read.test.ts`
// and in `events-section.test.tsx`. The store of the Warning events of the tree is among those of the read, which
// `byKind` gives, and its cases stand under their own title below (SPEC-0017, P8).
function builtSince(count: number): OwnStore[] {
  return (withoutProvidersRead(host.builtStores.slice(count)) as OwnStore[]).filter(({ api }) => api.kind !== "Event");
}

function view(element: React.ReactElement) {
  return render(element);
}

function own(namespace = NAMESPACE, name = NAME) {
  return <SourcedClusterView namespace={namespace} name={name} host={viewHostOfMocks()} metadata={true} />;
}

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
  Common.logger.error.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("a view of one Cluster whose namespace the page reads", () => {
  it("builds no store of its own, and shows the Cluster from the stores of the page", () => {
    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;
    const unpublish = publishPageSource(sourceOf(objects));

    try {
      view(own());

      expect(builtSince(built)).toEqual([]);
      expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    } finally {
      unpublish();
    }
  });
});

describe("a view of one Cluster whose namespace the page does not read (P31)", () => {
  it("builds a store of the model's class for each kind and one ProviderObjectStore for the kind of a provider, never registered", async () => {
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);
    const built = host.builtStores.length;

    serveOwn(objectsOfStates(["healthy"]));
    view(own());
    await act(async () => undefined);

    const ownStores = builtSince(built);
    const byKind = new Map(ownStores.map((store) => [store.api.kind, store]));

    expect(ownStores.map((store) => store.api.kind).sort()).toEqual(
      [
        "Cluster",
        "ClusterClass",
        "DevCluster",
        "KubeadmControlPlane",
        "Machine",
        "MachineDeployment",
        "MachineHealthCheck",
        "MachinePool",
        "MachineSet",
      ].sort(),
    );
    expect(byKind.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(byKind.get("Machine")).toBeInstanceOf(MachineStore);
    expect(byKind.get("MachineSet")).toBeInstanceOf(MachineSetStore);
    expect(byKind.get("MachineDeployment")).toBeInstanceOf(MachineDeploymentStore);
    expect(byKind.get("MachinePool")).toBeInstanceOf(MachinePoolStore);
    expect(byKind.get("KubeadmControlPlane")).toBeInstanceOf(KubeadmControlPlaneStore);
    expect(byKind.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
    expect(byKind.get("ClusterClass")).toBeInstanceOf(ClusterClassStore);
    expect(byKind.get("DevCluster")).toBeInstanceOf(ProviderObjectStore);

    // Each with the API that the host registered for its kind, at the version of its contract for the provider.
    expect(byKind.get("Cluster")?.api).toBe(APIS.clusters);
    expect(byKind.get("DevCluster")?.api).toBe(APIS.devClusters);
    // Never registered: the store that the host returns for each API stays its own.
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const [name, api] of Object.entries(APIS)) {
      expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
    }
  });

  it("loads the namespace of its Cluster alone, then subscribes each store, and ends the subscriptions when it closes", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const built = host.builtStores.length;

    serveOwn(objectsOfStates(["healthy"]));

    const { unmount } = view(own());

    await act(async () => undefined);

    const ownStores = builtSince(built);

    for (const store of ownStores) {
      expect(store.loadAll, store.api.kind).toHaveBeenCalledTimes(1);
      expect(store.loadAll.mock.calls[0][0].namespaces, store.api.kind).toEqual([NAMESPACE]);
      expect(store.subscribe, store.api.kind).toHaveBeenCalledTimes(1);
      expect(store.loadAll.mock.invocationCallOrder[0]).toBeLessThan(store.subscribe.mock.invocationCallOrder[0]);
      // The load and the subscription of a store run under one controller, of that store alone.
      expect(store.subscribe.mock.calls[0][0].abortController.signal, store.api.kind).toBe(
        store.loadAll.mock.calls[0][0].reqInit.signal,
      );
    }

    const controllers = ownStores.map((store) => store.subscribe.mock.calls[0][0].abortController as AbortController);

    expect(new Set(controllers).size).toBe(ownStores.length);
    expect(controllers.filter((controller) => controller.signal.aborted)).toEqual([]);
    unmount();
    expect(controllers.filter((controller) => !controller.signal.aborted)).toEqual([]);
  });

  it("subscribes a store only once its load has ended", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const built = host.builtStores.length;

    serveOwn(objectsOfStates(["healthy"]));

    // The answers to the loads wait, as those of the cluster do.
    const release = host.deferLoads();

    view(own());
    await act(async () => undefined);

    const waiting = builtSince(built);

    expect(waiting.map((store) => store.api.kind)).toContain("Cluster");
    for (const store of waiting) {
      expect(store.loadAll, store.api.kind).toHaveBeenCalledTimes(1);
      expect(store.subscribe, store.api.kind).not.toHaveBeenCalled();
    }

    release();
    await act(async () => undefined);
    await act(async () => undefined);

    for (const store of waiting) expect(store.subscribe, store.api.kind).toHaveBeenCalledTimes(1);
  });

  it("stops the stores built on the APIs that the host replaced as it starts those of the new ones", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const built = host.builtStores.length;

    serveOwn(objectsOfStates(["healthy"]));
    view(own());
    await act(async () => undefined);

    const old = builtSince(built).find((store) => store.api.kind === "Machine");
    const replaced = host.builtStores.length;

    // The host registers the API of the Machines again, as it does after its store of definitions failed.
    act(() => host.registerApi({ ...APIS.machines }));
    await act(async () => undefined);

    const started = builtSince(replaced);

    expect(started.map((store) => store.api.kind)).toEqual(["Machine"]);
    expect(started[0].api).not.toBe(old?.api);
    expect(started[0].loadAll).toHaveBeenCalledTimes(1);
    expect(started[0].subscribe).toHaveBeenCalledTimes(1);
    // The store of the old API stops: the controller of its read is aborted, and nothing reads it again.
    expect(old?.subscribe.mock.calls[0][0].abortController.signal.aborted).toBe(true);
    expect(old?.loadAll).toHaveBeenCalledTimes(1);
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("is what the panel in the details of the host does when no page is mounted", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;

    serveOwn(objects);
    view(
      <ClusterPanel
        object={objects.find((object) => object.kind === "Cluster") as unknown as Cluster}
        {...viewHostOfMocks()}
      />,
    );
    await act(async () => undefined);

    expect(builtSince(built).map((store) => store.api.kind)).toContain("Cluster");
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("shows its Cluster from its own store, not the object that the host hands the panel", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const objects = objectsOfStates(["healthy"]);
    // The Cluster as the cluster holds it now, paused by its annotation, which the host's object, read before, lacks.
    const [fixture] = fixtureSet("healthy").filter((object) => object.kind === "Cluster");
    const current = structuredClone(fixture) as unknown as { metadata: { annotations?: Record<string, string> } };

    current.metadata.annotations = { ...current.metadata.annotations, "cluster.x-k8s.io/paused": "" };
    serveOwn([
      ...objects.filter((object) => object.kind !== "Cluster"),
      hostObject(current as unknown as Record<string, unknown>),
    ]);
    view(
      <ClusterPanel
        object={objects.find((object) => object.kind === "Cluster") as unknown as Cluster}
        {...viewHostOfMocks()}
      />,
    );
    await act(async () => undefined);

    expect(screen.getByTestId("capi-details-pause").textContent).toBe(
      "Paused by the annotation cluster.x-k8s.io/paused, which reaches the Cluster, its topology and its claims of IP addresses, not its machines",
    );
  });

  it("leaves one read running when the effect runs twice, as Freelens dev runs it", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const built = host.builtStores.length;

    serveOwn(objectsOfStates(["healthy"]));
    view(<React.StrictMode>{own()}</React.StrictMode>);
    await act(async () => undefined);

    for (const store of builtSince(built)) {
      const running = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );
      const loads = store.loadAll.mock.calls.filter(([opts]) => !(opts.reqInit.signal as AbortSignal).aborted);

      expect(running, store.api.kind).toHaveLength(1);
      expect(loads, store.api.kind).toHaveLength(1);
    }
    // The stores of the view are built once, also when the effect runs twice.
    expect(builtSince(built).filter((store) => store.api.kind === "Cluster")).toHaveLength(1);
  });

  it("gives the state of the view alone when its read fails", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const page = sourceOf([], { filter: ["default"], loaded: ["default"] });
    const reads = page.reads;
    const unpublish = publishPageSource(page);
    const refused = new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/clusters", {
      cause: { kind: "Status", code: 403, message: `clusters.cluster.x-k8s.io is forbidden in "${NAMESPACE}"` },
    });

    serveOwn([], { Cluster: [refused] });

    try {
      view(own());
      await act(async () => undefined);

      expect(screen.getByTestId("capi-details-not-read").textContent).toMatch(
        new RegExp(`^The namespace ${NAMESPACE} cannot be read: you may not list its Clusters\\.`),
      );
      // The reads of the page are as they were.
      expect(page.reads).toBe(reads);
    } finally {
      unpublish();
    }
  });
});

describe("the reads of one Cluster, as a source of the view", () => {
  it("build the indexes of the context again only when what they read changes", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, CLUSTER_VIEW_KINDS);

    serveOwn(objectsOfStates(["healthy"]));

    const stop = read.start();

    await act(async () => undefined);

    const index = read.index();

    expect(read.index()).toBe(index);

    // A Machine of the namespace changes its version.
    const machines = read.stores.find((store) => store.api.kind === "Machine") as unknown as {
      items: { replace(items: unknown[]): void } & HostObject[];
    };

    act(() => {
      const [machine, ...others] = [...machines.items];

      machines.items.replace([
        hostObject({ ...machine, metadata: { ...machine.metadata, resourceVersion: "2" } } as Record<string, unknown>),
        ...others,
      ]);
    });
    expect(read.index()).not.toBe(index);
    stop();
  });

  it("give the model the objects of the namespace alone, and no object of the operator", async () => {
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS]);

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, CLUSTER_VIEW_KINDS);

    serveOwn(hostObjects([...fixtureSet("healthy"), ...fixtureSet("paused")] as KubeObject[]));

    const stop = read.start();

    await act(async () => undefined);

    const objects = read.objects();

    expect(new Set(objects.machines.items.map((machine) => machine.metadata.namespace))).toEqual(new Set([NAMESPACE]));
    // No kind of the operator of its own: the read of the providers, which `start` holds (SPEC-0006, P20).
    expect(Object.hasOwn(objects, "operator")).toBe(false);
    expect(objects.providers?.sources.map((source) => source.kind)).toEqual(["Deployment", "CoreProvider"]);
    expect([...(objects.infrastructures ?? new Map()).keys()]).toEqual(["infrastructure.cluster.x-k8s.io/DevCluster"]);
    stop();
  });
});

// The cases of SPEC-0005, "Tests", "Unit", `cluster-namespace-read.test.tsx` (P6, P23): the read of one Cluster takes
// the kinds of its view as a parameter. The details and the panel read the kinds that SPEC-0004 gives them; the tree
// reads its own, the kinds of a provider that a reference of what it read names, and its ClusterClass in the namespace
// that the class reference of its Cluster names; a refresh reads every store again.

// The host of a cluster that serves the kinds of the tree too, with the definitions of the kinds of the development
// provider and of the KamajiControlPlane that the fixtures name (SPEC-0028, P8).
function serveTree(objects: readonly HostObject[], failures: Partial<Record<string, unknown[]>> = {}) {
  const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, KAMAJI_CONTROL_PLANES]);

  for (const api of Object.values(TREE_APIS)) host.registerApi(api);
  serveOwn(objects, failures);
  return stores;
}

// The stores of a read by the kind of their API.
function byKind(read: ClusterNamespaceRead): Map<string, OwnStore> {
  return new Map(read.stores.map((store) => [store.api.kind, store as unknown as OwnStore]));
}

// Lets the loads, their ends and the subscriptions that follow them run.
async function settle() {
  for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
}

const TREE_KINDS = [
  "Cluster",
  "Machine",
  "MachineSet",
  "MachineDeployment",
  "MachinePool",
  "KubeadmControlPlane",
  "MachineHealthCheck",
  "ClusterClass",
  "KubeadmConfig",
  "KubeadmConfigTemplate",
  "ClusterResourceSet",
  "ClusterResourceSetBinding",
  "IPAddressClaim",
  "IPAddress",
];

describe("the kinds of a view of one Cluster (SPEC-0005, P6)", () => {
  it("are those of SPEC-0004 for the details and the panel, also with the kinds of the tree served", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const built = host.builtStores.length;

    view(own());
    view(
      <ClusterPanel
        object={objectsOfStates(["healthy"]).find((object) => object.kind === "Cluster") as unknown as Cluster}
        {...viewHostOfMocks()}
      />,
    );
    await settle();

    const kinds = builtSince(built).map((store) => store.api.kind);
    const expected = [
      "Cluster",
      "ClusterClass",
      // For the section Add-ons (SPEC-0014, P3).
      "ClusterResourceSet",
      "ClusterResourceSetBinding",
      "DevCluster",
      "KubeadmControlPlane",
      "Machine",
      "MachineDeployment",
      "MachineHealthCheck",
      "MachinePool",
      "MachineSet",
    ];

    // Two views, each with its own read of the same kinds.
    expect(kinds.sort()).toEqual([...expected, ...expected].sort());
  });

  it("read the ClusterClasses in the namespace of the Cluster alone for the details and the panel, when its class reference names another", async () => {
    const CLASSES = "freelens-capi-classes";
    const objects = structuredClone(fixtureSet("healthy")) as KubeObject[];
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as {
      spec: { topology: { classRef: { namespace?: string } } };
    };
    const clusterClass = objects.find((object) => object.kind === "ClusterClass") as KubeObject;

    cluster.spec.topology.classRef.namespace = CLASSES;
    serveTree(
      hostObjects([...objects, { ...clusterClass, metadata: { ...clusterClass.metadata, namespace: CLASSES } }]),
    );

    const built = host.builtStores.length;

    view(own());
    view(
      <ClusterPanel
        object={hostObjects(objects).find((object) => object.kind === "Cluster") as unknown as Cluster}
        {...viewHostOfMocks()}
      />,
    );
    await settle();

    const loads = (builtSince(built) as OwnStore[]).map(
      (store) => `${store.api.kind} ${store.loadAll.mock.calls.map(([opts]) => opts.namespaces.join(",")).join(" ")}`,
    );

    // Two views, each with its ClusterClasses in the namespace of the Cluster, and no store of the namespace of the class.
    expect(loads.filter((line) => line.startsWith("ClusterClass "))).toEqual([
      `ClusterClass ${NAMESPACE}`,
      `ClusterClass ${NAMESPACE}`,
    ]);
    expect(loads.filter((line) => line.includes(CLASSES))).toEqual([]);
  });

  it("build no store of ClusterClasses for a Cluster with no topology, and no other store than the kinds and the references give", async () => {
    const STATE = "freelens-capi-without-topology";

    serveTree(objectsOfStates(["without-topology"]));

    const read = new ClusterNamespaceRead(STATE, STATE, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect([...byKind(read).keys()].sort()).toEqual(
      [
        ...TREE_KINDS.filter((kind) => kind !== "ClusterClass"),
        "DevCluster",
        "DevMachine",
        "DevMachineTemplate",
        "Event",
      ].sort(),
    );
    expect(read.reads.filter?.namespaces).toEqual([STATE]);
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it.each([
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfig", 1],
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate", 1],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate", 0],
  ])(
    "build no store of the %s %s that a Cluster names, which holds the configuration of kubeadm and which the cluster serves, but that of the model of the tree (SPEC-0004, Safety)",
    async (apiGroup, kind, ofTheTree) => {
      const plural = `${kind.toLowerCase()}s`;
      const templates = {
        ...APIS.kubeadmControlPlanes,
        kind: "KubeadmControlPlaneTemplate",
        apiBase: APIS.kubeadmControlPlanes.apiBase.replace("kubeadmcontrolplanes", "kubeadmcontrolplanetemplates"),
        apiResource: "kubeadmcontrolplanetemplates",
      };
      const objects = objectsOfStates(["healthy"]);
      const cluster = objects.find((object) => object.kind === "Cluster") as unknown as {
        spec: Record<string, unknown>;
      };

      cluster.spec.controlPlaneRef = { apiGroup, kind, name: "one" };
      cluster.spec.infrastructureRef = { apiGroup, kind, name: "one" };
      serve(undefined, [
        ...DEFINITIONS,
        ...DEV_DEFINITIONS,
        definition(`${plural}.${apiGroup}`, apiGroup, kind, { "cluster.x-k8s.io/v1beta2": "v1beta2" }),
      ]);
      for (const api of [...Object.values(TREE_APIS), templates]) host.registerApi(api);
      serveOwn(objects);

      for (const [kinds, expected] of [
        [CLUSTER_VIEW_KINDS, 0],
        [TREE_VIEW_KINDS, ofTheTree],
      ] as const) {
        const read = new ClusterNamespaceRead(NAMESPACE, NAME, kinds);
        const stop = read.start();

        await settle();

        expect(read.clusters().items).toHaveLength(1);
        expect(read.stores.filter((store) => store.api.kind === kind)).toHaveLength(expected);
        // The tree keeps the node that the reference names, with why it did not read it: a kind of its models was read,
        // and holds no such object.
        if (kinds === TREE_VIEW_KINDS) {
          expect(readOfNode(treeOfRead(read).nodes.get(`${apiGroup}/${kind}/one`))).toBe(
            ofTheTree === 1 ? "not-found: not-found" : "not-read: kubeadm-configuration",
          );
        }
        stop();
      }
    },
  );

  it("are those of the tree for the tree: a store of the class of each model, and one ProviderObjectStore for each kind of a provider that a reference names, never registered", async () => {
    const stores = serveTree(objectsOfStates(["healthy"]));
    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual(
      [...TREE_KINDS, "DevCluster", "DevMachine", "DevMachineTemplate", "Event"].sort(),
    );
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("KubeadmConfig")).toBeInstanceOf(KubeadmConfigStore);
    expect(kinds.get("KubeadmConfigTemplate")).toBeInstanceOf(KubeadmConfigTemplateStore);
    expect(kinds.get("ClusterResourceSet")).toBeInstanceOf(ClusterResourceSetStore);
    expect(kinds.get("ClusterResourceSetBinding")).toBeInstanceOf(ClusterResourceSetBindingStore);
    expect(kinds.get("IPAddressClaim")).toBeInstanceOf(IPAddressClaimStore);
    expect(kinds.get("IPAddress")).toBeInstanceOf(IPAddressStore);
    for (const kind of ["DevCluster", "DevMachine", "DevMachineTemplate"]) {
      expect(kinds.get(kind), kind).toBeInstanceOf(ProviderObjectStore);
    }
    expect(kinds.get("DevMachine")?.api).toBe(TREE_APIS.devMachines);
    // Each loaded on the namespace of the Cluster, then subscribed.
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[NAMESPACE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.loadAll.mock.invocationCallOrder[0]).toBeLessThan(store.subscribe.mock.invocationCallOrder[0]);
    }
    // Never registered: the store that the host returns for each API stays its own.
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const [name, api] of Object.entries(APIS)) {
      expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
    }
    // The model takes the kinds of the tree, the KubeadmControlPlanes of the namespace among them, and the kinds of a
    // provider that only the tree reads.
    expect(read.objects().tree?.kubeadmControlPlanes.items).toHaveLength(1);
    expect(read.objects().tree?.kubeadmConfigs.items).toHaveLength(3);
    expect([...(read.objects().tree?.providers.keys() ?? [])].sort()).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachine",
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate",
    ]);
    stop();
  });

  it("read a kind of a provider once an object that the tree read names it, and wait for its first load", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const release = host.deferLoads();
    const stop = read.start();

    await settle();

    // Nothing is read yet that names a kind of a provider.
    expect([...byKind(read).keys()].sort()).toEqual([...TREE_KINDS].filter((kind) => kind !== "ClusterClass").sort());
    expect(read.firstLoadsEnded()).toBe(false);

    release();
    await settle();

    expect(byKind(read).has("DevMachine")).toBe(true);
    expect(byKind(read).has("ClusterClass")).toBe(true);
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("read the ClusterClass in the namespace that the reference of the Cluster names, and no other, and follow a change of that namespace", async () => {
    const CLASSES = "freelens-capi-classes";
    const OTHER = "freelens-capi-other-classes";
    const objects = fixtureSet("healthy").map((object) => structuredClone(object)) as KubeObject[];
    const cluster = objects.find((object) => object.kind === "Cluster") as unknown as {
      spec: { topology: { classRef: { name: string; namespace?: string } } };
    };
    const clusterClass = objects.find((object) => object.kind === "ClusterClass") as KubeObject;

    cluster.spec.topology.classRef.namespace = CLASSES;
    serveTree(
      hostObjects([
        ...objects.filter((object) => object.kind !== "ClusterClass"),
        { ...clusterClass, metadata: { ...clusterClass.metadata, namespace: CLASSES } },
        { ...clusterClass, metadata: { ...clusterClass.metadata, namespace: OTHER } },
      ] as KubeObject[]),
    );

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const classes = byKind(read).get("ClusterClass") as OwnStore;

    expect(classes.loadAll.mock.calls.map(([opts]) => opts.namespaces)).toEqual([[CLASSES]]);
    for (const [kind, store] of byKind(read)) {
      if (kind !== "ClusterClass") expect(store.loadAll.mock.calls[0][0].namespaces, kind).toEqual([NAMESPACE]);
    }
    expect(read.reads.filter?.namespaces).toEqual([NAMESPACE, CLASSES]);
    expect(read.objects().clusterClasses.items.map((item) => item.metadata.namespace)).toEqual([CLASSES]);

    // The Cluster names another namespace: the store of that one stops, and a new one reads the namespace now named.
    const clusters = byKind(read).get("Cluster") as unknown as {
      items: { replace(items: unknown[]): void } & HostObject[];
    };

    act(() => {
      const [current] = [...clusters.items];
      const moved = structuredClone({ ...current }) as unknown as Record<string, unknown> & {
        spec: { topology: { classRef: { namespace?: string } } };
      };

      moved.spec.topology.classRef.namespace = OTHER;
      clusters.items.replace([hostObject({ ...moved, metadata: { ...current.metadata, resourceVersion: "2" } })]);
    });
    await settle();

    const moved = byKind(read).get("ClusterClass") as OwnStore;

    expect(moved).not.toBe(classes);
    expect(read.stores).not.toContain(classes);
    expect(classes.subscribe.mock.calls[0][0].abortController.signal.aborted).toBe(true);
    expect(moved.loadAll.mock.calls.map(([opts]) => opts.namespaces)).toEqual([[OTHER]]);
    expect(read.reads.filter?.namespaces).toEqual([NAMESPACE, OTHER]);
    expect(read.objects().clusterClasses.items.map((item) => item.metadata.namespace)).toEqual([OTHER]);
    stop();
  });

  it("give the state of the tree alone when a kind is refused, its notice saying what its nodes read", async () => {
    const page = sourceOf([], { filter: ["default"], loaded: ["default"] });
    const reads = page.reads;
    const unpublish = publishPageSource(page);
    const refused = new Error("Failed to load /apis/bootstrap.cluster.x-k8s.io/v1beta2/kubeadmconfigs", {
      cause: {
        kind: "Status",
        code: 403,
        message: `kubeadmconfigs.bootstrap.cluster.x-k8s.io is forbidden in "${NAMESPACE}"`,
      },
    });

    serveTree(objectsOfStates(["healthy"]), { KubeadmConfig: [refused] });

    try {
      const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
      const stop = read.start();

      await settle();

      const configs = read.kinds().find((kind) => kind.kind === "KubeadmConfig");

      expect(configs).toMatchObject({ noun: "KubeadmConfigs", feeds: "nodes" });
      expect(read.reads.kinds[configs?.key ?? ""]?.loadHold?.failures).toEqual([
        { refused: true, message: `kubeadmconfigs.bootstrap.cluster.x-k8s.io is forbidden in "${NAMESPACE}"` },
      ]);
      expect(page.reads).toBe(reads);
      stop();
    } finally {
      unpublish();
    }
  });

  it("leave one read of the tree running when the effect runs twice, and end every read when the view closes", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);

    read.start()();

    const stop = read.start();

    await settle();

    for (const [kind, store] of byKind(read)) {
      const loads = store.loadAll.mock.calls.filter(([opts]) => !(opts.reqInit.signal as AbortSignal).aborted);
      const subscriptions = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(loads, kind).toHaveLength(1);
      expect(subscriptions, kind).toHaveLength(1);
    }
    stop();
    for (const [kind, store] of byKind(read)) {
      const open = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(open, kind).toEqual([]);
    }
  });
});

// The tree of the Cluster of a read, built from what the read gives, as the page builds it.
function treeOfRead(read: ClusterNamespaceRead): ClusterTree {
  const outcome = buildTree(indexTree(read.clusters(), read.objects()), read.namespace, read.name);

  if (outcome.state !== "found") throw new Error(`No tree of ${read.namespace}/${read.name}: ${outcome.state}`);
  return outcome.tree;
}

// What a node of the tree says of how it was read: an object, or a row made from a reference and why.
function readOfNode(node: TreeNode | undefined): string {
  if (node === undefined) return "no node";
  if (node.form !== "reference") return node.form;
  return node.read.state === "pending" ? "pending" : `${node.read.state}: ${node.read.reason}`;
}

describe("the references that the read of the tree follows, those by which the tree places what they name (SPEC-0005, P6, P7)", () => {
  const TEMPLATE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml";

  // healthy without its MachineDeployment and its MachineSet, so that the control plane alone names the
  // DevMachineTemplates, and with the change that the case makes to its Cluster.
  function controlPlaneAlone(change: (cluster: { spec: { controlPlaneRef?: unknown } }) => void = () => undefined) {
    const objects = structuredClone(fixtureSet("healthy")).filter(
      (object) => !["MachineDeployment", "MachineSet"].includes(object.kind),
    ) as KubeObject[];

    change(objects.find((object) => object.kind === "Cluster") as unknown as { spec: { controlPlaneRef?: unknown } });
    return hostObjects(objects);
  }

  it("follow the template of a control plane that the Cluster does not name, which the tree places under Other objects", async () => {
    serveTree(controlPlaneAlone((cluster) => delete cluster.spec.controlPlaneRef));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(byKind(read).has("DevMachineTemplate")).toBe(true);
    expect(readOfNode(treeOfRead(read).nodes.get(TEMPLATE))).toBe("object");
    stop();
  });

  it("follow the template of the KubeadmControlPlane that the Cluster names at v1beta2, while its definition cannot be read", async () => {
    serveTree(controlPlaneAlone());
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });

    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((definition) => [definition.metadata?.name, definition]),
    );

    host.crdGet.mockImplementation(async (name) => {
      if (name === "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io") {
        throw new Error("Failed to get", { cause: { kind: "Status", code: 403, message: "forbidden" } });
      }
      return definitions.get(name) ?? null;
    });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.definitions.readOf("controlplane.cluster.x-k8s.io", "KubeadmControlPlane").state).toBe("refused");
    expect(byKind(read).has("DevMachineTemplate")).toBe(true);
    expect(readOfNode(treeOfRead(read).nodes.get(TEMPLATE))).toBe("object");
    stop();
  });

  it("follow what each object of the Cluster names by what followedReferencesOf says that it names, the function by which the tree places it (P8)", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const said = vi.spyOn(references, "followedReferencesOf");
    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    try {
      await settle();

      const asked = new Set(
        said.mock.calls.map(([object]) => `${String(object.kind)} ${String(object.metadata?.name)}`),
      );

      expect([...asked].sort()).toEqual(
        [
          "KubeadmControlPlane freelens-capi-healthy-d2lgq",
          "Machine freelens-capi-healthy-d2lgq-zqlcx",
          "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
          "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
          "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
          "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
        ].sort(),
      );
    } finally {
      stop();
      said.mockRestore();
    }
  });

  it("follow the references of a MachinePool to its infrastructure machine pool", async () => {
    const STATE = "freelens-capi-machine-pools";

    serveTree(objectsOfStates(["machine-pools"]));

    const read = new ClusterNamespaceRead(STATE, STATE, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(byKind(read).get("DevMachinePool")?.api).toBe(TREE_APIS.devMachinePools);
    expect(read.objects().tree?.providers.get("infrastructure.cluster.x-k8s.io/DevMachinePool")?.items).toHaveLength(1);
    stop();
  });

  it("follow no reference of an object of another Cluster of the namespace", async () => {
    const objects = structuredClone(fixtureSet("healthy")) as KubeObject[];
    const machine = structuredClone(objects.find((object) => object.kind === "Machine") as KubeObject) as KubeObject & {
      metadata: { name: string; labels: Record<string, string> };
      spec: { clusterName: string; infrastructureRef: { kind: string; name: string } };
    };

    machine.metadata.name = "another-cluster-machine";
    machine.metadata.labels = { "cluster.x-k8s.io/cluster-name": "another" };
    machine.spec.clusterName = "another";
    machine.spec.infrastructureRef.kind = "DevMachinePool";
    machine.spec.infrastructureRef.name = "another-pool";
    serveTree(hostObjects([...objects, machine]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.objects().machines.items.map((item) => item.metadata.name)).toContain("another-cluster-machine");
    expect(byKind(read).has("DevMachinePool")).toBe(false);
    expect([...(read.objects().tree?.providers.keys() ?? [])]).not.toContain(
      "infrastructure.cluster.x-k8s.io/DevMachinePool",
    );
    stop();
  });

  it("follow the machine template of the control plane of a provider that the Cluster names, of a kind that only it names", async () => {
    // healthy with its control plane served by a provider of its own: the Cluster names an ExampleControlPlane, whose
    // machine template is an ExampleMachineTemplate, a kind that no other object names, and its Machine is owned by it.
    const objects = structuredClone(fixtureSet("healthy")) as unknown as Record<string, any>[];
    const cluster = objects.find((object) => object.kind === "Cluster") as Record<string, any>;
    const machine = objects.find(
      (object) => object.kind === "Machine" && object.metadata.name === "freelens-capi-healthy-d2lgq-zqlcx",
    ) as Record<string, any>;
    const contract = { "cluster.x-k8s.io/v1beta2": "v1beta2", "cluster.x-k8s.io/provider": "control-plane-example" };
    const apiOf = (kind: string, group: string, plural: string) => ({
      kind,
      apiVersionWithGroup: `${group}/v1beta2`,
      apiBase: `/apis/${group}/v1beta2/${plural}`,
      isNamespaced: true,
    });
    const controlPlanes = apiOf("ExampleControlPlane", "controlplane.example.test", "examplecontrolplanes");
    const templates = apiOf("ExampleMachineTemplate", "infrastructure.example.test", "examplemachinetemplates");

    cluster.spec.controlPlaneRef = {
      apiGroup: "controlplane.example.test",
      kind: "ExampleControlPlane",
      name: "example",
    };
    machine.metadata.ownerReferences = [
      {
        apiVersion: "controlplane.example.test/v1beta2",
        kind: "ExampleControlPlane",
        name: "example",
        controller: true,
      },
    ];

    const served = hostObjects([
      ...objects.filter((object) => object.kind !== "KubeadmControlPlane"),
      {
        apiVersion: "controlplane.example.test/v1beta2",
        kind: "ExampleControlPlane",
        metadata: { name: "example", namespace: NAMESPACE, labels: { "cluster.x-k8s.io/cluster-name": NAME } },
        spec: {
          machineTemplate: {
            spec: {
              infrastructureRef: {
                apiGroup: "infrastructure.example.test",
                kind: "ExampleMachineTemplate",
                name: "example-control-plane",
              },
            },
          },
        },
      },
      {
        apiVersion: "infrastructure.example.test/v1beta2",
        kind: "ExampleMachineTemplate",
        metadata: { name: "example-control-plane", namespace: NAMESPACE },
        spec: {},
      },
    ] as unknown as KubeObject[]);

    serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      definition(
        "examplecontrolplanes.controlplane.example.test",
        "controlplane.example.test",
        "ExampleControlPlane",
        contract,
      ),
      definition(
        "examplemachinetemplates.infrastructure.example.test",
        "infrastructure.example.test",
        "ExampleMachineTemplate",
        contract,
      ),
    ]);
    for (const api of [...Object.values(TREE_APIS), controlPlanes, templates]) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS), controlPlanes, templates]) {
      host.cluster.set(api.apiBase, { items: served.filter((object) => object.kind === api.kind), failures: [] });
    }

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(byKind(read).get("ExampleMachineTemplate")?.api).toBe(templates);
    expect(
      readOfNode(
        treeOfRead(read).nodes.get("infrastructure.example.test/ExampleMachineTemplate/example-control-plane"),
      ),
    ).toBe("object");
    stop();
  });

  it("follow the template of the control plane when no MachineDeployment or MachineSet names a template of its kind", async () => {
    const objects = structuredClone(fixtureSet("healthy")) as KubeObject[];

    for (const object of objects.filter((each) => ["MachineDeployment", "MachineSet"].includes(each.kind))) {
      (
        object as unknown as { spec: { template: { spec: { infrastructureRef: { kind: string } } } } }
      ).spec.template.spec.infrastructureRef.kind = "DevMachine";
    }
    serveTree(hostObjects(objects));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(byKind(read).get("DevMachineTemplate")?.api).toBe(TREE_APIS.devMachineTemplates);
    expect(
      readOfNode(
        treeOfRead(read).nodes.get("infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml"),
      ),
    ).toBe("object");
    stop();
  });

  it.each(STATES)(
    "give the tree of %s every kind that it places an object by, none of its rows a kind that the read never tried",
    async (state) => {
      serveTree(objectsOfStates([state]));

      const read = new ClusterNamespaceRead(TREE_CLUSTERS[state], TREE_CLUSTERS[state], TREE_VIEW_KINDS);
      const stop = read.start();

      await settle();

      const rows = [...treeOfRead(read).nodes.values()]
        .filter((node) => node.form === "reference")
        .map((node) => `${node.id} ${readOfNode(node)}`);

      expect(read.firstLoadsEnded()).toBe(true);
      expect(rows.filter((row) => !row.endsWith("not-found: not-found"))).toEqual([]);
      // The control plane of a Kamaji state resolves through its definition, with both labels of P8 (SPEC-0028).
      if (state.startsWith("kamaji-")) {
        expect(
          read.objects().controlPlanes.get("controlplane.cluster.x-k8s.io/KamajiControlPlane")?.resolution,
        ).toEqual(
          expect.objectContaining({
            state: "resolved",
            apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
            contract: "v1beta2",
            provider: "control-plane-kamaji",
          }),
        );
      }
      stop();
    },
  );
});

describe("a reload that a store of the view starts on its own (SPEC-0004, P25; SPEC-0005, P23)", () => {
  it("holds its kind back, with its notice, while it fails, and gives the kind again once it works", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const machines = byKind(read).get("Machine") as OwnStore;
    const key = read.kinds().find((kind) => kind.kind === "Machine")?.key ?? "";

    expect(namespaceRead(read.reads, key, NAMESPACE).state).toBe("read");

    act(() => machines.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));
    expect(namespaceRead(read.reads, key, NAMESPACE).state).toBe("held");
    expect(treeNotices(read.reads, read.kinds())).toMatchObject([
      { title: "The Machines could not be read again, at {time}", messages: ["Failed to load: socket hang up"] },
    ]);

    act(() => machines.recoverReload());
    expect(namespaceRead(read.reads, key, NAMESPACE).state).toBe("read");
    expect(treeNotices(read.reads, read.kinds())).toEqual([]);
    stop();
  });
});

describe("the refresh of the tree (SPEC-0005, P23)", () => {
  it("ends every read and starts it again on the same stores, which keep their objects meanwhile, each load a refresh", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const before = byKind(read);
    const first = new Map([...before].map(([kind, store]) => [kind, store.subscribe.mock.calls[0][0].abortController]));
    const release = host.deferLoads();

    act(() => read.refresh());
    await settle();

    // While the loads of the refresh run, the stores keep their objects, and each load is a refresh.
    expect(byKind(read)).toEqual(before);
    expect((read.objects().tree?.kubeadmConfigs.items ?? []).length).toBe(3);
    for (const kind of read.kinds()) {
      expect(
        read.reads.kinds[kind.key]?.running.map((load) => load.refresh),
        kind.kind,
      ).toEqual([true]);
    }

    release();
    await settle();

    for (const [kind, store] of byKind(read)) {
      expect(store.loadAll, kind).toHaveBeenCalledTimes(2);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(2);
      expect((first.get(kind) as AbortController).signal.aborted, kind).toBe(true);
      expect(store.subscribe.mock.calls[1][0].abortController.signal.aborted, kind).toBe(false);
    }
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("that fails empties its kind in the namespace of the Cluster, as the store of the host does, and holds it back", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.objects().tree?.kubeadmConfigs.items).toHaveLength(3);

    host.cluster.get(TREE_APIS.kubeadmConfigs.apiBase)?.failures.push({
      namespace: NAMESPACE,
      error: new Error("Failed to load", {
        cause: {
          kind: "Status",
          code: 403,
          message: `kubeadmconfigs.bootstrap.cluster.x-k8s.io is forbidden in "${NAMESPACE}"`,
        },
      }),
    });
    act(() => read.refresh());
    await settle();

    const key = read.kinds().find((kind) => kind.kind === "KubeadmConfig")?.key ?? "";

    expect(read.reads.kinds[key]?.refreshHold?.failures).toHaveLength(1);
    expect((byKind(read).get("KubeadmConfig") as unknown as { items: unknown[] }).items).toEqual([]);
    expect(
      readOfNode(
        treeOfRead(read).nodes.get("bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-d2lgq-zqlcx"),
      ),
    ).toBe("not-read: kind-not-read");
    stop();
  });

  it("asks again for a definition whose read was refused, and for no other", async () => {
    serveTree(objectsOfStates(["healthy"]));
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });

    const refusal = new Error("Failed to get", {
      cause: {
        kind: "Status",
        code: 403,
        message: 'customresourcedefinitions.apiextensions.k8s.io "devmachines" is forbidden',
      },
    });
    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((definition) => [definition.metadata?.name, definition]),
    );

    host.crdGet.mockImplementation(async (name) => {
      if (name === "devmachines.infrastructure.cluster.x-k8s.io") throw refusal;
      return definitions.get(name) ?? null;
    });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const asked = host.crdGet.mock.calls.map(([name]) => name);

    expect(asked.sort()).toEqual(
      [
        "devclusters.infrastructure.cluster.x-k8s.io",
        "devmachines.infrastructure.cluster.x-k8s.io",
        "devmachinetemplates.infrastructure.cluster.x-k8s.io",
        "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
      ].sort(),
    );
    expect(read.definitions.readOf("infrastructure.cluster.x-k8s.io", "DevMachine").state).toBe("refused");
    host.crdGet.mockClear();

    act(() => read.refresh());
    await settle();

    expect(host.crdGet.mock.calls).toEqual([["devmachines.infrastructure.cluster.x-k8s.io"]]);
    stop();
  });
});

describe("the first loads of the read of the tree (SPEC-0005, P13)", () => {
  const byName = new Map([...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((each) => [each.metadata?.name, each]));
  const definitionByName = async (name: string) => byName.get(name) ?? null;

  it("have not ended before the read starts, asked as a first render asks before its effect runs, nor while they run after it", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);

    expect(read.firstLoadsEnded()).toBe(false);

    const release = host.deferLoads();
    const stop = read.start();

    await settle();

    // The stores are built, and their first loads run.
    expect(byKind(read).has("Cluster")).toBe(true);
    expect(read.firstLoadsEnded()).toBe(false);

    release();
    await settle();

    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("have not ended while the host has registered no API, as while it checks, nor while they run once the APIs arrive", async () => {
    // The objects of the cluster, and no API registered: the view has no store yet (P19).
    serveOwn(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.stores).toEqual([]);
    expect(read.firstLoadsEnded()).toBe(false);

    // The host registers the APIs, and the stores that they give start their first loads.
    const release = host.deferLoads();

    act(() => {
      serveTree(objectsOfStates(["healthy"]));
    });
    await settle();

    expect(byKind(read).has("Cluster")).toBe(true);
    expect(read.firstLoadsEnded()).toBe(false);

    release();
    await settle();

    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("wait for the first load of the store of the Clusters itself, never for that of any store of the read, while the host has registered the API of another kind alone", async () => {
    // The host registers the API of the Machines alone at first: the read builds the store of the Machines and loads
    // it, and its first loads have not ended, since the read has no store of the Clusters yet.
    serve(["machines"], [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    serveOwn(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect([...byKind(read).keys()]).toEqual(["Machine"]);
    expect(byKind(read).get("Machine")?.loadAll).toHaveBeenCalledTimes(1);
    expect(read.firstLoadsEnded()).toBe(false);

    act(() => {
      serveTree(objectsOfStates(["healthy"]));
    });
    await settle();

    expect(byKind(read).has("Cluster")).toBe(true);
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("have not ended while a definition that a reference names is still read, with the store of definitions failed, its stores loaded", async () => {
    serveTree(objectsOfStates(["healthy"]));
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });

    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((definition) => [definition.metadata?.name, definition]),
    );
    let answer = () => undefined as void;
    const answered = new Promise<void>((resolve) => {
      answer = resolve;
    });

    host.crdGet.mockImplementation(async (name) => {
      await answered;
      return definitions.get(name) ?? null;
    });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    // Every store of the read has ended its first load; the definitions of the DevClusters and the DevMachines are not
    // read yet.
    expect(read.stores.every((store) => read.reads.kinds[storeKey(store)]?.last !== undefined)).toBe(true);
    expect(read.definitions.readOf("infrastructure.cluster.x-k8s.io", "DevCluster").state).toBe("pending");
    expect(read.firstLoadsEnded()).toBe(false);

    answer();
    await settle();

    expect(byKind(read).has("DevMachine")).toBe(true);
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("end when the store of definitions fails after the read has started, with one GET for each definition, whether it had loaded or not (SPEC-0004, P3)", async () => {
    for (const isLoaded of [true, false]) {
      serveTree(objectsOfStates(["healthy"]));
      host.crdGet.mockClear();
      host.crdGet.mockImplementation(definitionByName);
      runInAction(() => {
        host.crdStore.failedLoading = false;
        host.crdStore.isLoaded = isLoaded;
      });

      const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
      const stop = read.start();

      await settle();
      expect(read.firstLoadsRun(), `loaded: ${isLoaded}`).toBe(!isLoaded);
      expect(host.crdGet).not.toHaveBeenCalled();

      await act(async () =>
        runInAction(() => {
          host.crdStore.items = [];
          host.crdStore.failedLoading = true;
        }),
      );
      await settle();
      await settle();

      const asked = host.crdGet.mock.calls.map(([name]) => name);

      expect(read.firstLoadsRun(), `loaded: ${isLoaded}`).toBe(false);
      expect(byKind(read).has("DevMachine")).toBe(true);
      expect(asked).toContain("devmachines.infrastructure.cluster.x-k8s.io");
      expect(new Set(asked).size).toBe(asked.length);
      stop();
    }
  });

  it("end after the host registers the API of a kind of a provider later, with one GET of its definition, where the definitions cannot be listed (SPEC-0004, P3)", async () => {
    serveTree(objectsOfStates(["healthy"]));
    host.crdGet.mockImplementation(definitionByName);
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
      host.apis.delete(TREE_APIS.devMachines.apiBase);
    });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();
    const asked = () =>
      host.crdGet.mock.calls.filter(([name]) => name === "devmachines.infrastructure.cluster.x-k8s.io").length;

    await settle();
    await settle();
    expect(read.firstLoadsRun()).toBe(false);
    expect(byKind(read).has("DevMachine")).toBe(false);
    expect(asked()).toBe(0);

    await act(async () => host.registerApi(TREE_APIS.devMachines));
    await settle();
    await settle();

    expect(read.firstLoadsRun()).toBe(false);
    expect(byKind(read).has("DevMachine")).toBe(true);
    expect(asked()).toBe(1);
    stop();
  });

  it("stay ended once they have ended, through a refresh that asks again for a definition that was refused", async () => {
    serveTree(objectsOfStates(["healthy"]));
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });

    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((definition) => [definition.metadata?.name, definition]),
    );
    let answer: "refuse" | "wait" = "refuse";

    host.crdGet.mockImplementation(async (name) => {
      if (name !== "devmachines.infrastructure.cluster.x-k8s.io") return definitions.get(name) ?? null;
      if (answer === "wait") return new Promise(() => undefined);
      throw new Error("Failed to get", { cause: { kind: "Status", code: 403, message: "forbidden" } });
    });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.firstLoadsEnded()).toBe(true);

    answer = "wait";
    act(() => read.refresh());
    await settle();

    // The definition is asked again and has not answered: no first load of the tree.
    expect(read.definitions.readOf("infrastructure.cluster.x-k8s.io", "DevMachine").state).toBe("pending");
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("stay ended once they have ended, through a change of the namespace that the class reference names, while the new store loads", async () => {
    const objects = structuredClone(fixtureSet("healthy")) as KubeObject[];
    const clusterClass = objects.find((object) => object.kind === "ClusterClass") as KubeObject;

    serveTree(
      hostObjects([
        ...objects,
        { ...clusterClass, metadata: { ...clusterClass.metadata, namespace: "freelens-capi-classes" } },
      ] as KubeObject[]),
    );

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.firstLoadsEnded()).toBe(true);

    const release = host.deferLoads();
    const clusters = byKind(read).get("Cluster") as unknown as {
      items: { replace(items: unknown[]): void } & HostObject[];
    };

    act(() => {
      const [current] = [...clusters.items];
      const moved = structuredClone({ ...current }) as unknown as Record<string, unknown> & {
        spec: { topology: { classRef: { namespace?: string } } };
      };

      moved.spec.topology.classRef.namespace = "freelens-capi-classes";
      runInAction(() =>
        clusters.items.replace([hostObject({ ...moved, metadata: { ...current.metadata, resourceVersion: "2" } })]),
      );
    });
    await settle();

    // The store of the new namespace loads: no first load of the tree.
    expect(read.reads.filter?.namespaces).toEqual([NAMESPACE, "freelens-capi-classes"]);
    expect(read.firstLoadsEnded()).toBe(true);
    release();
    await settle();
    stop();
  });
});

describe("a first read of a kind that runs, which does not stay false once it is (SPEC-0005, P23)", () => {
  it("holds before the read starts and while the first loads run, and no longer once they have ended", async () => {
    serveTree(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);

    expect(read.firstLoadsRun()).toBe(true);

    const release = host.deferLoads();
    const stop = read.start();

    await settle();
    expect(read.firstLoadsRun()).toBe(true);

    release();
    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(false);
    stop();
  });

  it("holds again, once the tree is shown, while the first load of a kind of a provider that a new Machine names runs", async () => {
    // healthy, and then a Machine of its Cluster that names an infrastructure machine of a kind that no other object
    // names, ExampleMachine, which arrives once the first loads have ended, as a watch brings it.
    const kind = "ExampleMachine";
    const examples = {
      kind,
      apiVersionWithGroup: "infrastructure.example.test/v1beta2",
      apiBase: "/apis/infrastructure.example.test/v1beta2/examplemachines",
      isNamespaced: true,
    };
    const objects = structuredClone(fixtureSet("healthy")) as unknown as Record<string, any>[];
    const template = objects.find(
      (object) => object.kind === "Machine" && object.metadata.name === "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
    ) as Record<string, any>;
    const added = structuredClone(template);

    added.metadata.name = "freelens-capi-healthy-added";
    added.spec.infrastructureRef = { apiGroup: "infrastructure.example.test", kind, name: "added" };

    serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      definition("examplemachines.infrastructure.example.test", "infrastructure.example.test", kind, {
        "cluster.x-k8s.io/v1beta2": "v1beta2",
      }),
    ]);
    for (const api of [...Object.values(TREE_APIS), examples]) host.registerApi(api);
    serveOwn(objectsOfStates(["healthy"]));
    host.cluster.set(examples.apiBase, { items: [], failures: [] });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(false);

    const release = host.deferLoads();
    const machines = byKind(read).get("Machine") as unknown as { items: { push(item: unknown): void } };

    act(() => runInAction(() => machines.items.push(hostObject(added))));
    await settle();

    // The store of the new kind is built, and its first load runs: the tree stays shown, and a first read runs.
    expect(byKind(read).has(kind)).toBe(true);
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(true);

    release();
    await settle();
    expect(read.firstLoadsRun()).toBe(false);
    stop();
  });

  it("holds again, once the tree is shown, while the definition of a kind of a provider that a new Machine names is read", async () => {
    // healthy, with the store of definitions failed, so that each definition is read by a GET; then a Machine that names
    // an infrastructure machine of a kind that no other object names, ExampleMachine, whose GET answers later.
    const kind = "ExampleMachine";
    const examples = {
      kind,
      apiVersionWithGroup: "infrastructure.example.test/v1beta2",
      apiBase: "/apis/infrastructure.example.test/v1beta2/examplemachines",
      isNamespaced: true,
    };
    const objects = structuredClone(fixtureSet("healthy")) as unknown as Record<string, any>[];
    const added = structuredClone(
      objects.find(
        (object) =>
          object.kind === "Machine" && object.metadata.name === "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      ) as Record<string, any>,
    );
    const example = definition("examplemachines.infrastructure.example.test", "infrastructure.example.test", kind, {
      "cluster.x-k8s.io/v1beta2": "v1beta2",
    });
    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((each) => [each.metadata?.name, each]),
    );
    let answer = (_definition: unknown) => undefined as void;

    added.metadata.name = "freelens-capi-healthy-added";
    delete added.metadata.uid;
    added.spec.infrastructureRef = { apiGroup: "infrastructure.example.test", kind, name: "added" };
    serve(undefined, []);
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    for (const api of [...Object.values(TREE_APIS), examples]) host.registerApi(api);
    serveOwn(objectsOfStates(["healthy"]));
    host.cluster.set(examples.apiBase, { items: [], failures: [] });
    host.crdGet.mockImplementation(async (name) => {
      if (name === example.metadata?.name) return new Promise((resolve) => (answer = resolve));
      return definitions.get(name) ?? null;
    });

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(false);

    const machines = byKind(read).get("Machine") as unknown as { items: { push(item: unknown): void } };

    act(() => runInAction(() => machines.items.push(hostObject(added))));
    await settle();

    // The definition is still being read: no store of the new kind yet, the tree stays shown, and a first read runs.
    expect(host.crdGet.mock.calls.map(([name]) => name)).toContain(example.metadata?.name);
    expect(byKind(read).has(kind)).toBe(false);
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(true);

    act(() => answer(example));
    await settle();
    expect(byKind(read).has(kind)).toBe(true);
    expect(read.firstLoadsRun()).toBe(false);
    stop();
  });

  it("holds while the store of the namespace that the class reference names now loads, and not during a refresh", async () => {
    const objects = structuredClone(fixtureSet("healthy")) as KubeObject[];
    const clusterClass = objects.find((object) => object.kind === "ClusterClass") as KubeObject;

    serveTree(
      hostObjects([
        ...objects,
        { ...clusterClass, metadata: { ...clusterClass.metadata, namespace: "freelens-capi-classes" } },
      ] as KubeObject[]),
    );

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    // A refresh reads every kind again: no first read runs.
    const refreshing = host.deferLoads();

    act(() => read.refresh());
    await settle();
    expect(read.firstLoadsRun()).toBe(false);
    refreshing();
    await settle();

    const release = host.deferLoads();
    const clusters = byKind(read).get("Cluster") as unknown as {
      items: { replace(items: unknown[]): void } & HostObject[];
    };

    act(() => {
      const [current] = [...clusters.items];
      const moved = structuredClone({ ...current }) as unknown as Record<string, unknown> & {
        spec: { topology: { classRef: { namespace?: string } } };
      };

      moved.spec.topology.classRef.namespace = "freelens-capi-classes";
      runInAction(() =>
        clusters.items.replace([hostObject({ ...moved, metadata: { ...current.metadata, resourceVersion: "2" } })]),
      );
    });
    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(true);

    release();
    await settle();
    expect(read.firstLoadsRun()).toBe(false);
    stop();
  });
});

// The cases of SPEC-0028, "Tests", "Unit", `cluster-namespace-read.test.tsx` (P15, P16): the reads of one Cluster and
// of the tree build a store of the TenantControlPlanes only while the Kamaji extension is enabled, the cluster serves
// the kind at `v1alpha1`, as the store of definitions says, or, once that store has failed, as an API of the kind that
// the host registered from the discovery says, and their Cluster names a KamajiControlPlane; never registered; once
// their first loads have ended, which end without it; and they drop it when the extension is disabled.
describe("the TenantControlPlanes of a view of one Cluster (SPEC-0028, P15, P16)", () => {
  const KAMAJI = "freelens-capi-kamaji-healthy";
  const TENANTS = "controlplane.cluster.x-k8s.io/KamajiControlPlane";

  // The host of a cluster that serves the kinds of the tree and, when the case says so, the TenantControlPlanes: their
  // API, a store of the host for it, whose loads the case counts, and their definition.
  function serveKamaji(how: { api?: boolean; definition?: HostObject | "none"; state?: string } = {}) {
    const objects = objectsOfStates([how.state ?? "kamaji-healthy"]);
    const stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      ...(how.definition === "none" ? [] : [how.definition ?? TENANT_CONTROL_PLANES]),
    ]);
    const hostStore = { loadAll: vi.fn(), subscribe: vi.fn(), api: TENANT_API };

    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    if (how.api !== false) host.registerApi(TENANT_API, hostStore);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS), TENANT_API]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    return { stores, hostStore, objects };
  }

  // The requests of a definition by its name that the reads sent, by the names of the definitions.
  const definitionsRequested = () => host.crdGet.mock.calls.map(([name]) => name);

  it.each([
    ["the details", CLUSTER_VIEW_KINDS],
    ["the tree", TREE_VIEW_KINDS],
  ] as const)(
    "%s: with the Kamaji extension not enabled, no store of TenantControlPlanes is built and nothing of kamaji.clastix.io is requested",
    async (_, kinds) => {
      const { hostStore } = serveKamaji();
      const built = host.builtStores.length;
      const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, kinds);
      const stop = read.start();

      await settle();

      expect(read.firstLoadsEnded()).toBe(true);
      expect(read.objects().controlPlanes.has(TENANTS)).toBe(true);
      expect(read.objects().tenants).toEqual({ gate: "not-enabled", key: undefined, items: [] });
      // No store of the extension's own class on an API of kamaji.clastix.io, no load of the store of the host for
      // it, and no definition of Kamaji asked by its name.
      expect(builtSince(built).filter((store) => store.api.apiBase.includes("kamaji.clastix.io"))).toEqual([]);
      expect(hostStore.loadAll).not.toHaveBeenCalled();
      expect(hostStore.subscribe).not.toHaveBeenCalled();
      expect(definitionsRequested()).toEqual([]);
      expect(read.kinds().filter((kind) => kind.group === "kamaji.clastix.io")).toEqual([]);
      stop();
    },
  );

  it.each([
    ["the details", CLUSTER_VIEW_KINDS],
    ["the tree", TREE_VIEW_KINDS],
  ] as const)(
    "%s: enabled and served, a store of its own on the namespace of the Cluster, with the API of the host, never registered",
    async (_, kinds) => {
      const { hostStore } = serveKamaji();

      host.enableExtension(KAMAJI_EXTENSION_NAME);

      const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, kinds);
      const stop = read.start();

      await settle();

      const store = byKind(read).get("TenantControlPlane");

      expect(store).toBeInstanceOf(ProviderObjectStore);
      expect(store?.api).toBe(TENANT_API);
      expect(store?.loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[KAMAJI]]);
      expect(store?.subscribe).toHaveBeenCalledTimes(1);
      expect(host.registerStore).not.toHaveBeenCalled();
      // The store of the host for the kind is not the one that the view reads, and is not loaded by it.
      expect(hostStore.loadAll).not.toHaveBeenCalled();
      expect(read.objects().tenants).toMatchObject({ gate: "served", key: storeKey(store as never) });
      expect(read.objects().tenants?.items.map((item) => item.metadata.name)).toEqual([KAMAJI]);
      expect(read.kinds().find((kind) => kind.kind === "TenantControlPlane")).toEqual({
        key: storeKey(store as never),
        kind: "TenantControlPlane",
        noun: "TenantControlPlanes",
        feeds: "tenant",
        group: "kamaji.clastix.io",
        resource: "tenantcontrolplanes",
      });
      expect(definitionsRequested()).toEqual([]);
      stop();
      expect(store?.subscribe.mock.calls[0][0].abortController.signal.aborted).toBe(true);
    },
  );

  it("the tree: the store is built once the first loads have ended, which end without it", async () => {
    serveKamaji();
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    // The loads of the stores of the models wait first; then, as they end, those of the kinds of a provider that the
    // Cluster names, the KamajiControlPlanes among them; then the load of the TenantControlPlanes.
    const releaseModels = host.deferLoads();
    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.stores.length).toBeGreaterThan(0);
    expect(byKind(read).has("TenantControlPlane")).toBe(false);

    releaseModels();

    const releaseProviders = host.deferLoads();

    await settle();
    // The Cluster is read and names a KamajiControlPlane, whose store is built and loads: no store of the tenants yet.
    expect(byKind(read).has("KamajiControlPlane")).toBe(true);
    expect(read.firstLoadsEnded()).toBe(false);
    expect(byKind(read).has("TenantControlPlane")).toBe(false);
    expect(read.objects().tenants).toEqual({ gate: "served", key: undefined, items: [] });

    releaseProviders();

    const releaseTenants = host.deferLoads();

    await settle();
    await settle();

    // The first loads have ended, and stay so, while the load of the TenantControlPlanes still runs.
    const store = byKind(read).get("TenantControlPlane");

    expect(store).toBeDefined();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.reads.kinds[storeKey(store as never)]).toMatchObject({ last: undefined });
    expect(read.reads.kinds[storeKey(store as never)]?.running).toHaveLength(1);
    expect(read.objects().tenants?.items).toEqual([]);

    releaseTenants();
    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.reads.kinds[storeKey(store as never)]?.last?.failures).toEqual([]);
    expect(read.objects().tenants?.items.map((item) => item.metadata.name)).toEqual([KAMAJI]);
    stop();
  });

  it("the store leaves, its subscription ended, when the Kamaji extension is disabled, and comes back when it is enabled", async () => {
    serveKamaji();
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const first = byKind(read).get("TenantControlPlane");

    expect(first).toBeDefined();
    act(() => host.disableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(byKind(read).has("TenantControlPlane")).toBe(false);
    expect(first?.subscribe.mock.calls[0][0].abortController.signal.aborted).toBe(true);
    expect(read.objects().tenants).toEqual({ gate: "not-enabled", key: undefined, items: [] });
    expect(read.kinds().filter((kind) => kind.group === "kamaji.clastix.io")).toEqual([]);

    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(byKind(read).get("TenantControlPlane")?.api).toBe(TENANT_API);
    expect(read.objects().tenants?.gate).toBe("served");
    stop();
  });

  it("no store for a Cluster whose control plane is no KamajiControlPlane, the extension enabled and the kind served", async () => {
    serveKamaji({ state: "healthy" });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect(builtSince(built).filter((store) => store.api.apiBase.includes("kamaji.clastix.io"))).toEqual([]);
    expect(read.objects().tenants).toBeUndefined();
    stop();
  });

  it.each([
    ["the definitions, read, hold no definition of the kind", "none" as const, "not-served"],
    [
      "the definitions, read, serve the kind at another version alone",
      tenantDefinition([{ name: "v1beta1", served: true, storage: true }]),
      "not-served",
    ],
    [
      "the definitions, read, hold v1alpha1 not served",
      tenantDefinition([
        { name: "v1alpha1", served: false, storage: false },
        { name: "v1beta1", served: true, storage: true },
      ]),
      "not-served",
    ],
  ])("no store when %s, whatever API the host holds", async (_, definition, gate) => {
    serveKamaji({ definition });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(read.objects().tenants).toEqual({ gate, key: undefined, items: [] });
    expect(builtSince(built).filter((store) => store.api.apiBase.includes("kamaji.clastix.io"))).toEqual([]);
    expect(definitionsRequested()).toEqual([]);
    stop();
  });

  it("no store while the definitions of the cluster still load", async () => {
    serveKamaji();
    runInAction(() => {
      host.crdStore.isLoaded = false;
    });
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();
    expect(builtSince(built).filter((store) => store.api.apiBase.includes("kamaji.clastix.io"))).toEqual([]);
    stop();
  });

  // The store of definitions failed, as for a user who may not list the definitions: the definitions that a
  // reference names are read by their names (SPEC-0004, P3), and never that of the TenantControlPlanes.
  function definitionsNotListed() {
    const byName = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, KAMAJI_CONTROL_PLANES, TENANT_CONTROL_PLANES].map(
        (each) => [each.metadata?.name, each] as const,
      ),
    );

    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });
    host.crdGet.mockImplementation(async (name) => byName.get(name) ?? null);
  }

  it("the definitions not listed and an API of the kind from the discovery: the store is built, and no definition of Kamaji is read by its name", async () => {
    serveKamaji();
    definitionsNotListed();
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();
    await settle();
    expect(read.objects().tenants?.gate).toBe("served");
    expect(byKind(read).get("TenantControlPlane")?.api).toBe(TENANT_API);
    expect(read.objects().tenants?.items.map((item) => item.metadata.name)).toEqual([KAMAJI]);
    // The definitions that the references of the Cluster name are read by their names; that of the tenant never.
    expect(definitionsRequested()).toContain("kamajicontrolplanes.controlplane.cluster.x-k8s.io");
    expect(definitionsRequested().filter((name) => name.includes("kamaji.clastix.io"))).toEqual([]);
    stop();
  });

  it("the definitions not listed and no API of the kind from the discovery: no store, said from the discovery, and nothing requested for it", async () => {
    serveKamaji({ api: false });
    definitionsNotListed();
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();
    await settle();
    expect(read.objects().tenants).toEqual({ gate: "not-in-discovery", key: undefined, items: [] });
    expect(builtSince(built).filter((store) => store.api.apiBase.includes("kamaji.clastix.io"))).toEqual([]);
    expect(definitionsRequested().filter((name) => name.includes("kamaji.clastix.io"))).toEqual([]);
    stop();
  });

  it("a refusal of the TenantControlPlanes folds into the reads of the view, with the kind that its notice names", async () => {
    serveKamaji();
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const refusal = new Error("Failed to load", {
      cause: {
        kind: "Status",
        code: 403,
        message: 'tenantcontrolplanes.kamaji.clastix.io is forbidden: User "u" cannot list resource',
      },
    });
    const data = host.cluster.get(TENANT_API.apiBase);

    if (data !== undefined) data.failures = [{ namespace: KAMAJI, error: refusal }];

    const read = new ClusterNamespaceRead(KAMAJI, KAMAJI, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    await settle();

    const store = byKind(read).get("TenantControlPlane");
    const key = storeKey(store as never);

    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.reads.kinds[key]?.loadHold?.failures).toEqual([
      { refused: true, message: 'tenantcontrolplanes.kamaji.clastix.io is forbidden: User "u" cannot list resource' },
    ]);
    // No node of the kind in the tree, and no row made of it (P13).
    expect([...treeOfRead(read).nodes.keys()].filter((id) => id.includes("TenantControlPlane"))).toEqual([]);
    stop();
  });
});

describe("the Warning events of the tree of a Cluster (SPEC-0017, P2, P8, P12, P13)", () => {
  const EVENTS = "/api/v1/events";
  const LIST_REFUSED = 'events is forbidden: User "reader" cannot list resource "events" in API group ""';
  const WATCH_REFUSED = 'events is forbidden: User "reader" cannot watch resource "events" in API group ""';

  // The store of the events of the tree, whose API is of the extension's own.
  interface EventsStore extends OwnStore {
    readonly api: OwnStore["api"] & {
      readonly watches: StubWatch[];
      watch(options: StubWatchOptions): () => void;
    };
    readonly query: { readonly fieldSelector?: string };
    readonly items: { readonly length: number; push(item: unknown): void };
  }

  const event = (name: string, uid: string, how: { type?: string; namespace?: string } = {}) => ({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace: how.namespace ?? NAMESPACE, uid: `uid-of-${name}`, resourceVersion: "1" },
    type: how.type ?? "Warning",
    reason: `Reason-${name}`,
    involvedObject: { kind: "Machine", name: "demo", uid },
    lastTimestamp: "2026-01-01T00:00:00Z",
  });

  // What the client of the host throws for a list, as the store hands it on.
  const answerOf = (code: number, message: string) =>
    new Error(`Failed to load ${EVENTS}`, { cause: { kind: "Status", code, message } });

  function serveEvents(items: readonly object[], failures: readonly Error[] = []) {
    host.cluster.set(EVENTS, {
      items: [...items],
      failures: failures.map((error) => ({ namespace: NAMESPACE, error })),
    });
  }

  // The end of what waits for the body of an answer, which takes more than the tasks of a promise.
  async function answered() {
    for (let turn = 0; turn < 5; turn++) await new Promise((resolve) => setImmediate(resolve));
  }

  const storeOf = (read: ClusterNamespaceRead) => byKind(read).get("Event") as unknown as EventsStore;
  const controllerOf = (store: EventsStore): AbortController => store.subscribe.mock.lastCall?.[0].abortController;
  const uidsOf = (read: ClusterNamespaceRead) => {
    const events = read.events();

    return events.state === "read" ? [...events.byUid.keys()] : events.state;
  };

  async function started(items: readonly object[] = [event("one", "uid-one")], failures: readonly Error[] = []) {
    serveTree(objectsOfStates(["healthy"]));
    serveEvents(items, failures);

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const stop = read.start();

    await settle();
    await settle();
    return { read, stop, store: storeOf(read) };
  }

  // The watch that the store of the host asks its API for once it is subscribed, which the cluster refuses.
  async function refuseWatch(store: EventsStore): Promise<StubWatch> {
    store.api.watch({ namespace: NAMESPACE, abortController: controllerOf(store), callback: vi.fn() });

    const watch = store.api.watches.at(-1) as StubWatch;

    watch.options.callback?.(
      null,
      new Response(JSON.stringify({ kind: "Status", code: 403, message: WATCH_REFUSED }), { status: 403 }),
    );
    await act(answered);
    return watch;
  }

  it("come from one store that is built once the first loads have ended, and is no part of them, with one list and one watch of type=Warning in the namespace of the Cluster alone", async () => {
    serveTree(objectsOfStates(["healthy"]));
    serveEvents([
      event("one", "uid-one"),
      event("normal", "uid-two", { type: "Normal" }),
      event("elsewhere", "uid-three", { namespace: "default" }),
    ]);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);
    const releaseModels = host.deferLoads();
    const stop = read.start();

    await settle();
    expect(read.firstLoadsEnded()).toBe(false);
    expect(byKind(read).has("Event")).toBe(false);
    expect(read.events()).toEqual({ state: "pending" });
    expect(read.eventsKind()).toBeUndefined();

    const releaseEvents = host.deferLoadsOf(EVENTS);

    releaseModels();
    await settle();
    await settle();

    // The tree is shown while the list of the events runs, and the refresh waits for it.
    const store = storeOf(read);

    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(true);
    expect(read.events()).toEqual({ state: "pending" });
    expect(store.loadAll).toHaveBeenCalledTimes(1);
    expect(store.subscribe).not.toHaveBeenCalled();

    releaseEvents();
    await settle();
    expect(read.firstLoadsRun()).toBe(false);
    expect(uidsOf(read)).toEqual(["uid-one"]);
    expect(store.loadAll.mock.calls.map(([options]) => options.namespaces)).toEqual([[NAMESPACE]]);
    expect(store.query.fieldSelector).toBe("type=Warning");
    expect(store.subscribe).toHaveBeenCalledTimes(1);
    store.api.watch({ namespace: NAMESPACE, abortController: controllerOf(store), callback: vi.fn() });

    const url = new URL(store.api.watches[0].url, "https://cluster");

    expect(url.pathname).toBe(`/api/v1/namespaces/${NAMESPACE}/events`);
    expect(url.searchParams.get("fieldSelector")).toBe("type=Warning");
    expect((host.builtStores.slice(built) as OwnStore[]).filter(({ api }) => api.apiBase === EVENTS)).toHaveLength(1);
    expect(host.registerStore).not.toHaveBeenCalled();
    stop();
    expect(controllerOf(store).signal.aborted).toBe(true);
    expect(store.api.watches[0].ended).toBe(true);
  });

  it.each([
    ["a Cluster", CLUSTER_VIEW_KINDS, NAME],
    ["a Machine", MACHINE_VIEW_KINDS, `${NAME}-d2lgq-zqlcx`],
    ["a MachinePool", MACHINE_POOL_VIEW_KINDS, "none"],
    ["a ClusterClass", CLUSTER_CLASS_VIEW_KINDS, "quick-start"],
  ] as const)("are read by no view of %s", async (_, kinds, name) => {
    serveTree(objectsOfStates(["healthy"]));
    serveEvents([event("one", "uid-one")]);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(NAMESPACE, name, kinds);
    const stop = read.start();

    await settle();
    await settle();
    expect(read.firstLoadsEnded()).toBe(true);
    expect((host.builtStores.slice(built) as OwnStore[]).filter(({ api }) => api.kind === "Event")).toEqual([]);
    expect(read.events()).toEqual({ state: "pending" });
    expect(read.eventsKind()).toBeUndefined();
    stop();
  });

  it.each([
    ["refused", answerOf(403, LIST_REFUSED), true, LIST_REFUSED],
    ["failed", new Error("socket hang up"), false, "socket hang up"],
  ] as const)(
    "a list that is %s is held with its message, starts no watch, and leaves the first loads and the kinds of the view as they are",
    async (_, error, refused, message) => {
      const { read, stop, store } = await started([event("one", "uid-one")], [error]);
      const kind = read.eventsKind();

      expect(read.events()).toEqual({ state: "held", messages: [message] });
      expect(store.subscribe).not.toHaveBeenCalled();
      expect(read.firstLoadsEnded()).toBe(true);
      expect(read.firstLoadsRun()).toBe(false);
      expect(kind).toEqual({
        key: storeKey(store),
        kind: "Event",
        noun: "events",
        feeds: "events",
        group: "",
        resource: "events",
      });
      expect(read.reads.kinds[kind?.key ?? ""]?.loadHold?.failures).toEqual([{ refused, message }]);
      // The details of the root read the kinds of the view for what they leave out: none of it is of the events (P6).
      expect(read.kinds().length).toBeGreaterThan(10);
      expect(read.kinds().map((each) => each.kind)).not.toContain("Event");
      expect(readFailuresOf(read.reads, read.kinds(), NAMESPACE)).toEqual([]);

      // A refresh that has the same answer says it once.
      host.cluster.get(EVENTS)?.failures.push({ namespace: NAMESPACE, error });
      act(() => read.refresh());
      await settle();
      expect(read.reads.kinds[kind?.key ?? ""]?.refreshHold?.failures).toHaveLength(1);
      expect(read.events()).toEqual({ state: "held", messages: [message] });
      stop();
    },
  );

  it("a refresh that fails holds them, its store emptied and its watch ended with no other, and one that works gives them again and follows them", async () => {
    const { read, stop, store } = await started();
    const first = controllerOf(store);

    expect(uidsOf(read)).toEqual(["uid-one"]);
    host.cluster.get(EVENTS)?.failures.push({ namespace: NAMESPACE, error: answerOf(403, LIST_REFUSED) });
    act(() => read.refresh());
    await settle();

    expect(read.events()).toEqual({ state: "held", messages: [LIST_REFUSED] });
    expect(store.items).toHaveLength(0);
    expect(first.signal.aborted).toBe(true);
    expect(store.loadAll).toHaveBeenCalledTimes(2);
    expect(store.subscribe).toHaveBeenCalledTimes(1);

    act(() => read.refresh());
    await settle();
    expect(uidsOf(read)).toEqual(["uid-one"]);
    expect(store.loadAll).toHaveBeenCalledTimes(3);
    expect(store.subscribe).toHaveBeenCalledTimes(2);
    expect(storeOf(read)).toBe(store);
    stop();
  });

  it("are held while a reload of their watch fails, and given again once it works", async () => {
    const { read, stop, store } = await started();

    act(() => store.failReload(new Error("socket hang up")));
    expect(read.events()).toEqual({ state: "held", messages: ["socket hang up"] });
    act(() => store.recoverReload());
    expect(uidsOf(read)).toEqual(["uid-one"]);
    stop();
  });

  it("stay as they were read when the cluster refuses their watch, which is ended and told until a refresh or a new start", async () => {
    const { read, stop, store } = await started();
    const first = controllerOf(store);

    expect(read.eventsRefusal()).toBeUndefined();

    const watch = await refuseWatch(store);

    expect(read.eventsRefusal()).toEqual({ refused: true, message: WATCH_REFUSED });
    expect(watch.ended).toBe(true);
    expect(first.signal.aborted).toBe(true);
    expect(uidsOf(read)).toEqual(["uid-one"]);

    act(() => read.refresh());
    expect(read.eventsRefusal()).toBeUndefined();
    await settle();
    expect(controllerOf(store).signal.aborted).toBe(false);
    expect(store.subscribe).toHaveBeenCalledTimes(2);

    await refuseWatch(store);
    expect(read.eventsRefusal()).toEqual({ refused: true, message: WATCH_REFUSED });
    stop();

    const again = read.start();

    expect(read.eventsRefusal()).toBeUndefined();
    await settle();

    // A refusal that comes after the end of the effect says nothing.
    const late = controllerOf(store);

    store.api.watch({ namespace: NAMESPACE, abortController: late, callback: vi.fn() });
    again();
    store.api.watches
      .at(-1)
      ?.options.callback?.(null, new Response(JSON.stringify({ message: WATCH_REFUSED }), { status: 403 }));
    await act(answered);
    expect(late.signal.aborted).toBe(true);
    expect(read.eventsRefusal()).toBeUndefined();
  });

  it("follow their watch with no other index of the context, and are gathered by object once for each change of them", async () => {
    const { read, stop, store } = await started();
    const index = read.index();
    const seen: unknown[] = [];
    const end = autorun(() => {
      const events = read.events();

      seen.push(events.state === "read" ? events.byUid : events.state);
    });

    // A render between two changes reads what was gathered.
    expect(read.events()).toMatchObject({ state: "read" });
    expect((read.events() as { byUid?: unknown }).byUid).toBe(seen[0]);

    act(() => runInAction(() => store.items.push(event("two", "uid-two"))));
    expect(seen).toHaveLength(2);
    expect(uidsOf(read)).toEqual(["uid-one", "uid-two"]);
    expect(read.index()).toBe(index);
    end();
    stop();
  });

  it("are read by one store and one read when the effect runs twice, as Freelens dev runs it", async () => {
    serveTree(objectsOfStates(["healthy"]));
    serveEvents([event("one", "uid-one")]);

    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(NAMESPACE, NAME, TREE_VIEW_KINDS);

    read.start()();

    const first = read.start();

    await settle();
    await settle();
    first();

    const stop = read.start();

    await settle();
    await settle();

    const stores = (host.builtStores.slice(built) as OwnStore[]).filter(({ api }) => api.kind === "Event");

    expect(stores).toHaveLength(1);
    expect(stores[0].subscribe.mock.calls.map(([options]) => options.abortController.signal.aborted)).toEqual([
      true,
      false,
    ]);
    stop();
  });
});

// The cases of SPEC-0008, "Tests", "Unit" (P7): the details of a Machine outside the namespaces of the filter read the
// Machine, its Cluster, the control plane of its Cluster, its owner kinds, the control plane Machines of its Cluster,
// the health checks of its namespace and the objects of the providers that it names through stores of their own, as a
// view of one Cluster does (SPEC-0004, P31), hold the read of the providers, and read nothing else: no KubeadmConfig,
// which the section Bootstrap opens in the tree with no read of it (decided by the maintainer on 2026-12-08).
describe("the read of one Machine outside the namespaces of the filter (SPEC-0008, P7)", () => {
  const KUBEADM = "controlplane.cluster.x-k8s.io/KubeadmControlPlane";
  const KAMAJI_KIND = "controlplane.cluster.x-k8s.io/KamajiControlPlane";
  const DEV_MACHINE = "infrastructure.cluster.x-k8s.io/DevMachine";
  const KUBEADM_CONFIG = "bootstrap.cluster.x-k8s.io/KubeadmConfig";
  // The models of the view, the kinds of P7 that the extension types.
  const MODEL_KINDS = [
    "Cluster",
    "Machine",
    "MachineSet",
    "MachineDeployment",
    "MachinePool",
    "KubeadmControlPlane",
    "MachineHealthCheck",
    "MachineDrainRule",
  ];
  // The definition of the KubeadmConfigs, with the labels of the release, as those of the KubeadmControlPlanes
  // (bootstrap/kubeadm/config/crd/kustomization.yaml:1-6; bootstrap/kubeadm/config/default/kustomization.yaml:8).
  const KUBEADM_CONFIGS = definition(
    "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "KubeadmConfig",
    {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    },
  );
  const isControlPlane = (machine: KubeObject) =>
    Object.hasOwn(machine.metadata.labels ?? {}, "cluster.x-k8s.io/control-plane");
  const machinesOf = (state: string) => fixtureSet(state).filter((object) => object.kind === "Machine");
  // A worker Machine of `healthy`, which a MachineSet controls, and its control plane Machine.
  const [WORKER, OTHER_WORKER] = machinesOf("healthy")
    .filter((machine) => !isControlPlane(machine))
    .map((machine) => machine.metadata.name);
  const CONTROL_PLANE_MACHINE = machinesOf("healthy").find(isControlPlane)?.metadata.name ?? "";
  // The names of the objects of a kind of `healthy`, and its KubeadmControlPlane by `<namespace>/<name>`, as an index of
  // the context keys it.
  const namesOfKind = (kind: string) =>
    fixtureSet("healthy")
      .filter((object) => object.kind === kind)
      .map((object) => object.metadata.name)
      .sort();
  const CONTROL_PLANE_KEY = `${NAMESPACE}/${namesOfKind("KubeadmControlPlane")[0]}`;

  // The host of a cluster that serves every kind that a view of the extension reads, the kinds of the tree and the
  // TenantControlPlanes among them, with their definitions, so that a store that the read of one Machine does not
  // build is one that it chose not to build.
  function serveMachine(
    objects: readonly HostObject[],
    failures: Partial<Record<string, unknown[]>> = {},
    definitions: readonly HostObject[] = [],
  ) {
    const namespace = objects.find((object) => object.kind === "Machine")?.getNs() ?? NAMESPACE;
    const stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      KUBEADM_CONFIGS,
      TENANT_CONTROL_PLANES,
      ...definitions,
    ]);
    const tenants = { loadAll: vi.fn(), subscribe: vi.fn(), api: TENANT_API };

    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    host.registerApi(TENANT_API, tenants);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS), TENANT_API]) {
      host.cluster.set(api.apiBase, {
        items: objects.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace, error })),
      });
    }
    return { stores, tenants };
  }

  const names = (items: readonly { readonly metadata: { readonly name: string } }[]) =>
    items.map((item) => item.metadata.name).sort();

  it("reads the kinds of P7 in the namespace of its Machine alone, each through a store of its own, never registered: the models, the control plane that its Cluster names and the kinds that its Machine names, and nothing else", async () => {
    // A second Machine of the same Cluster names a kind that the Machine of the view does not: a DevMachinePool.
    // It is the first of its store, so that the object of the view is the one of its name and not the first.
    const [fixture] = machinesOf("healthy").filter((machine) => machine.metadata.name === OTHER_WORKER);
    const stranger = structuredClone(fixture) as KubeObject & {
      spec: { infrastructureRef: { kind: string; name: string } };
    };

    stranger.metadata.name = "names-another-kind";
    stranger.spec.infrastructureRef = { ...stranger.spec.infrastructureRef, kind: "DevMachinePool", name: "pool" };

    const { stores, tenants } = serveMachine(
      hostObjects([stranger, ...fixtureSet("healthy"), ...fixtureSet("paused")]),
    );
    const built = host.builtStores.length;

    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = new ClusterNamespaceRead(NAMESPACE, WORKER, MACHINE_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    // The models of P7, the KubeadmControlPlane that the Cluster names among them, and the infrastructure machine that
    // the Machine names; no KubeadmConfig, though the Machine names one and the cluster serves the kind with its
    // definition, no ClusterClass, no infrastructure cluster, no kind that another Machine names, and no kind of the tree.
    expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachine"].sort());
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual([...kinds.keys()].sort());
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
    expect(kinds.get("MachineSet")).toBeInstanceOf(MachineSetStore);
    expect(kinds.get("MachineDeployment")).toBeInstanceOf(MachineDeploymentStore);
    expect(kinds.get("MachinePool")).toBeInstanceOf(MachinePoolStore);
    expect(kinds.get("KubeadmControlPlane")).toBeInstanceOf(KubeadmControlPlaneStore);
    expect(kinds.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
    expect(kinds.get("MachineDrainRule")).toBeInstanceOf(MachineDrainRuleStore);
    // The kinds that the Machine names are read at the version of their contract, through their definitions; of the
    // KubeadmConfig no store, no list, no watch and no definition.
    expect(kinds.get("DevMachine")).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("DevMachine")?.api).toBe(TREE_APIS.devMachines);
    expect(builtSince(built).some((store) => store.api === TREE_APIS.kubeadmConfigs)).toBe(false);
    expect(definitionsAsked.mock.calls.filter(([, kind]) => kind === "KubeadmConfig")).toEqual([]);
    expect(definitionsAsked.mock.calls.some(([, kind]) => kind === "DevMachine")).toBe(true);
    // Each loaded on the namespace of the Machine alone, then subscribed, under a controller of its own.
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[NAMESPACE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.loadAll.mock.invocationCallOrder[0]).toBeLessThan(store.subscribe.mock.invocationCallOrder[0]);
      expect(store.subscribe.mock.calls[0][0].abortController.signal, kind).toBe(
        store.loadAll.mock.calls[0][0].reqInit.signal,
      );
    }
    // Never registered: the store that the host returns for each API stays its own, and no store of the host loads.
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const [name, api] of Object.entries(APIS)) {
      expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
      expect(stores[name as keyof typeof stores]?.loadAll, name).not.toHaveBeenCalled();
    }
    // No TenantControlPlane, the Kamaji extension enabled and the kind served.
    expect(tenants.loadAll).not.toHaveBeenCalled();
    expect(read.objects().tenants).toBeUndefined();
    expect(read.kinds().filter((kind) => kind.group === "kamaji.clastix.io")).toEqual([]);

    // The Cluster, found from `spec.clusterName` of the Machine.
    expect(read.clusterNameOf(NAMESPACE, WORKER)).toBe(NAME);
    expect(read.clusterNameOf(NAMESPACE, "no-such-machine")).toBeUndefined();
    expect(read.clusterNameOf("freelens-capi-paused", WORKER)).toBeUndefined();
    expect(names(read.machines().items)).toEqual(names([...machinesOf("healthy"), stranger]));
    expect(read.objects().clusters?.items.map((cluster) => cluster.metadata.name)).toEqual([NAME]);

    // The objects of P8 of the Machine, apart from the context of the model, each with its resolution.
    const objects = read.providerObjects();

    expect([...objects.keys()].sort()).toEqual([DEV_MACHINE]);
    expect(objects.get(DEV_MACHINE)).toMatchObject({
      key: storeKey(kinds.get("DevMachine") as never),
      resolution: { state: "resolved", apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2", plural: "devmachines" },
    });
    expect(objects.get(DEV_MACHINE)?.items.map((item) => item.metadata.name)).toContain(WORKER);
    expect(objects.has(KUBEADM_CONFIG)).toBe(false);

    // The context of the model: the control plane of the Cluster by `group/kind`, as the page gives it, the owner
    // kinds, the health checks, no infrastructure cluster and no ClusterClass.
    const context = read.objects();
    const index = read.index();

    expect([...context.controlPlanes.keys()]).toEqual([KUBEADM]);
    expect([...(index.controlPlanes.get(KUBEADM)?.keys() ?? [])]).toEqual([CONTROL_PLANE_KEY]);
    expect([...(context.infrastructures ?? new Map()).keys()]).toEqual([]);
    expect(context.clusterClasses).toEqual({ key: undefined, items: [] });
    expect(names(context.machineSets.items)).toEqual(namesOfKind("MachineSet"));
    expect(names(context.machineDeployments.items)).toEqual(namesOfKind("MachineDeployment"));
    expect(names(context.machinePools.items)).toEqual(namesOfKind("MachinePool"));
    expect(names(context.healthChecks.items)).toEqual(namesOfKind("MachineHealthCheck"));
    // The read of the providers, which `start` holds as every view does (SPEC-0006, P20).
    expect(context.providers?.sources.map((source) => source.kind)).toEqual(["Deployment", "CoreProvider"]);

    // The model of the Machine takes its Cluster and its health checks from this context, with no input left out.
    const machine = read.machines().items.find((item) => item.metadata.name === WORKER) as MachineObject;
    const row = machineRowOf(index, machine, CAPTURE, new StatusMemo());

    expect(row.cluster).toMatchObject({ object: { metadata: { name: NAME, namespace: NAMESPACE } } });
    expect(row.inputs).toMatchObject({ cluster: "given", healthChecks: "given" });
    expect(row.pending).toBe(false);

    // What each kind feeds this view, as the page of the Machines names it.
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      Cluster: "clusters",
      Machine: "rows",
      MachineSet: "machine-owners",
      MachineDeployment: "machine-no-section",
      MachinePool: "machine-owners",
      KubeadmControlPlane: "machine-control-planes",
      MachineHealthCheck: "health-checks",
      MachineDrainRule: "drain-rules",
      DevMachine: "machine-objects",
    });
    expect(read.reads.filter?.namespaces).toEqual([NAMESPACE]);
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("finds its Cluster once the Machines of the namespace are read, and only then reads what the Machine and its Cluster name, its first loads ending after those", async () => {
    serveMachine(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, CONTROL_PLANE_MACHINE, MACHINE_VIEW_KINDS);
    const release = host.deferLoads();
    const stop = read.start();

    await settle();

    // Nothing is read yet that names the Cluster or a kind of a provider.
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
    expect(read.clusterNameOf(NAMESPACE, CONTROL_PLANE_MACHINE)).toBeUndefined();
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect([...read.objects().controlPlanes.keys()]).toEqual([]);
    expect(read.firstLoadsEnded()).toBe(false);

    release();
    await settle();

    expect(read.clusterNameOf(NAMESPACE, CONTROL_PLANE_MACHINE)).toBe(NAME);
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachine"].sort());
    expect([...read.providerObjects().keys()].sort()).toEqual([DEV_MACHINE]);
    // The owner of a control plane Machine and the threshold of its certificates: its KubeadmControlPlane, read.
    expect([...read.objects().controlPlanes.keys()]).toEqual([KUBEADM]);
    expect(read.index().controlPlanes.get(KUBEADM)?.has(CONTROL_PLANE_KEY)).toBe(true);
    // The stores that started a step later count among the first loads, which end: no spinner stays.
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(false);
    stop();
  });

  it("reads the control plane of another provider that the Cluster of its Machine names, at the version of its contract, and no TenantControlPlane", async () => {
    const STATE = "freelens-capi-kamaji-healthy";
    const [machine] = machinesOf("kamaji-healthy");
    const { tenants } = serveMachine(objectsOfStates(["kamaji-healthy"]));

    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = new ClusterNamespaceRead(STATE, machine.metadata.name, MACHINE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachine", "KamajiControlPlane"].sort());
    expect(kinds.get("KamajiControlPlane")).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("KamajiControlPlane")?.api).toBe(TREE_APIS.kamajiControlPlanes);
    expect(read.objects().controlPlanes.get(KAMAJI_KIND)?.resolution).toMatchObject({
      state: "resolved",
      apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
    });
    expect([...(read.index().controlPlanes.get(KAMAJI_KIND)?.keys() ?? [])]).toEqual([`${STATE}/${STATE}`]);
    expect(read.kinds().find((kind) => kind.kind === "KamajiControlPlane")).toMatchObject({
      noun: "KamajiControlPlane objects",
      feeds: "machine-control-planes",
    });
    // The row Tenant is of the details of a control plane: this view builds no store of TenantControlPlanes, with the
    // Kamaji extension enabled and the kind served, and asks nothing of `kamaji.clastix.io`.
    expect(kinds.has("TenantControlPlane")).toBe(false);
    expect(read.objects().tenants).toBeUndefined();
    expect(tenants.loadAll).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("reads the bootstrap object of another provider that its Machine names, through a store of its own at the version of its contract, its definition read by its name", async () => {
    const DEV_CONFIG = "bootstrap.dev.example/DevConfig";
    const devConfigs = {
      kind: "DevConfig",
      apiVersionWithGroup: "bootstrap.dev.example/v1beta2",
      apiBase: "/apis/bootstrap.dev.example/v1beta2/devconfigs",
      isNamespaced: true,
    };
    const objects = fixtureSet("healthy").map((object) =>
      object.kind === "Machine" && object.metadata.name === WORKER
        ? {
            ...object,
            spec: {
              ...object.spec,
              bootstrap: { configRef: { apiGroup: "bootstrap.dev.example", kind: "DevConfig", name: WORKER } },
            },
          }
        : object,
    );
    const config = {
      apiVersion: "bootstrap.dev.example/v1beta2",
      kind: "DevConfig",
      metadata: { name: WORKER, namespace: NAMESPACE },
    };

    serveMachine(hostObjects([...objects, config] as never[]), {}, [
      definition("devconfigs.bootstrap.dev.example", "bootstrap.dev.example", "DevConfig", {
        "cluster.x-k8s.io/v1beta2": "v1beta2",
      }),
    ]);
    host.registerApi(devConfigs);
    host.cluster.set(devConfigs.apiBase, { items: hostObjects([config] as never[]), failures: [] });

    const read = new ClusterNamespaceRead(NAMESPACE, WORKER, MACHINE_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    expect(definitionsAsked).toHaveBeenCalledWith("bootstrap.dev.example", "DevConfig");
    expect(byKind(read).get("DevConfig")).toBeInstanceOf(ProviderObjectStore);
    expect([...read.providerObjects().keys()].sort()).toEqual([DEV_CONFIG, DEV_MACHINE]);
    expect(read.providerObjects().get(DEV_CONFIG)).toMatchObject({
      resolution: { state: "resolved", apiVersion: "bootstrap.dev.example/v1beta2", plural: "devconfigs" },
    });
    expect(
      read
        .providerObjects()
        .get(DEV_CONFIG)
        ?.items.map((item) => item.metadata.name),
    ).toEqual([WORKER]);
    expect(byKind(read).has("KubeadmConfig")).toBe(false);
    stop();
  });

  it("leaves one read running when the effect runs twice, and ends every subscription when the view closes", async () => {
    serveMachine(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, WORKER, MACHINE_VIEW_KINDS);

    read.start()();

    const stop = read.start();

    await settle();

    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachine"].sort());
    for (const [kind, store] of byKind(read)) {
      const loads = store.loadAll.mock.calls.filter(([opts]) => !(opts.reqInit.signal as AbortSignal).aborted);
      const subscriptions = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(loads, kind).toHaveLength(1);
      expect(subscriptions, kind).toHaveLength(1);
    }
    stop();
    for (const [kind, store] of byKind(read)) {
      const open = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(open, kind).toEqual([]);
    }
  });

  it("ends the row of a Machine that is deleted, in a namespace that stays read, and stops the stores of the kinds that it named", async () => {
    serveMachine(objectsOfStates(["healthy"]));

    const read = new ClusterNamespaceRead(NAMESPACE, WORKER, MACHINE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const before = byKind(read);
    const machines = before.get("Machine") as unknown as { items: { replace(items: unknown[]): void } & HostObject[] };
    const named = [before.get("DevMachine") as OwnStore];

    // The watch of the Machines takes the Machine of the view away.
    act(() => machines.items.replace(machines.items.filter((machine) => machine.getName() !== WORKER)));
    await settle();

    // The Machine is not there any more, in a namespace whose Machines are read: the view tells it from one not read.
    expect(read.machines().items.map((item) => item.metadata.name)).not.toContain(WORKER);
    expect(namespaceRead(read.reads, read.machines().key ?? "", NAMESPACE).state).toBe("read");
    expect(read.clusterNameOf(NAMESPACE, WORKER)).toBeUndefined();
    // Nothing names a kind of a provider for it now: their stores stop, and the view forgets them.
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
    for (const store of named) {
      expect(read.stores).not.toContain(store);
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, store.api.kind).toBe(true);
    }
    // The models keep reading the namespace, each under the subscription that it had.
    for (const [kind, store] of byKind(read)) {
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(false);
    }
    stop();
  });

  it("folds a refusal of an owner kind into the reads of the view alone, with the kind that says what the details of a Machine take from it", async () => {
    const refused = new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machinesets", {
      cause: { kind: "Status", code: 403, message: `machinesets.cluster.x-k8s.io is forbidden in "${NAMESPACE}"` },
    });
    const page = sourceOf([], { filter: ["default"], loaded: ["default"] });
    const reads = page.reads;
    const unpublish = publishPageSource(page);

    serveMachine(objectsOfStates(["healthy"]), { MachineSet: [refused] });

    try {
      const read = new ClusterNamespaceRead(NAMESPACE, WORKER, MACHINE_VIEW_KINDS);
      const stop = read.start();

      await settle();

      const machineSets = read.kinds().find((kind) => kind.kind === "MachineSet");

      expect(machineSets).toMatchObject({
        noun: "MachineSets",
        feeds: "machine-owners",
        group: "cluster.x-k8s.io",
        resource: "machinesets",
      });
      expect(read.reads.kinds[machineSets?.key ?? ""]?.loadHold?.failures).toEqual([
        { refused: true, message: `machinesets.cluster.x-k8s.io is forbidden in "${NAMESPACE}"` },
      ]);
      // The Machine and its Cluster are read all the same, and the reads of the page are as they were.
      expect(read.clusterNameOf(NAMESPACE, WORKER)).toBe(NAME);
      expect(page.reads).toBe(reads);
      stop();
    } finally {
      unpublish();
    }
  });
});

// The cases of SPEC-0010, "Tests", "Unit" ("The reads", P11): the details of a MachinePool outside the namespaces of
// the filter read the pool, its Cluster, the Machines and the health checks of its namespace, and the infrastructure
// pool and the bootstrap config of a provider that it names, through stores of their own, as a view of one Cluster does
// (SPEC-0004, P31), hold the read of the providers, and read nothing else: no KubeadmConfig, which the section
// Bootstrap opens in the tree with no read of it.
describe("the read of one MachinePool outside the namespaces of the filter (SPEC-0010, The reads)", () => {
  const STATE = "freelens-capi-machine-pools";
  const DEV_POOL = "infrastructure.cluster.x-k8s.io/DevMachinePool";
  const DEV_MACHINE = "infrastructure.cluster.x-k8s.io/DevMachine";
  const OTHER_CONFIG = "bootstrap.cluster.x-k8s.io/ExampleConfig";
  // The models of the view, the kinds that the model of a pool takes (SPEC-0003, "What it takes and returns").
  const MODEL_KINDS = ["Cluster", "Machine", "MachinePool", "MachineHealthCheck"];
  // The definition of the KubeadmConfigs, with the labels of the release, so that the kind resolves and has an API: the
  // read of a pool leaves it alone all the same.
  const KUBEADM_CONFIGS = definition(
    "kubeadmconfigs.bootstrap.cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "KubeadmConfig",
    {
      "cluster.x-k8s.io/v1beta1": "v1beta1",
      "cluster.x-k8s.io/v1beta2": "v1beta2",
      "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
    },
  );
  const SET = fixtureSet("machine-pools");
  const [POOL] = ofKind<KubeObject>(SET, "MachinePool");
  const POOL_NAME = POOL.metadata.name;
  // A bootstrap config of a provider other than kubeadm, and the reference that names it.
  const CONFIG_REFERENCE = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "ExampleConfig", name: "example" };
  const CONFIG = {
    apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
    kind: "ExampleConfig",
    metadata: { name: "example", namespace: STATE },
  } as KubeObject;

  // The pool of the set, with these references in the spec of its template, and this name.
  function poolNaming(references: Record<string, unknown>, name = POOL_NAME): KubeObject {
    const copy = structuredClone(POOL) as KubeObject & { spec: { template: { spec: Record<string, unknown> } } };

    copy.metadata.name = name;
    Object.assign(copy.spec.template.spec, references);
    return copy;
  }

  // The objects of the set with this pool in the place of its own.
  const setWith = (pool: KubeObject) => SET.map((object) => (object.kind === "MachinePool" ? pool : object));
  const names = (items: readonly { readonly metadata: { readonly name: string } }[]) =>
    items.map((item) => item.metadata.name).sort();

  // The host of a cluster that serves every kind that a view of the extension reads, the kinds of the tree, the
  // TenantControlPlanes and the bootstrap config of another provider among them, with their definitions, so that a
  // store that the read of one pool does not build is one that it chose not to build.
  function servePool(objects: readonly KubeObject[], failures: Partial<Record<string, unknown[]>> = {}) {
    const items = hostObjects(objects);
    const stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      KUBEADM_CONFIGS,
      OTHER_BOOTSTRAP_DEFINITION,
      TENANT_CONTROL_PLANES,
    ]);
    const tenants = { loadAll: vi.fn(), subscribe: vi.fn(), api: TENANT_API };
    const provider = [...Object.values(TREE_APIS), OTHER_BOOTSTRAP_API];

    for (const api of provider) host.registerApi(api);
    host.registerApi(TENANT_API, tenants);
    for (const api of [...Object.values(APIS), ...provider, TENANT_API]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: STATE, error })),
      });
    }
    return { stores, tenants };
  }

  it("reads the pool, its Cluster, the Machines, the health checks and the infrastructure pool that it names in the namespace of the pool alone, each through a store of its own, never registered, and nothing else", async () => {
    // A second pool of the same Cluster names two kinds that the pool of the view does not.
    // It is the first of its store, so that the object of the view is the one of its name and not the first.
    const stranger = poolNaming(
      {
        infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "machine" },
        bootstrap: { configRef: CONFIG_REFERENCE },
      },
      "names-other-kinds",
    );
    const { stores } = servePool([stranger, ...SET, ...fixtureSet("healthy"), CONFIG]);
    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    // No MachineSet, no MachineDeployment, no control plane, no ClusterClass and no infrastructure cluster; no
    // KubeadmConfig, though the pool names one and the cluster serves the kind with its definition; no kind that
    // another pool names, and no kind of the tree.
    expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachinePool"].sort());
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual([...kinds.keys()].sort());
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
    expect(kinds.get("MachinePool")).toBeInstanceOf(MachinePoolStore);
    expect(kinds.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
    // The infrastructure pool is read at the version of its contract, through its definition, the only one that the
    // read asks for.
    expect(kinds.get("DevMachinePool")).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("DevMachinePool")?.api).toBe(TREE_APIS.devMachinePools);
    expect([...new Set(definitionsAsked.mock.calls.map(([group, kind]) => `${group}/${kind}`))]).toEqual([DEV_POOL]);
    expect(host.crdGet).not.toHaveBeenCalled();
    // Each loaded on the namespace of the pool alone, then subscribed, under a controller of its own.
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[STATE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.loadAll.mock.invocationCallOrder[0]).toBeLessThan(store.subscribe.mock.invocationCallOrder[0]);
      expect(store.subscribe.mock.calls[0][0].abortController.signal, kind).toBe(
        store.loadAll.mock.calls[0][0].reqInit.signal,
      );
    }
    expect(read.reads.filter?.namespaces).toEqual([STATE]);
    // Never registered: the store that the host returns for each API stays its own, and no store of the host loads.
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const [name, api] of Object.entries(APIS)) {
      expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
      expect(stores[name as keyof typeof stores]?.loadAll, name).not.toHaveBeenCalled();
    }
    stop();
  });

  it("gives its pool with the Cluster that it names, the context of the model of a pool and the objects of its providers apart from it, each kind with what it feeds", async () => {
    servePool(SET);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const stop = read.start();

    await settle();

    // The Cluster, found from `spec.clusterName` of the pool.
    expect(read.clusterNameOf(STATE, POOL_NAME)).toBe(STATE);
    expect(read.clusterNameOf(STATE, "no-such-pool")).toBeUndefined();
    expect(read.clusterNameOf(NAMESPACE, POOL_NAME)).toBeUndefined();
    expect(names(read.machinePools().items)).toEqual([POOL_NAME]);
    expect(names(read.machines().items)).toEqual(names(ofKind(SET, "Machine")));

    // The infrastructure pool, apart from the context of the model, with its resolution.
    const objects = read.providerObjects();

    expect([...objects.keys()]).toEqual([DEV_POOL]);
    expect(objects.get(DEV_POOL)).toMatchObject({
      key: storeKey(byKind(read).get("DevMachinePool") as never),
      resolution: {
        state: "resolved",
        apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
        plural: "devmachinepools",
      },
    });
    expect(objects.get(DEV_POOL)?.items.map((item) => item.metadata.name)).toEqual(
      names(ofKind(SET, "DevMachinePool")),
    );

    // The context that the page of the MachinePools gives: what no rule of the model of a pool reads is not served.
    const context = read.objects();
    const NOT_SERVED = { key: undefined, items: [] };

    expect(context.clusters?.items.map((cluster) => cluster.metadata.name)).toEqual([STATE]);
    expect(names(context.healthChecks.items)).toEqual(names(ofKind(SET, "MachineHealthCheck")));
    expect(context.machineSets).toEqual(NOT_SERVED);
    expect(context.machineDeployments).toEqual(NOT_SERVED);
    expect(context.clusterClasses).toEqual(NOT_SERVED);
    expect([...context.controlPlanes.keys()]).toEqual([]);
    expect([...(context.infrastructures ?? new Map()).keys()]).toEqual([]);
    expect(context.tree).toBeUndefined();
    // The read of the providers, which `start` holds as every view does (SPEC-0006, P20).
    expect(context.providers?.sources.map((source) => source.kind)).toEqual(["Deployment", "CoreProvider"]);

    // The model of the pool takes its Cluster, its Machines and its health checks from it, with no input left out.
    const [pool] = read.machinePools().items as readonly MachinePoolObject[];
    const row = machinePoolRowOf(read.index(), pool, CAPTURE, new StatusMemo());

    expect(row.cluster).toMatchObject({ object: { metadata: { name: STATE, namespace: STATE } } });
    expect(row.inputs).toMatchObject({ cluster: "given", machines: "given", healthChecks: "given" });
    expect(row.pending).toBe(false);

    // What each kind feeds this view, as the page of the MachinePools names it.
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      Cluster: "pool-clusters",
      Machine: "pool-machines",
      MachinePool: "rows",
      MachineHealthCheck: "health-checks",
      DevMachinePool: "pool-objects",
    });
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("reads neither the control plane nor the tenant of a Cluster that names a KamajiControlPlane, with the Kamaji extension enabled", async () => {
    const [cluster] = ofKind<KubeObject>(SET, "Cluster");
    const ofKamaji = {
      ...cluster,
      spec: {
        ...cluster.spec,
        controlPlaneRef: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: STATE },
      },
    };
    const { tenants } = servePool(SET.map((object) => (object.kind === "Cluster" ? ofKamaji : object)));

    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.firstLoadsEnded()).toBe(true);
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachinePool"].sort());
    expect([...read.objects().controlPlanes.keys()]).toEqual([]);
    expect(read.objects().tenants).toBeUndefined();
    expect(tenants.loadAll).not.toHaveBeenCalled();
    stop();
  });

  it("finds its Cluster once the MachinePools of the namespace are read, and only then reads what the pool names, its first loads ending after that", async () => {
    servePool(SET);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const release = host.deferLoads();
    const stop = read.start();

    await settle();

    // Nothing is read yet that names the Cluster or a kind of a provider.
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
    expect(read.clusterNameOf(STATE, POOL_NAME)).toBeUndefined();
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect(read.firstLoadsEnded()).toBe(false);

    release();
    await settle();

    expect(read.clusterNameOf(STATE, POOL_NAME)).toBe(STATE);
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachinePool"].sort());
    expect([...read.providerObjects().keys()]).toEqual([DEV_POOL]);
    // The store that started a step later counts among the first loads, which end: no spinner stays.
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.firstLoadsRun()).toBe(false);
    stop();
  });

  it("reads the bootstrap config of a provider that its pool names, through a store of its own at the version of its contract, apart from the infrastructure pool by what it feeds (P11, P15)", async () => {
    servePool([...setWith(poolNaming({ bootstrap: { configRef: CONFIG_REFERENCE } })), CONFIG]);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachinePool", "ExampleConfig"].sort());
    expect(kinds.get("ExampleConfig")).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("ExampleConfig")?.api).toBe(OTHER_BOOTSTRAP_API);
    expect(kinds.get("ExampleConfig")?.loadAll.mock.calls.map(([opts]) => opts.namespaces)).toEqual([[STATE]]);
    expect(kinds.get("ExampleConfig")?.subscribe).toHaveBeenCalledTimes(1);
    expect(definitionsAsked).toHaveBeenCalledWith("bootstrap.cluster.x-k8s.io", "ExampleConfig");
    expect([...read.providerObjects().keys()]).toEqual([DEV_POOL, OTHER_CONFIG]);
    expect(read.providerObjects().get(OTHER_CONFIG)).toMatchObject({
      key: storeKey(kinds.get("ExampleConfig") as never),
      resolution: { state: "resolved", apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2", plural: "exampleconfigs" },
    });
    expect(
      read
        .providerObjects()
        .get(OTHER_CONFIG)
        ?.items.map((item) => item.metadata.name),
    ).toEqual(["example"]);
    expect(read.kinds().filter((kind) => kind.feeds === "pool-configs")).toEqual([
      {
        key: storeKey(kinds.get("ExampleConfig") as never),
        kind: "ExampleConfig",
        noun: "ExampleConfig objects",
        feeds: "pool-configs",
        group: "bootstrap.cluster.x-k8s.io",
        resource: "exampleconfigs",
      },
    ]);
    stop();
  });

  it("reads a kind that its pool names by both fields once, as its infrastructure pool (P6, P11)", async () => {
    servePool([
      ...setWith(poolNaming({ infrastructureRef: CONFIG_REFERENCE, bootstrap: { configRef: CONFIG_REFERENCE } })),
      CONFIG,
    ]);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.stores.filter((store) => (store.api as unknown) === OTHER_BOOTSTRAP_API)).toHaveLength(1);
    expect([...read.providerObjects().keys()]).toEqual([OTHER_CONFIG]);
    expect(
      read
        .kinds()
        .filter(({ kind }) => kind === "ExampleConfig")
        .map(({ feeds }) => feeds),
    ).toEqual(["pool-objects"]);
    stop();
  });

  it("reads by its name a MachinePool alone: a view of a Machine or of a Cluster of the same name in the namespace reads nothing that the pool names, and the pool nothing of theirs", async () => {
    // A MachinePool, a Machine and the Cluster of the namespace have one name; the Machine names another Cluster.
    const machine = structuredClone(ofKind<KubeObject>(SET, "Machine")[0]) as KubeObject & {
      spec: { clusterName: string };
    };

    machine.metadata.name = STATE;
    machine.spec.clusterName = "another-cluster";
    servePool([...SET, poolNaming({}, STATE), machine]);

    const readBy = async (kinds: ViewKinds) => {
      const read = new ClusterNamespaceRead(STATE, STATE, kinds);
      const stop = read.start();

      await settle();

      const result = {
        clusterName: read.clusterNameOf(STATE, STATE),
        providerObjects: [...read.providerObjects().keys()],
        feedsOfPools: read.kinds().flatMap(({ feeds }) => (feeds.startsWith("pool-") ? [feeds] : [])),
      };

      stop();
      return result;
    };

    expect(await readBy(MACHINE_POOL_VIEW_KINDS)).toEqual({
      clusterName: STATE,
      providerObjects: [DEV_POOL],
      feedsOfPools: ["pool-clusters", "pool-machines", "pool-objects"],
    });
    expect(await readBy(MACHINE_VIEW_KINDS)).toEqual({
      clusterName: "another-cluster",
      providerObjects: [DEV_MACHINE],
      feedsOfPools: [],
    });
    for (const kinds of [CLUSTER_VIEW_KINDS, TREE_VIEW_KINDS]) {
      expect(await readBy(kinds)).toEqual({ clusterName: "another-cluster", providerObjects: [], feedsOfPools: [] });
    }
  });

  it("leaves one read running when the effect runs twice, and ends every subscription when the view closes", async () => {
    servePool(SET);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);

    read.start()();

    const stop = read.start();

    await settle();

    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachinePool"].sort());
    for (const [kind, store] of byKind(read)) {
      const loads = store.loadAll.mock.calls.filter(([opts]) => !(opts.reqInit.signal as AbortSignal).aborted);
      const subscriptions = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(loads, kind).toHaveLength(1);
      expect(subscriptions, kind).toHaveLength(1);
    }
    stop();
    for (const [kind, store] of byKind(read)) {
      const open = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(open, kind).toEqual([]);
    }
  });

  it("ends the row of a MachinePool that is deleted, in a namespace that stays read, and stops and forgets the stores of the kinds that it named", async () => {
    servePool([...setWith(poolNaming({ bootstrap: { configRef: CONFIG_REFERENCE } })), CONFIG]);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const before = byKind(read);
    const pools = before.get("MachinePool") as unknown as { items: { replace(items: unknown[]): void } & HostObject[] };
    const named = [before.get("DevMachinePool") as OwnStore, before.get("ExampleConfig") as OwnStore];

    // The watch of the MachinePools takes the pool of the view away.
    act(() => pools.items.replace(pools.items.filter((pool) => pool.getName() !== POOL_NAME)));
    await settle();

    // The pool is not there any more, in a namespace whose pools are read: the view tells it from one not read.
    expect(read.machinePools().items).toEqual([]);
    expect(namespaceRead(read.reads, read.machinePools().key ?? "", STATE).state).toBe("read");
    expect(read.clusterNameOf(STATE, POOL_NAME)).toBeUndefined();
    // Nothing names a kind of a provider for it now: their stores stop, and the view forgets them.
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
    for (const store of named) {
      expect(read.stores).not.toContain(store);
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, store.api.kind).toBe(true);
    }
    // The models keep reading the namespace, each under the subscription that it had.
    for (const [kind, store] of byKind(read)) {
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(false);
    }
    stop();
  });

  it("keeps its pool while a reload of the watch of the MachinePools fails, its kind held back, says it as the view of the pool does, and releases the kind once the reload works (SPEC-0004, P25)", async () => {
    servePool(SET);

    const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const pools = byKind(read).get("MachinePool") as OwnStore;
    const { key = "" } = read.machinePools();
    // What the view of the pool says of its reads, by the function that it calls.
    const failures = () => readFailuresOf(read.reads, read.kinds(), STATE);

    expect(namespaceRead(read.reads, key, STATE).state).toBe("read");
    expect(failures()).toEqual([]);

    act(() => pools.failReload(new Error("Failed to load", { cause: new Error("socket hang up") })));
    expect(namespaceRead(read.reads, key, STATE).state).toBe("held");
    expect(failures()).toMatchObject([
      {
        descriptor: { kind: "MachinePool", feeds: "rows" },
        load: undefined,
        refresh: { failures: [{ refused: false, message: "Failed to load: socket hang up" }], at: CAPTURE },
      },
    ]);
    // The store keeps the pool, so the read goes on with what the pool names.
    expect(names(read.machinePools().items)).toEqual([POOL_NAME]);
    expect(read.clusterNameOf(STATE, POOL_NAME)).toBe(STATE);
    expect([...read.providerObjects().keys()]).toEqual([DEV_POOL]);

    act(() => pools.recoverReload());
    expect(namespaceRead(read.reads, key, STATE).state).toBe("read");
    expect(failures()).toEqual([]);
    stop();
  });

  it("folds a refusal of the infrastructure pools into the reads of the view alone, with the kind that says what the view of a pool takes from it", async () => {
    const message = `devmachinepools.infrastructure.cluster.x-k8s.io is forbidden in "${STATE}"`;
    const refused = new Error("Failed to load /apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinepools", {
      cause: { kind: "Status", code: 403, message },
    });
    const page = sourceOf([], { filter: ["default"], loaded: ["default"] });
    const reads = page.reads;
    const unpublish = publishPageSource(page);

    servePool(SET, { DevMachinePool: [refused] });

    try {
      const read = new ClusterNamespaceRead(STATE, POOL_NAME, MACHINE_POOL_VIEW_KINDS);
      const stop = read.start();

      await settle();

      const pools = read.kinds().find((kind) => kind.kind === "DevMachinePool");

      expect(pools).toMatchObject({
        noun: "DevMachinePool objects",
        feeds: "pool-objects",
        group: "infrastructure.cluster.x-k8s.io",
        resource: "devmachinepools",
      });
      expect(read.reads.kinds[pools?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
      // The pool and its Cluster are read all the same, and the reads of the page are as they were.
      expect(read.clusterNameOf(STATE, POOL_NAME)).toBe(STATE);
      expect(page.reads).toBe(reads);
      stop();
    } finally {
      unpublish();
    }
  });
});

describe("the read of one ClusterClass outside the namespaces of the filter (SPEC-0012, P13, P14)", () => {
  const CLASS = "quick-start";
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
  const DEV_CLUSTER = `${INFRASTRUCTURE}/v1beta2/DevClusterTemplate`;
  const DEV_MACHINE = `${INFRASTRUCTURE}/v1beta2/DevMachineTemplate`;
  const DEV_POOL = `${INFRASTRUCTURE}/v1beta2/DevMachinePoolTemplate`;
  // The kinds of the view: its models, and the templates of the provider that the class of the set names.
  const MODEL_KINDS = ["Cluster", "ClusterClass"];
  const TEMPLATE_KINDS = ["DevClusterTemplate", "DevMachinePoolTemplate", "DevMachineTemplate"];
  const SET = fixtureSet("healthy");

  const templateApi = (group: string, version: string, kind: string): StubApi => {
    const plural = `${kind.toLowerCase()}s`;

    return {
      kind,
      apiVersionWithGroup: `${group}/${version}`,
      apiBase: `/apis/${group}/${version}/${plural}`,
      apiResource: plural,
      isNamespaced: true,
    };
  };
  const DEV_CLUSTER_API = templateApi(INFRASTRUCTURE, "v1beta2", "DevClusterTemplate");
  // Every kind of template that a class of the fixtures names, those of the kubeadm providers too, so that a store that
  // the read does not build is one that it chose not to build.
  const TEMPLATE_APIS = [
    DEV_CLUSTER_API,
    TREE_APIS.devMachineTemplates,
    templateApi(INFRASTRUCTURE, "v1beta2", "DevMachinePoolTemplate"),
    TREE_APIS.kubeadmConfigTemplates,
    templateApi("controlplane.cluster.x-k8s.io", "v1beta2", "KubeadmControlPlaneTemplate"),
  ];

  // The class of the set with this name and this version in the reference of its infrastructure.
  function classNaming(name: string, apiVersion = `${INFRASTRUCTURE}/v1beta2`): KubeObject {
    const copy = structuredClone(ofKind<KubeObject>(SET, "ClusterClass")[0]) as KubeObject & {
      spec: { infrastructure: { templateRef: { apiVersion: string } } };
    };

    copy.metadata.name = name;
    copy.spec.infrastructure.templateRef.apiVersion = apiVersion;
    return copy;
  }

  function serveClass(
    objects: readonly KubeObject[],
    { apis = TEMPLATE_APIS, failures = {} }: { apis?: StubApi[]; failures?: Partial<Record<string, unknown[]>> } = {},
  ) {
    const items = hostObjects(objects);
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);

    for (const api of apis) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...TEMPLATE_APIS, ...apis]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind && object.apiVersion === api.apiVersionWithGroup),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: NAMESPACE, error })),
      });
    }
    return stores;
  }

  it("reads the class, the Clusters and the templates of the provider that the class names in its namespace alone, each through a store of its own, never registered, and nothing else, with no definition asked for", async () => {
    // A second class of the namespace names a kind that the class of the view does not, a version that the host serves.
    const other = templateApi(INFRASTRUCTURE, "v1beta1", "DevClusterTemplate");
    const stores = serveClass([...SET, classNaming("another", `${INFRASTRUCTURE}/v1beta1`)], {
      apis: [...TEMPLATE_APIS, other],
    });
    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_CLASS_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, ...TEMPLATE_KINDS].sort());
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual([...kinds.keys()].sort());
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("ClusterClass")).toBeInstanceOf(ClusterClassStore);
    for (const kind of TEMPLATE_KINDS) expect(kinds.get(kind), kind).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("DevClusterTemplate")?.api).toBe(DEV_CLUSTER_API);
    // The reference of a class carries its version: no definition is resolved, and none is asked for (P13).
    expect(definitionsAsked).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[NAMESPACE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
    }
    expect(read.reads.filter?.namespaces).toEqual([NAMESPACE]);
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const store of Object.values(stores)) expect(store?.loadAll).not.toHaveBeenCalled();
    stop();
  });

  it("gives its class, the Clusters that the row of the class counts, and the templates by the version of their reference, each kind with what it feeds and the resource of its API", async () => {
    serveClass(SET);

    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_CLASS_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.clusterClasses().items.map((item) => item.metadata?.name)).toEqual([CLASS]);

    const templates = read.classTemplates();

    expect([...templates.keys()].sort()).toEqual([DEV_CLUSTER, DEV_POOL, DEV_MACHINE].sort());
    expect(templates.get(DEV_CLUSTER)).toMatchObject({
      kind: "DevClusterTemplate",
      apiVersion: `${INFRASTRUCTURE}/v1beta2`,
      served: true,
      resource: "devclustertemplates",
      objects: { key: storeKey(byKind(read).get("DevClusterTemplate") as never) },
    });
    expect(templates.get(DEV_CLUSTER)?.objects.items.map((item) => item.metadata?.name)).toEqual([
      "quick-start-cluster",
    ]);

    // The row of the class, as the page builds it, counts its one Cluster.
    const index = read.index();
    const [clusterClass] = read.clusterClasses().items;
    const row = clusterClassRowOf(
      index,
      clusterClass as ClusterClassObject,
      CAPTURE,
      new StatusMemo(),
      countReadOf(read.reads, read.clusters().key),
    );

    expect(row.clusters.map(({ cluster }) => cluster.metadata?.name)).toEqual([NAME]);
    expect(read.objects().clusters?.items).toHaveLength(1);
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      Cluster: "class-clusters",
      ClusterClass: "rows",
      DevClusterTemplate: "class-templates",
      DevMachinePoolTemplate: "class-templates",
      DevMachineTemplate: "class-templates",
    });
    expect(read.kinds().find(({ kind }) => kind === "DevMachineTemplate")).toEqual({
      key: storeKey(byKind(read).get("DevMachineTemplate") as never),
      kind: "DevMachineTemplate",
      noun: "DevMachineTemplate objects",
      feeds: "class-templates",
      group: INFRASTRUCTURE,
      resource: "devmachinetemplates",
    });
    stop();
  });

  it("has no Cluster of its own: a Cluster with the name of the class gives it no control plane, no infrastructure cluster and no definition to ask for", async () => {
    const objects = SET.map((object) =>
      object.kind === "ClusterClass"
        ? classNaming(NAME)
        : object.kind === "Cluster"
          ? { ...object, metadata: { ...object.metadata, name: NAME } }
          : object,
    );

    serveClass(objects);

    const read = new ClusterNamespaceRead(NAMESPACE, NAME, CLUSTER_CLASS_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    expect(read.clusters().items.map((item) => item.metadata.name)).toEqual([NAME]);
    expect([...read.objects().controlPlanes.keys()]).toEqual([]);
    expect([...(read.objects().infrastructures ?? new Map()).keys()]).toEqual([]);
    expect(definitionsAsked).not.toHaveBeenCalled();
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, ...TEMPLATE_KINDS].sort());
    stop();
  });

  it("says a kind of template that the host has no API for as not served, and reads it once the host registers its API, at the version of the reference alone", async () => {
    serveClass([classNaming(CLASS), ...SET.filter(({ kind }) => kind !== "ClusterClass")], {
      apis: [templateApi(INFRASTRUCTURE, "v1beta1", "DevClusterTemplate")],
    });

    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_CLASS_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.classTemplates().get(DEV_CLUSTER)).toMatchObject({
      served: false,
      objects: { key: undefined, items: [] },
    });
    expect([...byKind(read).keys()].sort()).toEqual(MODEL_KINDS);

    act(() => host.registerApi(DEV_CLUSTER_API));
    await settle();

    expect(read.classTemplates().get(DEV_CLUSTER)).toMatchObject({ served: true });
    expect(read.classTemplates().get(DEV_CLUSTER)?.objects.items).toHaveLength(1);
    expect(byKind(read).get("DevClusterTemplate")?.loadAll).toHaveBeenCalledTimes(1);
    stop();
  });

  it("is empty of templates for a view of another kind of the same name", async () => {
    serveClass(SET);

    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.clusterClasses().items.map((item) => item.metadata?.name)).toEqual([CLASS]);
    expect(read.classTemplates().size).toBe(0);
    stop();
  });

  it("ends the row of a ClusterClass that is deleted, in a namespace that stays read, and stops and forgets the stores of the templates that it named", async () => {
    serveClass(SET);

    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_CLASS_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const before = byKind(read);
    const classes = before.get("ClusterClass") as unknown as { items: { replace(items: unknown[]): void } };

    act(() => classes.items.replace([]));
    await settle();

    expect(read.clusterClasses().items).toEqual([]);
    expect(namespaceRead(read.reads, read.clusterClasses().key ?? "", NAMESPACE).state).toBe("read");
    expect([...byKind(read).keys()].sort()).toEqual(MODEL_KINDS);
    for (const kind of TEMPLATE_KINDS) {
      expect(before.get(kind)?.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(true);
    }
    for (const [kind, store] of byKind(read)) {
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(false);
    }
    stop();
  });

  it("folds a refusal of a kind of template into the reads of the view alone, with the class and the other templates read", async () => {
    const message = `devclustertemplates.${INFRASTRUCTURE} is forbidden in "${NAMESPACE}"`;
    const refused = new Error(`Failed to load ${DEV_CLUSTER_API.apiBase}`, {
      cause: { kind: "Status", code: 403, message },
    });

    serveClass(SET, { failures: { DevClusterTemplate: [refused] } });

    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_CLASS_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const key = read.classTemplates().get(DEV_CLUSTER)?.objects.key ?? "";

    expect(read.reads.kinds[key]?.loadHold?.failures).toEqual([{ refused: true, message }]);
    expect(read.clusterClasses().items).toHaveLength(1);
    expect(read.classTemplates().get(DEV_MACHINE)?.objects.items.length).toBeGreaterThan(0);
    stop();
  });

  it("leaves one read running when the effect runs twice, and ends every subscription when the view closes", async () => {
    serveClass(SET);

    const read = new ClusterNamespaceRead(NAMESPACE, CLASS, CLUSTER_CLASS_VIEW_KINDS);

    read.start()();

    const stop = read.start();

    await settle();

    const open = (store: OwnStore) =>
      store.subscribe.mock.calls.filter(([opts]) => !(opts.abortController as AbortController).signal.aborted);

    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, ...TEMPLATE_KINDS].sort());
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toHaveLength(1);
    stop();
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toEqual([]);
  });
});

// The cases of SPEC-0009, "Tests", "Unit" (P12, P13): the details of a MachineDeployment or of a MachineSet outside the
// namespaces of the filter read the MachineDeployments, the MachineSets, the Machines, the Clusters and the health checks
// of its namespace, and the templates of a provider that it names, through stores of their own, as a view of one Cluster
// does (SPEC-0004, P31), hold the read of the providers, and read nothing else: no KubeadmConfigTemplate, which the
// section Template opens in the tree with no read of it. Every case runs on both kinds, whose two views differ in the
// objects by which they know the one of their name and in what each kind feeds them.
interface TemplateOwner {
  readonly kind: "MachineDeployment" | "MachineSet";
  readonly viewKinds: ViewKinds;
  // The view of the other kind.
  readonly otherKinds: ViewKinds;
  readonly itemsOf: (read: ClusterNamespaceRead) => KindObjects<KubeObjectData>;
  readonly rowOf: (read: ClusterNamespaceRead) => MachineDeploymentRow | MachineSetRow;
  // What the Clusters, the MachineSets and the MachineDeployments feed the view, as its page names it.
  readonly feeds: { readonly Cluster: string; readonly MachineSet: string; readonly MachineDeployment: string };
}

const TEMPLATE_OWNERS: readonly TemplateOwner[] = [
  {
    kind: "MachineDeployment",
    viewKinds: MACHINE_DEPLOYMENT_VIEW_KINDS,
    otherKinds: MACHINE_SET_VIEW_KINDS,
    itemsOf: (read) => read.machineDeployments(),
    rowOf: (read) => {
      const [deployment] = read.machineDeployments().items;

      return machineDeploymentRowOf(read.index(), deployment, CAPTURE, new StatusMemo());
    },
    feeds: { Cluster: "deployment-clusters", MachineSet: "deployment-sets", MachineDeployment: "rows" },
  },
  {
    kind: "MachineSet",
    viewKinds: MACHINE_SET_VIEW_KINDS,
    otherKinds: MACHINE_DEPLOYMENT_VIEW_KINDS,
    itemsOf: (read) => read.machineSets(),
    rowOf: (read) => {
      const [set] = read.machineSets().items;

      return machineSetRowOf(read.index(), set, CAPTURE, new StatusMemo());
    },
    feeds: { Cluster: "set-clusters", MachineSet: "rows", MachineDeployment: "set-owners" },
  },
];

describe.each(TEMPLATE_OWNERS)(
  "the read of one $kind outside the namespaces of the filter (SPEC-0009, P12, P13)",
  ({ kind: KIND, viewKinds, otherKinds, itemsOf, rowOf, feeds: FEEDS }) => {
    const STATE = "freelens-capi-rolling-out";
    const DEV_TEMPLATE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate";
    const OTHER_TEMPLATE = "bootstrap.cluster.x-k8s.io/ExampleConfigTemplate";
    // The models of the view, the same of both kinds: those that the model of each takes (SPEC-0003, "What it takes and
    // returns"), and the MachineDeployment that controls a MachineSet (P4).
    const MODEL_KINDS = ["Cluster", "Machine", "MachineDeployment", "MachineHealthCheck", "MachineSet"];
    // The definition of the KubeadmConfigTemplates, with the labels of the release, so that the kind resolves and has an
    // API: the read of the view leaves it alone all the same.
    const KUBEADM_TEMPLATES = definition(
      "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io",
      "bootstrap.cluster.x-k8s.io",
      "KubeadmConfigTemplate",
      {
        "cluster.x-k8s.io/v1beta1": "v1beta1",
        "cluster.x-k8s.io/v1beta2": "v1beta2",
        "cluster.x-k8s.io/provider": "bootstrap-kubeadm",
      },
    );
    // The API and the definition of a bootstrap template of a provider other than kubeadm, a kind made for the tests: a
    // MachineDeployment and a MachineSet name a template, a kind whose name ends in `Template`, and no bootstrap config.
    const OTHER_TEMPLATE_API = {
      ...OTHER_BOOTSTRAP_API,
      kind: "ExampleConfigTemplate",
      apiBase: "/apis/bootstrap.cluster.x-k8s.io/v1beta2/exampleconfigtemplates",
    };
    const OTHER_TEMPLATE_DEFINITION = definition(
      "exampleconfigtemplates.bootstrap.cluster.x-k8s.io",
      "bootstrap.cluster.x-k8s.io",
      "ExampleConfigTemplate",
      { "cluster.x-k8s.io/v1beta2": "v1beta2" },
    );
    const SET = fixtureSet("rolling-out");
    // The first of its kind, of which the set has two MachineSets.
    const [OBJECT] = ofKind<KubeObject>(SET, KIND);
    const OBJECT_NAME = OBJECT.metadata.name;
    // A bootstrap template of a provider other than kubeadm, and the reference that names it.
    const OTHER_REFERENCE = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "ExampleConfigTemplate", name: "example" };
    const OTHER = {
      apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
      kind: "ExampleConfigTemplate",
      metadata: { name: "example", namespace: STATE },
    } as KubeObject;

    // The object of the set, with these references in the spec of its template, and this name.
    function objectNaming(named: Record<string, unknown>, name = OBJECT_NAME): KubeObject {
      const copy = structuredClone(OBJECT) as KubeObject & {
        spec: { template: { spec: Record<string, unknown> } };
      };

      copy.metadata.name = name;
      Object.assign(copy.spec.template.spec, named);
      return copy;
    }

    // The objects of the set with this object in the place of the one of its kind and name.
    const setWith = (changed: KubeObject) =>
      SET.map((object) => (object.kind === KIND && object.metadata.name === changed.metadata.name ? changed : object));
    const names = (items: readonly { readonly metadata: { readonly name: string } }[]) =>
      items.map((item) => item.metadata.name).sort();

    // The host of a cluster that serves every kind that a view of the extension reads, the kinds of the tree, the
    // KubeadmConfigTemplates and the TenantControlPlanes among them, with their definitions, so that a store that the
    // read of the view does not build is one that it chose not to build.
    function serveObjects(objects: readonly KubeObject[], failures: Partial<Record<string, unknown[]>> = {}) {
      const items = hostObjects(objects);
      const stores = serve(undefined, [
        ...DEFINITIONS,
        DEV_CLUSTERS,
        ...DEV_DEFINITIONS,
        KAMAJI_CONTROL_PLANES,
        KUBEADM_TEMPLATES,
        OTHER_TEMPLATE_DEFINITION,
        TENANT_CONTROL_PLANES,
      ]);
      const tenants = { loadAll: vi.fn(), subscribe: vi.fn(), api: TENANT_API };
      const provider = [...Object.values(TREE_APIS), OTHER_TEMPLATE_API];

      for (const api of provider) host.registerApi(api);
      host.registerApi(TENANT_API, tenants);
      for (const api of [...Object.values(APIS), ...provider, TENANT_API]) {
        host.cluster.set(api.apiBase, {
          items: items.filter((object) => object.kind === api.kind),
          failures: (failures[api.kind] ?? []).map((error) => ({ namespace: STATE, error })),
        });
      }
      return { stores, tenants };
    }

    it("reads the MachineDeployments, the MachineSets, the Machines, the Clusters, the health checks and the infrastructure template that its object names in the namespace of that object alone, each through a store of its own, never registered, and nothing else", async () => {
      // Another object of the kind, of the same Cluster, names two kinds that the one of the view does not.
      // It is the first of its store, so that the object of the view is the one of its name and not the first.
      const stranger = objectNaming(
        {
          infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachinePool", name: "pool" },
          bootstrap: { configRef: OTHER_REFERENCE },
        },
        "names-other-kinds",
      );
      const { stores } = serveObjects([stranger, ...SET, ...fixtureSet("healthy"), OTHER]);
      const built = host.builtStores.length;
      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const definitionsAsked = vi.spyOn(read.definitions, "readOf");
      const stop = read.start();

      await settle();

      const kinds = byKind(read);

      // No KubeadmConfigTemplate, though the object names one and the cluster serves the kind with its definition; no
      // MachinePool, no control plane, no ClusterClass and no infrastructure cluster; no kind that another
      // object of its kind names, and no kind of the tree.
      expect(OBJECT.spec).toMatchObject({
        template: { spec: { bootstrap: { configRef: { kind: "KubeadmConfigTemplate" } } } },
      });
      expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
      expect(
        builtSince(built)
          .map((store) => store.api.kind)
          .sort(),
      ).toEqual([...kinds.keys()].sort());
      expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
      expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
      expect(kinds.get("MachineSet")).toBeInstanceOf(MachineSetStore);
      expect(kinds.get("MachineDeployment")).toBeInstanceOf(MachineDeploymentStore);
      expect(kinds.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
      // The infrastructure template is read at the version of its contract, through its definition, the only one that the
      // read asks for.
      expect(kinds.get("DevMachineTemplate")).toBeInstanceOf(ProviderObjectStore);
      expect(kinds.get("DevMachineTemplate")?.api).toBe(TREE_APIS.devMachineTemplates);
      expect([...new Set(definitionsAsked.mock.calls.map(([group, kind]) => `${group}/${kind}`))]).toEqual([
        DEV_TEMPLATE,
      ]);
      expect(host.crdGet).not.toHaveBeenCalled();
      // Each loaded on the namespace of the object alone, then subscribed, under a controller of its own.
      for (const [kind, store] of kinds) {
        expect(
          store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
          kind,
        ).toEqual([[STATE]]);
        expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
        expect(store.loadAll.mock.invocationCallOrder[0]).toBeLessThan(store.subscribe.mock.invocationCallOrder[0]);
        expect(store.subscribe.mock.calls[0][0].abortController.signal, kind).toBe(
          store.loadAll.mock.calls[0][0].reqInit.signal,
        );
      }
      expect(read.reads.filter?.namespaces).toEqual([STATE]);
      // Never registered: the store that the host returns for each API stays its own, and no store of the host loads.
      expect(host.registerStore).not.toHaveBeenCalled();
      for (const [name, api] of Object.entries(APIS)) {
        expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
        expect(stores[name as keyof typeof stores]?.loadAll, name).not.toHaveBeenCalled();
      }
      stop();
    });

    it("gives its object with the Cluster that it names, the context of its model and the templates apart from it, each kind with what it feeds", async () => {
      serveObjects(SET);

      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const stop = read.start();

      await settle();

      // The Cluster, found from `spec.clusterName` of the object.
      expect(read.clusterNameOf(STATE, OBJECT_NAME)).toBe(STATE);
      expect(read.clusterNameOf(STATE, "no-such-object")).toBeUndefined();
      expect(read.clusterNameOf(NAMESPACE, OBJECT_NAME)).toBeUndefined();
      expect(names(itemsOf(read).items)).toEqual(names(ofKind(SET, KIND)));
      expect(names(itemsOf(read).items)).toContain(OBJECT_NAME);
      expect(names(read.machines().items)).toEqual(names(ofKind(SET, "Machine")));

      // The infrastructure templates, apart from the context of the model, with their resolution.
      const objects = read.providerObjects();

      expect([...objects.keys()]).toEqual([DEV_TEMPLATE]);
      expect(objects.get(DEV_TEMPLATE)).toMatchObject({
        key: storeKey(byKind(read).get("DevMachineTemplate") as never),
        resolution: {
          state: "resolved",
          apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
          plural: "devmachinetemplates",
        },
      });
      expect(objects.get(DEV_TEMPLATE)?.items.map((item) => item.metadata.name)).toEqual(
        expect.arrayContaining([`${STATE}-md-0-hcxz5`]),
      );

      // The context that the page of the kind gives: what no rule of the model reads is not served.
      const context = read.objects();
      const NOT_SERVED = { key: undefined, items: [] };

      expect(context.clusters?.items.map((cluster) => cluster.metadata.name)).toEqual([STATE]);
      expect(names(context.machineSets.items)).toEqual(names(ofKind(SET, "MachineSet")));
      expect(names(context.machineDeployments.items)).toEqual(names(ofKind(SET, "MachineDeployment")));
      expect(names(context.healthChecks.items)).toEqual(names(ofKind(SET, "MachineHealthCheck")));
      expect(context.machinePools).toEqual(NOT_SERVED);
      expect(context.clusterClasses).toEqual(NOT_SERVED);
      expect([...context.controlPlanes.keys()]).toEqual([]);
      expect([...(context.infrastructures ?? new Map()).keys()]).toEqual([]);
      expect(context.tree).toBeUndefined();
      // The read of the providers, which `start` holds as every view does (SPEC-0006, P20).
      expect(context.providers?.sources.map((source) => source.kind)).toEqual(["Deployment", "CoreProvider"]);

      // The model of the object takes its Cluster, the Machines and the health checks from it, with nothing pending, and
      // a MachineSet the MachineDeployment that controls it.
      const row = rowOf(read);

      expect(row.cluster).toMatchObject({ object: { metadata: { name: STATE, namespace: STATE } } });
      expect(row.pending).toBe(false);
      if ("owner" in row) expect(row.owner).toMatchObject({ state: "given" });

      // What each kind feeds this view, as the page of the kind names it.
      expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
        ...FEEDS,
        Machine: "machines",
        MachineHealthCheck: "health-checks",
        DevMachineTemplate: "deployment-templates",
      });
      expect(read.firstLoadsEnded()).toBe(true);
      stop();
    });

    it("reads neither the control plane nor the tenant of a Cluster that names a KamajiControlPlane, with the Kamaji extension enabled", async () => {
      const [cluster] = ofKind<KubeObject>(SET, "Cluster");
      const ofKamaji = {
        ...cluster,
        spec: {
          ...cluster.spec,
          controlPlaneRef: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: STATE },
        },
      };
      const { tenants } = serveObjects(SET.map((object) => (object.kind === "Cluster" ? ofKamaji : object)));

      host.enableExtension(KAMAJI_EXTENSION_NAME);

      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const stop = read.start();

      await settle();

      expect(read.firstLoadsEnded()).toBe(true);
      expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
      expect([...read.objects().controlPlanes.keys()]).toEqual([]);
      expect(read.objects().tenants).toBeUndefined();
      expect(tenants.loadAll).not.toHaveBeenCalled();
      stop();
    });

    it("finds its Cluster once the objects of its kind of the namespace are read, and only then reads the templates that its object names, its first loads ending after that", async () => {
      serveObjects(SET);

      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const release = host.deferLoads();
      const stop = read.start();

      await settle();

      // Nothing is read yet that names the Cluster or a kind of a provider.
      expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
      expect(read.clusterNameOf(STATE, OBJECT_NAME)).toBeUndefined();
      expect([...read.providerObjects().keys()]).toEqual([]);
      expect(read.firstLoadsEnded()).toBe(false);

      release();
      await settle();

      expect(read.clusterNameOf(STATE, OBJECT_NAME)).toBe(STATE);
      expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
      expect([...read.providerObjects().keys()]).toEqual([DEV_TEMPLATE]);
      // The store that started a step later counts among the first loads, which end: no spinner stays.
      expect(read.firstLoadsEnded()).toBe(true);
      expect(read.firstLoadsRun()).toBe(false);
      stop();
    });

    it("reads the bootstrap template of another provider that its object names, through a store of its own at the version of its contract, once when both fields name the kind (P12)", async () => {
      serveObjects([...setWith(objectNaming({ bootstrap: { configRef: OTHER_REFERENCE } })), OTHER]);

      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const definitionsAsked = vi.spyOn(read.definitions, "readOf");
      const stop = read.start();

      await settle();

      const kinds = byKind(read);

      expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate", "ExampleConfigTemplate"].sort());
      expect(kinds.get("ExampleConfigTemplate")).toBeInstanceOf(ProviderObjectStore);
      expect(kinds.get("ExampleConfigTemplate")?.api).toBe(OTHER_TEMPLATE_API);
      expect(kinds.get("ExampleConfigTemplate")?.loadAll.mock.calls.map(([opts]) => opts.namespaces)).toEqual([
        [STATE],
      ]);
      expect(kinds.get("ExampleConfigTemplate")?.subscribe).toHaveBeenCalledTimes(1);
      expect(definitionsAsked).toHaveBeenCalledWith("bootstrap.cluster.x-k8s.io", "ExampleConfigTemplate");
      expect([...read.providerObjects().keys()].sort()).toEqual([OTHER_TEMPLATE, DEV_TEMPLATE].sort());
      expect(
        read
          .providerObjects()
          .get(OTHER_TEMPLATE)
          ?.items.map((item) => item.metadata.name),
      ).toEqual(["example"]);
      expect(read.kinds().filter((kind) => kind.kind === "ExampleConfigTemplate")).toEqual([
        {
          key: storeKey(kinds.get("ExampleConfigTemplate") as never),
          kind: "ExampleConfigTemplate",
          noun: "ExampleConfigTemplate objects",
          feeds: "deployment-templates",
          group: "bootstrap.cluster.x-k8s.io",
          resource: "exampleconfigtemplates",
        },
      ]);
      stop();

      serveObjects([
        ...setWith(objectNaming({ infrastructureRef: OTHER_REFERENCE, bootstrap: { configRef: OTHER_REFERENCE } })),
        OTHER,
      ]);

      const both = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const stopBoth = both.start();

      await settle();

      expect(both.stores.filter((store) => (store.api as unknown) === OTHER_TEMPLATE_API)).toHaveLength(1);
      expect([...both.providerObjects().keys()]).toEqual([OTHER_TEMPLATE]);
      stopBoth();
    });

    it("reads by its name an object of its kind alone: a view of the other kind, of a Machine, of a control plane or of a Cluster of the same name in the namespace reads nothing that the object names, and the view of the object nothing of theirs", async () => {
      // The object, a Machine and the Cluster of the namespace have one name, and no object of the other kind has it; the
      // Machine names another Cluster.
      const machine = structuredClone(ofKind<KubeObject>(SET, "Machine")[0]) as KubeObject & {
        spec: { clusterName: string };
      };

      machine.metadata.name = STATE;
      machine.spec.clusterName = "another-cluster";
      serveObjects([...SET, objectNaming({}, STATE), machine]);

      const readBy = async (kinds: ViewKinds) => {
        const read = new ClusterNamespaceRead(STATE, STATE, kinds);
        const stop = read.start();

        await settle();

        const result = {
          clusterName: read.clusterNameOf(STATE, STATE),
          providerObjects: [...read.providerObjects().keys()],
          feeds: read.kinds().flatMap(({ feeds }) => (/^(?:deployment|set)-/.test(feeds) ? [feeds] : [])),
        };

        stop();
        return result;
      };

      expect(await readBy(viewKinds)).toEqual({
        clusterName: STATE,
        providerObjects: [DEV_TEMPLATE],
        feeds: [FEEDS.Cluster, FEEDS.MachineSet, FEEDS.MachineDeployment, "deployment-templates"].filter(
          (feeds) => feeds !== "rows",
        ),
      });
      expect(await readBy(otherKinds)).toMatchObject({ clusterName: undefined, providerObjects: [] });
      expect(await readBy(MACHINE_VIEW_KINDS)).toEqual({
        clusterName: "another-cluster",
        providerObjects: ["infrastructure.cluster.x-k8s.io/DevMachine"],
        feeds: [],
      });
      for (const kinds of [KUBEADM_CONTROL_PLANE_VIEW_KINDS, CLUSTER_VIEW_KINDS, TREE_VIEW_KINDS]) {
        expect(await readBy(kinds)).toEqual({ clusterName: "another-cluster", providerObjects: [], feeds: [] });
      }
    });

    it("leaves one read running when the effect runs twice, and ends every subscription when the view closes", async () => {
      serveObjects(SET);

      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);

      read.start()();

      const stop = read.start();

      await settle();

      expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
      for (const [kind, store] of byKind(read)) {
        const loads = store.loadAll.mock.calls.filter(([opts]) => !(opts.reqInit.signal as AbortSignal).aborted);
        const subscriptions = store.subscribe.mock.calls.filter(
          ([opts]) => !(opts.abortController as AbortController).signal.aborted,
        );

        expect(loads, kind).toHaveLength(1);
        expect(subscriptions, kind).toHaveLength(1);
      }
      stop();
      for (const [kind, store] of byKind(read)) {
        const open = store.subscribe.mock.calls.filter(
          ([opts]) => !(opts.abortController as AbortController).signal.aborted,
        );

        expect(open, kind).toEqual([]);
      }
    });

    it("ends the row of an object that is deleted, in a namespace that stays read, and stops and forgets the stores of the templates that it named", async () => {
      serveObjects([...setWith(objectNaming({ bootstrap: { configRef: OTHER_REFERENCE } })), OTHER]);

      const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
      const stop = read.start();

      await settle();

      const before = byKind(read);
      const objects = before.get(KIND) as unknown as { items: { replace(items: unknown[]): void } };
      const named = [before.get("DevMachineTemplate") as OwnStore, before.get("ExampleConfigTemplate") as OwnStore];

      // The watch of the kind takes the object of the view away.
      act(() => objects.items.replace([]));
      await settle();

      // It is not there any more, in a namespace whose objects of the kind are read: the view tells it from one not read.
      expect(itemsOf(read).items).toEqual([]);
      expect(namespaceRead(read.reads, itemsOf(read).key ?? "", STATE).state).toBe("read");
      expect(read.clusterNameOf(STATE, OBJECT_NAME)).toBeUndefined();
      // Nothing names a kind of a provider for it now: their stores stop, and the view forgets them.
      expect([...read.providerObjects().keys()]).toEqual([]);
      expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
      for (const store of named) {
        expect(read.stores).not.toContain(store);
        expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, store.api.kind).toBe(true);
      }
      // The models keep reading the namespace, each under the subscription that it had.
      for (const [kind, store] of byKind(read)) {
        expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
        expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(false);
      }
      stop();
    });

    it("folds a refusal of the infrastructure templates into the reads of the view alone, with the kind that says what the view takes from it, and keeps the object", async () => {
      const message = `devmachinetemplates.infrastructure.cluster.x-k8s.io is forbidden in "${STATE}"`;
      const refused = new Error("Failed to load /apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinetemplates", {
        cause: { kind: "Status", code: 403, message },
      });
      const page = sourceOf([], { filter: ["default"], loaded: ["default"] });
      const reads = page.reads;
      const unpublish = publishPageSource(page);

      serveObjects(SET, { DevMachineTemplate: [refused] });

      try {
        const read = new ClusterNamespaceRead(STATE, OBJECT_NAME, viewKinds);
        const stop = read.start();

        await settle();

        const templates = read.kinds().find((kind) => kind.kind === "DevMachineTemplate");

        expect(templates).toMatchObject({
          noun: "DevMachineTemplate objects",
          feeds: "deployment-templates",
          group: "infrastructure.cluster.x-k8s.io",
          resource: "devmachinetemplates",
        });
        expect(read.reads.kinds[templates?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
        // The object and its Cluster are read all the same, and the reads of the page are as they were.
        expect(read.clusterNameOf(STATE, OBJECT_NAME)).toBe(STATE);
        expect(page.reads).toBe(reads);
        stop();
      } finally {
        unpublish();
      }
    });
  },
);

// The cases of SPEC-0013, "Tests", "Unit" (P13): the details of a MachineHealthCheck outside the namespaces of the
// filter, and its panel, read the MachineHealthChecks, the Clusters and the Machines of its namespace through stores of
// their own, as a view of one Cluster does (SPEC-0004, P31), hold the read of the providers, and read nothing else:
// they follow no reference, not even that of the template of the remediation requests, and ask for no definition.
describe("the read of one MachineHealthCheck outside the namespaces of the filter (SPEC-0013, P13)", () => {
  const STATE = "freelens-capi-health-check-states";
  const SET = fixtureSet("health-check-states");
  // A check that names a template of the remediation requests of another tool.
  const CHECK = "external";
  const KINDS = ["Cluster", "Machine", "MachineHealthCheck"];
  const names = (items: readonly { readonly metadata: { readonly name: string } }[]) =>
    items.map((item) => item.metadata.name).sort();

  // The host of a cluster that serves every kind that a view of the extension reads, with the definitions, so that a
  // store that the read of the view does not build is one that it chose not to build.
  function serveChecks(objects: readonly KubeObject[], failures: Partial<Record<string, unknown[]>> = {}) {
    const items = hostObjects(objects);
    const stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      TENANT_CONTROL_PLANES,
    ]);

    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: STATE, error })),
      });
    }
    return stores;
  }

  it("reads the checks, the Clusters and the Machines in the namespace of the check alone, each through a store of its own, never registered, and nothing else, with no definition asked for", async () => {
    const stores = serveChecks([...SET, ...fixtureSet("healthy")]);
    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(STATE, CHECK, MACHINE_HEALTH_CHECK_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);
    const [check] = read.healthChecks().items.filter((item) => item.metadata.name === CHECK);

    expect(check.spec).toMatchObject({ remediation: { templateRef: { kind: "ExampleRemediationTemplate" } } });
    expect([...kinds.keys()].sort()).toEqual(KINDS);
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual(KINDS);
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
    expect(kinds.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
    expect(definitionsAsked).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
    // Each loaded on the namespace of the check alone, then subscribed, under a controller of its own.
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[STATE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.subscribe.mock.calls[0][0].abortController.signal, kind).toBe(
        store.loadAll.mock.calls[0][0].reqInit.signal,
      );
    }
    expect(read.reads.filter?.namespaces).toEqual([STATE]);
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const [name, api] of Object.entries(APIS)) {
      expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
      expect(stores[name as keyof typeof stores]?.loadAll, name).not.toHaveBeenCalled();
    }
    stop();
  });

  it("gives its check with the Cluster that it names and the context of its model, each kind with what it feeds", async () => {
    serveChecks(SET);

    const read = new ClusterNamespaceRead(STATE, CHECK, MACHINE_HEALTH_CHECK_VIEW_KINDS);
    const stop = read.start();

    await settle();

    // The Cluster, found from `spec.clusterName` of the check, and of a check alone: a Machine has no part in it.
    expect(read.clusterNameOf(STATE, CHECK)).toBe(STATE);
    expect(read.clusterNameOf(STATE, ofKind(SET, "Machine")[0].metadata.name)).toBeUndefined();
    expect(read.clusterNameOf(NAMESPACE, CHECK)).toBeUndefined();
    expect(names(read.healthChecks().items)).toEqual(names(ofKind(SET, "MachineHealthCheck")));
    expect(names(read.machines().items)).toEqual(names(ofKind(SET, "Machine")));
    expect([...read.providerObjects().keys()]).toEqual([]);

    const context = read.objects();
    const NOT_SERVED = { key: undefined, items: [] };

    expect(names(context.clusters?.items ?? [])).toEqual([STATE]);
    expect(names(context.healthChecks.items)).toEqual(names(ofKind(SET, "MachineHealthCheck")));
    for (const kind of ["machineSets", "machineDeployments", "machinePools", "clusterClasses"] as const) {
      expect(context[kind], kind).toEqual(NOT_SERVED);
    }
    expect([...context.controlPlanes.keys()]).toEqual([]);
    expect(context.tree).toBeUndefined();
    // The read of the providers, which `start` holds as every view does (SPEC-0006, P20).
    expect(context.providers?.sources.map((source) => source.kind)).toEqual(["Deployment", "CoreProvider"]);

    // The model of the check takes its Cluster and its Machines from it, with nothing pending.
    const [check] = read.healthChecks().items.filter((item) => item.metadata.name === CHECK);
    const row = healthCheckRowOf(read.index(), check, CAPTURE, new StatusMemo());

    expect(row.cluster).toMatchObject({ object: { metadata: { name: STATE, namespace: STATE } } });
    expect(row.pending).toBe(false);
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      Cluster: "check-clusters",
      Machine: "check-machines",
      MachineHealthCheck: "rows",
    });
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("reads neither the control plane, nor the tenant, nor the infrastructure cluster of the Cluster that the check names, with the Kamaji extension enabled", async () => {
    // The check of the view has the name of that Cluster too, as a check of a control plane may: the view is still of
    // the check alone.
    serveChecks(
      SET.map((object) =>
        object.kind === "Cluster"
          ? {
              ...object,
              spec: {
                ...object.spec,
                controlPlaneRef: { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KamajiControlPlane", name: STATE },
              },
            }
          : object.metadata.name === CHECK
            ? { ...object, metadata: { ...object.metadata, name: STATE } }
            : object,
      ),
    );
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = new ClusterNamespaceRead(STATE, STATE, MACHINE_HEALTH_CHECK_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    expect(read.clusterNameOf(STATE, STATE)).toBe(STATE);
    expect([...byKind(read).keys()].sort()).toEqual(KINDS);
    expect(read.objects().tenants).toBeUndefined();
    expect(definitionsAsked).not.toHaveBeenCalled();
    stop();
  });

  it("leaves one read running when the effect runs twice, and ends every subscription when the view closes", async () => {
    serveChecks(SET);

    const read = new ClusterNamespaceRead(STATE, CHECK, MACHINE_HEALTH_CHECK_VIEW_KINDS);

    read.start()();

    const stop = read.start();

    await settle();

    const open = (store: OwnStore) =>
      store.subscribe.mock.calls.filter(([opts]) => !(opts.abortController as AbortController).signal.aborted);

    expect([...byKind(read).keys()].sort()).toEqual(KINDS);
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toHaveLength(1);
    stop();
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toEqual([]);
  });

  it("ends the row of a check that is deleted, in a namespace that stays read, and keeps reading its three kinds", async () => {
    serveChecks(SET);

    const read = new ClusterNamespaceRead(STATE, CHECK, MACHINE_HEALTH_CHECK_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const checks = byKind(read).get("MachineHealthCheck") as unknown as { items: { replace(items: unknown[]): void } };

    act(() => checks.items.replace([]));
    await settle();

    expect(read.healthChecks().items).toEqual([]);
    expect(namespaceRead(read.reads, read.healthChecks().key ?? "", STATE).state).toBe("read");
    expect(read.clusterNameOf(STATE, CHECK)).toBeUndefined();
    for (const [kind, store] of byKind(read)) {
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(false);
    }
    stop();
  });

  it("folds a refusal of the Machines into the reads of the view alone, with the kind that says what the view takes from it, and keeps the check", async () => {
    const message = `machines.cluster.x-k8s.io is forbidden in "${STATE}"`;
    const refused = new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/machines", {
      cause: { kind: "Status", code: 403, message },
    });

    serveChecks(SET, { Machine: [refused] });

    const read = new ClusterNamespaceRead(STATE, CHECK, MACHINE_HEALTH_CHECK_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const machines = read.kinds().find((kind) => kind.kind === "Machine");

    expect(machines).toMatchObject({ feeds: "check-machines", resource: "machines" });
    expect(read.reads.kinds[machines?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
    expect(read.clusterNameOf(STATE, CHECK)).toBe(STATE);
    expect(names(read.healthChecks().items)).toContain(CHECK);
    stop();
  });
});

// The cases of SPEC-0013, P13, for the MachineDrainRules: a view of one of them reads the rules, the Clusters and the
// Machines of its namespace, and one of one Machine the rules too; a view of a Cluster, and its tree, no rule.
describe("the read of one MachineDrainRule outside the namespaces of the filter (SPEC-0013, P13)", () => {
  const STATE = "freelens-capi-health-check-states";
  const SET = fixtureSet("health-check-states");
  const RULE = "30-wait-jobs";
  const KINDS = ["Cluster", "Machine", "MachineDrainRule"];
  const names = (items: readonly { readonly metadata?: { readonly name?: string } }[] = []) =>
    items.map((item) => item.metadata?.name ?? "").sort();

  function serveRules(objects: readonly KubeObject[], failures: Partial<Record<string, unknown[]>> = {}) {
    const items = hostObjects(objects);
    const stores = serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);

    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: STATE, error })),
      });
    }
    return stores;
  }

  it("reads the rules, the Clusters and the Machines in the namespace of the rule alone, each through a store of its own with what it feeds, and nothing else, also with the name of a Cluster of the namespace", async () => {
    // A rule of the name of the Cluster of its namespace: the view is still of the rule, and follows no reference.
    const stores = serveRules([
      ...SET.map((object) =>
        object.kind === "MachineDrainRule" && object.metadata.name === RULE
          ? { ...object, metadata: { ...object.metadata, name: STATE } }
          : object,
      ),
      ...fixtureSet("healthy"),
    ]);
    const built = host.builtStores.length;
    const read = new ClusterNamespaceRead(STATE, STATE, MACHINE_DRAIN_RULE_VIEW_KINDS);
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual(KINDS);
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual(KINDS);
    expect(kinds.get("MachineDrainRule")).toBeInstanceOf(MachineDrainRuleStore);
    expect(definitionsAsked).not.toHaveBeenCalled();
    expect(host.crdGet).not.toHaveBeenCalled();
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[STATE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
    }
    for (const name of Object.keys(APIS)) {
      expect(stores[name as keyof typeof stores]?.loadAll, name).not.toHaveBeenCalled();
    }
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      Cluster: "rule-clusters",
      Machine: "rule-machines",
      MachineDrainRule: "rows",
    });
    // A rule names no Cluster, and the names of the view are those of the rules alone: a Machine has no part in it.
    expect(read.clusterNameOf(STATE, STATE)).toBeUndefined();
    expect(read.clusterNameOf(STATE, ofKind<KubeObject>(SET, "Machine")[0].metadata.name)).toBeUndefined();
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect(read.objects().tenants).toBeUndefined();
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("gives the rules of the namespace with the Clusters and the Machines, by which the view tells the Machines of its rule", async () => {
    serveRules(SET);

    const read = new ClusterNamespaceRead(STATE, RULE, MACHINE_DRAIN_RULE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const context = read.objects();
    const [rule] = read.drainRules().items.filter((item) => nameOf(item) === RULE);

    expect(names(read.drainRules().items)).toEqual(names(ofKind(SET, "MachineDrainRule")));
    expect(names(context.drainRules?.items)).toEqual(names(ofKind(SET, "MachineDrainRule")));
    expect(names(context.clusters?.items)).toEqual([STATE]);
    expect(names(context.machines.items)).toEqual(names(ofKind(SET, "Machine")));
    expect(context.healthChecks).toEqual({ key: undefined, items: [] });
    expect(machinesOfDrainRule(read.index(), rule)).toMatchObject({ state: "read", clusters: [STATE] });
    stop();
  });

  it("gives the rules to a view of one Machine too, and none to a view of a Cluster, to its tree and to a view of a health check, which build no store of them", async () => {
    const [machine] = ofKind<KubeObject>(SET, "Machine");

    for (const [viewKinds, name, rules] of [
      [MACHINE_VIEW_KINDS, machine.metadata.name, names(ofKind(SET, "MachineDrainRule"))],
      [CLUSTER_VIEW_KINDS, STATE, undefined],
      [TREE_VIEW_KINDS, STATE, undefined],
      [MACHINE_HEALTH_CHECK_VIEW_KINDS, "external", undefined],
    ] as const) {
      serveRules(SET);

      const read = new ClusterNamespaceRead(STATE, name, viewKinds);
      const stop = read.start();

      await settle();

      const { drainRules } = read.objects();

      expect(drainRules === undefined ? undefined : names(drainRules.items), viewKinds.references).toEqual(rules);
      expect(byKind(read).has("MachineDrainRule"), viewKinds.references).toBe(rules !== undefined);
      stop();
      host.reset();
    }
  });

  it("folds a refusal of the Clusters into the reads of the view, with what they feed, and keeps the rule", async () => {
    const message = `clusters.cluster.x-k8s.io is forbidden in "${STATE}"`;

    serveRules(SET, {
      Cluster: [
        new Error("Failed to load /apis/cluster.x-k8s.io/v1beta2/clusters", {
          cause: { kind: "Status", code: 403, message },
        }),
      ],
    });

    const read = new ClusterNamespaceRead(STATE, RULE, MACHINE_DRAIN_RULE_VIEW_KINDS);
    const stop = read.start();

    await settle();

    const clusters = read.kinds().find((kind) => kind.kind === "Cluster");
    const [rule] = read.drainRules().items.filter((item) => nameOf(item) === RULE);

    expect(clusters).toMatchObject({ feeds: "rule-clusters", resource: "clusters" });
    expect(read.reads.kinds[clusters?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
    expect(machinesOfDrainRule(read.index(), rule)).toEqual({ state: "unread", kind: "clusters" });
    stop();
  });
});

describe("the read of one KubeadmControlPlane outside the namespaces of the filter (SPEC-0011, P15)", () => {
  const CONTROL_PLANE_GROUP = "controlplane.cluster.x-k8s.io";
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
  const KUBEADM_ID = `${CONTROL_PLANE_GROUP}/KubeadmControlPlane`;
  const DEV_TEMPLATE = `${INFRASTRUCTURE}/DevMachineTemplate`;
  // The models of the view: its rows, the Clusters among which it finds the one that names it (P2), and what the model
  // of a control plane takes (SPEC-0003, "What it takes and returns").
  const MODEL_KINDS = ["Cluster", "KubeadmControlPlane", "Machine", "MachineHealthCheck"];
  const SET = fixtureSet("healthy");
  const [CONTROL_PLANE] = ofKind<KubeObject>(SET, "KubeadmControlPlane");
  const CONTROL_PLANE_NAME = CONTROL_PLANE.metadata.name;
  const [CLUSTER] = ofKind<KubeObject>(SET, "Cluster");

  // The API and the definition of a kind that the read leaves alone, with the labels of the contract, so that the kind
  // resolves and has an API: the templates of the kubeadm providers, and a template of infrastructure machines that
  // another control plane names, a kind made for the tests.
  const served = (group: string, kind: string) => {
    const plural = `${kind.toLowerCase()}s`;

    return {
      api: { ...OTHER_BOOTSTRAP_API, kind, apiBase: `/apis/${group}/v1beta2/${plural}` },
      apiVersion: `${group}/v1beta2`,
      definition: definition(`${plural}.${group}`, group, kind, { "cluster.x-k8s.io/v1beta2": "v1beta2" }),
    };
  };
  const CONFIG_TEMPLATES = served("bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate");
  const CONTROL_PLANE_TEMPLATES = served(CONTROL_PLANE_GROUP, "KubeadmControlPlaneTemplate");
  const OTHER_TEMPLATES = served(INFRASTRUCTURE, "ExampleMachineTemplate");

  // The control plane of the set, with this reference to the template of its infrastructure machines, and this name.
  function controlPlaneNaming(infrastructureRef: Record<string, string>, name = CONTROL_PLANE_NAME): KubeObject {
    const copy = structuredClone(CONTROL_PLANE) as KubeObject & {
      spec: { machineTemplate: { spec: { infrastructureRef: Record<string, string> } } };
    };

    copy.metadata.name = name;
    copy.spec.machineTemplate.spec.infrastructureRef = infrastructureRef;
    return copy;
  }

  const setWith = (controlPlane: KubeObject) =>
    SET.map((object) => (object.kind === "KubeadmControlPlane" ? controlPlane : object));
  const names = (items: readonly { readonly metadata: { readonly name: string } }[]) =>
    items.map((item) => item.metadata.name).sort();

  // The host of a cluster that serves every kind that a view of the extension reads, the kinds of the tree, the
  // templates of the kubeadm providers and the TenantControlPlanes among them, with their definitions, so that a store
  // that the read of one KubeadmControlPlane does not build is one that it chose not to build.
  function serveControlPlane(objects: readonly KubeObject[], failures: Partial<Record<string, unknown[]>> = {}) {
    const items = hostObjects(objects);
    const stores = serve(undefined, [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      CONFIG_TEMPLATES.definition,
      CONTROL_PLANE_TEMPLATES.definition,
      OTHER_TEMPLATES.definition,
      TENANT_CONTROL_PLANES,
    ]);
    const tenants = { loadAll: vi.fn(), subscribe: vi.fn(), api: TENANT_API };
    const added = [...Object.values(TREE_APIS), CONTROL_PLANE_TEMPLATES.api, OTHER_TEMPLATES.api];

    for (const api of added) host.registerApi(api);
    host.registerApi(TENANT_API, tenants);
    for (const api of [...Object.values(APIS), ...added, TENANT_API]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: NAMESPACE, error })),
      });
    }
    return { stores, tenants };
  }

  const readOf = (name = CONTROL_PLANE_NAME) =>
    new ClusterNamespaceRead(NAMESPACE, name, KUBEADM_CONTROL_PLANE_VIEW_KINDS);

  // The row that the view shows, as the details find it among those of the index.
  function rowOf(read: ClusterNamespaceRead, name = CONTROL_PLANE_NAME) {
    const listed = listedControlPlanesOf(read.index()).find((each) => each.object.metadata?.name === name);

    if (listed === undefined) throw new Error(`No row of ${name}`);
    return controlPlaneRowOf(read.index(), listed, CAPTURE, new StatusMemo());
  }

  it("reads the KubeadmControlPlanes, the Clusters, the Machines, the health checks and the infrastructure template that its object names in the namespace of that object alone, each through a store of its own, never registered, and nothing else", async () => {
    // A second control plane of the namespace names a kind of template that the one of the view does not. It is the
    // first of its store, so that the object of the view is the one of its name and not the first.
    const stranger = controlPlaneNaming(
      { apiGroup: INFRASTRUCTURE, kind: "ExampleMachineTemplate", name: "example" },
      "names-another-template",
    );
    const { stores, tenants } = serveControlPlane([stranger, ...SET]);

    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const built = host.builtStores.length;
    const read = readOf();
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    // No KubeadmConfig, no template of the kubeadm providers, no MachineSet, MachineDeployment or MachinePool, no
    // ClusterClass, no infrastructure cluster and no TenantControlPlane, though the cluster serves them all.
    expect([...kinds.keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual([...kinds.keys()].sort());
    expect(tenants.loadAll).not.toHaveBeenCalled();
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("KubeadmControlPlane")).toBeInstanceOf(KubeadmControlPlaneStore);
    expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
    expect(kinds.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
    // The template is read at the version of its contract, through its definition, the only one that the read asks for:
    // never that of the KubeadmControlPlanes, which the extension reads at the version of its model.
    expect(kinds.get("DevMachineTemplate")).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("DevMachineTemplate")?.api).toBe(TREE_APIS.devMachineTemplates);
    expect([...new Set(definitionsAsked.mock.calls.map(([group, kind]) => `${group}/${kind}`))]).toEqual([
      DEV_TEMPLATE,
    ]);
    expect(host.crdGet).not.toHaveBeenCalled();
    // Each loaded on the namespace of the object alone, then subscribed, under a controller of its own.
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[NAMESPACE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.loadAll.mock.invocationCallOrder[0]).toBeLessThan(store.subscribe.mock.invocationCallOrder[0]);
    }
    expect(read.reads.filter?.namespaces).toEqual([NAMESPACE]);
    // Never registered: the store that the host returns for each API stays its own, and no store of the host loads.
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const [name, api] of Object.entries(APIS)) {
      expect(Renderer.K8sApi.apiManager.getStore(api), name).toBe(stores[name as keyof typeof stores]);
      expect(stores[name as keyof typeof stores]?.loadAll, name).not.toHaveBeenCalled();
    }
    stop();
  });

  it("gives its control plane as the page does, with the Cluster that names it, the context of its model and its template apart from it, each kind with what it feeds", async () => {
    serveControlPlane(SET);

    const read = readOf();

    // Before the read starts, its kind is there already with no key, as on the page.
    expect(read.controlPlanes().get(KUBEADM_ID)).toMatchObject({ key: undefined, items: [] });

    const stop = read.start();

    await settle();

    const controlPlanes = read.controlPlanes();

    expect([...controlPlanes.keys()]).toEqual([KUBEADM_ID]);
    expect(controlPlanes.get(KUBEADM_ID)).toMatchObject({
      key: storeKey(byKind(read).get("KubeadmControlPlane") as never),
      resolution: {
        state: "resolved",
        apiVersion: `${CONTROL_PLANE_GROUP}/v1beta2`,
        plural: "kubeadmcontrolplanes",
        contract: "v1beta2",
        provider: "control-plane-kubeadm",
      },
    });

    // The template, apart from the context of the model, with its resolution.
    const templates = read.providerObjects();

    expect([...templates.keys()]).toEqual([DEV_TEMPLATE]);
    expect(templates.get(DEV_TEMPLATE)).toMatchObject({
      key: storeKey(byKind(read).get("DevMachineTemplate") as never),
      resolution: { state: "resolved", apiVersion: `${INFRASTRUCTURE}/v1beta2`, plural: "devmachinetemplates" },
    });
    expect(templates.get(DEV_TEMPLATE)?.items.map((item) => item.metadata?.name)).toContain(`${NAME}-rclml`);

    // The context that the page of the control planes gives: what no rule of the model reads is not served.
    const context = read.objects();
    const NOT_SERVED = { key: undefined, items: [] };

    expect(context.controlPlanes).toEqual(controlPlanes);
    expect(context.clusters?.items.map((cluster) => cluster.metadata.name)).toEqual([NAME]);
    expect(names(context.machines.items)).toEqual(names(ofKind(SET, "Machine")));
    expect(names(context.healthChecks.items)).toEqual(names(ofKind(SET, "MachineHealthCheck")));
    for (const absent of ["machineSets", "machineDeployments", "machinePools", "clusterClasses"] as const) {
      expect(context[absent], absent).toEqual(NOT_SERVED);
    }
    expect([...(context.infrastructures ?? new Map()).keys()]).toEqual([]);
    expect(context.tree).toBeUndefined();
    expect(context.tenants).toBeUndefined();

    // What each kind feeds this view, as the page of the control planes names it, its rows as those of every such view.
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      Cluster: "control-plane-clusters",
      KubeadmControlPlane: "rows",
      Machine: "machines",
      MachineHealthCheck: "health-checks",
      DevMachineTemplate: "control-plane-templates",
    });
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it.each([
    "healthy",
    "machine-states",
    "control-plane-remediating",
    "no-status",
    "deleting",
    "without-topology",
    "health-check-states",
    "bootstrap-content",
  ])(
    "gives the row of the control plane of %s its Cluster, the Machines that it controls and its health checks, with nothing pending",
    async (state) => {
      const set = fixtureSet(state);
      const namespace = `freelens-capi-${state}`;
      const [controlPlane] = ofKind<KubeObject>(set, "KubeadmControlPlane");
      const { name } = controlPlane.metadata;
      const members = ofKind<KubeObject & { metadata: { ownerReferences?: { kind: string; name: string }[] } }>(
        set,
        "Machine",
      ).filter((machine) =>
        machine.metadata.ownerReferences?.some((owner) => owner.kind === "KubeadmControlPlane" && owner.name === name),
      );

      serveControlPlane(set);

      const read = new ClusterNamespaceRead(namespace, name, KUBEADM_CONTROL_PLANE_VIEW_KINDS);
      const stop = read.start();

      await settle();

      const index = read.index();
      const row = rowOf(read, name);

      expect(listedControlPlanesOf(index).map(({ id, object }) => [id, object.metadata?.name])).toEqual([
        [KUBEADM_ID, name],
      ]);
      expect(row.cluster).toMatchObject({ state: "named", object: { metadata: { name: namespace, namespace } } });
      expect(row.inputs).toMatchObject({ cluster: "given", machines: "given", healthChecks: "given" });
      expect(names(read.objects().healthChecks.items)).toEqual(names(ofKind(set, "MachineHealthCheck")));
      expect(row.pending).toBe(false);
      // The control plane with no status has made no Machine yet.
      expect(members.length > 0).toBe(state !== "no-status");
      expect(
        (index.machinesByController.get(`${namespace}/${KUBEADM_ID}/${name}`) ?? [])
          .map((machine) => machine.metadata?.name)
          .sort(),
      ).toEqual(names(members));
      stop();
    },
  );

  it("has no Cluster of its own: a Cluster with the name of the control plane, which names an infrastructure cluster and a KamajiControlPlane, gives it no store and no definition to ask for", async () => {
    const [ofKamaji] = ofKind<KubeObject>(fixtureSet("kamaji-healthy"), "Cluster");
    const homonym = {
      ...ofKamaji,
      metadata: { ...ofKamaji.metadata, name: CONTROL_PLANE_NAME, namespace: NAMESPACE },
    } as KubeObject;
    const { tenants } = serveControlPlane([homonym, ...SET]);

    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = readOf();
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    expect(homonym.spec).toMatchObject({
      controlPlaneRef: { kind: "KamajiControlPlane" },
      infrastructureRef: { kind: "DevCluster" },
    });
    expect(names(read.clusters().items)).toEqual([NAME, CONTROL_PLANE_NAME].sort());
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
    expect([...new Set(definitionsAsked.mock.calls.map(([group, kind]) => `${group}/${kind}`))]).toEqual([
      DEV_TEMPLATE,
    ]);
    expect([...read.objects().controlPlanes.keys()]).toEqual([KUBEADM_ID]);
    expect([...(read.objects().infrastructures ?? new Map()).keys()]).toEqual([]);
    expect(read.objects().tenants).toBeUndefined();
    expect(tenants.loadAll).not.toHaveBeenCalled();
    // The Cluster of the control plane is the one whose reference names it (P2).
    expect(rowOf(read).cluster).toMatchObject({ state: "named", object: { metadata: { name: NAME } }, others: [] });
    stop();
  });

  it.each([
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"],
    [CONTROL_PLANE_GROUP, "KubeadmControlPlaneTemplate"],
  ])(
    "builds no store and asks for no definition of a template that is of Cluster API, %s %s, whatever the reference names (P13, Safety)",
    async (apiGroup, kind) => {
      serveControlPlane(setWith(controlPlaneNaming({ apiGroup, kind, name: "quick-start-control-plane" })));

      const read = readOf();
      const definitionsAsked = vi.spyOn(read.definitions, "readOf");
      const stop = read.start();

      await settle();

      expect(rowOf(read).object.metadata?.name).toBe(CONTROL_PLANE_NAME);
      expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
      expect([...read.providerObjects().keys()]).toEqual([]);
      expect(definitionsAsked).not.toHaveBeenCalled();
      stop();
    },
  );

  it("lists a KubeadmControlPlane that no Cluster names, its Cluster the text of its label (P1, P2)", async () => {
    const elsewhere = {
      ...CLUSTER,
      spec: {
        ...CLUSTER.spec,
        controlPlaneRef: { apiGroup: CONTROL_PLANE_GROUP, kind: "KubeadmControlPlane", name: "another" },
      },
    } as KubeObject;

    serveControlPlane(SET.map((object) => (object.kind === "Cluster" ? elsewhere : object)));

    const read = readOf();
    const stop = read.start();

    await settle();

    expect(rowOf(read).cluster).toEqual({ state: "unnamed", label: NAME });
    expect([...read.providerObjects().keys()]).toEqual([DEV_TEMPLATE]);
    stop();
  });

  it("holds the read of the providers while it runs, and lets it go at its end (SPEC-0006, P20)", async () => {
    serveControlPlane(SET);
    expect(heldProvidersRead()).toBeUndefined();

    const read = readOf();
    const stop = read.start();

    await settle();

    expect(heldProvidersRead()).toBeDefined();
    expect(read.objects().providers?.sources.map((source) => source.kind)).toEqual(["Deployment", "CoreProvider"]);
    stop();
    await settle();
    expect(heldProvidersRead()).toBeUndefined();
  });

  it("leaves one read of the control plane running when the effect runs twice, and ends every subscription when the view closes", async () => {
    serveControlPlane(SET);

    const read = readOf();

    read.start()();

    const stop = read.start();
    const open = (store: OwnStore) =>
      store.subscribe.mock.calls.filter(([opts]) => !(opts.abortController as AbortController).signal.aborted);

    await settle();

    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS, "DevMachineTemplate"].sort());
    for (const [kind, store] of byKind(read)) {
      const loads = store.loadAll.mock.calls.filter(([opts]) => !(opts.reqInit.signal as AbortSignal).aborted);

      expect(loads, kind).toHaveLength(1);
      expect(open(store), kind).toHaveLength(1);
    }
    stop();
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toEqual([]);
  });

  it("ends the row of a KubeadmControlPlane that is deleted, in a namespace that stays read, and stops and forgets the store of the template that it named", async () => {
    serveControlPlane(SET);

    const read = readOf();
    const stop = read.start();

    await settle();

    const before = byKind(read);
    const controlPlanes = before.get("KubeadmControlPlane") as unknown as {
      items: { replace(items: unknown[]): void };
    };
    const template = before.get("DevMachineTemplate") as OwnStore;

    // The watch of the KubeadmControlPlanes takes that of the view away.
    act(() => runInAction(() => controlPlanes.items.replace([])));
    await settle();

    // It is not there any more, in a namespace whose control planes are read: the view tells it from one not read.
    expect(listedControlPlanesOf(read.index())).toEqual([]);
    expect(namespaceRead(read.reads, read.controlPlanes().get(KUBEADM_ID)?.key ?? "", NAMESPACE).state).toBe("read");
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect([...byKind(read).keys()].sort()).toEqual([...MODEL_KINDS].sort());
    expect(read.stores).not.toContain(template);
    expect(template.subscribe.mock.calls[0][0].abortController.signal.aborted).toBe(true);
    // The models keep reading the namespace, each under the subscription that it had.
    for (const [kind, store] of byKind(read)) {
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(false);
    }
    stop();
  });

  it.each([
    ["KubeadmControlPlane", "KubeadmControlPlanes", "rows", CONTROL_PLANE_GROUP, "kubeadmcontrolplanes"],
    ["Cluster", "Clusters", "control-plane-clusters", "cluster.x-k8s.io", "clusters"],
    ["Machine", "Machines", "machines", "cluster.x-k8s.io", "machines"],
    [
      "DevMachineTemplate",
      "DevMachineTemplate objects",
      "control-plane-templates",
      INFRASTRUCTURE,
      "devmachinetemplates",
    ],
  ])(
    "folds a refusal of the objects of the kind %s into the reads of the view alone, with the kind that says what the view takes from it",
    async (kind, noun, feeds, group, resource) => {
      const message = `${resource}.${group} is forbidden in "${NAMESPACE}"`;
      const refused = new Error(`Failed to load ${resource}`, { cause: { kind: "Status", code: 403, message } });
      const page = sourceOf([], { filter: ["default"], loaded: ["default"] });
      const reads = page.reads;
      const unpublish = publishPageSource(page);

      serveControlPlane(SET, { [kind]: [refused] });

      try {
        const read = readOf();
        const stop = read.start();

        await settle();

        const descriptor = read.kinds().find((each) => each.kind === kind);

        expect(descriptor).toMatchObject({ noun, feeds, group, resource });
        expect(read.reads.kinds[descriptor?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
        // No other kind of the view is held back, and the reads of the page are as they were.
        for (const other of read.kinds().filter((each) => each.kind !== kind)) {
          expect(read.reads.kinds[other.key]?.loadHold, other.kind).toBeUndefined();
        }
        expect(page.reads).toBe(reads);
        if (kind === "KubeadmControlPlane") {
          expect(listedControlPlanesOf(read.index())).toEqual([]);
          expect(read.controlPlanes().get(KUBEADM_ID)?.key).toBe(descriptor?.key);
        } else {
          const row = rowOf(read);

          expect(row.cluster.state === "named").toBe(kind !== "Cluster");
          expect(row.inputs.machines === "given").toBe(kind !== "Machine");
        }
        stop();
      } finally {
        unpublish();
      }
    },
  );

  it.each([
    ["Cluster", NAME, CLUSTER_VIEW_KINDS],
    ["MachineDeployment", `${NAME}-md-0-m9x7h`, MACHINE_DEPLOYMENT_VIEW_KINDS],
    ["MachineSet", `${NAME}-md-0-m9x7h-m5gtb`, MACHINE_SET_VIEW_KINDS],
    ["ClusterClass", "quick-start", CLUSTER_CLASS_VIEW_KINDS],
  ])("gives no control plane of its own for a view of one %s", async (_kind, name, viewKinds) => {
    serveControlPlane(SET);

    const read = new ClusterNamespaceRead(NAMESPACE, name, viewKinds);
    const stop = read.start();

    await settle();

    expect(read.firstLoadsEnded()).toBe(true);
    expect([...read.controlPlanes().keys()]).toEqual([]);
    expect(read.kinds().map((kind) => kind.feeds)).not.toContain("control-plane-templates");
    stop();
  });

  it("is the read of a KubeadmControlPlane alone: every other kind has the kinds of a control plane of another provider, its own among them, one of that name in another group too", () => {
    expect(controlPlaneViewKindsOf(CONTROL_PLANE_GROUP, "KubeadmControlPlane")).toBe(KUBEADM_CONTROL_PLANE_VIEW_KINDS);
    for (const [group, kind] of [
      [CONTROL_PLANE_GROUP, "KamajiControlPlane"],
      ["controlplane.dev.example", "KubeadmControlPlane"],
    ]) {
      const kinds = controlPlaneViewKindsOf(group, kind);

      expect(kinds.controlPlane).toEqual({ group, kind });
      expect(kinds.references).toBe("other-control-plane");
      expect(Object.keys(kinds.models)).toEqual(["clusters", "machines", "healthChecks"]);
    }
  });
});

// The details of a control plane of another provider read the Clusters first, and nothing more until one names it.
describe("the read of one control plane of another provider outside the namespaces of the filter (SPEC-0011, P14, P15)", () => {
  const GROUP = "controlplane.cluster.x-k8s.io";
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
  const KAMAJI = "freelens-capi-kamaji-healthy";
  const KAMAJI_ID = `${GROUP}/KamajiControlPlane`;
  const DEV_TEMPLATE = `${INFRASTRUCTURE}/DevMachineTemplate`;
  const SET = fixtureSet("kamaji-healthy");
  const [CLUSTER] = ofKind<KubeObject>(SET, "Cluster");
  const [CONTROL_PLANE] = ofKind<KubeObject>(SET, "KamajiControlPlane");
  const NAME_OF_IT = CONTROL_PLANE.metadata.name;
  const NAMED_KINDS = ["Cluster", "KamajiControlPlane", "Machine", "MachineHealthCheck"];
  // Every API that the host of a case has, those that the read leaves alone among them.
  const EVERY_API: readonly StubApi[] = [
    ...Object.values(APIS),
    ...Object.values(TREE_APIS),
    OTHER_CONTROL_PLANE_API,
    TENANT_API,
  ];

  type Items = { items: { replace(items: unknown[]): void } };

  function serveOther(
    objects: readonly KubeObject[],
    failures: Partial<Record<string, unknown[]>> = {},
    definitions: readonly HostObject[] = [
      ...DEFINITIONS,
      DEV_CLUSTERS,
      ...DEV_DEFINITIONS,
      KAMAJI_CONTROL_PLANES,
      OTHER_CONTROL_PLANE_DEFINITION,
      TENANT_CONTROL_PLANES,
    ],
  ) {
    const items = hostObjects(objects);
    const stores = serve(undefined, [...definitions]);

    for (const api of EVERY_API.slice(Object.values(APIS).length)) host.registerApi(api);
    for (const api of EVERY_API) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: KAMAJI, error })),
      });
    }
    return stores;
  }

  // The Cluster of the set, whose reference names this control plane.
  function clusterNaming(apiGroup: string, kind: string, name = NAME_OF_IT, resourceVersion = "100"): KubeObject {
    return {
      ...CLUSTER,
      metadata: { ...CLUSTER.metadata, resourceVersion },
      spec: { ...CLUSTER.spec, controlPlaneRef: { apiGroup, kind, name } },
    } as KubeObject;
  }

  const setNaming = (cluster: KubeObject) => SET.map((object) => (object.kind === "Cluster" ? cluster : object));
  // The set whose control plane has this `spec.machineTemplate`, which no fixture holds.
  const setWithTemplate = (machineTemplate: unknown) =>
    SET.map((object) =>
      object === CONTROL_PLANE
        ? ({ ...object, spec: { ...(object.spec as object), machineTemplate } } as KubeObject)
        : object,
    );
  const readOf = (kind = "KamajiControlPlane", group = GROUP, name = NAME_OF_IT) =>
    new ClusterNamespaceRead(KAMAJI, name, otherControlPlaneViewKinds(group, kind));
  const kindsBuilt = (read: ClusterNamespaceRead) => [...byKind(read).keys()];
  const asked = (read: ClusterNamespaceRead) => {
    const calls = vi.spyOn(read.definitions, "readOf");

    return () => [...new Set(calls.mock.calls.map(([group, kind]) => `${group}/${kind}`))];
  };
  // The watch of the Clusters of the view gives it this one in the place of what it had.
  const clustersBecome = (read: ClusterNamespaceRead, cluster: KubeObject) =>
    act(() =>
      runInAction(() => (byKind(read).get("Cluster") as unknown as Items).items.replace(hostObjects([cluster]))),
    );

  it("reads the Clusters, its kind through its definition, the Machines and the health checks of its namespace alone, each through a store of its own, never registered, and nothing else", async () => {
    const stores = serveOther(SET);
    const built = host.builtStores.length;
    const read = readOf();
    const definitionsAsked = asked(read);
    const stop = read.start();

    await settle();

    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual(NAMED_KINDS);
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .sort(),
    ).toEqual(NAMED_KINDS);
    expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
    expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
    expect(kinds.get("MachineHealthCheck")).toBeInstanceOf(MachineHealthCheckStore);
    expect(kinds.get("KamajiControlPlane")).toBeInstanceOf(ProviderObjectStore);
    expect(kinds.get("KamajiControlPlane")?.api).toBe(TREE_APIS.kamajiControlPlanes);
    expect(definitionsAsked()).toEqual([KAMAJI_ID]);
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[KAMAJI]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
    }
    expect(host.registerStore).not.toHaveBeenCalled();
    for (const store of Object.values(stores)) expect(store?.loadAll).not.toHaveBeenCalled();
    stop();
    for (const [kind, store] of kinds) {
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(true);
    }
  });

  it("gives its kind, its row with the Cluster that names it and the context of its model, each kind with what it feeds", async () => {
    serveOther(SET);

    const read = readOf();
    const stop = read.start();

    await settle();

    expect([...read.controlPlanes().keys()]).toEqual([KAMAJI_ID]);
    expect(read.controlPlanes().get(KAMAJI_ID)).toMatchObject({
      key: storeKey(byKind(read).get("KamajiControlPlane") as never),
      resolution: { state: "resolved", contract: "v1beta2", provider: "control-plane-kamaji" },
    });
    expect(read.objects().controlPlanes).toEqual(read.controlPlanes());
    expect([...read.providerObjects().keys()]).toEqual([]);

    const [listed] = listedControlPlanesOf(read.index());
    const row = controlPlaneRowOf(read.index(), listed, CAPTURE, new StatusMemo());

    expect(row.object.metadata?.name).toBe(NAME_OF_IT);
    expect(row.cluster).toMatchObject({ state: "named", object: { metadata: { name: CLUSTER.metadata.name } } });
    expect(row.inputs).toMatchObject({ cluster: "given", machines: "given", healthChecks: "given" });
    expect(row.pending).toBe(false);
    expect(read.kinds().map(({ kind, noun, feeds, group, resource }) => [kind, noun, feeds, group, resource])).toEqual([
      ["Cluster", "Clusters", "control-plane-clusters", "cluster.x-k8s.io", "clusters"],
      ["Machine", "Machines", "machines", "cluster.x-k8s.io", "machines"],
      ["MachineHealthCheck", "MachineHealthChecks", "health-checks", "cluster.x-k8s.io", "machinehealthchecks"],
      ["KamajiControlPlane", "KamajiControlPlane objects", "rows", GROUP, "kamajicontrolplanes"],
    ]);
    stop();
  });

  it.each([
    ["another name", clusterNaming(GROUP, "KamajiControlPlane", "another")],
    ["another kind", clusterNaming(GROUP, "KubeadmControlPlane")],
    ["another group", clusterNaming("controlplane.dev.example", "KamajiControlPlane")],
  ])("reads the Clusters alone, and asks for no definition, while they name %s", async (_, cluster) => {
    serveOther(setNaming(cluster));
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const built = host.builtStores.length;
    const read = readOf();
    const definitionsAsked = asked(read);
    const stop = read.start();

    await settle();

    expect(builtSince(built).map((store) => store.api.kind)).toEqual(["Cluster"]);
    expect(definitionsAsked()).toEqual([]);
    expect(host.crdGet).not.toHaveBeenCalled();
    expect(read.controlPlanes().size).toBe(0);
    expect(read.objects().tenants).toBeUndefined();
    expect(listedControlPlanesOf(read.index())).toEqual([]);
    expect(namespaceRead(read.reads, read.clusters().key ?? "", KAMAJI).state).toBe("read");
    stop();
  });

  it.each([
    [GROUP, "KubeadmControlPlaneTemplate"],
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfig"],
    ["cluster.x-k8s.io", "MachinePool"],
  ])(
    "reads the Clusters alone for a kind of Cluster API that one of them names, %s %s (Safety)",
    async (group, kind) => {
      serveOther(setNaming(clusterNaming(group, kind)));

      const read = readOf(kind, group);
      const definitionsAsked = asked(read);
      const stop = read.start();

      await settle();

      expect(kindsBuilt(read)).toEqual(["Cluster"]);
      expect(definitionsAsked()).toEqual([]);
      expect(read.controlPlanes().size).toBe(0);
      stop();
    },
  );

  it("reads the rest as soon as a Cluster names it, and stops and forgets all but the Clusters when it stops to", async () => {
    serveOther(setNaming(clusterNaming(GROUP, "KamajiControlPlane", "another")));
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const read = readOf();
    const stop = read.start();

    await settle();
    expect(kindsBuilt(read)).toEqual(["Cluster"]);
    // Its first loads wait for the reference that brings the others, so that the tenants come after them.
    expect(read.firstLoadsEnded()).toBe(false);

    const releaseKind = host.deferLoadsOf(TREE_APIS.kamajiControlPlanes.apiBase);

    clustersBecome(read, clusterNaming(GROUP, "KamajiControlPlane", NAME_OF_IT, "101"));
    await settle();
    // Every store that was built when the reference came was loaded, and those that it brings are not.
    expect(read.firstLoadsEnded()).toBe(false);
    expect(kindsBuilt(read).sort()).toEqual(NAMED_KINDS);
    releaseKind();
    await settle();
    expect(kindsBuilt(read).slice(0, 4).sort()).toEqual(NAMED_KINDS);
    expect(kindsBuilt(read).at(-1)).toBe("TenantControlPlane");
    expect(listedControlPlanesOf(read.index())).toHaveLength(1);

    const before = byKind(read);

    clustersBecome(read, clusterNaming(GROUP, "KamajiControlPlane", "another", "102"));
    await settle();
    expect(kindsBuilt(read)).toEqual(["Cluster"]);
    expect(listedControlPlanesOf(read.index())).toEqual([]);
    for (const [kind, store] of before) {
      expect(store.subscribe.mock.calls[0][0].abortController.signal.aborted, kind).toBe(kind !== "Cluster");
    }
    stop();
  });

  it("finds the reference of any Cluster of the namespace, whatever its own name (P2)", async () => {
    const stranger = { ...clusterNaming(GROUP, "KamajiControlPlane", "another") };

    stranger.metadata = { ...stranger.metadata, name: NAME_OF_IT };
    serveOther([stranger, { ...CLUSTER, metadata: { ...CLUSTER.metadata, name: "names-it" } } as KubeObject, ...SET]);

    const read = readOf();
    const stop = read.start();

    await settle();
    expect(kindsBuilt(read)).toContain("KamajiControlPlane");
    stop();
  });

  // No fixture holds `spec.machineTemplate` on a control plane of another provider.
  it("reads the kind of template that its control plane alone names, at the contract v1beta2, apart from the context of the model", async () => {
    const machineTemplate = {
      spec: { infrastructureRef: { apiGroup: INFRASTRUCTURE, kind: "DevMachineTemplate", name: "one" } },
    };
    const set = setWithTemplate(machineTemplate);

    serveOther([
      ...set,
      {
        ...CONTROL_PLANE,
        metadata: { ...CONTROL_PLANE.metadata, name: "another", uid: "another" },
        spec: {
          machineTemplate: {
            spec: { infrastructureRef: { apiGroup: INFRASTRUCTURE, kind: "DevMachine", name: "one" } },
          },
        },
      } as KubeObject,
    ]);

    const read = readOf();
    const definitionsAsked = asked(read);
    const stop = read.start();

    await settle();

    expect(kindsBuilt(read).sort()).toEqual([...NAMED_KINDS, "DevMachineTemplate"].sort());
    expect(definitionsAsked()).toEqual([KAMAJI_ID, DEV_TEMPLATE]);
    expect([...read.providerObjects().keys()]).toEqual([DEV_TEMPLATE]);
    expect(read.kinds().find(({ kind }) => kind === "DevMachineTemplate")?.feeds).toBe("control-plane-templates");
    expect([...read.objects().controlPlanes.keys()]).toEqual([KAMAJI_ID]);
    stop();
  });

  it("reads the template by the field of the contract v1beta1 for a control plane that follows it (P8)", async () => {
    const { apiGroup, kind } = { apiGroup: "controlplane.dev.example", kind: "ExampleControlPlane" };
    const example = {
      apiVersion: `${apiGroup}/v1alpha3`,
      kind,
      metadata: { name: "example", namespace: KAMAJI, uid: "example" },
      spec: {
        machineTemplate: {
          infrastructureRef: { apiVersion: `${INFRASTRUCTURE}/v1beta1`, kind: "DevMachineTemplate", name: "one" },
        },
      },
    } as unknown as KubeObject;

    serveOther([clusterNaming(apiGroup, kind, "example"), example]);

    const read = readOf(kind, apiGroup, "example");
    const stop = read.start();

    await settle();
    expect(read.controlPlanes().get(`${apiGroup}/${kind}`)?.resolution).toMatchObject({ contract: "v1beta1" });
    expect(kindsBuilt(read).at(-1)).toBe("DevMachineTemplate");
    stop();
  });

  it.each([
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"],
    [GROUP, "KubeadmControlPlaneTemplate"],
  ])("reads no template of Cluster API that its control plane names, %s %s (Safety)", async (apiGroup, kind) => {
    serveOther(setWithTemplate({ spec: { infrastructureRef: { apiGroup, kind, name: "one" } } }));

    const read = readOf();
    const definitionsAsked = asked(read);
    const stop = read.start();

    await settle();
    expect(kindsBuilt(read).sort()).toEqual(NAMED_KINDS);
    expect(definitionsAsked()).toEqual([KAMAJI_ID]);
    stop();
  });

  // SPEC-0028, P15, P16.
  it("builds the store of the TenantControlPlanes last, once every other store that it needs is built and loaded, and leaves it when the Kamaji extension is disabled", async () => {
    serveOther(SET);
    host.enableExtension(KAMAJI_EXTENSION_NAME);

    const releaseKind = host.deferLoadsOf(TREE_APIS.kamajiControlPlanes.apiBase);
    const built = host.builtStores.length;
    const read = readOf();
    const stop = read.start();

    await settle();
    // The Clusters are read, and the kind that one names still loads: no store of the tenants yet.
    expect(kindsBuilt(read).sort()).toEqual(NAMED_KINDS);
    expect(read.firstLoadsEnded()).toBe(false);
    expect(read.objects().tenants).toEqual({ gate: "served", key: undefined, items: [] });

    releaseKind();
    await settle();
    expect(
      builtSince(built)
        .map((store) => store.api.kind)
        .at(-1),
    ).toBe("TenantControlPlane");
    expect(builtSince(built)).toHaveLength(NAMED_KINDS.length + 1);
    expect(read.firstLoadsEnded()).toBe(true);
    expect(read.objects().tenants).toMatchObject({ gate: "served" });
    expect(read.objects().tenants?.items.map((item) => item.metadata.name)).toEqual([KAMAJI]);
    expect(read.kinds().at(-1)?.feeds).toBe("tenant");
    expect(host.crdGet).not.toHaveBeenCalled();

    const tenants = byKind(read).get("TenantControlPlane");

    act(() => host.disableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(kindsBuilt(read).sort()).toEqual(NAMED_KINDS);
    expect(tenants?.subscribe.mock.calls[0][0].abortController.signal.aborted).toBe(true);
    expect(read.objects().tenants).toEqual({ gate: "not-enabled", key: undefined, items: [] });
    stop();
  });

  it("builds no store of the TenantControlPlanes with the extension not enabled, in a cluster that does not serve them, and for a control plane that is no KamajiControlPlane", async () => {
    serveOther(SET);

    const disabled = readOf();
    let stop = disabled.start();

    await settle();
    expect(disabled.firstLoadsEnded()).toBe(true);
    expect(kindsBuilt(disabled)).not.toContain("TenantControlPlane");
    expect(disabled.objects().tenants?.gate).toBe("not-enabled");
    stop();

    host.enableExtension(KAMAJI_EXTENSION_NAME);
    serveOther(SET, {}, [...DEFINITIONS, KAMAJI_CONTROL_PLANES]);

    const notServed = readOf();

    stop = notServed.start();
    await settle();
    expect(kindsBuilt(notServed)).not.toContain("TenantControlPlane");
    expect(notServed.objects().tenants?.gate).toBe("not-served");
    stop();

    serveOther(setNaming(clusterNaming("controlplane.dev.example", "ExampleControlPlane")));

    const another = readOf("ExampleControlPlane", "controlplane.dev.example");

    stop = another.start();
    await settle();
    expect(another.firstLoadsEnded()).toBe(true);
    expect(kindsBuilt(another)).not.toContain("TenantControlPlane");
    expect(another.objects().tenants).toBeUndefined();
    stop();
  });

  it.each(["Cluster", "KamajiControlPlane", "Machine", "TenantControlPlane"])(
    "folds a refusal of the objects of the kind %s into the reads of the view alone",
    async (kind) => {
      const message = `${kind} is forbidden`;
      const refused = new Error("Failed", { cause: { kind: "Status", code: 403, message } });

      serveOther(SET, { [kind]: [refused] });
      host.enableExtension(KAMAJI_EXTENSION_NAME);

      const read = readOf();
      const stop = read.start();

      await settle();

      const descriptor = read.kinds().find((each) => each.kind === kind);

      expect(read.reads.kinds[descriptor?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
      for (const other of read.kinds().filter((each) => each.kind !== kind)) {
        expect(read.reads.kinds[other.key]?.loadHold, other.kind).toBeUndefined();
      }
      // With the Clusters refused nothing says what the control plane is, and nothing more is read.
      if (kind === "Cluster") expect(kindsBuilt(read)).toEqual(["Cluster"]);
      stop();
    },
  );

  it("leaves one read running when the effect runs twice", async () => {
    serveOther(SET);

    const read = readOf();

    read.start()();

    const stop = read.start();

    await settle();
    expect(kindsBuilt(read).sort()).toEqual(NAMED_KINDS);
    for (const [kind, store] of byKind(read)) {
      const open = store.subscribe.mock.calls.filter(
        ([opts]) => !(opts.abortController as AbortController).signal.aborted,
      );

      expect(open, kind).toHaveLength(1);
    }
    stop();
  });
});

describe("the read of one IPAddressClaim or of one IPAddress outside the namespaces of the filter (SPEC-0015, P7, What the views read)", () => {
  const IPAM_NAMESPACE = "freelens-capi-ip-addresses";
  const IPAM_GROUP = "ipam.cluster.x-k8s.io";
  const MODEL_KINDS = ["Cluster", "IPAddress", "IPAddressClaim", "Machine"];
  const ADDRESS_POOL = `${POOL_GROUP}/AddressPool`;
  const PREFIX_POOL = `${POOL_GROUP}/PrefixPool`;
  const RETIRED_POOL = `${POOL_GROUP}/RetiredPool`;
  const GLOBAL_POOL = `${POOL_GROUP}/GlobalPool`;
  const OWNER = "infrastructure.cluster.x-k8s.io/DevMachine";
  const SET = fixtureSet("ip-addresses");
  const poolApi = (kind: string): StubApi => ({
    kind,
    apiVersionWithGroup: `${POOL_GROUP}/v1alpha1`,
    apiBase: `/apis/${POOL_GROUP}/v1alpha1/${kind.toLowerCase()}s`,
    isNamespaced: kind !== "GlobalPool",
  });
  const POOL_APIS = ["AddressPool", "PrefixPool", "GlobalPool"].map(poolApi);
  const SECRETS: StubApi = {
    kind: "Secret",
    apiVersionWithGroup: "v1",
    apiBase: "/api/v1/secrets",
    isNamespaced: true,
  };
  const poolDefinitions = [
    ...Object.values(POOL_DEFINITIONS).map((each) => hostObject(each as unknown as Record<string, unknown>)),
    hostObject({
      ...POOL_DEFINITIONS.AddressPool,
      metadata: { name: `globalpools.${POOL_GROUP}`, namespace: undefined, labels: {} },
      spec: {
        group: POOL_GROUP,
        names: { kind: "GlobalPool", plural: "globalpools" },
        scope: "Cluster",
        versions: [{ name: "v1alpha1", served: true, storage: true }],
      },
    }),
  ];

  // The host of a cluster that serves every kind that a view of the extension reads, three kinds of pool, the
  // KubeadmConfigs and the Secrets, so that a store that this read does not build is one that it chose not to build.
  function serveIpam(objects: readonly KubeObject[] = SET, failures: Partial<Record<string, unknown[]>> = {}) {
    const items = hostObjects(objects);

    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, ...poolDefinitions]);
    for (const api of [...Object.values(TREE_APIS), ...POOL_APIS, SECRETS]) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS), ...POOL_APIS]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: IPAM_NAMESPACE, error })),
      });
    }
  }

  // The set with one more claim, a copy of `waiting` with this reference to a pool.
  const claiming = (apiGroup: string, kind: string): KubeObject[] => {
    const claim = structuredClone(
      SET.find((object) => object.kind === "IPAddressClaim" && object.metadata.name === "waiting"),
    ) as KubeObject & { spec: { poolRef: unknown } };

    claim.metadata.name = "another";
    claim.spec.poolRef = { apiGroup, kind, name: "blue" };
    return [...SET, claim];
  };
  const readOf = (name = "fulfilled") => new ClusterNamespaceRead(IPAM_NAMESPACE, name, IP_ADDRESS_VIEW_KINDS);
  const treeRead = () => new ClusterNamespaceRead(IPAM_NAMESPACE, IPAM_NAMESPACE, TREE_VIEW_KINDS);
  const kindsOf = (read: ClusterNamespaceRead) => [...byKind(read).keys()].sort();
  const names = (items: readonly { readonly metadata?: { readonly name?: string } }[] = []) =>
    items.map((item) => item.metadata?.name).sort();
  const asked = (spied: { mock: { calls: unknown[][] } }) =>
    [...new Set(spied.mock.calls.map(([group, kind]) => `${group}/${kind}`))].sort();

  it.each(["fulfilled", "orphan"])(
    "reads, for the claim or the address %s, the claims, the addresses, the Clusters, the Machines and the pools that they name, in their namespace alone, and nothing else",
    async (name) => {
      serveIpam();

      const built = host.builtStores.length;
      const read = readOf(name);
      const definitionsAsked = vi.spyOn(read.definitions, "readOf");
      const stop = read.start();

      await settle();

      const kinds = byKind(read);

      // No Secret, no KubeadmConfig, no MachineHealthCheck, no object of an owner and no infrastructure cluster.
      expect(kindsOf(read)).toEqual([...MODEL_KINDS, "AddressPool", "PrefixPool"].sort());
      expect(
        builtSince(built)
          .map((store) => store.api.kind)
          .sort(),
      ).toEqual(kindsOf(read));
      expect(kinds.get("IPAddressClaim")).toBeInstanceOf(IPAddressClaimStore);
      expect(kinds.get("IPAddress")).toBeInstanceOf(IPAddressStore);
      expect(kinds.get("Cluster")).toBeInstanceOf(ClusterStore);
      expect(kinds.get("Machine")).toBeInstanceOf(MachineStore);
      expect(kinds.get("AddressPool")).toBeInstanceOf(ProviderObjectStore);
      for (const [kind, store] of kinds) {
        expect(
          store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
          kind,
        ).toEqual([[IPAM_NAMESPACE]]);
        expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
      }
      expect(host.registerStore).not.toHaveBeenCalled();
      // Of the owners of the claims, the definition alone.
      expect(asked(definitionsAsked)).toEqual([OWNER, ADDRESS_POOL, PREFIX_POOL, RETIRED_POOL].sort());
      stop();
    },
  );

  it("gives what the page gives: the Clusters, the Machines, the claims, the addresses, each pool with its resolution and the definitions of the owners, each kind with what it feeds", async () => {
    serveIpam();

    const read = readOf();
    const stop = read.start();

    await settle();

    const { clusters, machines, controlPlanes, infrastructures, tree, ipam } = read.objects();

    expect(names(clusters?.items)).toEqual(names(ofKind(SET, "Cluster")));
    expect(names(machines.items)).toEqual(names(ofKind(SET, "Machine")));
    expect(names(ipam?.claims.items)).toEqual(names(ofKind(SET, "IPAddressClaim")));
    expect(names(ipam?.addresses.items)).toEqual(names(ofKind(SET, "IPAddress")));
    expect([[...controlPlanes.keys()], [...(infrastructures ?? new Map()).keys()], tree]).toEqual([[], [], undefined]);

    expect([...(ipam?.pools ?? new Map()).keys()].sort()).toEqual([ADDRESS_POOL, PREFIX_POOL, RETIRED_POOL].sort());
    expect(ipam?.pools.get(ADDRESS_POOL)).toMatchObject({
      key: storeKey(byKind(read).get("AddressPool") as never),
      resolution: { state: "resolved", apiVersion: `${POOL_GROUP}/v1alpha1`, contract: "v1beta2" },
    });
    expect(names(ipam?.pools.get(ADDRESS_POOL)?.items)).toEqual(names(ofKind(SET, "AddressPool")));
    // By its storage version, with no contract (P4).
    expect(ipam?.pools.get(PREFIX_POOL)?.resolution).toMatchObject({ state: "resolved", contract: undefined });
    expect(ipam?.pools.get(RETIRED_POOL)).toMatchObject({
      key: undefined,
      items: [],
      resolution: { state: "unresolved", reason: "not-served" },
    });
    expect([...(ipam?.owners ?? new Map())]).toMatchObject([
      [OWNER, { state: "resolved", plural: "devmachines", namespaced: true }],
    ]);

    // A kind that the cluster does not serve has no store to say anything of: its resolution says it.
    expect(Object.fromEntries(read.kinds().map((kind) => [kind.kind, kind.feeds]))).toEqual({
      IPAddressClaim: "rows",
      IPAddress: "claim-addresses",
      Cluster: "claim-clusters",
      Machine: "claim-machines",
      AddressPool: "claim-pools",
      PrefixPool: "claim-pools",
    });
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("has no Cluster of its own: a Cluster with the name of the claim gives it no store and no definition to ask for (P5)", async () => {
    const [cluster] = ofKind<KubeObject>(fixtureSet("healthy"), "Cluster");
    const homonym = { ...cluster, metadata: { ...cluster.metadata, name: "fulfilled", namespace: IPAM_NAMESPACE } };

    serveIpam([homonym, ...SET]);

    const read = readOf();
    const definitionsAsked = vi.spyOn(read.definitions, "readOf");
    const stop = read.start();

    await settle();

    expect(names(read.clusters().items)).toContain("fulfilled");
    expect(kindsOf(read)).toEqual([...MODEL_KINDS, "AddressPool", "PrefixPool"].sort());
    expect(asked(definitionsAsked)).toEqual([OWNER, ADDRESS_POOL, PREFIX_POOL, RETIRED_POOL].sort());

    const claim = read.objects().ipam?.claims.items.find((each) => each.metadata.name === "fulfilled");

    expect(
      ipAddressClaimRowOf(read.index(), claim as NonNullable<typeof claim>, CAPTURE, new StatusMemo()),
    ).toMatchObject({ pending: false, cluster: { object: { metadata: { name: IPAM_NAMESPACE } } } });
    stop();
  });

  it.each([
    ["cluster.x-k8s.io", "MachineSet"],
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfig"],
    ["", "Secret"],
  ])(
    "builds no store and asks for no definition of a kind that is no pool, %s %s, whatever a claim names (Safety)",
    async (apiGroup, kind) => {
      serveIpam(claiming(apiGroup, kind));

      for (const [read, stores] of [
        [readOf(), [...MODEL_KINDS, "AddressPool", "PrefixPool"].sort()],
        [treeRead(), undefined],
      ] as const) {
        const definitionsAsked = vi.spyOn(read.definitions, "readOf");
        const stop = read.start();

        await settle();
        expect(names(read.ipAddressClaims().items)).toContain("another");
        if (stores !== undefined) expect(kindsOf(read)).toEqual(stores);
        expect(kindsOf(read)).not.toContain("Secret");
        expect(asked(definitionsAsked)).not.toContain(`${apiGroup}/${kind}`);
        stop();
      }
    },
  );

  it("reads no object of a kind of pool with no namespace, whose definition alone it gives, and waits for none (P4)", async () => {
    serveIpam(claiming(POOL_GROUP, "GlobalPool"));

    const read = readOf();
    const stop = read.start();

    await settle();

    expect(kindsOf(read)).not.toContain("GlobalPool");
    expect(read.objects().ipam?.pools.get(GLOBAL_POOL)).toMatchObject({
      key: undefined,
      items: [],
      resolution: { state: "resolved", namespaced: false, plural: "globalpools" },
    });
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("asks one by one for the definitions of the pools and of the owners while the host cannot list them (SPEC-0002, P3)", async () => {
    serveIpam();
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });

    const definitions = new Map([...DEV_DEFINITIONS, ...poolDefinitions].map((each) => [each.metadata?.name, each]));

    host.crdGet.mockImplementation(async (name) => definitions.get(name) ?? null);

    const read = readOf();
    const stop = read.start();

    await settle();

    const requested = host.crdGet.mock.calls.map(([name]) => name);

    expect(requested).toContain("devmachines.infrastructure.cluster.x-k8s.io");
    expect(requested).toContain(`addresspools.${POOL_GROUP}`);
    expect(new Set(requested).size).toBe(requested.length);
    expect(kindsOf(read)).toEqual([...MODEL_KINDS, "AddressPool", "PrefixPool"].sort());
    expect(read.objects().ipam?.owners?.get(OWNER)?.state).toBe("resolved");
    stop();
  });

  it.each([
    ["IPAddressClaim", "IPAddressClaims", "rows", IPAM_GROUP, "ipaddressclaims"],
    ["IPAddress", "IPAddresses", "claim-addresses", IPAM_GROUP, "ipaddresses"],
    ["AddressPool", "AddressPool objects", "claim-pools", POOL_GROUP, "addresspools"],
  ])(
    "folds a refusal of the kind %s into its reads alone, with what the view takes from it",
    async (kind, noun, feeds, group, resource) => {
      const message = `${resource}.${group} is forbidden in "${IPAM_NAMESPACE}"`;

      serveIpam(SET, {
        [kind]: [new Error(`Failed to load ${resource}`, { cause: { kind: "Status", code: 403, message } })],
      });

      const read = readOf();
      const stop = read.start();

      await settle();

      const descriptor = read.kinds().find((each) => each.kind === kind);

      expect(descriptor).toMatchObject({ noun, feeds, group, resource });
      expect(read.reads.kinds[descriptor?.key ?? ""]?.loadHold?.failures).toEqual([{ refused: true, message }]);
      for (const other of read.kinds().filter((each) => each.kind !== kind)) {
        expect(read.reads.kinds[other.key]?.loadHold, other.kind).toBeUndefined();
      }
      stop();
    },
  );

  it("leaves one read running when the effect runs twice, and ends every subscription, the pools among them, when the view closes", async () => {
    serveIpam();

    const read = readOf();

    read.start()();

    const stop = read.start();
    const open = (store: OwnStore) =>
      store.subscribe.mock.calls.filter(([opts]) => !(opts.abortController as AbortController).signal.aborted);

    await settle();

    expect(byKind(read).has("AddressPool")).toBe(true);
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toHaveLength(1);
    stop();
    for (const [kind, store] of byKind(read)) expect(open(store), kind).toEqual([]);
  });

  it("gives the tree the definitions of the pools that the claims and the addresses name, and no store of a pool (P7)", async () => {
    serveIpam(claiming(POOL_GROUP, "GlobalPool"));

    const read = treeRead();
    const stop = read.start();

    await settle();

    const { tree, ipam } = read.objects();

    expect(ipam).toBeUndefined();
    expect([...(tree?.pools ?? new Map())].map(([id, pool]) => [id, pool.state])).toEqual(
      expect.arrayContaining([
        [ADDRESS_POOL, "resolved"],
        [PREFIX_POOL, "resolved"],
        [GLOBAL_POOL, "resolved"],
        [RETIRED_POOL, "unresolved"],
      ]),
    );
    expect(tree?.pools?.size).toBe(4);
    for (const pool of POOL_APIS) expect(kindsOf(read)).not.toContain(pool.kind);
    expect(read.kinds().filter((kind) => kind.group === POOL_GROUP)).toEqual([]);
    stop();
  });

  it("ends the first loads of the tree with the definitions of its pools unanswered, asked for one by one", async () => {
    serveIpam();
    runInAction(() => {
      host.crdStore.items = [];
      host.crdStore.failedLoading = true;
    });

    const definitions = new Map(
      [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS].map((each) => [each.metadata?.name, each]),
    );

    host.crdGet.mockImplementation(async (name) =>
      name.endsWith(POOL_GROUP) ? new Promise(() => undefined) : (definitions.get(name) ?? null),
    );

    const read = treeRead();
    const stop = read.start();

    await settle();

    expect(host.crdGet.mock.calls.map(([name]) => name)).toContain(`addresspools.${POOL_GROUP}`);
    expect(read.objects().tree?.pools?.get(ADDRESS_POOL)?.state).toBe("pending");
    expect(read.firstLoadsEnded()).toBe(true);
    stop();
  });

  it("gives another view no claim, no address and no pool", async () => {
    serveIpam();

    const read = new ClusterNamespaceRead(IPAM_NAMESPACE, IPAM_NAMESPACE, CLUSTER_VIEW_KINDS);
    const stop = read.start();

    await settle();

    expect(read.objects().ipam).toBeUndefined();
    expect([read.ipAddressClaims().key, read.ipAddresses().key]).toEqual([undefined, undefined]);
    expect(kindsOf(read)).not.toContain("AddressPool");
    stop();
  });
});

describe("the read of one ClusterResourceSet outside the namespaces of the filter (SPEC-0014, P4)", () => {
  const KINDS = ["Cluster", "ClusterResourceSet", "ClusterResourceSetBinding"];
  const { a } = ADD_ON_CLUSTERS;
  const names = (items: readonly { readonly metadata: { readonly name: string } }[] = []) =>
    items.map((item) => item.metadata.name);
  const namesOf = (kind: string) => names(ofKind<KubeObject>(addOnObjects(), kind));

  // The host of a cluster that serves every kind that a view of the extension reads, so that a store that the read does
  // not build is one that it chose not to build.
  function serveAddOns(failures: Partial<Record<string, unknown[]>> = {}) {
    const items = hostObjects(addOnObjects());

    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, {
        items: items.filter((object) => object.kind === api.kind),
        failures: (failures[api.kind] ?? []).map((error) => ({ namespace: ADD_ON_NAMESPACE, error })),
      });
    }
  }

  async function readOf(name: string, viewKinds: ViewKinds, failures?: Partial<Record<string, unknown[]>>) {
    serveAddOns(failures);

    const read = new ClusterNamespaceRead(ADD_ON_NAMESPACE, name, viewKinds);

    onTestFinished(read.start());
    await settle();
    return read;
  }

  it("reads the sets, their bindings and the Clusters in the namespace of the set alone, each through a store of its own, and nothing else", async () => {
    const read = await readOf("missing", CLUSTER_RESOURCE_SET_VIEW_KINDS);
    const kinds = byKind(read);

    expect([...kinds.keys()].sort()).toEqual(KINDS);
    expect(kinds.get("ClusterResourceSet")).toBeInstanceOf(ClusterResourceSetStore);
    expect(kinds.get("ClusterResourceSetBinding")).toBeInstanceOf(ClusterResourceSetBindingStore);
    for (const [kind, store] of kinds) {
      expect(
        store.loadAll.mock.calls.map(([opts]) => opts.namespaces),
        kind,
      ).toEqual([[ADD_ON_NAMESPACE]]);
      expect(store.subscribe, kind).toHaveBeenCalledTimes(1);
    }
    expect([...read.providerObjects().keys()]).toEqual([]);
    expect(read.kinds().map(({ kind, feeds }) => [kind, feeds])).toEqual(
      expect.arrayContaining([
        ["ClusterResourceSet", "rows"],
        ["Cluster", "add-on-clusters"],
        ["ClusterResourceSetBinding", "add-on-bindings"],
      ]),
    );
  });

  it("gives the context what the page of the ClusterResourceSets gives it, also for a set with the name of a Cluster", async () => {
    for (const name of ["missing", a]) {
      const read = await readOf(name, CLUSTER_RESOURCE_SET_VIEW_KINDS);
      const context = read.objects();

      expect(names(read.clusterResourceSets().items), name).toEqual(namesOf("ClusterResourceSet"));
      expect(names(context.clusters?.items), name).toEqual(namesOf("Cluster"));
      expect(names(context.addOns?.sets.items), name).toEqual(namesOf("ClusterResourceSet"));
      expect(names(context.addOns?.bindings.items), name).toEqual(namesOf("ClusterResourceSetBinding"));
      // It follows no reference of a Cluster, not even of one with its name.
      expect([...read.providerObjects().keys()], name).toEqual([]);
      expect([...byKind(read).keys()].sort(), name).toEqual(KINDS);
    }
  });

  it("gives a view of one Cluster the two kinds for its section Add-ons, and a view of another kind none", async () => {
    const ofCluster = (await readOf(a, CLUSTER_VIEW_KINDS)).objects();

    expect(names(ofCluster.addOns?.sets.items)).toEqual(namesOf("ClusterResourceSet"));
    expect(names(ofCluster.addOns?.bindings.items)).toEqual(namesOf("ClusterResourceSetBinding"));
    expect((await readOf(a, MACHINE_VIEW_KINDS)).objects().addOns).toBeUndefined();
  });

  it("holds the two kinds back from a view of one Cluster that may not read them, and the Cluster stays read", async () => {
    const refused = new Error("Failed to load", { cause: { kind: "Status", code: 403, message: "forbidden" } });
    const read = await readOf(a, CLUSTER_VIEW_KINDS, {
      ClusterResourceSet: [refused],
      ClusterResourceSetBinding: [refused],
    });
    const { addOns } = read.objects();
    const readIn = (key: string | undefined) => namespaceRead(read.reads, key ?? "", ADD_ON_NAMESPACE).state;

    expect([readIn(addOns?.sets.key), readIn(addOns?.bindings.key)]).toEqual(["held", "held"]);
    expect(readIn(read.clusters().key)).toBe("read");
    expect(names(read.clusters().items)).toContain(a);
  });
});
