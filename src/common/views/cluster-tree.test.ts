import { describe, expect, it, vi } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, addOnObjects } from "../../../integration/__tests__/add-on-objects";
import { EXPECTED_TREES, outlineRows, TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSetWithClass, STATES } from "../../../test/fixture-sets";
import { providerDeployment, providersOf, source } from "../../../test/provider-sources";
import { resolved, treeKeyOf, treeOutline, treeSourceOf } from "../../../test/tree-sources";
import { statusOf } from "../status/index";
import {
  addressKindRead,
  buildTree,
  evaluateTree,
  indexTree,
  kindWords,
  TreeBuilds,
  unreadWords,
} from "./cluster-tree";
import { clusterContextOf, healthCheckRowOf, StatusMemo } from "./context";
import * as objectFields from "./objects";
import * as references from "./references";

import type { OutlineRow } from "../../../integration/__tests__/tree-expectations";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, ObjectStatus, StatusContext } from "../status/index";
import type { ClusterTree, KindNode, ObjectNode, ReferenceNode, TreeNode } from "./cluster-tree";
import type { ReadFailure } from "./read-state";
import type { ResolvedPool } from "./references";

// The cases of SPEC-0005, "Tests", "Unit", `cluster-tree.test.ts` (P7, P8, P12, P21): the tree of the Cluster of each
// state of the fixtures, against the expected trees that `tree-expectations.ts` writes by hand from the sets; then the
// cases that change an object of the fixtures to reach a placement that no set holds, each change said in its case
// (SPEC-0003, "Tests"); the nodes that cannot be read; and the status of each node, from the model, under its key.

