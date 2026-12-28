import { describe, expect, it } from "vitest";
import { providersOf, REFUSAL, source } from "../../../test/provider-sources";
import {
  countReadOf,
  EVENTS_PERMISSION,
  failureOf,
  firstLoadsEnded,
  followedLoads,
  holdsOf,
  isListOfSourcesReady,
  isListReady,
  isLoaded,
  isNotFollowed,
  isNotFound,
  listNotices,
  listNoticesOfSources,
  listOutcome,
  NO_READS,
  namespaceRead,
  PROVIDERS_WATCH_BUDGET,
  pastBudgetNotice,
  permissionOf,
  reduceReads,
  refusalLine,
  refusedPermissionOf,
  servedClustersNotices,
  TIME,
  TREE_EVENTS_NOTICE,
  treeNotices,
  WATCH_BUDGET,
  WHOLE_CLUSTER,
  withinBudget,
} from "./read-state";

import type { KindDescriptor, ReadEvent, ReadFailure, ReadsState, RowSource } from "./read-state";

// The cases of SPEC-0004, "Tests", "Unit", `read-state.test.ts` (P25, P26, P34), on the pure state of the reads: the
// adapters tell it what the host does, as these events say.

const CLUSTERS = "/apis/cluster.x-k8s.io/v1beta2/clusters";
const MACHINES = "/apis/cluster.x-k8s.io/v1beta2/machines";

const clusters: KindDescriptor & { key: string } = {
  key: CLUSTERS,
  kind: "Cluster",
  noun: "Clusters",
  resource: "clusters",
  group: "cluster.x-k8s.io",
  feeds: "rows",
};

const machines: KindDescriptor & { key: string } = {
  key: MACHINES,
  kind: "Machine",
  noun: "Machines",
  resource: "machines",
  group: "cluster.x-k8s.io",
  feeds: "machines",
};

// The `Status` of Kubernetes that the client of the host throws for a refused read, as the store hands it on.
function refusal(namespace: string): Error {
  return new Error(`Failed to load ${CLUSTERS}`, {
    cause: {
      kind: "Status",
      apiVersion: "v1",
      status: "Failure",
      reason: "Forbidden",
      code: 403,
      message: `clusters.cluster.x-k8s.io is forbidden: User "reader" cannot list resource "clusters" in API group "cluster.x-k8s.io" in the namespace "${namespace}"`,
    },
  });
}

const REFUSED_A = failureOf(refusal("a"));
const REFUSED_B = failureOf(refusal("b"));
const FAILED: ReadFailure = { refused: false, message: "Failed to load: connection reset" };

function run(events: readonly ReadEvent[], from: ReadsState = NO_READS): ReadsState {
  return events.reduce(reduceReads, from);
}

const FILTER_AB: ReadEvent = { type: "filter-changed", namespaces: ["a", "b"], selectedAll: false };

// A load of a kind, its failures and its end.
function load(
  kind: string,
  id: number,
  namespaces: string[],
  failures: ReadFailure[] = [],
  options: {
    overWholeCluster?: boolean;
    followed?: boolean;
    at?: number;
    widened?: boolean;
    pastBudget?: boolean;
  } = {},
): ReadEvent[] {
  return [
    { type: "load-started", kind, id, namespaces },
    ...failures.map((failure): ReadEvent => ({ type: "load-failed", kind, id, failure })),
    {
      type: "load-ended",
      kind,
      id,
      overWholeCluster: options.overWholeCluster ?? false,
      followed: options.followed ?? true,
      widened: options.widened,
      pastBudget: options.pastBudget,
      at: options.at ?? 1000,
    },
  ];
}

describe("a failure", () => {
  it("is a refusal when its cause is a Status with the code 403, with the message of that answer", () => {
    expect(failureOf(refusal("a"))).toEqual({
      refused: true,
      message:
        'clusters.cluster.x-k8s.io is forbidden: User "reader" cannot list resource "clusters" in API group "cluster.x-k8s.io" in the namespace "a"',
    });
  });

  it("is a failure for a Status with another code, an error with no Status and a thrown string, with its text", () => {
    const notFound = new Error("Failed to load", { cause: { kind: "Status", code: 404, message: "not found" } });

    expect(failureOf(notFound)).toEqual({ refused: false, message: "not found" });
    expect(failureOf(new Error("Failed to load", { cause: new Error("socket hang up") }))).toEqual({
      refused: false,
      message: "Failed to load: socket hang up",
    });
    expect(failureOf("unreachable")).toEqual({ refused: false, message: "unreachable" });
  });

  it("never reads the text: a message that says 403 is no refusal", () => {
    expect(failureOf(new Error("403 Forbidden")).refused).toBe(false);
  });

  // The error that the client of the host makes of an answer with another code than 403, which is no `Error`: its code is
  // a getter (freelens:packages/utility-features/json-api/src/json-api.ts:227-265, at v2.2.0).
  const parsed = (code: number) =>
    Object.create({
      get code() {
        return code;
      },
    }) as unknown;

  it.each<[string, unknown]>([
    ["the parsed error of the host, by its getter", parsed(404)],
    ["a Status", { kind: "Status", code: 404 }],
    ["the cause of an error", new Error("Failed to load", { cause: { kind: "Status", code: 404 } })],
    ["the cause of the cause of an error", new Error("a", { cause: new Error("b", { cause: parsed(404) }) })],
  ])("says that the object is not there for a 404 in %s (SPEC-0011, P15)", (_name, error) => {
    expect(isNotFound(error)).toBe(true);
  });

  it.each<[string, unknown]>([
    ["a refusal", refusal("a")],
    ["another code of the host", parsed(500)],
    ["a text that says 404", new Error("404 page not found")],
    ["a thrown string", "404"],
    ["a code that is a text", { code: "404" }],
    ["nothing", undefined],
    ["null", null],
  ])("does not say that the object is not there for %s: it reads the code alone (SPEC-0011, P15)", (_name, error) => {
    expect(isNotFound(error)).toBe(false);
  });

  it("ends on a chain of causes that closes on itself", () => {
    const one = new Error("one");
    const other = new Error("other", { cause: one });

    one.cause = other;
    expect(isNotFound(one)).toBe(false);
  });
});

describe("the outcome of a load of the Clusters (P25)", () => {
  it("is Restricted when every namespace of the load is refused, with each message, the permission and the filter", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]);
    const notices = listNotices(state, clusters, [], 0);

    expect(listOutcome(state, CLUSTERS)).toMatchObject({ state: "restricted" });
    expect(notices.inPlaceOfRows).toMatchObject({
      title: "You may not list the Clusters of the namespaces that the filter selects",
      messages: [REFUSED_A.message, REFUSED_B.message],
    });
    expect(notices.inPlaceOfRows?.lines).toEqual([
      "Listing them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Select in the namespace filter the namespaces whose Clusters you may read.",
    ]);
    expect(notices.notCounted).toBe(true);
  });

  it("is Restricted when a load over the whole cluster is refused, its one failure for every namespace", () => {
    const state = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A], { overWholeCluster: true }),
    ]);

    expect(listOutcome(state, CLUSTERS)).toMatchObject({ state: "restricted", overWholeCluster: true });
    expect(listNotices(state, clusters, [], 0).inPlaceOfRows?.title).toMatch(/over the whole cluster/);
  });

  it("is Partial when some namespaces failed and the others were read, over the list with rows", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A])]);
    const notices = listNotices(state, clusters, [], 2);

    expect(listOutcome(state, CLUSTERS).state).toBe("partial");
    expect(notices.inPlaceOfRows).toBeUndefined();
    expect(notices.overList).toHaveLength(1);
    expect(notices.overList[0]).toMatchObject({
      title: "The Clusters could not all be read",
      messages: [REFUSED_A.message],
    });
    expect(notices.overList[0].lines).not.toContain("The namespaces that could be read hold no Cluster.");
    expect(notices.notCounted).toBe(false);
  });

  it("is Partial in the place of the rows with no row, saying that the namespaces read hold no Cluster", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [FAILED])]);
    const notices = listNotices(state, clusters, [], 0);

    expect(notices.inPlaceOfRows?.lines).toContain("The namespaces that could be read hold no Cluster.");
    expect(notices.inPlaceOfRows?.lines.join(" ")).not.toMatch(/Listing them takes/);
    expect(notices.notCounted).toBe(true);
  });

  it("is Failed when every namespace failed, not all refused, with each reason and the permission of the refusal", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A, FAILED])]);
    const notices = listNotices(state, clusters, [], 0);

    expect(listOutcome(state, CLUSTERS).state).toBe("failed");
    expect(notices.inPlaceOfRows).toMatchObject({
      title: "The Clusters could not be read",
      messages: [REFUSED_A.message, FAILED.message],
    });
    expect(notices.inPlaceOfRows?.lines.join(" ")).toMatch(/get, list and watch on clusters of cluster.x-k8s.io/);
    expect(notices.notCounted).toBe(true);
  });

  it("is read, with no notice and the count of the host, when the load reports no failure", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"])]);

    expect(listOutcome(state, CLUSTERS).state).toBe("read");
    expect(listNotices(state, clusters, [], 0)).toEqual({ inPlaceOfRows: undefined, overList: [], notCounted: false });
  });

  it("says nothing of a watch that fails and starts again, which the host reports to no one", () => {
    // No event reaches the page: the state is that of the load.
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"])]);

    expect(listNotices(state, clusters, [], 3).overList).toEqual([]);
  });
});

describe("a kind of the context that could not all be read (P25)", () => {
  it("is given to no Cluster of the namespaces of its load, with a notice that names it, until a load ends well", () => {
    const refused = run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [REFUSED_A])]);
    const notices = listNotices(refused, clusters, [machines], 2);

    expect(namespaceRead(refused, MACHINES, "a").state).toBe("held");
    expect(namespaceRead(refused, MACHINES, "b").state).toBe("held");
    expect(notices.overList).toHaveLength(1);
    expect(notices.overList[0].title).toBe("The Machines could not all be read");
    expect(notices.overList[0].lines.join(" ")).toMatch(/get, list and watch on machines of cluster.x-k8s.io/);
    expect(notices.overList[0].lines.join(" ")).toMatch(/activities read Unknown/);

    const read = run(load(MACHINES, 2, ["a", "b"]), refused);

    expect(namespaceRead(read, MACHINES, "a").state).toBe("read");
    expect(listNotices(read, clusters, [machines], 2).overList).toEqual([]);
  });
});

describe("a kind of infrastructure cluster that could not all be read (P25)", () => {
  it("says that the details show the infrastructure cluster of those Clusters as text, with no health", () => {
    const DEV_CLUSTERS = "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclusters";
    const devClusters: KindDescriptor & { key: string } = {
      key: DEV_CLUSTERS,
      kind: "DevCluster",
      noun: "DevCluster objects",
      resource: "devclusters",
      group: "infrastructure.cluster.x-k8s.io",
      feeds: "infrastructure",
    };
    const refused = run([FILTER_AB, ...load(DEV_CLUSTERS, 1, ["a", "b"], [REFUSED_A])]);
    const [notice] = listNotices(refused, clusters, [devClusters], 2).overList;

    expect(notice.title).toBe("The DevCluster objects could not all be read");
    expect(notice.lines).toEqual([
      "Reading them takes get, list and watch on devclusters of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the details of the Clusters of those namespaces show their infrastructure cluster as text, with no health.",
    ]);
  });
});

describe("a kind of the context refused in one namespace of its load (P25)", () => {
  const recovered: ReadEvent[] = [{ type: "refresh-recovered", kind: MACHINES }];

  it("stays held, with its notice, after a reload that failed and then worked, the refresh said next to it meanwhile", () => {
    const refused = run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [REFUSED_A])]);
    const failed = run([{ type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 5000 }], refused);
    const notice = listNotices(failed, clusters, [machines], 2).overList[0];

    expect(namespaceRead(failed, MACHINES, "a").state).toBe("held");
    expect(notice).toMatchObject({
      title: "The Machines could not all be read, and could not be read again at {time}",
    });
    expect(notice.messages).toEqual([REFUSED_A.message, FAILED.message]);
    expect(notice.at).toBe(5000);

    const released = run(recovered, failed);

    expect(namespaceRead(released, MACHINES, "a").state).toBe("held");
    expect(namespaceRead(released, MACHINES, "b").state).toBe("held");
    expect(listNotices(released, clusters, [machines], 2).overList).toMatchObject([
      { title: "The Machines could not all be read", messages: [REFUSED_A.message], at: undefined },
    ]);
    expect(namespaceRead(run(load(MACHINES, 2, ["a", "b"]), failed), MACHINES, "a").state).toBe("read");
  });
});

describe("a refresh that failed (P25, P26)", () => {
  const read = run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"]), ...load(CLUSTERS, 2, ["a", "b"])]);

  it("is said as an event of the past, with its time and its reason, in the place of the rows when none is left", () => {
    const state = run([{ type: "refresh-failed", kind: CLUSTERS, failure: FAILED, at: 5000 }], read);
    const notices = listNotices(state, clusters, [], 0);

    expect(notices.inPlaceOfRows).toMatchObject({
      title: "The Clusters could not be read again, at {time}",
      messages: [FAILED.message],
      at: 5000,
    });
    expect(notices.notCounted).toBe(true);
    expect(listNotices(state, clusters, [], 1).overList.map((notice) => notice.id)).toEqual(["list:refresh"]);
  });

  it("holds a kind of the context back, with its notice, until the next load of that kind ends, and not after", () => {
    const failed = run([{ type: "refresh-failed", kind: MACHINES, failure: REFUSED_A, at: 5000 }], read);

    expect(namespaceRead(failed, MACHINES, "a").state).toBe("held");
    expect(listNotices(failed, clusters, [machines], 1).overList[0]).toMatchObject({
      title: "The Machines could not be read again, at {time}",
      at: 5000,
    });

    const reloaded = run(load(MACHINES, 3, ["a", "b"]), failed);

    expect(namespaceRead(reloaded, MACHINES, "a").state).toBe("read");
    expect(listNotices(reloaded, clusters, [machines], 1).overList).toEqual([]);
  });

  it("is released, with its notice, once the reload that the store tries again has worked, and held again by a later failure", () => {
    const failed = run([{ type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 5000 }], read);
    const released = run([{ type: "refresh-recovered", kind: MACHINES }], failed);
    const again = run([{ type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 6000 }], released);

    expect(namespaceRead(released, MACHINES, "a").state).toBe("read");
    expect(namespaceRead(released, MACHINES, "b").state).toBe("read");
    expect(listNotices(released, clusters, [machines], 1).overList).toEqual([]);
    expect(namespaceRead(again, MACHINES, "a").state).toBe("held");
    expect(listNotices(again, clusters, [machines], 1).overList[0].at).toBe(6000);
  });

  it("is the only thing that a recovery ends: with none, the state stays the same", () => {
    const refused = run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [REFUSED_A])]);

    expect(run([{ type: "refresh-recovered", kind: MACHINES }], read)).toBe(read);
    expect(run([{ type: "refresh-recovered", kind: MACHINES }], refused)).toBe(refused);
    expect(run([{ type: "refresh-recovered", kind: "/apis/of-no-store" }], read)).toBe(read);
  });
});

describe("a list read once over the whole cluster (P34)", () => {
  const all: ReadEvent = { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true };

  it("is said, with the time of its read, after a load over the whole cluster that the host does not follow", () => {
    const state = run([
      all,
      ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: false, at: 7000 }),
    ]);
    const notices = listNotices(state, clusters, [], 2);

    expect(notices.overList).toHaveLength(1);
    expect(notices.overList[0]).toMatchObject({
      id: "list:not-followed",
      title: "This list was read once, at {time}, over the whole cluster, and is not followed",
      at: 7000,
    });
    expect(listNotices(state, clusters, [], 0).overList.map((notice) => notice.id)).toEqual(["list:not-followed"]);
  });

  it("is not said after a load namespace by namespace, after one that the host follows, or after one that failed", () => {
    const byNamespace = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [], { followed: false })]);
    const followed = run([all, ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: true })]);
    const failed = run([all, ...load(CLUSTERS, 1, ["a", "b"], [FAILED], { overWholeCluster: true, followed: false })]);

    for (const state of [byNamespace, followed, failed]) {
      expect(listNotices(state, clusters, [], 2).overList.map((notice) => notice.id)).not.toContain(
        "list:not-followed",
      );
    }
  });
});

describe("the kinds of the context read once over the whole cluster (P34)", () => {
  // The rows and the Machines, each followed or not as its load ended, whether the filter selects every namespace or
  // the page read them so past its budget.
  const ended = (rows: boolean, context: boolean, widened?: boolean) =>
    run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: widened !== true },
      ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: rows, widened }),
      ...load(MACHINES, 2, ["a", "b"], [], { overWholeCluster: true, followed: context, widened, at: 7_000 }),
    ]);
  const idsOf = (state: ReadsState) => listNotices(state, clusters, [machines], 2).overList.map(({ id }) => id);

  it("are said, with the time of their read, where the host follows the rows and stopped following before their load ended", () => {
    for (const widened of [undefined, true]) {
      expect(listNotices(ended(true, false, widened), clusters, [machines, machines], 2).overList).toEqual([
        {
          id: "kinds:read-once",
          tone: "info",
          title: `The Machines were read once, at ${TIME}, over the whole cluster, and are not followed`,
          messages: [],
          lines: [
            "A change of them reaches this page when the namespace filter changes or the page opens again.",
            "Freelens follows a kind read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
          ],
          at: 7_000,
        },
      ]);
    }
  });

  it("are not said where they are followed, nor beside the notice of the list, which stands for the page", () => {
    expect(idsOf(ended(true, true))).toEqual([]);
    expect(idsOf(ended(false, false))).toEqual(["list:not-followed"]);
    // The rows refused: what is said is that they could not be read, in their place.
    expect(
      idsOf(run(load(CLUSTERS, 3, ["a", "b"], [REFUSED_A], { overWholeCluster: true }), ended(true, false))),
    ).toEqual([]);
  });
});

