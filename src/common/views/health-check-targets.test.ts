/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { checkGroupsOf, checksWatching, isTargetOf, targetNamesOf, watchOf } from "./health-check-targets";

import type { MachineHealthCheckObject, MachineObject } from "../status/index";

// The cases of SPEC-0013, "Tests", "Unit", of the three groups of P4 (F1, F2), on objects that each case writes, and on
// the checks of `health-check-states`.

const CLUSTER = "one";
const PAUSED = "cluster.x-k8s.io/paused";
const SKIP = "cluster.x-k8s.io/skip-remediation";

interface MachineOptions {
  readonly namespace?: string;
  readonly cluster?: string | undefined;
  readonly labels?: Record<string, string>;
  readonly annotations?: Record<string, string>;
}

function machine(name: string, options: MachineOptions = {}): MachineObject {
  const { namespace = "a", labels = { pool: "x" }, annotations } = options;
  const cluster = "cluster" in options ? options.cluster : CLUSTER;

  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: {
      name,
      namespace,
      labels: { ...labels, ...(cluster === undefined ? {} : { "cluster.x-k8s.io/cluster-name": cluster }) },
      ...(annotations === undefined ? {} : { annotations }),
    },
  } as unknown as MachineObject;
}

function check(targets: unknown, spec: object = {}, name = "check", namespace = "a"): MachineHealthCheckObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineHealthCheck",
    metadata: { name, namespace },
    spec: { clusterName: CLUSTER, selector: { matchLabels: { pool: "x" } }, ...spec },
    ...(targets === undefined ? {} : { status: { targets } }),
  } as unknown as MachineHealthCheckObject;
}

const namesOf = ({ targets, skipped, notYetIn }: ReturnType<typeof checkGroupsOf>) => ({
  targets: targets.map(({ name, machine: found }) => (found === undefined ? `${name}?` : name)),
  skipped: skipped.map(({ name }) => name),
  notYetIn,
});

describe("the three groups of the Machines of a check (P4)", () => {
  it("are the targets of the status, the Machines that an annotation skips, and those not counted yet, each by name", () => {
    const groups = checkGroupsOf(check(["t2", "t1"]), [
      machine("n2"),
      machine("n1"),
      machine("s2", { annotations: { [SKIP]: "" } }),
      machine("s1", { annotations: { [PAUSED]: "" } }),
      machine("t1"),
      machine("t2"),
    ]);

    expect(namesOf(groups)).toEqual({ targets: ["t1", "t2"], skipped: ["s1", "s2"], notYetIn: ["n1", "n2"] });
  });

  it("say which of the two annotations a skipped Machine carries, whatever its value, and both", () => {
    const { skipped } = checkGroupsOf(check([]), [
      machine("both", { annotations: { [SKIP]: "false", [PAUSED]: "" } }),
      machine("paused", { annotations: { [PAUSED]: "true" } }),
      machine("skip", { annotations: { [SKIP]: "" } }),
    ]);

    expect(skipped).toEqual([
      { name: "both", annotations: [PAUSED, SKIP] },
      { name: "paused", annotations: [PAUSED] },
      { name: "skip", annotations: [SKIP] },
    ]);
  });

  it("keep a target that carries an annotation among the targets, until the status leaves it out", () => {
    const groups = checkGroupsOf(check(["t"]), [machine("t", { annotations: { [SKIP]: "" } })]);

    expect(namesOf(groups)).toEqual({ targets: ["t"], skipped: [], notYetIn: [] });
  });

  it("find a target by its name in the namespace of the check, also one that lost its labels, and never one of the same name in another", () => {
    const groups = checkGroupsOf(check(["lost", "elsewhere", "gone"]), [
      machine("lost", { cluster: undefined, labels: {} }),
      machine("elsewhere", { namespace: "b" }),
    ]);

    expect(namesOf(groups).targets).toEqual(["elsewhere?", "gone?", "lost"]);
  });

  it("leave out a Machine of another Cluster, of another namespace, of none, and one that the selector does not take", () => {
    const groups = checkGroupsOf(check([]), [
      machine("other-cluster", { cluster: "two" }),
      machine("other-namespace", { namespace: "b" }),
      machine("no-cluster", { cluster: undefined }),
      machine("not-selected", { labels: { pool: "y" } }),
      machine("selected"),
    ]);

    expect(namesOf(groups)).toEqual({ targets: [], skipped: [], notYetIn: ["selected"] });
  });

  it.each([
    ["empty", {}],
    ["absent", undefined],
  ])("take every Machine of the Cluster with a selector that is %s", (_, selector) => {
    const groups = checkGroupsOf(check([], { selector }), [
      machine("a", { labels: {} }),
      machine("b"),
      machine("c", { cluster: "two" }),
    ]);

    expect(groups.notYetIn).toEqual(["a", "b"]);
  });

  it("are the targets alone with a selector that Kubernetes refuses", () => {
    const selector = { matchExpressions: [{ key: "pool", operator: "In", values: [] }] };
    const groups = checkGroupsOf(check(["t"], { selector }), [
      machine("t"),
      machine("n"),
      machine("s", { annotations: { [SKIP]: "" } }),
    ]);

    expect(namesOf(groups)).toEqual({ targets: ["t"], skipped: [], notYetIn: [] });
  });

  it("are empty for a check with no status and no Machine, or with no Cluster", () => {
    const none = { targets: [], skipped: [], notYetIn: [] };

    expect(checkGroupsOf(check(undefined), [])).toEqual(none);
    expect(checkGroupsOf(check(undefined, { clusterName: undefined }), [machine("n")])).toEqual(none);
  });

  it("are those of the fixtures: one skipped, and those that a paused check has not counted", () => {
    const objects = fixtureSet("health-check-states");
    const machines = ofKind<MachineObject>(objects, "Machine");
    const of = (name: string) => {
      const found = ofKind<MachineHealthCheckObject>(objects, "MachineHealthCheck").find(
        (each) => each.metadata.name === name,
      );
      const short = (text: string) => text.replace("freelens-capi-health-check-states-workers-", "");

      if (found === undefined) throw new Error(`no check ${name}`);

      const groups = namesOf(checkGroupsOf(found, machines));

      return [groups.targets.map(short), groups.skipped.map(short), groups.notYetIn.map(short)];
    };

    expect(of("at-the-bound")).toEqual([["bk4zt", "c7fpx", "g5rnd"], ["h8wqj"], []]);
    expect(of("own-pause")).toEqual([["p7ldz"], ["h8wqj"], ["bk4zt", "c7fpx", "g5rnd"]]);
    expect(of("no-targets")).toEqual([[], [], []]);
  });
});

