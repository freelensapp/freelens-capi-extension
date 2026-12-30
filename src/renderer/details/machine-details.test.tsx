// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { EXPECTED_MACHINES, MACHINE_STATES } from "../../../integration/__tests__/machine-expectations";
import { TREE_CLUSTERS } from "../../../integration/__tests__/tree-expectations";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects } from "../../../test/view-sources";
import { UNREAD_WORDS } from "../../common/views/cluster-details";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { indexContext, StatusMemo } from "../../common/views/context";
import { machineDetailsOf } from "../../common/views/machine-details";
import { nodeDetailsOf } from "../../common/views/node-details";
import { ownersOf } from "../../common/views/objects";
import { reduceReads } from "../../common/views/read-state";
import { MACHINE_DETAIL_WORDS } from "../../common/views/words";
import { publishPageSource } from "../reads/cluster-source";
import { clustersKind, machinesKind } from "../reads/page-stores";
import styles from "./cluster-details.module.scss";
import { MachinePanel, MachineSections, MachineView, SourcedMachineView } from "./machine-details";
import { NODE_DOOR } from "./node-door";
import { ObjectDetails } from "./object-details";
import { ReferenceSectionView } from "./reference-sections";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ClusterObject, KubeObjectData, MachineObject } from "../../common/status/index";
import type { ClusterTree, NodeStatus } from "../../common/views/cluster-tree";
import type { ContextIndex, ContextObjects, KindObjects, MachineRow } from "../../common/views/context";
import type {
  CertificatesSection,
  DeletionSection,
  MachineDetails,
  StageView,
} from "../../common/views/machine-details";
import type { NodeDetails } from "../../common/views/node-details";
import type { ReadsState } from "../../common/views/read-state";
import type { ReferenceSection } from "../../common/views/reference-sections";
import type { Machine } from "../api/machine/machine-v1beta2";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { MachineLinks, MachineSource } from "./machine-details";

// The cases of SPEC-0008, "Tests", "Unit", `machine-details.test.tsx`: the sections of the details of a Machine from
// the fixtures, each left out when empty and inside its error boundary; the "More" of the Node section and the copy of
// the provider ID; the time left of the certificates and the stages of a deletion as the component words them, from the
// fixture set of P9, `machine-states`, which holds the certificates within the threshold and expired and a drain in
// progress, and from made-up sections for the shapes that no fixture holds; the sections of the five Machines of that
// set; the shared sections of P1 equal between the page, the panel and the tree for the same Machine, the draining one
// of the set among them, and the targets of their links different; and the states of a view of one Machine. What the
// sections hold is the case of `machine-details.test.ts`; these cases render it. And the cases of SPEC-0009, P11, of
// SPEC-0010, P14, and of SPEC-0011, P11: the owner of a Machine that is a MachineSet, a MachinePool or a control plane,
// and a MachineSet or a control plane that a message of its Machine names, open the details of that object on the page
// of its kind, but in the tree. And those of SPEC-0017 for these details (P1, P6, P7): the section Events last, where
// the details have it; its cases are in `events-section.test.tsx`. And those of SPEC-0013, P12: the row of the health
// checks that watch a Machine, whose names open their details on the page of the health checks, and that of the drain
// rules that apply to it, whose names open theirs on the page of the drain rules.

// The function of the details of a Machine, as its view imports it, which a case makes give what throws.
vi.mock("../../common/views/machine-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-details")>();

  return { ...actual, machineDetailsOf: vi.fn(actual.machineDetailsOf) };
});

const HEALTHY = "freelens-capi-healthy";
const WORKER = `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const CONTROL_PLANE = `${HEALTHY}-d2lgq-zqlcx`;
const MACHINE_SET = `${HEALTHY}-md-0-m9x7h-m5gtb`;
const machineId = (name: string) => `cluster.x-k8s.io/Machine/${name}`;
const DAY = 86_400_000;
const EVENTS_SECTION = "capi-details-section-events";

// The set of P9, its five Machines, and what the session of the Machines expects of each.
const P9 = MACHINE_STATES.state;
const { certificatesSoon, certificatesExpired, outdated, nodeGone, draining } = MACHINE_STATES.machines;

function expectedOf(name: string) {
  const machine = EXPECTED_MACHINES[P9].find((each) => each.name === name);

  if (machine === undefined) throw new Error(`No expectation of ${name}`);
  return machine;
}

interface View {
  readonly tree: ClusterTree;
  readonly statuses: ReadonlyMap<string, NodeStatus>;
  readonly memo: StatusMemo;
  readonly clusters: KindObjects<ClusterObject>;
  readonly objects: ContextObjects;
  readonly context: ContextIndex;
}

// The tree of the Cluster of a state, from its objects as the stores of the host hold them, with the change of the
// case.
function stateView(state: string, change: (objects: KubeObject[]) => void = () => undefined): View {
  const objects = structuredClone(fixtureSet(state)) as KubeObject[];
  const name = TREE_CLUSTERS[state];

  change(objects);

  const held = hostObjects(objects) as unknown as KubeObjectData[];
  const source = treeSourceOf(held, { cluster: { namespace: name, name } });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, name, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${name}`);

  const memo = new StatusMemo();

  return {
    tree: outcome.tree,
    statuses: evaluateTree(outcome.tree, index, CAPTURE, memo),
    memo,
    clusters: source.clusters,
    objects: source.objects,
    context: index.context,
  };
}

function nodeDetails(view: View, name: string): NodeDetails {
  const id = machineId(name);
  const node = view.tree.nodes.get(id);
  const status = view.statuses.get(id);

  if (node?.form !== "object" || status === undefined) throw new Error(`No Machine ${name}`);
  return nodeDetailsOf(view.tree, node, {
    status,
    conditions: view.memo.conditions(node.object, status.context, status.key),
    context: view.objects,
  });
}

// The name of the first Machine of the tree of a view that a case asks for.
function machineWhere(view: View, wanted: (machine: KubeObjectData) => boolean): string {
  for (const node of view.tree.nodes.values()) {
    if (node.form === "object" && node.kind === "Machine" && wanted(node.object)) return node.name;
  }
  throw new Error("No such Machine in the tree");
}

// A Machine of a state, with its row and the shared sections as the tree computes them.
function machineOf(view: View, name: string): { row: MachineRow; details: MachineDetails } {
  const row = nodeDetails(view, name).machine?.row;

  if (row === undefined) throw new Error(`No row of ${name}`);
  return { row, details: machineDetailsOf(view.context, row, CAPTURE, view.objects.tree?.providers) };
}

// The descriptors of the kinds of a page, which a view of one object takes without their stores.
const NO_STORE = undefined as never;

// The reads of a page of Machines over the objects of a view: the Clusters given to the context, as the page of the
// Machines gives them, and the kinds of P8 by `group/kind`, with the KubeadmConfigs among them, which the page no longer
// reads (decided by the maintainer on 2026-12-08), so that a case shows that a view given them links none to the
// details of the host.
function sourceOf(view: View, reads: ReadsState = view.objects.reads): MachineSource {
  const objects: ContextObjects = { ...view.objects, reads, clusters: view.clusters };
  const index = indexContext(objects);
  const configs = view.objects.tree?.kubeadmConfigs;
  const providers = new Map(view.objects.tree?.providers ?? []);

  if (configs !== undefined) {
    providers.set("bootstrap.cluster.x-k8s.io/KubeadmConfig", {
      ...configs,
      resolution: resolved("bootstrap.cluster.x-k8s.io/KubeadmConfig", "bootstrap-kubeadm"),
    });
  }
  return {
    reads,
    definitions: undefined as unknown as MachineSource["definitions"],
    clusters: () => view.clusters,
    objects: () => objects,
    index: () => index,
    kinds: () => [
      { ...machinesKind(NO_STORE), key: objects.machines.key ?? "" },
      { ...clustersKind(NO_STORE, "clusters"), key: view.clusters.key ?? "" },
    ],
    machines: () => objects.machines,
    providerObjects: () => providers,
  };
}

const NO_MESSAGE_LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

function linksOf() {
  return {
    openCluster: vi.fn<MachineLinks["openCluster"]>(),
    owner: vi.fn<MachineLinks["owner"]>((owner) => ({ open: () => undefined, opens: `node:${owner.node}` })),
    openNode: vi.fn<MachineLinks["openNode"]>(),
    messages: NO_MESSAGE_LINKS,
    opensCluster: (namespace, name) => `cluster:${namespace}/${name}`,
  } satisfies MachineLinks;
}

// The shared sections rendered alone, with the section Place, as the page and the panel show them.
function sections(row: MachineRow, details: MachineDetails, links: MachineLinks = linksOf()) {
  return render(
    <div data-testid="the-sections">
      <MachineSections
        details={details}
        row={row}
        links={links}
        place={true}
        providers={{ lines: [], readOnce: undefined }}
      />
    </div>,
  );
}

function sectionIds(root: HTMLElement = screen.getByTestId("the-sections")): (string | null)[] {
  return [...root.querySelectorAll("[data-testid*='-section-']")].map((section) => section.getAttribute("data-testid"));
}

// The value of a row of the details, after its name.
function valueOf(testId: string, root: HTMLElement = document.body): string {
  return within(root).getByTestId(testId).querySelector(".value")?.textContent ?? "";
}

// The name of the Node, a button (SPEC-0023, P1), whose row holds the words of its tooltip too.
function nodeButton(): HTMLElement {
  return within(screen.getByTestId("capi-machine-node-name")).getByTestId(NODE_DOOR);
}