// The namespaces of a filter that selects many, and the kinds of a page beside its rows, each under the key of its
// store: with the rows, ten kinds.
const MANY = Array.from({ length: 26 }, (_, index) => `ns-${index + 1}`);
const NINE = [
  "Machines",
  "MachineSets",
  "MachineDeployments",
  "MachinePools",
  "MachineHealthChecks",
  "ClusterClasses",
  "KubeadmControlPlanes",
  "KamajiControlPlanes",
  "DevClusters",
].map((noun): KindDescriptor & { key: string } => ({
  ...machines,
  key: `/apis/${noun}`,
  kind: noun.slice(0, -1),
  noun,
}));

describe("the budget of the watches of a page (P19)", () => {
  it("holds ten kinds in twenty namespaces, and not in twenty-one, and the share of the providers five in five", () => {
    expect(WATCH_BUDGET).toBe(200);
    expect(withinBudget(10, 20)).toBe(true);
    expect(withinBudget(10, 21)).toBe(false);
    expect(withinBudget(11, 19)).toBe(false);
    expect(withinBudget(5, 5, PROVIDERS_WATCH_BUDGET)).toBe(true);
    expect(withinBudget(2, 13, PROVIDERS_WATCH_BUDGET)).toBe(false);
  });

  const loads = (...watches: number[]) => watches.map((each, index) => ({ id: index + 1, watches: each }));

  it("follows the loads namespace by namespace in the order in which they are given, as far as the first that does not fit", () => {
    expect([...followedLoads(loads(...Array(10).fill(26)))]).toEqual([1, 2, 3, 4, 5, 6, 7]);
    expect([...followedLoads(loads(100, 100))]).toEqual([1, 2]);
    // The third would fit, and is not followed before the second.
    expect([...followedLoads(loads(100, 101, 2))]).toEqual([1]);
    expect([...followedLoads(loads(201))]).toEqual([]);
    expect([...followedLoads(loads(20, 5, 5), PROVIDERS_WATCH_BUDGET)]).toEqual([1, 2]);
  });

  it("follows every load of one watch whatever its place, and takes them from what is left to the others", () => {
    expect([...followedLoads(loads(100, 100, 1))].sort()).toEqual([1, 3]);
    expect([...followedLoads(loads(201, 1, 1))].sort()).toEqual([2, 3]);
    expect(followedLoads(loads(...Array(300).fill(1))).size).toBe(300);
  });
});

describe("a load that read the whole cluster in the place of the namespaces of the filter (P19)", () => {
  const widened = run([
    FILTER_AB,
    ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: true, widened: true }),
  ]);

  it("promises the namespaces of the filter alone: one that it does not select stays outside, and one that it adds waits for its load", () => {
    expect(isLoaded(widened, CLUSTERS, "a")).toBe(true);
    expect(namespaceRead(widened, CLUSTERS, "c").state).toBe("outside");

    const added = run([{ type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: false }], widened);
    const all = run([{ type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: true }], widened);

    for (const state of [added, all]) {
      expect(namespaceRead(state, CLUSTERS, "b").state).toBe("read");
      expect(namespaceRead(state, CLUSTERS, "c").state).toBe("pending");
      expect(namespaceRead(run(load(CLUSTERS, 2, ["a", "b", "c"]), state), CLUSTERS, "c").state).toBe("read");
    }
  });

  it("is said by no notice while the host follows it", () => {
    expect(isNotFollowed(widened, CLUSTERS)).toBe(false);
    expect(listNotices(widened, clusters, NINE, 2).overList).toEqual([]);
  });

  it("leaves nothing loaded once it has failed, the store being empty, until its namespaces have been read one by one", () => {
    const started: ReadEvent = { type: "load-started", kind: CLUSTERS, id: 2, namespaces: ["a", "b"] };
    const running = run([started], widened);
    const narrowed = run([{ type: "load-narrowed", kind: CLUSTERS }], running);
    const [, ended] = load(CLUSTERS, 2, ["a", "b"]);

    expect(namespaceRead(running, CLUSTERS, "a").state).toBe("read");
    expect(namespaceRead(narrowed, CLUSTERS, "a").state).toBe("pending");
    expect(isListReady(narrowed, CLUSTERS, 0)).toBe(false);
    expect(namespaceRead(run([ended], narrowed), CLUSTERS, "a").state).toBe("read");

    // Nor what the watch of the whole cluster would have brought, with every namespace selected.
    const all: ReadEvent = { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true };
    const followed = run([all, ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true })]);

    expect(namespaceRead(followed, CLUSTERS, "b").state).toBe("read");
    expect(namespaceRead(run([{ type: "load-narrowed", kind: CLUSTERS }], followed), CLUSTERS, "b").state).toBe(
      "pending",
    );
  });
});

describe("what a page reads once past the budget of its watches (P19, P34)", () => {
  const FILTER_MANY: ReadEvent = { type: "filter-changed", namespaces: MANY, selectedAll: false };
  // The rows and the first six kinds are followed, and the last three, those of these nouns, are not, each read at the
  // time of its case.
  const past = (...times: number[]) =>
    run([
      FILTER_MANY,
      ...load(CLUSTERS, 1, MANY),
      ...NINE.flatMap((kind, index) => {
        const at = times[index - (NINE.length - times.length)];

        return load(kind.key, index + 2, MANY, [], { pastBudget: at !== undefined, at });
      }),
    ]);

  it("is not followed when one namespace at least was read, and until a load that is", () => {
    const failed = (failures: ReadFailure[]) =>
      run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], failures, { pastBudget: true })]);

    expect(isNotFollowed(failed([]), MACHINES)).toBe(true);
    expect(isNotFollowed(failed([REFUSED_A]), MACHINES)).toBe(true);
    expect(isNotFollowed(failed([REFUSED_A, REFUSED_B]), MACHINES)).toBe(false);
    expect(isNotFollowed(run(load(MACHINES, 2, ["a", "b"]), failed([])), MACHINES)).toBe(false);
  });

  it("is said of the kinds that the page does not follow, by their nouns, at the time of the earliest, with why and what to select", () => {
    const { inPlaceOfRows, overList, notCounted } = listNotices(past(7_000, 5_000, 6_000), clusters, NINE, 3);

    expect(overList).toEqual([
      {
        id: "kinds:not-followed",
        tone: "info",
        title: `The KubeadmControlPlanes, the KamajiControlPlanes and the DevClusters were read once, at ${TIME}, and are not followed`,
        messages: [],
        lines: [
          "A change of them reaches this page when the namespace filter changes or the page opens again.",
          "Freelens watches each kind in each namespace selected: 10 kinds in 26 namespaces take more watches than one page may hold open.",
          "Select 20 namespaces or fewer to have every kind followed.",
        ],
        at: 5_000,
      },
    ]);
    expect([inPlaceOfRows, notCounted]).toEqual([undefined, false]);
    expect(listNotices(past(7_000), clusters, NINE, 3).overList[0]).toMatchObject({
      title: `The DevClusters were read once, at ${TIME}, and are not followed`,
      at: 7_000,
    });
    expect(listNotices(past(7_000, 8_000), clusters, NINE, 3).overList[0].title).toBe(
      `The KamajiControlPlanes and the DevClusters were read once, at ${TIME}, and are not followed`,
    );
    expect(listNotices(past(), clusters, NINE, 3).overList).toEqual([]);
  });

  it("is said of the list when its rows are among it, in one notice for the page", () => {
    const beyond = Array.from({ length: 201 }, (_, index) => `ns-${index}`);
    const state = run([
      { type: "filter-changed", namespaces: beyond, selectedAll: false },
      ...load(CLUSTERS, 1, beyond, [], { pastBudget: true, at: 9_000 }),
      ...NINE.flatMap((kind, index) => load(kind.key, index + 2, beyond, [], { pastBudget: true, at: 8_000 })),
    ]);

    expect(listNotices(state, clusters, NINE, 3).overList).toEqual([
      {
        id: "list:not-followed",
        tone: "info",
        title: `This list was read once, at ${TIME}, namespace by namespace, and is not followed`,
        messages: [],
        lines: [
          "A change reaches it when the namespace filter changes or the page opens again.",
          "The Machines, the MachineSets, the MachineDeployments, the MachinePools, the MachineHealthChecks, the ClusterClasses, the KubeadmControlPlanes, the KamajiControlPlanes and the DevClusters were read once too, and are not followed either.",
          "Freelens watches each kind in each namespace selected: 10 kinds in 201 namespaces take more watches than one page may hold open.",
          "Select 20 namespaces or fewer to have every kind followed.",
        ],
        at: 9_000,
      },
    ]);
  });

  it("is said beside the notice of the providers, never in one with it, over the kinds and over the list", () => {
    const once = providersOf(source("deployments", [], { notFollowed: true, readAt: 1_000 }));
    const rows = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [], { pastBudget: true, at: 9_000 })]);
    const ids = (state: ReadsState) =>
      listNotices(state, clusters, NINE, 3, once).overList.map(({ id, at }) => [id, at]);

    expect(ids(past(7_000))).toEqual([
      ["kinds:not-followed", 7_000],
      ["providers:not-followed", 1_000],
    ]);
    expect(ids(rows)).toEqual([
      ["list:not-followed", 9_000],
      ["providers:not-followed", 1_000],
    ]);
  });

  it("is said of the list alone when every other kind of the page is followed", () => {
    const state = run([
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"], [], { pastBudget: true }),
      ...load(MACHINES, 2, ["a", "b"]),
    ]);

    expect(listNotices(state, clusters, [machines], 3).overList[0].lines).toEqual([
      "A change reaches it when the namespace filter changes or the page opens again.",
      expect.stringMatching(/^Freelens watches each kind/),
      expect.stringMatching(/^Select /),
    ]);
  });

  it("is said, for a page whose rows are of several kinds, of each of them by the function that the notices of every page call", () => {
    const notice = pastBudgetNotice(past(7_000, 5_000), [clusters, ...NINE]);

    expect(notice).toEqual(listNotices(past(7_000, 5_000), clusters, NINE, 3).overList[0]);
    // A kind that two entries of the page name, by the key of its store, counts once.
    expect(pastBudgetNotice(past(7_000, 5_000), [clusters, ...NINE, ...NINE])).toEqual(notice);
    expect(pastBudgetNotice(past(), [clusters, ...NINE])).toBeUndefined();
  });

  it("changes what the notice of a list read over the whole cluster says of a selection, where one less is past the budget too", () => {
    const third = (namespaces: string[], kinds: typeof NINE, widened?: boolean) => {
      const state = run([
        { type: "filter-changed", namespaces, selectedAll: true },
        ...load(CLUSTERS, 1, namespaces, [], { overWholeCluster: true, followed: false, widened }),
      ]);

      return listNotices(state, clusters, kinds, 2).overList[0].lines[2];
    };
    const leavesOut = "A selection that leaves out a namespace is read and watched namespace by namespace.";
    const most = "A selection of 20 namespaces or fewer is read and watched namespace by namespace.";

    expect(third(["a", "b"], NINE)).toBe(leavesOut);
    expect(third(MANY.slice(0, 21), NINE)).toBe(leavesOut);
    expect(third(MANY.slice(0, 22), NINE)).toBe(most);
    expect(third(MANY, [])).toBe(leavesOut);
    // A selection that leaves out some already, which the host stopped following as its load ended.
    expect(third(MANY.slice(0, 21), NINE, true)).toBe(most);
  });
});

describe("the time of a notice", () => {
  it("is in the title of every notice of an event of the past, at the place that the title gives it, and in no other", () => {
    const states = [
      run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A])]),
      run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A, FAILED])]),
      run([
        FILTER_AB,
        ...load(CLUSTERS, 1, ["a", "b"]),
        ...load(MACHINES, 2, ["a", "b"], [REFUSED_A]),
        { type: "refresh-failed", kind: CLUSTERS, failure: FAILED, at: 5000 },
        { type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 6000 },
      ]),
      run([
        { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
        ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: false, at: 7000 }),
      ]),
    ];
    const notices = states.flatMap((state) =>
      [0, 2].flatMap((rows) => {
        const { inPlaceOfRows, overList } = listNotices(state, clusters, [machines], rows);

        return [...(inPlaceOfRows === undefined ? [] : [inPlaceOfRows]), ...overList];
      }),
    );

    expect(new Set(notices.map((notice) => notice.id))).toEqual(
      new Set(["list:restricted", "list:partial", "list:failed", "list:refresh", "kind:Machine", "list:not-followed"]),
    );
    for (const notice of notices) {
      expect(notice.title.split(TIME).length - 1, notice.title).toBe(notice.at === undefined ? 0 : 1);
    }
  });
});

describe("the namespaces loaded (P19)", () => {
  it("are those of a load that ended, never of one that the host aborted", () => {
    const state = run([
      FILTER_AB,
      { type: "load-started", kind: CLUSTERS, id: 1, namespaces: ["a"] },
      { type: "load-aborted", kind: CLUSTERS, id: 1 },
      ...load(CLUSTERS, 2, ["b"]),
    ]);

    expect(isLoaded(state, CLUSTERS, "a")).toBe(false);
    expect(isLoaded(state, CLUSTERS, "b")).toBe(true);
  });

  it("stay loaded while the filter keeps them, and a namespace that it drops and adds again waits for its load", () => {
    const loaded = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"])]);
    const dropped = run([{ type: "filter-changed", namespaces: ["a"], selectedAll: false }], loaded);
    const added = run([FILTER_AB], dropped);

    expect(isLoaded(dropped, CLUSTERS, "a")).toBe(true);
    expect(isLoaded(dropped, CLUSTERS, "b")).toBe(false);
    expect(namespaceRead(dropped, CLUSTERS, "b").state).toBe("outside");
    expect(isLoaded(added, CLUSTERS, "b")).toBe(false);
    expect(namespaceRead(added, CLUSTERS, "b").state).toBe("pending");
  });

  it("count one that the filter adds while every namespace stays selected, after a load over the whole cluster, whether the host follows it or not, and not after one of the namespaces one by one", () => {
    const followed = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: true }),
      { type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: true },
    ]);
    const notFollowed = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: false }),
      { type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: true },
    ]);

    const oneByOne = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...load(CLUSTERS, 1, ["a", "b"]),
      { type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: true },
    ]);

    expect(isLoaded(followed, CLUSTERS, "c")).toBe(true);
    // The host starts no load for it, so a wait for one would never end: the kind was read once, as its notice says.
    expect(isLoaded(notFollowed, CLUSTERS, "c")).toBe(true);
    expect(isNotFollowed(notFollowed, CLUSTERS)).toBe(true);
    expect(countReadOf(notFollowed, CLUSTERS)).toMatchObject({ state: "read", waiting: [] });
    expect(isLoaded(oneByOne, CLUSTERS, "c")).toBe(false);
  });
});

describe("a namespace that the filter adds while it selects every one, after a read over the whole cluster that failed (P25)", () => {
  const every = (...namespaces: string[]): ReadEvent => ({ type: "filter-changed", namespaces, selectedAll: true });
  const whole = { overWholeCluster: true, followed: true };
  const stateIn = (state: ReadsState, namespace: string) => namespaceRead(state, MACHINES, namespace).state;

  it("is not loaded after a load that failed, as the views that ask it alone take it", () => {
    const refused = run([every("a", "b"), ...load(MACHINES, 1, ["a", "b"], [REFUSED_A], whole), every("a", "b", "c")]);

    expect(isLoaded(refused, MACHINES, "c")).toBe(false);
  });

  it("has the holds of the kind, as a namespace of that read has, and one outside the filter or of another kind has none", () => {
    const none = { load: undefined, refresh: undefined };
    const both = run([
      every("a", "b"),
      ...load(MACHINES, 1, ["a", "b"], [REFUSED_A], whole),
      { type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 2000 },
      every("a", "b", "c"),
    ]);

    expect(holdsOf(both, MACHINES, "a")).toMatchObject({
      load: { failures: [REFUSED_A] },
      refresh: { failures: [FAILED], at: 2000 },
    });
    expect(holdsOf(both, MACHINES, "c")).toEqual(holdsOf(both, MACHINES, "a"));
    expect(holdsOf(both, MACHINES, "elsewhere")).toEqual(none);
    expect(holdsOf(both, CLUSTERS, "a")).toEqual(none);
  });

  it("is held back as the others after a load that failed, and never waits for a load that the host does not start", () => {
    const refused = run([every("a", "b"), ...load(MACHINES, 1, ["a", "b"], [REFUSED_A], whole), every("a", "b", "c")]);

    expect(["a", "b", "c"].map((namespace) => stateIn(refused, namespace))).toEqual(["held", "held", "held"]);
    expect(countReadOf(refused, MACHINES)).toMatchObject({
      state: "not-counted",
      held: ["a", "b", "c"],
      waiting: [],
      failures: [REFUSED_A],
    });
    // A load that ends with no failure gives it with the others.
    expect(stateIn(run(load(MACHINES, 2, ["a", "b", "c"], [], whole), refused), "c")).toBe("read");
  });

  it("is held back as the others after a refresh that failed, never read as empty, until the store has read the kind again", () => {
    const failed = run([
      every("a", "b"),
      ...load(MACHINES, 1, ["a", "b"], [], whole),
      { type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 2000 },
      every("a", "b", "c"),
    ]);

    expect(["a", "b", "c"].map((namespace) => stateIn(failed, namespace))).toEqual(["held", "held", "held"]);
    expect(countReadOf(failed, MACHINES)).toMatchObject({ state: "not-counted", namespaces: [], failures: [FAILED] });
    expect(stateIn(run([{ type: "refresh-recovered", kind: MACHINES }], failed), "c")).toBe("read");
  });

  it("waits for its load where the filter did not select every one, or where the namespaces were read one by one or the whole cluster in their place", () => {
    const refused = load(MACHINES, 1, ["a", "b"], [REFUSED_A], whole);
    const chosen = run([
      FILTER_AB,
      ...refused,
      { type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: false },
    ]);
    const oneByOne = run([every("a", "b"), ...load(MACHINES, 1, ["a", "b"], [REFUSED_A]), every("a", "b", "c")]);
    const widened = run([
      FILTER_AB,
      ...load(MACHINES, 1, ["a", "b"], [], { ...whole, widened: true }),
      { type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 2000 },
      every("a", "b", "c"),
    ]);

    expect([chosen, oneByOne, widened].map((state) => stateIn(state, "c"))).toEqual(["pending", "pending", "pending"]);
    expect(stateIn(run([every("a", "b"), ...refused]), "elsewhere")).toBe("outside");
  });
});

