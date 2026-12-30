// The catalog of the walk of the pass before a milestone review as data (SPEC-0007, "Tests", "Unit",
// `pre-review-catalog.test.ts`; P5, P7, P12): every entry with its view, its place, its state, its cluster, its way in,
// a part and a name for each screenshot; the names unique, of lower case letters, digits and hyphens, and the same at
// each call; every state of the fixtures opened by each place that the catalog lists as opened on every state; and
// every proof of the states that no walk opens a case that its file holds, or pending while its file is not there.

import { existsSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  BOOTSTRAP_NODES,
  CATALOG,
  TREE_COLUMNS as CATALOG_TREE_COLUMNS,
  CLUSTER_CLASSES_COLUMN_IDS,
  CLUSTER_CLASSES_COLUMNS,
  CLUSTER_RESOURCE_SETS_COLUMN_IDS,
  CLUSTER_RESOURCE_SETS_COLUMNS,
  CONTROL_PLANES_COLUMN_IDS,
  CONTROL_PLANES_COLUMNS,
  clusterAddressOf,
  clusterClassAddressOf,
  clusterResourceSetAddressOf,
  DEFINITIONS_ENTRY_SECONDS,
  DEMO_CLUSTER_CLASS,
  DEMO_CLUSTER_RESOURCE_SET,
  DEMO_CLUSTERS,
  DEMO_NODE_KINDS,
  drainRuleAddressOf,
  EVERY_STATE_PLACES,
  entryName,
  everyStateProblems,
  healthCheckAddressOf,
  IP_ADDRESSES_COLUMN_IDS,
  IP_ADDRESSES_COLUMNS,
  IP_ADDRESSES_STATE,
  ipAddressDetailsOf,
  lapsOf,
  MACHINE_DEPLOYMENTS_COLUMN_IDS,
  MACHINE_DEPLOYMENTS_COLUMNS,
  MACHINE_DRAIN_RULES_COLUMN_IDS,
  MACHINE_DRAIN_RULES_COLUMNS,
  MACHINE_HEALTH_CHECKS_COLUMN_IDS,
  MACHINE_HEALTH_CHECKS_COLUMNS,
  MACHINE_POOLS_COLUMN_IDS,
  MACHINE_POOLS_COLUMNS,
  MACHINE_SETS_COLUMN_IDS,
  MACHINE_SETS_COLUMNS,
  MACHINES_COLUMN_IDS,
  MACHINES_COLUMNS,
  MARKLESS_KINDS,
  machineAddressOf,
  machineDeploymentAddressOf,
  machinePoolAddressOf,
  machineSetAddressOf,
  NETWORK_ADD_ON,
  NO_MATCH_WORDS,
  NOT_OPENED,
  nodeByRole,
  nodeKindOf,
  nodePartsOf,
  ONE_VIEW_BY_DESIGN,
  OVERVIEW_COLUMN_IDS,
  OVERVIEW_LIST_TOOLBAR,
  oneViewByDesign,
  PENDING_UNTIL,
  PENDING_VIEWS,
  POOL_NODE_COUNT,
  PROVIDERS_COLUMNS,
  placeEnds,
  proofProblems,
  RULES,
  RUNTIME_EXTENSIONS_COLUMN_IDS,
  RUNTIME_EXTENSIONS_COLUMNS,
  registrationProblems,
  SECOND_LAP_FROM,
  SELECTED_NODE,
  SILENT_VIEWS,
  shotName,
  shotNames,
  statesOpenedBy,
  TOPOLOGY_STATES,
  viewName,
  WALKED_CLUSTER_CLASSES,
  WALKED_CLUSTER_RESOURCE_SETS,
  WALKED_CONTROL_PLANES,
  WALKED_DRAIN_RULES,
  WALKED_EXTENSION_CONFIGS,
  WALKED_HEALTH_CHECKS,
  WALKED_IP_ADDRESSES,
  WALKED_MACHINE_DEPLOYMENTS,
  WALKED_MACHINE_POOLS,
  WALKED_MACHINE_SETS,
  WALKED_MACHINES,
  WALKED_PROVIDER,
  walkedControlPlaneOf,
} from "../e2e/scripts/pre-review-catalog.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import {
  ACTION_CANCEL,
  ACTION_CONFIRM,
  ACTION_NAME,
  SCALE_BUTTON,
  SCALE_FIELD,
  SCALE_NOW,
} from "../integration/__tests__/actions-page";
import { BOOTSTRAP_STATE, bootstrapNodeOf, expectedBootstrapNodes } from "../integration/__tests__/bootstrap-nodes";
import {
  ONE_CLASS_STATES,
  TOPOLOGY_STATES as P15_STATES,
  QUICK_START,
  SHARED_CLASS_STATE,
} from "../integration/__tests__/cluster-class-expectations";
import {
  CLUSTER_CLASS_COLUMNS,
  CLUSTER_CLASS_SECTIONS,
  CLUSTER_CLASSES_PAGE,
  classSectionTestId,
} from "../integration/__tests__/cluster-classes-page";
import {
  CLUSTER_RESOURCE_SET_NODE_SECTIONS,
  CLUSTER_RESOURCE_SET_PANEL_SECTIONS,
  CLUSTER_RESOURCE_SET_SECTIONS,
} from "../integration/__tests__/cluster-resource-sets-checks";
import {
  ADD_ONS_SECTION,
  CLUSTER_RESOURCE_SET_COLUMNS,
  CLUSTER_RESOURCE_SETS_CHIP,
  CLUSTER_RESOURCE_SETS_PAGE,
} from "../integration/__tests__/cluster-resource-sets-page";
import { TOPOLOGY_SECTION } from "../integration/__tests__/cluster-topology-page";
import {
  CONTROL_PLANE_COLUMNS,
  CONTROL_PLANE_TEMPLATE_SECTIONS,
  CONTROL_PLANES_PAGE,
  KUBEADM_CONTROL_PLANE_SECTIONS,
  OTHER_CONTROL_PLANE_SECTIONS,
} from "../integration/__tests__/control-planes-page";
import { CREATION_IDS } from "../integration/__tests__/creation-page";
import { CLUSTER_SIDEBAR } from "../integration/__tests__/extension-pages";
import {
  DRAIN_RULE_COLUMNS,
  DRAIN_RULE_LIST,
  DRAIN_RULE_SECTIONS,
  DRAIN_RULES_CHIP,
  DRAIN_RULES_PAGE,
  HEALTH_CHECK_COLUMNS,
  HEALTH_CHECK_LIST,
  HEALTH_CHECK_SECTIONS,
  HEALTH_CHECKS_CHIP,
  HEALTH_CHECKS_PAGE,
  healthCheckSectionTestId,
  MACHINES_DRAIN_RULE_CHIP,
  MACHINES_HEALTH_CHECK_CHIP,
} from "../integration/__tests__/health-checks-page";
import {
  IP_ADDRESS_CLAIM_VIEW,
  IP_ADDRESS_COLUMNS,
  IP_ADDRESS_VIEW,
  IP_ADDRESSES_CHIP,
  IP_ADDRESSES_PAGE,
} from "../integration/__tests__/ip-addresses-page";
import {
  MACHINE_DEPLOYMENT_COLUMNS,
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_DEPLOYMENT_SECTIONS,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_SET_COLUMNS,
  MACHINE_SET_LIST,
  MACHINE_SET_SECTIONS,
  MACHINE_SETS_PAGE,
  replicaSectionTestId,
} from "../integration/__tests__/machine-deployments-page";
import { MACHINE_STATES } from "../integration/__tests__/machine-expectations";
import { MARK_ITEMS, MARK_KEYS, MARKS_ROW } from "../integration/__tests__/machine-marks-checks";
import { MACHINE_POOL_STATES } from "../integration/__tests__/machine-pool-expectations";
import {
  MACHINE_POOL_COLUMNS,
  MACHINE_POOL_SECTIONS,
  MACHINE_POOLS_PAGE,
  poolSectionTestId,
} from "../integration/__tests__/machine-pools-page";
import { MACHINE_COLUMNS, MACHINES_PAGE } from "../integration/__tests__/machines-page";
import { NODE_DOOR, NODE_DOOR_CONNECT, NODE_DOOR_LINE, NODE_PANEL } from "../integration/__tests__/node-visits-page";
import {
  hostDetailsAddress,
  hostKindOf,
  keyboardControlsOf,
  namespacesOf,
  readsAfterItsRows,
} from "../integration/__tests__/pre-review-walk";
import {
  PROVIDER_COLUMNS,
  PROVIDER_DRAWER,
  PROVIDERS_LIST,
  PROVIDERS_PAGE,
  providersAddress,
} from "../integration/__tests__/providers-page";
import {
  EXTENSION_CONFIG_COLUMNS,
  EXTENSION_CONFIG_VIEW,
  RUNTIME_EXTENSIONS_PAGE,
} from "../integration/__tests__/runtime-extensions-page";
import { TREE_CLUSTERS } from "../integration/__tests__/tree-expectations";
import { UPGRADE_FIELD, UPGRADE_NOW } from "../integration/__tests__/upgrade-page";
import { statusOf } from "../src/common/status/index";
import { buildTree, indexTree } from "../src/common/views/cluster-tree";
import { namesShown } from "../src/common/views/machine-pool-details";
import { COLUMN_TITLES, TREE_COLUMNS } from "../src/common/views/tree-cells";
import { MACHINE_POOL_DETAIL_WORDS, MACHINE_WORDS } from "../src/common/views/words";
import { SIDEBAR_ENTRIES } from "../src/renderer/pages/page-ids";
import { fixtureSet, fixtureSetWithClass, ofKind } from "./fixture-sets";
import { treeSourceOf } from "./tree-sources";

import type { Entry, NotOpened, Place, TreeRowPlace } from "../e2e/scripts/pre-review-catalog.mts";
import type { KubeObjectData } from "../src/common/status/index";
import type { ObjectNode, TreeNode } from "../src/common/views/cluster-tree";

const repository = join(import.meta.dirname, "..");

function readOf(file: string): string | undefined {
  const at = join(repository, file);

  return existsSync(at) ? readFileSync(at, "utf8") : undefined;
}

// Each entry without what P5 asks of it, by its place and its state.
function incomplete(entries: readonly Entry[]): string[] {
  return entries.flatMap((entry) => {
    const name = `${entry.place} ${entry.state}`;

    return [
      ...(viewName(entry.view).length === 0 ? [`${name}: no view`] : []),
      ...(entry.state.length === 0 ? [`${name}: no state`] : []),
      ...(entry.cluster === "demo" || entry.cluster === "definitions" ? [] : [`${name}: no cluster`]),
      ...("page" in entry.way || "hostList" in entry.way ? [] : [`${name}: no way in`]),
      ...(entry.parts.length === 0 ? [`${name}: no part`] : []),
      ...(entry.shots.length === 0 || entry.shots.some((shot) => shot.widths.length === 0)
        ? [`${name}: a screenshot with no name`]
        : []),
      ...entry.rules.filter((rule) => !RULES.includes(rule)).map((rule) => `${name}: the rule ${rule} is no rule`),
    ];
  });
}

describe("the catalog of the walk (SPEC-0007, P5)", () => {
  it("gives every entry its view, its place, its state, its cluster, its way in, a part and a name for each screenshot", () => {
    expect(CATALOG.length).toBeGreaterThan(0);
    expect(incomplete(CATALOG)).toEqual([]);

    const [entry] = CATALOG;

    expect(incomplete([{ ...entry, parts: [] }])).toEqual([`${entry.place} ${entry.state}: no part`]);
    expect(incomplete([{ ...entry, shots: [{ widths: [] }] }])).toEqual([
      `${entry.place} ${entry.state}: a screenshot with no name`,
    ]);
  });

  it("names each entry apart in the problems of its checks, the trees with every node expanded and the two nodes of no-status included", () => {
    const names = CATALOG.map(entryName);

    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(names).toContain("cluster-tree rolling-out");
    expect(names).toContain("cluster-tree rolling-out expanded");
    expect(names).toContain("node-details no-status ipaddressclaim");
    expect(names).toContain("node-details no-status ipaddress");
  });

  it("holds the entries of M1, of the Machines, of the MachineDeployments, of the MachineSets, of the MachinePools, of the control planes, of the ClusterClasses, of the health checks, of the drain rules, of the providers, of the ClusterResourceSets, of the IP addresses and of the runtime extensions on both clusters, the sidebar on the demo cluster alone, none of them a view that is pending", () => {
    expect(new Set(CATALOG.map((entry) => entry.cluster))).toEqual(new Set(["definitions", "demo"]));
    expect(new Set(CATALOG.filter((entry) => entry.place === "sidebar").map((entry) => entry.cluster))).toEqual(
      new Set(["demo"]),
    );
    expect(CATALOG.filter((entry) => viewName(entry.view) in PENDING_VIEWS)).toEqual([]);
  });

  it("gives the page of the overview its entries, which the sessions of the overview add: every state, read by the rules that its list and its parts draw, the search of its list that matches nothing, and a namespace with no Cluster (SPEC-0006, SPEC-0007, P17)", () => {
    const overview = CATALOG.filter(
      (entry) => viewName(entry.view) === "clusterPages overview" && entry.cluster === "definitions",
    );

    expect(overview.map(entryName)).toEqual([
      "overview every-state",
      "overview no-match",
      "overview empty",
      "overview holds-machine list",
    ]);
    expect(overview.every((entry) => entry.place === "overview" && entry.cluster === "definitions")).toBe(true);
    expect(overview.map((entry) => entry.way)).toEqual([
      { page: "overview", show: "all" },
      { page: "overview", show: "all" },
      { page: "overview", show: "all" },
      { page: "overview", show: "holds:Machine" },
    ]);
    expect(overview.map((entry) => entry.namespaces)).toEqual([
      "every-state",
      "every-state",
      "with-no-cluster",
      "every-state",
    ]);
    expect(overview[0]?.parts).toEqual([
      { testId: "capi-overview-panels" },
      { testId: "capi-overview-why" },
      { testId: "capi-overview-changes" },
      { testId: "capi-overview-providers" },
      { columns: ["Name", "Namespace", "Where", "Activity", "Condition", "Status", "Age"] },
    ]);
    // Each part is found once (P9): no part is an element that every row of the list draws.
    expect(overview.flatMap((entry) => entry.parts)).not.toContainEqual({ testId: "capi-overview-name" });
    expect([...(overview[0]?.rules ?? [])].sort()).toEqual(
      ["nested-links", "empty-cells", "one-line", "tooltips", "overlap", "raw-digits", "colors", "contrast"].sort(),
    );
    expect(overview[1]?.steps).toEqual([{ search: NO_MATCH_WORDS }]);
    expect(overview[1]?.rules).toEqual(["nested-links", "overlap", "empty-state"]);
    expect(shotNames()).toEqual(
      expect.arrayContaining([
        "overview-every-state.png",
        "overview-every-state-1024.png",
        "overview-every-state-1920.png",
        "overview-no-match.png",
        "overview-empty.png",
      ]),
    );
    expect(OVERVIEW_COLUMN_IDS).toEqual(["name", "namespace", "where", "activity", "condition", "status", "age"]);
  });

  it("gives the overview its entries on the demo cluster, which the walk of the demo adds once joined with the sessions of the overview: the page in the namespace of the demo, its list on the Clusters that need a look, with the parts and the rules of every state, and its entry of the sidebar, its parent expanded, with the overview open (P7, P17)", () => {
    const demo = CATALOG.filter(
      (entry) =>
        entry.cluster === "demo" &&
        ["clusterPages overview", "clusterPageMenus overview under cluster-api"].includes(viewName(entry.view)),
    );
    const every = CATALOG.find((entry) => entryName(entry) === "overview every-state");

    expect(demo.map(entryName)).toEqual(["sidebar demo overview", "overview demo"]);
    expect(demo.map((entry) => entry.way)).toEqual([{ page: "overview" }, { page: "overview" }]);
    expect(demo.map((entry) => entry.namespaces)).toEqual(["demo", "demo"]);
    expect(demo[0]?.steps).toEqual([{ expandParent: true }]);
    expect(demo[0]?.parts).toEqual([{ text: "Management Cluster" }]);
    expect(demo[0]?.rules).toEqual([]);
    expect(demo[1]?.steps).toEqual([]);
    expect(demo[1]?.parts).toEqual(every?.parts);
    expect(demo[1]?.rules).toEqual(every?.rules);
    expect(demo[1]?.judgment).toEqual(every?.judgment);
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-overview.png",
      "overview-demo.png",
      "overview-demo-1024.png",
      "overview-demo-1920.png",
      "overview-demo-list.png",
    ]);
    // The entry of the sidebar after that of the Clusters, which expands the root entry, and the page between the
    // panels and the trees, as TRY-IT.md walks them.
    const order = CATALOG.filter((entry) => entry.cluster === "demo").map(entryName);

    expect(order.indexOf("sidebar demo overview")).toBe(order.indexOf("sidebar demo clusters") + 1);
    expect(order.indexOf("overview demo")).toBe(order.indexOf("host-details demo-mp") + 1);
  });

  it("names every screenshot with lower case letters, digits and hyphens, uniquely, the same at each call (P12)", () => {
    const names = shotNames();

    expect(names.length).toBeGreaterThan(0);
    expect(names.filter((name) => !/^[a-z0-9]+(?:-[a-z0-9]+)*\.png$/.test(name))).toEqual([]);
    expect(names.filter((name, index) => names.indexOf(name) !== index)).toEqual([]);
    expect(shotNames()).toEqual(names);
    expect(names).toContain("clusters-every-state.png");
    expect(names).toContain("clusters-every-state-1024.png");
    expect(names).toContain("clusters-every-state-1920.png");
    expect(names).toContain("cluster-tree-deleting-expanded.png");
    expect(names).toContain("node-details-rolling-out-machine.png");
    expect(names).toContain("machines-every-state-1920.png");
    expect(names).toContain("machine-details-machine-states-draining.png");
    expect(names).toContain("host-details-healthy-machine.png");
    expect(names).toContain("machine-deployments-every-state-1920.png");
    expect(names).toContain("machine-deployment-details-rollout-states-on-delete.png");
    expect(names).toContain("host-details-healthy-machine-deployment.png");
    expect(names).toContain("machine-sets-every-state-1920.png");
    expect(names).toContain("machine-set-details-rolling-out-old.png");
    expect(names).toContain("host-details-healthy-machine-set.png");
    expect(names).toContain("machine-pools-every-state-1920.png");
    expect(names).toContain("machine-pool-details-machine-pool-states-many.png");
    expect(names).toContain("host-details-machine-pools-machine-pool.png");
    expect(names).toContain("cluster-classes-every-state-1920.png");
    expect(names).toContain("cluster-class-details-topology-states-full.png");
    expect(names).toContain("host-details-healthy-cluster-class.png");
    expect(names).toContain("providers-no-status-1920.png");
    expect(names).toContain("provider-details-no-status.png");
    expect(names).toContain("cluster-resource-sets-every-state-1920.png");
    expect(names).toContain("cluster-resource-set-details-provisioning.png");
    expect(names).toContain("host-details-healthy-cluster-resource-set.png");
    expect(names).toContain("machine-health-checks-every-state-1920.png");
    expect(names).toContain("machine-health-check-details-health-check-states-at-the-bound.png");
    expect(names).toContain("host-details-health-check-states-machine-health-check.png");
    expect(names).toContain("node-details-health-check-states-machine-health-check.png");
    expect(names).toContain("machine-drain-rules-every-state-1920.png");
    expect(names).toContain("machine-drain-rule-details-health-check-states-skip-monitoring.png");
    expect(names).toContain("host-details-health-check-states-machine-drain-rule.png");
    expect(names).toContain("ip-addresses-every-state-1920.png");
    expect(names).toContain("ip-address-details-ip-addresses-exhausted.png");
    expect(names).toContain("host-details-ip-addresses-ip-address-claim.png");
    expect(names).toContain("runtime-extensions-ip-addresses-1024.png");
    expect(names).toContain("extension-config-details-ip-addresses-not-discovered.png");
    expect(names).toContain("host-details-ip-addresses-extension-config.png");

    const [entry] = CATALOG;

    expect(shotNames([entry, entry]).filter((name, index, all) => all.indexOf(name) !== index)).not.toEqual([]);
    expect(shotName(entry, { part: "expanded", widths: [1024] }, 1024)).toBe(
      `${entry.place}-${entry.state}-expanded-1024.png`,
    );
  });

  it("names the entries that show one view by design by files of the catalog: the entries of the sidebar of the demo and the page that each opens, and no two files of different views (P12, P14)", () => {
    expect(ONE_VIEW_BY_DESIGN.flat().filter((file) => !shotNames().includes(file))).toEqual([]);
    expect(oneViewByDesign("sidebar-demo.png", "clusters-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-overview.png", "overview-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machines.png", "machines-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machines.png", "clusters-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-machine-deployments.png", "machine-deployments-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machine-sets.png", "machine-sets-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machine-sets.png", "machine-deployments-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-machine-pools.png", "machine-pools-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machine-pools.png", "machines-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-control-planes.png", "control-planes-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-control-planes.png", "machine-pools-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-cluster-classes.png", "cluster-classes-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-cluster-classes.png", "clusters-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-providers.png", "providers-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-providers.png", "overview-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-cluster-resource-sets.png", "cluster-resource-sets-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-cluster-resource-sets.png", "cluster-classes-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-machine-health-checks.png", "machine-health-checks-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-machine-health-checks.png", "machine-drain-rules-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-machine-drain-rules.png", "machine-drain-rules-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-ip-addresses.png", "ip-addresses-demo.png")).toBe(true);
    expect(oneViewByDesign("sidebar-demo-ip-addresses.png", "runtime-extensions-demo.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo-runtime-extensions.png", "runtime-extensions-demo.png")).toBe(true);
    expect(oneViewByDesign("overview-no-match.png", "overview-every-state.png")).toBe(false);
    expect(oneViewByDesign("sidebar-demo.png", "overview-demo.png")).toBe(false);
  });

  it("takes every screenshot that the session of the tree takes today, under its name of the catalog (P7, P12)", () => {
    const names = shotNames();

    for (const name of [
      "cluster-tree-rolling-out-expanded.png",
      "cluster-tree-deleting-expanded.png",
      "cluster-tree-no-status-expanded.png",
      "cluster-tree-deleting.png",
      "cluster-tree-no-cluster-named.png",
      "cluster-tree-address-with-no-cluster.png",
      "cluster-tree-not-found.png",
      "node-details-not-in-tree.png",
      "node-details-rolling-out-machine.png",
    ]) {
      expect(names).toContain(name);
    }
  });

  it("opens every state of the fixtures in every place that it lists as opened on every state", () => {
    expect(EVERY_STATE_PLACES).toEqual([
      "clusters",
      "cluster-details",
      "cluster-tree",
      "machines",
      "machine-deployments",
      "machine-sets",
      "machine-pools",
      "control-planes",
      "cluster-classes",
      "machine-health-checks",
      "machine-drain-rules",
      "cluster-resource-sets",
      "ip-addresses",
    ]);
    expect(everyStateProblems()).toEqual([]);
    expect(statesOpenedBy(CATALOG.find((entry) => entry.state === "every-state") as Entry).sort()).toEqual(
      SET_STATES.map((state) => state.name).sort(),
    );

    const without = CATALOG.filter((entry) => !(entry.place === "cluster-tree" && entry.state === "kamaji-sleeping"));

    expect(everyStateProblems(without)).toEqual(["The place cluster-tree does not open the state kamaji-sleeping"]);
    // The page of the Machines and that of the MachinePools, each through its one entry of every state (SPEC-0008;
    // SPEC-0010), beside those of a filter, which open one state each.
    expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "machines every-state"))).toEqual(
      SET_STATES.filter(
        (state) =>
          !["machine-states", "machine-pools", "rolling-out", "healthy", "health-check-states"].includes(state.name),
      ).map((state) => `The place machines does not open the state ${state.name}`),
    );
    // Those of the MachineDeployments and of the MachineSets, the same way (SPEC-0009).
    for (const [place, filtered] of [
      ["machine-deployments", "rollout-states"],
      ["machine-sets", "rolling-out"],
    ]) {
      expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== `${place} every-state`))).toEqual(
        SET_STATES.filter((state) => state.name !== filtered).map(
          (state) => `The place ${place} does not open the state ${state.name}`,
        ),
      );
    }
    expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "machine-pools every-state"))).toEqual(
      SET_STATES.filter((state) => state.name !== "machine-pool-states").map(
        (state) => `The place machine-pools does not open the state ${state.name}`,
      ),
    );
    // The page of the control planes the same way, beside its filter by the Cluster of healthy (SPEC-0011).
    expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "control-planes every-state"))).toEqual(
      SET_STATES.filter((state) => state.name !== "healthy").map(
        (state) => `The place control-planes does not open the state ${state.name}`,
      ),
    );
    // The page of the ClusterClasses the same way (SPEC-0012).
    expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "cluster-classes every-state"))).toEqual(
      SET_STATES.map((state) => `The place cluster-classes does not open the state ${state.name}`),
    );
    // Those of the health checks and of the drain rules, beside their filter by a Cluster and, on the first, the page
    // of health-check-states alone (SPEC-0013).
    for (const [place, others] of [
      ["machine-health-checks", ["healthy", "health-check-states"]],
      ["machine-drain-rules", ["health-check-states"]],
    ] as const) {
      expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== `${place} every-state`))).toEqual(
        SET_STATES.filter((state) => !(others as readonly string[]).includes(state.name)).map(
          (state) => `The place ${place} does not open the state ${state.name}`,
        ),
      );
    }
    // That of the ClusterResourceSets too, whose filter by a Cluster opens healthy (SPEC-0014).
    expect(
      everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "cluster-resource-sets every-state")),
    ).toEqual(
      SET_STATES.filter((state) => state.name !== "healthy").map(
        (state) => `The place cluster-resource-sets does not open the state ${state.name}`,
      ),
    );
    // That of the IP addresses, whose filter by a Cluster opens the state of the same name (SPEC-0015).
    expect(everyStateProblems(CATALOG.filter((entry) => entryName(entry) !== "ip-addresses every-state"))).toEqual(
      SET_STATES.filter((state) => state.name !== IP_ADDRESSES_STATE).map(
        (state) => `The place ip-addresses does not open the state ${state.name}`,
      ),
    );
  });

  it("opens each Cluster of the fixtures by its address, the namespace of its state and its name, which is the same", () => {
    expect(clusterAddressOf("healthy")).toBe("freelens-capi-healthy/freelens-capi-healthy");
    expect(clusterAddressOf("machine-pool-without-machines")).toBe(
      "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines",
    );
    expect(() => clusterAddressOf("nothing")).toThrow("nothing is not a state of the fixtures");
  });

  it("follows the references on healthy and deleting, and on the claim, the address and the ExtensionConfig of ip-addresses that name others, alone, and opens the panel of a Cluster on healthy, deleting and kamaji-healthy, that of a Machine on healthy and machine-states, those of a MachineDeployment and of a MachineSet on healthy, that of a MachinePool on machine-pools, those of a KubeadmControlPlane, of a ClusterClass and of a ClusterResourceSet on healthy, those of a MachineHealthCheck and of a MachineDrainRule on health-check-states, and those of an IPAddressClaim, of an IPAddress and of an ExtensionConfig on ip-addresses (P7, P10; SPEC-0008; SPEC-0009; SPEC-0010; SPEC-0011; SPEC-0012; SPEC-0013; SPEC-0014; SPEC-0015)", () => {
    const withReferences = CATALOG.filter((entry) => entry.rules.includes("references")).map(entryName);

    expect(withReferences.sort()).toEqual(
      [
        "cluster-details deleting",
        "cluster-details healthy",
        "host-details deleting",
        "host-details healthy",
        "node-details deleting not-found",
        // The details of a Machine of both states, and the panel of that of healthy (SPEC-0008).
        "machine-details healthy control-plane",
        "machine-details deleting worker",
        "host-details healthy machine",
        // The details of the MachineDeployment of both states, and the panel of that of healthy and of its MachineSet
        // (SPEC-0009).
        "machine-deployment-details healthy deployment",
        "machine-deployment-details deleting deployment",
        "host-details healthy machine-deployment",
        "host-details healthy machine-set",
        // The details of the control plane of both states and of the template of healthy, and the panel and the node of the
        // control plane of healthy (SPEC-0011).
        "control-plane-details healthy control-plane",
        "control-plane-details healthy template",
        "control-plane-details deleting control-plane",
        "host-details healthy control-plane",
        "node-details healthy kubeadmcontrolplane",
        // The details and the panel of the ClusterClass of healthy (SPEC-0012).
        "cluster-class-details healthy class",
        "host-details healthy cluster-class",
        // The details, the panel and the node of the ClusterResourceSet of healthy (SPEC-0014).
        "cluster-resource-set-details healthy",
        "host-details healthy cluster-resource-set",
        "node-details healthy cluster-resource-set",
        // The details of the claim with its address, of the address of no claim and of the ExtensionConfig that a class
        // names (SPEC-0015).
        "ip-address-details ip-addresses fulfilled",
        "ip-address-details ip-addresses other",
        "extension-config-details ip-addresses discovered",
        // On the demo cluster, the details of both Clusters, their panels and the nodes whose details the walk opens,
        // the details and the panel of the Machines that it opens, and the details of the one MachineDeployment, of the
        // one MachineSet, of the one MachinePool, of the control plane of freelens-capi-md, of the one ClusterClass, of
        // the infrastructure provider (SPEC-0016), of the one ClusterResourceSet (SPEC-0014) and of the health check of
        // the workers of freelens-capi-md (SPEC-0013).
        "cluster-details demo-md",
        "cluster-details demo-mp",
        "host-details demo-md",
        "host-details demo-mp",
        ...Object.entries(DEMO_NODE_KINDS).flatMap(([state, kinds]) =>
          kinds.map((kind) => `node-details ${state} ${kind.toLowerCase()}`),
        ),
        "machine-details demo-md worker",
        "machine-details demo-mp worker",
        "machine-details demo-md control-plane",
        "host-details demo-md machine",
        "machine-deployment-details demo-md deployment",
        "machine-set-details demo-md set",
        "machine-pool-details demo-mp pool",
        "control-plane-details demo-md control-plane",
        "cluster-class-details demo class",
        "provider-details demo",
        "cluster-resource-set-details demo",
        "machine-health-check-details demo",
      ].sort(),
    );
    const panels = (kind: string) =>
      CATALOG.filter((entry) => entry.place === "host-details" && "kind" in entry.view && entry.view.kind === kind).map(
        (entry) => entry.state,
      );

    expect(panels("Cluster")).toEqual(["healthy", "deleting", "kamaji-healthy", "demo-md", "demo-mp"]);
    expect(panels("Machine")).toEqual(["machine-states", "healthy", "demo-md"]);
    expect(panels("MachineDeployment")).toEqual(["healthy"]);
    expect(panels("MachineSet")).toEqual(["healthy"]);
    expect(panels("MachinePool")).toEqual(["machine-pools"]);
    expect(panels("KubeadmControlPlane")).toEqual(["healthy"]);
    expect(panels("ClusterClass")).toEqual(["healthy"]);
    expect(panels("ClusterResourceSet")).toEqual(["healthy"]);
    expect(panels("MachineHealthCheck")).toEqual(["health-check-states"]);
    expect(panels("MachineDrainRule")).toEqual(["health-check-states"]);
    for (const kind of ["IPAddressClaim", "IPAddress", "ExtensionConfig"]) {
      expect(panels(kind), kind).toEqual([IP_ADDRESSES_STATE]);
    }
    // The resize of a column on one entry of the page of the Clusters alone (P10).
    expect(CATALOG.filter((entry) => entry.rules.includes("resize")).map((entry) => entry.state)).toEqual([
      "every-state",
    ]);
  });
});

