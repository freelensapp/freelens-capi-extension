/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { at } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { buildTree, evaluateTree, indexTree } from "./cluster-tree";
import { healthCheckRowOf, indexContext, StatusMemo } from "./context";
import {
  healthCheckRowOfNode,
  healthCheckSubjectTarget,
  heldBackOf,
  machineHealthCheckDetailsOf,
} from "./health-check-details";
import { nodeDetailsOf } from "./node-details";
import { addressOf } from "./tree-address";

import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData, MachineHealthCheckObject } from "../status/index";
import type { ObjectNode } from "./cluster-tree";
import type { MachineHealthCheckDetails } from "./health-check-details";

// The cases of SPEC-0013, "Tests", "Unit", `health-check-details.test.ts`: each row of P6, with the groups of P4, the
// words of P5 and the forms of P7, on every check of `health-check-states`, on those of the captures, which their Cluster
// has from a topology, and on copies that a case changes for what no set holds; on the page and in the tree. The outputs
// themselves have their cases in `src/common/status/health-checks.test.ts`.

interface Writable {
  apiVersion: string;
  kind: string;
  metadata: any;
  spec: any;
  status?: any;
}

type Change = (check: Writable, objects: Writable[]) => void;

interface Options extends TreeSourceOptions {
  readonly state?: string;
  readonly change?: Change;
  readonly now?: number;
}

const CORE = "cluster.x-k8s.io";
const CLUSTER = `${CORE}/Cluster`;
const MACHINE = `${CORE}/Machine`;
const SET = "health-check-states";
const NAMESPACE = `freelens-capi-${SET}`;
const REFUSED = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };
const OWNED = "topology.cluster.x-k8s.io/owned";

const duration = (milliseconds: number) => `${milliseconds / 1000}s`;
const workers = (...ends: readonly string[]) => ends.map((end) => `${NAMESPACE}-workers-${end}`);

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

// A check by its name, or by the end of it, as a topology names its own.
function objectsOf(name: string, { state = SET, change }: Options): { check: Writable; objects: Writable[] } {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const check = objects.find((object) => object.kind === "MachineHealthCheck" && object.metadata.name.endsWith(name));

  if (check === undefined) throw new Error(`No MachineHealthCheck ${name} in ${state}`);
  change?.(check, objects);
  return { check, objects };
}

function readsOf(objects: readonly Writable[], options: Options): ReturnType<typeof treeSourceOf> {
  return treeSourceOf(objects as unknown as KubeObjectData[], { providers: READ_NO_DEPLOYMENT, ...options });
}

// On the page of the checks and in the panel.
function onPage(name: string, options: Options = {}): MachineHealthCheckDetails {
  const { check, objects } = objectsOf(name, options);
  const source = readsOf(objects, options);
  const index = indexContext({ ...source.objects, clusters: source.clusters });
  const now = options.now ?? CAPTURE;
  const row = healthCheckRowOf(index, check as unknown as MachineHealthCheckObject, now, new StatusMemo());

  return machineHealthCheckDetailsOf({ index, row, now, duration });
}

// The node of the same check in the tree of its Cluster, whose statuses are those of the capture whatever `now` is.
function inTree(name: string, options: Options = {}): MachineHealthCheckDetails {
  const { check, objects } = objectsOf(name, options);
  const source = readsOf(objects, options);
  const index = indexTree(source.clusters, source.objects);
  const cluster = named(objects, "Cluster").metadata;
  const outcome = buildTree(index, cluster.namespace ?? "", cluster.name);

  if (outcome.state !== "found") throw new Error(`No tree of ${cluster.name}: ${outcome.state}`);

  const memo = new StatusMemo();
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const id = addressOf(CORE, "MachineHealthCheck", check.metadata.name);
  const node = outcome.tree.nodes.get(id) as ObjectNode;
  const status = statuses.get(id);

  if (status === undefined) throw new Error("The check has no status in the tree");

  const { healthCheck } = nodeDetailsOf(outcome.tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
  });

  if (healthCheck === undefined) throw new Error("The node has no MachineHealthCheck");

  const now = options.now ?? CAPTURE;

  return machineHealthCheckDetailsOf({
    index: index.context,
    row: healthCheckRowOfNode(healthCheck, now),
    now,
    duration,
  });
}

// What the sections take of the Machines, of a view that read them.
function machinesOf(details: MachineHealthCheckDetails) {
  const { machines } = details.targets;

  if (machines.state !== "read") throw new Error(`The Machines are ${machines.state}`);
  return machines;
}

