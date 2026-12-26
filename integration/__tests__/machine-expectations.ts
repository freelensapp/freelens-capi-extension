// What the list of the Machines and the details of a Machine show of the fixtures (SPEC-0008, "Tests", "In Freelens,
// on the definitions and the fixtures"; P3 to P6, P9), written by hand from the sets and from the rules of SPEC-0003
// and of SPEC-0008, and never computed by the code that it tests, so that a defect of that code cannot write its own
// expectation: `test/machine-expectations.test.ts` checks each against what the model, the cells and the sections of
// the details give the files of the sets, as `tree-expectations.ts` and `overview-expectations.ts` are checked, so that
// a session that does not find them in the page finds a fault of the page.
//
// It holds what the list shows of each Machine, and, of the details, the words that a defect of the view would get
// wrong: the tone of the time left of the certificates, the state of each stage of a deletion and the lines of the
// Pods that hold a drain.

// The set of SPEC-0008, P9, `integration/fixtures/machine-states`, written by hand: its state, its namespace, its
// Cluster and its owners, and its five Machines by what each one holds, the certificates of a control plane Machine
// inside the threshold of 30 days of its KubeadmControlPlane and past their date, a kubelet that reports the version
// before the one wanted, a Node that is gone, and a drain in progress.
export const MACHINE_STATES = {
  state: "machine-states",
  namespace: "freelens-capi-machine-states",
  cluster: "freelens-capi-machine-states",
  controlPlane: "freelens-capi-machine-states-x7k2p",
  machineDeployment: "freelens-capi-machine-states-md-0-h6t4w",
  machineSet: "freelens-capi-machine-states-md-0-h6t4w-n8vkb",
  machines: {
    certificatesSoon: "freelens-capi-machine-states-x7k2p-s2dzf",
    certificatesExpired: "freelens-capi-machine-states-x7k2p-x5pdq",
    outdated: "freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz",
    nodeGone: "freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx",
    draining: "freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw",
  },
} as const;

// A row of the list, by the name of its Machine: its Role; its Node, N/A for a Machine that has none, with the mark
// Gone; its Version, both versions when the kubelet reports another, with the mark of `UpToDate` (P4); the word of its
// Condition, N/A for a deleting Machine, to which the model gives no health; and its activities, in the order of the
// closed set of SPEC-0003. Its Status is written apart, in `EXPECTED_STATUSES`; the field `status` is the one that a
// session gives a row from there, or from the model on the objects read back (`modelRows` of `machines-checks.ts`).
// The words hold for the 25 minutes after the apply of the fixtures within which a session reads them (SPEC-0028,
// "Notes and deviations"); the tones that a threshold moves within them are those of `activityTones` and `IN_FLIGHT`
// of `tree-expectations.ts`.
//
// Of the details (P5, P6): `certificates`, on a control plane Machine whose time left takes a tone alone, the two of the
// set of P9, the tone, the time left as the page writes it with the duration of the host at any time of that window
// after the apply (at the capture itself the first reads 20 days), and the threshold of its KubeadmControlPlane; a
// Machine with no such field shows no tone there, or no section. `stages`, on a deleting Machine alone, the word of the
// state of each stage, by the id of the stage, in the order of the controller. `drainLines`, on the Machine whose drain
// is in progress alone, the number of the lines of the Pods that hold it, each a bullet of the message of its stage.
export interface ExpectedMachine {
  readonly name: string;
  readonly role: "Control plane" | "Worker";
  readonly node: { readonly text: string; readonly gone: boolean };
  readonly version: { readonly text: string; readonly mark?: "Updating" | "Not up to date" };
  readonly condition: string;
  readonly activities: readonly string[];
  // The words of its activities that are Blocked, each in the tone of a warning (SPEC-0003, P31); every other is
  // Progressing.
  readonly blocked?: readonly string[];
  // The words of its activities at the capture, where they are not those that a session reads after an apply: those of a
  // Machine older at the capture than the threshold of its Provisioning, which the apply creates anew.
  readonly atCapture?: readonly string[];
  readonly status?: string;
  readonly certificates?: { readonly tone: "warning" | "error"; readonly left: string; readonly threshold: string };
  readonly stages?: Readonly<Record<string, string>>;
  readonly drainLines?: number;
}

// The threshold of the KubeadmControlPlane of the set of P9, `spec.rollout.before.certificatesExpiryDays` 30.
const ROLLED_BEFORE = "rolled 30 days before";

const KUBERNETES = "v1.37.0";