// An object of the fixtures, which a case changes.
interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    uid?: string;
    resourceVersion?: string;
    deletionTimestamp?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    ownerReferences?: { apiVersion: string; kind: string; name: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

const HEALTHY = "freelens-capi-healthy";
const REFUSED: ReadFailure = { refused: true, message: 'machines.cluster.x-k8s.io is forbidden in "x"' };

// The objects of a state, the ClusterClass that its Cluster names in another namespace with them, which the tree reads.
function setOf(state: string): Writable[] {
  return structuredClone(fixtureSetWithClass(state)) as unknown as Writable[];
}

// What a value refers to, wherever it holds a field with the name of a reference, each by its kind and name.
function refsOf(value: unknown): string[] {
  if (Array.isArray(value)) return value.flatMap(refsOf);
  if (typeof value !== "object" || value === null) return [];
  return Object.entries(value).flatMap(([key, item]) =>
    key.endsWith("Ref") ? [`${item.kind} ${item.name}`] : refsOf(item),
  );
}

// The templates that the ClusterClasses of a set name and no other object of it does: a KubeadmControlPlane written by
// hand may name one of its class, as in `no-status`.
function templatesOfClassesAlone(objects: readonly Writable[]): string[] {
  const isClass = (object: Writable) => object.kind === "ClusterClass";
  const others = new Set(objects.filter((object) => !isClass(object)).flatMap((object) => refsOf(object.spec)));

  return objects
    .filter(isClass)
    .flatMap((object) => refsOf(object.spec))
    .filter((template) => !others.has(template));
}

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

function treeOf(
  objects: readonly KubeObjectData[],
  name: string,
  options: TreeSourceOptions = {},
  namespace = name,
): ClusterTree {
  const source = treeSourceOf(objects, { cluster: { namespace, name }, ...options });
  const outcome = buildTree(indexTree(source.clusters, source.objects), namespace, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${namespace}/${name}: ${outcome.state}`);
  return outcome.tree;
}

function stateTree(state: string, options: TreeSourceOptions = {}): ClusterTree {
  return treeOf(setOf(state), TREE_CLUSTERS[state], options);
}

// The node above a node, by the text of its outline.
function parentOf(tree: ClusterTree, id: string): string | undefined {
  const parent = tree.parents.get(id);

  return parent === undefined ? undefined : text(tree.nodes.get(parent) as TreeNode);
}

function text(node: TreeNode): string {
  return treeOutline({ root: node as ObjectNode, nodes: new Map(), parents: new Map(), classNamespace: undefined })[0]
    .text;
}

function nodeOf<T extends TreeNode>(tree: ClusterTree, id: string): T {
  const node = tree.nodes.get(id);

  if (node === undefined) throw new Error(`No node ${id}: ${JSON.stringify([...tree.nodes.keys()])}`);
  return node as T;
}

// The rows of an outline under the row of a text, with their depth from it.
function under(rows: readonly OutlineRow[], text: string): string[] {
  const at = rows.findIndex((row) => row.text === text);
  const depth = rows[at].depth;
  const end = rows.findIndex((row, index) => index > at && row.depth <= depth);

  return rows
    .slice(at + 1, end === -1 ? undefined : end)
    .map((row) => `${"  ".repeat(row.depth - depth - 1)}${row.text}`);
}

const machineId = (name: string) => `cluster.x-k8s.io/Machine/${name}`;

// A map that counts its reads by key, for the passes of the placement over the objects of a Cluster in the index.
class CountedReads<K, V> extends Map<K, V> {
  reads = 0;

  get(key: K): V | undefined {
    this.reads++;
    return super.get(key);
  }
}

describe("the control plane of a Cluster of Kamaji (SPEC-0028, P13)", () => {
  it.each(STATES.filter((state) => state.startsWith("kamaji-")))(
    "%s: the KamajiControlPlane a leaf, with no template, none not found, and no node of its tenant",
    (state) => {
      const tree = stateTree(state);
      const id = `controlplane.cluster.x-k8s.io/KamajiControlPlane/${state.replace("kamaji-", "freelens-capi-kamaji-")}`;
      const node = nodeOf<ObjectNode>(tree, id);

      expect(node.form).toBe("object");
      expect(tree.parents.get(id)).toBe(tree.root.id);
      expect([...tree.parents.entries()].filter(([, parent]) => parent === id)).toEqual([]);
      expect(
        [...tree.nodes.values()].filter((each) => each.form === "reference" && each.read.state !== "pending"),
      ).toEqual([]);
      expect([...tree.nodes.keys()].filter((key) => key.includes("TenantControlPlane"))).toEqual([]);
    },
  );
});

// The cases of SPEC-0028, "Tests", "Unit", `cluster-tree.test.ts` (P13), on the reads of P16: the TenantControlPlanes
// that the tree reads for the row Tenant are no nodes, though each carries the label of its Cluster and an owner that
// the tree holds, and their kind makes no node when its read is refused or fails at its first load, or is held back
// after a refresh that failed, each written by the case.
describe("the TenantControlPlanes that the tree reads for the row Tenant (SPEC-0028, P13, P16)", () => {
  const KAMAJI_STATES = STATES.filter((state) => state.startsWith("kamaji-"));
  const TENANT_REFUSED: ReadFailure = {
    refused: true,
    message: 'tenantcontrolplanes.kamaji.clastix.io is forbidden: User "u" cannot list resource "tenantcontrolplanes"',
  };
  const TENANT_FAILED: ReadFailure = {
    refused: false,
    message: "the server is currently unable to handle the request",
  };
  const ofTenant = (tree: ClusterTree) =>
    [...tree.nodes.entries()]
      .filter(
        ([id, node]) =>
          id.includes("TenantControlPlane") ||
          id.includes("kamaji.clastix.io") ||
          text(node).includes("TenantControlPlane"),
      )
      .map(([id]) => id);

  it.each(KAMAJI_STATES)("%s: read, its tenant is no node, and the tree is the expected tree of its state", (state) => {
    const source = treeSourceOf(setOf(state), {
      cluster: { namespace: TREE_CLUSTERS[state], name: TREE_CLUSTERS[state] },
      tenants: { gate: "served" },
    });
    const tree = stateTree(state, { tenants: { gate: "served" } });

    // The reads hold the tenant, labelled with its Cluster and owned by the KamajiControlPlane of the tree.
    expect(source.objects.tenants?.items.map((item) => item.metadata.name)).toEqual([TREE_CLUSTERS[state]]);
    expect(source.objects.tenants?.items[0].metadata.labels?.["cluster.x-k8s.io/cluster-name"]).toBe(
      TREE_CLUSTERS[state],
    );
    expect(ofTenant(tree)).toEqual([]);
    expect(treeOutline(tree)).toEqual(outlineRows(EXPECTED_TREES[state]));
  });

  it.each<[string, NonNullable<TreeSourceOptions["tenants"]>]>([
    ["refused at its first load", { gate: "served", failures: [TENANT_REFUSED] }],
    ["failed at its first load", { gate: "served", failures: [TENANT_FAILED] }],
    ["held back after a refresh that failed", { gate: "served", refresh: TENANT_FAILED }],
    ["still loading", { gate: "served", pending: true }],
    ["not served", { gate: "not-served" }],
    ["not read, the Kamaji extension not enabled", { gate: "not-enabled" }],
  ])("kamaji-healthy: no node of the kind of the tenant when its read is %s", (_, tenants) => {
    const tree = stateTree("kamaji-healthy", { tenants });

    expect(ofTenant(tree)).toEqual([]);
    expect([...tree.nodes.values()].filter((node) => node.form === "kind").map((node) => node.id)).toEqual([]);
    expect(treeOutline(tree)).toEqual(outlineRows(EXPECTED_TREES["kamaji-healthy"]));
  });
});

describe("the tree of the Cluster of each state (P7, P8)", () => {
  it("covers every state of the fixtures", () => {
    expect(Object.keys(EXPECTED_TREES).sort()).toEqual([...STATES].sort());
  });

  it.each(STATES)("%s is the expected tree, one row for each object, under its node", (state) => {
    expect(treeOutline(stateTree(state))).toEqual(outlineRows(EXPECTED_TREES[state]));
  });

  it.each(STATES)(
    "%s has no node of what is no node: the templates that only the class names, the MachineDrainRule, the Provider, a Secret or a ConfigMap (P8)",
    (state) => {
      const tree = stateTree(state);
      const objects = [...tree.nodes.values()].filter((node) => node.form === "object" || node.form === "reference");
      const set = setOf(state);
      const templates = templatesOfClassesAlone(set);

      expect(templates.length > 0).toBe(set.some((object) => object.kind === "ClusterClass"));
      for (const node of objects) {
        expect(
          ["MachineDrainRule", "Provider", "Secret", "ConfigMap", "KubeadmControlPlaneTemplate"],
          node.id,
        ).not.toContain((node as ObjectNode).kind);
        expect(templates, node.id).not.toContain(`${(node as ObjectNode).kind} ${(node as ObjectNode).name}`);
      }
    },
  );

  it("places what each object names by what followedReferencesOf says that it names, the function that the reads follow too (P8)", () => {
    const source = treeSourceOf(setOf("healthy"));
    const index = indexTree(source.clusters, source.objects);
    const said = vi.spyOn(references, "followedReferencesOf");

    try {
      buildTree(index, HEALTHY, HEALTHY);

      const asked = new Set(
        said.mock.calls.map(([object]) => `${String(object.kind)} ${String(object.metadata?.name)}`),
      );

      expect([...asked].sort()).toEqual(
        [
          "Cluster freelens-capi-healthy",
          "KubeadmControlPlane freelens-capi-healthy-d2lgq",
          "Machine freelens-capi-healthy-d2lgq-zqlcx",
          "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
          "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
          "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
          "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
        ].sort(),
      );
    } finally {
      said.mockRestore();
    }
  });
});

describe("a template (P7)", () => {
  it("that the control plane and a MachineDeployment both name is one row under the control plane, which the MachineDeployment names too", () => {
    const objects = setOf("healthy");

    named(objects, "MachineDeployment").spec.template.spec.infrastructureRef.name = "freelens-capi-healthy-rclml";

    const tree = treeOf(objects, HEALTHY);
    const template = nodeOf<ObjectNode>(
      tree,
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml",
    );

    expect(parentOf(tree, tree.parents.get(template.id) as string)).toBe(
      "KubeadmControlPlane freelens-capi-healthy-d2lgq",
    );
    expect(template.namedBy).toEqual([
      {
        id: "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
        field: "spec.machineTemplate.spec.infrastructureRef",
      },
      {
        id: "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
        field: "spec.template.spec.infrastructureRef",
      },
    ]);
    // The MachineSet alone still names the template that the MachineDeployment named.
    expect(under(treeOutline(tree), "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb")).toContain(
      "  DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)",
    );
  });

  it("that an older MachineSet alone names sits under that MachineSet", () => {
    const objects = setOf("rolling-out");
    const older = named(objects, "MachineSet", "freelens-capi-rolling-out-md-0-t96dp-xkg62");
    const template = structuredClone(named(objects, "DevMachineTemplate", "freelens-capi-rolling-out-md-0-hcxz5"));

    template.metadata.name = "freelens-capi-rolling-out-md-0-older";
    older.spec.template.spec.infrastructureRef.name = template.metadata.name;

    const rows = treeOutline(treeOf([...objects, template], "freelens-capi-rolling-out"));

    expect(under(rows, "MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62").slice(-2)).toEqual([
      "Templates",
      "  DevMachineTemplate freelens-capi-rolling-out-md-0-older (template)",
    ]);
  });

  it("that two MachineDeployments name sits under the first by name, and one that two older MachineSets name under the first of them, whatever the order of the store", () => {
    const objects = setOf("healthy");
    const deployment = named(objects, "MachineDeployment");
    const second = structuredClone(deployment);

    second.metadata.name = "freelens-capi-healthy-md-0-aaaaa";

    const one = treeOf([...objects, second], HEALTHY);
    const other = treeOf([second, ...objects].reverse(), HEALTHY);
    const template = "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-md-0-xp9c7";

    for (const tree of [one, other]) {
      expect(parentOf(tree, tree.parents.get(template) as string)).toBe(
        "MachineDeployment freelens-capi-healthy-md-0-aaaaa",
      );
    }

    // The MachineDeployment of rolling-out names other templates: its two MachineSets name the old ones.
    const rolling = setOf("rolling-out");

    named(rolling, "MachineDeployment").spec.template.spec.infrastructureRef.name =
      "freelens-capi-rolling-out-md-0-next";

    for (const objects of [rolling, [...rolling].reverse()]) {
      const tree = treeOf(objects, "freelens-capi-rolling-out");

      expect(
        parentOf(
          tree,
          tree.parents.get(
            "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-rolling-out-md-0-hcxz5",
          ) as string,
        ),
      ).toBe("MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t");
    }
  });

  it("that the Cluster owns and no object names sits under Other objects, with that reason", () => {
    const objects = setOf("healthy");
    const unused = structuredClone(named(objects, "DevMachineTemplate", "freelens-capi-healthy-md-0-xp9c7"));

    unused.metadata.name = "freelens-capi-healthy-unused";

    const tree = treeOf([...objects, unused], HEALTHY);
    const node = nodeOf<ObjectNode>(
      tree,
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-unused",
    );

    expect(parentOf(tree, node.id)).toBe("Other objects");
    expect(node.placement).toEqual({ by: "reason", reason: { code: "owned-by-cluster", namers: [] } });
  });
});

describe("the objects of a Machine and of a MachineSet (P7)", () => {
  it("whose Machine does not exist yet sit under the MachineSet that made them, by its owner reference with no flag of controller", () => {
    const objects = setOf("healthy");
    const set = named(objects, "MachineSet");
    const owner = { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachineSet", name: set.metadata.name };
    const made = [
      structuredClone(named(objects, "KubeadmConfig", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg")),
      structuredClone(named(objects, "DevMachine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg")),
    ];

    for (const object of made) {
      object.metadata.name = "freelens-capi-healthy-md-0-m9x7h-m5gtb-new";
      object.metadata.ownerReferences = [owner];
    }

    const tree = treeOf([...objects, ...made], HEALTHY);
    const rows = under(treeOutline(tree), "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb");

    expect(rows.filter((row) => row.includes("-new"))).toEqual([
      "DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-new (infrastructure machine)",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-new",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-md-0-m9x7h-m5gtb-new")
        .placement,
    ).toEqual({
      by: "owner",
      owner: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
    });
  });

  it("an infrastructure machine of a pool whose Machine does not exist yet sits under its infrastructure machine pool", () => {
    const objects = setOf("machine-pools").filter(
      (object) => !(object.kind === "Machine" && object.metadata.name === "worker-bpnyd0"),
    );
    const tree = treeOf(objects, "freelens-capi-machine-pools");

    expect(parentOf(tree, "infrastructure.cluster.x-k8s.io/DevMachine/worker-bpnyd0")).toBe(
      "DevMachinePool freelens-capi-machine-pools-mp-0-j85p6 (infrastructure machine pool)",
    );
  });

  it("a Machine sits under its controller by group, kind and name, whatever its label of the name of its MachineSet says", () => {
    const objects = setOf("healthy");
    const machine = named(objects, "Machine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg");

    (machine.metadata.labels as Record<string, string>)["cluster.x-k8s.io/set-name"] = "hash_0123456789abcdef";

    const tree = treeOf(objects, HEALTHY);

    expect(parentOf(tree, machineId(machine.metadata.name))).toBe("MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb");
    // Found by the row of the Machines, the field that the details show, not by the row of the owners after it.
    expect(nodeOf<ObjectNode>(tree, machineId(machine.metadata.name)).placement).toEqual({
      by: "controller",
      owner: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
    });
  });

  it("a Machine of the control plane that its KubeadmControlPlane does not own yet sits under it, by its label", () => {
    const objects = setOf("healthy");
    const machine = named(objects, "Machine", "freelens-capi-healthy-d2lgq-zqlcx");

    delete machine.metadata.ownerReferences;

    const tree = treeOf(objects, HEALTHY);

    expect(parentOf(tree, machineId(machine.metadata.name))).toBe("KubeadmControlPlane freelens-capi-healthy-d2lgq");
    expect(nodeOf<ObjectNode>(tree, machineId(machine.metadata.name)).placement).toEqual({
      by: "label",
      label: "cluster.x-k8s.io/control-plane",
    });
  });

  it("the Machines of the control plane of a Cluster that names no control plane sit under the virtual node Control plane", () => {
    const objects = setOf("without-topology");

    delete named(objects, "Cluster").spec.controlPlaneRef;

    const rows = treeOutline(treeOf(objects, "freelens-capi-without-topology"));

    expect(under(rows, "Control plane")).toEqual([
      "Machine freelens-capi-without-topology-control-plane-jxdks",
      "  DevMachine freelens-capi-without-topology-control-plane-jxdks (infrastructure machine)",
      "  KubeadmConfig freelens-capi-without-topology-control-plane-jxdks",
    ]);
    // Its KubeadmControlPlane, which the Cluster owns and no object names, under Other objects, with the template that
    // it alone names, which has no label of the Cluster (SPEC-0005, "Notes and deviations").
    expect(under(rows, "Other objects")).toEqual([
      "KubeadmControlPlane freelens-capi-without-topology-control-plane",
      "  Templates",
      "    DevMachineTemplate freelens-capi-without-topology-control-plane (template)",
    ]);
  });
});

describe("Other objects, with what it holds by the same rules (P7)", () => {
  const WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
  const SET = "freelens-capi-healthy-md-0-m9x7h-m5gtb";
  // The tree of healthy above Workers, and after them, as the expected trees below share them.
  const HEAD = `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
    Machine freelens-capi-healthy-d2lgq-zqlcx
      DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine)
      KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx
    Templates
      DevMachineTemplate freelens-capi-healthy-rclml (template)
`;
  const TAIL = `
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-healthy
  Health checks
    MachineHealthCheck freelens-capi-healthy-d2lgq
    MachineHealthCheck freelens-capi-healthy-md-0-m9x7h
`;
  // healthy with its worker Machine 2xxxg under Other objects: it holds its DevMachine and its KubeadmConfig, which its
  // references name, and its MachineSet holds the other Machine alone.
  const WORKER_ELSEWHERE = `${HEAD}
  Workers
    MachineDeployment freelens-capi-healthy-md-0-m9x7h
      MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
${TAIL}
  Other objects
    Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
      DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)
      KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
`;

  function withoutOwners(objects: Writable[], kind: string): void {
    delete named(objects, kind, WORKER).metadata.ownerReferences;
  }

  it("holds a worker Machine with no owner references, and under it the DevMachine and the KubeadmConfig that it controls and names", () => {
    const objects = setOf("healthy");

    withoutOwners(objects, "Machine");

    const tree = treeOf(objects, HEALTHY);

    expect(treeOutline(tree)).toEqual(outlineRows(WORKER_ELSEWHERE));
    expect(nodeOf<ObjectNode>(tree, machineId(WORKER)).placement).toEqual({
      by: "reason",
      reason: { code: "no-owner" },
    });
    expect(nodeOf<ObjectNode>(tree, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`).placement).toEqual({
      by: "reference",
      field: "spec.infrastructureRef",
      from: machineId(WORKER),
    });
    expect(nodeOf<ObjectNode>(tree, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`).placement).toEqual({
      by: "reference",
      field: "spec.bootstrap.configRef",
      from: machineId(WORKER),
    });
  });

  it("holds the same when the DevMachine and the KubeadmConfig lost their owner references too, as after a restore", () => {
    const objects = setOf("healthy");

    for (const kind of ["Machine", "DevMachine", "KubeadmConfig"]) withoutOwners(objects, kind);

    const tree = treeOf(objects, HEALTHY);

    expect(treeOutline(tree)).toEqual(outlineRows(WORKER_ELSEWHERE));
    expect(parentOf(tree, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`)).toBe(`Machine ${WORKER}`);
  });

  it("holds a MachineSet whose MachineDeployment is gone, with its Machines, their objects and its templates", () => {
    const objects = setOf("healthy").filter((object) => object.kind !== "MachineDeployment");
    const tree = treeOf(objects, HEALTHY);

    expect(treeOutline(tree)).toEqual(
      outlineRows(`${HEAD}${TAIL}
  Other objects
    MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
      Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
        DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)
        KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
      Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
        DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine)
        KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
`),
    );
    expect(nodeOf<ObjectNode>(tree, `cluster.x-k8s.io/MachineSet/${SET}`).placement).toEqual({
      by: "reason",
      reason: {
        code: "owners-not-in-tree",
        owners: [{ group: "cluster.x-k8s.io", kind: "MachineDeployment", name: "freelens-capi-healthy-md-0-m9x7h" }],
      },
    });
    expect(nodeOf<ObjectNode>(tree, machineId(WORKER)).placement).toEqual({
      by: "controller",
      owner: `cluster.x-k8s.io/MachineSet/${SET}`,
    });
  });

  it("places an owner before what it owns, whatever the order of the rows of their kinds", () => {
    // On machine-pools, an older DevMachinePool, whose MachinePool is gone, and a DevMachine that it owns, whose Machine
    // is gone: the DevMachinePool, of a later row of P7 than the DevMachine, goes first and holds it.
    const objects = setOf("machine-pools");
    const pool = structuredClone(named(objects, "DevMachinePool"));
    const machine = structuredClone(named(objects, "DevMachine", "worker-bpnyd0"));

    pool.metadata.name = "freelens-capi-machine-pools-mp-0-old";
    pool.metadata.ownerReferences = [
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "freelens-capi-machine-pools" },
      {
        apiVersion: "cluster.x-k8s.io/v1beta2",
        kind: "MachinePool",
        name: "freelens-capi-machine-pools-mp-0-gone",
        controller: true,
      },
    ];
    machine.metadata.name = "worker-old";
    machine.metadata.ownerReferences = [
      { apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2", kind: "DevMachinePool", name: pool.metadata.name },
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Machine", name: "worker-old", controller: true },
    ];

    const tree = treeOf([...objects, pool, machine], "freelens-capi-machine-pools");

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "DevMachinePool freelens-capi-machine-pools-mp-0-old (infrastructure machine pool)",
      "  DevMachine worker-old (infrastructure machine)",
    ]);
    expect(nodeOf<ObjectNode>(tree, "infrastructure.cluster.x-k8s.io/DevMachine/worker-old").placement).toEqual({
      by: "owner",
      owner: "infrastructure.cluster.x-k8s.io/DevMachinePool/freelens-capi-machine-pools-mp-0-old",
    });
  });

  it("holds what an object that it holds owns, also an object of a kind that the index lists before the kind of its owner", () => {
    // healthy with the worker Machine 2xxxg under Other objects; the claim of no-status, of the Cluster, owned by that
    // Machine with no flag of controller; and a KubeadmConfig owned by the claim alone, which no Machine names. The
    // claim goes under the Machine by the row of the owners, and the KubeadmConfig under the claim, though the
    // KubeadmConfigs come before the claims in the order of the objects of the Cluster.
    const objects = setOf("healthy");
    const claim = structuredClone(named(setOf("no-status"), "IPAddressClaim"));
    const config = structuredClone(named(objects, "KubeadmConfig", WORKER));

    withoutOwners(objects, "Machine");
    claim.metadata.namespace = HEALTHY;
    claim.spec.clusterName = HEALTHY;
    claim.metadata.ownerReferences = [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Machine", name: WORKER }];
    config.metadata.name = "freelens-capi-healthy-held-by-claim";
    config.metadata.ownerReferences = [
      { apiVersion: "ipam.cluster.x-k8s.io/v1beta2", kind: "IPAddressClaim", name: claim.metadata.name },
    ];

    const tree = treeOf([...objects, claim, config], HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      `Machine ${WORKER}`,
      `  DevMachine ${WORKER} (infrastructure machine)`,
      `  KubeadmConfig ${WORKER}`,
      "  IPAddressClaim freelens-capi-no-status",
      "    KubeadmConfig freelens-capi-healthy-held-by-claim",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-held-by-claim")
        .placement,
    ).toEqual({ by: "owner", owner: "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-no-status" });
  });

  it("holds under a template what that template controls, once the templates are placed, when it waited for its other owner", () => {
    // healthy with the MachinePools still loading: a KubeadmConfig that the DevMachineTemplate of the control plane
    // controls, and that a MachinePool owns too, waits while the templates are not placed; a template that the Cluster
    // owns, and that no object names, then goes under Other objects, and the rows place what the templates hold.
    const objects = setOf("healthy");
    const config = structuredClone(named(objects, "KubeadmConfig", WORKER));
    const template = structuredClone(named(objects, "KubeadmConfigTemplate"));

    config.metadata.name = "freelens-capi-healthy-held-by-template";
    config.metadata.ownerReferences = [
      {
        apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
        kind: "DevMachineTemplate",
        name: "freelens-capi-healthy-rclml",
        controller: true,
      },
      { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "MachinePool", name: "freelens-capi-healthy-gone" },
    ];
    template.metadata.name = "freelens-capi-healthy-orphan";
    template.metadata.ownerReferences = [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: HEALTHY }];

    const rows = treeOutline(
      treeOf([...objects, config, template], HEALTHY, { pending: ["cluster.x-k8s.io/MachinePool"] }),
    );

    expect(under(rows, "Templates").slice(0, 2)).toEqual([
      "DevMachineTemplate freelens-capi-healthy-rclml (template)",
      "  KubeadmConfig freelens-capi-healthy-held-by-template",
    ]);
    expect(under(rows, "Other objects")).toEqual(["KubeadmConfigTemplate freelens-capi-healthy-orphan"]);
  });

  // An object of a kind, made from one of the fixtures, in the namespace of healthy, with the label of its Cluster, no
  // owner references and no status, as a case writes it; the claims and the addresses from those of no-status.
  function made(kind: string, name: string): Writable {
    const object = structuredClone(named(setOf(kind.startsWith("IPAddress") ? "no-status" : "healthy"), kind));

    object.metadata = { name, namespace: HEALTHY, labels: { "cluster.x-k8s.io/cluster-name": HEALTHY } };
    delete object.status;
    if (kind === "IPAddressClaim") object.spec.clusterName = HEALTHY;
    if (kind === "IPAddress") delete object.spec.claimRef;
    return object;
  }

  function ownerOf(object: Writable, controller = false) {
    return {
      apiVersion: object.apiVersion,
      kind: object.kind,
      name: object.metadata.name,
      ...(controller ? { controller: true } : {}),
    };
  }

  // The four mechanisms by which the rows place what an object under Other objects holds as a pass of every row over
  // every object places it, each on the smallest set that the review of the first part found it to change.
  it("places in one pass of the row of the owners what an object placed in that pass owns after it: a claim that a MachineSet controls, by its owner", () => {
    // healthy, and an IPAddress with no owner, which goes under Other objects; a MachineSet of the Cluster that the
    // IPAddress owns, with no flag of controller, which the row of the owners places under it; and a claim of the
    // Cluster that the MachineSet controls, which comes after the MachineSets in the order of the objects of the
    // Cluster: the same pass of the row of the owners places it, by its owner, before the row of the claims would
    // place it by its controller, as a pass over every object does (SPEC-0005, "Notes and deviations").
    const address = made("IPAddress", "freelens-capi-healthy-address");
    const set = made("MachineSet", "freelens-capi-healthy-set");
    const claim = made("IPAddressClaim", "freelens-capi-healthy-claim");

    set.metadata.ownerReferences = [ownerOf(address)];
    claim.metadata.ownerReferences = [ownerOf(set, true)];

    const tree = treeOf([...setOf("healthy"), address, set, claim], HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "IPAddress freelens-capi-healthy-address",
      "  MachineSet freelens-capi-healthy-set",
      "    IPAddressClaim freelens-capi-healthy-claim",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-healthy-claim").placement,
    ).toEqual({ by: "owner", owner: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-set" });
  });

  it("leaves to the next pass what an object placed in a pass owns before it: a claim that an IPAddress controls, by its controller", () => {
    // healthy, and a KubeadmControlPlane of the Cluster that the Cluster does not name, which goes under Other
    // objects; an IPAddress that it owns, which the row of the owners places under it; and a claim that the IPAddress
    // controls, which comes before the IPAddresses in the order of the objects of the Cluster: a pass over every object
    // visited the claim before its IPAddress was a node, so the row of the claims places it, by its controller.
    const plane = made("KubeadmControlPlane", "freelens-capi-healthy-other-plane");
    const address = made("IPAddress", "freelens-capi-healthy-address");
    const claim = made("IPAddressClaim", "freelens-capi-healthy-claim");

    address.metadata.ownerReferences = [ownerOf(plane)];
    claim.metadata.ownerReferences = [ownerOf(address, true)];

    const tree = treeOf([...setOf("healthy"), plane, address, claim], HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "KubeadmControlPlane freelens-capi-healthy-other-plane",
      "  IPAddress freelens-capi-healthy-address",
      "    IPAddressClaim freelens-capi-healthy-claim",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-healthy-claim").placement,
    ).toEqual({ by: "controller", owner: "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-healthy-address" });
  });

  it("places what an object under Other objects controls in the order of the objects of the Cluster: of two Machines that name one object, the first in that order holds it", () => {
    // healthy with its MachineSet m5gtb with no owner references, which goes under Other objects with its Machines,
    // 5pzv9 before 2xxxg in the order of the store, both naming one KubeadmConfig that the namespace does not hold, as
    // the case writes them: its row goes under 5pzv9, the first of them in the order of the objects of the Cluster, as
    // a pass over every Machine places it, whatever their names.
    const objects = setOf("healthy");
    const shared = "freelens-capi-healthy-shared";
    const other = `${SET}-5pzv9`;

    delete named(objects, "MachineSet", SET).metadata.ownerReferences;
    for (const machine of [named(objects, "Machine", WORKER), named(objects, "Machine", other)]) {
      machine.spec.bootstrap.configRef.name = shared;
    }

    const store = [
      ...objects.filter((object) => object.kind !== "Machine" || object.metadata.name !== WORKER),
      named(objects, "Machine", WORKER),
    ];
    const tree = treeOf(store, HEALTHY);
    const id = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${shared}`;

    expect(parentOf(tree, id)).toBe(`Machine ${other}`);
    expect(nodeOf<ReferenceNode>(tree, id).namedBy.map((each) => each.id)).toEqual([
      machineId(other),
      machineId(WORKER),
    ]);
  });

  it("reads again, in the row of the claims, the IPAddress that a pass of that row placed: a claim that it controls, by its controller", () => {
    // healthy, and a claim of the Cluster with no owner, whose status.addressRef names an IPAddress: it goes under Other
    // objects, and the row of the claims places that IPAddress under it; the IPAddress, whose spec.claimRef names a
    // second claim; and that second claim, which the IPAddress controls: the row of the claims places it under the
    // IPAddress, by its controller, once it reads the IPAddress that its own pass placed.
    const first = made("IPAddressClaim", "freelens-capi-healthy-claim-a");
    const second = made("IPAddressClaim", "freelens-capi-healthy-claim-b");
    const address = made("IPAddress", "freelens-capi-healthy-address");

    for (const claim of [first, second]) claim.status = { addressRef: { name: address.metadata.name } };
    second.metadata.ownerReferences = [ownerOf(address, true)];
    address.spec.claimRef = { name: second.metadata.name };

    const tree = treeOf([...setOf("healthy"), first, second, address], HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "IPAddressClaim freelens-capi-healthy-claim-a",
      "  IPAddress freelens-capi-healthy-address",
      "    IPAddressClaim freelens-capi-healthy-claim-b",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-healthy-claim-b").placement,
    ).toEqual({ by: "controller", owner: "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-healthy-address" });
  });

  it("places an IPAddress that its claim owns by that owner when the row of the owners places the claim, where P7 places it by the reference of the claim", () => {
    // healthy with the DevMachines refused; the claim of no-status, of the Cluster, controlled by the DevMachine of the
    // worker Machine 2xxxg, its status.addressRef naming the IPAddress of no-status, which the claim controls: the row
    // of the owners places the claim under the row of that DevMachine, which the references of its Machine made, and,
    // in the same pass, the IPAddress under the claim, by its owner, though an earlier row of P7 places an IPAddress
    // by the reference of its claim; its parent is the same (SPEC-0005, "Notes and deviations").
    const claim = made("IPAddressClaim", "freelens-capi-healthy-claim");
    const address = made("IPAddress", "freelens-capi-healthy-address");
    const devMachine = `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`;

    claim.metadata.ownerReferences = [
      { apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2", kind: "DevMachine", name: WORKER, controller: true },
    ];
    claim.status = { addressRef: { name: address.metadata.name } };
    address.metadata.ownerReferences = [ownerOf(claim, true)];

    const tree = treeOf([...setOf("healthy"), claim, address], HEALTHY, {
      failures: { "infrastructure.cluster.x-k8s.io/DevMachine": [REFUSED] },
    });
    const addressId = "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-healthy-address";

    expect(tree.parents.get("ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-healthy-claim")).toBe(devMachine);
    expect(parentOf(tree, addressId)).toBe("IPAddressClaim freelens-capi-healthy-claim");
    expect(nodeOf<ObjectNode>(tree, addressId).placement).toEqual({
      by: "owner",
      owner: "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-healthy-claim",
    });
  });

  it("puts under Other objects an object that a template owns before the templates are placed, and a template that a template there owns beside it, each with the reason that names its owner", () => {
    // healthy, and, as the case writes them: a KubeadmConfig that the DevMachineTemplate of the control plane alone
    // controls, which goes under Other objects before the templates are placed; a KubeadmConfigTemplate that the
    // Cluster owns and that no object names, which goes under Other objects; and a KubeadmConfigTemplate that the latter
    // controls, which the row of the owners does not place, since it places no template after the templates are placed,
    // and which goes beside it. Each says that its owners are not nodes of the tree, naming the template, which is one
    // by then. Cluster API makes neither (SPEC-0005, "Notes and deviations").
    const objects = setOf("healthy");
    const config = made("KubeadmConfig", "freelens-capi-healthy-held-by-template");
    const owner = made("KubeadmConfigTemplate", "freelens-capi-healthy-orphan-owner");
    const owned = made("KubeadmConfigTemplate", "freelens-capi-healthy-orphan-owned");
    const template = named(objects, "DevMachineTemplate", "freelens-capi-healthy-rclml");

    config.metadata.ownerReferences = [ownerOf(template, true)];
    owner.metadata.ownerReferences = [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: HEALTHY }];
    owned.metadata.ownerReferences = [ownerOf(owner, true)];

    const tree = treeOf([...objects, config, owner, owned], HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "KubeadmConfig freelens-capi-healthy-held-by-template",
      "KubeadmConfigTemplate freelens-capi-healthy-orphan-owned",
      "KubeadmConfigTemplate freelens-capi-healthy-orphan-owner",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-held-by-template")
        .placement,
    ).toEqual({
      by: "reason",
      reason: {
        code: "owners-not-in-tree",
        owners: [
          { group: "infrastructure.cluster.x-k8s.io", kind: "DevMachineTemplate", name: "freelens-capi-healthy-rclml" },
        ],
      },
    });
    expect(
      nodeOf<ObjectNode>(tree, "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/freelens-capi-healthy-orphan-owned")
        .placement,
    ).toEqual({
      by: "reason",
      reason: {
        code: "owners-not-in-tree",
        owners: [
          {
            group: "bootstrap.cluster.x-k8s.io",
            kind: "KubeadmConfigTemplate",
            name: "freelens-capi-healthy-orphan-owner",
          },
        ],
      },
    });
    expect(tree.nodes.has(`infrastructure.cluster.x-k8s.io/DevMachineTemplate/${template.metadata.name}`)).toBe(true);
  });

  it("places what each object under Other objects holds in passes over the objects of the Cluster that do not grow with them, reading what the rows read of each object as many times whatever their number (P16)", () => {
    // healthy with more worker Machines like 2xxxg, each with its DevMachine and its KubeadmConfig, all three with no
    // owner references, as after a restore: each Machine goes under Other objects and holds the two objects that it
    // names. Each pass of a row of P7 over the objects of the Cluster reads them from the index once; with every row
    // run again over every object after each object under Other objects, the passes would grow with the Machines. The
    // rows read the references of an object through followedReferencesOf and its owners through ownersOf: from 150
    // to 300 Machines those reads grow as the Machines do, at most twice, where a row that read every node or every
    // object for each object under Other objects would make them four times as many.
    const followed = vi.spyOn(references, "followedReferencesOf");
    const owners = vi.spyOn(objectFields, "ownersOf");
    const reads = new Map<number, { followed: number; owners: number }>();
    const passes = (count: number): number => {
      const objects = setOf("healthy");
      const restored = Array.from({ length: count }, (_, at) => {
        const name = `${WORKER}-${at}`;
        const [machine, infrastructure, config] = ["Machine", "DevMachine", "KubeadmConfig"].map((kind) => {
          const copy = structuredClone(named(objects, kind, WORKER));

          copy.metadata.name = name;
          delete copy.metadata.ownerReferences;
          return copy;
        });

        machine.spec.infrastructureRef.name = name;
        machine.spec.bootstrap.configRef.name = name;
        return [machine, infrastructure, config];
      });
      const source = treeSourceOf([...objects, ...restored.flat()]);
      const index = indexTree(source.clusters, source.objects);
      const byCluster = new CountedReads(index.byCluster);

      followed.mockClear();
      owners.mockClear();

      const outcome = buildTree({ ...index, byCluster }, HEALTHY, HEALTHY);

      reads.set(count, { followed: followed.mock.calls.length, owners: owners.mock.calls.length });
      if (outcome.state !== "found") throw new Error(`No tree: ${outcome.state}`);
      expect(under(treeOutline(outcome.tree), "Other objects")).toEqual(
        restored
          .map(([machine]) => machine.metadata.name)
          .sort()
          .flatMap((name) => [
            `Machine ${name}`,
            `  DevMachine ${name} (infrastructure machine)`,
            `  KubeadmConfig ${name}`,
          ]),
      );
      return byCluster.reads;
    };

    try {
      expect(passes(300)).toBe(passes(150));

      const [few, many] = [reads.get(150), reads.get(300)];

      expect(few?.followed).toBeGreaterThan(150);
      expect(few?.owners).toBeGreaterThan(150);
      expect(many?.followed).toBeLessThanOrEqual(2 * (few?.followed ?? 0));
      expect(many?.owners).toBeLessThanOrEqual(2 * (few?.owners ?? 0));
    } finally {
      followed.mockRestore();
      owners.mockRestore();
    }
  });

  it("leaves out, while the MachineSets load, their Machines and what those Machines own or name, never under Other objects", () => {
    // The DevMachine and the KubeadmConfig of the Machine 2xxxg with no owner references: only that Machine names them.
    const objects = setOf("healthy");

    for (const kind of ["DevMachine", "KubeadmConfig"]) withoutOwners(objects, kind);

    const rows = treeOutline(treeOf(objects, HEALTHY, { pending: ["cluster.x-k8s.io/MachineSet"] }));

    expect(rows.filter((row) => row.text.includes("-m5gtb-"))).toEqual([]);
    expect(rows.some((row) => row.text === "Other objects")).toBe(false);
  });
});

describe("an object of a provider (P7)", () => {
  // The control plane of healthy, as a provider of its own serves it: the kind, its group and its definition changed.
  function withProviderControlPlane(contract: "v1beta1" | "v1beta2") {
    const objects = setOf("healthy");
    const cluster = named(objects, "Cluster");
    const controlPlane = named(objects, "KubeadmControlPlane");
    const machine = named(objects, "Machine", "freelens-capi-healthy-d2lgq-zqlcx");
    const kind = "ExampleControlPlane";

    cluster.spec.controlPlaneRef = { apiGroup: "controlplane.example.test", kind, name: "example" };
    machine.metadata.ownerReferences = [
      { apiVersion: `controlplane.example.test/${contract}`, kind, name: "example", controller: true },
    ];

    const provider: Writable = {
      apiVersion: `controlplane.example.test/${contract}`,
      kind,
      metadata: { name: "example", namespace: HEALTHY, labels: { "cluster.x-k8s.io/cluster-name": HEALTHY } },
      spec:
        contract === "v1beta2"
          ? {
              machineTemplate: {
                spec: { infrastructureRef: controlPlane.spec.machineTemplate.spec.infrastructureRef },
              },
            }
          : {
              machineTemplate: {
                infrastructureRef: {
                  apiVersion: "infrastructure.cluster.x-k8s.io/v1beta1",
                  kind: "DevMachineTemplate",
                  name: "freelens-capi-healthy-rclml",
                },
              },
            },
    };
    const resolution = {
      ...resolved(`controlplane.example.test/${kind}`, "control-plane-example"),
      apiVersion: `controlplane.example.test/${contract}`,
      contract,
    } as const;

    return treeOf([...objects.filter((object) => object !== controlPlane), provider], HEALTHY, {
      resolutions: { [`controlplane.example.test/${kind}`]: resolution },
    });
  }

  it.each(["v1beta2", "v1beta1"] as const)(
    "a control plane at the contract %s has its role, its Machines and its template by the field of its contract",
    (contract) => {
      const tree = withProviderControlPlane(contract);

      expect(under(treeOutline(tree), "ExampleControlPlane example (control plane)")).toEqual([
        "Machine freelens-capi-healthy-d2lgq-zqlcx",
        "  DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine)",
        "  KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx",
        "Templates",
        "  DevMachineTemplate freelens-capi-healthy-rclml (template)",
      ]);
      // The template is read at the version of the contract label of its definition, never at that of `apiVersion`.
      expect(
        nodeOf<ObjectNode>(tree, "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml")
          .namedBy,
      ).toEqual([
        {
          id: "controlplane.example.test/ExampleControlPlane/example",
          field:
            contract === "v1beta2"
              ? "spec.machineTemplate.spec.infrastructureRef"
              : "spec.machineTemplate.infrastructureRef",
        },
      ]);
    },
  );

  it("a bootstrap config of a provider, which a Machine names, sits under that Machine with its role", () => {
    const objects = setOf("healthy");
    const machine = named(objects, "Machine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg");
    const config: Writable = {
      apiVersion: "bootstrap.example.test/v1beta2",
      kind: "ExampleConfig",
      metadata: {
        name: "example-config",
        namespace: HEALTHY,
        labels: { "cluster.x-k8s.io/cluster-name": HEALTHY },
        ownerReferences: [
          { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Machine", name: machine.metadata.name, controller: true },
        ],
      },
      spec: {},
    };

    machine.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.example.test",
      kind: "ExampleConfig",
      name: "example-config",
    };

    const tree = treeOf([...objects, config], HEALTHY, {
      resolutions: {
        "bootstrap.example.test/ExampleConfig": resolved("bootstrap.example.test/ExampleConfig", "bootstrap-example"),
      },
    });

    // The KubeadmConfig that the Machine no longer names comes after them, under the Machine that owns it.
    expect(under(treeOutline(tree), `Machine ${machine.metadata.name}`)).toEqual([
      `DevMachine ${machine.metadata.name} (infrastructure machine)`,
      "ExampleConfig example-config (bootstrap config)",
      `KubeadmConfig ${machine.metadata.name}`,
    ]);
    expect(nodeOf<ObjectNode>(tree, `bootstrap.example.test/ExampleConfig/example-config`).placement).toEqual({
      by: "reference",
      field: "spec.bootstrap.configRef",
      from: machineId(machine.metadata.name),
    });
    expect(
      nodeOf<ObjectNode>(tree, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${machine.metadata.name}`).placement,
    ).toEqual({
      by: "owner",
      owner: machineId(machine.metadata.name),
    });
  });
});

