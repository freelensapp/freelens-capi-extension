import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import {
  classFilterSays,
  controlPlaneFilterRead,
  isOfClass,
  isOfCluster,
  listedControlPlanesOfCluster,
  listedOf,
  listedOfClass,
} from "./cluster-filter";
import { indexContext, listedControlPlanesOf } from "./context";
import { parseDetailsAddress } from "./details-address";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../status/index";
import type { ContextIndex, ListedControlPlane } from "./context";
import type { ResolvedReference } from "./references";

// The rule of the filter by Cluster of the lists and of the number of a door (SPEC-0009, P5): an object is of a Cluster
// by its `spec.clusterName` and its namespace. The objects are those of the fixtures of SPEC-0002, and one that the
// fixtures do not hold is a copy of theirs with one field changed. Beside it, the filter by ClusterClass of the page of
// the Clusters (SPEC-0012, P4): the rule, its rows, and the words of the filter; and that by Cluster of the page of the
// control planes, which finds the Cluster of a row by its reference (SPEC-0011, P2), and how the page read what tells it.

type Fields = Record<string, any>;

const HEALTHY = "freelens-capi-healthy";

const KINDS = ["Machine", "MachineDeployment", "MachinePool"] as const;

// The objects of the three kinds with a list, of three Clusters, each in a namespace of its own.
const OBJECTS = ["healthy", "rolling-out", "machine-pools"].flatMap((state) =>
  KINDS.flatMap((kind) => ofKind<KubeObject>(fixtureSet(state), kind)),
);

// The MachineDeployment of the Cluster of `healthy`, changed by a function of a copy of it.
function deployment(change: (object: Fields) => void = () => undefined): KubeObjectData {
  const [object] = ofKind<KubeObject>(fixtureSet("healthy"), "MachineDeployment");
  const copy = structuredClone(object) as unknown as Fields;

  change(copy);
  return copy as unknown as KubeObjectData;
}

const namesOf = (objects: readonly KubeObject[]) => objects.map((object) => `${object.kind} ${object.metadata.name}`);

describe("whether an object is of a Cluster (SPEC-0009, P5)", () => {
  it("is said by its spec.clusterName in the namespace of the Cluster", () => {
    expect(isOfCluster(deployment(), HEALTHY, HEALTHY)).toBe(true);
    expect(isOfCluster(deployment(), HEALTHY, "freelens-capi-rolling-out")).toBe(false);
  });

  it("is no for an object of another namespace that names the same Cluster", () => {
    const elsewhere = deployment((object) => {
      object.metadata.namespace = "freelens-capi-rolling-out";
    });

    expect(isOfCluster(elsewhere, HEALTHY, HEALTHY)).toBe(false);
  });

  it("is not said by the label of the Cluster, which an object may carry with no spec.clusterName, or lack beside one", () => {
    const labelled = deployment((object) => {
      delete object.spec.clusterName;
    });
    const unlabelled = deployment((object) => {
      delete object.metadata.labels;
    });

    expect(labelled.metadata.labels?.["cluster.x-k8s.io/cluster-name"]).toBe(HEALTHY);
    expect(isOfCluster(labelled, HEALTHY, HEALTHY)).toBe(false);
    expect(isOfCluster(unlabelled, HEALTHY, HEALTHY)).toBe(true);
  });
});

describe("the objects that a list shows (SPEC-0009, P5; SPEC-0008, P2)", () => {
  it("are all those that the page read, in their order, with no filter", () => {
    expect(OBJECTS.length).toBeGreaterThan(KINDS.length);
    expect(listedOf(OBJECTS, parseDetailsAddress(undefined))).toEqual(OBJECTS);
    expect(listedOf(OBJECTS, parseDetailsAddress(""))).toEqual(OBJECTS);
  });

  it("are those of the Cluster of the filter alone, whatever their kind", () => {
    const listed = listedOf(OBJECTS, parseDetailsAddress(`${HEALTHY}/${HEALTHY}`));

    expect(namesOf(listed)).toEqual(namesOf(KINDS.flatMap((kind) => ofKind<KubeObject>(fixtureSet("healthy"), kind))));
    expect(listed.length).toBeGreaterThan(0);
    // A Cluster that no object names, in a value of the right form.
    expect(listedOf(OBJECTS, parseDetailsAddress(`${HEALTHY}/no-such-cluster`))).toEqual([]);
  });

  it("are none for a value of another form than <namespace>/<name>", () => {
    for (const value of [HEALTHY, `${HEALTHY}/`, `${HEALTHY}/${HEALTHY}/x`]) {
      expect(parseDetailsAddress(value).state, value).toBe("invalid");
      expect(listedOf(OBJECTS, parseDetailsAddress(value)), value).toEqual([]);
    }
  });
});

