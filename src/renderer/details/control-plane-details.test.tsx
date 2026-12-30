// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSetWithClass, ofKind, STATES } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, DEV_DEFINITIONS, serve, TREE_APIS } from "../../../test/host-stores";
import { READ_NO_DEPLOYMENT, withoutProvidersRead } from "../../../test/provider-sources";
import { withCondition, withMetadata, withoutStatus, withSpec, withStatus } from "../../../test/status-objects";
import { treeSourceOf } from "../../../test/tree-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects } from "../../../test/view-sources";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { controlPlaneRowOf, listedControlPlanesOf, StatusMemo } from "../../common/views/context";
import { controlPlaneDetailsOf } from "../../common/views/control-plane-details";
import { controlPlaneTemplateDetailsOf } from "../../common/views/control-plane-template-details";
import { nodeDetailsOf } from "../../common/views/node-details";
import { CONTROL_PLANE_DETAIL_WORDS, MACHINE_DETAIL_WORDS } from "../../common/views/words";
import { KUBEADM_CONTROL_PLANE_VIEW_KINDS } from "../reads/cluster-namespace-read";
import { mountedPageSource, publishPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { closeAction, openedAction } from "../writes/action-state";
import { hearServerDate } from "../writes/server-clock";
import styles from "./cluster-details.module.scss";
import { ControlPlaneDetailsDrawer, ControlPlanePanel } from "./control-plane-details-drawer";
import { ControlPlaneTemplateSections } from "./control-plane-template-details";
import { ObjectDetails } from "./object-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../../common/status/index";
import type { NodeStatus, ObjectNode } from "../../common/views/cluster-tree";
import type { ContextIndex, ControlPlaneRow, ProviderKindObjects } from "../../common/views/context";
import type { KindDescriptor, ReadsState } from "../../common/views/read-state";
import type { ResolvedReference } from "../../common/views/references";
import type { KubeadmControlPlane } from "../api/kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { ControlPlaneDrawerState, ControlPlaneSource, ShownControlPlane } from "./control-plane-details-drawer";

// The cases of SPEC-0011, "Tests", "Unit", `control-plane-details.test.tsx`, for the sections of the third, of the
// fourth and of the fifth pull request (P5, P10, P11, P12): Status, Place, Replicas, Members, Rollout, Remediation,
// Versions, Certificates, Template and Conditions of the KubeadmControlPlane of every set of the fixtures, in the drawer
// of the page and in the details of its node in the tree, one content with the links that each place gives; each
// reference and each row in its states; the row of the kubeadm configuration, which no place shows (P4); and an error in
// a section, which leaves the others. And those of SPEC-0017 for these details (P1, P4): the line of the newest Warning
// first and the section Events last, once each, which the details that hold the sections draw around them; its cases are
// in `events-section.test.tsx`. The data of the sections are the cases of `control-plane-details.test.ts`; the table of
// the Members, the rows of the Rollout, of the Remediation and of the Certificates over made-up data those of
// `control-plane-members.test.tsx` and of `control-plane-rollout.test.tsx`; the page around the drawer those of
// `control-planes-page.test.tsx`. And, of the eighth pull request, the button of the row Made from, which opens the
// template that the control plane was made from (P13). Those of the sixth pull request (P15; SPEC-0004, P16, P31): the
// same sections in the drawer over stores of its own and in the panel in the details of the host, whose reads the panel
// takes, what each reads and when its reads end, and the states of a view with no list above it.

// The function of the details, as the drawer and the tree import it, which a case makes throw.
vi.mock("../../common/views/control-plane-details", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/control-plane-details")>();

  return { ...actual, controlPlaneDetailsOf: vi.fn(actual.controlPlaneDetailsOf) };
});

const GROUP = "controlplane.cluster.x-k8s.io";
const KIND = "KubeadmControlPlane";
const CLUSTERS = "cluster.x-k8s.io/Cluster";
const TEMPLATES = "infrastructure.cluster.x-k8s.io/DevMachineTemplate";
const HEALTHY = "freelens-capi-healthy";
const CLONED_FROM = "cluster.x-k8s.io/cloned-from";
const NO_PROVIDERS = { lines: [], readOnce: undefined };

type Change = (object: KubeObject) => KubeObject;

const same: Change = (object) => object;
const changing =
  (kind: string, change: Change): Change =>
  (object) =>
    object.kind === kind ? change(object) : object;
const changingPlane = (change: Change) => changing(KIND, change);
const changingCluster = (change: Change) => changing("Cluster", change);

interface View {
  // The objects of the set, as a store of the host holds them, those of which the index is made.
  readonly held: readonly KubeObjectData[];
  readonly index: ContextIndex;
  readonly row: ControlPlaneRow;
  readonly kinds: ReadonlyMap<string, ProviderKindObjects> | undefined;
  // The node of the control plane in the tree, with the results that `resultOf` gives for the nodes, in the place of
  // those that the tree computed.
  readonly tree: (
    links?: MessageLinks,
    resultOf?: (node: string, status: NodeStatus | undefined) => NodeStatus | undefined,
  ) => React.JSX.Element;
}

const openNode = vi.fn<(node: string) => void>();
const viewHost = viewHostOfMocks();
const { openCluster } = viewHost;
const TEXT_LINKS: MessageLinks = { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode };
// The links of a tree that holds the Machines: the name of one selects its node (SPEC-0005, P5).
const machineNode = (name: string) => `cluster.x-k8s.io/Machine/${name}`;
const TREE_LINKS: MessageLinks = {
  ...TEXT_LINKS,
  target: (kind, name) => (kind === "Machine" ? { form: "tree", node: machineNode(name) } : { form: "text" }),
};

// The control plane of a set as the page reads it, with the kinds of the templates, and as the tree of its Cluster does.
function viewOf(
  state: string,
  change: Change = same,
  { extra = [], ...options }: TreeSourceOptions & { extra?: readonly KubeObject[] } = {},
): View {
  const set = [...structuredClone(fixtureSetWithClass(state)), ...extra].map(change);
  const [cluster] = ofKind<KubeObject>(set, "Cluster");
  const name = cluster.metadata.name ?? "";
  const held = hostObjects(set) as unknown as KubeObjectData[];
  const source = treeSourceOf(held, {
    cluster: { namespace: name, name },
    ...options,
  });
  const objects = { ...source.objects, clusters: source.clusters };
  const index = indexTree(source.clusters, objects);
  const memo = new StatusMemo();
  const [listed] = listedControlPlanesOf(index.context);
  const kinds = objects.tree?.providers;

  if (listed === undefined) throw new Error(`No control plane in ${state}`);
  return {
    held,
    index: index.context,
    row: controlPlaneRowOf(index.context, listed, CAPTURE, memo),
    kinds,
    tree: (links = TEXT_LINKS, resultOf = (_id, status) => status) => {
      const outcome = buildTree(index, name, name);

      if (outcome.state !== "found") throw new Error(`No tree of ${name}`);

      const { tree } = outcome;
      const statuses = evaluateTree(tree, index, CAPTURE, memo);
      const id = `${GROUP}/${KIND}/${listed.object.metadata.name}`;
      const node = tree.nodes.get(id) as ObjectNode;
      const status = statuses.get(id);

      if (status === undefined) throw new Error(`No status of ${id}`);
      return (
        <ObjectDetails
          details={nodeDetailsOf(tree, node, {
            status,
            conditions: memo.conditions(node.object, status.context, status.key),
            context: objects,
            statusOf: (each) => resultOf(each, statuses.get(each)),
          })}
          links={links}
          openNode={openNode}
          providers={NO_PROVIDERS}
          controlPlane={{ index: index.context, objects: kinds }}
        />
      );
    },
  };
}

// The drawer of the page over the control plane of a view, or in another state at its address.
function drawerOf({ index, row, kinds }: View, state?: ControlPlaneDrawerState) {
  const { namespace = "", name = "" } = row.object.metadata;

  return (
    <ControlPlaneDetailsDrawer
      address={{ state: "object", group: row.group, kind: row.kind, namespace, name }}
      state={state ?? { state: "control-plane", object: row.object as unknown as ShownControlPlane["object"], row }}
      index={index}
      templates={kinds ?? new Map()}
      host={viewHost}
      close={vi.fn()}
      focusName={vi.fn()}
    />
  );
}

const PLACES = [
  ["the drawer of the page", drawerOf],
  ["the node of the tree", (view: View) => view.tree()],
] as const;

// The events of the control plane, which the details that hold the sections draw after them, in both places (SPEC-0017,
// P1).
const EVENTS = "capi-details-section-events";
const MEMBERS = "capi-control-plane-section-members";

// The sections that both places share, by the ends of their test ids.
const SHARED = [
  "capi-details-section-status",
  "capi-control-plane-section-replicas",
  MEMBERS,
  "capi-control-plane-section-rollout",
  "capi-control-plane-section-remediation",
  "capi-control-plane-section-versions",
  "capi-control-plane-section-certificates",
  "capi-control-plane-section-template",
  "capi-details-section-conditions",
];
const ON_PAGE = ["capi-details-section-metadata", SHARED[0], "capi-control-plane-section-place", ...SHARED.slice(1)];

function sectionIds(): (string | null)[] {
  return [...document.querySelectorAll("[data-testid*='-section-']")].map((section) =>
    section.getAttribute("data-testid"),
  );
}

