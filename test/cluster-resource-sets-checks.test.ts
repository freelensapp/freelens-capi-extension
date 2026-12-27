// What the session of the ClusterResourceSets expects of its objects and decides from what it reads in Freelens, with no
// app (SPEC-0014, "In Freelens", case 1; P2, P5, P6, "Safety"): the rows that it works out from the objects are those of
// a table written by hand and those that the cells of the page give, and each check passes on what the session expects and
// says each thing that differs.

import { describe, expect, it } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_NAMESPACE, ADD_ON_SETS, addOnObjects } from "../integration/__tests__/add-on-objects";
import {
  CLUSTER_RESOURCE_SET_SECTIONS,
  clustersSortProblems,
  configMapRequests,
  expectedClusterResourceSets,
  inTheDefaultOrder,
  keptSetsProblems,
  neverShownProblems,
  setDetailsProblems,
  setListProblems,
  setRowProblems,
  setsRequestProblems,
} from "../integration/__tests__/cluster-resource-sets-checks";
import { readsOf } from "../integration/__tests__/machines-checks";
import { rowCells } from "../src/common/views/cluster-resource-set-cells";
import { clusterResourceSetRowOf, indexContext, StatusMemo } from "../src/common/views/context";
import { CAPTURE } from "./fixture-sets";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

import type { ExpectedClusterResourceSet } from "../integration/__tests__/cluster-resource-sets-checks";
import type {
  ReadClusterResourceSetDetails,
  ReadClusterResourceSetRow,
} from "../integration/__tests__/cluster-resource-sets-page";
import type { RecordedRequest } from "../integration/__tests__/request-checks";

type SetName = (typeof ADD_ON_SETS)[number];

const { a, b, c } = ADD_ON_CLUSTERS;
const OBJECTS = addOnObjects();
const EXPECTED = expectedClusterResourceSets(OBJECTS);

function expectedOf(name: SetName): ExpectedClusterResourceSet {
  const found = EXPECTED.find((set) => set.name === name);

  if (found === undefined) throw new Error(`No ClusterResourceSet ${name}`);
  return found;
}

const addressOf = (name: string) => `${ADD_ON_NAMESPACE}/${name}`;

// The row that a page would show for an expectation.
function readOf(
  expected: ExpectedClusterResourceSet,
  change: Partial<ReadClusterResourceSetRow> = {},
): ReadClusterResourceSetRow {
  const { name, namespace, clusters, resources, strategy, health, stale, status } = expected;

  return {
    ...{ name, namespace, clusters, resources, strategy, health, stale, status },
    activities: expected.activities.map((word) => ({ word, state: "", tone: word === "Idle" ? "info" : "terminated" })),
    ...change,
  };
}

// The rows that the page would show, in the default order of the list.
const readRows = () =>
  inTheDefaultOrder(EXPECTED).map((address) => readOf(expectedOf(address.slice(address.indexOf("/") + 1) as SetName)));

