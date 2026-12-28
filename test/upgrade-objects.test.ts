/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the upgrade make and name (SPEC-0025, "Tests"), with no cluster: their objects, the policy that
// refuses a version, the requests whole, against those of the spec and those that the code under test makes, and what
// they read back.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, creationLevels } from "../e2e/scripts/fixtures.mts";
import { ACTIONS_NAMESPACE } from "../integration/__tests__/actions-objects";
import {
  changedBesideVersion,
  checkOf,
  minorsAfter,
  reviewOfUpgrade,
  SHARED_CLASS,
  UPGRADE_CLASS,
  UPGRADE_CLUSTERS,
  UPGRADE_POLICY,
  UPGRADE_POLICY_WORDS,
  upgradeNamespaceOf,
  upgradeObjects,
  upgradeOf,
  upgradePolicyObjects,
  versionedResource,
} from "../integration/__tests__/upgrade-objects";
import { jsonPatchOf } from "../src/common/views/write-requests";
import { fixtureSet } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { UpgradeSets } from "../integration/__tests__/upgrade-objects";

type Fields = Record<string, any>;

const SETS: UpgradeSets = {
  healthy: fixtureSet("healthy"),
  machinePools: fixtureSet("machine-pools"),
  paused: fixtureSet("paused"),
  upgrading: fixtureSet("upgrading"),
  topologyDeferred: fixtureSet("topology-deferred"),
  topologySharedClass: fixtureSet("topology-shared-class"),
};
const NAMESPACE = upgradeNamespaceOf(ACTIONS_NAMESPACE);
const OBJECTS = upgradeObjects(SETS, NAMESPACE);

const keyOf = ({ kind, metadata }: KubeObject) => `${kind}/${metadata.name}`;
const find = (kind: string, name: string) =>
  OBJECTS.find((object) => keyOf(object) === `${kind}/${name}`) as KubeObject;
const topologyOf = (object: KubeObject) => (object.spec as Fields).topology;

describe("the objects of the steps of the upgrade", () => {
  it("are in a namespace that the scripts take, which is that of no state and not that of the session", () => {
    expect(NAMESPACE).toBe("freelens-capi-actions-upgrade");
    expect(ownNamespaceProblem(NAMESPACE)).toBeUndefined();
    expect([...new Set(OBJECTS.map(({ metadata }) => metadata.namespace))]).toEqual([NAMESPACE]);
  });

  it("are each once by name and by uid, and none is a Secret or a ConfigMap", () => {
    const uids = OBJECTS.flatMap(({ metadata }) => (metadata.uid === undefined ? [] : [metadata.uid]));

    expect(new Set(OBJECTS.map(keyOf)).size).toBe(OBJECTS.length);
    expect(new Set(uids).size).toBe(uids.length);
    expect(OBJECTS.filter(({ kind }) => kind === "Secret" || kind === "ConfigMap")).toEqual([]);
  });

  it("can be applied: every owner is among them, and the scripts make a plan of each", () => {
    const plans = OBJECTS.map((object) => applyPlan(object, 0));

    expect(creationLevels(plans.map((plan) => plan.create)).flat()).toHaveLength(OBJECTS.length);
  });

  it("hold the Cluster of each state with its topology, on the class with no list or on the one of another namespace", () => {
    const classOf = (name: string) => topologyOf(find("Cluster", name)).classRef;

    expect(OBJECTS.filter(({ kind }) => kind === "Cluster").map(({ metadata }) => metadata.name)).toEqual([
      "freelens-capi-healthy",
      "freelens-capi-machine-pools",
      "freelens-capi-paused",
      "freelens-capi-upgrading",
      "freelens-capi-topology-deferred",
      "freelens-capi-topology-shared-class",
    ]);
    for (const state of ["healthy", "machinePools", "paused", "upgrading"] as const) {
      expect(classOf(UPGRADE_CLUSTERS[state]), state).toEqual({ name: UPGRADE_CLASS });
    }
    expect((find("ClusterClass", UPGRADE_CLASS).spec as Fields).kubernetesVersions).toBeUndefined();
    expect(classOf(UPGRADE_CLUSTERS.topologySharedClass)).toEqual(SHARED_CLASS);
    expect(OBJECTS.some((object) => keyOf(object) === `ClusterClass/${SHARED_CLASS.name}`)).toBe(false);
  });

  it("count on a shared class whose list ends at the version of its Cluster", () => {
    const shared = fixtureSet("topology-states").find((each) => keyOf(each) === `ClusterClass/${SHARED_CLASS.name}`);

    expect((shared?.spec as Fields).kubernetesVersions.at(-1)).toBe(
      topologyOf(find("Cluster", UPGRADE_CLUSTERS.topologySharedClass)).version,
    );
  });

  it("fail when a set does not hold the Cluster of its state, and leave the files as they were", () => {
    expect(() => upgradeObjects({ ...SETS, paused: [] }, NAMESPACE)).toThrow(
      "The set paused of the steps of the upgrade holds no Cluster freelens-capi-paused",
    );
    expect(SETS.healthy.every(({ metadata }) => metadata.namespace === "freelens-capi-healthy")).toBe(true);
  });
});