describe("the names of the targets", () => {
  it("are those of the status, each once, in its order, and no entry that is no text", () => {
    expect(targetNamesOf(check(["b", "a", "b", 5, null]))).toEqual(["b", "a"]);
    expect(targetNamesOf(check("b"))).toEqual([]);
    expect(targetNamesOf(check(undefined))).toEqual([]);
  });

  it("make a Machine a target in the namespace of the check alone", () => {
    const watching = check(["t"]);

    expect(isTargetOf(watching, machine("t"))).toBe(true);
    expect(isTargetOf(watching, machine("t", { namespace: "b" }))).toBe(false);
    expect(isTargetOf(watching, machine("other"))).toBe(false);
  });
});

describe("the checks that watch a Machine (P6, 5; P12)", () => {
  it("are those whose status names it, in its namespace, by name", () => {
    const checks = [check(["m"], {}, "two"), check(["m", "o"], {}, "one"), check(["o"], {}, "other")];
    const watching = (name: string, namespace = "a") =>
      checksWatching({ namespace, name }, [...checks, check(["m"], {}, "elsewhere", "b")]).map(
        (each) => each.metadata.name,
      );

    expect(watching("m")).toEqual(["one", "two"]);
    expect(watching("m", "b")).toEqual(["elsewhere"]);
    expect(watching("none")).toEqual([]);
  });
});

// SPEC-0021, "When an action is off".
describe("how a check watches a Machine", () => {
  it("is by the group that it is in, a target before all", () => {
    expect(watchOf(check(["m"]), machine("m"))).toBe("target");
    expect(watchOf(check(["m"]), machine("m", { cluster: undefined, labels: {} }))).toBe("target");
    expect(watchOf(check(["m"]), machine("m", { annotations: { [SKIP]: "" } }))).toBe("target");
    expect(watchOf(check([]), machine("m", { annotations: { [SKIP]: "" } }))).toBe("skipped");
    expect(watchOf(check([]), machine("m", { annotations: { [PAUSED]: "" } }))).toBe("skipped");
    expect(watchOf(check([]), machine("m"))).toBe("not-yet-in");
  });

  it("is not at all in another Cluster or namespace, or where the selector does not take it", () => {
    const refused = { selector: { matchExpressions: [{ key: "pool", operator: "In", values: [] }] } };

    expect(watchOf(check([]), machine("m", { cluster: "two" }))).toBeUndefined();
    expect(watchOf(check(["m"]), machine("m", { namespace: "b" }))).toBeUndefined();
    expect(watchOf(check([]), machine("m", { labels: { pool: "y" } }))).toBeUndefined();
    expect(watchOf(check([], refused), machine("m"))).toBeUndefined();
    expect(watchOf(check(["m"], refused), machine("m"))).toBe("target");
  });
});