describe("the IPAddressClaims of a Cluster (P7, P21)", () => {
  // The claim and the address of no-status, in the namespace of healthy, the claim naming its Cluster.
  function claimed(owner?: Writable) {
    const objects = setOf("healthy");
    const [claim, address] = ["IPAddressClaim", "IPAddress"].map((kind) =>
      structuredClone(named(setOf("no-status"), kind)),
    );

    for (const object of [claim, address]) object.metadata.namespace = HEALTHY;
    claim.spec.clusterName = HEALTHY;
    if (owner !== undefined) {
      claim.metadata.ownerReferences = [
        { apiVersion: owner.apiVersion, kind: owner.kind, name: owner.metadata.name, controller: true },
      ];
    }
    return [...objects, claim, address];
  }

  it("a claim with no owner sits under Other objects with that reason, its address under it", () => {
    const tree = treeOf(claimed(), HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "IPAddressClaim freelens-capi-no-status",
      "  IPAddress freelens-capi-no-status",
    ]);
    expect(nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-no-status").placement).toEqual({
      by: "reason",
      reason: { code: "no-owner" },
    });
  });

  it("a claim that its infrastructure machine controls sits under it, at seven levels with its address", () => {
    const objects = claimed();
    const devMachine = named(objects, "DevMachine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg");
    const tree = treeOf(claimed(devMachine), HEALTHY);
    const rows = treeOutline(tree);

    expect(under(rows, "DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)")).toEqual([
      "IPAddressClaim freelens-capi-no-status",
      "  IPAddress freelens-capi-no-status",
    ]);
    expect(rows.find((row) => row.text === "IPAddress freelens-capi-no-status")?.depth).toBe(7);
    // Found by the row of the claims, as the contract asks of the infrastructure machine, and its address by its claim.
    expect(nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-no-status").placement).toEqual({
      by: "controller",
      owner: "infrastructure.cluster.x-k8s.io/DevMachine/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
    });
    expect(nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-no-status").placement).toEqual({
      by: "claim",
      field: "spec.claimRef",
    });
  });

  it("a claim holds the IPAddress that its status.addressRef names, by that reference", () => {
    const objects = claimed();

    named(objects, "IPAddressClaim").status = { addressRef: { name: "freelens-capi-no-status" } };

    const tree = treeOf(objects, HEALTHY);

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "IPAddressClaim freelens-capi-no-status",
      "  IPAddress freelens-capi-no-status",
    ]);
    expect(nodeOf<ObjectNode>(tree, "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-no-status").placement).toEqual({
      by: "reference",
      field: "status.addressRef",
      from: "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-no-status",
    });
  });

  it("a claim whose status.addressRef names an IPAddress that its namespace does not hold has a row of it, Not found", () => {
    const objects = claimed().filter((object) => object.kind !== "IPAddress");

    named(objects, "IPAddressClaim").status = { addressRef: { name: "freelens-capi-gone" } };

    const tree = treeOf(objects, HEALTHY);
    const node = nodeOf<ReferenceNode>(tree, "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-gone");

    expect(under(treeOutline(tree), "Other objects")).toEqual([
      "IPAddressClaim freelens-capi-no-status",
      "  IPAddress freelens-capi-gone [not found]",
    ]);
    expect(node.read.state === "pending" ? "pending" : unreadWords(node.read)).toBe(
      "No such object is in the namespace of the Cluster.",
    );
  });

  it("the claim of no-status, which names its Cluster as P21 captures it, sits under Other objects with its address", () => {
    const objects = setOf("no-status");

    expect(named(objects, "IPAddressClaim").spec.clusterName).toBe("freelens-capi-no-status");

    const rows = treeOutline(treeOf(objects, "freelens-capi-no-status"));

    expect(under(rows, "Other objects").slice(-2)).toEqual([
      "IPAddressClaim freelens-capi-no-status",
      "  IPAddress freelens-capi-no-status",
    ]);
  });

  // The set of SPEC-0015, P15, whose whole outline `tree-expectations.ts` writes: here why each object is where it is.
  it("the claims of ip-addresses: by the machine that controls them, by the Cluster that the field or the label alone names, and in no tree with neither", () => {
    const objects = setOf("ip-addresses");
    const tree = treeOf(objects, "freelens-capi-ip-addresses");
    const claimId = (name: string) => `ipam.cluster.x-k8s.io/IPAddressClaim/${name}`;
    const addressId = (name: string) => `ipam.cluster.x-k8s.io/IPAddress/${name}`;
    const devMachine = "infrastructure.cluster.x-k8s.io/DevMachine/freelens-capi-ip-addresses-control-plane-q7m4t";

    for (const name of ["fulfilled", "fulfilled-v6"]) {
      expect(nodeOf<ObjectNode>(tree, claimId(name)).placement, name).toEqual({ by: "controller", owner: devMachine });
    }

    // A claim with the label alone, as the contract still allows, sits with those of the field (SPEC-0015, P5).
    const byLabel = named(objects, "IPAddressClaim", "by-label");

    expect(byLabel.spec.clusterName).toBeUndefined();
    expect(byLabel.metadata.labels?.["cluster.x-k8s.io/cluster-name"]).toBe("freelens-capi-ip-addresses");
    expect(nodeOf<ObjectNode>(tree, claimId("by-label")).placement).toEqual({
      by: "reason",
      reason: { code: "no-owner" },
    });

    // The address that another one's claim does not name is under the claim that it names itself.
    expect(named(objects, "IPAddressClaim", "fulfilled").status.addressRef.name).toBe("fulfilled");
    expect(tree.parents.get(addressId("other"))).toBe(claimId("fulfilled"));

    // A claim of a Cluster that is not there, one of none, the address of a claim that is not there, and the pools.
    for (const id of [claimId("cluster-gone"), claimId("no-cluster"), addressId("orphan")]) {
      expect(tree.nodes.has(id), id).toBe(false);
    }
    expect(objects.filter((object) => object.kind.endsWith("Pool"))).toHaveLength(3);
    expect([...tree.nodes.keys()].filter((id) => /(Address|Prefix)Pool/.test(id))).toEqual([]);
  });

  describe("the provider that the definition of its pool names (SPEC-0015, What the views read; SPEC-0003, P24)", () => {
    const CLAIM = "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-no-status";
    const POOL_KIND = "ipam.test-environment.freelens.app/AddressPool";
    const PROVIDER = "ipam-example";
    const reference = { apiGroup: "ipam.test-environment.freelens.app", kind: "AddressPool", name: "blue" };
    const providers = providersOf(
      source("deployments", [providerDeployment("ipam", "ipam-system", PROVIDER, "False", { reason: "Stopped" })]),
    );

    function claimStatus(pool?: ResolvedPool) {
      const given = treeSourceOf(claimed(), {
        providers,
        ...(pool === undefined ? {} : { pools: { [POOL_KIND]: pool } }),
      });
      const index = indexTree(given.clusters, given.objects);
      const { tree } = buildTree(index, HEALTHY, HEALTHY) as { tree: ClusterTree };

      // The node is drawn whatever its pool is.
      expect(tree.nodes.get(CLAIM)?.form).toBe("object");

      const statuses = evaluateTree(tree, index, CAPTURE, new StatusMemo());
      const address = statuses.get("ipam.cluster.x-k8s.io/IPAddress/freelens-capi-no-status");

      return { claim: statuses.get(CLAIM), address };
    }

    const labelled: ResolvedPool = {
      state: "resolved",
      reference,
      apiVersion: `${reference.apiGroup}/v1alpha1`,
      plural: "addresspools",
      contract: "v1beta2",
      provider: PROVIDER,
      namespaced: true,
    };
    const providerNotes = (status: { status: ObjectStatus } | undefined) =>
      status?.status.notes.filter((note) => note.code === "input-not-given" && note.input === "provider");

    it("marks a claim whose provider has no controller available, and gives it no role and no contract of its pool", () => {
      const { claim } = claimStatus(labelled);

      expect(claim).toMatchObject({
        pending: false,
        status: { freshness: [{ cause: "Controller not available", provider: PROVIDER }] },
        context: { provider: PROVIDER },
      });
      expect([claim?.context.role, claim?.context.contract]).toEqual([undefined, undefined]);
      expect(providerNotes(claim)).toEqual([]);
    });

    it("marks none with a definition that names no provider, which the model notes as not given", () => {
      const { claim } = claimStatus();

      expect([claim?.pending, claim?.status.freshness]).toEqual([false, []]);
      expect(providerNotes(claim)).toHaveLength(1);
    });

    it("holds the marks of the claim back while the definition loads, and those of its address not", () => {
      const { claim, address } = claimStatus({ state: "pending", reference });

      expect([claim?.pending, address?.pending]).toEqual([true, false]);
      expect(
        claimStatus({ state: "unresolved", reference, reason: "not-served", failure: undefined }).claim?.pending,
      ).toBe(false);
    });
  });
});

