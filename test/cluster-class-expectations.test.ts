// The expectations that the session of the ClusterClasses reads in Freelens (SPEC-0012, "Tests", "In Freelens, on the
// definitions and the fixtures"; P4, P5, P11, P12, P16), written by hand in `cluster-class-expectations.ts`, checked here
// against the files of the sets and against what the model, the cells and the sections give them with no app, so that a
// session that does not find them in the page finds a fault of the page, not of its expectations.

import { describe, expect, it } from "vitest";
import {
  CLUSTER_CLASSES_ORDER,
  EXPECTED_CLASS_DETAILS,
  EXPECTED_CLUSTER_CLASSES,
  EXPECTED_FULL_TABLES,
  EXPECTED_SEARCHES,
  EXPECTED_TOPOLOGIES,
  ONE_CLASS_STATES,
  QUICK_START,
  SHARED_CLASS_STATE,
  TOPOLOGY_STATES,
} from "../integration/__tests__/cluster-class-expectations";
import { modelClassRows } from "../integration/__tests__/cluster-classes-checks";
import { rowCells } from "../src/common/views/cluster-class-cells";
import { clusterClassDetailsOf } from "../src/common/views/cluster-class-details";
import { clusterDetailsOf } from "../src/common/views/cluster-details";
import { topologySectionOf } from "../src/common/views/cluster-topology";
import { clusterClassRowOf, clusterPartsOf, indexContext, StatusMemo } from "../src/common/views/context";
import { extensionOfHandler } from "../src/common/views/details-address";
import { TOPOLOGY_WORDS } from "../src/common/views/words";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind, STATES } from "./fixture-sets";
import { hostObjects, sourceOf } from "./view-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ReadClassTables } from "../integration/__tests__/cluster-classes-page";
import type { ReadTopology } from "../integration/__tests__/cluster-topology-page";
import type { MessageLineView } from "../src/common/views/cluster-details";
import type { TopologySection } from "../src/common/views/cluster-topology";

const MINUTE = 60 * 1000;

// The times of a session within the window of 25 minutes after the apply of the fixtures, whose times move to it.
const WINDOW = [1, 12, 24].map((minutes) => CAPTURE + minutes * MINUTE);

const HOLDING = Object.keys(EXPECTED_CLUSTER_CLASSES);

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

// The sets together, as the session selects their namespaces: a class counts the Clusters of the namespaces of others.
const EVERY = STATES.flatMap((state) => fixtureSet(state));

const addressOf = ({ metadata }: KubeObject) => `${metadata.namespace}/${metadata.name}`;

const namespaceOf = (state: string) => ofKind(fixtureSet(state), "ClusterClass")[0]?.metadata.namespace;

describe("the names of the sets of P15", () => {
  it("are those of their files: five classes in one namespace, one in each of four, and none beside the Cluster that names the class of another namespace", () => {
    const classes = (state: string) => ofKind(fixtureSet(state), "ClusterClass").map(addressOf).sort();
    const { state, namespace, classes: names } = TOPOLOGY_STATES;

    expect(classes(state)).toEqual(
      Object.values(names)
        .map((name) => `${namespace}/${name}`)
        .sort(),
    );
    for (const each of ONE_CLASS_STATES) expect(classes(each)).toEqual([`freelens-capi-${each}/${each}`]);
    expect(classes(SHARED_CLASS_STATE)).toEqual([]);

    const [shared] = ofKind<Record<string, any>>(fixtureSet(SHARED_CLASS_STATE), "Cluster");

    expect(shared.spec.topology.classRef).toEqual({ name: names.full, namespace });
  });

  it("name each class by the state that its file holds", () => {
    const { state, classes } = TOPOLOGY_STATES;
    const condition = (name: string, type: string) =>
      ofKind<Record<string, any>>(fixtureSet(state), "ClusterClass")
        .find((object) => object.metadata.name === name)
        ?.status.conditions.find((each: { type: string }) => each.type === type);
    const generations = (name: string) => {
      const found = ofKind<Record<string, any>>(fixtureSet(state), "ClusterClass").find(
        (object) => object.metadata.name === name,
      );

      return (found?.metadata.generation ?? 0) - (found?.status.observedGeneration ?? 0);
    };

    expect(condition(classes.conflict, "VariablesReady")).toMatchObject({ status: "False" });
    expect(condition(classes.conflict, "VariablesReady").message).toContain("conflicting schemas");
    expect(condition(classes.callFailed, "VariablesReady")).toMatchObject({ status: "False" });
    expect(condition(classes.callFailed, "VariablesReady").message).toContain("http call failed");
    expect(condition(classes.oldReference, "RefVersionsUpToDate")).toMatchObject({ status: "False" });
    expect(generations(classes.olderGeneration)).toBeGreaterThan(0);
    expect(generations(classes.full)).toBeLessThanOrEqual(0);
  });
});