function linesOf(details: MachineHealthCheckDetails) {
  if (details.unhealthy?.state !== "read") throw new Error("No unhealthy targets were read");
  return details.unhealthy.lines;
}

const texts = (lines: readonly { readonly text: string }[]) => lines.map((line) => line.text);

describe("the details of each check of health-check-states (P6)", () => {
  interface Expected {
    readonly watched: string;
    readonly names: readonly string[];
    // Healthy, Unhealthy and Waiting.
    readonly counts: readonly string[];
    readonly next?: readonly string[];
    readonly skipped?: readonly string[];
    readonly notYetIn?: readonly string[];
    readonly selector: string;
    // Each unhealthy target, its reason and its remediation.
    readonly unhealthy?: readonly string[];
    readonly mark: string;
    readonly trigger: string;
    readonly now: string;
    readonly allowedNow?: string;
    readonly by?: string;
    readonly held?: readonly string[];
    readonly alreadyMarked?: string;
  }

  const ALONE = `${NAMESPACE}-alone`;
  const NO_LIMIT = "no limit (100%)";
  const EXPECTED: Readonly<Record<string, Expected>> = {
    "above-the-limit": {
      watched: "4 Machines",
      names: workers("j2vmc", "l6tkd", "m9xhs", "n4bgw"),
      counts: ["1", "2", "1"],
      selector: "health-check=above-the-limit",
      unhealthy: [
        "l6tkd NodeStartupTimeout: Not marked for remediation",
        "m9xhs HasRemediateAnnotation: Not marked for remediation",
      ],
      mark: "Not allowed",
      trigger: "at most 40%, 1 of 4, not healthy",
      now: "now 3 of 4 not healthy",
      held: ["3 of 4 targets are not healthy, above the limit"],
    },
    "at-the-bound": {
      watched: "3 Machines",
      names: workers("bk4zt", "c7fpx", "g5rnd"),
      counts: ["1", "1", "1"],
      // `NodeReady` is `False` since 120 seconds, of 300.
      next: ["g5rnd not before 180s: NodeReady False"],
      skipped: ["h8wqj cluster.x-k8s.io/skip-remediation"],
      selector: "health-check=at-the-bound",
      unhealthy: ["c7fpx UnhealthyNode: By its owner"],
      mark: "Allowed",
      trigger: "at most 2 not healthy",
      now: "now 2 of 3 not healthy",
      allowedNow: "0 more: one more target that stops being healthy stops remediation",
    },
    "below-the-range": {
      watched: "1 Machine",
      names: workers("p7ldz"),
      counts: ["1", "0", "0"],
      selector: "health-check=below-the-range",
      mark: "Not allowed",
      trigger: "from 1 to 2 not healthy",
      now: "now 0 of 1 not healthy",
      held: ["0 of 1 targets are not healthy, below the range"],
    },
    external: {
      watched: "3 Machines",
      names: workers("c7fpx", "q3cyr", "r5snk"),
      counts: ["1", "1", "1"],
      next: ["q3cyr due: no Node"],
      selector: "external-remediation=true",
      unhealthy: ["c7fpx UnhealthyNode: External"],
      mark: "Allowed",
      trigger: NO_LIMIT,
      now: "now 2 of 3 not healthy",
      by: "An external controller, by a request made from ExampleRemediationTemplate external",
      held: [
        "1 target is not healthy and shows no request: it waits, or the check stopped before it, at a request already open or at one that it could not create",
      ],
      alreadyMarked: "1 target already marked is not held back by this",
    },
    "no-owner": {
      watched: "1 Machine",
      names: [ALONE],
      counts: ["0", "1", "0"],
      selector: "health-check=no-owner",
      unhealthy: [`${ALONE} NodeDeleted: Marked, and no owner remediates it`],
      mark: "Allowed",
      trigger: NO_LIMIT,
      now: "now 1 of 1 not healthy",
    },
    "no-targets": {
      watched: "No targets",
      names: [],
      counts: ["0", "0", "0"],
      selector: "health-check=no-machine",
      mark: "Allowed",
      trigger: NO_LIMIT,
      now: "now 0 of 0 not healthy",
    },
    "not-shown": {
      watched: "1 Machine",
      names: workers("p7ldz"),
      counts: ["1", "0", "0"],
      selector: "health-check in (below-the-range)",
      mark: "N/A",
      trigger: "not shown: not a number or a percentage",
      now: "now 0 of 1 not healthy",
      held: ["The limit is not valid: remediation never starts"],
    },
    "own-pause": {
      watched: "1 Machine",
      names: workers("p7ldz"),
      counts: ["1", "0", "0"],
      skipped: ["h8wqj cluster.x-k8s.io/skip-remediation"],
      notYetIn: ["bk4zt", "c7fpx", "g5rnd"],
      selector: "health-check in (at-the-bound, below-the-range)",
      mark: "Allowed",
      trigger: NO_LIMIT,
      now: "now 0 of 1 not healthy",
      held: ["The check is paused"],
    },
    "range-reversed": {
      watched: "1 Machine",
      names: workers("q3cyr"),
      counts: ["0", "N/A", "1"],
      selector: "health-check=range-reversed",
      mark: "N/A",
      trigger: "from 5 to 2 not healthy",
      now: "now 1 of 1 not healthy",
      held: ["The range ends before it begins: remediation never starts"],
    },
  };
  const short = (text: string) => text.replaceAll(`${NAMESPACE}-workers-`, "");

  it("has a line for each check of the set", () => {
    const names = ofKind(fixtureSet(SET), "MachineHealthCheck").map((check) => check.metadata.name ?? "");

    expect(names.toSorted()).toEqual(Object.keys(EXPECTED).toSorted());
  });

  it.each(Object.entries(EXPECTED))("%s", (name, expected) => {
    const details = onPage(name);
    const { targets, remediation, place } = details;
    const machines = machinesOf(details);

    expect(place).toMatchObject({
      cluster: { name: NAMESPACE, namespace: NAMESPACE },
      topology: { text: "Not managed by a topology" },
      setBy: undefined,
    });
    expect(targets.watched.text).toBe(expected.watched);
    expect(targets.watched.opens).toBe(expected.names.length > 0);
    expect(targets.names).toEqual(expected.names);
    expect(targets.missing).toEqual([]);
    expect([targets.healthy.text, machines.unhealthy.text, machines.waiting.text]).toEqual(expected.counts);
    expect(machines.next?.map(({ machine, text }) => short(`${machine} ${text}`))).toEqual(expected.next);
    expect(machines.skipped.map((each) => short(`${each.name} ${each.annotations.join(", ")}`))).toEqual(
      expected.skipped ?? [],
    );
    expect(machines.notYetIn.map(short)).toEqual(expected.notYetIn ?? []);
    expect(targets.selector).toBe(expected.selector);
    expect(linesOf(details).map((line) => short(`${line.machine} ${line.reason}: ${line.remediation.text}`))).toEqual(
      expected.unhealthy ?? [],
    );
    expect(remediation.mark?.word ?? "N/A").toBe(expected.mark);
    expect(remediation.why.length > 0).toBe(expected.mark === "N/A");
    expect(remediation.trigger).toBe(expected.trigger);
    expect(remediation.now).toBe(expected.now);
    expect(remediation.allowedNow).toBe(expected.allowedNow);
    expect(remediation.by.text).toBe(expected.by ?? "The owner of each Machine");
    expect(remediation.held).toEqual(expected.held ?? []);
    expect(remediation.alreadyMarked).toBe(expected.alreadyMarked);
    expect(details.conditions?.map(({ condition }) => condition.type)).toContain("Paused");
  });

  it.each(Object.keys(EXPECTED))("reads %s in the tree as on the page", (name) => {
    expect(inTree(name)).toEqual(onPage(name));
  });

  it("holds no free text of a user in any output (P7)", () => {
    const { check, ...details } = onPage("not-shown");

    expect(JSON.stringify(check)).toContain("never-shown");
    expect(JSON.stringify(details)).not.toContain("never-shown");
    expect(details.checks.nodeConditions).toEqual([
      "not shown: not a condition type not shown: not a condition status for more than 300s",
    ]);
  });
});