// The rows of an element, each by its name and its words, those of its tooltips left out.
function rowsOf(testId: string): string[] {
  const section = screen.getByTestId(testId).cloneNode(true) as HTMLElement;

  for (const hidden of section.querySelectorAll("[hidden]")) hidden.remove();
  return [...section.querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${row.querySelector(".value")?.textContent}`,
  );
}

const wordsOf = (testId: string) => screen.getByTestId(testId).textContent;
const tooltipOf = (testId: string) =>
  [...screen.getByTestId(testId).querySelectorAll(".value [hidden] > *")].map((line) => line.textContent);

const opened = (buttons: Iterable<Element>) => [...buttons].map((button) => button.getAttribute("data-capi-opens"));

// What the buttons of one element of the details say that they open; of all of them, those of the Members and of a
// Machine that another section names left out, which have cases of their own.
function doors(testId?: string): (string | null)[] {
  if (testId !== undefined) return opened(screen.getByTestId(testId).querySelectorAll("[data-capi-opens]"));
  return opened(
    [...document.querySelectorAll("[data-capi-opens]")].filter(
      (button) => button.closest(`[data-testid="${MEMBERS}"]`) === null,
    ),
  ).filter((opens) => !opens?.startsWith("machine:"));
}

// What the row Made from of a control plane opens on its page, from the annotations and from the class that its Cluster
// names: nothing for one that no topology made.
function madeFromDoors({ row: { object, cluster } }: View): string[] {
  const annotations = object.metadata.annotations ?? {};
  const { topology } = (cluster.state === "named" ? cluster.object.spec : {}) as Record<string, any>;

  if (annotations[`${CLONED_FROM}-groupkind`] !== `KubeadmControlPlaneTemplate.${GROUP}`) return [];
  if (topology?.classRef === undefined) return [];
  return [
    `control-plane:${GROUP}/KubeadmControlPlaneTemplate/${topology.classRef.namespace ?? object.metadata.namespace}/${annotations[`${CLONED_FROM}-name`]}`,
  ];
}

// The names of the Machines of a set that its control plane controls, the oldest first.
function machinesOf(state: string, plane: KubeObjectData): string[] {
  return ofKind<KubeObject>(fixtureSetWithClass(state), "Machine")
    .filter(({ metadata }) =>
      ((metadata.ownerReferences ?? []) as { kind?: string; name?: string; controller?: boolean }[]).some(
        ({ kind, name, controller }) => kind === KIND && name === plane.metadata?.name && controller === true,
      ),
    )
    .map(({ metadata }) => [String(metadata.creationTimestamp), metadata.name ?? ""])
    .sort(([one, first], [other, second]) => (`${one}/${first}` < `${other}/${second}` ? -1 : 1))
    .map(([, name]) => name);
}

const SETS = STATES.filter((state) => ofKind(fixtureSetWithClass(state), KIND).length > 0);

beforeEach(() => {
  host.reset();
  openNode.mockClear();
  for (const way of Object.values(viewHost)) way.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the shared sections of a KubeadmControlPlane (SPEC-0011, P5, The details of a KubeadmControlPlane)", () => {
  it("are checked over many sets of the fixtures", () => {
    expect(SETS.length).toBeGreaterThan(20);
  });

  it.each(SETS)(
    "are one content in the drawer of the page and in the node of the tree, each in its order, for the control plane of %s, with the links of each place",
    (state) => {
      const view = viewOf(state);
      const { namespace = "", name = "" } = view.row.object.metadata;
      const [cluster] = ofKind<KubeObject>(fixtureSetWithClass(state), "Cluster");
      const template = (view.row.object.spec as Record<string, any>).machineTemplate.spec.infrastructureRef.name;
      const owned = Object.hasOwn(view.row.object.metadata.labels ?? {}, "topology.cluster.x-k8s.io/owned");
      const conditions = ((view.row.object.status as Record<string, any> | undefined)?.conditions ?? []).length > 0;
      const shared = conditions ? SHARED : SHARED.slice(0, -1);
      const { unmount } = render(drawerOf(view));

      expect(sectionIds()).toEqual([...(conditions ? ON_PAGE : ON_PAGE.slice(0, -1)), EVENTS]);

      const own = `cluster:${namespace}/${cluster.metadata.name}`;
      const page = shared.map((id) => wordsOf(id));

      const isOwner = (view.row.object.metadata.ownerReferences ?? []).some(({ kind }) => kind === "Cluster");

      // The Cluster among the owners, that of the section Place, the template that it was made from, in the namespace of
      // the class (P13), and the Cluster whose topology sets the replicas.
      expect(doors()).toEqual([...(isOwner ? [own] : []), own, ...madeFromDoors(view), ...(owned ? [own] : [])]);
      expect(
        within(screen.getByTestId("capi-control-plane-infrastructure-reference")).queryByRole("button"),
      ).toBeNull();
      const machines = machinesOf(state, view.row.object);
      const count = screen.queryByTestId("capi-control-plane-open-machines");
      // Those of the table: the sections after it name some of the members too.
      const members = () => within(screen.getByTestId(MEMBERS)).queryAllByTestId("capi-control-plane-member-name");
      const opensOf = (names: HTMLElement[]) => opened(names.flatMap((each) => within(each).queryAllByRole("button")));

      // The count opens the page of the Machines with the filter by the control plane, and a member its details (P11).
      expect(count?.getAttribute("data-capi-opens")).toBe(
        machines.length === 0 ? undefined : `owner:${GROUP}/${KIND}/${namespace}/${name}`,
      );
      expect(members().map((each) => each.textContent)).toEqual(machines);
      expect(opensOf(members())).toEqual(machines.map((each) => `machine:${namespace}/${each}`));
      expect(doors("capi-control-plane-section-certificates").sort()).toEqual(
        machines.map((each) => `machine:${namespace}/${each}`).sort(),
      );
      unmount();

      render(view.tree(TREE_LINKS));
      // In the tree the count is text, and a member selects its node.
      expect(screen.queryByTestId("capi-control-plane-open-machines")).toBeNull();
      expect(opensOf(members())).toEqual(machines.map((each) => `node:${machineNode(each)}`));
      expect(sectionIds()).toEqual(["capi-node-section-metadata", "capi-node-section-place", ...shared, EVENTS]);
      expect(shared.map((id) => wordsOf(id))).toEqual(page);

      const children = [...screen.getByTestId("capi-node-details").children].map((child) =>
        child.getAttribute("data-testid"),
      );

      // The rows of Place that are the object's own follow those of the node, with no title and no Cluster.
      expect(children.slice(1, 4)).toEqual([
        "capi-node-section-place",
        "capi-control-plane-place-topology",
        ...(screen.queryByTestId("capi-control-plane-place-made-from") === null
          ? ["capi-details-section-status"]
          : ["capi-control-plane-place-made-from"]),
      ]);
      expect(screen.queryByTestId("capi-control-plane-place-cluster")).toBeNull();

      // Between the Cluster whose topology sets the replicas and the template, each member by its name.
      expect(doors("capi-control-plane-section-replicas")).toEqual(
        owned ? [`node:${CLUSTERS}/${cluster.metadata.name}`] : [],
      );
      expect(doors("capi-control-plane-section-certificates").sort()).toEqual(
        machines.map((each) => `node:${machineNode(each)}`).sort(),
      );
      expect(doors("capi-control-plane-section-template")).toEqual([`node:${TEMPLATES}/${template}`]);
      expect(name).not.toBe("");
    },
  );

  it("give the control plane of healthy its rows, as an operator reads them", () => {
    render(drawerOf(viewOf("healthy")));

    expect(rowsOf("capi-control-plane-section-place")).toEqual([
      `Cluster: ${HEALTHY}`,
      "Topology: managed by the topology of its Cluster",
      "Made from: KubeadmControlPlaneTemplate quick-start-control-plane",
    ]);
    expect(rowsOf("capi-control-plane-section-replicas")).toEqual([
      "Desired: 1 Machine, set by the topology of its Cluster Scale",
      "Current: 1 Machine",
      "Ready: 1 Machine",
      "Available: 1 Machine",
      "Up to date: 1 Machine",
    ]);
    expect(rowsOf("capi-control-plane-section-versions")).toEqual(["Wanted: v1.37.0", "Reported: v1.37.0: 1 Machine"]);
    expect(rowsOf("capi-control-plane-section-template").slice(-2)).toEqual([
      `Infrastructure: DevMachineTemplate ${HEALTHY}-rclml`,
      "Kubeadm configuration: not shown",
    ]);
    expect(tooltipOf("capi-control-plane-kubeadm-configuration")).toEqual([CONTROL_PLANE_DETAIL_WORDS.notShownNote]);
    expect(wordsOf("capi-control-plane-template-change")).toBe(CONTROL_PLANE_DETAIL_WORDS.templateChange);
  });

  it("show a control plane with no status, with N/A and why in the place of its counters and no section Conditions", () => {
    const view = viewOf("healthy", changingPlane(withoutStatus));

    for (const [, place] of PLACES) {
      const { unmount } = render(place(view));

      expect(rowsOf("capi-control-plane-section-replicas").slice(1)).toEqual([
        "Current: N/A, not written yet",
        "Ready: N/A, not written yet",
        "Available: N/A, not written yet",
        "Up to date: N/A, not written yet",
      ]);
      expect(rowsOf("capi-control-plane-section-versions")[1]).toBe("Reported: N/A");
      expect(screen.queryByTestId("capi-details-section-conditions")).toBeNull();
      unmount();
    }
  });
});

describe("Rollout, Remediation and Certificates (The details, 6, 7 and 9; P12)", () => {
  const REMEDIATING = "freelens-capi-control-plane-remediating-r8m2q";
  const SINGLE = "freelens-capi-control-plane-single-k4n7w-p9r2t";
  const STATES_PLANE = "freelens-capi-machine-states-x7k2p";
  const [ROLLOUT, REMEDIATION, CERTIFICATES] = ["rollout", "remediation", "certificates"].map(
    (section) => `capi-control-plane-section-${section}`,
  );

  it.each(PLACES)(
    "give in %s a control plane that rolls out with a surge of 0 while it remediates, as an operator reads it",
    (_name, place) => {
      render(place(viewOf("control-plane-remediating")));

      expect(rowsOf(ROLLOUT)).toEqual([
        "Strategy: RollingUpdate, max surge 0",
        "Rollout after: 2025-12-31T23:50:00Z, passed: 1 of 3 Machines created since Restart rollout",
        "Up to date: 1 of 3 Machines",
        `Not up to date: ${["c4w7d", "f2n9s"]
          .map((end) => `${REMEDIATING}-${end}Not up to date* KubeadmControlPlane spec.rolloutAfter expired`)
          .join("")}`,
      ]);
      expect(rowsOf(REMEDIATION)).toEqual([
        "Max retries: no bound",
        "Retry period: 10m",
        "Min healthy period: 1h, the default of the controller",
        // The duration of the stub is the instant that it takes.
        `Last: ${REMEDIATING}-h3p6z, 2025-12-31T23:50:30Z, 2025-12-31T23:50:30Z, no retry`,
        `Pending: ${REMEDIATING}-v5j8kRemediationDeferredProgressingKubeadmControlPlane can't remediate this machine because the operation already failed in the latest 10m0s (RetryPeriodSeconds)`,
      ]);
      expect(rowsOf(CERTIFICATES).map((row) => row.split(": ")[0])).toEqual([
        "Threshold",
        ...["c4w7d", "f2n9s", "v5j8k"].map((end) => `${REMEDIATING}-${end}`),
      ]);
    },
  );

  it.each(PLACES)("say in %s that the one member of a control plane cannot be remediated, Blocked", (_name, place) => {
    render(place(viewOf("control-plane-single")));

    expect(rowsOf(ROLLOUT)).toEqual([
      "Strategy: RollingUpdate, max surge 1",
      "Rollout after: not set Restart rollout",
      "Up to date: 1 of 1 Machines",
    ]);
    expect(rowsOf(REMEDIATION).slice(-2)).toEqual([
      "Last: none yet",
      `Pending: ${SINGLE}CannotBeRemediatedBlockedKubeadmControlPlane can't remediate if current replicas are less or equal to 1`,
    ]);
  });

  it.each(PLACES)(
    "say in %s the threshold, and the certificates that expired and that expire within it, the earliest first",
    (_name, place) => {
      render(place(viewOf("machine-states")));

      expect(rowsOf(CERTIFICATES)).toEqual([
        "Threshold: rolled 30 days before",
        `${STATES_PLANE}-x5pdq: 2025-12-30T00:00:00Zexpired 48h ago`,
        `${STATES_PLANE}-s2dzf: 2026-01-21T00:00:00Zin 480h`,
      ]);
      expect(
        screen.getAllByTestId("capi-control-plane-certificates-left").map((left) => left.getAttribute("data-tone")),
      ).toEqual(["error", "warning"]);
    },
  );

  it("open a member from each of the three sections, its details from the page and its node in the tree, and leave the Machine that was remediated as text", () => {
    const view = viewOf("control-plane-remediating");
    const { namespace = "" } = view.row.object.metadata;
    const first = `${REMEDIATING}-c4w7d`;

    for (const [place, opens] of [
      [drawerOf(view), (name: string) => `machine:${namespace}/${name}`],
      [view.tree(TREE_LINKS), (name: string) => `node:${machineNode(name)}`],
    ] as const) {
      const { unmount } = render(place);
      const members = (...ends: string[]) => ends.map((end) => opens(`${REMEDIATING}-${end}`));

      expect(doors(ROLLOUT)).toEqual(members("c4w7d", "f2n9s"));
      expect(doors(REMEDIATION)).toEqual(members("v5j8k"));
      expect(doors(CERTIFICATES)).toEqual(members("c4w7d", "f2n9s", "v5j8k"));
      // Each button says what it opens ("Keyboard and focus").
      for (const section of [ROLLOUT, REMEDIATION, CERTIFICATES]) {
        for (const button of within(screen.getByTestId(section)).getAllByRole("button")) {
          // The one that opens no object.
          if (button.dataset.testid === "capi-restart-rollout") continue;
          expect(button.getAttribute("aria-label")).toBe(`Open Machine ${button.textContent}`);
        }
      }
      fireEvent.click(within(screen.getByTestId(CERTIFICATES)).getAllByRole("button")[0]);
      unmount();
    }
    expect(viewHost.openMachine).toHaveBeenCalledExactlyOnceWith(namespace, first);
    expect(openNode).toHaveBeenCalledExactlyOnceWith(machineNode(first));
  });

  it("take in the tree the result that the tree computed for a member, and not one of their own", () => {
    const view = viewOf("control-plane-remediating");
    const pending = () => screen.getByTestId("capi-control-plane-remediation-pending-member");

    const { unmount } = render(view.tree());

    expect(pending().querySelector<HTMLElement>("[data-tone]")?.dataset.word).toBe("Progressing");
    expect(within(pending()).queryByTestId("capi-details-spinner")).toBeNull();
    unmount();

    render(
      view.tree(TEXT_LINKS, (id, status) =>
        id === machineNode(`${REMEDIATING}-v5j8k`) && status !== undefined ? { ...status, pending: true } : status,
      ),
    );
    expect(pending().querySelector("[data-tone]")).toBeNull();
    expect(within(pending()).getByTestId("capi-details-spinner")).toBeDefined();
  });
});

