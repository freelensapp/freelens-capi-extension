// The expectations that the session of the MachinePools reads in Freelens (SPEC-0010, "Tests", "In Freelens, on the
// definitions and the fixtures"; P4, P5, P12, P13, P17), written by hand in `machine-pool-expectations.ts`, checked here
// against the files of the sets and against what the model and the cells of the list give them with no app, so that a
// session that does not find them in the page finds a fault of the page, not of its expectations.

import { describe, expect, it } from "vitest";
import {
  EXPECTED_MACHINE_POOLS,
  EXPECTED_POOL_DETAILS,
  MACHINE_POOL_STATES,
  MACHINE_POOLS_ORDER,
} from "../integration/__tests__/machine-pool-expectations";
import { modelPoolDetails, modelPoolRows } from "../integration/__tests__/machine-pools-checks";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

const MINUTE = 60 * 1000;

// The times of a session within the window of 25 minutes after the apply of the fixtures, whose times move to it.
const WINDOW = [1, 12, 24].map((minutes) => CAPTURE + minutes * MINUTE);

const POOLED = Object.keys(EXPECTED_MACHINE_POOLS);

// The objects of a set as a session reads them: created, and deleted for those that are, at the apply, whose moment the
// API server writes in their times, the capture here (SPEC-0002, "Notes and deviations").
function applied(objects: readonly KubeObject[]): KubeObject[] {
  const at = new Date(CAPTURE).toISOString().replace(".000Z", "Z");

  return objects.map((object) => ({
    ...object,
    metadata: {
      ...object.metadata,
      creationTimestamp: at,
      ...(object.metadata.deletionTimestamp === undefined ? {} : { deletionTimestamp: at }),
    },
  }));
}

function clusterAndName(pool: KubeObject): [string, string] {
  return [String((pool.spec as { clusterName?: string } | undefined)?.clusterName), pool.metadata.name];
}

// The Cluster and then the name, as the default order of the list compares them (P13).
function byClusterColumn(one: KubeObject, other: KubeObject): number {
  const [a, b] = [clusterAndName(one), clusterAndName(other)];

  return a[0] === b[0] ? (a[1] < b[1] ? -1 : 1) : a[0] < b[0] ? -1 : 1;
}

describe("the names of the set of P12, machine-pool-states", () => {
  const { state, namespace, cluster, controlPlane, controlPlaneMachine, pools } = MACHINE_POOL_STATES;

  it("are those of its files: one Cluster, its control plane with one Machine, and the eight pools", () => {
    const set = fixtureSet(state);
    const names = (kind: string) => ofKind(set, kind).map((object) => object.metadata.name);

    expect(names("Cluster")).toEqual([cluster]);
    expect(names("KubeadmControlPlane")).toEqual([controlPlane]);
    expect(names("Machine")).toEqual([controlPlaneMachine]);
    expect(names("MachinePool").sort()).toEqual(Object.values(pools).sort());
    for (const object of ofKind(set, "MachinePool")) expect(object.metadata.namespace).toBe(namespace);
  });

  it("name each pool by the state that its file holds", () => {
    const pool = (name: string) =>
      ofKind(fixtureSet(state), "MachinePool").find((object) => object.metadata.name === name) as unknown as Record<
        string,
        any
      >;
    const annotation = "cluster.x-k8s.io/replicas-managed-by";

    expect([pool(pools.scalingUp).spec.replicas, pool(pools.scalingUp).status.replicas]).toEqual([5, 3]);
    expect(pool(pools.autoscaled).metadata.annotations?.[annotation] ?? "").not.toBe("");
    expect(pool(pools.twoVersions).status.versions.map((each: { version: string }) => each.version)).toEqual([
      "v1.36.4",
      "v1.37.0",
    ]);
    expect(pool(pools.many).status.nodeRefs).toHaveLength(30);
    expect(pool(pools.many).spec.providerIDList).toHaveLength(30);
    expect(pool(pools.deleting).metadata.deletionTimestamp).toBeDefined();
    expect(Object.keys(pool(pools.paused).metadata.annotations ?? {})).toContain("cluster.x-k8s.io/paused");
    expect(pool(pools.provisioning).spec.template.spec.bootstrap.dataSecretName).toBeDefined();
    expect(pool(pools.provisioning).spec.template.spec.bootstrap.configRef).toBeUndefined();
    expect(pool(pools.provisioning).status.replicas).toBeUndefined();

    const infrastructure = pool(pools.noMachineYet).spec.template.spec.infrastructureRef.name;
    const kinds = ofKind<Record<string, any>>(fixtureSet(state), "DevMachinePool")
      .filter((object) => object.status?.infrastructureMachineKind !== undefined)
      .map((object) => object.metadata.name);

    expect(kinds, "the infrastructure pools that name the kind of their Machines").toEqual([infrastructure]);
  });
});