describe("the versions of the steps", () => {
  it("come a number of minors after another, with the patch asked", () => {
    expect(minorsAfter("v1.37.0", 1)).toBe("v1.38.0");
    expect(minorsAfter("v1.36.4", 2, 3)).toBe("v1.38.3");
    expect(minorsAfter("v1.9.1", 1)).toBe("v1.10.0");
    expect(() => minorsAfter("1.37", 1)).toThrow("1.37 is no version of Kubernetes");
  });
});

describe("the policy that refuses a version", () => {
  it("refuses that version alone, on one resource, in one namespace, with its sentence", () => {
    const ruleOf = ([{ spec }]: KubeObject[]) => (spec as Fields).matchConstraints.resourceRules;
    const clusters = upgradePolicyObjects("clusters", "v1.38.0", NAMESPACE);
    const controlPlanes = upgradePolicyObjects("kubeadmcontrolplanes", "v1.38.0", NAMESPACE);

    expect(clusters.map(({ kind, metadata }) => `${kind} ${metadata.name}`)).toEqual([
      `ValidatingAdmissionPolicy ${UPGRADE_POLICY}`,
      `ValidatingAdmissionPolicyBinding ${UPGRADE_POLICY}`,
    ]);
    expect(ruleOf(clusters)).toEqual([
      { apiGroups: ["cluster.x-k8s.io"], apiVersions: ["v1beta2"], operations: ["UPDATE"], resources: ["clusters"] },
    ]);
    expect(ruleOf(controlPlanes)).toEqual([
      {
        apiGroups: ["controlplane.cluster.x-k8s.io"],
        apiVersions: ["v1beta2"],
        operations: ["UPDATE"],
        resources: ["kubeadmcontrolplanes"],
      },
    ]);
    expect((clusters[0].spec as Fields).validations).toEqual([
      {
        expression: "!has(object.spec.topology) || object.spec.topology.version != 'v1.38.0'",
        message: UPGRADE_POLICY_WORDS,
      },
    ]);
    expect((controlPlanes[0].spec as Fields).validations).toEqual([
      { expression: "object.spec.version != 'v1.38.0'", message: UPGRADE_POLICY_WORDS },
    ]);
    expect(clusters[1].spec).toEqual({
      policyName: UPGRADE_POLICY,
      validationActions: ["Deny"],
      matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": NAMESPACE } } },
    });
  });
});