describe("a claim whose field and whose label name two Clusters (SPEC-0015, P5; P7)", () => {
  it("is in the tree of each, and takes the pause of the Cluster of its field alone", () => {
    const healthy = setOf("healthy");
    const cluster = named(healthy, "Cluster");
    const paused = { ...structuredClone(cluster), metadata: { ...cluster.metadata, name: "other", uid: "other" } };
    const claim = structuredClone(named(setOf("no-status"), "IPAddressClaim"));
    const id = `ipam.cluster.x-k8s.io/IPAddressClaim/${claim.metadata.name}`;

    paused.spec = { ...paused.spec, paused: true };
    claim.metadata.namespace = HEALTHY;

    const marksIn = (name: string, field: string, label: string) => {
      claim.spec.clusterName = field;
      claim.metadata.labels = { "cluster.x-k8s.io/cluster-name": label };

      const source = treeSourceOf([...healthy, paused, claim], { cluster: { namespace: HEALTHY, name } });
      const index = indexTree(source.clusters, source.objects);
      const { tree } = buildTree(index, HEALTHY, name) as { tree: ClusterTree };

      return evaluateTree(tree, index, CAPTURE, new StatusMemo())
        .get(id)
        ?.status.freshness.map((mark) => mark.cause);
    };

    expect(marksIn("other", HEALTHY, "other")).toEqual([]);
    expect(marksIn(HEALTHY, HEALTHY, "other")).toEqual([]);
    expect(marksIn("other", "other", HEALTHY)).toEqual(["Paused"]);
    expect(marksIn(HEALTHY, "other", HEALTHY)).toEqual([]);
  });
});

