// Cases of SPEC-0006, "Tests", "Unit", `overview-filter.test.ts` (P7): on the Clusters of the fixtures of every
// state, each evaluated by the model with the context that a view builds from its set, the Clusters that each value of
// `show` keeps and its count; `health:Healthy` keeping no Unhealthy Cluster, against a filter that matches the word as
// the search of the host does (H10); `stale` keeping the Clusters of `paused` and of `kamaji-paused`, their health marked
// Paused; `changing` leaving out a Cluster whose one activity is Unknown, as that of `kamaji-healthy`; `holds:`,
// `reason:` and `provider:` from what the other parts computed; the counts and the list waiting for the first pass of
// the evaluation of the Machines, and then each count the rows that the list shows for its value, a Cluster that waits
// for an input left out of both; and the buttons, their order, their words and the one pressed. What needs a look and what each Cluster holds come from the numbers of the overview,
// and are given here by hand for the cases that read them.

import { describe, expect, it } from "vitest";
import { CAPTURE_TIME } from "../../../e2e/scripts/fixtures.mts";
import { EXPECTED_CLUSTER_PANELS, EXPECTED_PANELS } from "../../../integration/__tests__/overview-expectations";
import { fixtureSet, STATES } from "../../../test/fixture-sets";
import { ObjectSet } from "../../../test/status-views";
import { pausedByAnnotation } from "./cluster-tree";
import { parseShow, showValueOf } from "./overview-address";
import { clustersThatNeedALook, needsLook } from "./overview-counts";
import { countOf, filterButtons, filteredClusters, keeps } from "./overview-filter";
import { reasonId, reasonsOf } from "./overview-reasons";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../status/index";
import type { ShowKind } from "./overview-address";
import type { OverviewObject } from "./overview-counts";
import type { FilterCluster } from "./overview-filter";

const NOW = Date.parse(CAPTURE_TIME);

// The Cluster of each state, with its result, and nothing of the other parts.
function clustersOfEveryState(): FilterCluster[] {
  return STATES.flatMap((state) => {
    const set = new ObjectSet(state, fixtureSet(state));

    return set.ofKind("Cluster").map((cluster): FilterCluster => {
      const metadata = cluster.metadata;

      return {
        id: `${metadata.namespace}/${metadata.name}`,
        status: set.statusOf(cluster, NOW),
        needsLook: false,
        holds: [],
        reasons: [],
        providers: [],
      };
    });
  });
}

const EVERY = clustersOfEveryState();

// The Cluster of one state, as `clustersOfEveryState` gives it.
function clustersOfState(state: string): FilterCluster[] {
  const ids = new Set(
    new ObjectSet(state, fixtureSet(state))
      .ofKind("Cluster")
      .map((cluster) => `${cluster.metadata.namespace}/${cluster.metadata.name}`),
  );

  return EVERY.filter(({ id }) => ids.has(id));
}

function keptIds(value: string, clusters: readonly FilterCluster[] = EVERY): string[] {
  return clusters.filter((cluster) => keeps(parseShow(value), cluster) === true).map(({ id }) => id);
}

