import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { treeSourceOf } from "../../../test/tree-sources";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { indexContext, StatusMemo } from "./context";
import { pauseInputOf, treePauseInputOf } from "./pause-reads";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { SourceOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { ContextObjects } from "./context";
import type { PauseInput, PauseReads } from "./pause";
import type { ResolvedReference } from "./references";

// What each view gives of the pause of a Cluster (SPEC-0019, "After the write"), over the fixtures.

const PAUSED = "freelens-capi-paused";
const REFUSED = { refused: true, message: "forbidden" } as const;

function listInput(objects: readonly KubeObject[], name: string, options: SourceOptions = {}): PauseInput {
  return pauseInputOf(sourceOf(hostObjects(objects), options), name, name, "list", CAPTURE, new StatusMemo());
}

function treeInput(objects: readonly KubeObject[], name: string, options: TreeSourceOptions = {}): PauseInput {
  const source = treeSourceOf(objects as unknown as KubeObjectData[], {
    cluster: { namespace: name, name },
    ...options,
  });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, name, name);
  const statuses = outcome.state === "found" ? evaluateTree(outcome.tree, index, CAPTURE, new StatusMemo()) : new Map();

  return treePauseInputOf(outcome, statuses, index.context);
}

function read(input: PauseInput): PauseReads {
  if (input.state !== "read") throw new Error(`The input is ${input.state}`);
  return input;
}

// How many parts of each kind there are, and of which kinds the pause is asked.
function kindsOf(parts: PauseReads["parts"]): Record<string, number> {
  const counts: Record<string, number> = {};

  for (const { object } of parts) counts[object.kind] = (counts[object.kind] ?? 0) + 1;
  return counts;
}

const without =
  (...kinds: string[]) =>
  (object: KubeObject) =>
    !kinds.includes(object.kind);

describe("the input of the list and of the panel of the host", () => {
  it("has the Cluster and its eight objects that are asked to stop, on the set paused", () => {
    const input = read(listInput(fixtureSet("paused"), PAUSED));

    expect(input).toMatchObject({ place: "list", loading: [], notRead: [], machines: 2, addOns: false });
    expect(input.cluster.object.metadata.name).toBe(PAUSED);
    expect(input.cluster.status.pause).toEqual({ asked: "cluster", said: "paused", changed: "no" });
    expect(kindsOf(input.parts)).toEqual({
      KubeadmControlPlane: 1,
      MachineDeployment: 1,
      MachineSet: 1,
      Machine: 2,
      MachineHealthCheck: 2,
      DevCluster: 1,
    });
    expect(input.parts.every(({ status }) => status.pause.asked === "cluster")).toBe(true);
  });

  it("says that the Cluster has add-ons when the section Add-ons counts one, and not at zero", () => {
    const addOnsOf = (objects: readonly KubeObject[]) => {
      const { clusters, objects: given } = treeSourceOf(objects as unknown as KubeObjectData[]);
      const { clusterResourceSets: sets, clusterResourceSetBindings: bindings } = given.tree as NonNullable<
        typeof given.tree
      >;
      const index = indexContext({ ...given, addOns: { sets, bindings } } as ContextObjects);
      const source = { reads: given.reads, clusters: () => clusters, index: () => index };

      return read(pauseInputOf(source, PAUSED, PAUSED, "list", CAPTURE, new StatusMemo())).addOns;
    };

    expect(addOnsOf(fixtureSet("paused"))).toBe(true);
    expect(addOnsOf(fixtureSet("paused").filter(without("ClusterResourceSet", "ClusterResourceSetBinding")))).toBe(
      false,
    );
  });

  it("gives the place that asks", () => {
    const source = sourceOf(hostObjects(fixtureSet("paused")));

    expect(pauseInputOf(source, PAUSED, PAUSED, "host", CAPTURE, new StatusMemo())).toMatchObject({ place: "host" });
  });

  it("is gone when its namespace was read and holds no such Cluster, and not read while it loads or was refused", () => {
    const objects = fixtureSet("paused");

    expect(listInput(objects.filter(without("Cluster")), PAUSED)).toEqual({ state: "gone" });
    expect(listInput(objects, PAUSED, { pending: ["clusters"] })).toEqual({ state: "not-read" });
    expect(listInput(objects.filter(without("Cluster")), PAUSED, { failures: { clusters: [REFUSED] } })).toEqual({
      state: "not-read",
    });
  });

  it("names the kinds that load and those that could not be read, each by its noun, a reference by its kind", () => {
    const objects = fixtureSet("paused");
    const loading = read(listInput(objects, PAUSED, { pending: ["machines", "healthChecks", "devClusters"] }));
    const refused = read(
      listInput(objects.filter(without("Machine", "MachineSet", "KubeadmControlPlane")), PAUSED, {
        failures: { machines: [REFUSED], machineSets: [REFUSED], kubeadmControlPlanes: [REFUSED] },
      }),
    );

    expect(loading).toMatchObject({
      loading: ["Machines", "MachineHealthChecks", "DevCluster"],
      notRead: [],
      machines: undefined,
    });
    expect(refused).toMatchObject({
      loading: [],
      notRead: ["KubeadmControlPlane", "MachineSets", "Machines"],
      machines: undefined,
    });
  });

  it("names no kind for an object that a reference names and that its namespace does not hold", () => {
    const input = read(listInput(fixtureSet("paused").filter(without("DevCluster")), PAUSED));

    expect(input).toMatchObject({ loading: [], notRead: [] });
    expect(kindsOf(input.parts).DevCluster).toBeUndefined();
  });
});

