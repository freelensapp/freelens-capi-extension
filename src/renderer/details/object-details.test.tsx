// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  DEV_DEFINITIONS,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  TREE_APIS,
} from "../../../test/host-stores";
import { treeSourceOf } from "../../../test/tree-sources";
import { hostObjects, objectsOfStates } from "../../../test/view-sources";
import { clusterClassDetailsOf } from "../../common/views/cluster-class-details";
import { clusterResourceSetDetailsOf } from "../../common/views/cluster-resource-set-details";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { StatusMemo } from "../../common/views/context";
import { madeFromOf } from "../../common/views/control-plane-details";
import { healthCheckRowOfNode, machineHealthCheckDetailsOf } from "../../common/views/health-check-details";
import { machineDeploymentDetailsOf } from "../../common/views/machine-deployment-details";
import { machineDetailsOf } from "../../common/views/machine-details";
import { machinePoolDetailsOf } from "../../common/views/machine-pool-details";
import { MANAGED_FIELDS_NOT_SHOWN } from "../../common/views/managed-fields";
import { nodeDetailsOf } from "../../common/views/node-details";
import { otherControlPlaneDetailsOf } from "../../common/views/other-control-plane-details";
import { selectorOf } from "../../common/views/replica-details";
import { ClusterTreePage } from "../pages/cluster-tree-page";
import { ObjectDetails } from "./object-details";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { IObservableArray } from "mobx";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../../common/status/index";
import type { ClusterTree, NodeStatus, ObjectNode, ReferenceNode, TreeNode } from "../../common/views/cluster-tree";
import type { ContextIndex, ContextObjects } from "../../common/views/context";
import type { Fact, NodeDetails } from "../../common/views/node-details";
import type { MessageLinks } from "./cluster-details-v1beta2";

// The cases of SPEC-0005, "Tests", "Unit", `object-details.test.tsx` (P17): the details of each kind of node of the
// trees of the fixtures rendered, each section where the details hold it, every fact in the form that its kind gives
// it, the nodes that they name as buttons that open them, the object of a provider linked to the details of the host;
// and an error thrown in a section, which leaves the other sections and the tree. What the details hold is the case of
// `node-details.test.ts`; these cases render it. And those of SPEC-0017 for these details (P1): the section Events last
// for a node whose object the tree read, and for no other; its cases are in `events-section.test.tsx`. And those of
// SPEC-0015, P7, for the nodes of an IPAddressClaim and of an IPAddress: their sections Pool and Address.

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const HEALTHY = "freelens-capi-healthy";
const WORKER = `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const MACHINE = `cluster.x-k8s.io/Machine/${WORKER}`;
const LAST_APPLIED = "kubectl.kubernetes.io/last-applied-configuration";

type Writable = Record<string, any>;

interface View {
  readonly tree: ClusterTree;
  readonly statuses: ReadonlyMap<string, NodeStatus>;
  readonly memo: StatusMemo;
  // What the tree read, of which the details of a node take the read of the providers (SPEC-0006, P20).
  readonly objects: ContextObjects;
  // The index of the context of the tree, which the shared sections of a Machine take (SPEC-0008, P1).
  readonly context: ContextIndex;
}

// The tree of the Cluster of a state, from its objects as the stores of the host hold them, the class that it names in
// another namespace with them, with the change of the case and the read of the TenantControlPlanes that it gives, none by
// default.
function stateView(
  state: string,
  change: (objects: Writable[]) => void = () => undefined,
  tenants?: TreeSourceOptions["tenants"],
): View {
  const objects = structuredClone(fixtureSetWithClass(state)) as unknown as Writable[];
  const name = TREE_CLUSTERS[state];

  change(objects);

  const held = hostObjects(objects as unknown as KubeObject[]) as unknown as KubeObjectData[];
  const source = treeSourceOf(held, {
    cluster: { namespace: name, name },
    ...(tenants === undefined ? {} : { tenants }),
  });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, name, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${name}`);

  const memo = new StatusMemo();

  return {
    tree: outcome.tree,
    statuses: evaluateTree(outcome.tree, index, CAPTURE, memo),
    memo,
    objects: source.objects,
    context: index.context,
  };
}

function detailsOf(view: View, id: string): NodeDetails {
  const node = view.tree.nodes.get(id);

  if (node === undefined || (node.form !== "object" && node.form !== "reference")) throw new Error(`No node ${id}`);

  const status = view.statuses.get(id);
  const conditions =
    status === undefined || node.form !== "object"
      ? undefined
      : view.memo.conditions(node.object, status.context, status.key);

  return nodeDetailsOf(view.tree, node as ObjectNode | ReferenceNode, {
    status,
    conditions,
    context: view.objects,
    statusOf: (each) => view.statuses.get(each),
  });
}

interface Rendered {
  readonly openNode: ReturnType<typeof vi.fn<(node: string) => void>>;
  readonly unmount: () => void;
}

// The details of a node rendered; with the view of its tree, as the drawer of the tree gives them the read of the tree,
// for the sections that every view of a Machine, of a MachinePool, of a MachineDeployment, of a MachineSet, of a
// control plane or of a MachineHealthCheck shares (SPEC-0008, P1; SPEC-0010, P1; SPEC-0009, P7; SPEC-0011, P5, P14;
// SPEC-0013, P6).
function rendered(details: NodeDetails, view?: View): Rendered {
  const openNode = vi.fn<(node: string) => void>();
  const shared = view === undefined ? undefined : { index: view.context, objects: view.objects.tree?.providers };
  const links: MessageLinks = { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode };
  const { unmount } = render(
    <ObjectDetails
      details={details}
      links={links}
      openNode={openNode}
      machine={shared}
      machinePool={shared}
      machineDeployment={shared}
      machineSet={shared}
      controlPlane={shared}
      healthCheck={shared}
    />,
  );

  return { openNode, unmount };
}

// The row of the details with a name.
function rowNamed(name: string): HTMLElement {
  const row = [...document.querySelectorAll<HTMLElement>("[data-drawer-item]")].find(
    (item) => item.querySelector("[data-drawer-item-name]")?.textContent === name,
  );

  if (row === undefined) throw new Error(`No row ${name}`);
  return row;
}

// The value of a row of the details, after its name.
function valueOf(testId: string): string {
  return screen.getByTestId(testId).querySelector(".value")?.textContent ?? "";
}

// Whether a node is that of a control plane that the tree read, of any provider.
function isControlPlane(node: TreeNode): boolean {
  return node.form === "object" && (node.kind === "KubeadmControlPlane" || node.role === "control-plane");
}

