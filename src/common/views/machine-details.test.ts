import { describe, expect, it } from "vitest";
import { MACHINE_STATES } from "../../../integration/__tests__/machine-expectations";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import {
  at,
  withAddedCondition,
  withCondition,
  withMetadata,
  withoutCondition,
  withSpec,
  withStatus,
} from "../../../test/status-objects";
import { UNREAD_WORDS } from "./cluster-details";
import { indexContext, machineRowOf, StatusMemo } from "./context";
import {
  DELETING_REASONS,
  isControlPlaneOwner,
  isMachineSetOwner,
  machineDetailsOf,
  machineSubjectTarget,
  nodeCauseOf,
} from "./machine-details";
import { NO_READS, reduceReads } from "./read-state";
import { addressOf } from "./tree-address";
import { MACHINE_DETAIL_WORDS, MACHINE_WORDS, STAGE_LABELS, STAGE_STATE_WORDS } from "./words";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { MachineObject } from "../status/index";
import type { MessageLineView } from "./cluster-details";
import type { ProviderKindObjects } from "./context";
import type { MachineDetails, OwnerRead, StageId, StageView } from "./machine-details";
import type { ReadEvent } from "./read-state";
import type { ResolvedReference } from "./references";

// The cases of SPEC-0008, "Tests", "Unit", `machine-details.test.ts`: the shared sections of the details of a Machine
// (P1; "The details", 3 to 11) from the Machines of the fixtures of SPEC-0002, the fixture set of P9, `machine-states`,
// among them, which holds the Node gone, the versions Updating and Not up to date, the certificates within the
// threshold and expired, and a drain in progress, and, where no fixture holds the case, from made-up statuses, each
// written as the controller writes it, with the line of the sources that it imitates.

const CORE = "cluster.x-k8s.io";
const CORE_KINDS = [
  "Cluster",
  "Machine",
  "MachineSet",
  "MachineDeployment",
  "MachinePool",
  "MachineHealthCheck",
  "MachineDrainRule",
  "ClusterClass",
];

interface ProviderKind {
  readonly group: string;
  readonly version: string;
  readonly plural: string;
  readonly contract: "v1beta1" | "v1beta2";
  readonly provider: string;
}

// The kinds of control plane that the Clusters of the fixtures name (SPEC-0004, P3).
const CONTROL_PLANE_KINDS: Readonly<Record<string, ProviderKind>> = {
  KubeadmControlPlane: {
    group: "controlplane.cluster.x-k8s.io",
    version: "v1beta2",
    plural: "kubeadmcontrolplanes",
    contract: "v1beta2",
    provider: "control-plane-kubeadm",
  },
  KamajiControlPlane: {
    group: "controlplane.cluster.x-k8s.io",
    version: "v1alpha2",
    plural: "kamajicontrolplanes",
    contract: "v1beta1",
    provider: "control-plane-kamaji",
  },
};

// The kinds that the Machines of the fixtures name, their bootstrap objects and their infrastructure machines (P8).
const MACHINE_KINDS: Readonly<Record<string, ProviderKind>> = {
  KubeadmConfig: {
    group: "bootstrap.cluster.x-k8s.io",
    version: "v1beta2",
    plural: "kubeadmconfigs",
    contract: "v1beta2",
    provider: "bootstrap-kubeadm",
  },
  DevMachine: {
    group: "infrastructure.cluster.x-k8s.io",
    version: "v1beta2",
    plural: "devmachines",
    contract: "v1beta2",
    provider: "infrastructure-docker",
  },
  // A bootstrap object of another provider, made up for the cases that a Machine names one: no fixture holds one.
  DevConfig: {
    group: "bootstrap.dev.example",
    version: "v1beta2",
    plural: "devconfigs",
    contract: "v1beta2",
    provider: "bootstrap-dev",
  },
};

interface Setup {
  readonly now?: number;
  // The namespaces that the view reads, instead of those of the objects.
  readonly namespaces?: readonly string[];
  // The kinds whose load has not ended.
  readonly pending?: readonly string[];
  // The kinds refused in every namespace of their load, held back (SPEC-0004, P25).
  readonly held?: readonly string[];
  // The kinds of a provider whose definition was refused (SPEC-0004, S2).
  readonly refused?: readonly string[];
  // The kinds of control plane that no Cluster that the view read names.
  readonly unnamed?: readonly string[];
  // A caller that gives no kind of P8.
  readonly noObjects?: boolean;
  readonly change?: (object: KubeObject) => KubeObject;
  // The objects that the cluster does not hold.
  readonly without?: (object: KubeObject) => boolean;
}

function selfLinkOf(kind: ProviderKind, object: KubeObject): string {
  return `/apis/${kind.group}/${kind.version}/namespaces/${object.metadata.namespace}/${kind.plural}/${object.metadata.name}`;
}

// The objects of the kinds of a provider, by `group/kind`, each kind with the resolution of its references and its
// objects with the `selfLink` that the host gives them.
function providerKinds(
  kinds: Readonly<Record<string, ProviderKind>>,
  objects: readonly KubeObject[],
  setup: Setup,
): Map<string, ProviderKindObjects> {
  return new Map(
    Object.entries(kinds)
      .filter(([kind]) => !setup.unnamed?.includes(kind))
      .map(([kind, described]) => {
        const reference = { apiGroup: described.group, kind, name: "" };
        const refused = setup.refused?.includes(kind) === true;
        const resolution: ResolvedReference = refused
          ? {
              state: "unresolved",
              reference,
              reason: "definition-refused",
              failure: { refused: true, message: "customresourcedefinitions is forbidden" },
            }
          : {
              state: "resolved",
              reference,
              apiVersion: `${described.group}/${described.version}`,
              plural: described.plural,
              contract: described.contract,
              provider: described.provider,
            };
        const items = objects
          .filter((object) => object.kind === kind)
          .map((object) => withMetadata(object, { selfLink: selfLinkOf(described, object) }));

        return [`${described.group}/${kind}`, { key: refused ? undefined : kind, items: items as never[], resolution }];
      }),
  );
}

// The context and the row of a Machine of fixture sets, by its name, with every kind read in the namespaces of the
// objects, as the case changes it.
function rowOf(states: readonly string[], name: string, setup: Setup = {}) {
  const objects = states
    .flatMap((state) => fixtureSet(state))
    .filter((object) => !(setup.without?.(object) ?? false))
    .map(setup.change ?? ((object) => object));
  const namespaces = [...(setup.namespaces ?? new Set(objects.map((object) => object.metadata.namespace ?? "")))];
  const events: ReadEvent[] = [{ type: "filter-changed", namespaces, selectedAll: false }];

  [...CORE_KINDS, ...Object.keys(CONTROL_PLANE_KINDS), ...Object.keys(MACHINE_KINDS)].forEach((kind, id) => {
    events.push({ type: "load-started", kind, id, namespaces });
    if (setup.pending?.includes(kind)) return;
    if (setup.held?.includes(kind)) {
      for (const _ of namespaces) {
        events.push({ type: "load-failed", kind, id, failure: { refused: true, message: `${kind} is forbidden` } });
      }
    }
    events.push({ type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE });
  });

  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];
  const index = indexContext({
    reads: events.reduce(reduceReads, NO_READS),
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    machineSets: { key: "MachineSet", items: items("MachineSet") },
    machineDeployments: { key: "MachineDeployment", items: items("MachineDeployment") },
    machinePools: { key: "MachinePool", items: items("MachinePool") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    drainRules: { key: "MachineDrainRule", items: items("MachineDrainRule") },
    clusterClasses: { key: "ClusterClass", items: items("ClusterClass") },
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: providerKinds(CONTROL_PLANE_KINDS, objects, setup),
  });
  const machine = index.objects.machines.items.find((item) => item.metadata.name === name);

  if (machine === undefined) throw new Error(`no Machine ${name} in ${states.join(", ")}`);

  return { index, objects, row: machineRowOf(index, machine, setup.now ?? CAPTURE, new StatusMemo()) };
}

// The details of that Machine.
function detailsOf(states: readonly string[], name: string, setup: Setup = {}): MachineDetails {
  const { index, objects, row } = rowOf(states, name, setup);

  return machineDetailsOf(
    index,
    row,
    setup.now ?? CAPTURE,
    setup.noObjects ? undefined : providerKinds(MACHINE_KINDS, objects, setup),
  );
}

// A change of one object of a set, by its kind and its name.
function changing(
  kind: string,
  name: string,
  change: (object: KubeObject) => KubeObject,
): (object: KubeObject) => KubeObject {
  return (object) => (object.kind === kind && object.metadata.name === name ? change(object) : object);
}

function both(...changes: ((object: KubeObject) => KubeObject)[]): (object: KubeObject) => KubeObject {
  return (object) => changes.reduce((changed, change) => change(changed), object);
}

// Every text of the lines of a message, nested or not.
function texts(lines: readonly MessageLineView[]): string[] {
  return lines.flatMap((line) => [line.text, ...texts(line.children)]);
}

// The set healthy: one control plane Machine of a KubeadmControlPlane, and two workers of a MachineSet.
const HEALTHY = "freelens-capi-healthy";
const CONTROL_PLANE = "freelens-capi-healthy-d2lgq-zqlcx";
const KUBEADM_CONTROL_PLANE = "freelens-capi-healthy-d2lgq";
const WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
const MACHINE_SET = "freelens-capi-healthy-md-0-m9x7h-m5gtb";

// The set of P9 and its five Machines.
const P9 = MACHINE_STATES.state;
const { certificatesSoon, certificatesExpired, outdated, nodeGone, draining } = MACHINE_STATES.machines;

describe("the words of the details of a Machine (SPEC-0008, Words)", () => {
  it("label the seven stages in the order of the controller, and word their five states", () => {
    expect(STAGE_LABELS).toEqual({
      "pre-drain": "Pre-drain hooks",
      drain: "Drain",
      volumes: "Volumes",
      "pre-terminate": "Pre-terminate hooks",
      infrastructure: "Infrastructure",
      bootstrap: "Bootstrap",
      node: "Node",
    });
    expect(STAGE_STATE_WORDS).toEqual({
      done: "done",
      "in-progress": "in progress",
      "not-yet": "not yet",
      skipped: "skipped",
      "did-not-run": "did not run",
    });
    expect(MACHINE_DETAIL_WORDS.rolledBefore(7)).toBe("rolled 7 days before");
    expect([MACHINE_DETAIL_WORDS.reports, MACHINE_DETAIL_WORDS.more]).toEqual(["Reports", "More"]);
    expect([MACHINE_DETAIL_WORDS.limit, MACHINE_DETAIL_WORDS.noLimit]).toEqual(["limit", "no limit"]);
  });

  it("map the reasons of Deleting to their stages, as the project writes them", () => {
    // api/core/v1beta2/machine_types.go:379-406.
    expect(DELETING_REASONS).toEqual({
      WaitingForPreDrainHook: "pre-drain",
      DrainingNode: "drain",
      WaitingForVolumeDetach: "volumes",
      WaitingForPreTerminateHook: "pre-terminate",
      WaitingForInfrastructureDeletion: "infrastructure",
      WaitingForBootstrapDeletion: "bootstrap",
      DeletingNode: "node",
    });
  });
});

