// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import { resolved, treeSourceOf } from "../../../test/tree-sources";
import { hostObjects } from "../../../test/view-sources";
import { buildTree, evaluateTree, indexTree } from "../../common/views/cluster-tree";
import { controlPlaneRowOf, listedControlPlanesOf, StatusMemo } from "../../common/views/context";
import { nodeDetailsOf } from "../../common/views/node-details";
import { otherControlPlaneDetailsOf } from "../../common/views/other-control-plane-details";
import { isKubeadmControlPlane } from "../../common/views/references";
import { closeAction, openedAction } from "../writes/action-state";
import { NodeControlPlaneSections, scaleOfControlPlane } from "./control-plane-details";
import { OtherControlPlaneSections } from "./other-control-plane-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { TreeSourceOptions } from "../../../test/tree-sources";
import type { KubeObjectData } from "../../common/status/index";
import type { ObjectNode } from "../../common/views/cluster-tree";
import type { ControlPlaneOfNode } from "../../common/views/node-details";
import type { ResolvedReference } from "../../common/views/references";
import type { ControlPlaneLinks } from "./control-plane-details";
import type { ReplicasTarget } from "./replica-sections";

// The cases of SPEC-0011, "Tests", "Unit", for the sections of a control plane of another provider (P14), rendered with
// the links of the page and in the node of the tree, one content: their order in each place, each left out when it has
// nothing to show, the targets that each place gives, the words of each row and of each tooltip, and an error in one
// section, which leaves the others. What the sections hold is the cases of `other-control-plane-details.test.ts`; the
// drawer around them those of `control-plane-details.test.tsx`, and the row Tenant in the page of the tree those of
// `object-details.test.tsx`. No fixture has a control plane of another provider with `spec.machineTemplate`, so the cases
// of the section Machines write one.

type Writable = Record<string, any>;
type Change = (controlPlane: Writable, objects: Writable[]) => void;

const NAME = "freelens-capi-kamaji-healthy";
const KAMAJI = "controlplane.cluster.x-k8s.io/KamajiControlPlane";
const OWNED = "topology.cluster.x-k8s.io/owned";
const SELF_LINK = `/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/${NAME}/kamajicontrolplanes/${NAME}`;
const NO_PROVIDERS = { lines: [], readOnce: undefined };
const PLACE = "capi-control-plane-section-place";
const STATUS = "capi-details-section-status";
const REPLICAS = "capi-control-plane-section-replicas";
const VERSIONS = "capi-control-plane-section-versions";
const CONTRACT = "capi-control-plane-section-contract";
const MACHINES = "capi-control-plane-section-machines";
const CONDITIONS = "capi-details-section-conditions";
const OWN_PLACE = ["topology", "kind", "tenant", "host"].map((row) => `capi-control-plane-place-${row}`);

const V1BETA1: TreeSourceOptions = {
  resolutions: { [KAMAJI]: { ...resolved(KAMAJI, "control-plane-kamaji"), contract: "v1beta1" } as ResolvedReference },
};

// Neither the desired nor a counter.
const withNoReplicas: Change = (plane) => {
  delete plane.spec.replicas;
  for (const field of Object.keys(plane.status)) if (/replicas/i.test(field)) delete plane.status[field];
};

const opened = vi.fn<(what: string) => void>();
const target = (opens: ReplicasTarget["opens"]): ReplicasTarget => ({ opens, open: () => opened(opens) });
const PAGE_LINKS: ControlPlaneLinks = {
  cluster: (namespace, name) => target(`cluster:${namespace}/${name}`),
  template: undefined,
  openNode: opened,
  machines: target(`owner:${KAMAJI}/${NAME}/${NAME}`),
  machine: () => undefined,
  messages: { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode: opened },
};