describe("the ClusterClass and the add-ons (P6, P7)", () => {
  const CLASSES = "freelens-capi-classes";

  function elsewhere(options: TreeSourceOptions = {}) {
    const objects = setOf("healthy");
    const clusterClass = named(objects, "ClusterClass");

    named(objects, "Cluster").spec.topology.classRef.namespace = CLASSES;
    clusterClass.metadata.namespace = CLASSES;
    return { objects, tree: () => treeOf(objects, HEALTHY, { classNamespace: CLASSES, ...options }) };
  }

  it("is read in the namespace that the reference of the Cluster names, its row named with it", () => {
    const tree = elsewhere().tree();

    expect(treeOutline(tree).map((row) => row.text)).toContain("ClusterClass freelens-capi-classes/quick-start");
    expect(nodeOf<ObjectNode>(tree, `cluster.x-k8s.io/ClusterClass/${CLASSES}/quick-start`).namespace).toBe(CLASSES);
  });

  it("is not read when the read of its namespace is refused, in the words of P12 for that namespace", () => {
    const tree = elsewhere({ failures: { "cluster.x-k8s.io/ClusterClass": [REFUSED, REFUSED] } }).tree();
    const node = nodeOf<ReferenceNode>(tree, `cluster.x-k8s.io/ClusterClass/${CLASSES}/quick-start`);

    expect(text(node)).toBe("ClusterClass freelens-capi-classes/quick-start [not read]");
    expect(node.read.state === "pending" ? undefined : unreadWords(node.read)).toBe(
      "Not read. Its kind could not be read in the namespace freelens-capi-classes, which the class reference of the Cluster names.",
    );
    expect(treeOutline(tree).at(-1)?.text).toBe("ClusterClasses [not read]");
  });

  it("gives the root the gates of the class read elsewhere, which the root read without that class leaves out and notes", () => {
    const { objects, tree } = elsewhere();
    const cluster = named(objects, "Cluster");

    named(objects, "ClusterClass").spec.availabilityGates = [{ conditionType: "ExampleGate" }];
    cluster.status.conditions.push({
      type: "ExampleGate",
      status: "False",
      reason: "NotYet",
      message: "",
      lastTransitionTime: "2025-12-31T23:59:44Z",
    });

    const withClass = tree();
    const source = treeSourceOf(objects, { classNamespace: CLASSES });
    const index = indexTree(source.clusters, source.objects);
    const read = evaluateTree(withClass, index, CAPTURE, new StatusMemo()).get(withClass.root.id)?.status;
    // The details read the namespace of the Cluster alone: the class is not read.
    const detailsSource = treeSourceOf(objects, { namespaces: [HEALTHY] });
    const detailsIndex = indexTree(detailsSource.clusters, detailsSource.objects);
    const details = buildTree(detailsIndex, HEALTHY, HEALTHY);
    const without =
      details.state === "found"
        ? evaluateTree(details.tree, detailsIndex, CAPTURE, new StatusMemo()).get(details.tree.root.id)?.status
        : undefined;

    expect(read?.health.health).toBe("Healthy");
    expect(without?.health.health).toBe("Degraded");
    expect(without?.notes).toContainEqual({ code: "input-not-given", input: "clusterClass" });
  });

  it("is not read in the namespace of its Cluster in the words of the namespace of the Cluster, which its reference names by naming none", () => {
    const tree = stateTree("healthy", { failures: { "cluster.x-k8s.io/ClusterClass": [REFUSED] } });
    const node = nodeOf<ReferenceNode>(tree, "cluster.x-k8s.io/ClusterClass/quick-start");

    expect(text(node)).toBe("ClusterClass quick-start [not read]");
    expect(node.read.state === "pending" ? "pending" : unreadWords(node.read)).toBe(
      "Not read. Its kind could not be read in the namespace of the Cluster.",
    );
  });

  it("a ClusterResourceSet that the binding names has a row when its kind cannot be read, or when its namespace does not hold it", () => {
    const tree = stateTree("healthy", {
      failures: { "addons.cluster.x-k8s.io/ClusterResourceSet": [REFUSED] },
    });
    const node = nodeOf<ReferenceNode>(tree, "addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet");

    expect(under(treeOutline(tree), "Add-ons")).toEqual([
      "ClusterResourceSet cni-kindnet [not read]",
      "ClusterResourceSetBinding freelens-capi-healthy",
    ]);
    expect(node.read.state === "pending" ? "pending" : unreadWords(node.read)).toBe(
      "Not read. Its kind could not be read in the namespace of the Cluster.",
    );
    expect(node.placement).toEqual({
      by: "reference",
      field: "spec.bindings.clusterResourceSetName",
      from: "addons.cluster.x-k8s.io/ClusterResourceSetBinding/freelens-capi-healthy",
    });
    expect(treeOutline(tree).at(-1)?.text).toBe("ClusterResourceSets [not read]");

    const gone = treeOf(
      setOf("healthy").filter((object) => object.kind !== "ClusterResourceSet"),
      HEALTHY,
    );

    expect(under(treeOutline(gone), "Add-ons")).toEqual([
      "ClusterResourceSet cni-kindnet [not found]",
      "ClusterResourceSetBinding freelens-capi-healthy",
    ]);
  });

  it("a ClusterResourceSet whose selector a deleting Cluster no longer meets is placed by the binding of the Cluster alone", () => {
    const objects = setOf("deleting");
    const binding = structuredClone(named(setOf("healthy"), "ClusterResourceSetBinding"));

    binding.metadata.name = "freelens-capi-deleting";
    binding.metadata.namespace = "freelens-capi-deleting";
    binding.spec.clusterName = "freelens-capi-deleting";

    const tree = treeOf([...objects, binding], "freelens-capi-deleting");

    expect(under(treeOutline(tree), "Add-ons")).toEqual([
      "ClusterResourceSet cni-kindnet",
      "  ConfigMap cni-kindnet [applied]",
      "ClusterResourceSetBinding freelens-capi-deleting",
    ]);
    expect(nodeOf<ObjectNode>(tree, "addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet").placement).toEqual({
      by: "binding",
    });
  });

  it("two Clusters of one namespace each have their own objects alone", () => {
    const healthy = setOf("healthy");
    const rolling = setOf("rolling-out").filter(
      (object) => !healthy.some((each) => each.kind === object.kind && each.metadata.name === object.metadata.name),
    );

    for (const object of rolling) object.metadata.namespace = HEALTHY;

    const objects = [...healthy, ...rolling];

    expect(treeOutline(treeOf(objects, HEALTHY))).toEqual(outlineRows(EXPECTED_TREES.healthy));
    expect(treeOutline(treeOf(objects, "freelens-capi-rolling-out", {}, HEALTHY))).toEqual(
      outlineRows(EXPECTED_TREES["rolling-out"]),
    );
  });
});