// The words of the shared sections, each section by its id, for the equality of P1.
function wordsOf(root: HTMLElement, leftOut: readonly string[] = []): Record<string, string> {
  return Object.fromEntries(
    [...root.querySelectorAll<HTMLElement>("[data-testid*='-section-']")]
      .filter((section) => !leftOut.includes(section.dataset.testid ?? ""))
      .map((section) => [section.dataset.testid ?? "", section.textContent ?? ""]),
  );
}

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the sections of the details of a Machine (SPEC-0008, The details, P1)", () => {
  it("show a worker that runs: Status, Place, Node, Versions, Bootstrap, Infrastructure and Conditions, and leave out Certificates, Deletion, the gates and the taints, which have nothing to show", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, WORKER);

    sections(row, details);

    expect(sectionIds()).toEqual([
      "capi-details-section-status",
      "capi-machine-section-place",
      "capi-machine-section-node",
      "capi-machine-section-versions",
      "capi-machine-section-bootstrap",
      "capi-machine-section-infrastructure",
      "capi-details-section-conditions",
    ]);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(valueOf("capi-details-rests-on")).toBe("Ready: True");
    expect(valueOf("capi-machine-place-cluster")).toBe(HEALTHY);
    expect(valueOf("capi-machine-place-owner")).toBe(`MachineSet ${MACHINE_SET}`);
    expect(valueOf("capi-machine-place-role")).toBe("Worker");
    expect(screen.queryByTestId("capi-machine-place-control-plane-name")).toBeNull();
    expect(nodeButton().textContent).toBe(WORKER);
    expect(valueOf("capi-machine-version-wanted")).toBe("v1.37.0");
    expect(valueOf("capi-machine-version-reported")).toBe("v1.37.0");
    expect(screen.queryByTestId("capi-machine-version-mark")).toBeNull();
    expect(valueOf("capi-machine-bootstrap-flag")).toBe("Yes");
    expect(valueOf("capi-machine-infrastructure-flag")).toBe("Yes");
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("show a control plane Machine with its Certificates, the label of the name of its control plane with the words on the hash, and its readiness gates, those of its KubeadmControlPlane named as its, each in the weight of its condition", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, CONTROL_PLANE);

    sections(row, details);

    expect(sectionIds()).toEqual([
      "capi-details-section-status",
      "capi-machine-section-place",
      "capi-machine-section-node",
      "capi-machine-section-versions",
      "capi-machine-section-certificates",
      "capi-machine-section-bootstrap",
      "capi-machine-section-infrastructure",
      "capi-machine-section-gates",
      "capi-details-section-conditions",
    ]);
    expect(valueOf("capi-machine-place-role")).toBe("Control plane");
    expect(valueOf("capi-machine-place-control-plane-name")).toBe(
      `cluster.x-k8s.io/control-plane-name=${details.place.controlPlaneName}${MACHINE_DETAIL_WORDS.controlPlaneNameNote}`,
    );

    const gates = screen.getAllByTestId("capi-machine-gate");

    expect(gates.map((gate) => gate.querySelector("[data-drawer-item-name]")?.textContent)).toEqual(
      details.readinessGates.map((gate) => gate.type),
    );
    expect(details.readinessGates.length).toBeGreaterThan(0);
    for (const [place, gate] of details.readinessGates.entries()) {
      const weight = within(gates[place]).getByTestId("capi-machine-gate-weight");

      expect(weight.dataset.word, gate.type).toBe(gate.condition?.weight);
      expect(gates[place].textContent, gate.type).toContain(`, polarity ${gate.polarity}`);
      expect(gates[place].textContent?.endsWith(", of its KubeadmControlPlane"), gate.type).toBe(gate.ofKubeadm);
    }
    expect(details.readinessGates.some((gate) => gate.ofKubeadm)).toBe(true);
    // The fixture holds a date far from the time of the capture, and its control plane sets no threshold: no tone.
    expect(screen.getByTestId("capi-machine-certificates-left").dataset.tone).toBeUndefined();
    expect(screen.queryByTestId("capi-machine-certificates-threshold")).toBeNull();
  });

  it("show the Deletion of a deleting Machine, its Status with no health, and leave the Place out where the caller shows its own", () => {
    const view = stateView("deleting");
    const { row, details } = machineOf(
      view,
      machineWhere(view, (machine) => machine.metadata?.deletionTimestamp !== undefined),
    );

    render(
      <div data-testid="the-sections">
        <MachineSections
          details={details}
          row={row}
          links={linksOf()}
          place={false}
          providers={{ lines: [], readOnce: undefined }}
        />
      </div>,
    );

    expect(sectionIds()).toContain("capi-machine-section-deletion");
    expect(sectionIds()).not.toContain("capi-machine-section-place");
    expect(screen.getByTestId("capi-details-health").textContent).toBe("N/A");
    expect(screen.getByTestId("capi-details-summary").textContent).toContain("Ready: False");
    // The seven stages in the order of the controller, each with its state as a word, the reason of Deleting beside
    // the label of the stage that it names.
    expect(
      screen
        .getAllByTestId("capi-machine-stage")
        .map((stage) => stage.querySelector("[data-drawer-item-name]")?.textContent),
    ).toEqual(["Pre-drain hooks", "Drain", "Volumes", "Pre-terminate hooks", "Infrastructure", "Bootstrap", "Node"]);
    expect(screen.getAllByTestId("capi-machine-stage-state").map((state) => state.dataset.state)).toEqual(
      details.deletion?.stages.map((stage) => stage.state),
    );
    expect(
      screen.getAllByTestId("capi-machine-stage-state").find((state) => state.dataset.stage === "pre-terminate")
        ?.textContent,
    ).toBe("WaitingForPreTerminateHook, in progress");
  });

  it("keep every other section when one throws as it renders, the error view in its place alone, and draw it again once the Machine has a new resourceVersion", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, CONTROL_PLANE);
    const versions = Object.defineProperty({ ...details.versions }, "wanted", {
      get: () => {
        throw new TypeError("the versions failed");
      },
    });
    // The same Machine in another object, at a version.
    const at = (resourceVersion: string) => ({
      ...details.machine,
      metadata: { ...details.machine.metadata, resourceVersion },
    });
    const sectionsAt = (shown: MachineDetails) => (
      <div data-testid="the-sections">
        <MachineSections
          details={shown}
          row={row}
          links={linksOf()}
          place={true}
          providers={{ lines: [], readOnce: undefined }}
        />
      </div>
    );

    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const { rerender } = render(sectionsAt({ ...details, machine: at("1"), versions }));

    expect(screen.getByText("TypeError: the versions failed")).toBeDefined();
    expect(sectionIds()).toEqual([
      "capi-details-section-status",
      "capi-machine-section-place",
      "capi-machine-section-node",
      "capi-machine-section-certificates",
      "capi-machine-section-bootstrap",
      "capi-machine-section-infrastructure",
      "capi-machine-section-gates",
      "capi-details-section-conditions",
    ]);
    // What made the section fail is gone: the error stays at the same version of the Machine, and not at a new one.
    rerender(sectionsAt({ ...details, machine: at("1") }));
    expect(screen.getByText("TypeError: the versions failed")).toBeDefined();
    rerender(sectionsAt({ ...details, machine: at("2") }));
    expect(screen.queryByText("TypeError: the versions failed")).toBeNull();
    expect(sectionIds()).toContain("capi-machine-section-versions");
  });

  it("say in the Place a Cluster that the view did not read as text, Not read with why, and one that its namespace does not hold with why alone, an owner not read with the answer of the cluster, and one still loading with the spinner", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, WORKER);
    const place = (read: "held" | "not-found") => ({
      row: { ...row, cluster: read },
      details: {
        ...details,
        place: {
          ...details.place,
          cluster: {
            ...details.place.cluster,
            read,
            ...(read === "held"
              ? {
                  messages: ["clusters.cluster.x-k8s.io is forbidden"],
                  permission: "get, list and watch on clusters of cluster.x-k8s.io",
                }
              : {}),
          },
          owner:
            read === "held"
              ? ({
                  state: "unread",
                  kind: "MachineSet",
                  name: MACHINE_SET,
                  why: "Not read. Its kind could not be read in the namespace of the Cluster.",
                  messages: ["machinesets.cluster.x-k8s.io is forbidden"],
                  permission: "get, list and watch on machinesets of cluster.x-k8s.io",
                } as const)
              : ({ state: "pending", kind: "MachineSet", name: MACHINE_SET } as const),
        },
      },
    });
    const held = place("held");

    sections(held.row, held.details);
    expect(within(screen.getByTestId("capi-machine-place-cluster")).queryByRole("button")).toBeNull();
    // Each says what it could not read with the message of the answer and, after a refusal, the permission ("The
    // states that are not the happy one").
    expect(valueOf("capi-machine-place-cluster")).toBe(
      `${HEALTHY}Not read. The Clusters of this namespace could not be read, and are held back until a load of them ends well.` +
        "clusters.cluster.x-k8s.io is forbidden" +
        "Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(valueOf("capi-machine-place-owner")).toBe(
      `MachineSet ${MACHINE_SET}Not read. Its kind could not be read in the namespace of the Cluster.machinesets.cluster.x-k8s.io is forbidden` +
        "Reading it takes get, list and watch on machinesets of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(within(screen.getByTestId("capi-machine-place-owner")).queryByRole("button")).toBeNull();
    cleanup();

    const missing = place("not-found");

    sections(missing.row, missing.details);
    expect(valueOf("capi-machine-place-cluster")).toBe(
      `${HEALTHY}No Cluster named ${HEALTHY} in the namespace ${HEALTHY}, which was read.`,
    );
    expect(screen.queryByTestId("capi-machine-permission")).toBeNull();
    expect(within(screen.getByTestId("capi-machine-place-owner")).getByTestId("capi-details-spinner")).toBeDefined();
    expect(valueOf("capi-machine-place-owner")).toBe(`MachineSet ${MACHINE_SET} `);
  });

  it("say of an infrastructure machine whose kind the user may not list why it is text, with the answer of the cluster and the permission", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, WORKER);

    sections(row, {
      ...details,
      infrastructure: {
        flag: {
          label: MACHINE_DETAIL_WORDS.provisioned,
          answer: { answer: "Yes", since: undefined },
          tooltip: undefined,
        },
        reference: {
          form: "object",
          kind: "DevMachine",
          name: WORKER,
          group: "infrastructure.cluster.x-k8s.io",
          selfLink: undefined,
          read: {
            state: "unread",
            reason: "kind-not-read",
            failures: [{ refused: true, message: "devmachines.infrastructure.cluster.x-k8s.io is forbidden" }],
          },
          permission: "get, list and watch on devmachines of infrastructure.cluster.x-k8s.io",
        },
      },
    });

    const section = within(screen.getByTestId("capi-machine-section-infrastructure"));

    expect(section.queryByRole("link")).toBeNull();
    expect(section.getByTestId("capi-machine-infrastructure-reference-unread").textContent).toBe(
      `Not read. ${UNREAD_WORDS["kind-not-read"]}`,
    );
    expect(section.getByText("devmachines.infrastructure.cluster.x-k8s.io is forbidden")).toBeDefined();
    expect(section.getByTestId("capi-machine-permission").textContent).toBe(
      "Reading it takes get, list and watch on devmachines of infrastructure.cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  // The section Bootstrap or Infrastructure is one component for every kind that names such an object (SPEC-0010, "The
  // details", 8 and 9): what differs is the test ids, the words of an object with no status, and the rows that the
  // caller adds.
  it("draw the section of a reference for another kind with the test ids and the words of that kind, the rows of the caller after the reference, and what the section says in the place of a reference that the object does not have", () => {
    const of = { testIds: "capi-machine-pool", noStatus: "This MachinePool has no status yet." };
    const flag = {
      label: MACHINE_DETAIL_WORDS.provisioned,
      answer: { answer: "Unknown", reason: undefined, written: false },
      tooltip: undefined,
    } as const;
    const reference = {
      form: "object",
      kind: "DevMachinePool",
      name: "mp-0",
      group: "infrastructure.cluster.x-k8s.io",
      selfLink: undefined,
      read: { state: "unread", reason: "kind-not-read", failures: [{ refused: true, message: "forbidden" }] },
      permission: "get, list and watch on devmachinepools of infrastructure.cluster.x-k8s.io",
    } as const;
    const sectionOf = (named: ReferenceSection["reference"], noReference?: string) => (
      <ReferenceSectionView
        title="Infrastructure"
        id="infrastructure"
        section={{ reference: named, noReference, flag }}
        node={undefined}
        links={{ openNode: () => undefined }}
        of={of}
        after={<p data-testid="after">a row of the caller</p>}
      />
    );
    const { rerender } = render(sectionOf(reference));
    const section = screen.getByTestId("capi-machine-pool-section-infrastructure");
    const word = screen.getByTestId("capi-machine-pool-infrastructure-flag");

    expect(screen.getByTestId("capi-machine-pool-infrastructure-reference").textContent).toBe("DevMachinePool mp-0");
    expect(screen.getByTestId("capi-machine-pool-infrastructure-reference-unread").textContent).toBe(
      `Not read. ${UNREAD_WORDS["kind-not-read"]}`,
    );
    expect(screen.getByTestId("capi-machine-pool-permission").textContent).toBe(
      "Reading it takes get, list and watch on devmachinepools of infrastructure.cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(word.textContent).toContain("This MachinePool has no status yet.");
    expect(
      document.querySelector("[data-testid^='capi-machine-section'], [data-testid='capi-machine-permission']"),
    ).toBe(null);
    // The title and the row Object, which have no test id of their own, the row of the caller and the flag, in this order.
    expect([...section.children].map((child) => child.getAttribute("data-testid"))).toEqual([
      null,
      null,
      "after",
      "capi-machine-pool-infrastructure-flag",
    ]);

    // An object that names none: no row, as for the bootstrap object of a Machine whose user gave the data, or the words
    // of its section in that row, before the rows of the caller (SPEC-0010, "The details", 8).
    rerender(sectionOf(undefined));
    expect(screen.queryByTestId("capi-machine-pool-infrastructure-reference")).toBeNull();
    expect(section.children[1]?.getAttribute("data-testid")).toBe("after");
    rerender(sectionOf(undefined, "No object: the user gave its data."));
    expect(section.children[1]?.textContent).toBe("ObjectNo object: the user gave its data.");
    expect(screen.getByTestId("capi-machine-pool-infrastructure-reference").textContent).toBe(
      "No object: the user gave its data.",
    );
    expect(section.children[2]?.getAttribute("data-testid")).toBe("after");
  });

  it("show the taints as written, each with its value, its effect and its propagation, and the words on the feature gate", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, WORKER);

    sections(row, {
      ...details,
      taints: [
        { key: "dedicated", value: "gpu", effect: "NoSchedule", propagation: "Always" },
        { key: "node.example/maintenance", value: undefined, effect: "NoExecute", propagation: undefined },
      ],
    });

    expect(screen.getAllByTestId("capi-machine-taint").map((taint) => taint.textContent)).toEqual([
      "dedicatedvalue gpu, effect NoSchedule, propagation Always",
      "node.example/maintenanceeffect NoExecute",
    ]);
    expect(screen.getByTestId("capi-machine-taints-note").textContent).toBe(`${MACHINE_DETAIL_WORDS.taintsNote}.`);
  });

  it("say, with no Node yet, the reason and the message of NodeReady in the place of the name, and N/A with why for the version that no kubelet reports", () => {
    const view = stateView("machine-without-node");
    const { row, details } = machineOf(
      view,
      machineWhere(view, (machine) => (machine.status as { nodeRef?: unknown } | undefined)?.nodeRef === undefined),
    );

    sections(row, details);

    expect(details.node.state).toBe("none");
    expect(screen.queryByTestId("capi-machine-node-name")).toBeNull();
    expect(valueOf("capi-machine-node-none")).toMatch(/^No Node: NodeReady is /);
    // The stub of the host renders a tooltip after what it is the tooltip of.
    expect(valueOf("capi-machine-version-reported")).toBe(`N/A${details.versions.reportedWhy}`);
    expect(details.versions.reportedWhy).toBe("The Machine has no Node yet, so no kubelet reports a version.");
    expect(screen.queryByTestId("capi-machine-reports")).toBeNull();
  });
});

describe("the Node section (SPEC-0008, The details, 4; Keyboard and focus)", () => {
  // A Machine of the fixtures whose Node reports itself.
  function reporting(): { row: MachineRow; details: MachineDetails } {
    const view = stateView("paused");

    return machineOf(
      view,
      machineWhere(view, (machine) => (machine.status as { nodeInfo?: unknown } | undefined)?.nodeInfo !== undefined),
    );
  }

  it("shows what the Node reports, one line each, and keeps the five other fields behind More, a disclosure button with its state that a press opens and closes", () => {
    const { row, details } = reporting();

    sections(row, details);

    if (details.node.state !== "node") throw new Error("The Machine has no Node");

    const reports = screen.getByTestId("capi-machine-reports");
    const more = screen.getByTestId("capi-machine-more") as HTMLButtonElement;
    const lines = () =>
      within(reports)
        .getAllByTestId("capi-machine-report")
        .map((line) => line.textContent);

    expect(reports.querySelector("[data-drawer-item-name]")?.textContent).toBe("Reports");
    expect(lines()).toEqual(details.node.reports.map((line) => `${line.label}: ${line.text}`));
    expect(details.node.reports).toHaveLength(5);
    // A native button of type button, which Enter and Space press, with its state and what it shows.
    expect(more.tagName).toBe("BUTTON");
    expect(more.type).toBe("button");
    expect(more.textContent).toBe("More");
    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(document.getElementById(more.getAttribute("aria-controls") ?? "")).toBe(
      screen.getByTestId("capi-machine-more-lines"),
    );
    expect(screen.getByTestId("capi-machine-more-lines").hidden).toBe(true);
    // No handler of the keys takes the press from the button.
    expect(fireEvent.keyDown(more, { key: "Enter" })).toBe(true);
    expect(fireEvent.keyDown(more, { key: " " })).toBe(true);

    fireEvent.click(more);

    expect(more.getAttribute("aria-expanded")).toBe("true");
    expect(screen.getByTestId("capi-machine-more-lines").hidden).toBe(false);
    expect(lines().slice(5)).toEqual([
      ...details.node.more.map((line) => `${line.label}: ${line.text}${line.deprecated === true ? "deprecated" : ""}`),
    ]);
    expect(details.node.more).toHaveLength(5);
    expect(lines()[5]).toMatch(/^kube-proxy: .*deprecated$/);

    fireEvent.click(more);

    expect(more.getAttribute("aria-expanded")).toBe("false");
    expect(lines()).toHaveLength(5);
  });

  it("copies the provider ID to the clipboard from a button with its label", async () => {
    const { row, details } = reporting();
    const writeText = vi.fn(async (_text: string) => undefined);

    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });
    sections(row, details);

    const copy = screen.getByTestId("capi-machine-copy-provider-id") as HTMLButtonElement;

    expect(copy.tagName).toBe("BUTTON");
    expect(copy.type).toBe("button");
    expect(copy.getAttribute("aria-label")).toBe("Copy the provider ID");
    expect(copy.textContent).toBe("copy");
    expect(details.node.providerID).toMatch(/^docker:/);

    await act(async () => {
      fireEvent.click(copy);
    });

    expect(writeText.mock.calls).toEqual([[details.node.providerID]]);
    expect(copy.textContent).toBe("copied");
  });

  it("selects the provider ID, and throws nothing, where the frame has no clipboard or refuses it", async () => {
    const { row, details } = reporting();

    vi.stubGlobal("navigator", { ...navigator, clipboard: undefined });
    sections(row, details);
    window.getSelection()?.removeAllRanges();
    fireEvent.click(screen.getByTestId("capi-machine-copy-provider-id"));

    expect(window.getSelection()?.toString()).toBe(details.node.providerID);
    expect(screen.getByTestId("capi-machine-copy-provider-id").textContent).toBe("copy");
    cleanup();

    vi.stubGlobal("navigator", {
      ...navigator,
      clipboard: { writeText: vi.fn(async () => Promise.reject(new Error("denied"))) },
    });
    sections(row, details);
    window.getSelection()?.removeAllRanges();
    await act(async () => {
      fireEvent.click(screen.getByTestId("capi-machine-copy-provider-id"));
    });

    expect(window.getSelection()?.toString()).toBe(details.node.providerID);
    expect(Common.logger.error).not.toHaveBeenCalled();
    expect(sectionIds()).toContain("capi-machine-section-node");
  });

  it("shows the mark Gone, in the tone of an error, before the name of a Node that was deleted, with the message of NodeHealthy, from the set of P9", () => {
    const view = stateView(P9);
    const { row, details } = machineOf(view, nodeGone);

    sections(row, details);

    const gone = screen.getByTestId("capi-machine-node-gone");

    expect(gone.dataset.word).toBe("Gone");
    expect(gone.dataset.tone).toBe("error");
    expect(valueOf("capi-machine-node-name")).toBe(
      `Gone${nodeGone}Node ${nodeGone} has been deleted while the Machine still exists`,
    );
    // There is no Node to open (SPEC-0023, P1).
    expect(screen.queryByTestId(NODE_DOOR)).toBeNull();
  });
});

