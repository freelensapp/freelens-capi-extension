import { describe, expect, it } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { withMetadata } from "../../../test/status-objects";
import { hostObjects, objectsOfStates, sourceOf } from "../../../test/view-sources";
import { drainRuleRowOf, StatusMemo } from "./context";
import { machineDrainRuleDetailsOf } from "./drain-rule-details";
import { nameOf } from "./objects";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { MachineDrainRuleDetails } from "./drain-rule-details";

// The cases of SPEC-0013, "Tests", "Unit", of the details of a drain rule as data (P10): each rule of
// `health-check-states` and that of `no-status`, then copies of them for what no set holds.

const STATES = "freelens-capi-health-check-states";
const OBJECTS = objectsOfStates(["health-check-states"]) as unknown as KubeObjectData[];
const MACHINES = OBJECTS.filter((object) => object.kind === "Machine").length;
const FORBIDDEN = { refused: true, message: "forbidden: the reader cannot list the resource" };

function ruleOf(name: string, objects = OBJECTS): KubeObjectData {
  const rule = objects.find((each) => each.kind === "MachineDrainRule" && nameOf(each) === name);

  if (rule === undefined) throw new Error(`No rule ${name}`);
  return rule;
}

function detailsOf(rule: KubeObjectData, options: SourceOptions = {}, objects = OBJECTS): MachineDrainRuleDetails {
  const index = sourceOf(hostObjects(objects as readonly object[] as KubeObject[]), options).index();

  return machineDrainRuleDetailsOf(index, drainRuleRowOf(index, rule, CAPTURE, new StatusMemo()));
}

const ruleWith = (spec: Record<string, unknown>): KubeObjectData => ({
  ...ruleOf("40-drain-rest"),
  spec: { drain: { behavior: "Drain" }, ...spec },
});

describe("the details of each rule of health-check-states (P10)", () => {
  const all = { state: "read", text: `${MACHINES} Machines of 1 Cluster`, clusters: [{ name: STATES, found: true }] };

  it("say of 10-logging-first that it drains, in its order, for every Machine, the first", () => {
    expect(detailsOf(ruleOf("10-logging-first"))).toMatchObject({
      valid: true,
      rule: {
        behavior: { text: "Drain" },
        behaviorNote: "The Pods are evicted, in the order below",
        order: { text: "-10" },
        orderNote: "Pods of a lower order go first, and the drain waits for them",
      },
      machines: { lines: [], appliesTo: all },
      pods: { lines: ["Pods app=logging in Namespaces all"] },
      before: { state: "read", names: [] },
    });
  });

  it("say of 20-skip-monitoring that its Pods stay, with no word on the order, and what comes before it", () => {
    const details = detailsOf(ruleOf("20-skip-monitoring"));

    expect(details.rule.behaviorNote).toBe("The Pods are left on the Node and the drain does not wait for them");
    expect(details.rule.orderNote).toBeUndefined();
    expect(details.machines.lines).toEqual(["Machines health-check=at-the-bound of Clusters all"]);
    expect(details.pods.lines).toEqual(["Pods app=monitoring in Namespaces kubernetes.io/metadata.name=monitoring"]);
    expect(details.before).toEqual({ state: "read", names: ["10-logging-first"] });
  });

  it("say of 30-wait-jobs that its Pods are waited for, true of both releases, and each of its entries", () => {
    const details = detailsOf(ruleOf("30-wait-jobs"));

    expect(details.rule.behaviorNote).toBe(
      "The Pods are not evicted, and the drain waits until they complete or are gone from the Node; before Cluster API v1.15, until completed ones are gone too",
    );
    expect(details.rule.orderNote).toBe("The Pods of an order above 0 wait for these");
    expect(details.machines.lines).toEqual([
      "Machines all of Clusters stage=production",
      "Machines all of Clusters stage=staging",
    ]);
    expect(details.machines.appliesTo).toEqual(all);
    expect(details.pods.lines).toEqual(["Pods batch.kubernetes.io/job-name in Namespaces all"]);
    expect(details.before).toEqual({ state: "read", names: ["10-logging-first", "20-skip-monitoring"] });
  });

  it("say of 40-drain-rest that it is for every Machine and every Pod, after the three others", () => {
    const details = detailsOf(ruleOf("40-drain-rest"));

    expect([details.machines.lines, details.pods.lines]).toEqual([[], []]);
    expect(details.before).toEqual({
      state: "read",
      names: ["10-logging-first", "20-skip-monitoring", "30-wait-jobs"],
    });
  });
});