describe("the rows that the session works out from its objects (SPEC-0014, P2, P5, P6)", () => {
  const COULD_NOT_APPLY = "A resource could not be applied to a workload cluster";

  it.each<[SetName, string, string, string, string]>([
    ["complete", "2 of 2", "Idle", "Healthy", "Applied"],
    ["missing", "0 of 2", "Idle", "Degraded", "A resource missing"],
    ["apply-failed", "1 of 2", "Idle", "Unhealthy", COULD_NOT_APPLY],
    ["unreadable", "0 of 2", "Idle", "Unknown", "A resource not applied"],
    ["wrong-type", "0 of 1", "Idle", "Unhealthy", "A Secret is not of the type addons.cluster.x-k8s.io/resource-set"],
    ["read-failed", "0 of 1", "Idle", "Unhealthy", "A resource could not be read"],
    ["unreachable", "0 of 1", "Idle", "Unhealthy", "A workload cluster could not be reached"],
    ["left-behind", "0", "Idle", "Unhealthy", "It reaches no Cluster"],
    ["stale", "1 of 1", "Idle", "Healthy", "Applied"],
    ["no-selector", "0", "Idle", "Unknown", "It reaches no Cluster"],
    ["paused", "0 of 1", "Paused", "Unknown, stale", "N/A"],
    ["reconcile", "2 of 2", "Idle", "Healthy", "Applied"],
    ["deleting", "1 of 1", "Deleting", "N/A", "Applied"],
  ])("%s: %s, %s, %s, %s", (name, clusters, activities, condition, status) => {
    const set = expectedOf(name);

    expect([set.clusters, set.activities.join(", "), `${set.health}${set.stale ? ", stale" : ""}`, set.status]).toEqual(
      [clusters, activities, condition, status],
    );
  });

  it("are one for each ClusterResourceSet of the objects, with its resources and its strategy", () => {
    expect(EXPECTED.map((set) => set.name)).toEqual([...ADD_ON_SETS]);
    expect(EXPECTED.filter((set) => set.resources === "2").map((set) => set.name)).toEqual(["complete", "missing"]);
    expect(EXPECTED.filter((set) => set.strategy === "Reconcile").map((set) => set.name)).toEqual(["reconcile"]);
  });

  it("say in the tooltip of the Clusters which are not complete, how many are no longer reached, and that none is", () => {
    expect(expectedOf("complete").clustersTooltip).toEqual([]);
    expect(expectedOf("missing").clustersTooltip).toEqual([`Not every resource applied: ${a} and ${b}`]);
    expect(expectedOf("stale").clustersTooltip).toEqual(["It no longer reaches 1 Cluster"]);
    expect(expectedOf("left-behind").clustersTooltip).toEqual(["It reaches no Cluster"]);
  });

  it("are of the Clusters that they select and of those whose binding names them (P5)", () => {
    const of = (cluster: string) => EXPECTED.filter((set) => set.of.includes(cluster)).map((set) => set.name);

    expect(of(a)).toEqual([
      ...["complete", "missing", "apply-failed", "unreadable", "wrong-type", "read-failed"],
      ...["stale", "paused", "reconcile", "deleting"],
    ]);
    expect(of(b)).toEqual(["complete", "missing", "apply-failed", "unreadable", "unreachable", "reconcile"]);
    expect(of(c)).toEqual(["stale"]);
  });

  it("refuse a selector with expressions, which they do not read", () => {
    const objects = addOnObjects();
    const set = objects.find((object) => object.metadata.name === "complete");

    (set?.spec as { clusterSelector: object }).clusterSelector = { matchExpressions: [] };
    expect(() => expectedClusterResourceSets(objects)).toThrow("The selector of complete has expressions");
  });

  it.each([...ADD_ON_SETS])("are what the model and the cells of the page give: %s", (name) => {
    const items = (kind: string) => OBJECTS.filter((object) => object.kind === kind) as never[];
    const none = { key: undefined, items: [] };
    const index = indexContext({
      reads: readsOf(["Cluster", "ClusterResourceSet", "ClusterResourceSetBinding"], OBJECTS, CAPTURE),
      clusters: { key: "Cluster", items: items("Cluster") },
      clusterClasses: none,
      machines: none,
      machineSets: none,
      machineDeployments: none,
      machinePools: none,
      healthChecks: none,
      providers: READ_NO_DEPLOYMENT,
      controlPlanes: new Map(),
      addOns: {
        sets: { key: "ClusterResourceSet", items: items("ClusterResourceSet") },
        bindings: { key: "ClusterResourceSetBinding", items: items("ClusterResourceSetBinding") },
      },
    });
    const set = index.objects.addOns?.sets.items.find((each) => each.metadata?.name === name);

    if (set === undefined) throw new Error(`The index holds no ClusterResourceSet ${name}`);

    const cells = rowCells(clusterResourceSetRowOf(index, set, CAPTURE, new StatusMemo()));
    const expected = expectedOf(name);

    expect(cells.clusters.tooltip).toEqual(expected.clustersTooltip);
    expect(-cells.clusters.sort).toBeCloseTo(expected.notComplete);
    expect(
      setRowProblems(
        {
          name,
          namespace: ADD_ON_NAMESPACE,
          clusters: cells.clusters.text,
          resources: cells.resources.text,
          strategy: cells.strategy.text,
          activities: cells.activity.marks.map(({ word, state, tone }) => ({ word, state: state ?? "", tone })),
          health: cells.condition.mark?.word ?? "N/A",
          // The page draws the mark beside the word of a health alone.
          stale: cells.condition.mark !== undefined && cells.condition.stale.length > 0,
          status: cells.status.text,
        },
        expected,
      ),
    ).toEqual([]);
  });
});