describe("the name of the Node, a button (SPEC-0023, P1, P3; SPEC-0018, G11)", () => {
  // The Node of a Machine, as its workload cluster has it.
  const nodeOf = (machine: MachineObject) => {
    const { nodeRef, nodeInfo } = machine.status as { nodeRef: { name: string }; nodeInfo: object };
    const { namespace, name } = machine.metadata;
    const { clusterName, providerID } = machine.spec as { clusterName: string; providerID: string };

    return {
      apiVersion: "v1",
      kind: "Node",
      metadata: {
        name: nodeRef.name,
        annotations: {
          "cluster.x-k8s.io/cluster-name": clusterName,
          "cluster.x-k8s.io/cluster-namespace": namespace,
          "cluster.x-k8s.io/machine": name,
        },
      },
      spec: { providerID },
      status: { nodeInfo },
    };
  };
  const frame = { id: "frame-cluster", name: "management", status: "connected", labels: {} } as const;
  const press = () => act(async () => fireEvent.click(nodeButton()));

  // The three places of a Machine: on its page, in the panel of the host and in the tree.
  function inPlace(where: "page" | "panel" | "tree", view: View, name: string) {
    const viewHost = viewHostOfMocks();
    const openNode = vi.fn<(node: string) => void>();
    const source = sourceOf(view);
    const object = source.machines().items.find((item) => item.metadata.name === name) as MachineObject;

    if (where === "page") {
      render(<MachineView source={source} namespace={HEALTHY} name={name} host={viewHost} metadata={true} />);
    } else if (where === "panel") {
      onTestFinished(publishPageSource(source));
      render(<MachinePanel object={object as unknown as Machine} {...viewHost} />);
    } else {
      render(
        <ObjectDetails
          details={nodeDetails(view, name)}
          links={{ ...NO_MESSAGE_LINKS, openNode }}
          openNode={openNode}
          machine={{ index: view.context, objects: view.objects.tree?.providers }}
        />,
      );
    }
    return { object, viewHost, openNode };
  }

  it.each(["page", "panel", "tree"] as const)(
    "opens the Node from the %s, with no request before the press",
    async (where) => {
      const { object } = inPlace(where, stateView("healthy"), WORKER);

      host.setClusters([frame]);
      host.getResource.mockResolvedValue(nodeOf(object));
      expect(nodeButton().textContent).toBe(WORKER);
      expect(host.getResource).not.toHaveBeenCalled();
      expect(host.ipc.sent).toEqual([]);

      await press();

      expect(host.getResource.mock.calls).toEqual([[frame.id, { apiVersion: "v1", kind: "Node", name: WORKER }]]);
      expect(host.showDetails.mock.calls.map(([path]) => path)).toEqual([`/api/v1/nodes/${WORKER}`]);
    },
  );

  it.each(["page", "panel", "tree"] as const)(
    "names in its line, from the %s, the Cluster to connect, a button to its details, or to its node in the tree",
    async (where) => {
      const { viewHost, openNode } = inPlace(where, stateView("healthy"), WORKER);
      const root = `cluster.x-k8s.io/Cluster/${HEALTHY}`;

      host.setClusters([frame]);
      host.getResource.mockResolvedValue(null);
      await press();

      const cluster = within(screen.getByRole("status")).getByRole("button", { name: HEALTHY });

      fireEvent.click(cluster);
      if (where === "tree") {
        expect(cluster.getAttribute("data-capi-opens")).toBe(`node:${root}`);
        expect(openNode.mock.calls).toEqual([[root]]);
      } else {
        expect(cluster.getAttribute("data-capi-opens")).toBe(`cluster:${HEALTHY}/${HEALTHY}`);
        expect(viewHost.openCluster.mock.calls).toEqual([[HEALTHY, HEALTHY]]);
      }
    },
  );

  it("is there for a Machine that is being deleted, whose drain is looked at on its Node, and for none with no Node", () => {
    const view = stateView("healthy", (objects) => {
      for (const { metadata, status } of objects.filter((object) => object.kind === "Machine") as any[]) {
        if (metadata.name === WORKER) metadata.deletionTimestamp = new Date(CAPTURE).toISOString();
        if (metadata.name === CONTROL_PLANE) delete status.nodeRef;
      }
    });
    const worker = machineOf(view, WORKER);
    const controlPlane = machineOf(view, CONTROL_PLANE);

    sections(worker.row, worker.details);
    expect(screen.getByTestId("capi-machine-section-deletion")).toBeDefined();
    expect(nodeButton().textContent).toBe(WORKER);
    cleanup();

    sections(controlPlane.row, controlPlane.details);
    expect(screen.getByTestId("capi-machine-node-none")).toBeDefined();
    expect(screen.queryByTestId(NODE_DOOR)).toBeNull();
  });
});

describe("the time left of the certificates (SPEC-0008, The details, 6; P5)", () => {
  const at = (offset: number) => ({ state: "written", text: new Date(CAPTURE + offset).toISOString() }) as const;

  function certificates(section: CertificatesSection) {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, CONTROL_PLANE);

    sections(row, { ...details, certificates: section });
  }

  function ofTheSet(name: string) {
    const view = stateView(P9);
    const { row, details } = machineOf(view, name);

    sections(row, details);
  }

  it("says in how long they expire, as the host writes a duration, in the tone of a warning within the threshold of the control plane, which it names, from the set of P9", () => {
    ofTheSet(certificatesSoon);

    const left = screen.getByTestId("capi-machine-certificates-left");

    expect(left.textContent).toBe(`in ${Common.Util.formatDuration(20 * DAY)}`);
    expect(left.dataset.tone).toBe(expectedOf(certificatesSoon).certificates?.tone);
    expect(left.dataset.tone).toBe("warning");
    expect(valueOf("capi-machine-certificates-threshold")).toBe("rolled 30 days before");
    expect(valueOf("capi-machine-certificates-threshold")).toBe(expectedOf(certificatesSoon).certificates?.threshold);
    expect(valueOf("capi-machine-certificates-expiry")).toContain("2026-01-21T00:00:00Z");
    expect(screen.queryByTestId("capi-machine-certificates-why")).toBeNull();
  });

  it("says for how long they have expired, in the tone of an error, with the threshold of the control plane, from the set of P9", () => {
    ofTheSet(certificatesExpired);

    const left = screen.getByTestId("capi-machine-certificates-left");

    expect(left.textContent).toBe(`expired ${Common.Util.formatDuration(2 * DAY)} ago`);
    expect(left.dataset.tone).toBe(expectedOf(certificatesExpired).certificates?.tone);
    expect(left.dataset.tone).toBe("error");
    expect(valueOf("capi-machine-certificates-threshold")).toBe(
      expectedOf(certificatesExpired).certificates?.threshold,
    );
    expect(valueOf("capi-machine-certificates-expiry")).toContain("2025-12-30T00:00:00Z");
  });

  it("says for how long they have expired, in the tone of an error, and no threshold where the control plane sets none", () => {
    // Made up: no set holds certificates past their date under a control plane that sets no threshold.
    certificates({ expiresAt: at(-2 * DAY), tone: "error", threshold: { state: "none" }, why: undefined });

    const left = screen.getByTestId("capi-machine-certificates-left");

    expect(left.textContent).toBe(`expired ${Common.Util.formatDuration(2 * DAY)} ago`);
    expect(left.dataset.tone).toBe("error");
    expect(screen.queryByTestId("capi-machine-certificates-threshold")).toBeNull();
  });

  it("has no tone before the date where its control plane sets no threshold, and says why in its tooltip", () => {
    const why = "Its control plane sets no threshold: nothing rolls the Machine for its certificates.";

    certificates({ expiresAt: at(300 * DAY), tone: undefined, threshold: { state: "none" }, why });

    const left = screen.getByTestId("capi-machine-certificates-left");

    expect(left.textContent).toBe(`in ${Common.Util.formatDuration(300 * DAY)}`);
    expect(left.dataset.tone).toBeUndefined();
    expect(screen.getByTestId("capi-machine-certificates-why-tooltip").textContent).toBe(why);
  });

  it("says N/A with why where the Machine reports no date", () => {
    const why = "Not set yet: the control plane provider writes the expiry once the Machine has a Node.";

    certificates({ expiresAt: undefined, tone: undefined, threshold: { state: "none" }, why });

    const none = screen.getByTestId("capi-machine-certificates-none");

    expect(none.textContent).toBe("N/A");
    expect(screen.getByTestId("capi-machine-certificates-none-tooltip").textContent).toBe(why);
    expect(screen.queryByTestId("capi-machine-certificates-left")).toBeNull();
  });

  it("follows the clock: the view of one Machine renders again on its tick, and the words move with it", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    const view = stateView("healthy");
    const source = sourceOf(view);

    render(
      <MachineView
        source={source}
        namespace={HEALTHY}
        name={CONTROL_PLANE}
        host={viewHostOfMocks()}
        metadata={false}
      />,
    );

    const before = screen.getByTestId("capi-machine-certificates-left").textContent;

    act(() => {
      vi.advanceTimersByTime(4 * 3_600_000);
    });

    expect(before).toMatch(/^in \d+h$/);
    expect(screen.getByTestId("capi-machine-certificates-left").textContent).toBe(
      `in ${Number(before?.replace(/\D/g, "")) - 4}h`,
    );
  });

  it("stops with a Machine that is not there any more: the time left stays as it was said when its tone was computed, and the view runs no clock", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    const view = stateView("healthy");
    const source = sourceOf(view);
    const without: MachineSource = {
      ...source,
      machines: () => ({
        ...source.machines(),
        items: source.machines().items.filter((item) => item.metadata.name !== CONTROL_PLANE),
      }),
    };
    const open = (from: MachineSource) => (
      <MachineView source={from} namespace={HEALTHY} name={CONTROL_PLANE} host={viewHostOfMocks()} metadata={false} />
    );
    const { rerender } = render(open(source));
    const before = screen.getByTestId("capi-machine-certificates-left").textContent;

    expect(vi.getTimerCount()).toBeGreaterThan(0);
    rerender(open(without));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    // No tick and no timer of the view is left.
    expect(vi.getTimerCount()).toBe(0);

    act(() => {
      vi.advanceTimersByTime(4 * 3_600_000);
    });
    // Whatever renders the view again, the words are those of the instant at which what it keeps was computed.
    rerender(open(without));
    expect(before).toMatch(/^in \d+h$/);
    expect(screen.getByTestId("capi-machine-certificates-left").textContent).toBe(before);
  });
});

describe("the stages of a deletion (SPEC-0008, The details, 7; P6)", () => {
  const start = { state: "written", text: new Date(CAPTURE - 252_000).toISOString() } as const;
  const stage = (id: StageView["id"], label: string, fields: Partial<StageView>): StageView => ({
    id,
    label,
    reason: undefined,
    state: "not-yet",
    startedAt: undefined,
    endedAt: undefined,
    limit: undefined,
    limitFrom: undefined,
    why: undefined,
    lines: [],
    ...fields,
  });
  // A drain in progress, as the sketch of the spec writes it, with a wait for the hooks behind it that lasted.
  const DELETION: DeletionSection = {
    startedAt: { state: "written", text: new Date(CAPTURE - 300_000).toISOString() },
    other: undefined,
    stages: [
      stage("pre-drain", "Pre-drain hooks", {
        state: "done",
        startedAt: { state: "written", text: new Date(CAPTURE - 300_000).toISOString() },
        endedAt: start,
      }),
      stage("drain", "Drain", {
        reason: "DrainingNode",
        state: "in-progress",
        startedAt: start,
        limit: "none",
        limitFrom: "stage",
        lines: [
          {
            text: "Drain not completed yet (started at 2026-01-01T00:00:00Z):",
            bullet: false,
            children: [
              {
                text: "Pod default/web-0: cannot evict pod as it would violate the pod's disruption budget.",
                bullet: true,
                children: [],
                subject: undefined,
              },
            ],
            subject: undefined,
          },
        ],
      }),
      stage("volumes", "Volumes", { limit: { seconds: 600 }, limitFrom: "stage" }),
      stage("pre-terminate", "Pre-terminate hooks", { state: "did-not-run" }),
      stage("infrastructure", "Infrastructure", {}),
      stage("bootstrap", "Bootstrap", { state: "skipped", why: "The Machine names no bootstrap object." }),
      stage("node", "Node", { limit: { seconds: 10 }, limitFrom: "deletionTimestamp" }),
    ],
  };

  function deleting(deletion: DeletionSection = DELETION) {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, WORKER);

    sections(row, { ...details, deletion });
  }

  const rows = () => screen.getAllByTestId("capi-machine-stage").map((row) => row.querySelector(".value")?.textContent);

  it("words each stage: the reason beside the stage that it names, its state, since when and for how long, its limit or no limit, why, and the lines of the condition nested", () => {
    deleting();

    const begun = new Date(CAPTURE - 300_000).toISOString();

    expect(valueOf("capi-machine-deletion-started")).toBe(`${begun}, ${begun}`);
    expect(rows()).toEqual([
      `done, started ${begun}, lasted ${Common.Util.formatDuration(48_000)}`,
      `DrainingNode, in progress since ${start.text}, ${start.text}, no limit` +
        "Drain not completed yet (started at 2026-01-01T00:00:00Z):" +
        "* Pod default/web-0: cannot evict pod as it would violate the pod's disruption budget.",
      `not yet, limit ${Common.Util.formatDuration(600_000)}`,
      "did not run",
      "not yet",
      "skipped" + "The Machine names no bootstrap object.",
      // What the limit of the Node counts from is in its tooltip alone, for each release: the stub of the host renders a
      // tooltip after what it is the tooltip of.
      `not yet, limit ${Common.Util.formatDuration(10_000)}${MACHINE_DETAIL_WORDS.nodeLimitNote}`,
    ]);
    expect(
      within(screen.getAllByTestId("capi-machine-stage")[6]).getByTestId("capi-machine-stage-limit-tooltip")
        .textContent,
    ).toBe(MACHINE_DETAIL_WORDS.nodeLimitNote);
    expect(screen.getAllByTestId("capi-machine-stage-limit-tooltip")).toHaveLength(1);
    expect(screen.queryByTestId("capi-machine-deletion-other")).toBeNull();
  });

  it("says the limit of a Node stage that has a start of its own with no tooltip, as v1.15 writes it", () => {
    deleting({
      ...DELETION,
      stages: [
        stage("node", "Node", {
          state: "in-progress",
          startedAt: start,
          limit: { seconds: 3600 },
          limitFrom: "stage",
        }),
      ],
    });

    expect(screen.getByTestId("capi-machine-stage-limit").textContent).toBe(
      `, limit ${Common.Util.formatDuration(3_600_000)}`,
    );
    expect(screen.queryByTestId("capi-machine-stage-limit-tooltip")).toBeNull();
  });

  it("reads a stage in progress as skipped by its limit at the instant at which it reaches it, with no tick of the view before", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    // The worker of deleting, as the controller writes a drain that started 50 seconds ago with a limit of a minute
    // (core/reconcilers/machine/machine_controller.go:688-763).
    const view = stateView("deleting", (objects) => {
      for (const object of objects as unknown as Record<string, any>[]) {
        if (object.kind !== "Machine" || object.metadata.deletionTimestamp === undefined) continue;
        object.spec.deletion = { ...object.spec.deletion, nodeDrainTimeoutSeconds: 60 };
        object.status.deletion = { nodeDrainStartTime: new Date(CAPTURE - 50_000).toISOString() };
        for (const condition of object.status.conditions) {
          if (condition.type === "Deleting") condition.reason = "DrainingNode";
        }
      }
    });
    const name = machineWhere(view, (machine) => machine.metadata?.deletionTimestamp !== undefined);
    const drain = () =>
      screen.getAllByTestId("capi-machine-stage-state").find((state) => state.dataset.stage === "drain");

    render(
      <MachineView
        source={sourceOf(view)}
        namespace={TREE_CLUSTERS.deleting}
        name={name}
        host={viewHostOfMocks()}
        metadata={false}
      />,
    );

    expect(drain()?.dataset.state).toBe("in-progress");
    expect(drain()?.textContent).toBe("DrainingNode, in progress");

    // Nine seconds on, the limit has not passed; two more, it has: the view rendered again at that instant, well
    // before its tick of half a minute.
    act(() => {
      vi.advanceTimersByTime(9_000);
    });
    expect(drain()?.dataset.state).toBe("in-progress");
    act(() => {
      vi.advanceTimersByTime(2_000);
    });
    expect(drain()?.dataset.state).toBe("skipped");
    expect(
      within(screen.getAllByTestId("capi-machine-stage")[1]).getByTestId("capi-machine-stage-why").textContent,
    ).toBe("Past its limit: the controller moves on.");
  });

  it("reaches a limit that is more than a day ahead at its instant: the timer of the view is set once that time is within a day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    const DAY = 86_400_000;
    // A drain that started 50 seconds ago, with a limit of two days and a minute: it ends two days and ten seconds
    // from now (core/reconcilers/machine/machine_controller.go:688-763).
    const limit = CAPTURE + 2 * DAY + 10_000;
    const view = stateView("deleting", (objects) => {
      for (const object of objects as unknown as Record<string, any>[]) {
        if (object.kind !== "Machine" || object.metadata.deletionTimestamp === undefined) continue;
        object.spec.deletion = { ...object.spec.deletion, nodeDrainTimeoutSeconds: 2 * 86_400 + 60 };
        object.status.deletion = { nodeDrainStartTime: new Date(CAPTURE - 50_000).toISOString() };
        for (const condition of object.status.conditions) {
          if (condition.type === "Deleting") condition.reason = "DrainingNode";
        }
      }
    });
    const name = machineWhere(view, (machine) => machine.metadata?.deletionTimestamp !== undefined);
    const drain = () =>
      screen.getAllByTestId("capi-machine-stage-state").find((state) => state.dataset.stage === "drain");

    render(
      <MachineView
        source={sourceOf(view)}
        namespace={TREE_CLUSTERS.deleting}
        name={name}
        host={viewHostOfMocks()}
        metadata={false}
      />,
    );
    expect(drain()?.dataset.state).toBe("in-progress");

    // An hour on, the times that the model names for this Machine have passed, and the limit is the one time to come
    // of the view, the same at every render from here on.
    act(() => {
      vi.advanceTimersByTime(3_600_000);
    });
    expect(drain()?.dataset.state).toBe("in-progress");

    // The clock of the system moves to forty seconds before the limit, as after two days; the timers keep their
    // waits. The next tick of the view, thirty seconds on, finds the limit within a day and sets its timer.
    vi.setSystemTime(limit - 40_000);
    act(() => {
      vi.advanceTimersByTime(30_000);
    });
    expect(drain()?.dataset.state).toBe("in-progress");
    act(() => {
      vi.advanceTimersByTime(9_999);
    });
    expect(drain()?.dataset.state).toBe("in-progress");
    // At the instant of the limit, twenty seconds before the next tick.
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(drain()?.dataset.state).toBe("skipped");
  });

  it("shows a reason of Deleting that names no stage as written, beside no stage, with the message of the condition", () => {
    deleting({
      ...DELETION,
      other: {
        reason: "InternalError",
        lines: [{ text: "failed to get the Node", bullet: false, children: [], subject: undefined }],
      },
      stages: DELETION.stages.map((each) => ({ ...each, reason: undefined, lines: [] })),
    });

    expect(valueOf("capi-machine-deletion-other")).toBe("InternalErrorfailed to get the Node");
    expect(screen.getAllByTestId("capi-machine-stage-state").map((state) => state.textContent)[1]).toBe("in progress");
  });

  it("says after the why, on its stage alone, that its control plane holds the deletion (SPEC-0021, P7)", () => {
    const words = "Its control plane holds it: no other of its Machines is healthy: one.";
    const stages = DELETION.stages.map((each) =>
      each.id === "pre-terminate" ? { ...each, why: "Why.", held: words } : each,
    );

    deleting({ ...DELETION, stages });

    const held = screen.getAllByTestId("capi-machine-stage-held");

    expect(held.map((line) => line.textContent)).toEqual([words]);
    expect(held[0].previousElementSibling?.textContent).toBe("Why.");
    expect(held[0].closest("[data-testid='capi-machine-stage']")?.textContent).toContain("Pre-terminate hooks");
  });

  it("says nothing of a control plane that does not hold it", () => {
    deleting();
    expect(screen.queryByTestId("capi-machine-stage-held")).toBeNull();
  });
});

