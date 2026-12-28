import { describe, expect, it } from "vitest";
import { fixtureSet, STATES } from "../../../test/fixture-sets";
import { at, withMetadata, withSpec } from "../../../test/status-objects";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { heldByControlPlane, memberRemovalOf } from "../status/index";
import { roleOf } from "./machine-cells";
import { memberInputOf, namesInWords } from "./member-removal";
import { MACHINE_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KindName, SourceOptions } from "../../../test/view-sources";
import type { ContextIndex } from "./context";

// What the status model takes for a member of a control plane, from the reads of a view (SPEC-0021, "What the control
// plane loses", U2), and what it answers for every control plane Machine of the fixtures of SPEC-0002.

const REMEDIATING = "control-plane-remediating";
const PLANE = "freelens-capi-control-plane-remediating-r8m2q";
const REFUSED = { refused: true, message: "it is forbidden" };

interface Setup extends SourceOptions {
  readonly change?: (object: KubeObject) => KubeObject;
  readonly without?: (object: KubeObject) => boolean;
}

function indexOf(state: string, { change, without, ...options }: Setup = {}): ContextIndex {
  const objects = fixtureSet(state)
    .filter((object) => !without?.(object))
    .map(change ?? ((object) => object));

  return sourceOf(hostObjects(objects), options).index();
}

function inputIn(state: string, name: string, setup: Setup = {}) {
  const index = indexOf(state, setup);
  const machine = index.objects.machines.items.find((item) => item.metadata.name === name);

  if (machine === undefined) throw new Error(`no Machine ${name} in ${state}`);

  const input = memberInputOf(index, machine);

  if (input === "pending") return input;
  return {
    cluster: input.cluster?.metadata.name,
    controlPlane: typeof input.controlPlane === "object" ? input.controlPlane.metadata.name : input.controlPlane,
    machines: input.machines?.map((each) => each.metadata.name),
  };
}

const onKind = (kind: string, change: (object: KubeObject) => KubeObject) => (object: KubeObject) =>
  object.kind === kind ? change(object) : object;

const WHOLE = {
  cluster: "freelens-capi-control-plane-remediating",
  controlPlane: PLANE,
  machines: [`${PLANE}-c4w7d`, `${PLANE}-f2n9s`, `${PLANE}-v5j8k`],
};