describe("the list that the session reads", () => {
  const full = expectedOf("apply-failed");

  it("has no problem when each row reads as its expectation, in the default order", () => {
    expect(setListProblems(readRows(), EXPECTED)).toEqual([]);
  });

  it.each<[string, Partial<ReadClusterResourceSetRow>, string]>([
    ["the Clusters", { clusters: "2 of 2" }, 'the Clusters reads "2 of 2", expected "1 of 2"'],
    ["the Resources", { resources: "0" }, 'the Resources reads "0", expected "1"'],
    ["the Strategy", { strategy: "N/A" }, 'the Strategy reads "N/A", expected "ApplyOnce"'],
    ["the Condition", { health: "Healthy" }, 'the Condition reads "Healthy", expected "Unhealthy"'],
    ["the mark stale", { stale: true }, "the Condition is marked stale"],
    [
      "the Status",
      { status: "Failed to apply" },
      'the Status reads "Failed to apply", expected "A resource could not be applied to a workload cluster"',
    ],
    ["the activities", { activities: [] }, 'the activities reads "", expected "Idle"'],
  ])("says that %s of a row differs", (_what, change, problem) => {
    const rows = readRows().map((row) => (row.name === full.name ? { ...row, ...change } : row));

    expect(setListProblems(rows, EXPECTED)).toEqual([`${full.name}: ${problem}`]);
  });

  it("says a row that is missing, one that no object gives and one out of its place", () => {
    const [first, second, ...others] = readRows();

    expect(setListProblems([second, ...others], EXPECTED)).toEqual([`${addressOf(first.name)} is not listed`]);
    expect(setListProblems([first, second, ...others, { ...first, name: "zzz" }], EXPECTED)).toEqual([
      `${addressOf("zzz")} is listed and not expected`,
    ]);
    expect(setListProblems([second, first, ...others], EXPECTED)).toHaveLength(2);
  });

  it("keeps under a search or a chip the sets expected, in any order, and says one more and one less", () => {
    const kept = [expectedOf("stale"), expectedOf("complete")];

    expect(keptSetsProblems([addressOf("stale"), addressOf("complete")], kept)).toEqual([]);
    expect(keptSetsProblems([addressOf("complete"), addressOf("paused")], kept)).toEqual([
      `${addressOf("stale")} is not listed`,
      `${addressOf("paused")} is listed and not expected`,
    ]);
  });

  it("is sorted by its Clusters when no row comes after one that is more complete, whatever the order of two alike", () => {
    const sorted = (["unreadable", "missing", "paused", "apply-failed", "stale", "left-behind"] as const).map(
      addressOf,
    );

    expect(clustersSortProblems(sorted, EXPECTED)).toEqual([]);
    expect(clustersSortProblems([...sorted].reverse(), EXPECTED)).toEqual([
      `${addressOf("apply-failed")}, not complete in 1, comes after ${addressOf("stale")}, not complete in 0`,
      `${addressOf("missing")}, not complete in 2, comes after ${addressOf("paused")}, not complete in 1`,
    ]);
    // The default order of the list is not that of its Clusters, so the check of the session can fail.
    expect(clustersSortProblems(inTheDefaultOrder(EXPECTED), EXPECTED)).not.toEqual([]);
    expect(clustersSortProblems([addressOf("other")], EXPECTED)).toEqual([
      `${addressOf("other")} is listed and not expected`,
    ]);
  });
});

