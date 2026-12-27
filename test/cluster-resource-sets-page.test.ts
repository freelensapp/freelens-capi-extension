// @vitest-environment jsdom

// The reader of the tables of the details of a ClusterResourceSet that the sessions run in the frame (SPEC-0014, P5 to P8),
// on the sections that the extension renders: what it reads of each set of the session is what the session expects of it.
// They are those of the node of the tree, whose row here has every Cluster, so that every state of a line is read.

import { cleanup, render } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADD_ON_CLUSTERS, ADD_ON_SETS, addOnObjects } from "../integration/__tests__/add-on-objects";
import {
  CLUSTER_RESOURCE_SET_NODE_SECTIONS,
  expectedClusterResourceSets,
  setTablesProblems,
} from "../integration/__tests__/cluster-resource-sets-checks";
import { setTablesIn } from "../integration/__tests__/cluster-resource-sets-page";
import { readsOf } from "../integration/__tests__/machines-checks";
import { clusterResourceSetRowOf, indexContext, StatusMemo } from "../src/common/views/context";
import { NodeClusterResourceSetSections } from "../src/renderer/details/cluster-resource-set-details";
import { CAPTURE } from "./fixture-sets";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

const OBJECTS = addOnObjects();
const EXPECTED = expectedClusterResourceSets(OBJECTS);
const { a, c } = ADD_ON_CLUSTERS;

// The row of a set as the model builds it from the objects of the session, each time of the capture.
function rowOf(name: string) {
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
  return clusterResourceSetRowOf(index, set, CAPTURE, new StatusMemo());
}

// The sections of a set at its node in the tree, as the host draws them: a tooltip shows at a hover alone, where the stand-in
// writes it beside its text, and a duration is the time from its instant, where the stand-in writes the instant.
function sectionsOf(name: string): HTMLElement {
  const { container } = render(
    React.createElement(NodeClusterResourceSetSections, {
      row: rowOf(name),
      links: { cluster: undefined, openNode: vi.fn(), objects: { clusterKinds: new Map(), nodes: undefined } } as never,
      openNode: vi.fn(),
      providers: { lines: [], readOnce: undefined },
    }),
  );
  const drawn = container.cloneNode(true) as HTMLElement;

  for (const tooltip of drawn.querySelectorAll("[hidden]")) tooltip.remove();
  for (const duration of drawn.querySelectorAll('[data-testid="host-duration"]')) {
    duration.textContent = `${(CAPTURE - Date.parse(duration.textContent ?? "")) / 1000}s`;
  }
  return drawn;
}

beforeEach(() => {
  vi.useFakeTimers({ now: CAPTURE });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the tables of the details of a ClusterResourceSet, read from what the extension renders", () => {
  it.each([...ADD_ON_SETS])("are what the session expects of %s, its Clusters in full", (name) => {
    const expected = EXPECTED.find((set) => set.name === name);

    if (expected === undefined) throw new Error(`No expectation of ${name}`);

    // What the tree leaves out and says (SPEC-0014, "The details of a ClusterResourceSet").
    const inTree = {
      ...expected,
      tables: {
        ...expected.tables,
        notSelected: undefined,
        inTree: "counted in this tree alone: the page Cluster Resource Sets shows every Cluster",
        resources: expected.tables.resources.map(({ resource }) => ({ resource, appliedTo: undefined })),
      },
    };

    expect(setTablesProblems(setTablesIn(sectionsOf(name)), inTree, 0)).toEqual([]);
  });

  it("give each Cluster its doors and its own lines, and the value of a row without its name", () => {
    const { clusters, issues, selector } = setTablesIn(sectionsOf("missing"));

    expect(clusters.map(({ opens }) => opens)[0]).toEqual([`node:cluster.x-k8s.io/Cluster/${a}`]);
    expect(issues).toMatch(/^2 resources/);
    expect(selector).toBe("test-environment.freelens.app/add-ons=true");
    cleanup();

    const stale = setTablesIn(sectionsOf("stale"));

    expect(stale.clusters.map(({ name, lines }) => [name, lines.length])).toEqual([
      [c, 2],
      [a, 1],
    ]);
  });

  it("stand in sections with the test ids that the session looks for at a node, but the events of its object", () => {
    const sections = [...sectionsOf("missing").querySelectorAll('[data-testid^="capi-details-section-"]')].map((each) =>
      (each.getAttribute("data-testid") ?? "").slice("capi-details-section-".length),
    );

    expect([...sections, "events"]).toEqual(CLUSTER_RESOURCE_SET_NODE_SECTIONS);
  });

  it("are null or empty where the view has nothing", () => {
    expect(setTablesIn(document.createElement("div"))).toEqual({
      issues: null,
      lastFailure: null,
      selector: null,
      strategy: null,
      clusters: [],
      none: null,
      notSelected: null,
      folded: null,
      inTree: null,
      unread: null,
      resources: [],
    });
  });
});
