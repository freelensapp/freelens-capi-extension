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

// The rows of the sets whose Machines the session opens, by state, each set in the default order of the list. By the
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
export const EXPECTED_MACHINES: Readonly<Record<string, readonly ExpectedMachine[]>> = {
  "control-plane-external-etcd": [healthy("freelens-capi-control-plane-external-etcd-v6d2s-b8q4n", "Control plane")],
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
};

// The Status of each row of `EXPECTED_MACHINES`, by its state and the name of its Machine, written by hand: the headline
// of its `Ready` (SPEC-0008, "The list", Status; SPEC-0004, P11), the reason `Ready` of a Machine that is, else the
// first line of the message of `Ready` with the first line under it that has words, as the files of the sets write
// them, none of which carries a time that the apply moves. It stands apart from the rows, which the unit cases of the
// page compare whole with the cells that they read.
const READY = "Ready";

export const EXPECTED_STATUSES: Readonly<Record<string, Readonly<Record<string, string>>>> = {
  "control-plane-external-etcd": {
    "freelens-capi-control-plane-external-etcd-v6d2s-b8q4n": READY,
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
};

// The Machines of every set that holds some, 62 of 27 sets, each `<namespace>/<name>`, in the default order of the
// list (P3): by the Cluster that the Machine names, then the Role, the control plane first, then the name.
export const DEFAULT_ORDER: readonly string[] = [
  "freelens-capi-control-plane-external-etcd/freelens-capi-control-plane-external-etcd-v6d2s-b8q4n",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q-c4w7d",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q-f2n9s",
  "freelens-capi-control-plane-remediating/freelens-capi-control-plane-remediating-r8m2q-v5j8k",
  "freelens-capi-control-plane-single/freelens-capi-control-plane-single-k4n7w-p9r2t",
  "freelens-capi-deleting/freelens-capi-deleting-4kcdh-cgs69",
  "freelens-capi-deleting/freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw",
  "freelens-capi-healthy/freelens-capi-healthy-d2lgq-zqlcx",
  "freelens-capi-healthy/freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
  "freelens-capi-healthy/freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
  "freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss",
  "freelens-capi-kamaji-not-ready/freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6",
  "freelens-capi-kamaji-paused/freelens-capi-kamaji-paused-md-0-tdm64-zjcm4",
  "freelens-capi-kamaji-scaling/freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp",
  "freelens-capi-kamaji-sleeping/freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7",
  "freelens-capi-kamaji-upgrading/freelens-capi-kamaji-upgrading-md-0-s75j7-bv944",
  "freelens-capi-kamaji-version-refused/freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f",
  "freelens-capi-machine-pools/freelens-capi-machine-pools-xcx9m-m5lvm",
  "freelens-capi-machine-pools/worker-c6khcq",
  "freelens-capi-machine-states/freelens-capi-machine-states-x7k2p-s2dzf",
  "freelens-capi-machine-states/freelens-capi-machine-states-x7k2p-x5pdq",
  "freelens-capi-machine-states/freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz",
  "freelens-capi-machine-states/freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw",
  "freelens-capi-machine-states/freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx",
  "freelens-capi-no-status/freelens-capi-no-status-machine-0",
  "freelens-capi-paused/freelens-capi-paused-q6kg9-lsjbh",
  "freelens-capi-paused/freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm",
  "freelens-capi-pool-without-machines/freelens-capi-pool-without-machines-xcx9m-m5lvm",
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