describe("the Node section (SPEC-0008, The details 4; facts 4 and 5)", () => {
  // The worker of provisioning, whose phase is Pending: no provider ID, no address, no Node.
  const PENDING_WORKER = "freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp";

  it("before the Cluster is provisioned, says the reason and the message of NodeReady in the place of the name", () => {
    // The worker of provisioning waits for the control plane of its Cluster (machine_controller_status.go:270-276).
    const waiting = detailsOf(["provisioning"], PENDING_WORKER).node;

    expect(waiting).toMatchObject({ state: "none", status: "Unknown", reason: "InspectionFailed" });
    expect(waiting.state === "none" ? texts(waiting.lines) : []).toEqual([
      "Waiting for Cluster control plane to be initialized",
    ]);

    // machine_controller_status.go:263-268: Unknown, InspectionFailed, with this message; no fixture at that instant.
    const message = "Waiting for Cluster status.initialization.infrastructureProvisioned to be true";
    const { node } = detailsOf(["provisioning"], PENDING_WORKER, {
      change: changing("Machine", PENDING_WORKER, (machine) => withCondition(machine, "NodeReady", { message })),
    });

    expect(node).toMatchObject({ state: "none", status: "Unknown", reason: "InspectionFailed" });
    expect(node.state === "none" ? texts(node.lines) : []).toEqual([message]);
    expect(node.state === "none" ? node.tooltip : []).toEqual([
      "No Node: NodeReady is Unknown, InspectionFailed.",
      message,
    ]);
  });

  it("never provisioned, holds no address, no failure domain and no provider ID", () => {
    // machine_controller_status.go:409-412: the infrastructure machine has reported no provider ID yet.
    const message = "Waiting for DevMachine to report spec.providerID";
    const { node } = detailsOf(["provisioning"], PENDING_WORKER, {
      change: changing("Machine", PENDING_WORKER, (machine) => withCondition(machine, "NodeReady", { message })),
    });

    expect(node).toMatchObject({
      state: "none",
      status: "Unknown",
      reason: "InspectionFailed",
      addresses: [],
      failureDomain: undefined,
      providerID: undefined,
    });
    expect(node.state === "none" ? texts(node.lines) : []).toEqual([message]);
  });

  it("provisioned without a Node, keeps what the infrastructure machine gave it beside the reason", () => {
    const name = "freelens-capi-without-node-without-node-h5zrd";
    const { node } = detailsOf(["machine-without-node"], name);

    expect(node).toMatchObject({
      state: "none",
      reason: "InspectionFailed",
      providerID: `docker:////${name}`,
    });
    expect(node.state === "none" ? texts(node.lines) : []).toEqual([
      `Waiting for a Node with spec.providerID docker:////${name} to exist`,
    ]);
    expect(node.addresses.map((address) => address.type)).toEqual(["Hostname", "InternalIP", "ExternalIP"]);
  });

  it("with a Node, gives its name, the addresses by type in their order, the failure domain and the provider ID", () => {
    const { node } = detailsOf(["healthy"], CONTROL_PLANE);

    expect(node).toMatchObject({
      state: "node",
      name: CONTROL_PLANE,
      gone: undefined,
      failureDomain: "fd2",
      providerID: `docker:////${CONTROL_PLANE}`,
    });
    expect(node.addresses).toEqual([
      { type: "Hostname", address: CONTROL_PLANE },
      { type: "InternalIP", address: "172.19.0.12" },
      { type: "ExternalIP", address: "172.19.0.12" },
    ]);
  });

  it("with a Node, holds what the way to it compares, with the uid of the Cluster where the view read it (SPEC-0023, The proof)", () => {
    const uid = "uid-of-the-cluster";
    const withUid = (object: KubeObject): KubeObject =>
      object.kind === "Cluster" ? { ...object, metadata: { ...object.metadata, uid } } : object;
    const identityOf = (setup: Setup) => {
      const { machine, node } = detailsOf(["healthy"], CONTROL_PLANE, setup);

      return { machine, identity: node.state === "node" ? node.identity : undefined };
    };
    const { machine, identity } = identityOf({ change: withUid });
    const { nodeInfo } = machine.status as { nodeInfo: Record<string, string> };
    const { namespace } = machine.metadata as { namespace: string };
    const cluster = (machine.spec as { clusterName: string }).clusterName;

    expect(nodeInfo.machineID).toMatch(/./);
    expect(identity).toEqual({
      kind: "Machine",
      namespace,
      name: CONTROL_PLANE,
      cluster: { namespace, name: cluster, uid },
      node: CONTROL_PLANE,
      providerID: `docker:////${CONTROL_PLANE}`,
      machineID: nodeInfo.machineID,
      systemUUID: nodeInfo.systemUUID,
    });

    // The Clusters that the view did not read: the address stays, with no uid.
    const { identity: unread } = identityOf({ change: withUid, held: ["Cluster"] });

    expect(unread?.cluster).toEqual({ namespace, name: cluster });
    expect(Object.keys(unread?.cluster ?? {})).toEqual(["namespace", "name"]);
  });

  it("with the Node gone, carries the message of NodeHealthy, and keeps the fields as they come, from the set of P9", () => {
    // machine_controller_status.go:391-397: NodeHealthy False NodeDeleted on a Machine that still runs, as the set
    // holds it.
    const { node } = detailsOf([P9], nodeGone);

    expect(node).toMatchObject({ state: "node", name: nodeGone, providerID: `docker:////${nodeGone}` });
    expect(node.state === "node" ? texts(node.gone?.lines ?? []) : []).toEqual([
      `Node ${nodeGone} has been deleted while the Machine still exists`,
    ]);
    expect(node.state === "node" ? node.reports.find((line) => line.label === "Kubelet") : undefined).toEqual({
      label: "Kubelet",
      text: "v1.37.0",
    });
    expect(node.state === "node" ? node.reports.length : 0).toBe(5);
    expect(node.addresses.map((address) => address.type)).toEqual(["Hostname", "InternalIP", "ExternalIP"]);
    // The Machine whose Node is there carries no mark Gone.
    expect(detailsOf([P9], outdated).node).toMatchObject({ state: "node", name: outdated, gone: undefined });
  });

  it("gives six fields of nodeInfo in the first lines and five behind More, the kube-proxy version deprecated", () => {
    // The eleven fields of the schema (crd:531-589), made up: the fixtures leave the swap out.
    const { node } = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) =>
        withStatus(machine, {
          nodeInfo: {
            architecture: "arm64",
            bootID: "11111111-2222-4333-8444-555555555555",
            containerRuntimeVersion: "containerd://2.3.4",
            kernelVersion: "6.12.0-example",
            kubeProxyVersion: "v1.37.0",
            kubeletVersion: "v1.37.0",
            machineID: "0123456789abcdef0123456789abcdef",
            operatingSystem: "linux",
            osImage: "Debian GNU/Linux 13 (trixie)",
            swap: { capacity: 2147483648 },
            systemUUID: "fedcba9876543210fedcba9876543210",
          },
        }),
      ),
    });

    expect(node.state === "node" ? node.reports : []).toEqual([
      { label: "Kubelet", text: "v1.37.0" },
      { label: "Operating system", text: "linux arm64" },
      { label: "OS image", text: "Debian GNU/Linux 13 (trixie)" },
      { label: "Kernel", text: "6.12.0-example" },
      { label: "Container runtime", text: "containerd://2.3.4" },
    ]);
    expect(node.state === "node" ? node.more : []).toEqual([
      { label: "kube-proxy", text: "v1.37.0", deprecated: true },
      { label: "Machine ID", text: "0123456789abcdef0123456789abcdef" },
      { label: "System UUID", text: "fedcba9876543210fedcba9876543210" },
      { label: "Boot ID", text: "11111111-2222-4333-8444-555555555555" },
      { label: "Swap", text: "2 GiB" },
    ]);
  });

  it("says N/A for a field that the Node does not report, and leaves both rows out with no nodeInfo", () => {
    // The fixtures hold an empty kube-proxy version and no swap.
    const fromFixture = detailsOf(["healthy"], WORKER).node;
    const more = fromFixture.state === "node" ? fromFixture.more : [];

    expect(more.find((line) => line.label === "kube-proxy")).toEqual({
      label: "kube-proxy",
      text: "N/A",
      deprecated: true,
    });
    expect(more.find((line) => line.label === "Swap")?.text).toBe("N/A");

    // Made up as a guard, which no status of the controller imitates: it writes nodeInfo in the pass that sets the
    // nodeRef (core/reconcilers/machine/machine_controller_noderef.go:110-119), so a Machine of its own never holds
    // a Node without it. The case keeps the view whole for an object that holds one.
    const silent = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) => withStatus(machine, { nodeInfo: undefined })),
    }).node;

    expect(silent).toMatchObject({ state: "node", name: WORKER, reports: [], more: [] });
  });
});

describe("the Versions section (SPEC-0008, The details 5; P4)", () => {
  // A copy of a Machine whose Node reports another kubelet version (fact 7); no fixture holds one.
  const reporting = (kubeletVersion: string) => (machine: KubeObject) =>
    withStatus(machine, { nodeInfo: { kubeletVersion } });

  it("equal versions carry no mark and no line", () => {
    expect(detailsOf(["healthy"], WORKER).versions).toEqual({
      wanted: "v1.37.0",
      reported: "v1.37.0",
      mark: undefined,
      lines: [],
      reportedWhy: undefined,
    });
  });

  it("differing versions with no UpToDate show both and no mark", () => {
    const { versions } = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) => withoutCondition(reporting("v1.36.4")(machine), "UpToDate")),
    });

    expect(versions).toMatchObject({ wanted: "v1.37.0", reported: "v1.36.4", mark: undefined, lines: [] });
  });

  it("Updating carries its mark in the tone of progress, with the message of UpToDate nested, from the set of P9", () => {
    // machine_controller_status.go:732-738: UpToDate False Updating while the kubelet version differs, as the set
    // holds it.
    const { versions } = detailsOf([P9], outdated);

    expect(versions).toMatchObject({ wanted: "v1.37.0", reported: "v1.36.4", reportedWhy: undefined });
    expect(versions.mark).toEqual({ word: MACHINE_WORDS.updating, tone: "info" });
    expect(texts(versions.lines)).toEqual(["Node.status.nodeInfo.kubeletVersion v1.36.4, v1.37.0 required"]);
  });

  it("Not up to date carries its mark in the tone of a warning, with the first line of UpToDate, from the fixtures", () => {
    const { versions } = detailsOf(["rolling-out"], "freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc");

    expect(versions.mark).toEqual({ word: MACHINE_WORDS.notUpToDate, tone: "warning" });
    expect(texts(versions.lines)).toEqual(["MachineDeployment spec.rolloutAfter expired"]);

    // The control plane Machines of the set of P9, whose certificates their control plane rolls
    // (controlplane/kubeadm/pkg/filters.go:80-82), with both versions alike.
    for (const name of [certificatesSoon, certificatesExpired]) {
      const set = detailsOf([P9], name).versions;

      expect(set, name).toMatchObject({ wanted: "v1.37.0", reported: "v1.37.0" });
      expect(set.mark, name).toEqual({ word: MACHINE_WORDS.notUpToDate, tone: "warning" });
      expect(texts(set.lines), name).toEqual(["Certificates will expire soon"]);
    }
  });

  it("with no Node, Reported reads N/A with why", () => {
    const { versions } = detailsOf(["provisioning"], "freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp");

    expect(versions).toMatchObject({
      wanted: "v1.37.0",
      reported: undefined,
      reportedWhy: "The Machine has no Node yet, so no kubelet reports a version.",
    });

    // The same guard as in the case of the Node: a nodeRef with no nodeInfo, which the controller never writes
    // (machine_controller_noderef.go:110-119).
    const silent = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) => withStatus(machine, { nodeInfo: undefined })),
    }).versions;

    expect(silent.reportedWhy).toBe("The Node has reported no kubelet version.");
  });
});

describe("the Certificates section (SPEC-0008, The details 6; P5; fact 8)", () => {
  const DAY = 86_400_000;
  // The KubeadmControlPlane of healthy with a threshold, which no fixture sets
  // (api/controlplane/kubeadm/v1beta2/kubeadm_control_plane_types.go:592-597).
  const rolledBefore = (days: number) =>
    changing("KubeadmControlPlane", KUBEADM_CONTROL_PLANE, (controlPlane) =>
      withSpec(controlPlane, { rollout: { before: { certificatesExpiryDays: days } } }),
    );
  // The Machine of healthy with certificates that expire at an instant.
  const expiring = (instant: number) =>
    changing("Machine", CONTROL_PLANE, (machine) =>
      withStatus(machine, { certificatesExpiryDate: new Date(instant).toISOString().replace(".000Z", "Z") }),
    );

  it("is on a control plane Machine alone", () => {
    expect(detailsOf(["healthy"], WORKER).certificates).toBeUndefined();
    expect(detailsOf(["healthy"], CONTROL_PLANE).certificates).toBeDefined();
  });

  it("within the threshold of its KubeadmControlPlane, takes the tone of a warning, from the set of P9", () => {
    // 20 days before the date, against the 30 of spec.rollout.before.certificatesExpiryDays of its control plane.
    const { certificates } = detailsOf([P9], certificatesSoon);

    expect(certificates).toEqual({
      expiresAt: { state: "written", text: "2026-01-21T00:00:00Z" },
      tone: "warning",
      threshold: { state: "days", days: 30 },
      why: undefined,
    });
    expect(MACHINE_DETAIL_WORDS.rolledBefore(30)).toBe("rolled 30 days before");
  });

  it("the threshold is the instant at which the control plane rolls the Machine, and not one instant before", () => {
    // util/collections/machine_filters.go:243: the reconcile time plus the days is after the expiry.
    const at30Days = detailsOf(["healthy"], CONTROL_PLANE, {
      change: both(rolledBefore(30), expiring(CAPTURE + 30 * DAY)),
    }).certificates;
    const justInside = detailsOf(["healthy"], CONTROL_PLANE, {
      change: both(rolledBefore(30), expiring(CAPTURE + 30 * DAY - 1000)),
    }).certificates;

    expect(at30Days?.tone).toBeUndefined();
    expect(justInside?.tone).toBe("warning");
  });

  it("beyond the threshold, has no tone and says the threshold", () => {
    // The date of the fixture, 2026-12-31, against the capture.
    const { certificates } = detailsOf(["healthy"], CONTROL_PLANE, { change: rolledBefore(30) });

    expect(certificates).toEqual({
      expiresAt: { state: "written", text: "2026-12-31T23:58:48Z" },
      tone: undefined,
      threshold: { state: "days", days: 30 },
      why: undefined,
    });
  });

  it("with no threshold set, has no tone before the date, and says that the control plane sets none", () => {
    const within = detailsOf(["healthy"], CONTROL_PLANE, { change: expiring(CAPTURE + 2 * DAY) }).certificates;

    expect(within).toMatchObject({
      tone: undefined,
      threshold: { state: "none" },
      why: "Its control plane sets no threshold: nothing rolls the Machine for its certificates.",
    });
  });

  it("with a control plane of another provider, has no tone before the date, and names its kind", () => {
    // A control plane Machine that a control plane of another kind controls, made up: the Kamaji sets hold no
    // control plane Machine.
    const { certificates } = detailsOf(["healthy"], CONTROL_PLANE, {
      change: both(
        expiring(CAPTURE + 2 * DAY),
        changing("Machine", CONTROL_PLANE, (machine) =>
          withMetadata(machine, {
            ownerReferences: [
              {
                apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
                kind: "ExampleControlPlane",
                name: "example",
                controller: true,
              },
            ],
          }),
        ),
      ),
    });

    expect(certificates).toMatchObject({
      tone: undefined,
      threshold: { state: "other-provider", kind: "ExampleControlPlane" },
      why: "Its control plane is a ExampleControlPlane, of another provider: the view knows no threshold for it.",
    });
  });

  it("with a KubeadmControlPlane that the view could not read, has no tone before the date, and says so", () => {
    const refused = detailsOf(["healthy"], CONTROL_PLANE, {
      change: both(rolledBefore(30), expiring(CAPTURE + 2 * DAY)),
      held: ["KubeadmControlPlane"],
    }).certificates;

    expect(refused).toMatchObject({
      tone: undefined,
      threshold: { state: "not-read", why: `Not read. ${UNREAD_WORDS["kind-not-read"]}` },
    });
    expect(refused?.why).toBe(
      `The view could not read its control plane, so it knows no threshold. Not read. ${UNREAD_WORDS["kind-not-read"]}`,
    );

    const loading = detailsOf(["healthy"], CONTROL_PLANE, {
      change: both(rolledBefore(30), expiring(CAPTURE + 2 * DAY)),
      pending: ["KubeadmControlPlane"],
    }).certificates;

    expect(loading).toMatchObject({ tone: undefined, threshold: { state: "pending" } });
  });

  it("expired, takes the tone of an error, whoever the control plane is, from the set of P9", () => {
    // 2 days past the date, with the threshold of 30 days of its control plane.
    const expired = detailsOf([P9], certificatesExpired).certificates;
    const unread = detailsOf([P9], certificatesExpired, { held: ["KubeadmControlPlane"] }).certificates;
    // Made up, as no set holds them: a control plane that sets no threshold, and the instant of the date itself.
    const noThreshold = detailsOf(["healthy"], CONTROL_PLANE, { change: expiring(CAPTURE - 2 * DAY) }).certificates;
    const now = detailsOf(["healthy"], CONTROL_PLANE, { change: expiring(CAPTURE) }).certificates;

    expect(expired).toEqual({
      expiresAt: { state: "written", text: "2025-12-30T00:00:00Z" },
      tone: "error",
      threshold: { state: "days", days: 30 },
      why: undefined,
    });
    expect(unread).toMatchObject({ tone: "error", threshold: { state: "not-read" }, why: undefined });
    expect(noThreshold).toMatchObject({ tone: "error", threshold: { state: "none" }, why: undefined });
    expect(now?.tone).toBe("error");
  });

  it("not set on a control plane Machine, reads N/A with why", () => {
    // The control plane Machine of provisioning has no Node and no date yet.
    const provisioning = detailsOf(["provisioning"], "freelens-capi-provisioning-5cqww-6fcc7").certificates;

    expect(provisioning).toMatchObject({
      expiresAt: undefined,
      tone: undefined,
      why: "Not set yet: the control plane provider writes the expiry once the Machine has a Node.",
    });

    const withNode = detailsOf(["healthy"], CONTROL_PLANE, {
      change: changing("Machine", CONTROL_PLANE, (machine) =>
        withStatus(machine, { certificatesExpiryDate: undefined }),
      ),
    }).certificates;

    expect(withNode?.why).toBe("Not set: the control plane provider of this Machine has written no expiry.");

    const invalid = detailsOf(["healthy"], CONTROL_PLANE, {
      change: changing("Machine", CONTROL_PLANE, (machine) =>
        withStatus(machine, { certificatesExpiryDate: "2026-13-41T00:00:00Z" }),
      ),
    }).certificates;

    expect(invalid).toMatchObject({
      expiresAt: { state: "unavailable" },
      tone: undefined,
      why: "The project wrote a time that is not valid.",
    });
  });
});