// The entries whose view draws no `a` and no `button`, where the rule of nested links has nothing to read: a list with
// no row and no filter, and the states that are not the happy one whose view holds a sentence alone.
const NO_CONTROL = [
  "clusters empty",
  "cluster-details not-found",
  "cluster-details address-with-no-cluster",
  "cluster-tree no-match",
  "cluster-tree address-with-no-cluster",
  "node-details not-in-tree",
  "node-details address-with-no-node",
  "machines empty",
  "machine-details not-found",
  "machine-details address-with-no-machine",
  "machine-deployments empty",
  "machine-deployment-details not-found",
  "machine-deployment-details address-with-no-deployment",
  "machine-sets empty",
  "machine-set-details not-found",
  "machine-set-details address-with-no-set",
  "machine-pools empty",
  "machine-pool-details not-found",
  "machine-pool-details address-with-no-pool",
  "control-planes empty",
  "control-plane-details not-found",
  "control-plane-details address-with-no-control-plane",
  "cluster-classes empty",
  "cluster-class-details not-found",
  "cluster-class-details address-with-no-class",
  "providers no-match",
  "provider-details not-found",
  "cluster-resource-sets empty",
  "cluster-resource-set-details not-found",
  "cluster-resource-set-details address-with-no-set",
  "machine-health-checks empty",
  "machine-health-check-details not-found",
  "machine-health-check-details address-with-no-check",
  "machine-drain-rules empty",
  "machine-drain-rule-details not-found",
  "machine-drain-rule-details address-with-no-rule",
  // The demo has no drain rule, so the page says so (SPEC-0013, "The states that are not the happy one").
  "machine-drain-rules demo",
  "ip-addresses empty",
  "ip-address-details not-found",
  "ip-address-details address-with-no-claim",
  "extension-config-details not-found",
  "extension-config-details address-with-no-extension",
  // On the demo cluster both pages are empty (SPEC-0015, "In Freelens, and with the real project").
  "ip-addresses demo",
  "runtime-extensions demo",
];

// The details of the state of SPEC-0015 whose references the walk follows, by the part of their screenshot.
const WITH_REFERENCES_OF_IPAM = ["fulfilled", "other", "discovered"];

// The entries of the details of a node that draw no mark: a node that is not found has no status, and the health of
// an IPAddress is N/A (`tree-expectations.ts`).
const NO_MARK = [
  "node-details deleting not-found",
  "node-details no-status ipaddress",
  "node-details bootstrap-content kubeadmconfigtemplate",
];

// The details of a template, whose kind has no status, draw no mark either (SPEC-0011, P13).
const TEMPLATES = ["control-plane-details machine-states template", "control-plane-details healthy template"];

// The state of the fixtures captured from the template of each workload cluster of the demo.
const DEMO_FIXTURES: Readonly<Record<string, string>> = { "demo-md": "healthy", "demo-mp": "machine-pools" };

// The nodes of the objects of the tree of the Cluster of a state of the fixtures, in the order of the tree.
function objectNodesOf(state: string): ObjectNode[] {
  const name = TREE_CLUSTERS[state];
  const source = treeSourceOf(fixtureSetWithClass(state) as unknown as KubeObjectData[], {
    cluster: { namespace: name, name },
  });
  const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);
  const nodes: ObjectNode[] = [];
  const walk = (node: TreeNode) => {
    if (node.form === "object") nodes.push(node);
    for (const child of node.children) walk(child);
  };

  if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
  walk(outcome.tree.root);
  return nodes;
}

// The rows of the tree of the Cluster of a state of the fixtures, every node expanded, in the order of the tree, each
// with the id of its node and its level, from 1 for the Cluster, as the walk reads them in the frame.
function rowsOf(state: string): TreeRowPlace[] {
  const name = TREE_CLUSTERS[state];
  const source = treeSourceOf(fixtureSetWithClass(state) as unknown as KubeObjectData[], {
    cluster: { namespace: name, name },
  });
  const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);
  const rows: TreeRowPlace[] = [];
  const walk = (node: TreeNode, level: number) => {
    rows.push({ id: node.id, level });
    for (const child of node.children) walk(child, level + 1);
  };

  if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
  walk(outcome.tree.root, 1);
  return rows;
}

// Whether the objects of a kind have no status, and so no mark in their details, as the model of the status reads the
// nodes of the tree of the fixtures captured from the template of a workload cluster of the demo, each with the role
// that the tree gives it.
function markless(state: string, kind: string): boolean {
  const nodes = objectNodesOf(DEMO_FIXTURES[state] ?? state).filter((node) => node.kind === kind);

  return (
    nodes.length > 0 &&
    nodes.every((node) => statusOf(node.object, { now: 0, role: node.role }).health.health === "none")
  );
}

// The places of the details that open over the page of a kind, not those of a provider, which is no object of one
// (SPEC-0016).
const DETAILS_OF_A_PAGE: readonly string[] = [
  "cluster-details",
  "machine-details",
  "machine-deployment-details",
  "machine-set-details",
  "machine-pool-details",
  "control-plane-details",
  "cluster-class-details",
  "cluster-resource-set-details",
  "machine-health-check-details",
  "machine-drain-rule-details",
  "ip-address-details",
  "extension-config-details",
];

