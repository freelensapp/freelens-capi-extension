import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { controlPlaneRowOf, indexContext, listedControlPlanesOf, machineRowOf, StatusMemo } from "./context";
import { controlPlaneDetailsOf, madeFromOf } from "./control-plane-details";
import { rowCells } from "./machine-cells";
import { nodeDetailsOf } from "./node-details";
import { templateRows } from "./replica-sections";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachineObject } from "../status/index";
import type { MessageLineView } from "./cluster-details";
import type { NodeStatus, ObjectNode } from "./cluster-tree";
import type { ControlPlaneDetails, ControlPlaneDetailsInput } from "./control-plane-details";
import type { ObjectReferenceView } from "./reference-sections";

// The cases of SPEC-0011, "Tests", "Unit", `control-plane-details.test.ts`: the sections Status, Place, Replicas,
// Versions, Template and Conditions of a KubeadmControlPlane, from those of the fixtures of SPEC-0002 and from copies of
// them for the states that no fixture holds, which each case writes. The same reads give the details of the page and
// those of its node in the tree. The rules of the Members have their cases in `control-plane-members.test.ts`, and those
// of the Rollout, of the Remediation and of the Certificates in `control-plane-rollout.test.ts`: here is that they are in
// the details, and when the details change with the passing of time alone (P10, P12).

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: {
    name: string;
    namespace?: string;
    labels?: Record<string, string>;
    annotations?: Record<string, string>;
    creationTimestamp?: string;
    ownerReferences?: { kind: string; name: string; controller?: boolean }[];
  };
  spec: any;
  status?: any;
}

type Change = (controlPlane: Writable, objects: Writable[]) => void;

const GROUP = "controlplane.cluster.x-k8s.io";
const KIND = "KubeadmControlPlane";
const CLUSTER = "cluster.x-k8s.io/Cluster";
const TEMPLATE = "infrastructure.cluster.x-k8s.io/DevMachineTemplate";
const NAMESPACE = "freelens-capi-healthy";
const FORBIDDEN = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const CLONED_KIND = "cluster.x-k8s.io/cloned-from-groupkind";
const CLONED_NAME = "cluster.x-k8s.io/cloned-from-name";

// The sets that hold a KubeadmControlPlane.
const WITH_ONE = STATES.filter((state) => fixtureSet(state).some(({ kind }) => kind === KIND));

function named(objects: readonly Writable[], kind: string): Writable {
  const found = objects.find((object) => object.kind === kind);

  if (found === undefined) throw new Error(`No ${kind} in the set`);
  return found;
}

// The objects of a set, changed by the case, which writes into a copy.
function setOf(state: string, change: Change = () => undefined): Writable[] {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];

  change(named(objects, KIND), objects);
  return objects;
}

function sourceOf(objects: readonly Writable[], options: TreeSourceOptions) {
  const { namespace = "", name } = named(objects, "Cluster").metadata;

  return treeSourceOf(objects as unknown as KubeObjectData[], {
    providers: READ_NO_DEPLOYMENT,
    cluster: { namespace, name },
    ...options,
  });
}

// The details of the control plane of a set on its page, from the reads that the case gives, with what the case changes
// of what the view hands to them.
function onPage(
  objects: readonly Writable[],
  options: TreeSourceOptions = {},
  change: (input: ControlPlaneDetailsInput) => ControlPlaneDetailsInput = (input) => input,
): ControlPlaneDetails {
  const source = sourceOf(objects, options);
  const index = indexContext({ ...source.objects, clusters: source.clusters });
  const listed = listedControlPlanesOf(index).find(({ kind }) => kind === KIND);

  if (listed === undefined) throw new Error("No KubeadmControlPlane is listed");

  const memo = new StatusMemo();

  return controlPlaneDetailsOf(
    change({
      index,
      row: controlPlaneRowOf(index, listed, CAPTURE, memo),
      kinds: source.objects.tree?.providers,
      now: CAPTURE,
      memo,
    }),
  );
}