describe("the rows that the session of the ClusterClasses expects", () => {
  it("are given for every state that holds a class, and for no other", () => {
    for (const state of STATES) {
      const names = ofKind(fixtureSet(state), "ClusterClass").map((object) => object.metadata.name);

      expect((EXPECTED_CLUSTER_CLASSES[state] ?? []).map((row) => row.name).sort(), `the classes of ${state}`).toEqual(
        names.sort(),
      );
    }
    expect(HOLDING.filter((state) => !STATES.includes(state))).toEqual([]);
  });

  it("are in the default order of the list, by the name and then by the namespace, each once", () => {
    const sorted = ofKind(EVERY, "ClusterClass").sort(
      (one, other) =>
        one.metadata.name.localeCompare(other.metadata.name) ||
        (one.metadata.namespace ?? "").localeCompare(other.metadata.namespace ?? ""),
    );

    expect(CLUSTER_CLASSES_ORDER).toEqual(sorted.map(addressOf));
  });

  it.each(HOLDING)(
    "are those that the model and the cells give every class of %s, at the capture and at any time of the window of a session",
    (state) => {
      for (const [objects, now] of [
        [EVERY, CAPTURE] as const,
        ...WINDOW.map((now) => [applied(EVERY), now] as const),
      ]) {
        const rows = modelClassRows(objects, now)
          .filter((row) => row.namespace === namespaceOf(state))
          .map((row) => row.expected);

        expect(
          rows.sort((one, other) => (one.name < other.name ? -1 : 1)),
          `${(now - CAPTURE) / MINUTE} minutes after the apply`,
        ).toEqual(EXPECTED_CLUSTER_CLASSES[state]);
      }
    },
  );

  it("name quick-start the classes of the states that share the name, more than one", () => {
    expect(CLUSTER_CLASSES_ORDER.filter((address) => address.endsWith(`/${QUICK_START}`)).length).toBeGreaterThan(1);
  });
});

describe("the searches that the session of the ClusterClasses makes (P5)", () => {
  const index = indexContext(sourceOf(hostObjects(EVERY)).objects());
  const memo = new StatusMemo();
  // The fields of the host, the name and the namespace of a class among them, and the words of its cells.
  const words = new Map(
    index.objects.clusterClasses.items.map((clusterClass) => [
      `${clusterClass.metadata?.namespace}/${clusterClass.metadata?.name}`,
      [
        clusterClass.metadata?.name ?? "",
        clusterClass.metadata?.namespace ?? "",
        ...rowCells(clusterClassRowOf(index, clusterClass, CAPTURE, memo)).search,
      ].map((word) => word.toLowerCase()),
    ]),
  );

  it.each(EXPECTED_SEARCHES)("keep, for $text, the classes whose words hold it and no other", ({ text, classes }) => {
    const kept = [...words].filter(([, each]) => each.some((word) => word.includes(text.toLowerCase())));

    expect(kept.map(([address]) => address).sort()).toEqual([...classes].sort());
  });

  // The host filters its list a moment after the input changes: a read before it finds every class.
  it.each(EXPECTED_SEARCHES)("leave out, for $text, a class that the list not filtered yet shows", ({ classes }) => {
    expect(classes.length).toBeGreaterThan(0);
    expect(classes.length).toBeLessThan(CLUSTER_CLASSES_ORDER.length);
  });
});