// The control plane of another provider of a set, as its page and as its node in the tree show its sections.
function viewOf(state: string, change: Change = () => undefined, options: TreeSourceOptions = {}) {
  const objects = structuredClone(fixtureSet(state)) as unknown as Writable[];
  const cluster = objects.find(({ kind }) => kind === "Cluster") as Writable;
  const { controlPlaneRef } = cluster.spec;

  change(objects.find(({ kind }) => kind === controlPlaneRef.kind) as Writable, objects);

  const held = hostObjects(objects as unknown as KubeObject[]) as unknown as KubeObjectData[];
  const { namespace, name } = cluster.metadata;
  const source = treeSourceOf(held, { cluster: { namespace, name }, ...options });
  const index = indexTree(source.clusters, { ...source.objects, clusters: source.clusters });
  const kinds = source.objects.tree?.providers;
  const memo = new StatusMemo();
  const [listed] = listedControlPlanesOf(index.context);
  const row = controlPlaneRowOf(index.context, listed, CAPTURE, memo);
  const input = { index: index.context, row, kinds, now: CAPTURE, memo };
  const details = otherControlPlaneDetailsOf(input);

  return {
    onPage: (links: Partial<ControlPlaneLinks> = {}, gone?: "object" | "cluster") => (
      <OtherControlPlaneSections
        details={details}
        scaling={scaleOfControlPlane(input, details)}
        gone={gone}
        links={{ ...PAGE_LINKS, ...links }}
        inTree={false}
        providers={NO_PROVIDERS}
      />
    ),
    inTree: () => {
      const outcome = buildTree(index, namespace, name);

      if (outcome.state !== "found") throw new Error(`No tree of ${name}`);

      const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
      const id = `${row.group}/${row.kind}/${row.object.metadata.name}`;
      const node = outcome.tree.nodes.get(id) as ObjectNode;
      const status = statuses.get(id);

      if (status === undefined) throw new Error(`No status of ${id}`);

      const { controlPlane } = nodeDetailsOf(outcome.tree, node, {
        status,
        conditions: memo.conditions(node.object, status.context, status.key),
        context: source.objects,
        statusOf: (each) => statuses.get(each),
      });

      return (
        <NodeControlPlaneSections
          controlPlane={controlPlane as ControlPlaneOfNode}
          context={{ index: index.context, objects: kinds }}
          links={PAGE_LINKS.messages}
          openNode={opened}
          providers={NO_PROVIDERS}
        />
      );
    },
  };
}

// The self links that the host writes, which the files of a set do not hold.
const linked: Change = (plane) => {
  plane.metadata.selfLink = SELF_LINK;
};

// A machine template on the control plane, with the object that it names, and Machines that it controls.
const withMachines =
  (count: number, resourceVersion = "1"): Change =>
  (plane, objects) => {
    const machine = objects.find(({ kind }) => kind === "Machine") as Writable;
    const template = structuredClone(objects.find(({ kind }) => kind === "DevMachineTemplate") as Writable);

    plane.metadata.resourceVersion = "1";
    plane.spec.machineTemplate = {
      spec: {
        infrastructureRef: {
          apiGroup: "infrastructure.cluster.x-k8s.io",
          kind: "DevMachineTemplate",
          name: "of-plane",
        },
      },
    };
    Object.assign(template.metadata, { name: "of-plane", selfLink: "/apis/x/devmachinetemplates/of-plane" });
    objects.push(template);
    for (let index = 0; index < count; index++) {
      const copy = structuredClone(machine);

      Object.assign(copy.metadata, {
        name: `of-plane-${index}`,
        uid: `of-plane-${index}`,
        // The last of them alone changes.
        resourceVersion: index === count - 1 ? resourceVersion : "1",
        ownerReferences: [
          { apiVersion: plane.apiVersion, kind: plane.kind, name: plane.metadata.name, controller: true },
        ],
      });
      objects.push(copy);
    }
  };

// What stands in the place, by its test ids: the sections, and the rows of Place that have none of their own around them.
function shown(container: HTMLElement): (string | null)[] {
  return [...container.children].map((child) => child.getAttribute("data-testid"));
}

function valueOf(testId: string): string | undefined {
  const row = screen.getByTestId(testId).cloneNode(true) as HTMLElement;

  for (const hidden of row.querySelectorAll("[hidden]")) hidden.remove();
  return row.querySelector(".value")?.textContent ?? undefined;
}

const tooltipOf = (testId: string) =>
  [...screen.getByTestId(testId).querySelectorAll(".value [hidden] > *")].map((line) => line.textContent);

