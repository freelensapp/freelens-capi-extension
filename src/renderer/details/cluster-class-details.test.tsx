// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  EXPECTED_CLASS_DETAILS,
  EXPECTED_FULL_TABLES,
  SHARED_CLASS_STATE,
  TABLE_FLOORS,
  TOPOLOGY_STATES,
} from "../../../integration/__tests__/cluster-class-expectations";
import { classDetailsProblems, classTablesProblems } from "../../../integration/__tests__/cluster-classes-checks";
import {
  CLUSTER_CLASS_SECTIONS,
  COUNTED_PARTS,
  classSectionTestId,
  readClassSections,
  readClassTables,
  readTableBoxes,
} from "../../../integration/__tests__/cluster-classes-page";
import { sharedSectionDifferences } from "../../../integration/__tests__/machines-checks";
import { linesOfTooltip } from "../../../integration/__tests__/tree-page";
import { locatorOf } from "../../../test/dom-locator";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host } from "../../../test/freelens-extensions";
import { serve, TREE_APIS } from "../../../test/host-stores";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { classSourceOf, hostObjects } from "../../../test/view-sources";
import {
  clusterClassDetailsOf,
  PATCH_COLUMNS,
  PATCHES_GIVE_WAY,
  VARIABLE_COLUMNS,
  VARIABLES_GIVE_WAY,
} from "../../common/views/cluster-class-details";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { clusterClassRowOf, StatusMemo } from "../../common/views/context";
import { nodeDetailsOf } from "../../common/views/node-details";
import { NO_READS } from "../../common/views/read-state";
import { publishPageSource } from "../reads/cluster-source";
import {
  ClusterClassPanel,
  ClusterClassSections,
  ClusterClassView,
  SourcedClusterClassView,
} from "./cluster-class-details";
import { ObjectDetails } from "./object-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ClassSourceOptions } from "../../../test/view-sources";
import type { ClusterClassObject, KubeObjectData } from "../../common/status/index";
import type { ClassTemplate } from "../../common/views/cluster-class-details";
import type { ReadFailure, ReadsState } from "../../common/views/read-state";
import type { ClusterClass } from "../api/cluster-class/cluster-class-v1beta2";
import type { ClusterClassLinks, ClusterClassSource } from "./cluster-class-details";
import type { MessageLinks, ViewHost } from "./cluster-details-v1beta2";

// The functions of the model stay as they are, each one that a case can make throw.
vi.mock("../../common/views/cluster-class-details", { spy: true });

// The cases of SPEC-0012, "Tests", "Unit", `cluster-class-details.test.tsx`: the sections of the details of a class from
// the classes of the fixtures and from copies of them for what no fixture holds, each left out when it has nothing to
// show and inside its error boundary; the door of the count of its Clusters and those of the Clusters that the row
// Topology names; the link of a template of a provider that the view read, the button of a KubeadmControlPlaneTemplate,
// for which the view asks nothing, and the text of every other with why (P8, P13); the two tables, their columns, what gives way in them and the box that scrolls (P16); that nothing of a
// variable and of a patch but what P1 lists is in the page, in a tooltip or in an attribute; the sections equal between
// the page, the panel, a view with stores of its own and the tree, but for what P7 says; whose reads a view takes (P14);
// its states; and the events of the class after its sections, in the page and in the tree, never in the panel (SPEC-0017,
// P1, P4, P7). What the sections hold is the case of `cluster-class-details.test.ts`; these cases render it.

const CORE = "cluster.x-k8s.io";
const SPACE = "freelens-capi-topology-states";
const FULL = "topology-full";
const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io/v1beta2";
const FORBIDDEN: ReadFailure = { refused: true, message: 'forbidden: User "reader" cannot list the resource' };

type Writable = Record<string, any>;
type Change = (clusterClass: Writable, objects: Writable[]) => void;

// What a KubeadmConfigTemplate says in the place of a link (SPEC-0014, P9).
const NO_VIEW_OF_ITS_OWN =
  "It has no view of its own: the tree of a Cluster shows the templates that the parts of that Cluster name.";
const T = "capi-class-details";
const VIEW = "capi-cluster-class-details-view";
const SECTIONS = {
  metadata: "capi-details-section-metadata",
  status: "capi-details-section-status",
  clusters: `${T}-clusters`,
  versions: `${T}-versions`,
  infrastructure: `${T}-infrastructure`,
  controlPlane: `${T}-control-plane`,
  workers: `${T}-workers`,
  gates: `${T}-availability-gates`,
  variables: `${T}-variables`,
  patches: `${T}-patches`,
  conditions: "capi-details-section-conditions",
} as const;

type SectionName = keyof typeof SECTIONS;

function named(objects: readonly Writable[], kind: string, name?: string): Writable {
  const found = objects.find((object) => object.kind === kind && (name === undefined || object.metadata.name === name));

  if (found === undefined) throw new Error(`No ${kind} ${name ?? ""} in the set`);
  return found;
}

// The objects of `topology-states` as the stores of the host hold them, with the change of the case.
function objectsOf(change: Change = () => undefined) {
  const objects = structuredClone(fixtureSet("topology-states")) as unknown as Writable[];

  change(named(objects, "ClusterClass", FULL), objects);
  return hostObjects(objects as unknown as KubeObject[]);
}

function sourceWith(change?: Change, options?: ClassSourceOptions): ClusterClassSource {
  return classSourceOf(objectsOf(change), options);
}

function pageOf(source: ClusterClassSource, viewHost: ViewHost = viewHostOfMocks(), name = FULL) {
  return <ClusterClassView source={source} namespace={SPACE} name={name} host={viewHost} metadata={true} />;
}

// The details of the extension over the list of the page.
function page(change?: Change, options?: ClassSourceOptions, viewHost?: ViewHost) {
  return render(pageOf(sourceWith(change, options), viewHost));
}

// The sections drawn in the page, by their names.
function sections(root: Element = document.body): SectionName[] {
  return (Object.keys(SECTIONS) as SectionName[])
    .map((name) => ({ name, element: root.querySelector(`[data-testid="${SECTIONS[name]}"]`) }))
    .flatMap(({ name, element }) => (element === null ? [] : [{ name, element }]))
    .sort((one, other) =>
      one.element.compareDocumentPosition(other.element) & Node.DOCUMENT_POSITION_FOLLOWING ? -1 : 1,
    )
    .map(({ name }) => name);
}

function section(name: SectionName): HTMLElement {
  return screen.getByTestId(SECTIONS[name]);
}

// The words of an element, without those of its tooltips, with the spinner of the host as one.
function wordsOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;

  for (const hidden of copy.querySelectorAll("[hidden]")) hidden.remove();
  for (const spinner of copy.querySelectorAll('[data-testid="capi-details-spinner"]')) {
    spinner.textContent = "(spinner)";
  }
  return copy.textContent ?? "";
}

