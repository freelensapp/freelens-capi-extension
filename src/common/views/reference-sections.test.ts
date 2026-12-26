import { describe, expect, it } from "vitest";
import { fixtureSet } from "../../../test/fixture-sets";
import { treeSourceOf } from "../../../test/tree-sources";
import { indexContext } from "./context";
import { clusterPlaceOf, referenceView } from "./reference-sections";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { ClusterObject, KubeObjectData } from "../status/index";
import type { ContextIndex, MachineClusterInput } from "./context";
import type { ObjectReference } from "./reference-sections";

// What the details of every kind share of the objects that an object names: the row Cluster of the section Place, and
// the reference to a bootstrap object that only the tree lists, the KubeadmConfigTemplate of a MachineDeployment among
// them (SPEC-0009, P11, P12). The sections Bootstrap and Infrastructure have the rest of their cases in
// `machine-details.test.ts` and `machine-pool-details.test.ts`.

const NAMESPACE = "freelens-capi-healthy";
const GROUP = "bootstrap.cluster.x-k8s.io";
const FORBIDDEN = { refused: true, message: "forbidden" };
const objects = fixtureSet("healthy") as KubeObjectData[];
const cluster = { object: objects.find((object) => object.kind === "Cluster") as ClusterObject };
const deployment = objects.find((object) => object.kind === "MachineDeployment") as KubeObjectData;

function indexOf(options: TreeSourceOptions = {}): ContextIndex {
  const source = treeSourceOf(objects, options);

  return indexContext({ ...source.objects, clusters: source.clusters });
}

const REFUSED = indexOf({ failures: { "cluster.x-k8s.io/Cluster": [FORBIDDEN] } });
const PERMISSION = "get, list and watch on clusters of cluster.x-k8s.io";

describe("the Cluster of the section Place", () => {
  it("is the one that spec.clusterName names in the namespace of the object, with how the view read it", () => {
    expect(clusterPlaceOf(indexOf(), deployment, cluster)).toEqual({
      namespace: NAMESPACE,
      name: NAMESPACE,
      read: cluster,
      messages: [],
      permission: undefined,
    });
  });

  it("carries the messages of the cluster and the permission when the Clusters are held back, and then alone", () => {
    expect(clusterPlaceOf(REFUSED, deployment, "held")).toMatchObject({
      read: "held",
      messages: ["forbidden"],
      permission: PERMISSION,
    });
    expect(clusterPlaceOf(REFUSED, deployment, "not-found")).toMatchObject({ messages: [], permission: undefined });
  });

  it("has an empty name for an object that names none", () => {
    expect(clusterPlaceOf(indexOf(), { ...deployment, spec: {} }, "not-found").name).toBe("");
  });
});

describe("the reference to a KubeadmConfigTemplate (SPEC-0009, P11, P12)", () => {
  const WORDS = "The words of the Cluster";
  const OPENS = "It opens in the tree of its Cluster, which the view does not know.";
  const refer = (
    kind: string,
    read: MachineClusterInput,
    options: { readonly index?: ContextIndex; readonly group?: string } = {},
  ): ObjectReference | undefined =>
    referenceView(
      options.index ?? indexOf(),
      { object: deployment, cluster: read, clusterWords: WORDS, namespace: NAMESPACE },
      new Map(),
      { apiGroup: options.group ?? GROUP, kind, name: "one" },
    );
  const NODE = {
    form: "node",
    kind: "KubeadmConfigTemplate",
    name: "one",
    group: GROUP,
    node: `${GROUP}/KubeadmConfigTemplate/one`,
  };

  it("is its node in the tree of the Cluster that the view read, with no read of the template", () => {
    expect(refer("KubeadmConfigTemplate", cluster)).toEqual({ ...NODE, cluster: { state: "known" } });
    expect(refer("KubeadmConfig", cluster)).toMatchObject({ form: "node", node: `${GROUP}/KubeadmConfig/one` });
  });

  it("waits while the Clusters load", () => {
    expect(refer("KubeadmConfigTemplate", "pending")).toEqual({ ...NODE, cluster: { state: "pending" } });
  });

  it("is text with the words of the Cluster when the view does not know it, with the answers when it is held", () => {
    expect(refer("KubeadmConfigTemplate", "held", { index: REFUSED })).toEqual({
      ...NODE,
      cluster: {
        state: "unknown",
        why: `${OPENS} ${WORDS}.`,
        messages: ["forbidden"],
        permission: PERMISSION,
      },
    });
    expect(refer("KubeadmConfigTemplate", "not-found")).toEqual({
      ...NODE,
      cluster: { state: "unknown", why: `${OPENS} ${WORDS}.`, messages: [], permission: undefined },
    });
  });

  it("is no node for a kind of that name in another group, nor for the template of another provider in the same one", () => {
    expect(refer("KubeadmConfigTemplate", cluster, { group: "bootstrap.dev.example" })?.form).toBe("object");
    expect(refer("ExampleConfigTemplate", cluster)?.form).toBe("object");
  });
});