// The rules that an entry carries, written from the column "Entries" of P10 and from P11, apart from the catalog: every
// entry is read for overlap and overflow, and for nested links where its view draws a control; the page of every state
// and each tree of a state for the rules of a list; the details of a Cluster, the panel and the details of an object of
// the tree for the rules of the details, with the colors and the contrast of their marks; the references on `healthy`
// and `deleting`; the resize on the page of every state alone; and the empty state where a filter matches nothing or
// the list holds nothing.
function rulesOf(entry: Entry): string[] {
  const name = `${entry.place} ${entry.state}`;
  const part = entry.shots[0]?.part;
  // An object of the demo is read as an object of a state of the fixtures.
  const ofState = SET_STATES.some((state) => state.name === entry.state) || entry.cluster === "demo";
  const rules = new Set<string>(["overlap"]);

  // The sidebar is the host's: no rule of P10 reads it (P7).
  if (entry.place === "sidebar") return [];
  const add = (...each: string[]) => {
    for (const rule of each) rules.add(rule);
  };

  if (!NO_CONTROL.includes(name)) add("nested-links");
  if (entry.place === "clusters" && entry.state === "every-state") {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast", "resize");
  }
  // The page of the Clusters in the namespace of the demo, and under the chip of the ClusterClass of healthy
  // (SPEC-0012, P4), with no resize.
  if (entry.place === "clusters" && ["demo", "healthy"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  if (entry.place === "cluster-tree" && ofState)
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  // The page of the Machines with every Machine, with the filter of P2 on a Cluster, with that by the MachinePool of
  // machine-pools, by the MachineDeployment of rolling-out (SPEC-0009, P10), by the control plane of healthy
  // (SPEC-0011, P11), by a health check and by a drain rule of health-check-states (SPEC-0013, P8), and in the
  // namespace of the demo, whose list draws cells and marks, with no resize, which runs on
  // the page of the Clusters alone (SPEC-0008; SPEC-0010).
  if (
    entry.place === "machines" &&
    [
      "every-state",
      "machine-states",
      "machine-pools",
      "rolling-out",
      "healthy",
      "health-check-states",
      "demo",
      "demo-md",
    ].includes(entry.state)
  ) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The pages of the MachineDeployments and of the MachineSets, the same way, each with the filter on a Cluster
  // (SPEC-0009).
  if (entry.place === "machine-deployments" && ["every-state", "rollout-states", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  if (entry.place === "machine-sets" && ["every-state", "rolling-out", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The page of the MachinePools, the same way (SPEC-0010).
  if (entry.place === "machine-pools" && ["every-state", "machine-pool-states", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The page of the control planes, the same way, with its filter by the Cluster of healthy (SPEC-0011).
  if (entry.place === "control-planes" && ["every-state", "healthy", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The page of the ClusterClasses, the same way (SPEC-0012).
  if (entry.place === "cluster-classes" && ["every-state", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The page of the providers, whose rows are those of the cluster and no object of a state (SPEC-0016, P12).
  if (entry.place === "providers" && ["no-status", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The page of the ClusterResourceSets, the same way, and with its filter on the Cluster of healthy (SPEC-0014).
  if (entry.place === "cluster-resource-sets" && ["every-state", "healthy", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The page of the health checks, the same way, with its filter on the Cluster of healthy and with the checks of
  // health-check-states alone; and that of the drain rules, whose rows draw no mark, since the kind has no status, and
  // which the demo has none of (SPEC-0013, P2, P9).
  if (
    entry.place === "machine-health-checks" &&
    ["every-state", "healthy", "health-check-states", "demo"].includes(entry.state)
  ) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  if (entry.place === "machine-drain-rules" && ["every-state", "health-check-states"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits");
  }
  // The page of the IP addresses, the same way, and with its filter on the Cluster of ip-addresses, and that of the
  // runtime extensions with the seven ExtensionConfigs (SPEC-0015).
  if (
    (entry.place === "ip-addresses" && ["every-state", "ip-addresses"].includes(entry.state)) ||
    (entry.place === "runtime-extensions" && entry.state === "ip-addresses")
  ) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  // The overview of every state, and that of the demo, whose list and parts draw cells and marks (SPEC-0006; P17).
  if (entry.place === "overview" && ["every-state", "holds-machine", "demo"].includes(entry.state)) {
    add("empty-cells", "one-line", "tooltips", "raw-digits", "colors", "contrast");
  }
  if (["host-details", "provider-details", ...DETAILS_OF_A_PAGE].includes(entry.place) && ofState) {
    add("empty-rows", "raw-digits");
    if (
      !TEMPLATES.includes(`${name} ${part}`) &&
      entry.place !== "machine-drain-rule-details" &&
      part !== "machine-drain-rule"
    ) {
      add("colors", "contrast");
    }
  }
  // The confirmation of an action, whose rows are those of the details and which draws no mark (SPEC-0018).
  if (entry.place === "action") add("empty-rows", "raw-digits");
  if (entry.place === "node-details" && ofState) {
    add("empty-rows", "raw-digits");
    const step = entry.steps.find((each) => "nodeOf" in each);
    const kind = step !== undefined && "nodeOf" in step ? step.nodeOf : "";

    if (!NO_MARK.includes(`${name} ${part}`) && !(entry.cluster === "demo" && markless(entry.state, kind))) {
      add("colors", "contrast");
    }
  }
  const details = ["host-details", "node-details", ...DETAILS_OF_A_PAGE].includes(entry.place);

  if (details && (entry.state === "healthy" || entry.state === "deleting")) {
    add("references");
  }
  // Those that name other objects, over their pages: the state that holds them is neither of the two (SPEC-0015).
  if (
    ["ip-address-details", "extension-config-details"].includes(entry.place) &&
    WITH_REFERENCES_OF_IPAM.includes(part ?? "")
  ) {
    add("references");
  }
  if ((details || entry.place === "provider-details") && entry.cluster === "demo") {
    add("references");
  }
  // The page of the Machines with no Machine, and those of the MachineDeployments, of the MachineSets, of the
  // MachinePools, of the control planes, of the ClusterClasses, of the ClusterResourceSets, of the health checks, of the
  // drain rules and of the IP addresses with none, say so in words of their own, which their part finds, and not in those
  // of the host, which the rule of the empty state reads
  // (SPEC-0008, "Notes and deviations").
  if (
    (entry.state === "empty" &&
      ![
        "machines",
        "machine-deployments",
        "machine-sets",
        "machine-pools",
        "control-planes",
        "cluster-classes",
        "cluster-resource-sets",
        "machine-health-checks",
        "machine-drain-rules",
        "ip-addresses",
      ].includes(entry.place)) ||
    entry.state === "no-match"
  ) {
    add("empty-state");
  }
  // The keyboard path, on one entry of each place on the demo cluster, those of `freelens-capi-md`, but the sidebar and
  // the overview, whose controls P11 does not name (P11): the page of the Machines in the namespace of the demo, the
  // details of its control plane Machine, and none on the panel of a Machine, whose place has the panel of the Cluster;
  // the pages of the MachineDeployments and of the MachineSets, and the details of the one object of each (SPEC-0009);
  // the page of the MachinePools, and the details of the pool of `freelens-capi-mp` (SPEC-0010); the page of the
  // control planes, and the details of that of `freelens-capi-md` (SPEC-0011); the page of the ClusterClasses, and the
  // details of the one class of the demo (SPEC-0012); the page of the providers, and the details of the infrastructure
  // provider (SPEC-0016); the page of the ClusterResourceSets, and the details of the one set of the demo
  // (SPEC-0014); and the page of the health checks, and the details of that of the workers of `freelens-capi-md`
  // (SPEC-0013), but not the page of the drain rules, which draws no control with no rule.
  if (
    entry.cluster === "demo" &&
    (entry.place === "clusters" ||
      (entry.place === "machines" && entry.state === "demo") ||
      entry.place === "machine-deployments" ||
      entry.place === "machine-deployment-details" ||
      entry.place === "machine-sets" ||
      entry.place === "machine-set-details" ||
      entry.place === "machine-pools" ||
      entry.place === "machine-pool-details" ||
      entry.place === "control-planes" ||
      entry.place === "control-plane-details" ||
      entry.place === "cluster-classes" ||
      entry.place === "cluster-class-details" ||
      entry.place === "providers" ||
      entry.place === "provider-details" ||
      entry.place === "cluster-resource-sets" ||
      entry.place === "cluster-resource-set-details" ||
      entry.place === "machine-health-checks" ||
      entry.place === "machine-health-check-details" ||
      (entry.state === "demo-md" &&
        ((["cluster-details", "host-details"].includes(entry.place) && part === undefined) ||
          (entry.place === "cluster-tree" && part === undefined) ||
          (entry.place === "node-details" && part === "cluster") ||
          (entry.place === "machine-details" && part === "control-plane"))))
  ) {
    add("keyboard");
  }
  return [...rules].sort();
}

describe("the end of each place in the walk (SPEC-0007, P4, F7)", () => {
  it("divides the seconds but those of the last entry by what the entries take, each place after the ones before it", () => {
    const entries = [{ place: "clusters" }, { place: "machines" }, { place: "clusters" }] as const;

    // 80 seconds for entries that take 40: 10 of them the two of the page of the Clusters.
    expect([...placeEnds(entries, { clusters: 5, machines: 30 }, 110, 30)]).toEqual([
      ["clusters", 20],
      ["machines", 80],
    ]);
    // The same by their number: two of the three.
    expect([...placeEnds(entries, "by number", 120, 30)]).toEqual([
      ["clusters", 60],
      ["machines", 90],
    ]);
  });
});

// The seconds that the places of a session of the walk share, as its file writes them: those of a lap of the walk on
// the cluster of the definitions, or those of the walk on the demo cluster.
function placesSecondsOf(file: string, name = "PLACES_SECONDS"): number {
  return Number(new RegExp(`^const ${name} = (\\d+);$`, "m").exec(readOf(file) ?? "")?.[1]);
}

describe("the two laps of the walk on the cluster of the definitions (SPEC-0007, P6; SPEC-0013)", () => {
  const placesOf = (entries: readonly Pick<Entry, "place">[]) => entries.map((entry) => entry.place);

  it("split the entries at the first of the page of the Machines, a place whole in the lap where it comes first, in the order given", () => {
    expect(SECOND_LAP_FROM).toBe("machines");

    const [first, second] = lapsOf([
      { place: "clusters" },
      { place: "host-details" },
      { place: "machines" },
      { place: "host-details" },
      { place: "machine-pools" },
      { place: "clusters" },
      { place: "machines" },
    ]);

    // The panel of a Machine comes after the page of the Machines, and its place before it.
    expect(placesOf(first)).toEqual(["clusters", "host-details", "host-details", "clusters"]);
    expect(placesOf(second)).toEqual(["machines", "machine-pools", "machines"]);
  });

  it("are one lap alone with no entry of the page of the Machines, and with that page first, and none with no entry", () => {
    expect(lapsOf([{ place: "clusters" }, { place: "machine-pools" }]).map(placesOf)).toEqual([
      ["clusters", "machine-pools"],
      [],
    ]);
    expect(lapsOf([{ place: "machines" }, { place: "clusters" }]).map(placesOf)).toEqual([
      [],
      ["machines", "clusters"],
    ]);
    expect(lapsOf([])).toEqual([[], []]);
  });

  it("hold each entry of the catalog once, both laps with entries, and no place in both", () => {
    const entries = CATALOG.filter((entry) => entry.cluster === "definitions");
    const [first, second] = lapsOf(entries);
    const shared = new Set(placesOf(first));

    expect(first.length).toBeGreaterThan(0);
    expect(second.length).toBeGreaterThan(0);
    expect([...first, ...second].map(entryName).sort()).toEqual(entries.map(entryName).sort());
    expect(placesOf(second).filter((place) => shared.has(place))).toEqual([]);
    expect(second[0]?.place).toBe(SECOND_LAP_FROM);
  });

  // The session of the walk, read as text: it drives Freelens, which no unit case starts.
  it("have between them one apply, which the walk makes with the cluster disconnected and its session of the scripts closed, after the check of Safety of the first lap, and after which it reads the versions again and counts the places from the start", () => {
    const session = readOf("integration/__tests__/pre-review.tests.ts") ?? "";
    const between = session.slice(session.indexOf("const appliesAgain = "), session.indexOf("for (const [index, {"));
    const at = [
      "await driving;",
      "if (environmentFailure !== undefined) return;",
      'environmentFailure = "',
      "safetyOf(firstLap)",
      "await disconnectKindCluster(session);",
      "cluster.close();",
      "await applyEveryState();",
      "cluster = await openDefinitions();",
      "before = versionsOfFixtures();",
      "frame = await openKindCluster(session);",
      "walkStarted = undefined;",
      "environmentFailure = undefined;",
      "expect(problems).toEqual([]);",
    ].map((step) => between.indexOf(step));

    expect(at).not.toContain(-1);
    expect(at).toEqual([...at].sort((one, other) => one - other));
    expect(session.split("applyEveryState(")).toHaveLength(2);
    expect(session).toContain("if (index > 0) appliesAgain();");
  });
});

describe("the ends of the places on the cluster of the definitions (SPEC-0007, P4, F7)", () => {
  const file = "integration/__tests__/pre-review.tests.ts";
  const [first, second] = lapsOf(CATALOG.filter((entry) => entry.cluster === "definitions"));

  // One and a half times, as on the demo cluster, since each lap has the window of an apply of its own (SPEC-0013,
  // "Notes and deviations").
  it.each([
    ["the first lap", first, placesSecondsOf(file)],
    ["the second lap", second, placesSecondsOf(file, "SECOND_PLACES_SECONDS")],
  ] as const)(
    "give the entries of %s up to each place one and a half times what they take at least, and the last entry its seconds",
    (_, entries, shared) => {
      const ends = placeEnds(entries, DEFINITIONS_ENTRY_SECONDS, shared, 30);

      expect(shared).toBeGreaterThan(0);
      expect([...ends.keys()]).toEqual([...new Set(entries.map((entry) => entry.place))]);

      let taken = 0;

      for (const [place, end] of ends) {
        taken +=
          entries.filter((entry) => entry.place === place).length * (DEFINITIONS_ENTRY_SECONDS[place] ?? Number.NaN);
        expect(end, `the end of ${place}, the entries up to it taking ${taken} s`).toBeGreaterThanOrEqual(1.5 * taken);
      }
      expect(Math.max(...ends.values())).toBeLessThanOrEqual(shared - 30);
    },
  );

  it("refuse a place whose entries have no seconds", () => {
    expect(() => placeEnds(first, { clusters: 9 }, placesSecondsOf(file), 30)).toThrow(
      /^No seconds of an entry of the place /,
    );
  });
});

describe("the ends of the places on the demo cluster (SPEC-0007, F7; SPEC-0017)", () => {
  const entries = CATALOG.filter((entry) => entry.cluster === "demo");
  const shared = placesSecondsOf("integration/__tests__/pre-review-real.tests.ts");
  const ends = placeEnds(entries, "by number", shared, 30);

  it("give the entries up to each place one and a half times what they took at most, the details of the nodes with the link of the events that the walk follows for each, and the last entry its seconds", () => {
    const nodes = entries.filter((entry) => entry.place === "node-details");

    expect(shared).toBeGreaterThan(0);
    // The entries that follow a link of the events: each has the section and follows its references.
    expect(
      nodes.filter(
        (entry) =>
          entry.rules.includes("references") &&
          entry.parts.some((part) => "testId" in part && part.testId === "capi-details-section-events"),
      ),
    ).toEqual(nodes);
    expect([...ends.keys()]).toEqual([...new Set(entries.map((entry) => entry.place))]);

    let taken = 0;

    for (const [place, end] of ends) {
      // 209 seconds for the 25 nodes before the link, which takes 1.6 of a node, 7 for each place of the ClusterClasses,
      // which took them together (SPEC-0012), and 31 for any other place, those of the ClusterResourceSets, of the
      // health checks, of the drain rules and the two pages of SPEC-0015 among them, which are not measured yet.
      taken += place === "node-details" ? (209 / 25 + 1.6) * nodes.length : place.startsWith("cluster-class") ? 7 : 31;
      expect(end, `the end of ${place}, the entries up to it taking ${taken} s`).toBeGreaterThanOrEqual(1.5 * taken);
    }
    expect(Math.max(...ends.values())).toBeLessThanOrEqual(shared - 30);
  });
});

describe("the details of the nodes that the walk opens (SPEC-0007, P7)", () => {
  it("open a Machine of rolling-out, the IPAddressClaim of no-status and its address, the node of deleting that is not found, a Machine of remediation, the control plane of kamaji-healthy, the draining Machine of machine-states by its address, the MachineDeployment of rolling-out and its current MachineSet by theirs, the MachinePool of machine-pool-states that scales up by its own, the KubeadmControlPlane of healthy, the ClusterClass of topology-states with every section by its own, the MachineHealthCheck of health-check-states at its bound by its own, the ClusterResourceSet of healthy by its own, and the nodes of the bootstrap kinds of bootstrap-content by theirs", () => {
    expect(
      CATALOG.filter((entry) => entry.place === "node-details" && entry.window).map(
        (entry) => `${entry.state} ${JSON.stringify(entry.steps)} ${entry.shots.map((shot) => shot.part).join(" ")}`,
      ),
    ).toEqual([
      'rolling-out [{"nodeOf":"Machine"}] machine',
      'no-status [{"nodeOf":"IPAddressClaim"}] ipaddressclaim',
      'no-status [{"nodeOf":"IPAddress"}] ipaddress',
      'deleting [{"nodeNotFound":true}] not-found',
      'remediation [{"nodeOf":"Machine"}] machine',
      'kamaji-healthy [{"nodeOf":"KamajiControlPlane"}] kamajicontrolplane',
      "machine-states [] machine-draining",
      "rolling-out [] machine-deployment",
      "rolling-out [] machine-set",
      "machine-pool-states [] machine-pool-scaling-up",
      'healthy [{"nodeOf":"KubeadmControlPlane"}] kubeadmcontrolplane',
      "topology-states [] cluster-class-full",
      "health-check-states [] machine-health-check",
      "healthy [] cluster-resource-set",
      "bootstrap-content [] kubeadmconfig-ready",
      "bootstrap-content [] kubeadmconfig-failed",
      "bootstrap-content [] kubeadmconfig-waiting",
      "bootstrap-content [] kubeadmconfigtemplate",
    ]);
  });

  it('photograph the list of the overview with the filter of the Clusters that hold a Machine, by its address, at its list, as the check of the themes of SPEC-0006 photographed it (SPEC-0006, "Manual verification"; P12)', () => {
    const holds = CATALOG.filter((entry) => entry.place === "overview" && entry.state === "holds-machine");

    expect(holds.map((entry) => entry.way)).toEqual([{ page: "overview", show: "holds:Machine" }]);
    expect(holds.flatMap((entry) => entry.shots.map((shot) => shotName(entry, shot, 1280)))).toEqual([
      "overview-holds-machine-list.png",
    ]);
    expect(holds.flatMap((entry) => entry.shots.map((shot) => shot.keep))).toEqual([
      { selector: OVERVIEW_LIST_TOOLBAR, by: "start" },
    ]);
  });

  it("photograph the list of the Clusters that need a look, below the fold of the overview, from its toolbar at the top of the window, on the cluster of the definitions and on the demo cluster, the entry keeping its name, and so the search that matches nothing, its words and its count above the empty state (P12)", () => {
    const lists = CATALOG.flatMap((entry) =>
      entry.shots
        .filter((shot) => shot.keep?.selector === OVERVIEW_LIST_TOOLBAR)
        .map(
          (shot) =>
            `${entryName(entry)}: ${shotName(entry, shot, 1280)} ${JSON.stringify(shot.widths)} ${shot.keep?.by}`,
        ),
    );

    expect(lists).toEqual([
      "overview every-state: overview-every-state-list.png [1280] start",
      "overview no-match: overview-no-match.png [1280] start",
      "overview holds-machine list: overview-holds-machine-list.png [1280] start",
      "overview demo: overview-demo-list.png [1280] start",
    ]);
    // The toolbar of the list of the host, its head, and not the list, which is taller than the page at 900 px.
    expect(OVERVIEW_LIST_TOOLBAR).toBe('[data-testid="capi-overview-page"] .ItemListLayout > .header');
  });

  it("keep, in each screenshot of the details of a node that the walk selects, the list of the tree at that node, which the page brings into view, and in no other screenshot of the tree (P12)", () => {
    // A node selected by a step, or by the address of the tree that names it, as the draining Machine of machine-states
    // is (SPEC-0008); the address of a node that is not there, a state that is not the happy one, selects none.
    const selects = (entry: Entry) =>
      entry.steps.some((step) => "nodeOf" in step || "nodeNotFound" in step) ||
      (entry.window && "page" in entry.way && entry.way.page === "cluster-tree" && entry.way.details !== undefined);
    const kept = (entry: Entry) =>
      entry.shots.every((shot) => shot.keep?.selector === SELECTED_NODE && shot.keep.by === "page");

    expect(CATALOG.filter((entry) => entry.place === "node-details" && selects(entry) && !kept(entry))).toEqual([]);
    expect(
      CATALOG.filter(
        (entry) =>
          (entry.place === "cluster-tree" || (entry.place === "node-details" && !selects(entry))) &&
          entry.shots.some((shot) => shot.keep !== undefined),
      ).map(entryName),
    ).toEqual([]);
    expect(CATALOG.filter((entry) => entry.place === "node-details" && selects(entry))).toHaveLength(43);
  });
});

describe("the rules that the catalog gives each entry (SPEC-0007, P10, P11)", () => {
  it("give each kind of entry the rules of P10 that its column Entries names, and no other", () => {
    const differ = CATALOG.filter((entry) => [...entry.rules].sort().join(" ") !== rulesOf(entry).join(" ")).map(
      (entry) => `${entry.place} ${entry.state} ${entry.shots[0]?.part ?? ""}: ${[...entry.rules].sort().join(" ")}`,
    );

    expect(differ).toEqual([]);
    // Each kind of entry is there to be pinned.
    expect(CATALOG.filter((entry) => NO_CONTROL.includes(`${entry.place} ${entry.state}`)).length).toBe(
      NO_CONTROL.length,
    );
    expect(
      CATALOG.filter((entry) => NO_MARK.includes(`${entry.place} ${entry.state} ${entry.shots[0]?.part}`)).length,
    ).toBe(NO_MARK.length);
    expect(CATALOG.filter((entry) => TEMPLATES.includes(entryName(entry))).length).toBe(TEMPLATES.length);
  });
});

describe("the registrations against the catalog (SPEC-0007, P5)", () => {
  const panel = CATALOG.find((entry) => entry.place === "host-details") as Entry;
  const page = CATALOG.find((entry) => entry.place === "clusters") as Entry;
  const twoVersions = ["cluster.x-k8s.io/v1beta2", "cluster.x-k8s.io/v1beta1"];
  const oneVersion = ["cluster.x-k8s.io/v1beta2"];

  it("tell a panel of one version from one of two versions that start with it, each the first of its versions", () => {
    const fields = {
      clusterPages: [{ id: "clusters" }],
      kubeObjectDetailItems: [
        { kind: "Cluster", apiVersions: twoVersions },
        { kind: "Cluster", apiVersions: oneVersion },
      ],
    };
    const catalog = [
      page,
      { ...panel, view: { field: "kubeObjectDetailItems", kind: "Cluster", apiVersions: twoVersions } },
      { ...panel, view: { field: "kubeObjectDetailItems", kind: "Cluster", apiVersions: oneVersion } },
    ] as Entry[];

    expect(registrationProblems(fields, catalog, {})).toEqual([]);
  });

  // The section on a Node of the host, which no cluster of the walk shows (SPEC-0023, P2).
  const nodePanel = { kubeObjectDetailItems: [{ kind: "Node", apiVersions: ["v1"] }] };
  const NODE_VIEW = "kubeObjectDetailItems Node v1";

  it("ask no entry of a view listed as silent, which is that of a Node alone, and fail on it when it is not listed", () => {
    expect(Object.keys(SILENT_VIEWS)).toEqual([NODE_VIEW]);
    expect(registrationProblems(nodePanel, [], {})).toEqual([]);
    expect(registrationProblems(nodePanel, [], {}, {})).toEqual([`The registration ${NODE_VIEW} has no entry`]);
  });

  it("fail on a view that has an entry and is still listed as silent", () => {
    const entry = {
      ...panel,
      view: { field: "kubeObjectDetailItems", kind: "Node", apiVersions: ["v1"] },
    } as unknown as Entry;

    expect(registrationProblems(nodePanel, [entry], {}, { [NODE_VIEW]: "no Node" })).toEqual([
      `The registration ${NODE_VIEW} has an entry and is still listed as silent: no Node`,
    ]);
  });

  it("fail on a view listed as pending that is not registered any longer", () => {
    expect(
      registrationProblems({ clusterPages: [{ id: "clusters" }] }, [page], { "clusterPageMenus gone": "later" }),
    ).toEqual(["The view clusterPageMenus gone is listed as pending and is not registered"]);
  });

  it("list no view as pending, the views of M1 opened by the session of the walk of the demo, and the pages of the Machines, of the MachineDeployments, of the MachineSets, of the MachinePools, of the control planes, of the ClusterClasses, of the health checks, of the drain rules, of the ClusterResourceSets, of the IP addresses, of the runtime extensions and of the providers, their entries of the sidebar and the panels of all but the last by the entries of the pull requests of their sessions (SPEC-0008; SPEC-0009; SPEC-0010; SPEC-0011; SPEC-0012; SPEC-0013; SPEC-0014; SPEC-0015; SPEC-0016)", () => {
    expect(readOf(PENDING_UNTIL)).toBeDefined();
    expect(Object.keys(PENDING_VIEWS)).toEqual([]);
    const clustersOf = (view: string) =>
      new Set(CATALOG.filter((entry) => viewName(entry.view) === view).map((entry) => entry.cluster));

    // The page and the panel on both clusters, the entry of the sidebar on the demo cluster alone (P7).
    expect(clustersOf("clusterPages machines")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2")).toEqual(
      new Set(["definitions", "demo"]),
    );
    expect(clustersOf("clusterPageMenus machines under cluster-api")).toEqual(new Set(["demo"]));
    // The pages of the MachineDeployments and of the MachineSets on both, their panels on the cluster of the
    // definitions, their entries on the demo (SPEC-0009).
    for (const [page, kind] of [
      ["machine-deployments", "MachineDeployment"],
      ["machine-sets", "MachineSet"],
    ]) {
      expect(clustersOf(`clusterPages ${page}`), page).toEqual(new Set(["definitions", "demo"]));
      expect(clustersOf(`kubeObjectDetailItems ${kind} cluster.x-k8s.io/v1beta2`), kind).toEqual(
        new Set(["definitions"]),
      );
      expect(clustersOf(`clusterPageMenus ${page} under workers`), page).toEqual(new Set(["demo"]));
    }
    // The page of the MachinePools on both, its panel on the cluster of the definitions, its entry on the demo (SPEC-0010).
    expect(clustersOf("clusterPages machine-pools")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("kubeObjectDetailItems MachinePool cluster.x-k8s.io/v1beta2")).toEqual(new Set(["definitions"]));
    expect(clustersOf("clusterPageMenus machine-pools under workers")).toEqual(new Set(["demo"]));
    // The page of the control planes on both, its panel on the cluster of the definitions, its entry on the demo
    // (SPEC-0011).
    expect(clustersOf("clusterPages control-planes")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("kubeObjectDetailItems KubeadmControlPlane controlplane.cluster.x-k8s.io/v1beta2")).toEqual(
      new Set(["definitions"]),
    );
    expect(clustersOf("clusterPageMenus control-planes under cluster-api")).toEqual(new Set(["demo"]));
    // The page of the ClusterClasses on both, its panel on the cluster of the definitions, its entry on the demo
    // (SPEC-0012).
    expect(clustersOf("clusterPages cluster-classes")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("kubeObjectDetailItems ClusterClass cluster.x-k8s.io/v1beta2")).toEqual(new Set(["definitions"]));
    expect(clustersOf("clusterPageMenus cluster-classes under platform")).toEqual(new Set(["demo"]));
    // The page of the providers on both, its entry on the demo (SPEC-0016, P12).
    expect(clustersOf("clusterPages providers")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("clusterPageMenus providers under platform")).toEqual(new Set(["demo"]));
    // The page of the ClusterResourceSets, its panel and its entry the same way (SPEC-0014).
    expect(clustersOf("clusterPages cluster-resource-sets")).toEqual(new Set(["definitions", "demo"]));
    expect(clustersOf("kubeObjectDetailItems ClusterResourceSet addons.cluster.x-k8s.io/v1beta2")).toEqual(
      new Set(["definitions"]),
    );
    expect(clustersOf("clusterPageMenus cluster-resource-sets under platform")).toEqual(new Set(["demo"]));
    // Those of the health checks and of the drain rules, the same way (SPEC-0013).
    for (const [page, kind] of [
      ["machine-health-checks", "MachineHealthCheck"],
      ["machine-drain-rules", "MachineDrainRule"],
    ]) {
      expect(clustersOf(`clusterPages ${page}`), page).toEqual(new Set(["definitions", "demo"]));
      expect(clustersOf(`kubeObjectDetailItems ${kind} cluster.x-k8s.io/v1beta2`), kind).toEqual(
        new Set(["definitions"]),
      );
      expect(clustersOf(`clusterPageMenus ${page} under machine-rules`), page).toEqual(new Set(["demo"]));
    }
    // The pages of the IP addresses and of the runtime extensions, the panels of their three kinds and their entries the
    // same way (SPEC-0015).
    for (const page of ["ip-addresses", "runtime-extensions"]) {
      expect(clustersOf(`clusterPages ${page}`), page).toEqual(new Set(["definitions", "demo"]));
      expect(clustersOf(`clusterPageMenus ${page} under platform`), page).toEqual(new Set(["demo"]));
    }
    for (const kind of [
      "IPAddressClaim ipam.cluster.x-k8s.io/v1beta2",
      "IPAddress ipam.cluster.x-k8s.io/v1beta2",
      "ExtensionConfig runtime.cluster.x-k8s.io/v1beta2",
    ]) {
      expect(clustersOf(`kubeObjectDetailItems ${kind}`), kind).toEqual(new Set(["definitions"]));
    }
  });
});

describe("the states that no walk opens (SPEC-0007, P7)", () => {
  it("prove each by a case that its file holds", () => {
    expect(NOT_OPENED.map((item) => item.state)).toEqual([
      "Restricted and Partial, on the page of the Clusters and on the tree",
      "The row Tenant as a link, with the details of the host of the tenant",
      "Checking",
      "Loading",
      "Not installed, and an older Cluster API",
      "Failed, a refresh that failed, Stale, Not followed",
      "A render error",
    ]);
    expect(proofProblems(NOT_OPENED, readOf)).toEqual([]);
    // Each case that P7 cites for Loading, the two of the details among them.
    expect(
      NOT_OPENED.find((item) => item.state === "Loading")?.proofs.map((proof) => ("test" in proof ? proof.test : "")),
    ).toEqual([
      "show the spinner in the place of the marks whose inputs are still loading, never a mark computed without them",
      "shows the spinner of the host in the place of the tree until the first load of every kind has ended, and no row before",
      "shows the spinner, never Unknown, in the place of the marks whose inputs are still loading",
      "show the spinner while the Clusters of its namespace are not read",
    ]);
  });

  it("fail on a file that is not there, on a case that the file does not hold, and on a pending proof whose file is there", () => {
    const list: NotOpened[] = [
      { state: "A", why: "", proofs: [{ file: "test/nothing.test.ts", test: "a case" }] },
      { state: "B", why: "", proofs: [{ file: "src/renderer/index.test.tsx", test: "a case that is nowhere" }] },
      {
        state: "C",
        why: "",
        proofs: [{ pending: "a session", file: "src/renderer/index.test.tsx", rule: "SPEC-0099 brings it" }],
      },
      { state: "D", why: "", proofs: [{ pending: "a session", file: "test/nothing.test.ts", rule: "SPEC-0099" }] },
      { state: "E", why: "", proofs: [] },
    ];

    expect(proofProblems(list, readOf)).toEqual([
      "A: the proof test/nothing.test.ts is not there",
      'B: src/renderer/index.test.tsx holds no case "a case that is nowhere"',
      "C: the pending proof src/renderer/index.test.tsx is there: SPEC-0099 brings it",
      "E: no proof",
    ]);
  });
});

describe("the subtree that the readers of a place read (P10)", () => {
  // The function of the walk that gives it, read as text: the walk drives Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const rootOf = walk.slice(
    walk.indexOf("export function rootOf("),
    walk.indexOf("\n}\n", walk.indexOf("export function rootOf(")),
  );

  it("find the sidebar of a frame by the test id that the host draws on it, for which the helpers wait as a frame starts", () => {
    expect(CLUSTER_SIDEBAR).toBe("cluster-sidebar");
    expect(rootOf).toMatch(/case "sidebar":\s*return frame\.getByTestId\(CLUSTER_SIDEBAR\);/);
    expect(rootOf).not.toMatch(/\.Sidebar/);
  });
});

describe("the page of the tree that an entry opens (P5)", () => {
  it("read the columns of the tree by the titles of the heads of its page (SPEC-0017, P10)", () => {
    expect(CATALOG_TREE_COLUMNS).toEqual(TREE_COLUMNS.map((column) => COLUMN_TITLES[column]));
  });

  // The function of the walk that opens an entry, and the one of the sessions of the tree that it opens the page with,
  // read as text: they drive Freelens, which no unit case starts.
  const bodyOf = (file: string, head: string) => {
    const text = readFileSync(join(repository, file), "utf8");

    return text.slice(text.indexOf(head), text.indexOf("\n}\n", text.indexOf(head)));
  };
  const openEntry = bodyOf("integration/__tests__/pre-review-walk.ts", "export async function openEntry(");
  const anew = bodyOf("integration/__tests__/tree-page.ts", "export async function navigateTreeAnew(");

  it("is a new mount of the page, through the page with no Cluster, so that the search of an entry before it on the same Cluster hides none of its nodes", () => {
    // The entries of the tree of `freelens-capi-md` that come after its search: its refresh, and the details of its
    // nodes, the ClusterResourceSet among them, which the search hid when the page stayed mounted.
    const search = CATALOG.findIndex((entry) => entry.steps.some((step) => "searchMatching" in step));
    const after = CATALOG.slice(search + 1).filter(
      (entry) => entry.state === "demo-md" && "page" in entry.way && entry.way.page === "cluster-tree",
    );

    expect(after.map(entryName)).toContain("node-details demo-md clusterresourceset");
    expect(openEntry).toContain("await navigateTreeAnew(frame, treeAddressOf(entry.way.cluster, entry.way.details));");
    expect(openEntry).not.toMatch(/navigateCluster\(frame, treeAddressOf\(entry\.way\.cluster/);
    expect(anew).toMatch(
      /await navigateCluster\(frame, TREE_PAGE\);\s*await frame\.getByTestId\("capi-tree-no-cluster"\)\.waitFor\([^)]*\);\s*await navigateCluster\(frame, address\);/,
    );
  });
});

describe("the MachinePools in the walk (SPEC-0010, The pass of SPEC-0007)", () => {
  // The functions of the walk, read as text: they drive Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;

  it("tell a row by its MachinePool wherever they tell one by its Machine, so that no row of that page is told by the Cluster that several share", () => {
    const machine = count('getAttribute("data-capi-machine")');

    expect(machine).toBe(6);
    expect(count('getAttribute("data-capi-machine-pool")')).toBe(machine);
    expect(count('querySelector("[data-capi-machine-pool]")')).toBe(count('querySelector("[data-capi-machine]")'));
  });

  it("wait for the search of every list of the host to leave no row of that list, never for the rows of a tree that the page does not hold", () => {
    const step = walk.slice(
      walk.indexOf('else if ("search" in step) {'),
      walk.indexOf('else if ("searchMatching" in step)'),
    );

    expect(step).toContain("const rows = rowsOf(frame, entry);");
    expect(step).toContain("(await rows.count()) === 0");
    expect(walk.slice(walk.indexOf("function rowsOf("), walk.indexOf("function rowsOf(") + 400)).toMatch(
      /entry\.place === "cluster-tree"\s*\? root\.locator\('\[role="row"\]\[id\]'\)\s*: root\.locator\("\.ItemListLayout \.TableRow"\)/,
    );
  });

  it("reach by the keyboard the controls that the page and the details of a MachinePool draw, by test ids that their views write", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const [page, details] = [controlsOf("machine-pools"), controlsOf("machine-pool-details")];
    const idsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);

    expect(idsOf(page)).toEqual([
      "capi-machine-pool-name",
      "capi-machine-pool-cluster-link",
      "capi-machine-pools-cluster-chip",
    ]);
    expect(details.startsWith("button[data-capi-opens], ")).toBe(true);
    // The ids that the details make of their prefix, each written in the view as `${TEST_IDS}-...`, or by the list of
    // names, whose copy control and whose "Show n more" take its id.
    const view = readFileSync(join(repository, "src/renderer/details/machine-pool-details.tsx"), "utf8");

    expect(view).toContain('const TEST_IDS = "capi-machine-pool";');
    expect(idsOf(details)).toEqual([
      "capi-machine-pool-node-names-copy",
      "capi-machine-pool-node-names-more",
      "capi-machine-pool-show-provider-ids",
      // The button with the name of a Node (SPEC-0023, P1).
      NODE_DOOR,
      SCALE_BUTTON,
      // Those of its events, which `events-section.tsx` writes, as in the details of every object (SPEC-0017, P4).
      "capi-events-newest-warning",
      "capi-events-more",
    ]);
    for (const written of [
      "`${TEST_IDS}-node-names`",
      "`${testId}-copy`",
      "`${testId}-more`",
      "`${TEST_IDS}-show-provider-ids`",
      "`${TEST_IDS}-node-count`",
    ]) {
      expect(view, written).toContain(written);
    }
    expect(POOL_NODE_COUNT).toBe('[data-testid="capi-machine-pool-node-count"]');
  });

  it("read the button of a Node, its line and the section of a Node by the test ids that their views write (SPEC-0023, P1, P2)", () => {
    const door = readFileSync(join(repository, "src/renderer/details/node-door.tsx"), "utf8");
    const panel = readFileSync(join(repository, "src/renderer/details/node-panel.tsx"), "utf8");

    expect(door).toContain(`export const NODE_DOOR = "${NODE_DOOR}";`);
    expect(door).toContain(`export const NODE_DOOR_LINE = "${NODE_DOOR_LINE}";`);
    expect(door).toContain(`export const NODE_DOOR_CONNECT = "${NODE_DOOR_CONNECT}";`);
    expect(panel).toContain(`export const NODE_PANEL = "${NODE_PANEL}";`);
  });
});

describe("the MachineDeployments and the MachineSets in the walk (SPEC-0009, Pull requests, 7)", () => {
  // The functions of the walk, read as text: they drive Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;

  it("tell a row by its own object wherever they tell one by its Machine, so that no row of either page is told by the Cluster that several share", () => {
    const machine = count('getAttribute("data-capi-machine")');

    for (const { nameAttribute } of [MACHINE_DEPLOYMENT_LIST, MACHINE_SET_LIST]) {
      expect(count(`getAttribute("${nameAttribute}")`), nameAttribute).toBe(machine);
      expect(count(`querySelector("[${nameAttribute}]")`), nameAttribute).toBe(
        count('querySelector("[data-capi-machine]")'),
      );
    }
  });

  it("open either page by its id, with a Cluster or an object by its address, and find the object of the demo by its Cluster on the page of its kind", () => {
    const openEntry = walk.slice(
      walk.indexOf("export async function openEntry("),
      walk.indexOf("\n}\n", walk.indexOf("export async function openEntry(")),
    );
    const step = openEntry.slice(
      openEntry.indexOf('"replicasOf" in step'),
      openEntry.indexOf('"machinePoolOf" in step'),
    );

    expect(openEntry).toContain("await openExtensionPage(frame, sets ? MACHINE_SETS_PAGE : MACHINE_DEPLOYMENTS_PAGE);");
    expect(openEntry).toContain(
      "replicasAddress(sets ? MACHINE_SET_LIST : MACHINE_DEPLOYMENT_LIST, { cluster, details }),",
    );
    expect(step).toContain('const sets = kind === "MachineSet";');
    expect(step).toMatch(
      /sets\s*\? await machineSetRows\(await openMachineSetsPage\(frame\)\)\s*: await machineDeploymentRows\(await openMachineDeploymentsPage\(frame\)\)/,
    );
    expect(step).toContain("each.namespace === namespace && each.cluster === name");
  });

  it("reach by the keyboard the controls that the two pages and the details of the two kinds draw, by test ids that their views write", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const idsOf = (place: Place) => [...controlsOf(place).matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);
    const events = ["capi-events-newest-warning", "capi-events-more"];

    expect(idsOf("machine-deployments")).toEqual([
      "capi-machine-deployment-name",
      "capi-machine-deployment-cluster-link",
      "capi-machine-deployments-cluster-chip",
    ]);
    // The link of the MachineDeployment of a MachineSet too.
    expect(idsOf("machine-sets")).toEqual([
      "capi-machine-set-name",
      "capi-machine-set-cluster-link",
      "capi-machine-set-machine-deployment-link",
      "capi-machine-sets-cluster-chip",
    ]);
    // The box of the table of the Rollout, the button that restarts it and the one that pauses or resumes its rollouts, which
    // a MachineSet does not have, are stops of Tab too (SPEC-0020, P1; SPEC-0019, P7), beside the button that both have
    // (SPEC-0018, P2).
    expect(idsOf("machine-deployment-details")).toEqual([
      "capi-machine-deployment-table-box",
      SCALE_BUTTON,
      "capi-restart-rollout",
      "capi-pause-rollouts",
      "capi-resume-rollouts",
      ...events,
    ]);
    expect(readOf("src/renderer/details/rollouts-item.tsx")).toContain(
      'export const PAUSE_ROLLOUTS = "capi-pause-rollouts";\nexport const RESUME_ROLLOUTS = "capi-resume-rollouts";\n',
    );
    expect(idsOf("machine-set-details")).toEqual([SCALE_BUTTON, ...events]);
    for (const place of ["machine-deployment-details", "machine-set-details"] as const) {
      expect(controlsOf(place).startsWith("button[data-capi-opens], "), place).toBe(true);
    }
    expect(readOf("src/renderer/details/machine-deployment-details.tsx")).toContain(
      '<TableBox label="MachineSets" testIds={TEST_IDS}>',
    );
    expect(readOf("src/renderer/details/table-box.tsx")).toContain("data-testid={testId ?? `${testIds}-table-box`}");
  });
});

describe("the confirmation of an action in the walk (SPEC-0018, The confirmation; SPEC-0024, P1; SPEC-0007, P17)", () => {
  const actions = CATALOG.filter((entry) => entry.place === "action");
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const session = readFileSync(join(repository, "integration/__tests__/pre-review.tests.ts"), "utf8");
  const address = "freelens-capi-without-topology/freelens-capi-without-topology-md-0";
  const cluster = "freelens-capi-without-topology/freelens-capi-without-topology";
  const upgraded = "freelens-capi-healthy/freelens-capi-healthy";

  it("is one of the MachineDeployment and one of the Cluster of without-topology, and one of the Cluster of healthy, each opened from its details on the page of its kind, and that of the form that creates a Cluster, from the page of the Clusters on healthy, in the second lap", () => {
    expect(actions.map(entryName)).toEqual([
      "action without-topology scale",
      "action without-topology deletion",
      "action healthy upgrade",
      "action healthy create",
    ]);
    expect(actions.map(({ cluster, way }) => ({ cluster, way }))).toEqual([
      { cluster: "definitions", way: { page: "machine-deployments", details: address } },
      { cluster: "definitions", way: { page: "clusters", details: cluster } },
      { cluster: "definitions", way: { page: "clusters", details: upgraded } },
      { cluster: "definitions", way: { page: "clusters" } },
    ]);

    const second = lapsOf(CATALOG.filter((entry) => entry.cluster === "definitions"))[1];

    for (const action of actions) expect(second, entryName(action)).toContain(action);
    expect(actions.flatMap((entry) => entry.shots.map((shot) => shotName(entry, shot, 1280)))).toEqual([
      "action-without-topology-scale.png",
      "action-without-topology-deletion.png",
      "action-healthy-upgrade.png",
      "action-healthy-create.png",
    ]);
  });

  it("is opened by the button Scale, by the bin, by the button Upgrade or by the round button of the page alone, and nothing is typed or confirmed there", () => {
    expect(actions.map((entry) => entry.steps)).toEqual([
      [{ scale: true }],
      [{ deletion: true }],
      [{ upgrade: true }],
      [{ create: true }],
    ]);
    expect(
      CATALOG.filter((entry) =>
        entry.steps.some((step) => ["scale", "deletion", "upgrade", "create"].some((key) => key in step)),
      ).map((entry) => entry.place),
    ).toEqual(["action", "action", "action", "action"]);
  });

  it("holds the title of the action, the field with the number of now, and the two buttons, by the test ids of the view", () => {
    expect(actions[0]?.parts).toEqual([
      { text: `Scale MachineDeployment ${address.split("/")[1]}` },
      { testId: SCALE_FIELD },
      { testId: SCALE_NOW },
      { testId: ACTION_CANCEL },
      { testId: ACTION_CONFIRM },
    ]);
    // Of the deletion the two lists, whose words are of the view (SPEC-0026, P3), and the field of the name.
    expect(actions[1]?.parts).toEqual([
      { text: `Delete Cluster ${cluster.split("/")[1]}` },
      { text: "What goes" },
      { text: "What stays" },
      { testId: ACTION_NAME },
      { testId: ACTION_CANCEL },
      { testId: ACTION_CONFIRM },
    ]);
  });

  it("holds the title of an upgrade, its field with the version of now, and the two buttons, by the test ids of the view (SPEC-0025)", () => {
    expect(actions[2]?.parts).toEqual([
      { text: `Upgrade Cluster ${upgraded.split("/")[1]}` },
      { testId: UPGRADE_FIELD },
      { testId: UPGRADE_NOW },
      { testId: ACTION_CANCEL },
      { testId: ACTION_CONFIRM },
    ]);
    // The class of that Cluster lists no version, so its form is a text field and not a list.
    const classes = ofKind(fixtureSet("healthy"), "ClusterClass");

    expect(classes.map(({ spec }) => (spec as { kubernetesVersions?: unknown }).kubernetesVersions)).toEqual([
      undefined,
    ]);
  });

  it("holds the form, the object that it makes and the two buttons, by the test ids of the view, on a state whose namespace has the one ClusterClass that the form fills", () => {
    expect(actions[3]?.parts).toEqual([
      { testId: CREATION_IDS.form },
      { testId: CREATION_IDS.object },
      { testId: CREATION_IDS.yaml },
      { testId: ACTION_CANCEL },
      { testId: ACTION_CONFIRM },
    ]);

    const classes = fixtureSetWithClass("healthy").filter((object) => object.kind === "ClusterClass");

    expect(classes.map((object) => object.metadata.namespace)).toEqual([clusterAddressOf("healthy").split("/")[0]]);
  });

  it("presses the button of the step in the drawer of the kind of its object", () => {
    expect(walk).toContain('} else if ("scale" in step || "upgrade" in step) {');
    expect(walk).toContain("frame.getByTestId(MACHINE_DEPLOYMENT_DRAWER).getByTestId(SCALE_BUTTON)");
    expect(walk).toContain("frame.getByTestId(CLUSTER_DRAWER).getByTestId(UPGRADE_BUTTON)");
  });

  it("is left with Escape, the view under it open, and its one question is counted by the number of times that it opened", () => {
    const bodyOf = (name: string) =>
      walk.slice(walk.indexOf(`function ${name}(`), walk.indexOf("\n}\n", walk.indexOf(`function ${name}(`)));

    expect(bodyOf("leaveEntry")).toContain('if (entry.place === "action") return leaveAction(target.frame, entry);');
    expect(bodyOf("leaveAction")).toContain('await root.press("Escape");');
    expect(bodyOf("leaveAction")).toContain("(await root.count()) === 0");
    expect(bodyOf("leaveAction")).toContain("LIST_DRAWERS[page]");
    expect(bodyOf("leaveAction")).toContain('page === "clusters"');
    expect(bodyOf("leaveAction")).toContain("(await frame.getByTestId(under).count()) !== 1");

    // Each press is counted, and counted first: that of Scale or of Upgrade, that of the bin, then that of the round button.
    const [, scale, deletion, create, ...others] = walk.split("confirmations += 1;\n");

    expect(others).toEqual([]);
    expect(scale?.trimStart().startsWith("await button.click();")).toBe(true);
    expect(deletion?.trimStart().startsWith("await bin.click();")).toBe(true);
    expect(create?.trimStart().startsWith("await button.click();")).toBe(true);
    expect(session).toContain("writesOfTheWalk(requests, confirmationsOpened())");
    expect(session).not.toContain("writesOfAnyGroup");
  });
});

describe("the menu of the marks of a Machine in the walk (SPEC-0021, P1, P7; SPEC-0007)", () => {
  const menus = CATALOG.filter((entry) => entry.steps.some((step) => "marks" in step));
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const bodyOf = (name: string) =>
    walk.slice(walk.indexOf(`function ${name}(`), walk.indexOf("\n}\n", walk.indexOf(`function ${name}(`)));

  it("is one entry, over the details of a Machine that skips its remediation, with the row Marks, the three items and its photograph, in the second lap", () => {
    const [entry] = menus;
    const name = "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-h8wqj";
    const machine = ofKind(fixtureSet("health-check-states"), "Machine").find(
      ({ metadata }) => `${metadata.namespace}/${metadata.name}` === name,
    );

    expect(menus.map(entryName)).toEqual(["machine-details health-check-states marks"]);
    expect(entry?.way).toEqual({ page: "machines", details: name });
    expect(entry?.steps).toEqual([{ marks: true }]);
    expect(Object.keys(machine?.metadata.annotations ?? {})).toEqual([MARK_KEYS.skip]);
    for (const testId of [MARKS_ROW, ...Object.values(MARK_ITEMS)]) expect(entry?.parts).toContainEqual({ testId });
    expect(entry?.shots.map((shot) => shotName(entry, shot, 1280))).toEqual([
      "machine-details-health-check-states-marks.png",
    ]);
    expect(lapsOf(CATALOG.filter((each) => each.cluster === "definitions"))[1]).toContain(entry);
  });

  it("is opened by the button of the drawer once its reads end, counted among no confirmation, and left with an Escape that closes the menu alone", () => {
    const step = walk.slice(walk.indexOf('"marks" in step) {'), walk.indexOf('"click" in step) {'));

    expect(step).toContain("root.getByTestId(MACHINE_MARKS_BUTTON).click();");
    expect(step).toContain('.includes("Still loading")');
    expect(step).not.toContain("confirmations");
    expect(bodyOf("leaveEntry")).toContain(
      'if (entry.steps.some((step) => "marks" in step)) return leaveMarks(target.frame, entry);',
    );
    expect(bodyOf("leaveMarks")).toContain('.press("Escape");');
    expect(bodyOf("leaveMarks")).toContain('locator(".Drawer.leave")');
    expect(bodyOf("leaveMarks")).toContain("(await root.count()) !== 1");
  });
});

describe("the control planes in the walk (SPEC-0011, The pass of SPEC-0007)", () => {
  // The functions of the walk, read as text: they drive Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;
  const bodyOf = (name: string) =>
    walk.slice(walk.indexOf(`function ${name}(`), walk.indexOf("\n}\n", walk.indexOf(`function ${name}(`)));

  it("tell a row by its control plane wherever they tell one by its Machine, and never after its Cluster, whose link the row draws", () => {
    const machine = count('getAttribute("data-capi-machine")');

    expect(machine).toBe(6);
    expect(count('getAttribute("data-capi-control-plane")')).toBe(machine);
    expect(count('querySelector("[data-capi-control-plane]")')).toBe(count('querySelector("[data-capi-machine]")'));
    // Every chain of names that holds the control plane holds the Cluster after it.
    for (const [, after] of walk.matchAll(
      /getAttribute\("data-capi-control-plane"\) \?\?([\s\S]*?)getAttribute\("data-capi-cluster"\)/g,
    )) {
      expect(after).not.toContain('"data-capi-machine"');
    }
  });

  it("read the columns, the rows and the count of the list of the page as those of the other lists of the host", () => {
    expect(walk).toMatch(/const ofHost =[^;]*entry\.place === "control-planes" \|\|/);
    expect(walk).toMatch(/entry\.place === "control-planes"\s*\? CONTROL_PLANES_COLUMN_IDS/);
  });

  it("select the namespace of an object of four parts by its third, which its address holds after the group and the kind (SPEC-0011, P7)", () => {
    const target = { everyState: ["one", "two"], withNoCluster: "none" };
    const ofState = CATALOG.filter((entry) => entry.place === "control-plane-details" && entry.window);

    expect(ofState.length).toBeGreaterThan(0);
    for (const entry of CATALOG.filter((each) => each.namespaces === "of-state" && statesOpenedBy(each).length > 0)) {
      expect(namespacesOf(entry, target), entryName(entry)).toEqual([clusterAddressOf(entry.state).split("/")[0]]);
    }
    for (const which of ["not-found", "address-with-no-control-plane"]) {
      const entry = CATALOG.find((each) => entryName(each) === `control-plane-details ${which}`) as Entry;

      expect(namespacesOf(entry, target), which).toEqual(target.everyState);
    }
  });

  it("open the page with its two parameters, and the control plane of a Cluster of the demo by the address of its row", () => {
    const openEntry = bodyOf("openEntry");

    expect(openEntry).toMatch(
      /await openExtensionPage\(frame, CONTROL_PLANES_PAGE\);[\s\S]*await navigateCluster\(frame, controlPlanesAddress\(\{ cluster, details \}\)\);/,
    );
    expect(openEntry).toContain("controlPlanesAddress({ details: controlPlaneAddressOf(row) })");
  });

  it("open the details of the host of an object at the group of its kind, which that of a KubeadmControlPlane does not share with a Cluster (P7)", () => {
    expect(bodyOf("hostKindOf")).toContain('const [plural, ...group] = hostList.split(".");');
    expect(bodyOf("hostDetailsAddress")).toContain(
      "`/apis/${group}/v1beta2/namespaces/${namespace}/${plural}/${name}`",
    );
    expect(bodyOf("openHostDetails")).toContain("hostLists(frame, hostKindOf(hostList), namespace, [name])");
  });

  it("reach by the keyboard the controls that the page and the details of a control plane draw, by test ids that their views write, the box of the Members only while it takes the focus (SPEC-0011, P10)", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const [page, details] = [controlsOf("control-planes"), controlsOf("control-plane-details")];
    const idsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);
    const members = readOf("src/renderer/details/control-plane-members.tsx") ?? "";

    expect(idsOf(page)).toEqual([
      "capi-control-plane-name",
      "capi-control-plane-cluster-link",
      "capi-control-planes-cluster-chip",
    ]);
    expect(details.startsWith("button[data-capi-opens], ")).toBe(true);
    expect(idsOf(details)).toEqual([
      "capi-control-plane-members-box",
      // The button of the row Desired (SPEC-0018, P2).
      SCALE_BUTTON,
      // The button of the row Rollout after (SPEC-0020, P1).
      "capi-restart-rollout",
      // Those of its events, which `events-section.tsx` writes, as in the details of every object (SPEC-0017, P4).
      "capi-events-newest-warning",
      "capi-events-more",
    ]);
    expect(details).toContain('[data-testid="capi-control-plane-members-box"][tabindex="0"]');
    expect(members).toContain("tabIndex={scrolls ? 0 : undefined}");
    expect(members).toContain("data-testid={`${TEST_IDS}-members-box`}");
  });
});

describe("the ClusterClasses in the walk (SPEC-0012, The pass of SPEC-0007)", () => {
  // The functions of the walk, read as text: they drive Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;

  it("tell a row by its ClusterClass wherever they tell one by its Machine, so that no row of that page is told by a name that most classes share", () => {
    const machine = count('getAttribute("data-capi-machine")');

    expect(machine).toBe(6);
    expect(count('getAttribute("data-capi-cluster-class")')).toBe(machine);
    expect(count('querySelector("[data-capi-cluster-class]")')).toBe(count('querySelector("[data-capi-machine]")'));
  });

  it("find the row of a cell whose tooltip they read by the attribute of the name of its page, in every place of a list whose rows it tells", () => {
    const [, table = ""] = /const ROW_ATTRIBUTES[^=]*= \{([^}]*)\};/.exec(walk) ?? [];
    const places = [...table.matchAll(/^ *"?([a-z-]+)"?:/gm)].map(([, place]) => place);

    expect(walk).toContain("const attribute = ROW_ATTRIBUTES[entry.place];");
    // The tree tells its rows by an id of their own.
    expect(places).toEqual([
      ...new Set(
        CATALOG.filter((entry) => entry.rules.includes("tooltips") && entry.place !== "cluster-tree").map(
          (entry) => entry.place,
        ),
      ),
    ]);
  });

  it("open the page of the ClusterClasses, with a class by its address, and the page of the Clusters under the chip of a class by its parameter (SPEC-0012, P2, P4)", () => {
    const openEntry = walk.slice(
      walk.indexOf("export async function openEntry("),
      walk.indexOf("\n}\n", walk.indexOf("export async function openEntry(")),
    );

    expect(openEntry).toMatch(
      /await openExtensionPage\(frame, CLUSTER_CLASSES_PAGE\);[\s\S]*await navigateCluster\(frame, clusterClassesAddress\(\{ details \}\)\);/,
    );
    expect(openEntry).toContain("...(clusterClass === undefined ? {} : { class: clusterClass }),");
  });

  it("reach by the keyboard the controls that the page and the details of a ClusterClass draw, by test ids that their views write", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const [page, details] = [controlsOf("cluster-classes"), controlsOf("cluster-class-details")];
    const idsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);

    expect(idsOf(page)).toEqual(["capi-class-name", "capi-class-clusters-link"]);
    expect(details.startsWith("button[data-capi-opens], ")).toBe(true);
    expect(idsOf(details)).toEqual([
      // The button that creates a Cluster from the class, a stop of Tab on or off (SPEC-0024, P1).
      CREATION_IDS.classButton,
      // The box of each table, which scrolls sideways and takes the focus for it (SPEC-0012, P16).
      "capi-class-details-table-box",
      // Those of its events, which `events-section.tsx` writes, as in the details of every object (SPEC-0017, P4).
      "capi-events-newest-warning",
      "capi-events-more",
    ]);
  });
});

describe("the providers in the walk (SPEC-0016; SPEC-0007, P5, P10, P11)", () => {
  // The functions of the walk, read as text: they drive Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;
  const bodyOf = (head: string) => walk.slice(walk.indexOf(head), walk.indexOf("\n}\n", walk.indexOf(head)));
  const entries = CATALOG.filter((entry) => ["providers", "provider-details"].includes(entry.place));
  const named = (name: string) => entries.find((entry) => entryName(entry) === name) as Entry;

  it("open the page and the details of the one provider with an entry of clusterctl, on both clusters, the search that matches nothing and a label of no row on that of the definitions, by the addresses of the page", () => {
    expect(entries.map((entry) => `${entry.cluster}: ${entryName(entry)} ${JSON.stringify(entry.way)}`)).toEqual([
      'definitions: providers no-status {"page":"providers"}',
      'definitions: providers no-match {"page":"providers"}',
      'definitions: provider-details not-found {"page":"providers","details":"pre-review"}',
      'definitions: provider-details no-status {"page":"providers","details":"infrastructure-docker"}',
      'demo: providers demo {"page":"providers"}',
      'demo: provider-details demo {"page":"providers","details":"infrastructure-docker"}',
    ]);
    expect(entries.map((entry) => entry.namespaces)).toEqual([
      ...Array.from({ length: 4 }, () => "every-state"),
      ...Array.from({ length: 2 }, () => "demo"),
    ]);
    expect(shotNames(entries)).toEqual([
      "providers-no-status.png",
      "providers-no-status-1024.png",
      "providers-no-status-1920.png",
      "providers-no-match.png",
      "provider-details-not-found.png",
      "provider-details-no-status.png",
      "providers-demo.png",
      "providers-demo-1024.png",
      "providers-demo-1920.png",
      "provider-details-demo.png",
    ]);
    // The state of the fixtures that gives the details their name holds the `Provider` of the provider that they open.
    expect(ofKind(fixtureSet("no-status"), "Provider").map((object) => object.metadata.name)).toEqual([
      WALKED_PROVIDER,
    ]);
  });

  it("wait for the columns of the page, those that its session reads, for the element that holds its table alone, and for each section that the details of a provider with no object of the operator draw, by test ids that their view writes", () => {
    expect(PROVIDERS_COLUMNS).toEqual(PROVIDER_COLUMNS);
    for (const name of ["providers no-status", "providers demo"]) {
      expect(named(name).parts, name).toEqual([{ columns: PROVIDERS_COLUMNS }, { testId: PROVIDERS_LIST }]);
    }
    expect(named("providers no-match").steps).toEqual([{ search: NO_MATCH_WORDS }]);
    expect(named("providers no-match").parts).toEqual([{ testId: "capi-providers-no-match" }]);

    const view = readFileSync(join(repository, "src/renderer/details/provider-details.tsx"), "utf8");
    const drawer = readFileSync(join(repository, "src/renderer/details/provider-details-drawer.tsx"), "utf8");
    const sections = named("provider-details demo").parts.map((part) => ("testId" in part ? part.testId : ""));

    expect(view).toContain(`const TEST_IDS = "${PROVIDER_DRAWER}";`);
    expect(sections).toEqual(
      ["view", "deployments", "inventory", "kinds", "clusters"].map((end) => `${PROVIDER_DRAWER}-${end}`),
    );
    expect(drawer).toContain("data-testid={`${DETAILS_TEST_ID}-view`}");
    // Each section but the first, which is the whole view, as its id is written once for its element.
    for (const section of sections.slice(1)) {
      expect(view, section).toContain(`const testId = \`\${TEST_IDS}${section.slice(PROVIDER_DRAWER.length)}\`;`);
    }
    expect(named("provider-details no-status").parts).toEqual(named("provider-details demo").parts);
  });

  it("tell a row by the label of its provider wherever they tell one by its Machine", () => {
    const machine = count('getAttribute("data-capi-machine")');

    expect(machine).toBe(6);
    expect(count('getAttribute("data-capi-provider")')).toBe(machine);
    expect(count('querySelector("[data-capi-provider]")')).toBe(count('querySelector("[data-capi-machine]")'));
  });

  it("open the page by its entry, then the details of a provider by the address of its session", () => {
    expect(PROVIDERS_PAGE).toBe("providers");
    expect(providersAddress({ details: WALKED_PROVIDER })).toMatch(/\?details=infrastructure-docker$/);
    expect(bodyOf("export async function openEntry(")).toMatch(
      /await openExtensionPage\(frame, PROVIDERS_PAGE\);[\s\S]*await navigateCluster\(frame, providersAddress\(\{ details \}\)\);/,
    );
  });

  it("read the table of the page alone, whose rows are those of no list of the host, once the counts of the Clusters are drawn", () => {
    expect(bodyOf("function rowsOf(")).toContain(
      'if (entry.place === "providers") return root.getByTestId(PROVIDERS_LIST).locator(".TableRow");',
    );
    expect(bodyOf("export async function entryDrawn(")).toMatch(
      /if \(readsAfterItsRows\(entry\)\) \{[\s\S]*root\.locator\("\.Spinner"\)\.count\(\)\) === 0/,
    );
    for (const entry of CATALOG.filter((each) => ["providers", "provider-details"].includes(each.place))) {
      expect(readsAfterItsRows(entry), entryName(entry)).toBe(true);
    }
    expect(bodyOf("export async function checkEntry(")).toContain("? root.getByTestId(PROVIDERS_LIST)");
  });

  it("reach by the keyboard the name of each row of the page, and in the details what opens another view, the copies and the box of each table, by test ids that their views write", () => {
    const [page, details] = [named("providers demo"), named("provider-details demo")].map(keyboardControlsOf);
    const idsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);
    const view = readFileSync(join(repository, "src/renderer/details/provider-details.tsx"), "utf8");

    expect(idsOf(page ?? "")).toEqual(["capi-provider-name"]);
    expect(details?.startsWith("button[data-capi-opens], ")).toBe(true);
    expect(idsOf(details ?? "")).toEqual([
      "capi-provider-details-copy",
      "capi-provider-details-deployments-table-box",
      "capi-provider-details-inventory-table-box",
      "capi-provider-details-kinds-table-box",
      "capi-provider-details-clusters-table-box",
    ]);
    // The box of a table takes the id of its section, which its component ends.
    expect(view).toContain("testId={`${TEST_IDS}-copy`}");
    expect(view).toContain("<TableBox label={label} testIds={testId}>");
    expect(view.split("<SectionTable").length - 1).toBe(idsOf(details ?? "").length - 1);
  });
});

describe("the panels that the walk reads in the details of the host (P7)", () => {
  it("are found by the test id that the view of their kind writes, that of a Cluster, of a Machine, of a MachineDeployment, of a MachineSet, of a MachinePool, of a KubeadmControlPlane, of a ClusterClass, of a MachineHealthCheck, of a MachineDrainRule, of a ClusterResourceSet, of an IPAddressClaim, of an IPAddress and of an ExtensionConfig", () => {
    const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
    const [, table = ""] = /const HOST_PANELS[^=]*= \{([^}]*)\};/.exec(walk) ?? [];
    // A test id as it is written, or by the name of the constant that the module of the page gives it.
    const constants: Readonly<Record<string, string>> = {
      IP_ADDRESS_CLAIM_VIEW,
      IP_ADDRESS_VIEW,
      EXTENSION_CONFIG_VIEW,
    };
    const panels = [...table.matchAll(/"([^"]+)": (?:"([^"]+)"|(\w+))/g)].map(([, list, testId, constant]) => [
      list,
      testId ?? constants[constant ?? ""],
    ]);
    // The view of a kind writes its id whole, or after the prefix of its test ids, or of those of its details, itself
    // or through the view that the kinds of `replicaViewsOf` share.
    const writtenBy = (file: string) => {
      const view = readFileSync(join(repository, "src/renderer/details", file), "utf8");

      if (view.includes("= replicaViewsOf<")) {
        const shared = readFileSync(join(repository, "src/renderer/details/replica-details.tsx"), "utf8");

        expect(view).toContain("  testIds: TEST_IDS,");
        return `${/^const TEST_IDS = "([^"]+)";$/m.exec(view)?.[1]}${/data-testid=\{`\$\{spec\.testIds\}([^`]+-view)`\}/.exec(shared)?.[1]}`;
      }

      const [, whole, end] =
        /<div className=\{styles\.details\} data-testid=(?:"([^"]+)"|\{`\$\{(?:DETAILS_TEST_ID|TEST_IDS)\}([^`]+)`\})>/.exec(
          view,
        ) ?? [];

      return whole ?? `${/^const (?:DETAILS_TEST_ID|TEST_IDS) = "([^"]+)";$/m.exec(view)?.[1]}${end}`;
    };
    const ofIPAddresses = (ids: string) => {
      const view = readFileSync(join(repository, "src/renderer/details/ip-address-details.tsx"), "utf8");
      const shared = readFileSync(join(repository, "src/renderer/details/replica-details.tsx"), "utf8");

      expect(view).toContain(`  testIds: ${ids},`);
      return `${new RegExp(`^const ${ids} = "([^"]+)";$`, "m").exec(view)?.[1]}${/data-testid=\{`\$\{spec\.testIds\}([^`]+-view)`\}/.exec(shared)?.[1]}`;
    };

    expect(panels).toEqual([
      ["clusters.cluster.x-k8s.io", writtenBy("cluster-details-v1beta2.tsx")],
      ["machines.cluster.x-k8s.io", writtenBy("machine-details.tsx")],
      ["machinedeployments.cluster.x-k8s.io", writtenBy("machine-deployment-details.tsx")],
      ["machinesets.cluster.x-k8s.io", writtenBy("machine-set-details.tsx")],
      ["machinepools.cluster.x-k8s.io", writtenBy("machine-pool-details.tsx")],
      ["kubeadmcontrolplanes.controlplane.cluster.x-k8s.io", writtenBy("control-plane-details-drawer.tsx")],
      ["clusterclasses.cluster.x-k8s.io", writtenBy("cluster-class-details.tsx")],
      ["machinehealthchecks.cluster.x-k8s.io", writtenBy("machine-health-check-details.tsx")],
      ["machinedrainrules.cluster.x-k8s.io", writtenBy("machine-drain-rule-details.tsx")],
      ["clusterresourcesets.addons.cluster.x-k8s.io", writtenBy("cluster-resource-set-details.tsx")],
      // The two views of one file, through the view that the kinds of `replicaViewsOf` share.
      ["ipaddressclaims.ipam.cluster.x-k8s.io", ofIPAddresses("CLAIM_TEST_IDS")],
      ["ipaddresses.ipam.cluster.x-k8s.io", ofIPAddresses("ADDRESS_TEST_IDS")],
      ["extensionconfigs.runtime.cluster.x-k8s.io", writtenBy("extension-config-details.tsx")],
    ]);
  });
});

describe("the keyboard path on the page of the Clusters (P11)", () => {
  // The function of the walk that runs it, read as text: it drives Freelens, which no unit case starts.
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const keyboard = walk.slice(
    walk.indexOf("export async function checkKeyboard("),
    walk.indexOf("\n}\n", walk.indexOf("export async function checkKeyboard(")),
  );
  const clusters = keyboard.slice(
    keyboard.indexOf("if (drawer !== undefined && controls.length > 0) {"),
    keyboard.indexOf('} else if (entry.place === "node-details")'),
  );

  it("moves the focus from the name into the details before Escape, and judges that it got there, since details that give no focus back would pass with the focus still on the name (NO_FOCUS_BACK), on the pages of the Clusters, of the Machines, of the MachineDeployments, of the MachineSets, of the MachinePools, of the control planes, of the ClusterClasses, of the health checks, of the drain rules, of the providers, of the ClusterResourceSets, of the IP addresses and of the runtime extensions", () => {
    expect(clusters.length).toBeGreaterThan(0);
    expect(clusters).toContain("const details = frame.getByTestId(drawer);");
    expect(keyboard).toContain("const drawer = LIST_DRAWERS[entry.place];");
    expect(walk).toMatch(
      /const LIST_DRAWERS[^=]*= \{\s*clusters: "capi-cluster-details",\s*machines: "capi-machine-details",\s*"machine-deployments": MACHINE_DEPLOYMENT_DRAWER,\s*"machine-sets": MACHINE_SET_DRAWER,\s*"machine-pools": MACHINE_POOL_DRAWER,\s*"control-planes": CONTROL_PLANE_DRAWER,\s*"cluster-classes": CLUSTER_CLASS_DRAWER,\s*"machine-health-checks": HEALTH_CHECK_DRAWER,\s*"machine-drain-rules": DRAIN_RULE_DRAWER,\s*providers: PROVIDER_DRAWER,\s*"cluster-resource-sets": CLUSTER_RESOURCE_SET_DRAWER,\s*"ip-addresses": IP_ADDRESS_DRAWER,\s*"runtime-extensions": EXTENSION_CONFIG_DRAWER,\s*\};/,
    );
    expect(clusters).toMatch(
      /await keyboard\.press\("Enter"\);[\s\S]*const entered = opened \? await enterDetails\(details\) : undefined;\s*await keyboard\.press\("Escape"\);[\s\S]*focusBackProblems\(where, \{[^}]*entered,/,
    );
    expect(clusters).not.toMatch(/\.first\(\)\s*\.focus\(\)/);
  });

  it("does the same on the details of a node, from their first control, with a wait of its own and not the default of Playwright", () => {
    const node = keyboard.slice(keyboard.indexOf('} else if (entry.place === "node-details")'));

    expect(node).toMatch(
      /const entered = await enterDetails\(details\);\s*await keyboard\.press\("Escape"\);[\s\S]*focusBackProblems\(where, \{[^}]*entered,/,
    );
    expect(node).not.toMatch(/\.first\(\)\s*\.focus\(\)/);
  });
});

describe("the entries of the sidebar of the demo (P7)", () => {
  it("expand the parent of an entry of the sidebar that has one, which the host draws closed in a new profile, before its parts are read", () => {
    const sidebar = CATALOG.filter((entry) => entry.place === "sidebar");
    const child = (entry: Entry) => entry.view.field === "clusterPageMenus" && entry.view.parentId !== undefined;

    // The entries of the table of the extension, each opened once: those under the root entry, the groups included, and
    // the pages of the groups (SPEC-0008, P10).
    const entries = SIDEBAR_ENTRIES.flatMap(({ id, pages = [] }) => [id, ...pages.map((page) => page.id)]);

    expect(entries).toHaveLength(17);
    expect(
      sidebar
        .filter(child)
        .map((entry) => (entry.view.field === "clusterPageMenus" ? entry.view.id : undefined))
        .sort(),
    ).toEqual([...entries].sort());
    for (const entry of sidebar) {
      expect(
        entry.steps.some((step) => "expandParent" in step),
        entryName(entry),
      ).toBe(child(entry));
    }
  });
});

describe("the node of a kind that the details of an entry of the demo open (P12)", () => {
  // A row of a tree of the demo, written by hand: its level, from 1 for the Cluster, and the id of its node.
  const at = (level: number, id: string): TreeRowPlace => ({ level, id });

  it("is the check of the control plane, which bears its name, whatever the random suffixes put first in the order of the tree, which is that of the names", () => {
    // Two demo clusters, two runs: the check of the workers first in the order of the tree in one, last in the other.
    const runs = [
      ["freelens-capi-md-zt7tc", ["freelens-capi-md-md-0-w87sb", "freelens-capi-md-zt7tc"]],
      ["freelens-capi-md-bn7tc", ["freelens-capi-md-bn7tc", "freelens-capi-md-md-0-x2k4p"]],
    ] as const;
    const rows = runs.map(([plane, checks]) => [
      at(1, "cluster.x-k8s.io/Cluster/freelens-capi-md"),
      at(2, `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${plane}`),
      at(2, "virtual:health-checks"),
      ...checks.map((check) => at(3, `cluster.x-k8s.io/MachineHealthCheck/${check}`)),
    ]);

    expect(rows.map((each) => nodeByRole(each, "MachineHealthCheck"))).toEqual([
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-md-zt7tc",
      "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-md-bn7tc",
    ]);
    expect(nodeByRole(rows[0] ?? [], "Machine")).toBeUndefined();
  });

  // The tree of freelens-capi-mp with the names that the look at the screenshots of #59 read, those of the objects of the
  // MachinePool shorter than those of the control plane: `worker-<random>`, 13 characters, for its Machine and its
  // DevMachine, and `freelens-capi-mp-mp-0-<random>`, 27, for its KubeadmConfig, against 28 for the Machine of the
  // control plane, `freelens-capi-mp-<random>-<random>`, which a run before #59 photographed.
  it("is, in the tree of freelens-capi-mp, the object of the control plane, never the shorter name of an object of the MachinePool", () => {
    const rows = [
      at(1, "cluster.x-k8s.io/Cluster/freelens-capi-mp"),
      at(2, "infrastructure.cluster.x-k8s.io/DevCluster/freelens-capi-mp-kbnxz"),
      at(2, "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-mp-h8klw"),
      at(3, "cluster.x-k8s.io/Machine/freelens-capi-mp-h8klw-jx26f"),
      at(4, "infrastructure.cluster.x-k8s.io/DevMachine/freelens-capi-mp-h8klw-jx26f"),
      at(4, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-mp-h8klw-jx26f"),
      at(3, "virtual:templates:controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-mp-h8klw"),
      at(4, "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-mp-q7nfx"),
      at(2, "virtual:workers"),
      at(3, "cluster.x-k8s.io/MachinePool/freelens-capi-mp-mp-0-n4gwm"),
      at(4, "infrastructure.cluster.x-k8s.io/DevMachinePool/freelens-capi-mp-mp-0-tq2sl"),
      at(4, "bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-mp-mp-0-cvgqn"),
      at(4, "cluster.x-k8s.io/Machine/worker-h4svmv"),
      at(5, "infrastructure.cluster.x-k8s.io/DevMachine/worker-h4svmv"),
      at(2, "cluster.x-k8s.io/ClusterClass/quick-start"),
      at(2, "virtual:health-checks"),
      at(3, "cluster.x-k8s.io/MachineHealthCheck/freelens-capi-mp-h8klw"),
    ];

    const picked = (tree: readonly TreeRowPlace[]) =>
      DEMO_NODE_KINDS["demo-mp"]?.map((kind) => `${kind} ${nodeByRole(tree, kind)?.split("/").at(-1)}`);
    const objects = [
      "Cluster freelens-capi-mp",
      "DevCluster freelens-capi-mp-kbnxz",
      "KubeadmControlPlane freelens-capi-mp-h8klw",
      "Machine freelens-capi-mp-h8klw-jx26f",
      "DevMachine freelens-capi-mp-h8klw-jx26f",
      "KubeadmConfig freelens-capi-mp-h8klw-jx26f",
      "DevMachineTemplate freelens-capi-mp-q7nfx",
      "MachinePool freelens-capi-mp-mp-0-n4gwm",
      "DevMachinePool freelens-capi-mp-mp-0-tq2sl",
      "ClusterClass quick-start",
      "MachineHealthCheck freelens-capi-mp-h8klw",
    ];

    expect(picked(rows)).toEqual(objects);
    // The role and not the order of the tree: the same objects with the workers drawn before the control plane.
    expect(picked([...rows.slice(0, 1), ...rows.slice(8, 14), ...rows.slice(1, 8), ...rows.slice(14)])).toEqual(
      objects,
    );
  });

  it("is, in the trees of the fixtures captured from the templates of freelens-capi-md and of freelens-capi-mp, the object of the control plane of each kind that the control plane and the workers both have", () => {
    const picked = (state: string) =>
      ["Machine", "DevMachine", "KubeadmConfig", "DevMachineTemplate", "MachineHealthCheck"].map((kind) =>
        nodeByRole(rowsOf(state), kind)?.split("/").at(-1),
      );

    expect(picked("healthy")).toEqual([
      "freelens-capi-healthy-d2lgq-zqlcx",
      "freelens-capi-healthy-d2lgq-zqlcx",
      "freelens-capi-healthy-d2lgq-zqlcx",
      "freelens-capi-healthy-rclml",
      "freelens-capi-healthy-d2lgq",
    ]);
    expect(picked("machine-pools")).toEqual([
      "freelens-capi-machine-pools-ft5nz-q58rs",
      "freelens-capi-machine-pools-ft5nz-q58rs",
      "freelens-capi-machine-pools-ft5nz-q58rs",
      "freelens-capi-machine-pools-swslf",
      "freelens-capi-machine-pools-ft5nz",
    ]);
  });

  it("is asked of every entry of the details of a node of the demo, and of none on the cluster of the definitions, whose fixtures keep their names", () => {
    const steps = CATALOG.filter((entry) => entry.place === "node-details").flatMap((entry) =>
      entry.steps.flatMap((step) => ("nodeOf" in step ? [`${entry.cluster} ${step.byRole === true}`] : [])),
    );

    expect([...new Set(steps)].sort()).toEqual(["definitions false", "demo true"]);
  });
});

describe("the parts of the details of a node (P9)", () => {
  it("wait, on the node of the Cluster, for the parts that the view of a Cluster draws in the tree, on that of a KubeadmControlPlane for the Members and the Template of its shared sections too, on that of a KamajiControlPlane for the Contract of its own, on that of a ClusterClass and on that of a ClusterResourceSet for the Clusters of its own, on that of a MachineHealthCheck for the Targets and the Remediation of its own, on that of a KubeadmConfig for its Bootstrap data and its Kubeadm configuration, on that of a KubeadmConfigTemplate for the second alone, and on any other for the metadata of the details of an object", () => {
    const nodes = CATALOG.filter((entry) => entry.place === "node-details");

    for (const entry of nodes) {
      const step = entry.steps.find((each) => "nodeOf" in each);

      if (step === undefined || !("nodeOf" in step)) continue;
      expect(entry.parts, entryName(entry)).toEqual(nodePartsOf(step.nodeOf));
    }
    expect(
      nodes.filter((entry) => entry.steps.some((step) => "nodeOf" in step && step.nodeOf === "Cluster")),
    ).not.toHaveLength(0);
    expect(nodePartsOf("Cluster")).toEqual([
      { testId: "capi-details-section-metadata" },
      { testId: "capi-details-section-status" },
      { testId: "capi-details-section-access" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("DevCluster")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("KubeadmControlPlane")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-control-plane-section-members" },
      { testId: "capi-control-plane-section-template" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("ClusterClass")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-class-details-clusters" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("ClusterResourceSet")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-details-section-clusters" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("MachineHealthCheck")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: healthCheckSectionTestId(HEALTH_CHECK_LIST, "targets") },
      { testId: healthCheckSectionTestId(HEALTH_CHECK_LIST, "remediation") },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("KamajiControlPlane")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-control-plane-section-contract" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("KubeadmConfig")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-node-section-bootstrap-data" },
      { testId: "capi-node-section-kubeadm-configuration" },
      { testId: "capi-details-section-events" },
    ]);
    expect(nodePartsOf("KubeadmConfigTemplate")).toEqual([
      { testId: "capi-node-section-metadata" },
      { testId: "capi-node-section-kubeadm-configuration" },
      { testId: "capi-details-section-events" },
    ]);
  });

  it("read the kind of a node from its id, with or without the namespace of the object", () => {
    expect(nodeKindOf("cluster.x-k8s.io/Cluster/freelens-capi-md")).toBe("Cluster");
    expect(nodeKindOf("cluster.x-k8s.io/ClusterClass/other/quick-start")).toBe("ClusterClass");
    expect(nodeKindOf("addons.cluster.x-k8s.io/ClusterResourceSet/cni-kindnet")).toBe("ClusterResourceSet");
  });
});

describe("the section of the events of an object (SPEC-0017, P1, P7)", () => {
  // How many parts of an entry are the section of the events.
  const eventsParts = (entry: Entry) =>
    entry.parts.filter((part) => "testId" in part && part.testId === "capi-details-section-events").length;
  const ofDetails = (entry: Entry) => entry.place === "node-details" || DETAILS_OF_A_PAGE.includes(entry.place);

  it("is a part, once, of every entry of the details of an object, on the cluster of the definitions and on the demo cluster, but of those of a state with no object", () => {
    const details = CATALOG.filter(ofDetails);

    expect(new Set(details.filter((entry) => eventsParts(entry) === 1).map((entry) => entry.cluster))).toEqual(
      new Set(["definitions", "demo"]),
    );
    expect(details.filter((entry) => eventsParts(entry) !== 1).map(entryName)).toEqual([
      "cluster-details not-found",
      "cluster-details address-with-no-cluster",
      "node-details deleting not-found",
      "node-details not-in-tree",
      "node-details address-with-no-node",
      "machine-details not-found",
      "machine-details address-with-no-machine",
      "machine-deployment-details not-found",
      "machine-deployment-details address-with-no-deployment",
      "machine-set-details not-found",
      "machine-set-details address-with-no-set",
      "machine-pool-details not-found",
      "machine-pool-details address-with-no-pool",
      "control-plane-details not-found",
      "control-plane-details address-with-no-control-plane",
      "cluster-class-details not-found",
      "cluster-class-details address-with-no-class",
      "machine-health-check-details not-found",
      "machine-health-check-details address-with-no-check",
      "machine-drain-rule-details not-found",
      "machine-drain-rule-details address-with-no-rule",
      "cluster-resource-set-details not-found",
      "cluster-resource-set-details address-with-no-set",
      "ip-address-details not-found",
      "ip-address-details address-with-no-claim",
      "extension-config-details not-found",
      "extension-config-details address-with-no-extension",
    ]);
  });

  it("is a part of no other entry, those of the panels in the details of the host among them, where the host draws the events itself (P7)", () => {
    const others = CATALOG.filter((entry) => !ofDetails(entry));

    expect(others.some((entry) => entry.place === "host-details")).toBe(true);
    expect(others.filter((entry) => eventsParts(entry) > 0).map(entryName)).toEqual([]);
  });
});

describe("the kinds of the nodes of the demo (P7)", () => {
  // The kinds of the objects of the tree of the Cluster of a state of the fixtures, each once, in the order of the tree.
  function kindsOfTree(state: string): string[] {
    const name = TREE_CLUSTERS[state];
    const source = treeSourceOf(fixtureSetWithClass(state) as unknown as KubeObjectData[], {
      cluster: { namespace: name, name },
    });
    const outcome = buildTree(indexTree(source.clusters, source.objects), name, name);
    const kinds: string[] = [];
    const walk = (node: TreeNode) => {
      if (node.form === "object" && !kinds.includes(node.kind)) kinds.push(node.kind);
      for (const child of node.children) walk(child);
    };

    if (outcome.state !== "found") throw new Error(`No tree of ${state}`);
    walk(outcome.tree.root);
    return kinds;
  }

  it("are the kinds of the tree of the fixtures captured from the template of each workload cluster, in the order of the tree", () => {
    const commands = readFileSync(join(repository, "e2e/scripts/commands.mts"), "utf8");
    const states = readFileSync(join(repository, "e2e/scripts/states.mts"), "utf8");
    // The capture of a state of the fixtures, from `name: "<state>"` to the end of its function `capture`.
    const captureOf = (state: string) => states.slice(states.indexOf(`name: "${state}"`)).split("\n  },\n")[0];

    // The workload clusters of the demo, and the captures of `healthy` and `machine-pools`, from the same templates.
    expect(commands).toContain('{ name: "freelens-capi-md", flavor: "development", workers: 2, kindnet: true }');
    expect(commands).toContain('{ name: "freelens-capi-mp", flavor: "development-mp", workers: 1, kindnet: false }');
    expect(captureOf("healthy")).toContain('{ flavor: "development", controlPlane: 1, workers: 2, kindnet: true }');
    expect(captureOf("machine-pools")).toContain(
      '{ flavor: "development-mp", controlPlane: 1, workers: 1, kindnet: false }',
    );
    expect(DEMO_NODE_KINDS["demo-md"]).toEqual(kindsOfTree("healthy"));
    expect(DEMO_NODE_KINDS["demo-mp"]).toEqual(kindsOfTree("machine-pools"));
  });

  it("leave out of the rules of the colors and the contrast the kinds whose objects have no status, which draw no mark", () => {
    const kinds = Object.entries(DEMO_NODE_KINDS).flatMap(([state, each]) =>
      each.filter((kind) => markless(state, kind)),
    );

    expect([...new Set(kinds)].sort()).toEqual([...MARKLESS_KINDS].sort());
    expect(MARKLESS_KINDS).toContain("ClusterResourceSetBinding");
  });
});

describe("the search and the refresh of the tree of the demo (P7)", () => {
  it("open the tree of freelens-capi-md with a search that matches and with its refresh, each photographed", () => {
    const tree = CATALOG.filter((entry) => entry.place === "cluster-tree" && entry.state === "demo-md");

    expect(tree.find((entry) => entry.steps.some((step) => "searchMatching" in step))?.shots[0]?.part).toBe("search");
    expect(tree.find((entry) => entry.steps.some((step) => "refresh" in step))?.shots[0]?.part).toBe("refreshed");
  });
});

describe('the entries of the page of the Machines (SPEC-0008, "Changes to the approved specs"; P7)', () => {
  const machines = CATALOG.filter((entry) => entry.place === "machines" || entry.place === "machine-details");

  it("open the page with every Machine of every state, with no Machine, with a search that matches nothing, with the filter of P2 on the Cluster of machine-states, with that by the MachinePool of machine-pools (SPEC-0010, P3), by the MachineDeployment of rolling-out (SPEC-0009, P10), by the control plane of healthy (SPEC-0011, P11), and by a health check and a drain rule of health-check-states (SPEC-0013, P8), the details of the Machines of six states, the five of machine-states among them, a Machine not found and an address that names none", () => {
    expect(machines.filter((entry) => entry.cluster === "definitions").map(entryName)).toEqual([
      "machines empty",
      "machines no-match",
      "machines machine-states filter",
      "machines machine-pools owner",
      "machines rolling-out owner",
      "machines every-state",
      "machine-details not-found",
      "machine-details address-with-no-machine",
      "machine-details machine-without-node without-node",
      "machine-details provisioning control-plane",
      "machine-details machine-states certificates-soon",
      "machine-details machine-states certificates-expired",
      "machine-details machine-states outdated",
      "machine-details machine-states node-gone",
      "machine-details machine-states draining",
      "machine-details healthy control-plane",
      "machine-details deleting worker",
      "machines healthy owner",
      "machines health-check-states health-check",
      "machine-details health-check-states watched",
      "machine-details health-check-states marks",
      "machines health-check-states drain-rule",
    ]);
    // The page with every state at the three widths, and each other entry at 1280.
    expect(shotNames(machines.filter((entry) => entry.cluster === "definitions"))).toHaveLength(24);
    expect(
      CATALOG.filter((entry) => viewName(entry.view) === "clusterPages machines" && entry.cluster === "definitions")
        .length,
    ).toBe(22);
    const filter = machines.find((entry) => entryName(entry) === "machines machine-states filter");

    expect(filter?.way).toEqual({ page: "machines", cluster: clusterAddressOf("machine-states") });
    expect(filter?.parts).toContainEqual({ testId: "capi-machines-cluster-chip" });

    const owner = machines.find((entry) => entryName(entry) === "machines machine-pools owner");
    const [pool] = ofKind(fixtureSet("machine-pools"), "MachinePool");

    expect(owner?.way).toEqual({
      page: "machines",
      owner: `cluster.x-k8s.io/MachinePool/${pool.metadata.namespace}/${pool.metadata.name}`,
    });
    expect(owner?.parts).toContainEqual({ testId: "capi-machines-owner-chip" });

    const byDeployment = machines.find((entry) => entryName(entry) === "machines rolling-out owner");
    const [deployment] = ofKind(fixtureSet("rolling-out"), "MachineDeployment");

    expect(byDeployment?.way).toEqual({
      page: "machines",
      owner: `cluster.x-k8s.io/MachineDeployment/${deployment.metadata.namespace}/${deployment.metadata.name}`,
    });
    expect(byDeployment?.parts).toContainEqual({ testId: "capi-machines-owner-chip" });
    expect(machines.find((entry) => entryName(entry) === "machines every-state")?.parts).toEqual([
      { columns: MACHINES_COLUMNS },
    ]);
    // The page with no Machine says so in its own words, which its part finds.
    expect(machines.find((entry) => entryName(entry) === "machines empty")?.parts).toContainEqual({
      testId: "capi-machines-empty",
    });
  });

  it("open each Machine of the cluster of the definitions by its address, a Machine of the files of its set, the five of machine-states those of its expectations", () => {
    for (const [state, named] of Object.entries(WALKED_MACHINES)) {
      const names = ofKind(fixtureSet(state), "Machine").map((machine) => machine.metadata.name);

      for (const [which, name] of Object.entries(named)) {
        expect(names, `${state} ${which}`).toContain(name);
        expect(machineAddressOf(state, which)).toBe(`${clusterAddressOf(state).split("/")[0]}/${name}`);
      }
    }
    expect(Object.values(WALKED_MACHINES["machine-states"] ?? {}).sort()).toEqual(
      Object.values(MACHINE_STATES.machines).sort(),
    );
    expect(machineAddressOf("machine-states", "draining")).toBe(
      `${MACHINE_STATES.namespace}/${MACHINE_STATES.machines.draining}`,
    );
    expect(() => machineAddressOf("healthy", "worker")).toThrow(
      "The walk opens no Machine worker of the state healthy",
    );
    // The details of each by the address of the page, its title, its Status and its Place found once.
    const draining = CATALOG.find((entry) => entryName(entry) === "machine-details machine-states draining");

    expect(draining?.way).toEqual({ page: "machines", details: machineAddressOf("machine-states", "draining") });
    expect(draining?.parts).toEqual([
      { text: `Machine: ${MACHINE_STATES.machines.draining}` },
      { testId: "capi-details-section-status" },
      { testId: "capi-machine-section-place" },
      { testId: "capi-machine-section-deletion" },
      { testId: "capi-details-section-events" },
    ]);
  });

  it("open the panel of a Machine in the details of the host from the list of the host for the Machines, and the draining Machine of machine-states as a node of the tree of its Cluster, by the address of the tree", () => {
    const panels = CATALOG.filter(
      (entry) => "hostList" in entry.way && entry.way.hostList === "machines.cluster.x-k8s.io",
    );

    expect(panels.map(entryName)).toEqual([
      "host-details machine-states machine",
      "host-details healthy machine",
      "host-details demo-md machine",
    ]);
    expect(panels[0]?.way).toEqual({
      hostList: "machines.cluster.x-k8s.io",
      details: machineAddressOf("machine-states", "draining"),
    });
    expect(
      panels.every((entry) => viewName(entry.view) === "kubeObjectDetailItems Machine cluster.x-k8s.io/v1beta2"),
    ).toBe(true);

    const node = CATALOG.find((entry) => entryName(entry) === "node-details machine-states machine-draining");

    expect(node?.way).toEqual({
      page: "cluster-tree",
      cluster: clusterAddressOf("machine-states"),
      details: `cluster.x-k8s.io/Machine/${MACHINE_STATES.machines.draining}`,
    });
    expect(node?.parts).toEqual([...nodePartsOf("Machine"), { testId: "capi-machine-section-deletion" }]);
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace, the filter of P2 on freelens-capi-md, the details of two workers and of a control plane Machine and the panel of that Machine, each Machine by its Cluster and its role, as the column Role writes it", () => {
    const demo = CATALOG.filter(
      (entry) =>
        entry.cluster === "demo" &&
        (viewName(entry.view).includes("machines") || viewName(entry.view).includes(" Machine ")),
    );

    expect(demo.map(entryName)).toEqual([
      "sidebar demo machines",
      "machines demo-md filter",
      "machines demo",
      "machine-details demo-md worker",
      "machine-details demo-mp worker",
      "machine-details demo-md control-plane",
      "host-details demo-md machine",
    ]);
    expect(
      demo.flatMap((entry) => entry.steps.flatMap((step) => ("machineOf" in step ? [step.machineOf] : []))),
    ).toEqual([
      { cluster: DEMO_CLUSTERS["demo-md"], role: MACHINE_WORDS.worker },
      { cluster: DEMO_CLUSTERS["demo-mp"], role: MACHINE_WORDS.worker },
      { cluster: DEMO_CLUSTERS["demo-md"], role: MACHINE_WORDS.controlPlane },
      { cluster: DEMO_CLUSTERS["demo-md"], role: MACHINE_WORDS.controlPlane },
    ]);
    expect(demo.find((entry) => entryName(entry) === "machines demo-md filter")?.way).toEqual({
      page: "machines",
      cluster: DEMO_CLUSTERS["demo-md"],
    });
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-machines.png",
      "machines-demo-md-filter.png",
      "machines-demo.png",
      "machines-demo-1024.png",
      "machines-demo-1920.png",
      "machine-details-demo-md-worker.png",
      "machine-details-demo-mp-worker.png",
      "machine-details-demo-md-control-plane.png",
      "host-details-demo-md-machine.png",
    ]);
    // The keyboard path on one entry of each new place, last among the entries of its place.
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "machines demo",
      "machine-details demo-md control-plane",
    ]);
  });

  it("read the columns of the page as its session reads them, by the titles and the ids of the heads of the page", () => {
    expect(MACHINES_COLUMNS).toEqual(MACHINE_COLUMNS);
    expect(MACHINES_COLUMN_IDS).toEqual(MACHINES_COLUMNS.map((title) => title.toLowerCase()));
    expect(MACHINES_PAGE).toBe("machines");
  });
});

// What the entries of a kind of SPEC-0009 are read against, for the cases that hold for both.
const REPLICA_KINDS = [
  {
    kind: "MachineDeployment",
    page: MACHINE_DEPLOYMENTS_PAGE,
    details: "machine-deployment-details",
    list: MACHINE_DEPLOYMENT_LIST,
    sections: MACHINE_DEPLOYMENT_SECTIONS,
    walked: WALKED_MACHINE_DEPLOYMENTS,
    addressOf: machineDeploymentAddressOf,
    nobody: "address-with-no-deployment",
    filtered: "rollout-states",
    sidebar: "Machine Deployments",
    demo: "deployment",
    steps: [1, 2],
    // The details that the walk opens, those of healthy and deleting last, whose references it follows.
    opened: [
      "rolling-out deployment",
      "scaling-up-held deployment",
      "scaling-down deployment",
      "remediation deployment",
      "paused deployment",
      "without-topology deployment",
      "no-status deployment",
      "rollout-states on-delete",
      "rollout-states paused",
      "rollout-states percentages",
      "healthy deployment",
      "deleting deployment",
    ],
    node: "deployment",
    panel: "deployment",
    part: "machine-deployment",
  },
  {
    kind: "MachineSet",
    page: MACHINE_SETS_PAGE,
    details: "machine-set-details",
    list: MACHINE_SET_LIST,
    sections: MACHINE_SET_SECTIONS,
    walked: WALKED_MACHINE_SETS,
    addressOf: machineSetAddressOf,
    nobody: "address-with-no-set",
    filtered: "rolling-out",
    sidebar: "Machine Sets",
    demo: "set",
    steps: [3, 3],
    opened: [
      "rolling-out old",
      "machine-without-node stand-alone",
      "health-check-states stand-alone",
      "no-status stand-alone",
    ],
    node: "current",
    panel: "current",
    part: "machine-set",
  },
] as const;

describe.each(REPLICA_KINDS)("the entries of the page of the $kind objects (SPEC-0009, Pull requests, 7)", (of) => {
  const { kind, page, details, list, sections, walked, addressOf } = of;
  const entries = CATALOG.filter((entry) => entry.place === page || entry.place === details);
  const definitions = entries.filter((entry) => entry.cluster === "definitions");
  const named = (name: string) => CATALOG.find((entry) => entryName(entry) === name);

  it("open the page with every object of every state, with none, with a search that matches nothing and with the filter by a Cluster, the details of an object not found, of an address that names none and of each object of the walk", () => {
    expect(definitions.map(entryName)).toEqual([
      `${page} empty`,
      `${page} no-match`,
      `${page} ${of.filtered} filter`,
      `${page} every-state`,
      `${details} not-found`,
      `${details} ${of.nobody}`,
      ...of.opened.map((name) => `${details} ${name}`),
    ]);
    // The page with every state at the three widths, and each other entry at 1280.
    expect(shotNames(definitions)).toHaveLength(definitions.length + 2);
    expect(shotNames(definitions).filter((name) => name.startsWith(`${page}-every-state`))).toHaveLength(3);
    expect(named(`${page} ${of.filtered} filter`)?.way).toEqual({ page, cluster: clusterAddressOf(of.filtered) });
    expect(named(`${page} ${of.filtered} filter`)?.parts).toContainEqual({ testId: `${list.pageTestId}-cluster-chip` });
    expect(named(`${page} empty`)?.parts).toContainEqual({ testId: `${list.pageTestId}-empty` });
    expect(named(`${details} not-found`)?.parts).toEqual([
      { text: `${kind}: pre-review-not-found` },
      { testId: "capi-details-not-found" },
    ]);
    expect(named(`${details} ${of.nobody}`)?.parts).toEqual([{ testId: "capi-details-invalid" }]);
  });

  it("open each object by its address, an object of the files of its set, by a section that its details have and by its events, which end them (SPEC-0017, P1)", () => {
    const sectionIds = sections.map((section) => replicaSectionTestId(list, section));

    for (const [state, which, name] of Object.entries(walked).flatMap(([state, each]) =>
      Object.entries(each).map(([which, name]) => [state, which, name] as const),
    )) {
      const address = addressOf(state, which);
      const entry = named(`${details} ${state} ${which}`);

      expect(
        ofKind(fixtureSet(state), kind).map((each) => each.metadata.name),
        `${state} ${which}`,
      ).toContain(name);
      expect(address).toBe(`${clusterAddressOf(state).split("/")[0]}/${name}`);
      if (entry === undefined) {
        // The two that the walk opens in the panel of the host or as a node of the tree alone.
        expect([of.panel, of.node], `${state} ${which}`).toContain(which);
        continue;
      }
      expect(entry.way).toEqual({ page, details: address });
      expect(entry.parts.slice(0, 3)).toEqual([
        { text: `${kind}: ${name}` },
        { testId: replicaSectionTestId(list, "status") },
        { testId: replicaSectionTestId(list, "place") },
      ]);
      for (const part of entry.parts.slice(1, -1)) {
        expect(sectionIds, `${state} ${which}`).toContain("testId" in part ? part.testId : "");
      }
      expect(entry.parts.slice(-1)).toEqual([{ testId: "capi-details-section-events" }]);
    }
    expect(() => addressOf("kamaji-healthy", "deployment")).toThrow(
      `The walk opens no ${kind} deployment of the state kamaji-healthy`,
    );
  });

  it("open its panel in the details of the host of the object of healthy, from the list of the host for the kind, and one of rolling-out as a node of the tree of its Cluster", () => {
    const hostList = `${list.plural.toLowerCase()}.cluster.x-k8s.io`;
    const panels = CATALOG.filter((entry) => "hostList" in entry.way && entry.way.hostList === hostList);

    expect(panels.map(entryName)).toEqual([`host-details healthy ${of.part}`]);
    expect(panels[0]?.way).toEqual({ hostList, details: addressOf("healthy", of.panel) });
    expect(viewName(panels[0]?.view as Entry["view"])).toBe(`kubeObjectDetailItems ${kind} cluster.x-k8s.io/v1beta2`);

    const id = `cluster.x-k8s.io/${kind}/${addressOf("rolling-out", of.node).split("/")[1]}`;
    const node = named(`node-details rolling-out ${of.part}`);

    expect(node?.way).toEqual({ page: "cluster-tree", cluster: clusterAddressOf("rolling-out"), details: id });
    expect(node?.parts.slice(0, -1)).toEqual(nodePartsOf(kind));
    expect(rowsOf("rolling-out").map((row) => row.id)).toContain(id);
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace and the details of the object of freelens-capi-md by its Cluster, with the keyboard path on the page and on the details, each by its step of TRY-IT.md", () => {
    const demo = CATALOG.filter((entry) => entry.cluster === "demo" && viewName(entry.view).includes(` ${page}`));
    const walk = "Walk through the MachineDeployments and the MachineSets";

    expect(demo.map(entryName)).toEqual([`sidebar demo ${page}`, `${page} demo`, `${details} demo-md ${of.demo}`]);
    expect(demo.map((entry) => entry.steps)).toEqual([
      [{ expandParent: true }],
      [],
      [{ replicasOf: { kind, cluster: DEMO_CLUSTERS["demo-md"] } }],
    ]);
    expect(demo[0]?.parts).toEqual([{ text: of.sidebar }]);
    expect(demo.map((entry) => entry.walkthrough)).toEqual([
      `${walk} ${of.steps[0]}`,
      `${walk} ${of.steps[0]}`,
      `${walk} ${of.steps[1]}`,
    ]);
    // The heading that those steps are under.
    expect(readOf("docs/development/TRY-IT.md")).toContain(`\n## ${walk}\n`);
    expect(shotNames(demo)).toEqual([
      `sidebar-demo-${page}.png`,
      `${page}-demo.png`,
      `${page}-demo-1024.png`,
      `${page}-demo-1920.png`,
      `${details}-demo-md-${of.demo}.png`,
    ]);
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      `${page} demo`,
      `${details} demo-md ${of.demo}`,
    ]);
  });
});

describe("the columns and the objects of the pages of the MachineDeployments and of the MachineSets (SPEC-0009)", () => {
  it("are read by the walk as their session reads them, by the titles and the ids of the heads of the pages", () => {
    const idsOf = (titles: readonly string[]) =>
      titles.map((title) =>
        title.replace("MachineDeployment", "Machine Deployment").toLowerCase().replaceAll(" ", "-"),
      );

    expect(MACHINE_DEPLOYMENTS_COLUMNS).toEqual(MACHINE_DEPLOYMENT_COLUMNS);
    expect(MACHINE_DEPLOYMENTS_COLUMN_IDS).toEqual(idsOf(MACHINE_DEPLOYMENTS_COLUMNS));
    expect(MACHINE_SETS_COLUMNS).toEqual(MACHINE_SET_COLUMNS);
    expect(MACHINE_SETS_COLUMN_IDS).toEqual(idsOf(MACHINE_SETS_COLUMNS));
    // The ids are those that the pages give their columns.
    for (const [file, ids] of [
      ["machine-deployments-page-v1beta2.tsx", MACHINE_DEPLOYMENTS_COLUMN_IDS],
      ["machine-sets-page-v1beta2.tsx", MACHINE_SETS_COLUMN_IDS],
    ] as const) {
      const sources = `${readOf(`src/renderer/pages/${file}`)}${readOf("src/renderer/pages/replica-list.tsx")}`;

      for (const id of ids) expect(sources, `${file} ${id}`).toContain(`"${id}"`);
    }
  });

  it("are every MachineDeployment of the states whose details the walk opens, and of the MachineSets the two of rolling-out and those that no MachineDeployment controls", () => {
    for (const [state, named] of Object.entries(WALKED_MACHINE_DEPLOYMENTS)) {
      expect(Object.values(named).sort(), state).toEqual(
        ofKind(fixtureSet(state), "MachineDeployment")
          .map((each) => each.metadata.name)
          .sort(),
      );
    }

    const setsOf = (state: string) => ofKind(fixtureSet(state), "MachineSet");
    const controlled = (set: KubeObjectData) =>
      (set.metadata.ownerReferences ?? []).some((owner) => owner.kind === "MachineDeployment");

    expect(Object.values(WALKED_MACHINE_SETS["rolling-out"] ?? {}).sort()).toEqual(
      setsOf("rolling-out")
        .map((each) => each.metadata.name)
        .sort(),
    );
    expect(
      Object.entries(WALKED_MACHINE_SETS)
        .flatMap(([state, named]) => (named["stand-alone"] === undefined ? [] : [`${state} ${named["stand-alone"]}`]))
        .sort(),
    ).toEqual(
      SET_STATES.flatMap(({ name: state }) =>
        setsOf(state)
          .filter((set) => !controlled(set as unknown as KubeObjectData))
          .map((set) => `${state} ${set.metadata.name}`),
      ).sort(),
    );
  });
});

describe("the entries of the page of the MachinePools (SPEC-0010, The pass of SPEC-0007)", () => {
  const pools = CATALOG.filter((entry) => entry.place === "machine-pools" || entry.place === "machine-pool-details");

  it("open the page with every MachinePool of every state, with none, with a search that matches nothing and with the filter by the Cluster of machine-pool-states, the details of the pools of three sets and of the eight of machine-pool-states, a MachinePool not found and an address that names none", () => {
    const definitions = pools.filter((entry) => entry.cluster === "definitions");

    expect(definitions.map(entryName)).toEqual([
      "machine-pools empty",
      "machine-pools no-match",
      "machine-pools machine-pool-states filter",
      "machine-pools every-state",
      "machine-pool-details not-found",
      "machine-pool-details address-with-no-pool",
      "machine-pool-details machine-pools pool",
      "machine-pool-details machine-pool-without-machines pool",
      "machine-pool-details no-status pool",
      "machine-pool-details machine-pool-states scaling-up",
      "machine-pool-details machine-pool-states autoscaled",
      "machine-pool-details machine-pool-states two-versions",
      "machine-pool-details machine-pool-states many",
      "machine-pool-details machine-pool-states deleting",
      "machine-pool-details machine-pool-states paused",
      "machine-pool-details machine-pool-states provisioning",
      "machine-pool-details machine-pool-states no-machine-yet",
    ]);
    // The page with every state at the three widths, and each other entry at 1280.
    expect(shotNames(definitions)).toHaveLength(19);

    const partsOf = (name: string) => definitions.find((entry) => entryName(entry) === name)?.parts;

    expect(definitions.find((entry) => entry.state === "machine-pool-states")?.way).toEqual({
      page: "machine-pools",
      cluster: clusterAddressOf("machine-pool-states"),
    });
    expect(partsOf("machine-pools machine-pool-states filter")).toContainEqual({
      testId: "capi-machine-pools-cluster-chip",
    });
    expect(partsOf("machine-pools empty")).toContainEqual({ testId: "capi-machine-pools-empty" });
    expect(partsOf("machine-pool-details not-found")).toContainEqual({ testId: "capi-details-not-found" });
    expect(partsOf("machine-pool-details address-with-no-pool")).toEqual([{ testId: "capi-details-invalid" }]);
  });

  it("open each MachinePool of the cluster of the definitions by its address, every pool of its set, the eight of machine-pool-states those of its expectations, by a section that the details of a pool have and by its events, which end them (SPEC-0017, P1)", () => {
    const sections = MACHINE_POOL_SECTIONS.map(poolSectionTestId);

    for (const [state, named] of Object.entries(WALKED_MACHINE_POOLS)) {
      const names = ofKind(fixtureSet(state), "MachinePool").map((pool) => pool.metadata.name);

      expect(Object.values(named).sort(), state).toEqual(names.sort());
      for (const [which, name] of Object.entries(named)) {
        const address = machinePoolAddressOf(state, which);
        const entry = pools.find((each) => entryName(each) === `machine-pool-details ${state} ${which}`);

        expect(address).toBe(`${clusterAddressOf(state).split("/")[0]}/${name}`);
        expect(entry?.way).toEqual({ page: "machine-pools", details: address });
        expect(entry?.parts.slice(0, 1)).toEqual([{ text: `MachinePool: ${name}` }]);
        for (const part of entry?.parts.slice(1, -1) ?? []) {
          expect(sections).toContain("testId" in part ? part.testId : "");
        }
        expect(entry?.parts.slice(-1)).toEqual([{ testId: "capi-details-section-events" }]);
      }
    }
    expect(Object.values(WALKED_MACHINE_POOLS["machine-pool-states"] ?? {}).sort()).toEqual(
      Object.values(MACHINE_POOL_STATES.pools).sort(),
    );
    expect(clusterAddressOf("machine-pool-states")).toBe(
      `${MACHINE_POOL_STATES.namespace}/${MACHINE_POOL_STATES.cluster}`,
    );
    expect(machinePoolAddressOf("machine-pool-states", "many").split("/")[1]).toBe(MACHINE_POOL_STATES.pools.many);
    expect(() => machinePoolAddressOf("healthy", "pool")).toThrow(
      "The walk opens no MachinePool pool of the state healthy",
    );
  });

  it("open the whole list of the Nodes of the pool of 30 by the button that its section draws, and photograph it from the count of that section (SPEC-0010, P8)", () => {
    const many = pools.find((entry) => entryName(entry) === "machine-pool-details machine-pool-states many");
    const pool = ofKind(fixtureSet("machine-pool-states"), "MachinePool").find(
      (each) => each.metadata.name === MACHINE_POOL_STATES.pools.many,
    );
    const nodes = (pool?.status as { nodeRefs?: unknown[] } | undefined)?.nodeRefs ?? [];
    const { more } = namesShown(nodes.length, 0);

    expect(more).toBe(10);
    expect(many?.steps).toEqual([{ click: { role: "button", name: MACHINE_POOL_DETAIL_WORDS.showMore(more) } }]);
    // One press draws every name.
    expect(namesShown(nodes.length, 1).more).toBe(0);
    expect(many?.parts).toContainEqual({ testId: poolSectionTestId("nodes") });
    expect(many?.shots.map((shot) => shot.keep)).toEqual([{ selector: POOL_NODE_COUNT, by: "start" }]);
    expect(pools.filter((entry) => entry !== many && entry.shots.some((shot) => shot.keep !== undefined))).toEqual([]);
  });

  it("open the panel of a MachinePool in the details of the host from the list of the host for the MachinePools, and the pool of machine-pool-states that scales up as a node of the tree of its Cluster", () => {
    const panel = CATALOG.filter(
      (entry) => "hostList" in entry.way && entry.way.hostList === "machinepools.cluster.x-k8s.io",
    );

    expect(panel.map(entryName)).toEqual(["host-details machine-pools machine-pool"]);
    expect(panel[0]?.way).toEqual({
      hostList: "machinepools.cluster.x-k8s.io",
      details: machinePoolAddressOf("machine-pools", "pool"),
    });
    expect(panel.map((entry) => viewName(entry.view))).toEqual([
      "kubeObjectDetailItems MachinePool cluster.x-k8s.io/v1beta2",
    ]);

    const node = CATALOG.find(
      (entry) => entryName(entry) === "node-details machine-pool-states machine-pool-scaling-up",
    );

    expect(node?.way).toEqual({
      page: "cluster-tree",
      cluster: clusterAddressOf("machine-pool-states"),
      details: `cluster.x-k8s.io/MachinePool/${MACHINE_POOL_STATES.pools.scalingUp}`,
    });
    expect(node?.parts).toEqual([...nodePartsOf("MachinePool"), { testId: poolSectionTestId("replicas") }]);
    // The node is one of the tree of its Cluster.
    expect(rowsOf("machine-pool-states").map((row) => row.id)).toContain(
      `cluster.x-k8s.io/MachinePool/${MACHINE_POOL_STATES.pools.scalingUp}`,
    );
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace and the details of the pool of freelens-capi-mp by its Cluster, with the keyboard path on the page and on the details", () => {
    const demo = CATALOG.filter((entry) => entry.cluster === "demo" && /machine-pools/.test(viewName(entry.view)));

    expect(demo.map(entryName)).toEqual([
      "sidebar demo machine-pools",
      "machine-pools demo",
      "machine-pool-details demo-mp pool",
    ]);
    expect(demo.map((entry) => entry.steps)).toEqual([
      [{ expandParent: true }],
      [],
      [{ machinePoolOf: { cluster: DEMO_CLUSTERS["demo-mp"] } }],
    ]);
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-machine-pools.png",
      "machine-pools-demo.png",
      "machine-pools-demo-1024.png",
      "machine-pools-demo-1920.png",
      "machine-pool-details-demo-mp-pool.png",
    ]);
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "machine-pools demo",
      "machine-pool-details demo-mp pool",
    ]);
  });

  it("read the columns of the page as its session reads them, by the titles and the ids of the heads of the page", () => {
    expect(MACHINE_POOLS_COLUMNS).toEqual(MACHINE_POOL_COLUMNS);
    expect(MACHINE_POOLS_COLUMN_IDS).toEqual(MACHINE_POOLS_COLUMNS.map((title) => title.toLowerCase()));
    expect(MACHINE_POOLS_PAGE).toBe("machine-pools");
  });
});