function rowsOf(element: Element): string[] {
  return [...element.querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${wordsOf(row.querySelector(".value") ?? row)}`,
  );
}

const rows = (name: SectionName) => rowsOf(section(name));

// The words of the tooltips of an element.
function tooltipsOf(element: Element): string {
  return [...element.querySelectorAll("[hidden]")].map((hidden) => hidden.textContent).join("\n");
}

// The cells of the rows of a table, each by its words.
function cellsOf(element: Element, row: string): string[][] {
  return [...element.querySelectorAll(`[data-testid="${row}"]`)].map((each) =>
    [...each.querySelectorAll(".TableCell")].map(wordsOf),
  );
}

// What the controls of an element open.
function targetsOf(element: Element): string[] {
  return [...element.querySelectorAll("a, button[data-capi-opens]")].map(
    (control) => control.getAttribute("data-capi-opens") ?? control.getAttribute("href") ?? "",
  );
}

// Every word of the page, with its tooltips, and every attribute.
function everythingIn(root: Element): string {
  return root.outerHTML;
}

// The tree of the Cluster of `topology-states`, and the details of the node of its class.
function inTree(
  change?: Change,
  openNode: (node: string) => void = () => undefined,
  clusterPending = false,
  doors: Pick<MessageLinks, "openExtensionConfig"> = {},
) {
  const held = objectsOf(change) as unknown as KubeObjectData[];
  const source = treeSourceOf(held, { cluster: { namespace: SPACE, name: SPACE }, providers: READ_NO_DEPLOYMENT });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, SPACE, SPACE);

  if (outcome.state !== "found") throw new Error("No tree");

  const { tree } = outcome;
  const memo = new StatusMemo();
  const statuses = evaluateTree(tree, index, CAPTURE, memo);
  const id = `${CORE}/ClusterClass/${FULL}`;
  const node = tree.nodes.get(id);
  const status = statuses.get(id);

  if (node?.form !== "object" || status === undefined) throw new Error("No node of the class");

  const details = nodeDetailsOf(tree, node, {
    status,
    conditions: memo.conditions(node.object, status.context, status.key),
    context: source.objects,
    statusOf: (each) => {
      const of = statuses.get(each);

      return of !== undefined && each === tree.root.id && clusterPending ? { ...of, pending: true } : of;
    },
  });

  return render(
    <ObjectDetails
      details={details}
      links={{ target: () => ({ form: "text" }), openCluster: () => undefined, openNode, ...doors }}
      openNode={openNode}
    />,
  );
}

const settle = async () => {
  for (let turn = 0; turn < 10; turn++) await act(async () => undefined);
};

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the sections of the details of a ClusterClass (SPEC-0012, The details of a ClusterClass)", () => {
  it("show the class topology-full, every section in its order with its rows", () => {
    page();

    expect(sections()).toEqual(Object.keys(SECTIONS));
    expect(rows("status").slice(0, 2)).toEqual(["Health: Healthy", "Rests on: VariablesReady: True"]);
    expect(rows("clusters")).toEqual([
      expect.stringMatching(/^Use it: 1 Cluster: 1 /),
      "Versions asked: v1.37.0: 1",
      expect.stringMatching(/^Topology: 0 reconciled; 1 not: \w+ 1$/),
    ]);
    expect(rows("versions")).toEqual([
      "Allowed: v1.35.2, v1.36.4, v1.37.0",
      "Upgrade plan from: generate-upgrade-plan.test-environment",
    ]);
    expect(rows("infrastructure")).toEqual([
      "Template: DevClusterTemplate topology-full-cluster",
      "Name template: {{ .cluster.name }}-{{ .random }}",
    ]);
    expect(tooltipsOf(section("infrastructure"))).toBe(
      "The template of the name of the infrastructure cluster object.",
    );
    expect(rows("controlPlane")).toEqual([
      "Template: KubeadmControlPlaneTemplate topology-full-control-plane",
      "Machines: DevMachineTemplate topology-full-control-plane",
      "Name template: {{ .cluster.name }}-{{ .random }}",
      "Node drain: limit 10m",
      "Volume detach: limit 5m",
      "Node deletion: limit 60s",
      "Readiness gates: example.com/NodeAudited, polarity Positive",
      expect.stringMatching(
        /^Taints: example.com\/control-plane-only, value true, effect NoSchedule, propagation Always/,
      ),
      "Labels: example.com/tier=control-plane",
      "Annotations: example.com/maintenance-window=weekend",
      "Health check: Node startup timeout: 10mNode conditions: 2Ready Unknown for more than 5mReady False for more than 5mMachine conditions: 2NodeReady Unknown for more than 5mNodeReady False for more than 5mTrigger: at most 1 not healthy",
    ]);
    expect(rows("gates")).toEqual([
      "Conditions: example.com/BackupsReady, polarity PositiveA Cluster with a list of its own does not take these.",
    ]);
    expect(rows("conditions").map((row) => row.split(":")[0])).toEqual([
      "RefVersionsUpToDate",
      "VariablesReady",
      "Paused",
    ]);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("say how many expressions a health check has, after its conditions, and neither an expression nor its message", () => {
    const quickStart = named(fixtureSet("machine-pools") as unknown as Writable[], "ClusterClass");
    const { healthCheck } = quickStart.spec.controlPlane;

    page((clusterClass) => {
      clusterClass.spec.controlPlane.healthCheck = healthCheck;
    });
    expect(rows("controlPlane").at(-1)).toBe("Health check: Node conditions: 0Machine conditions: 0Expressions: 2");
    for (const { expression, message } of healthCheck.checks.unhealthyExpressions) {
      expect(document.body.textContent).not.toContain(message);
      expect(document.body.textContent).not.toContain(expression);
    }
  });

  it("show no free text that a condition or a limit of a health check holds (SPEC-0013, P7)", () => {
    page((clusterClass) => {
      clusterClass.spec.controlPlane.healthCheck = {
        checks: { unhealthyNodeConditions: [{ type: "never shown", status: "never shown", timeoutSeconds: 60 }] },
        remediation: { triggerIf: { unhealthyLessThanOrEqualTo: "never shown" } },
      };
    });
    expect(rows("controlPlane").at(-1)).toBe(
      "Health check: Node conditions: 1not shown: not a condition type not shown: not a condition status for more than 60sMachine conditions: 0Trigger: not shown: not a number or a percentage",
    );
    expect(document.body.textContent).not.toContain("never shown");
  });

  it("show one group of rows for each class of workers, titled by its kind and its name, with the rows that the type of its kind can have", () => {
    page();

    const groups = screen.getAllByTestId(`${T}-worker`);
    const names = groups.map((group) => rowsOf(group).map((row) => row.split(":")[0]));

    expect(groups.map((group) => within(group).getByRole("heading").textContent)).toEqual([
      "MachineDeployment class default-worker",
      "MachineDeployment class batch-worker",
      "MachinePool class default-worker",
    ]);
    expect(names[0]).toEqual([
      "Bootstrap",
      "Infrastructure",
      "Failure domain",
      "Min ready",
      "Node drain",
      "Volume detach",
      "Node deletion",
      "Readiness gates",
      "Taints",
      "Labels",
      "Annotations",
      "Name template",
      "Deletion order",
      "Strategy",
      "Health check",
      "Used by",
    ]);
    expect(rowsOf(groups[0]).slice(-4)).toEqual([
      "Deletion order: Oldest",
      "Strategy: RollingUpdate, max surge 1, max unavailable 0",
      "Health check: Node startup timeout: 10mNode conditions: 2Ready Unknown for more than 5mReady False for more than 5mMachine conditions: 2NodeReady Unknown for more than 5mNodeReady False for more than 5mTrigger: at most 50% not healthymaxInFlight: 1",
      "Used by: 1 MachineDeployment of 1 Cluster",
    ]);
    expect(rowsOf(groups[1]).slice(-3, -1)).toEqual([
      "Strategy: OnDelete",
      "Health check: Node startup timeout: 10mNode conditions: 2Ready Unknown for more than 5mReady False for more than 5mMachine conditions: 2NodeReady Unknown for more than 5mNodeReady False for more than 5mTrigger: from 0 to 2 not healthymaxInFlight: 20%Remediation template: RebootRemediationTemplate topology-full-batch-worker-remediation",
    ]);
    // A MachinePool class has its failure domains, and neither gates, nor a strategy, nor a health check.
    expect(names[2]).toEqual([
      "Bootstrap",
      "Infrastructure",
      "Failure domains",
      "Min ready",
      "Node drain",
      "Volume detach",
      "Node deletion",
      "Taints",
      "Labels",
      "Annotations",
      "Name template",
      "Used by",
    ]);
    expect(rowsOf(groups[2])[2]).toBe("Failure domains: fd6, fd7");
    expect(tooltipsOf(groups[0])).toContain("The template of the name of the MachineDeployment.");
    expect(tooltipsOf(groups[2])).toContain("The template of the name of the MachinePool.");
  });

  it("are left out when they have nothing to show: a class with no more than its two templates and no status", () => {
    page((clusterClass) => {
      const { infrastructure, controlPlane } = clusterClass.spec;

      clusterClass.spec = {
        infrastructure: { templateRef: infrastructure.templateRef },
        controlPlane: { templateRef: controlPlane.templateRef },
      };
      delete clusterClass.status;
    });

    expect(sections()).toEqual(["metadata", "status", "clusters", "versions", "infrastructure", "controlPlane"]);
    expect(rows("versions")).toEqual([
      "Allowed: The class lists no version and names no extension for its upgrade plan, so the webhook of the Cluster checks the ceiling of the step of an upgrade.",
    ]);
    cleanup();

    page((clusterClass) => {
      clusterClass.spec = {};
      delete clusterClass.status;
    });
    expect(sections()).toEqual(["metadata", "status", "clusters", "versions"]);
  });

  it("are each inside an error boundary of its own, drawn again once the class has a new resourceVersion", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    onTestFinished(() => consoleError.mockRestore());

    const of = (resourceVersion: string, renderTemplate: ClusterClassLinks["renderTemplate"]) => {
      const source = sourceWith((clusterClass) =>
        Object.assign(clusterClass.metadata, { uid: "the-class", resourceVersion }),
      );
      const clusterClass = source.clusterClasses().items.find((item) => item.metadata?.name === FULL);

      return (
        <ClusterClassSections
          row={clusterClassRowOf(source.index(), clusterClass as ClusterClassObject, CAPTURE, new StatusMemo())}
          countedIn="reads"
          now={CAPTURE}
          links={{
            messages: { target: () => ({ form: "text" }), openCluster: () => undefined, openNode: () => undefined },
            renderTemplate,
          }}
          providers={{ lines: [], readOnce: undefined }}
        />
      );
    };
    const throwing = (template: ClassTemplate) => {
      if (template.kind === "DevClusterTemplate") throw new Error("the template of the infrastructure");
      return template.kind;
    };
    const { rerender, container } = render(of("1", throwing));
    const others = Object.keys(SECTIONS).filter((name) => name !== "metadata" && name !== "infrastructure");

    expect(sections()).toEqual(others);
    expect(container.querySelectorAll(".ErrorBoundary")).toHaveLength(1);

    // The same version keeps the error, and the next draws the section again.
    rerender(of("1", ({ kind }) => kind));
    expect(sections()).toEqual(others);
    rerender(of("2", ({ kind }) => kind));
    expect(sections()).toContain("infrastructure");
    expect(container.querySelectorAll(".ErrorBoundary")).toHaveLength(0);
  });
});

describe("the section Clusters (SPEC-0012, The details of a ClusterClass, 3)", () => {
  // Three Clusters more of the class: one reconciled, and two whose topology failed.
  const more: Change = (_clusterClass, objects) => {
    const cluster = named(objects, "Cluster");
    const conditionOf = (of: Writable) =>
      of.status.conditions.find((each: Writable) => each.type === "TopologyReconciled");

    for (const [name, status, reason] of [
      ["reconciled", "True", "ReconcileSucceeded"],
      ["failed-b", "False", "ReconcileFailed"],
      ["failed-a", "False", "ReconcileFailed"],
      ["unknown", "Unknown", "ReconcileFailed"],
    ]) {
      const copy = structuredClone(cluster);

      Object.assign(copy.metadata, { name, uid: name });
      copy.spec.topology.version = name === "unknown" ? "v1.36.4" : "v1.37.0";
      Object.assign(conditionOf(copy), { status, reason });
      objects.push(copy);
    }
  };

  it("opens the page of the Clusters with the filter by the class from its count, a button with its label", () => {
    const viewHost = viewHostOfMocks();

    page(more, undefined, viewHost);

    const button = screen.getByTestId(`${T}-open-clusters`);

    expect(button.textContent).toBe("5 Clusters");
    expect(button.getAttribute("aria-label")).toBe(`Open the 5 Clusters of the ClusterClass ${FULL}`);
    expect(button.getAttribute("data-capi-opens")).toBe(`class:${SPACE}/${FULL}`);
    fireEvent.click(button);
    expect(viewHost.openClustersOfClass).toHaveBeenCalledWith(SPACE, FULL);
  });

  it("counts them by TopologyReconciled, a reason that weighs as an issue in its tone with its Clusters, each a button to its details", () => {
    const viewHost = viewHostOfMocks();

    page(more, undefined, viewHost);

    const topology = screen.getByTestId(`${T}-topology`);

    expect(rows("clusters")[1]).toBe("Versions asked: v1.37.0: 4, v1.36.4: 1");
    expect(rows("clusters")[2]).toMatch(
      /^Topology: 1 reconciled; 3 not: ReconcileFailed 2 \(failed-a, failed-b\), \w+ 1; 1 Unknown$/,
    );

    const [failed, waiting] = within(topology).getAllByTestId(`${T}-topology-reason`);

    expect(failed.querySelector("[data-word]")?.getAttribute("data-tone")).toBe("error");
    expect(waiting.querySelector("[data-word]")?.getAttribute("data-tone")).toBe("info");
    expect(targetsOf(topology)).toEqual([`cluster:${SPACE}/failed-a`, `cluster:${SPACE}/failed-b`]);
    fireEvent.click(within(topology).getByRole("button", { name: "failed-b" }));
    expect(viewHost.openCluster).toHaveBeenCalledWith(SPACE, "failed-b");
  });

  it("says how many more Clusters a reason has after the first three", () => {
    page((_clusterClass, objects) => {
      const cluster = named(objects, "Cluster");

      for (const name of ["a", "b", "c", "d", "e"]) {
        const copy = structuredClone(cluster);

        Object.assign(copy.metadata, { name, uid: name });
        Object.assign(
          copy.status.conditions.find((each: Writable) => each.type === "TopologyReconciled"),
          { status: "False", reason: "ReconcileFailed" },
        );
        objects.push(copy);
      }
    });

    expect(rows("clusters")[2]).toContain("ReconcileFailed 5 (a, b, c, and 2 more)");
  });

  it("says that no Cluster read uses the class, with no button, no version and no topology", () => {
    page((_clusterClass, objects) => {
      named(objects, "Cluster").spec.topology.classRef.name = "another";
    });

    expect(rows("clusters")).toHaveLength(1);
    expect(rows("clusters")[0]).toMatch(/^Use it: No Cluster/i);
    expect(targetsOf(section("clusters"))).toEqual([]);
    expect(rowsOf(section("workers")).filter((row) => row.startsWith("Used by"))).toEqual(
      Array.from({ length: 3 }, () => "Used by: no Cluster read"),
    );
  });

  it("names the first three namespaces in the line of where it counted them, with every one in its tooltip (P4)", () => {
    page(undefined, { loaded: ["a", "b", "c", SPACE] });

    const [line] = screen.getAllByTestId(`${T}-counted-where`);

    expect(wordsOf(line)).toBe("counted in the namespaces a, b, c and 1 more");
    expect(tooltipsOf(line)).toBe(`a, b, c, ${SPACE}`);
  });

  it("names them so among the reasons of Not read. too, where they hold no Cluster of the class and another is held back (P4, Partial)", () => {
    const source = sourceWith(
      (_, objects) => {
        for (const { spec } of objects.filter(({ kind }) => kind === "Cluster"))
          spec.topology.classRef.name = "another";
      },
      { loaded: ["a", "b", "c", SPACE, "z"] },
    );
    const key = source.kinds().find(({ kind }) => kind === "Cluster")?.key ?? "";
    const reads = {
      ...source.reads,
      kinds: {
        ...source.reads.kinds,
        [key]: { ...source.reads.kinds[key], loadHold: { namespaces: ["z"], failures: [FORBIDDEN], at: CAPTURE } },
      },
    };

    render(pageOf({ ...source, reads }));

    const lines = screen.getAllByTestId(`${T}-clusters-why`);

    expect(rows("clusters")).toHaveLength(1);
    expect(rows("clusters")[0]).toMatch(/^Use it: Not read\./);
    expect(lines.map(wordsOf)).toContain("counted in the namespaces a, b, c and 1 more");
    expect(lines.map(tooltipsOf)).toContain(`a, b, c, ${SPACE}`);
  });

  it("shows the spinner while the Clusters load, and Not read. with the answer of the cluster when they were not", () => {
    const { unmount } = page(undefined, { pending: ["clusters"] });

    expect(rows("clusters")).toEqual(["Use it: (spinner)"]);
    expect(rowsOf(section("workers")).at(-1)).toBe("Used by: (spinner)");
    unmount();

    page(undefined, { failures: { clusters: [FORBIDDEN] } });
    expect(rows("clusters")).toHaveLength(1);
    expect(rows("clusters")[0]).toMatch(/^Use it: Not read\./);
    expect(rows("clusters")[0]).toContain(FORBIDDEN.message);
    expect(targetsOf(section("clusters"))).toEqual([]);
  });
});

describe("the ExtensionConfig of the upgrade plan of a class (SPEC-0015, P13, fact 11)", () => {
  const FROM = `${T}-plan-from`;
  const OPEN = `${T}-open-extension`;
  const naming =
    (generateUpgradePlanExtension: string): Change =>
    (clusterClass) => {
      clusterClass.spec.upgrade = { external: { generateUpgradePlanExtension } };
    };

  it("opens the details of the extension that the handler names, from a button that says the handler as written, once for a click", () => {
    const viewHost = viewHostOfMocks();

    page(naming("generate-upgrade-plan.test-environment"), undefined, viewHost);

    const button = within(screen.getByTestId(FROM)).getByTestId(OPEN);

    expect(button.tagName).toBe("BUTTON");
    expect(button.textContent).toBe("generate-upgrade-plan.test-environment");
    expect(button.dataset.capiOpens).toBe("runtime-extension:test-environment");
    fireEvent.click(button);
    expect(viewHost.openExtensionConfig.mock.calls).toEqual([["test-environment"]]);
  });

  it.each(["test-environment", "a.plan.test-environment", "Plan.test-environment"])(
    "is text for %s, which names none: a name of a handler is two labels joined by one dot",
    (handler) => {
      page(naming(handler));

      expect(screen.getByTestId(FROM).textContent).toContain(handler);
      expect(screen.queryByTestId(OPEN)).toBeNull();
    },
  );

  it("opens it from the node of the class in the tree too, where the page of the tree gives the way", () => {
    const openExtensionConfig = vi.fn();

    inTree(naming("plan.discovered"), undefined, false, { openExtensionConfig });
    fireEvent.click(screen.getByTestId(OPEN));
    expect(openExtensionConfig.mock.calls).toEqual([["discovered"]]);
  });
});

describe("the templates that a class names (SPEC-0012, P8, P13)", () => {
  const linkOf = (row: string) => screen.getByTestId(`${T}-${row}`).querySelector("a");

  it("of a provider that the view read link to the details of the host, at the self link of the object, over these details", () => {
    page();

    const link = linkOf("infrastructure-template");

    expect(link?.textContent).toBe("topology-full-cluster");
    expect(link?.getAttribute("href")).toMatch(/kube-details=.*DevClusterTemplate/);
    expect(targetsOf(section("workers"))).toHaveLength(3);

    const outside = vi.fn();

    document.body.addEventListener("click", outside);
    onTestFinished(() => document.body.removeEventListener("click", outside));
    fireEvent.click(link as HTMLAnchorElement);
    expect(host.navigate).toHaveBeenCalledWith(link?.getAttribute("href"));
    // The click stops at the link: the drawer under the details of the host stays open.
    expect(outside).not.toHaveBeenCalled();
  });

  it("follow the store of their kind: a template that comes draws its link, with no other render of the view", () => {
    const source = sourceWith();
    const key = `${INFRASTRUCTURE}/DevClusterTemplate`;
    const read = source.classTemplates().get(key);

    if (read === undefined) throw new Error("No read of the DevClusterTemplates");

    const items = observable.box<readonly KubeObjectData[]>([], { deep: false });
    const index = vi.fn(source.index);
    const following: ClusterClassSource = {
      ...source,
      index,
      classTemplates: () =>
        new Map(source.classTemplates()).set(key, { ...read, objects: { key: read.objects.key, items: items.get() } }),
    };

    render(pageOf(following));
    expect(linkOf("infrastructure-template")).toBeNull();

    const renders = index.mock.calls.length;

    act(() => runInAction(() => items.set(read.objects.items)));
    expect(linkOf("infrastructure-template")?.textContent).toBe("topology-full-cluster");
    expect(index.mock.calls).toHaveLength(renders);
  });

  it("are a button to its details for a KubeadmControlPlaneTemplate, in the namespace of the class, on the page and in the panel (SPEC-0011, P7, P13)", async () => {
    const [group, kind] = ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"];
    const name = "topology-full-control-plane";

    for (const place of ["page", "panel"]) {
      const viewHost = viewHostOfMocks();
      const withdraw = place === "panel" ? published(sourceWith()) : () => undefined;
      const { unmount } = place === "panel" ? panel(viewHost) : page(undefined, undefined, viewHost);

      await settle();

      const row = screen.getByTestId(`${T}-control-plane-template`);
      const button = within(row).getByRole("button");

      // The text of the row, in the button and not beside it.
      expect(wordsOf(row.querySelector(".value") as Element), place).toBe(`${kind} ${name}`);
      expect(button.textContent, place).toBe(`${kind} ${name}`);
      expect(button.getAttribute("aria-label"), place).toBe(`Open ${kind} ${name}`);
      expect(targetsOf(row), place).toEqual([`control-plane:${group}/${kind}/${SPACE}/${name}`]);
      expect(tooltipsOf(row), place).toBe(`${group}/v1beta2`);

      fireEvent.click(button);
      expect(viewHost.openControlPlane.mock.calls, place).toEqual([[{ group, kind, namespace: SPACE, name }]]);
      expect(host.navigate, place).not.toHaveBeenCalled();
      unmount();
      withdraw();
    }
  });

  it("say in the tooltip of that button the version that the class names, which its address leaves out", () => {
    page((clusterClass) => {
      clusterClass.spec.controlPlane.templateRef.apiVersion = "controlplane.cluster.x-k8s.io/v1beta1";
    });

    const row = screen.getByTestId(`${T}-control-plane-template`);

    expect(tooltipsOf(row)).toBe("controlplane.cluster.x-k8s.io/v1beta1");
    expect(targetsOf(row)).toEqual([
      `control-plane:controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/${SPACE}/topology-full-control-plane`,
    ]);
  });

  it("are text for a KubeadmControlPlaneTemplate written inline, which has no name to open", () => {
    page((clusterClass) => {
      const { controlPlane } = clusterClass.spec;

      delete controlPlane.templateRef;
      controlPlane.template = {
        apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
        kind: "KubeadmControlPlaneTemplate",
      };
    });

    const row = screen.getByTestId(`${T}-control-plane-template`);

    expect(wordsOf(row)).toContain("KubeadmControlPlaneTemplate, inline");
    expect(targetsOf(row)).toEqual([]);
  });

  it("ask for nothing of the KubeadmControlPlaneTemplate, before the click or after it, with the stores of the view too (P8, P13)", async () => {
    serveObjects();

    const apiVersion = "controlplane.cluster.x-k8s.io/v1beta2";
    const reads = { get: vi.fn(), list: vi.fn(), watch: vi.fn() };
    const apiBase = `/apis/${apiVersion}/kubeadmcontrolplanetemplates`;

    host.registerApi({
      kind: "KubeadmControlPlaneTemplate",
      apiVersionWithGroup: apiVersion,
      apiBase,
      apiResource: "kubeadmcontrolplanetemplates",
      isNamespaced: true,
      ...reads,
    });
    panel();
    await settle();
    fireEvent.click(within(screen.getByTestId(`${T}-control-plane-template`)).getByRole("button"));
    await settle();

    for (const read of Object.values(reads)) expect(read).not.toHaveBeenCalled();
    expect(host.stores.has(apiBase)).toBe(false);
  });

  it("are text, never a link, for a KubeadmConfigTemplate, with the words that it has no view of its own, a line of its tooltip as the session reads it", async () => {
    page();

    const bootstrap = screen.getAllByTestId(`${T}-worker-bootstrap`)[0];

    expect(targetsOf(bootstrap)).toEqual([]);

    const tooltip = within(bootstrap).getByTestId(`${T}-template-text-tooltip`);

    expect(await linesOfTooltip(locatorOf(tooltip))).toEqual([
      "bootstrap.cluster.x-k8s.io/v1beta2",
      NO_VIEW_OF_ITS_OWN,
    ]);
  });

  it("open from their rows alone: a name in a message of the class is text on its page (P8)", () => {
    page((clusterClass) => {
      const condition = clusterClass.status.conditions.find(({ type }: Writable) => type === "RefVersionsUpToDate");

      Object.assign(condition, {
        status: "False",
        message: "* DevClusterTemplate topology-full-cluster: not the last",
      });
    });

    expect(wordsOf(section("conditions"))).toContain("DevClusterTemplate topology-full-cluster: not the last");
    expect([...targetsOf(section("status")), ...targetsOf(section("conditions"))]).toEqual([]);
  });

  it("are text with why for one that its namespace does not hold, one that the user may not read and one whose version the host has no API for, and show the spinner while they load", () => {
    const key = `${INFRASTRUCTURE}/DevClusterTemplate`;
    const row = () => screen.getByTestId(`${T}-infrastructure-template`);
    const first = page((_clusterClass, objects) => {
      const template = named(objects, "DevClusterTemplate");

      objects.splice(objects.indexOf(template), 1);
    });

    expect(targetsOf(row())).toEqual([]);
    expect(wordsOf(row())).toContain("DevClusterTemplate topology-full-cluster");
    expect(tooltipsOf(row())).toContain(`Not found in ${SPACE}, which the view read`);
    first.unmount();

    const refused = page(undefined, { templates: { [key]: FORBIDDEN } });

    expect(targetsOf(row())).toEqual([]);
    expect(tooltipsOf(row())).toContain("Not read.");
    expect(tooltipsOf(row()).split(FORBIDDEN.message)).toHaveLength(2);
    refused.unmount();

    const noApi = page(undefined, { templates: { [key]: "not-served" } });

    expect(targetsOf(row())).toEqual([]);
    expect(tooltipsOf(row())).toContain(`the host has no API for ${INFRASTRUCTURE}`);
    noApi.unmount();

    page(undefined, { templates: { [key]: "pending" } });
    expect(targetsOf(row())).toEqual([]);
    expect(wordsOf(row())).toContain("(spinner)");
  });

  it("show an inline one by its kind, with inline and no link", () => {
    page((clusterClass) => {
      clusterClass.spec.infrastructure = {
        template: { apiVersion: INFRASTRUCTURE, kind: "DevClusterTemplate", spec: {} },
      };
    });

    expect(rows("infrastructure")).toEqual(["Template: DevClusterTemplate, inline"]);
    expect(targetsOf(section("infrastructure"))).toEqual([]);
    expect(tooltipsOf(section("infrastructure"))).toBe(INFRASTRUCTURE);
  });

  it("are, in the tree, a button to the node that the tree holds, and text with why otherwise", () => {
    const openNode = vi.fn();
    const TEMPLATE = "topology-full-default-worker-bootstraptemplate";
    const node = `bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/${TEMPLATE}`;
    const { unmount } = inTree();

    expect(targetsOf(section("workers"))).toEqual([]);
    expect(tooltipsOf(screen.getAllByTestId(`${T}-worker-bootstrap`)[0])).toContain(NO_VIEW_OF_ITS_OWN);
    expect(tooltipsOf(screen.getByTestId(`${T}-infrastructure-template`))).toContain(
      "This template is no node of this tree. It opens from the details of the class on its page.",
    );
    unmount();

    // A MachineDeployment made by hand that names the template of the class itself.
    inTree((_clusterClass, objects) => {
      named(objects, "MachineDeployment").spec.template.spec.bootstrap.configRef.name = TEMPLATE;
    }, openNode);

    const [bootstrap] = screen.getAllByTestId(`${T}-worker-bootstrap`);

    expect(targetsOf(bootstrap)).toEqual([`node:${node}`]);
    fireEvent.click(within(bootstrap).getByRole("button"));
    expect(openNode).toHaveBeenCalledWith(node);
  });
});

describe("the tables of the Variables and of the Patches (SPEC-0012, P1, P16)", () => {
  // A variable whose definitions differ, one that nothing says anything of, and a name of the status alone.
  const conflicting: Change = (clusterClass) => {
    const { status, spec } = clusterClass;
    const entry = status.variables.find((each: Writable) => each.name === "nodeProfile");

    entry.definitionsConflict = true;
    entry.definitions.push({ from: "audit-policy", required: false, schema: { openAPIV3Schema: { type: "string" } } });
    spec.variables.push({ name: "bare", schema: { openAPIV3Schema: {} } });
    status.conditions.find((each: Writable) => each.type === "VariablesReady").status = "False";
  };

  const text = readFileSync(join(process.cwd(), "src/renderer/details/cluster-details.module.scss"), "utf8");
  // The block of a selector, to its closing brace at the same depth.
  const blockOf = (within: string, selector: string) => {
    const start = within.indexOf(`${selector} {`);

    if (start === -1) throw new Error(`No rule ${selector}`);

    let depth = 0;
    let end = within.indexOf("{", start);

    do {
      if (within[end] === "{") depth++;
      if (within[end] === "}") depth--;
      end++;
    } while (depth > 0);
    return within.slice(start, end);
  };

  it("show the variables of the spec in its order, then the discovered ones under their heading, in the columns of P16", () => {
    page();

    const [ofSpec, discovered] = screen.getAllByTestId(`${T}-variable-group`);

    for (const group of [ofSpec, discovered]) {
      expect([...group.querySelectorAll(".TableHead .TableCell")].map(wordsOf)).toEqual(
        VARIABLE_COLUMNS.map(({ title }) => title),
      );
    }
    expect(cellsOf(ofSpec, `${T}-variable`)).toEqual([
      ["registryMirror", "Yes", "string", "inline", "No"],
      ["nodeProfile", "Yes", "string", "inline", "No"],
      ["controlPlanePort", "Yes", "integer", "inline", "No"],
      ["nodeBanner", "No", "boolean", "inline", "No"],
      ["maintenance", "No", "object", "inline", "No"],
    ]);
    expect(within(ofSpec).queryByRole("heading")).toBeNull();
    expect(within(discovered).getByRole("heading").textContent).toBe("Discovered");
    expect(cellsOf(discovered, `${T}-variable`)).toEqual([["auditLevel", "No", "string", "patch audit-policy", "No"]]);
    expect(section("variables").textContent).toContain(
      "Their descriptions, their defaults and what a Cluster sets them to are not read.",
    );
  });

  it("say a conflict, N/A with why for what is missing, and that a name is in the status alone while VariablesReady is not True", () => {
    page(conflicting);

    const [ofSpec, alone] = screen.getAllByTestId(`${T}-variable-group`);
    const variables = within(ofSpec).getAllByTestId(`${T}-variable`);

    expect(cellsOf(ofSpec, `${T}-variable`)[1]).toEqual([
      "nodeProfile",
      "Yes",
      "string",
      "inline, patch audit-policy",
      "Conflict",
    ]);
    expect(tooltipsOf(variables[1])).toContain(
      "The definitions of this name differ, and the message of VariablesReady names it.",
    );
    // A text that its column may cut is whole in its tooltip.
    expect(tooltipsOf(variables[1])).toContain("nodeProfile\ninline, patch audit-policy");
    expect(cellsOf(ofSpec, `${T}-variable`)[5]).toEqual(["bare", "N/A", "N/A", "N/A", "N/A"]);
    expect(tooltipsOf(variables[5])).toBe(
      "bare\nnot written\nthe schema names no type\nno entry in the status\nno entry in the status",
    );
    expect(within(alone).getByRole("heading").textContent).toBe("In the status alone");
    expect(alone.textContent).toContain("VariablesReady is not True, or the status is older than the spec");
  });

  it("show the patches in the order in which they apply, one line for each definition, whole in its tooltip", () => {
    page();

    const table = section("patches");

    expect([...table.querySelectorAll(".TableHead .TableCell")].map(wordsOf)).toEqual(
      PATCH_COLUMNS.map(({ title }) => title),
    );
    expect(cellsOf(table, `${T}-patch`).map((cells) => cells.slice(0, 3))).toEqual([
      ["node-banner", "inline", "conditional"],
      ["infrastructure", "inline", "always"],
      ["audit-policy", "external", "always"],
    ]);

    const patches = within(table).getAllByTestId(`${T}-patch`);
    const lines = within(patches[0]).getAllByTestId(`${T}-applies-to`);

    expect(lines.map((line) => line.textContent)).toEqual([
      "KubeadmControlPlaneTemplate (controlplane.cluster.x-k8s.io/v1beta2): control plane",
      "KubeadmConfigTemplate (bootstrap.cluster.x-k8s.io/v1beta2): MachineDeployment classes default-worker, batch-worker",
    ]);
    // The version alone is what a narrow table takes away, in the tooltip of its line. The kind and the parts, the names
    // of the classes among them, are the text of the line itself, which wraps.
    for (const line of lines) {
      expect(tooltipsOf(patches[0])).toContain(line.textContent);
      expect([...line.querySelectorAll("span")].map((span) => span.className)).toEqual([
        expect.stringContaining("patchLine"),
        expect.stringContaining("patchVersion"),
      ]);
    }
    expect(lines[1].querySelector('[class*="patchVersion"]')?.textContent).toBe(
      " (bootstrap.cluster.x-k8s.io/v1beta2)",
    );
    expect(tooltipsOf(patches[0])).toContain("This extension never shows the text of a condition.");
    expect(tooltipsOf(patches[1])).toContain("* matches every class of its kind");
    expect(tooltipsOf(patches[2])).toContain(
      "an external patch has no selector: its extension decides what it changes",
    );
    expect(table.textContent).toContain("In the order in which they apply.");
    expect(table.textContent).toContain(
      "What a patch writes, its description and the text of its condition are not read.",
    );
  });

  it("count the definitions of a patch after the first five, every line in the tooltip", () => {
    page((clusterClass) => {
      const [patch] = clusterClass.spec.patches;

      patch.definitions = Array.from({ length: 7 }, (_, index) => ({
        selector: { apiVersion: INFRASTRUCTURE, kind: `Kind${index}`, matchResources: { controlPlane: true } },
      }));
    });

    const [patch] = screen.getAllByTestId(`${T}-patch`);

    expect(within(patch).getAllByTestId(`${T}-applies-to`)).toHaveLength(5);
    expect(within(patch).getByTestId(`${T}-applies-to-more`).textContent).toBe("and 2 more");
    expect(within(patch).getByTestId(`${T}-applies-to-more-tooltip`).textContent).toContain("Kind6");
  });

  it("are each in a box that Tab reaches, with a name of its own", () => {
    page();

    const boxes = screen.getAllByTestId(`${T}-table-box`);

    expect(boxes.map((box) => box.getAttribute("aria-label"))).toEqual([
      "Variables",
      "Variables, Discovered",
      "Patches",
    ]);
    for (const box of boxes) {
      expect(box.getAttribute("tabindex")).toBe("0");
      expect(box.className).toContain("tableBox");
      expect(box.querySelectorAll("[data-host-table]").length + box.querySelectorAll(".Table").length).toBeGreaterThan(
        0,
      );
    }
  });

  it("give way in the order of the two constants, the other columns whole, down to the floor under which their box scrolls", () => {
    const both = text.slice(text.indexOf(".table.classVariables,"));
    const flexOf = (block: string) => {
      const [, shrink, basis] = /flex: \d+ (\d+) ([\d.]+)em;/.exec(block) ?? [];
      const smallest = /min-width: ([\d.]+)em;/.exec(block)?.[1];

      return { shrink: Number(shrink), smallest: Number(smallest ?? basis) };
    };
    const name = flexOf(blockOf(both, ".table.classPatches"));
    const variables = blockOf(both.slice(both.indexOf("}\n\n.table.classVariables")), ".table.classVariables");
    const patches = blockOf(both.slice(both.indexOf("}\n\n.table.classPatches")), ".table.classPatches");
    const columnOf = (block: string, column: string) => flexOf(blockOf(block, `:global(.TableCell).${column}`));
    const definedBy = columnOf(variables, "definedBy");
    const appliesTo = columnOf(patches, "appliesTo");
    const floorOf = (block: string) => Number(/min-width: ([\d.]+)em;/.exec(block)?.[1]);

    // Defined by, then the name; the version, then the lines, which wrap, then the name.
    expect(VARIABLES_GIVE_WAY).toEqual(["defined-by", "name"]);
    expect(PATCHES_GIVE_WAY).toEqual(["applies-to-version", "applies-to-lines", "name"]);
    expect(name.shrink).toBe(1);
    expect(definedBy.shrink).toBeGreaterThanOrEqual(1000);
    expect(appliesTo.shrink).toBeGreaterThanOrEqual(1000);
    expect(blockOf(text, "@container (max-width: 64em)")).toMatch(/\.patchVersion \{\s*display: none;/);
    for (const [block, columns] of [
      [`${variables}`.replace(".required,\n  :global(.TableCell).schemaType {", ".required {"), ["required"]],
      [variables, ["schemaType", "conflict"]],
      [patches, ["form", "enabled"]],
    ] as const) {
      for (const column of columns) expect(columnOf(block, column).shrink, column).toBe(0);
    }
    // The floor is what the columns take at their smallest.
    expect(floorOf(variables)).toBe(
      name.smallest +
        2 * columnOf(variables, "schemaType").smallest +
        definedBy.smallest +
        columnOf(variables, "conflict").smallest,
    );
    expect(floorOf(patches)).toBe(
      name.smallest + columnOf(patches, "form").smallest + columnOf(patches, "enabled").smallest + appliesTo.smallest,
    );
    // At 14 px to the em, as measured in Freelens and as the session reads them from the frame, and narrower than the box
    // of a table in the drawer as it opens, 661 px of its 725, where neither table scrolls.
    expect({ variables: floorOf(variables) * 14, patches: floorOf(patches) * 14 }).toEqual(TABLE_FLOORS);
    expect(Math.max(floorOf(variables), floorOf(patches)) * 14).toBeLessThan(661);
    expect(blockOf(text, "\n.tableBox")).toContain("overflow-x: auto");
  });

  it("wrap the lines of Applies to, each set in after its first line, and cut none of their words, the version alone leaving them (P16, Notes and deviations)", () => {
    const line = blockOf(text, "\n.patchLine");

    expect(line).toContain("display: block;");
    expect(line).toContain("white-space: normal;");
    expect(line).toMatch(/padding-inline-start: 1em;\s*text-indent: -1em;/);
    // A name longer than the column breaks.
    expect(line).toContain("overflow-wrap: anywhere;");
    for (const block of [blockOf(text, "\n.patchLines"), line]) {
      expect(block).not.toMatch(/ellipsis|hidden|nowrap|: pre;/);
    }
    // No other rule takes a part of a line apart.
    expect(text.match(/\.patch\w+ \{/g)).toEqual([".patchLines {", ".patchLine {", ".patchVersion {"]);
  });

  it("hold nothing of a schema, of a patch or of a value, in the page and in the tree, in a tooltip and in an attribute (P1)", () => {
    // The set holds the marked texts, so that their absence says something.
    expect(JSON.stringify(objectsOf())).toContain("never-shown-");

    const ofPage = page();

    expect(everythingIn(ofPage.container)).not.toContain("never-shown-");
    ofPage.unmount();
    expect(everythingIn(inTree().container)).not.toContain("never-shown-");
  });
});

// The words of each shared section, those of its tooltips among them.
function sharedWords(root: Element, leftOut: readonly SectionName[] = ["metadata"]): Record<string, string> {
  return Object.fromEntries(
    sections(root)
      .filter((name) => !leftOut.includes(name))
      .map((name) => [name, root.querySelector(`[data-testid="${SECTIONS[name]}"]`)?.textContent ?? ""]),
  );
}

// The cluster of the objects of the set, for a view that reads them with stores of its own.
function serveObjects(change?: Change) {
  serve();

  const held = objectsOf(change);
  const apis = [
    ...Object.values(TREE_APIS),
    ...["DevClusterTemplate", "DevMachinePoolTemplate"].map((kind) => ({
      kind,
      apiVersionWithGroup: INFRASTRUCTURE,
      apiBase: `/apis/${INFRASTRUCTURE}/${kind.toLowerCase()}s`,
      apiResource: `${kind.toLowerCase()}s`,
      isNamespaced: true,
    })),
  ];

  for (const api of apis) host.registerApi(api);
  for (const kind of ["Cluster", "ClusterClass"]) {
    host.cluster.set(`/apis/${CORE}/v1beta2/${kind === "Cluster" ? "clusters" : "clusterclasses"}`, {
      items: held.filter((object) => object.kind === kind),
      failures: [],
    });
  }
  for (const { apiBase, kind } of apis) {
    host.cluster.set(apiBase, { items: held.filter((object) => object.kind === kind), failures: [] });
  }
}

function published(source: ClusterClassSource): () => void {
  const withdraw = publishPageSource(source);

  onTestFinished(withdraw);
  return withdraw;
}

function panel(viewHost: ViewHost = viewHostOfMocks()) {
  const object = objectsOf().find(
    (each) => each.kind === "ClusterClass" && each.getName() === FULL,
  ) as unknown as ClusterClass;

  return render(<ClusterClassPanel object={object} {...viewHost} />);
}

// The kind of the remediation template of the class, which the clusters of these cases do not serve.
const NO_REMEDIATION: ClassSourceOptions = {
  templates: { "remediation.example.com/v1/RebootRemediationTemplate": "not-served" },
};

describe("the sections in the page, in the panel, in a view with stores of its own and in the tree (SPEC-0012, P7)", () => {
  it("are one content, but for what counts Clusters and for the targets of the links", async () => {
    const ofPage = page(undefined, NO_REMEDIATION);
    const words = sharedWords(ofPage.container);
    const targets = targetsOf(ofPage.container);

    expect(Object.keys(words)).toHaveLength(10);
    expect(targets.length).toBeGreaterThan(4);
    ofPage.unmount();

    // The panel from the reads of the page that is mounted, without the metadata, which the host shows above it.
    const withdraw = published(sourceWith(undefined, NO_REMEDIATION));
    const ofPanel = panel();

    await settle();
    expect(sections()).not.toContain("metadata");
    expect(sharedWords(ofPanel.container)).toEqual(words);
    expect(targetsOf(ofPanel.container)).toEqual(targets);
    ofPanel.unmount();
    withdraw();

    // The panel with no page mounted: its stores of its own, on the namespace of the class.
    serveObjects();

    const own = panel();

    await settle();
    for (const line of own.container.querySelectorAll('[data-testid^="capi-details-providers"]')) line.remove();
    expect(sharedWords(own.container)).toEqual(words);
    expect(targetsOf(own.container)).toEqual(targets);
    expect(rows("clusters")[0]).toContain(`counted in the namespace ${SPACE} alone`);
    own.unmount();

    const tree = inTree();
    const inPlaces: SectionName[] = ["metadata", "clusters", "infrastructure", "controlPlane", "workers"];
    const without = Object.fromEntries(
      Object.entries(words).filter(([name]) => !inPlaces.includes(name as SectionName)),
    );

    expect(sections(tree.container)).toEqual(Object.keys(words));
    expect(sharedWords(tree.container, inPlaces)).toEqual(without);
    // The templates and Used by differ in their tooltips and their targets alone.
    expect(
      rowsOf(tree.container).filter((row) => /^(Template|Machines|Bootstrap|Infrastructure|Strategy):/.test(row)),
    ).toHaveLength(3 + 6 + 2);
    expect(sections(tree.container).flatMap((name) => targetsOf(section(name)))).toEqual([]);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("count in the tree its one Cluster alone, with no button, no Cluster named, and where the others are counted", () => {
    inTree((_clusterClass, objects) => {
      const cluster = named(objects, "Cluster");
      const other = structuredClone(cluster);

      Object.assign(other.metadata, { name: "other", uid: "other" });
      objects.push(other);
      Object.assign(
        cluster.status.conditions.find((each: Writable) => each.type === "TopologyReconciled"),
        { status: "False", reason: "ReconcileFailed" },
      );
    });

    expect(rows("clusters")).toEqual([
      expect.stringMatching(/^Use it: 1 Cluster: 1 .*counted in this tree aloneThe page Cluster Classes counts/),
      "Versions asked: v1.37.0: 1",
      "Topology: 0 reconciled; 1 not: ReconcileFailed 1",
    ]);
    expect(targetsOf(section("clusters"))).toEqual([]);
    expect(rowsOf(section("workers")).at(-1)).toBe("Used by: 1 MachinePool of 1 Cluster");
    expect(screen.queryByTestId("capi-node-section-facts")).toBeNull();
    expect(screen.queryByTestId("capi-node-section-status")).toBeNull();
  });

  it("show in the tree the spinner in the place of the counts while the status of its Cluster waits for an input", () => {
    inTree(undefined, undefined, true);

    expect(rows("clusters")[0]).toMatch(/^Use it: 1 Cluster: \(spinner\)counted in this tree alone/);
    expect(rows("status")[0]).toBe("Health: Healthy");
  });
});

describe("whose reads a view of one ClusterClass takes (SPEC-0012, P14)", () => {
  // The two ways in which a page reads a kind once and does not follow it: the host, after a list over the whole cluster
  // with no global watch (SPEC-0004, P34), and the page itself, past the budget of its watches (SPEC-0004, P19).
  const OVER_THE_WHOLE_CLUSTER = { overWholeCluster: true, followed: false };
  const PAST_THE_BUDGET = { overWholeCluster: false, followed: false, pastBudget: true };

  // Whether the view shows the class at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = publishPageSource(source);
    const { unmount } = render(
      <SourcedClusterClassView namespace={SPACE} name={FULL} host={viewHostOfMocks()} metadata={false} />,
    );

    await settle();

    const taken = screen.queryByTestId(VIEW) !== null;

    unmount();
    withdraw();
    return taken;
  }

  it("are those of the page of the ClusterClasses that reads its namespace, never those of another page or of another namespace", async () => {
    const source = sourceWith();
    const { clusterClasses: _classes, classTemplates: _templates, ...ofClusters } = source;

    await expect(takesReadsOf(source)).resolves.toBe(true);
    await expect(takesReadsOf(ofClusters)).resolves.toBe(false);
    await expect(
      takesReadsOf({ ...source, reads: { ...source.reads, filter: { namespaces: ["default"], selectedAll: false } } }),
    ).resolves.toBe(false);
    await expect(takesReadsOf({ ...source, reads: { ...source.reads, filter: undefined } })).resolves.toBe(false);
  });

  it("are, outside the page, stores of its own for each address: those of the class that the drawer or the panel shows next, never those of the one before", async () => {
    serveObjects((clusterClass, objects) => {
      const other = structuredClone(clusterClass);

      Object.assign(other.metadata, { name: "another", namespace: "elsewhere", uid: "another-class" });
      other.spec.kubernetesVersions = ["v1.33.0"];
      objects.push(other);
    });

    const of = (namespace: string, name: string) => (
      <SourcedClusterClassView namespace={namespace} name={name} host={viewHostOfMocks()} metadata={false} />
    );
    const { rerender } = render(of(SPACE, FULL));

    await settle();
    expect(rows("versions")[0]).toBe("Allowed: v1.35.2, v1.36.4, v1.37.0");
    expect(section("clusters").textContent).toContain(`counted in the namespace ${SPACE} alone`);

    rerender(of("elsewhere", "another"));
    await settle();
    expect(rows("versions")[0]).toBe("Allowed: v1.33.0");
    expect(section("clusters").textContent).toContain("counted in the namespace elsewhere alone");
  });

  it.each([
    ["ClusterClass", "read over the whole cluster and not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["Cluster", "read over the whole cluster and not followed by the host", OVER_THE_WHOLE_CLUSTER],
    ["Cluster", "read once past the budget of the watches of the page", PAST_THE_BUDGET],
    ["DevClusterTemplate", "read once past the budget of the watches of the page", PAST_THE_BUDGET],
  ])("are never those of a page with its %s objects %s (SPEC-0004, P19, P34)", async (kind, _words, last) => {
    const source = sourceWith();
    const key = source.kinds().find((each) => each.kind === kind)?.key;

    if (key === undefined) throw new Error(`No store of the ${kind} objects`);

    const of = source.reads.kinds[key];
    const reads = {
      ...source.reads,
      kinds: { ...source.reads.kinds, [key]: { ...of, last: { ...of?.last, ...last } } },
    } as ReadsState;

    await expect(takesReadsOf({ ...source, reads })).resolves.toBe(false);
  });
});

describe("the states of a view of one ClusterClass (SPEC-0012, The states that are not the happy one)", () => {
  it("draws the view again after an error outside its sections, once the class has a new resourceVersion", () => {
    const consoleError = vi.spyOn(console, "error").mockImplementation(() => undefined);

    onTestFinished(() => consoleError.mockRestore());
    onTestFinished(() => void vi.mocked(clusterClassDetailsOf).mockReset());
    vi.mocked(clusterClassDetailsOf).mockImplementation(() => {
      throw new Error("the model of the sections");
    });

    const of = (resourceVersion: string) =>
      pageOf(sourceWith((clusterClass) => Object.assign(clusterClass.metadata, { uid: "the-class", resourceVersion })));
    const { rerender, container } = render(of("1"));

    expect(container.querySelectorAll(".ErrorBoundary")).toHaveLength(1);
    expect(sections()).toEqual([]);

    vi.mocked(clusterClassDetailsOf).mockReset();
    rerender(of("1"));
    expect(container.querySelectorAll(".ErrorBoundary")).toHaveLength(1);
    rerender(of("2"));
    expect(container.querySelectorAll(".ErrorBoundary")).toHaveLength(0);
    expect(sections()).toEqual(Object.keys(SECTIONS));
  });

  const withNone = (source: ClusterClassSource): ClusterClassSource => ({
    ...source,
    clusterClasses: () => ({ ...source.clusterClasses(), items: [] }),
    // The source lets go of the kinds that the class named.
    classTemplates: () => new Map(),
  });

  it("keeps what it showed of a class that is not there any more, with a line that says so, and nothing of it for another address", () => {
    const source = sourceWith();
    const { rerender, container } = render(pageOf(source));
    const shown = sharedWords(container);
    const targets = targetsOf(container);

    expect(targets.some((target) => target.includes("DevClusterTemplate"))).toBe(true);
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(pageOf(withNone(source)));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This ClusterClass is not there any more: what it showed is kept until the details close.",
    );
    expect(sharedWords(container)).toEqual(shown);
    expect(targetsOf(container)).toEqual(targets);

    rerender(pageOf(withNone(source), undefined, "no-such"));
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(`Not found in ${SPACE}, which the view read`);
    expect(screen.queryByTestId(VIEW)).toBeNull();
  });

  it("shows the spinner of the host while the ClusterClasses load, and says a namespace that the user may not read, with the answer of the cluster and the permission, also of a class that it showed", () => {
    const source = sourceWith();
    const { rerender } = render(pageOf({ ...withNone(source), reads: NO_READS }));

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    rerender(pageOf(source));
    expect(screen.getByTestId(VIEW)).toBeDefined();
    rerender(pageOf(withNone(sourceWith(undefined, { failures: { clusterClasses: [FORBIDDEN] } }))));

    const said = screen.getByTestId("capi-details-not-read");

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(said.textContent).toBe(
      `Not read.The namespace ${SPACE} cannot be read: you may not list its ClusterClasses.` +
        FORBIDDEN.message +
        "Reading them takes get, list and watch on clusterclasses of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  it("evaluates the model again at the time that the result of one of its Clusters names, and no more once the class is gone", () => {
    const source = sourceWith((_clusterClass, objects) => {
      named(objects, "Cluster").metadata.deletionTimestamp = new Date(CAPTURE).toISOString();
    });
    const clusterClass = source.clusterClasses().items.find((item) => item.metadata?.name === FULL);
    const row = clusterClassRowOf(source.index(), clusterClass as ClusterClassObject, CAPTURE, new StatusMemo());
    const changesAt = row.clusters[0].status.changesAt;

    if (changesAt === undefined) throw new Error("The status of the Cluster names no time");
    // The class itself names no time, and that of its Cluster comes before the tick of the view.
    expect(row.status.changesAt).toBeUndefined();
    vi.useFakeTimers({ now: changesAt - 10_000 });

    const index = vi.fn(source.index);
    const { rerender } = render(pageOf({ ...source, index }));
    const first = index.mock.calls.length;

    act(() => void vi.advanceTimersByTime(9_000));
    expect(index.mock.calls).toHaveLength(first);
    act(() => void vi.advanceTimersByTime(1_000));
    expect(index.mock.calls.length).toBeGreaterThan(first);

    const lines = vi.fn(source.clusterClasses);

    rerender(pageOf({ ...withNone(source), clusterClasses: () => ({ ...lines(), items: [] }) }));

    const gone = lines.mock.calls.length;

    act(() => void vi.advanceTimersByTime(120_000));
    expect(lines.mock.calls).toHaveLength(gone);
  });

  it("shows a class that its store holds after a refresh failed, as it was last read, and says so in the row Freshness, never the refresh of the Clusters there", () => {
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const { unmount } = page(undefined, { refreshes: { clusterClasses: failure } });

    expect(rows("status").find((row) => row.startsWith("Freshness"))).toMatch(
      /^Freshness: The ClusterClasses could not be read again, at .*the list after the watch expired failed$/,
    );
    unmount();
    page(undefined, { refreshes: { clusters: failure } });
    expect(rows("status").find((row) => row.startsWith("Freshness"))).toBeUndefined();
  });
});

describe("the class that the view tells its drawer (SPEC-0024, P1)", () => {
  it("is the one of its reads, again when it changes, and none once it is gone or the view closes", () => {
    const onShown = vi.fn<(clusterClass: KubeObjectData | undefined) => void>();
    const of = (source: ClusterClassSource) => (
      <ClusterClassView
        source={source}
        namespace={SPACE}
        name={FULL}
        host={viewHostOfMocks()}
        metadata={true}
        onShown={onShown}
      />
    );
    const generations = () => onShown.mock.calls.map(([shown]) => shown?.metadata?.generation);
    const first = sourceWith((clusterClass) => Object.assign(clusterClass.metadata, { generation: 41 }));
    const second = sourceWith((clusterClass) => Object.assign(clusterClass.metadata, { generation: 42 }));
    const { rerender, unmount } = render(of(first));

    expect(generations()).toEqual([41]);
    // Drawn again with the same class, it has nothing to tell.
    rerender(of(first));
    expect(generations()).toEqual([41]);
    rerender(of(second));
    expect(generations().at(-1)).toBe(42);
    rerender(of({ ...second, clusterClasses: () => ({ ...second.clusterClasses(), items: [] }) }));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(generations().at(-1)).toBeUndefined();
    rerender(of(first));
    expect(generations().at(-1)).toBe(41);
    unmount();
    expect(generations().at(-1)).toBeUndefined();
  });
});

describe("the events of a ClusterClass (SPEC-0017, P1, P4, P7)", () => {
  const EVENTS = "capi-details-section-events";
  const UID = "the-class";
  const withUid: Change = (clusterClass) => Object.assign(clusterClass.metadata, { uid: UID });
  // An event about the class of these cases, in its namespace.
  const refused = {
    apiVersion: "v1",
    kind: "Event",
    metadata: { name: "refused", namespace: SPACE, uid: "uid-of-refused" },
    involvedObject: { kind: "ClusterClass", name: FULL, uid: UID },
    type: "Warning",
    reason: "Refused",
    message: "refused",
  };

  it.each([
    ["of the extension", () => page(withUid)],
    ["of its node in the tree", () => inTree(withUid)],
  ])(
    "are the last section of the details %s, after the conditions, whose first line is that of the newest Warning",
    async (_where, rendered) => {
      host.cluster.set("/api/v1/events", { items: [refused], failures: [] });

      const { container } = rendered();

      await settle();

      const root = container.firstElementChild;

      expect(sections(container).at(-1)).toBe("conditions");
      expect(root?.lastElementChild).toBe(screen.getByTestId(EVENTS));
      expect(root?.lastElementChild?.previousElementSibling).toBe(section("conditions"));
      expect(root?.firstElementChild?.textContent).toBe("Newest warning: Refused");
      expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual(["refused"]);
    },
  );

  it("stay after a class that is not there any more, with those that were read", async () => {
    host.cluster.set("/api/v1/events", { items: [refused], failures: [] });

    const source = sourceWith(withUid);
    const { rerender } = render(pageOf(source));

    await settle();
    rerender(
      pageOf({
        ...source,
        clusterClasses: () => ({ ...source.clusterClasses(), items: [] }),
        classTemplates: () => new Map(),
      }),
    );
    await settle();
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(within(screen.getByTestId(EVENTS)).getByTestId("capi-event-message").textContent).toBe("refused");
  });

  it("are not in the panel in the details of the host, neither the section nor the line, and it reads none", async () => {
    published(sourceWith(withUid));

    const built = host.builtStores.length;

    host.cluster.set("/api/v1/events", { items: [refused], failures: [] });
    panel();
    await settle();

    expect(sections()).toContain("conditions");
    expect(screen.queryByTestId(EVENTS)).toBeNull();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });
});

describe("the details as the session of the ClusterClasses reads them (SPEC-0012, Tests)", () => {
  it("have, under the test ids that they write, every section of a class in its order, each with its words", async () => {
    const { container } = page(undefined, NO_REMEDIATION);
    const read = await readClassSections(locatorOf(container));

    expect(Object.keys(read)).toEqual(CLUSTER_CLASS_SECTIONS);
    // The order of the page, by which the constant is written.
    expect(
      sections()
        .filter((name) => name !== "metadata")
        .map((name) => SECTIONS[name]),
    ).toEqual(CLUSTER_CLASS_SECTIONS.map(classSectionTestId));
    for (const [name, text] of Object.entries(read)) expect(text, name).not.toBe("");
  });

  it("have in the tree the sections of the page but for the parts that count the Clusters, and those parts differ", async () => {
    const ofPage = await readClassSections(locatorOf(page(undefined, NO_REMEDIATION).container), COUNTED_PARTS);

    cleanup();

    const tree = inTree().container;
    const ofTree = await readClassSections(locatorOf(tree), COUNTED_PARTS);
    const { clusters: _ofPage, ...pageSections } = ofPage;
    const { clusters: _ofTree, ...treeSections } = ofTree;

    expect(sharedSectionDifferences(pageSections, treeSections)).toEqual([]);
    for (const part of COUNTED_PARTS) expect(tree.querySelector(`[data-testid="${part}"]`), part).not.toBeNull();
    expect(ofPage.workers).not.toContain("Used by");
    expect((await readClassSections(locatorOf(tree))).workers).toContain("Used by");
  });

  it("have the two tables that the session expects of topology-full, cell by cell, with the apiVersion of each line", async () => {
    const read = await readClassTables(locatorOf(page().container));

    expect(classTablesProblems(read, EXPECTED_FULL_TABLES)).toEqual([]);
    expect(read).toEqual(EXPECTED_FULL_TABLES);
  });

  it("have a box for each table, whose sizes and cuts the session reads from the layout", async () => {
    // jsdom has no layout: the sizes are those that the case gives each element, by what it holds.
    const sizes = new Map<Element, [client: number, scroll: number]>();
    const size = (which: 0 | 1) =>
      function (this: Element) {
        return sizes.get(this)?.[which] ?? 0;
      };

    for (const [property, which] of [
      ["clientWidth", 0],
      ["scrollWidth", 1],
    ] as const) {
      const spy = vi.spyOn(Element.prototype, property, "get").mockImplementation(size(which));

      onTestFinished(() => spy.mockRestore());
    }

    const rects = vi.spyOn(Element.prototype, "getClientRects").mockImplementation(function (this: Element) {
      return (sizes.has(this) ? [{}] : []) as unknown as DOMRectList;
    });

    onTestFinished(() => rects.mockRestore());

    const rightEdges = new Map<Element, number>();
    const bounds = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return { left: 0, width: 0, right: rightEdges.get(this) ?? 0 } as DOMRect;
    });

    onTestFinished(() => bounds.mockRestore());

    const { container } = page();
    // The copy that the readers get has no size of its own, so they read the container as it is.
    const view = {
      locator: (selector: string) => ({
        evaluateAll: async (read: (elements: Element[]) => unknown) => read([...container.querySelectorAll(selector)]),
      }),
      evaluate: async (read: (element: Element) => unknown) => read(container),
    } as unknown as ReturnType<typeof locatorOf>;
    const boxes = screen.getAllByTestId(`${T}-table-box`);
    const patches = boxes[boxes.length - 1];
    const line = patches.querySelectorAll<HTMLElement>(`[data-testid="${T}-applies-to"]`)[1];
    const version = line.querySelector<HTMLElement>('[class*="patchVersion"]') as HTMLElement;
    const cell = line.closest<HTMLElement>(".TableCell") as HTMLElement;
    const name = patches.querySelector<HTMLElement>(`[data-testid="${T}-name"]`) as HTMLElement;
    const table = patches.querySelector<HTMLElement>(".Table") as HTMLElement;

    expect(version.textContent).toBe(" (bootstrap.cluster.x-k8s.io/v1beta2)");
    for (const each of [cell, name]) each.style.overflowX = "hidden";
    table.style.minWidth = `${TABLE_FLOORS.patches}px`;
    // The apiVersion is inline: it has a box on its line, and no width of its own. Its line wraps in the cell.
    sizes.set(patches, [661, 661]).set(version, [0, 0]).set(cell, [325, 325]);

    const last = async () => (await readTableBoxes(view)).at(-1);

    expect((await readTableBoxes(view)).map(({ label }) => label)).toEqual([
      "Variables",
      "Variables, Discovered",
      "Patches",
    ]);
    expect(await last()).toEqual({
      label: "Patches",
      boxWidth: 661,
      scrollWidth: 661,
      floor: 574,
      widths: { Name: 0, Form: 0, Enabled: 0, "Applies to": 0 },
      drawerScrolls: false,
      cut: [],
      versionShown: true,
    });

    // A line that its cell cuts, the name of the patch cut too, no apiVersion on the line, in a drawer that scrolls to show
    // a row of the metadata of the host, while the table reaches past it in the box that holds it.
    const metadata = screen.getByTestId("capi-details-section-metadata").firstElementChild as HTMLElement;

    sizes.delete(version);
    sizes.set(cell, [308, 400]).set(name, [40, 70]).set(container, [300, 400]);
    container.style.overflowX = "auto";
    patches.style.overflowX = "auto";
    rightEdges.set(metadata, 400).set(table, 574).set(patches, 301);
    expect(await last()).toMatchObject({
      cut: ["Name", "Applies to"],
      versionShown: false,
      drawerScrolls: false,
    });

    // What the view draws makes the drawer scroll: a part of it that is wider, or the table with a box that does not hold it.
    rightEdges.set(patches, 302);
    expect(await last()).toMatchObject({ drawerScrolls: true });
    rightEdges.set(patches, 300);
    patches.style.overflowX = "visible";
    expect(await last()).toMatchObject({ drawerScrolls: true });
  });

  it.each(EXPECTED_CLASS_DETAILS)(
    "say of $namespace/$name the words that the session expects, with the sections that it has",
    async (expected) => {
      // The class of topology-states that a Cluster of another namespace names is read with that namespace.
      const objects = hostObjects([
        ...fixtureSet(expected.state),
        ...(expected.state === TOPOLOGY_STATES.state ? fixtureSet(SHARED_CLASS_STATE) : []),
      ]);
      const { container } = render(
        <ClusterClassView
          source={classSourceOf(objects)}
          namespace={expected.namespace}
          name={expected.name}
          host={viewHostOfMocks()}
          metadata={true}
        />,
      );

      expect(classDetailsProblems(await readClassSections(locatorOf(container)), expected)).toEqual([]);
    },
  );
});