describe("a node that cannot be read (P12)", () => {
  const DEV_CLUSTER = "infrastructure.cluster.x-k8s.io/DevCluster";
  const infrastructure = "infrastructure.cluster.x-k8s.io/DevCluster/freelens-capi-healthy-8fgcf";
  const refused: ReadFailure = {
    refused: true,
    message: "customresourcedefinitions.apiextensions.k8s.io is forbidden",
  };

  it.each([
    [
      "a definition refused",
      {
        resolutions: {
          [DEV_CLUSTER]: {
            state: "unresolved",
            reference: { apiGroup: "", kind: "", name: "" },
            reason: "definition-refused",
            failure: refused,
          },
        },
      },
      "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
    ],
    [
      "a definition with no contract label",
      {
        resolutions: {
          [DEV_CLUSTER]: {
            state: "unresolved",
            reference: { apiGroup: "", kind: "", name: "" },
            reason: "no-known-version",
            failure: undefined,
          },
        },
      },
      "Not read. Its definition names no version of the contract that this extension knows.",
    ],
    [
      "a kind not served",
      {
        resolutions: {
          [DEV_CLUSTER]: {
            state: "unresolved",
            reference: { apiGroup: "", kind: "", name: "" },
            reason: "not-served",
            failure: undefined,
          },
        },
      },
      "Not read. This cluster serves no such kind.",
    ],
    [
      "a version not served",
      { notServed: [DEV_CLUSTER] },
      "Not read. This cluster does not serve this kind at the version that the contract label of its definition names.",
    ],
    [
      "a kind held back",
      { failures: { [DEV_CLUSTER]: [REFUSED] } },
      "Not read. Its kind could not be read in the namespace of the Cluster.",
    ],
  ] as const)("says Not read. and its reason for %s", (_, options, words) => {
    const node = nodeOf<ReferenceNode>(stateTree("healthy", options as TreeSourceOptions), infrastructure);

    expect(node.form).toBe("reference");
    expect(node.read.state === "pending" ? "pending" : unreadWords(node.read)).toBe(words);
  });

  it("says Not read of a kind that the reads never tried, never that the cluster serves no such kind", () => {
    // The reads of healthy as if they had not followed the references to the DevMachineTemplates.
    const source = treeSourceOf(setOf("healthy"));
    const tree = source.objects.tree;

    if (tree === undefined) throw new Error("No kinds of the tree");

    const providers = new Map(tree.providers);

    providers.delete("infrastructure.cluster.x-k8s.io/DevMachineTemplate");

    const outcome = buildTree(
      indexTree(source.clusters, { ...source.objects, tree: { ...tree, providers } }),
      HEALTHY,
      HEALTHY,
    );
    const node = nodeOf<ReferenceNode>(
      (outcome as { tree: ClusterTree }).tree,
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml",
    );

    expect(text(node)).toBe("DevMachineTemplate freelens-capi-healthy-rclml (template) [not read]");
    expect(node.read.state === "pending" ? "pending" : unreadWords(node.read)).toBe(
      "Not read. The tree has not read its kind.",
    );
  });

  it("says of the template of a control plane that the Cluster does not name what the read of its kind says, since the reads follow it", () => {
    const objects = setOf("without-topology");
    const name = "freelens-capi-without-topology";
    const id = `infrastructure.cluster.x-k8s.io/OtherMachineTemplate/${name}-control-plane`;

    delete named(objects, "Cluster").spec.controlPlaneRef;
    named(objects, "KubeadmControlPlane").spec.machineTemplate.spec.infrastructureRef.kind = "OtherMachineTemplate";

    const read = nodeOf<ReferenceNode>(treeOf(objects, name), id);
    const notServed = nodeOf<ReferenceNode>(
      treeOf(objects, name, {
        resolutions: {
          "infrastructure.cluster.x-k8s.io/OtherMachineTemplate": {
            state: "unresolved",
            reference: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "OtherMachineTemplate", name: "" },
            reason: "not-served",
            failure: undefined,
          },
        },
      }),
      id,
    );

    expect(read.read.state === "pending" ? "pending" : unreadWords(read.read)).toBe(
      "No such object is in the namespace of the Cluster.",
    );
    expect(notServed.read.state === "pending" ? "pending" : unreadWords(notServed.read)).toBe(
      "Not read. This cluster serves no such kind.",
    );
  });

  it("says the reason alone for an object that its namespace, which was read, does not hold", () => {
    const objects = setOf("healthy").filter((object) => object.kind !== "DevCluster");
    const node = nodeOf<ReferenceNode>(treeOf(objects, HEALTHY), infrastructure);

    expect(node.read.state === "pending" ? "pending" : unreadWords(node.read)).toBe(
      "No such object is in the namespace of the Cluster.",
    );
  });

  it("the definition of the DevMachines refused: the rows that the Machines make of them, and the node of the kind, which says that its objects are not shown", () => {
    const tree = stateTree("healthy", {
      resolutions: {
        "infrastructure.cluster.x-k8s.io/DevMachine": {
          state: "unresolved",
          reference: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "" },
          reason: "definition-refused",
          failure: refused,
        },
      },
    });
    const rows = treeOutline(tree);
    const kind = nodeOf<KindNode>(tree, "kind:infrastructure.cluster.x-k8s.io/DevMachine");

    expect(rows.filter((row) => row.text.startsWith("DevMachine freelens-")).map((row) => row.text)).toEqual([
      "DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine) [not read]",
      "DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine) [not read]",
      "DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine) [not read]",
    ]);
    expect(rows.at(-1)).toEqual({ depth: 1, text: "DevMachine objects [not read]" });
    expect(kindWords(kind)).toBe(
      "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition. Its objects are not shown, since they are never read.",
    );
  });

  it("the Machines refused: their node, with the rows of the Machines that own the KubeadmConfigs under it, and no DevMachine", () => {
    const tree = stateTree("healthy", { failures: { "cluster.x-k8s.io/Machine": [REFUSED] } });
    const rows = treeOutline(tree);

    expect(under(rows, "Machines [not read]")).toEqual([
      "Machine freelens-capi-healthy-d2lgq-zqlcx [not read]",
      "  KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx",
      "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg [not read]",
      "  KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 [not read]",
      "  KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
    ]);
    expect(rows.some((row) => row.text.startsWith("DevMachine "))).toBe(false);
    expect(kindWords(nodeOf<KindNode>(tree, "kind:cluster.x-k8s.io/Machine"))).toBe(
      "Not read. Its kind could not be read in the namespace of the Cluster. The objects that only the Machines name are not read either, since the tree learns their kinds from them.",
    );

    const config = nodeOf<ObjectNode>(
      tree,
      "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-d2lgq-zqlcx",
    );

    expect(config.placement).toMatchObject({
      by: "reason",
      reason: { code: "owner-not-read", owner: { kind: "Machine", name: "freelens-capi-healthy-d2lgq-zqlcx" } },
    });
  });

  it("the KubeadmControlPlanes refused: the row of the control plane from the reference of the Cluster holds its Machine and what it made before its Machine, and the node of the kind holds none", () => {
    const objects = setOf("healthy");
    const early = structuredClone(named(objects, "KubeadmConfig", "freelens-capi-healthy-d2lgq-zqlcx"));

    early.metadata.name = "freelens-capi-healthy-d2lgq-early";
    early.metadata.ownerReferences = [
      {
        apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
        kind: "KubeadmControlPlane",
        name: "freelens-capi-healthy-d2lgq",
      },
    ];

    const tree = treeOf([...objects, early], HEALTHY, {
      failures: { "controlplane.cluster.x-k8s.io/KubeadmControlPlane": [REFUSED] },
    });
    const rows = treeOutline(tree);

    expect(rows[2]).toEqual({ depth: 1, text: "KubeadmControlPlane freelens-capi-healthy-d2lgq [not read]" });
    expect(under(rows, "KubeadmControlPlane freelens-capi-healthy-d2lgq [not read]")).toEqual([
      "Machine freelens-capi-healthy-d2lgq-zqlcx",
      "  DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine)",
      "  KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx",
      "KubeadmConfig freelens-capi-healthy-d2lgq-early",
    ]);
    expect(under(rows, "KubeadmControlPlanes [not read]")).toEqual([]);
    // The template of its Machines, which no object read names now, sits under Other objects, with the kind that can
    // name it and could not be read.
    expect(
      nodeOf<ObjectNode>(tree, "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml")
        .placement,
    ).toEqual({ by: "reason", reason: { code: "owned-by-cluster", namers: ["KubeadmControlPlanes"] } });
  });

  it("the KubeadmConfigs refused: their rows under their Machines, and the node of their kind with no row, which says its reason alone", () => {
    const tree = stateTree("healthy", { failures: { "bootstrap.cluster.x-k8s.io/KubeadmConfig": [REFUSED] } });
    const rows = treeOutline(tree);

    expect(rows.filter((row) => row.text.startsWith("KubeadmConfig ")).map((row) => row.text)).toEqual([
      "KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx [not read]",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg [not read]",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 [not read]",
    ]);
    expect(under(rows, "KubeadmConfigs [not read]")).toEqual([]);
    expect(kindWords(nodeOf<KindNode>(tree, "kind:bootstrap.cluster.x-k8s.io/KubeadmConfig"))).toBe(
      "Not read. Its kind could not be read in the namespace of the Cluster.",
    );
  });

  it("the ClusterResourceSetBindings refused: the node of their kind, and the entry of cni-kindnet not read, never in no binding", () => {
    const tree = stateTree("healthy", { failures: { "addons.cluster.x-k8s.io/ClusterResourceSetBinding": [REFUSED] } });
    const rows = treeOutline(tree);

    expect(under(rows, "Add-ons")).toEqual(["ClusterResourceSet cni-kindnet", "  ConfigMap cni-kindnet [not read]"]);
    expect(rows.at(-1)?.text).toBe("ClusterResourceSetBindings [not read]");
  });

  it("the MachineSets refused: the Machines under the rows of their MachineSets, under the node of the kind, and a template that an older MachineSet alone could name under Other objects", () => {
    const objects = setOf("healthy");
    const older = structuredClone(named(objects, "DevMachineTemplate", "freelens-capi-healthy-md-0-xp9c7"));

    older.metadata.name = "freelens-capi-healthy-md-0-older";

    const tree = treeOf([...objects, older], HEALTHY, { failures: { "cluster.x-k8s.io/MachineSet": [REFUSED] } });
    const rows = treeOutline(tree);

    expect(under(rows, "MachineSets [not read]")).toEqual([
      "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb [not read]",
      "  Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      "    DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)",
      "    KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      "  Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
      "    DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine)",
      "    KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
    ]);
    expect(
      nodeOf<ObjectNode>(tree, "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-md-0-older")
        .placement,
    ).toEqual({ by: "reason", reason: { code: "owned-by-cluster", namers: ["MachineSets"] } });
  });

  it("the row of an owner of a kind of a provider that cannot be read takes the first role of its kind", () => {
    // On machine-pools, the MachinePool names another DevMachinePool, the Machine of the pool is gone, and the
    // DevMachinePools are refused: the DevMachine that the older pool owns sits under the row of that pool.
    const objects = setOf("machine-pools").filter(
      (object) => !(object.kind === "Machine" && object.metadata.name === "worker-bpnyd0"),
    );

    named(objects, "MachinePool").spec.template.spec.infrastructureRef.name = "freelens-capi-machine-pools-mp-0-new";

    const tree = treeOf(objects, "freelens-capi-machine-pools", {
      failures: { "infrastructure.cluster.x-k8s.io/DevMachinePool": [REFUSED] },
    });

    expect(under(treeOutline(tree), "DevMachinePool objects [not read]")).toEqual([
      "DevMachinePool freelens-capi-machine-pools-mp-0-j85p6 (infrastructure machine pool) [not read]",
      "  DevMachine worker-bpnyd0 (infrastructure machine)",
    ]);
  });

  it("an object that the Cluster owns names among the kinds that could not be read those that can name it alone", () => {
    // On healthy with the Machines refused: a MachineSet without the label of its Cluster, and a KubeadmConfig, each
    // owned by the Cluster alone. No kind names a MachineSet; the Machines and the MachinePools name a bootstrap config.
    const objects = setOf("healthy");
    const set = named(objects, "MachineSet");
    const config = structuredClone(named(objects, "KubeadmConfig", "freelens-capi-healthy-d2lgq-zqlcx"));
    const owner = { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: HEALTHY };

    delete (set.metadata.labels as Record<string, string>)["cluster.x-k8s.io/cluster-name"];
    set.metadata.ownerReferences = [owner];
    config.metadata.name = "freelens-capi-healthy-orphan";
    config.metadata.ownerReferences = [owner];

    const tree = treeOf([...objects, config], HEALTHY, { failures: { "cluster.x-k8s.io/Machine": [REFUSED] } });

    expect(nodeOf<ObjectNode>(tree, `cluster.x-k8s.io/MachineSet/${set.metadata.name}`).placement).toEqual({
      by: "reason",
      reason: { code: "owned-by-cluster", namers: [] },
    });
    expect(
      nodeOf<ObjectNode>(tree, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-orphan").placement,
    ).toEqual({ by: "reason", reason: { code: "owned-by-cluster", namers: ["Machines"] } });
  });

  it("an object of a provider that the Cluster owns names among the kinds that could not be read those that the roles of its kind give", () => {
    // On machine-pools with the Machines refused: the MachinePool names a bootstrap config of a provider, which gives
    // its kind the role of a bootstrap config, and another object of that kind, owned by the Cluster alone, is named
    // by no object. A bootstrap config is named by the Machines and the MachinePools; the Machines could not be read.
    const objects = setOf("machine-pools");
    const pool = named(objects, "MachinePool");
    const kind = "ExampleConfig";
    const config = (name: string, owner: Writable): Writable => ({
      apiVersion: "bootstrap.example.test/v1beta2",
      kind,
      metadata: {
        name,
        namespace: "freelens-capi-machine-pools",
        labels: { "cluster.x-k8s.io/cluster-name": "freelens-capi-machine-pools" },
        ownerReferences: [{ apiVersion: owner.apiVersion, kind: owner.kind, name: owner.metadata.name }],
      },
      spec: {},
    });

    pool.spec.template.spec.bootstrap.configRef = { apiGroup: "bootstrap.example.test", kind, name: "example-pool" };

    const tree = treeOf(
      [...objects, config("example-pool", pool), config("example-orphan", named(objects, "Cluster"))],
      "freelens-capi-machine-pools",
      {
        failures: { "cluster.x-k8s.io/Machine": [REFUSED] },
        resolutions: {
          "bootstrap.example.test/ExampleConfig": resolved("bootstrap.example.test/ExampleConfig", "bootstrap-example"),
        },
      },
    );

    expect(nodeOf<ObjectNode>(tree, "bootstrap.example.test/ExampleConfig/example-pool").role).toBe("bootstrap-config");
    expect(nodeOf<ObjectNode>(tree, "bootstrap.example.test/ExampleConfig/example-orphan").placement).toEqual({
      by: "reason",
      reason: { code: "owned-by-cluster", namers: ["Machines"] },
    });
  });

  it("a kind still loading has its nodes pending, never Unknown, and no node of its kind", () => {
    const tree = stateTree("healthy", { pending: ["bootstrap.cluster.x-k8s.io/KubeadmConfig"] });
    const rows = treeOutline(tree);

    expect(rows.filter((row) => row.text.startsWith("KubeadmConfig ")).map((row) => row.text)).toEqual([
      "KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx [pending]",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg [pending]",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 [pending]",
    ]);
    expect(rows.some((row) => row.text === "KubeadmConfigs [not read]")).toBe(false);
  });

  it("the Machines still loading: the statuses that take them pending, and what they own waiting, never under Other objects", () => {
    const source = treeSourceOf(setOf("healthy"), { pending: ["cluster.x-k8s.io/Machine"] });
    const index = indexTree(source.clusters, source.objects);
    const tree = (buildTree(index, HEALTHY, HEALTHY) as { tree: ClusterTree }).tree;
    const statuses = evaluateTree(tree, index, CAPTURE, new StatusMemo());

    for (const id of [
      tree.root.id,
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
      "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
      "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-healthy-md-0-m9x7h",
    ]) {
      expect(statuses.get(id)?.pending, id).toBe(true);
    }
    expect(treeOutline(tree).filter((row) => /^(Other objects|KubeadmConfig |Machines)/.test(row.text))).toEqual([]);
  });
});