it("the details of the rule of no-status hold what it says and are read whole", () => {
  const objects = objectsOfStates(["no-status"]) as unknown as KubeObjectData[];
  const [rule] = objects.filter((object) => object.kind === "MachineDrainRule");
  const details = detailsOf(rule, {}, objects);

  expect(details.valid).toBe(true);
  expect(details.rule.behaviorNote).toBeDefined();
  expect(details.machines.appliesTo.state).toBe("read");
  expect(details.pods.lines).toHaveLength((rule.spec as { pods?: unknown[] }).pods?.length ?? 0);
});

describe("what no set holds (P10)", () => {
  it("has no words under a behavior that is not one of the three", () => {
    expect(detailsOf(ruleWith({ drain: { behavior: "Evict" } })).rule).toMatchObject({
      behaviorNote: undefined,
      orderNote: undefined,
    });
  });

  it("says that a rule that applies to no Machine is tried for none, and never that it is the first", () => {
    const details = detailsOf(ruleWith({ machines: [{ selector: { matchLabels: { tier: "none" } } }] }));

    expect(details.machines.appliesTo).toEqual({ state: "read", text: "0 Machines of 0 Clusters", clusters: [] });
    expect(details.before).toEqual({ state: "no-machine" });
  });

  it("counts one Machine and its Cluster in the singular, and gives a Cluster that was not found as such", () => {
    const [machine] = OBJECTS.filter((object) => object.kind === "Machine");
    const alone = [
      ruleOf("40-drain-rest"),
      { ...machine, spec: { ...(machine.spec as object), clusterName: "gone" } } as KubeObjectData,
      ...OBJECTS.filter((object) => object.kind === "Cluster"),
    ];

    expect(detailsOf(ruleOf("40-drain-rest"), {}, alone).machines.appliesTo).toEqual({
      state: "read",
      text: "1 Machine of 1 Cluster",
      clusters: [{ name: "gone", found: false }],
    });
  });

  it("says a selector that is not valid in its line and in what rests on it", () => {
    const details = detailsOf(
      ruleWith({
        machines: [{ selector: { matchLabels: { "a b": "secret" } } }],
        pods: [{ namespaceSelector: { matchLabels: { "a b": "secret" } } }],
      }),
    );

    expect(details.valid).toBe(false);
    expect(details.machines).toEqual({
      lines: ["Machines not shown: not a valid selector of Clusters all"],
      appliesTo: { state: "not-valid" },
    });
    expect(details.pods.lines).toEqual(["Pods all in Namespaces not shown: not a valid selector"]);
    expect(details.before).toEqual({ state: "not-valid" });
  });

  it("waits for the Machines and for the Clusters in both rows", () => {
    for (const kind of ["machines", "clusters"] as const) {
      const details = detailsOf(ruleOf("30-wait-jobs"), { pending: [kind] });

      expect([details.machines.appliesTo, details.before], kind).toEqual([{ state: "pending" }, { state: "pending" }]);
      // What the rule says is there.
      expect(details.machines.lines).toHaveLength(2);
    }
  });

  it.each([
    ["machines", "Machines"],
    ["clusters", "Clusters"],
  ] as const)(
    "says of the %s that the user may not read that they are not read, with the answer and the permission",
    (kind, noun) => {
      const unread = {
        state: "unread",
        why: `Not read. The ${noun} of this namespace could not be read.`,
        messages: [FORBIDDEN.message],
        permission: `get, list and watch on ${kind} of cluster.x-k8s.io`,
      };
      const details = detailsOf(ruleOf("40-drain-rest"), { failures: { [kind]: [FORBIDDEN] } });

      expect([details.machines.appliesTo, details.before]).toEqual([unread, unread]);
    },
  );

  it("says that the namespace is not selected when the filter leaves it out", () => {
    expect(detailsOf(ruleOf("40-drain-rest"), { loaded: ["another"] }).machines.appliesTo).toEqual({
      state: "unread",
      why: `The Machines of the namespace ${STATES} are not read: it is not selected in the namespace filter.`,
      messages: [],
      permission: undefined,
    });
  });

  it("gives every Cluster of its Machines, which the section cuts", () => {
    const [machine] = OBJECTS.filter((object) => object.kind === "Machine");
    const many = Array.from({ length: 11 }, (_, at) => ({
      ...withMetadata(machine, { name: `machine-${at}` }),
      spec: { ...(machine.spec as object), clusterName: `cluster-${at}` },
    })) as KubeObjectData[];
    const { appliesTo } = detailsOf(ruleOf("40-drain-rest"), {}, [ruleOf("40-drain-rest"), ...many]).machines;

    expect(appliesTo).toMatchObject({ text: "11 Machines of 11 Clusters" });
    expect(appliesTo.state === "read" && appliesTo.clusters).toHaveLength(11);
  });
});
