// What the list of the Machines shows of the fixtures (SPEC-0008, "Tests", "In Freelens, on the definitions and the
// fixtures"; P3, P4, P9), written by hand from the sets and from the rules of SPEC-0003 and of SPEC-0008, and never
// computed by the code that it tests, so that a defect of that code cannot write its own expectation:
// `test/machine-expectations.test.ts` checks each against what the model and the cells give the files of the sets, as
// `tree-expectations.ts` and `overview-expectations.ts` are checked, so that a session that does not find them in the
// page finds a fault of the page.
//
// It holds what the list shows. What the details of a Machine show of the set of P9, the stages of its deletion, the
// tone of the time left of its certificates and its sections, joins it with the details themselves.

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
// closed set of SPEC-0003. The words hold for the 25 minutes after the apply of the fixtures within which a session
// reads them (SPEC-0028, "Notes and deviations"); the tones that a threshold moves within them are those of
// `activityTones` and `IN_FLIGHT` of `tree-expectations.ts`.
export interface ExpectedMachine {
  readonly name: string;
  readonly role: "Control plane" | "Worker";
  readonly node: { readonly text: string; readonly gone: boolean };
  readonly version: { readonly text: string; readonly mark?: "Updating" | "Not up to date" };
  readonly condition: string;
  readonly activities: readonly string[];
}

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
export const EXPECTED_MACHINES: Readonly<Record<string, readonly ExpectedMachine[]>> = {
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
    },
  ],
  [MACHINE_STATES.state]: [
    {
      ...healthy(MACHINE_STATES.machines.certificatesSoon, "Control plane"),
      version: { text: KUBERNETES, mark: "Not up to date" },
    },
    {
      ...healthy(MACHINE_STATES.machines.certificatesExpired, "Control plane"),
      version: { text: KUBERNETES, mark: "Not up to date" },
    },
    {
      ...healthy(MACHINE_STATES.machines.outdated, "Worker"),
      version: { text: `wanted ${KUBERNETES}, reported v1.36.4`, mark: "Updating" },
    },
    {
      ...healthy(MACHINE_STATES.machines.draining, "Worker"),
      condition: "N/A",
      activities: ["Deleting"],
    },
    {
      ...healthy(MACHINE_STATES.machines.nodeGone, "Worker"),
      node: { text: MACHINE_STATES.machines.nodeGone, gone: true },
      condition: "Unhealthy",
      activities: ["Provisioning"],
    },
  ],
};

// The Machines of every set that holds some, 51 of 23 sets, each `<namespace>/<name>`, in the default order of the
// list (P3): by the Cluster that the Machine names, then the Role, the control plane first, then the name.
export const DEFAULT_ORDER: readonly string[] = [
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