describe("the details of the checks of every set", () => {
  // A case for each set, since each check reads its set twice and all of them together go over the time of a case on a
  // machine that is loaded.
  const checksOf = (state: string) => ofKind(fixtureSet(state), "MachineHealthCheck");
  const WITH_CHECKS = STATES.filter((state) => checksOf(state).length > 0);

  it("are those of more sets than health-check-states", () => {
    expect(WITH_CHECKS).toContain(SET);
    expect(WITH_CHECKS.length).toBeGreaterThan(9);
  });

  it.each(WITH_CHECKS)("read in the tree as on the page, in %s", (state) => {
    for (const { metadata } of checksOf(state)) {
      const name = metadata.name ?? "";

      expect(inTree(name, { state }), name).toEqual(onPage(name, { state }));
    }
  });
});

describe("Place (P6, 3; F9)", () => {
  const CONTROL_PLANE = "freelens-capi-healthy-d2lgq";
  const WORKERS = "freelens-capi-healthy-md-0-m9x7h";
  const HEALTHY = { state: "healthy" };
  const cluster =
    (change: (topology: any, cluster: Writable) => void): Change =>
    (_check, objects) => {
      const of = named(objects, "Cluster");

      change(of.spec.topology, of);
    };

  it("says for which part the topology of its Cluster created it, and that the class sets its values", () => {
    const [controlPlane, workersOf] = [CONTROL_PLANE, WORKERS].map((name) => onPage(name, HEALTHY).place);

    expect(controlPlane.topology).toEqual({
      text: `Created by the topology of its Cluster, for its control plane ${CONTROL_PLANE}`,
      tooltip: undefined,
    });
    expect(workersOf.topology.text).toBe(
      `Created by the topology of its Cluster, for its MachineDeployment ${WORKERS}`,
    );
    expect([controlPlane.setBy, workersOf.setBy]).toEqual([
      { text: "The ClusterClass quick-start", tooltip: [] },
      { text: "The ClusterClass quick-start", tooltip: [] },
    ]);
  });

  it.each([
    ["checks", { checks: { nodeStartupTimeoutSeconds: 60 } }],
    ["remediation", { remediation: { maxInFlight: 1 } }],
  ])("says that the Cluster sets them, with the path, by %s alone", (_, healthCheck) => {
    const change = cluster((topology) => {
      topology.controlPlane = { ...topology.controlPlane, healthCheck };
      topology.workers.machineDeployments[0].healthCheck = healthCheck;
    });
    const setBy = (name: string) => onPage(name, { ...HEALTHY, change }).place.setBy;

    expect(setBy(CONTROL_PLANE)).toEqual({
      text: "The Cluster, spec.topology.controlPlane.healthCheck",
      tooltip: [],
    });
    expect(setBy(WORKERS)).toEqual({
      text: "The Cluster, spec.topology.workers.machineDeployments[name=md-0].healthCheck",
      tooltip: [],
    });
  });

  it("reads Not read, with why, with the Clusters refused, and what holds a remediation back is not all known", () => {
    const { place, remediation, targets } = onPage(WORKERS, { ...HEALTHY, failures: { [CLUSTER]: [REFUSED] } });

    expect(place.cluster).toMatchObject({ read: "held", messages: [REFUSED.message] });
    expect(place.cluster.permission).toBe("get, list and watch on clusters of cluster.x-k8s.io");
    expect(place.setBy).toEqual({
      text: "Not read.",
      tooltip: [expect.stringContaining("could not be read")],
    });
    expect(remediation.held).toEqual(["The Cluster was not read: what holds a remediation back is not all known"]);
    // What is next is not known without the Cluster, and says so with the same words, and the rest is known.
    expect(targets.machines).toMatchObject({ state: "read", next: undefined, nextUnread: place.setBy });
  });

  it("reads Not found when no such Cluster is there, and waits while the Clusters load, with nothing said of them", () => {
    const gone = onPage(WORKERS, {
      ...HEALTHY,
      change: (_check, objects) => void (named(objects, "Cluster").metadata.name = "other"),
    });
    const waiting = onPage(WORKERS, { ...HEALTHY, pending: [CLUSTER] });

    expect(gone.place.setBy).toEqual({ text: "Not found.", tooltip: [expect.stringContaining("No Cluster named")] });
    expect(gone.remediation.held).toHaveLength(1);
    expect(machinesOf(gone).nextUnread).toEqual(gone.place.setBy);
    expect(waiting.place.setBy).toBe("pending");
    expect(machinesOf(waiting).nextUnread).toBe("pending");
    expect(waiting.remediation.held).toEqual([]);
    expect(waiting.status.pending).toBe(true);
  });

  it("says no more than that a topology manages it when its selector names no part", () => {
    const { place } = onPage("at-the-bound", { change: (check) => void (check.metadata.labels[OWNED] = "") });

    expect(place.topology.text).toMatch(/managed by the topology of its Cluster$/);
    expect(place.setBy).toBeUndefined();
  });
});