describe("the health checks that watch a Machine (SPEC-0013, P12)", () => {
  const STATES_SET = "health-check-states";
  const worker = (suffix: string) => `freelens-capi-${STATES_SET}-workers-${suffix}`;
  const checksOf = (states: readonly string[], name: string, setup: Setup = {}) =>
    detailsOf(states, name, setup).place.healthChecks;

  it("are those whose status.targets names it, by name, one and several, and never by their selector", () => {
    expect(checksOf(["healthy"], WORKER)).toEqual({
      state: "checks",
      namespace: HEALTHY,
      names: ["freelens-capi-healthy-md-0-m9x7h"],
    });
    expect(checksOf(["healthy"], CONTROL_PLANE)).toMatchObject({ names: [KUBEADM_CONTROL_PLANE] });
    expect(checksOf([STATES_SET], worker("c7fpx"))).toMatchObject({ names: ["at-the-bound", "external"] });
    // The labels of a selector, and the annotation by which the controller leaves the Machine out of the targets.
    expect(checksOf([STATES_SET], worker("h8wqj"))).toEqual({ state: "none", off: false });
  });

  it("are none of another namespace that names a Machine of that name", () => {
    const elsewhere = (object: KubeObject): KubeObject =>
      object.kind === "MachineHealthCheck" ? withMetadata(object, { namespace: "another" }) : object;

    expect(checksOf(["healthy"], WORKER, { change: elsewhere })).toEqual({ state: "none", off: false });
  });

  it("are none that the topology turned off, on the control plane and on the workers of the set of SPEC-0008, P9, and just none when the part does not say so (F9)", () => {
    for (const name of [certificatesSoon, outdated, nodeGone]) {
      expect(checksOf([P9], name)).toEqual({ state: "none", off: true });
    }

    const on = changing("Cluster", MACHINE_STATES.cluster, (cluster) => {
      const { topology } = cluster.spec as { topology: Record<string, object> };

      return withSpec(cluster, {
        topology: { ...topology, controlPlane: { ...topology.controlPlane, healthCheck: undefined } },
      });
    });

    // Each part by itself: the control plane says nothing, the MachineDeployment is still off.
    expect(checksOf([P9], certificatesSoon, { change: on })).toEqual({ state: "none", off: false });
    expect(checksOf([P9], nodeGone, { change: on })).toEqual({ state: "none", off: true });
  });

  it("are none, with no cause, while the Cluster was not read", () => {
    expect(checksOf([P9], nodeGone, { held: ["Cluster"] })).toEqual({ state: "none", off: false });
    expect(checksOf([P9], nodeGone, { pending: ["Cluster"] })).toEqual({ state: "none", off: false });
  });

  it("are not told while the checks load, and once they were refused, with the answer and the permission", () => {
    expect(checksOf(["healthy"], WORKER, { pending: ["MachineHealthCheck"] })).toEqual({ state: "pending" });
    expect(checksOf(["healthy"], WORKER, { held: ["MachineHealthCheck"] })).toEqual({
      state: "unread",
      why: `Not read. ${UNREAD_WORDS["kind-not-read"]}`,
      messages: ["MachineHealthCheck is forbidden"],
      permission: "get, list and watch on machinehealthchecks of cluster.x-k8s.io",
    });
  });

  it("are not told in a namespace that the view does not read, and never said to be none", () => {
    expect(checksOf(["healthy"], WORKER, { namespaces: ["another"] })).toEqual({
      state: "unread",
      why: expect.stringMatching(/^Not read\. .*namespace/),
      messages: [],
      permission: undefined,
    });
  });
});

// The row Drain rules of the section Place. Of the rules of the set, by their fixture: 10-logging-first and 40-drain-rest
// name no Machine, so they apply to all, 20-skip-monitoring the Machines of one label, and 30-wait-jobs the Clusters of
// two stages, that of the set among them.
describe("the drain rules that apply to a Machine (SPEC-0013, F12, P12)", () => {
  const STATES_SET = "health-check-states";
  const NAMESPACE = `freelens-capi-${STATES_SET}`;
  const LABELLED = `${NAMESPACE}-workers-bk4zt`;
  const ALONE = `${NAMESPACE}-alone`;
  const EVERY = ["10-logging-first", "20-skip-monitoring", "30-wait-jobs", "40-drain-rest"];
  const rulesOf = (name: string, setup: Setup = {}, states: readonly string[] = [STATES_SET]) =>
    detailsOf(states, name, setup).place.drainRules;
  // The rules of the set that are these alone.
  const only =
    (...names: readonly string[]) =>
    (object: KubeObject) =>
      object.kind === "MachineDrainRule" && !names.includes(object.metadata.name);
  const broken = { machines: [{ selector: { matchExpressions: [{ key: "a", operator: "Near" }] } }] };
  const excluded = (value: string) =>
    changing("Machine", LABELLED, (machine) =>
      withMetadata(machine, { annotations: { "machine.cluster.x-k8s.io/exclude-node-draining": value } }),
    );

  it("are those whose selectors match the labels of the Machine and of its Cluster, three and more, one, by name whatever their order", () => {
    expect(rulesOf(LABELLED)).toEqual({ state: "rules", namespace: NAMESPACE, names: EVERY });
    expect(rulesOf(ALONE)).toEqual({
      state: "rules",
      namespace: NAMESPACE,
      names: EVERY.filter((name) => name !== "20-skip-monitoring"),
    });
    expect(rulesOf(LABELLED, { without: only("20-skip-monitoring") })).toMatchObject({ names: ["20-skip-monitoring"] });
    // The last by name is the first of the store, and a capital letter comes before a small one.
    expect(
      rulesOf(LABELLED, {
        without: only("10-logging-first", "40-drain-rest"),
        change: both(
          changing("MachineDrainRule", "10-logging-first", (rule) => withMetadata(rule, { name: "a-rule" })),
          changing("MachineDrainRule", "40-drain-rest", (rule) => withMetadata(rule, { name: "B-rule" })),
        ),
      }),
    ).toMatchObject({ names: ["B-rule", "a-rule"] });
  });

  it("are none where no rule applies, and none of another namespace", () => {
    expect(rulesOf(WORKER, {}, ["healthy"])).toEqual({ state: "none" });
    expect(rulesOf(ALONE, { without: only("20-skip-monitoring") })).toEqual({ state: "none" });
    expect(
      rulesOf(LABELLED, {
        change: (object) =>
          object.kind === "MachineDrainRule" ? withMetadata(object, { namespace: "another" }) : object,
      }),
    ).toEqual({ state: "none" });
  });

  it("are not asked for a Machine that an annotation takes out of its drain, whatever its value, and whatever the rules and their read say", () => {
    const notDrained = {
      state: "not-drained",
      annotation: "machine.cluster.x-k8s.io/exclude-node-draining",
    };

    for (const value of ["", "true", "false"])
      expect(rulesOf(LABELLED, { change: excluded(value) })).toEqual(notDrained);
    expect(rulesOf(LABELLED, { change: excluded(""), held: ["MachineDrainRule"] })).toEqual(notDrained);
    expect(rulesOf(LABELLED, { change: excluded(""), pending: ["MachineDrainRule"] })).toEqual(notDrained);
    expect(
      rulesOf(LABELLED, {
        change: both(
          excluded(""),
          changing("MachineDrainRule", "40-drain-rest", (rule) => withSpec(rule, broken)),
        ),
      }),
    ).toEqual(notDrained);
  });

  it("say that the drain fails, with each rule of the namespace whose selector is not valid, by name, beside those that apply (F12)", () => {
    const breaking = (...names: readonly string[]) =>
      both(...names.map((name) => changing("MachineDrainRule", name, (rule) => withSpec(rule, broken))));

    expect(rulesOf(ALONE, { change: breaking("20-skip-monitoring") })).toEqual({
      state: "fails",
      namespace: NAMESPACE,
      notValid: ["20-skip-monitoring"],
      applied: { state: "rules", namespace: NAMESPACE, names: ["10-logging-first", "30-wait-jobs", "40-drain-rest"] },
    });
    expect(rulesOf(ALONE, { change: breaking(...EVERY) })).toEqual({
      state: "fails",
      namespace: NAMESPACE,
      notValid: EVERY,
      applied: { state: "none" },
    });
    // The drain of a Machine of another namespace does not list the rule.
    expect(rulesOf(WORKER, { change: breaking("20-skip-monitoring") }, ["healthy", STATES_SET])).toEqual({
      state: "none",
    });
  });

  it("are not told while the rules load, once they were refused, with the answer and the permission, and in a namespace that the view does not read", () => {
    expect(rulesOf(LABELLED, { pending: ["MachineDrainRule"] })).toEqual({ state: "pending" });
    expect(rulesOf(LABELLED, { held: ["MachineDrainRule"] })).toEqual({
      state: "unread",
      why: `Not read. ${UNREAD_WORDS["kind-not-read"]}`,
      messages: ["MachineDrainRule is forbidden"],
      permission: "get, list and watch on machinedrainrules of cluster.x-k8s.io",
    });
    expect(rulesOf(LABELLED, { namespaces: ["another"] })).toEqual({
      state: "unread",
      why: expect.stringMatching(/^Not read\. .*namespace/),
      messages: [],
      permission: undefined,
    });
  });

  it("are not told while the Cluster of the Machine is not read, when a rule that selects the Machine asks its labels, and are told by the rules that ask none", () => {
    const refused = {
      state: "unread",
      why: expect.stringMatching(/^Not read\. The Clusters of this namespace could not be read/),
      messages: ["Cluster is forbidden"],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    };
    const asking = only("20-skip-monitoring", "40-drain-rest");
    // 30-wait-jobs, whose entries name the Machines of another label too.
    const ofAnother = changing("MachineDrainRule", "30-wait-jobs", (rule) =>
      withSpec(rule, {
        machines: [
          {
            selector: { matchLabels: { "health-check": "none-of-them" } },
            clusterSelector: { matchLabels: { stage: "production" } },
          },
        ],
      }),
    );

    expect(rulesOf(LABELLED, { held: ["Cluster"] })).toEqual(refused);
    expect(rulesOf(LABELLED, { pending: ["Cluster"] })).toEqual({ state: "pending" });
    for (const setup of [{ held: ["Cluster"] }, { pending: ["Cluster"] }]) {
      expect(rulesOf(LABELLED, { ...setup, without: asking })).toEqual({
        state: "rules",
        namespace: NAMESPACE,
        names: ["20-skip-monitoring", "40-drain-rest"],
      });
      expect(rulesOf(LABELLED, { ...setup, change: ofAnother })).toMatchObject({
        names: EVERY.filter((name) => name !== "30-wait-jobs"),
      });
    }
    // One that is not valid fails the drain all the same, whatever the labels of the Cluster.
    expect(
      rulesOf(LABELLED, {
        held: ["Cluster"],
        change: changing("MachineDrainRule", "40-drain-rest", (rule) => withSpec(rule, broken)),
      }),
    ).toEqual({ state: "fails", namespace: NAMESPACE, notValid: ["40-drain-rest"], applied: refused });
    // Such a rule applies to no Machine, so the others are told although it selects this one.
    expect(
      rulesOf(LABELLED, {
        held: ["Cluster"],
        without: asking,
        change: changing("MachineDrainRule", "20-skip-monitoring", (rule) =>
          withSpec(rule, { machines: [{ selector: {} }], pods: broken.machines }),
        ),
      }),
    ).toMatchObject({
      state: "fails",
      notValid: ["20-skip-monitoring"],
      applied: { state: "rules", names: ["40-drain-rest"] },
    });
  });

  it("are told of a Machine whose Cluster is not there, by the rules that ask no label of it", () => {
    expect(rulesOf(LABELLED, { without: (object) => object.kind === "Cluster" })).toMatchObject({
      state: "rules",
      names: EVERY.filter((name) => name !== "30-wait-jobs"),
    });
  });
});