describe("the clock of the details (P12; SPEC-0003, How a view uses it)", () => {
  // An instant between two ticks of the view, which come every 30 seconds.
  const AFTER = 3_610_000;
  const rolling = () =>
    viewOf(
      "healthy",
      changingPlane((plane) =>
        withSpec(plane, { rollout: { after: new Date(CAPTURE + AFTER).toISOString().replace(".000Z", "Z") } }),
      ),
    );
  const after = () => rowsOf("capi-control-plane-section-rollout")[1];

  it.each(PLACES)(
    "says passed in %s at the instant of spec.rollout.after, with no event, and not before, and leaves no timer once it closes",
    (_name, place) => {
      vi.useFakeTimers();
      vi.setSystemTime(CAPTURE);

      const { unmount } = render(place(rolling()));

      act(() => {
        vi.advanceTimersByTime(AFTER - 1);
      });
      expect(after()).toBe("Rollout after: 2026-01-01T01:00:10Z Restart rollout");
      act(() => {
        vi.advanceTimersByTime(1);
      });
      expect(after()).toBe("Rollout after: 2026-01-01T01:00:10Z, passed: 0 of 1 Machine created since Restart rollout");

      expect(vi.getTimerCount()).toBeGreaterThan(0);
      unmount();
      expect(vi.getTimerCount()).toBe(0);
    },
  );

  it("follows the tick of the view in the time left of the members, and stops with a control plane that is gone, whose words stay those of the instant at which they were computed", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    const view = rolling();
    const drawer = drawerOf(view);
    const { namespace = "", name = "" } = view.row.object.metadata;
    const gone = {
      ...drawer,
      props: {
        ...drawer.props,
        state: { state: "not-found", address: { state: "object", group: GROUP, kind: KIND, namespace, name } },
      },
    } as typeof drawer;
    const left = () => screen.getByTestId("capi-control-plane-certificates-left").textContent;
    const { rerender } = render(drawer);
    const first = Number(left()?.replace(/\D/g, ""));

    act(() => {
      vi.advanceTimersByTime(4 * 3_600_000);
    });
    expect(left()).toBe(`in ${first - 4}h`);

    rerender(gone);
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(vi.getTimerCount()).toBe(0);
    act(() => {
      vi.advanceTimersByTime(4 * 3_600_000);
    });
    // Whatever renders the drawer again.
    rerender({ ...gone });
    expect(left()).toBe(`in ${first - 4}h`);
  });
});

// The number of a control plane, in the topology of its Cluster or in the control plane itself (SPEC-0018, P1, P2, P4).
describe("the button Scale", () => {
  const EVERY_PLACE = [...PLACES, ["the panel in the details of the host", panelOverPage]] as const;
  const button = () => screen.queryByTestId("capi-scale");
  const why = () => document.getElementById(button()?.getAttribute("aria-describedby") ?? "")?.textContent;
  const planOf = (typed: string) => {
    fireEvent.click(button() as HTMLElement);
    onTestFinished(() => act(() => closeAction()));
    return openedAction()?.action.plan(typed);
  };
  // One that no topology sizes.
  const alone = (plane: KubeObject) => {
    const { [`topology.cluster.x-k8s.io/owned`]: _owned, ...labels } = plane.metadata.labels ?? {};

    return { ...plane, metadata: { ...plane.metadata, labels } } as KubeObject;
  };

  it.each(EVERY_PLACE)(
    "ends the row Desired in %s, and writes the number of the topology of the Cluster, after a check of the control plane",
    (_name, place) => {
      const view = viewOf("healthy");

      render(place(view));

      const { name } = view.row.object.metadata;
      const row = button()?.closest('[data-testid="capi-control-plane-counter-desired"] .value');

      expect(screen.getByRole("button", { name: `Scale KubeadmControlPlane ${name}` })).toBe(button());
      expect(row?.lastElementChild).toBe(button());

      const plan = planOf("3");

      expect(plan?.writes).toEqual([
        expect.objectContaining({
          target: expect.objectContaining({ kind: "Cluster", name: HEALTHY }),
          label: "spec.topology.controlPlane.replicas",
        }),
      ]);
      expect(plan?.check).toMatchObject({ target: { kind: KIND, name }, path: "/spec/replicas" });
    },
  );

  it.each(EVERY_PLACE)(
    "writes in %s the number of one that no topology sizes in itself, with no check",
    (_name, place) => {
      const view = viewOf("healthy", changingPlane(alone));

      render(place(view));

      const plan = planOf("3");

      expect(plan?.writes).toEqual([
        expect.objectContaining({
          target: expect.objectContaining({ kind: KIND, name: view.row.object.metadata.name }),
          path: "/spec/replicas",
        }),
      ]);
      expect(plan?.check).toBeUndefined();
    },
  );

  it.each(EVERY_PLACE)("says in %s that the topology of a paused Cluster holds the number", (_name, place) => {
    const held = "The topology of the Cluster is paused: the KubeadmControlPlane gets the number when the pause ends.";
    const paused = changingCluster((cluster) =>
      withMetadata(cluster, { annotations: { "cluster.x-k8s.io/paused": "" } }),
    );

    render(place(viewOf("healthy", paused)));
    expect(planOf("3")?.then).toContain(held);
    cleanup();
    render(place(viewOf("healthy")));
    expect(planOf("3")?.then).not.toContain(held);
  });

  it.each(EVERY_PLACE)("is on in %s, and off with why while its Cluster is being deleted", (_name, place) => {
    render(place(viewOf("healthy")));
    expect(button()?.getAttribute("aria-disabled")).toBeNull();
    cleanup();
    render(place(viewOf("deleting")));
    expect(button()?.getAttribute("aria-disabled")).toBe("true");
    expect(why()).toBe("Its Cluster is being deleted.");
  });

  // A KubeadmControlPlane that no Cluster names is one still; an object of another provider is not (SPEC-0003, P15).
  it.each([
    ["healthy", "KubeadmControlPlane", "KubeadmControlPlane"],
    ["kamaji-healthy", "KamajiControlPlane", "Cluster"],
  ])(
    "is off in the drawer of the control plane of %s that is not there any more, or that no Cluster names",
    (state, kind, unnamed) => {
      const view = viewOf(state);
      const { namespace = "", name = "" } = view.row.object.metadata;
      const address = { state: "object", group: GROUP, kind, namespace, name } as const;
      const { rerender } = render(drawerOf(view));

      expect(button()?.getAttribute("aria-disabled")).toBeNull();
      for (const of of ["not-found", "unnamed"] as const) {
        rerender(drawerOf(view, { state: of, address }));
        expect(screen.getByTestId("capi-details-gone")).toBeDefined();
        expect(why()).toBe(`The ${of === "unnamed" ? unnamed : kind} is not there any more.`);
      }
    },
  );
});

describe("the restart of its rollout (SPEC-0020, P1, P3, P4, P7)", () => {
  const button = () => screen.queryByTestId("capi-restart-rollout");
  const words = () => rowsOf("capi-control-plane-section-rollout")[1];
  const why = () => document.getElementById(button()?.getAttribute("aria-describedby") ?? "")?.textContent;

  // What the API server said of its clock is kept for as long as the frame is.
  afterEach(() => {
    vi.useRealTimers();
    hearServerDate({ status: 201, headers: new Headers({ date: new Date().toUTCString() }) });
  });

  it.each(PLACES)("is on in %s, and off with why for one that is being deleted", (_name, place) => {
    render(place(viewOf("healthy")));
    expect(button()?.getAttribute("aria-disabled")).toBeNull();
    cleanup();
    render(place(viewOf("deleting")));
    expect(button()?.getAttribute("aria-disabled")).toBe("true");
    expect(why()).toBe("It is being deleted.");
  });

  it.each(PLACES)(
    "is on in %s where the topology sets the date, beside the one that it asks, and off while that is paused",
    (_name, place) => {
      const dated = (metadata: Record<string, unknown>) =>
        viewOf(
          "healthy",
          changingCluster((cluster) => {
            const { topology } = cluster.spec as { topology: { controlPlane?: object } };

            return withMetadata(
              withSpec(cluster, {
                topology: {
                  ...topology,
                  controlPlane: { ...topology.controlPlane, rollout: { after: "2025-12-31T23:00:00Z" } },
                },
              }),
              metadata,
            );
          }),
        );

      render(place(dated({})));
      expect(button()?.getAttribute("aria-disabled")).toBeNull();
      expect(words()).toBe(
        "Rollout after: not setThe topology of its Cluster asks for 2025-12-31T23:00:00Z, which this KubeadmControlPlane does not have yet. Restart rollout",
      );
      cleanup();
      render(place(dated({ annotations: { "cluster.x-k8s.io/paused": "" } })));
      expect(why()).toBe(
        "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then.",
      );
    },
  );

  it.each(PLACES)(
    "counts in %s the Machines since a date just written, with the button on, when the computer is 10 minutes behind",
    (_name, place) => {
      vi.useFakeTimers();
      vi.setSystemTime(CAPTURE);
      render(
        place(
          viewOf(
            "healthy",
            changingPlane((plane) => withSpec(plane, { rollout: { after: "2026-01-01T00:10:00Z" } })),
          ),
        ),
      );
      expect(words()).toBe("Rollout after: 2026-01-01T00:10:00Z Restart rollout");
      expect(why()).toBe("A rollout is already set to start at 2026-01-01T00:10:00Z.");
      act(() => hearServerDate({ status: 201, headers: new Headers({ date: "Thu, 01 Jan 2026 00:10:00 GMT" }) }));
      expect(words()).toBe("Rollout after: 2026-01-01T00:10:00Z, passed: 0 of 1 Machine created since Restart rollout");
      expect(button()?.getAttribute("aria-disabled")).toBeNull();
    },
  );

  it("is off in the drawer of a control plane that is not there any more, and of one that no Cluster names any more", () => {
    const view = viewOf("healthy");
    const { namespace = "", name = "" } = view.row.object.metadata;
    const address = { state: "object", group: GROUP, kind: KIND, namespace, name } as const;
    const { rerender } = render(drawerOf(view));

    for (const state of ["not-found", "unnamed"] as const) {
      rerender(drawerOf(view, { state, address }));
      expect(screen.getByTestId("capi-details-gone")).toBeDefined();
      expect(why()).toBe("The KubeadmControlPlane is not there any more.");
    }
  });

  it("has neither the row nor the button for a control plane of another provider, and no button for a template", () => {
    render(drawerOf(viewOf("kamaji-healthy")));
    expect(screen.getByTestId("capi-control-plane-section-replicas")).toBeDefined();
    expect(screen.queryByTestId("capi-control-plane-rollout-after")).toBeNull();
    expect(button()).toBeNull();
    cleanup();

    const template = {
      apiVersion: `${GROUP}/v1beta2`,
      kind: "KubeadmControlPlaneTemplate",
      metadata: { namespace: "some", name: "some" },
      spec: { template: { spec: { rollout: { after: "2025-12-31T00:00:00Z" } } } },
    } as unknown as Parameters<typeof controlPlaneTemplateDetailsOf>[0];

    render(<ControlPlaneTemplateSections details={controlPlaneTemplateDetailsOf(template, CAPTURE)} resetKey="1" />);
    expect(screen.getByTestId("capi-template-details-section-rollout").textContent).toContain("passed");
    expect(button()).toBeNull();
  });
});

describe("Conditions (The details, 11)", () => {
  it.each(PLACES)("are left out in %s of a control plane whose status holds an empty list of them", (_name, place) => {
    render(
      place(
        viewOf(
          "healthy",
          changingPlane((plane) => withStatus(plane, { conditions: [] })),
        ),
      ),
    );

    expect(screen.getByTestId("capi-control-plane-section-template")).toBeDefined();
    expect(screen.queryByTestId("capi-details-section-conditions")).toBeNull();
    expect(document.querySelector(".ErrorBoundary")).toBeNull();
  });

  it.each(PLACES)(
    "give in %s the long name of one a chance to break before each of its words, in a row whose label wraps",
    (_name, place) => {
      render(place(viewOf("healthy")));

      const row = screen
        .getAllByTestId("capi-details-condition")
        .find(
          (each) => each.querySelector("[data-drawer-item-name]")?.textContent === "ControlPlaneComponentsHealthy",
        ) as HTMLElement;

      expect(row.querySelector("[data-drawer-item-name]")?.innerHTML).toBe(
        "Control<wbr>Plane<wbr>Components<wbr>Healthy",
      );
      expect(row.className.split(" ")).toContain(styles.condition);
    },
  );
});

describe("the events of a KubeadmControlPlane (SPEC-0017, P1, P4)", () => {
  it.each(PLACES)(
    "are around the sections in %s, once: the line of the newest Warning first, and the section last, after the conditions",
    async (_name, place) => {
      const view = viewOf("healthy");
      const { uid, name, namespace } = view.row.object.metadata;

      host.cluster.set("/api/v1/events", {
        items: [
          {
            apiVersion: "v1",
            kind: "Event",
            metadata: { name: "unhealthy", namespace, uid: "uid-of-unhealthy" },
            involvedObject: { kind: KIND, name, uid },
            type: "Warning",
            reason: "ControlPlaneUnhealthy",
            message: "waiting for the control plane",
          },
        ],
        failures: [],
      });
      render(place(view));
      for (let turn = 0; turn < 4; turn++) await act(async () => undefined);

      const lines = screen.getAllByTestId("capi-events-newest-warning");
      const sections = screen.getAllByTestId(EVENTS);
      const root = sections[0].parentElement;

      expect(lines.map((line) => line.textContent)).toEqual(["Newest warning: ControlPlaneUnhealthy"]);
      expect(sections).toHaveLength(1);
      // Around them, at the level of the details, so that neither is inside a section nor in its error boundary.
      expect(["capi-control-plane-details-view", "capi-node-details"]).toContain(root?.getAttribute("data-testid"));
      expect(root?.firstElementChild).toBe(lines[0].parentElement);
      expect(root?.lastElementChild).toBe(sections[0]);
      expect(sectionIds().slice(-2)).toEqual(["capi-details-section-conditions", EVENTS]);
      expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual([
        "waiting for the control plane",
      ]);
    },
  );
});