describe("the readiness of the list (P19)", () => {
  it("waits for the first load of the Clusters, and for a load that runs with no row listed", () => {
    const started: ReadEvent = { type: "load-started", kind: CLUSTERS, id: 1, namespaces: ["a"] };
    const first = run([FILTER_AB, started]);
    const ended = run(
      [{ type: "load-ended", kind: CLUSTERS, id: 1, overWholeCluster: false, followed: true, at: 1 }],
      first,
    );
    const again = run([{ ...started, id: 2 }], ended);

    expect(isListReady(first, CLUSTERS, 3)).toBe(false);
    expect(isListReady(ended, CLUSTERS, 0)).toBe(true);
    expect(isListReady(again, CLUSTERS, 0)).toBe(false);
    expect(isListReady(again, CLUSTERS, 2)).toBe(true);
  });
});

// The cases of SPEC-0005, "Tests", "Unit", `read-state.test.ts` (P6, P23): the kinds that the tree adds, the namespace
// of a class read elsewhere, and the refresh of the tree.

const CONFIGS = "/apis/bootstrap.cluster.x-k8s.io/v1beta2/kubeadmconfigs";
const BINDINGS = "/apis/addons.cluster.x-k8s.io/v1beta2/clusterresourcesetbindings";
const CLASSES = "/apis/cluster.x-k8s.io/v1beta2/clusterclasses";

const configs: KindDescriptor & { key: string } = {
  key: CONFIGS,
  kind: "KubeadmConfig",
  noun: "KubeadmConfigs",
  resource: "kubeadmconfigs",
  group: "bootstrap.cluster.x-k8s.io",
  feeds: "nodes",
};

const bindings: KindDescriptor & { key: string } = {
  key: BINDINGS,
  kind: "ClusterResourceSetBinding",
  noun: "ClusterResourceSetBindings",
  resource: "clusterresourcesetbindings",
  group: "addons.cluster.x-k8s.io",
  feeds: "bindings",
};

// A refresh of a kind: a load that the refresh starts, its failures and its end.
function refresh(kind: string, id: number, namespaces: string[], failures: ReadFailure[] = [], at = 9000): ReadEvent[] {
  const [started, ...rest] = load(kind, id, namespaces, failures, { at });

  return [{ ...(started as Extract<ReadEvent, { type: "load-started" }>), refresh: true }, ...rest];
}

describe("the notices of the tree (SPEC-0005, P6, P19)", () => {
  const FILTER_A: ReadEvent = { type: "filter-changed", namespaces: ["a"], selectedAll: false };
  const NOT_READ = "Until they can be read, their nodes in the tree read as not read";
  const classes: KindDescriptor & { key: string } = {
    key: CLASSES,
    kind: "ClusterClass",
    noun: "ClusterClasses",
    resource: "clusterclasses",
    group: "cluster.x-k8s.io",
    feeds: "cluster-class",
  };

  it("say of a kind that gives the tree its nodes alone that its nodes read as not read", () => {
    const state = run([FILTER_A, ...load(CONFIGS, 1, ["a"], [REFUSED_A])]);
    const [notice] = treeNotices(state, [clusters, configs]);

    expect(notice.title).toBe("The KubeadmConfigs could not all be read");
    expect(notice.lines).toEqual([
      "Reading them takes get, list and watch on kubeadmconfigs of bootstrap.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      `${NOT_READ}.`,
    ]);
  });

  it("say of the bindings that the resources of the ClusterResourceSets read as not read too, which rest on ResourcesApplied alone", () => {
    const state = run([FILTER_A, ...load(BINDINGS, 2, ["a"], [FAILED])]);

    expect(treeNotices(state, [bindings]).map((notice) => notice.lines)).toEqual([
      [
        `${NOT_READ}, and so do the resources of the ClusterResourceSets of the Cluster.`,
        "Until then, the ClusterResourceSets of the tree rest on ResourcesApplied alone, which the status model notes.",
      ],
    ]);
  });

  it("say of the Machines which nodes they leave unread, the objects that only they name among them, and which inputs the Cluster and the objects of the tree go without", () => {
    const state = run([FILTER_A, ...load(MACHINES, 1, ["a"], [REFUSED_A])]);

    expect(treeNotices(state, [machines])[0].lines.slice(1)).toEqual([
      `${NOT_READ}, and so do the objects that only they name, since the tree learns their kinds from them.`,
      "Until then, the Cluster and the objects of the tree that count Machines are evaluated without them, which the status model notes: their activities read Unknown where their Machines count, never Idle.",
    ]);
  });

  it("say of the ClusterClasses read in another namespace that the Cluster of the tree is evaluated without its class, never the Clusters of that namespace", () => {
    const state = run([
      { type: "filter-changed", namespaces: ["a", "classes"], selectedAll: false },
      ...load(CLASSES, 1, ["classes"], [REFUSED_B]),
    ]);
    const [notice] = treeNotices(state, [classes]);

    expect(notice.lines.slice(1)).toEqual([
      `${NOT_READ}.`,
      "Until then, the Cluster of the tree is evaluated without its ClusterClass, which the status model notes: the availability gates of its ClusterClass are not read.",
    ]);
    expect(notice.lines.join(" ")).not.toMatch(/the Clusters of those namespaces/);
  });

  it.each([
    "machines",
    "machine-sets",
    "parts",
    "machine-pools",
    "health-checks",
    "cluster-class",
    "infrastructure",
    "nodes",
    "bindings",
  ] as const)("say, for a kind that feeds %s, which nodes it leaves unread", (feeds) => {
    const state = run([FILTER_A, ...load(MACHINES, 1, ["a"], [FAILED])]);
    const [notice] = treeNotices(state, [{ ...machines, feeds }]);

    expect(notice.lines[0].startsWith(NOT_READ)).toBe(true);
  });

  it("say nothing of the Clusters while no tree is shown, which the page says in its place, after a load or a refresh that failed", () => {
    const unread = run([FILTER_A, ...load(CLUSTERS, 1, ["a"], [REFUSED_A])]);
    const refreshed = run([FILTER_A, ...load(CLUSTERS, 1, ["a"]), ...refresh(CLUSTERS, 2, ["a"], [REFUSED_A])]);

    expect(treeNotices(unread, [clusters])).toEqual([]);
    expect(treeNotices(refreshed, [clusters])).toEqual([]);
  });

  it("say over a tree that is shown that the Clusters could not be read again, when and why, and that its Cluster is as it was last read, until they are read again, and nothing of a load of them", () => {
    const read = run([FILTER_A, ...load(CLUSTERS, 1, ["a"])]);
    const failed = run([{ type: "refresh-failed", kind: CLUSTERS, failure: REFUSED_A, at: 5000 }], read);
    const shown = (state: ReadsState) => treeNotices(state, [clusters, machines], undefined, true);

    expect(shown(failed)).toEqual([
      {
        id: "kind:Cluster",
        tone: "warning",
        title: `The Clusters could not be read again, at ${TIME}`,
        messages: [REFUSED_A.message],
        lines: [
          "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
          "The tree shows its Cluster as it was last read.",
        ],
        at: 5000,
      },
    ]);
    expect(shown(run([{ type: "refresh-recovered", kind: CLUSTERS }], failed))).toEqual([]);
    expect(shown(run(load(CLUSTERS, 2, ["a"], [REFUSED_A]), read))).toEqual([]);
  });

  it("are not those of the list, which says nothing more of a kind that the tree alone reads", () => {
    const state = run([FILTER_A, ...load(CONFIGS, 1, ["a"], [REFUSED_A]), ...load(BINDINGS, 2, ["a"], [FAILED])]);
    const [nodes, bound] = listNotices(state, clusters, [configs, bindings], 1).overList;

    expect(nodes.lines).toEqual([
      "Reading them takes get, list and watch on kubeadmconfigs of bootstrap.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
    expect(bound.lines).toEqual([]);
  });
});

describe("a class read in another namespace (SPEC-0005, P6)", () => {
  it("is read for its kind alone in the second namespace of the filter, and no longer once the filter drops it", () => {
    const both: ReadEvent = { type: "filter-changed", namespaces: ["a", "classes"], selectedAll: false };
    const state = run([both, ...load(MACHINES, 1, ["a"]), ...load(CLASSES, 2, ["classes"])]);

    expect(namespaceRead(state, CLASSES, "classes").state).toBe("read");
    expect(namespaceRead(state, MACHINES, "classes").state).toBe("pending");
    expect(namespaceRead(state, MACHINES, "a").state).toBe("read");

    const moved = run(
      [{ type: "filter-changed", namespaces: ["a", "other"], selectedAll: false }, ...load(CLASSES, 3, ["other"])],
      state,
    );

    expect(namespaceRead(moved, CLASSES, "classes").state).toBe("outside");
    expect(namespaceRead(moved, CLASSES, "other").state).toBe("read");
    expect(moved.kinds[CLASSES]?.loaded).toEqual(["other"]);
  });
});

describe("a refresh of the tree (SPEC-0005, P23)", () => {
  const read = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), ...load(MACHINES, 2, ["a", "b"])]);

  it("that fails holds its kind back in the namespaces of its load, as a reload after a 410 that failed, and leaves the first load as it was", () => {
    const failed = run(refresh(MACHINES, 3, ["a"], [REFUSED_A], 9000), read);
    const reads = failed.kinds[MACHINES];

    expect(namespaceRead(failed, MACHINES, "a").state).toBe("held");
    expect(namespaceRead(failed, MACHINES, "b").state).toBe("read");
    expect(reads?.refreshHold).toEqual({ namespaces: ["a"], failures: [REFUSED_A], at: 9000 });
    expect(reads?.last).toBe(read.kinds[MACHINES]?.last);
    expect(reads?.loadHold).toBeUndefined();
    expect(reads?.running).toEqual([]);
    expect(listNotices(failed, clusters, [machines], 2).overList[0]).toMatchObject({
      title: "The Machines could not be read again, at {time}",
      messages: [REFUSED_A.message],
      at: 9000,
    });
  });

  it("of the Clusters that fails is said as one, never Restricted or Failed, which say the first load", () => {
    const failed = run(refresh(CLUSTERS, 3, ["a", "b"], [REFUSED_A, REFUSED_B], 9000), read);

    expect(listOutcome(failed, CLUSTERS)).toEqual({ state: "read" });
    expect(listNotices(failed, clusters, [], 0).inPlaceOfRows).toMatchObject({
      id: "list:refresh",
      title: "The Clusters could not be read again, at {time}",
      at: 9000,
    });
  });

  it("that ends with no failure releases the hold of a load and that of a refresh, and is the last load", () => {
    const held = run(
      [...load(MACHINES, 3, ["a", "b"], [REFUSED_A], { at: 5000 }), ...refresh(MACHINES, 4, ["b"], [FAILED], 6000)],
      read,
    );

    expect(held.kinds[MACHINES]?.loadHold?.namespaces).toEqual(["a", "b"]);
    expect(held.kinds[MACHINES]?.refreshHold?.namespaces).toEqual(["b"]);

    const released = run(refresh(MACHINES, 5, ["a", "b"], [], 7000), held);

    expect(released.kinds[MACHINES]?.loadHold).toBeUndefined();
    expect(released.kinds[MACHINES]?.refreshHold).toBeUndefined();
    expect(released.kinds[MACHINES]?.last?.endedAt).toBe(7000);
    expect(namespaceRead(released, MACHINES, "a").state).toBe("read");
  });

  it("that fails again with the same answer keeps one entry for it, at the time of the last", () => {
    const twice = run(
      [...refresh(MACHINES, 3, ["a"], [REFUSED_A], 9000), ...refresh(MACHINES, 4, ["a"], [REFUSED_A], 9500)],
      read,
    );
    const other = run(refresh(MACHINES, 5, ["a"], [FAILED], 9800), twice);

    expect(twice.kinds[MACHINES]?.refreshHold).toEqual({ namespaces: ["a"], failures: [REFUSED_A], at: 9500 });
    expect(listNotices(twice, clusters, [machines], 2).overList[0]).toMatchObject({
      messages: [REFUSED_A.message],
      at: 9500,
    });
    // Another answer is one entry more.
    expect(other.kinds[MACHINES]?.refreshHold?.failures).toEqual([REFUSED_A, FAILED]);
  });

  it("that a store starts after a 410, and that fails again with the same answer, keeps one entry for it, at the time of the last", () => {
    const failed: ReadEvent = { type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 9000 };
    const again = run([failed, { ...failed, at: 9500 }], read);

    expect(again.kinds[MACHINES]?.refreshHold).toEqual({ namespaces: ["a", "b"], failures: [FAILED], at: 9500 });
  });

  it("marks the loads that it starts, and no other", () => {
    const running = run([{ type: "load-started", kind: MACHINES, id: 3, namespaces: ["a"], refresh: true }], read);
    const first = run([{ type: "load-started", kind: CLUSTERS, id: 4, namespaces: ["a"] }], read);

    expect(running.kinds[MACHINES]?.running.map((entry) => entry.refresh)).toEqual([true]);
    expect(first.kinds[CLUSTERS]?.running.map((entry) => entry.refresh)).toEqual([false]);
  });
});

describe("the first loads of a view (SPEC-0005, P13)", () => {
  it("have ended once every kind has ended one, loaded or failed, and not while one runs or has not started", () => {
    const started: ReadEvent = { type: "load-started", kind: MACHINES, id: 2, namespaces: ["a"] };
    const clustersRead = run([FILTER_AB, ...load(CLUSTERS, 1, ["a"])]);
    const machinesRunning = run([started], clustersRead);
    const machinesFailed = run(
      [
        { type: "load-failed", kind: MACHINES, id: 2, failure: FAILED },
        { type: "load-ended", kind: MACHINES, id: 2, overWholeCluster: false, followed: true, at: 2 },
      ],
      machinesRunning,
    );

    expect(firstLoadsEnded(clustersRead, [CLUSTERS])).toBe(true);
    expect(firstLoadsEnded(clustersRead, [CLUSTERS, MACHINES])).toBe(false);
    expect(firstLoadsEnded(machinesRunning, [CLUSTERS, MACHINES])).toBe(false);
    expect(firstLoadsEnded(machinesFailed, [CLUSTERS, MACHINES])).toBe(true);
    expect(firstLoadsEnded(run([started], machinesFailed), [CLUSTERS, MACHINES])).toBe(true);
  });
});

describe("the TenantControlPlanes of Kamaji, which feed `tenant` (SPEC-0028, P13, P16)", () => {
  // The page of the control planes, whose rows the KamajiControlPlanes are (SPEC-0011, P14).
  it("the notice of the list of the control planes says it of the KamajiControlPlanes themselves", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), ...load(TENANTS, 2, ["a", "b"], [REFUSED_A])]);
    const { overList } = listNoticesOfSources(
      state,
      { kind: "control plane", noun: "control planes" },
      [{ ...clusters, key: CLUSTERS }],
      [tenants],
      1,
    );

    expect(overList.find(({ id }) => id === "kind:TenantControlPlane")?.lines.at(-1)).toBe(
      "Until they can be read, the details of a KamajiControlPlane of those namespaces show its tenant as text, with the reason.",
    );
  });

  const TENANTS = "/apis/kamaji.clastix.io/v1alpha1/tenantcontrolplanes";
  const tenants: KindDescriptor & { key: string } = {
    key: TENANTS,
    kind: "TenantControlPlane",
    noun: "TenantControlPlanes",
    resource: "tenantcontrolplanes",
    group: "kamaji.clastix.io",
    feeds: "tenant",
  };

  it("the notice of the list says that the details show the tenant as text, with the reason, and the permission", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), ...load(TENANTS, 2, ["a", "b"], [REFUSED_A])]);
    const [notice] = listNotices(state, clusters, [tenants], 1).overList;

    expect(notice).toMatchObject({
      id: "kind:TenantControlPlane",
      tone: "warning",
      title: "The TenantControlPlanes could not all be read",
      messages: [REFUSED_A.message],
    });
    expect(notice.lines).toEqual([
      "Reading them takes get, list and watch on tenantcontrolplanes of kamaji.clastix.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the details of the Clusters of those namespaces whose control plane is a KamajiControlPlane show its tenant as text, with the reason.",
    ]);
    // No Cluster is evaluated without them: the status model takes no tenant.
    expect(notice.lines.join(" ")).not.toMatch(/status model|Unknown|Idle/);
  });

  it("the notice of the tree says that the details of the node of the control plane show the tenant as text, and names no node", () => {
    const state = run([
      { type: "filter-changed", namespaces: ["a"], selectedAll: false },
      ...load(TENANTS, 1, ["a"], [REFUSED_A]),
    ]);
    const [notice] = treeNotices(state, [tenants]);

    expect(notice.title).toBe("The TenantControlPlanes could not all be read");
    expect(notice.lines).toEqual([
      "Reading them takes get, list and watch on tenantcontrolplanes of kamaji.clastix.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the details of the node of the control plane show its tenant as text, with the reason.",
    ]);
    expect(notice.lines.join(" ")).not.toMatch(/nodes in the tree|read as not read|status model/);
  });

  it("the notice of the tree after a refresh that failed on them names no node either", () => {
    const state = run([
      { type: "filter-changed", namespaces: ["a"], selectedAll: false },
      ...load(TENANTS, 1, ["a"]),
      { type: "refresh-failed", kind: TENANTS, failure: FAILED, at: 5 },
    ]);
    const [notice] = treeNotices(state, [tenants]);

    expect(notice.title).toBe(`The TenantControlPlanes could not be read again, at ${TIME}`);
    expect(notice.lines).toEqual([
      "Until they can be read, the details of the node of the control plane show its tenant as text, with the reason.",
    ]);
  });

  it("a refusal of the TenantControlPlanes in one namespace holds them back there alone", () => {
    const state = run([FILTER_AB, ...load(TENANTS, 1, ["b"]), ...load(TENANTS, 2, ["a"], [REFUSED_A])]);

    expect(namespaceRead(state, TENANTS, "a").state).toBe("held");
    expect(namespaceRead(state, TENANTS, "b").state).toBe("read");
  });
});