const doors = () =>
  [...document.querySelectorAll("[data-capi-opens]")].map((button) => button.getAttribute("data-capi-opens"));

const WITH_ONE = STATES.filter((state) =>
  (fixtureSet(state) as unknown as Writable[]).some(({ kind, spec }) => {
    const reference = kind === "Cluster" ? spec.controlPlaneRef : undefined;

    return reference !== undefined && !isKubeadmControlPlane(reference.apiGroup, reference.kind);
  }),
);

beforeEach(() => {
  host.reset();
  opened.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the sections of a control plane of another provider (SPEC-0011, P14)", () => {
  const SHARED = [REPLICAS, VERSIONS, CONTRACT, CONDITIONS];

  it.each(WITH_ONE)("are one content on the page and in the node of the tree, each in its order, for %s", (state) => {
    const view = viewOf(state, linked);
    const page = render(view.onPage());

    expect(shown(page.container)).toEqual([STATUS, PLACE, ...SHARED]);

    const words = [STATUS, ...OWN_PLACE, ...SHARED].map((id) => screen.getByTestId(id).textContent);

    expect(within(screen.getByTestId(PLACE)).getAllByTestId(/^capi-control-plane-place-/).length).toBe(5);
    page.unmount();

    const tree = render(view.inTree());

    expect(shown(tree.container)).toEqual([...OWN_PLACE, STATUS, ...SHARED]);
    expect([STATUS, ...OWN_PLACE, ...SHARED].map((id) => screen.getByTestId(id).textContent)).toEqual(words);
    expect(screen.queryByTestId("capi-control-plane-place-cluster")).toBeNull();
  });

  it("give the rows of kamaji-healthy, as an operator reads them", () => {
    const [plane] = ofKind<KubeObject>(fixtureSet("kamaji-healthy"), "KamajiControlPlane") as unknown as Writable[];

    render(viewOf("kamaji-healthy", linked).onPage());

    expect(valueOf("capi-control-plane-place-cluster")).toBe(NAME);
    expect(valueOf("capi-control-plane-place-kind")).toBe("KamajiControlPlane of controlplane.cluster.x-k8s.io");
    // A long word breaks between its parts.
    expect(screen.getByTestId("capi-control-plane-place-kind").querySelectorAll("wbr").length).toBeGreaterThan(3);
    expect(valueOf("capi-control-plane-counter-desired")).toMatch(/^1 replica/);
    expect(valueOf("capi-control-plane-version-wanted")).toBe(plane.spec.version);
    expect(valueOf("capi-control-plane-version-reported")).toBe(`${plane.status.version} (status.version)deprecated`);
    expect(valueOf("capi-control-plane-initialized")).toBe("Yes");
    expect(tooltipOf("capi-control-plane-initialized")).toEqual(["Initialized: Yes"]);
    expect(valueOf("capi-control-plane-endpoint")).toBe("172.18.255.200:6443");
    expect(tooltipOf("capi-control-plane-counter-available")).toEqual([]);
  });

  it("leave out what the object does not have: the endpoint, the external management, the link to the host, the Machines, the conditions, and the Tenant of another kind", () => {
    const view = viewOf("kamaji-healthy", (plane, objects) => {
      plane.kind = "OtherControlPlane";
      (objects.find(({ kind }) => kind === "Cluster") as Writable).spec.controlPlaneRef.kind = "OtherControlPlane";
      delete plane.spec.controlPlaneEndpoint;
      delete plane.metadata.selfLink;
      delete plane.status;
    });
    const { container } = render(view.onPage());

    expect(shown(container)).toEqual([STATUS, PLACE, REPLICAS, VERSIONS, CONTRACT]);
    for (const id of ["place-tenant", "endpoint", "externally-managed", "place-other-clusters"]) {
      expect(screen.queryByTestId(`capi-control-plane-${id}`), id).toBeNull();
    }
    expect(valueOf("capi-control-plane-initialized")).toBe("Unknown");
    expect(tooltipOf("capi-control-plane-initialized")).toEqual(["Initialized: Unknown, no status yet"]);
  });

  it("say that it is externally managed, and that its instances are no Nodes, only where it is", () => {
    render(
      viewOf("kamaji-healthy", (plane) => {
        plane.status.externalManagedControlPlane = true;
      }).onPage(),
    );
    expect(valueOf("capi-control-plane-externally-managed")).toBe(
      "Yes, its instances are no Nodes of the workload cluster",
    );
    cleanup();
    render(
      viewOf("kamaji-healthy", (plane) => {
        plane.status.externalManagedControlPlane = false;
      }).onPage(),
    );
    expect(screen.queryByTestId("capi-control-plane-externally-managed")).toBeNull();
  });

  it("have the row Desired and its button for one with no number and no counter, once its definition gives it a scale (SPEC-0018, P1, F16)", () => {
    const scales = { ...resolved(KAMAJI, "control-plane-kamaji"), scalesReplicas: true } as ResolvedReference;
    const view = viewOf("kamaji-healthy", withNoReplicas, { resolutions: { [KAMAJI]: scales } });

    onTestFinished(() => act(() => closeAction()));
    for (const place of [view.onPage(), view.inTree()]) {
      const { unmount } = render(place);

      expect(screen.queryByTestId("capi-control-plane-no-replicas")).toBeNull();
      expect(valueOf("capi-control-plane-counter-desired")).toBe("N/A, not written yet Scale");
      fireEvent.click(screen.getByRole("button", { name: `Scale KamajiControlPlane ${NAME}` }));
      expect(openedAction()?.action.plan("3").writes).toMatchObject([{ path: "/spec/replicas", from: null, to: 3 }]);
      act(() => closeAction());
      unmount();
    }
  });

  it("say N/A, with why, for a kind that keeps no replicas, with no counter and nothing of who sets them", () => {
    render(viewOf("kamaji-healthy", withNoReplicas).onPage());

    const section = screen.getByTestId(REPLICAS);

    expect(section.querySelectorAll("[data-drawer-item]")).toHaveLength(1);
    expect(section.querySelector("[data-drawer-item-name]")?.textContent).toBe("Replicas");
    expect(valueOf("capi-control-plane-no-replicas")).toBe("N/A");
    expect(tooltipOf("capi-control-plane-no-replicas")).toEqual(["a kind that keeps no replicas"]);
    // Nor a button beside it (SPEC-0018, P1).
    expect(screen.queryByTestId("capi-scale")).toBeNull();
  });

  it("end the row Desired with the button Scale, which writes the number of the control plane, on the page and in the tree, off once it is gone (SPEC-0018, P1, P2, P4)", () => {
    const view = viewOf("kamaji-healthy");
    const button = () => screen.getByRole("button", { name: `Scale KamajiControlPlane ${NAME}` });

    onTestFinished(() => act(() => closeAction()));
    for (const place of [view.onPage(), view.inTree()]) {
      const { unmount } = render(place);

      expect(valueOf("capi-control-plane-counter-desired")).toBe("1 replica Scale");
      fireEvent.click(button());
      expect(openedAction()?.action.plan("3").writes).toEqual([
        expect.objectContaining({
          target: expect.objectContaining({ kind: "KamajiControlPlane", resource: "kamajicontrolplanes", name: NAME }),
          path: "/spec/replicas",
        }),
      ]);
      // In the unit of its counters.
      expect(openedAction()?.action.plan("3").then).toContain("Its provider brings it to 3 replicas, in its own way.");
      act(() => closeAction());
      unmount();
    }
    render(view.onPage({}, "object"));
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(document.getElementById(button().getAttribute("aria-describedby") ?? "")?.textContent).toBe(
      "The KamajiControlPlane is not there any more.",
    );
  });

  it("say how the available of the contract v1beta1 is computed", () => {
    render(
      viewOf(
        "kamaji-healthy",
        (plane) => {
          plane.spec.replicas = 3;
          plane.status = { ...plane.status, unavailableReplicas: 1 };
        },
        V1BETA1,
      ).onPage(),
    );

    expect(valueOf("capi-control-plane-counter-available")).toBe("2 replicas");
    expect(tooltipOf("capi-control-plane-counter-available")).toEqual(["The desired less 1 unavailable."]);
  });

  it("open the Cluster from its row and from who sets the replicas: its details on the page, its node in the tree", () => {
    const view = viewOf("kamaji-healthy", (plane, objects) => {
      plane.metadata.labels = { ...plane.metadata.labels, [OWNED]: "" };
      (objects.find(({ kind }) => kind === "Cluster") as Writable).spec.topology = {
        classRef: { name: "a" },
        version: "v1.36.4",
        controlPlane: { replicas: 1 },
      };
    });
    const { unmount } = render(view.onPage());

    expect(doors()).toEqual([`cluster:${NAME}/${NAME}`, `cluster:${NAME}/${NAME}`]);
    unmount();
    render(view.inTree());
    expect(doors()).toEqual([`node:cluster.x-k8s.io/Cluster/${NAME}`]);
    fireEvent.click(within(screen.getByTestId(REPLICAS)).getByRole("button", { name: /^set by/ }));
    expect(opened).toHaveBeenCalledWith(`cluster.x-k8s.io/Cluster/${NAME}`);
  });

  it.each(["the link to its details of the host", "the link to its tenant"])(
    "stop the click at %s, which goes to the details of the host",
    (which) => {
      const [id, link] = which.endsWith("host")
        ? ["capi-control-plane-place-host", SELF_LINK]
        : [
            "capi-control-plane-place-tenant",
            `/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAME}/tenantcontrolplanes/${NAME}`,
          ];
      const outside = vi.fn();

      render(viewOf("kamaji-healthy", linked, { tenants: { gate: "served" } }).onPage());
      document.body.addEventListener("click", outside);
      onTestFinished(() => document.body.removeEventListener("click", outside));

      const anchor = within(screen.getByTestId(id)).getByRole("link");

      expect(anchor.getAttribute("href")).toBe(`?kube-details=${encodeURIComponent(link)}`);
      fireEvent.click(anchor);
      expect(host.navigate).toHaveBeenCalledWith(anchor.getAttribute("href"));
      expect(outside).not.toHaveBeenCalled();
    },
  );
});