describe("the values of show", () => {
  it("keep, for a word of health, the Clusters of that word alone, never an Unhealthy one for Healthy", () => {
    const healthy = keptIds("health:Healthy");

    expect(healthy).toContain("freelens-capi-healthy/freelens-capi-healthy");
    for (const cluster of EVERY.filter(({ id }) => healthy.includes(id))) {
      expect(cluster.status?.health.health, cluster.id).toBe("Healthy");
    }
    expect(EVERY.some((cluster) => cluster.status?.health.health === "Unhealthy")).toBe(true);
    for (const word of ["Unhealthy", "Degraded", "Unknown", "Healthy"] as const) {
      expect(countOf(parseShow(`health:${word}`), EVERY, true), word).toBe(
        EVERY.filter((cluster) => cluster.status?.health.health === word).length,
      );
    }
  });

  it("keep, for stale, the Clusters of paused and of kamaji-paused, their health marked Paused", () => {
    const stale = keptIds("stale");

    expect(stale).toEqual(
      expect.arrayContaining([
        "freelens-capi-paused/freelens-capi-paused",
        "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused",
      ]),
    );
    for (const id of [
      "freelens-capi-paused/freelens-capi-paused",
      "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused",
    ]) {
      expect(EVERY.find((cluster) => cluster.id === id)?.status?.freshness.map((mark) => mark.cause)).toContain(
        "Paused",
      );
    }
    expect(stale).not.toContain("freelens-capi-healthy/freelens-capi-healthy");
  });

  it("keep, for changing, the Clusters with an activity other than Idle and Unknown, never that of kamaji-healthy, whose one activity is Unknown", () => {
    const changing = keptIds("changing");

    expect(changing).not.toContain("freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy");
    expect(changing).not.toContain("freelens-capi-healthy/freelens-capi-healthy");
    expect(changing).toEqual(
      expect.arrayContaining([
        "freelens-capi-provisioning/freelens-capi-provisioning",
        "freelens-capi-deleting/freelens-capi-deleting",
        "freelens-capi-rolling-out/freelens-capi-rolling-out",
      ]),
    );
  });

  it("keep every Cluster for all, and those that need a look for the empty value and for a value that names no list", () => {
    const clusters: FilterCluster[] = EVERY.map((cluster, index) => ({ ...cluster, needsLook: index % 2 === 0 }));
    const look = clusters.filter((cluster) => cluster.needsLook).map(({ id }) => id);

    expect(keptIds("all", clusters)).toEqual(clusters.map(({ id }) => id));
    expect(keptIds("", clusters)).toEqual(look);
    expect(keptIds("holds:MachineSet", clusters)).toEqual(look);
  });

  it("keep, for holds, reason and provider, the Clusters that the other parts name", () => {
    const [one, two, three] = EVERY;
    const clusters: FilterCluster[] = [
      { ...one, holds: ["Machine", "Cluster"], reasons: ["Machine;unhealthy;Ready;False;NodeNotReady"], providers: [] },
      { ...two, holds: ["ControlPlane"], reasons: [], providers: ["control-plane-kamaji"] },
      { ...three, holds: [], reasons: ["Machine;unhealthy;Ready;False;NodeNotReady"], providers: ["cluster-api"] },
    ];

    expect(keptIds("holds:Machine", clusters)).toEqual([one.id]);
    expect(keptIds("holds:Cluster", clusters)).toEqual([one.id]);
    expect(keptIds("holds:ControlPlane", clusters)).toEqual([two.id]);
    expect(keptIds("reason:Machine;unhealthy;Ready;False;NodeNotReady", clusters)).toEqual([one.id, three.id]);
    expect(keptIds("provider:control-plane-kamaji", clusters)).toEqual([two.id]);
  });
});

describe("the counts and the list", () => {
  // The values that rest on the results of the model, and those that rest on none.
  const REASON = "Machine;unhealthy;Ready;False;NodeNotReady";
  const ON_RESULTS = [
    "",
    "health:Healthy",
    "health:Unhealthy",
    "stale",
    "changing",
    "holds:Machine",
    `reason:${REASON}`,
  ];
  const ON_NONE = ["all", "provider:cluster-api"];

  // The Clusters of every state, served by `cluster-api`, the first in a group of "Why", and the last waiting for an
  // input: its result, what needs a look, what it holds and its groups of "Why" are not given yet, while the providers
  // that serve it are.
  function counted(): FilterCluster[] {
    const [first, ...others] = EVERY;

    return [
      { ...first, needsLook: true, holds: ["Machine"], reasons: [REASON], providers: ["cluster-api"] },
      ...others.map((cluster) => ({ ...cluster, providers: ["cluster-api"] })),
    ];
  }

  function waiting(): FilterCluster[] {
    const clusters = counted();
    const last = clusters[clusters.length - 1];

    return [
      ...clusters.slice(0, -1),
      { ...last, status: undefined, needsLook: undefined, holds: undefined, reasons: undefined },
    ];
  }

  it("wait, the spinner in the place of a count and no row, until the first pass of the evaluation of the Machines has ended, for every value that rests on the results of the model, all and provider numbers at once", () => {
    for (const clusters of [counted(), waiting()]) {
      for (const value of ON_RESULTS) {
        expect(countOf(parseShow(value), clusters, false), value).toBeUndefined();
        expect(filteredClusters(parseShow(value), clusters, false), value).toEqual({ state: "pending" });
      }
      for (const value of ON_NONE) {
        expect(countOf(parseShow(value), clusters, false), value).toBe(EVERY.length);
        expect(filteredClusters(parseShow(value), clusters, false), value).toEqual({ state: "pending" });
      }
    }
  });

  it("end their wait on the same event, the end of the first pass, and then each count is the number of the rows that the list shows for its value, a Cluster that waits for an input left out of both, so that no row is drawn beside the spinner of a count (P7, P12)", () => {
    const last = EVERY[EVERY.length - 1].id;

    for (const clusters of [counted(), waiting()]) {
      for (const value of [...ON_RESULTS, ...ON_NONE]) {
        const shown = filteredClusters(parseShow(value), clusters, true);

        expect(shown.state, value).toBe("shown");
        expect(countOf(parseShow(value), clusters, true), value).toBe(shown.state === "shown" ? shown.ids.length : -1);
      }
      for (const button of filterButtons(parseShow(""), clusters, true)) {
        expect(button.count, button.words).toBeDefined();
      }
    }
    // The Cluster that waits is in no list and no count that rests on a result, and in those of all and provider.
    expect(countOf(parseShow(`reason:${REASON}`), waiting(), true)).toBe(1);
    expect(countOf(parseShow("holds:Machine"), waiting(), true)).toBe(1);
    expect(countOf(parseShow("health:Healthy"), waiting(), true)).toBe(
      EVERY.slice(0, -1).filter((cluster) => cluster.status?.health.health === "Healthy").length,
    );
    for (const value of ON_RESULTS) {
      const shown = filteredClusters(parseShow(value), waiting(), true);

      expect(shown.state === "shown" ? shown.ids : [], value).not.toContain(last);
    }
    for (const value of ON_NONE) {
      expect(countOf(parseShow(value), waiting(), true), value).toBe(EVERY.length);
      expect(filteredClusters(parseShow(value), waiting(), true), value).toEqual({
        state: "shown",
        ids: EVERY.map(({ id }) => id),
      });
    }
  });
});