// The owner that the view read, of a Machine of a set, and one of a provider that no set holds.
function foundOwner(owner: OwnerRead): Extract<OwnerRead, { state: "found" }> {
  if (owner.state !== "found") throw new Error(`The owner is ${owner.state}`);
  return owner;
}

const PROVIDER_OWNER: OwnerRead = {
  state: "found",
  group: "controlplane.dev.example",
  kind: "ExampleControlPlane",
  name: "a-control-plane",
  node: "controlplane.dev.example/ExampleControlPlane/a-control-plane",
};

describe("the control plane that owns a Machine (SPEC-0011, P11)", () => {
  it("is an owner of any provider, and never a MachineSet, a MachinePool or the Cluster of a stand-alone Machine", () => {
    const ownerOf = (state: string, name: string) => foundOwner(detailsOf([state], name).place.owner);
    const standAlone = foundOwner({
      state: "found",
      group: CORE,
      kind: "Cluster",
      name: HEALTHY,
      node: addressOf(CORE, "Cluster", HEALTHY),
    });

    expect(isControlPlaneOwner(ownerOf("healthy", CONTROL_PLANE))).toBe(true);
    expect(isControlPlaneOwner(foundOwner(PROVIDER_OWNER))).toBe(true);
    expect(isControlPlaneOwner(ownerOf("healthy", WORKER))).toBe(false);
    expect(isControlPlaneOwner(ownerOf("machine-pools", "worker-bpnyd0"))).toBe(false);
    expect(isControlPlaneOwner(standAlone)).toBe(false);
  });

  it("is what its name in a message of the Machine opens, under its kind alone and in the plural, and every other name is text (SPEC-0004, P18)", () => {
    const { owner } = detailsOf(["healthy"], CONTROL_PLANE).place;
    const targetOf = (kind: string, name: string, of = owner) => machineSubjectTarget(of, HEALTHY, kind, name);

    for (const kind of ["KubeadmControlPlane", "KubeadmControlPlanes"]) {
      expect(targetOf(kind, KUBEADM_CONTROL_PLANE), kind).toEqual({
        form: "control-plane",
        group: "controlplane.cluster.x-k8s.io",
        kind: "KubeadmControlPlane",
        namespace: HEALTHY,
        name: KUBEADM_CONTROL_PLANE,
      });
      expect(targetOf(kind, "another"), kind).toEqual({ form: "text" });
    }
    expect(targetOf("ExampleControlPlane", "a-control-plane", PROVIDER_OWNER)).toEqual({
      form: "control-plane",
      group: "controlplane.dev.example",
      kind: "ExampleControlPlane",
      namespace: HEALTHY,
      name: "a-control-plane",
    });
    // The name of the control plane under another kind.
    expect(targetOf("KubeadmControlPlaneTemplate", KUBEADM_CONTROL_PLANE)).toEqual({ form: "text" });
    expect(targetOf("Machine", KUBEADM_CONTROL_PLANE)).toEqual({ form: "text" });
  });

  it("is text in a message while the view did not read it, and so are the MachineSet and the MachinePool that own another Machine under its kind and its name", () => {
    const heldBack = detailsOf(["healthy"], CONTROL_PLANE, { held: ["KubeadmControlPlane"] }).place.owner;
    const loading = detailsOf(["healthy"], CONTROL_PLANE, { pending: ["KubeadmControlPlane"] }).place.owner;
    const machineSet = detailsOf(["healthy"], WORKER).place.owner;
    const pool = detailsOf(["machine-pools"], "worker-bpnyd0").place.owner;

    expect([heldBack.state, loading.state, machineSet.state, pool.state]).toEqual([
      "unread",
      "pending",
      "found",
      "found",
    ]);
    for (const owner of [heldBack, loading, machineSet, pool, { state: "none" } as const]) {
      expect(machineSubjectTarget(owner, HEALTHY, "KubeadmControlPlane", KUBEADM_CONTROL_PLANE)).toEqual({
        form: "text",
      });
    }
  });
});

describe("the MachineSet that owns a Machine (SPEC-0009, P11)", () => {
  const NAMESPACE_OF_POOLS = "freelens-capi-machine-pools";
  const TEXT = { form: "text" };
  const ofWorker = (options?: Parameters<typeof detailsOf>[2]) => detailsOf(["healthy"], WORKER, options).place.owner;

  it("is an owner of that kind of the core group alone", () => {
    const owner = foundOwner(ofWorker());

    expect(isMachineSetOwner(owner)).toBe(true);
    expect(isMachineSetOwner({ ...owner, group: "another.example" })).toBe(false);
    for (const [state, name] of [
      ["healthy", CONTROL_PLANE],
      ["machine-pools", "worker-bpnyd0"],
    ]) {
      expect(isMachineSetOwner(foundOwner(detailsOf([state], name).place.owner)), name).toBe(false);
    }
  });

  it("has its details opened from its name in a message of the Machine, under its kind alone and in the plural, and every other name is text (SPEC-0004, P18)", () => {
    const targetOf = (kind: string, name: string) => machineSubjectTarget(ofWorker(), HEALTHY, kind, name);

    for (const kind of ["MachineSet", "MachineSets"]) {
      expect(targetOf(kind, MACHINE_SET), kind).toEqual({
        form: "machine-set",
        namespace: HEALTHY,
        name: MACHINE_SET,
      });
      expect(targetOf(kind, "another"), kind).toEqual(TEXT);
    }
    // The name of the MachineSet under another kind.
    for (const kind of ["MachineDeployment", "Machine", "KubeadmControlPlane"]) {
      expect(targetOf(kind, MACHINE_SET), kind).toEqual(TEXT);
    }
  });

  it("is text in a message while the view did not read the MachineSets", () => {
    for (const [state, options] of [
      ["unread", { held: ["MachineSet"] }],
      ["pending", { pending: ["MachineSet"] }],
    ] as const) {
      const owner = ofWorker(options as unknown as Parameters<typeof detailsOf>[2]);

      expect(owner.state).toBe(state);
      expect(machineSubjectTarget(owner, HEALTHY, "MachineSet", MACHINE_SET), state).toEqual(TEXT);
    }
  });

  it("is the one owner of the core group that a message opens: a MachinePool that owns the Machine stays text (SPEC-0010, P14)", () => {
    const { owner } = detailsOf(["machine-pools"], "worker-bpnyd0").place;

    expect(machineSubjectTarget(owner, NAMESPACE_OF_POOLS, "MachinePool", foundOwner(owner).name)).toEqual(TEXT);
  });
});

// The deleting worker of scaling-down, which waits for its pre-drain hook, in a Cluster that is not deleting, with a
// KubeadmControlPlane and one control plane Machine that is not deleting.
const SCALING_DOWN_CONTROL_PLANE = "freelens-capi-scaling-down-z8tnq";
const SCALING_DOWN_CONTROL_PLANE_MACHINE = "freelens-capi-scaling-down-z8tnq-pk8s5";
const LEAVING = "freelens-capi-scaling-down-md-0-97cl7-8p6v4-lt8mz";

interface Deletion {
  // How long ago the deletion started, in seconds; ten minutes by default.
  readonly since?: number;
  // The reason of `Deleting`; null for a Machine that reports no such condition.
  readonly reason: string | null;
  readonly message?: string;
  // The start times of `status.deletion`, each as seconds from the capture; none for a status with no such block.
  readonly starts?: Readonly<Record<string, number>>;
  readonly limits?: Readonly<Record<string, number>>;
  readonly annotations?: Readonly<Record<string, string>>;
}

// The deleting worker of scaling-down with a made-up deletion, the capture being its `now`.
function deletingWith(shape: Deletion): (object: KubeObject) => KubeObject {
  return changing("Machine", LEAVING, (machine) => {
    const timed = withMetadata(machine, {
      deletionTimestamp: at(-(shape.since ?? 600)),
      annotations: shape.annotations ?? {},
    });
    const limited = withSpec(timed, { deletion: shape.limits ?? { nodeDeletionTimeoutSeconds: 10 } });
    const started = withStatus(limited, {
      deletion:
        shape.starts === undefined
          ? undefined
          : Object.fromEntries(Object.entries(shape.starts).map(([field, seconds]) => [field, at(seconds)])),
    });

    return shape.reason === null
      ? withoutCondition(started, "Deleting")
      : withCondition(started, "Deleting", { status: "True", reason: shape.reason, message: shape.message ?? "" });
  });
}

function stagesOf(details: MachineDetails): Readonly<Record<StageId, StageView>> {
  const stages = details.deletion?.stages ?? [];

  return Object.fromEntries(stages.map((stage) => [stage.id, stage])) as Record<StageId, StageView>;
}

function statesOf(details: MachineDetails): string[] {
  return (details.deletion?.stages ?? []).map((stage) => `${stage.id}: ${stage.state}`);
}

function leaving(shape: Deletion, setup: Setup = {}): MachineDetails {
  const change = setup.change === undefined ? deletingWith(shape) : both(deletingWith(shape), setup.change);

  return detailsOf(["scaling-down"], LEAVING, { ...setup, change });
}

const CLUSTER_DELETING = "Its Cluster is deleting, so the controller leaves the Node as it is.";
const NO_NODE = "The Machine has no Node, so there is none to drain or to delete.";
const PAST_LIMIT = "Past its limit: the controller moves on.";

describe("the Deletion section, from the fixtures (SPEC-0008, The details 7; P6; fact 9)", () => {
  it("is left out while the Machine is not deleting", () => {
    expect(detailsOf(["healthy"], WORKER).deletion).toBeUndefined();
  });

  it("deleting: the Node stages skipped with their Cluster deleting, the pre-terminate wait in progress", () => {
    const details = detailsOf(["deleting"], "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw");
    const stages = stagesOf(details);

    expect(details.deletion?.startedAt).toEqual({ state: "written", text: "2025-12-31T23:59:50Z" });
    expect(statesOf(details)).toEqual([
      "pre-drain: skipped",
      "drain: skipped",
      "volumes: skipped",
      "pre-terminate: in-progress",
      "infrastructure: not-yet",
      "bootstrap: not-yet",
      "node: skipped",
    ]);
    expect(["pre-drain", "drain", "volumes", "node"].map((id) => stages[id as StageId].why)).toEqual([
      CLUSTER_DELETING,
      CLUSTER_DELETING,
      CLUSTER_DELETING,
      CLUSTER_DELETING,
    ]);
    expect(stages["pre-terminate"]).toMatchObject({
      label: "Pre-terminate hooks",
      reason: "WaitingForPreTerminateHook",
      startedAt: { state: "written", text: "2025-12-31T23:59:50Z" },
      limit: undefined,
      why: undefined,
    });
    expect(texts(stages["pre-terminate"].lines)).toEqual([
      "Waiting for pre-terminate hooks to succeed (hooks: pre-terminate.delete.hook.machine.cluster.x-k8s.io/test-environment)",
    ]);
    // The lines and the reason go to the stage of the reason alone.
    expect(details.deletion?.stages.filter((stage) => stage.reason !== undefined || stage.lines.length > 0)).toEqual([
      stages["pre-terminate"],
    ]);
    expect(details.deletion?.other).toBeUndefined();
  });

  it("deleting, with its Cluster not read: no cause told, the Node not yet with its limit from the deletion", () => {
    const details = detailsOf(["deleting"], "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw", { held: ["Cluster"] });
    const stages = stagesOf(details);
    const cannotTell =
      "The view did not read the Cluster of the Machine, so it cannot tell whether the controller may delete the Node.";

    expect(statesOf(details)).toEqual([
      "pre-drain: did-not-run",
      "drain: skipped",
      "volumes: skipped",
      "pre-terminate: in-progress",
      "infrastructure: not-yet",
      "bootstrap: not-yet",
      "node: not-yet",
    ]);
    expect(stages["pre-drain"].why).toBe(cannotTell);
    expect(stages.drain.why).toBe(
      "The wait for the pre-terminate hooks has started, after which the controller does not go back to it.",
    );
    expect(stages.node).toMatchObject({
      limit: { seconds: 10 },
      limitFrom: "deletionTimestamp",
      startedAt: undefined,
      why: cannotTell,
    });
  });

  it("scaling-down: the pre-drain wait in progress since its start, the rest not yet, with their limits", () => {
    const details = detailsOf(["scaling-down"], LEAVING);
    const stages = stagesOf(details);

    expect(statesOf(details)).toEqual([
      "pre-drain: in-progress",
      "drain: not-yet",
      "volumes: not-yet",
      "pre-terminate: not-yet",
      "infrastructure: not-yet",
      "bootstrap: not-yet",
      "node: not-yet",
    ]);
    expect(stages["pre-drain"]).toMatchObject({
      reason: "WaitingForPreDrainHook",
      startedAt: { state: "written", text: "2025-12-31T23:59:54Z" },
      endedAt: undefined,
    });
    expect(details.deletion?.stages.map((stage) => stage.limit)).toEqual([
      undefined,
      "none",
      "none",
      undefined,
      undefined,
      undefined,
      { seconds: 10 },
    ]);
    expect(details.deletion?.stages.map((stage) => stage.limitFrom)).toEqual([
      undefined,
      "stage",
      "stage",
      undefined,
      undefined,
      undefined,
      "deletionTimestamp",
    ]);
    expect(details.deletion?.stages.every((stage) => stage.why === undefined)).toBe(true);
  });

  it("remediation: the deletion block of its deleting worker", () => {
    const details = detailsOf(["remediation"], "freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq");

    expect(details.deletion?.startedAt).toEqual({ state: "written", text: "2025-12-31T23:59:55Z" });
    expect(statesOf(details).slice(0, 2)).toEqual(["pre-drain: in-progress", "drain: not-yet"]);
    expect(stagesOf(details)["pre-drain"].startedAt).toEqual({ state: "written", text: "2025-12-31T23:59:56Z" });
  });
});