describe("the input of the model for a member of a control plane", () => {
  it("is its Cluster, the control plane that this names, and the control plane Machines alone", () => {
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`)).toEqual(WHOLE);
    expect(inputIn("healthy", "freelens-capi-healthy-d2lgq-zqlcx")).toMatchObject({
      machines: ["freelens-capi-healthy-d2lgq-zqlcx"],
    });
  });

  it.each(["clusters", "kubeadmControlPlanes", "machines"] as const)("is pending while the %s load", (kind) => {
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { pending: [kind] })).toBe("pending");
  });

  it.each<[KindName, Partial<typeof WHOLE>]>([
    ["clusters", { cluster: undefined, controlPlane: undefined }],
    ["kubeadmControlPlanes", { controlPlane: undefined }],
    ["machines", { machines: undefined }],
  ])("lacks what the refused read of the %s would give, on a load and on a refresh", (kind, lacking) => {
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { failures: { [kind]: [REFUSED] } })).toEqual({
      ...WHOLE,
      ...lacking,
    });
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { refreshes: { [kind]: REFUSED } })).toEqual({
      ...WHOLE,
      ...lacking,
    });
  });

  it("does not wait for the rest while its Cluster is deleting", () => {
    expect(
      inputIn(REMEDIATING, `${PLANE}-c4w7d`, {
        pending: ["machines", "kubeadmControlPlanes"],
        change: onKind("Cluster", (cluster) => withMetadata(cluster, { deletionTimestamp: at(-5) })),
      }),
    ).toEqual({ cluster: WHOLE.cluster, controlPlane: undefined, machines: undefined });
  });

  it("has no Cluster when its namespace holds none of the name", () => {
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { without: ({ kind }) => kind === "Cluster" })).toMatchObject({
      cluster: undefined,
      controlPlane: undefined,
    });
  });

  it("takes a control plane that is named and not there as none", () => {
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { without: ({ kind }) => kind === "KubeadmControlPlane" })).toEqual({
      ...WHOLE,
      controlPlane: "none",
    });
  });

  it("takes a Cluster that names no control plane as having none, but for a Machine that one controls", () => {
    const unnamed = onKind("Cluster", (cluster) => withSpec(cluster, { controlPlaneRef: undefined }));
    const alone = onKind("Machine", (machine) => withMetadata(machine, { ownerReferences: [] }));

    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { change: (object) => alone(unnamed(object)) })).toEqual({
      ...WHOLE,
      controlPlane: "none",
    });
    expect(inputIn(REMEDIATING, `${PLANE}-c4w7d`, { change: unnamed })).toEqual({ ...WHOLE, controlPlane: undefined });
  });

  it("does not know the control plane of a Machine that another KubeadmControlPlane controls", () => {
    const moved = `${PLANE}-c4w7d`;
    const change = (object: KubeObject) =>
      object.metadata.name === moved && object.kind === "Machine"
        ? withMetadata(object, {
            ownerReferences: object.metadata.ownerReferences?.map((owner) => ({ ...owner, name: "another" })),
          })
        : object;

    expect(inputIn(REMEDIATING, moved, { change })).toEqual({ ...WHOLE, controlPlane: undefined });
    expect(inputIn(REMEDIATING, `${PLANE}-f2n9s`, { change })).toEqual(WHOLE);
  });
});

describe("what the model answers for every control plane Machine of the fixtures", () => {
  const answers = new Map<string, string>();
  let held = 0;

  for (const state of STATES) {
    const index = indexOf(state);

    for (const machine of index.objects.machines.items) {
      if (roleOf(machine) !== MACHINE_WORDS.controlPlane) continue;

      const input = memberInputOf(index, machine);
      const removal = input === "pending" ? undefined : memberRemovalOf(machine, input);

      if (input !== "pending" && heldByControlPlane(machine, input) !== undefined) held++;
      answers.set(
        `${state} ${machine.metadata.name.slice(-5)}`,
        removal === undefined
          ? "pending"
          : removal.answer === "etcd" || removal.answer === "components"
            ? `${removal.answer}, ${removal.proven ? "proven" : "not proven"}: ${removal.notHealthy.map((name) => name.slice(-5)).join()}`
            : removal.answer,
      );
    }
  }

  it("is free, refused or warned of where the fixtures hold more than one member, or a start or an end", () => {
    expect(Object.fromEntries([...answers].filter(([, answer]) => answer !== "last"))).toEqual({
      "control-plane-remediating c4w7d": "etcd, proven: v5j8k",
      "control-plane-remediating f2n9s": "etcd, proven: v5j8k",
      "control-plane-remediating v5j8k": "free",
      "deleting cgs69": "free",
      "machine-states s2dzf": "free",
      "machine-states x5pdq": "free",
      "provisioning 6fcc7": "free",
      "scaling-up kr7ml": "free",
      "scaling-up ph4fc": "components, not proven: kr7ml",
      "scaling-up-held gztx4": "components, not proven: phjh4",
      "scaling-up-held phjh4": "free",
      "topology-pending h7qnf": "free",
      "topology-pending k2mzt": "components, not proven: h7qnf",
      "upgrading 2xtlv": "free",
      "upgrading xr8w4": "components, not proven: 2xtlv",
    });
  });

  it("is that of the last one for every other, and holds none", () => {
    expect([...answers].filter(([, answer]) => answer === "last").map(([key]) => key.split(" ")[0])).toEqual([
      "bootstrap-content",
      "control-plane-external-etcd",
      "control-plane-single",
      "health-check-states",
      "healthy",
      "ip-addresses",
      "machine-pool-states",
      "machine-pool-without-machines",
      "machine-pools",
      "machine-without-node",
      "paused",
      "remediation",
      "rolling-out",
      "rollout-states",
      "scaling-down",
      "topology-deferred",
      "topology-failed",
      "topology-hook-blocked",
      "topology-shared-class",
      "topology-states",
      "without-topology",
    ]);
    expect(held).toBe(0);
  });
});

describe("names in a sentence", () => {
  it.each([
    [[], ""],
    [["a"], "a"],
    [["a", "b"], "a and b"],
    [["a", "b", "c"], "a, b and c"],
  ])("%j", (names, words) => {
    expect(namesInWords(names)).toBe(words);
  });
});