// The cases of SPEC-0017, "Tests", "Unit", `read-state.test.ts` (P12): the notices of the events over a tree.
describe("the events of a tree, which feed `events` (SPEC-0017, P12)", () => {
  const EVENTS = "/api/v1/events?fieldSelector=type=Warning";
  const FILTER: ReadEvent = { type: "filter-changed", namespaces: ["a"], selectedAll: false };
  const events: KindDescriptor & { key: string } = {
    key: EVENTS,
    kind: "Event",
    noun: "events",
    resource: "events",
    group: "",
    feeds: "events",
  };
  const refused: ReadFailure = { refused: true, message: 'events is forbidden: User "reader" cannot list' };
  const watchRefused: ReadFailure = { refused: true, message: 'events is forbidden: User "reader" cannot watch' };
  const PERMISSION =
    "Reading them takes list and watch on events of the core group, in that namespace or over the whole cluster.";
  const HELD_BACK =
    "Until they can be read, the column Events reads Not read. The health, the activity and the counts of the tree do not rest on events.";

  it("say of a refused list that they could not all be read, with the message, the permission and what the column reads, once", () => {
    const state = run([FILTER, ...load(EVENTS, 1, ["a"], [refused])]);

    expect(EVENTS_PERMISSION).toBe(PERMISSION);
    expect(treeNotices(state, [events])).toEqual([
      {
        id: "kind:Event",
        tone: "warning",
        title: "The events could not all be read",
        messages: [refused.message],
        lines: [PERMISSION, HELD_BACK],
        at: undefined,
      },
    ]);
  });

  it("say of a list that failed no permission", () => {
    const [notice] = treeNotices(run([FILTER, ...load(EVENTS, 1, ["a"], [FAILED])]), [events]);

    expect(notice).toMatchObject({ title: "The events could not all be read", messages: [FAILED.message] });
    expect(notice.lines).toEqual([HELD_BACK]);
  });

  it("say of a refresh that failed when it did", () => {
    const state = run([FILTER, ...load(EVENTS, 1, ["a"]), ...refresh(EVENTS, 2, ["a"], [refused], 5000)]);

    expect(treeNotices(state, [events])).toEqual([
      {
        id: "kind:Event",
        tone: "warning",
        title: `The events could not be read again, at ${TIME}`,
        messages: [refused.message],
        lines: [PERMISSION, HELD_BACK],
        at: 5000,
      },
    ]);
  });

  it("say both, with each answer, when their first list failed and a refresh failed again", () => {
    const state = run([FILTER, ...load(EVENTS, 1, ["a"], [FAILED]), ...refresh(EVENTS, 2, ["a"], [refused], 5000)]);

    expect(treeNotices(state, [events])).toEqual([
      expect.objectContaining({
        title: `The events could not all be read, and could not be read again at ${TIME}`,
        messages: [FAILED.message, refused.message],
        lines: [PERMISSION, HELD_BACK],
        at: 5000,
      }),
    ]);
  });

  it("say that they are not followed when their watch is refused, at the time of their list, with the message, the permission and the refresh", () => {
    const state = run([FILTER, ...load(EVENTS, 1, ["a"], [], { at: 3000 })]);

    expect(treeNotices(state, [events], undefined, true, watchRefused)).toEqual([
      {
        id: "events:not-followed",
        tone: "info",
        title: `The events were read once, at ${TIME}, and are not followed`,
        messages: [watchRefused.message],
        lines: [PERMISSION, "Refresh the tree to read them again."],
        at: 3000,
      },
    ]);
    expect(treeNotices(state, [events], undefined, true)).toEqual([]);
  });

  it("say one thing of events held back whose watch is refused too, and nothing before a list of them has ended", () => {
    const read = run([FILTER, ...load(EVENTS, 1, ["a"])]);
    const held = run(refresh(EVENTS, 2, ["a"], [refused]), read);
    const running = run([FILTER, { type: "load-started", kind: EVENTS, id: 1, namespaces: ["a"] }]);

    expect(treeNotices(held, [events], undefined, true, watchRefused).map((notice) => notice.id)).toEqual([
      "kind:Event",
    ]);
    expect(treeNotices(running, [events], undefined, true, watchRefused)).toEqual([]);
  });

  it("leave the notices of the other kinds as they are, whatever they say of theirs", () => {
    const state = run([
      FILTER,
      ...load(MACHINES, 1, ["a"], [REFUSED_A]),
      ...load(CONFIGS, 2, ["a"]),
      ...load(EVENTS, 3, ["a"]),
    ]);

    // The KubeadmConfigs were read, and have no notice: the refusal is of the events alone.
    expect(treeNotices(state, [machines, configs, events], undefined, true, watchRefused)).toEqual([
      ...treeNotices(state, [machines]),
      expect.objectContaining({ id: "events:not-followed" }),
    ]);
  });

  it("stand beside the notice of the controllers of the providers that are not followed either, each said once (SPEC-0006, P20)", () => {
    const once = providersOf(source("deployments", [], { notFollowed: true, readAt: 5_000 }));
    const idsOf = (state: ReadsState) =>
      treeNotices(state, [machines, events], once, true, watchRefused).map((notice) => notice.id);
    const read = run([FILTER, ...load(MACHINES, 1, ["a"], [REFUSED_A]), ...load(EVENTS, 2, ["a"])]);

    expect(idsOf(read)).toEqual(["kind:Machine", "events:not-followed", "providers:not-followed"]);
    expect(idsOf(run(refresh(EVENTS, 3, ["a"], [refused]), read))).toEqual([
      "kind:Machine",
      "kind:Event",
      "providers:not-followed",
    ]);
  });

  it("name no group with no name, no node of the tree and no input of the model", () => {
    const state = run([FILTER, ...load(EVENTS, 1, ["a"], [refused])]);
    const text = treeNotices(state, [events])
      .flatMap((notice) => [notice.title, ...notice.lines])
      .join(" ");

    expect(text).not.toMatch(/ of \.|\bof ,|nodes in the tree|status model/);
    expect(text).toContain(TREE_EVENTS_NOTICE.heldBack);
  });

  it("are in no list, whose notices would say of them the permission alone", () => {
    const state = run([FILTER, ...load(CLUSTERS, 1, ["a"]), ...load(EVENTS, 2, ["a"], [refused])]);

    expect(listNotices(state, clusters, [events], 1).overList.map((notice) => notice.lines)).toEqual([[PERMISSION]]);
  });
});

// The cases of SPEC-0006, "Tests", "Unit", `read-state.test.ts` (P3, P15, P20): the value `deployments` of `KindFeeds`;
// no notice over the list or the tree for a source of the read of the providers that was refused or that failed, the
// kinds of the operator included, and none for one read namespace by namespace; while a source of that read is not
// followed, the notice of SPEC-0004, P34 for the controllers among those of the list and of the tree, with the time of
// the read, in one notice with that of the list where the list is not followed either.
describe("the read of the providers in the notices of a list and of a tree (SPEC-0006, P20)", () => {
  const read = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"])]);
  const notFollowedList = run([
    { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
    ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: false, at: 2_000 }),
  ]);

  it("gives no notice over a list or a tree for a source refused or failed, a kind of the operator among them", () => {
    const refused = providersOf(
      source("deployments", [], { state: "held", failures: [REFUSAL] }),
      source("CoreProvider", [], { state: "held", failures: [FAILED] }),
    );

    expect(listNotices(read, clusters, [], 2, refused).overList).toEqual([]);
    expect(treeNotices(read, [clusters], refused)).toEqual([]);
  });

  it("gives none for a source read namespace by namespace, after a refusal over the whole cluster or not", () => {
    const partial = providersOf(
      source("deployments", [], { cover: { over: "namespaces", namespaces: ["capi-system"], after: [REFUSAL] } }),
    );

    expect(listNotices(read, clusters, [], 2, partial).overList).toEqual([]);
    expect(treeNotices(read, [clusters], partial)).toEqual([]);
  });

  it("gives the notice of a read that is not followed, with its time, over a list and a tree", () => {
    const once = providersOf(source("deployments", [], { notFollowed: true, readAt: 5_000 }));
    const [notice] = listNotices(read, clusters, [], 2, once).overList;

    expect(notice).toMatchObject({
      id: "providers:not-followed",
      tone: "info",
      title: `The controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`,
      at: 5_000,
    });
    expect(treeNotices(read, [clusters], once)).toEqual([notice]);
  });

  it("gives the notice at the earliest time of the sources not followed, a kind of the operator alone among them, and at the earlier of the two times in one notice with the list", () => {
    const two = providersOf(
      source("deployments", [], { notFollowed: true, readAt: 5_000 }),
      source("CoreProvider", [], { notFollowed: true, readAt: 3_000 }),
    );
    const operatorAlone = providersOf(
      source("deployments", []),
      source("CoreProvider", [], { notFollowed: true, readAt: 4_000 }),
    );
    const earlier = providersOf(source("deployments", [], { notFollowed: true, readAt: 1_500 }));
    const notice = (at: number) => [expect.objectContaining({ id: "providers:not-followed", at })];

    expect(listNotices(read, clusters, [], 2, two).overList).toEqual(notice(3_000));
    expect(treeNotices(read, [clusters], two)).toEqual(notice(3_000));
    expect(listNotices(read, clusters, [], 2, operatorAlone).overList).toEqual(notice(4_000));
    expect(treeNotices(read, [clusters], operatorAlone)).toEqual(notice(4_000));
    // The list was read at 2_000, the controllers before it.
    expect(listNotices(notFollowedList, clusters, [], 2, earlier).overList).toEqual([
      expect.objectContaining({ id: "list:not-followed", at: 1_500 }),
    ]);
  });

  it("gives one notice with that of the list where the list is not followed either", () => {
    const once = providersOf(source("deployments", [], { notFollowed: true, readAt: 5_000 }));
    const { overList } = listNotices(notFollowedList, clusters, [], 2, once);

    expect(overList.map((notice) => notice.id)).toEqual(["list:not-followed"]);
    expect(overList[0].title).toBe(
      `This list and the controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`,
    );
    expect(overList[0].at).toBe(2_000);
    expect(listNotices(notFollowedList, clusters, [], 2).overList[0].title).toBe(
      `This list was read once, at ${TIME}, over the whole cluster, and is not followed`,
    );
  });

  // SPEC-0006, P3: the share of the read in the watches that the browser holds open.
  it("gives the notice of a read past its share without the words of the whole cluster, with why, and with what to select where it follows the filter", () => {
    const some = (after: ReadFailure[], namespaces = MANY) =>
      source("deployments", [], { cover: { over: "namespaces", namespaces, after }, notFollowed: true, readAt: 5_000 });
    const marks =
      "The marks Controller not available come from that read: a change reaches them when a view of this cluster opens again.";
    const marksOfFilter =
      "The marks Controller not available come from that read: a change reaches them when the namespace filter changes or a view of this cluster opens again.";
    const why = (kinds: string, more: string) =>
      `Freelens watches each kind of the providers in each namespace that it reads, within 25 watches: ${kinds} in 26 namespaces ${more} more.`;
    const [refused] = listNotices(read, clusters, [], 2, providersOf(some([REFUSAL]))).overList;

    expect(refused).toEqual({
      id: "providers:not-followed",
      tone: "info",
      title: `The controllers of the providers were read once, at ${TIME}, and are not followed`,
      messages: [],
      lines: [marksOfFilter, why("1 kind", "takes"), "Select fewer namespaces to have them followed."],
      at: 5_000,
    });
    expect(treeNotices(read, [clusters], providersOf(some([REFUSAL])))).toEqual([refused]);
    // The accessible namespaces, which the filter does not change.
    expect(listNotices(read, clusters, [], 2, providersOf(some([]))).overList[0].lines).toEqual([
      marks,
      why("1 kind", "takes"),
    ]);
    // Beside a kind of the operator read over the whole cluster and not followed, which has a reason of its own.
    expect(
      listNotices(
        read,
        clusters,
        [],
        2,
        providersOf(some([REFUSAL]), source("CoreProvider", [], { notFollowed: true, readAt: 4_000 })),
      ).overList,
    ).toEqual([
      expect.objectContaining({
        title: `The controllers of the providers were read once, at ${TIME}, and are not followed`,
        lines: [
          marks,
          "Freelens follows a read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
          why("2 kinds", "take"),
          "Select fewer namespaces to have them followed.",
        ],
        at: 4_000,
      }),
    ]);
  });

  it("gives the notice of a read past its share beside that of a list read once over the whole cluster", () => {
    const some = providersOf(
      source("deployments", [], {
        cover: { over: "namespaces", namespaces: MANY, after: [] },
        notFollowed: true,
        readAt: 1_000,
      }),
    );

    expect(
      listNotices(notFollowedList, clusters, [], 2, some).overList.map(({ id, title, at }) => [id, title, at]),
    ).toEqual([
      ["list:not-followed", `This list was read once, at ${TIME}, over the whole cluster, and is not followed`, 2_000],
      [
        "providers:not-followed",
        `The controllers of the providers were read once, at ${TIME}, and are not followed`,
        1_000,
      ],
    ]);
  });
});

describe("the notices of the page of the Machines (SPEC-0008, The states that are not the happy one)", () => {
  const machineRows: KindDescriptor & { key: string } = { ...machines, feeds: "rows" };
  const clustersOfMachines: KindDescriptor & { key: string } = { ...clusters, feeds: "clusters" };

  it("say Restricted, Failed and Partial with the noun Machines and the permission on machines of cluster.x-k8s.io", () => {
    const restricted = listNotices(
      run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      machineRows,
      [],
      0,
    );

    expect(restricted.inPlaceOfRows?.title).toBe(
      "You may not list the Machines of the namespaces that the filter selects",
    );
    expect(restricted.inPlaceOfRows?.lines).toEqual([
      "Listing them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Select in the namespace filter the namespaces whose Machines you may read.",
    ]);

    const failed = listNotices(
      run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [REFUSED_A, FAILED])]),
      machineRows,
      [],
      0,
    );

    expect(failed.inPlaceOfRows?.title).toBe("The Machines could not be read");

    const partial = listNotices(run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [FAILED])]), machineRows, [], 0);

    expect(partial.inPlaceOfRows?.title).toBe("The Machines could not all be read");
    expect(partial.inPlaceOfRows?.lines).toContain("The namespaces that could be read hold no Machine.");
  });

  it("say of the Clusters held back what the model of the Machines leaves out, and that the Cluster column is text", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A]), ...load(MACHINES, 2, ["a", "b"])]);
    const notices = listNotices(state, machineRows, [clustersOfMachines], 2);

    expect(notices.overList).toHaveLength(1);
    expect(notices.overList[0].title).toBe("The Clusters could not all be read");
    expect(notices.overList[0].lines).toEqual([
      "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the Machines of those namespaces are evaluated without them, which the status model notes: their pause, the first provisioning of their Cluster and its probe of the workload cluster are not read, and the Cluster column is text.",
    ]);
  });

  it("say nothing more of the objects of P8 held back, and keep the words of the page of the Clusters unchanged", () => {
    const objects: KindDescriptor & { key: string } = {
      key: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachines",
      kind: "DevMachine",
      noun: "DevMachine objects",
      resource: "devmachines",
      group: "infrastructure.cluster.x-k8s.io",
      feeds: "machine-objects",
    };
    const state = run([FILTER_AB, ...load(objects.key, 1, ["a", "b"], [REFUSED_A]), ...load(MACHINES, 2, ["a", "b"])]);
    const notices = listNotices(state, machineRows, [objects], 2);

    expect(notices.overList[0].title).toBe("The DevMachine objects could not all be read");
    expect(notices.overList[0].lines).toHaveLength(1);

    const ofClusters = listNotices(
      run([FILTER_AB, ...load(MACHINES, 1, ["a", "b"], [REFUSED_A])]),
      clusters,
      [machines],
      0,
    );

    expect(ofClusters.overList[0].lines[1]).toBe(
      "Until they can be read, the Clusters of those namespaces are evaluated without them, which the status model notes: their activities read Unknown where their Machines count, never Idle.",
    );
  });

  // The owner kinds and the control planes join the dependent stores of the page with the sections that read them
  // (SPEC-0008, "What the view reads", "The details", 3, 6, 7): the notice of one held back says those sections, and
  // never what the model of a Cluster leaves out, which the same kinds feed on the page of the Clusters.
  it("say of an owner kind held back the section Place, and of a control plane Place, the certificates and Deletion", () => {
    const machineSets: KindDescriptor & { key: string } = {
      key: "/apis/cluster.x-k8s.io/v1beta2/machinesets",
      kind: "MachineSet",
      noun: "MachineSets",
      resource: "machinesets",
      group: "cluster.x-k8s.io",
      feeds: "machine-owners",
    };
    const controlPlanes: KindDescriptor & { key: string } = {
      key: "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes",
      kind: "KubeadmControlPlane",
      noun: "KubeadmControlPlane objects",
      resource: "kubeadmcontrolplanes",
      group: "controlplane.cluster.x-k8s.io",
      feeds: "machine-control-planes",
    };
    const state = run([
      FILTER_AB,
      ...load(machineSets.key, 1, ["a", "b"], [REFUSED_A]),
      ...load(controlPlanes.key, 2, ["a", "b"], [REFUSED_A]),
      ...load(MACHINES, 3, ["a", "b"]),
    ]);
    const notices = listNotices(state, machineRows, [machineSets, controlPlanes], 2);

    expect(notices.overList.map((notice) => notice.title)).toEqual([
      "The MachineSets could not all be read",
      "The KubeadmControlPlane objects could not all be read",
    ]);
    expect(notices.overList[0].lines).toEqual([
      "Reading them takes get, list and watch on machinesets of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the details of the Machines of those namespaces show an owner of this kind as not read, in the section Place.",
    ]);
    expect(notices.overList[1].lines).toEqual([
      "Reading them takes get, list and watch on kubeadmcontrolplanes of controlplane.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the details of the Machines of those namespaces show a control plane that owns them as not read, in the section Place, give the time left of their certificates no tone before its date, and cannot tell, in the section Deletion, whether their control plane is deleting or externally managed.",
    ]);
    // The rows are counted: a kind of the details held back takes no row.
    expect(notices.notCounted).toBe(false);
    expect(notices.inPlaceOfRows).toBeUndefined();
  });

  it("say of the MachineDeployments held back nothing more than the permission: no section of a Machine reads one", () => {
    // No Machine is owned by a MachineDeployment, so the notice names no section that would show one as not read.
    const machineDeployments: KindDescriptor & { key: string } = {
      key: "/apis/cluster.x-k8s.io/v1beta2/machinedeployments",
      kind: "MachineDeployment",
      noun: "MachineDeployments",
      resource: "machinedeployments",
      group: "cluster.x-k8s.io",
      feeds: "machine-no-section",
    };
    const state = run([
      FILTER_AB,
      ...load(machineDeployments.key, 1, ["a", "b"], [REFUSED_A]),
      ...load(MACHINES, 2, ["a", "b"]),
    ]);
    const notices = listNotices(state, machineRows, [machineDeployments], 2);

    expect(notices.overList.map((notice) => notice.title)).toEqual(["The MachineDeployments could not all be read"]);
    expect(notices.overList[0].lines).toEqual([
      "Reading them takes get, list and watch on machinedeployments of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
  });
});