describe("Targets (P4; P6, 4)", () => {
  it("opens no door with no targets, with the words of the list, and none while they are not written", () => {
    expect(onPage("no-targets").targets.watched).toEqual({
      text: "No targets",
      tooltip: ["no Machine matches its selector, or each is skipped"],
      opens: false,
    });

    const { targets, unhealthy, remediation, checks, conditions } = onPage("at-the-bound", {
      change: (check) => {
        check.status = undefined;
      },
    });
    const missing = { text: "N/A", tooltip: ["not written yet"] };

    expect(targets.watched).toEqual({ ...missing, opens: false });
    expect(targets.healthy).toEqual(missing);
    expect(targets.machines).toMatchObject({ unhealthy: missing, waiting: missing });
    // Which target is unhealthy is not known, and the sections of the spec stand.
    expect(unhealthy).toBeUndefined();
    expect(remediation).toMatchObject({
      mark: undefined,
      why: ["not written yet"],
      trigger: "at most 2 not healthy",
      now: undefined,
      allowedNow: undefined,
    });
    expect(checks.nodeConditions).toHaveLength(2);
    expect(conditions).toBeUndefined();
  });

  it("says that the limit counts as not healthy those that wait, on both releases", () => {
    expect(machinesOf(onPage("at-the-bound")).waiting.tooltip).toEqual([
      "Starting, deleting, or with no verdict yet; before Cluster API v1.15, inside a timeout too: the limit counts them as not healthy",
    ]);
  });

  it("names the five first that can be next, by time, and says due once a time passed", () => {
    const change: Change = (check, objects) => {
      // Ten Machines with no Node, one second apart, the last created first.
      const machines = Array.from({ length: 10 }, (_, index) => {
        const machine = structuredClone(named(objects, "Machine", workers("q3cyr")[0]));

        machine.metadata.name = `m${index}`;
        machine.metadata.creationTimestamp = at(-300 - index);
        machine.status = {};
        return machine;
      });

      objects.push(...machines);
      check.status.targets = machines.map((machine) => machine.metadata.name);
    };
    const next = (now: number) => machinesOf(onPage("external", { change, now })).next;

    expect(next(CAPTURE)).toEqual(
      [9, 8, 7, 6, 5].map((index) => ({ machine: `m${index}`, text: `not before ${300 - index}s: no Node` })),
    );
    expect(next(CAPTURE + 292_000)?.map(({ text }) => text)).toEqual([
      "due: no Node",
      "due: no Node",
      "not before 1s: no Node",
      "not before 2s: no Node",
      "not before 3s: no Node",
    ]);
  });

  it("does not say that what is next is not read when it is known, nor of a check with no target that can be", () => {
    const refused = { failures: { [CLUSTER]: [REFUSED] } };
    const nextUnread = (name: string, options?: Options) => machinesOf(onPage(name, options)).nextUnread;

    expect(nextUnread("at-the-bound", refused)).toMatchObject({ text: "Not read." });
    expect(nextUnread("at-the-bound")).toBeUndefined();
    expect(nextUnread("range-reversed")).toBeUndefined();
    expect(nextUnread("no-targets", refused)).toBeUndefined();
    // These two judge no target, whatever their Cluster says.
    expect(nextUnread("range-reversed", refused)).toBeUndefined();
    expect(nextUnread("own-pause", refused)).toBeUndefined();
    // Its one target is unhealthy already.
    expect(nextUnread("no-owner", refused)).toBeUndefined();
  });

  it("computes in the tree what is next, and the tone of a remediation, for the time of the render, not for that of the status", () => {
    const now = CAPTURE + 180_000;

    expect(machinesOf(inTree("at-the-bound", { now })).next).toEqual([
      { machine: workers("g5rnd")[0], text: "due: NodeReady False" },
    ]);
    // So does the tone of a remediation that outlasts its threshold after the tree computed the status of the node.
    const toneAt = (options: Options) => linesOf(inTree("at-the-bound", options))[0].remediation.mark?.tone;

    expect([toneAt({}), toneAt({ now: CAPTURE + 3_600_000 })]).toEqual(["info", "warning"]);
  });

  it("does not show in Next a type of another form", () => {
    const { next } = machinesOf(
      onPage("at-the-bound", {
        change: (check, objects) => {
          const type = "never shown";
          const { conditions } = named(objects, "Machine", workers("g5rnd")[0]).status;

          check.spec.checks.unhealthyMachineConditions[0].type = type;
          conditions.find((each: Writable & { type: string }) => each.type === "NodeReady").type = type;
        },
      }),
    );

    expect(texts(next ?? [])).toEqual(["not before 180s: not shown: not a condition type False"]);
  });

  it("says what Next does not know: the conditions of a Node, and the expressions of v1.15", () => {
    const notes = (checks: object) =>
      onPage("at-the-bound", { change: (check) => void (check.spec.checks = checks) }).targets.nextNotes;
    const expression = { expression: "never-shown", message: "never-shown" };

    expect(notes({})).toEqual([]);
    expect(notes({ unhealthyNodeConditions: [{ type: "Ready", status: "False", timeoutSeconds: 1 }] })).toEqual([
      "A Node condition inside its timeout is not shown: the Nodes are in the workload cluster, which this view does not read.",
    ]);
    expect(notes({ unhealthyExpressions: [expression] })).toEqual([
      "What its 1 expression can turn unhealthy is not shown: the extension does not evaluate it.",
    ]);
    // The check of a control plane of the quick start of v1.15.
    expect(onPage("ft5nz", { state: "machine-pools" }).targets.nextNotes).toEqual([
      "What its 2 expressions can turn unhealthy is not shown: the extension does not evaluate them.",
    ]);
  });

  it("names a target with no Machine, Not found in a namespace that was read", () => {
    const change: Change = (check) => void check.status.targets.push("gone");
    const { targets } = onPage("at-the-bound", { change });

    expect(targets.names).toEqual([...workers("bk4zt", "c7fpx", "g5rnd"), "gone"]);
    expect(targets.missing).toEqual([{ name: "gone", why: "Not found." }]);
  });

  it("does not read what takes the Machines while they are refused, with the permission, and keeps what the status says", () => {
    const { targets, unhealthy, remediation } = onPage("at-the-bound", { failures: { [MACHINE]: [REFUSED] } });
    const unread = {
      state: "not-read",
      why: expect.stringMatching(/^Not read\. /),
      messages: [REFUSED.message],
      permission: "get, list and watch on machines of cluster.x-k8s.io",
    };

    expect(targets.machines).toEqual(unread);
    expect(unhealthy).toEqual(unread);
    expect(targets.missing.map(({ why }) => why)).toEqual(["Not read.", "Not read.", "Not read."]);
    expect([targets.watched.text, targets.healthy.text, remediation.now]).toEqual([
      "3 Machines",
      "1",
      "now 2 of 3 not healthy",
    ]);
  });

  it("waits for the Machines that still load, with no target said not to be there", () => {
    const { targets, unhealthy } = onPage("at-the-bound", { pending: [MACHINE] });

    expect([targets.machines, unhealthy]).toEqual([{ state: "pending" }, { state: "pending" }]);
    expect(targets.missing).toEqual([]);
    expect(targets.names).toHaveLength(3);
  });

  it("writes a selector that is empty as all, and none that is not valid", () => {
    const selector = (written: object) =>
      onPage("at-the-bound", { change: (check) => void (check.spec.selector = written) }).targets.selector;

    expect(selector({})).toBe("all");
    expect(selector({ matchLabels: { "never shown": "x" } })).toBe("not shown: not a valid selector");
  });
});