describe("the details that the session reads (SPEC-0014, 'Pull requests', 2)", () => {
  const set = expectedOf("apply-failed");
  const read: ReadClusterResourceSetDetails = {
    sections: [...CLUSTER_RESOURCE_SET_SECTIONS],
    texts: {
      metadata: "Metadata",
      status: "Status Condition Unhealthy ResourcesApplied: False",
      conditions: "Conditions ResourcesApplied False, NotApplied Paused False, NotPaused",
      events: "Events",
    },
  };

  it("have no problem with the metadata, the Status, the Conditions and the events, each once", () => {
    expect(setDetailsProblems(read, set)).toEqual([]);
  });

  it("say a section twice, one missing, the events that are not last, a health, what it rests on, and a condition", () => {
    const sections = (...names: string[]) => setDetailsProblems({ ...read, sections: names }, set);
    const wanted = "expected metadata, status, conditions, events";

    expect(sections("metadata", "status", "conditions", "conditions", "events")).toEqual([
      `apply-failed: the sections metadata, status, conditions, conditions, events, ${wanted}`,
    ]);
    expect(sections("metadata", "status", "events")).toEqual([
      `apply-failed: the sections metadata, status, events, ${wanted}`,
    ]);
    expect(sections("metadata", "events", "status", "conditions")).toHaveLength(1);
    expect(
      setDetailsProblems({ ...read, texts: { ...read.texts, status: "Healthy", conditions: "ResourcesApplied" } }, set),
    ).toEqual([
      'apply-failed: the section status does not say "Unhealthy"',
      'apply-failed: the section status does not say "ResourcesApplied: False"',
      'apply-failed: the section conditions does not say "Paused"',
    ]);
  });

  it("rest on a condition that is not written yet, and on none with its status for a set that is deleting", () => {
    expect(expectedOf("paused").restsOn).toBe("ResourcesApplied, not written yet");
    expect(expectedOf("deleting").restsOn).toBe("ResourcesApplied");
  });
});

describe("what no view shows, and what the page never asks for (SPEC-0014, 'Safety')", () => {
  it("says each marked message and each hash of a text once, those that the objects of the session hold among them", () => {
    const json = JSON.stringify(OBJECTS);

    expect(neverShownProblems("the list", "Applied, ConfigMap network-manifests")).toEqual([]);
    expect(neverShownProblems("the list", "error of the add-on: never-shown-missing never-shown-missing")).toEqual([
      "the list shows never-shown-missing",
    ]);
    expect(neverShownProblems("the details", "Hash sha256:0123ab")).toEqual(["the details shows sha256:0123ab"]);
    // Five messages and the one hash that every entry carries.
    expect(neverShownProblems("the objects", json)).toHaveLength(6);
  });

  const HOST = "https://127-0-0-1.renderer.freelens.app:9191/api-kube";
  const SETS = `/apis/addons.cluster.x-k8s.io/v1beta2/namespaces/${ADD_ON_NAMESPACE}/clusterresourcesets`;
  const request = (path: string, method = "GET"): RecordedRequest => ({ method, url: `${HOST}${path}`, at: 1 });
  const page = [
    request(SETS),
    request(`${SETS}?watch=1`),
    request(SETS.replace("clusterresourcesets", "clusterresourcesetbindings")),
    request(`/apis/cluster.x-k8s.io/v1beta2/namespaces/${ADD_ON_NAMESPACE}/clusters`),
    request(`/api/v1/namespaces/${ADD_ON_NAMESPACE}/events?fieldSelector=involvedObject.name%3Dconfigmaps`),
  ];

  it("finds nothing among the requests of the page", () => {
    expect(setsRequestProblems(page)).toEqual([]);
  });

  it.each([
    ["a write to a set", request(`${SETS}/complete`, "PATCH"), "The frame sent requests other than a GET"],
    [
      "a write to the core group",
      request(`/api/v1/namespaces/${ADD_ON_NAMESPACE}/events`, "POST"),
      "The frame sent requests other than a GET",
    ],
    ["a list of the Secrets", request(`/api/v1/namespaces/${ADD_ON_NAMESPACE}/secrets`), "The frame read a Secret"],
    ["a ConfigMap by its name", request("/api/v1/namespaces/x/configmaps/network"), "The frame read a ConfigMap"],
    ["the ConfigMaps of the whole cluster", request("/api/v1/configmaps?watch=1"), "The frame read a ConfigMap"],
    [
      "the sets at v1beta1",
      request(SETS.replace("v1beta2", "v1beta1")),
      "The frame asked for a kind of Cluster API at v1beta1",
    ],
    [
      "the KubeadmConfigs",
      request("/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/x/kubeadmconfigs"),
      "The frame asked for a KubeadmConfig",
    ],
    [
      "the KubeadmConfigTemplates",
      request("/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/x/kubeadmconfigtemplates"),
      "The frame asked for a template of the kubeadm providers",
    ],
  ])("says %s among them, with its line", (_what, planted, words) => {
    expect(setsRequestProblems([...page, planted])).toEqual([`${words}:\n${planted.method} ${planted.url}`]);
  });

  it("does not take for a ConfigMap an object of another group or a parameter that names one", () => {
    expect(configMapRequests([...page, request("/apis/example.com/v1/configmaps")])).toEqual([]);
  });
});