// The details of its node in the tree of its Cluster.
function inTree(objects: readonly Writable[], options: TreeSourceOptions = {}): ControlPlaneDetails {
  const source = sourceOf(objects, options);
  const index = indexTree(source.clusters, source.objects);
  const { namespace = "", name } = named(objects, "Cluster").metadata;
  const outcome = buildTree(index, namespace, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${name}: ${outcome.state}`);

  const memo = new StatusMemo();
  const id = addressOf(GROUP, KIND, named(objects, KIND).metadata.name);
  const node = outcome.tree.nodes.get(id) as ObjectNode;
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const status = statuses.get(id);

  if (status === undefined) throw new Error("The control plane has no status in the tree");

  const { controlPlane } = nodeDetailsOf(outcome.tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
    statusOf: (each) => statuses.get(each),
  });

  if (controlPlane === undefined) throw new Error("The node has no KubeadmControlPlane");
  return controlPlaneDetailsOf({
    index: index.context,
    row: controlPlane.row,
    kinds: source.objects.tree?.providers,
    now: CAPTURE,
    memo,
    statusOf: controlPlane.statusOf,
  });
}

function healthy(change?: Change, options?: TreeSourceOptions): ControlPlaneDetails {
  return onPage(setOf("healthy", change), options);
}

function countersOf({ replicas }: ControlPlaneDetails): string[] {
  return replicas.counters.map(({ label, text }) => `${label}: ${text}`);
}

// The rows of the template as the component takes them, each on a line, with its note.
function rowsOf({ template }: ControlPlaneDetails): string[] {
  return templateRows("KubeadmControlPlane", template.fields, (milliseconds) => `${milliseconds / 1000}s`).map(
    ({ label, values, note }) =>
      [`${label}: ${values.map(({ text }) => text).join("; ")}`, ...(note === undefined ? [] : [note])].join(" | "),
  );
}

// The text of the lines of a message, those nested among them.
function textsOf(lines: readonly MessageLineView[]): string[] {
  return lines.flatMap(({ text, children }) => [text, ...textsOf(children)]);
}

function conditionOf(controlPlane: Writable, type: string): any {
  return controlPlane.status.conditions.find((condition: { type: string }) => condition.type === type);
}

describe("every KubeadmControlPlane of the fixtures", () => {
  it("is found in at least one set", () => {
    expect(WITH_ONE.length).toBeGreaterThan(0);
  });

  it.each(WITH_ONE)("of %s: every section, with the counters and the versions of its status", (state) => {
    const objects = setOf(state);
    const { spec, status } = named(objects, KIND);
    const details = onPage(objects);
    const machines = (count: number | undefined) =>
      count === undefined ? "N/A, not written yet" : `${count} ${count === 1 ? "Machine" : "Machines"}`;

    expect(details.object.metadata.name).toBe(named(objects, KIND).metadata.name);
    expect(details.status.restsOn.text).not.toBe("");
    expect(details.place.cluster).toMatchObject({ name: named(objects, "Cluster").metadata.name, messages: [] });
    expect(details.place.cluster.read).toMatchObject({ object: { kind: "Cluster" } });
    expect(countersOf(details)).toEqual([
      `Desired: ${machines(spec.replicas)}`,
      `Current: ${machines(status?.replicas)}`,
      `Ready: ${machines(status?.readyReplicas)}`,
      `Available: ${machines(status?.availableReplicas)}`,
      `Up to date: ${machines(status?.upToDateReplicas)}`,
    ]);
    expect(details.versions.wanted.text).toBe(spec.version);
    expect(details.versions.reported).toEqual(
      (status?.versions ?? []).map(({ version, replicas }: { version: string; replicas: number }) => ({
        text: `${version}: ${machines(replicas)}`,
        pending: false,
      })),
    );
    expect(details.rollout.strategy.type).toBe(spec.rollout?.strategy?.type);
    expect(details.rollout.upToDate.text).toBe(
      `${status?.upToDateReplicas ?? "N/A"} of ${spec.replicas ?? "N/A"} Machines`,
    );
    expect(details.remediation.periods.retry).toBe(spec.remediation?.retryPeriodSeconds);
    expect(details.remediation.last?.machine).toBe(status?.lastRemediation?.machine);
    expect(details.certificates.threshold).toEqual(
      spec.rollout?.before?.certificatesExpiryDays === undefined
        ? { state: "none" }
        : { state: "days", days: spec.rollout.before.certificatesExpiryDays },
    );
    for (const { state: read } of [
      details.rollout.notUpToDate,
      details.remediation.pending,
      details.certificates.members,
    ]) {
      expect(read).toBe("read");
    }
    expect(details.versions.noneWhy === undefined).toBe(details.versions.reported.length > 0);
    expect(details.template.infrastructure).toMatchObject({
      form: "object",
      name: spec.machineTemplate.spec.infrastructureRef.name,
      read: { state: "found" },
    });
    expect(details.conditions?.map(({ condition }) => condition.type)).toEqual(
      status?.conditions?.map(({ type }: { type: string }) => type),
    );
  });

  it.each(WITH_ONE)("of %s: the same sections in the details of its node in the tree", (state) => {
    const objects = setOf(state);

    expect(inTree(objects)).toEqual(onPage(objects));
  });

  // The Machines that a control plane controls, as the files of its set say, the oldest first (P10).
  const controlledBy = (objects: readonly Writable[]) => {
    const { name } = named(objects, KIND).metadata;

    return objects
      .filter(
        ({ kind, metadata }) =>
          kind === "Machine" &&
          metadata.ownerReferences?.some((owner) => owner.controller && owner.kind === KIND && owner.name === name),
      )
      .sort((one, other) =>
        String(one.metadata.creationTimestamp).localeCompare(String(other.metadata.creationTimestamp)),
      );
  };

  it.each(WITH_ONE)("of %s: as Members the Machines that it controls, each cell that of their list", (state) => {
    const objects = setOf(state);
    const machines = controlledBy(objects);
    const source = sourceOf(objects, {});
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const { members, columns } = onPage(objects).members;

    expect(members.map(({ name }) => name)).toEqual(machines.map(({ metadata }) => metadata.name));
    members.forEach((member, position) => {
      const machine = machines[position];
      const cells = rowCells(machineRowOf(index, machine as unknown as MachineObject, CAPTURE, new StatusMemo()));

      expect(member.version).toEqual(cells.version);
      expect(member.health).toEqual(cells.health);
      expect(member.pending).toBe(cells.pending);
      // The word Idle alone is left out.
      expect(member.activity.marks).toEqual(cells.activity.marks.filter(({ word }) => word !== "Idle"));
      expect(member.nodeName).toBe(machine.status?.nodeRef?.name);
      expect([...member.conditions]).toEqual(
        columns.map((type) => {
          const written = machine.status?.conditions?.find((condition: { type: string }) => condition.type === type);

          return [
            type,
            written === undefined
              ? undefined
              : expect.objectContaining({
                  condition: expect.objectContaining({ status: written.status, reason: written.reason }),
                }),
          ];
        }),
      );
    });
  });

  it.each(WITH_ONE)("of %s: the columns of etcd where a Machine carries a gate of it, or where none tells", (state) => {
    const objects = setOf(state);
    const machines = controlledBy(objects);
    const gated = machines.some(({ spec }) =>
      spec.readinessGates?.some(({ conditionType }: { conditionType: string }) => /^Etcd/.test(conditionType)),
    );
    const { columns, summaries } = onPage(objects).members;

    expect(summaries[0].notManaged).toBe(machines.length > 0 && !gated);
    expect(columns).toHaveLength(summaries[0].notManaged ? 3 : 5);
    expect(summaries[0].notManaged).toBe(state === "control-plane-external-etcd");
  });
});

describe("the members of the control plane in its details (P12)", () => {
  const REMEDIATING = "control-plane-remediating";
  const MEMBER = "freelens-capi-control-plane-remediating-r8m2q-v5j8k";
  const soon = CAPTURE + 60_000;
  const later = CAPTURE + 120_000;

  // The details with the changes of the control plane, of its first member and of `rollout.after`, each at an instant.
  function changingAt(controlPlane?: number, member?: number, after?: number): number | undefined {
    const objects = setOf(REMEDIATING, ({ spec }) => {
      spec.rollout.after = after === undefined ? undefined : new Date(after).toISOString();
    });

    return onPage(objects, {}, (input) => {
      const status = { ...input.row.status, changesAt: controlPlane };
      const resultAt = (changesAt: number | undefined): NodeStatus => ({
        status: { ...status, changesAt },
        context: { now: CAPTURE },
        key: "of-the-node",
        pending: false,
      });

      return {
        ...input,
        row: { ...input.row, status },
        statusOf: (node) => resultAt(node === addressOf("cluster.x-k8s.io", "Machine", MEMBER) ? member : undefined),
      };
    }).nextChange;
  }

  it("change with the control plane, with a member and at rollout.after, the earliest of the three", () => {
    expect(changingAt(soon)).toBe(soon);
    expect(changingAt(undefined, soon)).toBe(soon);
    expect(changingAt(undefined, undefined, soon)).toBe(soon);
    expect(changingAt(soon, later, later)).toBe(soon);
    expect(changingAt(later, soon, later)).toBe(soon);
    expect(changingAt(later, later, soon)).toBe(soon);
  });

  it("change no more once nothing of them depends on time", () => {
    expect(changingAt()).toBeUndefined();
    expect(changingAt(undefined, undefined, CAPTURE)).toBeUndefined();
  });

  it("take the state of a member from its node in the tree, and from its row on the page", () => {
    // With the activity that the tree gives to the node of the member, in the place of its own; the page has no node.
    const states = (activity?: object) => {
      const { pending } = onPage(setOf(REMEDIATING), {}, (input) => {
        const { status } = input.row;
        const result = {
          status: { ...status, activities: { ...status.activities, activities: [activity] } },
          context: { now: CAPTURE },
          key: "of-the-node",
          pending: false,
        } as unknown as NodeStatus;

        return activity === undefined
          ? input
          : {
              ...input,
              statusOf: (node) => (node === addressOf("cluster.x-k8s.io", "Machine", MEMBER) ? result : undefined),
            };
      }).remediation;

      return pending.state === "read" ? pending.rows.map(({ name, state }) => [name, state]) : pending.state;
    };

    expect(states()).toEqual([[MEMBER, { word: "Progressing", tone: "info" }]]);
    expect(
      states({
        name: "Remediating",
        state: "Blocked",
        tone: "warning",
        condition: { type: "OwnerRemediated" },
      }),
    ).toEqual([[MEMBER, { word: "Blocked", tone: "warning" }]]);
  });
});

describe("Place, the Cluster (The details, 3; P2)", () => {
  const LABEL = "cluster.x-k8s.io/cluster-name";
  const NO_CLUSTER = `No Cluster that the view read in the namespace ${NAMESPACE} names this control plane.`;
  const namesAnother: Change = (_controlPlane, objects) => {
    named(objects, "Cluster").spec.controlPlaneRef.name = "another";
  };

  it("is the Cluster that names it, with the words of its cell and no other", () => {
    expect(healthy().place).toMatchObject({
      cluster: { namespace: NAMESPACE, name: NAMESPACE, messages: [], permission: undefined },
      cell: { text: NAMESPACE, tooltip: undefined },
      others: undefined,
    });
  });

  it("is the name of its label with why, when no Cluster names it, and no name without the label", () => {
    const labelled = healthy(namesAnother).place;
    const bare = healthy((controlPlane, objects) => {
      namesAnother(controlPlane, objects);
      delete controlPlane.metadata.labels?.[LABEL];
    }).place;

    expect(labelled.cluster).toMatchObject({ name: NAMESPACE, read: "not-found", messages: [] });
    expect(labelled.cell).toEqual({
      text: NAMESPACE,
      tooltip: `${NO_CLUSTER} The name ${NAMESPACE} is that of its label ${LABEL}.`,
    });
    expect(bare.cluster).toMatchObject({ name: "", read: "not-found" });
    expect(bare.cell).toEqual({ text: "N/A", tooltip: NO_CLUSTER });
  });

  it("is the first by name of two that name it, with the name of the other", () => {
    const { cluster, others } = healthy((_controlPlane, objects) => {
      const second = structuredClone(named(objects, "Cluster"));

      second.metadata.name = "a-second-cluster";
      objects.push(second);
    }).place;

    expect(cluster).toMatchObject({
      name: "a-second-cluster",
      read: { object: { metadata: { name: "a-second-cluster" } } },
    });
    expect(others).toBe(`Other Clusters name this control plane too: ${NAMESPACE}.`);
  });

  it("is the name of its label with how the Clusters were read: loading, held back with the answer and the permission, or not served", () => {
    const placeOf = (options: TreeSourceOptions) => healthy(undefined, options).place.cluster;
    const refused = placeOf({ failures: { [CLUSTER]: [FORBIDDEN] } });

    expect(placeOf({ pending: [CLUSTER] })).toEqual({
      namespace: NAMESPACE,
      name: NAMESPACE,
      read: "pending",
      messages: [],
      permission: undefined,
    });
    expect(refused).toEqual({
      namespace: NAMESPACE,
      name: NAMESPACE,
      read: "held",
      messages: [FORBIDDEN.message],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
    expect(placeOf({ notServed: [CLUSTER] })).toMatchObject({ name: NAMESPACE, read: "not-served", messages: [] });
  });

  it("is the name of its label for Clusters of a namespace that the filter leaves out", () => {
    const objects = setOf("healthy");
    const source = sourceOf(objects, {});
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const [listed] = listedControlPlanesOf(index);
    const memo = new StatusMemo();
    const row = controlPlaneRowOf(index, listed, CAPTURE, memo);
    // The row that the page builds for a namespace whose Clusters it did not read.
    const { place } = controlPlaneDetailsOf({
      index,
      row: { ...row, cluster: { state: "not-read", label: NAMESPACE } },
      kinds: undefined,
      now: CAPTURE,
      memo,
    });

    expect(place.cluster).toMatchObject({ name: NAMESPACE, read: "not-read", messages: [], permission: undefined });
    expect(place.cell.tooltip).toContain(`The name ${NAMESPACE} is that of its label`);
  });
});

describe("Place, Topology and Made from (The details, 3; fact 3)", () => {
  const madeFrom = (annotations: Record<string, string>) =>
    madeFromOf({ apiVersion: "", kind: KIND, metadata: { name: "a", annotations } } as unknown as KubeObjectData);

  it("say that the topology of its Cluster manages it, and the template with its group", () => {
    expect(healthy().place).toMatchObject({
      topology: { text: "managed by the topology of its Cluster", tooltip: undefined },
      madeFrom: { text: "KubeadmControlPlaneTemplate quick-start-control-plane", group: GROUP },
    });
  });

  it("say that none manages one that carries no label, and hide the template that it does not name", () => {
    const { topology, madeFrom: none } = onPage(setOf("without-topology")).place;

    expect(topology).toEqual({ text: "Not managed by a topology", tooltip: undefined });
    expect(none).toBeUndefined();
  });

  it("split the kind and the group at the first dot, of any kind", () => {
    expect(madeFrom({ [CLONED_KIND]: "OtherTemplate.example.test", [CLONED_NAME]: "one" })).toEqual({
      text: "OtherTemplate one",
      group: "example.test",
    });
  });

  it("show a value with no dot whole, with no group", () => {
    expect(madeFrom({ [CLONED_KIND]: "OtherTemplate", [CLONED_NAME]: "one" })).toEqual({
      text: "OtherTemplate one",
      group: undefined,
    });
  });

  it("show the one annotation that is there, and nothing for two that are empty", () => {
    expect(madeFrom({ [CLONED_KIND]: "OtherTemplate.example.test" })).toEqual({
      text: "OtherTemplate",
      group: "example.test",
    });
    expect(madeFrom({ [CLONED_NAME]: "one" })).toEqual({ text: "one", group: undefined });
    expect(madeFrom({ [CLONED_KIND]: "", [CLONED_NAME]: "" })).toBeUndefined();
  });
});

describe("where the KubeadmControlPlaneTemplate of Made from opens (P13; SPEC-0001, R3.12, R3.13)", () => {
  const TEMPLATE_KIND = "KubeadmControlPlaneTemplate";
  const opens = (objects: readonly Writable[], options: TreeSourceOptions = {}) =>
    onPage(objects, options).place.madeFromTemplate;
  const known = (namespace: string, name = "quick-start-control-plane") => ({
    state: "known",
    address: { group: GROUP, kind: TEMPLATE_KIND, namespace, name },
  });
  const annotated = (annotations: Record<string, string>) =>
    setOf("healthy", (controlPlane) => {
      controlPlane.metadata.annotations = annotations;
    });

  it("is the namespace of the Cluster, for a class that its reference names with no namespace or with an empty one, on the page and in the tree", () => {
    expect(opens(setOf("healthy"))).toEqual(known(NAMESPACE));
    expect(inTree(setOf("healthy")).place.madeFromTemplate).toEqual(known(NAMESPACE));
    expect(
      opens(
        setOf("healthy", (_controlPlane, objects) => {
          named(objects, "Cluster").spec.topology.classRef.namespace = "";
        }),
      ),
    ).toEqual(known(NAMESPACE));
  });

  it("is the namespace of the class that the reference names, where that is another", () => {
    const shared = setOf("topology-shared-class");
    const { namespace } = named(shared, "Cluster").spec.topology.classRef;

    expect(namespace).not.toBe(named(shared, "Cluster").metadata.namespace);
    expect(opens(shared)).toEqual(
      known(namespace, named(shared, KIND).metadata.annotations?.[CLONED_NAME] ?? "no annotation"),
    );
  });

  it("is that of the class of the first Cluster, when several name the control plane", () => {
    const several = setOf("healthy", (_controlPlane, objects) => {
      const second = structuredClone(named(objects, "Cluster"));

      second.metadata.name = "zz-second";
      second.spec.topology.classRef.namespace = "another";
      objects.push(second);
    });

    expect(opens(several)).toEqual(known(NAMESPACE));
  });

  it("is not known while the Cluster loads, is refused, or names it no more, with why and the words of its cell", () => {
    const why = "The template is in the namespace of the class of its Cluster, which this view does not know.";
    const unnamed = setOf("healthy", (_controlPlane, objects) => {
      named(objects, "Cluster").spec.controlPlaneRef.name = "another";
    });

    for (const [name, place] of [
      ["pending", onPage(setOf("healthy"), { pending: [CLUSTER] }).place],
      ["refused", onPage(setOf("healthy"), { failures: { [CLUSTER]: [FORBIDDEN] } }).place],
      ["unnamed", onPage(unnamed).place],
    ] as const) {
      const { madeFromTemplate: template } = place;

      expect(template?.state, name).toBe("unknown");
      if (template?.state !== "unknown") continue;
      expect(template.why[0], name).toBe(why);
      // The words of the cell of the Cluster, which say why it is not known.
      expect(template.why.length, name).toBeGreaterThan(1);
      expect(template.why.slice(1).join(" "), name).toBe(place.cell.tooltip);
    }
  });

  it("is not known for a Cluster that names no class", () => {
    const without = setOf("healthy", (_controlPlane, objects) => {
      delete named(objects, "Cluster").spec.topology;
    });

    expect(opens(without)).toEqual({ state: "unknown", why: ["The Cluster of this control plane names no class."] });
  });

  it.each<[string, Record<string, string>]>([
    ["another kind of its group", { [CLONED_KIND]: `KamajiControlPlaneTemplate.${GROUP}`, [CLONED_NAME]: "one" }],
    ["the kind in another group", { [CLONED_KIND]: `${TEMPLATE_KIND}.example.test`, [CLONED_NAME]: "one" }],
    ["a value with no dot", { [CLONED_KIND]: TEMPLATE_KIND, [CLONED_NAME]: "one" }],
    ["no name", { [CLONED_KIND]: `${TEMPLATE_KIND}.${GROUP}` }],
    ["no annotation", {}],
  ])("is nowhere for %s, whatever the Cluster says", (_name, annotations) => {
    expect(opens(annotated(annotations))).toBeUndefined();
    expect(opens(annotated(annotations), { pending: [CLUSTER] })).toBeUndefined();
  });
});

describe("Replicas (The details, 4; P8)", () => {
  const setBy = (change?: Change, options?: TreeSourceOptions) => healthy(change, options).replicas.setBy;
  const topology =
    (write: (topology: any) => void): Change =>
    (_controlPlane, objects) =>
      write(named(objects, "Cluster").spec);

  it("say what the project counts in each counter", () => {
    expect(healthy().replicas.counters.map(({ label, tooltip }) => [label, ...tooltip])).toEqual([
      ["Desired", "The Machines that this control plane is asked."],
      ["Current", "The Machines that it controls, those that are deleting among them."],
      ["Ready", "Its Machines whose Ready is True."],
      ["Available", "Its Machines whose Available is True."],
      ["Up to date", "Its Machines whose UpToDate is True."],
    ]);
  });

  it("are N/A for a counter that is not written, and 0 for one that is written as 0", () => {
    const details = healthy((controlPlane) => {
      controlPlane.status = { replicas: 0 };
      delete controlPlane.spec.replicas;
    });

    expect(countersOf(details)).toEqual([
      "Desired: N/A, not written yet",
      "Current: 0 Machines",
      "Ready: N/A, not written yet",
      "Available: N/A, not written yet",
      "Up to date: N/A, not written yet",
    ]);
  });

  it("are set by the topology of its Cluster, the target of that answer alone, with no bounds", () => {
    expect(setBy()).toEqual({
      answers: [{ text: "set by the topology of its Cluster", tooltip: [], target: "cluster" }],
      text: "set by the topology of its Cluster",
      tooltip: [],
      bounds: undefined,
      search: ["set by the topology of its Cluster"],
      pending: false,
    });
    expect(
      setBy((controlPlane) => {
        controlPlane.metadata.annotations = {
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size": "1",
          "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size": "5",
        };
      }).bounds,
    ).toBeUndefined();
  });

  it.each([
    ["not set by the topology", topology((spec) => delete spec.topology.controlPlane.replicas), undefined],
    ["no topology found", topology((spec) => delete spec.topology), undefined],
    ["Not read.", undefined, { failures: { [CLUSTER]: [FORBIDDEN] } }],
  ] as const)("are %s, with no target", (text, change, options) => {
    const { answers, pending } = setBy(change, options);

    expect(answers.map((answer) => [answer.text, answer.target])).toEqual([[text, undefined]]);
    expect(answers[0].tooltip.length > 0).toBe(text === "Not read.");
    expect(pending).toBe(false);
  });

  it("wait for the Clusters that would tell it, and say nothing for one that no topology owns", () => {
    expect(setBy(undefined, { pending: [CLUSTER] })).toMatchObject({ answers: [], text: undefined, pending: true });
    expect(onPage(setOf("without-topology")).replicas.setBy).toMatchObject({
      answers: [],
      text: undefined,
      pending: false,
    });
  });
});

describe("Versions (The details, 8; SPEC-0010, P5; SPEC-0028, P11)", () => {
  const versions = (status: Record<string, unknown>) =>
    healthy((controlPlane) => {
      controlPlane.status = status;
    }).versions;

  it("hold the versions reported in the order of the status, each with its count", () => {
    expect(onPage(setOf("upgrading")).versions).toEqual({
      wanted: { text: "v1.37.0", tooltip: undefined },
      reported: [
        { text: "v1.36.4: 1 Machine", pending: false },
        { text: "v1.37.0: 1 Machine", pending: false },
      ],
      noneWhy: undefined,
    });
  });

  it("say why none is reported, by Current", () => {
    expect(versions({}).noneWhy).toBe("not written yet");
    expect(versions({ replicas: 0 }).noneWhy).toBe("no Machine reports a version");
    expect(versions({ replicas: 2 }).noneWhy).toBe("status.versions is not written");
  });

  it("show the deprecated version alone while no other is reported, and never beside one", () => {
    const deprecated = { text: "v1.36.4", pending: false, deprecated: true };

    expect(versions({ version: "v1.36.4" })).toMatchObject({ reported: [deprecated], noneWhy: undefined });
    expect(versions({ version: "v1.36.4", versions: [] }).reported).toEqual([deprecated]);
    expect(versions({ version: "v1.36.4", versions: [{ version: "v1.37.0", replicas: 1 }] }).reported).toEqual([
      { text: "v1.37.0: 1 Machine", pending: false },
    ]);
  });
});

describe("Template (The details, 10)", () => {
  const template = (write: (template: any) => void) =>
    healthy((controlPlane) => write(controlPlane.spec.machineTemplate));
  const infrastructure = (options?: TreeSourceOptions, change?: Change) =>
    healthy(change, options).template.infrastructure as ObjectReferenceView;

  it("holds the fields of the template in the formats of the module, with the words of this kind, and no Failure domain and no Min ready", () => {
    const details = template((written) => {
      written.metadata = {
        labels: { zone: "a" },
        annotations: { note: "kept", "kubectl.kubernetes.io/last-applied-configuration": "marked-held-back" },
      };
      Object.assign(written.spec, {
        deletion: { nodeDrainTimeoutSeconds: 60, nodeVolumeDetachTimeoutSeconds: 0, nodeDeletionTimeoutSeconds: 30 },
        readinessGates: [{ conditionType: "Backed" }, { conditionType: "Draining", polarity: "Negative" }],
        taints: [{ key: "dedicated", value: "infra", effect: "NoSchedule", propagation: "Always" }],
      });
    });

    expect(rowsOf(details)).toEqual([
      "Node drain: limit 60s",
      "Volume detach: no limit",
      "Node deletion: limit 30s",
      "Readiness gates: Backed, polarity Positive; Draining, polarity Negative | The control plane adds its own to every Machine: four, and six when it manages etcd.",
      "Taints: dedicated, value infra, effect NoSchedule, propagation Always | Reach the Node only while the feature gate MachineTaintPropagation is on.",
      "Labels: zone=a",
      expect.stringMatching(/^Annotations: note=kept; .*last-applied-configuration/),
    ]);
    expect(JSON.stringify(details.template)).not.toContain("marked-held-back");
  });

  it("hides what is unset, but the limit of the Node deletion, which says what holds then", () => {
    expect(rowsOf(template((written) => delete written.metadata))).toEqual([
      "Node deletion: not set: a Machine takes 10s when it is created",
    ]);
  });

  it("holds the template of the infrastructure machines that the view read, with its self link", () => {
    const written = healthy((_controlPlane, objects) => {
      for (const object of objects) {
        if (object.kind === "DevMachineTemplate")
          Object.assign(object.metadata, { selfLink: `/of/${object.metadata.name}` });
      }
    }).template.infrastructure;

    expect(written).toEqual({
      form: "object",
      kind: "DevMachineTemplate",
      name: "freelens-capi-healthy-rclml",
      group: "infrastructure.cluster.x-k8s.io",
      selfLink: "/of/freelens-capi-healthy-rclml",
      read: { state: "found" },
      permission: undefined,
    });
  });

  it("says how the view read a template that it does not hold: loading, refused with its permission, not found, or with no definition", () => {
    expect(infrastructure({ pending: [TEMPLATE] })).toMatchObject({ read: { state: "pending" }, selfLink: undefined });
    expect(infrastructure({ failures: { [TEMPLATE]: [FORBIDDEN] } })).toMatchObject({
      read: { state: "unread", reason: "kind-not-read", failures: [FORBIDDEN] },
      permission: "get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io",
    });
    expect(
      infrastructure(undefined, (controlPlane) => {
        controlPlane.spec.machineTemplate.spec.infrastructureRef.name = "gone";
      }),
    ).toMatchObject({ name: "gone", read: { state: "unread", reason: "not-found" }, permission: undefined });
    expect(
      infrastructure({
        resolutions: {
          [TEMPLATE]: {
            state: "unresolved",
            reference: resolved(TEMPLATE).reference,
            reason: "not-served",
            failure: undefined,
          },
        },
      }),
    ).toMatchObject({ read: { state: "unread", reason: "not-served" }, permission: undefined });
  });

  it("names no template where its spec names none", () => {
    expect(template((written) => delete written.spec.infrastructureRef).template.infrastructure).toBeUndefined();
  });

  it("nests the message of a ScalingUp that is False, which says that the template is missing, and no other", () => {
    const lines = (status: string, message: string) =>
      textsOf(
        healthy((controlPlane) => Object.assign(conditionOf(controlPlane, "ScalingUp"), { status, message })).template
          .infrastructureLines,
      );
    const missing = "Scaling up would be blocked because DevMachineTemplate does not exist";

    expect(lines("False", missing)).toEqual([missing]);
    expect(lines("False", "")).toEqual([]);
    // One that is True is an activity, whose message the Status section nests (fact 10).
    expect(lines("True", missing)).toEqual([]);
    expect(onPage(setOf("no-status")).template.infrastructureLines).toEqual([]);
  });

  it("holds the template of the names of its Machines as written, and nothing for one that is unset or empty", () => {
    const names = (machineNaming: unknown) =>
      healthy((controlPlane) => {
        controlPlane.spec.machineNaming = machineNaming;
      }).template.machineNames;

    expect(names({ template: "{{ .kubeadmControlPlane.name }}-{{ .random }}" })).toBe(
      "{{ .kubeadmControlPlane.name }}-{{ .random }}",
    );
    expect(names({ template: "" })).toBeUndefined();
    expect(names(undefined)).toBeUndefined();
  });
});

describe("the kubeadm configuration (P4)", () => {
  it("gives no text of its own to any section, on the page and in the tree", () => {
    const marked = ["marked-content-of-a-file", "marked-hash-of-a-password", "marked-command"];
    const objects = setOf("healthy", (controlPlane) => {
      controlPlane.spec.kubeadmConfigSpec = {
        files: [{ path: "/etc/kubernetes/some-file", content: marked[0] }],
        users: [{ name: "some-user", passwd: marked[1] }],
        preKubeadmCommands: [marked[2]],
      };
      controlPlane.metadata.annotations = {
        ...controlPlane.metadata.annotations,
        "kubectl.kubernetes.io/last-applied-configuration": JSON.stringify({ spec: controlPlane.spec }),
      };
    });

    for (const { object, ...sections } of [onPage(objects), inTree(objects)]) {
      const shown = JSON.stringify(sections);

      // The object that the view holds has them, and the sections none.
      expect(JSON.stringify(object)).toContain(marked[0]);
      expect(shown).toContain("KubeadmControlPlaneTemplate quick-start-control-plane");
      for (const text of marked) expect(shown).not.toContain(text);
    }
  });
});