describe("the entries of the page of the control planes (SPEC-0011, The pass of SPEC-0007)", () => {
  const planes = CATALOG.filter((entry) => ["control-planes", "control-plane-details"].includes(entry.place));

  it("open the page with every control plane of every state, with none, with a search that matches nothing and with the filter by the Cluster of healthy, the details that the spec names, those of the three sets of P16 and of the two templates among them, a control plane not found and an address that names none", () => {
    const definitions = planes.filter((entry) => entry.cluster === "definitions");
    const partsOf = (name: string) => definitions.find((entry) => entryName(entry) === name)?.parts;

    expect(definitions.map(entryName)).toEqual([
      "control-planes empty",
      "control-planes no-match",
      "control-planes healthy filter",
      "control-planes every-state",
      "control-plane-details not-found",
      "control-plane-details address-with-no-control-plane",
      "control-plane-details upgrading control-plane",
      "control-plane-details machine-states control-plane",
      "control-plane-details kamaji-healthy control-plane",
      "control-plane-details control-plane-single control-plane",
      "control-plane-details control-plane-remediating control-plane",
      "control-plane-details control-plane-external-etcd control-plane",
      "control-plane-details machine-states template",
      "control-plane-details deleting control-plane",
      "control-plane-details healthy control-plane",
      "control-plane-details healthy template",
    ]);
    expect(definitions.find((entry) => entryName(entry) === "control-planes healthy filter")?.way).toEqual({
      page: "control-planes",
      cluster: clusterAddressOf("healthy"),
    });
    expect(partsOf("control-planes healthy filter")).toContainEqual({ testId: "capi-control-planes-cluster-chip" });
    expect(partsOf("control-planes every-state")).toEqual([{ columns: CONTROL_PLANES_COLUMNS }]);
    expect(partsOf("control-planes empty")).toContainEqual({ testId: "capi-control-planes-empty" });
    expect(partsOf("control-plane-details not-found")).toEqual([
      { text: "KubeadmControlPlane: pre-review-not-found" },
      { testId: "capi-details-not-found" },
    ]);
    expect(partsOf("control-plane-details address-with-no-control-plane")).toEqual([
      { testId: "capi-details-invalid" },
    ]);
  });

  it("open each control plane and each template of the cluster of the definitions by its address, an object of its set, by sections that its details have and by its events, which end them (SPEC-0017, P1)", () => {
    const opened: string[] = [];

    for (const [state, named] of Object.entries(WALKED_CONTROL_PLANES)) {
      for (const [which, of] of Object.entries(named)) {
        const [kind, name] = of.split("/");
        const [namespace] = clusterAddressOf(state).split("/");
        const address = `controlplane.cluster.x-k8s.io/${kind}/${namespace}/${name}`;
        const entry = planes.find((each) => entryName(each) === `control-plane-details ${state} ${which}`);
        const sections = kind.endsWith("Template")
          ? CONTROL_PLANE_TEMPLATE_SECTIONS.map((section) => `capi-template-details-section-${section}`)
          : (kind === "KubeadmControlPlane" ? KUBEADM_CONTROL_PLANE_SECTIONS : OTHER_CONTROL_PLANE_SECTIONS).map(
              (section) =>
                section === "status" ? "capi-details-section-status" : `capi-control-plane-section-${section}`,
            );

        expect(
          ofKind(fixtureSet(state), kind).map((each) => `${each.metadata.namespace}/${each.metadata.name}`),
          `${state} ${which}`,
        ).toContain(`${namespace}/${name}`);
        expect(walkedControlPlaneOf(state, which)).toBe(address);
        expect(entry?.way).toEqual({ page: "control-planes", details: address });
        expect(entry?.parts.at(0)).toEqual({ text: `${kind}: ${name}` });
        expect(entry?.parts.at(-1)).toEqual({ testId: "capi-details-section-events" });

        const read = (entry?.parts ?? []).slice(1, -1).map((part) => ("testId" in part ? part.testId : ""));

        expect(read.length, `${state} ${which}`).toBeGreaterThan(2);
        expect(read.filter((testId) => !sections.includes(testId))).toEqual([]);
        opened.push(entryName(entry as Entry));
      }
    }
    // None is opened by another entry of a state of the fixtures.
    expect(
      planes
        .filter((entry) => entry.cluster === "definitions" && entry.place === "control-plane-details")
        .filter((entry) => SET_STATES.some((state) => state.name === entry.state))
        .map(entryName)
        .sort(),
    ).toEqual(opened.sort());
    expect(() => walkedControlPlaneOf("upgrading", "template")).toThrow(
      "The walk opens no control plane template of the state upgrading",
    );
  });

  it("open the panel of the KubeadmControlPlane of healthy in the details of the host from the list of the host for its kind, that control plane as a node of the tree, and the page of the Machines under the chip of its owner (P7; SPEC-0011, P5, P11, P15)", () => {
    const address = walkedControlPlaneOf("healthy", "control-plane");
    const entryOf = (name: string) => CATALOG.find((entry) => entryName(entry) === name);
    const panel = entryOf("host-details healthy control-plane");

    expect(panel?.way).toEqual({
      hostList: "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
      details: address.replace("controlplane.cluster.x-k8s.io/KubeadmControlPlane/", ""),
    });
    expect(viewName(panel?.view as Entry["view"])).toBe(
      "kubeObjectDetailItems KubeadmControlPlane controlplane.cluster.x-k8s.io/v1beta2",
    );
    expect(entryOf("node-details healthy kubeadmcontrolplane")?.parts).toEqual(nodePartsOf("KubeadmControlPlane"));
    expect(entryOf("machines healthy owner")?.way).toEqual({ page: "machines", owner: address });
    expect(entryOf("machines healthy owner")?.parts).toContainEqual({ testId: "capi-machines-owner-chip" });
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace and the details of the control plane of freelens-capi-md by its Cluster, with the keyboard path on the page and on the details", () => {
    const demo = CATALOG.filter((entry) => entry.cluster === "demo" && /control-planes/.test(viewName(entry.view)));

    expect(demo.map(entryName)).toEqual([
      "sidebar demo control-planes",
      "control-planes demo",
      "control-plane-details demo-md control-plane",
    ]);
    expect(demo.map((entry) => entry.steps)).toEqual([
      [{ expandParent: true }],
      [],
      [{ controlPlaneOf: { cluster: DEMO_CLUSTERS["demo-md"] } }],
    ]);
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-control-planes.png",
      "control-planes-demo.png",
      "control-planes-demo-1024.png",
      "control-planes-demo-1920.png",
      "control-plane-details-demo-md-control-plane.png",
    ]);
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "control-planes demo",
      "control-plane-details demo-md control-plane",
    ]);
  });

  it("read the columns of the page as its session reads them, by the titles and the ids of the heads of the page", () => {
    expect(CONTROL_PLANES_COLUMNS).toEqual(CONTROL_PLANE_COLUMNS);
    expect(CONTROL_PLANES_COLUMN_IDS).toEqual(CONTROL_PLANES_COLUMNS.map((title) => title.toLowerCase()));
    expect(CONTROL_PLANES_PAGE).toBe("control-planes");
  });
});