// The requests of the spec, "The requests", with its names, written by hand.
describe("the requests that a step names", () => {
  const cluster = { namespace: "default", name: "md", uid: "0a1b" };
  const controlPlane = { namespace: "default", name: "md-x", uid: "2c3d" };

  it("are the PATCH of the Cluster, whole, as the code under test makes its body", () => {
    const named = upgradeOf(cluster, null, "v1.35.2", "v1.37.0");

    expect(named).toEqual({
      method: "PATCH",
      path: "/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md",
      query: "",
      body: [
        { op: "test", path: "/metadata/uid", value: "0a1b" },
        { op: "test", path: "/spec/paused", value: null },
        { op: "test", path: "/spec/topology/version", value: "v1.35.2" },
        { op: "replace", path: "/spec/topology/version", value: "v1.37.0" },
      ],
    });
    expect(
      jsonPatchOf({
        verb: "patch",
        target: { ...cluster, group: "cluster.x-k8s.io", version: "v1beta2", kind: "Cluster", resource: "clusters" },
        path: "/spec/topology/version",
        label: "spec.topology.version",
        from: "v1.35.2",
        to: "v1.37.0",
        guards: [{ path: "/spec/paused", value: null }],
      }),
    ).toEqual(named.body);
    expect((upgradeOf(cluster, false, "v1.35.2", "v1.37.0").body as Fields[])[1]).toEqual({
      op: "test",
      path: "/spec/paused",
      value: false,
    });
  });

  it("are the dry run on the control plane, whole, with its query", () => {
    expect(checkOf(controlPlane, "v1.36.4")).toEqual({
      method: "PATCH",
      path: "/api-kube/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/md-x",
      query: "?dryRun=All",
      body: [
        { op: "test", path: "/metadata/uid", value: "2c3d" },
        { op: "add", path: "/spec/version", value: "v1.36.4" },
      ],
    });
  });

  it("are the question about each of the two objects, in its own group", () => {
    const attributes = (named: ReturnType<typeof reviewOfUpgrade>) => (named.body as Fields).spec.resourceAttributes;

    expect(reviewOfUpgrade("clusters", cluster)).toEqual({
      method: "POST",
      path: "/api-kube/apis/authorization.k8s.io/v1/selfsubjectaccessreviews",
      query: "",
      body: {
        apiVersion: "authorization.k8s.io/v1",
        kind: "SelfSubjectAccessReview",
        spec: {
          resourceAttributes: {
            verb: "patch",
            group: "cluster.x-k8s.io",
            resource: "clusters",
            namespace: "default",
            name: "md",
          },
        },
      },
    });
    expect(attributes(reviewOfUpgrade("kubeadmcontrolplanes", controlPlane))).toEqual({
      verb: "patch",
      group: "controlplane.cluster.x-k8s.io",
      resource: "kubeadmcontrolplanes",
      namespace: "default",
      name: "md-x",
    });
  });

  it("have the resource that kubectl reads at the version of the requests", () => {
    expect(versionedResource("clusters")).toBe("clusters.v1beta2.cluster.x-k8s.io");
    expect(versionedResource("kubeadmcontrolplanes")).toBe(
      "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io",
    );
  });
});

describe("what an upgrade left of the spec of a Cluster", () => {
  const before = find("Cluster", UPGRADE_CLUSTERS.healthy);
  const changed = (change: (spec: Fields) => void) => {
    const after = structuredClone(before);

    change(after.spec as Fields);
    return changedBesideVersion(before, after);
  };

  it("has nothing to say of the version alone, whatever the order of the keys", () => {
    expect(
      changed((spec) => {
        const { classRef, ...rest } = spec.topology;

        spec.topology = { ...rest, version: "v1.38.0", classRef };
      }),
    ).toEqual([]);
  });

  it("names each field that changed, came or went, of the topology too", () => {
    expect(
      changed((spec) => {
        spec.paused = true;
        delete spec.controlPlaneRef;
        spec.topology.workers.machineDeployments[0].replicas = 7;
        spec.topology.version = "v1.38.0";
      }),
    ).toEqual(["spec.controlPlaneRef changed", "spec.paused changed", "spec.topology.workers changed"]);
  });
});