describe("the notices of the page of the MachinePools (SPEC-0010, The states that are not the happy one, Restricted)", () => {
  const POOLS = "/apis/cluster.x-k8s.io/v1beta2/machinepools";
  const poolRows: KindDescriptor & { key: string } = {
    key: POOLS,
    kind: "MachinePool",
    noun: "MachinePools",
    resource: "machinepools",
    group: "cluster.x-k8s.io",
    feeds: "rows",
  };

  it("say Restricted with the noun MachinePools and the permission on machinepools of cluster.x-k8s.io", () => {
    const restricted = listNotices(
      run([FILTER_AB, ...load(POOLS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      poolRows,
      [],
      0,
    );

    expect(restricted.inPlaceOfRows?.title).toBe(
      "You may not list the MachinePools of the namespaces that the filter selects",
    );
    expect(restricted.inPlaceOfRows?.lines).toEqual([
      "Listing them takes get, list and watch on machinepools of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Select in the namespace filter the namespaces whose MachinePools you may read.",
    ]);
  });

  it("say of the Clusters, of the Machines and of the infrastructure pools held back what the rows of the pools leave out, each with its permission", () => {
    const poolClusters: KindDescriptor & { key: string } = { ...clusters, feeds: "pool-clusters" };
    const poolMachines: KindDescriptor & { key: string } = { ...machines, feeds: "pool-machines" };
    const infrastructure: KindDescriptor & { key: string } = {
      key: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinepools",
      kind: "DevMachinePool",
      noun: "DevMachinePool objects",
      resource: "devmachinepools",
      group: "infrastructure.cluster.x-k8s.io",
      feeds: "pool-objects",
    };
    const state = run([
      FILTER_AB,
      ...load(poolClusters.key, 1, ["a", "b"], [REFUSED_A]),
      ...load(poolMachines.key, 2, ["a", "b"], [REFUSED_A]),
      ...load(infrastructure.key, 3, ["a", "b"], [REFUSED_A]),
      ...load(POOLS, 4, ["a", "b"]),
    ]);
    const notices = listNotices(state, poolRows, [poolClusters, poolMachines, infrastructure], 2);

    expect(notices.overList.map((notice) => notice.title)).toEqual([
      "The Clusters could not all be read",
      "The Machines could not all be read",
      "The DevMachinePool objects could not all be read",
    ]);
    expect(notices.overList[0].lines).toEqual([
      "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the MachinePools of those namespaces are evaluated without them, which the status model notes: their pause is not read, the Cluster column is text, and who sets their replicas reads Not read where it needs the topology.",
    ]);
    expect(notices.overList[1].lines).toEqual([
      "Reading them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the MachinePools of those namespaces are evaluated without them, which the status model notes: their Condition and their Activity read Unknown, with the note that their Machines were not read.",
    ]);
    expect(notices.overList[2].lines).toEqual([
      "Reading them takes get, list and watch on devmachinepools of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the counters of the MachinePools of those namespaces whose infrastructure pool is of this kind read in replicas, with Not read in their tooltip.",
    ]);
    // The rows are counted: a kind of the context held back takes no row.
    expect(notices.notCounted).toBe(false);
    expect(notices.inPlaceOfRows).toBeUndefined();
  });

  it("say of the bootstrap configs of a provider held back, in one namespace or in several, what the details of the pools show, and nothing of the model (SPEC-0010, P11)", () => {
    const configs: KindDescriptor & { key: string } = {
      key: "/apis/bootstrap.example.io/v1beta2/exampleconfigs",
      kind: "ExampleConfig",
      noun: "ExampleConfig objects",
      resource: "exampleconfigs",
      group: "bootstrap.example.io",
      feeds: "pool-configs",
    };
    const lines = [
      "Reading them takes get, list and watch on exampleconfigs of bootstrap.example.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the details of the MachinePools of those namespaces show a bootstrap config of this kind as text, with the reason.",
    ];

    for (const failures of [[REFUSED_A], [REFUSED_A, REFUSED_B]]) {
      const state = run([FILTER_AB, ...load(configs.key, 1, ["a", "b"], failures), ...load(POOLS, 2, ["a", "b"])]);
      const notices = listNotices(state, poolRows, [configs], 2);

      expect(notices.overList).toHaveLength(1);
      expect(notices.overList[0].title).toBe("The ExampleConfig objects could not all be read");
      expect(notices.overList[0].messages).toEqual(failures.map((failure) => failure.message));
      expect(notices.overList[0].lines).toEqual(lines);
      // No row takes one: the rows are counted, and stand in their place.
      expect(notices.notCounted).toBe(false);
      expect(notices.inPlaceOfRows).toBeUndefined();
    }
  });
});

describe("the notices of the page of the MachineDeployments (SPEC-0009, The states that are not the happy one, Restricted)", () => {
  const DEPLOYMENTS = "/apis/cluster.x-k8s.io/v1beta2/machinedeployments";
  const deploymentRows: KindDescriptor & { key: string } = {
    key: DEPLOYMENTS,
    kind: "MachineDeployment",
    noun: "MachineDeployments",
    resource: "machinedeployments",
    group: "cluster.x-k8s.io",
    feeds: "rows",
  };

  it("say Restricted with the noun MachineDeployments and the permission on machinedeployments of cluster.x-k8s.io", () => {
    const restricted = listNotices(
      run([FILTER_AB, ...load(DEPLOYMENTS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      deploymentRows,
      [],
      0,
    );

    expect(restricted.inPlaceOfRows?.title).toBe(
      "You may not list the MachineDeployments of the namespaces that the filter selects",
    );
    expect(restricted.inPlaceOfRows?.lines[0]).toBe(
      "Listing them takes get, list and watch on machinedeployments of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    );
  });

  it("say of the Clusters, of the MachineSets and of the Machines held back what the rows leave out, and of a template of a provider the permission alone", () => {
    const context: (KindDescriptor & { key: string })[] = [
      { ...clusters, feeds: "deployment-clusters" },
      {
        key: "/apis/cluster.x-k8s.io/v1beta2/machinesets",
        kind: "MachineSet",
        noun: "MachineSets",
        resource: "machinesets",
        group: "cluster.x-k8s.io",
        feeds: "deployment-sets",
      },
      machines,
      {
        key: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinetemplates",
        kind: "DevMachineTemplate",
        noun: "DevMachineTemplate objects",
        resource: "devmachinetemplates",
        group: "infrastructure.cluster.x-k8s.io",
        feeds: "deployment-templates",
      },
    ];
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(DEPLOYMENTS, 9, ["a", "b"]),
    ]);
    const notices = listNotices(state, deploymentRows, context, 2);
    const evaluated =
      "Until they can be read, the MachineDeployments of those namespaces are evaluated without them, which the status model notes:";

    expect(notices.overList.map((notice) => notice.title)).toEqual([
      "The Clusters could not all be read",
      "The MachineSets could not all be read",
      "The Machines could not all be read",
      "The DevMachineTemplate objects could not all be read",
    ]);
    expect(notices.overList[0].lines).toEqual([
      "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      `${evaluated} their pause is not read, the Cluster column is text, and who sets their replicas reads Not read where it needs the topology.`,
    ]);
    expect(notices.overList[1].lines).toEqual([
      "Reading them takes get, list and watch on machinesets of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      `${evaluated} their activities read Unknown where their Machines count, never Idle, since their Machines are found through their MachineSets.`,
    ]);
    // The Machines feed the model of a MachineDeployment as they feed that of a Cluster, in the same words.
    expect(notices.overList[2].lines[1]).toMatch(
      /^Until they can be read, the MachineDeployments of those namespaces /,
    );
    expect(notices.overList[3].lines).toEqual([
      "Reading them takes get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
    expect(notices.notCounted).toBe(false);
    expect(notices.inPlaceOfRows).toBeUndefined();
  });
});

// The list of the control planes, whose rows come from several kinds: the Clusters, which name the control planes of
// the other providers, the KubeadmControlPlanes, and each kind of another provider that a Cluster names (SPEC-0011, P1).

const KUBEADM = "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes";
const KAMAJI = "/apis/controlplane.cluster.x-k8s.io/v1alpha2/kamajicontrolplanes";

const clusterSource: RowSource = { ...clusters, feeds: "control-plane-clusters" };
const kubeadmSource: RowSource = {
  key: KUBEADM,
  kind: "KubeadmControlPlane",
  noun: "KubeadmControlPlanes",
  resource: "kubeadmcontrolplanes",
  group: "controlplane.cluster.x-k8s.io",
  feeds: "kubeadm-control-planes",
};
const kamajiSource: RowSource = {
  key: KAMAJI,
  kind: "KamajiControlPlane",
  noun: "KamajiControlPlane objects",
  resource: "kamajicontrolplanes",
  group: "controlplane.cluster.x-k8s.io",
  feeds: "provider-control-planes",
};
const controlPlaneSources: readonly RowSource[] = [clusterSource, kubeadmSource, kamajiSource];
const controlPlaneRows = { kind: "control plane", noun: "control planes" };

describe("the notices of a list whose rows come from several kinds (SPEC-0011, P1, The states that are not the happy one)", () => {
  const CLUSTERS_LINE =
    "Until they can be read, the page cannot find the control planes of other providers, which only a Cluster names, in the namespaces that could not be read, and the Cluster of a control plane is the text of its label.";
  const LEFT_OUT = "The list holds none of those that could not be read.";
  const HOLD_NONE = "The namespaces that could be read hold no control plane.";

  const listing = (resource: string) =>
    `Listing them takes get, list and watch on ${resource}, in those namespaces or over the whole cluster.`;
  const noticesOf = (state: ReadsState, count: number, sources = controlPlaneSources) =>
    listNoticesOfSources(state, controlPlaneRows, sources, [], count);

  it("say nothing of kinds that were read, or whose first loads still run", () => {
    const read = run([
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"]),
      ...load(KUBEADM, 2, ["a", "b"]),
      ...load(KAMAJI, 3, ["a", "b"]),
    ]);

    for (const state of [read, run([FILTER_AB])]) {
      for (const count of [0, 2]) {
        expect(noticesOf(state, count)).toEqual({ inPlaceOfRows: undefined, overList: [], notCounted: false });
      }
    }
  });

  it("say each kind that could not be read over the list with a row, in the order of the kinds, each with its own id, its answers, its permission and what the list goes without", () => {
    const state = run([
      FILTER_AB,
      ...load(KAMAJI, 1, ["a", "b"], [FAILED, FAILED]),
      ...load(KUBEADM, 2, ["a", "b"], [REFUSED_A]),
      ...load(CLUSTERS, 3, ["a", "b"], [REFUSED_A, REFUSED_B]),
    ]);
    const notices = noticesOf(state, 1);

    expect(notices.inPlaceOfRows).toBeUndefined();
    expect(notices.notCounted).toBe(false);
    expect(notices.overList).toEqual([
      {
        id: "list:restricted:cluster.x-k8s.io/Cluster",
        tone: "warning",
        title: "You may not list the Clusters of the namespaces that the filter selects",
        messages: [REFUSED_A.message, REFUSED_B.message],
        lines: [
          listing("clusters of cluster.x-k8s.io"),
          "Select in the namespace filter the namespaces whose Clusters you may read.",
          CLUSTERS_LINE,
        ],
        at: undefined,
      },
      {
        id: "list:partial:controlplane.cluster.x-k8s.io/KubeadmControlPlane",
        tone: "warning",
        title: "The KubeadmControlPlanes could not all be read",
        messages: [REFUSED_A.message],
        lines: [listing("kubeadmcontrolplanes of controlplane.cluster.x-k8s.io"), LEFT_OUT],
        at: undefined,
      },
      {
        id: "list:failed:controlplane.cluster.x-k8s.io/KamajiControlPlane",
        tone: "warning",
        title: "The KamajiControlPlane objects could not be read",
        messages: [FAILED.message, FAILED.message],
        lines: [LEFT_OUT],
        at: undefined,
      },
    ]);
  });

  it("put the first kind that could not be read in the place of the rows with none listed, and the others over the list, which is then not counted", () => {
    const refused = [REFUSED_A, REFUSED_B];
    const one = noticesOf(
      run([
        FILTER_AB,
        ...load(CLUSTERS, 1, ["a", "b"]),
        ...load(KUBEADM, 2, ["a", "b"], refused),
        ...load(KAMAJI, 3, ["a", "b"]),
      ]),
      0,
    );
    const two = noticesOf(
      run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], refused), ...load(KUBEADM, 2, ["a", "b"], refused)]),
      0,
    );

    expect(one.inPlaceOfRows).toMatchObject({
      title: "You may not list the KubeadmControlPlanes of the namespaces that the filter selects",
      lines: [
        listing("kubeadmcontrolplanes of controlplane.cluster.x-k8s.io"),
        "Select in the namespace filter the namespaces whose KubeadmControlPlanes you may read.",
        LEFT_OUT,
      ],
    });
    expect(one.overList).toEqual([]);
    expect(one.notCounted).toBe(true);
    expect(two.inPlaceOfRows?.id).toBe("list:restricted:cluster.x-k8s.io/Cluster");
    expect(two.overList.map((notice) => notice.id)).toEqual([
      "list:restricted:controlplane.cluster.x-k8s.io/KubeadmControlPlane",
    ]);
    expect(two.notCounted).toBe(true);
  });

  it("say the permission alone of a kind of template of the infrastructure machines that could not be read, which no row and no cell takes", () => {
    const template: KindDescriptor & { key: string } = {
      key: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinetemplates",
      kind: "DevMachineTemplate",
      noun: "DevMachineTemplate objects",
      resource: "devmachinetemplates",
      group: "infrastructure.cluster.x-k8s.io",
      feeds: "control-plane-templates",
    };
    const state = run([
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"]),
      ...load(KUBEADM, 2, ["a", "b"]),
      ...load(KAMAJI, 3, ["a", "b"]),
      ...load(template.key, 4, ["a", "b"], [REFUSED_A]),
    ]);
    const { inPlaceOfRows, overList, notCounted } = listNoticesOfSources(
      state,
      controlPlaneRows,
      controlPlaneSources,
      [template],
      2,
    );

    expect(overList.map(({ title, lines }) => [title, ...lines])).toEqual([
      [
        "The DevMachineTemplate objects could not all be read",
        "Reading them takes get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      ],
    ]);
    expect([inPlaceOfRows, notCounted]).toEqual([undefined, false]);
  });

  it("say a definition that could not be read with its reason and its permission, and nothing of a kind that the cluster does not serve", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"])]);
    const unread = {
      messages: ["The definition kamajicontrolplanes.controlplane.cluster.x-k8s.io cannot be read."],
      lines: ["Reading it takes get on that definition."],
    };
    // The KubeadmControlPlanes are not served, and the definition of the KamajiControlPlanes is refused.
    const sources: readonly RowSource[] = [
      clusterSource,
      { ...kubeadmSource, key: undefined },
      { ...kamajiSource, key: undefined, unread },
    ];
    const notice = {
      id: "list:unread:controlplane.cluster.x-k8s.io/KamajiControlPlane",
      tone: "warning",
      title: "The KamajiControlPlane objects could not be read",
      messages: unread.messages,
      lines: [...unread.lines, LEFT_OUT],
      at: undefined,
    };

    expect(noticesOf(state, 2, sources)).toEqual({ inPlaceOfRows: undefined, overList: [notice], notCounted: false });
    expect(noticesOf(state, 0, sources)).toEqual({ inPlaceOfRows: notice, overList: [], notCounted: true });
  });

  it("say that the namespaces that could be read hold no control plane where every other kind was read in every namespace of that load", () => {
    const others = [...load(CLUSTERS, 1, ["a", "b"]), ...load(KAMAJI, 2, ["a", "b"])];
    const partial = load(KUBEADM, 3, ["a", "b"], [REFUSED_A]);
    const linesOf = (events: readonly ReadEvent[], count = 0, sources = controlPlaneSources) => {
      const { inPlaceOfRows, overList } = noticesOf(run([FILTER_AB, ...events]), count, sources);

      return [...(inPlaceOfRows === undefined ? [] : [inPlaceOfRows]), ...overList].flatMap((notice) => notice.lines);
    };

    expect(linesOf([...others, ...partial])).toEqual([
      listing("kubeadmcontrolplanes of controlplane.cluster.x-k8s.io"),
      LEFT_OUT,
      HOLD_NONE,
    ]);
    expect(
      linesOf([
        ...load(KUBEADM, 1, ["a", "b"]),
        ...load(CLUSTERS, 2, ["a", "b"]),
        ...load(KAMAJI, 3, ["a", "b"], [FAILED]),
      ]),
    ).toContain(HOLD_NONE);

    // With a row listed, or with the failure in every namespace, there is nothing to say of the namespaces read.
    expect(linesOf([...others, ...partial], 1)).not.toContain(HOLD_NONE);
    expect(linesOf([...others, ...load(KUBEADM, 3, ["a", "b"], [REFUSED_A, REFUSED_B])])).not.toContain(HOLD_NONE);
    // The Clusters failed in part: those of the namespace that could be read name the control planes of the other
    // providers there, so that they say it too.
    const clustersInPart = load(CLUSTERS, 1, ["a", "b"], [REFUSED_A]);

    expect(linesOf([...clustersInPart, ...load(KUBEADM, 2, ["a", "b"]), ...load(KAMAJI, 3, ["a", "b"])])).toEqual([
      listing("clusters of cluster.x-k8s.io"),
      CLUSTERS_LINE,
      HOLD_NONE,
    ]);
    // Another kind failed in part, was read in one namespace of the two alone, has no first load yet, or has no store.
    expect(linesOf([...clustersInPart, ...load(KUBEADM, 2, ["b"]), ...load(KAMAJI, 3, ["a", "b"])])).not.toContain(
      HOLD_NONE,
    );
    expect(
      linesOf([...load(CLUSTERS, 1, ["a", "b"]), ...load(KAMAJI, 2, ["a", "b"], [FAILED]), ...partial]),
    ).not.toContain(HOLD_NONE);
    expect(linesOf([...load(CLUSTERS, 1, ["a", "b"]), ...load(KAMAJI, 2, ["b"]), ...partial])).not.toContain(HOLD_NONE);
    expect(linesOf([...load(CLUSTERS, 1, ["a", "b"]), ...partial])).not.toContain(HOLD_NONE);
    expect(
      linesOf([...others, ...partial], 0, [clusterSource, kubeadmSource, { ...kamajiSource, key: undefined }]),
    ).not.toContain(HOLD_NONE);
    // A refresh that failed may have missed one in a namespace that was read (SPEC-0004, P25, P26).
    expect(
      linesOf([...others, ...partial, { type: "refresh-failed", kind: KUBEADM, failure: FAILED, at: 5000 }]),
    ).not.toContain(HOLD_NONE);
  });

  it("say a refresh that failed as an event of the past, with its time, after the load of its kind that failed in part, and leave nothing out of the list for it, whose rows the host keeps (SPEC-0004, P26)", () => {
    const events: readonly ReadEvent[] = [
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"]),
      ...load(KAMAJI, 2, ["a", "b"]),
      ...load(KUBEADM, 3, ["a", "b"]),
      { type: "refresh-failed", kind: KUBEADM, failure: REFUSED_B, at: 5000 },
    ];
    const refreshed = {
      id: "list:refresh:controlplane.cluster.x-k8s.io/KubeadmControlPlane",
      tone: "warning",
      title: `The KubeadmControlPlanes could not be read again, at ${TIME}`,
      messages: [REFUSED_B.message],
      lines: [listing("kubeadmcontrolplanes of controlplane.cluster.x-k8s.io")],
      at: 5000,
    };

    expect(noticesOf(run(events), 2)).toEqual({ inPlaceOfRows: undefined, overList: [refreshed], notCounted: false });
    expect(noticesOf(run(events), 0)).toEqual({ inPlaceOfRows: refreshed, overList: [], notCounted: true });

    const both = noticesOf(
      run([
        FILTER_AB,
        ...load(KUBEADM, 3, ["a", "b"], [REFUSED_A]),
        { type: "refresh-failed", kind: KUBEADM, failure: REFUSED_B, at: 5000 },
      ]),
      0,
    );

    expect(both.inPlaceOfRows?.id).toBe("list:partial:controlplane.cluster.x-k8s.io/KubeadmControlPlane");
    expect(both.inPlaceOfRows?.lines).toContain(LEFT_OUT);
    expect(both.overList).toEqual([refreshed]);
  });

  it("say of a refresh of the Clusters that failed that the Cluster of a row is text until they are read again, and not that the page cannot find the control planes that the Clusters kept still name (SPEC-0004, P25, P26)", () => {
    const failed = run([
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"]),
      ...load(KUBEADM, 2, ["a", "b"]),
      ...load(KAMAJI, 3, ["a", "b"]),
      { type: "refresh-failed", kind: CLUSTERS, failure: FAILED, at: 5000 },
    ]);

    expect(noticesOf(failed, 2)).toEqual({
      inPlaceOfRows: undefined,
      overList: [
        {
          id: "list:refresh:cluster.x-k8s.io/Cluster",
          tone: "warning",
          title: `The Clusters could not be read again, at ${TIME}`,
          messages: [FAILED.message],
          lines: ["Until they can be read again, the Cluster of a control plane is the text of its label."],
          at: 5000,
        },
      ],
      notCounted: false,
    });
    expect(noticesOf(run([{ type: "refresh-recovered", kind: CLUSTERS }], failed), 2).overList).toEqual([]);
  });

  it("say once that the list is not followed, at the earliest time of the kinds that are not, in one notice with the controllers, and the controllers alone where every kind is", () => {
    const all: ReadEvent = { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true };
    const whole = (followed: boolean, at: number) => ({ overWholeCluster: true, followed, at });
    const once = providersOf(source("deployments", [], { notFollowed: true, readAt: 5_000 }));
    const earlier = providersOf(source("deployments", [], { notFollowed: true, readAt: 1_500 }));
    const notFollowed = run([
      all,
      ...load(CLUSTERS, 1, ["a", "b"], [], whole(true, 1_000)),
      ...load(KUBEADM, 2, ["a", "b"], [], whole(false, 3_000)),
      ...load(KAMAJI, 3, ["a", "b"], [], whole(false, 2_000)),
    ]);
    const followed = run([
      all,
      ...controlPlaneSources.flatMap(({ key }, id) => load(key ?? "", id, ["a", "b"], [], whole(true, 1_000))),
    ]);
    const overListOf = (state: ReadsState, providers?: Parameters<typeof listNoticesOfSources>[5], count = 2) =>
      listNoticesOfSources(state, controlPlaneRows, controlPlaneSources, [], count, providers).overList.map(
        ({ id, title, at }) => ({ id, title, at }),
      );
    const alone = `This list was read once, at ${TIME}, over the whole cluster, and is not followed`;
    const together = `This list and the controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`;

    expect(overListOf(notFollowed)).toEqual([{ id: "list:not-followed", title: alone, at: 2_000 }]);
    // Not a failure: with no row, it stays over the empty list, which is counted.
    expect(overListOf(notFollowed, undefined, 0)).toEqual([{ id: "list:not-followed", title: alone, at: 2_000 }]);
    expect(noticesOf(notFollowed, 0)).toMatchObject({ inPlaceOfRows: undefined, notCounted: false });
    expect(overListOf(notFollowed, once)).toEqual([{ id: "list:not-followed", title: together, at: 2_000 }]);
    expect(overListOf(notFollowed, earlier)).toEqual([{ id: "list:not-followed", title: together, at: 1_500 }]);
    expect(overListOf(followed)).toEqual([]);
    expect(overListOf(followed, once)).toEqual([
      {
        id: "providers:not-followed",
        title: `The controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed`,
        at: 5_000,
      },
    ]);
  });

  // The kinds that the page reads as the context of its rows, after those that give them: with the three, five kinds.
  const healthChecks: KindDescriptor & { key: string } = {
    ...machines,
    key: "/apis/cluster.x-k8s.io/v1beta2/machinehealthchecks",
    kind: "MachineHealthCheck",
    noun: "MachineHealthChecks",
    resource: "machinehealthchecks",
    feeds: "health-checks",
  };
  const pageContext = [machines, healthChecks];
  const pageNoticesOf = (
    state: ReadsState,
    sources = controlPlaneSources,
    providers?: ReturnType<typeof providersOf>,
  ) => listNoticesOfSources(state, controlPlaneRows, sources, pageContext, 2, providers).overList;
  const idsOf = (...options: Parameters<typeof pageNoticesOf>) => pageNoticesOf(...options).map(({ id }) => id);

  it("name each kind that the page read once past the budget of its watches, those that give the rows among them, in the order of the page, with the numbers of the kinds that it reads, and never say it of the list, whose other kinds are followed (SPEC-0004, P19)", () => {
    const many = Array.from({ length: 70 }, (_, index) => `ns-${index + 1}`);
    // Every kind of the page read namespace by namespace, those from the place `first` on past the budget, each a
    // second before the one that it follows.
    const pastFrom = (first: number, sources = controlPlaneSources) =>
      run([
        { type: "filter-changed", namespaces: many, selectedAll: false },
        ...[...sources, ...pageContext].flatMap(({ key }, place) =>
          load(key ?? "", place + 1, many, [], { pastBudget: place >= first, at: 9_000 - 1_000 * place }),
        ),
      ]);

    for (const count of [0, 2]) {
      expect(listNoticesOfSources(pastFrom(2), controlPlaneRows, controlPlaneSources, pageContext, count)).toEqual({
        inPlaceOfRows: undefined,
        overList: [
          {
            id: "kinds:not-followed",
            tone: "info",
            title: `The KamajiControlPlane objects, the Machines and the MachineHealthChecks were read once, at ${TIME}, and are not followed`,
            messages: [],
            lines: [
              "A change of them reaches this page when the namespace filter changes or the page opens again.",
              "Freelens watches each kind in each namespace selected: 5 kinds in 70 namespaces take more watches than one page may hold open.",
              "Select 40 namespaces or fewer to have every kind followed.",
            ],
            at: 5_000,
          },
        ],
        notCounted: false,
      });
    }
    // Every kind of the rows past the budget, the one that names the others first.
    expect(pageNoticesOf(pastFrom(0))).toEqual([
      expect.objectContaining({
        id: "kinds:not-followed",
        title: `The Clusters, the KubeadmControlPlanes, the KamajiControlPlane objects, the Machines and the MachineHealthChecks were read once, at ${TIME}, and are not followed`,
      }),
    ]);
    expect(pageNoticesOf(pastFrom(5))).toEqual([]);

    // A kind that the cluster does not serve, or whose definition is not read, has no store, and takes no watch.
    const withoutStore = [clusterSource, { ...kubeadmSource, key: undefined }, kamajiSource];

    expect(pageNoticesOf(pastFrom(3, [clusterSource, kamajiSource]), withoutStore)).toEqual([
      expect.objectContaining({
        title: `The MachineHealthChecks were read once, at ${TIME}, and are not followed`,
        lines: [
          expect.any(String),
          expect.stringMatching(/: 4 kinds in 70 namespaces take /),
          "Select 50 namespaces or fewer to have every kind followed.",
        ],
      }),
    ]);
  });

  it("say once a kind of the context that the host read over the whole cluster and does not follow, over rows that it does, beside a kind of the rows that the budget leaves out, and neither beside the notice of the list nor where no kind of the rows could be read (SPEC-0004, P19, P34)", () => {
    const whole = (followed: boolean, at = 1_000) => ({ overWholeCluster: true, followed, at });
    // The rows read over the whole cluster and followed, and the Machines, whose load ended after the host stopped.
    const machinesOnce = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...controlPlaneSources.flatMap(({ key }, id) => load(key ?? "", id + 1, ["a", "b"], [], whole(true))),
      ...load(MACHINES, 4, ["a", "b"], [], whole(false, 7_000)),
    ]);

    expect(pageNoticesOf(machinesOnce)).toEqual([
      {
        id: "kinds:read-once",
        tone: "info",
        title: `The Machines were read once, at ${TIME}, over the whole cluster, and are not followed`,
        messages: [],
        lines: [
          "A change of them reaches this page when the namespace filter changes or the page opens again.",
          "Freelens follows a kind read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
        ],
        at: 7_000,
      },
    ]);
    // A kind of the rows that the cluster refused over the whole cluster, then read namespace by namespace and once:
    // its notice names it, and nothing else would say the Machines.
    expect(idsOf(run(load(KAMAJI, 5, ["a", "b"], [], { pastBudget: true }), machinesOnce))).toEqual([
      "kinds:not-followed",
      "kinds:read-once",
    ]);
    // The notice of the list stands for the page.
    expect(idsOf(run(load(KUBEADM, 5, ["a", "b"], [], whole(false)), machinesOnce))).toEqual(["list:not-followed"]);

    const refused = (...kinds: string[]) =>
      run(
        kinds.flatMap((kind, index) => load(kind, index + 5, ["a", "b"], [REFUSED_A], { overWholeCluster: true })),
        machinesOnce,
      );

    expect(idsOf(refused(CLUSTERS, KUBEADM))).toContain("kinds:read-once");
    expect(idsOf(refused(CLUSTERS, KUBEADM, KAMAJI))).not.toContain("kinds:read-once");
  });

  it("say of a list read once over the whole cluster which selection is watched whole, by the kinds that the page reads and the namespaces of that read (SPEC-0004, P19)", () => {
    const third = (count: number, sources: readonly RowSource[], widened?: boolean) => {
      const namespaces = Array.from({ length: count }, (_, index) => `ns-${index + 1}`);
      const state = run([
        { type: "filter-changed", namespaces, selectedAll: widened !== true },
        ...sources.flatMap(({ key }, id) =>
          key === undefined
            ? []
            : load(key, id + 1, namespaces, [], { overWholeCluster: true, followed: false, widened }),
        ),
      ]);
      const [notice, ...others] = pageNoticesOf(state, sources);

      expect(others).toEqual([]);
      return notice.lines[2];
    };
    const leavesOut = "A selection that leaves out a namespace is read and watched namespace by namespace.";
    const most = (namespaces: number) =>
      `A selection of ${namespaces} namespaces or fewer is read and watched namespace by namespace.`;
    const withoutKamaji = [clusterSource, kubeadmSource, { ...kamajiSource, key: undefined }];

    // Five kinds in 40 namespaces are the 200 watches of a page, and four in 50.
    expect(third(41, controlPlaneSources)).toBe(leavesOut);
    expect(third(42, controlPlaneSources)).toBe(most(40));
    expect(third(42, withoutKamaji)).toBe(leavesOut);
    expect(third(52, withoutKamaji)).toBe(most(50));
    // A selection that leaves out some already, which the host stopped following as its loads ended.
    expect(third(41, controlPlaneSources, true)).toBe(most(40));
  });

  it("say the read of the providers once, beside what the budget leaves out, and beside the notice of the list where that read was made namespace by namespace (SPEC-0006, P20)", () => {
    const past = run([
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"]),
      ...load(KUBEADM, 2, ["a", "b"], [], { pastBudget: true, at: 6_000 }),
    ]);
    const list = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, followed: false, at: 6_000 }),
    ]);
    const whole = providersOf(source("deployments", [], { notFollowed: true, readAt: 2_000 }));
    const byNamespace = providersOf(
      source("deployments", [], {
        cover: { over: "namespaces", namespaces: MANY, after: [REFUSAL] },
        notFollowed: true,
        readAt: 2_000,
      }),
    );
    const saidOf = (state: ReadsState, providers: ReturnType<typeof providersOf>) =>
      pageNoticesOf(state, controlPlaneSources, providers).map(({ id, at }) => [id, at]);

    for (const providers of [whole, byNamespace]) {
      expect(saidOf(past, providers)).toEqual([
        ["kinds:not-followed", 6_000],
        ["providers:not-followed", 2_000],
      ]);
    }
    expect(saidOf(list, whole)).toEqual([["list:not-followed", 2_000]]);
    expect(saidOf(list, byNamespace)).toEqual([
      ["list:not-followed", 6_000],
      ["providers:not-followed", 2_000],
    ]);
  });

  it("say a kind of the context held back over the list, in words that name the control planes, after the kinds of the rows, with a row or with none", () => {
    const state = run([
      FILTER_AB,
      ...load(MACHINES, 1, ["a", "b"], [REFUSED_A]),
      ...load(CLUSTERS, 2, ["a", "b"]),
      ...load(KUBEADM, 3, ["a", "b"], [REFUSED_A, REFUSED_B]),
      ...load(KAMAJI, 4, ["a", "b"]),
    ]);
    const noticesWith = (count: number) =>
      listNoticesOfSources(state, controlPlaneRows, controlPlaneSources, [machines], count);

    expect(noticesWith(1).overList.map((notice) => notice.id)).toEqual([
      "list:restricted:controlplane.cluster.x-k8s.io/KubeadmControlPlane",
      "kind:Machine",
    ]);
    expect(noticesWith(1).overList[1].lines).toEqual([
      "Reading them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the control planes of those namespaces are evaluated without them, which the status model notes: their activities read Unknown where their Machines count, never Idle.",
    ]);
    expect(noticesWith(0).overList.map((notice) => notice.id)).toEqual(["kind:Machine"]);
  });
});