describe("the section Machines (P14, 7)", () => {
  it.each([
    [1, "1 Machine: 1 Healthy", "1 Machine"],
    [2, "2 Machines: 2 Healthy", "2 Machines"],
  ])("counts %d of them, a button of the page and text in the tree", (count, words, number) => {
    const view = viewOf("kamaji-healthy", withMachines(count));
    const { container, unmount } = render(view.onPage());
    const button = screen.getByRole("button", { name: `Open the ${number} of KamajiControlPlane ${NAME}` });

    expect(shown(container)).toEqual([STATUS, PLACE, REPLICAS, VERSIONS, CONTRACT, MACHINES, CONDITIONS]);
    expect(valueOf("capi-control-plane-machine-count")).toBe(words);
    expect(tooltipOf("capi-control-plane-machine-count")).toEqual([
      "The Machines that this control plane controls, by their owner references.",
    ]);
    fireEvent.click(button);
    expect(opened).toHaveBeenCalledWith(`owner:${KAMAJI}/${NAME}/${NAME}`);
    unmount();
    render(view.inTree());
    expect(valueOf("capi-control-plane-machine-count")).toBe(words);
    expect(within(screen.getByTestId("capi-control-plane-machine-count")).queryByRole("button")).toBeNull();
  });

  it("says 0 Machines for a control plane that controls none", () => {
    render(viewOf("kamaji-healthy", withMachines(0)).onPage());
    expect(valueOf("capi-control-plane-machine-count")).toBe("0 Machines");
  });

  it("links the template of their infrastructure to the details of the host on the page, and to its node in the tree", () => {
    const view = viewOf("kamaji-healthy", withMachines(0));
    const reference = () => within(screen.getByTestId("capi-control-plane-infrastructure-reference"));
    const { unmount } = render(view.onPage());

    expect(valueOf("capi-control-plane-infrastructure")).toBe("DevMachineTemplate of-plane");
    expect(reference().getByRole("link").getAttribute("href")).toBe(
      `?kube-details=${encodeURIComponent("/apis/x/devmachinetemplates/of-plane")}`,
    );
    unmount();
    render(view.inTree());
    expect(valueOf("capi-control-plane-infrastructure")).toBe("DevMachineTemplate of-plane");
    fireEvent.click(reference().getByRole("button"));
    expect(opened).toHaveBeenCalledWith("infrastructure.cluster.x-k8s.io/DevMachineTemplate/of-plane");
  });

  it("has no row Infrastructure for a machine template that names none", () => {
    render(
      viewOf("kamaji-healthy", (plane) => {
        plane.spec.machineTemplate = {};
      }).onPage(),
    );
    expect(screen.getByTestId(MACHINES)).toBeDefined();
    expect(screen.queryByTestId("capi-control-plane-infrastructure")).toBeNull();
  });
});

