/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { topologyHealthCheckOf, topologyPartOf } from "./health-check-topology";

import type { ClusterObject } from "../status/index";

// The cases of SPEC-0013, "Tests", "Unit", of what the topology of a Cluster says of the health check of a part (F9).

const CONTROL_PLANE = "cluster.x-k8s.io/control-plane";
const DEPLOYMENT = "topology.cluster.x-k8s.io/deployment-name";

function cluster(topology: object | undefined): ClusterObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name: "one", namespace: "a" },
    spec: { ...(topology === undefined ? {} : { topology: { classRef: { name: "quick" }, ...topology } }) },
  } as unknown as ClusterObject;
}

const CONTROL_PLANE_PART = { of: "control-plane" } as const;
const PART = { of: "machine-deployment", name: "md-1" } as const;

describe("the part of a topology that some labels name (F9)", () => {
  it("is the control plane by its label, whose value is empty, or a MachineDeployment by its name in the topology", () => {
    expect(topologyPartOf({ [CONTROL_PLANE]: "" })).toEqual(CONTROL_PLANE_PART);
    expect(topologyPartOf({ [DEPLOYMENT]: "md-1" })).toEqual(PART);
  });

  it.each([
    ["no labels", undefined],
    ["other labels", { "topology.cluster.x-k8s.io/pool-name": "mp-0" }],
    ["a name that is empty", { [DEPLOYMENT]: "" }],
  ])("is none for %s", (_, labels) => {
    expect(topologyPartOf(labels)).toBeUndefined();
  });
});

describe("what a Cluster says of the health check of a part (F9; P6, 3; P12)", () => {
  it("is nothing for a Cluster with no topology", () => {
    expect(topologyHealthCheckOf(cluster(undefined), CONTROL_PLANE_PART)).toBeUndefined();
  });

  it("is its path, by the name of a MachineDeployment and not by its index, with the values of the class while the part says none", () => {
    const of = cluster({ workers: { machineDeployments: [{ name: "md-0", healthCheck: { checks: { a: 1 } } }] } });
    const ofClass = { setInCluster: false, off: false, clusterClass: "quick" };

    expect(topologyHealthCheckOf(of, CONTROL_PLANE_PART)).toEqual({
      path: "spec.topology.controlPlane.healthCheck",
      ...ofClass,
    });
    expect(topologyHealthCheckOf(of, PART)).toEqual({
      path: "spec.topology.workers.machineDeployments[name=md-1].healthCheck",
      ...ofClass,
    });
    expect(topologyHealthCheckOf(cluster({ classRef: undefined }), PART)?.clusterClass).toBeUndefined();
  });

  it.each([
    ["checks alone", { checks: { nodeStartupTimeoutSeconds: 0 } }, true],
    ["remediation alone", { remediation: { maxInFlight: 1 } }, true],
    ["both", { checks: { nodeStartupTimeoutSeconds: 60 }, remediation: { maxInFlight: "10%" } }, true],
    ["neither", { enabled: true }, false],
    ["the two empty", { checks: {}, remediation: { triggerIf: {} } }, false],
  ])("is set in the Cluster by %s, for each of the two parts", (_, healthCheck, setInCluster) => {
    const of = cluster({
      controlPlane: { healthCheck },
      workers: { machineDeployments: [{ name: "md-0" }, { name: "md-1", healthCheck }] },
    });

    expect(topologyHealthCheckOf(of, CONTROL_PLANE_PART)?.setInCluster).toBe(setInCluster);
    expect(topologyHealthCheckOf(of, PART)?.setInCluster).toBe(setInCluster);
    expect(topologyHealthCheckOf(of, { ...PART, name: "md-0" })?.setInCluster).toBe(false);
  });

  it("is off when enabled is false alone", () => {
    const off = (healthCheck: object) =>
      topologyHealthCheckOf(cluster({ controlPlane: { healthCheck } }), CONTROL_PLANE_PART)?.off;

    expect([off({ enabled: false }), off({ enabled: true }), off({})]).toEqual([true, false, false]);
  });
});