describe("the reads of the kind of an address whose node the tree does not hold (P19, P23)", () => {
  const CORE = "cluster.x-k8s.io";
  const CLASSES = "freelens-capi-classes";
  const OTHER = "freelens-capi-other-classes";

  // The indexes and the tree of the Cluster of a state, from the reads that the case gives.
  function sourced(state: string, objects: readonly Writable[], options: TreeSourceOptions = {}) {
    const name = TREE_CLUSTERS[state];
    const source = treeSourceOf(objects as unknown as KubeObjectData[], {
      cluster: { namespace: name, name },
      ...options,
    });
    const index = indexTree(source.clusters, source.objects);
    const outcome = buildTree(index, name, name);

    if (outcome.state !== "found") throw new Error(`No tree of ${name}`);
    return { index, tree: outcome.tree };
  }

  // healthy, with the class reference of its Cluster naming a namespace of its own, which holds the class.
  function classIn(namespace: string): Writable[] {
    const objects = setOf("healthy");

    named(objects, "Cluster").spec.topology.classRef.namespace = namespace;
    named(objects, "ClusterClass").metadata.namespace = namespace;
    return objects;
  }

  it("are pending while the first load of the kind runs in the namespace where the tree reads it, for the spinner of the details", () => {
    const { index, tree } = sourced("healthy", setOf("healthy"), {
      pending: ["infrastructure.cluster.x-k8s.io/DevMachine"],
    });

    expect(addressKindRead(index, tree, "infrastructure.cluster.x-k8s.io", "DevMachine", HEALTHY)).toEqual({
      state: "pending",
    });
    expect(addressKindRead(index, tree, CORE, "Machine", HEALTHY)).toEqual({ state: "read" });
    // A kind that the reads never tried is not being read.
    expect(addressKindRead(index, tree, "infrastructure.example.test", "ExampleMachine", HEALTHY)).toEqual({
      state: "read",
    });
  });

  it("are never pending in a namespace where the tree does not read the kind, out of the filter of the reads or in it, as the namespace of the class is", () => {
    // The read of the tree holds the namespace of its class in its filter, and loads the Machines in the namespace of
    // the Cluster alone.
    const { index, tree } = sourced("healthy", classIn(CLASSES), { namespaces: [HEALTHY], filter: [CLASSES, HEALTHY] });

    expect(index.objects.reads.filter?.namespaces).toEqual([CLASSES, HEALTHY]);
    expect(addressKindRead(index, tree, CORE, "Machine", "other-namespace")).toEqual({
      state: "not-read",
      noun: "Machines",
    });
    expect(addressKindRead(index, tree, CORE, "Machine", CLASSES)).toEqual({ state: "not-read", noun: "Machines" });
    expect(addressKindRead(index, tree, CORE, "Machine", HEALTHY)).toEqual({ state: "read" });
  });

  it("are never pending for the class in a namespace that its reference no longer names, and pending in the one that it names now while that loads", () => {
    // The class reference moved from the namespace CLASSES to OTHER, whose ClusterClasses still load.
    const { index, tree } = sourced("healthy", classIn(OTHER), {
      classNamespace: OTHER,
      pending: ["cluster.x-k8s.io/ClusterClass"],
    });

    expect(addressKindRead(index, tree, CORE, "ClusterClass", CLASSES)).toEqual({
      state: "not-read",
      noun: "ClusterClasses",
    });
    expect(addressKindRead(index, tree, CORE, "ClusterClass", HEALTHY)).toEqual({
      state: "not-read",
      noun: "ClusterClasses",
    });
    expect(addressKindRead(index, tree, CORE, "ClusterClass", OTHER)).toEqual({ state: "pending" });
  });

  it("read no ClusterClass anywhere for a Cluster that names no class", () => {
    const state = "without-topology";
    const { index, tree } = sourced(state, setOf(state));

    expect(tree.classNamespace).toBeUndefined();
    expect(addressKindRead(index, tree, CORE, "ClusterClass", TREE_CLUSTERS[state])).toEqual({
      state: "not-read",
      noun: "ClusterClasses",
    });
  });

  it("are unread for a kind that the tree could not read where it reads it, as the node of a reference to an object of that kind says, never read", () => {
    const BOOTSTRAP = "bootstrap.cluster.x-k8s.io";
    const refused: ReadFailure = {
      refused: true,
      message: 'kubeadmconfigs.bootstrap.cluster.x-k8s.io is forbidden in "x"',
    };
    const { index, tree } = sourced("healthy", setOf("healthy"), {
      failures: { [`${BOOTSTRAP}/KubeadmConfig`]: [refused] },
    });
    const unread = {
      state: "not-read",
      reason: "kind-not-read",
      failures: [refused],
      namespace: HEALTHY,
      classNamespace: false,
    };

    // A KubeadmConfig that no Machine of the tree names, as the address of one whose Machine is gone gives it.
    expect(addressKindRead(index, tree, BOOTSTRAP, "KubeadmConfig", HEALTHY)).toEqual({ state: "unread", unread });
    // The node of the KubeadmConfig that a Machine of the tree names says the same.
    expect(
      (tree.nodes.get(`${BOOTSTRAP}/KubeadmConfig/${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`) as ReferenceNode).read,
    ).toEqual(unread);
    // Every kind alike: the Machines refused, and a kind of a provider whose definition could not be read.
    const machines = sourced("healthy", setOf("healthy"), { failures: { [`${CORE}/Machine`]: [REFUSED] } });

    expect(addressKindRead(machines.index, machines.tree, CORE, "Machine", HEALTHY)).toEqual({
      state: "unread",
      unread: { ...unread, failures: [REFUSED] },
    });

    const definition: ReadFailure = {
      refused: true,
      message: "customresourcedefinitions.apiextensions.k8s.io is forbidden",
    };
    const devMachines = sourced("healthy", setOf("healthy"), {
      resolutions: {
        "infrastructure.cluster.x-k8s.io/DevMachine": {
          state: "unresolved",
          reference: { apiGroup: "", kind: "", name: "" },
          reason: "definition-refused",
          failure: definition,
        },
      },
    });

    expect(
      addressKindRead(devMachines.index, devMachines.tree, "infrastructure.cluster.x-k8s.io", "DevMachine", HEALTHY),
    ).toEqual({ state: "unread", unread: { ...unread, reason: "definition-refused", failures: [definition] } });
  });

  it("are unread for the class refused in the namespace that the class reference of the Cluster names, with that namespace", () => {
    const { index, tree } = sourced("healthy", classIn(CLASSES), {
      classNamespace: CLASSES,
      failures: { [`${CORE}/ClusterClass`]: [REFUSED] },
    });

    expect(addressKindRead(index, tree, CORE, "ClusterClass", CLASSES)).toEqual({
      state: "unread",
      unread: {
        state: "not-read",
        reason: "kind-not-read",
        failures: [REFUSED],
        namespace: CLASSES,
        classNamespace: true,
      },
    });
  });

  it("are read for a kind read there that holds no such object, which the details say is not in the tree", () => {
    const { index, tree } = sourced("healthy", setOf("healthy"));

    expect(addressKindRead(index, tree, "bootstrap.cluster.x-k8s.io", "KubeadmConfig", HEALTHY)).toEqual({
      state: "read",
    });
    expect(addressKindRead(index, tree, CORE, "Machine", HEALTHY)).toEqual({ state: "read" });
  });
});