describe("an error in one section (P14; SPEC-0004, P15)", () => {
  // Makes the row of a name, or of a test id, throw as it renders, until the function that it gives is called or the
  // case ends.
  function breakRow(broken: string): () => void {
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
      if (props.name === broken || props["data-testid"] === broken) throw new Error("the section broke");
      return draw?.(props) ?? null;
    });
    return restore;
  }

  const failed = () => screen.queryAllByText("Error: the section broke").map((view) => view.className);
  const ALL = [STATUS, PLACE, REPLICAS, VERSIONS, CONTRACT, MACHINES, CONDITIONS];
  const at =
    (resourceVersion: string): Change =>
    (plane, objects) => {
      withMachines(2)(plane, objects);
      Object.assign(plane.metadata, { uid: "the-plane", resourceVersion });
    };

  it.each([
    [STATUS, "Rests on"],
    [PLACE, "Kind"],
    [REPLICAS, "Desired"],
    [VERSIONS, "Wanted"],
    [CONTRACT, "Initialized"],
    [MACHINES, "capi-control-plane-machine-count"],
    [CONDITIONS, "capi-details-condition"],
  ])("stands in the place of %s alone, and goes once the control plane has a new resourceVersion", (id, broken) => {
    const restore = breakRow(broken);
    const { container, rerender } = render(viewOf("kamaji-healthy", at("1")).onPage());

    expect(failed()).toEqual(["ErrorBoundary"]);
    expect(shown(container).filter((each) => each !== null)).toEqual(ALL.filter((each) => each !== id));
    restore();
    rerender(viewOf("kamaji-healthy", at("1")).onPage());
    expect(failed()).toEqual(["ErrorBoundary"]);
    rerender(viewOf("kamaji-healthy", at("2")).onPage());
    expect(failed()).toEqual([]);
    expect(shown(container)).toEqual(ALL);
  });

  it("stands in the place of the rows of its own place in the tree alone, and goes at a new resourceVersion", () => {
    const restore = breakRow("Kind");
    const { container, rerender } = render(viewOf("kamaji-healthy", at("1")).inTree());

    expect(failed()).toEqual(["ErrorBoundary"]);
    expect(shown(container).filter((each) => each !== null)).toEqual(ALL.filter((each) => each !== PLACE));
    restore();
    rerender(viewOf("kamaji-healthy", at("2")).inTree());
    expect(failed()).toEqual([]);
  });

  it("goes from the section Machines once one of them changes, at the same resourceVersion of the control plane", () => {
    const machinesAt = (resourceVersion: string): Change => {
      const change = withMachines(2, resourceVersion);

      return (plane, objects) => {
        change(plane, objects);
        plane.metadata.uid = "the-plane";
      };
    };
    const restore = breakRow("capi-control-plane-machine-count");
    const { rerender } = render(viewOf("kamaji-healthy", machinesAt("1")).onPage());

    restore();
    rerender(viewOf("kamaji-healthy", machinesAt("1")).onPage());
    expect(failed()).toEqual(["ErrorBoundary"]);
    rerender(viewOf("kamaji-healthy", machinesAt("2")).onPage());
    expect(failed()).toEqual([]);
    expect(valueOf("capi-control-plane-machine-count")).toBe("2 Machines: 2 Healthy");
  });
});