// The filter by Cluster of the control planes (SPEC-0011, P2): the rows of the page of a set, and the parameter.
describe("the control planes of a Cluster (SPEC-0011, P2)", () => {
  const KAMAJI = "freelens-capi-kamaji-healthy";
  const GROUP = "controlplane.cluster.x-k8s.io";
  const CLUSTER = "cluster.x-k8s.io/Cluster";
  const REFUSED = { refused: true, message: "forbidden" };

  // The index of the page over the objects of a set, as the case changes them, and its rows.
  function pageOf(
    state: string,
    change: (objects: Fields[]) => void = () => undefined,
    options: TreeSourceOptions = {},
  ): { index: ContextIndex; listed: readonly ListedControlPlane[] } {
    const objects = structuredClone(fixtureSet(state)) as unknown as Fields[];
    const { namespace, name } = (objects.find(({ kind }) => kind === "Cluster") as Fields).metadata;

    change(objects);

    const source = treeSourceOf(objects as unknown as KubeObjectData[], { cluster: { namespace, name }, ...options });
    const index = indexContext({ ...source.objects, clusters: source.clusters });

    return { index, listed: listedControlPlanesOf(index) };
  }

  const of = (objects: Fields[], kind: string) => objects.find((object) => object.kind === kind) as Fields;
  const rowsOf = ({ index, listed }: ReturnType<typeof pageOf>, value: string | undefined) =>
    listedControlPlanesOfCluster(index, listed, parseDetailsAddress(value)).map(
      ({ kind, object }) => `${kind} ${object.metadata.name}`,
    );

  describe("the rows of the page", () => {
    it("are the same list with no filter, and none for a value that names no Cluster", () => {
      const { index, listed } = pageOf("healthy");

      expect(listed.length).toBeGreaterThan(0);
      expect(listedControlPlanesOfCluster(index, listed, parseDetailsAddress(undefined))).toBe(listed);
      expect(listedControlPlanesOfCluster(index, listed, parseDetailsAddress(HEALTHY))).toEqual([]);
    });

    it.each([
      ["healthy", HEALTHY, "KubeadmControlPlane freelens-capi-healthy-d2lgq"],
      ["kamaji-healthy", KAMAJI, `KamajiControlPlane ${KAMAJI}`],
    ])(
      "are the one that the Cluster of %s names, and none for another name or another namespace",
      (state, name, row) => {
        const page = pageOf(state);

        expect(rowsOf(page, `${name}/${name}`)).toEqual([row]);
        expect(rowsOf(page, `${name}/another`)).toEqual([]);
        expect(rowsOf(page, `another/${name}`)).toEqual([]);
      },
    );

    it("leave out one that no Cluster names, whatever its label", () => {
      const page = pageOf("healthy", (objects) => {
        const unnamed = structuredClone(of(objects, "KubeadmControlPlane"));

        unnamed.metadata.name = "unnamed";
        objects.push(unnamed);
      });

      expect(page.listed).toHaveLength(2);
      expect(page.listed.map(({ object }) => object.metadata.labels?.["cluster.x-k8s.io/cluster-name"])).toEqual([
        HEALTHY,
        HEALTHY,
      ]);
      expect(rowsOf(page, `${HEALTHY}/${HEALTHY}`)).toEqual(["KubeadmControlPlane freelens-capi-healthy-d2lgq"]);
    });

    it("are, for one that two Clusters name, under the first by name alone, as its row names it", () => {
      const page = pageOf("healthy", (objects) => {
        const second = structuredClone(of(objects, "Cluster"));

        second.metadata.name = "a-first-cluster";
        objects.push(second);
      });

      expect(rowsOf(page, `${HEALTHY}/a-first-cluster`)).toEqual(["KubeadmControlPlane freelens-capi-healthy-d2lgq"]);
      expect(rowsOf(page, `${HEALTHY}/${HEALTHY}`)).toEqual([]);
    });

    it("leave out one of another namespace, whose name is that of the one that the Cluster names", () => {
      const page = pageOf("healthy");
      const [plane] = page.listed;
      const { metadata } = plane.object;
      const elsewhere = { ...plane, object: { ...plane.object, metadata: { ...metadata, namespace: "elsewhere" } } };

      expect(rowsOf({ ...page, listed: [elsewhere] }, `${HEALTHY}/${HEALTHY}`)).toEqual([]);
      expect(rowsOf({ ...page, listed: [plane] }, `${HEALTHY}/${HEALTHY}`)).toHaveLength(1);
    });

    it("tell two kinds with one name apart, by the kind that the Cluster names", () => {
      const page = pageOf("kamaji-healthy");
      const kubeadm = {
        id: `${GROUP}/KubeadmControlPlane`,
        group: GROUP,
        kind: "KubeadmControlPlane",
        object: { ...page.listed[0].object },
      };

      expect(rowsOf({ ...page, listed: [kubeadm, ...page.listed] }, `${KAMAJI}/${KAMAJI}`)).toEqual([
        `KamajiControlPlane ${KAMAJI}`,
      ]);
    });
  });

  describe("how the page read what tells them", () => {
    const readOf = (
      { index }: ReturnType<typeof pageOf>,
      value: string | undefined = `${HEALTHY}/${HEALTHY}`,
    ): ReturnType<typeof controlPlaneFilterRead> => controlPlaneFilterRead(index, parseDetailsAddress(value));
    const PLANES = `${GROUP}/KubeadmControlPlane`;
    const none = () => undefined;

    it("is read with no filter and for a value that names no Cluster, whatever the page read", () => {
      const page = pageOf("healthy", none, { pending: [CLUSTER] });

      expect(readOf(page, "")).toEqual({ read: "read", noun: "control planes" });
      expect(readOf(page, HEALTHY)).toEqual({ read: "read", noun: "control planes" });
    });

    it.each<[string, TreeSourceOptions, string | undefined, ReturnType<typeof controlPlaneFilterRead>]>([
      ["both read", {}, undefined, { read: "read", noun: "control planes" }],
      ["the Clusters still loading", { pending: [CLUSTER] }, undefined, { read: "pending", noun: "control planes" }],
      ["the Clusters held back", { failures: { [CLUSTER]: [REFUSED] } }, undefined, { read: "held", noun: "Clusters" }],
      ["a namespace that is not selected", {}, "elsewhere/a", { read: "outside", noun: "control planes" }],
      ["a Cluster that is not there", {}, `${HEALTHY}/gone`, { read: "read", noun: "control planes" }],
      [
        "a cluster that serves no Clusters",
        { notServed: [CLUSTER] },
        undefined,
        { read: "read", noun: "control planes" },
      ],
      ["its kind still loading", { pending: [PLANES] }, undefined, { read: "pending", noun: "control planes" }],
      [
        "its kind held back",
        { failures: { [PLANES]: [REFUSED] } },
        undefined,
        { read: "held", noun: "control planes" },
      ],
    ])("is, with %s, as that read", (_what, options, value, read) => {
      expect(readOf(pageOf("healthy", none, options), value)).toEqual(read);
    });

    it("waits for the definitions of a kind, and is unread, never held back, for one that they do not resolve, with the control plane that the Cluster names", () => {
      const kind = `${GROUP}/KamajiControlPlane`;
      const reference = { apiGroup: GROUP, kind: "KamajiControlPlane", name: "" };
      const unresolved: ResolvedReference = {
        state: "unresolved",
        reason: "no-known-version",
        reference,
        failure: undefined,
      };
      const at = (resolution: ResolvedReference) =>
        readOf(pageOf("kamaji-healthy", none, { resolutions: { [kind]: resolution } }), `${KAMAJI}/${KAMAJI}`);

      expect(at({ state: "pending", reference })).toEqual({ read: "pending", noun: "control planes" });
      expect(at(unresolved)).toEqual({
        read: "unread",
        address: { state: "object", group: GROUP, kind: "KamajiControlPlane", namespace: KAMAJI, name: KAMAJI },
        resolution: unresolved,
      });
      expect(at(resolved(kind))).toEqual({ read: "read", noun: "control planes" });
    });

    it("is unread for the KubeadmControlPlanes of a cluster that does not serve them", () => {
      expect(readOf(pageOf("healthy", none, { notServed: [PLANES] }))).toMatchObject({
        read: "unread",
        address: { kind: "KubeadmControlPlane", namespace: HEALTHY, name: "freelens-capi-healthy-d2lgq" },
        resolution: { state: "resolved" },
      });
    });

    it("is read for a Cluster that names no control plane, or one of a kind that the page does not follow", () => {
      const unnamed = pageOf("healthy", (objects) => {
        delete of(objects, "Cluster").spec.controlPlaneRef;
      });
      const followed = pageOf("healthy");
      const { objects } = followed.index;
      const unfollowed = {
        ...followed,
        index: { ...followed.index, objects: { ...objects, controlPlanes: new Map() } },
      };

      expect(readOf(unnamed)).toEqual({ read: "read", noun: "control planes" });
      expect(readOf(unfollowed)).toEqual({ read: "read", noun: "control planes" });
    });
  });
});

