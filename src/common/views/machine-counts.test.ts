/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { treeSourceOf } from "../../../test/tree-sources";
import { indexContext } from "./context";
import { machineCountsOf } from "./machine-counts";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachineObject } from "../status/index";
import type { CountedResult } from "./tree-rows";

// The count of the Machines that an object controls (SPEC-0010, P9; SPEC-0011, P10), with the results that each case
// writes for them, by the name of the Machine.

const SET = "control-plane-remediating";
const NAMESPACE = `freelens-capi-${SET}`;
const MACHINES = ofKind(fixtureSet(SET), "Machine") as unknown as MachineObject[];

function indexOf(options: TreeSourceOptions = {}) {
  const source = treeSourceOf(fixtureSet(SET) as unknown as KubeObjectData[], options);

  return indexContext({ ...source.objects, clusters: source.clusters });
}

function resultOf(health: string, pending = false): CountedResult {
  return {
    status: { health: { health, restsOn: { form: "none" }, issues: [] }, freshness: [] },
    pending,
  } as unknown as CountedResult;
}

describe("machineCountsOf", () => {
  const counted = (...results: CountedResult[]) =>
    machineCountsOf(indexOf(), NAMESPACE, MACHINES.slice(0, results.length), (machine) => {
      return results[MACHINES.indexOf(machine)];
    });

  it("counts them by the results that the view gives, worst first, one alone in the singular", () => {
    expect(MACHINES).toHaveLength(3);
    expect(counted(resultOf("Healthy"), resultOf("Unhealthy"), resultOf("Healthy"))).toEqual({
      state: "counted",
      total: 3,
      counts: "3 Machines: 1 Unhealthy, 2 Healthy",
    });
    expect(counted(resultOf("Degraded"))).toEqual({ state: "counted", total: 1, counts: "1 Machine: 1 Degraded" });
  });

  it("keeps their number and gives no counts while one of them waits for an input", () => {
    expect(counted(resultOf("Healthy"), resultOf("Unhealthy", true))).toEqual({
      state: "counted",
      total: 2,
      counts: undefined,
    });
  });

  it("is none for an object that controls no Machine, and pending while the Machines load", () => {
    expect(counted()).toEqual({ state: "none" });
    expect(machineCountsOf(indexOf(), NAMESPACE, "pending", () => resultOf("Healthy"))).toEqual({ state: "pending" });
  });

  it("says that they are not read, with each message, and the permission after a refusal alone", () => {
    const heldBy = (refused: boolean) => {
      const failure = { refused, message: "the answer of the API server" };
      const index = indexOf({ failures: { "cluster.x-k8s.io/Machine": [failure] } });

      return machineCountsOf(index, NAMESPACE, "held", () => resultOf("Healthy"));
    };
    const held = {
      state: "not-read",
      why: "Not read. Its kind could not be read in the namespace of the Cluster.",
      messages: ["the answer of the API server"],
    };

    expect(heldBy(true)).toEqual({ ...held, permission: "get, list and watch on machines of cluster.x-k8s.io" });
    expect(heldBy(false)).toEqual({ ...held, permission: undefined });
  });

  it("says that their namespace is not selected, with no message and no permission", () => {
    expect(machineCountsOf(indexOf(), NAMESPACE, "not-read", () => resultOf("Healthy"))).toEqual({
      state: "not-read",
      why: "Not read. The Machines of this namespace are not read: it is not selected in the namespace filter.",
      messages: [],
      permission: undefined,
    });
  });
});
