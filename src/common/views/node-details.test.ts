import { describe, expect, it } from "vitest";
import {
  ADD_ON_CLUSTERS,
  ADD_ON_NAMESPACE,
  ADD_ON_SETS,
  addOnObjects,
} from "../../../integration/__tests__/add-on-objects";
import { TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import {
  operatorOfVersions,
  providerDeployment,
  providersOf,
  READ_NO_DEPLOYMENT,
  REFUSAL,
  source,
} from "../../../test/provider-sources";
import { at, withCondition, withMetadata } from "../../../test/status-objects";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import { hostObjects, ipamObjectsOf, sourceOf } from "../../../test/view-sources";
import { parseConditionMessage } from "../parsers/condition-message";
import { statusOf } from "../status/index";
import { annotationsOf } from "./annotations";
import { messageLines } from "./cluster-details";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import {
  clusterClassRowOf,
  clusterResourceSetRowOf,
  controlPlaneRowOf,
  healthCheckRowOf,
  indexContext,
  ipAddressClaimRowOf,
  listedControlPlanesOf,
  machineDeploymentRowOf,
  machinePoolRowOf,
  machineSetRowOf,
  StatusMemo,
} from "./context";
import { replicasSetBy } from "./control-plane-cells";
import { machineKindOf } from "./machine-pool-cells";
import {
  clusterClassStatusSection,
  clusterResourceSetStatusSection,
  controlPlaneStatusSection,
  controlPlaneTemplateActivities,
  healthCheckStatusSection,
  ipAddressClaimStatusSection,
  machineDeploymentStatusSection,
  machinePoolStatusSection,
  machineSetStatusSection,
  machineStatusSection,
  nodeDetailsOf,
  operatorStatusSection,
  subjectNodes,
} from "./node-details";
import { providerRows } from "./provider-rows";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type {
  ClusterClassObject,
  KubeObjectData,
  MachineDeploymentObject,
  MachinePoolObject,
  MachineSetObject,
} from "../status/index";
import type { MessageLineView } from "./cluster-details";
import type { ClusterTree, NodeStatus, ObjectNode, ReferenceNode } from "./cluster-tree";
import type {
  ContextObjects,
  ControlPlaneRow,
  ListedControlPlane,
  MachineDeploymentRow,
  MachineSetRow,
} from "./context";
import type { ControlPlaneOfNode, Fact, MachinePoolOfNode, NodeDetails, NodeDetailsInputs } from "./node-details";
import type { ReadFailure } from "./read-state";
import type { ResolvedReference } from "./references";

// The cases of SPEC-0005, "Tests", "Unit", `node-details.test.ts` (P17, P20): the sections of each kind, shown or
// hidden; the place of a node and the field that found it, and the reason of each case under Other objects; the
// owners as links to their nodes, and an owner that the tree does not hold as text; the subjects of a message as links
// to their nodes, whatever the number of their kind; the templates of an object as links to their rows; the phase with
// its remark for a Machine and a MachinePool, and with none for a MachineDeployment; the pool of a claim as text with
// its role, and the remediation template of a MachineHealthCheck as text; the reason of an object under the row of an
// owner that cannot be read; the annotations of the kinds of P20 without the one that `kubectl apply` writes, whose
// presence alone they say; and the names of the variables and of the patches of the class, with none of their values.
// And those of a MachinePool, whose sections are those that every view of one shares (SPEC-0010, P1): what its node
// gives them, and its Status section; and those of a KubeadmControlPlane, of a MachineDeployment and of a MachineSet, by
// the same rule (SPEC-0011, P5; SPEC-0009, P7). Last, the activities of a KubeadmControlPlaneTemplate, which is no node
// of the tree (SPEC-0011, P13). A value that the fixtures do not hold is written by the case into a copy of a fixture,
// which the case says.

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    deletionTimestamp?: string;
    ownerReferences?: { apiVersion: string; kind: string; name: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

interface View {
  readonly tree: ClusterTree;
  readonly statuses: ReadonlyMap<string, NodeStatus>;
  readonly memo: StatusMemo;
  // What the tree read, which the details of a node take for the row Tenant (SPEC-0028, P13, P16).
  readonly objects: ContextObjects;
}

const HEALTHY = "freelens-capi-healthy";
const LAST_APPLIED = "kubectl.kubernetes.io/last-applied-configuration";
const REFUSED: ReadFailure = { refused: true, message: 'machines.cluster.x-k8s.io is forbidden in "x"' };

function setOf(state: string): Writable[] {
  return structuredClone(fixtureSet(state)) as unknown as Writable[];
}

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

function viewOf(objects: readonly unknown[], name: string, options: TreeSourceOptions = {}): View {
  const source = treeSourceOf(objects as KubeObjectData[], { cluster: { namespace: name, name }, ...options });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, name, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${name}`);

  const memo = new StatusMemo();

  return {
    tree: outcome.tree,
    statuses: evaluateTree(outcome.tree, index, CAPTURE, memo),
    memo,
    objects: source.objects,
  };
}

function stateView(state: string, options: TreeSourceOptions = {}): View {
  return viewOf(setOf(state), TREE_CLUSTERS[state], options);
}

function detailsOf(view: View, id: string, statusOf?: NodeDetailsInputs["statusOf"]): NodeDetails {
  const node = view.tree.nodes.get(id);

  if (node === undefined || (node.form !== "object" && node.form !== "reference")) throw new Error(`No node ${id}`);

  const status = view.statuses.get(id);
  const conditions =
    status === undefined || node.form !== "object"
      ? undefined
      : view.memo.conditions(node.object, status.context, status.key);

  return nodeDetailsOf(view.tree, node as ObjectNode | ReferenceNode, {
    status,
    conditions,
    context: view.objects,
    ...(statusOf === undefined ? {} : { statusOf }),
  });
}

// With the statuses that the tree computed for every node, as its page gives them.
function detailsWithStatuses(view: View, id: string): NodeDetails {
  return detailsOf(view, id, (each) => view.statuses.get(each));
}

function sections(details: NodeDetails): string[] {
  return [
    ...(details.metadata === undefined ? [] : ["metadata"]),
    "place",
    ...(details.status === undefined ? [] : ["status"]),
    ...(details.unread === undefined ? [] : ["unread"]),
    ...(details.facts.length === 0 ? [] : ["facts"]),
    ...(details.conditions === undefined ? [] : ["conditions"]),
  ];
}

function factOf(details: NodeDetails, name: string): Fact | undefined {
  return details.facts.find((fact) => fact.name === name);
}

const machine = (name: string) => `cluster.x-k8s.io/Machine/${name}`;
const WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";

// The cases of SPEC-0006, "Tests", "Unit", `node-details.test.ts` (P20): the details of a node with the read of the
// providers, the cause Controller not available with the provider and its reason for a Deployment that is not
// available, and, with the read refused, no mark and the note that the availability of the controller is not known.
describe("the read of the providers in the details of a node (SPEC-0006, P20)", () => {
  const down = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False");

  it("say the cause Controller not available with the provider and its reason, from a Deployment that is not available", () => {
    const details = detailsOf(
      stateView("healthy", { providers: providersOf(source("deployments", [down])) }),
      machine(WORKER),
    );

    expect(details.status?.health.stale).toContainEqual(
      expect.objectContaining({ cause: "Controller not available", detail: "cluster-api: MinimumReplicasUnavailable" }),
    );
  });

  it("give no mark with the read refused, and the note that the availability of the controller is not known", () => {
    const view = stateView("healthy", {
      providers: providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] })),
    });
    const details = detailsOf(view, machine(WORKER));

    expect(details.status?.health.stale.map((cause) => cause.cause)).not.toContain("Controller not available");
    expect(view.statuses.get(machine(WORKER))?.status.notes).toContainEqual({
      code: "controller-unknown",
      provider: "cluster-api",
    });
  });
});

describe("the sections of the details of a node (P17)", () => {
  const view = stateView("healthy");

  it("of an object read: its metadata, its place, its status, its facts and its conditions", () => {
    const details = detailsOf(view, "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-healthy-md-0-m9x7h");

    expect(details.title).toBe("MachineHealthCheck: freelens-capi-healthy-md-0-m9x7h");
    expect(sections(details)).toEqual(["metadata", "place", "status", "facts", "conditions"]);
    expect(details.metadata?.namespace).toBe(HEALTHY);
    // No node but that of a Machine carries what the shared sections of a Machine take (SPEC-0008, P1).
    expect(details.machine).toBeUndefined();
  });

  it("of a Machine read: its metadata, its place, its status and its conditions, no fact of its kind, and what the sections that every view of a Machine shares take (SPEC-0008, P1)", () => {
    const details = detailsOf(view, machine(WORKER));

    expect(details.title).toBe(`Machine: ${WORKER}`);
    expect(sections(details)).toEqual(["metadata", "place", "status", "conditions"]);
    expect(details.facts).toEqual([]);
    expect(details.machine).toBeDefined();
  });

  it("of a template: no conditions, the words that its kind has no status, and the nodes that name it as links", () => {
    const details = detailsOf(
      view,
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-md-0-xp9c7",
    );

    expect(sections(details)).toEqual(["metadata", "place", "status", "facts"]);
    expect(factOf(details, "Status")).toEqual({ name: "Status", form: "text", text: "Its kind has no status." });
    expect(factOf(details, "Named by")).toEqual({
      name: "Named by",
      form: "links",
      links: [
        {
          node: "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
          text: "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
          field: "spec.template.spec.infrastructureRef",
        },
        {
          node: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
          text: "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
          field: "spec.template.spec.infrastructureRef",
        },
      ],
    });
  });

  it("of a node that cannot be read: its place, and why, with no metadata, status or conditions", () => {
    const deleting = stateView("deleting");
    const details = detailsOf(
      deleting,
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-deleting-md-0-gq8t7",
    );

    expect(sections(details)).toEqual(["place", "unread", "facts"]);
    expect(details.unread).toEqual({ words: "No such object is in the namespace of the Cluster.", messages: [] });
  });

  it("of a node whose kind still loads: the spinner, and no words yet", () => {
    const loading = stateView("healthy", { pending: ["bootstrap.cluster.x-k8s.io/KubeadmConfig"] });
    const details = detailsOf(loading, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`);

    expect(details.loading).toBe(true);
    expect(details.unread).toBeUndefined();
  });
});

describe("the place of a node (P7, P17)", () => {
  const view = stateView("healthy");

  it("names its role, the object above it as a link and the field by which the tree found it", () => {
    expect(detailsOf(view, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`).place).toEqual({
      role: "infrastructure machine",
      of: { node: machine(WORKER), text: `Machine ${WORKER}` },
      under: undefined,
      by: "spec.infrastructureRef",
      reason: undefined,
    });
    expect(detailsOf(view, machine(WORKER)).place).toEqual({
      role: "Machine",
      of: {
        node: "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb",
        text: "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
      },
      under: undefined,
      by: "its controller",
      reason: undefined,
    });
  });

  it("leaves out the virtual nodes between it and the object above it, and names the one right above it", () => {
    expect(detailsOf(view, "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h").place).toEqual({
      role: "MachineDeployment",
      of: { node: `cluster.x-k8s.io/Cluster/${HEALTHY}`, text: `Cluster ${HEALTHY}` },
      under: "Workers",
      by: "the label cluster.x-k8s.io/cluster-name",
      reason: undefined,
    });
  });

  it("says why an object sits under Other objects", () => {
    const noStatus = stateView("no-status");

    expect(detailsOf(noStatus, "cluster.x-k8s.io/MachineSet/freelens-capi-no-status-set").place).toMatchObject({
      under: "Other objects",
      reason: "It has no owner.",
    });
  });

  it("says why an object sits under the row of an owner that cannot be read", () => {
    const refused = stateView("healthy", { failures: { "cluster.x-k8s.io/Machine": [REFUSED] } });

    expect(detailsOf(refused, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`).place).toEqual({
      role: "KubeadmConfig",
      of: { node: machine(WORKER), text: `Machine ${WORKER}` },
      under: undefined,
      by: undefined,
      reason: `Its owner Machine ${WORKER} is of a kind not read. Not read. Its kind could not be read in the namespace of the Cluster.`,
    });
  });
});

