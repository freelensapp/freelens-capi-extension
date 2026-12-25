import { describe, expect, it } from "vitest";
import { providersOf, REFUSAL, source } from "../../../test/provider-sources";
import {
  failureOf,
  firstLoadsEnded,
  isListOfSourcesReady,
  isListReady,
  isLoaded,
  listNotices,
  listNoticesOfSources,
  listOutcome,
  NO_READS,
  namespaceRead,
  reduceReads,
  TIME,
  treeNotices,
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
  options: { overWholeCluster?: boolean; followed?: boolean; at?: number } = {},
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

  it("count one that the filter adds while every namespace stays selected, after a load over the whole cluster that the host follows", () => {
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

    expect(isLoaded(followed, CLUSTERS, "c")).toBe(true);
    expect(isLoaded(notFollowed, CLUSTERS, "c")).toBe(false);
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