describe("the entries of the page of the ClusterClasses (SPEC-0012, The pass of SPEC-0007)", () => {
  const classes = CATALOG.filter(
    (entry) => entry.place === "cluster-classes" || entry.place === "cluster-class-details",
  );

  it("open the page with every ClusterClass of every state, with none and with a search that matches nothing, the details of the classes of the sets of P15 and of that of healthy, a ClusterClass not found and an address that names none", () => {
    const definitions = classes.filter((entry) => entry.cluster === "definitions");
    const partsOf = (name: string) => definitions.find((entry) => entryName(entry) === name)?.parts;

    expect(definitions.map(entryName)).toEqual([
      "cluster-classes empty",
      "cluster-classes no-match",
      "cluster-classes every-state",
      "cluster-class-details not-found",
      "cluster-class-details address-with-no-class",
      "cluster-class-details topology-states call-failed",
      "cluster-class-details topology-states conflict",
      "cluster-class-details topology-states full",
      "cluster-class-details topology-states old-reference",
      "cluster-class-details topology-states older-generation",
      "cluster-class-details topology-failed class",
      "cluster-class-details topology-hook-blocked class",
      "cluster-class-details topology-deferred class",
      "cluster-class-details topology-pending class",
      "cluster-class-details healthy class",
    ]);
    // The page with every state at the three widths, and each other entry at 1280.
    expect(shotNames(definitions)).toHaveLength(17);
    expect(partsOf("cluster-classes every-state")).toEqual([{ columns: CLUSTER_CLASSES_COLUMNS }]);
    expect(partsOf("cluster-classes empty")).toContainEqual({ testId: "capi-cluster-classes-empty" });
    expect(partsOf("cluster-class-details not-found")).toContainEqual({ testId: "capi-details-not-found" });
    expect(partsOf("cluster-class-details address-with-no-class")).toEqual([{ testId: "capi-details-invalid" }]);
  });

  it("open each ClusterClass of the cluster of the definitions by its address, every class of its set, by sections that the details of a class have and by its events, which end them (SPEC-0017, P1)", () => {
    const sections = CLUSTER_CLASS_SECTIONS.map(classSectionTestId);

    for (const [state, named] of Object.entries(WALKED_CLUSTER_CLASSES)) {
      const names = ofKind(fixtureSet(state), "ClusterClass").map((each) => each.metadata.name);

      expect(Object.values(named).sort(), state).toEqual(names.sort());
      for (const [which, name] of Object.entries(named)) {
        const address = clusterClassAddressOf(state, which);
        const entry = classes.find((each) => entryName(each) === `cluster-class-details ${state} ${which}`);

        expect(address).toBe(`${clusterAddressOf(state).split("/")[0]}/${name}`);
        expect(entry?.way).toEqual({ page: "cluster-classes", details: address });
        expect(entry?.parts.slice(0, 1)).toEqual([{ text: `ClusterClass: ${name}` }]);
        for (const part of entry?.parts.slice(1, -1) ?? []) {
          expect(sections, `${state} ${which}`).toContain("testId" in part ? part.testId : "");
        }
        expect(entry?.parts.slice(-1)).toEqual([{ testId: "capi-details-section-events" }]);
      }
    }
    // The classes of P15 are those of the expectations of their session.
    expect(Object.values(WALKED_CLUSTER_CLASSES["topology-states"] ?? {}).sort()).toEqual(
      Object.values(P15_STATES.classes).sort(),
    );
    for (const state of ONE_CLASS_STATES) expect(clusterClassAddressOf(state, "class").split("/")[1]).toBe(state);
    expect(clusterClassAddressOf("topology-states", "full")).toBe(`${P15_STATES.namespace}/${P15_STATES.classes.full}`);
    expect(() => clusterClassAddressOf("healthy", "full")).toThrow(
      "The walk opens no ClusterClass full of the state healthy",
    );
  });

  it("open the panel of a ClusterClass in the details of the host from the list of the host for the ClusterClasses, and the class of topology-states with every section as a node of the tree of its Cluster", () => {
    const panels = CATALOG.filter(
      (entry) => "hostList" in entry.way && entry.way.hostList === "clusterclasses.cluster.x-k8s.io",
    );

    expect(panels.map(entryName)).toEqual(["host-details healthy cluster-class"]);
    expect(panels[0]?.way).toEqual({
      hostList: "clusterclasses.cluster.x-k8s.io",
      details: clusterClassAddressOf("healthy", "class"),
    });
    expect(panels.map((entry) => viewName(entry.view))).toEqual([
      "kubeObjectDetailItems ClusterClass cluster.x-k8s.io/v1beta2",
    ]);

    const node = CATALOG.find((entry) => entryName(entry) === "node-details topology-states cluster-class-full");
    const id = `cluster.x-k8s.io/ClusterClass/${P15_STATES.classes.full}`;

    expect(node?.way).toEqual({ page: "cluster-tree", cluster: clusterAddressOf("topology-states"), details: id });
    expect(node?.parts).toEqual([...nodePartsOf("ClusterClass"), { testId: classSectionTestId("variables") }]);
    // The node is one of the tree of its Cluster.
    expect(rowsOf("topology-states").map((row) => row.id)).toContain(id);
  });

  it("open the page of the Clusters under the chip of the ClusterClass of healthy, with its namespace selected, and with another one selected, where the page says that it did not read it (SPEC-0012, P4)", () => {
    const filtered = CATALOG.filter((entry) => "class" in entry.way && entry.way.class !== undefined);

    expect(filtered.map((entry) => `${entryName(entry)}: ${entry.namespaces}`)).toEqual([
      "clusters class-not-selected: with-no-cluster",
      "clusters healthy class: of-state",
    ]);
    for (const entry of filtered) {
      expect(entry.way).toEqual({ page: "clusters", class: clusterClassAddressOf("healthy", "class") });
      expect(entry.parts).toContainEqual({ testId: "capi-clusters-class-chip" });
    }
    expect(filtered[0]?.parts).toContainEqual({ testId: "capi-clusters-filter-outside" });
  });

  it("name the section Topology in the details of the Cluster of upgrading and of each set of P15, and in no other details, each of them a Cluster with a topology (SPEC-0012, The pass of SPEC-0007)", () => {
    expect([...TOPOLOGY_STATES].sort()).toEqual(
      ["upgrading", P15_STATES.state, ...ONE_CLASS_STATES, SHARED_CLASS_STATE].sort(),
    );
    expect(
      CATALOG.filter((entry) => entry.parts.some((part) => "testId" in part && part.testId === TOPOLOGY_SECTION))
        .map(entryName)
        .sort(),
    ).toEqual(TOPOLOGY_STATES.map((state) => `cluster-details ${state}`).sort());
    for (const state of TOPOLOGY_STATES) {
      const cluster = ofKind(fixtureSet(state), "Cluster").find(
        (each) => `${each.metadata.namespace}/${each.metadata.name}` === clusterAddressOf(state),
      );

      expect((cluster?.spec as { topology?: object } | undefined)?.topology, state).toBeDefined();
    }
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace and the details of the one class of its Clusters, with the keyboard path on the page and on the details", () => {
    const demo = CATALOG.filter((entry) => entry.cluster === "demo" && /cluster-classes/.test(viewName(entry.view)));

    expect(DEMO_CLUSTER_CLASS).toBe(`${DEMO_CLUSTERS["demo-md"]?.split("/")[0]}/${QUICK_START}`);
    expect(demo.map(entryName)).toEqual([
      "sidebar demo cluster-classes",
      "cluster-classes demo",
      "cluster-class-details demo class",
    ]);
    expect(demo.map((entry) => entry.steps)).toEqual([[{ expandParent: true }], [], []]);
    expect(demo[2]?.way).toEqual({ page: "cluster-classes", details: DEMO_CLUSTER_CLASS });
    expect(shotNames(demo)).toEqual([
      "sidebar-demo-cluster-classes.png",
      "cluster-classes-demo.png",
      "cluster-classes-demo-1024.png",
      "cluster-classes-demo-1920.png",
      "cluster-class-details-demo-class.png",
    ]);
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "cluster-classes demo",
      "cluster-class-details demo class",
    ]);
  });

  it("read the columns of the page as its session reads them, by the titles and the ids of the heads of the page", () => {
    expect(CLUSTER_CLASSES_COLUMNS).toEqual(CLUSTER_CLASS_COLUMNS);
    expect(CLUSTER_CLASSES_COLUMN_IDS).toEqual(
      CLUSTER_CLASSES_COLUMNS.map((title) => title.toLowerCase().replaceAll(" ", "-")),
    );
    expect(CLUSTER_CLASSES_PAGE).toBe("cluster-classes");
  });
});