// Every Cluster of the fixtures, with the namespace and the name of the class that its topology names, as its file has
// them, the namespace of the Cluster for a reference that names none; undefined with no topology.
const CLUSTERS = STATES.flatMap((state) => ofKind<KubeObject>(fixtureSet(state), "Cluster")).map((cluster) => {
  const reference = (cluster as unknown as Fields).spec?.topology?.classRef;

  return {
    cluster,
    data: cluster as unknown as KubeObjectData,
    names:
      reference === undefined ? undefined : `${reference.namespace ?? cluster.metadata.namespace}/${reference.name}`,
  };
});

const SHARED = "freelens-capi-topology-shared-class";
const CLASS_NAMESPACE = "freelens-capi-topology-states";
const CLASS = "topology-full";

// The Cluster of a state, changed by a function of a copy of it.
function clusterOf(state: string, change: (object: Fields) => void = () => undefined): KubeObjectData {
  const [object] = ofKind<KubeObject>(fixtureSet(state), "Cluster");
  const copy = structuredClone(object) as unknown as Fields;

  change(copy);
  return copy as unknown as KubeObjectData;
}

describe("whether a Cluster is of a ClusterClass (SPEC-0012, P4)", () => {
  it("is said by the name of its reference in the namespace that the reference names, not in its own", () => {
    const shared = clusterOf("topology-shared-class");

    expect(isOfClass(shared, CLASS_NAMESPACE, CLASS)).toBe(true);
    expect(isOfClass(shared, SHARED, CLASS)).toBe(false);
    expect(isOfClass(shared, CLASS_NAMESPACE, "another")).toBe(false);
  });

  it("is said in the namespace of the Cluster for a reference that names none, or an empty one", () => {
    const empty = clusterOf("topology-states", (object) => {
      object.spec.topology.classRef.namespace = "";
    });

    for (const cluster of [clusterOf("topology-states"), empty]) {
      expect(isOfClass(cluster, CLASS_NAMESPACE, CLASS)).toBe(true);
      expect(isOfClass(cluster, SHARED, CLASS)).toBe(false);
      expect(isOfClass(cluster, "", CLASS)).toBe(false);
    }
  });

  it("is no for a Cluster with no topology", () => {
    const without = clusterOf("topology-states", (object) => {
      delete object.spec.topology;
    });

    expect(isOfClass(without, CLASS_NAMESPACE, CLASS)).toBe(false);
  });

  it("is yes, for every Cluster of the fixtures, for the class that its topology names and for no other", () => {
    const classes = [...new Set(CLUSTERS.flatMap(({ names }) => (names === undefined ? [] : [names])))];

    expect(classes.length).toBeGreaterThan(1);
    expect(CLUSTERS.some(({ names }) => names === undefined)).toBe(true);
    for (const { cluster, data, names } of CLUSTERS) {
      const of = classes.filter((address) => {
        const [namespace, name] = address.split("/");

        return isOfClass(data, namespace, name);
      });

      expect(of, cluster.metadata.name).toEqual(names === undefined ? [] : [names]);
    }
  });
});