describe("Unhealthy targets (P5; P6, 5)", () => {
  const line = (name: string, change?: Change) => linesOf(onPage(name, { change }))[0];

  it("says that there is no verdict while the trigger is not valid, and that none is unhealthy when every target is healthy", () => {
    const none = (name: string) => {
      const { unhealthy } = onPage(name);

      return unhealthy?.state === "read" ? [unhealthy.lines.length, unhealthy.none] : undefined;
    };

    expect(none("range-reversed")).toEqual([0, "No verdict: the check fails before it writes one."]);
    // Its limit is not valid either.
    expect(none("not-shown")).toEqual([0, "No target is unhealthy."]);
    expect(none("below-the-range")).toEqual([0, "No target is unhealthy."]);
  });

  it("holds the message of the verdict, the remediation with its mark, and the other checks that watch the Machine", () => {
    const { lines, remediation, alsoWatchedBy } = line("at-the-bound");

    expect(texts(lines).join(" ")).toContain("Ready");
    expect(texts(lines).join(" ")).not.toContain("HealthCheckSucceeded:");
    expect(remediation).toMatchObject({
      text: "By its owner",
      mark: { word: "Remediating" },
      since: { state: "written" },
      reason: "WaitingForRemediation",
      request: undefined,
    });
    expect(remediation.lines.length).toBeGreaterThan(0);
    expect(alsoWatchedBy).toEqual(["external"]);
    expect(line("external").alsoWatchedBy).toEqual(["at-the-bound"]);
    expect(line("no-owner").alsoWatchedBy).toEqual([]);
  });

  it("names the request of an external remediation by the kind of its template without Template, and the group", () => {
    expect(line("external").remediation).toMatchObject({
      mark: { word: "Remediating" },
      request: { text: `ExampleRemediation ${workers("c7fpx")[0]}`, tooltip: ["infrastructure.example.com"] },
    });
  });

  it("names no request for a target that has no ExternallyRemediated", () => {
    const { remediation } = line("external", (_check, objects) => {
      const { status } = named(objects, "Machine", workers("c7fpx")[0]);

      status.conditions = status.conditions.filter(({ type }: { type: string }) => type !== "ExternallyRemediated");
    });

    expect(remediation.request).toBeUndefined();
  });

  it("says that a target that is deleting is not marked", () => {
    const { remediation } = line("above-the-limit", (_check, objects) => {
      named(objects, "Machine", workers("l6tkd")[0]).metadata.deletionTimestamp = at(-5);
    });

    expect(remediation).toEqual({
      text: "Not marked: the Machine is deleting",
      mark: undefined,
      since: undefined,
      reason: undefined,
      lines: [],
      request: undefined,
    });
  });

  it("shows 20 lines at most, by name, and how many more there are", () => {
    const many =
      (count: number): Change =>
      (check, objects) => {
        const machines = Array.from({ length: count }, (_, index) => {
          const machine = structuredClone(named(objects, "Machine", workers("l6tkd")[0]));

          machine.metadata.name = `m${String(index).padStart(2, "0")}`;
          return machine;
        });

        objects.push(...machines);
        check.status.targets = machines.map((machine) => machine.metadata.name).reverse();
      };
    const of = (count: number) => onPage("above-the-limit", { change: many(count) }).unhealthy;

    expect(of(20)).toMatchObject({ more: 0 });
    expect(of(21)).toMatchObject({ more: 1 });
    expect(linesOf(onPage("above-the-limit", { change: many(21) })).map(({ machine }) => machine)).toEqual(
      Array.from({ length: 20 }, (_, index) => `m${String(index).padStart(2, "0")}`),
    );
  });
});