describe("the readiness of a list whose rows come from several kinds (SPEC-0011, P1; SPEC-0004, P19)", () => {
  const first = [CLUSTERS, KUBEADM];
  const started = (kind: string, id: number): ReadEvent => ({ type: "load-started", kind, id, namespaces: ["a"] });

  it("waits for the first load of each kind that the page reads from its start, whatever rows it has", () => {
    const clustersRead = run([FILTER_AB, ...load(CLUSTERS, 1, ["a"]), started(KUBEADM, 2)]);
    const kubeadmRead = run([FILTER_AB, ...load(KUBEADM, 1, ["a"])]);

    for (const state of [run([FILTER_AB]), clustersRead, kubeadmRead]) {
      for (const rows of [0, 3]) expect(isListOfSourcesReady(state, first, [], false, rows)).toBe(false);
    }
    // A first load that failed has ended too.
    expect(isListOfSourcesReady(run(load(CLUSTERS, 3, ["a"], [FAILED]), kubeadmRead), first, [], false, 0)).toBe(true);
  });

  it("shows a row while a kind that the Clusters name, or its definition, is still being read, and while a kind loads again", () => {
    const read = run([FILTER_AB, ...load(CLUSTERS, 1, ["a"]), ...load(KUBEADM, 2, ["a"])]);

    expect(isListOfSourcesReady(read, first, [KAMAJI], false, 1)).toBe(true);
    expect(isListOfSourcesReady(run([started(KAMAJI, 3)], read), first, [KAMAJI], false, 1)).toBe(true);
    expect(isListOfSourcesReady(read, first, [], true, 1)).toBe(true);
    expect(isListOfSourcesReady(run([started(CLUSTERS, 4)], read), first, [], false, 1)).toBe(true);
  });

  it("never says that the list is empty before a load that may bring a row has ended", () => {
    const read = run([FILTER_AB, ...load(CLUSTERS, 1, ["a"]), ...load(KUBEADM, 2, ["a"])]);
    const joined = run(load(KAMAJI, 3, ["a"]), read);

    expect(isListOfSourcesReady(read, first, [], false, 0)).toBe(true);
    expect(isListOfSourcesReady(joined, first, [KAMAJI], false, 0)).toBe(true);
    // A kind that a Cluster names has not started its first load, or runs it, or its definition is still being read.
    expect(isListOfSourcesReady(read, first, [KAMAJI], false, 0)).toBe(false);
    expect(isListOfSourcesReady(run([started(KAMAJI, 3)], read), first, [KAMAJI], false, 0)).toBe(false);
    expect(isListOfSourcesReady(read, first, [], true, 0)).toBe(false);
    // A kind loads again, as when the filter changes: one of the start of the page, or one that joined.
    expect(isListOfSourcesReady(run([started(KUBEADM, 4)], joined), first, [KAMAJI], false, 0)).toBe(false);
    expect(isListOfSourcesReady(run([started(KAMAJI, 5)], joined), first, [KAMAJI], false, 0)).toBe(false);
  });
});