describe("the input of the tree", () => {
  it("has the twelve objects that are asked to stop, on the set paused, and no class, add-on or template", () => {
    const input = read(treeInput(fixtureSet("paused"), PAUSED));

    expect(input).toMatchObject({ place: "tree", loading: [], notRead: [], machines: 2, addOns: true });
    expect(input.cluster.object.kind).toBe("Cluster");
    expect(kindsOf(input.parts)).toEqual({
      KubeadmControlPlane: 1,
      MachineDeployment: 1,
      MachineSet: 1,
      Machine: 2,
      MachineHealthCheck: 2,
      DevCluster: 1,
      KubeadmConfig: 2,
      DevMachine: 2,
    });
    expect(input.parts.every(({ status }) => status.pause.asked === "cluster")).toBe(true);
  });

  it("counts no add-on where the tree holds no ClusterResourceSet", () => {
    const objects = fixtureSet("paused").filter(without("ClusterResourceSet", "ClusterResourceSetBinding"));

    expect(treeInput(objects, PAUSED)).toMatchObject({ addOns: false });
  });

  it("has the IPAddressClaims of the Cluster, and no IPAddress", () => {
    const name = "freelens-capi-ip-addresses";
    const { parts } = read(treeInput(fixtureSet("ip-addresses"), name));

    expect(kindsOf(parts).IPAddressClaim).toBeGreaterThan(0);
    expect(kindsOf(parts).IPAddress).toBeUndefined();
  });

  it("is gone with no such Cluster, and not read while the tree or the Cluster loads", () => {
    const objects = fixtureSet("paused");

    expect(treeInput(objects.filter(without("Cluster")), PAUSED)).toEqual({ state: "gone" });
    expect(treeInput(objects, PAUSED, { pending: ["cluster.x-k8s.io/Cluster"] })).toEqual({ state: "not-read" });
  });

  it("names the kinds that load, though no node says it, each once", () => {
    const input = read(
      treeInput(fixtureSet("paused"), PAUSED, {
        pending: [
          "cluster.x-k8s.io/Machine",
          "cluster.x-k8s.io/MachineSet",
          "infrastructure.cluster.x-k8s.io/DevCluster",
        ],
      }),
    );

    expect(input).toMatchObject({
      loading: ["MachineSets", "Machines", "DevCluster"],
      notRead: [],
      machines: undefined,
    });
  });

  it("names the kinds that could not be read, each once by its noun, and none that the pause does not reach", () => {
    const failures = {
      "cluster.x-k8s.io/Machine": [REFUSED],
      "bootstrap.cluster.x-k8s.io/KubeadmConfig": [REFUSED],
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane": [REFUSED],
      "cluster.x-k8s.io/ClusterClass": [REFUSED],
      "addons.cluster.x-k8s.io/ClusterResourceSet": [REFUSED],
      "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate": [REFUSED],
    };
    const refused = Object.keys(failures).map((id) => id.slice(id.indexOf("/") + 1));
    const input = read(treeInput(fixtureSet("paused").filter(without(...refused)), PAUSED, { failures }));

    expect(input).toMatchObject({
      loading: [],
      notRead: ["KubeadmControlPlanes", "Machines", "KubeadmConfigs"],
      machines: undefined,
    });
  });

  it("names a kind that is not served by the reference that names it, since it has no node, and one that has a node once", () => {
    const unresolved = (apiGroup: string, kind: string, name: string): ResolvedReference => ({
      state: "unresolved",
      reference: { apiGroup, kind, name },
      reason: "not-served",
      failure: undefined,
    });
    const objects = fixtureSet("paused").filter(without("DevCluster", "KubeadmControlPlane"));
    const input = treeInput(objects, PAUSED, {
      failures: { "controlplane.cluster.x-k8s.io/KubeadmControlPlane": [REFUSED] },
      resolutions: {
        "infrastructure.cluster.x-k8s.io/DevCluster": unresolved("infrastructure.cluster.x-k8s.io", "DevCluster", "md"),
      },
    });

    expect(read(input)).toMatchObject({ loading: [], notRead: ["KubeadmControlPlanes", "DevCluster"] });
  });

  it("names no kind for an object that a reference names and that the tree does not find", () => {
    const objects = fixtureSet("paused").filter(without("DevCluster"));

    expect(treeInput(objects, PAUSED)).toMatchObject({ loading: [], notRead: [] });
  });
});