describe("the details that the session of the ClusterClasses opens", () => {
  it("are those of healthy, no-status and paused and of every class of P15, each once, at the address of its file", () => {
    const opened = EXPECTED_CLASS_DETAILS.map(({ namespace, name }) => `${namespace}/${name}`);
    const states = ["healthy", "no-status", "paused", ...ONE_CLASS_STATES, TOPOLOGY_STATES.state];

    expect([...opened].sort()).toEqual(
      states.flatMap((state) => ofKind(fixtureSet(state), "ClusterClass").map(addressOf)).sort(),
    );
    for (const { state, namespace } of EXPECTED_CLASS_DETAILS) expect(namespaceOf(state)).toBe(namespace);
  });

  // The session finds a text inside the section, so that the name alone would pass with no button.
  it("name the handler of an upgrade plan with what its button opens, where it names an extension (SPEC-0015, P13)", () => {
    const named = EXPECTED_CLASS_DETAILS.flatMap(({ state, name, says }) => {
      const handler = detailsOf(state, name).versions.planFrom;
      const extension = handler === undefined ? undefined : extensionOfHandler(handler);

      return extension === undefined ? [] : [{ button: `[${handler}](runtime-extension:${extension})`, says }];
    });

    expect(named).not.toEqual([]);
    for (const { button, says } of named) expect(says.versions).toContain(button);
  });
});

// The details of a class of a set, as the views read them.
function detailsOf(state: string, name: string) {
  const index = indexContext(sourceOf(hostObjects(fixtureSet(state))).objects());
  const clusterClass = index.objects.clusterClasses.items.find((each) => each.metadata?.name === name);

  if (clusterClass === undefined) throw new Error(`No ClusterClass ${name} in ${state}`);

  return clusterClassDetailsOf(clusterClassRowOf(index, clusterClass, CAPTURE, new StatusMemo()), "reads", CAPTURE);
}

// What the sections of a class write in the cells of its two tables, as a reader of the page finds them.
function tablesOf(state: string, name: string): ReadClassTables {
  const details = detailsOf(state, name);

  return {
    variables: Object.fromEntries(
      details.variableGroups.map(({ heading, rows }) => [
        heading ?? "",
        rows.map((row) => ({
          Name: row.name,
          Required: row.required.text,
          Type: row.type.text,
          "Defined by": row.definedBy.text,
          Conflict: row.conflict.text,
        })),
      ]),
    ),
    patches: details.patchRows.map(({ name, form, enabled, appliesTo }) => ({
      Name: name,
      Form: form.text,
      Enabled: enabled.text,
      // The first line of a tooltip is the line whole.
      "Applies to": "text" in appliesTo ? appliesTo.text : appliesTo.lines.map((line) => line.tooltip[0]).join("\n"),
    })),
  };
}

describe("the tables that the session of the ClusterClasses expects", () => {
  it("are those that the sections of the details give topology-full (P1, P16)", () => {
    expect(tablesOf(TOPOLOGY_STATES.state, TOPOLOGY_STATES.classes.full)).toEqual(EXPECTED_FULL_TABLES);
  });
});

function linesOf(lines: readonly MessageLineView[]): string[] {
  return lines.flatMap((line) => [`${line.bullet ? "* " : ""}${line.text}`, ...linesOf(line.children)]);
}

const marksOf = (marks: readonly { readonly word: string; readonly state?: string | undefined }[]) =>
  marks.map(({ word, state }) => (state === undefined ? word : `${word} ${state}`));