describe("the rows that the session of the MachinePools expects", () => {
  it("are given for every state that holds a pool, and for no other", () => {
    const holding = STATES.filter((state) => ofKind(fixtureSet(state), "MachinePool").length > 0);

    expect([...POOLED].sort()).toEqual([...holding].sort());
  });

  it("are in the default order of the list, by the Cluster and then by the name, each once", () => {
    const pools = STATES.flatMap((state) => ofKind(fixtureSet(state), "MachinePool")).sort(byClusterColumn);

    expect(MACHINE_POOLS_ORDER).toEqual(pools.map(({ metadata }) => `${metadata.namespace}/${metadata.name}`));
    // The rows of each state follow the same order.
    expect(POOLED.flatMap((state) => EXPECTED_MACHINE_POOLS[state].map((pool) => pool.name)).sort()).toEqual(
      MACHINE_POOLS_ORDER.map((address) => address.slice(address.indexOf("/") + 1)).sort(),
    );
    for (const state of POOLED) {
      const names = EXPECTED_MACHINE_POOLS[state].map((pool) => pool.name);

      expect(
        MACHINE_POOLS_ORDER.map((address) => address.slice(address.indexOf("/") + 1)).filter((name) =>
          names.includes(name),
        ),
        state,
      ).toEqual(names);
    }
  });

  it.each(POOLED)("are those that the model and the cells give every pool of %s at the capture", (state) => {
    const rows = modelPoolRows(fixtureSet(state), CAPTURE).map((row) => row.expected);

    expect(rows.sort((one, other) => (one.name < other.name ? -1 : 1))).toEqual(EXPECTED_MACHINE_POOLS[state]);
  });

  it.each(POOLED)(
    "hold on %s at any time of the window of a session, from the apply that creates its objects",
    (state) => {
      for (const now of WINDOW) {
        const rows = modelPoolRows(applied(fixtureSet(state)), now).map((row) => row.expected);

        expect(
          rows.sort((one, other) => (one.name < other.name ? -1 : 1)),
          `${(now - CAPTURE) / MINUTE} minutes after the apply`,
        ).toEqual(EXPECTED_MACHINE_POOLS[state]);
      }
    },
  );
});

describe("the words of the details that the session of the MachinePools expects", () => {
  const OPENED = ["machine-pools", "machine-pool-without-machines", "no-status", MACHINE_POOL_STATES.state];

  it("are given for the pools of the states that the session opens, and for no other", () => {
    expect(Object.keys(EXPECTED_POOL_DETAILS).sort()).toEqual(
      OPENED.flatMap((state) => EXPECTED_MACHINE_POOLS[state].map((pool) => pool.name)).sort(),
    );
  });

  it.each(OPENED)(
    "are those that the model and the sections give every pool of %s, at the capture and at any time of the window",
    (state) => {
      const expected = Object.fromEntries(
        EXPECTED_MACHINE_POOLS[state].map(({ name }) => [name, EXPECTED_POOL_DETAILS[name]]),
      );

      expect(modelPoolDetails(fixtureSet(state), CAPTURE)).toEqual(expected);
      for (const now of WINDOW) expect(modelPoolDetails(applied(fixtureSet(state)), now)).toEqual(expected);
    },
  );
});