describe("the metadata of a node (P5, P20)", () => {
  it("give an owner that the tree holds as a link to its node, an owner of Cluster API included, the Cluster too", () => {
    const view = stateView("healthy");
    const details = detailsOf(view, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`);

    expect(details.metadata?.owners).toEqual([{ kind: "Machine", name: WORKER, node: machine(WORKER) }]);
    // The Cluster, the root of the tree, whose details the drawer shows as those of a Cluster.
    expect(
      detailsOf(view, "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h").metadata?.owners,
    ).toEqual([{ kind: "Cluster", name: HEALTHY, node: `cluster.x-k8s.io/Cluster/${HEALTHY}` }]);
  });

  it("give an owner that the tree does not hold as text, the IPAM pool of an IPAddress, written by the case", () => {
    const objects = setOf("healthy");
    const [claim, address] = ["IPAddressClaim", "IPAddress"].map((kind) =>
      structuredClone(named(setOf("no-status"), kind)),
    );

    for (const object of [claim, address]) object.metadata.namespace = HEALTHY;
    claim.spec.clusterName = HEALTHY;
    address.metadata.ownerReferences = [
      {
        apiVersion: "ipam.test-environment.freelens.app/v1alpha1",
        kind: "AddressPool",
        name: "freelens-capi-no-status",
      },
    ];

    const details = detailsOf(
      viewOf([...objects, claim, address], HEALTHY),
      "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-no-status",
    );

    expect(details.metadata?.owners).toEqual([
      { kind: "AddressPool", name: "freelens-capi-no-status", node: undefined },
    ]);
    expect(factOf(details, "Address")).toMatchObject({ text: "10.0.0.10" });
    expect(factOf(details, "Prefix")).toMatchObject({ text: "24" });
    expect(factOf(details, "Gateway")).toMatchObject({ text: "10.0.0.1" });
  });

  it("give the annotations of the kinds of P20 in a row of their own, the one that kubectl apply writes left out and its presence said", () => {
    const objects = setOf("healthy");
    const config = named(objects, "KubeadmConfig", WORKER);

    // The annotation that `kubectl apply` writes, holding the spec as applied, written by the case.
    config.metadata.annotations = {
      ...config.metadata.annotations,
      [LAST_APPLIED]: JSON.stringify({ spec: { files: [{ path: "/etc/secret", content: "s3cr3t" }] } }),
    };

    const view = viewOf(objects, HEALTHY);
    const annotations = detailsOf(view, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`).metadata?.annotations;

    expect(annotations).toEqual({
      shown: [
        { key: "cluster.x-k8s.io/cloned-from-groupkind", value: "KubeadmConfigTemplate.bootstrap.cluster.x-k8s.io" },
        { key: "cluster.x-k8s.io/cloned-from-name", value: "freelens-capi-healthy-md-0-2wh2v" },
      ],
      held: [LAST_APPLIED],
    });
    expect(JSON.stringify(annotations)).not.toMatch(/s3cr3t/);
    // A Machine is no kind of P20: the host shows its annotations.
    expect(detailsOf(view, machine(WORKER)).metadata?.annotations).toBeUndefined();
    // An object of a provider is.
    expect(detailsOf(view, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`).metadata?.annotations).toBeDefined();
  });

  it.each([
    ["a KubeadmConfig", "KubeadmConfig", WORKER],
    ["a KubeadmConfigTemplate", "KubeadmConfigTemplate", "freelens-capi-healthy-md-0-2wh2v"],
    ["a KubeadmControlPlane", "KubeadmControlPlane", "freelens-capi-healthy-d2lgq"],
    ["the ClusterClass", "ClusterClass", "quick-start"],
    ["the Cluster", "Cluster", HEALTHY],
    ["the infrastructure cluster of a provider", "DevCluster", "freelens-capi-healthy-8fgcf"],
    ["an infrastructure machine of a provider", "DevMachine", WORKER],
    ["a template of a provider", "DevMachineTemplate", "freelens-capi-healthy-md-0-xp9c7"],
  ])(
    "leave the annotations of %s out of the metadata of the host, in a row of their own, the one that kubectl apply writes held and not shown (P20)",
    (_, kind, name) => {
      const objects = setOf("healthy");
      const object = named(objects, kind, name);

      // The annotation that `kubectl apply` writes, holding the spec as applied, and another one, written by the case.
      object.metadata.annotations = {
        ...object.metadata.annotations,
        [LAST_APPLIED]: JSON.stringify({ spec: { files: [{ path: "/etc/secret", content: "s3cr3t" }] } }),
        "example.test/shown": "yes",
      };

      const view = viewOf(objects, HEALTHY);
      const node = [...view.tree.nodes.values()].find(
        (each) => each.form === "object" && each.kind === kind && each.name === name,
      );
      const annotations = detailsOf(view, node?.id ?? "").metadata?.annotations;

      expect(annotations?.held).toEqual([LAST_APPLIED]);
      expect(annotations?.shown).toContainEqual({ key: "example.test/shown", value: "yes" });
      expect(JSON.stringify(annotations)).not.toMatch(/s3cr3t/);
    },
  );

  it("read whether an object holds that annotation, never its value", () => {
    const object = {
      apiVersion: "v1",
      kind: "Object",
      metadata: {
        name: "a",
        annotations: new Proxy({ [LAST_APPLIED]: "held", other: "shown" } as Record<string, string>, {
          get(target, key) {
            if (key === LAST_APPLIED) throw new Error("the value of the annotation was read");
            return Reflect.get(target, key);
          },
        }),
      },
    } as unknown as KubeObjectData;

    expect(annotationsOf(object)).toEqual({ shown: [{ key: "other", value: "shown" }], held: [LAST_APPLIED] });
  });
});

// The Status section of a Machine (SPEC-0008, "The details", 2; P1), which the details of a Machine show alike in the
// three places: from the row of the Machine, with what its health rests on, `Ready` with its message, and the phase
// with the instant of `status.lastUpdated`.
describe("the Status section of a Machine, from its row (SPEC-0008, The details, 2)", () => {
  const rowOf = (view: View, id: string) => {
    const row = detailsOf(view, id).machine?.row;

    if (row === undefined) throw new Error(`No row of ${id}`);
    return row;
  };

  it("says what the health rests on, the condition with its status, Ready as its summary, and the phase with its remark and the instant at which it last changed", () => {
    const view = stateView("healthy");
    const row = rowOf(view, machine(WORKER));
    const lastUpdated = (row.machine.status as { lastUpdated?: string } | undefined)?.lastUpdated;
    const section = machineStatusSection(row);

    expect(section.pending).toBe(false);
    expect(section.health.mark).toMatchObject({ word: "Healthy" });
    expect(section.restsOn).toEqual({ text: "Ready: True", tooltip: [] });
    expect(section.summary).toMatchObject({ type: "Ready", status: "True" });
    expect(lastUpdated).toMatch(/^\d{4}-/);
    expect(section.phase).toEqual({
      written: "Running",
      deprecated: false,
      remark: "The project tells no software to decide on the phase of a Machine.",
      since: { state: "written", text: lastUpdated },
    });
    // The section of the node of the Machine in the tree carries no such instant: the shared section takes its place.
    expect(detailsOf(view, machine(WORKER)).status?.phase).not.toHaveProperty("since");
  });

  it("keeps Ready with its message for a deleting Machine, to which the model gives no health, with the stage of its deletion among its activities", () => {
    const view = stateView("deleting");
    const deleting = [...view.tree.nodes.values()].find(
      (node) =>
        node.form === "object" && node.kind === "Machine" && node.object.metadata?.deletionTimestamp !== undefined,
    );
    const section = machineStatusSection(rowOf(view, deleting?.id ?? ""));

    expect(section.health.mark).toBeUndefined();
    expect(section.health.none).toBe("deleting");
    expect(section.restsOn.text).toBe("N/A");
    expect(section.summary).toMatchObject({ type: "Ready", status: "False" });
    expect(section.activities.map((activity) => [activity.name, activity.stage?.reason])).toContainEqual([
      "Deleting",
      "WaitingForPreTerminateHook",
    ]);
  });

  it("says a condition that the Machine has not written yet, and gives no phase where the Machine reports none", () => {
    const objects = setOf("healthy");

    named(objects, "Machine", WORKER).status = {};

    const section = machineStatusSection(rowOf(viewOf(objects, HEALTHY), machine(WORKER)));

    expect(section.restsOn.text).toBe("Ready, not written yet");
    expect(section.summary).toBeUndefined();
    expect(section.phase).toBeUndefined();
  });
});

// The Status section of a MachineDeployment (SPEC-0009, "The details", Status; "Pull requests", 2), which the drawer of
// its page shows from the row of the list, with `Available` as the condition that sums it up.
describe("the Status section of a MachineDeployment, from its row (SPEC-0009, The details, Status)", () => {
  function rowOf(
    objects: readonly Writable[],
    change: (deployment: Writable) => void = () => {},
  ): MachineDeploymentRow {
    const source = treeSourceOf(objects as unknown as KubeObjectData[]);
    const deployment = named(objects, "MachineDeployment");

    change(deployment);
    return machineDeploymentRowOf(
      indexContext({ ...source.objects, clusters: source.clusters }),
      deployment as unknown as MachineDeploymentObject,
      CAPTURE,
      new StatusMemo(),
    );
  }

  it("says what the health rests on, Available as the summary, and the phase as written, with no remark and no time", () => {
    const section = machineDeploymentStatusSection(rowOf(setOf("healthy")));

    expect(section.pending).toBe(false);
    expect(section.health.mark).toMatchObject({ word: "Healthy" });
    expect(section.restsOn).toEqual({ text: "Available: True", tooltip: [] });
    expect(section.summary).toMatchObject({ type: "Available", status: "True", reason: "Available" });
    expect(section.activities.map((activity) => activity.name)).toEqual([]);
    expect(section.phase).toEqual({ written: "Running", deprecated: false, remark: undefined });
  });

  it("gives each activity of a rollout with its start, and the phase that no column shows", () => {
    const section = machineDeploymentStatusSection(rowOf(setOf("rolling-out")));

    // Provisioning since the creation of its new Machine, which the model still reads as provisioning.
    expect(section.activities.map((activity) => [activity.name, activity.since])).toEqual([
      ["Provisioning", { state: "written", text: "2025-12-31T23:59:40Z" }],
      ["Rolling out", { state: "written", text: "2025-12-31T23:59:39Z" }],
      ["Scaling down", { state: "written", text: "2025-12-31T23:59:42Z" }],
    ]);
    expect(section.phase?.written).toBe("ScalingDown");
  });

  it("keeps Available with its message for a deleting MachineDeployment, to which the model gives no health", () => {
    const section = machineDeploymentStatusSection(rowOf(setOf("deleting")));

    expect(section.health.mark).toBeUndefined();
    expect(section.health.none).toBe("deleting");
    expect(section.restsOn.text).toBe("N/A");
    expect(section.summary).toMatchObject({ type: "Available", status: "False" });
    expect(section.summary?.lines.map((line) => line.text)).toEqual(["Deletion in progress"]);
    expect(section.activities.map((activity) => activity.name)).toEqual(["Deleting"]);
  });

  it("says a condition that is not written yet, and gives no phase where none is reported", () => {
    const section = machineDeploymentStatusSection(
      rowOf(setOf("healthy"), (deployment) => {
        deployment.status = {};
      }),
    );

    expect(section.restsOn.text).toBe("Available, not written yet");
    expect(section.summary).toBeUndefined();
    expect(section.phase).toBeUndefined();
  });

  // The name of each activity, its message, line by line, and the words beside it.
  const wordsOf = (state: string, change?: (deployment: Writable) => void) =>
    machineDeploymentStatusSection(rowOf(setOf(state), change)).activities.map(({ name, lines, remark }) => ({
      name,
      lines: lines?.map(({ text }) => text),
      remark,
    }));
  const none = { lines: undefined, remark: undefined };

  it("nests under each activity the whole message of its condition, but under Provisioning, which a Machine gives it", () => {
    expect(wordsOf("rolling-out")).toEqual([
      { name: "Provisioning", ...none },
      {
        name: "Rolling out",
        lines: ["Rolling out 2 not up-to-date replicas", "MachineDeployment spec.rolloutAfter expired"],
        remark: undefined,
      },
      { name: "Scaling down", lines: ["Scaling down from 3 to 2 replicas"], remark: undefined },
    ]);
    expect(wordsOf("scaling-up-held")).toEqual([
      { name: "Scaling up", lines: ["Scaling up from 1 to 2 replicas"], remark: undefined },
    ]);
    expect(wordsOf("remediation").find(({ name }) => name === "Remediating")?.lines).toHaveLength(2);
  });

  it("keeps the message of a deletion in its stage, and says it once", () => {
    const section = machineDeploymentStatusSection(rowOf(setOf("deleting")));

    expect(section.activities[0].stage?.lines.map(({ text }) => text)).toEqual(["Deleting 1 Machine"]);
    expect(wordsOf("deleting")).toEqual([{ name: "Deleting", ...none }]);
  });

  it("says what follows from each form of pause, the first line of RollingOut left out of a paused rollout", () => {
    expect(wordsOf("paused")).toEqual([
      {
        name: "Paused",
        lines: ["Cluster spec.paused is set to true"],
        remark: "Nothing of this MachineDeployment is reconciled meanwhile.",
      },
    ]);
    expect(
      wordsOf("rolling-out", (deployment) => {
        deployment.spec.paused = true;
      }).find(({ name }) => name === "Rollout paused"),
    ).toEqual({
      name: "Rollout paused",
      lines: ["MachineDeployment spec.rolloutAfter expired"],
      remark: "Paused by spec.paused of this MachineDeployment. The rollouts stop, and the object still scales.",
    });
  });

  it("has no line for an activity whose condition says nothing", () => {
    const silent = (deployment: Writable) => {
      deployment.status.conditions.find(({ type }: { type: string }) => type === "ScalingUp").message = "";
    };

    expect(wordsOf("scaling-up-held", silent)).toEqual([{ name: "Scaling up", ...none }]);
  });

  it("gives them from the row alone: the Status that the tree makes alike for the nodes of every kind has neither", () => {
    for (const state of ["rolling-out", "paused", "remediation", "scaling-up-held", "machine-pools"]) {
      const view = stateView(state);

      for (const node of view.tree.nodes.values()) {
        if (node.form !== "object") continue;
        for (const activity of detailsOf(view, node.id).status?.activities ?? []) {
          expect(Object.keys(activity), node.id).not.toContain("lines");
          expect(Object.keys(activity), node.id).not.toContain("remark");
        }
      }
    }
  });
});

// What the node of a MachineDeployment gives the sections that every view of one shares, in the place of its facts
// (SPEC-0009, P7).
describe("the node of a MachineDeployment (SPEC-0009, P7)", () => {
  const STATE = "rolling-out";
  const DEPLOYMENT = "cluster.x-k8s.io/MachineDeployment/freelens-capi-rolling-out-md-0-t96dp";
  const BOOTSTRAP = "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/freelens-capi-rolling-out-md-0-zq7j4";
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-rolling-out-md-0-hcxz5";
  const ofNode = (details: NodeDetails) => {
    if (details.machineDeployment === undefined) throw new Error("The node has no MachineDeployment");
    return details.machineDeployment;
  };

  it("gives no facts, and the row that its page builds, from what the tree read and computed", () => {
    for (const options of [{}, { pending: ["cluster.x-k8s.io/Machine"] }]) {
      const source = treeSourceOf(setOf(STATE) as unknown as KubeObjectData[], options);
      const view = stateView(STATE, options);
      const details = detailsOf(view, DEPLOYMENT);
      const { row } = ofNode(details);
      const page = machineDeploymentRowOf(
        indexContext({ ...source.objects, clusters: source.clusters }),
        named(setOf(STATE), "MachineDeployment") as unknown as MachineDeploymentObject,
        CAPTURE,
        new StatusMemo(),
      );

      expect(sections(details)).toEqual(["metadata", "place", "status", "conditions"]);
      expect(details.facts).toEqual([]);
      // The current MachineSet is for the list alone (P2).
      expect({ ...row, inputs: undefined }).toEqual({ ...page, inputs: undefined, current: undefined });
      expect(row.pending).toBe("pending" in options);
      expect(row.status).toBe(view.statuses.get(DEPLOYMENT)?.status);
    }
  });

  it("says which inputs of the model the tree gave it", () => {
    const given = {
      cluster: "given",
      machineSets: "given",
      machines: "given",
      healthChecks: "given",
      controllers: "not-read",
    };
    const inputs = (options: TreeSourceOptions) => ofNode(detailsOf(stateView(STATE, options), DEPLOYMENT)).row.inputs;

    expect(inputs({})).toEqual(given);
    expect(inputs({ providers: providersOf(source("deployments", [])) })).toEqual({ ...given, controllers: "given" });
    expect(inputs({ failures: { "cluster.x-k8s.io/Machine": [REFUSED] } })).toEqual({
      ...given,
      machineSets: "not-read",
      machines: "not-read",
    });
  });

  it("holds the nodes of its two templates, and none for one that it does not name", () => {
    const objects = setOf(STATE);

    named(objects, "MachineDeployment").spec.template.spec.bootstrap = { dataSecretName: "mine" };
    expect(ofNode(detailsOf(stateView(STATE), DEPLOYMENT)).references).toEqual({
      bootstrap: BOOTSTRAP,
      infrastructure: INFRASTRUCTURE,
    });
    expect(ofNode(detailsOf(viewOf(objects, TREE_CLUSTERS[STATE]), DEPLOYMENT)).references).toEqual({
      bootstrap: undefined,
      infrastructure: INFRASTRUCTURE,
    });
  });

  it("hands on what the tree computed for each node, by its identity", () => {
    const view = stateView(STATE);
    const node = view.tree.nodes.get(DEPLOYMENT) as ObjectNode;
    const status = view.statuses.get(DEPLOYMENT);
    const conditions = view.memo.conditions(node.object, status?.context ?? { now: CAPTURE }, status?.key ?? "");
    const given = nodeDetailsOf(view.tree, node, { status, conditions, statusOf: (id) => view.statuses.get(id) });
    const set = "cluster.x-k8s.io/MachineSet/freelens-capi-rolling-out-md-0-t96dp-k525t";

    expect(ofNode(given).statusOf(set)).toBe(view.statuses.get(set));
    expect(ofNode(given).statusOf(set)).toBeDefined();
    expect(ofNode(detailsOf(view, DEPLOYMENT)).statusOf(set)).toBeUndefined();
  });

  it("is that of a MachineDeployment that the tree evaluated alone: no other kind has it, nor one not evaluated yet", () => {
    const view = stateView(STATE);
    const node = view.tree.nodes.get(DEPLOYMENT) as ObjectNode;

    for (const { id, form } of view.tree.nodes.values()) {
      if (form !== "object" || id === DEPLOYMENT || id === view.tree.root.id) continue;
      expect(detailsOf(view, id).machineDeployment, id).toBeUndefined();
    }

    const waiting = nodeDetailsOf(view.tree, node, { status: undefined, conditions: undefined });

    expect(waiting.machineDeployment).toBeUndefined();
    expect(waiting.facts).toEqual([]);
  });
});

// What the node of a MachineSet gives the sections that every view of one shares, in the place of its facts (SPEC-0009,
// P7).
describe("the node of a MachineSet (SPEC-0009, P7)", () => {
  const STATE = "healthy";
  const SET = "cluster.x-k8s.io/MachineSet/freelens-capi-healthy-md-0-m9x7h-m5gtb";
  const BOOTSTRAP = "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/freelens-capi-healthy-md-0-2wh2v";
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-md-0-xp9c7";
  const ofNode = (details: NodeDetails) => {
    if (details.machineSet === undefined) throw new Error("The node has no MachineSet");
    return details.machineSet;
  };

  it("gives no facts, and the row that its page builds but for its owner, from what the tree read and computed", () => {
    for (const options of [{}, { pending: ["cluster.x-k8s.io/Machine"] }]) {
      const objects = setOf(STATE);
      const source = treeSourceOf(objects as unknown as KubeObjectData[], options);
      const view = stateView(STATE, options);
      const details = detailsOf(view, SET);
      const { row } = ofNode(details);
      const { owner, ...page } = machineSetRowOf(
        indexContext({ ...source.objects, clusters: source.clusters }),
        named(objects, "MachineSet") as unknown as MachineSetObject,
        CAPTURE,
        new StatusMemo(),
      );

      expect(owner.state).toBe("given");
      expect(sections(details)).toEqual(["metadata", "place", "status", "conditions"]);
      expect(details.facts).toEqual([]);
      expect({ ...row, inputs: undefined }).toEqual({ ...page, inputs: undefined });
      expect(row).not.toHaveProperty("owner");
      expect(row.pending).toBe("pending" in options);
      expect(row.status).toBe(view.statuses.get(SET)?.status);
    }
  });

  it("says which inputs of the model the tree gave it", () => {
    const given = { cluster: "given", machines: "given", healthChecks: "given", controllers: "not-read" };
    const inputs = (options: TreeSourceOptions) => ofNode(detailsOf(stateView(STATE, options), SET)).row.inputs;

    expect(inputs({})).toEqual(given);
    expect(inputs({ providers: providersOf(source("deployments", [])) })).toEqual({ ...given, controllers: "given" });
    expect(inputs({ failures: { "cluster.x-k8s.io/Machine": [REFUSED] } })).toEqual({ ...given, machines: "not-read" });
  });

  it("holds the nodes of its two templates, which sit under its MachineDeployment, and none for one that it does not name", () => {
    const objects = setOf(STATE);

    named(objects, "MachineSet").spec.template.spec.bootstrap = { dataSecretName: "mine" };
    expect(ofNode(detailsOf(stateView(STATE), SET)).references).toEqual({
      bootstrap: BOOTSTRAP,
      infrastructure: INFRASTRUCTURE,
    });
    expect(ofNode(detailsOf(viewOf(objects, TREE_CLUSTERS[STATE]), SET)).references).toEqual({
      bootstrap: undefined,
      infrastructure: INFRASTRUCTURE,
    });
  });

  it("hands on what the tree computed for each node, by its identity", () => {
    const view = stateView(STATE);
    const node = view.tree.nodes.get(SET) as ObjectNode;
    const status = view.statuses.get(SET);
    const conditions = view.memo.conditions(node.object, status?.context ?? { now: CAPTURE }, status?.key ?? "");
    const given = nodeDetailsOf(view.tree, node, { status, conditions, statusOf: (id) => view.statuses.get(id) });

    expect(ofNode(given).statusOf(SET)).toBe(status);
    expect(ofNode(given).statusOf(SET)).toBeDefined();
    expect(ofNode(detailsOf(view, SET)).statusOf(SET)).toBeUndefined();
  });

  it("is that of a MachineSet that the tree evaluated alone: no other kind has it, nor one not evaluated yet", () => {
    const view = stateView(STATE);
    const node = view.tree.nodes.get(SET) as ObjectNode;

    for (const { id, form } of view.tree.nodes.values()) {
      if (form !== "object" || id === SET || id === view.tree.root.id) continue;
      expect(detailsOf(view, id).machineSet, id).toBeUndefined();
    }

    const waiting = nodeDetailsOf(view.tree, node, { status: undefined, conditions: undefined });

    expect(waiting.machineSet).toBeUndefined();
    expect(waiting.facts).toEqual([]);
  });
});

// The Status section of a MachineSet (SPEC-0009, "The details", Status; "Pull requests", 3), which the drawer of its
// page shows from the row of the list, and which its node of the tree shows from the tree.
describe("the Status section of a MachineSet, from its row (SPEC-0009, The details, Status)", () => {
  function rowOf(objects: readonly Writable[]): MachineSetRow {
    const source = treeSourceOf(objects as unknown as KubeObjectData[]);

    return machineSetRowOf(
      indexContext({ ...source.objects, clusters: source.clusters }),
      named(objects, "MachineSet") as unknown as MachineSetObject,
      CAPTURE,
      new StatusMemo(),
    );
  }

  it.each(["healthy", "scaling-up-held", "machine-states", "kamaji-paused", "deleting", "no-status"])(
    "is that of its node in the tree of its Cluster, for the one of %s",
    (state) => {
      const objects = setOf(state);
      const { name } = named(objects, "MachineSet").metadata;
      const { status } = detailsOf(viewOf(objects, TREE_CLUSTERS[state]), `cluster.x-k8s.io/MachineSet/${name}`);

      const section = machineSetStatusSection(rowOf(objects));

      expect(status).toBeDefined();
      // But for what its activities say beside their marks, which the Status that the tree makes alike for the nodes of
      // every kind does not hold.
      expect({
        ...section,
        activities: section.activities.map(({ lines: _lines, remark: _remark, ...activity }) => activity),
      }).toEqual(status);
    },
  );

  it("nests under Scaling up its message, with the preflight checks, and says what follows from a pause (facts 7 and 9)", () => {
    const wordsOf = (state: string) =>
      machineSetStatusSection(rowOf(setOf(state))).activities.map(({ name, lines, remark }) => ({
        name,
        lines: lines?.flatMap((line) => [line.text, ...line.children.map(({ text }) => text)]),
        remark,
      }));

    expect(wordsOf("scaling-up-held")).toEqual([
      {
        name: "Scaling up",
        lines: [
          "Scaling up from 1 to 2 replicas is blocked because:",
          expect.stringContaining('"ControlPlaneIsStable" preflight check failed'),
          expect.stringContaining('"KubeadmVersionSkew" preflight check failed'),
          expect.stringContaining('"ControlPlaneVersionSkew" preflight check failed'),
        ],
        remark: undefined,
      },
    ]);
    expect(wordsOf("kamaji-paused")).toEqual([
      {
        name: "Paused",
        lines: ["Cluster spec.paused is set to true"],
        remark: "Nothing of this MachineSet is reconciled meanwhile.",
      },
    ]);
  });

  it("says that the health rests on its replicas, with MachinesReady, and gives no summary and no phase", () => {
    const section = machineSetStatusSection(rowOf(setOf("scaling-up-held")));

    expect(section.pending).toBe(false);
    expect(section.health.mark).toMatchObject({ word: "Unhealthy" });
    expect(section.restsOn).toEqual({
      text: "1 of 2 Machines available",
      tooltip: [
        { indentation: 0, text: "1 of 2 Machines available" },
        { indentation: 0, text: "MachinesReady: True, Ready" },
      ],
    });
    // A MachineSet has neither `Available` nor a phase (facts 1 and 7).
    expect(section.summary).toBeUndefined();
    expect(section.phase).toBeUndefined();
    expect(section.activities.map((activity) => [activity.name, activity.since])).toEqual([
      ["Scaling up", { state: "written", text: "2025-12-31T23:59:40Z" }],
    ]);
  });

  it("gives no health to one that is deleting, and why, with its activity", () => {
    const section = machineSetStatusSection(rowOf(setOf("deleting")));

    expect(section.health).toMatchObject({ mark: undefined, none: "deleting" });
    expect(section.restsOn).toEqual({
      text: "N/A",
      tooltip: [{ indentation: 0, text: "No health: it is deleting. The stage of its deletion is in its details." }],
    });
    expect(section.activities.map((activity) => activity.name)).toEqual(["Deleting"]);
  });

  it("shows the deprecated failure of the project when it wrote one", () => {
    const objects = setOf("healthy");

    // No fixture holds one: the case writes it.
    named(objects, "MachineSet").status.deprecated = {
      v1beta1: { failureReason: "InvalidConfiguration", failureMessage: "a template is missing" },
    };
    expect(machineSetStatusSection(rowOf(objects)).failure).toEqual({
      reason: "InvalidConfiguration",
      message: "a template is missing",
    });
    expect(machineSetStatusSection(rowOf(setOf("healthy"))).failure).toBeUndefined();
  });
});

describe("the Status section of a ClusterClass, from its row (SPEC-0012, The details of a ClusterClass, Status)", () => {
  function sectionOf(state: string, name: string, change: (clusterClass: Writable) => void = () => {}) {
    const objects = setOf(state);
    const source = treeSourceOf(objects as unknown as KubeObjectData[]);
    const clusterClass = named(objects, "ClusterClass", name);

    change(clusterClass);
    return clusterClassStatusSection(
      clusterClassRowOf(
        indexContext({ ...source.objects, clusters: source.clusters }),
        clusterClass as unknown as ClusterClassObject,
        CAPTURE,
        new StatusMemo(),
      ),
    );
  }

  it("says what the health rests on, VariablesReady as the summary, no issue and no phase, which a class has not", () => {
    const section = sectionOf("healthy", "quick-start");

    expect(section.pending).toBe(false);
    expect(section.health.mark).toMatchObject({ word: "Healthy" });
    expect(section.restsOn).toEqual({ text: "VariablesReady: True", tooltip: [] });
    expect(section.summary).toMatchObject({ type: "VariablesReady", status: "True", reason: "VariablesReady" });
    expect(section.issues).toEqual([]);
    expect(section.phase).toBeUndefined();
  });

  it("gives the issue of a class whose reference is of an older version, with its whole message, under a healthy summary", () => {
    const section = sectionOf("topology-states", "topology-old-reference");

    expect(section.health.mark).toMatchObject({ word: "Degraded" });
    expect(section.restsOn.text).toBe("VariablesReady: True");
    expect(section.issues).toHaveLength(1);
    expect(JSON.stringify(section.issues)).toContain(
      "KubeadmControlPlaneTemplate topology-old-reference-control-plane: current: v1beta1, latest: v1beta2",
    );
  });

  it("keeps VariablesReady with its reason for a class that is deleting, to which the model gives no health", () => {
    const section = sectionOf("healthy", "quick-start", (clusterClass) => {
      clusterClass.metadata = { ...clusterClass.metadata, deletionTimestamp: "2025-12-31T23:59:50Z" };
    });

    expect(section.health).toMatchObject({ mark: undefined, none: "deleting" });
    expect(section.restsOn.text).toBe("N/A");
    expect(section.summary).toMatchObject({ type: "VariablesReady", status: "True" });
    expect(section.activities.map((activity) => activity.name)).toEqual(["Deleting"]);
  });
});

// What the node of a MachinePool gives the sections that every view of a MachinePool shares, in the place of its facts,
// and the first of them that this module makes, Status (SPEC-0010, P1, P2, P4, P15).
describe("the node of a MachinePool (SPEC-0010, P1)", () => {
  const STATE = "machine-pools";
  const NAME = "freelens-capi-machine-pools-mp-0-th24z";
  const POOL = `cluster.x-k8s.io/MachinePool/${NAME}`;
  const CONFIG = "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-machine-pools-mp-0-p8zd8";
  const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io/DevMachinePool/freelens-capi-machine-pools-mp-0-j85p6";
  const poolOf = (details: NodeDetails): MachinePoolOfNode => {
    if (details.machinePool === undefined) throw new Error("The node has no MachinePool");
    return details.machinePool;
  };
  // A view of the set with its pool changed by the case, and the Status section of that pool.
  const changed = (change: (pool: Writable) => void) => {
    const objects = setOf(STATE);

    change(named(objects, "MachinePool"));
    return viewOf(objects, TREE_CLUSTERS[STATE]);
  };
  const sectionOf = (view: View) => {
    const { row, infrastructure } = poolOf(detailsOf(view, POOL));

    return machinePoolStatusSection(row, machineKindOf(infrastructure));
  };

  it("gives no facts, and the row that its page builds, from what the tree read and computed", () => {
    for (const options of [{}, { pending: ["cluster.x-k8s.io/Machine"] }]) {
      const source = treeSourceOf(setOf(STATE) as unknown as KubeObjectData[], options);
      const view = stateView(STATE, options);
      const details = detailsOf(view, POOL);
      const { row } = poolOf(details);
      const page = machinePoolRowOf(
        indexContext({ ...source.objects, clusters: source.clusters }),
        named(setOf(STATE), "MachinePool") as unknown as MachinePoolObject,
        CAPTURE,
        new StatusMemo(),
      );

      expect(sections(details)).toEqual(["metadata", "place", "status", "conditions"]);
      expect(details.facts).toEqual([]);
      expect({ ...row, inputs: undefined }).toEqual({ ...page, inputs: undefined });
      expect(row.pending).toBe("pending" in options);
      expect(row.status).toBe(view.statuses.get(POOL)?.status);
    }
  });

  it("says which inputs of the model the tree gave it", () => {
    const given = { cluster: "given", machines: "given", healthChecks: "given", controllers: "not-read" };

    expect(poolOf(detailsOf(stateView(STATE), POOL)).row.inputs).toEqual(given);
    expect(
      poolOf(detailsOf(stateView(STATE, { providers: providersOf(source("deployments", [])) }), POOL)).row.inputs,
    ).toEqual({ ...given, controllers: "given" });
    expect(
      poolOf(detailsOf(stateView(STATE, { failures: { "cluster.x-k8s.io/Machine": [REFUSED] } }), POOL)).row.inputs,
    ).toEqual({ ...given, machines: "not-read" });
  });

  it("holds how the tree read its infrastructure pool, and the nodes of the two objects that it names", () => {
    const pool = poolOf(detailsOf(stateView(STATE), POOL));

    expect(pool.infrastructure).toMatchObject({ state: "found", object: { kind: "DevMachinePool" } });
    expect(pool.references).toEqual({ bootstrap: CONFIG, infrastructure: INFRASTRUCTURE });
    // An object that the tree could not read has a node all the same, which says why.
    const refused = poolOf(
      detailsOf(stateView(STATE, { failures: { "infrastructure.cluster.x-k8s.io/DevMachinePool": [REFUSED] } }), POOL),
    );

    expect(refused.infrastructure).toMatchObject({ state: "unread" });
    expect(refused.references.infrastructure).toBe(INFRASTRUCTURE);
    // A pool whose user gave the bootstrap data names no bootstrap config.
    const own = changed((given) => {
      given.spec.template.spec.bootstrap = { dataSecretName: "mine" };
    });

    expect(poolOf(detailsOf(own, POOL)).references).toEqual({ bootstrap: undefined, infrastructure: INFRASTRUCTURE });
  });

  it("hands on what the tree computed for each node, by its identity, and nothing where the caller gives nothing", () => {
    const view = stateView(STATE);
    const node = view.tree.nodes.get(POOL) as ObjectNode;
    const status = view.statuses.get(POOL);
    const conditions = view.memo.conditions(node.object, status?.context ?? { now: CAPTURE }, status?.key ?? "");
    const given = nodeDetailsOf(view.tree, node, { status, conditions, statusOf: (id) => view.statuses.get(id) });

    expect(poolOf(given).statusOf(CONFIG)).toBe(view.statuses.get(CONFIG));
    expect(poolOf(given).statusOf(CONFIG)).toBeDefined();
    expect(poolOf(given).statusOf("none")).toBeUndefined();
    expect(poolOf(detailsOf(view, POOL)).statusOf(CONFIG)).toBeUndefined();
  });

  it("is that of a MachinePool that the tree evaluated alone: no other kind has it, nor a pool that is not evaluated yet", () => {
    const view = stateView("healthy");
    const deployment = detailsOf(view, "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h");
    const pools = stateView(STATE);

    expect(deployment.machinePool).toBeUndefined();
    expect(detailsOf(view, machine(WORKER)).machinePool).toBeUndefined();
    expect(
      nodeDetailsOf(pools.tree, pools.tree.nodes.get(POOL) as ObjectNode, { status: undefined, conditions: undefined })
        .machinePool,
    ).toBeUndefined();
  });

  it("has a Status section that names no summary, with the Machines that are not Ready as its issues, and its phase", () => {
    const section = sectionOf(stateView(STATE));

    expect(section.pending).toBe(false);
    expect(section.health.mark?.word).toBe("Unhealthy");
    expect(section.restsOn).toEqual({ text: "0 of 1 Machines available", tooltip: [] });
    expect(section.summary).toBeUndefined();
    expect(section.issues).toMatchObject([
      { form: "machine", name: "worker-bpnyd0", condition: { type: "Ready", status: "False" } },
    ]);
    expect(section.phase).toEqual({
      written: "ScalingUp",
      deprecated: false,
      remark: "The project tells no software to decide on the phase of a MachinePool.",
    });
  });

  it("says in that section that a deleting pool has no health, and the failure of its deprecated status", () => {
    const deleting = sectionOf(
      changed((pool) => {
        pool.metadata.deletionTimestamp = "2025-12-31T23:59:47Z";
      }),
    );
    const failed = sectionOf(
      changed((pool) => {
        pool.status.deprecated.v1beta1.failureReason = "CreateError";
        pool.status.deprecated.v1beta1.failureMessage = "no capacity";
      }),
    );

    expect(deleting.health.none).toBe("deleting");
    expect(deleting.restsOn).toEqual({
      text: "N/A",
      tooltip: [{ text: "No health: the MachinePool is deleting", indentation: 0 }],
    });
    expect(deleting.activities.map(({ name }) => name)).toEqual(["Deleting"]);
    expect(failed.failure).toEqual({ reason: "CreateError", message: "no capacity" });
    expect(sectionOf(stateView(STATE)).failure).toBeUndefined();
  });
});

// The node of a KubeadmControlPlane (SPEC-0011, P5), whose sections are those of its page.
describe("the node of a KubeadmControlPlane (SPEC-0011, P5)", () => {
  const ID = "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq";
  const TEMPLATE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml";
  const controlPlaneOf = (details: NodeDetails): ControlPlaneOfNode => {
    if (details.controlPlane === undefined) throw new Error("The node has no KubeadmControlPlane");
    return details.controlPlane;
  };

  it("gives no facts, and the row that its page builds, from what the tree read and computed", () => {
    for (const options of [{}, { pending: ["cluster.x-k8s.io/Machine"] }]) {
      const source = treeSourceOf(setOf("healthy") as unknown as KubeObjectData[], options);
      const index = indexContext({ ...source.objects, clusters: source.clusters });
      const [listed] = listedControlPlanesOf(index);
      const view = stateView("healthy", options);
      const details = detailsOf(view, ID);
      const { row } = controlPlaneOf(details);
      const page = controlPlaneRowOf(index, listed, CAPTURE, new StatusMemo());

      expect(sections(details)).toEqual(["metadata", "place", "status", "conditions"]);
      expect(details.facts).toEqual([]);
      expect({ ...row, inputs: undefined }).toEqual({ ...page, inputs: undefined });
      expect(row.pending).toBe("pending" in options);
      expect(row.status).toBe(view.statuses.get(ID)?.status);
      expect(row.cluster).toMatchObject({ state: "named", object: { metadata: { name: HEALTHY } } });
    }
  });

  it("has no Cluster for a control plane that the tree holds by its label and that no Cluster names, as on its page (P2)", () => {
    // healthy, with a second KubeadmControlPlane, a copy of its own under a name that no Cluster names.
    const objects = setOf("healthy");
    const unnamed = structuredClone(named(objects, "KubeadmControlPlane"));

    unnamed.metadata.name = "unnamed-plane";
    objects.push(unnamed);

    const source = treeSourceOf(objects as unknown as KubeObjectData[]);
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const listed = listedControlPlanesOf(index).find(({ object }) => object.metadata.name === "unnamed-plane");
    const page = controlPlaneRowOf(index, listed as ListedControlPlane, CAPTURE, new StatusMemo());
    const view = viewOf(objects, HEALTHY);
    const { row } = controlPlaneOf(detailsOf(view, "controlplane.cluster.x-k8s.io/KubeadmControlPlane/unnamed-plane"));

    expect(row.cluster).toEqual({ state: "unnamed", label: HEALTHY });
    expect(row.cluster).toEqual(page.cluster);
    expect(replicasSetBy(row).answers.map(({ text }) => text)).toEqual(["Not read."]);
    expect(replicasSetBy(row)).toEqual(replicasSetBy(page));
    expect(controlPlaneOf(detailsOf(view, ID)).row.cluster.state).toBe("named");
  });

  it("says which inputs of the model the tree gave it", () => {
    const given = { cluster: "given", machines: "given", healthChecks: "given", controllers: "not-read" };
    const inputsOf = (options?: TreeSourceOptions) =>
      controlPlaneOf(detailsOf(stateView("healthy", options), ID)).row.inputs;

    expect(inputsOf()).toEqual(given);
    expect(inputsOf({ providers: providersOf(source("deployments", [])) })).toEqual({ ...given, controllers: "given" });
    expect(inputsOf({ failures: { "cluster.x-k8s.io/Machine": [REFUSED] } })).toEqual({
      ...given,
      machines: "not-read",
    });
  });

  it("holds the node of the template of its infrastructure machines, read or not, and none where it names none", () => {
    const refused = { failures: { "infrastructure.cluster.x-k8s.io/DevMachineTemplate": [REFUSED] } };
    const objects = setOf("healthy");

    delete named(objects, "KubeadmControlPlane").spec.machineTemplate.spec.infrastructureRef;
    expect(controlPlaneOf(detailsOf(stateView("healthy"), ID)).references).toEqual({ infrastructure: TEMPLATE });
    expect(controlPlaneOf(detailsOf(stateView("healthy", refused), ID)).references).toEqual({
      infrastructure: TEMPLATE,
    });
    expect(controlPlaneOf(detailsOf(viewOf(objects, HEALTHY), ID)).references).toEqual({ infrastructure: undefined });
  });

  it("hands on what the tree computed for its Machines, by the identity of their nodes (P10), and nothing where the caller gives nothing", () => {
    const view = stateView("healthy");
    const node = view.tree.nodes.get(ID) as ObjectNode;
    const status = view.statuses.get(ID);
    const conditions = view.memo.conditions(node.object, status?.context ?? { now: CAPTURE }, status?.key ?? "");
    const given = nodeDetailsOf(view.tree, node, { status, conditions, statusOf: (id) => view.statuses.get(id) });
    const member = machine(WORKER);

    expect(view.statuses.get(member)).toBeDefined();
    expect(controlPlaneOf(given).statusOf(member)).toBe(view.statuses.get(member));
    expect(controlPlaneOf(given).statusOf("none")).toBeUndefined();
    expect(controlPlaneOf(detailsOf(view, ID)).statusOf(member)).toBeUndefined();
  });

  it("is that of a KubeadmControlPlane that the tree evaluated alone: no other kind has it, nor one that is not evaluated yet", () => {
    const view = stateView("healthy");
    const kamaji = detailsOf(
      stateView("kamaji-healthy"),
      "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy",
    );
    const waiting = nodeDetailsOf(view.tree, view.tree.nodes.get(ID) as ObjectNode, {
      status: undefined,
      conditions: undefined,
    });

    expect(kamaji.controlPlane).toBeUndefined();
    expect(kamaji.facts.length).toBeGreaterThan(0);
    expect(detailsOf(view, machine(WORKER)).controlPlane).toBeUndefined();
    expect([waiting.controlPlane, waiting.facts, waiting.loading]).toEqual([undefined, [], true]);
  });
});

describe("the status of a node (P17)", () => {
  it("shows the phase with its remark for a Machine and a MachinePool, and with none for a MachineDeployment", () => {
    const view = stateView("machine-pools");
    const pool = [...view.tree.nodes.values()].find((node) => node.form === "object" && node.kind === "MachinePool");
    const deployment = detailsOf(
      stateView("healthy"),
      "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
    );

    expect(detailsOf(stateView("healthy"), machine(WORKER)).status?.phase).toEqual({
      written: "Running",
      deprecated: false,
      remark: "The project tells no software to decide on the phase of a Machine.",
    });
    expect(detailsOf(view, pool?.id ?? "").status?.phase?.remark).toBe(
      "The project tells no software to decide on the phase of a MachinePool.",
    );
    expect(deployment.status?.phase).toEqual({ written: "Running", deprecated: false, remark: undefined });
  });

  it("names what the health rests on, in the words of its cell Status, and the condition that sums it up", () => {
    const details = detailsOf(stateView("healthy"), machine(WORKER));

    expect(details.status?.restsOn.text).toBe("Ready");
    expect(details.status?.summary).toMatchObject({ type: "Ready", status: "True" });
    expect(details.status?.health.mark?.word).toBe("Healthy");
  });

  it("shows the stage of a deletion", () => {
    const details = detailsOf(stateView("deleting"), machine("freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw"));

    expect(details.status?.activities[0]).toMatchObject({ name: "Deleting", stage: { reason: expect.any(String) } });
  });

  it("tells a pause by the own annotation of an object", () => {
    const objects = setOf("healthy");

    named(objects, "Machine", WORKER).metadata.annotations = { "cluster.x-k8s.io/paused": "" };

    const details = detailsOf(viewOf(objects, HEALTHY), machine(WORKER));

    expect(details.status?.activities.find((activity) => activity.name === "Paused")?.pause).toBe("own");
  });
});

describe("the facts of each kind (P17)", () => {
  const view = stateView("healthy");

  it("of the control plane of a provider: its counters in Machines, its version, and the template that it names as a link to its row", () => {
    const objects = setOf("healthy");
    const plane = named(objects, "KubeadmControlPlane");
    const reference = { apiGroup: "controlplane.example.test", kind: "ExampleControlPlane", name: "example" };

    // No fixture holds one that names a template: the case writes it in the place of the KubeadmControlPlane.
    named(objects, "Cluster").spec.controlPlaneRef = reference;
    objects.splice(objects.indexOf(plane), 1, {
      ...plane,
      apiVersion: "controlplane.example.test/v1beta2",
      kind: reference.kind,
      metadata: { ...plane.metadata, name: reference.name },
    });

    const details = detailsOf(viewOf(objects, HEALTHY), "controlplane.example.test/ExampleControlPlane/example");

    expect(factOf(details, "Machines")).toMatchObject({
      form: "counters",
      counters: expect.arrayContaining([{ label: "desired Machines", count: plane.spec.replicas }]),
      unit: "Machines",
    });
    expect(factOf(details, "Version")).toMatchObject({ text: "v1.37.0" });
    expect(factOf(details, "Templates")).toEqual({
      name: "Templates",
      form: "links",
      links: [
        {
          node: "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml",
          text: "DevMachineTemplate freelens-capi-healthy-rclml",
          field: "spec.machineTemplate.spec.infrastructureRef",
        },
      ],
    });
  });

  it("of a control plane of a provider at the contract v1beta1: the counters of that contract, its available Machines the desired less the unavailable ones", () => {
    // healthy, with a control plane of a provider at the contract v1beta1 in the place of its KubeadmControlPlane, with
    // the counters of that contract alone, as the case writes them, and `spec.machineTemplate`, which a control plane of
    // Machines has (SPEC-0028, P10).
    const objects = setOf("healthy");
    const controlPlane = named(objects, "KubeadmControlPlane");
    const provider: Writable = {
      apiVersion: "controlplane.example.test/v1beta1",
      kind: "ExampleControlPlane",
      metadata: { name: "example", namespace: HEALTHY, labels: { "cluster.x-k8s.io/cluster-name": HEALTHY } },
      spec: { replicas: 3, version: "v1.37.0", machineTemplate: {} },
      status: { replicas: 3, readyReplicas: 3, updatedReplicas: 1, unavailableReplicas: 1 },
    };

    named(objects, "Cluster").spec.controlPlaneRef = {
      apiGroup: "controlplane.example.test",
      kind: "ExampleControlPlane",
      name: "example",
    };

    const example = viewOf([...objects.filter((object) => object !== controlPlane), provider], HEALTHY, {
      resolutions: {
        "controlplane.example.test/ExampleControlPlane": {
          ...resolved("controlplane.example.test/ExampleControlPlane", "control-plane-example"),
          contract: "v1beta1",
        } as ResolvedReference,
      },
    });

    expect(factOf(detailsOf(example, "controlplane.example.test/ExampleControlPlane/example"), "Machines")).toEqual({
      name: "Machines",
      form: "counters",
      counters: [
        { label: "desired Machines", count: 3 },
        { label: "current Machines", count: 3 },
        { label: "ready Machines", count: 3 },
        { label: "available Machines", count: 2 },
        { label: "up to date Machines", count: 1 },
      ],
      unit: "Machines",
    });
  });

  it("of the KamajiControlPlane of kamaji-healthy: its counters in replicas, its version, the version that it reports with its field and the label, and no template (SPEC-0028, P10, P11, P13)", () => {
    const details = detailsOf(
      stateView("kamaji-healthy"),
      "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy",
    );

    expect(factOf(details, "Replicas")).toEqual({
      name: "Replicas",
      form: "counters",
      counters: ["desired", "current", "ready", "available", "up to date"].map((label) => ({ label, count: 1 })),
      unit: "replicas",
    });
    expect(factOf(details, "Machines")).toBeUndefined();
    expect(factOf(details, "Version")).toMatchObject({ text: "v1.36.4" });
    expect(factOf(details, "Versions")).toEqual({
      name: "Versions",
      form: "text",
      text: "v1.36.4 (status.version)",
      deprecated: true,
    });
    expect(factOf(details, "Version of its Machines")).toBeUndefined();
    expect(factOf(details, "Templates")).toBeUndefined();
    // Its notes say why its activity is Unknown, in the words of P9 (SPEC-0028).
    expect(details.status?.notes).toContain(
      "This control plane has none of the conditions RollingOut, ScalingUp and ScalingDown, so whether it rolls out or scales cannot be read.",
    );
  });

  it("of the KamajiControlPlane of kamaji-healthy: the row Tenant after its counters and its versions, before the link to its own details of the host (SPEC-0028, P13, P17)", () => {
    const id = "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy";
    // kamaji-healthy, its KamajiControlPlane given by the case the selfLink that the host writes, which the files of a
    // set do not hold, so that its details hold the link to its own details of the host.
    const objects = setOf("kamaji-healthy");

    (named(objects, "KamajiControlPlane").metadata as { selfLink?: string }).selfLink =
      "/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/freelens-capi-kamaji-healthy/kamajicontrolplanes/freelens-capi-kamaji-healthy";

    const found = detailsOf(viewOf(objects, TREE_CLUSTERS["kamaji-healthy"], { tenants: { gate: "served" } }), id);

    expect(found.facts.map((fact) => fact.name)).toEqual([
      "Replicas",
      "Version",
      "Versions",
      "Ready by its contract",
      "Tenant",
      "In Freelens",
    ]);
    expect(factOf(found, "Tenant")).toEqual({
      name: "Tenant",
      form: "tenant",
      row: {
        state: "found",
        name: "freelens-capi-kamaji-healthy",
        selfLink:
          "/apis/kamaji.clastix.io/v1alpha1/namespaces/freelens-capi-kamaji-healthy/tenantcontrolplanes/freelens-capi-kamaji-healthy",
      },
    });
  });

  it.each<[string, TreeSourceOptions["tenants"], unknown]>([
    ["the Kamaji extension not enabled", { gate: "not-enabled" }, { state: "not-enabled" }],
    ["a tree that reads no tenant at all", undefined, { state: "not-enabled" }],
    ["the definitions of the cluster still loading", { gate: "pending" }, { state: "pending" }],
    [
      "no TenantControlPlane served, as the definitions say",
      { gate: "not-served" },
      { state: "not-served", from: "definitions" },
    ],
    [
      "no TenantControlPlane served, as the discovery says",
      { gate: "not-in-discovery" },
      { state: "not-served", from: "discovery" },
    ],
    ["served, the kind still loading", { gate: "served", pending: true }, { state: "pending" }],
    [
      "served, the kind refused at its first load",
      { gate: "served", failures: [REFUSED] },
      { state: "not-read", failures: [REFUSED] },
    ],
    [
      "served, the kind held back after a refresh that failed",
      { gate: "served", refresh: REFUSED },
      { state: "not-read", failures: [REFUSED] },
    ],
  ])("of the KamajiControlPlane of kamaji-healthy, the row Tenant with %s", (_, tenants, row) => {
    const details = detailsOf(
      stateView("kamaji-healthy", tenants === undefined ? {} : { tenants }),
      "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy",
    );

    expect(factOf(details, "Tenant")).toEqual({ name: "Tenant", form: "tenant", row });
  });

  it("of a KamajiControlPlane that names a cluster of its own for its tenant: said, with no tenant looked for (SPEC-0028, P14)", () => {
    // kamaji-healthy, spec.deployment.externalClusterReference written by the case: no captured set holds one.
    const objects = setOf("kamaji-healthy");

    named(objects, "KamajiControlPlane").spec.deployment = { externalClusterReference: {} };
    expect(
      factOf(
        detailsOf(
          viewOf(objects, TREE_CLUSTERS["kamaji-healthy"], { tenants: { gate: "served" } }),
          "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy",
        ),
        "Tenant",
      ),
    ).toEqual({ name: "Tenant", form: "tenant", row: { state: "elsewhere" } });
  });

  it("no row Tenant in the details of a KubeadmControlPlane, of a worker or of the infrastructure cluster of a Kamaji Cluster", () => {
    const kamaji = stateView("kamaji-healthy", { tenants: { gate: "served" } });
    const healthy = stateView("healthy", { tenants: { gate: "served" } });

    expect(
      factOf(
        detailsOf(healthy, "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq"),
        "Tenant",
      ),
    ).toBeUndefined();
    for (const [id, node] of kamaji.tree.nodes) {
      if (node.form !== "object" || node.kind === "KamajiControlPlane" || id === kamaji.tree.root.id) continue;
      expect(factOf(detailsOf(kamaji, id), "Tenant"), id).toBeUndefined();
    }
  });

  it("no row Tenant in the details of the control plane of another provider, whose node has the role of a control plane, as that of a KamajiControlPlane has", () => {
    // kamaji-healthy, its KamajiControlPlane written by the case under another kind of its group, the control plane of
    // another provider, and its Cluster naming it: no set holds one. The node of a KubeadmControlPlane, a kind of
    // Cluster API, has no role, so the case above never reaches the kind that the row looks for.
    const objects = setOf("kamaji-healthy");
    const id = "controlplane.cluster.x-k8s.io/OtherControlPlane/freelens-capi-kamaji-healthy";

    named(objects, "KamajiControlPlane").kind = "OtherControlPlane";
    named(objects, "Cluster").spec.controlPlaneRef.kind = "OtherControlPlane";

    const view = viewOf(objects, TREE_CLUSTERS["kamaji-healthy"], { tenants: { gate: "served" } });
    const node = view.tree.nodes.get(id);

    expect(node?.form === "object" ? node.role : undefined).toBe("control-plane");
    expect(factOf(detailsOf(view, id), "Tenant")).toBeUndefined();
  });

  it("of a control plane of a provider that writes status.versions: each version with its count in replicas, oldest first, under the name of that field and with no label (SPEC-0028, P11)", () => {
    // kamaji-healthy, its KamajiControlPlane given by the case the status.versions that the contract names, which no
    // captured KamajiControlPlane writes, beside its status.version.
    const objects = setOf("kamaji-healthy");

    named(objects, "KamajiControlPlane").status.versions = [
      { version: "v1.37.0", replicas: 2 },
      { version: "v1.36.4", replicas: 1 },
    ];

    const details = detailsOf(
      viewOf(objects, TREE_CLUSTERS["kamaji-healthy"]),
      "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy",
    );

    expect(factOf(details, "Versions")).toEqual({
      name: "Versions",
      form: "text",
      text: "v1.36.4: 1 replica, v1.37.0: 2 replicas (status.versions)",
    });
  });

  it("of the KamajiControlPlane of kamaji-upgrading and of kamaji-provisioning: the version that it asks for and the one that it reports, none while it reports an empty one", () => {
    const upgrading = detailsOf(
      stateView("kamaji-upgrading"),
      "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-upgrading",
    );
    const provisioning = detailsOf(
      stateView("kamaji-provisioning"),
      "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-provisioning",
    );

    expect([factOf(upgrading, "Version"), factOf(upgrading, "Versions")]).toMatchObject([
      { text: "v1.37.0" },
      { text: "v1.36.4 (status.version)" },
    ]);
    expect(factOf(provisioning, "Versions")).toBeUndefined();
    expect(factOf(provisioning, "Replicas")).toMatchObject({
      counters: [
        { label: "desired", count: 1 },
        { count: undefined },
        { count: undefined },
        { count: undefined },
        { count: undefined },
      ],
    });
  });

  it("of a Machine: none of its kind, and for the shared sections its row, with what the tree computed for its node and its Cluster the root, and the nodes of the tree of its infrastructure machine and of its bootstrap config (SPEC-0008, P1)", () => {
    const details = detailsOf(view, machine(WORKER));
    const node = view.tree.nodes.get(machine(WORKER));
    const status = view.statuses.get(machine(WORKER));

    // Its version, its provider ID, its Node and the objects that it names are in the shared sections.
    expect(details.facts).toEqual([]);
    expect(node?.form).toBe("object");
    expect(details.machine?.row.machine).toBe(node?.form === "object" ? node.object : undefined);
    // The marks of its details are those of its row in the tree: the status that the tree evaluated, not another.
    expect(details.machine?.row.status).toBe(status?.status);
    expect(details.machine?.row.pending).toBe(false);
    expect(details.machine?.row.cluster).toEqual({ object: view.tree.root.object });
    expect(details.machine?.row.inputs).toEqual({ cluster: "given", healthChecks: "given", controllers: "not-read" });
    expect(details.machine?.references).toEqual({
      bootstrap: `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`,
      infrastructure: `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`,
    });
  });

  it("of a Machine whose bootstrap data the user gave: no node of a bootstrap object, which it does not name", () => {
    const objects = setOf("healthy");

    named(objects, "Machine", WORKER).spec.bootstrap = { dataSecretName: "given-by-the-user" };

    const given = viewOf(objects, HEALTHY);

    expect(detailsOf(given, machine(WORKER)).machine?.references).toEqual({
      bootstrap: undefined,
      infrastructure: `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`,
    });
  });

  it("of an object of a provider: the field of its contract that says it is ready, in three words, and the link to the details of the host", () => {
    const details = detailsOf(view, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`);

    expect(factOf(details, "Ready by its contract")).toEqual({
      name: "Ready by its contract",
      form: "answer",
      answer: { answer: "Yes", since: undefined },
      field: "status.initialization.provisioned",
    });
    expect(factOf(details, "Provider ID")).toMatchObject({ form: "text" });
  });

  it.each<[string, Record<string, unknown>, string, string]>([
    ["as v1.15.1 writes it", {}, "Yes", "status.initialization.provisioned"],
    ["as v1.14.4 writes it", { initialization: undefined, ready: true }, "Yes", "status.ready"],
    [
      "with the pair that the two releases answer otherwise",
      { initialization: { provisioned: false }, ready: true },
      "No",
      "status.initialization.provisioned",
    ],
    ["with neither field", { initialization: {} }, "No", "status.initialization.provisioned or status.ready"],
    ["with a parent of the wrong type", { initialization: "pending", ready: true }, "Unknown", "status.initialization"],
  ])(
    "of an infrastructure machine pool %s: ready by the first of its fields that is set, which the fact names (SPEC-0003, P17)",
    (_words, status, answer, field) => {
      const objects = setOf("machine-pools");
      const pool = named(objects, "DevMachinePool");

      Object.assign(pool.status, status);
      expect(
        factOf(
          detailsOf(
            viewOf(objects, TREE_CLUSTERS["machine-pools"]),
            `infrastructure.cluster.x-k8s.io/DevMachinePool/${pool.metadata.name}`,
          ),
          "Ready by its contract",
        ),
      ).toMatchObject({ answer: { answer }, field });
    },
  );

  it.each([
    ["with initialization.provisioned alone", { initialization: { provisioned: true }, ready: undefined }, "No"],
    ["with ready alone", { initialization: undefined, ready: true }, "Yes"],
    ["with the pair that differs at v1beta2", { initialization: { provisioned: false }, ready: true }, "Yes"],
  ])(
    "of an infrastructure machine pool of a provider at the contract v1beta1 %s: ready by status.ready alone (SPEC-0003, P17)",
    (_words, status, answer) => {
      const objects = setOf("machine-pools");
      const pool = named(objects, "DevMachinePool");
      const id = "infrastructure.cluster.x-k8s.io/DevMachinePool";
      const resolution = { ...resolved(id, "infrastructure-docker"), contract: "v1beta1" } as ResolvedReference;

      Object.assign(pool.status, status);
      expect(
        factOf(
          detailsOf(
            viewOf(objects, TREE_CLUSTERS["machine-pools"], { resolutions: { [id]: resolution } }),
            `${id}/${pool.metadata.name}`,
          ),
          "Ready by its contract",
        ),
      ).toMatchObject({ answer: { answer }, field: "status.ready" });
    },
  );

  it("of an object of a provider: the link to the details of the host by its self link, and none for an object of Cluster API", () => {
    const objects = setOf("healthy");
    const link = (kind: string) => `/apis/example/${kind}/${WORKER}`;

    for (const kind of ["DevMachine", "Machine"]) {
      (named(objects, kind, WORKER).metadata as Writable["metadata"] & { selfLink?: string }).selfLink = link(kind);
    }

    const linked = viewOf(objects, HEALTHY);

    expect(factOf(detailsOf(linked, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`), "In Freelens")).toEqual({
      name: "In Freelens",
      form: "host",
      text: `DevMachine ${WORKER}`,
      selfLink: link("DevMachine"),
    });
    expect(detailsOf(linked, machine(WORKER)).facts.some((fact) => fact.form === "host")).toBe(false);
  });

  it("of a MachineHealthCheck: its targets as links, its counts, its mark of remediation, and its remediation template as text", () => {
    const objects = setOf("healthy");
    const check = named(objects, "MachineHealthCheck", "freelens-capi-healthy-md-0-m9x7h");

    check.spec.remediation = {
      ...check.spec.remediation,
      templateRef: { apiVersion: "remediation.example.test/v1alpha1", kind: "ExampleRemediationTemplate", name: "fix" },
    };

    const details = detailsOf(
      viewOf(objects, HEALTHY),
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-healthy-md-0-m9x7h",
    );

    expect(factOf(details, "Targets")).toEqual({
      name: "Targets",
      form: "links",
      links: [
        { node: machine(WORKER), text: `Machine ${WORKER}` },
        {
          node: machine("freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9"),
          text: "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
        },
      ],
    });
    expect(factOf(details, "Remediation")).toMatchObject({ form: "text", text: "Allowed" });
    expect(factOf(details, "Remediation template")).toEqual({
      name: "Remediation template",
      form: "text",
      text: "ExampleRemediationTemplate fix",
      tooltip: "remediation.example.test",
    });
  });

  it("of a MachineHealthCheck: a target that the tree does not hold as text, with why, a Machine gone or one whose kind could not be read", () => {
    // healthy, its MachineHealthCheck of the workers naming a Machine gone since it wrote its targets, as the case writes it.
    const objects = setOf("healthy");
    const check = named(objects, "MachineHealthCheck", "freelens-capi-healthy-md-0-m9x7h");
    const id = "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-healthy-md-0-m9x7h";

    check.status.targets = [...check.status.targets, "freelens-capi-healthy-gone"];

    expect(factOf(detailsOf(viewOf(objects, HEALTHY), id), "Targets")).toEqual({
      name: "Targets",
      form: "links",
      links: [
        { node: machine(WORKER), text: `Machine ${WORKER}` },
        {
          node: machine("freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9"),
          text: "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
        },
      ],
      texts: [
        { text: "Machine freelens-capi-healthy-gone", why: "No such object is in the namespace of the Cluster." },
      ],
    });

    // The Machines refused: the rows of the Machines that own the KubeadmConfigs hold the others.
    const refused = viewOf(objects, HEALTHY, { failures: { "cluster.x-k8s.io/Machine": [REFUSED] } });

    expect(factOf(detailsOf(refused, id), "Targets")).toMatchObject({
      texts: [
        {
          text: "Machine freelens-capi-healthy-gone",
          why: "Not read. Its kind could not be read in the namespace of the Cluster.",
        },
      ],
    });
  });

  it("of a ClusterResourceSet: its selector as text and what it applied to this Cluster", () => {
    const details = detailsOf(view, "addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet");

    expect(factOf(details, "Selector")?.form).toBe("list");
    expect(factOf(details, "Applied to this Cluster")).toEqual({
      name: "Applied to this Cluster",
      form: "list",
      items: ["ConfigMap cni-kindnet: applied"],
    });
  });

  it("of an IPAddressClaim: its pool as text with its role, its group in the tooltip, and its IPAddress as a link", () => {
    const objects = setOf("healthy");
    const [claim, address] = ["IPAddressClaim", "IPAddress"].map((kind) =>
      structuredClone(named(setOf("no-status"), kind)),
    );

    for (const object of [claim, address]) object.metadata.namespace = HEALTHY;
    claim.spec.clusterName = HEALTHY;
    claim.status = { addressRef: { name: "freelens-capi-no-status" } };

    const details = detailsOf(
      viewOf([...objects, claim, address], HEALTHY),
      "ipam.cluster.x-k8s.io/IPAddressClaim/freelens-capi-no-status",
    );

    expect(factOf(details, "Pool")).toEqual({
      name: "Pool",
      form: "text",
      text: "AddressPool freelens-capi-no-status, IPAM pool",
      tooltip: "ipam.test-environment.freelens.app",
    });
    expect(factOf(details, "IPAddress")).toEqual({
      name: "IPAddress",
      form: "links",
      links: [
        { node: "ipam.cluster.x-k8s.io/IPAddress/freelens-capi-no-status", text: "IPAddress freelens-capi-no-status" },
      ],
    });
  });

  it("of the ClusterClass: none, and its row, with the Cluster of the tree as its only Cluster (SPEC-0012, P7)", () => {
    const objects = setOf("healthy");
    const other = structuredClone(named(objects, "Cluster"));

    // A second Cluster of the class in the namespace of the tree, which the tree does not count.
    Object.assign(other.metadata, { name: "other", uid: "other" });

    const of = viewOf([...objects, other], HEALTHY);
    const details = detailsWithStatuses(of, "cluster.x-k8s.io/ClusterClass/quick-start");

    expect(details.facts).toEqual([]);
    expect(details.clusterClass).toMatchObject({
      clusterClass: { metadata: { name: "quick-start" } },
      pending: false,
      clustersRead: { state: "read", everyNamespace: false, namespaces: [HEALTHY], held: [], failures: [] },
    });
    expect(details.clusterClass?.status).toBe(of.statuses.get("cluster.x-k8s.io/ClusterClass/quick-start")?.status);
    expect(details.clusterClass?.clusters.map(({ cluster }) => cluster.metadata?.name)).toEqual([HEALTHY]);
    // With the status that the tree gave its root.
    expect(details.clusterClass?.clusters[0].status).toBe(of.statuses.get(of.tree.root.id)?.status);
  });

  it("of the ClusterClass: its Cluster still loading while the status of the root waits, and none for a Cluster that names another class", () => {
    const id = "cluster.x-k8s.io/ClusterClass/quick-start";
    const root = view.tree.root.id;
    const waiting = new Map(view.statuses);
    const status = view.statuses.get(root);

    if (status === undefined) throw new Error("No status of the root");
    waiting.set(root, { ...status, pending: true });

    const ofWaiting = detailsWithStatuses({ ...view, statuses: waiting }, id).clusterClass;

    expect(ofWaiting?.clustersRead.state).toBe("loading");
    expect(ofWaiting?.clusters).toHaveLength(1);
    // With no status of the root, no count of its Clusters can be right: no shared section.
    expect(detailsOf(view, id).clusterClass).toBeUndefined();

    const cluster = structuredClone(view.tree.root.object) as Writable;

    for (const classRef of [{ name: "another" }, { name: "quick-start", namespace: "freelens-capi-classes" }]) {
      cluster.spec.topology.classRef = classRef;

      const tree = { ...view.tree, root: { ...view.tree.root, object: cluster as KubeObjectData } };

      expect(detailsWithStatuses({ ...view, tree }, id).clusterClass?.clusters, JSON.stringify(classRef)).toEqual([]);
    }
  });

  it("of the ClusterClass: the node of a template of its namespace, when the tree holds it (SPEC-0012, P8)", () => {
    const objects = setOf("healthy");
    const { apiVersion, metadata } = named(objects, "KubeadmConfigTemplate", undefined);
    const nodeOf = (of: View, id: string) =>
      detailsOf(of, id).classTemplateNode?.(apiVersion, "KubeadmConfigTemplate", metadata.name);
    const held = viewOf(objects, HEALTHY);
    const node = `bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${metadata.name}`;

    expect(held.tree.nodes.has(node)).toBe(true);
    expect(nodeOf(held, "cluster.x-k8s.io/ClusterClass/quick-start")).toBe(node);
    expect(
      detailsOf(held, "cluster.x-k8s.io/ClusterClass/quick-start").classTemplateNode?.(
        apiVersion,
        "KubeadmConfigTemplate",
        "no-such",
      ),
    ).toBeUndefined();

    // A class of another namespace names templates of that one, which a template of the same name here is not.
    named(objects, "Cluster").spec.topology.classRef.namespace = "freelens-capi-classes";
    named(objects, "ClusterClass").metadata.namespace = "freelens-capi-classes";
    expect(
      nodeOf(
        viewOf(objects, HEALTHY, { classNamespace: "freelens-capi-classes" }),
        "cluster.x-k8s.io/ClusterClass/freelens-capi-classes/quick-start",
      ),
    ).toBeUndefined();
  });
});

describe("the subjects of a message (P5)", () => {
  it("name the nodes of the objects of Cluster API of the Cluster, by their kind and their name", () => {
    const subjects = subjectNodes(stateView("healthy").tree);

    expect(subjects.get(`Machine/${WORKER}`)).toBe(machine(WORKER));
    expect(subjects.get("KubeadmControlPlane/freelens-capi-healthy-d2lgq")).toBe(
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    );
    expect(subjects.get(`Cluster/${HEALTHY}`)).toBe(`cluster.x-k8s.io/Cluster/${HEALTHY}`);
    // An object of a provider is no node that a subject opens.
    expect(subjects.get(`DevMachine/${WORKER}`)).toBeUndefined();
    expect(subjects.get("ClusterClass/quick-start")).toBe("cluster.x-k8s.io/ClusterClass/quick-start");
  });

  it("name the class of the Cluster read in another namespace, the one node of the tree of its kind and its name", () => {
    const objects = setOf("healthy");

    named(objects, "Cluster").spec.topology.classRef.namespace = "freelens-capi-classes";
    named(objects, "ClusterClass").metadata.namespace = "freelens-capi-classes";

    const subjects = subjectNodes(viewOf(objects, HEALTHY, { classNamespace: "freelens-capi-classes" }).tree);

    expect(subjects.get("ClusterClass/quick-start")).toBe(
      "cluster.x-k8s.io/ClusterClass/freelens-capi-classes/quick-start",
    );
  });

  it("name the nodes of the Machines of a subject whatever the number of its kind, as the messages of the MachineDeployment of rolling-out write them", () => {
    const view = stateView("rolling-out");
    const subjects = subjectNodes(view.tree);
    const details = detailsOf(view, "cluster.x-k8s.io/MachineDeployment/freelens-capi-rolling-out-md-0-t96dp");
    const subjectOf = (type: string) =>
      details.conditions?.find((condition) => condition.condition.type === type)?.lines[0]?.subject;
    // One Machine that is not ready, `* Machine <name>:`, and two that are not up to date, `* Machines <a>, <b>:`, as
    // the parser gives them; the page finds the node of a name by `<kind>/<name>`.
    const one = subjectOf("MachinesReady");
    const two = subjectOf("MachinesUpToDate");

    expect(one?.kind).toBe("Machine");
    expect(one?.names).toHaveLength(1);
    expect(two?.kind).toBe("Machines");
    expect(two?.names).toHaveLength(2);
    for (const subject of [one, two]) {
      for (const name of subject?.names ?? []) {
        expect(subjects.get(`${subject?.kind}/${name}`), `${subject?.kind} ${name}`).toBe(machine(name));
      }
    }
  });

  it("name the nodes of the objects of a subject in the plural on lines that the case writes, the plural of a kind that ends in ss included, and no other", () => {
    const subjects = subjectNodes(stateView("healthy").tree);
    const message = parseConditionMessage(
      [
        `* Machines ${WORKER}, gone: waiting`,
        "* ClusterClasses quick-start, other: waiting",
        "* KubeadmControlPlanes freelens-capi-healthy-d2lgq, another: waiting",
        `* Clusters ${HEALTHY}, another: waiting`,
        // An object of a provider is no node that a subject opens, in the plural either.
        `* DevMachines ${WORKER}, other: waiting`,
      ].join("\n"),
    );
    const nodes = messageLines(message).flatMap(({ subject }) =>
      (subject?.names ?? []).map((name) => [`${subject?.kind} ${name}`, subjects.get(`${subject?.kind}/${name}`)]),
    );

    expect(nodes).toEqual([
      [`Machines ${WORKER}`, machine(WORKER)],
      ["Machines gone", undefined],
      ["ClusterClasses quick-start", "cluster.x-k8s.io/ClusterClass/quick-start"],
      ["ClusterClasses other", undefined],
      [
        "KubeadmControlPlanes freelens-capi-healthy-d2lgq",
        "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
      ],
      ["KubeadmControlPlanes another", undefined],
      [`Clusters ${HEALTHY}`, `cluster.x-k8s.io/Cluster/${HEALTHY}`],
      ["Clusters another", undefined],
      [`DevMachines ${WORKER}`, undefined],
      ["DevMachines other", undefined],
    ]);
  });
});

// The Status section of a control plane of the list (SPEC-0011, "The details of a KubeadmControlPlane", 2), from its row:
// that of its node in the tree, with what its health rests on and the condition that sums it up said as those of a
// Machine are.
describe("the Status section of a control plane, from its row (SPEC-0011, The details of a KubeadmControlPlane, 2)", () => {
  const rowOf = (objects: readonly unknown[]): ControlPlaneRow => {
    const index = sourceOf(hostObjects(objects as readonly KubeObject[])).index();
    const [listed] = listedControlPlanesOf(index);

    if (listed === undefined) throw new Error("No control plane in the set");
    return controlPlaneRowOf(index, listed, CAPTURE, new StatusMemo());
  };
  const isControlPlane = ({ kind }: { readonly kind: string }) =>
    kind === "KubeadmControlPlane" || kind === "KamajiControlPlane";

  it("says what the health of that of healthy rests on, Available with its status, which is its summary too, and no phase", () => {
    const section = controlPlaneStatusSection(rowOf(setOf("healthy")));

    expect(section.pending).toBe(false);
    expect(section.health.mark).toMatchObject({ word: "Healthy" });
    expect(section.restsOn).toEqual({ text: "Available: True", tooltip: [] });
    expect(section.summary).toMatchObject({ type: "Available", status: "True", reason: "Available", lines: [] });
    expect(section.issues).toEqual([]);
    expect(section.phase).toBeUndefined();
  });

  it("nests every line of the message of Available, and lists the issues, for that of control-plane-remediating", () => {
    const section = controlPlaneStatusSection(rowOf(setOf("control-plane-remediating")));

    expect(section.health.mark).toMatchObject({ word: "Degraded" });
    expect(section.summary?.lines).toHaveLength(2);
    expect(section.issues.map((issue) => (issue.form === "condition" ? issue.type : issue.form))).toEqual([
      "EtcdClusterHealthy",
      "ControlPlaneComponentsHealthy",
      "MachinesReady",
    ]);
  });

  it("keeps Available for a deleting one, to which the model gives no health, with the stage of its deletion among its activities", () => {
    // healthy, its control plane deleting, with the Deleting that the controller writes while the workers are there.
    const objects = (fixtureSet("healthy") as KubeObject[]).map((object) =>
      object.kind === "KubeadmControlPlane"
        ? withCondition(withMetadata(object, { deletionTimestamp: at(-30) }), "Deleting", {
            status: "True",
            reason: "WaitingForWorkersDeletion",
          })
        : object,
    );
    const section = controlPlaneStatusSection(rowOf(objects));

    expect(section.health.mark).toBeUndefined();
    expect(section.health.none).toBe("deleting");
    expect(section.restsOn.text).toBe("N/A");
    expect(section.summary).toMatchObject({ type: "Available", status: "True" });
    expect(section.activities.map((activity) => [activity.name, activity.stage?.reason])).toEqual([
      ["Deleting", "WaitingForWorkersDeletion"],
    ]);
  });

  it("sums a KamajiControlPlane up by Available, and by Ready where it writes that one alone", () => {
    const objects = setOf("kamaji-healthy");
    const available = controlPlaneStatusSection(rowOf(objects));

    expect(available.restsOn.text).toBe("Available: True");
    expect(available.summary).toMatchObject({ type: "Available", status: "True" });
    for (const condition of named(objects, "KamajiControlPlane").status.conditions) {
      if (condition.type === "Available") condition.type = "Ready";
    }

    const ready = controlPlaneStatusSection(rowOf(objects));

    expect(ready.restsOn.text).toBe("Ready: True");
    expect(ready.summary).toMatchObject({ type: "Ready", status: "True" });

    // Deleting, with no health to take the condition from.
    named(objects, "KamajiControlPlane").metadata = {
      ...named(objects, "KamajiControlPlane").metadata,
      deletionTimestamp: at(-30),
    } as Writable["metadata"];
    expect(controlPlaneStatusSection(rowOf(objects)).summary).toMatchObject({ type: "Ready", status: "True" });
  });

  it("says the form that pauses it: the Cluster that names it, its own annotation, or both", () => {
    const objects = setOf("paused");
    const { metadata } = named(objects, "KubeadmControlPlane");
    const pauses = () =>
      controlPlaneStatusSection(rowOf(objects)).activities.map((activity) => [activity.name, activity.pause]);

    expect(pauses()).toEqual([["Paused", "cluster"]]);
    metadata.annotations = { ...metadata.annotations, "cluster.x-k8s.io/paused": "" };
    expect(pauses()).toEqual([["Paused", "both"]]);
    named(objects, "Cluster").spec.paused = false;
    expect(pauses()).toEqual([["Paused", "own"]]);
  });

  describe("what the project writes of an activity, of a KubeadmControlPlane alone", () => {
    const textsOf = (lines: readonly MessageLineView[] = []): string[] =>
      lines.flatMap(({ text, children }) => [text, ...textsOf(children)]);
    const PAUSED = "Nothing of this control plane is reconciled meanwhile, its scale and its remediation included.";
    // Each activity of the control plane of the objects, with its lines and its remark.
    const wordsOf = (objects: readonly unknown[]) =>
      controlPlaneStatusSection(rowOf(objects)).activities.map(({ name, lines, remark }) => [
        name,
        textsOf(lines),
        remark,
      ]);

    it.each([
      ["RollingOut", "Rolling out"],
      ["ScalingUp", "Scaling up"],
      ["ScalingDown", "Scaling down"],
      ["Remediating", "Remediating"],
    ])("nests the message of %s, one line under another, and nothing for one that has none", (type, name) => {
      const written = (message: string) =>
        (fixtureSet("healthy") as KubeObject[]).map((object) =>
          object.kind === "KubeadmControlPlane"
            ? withCondition(object, type, { status: "True", reason: type, message })
            : object,
        );

      expect(wordsOf(written("The first line\n* the second"))).toEqual([
        [name, ["The first line", "the second"], undefined],
      ]);
      expect(controlPlaneStatusSection(rowOf(written(""))).activities[0]).not.toHaveProperty("lines");
    });

    it("gives each activity of control-plane-remediating its own message", () => {
      const words = wordsOf(setOf("control-plane-remediating"));

      expect(words.map(([name, lines]) => [name, lines?.[0]])).toEqual([
        ["Provisioning", undefined],
        ["Rolling out", "Rolling out 2 not up-to-date replicas"],
        ["Remediating", expect.stringContaining("can't remediate this machine")],
      ]);
    });

    it("says of a pause its form as written and that nothing is reconciled, also before its condition is written", () => {
      const annotated = setOf("healthy");

      named(annotated, "KubeadmControlPlane").metadata.annotations = { "cluster.x-k8s.io/paused": "" };
      expect(wordsOf(setOf("paused"))).toEqual([["Paused", ["Cluster spec.paused is set to true"], PAUSED]]);
      expect(wordsOf(annotated)).toEqual([["Paused", [], PAUSED]]);
    });

    it("adds nothing to a deletion, whose stage says what it waits for", () => {
      const objects = (fixtureSet("healthy") as KubeObject[]).map((object) =>
        object.kind === "KubeadmControlPlane"
          ? withCondition(withMetadata(object, { deletionTimestamp: at(-30) }), "Deleting", {
              status: "True",
              reason: "WaitingForWorkersDeletion",
              message: "Some workers are there",
            })
          : object,
      );
      const [activity] = controlPlaneStatusSection(rowOf(objects)).activities;

      expect(textsOf(activity.stage?.lines)).toEqual(["Some workers are there"]);
      expect(activity).not.toHaveProperty("lines");
      expect(activity).not.toHaveProperty("remark");
    });

    // The Cluster of a set with a workload cluster that cannot be reached, written by the case.
    const unreachable = (state: string) =>
      (fixtureSet(state) as KubeObject[]).map((object) =>
        object.kind === "Cluster"
          ? withCondition(
              withCondition(object, "RemoteConnectionProbe", { status: "False", reason: "ProbeFailed" }),
              "ControlPlaneInitialized",
              { status: "True", reason: "Initialized" },
            )
          : object,
      );

    it("says that the checks keep their last value while the workload cluster cannot be reached, and only then", () => {
      const section = controlPlaneStatusSection(rowOf(unreachable("healthy")));

      expect(section.health.stale.map(({ cause }) => cause)).toEqual(["Workload cluster unreachable"]);
      expect(section.unreachable).toBe(
        "The checks of etcd and of the components keep their last value for the grace period of the controller.",
      );
      // Another mark of freshness, that of a pause, is not it.
      const paused = controlPlaneStatusSection(rowOf(setOf("paused")));

      expect(paused.health.stale.map(({ cause }) => cause)).toEqual(["Paused"]);
      expect(paused).not.toHaveProperty("unreachable");
    });

    it("says none of the three of a control plane of another provider", () => {
      const objects = unreachable("kamaji-healthy");

      named(objects as unknown as Writable[], "Cluster").spec = {
        ...named(objects as unknown as Writable[], "Cluster").spec,
        paused: true,
      };

      const section = controlPlaneStatusSection(rowOf(objects));

      expect(section.health.stale.map(({ cause }) => cause)).toContain("Workload cluster unreachable");
      expect(section.activities.map(({ name }) => name)).toEqual(["Paused"]);
      expect(section).not.toHaveProperty("unreachable");
      expect(section.activities[0]).not.toHaveProperty("lines");
      expect(section.activities[0]).not.toHaveProperty("remark");
    });
  });

  it("says that Available is not written yet for that of no-status, with no summary", () => {
    const section = controlPlaneStatusSection(rowOf(setOf("no-status")));

    expect(section.restsOn.text).toBe("Available, not written yet");
    expect(section.summary).toBeUndefined();
  });

  it.each(STATES.filter((state) => fixtureSet(state).some(isControlPlane)))(
    "is, for the control plane of %s, the section of its node in the tree but for what its health rests on, and for the summary of a deleting one",
    (state) => {
      const row = rowOf(setOf(state));
      // The read of the providers of both sources: read, with no Deployment.
      const view = stateView(state, { providers: READ_NO_DEPLOYMENT });
      const { status: node, controlPlane } = detailsOf(view, `${row.group}/${row.kind}/${row.object.metadata.name}`);
      const section = controlPlaneStatusSection(row);

      expect(node).toBeDefined();
      // The details of the node of a KubeadmControlPlane show the section of its row, the same one (P5).
      if (controlPlane !== undefined) {
        expect(row.kind).toBe("KubeadmControlPlane");
        expect(controlPlaneStatusSection(controlPlane.row)).toEqual(section);
        return;
      }
      expect(row.kind).toBe("KamajiControlPlane");
      expect({ ...section, restsOn: undefined, summary: undefined }).toEqual({
        ...node,
        restsOn: undefined,
        summary: undefined,
      });
      if (section.health.none !== "deleting") expect(section.summary).toEqual(node?.summary);
    },
  );
});

describe("the Status section of a MachineHealthCheck, from its row (SPEC-0013, P6, 2)", () => {
  function sectionOf(name: string, change: (check: Writable) => void = () => {}) {
    const objects = setOf("health-check-states");

    change(named(objects, "MachineHealthCheck", name));

    const index = sourceOf(hostObjects(objects as unknown as KubeObject[])).index();
    const check = index.objects.healthChecks.items.find((each) => each.metadata.name === name);

    if (check === undefined) throw new Error(`no MachineHealthCheck ${name}`);
    return healthCheckStatusSection(healthCheckRowOf(index, check, CAPTURE, new StatusMemo()));
  }

  it("says that the health rests on its healthy targets, with no condition that sums it up and no phase", () => {
    const section = sectionOf("at-the-bound");

    expect(section.pending).toBe(false);
    expect(section.health.mark?.word).toBe("Degraded");
    expect(section.health.stale).toEqual([]);
    expect(section.restsOn).toEqual({ text: "1 of 3 targets healthy", tooltip: [] });
    expect([section.summary, section.phase, section.failure]).toEqual([undefined, undefined, undefined]);
    expect(section.activities).toEqual([]);
  });

  it("says of a check that is paused itself the pause, by its own annotation, and that its health is stale", () => {
    const section = sectionOf("own-pause");

    expect(section.health.mark?.word).toBe("Healthy");
    expect(section.health.stale.length).toBeGreaterThan(0);
    expect(section.restsOn.text).toBe("1 of 1 targets healthy");
    expect(section.activities).toMatchObject([{ name: "Paused", mark: { word: "Paused" }, pause: "own" }]);
  });

  it("is Unknown for a check with no status, whose targets are not written yet", () => {
    const section = sectionOf("at-the-bound", (check) => {
      check.status = undefined;
    });

    expect(section.health.mark?.word).toBe("Unknown");
    expect(section.restsOn).toEqual({ text: "N/A of N/A targets healthy", tooltip: [] });
    expect(section.summary).toBeUndefined();
  });

  it("gives a check that is deleting no health, and nothing that it rests on", () => {
    const section = sectionOf("at-the-bound", (check) => {
      check.metadata.deletionTimestamp = at(-30);
    });

    expect(section.health).toMatchObject({ mark: undefined, none: "deleting" });
    expect(section.restsOn.text).toBe("N/A");
    expect(section.activities).toMatchObject([{ name: "Deleting", since: { state: "written", text: at(-30) } }]);
  });
});

describe("the Status section of an IPAddressClaim, from its row (SPEC-0015, P7, Status)", () => {
  function sectionOf(
    name: string,
    change: (objects: readonly Writable[]) => void = () => {},
    options: Parameters<typeof ipamObjectsOf>[1] = {},
  ) {
    const objects = setOf("ip-addresses");

    change(objects);

    const index = indexContext(ipamObjectsOf(objects as unknown as KubeObjectData[], options));
    const claim = index.ipam?.claims.find((each) => each.metadata.name === name);

    if (claim === undefined) throw new Error(`no claim ${name}`);
    return ipAddressClaimStatusSection(ipAddressClaimRowOf(index, claim, CAPTURE, new StatusMemo()));
  }

  it("says that the health rests on Ready, with its message as the summary, and gives no phase", () => {
    const section = sectionOf("exhausted");

    expect(section.pending).toBe(false);
    expect(section.health.mark?.word).toBe("Unhealthy");
    expect(section.restsOn).toEqual({ text: "Ready: False", tooltip: [] });
    expect(section.summary).toMatchObject({ type: "Ready", status: "False", reason: "PoolExhausted" });
    expect(section.summary?.lines.map((line) => line.text)).toEqual(["No free address in AddressPool ready"]);
    expect(section.activities).toMatchObject([
      { name: "Provisioning", since: { state: "written", text: "2025-12-31T23:40:00Z" } },
    ]);
    expect(section.phase).toBeUndefined();
  });

  it("says, with no Ready, that the health rests on the IPAddress that the claim names, or that there is none yet", () => {
    const named = sectionOf("no-condition");
    const waiting = sectionOf("waiting");

    expect([named.health.mark?.word, named.restsOn.text, named.summary]).toEqual([
      "Healthy",
      "IPAddress no-condition",
      undefined,
    ]);
    expect([waiting.health.mark?.word, waiting.restsOn.text]).toEqual(["Unknown", "No address yet"]);
  });

  it("notes that the definition of the pool names no provider only when it was read, else that the provider was not read", () => {
    const noProvider =
      "The definition of its pool names no provider, so whether the controller of that provider is available is not known.";
    const notRead = "Not read, so not given to the status model: the provider of its definition.";

    expect(sectionOf("waiting").notes).toEqual([noProvider]);
    expect(sectionOf("fulfilled").notes).toEqual([noProvider]);
    // RetiredPool has no definition.
    expect(sectionOf("no-kind").notes).toEqual([notRead]);
    expect(
      sectionOf("waiting", undefined, {
        definitions: { AddressPool: { state: "failed", failure: { refused: true, message: "refused" } } },
      }).notes,
    ).toEqual([notRead]);
  });

  it("gives a deleting claim no health, and says of a claim whose Cluster is paused that the pause is that of its Cluster", () => {
    // A claim that has its `Ready` still while it is deleted, which no fixture holds.
    const deleting = sectionOf("deleting", (objects) => {
      const claim = named(objects, "IPAddressClaim", "deleting") as { status?: unknown };

      claim.status = { conditions: [{ type: "Ready", status: "True", reason: "Ready", message: "" }] };
    });
    const paused = sectionOf("by-label", (objects) => {
      const cluster = named(objects, "Cluster") as { spec?: Record<string, unknown> };

      cluster.spec = { ...cluster.spec, paused: true };
    });

    expect([deleting.health.none, deleting.restsOn.text]).toEqual(["deleting", "N/A"]);
    expect(deleting.activities.map((activity) => activity.name)).toEqual(["Deleting"]);
    expect(deleting.summary).toMatchObject({ type: "Ready", status: "True" });
    expect(paused.activities.map((activity) => [activity.name, activity.pause])).toContainEqual(["Paused", "cluster"]);
  });
});

describe("the Status section of a ClusterResourceSet, from its row (SPEC-0014, The details of a ClusterResourceSet, 2)", () => {
  // The note of the model on the controllers, of which the read of the providers holds no Deployment here.
  const CONTROLLER = "The availability of the controller of cluster-api is not known.";

  function sectionOf(name: string, options: TreeSourceOptions = {}) {
    const { clusters, objects: read } = treeSourceOf(addOnObjects() as unknown as KubeObjectData[], {
      cluster: { namespace: ADD_ON_NAMESPACE, name: ADD_ON_CLUSTERS.a },
      providers: READ_NO_DEPLOYMENT,
      ...options,
    });
    const { tree, ...others } = read;

    if (tree === undefined) throw new Error("no kinds of the add-ons");

    const sets = tree.clusterResourceSets;
    const index = indexContext({ ...others, clusters, addOns: { sets, bindings: tree.clusterResourceSetBindings } });
    const set = sets.items.find((each) => each.metadata.name === name);

    if (set === undefined) throw new Error(`no ClusterResourceSet ${name}`);
    return clusterResourceSetStatusSection(clusterResourceSetRowOf(index, set, CAPTURE, new StatusMemo()));
  }

  it("says that the health rests on ResourcesApplied, with the condition as the summary, and gives no phase", () => {
    const section = sectionOf("apply-failed");

    expect(section.pending).toBe(false);
    expect(section.health.mark?.word).toBe("Unhealthy");
    expect(section.restsOn).toEqual({ text: "ResourcesApplied: False", tooltip: [] });
    expect(section.summary).toMatchObject({ type: "ResourcesApplied", status: "False", reason: "NotApplied" });
    expect(section.summary?.lines.map((line) => line.text)).toEqual([
      "Failed to apply ClusterResourceSet resources to Cluster",
    ]);
    expect(section.phase).toBeUndefined();
    expect(sectionOf("complete")).toMatchObject({
      health: { mark: { word: "Healthy" } },
      restsOn: { text: "ResourcesApplied: True" },
      issues: [],
      notes: [CONTROLLER],
    });
  });

  it("gives a Degraded set each resource that is missing, Cluster by Cluster", () => {
    const section = sectionOf("missing");
    const missing = { form: "resource", kind: "ConfigMap", name: "storage-manifests", state: "missing" };

    expect(section.health.mark?.word).toBe("Degraded");
    expect(section.restsOn.text).toBe("ResourcesApplied: True");
    expect(section.issues).toEqual([
      { ...missing, cluster: ADD_ON_CLUSTERS.a },
      { ...missing, cluster: ADD_ON_CLUSTERS.b },
    ]);
  });

  it("gives a deleting set no health, and keeps its ResourcesApplied as the summary", () => {
    const section = sectionOf("deleting");

    expect([section.health.none, section.restsOn.text]).toEqual(["deleting", "N/A"]);
    expect(section.activities.map((activity) => activity.name)).toEqual(["Deleting"]);
    expect(section.summary).toMatchObject({ type: "ResourcesApplied", status: "True" });
  });

  it("says that ResourcesApplied is not written yet, that a set applied to no Cluster, and that a pause is its own", () => {
    const section = sectionOf("paused");

    expect([section.health.mark?.word, section.restsOn.text, section.summary]).toEqual([
      "Unknown",
      "ResourcesApplied, not written yet",
      undefined,
    ]);
    expect(section.notes).toEqual(["This ClusterResourceSet applied to no Cluster.", CONTROLLER]);
    expect(section.activities.map((activity) => [activity.name, activity.pause])).toEqual([["Paused", "own"]]);
  });

  it("is pending while the Clusters load, and notes the bindings that were refused", () => {
    const binding = "addons.cluster.x-k8s.io/ClusterResourceSetBinding";

    expect(sectionOf("missing", { pending: ["cluster.x-k8s.io/Cluster"] }).pending).toBe(true);
    expect(sectionOf("missing", { failures: { [binding]: [REFUSED] } }).notes).toEqual([
      "Not read, so not given to the status model: its ClusterResourceSetBindings.",
      CONTROLLER,
    ]);
  });

  it.each(ADD_ON_SETS)("of %s holds neither a hash nor the message of its deprecated condition", (name) => {
    const text = JSON.stringify(sectionOf(name));

    expect(text).not.toContain("never-shown");
    expect(text).not.toContain("sha256");
  });
});

describe("the Status section of an object of the Cluster API Operator, from the row of its provider (SPEC-0016, The details, 1)", () => {
  function sectionOf(conditions: Parameters<typeof operatorOfVersions>[4], deletionTimestamp?: string) {
    const object = operatorOfVersions(
      "CoreProvider",
      "cluster-api",
      "capi-system",
      { installed: "v1.14.4", wanted: "v1.14.4" },
      conditions,
    );
    const [row] = providerRows({
      now: CAPTURE,
      definitions: { state: "read", items: [] },
      providers: providersOf(
        source("CoreProvider", [{ ...object, metadata: { ...object.metadata, deletionTimestamp } } as KubeObjectData]),
      ),
      controllers: { state: "given", record: {} },
      clusters: [],
      machines: [],
    });

    return operatorStatusSection(row.operators[0]);
  }

  it("sums it up by its Ready, with its issues and its notes, and names no Cluster and no pause", () => {
    const section = sectionOf([
      { type: "PreflightCheckPassed", status: "True" },
      { type: "ProviderInstalled", status: "False", reason: "ComponentsFetchError" },
      { type: "ProviderUpgraded", status: "False", reason: "Stale" },
      { type: "Ready", status: "True", reason: "Available" },
    ]);

    expect(section.pending).toBe(false);
    expect(section.health.mark).toMatchObject({ word: "Degraded" });
    expect(section.restsOn.text).toBe("Ready: True");
    expect(section.summary).toMatchObject({ type: "Ready", status: "True", reason: "Available" });
    expect(section.issues.map((issue) => issue.form === "condition" && issue.type)).toEqual(["ProviderInstalled"]);
    expect(section.notes).toHaveLength(1);
    expect(section.notes[0]).toContain("ProviderUpgraded");
    expect(section.phase).toBeUndefined();
  });

  it("shows the Ready of one that is being deleted, which has no health to rest on it", () => {
    const section = sectionOf([{ type: "Ready", status: "True", reason: "Available" }], "2026-12-01T09:00:00Z");

    expect(section.health).toMatchObject({ mark: undefined, none: "deleting" });
    expect(section.summary).toMatchObject({ type: "Ready", status: "True" });
  });

  it("says that one with no condition writes no Ready yet, with a health not known", () => {
    const section = sectionOf([]);

    expect(section.health.mark).toMatchObject({ word: "Unknown" });
    expect(section.restsOn.text).toBe("Ready, not written yet");
    expect(section.summary).toBeUndefined();
    expect(section.issues).toEqual([]);
  });
});

// A kind with no status, of no Cluster, and in no tree: its activities alone are shown.
describe("the activities of a KubeadmControlPlaneTemplate (SPEC-0011, P13; SPEC-0003, P16)", () => {
  function activitiesOf(change: (template: Writable) => void = () => {}) {
    const template = named(setOf("healthy"), "KubeadmControlPlaneTemplate", "quick-start-control-plane");

    change(template);

    const object = template as unknown as KubeObjectData;

    return controlPlaneTemplateActivities(object, statusOf(object, { now: CAPTURE }));
  }

  it("are none for one that is not deleting, whatever pause its annotations ask", () => {
    expect(activitiesOf()).toEqual([]);
    expect(
      activitiesOf((template) => {
        template.metadata = { ...template.metadata, annotations: { "cluster.x-k8s.io/paused": "" } };
      }),
    ).toEqual([]);
  });

  it("are Deleting for one that is deleting, since its deletion timestamp, with no stage, no pause and no other source", () => {
    const [activity, ...others] = activitiesOf((template) => {
      template.metadata = { ...template.metadata, deletionTimestamp: at(-30) };
    });

    expect(others).toEqual([]);
    expect(activity).toMatchObject({
      name: "Deleting",
      mark: { word: "Deleting" },
      since: { state: "written", text: at(-30) },
    });
    expect([activity.stage, activity.pause, activity.source]).toEqual([undefined, undefined, undefined]);
  });
});