// The section Topology in the words that a reader of the details finds, from its parts.
function wordsOf(section: TopologySection): ReadTopology {
  const { topologyClass, reconciled, version, upgrade, hooks, variableNames, unsetNames = [] } = section;
  const { answer } = reconciled;
  const planOf = (versions: readonly string[]) => (versions.length === 0 ? "none" : versions.join(", "));

  if (topologyClass.read.state !== "found") throw new Error("The section holds no class");

  const { health } = topologyClass.read;

  return {
    className:
      topologyClass.namespace === undefined ? topologyClass.name : `${topologyClass.namespace}/${topologyClass.name}`,
    classHealth: health.mark?.word,
    classStale:
      health.stale.length === 0
        ? undefined
        : health.stale
            .map(
              ({ cause, detail, topologiesHeld }) =>
                `stale ${cause}, ${detail}${topologiesHeld ? ". The topology of its Clusters is not reconciled until the class is." : ""}`,
            )
            .join("; "),
    classUnread: undefined,
    reconciled: answer.answer === "No" ? `No (${answer.reason})` : answer.answer,
    message: linesOf(reconciled.lines),
    versionAsked: version.version ?? "N/A",
    allowed:
      version.allowed === undefined
        ? undefined
        : `allowed by the class: ${version.allowed.map((each) => `${each.version}${each.asked ? " (asked)" : ""}`).join(", ")}`,
    ...(upgrade === undefined
      ? {}
      : {
          upgrade:
            upgrade.headline.state === "upgrading" ? marksOf([upgrade.headline.mark])[0] : upgrade.headline.state,
          controlPlanePlan: `Control plane: ${planOf(upgrade.controlPlanePlan)}`,
          workersPlan: `Workers: ${planOf(upgrade.workersPlan)}`,
          step: upgrade.step === undefined ? undefined : TOPOLOGY_WORDS.stepAt(upgrade.step),
          concurrency: upgrade.concurrency,
        }),
    parts: section.parts.map((part) => {
      if (part.object.state !== "found") throw new Error(`The part ${part.name} has no object`);
      return {
        kind: part.kind ?? "Control plane",
        name: part.name ?? "",
        pinned: part.pinned,
        className: part.className ?? "N/A",
        replicas: String(part.replicas),
        versions: part.versions?.text ?? "",
        stage: part.stage?.words,
        health: upgrade === undefined ? undefined : part.object.health.mark?.word,
        activities: upgrade === undefined ? [] : marksOf(part.object.activity.marks),
        marks: part.marks.map((mark) => mark.word),
        heldBy: part.heldBy === undefined ? undefined : TOPOLOGY_WORDS.heldBy(part.heldBy),
        overrides: part.overrideNames.length === 0 ? undefined : `overrides: ${part.overrideNames.join(", ")}`,
      };
    }),
    variables: variableNames.length === 0 ? undefined : variableNames.join(", "),
    unset: unsetNames.length === 0 ? undefined : `Not set: ${unsetNames.join(", ")}`,
    hooks: hooks === undefined || hooks.length === 0 ? "none" : hooks.map((hook) => hook.name).join(", "),
  };
}

function topologyOf(state: string, objects: readonly KubeObject[], now: number): ReadTopology | undefined {
  const index = indexContext(sourceOf(hostObjects(objects)).objects());
  const cluster = index.objects.clusters?.items.find((each) => each.metadata?.name === `freelens-capi-${state}`);

  if (cluster === undefined) throw new Error(`No Cluster of ${state}`);

  const parts = clusterPartsOf(index, cluster, now, new StatusMemo());
  const section = topologySectionOf(clusterDetailsOf(parts, index, []), parts, index);

  return section === undefined ? undefined : wordsOf(section);
}

describe("the sections Topology that the session of the ClusterClasses expects", () => {
  it("are given for healthy, for upgrading, for paused and for each set of P15 (P11, P12)", () => {
    expect(Object.keys(EXPECTED_TOPOLOGIES).sort()).toEqual(
      ["healthy", "upgrading", "paused", ...ONE_CLASS_STATES, TOPOLOGY_STATES.state, SHARED_CLASS_STATE].sort(),
    );
  });

  it.each(Object.keys(EXPECTED_TOPOLOGIES))(
    "are those that the model and the section give the Cluster of %s, at the capture and at any time of the window",
    (state) => {
      const set = fixtureSetWithClass(state);

      expect(topologyOf(state, set, CAPTURE)).toEqual(EXPECTED_TOPOLOGIES[state]);
      for (const now of WINDOW) expect(topologyOf(state, applied(set), now)).toEqual(EXPECTED_TOPOLOGIES[state]);
    },
  );

  it("hold in topology-states the MachinePool in progress beside the first MachineDeployment (P12)", () => {
    const stages = EXPECTED_TOPOLOGIES[TOPOLOGY_STATES.state].parts
      .filter((part) => part.stage === "in progress")
      .map((part) => `${part.kind} ${part.name}`);

    expect(stages).toEqual(["MachineDeployment md-0", "MachinePool mp-0"]);
  });

  it("are none for a Cluster without a topology", () => {
    expect(topologyOf("without-topology", fixtureSet("without-topology"), CAPTURE)).toBeUndefined();
  });
});