describe("Remediation (P5; P6, 6)", () => {
  it("nests the message under the mark, and says why there is none", () => {
    expect(texts(onPage("above-the-limit").remediation.lines).join(" ")).toMatch(/^Remediation is not allowed, /);
    expect(onPage("at-the-bound").remediation.lines).toEqual([]);
    expect(onPage("range-reversed").remediation).toMatchObject({
      why: ["The range ends before it begins: remediation never starts"],
      lines: [],
    });
  });

  it("says how many more are allowed while the bound is under the targets", () => {
    const remediation = (change: Change) => onPage("at-the-bound", { change }).remediation.allowedNow;

    expect(remediation((check) => void (check.status.remediationsAllowed = 1))).toBe("1 more");
    // With a bound at the number of the targets, nothing can stop a remediation.
    expect(
      remediation((check) => void (check.spec.remediation.triggerIf.unhealthyLessThanOrEqualTo = 3)),
    ).toBeUndefined();
  });

  it("never counts under 0 the targets that are not healthy", () => {
    expect(onPage("at-the-bound", { change: (check) => void (check.status.currentHealthy = 4) }).remediation.now).toBe(
      "now 0 of 3 not healthy",
    );
  });

  it("names the template of an external remediation, with its group in the tooltip", () => {
    expect(onPage("external").remediation.by.tooltip).toEqual(["infrastructure.example.com"]);
  });

  it("says each cause in the order of P5, a pause of the Cluster before all, which stops the owners too", () => {
    const { held, alreadyMarked } = onPage("at-the-bound", {
      change: (_check, objects) => {
        const cluster = named(objects, "Cluster");

        cluster.spec.paused = true;
        for (const type of ["InfrastructureReady", "ControlPlaneInitialized"]) {
          cluster.status.conditions.find((each: { type: string }) => each.type === type).status = "False";
        }
      },
    }).remediation;

    expect(held).toEqual([
      "Its Cluster is paused",
      "The infrastructure of the Cluster is not ready: no target is judged, but one annotated to be remediated",
      "The control plane is not initialized: no worker is judged, but one annotated to be remediated",
    ]);
    expect(alreadyMarked).toBeUndefined();
  });

  it("says of a workload cluster that cannot be reached that no target is judged, and not that those already marked go on, whose owners need it too", () => {
    const { held, alreadyMarked } = onPage("at-the-bound", {
      change: (_check, objects) => {
        const { conditions } = named(objects, "Cluster").status;
        const probe = conditions.find((each: { type: string }) => each.type === "RemoteConnectionProbe");

        Object.assign(probe, { status: "False", lastTransitionTime: at(-600) });
      },
    }).remediation;

    expect(held).toEqual(["The workload cluster cannot be reached: no target is judged"]);
    expect(alreadyMarked).toBeUndefined();
  });

  it("says that the marked go on when the check alone is held back", () => {
    const { held, alreadyMarked } = onPage("at-the-bound", {
      change: (check) => void (check.spec.remediation.triggerIf.unhealthyLessThanOrEqualTo = "two"),
    }).remediation;

    expect(held).toEqual(["The limit is not valid: remediation never starts"]);
    expect(alreadyMarked).toBe("1 target already marked is not held back by this");
  });

  it("does not say that the marked go on when the Cluster was not read, whose pause is not known", () => {
    expect(onPage("at-the-bound", { failures: { [CLUSTER]: [REFUSED] } }).remediation).toMatchObject({
      held: ["The Cluster was not read: what holds a remediation back is not all known"],
      alreadyMarked: undefined,
    });
  });
});