describe("the buttons of the filter", () => {
  it("come in their order, Need a look first and pressed at first, Every Cluster last", () => {
    const buttons = filterButtons(parseShow(""), EVERY, true);

    expect(buttons.map((button) => [button.words, button.pressed])).toEqual([
      ["Need a look", true],
      ["Unhealthy", false],
      ["Degraded", false],
      ["Unknown", false],
      ["Healthy", false],
      ["Stale", false],
      ["Changing", false],
      ["Every Cluster", false],
    ]);
    expect(buttons.at(-1)?.count).toBe(EVERY.length);
  });

  it("add, while it holds, the button of a value that a card sets, which says what it keeps, pressed", () => {
    const buttons = filterButtons(parseShow("holds:Machine"), EVERY, true);

    expect(buttons.map((button) => [button.words, button.pressed]).slice(-2)).toEqual([
      ["With Machines that need a look", true],
      ["Every Cluster", false],
    ]);
    expect(buttons[0].pressed).toBe(false);
    expect(filterButtons(parseShow("health:Unknown"), EVERY, true).find((button) => button.pressed)?.words).toBe(
      "Unknown",
    );
    expect(filterButtons(parseShow("holds:MachineSet"), EVERY, true)[0].pressed).toBe(true);
  });
});

describe("the filter on what the other parts computed", () => {
  // The kinds that the overview looks at (P5), and the panel of the numbers of each that has one (P4).
  const PANELS: Readonly<Record<string, ShowKind | undefined>> = {
    Cluster: "Cluster",
    KubeadmControlPlane: "ControlPlane",
    KamajiControlPlane: "ControlPlane",
    MachineDeployment: "MachineDeployment",
    MachinePool: "MachinePool",
    MachineSet: undefined,
    Machine: "Machine",
    MachineHealthCheck: undefined,
    DevCluster: undefined,
    ClusterClass: "ClusterClass",
  };

  // The Cluster of a state with what the numbers, what needs a look and "Why" compute of the objects of its set.
  function factsOf(state: string): { cluster: FilterCluster; reasons: ReturnType<typeof reasonsOf> } {
    const set = new ObjectSet(state, fixtureSet(state));
    const objects = set.objects
      .filter((object) => Object.hasOwn(PANELS, object.kind))
      .map((object): OverviewObject => {
        const holder: KubeObject = set.clusterOf(object) ?? object;

        return {
          kind: object.kind,
          name: object.metadata.name,
          namespace: object.metadata.namespace ?? "",
          cluster: `${holder.metadata.namespace}/${holder.metadata.name}`,
          read: {
            state: "read",
            status: set.statusOf(object, NOW),
            pausedByAnnotation: pausedByAnnotation(object as unknown as KubeObjectData),
          },
        };
      });
    const [cluster] = set.ofKind("Cluster");
    const id = `${cluster.metadata.namespace}/${cluster.metadata.name}`;
    const reasons = reasonsOf(objects);
    const look = clustersThatNeedALook(objects);
    const holds = [
      ...new Set(
        objects.flatMap((object) => {
          const panel = PANELS[object.kind];

          return panel !== undefined && object.cluster === id && needsLook(object) ? [panel] : [];
        }),
      ),
    ];

    return {
      cluster: {
        id,
        status: set.statusOf(cluster, NOW),
        needsLook: look.pending ? undefined : look.clusters.includes(id),
        holds,
        reasons: reasons.groups.filter((group) => group.clusters.includes(id)).map((group) => group.id),
        providers: [],
      },
      reasons,
    };
  }

  it("keeps the Cluster of machine-without-node for the groups of Why that hold its objects, for its Machines and as one that needs a look, and that of healthy for none", () => {
    const { cluster, reasons } = factsOf("machine-without-node");
    const { cluster: healthy } = factsOf("healthy");

    expect(reasons.groups.length).toBeGreaterThan(0);
    for (const group of reasons.groups) {
      const value = parseShow(`reason:${group.id}`);

      expect(showValueOf(value), group.id).toBe(`reason:${group.id}`);
      expect(keeps(value, cluster), group.id).toBe(true);
      expect(keeps(value, healthy), group.id).toBe(false);
    }
    expect(keeps(parseShow("holds:Machine"), cluster)).toBe(true);
    expect(keeps(parseShow(""), cluster)).toBe(true);
    expect(keeps(parseShow(""), healthy)).toBe(false);
    expect(keeps(parseShow("holds:Machine"), healthy)).toBe(false);
  });

  it("give the button of a group of Why the words that Why gives it, and those of the address, with no trailing space, for a group that Why does not hold", () => {
    const { cluster, reasons } = factsOf("no-status");
    const value = parseShow(`reason:${reasonId("Machine", "Unknown", ["Ready", "", ""])}`);
    const own = (shown: ReturnType<typeof filterButtons>) => shown.find((button) => button.pressed);

    expect(reasons.groups.map((group) => `${group.kind} | ${group.group.words} | ${group.restsOn}`)).toContain(
      "Machine | Unknown | Ready not written",
    );
    expect(own(filterButtons(value, [cluster], true, reasons))).toMatchObject({
      words: "With Machine objects Unknown: Ready not written",
      count: 1,
    });
    expect(own(filterButtons(value, [cluster], true))?.words).toBe("With Machine objects Unknown: Ready");
  });

  it("give the button of a provider Served by and its label, the words of its row", () => {
    const buttons = filterButtons(parseShow("provider:infrastructure-docker"), EVERY, true);

    expect(buttons.map((button) => [button.words, button.pressed]).slice(-2)).toEqual([
      ["Served by infrastructure-docker", true],
      ["Every Cluster", false],
    ]);
  });
});