describe("the sections of the five Machines of the set of P9 (SPEC-0008, P4 to P6, P9)", () => {
  function ofTheSet(name: string): MachineDetails {
    const view = stateView(P9);
    const { row, details } = machineOf(view, name);

    sections(row, details);
    return details;
  }

  const CONTROL_PLANE_SECTIONS = [
    "capi-details-section-status",
    "capi-machine-section-place",
    "capi-machine-section-node",
    "capi-machine-section-versions",
    "capi-machine-section-certificates",
    "capi-machine-section-bootstrap",
    "capi-machine-section-infrastructure",
    "capi-machine-section-gates",
    "capi-details-section-conditions",
  ];
  const WORKER_SECTIONS = [
    "capi-details-section-status",
    "capi-machine-section-place",
    "capi-machine-section-node",
    "capi-machine-section-versions",
    "capi-machine-section-bootstrap",
    "capi-machine-section-infrastructure",
    "capi-details-section-conditions",
  ];

  it.each([
    [certificatesSoon, CONTROL_PLANE_SECTIONS],
    [certificatesExpired, CONTROL_PLANE_SECTIONS],
    [outdated, WORKER_SECTIONS],
    [nodeGone, WORKER_SECTIONS],
    [draining, [...WORKER_SECTIONS.slice(0, 4), "capi-machine-section-deletion", ...WORKER_SECTIONS.slice(4)]],
  ])("show %s with the sections that it has, each left out when it has nothing to show", (name, ids) => {
    ofTheSet(name);

    expect(sectionIds()).toEqual(ids);
    expect(valueOf("capi-machine-place-cluster")).toBe(MACHINE_STATES.cluster);
    expect(valueOf("capi-machine-place-role")).toBe(expectedOf(name).role);
    expect(screen.queryByTestId("capi-details-section-error")).toBeNull();
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("show the control plane Machines Not up to date, with the first line of UpToDate, and the time left of their certificates in the tone that the session expects", () => {
    for (const [name, words] of [
      [certificatesSoon, `in ${Common.Util.formatDuration(20 * DAY)}`],
      [certificatesExpired, `expired ${Common.Util.formatDuration(2 * DAY)} ago`],
    ]) {
      ofTheSet(name);

      const mark = screen.getByTestId("capi-machine-version-mark");
      const left = screen.getByTestId("capi-machine-certificates-left");

      expect(mark.dataset.word, name).toBe(expectedOf(name).version.mark);
      expect(mark.dataset.tone, name).toBe("warning");
      expect(valueOf("capi-machine-version-reported"), name).toBe(
        "Not up to datev1.37.0* Certificates will expire soon",
      );
      expect(left.textContent, name).toBe(words);
      expect(left.dataset.tone, name).toBe(expectedOf(name).certificates?.tone);
      expect(valueOf("capi-machine-certificates-threshold"), name).toBe(expectedOf(name).certificates?.threshold);
      cleanup();
    }
  });

  it("show the worker whose kubelet reports v1.36.4 with both versions and the mark Updating, with the message of UpToDate", () => {
    ofTheSet(outdated);

    const mark = screen.getByTestId("capi-machine-version-mark");

    expect(valueOf("capi-machine-version-wanted")).toBe("v1.37.0");
    expect(valueOf("capi-machine-version-reported")).toBe(
      "Updatingv1.36.4* Node.status.nodeInfo.kubeletVersion v1.36.4, v1.37.0 required",
    );
    expect([mark.dataset.word, mark.dataset.tone]).toEqual([expectedOf(outdated).version.mark, "info"]);
    expect(nodeButton().textContent).toBe(outdated);
  });

  it("show the draining worker with its stages in the states that the session expects, the drain in progress since its start with no limit, and the Pods that hold it line by line", () => {
    const details = ofTheSet(draining);
    const states = screen.getAllByTestId("capi-machine-stage-state");
    const drain = screen.getAllByTestId("capi-machine-stage")[1];
    const start = "2025-12-31T23:59:48Z";
    const expected = expectedOf(draining);

    expect(Object.fromEntries(states.map((state) => [state.dataset.stage, state.textContent]))).toEqual({
      ...expected.stages,
      drain: `DrainingNode, ${expected.stages?.drain}`,
    });
    expect(states.map((state) => state.dataset.stage)).toEqual(Object.keys(expected.stages ?? {}));
    expect(valueOf("capi-machine-deletion-started")).toBe(`${start}, ${start}`);
    expect(drain.querySelector(".value")?.textContent).toBe(
      `DrainingNode, in progress since ${start}, ${start}, no limit` +
        `Drain not completed yet (started at ${start}):` +
        "* Pod default/web-5b7c9d6f48-q2m7x: deletionTimestamp set, but still not removed from the Node" +
        "* Pod default/store-0: cannot evict pod as it would violate the pod's disruption budget. The disruption budget store needs 1 healthy pods and has 1 currently",
    );
    // The Pods, each a bullet line of its own after the head of the message.
    const lines = [...drain.querySelectorAll("li")].map((line) => line.textContent ?? "");

    expect(lines.filter((line) => line.startsWith("* Pod "))).toHaveLength(expected.drainLines ?? 0);
    expect(lines).toHaveLength(1 + (expected.drainLines ?? 0));
    expect(details.deletion?.stages.map((stage) => stage.id)).toEqual(Object.keys(expected.stages ?? {}));
    // The Status says no health of a deleting Machine.
    expect(screen.getByTestId("capi-details-health").textContent).toBe("N/A");
  });
});

describe("the shared sections in the page, the panel and the tree (SPEC-0008, P1)", () => {
  const settle = async () => {
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
  };

  // A worker, which a MachineSet owns, and a control plane Machine, which a KubeadmControlPlane owns and which has
  // its Certificates and its readiness gates, each with what its owner opens from the page and from the panel. The section
  // Events is no shared section: the page and the tree end with it, and the panel has none (SPEC-0017, P1, P7), so it is
  // left out of what the three show alike.
  it.each([
    ["a worker Machine", "healthy", WORKER, `machine-set:${HEALTHY}/${MACHINE_SET}`, []],
    [
      "a control plane Machine",
      "healthy",
      CONTROL_PLANE,
      `control-plane:controlplane.cluster.x-k8s.io/KubeadmControlPlane/${HEALTHY}/${HEALTHY}-d2lgq`,
      ["capi-machine-section-certificates", "capi-machine-section-gates"],
    ],
    // The draining worker of the set of P9, with its Deletion (SPEC-0008, P9).
    [
      "the draining Machine of the set of P9",
      P9,
      draining,
      `machine-set:${MACHINE_STATES.namespace}/${MACHINE_STATES.machineSet}`,
      ["capi-machine-section-deletion"],
    ],
  ])(
    "show %s alike, sections 2 and 4 to 11, and open different targets: the details of the Cluster, the details of the MachineSet or of the control plane that owns it, and the tree at the node of the KubeadmConfig from the page and the panel, nodes of the tree from the tree",
    async (_which, state, machine, ownerOpens, more) => {
      const HEALTHY = TREE_CLUSTERS[state];
      const view = stateView(state);
      const source = sourceOf(view);
      const pageHost = viewHostOfMocks();
      const panelHost = viewHostOfMocks();
      // The node of the KubeadmConfig of the Machine, which every view opens, never the details of the host (decided by
      // the maintainer on 2026-12-08).
      const configNode = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${machine}`;
      // The way that the owner takes from the page: the page of the MachineSets (SPEC-0009, P11), or that of the control
      // planes (SPEC-0011, P11), and never the tree.
      const ofSet = ownerOpens.startsWith("machine-set:");

      // The details of the extension, over the list of the page: with the metadata.
      const page = render(
        <MachineView source={source} namespace={HEALTHY} name={machine} host={pageHost} metadata={true} />,
      );
      const pageRoot = page.getByTestId("capi-machine-details-view");
      const ofPage = wordsOf(pageRoot, ["capi-details-section-metadata", "capi-machine-section-place", EVENTS_SECTION]);
      const pageSections = sectionIds(pageRoot);
      const cluster = within(page.getByTestId("capi-machine-place-cluster")).getByRole("button");
      const owner = within(page.getByTestId("capi-machine-place-owner")).getByRole("button");
      const pageReferences = ["bootstrap", "infrastructure"].map((id) =>
        page.getByTestId(`capi-machine-${id}-reference`).querySelector("a")?.getAttribute("href"),
      );
      const pageConfig = within(page.getByTestId("capi-machine-bootstrap-reference")).getByRole("button");

      expect(cluster.getAttribute("data-capi-opens")).toBe(`cluster:${HEALTHY}/${HEALTHY}`);
      expect(owner.getAttribute("data-capi-opens")).toBe(ownerOpens);
      fireEvent.click(cluster);
      expect(pageHost.openCluster.mock.calls).toEqual([[HEALTHY, HEALTHY]]);
      fireEvent.click(owner);
      expect(pageHost.openTree).not.toHaveBeenCalled();
      expect(pageHost.openMachineSet).toHaveBeenCalledTimes(ofSet ? 1 : 0);
      expect(pageHost.openControlPlane).toHaveBeenCalledTimes(ofSet ? 0 : 1);
      // The infrastructure machine links to the details of the host ("The details", 8); the KubeadmConfig, which the
      // source holds, is a button that opens the tree of the Cluster at its node, and no link.
      expect(pageReferences).toEqual([
        undefined,
        `?kube-details=${encodeURIComponent(`/apis/test/DevMachine/${HEALTHY}/${machine}`)}`,
      ]);
      expect(pageConfig.getAttribute("data-capi-opens")).toBe(`node:${configNode}`);
      fireEvent.click(pageConfig);
      expect(pageHost.openTree.mock.calls).toEqual([[HEALTHY, HEALTHY, configNode]]);
      page.unmount();

      // The panel in the details of the host: the same view, without the metadata, from the reads of the page that is
      // mounted.
      const withdraw = publishPageSource(source);
      const object = source.machines().items.find((item) => item.metadata.name === machine) as unknown as Machine;
      const panel = render(<MachinePanel object={object} {...panelHost} />);

      await settle();

      const panelRoot = panel.getByTestId("capi-machine-details-view");
      const ofPanel = wordsOf(panelRoot, ["capi-machine-section-place"]);

      expect(sectionIds(panelRoot)).toEqual(
        pageSections.filter((id) => id !== "capi-details-section-metadata" && id !== EVENTS_SECTION),
      );
      expect(ofPanel).toEqual(ofPage);
      expect(
        within(panel.getByTestId("capi-machine-place-owner")).getByRole("button").getAttribute("data-capi-opens"),
      ).toBe(ownerOpens);
      expect(panel.getByTestId("capi-machine-infrastructure-reference").querySelector("a")).not.toBeNull();
      expect(panel.getByTestId("capi-machine-bootstrap-reference").querySelector("a")).toBeNull();

      const panelConfig = within(panel.getByTestId("capi-machine-bootstrap-reference")).getByRole("button");

      expect(panelConfig.getAttribute("data-capi-opens")).toBe(`node:${configNode}`);
      fireEvent.click(panelConfig);
      expect(panelHost.openTree.mock.calls).toEqual([[HEALTHY, HEALTHY, configNode]]);
      // No store of its own was built: the page reads the namespace.
      expect(
        host.builtStores.filter((store) => (store as { api?: { kind?: string } }).api?.kind === "Machine"),
      ).toEqual(builtMachineStores);
      panel.unmount();
      withdraw();

      // The details of the node of the Machine in the tree of its Cluster: the place is that of the node, and the links
      // open nodes of the tree.
      const openNode = vi.fn<(node: string) => void>();
      const tree = render(
        <ObjectDetails
          details={nodeDetails(view, machine)}
          links={{ ...NO_MESSAGE_LINKS, openNode }}
          openNode={openNode}
          machine={{ index: view.context, objects: view.objects.tree?.providers }}
        />,
      );
      const treeRoot = tree.getByTestId("capi-node-details");
      const ofTree = wordsOf(treeRoot, ["capi-node-section-metadata", "capi-node-section-place", EVENTS_SECTION]);

      expect(ofTree).toEqual(ofPage);
      expect(Object.keys(ofTree)).toEqual([
        "capi-details-section-status",
        "capi-machine-section-node",
        "capi-machine-section-versions",
        ...more.slice(0, 1),
        "capi-machine-section-bootstrap",
        "capi-machine-section-infrastructure",
        ...more.slice(1),
        "capi-details-section-conditions",
      ]);

      const treeReferences = ["bootstrap", "infrastructure"].map((id) =>
        within(tree.getByTestId(`capi-machine-${id}-reference`)).getByRole("button"),
      );

      expect(treeReferences.map((button) => button.getAttribute("data-capi-opens"))).toEqual([
        `node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${machine}`,
        `node:infrastructure.cluster.x-k8s.io/DevMachine/${machine}`,
      ]);
      expect(treeRoot.querySelector("[data-testid^='capi-machine-section'] a")).toBeNull();
      fireEvent.click(treeReferences[1]);
      fireEvent.click(treeReferences[0]);
      expect(openNode.mock.calls).toEqual([[`infrastructure.cluster.x-k8s.io/DevMachine/${machine}`], [configNode]]);
    },
  );

  it("open the details of the MachineSet that owns a Machine on the page of its kind, from the metadata and from the section Place, on the page and in the panel, and its node in the tree (SPEC-0009, P11)", async () => {
    const setNode = `cluster.x-k8s.io/MachineSet/${MACHINE_SET}`;
    const view = stateView("healthy");
    const source = sourceOf(view);
    // The button of the owner in a row of the details, which is one alone, with what it says that it opens.
    const ownerIn = (testId: string) => {
      const row = within(screen.getByTestId(testId));

      expect(row.queryByRole("link")).toBeNull();
      return row.getByRole("button");
    };

    // The page of the Machines: the metadata and the section Place.
    const pageHost = viewHostOfMocks();
    const page = render(
      <MachineView source={source} namespace={HEALTHY} name={WORKER} host={pageHost} metadata={true} />,
    );

    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      const owner = ownerIn(testId);

      expect(screen.getByTestId(testId).textContent, testId).toContain(`MachineSet ${MACHINE_SET}`);
      expect(owner.textContent, testId).toBe(MACHINE_SET);
      expect(owner.getAttribute("data-capi-opens"), testId).toBe(`machine-set:${HEALTHY}/${MACHINE_SET}`);
      pageHost.openMachineSet.mockClear();
      fireEvent.click(owner);
      expect(pageHost.openMachineSet.mock.calls, testId).toEqual([[HEALTHY, MACHINE_SET]]);
    }
    expect(pageHost.openTree).not.toHaveBeenCalled();
    page.unmount();

    // The panel in the details of the host, whose metadata are those of the host.
    const panelHost = viewHostOfMocks();
    const withdraw = publishPageSource(source);
    const object = source.machines().items.find((item) => item.metadata.name === WORKER) as unknown as Machine;
    const panel = render(<MachinePanel object={object} {...panelHost} />);

    await settle();
    expect(ownerIn("capi-machine-place-owner").getAttribute("data-capi-opens")).toBe(
      `machine-set:${HEALTHY}/${MACHINE_SET}`,
    );
    fireEvent.click(ownerIn("capi-machine-place-owner"));
    expect(panelHost.openMachineSet.mock.calls).toEqual([[HEALTHY, MACHINE_SET]]);
    expect(panelHost.openTree).not.toHaveBeenCalled();
    panel.unmount();
    withdraw();

    // The tree of the Cluster keeps the node of the MachineSet, in the metadata and in the place of the node.
    const openNode = vi.fn<(node: string) => void>();

    render(
      <ObjectDetails
        details={nodeDetails(view, WORKER)}
        links={{ ...NO_MESSAGE_LINKS, openNode }}
        openNode={openNode}
        machine={{ index: view.context, objects: view.objects.tree?.providers }}
      />,
    );
    for (const testId of ["capi-details-owners", "capi-node-place"]) {
      expect(ownerIn(testId).getAttribute("data-capi-opens"), testId).toBe(`node:${setNode}`);
      fireEvent.click(ownerIn(testId));
    }
    expect(openNode.mock.calls).toEqual([[setNode], [setNode]]);
    expect(document.querySelector('[data-capi-opens^="machine-set:"]')).toBeNull();
  });

  // The row "Health checks" of the section Place (SPEC-0013, P12): the checks whose `status.targets` names the Machine.
  it.each([
    ["one health check", "healthy", WORKER, [`${HEALTHY}-md-0-m9x7h`]],
    ["another on the control plane", "healthy", CONTROL_PLANE, [`${HEALTHY}-d2lgq`]],
    [
      "several health checks",
      "health-check-states",
      "freelens-capi-health-check-states-workers-c7fpx",
      ["at-the-bound", "external"],
    ],
  ])(
    "open the details of %s that watch a Machine on the page of its kind, a button each in the section Place, on the page and in the panel, and say none of them in the tree (SPEC-0013, P12)",
    async (_case, state, machine, checks) => {
      const view = stateView(state);
      const source = sourceOf(view);
      const namespace = `freelens-capi-${state}`;
      const pressEach = () => {
        const place = screen.getByTestId("capi-machine-section-place");
        const row = within(place).getByTestId("capi-machine-place-health-checks");
        const lines = within(row).getAllByTestId("capi-machine-place-health-check");

        // Before that of the drain rules, the last.
        expect(row.nextElementSibling).toBe(place.lastElementChild);
        expect(row.querySelector(".name")?.textContent).toBe("Health checks");
        expect(within(row).queryByRole("link")).toBeNull();
        expect(lines.map((line) => line.textContent)).toEqual(checks);
        return lines.map((line) => {
          const button = within(line).getByRole("button");

          fireEvent.click(button);
          return button.getAttribute("data-capi-opens");
        });
      };
      const opens = checks.map((check) => `machine-health-check:${namespace}/${check}`);
      const calls = checks.map((check) => [namespace, check]);

      const pageHost = viewHostOfMocks();
      const page = render(
        <MachineView source={source} namespace={namespace} name={machine} host={pageHost} metadata={true} />,
      );

      expect(pressEach()).toEqual(opens);
      expect(pageHost.openMachineHealthCheck.mock.calls).toEqual(calls);
      expect(pageHost.openTree).not.toHaveBeenCalled();
      expect(host.navigate).not.toHaveBeenCalled();
      page.unmount();

      const panelHost = viewHostOfMocks();
      const withdraw = publishPageSource(source);
      const object = source.machines().items.find((item) => item.metadata.name === machine) as unknown as Machine;
      const panel = render(<MachinePanel object={object} {...panelHost} />);

      await settle();
      expect(pressEach()).toEqual(opens);
      expect(panelHost.openMachineHealthCheck.mock.calls).toEqual(calls);
      panel.unmount();
      withdraw();

      // The tree keeps the place of its node, which the details of the node say, with no door to a page of a health
      // check.
      const openNode = vi.fn<(node: string) => void>();

      render(
        <ObjectDetails
          details={nodeDetails(view, machine)}
          links={{ ...NO_MESSAGE_LINKS, openNode }}
          openNode={openNode}
          machine={{ index: view.context, objects: view.objects.tree?.providers }}
        />,
      );
      expect(screen.getByTestId("capi-node-place")).toBeDefined();
      expect(screen.queryByTestId("capi-machine-place-health-checks")).toBeNull();
      expect(document.querySelector('[data-capi-opens^="machine-health-check:"]')).toBeNull();
    },
  );

  it("say that no health check watches a Machine, and that the topology of its Cluster turns it off where it does, with no button (SPEC-0013, P12)", () => {
    for (const [state, machine, words] of [
      ["health-check-states", "freelens-capi-health-check-states-workers-h8wqj", "None watches this Machine"],
      [P9, certificatesSoon, "None watches this Machine: the topology of its Cluster turns it off"],
      [P9, draining, "None watches this Machine: the topology of its Cluster turns it off"],
    ]) {
      const { row, details } = machineOf(stateView(state), machine);

      sections(row, details);
      expect(valueOf("capi-machine-place-health-checks"), machine).toBe(words);
      expect(within(screen.getByTestId("capi-machine-place-health-checks")).queryByRole("button")).toBeNull();
      cleanup();
    }
  });

  it("show the spinner in the row of the health checks while they load, and say of those that the cluster refused that they were not read, with its answer and the permission (SPEC-0013, P12)", () => {
    const { row, details } = machineOf(stateView("healthy"), WORKER);
    const reading = (healthChecks: MachineDetails["place"]["healthChecks"]) =>
      sections(row, { ...details, place: { ...details.place, healthChecks } });

    reading({ state: "pending" });
    expect(
      within(screen.getByTestId("capi-machine-place-health-checks")).getByTestId("capi-details-spinner"),
    ).toBeDefined();
    expect(valueOf("capi-machine-place-health-checks").trim()).toBe("");
    cleanup();

    reading({
      state: "unread",
      why: "Not read. The reason",
      messages: ["machinehealthchecks.cluster.x-k8s.io is forbidden"],
      permission: "get, list and watch on machinehealthchecks of cluster.x-k8s.io",
    });
    expect(valueOf("capi-machine-place-health-checks")).toBe(
      "Not read. The reasonmachinehealthchecks.cluster.x-k8s.io is forbidden" +
        "Reading it takes get, list and watch on machinehealthchecks of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  // The row "Drain rules" of the section Place (SPEC-0013, P12), the last: the rules that apply to the Machine.
  it("open the details of the drain rules that apply to a Machine on their page, a button each at the end of the section Place, by name, on the page and in the panel, and say none of them in the tree (SPEC-0013, P12)", async () => {
    const set = "health-check-states";
    const namespace = `freelens-capi-${set}`;
    const machine = `${namespace}-workers-bk4zt`;
    const rules = ["10-logging-first", "20-skip-monitoring", "30-wait-jobs", "40-drain-rest"];
    const plain = stateView(set);
    // The view of the set with its rules, which the tree does not read: read as the page reads them.
    const load = { kind: "drain-rules", id: 5000, namespaces: [...(plain.objects.reads.filter?.namespaces ?? [])] };
    const reads = [
      { type: "load-started" as const, ...load },
      { type: "load-ended" as const, ...load, overWholeCluster: false, followed: true, at: CAPTURE },
    ].reduce(reduceReads, plain.objects.reads);
    const items = hostObjects(ofKind<KubeObject>(fixtureSet(set), "MachineDrainRule")) as unknown as KubeObjectData[];
    const view: View = { ...plain, objects: { ...plain.objects, reads, drainRules: { key: load.kind, items } } };
    const source = sourceOf(view);
    const opens = rules.map((rule) => `machine-drain-rule:${namespace}/${rule}`);
    const calls = rules.map((rule) => [namespace, rule]);
    const pressEach = () => {
      const row = screen.getByTestId("capi-machine-section-place").lastElementChild as HTMLElement;
      const lines = within(row).getAllByTestId("capi-machine-place-drain-rule");

      expect(row.dataset.testid).toBe("capi-machine-place-drain-rules");
      expect(row.querySelector(".name")?.textContent).toBe("Drain rules");
      expect(within(row).queryByRole("link")).toBeNull();
      expect(lines.map((line) => line.textContent)).toEqual(rules);
      return lines.map((line) => {
        const button = within(line).getByRole("button");

        fireEvent.click(button);
        return button.getAttribute("data-capi-opens");
      });
    };

    const pageHost = viewHostOfMocks();
    const page = render(
      <MachineView source={source} namespace={namespace} name={machine} host={pageHost} metadata={true} />,
    );

    expect(pressEach()).toEqual(opens);
    expect(pageHost.openMachineDrainRule.mock.calls).toEqual(calls);
    expect(pageHost.openTree).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    page.unmount();

    const panelHost = viewHostOfMocks();
    const withdraw = publishPageSource(source);
    const object = source.machines().items.find((item) => item.metadata.name === machine) as unknown as Machine;
    const panel = render(<MachinePanel object={object} {...panelHost} />);

    await settle();
    expect(pressEach()).toEqual(opens);
    expect(panelHost.openMachineDrainRule.mock.calls).toEqual(calls);
    panel.unmount();
    withdraw();

    const openNode = vi.fn<(node: string) => void>();

    render(
      <ObjectDetails
        details={nodeDetails(view, machine)}
        links={{ ...NO_MESSAGE_LINKS, openNode }}
        openNode={openNode}
        machine={{ index: view.context, objects: view.objects.tree?.providers }}
      />,
    );
    expect(screen.getByTestId("capi-node-place")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-place-drain-rules")).toBeNull();
    expect(document.querySelector('[data-capi-opens^="machine-drain-rule:"]')).toBeNull();
  });

  it("say in the row of the drain rules that none applies, that the Machine is not drained with the annotation, that its drain fails with the rules at fault over those that apply, that they load, and why they were not read (SPEC-0013, F12, P12)", () => {
    const { row, details } = machineOf(stateView("healthy"), WORKER);
    const openMachineDrainRule = vi.fn<(namespace: string, name: string) => void>();
    const reading = (drainRules: MachineDetails["place"]["drainRules"]) => {
      cleanup();
      sections(
        row,
        { ...details, place: { ...details.place, drainRules } },
        {
          ...linksOf(),
          drainRule: (namespace, name) => ({
            open: () => openMachineDrainRule(namespace, name),
            opens: `machine-drain-rule:${namespace}/${name}`,
          }),
        },
      );
      return screen.getByTestId("capi-machine-place-drain-rules");
    };
    const words = () => valueOf("capi-machine-place-drain-rules");
    const buttonsOf = (root: HTMLElement) =>
      within(root)
        .queryAllByRole("button")
        .map((button) => button.textContent);

    expect(buttonsOf(reading({ state: "none" }))).toEqual([]);
    expect(words()).toBe("None: every Pod that its drain evicts has the order 0");
    expect(
      buttonsOf(reading({ state: "not-drained", annotation: "machine.cluster.x-k8s.io/exclude-node-draining" })),
    ).toEqual([]);
    expect(words()).toBe("This Machine is not drained: machine.cluster.x-k8s.io/exclude-node-draining");

    const fails = { state: "fails", namespace: "team-a", notValid: ["bad", "worse"] } as const;
    const refused = {
      state: "unread",
      why: "Not read. The reason",
      messages: ["machinedrainrules.cluster.x-k8s.io is forbidden"],
      permission: "get, list and watch on machinedrainrules of cluster.x-k8s.io",
    } as const;

    expect(buttonsOf(reading({ ...fails, applied: { state: "rules", namespace: "team-a", names: ["good"] } }))).toEqual(
      ["bad", "worse", "good"],
    );
    expect(screen.getByTestId("capi-machine-place-drain-fails").textContent).toBe(
      "The drain of this Machine fails: a selector is not valid in bad, worse",
    );
    expect(screen.getAllByTestId("capi-machine-place-drain-rule").map((line) => line.textContent)).toEqual(["good"]);
    fireEvent.click(within(screen.getByTestId("capi-machine-place-drain-fails")).getAllByRole("button")[1]);
    expect(openMachineDrainRule.mock.calls).toEqual([["team-a", "worse"]]);
    // With no rule that applies, nothing says that its Pods are evicted.
    reading({ ...fails, applied: { state: "none" } });
    expect(words()).toBe("The drain of this Machine fails: a selector is not valid in bad, worse");
    reading({ ...fails, applied: refused });
    expect(words()).toMatch(/in bad, worseNot read\. The reasonmachinedrainrules/);

    expect(within(reading({ state: "pending" })).getByTestId("capi-details-spinner")).toBeDefined();
    expect(words().trim()).toBe("");
    reading(refused);
    expect(words()).toBe(
      "Not read. The reasonmachinedrainrules.cluster.x-k8s.io is forbidden" +
        "Reading it takes get, list and watch on machinedrainrules of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
  });

  it("open the details of the MachinePool that owns a Machine on the page of its kind, from the metadata and from the section Place, on the page and in the panel, and its node in the tree (SPEC-0010, P14)", async () => {
    const pools = "freelens-capi-machine-pools";
    const pool = `${pools}-mp-0-th24z`;
    const poolNode = `cluster.x-k8s.io/MachinePool/${pool}`;
    const view = stateView("machine-pools");
    const source = sourceOf(view);
    const machine = machineWhere(view, (object) => ownersOf(object).some((owner) => owner.kind === "MachinePool"));
    // The button of the owner in a row of the details, which is one alone, with what it says that it opens.
    const ownerIn = (testId: string) => {
      const row = within(screen.getByTestId(testId));

      expect(row.queryByRole("link")).toBeNull();
      return row.getByRole("button");
    };

    // The page of the Machines: the metadata and the section Place.
    const pageHost = viewHostOfMocks();
    const page = render(
      <MachineView source={source} namespace={pools} name={machine} host={pageHost} metadata={true} />,
    );

    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      const owner = ownerIn(testId);

      expect(screen.getByTestId(testId).textContent, testId).toContain(`MachinePool ${pool}`);
      expect(owner.textContent, testId).toBe(pool);
      expect(owner.getAttribute("data-capi-opens"), testId).toBe(`machine-pool:${pools}/${pool}`);
      pageHost.openMachinePool.mockClear();
      fireEvent.click(owner);
      expect(pageHost.openMachinePool.mock.calls, testId).toEqual([[pools, pool]]);
    }
    expect(pageHost.openTree).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    page.unmount();

    // The panel in the details of the host, whose metadata are those of the host.
    const panelHost = viewHostOfMocks();
    const withdraw = publishPageSource(source);
    const object = source.machines().items.find((item) => item.metadata.name === machine) as unknown as Machine;
    const panel = render(<MachinePanel object={object} {...panelHost} />);

    await settle();
    expect(ownerIn("capi-machine-place-owner").getAttribute("data-capi-opens")).toBe(`machine-pool:${pools}/${pool}`);
    fireEvent.click(ownerIn("capi-machine-place-owner"));
    expect(panelHost.openMachinePool.mock.calls).toEqual([[pools, pool]]);
    expect(panelHost.openTree).not.toHaveBeenCalled();
    panel.unmount();
    withdraw();

    // The tree of the Cluster keeps the node of the pool, in the metadata and in the place of the node (SPEC-0005, P5).
    const openNode = vi.fn<(node: string) => void>();

    render(
      <ObjectDetails
        details={nodeDetails(view, machine)}
        links={{ ...NO_MESSAGE_LINKS, openNode }}
        openNode={openNode}
        machine={{ index: view.context, objects: view.objects.tree?.providers }}
      />,
    );
    for (const testId of ["capi-details-owners", "capi-node-place"]) {
      expect(ownerIn(testId).getAttribute("data-capi-opens"), testId).toBe(`node:${poolNode}`);
      fireEvent.click(ownerIn(testId));
    }
    expect(openNode.mock.calls).toEqual([[poolNode], [poolNode]]);
    expect(document.querySelector('[data-capi-opens^="machine-pool:"]')).toBeNull();
  });

  it("open the details of the control plane that owns a Machine on the page of the control planes, from the metadata and from the section Place, on the page and in the panel, and its node in the tree (SPEC-0011, P7, P11)", async () => {
    const pools = "freelens-capi-machine-pools";
    const controlPlane = {
      group: "controlplane.cluster.x-k8s.io",
      kind: "KubeadmControlPlane",
      namespace: pools,
      name: `${pools}-ft5nz`,
    };
    const opens = `control-plane:controlplane.cluster.x-k8s.io/KubeadmControlPlane/${pools}/${pools}-ft5nz`;
    const node = `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${pools}-ft5nz`;
    const view = stateView("machine-pools");
    const source = sourceOf(view);
    const machine = machineWhere(view, (object) =>
      ownersOf(object).some((owner) => owner.kind === "KubeadmControlPlane"),
    );
    const pageHost = viewHostOfMocks();
    const page = render(
      <MachineView source={source} namespace={pools} name={machine} host={pageHost} metadata={true} />,
    );

    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      const owner = within(screen.getByTestId(testId)).getByRole("button");

      expect(owner.textContent, testId).toBe(controlPlane.name);
      expect(owner.getAttribute("data-capi-opens"), testId).toBe(opens);
      pageHost.openControlPlane.mockClear();
      fireEvent.click(owner);
      expect(pageHost.openControlPlane.mock.calls, testId).toEqual([[controlPlane]]);
    }
    expect(pageHost.openTree).not.toHaveBeenCalled();
    expect(pageHost.openMachinePool).not.toHaveBeenCalled();
    page.unmount();

    // The panel in the details of the host, whose metadata are those of the host.
    const panelHost = viewHostOfMocks();
    const withdraw = publishPageSource(source);
    const object = source.machines().items.find((item) => item.metadata.name === machine) as unknown as Machine;
    const panel = render(<MachinePanel object={object} {...panelHost} />);

    await settle();
    fireEvent.click(within(screen.getByTestId("capi-machine-place-owner")).getByRole("button"));
    expect(panelHost.openControlPlane.mock.calls).toEqual([[controlPlane]]);
    expect(panelHost.openTree).not.toHaveBeenCalled();
    panel.unmount();
    withdraw();

    // The tree of the Cluster keeps the node of the control plane, in the metadata and in the place of the node
    // (SPEC-0005, P5).
    const openNode = vi.fn<(node: string) => void>();

    render(
      <ObjectDetails
        details={nodeDetails(view, machine)}
        links={{ ...NO_MESSAGE_LINKS, openNode }}
        openNode={openNode}
        machine={{ index: view.context, objects: view.objects.tree?.providers }}
      />,
    );
    for (const testId of ["capi-details-owners", "capi-node-place"]) {
      const owner = within(screen.getByTestId(testId)).getByRole("button");

      expect(owner.getAttribute("data-capi-opens"), testId).toBe(`node:${node}`);
      fireEvent.click(owner);
    }
    expect(openNode.mock.calls).toEqual([[node], [node]]);
    expect(document.querySelector('[data-capi-opens^="control-plane:"]')).toBeNull();
  });

  it("open the details of its control plane from its name in a message of the Machine, when the view read it, and leave every other name as text (SPEC-0011, P11; SPEC-0004, P18)", () => {
    const name = `${HEALTHY}-d2lgq`;
    const view = stateView("healthy", (objects) => {
      const machine = objects.find(({ kind, metadata }) => kind === "Machine" && metadata.name === CONTROL_PLANE);
      const { conditions } = machine?.status as { conditions: object[] };

      conditions.push({
        type: "ExampleGate",
        status: "False",
        reason: "Waiting",
        message: `* KubeadmControlPlane ${name}: waiting\n* KubeadmControlPlane another: waiting\n* MachineSet ${MACHINE_SET}: waiting`,
        lastTransitionTime: "2025-12-31T23:59:00Z",
      });
    });
    const lineOf = (text: string) =>
      screen.getAllByTestId("capi-details-line").find((line) => line.textContent === `* ${text}: waiting`);
    const pageHost = viewHostOfMocks();
    const shown = render(
      <MachineView source={sourceOf(view)} namespace={HEALTHY} name={CONTROL_PLANE} host={pageHost} metadata={false} />,
    );
    const button = within(lineOf(`KubeadmControlPlane ${name}`) as HTMLElement).getByRole("button");

    expect(button.textContent).toBe(name);
    expect(button.getAttribute("data-capi-opens")).toBe(
      `control-plane:controlplane.cluster.x-k8s.io/KubeadmControlPlane/${HEALTHY}/${name}`,
    );
    fireEvent.click(button);
    expect(pageHost.openControlPlane.mock.calls).toEqual([
      [{ group: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", namespace: HEALTHY, name }],
    ]);
    expect(pageHost.openTree).not.toHaveBeenCalled();
    // The MachineSet, which the view read too, owns another Machine.
    for (const text of ["KubeadmControlPlane another", `MachineSet ${MACHINE_SET}`]) {
      expect(lineOf(text), text).toBeDefined();
      expect(within(lineOf(text) as HTMLElement).queryByRole("button"), text).toBeNull();
    }
    shown.unmount();

    // The KubeadmControlPlanes held back after a refusal: the view names no object that it did not read.
    const key = [...view.objects.controlPlanes.values()][0].key as string;
    const failure = { refused: true, message: "KubeadmControlPlane is forbidden" };
    const held = sourceOf(view, {
      ...view.objects.reads,
      kinds: {
        ...view.objects.reads.kinds,
        [key]: { ...view.objects.reads.kinds[key], loadHold: { namespaces: [HEALTHY], failures: [failure] } },
      } as ReadsState["kinds"],
    });

    render(
      <MachineView source={held} namespace={HEALTHY} name={CONTROL_PLANE} host={viewHostOfMocks()} metadata={true} />,
    );
    expect(within(lineOf(`KubeadmControlPlane ${name}`) as HTMLElement).queryByRole("button")).toBeNull();
    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      expect(within(screen.getByTestId(testId)).queryByRole("button"), testId).toBeNull();
    }
  });

  it("open the details of its MachineSet from its name in a message of the Machine, when the view read it, and leave every other name as text (SPEC-0009, P11; SPEC-0004, P18)", () => {
    const view = stateView("healthy", (objects) => {
      const machine = objects.find(({ kind, metadata }) => kind === "Machine" && metadata.name === WORKER);
      const { conditions } = machine?.status as { conditions: object[] };

      conditions.push({
        type: "ExampleGate",
        status: "False",
        reason: "Waiting",
        message: `* MachineSet ${MACHINE_SET}: waiting\n* MachineSets ${MACHINE_SET}, another: waiting\n* MachineDeployment ${HEALTHY}-md-0-m9x7h: waiting`,
        lastTransitionTime: "2025-12-31T23:59:00Z",
      });
    });
    const buttonsOf = (text: string) => {
      const line = screen
        .getAllByTestId("capi-details-line")
        .find((each) => each.textContent === `* ${text}: waiting`) as HTMLElement;

      expect(line, text).toBeDefined();
      return within(line).queryAllByRole("button");
    };
    const pageHost = viewHostOfMocks();
    const shown = render(
      <MachineView source={sourceOf(view)} namespace={HEALTHY} name={WORKER} host={pageHost} metadata={false} />,
    );

    for (const text of [`MachineSet ${MACHINE_SET}`, `MachineSets ${MACHINE_SET}, another`]) {
      const buttons = buttonsOf(text);

      expect(
        buttons.map((button) => [button.textContent, button.getAttribute("data-capi-opens")]),
        text,
      ).toEqual([[MACHINE_SET, `machine-set:${HEALTHY}/${MACHINE_SET}`]]);
      pageHost.openMachineSet.mockClear();
      fireEvent.click(buttons[0]);
      expect(pageHost.openMachineSet.mock.calls, text).toEqual([[HEALTHY, MACHINE_SET]]);
    }
    expect(buttonsOf(`MachineDeployment ${HEALTHY}-md-0-m9x7h`)).toEqual([]);
    expect(pageHost.openTree).not.toHaveBeenCalled();
    shown.unmount();

    // The MachineSets held back after a refusal: the view opens no object that it did not read.
    const key = view.objects.machineSets.key as string;
    const failure = { refused: true, message: "MachineSet is forbidden" };
    const held = sourceOf(view, {
      ...view.objects.reads,
      kinds: {
        ...view.objects.reads.kinds,
        [key]: { ...view.objects.reads.kinds[key], loadHold: { namespaces: [HEALTHY], failures: [failure] } },
      } as ReadsState["kinds"],
    });

    render(<MachineView source={held} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />);
    expect(buttonsOf(`MachineSet ${MACHINE_SET}`)).toEqual([]);
    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      expect(within(screen.getByTestId(testId)).queryByRole("button"), testId).toBeNull();
    }
  });

  it("keep the node of the tree for an owner of a kind with no page, the Cluster of a stand-alone Machine, in the metadata as in the section Place, and leave as text an owner that the view did not read (SPEC-0005, P5; SPEC-0008, The details, 1 and 3)", () => {
    // A stand-alone Machine, which its Cluster owns and does not control (SPEC-0008, fact 3).
    const healthy = stateView("healthy", (objects) => {
      const machine = objects.find(({ kind, metadata }) => kind === "Machine" && metadata.name === WORKER);

      if (machine === undefined) throw new Error(`No Machine ${WORKER}`);
      machine.metadata.ownerReferences = [
        { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: HEALTHY, uid: "the-cluster" },
      ];
    });
    const node = `cluster.x-k8s.io/Cluster/${HEALTHY}`;
    const pageHost = viewHostOfMocks();
    const page = render(
      <MachineView source={sourceOf(healthy)} namespace={HEALTHY} name={WORKER} host={pageHost} metadata={true} />,
    );

    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      const owner = within(screen.getByTestId(testId)).getByRole("button");

      expect(owner.getAttribute("data-capi-opens"), testId).toBe(`node:${node}`);
      pageHost.openTree.mockClear();
      fireEvent.click(owner);
      expect(pageHost.openTree.mock.calls, testId).toEqual([[HEALTHY, HEALTHY, node]]);
    }
    for (const open of [pageHost.openMachineSet, pageHost.openMachinePool, pageHost.openControlPlane]) {
      expect(open).not.toHaveBeenCalled();
    }
    page.unmount();

    const pools = "freelens-capi-machine-pools";
    const view = stateView("machine-pools");
    const worker = machineWhere(view, (object) => ownersOf(object).some((owner) => owner.kind === "MachinePool"));

    // The MachinePools held back after a refusal: the view does not open a pool that it did not read.
    const key = view.objects.machinePools.key as string;
    const failure = { refused: true, message: "MachinePool is forbidden" };
    const held = sourceOf(view, {
      ...view.objects.reads,
      kinds: {
        ...view.objects.reads.kinds,
        [key]: { ...view.objects.reads.kinds[key], loadHold: { namespaces: [pools], failures: [failure] } },
      } as ReadsState["kinds"],
    });

    render(<MachineView source={held} namespace={pools} name={worker} host={pageHost} metadata={true} />);
    for (const testId of ["capi-details-owners", "capi-machine-place-owner"]) {
      expect(screen.getByTestId(testId).textContent, testId).toContain(`MachinePool ${pools}-mp-0-th24z`);
      expect(within(screen.getByTestId(testId)).queryByRole("button"), testId).toBeNull();
    }
    expect(screen.getByTestId("capi-machine-place-owner-unread").textContent).toMatch(/^Not read\./);
  });

  it("leave as text, among the owners of the metadata, one of another group that has the kind and the name of the owner that the view read", () => {
    const pools = "freelens-capi-machine-pools";
    const view = stateView("machine-pools");
    const machine = machineWhere(view, (object) => ownersOf(object).some((owner) => owner.kind === "MachinePool"));
    const source = sourceOf(view);
    const object = source.machines().items.find((item) => item.metadata.name === machine) as unknown as Machine;
    const [owner] = object.metadata.ownerReferences ?? [];
    const other = { ...owner, namespace: pools, apiVersion: "other.example/v1", controller: false, uid: "another" };

    vi.spyOn(object, "getOwnerRefs").mockReturnValue([other]);
    render(<MachineView source={source} namespace={pools} name={machine} host={viewHostOfMocks()} metadata={true} />);

    expect(screen.getByTestId("capi-details-owners").textContent).toContain(`MachinePool ${owner.name}`);
    expect(within(screen.getByTestId("capi-details-owners")).queryByRole("button")).toBeNull();
    // The owner that the view read stays the link of the section Place.
    expect(within(screen.getByTestId("capi-machine-place-owner")).getByRole("button").textContent).toBe(owner.name);
  });

  // The stores of Machines that the extension built in this file before a case: a test file is one frame.
  let builtMachineStores: unknown[] = [];

  beforeEach(() => {
    builtMachineStores = host.builtStores.filter(
      (store) => (store as { api?: { kind?: string } }).api?.kind === "Machine",
    );
  });

  it("read with stores of their own when no page is mounted, or when the page that is mounted does not read the namespace of the Machine, or is a page of Clusters", async () => {
    const view = stateView("healthy");
    const source = sourceOf(view, { ...view.objects.reads, filter: { namespaces: ["default"], selectedAll: false } });
    const builtNow = () =>
      host.builtStores.filter((store) => (store as { api?: { kind?: string } }).api?.kind === "Machine").length;
    const before = builtNow();

    // A page of Machines that reads another namespace.
    const withdraw = publishPageSource(source);
    const { unmount } = render(
      <SourcedMachineView namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={false} />,
    );

    await settle();
    // The view shows the spinner of the host until its own stores answer, and never the Machine of the page.
    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    expect(screen.queryByTestId("capi-machine-details-view")).toBeNull();
    unmount();
    withdraw();

    // A page whose reads hold no Machines, as the page of the Clusters publishes them.
    const { machines: _machines, providerObjects: _providers, ...ofClusters } = sourceOf(view);
    const withdrawClusters = publishPageSource(ofClusters);

    render(<SourcedMachineView namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={false} />);
    await settle();
    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    withdrawClusters();
    // No API of Machines is registered in this case, so neither view built a store: each started a read of its own,
    // which waits for the host.
    expect(builtNow()).toBe(before);
  });

  it.each(["Machine", "Cluster"])(
    "read with stores of their own while the page that is mounted read its %ss over the whole cluster and the host does not follow them (SPEC-0004, P34)",
    async (kind) => {
      const view = stateView("healthy");
      const source = sourceOf(view);
      const key = (kind === "Machine" ? source.machines().key : source.clusters().key) as string;
      const of = source.reads.kinds[key];
      const notFollowed = {
        ...source.reads,
        kinds: {
          ...source.reads.kinds,
          [key]: { ...of, last: { ...of?.last, overWholeCluster: true, followed: false } },
        },
      } as ReadsState;

      for (const [reads, taken] of [
        [source.reads, true],
        [notFollowed, false],
      ] as const) {
        const withdraw = publishPageSource({ ...source, reads });
        const { unmount } = render(
          <SourcedMachineView namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={false} />,
        );

        await settle();
        expect(screen.queryByTestId("capi-machine-details-view") !== null, `taken: ${taken}`).toBe(taken);
        unmount();
        withdraw();
      }
    },
  );
});

// The error boundary of the host around the view of one Machine and around its metadata, as in the view of a Cluster
// (SPEC-0004, P15): the stub draws its error view as the text of the error.
describe("the row Marks (SPEC-0021, P7)", () => {
  const { row, details } = machineOf(stateView("healthy"), WORKER);
  const withMarks = (marks: MachineDetails["place"]["marks"]) =>
    sections(row, { ...details, place: { ...details.place, marks } });

  it("has a line for each mark, whole, with its annotation in the tooltip, right after the health checks, and no control", () => {
    withMarks([
      { words: "one", annotation: "example/one" },
      { words: "two", annotation: "example/two" },
    ]);

    const marks = screen.getByTestId("capi-machine-place-marks");
    const lines = within(marks).getAllByTestId("capi-machine-place-mark");

    expect(marks.previousElementSibling?.getAttribute("data-testid")).toBe("capi-machine-place-health-checks");
    expect(marks.querySelector(".name")?.textContent).toBe("Marks");
    expect(lines.map((line) => line.firstElementChild?.textContent)).toEqual(["one", "two"]);
    expect(lines.map((line) => line.querySelector("[hidden]")?.textContent)).toEqual(["example/one", "example/two"]);
    expect(lines.map((line) => [line.className, line.firstElementChild?.getAttribute("data-expandable")])).toEqual([
      [styles.whole, "false"],
      [styles.whole, "false"],
    ]);
    expect(within(marks).queryByRole("button")).toBeNull();
  });

  it("is not there without a mark", () => {
    withMarks([]);
    expect(screen.queryByTestId("capi-machine-place-marks")).toBeNull();
  });

  it("is the same on the page and in the panel, of the marks that the Machine has", async () => {
    const view = stateView("healthy", (objects) => {
      const machine = objects.find((each) => each.kind === "Machine" && each.metadata.name === WORKER);

      if (machine !== undefined) machine.metadata.annotations = { "cluster.x-k8s.io/skip-remediation": "" };
    });
    const source = sourceOf(view);
    const page = render(
      <MachineView source={source} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />,
    );
    const words = () => screen.getByTestId("capi-machine-place-mark").firstElementChild?.textContent;

    expect(words()).toBe("Left out by its health checks");
    page.unmount();
    onTestFinished(publishPageSource(source));

    const object = source.machines().items.find((item) => item.metadata.name === WORKER) as unknown as Machine;

    render(<MachinePanel object={object} {...viewHostOfMocks()} />);
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
    expect(words()).toBe("Left out by its health checks");
  });
});

describe("the reads that the view of a Machine hands on (SPEC-0021, P1)", () => {
  it("are those that it took, while it is there, and none once it goes", () => {
    const source = sourceOf(stateView("healthy"));
    const onSource = vi.fn();
    const props = { source, namespace: HEALTHY, host: viewHostOfMocks(), metadata: true, onSource };
    const { rerender, unmount } = render(<MachineView {...props} name={WORKER} />);

    expect(onSource.mock.calls).toEqual([[source]]);
    expect(onSource.mock.calls[0][0]).toBe(source);
    rerender(<MachineView {...props} name={CONTROL_PLANE} />);
    expect(onSource).toHaveBeenCalledTimes(1);
    unmount();
    expect(onSource.mock.calls.slice(1)).toEqual([[undefined]]);
  });

  it("are handed on for a Machine that is not there too", () => {
    const source = sourceOf(stateView("healthy"));
    const onSource = vi.fn();

    render(
      <MachineView
        source={source}
        namespace={HEALTHY}
        name="none"
        host={viewHostOfMocks()}
        metadata={true}
        onSource={onSource}
      />,
    );
    expect(onSource).toHaveBeenCalledTimes(1);
  });
});

describe("an error in the view of one Machine", () => {
  // The view of the worker of `healthy` at a version, in a new object with its `uid` each time, as the store of the host
  // replaces it, with what stands around the details.
  function viewAt(resourceVersion: string) {
    const view = stateView("healthy", (objects) => {
      for (const object of objects) {
        if (object.kind !== "Machine" || object.metadata.name !== WORKER) continue;
        object.metadata.uid = "the-worker";
        object.metadata.resourceVersion = resourceVersion;
      }
    });

    return (
      <>
        <MachineView
          source={sourceOf(view)}
          namespace={HEALTHY}
          name={WORKER}
          host={viewHostOfMocks()}
          metadata={true}
        />
        <p>the list</p>
      </>
    );
  }

  const shown = () => sectionIds(screen.getByTestId("capi-machine-details-view"));

  it("shows the error view of the host in the place of the metadata alone, leaves the other sections, and draws the metadata again once the Machine has a new resourceVersion", () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation(() => {
      throw new TypeError("the metadata failed");
    });
    onTestFinished(() => {
      if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const { rerender } = render(viewAt("1"));

    expect(screen.getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(shown()).toContain("capi-details-section-status");
    expect(shown()).not.toContain("capi-details-section-metadata");

    // What made the metadata fail is gone: the error stays at the same version of the Machine, and not at a new one.
    if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    rerender(viewAt("1"));
    expect(screen.getByText("TypeError: the metadata failed")).toBeDefined();
    rerender(viewAt("2"));
    expect(screen.queryByText("TypeError: the metadata failed")).toBeNull();
    expect(shown()).toContain("capi-details-section-metadata");
  });

  it("shows the error view of the host in the place of the view when what the sections share fails, leaves the list, and draws the view again once the Machine has a new resourceVersion", () => {
    const detailsOf = vi.mocked(machineDetailsOf);
    const real = detailsOf.getMockImplementation() as typeof machineDetailsOf;

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    detailsOf.mockImplementation((...inputs) =>
      Object.defineProperty({ ...real(...inputs) }, "certificates", {
        get: () => {
          throw new TypeError("the sections failed");
        },
      }),
    );
    onTestFinished(() => {
      detailsOf.mockImplementation(real);
    });

    const { rerender } = render(viewAt("1"));

    expect(screen.getByText("TypeError: the sections failed").className).toBe("ErrorBoundary");
    expect(shown()).toEqual([]);
    expect(screen.getByText("the list")).toBeDefined();

    detailsOf.mockImplementation(real);
    rerender(viewAt("1"));
    expect(screen.getByText("TypeError: the sections failed")).toBeDefined();
    rerender(viewAt("2"));
    expect(screen.queryByText("TypeError: the sections failed")).toBeNull();
    expect(shown()).toContain("capi-details-section-status");
  });
});

describe("the states of a view of one Machine (SPEC-0008, The states that are not the happy one)", () => {
  it("says that its namespace, which was read, holds no such Machine, and keeps what it showed of a Machine that is not there any more, with a line that says so", () => {
    const view = stateView("healthy");
    const source = sourceOf(view);
    const without: MachineSource = {
      ...source,
      machines: () => ({
        ...source.machines(),
        items: source.machines().items.filter((item) => item.metadata.name !== WORKER),
      }),
      // What the read forgets once its Machine is gone: the view must not compute from it again.
      providerObjects: () => new Map(),
    };
    const { rerender } = render(
      <MachineView source={source} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />,
    );
    const shown = wordsOf(screen.getByTestId("capi-machine-details-view"));

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(
      <MachineView source={without} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />,
    );

    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This Machine is not there any more: what it showed is kept until the details close.",
    );
    expect(wordsOf(screen.getByTestId("capi-machine-details-view"))).toEqual(shown);
    expect(screen.getByTestId("capi-machine-infrastructure-reference").querySelector("a")).not.toBeNull();

    // Another address: nothing is kept of the Machine that the view showed before.
    rerender(
      <MachineView source={without} namespace={HEALTHY} name="no-such" host={viewHostOfMocks()} metadata={true} />,
    );
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      `No Machine ${HEALTHY}/no-such is in the namespace ${HEALTHY}, which was read.`,
    );
    expect(screen.queryByTestId("capi-machine-details-view")).toBeNull();
  });

  it("shows the spinner of the host while the Machines load, and says a namespace held back after a read that failed, with the answer of the cluster and the permission", () => {
    const view = stateView("healthy");
    const source = sourceOf(view);
    const key = source.machines().key ?? "";
    const none = { key, items: [] as MachineObject[] };
    const pending: MachineSource = { ...source, machines: () => ({ key: undefined, items: [] }) };
    const failure = { refused: true, message: 'machines.cluster.x-k8s.io is forbidden in the namespace "x"' };
    const heldReads: ReadsState = {
      ...source.reads,
      kinds: {
        ...source.reads.kinds,
        [key]: { ...source.reads.kinds[key], loadHold: { namespaces: [HEALTHY], failures: [failure] } },
      } as ReadsState["kinds"],
    };
    const held: MachineSource = { ...source, reads: heldReads, machines: () => none };
    const { rerender } = render(
      <MachineView source={pending} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />,
    );

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();

    rerender(<MachineView source={held} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />);

    // A refusal is said as one, in the words of a view of one Cluster (SPEC-0004, P25; DESIGN.md, "Words").
    const said = screen.getByTestId("capi-details-not-read");

    expect(said.textContent).toBe(
      `The namespace ${HEALTHY} cannot be read: you may not list its Machines.` +
        failure.message +
        "Reading them takes get, list and watch on machines of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(said.getAttribute("role")).toBe("status");

    // A refresh that failed is said as one, with its time, and with no permission for a failure that is no refusal.
    const timeout = { refused: false, message: "the server was unable to return a response in the time allotted" };
    const refreshReads: ReadsState = {
      ...source.reads,
      kinds: {
        ...source.reads.kinds,
        [key]: {
          ...source.reads.kinds[key],
          refreshHold: { namespaces: [HEALTHY], failures: [timeout], at: CAPTURE },
        },
      } as ReadsState["kinds"],
    };

    rerender(
      <MachineView
        source={{ ...source, reads: refreshReads, machines: () => none }}
        namespace={HEALTHY}
        name={WORKER}
        host={viewHostOfMocks()}
        metadata={true}
      />,
    );

    const again = screen.getByTestId("capi-details-not-read").textContent ?? "";

    expect(again.startsWith(`The Machines of the namespace ${HEALTHY} could not be read again, at `)).toBe(true);
    expect(again.endsWith(timeout.message)).toBe(true);
    expect(again).not.toContain("Reading them takes");
  });

  it("shows a Machine that its store holds after a refresh of the Machines failed, as it was last read, and says when and why in the row Freshness, until they are read again (SPEC-0004, P25, P26)", () => {
    const view = stateView("healthy");
    const source = sourceOf(view);
    const key = source.machines().key ?? "";
    const clusters = source.clusters().key ?? "";
    const group = "cluster.x-k8s.io";
    const kinds = () =>
      [
        { key, kind: "Machine", noun: "Machines", feeds: "rows", group, resource: "machines" },
        { key: clusters, kind: "Cluster", noun: "Clusters", feeds: "clusters", group, resource: "clusters" },
      ] satisfies ReturnType<MachineSource["kinds"]>;
    const holding = (holds: object, of = key): MachineSource => ({
      ...source,
      kinds,
      reads: {
        ...source.reads,
        kinds: { ...source.reads.kinds, [of]: { ...source.reads.kinds[of], ...holds } } as ReadsState["kinds"],
      },
    });
    const failure = { refused: false, message: "the list after the watch expired failed" };
    const at = CAPTURE + 60_000;
    const shownBy = (each: MachineSource) => (
      <MachineView source={each} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />
    );
    const { rerender } = render(shownBy(holding({})));
    const shown = wordsOf(screen.getByTestId("capi-machine-details-view"), ["capi-details-section-status"]);

    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();

    rerender(shownBy(holding({ refreshHold: { namespaces: [HEALTHY], failures: [failure], at } })));

    expect(screen.getAllByTestId("capi-details-read-failure")).toHaveLength(1);
    expect(valueOf("capi-details-freshness")).toBe(
      `The Machines could not be read again, at ${new Date(at).toISOString()}${failure.message}`,
    );
    expect(wordsOf(screen.getByTestId("capi-machine-details-view"), ["capi-details-section-status"])).toEqual(shown);
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();

    // Not a refresh of another namespace, nor a load, which was that of another namespace since this Machine is found,
    // nor a refresh of a kind of its context, which the sections that need the kind say.
    rerender(shownBy(holding({ refreshHold: { namespaces: ["another"], failures: [failure], at } })));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
    rerender(shownBy(holding({ loadHold: { namespaces: [HEALTHY, "another"], failures: [failure] } })));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
    rerender(shownBy(holding({ refreshHold: { namespaces: [HEALTHY], failures: [failure], at } }, clusters)));
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
  });

  it("says that the Machines of a namespace could not be read of a Machine that it showed before, never that it is not there any more (SPEC-0004, P25)", () => {
    const view = stateView("healthy");
    const source = sourceOf(view);
    const key = source.machines().key ?? "";
    const failure = { refused: false, message: "the server was unable to return a response in the time allotted" };
    const held: MachineSource = {
      ...source,
      machines: () => ({ key, items: [] }),
      reads: {
        ...source.reads,
        kinds: {
          ...source.reads.kinds,
          [key]: { ...source.reads.kinds[key], loadHold: { namespaces: [HEALTHY], failures: [failure] } },
        } as ReadsState["kinds"],
      },
    };
    const { rerender } = render(
      <MachineView source={source} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />,
    );

    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    rerender(<MachineView source={held} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />);

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The Machines of the namespace ${HEALTHY} could not be read${failure.message}`,
    );

    // Read again, it is shown again.
    rerender(
      <MachineView source={source} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />,
    );
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
  });

  it("holds nothing of one Machine for the next: the copy control offers the copy of a provider ID that was not copied, and offers it again a few seconds after a copy", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    const view = stateView("healthy");
    const source = sourceOf(view);
    const other = source
      .machines()
      .items.find((item) => item.metadata.name !== WORKER && item.metadata.name !== CONTROL_PLANE)?.metadata.name;
    const writeText = vi.fn(async (_text: string) => undefined);
    const copy = () => screen.getByTestId("capi-machine-copy-provider-id");
    const open = (name: string) => (
      <SourcedMachineView page={source} namespace={HEALTHY} name={name} host={viewHostOfMocks()} metadata={false} />
    );

    if (other === undefined) throw new Error("No second worker in healthy");
    vi.stubGlobal("navigator", { ...navigator, clipboard: { writeText } });

    const { rerender } = render(open(WORKER));

    await act(async () => {
      fireEvent.click(copy());
    });
    expect(copy().textContent).toBe("copied");
    fireEvent.click(screen.getByTestId("capi-machine-more"));
    expect(screen.getByTestId("capi-machine-more").getAttribute("aria-expanded")).toBe("true");

    // Another Machine in the same drawer, as a click on another row opens it: its provider ID was never copied, and
    // its "More" was never opened.
    rerender(open(other));
    expect(screen.getByTestId("capi-machine-provider-id").textContent).not.toContain(WORKER);
    expect(copy().textContent).toBe("copy");
    expect(screen.getByTestId("capi-machine-more").getAttribute("aria-expanded")).toBe("false");

    // The same Machine: "copied" is said of the press, for a few seconds.
    await act(async () => {
      fireEvent.click(copy());
    });
    expect(copy().textContent).toBe("copied");
    act(() => {
      vi.advanceTimersByTime(2_999);
    });
    expect(copy().textContent).toBe("copied");
    act(() => {
      vi.advanceTimersByTime(1);
    });
    expect(copy().textContent).toBe("copy");
    expect(writeText.mock.calls.length).toBe(2);
  });

  // The rule, a node of the tree with no read of the KubeadmConfig and never the details of the host, is the decision of
  // the maintainer of 2026-12-08; that it holds for a node that the tree does not hold, and whether the kinds of P8
  // name the KubeadmConfigs or not, was decided while implementing, under the delegation for M2.
  it("opens in the tree the node of a KubeadmConfig that the tree holds no node for, whether its kind was given or not, never a link to the details of the host, a load or text, and keeps the rule of the tree for an infrastructure machine with no node", () => {
    // The node of a Machine whose bootstrap object and infrastructure machine have no node in the tree, made up as
    // absent, with the KubeadmConfigs given among the kinds of P8 as a page would have given them before, or not
    // given, as the drawer of the tree gives none.
    const node = (view: View, objects: MachineSource["providerObjects"] | undefined) => {
      const details = nodeDetails(view, WORKER);

      if (details.machine === undefined) throw new Error("No Machine of the node");
      return (
        <ObjectDetails
          details={{
            ...details,
            machine: {
              ...details.machine,
              references: { ...details.machine.references, bootstrap: undefined, infrastructure: undefined },
            },
          }}
          links={NO_MESSAGE_LINKS}
          openNode={openNode}
          machine={{ index: view.context, objects: objects?.() ?? view.objects.tree?.providers }}
        />
      );
    };
    const openNode = vi.fn<(node: string) => void>();
    const bootstrap = () => within(screen.getByTestId("capi-machine-section-bootstrap"));
    const configNode = `bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`;
    const opensItsNode = () => {
      expect(bootstrap().queryByRole("link")).toBeNull();
      expect(bootstrap().queryByTestId("capi-details-spinner")).toBeNull();
      expect(bootstrap().queryByTestId("capi-machine-bootstrap-reference-unread")).toBeNull();
      expect(bootstrap().getByRole("button").getAttribute("data-capi-opens")).toBe(`node:${configNode}`);
      fireEvent.click(bootstrap().getByRole("button"));
    };
    const infrastructure = () => within(screen.getByTestId("capi-machine-section-infrastructure"));
    const healthy = stateView("healthy");

    render(node(healthy, sourceOf(healthy).providerObjects));
    opensItsNode();
    cleanup();
    render(node(healthy, undefined));
    opensItsNode();
    // The DevMachine, with no node in the tree, links to the details of the host from the kinds that the tree read
    // (SPEC-0008, "Notes and deviations").
    expect(infrastructure().getByRole("link")).toBeDefined();
    expect(infrastructure().queryByTestId("capi-details-spinner")).toBeNull();
    cleanup();

    // The DevMachine gone from its namespace, which the tree read: text with why, and never a load that does not end.
    const noMachine = stateView("healthy", (objects) => {
      objects.splice(
        objects.findIndex((object) => object.kind === "DevMachine" && object.metadata.name === WORKER),
        1,
      );
    });

    render(node(noMachine, undefined));
    expect(infrastructure().queryByRole("link")).toBeNull();
    expect(infrastructure().queryByTestId("capi-details-spinner")).toBeNull();
    expect(infrastructure().getByTestId("capi-machine-infrastructure-reference-unread").textContent).toBe(
      UNREAD_WORDS["not-found"],
    );
    cleanup();

    // The KubeadmConfig gone from its namespace, which the tree read: the node is made up as absent here too, and the
    // section opens it all the same; the case of the shared sections opens a node that the tree holds.
    const gone = stateView("healthy", (objects) => {
      objects.splice(
        objects.findIndex((object) => object.kind === "KubeadmConfig" && object.metadata.name === WORKER),
        1,
      );
    });

    render(node(gone, sourceOf(gone).providerObjects));
    opensItsNode();
    expect(openNode.mock.calls).toEqual([[configNode], [configNode], [configNode]]);
  });

  it("says a KubeadmConfig as text with why on the page while the Cluster of its Machine is not known, in the words of the section Place, and opens nothing", () => {
    // The Clusters of the namespace held back after a refusal: the Cluster of the Machine is not known.
    const view = stateView("healthy");
    const key = view.clusters?.key ?? "";
    const failure = { refused: true, message: "Cluster is forbidden" };
    const held = sourceOf(view, {
      ...view.objects.reads,
      kinds: {
        ...view.objects.reads.kinds,
        [key]: { ...view.objects.reads.kinds[key], loadHold: { namespaces: [HEALTHY], failures: [failure] } },
      } as ReadsState["kinds"],
    });
    const pageHost = viewHostOfMocks();
    const page = render(
      <MachineView source={held} namespace={HEALTHY} name={WORKER} host={pageHost} metadata={true} />,
    );
    const reference = within(page.getByTestId("capi-machine-section-bootstrap"));

    expect(reference.queryByRole("button")).toBeNull();
    expect(reference.queryByRole("link")).toBeNull();
    expect(page.getByTestId("capi-machine-bootstrap-reference").textContent).toBe(`KubeadmConfig ${WORKER}`);
    expect(page.getByTestId("capi-machine-bootstrap-reference-unread").textContent).toBe(
      `${MACHINE_DETAIL_WORDS.configNoTree} The Clusters of this namespace could not be read, and are held back until a load of them ends well.`,
    );
    expect(reference.getByText("Cluster is forbidden")).toBeDefined();
    expect(reference.getByTestId("capi-machine-permission").textContent).toBe(
      "Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.",
    );
    expect(pageHost.openTree).not.toHaveBeenCalled();
  });

  it("says a KubeadmConfig with the spinner while the Clusters load, with no button and no why, and opens its node once the Cluster is known", () => {
    const view = stateView("healthy");
    const { row, details } = machineOf(view, WORKER);
    const reference = details.bootstrap?.reference;

    if (reference?.form !== "node") throw new Error("No KubeadmConfig of the Machine");

    const withCluster = (cluster: typeof reference.cluster) => ({
      ...details,
      bootstrap:
        details.bootstrap === undefined ? undefined : { ...details.bootstrap, reference: { ...reference, cluster } },
    });
    const bootstrap = () => within(screen.getByTestId("capi-machine-section-bootstrap"));

    sections(row, withCluster({ state: "pending" }));
    expect(screen.getByTestId("capi-machine-bootstrap-reference").textContent).toBe(`KubeadmConfig ${WORKER}`);
    expect(bootstrap().getByTestId("capi-details-spinner")).toBeDefined();
    expect(bootstrap().queryByRole("button")).toBeNull();
    expect(bootstrap().queryByTestId("capi-machine-bootstrap-reference-unread")).toBeNull();
    cleanup();

    sections(row, withCluster({ state: "known" }));
    expect(bootstrap().queryByTestId("capi-details-spinner")).toBeNull();
    expect(bootstrap().getByRole("button").getAttribute("data-capi-opens")).toBe(
      `node:bootstrap.cluster.x-k8s.io/KubeadmConfig/${WORKER}`,
    );
  });

  it("holds nothing of the node of one Machine for the next in the tree: More opened on one is closed on the other", () => {
    const view = stateView("healthy");
    const other = machineWhere(view, (machine) => machine.metadata?.name !== WORKER);
    const node = (name: string) => (
      <ObjectDetails
        details={nodeDetails(view, name)}
        links={NO_MESSAGE_LINKS}
        openNode={() => undefined}
        machine={{ index: view.context, objects: view.objects.tree?.providers }}
      />
    );
    const { rerender } = render(node(WORKER));

    fireEvent.click(screen.getByTestId("capi-machine-more"));
    expect(screen.getByTestId("capi-machine-more").getAttribute("aria-expanded")).toBe("true");
    rerender(node(other));
    expect(screen.getByTestId("capi-machine-more").getAttribute("aria-expanded")).toBe("false");
  });
});

