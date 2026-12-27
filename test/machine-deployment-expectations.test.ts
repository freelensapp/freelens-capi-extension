// The expectations that the session of the MachineDeployments and of the MachineSets reads in Freelens (SPEC-0009,
// "Tests", "In Freelens, on the definitions and the fixtures"), written by hand in `machine-deployment-expectations.ts`,
// checked here against the files of the sets and against what the model, the cells and the sections give them with no app,
// so that a session that does not find them in the page finds a fault of the page, not of its expectations.

import { describe, expect, it } from "vitest";
import {
  EXPECTED_MACHINE_DEPLOYMENT_DETAILS,
  EXPECTED_MACHINE_SET_DETAILS,
  EXPECTED_ROLLOUT_REASONS,
  MACHINE_DEPLOYMENT_ROWS,
  MACHINE_SET_ROWS,
} from "../integration/__tests__/machine-deployment-expectations";
import {
  MACHINE_DEPLOYMENT_TEXTS,
  MACHINE_SET_TEXTS,
  modelDeploymentDetails,
  modelDeploymentRows,
  modelRolloutReasons,
  modelSetDetails,
  modelSetRows,
  nameOfRow,
} from "../integration/__tests__/machine-deployments-checks";
import { TREE_CLUSTERS } from "../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedReplicaDetails } from "../integration/__tests__/machine-deployment-expectations";

const MINUTE = 60 * 1000;

// The times of a session within the window of 25 minutes after the apply of the fixtures, whose times move to it.
const WINDOW = [1, 12, 24].map((minutes) => CAPTURE + minutes * MINUTE);

const KINDS = [
  {
    kind: "MachineDeployment",
    rows: MACHINE_DEPLOYMENT_ROWS as readonly (readonly [string, string, ...unknown[]])[],
    modelRows: modelDeploymentRows as (objects: readonly KubeObject[], now: number) => unknown[],
    details: EXPECTED_MACHINE_DEPLOYMENT_DETAILS,
    modelDetails: modelDeploymentDetails,
    texts: MACHINE_DEPLOYMENT_TEXTS,
  },
  {
    kind: "MachineSet",
    rows: MACHINE_SET_ROWS as readonly (readonly [string, string, ...unknown[]])[],
    modelRows: modelSetRows as (objects: readonly KubeObject[], now: number) => unknown[],
    details: EXPECTED_MACHINE_SET_DETAILS,
    modelDetails: modelSetDetails,
    texts: MACHINE_SET_TEXTS,
  },
];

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

describe.each(KINDS)("the rows that the session expects of the $kind objects", ({ kind, rows, modelRows }) => {
  const statesOfRows = [...new Set(rows.map(([state]) => state))];
  const byName = (one: readonly unknown[], other: readonly unknown[]) => (String(one[1]) < String(other[1]) ? -1 : 1);
  const rowsOf = (state: string) => rows.filter(([each]) => each === state).sort(byName);

  it("are given for every object of every set, by its whole name and in the namespace of its Cluster, and for no other", () => {
    const objects = STATES.flatMap((state) => ofKind(fixtureSet(state), kind));

    expect(rows.map(nameOfRow).sort()).toEqual(objects.map(({ metadata }) => metadata.name).sort());
    expect(rows.map(([state]) => TREE_CLUSTERS[state]).sort()).toEqual(
      objects.map(({ metadata }) => metadata.namespace ?? "").sort(),
    );
  });

  it.each(statesOfRows)("are those that the model and the cells give every one of %s at the capture", (state) => {
    expect((modelRows(fixtureSet(state), CAPTURE) as unknown[][]).sort(byName)).toEqual(rowsOf(state));
  });

  it.each(statesOfRows)("hold on %s at any time of the window of a session, from the apply of its objects", (state) => {
    for (const now of WINDOW) {
      expect(
        (modelRows(applied(fixtureSet(state)), now) as unknown[][]).sort(byName),
        `${(now - CAPTURE) / MINUTE} minutes after the apply`,
      ).toEqual(rowsOf(state));
    }
  });
});

describe("the details that the session opens", () => {
  it("are those that the spec names: eight states of a MachineDeployment, the three of rollout-states and the two MachineSets that none controls", () => {
    const opened = (details: readonly ExpectedReplicaDetails[]) => details.map(({ state, name }) => `${state} ${name}`);

    expect(EXPECTED_MACHINE_DEPLOYMENT_DETAILS.map(({ state }) => state)).toEqual([
      "healthy",
      "rolling-out",
      "scaling-up-held",
      "scaling-down",
      "remediation",
      "paused",
      "deleting",
      "without-topology",
      ...["rollout-states", "rollout-states", "rollout-states"],
    ]);
    expect(opened(EXPECTED_MACHINE_SET_DETAILS)).toEqual(["machine-without-node without-node", "no-status set"]);
  });
});

describe("why the Machines are not up to date, as the session expects it", () => {
  it("is that of the first two MachineDeployments of rollout-states, and of a rollout that runs", () => {
    expect(EXPECTED_ROLLOUT_REASONS.map(({ state, name }) => `${state} ${name}`)).toEqual([
      "rolling-out md-0-t96dp",
      ...ofKind(fixtureSet("rollout-states"), "MachineDeployment")
        .slice(0, 2)
        .map(({ metadata }) => `rollout-states ${metadata.name.slice(`${TREE_CLUSTERS["rollout-states"]}-`.length)}`),
    ]);
  });

  it.each(EXPECTED_ROLLOUT_REASONS.map((expected) => [expected.state, expected.name, expected] as const))(
    "is what the model gives the one of %s, %s, at the capture and at any time of the window, from the message of its RollingOut",
    (state, name, expected) => {
      const at = (objects: readonly KubeObject[], now: number) =>
        modelRolloutReasons(objects, now).filter((each) => each.name === name);
      const { status } = ofKind(fixtureSet(state), "MachineDeployment").find(
        ({ metadata }) => metadata.name === nameOfRow([state, name]),
      ) as { status?: { conditions?: { type: string; message?: string }[] } };
      const { message = "" } = status?.conditions?.find(({ type }) => type === "RollingOut") ?? {};

      expect(at(fixtureSet(state), CAPTURE)).toEqual([expected]);
      for (const now of WINDOW) expect(at(applied(fixtureSet(state)), now)).toEqual([expected]);
      if (expected.activity !== undefined) {
        expect(message.split("\n").slice(-expected.lines.length)).toEqual(expected.lines);
      }
    },
  );
});

describe.each(KINDS)(
  "the words that the session expects of the details of a $kind",
  ({ details, modelDetails, texts }) => {
    it.each(details.map((expected) => [expected.state, expected.name, expected] as const))(
      "are those that the model and the sections give the one of %s, %s, at the capture and at any time of the window",
      (state, name, expected) => {
        const at = (objects: readonly KubeObject[], now: number) =>
          modelDetails(objects, now).filter((each) => each.name === name);

        expect(at(fixtureSet(state), CAPTURE)).toEqual([expected]);
        for (const now of WINDOW) expect(at(applied(fixtureSet(state)), now)).toEqual([expected]);
      },
    );

    it("are all of rows that the session reads", () => {
      for (const expected of details) {
        expect(Object.keys(expected.texts).filter((testId) => !texts.includes(testId))).toEqual([]);
      }
    });
  },
);