describe("the entries of the page of the ClusterResourceSets (SPEC-0014, Pull requests, 3)", () => {
  const sets = CATALOG.filter(
    (entry) => entry.place === "cluster-resource-sets" || entry.place === "cluster-resource-set-details",
  );
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;
  const idsOf = (parts: Entry["parts"]) => parts.flatMap((part) => ("testId" in part ? [part.testId] : []));
  // Those of its parts that are none of some sections, each by the test id of its heading.
  const outside = (entry: Entry | undefined, sections: readonly string[]) =>
    idsOf(entry?.parts ?? []).filter((id) => !sections.map((name) => `capi-details-section-${name}`).includes(id));

  it("open the page with every ClusterResourceSet of every state, with none, with a search that matches nothing and under the chip of the Cluster of healthy, the details of the sets of healthy, of paused and of provisioning, a set not found and an address that names none", () => {
    const definitions = sets.filter((entry) => entry.cluster === "definitions");
    const entryOf = (name: string) => definitions.find((entry) => entryName(entry) === name);

    expect(definitions.map(entryName)).toEqual([
      "cluster-resource-sets empty",
      "cluster-resource-sets no-match",
      "cluster-resource-sets every-state",
      "cluster-resource-sets healthy filter",
      "cluster-resource-set-details not-found",
      "cluster-resource-set-details address-with-no-set",
      "cluster-resource-set-details paused",
      "cluster-resource-set-details provisioning",
      "cluster-resource-set-details healthy",
    ]);
    expect(entryOf("cluster-resource-sets every-state")?.parts).toEqual([{ columns: CLUSTER_RESOURCE_SETS_COLUMNS }]);
    expect(entryOf("cluster-resource-sets empty")?.parts).toContainEqual({
      testId: "capi-cluster-resource-sets-empty",
    });
    expect(entryOf("cluster-resource-sets healthy filter")?.way).toEqual({
      page: "cluster-resource-sets",
      cluster: clusterAddressOf("healthy"),
    });
    expect(entryOf("cluster-resource-sets healthy filter")?.parts).toContainEqual({
      testId: CLUSTER_RESOURCE_SETS_CHIP,
    });
    expect(entryOf("cluster-resource-set-details not-found")?.parts).toContainEqual({
      testId: "capi-details-not-found",
    });
    expect(entryOf("cluster-resource-set-details address-with-no-set")?.parts).toEqual([
      { testId: "capi-details-invalid" },
    ]);
  });

  it("open each set by its address, the one set of its state, by sections that its details have and by its events, which end them (SPEC-0017, P1)", () => {
    for (const state of WALKED_CLUSTER_RESOURCE_SETS) {
      const address = clusterResourceSetAddressOf(state);
      const entry = sets.find((each) => entryName(each) === `cluster-resource-set-details ${state}`);

      expect(
        ofKind(fixtureSet(state), "ClusterResourceSet").map(({ metadata }) => `${metadata.namespace}/${metadata.name}`),
        state,
      ).toEqual([address]);
      expect(entry?.way).toEqual({ page: "cluster-resource-sets", details: address });
      expect(entry?.parts.slice(0, 1)).toEqual([{ text: `ClusterResourceSet: ${NETWORK_ADD_ON}` }]);

      const sections = idsOf(entry?.parts ?? []);

      expect(sections).toHaveLength(5);
      expect(outside(entry, CLUSTER_RESOURCE_SET_SECTIONS)).toEqual([]);
      expect(sections.at(-1)).toBe("capi-details-section-events");
    }
    expect(() => clusterResourceSetAddressOf("rolling-out")).toThrow(
      "The walk opens no ClusterResourceSet of the state rolling-out",
    );
  });

  it("open the panel of the set of healthy in the details of the host, and the set as a node of the tree of its Cluster, by sections that each has", () => {
    const panel = CATALOG.find((entry) => entryName(entry) === "host-details healthy cluster-resource-set");
    const node = CATALOG.find((entry) => entryName(entry) === "node-details healthy cluster-resource-set");
    const id = `addons.cluster.x-k8s.io/ClusterResourceSet/${NETWORK_ADD_ON}`;

    expect(panel?.way).toEqual({
      hostList: "clusterresourcesets.addons.cluster.x-k8s.io",
      details: clusterResourceSetAddressOf("healthy"),
    });
    expect(idsOf(panel?.parts ?? [])).toHaveLength(4);
    expect(outside(panel, CLUSTER_RESOURCE_SET_PANEL_SECTIONS)).toEqual([]);
    expect(node?.way).toEqual({ page: "cluster-tree", cluster: clusterAddressOf("healthy"), details: id });
    expect(rowsOf("healthy").map((row) => row.id)).toContain(id);
    // The metadata of the node is that of the details of any object.
    expect(outside(node, CLUSTER_RESOURCE_SET_NODE_SECTIONS)).toEqual(["capi-node-section-metadata"]);
  });

  it("open the nodes of the bootstrap kinds that case 4 of SPEC-0014 names, each by the address of the tree that names it, in the state that its part says, by the sections of its kind", () => {
    const nodes = expectedBootstrapNodes(fixtureSet(BOOTSTRAP_STATE));
    const entries = CATALOG.filter((entry) => entry.state === BOOTSTRAP_STATE && entry.place === "node-details");
    const ids = rowsOf(BOOTSTRAP_STATE).map((row) => row.id);

    // The state of each, by whether its data were made and by whether its files are the cause.
    const saysOf = ({ kind, created, cut }: (typeof nodes)[number]) =>
      kind === "KubeadmConfigTemplate"
        ? "kubeadmconfigtemplate"
        : `kubeadmconfig-${created === "Yes" ? "ready" : cut === undefined ? "waiting" : "failed"}`;

    expect(entries.flatMap((entry) => entry.shots.map((shot) => shot.part))).toEqual(Object.keys(BOOTSTRAP_NODES));
    for (const [part, node] of Object.entries(BOOTSTRAP_NODES)) {
      const expected = nodes.find((each) => each.kind === node.kind && each.name === node.name);
      const entry = entries.find((each) => each.shots.some((shot) => shot.part === part));

      expect(expected === undefined ? undefined : saysOf(expected), part).toBe(part);
      expect(entry?.way, part).toEqual({
        page: "cluster-tree",
        cluster: clusterAddressOf(BOOTSTRAP_STATE),
        details: bootstrapNodeOf(node),
      });
      expect(ids, part).toContain(bootstrapNodeOf(node));
      expect(entry?.parts, part).toEqual(nodePartsOf(node.kind));
      for (const id of idsOf(entry?.parts ?? [])) expect(expected?.sections, part).toContain(id);
    }
  });

  it("name the section Add-ons in the details of every Cluster over its page, and in no other entry (SPEC-0014, P3)", () => {
    const named = CATALOG.filter((entry) => idsOf(entry.parts).includes(ADD_ONS_SECTION)).map(entryName);

    expect(named).toEqual(
      CATALOG.filter(
        (entry) => entry.place === "cluster-details" && !["not-found", "address-with-no-cluster"].includes(entry.state),
      ).map(entryName),
    );
    expect(named).toEqual(expect.arrayContaining(SET_STATES.map((state) => `cluster-details ${state.name}`)));
    expect(named).toEqual(expect.arrayContaining(["cluster-details demo-md", "cluster-details demo-mp"]));
  });

  it("name the section Access in the details of every Cluster, over its page, in the panel of the host and at the root of its tree, and in no other entry, and press none of its buttons (SPEC-0022, P1)", () => {
    const accessOf = (entry: Entry) => idsOf(entry.parts).filter((id) => id === "capi-details-section-access").length;
    const isNodeOfACluster = ({ way, steps }: Entry) =>
      ("details" in way && way.details !== undefined && nodeKindOf(way.details) === "Cluster") ||
      steps.some((step) => "nodeOf" in step && step.nodeOf === "Cluster");
    const isOfACluster = (entry: Entry) =>
      (entry.place === "cluster-details" && !["not-found", "address-with-no-cluster"].includes(entry.state)) ||
      (entry.place === "host-details" && viewName(entry.view).startsWith("kubeObjectDetailItems Cluster ")) ||
      (entry.place === "node-details" && isNodeOfACluster(entry));
    const expected = CATALOG.filter(isOfACluster);

    expect(new Set(expected.map((entry) => entry.place))).toEqual(
      new Set(["cluster-details", "host-details", "node-details"]),
    );
    expect(CATALOG.filter((entry) => accessOf(entry) > 0).map(entryName)).toEqual(expected.map(entryName));
    expect(expected.filter((entry) => accessOf(entry) !== 1).map(entryName)).toEqual([]);

    const pressed = CATALOG.flatMap(({ steps }) =>
      steps.flatMap((step) => ("click" in step ? [JSON.stringify(step.click)] : [])),
    );

    expect(pressed.filter((click) => /access|Freelens|kubeconfig|Download|Remove|Update/i.test(click))).toEqual([]);
  });

  it("reach by the keyboard the buttons of the section Access, by the test id that its view writes (SPEC-0022, P1, P2)", () => {
    const controls = keyboardControlsOf(CATALOG.find(({ place }) => place === "cluster-details") as Entry);
    const view = readFileSync(join(repository, "src/renderer/details/access-section.tsx"), "utf8");
    const [, section] = /section: "([^"]+)"/.exec(view) ?? [];

    expect(controls.split(", ")).toContain(`[data-testid="${section}"] button`);
  });

  it("open on the demo cluster the entry of the sidebar, the page in its namespace and the details of the set of the network add-on, with the keyboard path on the page and on the details", () => {
    const demo = CATALOG.filter(
      (entry) => entry.cluster === "demo" && /cluster-resource-sets/.test(viewName(entry.view)),
    );

    expect(DEMO_CLUSTER_RESOURCE_SET).toBe(`${DEMO_CLUSTERS["demo-md"]?.split("/")[0]}/${NETWORK_ADD_ON}`);
    expect(demo.map(entryName)).toEqual([
      "sidebar demo cluster-resource-sets",
      "cluster-resource-sets demo",
      "cluster-resource-set-details demo",
    ]);
    expect(demo.map((entry) => entry.steps)).toEqual([[{ expandParent: true }], [], []]);
    expect(demo[2]?.way).toEqual({ page: "cluster-resource-sets", details: DEMO_CLUSTER_RESOURCE_SET });
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "cluster-resource-sets demo",
      "cluster-resource-set-details demo",
    ]);
  });

  it("read the columns of the page as its session reads them, by the titles and the ids of the heads of the page", () => {
    expect(CLUSTER_RESOURCE_SETS_COLUMNS).toEqual(CLUSTER_RESOURCE_SET_COLUMNS);
    expect(CLUSTER_RESOURCE_SETS_COLUMN_IDS).toEqual(CLUSTER_RESOURCE_SETS_COLUMNS.map((title) => title.toLowerCase()));
    expect(CLUSTER_RESOURCE_SETS_PAGE).toBe("cluster-resource-sets");
  });

  it("tell a row by its ClusterResourceSet wherever the walk tells one by its Machine, so that no row of that page is told by a name that most sets share", () => {
    const machine = count('getAttribute("data-capi-machine")');

    expect(machine).toBe(6);
    expect(count('getAttribute("data-capi-cluster-resource-set")')).toBe(machine);
    expect(count('querySelector("[data-capi-cluster-resource-set]")')).toBe(
      count('querySelector("[data-capi-machine]")'),
    );
  });

  it("open the page with its two parameters, and the details of the host of an object of any group of Cluster API by the group of its list", () => {
    expect(walk).toMatch(
      /await openExtensionPage\(frame, CLUSTER_RESOURCE_SETS_PAGE\);[\s\S]*await navigateCluster\(frame, clusterResourceSetsAddress\(\{ cluster, details \}\)\);/,
    );
    expect(hostKindOf("clusterresourcesets.addons.cluster.x-k8s.io")).toEqual({
      plural: "clusterresourcesets",
      group: "addons.cluster.x-k8s.io",
    });
    expect(hostKindOf("machines.cluster.x-k8s.io")).toEqual({ plural: "machines", group: "cluster.x-k8s.io" });
    expect(hostDetailsAddress("clusterresourcesets.addons.cluster.x-k8s.io", "a/b")).toBe(
      `?kube-details=${encodeURIComponent("/apis/addons.cluster.x-k8s.io/v1beta2/namespaces/a/clusterresourcesets/b")}`,
    );
  });

  it("reach by the keyboard the controls that the page and the details of a set draw, by test ids that their views write", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const testIdsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);
    const details = controlsOf("cluster-resource-set-details");

    expect(testIdsOf(controlsOf("cluster-resource-sets"))).toEqual([
      "capi-cluster-resource-set-name",
      CLUSTER_RESOURCE_SETS_CHIP,
    ]);
    expect(details.startsWith("button[data-capi-opens], ")).toBe(true);
    expect(testIdsOf(details)).toEqual([
      "capi-cluster-resource-set-table-box",
      "capi-events-newest-warning",
      "capi-events-more",
    ]);
    // The box of the table takes the prefix of the test ids of the view (`TableBox`).
    expect(readOf("src/renderer/details/cluster-resource-set-details.tsx")).toContain(
      'const TEST_IDS = "capi-cluster-resource-set";',
    );
  });
});