describe("the Clusters that the page of the Clusters shows under the filter by ClusterClass (SPEC-0012, P4)", () => {
  const clusters = CLUSTERS.map(({ cluster }) => cluster);

  it("are all those that the page read, in their order, with no filter", () => {
    expect(clusters.length).toBeGreaterThan(1);
    expect(listedOfClass(clusters, parseDetailsAddress(undefined))).toEqual(clusters);
    expect(listedOfClass(clusters, parseDetailsAddress(""))).toEqual(clusters);
  });

  it("are those of the class alone, that of another namespace that names it among them", () => {
    expect(
      listedOfClass(clusters, parseDetailsAddress(`${CLASS_NAMESPACE}/${CLASS}`)).map(
        (cluster) => cluster.metadata.namespace,
      ),
    ).toEqual([SHARED, CLASS_NAMESPACE]);
    expect(listedOfClass(clusters, parseDetailsAddress(`${SHARED}/${CLASS}`))).toEqual([]);
  });

  it("are none for a value of another form than <namespace>/<name>", () => {
    for (const value of [CLASS, `${CLASS_NAMESPACE}/`, `${CLASS_NAMESPACE}/${CLASS}/x`]) {
      expect(listedOfClass(clusters, parseDetailsAddress(value)), value).toEqual([]);
    }
  });
});

