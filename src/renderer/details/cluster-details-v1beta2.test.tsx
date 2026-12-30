// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { EXPECTED_TOPOLOGIES, SHARED_CLASS_STATE } from "../../../integration/__tests__/cluster-class-expectations";
import { topologyProblems } from "../../../integration/__tests__/cluster-classes-checks";
import { readTopology, TOPOLOGY_SECTION } from "../../../integration/__tests__/cluster-topology-page";
import { locatorOf } from "../../../test/dom-locator";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind, STATES } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  DEV_CLUSTERS,
  KAMAJI_CONTROL_PLANES,
  KAMAJI_EXTENSION_NAME,
  serve,
  TENANT_API,
  TENANT_CONTROL_PLANES,
  TREE_APIS,
} from "../../../test/host-stores";
import { withoutProvidersRead } from "../../../test/provider-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects, keyOf, objectsOfStates, RESOLVED, sourceOf } from "../../../test/view-sources";
import { parseConditionMessage } from "../../common/parsers/condition-message";
import { conditionsOf } from "../../common/status/index";
import { shownMessage } from "../../common/status/shown-message";
import { messageLines } from "../../common/views/cluster-details";
import { clusterPartsOf, indexContext, StatusMemo } from "../../common/views/context";
import { reduceReads } from "../../common/views/read-state";
import { resolveReference } from "../../common/views/references";
import { CLUSTER_CLASS_WORDS, TOPOLOGY_WORDS } from "../../common/views/words";
import {
  CLUSTER_RESOURCE_SETS_PAGE,
  IP_ADDRESSES_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_DRAIN_RULES_PAGE,
  MACHINE_HEALTH_CHECKS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINE_SETS_PAGE,
  MACHINES_PAGE,
} from "../pages/page-ids";
import { publishPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { closeAction, openedAction } from "../writes/action-state";
import styles from "./cluster-details.module.scss";
import { ClusterPanel, ClusterView, IssuesRow, Lines, SubjectName, TopologyView } from "./cluster-details-v1beta2";
import { DELETE_CLUSTER } from "./delete-cluster-button";
import { UPGRADE_BUTTON } from "./upgrade-button";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { HostObject } from "../../../test/host-stores";
import type { SourceOptions } from "../../../test/view-sources";
import type { MessageLine } from "../../common/parsers/condition-message";
import type { ClusterObject, KubeObjectData } from "../../common/status/index";
import type { DeletionSource } from "../../common/views/cluster-deletion";
import type { TopologyPart, TopologySection } from "../../common/views/cluster-topology";
import type { PauseSource } from "../../common/views/pause";
import type { ReadEvent } from "../../common/views/read-state";
import type { Cluster } from "../api/cluster/cluster-v1beta2";
import type { ClusterSource } from "../reads/cluster-source";
import type { ViewHost } from "./cluster-details-v1beta2";

// The cases of SPEC-0004, "Tests", "Unit", `cluster-details-v1beta2.test.tsx`: the details of each Cluster of the
// fixtures of SPEC-0002, section by section, the references between the objects of a Cluster (P18), the metadata of
// the host (P32), the states of the reads (P25), and the panel in the details of the host (P16, P31). A value that the
// fixtures do not hold, such as a failure field or a pending hook, is written into a copy of a fixture, at this layer
// only. And the cases of SPEC-0008 for these details (P2, "Changes to the approved specs"): the link "n Machines" of
// the control plane and of the workers, which opens the page of the Machines with the filter by the control plane or by
// the Cluster, the row
// and the name in a message of a Machine, which open its details on that page, each beside or in the place of the
// links to the tree as the spec says, and the tree, which keeps its nodes. And those of SPEC-0009 (P5, P10) and of
// SPEC-0010 for them ("The page and its sidebar entry", P14): the doors of the workers to the pages of the
// MachineDeployments, of the MachineSets and of the MachinePools with the filter by the Cluster, after the link to the
// Machines, while a reference to one pool keeps its node of the tree. And those of SPEC-0012 (P11, P12): the section
// Topology, over the fixtures and from sections made by hand, with the rows of an upgrade that come and go with it. And
// those of SPEC-0017 for these details (P1, P7): the section Events last, where the details have it; its cases are in
// `events-section.test.tsx`. And those of SPEC-0022 for them (P1, P2): where the section Access is, and what it is given;
// its cases are in `access-section.test.tsx`.

const SECTIONS = [
  "metadata",
  "status",
  "control-plane",
  "access",
  "workers",
  "infrastructure",
  "topology",
  "network",
  "conditions",
] as const;

type Fields = Record<string, any>;

// The view of a Cluster, with the ways to the other views that a case presses, each a mock.
function viewOf(
  source: ClusterSource,
  cluster: HostObject,
  {
    doors = viewHostOfMocks(),
    metadata = true,
    inTree = false,
  }: { doors?: ViewHost; metadata?: boolean; inTree?: boolean } = {},
) {
  return render(
    <ClusterView
      source={source}
      namespace={cluster.getNs() ?? ""}
      name={cluster.getName()}
      host={doors}
      metadata={metadata}
      inTree={inTree}
    />,
  );
}

function clusterOf(objects: readonly HostObject[]): HostObject {
  const cluster = objects.find((object) => object.kind === "Cluster");

  if (cluster === undefined) throw new Error("No Cluster in the objects");
  return cluster;
}

// The objects of a state, with its Cluster changed by a function of a copy of it, and more objects.
function variantOf(state: string, change: (cluster: Fields) => void, more: KubeObject[] = []): HostObject[] {
  const objects = fixtureSet(state).map((object) => {
    if (object.kind !== "Cluster") return object;

    const copy = structuredClone(object) as unknown as Fields;

    change(copy);
    return copy as unknown as KubeObject;
  });

  return hostObjects([...objects, ...more]);
}

function sections(): string[] {
  return SECTIONS.filter((name) => screen.queryByTestId(`capi-details-section-${name}`) !== null);
}

// A row of the details, by its name.
function item(name: string, root: ParentNode = document): HTMLElement {
  const found = [...root.querySelectorAll<HTMLElement>("[data-drawer-item]")].find(
    (element) => element.querySelector("[data-drawer-item-name]")?.textContent === name,
  );

  if (found === undefined) throw new Error(`No row ${name}`);
  return found;
}

// The value of a row of the details, without its name.
function valueOf(element: HTMLElement): string {
  return element.textContent?.slice(element.querySelector("[data-drawer-item-name]")?.textContent?.length ?? 0) ?? "";
}

// The value of a row List, without the tooltip of the link to the Machines, which the stub renders hidden next to it.
function doorsOf(section: string): string {
  const row = item("List", screen.getByTestId(`capi-details-section-${section}`)).cloneNode(true) as HTMLElement;

  for (const tooltip of row.querySelectorAll("[hidden]")) tooltip.remove();
  return valueOf(row);
}

// The tooltip of a component of the host, which the stub renders hidden next to it.
function tooltipOf(element: Element): string | null | undefined {
  const next = element.nextElementSibling;

  return next instanceof HTMLElement && next.hidden ? next.textContent : undefined;
}

// A worker Machine that the Cluster of machine-without-node owns, made from the Machine of its stand-alone MachineSet:
// the controller makes the Cluster the owner of a stand-alone Machine
// (core/reconcilers/machine/machine_controller.go:450-459).
function standAloneMachine(): KubeObject {
  const [machine] = ofKind<KubeObject>(fixtureSet("machine-without-node"), "Machine").filter((object) =>
    object.metadata.name.endsWith("-without-node-h5zrd"),
  );
  const copy = structuredClone(machine) as unknown as Fields;

  copy.metadata.name = "freelens-capi-without-node-stand-alone";
  copy.metadata.labels = { "cluster.x-k8s.io/cluster-name": "freelens-capi-without-node" };
  copy.metadata.ownerReferences = [
    { apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: "freelens-capi-without-node" },
  ];
  return copy as unknown as KubeObject;
}

// A MachineDeployment of the Cluster of healthy, a copy of the one that it has with a name of its own.
function anotherDeployment(): KubeObject {
  const [deployment] = ofKind<KubeObject>(fixtureSet("healthy"), "MachineDeployment");
  const copy = structuredClone(deployment) as unknown as Fields;

  copy.metadata.name = "freelens-capi-healthy-md-1";
  return copy as unknown as KubeObject;
}

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
  Common.logger.error.mockClear();
  Renderer.Component.KubeObjectMeta.mockClear();
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the sections of the details (SPEC-0004, The details)", () => {
  // What each section rests on, from the fixture as written: the references, the status, the parts of the workers,
  // the topology and the network of the spec, and the conditions of the status.
  function expectedSections(objects: readonly HostObject[]): string[] {
    const cluster = clusterOf(objects) as unknown as { spec: Fields; status?: Fields };
    const { spec, status } = cluster;
    const parts = objects.some((object) => ["MachineDeployment", "MachinePool"].includes(object.kind ?? ""));

    return SECTIONS.filter((name) => {
      switch (name) {
        case "metadata":
        case "status":
        // For every Cluster, whose buttons say why they are off (SPEC-0022, P1).
        case "access":
          return true;
        case "control-plane":
          return spec.controlPlaneRef !== undefined || status !== undefined;
        case "workers":
          return status?.workers !== undefined || parts;
        case "infrastructure":
          return spec.infrastructureRef !== undefined || status !== undefined;
        case "topology":
          return spec.topology !== undefined;
        case "network":
          return spec.clusterNetwork !== undefined;
        case "conditions":
          return ((status?.conditions as unknown[] | undefined) ?? []).length > 0;
      }
    });
  }

  it.each(STATES)("are shown, or hidden when they have nothing to show, for the Cluster of %s", (state) => {
    const objects = objectsOfStates([state]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(sections()).toEqual(expectedSections(objects));
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("hide the topology of a Cluster without one, and the network of a Cluster that sets none", () => {
    const objects = variantOf("without-topology", (cluster) => {
      delete cluster.spec.clusterNetwork;
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(sections()).toEqual([
      "metadata",
      "status",
      "control-plane",
      "access",
      "workers",
      "infrastructure",
      "conditions",
    ]);
  });

  it("show the metadata of the host in the details of the extension alone, not in the panel", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));
    expect(sections()[0]).toBe("metadata");
    cleanup();

    viewOf(sourceOf(objects), clusterOf(objects), { metadata: false });
    expect(sections()[0]).toBe("status");
  });
});

describe("the status (SPEC-0004, The details, 1)", () => {
  it("names the activity that sets the tone, its threshold and the instant it turns, and turns then", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    const objects = objectsOfStates(["provisioning"]);
    const source = sourceOf(objects);
    const cluster = clusterOf(objects) as unknown as ClusterObject;
    const parts = clusterPartsOf(indexContext(source.objects()), cluster, CAPTURE, new StatusMemo());
    const threshold = parts.row.status.tone.setBy?.activity.threshold;
    const passesAt = threshold?.passesAt ?? 0;

    viewOf(source, clusterOf(objects));

    expect(threshold?.seconds).toBe(1800);
    expect(valueOf(screen.getByTestId("capi-details-tone"))).toBe(
      `In the tone of progress, set by Provisioning of Cluster freelens-capi-provisioning: a warning after 30m, at ${new Date(passesAt).toISOString()}`,
    );

    act(() => {
      vi.advanceTimersByTime(passesAt - CAPTURE + 1000);
    });

    expect(valueOf(screen.getByTestId("capi-details-tone"))).toBe(
      "In the tone of a warning, set by Provisioning of Cluster freelens-capi-provisioning: past its threshold of 30m",
    );
  });

  // The set was captured within the first 30 minutes of its Cluster, in which no activity of it outlasts its threshold
  // (SPEC-0003, P2): the length of the threshold, 10 minutes, is said once the Cluster is older.
  it.each([
    { cluster: "young", minutes: 5, says: (at: string) => `: a warning at ${at}` },
    { cluster: "old", minutes: 60, says: (at: string) => `: a warning after 10m, at ${at}` },
  ])(
    "names the object of the activity that sets the tone, when it is a part of the Cluster, and says the instant of the warning, with the length of the threshold when that gives it: a $cluster Cluster",
    ({ minutes, says }) => {
      vi.setSystemTime(CAPTURE);

      const created = CAPTURE - minutes * 60 * 1000;
      const objects = hostObjects(
        fixtureSet("machine-pool-without-machines").map((object) =>
          object.kind === "Cluster"
            ? { ...object, metadata: { ...object.metadata, creationTimestamp: new Date(created).toISOString() } }
            : object,
        ),
      );
      const source = sourceOf(objects);
      const cluster = clusterOf(objects) as unknown as ClusterObject;
      const parts = clusterPartsOf(indexContext(source.objects()), cluster, CAPTURE, new StatusMemo());
      const passesAt = parts.row.status.tone.setBy?.activity.threshold?.passesAt ?? 0;

      viewOf(source, clusterOf(objects));

      expect(valueOf(screen.getByTestId("capi-details-tone"))).toBe(
        `In the tone of progress, set by Provisioning of KubeadmControlPlane freelens-capi-pool-without-machines-ft5nz${says(new Date(passesAt).toISOString())}`,
      );
    },
  );

  it("shows the activities, each with its state, the instant it started, how long it has lasted and its tone", () => {
    const objects = objectsOfStates(["upgrading"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const rows = screen.getAllByTestId("capi-details-activity-row");
    const marks = screen.getAllByTestId("capi-details-activity");

    expect(marks.map((mark) => mark.getAttribute("data-word"))).toEqual([
      "Provisioning",
      "Upgrading",
      "Rolling out",
      "Scaling down",
    ]);
    expect(marks.every((mark) => ["info", "warning"].includes(mark.getAttribute("data-tone") ?? ""))).toBe(true);
    for (const row of rows) {
      const since = within(row).getByTestId("capi-details-since");

      expect(within(row).getByTestId("host-duration")).toBeDefined();
      expect(since.textContent).toMatch(/^ since \d{4}-/);
      // The instant alone stays on one line: the words around it wrap in a drawer that does not hold them.
      expect(since.className).toBe("");
      expect([...since.children].map((part) => part.className)).toEqual([styles.instant]);
      expect(since.children[0].textContent).toMatch(/^\d{4}-[^ ]+$/);
    }
  });

  it("shows the stage of a deletion, the reason of Deleting and its message, and no health", () => {
    const objects = objectsOfStates(["deleting"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const stage = screen.getByTestId("capi-details-stage");

    expect(stage.textContent).toMatch(/^Stage: WaitingForWorkersDeletion\* MachineDeployments: /);
    expect(within(stage).getAllByTestId("capi-details-line")[0].textContent).toBe(
      "* MachineDeployments: freelens-capi-deleting-md-0-8dcql",
    );
    expect(screen.getByTestId("capi-details-health").textContent).toBe("N/A");
    expect(tooltipOf(screen.getByTestId("capi-details-health"))).toBe("No health: it is deleting");
  });

  it("says that no stage is written yet, with no line, in the drawer, in the tree and in the panel of the host, and no stage of a Cluster that is not being deleted", () => {
    const objects = variantOf("healthy", (cluster) => {
      cluster.metadata.deletionTimestamp = "2025-12-31T23:59:50Z";
    });
    const cluster = clusterOf(objects);
    const expectNoStage = () => {
      const stage = screen.getByTestId("capi-details-stage");

      expect(stage.textContent).toBe("Stage: none written yet");
      expect(within(stage).queryAllByTestId("capi-details-line")).toEqual([]);
      expect(stage.querySelector("ul")).toBeNull();
    };

    viewOf(sourceOf(objects), cluster);
    expectNoStage();
    cleanup();
    viewOf(sourceOf(objects), cluster, { metadata: false, inTree: true });
    expectNoStage();
    cleanup();

    const unpublish = publishPageSource(sourceOf(objects));

    try {
      render(<ClusterPanel object={cluster as unknown as Cluster} {...viewHostOfMocks()} />);
      expectNoStage();
    } finally {
      unpublish();
    }
    cleanup();

    const healthy = objectsOfStates(["healthy"]);

    viewOf(sourceOf(healthy), clusterOf(healthy));
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-details-stage")).toBeNull();
  });

  it("shows the reason of TopologyReconciled and its message for an upgrade", () => {
    const objects = objectsOfStates(["upgrading"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const upgrading = screen
      .getAllByTestId("capi-details-activity-row")
      .find((row) => within(row).getByTestId("capi-details-activity").getAttribute("data-word") === "Upgrading");

    expect(within(upgrading as HTMLElement).getByTestId("capi-details-stage").textContent).toMatch(
      /^TopologyReconciled: ClusterUpgradingCluster is upgrading to v1\.37\.0/,
    );
  });

  it.each([
    [
      "spec.paused",
      () => undefined,
      "Paused by spec.paused, which reaches the Cluster and every object of it whose controller honours it",
    ],
    [
      "the annotation",
      (cluster: Fields) => {
        delete cluster.spec.paused;
        cluster.metadata.annotations = { ...cluster.metadata.annotations, "cluster.x-k8s.io/paused": "" };
      },
      "Paused by the annotation cluster.x-k8s.io/paused, which reaches the Cluster, its topology and its claims of IP addresses, not its machines",
    ],
    [
      "both",
      (cluster: Fields) => {
        cluster.metadata.annotations = { ...cluster.metadata.annotations, "cluster.x-k8s.io/paused": "true" };
      },
      "Paused by spec.paused, which reaches the Cluster and every object of it whose controller honours it, and by the annotation cluster.x-k8s.io/paused",
    ],
  ])("says the form of a pause, %s, and what it reaches", (_form, change, words) => {
    const objects = variantOf("paused", change);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.getByTestId("capi-details-pause").textContent).toBe(words);
    // The button stands beside those words, on their line, and never in them (SPEC-0019).
    expect(screen.getByTestId("capi-details-pause").parentElement?.textContent).toBe(`${words} Resume`);
    expect(within(screen.getByTestId("capi-details-pause")).queryByRole("button")).toBeNull();
  });

  it("shows each mark of freshness with when it began, as an instant and a duration", () => {
    const objects = objectsOfStates(["paused"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const stale = screen.getByTestId("capi-details-stale");

    expect(stale.textContent).toMatch(/^stale Paused since \d{4}-.*, \d{4}-/);
    expect(within(stale).getByTestId("host-duration")).toBeDefined();
  });

  it("shows the mark of freshness next to the health, its causes in a row of their own (P12; SPEC-0003, Freshness)", () => {
    const objects = objectsOfStates(["paused"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(within(item("Health")).getByTestId("capi-details-health-stale").getAttribute("data-word")).toBe("stale");
    expect(screen.getByTestId("capi-details-stale").textContent).toMatch(/^stale Paused/);
    cleanup();

    const healthy = objectsOfStates(["healthy"]);

    viewOf(sourceOf(healthy), clusterOf(healthy));

    expect(within(item("Health")).queryByTestId("capi-details-health-stale")).toBeNull();
  });

  it("shows the failure fields and the phase Failed with their label deprecated", () => {
    const objects = variantOf("healthy", (cluster) => {
      cluster.status.phase = "Failed";
      cluster.status.deprecated = {
        v1beta1: {
          ...cluster.status.deprecated?.v1beta1,
          failureReason: "InvalidConfiguration",
          failureMessage: "the infrastructure refused it",
        },
      };
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(valueOf(screen.getByTestId("capi-details-failure-reason"))).toBe("InvalidConfigurationdeprecated");
    expect(valueOf(screen.getByTestId("capi-details-failure-message"))).toBe("the infrastructure refused itdeprecated");
    expect(valueOf(screen.getByTestId("capi-details-phase"))).toBe(
      "FaileddeprecatedThe project tells no software to decide on the phase of a Cluster.",
    );
  });

  it("hides the failure fields when they are unset, and shows the phase as written with its remark", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.queryByTestId("capi-details-failure-reason")).toBeNull();
    expect(screen.queryByTestId("capi-details-failure-message")).toBeNull();
    expect(valueOf(screen.getByTestId("capi-details-phase"))).toBe(
      "ProvisionedThe project tells no software to decide on the phase of a Cluster.",
    );
  });

  it("shows the health, the condition it rests on, and the count of the MachinePools of unknown health", () => {
    const objects = objectsOfStates(["machine-pool-without-machines"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(valueOf(item("Health"))).toBe("Degraded1 MachinePool of unknown health");
    expect(valueOf(screen.getByTestId("capi-details-rests-on"))).toBe("Available: True");
  });

  it("shows the summary, its status, its reason, the instant of its transition and its message, nested", () => {
    const objects = objectsOfStates(["upgrading"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const summary = screen.getByTestId("capi-details-summary");
    const [first] = within(summary).getAllByRole("listitem");

    expect(valueOf(summary)).toMatch(/^Available: True, Available since 2025-12-31T23:59:37Z\* ControlPlaneAvailable:/);
    expect(
      within(first)
        .getAllByTestId("capi-details-line")
        .map((line) => line.textContent),
    ).toEqual([
      "* ControlPlaneAvailable:",
      "* 1 of 2 Machines has healthy control plane components, at least 1 required",
    ]);
  });

  it("lists the issues, a condition with its reason or a MachinePool with its health, and the notes of the model", () => {
    const objects = objectsOfStates(["machine-pools"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.getAllByTestId("capi-details-issue").map((issue) => issue.textContent)).toEqual([
      "ControlPlaneMachinesReady: False, NotReady",
      "MachinePool freelens-capi-machine-pools-mp-0-th24z: Unhealthy",
    ]);
    expect(valueOf(screen.getByTestId("capi-details-notes"))).toBe(
      "The availability of the controller of cluster-api is not known.",
    );
  });

  it("draws the name of each Machine among the issues as the view asks, and as text in a view that asks nothing (SPEC-0010, P9)", () => {
    const [machine] = objectsOfStates(["machine-pools"]).filter((object) => object.kind === "Machine");
    const read = conditionsOf(machine as unknown as KubeObjectData, { now: CAPTURE });
    const condition = read.state === "read" ? read.conditions.find(({ type }) => type === "Ready") : undefined;

    if (condition === undefined) throw new Error("The Machine has no condition Ready");

    const issues = [
      { form: "machine", name: "worker-1", condition },
      // An object of the cluster with no name, which the model leaves undefined, is named by nothing to open.
      { form: "machine", name: undefined, condition },
    ] as const;
    const words = [`Machine worker-1: Ready ${condition.status}`, `Machine : Ready ${condition.status}`];
    const texts = () => screen.getAllByTestId("capi-details-issue").map((issue) => issue.textContent);
    const { rerender } = render(<IssuesRow issues={issues} />);

    expect(texts()).toEqual(words);
    expect(screen.queryByRole("button")).toBeNull();

    rerender(<IssuesRow issues={issues} renderMachine={(name) => <button type="button">{name}</button>} />);
    expect(texts()).toEqual(words);
    expect(screen.getAllByRole("button").map((button) => button.textContent)).toEqual(["worker-1"]);
  });

  it("shows the spinner, never Unknown, in the place of the marks whose inputs are still loading", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects, { pending: ["machines"] }), clusterOf(objects));

    expect(within(item("Health")).getByTestId("capi-details-spinner")).toBeDefined();
    expect(within(item("Activities")).getByTestId("capi-details-spinner")).toBeDefined();
    expect(screen.queryByTestId("capi-details-health")).toBeNull();
    expect(screen.queryAllByTestId("capi-details-activity")).toEqual([]);
    expect(screen.queryByText("Unknown")).toBeNull();
  });

  it("says that a refresh failed, as an event of the past with its time and its reason, never stale (P25)", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: false, message: "the list after the watch expired failed" };

    viewOf(sourceOf(objects, { refreshes: { machines: failure } }), clusterOf(objects));

    const read = screen.getByTestId("capi-details-read-failure");

    expect(read.textContent).toBe(
      `The Machines could not be read again, at ${new Date(CAPTURE + 60_000).toISOString()}${failure.message}`,
    );
    expect(screen.queryByTestId("capi-details-stale")).toBeNull();
  });

  it("says that a kind could not be read, with the message of the answer and the permission of a refusal", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: true, message: 'machines.cluster.x-k8s.io is forbidden in "freelens-capi-healthy"' };

    viewOf(sourceOf(objects, { failures: { machines: [failure] } }), clusterOf(objects));

    expect(screen.getByTestId("capi-details-read-failure").textContent).toBe(
      `The Machines could not be read${failure.message}Reading them takes get, list and watch on machines of cluster.x-k8s.io.`,
    );
  });
});

describe("the control plane and the infrastructure (SPEC-0004, The details, 2 and 4; P27)", () => {
  function initialized(change?: (condition: Fields) => void): HTMLElement {
    const objects = variantOf("healthy", (cluster) => {
      const condition = cluster.status.conditions.find(
        (entry: { type: string }) => entry.type === "ControlPlaneInitialized",
      );

      change?.(condition);
    });

    viewOf(sourceOf(objects), clusterOf(objects));
    return screen.getByTestId("capi-details-initialized");
  }

  it("reads Initialized Yes, since its transition, in the tone of its weight", () => {
    const answer = within(initialized()).getByTestId("capi-details-answer");

    expect(valueOf(screen.getByTestId("capi-details-initialized"))).toMatch(/^Yes since 2025-12-31T23:59:05Z$/);
    expect(answer.getAttribute("data-tone")).toBe("ok");
  });

  it("reads Initialized No when ControlPlaneInitialized is False", () => {
    const row = initialized((condition) => Object.assign(condition, { status: "False", reason: "NotInitialized" }));

    expect(valueOf(row)).toBe("No (NotInitialized)");
    expect(within(row).getByTestId("capi-details-answer").getAttribute("data-tone")).toBe("error");
  });

  it("reads Initialized Unknown, with its reason, when ControlPlaneInitialized is Unknown with InternalError", () => {
    const row = initialized((condition) => Object.assign(condition, { status: "Unknown", reason: "InternalError" }));

    expect(valueOf(row)).toMatch(/^Unknown/);
    expect(valueOf(row)).toContain("(InternalError)");
    expect(within(row).getByTestId("capi-details-answer").getAttribute("data-tone")).toBe("vague");
  });

  it("reads Initialized Unknown when the Cluster has not written it yet, with the tooltip that it reports none", () => {
    const objects = objectsOfStates(["no-status"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const row = screen.getByTestId("capi-details-initialized");

    expect(within(row).getByTestId("capi-details-answer").getAttribute("data-word")).toBe("Unknown");
    expect(row.textContent).toContain("This Cluster reports none yet");
  });

  it.each([
    ["Yes once it is true", "healthy", undefined, "Yes"],
    [
      "No while it is unset on a Cluster that has a status",
      "healthy",
      (cluster: Fields) => {
        cluster.status.initialization = { controlPlaneInitialized: true };
      },
      "No",
    ],
    ["Unknown while the Cluster has no status", "no-status", undefined, "Unknown"],
  ])("reads Provisioned %s", (_case, state, change, words) => {
    const objects = change === undefined ? objectsOfStates([state]) : variantOf(state, change);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(within(screen.getByTestId("capi-details-provisioned")).getByTestId("capi-details-answer").textContent).toBe(
      words,
    );
  });

  it("shows the counters of the control plane, N/A for one not written, its versions and its endpoint", () => {
    const objects = variantOf("upgrading", (cluster) => {
      delete cluster.status.controlPlane.upToDateReplicas;
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    const plane = screen.getByTestId("capi-details-section-control-plane");

    expect(valueOf(within(plane).getByTestId("capi-details-counters"))).toBe(
      "1 desired, 2 current, 1 ready, 1 available, N/A up to dateNot written yet",
    );
    expect(valueOf(within(plane).getByTestId("capi-details-versions"))).toBe("v1.36.4: 1 Machine, v1.37.0: 1 Machine");
    expect(valueOf(within(plane).getByTestId("capi-details-endpoint"))).toBe("172.19.0.13:6443");
  });

  it("heads the counters of a KamajiControlPlane Replicas, and shows its version from its status.version, with the field and the label (SPEC-0028, P10 to P12)", () => {
    const objects = objectsOfStates(["kamaji-healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const plane = screen.getByTestId("capi-details-section-control-plane");
    const counters = within(plane).getByTestId("capi-details-counters");

    expect(counters.querySelector("[data-drawer-item-name]")?.textContent).toBe("Replicas");
    expect(valueOf(counters)).toBe("1 desired, 1 current, 1 ready, 1 available, 1 up to date");
    expect(valueOf(within(plane).getByTestId("capi-details-versions"))).toBe("v1.36.4 (status.version)deprecated");
    expect(valueOf(within(plane).getByTestId("capi-details-endpoint"))).toBe("172.18.255.200:6443");
  });

  it("shows the spinner in the place of the counters headed Replicas and of the versions while the KamajiControlPlane loads (SPEC-0028, P10, P11)", () => {
    const objects = objectsOfStates(["kamaji-healthy"]);

    viewOf(sourceOf(objects, { pending: ["kamajiControlPlanes"] }), clusterOf(objects));

    const plane = screen.getByTestId("capi-details-section-control-plane");
    const counters = within(plane).getByTestId("capi-details-counters");
    const versions = within(plane).getByTestId("capi-details-versions");

    expect(counters.querySelector("[data-drawer-item-name]")?.textContent).toBe("Replicas");
    expect(within(counters).getByTestId("capi-details-spinner")).toBeDefined();
    expect(valueOf(counters)).toBe("");
    expect(within(versions).getByTestId("capi-details-spinner")).toBeDefined();
    expect(valueOf(versions)).toBe("");
  });

  it("counts the versions that a KamajiControlPlane reports in status.versions in replicas, under the name of that field and with no label (SPEC-0028, P10, P11)", () => {
    // kamaji-healthy, its KamajiControlPlane given by the case the status.versions that the contract names, which no
    // captured KamajiControlPlane writes, and its Cluster copying none.
    const objects = hostObjects(
      fixtureSet("kamaji-healthy").map((object) => {
        if (object.kind !== "KamajiControlPlane") return object;

        const copy = structuredClone(object) as unknown as Fields;

        copy.status.versions = [
          { version: "v1.37.0", replicas: 2 },
          { version: "v1.36.4", replicas: 1 },
        ];
        return copy as unknown as KubeObject;
      }),
    );

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(
      valueOf(within(screen.getByTestId("capi-details-section-control-plane")).getByTestId("capi-details-versions")),
    ).toBe("v1.36.4: 1 replica, v1.37.0: 2 replicas (status.versions)");
  });

  it("shows on kamaji-provisioning one desired replica, N/A for each other counter, and no row Versions (SPEC-0028, P10, P11)", () => {
    const objects = objectsOfStates(["kamaji-provisioning"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const plane = screen.getByTestId("capi-details-section-control-plane");

    expect(valueOf(within(plane).getByTestId("capi-details-counters"))).toBe(
      "1 desired, N/A currentNot written yet, N/A readyNot written yet, N/A availableNot written yet, N/A up to dateNot written yet",
    );
    expect(within(plane).queryByTestId("capi-details-versions")).toBeNull();
  });

  it("says of the counters of the workers of a Cluster with none that the Cluster counts none, and not that they are not written yet (SPEC-0004, Notes and deviations)", () => {
    const objects = objectsOfStates(["control-plane-single"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(
      valueOf(within(screen.getByTestId("capi-details-section-workers")).getByTestId("capi-details-counters")),
    ).toBe(
      ["desired", "current", "ready", "available", "up to date"]
        .map((label) => `N/A ${label}The Cluster counts none`)
        .join(", "),
    );
  });

  it("keeps the heading Machines of the counters of a KubeadmControlPlane (SPEC-0028, P10)", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const plane = screen.getByTestId("capi-details-section-control-plane");

    expect(
      within(plane).getByTestId("capi-details-counters").querySelector("[data-drawer-item-name]")?.textContent,
    ).toBe("Machines");
  });

  it("shows the control plane object with its health and its activities", () => {
    const objects = objectsOfStates(["upgrading"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const plane = screen.getByTestId("capi-details-section-control-plane");

    expect(within(plane).getByTestId("capi-details-control-plane-reference").textContent).toBe(
      "KubeadmControlPlane freelens-capi-upgrading-52g8b",
    );
    expect(within(plane).getByTestId("capi-details-control-plane-reference-health").getAttribute("data-word")).toBe(
      "Degraded",
    );
    expect(
      within(plane)
        .getAllByTestId("capi-details-control-plane-reference-activity")
        .map((mark) => mark.getAttribute("data-word")),
    ).toEqual(["Provisioning", "Upgrading", "Rolling out", "Scaling down"]);
  });

  // The host drops the test id of a table, and the drawer itself scrolled sideways for the tables.
  it("draws each table of its parts in a box that the keyboard reaches, named by its section, which scrolls in the place of the drawer (SPEC-0004, Notes and deviations)", () => {
    const noReference = variantOf("without-topology", (cluster) => {
      delete cluster.spec.controlPlaneRef;
    });
    const healthy = objectsOfStates(["healthy"]);

    for (const [objects, testId, label] of [
      [noReference, "capi-details-control-plane-machines", "Control plane"],
      [healthy, "capi-details-workers", "Workers"],
      [healthy, "capi-details-topology-parts", "Parts"],
    ] as const) {
      viewOf(sourceOf(objects), clusterOf(objects));

      const box = screen.getByTestId(testId);

      expect([box.className, box.getAttribute("aria-label"), box.tabIndex]).toEqual([styles.tableBox, label, 0]);
      expect([...box.children].map((child) => child.hasAttribute("data-host-table"))).toEqual([true]);
      cleanup();
    }
  });

  it("shows the control plane Machines of a Cluster that names no control plane as its rows (SPEC-0001, R3.7)", () => {
    const objects = variantOf("without-topology", (cluster) => {
      delete cluster.spec.controlPlaneRef;
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    const rows = within(screen.getByTestId("capi-details-control-plane-machines")).getAllByTestId("capi-details-part");

    expect(rows.map((row) => within(row).getByTestId("capi-details-part-name").textContent)).toEqual(
      ofKind<KubeObject>(fixtureSet("without-topology"), "Machine")
        .filter((machine) => machine.metadata.labels?.["cluster.x-k8s.io/control-plane"] !== undefined)
        .map((machine) => machine.metadata.name),
    );
  });

  it("shows the failure domains, each with whether it suits the control plane", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const domains = valueOf(screen.getByTestId("capi-details-failure-domains"));

    expect(domains).toMatch(/^fd1, for the control plane/);
    expect(domains).toContain("fd6, not for the control plane");
  });
});

describe("the workers (SPEC-0004, The details, 3; P17)", () => {
  it("give one row to each part that the Cluster sums, a MachineSet and a worker Machine that it owns included", () => {
    const objects = variantOf("machine-without-node", () => undefined, [standAloneMachine()]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const rows = within(screen.getByTestId("capi-details-workers")).getAllByTestId("capi-details-part");
    const column = (testId: string) => rows.map((row) => within(row).getByTestId(testId).textContent);

    expect(rows.map((row) => row.firstElementChild?.textContent)).toEqual([
      "MachineDeployment",
      "MachineSet",
      "Machine",
    ]);
    expect(column("capi-details-part-name")).toEqual([
      "freelens-capi-without-node-md-0-glbqj",
      "freelens-capi-without-node-without-node",
      "freelens-capi-without-node-stand-alone",
    ]);
    expect(column("capi-details-part-replicas")).toEqual(["1/1", "0/1", "0/1"]);

    // Each row shows what the model computes for its object (SPEC-0003, "How a view uses it").
    const source = sourceOf(objects);
    const parts = clusterPartsOf(
      indexContext(source.objects()),
      clusterOf(objects) as unknown as ClusterObject,
      CAPTURE,
      new StatusMemo(),
    );
    const computed = [parts.machineDeployments, parts.machineSets, parts.workerMachines].flatMap((found) =>
      typeof found === "string" ? [] : found.map((part) => part.status.health.health),
    );

    expect(rows.map((row) => within(row).getByTestId("capi-details-part-health").getAttribute("data-word"))).toEqual(
      computed,
    );
  });

  it("leave out the MachineSet of a MachineDeployment, which the Cluster does not own, and its Machines", () => {
    const objects = objectsOfStates(["machine-without-node"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const names = within(screen.getByTestId("capi-details-workers"))
      .getAllByTestId("capi-details-part-name")
      .map((name) => name.textContent);

    expect(names).not.toContain("freelens-capi-without-node-md-0-glbqj-j9nhm");
    expect(names).not.toContain("freelens-capi-without-node-without-node-h5zrd");
  });

  it("show the counters and the versions of the workers", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const workers = screen.getByTestId("capi-details-section-workers");

    expect(valueOf(within(workers).getByTestId("capi-details-counters"))).toBe(
      "2 desired, 2 current, 2 ready, 2 available, 2 up to date",
    );
    expect(valueOf(within(workers).getByTestId("capi-details-versions"))).toBe("v1.37.0: 2 Machines");
  });

  it("say that a MachinePool with no Machines counts the instances of its provider", () => {
    const objects = objectsOfStates(["machine-pool-without-machines"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.getByTestId("capi-details-pool-remark").textContent).toBe(
      "MachinePool freelens-capi-pool-without-machines-mp-0-th24z has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
    );
  });
});

describe("the references between the objects of a Cluster (P18, P32; SPEC-0005, P3, P5)", () => {
  // A reference to an object of Cluster API of the Cluster: a button that opens the tree of the Cluster at its node,
  // with its details, as the maintainer decided for the KubeadmControlPlane, the MachineDeployments, the MachinePools
  // and the ClusterClass, and as SPEC-0005 proposes for the MachineSets, the worker Machines and a name in a message
  // (P5); never a link, and never the details of the host.
  // A name that opens nothing: plain text, with no element of the role link, and a click on it opens nothing.
  function expectText(element: HTMLElement) {
    expect(within(element).queryByRole("link")).toBeNull();
    expect(within(element).queryByRole("button")).toBeNull();
    expect(element.closest("a")).toBeNull();
    fireEvent.click(element);
    expect(host.navigate).not.toHaveBeenCalled();
    expect(host.showDetails).not.toHaveBeenCalled();
  }

  function expectTreeButton(element: HTMLElement, openTree: ReturnType<typeof vi.fn>, cluster: string, node: string) {
    expect(within(element).queryByRole("link")).toBeNull();
    expect(element.closest("a")).toBeNull();
    fireEvent.click(within(element).getByRole("button"));
    expect(openTree).toHaveBeenLastCalledWith(cluster, cluster, node);
    expect(host.navigate).not.toHaveBeenCalled();
    expect(host.showDetails).not.toHaveBeenCalled();
  }

  it("show the KubeadmControlPlane, the parts of the workers and the ClusterClass as buttons that open the tree at their node, and a stand-alone worker Machine as a button that opens its details on the page of the Machines, with a button to its node beside it (SPEC-0008, Changes to the approved specs)", () => {
    const doors = viewHostOfMocks();
    const { openCluster, openTree, openMachine, openList } = doors;
    const cluster = "freelens-capi-without-node";
    // The parts: a MachineDeployment, a MachineSet and a stand-alone worker Machine that the Cluster owns.
    const objects = variantOf("machine-without-node", () => undefined, [standAloneMachine()]);

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    expectTreeButton(
      screen.getByTestId("capi-details-control-plane-reference"),
      openTree,
      cluster,
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-without-node-glvg7",
    );
    expect(screen.getAllByTestId("capi-details-part-name").map((name) => name.textContent)).toEqual([
      "freelens-capi-without-node-md-0-glbqj",
      "freelens-capi-without-node-without-node",
      "freelens-capi-without-node-stand-alone",
    ]);

    const [deployment, set, machine] = screen.getAllByTestId("capi-details-part-name");

    expectTreeButton(
      deployment,
      openTree,
      cluster,
      "cluster.x-k8s.io/MachineDeployment/freelens-capi-without-node-md-0-glbqj",
    );
    expectTreeButton(set, openTree, cluster, "cluster.x-k8s.io/MachineSet/freelens-capi-without-node-without-node");
    expect(openMachine).not.toHaveBeenCalled();

    // The name of the Machine opens its details on the page of the Machines, and nothing of the tree.
    const name = within(machine).getByRole("button");

    openTree.mockClear();
    expect(name.getAttribute("data-capi-opens")).toBe(`machine:${cluster}/freelens-capi-without-node-stand-alone`);
    expect(machine.closest("a")).toBeNull();
    fireEvent.click(name);
    expect(openMachine.mock.calls).toEqual([[cluster, "freelens-capi-without-node-stand-alone"]]);
    expect(openTree).not.toHaveBeenCalled();

    // Beside it, one button keeps its node of the tree, with a label that says which node; the other parts have none.
    const trees = screen.getAllByTestId("capi-details-part-tree");

    expect(trees).toHaveLength(1);
    expect(trees[0].tagName).toBe("BUTTON");
    expect(trees[0].textContent).toBe("tree");
    expect(trees[0].getAttribute("aria-label")).toBe("The node of freelens-capi-without-node-stand-alone in the tree");
    expect(trees[0].getAttribute("data-capi-opens")).toBe(
      "node:cluster.x-k8s.io/Machine/freelens-capi-without-node-stand-alone",
    );
    expect(machine.parentElement?.contains(trees[0])).toBe(true);
    fireEvent.click(trees[0]);
    expect(openTree).toHaveBeenLastCalledWith(
      cluster,
      cluster,
      "cluster.x-k8s.io/Machine/freelens-capi-without-node-stand-alone",
    );
    expect(openMachine).toHaveBeenCalledTimes(1);

    expectTreeButton(
      screen.getByTestId("capi-details-class"),
      openTree,
      cluster,
      "cluster.x-k8s.io/ClusterClass/quick-start",
    );
    expect(openCluster).not.toHaveBeenCalled();
    expect(openList).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    expect(host.showDetails).not.toHaveBeenCalled();
  });

  it("show the link n Machines of the control plane and of the workers, after their counters, each a button that opens the page of the Machines, with the filter by the control plane and with that by the Cluster, as its tooltip and its label say, beside the links to the tree that stay (SPEC-0008, P2; SPEC-0011, P11)", () => {
    const doors = viewHostOfMocks();
    const { openTree, openMachine, openList, openOwnedMachines } = doors;
    const cluster = "freelens-capi-healthy";
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    const controlPlane = screen.getByTestId("capi-details-control-plane-machines-link");
    const workers = screen.getByTestId("capi-details-workers-machines-link");

    // One control plane Machine and two workers, as the fixtures of healthy hold them.
    expect(controlPlane.textContent).toBe("1 Machine");
    expect(workers.textContent).toBe("2 Machines");
    for (const [link, section, opens, words, open, given] of [
      [
        controlPlane,
        "capi-details-section-control-plane",
        "owner:controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy/freelens-capi-healthy-d2lgq",
        "Open the Machines of KubeadmControlPlane freelens-capi-healthy-d2lgq",
        openOwnedMachines,
        [
          {
            group: "controlplane.cluster.x-k8s.io",
            kind: "KubeadmControlPlane",
            namespace: cluster,
            name: "freelens-capi-healthy-d2lgq",
          },
        ],
      ],
      [
        workers,
        "capi-details-section-workers",
        `machines:${cluster}/${cluster}`,
        `Open the Machines of Cluster ${cluster}, those of its control plane included`,
        openList,
        [MACHINES_PAGE, cluster, cluster],
      ],
    ] as const) {
      const names = [...screen.getByTestId(section).querySelectorAll("[data-drawer-item-name]")].map(
        (name) => name.textContent,
      );

      expect(link.tagName).toBe("BUTTON");
      expect(link.closest("a")).toBeNull();
      expect(link.getAttribute("data-capi-opens")).toBe(opens);
      // The name holds the words that the button shows, its count among them.
      expect(link.getAttribute("aria-label")).toBe(`${link.textContent}: ${words}`);
      expect(tooltipOf(link.parentElement as HTMLElement)).toBe(words);
      expect(screen.getByTestId(section).contains(link)).toBe(true);
      // Its row, List, stands after the counters of the section, the row Machines.
      expect(names.indexOf("List")).toBe(names.indexOf("Machines") + 1);
      expect(names.indexOf("Machines")).toBeGreaterThan(-1);
      openList.mockClear();
      openOwnedMachines.mockClear();
      fireEvent.click(link);
      expect(open.mock.calls).toEqual([given]);
      expect(openList.mock.calls.length + openOwnedMachines.mock.calls.length).toBe(1);
    }
    expect(openMachine).not.toHaveBeenCalled();
    expect(openTree).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    // The links to the tree stay: the object of the control plane and the parts of the workers.
    expectTreeButton(
      screen.getByTestId("capi-details-control-plane-reference"),
      openTree,
      cluster,
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    );
    expectTreeButton(
      screen.getAllByTestId("capi-details-part-name")[0],
      openTree,
      cluster,
      "cluster.x-k8s.io/MachineDeployment/freelens-capi-healthy-md-0-m9x7h",
    );
  });

  it("open the Machines of the whole Cluster from the link of a control plane that is not there, and say that they hold those of the workers (SPEC-0008, P2)", () => {
    const doors = viewHostOfMocks();
    const cluster = "freelens-capi-healthy";
    const objects = objectsOfStates(["healthy"]).filter((object) => object.kind !== "KubeadmControlPlane");

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    const link = screen.getByTestId("capi-details-control-plane-machines-link");
    const words = `Open the Machines of Cluster ${cluster}, those of its workers included`;

    expect(link.textContent).toBe("1 Machine");
    expect(link.getAttribute("aria-label")).toBe(`1 Machine: ${words}`);
    expect(tooltipOf(link.parentElement as HTMLElement)).toBe(words);
    expect(link.getAttribute("data-capi-opens")).toBe(`machines:${cluster}/${cluster}`);
    fireEvent.click(link);
    expect(doors.openList.mock.calls).toEqual([[MACHINES_PAGE, cluster, cluster]]);
    expect(doors.openOwnedMachines).not.toHaveBeenCalled();
  });

  it("show the link as Machines, with no count, while the Machines of the namespace load and when the view did not read them (SPEC-0008, P2)", () => {
    const objects = objectsOfStates(["healthy"]);

    for (const options of [
      { pending: ["machines"] },
      { failures: { machines: [{ refused: true, message: "forbidden" }] } },
    ] satisfies SourceOptions[]) {
      const doors = viewHostOfMocks();
      const { unmount } = viewOf(sourceOf(objects, options), clusterOf(objects), { doors });

      for (const [testId, opens] of [
        [
          "capi-details-control-plane-machines-link",
          "owner:controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy/freelens-capi-healthy-d2lgq",
        ],
        ["capi-details-workers-machines-link", "machines:freelens-capi-healthy/freelens-capi-healthy"],
      ]) {
        expect(screen.getByTestId(testId).textContent).toBe("Machines");
        expect(screen.getByTestId(testId).getAttribute("data-capi-opens")).toBe(opens);
      }
      fireEvent.click(screen.getByTestId("capi-details-workers-machines-link"));
      expect(doors.openList.mock.calls).toEqual([[MACHINES_PAGE, "freelens-capi-healthy", "freelens-capi-healthy"]]);
      unmount();
    }
  });

  it("show the door n MachineDeployments of the workers after the link n Machines, on its line, a button with a label that opens the page of the MachineDeployments with the filter by the Cluster alone (SPEC-0009, P5, P10)", () => {
    const cluster = "freelens-capi-healthy";

    for (const [more, words] of [
      [[], "1 MachineDeployment"],
      [[anotherDeployment()], "2 MachineDeployments"],
    ] satisfies [KubeObject[], string][]) {
      const doors = viewHostOfMocks();
      const { openList, ...others } = doors;
      const objects = variantOf("healthy", () => undefined, more);
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects), { doors });
      const door = screen.getByTestId("capi-details-workers-machine-deployments-link");

      expect(door.tagName).toBe("BUTTON");
      expect(door.closest("a")).toBeNull();
      expect(door.textContent).toBe(words);
      expect(door.getAttribute("aria-label")).toBe(`Open the ${words} of Cluster ${cluster}`);
      expect(door.getAttribute("data-capi-opens")).toBe(`machine-deployments:${cluster}/${cluster}`);
      expect(doorsOf("workers")).toBe(
        `2 Machines, ${words}, 1 MachineSet, 2 MachineHealthChecks, MachineDrainRules, IPAddressClaims`,
      );
      expect(doorsOf("control-plane")).toBe("1 Machine");
      fireEvent.click(door);
      expect(openList.mock.calls).toEqual([[MACHINE_DEPLOYMENTS_PAGE, cluster, cluster]]);
      for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
      unmount();
    }

    // The Cluster in a namespace of another name, where every set of the fixtures has one for both: each keeps its place.
    const doors = viewHostOfMocks();
    const elsewhere = anotherDeployment();

    elsewhere.metadata.namespace = "a-namespace";

    const objects = variantOf("healthy", (copy) => (copy.metadata.namespace = "a-namespace"), [elsewhere]);

    viewOf(sourceOf(objects), clusterOf(objects), { doors });
    fireEvent.click(screen.getByTestId("capi-details-workers-machine-deployments-link"));
    expect(doors.openList.mock.calls).toEqual([[MACHINE_DEPLOYMENTS_PAGE, "a-namespace", cluster]]);
  });

  it("show the door n MachineSets of the workers after that of the MachineDeployments, on its line, a button with a label that opens the page of the MachineSets with the filter by the Cluster alone (SPEC-0009, P5, P10)", () => {
    for (const [state, line, words, after] of [
      ["healthy", "2 Machines, 1 MachineDeployment", "1 MachineSet", ", 2 MachineHealthChecks"],
      // The new one and the old one of a rollout.
      ["rolling-out", "3 Machines, 1 MachineDeployment", "2 MachineSets", ", 2 MachineHealthChecks"],
      ["rollout-states", "5 Machines, 3 MachineDeployments", "4 MachineSets", ""],
    ]) {
      const cluster = `freelens-capi-${state}`;
      const doors = viewHostOfMocks();
      const { openList, ...others } = doors;
      const objects = objectsOfStates([state]);
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects), { doors });
      const door = screen.getByTestId("capi-details-workers-machine-sets-link");

      expect(door.tagName).toBe("BUTTON");
      expect(door.closest("a")).toBeNull();
      expect(door.textContent).toBe(words);
      expect(door.getAttribute("aria-label")).toBe(`Open the ${words} of Cluster ${cluster}`);
      expect(door.getAttribute("data-capi-opens")).toBe(`machine-sets:${cluster}/${cluster}`);
      expect(doorsOf("workers")).toBe(`${line}, ${words}${after}, MachineDrainRules, IPAddressClaims`);
      fireEvent.click(door);
      expect(openList.mock.calls).toEqual([[MACHINE_SETS_PAGE, cluster, cluster]]);
      for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("leave the doors to the MachineDeployments and to the MachineSets out for a Cluster that has none, with the link to the Machines and the doors to the MachineDrainRules and to the IPAddressClaims alone on its line (SPEC-0009, P5)", () => {
    // The Machines of the set alone: its MachinePool and its health check have doors of their own on the same line
    // (SPEC-0010; SPEC-0013, P12).
    const objects = objectsOfStates(["machine-pools"]).filter(
      (object) => object.kind !== "MachinePool" && object.kind !== "MachineHealthCheck",
    );

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.queryByTestId("capi-details-workers-machine-deployments-link")).toBeNull();
    expect(screen.queryByTestId("capi-details-workers-machine-sets-link")).toBeNull();
    expect(doorsOf("workers")).toMatch(/^\d+ Machines?, MachineDrainRules, IPAddressClaims$/);
  });

  it.each([
    [
      "machineDeployments",
      "machine-deployments",
      "MachineDeployments",
      "2 Machines, MachineDeployments, 1 MachineSet, 2 MachineHealthChecks, MachineDrainRules, IPAddressClaims",
    ],
    [
      "machineSets",
      "machine-sets",
      "MachineSets",
      "2 Machines, 1 MachineDeployment, MachineSets, 2 MachineHealthChecks, MachineDrainRules, IPAddressClaims",
    ],
    [
      "healthChecks",
      "machine-health-checks",
      "MachineHealthChecks",
      "2 Machines, 1 MachineDeployment, 1 MachineSet, MachineHealthChecks, MachineDrainRules, IPAddressClaims",
    ],
  ] as const)(
    "show the door to the %s as their name, with no number, while they load and when the view did not read them (SPEC-0009, P5; SPEC-0013, P12)",
    (kind, page, noun, line) => {
      const cluster = "freelens-capi-healthy";
      const objects = objectsOfStates(["healthy"]);

      for (const options of [
        { pending: [kind] },
        { failures: { [kind]: [{ refused: true, message: "forbidden" }] } },
      ] satisfies SourceOptions[]) {
        const { unmount } = viewOf(sourceOf(objects, options), clusterOf(objects));
        const door = screen.getByTestId(`capi-details-workers-${page}-link`);

        expect(door.textContent).toBe(noun);
        expect(door.getAttribute("aria-label")).toBe(`Open the ${noun} of Cluster ${cluster}`);
        expect(door.getAttribute("data-capi-opens")).toBe(`${page}:${cluster}/${cluster}`);
        expect(doorsOf("workers")).toBe(line);
        unmount();
      }
    },
  );

  it("show the door to the MachinePools of the Cluster in the row List of the workers, after the link to the Machines: a button that opens their page with the filter by the Cluster, with a label that says so (SPEC-0010, The page and its sidebar entry)", () => {
    const cluster = "freelens-capi-machine-pools";
    const [plain] = ofKind<KubeObject>(fixtureSet("machine-pools"), "MachinePool");
    const second = structuredClone(plain) as unknown as Fields;

    second.metadata.name = "freelens-capi-machine-pools-mp-1";
    second.metadata.uid = "uid-of-a-second-pool";

    for (const [words, objects] of [
      ["1 MachinePool", variantOf("machine-pools", () => undefined)],
      ["2 MachinePools", variantOf("machine-pools", () => undefined, [second as unknown as KubeObject])],
    ] as const) {
      const doors = viewHostOfMocks();
      const { openList, ...others } = doors;
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects), { doors });
      const door = screen.getByTestId("capi-details-workers-machine-pools-link");
      const list = item("List", screen.getByTestId("capi-details-section-workers"));

      expect(door.tagName).toBe("BUTTON");
      expect(door.closest("a")).toBeNull();
      expect(door.textContent).toBe(words);
      expect(door.getAttribute("aria-label")).toBe(`Open the ${words} of Cluster ${cluster}`);
      expect(door.getAttribute("data-capi-opens")).toBe(`machine-pools:${cluster}/${cluster}`);
      expect([...list.querySelectorAll("button")]).toEqual([
        screen.getByTestId("capi-details-workers-machines-link"),
        door,
        // That of the health checks, after it (SPEC-0013, P12).
        screen.getByTestId("capi-details-workers-machine-health-checks-link"),
        screen.getByTestId("capi-details-workers-machine-drain-rules-link"),
        screen.getByTestId("capi-details-workers-ip-addresses-link"),
      ]);
      fireEvent.click(door);
      expect(openList.mock.calls).toEqual([[MACHINE_POOLS_PAGE, cluster, cluster]]);
      for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
      expect(host.navigate).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("show the door IPAddressClaims last in the row List of the workers, with no number whatever the Cluster has, a button with a label that opens the page of the IP addresses with the filter by the Cluster alone (SPEC-0015, P13)", () => {
    // A Cluster whose claims the fixtures hold, one with none, and one with a door of each other kind of the row.
    for (const state of ["ip-addresses", "healthy", "machine-pools"]) {
      const cluster = `freelens-capi-${state}`;
      const doors = viewHostOfMocks();
      const { openList, ...others } = doors;
      const objects = objectsOfStates([state]);
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects), { doors });
      const door = screen.getByTestId("capi-details-workers-ip-addresses-link");
      const list = item("List", screen.getByTestId("capi-details-section-workers"));

      expect(door.tagName, state).toBe("BUTTON");
      expect(door.textContent, state).toBe("IPAddressClaims");
      expect(door.getAttribute("aria-label")).toBe(`Open the IPAddressClaims of Cluster ${cluster}`);
      expect(door.getAttribute("data-capi-opens")).toBe(`ip-addresses:${cluster}/${cluster}`);
      expect([...list.querySelectorAll("button")].at(-1), state).toBe(door);
      fireEvent.click(door);
      expect(openList.mock.calls).toEqual([[IP_ADDRESSES_PAGE, cluster, cluster]]);
      for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("show the door MachineDrainRules in the row List of the workers, before that of the IPAddressClaims, with no number whatever the rules of the namespace, on a Cluster with no worker too: a button with a label that opens the page of the drain rules with the filter by the Cluster alone (SPEC-0013, P12)", () => {
    // A Cluster in whose namespace the fixtures hold rules, one with none, and one with no worker.
    for (const state of ["health-check-states", "healthy", "ip-addresses"]) {
      const cluster = `freelens-capi-${state}`;
      const doors = viewHostOfMocks();
      const { openList, ...others } = doors;
      const objects = objectsOfStates([state]);
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects), { doors });
      const door = screen.getByTestId("capi-details-workers-machine-drain-rules-link");
      const list = item("List", screen.getByTestId("capi-details-section-workers"));

      expect(door.tagName, state).toBe("BUTTON");
      expect(door.textContent, state).toBe("MachineDrainRules");
      expect(door.getAttribute("aria-label")).toBe(`Open the MachineDrainRules of Cluster ${cluster}`);
      expect(door.getAttribute("data-capi-opens")).toBe(`machine-drain-rules:${cluster}/${cluster}`);
      expect([...list.querySelectorAll("button")].at(-2), state).toBe(door);
      fireEvent.click(door);
      expect(openList.mock.calls).toEqual([[MACHINE_DRAIN_RULES_PAGE, cluster, cluster]]);
      for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
      unmount();
    }
  });

  it("show the door as MachinePools, with no count, while the MachinePools of the namespace load and when the view did not read them, and no door for a Cluster that has none", () => {
    const objects = objectsOfStates(["machine-pools"]);

    for (const options of [
      { pending: ["machinePools"] },
      { failures: { machinePools: [{ refused: true, message: "forbidden" }] } },
    ] satisfies SourceOptions[]) {
      const { unmount } = viewOf(sourceOf(objects, options), clusterOf(objects));
      const door = screen.getByTestId("capi-details-workers-machine-pools-link");

      expect(door.textContent).toBe("MachinePools");
      expect(door.getAttribute("aria-label")).toBe("Open the MachinePools of Cluster freelens-capi-machine-pools");
      expect(door.getAttribute("data-capi-opens")).toBe(
        "machine-pools:freelens-capi-machine-pools/freelens-capi-machine-pools",
      );
      unmount();
    }

    const none = objectsOfStates(["healthy"]);

    viewOf(sourceOf(none), clusterOf(none));
    expect(screen.getByTestId("capi-details-workers-machines-link")).toBeDefined();
    expect(screen.queryByTestId("capi-details-workers-machine-pools-link")).toBeNull();
  });

  it("show the door n MachineHealthChecks after those of the workers on their line, a button with a label that opens their page with the filter by the Cluster alone, and none for a Cluster that has none nor in the details of the root of the tree (SPEC-0013, P12; SPEC-0005, P5)", () => {
    for (const [state, words] of [
      ["healthy", "2 MachineHealthChecks"],
      ["machine-pools", "1 MachineHealthCheck"],
    ]) {
      const cluster = `freelens-capi-${state}`;
      const doors = viewHostOfMocks();
      const { openList, ...others } = doors;
      const objects = objectsOfStates([state]);
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects), { doors });
      const door = screen.getByTestId("capi-details-workers-machine-health-checks-link");
      const list = item("List", screen.getByTestId("capi-details-section-workers"));

      expect(door.tagName).toBe("BUTTON");
      expect(door.closest("a")).toBeNull();
      expect(door.textContent).toBe(words);
      expect(door.getAttribute("aria-label")).toBe(`Open the ${words} of Cluster ${cluster}`);
      expect(door.getAttribute("data-capi-opens")).toBe(`machine-health-checks:${cluster}/${cluster}`);
      // Those to the drain rules and to the claims are the last (SPEC-0013, P12; SPEC-0015, P13).
      expect([...list.querySelectorAll("button")].at(-3)).toBe(door);
      fireEvent.click(door);
      expect(openList.mock.calls).toEqual([[MACHINE_HEALTH_CHECKS_PAGE, cluster, cluster]]);
      for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
      unmount();
    }

    const without = objectsOfStates(["machine-states"]);
    const { unmount } = viewOf(sourceOf(without), clusterOf(without));

    expect(screen.getByTestId("capi-details-workers-machines-link")).toBeDefined();
    expect(screen.queryByTestId("capi-details-workers-machine-health-checks-link")).toBeNull();
    unmount();

    const healthy = objectsOfStates(["healthy"]);

    viewOf(sourceOf(healthy), clusterOf(healthy), { inTree: true });
    expect(screen.getByTestId("capi-details-section-workers")).toBeDefined();
    expect(document.querySelector('[data-capi-opens^="machine-health-check"]')).toBeNull();
  });

  it("give no door to the MachinePools in the details of the root of the tree, which keeps the node of each (SPEC-0010, The page and its sidebar entry; SPEC-0005, P5)", () => {
    const doors = viewHostOfMocks();
    const { openTree, ...others } = doors;
    const objects = objectsOfStates(["machine-pools"]);

    viewOf(sourceOf(objects), clusterOf(objects), { doors, inTree: true });

    expect(screen.getByTestId("capi-details-section-workers")).toBeDefined();
    expect(screen.queryByTestId("capi-details-workers-machine-pools-link")).toBeNull();
    expect(document.querySelector('[data-capi-opens^="machine-pool"]')).toBeNull();

    const [pool] = screen.getAllByTestId("capi-details-part-name");

    expectTreeButton(pool, openTree, "freelens-capi-machine-pools", `cluster.x-k8s.io/MachinePool/${pool.textContent}`);
    for (const open of Object.values(others)) expect(open).not.toHaveBeenCalled();
  });

  it("leave the section Workers out of the details of the root of the tree for a Cluster with no worker, whose doors the tree does not draw, and keep it on the page for the door to the IPAddressClaims (SPEC-0015, P13; SPEC-0004, The details)", () => {
    const objects = objectsOfStates(["ip-addresses"]);
    const cluster = clusterOf(objects);

    // With no counter of its status either, the section holds its doors alone.
    delete (cluster as { status?: { workers?: unknown } }).status?.workers;

    const tree = viewOf(sourceOf(objects), cluster, { inTree: true });

    expect(screen.getByTestId("capi-details-section-control-plane")).toBeDefined();
    expect(screen.queryByTestId("capi-details-section-workers")).toBeNull();
    tree.unmount();

    viewOf(sourceOf(objects), cluster);

    expect(screen.getByTestId("capi-details-section-workers").textContent).toContain("IPAddressClaims");
  });

  it("keep the nodes of the tree in the details of its root: no link to the page of the Machines, nor to that of the MachineDeployments or of the MachineSets, and a Machine among the parts or in a message opens its node (SPEC-0008, P2; SPEC-0009, P5; SPEC-0005, P5)", () => {
    const doors = viewHostOfMocks();
    const { openTree, openMachine, openList } = doors;
    const cluster = "freelens-capi-without-node";
    const objects = variantOf(
      "machine-without-node",
      (changed) => {
        changed.status.conditions.push({
          type: "ExampleGate",
          status: "False",
          reason: "Waiting",
          message: "* Machine freelens-capi-without-node-stand-alone: waiting",
          lastTransitionTime: "2025-12-31T23:59:00Z",
        });
      },
      [standAloneMachine()],
    );

    viewOf(sourceOf(objects), clusterOf(objects), { doors, inTree: true });

    expect(screen.queryByTestId("capi-details-control-plane-machines-link")).toBeNull();
    expect(screen.queryByTestId("capi-details-workers-machines-link")).toBeNull();
    expect(screen.queryByTestId("capi-details-workers-machine-deployments-link")).toBeNull();
    expect(screen.queryByTestId("capi-details-workers-machine-sets-link")).toBeNull();
    expect(screen.queryByTestId("capi-details-part-tree")).toBeNull();
    expect(document.querySelector('[data-capi-opens^="machine"]')).toBeNull();

    const machine = screen.getAllByTestId("capi-details-part-name")[2];
    const line = screen
      .getAllByTestId("capi-details-line")
      .find((element) => element.textContent === "* Machine freelens-capi-without-node-stand-alone: waiting");

    expect(line).toBeDefined();
    for (const element of [machine, line as HTMLElement]) {
      expectTreeButton(element, openTree, cluster, "cluster.x-k8s.io/Machine/freelens-capi-without-node-stand-alone");
    }
    expect(openMachine).not.toHaveBeenCalled();
    expect(openList).not.toHaveBeenCalled();
  });

  it("open the ClusterClass that the Cluster names in another namespace at its node, by that namespace and its name", () => {
    const doors = viewHostOfMocks();
    const { openTree } = doors;
    const objects = variantOf("healthy", (cluster) => {
      ((cluster.spec as Fields).topology as { classRef: { namespace?: string } }).classRef.namespace =
        "freelens-capi-classes";
    });

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    expect(screen.getByTestId("capi-details-class").textContent).toMatch(/freelens-capi-classes\/quick-start/);
    expectTreeButton(
      screen.getByTestId("capi-details-class"),
      openTree,
      "freelens-capi-healthy",
      "cluster.x-k8s.io/ClusterClass/freelens-capi-classes/quick-start",
    );
  });

  it("show a MachinePool among the parts as a button that opens the tree at its node, and a Machine named in a message as a button that opens its details on the page of the Machines (SPEC-0008, Changes to the approved specs)", () => {
    const doors = viewHostOfMocks();
    const { openCluster, openTree, openMachine, openMachinePool } = doors;
    const cluster = "freelens-capi-machine-pools";
    const objects = objectsOfStates(["machine-pools"]);

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    const [pool] = screen.getAllByTestId("capi-details-part-name");

    expectTreeButton(pool, openTree, cluster, `cluster.x-k8s.io/MachinePool/${pool.textContent}`);
    // Its details on the page of its kind stay for the other views that name it (SPEC-0010, P14).
    expect(openMachinePool).not.toHaveBeenCalled();

    const line = screen
      .getAllByTestId("capi-details-line")
      .find((element) => element.textContent?.startsWith("* Machine freelens-capi-machine-pools-"));
    const machine = /^\* Machine (\S+):/.exec(line?.textContent ?? "")?.[1] ?? "";

    expect(line).toBeDefined();
    expect(machine).not.toBe("");

    const name = within(line as HTMLElement).getByRole("button");

    openTree.mockClear();
    expect(within(line as HTMLElement).queryByRole("link")).toBeNull();
    expect(name.textContent).toBe(machine);
    expect(name.getAttribute("data-capi-opens")).toBe(`machine:${cluster}/${machine}`);
    fireEvent.click(name);
    expect(openMachine.mock.calls).toEqual([[cluster, machine]]);
    expect(openTree).not.toHaveBeenCalled();
    expect(openCluster).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    expect(host.showDetails).not.toHaveBeenCalled();
  });

  it("show a MachineSet named in a message as a button that opens its details on the page of its kind where the view gives the way to them, and as text where it gives none (SPEC-0009, P11)", () => {
    const openMachineSet = vi.fn();
    const lines = [
      {
        text: "MachineSet md-0-abc: waiting",
        bullet: true,
        subject: { kind: "MachineSet", names: ["md-0-abc"], length: "MachineSet md-0-abc".length },
        children: [],
      },
    ] satisfies Parameters<typeof Lines>[0]["lines"];
    const links = {
      target: () => ({ form: "machine-set", namespace: "ns", name: "md-0-abc" }) as const,
      openCluster: vi.fn(),
      openNode: vi.fn(),
    };
    const { rerender } = render(<Lines lines={lines} links={{ ...links, openMachineSet }} />);
    const name = screen.getByRole("button", { name: "md-0-abc" });

    expect(name.getAttribute("data-capi-opens")).toBe("machine-set:ns/md-0-abc");
    fireEvent.click(name);
    expect(openMachineSet.mock.calls).toEqual([["ns", "md-0-abc"]]);

    rerender(<Lines lines={lines} links={links} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("capi-details-line").textContent).toBe("* MachineSet md-0-abc: waiting");
  });

  it("show a MachineDeployment named in a message the same way, in the details of a MachineSet (SPEC-0009, P11)", () => {
    const openMachineDeployment = vi.fn();
    const lines = [
      {
        text: "MachineDeployment md-0: waiting",
        bullet: true,
        subject: { kind: "MachineDeployment", names: ["md-0"], length: "MachineDeployment md-0".length },
        children: [],
      },
    ] satisfies Parameters<typeof Lines>[0]["lines"];
    const links = {
      target: () => ({ form: "machine-deployment", namespace: "ns", name: "md-0" }) as const,
      openCluster: vi.fn(),
      openNode: vi.fn(),
    };
    const { rerender } = render(<Lines lines={lines} links={{ ...links, openMachineDeployment }} />);
    const name = screen.getByRole("button", { name: "md-0" });

    expect(name.getAttribute("data-capi-opens")).toBe("machine-deployment:ns/md-0");
    fireEvent.click(name);
    expect(openMachineDeployment.mock.calls).toEqual([["ns", "md-0"]]);

    rerender(<Lines lines={lines} links={links} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("capi-details-line").textContent).toBe("* MachineDeployment md-0: waiting");
  });

  it("show the MachineSet of a row that gives the name with its chances to break, and what its button opens, with both, and its name so written as text where the view gives no way to it (SPEC-0009, P11; SPEC-0011, Keyboard and focus)", () => {
    const openMachineSet = vi.fn();
    const links = {
      target: () => ({ form: "machine-set", namespace: "ns", name: "md-0-abc" }) as const,
      openCluster: vi.fn(),
      openNode: vi.fn(),
    };
    const named = (
      <>
        md-0-
        <wbr />
        abc
      </>
    );
    const { container, rerender } = render(
      <SubjectName
        kind="MachineSet"
        name="md-0-abc"
        links={{ ...links, openMachineSet }}
        label="Open the details of md-0-abc"
      >
        {named}
      </SubjectName>,
    );
    const button = screen.getByRole("button", { name: "Open the details of md-0-abc" });

    expect(button.textContent).toBe("md-0-abc");
    expect(button.querySelector("wbr")).not.toBeNull();
    fireEvent.click(button);
    expect(openMachineSet.mock.calls).toEqual([["ns", "md-0-abc"]]);

    rerender(
      <SubjectName kind="MachineSet" name="md-0-abc" links={links}>
        {named}
      </SubjectName>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.textContent).toBe("md-0-abc");
    expect(container.querySelector("wbr")).not.toBeNull();
  });

  it("open the page of the tree from the row Tree, before the Status, in the details and in the panel", () => {
    const doors = viewHostOfMocks();
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    const sections = [...document.querySelectorAll("[data-testid^='capi-details-section-']")].map((section) =>
      section.getAttribute("data-testid"),
    );

    expect(sections.indexOf("capi-details-section-tree")).toBe(sections.indexOf("capi-details-section-status") - 1);
    expect(screen.getByTestId("capi-details-open-tree").textContent).toBe("Open the tree of this Cluster");
    fireEvent.click(screen.getByTestId("capi-details-open-tree"));
    expect(doors.openTree).toHaveBeenCalledWith("freelens-capi-healthy", "freelens-capi-healthy");
  });

  // SPEC-0007, P10: every button of the details says in `data-capi-opens` what it opens, and a click on it opens that.
  it("say what each button of the details opens, in its attribute, and open that on a click (SPEC-0007, P10)", () => {
    // Four states, one with a MachinePool, and `healthy` with a message that names a Cluster, whose name opens the
    // details of that Cluster.
    const named = variantOf("healthy", (cluster) => {
      cluster.status.conditions.push({
        type: "ExampleGate",
        status: "False",
        reason: "Waiting",
        message: "* Cluster freelens-capi-healthy: waiting",
        lastTransitionTime: "2025-12-31T23:59:00Z",
      });
    });
    const forms = new Set<string>();

    for (const [state, objects] of [
      ...["healthy", "deleting", "rolling-out", "machine-pools"].map(
        (state) => [state, objectsOfStates([state])] as const,
      ),
      ["healthy with a message that names a Cluster", named] as const,
    ]) {
      const doors = viewHostOfMocks();
      const { openCluster, openTree, openMachine, openList, openOwnedMachines } = doors;
      const opened = Object.values(doors);
      const cluster = clusterOf(objects);
      const { unmount } = viewOf(sourceOf(objects), cluster, { doors });
      // Those of the section Access open no object, and say so by no attribute, so that no walk presses them (SPEC-0022).
      const ofAccess = [...screen.getByTestId("capi-details-section-access").querySelectorAll("button")];
      const buttons = [...document.querySelectorAll<HTMLButtonElement>(`button.${styles.textButton}`)].filter(
        // The button of the upgrade opens the confirmation, and no object: it names none.
        (button) => !ofAccess.includes(button) && button.dataset.testid !== UPGRADE_BUTTON,
      );

      expect(ofAccess.length, state).toBeGreaterThan(1);
      expect(ofAccess.filter((button) => button.hasAttribute("data-capi-opens"))).toEqual([]);
      expect(buttons.length, state).toBeGreaterThan(1);
      for (const button of buttons) {
        const opens = button.getAttribute("data-capi-opens") ?? "";
        const [what, ...rest] = opens.split(":");
        const target = rest.join(":");

        forms.add(what);
        for (const open of opened) open.mockClear();
        fireEvent.click(button);
        // One way alone is taken, the one that the attribute names.
        expect(
          opened.reduce((calls, open) => calls + open.mock.calls.length, 0),
          `${state}: ${opens}`,
        ).toBe(1);
        if (what === "tree") {
          expect(openTree, `${state}: ${opens}`).toHaveBeenCalledWith(...target.split("/"));
        } else if (what === "node") {
          expect(openTree, `${state}: ${opens}`).toHaveBeenCalledWith(cluster.getNs(), cluster.getName(), target);
        } else if (what === "machine") {
          expect(openMachine, `${state}: ${opens}`).toHaveBeenCalledWith(...target.split("/"));
        } else if (what === "owner") {
          const [group, kind, namespace, name] = target.split("/");

          expect(openOwnedMachines, `${state}: ${opens}`).toHaveBeenCalledWith({ group, kind, namespace, name });
        } else if (
          [
            MACHINES_PAGE,
            MACHINE_DEPLOYMENTS_PAGE,
            MACHINE_SETS_PAGE,
            MACHINE_POOLS_PAGE,
            MACHINE_DRAIN_RULES_PAGE,
            MACHINE_HEALTH_CHECKS_PAGE,
            CLUSTER_RESOURCE_SETS_PAGE,
            IP_ADDRESSES_PAGE,
          ].includes(what)
        ) {
          expect(target, `${state}: ${opens}`).toBe(`${cluster.getNs()}/${cluster.getName()}`);
          expect(openList, `${state}: ${opens}`).toHaveBeenCalledWith(what, ...target.split("/"));
        } else {
          expect(what, `${state}: ${button.textContent}`).toBe("cluster");
          expect(openCluster, `${state}: ${opens}`).toHaveBeenCalledWith(...target.split("/"));
        }
      }
      expect(screen.getByTestId("capi-details-open-tree").getAttribute("data-capi-opens")).toBe(
        `tree:${cluster.getNs()}/${cluster.getName()}`,
      );
      unmount();
    }
    // Each form that the details give a button was read, the name of a Cluster in a message among them, those of the
    // page of the Machines, the link of the workers, that of the control plane, by its owner (SPEC-0011, P11), and a
    // Machine named in a message (SPEC-0008, P2), and the doors to the
    // pages of the MachineDeployments and of the MachineSets (SPEC-0009, P5), of the MachinePools (SPEC-0010, "The pass
    // of SPEC-0007"), of the health checks and of the drain rules (SPEC-0013, P12), of the ClusterResourceSets
    // (SPEC-0014, P3) and of the IP addresses (SPEC-0015, P13).
    expect([...forms].sort()).toEqual([
      "cluster",
      "cluster-resource-sets",
      "ip-addresses",
      "machine",
      "machine-deployments",
      "machine-drain-rules",
      "machine-health-checks",
      "machine-pools",
      "machine-sets",
      "machines",
      "node",
      "owner",
      "tree",
    ]);
  });

  it("leave the row Tree out of the details of the root of the tree, which the tree is under (SPEC-0005, P3)", () => {
    const objects = objectsOfStates(["healthy"]);
    const cluster = clusterOf(objects);

    render(
      <ClusterView
        source={sourceOf(objects)}
        namespace={cluster.getNs() ?? ""}
        name={cluster.getName()}
        host={viewHostOfMocks()}
        metadata={true}
        inTree
      />,
    );

    expect(screen.queryByTestId("capi-details-section-tree")).toBeNull();
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("show a control plane named in a message as a button that opens its details on the page of the control planes, from a view that gives the way to them, and as text from one that gives none (SPEC-0011, P7, P11)", () => {
    const controlPlane = {
      group: "controlplane.dev.example",
      kind: "ExampleControlPlane",
      namespace: "team-a",
      name: "blue",
    };
    const openControlPlane = vi.fn<ViewHost["openControlPlane"]>();
    const others = { openCluster: vi.fn(), openNode: vi.fn() };
    const links = { target: () => ({ form: "control-plane" as const, ...controlPlane }), ...others };
    const lines = messageLines(parseConditionMessage("* ExampleControlPlane blue: waiting"));
    const { rerender } = render(<Lines lines={lines} links={{ ...links, openControlPlane }} />);
    const button = screen.getByRole("button");

    expect(button.textContent).toBe("blue");
    expect(button.getAttribute("data-capi-opens")).toBe(
      "control-plane:controlplane.dev.example/ExampleControlPlane/team-a/blue",
    );
    fireEvent.click(button);
    expect(openControlPlane.mock.calls).toEqual([[controlPlane]]);
    expect(others.openCluster).not.toHaveBeenCalled();
    expect(others.openNode).not.toHaveBeenCalled();

    rerender(<Lines lines={lines} links={links} />);
    expect(screen.queryByRole("button")).toBeNull();
    expect(screen.getByTestId("capi-details-line").textContent).toBe("* ExampleControlPlane blue: waiting");
  });

  it("show the control plane of a row that gives the name with its chances to break, and what its button opens, with both, and its name so written as text where the view gives no way to it (SPEC-0011, P11, Keyboard and focus)", () => {
    const controlPlane = {
      group: "controlplane.dev.example",
      kind: "ExampleControlPlane",
      namespace: "team-a",
      name: "a-blue",
    };
    const openControlPlane = vi.fn<ViewHost["openControlPlane"]>();
    const links = {
      target: () => ({ form: "control-plane" as const, ...controlPlane }),
      openCluster: vi.fn(),
      openNode: vi.fn(),
    };
    const named = (
      <>
        a-
        <wbr />
        blue
      </>
    );
    const { container, rerender } = render(
      <SubjectName
        kind="ExampleControlPlane"
        name="a-blue"
        links={{ ...links, openControlPlane }}
        label="Open the details of a-blue"
      >
        {named}
      </SubjectName>,
    );
    const button = screen.getByRole("button", { name: "Open the details of a-blue" });

    expect(button.textContent).toBe("a-blue");
    expect(button.querySelector("wbr")).not.toBeNull();
    fireEvent.click(button);
    expect(openControlPlane.mock.calls).toEqual([[controlPlane]]);

    rerender(
      <SubjectName kind="ExampleControlPlane" name="a-blue" links={links}>
        {named}
      </SubjectName>,
    );
    expect(screen.queryByRole("button")).toBeNull();
    expect(container.textContent).toBe("a-blue");
    expect(container.querySelector("wbr")).not.toBeNull();
  });

  it("show a Cluster named in a message as a button that opens its details only when the view read it", () => {
    const doors = viewHostOfMocks();
    const objects = variantOf("healthy", (cluster) => {
      cluster.status.conditions.push({
        type: "ExampleGate",
        status: "False",
        reason: "Waiting",
        message: "* Cluster freelens-capi-healthy: waiting\n* Cluster not-read-here: waiting",
        lastTransitionTime: "2025-12-31T23:59:00Z",
      });
    });

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    const lines = screen.getAllByTestId("capi-details-line");
    const read = lines.find((line) => line.textContent === "* Cluster freelens-capi-healthy: waiting");
    const unread = lines.find((line) => line.textContent === "* Cluster not-read-here: waiting");

    fireEvent.click(within(read as HTMLElement).getByRole("button"));
    expect(doors.openCluster).toHaveBeenCalledWith("freelens-capi-healthy", "freelens-capi-healthy");
    expect(within(unread as HTMLElement).queryByRole("button")).toBeNull();
    expectText(unread as HTMLElement);
  });

  it("show the infrastructure cluster as a link to the details of the host, at the version of its contract", () => {
    const objects = objectsOfStates(["healthy"]);
    const devCluster = objects.find((object) => object.kind === "DevCluster") as HostObject;

    viewOf(sourceOf(objects), clusterOf(objects));

    const reference = screen.getByTestId("capi-details-infrastructure-reference");
    const link = within(reference).getByRole("link");

    expect(reference.textContent).toBe(`DevCluster ${devCluster.getName()}`);
    expect(link.textContent).toBe(devCluster.getName());
    fireEvent.click(link);
    expect(host.navigate).toHaveBeenCalledWith(`?kube-details=${encodeURIComponent(devCluster.selfLink)}`);
    expect(screen.getByTestId("capi-details-infrastructure-reference-health").getAttribute("data-word")).toBe(
      "Healthy",
    );
    // With its health alone, as "The details" give it.
    expect(screen.queryAllByTestId("capi-details-infrastructure-reference-activity")).toEqual([]);
  });

  it.each([
    [
      "its definition refused",
      { state: "unresolved", reason: "definition-refused", failure: { refused: true, message: "forbidden" } },
      /Its definition could not be read: reading it takes get on customresourcedefinitions of apiextensions\.k8s\.io/,
    ],
    [
      "a definition that names no version that the parser knows",
      { state: "unresolved", reason: "no-known-version", failure: undefined },
      /Its definition names no version of the contract that this extension knows/,
    ],
    [
      "a kind that the cluster does not serve",
      { state: "unresolved", reason: "not-served", failure: undefined },
      /This cluster serves no such kind/,
    ],
  ])("show the infrastructure cluster as text, with why, for %s", (_case, resolution, why) => {
    const objects = objectsOfStates(["healthy"]);
    const reference = { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "" };
    const options: SourceOptions = { resolutions: { devClusters: { ...resolution, reference } as never } };

    viewOf(sourceOf(objects, options), clusterOf(objects));

    const text = screen.getByTestId("capi-details-infrastructure-reference");

    expect(within(text).queryByRole("link")).toBeNull();
    expect(tooltipOf(text)).toMatch(/^infrastructure\.cluster\.x-k8s\.io\. /);
    expect(tooltipOf(text)).toMatch(why);
    expect(screen.getByTestId("capi-details-infrastructure-reference-unread").textContent).toMatch(why);
  });

  it("show as text, with why, an infrastructure cluster that is not in the namespace, which was read", () => {
    const objects = objectsOfStates(["healthy"]).filter((object) => object.kind !== "DevCluster");

    viewOf(sourceOf(objects), clusterOf(objects));

    const text = screen.getByTestId("capi-details-infrastructure-reference");

    expect(within(text).queryByRole("link")).toBeNull();
    expect(tooltipOf(text)).toBe("infrastructure.cluster.x-k8s.io. No such object is in the namespace of the Cluster.");
    // The namespace was read: the row says that the object is not there, and not that it was not read.
    expect(valueOf(screen.getByTestId("capi-details-infrastructure-reference-unread"))).toBe(
      "No such object is in the namespace of the Cluster.",
    );
  });

  it("show as text, with why, an infrastructure cluster whose kind the cluster has, but not at the version of its contract", () => {
    const objects = objectsOfStates(["healthy"]);
    const page = sourceOf(objects);
    // The definition names a version of the contract that the host registered no API for: no store of the kind.
    const without = {
      ...page.objects(),
      infrastructures: new Map([
        ["infrastructure.cluster.x-k8s.io/DevCluster", { key: undefined, items: [], resolution: RESOLVED.devClusters }],
      ]),
    };

    viewOf({ ...page, objects: () => without, index: () => indexContext(without) }, clusterOf(objects));

    const words =
      "This cluster does not serve this kind at the version that the contract label of its definition names.";

    expect(tooltipOf(screen.getByTestId("capi-details-infrastructure-reference"))).toBe(
      `infrastructure.cluster.x-k8s.io. ${words}`,
    );
    expect(valueOf(screen.getByTestId("capi-details-infrastructure-reference-unread"))).toBe(`Not read. ${words}`);
  });

  it("say why a control plane of a kind that holds the configuration of kubeadm was not read, its name a button to its node in the tree and no link (Safety)", () => {
    const reference = { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlaneTemplate", name: "one" };
    const objects = variantOf("healthy", (cluster) => {
      cluster.spec.controlPlaneRef = reference;
    });
    const page = sourceOf(objects);
    const without = {
      ...page.objects(),
      controlPlanes: new Map([
        [
          `${reference.apiGroup}/${reference.kind}`,
          { key: undefined, items: [], resolution: resolveReference(reference, { state: "not-served" }) },
        ],
      ]),
    };

    viewOf({ ...page, objects: () => without, index: () => indexContext(without) }, clusterOf(objects));

    const text = screen.getByTestId("capi-details-control-plane-reference");
    const words = "Its kind holds a kubeadm configuration, which this extension does not read through a reference.";

    expect(within(text).queryByRole("link")).toBeNull();
    expect(within(text).getByRole("button").getAttribute("data-capi-opens")).toBe(
      "node:controlplane.cluster.x-k8s.io/KubeadmControlPlaneTemplate/one",
    );
    expect(valueOf(screen.getByTestId("capi-details-control-plane-reference-unread"))).toBe(`Not read. ${words}`);
  });

  it("show the metadata of the host with the namespace and the owners hidden there, as the badge and as text where the host puts them", () => {
    const objects = variantOf("healthy", (cluster) => {
      cluster.metadata.ownerReferences = [{ apiVersion: "example.com/v1", kind: "Owner", name: "owner-of-it" }];
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    const metadata = screen.getByTestId("capi-details-section-metadata");
    const parts = [...metadata.children].map(
      (part) => part.getAttribute("data-fields") ?? part.getAttribute("data-testid"),
    );

    // The metadata of the host in four parts, each with the fields that it shows in the order of the host, the
    // namespace after the name, the annotations after the labels and the owners after the finalizers, in rows of their
    // own; none shows the namespace, the owners, the annotations, or the three fields that the host hides by default.
    // A Cluster with no annotation shows no row of them (SPEC-0005, P20).
    expect(parts).toEqual([
      "creationTimestamp deletionTimestamp name",
      "capi-details-namespace",
      "labels",
      "finalizers",
      "capi-details-owners",
      "managedFields",
    ]);
    for (const [props] of Renderer.Component.KubeObjectMeta.mock.calls.slice(-4)) {
      expect(props.hideFields).toEqual(
        expect.arrayContaining(["uid", "resourceVersion", "selfLink", "namespace", "ownerReferences", "annotations"]),
      );
    }
    expect(within(metadata).queryAllByRole("link")).toEqual([]);
    expect(within(screen.getByTestId("capi-details-namespace")).getByTestId("host-namespace").textContent).toBe(
      "freelens-capi-healthy",
    );
    expect(valueOf(screen.getByTestId("capi-details-owners"))).toBe("Owner owner-of-it");
  });

  it("show two owners of the same kind and name, of two groups, with no error of React", () => {
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const objects = variantOf("healthy", (cluster) => {
      cluster.metadata.ownerReferences = ["example.com/v1", "example.io/v1"].map((apiVersion) => ({
        apiVersion,
        kind: "Owner",
        name: "owner-of-it",
      }));
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(valueOf(screen.getByTestId("capi-details-owners"))).toBe("Owner owner-of-itOwner owner-of-it");
    expect(written.mock.calls).toEqual([]);
  });
});

describe("what the details of a Cluster never show (SPEC-0005, P20)", () => {
  it("show the annotations in a row of their own, the one that kubectl apply writes held and not shown", () => {
    const applied = JSON.stringify({ spec: { topology: { variables: [{ name: "token", value: "s3cr3t" }] } } });
    const objects = variantOf("healthy", (cluster) => {
      cluster.metadata.annotations = {
        "example.com/owner": "team-a",
        "kubectl.kubernetes.io/last-applied-configuration": applied,
      };
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    const row = screen.getByTestId("capi-details-annotations");

    expect(valueOf(row)).toMatch(/^example\.com\/owner=team-a/);
    expect(screen.getByTestId("capi-details-annotation-held").textContent).toMatch(
      /^kubectl\.kubernetes\.io\/last-applied-configuration: held, and not shown/,
    );
    expect(document.body.textContent).not.toMatch(/s3cr3t/);
    // The metadata of the host show no annotation: every part leaves them out.
    for (const [props] of Renderer.Component.KubeObjectMeta.mock.calls.slice(-4)) {
      expect(props.hideFields).toContain("annotations");
    }
  });

  it("name the variables of the topology, never their values", () => {
    const objects = objectsOfStates(["healthy"]);
    const cluster = fixtureSet("healthy").find((object) => object.kind === "Cluster") as unknown as {
      spec: { topology: { variables?: { name: string; value: unknown }[] } };
    };
    const names = (cluster.spec.topology.variables ?? []).map((variable) => variable.name);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(names.length).toBeGreaterThan(0);
    // The class of the set defines no name that the Cluster does not set.
    expect(valueOf(screen.getByTestId("capi-details-variables"))).toBe(names.join(", "));
    for (const variable of cluster.spec.topology.variables ?? []) {
      expect(document.body.textContent).not.toContain(JSON.stringify(variable.value));
    }
  });
});

describe("the section Topology (SPEC-0012, P11, P12)", () => {
  // The Cluster of a set, with its class when that is in the set of another namespace.
  function objectsWithClass(state: string): HostObject[] {
    return hostObjects(fixtureSetWithClass(state));
  }

  function textsOf(testId: string, root: HTMLElement = document.body): (string | null)[] {
    return within(root)
      .queryAllByTestId(testId)
      .map((element) => element.textContent);
  }

  // The names of the rows of the section, in their order, with "Parts" for the table.
  function rowsOf(section: HTMLElement): string[] {
    return [
      ...section.querySelectorAll('[data-drawer-item-name], [data-testid="capi-details-topology-parts"]'),
    ].flatMap((element) =>
      element.getAttribute("data-testid") === "capi-details-topology-parts" ? "Parts" : (element.textContent ?? ""),
    );
  }

  function columns(): (string | null)[] {
    const table = screen.getByTestId("capi-details-topology-parts");

    return [...(table.querySelector(".TableHead")?.children ?? [])].map((cell) => cell.textContent);
  }

  // The text of each part, by a cell of it: undefined for a part that has no such cell.
  function eachPart(testId: string): (string | null | undefined)[] {
    return screen
      .getAllByTestId("capi-details-topology-part")
      .map((part) => within(part).queryByTestId(testId)?.textContent);
  }

  const HEALTHY = {
    mark: { word: "Healthy", tone: "ok" },
    none: undefined,
    stale: [],
    poolsUnknown: 0,
    sort: 0,
  } as const;
  const FOUND = {
    state: "found",
    node: "cluster.x-k8s.io/MachineDeployment/one-md-0",
    selfLink: undefined,
    pending: false,
    health: HEALTHY,
    activity: { marks: [{ word: "Idle", tone: "vague" }], sort: 0 },
  } as const;

  function partOf(change: Partial<TopologyPart> = {}): TopologyPart {
    return {
      role: "workers",
      kind: "MachineDeployment",
      name: "md-0",
      className: "default-worker",
      replicas: 2,
      object: FOUND,
      versions: { text: "v1.37.0", tooltip: ["Wanted: v1.37.0", "Reported: v1.37.0: 2 Machines"] },
      pinned: undefined,
      marks: [],
      heldBy: undefined,
      overrideNames: [],
      stage: undefined,
      ...change,
    };
  }

  const UPGRADE: NonNullable<TopologySection["upgrade"]> = {
    headline: { state: "not-reported" },
    controlPlanePlan: [],
    workersPlan: [],
    step: undefined,
    concurrency: undefined,
  };

  // A section made by hand, for a state that no fixture holds.
  function viewSection(
    change: Partial<TopologySection> = {},
    openNode: (node: string) => void = () => undefined,
    openProvider?: (label: string) => void,
  ) {
    const section: TopologySection = {
      topologyClass: {
        name: "quick-start",
        namespace: undefined,
        node: "cluster.x-k8s.io/ClusterClass/quick-start",
        read: { state: "found", health: HEALTHY },
      },
      reconciled: { answer: { answer: "Yes", since: undefined }, tone: "ok", since: undefined, lines: [] },
      version: { version: "v1.37.0", allowed: undefined },
      upgrade: undefined,
      parts: [partOf()],
      variableNames: [],
      unsetNames: undefined,
      hooks: [],
      ...change,
    };

    return render(
      <TopologyView
        section={section}
        openNode={openNode}
        links={{ target: () => ({ form: "text" }), openCluster: () => undefined, openNode, openProvider }}
      />,
    );
  }

  const withRead = (read: TopologySection["topologyClass"]["read"]) => ({
    topologyClass: { name: "one", namespace: "classes", node: "cluster.x-k8s.io/ClusterClass/classes/one", read },
  });

  const TOPOLOGIES = STATES.filter((state) =>
    fixtureSet(state).some((object) => object.kind === "Cluster" && (object as Fields).spec.topology !== undefined),
  );

  it.each(TOPOLOGIES)("shows the topology of %s, the control plane first, then the entries in their order", (state) => {
    const objects = objectsWithClass(state);
    const { topology } = (clusterOf(objects) as unknown as Fields).spec;
    const entries = (kind: string, list: { name: string }[] = []) => list.map(({ name }) => [kind, name]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const kinds = eachPart("capi-details-topology-part-kind");
    const names = eachPart("capi-details-topology-part-name");

    expect(kinds.map((kind, index) => [kind, names[index]])).toEqual([
      ["KubeadmControlPlane", (clusterOf(objects) as unknown as Fields).spec.controlPlaneRef.name],
      ...entries("MachineDeployment", topology.workers?.machineDeployments),
      ...entries("MachinePool", topology.workers?.machinePools),
    ]);
    expect(valueOf(screen.getByTestId("capi-details-topology-version"))).toMatch(new RegExp(`^${topology.version}`));
    expect(document.querySelector(".ErrorBoundary")).toBeNull();
    expect(Common.logger.error).not.toHaveBeenCalled();
  });

  it("shows the rows of a topology with no upgrade in their order, and a table with neither stage nor state", () => {
    const objects = objectsWithClass("topology-shared-class");

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(rowsOf(screen.getByTestId("capi-details-section-topology"))).toEqual([
      "Class",
      "Reconciled",
      "Version asked",
      "Parts",
      "Variables",
      "Pending hooks",
    ]);
    expect(columns()).toEqual(["Part", "Class", "Replicas", "Versions"]);
    expect(textsOf("capi-details-topology-part-stage")).toEqual([]);
    expect(textsOf("capi-details-topology-part-health")).toEqual([]);
    expect(screen.getByTestId("capi-details-topology-allowed").textContent).toBe(
      "allowed by the class: v1.35.2, v1.36.4, v1.37.0 (asked)",
    );
    expect(valueOf(screen.getByTestId("capi-details-topology-reconciled"))).toMatch(/^Yes since [^s]+$/);

    const variables = screen.getByTestId("capi-details-variables");
    const unset = screen.getByTestId("capi-details-topology-unset");

    expect(valueOf(variables)).toMatch(/^registryMirror, nodeProfile, controlPlanePort, nodeBannerNot set:/);
    expect(unset.textContent).toBe("Not set: maintenance, auditLevel");
    expect(tooltipOf(unset)).toBe(TOPOLOGY_WORDS.notSetNote);
  });

  it("shows an upgrade in its rows, with the pending hooks among them, and the stage and the marks of each part", () => {
    const objects = objectsWithClass("topology-states");

    viewOf(sourceOf(objects), clusterOf(objects));

    const section = screen.getByTestId("capi-details-section-topology");

    expect(rowsOf(section)).toEqual([
      "Class",
      "Reconciled",
      "Version asked",
      "Upgrade",
      "Still to apply",
      "Step",
      "Concurrency",
      "Pending hooks",
      "Parts",
      "Variables",
    ]);
    expect(columns()).toEqual(["Part", "Class", "Replicas", "Versions", "Stage", "State"]);

    const upgrade = screen.getByTestId("capi-details-topology-upgrade");

    expect(screen.getByTestId("capi-details-topology-upgrade-mark").getAttribute("data-word")).toBe("Upgrading");
    expect(within(upgrade).getByTestId("capi-details-since").textContent).toMatch(/^ since \d{4}-/);
    for (const [part, text] of [
      ["control-plane", "Control plane: v1.37.0"],
      ["workers", "Workers: v1.36.4, v1.37.0"],
    ]) {
      const plan = screen.getByTestId(`capi-details-topology-plan-${part}`);

      expect(plan.textContent).toBe(text);
      expect(tooltipOf(plan)).toBe(TOPOLOGY_WORDS.planNote);
    }
    expect(valueOf(screen.getByTestId("capi-details-topology-step"))).toBe("control plane at v1.36.4");
    expect(valueOf(screen.getByTestId("capi-details-topology-concurrency"))).toBe(`2${TOPOLOGY_WORDS.concurrencyNote}`);
    expect(valueOf(screen.getByTestId("capi-details-hooks"))).toBe("AfterClusterUpgrade, AfterWorkersUpgrade");

    expect(eachPart("capi-details-topology-part-versions")).toEqual([
      "v1.36.4",
      "wanted v1.36.4, reported v1.35.2: 1, v1.36.4: 1",
      "v1.35.2",
      "wanted v1.36.4, reported v1.35.2: 1, v1.36.4: 1",
    ]);
    expect(eachPart("capi-details-topology-part-stage")).toEqual([
      "at the step v1.36.4",
      "in progress",
      "not yet",
      "in progress",
    ]);
    expect(eachPart("capi-details-topology-part-health")).toEqual(["Healthy", "Degraded", "Healthy", "Healthy"]);
    expect(
      screen.getAllByTestId("capi-details-topology-part").map((part) =>
        within(part)
          .getAllByTestId("capi-details-topology-part-activity")
          .map((mark) => mark.getAttribute("data-word")),
      ),
    ).toEqual([["Idle"], ["Provisioning", "Rolling out", "Scaling down"], ["Idle"], ["Scaling down", "Unknown"]]);

    // The tooltips of a row: its versions, its stage and its mark, in the words of the model of the section.
    const [, deployment, deferred] = screen.getAllByTestId("capi-details-topology-part");
    const mark = within(deferred).getByTestId("capi-details-topology-part-mark");

    expect(tooltipOf(within(deployment).getByTestId("capi-details-topology-part-versions"))).toBe(
      "Wanted: v1.36.4Reported: v1.35.2: 1 Machine, v1.36.4: 1 Machine",
    );
    expect(tooltipOf(within(deployment).getByTestId("capi-details-topology-part-stage"))).toBe(
      TOPOLOGY_WORDS.inProgressNote.MachineDeployment,
    );
    expect(tooltipOf(within(deferred).getByTestId("capi-details-topology-part-stage"))).toBe(TOPOLOGY_WORDS.notYetNote);
    expect(mark.textContent).toBe("defer-upgrade");
    expect(tooltipOf(mark)).toBe(TOPOLOGY_WORDS.deferUpgradeNote);
    // The states of a stage and the marks of an entry are words with no tone ("The theme").
    for (const element of [mark, ...screen.getAllByTestId("capi-details-topology-part-stage")]) {
      expect(element.getAttribute("data-tone")).toBeNull();
      expect(element.querySelector("[data-tone]")).toBeNull();
    }
  });

  it("names what an entry overrides, and shows no value of a variable, of the Cluster or of an entry (P1)", () => {
    const objects = objectsWithClass("topology-states");

    expect(JSON.stringify(clusterOf(objects))).toContain("never-shown-");
    viewOf(sourceOf(objects), clusterOf(objects));

    expect(eachPart("capi-details-topology-part-overrides")).toEqual([
      undefined,
      "overrides: registryMirror",
      undefined,
      undefined,
    ]);
    expect(screen.getByTestId("capi-details-section-topology").outerHTML).not.toContain("never-shown-");
  });

  it("says which entry holds an entry after it, under its name", () => {
    const objects = objectsWithClass("topology-deferred");

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(eachPart("capi-details-topology-part-mark")).toEqual([
      undefined,
      undefined,
      "hold-upgrade-sequence",
      undefined,
    ]);
    expect(eachPart("capi-details-topology-part-held")).toEqual([undefined, undefined, undefined, "held by md-1"]);
    expect(screen.getByTestId("capi-details-topology-upgrade-mark").getAttribute("data-state")).toBe("Blocked");
  });

  it("brings the rows of an upgrade, with the stage, the state and the floor of a table that holds them, when the Cluster changes, and takes them away again", () => {
    const planned = variantOf("healthy", (cluster) => {
      cluster.metadata.resourceVersion = "2";
      cluster.status.workers = { ...cluster.status.workers, upgradePlan: [{ version: "v1.38.0" }] };
    });
    const objects = objectsOfStates(["healthy"]);
    const at = (shown: readonly HostObject[]) => (
      <ClusterView
        source={sourceOf(shown)}
        namespace="freelens-capi-healthy"
        name="freelens-capi-healthy"
        host={viewHostOfMocks()}
        metadata={false}
      />
    );
    const { rerender } = render(at(objects));
    // The classes of the view on the table, after that of the host.
    const tableClasses = () =>
      [...screen.getByTestId("capi-details-topology-parts").children[0].classList].filter((each) => each !== "Table");

    expect(screen.queryByTestId("capi-details-topology-upgrade")).toBeNull();
    expect(columns()).toHaveLength(4);
    expect(tableClasses()).toEqual([styles.topologyParts]);

    rerender(at(planned));
    // The view derives no activity: the model gives none for this Cluster (P12).
    expect(valueOf(screen.getByTestId("capi-details-topology-upgrade"))).toBe("Not reported as upgrading");
    expect(screen.getByTestId("capi-details-topology-plan-control-plane").textContent).toBe("Control plane: none");
    expect(screen.getByTestId("capi-details-topology-plan-workers").textContent).toBe("Workers: v1.38.0");
    expect(screen.queryByTestId("capi-details-topology-step")).toBeNull();
    expect(screen.queryByTestId("capi-details-topology-concurrency")).toBeNull();
    expect(columns()).toHaveLength(6);
    expect(tableClasses()).toEqual([styles.topologyParts, styles.upgradedParts]);
    expect(eachPart("capi-details-topology-part-stage")).toEqual(["done", "done"]);

    rerender(at(objects));
    expect(screen.queryByTestId("capi-details-topology-upgrade")).toBeNull();
    expect(columns()).toHaveLength(4);
    expect(tableClasses()).toEqual([styles.topologyParts]);
  });

  it.each([
    ["ClusterUpgrading", "info", "upgrading"],
    ["ReconcileFailed", "error", "topology-failed"],
  ])(
    "gives a topology that is not reconciled the tone of its weight, with its instant and its message (%s)",
    (reason, tone, state) => {
      const objects = objectsWithClass(state);

      viewOf(sourceOf(objects), clusterOf(objects));

      const row = screen.getByTestId("capi-details-topology-reconciled");

      expect(within(row).getByTestId("capi-details-answer").textContent).toBe("No");
      expect(within(row).getByTestId("capi-details-answer").getAttribute("data-tone")).toBe(tone);
      expect(valueOf(row)).toMatch(new RegExp(`^No \\(${reason}\\) since \\d{4}-`));
      expect(within(row).getAllByTestId("capi-details-line").length).toBeGreaterThan(0);
    },
  );

  it("marks a class whose generation its controller has not observed as stale, with why and that the topology of its Clusters waits for it, beside its health (SPEC-0003, P8)", () => {
    const objects = objectsWithClass("topology-failed");

    viewOf(sourceOf(objects), clusterOf(objects));

    const row = screen.getByTestId("capi-details-class");

    expect(within(row).getByTestId("capi-details-topology-class-health").getAttribute("data-word")).toBe("Healthy");
    expect(within(row).getByTestId("capi-details-topology-class-stale").textContent).toBe(
      "stale Older generation, generation 2, observed 1. The topology of its Clusters is not reconciled until the class is.",
    );
    // The marks are no control: the row keeps the one button of the class.
    expect(within(row).getAllByRole("button")).toHaveLength(1);
  });

  it("opens the provider of the class from a link beside its cause Controller not available (SPEC-0016, P14)", () => {
    const openProvider = vi.fn();
    const stale = [
      { cause: "Controller not available", detail: "cluster-api", since: undefined, provider: "cluster-api" },
    ];

    viewSection(withRead({ state: "found", health: { ...HEALTHY, stale } }), undefined, openProvider);

    const cause = screen.getByTestId("capi-details-topology-class-stale");

    expect(cause.textContent).toBe("stale Controller not available, cluster-api Open the provider");
    fireEvent.click(within(cause).getByRole("button"));
    expect(openProvider.mock.calls).toEqual([["cluster-api"]]);
  });

  it("evaluates the model again when the status of the class changes in time", () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);

    // A class that is being deleted, whose activity turns after its threshold, in a Cluster where nothing else does.
    const objects = hostObjects(
      fixtureSet("healthy").map((object) => {
        if (object.kind !== "ClusterClass") return object;

        const copy = structuredClone(object) as unknown as Fields;

        copy.metadata.deletionTimestamp = new Date(CAPTURE - 1000).toISOString();
        copy.metadata.finalizers = ["example.test/hold"];
        return copy as unknown as KubeObject;
      }),
    );
    const source = sourceOf(objects);
    const index = vi.spyOn(source, "index");

    viewOf(source, clusterOf(objects));
    expect(screen.getByTestId("capi-details-topology-class-health").textContent).toBe("N/A");
    index.mockClear();
    act(() => {
      vi.advanceTimersByTime(14 * 60_000);
    });
    expect(index).not.toHaveBeenCalled();
    act(() => {
      vi.advanceTimersByTime(60_000);
    });
    expect(index).toHaveBeenCalled();
  });

  it("says that the class is not found, is loading or could not be read, and why, and keeps its button", () => {
    const unread = () => screen.getByTestId("capi-details-topology-class-unread");
    const button = () => within(screen.getByTestId("capi-details-class")).getByRole("button");

    viewSection(withRead({ state: "not-found", words: CLUSTER_CLASS_WORDS.notFoundIn("classes") }));
    expect(unread().textContent).toBe("Not found in classes, which the view read");
    expect(button().textContent).toBe("classes/one");
    cleanup();

    viewSection(withRead({ state: "pending" }));
    expect(within(screen.getByTestId("capi-details-class")).getByTestId("capi-details-spinner")).toBeDefined();
    expect(screen.queryByTestId("capi-details-topology-class-health")).toBeNull();
    expect(button().textContent).toBe("classes/one");
    cleanup();

    viewSection(withRead({ state: "not-read", why: "The reason.", messages: ["forbidden", "timed out"] }));
    expect([...unread().childNodes].map((node) => node.textContent)).toEqual([
      "Not read. The reason.",
      "forbidden",
      "timed out",
    ]);
    expect(button().textContent).toBe("classes/one");
  });

  it("says that the class is in a namespace that the details do not read", () => {
    const objects = objectsOfStates(["topology-shared-class"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.getByTestId("capi-details-topology-class-unread").textContent).toBe(
      `Not read. ${TOPOLOGY_WORDS.classOutside("freelens-capi-topology-states")}`,
    );
    expect(screen.queryByTestId("capi-details-topology-allowed")).toBeNull();
    expect(screen.queryByTestId("capi-details-topology-unset")).toBeNull();
  });

  it("shows an Unknown as written with its reason, its instant and its message, and one that is not written alone", () => {
    const since = { state: "written", text: "2025-12-31T23:59:00.000Z" } as const;
    const line = { text: "waiting", bullet: false, subject: undefined, children: [] };
    const row = () => screen.getByTestId("capi-details-topology-reconciled");

    viewSection({
      reconciled: {
        answer: { answer: "Unknown", reason: "NotAReason", written: true },
        tone: "vague",
        since,
        lines: [line],
      },
    });
    expect(within(row()).getByTestId("capi-details-answer").textContent).toBe("Unknown");
    expect(within(row()).getByTestId("capi-details-since").textContent).toMatch(/^ since \d{4}-/);
    expect(within(row()).getAllByRole("listitem")).toHaveLength(1);
    cleanup();

    viewSection({
      reconciled: {
        answer: { answer: "Unknown", reason: undefined, written: false },
        tone: undefined,
        since: undefined,
        lines: [],
      },
    });
    expect(valueOf(row())).toBe("UnknownThis Cluster reports none yet");
    expect(within(row()).queryByTestId("capi-details-since")).toBeNull();
    cleanup();

    // A Yes says its instant once.
    viewSection({ reconciled: { answer: { answer: "Yes", since }, tone: "ok", since, lines: [] } });
    expect(within(row()).getAllByTestId("capi-details-since")).toHaveLength(1);
  });

  it("shows each headline of an upgrade: the Unknown with why, none reported, and the spinner", () => {
    const upgrade = () => screen.getByTestId("capi-details-topology-upgrade");

    viewSection({
      upgrade: {
        ...UPGRADE,
        headline: {
          state: "unknown",
          mark: { word: "Unknown", tone: "vague", why: TOPOLOGY_WORDS.upgradeUnreadNote },
        },
      },
    });
    expect(screen.getByTestId("capi-details-topology-upgrade-mark").getAttribute("data-word")).toBe("Unknown");
    expect(tooltipOf(screen.getByTestId("capi-details-topology-upgrade-mark"))).toBe(TOPOLOGY_WORDS.upgradeUnreadNote);
    cleanup();

    viewSection({ upgrade: UPGRADE });
    expect(valueOf(upgrade())).toBe("Not reported as upgrading");
    cleanup();

    viewSection({ upgrade: { ...UPGRADE, headline: { state: "pending" } } });
    expect(within(upgrade()).getByTestId("capi-details-spinner")).toBeDefined();
    expect(upgrade().textContent).not.toContain("Not reported");
  });

  it("says that a part has no object yet, or could not be read and why, in its versions, and in its stage while an upgrade is on", () => {
    const noObject = partOf({ object: { state: "no-object" }, versions: undefined });
    const notRead = partOf({
      name: "md-1",
      object: { state: "not-read", why: "The reason.", messages: ["forbidden"] },
      versions: undefined,
    });

    viewSection({ parts: [noObject, notRead] });
    expect(eachPart("capi-details-topology-part-versions")).toEqual(["no object yet", "Not read. The reason."]);
    expect(tooltipOf(screen.getAllByTestId("capi-details-topology-part-versions")[1])).toBe("forbidden");
    // Neither opens a node, and with no scaling given neither has a button Scale.
    expect(within(screen.getByTestId("capi-details-topology-parts")).queryAllByRole("button")).toEqual([]);
    expect(eachPart("capi-details-topology-part-name")).toEqual(["md-0", "md-1"]);
    cleanup();

    viewSection({
      upgrade: UPGRADE,
      parts: [{ ...noObject, stage: { state: "no-object", words: "no object yet", tooltip: undefined } }, notRead],
    });
    expect(eachPart("capi-details-topology-part-stage")).toEqual(["no object yet", "Not read. The reason."]);
    expect(tooltipOf(screen.getAllByTestId("capi-details-topology-part-stage")[1])).toBe("forbidden");
    expect(eachPart("capi-details-topology-part-no-state")).toEqual(["N/A", "N/A"]);
    expect(textsOf("capi-details-topology-part-health")).toEqual([]);
    expect(within(screen.getByTestId("capi-details-topology-parts")).queryAllByTestId("capi-details-spinner")).toEqual(
      [],
    );
  });

  it("waits with the spinner in the cells of an object that loads, and in the marks alone of one whose inputs load", () => {
    const spinners = () =>
      [...screen.getByTestId("capi-details-topology-part").children].map(
        (cell) => within(cell as HTMLElement).queryAllByTestId("capi-details-spinner").length,
      );

    viewSection({ upgrade: UPGRADE, parts: [partOf({ object: { state: "pending" }, versions: undefined })] });
    expect(spinners()).toEqual([0, 0, 0, 1, 1, 1]);
    cleanup();

    viewSection({
      upgrade: UPGRADE,
      parts: [
        partOf({
          object: { ...FOUND, pending: true },
          stage: { state: "done", words: "done", tooltip: undefined },
        }),
      ],
    });
    expect(spinners()).toEqual([0, 0, 0, 0, 0, 1]);
    expect(textsOf("capi-details-topology-part-stage")).toEqual(["done"]);
  });

  it("shows a control plane that the Cluster does not name yet, and says why a control plane has no class", () => {
    viewSection({
      version: { version: undefined, allowed: undefined },
      parts: [
        partOf({
          role: "control-plane",
          kind: undefined,
          name: undefined,
          className: undefined,
          replicas: undefined,
          object: { state: "no-object" },
          versions: undefined,
        }),
      ],
    });

    expect(textsOf("capi-details-topology-part-kind")).toEqual(["Control plane"]);
    expect(textsOf("capi-details-topology-part-name")).toEqual([]);
    expect(textsOf("capi-details-topology-part-class")).toEqual([`N/A${TOPOLOGY_WORDS.noClassNote}`]);
    expect(textsOf("capi-details-topology-part-replicas")).toEqual(["not set by the topology"]);
    expect(valueOf(screen.getByTestId("capi-details-topology-version"))).toBe("N/A");
  });

  it("says the version that an entry pins, and shows the names of the class that are not set also with none set", () => {
    viewSection({ parts: [partOf({ pinned: "v1.36.4" })], unsetNames: ["auditLevel"] });

    expect(textsOf("capi-details-topology-part-pinned")).toEqual(["pinned at v1.36.4"]);
    expect(valueOf(screen.getByTestId("capi-details-variables"))).toBe(
      `Not set: auditLevel${TOPOLOGY_WORDS.notSetNote}`,
    );
    cleanup();

    viewSection({ unsetNames: [] });
    expect(screen.queryByTestId("capi-details-variables")).toBeNull();
  });

  it("says that the annotation of the pending hooks holds no list", () => {
    viewSection({ hooks: undefined });

    expect(valueOf(screen.getByTestId("capi-details-hooks"))).toBe("The annotation of the pending hooks holds no list");
  });

  it("opens the details of the host by the name of a control plane of a provider, and no node of the tree", () => {
    const openNode = vi.fn();
    const selfLink = "/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/one/kamajicontrolplanes/one";
    const object = { ...FOUND, node: undefined, selfLink };

    viewSection(
      { parts: [partOf({ role: "control-plane", kind: "KamajiControlPlane", name: "one", object })] },
      openNode,
    );

    const name = within(screen.getByTestId("capi-details-topology-part-name"));
    const link = name.getByRole("link");

    expect(link.textContent).toBe("one");
    expect(link.getAttribute("href")).toBe(`?kube-details=${encodeURIComponent(selfLink)}`);
    expect(name.queryByRole("button")).toBeNull();
    fireEvent.click(link);
    expect(openNode).not.toHaveBeenCalled();
  });

  it("opens the tree at the node of each part, by the name of its object and not of its entry", () => {
    const doors = viewHostOfMocks();
    const cluster = "freelens-capi-topology-states";
    const objects = objectsWithClass("topology-states");

    viewOf(sourceOf(objects), clusterOf(objects), { doors });

    const names = screen.getAllByTestId("capi-details-topology-part-name");
    const nodes = [
      `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${cluster}-7wq2k`,
      `cluster.x-k8s.io/MachineDeployment/${cluster}-md-0-rz8kw`,
      `cluster.x-k8s.io/MachineDeployment/${cluster}-md-1-jd5hr`,
      `cluster.x-k8s.io/MachinePool/${cluster}-mp-0-h2sgt`,
    ];

    expect(names).toHaveLength(nodes.length);
    for (const [index, node] of nodes.entries()) {
      const button = within(names[index]).getByRole("button");

      expect(button.getAttribute("data-capi-opens")).toBe(`node:${node}`);
      fireEvent.click(button);
      expect(doors.openTree).toHaveBeenLastCalledWith(cluster, cluster, node);
    }
    expect(doors.openMachinePool).not.toHaveBeenCalled();
    expect(doors.openList).not.toHaveBeenCalled();
    expect(host.navigate).not.toHaveBeenCalled();
    expect(host.showDetails).not.toHaveBeenCalled();
  });

  it("is the same over the page, in the panel of the host and in the root of the tree", () => {
    const objects = objectsWithClass("topology-states");
    const cluster = clusterOf(objects);
    // But for the ids that React counts over the whole page.
    const shown = () => screen.getByTestId("capi-details-section-topology").outerHTML.replace(/_r_\w+_/g, "id");

    viewOf(sourceOf(objects), cluster);

    const page = shown();

    cleanup();
    viewOf(sourceOf(objects), cluster, { metadata: false, inTree: true });
    expect(shown()).toBe(page);
    cleanup();

    const unpublish = publishPageSource(sourceOf(objects));

    try {
      render(<ClusterPanel object={cluster as unknown as Cluster} {...viewHostOfMocks()} />);
      expect(shown()).toBe(page);
    } finally {
      unpublish();
    }
  });
});

describe("the button Upgrade of the row Version asked (SPEC-0025, P1, P2)", () => {
  const upgrade = () => screen.queryByTestId<HTMLButtonElement>(UPGRADE_BUTTON);
  const objectsWithClass = (state: string) => hostObjects(fixtureSetWithClass(state));
  const whyOff = () => document.getElementById(upgrade()?.getAttribute("aria-describedby") ?? "")?.textContent;

  // The three places of the section: the details of the page, the panel of the host and the root of the tree.
  function places(objects: HostObject[]): (() => void)[] {
    const cluster = clusterOf(objects);

    return [
      () => viewOf(sourceOf(objects), cluster),
      () => viewOf(sourceOf(objects), cluster, { metadata: false }),
      () => viewOf(sourceOf(objects), cluster, { metadata: false, inTree: true }),
    ];
  }

  it("ends the row in the three places of the section, beside the version and the versions allowed", () => {
    for (const draw of places(objectsWithClass("healthy"))) {
      draw();

      const row = screen.getByTestId("capi-details-topology-version");

      expect(row.contains(upgrade())).toBe(true);
      expect([upgrade()?.getAttribute("aria-label"), upgrade()?.getAttribute("aria-disabled")]).toEqual([
        "Upgrade Cluster freelens-capi-healthy",
        null,
      ]);
      // What the sessions read of the version is the version alone.
      expect(screen.getByTestId("capi-details-topology-version-asked").textContent).toBe("v1.37.0");
      cleanup();
    }

    viewOf(sourceOf(objectsWithClass("topology-shared-class")), clusterOf(objectsWithClass("topology-shared-class")));
    expect(screen.getByTestId("capi-details-topology-allowed").contains(upgrade())).toBe(false);
    expect(screen.getByTestId("capi-details-topology-version").lastElementChild?.contains(upgrade())).toBe(true);
  });

  it("is off in each of them with why, which it takes from the model", () => {
    for (const draw of places(objectsWithClass("upgrading"))) {
      draw();
      expect(upgrade()?.getAttribute("aria-disabled")).toBe("true");
      expect(whyOff()).toBe(
        "The upgrade to v1.37.0 is not finished. Another version can be asked once every part has this one.",
      );
      cleanup();
    }
  });

  it("is not there for a Cluster that is being deleted, nor without a topology", () => {
    for (const draw of places(objectsWithClass("deleting"))) {
      draw();
      expect(screen.getByTestId("capi-details-topology-version-asked")).toBeDefined();
      expect(upgrade()).toBeNull();
      cleanup();
    }

    const plain = variantOf("healthy", (cluster) => {
      delete cluster.spec.topology;
    });

    viewOf(sourceOf(plain), clusterOf(plain));
    expect(screen.queryByTestId("capi-details-section-topology")).toBeNull();
    expect(upgrade()).toBeNull();
    // Nor any button Scale, which only the parts of a topology have here (SPEC-0018, P2).
    expect(screen.queryByTestId("capi-scale")).toBeNull();
  });

  it("goes away with the Cluster, and the confirmation that it opened says so", async () => {
    const objects = objectsWithClass("healthy");
    const [namespace, name] = [clusterOf(objects).getNs() ?? "", clusterOf(objects).getName()];
    const view = (source: ClusterSource) => (
      <ClusterView source={source} namespace={namespace} name={name} host={viewHostOfMocks()} metadata />
    );
    const { rerender } = render(view(sourceOf(objects, { loaded: [namespace] })));

    onTestFinished(() => act(() => closeAction()));
    await act(async () => upgrade()?.click());
    expect(openedAction()?.action.plan("").gone).toBeUndefined();

    rerender(view(sourceOf([], { loaded: [namespace] })));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(upgrade()).toBeNull();
    expect(openedAction()?.action.plan("").gone).toBe("The Cluster is not there any more.");
  });
});

// The one table with an action in its cells: who sizes a Cluster sees its parts side by side (SPEC-0018, P2, P4).
describe("the button Scale of each part of the topology", () => {
  const buttons = () =>
    within(screen.getByTestId("capi-details-topology-parts")).queryAllByTestId<HTMLButtonElement>("capi-scale");
  const names = () => buttons().map((button) => button.getAttribute("aria-label"));
  const whys = () =>
    buttons().map((button) => document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent);
  const numbers = () => screen.getAllByTestId("capi-details-topology-part-replicas").map((each) => each.textContent);
  const viewOfGone = (source: ClusterSource, objects: HostObject[]) => (
    <ClusterView
      source={source}
      namespace={clusterOf(objects).getNs() ?? ""}
      name={clusterOf(objects).getName()}
      host={viewHostOfMocks()}
      metadata
    />
  );

  it("stands after the number in the cell Replicas of every entry, with the name of its object, and leaves the number alone to who reads it", () => {
    const objects = objectsOfStates(["machine-pools"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const rows = screen.getAllByTestId("capi-details-topology-part");

    expect(rows.length).toBeGreaterThan(1);
    expect(new Set(names()).size).toBe(rows.length);
    expect(names()).toEqual([
      expect.stringMatching(/^Scale KubeadmControlPlane ./),
      ...names()
        .slice(1, -1)
        .map(() => expect.stringMatching(/^Scale MachineDeployment ./)),
      expect.stringMatching(/^Scale MachinePool ./),
    ]);
    expect(whys()).toEqual(rows.map(() => undefined));
    for (const [at, row] of rows.entries()) {
      const number = within(row).getByTestId("capi-details-topology-part-replicas");

      expect(number.textContent).toMatch(/^(\d+|not set by the topology)$/);
      expect(number.parentElement).toBe(buttons()[at].parentElement);
      expect(number.compareDocumentPosition(buttons()[at])).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
    }
  });

  it("writes the number of its own entry", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));
    onTestFinished(() => act(() => closeAction()));

    const labels = buttons().map((button) => {
      fireEvent.click(button);

      const written = openedAction()
        ?.action.plan("9")
        .writes.map((write) => ("label" in write ? write.label : ""));

      act(() => closeAction());
      return written;
    });

    expect(labels).toEqual([
      ["spec.topology.controlPlane.replicas"],
      ["spec.topology.workers.machineDeployments[md-0].replicas"],
    ]);
  });

  it("is off with why for an entry whose object is not there, with the name of the entry", () => {
    const objects = objectsOfStates(["healthy"]).filter(({ kind }) => kind !== "MachineDeployment");

    viewOf(sourceOf(objects), clusterOf(objects));
    expect(names().at(-1)).toBe("Scale md-0");
    expect(whys()).toEqual([undefined, "There is no object to scale yet."]);
    expect(numbers()).toHaveLength(2);
  });

  it.each<[string, string, (objects: HostObject[]) => HostObject[], string]>([
    [
      "its object is not there",
      "Scale md-0",
      (objects) => objects.filter(({ kind }) => kind !== "MachineDeployment"),
      "There is no object to scale yet.",
    ],
    [
      "the topology has its entry no more",
      "",
      () =>
        variantOf("healthy", (cluster) => {
          delete cluster.spec.topology.workers;
        }),
      "The topology of its Cluster has no entry for it.",
    ],
  ])(
    "offers no write in the confirmation that it opened once %s, and says why (P4)",
    async (_what, left, change, why) => {
      const objects = objectsOfStates(["healthy"]);
      const loaded = [clusterOf(objects).getNs() ?? ""];
      const { rerender } = render(viewOfGone(sourceOf(objects, { loaded }), objects));

      onTestFinished(() => act(() => closeAction()));
      await act(async () => buttons()[1].click());
      expect(openedAction()?.action.plan("9").writes).toHaveLength(1);

      rerender(viewOfGone(sourceOf(change(objects), { loaded }), objects));
      expect(names().slice(1).join()).toBe(left);
      expect(openedAction()?.action.plan("9")).toMatchObject({ problem: why, writes: [] });
    },
  );

  it("goes off with the Cluster, and the confirmation that it opened says so", async () => {
    const objects = objectsOfStates(["healthy"]);
    const loaded = [clusterOf(objects).getNs() ?? ""];
    const { rerender } = render(viewOfGone(sourceOf(objects, { loaded }), objects));

    onTestFinished(() => act(() => closeAction()));
    expect(whys()).toEqual([undefined, undefined]);
    await act(async () => buttons()[1].click());
    expect(openedAction()?.action.plan("9").gone).toBeUndefined();

    rerender(viewOfGone(sourceOf([], { loaded }), objects));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(whys()).toEqual(Array(2).fill("The Cluster is not there any more."));
    expect(openedAction()?.action.plan("9").gone).toBe("The Cluster is not there any more.");
  });
});

describe("the topology, the network and the conditions (SPEC-0004, The details, 5 to 7)", () => {
  it("show the class, the version asked, the replicas and the class of each part of the topology, and the pending hooks, an unknown one kept", () => {
    const objects = variantOf("upgrading", (cluster) => {
      cluster.metadata.annotations = {
        ...cluster.metadata.annotations,
        "runtime.cluster.x-k8s.io/pending-hooks": "AfterClusterUpgrade,NotAHookOfThisRelease",
      };
      delete cluster.spec.topology.workers.machineDeployments[0].replicas;
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    const topology = screen.getByTestId("capi-details-section-topology");
    const [controlPlane, part, ...others] = screen.getAllByTestId("capi-details-topology-part");

    expect(within(screen.getByTestId("capi-details-class")).getByRole("button").textContent).toBe("quick-start");
    expect(within(item("Version asked", topology)).getByTestId("capi-details-topology-version-asked").textContent).toBe(
      "v1.37.0",
    );
    expect(valueOf(screen.getByTestId("capi-details-hooks"))).toBe(
      "AfterClusterUpgrade, NotAHookOfThisRelease (unknown)",
    );
    expect(within(controlPlane).getByTestId("capi-details-topology-part-replicas").textContent).toBe("1");
    expect(within(part).getByTestId("capi-details-topology-part-kind").textContent).toBe("MachineDeployment");
    expect(within(part).getByTestId("capi-details-topology-part-name").textContent).toBe("md-0");
    expect(within(part).getByTestId("capi-details-topology-part-class").textContent).toBe("default-worker");
    expect(within(part).getByTestId("capi-details-topology-part-replicas").textContent).toBe("not set by the topology");
    expect(others).toEqual([]);
  });

  it("show no pending hook when the annotation is not there", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(valueOf(screen.getByTestId("capi-details-hooks"))).toBe("none");
  });

  it("show the class with its namespace when it is not that of the Cluster", () => {
    const objects = variantOf("healthy", (cluster) => {
      cluster.spec.topology.classRef.namespace = "classes";
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(within(screen.getByTestId("capi-details-class")).getByRole("button").textContent).toBe(
      "classes/quick-start",
    );
  });

  it("show the network, each row hidden when unset", () => {
    const objects = variantOf("healthy", (cluster) => {
      cluster.spec.clusterNetwork = { apiServerPort: 6443, pods: { cidrBlocks: ["192.168.0.0/16"] } };
    });

    viewOf(sourceOf(objects), clusterOf(objects));

    const names = [
      ...screen.getByTestId("capi-details-section-network").querySelectorAll("[data-drawer-item-name]"),
    ].map((name) => name.textContent);

    expect(names).toEqual(["API server port", "Pods"]);
    expect(valueOf(item("Pods"))).toBe("192.168.0.0/16");
  });

  it("list the conditions in their stored order, each with its weight, a negative one at rest never in the tone of an issue", () => {
    const objects = objectsOfStates(["healthy"]);
    const stored = (clusterOf(objects) as unknown as { status: { conditions: { type: string }[] } }).status.conditions;

    viewOf(sourceOf(objects), clusterOf(objects));

    const rows = screen.getAllByTestId("capi-details-condition");
    const weight = (type: string) =>
      within(
        rows.find((row) => row.querySelector("[data-drawer-item-name]")?.textContent === type) as HTMLElement,
      ).getByTestId("capi-details-weight");

    expect(rows.map((row) => row.querySelector("[data-drawer-item-name]")?.textContent)).toEqual(
      stored.map((condition) => condition.type),
    );
    expect(weight("Available").getAttribute("data-word")).toBe("Ok");
    expect(weight("Available").getAttribute("data-tone")).toBe("ok");
    for (const type of ["Paused", "Deleting", "RollingOut", "ScalingUp"]) {
      expect(weight(type).getAttribute("data-word"), type).toBe("At rest");
      expect(weight(type).getAttribute("data-tone"), type).toBe("info");
    }
  });

  it("mark a condition that describes an older generation", () => {
    const objects = objectsOfStates(["deleting"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const initialized = screen
      .getAllByTestId("capi-details-condition")
      .find((row) => row.querySelector("[data-drawer-item-name]")?.textContent === "ControlPlaneInitialized");

    expect(within(initialized as HTMLElement).getByTestId("capi-details-older-generation")).toBeDefined();
  });

  it("give a long name of a condition a chance to break before each of its words, in a row whose label wraps", () => {
    const objects = objectsOfStates(["upgrading"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const row = screen
      .getAllByTestId("capi-details-condition")
      .find(
        (element) => element.querySelector("[data-drawer-item-name]")?.textContent === "ControlPlaneMachinesUpToDate",
      ) as HTMLElement;

    // The name as written, with a chance to break before each of its words, and the class whose label wraps in the
    // column of the labels (the stylesheet, and its case of styles.test.ts).
    expect(row.querySelector("[data-drawer-item-name]")?.innerHTML).toBe(
      "Control<wbr>Plane<wbr>Machines<wbr>Up<wbr>To<wbr>Date",
    );
    expect(row.className.split(" ")).toContain(styles.condition);
  });

  it("nest the lines of a message as the parser gives them, the names of a subject as text", () => {
    const objects = objectsOfStates(["upgrading"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const topology = screen
      .getAllByTestId("capi-details-condition")
      .find((row) => row.querySelector("[data-drawer-item-name]")?.textContent === "TopologyReconciled") as HTMLElement;
    const [first] = within(topology).getAllByRole("listitem");
    const nested = within(first).getAllByRole("listitem");

    expect(within(first).getAllByTestId("capi-details-line")[0].textContent).toBe("Cluster is upgrading to v1.37.0");
    expect(nested.map((line) => line.textContent)).toEqual([
      "* KubeadmControlPlane upgrading to version v1.37.0",
      "* MachineDeployment freelens-capi-upgrading-md-0-82krw pending upgrade to version v1.37.0",
    ]);
    expect(within(topology).queryByRole("link")).toBeNull();
  });
});

describe("the lines of a message (SPEC-0003, P27; DESIGN.md, Words)", () => {
  // The lines of a message as the parser gives them, each as the project wrote it, without its indentation, with the
  // depth at which the parser nests it.
  function writtenLines(message: unknown): { text: string; depth: number }[] {
    const parsed = parseConditionMessage(message);
    const lines: { text: string; depth: number }[] = [];
    const walk = (items: readonly MessageLine[], depth: number) => {
      for (const item of items) {
        lines.push({ text: item.written.trim(), depth });
        walk(item.children, depth + 1);
      }
    };

    if (parsed.state === "read") walk(parsed.lines, 0);
    return lines;
  }

  // The lines that a row of the details shows, each with the depth of the list that holds it.
  function shownLines(row: HTMLElement): { text: string; depth: number }[] {
    return within(row)
      .queryAllByTestId("capi-details-line")
      .map((line) => {
        let depth = -1;

        for (
          let element: HTMLElement | null = line;
          element !== null && element !== row;
          element = element.parentElement
        ) {
          if (element.tagName === "UL") depth++;
        }
        return { text: line.textContent ?? "", depth };
      });
  }

  it.each(STATES)(
    "show every line of each condition of %s as the project wrote it, nested as the parser gives it, but for the error of a file (SPEC-0014, P12)",
    (state) => {
      const objects = objectsOfStates([state]);
      const conditions =
        (clusterOf(objects) as unknown as { status?: { conditions?: { type: string; message?: string }[] } }).status
          ?.conditions ?? [];

      viewOf(sourceOf(objects), clusterOf(objects));

      const rows = screen.queryAllByTestId("capi-details-condition");

      for (const condition of conditions) {
        const row = rows.find(
          (element) => element.querySelector("[data-drawer-item-name]")?.textContent === condition.type,
        ) as HTMLElement;

        expect(shownLines(row), `${state}: ${condition.type}`).toEqual(
          writtenLines(shownMessage({ of: "condition" }, condition.message ?? "")),
        );
      }
      // The one set whose Cluster sums up such an error, with a mark in it.
      expect(JSON.stringify(conditions).includes("never-shown-"), state).toBe(state === "bootstrap-content");
      expect(document.documentElement.outerHTML, state).not.toContain("never-shown-");
    },
  );
});

// The error boundary of the host around each section and around the view, `Renderer.Component.ErrorBoundary`: the stub
// catches as it does, draws its error view as the text of the error and logs nothing.
describe("an error in the details", () => {
  // The view of the Cluster of `healthy` at a version, in a new object with its `uid` each time, as the store of the
  // host replaces it, with what stands around the details.
  function viewAt(resourceVersion: string, change: (source: ClusterSource) => ClusterSource = (source) => source) {
    const objects = variantOf("healthy", (cluster) => {
      cluster.metadata.uid = "the-cluster";
      cluster.metadata.resourceVersion = resourceVersion;
    });

    return (
      <>
        <ClusterView
          source={change(sourceOf(objects))}
          namespace="freelens-capi-healthy"
          name="freelens-capi-healthy"
          host={viewHostOfMocks()}
          metadata={true}
        />
        <p>the list</p>
      </>
    );
  }

  it("shows the error view of the host in the place of its section alone, leaves the other sections and the list, and draws the section again once the Cluster has a new resourceVersion", () => {
    const metadata = Renderer.Component.KubeObjectMeta.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.KubeObjectMeta.mockImplementation(() => {
      throw new TypeError("the metadata failed");
    });
    onTestFinished(() => {
      if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    });

    const { rerender } = render(viewAt("1"));
    const others = SECTIONS.filter((name) => name !== "metadata");

    expect(screen.getByText("TypeError: the metadata failed").className).toBe("ErrorBoundary");
    expect(sections()).toEqual(others);
    expect(screen.getByTestId("capi-details-section-tree")).toBeDefined();
    expect(screen.getByText("the list")).toBeDefined();
    // The inner boundary of the host logs nothing: React alone writes the error to the console of the frame.
    expect(Common.logger.error).not.toHaveBeenCalled();

    // What made the section fail is gone: at the same version of the Cluster the error stays, as at every render of
    // the view, and a new version draws the section again.
    if (metadata !== undefined) Renderer.Component.KubeObjectMeta.mockImplementation(metadata);
    rerender(viewAt("1"));
    expect(screen.getByText("TypeError: the metadata failed")).toBeDefined();
    rerender(viewAt("2"));
    expect(screen.queryByText("TypeError: the metadata failed")).toBeNull();
    expect(sections()).toEqual([...SECTIONS]);
  });

  it("shows the error view of the host in the place of the view when what the sections share fails, leaves the list, and draws the view again once the Cluster has a new resourceVersion", () => {
    const failing = (source: ClusterSource): ClusterSource => ({
      ...source,
      index: () => {
        throw new TypeError("the index failed");
      },
    });

    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const { rerender } = render(viewAt("1", failing));

    expect(screen.getByText("TypeError: the index failed").className).toBe("ErrorBoundary");
    expect(sections()).toEqual([]);
    expect(screen.getByText("the list")).toBeDefined();
    rerender(viewAt("1"));
    expect(screen.getByText("TypeError: the index failed")).toBeDefined();
    rerender(viewAt("2"));
    expect(screen.queryByText("TypeError: the index failed")).toBeNull();
    expect(sections()).toEqual([...SECTIONS]);
  });
});

describe("an error in the row Tree (SPEC-0005, P3)", () => {
  it("shows the error view in the place of the row Tree alone, inside an error boundary of its own, and keeps the sections", () => {
    const objects = objectsOfStates(["healthy"]);
    const item = Renderer.Component.DrawerItem.getMockImplementation();

    vi.spyOn(console, "error").mockImplementation(() => undefined);
    Renderer.Component.DrawerItem.mockImplementation((props) => {
      if (props.name === "Tree") throw new TypeError("the row Tree failed");
      return item === undefined ? null : item(props);
    });
    onTestFinished(() => {
      if (item !== undefined) Renderer.Component.DrawerItem.mockImplementation(item);
    });
    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.getByText("TypeError: the row Tree failed")).toBeDefined();
    expect(screen.queryByTestId("capi-details-section-tree")).toBeNull();
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.getByTestId("capi-details-section-metadata")).toBeDefined();
  });
});

describe("the states of a view of one Cluster (P25)", () => {
  it("show the spinner while the Clusters of its namespace are not read", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects, { pending: ["clusters"] }), clusterOf(objects));

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    expect(sections()).toEqual([]);
  });

  it("say that no Cluster of its name is in its namespace, which was read", () => {
    const objects = objectsOfStates(["healthy"]);

    render(
      <ClusterView
        source={sourceOf(objects)}
        namespace="freelens-capi-healthy"
        name="gone"
        host={viewHostOfMocks()}
        metadata={true}
      />,
    );

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
      "No Cluster freelens-capi-healthy/gone is in the namespace freelens-capi-healthy, which was read.",
    );
    // With no object there are no events to look for (SPEC-0017, P1).
    expect(screen.queryByTestId("capi-details-section-events")).toBeNull();
  });

  // The host empties the namespace whose list failed: its store holds no Cluster of it.
  function withoutCluster(objects: readonly HostObject[]): HostObject[] {
    return objects.filter((object) => object.kind !== "Cluster");
  }

  it("say that its namespace cannot be read, with the message of the answer and the permission", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: true, message: 'clusters.cluster.x-k8s.io is forbidden in "freelens-capi-healthy"' };

    viewOf(sourceOf(withoutCluster(objects), { failures: { clusters: [failure] } }), clusterOf(objects));

    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The namespace freelens-capi-healthy cannot be read: you may not list its Clusters.${failure.message}Reading them takes get, list and watch on clusters of cluster.x-k8s.io, in that namespace or over the whole cluster.`,
    );
  });

  it("say that the Clusters of its namespace could not be read again, with the time of the refresh", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: false, message: "the list after the watch expired failed" };

    viewOf(sourceOf(withoutCluster(objects), { refreshes: { clusters: failure } }), clusterOf(objects));

    expect(screen.getByTestId("capi-details-not-read").textContent).toBe(
      `The Clusters of the namespace freelens-capi-healthy could not be read again, at ${new Date(CAPTURE + 60_000).toISOString()}${failure.message}`,
    );
  });

  it("show a Cluster that its store holds while a read that failed in another namespace holds the Clusters back, with no failure of the Clusters (P25, Partial)", () => {
    const objects = objectsOfStates(["healthy", "paused"]);
    const failure = { refused: true, message: 'clusters.cluster.x-k8s.io is forbidden in "freelens-capi-paused"' };
    // The load of both namespaces was refused in that of paused, which the host emptied.
    const source = sourceOf(
      objects.filter((object) => !(object.kind === "Cluster" && object.getNs() === "freelens-capi-paused")),
      { failures: { clusters: [failure] } },
    );
    const healthy = objects.find((object) => object.kind === "Cluster" && object.getNs() === "freelens-capi-healthy");

    viewOf(source, healthy as HostObject);

    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
    expect(
      screen.queryAllByTestId("capi-details-read-failure").filter((read) => read.textContent?.includes("Clusters")),
    ).toEqual([]);
  });

  it("show a Cluster that its store holds after a refresh of the Clusters failed, as it was last read, and say when and why in the row Freshness (P25, P26)", () => {
    const objects = objectsOfStates(["healthy"]);
    const failure = { refused: false, message: "the list after the watch expired failed" };

    viewOf(sourceOf(objects, { refreshes: { clusters: failure } }), clusterOf(objects));

    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    expect(screen.queryByTestId("capi-details-not-read")).toBeNull();
    expect(
      within(screen.getByTestId("capi-details-freshness"))
        .getAllByTestId("capi-details-read-failure")
        .map((read) => read.textContent),
    ).toEqual([
      `The Clusters could not be read again, at ${new Date(CAPTURE + 60_000).toISOString()}${failure.message}`,
    ]);
  });
});

describe("a Cluster that is not there any more (The states that are not the happy one)", () => {
  const PROVISIONING = "freelens-capi-provisioning";
  const read = { loaded: [PROVISIONING, "freelens-capi-healthy"] };
  // What each section shows, by its name, but for the button Upgrade, which goes away with the Cluster (SPEC-0025, P1).
  const shown = () =>
    sections().map((name) => {
      const section = screen.getByTestId(`capi-details-section-${name}`).cloneNode(true) as HTMLElement;

      // The buttons of Access go off with the Cluster, and say why where nobody sees it (SPEC-0022, P2).
      if (name === "access") for (const why of section.querySelectorAll("[hidden]")) why.remove();

      const version = section.querySelector('[data-testid="capi-details-topology-version-asked"]');

      while (version?.nextSibling) version.nextSibling.remove();
      // Those of the parts of the topology too (SPEC-0018, P4).
      for (const button of section.querySelectorAll('[data-testid="capi-scale"][aria-disabled="true"]')) {
        button.nextElementSibling?.remove();
      }
      return [name, section.textContent];
    });

  function view(source: ClusterSource, metadata = true, name = PROVISIONING) {
    return (
      <ClusterView source={source} namespace={PROVISIONING} name={name} host={viewHostOfMocks()} metadata={metadata} />
    );
  }

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "Date"] });
    vi.setSystemTime(CAPTURE);
  });

  it.each([
    ["the details of the extension", true],
    ["the panel in the details of the host", false],
  ])(
    "keeps in %s what they showed, as it was, with a line that says so, a day later too, and is shown as read once it is back",
    (_place, metadata) => {
      const objects = objectsOfStates(["provisioning"]);
      const { rerender } = render(view(sourceOf(objects, read), metadata));
      const before = shown();

      expect(before.map(([name]) => name)).toEqual(expect.arrayContaining(["status", "conditions"]));
      expect(screen.getByTestId("capi-details-tone").textContent).toContain("a warning after 30m");
      expect(screen.queryByTestId("capi-details-gone")).toBeNull();

      // The reads empty with it: the objects of the Cluster go before it.
      rerender(view(sourceOf([], read), metadata));

      expect(screen.getByTestId("capi-details-gone").textContent).toBe(
        "This Cluster is not there any more: what it showed is kept until the details close.",
      );
      expect(screen.queryByTestId("capi-details-not-found")).toBeNull();
      expect(shown()).toEqual(before);
      // No clock runs for it: past the threshold of its activity it still says what it said.
      expect(vi.getTimerCount()).toBe(0);
      act(() => {
        vi.advanceTimersByTime(24 * 60 * 60 * 1000);
      });
      rerender(view(sourceOf([], read), metadata));
      expect(shown()).toEqual(before);

      rerender(view(sourceOf(objects, read), metadata));
      expect(screen.queryByTestId("capi-details-gone")).toBeNull();
      expect(screen.getByTestId("capi-details-tone").textContent).toContain("past its threshold of 30m");
    },
  );

  it("keeps nothing for another address, nor once the details come back from it", () => {
    const { rerender } = render(view(sourceOf(objectsOfStates(["provisioning"]), read)));

    for (const name of ["another", PROVISIONING]) {
      rerender(view(sourceOf([], read), true, name));

      expect(screen.getByTestId("capi-details-not-found").textContent).toBe(
        `No Cluster ${PROVISIONING}/${name} is in the namespace ${PROVISIONING}, which was read.`,
      );
      expect(screen.queryByTestId("capi-details-gone")).toBeNull();
      expect(sections()).toEqual([]);
    }
  });

  it("says that its namespace could not be read, never that it is gone, while the Clusters there are held back", () => {
    const { rerender } = render(view(sourceOf(objectsOfStates(["provisioning"]), read)));
    const refused = { refused: true, message: `clusters.cluster.x-k8s.io is forbidden in "${PROVISIONING}"` };

    rerender(view(sourceOf([], { ...read, failures: { clusters: [refused] } })));

    expect(screen.getByTestId("capi-details-not-read")).toBeDefined();
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(sections()).toEqual([]);

    // Read again, the namespace does not hold it: it is gone, and the view has what it showed.
    rerender(view(sourceOf([], read)));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(sections()).toContain("status");
  });
});

describe("what the deletion of a Cluster reads (SPEC-0026, P1, P4)", () => {
  const HEALTHY = "freelens-capi-healthy";
  const read = { loaded: [HEALTHY] };
  const objects = objectsOfStates(["healthy"]);
  const onDeletion = vi.fn<(source: DeletionSource | undefined) => void>();
  const handed = () => onDeletion.mock.calls.map(([source]) => source);

  function view(source: ClusterSource, name = HEALTHY) {
    return (
      <ClusterView
        source={source}
        namespace={HEALTHY}
        name={name}
        host={viewHostOfMocks()}
        metadata={true}
        onDeletion={onDeletion}
      />
    );
  }

  beforeEach(() => onDeletion.mockClear());

  it("is handed over once while the view shows the Cluster, whatever draws it again, and taken back as it goes", () => {
    const source = sourceOf(objects, read);
    const { rerender, unmount } = render(view(source));

    vi.setSystemTime(CAPTURE + 60_000);
    rerender(view(source));
    expect(handed()).toEqual([expect.any(Function)]);

    const reads = handed()[0]?.();

    expect(reads).toMatchObject({ state: "read", stale: false });
    expect(reads?.state === "read" && reads.cluster).toBe(clusterOf(objects));
    unmount();
    expect(handed()).toEqual([expect.any(Function), undefined]);
  });

  it("is another one for the reads of another source, the first taken back before", () => {
    const { rerender } = render(view(sourceOf(objects, read)));

    rerender(view(sourceOf(objects, { ...read, refreshes: { clusters: { refused: false, message: "timeout" } } })));
    expect(handed()).toEqual([expect.any(Function), undefined, expect.any(Function)]);
    expect(handed()[2]).not.toBe(handed()[0]);
    expect(handed()[2]?.()).toMatchObject({ state: "read", stale: true });
  });

  it("is taken back once the Cluster is not there any more, though the view keeps what it showed", () => {
    const { rerender } = render(view(sourceOf(objects, read)));

    onDeletion.mockClear();
    rerender(view(sourceOf([], read)));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(handed()).toEqual([undefined]);
  });

  it.each<[string, () => ClusterSource, string]>([
    ["loading", () => sourceOf([], { ...read, pending: ["clusters"] }), HEALTHY],
    ["not found", () => sourceOf(objects, read), "another"],
    [
      "not read",
      () => sourceOf([], { ...read, failures: { clusters: [{ refused: true, message: "forbidden" }] } }),
      HEALTHY,
    ],
  ])("is not handed over for a Cluster that is %s", (_state, source, name) => {
    render(view(source(), name));
    expect(onDeletion).not.toHaveBeenCalled();
  });
});

describe("the events of a Cluster (SPEC-0017, P1, P4, P7)", () => {
  // The view of the Cluster of healthy, with a Warning about it, by what the details show with it.
  async function shown(metadata: boolean, inTree: boolean, options: SourceOptions = {}) {
    const objects = objectsOfStates(["healthy"]);
    const cluster = clusterOf(objects);

    host.cluster.set("/api/v1/events", {
      items: [
        {
          apiVersion: "v1",
          kind: "Event",
          metadata: { name: "refused", namespace: cluster.getNs(), uid: "uid-of-refused" },
          involvedObject: { kind: "Cluster", name: cluster.getName(), uid: cluster.getId() },
          type: "Warning",
          reason: "TopologyReconcileFailed",
          message: "refused",
        },
      ],
      failures: [],
    });
    viewOf(sourceOf(objects, options), cluster, { metadata, inTree });
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
  }

  it.each([
    ["the details of the extension", false],
    ["the details of the root of the tree", true],
  ])("are the last section of %s, whose first line is that of the newest Warning", async (_name, inTree) => {
    await shown(true, inTree);

    const details = screen.getByTestId("capi-cluster-details-view");
    const events = screen.getByTestId("capi-details-section-events");

    expect(details.firstElementChild?.textContent).toBe("Newest warning: TopologyReconcileFailed");
    expect(details.lastElementChild).toBe(events);
    expect(events.previousElementSibling).toBe(screen.getByTestId("capi-details-section-conditions"));
    expect(screen.getAllByTestId("capi-event-message").map((message) => message.textContent)).toEqual(["refused"]);
  });

  it("are not in the panel in the details of the host, neither the section nor the line, and it reads none", async () => {
    const built = host.builtStores.length;

    await shown(false, false);

    expect(sections()).toContain("conditions");
    expect(screen.queryByTestId("capi-details-section-events")).toBeNull();
    expect(screen.queryByTestId("capi-events-newest-warning")).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });

  it("are not there, nor read, while the Clusters of its namespace are not read, which the details say", async () => {
    const built = host.builtStores.length;

    await shown(true, false, { pending: ["clusters"] });

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    expect(screen.queryByTestId("capi-details-section-events")).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });
});

// U3 of SPEC-0019: the button and the row, from what `pause.ts` says of the reads of the view.
describe("the pause of a Cluster (SPEC-0019, P2, P6)", () => {
  const PAUSED = "capi-details-paused-objects";
  const annotated = (cluster: Fields) => {
    delete cluster.spec.paused;
    cluster.metadata.annotations = { ...cluster.metadata.annotations, "cluster.x-k8s.io/paused": "false" };
  };

  it("counts the paused objects in a row right after the activities", () => {
    const objects = objectsOfStates(["paused"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    const row = screen.getByTestId(PAUSED);

    expect(valueOf(row)).toMatch(/^8 of 8 say that they are paused.*The tree counts every object\.$/);
    expect(row.previousElementSibling?.querySelector("[data-drawer-item-name]")?.textContent).toBe("Activities");
  });

  it("has no row under the annotation alone, which stops none of them, and Resume whatever its value", () => {
    const objects = variantOf("paused", annotated);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.queryByTestId(PAUSED)).toBeNull();
    expect(screen.getByTestId("capi-details-resume")).toBeDefined();
  });

  it("has neither for a Cluster that is not paused", () => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(screen.queryByTestId(PAUSED)).toBeNull();
    expect(screen.queryByTestId("capi-details-resume")).toBeNull();
  });

  it("offers Resume in the panel of the host, and no icon, since its toolbar is of the host", () => {
    const objects = objectsOfStates(["paused"]);
    const unpublish = publishPageSource(sourceOf(objects));

    onTestFinished(unpublish);
    render(<ClusterPanel object={clusterOf(objects) as unknown as Cluster} {...viewHostOfMocks()} />);

    expect(screen.getByTestId("capi-details-resume")).toBeDefined();
    expect(valueOf(screen.getByTestId(PAUSED))).toMatch(/The tree counts every object\.$/);
    expect(screen.queryByTestId("capi-pause")).toBeNull();
    expect(screen.queryByTestId("capi-resume")).toBeNull();
  });

  it("hands what it reads of the pause to its drawer, and nothing once it goes", () => {
    const objects = objectsOfStates(["paused"]);
    const cluster = clusterOf(objects);
    const onPause = vi.fn<(source: PauseSource | undefined) => void>();
    const view = (
      <ClusterView
        source={sourceOf(objects)}
        namespace={cluster.getNs() ?? ""}
        name={cluster.getName()}
        host={viewHostOfMocks()}
        metadata
        onPause={onPause}
      />
    );
    const { rerender, unmount } = render(view);

    rerender(view);
    expect(onPause).toHaveBeenCalledTimes(1);
    expect(onPause.mock.lastCall?.[0]?.()).toMatchObject({ state: "read", place: "list" });
    unmount();
    expect(onPause.mock.lastCall).toEqual([undefined]);
  });

  it("takes what the tree read of the pause in place of its own reads", () => {
    const objects = objectsOfStates(["paused"]);
    const cluster = clusterOf(objects);

    render(
      <ClusterView
        source={sourceOf(objects)}
        namespace={cluster.getNs() ?? ""}
        name={cluster.getName()}
        host={viewHostOfMocks()}
        metadata
        inTree
        pause={() => ({ state: "not-read" })}
      />,
    );

    expect(screen.getByTestId("capi-details-pause")).toBeDefined();
    expect(screen.queryByTestId("capi-details-resume")).toBeNull();
    expect(screen.queryByTestId(PAUSED)).toBeNull();
  });
});

describe("the section Access of a Cluster (SPEC-0022, P1, P2)", () => {
  const button = (act: string) => screen.getByTestId(`capi-details-access-${act}`);
  const whyOff = (act: string) =>
    document.getElementById(button(act).getAttribute("aria-describedby") ?? "")?.textContent;

  it.each([
    ["the details of the extension", {}],
    ["the panel in the details of the host", { metadata: false }],
    ["the root of the tree", { inTree: true }],
  ])("stands right after the Control plane in %s", (_place, place) => {
    const objects = objectsOfStates(["healthy"]);

    viewOf(sourceOf(objects), clusterOf(objects), place);

    const [plane, access] = ["control-plane", "access"].map((name) =>
      screen.getByTestId(`capi-details-section-${name}`),
    );

    expect(plane.nextElementSibling).toBe(access);
    expect(valueOf(item("Freelens", access))).toBe("Not added from here Add to Freelens");
    expect(button("add").getAttribute("aria-disabled")).toBeNull();
  });

  it("is there for a Cluster with no control plane yet, with its buttons off for the address that is missing", () => {
    const objects = variantOf("healthy", (cluster) => {
      delete cluster.status;
      delete cluster.spec.controlPlaneRef;
      delete cluster.spec.controlPlaneEndpoint;
    }).filter((object) => object.kind === "Cluster");

    viewOf(sourceOf(objects), clusterOf(objects));

    expect(sections()).not.toContain("control-plane");
    expect(["add", "save"].map(whyOff)).toEqual(Array(2).fill("The control plane has no address yet."));
  });

  it("follows the rows of the Cluster: the endpoint, Initialized and the probe in the status model reach its confirmation", async () => {
    const thenOf = async (change: (cluster: Fields) => void) => {
      const objects = variantOf("healthy", change);
      const { unmount } = viewOf(sourceOf(objects), clusterOf(objects));

      await act(async () => button("add").click());

      const plan = openedAction()?.action.plan(undefined);

      act(() => closeAction());
      unmount();
      return plan?.then ?? [];
    };
    const set = (type: string, status: string) => (cluster: Fields) => {
      cluster.status.conditions = [
        ...cluster.status.conditions.filter((condition: Fields) => condition.type !== type),
        { type, status, reason: "Example", lastTransitionTime: "2025-12-31T23:59:00Z" },
      ];
    };
    const name = "freelens-capi-healthy";
    const { host: address, port } = (clusterOf(objectsOfStates(["healthy"])) as unknown as Fields).spec
      .controlPlaneEndpoint;

    expect((await thenOf(() => undefined))[0]).toContain(`expected ${address}:${port}.`);
    expect(await thenOf(set("ControlPlaneInitialized", "False"))).toContain(
      `The control plane is not up yet: ${name} does not answer until it is.`,
    );
    expect(await thenOf(set("RemoteConnectionProbe", "False"))).toContain(
      "Cluster API itself cannot reach this cluster now, so Freelens may not either.",
    );
    expect((await thenOf(set("RemoteConnectionProbe", "True"))).join(" ")).not.toContain("cannot reach");
  });

  it("stays for a Cluster that is not there any more, with what needs it off and what is of the entry on", () => {
    const objects = variantOf("healthy", (cluster) => {
      cluster.metadata.uid = "uid-healthy";
    });
    const read = { loaded: ["freelens-capi-healthy"] };
    const view = (source: ClusterSource) => (
      <ClusterView
        source={source}
        namespace="freelens-capi-healthy"
        name="freelens-capi-healthy"
        host={viewHostOfMocks()}
        metadata={true}
      />
    );

    runInAction(() =>
      host.clusters.push({
        id: "entry",
        name: "freelens-capi-healthy",
        status: "disconnected",
        labels: { "cluster-api/uid": "uid-healthy", "cluster-api/credential": "token" },
      }),
    );

    const { rerender } = render(view(sourceOf(objects, read)));

    expect(["open", "update", "remove", "save"].map(whyOff)).toEqual(Array(4).fill(undefined));
    rerender(view(sourceOf([], read)));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(["open", "update", "remove", "save"].map(whyOff)).toEqual([
      undefined,
      "The Cluster is not there any more.",
      undefined,
      "The Cluster is not there any more.",
    ]);
  });

  it("fails alone, and is drawn again once the Cluster has a new resourceVersion", () => {
    const at = (resourceVersion: string) => {
      const objects = variantOf("healthy", (cluster) => {
        cluster.metadata.resourceVersion = resourceVersion;
      });

      return (
        <ClusterView
          source={sourceOf(objects)}
          namespace="freelens-capi-healthy"
          name="freelens-capi-healthy"
          host={viewHostOfMocks()}
          metadata={true}
        />
      );
    };
    const clusters = vi.spyOn(Renderer.Catalog, "getAllClusters").mockImplementation(() => {
      throw new TypeError("the catalog failed");
    });

    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const { rerender } = render(at("1"));

    expect(screen.getByText("TypeError: the catalog failed").className).toBe("ErrorBoundary");
    expect(sections()).toEqual(SECTIONS.filter((name) => name !== "access"));
    clusters.mockRestore();
    rerender(at("2"));
    expect(sections()).toEqual([...SECTIONS]);
  });
});

describe("the panel in the details of the host (P16, P31)", () => {
  function panel(object: HostObject) {
    return render(<ClusterPanel object={object as unknown as Cluster} {...viewHostOfMocks()} />);
  }

  // The objects that the stores of the extension's own class read, by the base of their API.
  function serveOwn(objects: readonly HostObject[]) {
    for (const api of Object.values(APIS)) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
  }

  it("takes its Cluster and its context from the reads of the page when the page reads its namespace", () => {
    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;
    const unpublish = publishPageSource(sourceOf(objects));

    try {
      panel(clusterOf(objects));

      expect(sections()).toEqual([
        "status",
        "control-plane",
        "access",
        "workers",
        "infrastructure",
        "topology",
        "network",
        "conditions",
      ]);
      expect(host.builtStores.length).toBe(built);
      // The host has its own Delete there (SPEC-0026, "The button").
      expect(screen.queryByTestId(DELETE_CLUSTER)).toBeNull();
    } finally {
      unpublish();
    }
  });

  it.each([
    ["Machines", "machines", "SPEC-0008, P7"],
    ["MachinePools", "machinePools", "SPEC-0010, The reads"],
    ["ClusterClasses", "clusterClasses", "SPEC-0012, P14"],
    ["MachineDeployments", "machineDeployments", "SPEC-0009, P13"],
    ["MachineSets", "machineSets", "SPEC-0009, P13"],
    ["IPAddressClaims", "ipAddressClaims", "SPEC-0015, P7"],
    ["ClusterResourceSets", "clusterResourceSets", "SPEC-0014, P4"],
    ["MachineHealthChecks", "healthChecks", "SPEC-0013, P13"],
    ["MachineDrainRules", "drainRules", "SPEC-0013, P13"],
    ["ExtensionConfigs", "extensionConfigs", "SPEC-0015"],
  ])(
    "reads with stores of its own when the page that is mounted published the reads of a list of %s, its member %s, which hold no context of a Cluster (%s)",
    async (_kind, member) => {
      serve();

      const objects = objectsOfStates(["healthy"]);
      const built = host.builtStores.length;
      const page = sourceOf(objects);
      // The reads of the page of the kind: those of every source, and the objects of its kind that it gives beside them.
      // The page reads the namespace of the Cluster, so a list of Clusters would give the panel its reads.
      const unpublish = publishPageSource(
        Object.assign(Object.create(page) as ClusterSource, { [member]: () => ({ key: undefined, items: [] }) }),
      );

      serveOwn(objects);

      try {
        panel(clusterOf(objects));
        await act(async () => undefined);

        expect(host.builtStores.length).toBeGreaterThan(built);
        expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
      } finally {
        unpublish();
      }
    },
  );

  it("reads with stores of its own while the read of the page over the whole cluster is not followed (P34, P16)", async () => {
    serve();

    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;
    const page = sourceOf(objects);
    // The page read the Clusters once over the whole cluster, and the host does not follow them.
    const reads = (
      [
        { type: "load-started", kind: keyOf("clusters"), id: 99, namespaces: ["freelens-capi-healthy"] },
        { type: "load-ended", kind: keyOf("clusters"), id: 99, overWholeCluster: true, followed: false, at: CAPTURE },
      ] satisfies ReadEvent[]
    ).reduce(reduceReads, page.reads);
    const unpublish = publishPageSource({ ...page, reads });

    serveOwn(objects);

    try {
      panel(clusterOf(objects));
      await act(async () => undefined);

      expect(host.builtStores.length).toBeGreaterThan(built);
      expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    } finally {
      unpublish();
    }
  });

  it("reads with stores of its own while the page does not follow one of its kinds, past the budget of its watches, though it follows its Clusters (P19, P16)", async () => {
    serve();

    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;
    const page = sourceOf(objects);
    const read = { kind: keyOf("machineDeployments"), id: 99 };
    // The page read the MachineDeployments once, namespace by namespace, and does not follow them.
    const reads = (
      [
        { type: "load-started", ...read, namespaces: ["freelens-capi-healthy"] },
        { type: "load-ended", ...read, overWholeCluster: false, followed: true, pastBudget: true, at: CAPTURE },
      ] satisfies ReadEvent[]
    ).reduce(reduceReads, page.reads);
    const unpublish = publishPageSource({ ...page, reads });

    serveOwn(objects);

    try {
      panel(clusterOf(objects));
      await act(async () => undefined);

      const own = withoutProvidersRead(host.builtStores.slice(built)) as {
        api: { apiBase: string };
        loadAll: ReturnType<typeof vi.fn>;
      }[];

      expect(own.map((store) => store.api.apiBase)).toEqual(
        expect.arrayContaining([APIS.clusters.apiBase, APIS.machineDeployments.apiBase]),
      );
      for (const store of own) expect(store.loadAll.mock.calls[0][0].namespaces).toEqual(["freelens-capi-healthy"]);
      expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
    } finally {
      unpublish();
    }
  });

  // Its Clusters are those of its rows, with no MachineDeployment and no infrastructure cluster: the member of its own
  // kind tells it (SPEC-0011, P15).
  it("reads with stores of its own over the page of the control planes, which reads the namespace and publishes its reads too", async () => {
    serve();

    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;
    const source = sourceOf(objects);
    const withdraw = publishPageSource(source);

    serveOwn(objects);
    onTestFinished(withdraw);

    // The same source as that of the page of the Clusters, which the panel takes.
    const { unmount } = panel(clusterOf(objects));

    await act(async () => undefined);
    expect(withoutProvidersRead(host.builtStores.slice(built))).toEqual([]);
    unmount();
    withdraw();
    onTestFinished(publishPageSource({ ...source, controlPlanes: () => new Map() } as typeof source));
    panel(clusterOf(objects));
    await act(async () => undefined);

    expect(
      (withoutProvidersRead(host.builtStores.slice(built)) as { api: { apiBase: string } }[]).map(
        ({ api }) => api.apiBase,
      ),
    ).toEqual(expect.arrayContaining([APIS.clusters.apiBase, APIS.machineDeployments.apiBase]));
    expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
  });

  it("reads its Cluster and its namespace through stores of its own otherwise, and stops when it unmounts", async () => {
    const stores = serve();
    const objects = objectsOfStates(["healthy"]);
    const built = host.builtStores.length;
    // A page is mounted, and its filter leaves out the namespace of the Cluster.
    const unpublish = publishPageSource(sourceOf([], { filter: ["default"], loaded: ["default"] }));

    serveOwn(objects);

    try {
      const { unmount } = panel(clusterOf(objects));

      await act(async () => undefined);

      const own = withoutProvidersRead(host.builtStores.slice(built)) as {
        api: { apiBase: string };
        loadAll: ReturnType<typeof vi.fn>;
        subscribe: ReturnType<typeof vi.fn>;
      }[];

      expect(own.map((store) => store.api.apiBase)).toContain(APIS.clusters.apiBase);
      expect(screen.getByTestId("capi-details-section-status")).toBeDefined();
      // The view holds the read of the providers, which reads, where the frame knows one namespace, that namespace
      // alone: the model notes the controllers that it does not know, and the line after the notes says what the read
      // covered (SPEC-0006, P20).
      expect(screen.getByTestId("capi-details-notes").textContent).toContain(
        "The availability of the controller of cluster-api is not known.",
      );
      expect(screen.getByTestId("capi-details-providers-cover").textContent).toContain(
        "The controllers of the providers were read in the namespace default alone",
      );
      for (const store of own) expect(store.loadAll.mock.calls[0][0].namespaces).toEqual(["freelens-capi-healthy"]);
      expect(host.registerStore).not.toHaveBeenCalled();
      expect(stores.clusters?.loadAll).not.toHaveBeenCalled();

      const controller = own[0].subscribe.mock.calls[0][0].abortController as AbortController;

      expect(controller.signal.aborted).toBe(false);
      unmount();
      expect(controller.signal.aborted).toBe(true);
    } finally {
      unpublish();
    }
  });
});

// The cases of SPEC-0028, "Tests", "Unit", `cluster-details-v1beta2.test.tsx` (P17): the row Tenant of a
// KamajiControlPlane, after its object: a link with the tenant found, `MaybeLink` to the address of the details of the
// host at `v1alpha1`, whose click stops there; text in every other case, the name of the package in the text of an
// extension not enabled; the spinner while it loads; and the row that follows the Kamaji extension enabled and disabled
// with no remount.
// The cases of SPEC-0006, "Tests", "Unit", the views (P20): the panel in the details of the host, with no page that
// covers its namespace, reads its Cluster through stores of its own, and holds the read of the providers meanwhile,
// so that it gives the mark Controller not available as every view does, and says a refusal of that read after its
// notes, once.
describe("the panel in the details of the host, with the read of the providers (SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";

  function deploymentOf(available: "True" | "False") {
    return {
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: {
        name: "capi-controller-manager",
        namespace: "capi-system",
        uid: "uid-capi-controller-manager",
        resourceVersion: "1",
        selfLink: "/apis/apps/v1/namespaces/capi-system/deployments/capi-controller-manager",
        labels: { "cluster.x-k8s.io/provider": "cluster-api" },
      },
      status: {
        conditions: [
          {
            type: "Available",
            status: available,
            reason: "MinimumReplicasUnavailable",
            lastTransitionTime: "2025-12-31T23:30:00Z",
          },
        ],
      },
    };
  }

  async function panelWith(deployments: object[], failures: { namespace: string; error: unknown }[] = []) {
    const objects = objectsOfStates(["healthy"]);
    const known = ["capi-system", "default", "freelens-capi-healthy"];

    serve();
    runInAction(() => {
      host.context.allNamespaces = known;
      host.context.contextNamespaces = ["default"];
      host.context.isLoadingAll = (namespaces: string[]) => known.every((namespace) => namespaces.includes(namespace));
    });
    for (const api of Object.values(APIS)) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    host.cluster.set(DEPLOYMENTS, { items: deployments, failures });

    const cluster = objects.find((object) => object.kind === "Cluster") as HostObject;
    const view = render(<ClusterPanel object={cluster as unknown as Cluster} {...viewHostOfMocks()} />);

    for (let turn = 0; turn < 6; turn++) await act(async () => undefined);
    return view;
  }

  it("names the cause, the provider and the reason next to the health for a Deployment of cluster-api not available", async () => {
    await panelWith([deploymentOf("False")]);

    expect(screen.getByTestId("capi-details-health-stale")).toBeDefined();
    expect(screen.getByTestId("capi-details-stale").textContent).toContain(
      "Controller not available, cluster-api: MinimumReplicasUnavailable",
    );
    // Beside the cause, on its line, for the Cluster and for its class, and nowhere else (SPEC-0016, P14).
    expect(
      [...document.querySelectorAll<HTMLElement>('[data-capi-opens^="provider:"]')].map((link) => [
        link.textContent,
        link.parentElement?.dataset.testid,
      ]),
    ).toEqual([
      ["Open the provider", "capi-details-stale"],
      ["Open the provider", "capi-details-topology-class-stale"],
    ]);
  });

  it("says the refusal of the read once after its notes, and marks nothing", async () => {
    const refusal = new Error(`Failed to load ${DEPLOYMENTS}`, {
      cause: { kind: "Status", message: "deployments.apps is forbidden", reason: "Forbidden", code: 403 },
    });

    await panelWith(
      [deploymentOf("False")],
      [
        { namespace: "", error: refusal },
        { namespace: "default", error: refusal },
      ],
    );

    expect(screen.queryByTestId("capi-details-health-stale")).toBeNull();
    expect(screen.getAllByTestId("capi-details-providers-held")).toHaveLength(1);
    expect(screen.getByTestId("capi-details-notes").textContent).toContain(
      "The availability of the controller of cluster-api is not known.",
    );
  });

  it("holds the read while it is mounted, through the read of its Cluster, and lets it go as it unmounts", async () => {
    const { unmount } = await panelWith([deploymentOf("False")]);

    expect(heldProvidersRead()).toBeDefined();
    unmount();
    await act(async () => undefined);
    expect(heldProvidersRead()).toBeUndefined();
  });
});

describe("the row Tenant of a KamajiControlPlane (SPEC-0028, P17)", () => {
  const NAME = "freelens-capi-kamaji-healthy";
  const SELF_LINK = `/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAME}/tenantcontrolplanes/${NAME}`;
  const REFUSED = {
    refused: true,
    message: 'tenantcontrolplanes.kamaji.clastix.io is forbidden: User "u" cannot list resource "tenantcontrolplanes"',
  };

  // The objects of kamaji-healthy as the stores of the host hold them, its tenant with the selfLink that the host
  // writes, which the files of a set do not hold, and what the case changes of each object.
  function kamajiObjects(change: (object: Fields) => void = () => undefined): HostObject[] {
    return hostObjects(
      fixtureSet("kamaji-healthy").map((object) => {
        const copy = structuredClone(object) as unknown as Fields;

        if (copy.kind === "TenantControlPlane") copy.metadata.selfLink = SELF_LINK;
        change(copy);
        return copy as unknown as KubeObject;
      }),
    );
  }

  function tenantRow(options: SourceOptions, objects = kamajiObjects()): HTMLElement {
    viewOf(sourceOf(objects, options), clusterOf(objects));
    return within(screen.getByTestId("capi-details-section-control-plane")).getByTestId("capi-details-tenant");
  }

  it("comes after the object of the control plane and its marks, before its counters", () => {
    tenantRow({ tenants: "served" });

    const names = [
      ...screen.getByTestId("capi-details-section-control-plane").querySelectorAll("[data-drawer-item-name]"),
    ].map((name) => name.textContent);

    expect(names).toEqual([
      "Object",
      "Health",
      "Activities",
      "Tenant",
      "Replicas",
      "List",
      "Versions",
      "Initialized",
      "Endpoint",
    ]);
  });

  it("the tenant found: its kind, and its name a link to the details of the host at v1alpha1, whose click stops at the link", () => {
    const row = tenantRow({ tenants: "served" });
    const link = within(row).getByRole("link");
    const outside = vi.fn();

    expect(valueOf(row)).toBe(`TenantControlPlane ${NAME}`);
    expect(link.textContent).toBe(NAME);
    expect(link.getAttribute("href")).toBe(`?kube-details=${encodeURIComponent(SELF_LINK)}`);
    expect(decodeURIComponent(link.getAttribute("href") ?? "")).toBe(
      "?kube-details=/apis/kamaji.clastix.io/v1alpha1/namespaces/freelens-capi-kamaji-healthy/tenantcontrolplanes/freelens-capi-kamaji-healthy",
    );
    // A click on the link stops there: nothing under it sees it, as a row of a list would (SPEC-0004, P18).
    document.body.addEventListener("click", outside);
    onTestFinished(() => document.body.removeEventListener("click", outside));
    fireEvent.click(link);
    expect(host.navigate).toHaveBeenCalledWith(`?kube-details=${encodeURIComponent(SELF_LINK)}`);
    expect(outside).not.toHaveBeenCalled();
  });

  it("the Kamaji extension not enabled: text, the name of its package in the text, and no link", () => {
    const row = tenantRow({ tenants: "not-enabled" });

    expect(valueOf(row)).toBe(
      "Its tenant shows in the Kamaji extension, @freelensapp/kamaji-extension, which is not enabled here. The Extensions page of Freelens installs and enables it.",
    );
    expect(within(row).queryByRole("link")).toBeNull();
    expect(within(row).getByTestId("capi-details-tenant-not-enabled")).toBeDefined();
  });

  it("a view that reads no tenant at all shows the text of an extension not enabled", () => {
    expect(valueOf(tenantRow({}))).toContain("@freelensapp/kamaji-extension, which is not enabled here");
  });

  it.each([
    ["the definitions of the cluster still loading", { tenants: "pending" }],
    ["served, the store not built yet", { tenants: "served", tenantStore: "not-built" }],
    ["served, the kind still loading in that namespace", { tenants: "served", pending: ["tenantControlPlanes"] }],
  ] as [string, SourceOptions][])("the spinner of the host, and no word: %s", (_, options) => {
    const row = tenantRow(options);

    expect(within(row).getByTestId("capi-details-spinner")).toBeDefined();
    expect(valueOf(row)).toBe("");
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("the cluster serves no TenantControlPlane, as its definitions say, or as its discovery says: text", () => {
    expect(valueOf(tenantRow({ tenants: "not-served" }))).toBe(
      "This cluster serves no TenantControlPlane at kamaji.clastix.io/v1alpha1.",
    );
    cleanup();
    expect(valueOf(tenantRow({ tenants: "not-in-discovery" }))).toBe(
      "This cluster serves no TenantControlPlane at kamaji.clastix.io/v1alpha1, as its discovery lists the kinds that it serves: its definitions are not listed here.",
    );
  });

  it("the kind not read in that namespace: Not read, the permission, and the answer of the cluster", () => {
    const row = tenantRow({ tenants: "served", failures: { tenantControlPlanes: [REFUSED] } });

    expect(valueOf(row)).toBe(
      `Not read. Its kind could not be read in the namespace of the control plane: reading it takes get, list and watch on tenantcontrolplanes of kamaji.clastix.io in that namespace.${REFUSED.message}`,
    );
    expect(row.querySelector(`.${styles.message}`)?.textContent).toBe(REFUSED.message);
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("the kind not read in that namespace for another reason than a refusal: Not read and the answer of the cluster, with no permission", () => {
    const failed = { refused: false, message: "the server is currently unable to handle the request" };
    const row = tenantRow({ tenants: "served", failures: { tenantControlPlanes: [failed] } });

    expect(valueOf(row)).toBe(
      `Not read. Its kind could not be read in the namespace of the control plane.${failed.message}`,
    );
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("no such tenant in that namespace, which was read: its kind and its name as text, and the reason", () => {
    const objects = kamajiObjects((object) => {
      // The owner references of the tenant taken out by the case: a TenantControlPlane that the provider did not make.
      if (object.kind === "TenantControlPlane") delete object.metadata.ownerReferences;
    });
    const row = tenantRow({ tenants: "served" }, objects);

    expect(valueOf(row)).toBe(
      `TenantControlPlane ${NAME}. No TenantControlPlane of this control plane is in its namespace, which was read.`,
    );
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("a control plane that names a cluster of its own for its tenant: text, also with its tenant in the store", () => {
    const objects = kamajiObjects((object) => {
      // spec.deployment.externalClusterReference, written by the case: no captured set holds one (P1).
      if (object.kind === "KamajiControlPlane") object.spec.deployment = { externalClusterReference: {} };
    });
    const row = tenantRow({ tenants: "served" }, objects);

    expect(valueOf(row)).toBe(
      "This control plane names a cluster of its own for its tenant, which this view does not follow.",
    );
    expect(within(row).queryByRole("link")).toBeNull();
  });

  it("no row Tenant for a KubeadmControlPlane, nor while the KamajiControlPlane is not read", () => {
    const healthy = objectsOfStates(["healthy"]);

    viewOf(sourceOf(healthy, { tenants: "served" }), clusterOf(healthy));
    expect(screen.queryByTestId("capi-details-tenant")).toBeNull();
    cleanup();

    const objects = kamajiObjects();

    viewOf(sourceOf(objects, { tenants: "served", pending: ["kamajiControlPlanes"] }), clusterOf(objects));
    expect(screen.queryByTestId("capi-details-tenant")).toBeNull();
  });

  it("follows the Kamaji extension enabled on a cluster that serves no TenantControlPlane: from the text of an extension not enabled to the text of a kind not served, with no store built", async () => {
    const objects = kamajiObjects();

    // The definitions of the cluster, read, hold none of the TenantControlPlane.
    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, KAMAJI_CONTROL_PLANES]);
    host.registerApi(TREE_APIS.kamajiControlPlanes);
    for (const api of [...Object.values(APIS), TREE_APIS.kamajiControlPlanes]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }
    render(<ClusterPanel object={clusterOf(objects) as unknown as Cluster} {...viewHostOfMocks()} />);
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);

    const row = () => screen.getByTestId("capi-details-tenant");
    const built = host.builtStores.length;

    expect(valueOf(row())).toContain("@freelensapp/kamaji-extension, which is not enabled here");
    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
    expect(valueOf(row())).toBe("This cluster serves no TenantControlPlane at kamaji.clastix.io/v1alpha1.");
    expect(host.builtStores.length).toBe(built);
    expect(host.crdGet).not.toHaveBeenCalled();
  });

  it("follows the Kamaji extension enabled, disabled and enabled again with no remount, through stores of its own", async () => {
    const objects = kamajiObjects();

    serve(undefined, [...DEFINITIONS, DEV_CLUSTERS, KAMAJI_CONTROL_PLANES, TENANT_CONTROL_PLANES]);
    host.registerApi(TREE_APIS.kamajiControlPlanes);
    host.registerApi(TENANT_API);
    for (const api of [...Object.values(APIS), TREE_APIS.kamajiControlPlanes, TENANT_API]) {
      host.cluster.set(api.apiBase, { items: objects.filter((object) => object.kind === api.kind), failures: [] });
    }

    const settle = async () => {
      for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
    };
    const row = () => screen.getByTestId("capi-details-tenant");

    render(<ClusterPanel object={clusterOf(objects) as unknown as Cluster} {...viewHostOfMocks()} />);
    await settle();

    const view = screen.getByTestId("capi-cluster-details-view");
    const section = screen.getByTestId("capi-details-section-control-plane");
    const built = host.builtStores.length;

    // Not enabled: the text, and no store on an API of kamaji.clastix.io.
    expect(valueOf(row())).toContain("@freelensapp/kamaji-extension, which is not enabled here");
    expect(
      (host.builtStores as { api: { apiBase: string } }[]).filter((store) =>
        store.api.apiBase.includes("kamaji.clastix.io"),
      ),
    ).toEqual([]);

    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(valueOf(row())).toBe(`TenantControlPlane ${NAME}`);
    expect(within(row()).getByRole("link").getAttribute("href")).toBe(`?kube-details=${encodeURIComponent(SELF_LINK)}`);

    act(() => host.disableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(valueOf(row())).toContain("@freelensapp/kamaji-extension, which is not enabled here");
    expect(within(row()).queryByRole("link")).toBeNull();

    act(() => host.enableExtension(KAMAJI_EXTENSION_NAME));
    await settle();
    expect(within(row()).getByRole("link").textContent).toBe(NAME);

    // The row follows its tenant in the store of the view, as a watch changes it, with no index built again: gone, the
    // row says that no such tenant is in the namespace, which was read; back, it is the link again.
    const tenants = (host.builtStores as { api: { apiBase: string }; items: { replace(items: unknown[]): void } }[])
      .filter((store) => store.api.apiBase === TENANT_API.apiBase)
      .at(-1);
    const held = objects.filter((object) => object.kind === "TenantControlPlane");

    act(() => runInAction(() => tenants?.items.replace([])));
    expect(valueOf(row())).toBe(
      `TenantControlPlane ${NAME}. No TenantControlPlane of this control plane is in its namespace, which was read.`,
    );
    act(() => runInAction(() => tenants?.items.replace(held)));
    expect(within(row()).getByRole("link").textContent).toBe(NAME);

    // No remount: the view and its section are the elements that the first render made, and the view built no store
    // but those of the TenantControlPlanes, one for each time that the extension was enabled.
    expect(screen.getByTestId("capi-cluster-details-view")).toBe(view);
    expect(screen.getByTestId("capi-details-section-control-plane")).toBe(section);
    expect(
      (withoutProvidersRead(host.builtStores.slice(built)) as { api: { apiBase: string } }[]).map(
        (store) => store.api.apiBase,
      ),
    ).toEqual([TENANT_API.apiBase, TENANT_API.apiBase]);
  });
});

describe("the section Topology as the session of the ClusterClasses reads it (SPEC-0012, Tests)", () => {
  // The Cluster of a set, with its class when that is in the set of another namespace.
  function view(state: string) {
    const objects = hostObjects(fixtureSetWithClass(state));

    return viewOf(sourceOf(objects), clusterOf(hostObjects(fixtureSet(state)))).container;
  }

  it.each(Object.keys(EXPECTED_TOPOLOGIES))(
    "has, under the test ids that it writes, the rows and the parts of the Cluster of %s as the session expects them",
    async (state) => {
      const container = view(state);
      const read = await readTopology(locatorOf(container));

      expect(container.querySelector(`[data-testid="${TOPOLOGY_SECTION}"]`)).not.toBeNull();
      expect(topologyProblems(state, read, EXPECTED_TOPOLOGIES[state])).toEqual([]);
    },
  );

  it("says why it shows no health of a class of a namespace that the view did not read", async () => {
    const objects = hostObjects(fixtureSet(SHARED_CLASS_STATE));
    const read = await readTopology(locatorOf(viewOf(sourceOf(objects), clusterOf(objects)).container));

    expect(read?.classHealth).toBeUndefined();
    expect(read?.classUnread).toMatch(/^Not read\. .*freelens-capi-topology-states/);
  });

  it("is none for a Cluster without a topology", async () => {
    expect(await readTopology(locatorOf(view("without-topology")))).toBeUndefined();
  });
});