describe("the events of a Machine (SPEC-0017, P1, P4, P6, P7)", () => {
  const settle = async () => {
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
  };
  // An event about the Machine of the cases, in its namespace.
  const eventOf = (name: string, source: MachineSource, type: string) => ({
    apiVersion: "v1",
    kind: "Event",
    metadata: { name, namespace: HEALTHY, uid: `uid-of-${name}` },
    involvedObject: {
      kind: "Machine",
      name: WORKER,
      uid: source.machines().items.find((item) => item.metadata.name === WORKER)?.metadata.uid,
    },
    type,
    reason: "FailedCreate",
    message: name,
  });
  const messages = () => screen.getAllByTestId("capi-event-message").map((message) => message.textContent);

  it("are the last section of the details of the extension, whose first line is that of the newest Warning", async () => {
    const source = sourceOf(stateView("healthy"));

    host.cluster.set("/api/v1/events", { items: [eventOf("refused", source, "Warning")], failures: [] });
    render(<MachineView source={source} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />);
    await settle();

    const root = screen.getByTestId("capi-machine-details-view");

    expect(sectionIds(root).slice(-2)).toEqual(["capi-details-section-conditions", EVENTS_SECTION]);
    expect(root.lastElementChild).toBe(screen.getByTestId(EVENTS_SECTION));
    expect(root.firstElementChild?.textContent).toBe("Newest warning: FailedCreate");
    expect(messages()).toEqual(["refused"]);
  });

  it("are not in the panel in the details of the host, neither the section nor the line, and it reads none", async () => {
    const source = sourceOf(stateView("healthy"));
    const withdraw = publishPageSource(source);
    const object = source.machines().items.find((item) => item.metadata.name === WORKER) as unknown as Machine;
    const built = host.builtStores.length;

    host.cluster.set("/api/v1/events", { items: [eventOf("refused", source, "Warning")], failures: [] });
    render(<MachinePanel object={object} {...viewHostOfMocks()} />);
    await settle();
    withdraw();

    expect(sectionIds(screen.getByTestId("capi-machine-details-view"))).toContain("capi-details-section-status");
    expect(screen.queryByTestId(EVENTS_SECTION)).toBeNull();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });

  it("stay, still live, with a Machine that is not there any more, their line above the one that says so", async () => {
    const source = sourceOf(stateView("healthy"));
    const without: MachineSource = {
      ...source,
      machines: () => ({
        ...source.machines(),
        items: source.machines().items.filter((item) => item.metadata.name !== WORKER),
      }),
    };
    const view = (of: MachineSource) => (
      <MachineView source={of} namespace={HEALTHY} name={WORKER} host={viewHostOfMocks()} metadata={true} />
    );

    host.cluster.set("/api/v1/events", { items: [eventOf("before", source, "Warning")], failures: [] });

    const { rerender } = render(view(source));

    await settle();

    const { items } = host.builtStores.at(-1) as { readonly items: unknown[] };

    rerender(view(without));
    await settle();
    act(() => runInAction(() => items.push(eventOf("long after", source, "Normal"))));

    const [first, second] = screen.getByTestId("capi-machine-details-view").children;

    expect(messages()).toEqual(["before", "long after"]);
    expect(first.textContent).toBe("Newest warning: FailedCreate");
    expect(second).toBe(screen.getByTestId("capi-details-gone"));
  });
});