// The words that a fact shows, as its form gives them.
function factWords(fact: Fact): string[] {
  switch (fact.form) {
    case "text":
    case "host":
      return [fact.text];
    case "links":
      return fact.links.map((link) => link.text);
    case "answer":
      return [fact.answer.answer, `(${fact.field})`];
    case "list":
      return [...fact.items];
  }
}

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the details of a node (P17)", () => {
  // One case for each state of the fixtures, so that no case renders the details of the hundreds of nodes of every
  // state at once, which came near the default timeout on a loaded machine. A case still renders the details of each node
  // of its state, with the events of each, and it awaits nothing, so a timeout never stops it and only judges how fast
  // the machine was: it has a longer one than the default.
  it.each(Object.keys(TREE_CLUSTERS))(
    "render every node of the tree of %s, each section where its details hold it, every fact in its form, with no error",
    (state) => {
      const view = stateView(state);
      let count = 0;
      let machines = 0;
      let pools = 0;
      let controlPlanes = 0;
      let classes = 0;
      let deployments = 0;
      let sets = 0;
      let checks = 0;

      for (const node of view.tree.nodes.values()) {
        if (node.form !== "object" && node.form !== "reference") continue;

        const details = detailsOf(view, node.id);
        const { unmount } = rendered(details, view);
        const where = `${state} ${node.id}`;
        const sections = [...screen.getByTestId("capi-node-details").children].map((section) =>
          section.getAttribute("data-testid"),
        );
        const bootstrap =
          node.form === "object" &&
          node.group === "bootstrap.cluster.x-k8s.io" &&
          ["KubeadmConfig", "KubeadmConfigTemplate"].includes(node.kind);
        // The node of a Machine shows, after its metadata and its place, the sections that every view of a Machine
        // shares, each left out when it has nothing to show, and no section Place of the Machine (SPEC-0008, P1).
        const shared =
          details.machine === undefined
            ? undefined
            : machineDetailsOf(view.context, details.machine.row, CAPTURE, view.objects.tree?.providers);
        // And the node of a MachinePool the row Topology, after the rows of its place, and the sections that every view
        // of a MachinePool shares, with no section Place of the pool (SPEC-0010, P1).
        const pool =
          details.machinePool === undefined
            ? undefined
            : machinePoolDetailsOf({
                index: view.context,
                row: details.machinePool.row,
                now: CAPTURE,
                memo: view.memo,
                kinds: view.objects.tree?.providers,
                infrastructure: details.machinePool.infrastructure,
                statusOf: details.machinePool.statusOf,
              });
        // And the node of a KubeadmControlPlane the rows Topology and Made from, after the rows of its place, and the
        // sections that every view of one shares, with no section Place of the control plane (SPEC-0011, P5).
        const ofPlane = details.controlPlane?.row;
        const plane = ofPlane?.kind === "KubeadmControlPlane" ? ofPlane.object : undefined;
        // And that of a control plane of another provider the rows of its own place and its sections (SPEC-0011, P14).
        const other =
          ofPlane === undefined || plane !== undefined
            ? undefined
            : otherControlPlaneDetailsOf({
                index: view.context,
                row: ofPlane,
                now: CAPTURE,
                memo: view.memo,
                kinds: view.objects.tree?.providers,
              });

        // And the node of a ClusterClass those that every view of a class shares (SPEC-0012, P7).
        const ofClass =
          details.clusterClass === undefined ? undefined : clusterClassDetailsOf(details.clusterClass, "tree", CAPTURE);
        // And the node of a MachineDeployment the rows Topology and Selector, after the rows of its place, and the
        // sections that every view of a MachineDeployment shares, with no section Place of its own (SPEC-0009, P7).
        const deployment =
          details.machineDeployment === undefined
            ? undefined
            : machineDeploymentDetailsOf({
                index: view.context,
                row: details.machineDeployment.row,
                now: CAPTURE,
                memo: view.memo,
                kinds: view.objects.tree?.providers,
                statusOf: details.machineDeployment.statusOf,
              });
        // And the node of a MachineSet the rows Topology, Selector and Revision, the same way (SPEC-0009, P7).
        const set = details.machineSet?.row.set;
        // And the node of a MachineHealthCheck the rows Topology and Set by, after the rows of its place, and the
        // sections that every view of one shares, with no section Place of its own (SPEC-0013, P6).
        const check =
          details.healthCheck === undefined
            ? undefined
            : machineHealthCheckDetailsOf({
                index: view.context,
                row: healthCheckRowOfNode(details.healthCheck, CAPTURE),
                now: CAPTURE,
                duration: String,
              });

        // And the node of a ClusterResourceSet those that every view of a set shares, its conditions among them
        // (SPEC-0014, "The details of a ClusterResourceSet").
        const resourceSet =
          details.clusterResourceSet === undefined
            ? undefined
            : clusterResourceSetDetailsOf(details.clusterResourceSet, { clustersOfNamespace: [], inTree: true });

        expect(sections, where).toEqual([
          ...(details.metadata === undefined ? [] : ["capi-node-section-metadata"]),
          "capi-node-section-place",
          ...(pool === undefined
            ? []
            : [
                "capi-machine-pool-place-topology",
                "capi-details-section-status",
                "capi-machine-pool-section-replicas",
                "capi-machine-pool-section-nodes",
                "capi-machine-pool-section-machines",
                "capi-machine-pool-section-versions",
                ...(pool.bootstrap === undefined ? [] : ["capi-machine-pool-section-bootstrap"]),
                ...(pool.infrastructure === undefined ? [] : ["capi-machine-pool-section-infrastructure"]),
                "capi-machine-pool-section-template",
                ...(pool.providerIds === undefined ? [] : ["capi-machine-pool-section-provider-ids"]),
              ]),
          ...(plane === undefined
            ? []
            : [
                "capi-control-plane-place-topology",
                ...(madeFromOf(plane) === undefined ? [] : ["capi-control-plane-place-made-from"]),
                "capi-details-section-status",
                "capi-control-plane-section-replicas",
                "capi-control-plane-section-members",
                "capi-control-plane-section-rollout",
                "capi-control-plane-section-remediation",
                "capi-control-plane-section-versions",
                "capi-control-plane-section-certificates",
                "capi-control-plane-section-template",
              ]),
          ...(other === undefined
            ? []
            : [
                "capi-control-plane-place-topology",
                "capi-control-plane-place-kind",
                ...(other.place.tenant === undefined ? [] : ["capi-control-plane-place-tenant"]),
                ...(other.place.host === undefined ? [] : ["capi-control-plane-place-host"]),
                "capi-details-section-status",
                "capi-control-plane-section-replicas",
                "capi-control-plane-section-versions",
                "capi-control-plane-section-contract",
                ...(other.machines === undefined ? [] : ["capi-control-plane-section-machines"]),
              ]),
          ...(ofClass === undefined
            ? []
            : [
                "capi-details-section-status",
                "capi-class-details-clusters",
                "capi-class-details-versions",
                ...(ofClass.infrastructure === undefined ? [] : ["capi-class-details-infrastructure"]),
                ...(ofClass.controlPlane === undefined ? [] : ["capi-class-details-control-plane"]),
                ...(ofClass.workers.length === 0 ? [] : ["capi-class-details-workers"]),
                ...(ofClass.availabilityGates.length === 0 ? [] : ["capi-class-details-availability-gates"]),
                ...(ofClass.variableGroups.length === 0 ? [] : ["capi-class-details-variables"]),
                ...(ofClass.patchRows.length === 0 ? [] : ["capi-class-details-patches"]),
              ]),
          ...(deployment === undefined
            ? []
            : [
                "capi-machine-deployment-place-topology",
                ...(deployment.place.selector === undefined ? [] : ["capi-machine-deployment-place-selector"]),
                "capi-details-section-status",
                "capi-machine-deployment-section-replicas",
                "capi-machine-deployment-section-versions",
                "capi-machine-deployment-section-rollout",
                "capi-machine-deployment-section-machines",
                "capi-machine-deployment-section-template",
                "capi-machine-deployment-section-remediation",
              ]),
          ...(set === undefined
            ? []
            : [
                "capi-machine-set-place-topology",
                ...(selectorOf(set) === undefined ? [] : ["capi-machine-set-place-selector"]),
                "capi-machine-set-place-revision",
                "capi-details-section-status",
                "capi-machine-set-section-replicas",
                "capi-machine-set-section-versions",
                "capi-machine-set-section-machines",
                "capi-machine-set-section-template",
                "capi-machine-set-section-remediation",
              ]),
          ...(check === undefined
            ? []
            : [
                "capi-machine-health-check-place-topology",
                ...(check.place.setBy === undefined ? [] : ["capi-machine-health-check-place-set-by"]),
                "capi-details-section-status",
                "capi-machine-health-check-section-targets",
                ...(check.unhealthy === undefined ? [] : ["capi-machine-health-check-section-unhealthy"]),
                "capi-machine-health-check-section-remediation",
                "capi-machine-health-check-section-checks",
              ]),
          ...(resourceSet === undefined
            ? []
            : [
                "capi-details-section-status",
                "capi-details-section-selection",
                "capi-details-section-clusters",
                ...(resourceSet.resources.length === 0 ? [] : ["capi-details-section-resources"]),
              ]),
          ...(pool !== undefined ||
          resourceSet !== undefined ||
          ofPlane !== undefined ||
          ofClass !== undefined ||
          deployment !== undefined ||
          set !== undefined ||
          check !== undefined
            ? []
            : shared === undefined
              ? [
                  ...(details.status === undefined && node.form === "object" ? [null] : ["capi-node-section-status"]),
                  // The node of an IPAddressClaim and that of an IPAddress the sections Pool and Address, in the place
                  // of the facts of those kinds (SPEC-0015, P7).
                  ...(details.ipam === undefined ? [] : ["capi-node-section-pool", "capi-node-section-address"]),
                  // That of a KubeadmConfig whether its data Secret was made, and it and its template the summary of
                  // their configuration, after the facts of the template (SPEC-0014, P10, P11).
                  ...(bootstrap && node.kind === "KubeadmConfig" ? ["capi-node-section-bootstrap-data"] : []),
                  ...(details.facts.length === 0 ? [] : ["capi-node-section-facts"]),
                  ...(bootstrap ? ["capi-node-section-kubeadm-configuration"] : []),
                ]
              : [
                  "capi-details-section-status",
                  "capi-machine-section-node",
                  "capi-machine-section-versions",
                  ...(shared.certificates === undefined ? [] : ["capi-machine-section-certificates"]),
                  ...(shared.deletion === undefined ? [] : ["capi-machine-section-deletion"]),
                  ...(shared.bootstrap === undefined ? [] : ["capi-machine-section-bootstrap"]),
                  ...(shared.infrastructure === undefined ? [] : ["capi-machine-section-infrastructure"]),
                  ...(shared.readinessGates.length === 0 ? [] : ["capi-machine-section-gates"]),
                  ...(shared.taints.length === 0 ? [] : ["capi-machine-section-taints"]),
                ]),
          ...((details.conditions?.length ?? 0) === 0 ? [] : ["capi-details-section-conditions"]),
          // The events of the object, which a node that the tree could not read has not (SPEC-0017, P1).
          ...(node.form === "object" ? ["capi-details-section-events"] : []),
        ]);
        if (node.form === "object" && node.group === "cluster.x-k8s.io" && node.kind === "Machine") {
          expect(details.status === undefined || shared !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (shared !== undefined) machines++;
        }
        if (node.form === "object" && node.group === "cluster.x-k8s.io" && node.kind === "MachinePool") {
          expect(details.status === undefined || pool !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (pool !== undefined) pools++;
        }
        if (isControlPlane(node)) {
          expect(details.status === undefined || ofPlane !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (ofPlane !== undefined) controlPlanes++;
        }
        if (node.form === "object" && node.group === "cluster.x-k8s.io" && node.kind === "ClusterClass") {
          expect(details.status === undefined || ofClass !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (ofClass !== undefined) classes++;
        }
        if (deployment === undefined && set === undefined && plane === undefined) {
          // The message of an activity and the words beside it are of a MachineDeployment, of a MachineSet and of a
          // KubeadmControlPlane alone (SPEC-0009, "The details", 2; SPEC-0011, "The details of a KubeadmControlPlane",
          // 2).
          expect(screen.queryByTestId("capi-details-activity-message"), where).toBeNull();
          expect(screen.queryByTestId("capi-details-activity-remark"), where).toBeNull();
        }
        if (node.form === "object" && node.group === "cluster.x-k8s.io" && node.kind === "MachineDeployment") {
          expect(details.status === undefined || deployment !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (deployment !== undefined) deployments++;
        }
        if (node.form === "object" && node.group === "cluster.x-k8s.io" && node.kind === "MachineSet") {
          expect(details.status === undefined || set !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (set !== undefined) sets++;
        }
        if (node.form === "object" && node.group === "cluster.x-k8s.io" && node.kind === "MachineHealthCheck") {
          expect(details.status === undefined || check !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
          if (check !== undefined) checks++;
        }
        if (node.form === "object" && node.kind === "ClusterResourceSet") {
          expect(details.status === undefined || resourceSet !== undefined, where).toBe(true);
          expect(details.facts, where).toEqual([]);
        }
        expect(valueOf("capi-node-place").toLowerCase(), where).toMatch(
          new RegExp(`^${details.place.role.toLowerCase()}`),
        );
        // The row Activities says something for every node with a status section: its activities, Idle or Unknown,
        // or N/A for a kind with no status that is not deleting (SPEC-0003, P16).
        if (details.status !== undefined && !details.status.pending) {
          expect(rowNamed("Activities").querySelector(".value")?.textContent, `${where} Activities`).not.toBe("");
        }
        if (details.status === undefined && details.unread !== undefined) {
          expect(valueOf("capi-node-unread"), where).toMatch(
            new RegExp(`^${details.unread.words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}`),
          );
        }
        if (details.facts.length > 0) {
          const facts = screen.getByTestId("capi-node-section-facts");

          expect(within(facts).getByRole("heading").textContent, where).toBe(node.kind);
          for (const fact of details.facts) {
            const text = rowNamed(fact.name).textContent ?? "";

            for (const words of factWords(fact)) expect(text, `${where} ${fact.name}`).toContain(words);
          }
        }
        unmount();
        count++;
      }

      expect(count).toBeGreaterThan(0);
      // Every state of the fixtures but those whose Cluster has no Machine shows the shared sections of one.
      expect(machines > 0, state).toBe(
        [...view.tree.nodes.values()].some((node) => node.form === "object" && node.kind === "Machine"),
      );
      expect(pools, state).toBe(
        [...view.tree.nodes.values()].filter((node) => node.form === "object" && node.kind === "MachinePool").length,
      );
      expect(controlPlanes, state).toBe([...view.tree.nodes.values()].filter(isControlPlane).length);
      expect(classes, state).toBe(
        [...view.tree.nodes.values()].filter((node) => node.form === "object" && node.kind === "ClusterClass").length,
      );
      expect(deployments, state).toBe(
        [...view.tree.nodes.values()].filter((node) => node.form === "object" && node.kind === "MachineDeployment")
          .length,
      );
      expect(sets, state).toBe(
        [...view.tree.nodes.values()].filter((node) => node.form === "object" && node.kind === "MachineSet").length,
      );
      expect(checks, state).toBe(
        [...view.tree.nodes.values()].filter((node) => node.form === "object" && node.kind === "MachineHealthCheck")
          .length,
      );
      expect(Common.logger.error).not.toHaveBeenCalled();
    },
    30_000,
  );

  it("of the KamajiControlPlane of kamaji-healthy: its counters in replicas, and the version that it reports with its field and the label deprecated (SPEC-0028, P10, P11)", () => {
    const view = stateView("kamaji-healthy");
    const [plane] = ofKind<KubeObject>(fixtureSet("kamaji-healthy"), "KamajiControlPlane") as unknown as Writable[];

    rendered(detailsOf(view, "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy"), view);

    // With the button that scales it (SPEC-0018, P2).
    expect(valueOf("capi-control-plane-counter-desired")).toBe("1 replica Scale");
    expect(valueOf("capi-control-plane-counter-up-to-date")).toBe("1 replica");
    expect(valueOf("capi-control-plane-version-wanted")).toBe(plane.spec.version);
    expect(valueOf("capi-control-plane-version-reported")).toBe(`${plane.status.version} (status.version)deprecated`);
    expect(screen.queryByTestId("capi-node-section-facts")).toBeNull();
  });

  it("cover in those cases more than 200 nodes of objects, read or not, in the trees of the fixtures", () => {
    const nodes = Object.keys(TREE_CLUSTERS).flatMap((state) =>
      [...stateView(state).tree.nodes.values()].filter((node) => node.form === "object" || node.form === "reference"),
    );

    expect(nodes.length).toBeGreaterThan(200);
  });

  it("of the IPAddress of no-status, whose kind has no status: N/A in the row Activities, with why in its tooltip, as its cell Activity in the tree (SPEC-0003, P16)", () => {
    const view = stateView("no-status");
    const node = [...view.tree.nodes.values()].find((each) => each.form === "object" && each.kind === "IPAddress");

    if (node === undefined) throw new Error("No IPAddress in the tree of no-status");
    rendered(detailsOf(view, node.id));

    const row = rowNamed("Activities");

    expect(within(row).getByTestId("capi-details-no-activity").textContent).toBe("N/A");
    expect(within(row).getByTestId("capi-details-no-activity-tooltip").textContent).toBe("Its kind has no status.");
    expect(within(row).getByTestId("capi-details-no-activity").dataset.expandable).toBe("false");
    expect(rowNamed("Health").querySelector(".value")?.textContent).toBe("N/ANo health: its kind has no status");
  });

  it("draw Pool and Address of the node of an IPAddressClaim: the pool a link to the details of the host by its definition, with its group and no health, since the tree reads no pool, and its IPAddress a button that selects its node (SPEC-0015, P7; SPEC-0005, P5)", () => {
    const view = stateView("ip-addresses");
    const { openNode } = rendered(detailsOf(view, "ipam.cluster.x-k8s.io/IPAddressClaim/fulfilled"));
    const pool = screen.getByTestId("capi-node-section-pool");

    expect(valueOf("capi-node-pool")).toBe(
      "AddressPool ready" +
        "The link rests on the definition of its kind: the tree does not read the pool." +
        "ipam.test-environment.freelens.app",
    );
    expect(within(pool).getByRole("link").getAttribute("href")).toContain(encodeURIComponent("/addresspools/ready"));
    expect(screen.queryByTestId("capi-node-pool-health")).toBeNull();
    expect(screen.queryByTestId("capi-node-pool-ready")).toBeNull();
    expect(screen.getByTestId("capi-node-address-text").textContent).toBe("10.10.0.11/24");
    expect(valueOf("capi-node-address-gateway")).toBe("10.10.0.1");
    expect(screen.queryByTestId("capi-node-address-family")).toBeNull();
    // What the two sections say is no fact of the node a second time.
    expect(screen.queryByTestId("capi-node-section-facts")).toBeNull();

    const button = within(screen.getByTestId("capi-node-address-object")).getByRole("button");

    expect(button.textContent).toBe("fulfilled");
    expect(button.getAttribute("data-capi-opens")).toBe("node:ipam.cluster.x-k8s.io/IPAddress/fulfilled");
    fireEvent.click(button);
    expect(openNode.mock.calls).toEqual([["ipam.cluster.x-k8s.io/IPAddress/fulfilled"]]);
  });

  it("draw Pool and Address of the node of an IPAddress: its own address, with its gateway or why there is none, and its family, and no button to itself (SPEC-0015, P7)", () => {
    const view = stateView("ip-addresses");
    const { unmount } = rendered(detailsOf(view, "ipam.cluster.x-k8s.io/IPAddress/fulfilled-v6"));

    expect(valueOf("capi-node-pool")).toMatch(/^PrefixPool unreported/);
    expect(screen.getByTestId("capi-node-address-text").textContent).toBe("fd00:10:10::11/64");
    expect(valueOf("capi-node-address-gateway")).toBe("N/Anot set");
    expect(valueOf("capi-node-address-family")).toBe("IPv6");
    expect(screen.queryByTestId("capi-node-address-object")).toBeNull();
    unmount();

    // A claim with no address yet says it, and offers nothing to open.
    rendered(detailsOf(view, "ipam.cluster.x-k8s.io/IPAddressClaim/waiting"));
    expect(valueOf("capi-node-address-value")).toBe("No address yet");
    expect(screen.queryByTestId("capi-node-address-object")).toBeNull();
    expect(screen.queryByTestId("capi-node-address-copy")).toBeNull();
  });

  it("draw two owners of the same kind and name, of two groups, with no error of React", () => {
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);

    onTestFinished(() => written.mockRestore());

    const set = `${HEALTHY}-md-0-m9x7h-m5gtb`;
    const view = stateView("healthy", (objects) => {
      const machine = objects.find(({ kind, metadata }) => kind === "Machine" && metadata.name === WORKER);

      machine?.metadata.ownerReferences.push({
        apiVersion: "example.io/v1",
        kind: "MachineSet",
        name: set,
        uid: "another",
      });
    });

    rendered(detailsOf(view, MACHINE), view);

    expect(screen.getAllByTestId("capi-node-owner").map((owner) => owner.textContent)).toEqual([
      `MachineSet ${set}`,
      `MachineSet ${set}`,
    ]);
    expect(written.mock.calls).toEqual([]);
  });

  it("make the object above a node, an owner that the tree holds and the objects that a Machine names buttons that open their nodes, in the shared sections of the Machine (SPEC-0008, P1; SPEC-0005, P5)", () => {
    const view = stateView("healthy");
    const { openNode } = rendered(detailsOf(view, MACHINE), view);
    const machineSet = `cluster.x-k8s.io/MachineSet/${HEALTHY}-md-0-m9x7h-m5gtb`;

    expect(valueOf("capi-node-place")).toBe(`Machine of MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb, by its controller`);
    // Each button says the node that it opens (SPEC-0007, P10).
    expect(within(screen.getByTestId("capi-node-place")).getByRole("button").getAttribute("data-capi-opens")).toBe(
      `node:${machineSet}`,
    );
    fireEvent.click(within(screen.getByTestId("capi-node-place")).getByRole("button"));
    expect(openNode).toHaveBeenLastCalledWith(machineSet);

    const [owner] = screen.getAllByTestId("capi-node-owner");

    expect(owner.textContent).toBe(`MachineSet ${HEALTHY}-md-0-m9x7h-m5gtb`);
    fireEvent.click(within(owner).getByRole("button"));
    expect(openNode).toHaveBeenLastCalledWith(machineSet);

    expect(within(owner).getByRole("button").getAttribute("data-capi-opens")).toBe(`node:${machineSet}`);

    // The infrastructure machine and the bootstrap config of the Machine, in the sections that every view of a Machine
    // shares: in the tree the links keep the rules of the tree, a button that opens the node of each, never a link to
    // the details of the host (SPEC-0008, "Changes to the approved specs"; SPEC-0005, P5).
    const references = ["infrastructure", "bootstrap"].map((id) => screen.getByTestId(`capi-machine-${id}-reference`));
    const buttons = references.map((reference) => within(reference).getByRole("button"));

    expect(references.map((reference) => reference.textContent)).toEqual([
      `DevMachine ${WORKER}`,
      `KubeadmConfig ${WORKER}`,
    ]);
    expect(buttons.map((button) => button.getAttribute("data-capi-opens"))).toEqual([
      `node:infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`,
      `node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`,
    ]);
    expect(references.flatMap((reference) => [...reference.querySelectorAll("a")])).toEqual([]);
    fireEvent.click(buttons[0]);
    expect(openNode).toHaveBeenLastCalledWith(`infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`);
    fireEvent.click(buttons[1]);
    expect(openNode).toHaveBeenLastCalledWith(`bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`);
    expect(host.navigate).not.toHaveBeenCalled();
    // The place is that of the node: the shared sections bring no section Place of the Machine, and the facts of the
    // kind are gone, their content in the sections Node and Versions (SPEC-0005, P17).
    expect(screen.queryByTestId("capi-machine-section-place")).toBeNull();
    expect(screen.queryByTestId("capi-node-section-facts")).toBeNull();
    expect(screen.queryByTestId("capi-node-section-status")).toBeNull();
    expect(valueOf("capi-machine-version-wanted")).toBe("v1.37.0");
    // The name of the Node opens it in the workload cluster (SPEC-0023, P1).
    expect(within(screen.getByTestId("capi-machine-node-name")).getByTestId("capi-node-door").textContent).toBe(WORKER);
  });

  it("make the template of the infrastructure machines of a KubeadmControlPlane and the Cluster whose topology sets its replicas buttons that open their nodes, and the template that it was made from text (SPEC-0011, P5; SPEC-0005, P5)", () => {
    const view = stateView("healthy");
    const { openNode } = rendered(
      detailsOf(view, `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${HEALTHY}-d2lgq`),
      view,
    );
    const press = (testId: string) => fireEvent.click(within(screen.getByTestId(testId)).getByRole("button"));

    press("capi-control-plane-infrastructure-reference");
    expect(openNode).toHaveBeenLastCalledWith(`infrastructure.cluster.x-k8s.io/DevMachineTemplate/${HEALTHY}-rclml`);
    press("capi-control-plane-set-by");
    expect(openNode).toHaveBeenLastCalledWith(`cluster.x-k8s.io/Cluster/${HEALTHY}`);
    expect(within(screen.getByTestId("capi-control-plane-place-made-from")).queryByRole("button")).toBeNull();
    // Its row Desired ends with the button that scales it, which opens no node (SPEC-0018, P2).
    expect(
      within(screen.getByTestId("capi-control-plane-counter-desired")).getByTestId("capi-scale").dataset.capiOpens,
    ).toBeUndefined();
    expect(screen.queryByTestId("capi-control-plane-section-place")).toBeNull();
    expect(screen.queryByTestId("capi-node-section-facts")).toBeNull();
    expect(screen.queryByTestId("capi-node-section-status")).toBeNull();
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("show the node of a Machine, that of a MachineSet and that of a MachineHealthCheck with no context of the tree as any node, their status and their conditions, and a node of another kind as before, whatever the context", () => {
    const view = stateView("healthy");

    // Without the read of the tree, which the drawer of the tree gives, the node of a Machine keeps the sections of a
    // node.
    rendered(detailsOf(view, MACHINE));
    expect(screen.getByTestId("capi-node-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-section-node")).toBeNull();
    cleanup();

    // The node of a MachineSet too, whose shared sections take the same read (SPEC-0009, P7).
    rendered(detailsOf(view, `cluster.x-k8s.io/MachineSet/${HEALTHY}-md-0-m9x7h-m5gtb`));
    expect(screen.getByTestId("capi-node-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-set-place-revision")).toBeNull();
    cleanup();

    // And the node of a MachineHealthCheck (SPEC-0013, P6).
    rendered(detailsOf(view, `cluster.x-k8s.io/MachineHealthCheck/${HEALTHY}-md-0-m9x7h`));
    expect(screen.getByTestId("capi-node-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-health-check-section-targets")).toBeNull();
    cleanup();

    rendered(detailsOf(view, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`), view);
    expect(screen.getByTestId("capi-node-section-status")).toBeDefined();
    expect(screen.getByTestId("capi-node-section-facts")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-section-node")).toBeNull();
    expect(screen.queryByTestId("capi-details-section-status")).toBeNull();
  });

  // What the sections hold of one node, the results that they remember, never passes to the next node of its kind that the
  // same details show (SPEC-0009, P7).
  it.each([
    ["MachineDeployment", "capi-machine-deployment-section-replicas", "md-0-j8xwd", "md-1-q2lpv"],
    ["MachineSet", "capi-machine-set-section-replicas", "md-0-j8xwd-r5vcl", "md-1-q2lpv-n7dbj"],
    ["MachineHealthCheck", "capi-machine-health-check-section-targets", "md-0-j8xwd", "md-1-q2lpv"],
  ])(
    "make new sections for each %s that the same details show, one after the other",
    (kind, section, first, second) => {
      const view = stateView("topology-pending");
      const shared = { index: view.context, objects: view.objects.tree?.providers };
      const links: MessageLinks = { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode: vi.fn() };
      const shown = (name: string) => (
        <ObjectDetails
          details={detailsOf(view, `cluster.x-k8s.io/${kind}/${TREE_CLUSTERS["topology-pending"]}-${name}`)}
          links={links}
          openNode={vi.fn()}
          machineDeployment={shared}
          machineSet={shared}
          healthCheck={shared}
        />
      );
      const { rerender } = render(shown(first));
      const drawn = screen.getByTestId(section);

      rerender(shown(first));
      expect(screen.getByTestId(section)).toBe(drawn);
      rerender(shown(second));
      expect(screen.getByTestId(section)).not.toBe(drawn);
    },
  );

  it("link an object of a provider to the details of the host, whose click stops at the link", () => {
    const view = stateView("healthy");

    rendered(detailsOf(view, `infrastructure.cluster.x-k8s.io/DevMachine/${WORKER}`));

    const link = within(rowNamed("In Freelens")).getByRole("link");
    const outside = vi.fn();

    document.body.addEventListener("click", outside);
    onTestFinished(() => document.body.removeEventListener("click", outside));
    fireEvent.click(link);

    expect(link.textContent).toBe(`DevMachine ${WORKER}`);
    expect(link.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(`/apis/test/DevMachine/${HEALTHY}/${WORKER}`)}`,
    );
    expect(host.navigate).toHaveBeenCalledWith(link.getAttribute("href"));
    expect(outside).not.toHaveBeenCalled();
  });

  it("show the annotations of the kinds of P20 in a row of their own, without the one that kubectl apply writes, whose presence alone they say", () => {
    const applied = '{"apiVersion":"bootstrap.cluster.x-k8s.io/v1beta2","spec":{"files":[{"content":"secret"}]}}';
    const view = stateView("healthy", (objects) => {
      for (const object of objects) {
        if (object.metadata.name !== WORKER) continue;
        object.metadata.annotations = { ...object.metadata.annotations, [LAST_APPLIED]: applied, example: "shown" };
      }
    });

    rendered(detailsOf(view, `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`));

    const annotations = screen.getByTestId("capi-details-annotations");

    expect(annotations.textContent).toContain("example=shown");
    expect(screen.getByTestId("capi-details-annotation-held").textContent).toBe(
      `${LAST_APPLIED}: held, and not shown, since it copies the spec of the object as it was applied`,
    );
    expect(document.body.textContent).not.toContain("secret");
    // The metadata of the host leave out their annotations.
    for (const meta of screen.getAllByTestId("host-meta")) {
      expect((meta.dataset.fields ?? "").split(" ")).not.toContain("annotations");
    }
    cleanup();

    // A Machine is no kind of P20: the metadata of the host show its annotations, and the details have no row of
    // their own.
    rendered(detailsOf(view, MACHINE));
    expect(screen.queryByTestId("capi-details-annotations")).toBeNull();
    expect(
      screen.getAllByTestId("host-meta").some((meta) => (meta.dataset.fields ?? "").split(" ").includes("annotations")),
    ).toBe(true);
  });

  it.each(["KubeadmConfig", "KubeadmConfigTemplate"])(
    "say who wrote a %s, and not the managed fields, whose names can hold values of its kubeadm configuration (SPEC-0011, P4)",
    (kind) => {
      const view = stateView("healthy", (objects) => {
        for (const object of objects) {
          object.metadata.managedFields = [
            {
              manager: "kubectl",
              operation: "Apply",
              fieldsV1: { "f:spec": { 'k:{"name":"a","value":"marked-extra-argument"}': {} } },
            },
          ];
        }
      });
      const id = [...view.tree.nodes.keys()].find((each) => each.startsWith(`bootstrap.cluster.x-k8s.io/${kind}/`));

      rendered(detailsOf(view, id ?? `no ${kind}`));
      expect(document.documentElement.outerHTML).not.toContain("marked-extra-argument");
      expect(screen.getByTestId("capi-details-managed-fields").textContent).toBe(
        `Managed Fieldskubectl: Apply${MANAGED_FIELDS_NOT_SHOWN}`,
      );
      cleanup();

      // A Machine holds no kubeadm configuration: the host shows its managed fields.
      rendered(detailsOf(view, MACHINE));
      expect(screen.queryByTestId("capi-details-managed-fields")).toBeNull();
      expect(document.documentElement.outerHTML).toContain("marked-extra-argument");
    },
  );

  it("say the pause of a node, the phase with its remark, and why a node that cannot be read is not", () => {
    const paused = stateView("healthy", (objects) => {
      for (const object of objects) {
        if (object.kind === "Machine" && object.metadata.name === WORKER) {
          object.metadata.annotations = { ...object.metadata.annotations, "cluster.x-k8s.io/paused": "" };
        }
      }
    });

    // Of a Machine, in the Status that every view of a Machine shares, which holds what the status of its node held
    // (SPEC-0008, "The details", 2), and the phase with the instant at which it last changed.
    rendered(detailsOf(paused, MACHINE), paused);
    expect(screen.getByTestId("capi-details-pause").textContent).toBe(
      "Paused by its own annotation cluster.x-k8s.io/paused",
    );
    expect(valueOf("capi-details-phase")).toMatch(
      /^Running since \d{4}-.+The project tells no software to decide on the phase of a Machine\.$/,
    );
    cleanup();

    rendered(
      detailsOf(
        stateView("deleting"),
        "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-deleting-md-0-gq8t7",
      ),
    );
    expect(valueOf("capi-node-unread")).toBe("No such object is in the namespace of the Cluster.");
    expect(screen.queryByTestId("capi-node-section-metadata")).toBeNull();
  });

  it("show the error view in a section that throws, keep the other sections, and leave the tree", async () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation(() => {
      throw new TypeError("the metadata failed");
    });
    onTestFinished(() => {
      if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const healthy = stateView("healthy");

    rendered(detailsOf(healthy, MACHINE), healthy);

    const details = screen.getByTestId("capi-node-details");

    expect(within(details).getByText("TypeError: the metadata failed")).toBeDefined();
    expect(within(details).queryByTestId("capi-node-section-metadata")).toBeNull();
    expect(within(details).getByTestId("capi-node-section-place")).toBeDefined();
    expect(within(details).getByTestId("capi-details-section-status")).toBeDefined();
    expect(within(details).getByTestId("capi-machine-section-node")).toBeDefined();
    cleanup();

    // In the page, the tree stays.
    const value = (initial: string) => {
      const box = observable.box(initial);

      return { get: () => box.get(), set: (next: string) => runInAction(() => box.set(next)), clear: vi.fn() };
    };

    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, {
        items: objectsOfStates(["healthy"]).filter((object) => object.kind === api.kind),
        failures: [],
      });
    }
    render(
      <ClusterTreePage
        params={
          { cluster: value(`${HEALTHY}/${HEALTHY}`), details: value(MACHINE) } as unknown as Record<
            string,
            Extensions.Navigation.PageParam<string>
          >
        }
        extension={EXTENSION}
      />,
    );
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);

    expect(within(screen.getByTestId("capi-tree-details")).getByText("TypeError: the metadata failed")).toBeDefined();
    expect(within(screen.getByTestId("capi-tree")).getAllByRole("row").length).toBeGreaterThan(5);
  });

  it("draw a section that failed again once the object of its node has a new resourceVersion, and, for a node that is not read, once the tree says another thing of its read", () => {
    const links: MessageLinks = { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode: vi.fn() };
    const shown = (details: NodeDetails) => <ObjectDetails details={details} links={links} openNode={vi.fn()} />;
    // The details with a place that the section Place cannot read, so that this section alone fails.
    const failing = (details: NodeDetails): NodeDetails =>
      Object.defineProperty({ ...details }, "place", {
        get: () => {
          throw new TypeError("the place failed");
        },
      });
    const failed = () => screen.queryByText("TypeError: the place failed") !== null;
    const read = detailsOf(stateView("healthy"), MACHINE);
    const at = (resourceVersion: string): NodeDetails => {
      const node = read.node as ObjectNode;
      const object = { ...node.object, metadata: { ...(node.object.metadata as { name: string }), resourceVersion } };

      return { ...read, node: { ...node, object } };
    };
    const notRead = detailsOf(
      stateView("deleting"),
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-deleting-md-0-gq8t7",
    );

    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const { rerender } = render(shown(failing(at("1"))));

    expect(failed()).toBe(true);
    expect(screen.getByTestId("capi-node-section-status")).toBeDefined();
    rerender(shown(at("1")));
    expect(failed()).toBe(true);
    rerender(shown(at("2")));
    expect(failed()).toBe(false);
    expect(screen.getByTestId("capi-node-section-place")).toBeDefined();

    expect(notRead.node.form).toBe("reference");
    rerender(shown(failing(notRead)));
    expect(failed()).toBe(true);
    rerender(shown({ ...notRead }));
    expect(failed()).toBe(true);
    rerender(shown({ ...notRead, unread: { words: "Its kind could not be read.", messages: [] } }));
    expect(failed()).toBe(false);
    expect(screen.getByTestId("capi-node-section-place")).toBeDefined();
  });
});

// The nodes of `bootstrap-content`, whose configurations and whose messages hold a marked text at every place that takes
// one (SPEC-0014, "Safety", 3; P10 to P12).
describe("the nodes of the bootstrap kinds (SPEC-0014, P10 to P12)", () => {
  const CONTENT = "freelens-capi-bootstrap-content";
  const CONFIG = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${CONTENT}-md-0-x6v2r-q8wzt`;
  const TEMPLATE = "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/bootstrap-content-worker";
  const REST = "Failed to prepare spec.files: (the rest is not shown: it can quote a file)";
  const DATA = "capi-node-section-bootstrap-data";
  const CONFIGURATION = "capi-node-section-kubeadm-configuration";
  const sectionsShown = () =>
    [...screen.getByTestId("capi-node-details").children].map((section) => section.getAttribute("data-testid"));

  it("show Bootstrap data after the Status of a KubeadmConfig, its configuration before its conditions, and its events last", () => {
    rendered(detailsOf(stateView("bootstrap-content"), CONFIG));

    expect(sectionsShown()).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-node-section-status",
      DATA,
      CONFIGURATION,
      "capi-details-section-conditions",
      "capi-details-section-events",
    ]);
  });

  it("show the configuration of a KubeadmConfigTemplate after that it has no status and who names it, and no Bootstrap data", () => {
    rendered(detailsOf(stateView("bootstrap-content"), TEMPLATE));

    expect(sectionsShown()).toEqual([
      "capi-node-section-metadata",
      "capi-node-section-place",
      "capi-node-section-status",
      "capi-node-section-facts",
      CONFIGURATION,
      "capi-details-section-events",
    ]);
    expect(rowNamed("Status").querySelector(".value")?.textContent).toBe("Its kind has no status.");
    expect(rowNamed("Named by")).toBeDefined();
  });

  it.each([
    [CONFIG, REST],
    [`bootstrap.cluster.x-k8s.io/KubeadmConfig/${CONTENT}-mp-0`, REST],
    [`bootstrap.cluster.x-k8s.io/KubeadmConfig/${CONTENT}-control-plane-n4k7d`, "Enabled, 1 server"],
    [`bootstrap.cluster.x-k8s.io/KubeadmConfig/${CONTENT}-worker-1`, "Disabled, 1 server"],
    [TEMPLATE, "Additional configuration set, Strict: Yes"],
    [`cluster.x-k8s.io/Machine/${CONTENT}-md-0-x6v2r-q8wzt`, REST],
    [`cluster.x-k8s.io/MachineSet/${CONTENT}-md-0-x6v2r`, REST],
    [`cluster.x-k8s.io/MachinePool/${CONTENT}-mp-0`, "(not shown: it can quote a file)"],
  ])("hold no marked text in the page, tooltips included, and say %s", (id, words) => {
    const view = stateView("bootstrap-content");
    const node = view.tree.nodes.get(id);

    rendered(detailsOf(view, id), view);
    expect(JSON.stringify(node?.form === "object" ? node.object : undefined)).toContain("never-shown-");
    expect(document.body.textContent).toContain(words);
    expect(document.documentElement.outerHTML).not.toContain("never-shown-");
  });

  it("hold no marked text in any other node of that tree", () => {
    const view = stateView("bootstrap-content");
    let count = 0;

    for (const node of view.tree.nodes.values()) {
      if (node.form !== "object" && node.form !== "reference") continue;

      const { unmount } = rendered(detailsOf(view, node.id), view);

      expect(document.documentElement.outerHTML, node.id).not.toContain("never-shown-");
      unmount();
      count++;
    }
    expect(count).toBeGreaterThan(10);
  });

  // Each section reads what makes it throw inside its own boundary, so the other one stays, and is drawn again with a new
  // version of the object.
  it.each([
    [DATA, CONFIGURATION],
    [CONFIGURATION, DATA],
  ])(
    "keep the other sections when %s throws, and draw it again once the object has a new resourceVersion",
    (failing, other) => {
      const links: MessageLinks = { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode: vi.fn() };
      const shown = (details: NodeDetails) => <ObjectDetails details={details} links={links} openNode={vi.fn()} />;
      const read = detailsOf(stateView("bootstrap-content"), CONFIG);
      const at = (resourceVersion: string): NodeDetails => {
        const node = read.node as ObjectNode;
        const object = { ...node.object, metadata: { ...(node.object.metadata as { name: string }), resourceVersion } };

        return { ...read, node: { ...node, object } };
      };
      const throwing = <T extends object>(value: T, member: string): T =>
        Object.defineProperty({ ...value }, member, {
          get: () => {
            throw new TypeError("the section failed");
          },
        });
      const { bootstrapData, kubeadmConfiguration } = read;

      if (bootstrapData === undefined || kubeadmConfiguration === undefined)
        throw new Error("no sections to make throw");

      const broken =
        failing === DATA
          ? { ...at("1"), bootstrapData: throwing(bootstrapData, "created") }
          : { ...at("1"), kubeadmConfiguration: [throwing(kubeadmConfiguration[0], "label")] };

      vi.spyOn(console, "error").mockImplementation(() => undefined);

      const { rerender } = render(shown(broken));

      expect(screen.getByText("TypeError: the section failed")).toBeDefined();
      expect(screen.queryByTestId(failing)).toBeNull();
      for (const section of [other, "capi-node-section-status", "capi-details-section-conditions"]) {
        expect(screen.getByTestId(section)).toBeDefined();
      }
      rerender(shown(at("1")));
      expect(screen.queryByTestId(failing)).toBeNull();
      rerender(shown(at("2")));
      expect(screen.queryByText("TypeError: the section failed")).toBeNull();
      expect(screen.getByTestId(failing)).toBeDefined();
    },
  );
});

describe("the events of a node (SPEC-0017, P1)", () => {
  const settle = async () => {
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
  };
  const config = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`;
  const section = () => screen.queryByTestId("capi-details-section-events");

  it("of a KubeadmConfig as of any other node: found by its uid, the line of the newest Warning first and the section last", async () => {
    const details = detailsOf(stateView("healthy"), config);
    const { uid, namespace } = (details.node as ObjectNode).object.metadata as { uid: string; namespace: string };
    const about = (name: string, of: string) => ({
      apiVersion: "v1",
      kind: "Event",
      metadata: { name, namespace, uid: `uid-of-${name}` },
      involvedObject: { kind: "KubeadmConfig", name: WORKER, uid: of },
      type: "Warning",
      reason: "Refused",
      message: name,
    });

    host.cluster.set("/api/v1/events", {
      items: [about("of this one", uid), about("of a former one", "uid-of-the-former")],
      failures: [],
    });
    rendered(details);
    await settle();

    const root = screen.getByTestId("capi-node-details");

    expect(root.firstElementChild?.textContent).toBe("Newest warning: Refused");
    expect(root.lastElementChild).toBe(section());
    expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual(["of this one"]);
  });

  it("of a KubeadmConfig with none: that Cluster API writes none about its kind, and that another controller may", async () => {
    rendered(detailsOf(stateView("healthy"), config));
    await settle();

    expect(screen.getByTestId("capi-events-empty").textContent).toBe(
      "No events. Cluster API writes none about this kind; another controller may.",
    );
  });

  it("are not there, and not read, for a node that the tree could not read, whose Status says why", async () => {
    const details = detailsOf(
      stateView("deleting"),
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-deleting-md-0-gq8t7",
    );
    const built = host.builtStores.length;

    rendered(details);
    await settle();

    expect(valueOf("capi-node-unread")).toBe("No such object is in the namespace of the Cluster.");
    expect(section()).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });
});

// The details of the node of a Machine in the page of the tree, from the read of the tree on the stub of the host
// (SPEC-0008, P1; SPEC-0005, P17): the drawer of the tree gives the shared sections the index of that read and the
// kinds of a provider that it read.
describe("the row Marks of the node of a Machine (SPEC-0021, P7)", () => {
  const marked = (kind: string) => (objects: Writable[]) => {
    for (const object of objects.filter((each) => each.kind === kind)) {
      object.metadata.annotations = { "cluster.x-k8s.io/delete-machine": "", "cluster.x-k8s.io/skip-remediation": "" };
    }
  };

  it("ends the place of its node, with the words and the annotations of the other two places", () => {
    const view = stateView("healthy", marked("Machine"));

    rendered(detailsOf(view, MACHINE), view);

    const row = screen.getByTestId("capi-machine-place-marks");
    const lines = within(row).getAllByTestId("capi-machine-place-mark");

    expect(screen.getByTestId("capi-node-section-place").lastElementChild).toBe(row);
    expect(lines.map((line) => line.firstElementChild?.textContent)).toEqual([
      "Goes first at a scale down",
      "Left out by its health checks",
    ]);
    expect(lines.map((line) => line.querySelector("[hidden]")?.textContent)).toEqual([
      "cluster.x-k8s.io/delete-machine",
      "cluster.x-k8s.io/skip-remediation",
    ]);
  });

  it("is not there without a mark, nor on the node of another kind that has the annotations", () => {
    const plain = stateView("healthy");

    rendered(detailsOf(plain, MACHINE), plain);
    expect(screen.queryByTestId("capi-machine-place-marks")).toBeNull();
    cleanup();

    const sets = stateView("healthy", marked("MachineSet"));

    rendered(detailsOf(sets, `cluster.x-k8s.io/MachineSet/${HEALTHY}-md-0-m9x7h-m5gtb`), sets);
    expect(screen.getByTestId("capi-node-section-place")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-place-marks")).toBeNull();
  });
});

describe("the shared sections of a Machine in the page of the tree (SPEC-0008, P1)", () => {
  const CONTROL_PLANE_MACHINE = `${HEALTHY}-d2lgq-zqlcx`;

  it("show a control plane Machine of the tree with its Status, its Certificates against the KubeadmControlPlane that the tree read, and its objects as buttons that select their nodes", async () => {
    const value = (initial: string) => {
      const box = observable.box(initial);

      return { get: () => box.get(), set: (next: string) => runInAction(() => box.set(next)), clear: vi.fn() };
    };
    const details = value(`cluster.x-k8s.io/Machine/${CONTROL_PLANE_MACHINE}`);

    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS]);
    for (const api of Object.values(TREE_APIS)) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
      host.cluster.set(api.apiBase, {
        items: objectsOfStates(["healthy"]).filter((object) => object.kind === api.kind),
        failures: [],
      });
    }
    render(
      <ClusterTreePage
        params={
          { cluster: value(`${HEALTHY}/${HEALTHY}`), details } as unknown as Record<
            string,
            Extensions.Navigation.PageParam<string>
          >
        }
        extension={EXTENSION}
      />,
    );
    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);

    const drawer = within(screen.getByTestId("capi-tree-details"));

    // The place of the node, then the sections of the Machine, with no section Place of the Machine and no facts.
    expect(drawer.getByTestId("capi-node-section-place")).toBeDefined();
    expect(drawer.getByTestId("capi-details-section-status")).toBeDefined();
    expect(drawer.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(drawer.queryByTestId("capi-machine-section-place")).toBeNull();
    expect(drawer.queryByTestId("capi-node-section-facts")).toBeNull();
    expect(drawer.queryByTestId("capi-node-section-status")).toBeNull();
    // The Certificates read the control plane of the tree: found, with no threshold set, and never "not read".
    expect(drawer.getByTestId("capi-machine-section-certificates")).toBeDefined();
    expect(drawer.getByTestId("capi-machine-certificates-why-tooltip").textContent).toBe(
      "Its control plane sets no threshold: nothing rolls the Machine for its certificates.",
    );
    expect(drawer.getAllByTestId("capi-machine-gate").length).toBeGreaterThan(0);

    // The infrastructure machine opens its node, in the same drawer, with no navigation away (SPEC-0005, P5).
    const infrastructure = within(drawer.getByTestId("capi-machine-infrastructure-reference")).getByRole("button");

    expect(infrastructure.getAttribute("data-capi-opens")).toBe(
      `node:infrastructure.cluster.x-k8s.io/DevMachine/${CONTROL_PLANE_MACHINE}`,
    );
    fireEvent.click(infrastructure);
    expect(details.get()).toBe(`infrastructure.cluster.x-k8s.io/DevMachine/${CONTROL_PLANE_MACHINE}`);
    expect(host.navigate).not.toHaveBeenCalled();
  });
});

// The cases of SPEC-0028, "Tests", "Unit" (P13, P17): the row Tenant in the details of the node of a KamajiControlPlane,
// as the drawer of a node renders it, and in the page of the tree, from its own reads on the stub of the host.
describe("the row Tenant in the details of the node of a KamajiControlPlane (SPEC-0028, P13, P17)", () => {
  const NAME = "freelens-capi-kamaji-healthy";
  const NODE = `controlplane.cluster.x-k8s.io/KamajiControlPlane/${NAME}`;
  const SELF_LINK = `/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAME}/tenantcontrolplanes/${NAME}`;
  // The selfLink of the tenant as the host writes it, which the files of a set do not hold.
  const withSelfLink = (objects: Writable[]) => {
    for (const object of objects) if (object.kind === "TenantControlPlane") object.metadata.selfLink = SELF_LINK;
  };

  it("the tenant found: a link to the details of the host at v1alpha1, whose click stops at the link", () => {
    const view = stateView("kamaji-healthy", withSelfLink, { gate: "served" });

    rendered(detailsOf(view, NODE), view);

    const row = rowNamed("Tenant");
    const link = within(row).getByRole("link");
    const outside = vi.fn();

    expect(row.textContent).toBe(`TenantTenantControlPlane ${NAME}`);
    expect(link.getAttribute("href")).toBe(`?kube-details=${encodeURIComponent(SELF_LINK)}`);
    document.body.addEventListener("click", outside);
    onTestFinished(() => document.body.removeEventListener("click", outside));
    fireEvent.click(link);
    expect(host.navigate).toHaveBeenCalledWith(`?kube-details=${encodeURIComponent(SELF_LINK)}`);
    expect(outside).not.toHaveBeenCalled();
  });

  it("the Kamaji extension not enabled: text, the name of its package in the text", () => {
    const view = stateView("kamaji-healthy", withSelfLink, { gate: "not-enabled" });

    rendered(detailsOf(view, NODE), view);

    const row = rowNamed("Tenant");

    expect(row.textContent).toBe(
      "TenantIts tenant shows in the Kamaji extension, @freelensapp/kamaji-extension, which is not enabled here. The Extensions page of Freelens installs and enables it.",
    );
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("the kind refused: Not read, with the permission and the answer of the cluster, and no link", () => {
    const refused = { refused: true, message: "tenantcontrolplanes.kamaji.clastix.io is forbidden" };

    const view = stateView("kamaji-healthy", withSelfLink, { gate: "served", failures: [refused] });

    rendered(detailsOf(view, NODE), view);

    const row = rowNamed("Tenant");

    expect(row.textContent).toBe(
      "TenantNot read. Its kind could not be read in the namespace of the control plane: reading it takes get, list and watch on tenantcontrolplanes of kamaji.clastix.io in that namespace.tenantcontrolplanes.kamaji.clastix.io is forbidden",
    );
    expect(within(row).queryByRole("link")).toBeNull();
  });

  // The page of the tree of kamaji-healthy, on the stub of the host, its details open on the node of the
  // KamajiControlPlane; its TenantControlPlane given the selfLink that the host writes.
  const settle = async () => {
    for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
  };
  const tenant = () =>
    [...screen.getByTestId("capi-tree-details").querySelectorAll<HTMLElement>("[data-drawer-item]")].find(
      (item) => item.querySelector("[data-drawer-item-name]")?.textContent === "Tenant",
    );
  const openTreePage = async () => {
    const value = (initial: string) => {
      const box = observable.box(initial);

      return { get: () => box.get(), set: (next: string) => runInAction(() => box.set(next)), clear: vi.fn() };
    };
    const objects = hostObjects(
      (structuredClone(fixtureSet("kamaji-healthy")) as unknown as Writable[]).map((object) => {
        if (object.kind === "TenantControlPlane") object.metadata.selfLink = SELF_LINK;
        return object as unknown as KubeObject;
      }),
    );

    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, ...DEV_DEFINITIONS, KAMAJI_CONTROL_PLANES, TENANT_CONTROL_PLANES]);
    for (const api of [...Object.values(TREE_APIS), TENANT_API]) host.registerApi(api);
    for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS), TENANT_API]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    render(
      <ClusterTreePage
        params={
          { cluster: value(`${NAME}/${NAME}`), details: value(NODE) } as unknown as Record<
            string,
            Extensions.Navigation.PageParam<string>
          >
        }
        extension={EXTENSION}
      />,
    );
    await settle();
  };

  it("in the page of the tree: text while the Kamaji extension is not enabled, the link once it is, text again once disabled, with no reload", async () => {
    await openTreePage();

    const drawer = () => within(screen.getByTestId("capi-tree-details"));
    const ofKamaji = () =>
      (host.builtStores as { api: { apiBase: string } }[]).filter((store) =>
        store.api.apiBase.includes("kamaji.clastix.io"),
      );
    const built = ofKamaji().length;

    expect(drawer().getByTestId("capi-details-tenant-not-enabled")).toBeDefined();
    expect(tenant()?.textContent).toContain("@freelensapp/kamaji-extension, which is not enabled here");
    expect(ofKamaji().length).toBe(built);

    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(
      within(tenant() as HTMLElement)
        .getByRole("link")
        .getAttribute("href"),
    ).toBe(`?kube-details=${encodeURIComponent(SELF_LINK)}`);
    expect(ofKamaji().length).toBe(built + 1);
    // The tree holds no row of the tenant, and no notice of its kind.
    expect(screen.getByTestId("capi-tree").textContent).not.toContain("TenantControlPlane");

    act(() => host.disableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(tenant()?.textContent).toContain("@freelensapp/kamaji-extension, which is not enabled here");
    expect(within(tenant() as HTMLElement).queryByRole("link")).toBeNull();
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("in the page of the tree: the row follows its tenant in the store of the tree, text once the tenant leaves the store and the link once it is back, with no other store changing", async () => {
    await openTreePage();
    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(within(tenant() as HTMLElement).getByRole("link").textContent).toBe(NAME);

    // The one store of the TenantControlPlanes that the page built, as a watch changes it.
    const store = (host.builtStores as { api: { apiBase: string }; items: IObservableArray<unknown> }[])
      .filter((each) => each.api.apiBase === TENANT_API.apiBase)
      .at(-1);
    const held = [...(store?.items ?? [])];

    expect(held).toHaveLength(1);
    act(() => runInAction(() => store?.items.replace([])));
    await settle();
    expect(tenant()?.textContent).toBe(
      `TenantTenantControlPlane ${NAME}. No TenantControlPlane of this control plane is in its namespace, which was read.`,
    );
    expect(within(tenant() as HTMLElement).queryByRole("link")).toBeNull();

    act(() => runInAction(() => store?.items.replace(held)));
    await settle();
    expect(within(tenant() as HTMLElement).getByRole("link").textContent).toBe(NAME);
    expect(Common.logger.error).not.toHaveBeenCalled();
  });
});