describe("the entries of the pages of the health checks and of the drain rules (SPEC-0013, P14)", () => {
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;
  const idsOf = (parts: Entry["parts"]) => parts.flatMap((part) => ("testId" in part ? [part.testId] : []));
  const entryOf = (name: string) => CATALOG.find((entry) => entryName(entry) === name);
  const STATE = "health-check-states";
  // The two kinds: what the walk opens of each, with its address, and the constants that their sessions read by.
  const kinds = [
    {
      list: HEALTH_CHECK_LIST,
      page: HEALTH_CHECKS_PAGE,
      place: "machine-health-check-details",
      walked: WALKED_HEALTH_CHECKS,
      addressOf: healthCheckAddressOf,
      sections: HEALTH_CHECK_SECTIONS,
      panel: "machine-health-check",
    },
    {
      list: DRAIN_RULE_LIST,
      page: DRAIN_RULES_PAGE,
      place: "machine-drain-rule-details",
      walked: WALKED_DRAIN_RULES,
      addressOf: drainRuleAddressOf,
      sections: DRAIN_RULE_SECTIONS,
      panel: "machine-drain-rule",
    },
  ] as const;

  it("open each page with every object of every state, with none, with a search that matches nothing and under the chip of a Cluster, the first with the checks of health-check-states alone too, the details of each object that the walk names, one not found and an address that names none", () => {
    const named = (page: string) =>
      CATALOG.filter((entry) => entry.cluster === "definitions" && viewName(entry.view) === `clusterPages ${page}`);

    expect(named(HEALTH_CHECKS_PAGE).map(entryName)).toEqual([
      "machine-health-checks empty",
      "machine-health-checks no-match",
      "machine-health-check-details not-found",
      "machine-health-check-details address-with-no-check",
      "machine-health-checks healthy filter",
      "machine-health-checks health-check-states",
      "machine-health-checks every-state",
      ...Object.entries(WALKED_HEALTH_CHECKS).flatMap(([state, checks]) =>
        Object.keys(checks).map((which) => `machine-health-check-details ${state} ${which}`),
      ),
    ]);
    expect(named(DRAIN_RULES_PAGE).map(entryName)).toEqual([
      "machine-drain-rules empty",
      "machine-drain-rules no-match",
      "machine-drain-rule-details not-found",
      "machine-drain-rule-details address-with-no-rule",
      "machine-drain-rules health-check-states filter",
      "machine-drain-rules every-state",
      ...Object.entries(WALKED_DRAIN_RULES).flatMap(([state, rules]) =>
        Object.keys(rules).map((which) => `machine-drain-rule-details ${state} ${which}`),
      ),
    ]);
    for (const [name, chip, cluster] of [
      ["machine-health-checks healthy filter", HEALTH_CHECKS_CHIP, "healthy"],
      ["machine-drain-rules health-check-states filter", DRAIN_RULES_CHIP, STATE],
    ]) {
      const entry = entryOf(name);

      expect(entry?.way, name).toEqual({ page: entry?.place, cluster: clusterAddressOf(cluster) });
      expect(entry?.parts, name).toContainEqual({ testId: chip });
    }
    for (const { list, place } of kinds) {
      expect(idsOf(entryOf(`${list.pageTestId.replace("capi-", "")} empty`)?.parts ?? [])).toEqual([
        `${list.pageTestId}-empty`,
      ]);
      expect(entryOf(`${place} not-found`)?.parts).toContainEqual({ testId: "capi-details-not-found" });
    }
  });

  it("open each check and each rule by the address of one of its state, every rule of the fixtures among them, by sections that its details have and by its events, which end them (SPEC-0017, P1)", () => {
    for (const { list, page, place, walked, addressOf, sections } of kinds) {
      const known = sections.map((section) => healthCheckSectionTestId(list, section));

      for (const [state, objects] of Object.entries(walked)) {
        const addresses = ofKind(fixtureSet(state), list.kind).map(
          ({ metadata }) => `${metadata.namespace}/${metadata.name}`,
        );

        for (const which of Object.keys(objects)) {
          const name = `${place} ${state} ${which}`;
          const entry = entryOf(name);
          const address = addressOf(state, which);
          const ids = idsOf(entry?.parts ?? []);

          expect(addresses, name).toContain(address);
          expect(entry?.way, name).toEqual({ page, details: address });
          expect(entry?.parts[0], name).toEqual({ text: `${list.kind}: ${address.split("/")[1]}` });
          expect(ids.length, name).toBeGreaterThan(sections === DRAIN_RULE_SECTIONS ? sections.length : 5);
          expect(
            ids.slice(0, -1).filter((id) => !known.includes(id)),
            name,
          ).toEqual([]);
          expect(ids.at(-1), name).toBe("capi-details-section-events");
        }
      }
    }
    expect(
      Object.entries(WALKED_DRAIN_RULES)
        .flatMap(([state, rules]) => Object.keys(rules).map((which) => drainRuleAddressOf(state, which)))
        .sort(),
    ).toEqual(
      SET_STATES.flatMap((state) => ofKind(fixtureSet(state.name), "MachineDrainRule"))
        .map(({ metadata }) => `${metadata.namespace}/${metadata.name}`)
        .sort(),
    );
    expect(() => healthCheckAddressOf("healthy", "workers")).toThrow(
      "The walk opens no MachineHealthCheck workers of the state healthy",
    );
    expect(() => drainRuleAddressOf(STATE, "none")).toThrow(
      "The walk opens no MachineDrainRule none of the state health-check-states",
    );
  });

  it("wait for the section of the unhealthy targets on the checks whose status counts a target that is not healthy, and on no other", () => {
    const section = healthCheckSectionTestId(HEALTH_CHECK_LIST, "unhealthy");
    const waiting = CATALOG.filter((entry) => idsOf(entry.parts).includes(section));

    expect(waiting.map(entryName)).toEqual([
      "machine-health-check-details health-check-states at-the-bound",
      "machine-health-check-details health-check-states above-the-limit",
      "machine-health-check-details health-check-states external",
      "machine-health-check-details remediation workers",
      "node-details health-check-states machine-health-check",
    ]);
    for (const entry of waiting) {
      const name = ("details" in entry.way ? entry.way.details : undefined)?.split("/").at(-1);
      const check = ofKind(fixtureSet(entry.state), "MachineHealthCheck").find((each) => each.metadata.name === name);
      const { expectedMachines, currentHealthy } = check?.status as Record<string, number>;

      expect(currentHealthy, entryName(entry)).toBeLessThan(expectedMachines);
    }
  });

  it("open the panel of one of each kind in the details of the host by the sections of its details, and the check as a node of the tree of its Cluster", () => {
    for (const { list, sections, panel, addressOf } of kinds) {
      const entry = entryOf(`host-details ${STATE} ${panel}`);
      const known = sections.map((section) => healthCheckSectionTestId(list, section));

      expect(entry?.way).toEqual({
        hostList: `${list.plural.toLowerCase()}.cluster.x-k8s.io`,
        details: addressOf(STATE, panel === "machine-health-check" ? "at-the-bound" : "skip-monitoring"),
      });
      expect(idsOf(entry?.parts ?? []).length).toBeGreaterThan(0);
      expect(idsOf(entry?.parts ?? []).filter((id) => !known.includes(id))).toEqual([]);
    }

    const id = "cluster.x-k8s.io/MachineHealthCheck/at-the-bound";

    expect(entryOf(`node-details ${STATE} machine-health-check`)?.way).toEqual({
      page: "cluster-tree",
      cluster: clusterAddressOf(STATE),
      details: id,
    });
    expect(rowsOf(STATE).map((row) => row.id)).toContain(id);
  });

  it("open the page of the Machines under the chip of a check and under that of a rule, and the details of a Machine that both reach, with the row of each (P8, P12)", () => {
    expect(entryOf(`machines ${STATE} health-check`)?.way).toEqual({
      page: "machines",
      healthCheck: healthCheckAddressOf(STATE, "at-the-bound"),
    });
    expect(entryOf(`machines ${STATE} health-check`)?.parts).toContainEqual({ testId: MACHINES_HEALTH_CHECK_CHIP });
    expect(entryOf(`machines ${STATE} drain-rule`)?.way).toEqual({
      page: "machines",
      drainRule: drainRuleAddressOf(STATE, "skip-monitoring"),
    });
    expect(entryOf(`machines ${STATE} drain-rule`)?.parts).toContainEqual({ testId: MACHINES_DRAIN_RULE_CHIP });
    expect(idsOf(entryOf(`machine-details ${STATE} watched`)?.parts ?? [])).toEqual(
      expect.arrayContaining(["capi-machine-place-health-checks", "capi-machine-place-drain-rules"]),
    );
    expect(readOf("src/renderer/details/machine-details.tsx")).toMatch(/place-health-checks[\s\S]*place-drain-rules/);
  });

  it("open on the demo cluster the entry of the sidebar of each, the page of each in its namespace and the details of the check of the workers of freelens-capi-md by its Cluster, with the keyboard path on the page of the checks and on the details", () => {
    const demo = CATALOG.filter(
      (entry) =>
        entry.cluster === "demo" && /machine-health-checks|machine-drain-rules/.test(JSON.stringify([entry.view])),
    );

    expect(demo.map(entryName)).toEqual([
      "sidebar demo machine-health-checks",
      "sidebar demo machine-drain-rules",
      "machine-health-checks demo",
      "machine-health-check-details demo",
      "machine-drain-rules demo",
    ]);
    expect(demo.map((entry) => entry.steps)).toEqual([
      [{ expandParent: true }],
      [{ expandParent: true }],
      [],
      [{ healthCheckOf: { cluster: DEMO_CLUSTERS["demo-md"] } }],
      [],
    ]);
    expect(demo.filter((entry) => entry.rules.includes("keyboard")).map(entryName)).toEqual([
      "machine-health-checks demo",
      "machine-health-check-details demo",
    ]);
    // With no rule the page says so, and what a drain does then.
    expect(idsOf(entryOf("machine-drain-rules demo")?.parts ?? [])).toEqual([
      "capi-machine-drain-rules-empty",
      "capi-machine-drain-rules-no-rules",
    ]);
  });

  it("read the columns of the two pages as their sessions read them, by the titles and the ids of the heads of the pages", () => {
    expect(MACHINE_HEALTH_CHECKS_COLUMNS).toEqual(HEALTH_CHECK_COLUMNS);
    expect(MACHINE_HEALTH_CHECKS_COLUMN_IDS).toEqual(HEALTH_CHECK_COLUMNS.map((title) => title.toLowerCase()));
    expect(MACHINE_DRAIN_RULES_COLUMNS).toEqual(DRAIN_RULE_COLUMNS);
    expect(MACHINE_DRAIN_RULES_COLUMN_IDS).toEqual(DRAIN_RULE_COLUMNS.map((title) => title.toLowerCase()));
    expect(walk).toMatch(/entry\.place === "machine-health-checks"\s*\? MACHINE_HEALTH_CHECKS_COLUMN_IDS/);
    expect(walk).toMatch(/entry\.place === "machine-drain-rules"\s*\? MACHINE_DRAIN_RULES_COLUMN_IDS/);
    expect(walk).toMatch(
      /const ofHost =[^;]*entry\.place === "machine-health-checks" \|\|\s*entry\.place === "machine-drain-rules" \|\|/,
    );
  });

  it("tell a row by its own object wherever the walk tells one by its Machine, so that no row of either page is told by the Cluster that several share", () => {
    const machine = count('getAttribute("data-capi-machine")');

    expect(machine).toBe(6);
    for (const { list } of kinds) {
      expect(count(`getAttribute("${list.nameAttribute}")`), list.kind).toBe(machine);
      expect(count(`querySelector("[${list.nameAttribute}]")`), list.kind).toBe(
        count('querySelector("[data-capi-machine]")'),
      );
    }
  });

  it("select the namespace of the object that an address names, and that of the state for a page that names none", () => {
    const target = { everyState: ["one", "two"], withNoCluster: "none" };
    const namespace = clusterAddressOf(STATE).split("/")[0];

    for (const name of [
      `machine-health-checks ${STATE}`,
      `machine-health-check-details ${STATE} at-the-bound`,
      `machine-drain-rules ${STATE} filter`,
      `machines ${STATE} health-check`,
      `machines ${STATE} drain-rule`,
    ]) {
      expect(namespacesOf(entryOf(name) as Entry, target), name).toEqual([namespace]);
    }
    // The object that the filter names decides, not the state of the entry, for an object of another namespace.
    for (const name of [`machines ${STATE} health-check`, `machines ${STATE} drain-rule`]) {
      expect(namespacesOf({ ...(entryOf(name) as Entry), state: "healthy" }, target), name).toEqual([namespace]);
    }
    for (const name of ["machine-health-checks every-state", "machine-drain-rules no-match"]) {
      expect(namespacesOf(entryOf(name) as Entry, target), name).toEqual(target.everyState);
    }
    expect(namespacesOf(entryOf("machine-drain-rules empty") as Entry, target)).toEqual([target.withNoCluster]);
  });

  it("open the two pages with their parameters, that of the Machines with those of the two filters, and the check of the demo that has the name of the MachineDeployment of its Cluster", () => {
    expect(walk).toContain("await openExtensionPage(frame, rules ? DRAIN_RULES_PAGE : HEALTH_CHECKS_PAGE);");
    expect(walk).toMatch(/healthChecksAddress\(rules \? DRAIN_RULE_LIST : HEALTH_CHECK_LIST, \{ cluster, details \}\)/);
    expect(walk).toContain("const params = { cluster, owner, healthCheck, drainRule, details };");
    expect(walk).toContain("await navigateCluster(frame, machinesAddress(params));");
    expect(walk).toContain("deployments.some((deployment) => deployment.name === each.name)");
  });

  it("reach by the keyboard the controls that the two pages, the details of a check and the page of the Machines under their chips draw, by test ids that their views write", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const testIdsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);

    expect(testIdsOf(controlsOf("machine-health-checks"))).toEqual([
      "capi-machine-health-check-name",
      "capi-machine-health-check-cluster-link",
      HEALTH_CHECKS_CHIP,
    ]);
    expect(testIdsOf(controlsOf("machine-drain-rules"))).toEqual([
      "capi-machine-drain-rule-name",
      "capi-machine-drain-rule-machines-link",
      DRAIN_RULES_CHIP,
    ]);
    for (const { place } of kinds) {
      expect(controlsOf(place).startsWith("button[data-capi-opens], "), place).toBe(true);
      expect(testIdsOf(controlsOf(place)), place).toEqual(["capi-events-newest-warning", "capi-events-more"]);
    }
    expect(testIdsOf(controlsOf("machines"))).toEqual(
      expect.arrayContaining([MACHINES_HEALTH_CHECK_CHIP, MACHINES_DRAIN_RULE_CHIP]),
    );
  });
});