describe("Status (The details, 2)", () => {
  it.each(PLACES)("says in %s what the project writes of a rollout, nested under its activity", (_name, place) => {
    render(place(viewOf("control-plane-remediating")));

    const messages = screen.getAllByTestId("capi-details-activity-message").map((message) => message.textContent);

    expect(messages.some((message) => /not up-to-date/i.test(message ?? ""))).toBe(true);
    expect(screen.queryByTestId("capi-details-activity-remark")).toBeNull();
    expect(screen.queryByTestId("capi-details-unreachable")).toBeNull();
  });

  it.each(PLACES)("says in %s that nothing of a paused control plane is reconciled, with its form", (_name, place) => {
    render(place(viewOf("paused")));

    const row = within(screen.getByTestId("capi-details-section-status"))
      .getAllByTestId("capi-details-activity-row")
      .find((each) => within(each).queryByTestId("capi-details-pause") !== null) as HTMLElement;

    expect(within(row).getByTestId("capi-details-activity-remark").textContent).toBe(
      "Nothing of this control plane is reconciled meanwhile, its scale and its remediation included.",
    );
    expect(within(row).getByTestId("capi-details-activity-message").textContent).not.toBe("");
  });

  it.each(PLACES)(
    "says in %s, under the mark of a workload cluster that cannot be reached, that the checks keep their last value, and under no other mark",
    (_name, place) => {
      // Paused too, which gives the Status a second mark of freshness.
      const unreachable = changingCluster((cluster) =>
        withSpec(withCondition(cluster, "RemoteConnectionProbe", { status: "False", reason: "ProbeFailed" }), {
          paused: true,
        }),
      );

      render(place(viewOf("healthy", unreachable)));

      const marks = screen.getAllByTestId("capi-details-stale");
      const [mark, ...others] = marks.filter((each) => each.textContent?.includes("Workload cluster unreachable"));

      expect(marks).toHaveLength(2);
      expect(others).toEqual([]);
      expect(within(mark).getByTestId("capi-details-unreachable").textContent).toBe(
        "The checks of etcd and of the components keep their last value for the grace period of the controller.",
      );
      expect(screen.getAllByTestId("capi-details-unreachable")).toHaveLength(1);
    },
  );
});

describe("Place (The details, 1 and 3; P2)", () => {
  it("opens the details of the Cluster from its row, from the owner that it is and from who sets the replicas, and leaves another owner as text", () => {
    const owners = changingPlane((plane) =>
      withMetadata(plane, {
        ownerReferences: [
          { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: HEALTHY, uid: "a", controller: true },
          { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "another", uid: "b" },
          { apiVersion: "example.test/v1", kind: "Cluster", name: HEALTHY, uid: "c" },
        ],
      }),
    );

    render(drawerOf(viewOf("healthy", owners)));

    const inOwners = within(screen.getByTestId("capi-details-owners")).getAllByRole("button");

    expect(inOwners.map((button) => button.textContent)).toEqual([HEALTHY]);
    expect(wordsOf("capi-details-owners")).toContain("Cluster another");
    for (const button of [
      ...inOwners,
      within(screen.getByTestId("capi-control-plane-place-cluster")).getByRole("button"),
      within(screen.getByTestId("capi-control-plane-set-by")).getByRole("button"),
    ]) {
      openCluster.mockClear();
      expect(button.getAttribute("data-capi-opens")).toBe(`cluster:${HEALTHY}/${HEALTHY}`);
      fireEvent.click(button);
      expect(openCluster.mock.calls).toEqual([[HEALTHY, HEALTHY]]);
    }
    expect(openNode).not.toHaveBeenCalled();
  });

  it("says that other Clusters name the control plane too, under the first", () => {
    const [cluster] = ofKind<KubeObject>(fixtureSetWithClass("healthy"), "Cluster");
    const other = withMetadata(structuredClone(cluster), { name: "z-another", uid: "another" });

    render(drawerOf(viewOf("healthy", same, { extra: [other] })));

    expect(within(screen.getByTestId("capi-control-plane-place-cluster")).getByRole("button").textContent).toBe(
      HEALTHY,
    );
    expect(wordsOf("capi-control-plane-place-other-clusters")).toBe(
      "Other Clusters name this control plane too: z-another.",
    );
  });

  const refused = {
    [CLUSTERS]: [{ refused: true, message: "clusters.cluster.x-k8s.io is forbidden" }],
  };

  it.each([
    [
      "no Cluster names it",
      changingCluster((cluster) =>
        withSpec(cluster, { controlPlaneRef: { apiGroup: GROUP, kind: KIND, name: "another" } }),
      ),
      {},
      `No Cluster that the view read in the namespace ${HEALTHY} names this control plane. The name ${HEALTHY} is that of its label cluster.x-k8s.io/cluster-name.`,
    ],
    ["the Clusters are held back after a refusal", same, { failures: refused }, /^Not read\. ./],
  ] as const)(
    "shows the Cluster as the text of its label, with why, while %s, and no button anywhere",
    (_name, change, options, why) => {
      render(drawerOf(viewOf("healthy", change, options)));

      const row = screen.getByTestId("capi-control-plane-place-cluster");

      expect(row.textContent).toContain(HEALTHY);
      expect(wordsOf("capi-control-plane-place-cluster-unread")).toEqual(
        typeof why === "string" ? why : expect.stringMatching(why),
      );
      expect(doors()).toEqual([]);
      if (typeof why !== "string") {
        expect(row.textContent).toContain("clusters.cluster.x-k8s.io is forbidden");
        expect(within(row).getByTestId("capi-control-plane-permission").textContent).toBe(
          "Reading it takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.",
        );
      }
    },
  );

  it("shows the spinner beside the label while the Clusters load, and no button", () => {
    render(drawerOf(viewOf("healthy", same, { pending: [CLUSTERS] })));

    const row = screen.getByTestId("capi-control-plane-place-cluster");

    expect(within(row).getByTestId("capi-details-spinner")).toBeDefined();
    expect(row.textContent).toContain(HEALTHY);
    expect(screen.queryByTestId("capi-control-plane-place-cluster-unread")).toBeNull();
    expect(doors()).toEqual([]);
  });

  const MADE_FROM = "capi-control-plane-place-made-from";
  const OF_GROUP = `A template of ${GROUP}.`;
  const NO_NODE = "The template is no node of this tree.";

  it("opens the template of Made from in its details on the page, with its group in the tooltip, and reads nothing for it (P5, P13)", () => {
    render(drawerOf(viewOf("healthy")));

    const address = `${GROUP}/KubeadmControlPlaneTemplate/${HEALTHY}/quick-start-control-plane`;
    const button = within(screen.getByTestId(MADE_FROM)).getByRole("button");

    expect(rowsOf("capi-control-plane-section-place")[2]).toBe(
      "Made from: KubeadmControlPlaneTemplate quick-start-control-plane",
    );
    expect(button.textContent).toBe("KubeadmControlPlaneTemplate quick-start-control-plane");
    expect(button.getAttribute("aria-label")).toBe("Open KubeadmControlPlaneTemplate quick-start-control-plane");
    expect(button.getAttribute("data-capi-opens")).toBe(`control-plane:${address}`);
    expect(tooltipOf(MADE_FROM)).toEqual([OF_GROUP]);
    expect(viewHost.openControlPlane).not.toHaveBeenCalled();

    fireEvent.click(button);
    const [group, kind, namespace, name] = address.split("/");
    expect(viewHost.openControlPlane.mock.calls).toEqual([[{ group, kind, namespace, name }]]);
    expect(host.navigate).not.toHaveBeenCalled();
  });

  it("says Made from as text in the tree, that it is no node of it, and where it opens (P5)", () => {
    const { unmount } = render(viewOf("healthy").tree());

    expect(within(screen.getByTestId(MADE_FROM)).queryByRole("button")).toBeNull();
    expect(within(screen.getByTestId(MADE_FROM)).queryByRole("link")).toBeNull();
    expect(tooltipOf(MADE_FROM)).toEqual([
      OF_GROUP,
      NO_NODE,
      'It opens from the details of the control plane on the page "Control Planes".',
    ]);
    unmount();

    // A template of another kind, which no page opens.
    const other = changingPlane((plane) =>
      withMetadata(plane, {
        annotations: { [`${CLONED_FROM}-groupkind`]: "SomeTemplate.example.test", [`${CLONED_FROM}-name`]: "some" },
      }),
    );

    render(viewOf("healthy", other).tree());
    expect(tooltipOf(MADE_FROM)).toEqual(["A template of example.test.", NO_NODE]);
  });

  it("says Made from as text on the page, with why, while the view does not know the Cluster or the class (P13)", () => {
    const unknown = "The template is in the namespace of the class of its Cluster, which this view does not know.";
    const noTopology = changingCluster((cluster) => withSpec(cluster, { topology: undefined }));
    const { unmount } = render(drawerOf(viewOf("healthy", same, { pending: [CLUSTERS] })));

    expect(within(screen.getByTestId(MADE_FROM)).queryByRole("button")).toBeNull();
    expect(tooltipOf(MADE_FROM).slice(0, 2)).toEqual([OF_GROUP, unknown]);
    unmount();

    render(drawerOf(viewOf("healthy", noTopology)));
    expect(within(screen.getByTestId(MADE_FROM)).queryByRole("button")).toBeNull();
    expect(tooltipOf(MADE_FROM)).toEqual([OF_GROUP, "The Cluster of this control plane names no class."]);
  });

  it("gives a template with no group no tooltip on the page, and a control plane that names none no row", () => {
    const annotated = (annotations: Record<string, string>) =>
      viewOf(
        "healthy",
        changingPlane((plane) => withMetadata(plane, { annotations })),
      );
    const { unmount } = render(
      drawerOf(annotated({ [`${CLONED_FROM}-groupkind`]: "SomeTemplate", [`${CLONED_FROM}-name`]: "some" })),
    );

    expect(rowsOf("capi-control-plane-section-place")[2]).toBe("Made from: SomeTemplate some");
    expect(tooltipOf("capi-control-plane-place-made-from")).toEqual([]);
    unmount();

    const bare = annotated({});

    for (const [, place] of PLACES) {
      const { unmount: close } = render(place(bare));

      expect(screen.queryByTestId("capi-control-plane-place-made-from")).toBeNull();
      expect(screen.getByTestId("capi-control-plane-place-topology")).toBeDefined();
      close();
    }
  });
});

describe("a control plane that the Cluster of its tree does not name (P2, P5)", () => {
  it("says in both places that who sets its replicas is not read, with why, and is no button", () => {
    const view = viewOf(
      "healthy",
      changingCluster((cluster) =>
        withSpec(cluster, { controlPlaneRef: { apiGroup: GROUP, kind: KIND, name: "another" } }),
      ),
    );

    for (const [name, place] of PLACES) {
      const { unmount } = render(place(view));
      const setBy = screen.getByTestId("capi-control-plane-set-by");

      expect(setBy.textContent, name).toContain("Not read.");
      expect(wordsOf("capi-control-plane-section-replicas"), name).toContain(
        `No Cluster that the view read in the namespace ${HEALTHY} names this control plane.`,
      );
      expect(within(setBy).queryByRole("button"), name).toBeNull();
      unmount();
    }
  });
});