// A Machine with its Node, at the version wanted, Healthy and Idle.
function healthy(name: string, role: ExpectedMachine["role"]): ExpectedMachine {
  return {
    name,
    role,
    node: { text: name, gone: false },
    version: { text: KUBERNETES },
    condition: "Healthy",
    activities: ["Idle"],
  };
}

// The same Machine at an older version wanted, which its Node reports, as an upgrade that is under way leaves it.
function healthyAt(version: string, name: string, role: ExpectedMachine["role"]): ExpectedMachine {
  return { ...healthy(name, role), version: { text: version } };
}

// The rows that are written by hand, by state, each set in the default order of the list. By the
// results of SPEC-0003, "The fixtures of SPEC-0002 give these results": on `healthy` every Machine `Ready`; on
// `machine-without-node` the Machine that no Node reaches, Unknown and Provisioning, beside the two of its Cluster; on
// `provisioning` both Machines with no Node yet, not `Ready`, Unhealthy and Provisioning; on `deleting` the control
// plane Machine as it was and the worker deleting, with no health.
//
// On `machine-states`, by the rules of SPEC-0003 and of SPEC-0008, P4: the control plane Machines, `UpToDate` `False`
// `NotUpToDate` for their certificates, carry the mark Not up to date, and the worker whose kubelet reports `v1.36.4`
// both versions with the mark Updating, each Healthy and Idle, since `UpToDate` is no issue of a health (SPEC-0003,
// P4); the worker whose Node is gone keeps the name of its Node with the mark Gone, Unhealthy, and reads Provisioning
// as every Machine that is not available within its threshold does (SPEC-0003, D3), which from the apply, the moment
// of its creation on the cluster of the definitions, covers the window of a session; the draining worker has no
// health, and is Deleting.
//
// On the sets of SPEC-0011, P16, by the rules of SPEC-0003: on `control-plane-single` the one Machine of the control
// plane, marked by its health check and not ready, Unhealthy, Provisioning as every Machine that is not available
// within its threshold from the apply (D3), and Remediating, Blocked by `CannotBeRemediated` in the tone of a warning;
// on `control-plane-external-etcd` the one Machine of a control plane that does not manage etcd, Healthy and Idle; on
// `control-plane-remediating` the two members created before the rollout after of their control plane, `UpToDate`
// `False`, with the mark Not up to date, Healthy and Idle, and the replacement of a remediated Machine, its etcd member
// and its API server Pod down, marked by its health check, Unhealthy, Provisioning from the apply (D3), and
// Remediating, Progressing while the control plane defers it within its retry period.
//
// On `ip-addresses` of SPEC-0015, P15, the one Machine of its control plane, whose infrastructure machine has its two
// addresses, Healthy and Idle.
//
// On the set of SPEC-0013, P14, whose Cluster is an hour old at the capture: the Machine that no Node reaches and no
// check judged Unknown, the one that is deleting with no health, the five others that are not `Ready` Unhealthy, and
// the two that wait for the remediation of their owner Remediating too, whether they have an owner or not. After an
// apply each that is not available and not deleting reads Provisioning, within its threshold from the apply (D3); at
// the capture only the two that never had a Node do, past it, as `atCapture` says of the four others.
//
// On `bootstrap-content`, the set of SPEC-0014: the control plane Machine Healthy and Idle, and the two workers whose
// KubeadmConfig has no bootstrap data, that of the MachineDeployment and the one that the Cluster owns itself, with no
// Node, Unhealthy and Provisioning. The second has no `UpToDate`, which changes no cell.
export const EXPECTED_MACHINES: Readonly<Record<string, readonly ExpectedMachine[]>> = {
  "bootstrap-content": [
    healthy("freelens-capi-bootstrap-content-control-plane-n4k7d", "Control plane"),
    ...["freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt", "freelens-capi-bootstrap-content-worker-1"].map(
      (name): ExpectedMachine => ({
        ...healthy(name, "Worker"),
        node: { text: "N/A", gone: false },
        condition: "Unhealthy",
        activities: ["Provisioning"],
      }),
    ),
  ],
  "control-plane-external-etcd": [healthy("freelens-capi-control-plane-external-etcd-v6d2s-b8q4n", "Control plane")],
  "ip-addresses": [healthy("freelens-capi-ip-addresses-control-plane-q7m4t", "Control plane")],
  "control-plane-remediating": [
    {
      ...healthy("freelens-capi-control-plane-remediating-r8m2q-c4w7d", "Control plane"),
      version: { text: KUBERNETES, mark: "Not up to date" },
    },
    {
      ...healthy("freelens-capi-control-plane-remediating-r8m2q-f2n9s", "Control plane"),
      version: { text: KUBERNETES, mark: "Not up to date" },
    },
    {
      ...healthy("freelens-capi-control-plane-remediating-r8m2q-v5j8k", "Control plane"),
      condition: "Unhealthy",
      activities: ["Provisioning", "Remediating"],
    },
  ],
  "control-plane-single": [
    {
      ...healthy("freelens-capi-control-plane-single-k4n7w-p9r2t", "Control plane"),
      condition: "Unhealthy",
      activities: ["Provisioning", "Remediating"],
      blocked: ["Remediating"],
    },
  ],
  healthy: [
    healthy("freelens-capi-healthy-d2lgq-zqlcx", "Control plane"),
    healthy("freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg", "Worker"),
    healthy("freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9", "Worker"),
  ],
  "machine-without-node": [
    healthy("freelens-capi-without-node-glvg7-tjzjx", "Control plane"),
    healthy("freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn", "Worker"),
    {
      name: "freelens-capi-without-node-without-node-h5zrd",
      role: "Worker",
      node: { text: "N/A", gone: false },
      version: { text: KUBERNETES },
      condition: "Unknown",
      activities: ["Provisioning"],
    },
  ],
  provisioning: [
    {
      name: "freelens-capi-provisioning-5cqww-6fcc7",
      role: "Control plane",
      node: { text: "N/A", gone: false },
      version: { text: KUBERNETES },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
    {
      name: "freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp",
      role: "Worker",
      node: { text: "N/A", gone: false },
      version: { text: KUBERNETES },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
  ],
  deleting: [
    healthy("freelens-capi-deleting-4kcdh-cgs69", "Control plane"),
    {
      ...healthy("freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw", "Worker"),
      condition: "N/A",
      activities: ["Deleting"],
      // Its Cluster is deleting, so the controller leaves the Node as it is, and the stages of the Node are skipped
      // together; it waits for its pre-terminate hook (SPEC-0008, P6; fact 9).
      stages: {
        "pre-drain": "skipped",
        drain: "skipped",
        volumes: "skipped",
        "pre-terminate": "in progress",
        infrastructure: "not yet",
        bootstrap: "not yet",
        node: "skipped",
      },
    },
  ],
  [MACHINE_STATES.state]: [
    {
      ...healthy(MACHINE_STATES.machines.certificatesSoon, "Control plane"),
      version: { text: KUBERNETES, mark: "Not up to date" },
      // 20 days before the date, within the 30 of its control plane: a warning (P5).
      certificates: { tone: "warning", left: "in 19d", threshold: ROLLED_BEFORE },
    },
    {
      ...healthy(MACHINE_STATES.machines.certificatesExpired, "Control plane"),
      version: { text: KUBERNETES, mark: "Not up to date" },
      // 2 days past the date: an error, whoever the control plane is (P5).
      certificates: { tone: "error", left: "expired 2d ago", threshold: ROLLED_BEFORE },
    },
    {
      ...healthy(MACHINE_STATES.machines.outdated, "Worker"),
      version: { text: `wanted ${KUBERNETES}, reported v1.36.4`, mark: "Updating" },
    },
    {
      ...healthy(MACHINE_STATES.machines.draining, "Worker"),
      condition: "N/A",
      activities: ["Deleting"],
      // The drain in progress, with no limit; no pre-drain hook registered, so the hooks did not run, with no cause to
      // tell; the stages after it not yet (P6; fact 9).
      stages: {
        "pre-drain": "did not run",
        drain: "in progress",
        volumes: "not yet",
        "pre-terminate": "not yet",
        infrastructure: "not yet",
        bootstrap: "not yet",
        node: "not yet",
      },
      // The two Pods that hold the drain, one evicted and not removed, one that its disruption budget keeps.
      drainLines: 2,
    },
    {
      ...healthy(MACHINE_STATES.machines.nodeGone, "Worker"),
      node: { text: MACHINE_STATES.machines.nodeGone, gone: true },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
  ],
  // The set of SPEC-0009, P14: the Machines of the MachineDeployment under `OnDelete` and of the one whose rollouts are
  // paused, `UpToDate` `False` `NotUpToDate` since `spec.rollout.after` passed, carry the mark Not up to date at the
  // version wanted, each Healthy and Idle, since `UpToDate` is no issue of a health (SPEC-0003, P4); the control plane
  // Machine and those of the MachineDeployment of the percentages are up to date.
  "rollout-states": [
    healthy("freelens-capi-rollout-states-control-plane-87dw4", "Control plane"),
    ...[
      "freelens-capi-rollout-states-on-delete-wrd8d-44cgs",
      "freelens-capi-rollout-states-on-delete-wrd8d-dfvcj",
      "freelens-capi-rollout-states-paused-jvgt4-xsd57",
    ].map((name) => ({ ...healthy(name, "Worker"), version: { text: KUBERNETES, mark: "Not up to date" as const } })),
    healthy("freelens-capi-rollout-states-percentages-6zn7d-l6bqz", "Worker"),
    healthy("freelens-capi-rollout-states-percentages-6zn7d-ps7t6", "Worker"),
  ],
  // The sets of SPEC-0012, P15. A Machine whose own MachineDeployment still waits for its upgrade, held by a hook,
  // deferred or behind the control plane, is at the older version and up to date, with no mark. On `topology-states`,
  // at one step of its upgrade: the Machine of the old MachineSet carries the mark Not up to date; the new one of the
  // rollout, with no Node yet, reads Unhealthy and Provisioning; and of the two of the MachinePool, whose Nodes the
  // provider names after the Cluster, the new one is Healthy and the old one, Not up to date, drains, with no health.
  "topology-states": [
    healthyAt("v1.36.4", "freelens-capi-topology-states-7wq2k-m9tgf", "Control plane"),
    {
      ...healthy("freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b", "Worker"),
      version: { text: "v1.35.2", mark: "Not up to date" },
    },
    {
      ...healthyAt("v1.36.4", "freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp", "Worker"),
      node: { text: "N/A", gone: false },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
    healthyAt("v1.35.2", "freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz", "Worker"),
    {
      ...healthyAt("v1.36.4", "worker-5tmpgw", "Worker"),
      node: { text: "freelens-capi-topology-states-worker-5tmpgw", gone: false },
    },
    {
      name: "worker-k9djxr",
      role: "Worker",
      node: { text: "freelens-capi-topology-states-worker-k9djxr", gone: false },
      version: { text: "v1.35.2", mark: "Not up to date" },
      condition: "N/A",
      activities: ["Deleting"],
      // The stages as those of the draining Machine of `machine-states`, one Pod holding the drain.
      stages: {
        "pre-drain": "did not run",
        drain: "in progress",
        volumes: "not yet",
        "pre-terminate": "not yet",
        infrastructure: "not yet",
        bootstrap: "not yet",
        node: "not yet",
      },
      drainLines: 1,
    },
  ],
  "topology-shared-class": [
    healthy("freelens-capi-topology-shared-class-b6njv-l4zhm", "Control plane"),
    healthy("freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx-2gwkr", "Worker"),
  ],
  // A topology that fails leaves its Machines as they were.
  "topology-failed": [
    healthy("freelens-capi-topology-failed-tlqr9-6l74g", "Control plane"),
    healthy("freelens-capi-topology-failed-md-0-8f9bq-p6hf4-sm95z", "Worker"),
  ],
  "topology-hook-blocked": [
    healthyAt("v1.36.4", "freelens-capi-topology-hook-blocked-tgp7l-nzf4v", "Control plane"),
    healthyAt("v1.36.4", "freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj", "Worker"),
  ],
  "topology-deferred": [
    healthy("freelens-capi-topology-deferred-n4wzk-7bvcm", "Control plane"),
    healthy("freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr", "Worker"),
    healthyAt("v1.36.4", "freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc", "Worker"),
    healthyAt("v1.36.4", "freelens-capi-topology-deferred-md-2-r9gpz-l7csb-d4whv", "Worker"),
  ],
  // The new control plane Machine with no Node yet, the first one Not up to date, and the five workers that wait.
  "topology-pending": [
    {
      ...healthy("freelens-capi-topology-pending-w9tbc-h7qnf", "Control plane"),
      node: { text: "N/A", gone: false },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
    {
      ...healthy("freelens-capi-topology-pending-w9tbc-k2mzt", "Control plane"),
      version: { text: "v1.36.4", mark: "Not up to date" },
    },
    ...[
      "freelens-capi-topology-pending-md-0-j8xwd-r5vcl-b9gnp",
      "freelens-capi-topology-pending-md-1-q2lpv-n7dbj-x4rwt",
      "freelens-capi-topology-pending-md-2-v5nqr-m8jxc-g2tpd",
      "freelens-capi-topology-pending-md-3-d9krs-h5qgt-z8ncw",
      "freelens-capi-topology-pending-md-4-t4zdj-k9lhb-r6wsq",
    ].map((name) => healthyAt("v1.36.4", name, "Worker")),
  ],
  "health-check-states": [
    healthy("freelens-capi-health-check-states-control-plane-w7nqd", "Control plane"),
    {
      ...healthy("freelens-capi-health-check-states-alone", "Worker"),
      node: { text: "freelens-capi-health-check-states-alone", gone: true },
      condition: "Unhealthy",
      activities: ["Provisioning", "Remediating"],
      atCapture: ["Remediating"],
    },
    healthy("freelens-capi-health-check-states-workers-bk4zt", "Worker"),
    {
      ...healthy("freelens-capi-health-check-states-workers-c7fpx", "Worker"),
      condition: "Unhealthy",
      activities: ["Provisioning", "Remediating"],
      atCapture: ["Remediating"],
    },
    {
      ...healthy("freelens-capi-health-check-states-workers-g5rnd", "Worker"),
      condition: "Unhealthy",
      activities: ["Provisioning"],
      atCapture: ["Idle"],
    },
    healthy("freelens-capi-health-check-states-workers-h8wqj", "Worker"),
    healthy("freelens-capi-health-check-states-workers-j2vmc", "Worker"),
    {
      ...healthy("freelens-capi-health-check-states-workers-l6tkd", "Worker"),
      node: { text: "N/A", gone: false },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
    {
      ...healthy("freelens-capi-health-check-states-workers-m9xhs", "Worker"),
      condition: "Unhealthy",
      activities: ["Provisioning"],
      atCapture: ["Idle"],
    },
    {
      ...healthy("freelens-capi-health-check-states-workers-n4bgw", "Worker"),
      condition: "N/A",
      activities: ["Deleting"],
      // The stages and the two Pods as those of the draining Machine of `machine-states`.
      stages: {
        "pre-drain": "did not run",
        drain: "in progress",
        volumes: "not yet",
        "pre-terminate": "not yet",
        infrastructure: "not yet",
        bootstrap: "not yet",
        node: "not yet",
      },
      drainLines: 2,
    },
    healthy("freelens-capi-health-check-states-workers-p7ldz", "Worker"),
    {
      ...healthy("freelens-capi-health-check-states-workers-q3cyr", "Worker"),
      node: { text: "N/A", gone: false },
      condition: "Unknown",
      activities: ["Provisioning"],
    },
    healthy("freelens-capi-health-check-states-workers-r5snk", "Worker"),
  ],
};

// The Status of each row of `EXPECTED_MACHINES`, by its state and the name of its Machine, written by hand: the headline
// of its `Ready` (SPEC-0008, "The list", Status; SPEC-0004, P11), the reason `Ready` of a Machine that is, else the
// first line of the message of `Ready` with the first line under it that has words, as the files of the sets write
// them, none of which carries a time that the apply moves. It stands apart from the rows, which the unit cases of the
// page compare whole with the cells that they read.
const READY = "Ready";

// The words of a Machine that joins its Cluster, as its provider writes them, with the commands of its bootstrap that
// have run.
const joining = (done: string) =>
  `InfrastructureReady: BootstrapCompleted: Running boostrap command [ /bin/sh -c echo started > /run/cluster-api/capd.bootstrap.started && kubeadm join --ignore-preflight-errors=SystemVerification,Swap,FileContent--proc-sys-net-bridge-bridge-nf-call-iptables --config /run/kubeadm/kubeadm-join-config.yaml  && echo success > /run/cluster-api/bootstrap-success.complete ] (${done})`;

export const EXPECTED_STATUSES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "bootstrap-content": {
    "freelens-capi-bootstrap-content-control-plane-n4k7d": READY,
    // The error of the bootstrap provider, which names the path of a file: whole with its mark until SPEC-0014, P12,
    // which cuts it after "Failed to prepare spec.files". The line above it, `DataSecretAvailable:`, has no words.
    "freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt": String.raw`BootstrapConfigReady: Failed to prepare spec.files: failed to render templates: failed to execute template for file "/etc/never-shown-md-file-path\n": template: /etc/never-shown-md-file-path`,
    "freelens-capi-bootstrap-content-worker-1":
      "BootstrapConfigReady: DataSecretAvailable: Waiting for Cluster control plane to be initialized",
  },
  "control-plane-external-etcd": {
    "freelens-capi-control-plane-external-etcd-v6d2s-b8q4n": READY,
  },
  "ip-addresses": {
    "freelens-capi-ip-addresses-control-plane-q7m4t": READY,
  },
  "control-plane-remediating": {
    "freelens-capi-control-plane-remediating-r8m2q-c4w7d": READY,
    "freelens-capi-control-plane-remediating-r8m2q-f2n9s": READY,
    "freelens-capi-control-plane-remediating-r8m2q-v5j8k": "HealthCheckSucceeded: Health check failed:",
  },
  "control-plane-single": {
    "freelens-capi-control-plane-single-k4n7w-p9r2t": "HealthCheckSucceeded: Health check failed:",
  },
  healthy: {
    "freelens-capi-healthy-d2lgq-zqlcx": READY,
    "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg": READY,
    "freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9": READY,
  },
  "machine-without-node": {
    "freelens-capi-without-node-glvg7-tjzjx": READY,
    "freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn": READY,
    "freelens-capi-without-node-without-node-h5zrd":
      "NodeHealthy: Waiting for a Node with spec.providerID docker:////freelens-capi-without-node-without-node-h5zrd to exist",
  },
  provisioning: {
    // The words of the message of its set, as its provider wrote them.
    "freelens-capi-provisioning-5cqww-6fcc7":
      "InfrastructureReady: BootstrapCompleted: Running boostrap command [ /bin/sh -c sleep 150 ] (33 of 34)",
    "freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp":
      "BootstrapConfigReady: DataSecretAvailable: Waiting for Cluster control plane to be initialized",
  },
  deleting: {
    "freelens-capi-deleting-4kcdh-cgs69": READY,
    "freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw":
      "Deleting: Machine deletion in progress, stage: WaitingForPreTerminateHook",
  },
  [MACHINE_STATES.state]: {
    [MACHINE_STATES.machines.certificatesSoon]: READY,
    [MACHINE_STATES.machines.certificatesExpired]: READY,
    [MACHINE_STATES.machines.outdated]: READY,
    [MACHINE_STATES.machines.draining]: "Deleting: Machine deletion in progress, stage: DrainingNode",
    [MACHINE_STATES.machines.nodeGone]:
      `NodeHealthy: Node ${MACHINE_STATES.machines.nodeGone} has been deleted while the Machine still exists`,
  },
  // Every Machine of the set of SPEC-0009, P14 `Ready`, the rollouts of two of its MachineDeployments replacing none.
  "rollout-states": {
    "freelens-capi-rollout-states-control-plane-87dw4": READY,
    "freelens-capi-rollout-states-on-delete-wrd8d-44cgs": READY,
    "freelens-capi-rollout-states-on-delete-wrd8d-dfvcj": READY,
    "freelens-capi-rollout-states-paused-jvgt4-xsd57": READY,
    "freelens-capi-rollout-states-percentages-6zn7d-l6bqz": READY,
    "freelens-capi-rollout-states-percentages-6zn7d-ps7t6": READY,
  },
  // The sets of SPEC-0012, P15: every Machine `Ready` but the two that join their Cluster and the one that drains.
  "topology-states": {
    "freelens-capi-topology-states-7wq2k-m9tgf": READY,
    "freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b": READY,
    "freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp": joining("8 of 8"),
    "freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz": READY,
    "worker-5tmpgw": READY,
    "worker-k9djxr": "Deleting: Machine deletion in progress, stage: DrainingNode",
  },
  "topology-shared-class": {
    "freelens-capi-topology-shared-class-b6njv-l4zhm": READY,
    "freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx-2gwkr": READY,
  },
  "topology-failed": {
    "freelens-capi-topology-failed-tlqr9-6l74g": READY,
    "freelens-capi-topology-failed-md-0-8f9bq-p6hf4-sm95z": READY,
  },
  "topology-hook-blocked": {
    "freelens-capi-topology-hook-blocked-tgp7l-nzf4v": READY,
    "freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj": READY,
  },
  "topology-deferred": {
    "freelens-capi-topology-deferred-n4wzk-7bvcm": READY,
    "freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr": READY,
    "freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc": READY,
    "freelens-capi-topology-deferred-md-2-r9gpz-l7csb-d4whv": READY,
  },
  "topology-pending": {
    "freelens-capi-topology-pending-w9tbc-h7qnf": joining("33 of 33"),
    "freelens-capi-topology-pending-w9tbc-k2mzt": READY,
    "freelens-capi-topology-pending-md-0-j8xwd-r5vcl-b9gnp": READY,
    "freelens-capi-topology-pending-md-1-q2lpv-n7dbj-x4rwt": READY,
    "freelens-capi-topology-pending-md-2-v5nqr-m8jxc-g2tpd": READY,
    "freelens-capi-topology-pending-md-3-d9krs-h5qgt-z8ncw": READY,
    "freelens-capi-topology-pending-md-4-t4zdj-k9lhb-r6wsq": READY,
  },
  // The set of SPEC-0013, P14: the first words of the Node of each Machine that has a fault there, before those of its
  // health check, and those of the check on the one that is annotated, whose Node is ready.
  "health-check-states": {
    "freelens-capi-health-check-states-control-plane-w7nqd": READY,
    "freelens-capi-health-check-states-alone":
      "NodeHealthy: Node freelens-capi-health-check-states-alone has been deleted while the Machine still exists",
    "freelens-capi-health-check-states-workers-bk4zt": READY,
    "freelens-capi-health-check-states-workers-c7fpx":
      "NodeHealthy: Node.AllConditions: Kubelet stopped posting node status.",
    "freelens-capi-health-check-states-workers-g5rnd":
      "NodeHealthy: Node.Ready: container runtime network not ready: NetworkReady=false reason:NetworkPluginNotReady message:Network plugin returns error: cni plugin not initialized",
    "freelens-capi-health-check-states-workers-h8wqj": READY,
    "freelens-capi-health-check-states-workers-j2vmc": READY,
    "freelens-capi-health-check-states-workers-l6tkd":
      "NodeHealthy: Waiting for a Node with spec.providerID docker:////freelens-capi-health-check-states-workers-l6tkd to exist",
    "freelens-capi-health-check-states-workers-m9xhs":
      "HealthCheckSucceeded: Health check failed: marked for remediation via cluster.x-k8s.io/remediate-machine annotation",
    "freelens-capi-health-check-states-workers-n4bgw": "Deleting: Machine deletion in progress, stage: DrainingNode",
    "freelens-capi-health-check-states-workers-p7ldz": READY,
    "freelens-capi-health-check-states-workers-q3cyr":
      "NodeHealthy: Waiting for a Node with spec.providerID docker:////freelens-capi-health-check-states-workers-q3cyr to exist",
    "freelens-capi-health-check-states-workers-r5snk": READY,
  },
};

// The Machines of every set that holds some, 103 of 37 sets, each `<namespace>/<name>`, in the default order of the
// list (P3): by the Cluster that the Machine names, then the Role, the control plane first, then the name.
export const DEFAULT_ORDER: readonly string[] = [
  "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content-control-plane-n4k7d",
  "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt",
  "freelens-capi-bootstrap-content/freelens-capi-bootstrap-content-worker-1",
  "freelens-capi-control-plane-external-etcd/freelens-capi-control-plane-external-etcd-v6d2s-b8q4n",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q-c4w7d",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q-f2n9s",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q-v5j8k",
  "freelens-capi-control-plane-single/freelens-capi-control-plane-single-k4n7w-p9r2t",
  "freelens-capi-deleting/freelens-capi-deleting-4kcdh-cgs69",
  "freelens-capi-deleting/freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-control-plane-w7nqd",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-alone",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-bk4zt",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-c7fpx",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-g5rnd",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-h8wqj",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-j2vmc",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-l6tkd",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-m9xhs",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-n4bgw",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-p7ldz",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-q3cyr",
  "freelens-capi-health-check-states/freelens-capi-health-check-states-workers-r5snk",
  "freelens-capi-healthy/freelens-capi-healthy-d2lgq-zqlcx",
  "freelens-capi-healthy/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
  "freelens-capi-healthy/freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
  "freelens-capi-ip-addresses/freelens-capi-ip-addresses-control-plane-q7m4t",
  "freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss",
  "freelens-capi-kamaji-not-ready/freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6",
  "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused-md-0-tdm64-zjcm4",
  "freelens-capi-kamaji-scaling/freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp",
  "freelens-capi-kamaji-sleeping/freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7",
  "freelens-capi-kamaji-upgrading/freelens-capi-kamaji-upgrading-md-0-s75j7-bv944",
  "freelens-capi-kamaji-version-refused/freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f",
  "freelens-capi-machine-pools/freelens-capi-machine-pools-ft5nz-q58rs",
  "freelens-capi-machine-pools/worker-bpnyd0",
  "freelens-capi-machine-states/freelens-capi-machine-states-x7k2p-s2dzf",
  "freelens-capi-machine-states/freelens-capi-machine-states-x7k2p-x5pdq",
  "freelens-capi-machine-states/freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz",
  "freelens-capi-machine-states/freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw",
  "freelens-capi-machine-states/freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx",
  "freelens-capi-no-status/freelens-capi-no-status-machine-0",
  "freelens-capi-paused/freelens-capi-paused-q6kg9-lsjbh",
  "freelens-capi-paused/freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm",
  "freelens-capi-pool-states/freelens-capi-pool-states-ft5nz-q58rs",
  "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines-ft5nz-q58rs",
  "freelens-capi-provisioning/freelens-capi-provisioning-5cqww-6fcc7",
  "freelens-capi-provisioning/freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp",
  "freelens-capi-remediation/freelens-capi-remediation-glx8b-42wn2",
  "freelens-capi-remediation/freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq",
  "freelens-capi-remediation/freelens-capi-remediation-md-0-qrjs5-t4crs-bd642",
  "freelens-capi-rolling-out/freelens-capi-rolling-out-hsfpd-87hrn",
  "freelens-capi-rolling-out/freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n",
  "freelens-capi-rolling-out/freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc",
  "freelens-capi-rolling-out/freelens-capi-rolling-out-md-0-t96dp-xkg62-tfl6d",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-control-plane-87dw4",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-on-delete-wrd8d-44cgs",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-on-delete-wrd8d-dfvcj",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-paused-jvgt4-xsd57",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-percentages-6zn7d-l6bqz",
  "freelens-capi-rollout-states/freelens-capi-rollout-states-percentages-6zn7d-ps7t6",
  "freelens-capi-scaling-down/freelens-capi-scaling-down-z8tnq-pk8s5",
  "freelens-capi-scaling-down/freelens-capi-scaling-down-md-0-97cl7-8p6v4-lt8mz",
  "freelens-capi-scaling-down/freelens-capi-scaling-down-md-0-97cl7-8p6v4-p7958",
  "freelens-capi-scaling-up/freelens-capi-scaling-up-dzqt7-kr7ml",
  "freelens-capi-scaling-up/freelens-capi-scaling-up-dzqt7-ph4fc",
  "freelens-capi-scaling-up/freelens-capi-scaling-up-md-0-474jl-xnzdc-6lj5x",
  "freelens-capi-scaling-up/freelens-capi-scaling-up-md-0-474jl-xnzdc-gtgbd",
  "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held-jr7rd-gztx4",
  "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held-jr7rd-phjh4",
  "freelens-capi-scaling-up-held/freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn-7zkkm",
  "freelens-capi-topology-deferred/freelens-capi-topology-deferred-n4wzk-7bvcm",
  "freelens-capi-topology-deferred/freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr",
  "freelens-capi-topology-deferred/freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc",
  "freelens-capi-topology-deferred/freelens-capi-topology-deferred-md-2-r9gpz-l7csb-d4whv",
  "freelens-capi-topology-failed/freelens-capi-topology-failed-tlqr9-6l74g",
  "freelens-capi-topology-failed/freelens-capi-topology-failed-md-0-8f9bq-p6hf4-sm95z",
  "freelens-capi-topology-hook-blocked/freelens-capi-topology-hook-blocked-tgp7l-nzf4v",
  "freelens-capi-topology-hook-blocked/freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-w9tbc-h7qnf",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-w9tbc-k2mzt",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-md-0-j8xwd-r5vcl-b9gnp",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-md-1-q2lpv-n7dbj-x4rwt",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-md-2-v5nqr-m8jxc-g2tpd",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-md-3-d9krs-h5qgt-z8ncw",
  "freelens-capi-topology-pending/freelens-capi-topology-pending-md-4-t4zdj-k9lhb-r6wsq",
  "freelens-capi-topology-shared-class/freelens-capi-topology-shared-class-b6njv-l4zhm",
  "freelens-capi-topology-shared-class/freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx-2gwkr",
  "freelens-capi-topology-states/freelens-capi-topology-states-7wq2k-m9tgf",
  "freelens-capi-topology-states/freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b",
  "freelens-capi-topology-states/freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp",
  "freelens-capi-topology-states/freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz",
  "freelens-capi-topology-states/worker-5tmpgw",
  "freelens-capi-topology-states/worker-k9djxr",
  "freelens-capi-upgrading/freelens-capi-upgrading-52g8b-2xtlv",
  "freelens-capi-upgrading/freelens-capi-upgrading-52g8b-xr8w4",
  "freelens-capi-upgrading/freelens-capi-upgrading-md-0-82krw-g5cdv-zqqm9",
  "freelens-capi-without-node/freelens-capi-without-node-glvg7-tjzjx",
  "freelens-capi-without-node/freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn",
  "freelens-capi-without-node/freelens-capi-without-node-without-node-h5zrd",
  "freelens-capi-without-topology/freelens-capi-without-topology-control-plane-jxdks",
  "freelens-capi-without-topology/freelens-capi-without-topology-md-0-rpwxk-hghvs",
  "freelens-capi-without-topology/freelens-capi-without-topology-md-0-rpwxk-mts4f",
];