describe("the Deletion section, from made-up statuses (SPEC-0008, P6; fact 9)", () => {
  it("a drain in progress carries its start, no limit, and the Pods of the condition line by line, from the set of P9", () => {
    // machine_controller.go:543-544 and drain/drain.go:474-528: the message of a drain that is not completed, as the
    // set holds it.
    const details = detailsOf([P9], draining);
    const stages = stagesOf(details);

    expect(details.deletion?.startedAt).toEqual({ state: "written", text: "2025-12-31T23:59:48Z" });
    expect(statesOf(details)).toEqual([
      "pre-drain: did-not-run",
      "drain: in-progress",
      "volumes: not-yet",
      "pre-terminate: not-yet",
      "infrastructure: not-yet",
      "bootstrap: not-yet",
      "node: not-yet",
    ]);
    expect(stages.drain).toMatchObject({
      reason: "DrainingNode",
      startedAt: { state: "written", text: "2025-12-31T23:59:48Z" },
      endedAt: undefined,
      limit: "none",
      limitFrom: "stage",
      why: undefined,
    });
    expect(texts(stages.drain.lines)).toEqual([
      "Drain not completed yet (started at 2025-12-31T23:59:48Z):",
      "Pod default/web-5b7c9d6f48-q2m7x: deletionTimestamp set, but still not removed from the Node",
      "Pod default/store-0: cannot evict pod as it would violate the pod's disruption budget. The disruption budget store needs 1 healthy pods and has 1 currently",
    ]);
    // The lines and the reason go to the stage of the reason alone.
    expect(details.deletion?.stages.filter((stage) => stage.reason !== undefined || stage.lines.length > 0)).toEqual([
      stages.drain,
    ]);
    // The hooks of a Machine that registers none did not run, with no cause to tell; the stages after the drain have
    // not started.
    expect(stages["pre-drain"]).toMatchObject({ startedAt: undefined, why: undefined });
    expect(
      ["volumes", "pre-terminate", "infrastructure", "bootstrap", "node"].map((id) => stages[id as StageId].why),
    ).toEqual([undefined, undefined, undefined, undefined, undefined]);
    expect(details.deletion?.other).toBeUndefined();
  });

  it("a stage with a start time is done once a later stage started, and ends where the next starts", () => {
    const details = leaving({
      reason: "WaitingForVolumeDetach",
      message: `Waiting for Node volumes to be detached (started at ${at(-100)})`,
      starts: {
        waitForPreDrainHookStartTime: -500,
        nodeDrainStartTime: -400,
        waitForNodeVolumeDetachStartTime: -100,
      },
      limits: { nodeDrainTimeoutSeconds: 600, nodeVolumeDetachTimeoutSeconds: 300, nodeDeletionTimeoutSeconds: 0 },
    });
    const stages = stagesOf(details);

    expect(statesOf(details).slice(0, 4)).toEqual([
      "pre-drain: done",
      "drain: done",
      "volumes: in-progress",
      "pre-terminate: not-yet",
    ]);
    expect(stages["pre-drain"]).toMatchObject({
      startedAt: { state: "written", text: at(-500) },
      endedAt: { state: "written", text: at(-400) },
    });
    expect(stages.drain).toMatchObject({
      startedAt: { state: "written", text: at(-400) },
      endedAt: { state: "written", text: at(-100) },
      limit: { seconds: 600 },
    });
    // The limits from spec.deletion: seconds, and 0 for no limit of the deletion of the Node.
    expect(stages.volumes.limit).toEqual({ seconds: 300 });
    expect(stages.node.limit).toBe("none");
  });

  it("a stage past its limit reads skipped by its limit, never in progress", () => {
    // machine_controller.go:730-746: the drain is no longer allowed once its seconds have elapsed since its start.
    const shape = (start: number): Deletion => ({
      reason: "DrainingNode",
      starts: { nodeDrainStartTime: start },
      limits: { nodeDrainTimeoutSeconds: 600 },
    });

    expect(stagesOf(leaving(shape(-599))).drain).toMatchObject({ state: "in-progress", why: undefined });
    expect(stagesOf(leaving(shape(-600))).drain).toMatchObject({ state: "skipped", why: PAST_LIMIT });
    expect(stagesOf(leaving(shape(-700))).drain).toMatchObject({
      state: "skipped",
      why: PAST_LIMIT,
      reason: "DrainingNode",
    });
    // With no limit set, the same drain stays in progress.
    expect(stagesOf(leaving({ reason: "DrainingNode", starts: { nodeDrainStartTime: -700 } })).drain.state).toBe(
      "in-progress",
    );
  });

  it("a stage behind that lasted to its limit reads skipped by its limit, and done when it ended before", () => {
    const shape = (volumesStart: number): Deletion => ({
      reason: "WaitingForVolumeDetach",
      starts: { nodeDrainStartTime: -900, waitForNodeVolumeDetachStartTime: volumesStart },
      limits: { nodeDrainTimeoutSeconds: 600 },
    });

    expect(stagesOf(leaving(shape(-300))).drain).toMatchObject({
      state: "skipped",
      why: PAST_LIMIT,
      endedAt: { state: "written", text: at(-300) },
    });
    expect(stagesOf(leaving(shape(-301))).drain).toMatchObject({ state: "done", why: undefined });
  });

  it("the stages that the project gives no start time: in progress with no start, done once the reason passed them", () => {
    // machine_controller.go:626-651: the reasons of the infrastructure and of the bootstrap stages.
    const infrastructure = leaving({
      reason: "WaitingForInfrastructureDeletion",
      message: "Waiting for DevMachine to be deleted",
      starts: { nodeDrainStartTime: -500, waitForNodeVolumeDetachStartTime: -450 },
    });

    expect(statesOf(infrastructure)).toEqual([
      "pre-drain: did-not-run",
      "drain: done",
      "volumes: done",
      "pre-terminate: did-not-run",
      "infrastructure: in-progress",
      "bootstrap: not-yet",
      "node: not-yet",
    ]);
    expect(stagesOf(infrastructure).infrastructure).toMatchObject({
      reason: "WaitingForInfrastructureDeletion",
      startedAt: undefined,
      limit: undefined,
      limitFrom: undefined,
    });
    // The volumes ended at a time that no field holds: the next stage with a start time did not run.
    expect(stagesOf(infrastructure).volumes.endedAt).toBeUndefined();
    expect(stagesOf(infrastructure).drain.endedAt).toEqual({ state: "written", text: at(-450) });

    const bootstrap = leaving({
      reason: "WaitingForBootstrapDeletion",
      message: "Waiting for KubeadmConfig to be deleted",
    });

    expect(statesOf(bootstrap).slice(3)).toEqual([
      "pre-terminate: did-not-run",
      "infrastructure: done",
      "bootstrap: in-progress",
      "node: not-yet",
    ]);
  });

  it("the bootstrap stage did not run for a Machine that names no bootstrap object", () => {
    const details = leaving(
      { reason: "DeletingNode", limits: { nodeDeletionTimeoutSeconds: 0 } },
      {
        change: changing("Machine", LEAVING, (machine) =>
          withSpec(machine, { bootstrap: { dataSecretName: "user-data" } }),
        ),
      },
    );

    expect(stagesOf(details).bootstrap).toMatchObject({
      state: "did-not-run",
      why: "The Machine names no bootstrap object.",
    });
    expect(stagesOf(details).infrastructure.state).toBe("done");
  });

  it("the Node stage counts its limit from the start of the deletion at v1.14.4", () => {
    // machine_controller.go:660-677: DeletingNode while the seconds since the deletionTimestamp have not elapsed.
    const shape = (seconds: number): Deletion => ({
      since: 600,
      reason: "DeletingNode",
      message: "Error deleting Node, please check controller logs for errors",
      limits: { nodeDeletionTimeoutSeconds: seconds },
    });
    const within = stagesOf(leaving(shape(3600))).node;

    expect(within).toMatchObject({
      state: "in-progress",
      reason: "DeletingNode",
      startedAt: undefined,
      limit: { seconds: 3600 },
      limitFrom: "deletionTimestamp",
    });
    expect(stagesOf(leaving(shape(600))).node).toMatchObject({ state: "skipped", why: PAST_LIMIT });
    expect(stagesOf(leaving(shape(0))).node).toMatchObject({ state: "in-progress", limit: "none" });
    // Unset, no limit: the controller keeps retrying for a field that is not set as for 0 (machine_controller.go:672),
    // and the view adds none. An object that the webhook admitted holds a limit, the 10 seconds that it writes where
    // none is set (core/webhooks/admission/machine.go:74-78), as every Machine of the fixtures does.
    expect(
      stagesOf(leaving({ reason: "WaitingForInfrastructureDeletion", limits: { nodeDrainTimeoutSeconds: 60 } })).node
        .limit,
    ).toBe("none");
  });

  it("the Node stage counts its limit from its own start time when the status has one, as v1.15 writes it", () => {
    // cluster-api-v1.15.1:core/reconcilers/machine/machine_controller.go:662-664, 779-793.
    const shape = (start: number): Deletion => ({
      since: 600,
      reason: "DeletingNode",
      starts: { nodeDeletionStartTime: start },
      limits: { nodeDeletionTimeoutSeconds: 10 },
    });

    expect(stagesOf(leaving(shape(-5))).node).toMatchObject({
      state: "in-progress",
      startedAt: { state: "written", text: at(-5) },
      limit: { seconds: 10 },
      limitFrom: "stage",
    });
    expect(stagesOf(leaving(shape(-30))).node).toMatchObject({ state: "skipped", why: PAST_LIMIT });
  });

  it("the note on the limit of the Node stage says what each release counts it from", () => {
    expect(MACHINE_DETAIL_WORDS.nodeLimitNote).toBe(
      "Cluster API v1.14 counts it from the start of the deletion, v1.15 from the start of this stage",
    );
  });

  it("with no Node, the Node stages are skipped together, whatever the view read of the Cluster", () => {
    const shape: Deletion = { reason: "WaitingForInfrastructureDeletion" };
    const noNode = { change: changing("Machine", LEAVING, (machine) => withStatus(machine, { nodeRef: undefined })) };
    const expected = [
      "pre-drain: skipped",
      "drain: skipped",
      "volumes: skipped",
      "pre-terminate: did-not-run",
      "infrastructure: in-progress",
      "bootstrap: not-yet",
      "node: skipped",
    ];
    const details = leaving(shape, noNode);

    expect(statesOf(details)).toEqual(expected);
    expect(stagesOf(details).drain.why).toBe(NO_NODE);
    expect(stagesOf(details).node.why).toBe(NO_NODE);
    expect(statesOf(leaving(shape, { ...noNode, pending: ["Cluster"] }))).toEqual(expected);
  });

  it("with the control plane of its Cluster deleting, the Node stages are skipped together", () => {
    const details = leaving(
      { reason: "WaitingForPreTerminateHook", starts: { waitForPreTerminateHookStartTime: -10 } },
      {
        change: changing("KubeadmControlPlane", SCALING_DOWN_CONTROL_PLANE, (controlPlane) =>
          withMetadata(controlPlane, { deletionTimestamp: at(-20) }),
        ),
      },
    );
    const why = "The control plane of its Cluster is deleting, so the controller leaves the Node as it is.";

    expect(["pre-drain", "drain", "volumes", "node"].map((id) => stagesOf(details)[id as StageId])).toMatchObject([
      { state: "skipped", why },
      { state: "skipped", why },
      { state: "skipped", why },
      { state: "skipped", why },
    ]);
  });

  it("with no active control plane Machine left, the Node stages are skipped, unless the control plane is externally managed", () => {
    // util/collections/machine_filters.go:137-142: a Machine with a deletionTimestamp is not active.
    const noneLeft = changing("Machine", SCALING_DOWN_CONTROL_PLANE_MACHINE, (machine) =>
      withMetadata(machine, { deletionTimestamp: at(-30) }),
    );
    // util/util.go:104-110: `status.externalManagedControlPlane` of the contract, which the Kamaji sets hold on a
    // KamajiControlPlane, made up here on the control plane of the set.
    const external = changing("KubeadmControlPlane", SCALING_DOWN_CONTROL_PLANE, (controlPlane) =>
      withStatus(controlPlane, { externalManagedControlPlane: true }),
    );
    const shape: Deletion = { reason: "WaitingForPreTerminateHook", starts: { waitForPreTerminateHookStartTime: -10 } };
    const skipped = leaving(shape, { change: noneLeft });

    expect(stagesOf(skipped)["pre-drain"]).toMatchObject({
      state: "skipped",
      why: "No control plane Machine of its Cluster is left that is not deleting, so the controller leaves the Node as it is.",
    });
    expect(stagesOf(skipped).node.state).toBe("skipped");

    const lifted = leaving(shape, { change: both(noneLeft, external) });

    expect(stagesOf(lifted)["pre-drain"]).toMatchObject({ state: "did-not-run", why: undefined });
    expect(stagesOf(lifted).node).toMatchObject({ state: "not-yet", why: undefined });
  });

  it("a worker of a Cluster whose control plane is externally managed, as a Kamaji set holds it, keeps its Node stages", () => {
    // The KamajiControlPlane of kamaji-healthy reports `status.externalManagedControlPlane`, and its Cluster has no
    // control plane Machine; the deletion of its worker is made up.
    const worker = "freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss";
    const deleting = changing("Machine", worker, (machine) =>
      withCondition(withMetadata(machine, { deletionTimestamp: at(-60) }), "Deleting", {
        status: "True",
        reason: "WaitingForInfrastructureDeletion",
        message: "Waiting for DevMachine to be deleted",
      }),
    );
    const external = detailsOf(["kamaji-healthy"], worker, { change: deleting });

    expect(statesOf(external)).toEqual([
      "pre-drain: did-not-run",
      "drain: did-not-run",
      "volumes: did-not-run",
      "pre-terminate: did-not-run",
      "infrastructure: in-progress",
      "bootstrap: not-yet",
      "node: not-yet",
    ]);
    expect(stagesOf(external).node.why).toBeUndefined();

    const managed = detailsOf(["kamaji-healthy"], worker, {
      change: both(
        deleting,
        changing("KamajiControlPlane", "freelens-capi-kamaji-healthy", (controlPlane) =>
          withStatus(controlPlane, { externalManagedControlPlane: undefined }),
        ),
      ),
    });

    expect(stagesOf(managed).node).toMatchObject({
      state: "skipped",
      why: "No control plane Machine of its Cluster is left that is not deleting, so the controller leaves the Node as it is.",
    });
  });

  it("the pre-terminate wait is done once the deletion reached the infrastructure, with no end that a field holds", () => {
    const details = leaving({
      reason: "WaitingForInfrastructureDeletion",
      starts: { waitForPreTerminateHookStartTime: -40 },
    });

    expect(stagesOf(details)["pre-terminate"]).toMatchObject({
      state: "done",
      startedAt: { state: "written", text: at(-40) },
      endedAt: undefined,
      why: undefined,
    });
  });

  it("with the control plane not read, says that it cannot tell, and skips nothing by a cause", () => {
    const details = leaving({ reason: "WaitingForInfrastructureDeletion" }, { held: ["KubeadmControlPlane"] });
    const why =
      "The view did not read the control plane of its Cluster, so it cannot tell whether the controller may delete the Node.";

    expect(statesOf(details)).toEqual([
      "pre-drain: did-not-run",
      "drain: did-not-run",
      "volumes: did-not-run",
      "pre-terminate: did-not-run",
      "infrastructure: in-progress",
      "bootstrap: not-yet",
      "node: not-yet",
    ]);
    expect(["pre-drain", "drain", "volumes", "node"].map((id) => stagesOf(details)[id as StageId].why)).toEqual([
      why,
      why,
      why,
      why,
    ]);
    expect(stagesOf(details)["pre-terminate"].why).toBeUndefined();
  });

  it("the annotations that exclude the drain and the wait for the volumes skip each", () => {
    // api/core/v1beta2/machine_types.go:34, 37; machine_controller.go:689-691, 711-713.
    const details = leaving({
      reason: "WaitingForInfrastructureDeletion",
      annotations: {
        "machine.cluster.x-k8s.io/exclude-node-draining": "",
        "machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach": "",
      },
    });

    expect(stagesOf(details).drain).toMatchObject({
      state: "skipped",
      why: "The annotation machine.cluster.x-k8s.io/exclude-node-draining excludes it.",
    });
    expect(stagesOf(details).volumes).toMatchObject({
      state: "skipped",
      why: "The annotation machine.cluster.x-k8s.io/exclude-wait-for-node-volume-detach excludes it.",
    });
    expect(stagesOf(details)["pre-drain"].state).toBe("did-not-run");

    const drainAlone = leaving({
      reason: "WaitingForPreDrainHook",
      starts: { waitForPreDrainHookStartTime: -5 },
      annotations: { "machine.cluster.x-k8s.io/exclude-node-draining": "" },
    });

    expect(statesOf(drainAlone).slice(0, 3)).toEqual(["pre-drain: in-progress", "drain: skipped", "volumes: not-yet"]);
  });

  it("the drain and the volumes are skipped once the pre-terminate wait started", () => {
    // machine_controller.go:693-695, 715-717.
    const details = leaving({
      reason: "WaitingForPreTerminateHook",
      starts: { waitForPreTerminateHookStartTime: -10 },
    });
    const why = "The wait for the pre-terminate hooks has started, after which the controller does not go back to it.";

    expect(statesOf(details).slice(0, 4)).toEqual([
      "pre-drain: did-not-run",
      "drain: skipped",
      "volumes: skipped",
      "pre-terminate: in-progress",
    ]);
    expect([stagesOf(details).drain.why, stagesOf(details).volumes.why]).toEqual([why, why]);
  });

  it("the drain and the volumes are skipped when the infrastructure machine is gone or deleting", () => {
    // machine_controller.go:697-699, 719-721.
    const shape: Deletion = { reason: "WaitingForPreDrainHook", starts: { waitForPreDrainHookStartTime: -5 } };
    const gone = leaving(shape, {
      without: (object) => object.kind === "DevMachine" && object.metadata.name === LEAVING,
    });
    const deleting = leaving(shape, {
      change: changing("DevMachine", LEAVING, (machine) => withMetadata(machine, { deletionTimestamp: at(-3) })),
    });

    expect(stagesOf(gone).drain).toMatchObject({
      state: "skipped",
      why: "The infrastructure machine is gone, so the controller does not wait for the Node.",
    });
    expect(stagesOf(gone).volumes.state).toBe("skipped");
    expect(stagesOf(deleting).drain).toMatchObject({
      state: "skipped",
      why: "The infrastructure machine is deleting, so the controller does not wait for the Node.",
    });
    // A caller that read no infrastructure machine tells nothing of it.
    expect(statesOf(leaving(shape, { noObjects: true })).slice(1, 3)).toEqual(["drain: not-yet", "volumes: not-yet"]);
    // Once the deletion reaches the infrastructure stage, its deletion is the stage itself.
    expect(
      stagesOf(
        leaving(
          { reason: "WaitingForInfrastructureDeletion" },
          {
            change: changing("DevMachine", LEAVING, (machine) => withMetadata(machine, { deletionTimestamp: at(-3) })),
          },
        ),
      ).drain.state,
    ).toBe("did-not-run");
  });

  it("the wait for the volumes is skipped when the Node is unreachable", () => {
    // machine_controller.go:984-990, and machine_controller_status.go:337-340 for what the Machine reports of it.
    const shape: Deletion = {
      reason: "WaitingForInfrastructureDeletion",
      starts: { nodeDrainStartTime: -100, waitForNodeVolumeDetachStartTime: -50 },
    };
    const unreachable = leaving(shape, {
      change: changing("Machine", LEAVING, (machine) =>
        withCondition(machine, "NodeReady", {
          status: "Unknown",
          reason: "NodeReadyUnknown",
          message: "* Node.Ready: Kubelet stopped posting node status.",
        }),
      ),
    });

    expect(stagesOf(unreachable).volumes).toMatchObject({
      state: "skipped",
      startedAt: { state: "written", text: at(-50) },
      why: "The Machine reports its Node unreachable, NodeReady Unknown with the reason NodeReadyUnknown: the controller does not wait for the volumes of such a Node.",
    });
    expect(stagesOf(unreachable).drain.state).toBe("done");
    expect(stagesOf(leaving(shape)).volumes.state).toBe("done");
  });

  it("a status with no deletion block shows the start of the deletion, and every stage not yet", () => {
    const details = leaving({ since: 3, reason: null });

    expect(details.deletion?.startedAt).toEqual({ state: "written", text: at(-3) });
    expect(new Set(statesOf(details).map((state) => state.split(": ")[1]))).toEqual(new Set(["not-yet"]));
    expect(details.deletion?.other).toBeUndefined();
  });

  it("a reason of Deleting outside the map shows as written beside no stage", () => {
    // machine_controller.go:491-493: InternalError, with this message.
    const details = leaving({ reason: "InternalError", message: "Please check controller logs for errors" });

    expect(details.deletion?.other?.reason).toBe("InternalError");
    expect(texts(details.deletion?.other?.lines ?? [])).toEqual(["Please check controller logs for errors"]);
    expect(details.deletion?.stages.some((stage) => stage.reason !== undefined)).toBe(false);

    // machine_controller.go:681-682: the reason of a deletion that is completed, with every stage behind.
    const completed = leaving({ reason: "DeletionCompleted", message: "Deletion completed" });

    expect(completed.deletion?.other?.reason).toBe("DeletionCompleted");
    expect(statesOf(completed)).toEqual([
      "pre-drain: did-not-run",
      "drain: did-not-run",
      "volumes: did-not-run",
      "pre-terminate: did-not-run",
      "infrastructure: done",
      "bootstrap: done",
      "node: done",
    ]);
  });

  it("with no reason read, tells the stages from their start times alone, and says so", () => {
    const details = leaving({
      reason: null,
      starts: { waitForPreDrainHookStartTime: -500, nodeDrainStartTime: -400 },
    });

    expect(statesOf(details).slice(0, 3)).toEqual(["pre-drain: done", "drain: in-progress", "volumes: not-yet"]);
    expect(stagesOf(details).drain).toMatchObject({
      reason: undefined,
      lines: [],
      why: "The Machine reports no stage in its condition Deleting: the stages are told from their start times alone.",
    });
  });
});

