/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the MachinePools decides from what it reads in the frame of a cluster (SPEC-0010, "Tests", "In
// Freelens, on the definitions and the fixtures"), as pure functions, which their unit test checks with no app: a row of
// the list against what `machine-pool-expectations.ts` writes by hand for it, or against what the model and the cells
// give its pool on the objects that the session read back from the cluster. Each returns what differs, empty when nothing
// does. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { messageLines } from "../../src/common/views/cluster-details";
import { indexContext, machinePoolRowOf, StatusMemo } from "../../src/common/views/context";
import { infrastructurePoolReads, rowCells } from "../../src/common/views/machine-pool-cells";
import { machinePoolDetailsOf } from "../../src/common/views/machine-pool-details";
import { READ_NO_DEPLOYMENT } from "../../test/provider-sources";
import { activityProblems, readsOf } from "./machines-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ProviderKindObjects } from "../../src/common/views/context";
import type { ExpectedMachinePool, ExpectedPoolDetails } from "./machine-pool-expectations";
import type { ReadMachinePoolRow, ReadPoolStatus } from "./machine-pools-page";

/** The kinds that the page of the MachinePools reads for its rows, by kind and by the resource that kubectl lists. */
export const POOL_ROW_KINDS: Readonly<Record<string, string>> = {
  Cluster: "clusters.v1beta2.cluster.x-k8s.io",
  Machine: "machines.v1beta2.cluster.x-k8s.io",
  MachinePool: "machinepools.v1beta2.cluster.x-k8s.io",
  MachineHealthCheck: "machinehealthchecks.v1beta2.cluster.x-k8s.io",
  DevMachinePool: "devmachinepools.v1beta2.infrastructure.cluster.x-k8s.io",
};

/** A row as the model and the cells give it to a MachinePool of objects, with its namespace. */
export interface ModelPoolRow {
  readonly namespace: string;
  readonly expected: ExpectedMachinePool;
}

/**
 * What differs between the words of the details of a pool, as the session read them, and their expectation, each part
 * with the words read and those expected.
 */
export function poolDetailsProblems(
  name: string,
  read: Readonly<ExpectedPoolDetails>,
  expected: Readonly<ExpectedPoolDetails>,
): string[] {
  const parts = new Set([...Object.keys(expected), ...Object.keys(read)]) as Set<keyof ExpectedPoolDetails>;

  return [...parts].flatMap((part) => {
    const [shown, wanted] = [JSON.stringify(read[part]), JSON.stringify(expected[part])];

    return shown === wanted ? [] : [`${name}: the ${part} of its details read ${shown}, expected ${wanted}`];
  });
}

/**
 * What differs between the Status section of the details of a pool and the row that the list shows for it: the word of its
 * health, what it rests on, which is the text of its Status cell, and its activities (SPEC-0010, "The details", 2).
 */
export function poolStatusProblems(read: ReadPoolStatus, expected: ExpectedMachinePool): string[] {
  return (
    [
      ["the Health", read.condition, expected.condition],
      ["what the health rests on", read.restsOn, expected.status ?? ""],
      ["the Activities", read.activities.join(", "), expected.activities.join(", ")],
    ] as const
  ).flatMap(([what, shown, wanted]) =>
    shown === wanted
      ? []
      : [`${expected.name}: ${what} of its details reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`],
  );
}

/** What differs between a row of the list and its expectation, each tone one that its word allows in the window. */
export function poolRowProblems(read: ReadMachinePoolRow, expected: ExpectedMachinePool): string[] {
  const problems: string[] = [];
  const differs = (what: string, shown: string, wanted: string) => {
    if (shown !== wanted) {
      problems.push(`${expected.name}: ${what} reads ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`);
    }
  };

  differs("the name", read.name, expected.name);
  differs("the Replicas", read.replicas, expected.replicas);
  differs("the Nodes", read.nodes, expected.nodes);
  differs("the Version", read.version, expected.version);
  differs("the Condition", read.health, expected.condition);
  if (read.stale !== (expected.stale ?? false)) {
    problems.push(
      `${expected.name}: the Condition is ${read.stale ? "marked" : "not marked"} stale, expected ${expected.stale ? "the mark" : "no mark"}`,
    );
  }
  if (expected.status !== undefined) differs("the Status", read.status, expected.status);
  // No pool of the fixtures is Blocked: no rule of the model of a pool gives that state to its activities.
  problems.push(...activityProblems(expected.name, read.activities, expected.activities));
  return problems;
}

/**
 * What differs between a row of the list and what the model and the cells give its pool at one of the times around the
 * moment at which the session read the row, as `modelRowProblems` decides it for a Machine.
 */
export function modelPoolRowProblems(read: ReadMachinePoolRow, atTimes: readonly ExpectedMachinePool[]): string[] {
  const each = atTimes.map((expected) => poolRowProblems(read, expected));

  return each.some((problems) => problems.length === 0) ? [] : (each[0] ?? [`${read.name}: no row of the model`]);
}

/** The group and the kind of the infrastructure pools of the fixtures. */
const DEVELOPMENT = "infrastructure.cluster.x-k8s.io";
const INFRASTRUCTURE_POOL = "DevMachinePool";

const NONE = { key: undefined, items: [] };

// The context of the page over objects, every kind of `POOL_ROW_KINDS` read in their namespaces and followed, no
// Deployment of a provider not available, and the infrastructure pools read at the version of their contract, whose field
// words the counters (SPEC-0010, P4, P6).
function contextOf(objects: readonly KubeObject[], now: number) {
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const reads = readsOf(Object.keys(POOL_ROW_KINDS), objects, now);
  const index = indexContext({
    reads,
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    clusterClasses: NONE,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
  const kinds: ReadonlyMap<string, ProviderKindObjects> = new Map([
    [
      `${DEVELOPMENT}/${INFRASTRUCTURE_POOL}`,
      {
        key: INFRASTRUCTURE_POOL,
        items: items(INFRASTRUCTURE_POOL),
        resolution: {
          state: "resolved",
          reference: { apiGroup: DEVELOPMENT, kind: INFRASTRUCTURE_POOL, name: "" },
          apiVersion: `${DEVELOPMENT}/v1beta2`,
          plural: "devmachinepools",
          contract: "v1beta2",
          provider: "infrastructure-docker",
        },
      },
    ],
  ]);

  return { index, kinds, memo: new StatusMemo(), infrastructureOf: infrastructurePoolReads(reads, kinds) };
}

/**
 * The row that the model and the cells of the list give each MachinePool of objects at a time. As `modelRows` of
 * `machines-checks.ts`, it proves that the page shows what the cells give the objects of the cluster, never that the
 * cells are right.
 */
export function modelPoolRows(objects: readonly KubeObject[], now: number): ModelPoolRow[] {
  const { index, memo, infrastructureOf } = contextOf(objects, now);

  return index.objects.machinePools.items.map((pool) => {
    const cells = rowCells(machinePoolRowOf(index, pool, now, memo), infrastructureOf(pool));

    if (cells.pending || cells.replicas.word === "pending") {
      throw new Error(`The context holds back an input of the MachinePool ${pool.metadata.name}`);
    }
    return {
      namespace: pool.metadata.namespace ?? "",
      expected: {
        name: pool.metadata.name,
        replicas: cells.replicas.text,
        nodes: cells.nodes.text,
        version: cells.version.text,
        activities: cells.activity.marks.map((activity) => activity.word),
        condition: cells.health.mark?.word ?? "N/A",
        ...(cells.health.stale.length === 0 ? {} : { stale: true }),
        status: cells.status.text,
      },
    };
  });
}

/**
 * The words of the details that the model and the sections give each MachinePool of objects at a time, by its name, as
 * `EXPECTED_POOL_DETAILS` writes them by hand: its unit case compares the two, so that a session that does not find them
 * in the details finds a fault of the details.
 */
export function modelPoolDetails(objects: readonly KubeObject[], now: number): Record<string, ExpectedPoolDetails> {
  const { index, kinds, memo, infrastructureOf } = contextOf(objects, now);

  return Object.fromEntries(
    index.objects.machinePools.items.map((pool) => {
      const row = machinePoolRowOf(index, pool, now, memo);
      const details = machinePoolDetailsOf({ index, row, now, memo, kinds, infrastructure: infrastructureOf(pool) });
      const { machines, nodes, replicas, versions, infrastructure, bootstrap } = details;
      const result = infrastructure?.reference?.result?.status.health;
      const issues = result === undefined || result.health === "none" ? [] : result.issues;

      return [
        pool.metadata.name,
        {
          counters: replicas.counters.map((counter) => counter.text),
          setBy: replicas.setBy.text ?? "",
          ...(replicas.setBy.bounds === undefined ? {} : { bounds: replicas.setBy.bounds.text }),
          ...(replicas.readyNodes === undefined
            ? {}
            : { readyNodes: replicas.readyNodes.text.slice("Ready Nodes: ".length) }),
          asItWas: replicas.asItWas !== undefined,
          nodes: nodes.none ?? String(nodes.names.length),
          machines:
            machines.state === "counted" ? (machines.counts ?? "") : machines.state === "none" ? machines.sentence : "",
          reported: versions.reported.map((version) => version.text),
          topology: details.place.topology.text,
          ...(bootstrap?.noReference === undefined ? {} : { noBootstrap: bootstrap.noReference }),
          infrastructure: result?.health === undefined || result.health === "none" ? "N/A" : result.health,
          infrastructureIssues: issues.flatMap((issue) =>
            issue.form === "condition"
              ? [
                  `${issue.type}: ${issue.condition?.status ?? ""}, ${issue.condition?.reason ?? ""}`,
                  ...(issue.condition === undefined ? [] : messageLines(issue.condition.parsedMessage)).map(
                    (line) => line.text,
                  ),
                ]
              : [],
          ),
          deprecatedConditions: (details.status.deprecatedConditions ?? []).flatMap(({ condition, lines }) => [
            `${condition.type}: ${condition.status ?? ""}, ${condition.reason ?? ""}`,
            ...lines.map((line) => line.text),
          ]),
        },
      ];
    }),
  );
}

/**
 * The namespace of the pool that the session makes, reads and deletes through the scripts: none of a state of the
 * fixtures, whose pools carry the finalizer of the controller, which nothing removes there (SPEC-0010, "Tests").
 */
export const OWN_POOL_NAMESPACE = "freelens-capi-own-pool";

type Reference = { readonly kind: string; readonly name: string };

/**
 * The objects that the session applies to `OWN_POOL_NAMESPACE`: a pool of a set, the Cluster that it names, its
 * bootstrap config and its infrastructure pool, copied into that namespace with no finalizer, so that a delete of the
 * scripts ends at once, and with the owners that are among them alone, but for the pool: the garbage collector would
 * delete what the pool owns after it, and the session deletes the pool alone.
 */
export function ownPoolObjects(set: readonly KubeObject[], name: string): KubeObject[] {
  const found = (kind: string, wanted: string | undefined) => {
    const object = set.find((each) => each.kind === kind && each.metadata.name === wanted);

    if (object === undefined) throw new Error(`The set holds no ${kind} ${wanted ?? "of no name"}`);
    return object;
  };
  const pool = found("MachinePool", name);
  const { clusterName, template } = pool.spec as {
    clusterName: string;
    template: { spec: { bootstrap: { configRef?: Reference }; infrastructureRef: Reference } };
  };
  const { bootstrap, infrastructureRef } = template.spec;
  const chosen = [
    found("Cluster", clusterName),
    pool,
    ...(bootstrap.configRef === undefined ? [] : [found(bootstrap.configRef.kind, bootstrap.configRef.name)]),
    found(infrastructureRef.kind, infrastructureRef.name),
  ];

  return chosen.map((object) => {
    const { finalizers: _finalizers, ownerReferences, ...metadata } = object.metadata;
    const owners = ownerReferences?.filter((owner) =>
      chosen.some((each) => each !== pool && each.kind === owner.kind && each.metadata.name === owner.name),
    );

    return {
      ...object,
      metadata: {
        ...metadata,
        namespace: OWN_POOL_NAMESPACE,
        ...(owners === undefined || owners.length === 0 ? {} : { ownerReferences: owners }),
      },
    };
  });
}