describe("the values of show on the states of the expectations of the numbers", () => {
  // The Cluster of a state as the expectations of P4 write its panel, `<words> <count>`, the stale ones of a group other
  // than Healthy after its words, as `Unhealthy (1 stale) 1`: its word of health, none for the group with no health,
  // and whether its health has a mark of freshness.
  function expectedOf(state: string): { readonly health: string | undefined; readonly stale: boolean } | undefined {
    const [group] = EXPECTED_PANELS[state]?.Cluster ?? EXPECTED_CLUSTER_PANELS[state] ?? [];

    if (group === undefined) return undefined;

    const label = group.replace(/ \d+$/, "");
    const word = ["Healthy", "Unknown", "Degraded", "Unhealthy"].find((each) => label.startsWith(each));

    return { health: word, stale: label.startsWith("Healthy, stale") || / stale\)$/.test(label) };
  }

  it("keep the Cluster of each state for the word of its health and for stale as the expectations give them", () => {
    const states = [...new Set([...Object.keys(EXPECTED_PANELS), ...Object.keys(EXPECTED_CLUSTER_PANELS)])];

    expect(states.length).toBeGreaterThan(3);
    for (const state of states) {
      const expected = expectedOf(state);
      const [cluster] = clustersOfState(state);

      expect(expected, state).toBeDefined();
      for (const word of ["Unhealthy", "Degraded", "Unknown", "Healthy"]) {
        expect(keeps(parseShow(`health:${word}`), cluster), `${state} ${word}`).toBe(expected?.health === word);
      }
      expect(keeps(parseShow("stale"), cluster), `${state} stale`).toBe(expected?.stale);
    }
  });
});