// The set with a control plane of three members, of which v5j8k alone is not healthy, which goes.
const MEMBERS = "freelens-capi-control-plane-remediating-r8m2q";
const [FIRST_THAT_STAYS, SECOND_THAT_STAYS, GOING] = ["c4w7d", "f2n9s", "v5j8k"].map((id) => `${MEMBERS}-${id}`);

describe("why its control plane holds a deletion (SPEC-0021, F10, P7)", () => {
  const at = (reason: string) =>
    changing("Machine", GOING, (machine) =>
      withCondition(withMetadata(machine, { deletionTimestamp: "2025-12-31T23:50:00Z" }), "Deleting", {
        status: "True",
        reason,
        message: "",
      }),
    );
  const without = (name: string, type: string, status = "False") =>
    changing("Machine", name, (machine) => withCondition(machine, type, { status }));
  const heldAt = (setup: Setup): Record<string, string> =>
    Object.fromEntries(
      (detailsOf(["control-plane-remediating"], GOING, setup).deletion?.stages ?? []).flatMap(({ id, held }) =>
        held === undefined ? [] : [[id, held]],
      ),
    );
  const HOOK = "WaitingForPreTerminateHook";
  const lackOfEtcd = without(SECOND_THAT_STAYS, "EtcdMemberHealthy");

  it("says on the stage of the hooks before the end alone what etcd lacks among the members that stay", () => {
    expect(heldAt({ change: both(at(HOOK), lackOfEtcd) })).toEqual({
      "pre-terminate": `Its control plane holds it: etcd, its database, has 1 healthy of the 2 members that stay, and needs 2. Not healthy: ${SECOND_THAT_STAYS}.`,
    });
  });

  it("says there that no other of its Machines is healthy", () => {
    const change = both(
      at(HOOK),
      without(FIRST_THAT_STAYS, "APIServerPodHealthy"),
      without(SECOND_THAT_STAYS, "SchedulerPodHealthy"),
    );

    expect(heldAt({ change })).toEqual({
      "pre-terminate": `Its control plane holds it: no other of its Machines is healthy: ${FIRST_THAT_STAYS} and ${SECOND_THAT_STAYS}.`,
    });
  });

  it.each([
    ["at another stage", { change: both(at("DrainingNode"), lackOfEtcd) }],
    ["while the others are healthy", { change: at(HOOK) }],
    [
      "while its control plane is still loading",
      { change: both(at(HOOK), lackOfEtcd), pending: ["KubeadmControlPlane"] },
    ],
  ])("says nothing %s", (_when, setup: Setup) => {
    expect(heldAt(setup)).toEqual({});
  });
});