describe("Members (The details, 5; P10, P11)", () => {
  const REMEDIATING = "control-plane-remediating";
  const PROVISIONING = "provisioning";
  const inMembers = (testId: string) => within(screen.getByTestId(MEMBERS)).getAllByTestId(testId);

  it("say of a control plane with an external etcd that it does not manage it, with no column of etcd", () => {
    render(drawerOf(viewOf("control-plane-external-etcd")));

    expect(screen.getByTestId("capi-control-plane-members-etcd").textContent).toContain(
      "not managed by this control plane",
    );
    expect(inMembers("capi-control-plane-member")[0].children).toHaveLength(6);
  });

  it("open the details of the Machine that a message of the control plane names, in every section that shows one, and leave as text a Machine that is not there", () => {
    const view = viewOf(REMEDIATING);
    const { namespace = "", name = "" } = view.row.object.metadata;
    const named = `${name}-v5j8k`;
    const buttonsIn = (testId: string) =>
      within(screen.getByTestId(testId))
        .queryAllByRole("button")
        .filter((button) => button.textContent === named);
    const { unmount } = render(drawerOf(view));

    for (const part of [
      "capi-details-section-status",
      "capi-control-plane-members-etcd",
      "capi-control-plane-members-components",
      "capi-details-section-conditions",
    ]) {
      const [button] = buttonsIn(part);

      expect(button?.getAttribute("data-capi-opens"), part).toBe(`machine:${namespace}/${named}`);
      viewHost.openMachine.mockClear();
      fireEvent.click(button);
      expect(viewHost.openMachine.mock.calls, part).toEqual([[namespace, named]]);
    }
    unmount();

    const renamed = changing("Machine", (machine) =>
      machine.metadata.name === named ? withMetadata(machine, { name: "another" }) : machine,
    );

    render(drawerOf(viewOf(REMEDIATING, renamed)));
    expect(wordsOf("capi-details-section-conditions")).toContain(named);
    expect(buttonsIn("capi-details-section-conditions")).toEqual([]);
  });

  it("open the page of the Machines with this control plane from the count, by its group, its kind, its namespace and its name", () => {
    const view = viewOf(REMEDIATING);
    const { namespace, name } = view.row.object.metadata;

    render(drawerOf(view));
    expect(screen.getByTestId("capi-control-plane-open-machines").getAttribute("aria-label")).toBe(
      `Open the 3 Machines of KubeadmControlPlane ${name}`,
    );
    fireEvent.click(screen.getByTestId("capi-control-plane-open-machines"));
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([[{ group: GROUP, kind: KIND, namespace, name }]]);
  });

  it("evaluate the model of a member again at the time that its result names, and no more once the control plane is gone", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
    vi.setSystemTime(CAPTURE);

    const view = viewOf(PROVISIONING);
    const { rerender } = render(drawerOf(view));
    const next = controlPlaneDetailsOf({ ...view, now: CAPTURE, memo: new StatusMemo() }).nextChange;
    const tone = () => inMembers("capi-control-plane-member-activity")[0].getAttribute("data-tone");
    const before = tone();

    if (next === undefined) throw new Error("The member of provisioning names no time");
    // The time alone passes, and no tick of the clock of the details falls in the last instant.
    act(() => vi.advanceTimersByTime(next - CAPTURE - 1));
    expect(tone()).toBe(before);
    act(() => vi.advanceTimersByTime(1));
    expect(tone()).not.toBe(before);

    const { namespace = "", name = "" } = view.row.object.metadata;
    const address = { state: "object", group: GROUP, kind: KIND, namespace, name } as const;

    rerender(drawerOf(view, { state: "not-found", address }));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(inMembers("capi-control-plane-member")).toHaveLength(1);
    expect(vi.getTimerCount()).toBe(0);
  });

  it("show in the tree the result of the node of a member, and select that node from its name", () => {
    const view = viewOf(REMEDIATING);
    const names = machinesOf(REMEDIATING, view.row.object as unknown as KubeObjectData);
    const healthOf = (name: string) => {
      const row = inMembers("capi-control-plane-member").find(
        (each) => within(each).getByTestId("capi-control-plane-member-name").textContent === name,
      );

      if (row === undefined) throw new Error(`No row of ${name}`);
      return within(row).getByTestId("capi-control-plane-member-health").textContent;
    };
    const broken = names.find((name) => name.endsWith("v5j8k")) ?? "";
    const sound = names.find((name) => name !== broken) ?? "";
    let given: NodeStatus | undefined;

    // The tree has for the sound member the result of the broken one, unlike that of its row on the page.
    render(
      view.tree(TREE_LINKS, (id, status) => {
        if (id === machineNode(broken)) given = status;
        return status;
      }),
    );
    expect([healthOf(sound), healthOf(broken)]).toEqual(["Healthy", "Unhealthy"]);
    cleanup();
    render(view.tree(TREE_LINKS, (id, status) => (id === machineNode(sound) ? given : status)));
    expect([healthOf(sound), healthOf(broken)]).toEqual(["Unhealthy", "Unhealthy"]);

    fireEvent.click(within(screen.getByTestId(MEMBERS)).getByRole("button", { name: `Open Machine ${sound}` }));
    expect(openNode.mock.calls).toEqual([[machineNode(sound)]]);
  });

  it("show in the tree a member that has no node there as text, with the answer of the model at the time of now", () => {
    const view = viewOf(PROVISIONING);
    const { members, nextChange: next } = controlPlaneDetailsOf({ ...view, now: CAPTURE, memo: new StatusMemo() });
    const [member] = members.members;
    const without = () => view.tree(TEXT_LINKS, (id, status) => (id === member.node ? undefined : status));
    const tone = () => inMembers("capi-control-plane-member-activity")[0].getAttribute("data-tone");

    if (next === undefined) throw new Error("The member of provisioning names no time");
    render(without());
    expect(inMembers("capi-control-plane-member-name")[0].textContent).toBe(member.name);
    expect(within(screen.getByTestId(MEMBERS)).queryAllByRole("button")).toEqual([]);

    const before = tone();

    cleanup();
    vi.setSystemTime(next);
    render(without());
    expect(tone()).not.toBe(before);
  });
});

describe("Versions (The details, 8)", () => {
  it("labels as deprecated the version of status.version, shown while status.versions is empty, and no other", () => {
    const view = viewOf(
      "healthy",
      changingPlane((plane) => withStatus(plane, { versions: undefined, version: "v1.36.4" })),
    );

    for (const [, place] of PLACES) {
      const { unmount } = render(place(view));

      expect(wordsOf("capi-control-plane-version-reported")).toBe("Reportedv1.36.4deprecated");
      unmount();
    }
    render(drawerOf(viewOf("healthy")));
    expect(wordsOf("capi-control-plane-version-reported")).not.toContain("deprecated");
  });
});