describe("Checks (P6, 7; P7)", () => {
  it("are the startup timeout, each condition on its line, and how many expressions", () => {
    expect(onPage("at-the-bound").checks).toEqual({
      startup: "600s",
      machineConditions: ["NodeReady False for more than 300s"],
      nodeConditions: ["Ready Unknown for more than 300s", "Ready False for more than 300s"],
      expressions: undefined,
    });
    expect(onPage("ft5nz", { state: "machine-pools" }).checks).toMatchObject({
      machineConditions: [],
      nodeConditions: [],
      expressions: "2",
    });
  });
});

describe("a name in a message, on the page of the checks and in the panel", () => {
  it("is a Machine that the view read in the namespace, and text otherwise", () => {
    const { objects } = objectsOf("at-the-bound", {});
    const indexOf = (options: Options) => {
      const source = readsOf(objects, options);

      return indexContext({ ...source.objects, clusters: source.clusters });
    };
    const [name] = workers("bk4zt");
    const machine = { form: "machine", namespace: NAMESPACE, name, node: addressOf(CORE, "Machine", name) };
    const index = indexOf({});

    expect(healthCheckSubjectTarget(index, NAMESPACE, "Machine", name)).toEqual(machine);
    expect(healthCheckSubjectTarget(index, NAMESPACE, "Machines", name)).toEqual(machine);
    for (const [namespace, kind, each] of [
      ["other", "Machine", name],
      [NAMESPACE, "MachineSet", name],
      [NAMESPACE, "Machine", "gone"],
    ]) {
      expect(healthCheckSubjectTarget(index, namespace, kind, each)).toEqual({ form: "text" });
    }
    expect(healthCheckSubjectTarget(indexOf({ pending: [MACHINE] }), NAMESPACE, "Machine", name)).toEqual({
      form: "text",
    });
  });
});