describe("whether a deletion of a Machine would remove its Node (SPEC-0021, Delete, what happens then)", () => {
  const causeOf = (states: readonly string[], name: string, leaving: boolean, setup: Setup = {}) => {
    const { index, row } = rowOf(states, name, setup);
    const cause = nodeCauseOf(index, row, leaving);

    if (cause.state === "denied") return cause.cause;
    return cause.state === "unknown" ? `${cause.what}, ${cause.pending ? "pending" : "not read"}` : cause.state;
  };
  const going = (kind: string, name: string) =>
    changing(kind, name, (object) => withMetadata(object, { deletionTimestamp: "2025-12-31T23:50:00Z" }));
  const noNode = changing("Machine", WORKER, (machine) => withStatus(machine, { nodeRef: undefined }));

  it("counts the Machine itself among those that go only for what a deletion of it would do", () => {
    expect(causeOf(["healthy"], CONTROL_PLANE, false)).toBe("allowed");
    expect(causeOf(["healthy"], CONTROL_PLANE, true)).toBe("no-control-plane-machine");
    expect(causeOf(["healthy"], WORKER, true)).toBe("allowed");
    expect(causeOf(["control-plane-remediating"], GOING, true)).toBe("allowed");
    expect(
      causeOf(["control-plane-remediating"], GOING, true, {
        change: both(going("Machine", FIRST_THAT_STAYS), going("Machine", SECOND_THAT_STAYS)),
      }),
    ).toBe("no-control-plane-machine");
  });

  it.each([
    ["its Cluster goes", "cluster-deleting", { change: going("Cluster", HEALTHY) }],
    ["it has no Node", "no-node", { change: noNode }],
    [
      "its control plane goes",
      "control-plane-deleting",
      { change: going("KubeadmControlPlane", KUBEADM_CONTROL_PLANE) },
    ],
    ["its Cluster is loading", "cluster, pending", { pending: ["Cluster"] }],
    ["its Cluster was not read", "cluster, not read", { held: ["Cluster"] }],
    ["its control plane is loading", "control-plane, pending", { pending: ["KubeadmControlPlane"] }],
    ["its control plane was not read", "control-plane, not read", { held: ["KubeadmControlPlane"] }],
    ["the Machines are loading", "machines, pending", { pending: ["Machine"] }],
    ["the Machines are held back", "machines, not read", { held: ["Machine"] }],
  ])("says apart that %s", (_what, cause, setup: Setup) => {
    expect(causeOf(["healthy"], WORKER, true, setup)).toBe(cause);
  });
});

describe("the readiness gates and the taints (SPEC-0008, The details 9 and 10; fact 10)", () => {
  it.each([
    ["healthy", CONTROL_PLANE],
    [P9, certificatesSoon],
    [P9, certificatesExpired],
  ])(
    "names the six gates of a KubeadmControlPlane with managed etcd as its, each against its condition, on %s %s",
    (state, name) => {
      const { readinessGates } = detailsOf([state], name);

      expect(readinessGates.map((gate) => gate.type)).toEqual([
        "NodeKubeadmLabelsAndTaintsSet",
        "APIServerPodHealthy",
        "ControllerManagerPodHealthy",
        "SchedulerPodHealthy",
        "EtcdPodHealthy",
        "EtcdMemberHealthy",
      ]);
      expect(readinessGates.every((gate) => gate.ofKubeadm && gate.polarity === "Positive")).toBe(true);
      expect(
        readinessGates.map((gate) => [gate.condition?.type, gate.condition?.status, gate.condition?.weight]),
      ).toEqual(readinessGates.map((gate) => [gate.type, "True", "Ok"]));
    },
  );

  it("names the four gates of a KubeadmControlPlane with external etcd as its", () => {
    // desired_state.go:63-69: the four that every control plane Machine carries; the fixtures hold managed etcd.
    const four = [
      "NodeKubeadmLabelsAndTaintsSet",
      "APIServerPodHealthy",
      "ControllerManagerPodHealthy",
      "SchedulerPodHealthy",
    ];
    const { readinessGates } = detailsOf(["healthy"], CONTROL_PLANE, {
      change: changing("Machine", CONTROL_PLANE, (machine) =>
        withSpec(machine, { readinessGates: four.map((conditionType) => ({ conditionType })) }),
      ),
    });

    expect(readinessGates.map((gate) => [gate.type, gate.ofKubeadm])).toEqual(four.map((type) => [type, true]));
  });

  it("reads a gate of polarity Negative against its condition, in the weight of the model, and claims no gate of a worker", () => {
    // api/core/v1beta2/machine_types.go:535-551: a gate with its polarity; the condition is of a third party.
    const { readinessGates } = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) =>
        withAddedCondition(
          withSpec(machine, {
            readinessGates: [
              { conditionType: "example.com/Draining", polarity: "Negative" },
              { conditionType: "APIServerPodHealthy" },
              { conditionType: "example.com/NotThere" },
            ],
          }),
          {
            type: "example.com/Draining",
            status: "True",
            reason: "Draining",
            message: "",
            lastTransitionTime: at(-60),
            observedGeneration: 1,
          },
        ),
      ),
    });

    expect(readinessGates.map((gate) => [gate.type, gate.polarity, gate.ofKubeadm])).toEqual([
      ["example.com/Draining", "Negative", false],
      ["APIServerPodHealthy", "Positive", false],
      ["example.com/NotThere", "Positive", false],
    ]);
    // The weight is the model's: a condition of negative polarity that is True weighs Activity (SPEC-0003, H3).
    expect(readinessGates[0].condition).toMatchObject({ status: "True", polarity: "negative", weight: "Activity" });
    expect(readinessGates[2].condition).toBeUndefined();
  });

  it("a Machine with no gate and no taint has none", () => {
    const details = detailsOf(["healthy"], WORKER);

    expect(details.readinessGates).toEqual([]);
    expect(details.taints).toEqual([]);
  });

  it("gives each taint its key, value, effect and propagation as written", () => {
    // api/core/v1beta2/common_types.go:436-489; written here, since every taint of the fixtures has a value.
    const { taints } = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) =>
        withSpec(machine, {
          taints: [
            { key: "example.com/dedicated", value: "batch", effect: "NoSchedule", propagation: "Always" },
            { key: "example.com/warming", effect: "NoExecute", propagation: "OnInitialization" },
          ],
        }),
      ),
    });

    expect(taints).toEqual([
      { key: "example.com/dedicated", value: "batch", effect: "NoSchedule", propagation: "Always" },
      { key: "example.com/warming", value: undefined, effect: "NoExecute", propagation: "OnInitialization" },
    ]);
    // The words name no default of the gate and no release: the default is not the same in the two (fact 10).
    expect(MACHINE_DETAIL_WORDS.taintsNote).toBe(
      "Reach the Node only while the feature gate MachineTaintPropagation is on",
    );
  });
});

describe("the Place section (SPEC-0008, The details 3; fact 3)", () => {
  it("names the Cluster of the Machine with how the view read it, and its role", () => {
    const { place } = detailsOf(["healthy"], WORKER);

    expect(place.cluster).toMatchObject({ namespace: HEALTHY, name: HEALTHY });
    expect(typeof place.cluster.read === "object" ? place.cluster.read.object.metadata.name : undefined).toBe(HEALTHY);
    expect(place.role).toBe(MACHINE_WORDS.worker);
    expect(detailsOf(["healthy"], WORKER, { held: ["Cluster"] }).place.cluster.read).toBe("held");
  });

  it("finds the owner by the controller owner reference: a MachineSet, a KubeadmControlPlane, a MachinePool", () => {
    expect(detailsOf(["healthy"], WORKER).place.owner).toEqual({
      state: "found",
      kind: "MachineSet",
      group: CORE,
      name: MACHINE_SET,
      node: addressOf(CORE, "MachineSet", MACHINE_SET),
    });
    expect(detailsOf(["healthy"], CONTROL_PLANE).place.owner).toEqual({
      state: "found",
      kind: "KubeadmControlPlane",
      group: "controlplane.cluster.x-k8s.io",
      name: KUBEADM_CONTROL_PLANE,
      node: `controlplane.cluster.x-k8s.io/KubeadmControlPlane/${KUBEADM_CONTROL_PLANE}`,
    });
    expect(detailsOf(["machine-pools"], "worker-bpnyd0").place.owner).toMatchObject({
      state: "found",
      kind: "MachinePool",
      name: "freelens-capi-machine-pools-mp-0-th24z",
    });
  });

  it("an owner that the view could not read says so, with the message of the answer", () => {
    expect(detailsOf(["healthy"], WORKER, { held: ["MachineSet"] }).place.owner).toEqual({
      state: "unread",
      kind: "MachineSet",
      name: MACHINE_SET,
      why: `Not read. ${UNREAD_WORDS["kind-not-read"]}`,
      messages: ["MachineSet is forbidden"],
      permission: "get, list and watch on machinesets of cluster.x-k8s.io",
    });
    expect(detailsOf(["healthy"], CONTROL_PLANE, { held: ["KubeadmControlPlane"] }).place.owner).toMatchObject({
      state: "unread",
      kind: "KubeadmControlPlane",
      why: `Not read. ${UNREAD_WORDS["kind-not-read"]}`,
      messages: ["KubeadmControlPlane is forbidden"],
      // The plural of a control plane kind comes from the definition that its reference resolved to.
      permission: "get, list and watch on kubeadmcontrolplanes of controlplane.cluster.x-k8s.io",
    });
    expect(detailsOf(["healthy"], CONTROL_PLANE, { refused: ["KubeadmControlPlane"] }).place.owner).toMatchObject({
      state: "unread",
      why: `Not read. ${UNREAD_WORDS["definition-refused"]}`,
      messages: ["customresourcedefinitions is forbidden"],
      // The words of a refused definition hold the permission of their own: none is said of the kind.
      permission: undefined,
    });
  });

  it("says the permission that a read takes only after a refusal, and carries the answers that hold the Clusters back", () => {
    const held = detailsOf(["healthy"], WORKER, { held: ["Cluster"] }).place.cluster;

    expect(held).toMatchObject({
      read: "held",
      messages: ["Cluster is forbidden"],
      permission: "get, list and watch on clusters of cluster.x-k8s.io",
    });
    // Read, the Cluster carries no answer and no permission, and neither does an owner that its namespace does not
    // hold.
    expect(detailsOf(["healthy"], WORKER).place.cluster).toMatchObject({ messages: [], permission: undefined });
    expect(
      detailsOf(["healthy"], WORKER, { without: (object) => object.kind === "MachineSet" }).place.owner,
    ).toMatchObject({ state: "unread", messages: [], permission: undefined });
  });

  it("an owner still loading is pending, one that is not there is not found, and a kind that no Cluster names is said", () => {
    expect(detailsOf(["healthy"], WORKER, { pending: ["MachineSet"] }).place.owner).toEqual({
      state: "pending",
      kind: "MachineSet",
      name: MACHINE_SET,
    });
    expect(
      detailsOf(["healthy"], WORKER, { without: (object) => object.kind === "MachineSet" }).place.owner,
    ).toMatchObject({ state: "unread", why: UNREAD_WORDS["not-found"], messages: [] });
    expect(detailsOf(["healthy"], CONTROL_PLANE, { unnamed: ["KubeadmControlPlane"] }).place.owner).toMatchObject({
      state: "unread",
      why: "Not read. The view reads the control plane that a Cluster names, and no Cluster that it read names this kind.",
    });
    expect(
      detailsOf(["healthy"], CONTROL_PLANE, { unnamed: ["KubeadmControlPlane"], pending: ["Cluster"] }).place.owner,
    ).toMatchObject({ state: "pending" });
  });

  it("a stand-alone Machine is owned by its Cluster, and a Machine with no owner has none", () => {
    // machine_controller.go:450-460: an owner reference to the Cluster, with no controller.
    const standAlone = changing("Machine", WORKER, (machine) =>
      withMetadata(machine, {
        ownerReferences: [{ apiVersion: "cluster.x-k8s.io/v1beta2", kind: "Cluster", name: HEALTHY }],
      }),
    );

    expect(detailsOf(["healthy"], WORKER, { change: standAlone }).place.owner).toEqual({
      state: "found",
      kind: "Cluster",
      group: CORE,
      name: HEALTHY,
      node: addressOf(CORE, "Cluster", HEALTHY),
    });
    expect(detailsOf(["healthy"], WORKER, { change: standAlone, held: ["Cluster"] }).place.owner).toMatchObject({
      state: "unread",
      kind: "Cluster",
    });
    expect(
      detailsOf(["healthy"], WORKER, {
        change: changing("Machine", WORKER, (machine) => withMetadata(machine, { ownerReferences: [] })),
      }).place.owner,
    ).toEqual({ state: "none" });
  });

  it("shows the label of the name of the control plane as written, a hash included, on a control plane Machine alone", () => {
    expect(detailsOf(["healthy"], CONTROL_PLANE).place).toMatchObject({
      role: MACHINE_WORDS.controlPlane,
      controlPlaneName: KUBEADM_CONTROL_PLANE,
    });

    // api/core/v1beta2/machine_types.go:49-52: a hash when the name is longer than 63 characters.
    const hashed = changing("Machine", CONTROL_PLANE, (machine) =>
      withMetadata(machine, {
        labels: { ...(machine.metadata.labels ?? {}), "cluster.x-k8s.io/control-plane-name": "hash-1a2b3c4d" },
      }),
    );

    expect(detailsOf(["healthy"], CONTROL_PLANE, { change: hashed }).place.controlPlaneName).toBe("hash-1a2b3c4d");
    expect(detailsOf(["healthy"], CONTROL_PLANE, { change: hashed }).place.owner).toMatchObject({
      state: "found",
      name: KUBEADM_CONTROL_PLANE,
    });
    expect(detailsOf(["healthy"], WORKER).place.controlPlaneName).toBeUndefined();
  });

  it("says each mark of the fixtures, with its annotation, and whether a health check acted on that of the remediation (SPEC-0021, P7)", () => {
    const marksOf = (state: string, name: string) => detailsOf([state], name).place.marks;
    const workers = "freelens-capi-health-check-states-workers";

    expect(marksOf("healthy", WORKER)).toEqual([]);
    expect(marksOf("machine-states", draining)).toEqual([
      { words: "Goes first at a scale down", annotation: "cluster.x-k8s.io/delete-machine" },
    ]);
    expect(marksOf("health-check-states", `${workers}-h8wqj`)).toEqual([
      { words: "Left out by its health checks", annotation: "cluster.x-k8s.io/skip-remediation" },
    ]);
    expect(marksOf("health-check-states", `${workers}-m9xhs`)).toEqual([
      { words: "To be remediated", annotation: "cluster.x-k8s.io/remediate-machine" },
    ]);
  });

  it("says the three marks in the order of the menu, by their presence, and that no health check has acted yet", () => {
    const all = changing("Machine", WORKER, (machine) =>
      withMetadata(machine, {
        annotations: {
          "cluster.x-k8s.io/skip-remediation": "false",
          "cluster.x-k8s.io/remediate-machine": "",
          "cluster.x-k8s.io/delete-machine": "",
        },
      }),
    );

    expect(detailsOf(["healthy"], WORKER, { change: all }).place.marks.map(({ words }) => words)).toEqual([
      "Goes first at a scale down",
      "To be remediated, and no health check has acted on it yet",
      "Left out by its health checks",
    ]);
  });
});