describe("the notices of the page of the MachineSets (SPEC-0009, The states that are not the happy one, Restricted)", () => {
  const SETS = "/apis/cluster.x-k8s.io/v1beta2/machinesets";
  const setRows: KindDescriptor & { key: string } = {
    key: SETS,
    kind: "MachineSet",
    noun: "MachineSets",
    resource: "machinesets",
    group: "cluster.x-k8s.io",
    feeds: "rows",
  };

  it("say Restricted with the noun MachineSets and the permission on machinesets of cluster.x-k8s.io", () => {
    const restricted = listNotices(
      run([FILTER_AB, ...load(SETS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      setRows,
      [],
      0,
    );

    expect(restricted.inPlaceOfRows?.title).toBe(
      "You may not list the MachineSets of the namespaces that the filter selects",
    );
    expect(restricted.inPlaceOfRows?.lines[0]).toBe(
      "Listing them takes get, list and watch on machinesets of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    );
  });

  it("say of the Clusters, of the MachineDeployments and of the Machines held back what the rows leave out, and of a template of a provider the permission alone", () => {
    const context: (KindDescriptor & { key: string })[] = [
      { ...clusters, feeds: "set-clusters" },
      {
        key: "/apis/cluster.x-k8s.io/v1beta2/machinedeployments",
        kind: "MachineDeployment",
        noun: "MachineDeployments",
        resource: "machinedeployments",
        group: "cluster.x-k8s.io",
        feeds: "set-owners",
      },
      machines,
      {
        key: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devmachinetemplates",
        kind: "DevMachineTemplate",
        noun: "DevMachineTemplate objects",
        resource: "devmachinetemplates",
        group: "infrastructure.cluster.x-k8s.io",
        feeds: "deployment-templates",
      },
    ];
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(SETS, 9, ["a", "b"]),
    ]);
    const notices = listNotices(state, setRows, context, 2);

    expect(notices.overList.map((notice) => notice.title)).toEqual([
      "The Clusters could not all be read",
      "The MachineDeployments could not all be read",
      "The Machines could not all be read",
      "The DevMachineTemplate objects could not all be read",
    ]);
    // No topology sets the replicas of a MachineSet, so nothing is said of who sets them (P8).
    expect(notices.overList[0].lines).toEqual([
      "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, the MachineSets of those namespaces are evaluated without them, which the status model notes: their pause is not read, and the Cluster column is text.",
    ]);
    // No model of a MachineSet takes a MachineDeployment: two columns alone read it (P4).
    expect(notices.overList[1].lines).toEqual([
      "Reading them takes get, list and watch on machinedeployments of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      "Until they can be read, for the MachineSets of those namespaces the MachineDeployment column is text, and their revision carries no word.",
    ]);
    expect(notices.overList[2].lines[1]).toMatch(/^Until they can be read, the MachineSets of those namespaces /);
    expect(notices.overList[3].lines).toEqual([
      "Reading them takes get, list and watch on devmachinetemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
    expect(notices.notCounted).toBe(false);
    expect(notices.inPlaceOfRows).toBeUndefined();
  });
});

describe("how a kind was read that a view counts (SPEC-0012, P4; SPEC-0006, P4)", () => {
  const count = (events: readonly ReadEvent[]) => countReadOf(run(events), CLUSTERS);
  const NOTHING = { everyNamespace: false, namespaces: [], held: [], waiting: [], failures: [] };

  it("is not served for a kind with no store, and loading until its first load ends", () => {
    expect(countReadOf(run([FILTER_AB]), undefined)).toEqual({ state: "not-served", ...NOTHING });
    expect(count([FILTER_AB])).toEqual({ state: "loading", ...NOTHING });
    expect(count([FILTER_AB, load(CLUSTERS, 1, ["a", "b"])[0]])).toEqual({ state: "loading", ...NOTHING });
  });

  it("is read once every namespace of the filter was, with their names sorted", () => {
    const filter: ReadEvent = { type: "filter-changed", namespaces: ["b", "a"], selectedAll: false };

    expect(count([filter, ...load(CLUSTERS, 1, ["b", "a"])])).toEqual({
      ...NOTHING,
      state: "read",
      namespaces: ["a", "b"],
    });
  });

  it("is not counted when every namespace is held back after a read that failed, with its answers", () => {
    expect(count([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])])).toEqual({
      ...NOTHING,
      state: "not-counted",
      held: ["a", "b"],
      failures: [REFUSED_A, REFUSED_B],
    });
  });

  it("is in part when some namespaces are held back and others are read", () => {
    expect(count([FILTER_AB, ...load(CLUSTERS, 1, ["a"]), ...load(CLUSTERS, 2, ["b"], [REFUSED_B])])).toEqual({
      ...NOTHING,
      state: "in-part",
      namespaces: ["a"],
      held: ["b"],
      failures: [REFUSED_B],
    });
  });

  it("names the namespaces of the filter that no load read yet as waiting, never as read", () => {
    const wider: ReadEvent = { type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: false };

    expect(count([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), wider])).toMatchObject({
      state: "read",
      namespaces: ["a", "b"],
      waiting: ["c"],
    });
  });

  it("gives the answers of a refresh that failed after a load that ended well", () => {
    const events = [
      FILTER_AB,
      ...load(CLUSTERS, 1, ["a", "b"]),
      { type: "refresh-failed", kind: CLUSTERS, failure: FAILED, at: 2000 } as ReadEvent,
    ];

    expect(count(events)).toMatchObject({ state: "not-counted", held: ["a", "b"], failures: [FAILED] });
  });

  it("covers every namespace only when the load read the whole cluster and the filter still selects what it read", () => {
    const whole = load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true });
    const every = (events: readonly ReadEvent[]) => count(events).everyNamespace;

    expect(every([FILTER_AB, ...whole])).toBe(true);
    // A filter that selects every namespace that the user may read is not the whole cluster.
    expect(
      every([{ type: "filter-changed", namespaces: ["a", "b"], selectedAll: true }, ...load(CLUSTERS, 1, ["a", "b"])]),
    ).toBe(false);
    expect(every([FILTER_AB, ...whole, { type: "filter-changed", namespaces: ["a"], selectedAll: false }])).toBe(false);
    expect(
      every([FILTER_AB, ...whole, { type: "filter-changed", namespaces: ["a", "b", "c"], selectedAll: false }]),
    ).toBe(false);
    expect(every([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A], { overWholeCluster: true })])).toBe(false);
  });

  it("covers the namespaces of the filter alone after a load that read the whole cluster in their place, past the budget of the watches of the page, though the store holds every namespace (SPEC-0004, P19)", () => {
    const widened = load(CLUSTERS, 1, ["a", "b"], [], { overWholeCluster: true, widened: true });

    expect(count([FILTER_AB, ...widened])).toEqual({ ...NOTHING, state: "read", namespaces: ["a", "b"] });
  });
});

describe("the notices of the page of the ClusterClasses (SPEC-0012, The states that are not the happy one, Restricted)", () => {
  const CLASSES = "/apis/cluster.x-k8s.io/v1beta2/clusterclasses";
  const classRows: KindDescriptor & { key: string } = {
    key: CLASSES,
    kind: "ClusterClass",
    noun: "ClusterClasses",
    resource: "clusterclasses",
    group: "cluster.x-k8s.io",
    feeds: "rows",
  };

  it("say Restricted with the permission on clusterclasses, and of the Clusters held back that they are not counted and that the search does not find a class by them", () => {
    const restricted = listNotices(
      run([FILTER_AB, ...load(CLASSES, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      classRows,
      [],
      0,
    );
    const { overList } = listNotices(
      run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_A]), ...load(CLASSES, 2, ["a", "b"])]),
      classRows,
      [{ ...clusters, feeds: "class-clusters" }],
      2,
    );

    expect(restricted.inPlaceOfRows?.title).toBe(
      "You may not list the ClusterClasses of the namespaces that the filter selects",
    );
    expect(restricted.inPlaceOfRows?.lines[0]).toBe(
      "Listing them takes get, list and watch on clusterclasses of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    );
    expect(overList.map((notice) => [notice.title, notice.lines])).toEqual([
      [
        "The Clusters could not all be read",
        [
          "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
          "Until they can be read, the Clusters of those namespaces that use the ClusterClasses are not counted, and the search does not find a ClusterClass by them.",
        ],
      ],
    ]);
  });

  it("say of a kind of template of a provider held back the permission, and that the details of the classes show it as text, with nothing of the rows (P13)", () => {
    const templates: KindDescriptor & { key: string } = {
      key: "/apis/infrastructure.cluster.x-k8s.io/v1beta2/devclustertemplates",
      kind: "DevClusterTemplate",
      noun: "DevClusterTemplate objects",
      resource: "devclustertemplates",
      group: "infrastructure.cluster.x-k8s.io",
      feeds: "class-templates",
    };
    const notices = listNotices(
      run([FILTER_AB, ...load(templates.key, 1, ["a", "b"], [REFUSED_A]), ...load(CLASSES, 2, ["a", "b"])]),
      classRows,
      [templates],
      2,
    );

    expect(notices.overList.map((notice) => [notice.title, notice.messages, notice.lines])).toEqual([
      [
        "The DevClusterTemplate objects could not all be read",
        [REFUSED_A.message],
        [
          "Reading them takes get, list and watch on devclustertemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
          "Until they can be read, the details of the ClusterClasses of those namespaces show a template of this kind as text, with the reason.",
        ],
      ],
    ]);
    // The rows are counted, and stand in their place.
    expect(notices.notCounted).toBe(false);
    expect(notices.inPlaceOfRows).toBeUndefined();
  });
});

describe("the notices of the page of the health checks (SPEC-0013, The states that are not the happy one)", () => {
  const CHECKS = "/apis/cluster.x-k8s.io/v1beta2/machinehealthchecks";
  const checkRows: KindDescriptor & { key: string } = {
    key: CHECKS,
    kind: "MachineHealthCheck",
    noun: "MachineHealthChecks",
    resource: "machinehealthchecks",
    group: "cluster.x-k8s.io",
    feeds: "rows",
  };
  const PERMISSION =
    "Listing them takes get, list and watch on machinehealthchecks of cluster.x-k8s.io, in those namespaces or over the whole cluster.";

  it("say Restricted with the noun MachineHealthChecks and the permission on machinehealthchecks of cluster.x-k8s.io", () => {
    const { inPlaceOfRows, overList, notCounted } = listNotices(
      run([FILTER_AB, ...load(CHECKS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      checkRows,
      [],
      0,
    );

    expect(inPlaceOfRows?.title).toBe(
      "You may not list the MachineHealthChecks of the namespaces that the filter selects",
    );
    expect(inPlaceOfRows?.lines[0]).toBe(PERMISSION);
    expect(overList).toEqual([]);
    expect(notCounted).toBe(true);
  });

  it("say over the rows that some namespaces were refused, with the same permission", () => {
    const { inPlaceOfRows, overList } = listNotices(
      run([FILTER_AB, ...load(CHECKS, 1, ["a", "b"], [REFUSED_A])]),
      checkRows,
      [],
      2,
    );

    expect(inPlaceOfRows).toBeUndefined();
    expect(overList).toHaveLength(1);
    expect(overList[0].title).toContain("MachineHealthChecks");
    expect(overList[0].lines).toContain(PERMISSION);
  });

  it("say of the Clusters and of the Machines held back what the rows leave out", () => {
    const context: (KindDescriptor & { key: string })[] = [
      { ...clusters, feeds: "check-clusters" },
      { ...machines, feeds: "check-machines" },
    ];
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(CHECKS, 9, ["a", "b"]),
    ]);
    const { inPlaceOfRows, overList } = listNotices(state, checkRows, context, 2);

    expect(inPlaceOfRows).toBeUndefined();
    expect(overList.map(({ title, lines }) => [title, ...lines])).toEqual([
      [
        "The Clusters could not all be read",
        "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
        "Until they can be read, the MachineHealthChecks of those namespaces are evaluated without them, which the status model notes: their pause, the first provisioning of their Cluster and its probe of the workload cluster are not read, and the Cluster column is text.",
      ],
      [
        "The Machines could not all be read",
        "Reading them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
        "Until they can be read, the MachineHealthChecks of those namespaces are evaluated without them, which the status model notes: their Condition reads Unknown where their targets are not all healthy, and the Unhealthy column reads N/A.",
      ],
    ]);
  });
});

describe("the notices of the MachineDrainRules (SPEC-0013, The states that are not the happy one)", () => {
  const RULES = "/apis/cluster.x-k8s.io/v1beta2/machinedrainrules";
  const rules: KindDescriptor & { key: string } = {
    key: RULES,
    kind: "MachineDrainRule",
    noun: "MachineDrainRules",
    resource: "machinedrainrules",
    group: "cluster.x-k8s.io",
    feeds: "rows",
  };

  it("say over the rules what the Clusters and the Machines held back leave out, with the permission of each", () => {
    const context: (KindDescriptor & { key: string })[] = [
      { ...clusters, feeds: "rule-clusters" },
      { ...machines, feeds: "rule-machines" },
    ];
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(RULES, 9, ["a", "b"]),
    ]);
    const { inPlaceOfRows, overList } = listNotices(state, rules, context, 2);
    const left =
      "Until they can be read, the Machines column of the MachineDrainRules of those namespaces shows no number, and their details do not say which Machines they apply to.";

    expect(inPlaceOfRows).toBeUndefined();
    expect(overList.map(({ title, lines }) => [title, ...lines])).toEqual([
      [
        "The Clusters could not all be read",
        "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
        left,
      ],
      [
        "The Machines could not all be read",
        "Reading them takes get, list and watch on machines of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
        left,
      ],
    ]);
  });

  it("say over the Machines what the rules held back leave out, the row of their details (P12, P13)", () => {
    const state = run([FILTER_AB, ...load(machines.key, 1, ["a", "b"]), ...load(RULES, 2, ["a", "b"], [REFUSED_A])]);
    const { inPlaceOfRows, overList } = listNotices(
      state,
      { ...machines, feeds: "rows" },
      [{ ...rules, feeds: "drain-rules" }],
      2,
    );

    expect(inPlaceOfRows).toBeUndefined();
    expect(overList.map(({ title, lines }) => [title, ...lines])).toEqual([
      [
        "The MachineDrainRules could not all be read",
        "Reading them takes get, list and watch on machinedrainrules of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
        "Until they can be read, the details of the Machines of those namespaces show their drain rules as not read, in the section Place.",
      ],
    ]);
  });
});