// SPEC-0021, "What the confirmations say": the confirmation of a forced remediation has the words of the row Held back.
describe("what holds a check back, outside of its details", () => {
  const heldOf = (name: string, options: Options = {}) => {
    const { check, objects } = objectsOf(name, options);
    const source = readsOf(objects, options);
    const index = indexContext({ ...source.objects, clusters: source.clusters });

    return heldBackOf(healthCheckRowOf(index, check as unknown as MachineHealthCheckObject, CAPTURE, new StatusMemo()));
  };

  it("is the row Held back of every check of health-check-states", () => {
    const names = ofKind(fixtureSet(SET), "MachineHealthCheck").map(({ metadata }) => metadata.name ?? "");
    const held = names.map((name) => heldOf(name));

    expect(held).toEqual(names.map((name) => onPage(name).remediation.held));
    expect(heldOf("own-pause")).toEqual(["The check is paused"]);
    expect(heldOf("at-the-bound")).toEqual([]);
    expect(held.filter((each) => each.length > 0).length).toBeGreaterThan(4);
  });

  it("says no Cluster that was not read while the Clusters load", () => {
    expect(heldOf("at-the-bound", { failures: { [CLUSTER]: [REFUSED] } })).toEqual([
      "The Cluster was not read: what holds a remediation back is not all known",
    ]);
    expect(heldOf("at-the-bound", { pending: [CLUSTER] })).toEqual([]);
  });
});