describe("Template (The details, 10)", () => {
  const TEMPLATE = `${HEALTHY}-rclml`;

  it("links the template of the infrastructure machines to the details of the host on the page, and to its node in the tree", () => {
    const view = viewOf("healthy");
    const { unmount } = render(drawerOf(view));
    const link = within(screen.getByTestId("capi-control-plane-infrastructure-reference")).getByRole("link");

    expect(link.textContent).toBe(TEMPLATE);
    expect(link.getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent(`/apis/test/DevMachineTemplate/${HEALTHY}/${TEMPLATE}`)}`,
    );
    unmount();

    render(view.tree());

    const reference = screen.getByTestId("capi-control-plane-infrastructure-reference");

    expect(within(reference).queryByRole("link")).toBeNull();
    fireEvent.click(within(reference).getByRole("button"));
    expect(openNode.mock.calls).toEqual([[`${TEMPLATES}/${TEMPLATE}`]]);

    // The Cluster whose topology sets the replicas is the root of the tree.
    fireEvent.click(within(screen.getByTestId("capi-control-plane-set-by")).getByRole("button"));
    expect(openNode).toHaveBeenLastCalledWith(`${CLUSTERS}/${HEALTHY}`);
    expect(openCluster).not.toHaveBeenCalled();
  });

  it.each([
    ["refused, with the message and the permission", "refused"],
    ["not found in the namespace, which was read", "gone"],
    ["of a kind whose definition was refused", "definition"],
  ])(
    "shows a template that is %s as text with why on the page, and in the tree as the button of its node",
    (_name, how) => {
      const failures = {
        [TEMPLATES]: [{ refused: true, message: "devmachinetemplates is forbidden" }],
      };
      const unread = { state: "unresolved", reason: "definition-refused", plural: undefined } as unknown;
      const view = viewOf(
        "healthy",
        how === "gone"
          ? changingPlane((plane) => {
              const { machineTemplate } = plane.spec as Record<string, any>;
              const spec = { infrastructureRef: { ...machineTemplate.spec.infrastructureRef, name: "gone" } };

              return withSpec(plane, { machineTemplate: { ...machineTemplate, spec } });
            })
          : same,
        how === "refused"
          ? { failures }
          : how === "definition"
            ? { resolutions: { [TEMPLATES]: unread as ResolvedReference } }
            : {},
      );
      const words = {
        refused: "Not read. Its kind could not be read in the namespace of the Cluster.",
        gone: "No such object is in the namespace of the Cluster.",
        definition:
          "Not read. Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions.k8s.io, for that definition.",
      }[how];

      const { unmount } = render(drawerOf(view));
      const row = screen.getByTestId("capi-control-plane-infrastructure");

      expect(within(row).queryByRole("link")).toBeNull();
      expect(within(row).queryByRole("button")).toBeNull();
      expect(wordsOf("capi-control-plane-infrastructure-reference-unread")).toBe(words);
      if (how === "refused") {
        expect(row.textContent).toContain("devmachinetemplates is forbidden");
        expect(within(row).getByTestId("capi-control-plane-permission").textContent).toContain(
          "devmachinetemplates of infrastructure.cluster.x-k8s.io",
        );
      }
      unmount();

      // The tree holds a node for a reference that it did not read, whose own details say why (SPEC-0005, P12).
      render(view.tree());
      expect(
        within(screen.getByTestId("capi-control-plane-infrastructure"))
          .getByRole("button")
          .getAttribute("data-capi-opens"),
      ).toBe(`node:${TEMPLATES}/${how === "gone" ? "gone" : TEMPLATE}`);
    },
  );

  it.each(PLACES)(
    "nests in %s the message of a ScalingUp that is False under the template, and says none of one with no message",
    (_name, place) => {
      const message = "Scaling up would be blocked because DevMachineTemplate does not exist";
      const held = viewOf(
        "healthy",
        changingPlane((plane) => withCondition(plane, "ScalingUp", { status: "False", message })),
      );
      const { unmount } = render(place(held));

      expect(
        within(screen.getByTestId("capi-control-plane-infrastructure")).getByTestId(
          "capi-control-plane-infrastructure-message",
        ).textContent,
      ).toBe(message);
      unmount();

      render(place(viewOf("healthy")));
      expect(screen.queryByTestId("capi-control-plane-infrastructure-message")).toBeNull();
    },
  );

  it.each(PLACES)(
    "has in %s no row Infrastructure for a control plane that names no template, and N/A over the message of a ScalingUp that is False",
    (_name, place) => {
      const message = "Scaling up would be blocked because DevMachineTemplate does not exist";
      const unnamed: Change = (plane) => {
        const { machineTemplate } = plane.spec as Record<string, any>;

        return withSpec(plane, { machineTemplate: { ...machineTemplate, spec: {} } });
      };
      const { unmount } = render(place(viewOf("healthy", changingPlane(unnamed))));

      expect(rowsOf("capi-control-plane-section-template")).toContain("Kubeadm configuration: not shown");
      expect(screen.queryByTestId("capi-control-plane-infrastructure")).toBeNull();
      unmount();

      render(
        place(
          viewOf(
            "healthy",
            changingPlane((plane) => withCondition(unnamed(plane), "ScalingUp", { status: "False", message })),
          ),
        ),
      );
      expect(rowsOf("capi-control-plane-section-template")).toContain(`Infrastructure: N/A${message}`);
      expect(screen.queryByTestId("capi-control-plane-infrastructure-reference")).toBeNull();
    },
  );

  it.each(PLACES)(
    "says in %s the words of a KubeadmControlPlane after its readiness gates and its taints, and the limit of the Node deletion of a Machine where none is set",
    (_name, place) => {
      const written = changingPlane((plane) => {
        const { machineTemplate } = plane.spec as Record<string, any>;
        const spec = {
          infrastructureRef: machineTemplate.spec.infrastructureRef,
          readinessGates: [{ conditionType: "Backed" }],
          taints: [{ key: "dedicated", effect: "NoSchedule", propagation: "Always" }],
        };

        return withSpec(plane, { machineTemplate: { ...machineTemplate, spec } });
      });

      render(place(viewOf("healthy", written)));

      expect(rowsOf("capi-control-plane-section-template")).toEqual(
        expect.arrayContaining([
          "Node deletion: not set: a Machine takes 10s when it is created",
          `Readiness gates: Backed, polarity Positive${CONTROL_PLANE_DETAIL_WORDS.gatesNote}`,
          `Taints: dedicated, effect NoSchedule, propagation Always${MACHINE_DETAIL_WORDS.taintsNote}.`,
        ]),
      );
    },
  );

  it.each(PLACES)("shows in %s the names of the Machines where the control plane sets them", (_name, place) => {
    const naming = "{{ .kubeadmControlPlane.name }}-{{ .random }}";
    const { unmount } = render(
      place(
        viewOf(
          "healthy",
          changingPlane((plane) => withSpec(plane, { machineNaming: { template: naming } })),
        ),
      ),
    );

    expect(rowsOf("capi-control-plane-section-template").slice(-3)).toEqual([
      `Infrastructure: DevMachineTemplate ${TEMPLATE}`,
      `Machine names: ${naming}`,
      "Kubeadm configuration: not shown",
    ]);
    expect(tooltipOf("capi-control-plane-machine-names")).toEqual([CONTROL_PLANE_DETAIL_WORDS.machineNamesNote]);
    unmount();

    render(place(viewOf("healthy")));
    expect(screen.queryByTestId("capi-control-plane-machine-names")).toBeNull();
  });
});

// Texts of a kubeadm configuration: of a file, of a user, of a command and of an extra argument.
const MARKED = ["marked-content-of-a-file", "marked-hash-of-a-password", "marked-command", "marked-extra-argument"];

// The control plane of healthy with those texts in its kubeadm configuration, and in the annotation and the managed
// fields that copy it.
function markedView(): View {
  const kubeadmConfigSpec = {
    files: [{ path: "/etc/kubernetes/some-file", content: MARKED[0] }],
    users: [{ name: "some-user", passwd: MARKED[1] }],
    preKubeadmCommands: [MARKED[2]],
  };

  return viewOf(
    "healthy",
    changingPlane((plane) =>
      withMetadata(withSpec(plane, { kubeadmConfigSpec }), {
        annotations: {
          ...plane.metadata.annotations,
          "kubectl.kubernetes.io/last-applied-configuration": JSON.stringify({ spec: { kubeadmConfigSpec } }),
        },
        // The API server names an extra argument by its name and its value in the managed fields.
        managedFields: [
          {
            manager: "kubectl",
            operation: "Apply",
            fieldsV1: { "f:spec": { [`k:{"name":"a","value":"${MARKED[3]}"}`]: {} } },
          },
        ],
      }),
    ),
  );
}

describe("the kubeadm configuration, never shown (P4, Safety)", () => {
  it.each(PLACES)(
    "leaves no text of it in %s, nor of the annotation and the managed fields that copy it, tooltips included",
    (_, place) => {
      const view = markedView();

      render(place(view));

      const shown = document.documentElement.outerHTML;

      for (const text of [MARKED[0], MARKED[3]]) expect(JSON.stringify(view.row.object)).toContain(text);
      expect(wordsOf("capi-control-plane-kubeadm-configuration")).toContain("not shown");
      for (const text of MARKED) expect(shown).not.toContain(text);
      expect(screen.getByTestId("capi-details-managed-fields").textContent).toContain("kubectl: Apply");
    },
  );
});

describe("an error in one section (P5; SPEC-0004, P15)", () => {
  // Makes the row of a name, or of a test id, throw as it renders, until the function that it gives is called or the
  // case ends.
  function breakRow(broken: string, message: string): () => void {
    const item = Renderer.Component.DrawerItem;
    const draw = item.getMockImplementation();
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const restore = () => {
      if (draw !== undefined) item.mockImplementation(draw);
    };

    onTestFinished(() => {
      restore();
      written.mockRestore();
    });
    item.mockImplementation((props) => {
      if (props.name === broken || props["data-testid"] === broken) throw new Error(message);
      return draw?.(props) ?? null;
    });
    return restore;
  }

  const at = (resourceVersion: string) =>
    viewOf(
      "healthy",
      // Each reading of the set gives new identities, and the Members are drawn again for a Machine of another one.
      (object) => {
        if (object.kind === KIND) return withMetadata(object, { uid: "the-plane", resourceVersion });
        return object.kind === "Machine" ? withMetadata(object, { uid: `of-${object.metadata.name}` }) : object;
      },
    );

  it.each([
    ["capi-details-section-metadata", "capi-details-namespace"],
    ["capi-details-section-status", "Rests on"],
    ["capi-control-plane-section-place", "Made from"],
    ["capi-control-plane-section-replicas", "Desired"],
    [MEMBERS, "Components"],
    ["capi-control-plane-section-rollout", "Strategy"],
    ["capi-control-plane-section-remediation", "Max retries"],
    ["capi-control-plane-section-versions", "Wanted"],
    ["capi-control-plane-section-certificates", "Threshold"],
    ["capi-control-plane-section-template", "Kubeadm configuration"],
    ["capi-details-section-conditions", "capi-details-condition"],
  ])(
    "shows the error view of the host in the place of %s alone in the drawer, and draws it again once the control plane has a new resourceVersion",
    (id, broken) => {
      const restore = breakRow(broken, "the section broke");
      const failed = () => screen.queryAllByText("Error: the section broke").map((view) => view.className);
      const { rerender } = render(drawerOf(at("1")));

      expect(failed()).toEqual(["ErrorBoundary"]);
      expect(sectionIds()).toEqual([...ON_PAGE.filter((each) => each !== id), EVENTS]);

      restore();
      // What made it fail is gone: the error stays at the same version of the control plane, and not at a new one.
      rerender(drawerOf(at("1")));
      expect(failed()).toEqual(["ErrorBoundary"]);
      rerender(drawerOf(at("2")));
      expect(failed()).toEqual([]);
      expect(sectionIds()).toEqual([...ON_PAGE, EVENTS]);
    },
  );

  it.each([
    [MEMBERS, "Components"],
    ["capi-control-plane-section-rollout", "Strategy"],
    ["capi-control-plane-section-remediation", "Max retries"],
    ["capi-control-plane-section-certificates", "Threshold"],
  ])(
    "draws %s again once a Machine that it names changes or goes, at the same resourceVersion of the control plane",
    (id, broken) => {
      const set = "control-plane-remediating";
      // The last of the three members: any of them counts, and not the first alone.
      const last = `freelens-capi-${set}-r8m2q-v5j8k`;
      const machinesAt = (resourceVersion: string, gone = false) =>
        viewOf(set, (object) => {
          const { name } = object.metadata;

          if (object.kind === KIND) return withMetadata(object, { uid: "the-plane", resourceVersion: "1" });
          if (object.kind !== "Machine") return object;
          if (name !== last) return withMetadata(object, { uid: `of-${name}`, resourceVersion: "1" });
          // One that no control plane controls any more is no member.
          return withMetadata(object, { uid: `of-${name}`, resourceVersion, ...(gone ? { ownerReferences: [] } : {}) });
        });
      const failed = () => screen.queryAllByText("Error: the member broke").map((view) => view.className);

      for (const [changed, count] of [
        [machinesAt("2"), 3],
        [machinesAt("1", true), 2],
      ] as const) {
        const restore = breakRow(broken, "the member broke");
        const { rerender, unmount } = render(drawerOf(machinesAt("1")));

        restore();
        rerender(drawerOf(machinesAt("1")));
        expect(failed()).toEqual(["ErrorBoundary"]);
        rerender(drawerOf(changed));
        expect(failed()).toEqual([]);
        expect(screen.getByTestId(id)).toBeDefined();
        expect(within(screen.getByTestId(MEMBERS)).queryAllByTestId("capi-control-plane-member")).toHaveLength(count);
        unmount();
      }
    },
  );

  it("shows it in the place of the rows Topology and Made from of the node in the tree alone, and draws them again at a new resourceVersion", () => {
    const restore = breakRow("Topology", "the topology broke");
    const failed = () => screen.queryAllByText("Error: the topology broke").map((view) => view.className);
    const { rerender } = render(at("1").tree());

    expect(failed()).toEqual(["ErrorBoundary"]);
    expect(screen.queryByTestId("capi-control-plane-place-made-from")).toBeNull();
    expect(sectionIds()).toEqual(["capi-node-section-metadata", "capi-node-section-place", ...SHARED, EVENTS]);

    restore();
    rerender(at("1").tree());
    expect(failed()).toEqual(["ErrorBoundary"]);
    rerender(at("2").tree());
    expect(failed()).toEqual([]);
    expect(screen.getByTestId("capi-control-plane-place-made-from")).toBeDefined();
  });
});

// The places that no list of the page serves (P15; SPEC-0004, P16, P31): the drawer over stores of its own, for a
// namespace that the page does not read, and the panel in the details of the host, from the reads of the page of the
// control planes that is mounted or from stores of its own.

async function settle() {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
}

const addressOf = (view: View, name = view.row.object.metadata.name ?? "") =>
  ({ state: "object", group: GROUP, kind: KIND, namespace: view.row.object.metadata.namespace ?? "", name }) as const;

// The drawer of the page over stores of its own, at the address of the control plane of a view or at another name.
function ownDrawerOf(view: View, name?: string) {
  const address = addressOf(view, name);
  const drawer = drawerOf(view, { state: "own", address, kinds: KUBEADM_CONTROL_PLANE_VIEW_KINDS });

  return { ...drawer, props: { ...drawer.props, address } } as typeof drawer;
}

// The panel, given the object that the host holds.
function panelOf(view: View, object: KubeObjectData = view.row.object) {
  return <ControlPlanePanel object={object as unknown as KubeadmControlPlane} {...viewHost} />;
}

const OWN_PLACES = [
  ["the drawer over stores of its own", ownDrawerOf],
  ["the panel in the details of the host", (view: View) => panelOf(view)],
] as const;

const refusedAnswer = (resource: string, namespace: string) =>
  new Error(`Failed to load the ${resource}`, {
    cause: { kind: "Status", code: 403, message: `${resource} is forbidden in the namespace "${namespace}"` },
  });

// A cluster that holds the objects of a view and serves their kinds, those of the tree among them, so that a store that
// a view does not build is one that it chose not to build; with the kinds that it refuses to list.
function serveObjects(view: View, refused: readonly string[] = []) {
  const { namespace = "" } = view.row.object.metadata;

  serve(undefined, [...DEFINITIONS, ...DEV_DEFINITIONS]);
  for (const api of Object.values(TREE_APIS)) host.registerApi(api);
  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS)]) {
    host.cluster.set(api.apiBase, {
      items: view.held.filter((object) => object.kind === api.kind),
      failures: refused.includes(api.kind)
        ? [{ namespace, error: refusedAnswer(api.apiResource ?? "", namespace) }]
        : [],
    });
  }
}

interface BuiltStore {
  readonly api: { readonly kind?: string; readonly apiBase: string };
  readonly items: { replace(items: readonly unknown[]): void };
  readonly loadAll: ReturnType<typeof vi.fn>;
  readonly subscribe: ReturnType<typeof vi.fn>;
  failReload(error: Error): void;
}

// The stores that the views built since a number of them, without those of the read of the providers of the frame.
const builtSince = (built: number) => withoutProvidersRead(host.builtStores.slice(built)) as BuiltStore[];

function builtOf(kind: string): BuiltStore {
  const found = (host.builtStores as BuiltStore[]).filter(({ api }) => api.kind === kind).at(-1);

  if (found === undefined) throw new Error(`No store of ${kind}`);
  return found;
}

// What the page of the control planes publishes over the objects of a view.
function sourceOf({ index, kinds = new Map() }: View, reads: ReadsState = index.objects.reads): ControlPlaneSource {
  const kind = (kind: string, group: string, key: string | undefined): KindDescriptor & { key: string } => ({
    kind,
    noun: `${kind}s`,
    // Those of the KubeadmControlPlanes on their page, where the notice of the list says a load of them that failed.
    feeds: kind === KIND ? "kubeadm-control-planes" : "machines",
    group,
    resource: `${kind.toLowerCase()}s`,
    key: key ?? "",
  });
  const { clusters, controlPlanes, machines, healthChecks } = index.objects;

  return {
    reads,
    definitions: undefined as unknown as ControlPlaneSource["definitions"],
    clusters: () => clusters as ReturnType<ControlPlaneSource["clusters"]>,
    objects: () => index.objects,
    index: () => index,
    kinds: () => [
      kind("Cluster", "cluster.x-k8s.io", clusters?.key),
      kind(KIND, GROUP, controlPlanes.get(`${GROUP}/${KIND}`)?.key),
      kind("Machine", "cluster.x-k8s.io", machines.key),
      kind("MachineHealthCheck", "cluster.x-k8s.io", healthChecks.key),
    ],
    controlPlanes: () => controlPlanes,
    providerObjects: () => kinds,
  };
}

// Publishes the reads of a mounted page until the function that it gives is called, or until the case ends.
function published(source: Parameters<typeof publishPageSource>[0]): () => void {
  const withdraw = publishPageSource(source);

  onTestFinished(withdraw);
  return withdraw;
}

// The panel over the reads of the page of the control planes, which is mounted until the case ends.
function panelOverPage(view: View) {
  published(sourceOf(view));
  return panelOf(view);
}

// Takes out the lines of the read of the providers of the frame, which a view with stores of its own holds and the
// drawer of these cases does not: they are no word of the object.
function withoutProvidersLines() {
  for (const line of document.querySelectorAll('[data-testid^="capi-details-providers"]')) line.remove();
}

describe("the shared sections over stores of their own and in the panel (P5, P15; SPEC-0004, P16, P31)", () => {
  it.each([
    "healthy",
    "control-plane-remediating",
    "control-plane-external-etcd",
    "machine-states",
    "no-status",
    "deleting",
    "without-topology",
    "health-check-states",
    "bootstrap-content",
  ])(
    "are for the control plane of %s those of the drawer of the page and of the node of the tree, with the links of the page, the panel without the metadata",
    async (state) => {
      // With the read of the providers of a frame that holds no Deployment of theirs, as that of the views over stores of
      // their own is here.
      const view = viewOf(state, same, { providers: READ_NO_DEPLOYMENT });
      const { namespace, name } = addressOf(view);
      // A control plane with no status has no section Conditions.
      const hasConditions = ofKind(fixtureSetWithClass(state), KIND).some(
        ({ status }) => ((status as { conditions?: unknown[] } | undefined)?.conditions ?? []).length > 0,
      );
      const onPage = hasConditions ? ON_PAGE : ON_PAGE.slice(0, -1);
      const shown = () => {
        withoutProvidersLines();
        return onPage.filter((id) => SHARED.includes(id)).map((id) => wordsOf(id));
      };
      // What the buttons under the metadata open, in their order.
      const targets = () =>
        opened(
          [...document.querySelectorAll("[data-capi-opens]")].filter(
            (button) => button.closest(`[data-testid="${ON_PAGE[0]}"]`) === null,
          ),
        );
      const madeFromButtons = () => {
        const madeFrom = screen.queryByTestId("capi-control-plane-place-made-from");

        return madeFrom === null ? 0 : within(madeFrom).queryAllByRole("button").length;
      };
      const page = render(drawerOf(view));

      await settle();

      const words = shown();
      const place = wordsOf("capi-control-plane-section-place");
      const doorsOfPage = targets();
      const hasMembers = machinesOf(state, view.row.object).length > 0;

      expect(doorsOfPage.some((door) => door?.startsWith(`cluster:${namespace}/`))).toBe(true);
      expect(doorsOfPage.includes(`owner:${GROUP}/${KIND}/${namespace}/${name}`)).toBe(hasMembers);
      expect(hasConditions).toBe(state !== "no-status");
      expect(sectionIds()).toEqual([...onPage, EVENTS]);
      // The template that it was made from, whose namespace every read below knows by the class of the Cluster (P13).
      expect(doorsOfPage.filter((door) => door?.startsWith("control-plane:"))).toEqual(madeFromDoors(view));
      expect(madeFromButtons()).toBe(madeFromDoors(view).length);
      page.unmount();

      // The panel from the reads of the page that is mounted.
      const withdraw = published(sourceOf(view));
      const panel = render(panelOf(view));

      await settle();
      expect(sectionIds()).toEqual(onPage.slice(1));
      expect(shown()).toEqual(words);
      expect(wordsOf("capi-control-plane-section-place")).toBe(place);
      expect(targets()).toEqual(doorsOfPage);
      expect(madeFromButtons()).toBe(madeFromDoors(view).length);
      panel.unmount();
      withdraw();

      serveObjects(view);
      for (const [, ownPlace] of OWN_PLACES) {
        const own = render(ownPlace(view));

        await settle();
        expect(sectionIds()).toEqual(ownPlace === ownDrawerOf ? [...onPage, EVENTS] : onPage.slice(1));
        expect(shown()).toEqual(words);
        expect(wordsOf("capi-control-plane-section-place")).toBe(place);
        expect(targets()).toEqual(doorsOfPage);
        expect(madeFromButtons()).toBe(madeFromDoors(view).length);
        own.unmount();
      }

      render(view.tree());
      expect(shown()).toEqual(words);
      expect(madeFromButtons()).toBe(0);
      expect(screen.queryByTestId("capi-control-plane-open-machines")).toBeNull();
    },
  );

  it("open from the panel the details of the Cluster and of a member, and the page of the Machines with this control plane", async () => {
    const view = viewOf("healthy");
    const { group, kind, namespace, name } = addressOf(view);
    const [member] = machinesOf("healthy", view.row.object);

    serveObjects(view);
    render(panelOf(view));
    await settle();

    fireEvent.click(within(screen.getByTestId("capi-control-plane-place-cluster")).getByRole("button"));
    expect(viewHost.openCluster.mock.calls).toEqual([[HEALTHY, HEALTHY]]);
    fireEvent.click(screen.getByTestId("capi-control-plane-open-machines"));
    expect(viewHost.openOwnedMachines.mock.calls).toEqual([[{ group, kind, namespace, name }]]);
    fireEvent.click(
      within(within(screen.getByTestId(MEMBERS)).getByTestId("capi-control-plane-member-name")).getByRole("button"),
    );
    expect(viewHost.openMachine.mock.calls).toEqual([[namespace, member]]);
  });

  it.each([...OWN_PLACES, ["the panel over the reads of the page", panelOverPage] as const])(
    "open from %s the template that the control plane was made from, in the namespace of the class that the Cluster of its reads names, and read nothing of it (P13)",
    async (_name, place) => {
      const view = viewOf(
        "healthy",
        changingCluster((cluster) => {
          const { topology } = cluster.spec as { topology: { classRef: object } };

          return withSpec(cluster, {
            topology: { ...topology, classRef: { ...topology.classRef, namespace: "some-classes" } },
          });
        }),
      );
      const built = host.builtStores.length;

      serveObjects(view);
      render(place(view));
      await settle();

      const button = within(screen.getByTestId("capi-control-plane-place-made-from")).getByRole("button");

      expect(button.getAttribute("aria-label")).toBe("Open KubeadmControlPlaneTemplate quick-start-control-plane");
      fireEvent.click(button);
      expect(viewHost.openControlPlane.mock.calls).toEqual([
        [
          {
            group: GROUP,
            kind: "KubeadmControlPlaneTemplate",
            namespace: "some-classes",
            name: "quick-start-control-plane",
          },
        ],
      ]);
      expect(builtSince(built).map(({ api }) => api.kind)).not.toContain("KubeadmControlPlaneTemplate");
    },
  );

  it.each(OWN_PLACES)(
    "leave no text of the kubeadm configuration in %s, nor of the annotation and the managed fields that copy it (P4, Safety)",
    async (_name, place) => {
      const view = markedView();

      serveObjects(view);
      render(place(view));
      await settle();

      for (const text of [MARKED[0], MARKED[3]]) expect(JSON.stringify(view.row.object)).toContain(text);
      expect(wordsOf("capi-control-plane-kubeadm-configuration")).toContain("not shown");
      for (const text of MARKED) expect(document.documentElement.outerHTML).not.toContain(text);
      // The metadata over the panel are those of the host, which the extension does not draw.
      expect(screen.queryAllByTestId("capi-details-managed-fields").map(({ textContent }) => textContent)).toEqual(
        place === ownDrawerOf ? [expect.stringContaining("kubectl: Apply")] : [],
      );
    },
  );

  // The KubeadmControlPlane of that set holds a marked text at every place of its kubeadm configuration that takes one
  // (SPEC-0014, P3).
  it.each([...PLACES, ...OWN_PLACES])(
    "leave none of the marked texts of bootstrap-content in %s, tooltips included (P4, Safety)",
    async (_name, place) => {
      const view = viewOf("bootstrap-content");

      serveObjects(view);
      render(place(view));
      await settle();

      expect(new Set(JSON.stringify(view.row.object).match(/never-shown-[a-z0-9-]+/g)).size).toBeGreaterThan(30);
      expect(wordsOf("capi-control-plane-kubeadm-configuration")).toContain("not shown");
      expect(document.documentElement.outerHTML).not.toContain("never-shown-");
    },
  );
});

describe("the events over stores of their own and in the panel (SPEC-0017, P1, P7)", () => {
  it.each([...OWN_PLACES.map(([name, place]) => [name, place, place === ownDrawerOf ? 1 : 0] as const)])(
    "are around the sections in %s as many times as its place has them, the panel none, which reads none",
    async (_name, place, count) => {
      const view = viewOf("healthy");
      const { uid, name, namespace } = view.row.object.metadata;

      serveObjects(view);
      host.cluster.set("/api/v1/events", {
        items: [
          {
            apiVersion: "v1",
            kind: "Event",
            metadata: { name: "unhealthy", namespace, uid: "uid-of-unhealthy" },
            involvedObject: { kind: KIND, name, uid },
            type: "Warning",
            reason: "ControlPlaneUnhealthy",
            message: "waiting for the control plane",
          },
        ],
        failures: [],
      });

      const built = host.builtStores.length;

      render(place(view));
      await settle();

      expect(sectionIds()).toContain(SHARED.at(-1));
      expect(screen.queryAllByTestId(EVENTS)).toHaveLength(count);
      expect(screen.queryAllByTestId("capi-events-newest-warning").map((line) => line.textContent)).toEqual(
        Array.from({ length: count }, () => "Newest warning: ControlPlaneUnhealthy"),
      );
      expect(builtSince(built).filter(({ api }) => api.apiBase === "/api/v1/events")).toHaveLength(count);
    },
  );
});

describe("what the panel reads, and whose reads it takes (P15; SPEC-0004, P16, P31)", () => {
  it("reads nothing that the drawer over stores of its own does not, but the events that it leaves out, in the namespace of the object alone", async () => {
    const view = viewOf("healthy");
    const readBy = async (place: (view: View) => React.JSX.Element) => {
      serveObjects(view);

      const built = host.builtStores.length;
      const { unmount } = render(place(view));

      await settle();

      const stores = builtSince(built);

      for (const store of stores) {
        expect(
          store.loadAll.mock.calls.map(([options]) => options.namespaces),
          store.api.apiBase,
        ).toEqual([[HEALTHY]]);
      }
      unmount();
      return stores.map(({ api }) => api.apiBase).sort();
    };
    const byDrawer = await readBy(ownDrawerOf);
    const byPanel = await readBy((each) => panelOf(each));

    expect(byPanel).toEqual(
      [APIS.clusters, APIS.kubeadmControlPlanes, APIS.machines, APIS.healthChecks, TREE_APIS.devMachineTemplates]
        .map(({ apiBase }) => apiBase)
        .sort(),
    );
    expect(byDrawer.filter((base) => !byPanel.includes(base))).toEqual(["/api/v1/events"]);
    expect(byPanel.filter((base) => !byDrawer.includes(base))).toEqual([]);
    expect(host.registerStore).not.toHaveBeenCalled();
  });

  it.each(OWN_PLACES)(
    "ends the reads of %s when it closes, and lets the read of the providers go",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view);

      const built = host.builtStores.length;
      const { unmount } = render(place(view));

      await settle();

      const stores = builtSince(built).filter(({ api }) => api.apiBase !== "/api/v1/events");
      const aborted = () =>
        stores.flatMap(({ subscribe }) =>
          subscribe.mock.calls.map(([{ abortController }]) => (abortController as AbortController).signal.aborted),
        );

      expect(aborted()).toEqual(stores.map(() => false));
      expect(stores.length).toBe(5);
      expect(heldProvidersRead()).toBeDefined();
      unmount();
      await settle();
      expect(aborted()).toEqual(stores.map(() => true));
      expect(heldProvidersRead()).toBeUndefined();
    },
  );

  // Whether the panel shows the object at once, from the reads that the page publishes, or waits for stores of its own,
  // which no API of the host gives in this case.
  async function takesReadsOf(view: View, source: Parameters<typeof publishPageSource>[0]): Promise<boolean> {
    const withdraw = published(source);
    const { unmount } = render(panelOf(view));

    await settle();

    const taken = screen.queryByTestId("capi-control-plane-details-view") !== null;

    expect(screen.queryByTestId("capi-details-spinner") === null).toBe(taken);
    unmount();
    withdraw();
    return taken;
  }

  it("takes the reads of the page of the control planes that reads its namespace, never those of another page or of another namespace", async () => {
    const view = viewOf("healthy");
    const source = sourceOf(view);
    const { controlPlanes, providerObjects, ...ofClusters } = source;
    const withFilter = (filter: ReadsState["filter"]) => sourceOf(view, { ...source.reads, filter });

    expect(mountedPageSource()).toBeUndefined();
    await expect(takesReadsOf(view, source)).resolves.toBe(true);
    await expect(takesReadsOf(view, withFilter({ namespaces: ["default"], selectedAll: false }))).resolves.toBe(false);
    await expect(takesReadsOf(view, withFilter(undefined))).resolves.toBe(false);
    await expect(takesReadsOf(view, ofClusters)).resolves.toBe(false);
    await expect(
      takesReadsOf(view, {
        ...ofClusters,
        machinePools: () => view.index.objects.machinePools,
        providerObjects,
      } as never),
    ).resolves.toBe(false);
    expect(controlPlanes().size).toBe(1);
  });

  // The two ways in which a page reads a kind once and does not follow it: the host, after a list over the whole cluster
  // with no global watch (SPEC-0004, P34), and the page itself, past the budget of its watches (SPEC-0004, P19).
  it.each([
    ["Cluster", { overWholeCluster: true, followed: false }],
    [KIND, { overWholeCluster: true, followed: false }],
    ["Machine", { overWholeCluster: false, followed: false, pastBudget: true }],
    ["MachineHealthCheck", { overWholeCluster: false, followed: false, pastBudget: true }],
  ])("never takes those of a page that does not follow its %ss (SPEC-0004, P19, P34)", async (kind, last) => {
    const view = viewOf("healthy");
    const source = sourceOf(view);
    const key = source.kinds().find((each) => each.kind === kind)?.key ?? "";
    const of = source.reads.kinds[key];

    expect(of).toBeDefined();
    await expect(
      takesReadsOf(
        view,
        sourceOf(view, {
          ...source.reads,
          kinds: { ...source.reads.kinds, [key]: { ...of, last: { ...of?.last, ...last } } },
        } as ReadsState),
      ),
    ).resolves.toBe(false);
  });

  it("shows the object of its own store, never the one that the host hands it", async () => {
    const view = viewOf("healthy");
    const version = (view.row.object.spec as { version: string }).version;

    serveObjects(view);

    const [handed] = hostObjects([withSpec(view.row.object, { version: "v9.9.9" }) as unknown as KubeObject]);

    render(panelOf(view, handed as unknown as KubeObjectData));
    await settle();

    expect(rowsOf("capi-control-plane-section-versions")[0]).toContain(version);
    expect(document.documentElement.outerHTML).not.toContain("v9.9.9");
  });
});

describe("the states of a view with no list above it (The states that are not the happy one; P15)", () => {
  const permissionOf = (resource: string, group: string) => `get, list and watch on ${resource} of ${group}`;

  it.each(OWN_PLACES)(
    "are in %s the spinner of the host until its own store has read the control plane",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view);
      render(place(view));
      expect(screen.getByTestId("capi-details-spinner")).toBeDefined();
      expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
      await settle();
      expect(screen.queryByTestId("capi-details-spinner")).toBeNull();
      expect(screen.getByTestId("capi-control-plane-details-view")).toBeDefined();
    },
  );

  it.each(OWN_PLACES)(
    "say in %s a namespace that the user may not read, with the answer of the cluster and the permission",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view, [KIND]);
      render(place(view));
      await settle();

      const said = screen.getByTestId("capi-details-not-read");

      expect(said.textContent).toBe(
        `The namespace ${HEALTHY} cannot be read: you may not list its KubeadmControlPlanes.` +
          `kubeadmcontrolplanes is forbidden in the namespace "${HEALTHY}"` +
          `Reading them takes ${permissionOf("kubeadmcontrolplanes", GROUP)}, in that namespace or over the whole cluster.`,
      );
      expect(said.getAttribute("role")).toBe("status");
      expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
    },
  );

  // The panel has no address that names a control plane: it says its object as the panels of the other kinds do.
  it.each([
    [
      "the drawer, in the words of the page",
      (view: View) => ownDrawerOf(view, "never-there"),
      `The address names no control plane that the view read: no KubeadmControlPlane never-there in the namespace ${HEALTHY}, which it read.`,
    ],
    [
      "the panel, in those of a view of one object",
      (view: View) => {
        const [gone] = hostObjects([withMetadata(structuredClone(view.row.object), { name: "never-there" }) as never]);

        return panelOf(view, gone as unknown as KubeObjectData);
      },
      `No KubeadmControlPlane ${HEALTHY}/never-there is in the namespace ${HEALTHY}, which was read.`,
    ],
  ])("say in %s a control plane that its namespace, which was read, does not hold", async (_name, place, words) => {
    const view = viewOf("healthy");

    serveObjects(view);
    render(place(view));
    await settle();

    expect(wordsOf("capi-details-not-found")).toBe(words);
    expect(screen.getByTestId("capi-details-not-found").getAttribute("role")).toBe("status");
    expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
  });

  it.each(OWN_PLACES)(
    "keep in %s what it showed of a control plane that is not there any more, with a line that says so and no clock",
    async (_name, place) => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
      vi.setSystemTime(CAPTURE);

      const view = viewOf("healthy");
      const left = () => screen.getByTestId("capi-control-plane-certificates-left").textContent;
      const later = () => act(() => void vi.advanceTimersByTime(4 * 3_600_000));

      serveObjects(view);
      render(place(view));
      await settle();
      later();

      const first = left();
      const sections = sectionIds();

      // The clock of one that is there, without which its end would prove nothing.
      later();
      expect(left()).not.toBe(first);

      const last = left();

      expect(screen.queryByTestId("capi-details-gone")).toBeNull();
      act(() => builtOf(KIND).items.replace([]));
      await settle();
      expect(wordsOf("capi-details-gone")).toBe(
        "This KubeadmControlPlane is not there any more: what it showed is kept until the details close.",
      );
      expect(sectionIds()).toEqual(sections);
      later();
      expect(left()).toBe(last);
    },
  );

  it.each(OWN_PLACES)(
    "turn in %s the tone of a control plane at the time that its result names, and not before (SPEC-0003, How a view uses it)",
    async (_name, place) => {
      vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
      vi.setSystemTime(CAPTURE);

      const view = viewOf("provisioning");
      const tone = () => screen.getByTestId("capi-details-health").getAttribute("data-tone");

      serveObjects(view);
      render(place(view));
      await settle();

      const first = tone();

      expect(first).toBeTruthy();
      // The first provisioning of a Cluster has 30 minutes from its start (SPEC-0003, D2).
      act(() => void vi.advanceTimersByTime(29 * 60_000));
      expect(tone()).toBe(first);
      act(() => void vi.advanceTimersByTime(60_000));
      expect(tone()).toBe("warning");
      expect(tone()).not.toBe(first);
    },
  );

  it.each(OWN_PLACES)(
    "say in the Status of %s a refresh of its kind that failed, when and why, over the sections that stay, and not one of another kind (SPEC-0004, P26)",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view);
      render(place(view));
      await settle();

      const sections = sectionIds();

      act(() => builtOf("Machine").failReload(new Error("the list of the Machines failed")));
      await settle();
      expect(screen.queryByTestId("capi-details-freshness")).toBeNull();

      act(() => builtOf(KIND).failReload(new Error("the list after the watch expired failed")));
      await settle();
      expect(rowsOf("capi-details-section-status").find((row) => row.startsWith("Freshness"))).toBe(
        `Freshness: The KubeadmControlPlanes could not be read again, at ${new Date(CAPTURE).toISOString()}the list after the watch expired failed`,
      );
      expect(sectionIds()).toEqual(sections);
    },
  );

  it("says nothing in the panel of a load of the KubeadmControlPlanes that failed in another namespace of the page, whose notice says it", () => {
    const view = viewOf("healthy");
    const source = sourceOf(view);
    const key = source.controlPlanes().get(`${GROUP}/${KIND}`)?.key ?? "";
    const failure = { refused: true, message: "forbidden" };
    const of = source.reads.kinds[key];
    // A load that fails in one namespace holds the kind back in every namespace of the load (SPEC-0004, P25), while the
    // object that the store holds proves that its namespace was read.
    const reads = {
      ...source.reads,
      kinds: {
        ...source.reads.kinds,
        [key]: { ...of, loadHold: { namespaces: [HEALTHY, "other"], failures: [failure], at: CAPTURE } },
      },
    } as ReadsState;

    published(sourceOf(view, reads));
    render(panelOf(view));

    expect(screen.getByTestId("capi-control-plane-details-view")).toBeDefined();
    expect(screen.queryByTestId("capi-details-freshness")).toBeNull();
  });

  it.each(OWN_PLACES)(
    "leave in %s the Cluster as text, with the answer and the permission, when the Clusters are refused",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view, ["Cluster"]);
      render(place(view));
      await settle();

      const cluster = screen.getByTestId("capi-control-plane-place-cluster");

      expect(within(cluster).queryByRole("button")).toBeNull();
      expect(cluster.textContent).toContain(HEALTHY);
      expect(cluster.textContent).toContain("Not read.");
      expect(cluster.textContent).toContain(`clusters is forbidden in the namespace "${HEALTHY}"`);
      expect(within(cluster).getByTestId("capi-control-plane-permission").textContent).toContain(
        permissionOf("clusters", "cluster.x-k8s.io"),
      );
      // The class of the Cluster gives the namespace of the template that the control plane was made from (P13).
      expect(within(screen.getByTestId("capi-control-plane-place-made-from")).queryByRole("button")).toBeNull();
      expect(tooltipOf("capi-control-plane-place-made-from")).toContain(
        "The template is in the namespace of the class of its Cluster, which this view does not know.",
      );
      expect(sectionIds()).toContain(MEMBERS);
    },
  );

  it.each(OWN_PLACES)(
    "say in the Members of %s Not read, with the answer and the permission, when the Machines are refused",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view, ["Machine"]);
      render(place(view));
      await settle();

      const members = wordsOf(MEMBERS);

      expect(members).toContain("Not read.");
      expect(members).toContain(`machines is forbidden in the namespace "${HEALTHY}"`);
      expect(members).toContain(permissionOf("machines", "cluster.x-k8s.io"));
      expect(rowsOf("capi-control-plane-section-replicas")[0]).toContain("Desired: 1 Machine");
    },
  );

  it.each(OWN_PLACES)(
    "leave in %s the template of the infrastructure machines as text, with why, when it is refused",
    async (_name, place) => {
      const view = viewOf("healthy");

      serveObjects(view, ["DevMachineTemplate"]);
      render(place(view));
      await settle();

      expect(within(screen.getByTestId("capi-control-plane-infrastructure-reference")).queryByRole("link")).toBeNull();
      expect(wordsOf("capi-control-plane-infrastructure-reference-unread")).toBe(
        "Not read. Its kind could not be read in the namespace of the Cluster.",
      );
      expect(wordsOf("capi-control-plane-infrastructure")).toContain(
        `devmachinetemplates is forbidden in the namespace "${HEALTHY}"`,
      );
    },
  );
});

describe("the next address in the same place, and an error in one (P5; SPEC-0004, P15)", () => {
  // The control plane of `healthy`, and a second one of its namespace that no Cluster names.
  const SECOND = "second-control-plane";
  const withSecond = () => {
    const [plane] = ofKind<KubeObject>(fixtureSetWithClass("healthy"), KIND);

    return viewOf("healthy", same, {
      extra: [withMetadata(structuredClone(plane), { name: SECOND, uid: "uid-of-second" })],
    });
  };
  const places = [
    ["the drawer over stores of its own", (view: View, name?: string) => ownDrawerOf(view, name)],
    [
      "the panel in the details of the host",
      (view: View, name?: string) =>
        panelOf(
          view,
          name === undefined
            ? undefined
            : view.held.find(({ kind, metadata }) => kind === KIND && metadata.name === name),
        ),
    ],
  ] as const;

  it.each(places)(
    "shows in %s nothing of the control plane before, gone, once another is opened",
    async (_name, place) => {
      const view = withSecond();

      serveObjects(view);

      const { rerender } = render(place(view));

      await settle();
      act(() => builtOf(KIND).items.replace([]));
      await settle();
      expect(screen.getByTestId("capi-details-gone")).toBeDefined();

      rerender(place(view, SECOND));
      // The spinner of its own reads, at once.
      expect(screen.queryByTestId("capi-details-gone")).toBeNull();
      expect(screen.queryByTestId("capi-control-plane-details-view")).toBeNull();
      expect(screen.getByTestId("capi-details-spinner")).toBeDefined();
      await settle();
      expect(screen.getByTestId("capi-control-plane-details-view")).toBeDefined();
      expect(screen.getByTestId("capi-control-plane-place-cluster").textContent).toContain("Cluster");
    },
  );

  it.each(places)(
    "shows the error view of the host in %s when its details throw, and the details of another control plane once it is opened, the boundary being keyed by the address",
    async (_name, place) => {
      const view = withSecond();
      const actual = vi.mocked(controlPlaneDetailsOf).getMockImplementation();
      const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
      const boundaries = () => [...document.querySelectorAll(".ErrorBoundary")].map((each) => each.textContent);

      if (actual === undefined) throw new Error("The mock of the details draws nothing.");
      onTestFinished(() => {
        vi.mocked(controlPlaneDetailsOf).mockImplementation(actual);
        written.mockRestore();
      });
      vi.mocked(controlPlaneDetailsOf).mockImplementation((input) => {
        if (input.row.object.metadata.name !== SECOND) throw new Error("the details broke");
        return actual(input);
      });
      serveObjects(view);

      const { rerender } = render(place(view));

      await settle();
      expect(boundaries()).toHaveLength(1);
      expect(boundaries()[0]).toContain("the details broke");

      rerender(place(view, SECOND));
      await settle();
      expect(boundaries()).toEqual([]);
      expect(screen.getByTestId("capi-control-plane-details-view")).toBeDefined();
    },
  );

  it("leaves the other sections of the panel when one breaks", async () => {
    const item = Renderer.Component.DrawerItem;
    const draw = item.getMockImplementation();
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const view = viewOf("healthy");

    onTestFinished(() => {
      if (draw !== undefined) item.mockImplementation(draw);
      written.mockRestore();
    });
    item.mockImplementation((props) => {
      if (props.name === "Strategy") throw new Error("the section broke");
      return draw?.(props) ?? null;
    });
    serveObjects(view);
    render(panelOf(view));
    await settle();

    expect(screen.queryAllByText("Error: the section broke").map((each) => each.className)).toEqual(["ErrorBoundary"]);
    expect(sectionIds()).toEqual(ON_PAGE.slice(1).filter((id) => id !== "capi-control-plane-section-rollout"));
  });
});