describe("Bootstrap and Infrastructure (SPEC-0008, The details 8; P8)", () => {
  // The KubeadmConfig of the worker made the bootstrap object of another provider, a DevConfig, which the Machine names.
  const devConfig = both(
    changing("KubeadmConfig", WORKER, (config) => ({
      ...config,
      apiVersion: "bootstrap.dev.example/v1beta2",
      kind: "DevConfig",
    })),
    changing("Machine", WORKER, (machine) =>
      withSpec(machine, {
        bootstrap: {
          ...(machine as { spec?: { bootstrap?: object } }).spec?.bootstrap,
          configRef: { apiGroup: "bootstrap.dev.example", kind: "DevConfig", name: WORKER },
        },
      }),
    ),
  );

  it("opens a KubeadmConfig at its node in the tree of the Cluster of the Machine, with no read of it, and links the infrastructure machine to the details of the host when the view read it (decided by the maintainer on 2026-12-08)", () => {
    const { bootstrap, infrastructure } = detailsOf(["healthy"], WORKER);

    // The address of its node from the reference alone, and the Cluster whose tree holds it: no selfLink, no read.
    expect(bootstrap?.reference).toEqual({
      form: "node",
      kind: "KubeadmConfig",
      name: WORKER,
      group: "bootstrap.cluster.x-k8s.io",
      node: addressOf("bootstrap.cluster.x-k8s.io", "KubeadmConfig", WORKER),
      cluster: { state: "known" },
    });
    expect(infrastructure?.reference).toMatchObject({
      form: "object",
      kind: "DevMachine",
      name: WORKER,
      selfLink: `/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/devmachines/${WORKER}`,
    });
    // The view reads the name and the presence of these objects alone (P8): a found one carries no status.
    expect(infrastructure?.reference?.form === "object" ? infrastructure.reference.read : undefined).toEqual({
      state: "found",
    });
    // Whatever the kinds that the caller gives: a KubeadmConfig among them, or none, it is the same node.
    expect(detailsOf(["healthy"], WORKER, { noObjects: true }).bootstrap?.reference).toEqual(bootstrap?.reference);
    expect(detailsOf(["healthy"], WORKER, { held: ["KubeadmConfig"] }).bootstrap?.reference).toEqual(
      bootstrap?.reference,
    );
    expect(
      detailsOf(["healthy"], WORKER, {
        without: (object) => object.kind === "KubeadmConfig" && object.metadata.name === WORKER,
      }).bootstrap?.reference,
    ).toEqual(bootstrap?.reference);
  });

  it("says a KubeadmConfig as text with why while the Cluster of the Machine is not known, in the words of the Cluster of the section Place", () => {
    const loading = detailsOf(["healthy"], WORKER, { pending: ["Cluster"] });

    expect(loading.bootstrap?.reference).toMatchObject({ form: "node", cluster: { state: "pending" } });

    const gone = detailsOf(["healthy"], WORKER, { without: (object) => object.kind === "Cluster" });

    expect(gone.bootstrap?.reference).toMatchObject({
      form: "node",
      node: addressOf("bootstrap.cluster.x-k8s.io", "KubeadmConfig", WORKER),
      cluster: {
        state: "unknown",
        why: `${MACHINE_DETAIL_WORDS.configNoTree} No Cluster named ${HEALTHY} in the namespace ${HEALTHY}, which was read.`,
        messages: [],
        permission: undefined,
      },
    });

    // The Clusters refused: the message of each answer and the permission, as the section Place says them.
    const held = detailsOf(["healthy"], WORKER, { held: ["Cluster"] });

    expect(held.bootstrap?.reference).toMatchObject({
      cluster: {
        state: "unknown",
        why: `${MACHINE_DETAIL_WORDS.configNoTree} The Clusters of this namespace could not be read, and are held back until a load of them ends well.`,
        messages: held.place.cluster.messages,
        permission: "get, list and watch on clusters of cluster.x-k8s.io",
      },
    });
    expect(held.place.cluster.messages).toEqual(["Cluster is forbidden"]);

    // No spec.clusterName: the schema requires it, so only an object stored before such a definition holds none.
    const unnamed = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) => withSpec(machine, { clusterName: "" })),
    });

    expect(unnamed.bootstrap?.reference).toMatchObject({
      cluster: { state: "unknown", why: `${MACHINE_DETAIL_WORDS.configNoTree} spec.clusterName is not set.` },
    });
  });

  it("links a bootstrap object of another provider to the details of the host when the view read it, and says it as text with why when not", () => {
    const read = detailsOf(["healthy"], WORKER, { change: devConfig });

    expect(read.bootstrap?.reference).toEqual({
      form: "object",
      kind: "DevConfig",
      name: WORKER,
      group: "bootstrap.dev.example",
      selfLink: `/apis/bootstrap.dev.example/v1beta2/namespaces/${HEALTHY}/devconfigs/${WORKER}`,
      read: { state: "found" },
      permission: undefined,
    });
    expect(detailsOf(["healthy"], WORKER, { change: devConfig, noObjects: true }).bootstrap?.reference).toMatchObject({
      form: "object",
      selfLink: undefined,
      read: { state: "pending" },
    });
    expect(
      detailsOf(["healthy"], WORKER, {
        change: devConfig,
        without: (object) => object.kind === "KubeadmConfig" && object.metadata.name === WORKER,
      }).bootstrap?.reference,
    ).toMatchObject({ form: "object", selfLink: undefined, read: { state: "unread", reason: "not-found" } });
    expect(
      detailsOf(["healthy"], WORKER, { change: devConfig, refused: ["DevConfig"] }).bootstrap?.reference,
    ).toMatchObject({ form: "object", selfLink: undefined, read: { state: "unread", reason: "definition-refused" } });
  });

  it("is text with why when the view did not read the object", () => {
    const notGiven = detailsOf(["healthy"], WORKER, { noObjects: true });

    expect(notGiven.infrastructure?.reference).toMatchObject({ selfLink: undefined, read: { state: "pending" } });

    const missing = detailsOf(["healthy"], WORKER, {
      without: (object) => object.kind === "DevMachine" && object.metadata.name === WORKER,
    });

    expect(missing.infrastructure?.reference).toMatchObject({
      selfLink: undefined,
      read: { state: "unread", reason: "not-found" },
    });

    const refused = detailsOf(["healthy"], WORKER, { refused: ["DevMachine"] });

    expect(refused.infrastructure?.reference).toMatchObject({
      selfLink: undefined,
      read: {
        state: "unread",
        reason: "definition-refused",
        failures: [{ refused: true, message: "customresourcedefinitions is forbidden" }],
      },
    });

    const held = detailsOf(["healthy"], WORKER, { held: ["DevMachine"] });
    const permissionOf = (details: MachineDetails) =>
      details.infrastructure?.reference?.form === "object" ? details.infrastructure.reference.permission : "none";

    // A kind refused in the namespace says the permission that its read takes, with the plural of its definition; a
    // definition refused, whose words hold their own, and an object that is gone say none.
    expect([permissionOf(held), permissionOf(refused), permissionOf(missing)]).toEqual([
      "get, list and watch on devmachines of infrastructure.cluster.x-k8s.io",
      undefined,
      undefined,
    ]);
    expect(held.infrastructure?.reference).toMatchObject({
      selfLink: undefined,
      read: { state: "unread", reason: "kind-not-read", failures: [{ message: "DevMachine is forbidden" }] },
    });
    expect(detailsOf(["healthy"], WORKER, { pending: ["DevMachine"] }).infrastructure?.reference).toMatchObject({
      read: { state: "pending" },
    });
  });

  it("gives the name of the data Secret as text, with the words that it is never read", () => {
    const { bootstrap, infrastructure } = detailsOf(["healthy"], WORKER);

    expect(bootstrap?.dataSecretName).toBe(WORKER);
    expect(infrastructure).not.toHaveProperty("dataSecretName");
    expect(MACHINE_DETAIL_WORDS.dataSecretNote).toBe(
      "not read: this extension never reads the Secret of the bootstrap data",
    );
  });

  it("reads the two flags of initialization as Yes, No and Unknown", () => {
    const yes = detailsOf(["healthy"], WORKER);

    expect(yes.bootstrap?.flag).toEqual({
      label: "Data Secret created",
      answer: { answer: "Yes", since: undefined },
      tooltip: undefined,
    });
    expect(yes.infrastructure?.flag).toEqual({
      label: "Provisioned",
      answer: { answer: "Yes", since: undefined },
      tooltip: undefined,
    });

    // A Machine that has a status and no flag yet reads No, and one with no status Unknown (SPEC-0004, P27).
    const no = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) => withStatus(machine, { initialization: undefined })),
    });

    expect([no.bootstrap?.flag.answer, no.infrastructure?.flag.answer]).toEqual([
      { answer: "No", reason: undefined },
      { answer: "No", reason: undefined },
    ]);
    expect(no.bootstrap?.flag.tooltip).toBeUndefined();

    const unknown = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) => {
        const { status: _, ...rest } = machine as KubeObject & { status?: unknown };

        return rest as KubeObject;
      }),
    });

    expect([unknown.bootstrap?.flag.answer, unknown.infrastructure?.flag.answer]).toEqual([
      { answer: "Unknown", reason: undefined, written: false },
      { answer: "Unknown", reason: undefined, written: false },
    ]);
  });

  it("a Machine whose bootstrap data the user gave names no object, and its flag reads No with why", () => {
    // machine_controller_phases.go:153-156: with a user dataSecretName the flag is never written.
    const { bootstrap } = detailsOf(["healthy"], WORKER, {
      change: changing("Machine", WORKER, (machine) =>
        withStatus(withSpec(machine, { bootstrap: { dataSecretName: "user-data" } }), {
          initialization: { infrastructureProvisioned: true },
        }),
      ),
    });

    expect(bootstrap).toEqual({
      reference: undefined,
      dataSecretName: "user-data",
      flag: {
        label: "Data Secret created",
        answer: { answer: "No", reason: undefined },
        tooltip:
          "The flag is never written for a Machine whose bootstrap data the user gave: it names a data Secret and no bootstrap object.",
      },
    });
  });
});

describe("the details of a Machine (SPEC-0008, P1)", () => {
  it("carry the Machine, whether its inputs still load, and its conditions with their weight", () => {
    const details = detailsOf(["healthy"], WORKER);
    const machine: MachineObject = details.machine;

    expect(machine.metadata.name).toBe(WORKER);
    expect(details.pending).toBe(false);
    expect(details.conditions?.map((view) => view.condition.type)).toEqual(
      (machine.status?.conditions ?? []).map((condition) => condition.type),
    );
    expect(details.conditions?.find((view) => view.condition.type === "Ready")?.condition.weight).toBe("Ok");
    expect(detailsOf(["healthy"], WORKER, { pending: ["MachineHealthCheck"] }).pending).toBe(true);
  });

  it("build the same sections whoever the caller is, from the row and the kinds alone", () => {
    const one = detailsOf(["healthy"], CONTROL_PLANE);
    const other = detailsOf(["healthy"], CONTROL_PLANE);

    expect(other).toEqual(one);
    expect(Object.keys(one).sort()).toEqual([
      "bootstrap",
      "certificates",
      "conditions",
      "deletion",
      "infrastructure",
      "machine",
      "node",
      "pending",
      "place",
      "readinessGates",
      "taints",
      "versions",
    ]);
  });
});