describe("the entries of the pages of the IP addresses and of the runtime extensions (SPEC-0015, Pull requests, 5)", () => {
  const walk = readFileSync(join(repository, "integration/__tests__/pre-review-walk.ts"), "utf8");
  const count = (text: string) => walk.split(text).length - 1;
  const idsOf = (parts: Entry["parts"]) => parts.flatMap((part) => ("testId" in part ? [part.testId] : []));
  const of = (cluster: Entry["cluster"], ...places: readonly Place[]) =>
    CATALOG.filter((entry) => entry.cluster === cluster && places.includes(entry.place));
  const named = (name: string) => {
    const entry = CATALOG.find((each) => entryName(each) === name);

    if (entry === undefined) throw new Error(`No entry ${name}`);
    return entry;
  };
  const target = { everyState: ["one", "two"], withNoCluster: "none" };
  const namespace = "freelens-capi-ip-addresses";

  it("open the page of the IP addresses with none, with a search that matches nothing, with every claim of every state under the notice of P9 and under the chip of the Cluster of ip-addresses, a claim not found, an address that names none, and the claims and the address that SPEC-0015 names", () => {
    expect(of("definitions", "ip-addresses", "ip-address-details").map(entryName)).toEqual([
      "ip-addresses empty",
      "ip-addresses no-match",
      "ip-addresses every-state",
      "ip-addresses ip-addresses filter",
      "ip-address-details not-found",
      "ip-address-details address-with-no-claim",
      "ip-address-details ip-addresses exhausted",
      "ip-address-details ip-addresses fulfilled",
      "ip-address-details ip-addresses other",
    ]);
    expect(named("ip-addresses empty").namespaces).toBe("with-no-cluster");
    expect(idsOf(named("ip-addresses empty").parts)).toEqual(["capi-ip-addresses-empty"]);
    expect(idsOf(named("ip-addresses every-state").parts)).toEqual(["capi-unclaimed-addresses"]);
    expect(named("ip-addresses ip-addresses filter").way).toEqual({
      page: "ip-addresses",
      cluster: `${namespace}/${namespace}`,
    });
    expect(idsOf(named("ip-addresses ip-addresses filter").parts)).toEqual([IP_ADDRESSES_CHIP]);
    expect(idsOf(named("ip-address-details not-found").parts)).toEqual(["capi-details-not-found"]);
    expect(idsOf(named("ip-address-details address-with-no-claim").parts)).toEqual(["capi-details-invalid"]);
  });

  it("open each claim and the address by the value of the parameter of its details, an object of the files of ip-addresses, by the title of the drawer, the sections of its view and its events, the namespace of its state alone in the filter", () => {
    const set = fixtureSet(IP_ADDRESSES_STATE);
    const view = readOf("src/renderer/details/ip-address-details.tsx") ?? "";

    for (const [which, { kind, name }] of Object.entries(WALKED_IP_ADDRESSES)) {
      const entry = named(`ip-address-details ip-addresses ${which}`);
      const sections = idsOf(entry.parts);

      expect(
        ofKind(set, kind).map(({ metadata }) => metadata.name),
        which,
      ).toContain(name);
      expect(entry.way).toEqual({
        page: "ip-addresses",
        details: `${kind === "IPAddress" ? "address/" : ""}${namespace}/${name}`,
      });
      expect(namespacesOf(entry, target), which).toEqual([namespace]);
      expect(entry.parts[0], which).toEqual({ text: `${kind}: ${name}` });
      expect(sections.at(-1), which).toBe("capi-details-section-events");
      // An address has a Status only while it is being deleted (P7).
      expect(sections.includes("capi-details-section-status"), which).toBe(kind === "IPAddressClaim");
    }
    expect(ipAddressDetailsOf("other")).toBe(`address/${namespace}/other`);
    // Each section as the view writes its test id, whole or after the prefix of its kind.
    expect(idsOf(named("ip-address-details ip-addresses fulfilled").parts)).toEqual([
      "capi-details-section-status",
      "capi-ip-address-claim-section-place",
      "capi-ip-address-claim-section-pool",
      "capi-ip-address-claim-section-address",
      "capi-details-section-events",
    ]);
    expect(idsOf(named("ip-address-details ip-addresses other").parts)).toEqual([
      "capi-ip-address-section-place",
      "capi-ip-address-section-address",
      "capi-details-section-events",
    ]);
    for (const written of [
      'const CLAIM_TEST_IDS = "capi-ip-address-claim";',
      'const ADDRESS_TEST_IDS = "capi-ip-address";',
      "data-testid={`${CLAIM_TEST_IDS}-section-place`}",
      "data-testid={`${ADDRESS_TEST_IDS}-section-place`}",
      "data-testid={`${testIds}-section-pool`}",
      "data-testid={`${testIds}-section-address`}",
    ]) {
      expect(view).toContain(written);
    }
  });

  it("open the page of the runtime extensions with the seven ExtensionConfigs, which no namespace leaves out, with a search that matches nothing, one not found, an address that names none, and the two that SPEC-0015 names and a class names, by the names of their file", () => {
    const names = [
      ...(readOf("integration/fixtures/extension-configs.yaml") ?? "").matchAll(/^ {2}name: (\S+)$/gm),
    ].map(([, name]) => name);
    const entries = of("definitions", "runtime-extensions", "extension-config-details");

    expect(entries.map(entryName)).toEqual([
      "runtime-extensions ip-addresses",
      "runtime-extensions no-match",
      "extension-config-details not-found",
      "extension-config-details address-with-no-extension",
      "extension-config-details ip-addresses not-discovered",
      "extension-config-details ip-addresses discovered",
    ]);
    expect(names).toHaveLength(7);
    expect(names).toEqual(expect.arrayContaining([...WALKED_EXTENSION_CONFIGS]));
    // The kind has no namespace: every state is in the filter for each, and no name is taken for a namespace.
    for (const entry of entries) {
      expect(namespacesOf(entry, target), entryName(entry)).toEqual(target.everyState);
      expect(namespacesOf({ ...entry, namespaces: "of-state" }, target).includes("discovered")).toBe(false);
    }
    for (const name of WALKED_EXTENSION_CONFIGS) {
      const entry = named(`extension-config-details ip-addresses ${name}`);

      expect(entry.way).toEqual({ page: "runtime-extensions", details: name });
      expect(entry.parts[0]).toEqual({ text: `ExtensionConfig: ${name}` });
      expect(idsOf(entry.parts)).toEqual([
        "capi-details-section-status",
        "capi-extension-config-section-endpoint",
        "capi-extension-config-section-handlers",
        "capi-extension-config-section-namespaces",
        "capi-details-section-events",
      ]);
    }
    expect(readOf("src/renderer/details/extension-config-details.tsx")).toContain(
      'const TEST_IDS = "capi-extension-config";',
    );
    // The class whose upgrade plan names a handler of `discovered`, which its references open (P11).
    expect(
      ofKind(fixtureSet(IP_ADDRESSES_STATE), "ClusterClass").some((each) =>
        JSON.stringify(each.spec).includes('"plan.discovered"'),
      ),
    ).toBe(true);
  });

  it("open the panel of each of the three kinds in the details of the host, with the sections of its details and no events, that of an ExtensionConfig from a list with no filter of the namespaces and by an address with none", () => {
    const panels = ["ip-address-claim", "ip-address", "extension-config"].map((part) =>
      named(`host-details ip-addresses ${part}`),
    );
    const openHostDetails = walk.slice(
      walk.indexOf("async function openHostDetails("),
      walk.indexOf("\n}\n", walk.indexOf("async function openHostDetails(")),
    );

    expect(panels.map((entry) => entry.way)).toEqual([
      { hostList: "ipaddressclaims.ipam.cluster.x-k8s.io", details: `${namespace}/fulfilled` },
      { hostList: "ipaddresses.ipam.cluster.x-k8s.io", details: `${namespace}/fulfilled` },
      { hostList: "extensionconfigs.runtime.cluster.x-k8s.io", details: "discovered" },
    ]);
    // The address of the claim has its name.
    expect(ofKind(fixtureSet(IP_ADDRESSES_STATE), "IPAddress").map(({ metadata }) => metadata.name)).toContain(
      "fulfilled",
    );
    expect(panels.map((entry) => namespacesOf(entry, target))).toEqual([[namespace], [namespace], target.everyState]);
    expect(panels.map((entry) => idsOf(entry.parts))).toEqual(
      ["ip-address-details ip-addresses fulfilled", "ip-address-details ip-addresses other"]
        .concat("extension-config-details ip-addresses discovered")
        .map((name) => idsOf(named(name).parts).slice(0, -1)),
    );
    expect(hostDetailsAddress("extensionconfigs.runtime.cluster.x-k8s.io", "discovered")).toBe(
      `?kube-details=${encodeURIComponent("/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs/discovered")}`,
    );
    expect(hostDetailsAddress("ipaddresses.ipam.cluster.x-k8s.io", "a/b")).toBe(
      `?kube-details=${encodeURIComponent("/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/a/ipaddresses/b")}`,
    );
    // The list of the kind alone, and its row, with no namespace to select there.
    expect(openHostDetails).toMatch(
      /if \(name === undefined\) \{[^}]*\} = hostKindOf\(hostList\);\s*await navigateCluster\(frame, `\/crd\/\$\{group\}\/\$\{plural\}`\);\s*await frame[^;]*\.getByText\(address, \{ exact: true \}\)[^;]*;\s*\} else await hostLists\(/,
    );
  });

  it("read the columns of each page as its session reads them, by the titles and the ids of the heads of the page, and its rows as those of the other lists of the host", () => {
    for (const [columns, ids, read, page, id] of [
      [IP_ADDRESSES_COLUMNS, IP_ADDRESSES_COLUMN_IDS, IP_ADDRESS_COLUMNS, IP_ADDRESSES_PAGE, "ip-addresses"],
      [
        RUNTIME_EXTENSIONS_COLUMNS,
        RUNTIME_EXTENSIONS_COLUMN_IDS,
        EXTENSION_CONFIG_COLUMNS,
        RUNTIME_EXTENSIONS_PAGE,
        "runtime-extensions",
      ],
    ] as const) {
      expect(columns, id).toEqual(read);
      expect(ids, id).toEqual(columns.map((title) => title.toLowerCase()));
      expect(page).toBe(id);
      expect(walk).toMatch(new RegExp(`const ofHost =[^;]*entry\\.place === "${id}"`));
      expect(walk).toMatch(
        new RegExp(`entry\\.place === "${id}"\\s*\\? ${id.toUpperCase().replace("-", "_")}_COLUMN_IDS`),
      );
    }
  });

  it("tell a row by its claim or by its ExtensionConfig wherever the walk tells one by its Machine", () => {
    for (const attribute of ["data-capi-ip-address-claim", "data-capi-extension-config"]) {
      expect(count(`getAttribute("${attribute}")`), attribute).toBe(count('getAttribute("data-capi-machine")'));
      expect(count(`querySelector("[${attribute}]")`), attribute).toBe(count('querySelector("[data-capi-machine]")'));
    }
  });

  it("open each page with its parameters, and read an entry once the spinners of what its view joins have left (SPEC-0015, P2, P4, P11)", () => {
    expect(walk).toMatch(
      /await openExtensionPage\(frame, IP_ADDRESSES_PAGE\);[\s\S]*await navigateCluster\(frame, ipAddressesAddress\(\{ cluster, details \}\)\);/,
    );
    expect(walk).toMatch(
      /await openExtensionPage\(frame, RUNTIME_EXTENSIONS_PAGE\);[\s\S]*await navigateCluster\(frame, runtimeExtensionsAddress\(details\)\);/,
    );

    const waits = CATALOG.filter(readsAfterItsRows);
    const ofBoth = CATALOG.filter((entry) =>
      /ip-address|runtime-extension|IPAddress|ExtensionConfig/.test(`${viewName(entry.view)}`),
    ).filter((entry) => entry.place !== "sidebar");

    expect(ofBoth).toHaveLength(20);
    expect(ofBoth.filter((entry) => !waits.includes(entry)).map(entryName)).toEqual([]);
    expect(waits.filter((entry) => entry.place === "host-details")).toHaveLength(3);
  });

  it("reach by the keyboard the controls that the two pages and their details draw, by test ids that their views write", () => {
    const controlsOf = (place: Place) => keyboardControlsOf(CATALOG.find((entry) => entry.place === place) as Entry);
    const testIdsOf = (selector: string) => [...selector.matchAll(/data-testid="([^"]+)"/g)].map((match) => match[1]);
    const events = ["capi-events-newest-warning", "capi-events-more"];
    const written = (file: string, ...texts: readonly string[]) => {
      for (const text of texts) expect(readOf(file), file).toContain(text);
    };

    expect(testIdsOf(controlsOf("ip-addresses"))).toEqual([
      "capi-ip-address-claim-name",
      "capi-ip-address-claim-cluster-link",
      "capi-ip-address-claim-machine-link",
      "capi-ip-address-claim-address-link",
      IP_ADDRESSES_CHIP,
      "capi-unclaimed-addresses-entry",
      "capi-unclaimed-addresses-all",
    ]);
    expect(testIdsOf(controlsOf("runtime-extensions"))).toEqual(["capi-extension-name"]);
    for (const [place, ids] of [
      ["ip-address-details", ["capi-ip-address-claim-address-copy", "capi-ip-address-address-copy"]],
      ["extension-config-details", ["capi-extension-config-handler-copy", "capi-extension-config-table-box"]],
    ] as const) {
      expect(controlsOf(place).startsWith("button[data-capi-opens], "), place).toBe(true);
      expect(testIdsOf(controlsOf(place)), place).toEqual([...ids, ...events]);
    }
    written(
      "src/renderer/pages/ip-addresses-page-v1beta2.tsx",
      'const CELL_TEST_ID = "capi-ip-address-claim";',
      'testId={cellId("machine")}',
      'data-testid={cellId("address-link")}',
      "testId={`${PAGE_TEST_ID}-cluster-chip`}",
    );
    written("src/renderer/pages/kind-list.tsx", "data-testid={`${testId}-link`}");
    written(
      "src/renderer/pages/unclaimed-addresses.tsx",
      "data-testid={`${TEST_ID}-entry`}",
      "data-testid={`${TEST_ID}-all`}",
    );
    written("src/renderer/pages/runtime-extensions-page-v1beta2.tsx", 'const CELL_TEST_ID = "capi-extension";');
    written("src/renderer/details/ip-address-details.tsx", "testId={`${testIds}-address-copy`}");
    written(
      "src/renderer/details/extension-config-details.tsx",
      "testId={`${TEST_IDS}-handler-copy`}",
      '<TableBox label="Handlers" testIds={TEST_IDS}>',
    );
  });

  it("open on the demo cluster the entry of the sidebar of each and its page, which says that it is empty there, with no row to follow or to reach by the keyboard", () => {
    const demo = CATALOG.filter(
      (entry) => entry.cluster === "demo" && /ip-addresses|runtime-extensions/.test(viewName(entry.view)),
    );

    expect(demo.map(entryName)).toEqual([
      "sidebar demo ip-addresses",
      "ip-addresses demo",
      "sidebar demo runtime-extensions",
      "runtime-extensions demo",
    ]);
    expect(demo.map((entry) => entry.steps)).toEqual([[{ expandParent: true }], [], [{ expandParent: true }], []]);
    expect(demo.map((entry) => entry.parts)).toEqual([
      [{ text: "IP Addresses" }],
      [{ columns: IP_ADDRESSES_COLUMNS }, { testId: "capi-ip-addresses-empty" }],
      [{ text: "Runtime Extensions" }],
      [{ columns: RUNTIME_EXTENSIONS_COLUMNS }, { testId: "capi-runtime-extensions-empty" }],
    ]);
    expect(readOf("src/renderer/api/ip-address-claim/ip-address-claim-v1beta2.ts")).toContain('title: "IP Addresses"');
    expect(readOf("src/renderer/api/extension-config/extension-config-v1beta2.ts")).toContain(
      'title: "Runtime Extensions"',
    );
    expect(demo.map((entry) => entry.walkthrough)).toEqual([
      "Walk through the IP addresses 1",
      "Walk through the IP addresses 2",
      "Walk through the runtime extensions 1",
      "Walk through the runtime extensions 2",
    ]);
    expect(demo.flatMap((entry) => entry.rules)).toEqual(["overlap", "overlap"]);
  });
});