describe("the notices of the page of the IP addresses (SPEC-0015, The states that are not the happy one)", () => {
  const IPAM = "ipam.cluster.x-k8s.io";
  const CLAIMS = `/apis/${IPAM}/v1beta2/ipaddressclaims`;
  const claimRows: KindDescriptor & { key: string } = {
    key: CLAIMS,
    kind: "IPAddressClaim",
    noun: "IPAddressClaims",
    resource: "ipaddressclaims",
    group: IPAM,
    feeds: "rows",
  };

  it("say Restricted with the noun IPAddressClaims and the permission on ipaddressclaims of ipam.cluster.x-k8s.io", () => {
    const restricted = listNotices(
      run([FILTER_AB, ...load(CLAIMS, 1, ["a", "b"], [REFUSED_A, REFUSED_B])]),
      claimRows,
      [],
      0,
    );

    expect(restricted.inPlaceOfRows?.title).toBe(
      "You may not list the IPAddressClaims of the namespaces that the filter selects",
    );
    expect(restricted.inPlaceOfRows?.lines[0]).toBe(
      "Listing them takes get, list and watch on ipaddressclaims of ipam.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    );
  });

  it("say of the Clusters, the Machines, the IPAddresses and a kind of pool held back what the rows leave out", () => {
    const context: (KindDescriptor & { key: string })[] = [
      { ...clusters, feeds: "claim-clusters" },
      { ...machines, feeds: "claim-machines" },
      {
        key: `/apis/${IPAM}/v1beta2/ipaddresses`,
        kind: "IPAddress",
        noun: "IPAddresses",
        resource: "ipaddresses",
        group: IPAM,
        feeds: "claim-addresses",
      },
      {
        key: "/apis/ipam.example.test/v1/examplepools",
        kind: "ExamplePool",
        noun: "ExamplePool objects",
        resource: "examplepools",
        group: "ipam.example.test",
        feeds: "claim-pools",
      },
    ];
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(CLAIMS, 9, ["a", "b"]),
    ]);
    const notices = listNotices(state, claimRows, context, 2);

    expect(notices.overList.map(({ title, lines }) => [title, lines[1]])).toEqual([
      [
        "The Clusters could not all be read",
        "Until they can be read, the IPAddressClaims of those namespaces are evaluated without them, which the status model notes: their pause and the first provisioning of their Cluster are not read, and the Cluster column is text.",
      ],
      [
        "The Machines could not all be read",
        "Until they can be read, the Machine column of the IPAddressClaims of those namespaces shows their owner as text.",
      ],
      [
        "The IPAddresses could not all be read",
        "Until they can be read, the Address column of the IPAddressClaims of those namespaces reads N/A, and the page cannot tell which addresses of those namespaces have no claim.",
      ],
      [
        "The ExamplePool objects could not all be read",
        "Until they can be read, the pools of this kind that the IPAddressClaims of those namespaces name are text, and the Status column does not say whether one is ready.",
      ],
    ]);
    // Each with its permission, in the words that a tooltip of a value not read has too.
    for (const [index, descriptor] of context.entries()) {
      expect(notices.overList[index].lines[0]).toBe(
        `Reading them takes ${permissionOf(descriptor)}, in those namespaces or over the whole cluster.`,
      );
    }
    expect(permissionOf(context[2])).toBe("get, list and watch on ipaddresses of ipam.cluster.x-k8s.io");
    expect(notices.inPlaceOfRows).toBeUndefined();
  });
});

describe("a kind that has no namespace, the ExtensionConfigs (SPEC-0015, What the views read)", () => {
  const RUNTIME = "runtime.cluster.x-k8s.io";
  const EXTENSIONS = `/apis/${RUNTIME}/v1beta2/extensionconfigs`;
  const CLASSES = "/apis/cluster.x-k8s.io/v1beta2/clusterclasses";
  const extensions: KindDescriptor & { key: string } = {
    key: EXTENSIONS,
    kind: "ExtensionConfig",
    noun: "ExtensionConfigs",
    resource: "extensionconfigs",
    group: RUNTIME,
    feeds: "rows",
    scope: "cluster",
  };
  const classes: KindDescriptor & { key: string } = {
    key: CLASSES,
    kind: "ClusterClass",
    noun: "ClusterClasses",
    resource: "clusterclasses",
    group: "cluster.x-k8s.io",
    feeds: "extension-classes",
  };
  const PERMISSION = "get, list and watch on extensionconfigs of runtime.cluster.x-k8s.io";
  const started: ReadEvent = { type: "load-started", kind: EXTENSIONS, id: 1, namespaces: [WHOLE_CLUSTER] };
  const stateIn = (state: ReadsState) => namespaceRead(state, EXTENSIONS, WHOLE_CLUSTER).state;

  it("waits for its load, and is loaded once that load ended, under the filter that stands", () => {
    expect(stateIn(run([FILTER_AB]))).toBe("pending");
    expect(stateIn(run([FILTER_AB, started]))).toBe("pending");

    const loaded = run([FILTER_AB, ...load(EXTENSIONS, 1, [WHOLE_CLUSTER])]);

    expect(stateIn(loaded)).toBe("read");
    expect(isLoaded(loaded, EXTENSIONS, WHOLE_CLUSTER)).toBe(true);
    expect(listOutcome(loaded, EXTENSIONS)).toEqual({ state: "read" });
    expect(isListReady(loaded, EXTENSIONS, 0)).toBe(true);
    expect(isNotFollowed(loaded, EXTENSIONS)).toBe(false);
  });

  it("stays loaded whatever the filter then selects, no namespace among it, where the namespaces of a kind that has one leave", () => {
    const loaded = run([FILTER_AB, ...load(EXTENSIONS, 1, [WHOLE_CLUSTER]), ...load(CLASSES, 2, ["a", "b"])]);

    for (const namespaces of [["c"], [], ["a", "b", "c"]]) {
      const changed = run([{ type: "filter-changed", namespaces, selectedAll: namespaces.length === 3 }], loaded);

      expect(stateIn(changed)).toBe("read");
      expect(isLoaded(changed, CLASSES, "a")).toBe(namespaces.includes("a"));
    }
    // A load that ends after the change is kept too.
    expect(
      stateIn(
        run([
          FILTER_AB,
          started,
          { type: "filter-changed", namespaces: ["c"], selectedAll: false },
          ...load(EXTENSIONS, 1, [WHOLE_CLUSTER]).slice(1),
        ]),
      ),
    ).toBe("read");
  });

  it("is refused whole by the one answer of its load, never in part, and says it with no namespace and no advice on the filter", () => {
    const refused = run([FILTER_AB, ...load(EXTENSIONS, 1, [WHOLE_CLUSTER], [REFUSED_A])]);

    expect(stateIn(refused)).toBe("held");
    expect(listOutcome(refused, EXTENSIONS).state).toBe("restricted");
    expect(refusedPermissionOf(refused, extensions)).toBe(PERMISSION);

    const notices = listNotices(refused, extensions, [classes], 0);

    expect(notices).toMatchObject({ overList: [], notCounted: true });
    expect(notices.inPlaceOfRows).toEqual({
      id: "list:restricted",
      tone: "warning",
      title: "You may not list the ExtensionConfigs of this cluster",
      messages: [REFUSED_A.message],
      lines: [`Listing them takes ${PERMISSION}, over the whole cluster.`],
      at: undefined,
    });
    expect(stateIn(run([{ type: "filter-changed", namespaces: ["c"], selectedAll: false }], refused))).toBe("held");
  });

  it("fails whole by another answer, never in part, with its text alone", () => {
    const failed = run([FILTER_AB, ...load(EXTENSIONS, 1, [WHOLE_CLUSTER], [FAILED])]);

    expect(listNotices(failed, extensions, [], 0).inPlaceOfRows).toMatchObject({
      id: "list:failed",
      title: "The ExtensionConfigs could not be read",
      messages: [FAILED.message],
      lines: [],
    });
  });

  it("says a refresh that was refused, over the rows that it keeps, with the permission over the whole cluster", () => {
    const refreshed = run([
      FILTER_AB,
      ...load(EXTENSIONS, 1, [WHOLE_CLUSTER]),
      { type: "refresh-failed", kind: EXTENSIONS, failure: REFUSED_A, at: 2_000 },
    ]);

    expect(stateIn(refreshed)).toBe("held");
    expect(listNotices(refreshed, extensions, [], 3).overList).toMatchObject([
      { id: "list:refresh", at: 2_000, lines: [`Listing them takes ${PERMISSION}, over the whole cluster.`] },
    ]);
    expect(refusalLine(extensions, [REFUSED_A])).toEqual([`Reading them takes ${PERMISSION}, over the whole cluster.`]);
    expect(refusalLine(classes, [REFUSED_A])).toEqual([
      "Reading them takes get, list and watch on clusterclasses of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
    ]);
  });

  it("says of its ClusterClasses held back what the details then leave out, over its rows", () => {
    const state = run([
      FILTER_AB,
      ...load(EXTENSIONS, 1, [WHOLE_CLUSTER]),
      ...load(CLASSES, 2, ["a", "b"], [REFUSED_B]),
    ]);

    expect(listNotices(state, extensions, [classes], 2)).toMatchObject({
      inPlaceOfRows: undefined,
      overList: [
        {
          id: "kind:ClusterClass",
          title: "The ClusterClasses could not all be read",
          lines: [
            "Reading them takes get, list and watch on clusterclasses of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
            "Until they can be read, the details of an ExtensionConfig do not say which ClusterClasses of those namespaces name one of its handlers for their upgrade plan.",
          ],
        },
      ],
    });
  });

  // One watch over the whole cluster takes no part of the budget, so the numbers are those of the ClusterClasses alone.
  it("takes no part in the numbers of the budget of the watches of its page (SPEC-0004, P19)", () => {
    const many = Array.from({ length: WATCH_BUDGET + 10 }, (_, index) => `ns-${index}`);
    const read = (kind: string, id: number) => load(kind, id, many, [], { pastBudget: true, followed: false });
    const filter: ReadEvent = { type: "filter-changed", namespaces: many, selectedAll: false };
    const linesOf = (kinds: (KindDescriptor & { key: string })[], events: ReadEvent[]) =>
      pastBudgetNotice(run([filter, ...load(EXTENSIONS, 1, [WHOLE_CLUSTER]), ...events]), [
        extensions,
        ...kinds,
      ])?.lines.slice(1);

    expect(linesOf([classes], read(CLASSES, 2))).toEqual([
      `Freelens watches each kind in each namespace selected: 1 kind in ${many.length} namespaces takes more watches than one page may hold open.`,
      `Select ${WATCH_BUDGET} namespaces or fewer to have every kind followed.`,
    ]);
    expect(linesOf([classes, machines], [...read(CLASSES, 2), ...read(MACHINES, 3)])).toEqual([
      `Freelens watches each kind in each namespace selected: 2 kinds in ${many.length} namespaces take more watches than one page may hold open.`,
      `Select ${WATCH_BUDGET / 2} namespaces or fewer to have every kind followed.`,
    ]);
  });

  it("leaves a namespace that the filter does not select outside for a kind that has one", () => {
    expect(namespaceRead(run([FILTER_AB]), CLASSES, "c").state).toBe("outside");
  });
});

describe("the notices of the page of the ClusterResourceSets (SPEC-0014, The states that are not the happy one)", () => {
  const ADD_ONS = "addons.cluster.x-k8s.io";
  const SETS = `/apis/${ADD_ONS}/v1beta2/clusterresourcesets`;
  const setRows: KindDescriptor & { key: string } = {
    key: SETS,
    kind: "ClusterResourceSet",
    noun: "ClusterResourceSets",
    resource: "clusterresourcesets",
    group: ADD_ONS,
    feeds: "rows",
  };

  it("say of the Clusters and of the bindings held back what the rows leave out, each with its permission", () => {
    const context: (KindDescriptor & { key: string })[] = [
      { ...clusters, feeds: "add-on-clusters" },
      {
        key: `/apis/${ADD_ONS}/v1beta2/clusterresourcesetbindings`,
        kind: "ClusterResourceSetBinding",
        noun: "ClusterResourceSetBindings",
        resource: "clusterresourcesetbindings",
        group: ADD_ONS,
        feeds: "add-on-bindings",
      },
    ];
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(SETS, 9, ["a", "b"]),
    ]);
    const notices = listNotices(state, setRows, context, 2);

    expect(notices.overList.map(({ title, lines }) => [title, lines])).toEqual([
      [
        "The Clusters could not all be read",
        [
          "Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
          "Until they can be read, the Clusters column of the ClusterResourceSets of those namespaces reads N/A, and a resource missing or not applied counts in every Cluster that a binding names.",
        ],
      ],
      [
        "The ClusterResourceSetBindings could not all be read",
        [
          "Reading them takes get, list and watch on clusterresourcesetbindings of addons.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
          "Until they can be read, the Clusters column of the ClusterResourceSets of those namespaces reads N/A, and their health rests on ResourcesApplied alone.",
        ],
      ],
    ]);
    // The rows stay.
    expect(notices.inPlaceOfRows).toBeUndefined();
  });
});

describe("the two kinds of the section Add-ons in the notices of the page of the Clusters (SPEC-0014, P3)", () => {
  it("say, held back, what the details of the Clusters show, and leave the rows", () => {
    const ADD_ONS = "addons.cluster.x-k8s.io";
    const context = (["ClusterResourceSet", "ClusterResourceSetBinding"] as const).map((kind) => ({
      key: `/apis/${ADD_ONS}/v1beta2/${kind.toLowerCase()}s`,
      kind,
      noun: `${kind}s`,
      resource: `${kind.toLowerCase()}s`,
      group: ADD_ONS,
      feeds: "cluster-add-ons" as const,
    }));
    const state = run([
      FILTER_AB,
      ...context.flatMap(({ key }, index) => load(key, index + 1, ["a", "b"], [REFUSED_A])),
      ...load(clusters.key, 9, ["a", "b"]),
    ]);
    const notices = listNotices(state, clusters, context, 2);

    expect(notices.overList.map(({ title, lines }) => [title, lines[1]])).toEqual(
      ["ClusterResourceSets", "ClusterResourceSetBindings"].map((noun) => [
        `The ${noun} could not all be read`,
        "Until they can be read, the details of the Clusters of those namespaces show their ClusterResourceSets with no number.",
      ]),
    );
    expect(notices.inPlaceOfRows).toBeUndefined();
  });
});

describe("the notices of the Clusters and of the Machines of the page of the providers (SPEC-0016, P11, The states that are not the happy one)", () => {
  const served = [
    { ...clusters, feeds: "provider-clusters" },
    { ...machines, feeds: "provider-machines" },
  ] as const;
  const CLUSTERS_LEFT_OUT = "Until they can be read, the Clusters that each provider serves are not counted.";
  const MACHINES_LEFT_OUT =
    "Until they can be read, the Clusters that a bootstrap provider serves, which their Machines name, are not counted.";
  const read = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), ...load(MACHINES, 2, ["a", "b"])]);

  it("are none before the reads start, while they run and once both kinds are read and followed", () => {
    expect(servedClustersNotices(NO_READS, served)).toEqual([]);
    expect(servedClustersNotices(run([FILTER_AB]), served)).toEqual([]);
    expect(servedClustersNotices(read, served)).toEqual([]);
  });

  it("say the Clusters refused in one of two namespaces, with the message of the answer, the permission and what is not counted", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"], [REFUSED_B]), ...load(MACHINES, 2, ["a", "b"])]);

    expect(servedClustersNotices(state, served)).toEqual([
      {
        id: "kind:Cluster",
        tone: "warning",
        title: "The Clusters could not all be read",
        messages: [REFUSED_B.message],
        lines: [
          "Reading them takes list and watch on clusters of cluster.x-k8s.io, in those namespaces or over the whole cluster.",
          CLUSTERS_LEFT_OUT,
        ],
        at: undefined,
      },
    ]);
    expect(refusedPermissionOf(state, served[0])).toBe("list and watch on clusters of cluster.x-k8s.io");
    expect(refusedPermissionOf(state, served[1])).toBeUndefined();
  });

  it("say the Machines alone where they failed, with no permission, since the cluster refused nothing", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), ...load(MACHINES, 2, ["a", "b"], [FAILED])]);

    expect(servedClustersNotices(state, served)).toMatchObject([
      { id: "kind:Machine", messages: [FAILED.message], lines: [MACHINES_LEFT_OUT] },
    ]);
    expect(refusedPermissionOf(state, served[1])).toBeUndefined();
  });

  it("say each kind held back once, the Clusters first, and a refresh that failed with the permission that it was refused", () => {
    const state = run(
      [
        { type: "refresh-failed", kind: CLUSTERS, failure: REFUSED_A, at: 9000 },
        { type: "refresh-failed", kind: MACHINES, failure: FAILED, at: 9001 },
      ],
      read,
    );

    expect(servedClustersNotices(state, served).map((notice) => [notice.id, notice.at])).toEqual([
      ["kind:Cluster", 9000],
      ["kind:Machine", 9001],
    ]);
    expect(refusedPermissionOf(state, served[0])).toBe("list and watch on clusters of cluster.x-k8s.io");
  });

  const once = (kind: string, id: number, change: Partial<Extract<ReadEvent, { type: "load-ended" }>>): ReadEvent[] => [
    { type: "load-started", kind, id, namespaces: ["a", "b"] },
    { type: "load-ended", kind, id, overWholeCluster: false, followed: false, at: 5000 + id, ...change },
  ];

  it("say in one notice what is read once over the whole cluster and not followed (SPEC-0004, P34)", () => {
    const state = run([
      { type: "filter-changed", namespaces: ["a", "b"], selectedAll: true },
      ...once(CLUSTERS, 1, { overWholeCluster: true }),
      ...once(MACHINES, 2, { overWholeCluster: true }),
    ]);

    expect(servedClustersNotices(state, served)).toMatchObject([
      {
        id: "kinds:read-once",
        tone: "info",
        title: `The Clusters and the Machines were read once, at ${TIME}, over the whole cluster, and are not followed`,
        at: 5001,
      },
    ]);
  });

  it("say what is past the budget of the watches of the page (SPEC-0004, P19), and none of it as the rows of the list", () => {
    const state = run([FILTER_AB, ...load(CLUSTERS, 1, ["a", "b"]), ...once(MACHINES, 2, { pastBudget: true })]);

    expect(servedClustersNotices(state, served)).toMatchObject([
      {
        id: "kinds:not-followed",
        tone: "info",
        title: `The Machines were read once, at ${TIME}, and are not followed`,
      },
    ]);
  });
});