describe("what the page of the Clusters says of the filter by ClusterClass (SPEC-0012, P4)", () => {
  const filter = parseDetailsAddress(`${CLASS_NAMESPACE}/${CLASS}`);
  const READS = ["pending", "held", "outside", "read"] as const;

  it("is nothing with no filter, however the page read", () => {
    for (const read of READS) {
      expect(classFilterSays(parseDetailsAddress(undefined), read, 0), read).toBeUndefined();
      expect(classFilterSays(parseDetailsAddress(undefined), read, 2), read).toBeUndefined();
    }
  });

  it("is that a value of another form names no ClusterClass, as written", () => {
    expect(classFilterSays(parseDetailsAddress("no-slash"), "read", 0)).toEqual({
      state: "invalid",
      words: 'The address names no ClusterClass: the value of class is "no-slash", which is not <namespace>/<name>.',
    });
  });

  it("is that no Cluster read is of the class, only with no row and the namespace of the class read", () => {
    expect(classFilterSays(filter, "read", 0)).toEqual({
      state: "empty",
      words: "No Clusters of the ClusterClass topology-full in the selected namespaces",
    });
    expect(classFilterSays(filter, "read", 1)).toBeUndefined();
  });

  it("is that the namespace of the class is not selected, or that its Clusters are held back, never the one for the other, with rows and without", () => {
    for (const rows of [0, 1]) {
      expect(classFilterSays(filter, "outside", rows)).toEqual({
        state: "outside",
        words:
          "The namespace freelens-capi-topology-states of the ClusterClass topology-full is not selected in the namespace filter, so the page has not read the Clusters of that namespace.",
      });
      expect(classFilterSays(filter, "held", rows)).toEqual({
        state: "held",
        words:
          "The Clusters of the namespace freelens-capi-topology-states could not be read, and are held back until a load of them ends well.",
      });
    }
  });

  it("is the spinner while the Clusters of that namespace are still to load, with no row alone", () => {
    expect(classFilterSays(filter, "pending", 0)).toEqual({ state: "pending" });
    expect(classFilterSays(filter, "pending", 1)).toBeUndefined();
  });
});