describe("a ClusterResourceSet in the trees of the Clusters of its namespace (SPEC-0014, P5, P6)", () => {
  const STALE = "addons.cluster.x-k8s.io/ClusterResourceSet/stale";

  // The tree of a Cluster of the objects `add-on-states`, with the health of `stale` in it.
  function addOnTree(objects: readonly KubeObjectData[], name: string, options: TreeSourceOptions = {}) {
    const source = treeSourceOf(objects, { cluster: { namespace: ADD_ON_NAMESPACE, name }, ...options });
    const index = indexTree(source.clusters, source.objects);
    const outcome = buildTree(index, ADD_ON_NAMESPACE, name);

    if (outcome.state !== "found") throw new Error(`No tree of ${name}: ${outcome.state}`);

    const status = evaluateTree(outcome.tree, index, CAPTURE, new StatusMemo()).get(STALE)?.status;

    return { tree: outcome.tree, health: status?.health.health };
  }

  it("is Healthy in every tree while a Cluster that it no longer selects is short of a resource", () => {
    const left = addOnTree(addOnObjects(), ADD_ON_CLUSTERS.c);

    expect(under(treeOutline(left.tree), "Add-ons")).toEqual([
      "ClusterResourceSet stale",
      "  ConfigMap network-manifests [in no binding]",
      `ClusterResourceSetBinding ${ADD_ON_CLUSTERS.c}`,
    ]);
    expect(nodeOf<ObjectNode>(left.tree, STALE).placement).toEqual({ by: "binding" });
    expect(left.health).toBe("Healthy");

    const selected = addOnTree(addOnObjects(), ADD_ON_CLUSTERS.a);

    expect(nodeOf<ObjectNode>(selected.tree, STALE).placement).toEqual({ by: "selector" });
    expect(selected.health).toBe("Healthy");
  });

  it("is Degraded once it selects that Cluster too, in every tree", () => {
    const objects = addOnObjects();
    const set = objects.find((object) => object.kind === "ClusterResourceSet" && object.metadata.name === "stale");
    const other = objects.find((object) => object.kind === "Cluster" && object.metadata.name === ADD_ON_CLUSTERS.c);
    const { matchLabels } = set?.spec?.clusterSelector as { matchLabels: Record<string, string> };

    if (other === undefined) throw new Error("No Cluster that stale left");
    other.metadata.labels = { ...other.metadata.labels, ...matchLabels };

    const { tree, health } = addOnTree(objects, ADD_ON_CLUSTERS.c);

    expect(nodeOf<ObjectNode>(tree, STALE).placement).toEqual({ by: "selector" });
    expect(health).toBe("Degraded");
    expect(addOnTree(objects, ADD_ON_CLUSTERS.a).health).toBe("Degraded");
  });

  it("is Healthy when the Cluster of the binding that is short is gone", () => {
    const objects = addOnObjects().filter(
      (object) => object.kind !== "Cluster" || object.metadata.name !== ADD_ON_CLUSTERS.c,
    );

    expect(addOnTree(objects, ADD_ON_CLUSTERS.a).health).toBe("Healthy");
  });

  // A load of the Clusters that failed keeps the rows that the store held, so the tree of a Cluster is still there, and
  // a Cluster that those rows lack may exist: the model is told nothing of its reach (SPEC-0014, P6, point 2).
  it("is Degraded when the Cluster of the binding that is short is not among the rows kept by a read that failed", () => {
    const objects = addOnObjects().filter(
      (object) => object.kind !== "Cluster" || object.metadata.name !== ADD_ON_CLUSTERS.c,
    );
    const failure: ReadFailure = { refused: false, message: "the server is currently unable to handle the request" };
    const held = { failures: { "cluster.x-k8s.io/Cluster": [failure] } };

    expect(addOnTree(objects, ADD_ON_CLUSTERS.a, held).health).toBe("Degraded");
  });
});

describe("the status of each node (P16; SPEC-0003, What it takes and returns)", () => {
  const objects = setOf("healthy");
  const source = treeSourceOf(objects);
  const index = indexTree(source.clusters, source.objects);
  const tree = (buildTree(index, HEALTHY, HEALTHY) as { tree: ClusterTree }).tree;
  const statuses = evaluateTree(tree, index, CAPTURE, new StatusMemo());
  const cluster = named(objects, "Cluster");
  const checks = objects.filter((object) => object.kind === "MachineHealthCheck");
  const machines = (prefix: string) =>
    objects.filter((object) => object.kind === "Machine" && object.metadata.name.startsWith(prefix));
  const statusAt = (id: string) => statuses.get(id)?.status;
  const expected = (object: Writable, context: Omit<StatusContext, "now">) =>
    statusOf(object, { now: CAPTURE, ...context });

  it.each([
    [
      "a MachineSet: its Machines, its Cluster and the MachineHealthChecks",
      "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
      () => ({ cluster, healthChecks: checks, machines: machines("freelens-capi-healthy-md-0-m9x7h-m5gtb-") }),
    ],
    [
      "a MachineDeployment: the Machines of its MachineSets",
      "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
      () => ({ cluster, healthChecks: checks, machines: machines("freelens-capi-healthy-md-0-m9x7h-") }),
    ],
    [
      "a KubeadmControlPlane: its Machines and the role, the contract and the provider of its reference",
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
      () => ({
        cluster,
        healthChecks: checks,
        machines: machines("freelens-capi-healthy-d2lgq-"),
        role: "control-plane",
        contract: "v1beta2",
        provider: "control-plane-kubeadm",
      }),
    ],
    [
      "a KubeadmConfig: the Machine that owns it",
      "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-d2lgq-zqlcx",
      () => ({ cluster, healthChecks: checks, machines: machines("freelens-capi-healthy-d2lgq-zqlcx") }),
    ],
    [
      "an infrastructure machine: its Machine, its role, its contract and its provider",
      "infrastructure.cluster.x-k8s.io/DevMachine/freelens-capi-healthy-d2lgq-zqlcx",
      () => ({
        cluster,
        healthChecks: checks,
        machines: machines("freelens-capi-healthy-d2lgq-zqlcx"),
        role: "infrastructure-machine",
        contract: "v1beta2",
        provider: "infrastructure-docker",
      }),
    ],
    [
      "a ClusterResourceSet: the bindings of the namespace with their Clusters, and no Cluster of its own",
      "addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet",
      () => ({
        healthChecks: checks,
        bindings: [
          {
            binding: named(objects, "ClusterResourceSetBinding") as never,
            cluster: cluster as never,
            reached: true,
          },
        ],
      }),
    ],
    [
      "a MachineHealthCheck: the Machines that its targets name",
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-healthy-md-0-m9x7h",
      () => ({ cluster, healthChecks: checks, machines: machines("freelens-capi-healthy-md-0-m9x7h-") }),
    ],
  ] as const)("is that of the model for %s", (_, id, context) => {
    // The context that the tree gives, input by input, and the result of the model with it.
    expect(statuses.get(id)?.context).toEqual({ now: CAPTURE, ...context() });
    expect(statusAt(id)).toEqual(expected(named(objects, id.split("/")[1], id.split("/")[2]), context() as never));
  });

  it("is that of the list of the health checks for a check, also when a target lost the label of its Cluster since the last pass (SPEC-0013, P13)", () => {
    const id = "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-healthy-md-0-m9x7h";
    const lost = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
    const changed = structuredClone(objects);

    delete (named(changed, "Machine", lost).metadata.labels as Record<string, string>)["cluster.x-k8s.io/cluster-name"];

    const after = treeSourceOf(changed);
    const afterIndex = indexTree(after.clusters, after.objects);
    const afterTree = (buildTree(afterIndex, HEALTHY, HEALTHY) as { tree: ClusterTree }).tree;
    const node = evaluateTree(afterTree, afterIndex, CAPTURE, new StatusMemo()).get(id);
    const check = named(changed, "MachineHealthCheck", "freelens-capi-healthy-md-0-m9x7h");
    const row = healthCheckRowOf(afterIndex.context, check as never, CAPTURE, new StatusMemo());

    expect(check.status).toMatchObject({ targets: expect.arrayContaining([lost]) });
    expect(node?.context.machines?.map((machine) => machine.metadata?.name)).not.toContain(lost);
    expect(node?.context.machines?.length).toBe((check.status as { targets: string[] }).targets.length - 1);
    // The index of the tree holds the Clusters beside the one of the lists, so the notes of the row alone miss them.
    expect(node?.status.health).toEqual(row.status.health);
    expect(node?.status.activities).toEqual(row.status.activities);
  });

  it("is that of the model for the Cluster, with the context that its row and its details give it", () => {
    const details = clusterContextOf(index.context, cluster as never, CAPTURE, new StatusMemo());

    expect(statusAt(tree.root.id)).toEqual(statusOf(cluster, details.context));
    expect(statuses.get(tree.root.id)?.key).toBe(details.key);
    expect(statuses.get(tree.root.id)?.pending).toBe(false);
  });

  it("is kept under a key that changes with the version of an object of its context, and with nothing else", () => {
    const set = "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb";
    const changed = structuredClone(objects);
    const machine = named(changed, "Machine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg");

    machine.metadata.uid = "uid-1";
    machine.metadata.resourceVersion = "7";

    const after = treeSourceOf(changed);
    const afterIndex = indexTree(after.clusters, after.objects);
    const afterTree = (buildTree(afterIndex, HEALTHY, HEALTHY) as { tree: ClusterTree }).tree;
    const afterStatuses = evaluateTree(afterTree, afterIndex, CAPTURE, new StatusMemo());

    expect(afterStatuses.get(set)?.key).not.toBe(statuses.get(set)?.key);
    expect(afterStatuses.get(set)?.key).toContain("uid-1@7");

    // A label that changes with no new version changes no key.
    const relabelled = structuredClone(objects);

    (
      named(relabelled, "Machine", "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg").metadata.labels as Record<
        string,
        string
      >
    ).extra = "x";

    const same = treeSourceOf(relabelled);
    const sameIndex = indexTree(same.clusters, same.objects);
    const sameTree = (buildTree(sameIndex, HEALTHY, HEALTHY) as { tree: ClusterTree }).tree;

    expect(evaluateTree(sameTree, sameIndex, CAPTURE, new StatusMemo()).get(set)?.key).toBe(statuses.get(set)?.key);
  });

  it("evaluates again only the objects whose context changed", () => {
    const memo = new StatusMemo();

    evaluateTree(tree, index, CAPTURE, memo);

    const first = memo.computed;

    evaluateTree(tree, index, CAPTURE + 1000, memo);
    expect(memo.computed).toBe(first);
  });
});

describe("the indexes and the tree, built once for each change of what they read (P16)", () => {
  it("are built again when the version of an object changes, and for nothing else", () => {
    const builds = new TreeBuilds();
    const objects = setOf("healthy");
    const source = treeSourceOf(objects);

    builds.treeOf(source.clusters, source.objects, HEALTHY, HEALTHY);
    builds.treeOf(source.clusters, source.objects, HEALTHY, HEALTHY);
    builds.treeOf(source.clusters, { ...source.objects }, HEALTHY, HEALTHY);
    expect(builds.built).toBe(1);

    const changed = structuredClone(objects);

    named(changed, "Machine", "freelens-capi-healthy-d2lgq-zqlcx").metadata.resourceVersion = "9";

    const next = treeSourceOf(changed);

    builds.treeOf(next.clusters, { ...next.objects, reads: source.objects.reads }, HEALTHY, HEALTHY);
    expect(builds.built).toBe(2);
    builds.treeOf(next.clusters, { ...next.objects, reads: source.objects.reads }, HEALTHY, HEALTHY);
    expect(builds.built).toBe(2);
    expect(treeKeyOf("cluster.x-k8s.io/Machine")).toBe("/apis/cluster.x-k8s.io/v1beta2/machines");
  });
});
