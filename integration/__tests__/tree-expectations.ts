// The expected trees of the Clusters of the fixtures of SPEC-0002 (SPEC-0005, "Tests", "Unit"), written by hand from
// the sets and never computed by the code that they test, so that a defect of that code cannot write its own
// expectation. The unit tests of the tree and the session of the tree in Freelens both read them, as
// `restricted-access.ts` serves both its unit test and its session.
//
// Each tree is an outline, one row for each node, indented by two spaces for each level under the Cluster:
//
// - an object: its kind and its name, then, for an object of a provider, its role in the words of SPEC-0003 in
//   parentheses;
// - a row made from a reference whose object the tree does not find, or cannot read: the same, then `[not found]` or
//   `[not read]`;
// - a virtual node: its words, `Control plane`, `Workers`, `Templates`, `Add-ons`, `Health checks`, `Other objects`;
// - the node of a kind that cannot be read: the noun of its kind and `[not read]`;
// - a resource of a ClusterResourceSet: its kind and its name, then how the binding of the Cluster records it,
//   `[applied]`, `[not applied]`, `[in no binding]`, or `[not read]` when the bindings cannot be read.
//
// The claim of the set `no-status` names its Cluster in `spec.clusterName`, as the dry run that captures the set writes
// it (SPEC-0005, P21), so its tree holds the claim and its IPAddress, under Other objects, since the claim has no owner.
// Of the claims of the set `ip-addresses` (SPEC-0015, P15), the two that their infrastructure machine controls are
// under it, and every other that names the Cluster, in that field or by its label, under Other objects; the claim
// whose Cluster is not there, the one that names none, the address whose claim is not there and the pools are in no
// tree (SPEC-0005, P8).
//
// Beside the trees, what the sessions of the tree in Freelens read, written the same way (SPEC-0005, "Tests", "In
// Freelens", "With a restricted identity"): the marks of step 1, the expansion at first and the counts of step 2, the
// searches of step 7, the writes of step 6 and the counts after each, and the trees of the restricted cases 6 to 9.
// `test/tree-expectations.test.ts` checks each against what the model and the tree give the fixtures, so that a session
// that does not find them in the page finds a fault of the page.

// The words of the row Tenant of a KamajiControlPlane while the Kamaji extension is not enabled (SPEC-0028, P17), which
// the sessions that install no Kamaji extension read in the details of the Cluster of `kamaji-healthy` and of the node
// of its control plane, and the session of the two extensions together while it holds that extension disabled.
export const TENANT_NOT_ENABLED =
  "Its tenant shows in the Kamaji extension, @freelensapp/kamaji-extension, which is not enabled here. The Extensions page of Freelens installs and enables it.";

// The namespace and the name of the Cluster of each state (docs/development/TESTING.md, "The fixtures").
export const TREE_CLUSTERS: Readonly<Record<string, string>> = {
  "bootstrap-content": "freelens-capi-bootstrap-content",
  deleting: "freelens-capi-deleting",
  "health-check-states": "freelens-capi-health-check-states",
  healthy: "freelens-capi-healthy",
  "machine-pool-without-machines": "freelens-capi-pool-without-machines",
  "machine-pool-states": "freelens-capi-pool-states",
  "machine-pools": "freelens-capi-machine-pools",
  "machine-states": "freelens-capi-machine-states",
  "control-plane-remediating": "freelens-capi-control-plane-remediating",
  "control-plane-single": "freelens-capi-control-plane-single",
  "control-plane-external-etcd": "freelens-capi-control-plane-external-etcd",
  "kamaji-deleting": "freelens-capi-kamaji-deleting",
  "kamaji-healthy": "freelens-capi-kamaji-healthy",
  "kamaji-not-ready": "freelens-capi-kamaji-not-ready",
  "kamaji-paused": "freelens-capi-kamaji-paused",
  "kamaji-provisioning": "freelens-capi-kamaji-provisioning",
  "kamaji-scaling": "freelens-capi-kamaji-scaling",
  "kamaji-sleeping": "freelens-capi-kamaji-sleeping",
  "kamaji-upgrading": "freelens-capi-kamaji-upgrading",
  "kamaji-version-refused": "freelens-capi-kamaji-version-refused",
  "machine-without-node": "freelens-capi-without-node",
  "ip-addresses": "freelens-capi-ip-addresses",
  "no-status": "freelens-capi-no-status",
  paused: "freelens-capi-paused",
  provisioning: "freelens-capi-provisioning",
  remediation: "freelens-capi-remediation",
  "rolling-out": "freelens-capi-rolling-out",
  "rollout-states": "freelens-capi-rollout-states",
  "scaling-down": "freelens-capi-scaling-down",
  "scaling-up": "freelens-capi-scaling-up",
  "scaling-up-held": "freelens-capi-scaling-up-held",
  "topology-deferred": "freelens-capi-topology-deferred",
  "topology-failed": "freelens-capi-topology-failed",
  "topology-hook-blocked": "freelens-capi-topology-hook-blocked",
  "topology-pending": "freelens-capi-topology-pending",
  "topology-shared-class": "freelens-capi-topology-shared-class",
  "topology-states": "freelens-capi-topology-states",
  upgrading: "freelens-capi-upgrading",
  "without-topology": "freelens-capi-without-topology",
};

export const EXPECTED_TREES: Readonly<Record<string, string>> = {
  deleting: `
Cluster freelens-capi-deleting
  DevCluster freelens-capi-deleting-n2jlv (infrastructure cluster)
  KubeadmControlPlane freelens-capi-deleting-4kcdh
    Machine freelens-capi-deleting-4kcdh-cgs69
      DevMachine freelens-capi-deleting-4kcdh-cgs69 (infrastructure machine)
      KubeadmConfig freelens-capi-deleting-4kcdh-cgs69
    Templates
      DevMachineTemplate freelens-capi-deleting-bfsnx (template)
  Workers
    MachineDeployment freelens-capi-deleting-md-0-8dcql
      MachineSet freelens-capi-deleting-md-0-8dcql-vp49h
        Machine freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw
          DevMachine freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw (infrastructure machine)
          KubeadmConfig freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw
      Templates
        DevMachineTemplate freelens-capi-deleting-md-0-gq8t7 (template) [not found]
        KubeadmConfigTemplate freelens-capi-deleting-md-0-nddmd [not found]
  ClusterClass quick-start
  Health checks
    MachineHealthCheck freelens-capi-deleting-4kcdh
`,
  healthy: `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
    Machine freelens-capi-healthy-d2lgq-zqlcx
      DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine)
      KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx
    Templates
      DevMachineTemplate freelens-capi-healthy-rclml (template)
  Workers
    MachineDeployment freelens-capi-healthy-md-0-m9x7h
      MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-healthy
  Health checks
    MachineHealthCheck freelens-capi-healthy-d2lgq
    MachineHealthCheck freelens-capi-healthy-md-0-m9x7h
`,
  // The set of SPEC-0008, P9, written by hand from `healthy`: a second control plane Machine and a third worker, and no
  // node of the health checks, which the topology of its Cluster turns off.
  "machine-states": `
Cluster freelens-capi-machine-states
  DevCluster freelens-capi-machine-states-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-machine-states-x7k2p
    Machine freelens-capi-machine-states-x7k2p-s2dzf
      DevMachine freelens-capi-machine-states-x7k2p-s2dzf (infrastructure machine)
      KubeadmConfig freelens-capi-machine-states-x7k2p-s2dzf
    Machine freelens-capi-machine-states-x7k2p-x5pdq
      DevMachine freelens-capi-machine-states-x7k2p-x5pdq (infrastructure machine)
      KubeadmConfig freelens-capi-machine-states-x7k2p-x5pdq
    Templates
      DevMachineTemplate freelens-capi-machine-states-rclml (template)
  Workers
    MachineDeployment freelens-capi-machine-states-md-0-h6t4w
      MachineSet freelens-capi-machine-states-md-0-h6t4w-n8vkb
        Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz
          DevMachine freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz (infrastructure machine)
          KubeadmConfig freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz
        Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw
          DevMachine freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw (infrastructure machine)
          KubeadmConfig freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw
        Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx
          DevMachine freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx (infrastructure machine)
          KubeadmConfig freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx
      Templates
        DevMachineTemplate freelens-capi-machine-states-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-machine-states-md-0-2wh2v
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-machine-states
`,
  // The sets of SPEC-0011, P16, written by hand from `healthy`: a control plane and its Machines, with no workers,
  // the class of their own and the health check of the control plane.
  "control-plane-remediating": `
Cluster freelens-capi-control-plane-remediating
  DevCluster freelens-capi-control-plane-remediating-t6h4n (infrastructure cluster)
  KubeadmControlPlane freelens-capi-control-plane-remediating-r8m2q
    Machine freelens-capi-control-plane-remediating-r8m2q-c4w7d
      DevMachine freelens-capi-control-plane-remediating-r8m2q-c4w7d (infrastructure machine)
      KubeadmConfig freelens-capi-control-plane-remediating-r8m2q-c4w7d
    Machine freelens-capi-control-plane-remediating-r8m2q-f2n9s
      DevMachine freelens-capi-control-plane-remediating-r8m2q-f2n9s (infrastructure machine)
      KubeadmConfig freelens-capi-control-plane-remediating-r8m2q-f2n9s
    Machine freelens-capi-control-plane-remediating-r8m2q-v5j8k
      DevMachine freelens-capi-control-plane-remediating-r8m2q-v5j8k (infrastructure machine)
      KubeadmConfig freelens-capi-control-plane-remediating-r8m2q-v5j8k
    Templates
      DevMachineTemplate freelens-capi-control-plane-remediating-b9k3x (template)
  ClusterClass freelens-capi-control-plane-remediating
  Health checks
    MachineHealthCheck freelens-capi-control-plane-remediating-r8m2q
`,
  "control-plane-single": `
Cluster freelens-capi-control-plane-single
  DevCluster freelens-capi-control-plane-single-h5v8m (infrastructure cluster)
  KubeadmControlPlane freelens-capi-control-plane-single-k4n7w
    Machine freelens-capi-control-plane-single-k4n7w-p9r2t
      DevMachine freelens-capi-control-plane-single-k4n7w-p9r2t (infrastructure machine)
      KubeadmConfig freelens-capi-control-plane-single-k4n7w-p9r2t
    Templates
      DevMachineTemplate freelens-capi-control-plane-single-w3j6q (template)
  ClusterClass freelens-capi-control-plane-single
  Health checks
    MachineHealthCheck freelens-capi-control-plane-single-k4n7w
`,
  "control-plane-external-etcd": `
Cluster freelens-capi-control-plane-external-etcd
  DevCluster freelens-capi-control-plane-external-etcd-m2x9k (infrastructure cluster)
  KubeadmControlPlane freelens-capi-control-plane-external-etcd-v6d2s
    Machine freelens-capi-control-plane-external-etcd-v6d2s-b8q4n
      DevMachine freelens-capi-control-plane-external-etcd-v6d2s-b8q4n (infrastructure machine)
      KubeadmConfig freelens-capi-control-plane-external-etcd-v6d2s-b8q4n
    Templates
      DevMachineTemplate freelens-capi-control-plane-external-etcd-t7c3f (template)
  ClusterClass freelens-capi-control-plane-external-etcd
  Health checks
    MachineHealthCheck freelens-capi-control-plane-external-etcd-v6d2s
`,
  // The Kamaji sets of SPEC-0028: the KamajiControlPlane a leaf, which names no template and makes no Machine, and no
  // node of the TenantControlPlane, an object of Kamaji that no field of the contract names (P13); the workers of a
  // Cluster of Kamaji as those of any Cluster; the Cluster of `kamaji-deleting`, whose worker is gone with its binding,
  // with no Add-ons, its selector applying to no Cluster that is deleting, and the templates of its MachineDeployment
  // named by nothing and labelled with no Cluster.
  "kamaji-deleting": `
Cluster freelens-capi-kamaji-deleting
  DevCluster freelens-capi-kamaji-deleting (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-deleting (control plane)
`,
  "kamaji-healthy": `
Cluster freelens-capi-kamaji-healthy
  DevCluster freelens-capi-kamaji-healthy (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-healthy (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-healthy-md-0
      MachineSet freelens-capi-kamaji-healthy-md-0-7gpjd
        Machine freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss
          DevMachine freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss
      Templates
        DevMachineTemplate freelens-capi-kamaji-healthy-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-healthy-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-healthy
`,
  "kamaji-not-ready": `
Cluster freelens-capi-kamaji-not-ready
  DevCluster freelens-capi-kamaji-not-ready (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-not-ready (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-not-ready-md-0
      MachineSet freelens-capi-kamaji-not-ready-md-0-jnlth
        Machine freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6
          DevMachine freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6 (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6
      Templates
        DevMachineTemplate freelens-capi-kamaji-not-ready-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-not-ready-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-not-ready
`,
  "kamaji-paused": `
Cluster freelens-capi-kamaji-paused
  DevCluster freelens-capi-kamaji-paused (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-paused (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-paused-md-0
      MachineSet freelens-capi-kamaji-paused-md-0-tdm64
        Machine freelens-capi-kamaji-paused-md-0-tdm64-zjcm4
          DevMachine freelens-capi-kamaji-paused-md-0-tdm64-zjcm4 (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-paused-md-0-tdm64-zjcm4
      Templates
        DevMachineTemplate freelens-capi-kamaji-paused-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-paused-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-paused
`,
  "kamaji-provisioning": `
Cluster freelens-capi-kamaji-provisioning
  DevCluster freelens-capi-kamaji-provisioning (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-provisioning (control plane)
`,
  "kamaji-scaling": `
Cluster freelens-capi-kamaji-scaling
  DevCluster freelens-capi-kamaji-scaling (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-scaling (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-scaling-md-0
      MachineSet freelens-capi-kamaji-scaling-md-0-4lkln
        Machine freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp
          DevMachine freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp
      Templates
        DevMachineTemplate freelens-capi-kamaji-scaling-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-scaling-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-scaling
`,
  "kamaji-sleeping": `
Cluster freelens-capi-kamaji-sleeping
  DevCluster freelens-capi-kamaji-sleeping (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-sleeping (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-sleeping-md-0
      MachineSet freelens-capi-kamaji-sleeping-md-0-w82mz
        Machine freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7
          DevMachine freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7 (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7
      Templates
        DevMachineTemplate freelens-capi-kamaji-sleeping-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-sleeping-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-sleeping
`,
  "kamaji-upgrading": `
Cluster freelens-capi-kamaji-upgrading
  DevCluster freelens-capi-kamaji-upgrading (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-upgrading (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-upgrading-md-0
      MachineSet freelens-capi-kamaji-upgrading-md-0-s75j7
        Machine freelens-capi-kamaji-upgrading-md-0-s75j7-bv944
          DevMachine freelens-capi-kamaji-upgrading-md-0-s75j7-bv944 (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-upgrading-md-0-s75j7-bv944
      Templates
        DevMachineTemplate freelens-capi-kamaji-upgrading-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-upgrading-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-upgrading
`,
  "kamaji-version-refused": `
Cluster freelens-capi-kamaji-version-refused
  DevCluster freelens-capi-kamaji-version-refused (infrastructure cluster)
  KamajiControlPlane freelens-capi-kamaji-version-refused (control plane)
  Workers
    MachineDeployment freelens-capi-kamaji-version-refused-md-0
      MachineSet freelens-capi-kamaji-version-refused-md-0-nmk5k
        Machine freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f
          DevMachine freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f (infrastructure machine)
          KubeadmConfig freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f
      Templates
        DevMachineTemplate freelens-capi-kamaji-version-refused-md-0 (template)
        KubeadmConfigTemplate freelens-capi-kamaji-version-refused-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-kamaji-version-refused
`,
  "machine-pool-without-machines": `
Cluster freelens-capi-pool-without-machines
  DevCluster freelens-capi-pool-without-machines-vx8j6 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-pool-without-machines-ft5nz
    Machine freelens-capi-pool-without-machines-ft5nz-q58rs
      DevMachine freelens-capi-pool-without-machines-ft5nz-q58rs (infrastructure machine)
      KubeadmConfig freelens-capi-pool-without-machines-ft5nz-q58rs
    Templates
      DevMachineTemplate freelens-capi-pool-without-machines-swslf (template)
  Workers
    MachinePool freelens-capi-pool-without-machines-mp-0-th24z
      DevMachinePool freelens-capi-pool-without-machines-mp-0-j85p6 (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-without-machines-mp-0-p8zd8
  ClusterClass quick-start
  Health checks
    MachineHealthCheck freelens-capi-pool-without-machines-ft5nz
`,
  // The set of SPEC-0010, P12: its eight MachinePools by name, none with a Machine, each over its infrastructure pool
  // and its KubeadmConfig, but the one whose bootstrap data is a Secret of a user, which is no node.
  "machine-pool-states": `
Cluster freelens-capi-pool-states
  DevCluster freelens-capi-pool-states-vx8j6 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-pool-states-ft5nz
    Machine freelens-capi-pool-states-ft5nz-q58rs
      DevMachine freelens-capi-pool-states-ft5nz-q58rs (infrastructure machine)
      KubeadmConfig freelens-capi-pool-states-ft5nz-q58rs
    Templates
      DevMachineTemplate freelens-capi-pool-states-swslf (template)
  Workers
    MachinePool freelens-capi-pool-states-autoscaled
      DevMachinePool freelens-capi-pool-states-autoscaled (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-autoscaled
    MachinePool freelens-capi-pool-states-many
      DevMachinePool freelens-capi-pool-states-many (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-many
    MachinePool freelens-capi-pool-states-no-machine-yet
      DevMachinePool freelens-capi-pool-states-no-machine-yet (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-no-machine-yet
    MachinePool freelens-capi-pool-states-paused
      DevMachinePool freelens-capi-pool-states-paused (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-paused
    MachinePool freelens-capi-pool-states-provisioning
      DevMachinePool freelens-capi-pool-states-provisioning (infrastructure machine pool)
    MachinePool freelens-capi-pool-states-removed-w4f6j
      DevMachinePool freelens-capi-pool-states-removed-6gvc5 (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-removed-2l4nb
    MachinePool freelens-capi-pool-states-scaling-up-k7v2m
      DevMachinePool freelens-capi-pool-states-scaling-up-rtlhp (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-scaling-up-b5bkp
    MachinePool freelens-capi-pool-states-two-versions-b5n8k
      DevMachinePool freelens-capi-pool-states-two-versions-8rsmh (infrastructure machine pool)
      KubeadmConfig freelens-capi-pool-states-two-versions-xcglj
  ClusterClass quick-start
  Health checks
    MachineHealthCheck freelens-capi-pool-states-ft5nz
`,
  "machine-pools": `
Cluster freelens-capi-machine-pools
  DevCluster freelens-capi-machine-pools-vx8j6 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-machine-pools-ft5nz
    Machine freelens-capi-machine-pools-ft5nz-q58rs
      DevMachine freelens-capi-machine-pools-ft5nz-q58rs (infrastructure machine)
      KubeadmConfig freelens-capi-machine-pools-ft5nz-q58rs
    Templates
      DevMachineTemplate freelens-capi-machine-pools-swslf (template)
  Workers
    MachinePool freelens-capi-machine-pools-mp-0-th24z
      DevMachinePool freelens-capi-machine-pools-mp-0-j85p6 (infrastructure machine pool)
      KubeadmConfig freelens-capi-machine-pools-mp-0-p8zd8
      Machine worker-bpnyd0
        DevMachine worker-bpnyd0 (infrastructure machine)
  ClusterClass quick-start
  Health checks
    MachineHealthCheck freelens-capi-machine-pools-ft5nz
`,
  "machine-without-node": `
Cluster freelens-capi-without-node
  DevCluster freelens-capi-without-node-gpbn8 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-without-node-glvg7
    Machine freelens-capi-without-node-glvg7-tjzjx
      DevMachine freelens-capi-without-node-glvg7-tjzjx (infrastructure machine)
      KubeadmConfig freelens-capi-without-node-glvg7-tjzjx
    Templates
      DevMachineTemplate freelens-capi-without-node-klfx5 (template)
  Workers
    MachineDeployment freelens-capi-without-node-md-0-glbqj
      MachineSet freelens-capi-without-node-md-0-glbqj-j9nhm
        Machine freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn
          DevMachine freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn (infrastructure machine)
          KubeadmConfig freelens-capi-without-node-md-0-glbqj-j9nhm-whkkn
      Templates
        DevMachineTemplate freelens-capi-without-node-md-0-4hhsd (template)
        KubeadmConfigTemplate freelens-capi-without-node-md-0-p6vwb
    MachineSet freelens-capi-without-node-without-node
      Machine freelens-capi-without-node-without-node-h5zrd
        DevMachine freelens-capi-without-node-without-node-h5zrd (infrastructure machine)
        KubeadmConfig freelens-capi-without-node-without-node-h5zrd
      Templates
        DevMachineTemplate freelens-capi-without-node-without-node (template)
        KubeadmConfigTemplate freelens-capi-without-node-without-node
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-without-node
  Health checks
    MachineHealthCheck freelens-capi-without-node-glvg7
    MachineHealthCheck freelens-capi-without-node-md-0-glbqj
`,
  "ip-addresses": `
Cluster freelens-capi-ip-addresses
  DevCluster freelens-capi-ip-addresses (infrastructure cluster)
  KubeadmControlPlane freelens-capi-ip-addresses-control-plane
    Machine freelens-capi-ip-addresses-control-plane-q7m4t
      DevMachine freelens-capi-ip-addresses-control-plane-q7m4t (infrastructure machine)
        IPAddressClaim fulfilled
          IPAddress fulfilled
          IPAddress other
        IPAddressClaim fulfilled-v6
          IPAddress fulfilled-v6
      KubeadmConfig freelens-capi-ip-addresses-control-plane-q7m4t
    Templates
      DevMachineTemplate freelens-capi-ip-addresses-control-plane (template)
  Other objects
    IPAddressClaim by-label
    IPAddressClaim deleting
    IPAddressClaim deprecated-ready
    IPAddressClaim exhausted
    IPAddressClaim no-condition
      IPAddress no-condition
    IPAddressClaim no-kind
    IPAddressClaim no-pool
    IPAddressClaim pool-not-ready
    IPAddressClaim waiting
`,
  "no-status": `
Cluster freelens-capi-no-status
  DevCluster freelens-capi-no-status (infrastructure cluster)
  KubeadmControlPlane freelens-capi-no-status-control-plane
    Templates
      DevMachineTemplate freelens-capi-no-status-control-plane (template)
  Workers
    MachineDeployment freelens-capi-no-status-md-0
      Templates
        DevMachineTemplate freelens-capi-no-status-md-0 (template)
        KubeadmConfigTemplate freelens-capi-no-status-md-0
    MachinePool freelens-capi-no-status-mp-0
      DevMachinePool freelens-capi-no-status-mp-0 (infrastructure machine pool)
      KubeadmConfig freelens-capi-no-status-mp-0
  Add-ons
    ClusterResourceSet freelens-capi-no-status
      ConfigMap freelens-capi-no-status-add-on [in no binding]
    ClusterResourceSetBinding freelens-capi-no-status
  Health checks
    MachineHealthCheck freelens-capi-no-status-md-0
  Other objects
    MachineSet freelens-capi-no-status-set
    Machine freelens-capi-no-status-machine-0
      DevMachine freelens-capi-no-status-machine-0 (infrastructure machine)
      KubeadmConfig freelens-capi-no-status-machine-0
    IPAddressClaim freelens-capi-no-status
      IPAddress freelens-capi-no-status
`,
  paused: `
Cluster freelens-capi-paused
  DevCluster freelens-capi-paused-mb7z2 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-paused-q6kg9
    Machine freelens-capi-paused-q6kg9-lsjbh
      DevMachine freelens-capi-paused-q6kg9-lsjbh (infrastructure machine)
      KubeadmConfig freelens-capi-paused-q6kg9-lsjbh
    Templates
      DevMachineTemplate freelens-capi-paused-wfb6c (template)
  Workers
    MachineDeployment freelens-capi-paused-md-0-vzf8f
      MachineSet freelens-capi-paused-md-0-vzf8f-62l5g
        Machine freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm
          DevMachine freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm (infrastructure machine)
          KubeadmConfig freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm
      Templates
        DevMachineTemplate freelens-capi-paused-md-0-j4zdt (template)
        KubeadmConfigTemplate freelens-capi-paused-md-0-vzj4p
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-paused
  Health checks
    MachineHealthCheck freelens-capi-paused-md-0-vzf8f
    MachineHealthCheck freelens-capi-paused-q6kg9
`,
  provisioning: `
Cluster freelens-capi-provisioning
  DevCluster freelens-capi-provisioning-xh87n (infrastructure cluster)
  KubeadmControlPlane freelens-capi-provisioning-5cqww
    Machine freelens-capi-provisioning-5cqww-6fcc7
      DevMachine freelens-capi-provisioning-5cqww-6fcc7 (infrastructure machine)
      KubeadmConfig freelens-capi-provisioning-5cqww-6fcc7
    Templates
      DevMachineTemplate freelens-capi-provisioning-6g5gf (template)
  Workers
    MachineDeployment freelens-capi-provisioning-md-0-5cs96
      MachineSet freelens-capi-provisioning-md-0-5cs96-hbvpm
        Machine freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp
          DevMachine freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp (infrastructure machine)
          KubeadmConfig freelens-capi-provisioning-md-0-5cs96-hbvpm-c26hp
      Templates
        DevMachineTemplate freelens-capi-provisioning-md-0-zljrf (template)
        KubeadmConfigTemplate freelens-capi-provisioning-md-0-j4xt9
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [in no binding]
    ClusterResourceSetBinding freelens-capi-provisioning
  Health checks
    MachineHealthCheck freelens-capi-provisioning-5cqww
    MachineHealthCheck freelens-capi-provisioning-md-0-5cs96
`,
  remediation: `
Cluster freelens-capi-remediation
  DevCluster freelens-capi-remediation-7nlh5 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-remediation-glx8b
    Machine freelens-capi-remediation-glx8b-42wn2
      DevMachine freelens-capi-remediation-glx8b-42wn2 (infrastructure machine)
      KubeadmConfig freelens-capi-remediation-glx8b-42wn2
    Templates
      DevMachineTemplate freelens-capi-remediation-qh2p9 (template)
  Workers
    MachineDeployment freelens-capi-remediation-md-0-qrjs5
      MachineSet freelens-capi-remediation-md-0-qrjs5-t4crs
        Machine freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq
          DevMachine freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq (infrastructure machine)
          KubeadmConfig freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq
        Machine freelens-capi-remediation-md-0-qrjs5-t4crs-bd642
          DevMachine freelens-capi-remediation-md-0-qrjs5-t4crs-bd642 (infrastructure machine)
          KubeadmConfig freelens-capi-remediation-md-0-qrjs5-t4crs-bd642
      Templates
        DevMachineTemplate freelens-capi-remediation-md-0-htkz6 (template)
        KubeadmConfigTemplate freelens-capi-remediation-md-0-vr2sc
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-remediation
  Health checks
    MachineHealthCheck freelens-capi-remediation-glx8b
    MachineHealthCheck freelens-capi-remediation-md-0-qrjs5
`,
  "rolling-out": `
Cluster freelens-capi-rolling-out
  DevCluster freelens-capi-rolling-out-c8hvj (infrastructure cluster)
  KubeadmControlPlane freelens-capi-rolling-out-hsfpd
    Machine freelens-capi-rolling-out-hsfpd-87hrn
      DevMachine freelens-capi-rolling-out-hsfpd-87hrn (infrastructure machine)
      KubeadmConfig freelens-capi-rolling-out-hsfpd-87hrn
    Templates
      DevMachineTemplate freelens-capi-rolling-out-xswzz (template)
  Workers
    MachineDeployment freelens-capi-rolling-out-md-0-t96dp
      MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t
        Machine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
          DevMachine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n (infrastructure machine)
          KubeadmConfig freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
      MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62
        Machine freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc
          DevMachine freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc (infrastructure machine)
          KubeadmConfig freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc
        Machine freelens-capi-rolling-out-md-0-t96dp-xkg62-tfl6d
          DevMachine freelens-capi-rolling-out-md-0-t96dp-xkg62-tfl6d (infrastructure machine)
          KubeadmConfig freelens-capi-rolling-out-md-0-t96dp-xkg62-tfl6d
      Templates
        DevMachineTemplate freelens-capi-rolling-out-md-0-hcxz5 (template)
        KubeadmConfigTemplate freelens-capi-rolling-out-md-0-zq7j4
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-rolling-out
  Health checks
    MachineHealthCheck freelens-capi-rolling-out-hsfpd
    MachineHealthCheck freelens-capi-rolling-out-md-0-t96dp
`,
  "scaling-down": `
Cluster freelens-capi-scaling-down
  DevCluster freelens-capi-scaling-down-8pjvv (infrastructure cluster)
  KubeadmControlPlane freelens-capi-scaling-down-z8tnq
    Machine freelens-capi-scaling-down-z8tnq-pk8s5
      DevMachine freelens-capi-scaling-down-z8tnq-pk8s5 (infrastructure machine)
      KubeadmConfig freelens-capi-scaling-down-z8tnq-pk8s5
    Templates
      DevMachineTemplate freelens-capi-scaling-down-ffn87 (template)
  Workers
    MachineDeployment freelens-capi-scaling-down-md-0-97cl7
      MachineSet freelens-capi-scaling-down-md-0-97cl7-8p6v4
        Machine freelens-capi-scaling-down-md-0-97cl7-8p6v4-lt8mz
          DevMachine freelens-capi-scaling-down-md-0-97cl7-8p6v4-lt8mz (infrastructure machine)
          KubeadmConfig freelens-capi-scaling-down-md-0-97cl7-8p6v4-lt8mz
        Machine freelens-capi-scaling-down-md-0-97cl7-8p6v4-p7958
          DevMachine freelens-capi-scaling-down-md-0-97cl7-8p6v4-p7958 (infrastructure machine)
          KubeadmConfig freelens-capi-scaling-down-md-0-97cl7-8p6v4-p7958
      Templates
        DevMachineTemplate freelens-capi-scaling-down-md-0-wphq4 (template)
        KubeadmConfigTemplate freelens-capi-scaling-down-md-0-dq6kh
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-scaling-down
  Health checks
    MachineHealthCheck freelens-capi-scaling-down-md-0-97cl7
    MachineHealthCheck freelens-capi-scaling-down-z8tnq
`,
  "scaling-up": `
Cluster freelens-capi-scaling-up
  DevCluster freelens-capi-scaling-up-kd6h4 (infrastructure cluster)
  KubeadmControlPlane freelens-capi-scaling-up-dzqt7
    Machine freelens-capi-scaling-up-dzqt7-kr7ml
      DevMachine freelens-capi-scaling-up-dzqt7-kr7ml (infrastructure machine)
      KubeadmConfig freelens-capi-scaling-up-dzqt7-kr7ml
    Machine freelens-capi-scaling-up-dzqt7-ph4fc
      DevMachine freelens-capi-scaling-up-dzqt7-ph4fc (infrastructure machine)
      KubeadmConfig freelens-capi-scaling-up-dzqt7-ph4fc
    Templates
      DevMachineTemplate freelens-capi-scaling-up-bdtvf (template)
  Workers
    MachineDeployment freelens-capi-scaling-up-md-0-474jl
      MachineSet freelens-capi-scaling-up-md-0-474jl-xnzdc
        Machine freelens-capi-scaling-up-md-0-474jl-xnzdc-6lj5x
          DevMachine freelens-capi-scaling-up-md-0-474jl-xnzdc-6lj5x (infrastructure machine)
          KubeadmConfig freelens-capi-scaling-up-md-0-474jl-xnzdc-6lj5x
        Machine freelens-capi-scaling-up-md-0-474jl-xnzdc-gtgbd
          DevMachine freelens-capi-scaling-up-md-0-474jl-xnzdc-gtgbd (infrastructure machine)
          KubeadmConfig freelens-capi-scaling-up-md-0-474jl-xnzdc-gtgbd
      Templates
        DevMachineTemplate freelens-capi-scaling-up-md-0-x9wgf (template)
        KubeadmConfigTemplate freelens-capi-scaling-up-md-0-m25r6
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-scaling-up
  Health checks
    MachineHealthCheck freelens-capi-scaling-up-dzqt7
    MachineHealthCheck freelens-capi-scaling-up-md-0-474jl
`,
  "scaling-up-held": `
Cluster freelens-capi-scaling-up-held
  DevCluster freelens-capi-scaling-up-held-g67tx (infrastructure cluster)
  KubeadmControlPlane freelens-capi-scaling-up-held-jr7rd
    Machine freelens-capi-scaling-up-held-jr7rd-gztx4
      DevMachine freelens-capi-scaling-up-held-jr7rd-gztx4 (infrastructure machine)
      KubeadmConfig freelens-capi-scaling-up-held-jr7rd-gztx4
    Machine freelens-capi-scaling-up-held-jr7rd-phjh4
      DevMachine freelens-capi-scaling-up-held-jr7rd-phjh4 (infrastructure machine)
      KubeadmConfig freelens-capi-scaling-up-held-jr7rd-phjh4
    Templates
      DevMachineTemplate freelens-capi-scaling-up-held-xrhbq (template)
  Workers
    MachineDeployment freelens-capi-scaling-up-held-md-0-fn7vm
      MachineSet freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn
        Machine freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn-7zkkm
          DevMachine freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn-7zkkm (infrastructure machine)
          KubeadmConfig freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn-7zkkm
      Templates
        DevMachineTemplate freelens-capi-scaling-up-held-md-0-26ppv (template)
        KubeadmConfigTemplate freelens-capi-scaling-up-held-md-0-v4g27
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-scaling-up-held
  Health checks
    MachineHealthCheck freelens-capi-scaling-up-held-jr7rd
    MachineHealthCheck freelens-capi-scaling-up-held-md-0-fn7vm
`,
  upgrading: `
Cluster freelens-capi-upgrading
  DevCluster freelens-capi-upgrading-26j2r (infrastructure cluster)
  KubeadmControlPlane freelens-capi-upgrading-52g8b
    Machine freelens-capi-upgrading-52g8b-2xtlv
      DevMachine freelens-capi-upgrading-52g8b-2xtlv (infrastructure machine)
      KubeadmConfig freelens-capi-upgrading-52g8b-2xtlv
    Machine freelens-capi-upgrading-52g8b-xr8w4
      DevMachine freelens-capi-upgrading-52g8b-xr8w4 (infrastructure machine)
      KubeadmConfig freelens-capi-upgrading-52g8b-xr8w4
    Templates
      DevMachineTemplate freelens-capi-upgrading-fv7sr (template)
  Workers
    MachineDeployment freelens-capi-upgrading-md-0-82krw
      MachineSet freelens-capi-upgrading-md-0-82krw-g5cdv
        Machine freelens-capi-upgrading-md-0-82krw-g5cdv-zqqm9
          DevMachine freelens-capi-upgrading-md-0-82krw-g5cdv-zqqm9 (infrastructure machine)
          KubeadmConfig freelens-capi-upgrading-md-0-82krw-g5cdv-zqqm9
      Templates
        DevMachineTemplate freelens-capi-upgrading-md-0-8l4r4 (template)
        KubeadmConfigTemplate freelens-capi-upgrading-md-0-bnc5h
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-upgrading
  Health checks
    MachineHealthCheck freelens-capi-upgrading-52g8b
    MachineHealthCheck freelens-capi-upgrading-md-0-82krw
`,
  "without-topology": `
Cluster freelens-capi-without-topology
  DevCluster freelens-capi-without-topology (infrastructure cluster)
  KubeadmControlPlane freelens-capi-without-topology-control-plane
    Machine freelens-capi-without-topology-control-plane-jxdks
      DevMachine freelens-capi-without-topology-control-plane-jxdks (infrastructure machine)
      KubeadmConfig freelens-capi-without-topology-control-plane-jxdks
    Templates
      DevMachineTemplate freelens-capi-without-topology-control-plane (template)
  Workers
    MachineDeployment freelens-capi-without-topology-md-0
      MachineSet freelens-capi-without-topology-md-0-rpwxk
        Machine freelens-capi-without-topology-md-0-rpwxk-hghvs
          DevMachine freelens-capi-without-topology-md-0-rpwxk-hghvs (infrastructure machine)
          KubeadmConfig freelens-capi-without-topology-md-0-rpwxk-hghvs
        Machine freelens-capi-without-topology-md-0-rpwxk-mts4f
          DevMachine freelens-capi-without-topology-md-0-rpwxk-mts4f (infrastructure machine)
          KubeadmConfig freelens-capi-without-topology-md-0-rpwxk-mts4f
      Templates
        DevMachineTemplate freelens-capi-without-topology-md-0 (template)
        KubeadmConfigTemplate freelens-capi-without-topology-md-0
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-without-topology
`,
  // The set of SPEC-0014: a Machine alone and a MachinePool beside the MachineDeployment, the workers of a kind by
  // name, each with its KubeadmConfig. The KubeadmConfigTemplate that the MachineDeployment shares with a class is
  // under its Templates alone; the ClusterClass, which no Cluster names, is in no tree, and neither are its other
  // templates.
  "bootstrap-content": `
Cluster freelens-capi-bootstrap-content
  DevCluster freelens-capi-bootstrap-content (infrastructure cluster)
  KubeadmControlPlane freelens-capi-bootstrap-content-control-plane
    Machine freelens-capi-bootstrap-content-control-plane-n4k7d
      DevMachine freelens-capi-bootstrap-content-control-plane-n4k7d (infrastructure machine)
      KubeadmConfig freelens-capi-bootstrap-content-control-plane-n4k7d
    Templates
      DevMachineTemplate freelens-capi-bootstrap-content-control-plane (template)
  Workers
    MachineDeployment freelens-capi-bootstrap-content-md-0
      MachineSet freelens-capi-bootstrap-content-md-0-x6v2r
        Machine freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt
          DevMachine freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt (infrastructure machine)
          KubeadmConfig freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt
      Templates
        DevMachineTemplate freelens-capi-bootstrap-content-md-0 (template)
        KubeadmConfigTemplate bootstrap-content-worker
    MachinePool freelens-capi-bootstrap-content-mp-0
      DevMachinePool freelens-capi-bootstrap-content-mp-0 (infrastructure machine pool)
      KubeadmConfig freelens-capi-bootstrap-content-mp-0
    Machine freelens-capi-bootstrap-content-worker-1
      DevMachine freelens-capi-bootstrap-content-worker-1 (infrastructure machine)
      KubeadmConfig freelens-capi-bootstrap-content-worker-1
`,
  // The set of SPEC-0009, P14: three MachineDeployments, each with its templates, the first with its two MachineSets,
  // the new one with no Machine, before the old one by the order of their names.
  "rollout-states": `
Cluster freelens-capi-rollout-states
  DevCluster freelens-capi-rollout-states (infrastructure cluster)
  KubeadmControlPlane freelens-capi-rollout-states-control-plane
    Machine freelens-capi-rollout-states-control-plane-87dw4
      DevMachine freelens-capi-rollout-states-control-plane-87dw4 (infrastructure machine)
      KubeadmConfig freelens-capi-rollout-states-control-plane-87dw4
    Templates
      DevMachineTemplate freelens-capi-rollout-states-control-plane (template)
  Workers
    MachineDeployment freelens-capi-rollout-states-on-delete
      MachineSet freelens-capi-rollout-states-on-delete-9tgkt
      MachineSet freelens-capi-rollout-states-on-delete-wrd8d
        Machine freelens-capi-rollout-states-on-delete-wrd8d-44cgs
          DevMachine freelens-capi-rollout-states-on-delete-wrd8d-44cgs (infrastructure machine)
          KubeadmConfig freelens-capi-rollout-states-on-delete-wrd8d-44cgs
        Machine freelens-capi-rollout-states-on-delete-wrd8d-dfvcj
          DevMachine freelens-capi-rollout-states-on-delete-wrd8d-dfvcj (infrastructure machine)
          KubeadmConfig freelens-capi-rollout-states-on-delete-wrd8d-dfvcj
      Templates
        DevMachineTemplate freelens-capi-rollout-states-on-delete (template)
        KubeadmConfigTemplate freelens-capi-rollout-states-on-delete
    MachineDeployment freelens-capi-rollout-states-paused
      MachineSet freelens-capi-rollout-states-paused-jvgt4
        Machine freelens-capi-rollout-states-paused-jvgt4-xsd57
          DevMachine freelens-capi-rollout-states-paused-jvgt4-xsd57 (infrastructure machine)
          KubeadmConfig freelens-capi-rollout-states-paused-jvgt4-xsd57
      Templates
        DevMachineTemplate freelens-capi-rollout-states-paused (template)
        KubeadmConfigTemplate freelens-capi-rollout-states-paused
    MachineDeployment freelens-capi-rollout-states-percentages
      MachineSet freelens-capi-rollout-states-percentages-6zn7d
        Machine freelens-capi-rollout-states-percentages-6zn7d-l6bqz
          DevMachine freelens-capi-rollout-states-percentages-6zn7d-l6bqz (infrastructure machine)
          KubeadmConfig freelens-capi-rollout-states-percentages-6zn7d-l6bqz
        Machine freelens-capi-rollout-states-percentages-6zn7d-ps7t6
          DevMachine freelens-capi-rollout-states-percentages-6zn7d-ps7t6 (infrastructure machine)
          KubeadmConfig freelens-capi-rollout-states-percentages-6zn7d-ps7t6
      Templates
        DevMachineTemplate freelens-capi-rollout-states-percentages (template)
        KubeadmConfigTemplate freelens-capi-rollout-states-percentages
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-rollout-states
`,
  // The six sets of the managed topologies of SPEC-0012, P15, written by hand: none holds a ClusterResourceSet, so no
  // tree has the node Add-ons. The Cluster of `topology-states` with three kinds of workers, the MachineDeployment that
  // rolls out with its two MachineSets, and the MachinePool with its two Machines, the one that drains the second; of the
  // five ClusterClasses of its namespace, only the one that its topology names is in its tree.
  "topology-states": `
Cluster freelens-capi-topology-states
  DevCluster freelens-capi-topology-states-lr6dz (infrastructure cluster)
  KubeadmControlPlane freelens-capi-topology-states-7wq2k
    Machine freelens-capi-topology-states-7wq2k-m9tgf
      DevMachine freelens-capi-topology-states-7wq2k-m9tgf (infrastructure machine)
      KubeadmConfig freelens-capi-topology-states-7wq2k-m9tgf
    Templates
      DevMachineTemplate freelens-capi-topology-states-4hvnc (template)
  Workers
    MachineDeployment freelens-capi-topology-states-md-0-rz8kw
      MachineSet freelens-capi-topology-states-md-0-rz8kw-5xcjq
        Machine freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b
          DevMachine freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b (infrastructure machine)
          KubeadmConfig freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b
      MachineSet freelens-capi-topology-states-md-0-rz8kw-tv2md
        Machine freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp
          DevMachine freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp (infrastructure machine)
          KubeadmConfig freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp
      Templates
        DevMachineTemplate freelens-capi-topology-states-md-0-2bkvx (template)
        KubeadmConfigTemplate freelens-capi-topology-states-md-0-gq9ls
    MachineDeployment freelens-capi-topology-states-md-1-jd5hr
      MachineSet freelens-capi-topology-states-md-1-jd5hr-c8wtn
        Machine freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz
          DevMachine freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz (infrastructure machine)
          KubeadmConfig freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz
      Templates
        DevMachineTemplate freelens-capi-topology-states-md-1-9fdrl (template)
        KubeadmConfigTemplate freelens-capi-topology-states-md-1-xk7pm
    MachinePool freelens-capi-topology-states-mp-0-h2sgt
      DevMachinePool freelens-capi-topology-states-mp-0-q4wcf (infrastructure machine pool)
      KubeadmConfig freelens-capi-topology-states-mp-0-6zvbn
      Machine worker-5tmpgw
        DevMachine worker-5tmpgw (infrastructure machine)
      Machine worker-k9djxr
        DevMachine worker-k9djxr (infrastructure machine)
  ClusterClass topology-full
  Health checks
    MachineHealthCheck freelens-capi-topology-states-7wq2k
    MachineHealthCheck freelens-capi-topology-states-md-0-rz8kw
    MachineHealthCheck freelens-capi-topology-states-md-1-jd5hr
`,
  // Its ClusterClass is one of `topology-states`, in another namespace, which its row names too (SPEC-0005, P9).
  "topology-shared-class": `
Cluster freelens-capi-topology-shared-class
  DevCluster freelens-capi-topology-shared-class-w2xfd (infrastructure cluster)
  KubeadmControlPlane freelens-capi-topology-shared-class-b6njv
    Machine freelens-capi-topology-shared-class-b6njv-l4zhm
      DevMachine freelens-capi-topology-shared-class-b6njv-l4zhm (infrastructure machine)
      KubeadmConfig freelens-capi-topology-shared-class-b6njv-l4zhm
    Templates
      DevMachineTemplate freelens-capi-topology-shared-class-8rkqs (template)
  Workers
    MachineDeployment freelens-capi-topology-shared-class-md-0-p7cvg
      MachineSet freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx
        Machine freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx-2gwkr
          DevMachine freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx-2gwkr (infrastructure machine)
          KubeadmConfig freelens-capi-topology-shared-class-md-0-p7cvg-d9qtx-2gwkr
      Templates
        DevMachineTemplate freelens-capi-topology-shared-class-md-0-vt8hj (template)
        KubeadmConfigTemplate freelens-capi-topology-shared-class-md-0-mf5zb
  ClusterClass freelens-capi-topology-states/topology-full
  Health checks
    MachineHealthCheck freelens-capi-topology-shared-class-b6njv
    MachineHealthCheck freelens-capi-topology-shared-class-md-0-p7cvg
`,
  "topology-failed": `
Cluster freelens-capi-topology-failed
  DevCluster freelens-capi-topology-failed-2ptrs (infrastructure cluster)
  KubeadmControlPlane freelens-capi-topology-failed-tlqr9
    Machine freelens-capi-topology-failed-tlqr9-6l74g
      DevMachine freelens-capi-topology-failed-tlqr9-6l74g (infrastructure machine)
      KubeadmConfig freelens-capi-topology-failed-tlqr9-6l74g
    Templates
      DevMachineTemplate freelens-capi-topology-failed-676qd (template)
  Workers
    MachineDeployment freelens-capi-topology-failed-md-0-8f9bq
      MachineSet freelens-capi-topology-failed-md-0-8f9bq-p6hf4
        Machine freelens-capi-topology-failed-md-0-8f9bq-p6hf4-sm95z
          DevMachine freelens-capi-topology-failed-md-0-8f9bq-p6hf4-sm95z (infrastructure machine)
          KubeadmConfig freelens-capi-topology-failed-md-0-8f9bq-p6hf4-sm95z
      Templates
        DevMachineTemplate freelens-capi-topology-failed-md-0-srh7r (template)
        KubeadmConfigTemplate freelens-capi-topology-failed-md-0-wn9dq
  ClusterClass topology-failed
  Health checks
    MachineHealthCheck freelens-capi-topology-failed-md-0-8f9bq
    MachineHealthCheck freelens-capi-topology-failed-tlqr9
`,
  "topology-hook-blocked": `
Cluster freelens-capi-topology-hook-blocked
  DevCluster freelens-capi-topology-hook-blocked-nb7rd (infrastructure cluster)
  KubeadmControlPlane freelens-capi-topology-hook-blocked-tgp7l
    Machine freelens-capi-topology-hook-blocked-tgp7l-nzf4v
      DevMachine freelens-capi-topology-hook-blocked-tgp7l-nzf4v (infrastructure machine)
      KubeadmConfig freelens-capi-topology-hook-blocked-tgp7l-nzf4v
    Templates
      DevMachineTemplate freelens-capi-topology-hook-blocked-w5kvn (template)
  Workers
    MachineDeployment freelens-capi-topology-hook-blocked-md-0-5z68p
      MachineSet freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt
        Machine freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj
          DevMachine freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj (infrastructure machine)
          KubeadmConfig freelens-capi-topology-hook-blocked-md-0-5z68p-lg7kt-9bxlj
      Templates
        DevMachineTemplate freelens-capi-topology-hook-blocked-md-0-sx5qz (template)
        KubeadmConfigTemplate freelens-capi-topology-hook-blocked-md-0-9qwgk
  ClusterClass topology-hook-blocked
  Health checks
    MachineHealthCheck freelens-capi-topology-hook-blocked-md-0-5z68p
    MachineHealthCheck freelens-capi-topology-hook-blocked-tgp7l
`,
  "topology-deferred": `
Cluster freelens-capi-topology-deferred
  DevCluster freelens-capi-topology-deferred-q8rtd (infrastructure cluster)
  KubeadmControlPlane freelens-capi-topology-deferred-n4wzk
    Machine freelens-capi-topology-deferred-n4wzk-7bvcm
      DevMachine freelens-capi-topology-deferred-n4wzk-7bvcm (infrastructure machine)
      KubeadmConfig freelens-capi-topology-deferred-n4wzk-7bvcm
    Templates
      DevMachineTemplate freelens-capi-topology-deferred-j6xhp (template)
  Workers
    MachineDeployment freelens-capi-topology-deferred-md-0-t5lqx
      MachineSet freelens-capi-topology-deferred-md-0-t5lqx-gw8nd
        Machine freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr
          DevMachine freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr (infrastructure machine)
          KubeadmConfig freelens-capi-topology-deferred-md-0-t5lqx-gw8nd-f2kzr
      Templates
        DevMachineTemplate freelens-capi-topology-deferred-md-0-v7mbt (template)
        KubeadmConfigTemplate freelens-capi-topology-deferred-md-0-c9pjs
    MachineDeployment freelens-capi-topology-deferred-md-1-h4dxw
      MachineSet freelens-capi-topology-deferred-md-1-h4dxw-z6rqk
        Machine freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc
          DevMachine freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc (infrastructure machine)
          KubeadmConfig freelens-capi-topology-deferred-md-1-h4dxw-z6rqk-s8nlc
      Templates
        DevMachineTemplate freelens-capi-topology-deferred-md-1-x5fjm (template)
        KubeadmConfigTemplate freelens-capi-topology-deferred-md-1-b2tvg
    MachineDeployment freelens-capi-topology-deferred-md-2-r9gpz
      MachineSet freelens-capi-topology-deferred-md-2-r9gpz-l7csb
        Machine freelens-capi-topology-deferred-md-2-r9gpz-l7csb-d4whv
          DevMachine freelens-capi-topology-deferred-md-2-r9gpz-l7csb-d4whv (infrastructure machine)
          KubeadmConfig freelens-capi-topology-deferred-md-2-r9gpz-l7csb-d4whv
      Templates
        DevMachineTemplate freelens-capi-topology-deferred-md-2-m2xjf (template)
        KubeadmConfigTemplate freelens-capi-topology-deferred-md-2-k6nqt
  ClusterClass topology-deferred
  Health checks
    MachineHealthCheck freelens-capi-topology-deferred-md-0-t5lqx
    MachineHealthCheck freelens-capi-topology-deferred-md-1-h4dxw
    MachineHealthCheck freelens-capi-topology-deferred-md-2-r9gpz
    MachineHealthCheck freelens-capi-topology-deferred-n4wzk
`,
  "topology-pending": `
Cluster freelens-capi-topology-pending
  DevCluster freelens-capi-topology-pending-p5zgh (infrastructure cluster)
  KubeadmControlPlane freelens-capi-topology-pending-w9tbc
    Machine freelens-capi-topology-pending-w9tbc-h7qnf
      DevMachine freelens-capi-topology-pending-w9tbc-h7qnf (infrastructure machine)
      KubeadmConfig freelens-capi-topology-pending-w9tbc-h7qnf
    Machine freelens-capi-topology-pending-w9tbc-k2mzt
      DevMachine freelens-capi-topology-pending-w9tbc-k2mzt (infrastructure machine)
      KubeadmConfig freelens-capi-topology-pending-w9tbc-k2mzt
    Templates
      DevMachineTemplate freelens-capi-topology-pending-l8dkr (template)
  Workers
    MachineDeployment freelens-capi-topology-pending-md-0-j8xwd
      MachineSet freelens-capi-topology-pending-md-0-j8xwd-r5vcl
        Machine freelens-capi-topology-pending-md-0-j8xwd-r5vcl-b9gnp
          DevMachine freelens-capi-topology-pending-md-0-j8xwd-r5vcl-b9gnp (infrastructure machine)
          KubeadmConfig freelens-capi-topology-pending-md-0-j8xwd-r5vcl-b9gnp
      Templates
        DevMachineTemplate freelens-capi-topology-pending-md-0-f6skm (template)
        KubeadmConfigTemplate freelens-capi-topology-pending-md-0-z4thq
    MachineDeployment freelens-capi-topology-pending-md-1-q2lpv
      MachineSet freelens-capi-topology-pending-md-1-q2lpv-n7dbj
        Machine freelens-capi-topology-pending-md-1-q2lpv-n7dbj-x4rwt
          DevMachine freelens-capi-topology-pending-md-1-q2lpv-n7dbj-x4rwt (infrastructure machine)
          KubeadmConfig freelens-capi-topology-pending-md-1-q2lpv-n7dbj-x4rwt
      Templates
        DevMachineTemplate freelens-capi-topology-pending-md-1-t9hks (template)
        KubeadmConfigTemplate freelens-capi-topology-pending-md-1-c8zfg
    MachineDeployment freelens-capi-topology-pending-md-2-v5nqr
      MachineSet freelens-capi-topology-pending-md-2-v5nqr-m8jxc
        Machine freelens-capi-topology-pending-md-2-v5nqr-m8jxc-g2tpd
          DevMachine freelens-capi-topology-pending-md-2-v5nqr-m8jxc-g2tpd (infrastructure machine)
          KubeadmConfig freelens-capi-topology-pending-md-2-v5nqr-m8jxc-g2tpd
      Templates
        DevMachineTemplate freelens-capi-topology-pending-md-2-p7fvh (template)
        KubeadmConfigTemplate freelens-capi-topology-pending-md-2-l4wbz
    MachineDeployment freelens-capi-topology-pending-md-3-d9krs
      MachineSet freelens-capi-topology-pending-md-3-d9krs-h5qgt
        Machine freelens-capi-topology-pending-md-3-d9krs-h5qgt-z8ncw
          DevMachine freelens-capi-topology-pending-md-3-d9krs-h5qgt-z8ncw (infrastructure machine)
          KubeadmConfig freelens-capi-topology-pending-md-3-d9krs-h5qgt-z8ncw
      Templates
        DevMachineTemplate freelens-capi-topology-pending-md-3-b6vfp (template)
        KubeadmConfigTemplate freelens-capi-topology-pending-md-3-j2xml
    MachineDeployment freelens-capi-topology-pending-md-4-t4zdj
      MachineSet freelens-capi-topology-pending-md-4-t4zdj-k9lhb
        Machine freelens-capi-topology-pending-md-4-t4zdj-k9lhb-r6wsq
          DevMachine freelens-capi-topology-pending-md-4-t4zdj-k9lhb-r6wsq (infrastructure machine)
          KubeadmConfig freelens-capi-topology-pending-md-4-t4zdj-k9lhb-r6wsq
      Templates
        DevMachineTemplate freelens-capi-topology-pending-md-4-x2pmf (template)
        KubeadmConfigTemplate freelens-capi-topology-pending-md-4-v8cgn
  ClusterClass topology-pending
  Health checks
    MachineHealthCheck freelens-capi-topology-pending-md-0-j8xwd
    MachineHealthCheck freelens-capi-topology-pending-md-1-q2lpv
    MachineHealthCheck freelens-capi-topology-pending-md-2-v5nqr
    MachineHealthCheck freelens-capi-topology-pending-md-3-d9krs
    MachineHealthCheck freelens-capi-topology-pending-md-4-t4zdj
    MachineHealthCheck freelens-capi-topology-pending-w9tbc
`,
  // The set of SPEC-0013, P14: a MachineSet with no MachineDeployment over it, the Machine with no owner after it, the
  // nine checks by name, and no MachineDrainRule, which is no node of the tree (SPEC-0005, P8).
  "health-check-states": `
Cluster freelens-capi-health-check-states
  DevCluster freelens-capi-health-check-states (infrastructure cluster)
  KubeadmControlPlane freelens-capi-health-check-states-control-plane
    Machine freelens-capi-health-check-states-control-plane-w7nqd
      DevMachine freelens-capi-health-check-states-control-plane-w7nqd (infrastructure machine)
      KubeadmConfig freelens-capi-health-check-states-control-plane-w7nqd
    Templates
      DevMachineTemplate freelens-capi-health-check-states-control-plane (template)
  Workers
    MachineSet freelens-capi-health-check-states-workers
      Machine freelens-capi-health-check-states-workers-bk4zt
        DevMachine freelens-capi-health-check-states-workers-bk4zt (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-bk4zt
      Machine freelens-capi-health-check-states-workers-c7fpx
        DevMachine freelens-capi-health-check-states-workers-c7fpx (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-c7fpx
      Machine freelens-capi-health-check-states-workers-g5rnd
        DevMachine freelens-capi-health-check-states-workers-g5rnd (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-g5rnd
      Machine freelens-capi-health-check-states-workers-h8wqj
        DevMachine freelens-capi-health-check-states-workers-h8wqj (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-h8wqj
      Machine freelens-capi-health-check-states-workers-j2vmc
        DevMachine freelens-capi-health-check-states-workers-j2vmc (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-j2vmc
      Machine freelens-capi-health-check-states-workers-l6tkd
        DevMachine freelens-capi-health-check-states-workers-l6tkd (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-l6tkd
      Machine freelens-capi-health-check-states-workers-m9xhs
        DevMachine freelens-capi-health-check-states-workers-m9xhs (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-m9xhs
      Machine freelens-capi-health-check-states-workers-n4bgw
        DevMachine freelens-capi-health-check-states-workers-n4bgw (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-n4bgw
      Machine freelens-capi-health-check-states-workers-p7ldz
        DevMachine freelens-capi-health-check-states-workers-p7ldz (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-p7ldz
      Machine freelens-capi-health-check-states-workers-q3cyr
        DevMachine freelens-capi-health-check-states-workers-q3cyr (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-q3cyr
      Machine freelens-capi-health-check-states-workers-r5snk
        DevMachine freelens-capi-health-check-states-workers-r5snk (infrastructure machine)
        KubeadmConfig freelens-capi-health-check-states-workers-r5snk
      Templates
        DevMachineTemplate freelens-capi-health-check-states-workers (template)
        KubeadmConfigTemplate freelens-capi-health-check-states-workers
    Machine freelens-capi-health-check-states-alone
      DevMachine freelens-capi-health-check-states-alone (infrastructure machine)
      KubeadmConfig freelens-capi-health-check-states-alone
  Health checks
    MachineHealthCheck above-the-limit
    MachineHealthCheck at-the-bound
    MachineHealthCheck below-the-range
    MachineHealthCheck external
    MachineHealthCheck no-owner
    MachineHealthCheck no-targets
    MachineHealthCheck not-shown
    MachineHealthCheck own-pause
    MachineHealthCheck range-reversed
`,
};

// A row of an outline: its depth under the Cluster and its text.
export interface OutlineRow {
  readonly depth: number;
  readonly text: string;
}

// The rows of an outline, in their order.
export function outlineRows(outline: string): OutlineRow[] {
  return outline
    .split("\n")
    .filter((line) => line.trim() !== "")
    .map((line) => {
      const indentation = line.length - line.trimStart().length;

      return { depth: indentation / 2, text: line.trim() };
    });
}

// The marks that the session of the tree reads in step 1 (SPEC-0005, "Tests", "In Freelens", 1), for the objects to
// which the table of SPEC-0003 gives a row ("The fixtures of SPEC-0002 give these results"), each found by the text of
// its row in the outline, written by hand from that table as the session of the Clusters writes its own: the word of
// its health, N/A for an object with none, the tones that the table allows that health at the time of the session,
// which runs within 25 minutes of the apply of the fixtures, so within or past a threshold, its activities in their
// order, none for a kind with no status, whose cell says N/A, the word stale, and the note of the MachinePools of
// unknown health. The ClusterClass of `no-status` is in no tree, since its Cluster has no topology, neither is that of
// `bootstrap-content`, for the same reason, and neither are the four of `topology-states` that its Cluster does not
// name, nor the claims `cluster-gone` and `no-cluster` and the address `orphan` of `ip-addresses`.
export interface ExpectedMarks {
  readonly text: string;
  readonly health: string;
  readonly tones: readonly string[];
  readonly activities: readonly string[];
  // The words of its activities that are Blocked, each in the tone of a warning (SPEC-0003, P31): the Remediating of a
  // Machine that its control plane cannot remediate, and of its owners (SPEC-0011, P16), the Upgrading of a Cluster
  // that a hook or its deferred MachineDeployments hold (SPEC-0012, P15), and the Provisioning of an IPAddressClaim
  // whose pool has no free address (SPEC-0015, P6). Every other is Progressing.
  readonly blocked?: readonly string[];
  readonly stale?: boolean;
  readonly note?: string;
}

// The tones of an activity in flight, or of a health that it sets: that of progress within its threshold, and of a
// warning past it (SPEC-0003, P31).
export const IN_FLIGHT: readonly string[] = ["info", "warning"];

const OK: readonly string[] = ["ok"];
const ERROR: readonly string[] = ["error"];
const VAGUE: readonly string[] = ["vague"];

// The tones of each activity of the fixtures that is Progressing: Idle in the tone of progress, Unknown vague, Paused
// and Rollout paused terminated, Deleting terminated within its threshold and a warning past it, and any other in
// flight; one that is Blocked is in the tone of a warning (SPEC-0003, P31).
export function activityTones(word: string): readonly string[] {
  switch (word) {
    case "Idle":
      return ["info"];
    case "Unknown":
      return VAGUE;
    case "Paused":
    case "Rollout paused":
      return ["terminated"];
    case "Deleting":
      return ["terminated", "warning"];
    default:
      return IN_FLIGHT;
  }
}

function healthyIdle(...texts: string[]): ExpectedMarks[] {
  return texts.map((text) => ({ text, health: "Healthy", tones: OK, activities: ["Idle"] }));
}

function noStatus(...texts: string[]): ExpectedMarks[] {
  return texts.map((text) => ({ text, health: "N/A", tones: [], activities: [] }));
}

function unknown(...texts: string[]): ExpectedMarks[] {
  return texts.map((text) => ({ text, health: "Unknown", tones: VAGUE, activities: ["Unknown"] }));
}

// The IPAddressClaims with no address and no `Ready`, which wait from their creation (SPEC-0015, P6).
function waitingClaims(...texts: string[]): ExpectedMarks[] {
  return texts.map((text) => ({ text, health: "Unknown", tones: VAGUE, activities: ["Provisioning"] }));
}

function pausedHealthy(...texts: string[]): ExpectedMarks[] {
  return texts.map((text) => ({ text, health: "Healthy", tones: OK, activities: ["Paused"], stale: true }));
}

function deleting(...texts: string[]): ExpectedMarks[] {
  return texts.map((text) => ({ text, health: "N/A", tones: [], activities: ["Deleting"] }));
}

const POOL_NOTE = "1 MachinePool of unknown health";

export const EXPECTED_MARKS: Readonly<Record<string, readonly ExpectedMarks[]>> = {
  provisioning: [
    {
      text: "Cluster freelens-capi-provisioning",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    {
      text: "KubeadmControlPlane freelens-capi-provisioning-5cqww",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    {
      text: "DevMachine freelens-capi-provisioning-5cqww-6fcc7 (infrastructure machine)",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Idle"],
    },
    { text: "ClusterResourceSet cni-kindnet", health: "Unhealthy", tones: IN_FLIGHT, activities: ["Idle"] },
    ...healthyIdle(
      "MachineHealthCheck freelens-capi-provisioning-5cqww",
      "MachineHealthCheck freelens-capi-provisioning-md-0-5cs96",
    ),
  ],
  healthy: [
    ...healthyIdle(
      "Cluster freelens-capi-healthy",
      "KubeadmControlPlane freelens-capi-healthy-d2lgq",
      "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
      "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
      "Machine freelens-capi-healthy-d2lgq-zqlcx",
      "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
      "KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
      "KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
    ),
    ...noStatus(
      "DevMachineTemplate freelens-capi-healthy-rclml (template)",
      "DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)",
      "KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v",
      "ClusterResourceSetBinding freelens-capi-healthy",
    ),
  ],
  // The set of SPEC-0008, P9, as the rules of SPEC-0003 read it. The certificates and the older kubelet touch no
  // health: `UpToDate` is the rollout of the owner, never an issue of the Machine, so those three Machines are Healthy
  // and Idle, and the KubeadmControlPlane Healthy while it rolls out and scales up. The Machine whose Node is gone is
  // Unhealthy, and reads Provisioning too, as every Machine that is not available within its threshold does (SPEC-0003,
  // D3), which on the cluster of the definitions, where the apply creates it, is the whole window of a session. With
  // it and the draining Machine, which has no health, one worker of the two asked is available: the MachineSet, the
  // MachineDeployment and the Cluster are Unhealthy.
  "machine-states": [
    {
      text: "Cluster freelens-capi-machine-states",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Rolling out", "Scaling up", "Scaling down"],
    },
    {
      text: "KubeadmControlPlane freelens-capi-machine-states-x7k2p",
      health: "Healthy",
      tones: OK,
      activities: ["Rolling out", "Scaling up"],
    },
    {
      text: "MachineDeployment freelens-capi-machine-states-md-0-h6t4w",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Rolling out", "Scaling down"],
    },
    {
      text: "MachineSet freelens-capi-machine-states-md-0-h6t4w-n8vkb",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Scaling down"],
    },
    ...healthyIdle(
      "Machine freelens-capi-machine-states-x7k2p-s2dzf",
      "Machine freelens-capi-machine-states-x7k2p-x5pdq",
      "Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-9tqlz",
    ),
    {
      text: "Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-g4mcx",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    ...deleting("Machine freelens-capi-machine-states-md-0-h6t4w-n8vkb-d7rjw"),
  ],
  // The sets of SPEC-0011, P16, as the rules of SPEC-0003 read them.
  // `control-plane-remediating`: its two older members Healthy and Idle, their rollout no activity of a Machine; the
  // replacement, marked by its health check, Unhealthy, Provisioning as every Machine that the apply creates and that is
  // not available within its threshold (D3), and Remediating, Progressing while the control plane defers it within its
  // retry period (`RemediationDeferred`); its control plane and its Cluster Degraded from the readiness of that Machine,
  // Provisioning, Rolling out and Remediating; the health check Degraded, one of its three targets not healthy.
  "control-plane-remediating": [
    ...healthyIdle(
      "DevCluster freelens-capi-control-plane-remediating-t6h4n (infrastructure cluster)",
      "DevMachine freelens-capi-control-plane-remediating-r8m2q-c4w7d (infrastructure machine)",
      "KubeadmConfig freelens-capi-control-plane-remediating-r8m2q-c4w7d",
      "DevMachine freelens-capi-control-plane-remediating-r8m2q-f2n9s (infrastructure machine)",
      "KubeadmConfig freelens-capi-control-plane-remediating-r8m2q-f2n9s",
      "DevMachine freelens-capi-control-plane-remediating-r8m2q-v5j8k (infrastructure machine)",
      "KubeadmConfig freelens-capi-control-plane-remediating-r8m2q-v5j8k",
      "Machine freelens-capi-control-plane-remediating-r8m2q-c4w7d",
      "Machine freelens-capi-control-plane-remediating-r8m2q-f2n9s",
      "ClusterClass freelens-capi-control-plane-remediating",
    ),
    ...[
      ["Cluster freelens-capi-control-plane-remediating", "Degraded"],
      ["KubeadmControlPlane freelens-capi-control-plane-remediating-r8m2q", "Degraded"],
    ].map(([text, health]) => ({
      text,
      health,
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Rolling out", "Remediating"],
    })),
    {
      text: "Machine freelens-capi-control-plane-remediating-r8m2q-v5j8k",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating"],
    },
    {
      text: "MachineHealthCheck freelens-capi-control-plane-remediating-r8m2q",
      health: "Degraded",
      tones: ["warning"],
      activities: ["Idle"],
    },
  ],
  // `control-plane-single`: the one Machine of its control plane, marked by its health check, Unhealthy, Remediating
  // Blocked by `CannotBeRemediated`, and Provisioning, as every Machine that the apply creates and that is not available
  // within its threshold (D3); its control plane and its Cluster Degraded from the readiness of that Machine alone, with
  // the same activities, and the health check Degraded, its one target not healthy.
  "control-plane-single": [
    ...healthyIdle(
      "DevCluster freelens-capi-control-plane-single-h5v8m (infrastructure cluster)",
      "DevMachine freelens-capi-control-plane-single-k4n7w-p9r2t (infrastructure machine)",
      "KubeadmConfig freelens-capi-control-plane-single-k4n7w-p9r2t",
      "ClusterClass freelens-capi-control-plane-single",
    ),
    ...[
      ["Cluster freelens-capi-control-plane-single", "Degraded"],
      ["KubeadmControlPlane freelens-capi-control-plane-single-k4n7w", "Degraded"],
      ["Machine freelens-capi-control-plane-single-k4n7w-p9r2t", "Unhealthy"],
    ].map(([text, health]) => ({
      text,
      health,
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating"],
      blocked: ["Remediating"],
    })),
    {
      text: "MachineHealthCheck freelens-capi-control-plane-single-k4n7w",
      health: "Degraded",
      tones: ["warning"],
      activities: ["Idle"],
    },
  ],
  // `control-plane-external-etcd`: every object Healthy and Idle, its control plane too, whose `EtcdClusterHealthy`
  // `Unknown` from before its initialization changes nothing (SPEC-0003, "The rule of each kind").
  "control-plane-external-etcd": healthyIdle(
    "Cluster freelens-capi-control-plane-external-etcd",
    "DevCluster freelens-capi-control-plane-external-etcd-m2x9k (infrastructure cluster)",
    "KubeadmControlPlane freelens-capi-control-plane-external-etcd-v6d2s",
    "Machine freelens-capi-control-plane-external-etcd-v6d2s-b8q4n",
    "DevMachine freelens-capi-control-plane-external-etcd-v6d2s-b8q4n (infrastructure machine)",
    "KubeadmConfig freelens-capi-control-plane-external-etcd-v6d2s-b8q4n",
    "ClusterClass freelens-capi-control-plane-external-etcd",
    "MachineHealthCheck freelens-capi-control-plane-external-etcd-v6d2s",
  ),
  "machine-without-node": [
    {
      text: "Machine freelens-capi-without-node-without-node-h5zrd",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning"],
    },
    {
      text: "MachineSet freelens-capi-without-node-without-node",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    ...healthyIdle("Cluster freelens-capi-without-node"),
  ],
  "rolling-out": [
    ...["MachineDeployment freelens-capi-rolling-out-md-0-t96dp", "Cluster freelens-capi-rolling-out"].map((text) => ({
      text,
      health: "Degraded",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Rolling out", "Scaling down"],
    })),
    ...healthyIdle(
      "Machine freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc",
      "Machine freelens-capi-rolling-out-md-0-t96dp-xkg62-tfl6d",
      "MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62",
    ),
  ],
  "scaling-up-held": [
    ...[
      "MachineDeployment freelens-capi-scaling-up-held-md-0-fn7vm",
      "MachineSet freelens-capi-scaling-up-held-md-0-fn7vm-v7kvn",
    ].map((text) => ({ text, health: "Unhealthy", tones: IN_FLIGHT, activities: ["Scaling up"] })),
    {
      text: "Cluster freelens-capi-scaling-up-held",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling up", "Scaling down"],
    },
  ],
  "scaling-up": [
    {
      text: "MachineDeployment freelens-capi-scaling-up-md-0-474jl",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    {
      text: "Cluster freelens-capi-scaling-up",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Scaling up"],
    },
  ],
  "scaling-down": [
    ...["MachineDeployment freelens-capi-scaling-down-md-0-97cl7", "Cluster freelens-capi-scaling-down"].map(
      (text) => ({ text, health: "Degraded", tones: IN_FLIGHT, activities: ["Scaling down"] }),
    ),
    ...deleting("Machine freelens-capi-scaling-down-md-0-97cl7-8p6v4-lt8mz"),
  ],
  paused: [
    ...[
      "Cluster freelens-capi-paused",
      "DevCluster freelens-capi-paused-mb7z2 (infrastructure cluster)",
      "KubeadmControlPlane freelens-capi-paused-q6kg9",
      "Machine freelens-capi-paused-q6kg9-lsjbh",
      "DevMachine freelens-capi-paused-q6kg9-lsjbh (infrastructure machine)",
      "KubeadmConfig freelens-capi-paused-q6kg9-lsjbh",
      "MachineDeployment freelens-capi-paused-md-0-vzf8f",
      "MachineSet freelens-capi-paused-md-0-vzf8f-62l5g",
      "Machine freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm",
      "DevMachine freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm (infrastructure machine)",
      "KubeadmConfig freelens-capi-paused-md-0-vzf8f-62l5g-w9zwm",
      "MachineHealthCheck freelens-capi-paused-md-0-vzf8f",
      "MachineHealthCheck freelens-capi-paused-q6kg9",
    ].map((text) => ({ text, health: "Healthy", tones: OK, activities: ["Paused"], stale: true })),
    ...healthyIdle("ClusterClass quick-start", "ClusterResourceSet cni-kindnet"),
  ],
  deleting: deleting("Cluster freelens-capi-deleting", "MachineDeployment freelens-capi-deleting-md-0-8dcql"),
  upgrading: ["Cluster freelens-capi-upgrading", "KubeadmControlPlane freelens-capi-upgrading-52g8b"].map((text) => ({
    text,
    health: "Degraded",
    tones: IN_FLIGHT,
    activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
  })),
  "without-topology": healthyIdle("Cluster freelens-capi-without-topology"),
  // The set of SPEC-0014. The control plane, its Machine and its KubeadmConfig, whose data Secret is there, Healthy and
  // Idle. The Machine of the MachineDeployment and the one alone have no bootstrap data, so each is Unhealthy and
  // Provisioning within its threshold, and with them their KubeadmConfigs, whose `Ready` is `False`, their DevMachines,
  // which have no container, and the owners of the first: its MachineSet, its MachineDeployment and the Cluster. The
  // MachinePool has no Machine, so its health is Unknown, and it is still provisioning; the DevMachinePool, whose
  // `Ready` is `Unknown`, the same; and the KubeadmConfig of the pool as the other two.
  "bootstrap-content": [
    {
      text: "Cluster freelens-capi-bootstrap-content",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
      note: POOL_NOTE,
    },
    ...healthyIdle(
      "DevCluster freelens-capi-bootstrap-content (infrastructure cluster)",
      "KubeadmControlPlane freelens-capi-bootstrap-content-control-plane",
      "Machine freelens-capi-bootstrap-content-control-plane-n4k7d",
      "DevMachine freelens-capi-bootstrap-content-control-plane-n4k7d (infrastructure machine)",
      "KubeadmConfig freelens-capi-bootstrap-content-control-plane-n4k7d",
    ),
    ...[
      "MachineDeployment freelens-capi-bootstrap-content-md-0",
      "MachineSet freelens-capi-bootstrap-content-md-0-x6v2r",
      "Machine freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt",
      "DevMachine freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt (infrastructure machine)",
      "KubeadmConfig freelens-capi-bootstrap-content-md-0-x6v2r-q8wzt",
      "KubeadmConfig freelens-capi-bootstrap-content-mp-0",
      "Machine freelens-capi-bootstrap-content-worker-1",
      "DevMachine freelens-capi-bootstrap-content-worker-1 (infrastructure machine)",
      "KubeadmConfig freelens-capi-bootstrap-content-worker-1",
    ].map((text) => ({ text, health: "Unhealthy", tones: IN_FLIGHT, activities: ["Provisioning"] })),
    {
      text: "MachinePool freelens-capi-bootstrap-content-mp-0",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning", "Unknown"],
    },
    {
      text: "DevMachinePool freelens-capi-bootstrap-content-mp-0 (infrastructure machine pool)",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning"],
    },
    ...noStatus(
      "DevMachineTemplate freelens-capi-bootstrap-content-control-plane (template)",
      "DevMachineTemplate freelens-capi-bootstrap-content-md-0 (template)",
      "KubeadmConfigTemplate bootstrap-content-worker",
    ),
  ],
  // The set of SPEC-0009, P14, whose rollouts move no Machine: every object Healthy and Idle, but the MachineDeployment
  // whose rollouts are paused, Rollout paused, which no object above it reads, and no word stale, since its pause is
  // that of its rollouts and not of its reconcile.
  "rollout-states": [
    ...healthyIdle(
      "Cluster freelens-capi-rollout-states",
      "MachineDeployment freelens-capi-rollout-states-on-delete",
      "MachineSet freelens-capi-rollout-states-on-delete-9tgkt",
      "MachineSet freelens-capi-rollout-states-on-delete-wrd8d",
      "Machine freelens-capi-rollout-states-on-delete-wrd8d-44cgs",
      "Machine freelens-capi-rollout-states-on-delete-wrd8d-dfvcj",
      "MachineSet freelens-capi-rollout-states-paused-jvgt4",
      "Machine freelens-capi-rollout-states-paused-jvgt4-xsd57",
      "MachineDeployment freelens-capi-rollout-states-percentages",
      "MachineSet freelens-capi-rollout-states-percentages-6zn7d",
      "Machine freelens-capi-rollout-states-percentages-6zn7d-l6bqz",
      "Machine freelens-capi-rollout-states-percentages-6zn7d-ps7t6",
    ),
    {
      text: "MachineDeployment freelens-capi-rollout-states-paused",
      health: "Healthy",
      tones: OK,
      activities: ["Rollout paused"],
    },
  ],
  // The six sets of SPEC-0012, P15. The workers of `topology-states` take the first step of its upgrade: its first
  // MachineDeployment has a new Machine with no Node yet, which makes it and the Cluster Degraded, and scales the old one
  // down, and its MachinePool drains its old Machine. Its control plane, which waits for them, and its second
  // MachineDeployment, which an annotation defers, are Idle: part of the Cluster moves, so its Upgrading is Progressing.
  // The DevMachine of the new Machine has the tone of its own health, its Cluster past its first provisioning.
  "topology-states": [
    {
      text: "Cluster freelens-capi-topology-states",
      health: "Degraded",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
    },
    {
      text: "MachineDeployment freelens-capi-topology-states-md-0-rz8kw",
      health: "Degraded",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Rolling out", "Scaling down"],
    },
    {
      text: "MachineSet freelens-capi-topology-states-md-0-rz8kw-tv2md",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    {
      text: "Machine freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    {
      text: "DevMachine freelens-capi-topology-states-md-0-rz8kw-tv2md-w7fzp (infrastructure machine)",
      health: "Unhealthy",
      tones: ERROR,
      activities: ["Idle"],
    },
    {
      text: "MachinePool freelens-capi-topology-states-mp-0-h2sgt",
      health: "Healthy",
      tones: OK,
      activities: ["Scaling down", "Unknown"],
    },
    ...deleting("Machine worker-k9djxr"),
    ...healthyIdle(
      "KubeadmControlPlane freelens-capi-topology-states-7wq2k",
      "MachineSet freelens-capi-topology-states-md-0-rz8kw-5xcjq",
      "MachineDeployment freelens-capi-topology-states-md-1-jd5hr",
      "MachineSet freelens-capi-topology-states-md-1-jd5hr-c8wtn",
      "Machine freelens-capi-topology-states-7wq2k-m9tgf",
      "Machine freelens-capi-topology-states-md-0-rz8kw-5xcjq-nh64b",
      "Machine freelens-capi-topology-states-md-1-jd5hr-c8wtn-4vqgz",
      "Machine worker-5tmpgw",
      "ClusterClass topology-full",
    ),
  ],
  // Its class is in the namespace of `topology-states`, where the session applies it with every other set, and its
  // `Available` holds the gate that its own list declares in place of the one of its class.
  "topology-shared-class": healthyIdle(
    "Cluster freelens-capi-topology-shared-class",
    "KubeadmControlPlane freelens-capi-topology-shared-class-b6njv",
    "MachineDeployment freelens-capi-topology-shared-class-md-0-p7cvg",
    "ClusterClass freelens-capi-topology-states/topology-full",
  ),
  // A topology that cannot be reconciled, for its class: `Available` is `False` while no part changed and none moves, so
  // the Cluster is Unhealthy in the tone of its health, and only the mark of its class says more.
  "topology-failed": [
    { text: "Cluster freelens-capi-topology-failed", health: "Unhealthy", tones: ERROR, activities: ["Idle"] },
    { ...healthyIdle("ClusterClass topology-failed")[0], stale: true },
    ...healthyIdle(
      "KubeadmControlPlane freelens-capi-topology-failed-tlqr9",
      "MachineDeployment freelens-capi-topology-failed-md-0-8f9bq",
    ),
  ],
  // The two upgrades that wait for a user, Blocked in the tone of a warning at any time: one that a hook holds before
  // anything moves, and one that the annotation of a MachineDeployment defers for it and for the one after it, every
  // other part at the new version.
  "topology-hook-blocked": [
    {
      text: "Cluster freelens-capi-topology-hook-blocked",
      health: "Healthy",
      tones: OK,
      activities: ["Upgrading"],
      blocked: ["Upgrading"],
    },
    ...healthyIdle(
      "KubeadmControlPlane freelens-capi-topology-hook-blocked-tgp7l",
      "MachineDeployment freelens-capi-topology-hook-blocked-md-0-5z68p",
      "ClusterClass topology-hook-blocked",
    ),
  ],
  "topology-deferred": [
    {
      text: "Cluster freelens-capi-topology-deferred",
      health: "Healthy",
      tones: OK,
      activities: ["Upgrading"],
      blocked: ["Upgrading"],
    },
    ...healthyIdle(
      "KubeadmControlPlane freelens-capi-topology-deferred-n4wzk",
      "MachineDeployment freelens-capi-topology-deferred-md-0-t5lqx",
      "MachineDeployment freelens-capi-topology-deferred-md-1-h4dxw",
      "MachineDeployment freelens-capi-topology-deferred-md-2-r9gpz",
      "ClusterClass topology-deferred",
    ),
  ],
  // As `upgrading`, with five MachineDeployments that wait for the control plane, which only the message of the Cluster
  // says, so each is Idle.
  "topology-pending": [
    ...["Cluster freelens-capi-topology-pending", "KubeadmControlPlane freelens-capi-topology-pending-w9tbc"].map(
      (text) => ({
        text,
        health: "Degraded",
        tones: IN_FLIGHT,
        activities: ["Provisioning", "Upgrading", "Rolling out", "Scaling down"],
      }),
    ),
    ...healthyIdle(
      "MachineDeployment freelens-capi-topology-pending-md-0-j8xwd",
      "MachineDeployment freelens-capi-topology-pending-md-1-q2lpv",
      "MachineDeployment freelens-capi-topology-pending-md-2-v5nqr",
      "MachineDeployment freelens-capi-topology-pending-md-3-d9krs",
      "MachineDeployment freelens-capi-topology-pending-md-4-t4zdj",
      "ClusterClass topology-pending",
    ),
  ],
  "machine-pools": [
    { text: "Cluster freelens-capi-machine-pools", health: "Degraded", tones: IN_FLIGHT, activities: ["Provisioning"] },
    {
      text: "MachinePool freelens-capi-machine-pools-mp-0-th24z",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Unknown"],
    },
  ],
  // The Kamaji sets of SPEC-0028, by the rows of the table of SPEC-0003 that `src/common/status/fixtures.test.ts` gives
  // them (P1, P9): the activity Unknown of each KamajiControlPlane and of its Cluster but while they are deleting, the
  // mark of SPEC-0003, P25 on the KamajiControlPlane and the objects of the worker of `kamaji-sleeping` and
  // `kamaji-not-ready`, and the mark Older generation on the KamajiControlPlane of `kamaji-version-refused`, which
  // follows its health in its cell, that of `kamaji-deleting` having none. The session reads them with every object
  // created at the apply, as the API server writes its creation, so that the Provisioning of the workers of
  // `kamaji-sleeping` and `kamaji-not-ready` holds over the window, within the first 30 minutes of their Cluster.
  "kamaji-deleting": [
    ...healthyIdle("DevCluster freelens-capi-kamaji-deleting (infrastructure cluster)"),
    // With no health, the cell of each says N/A, and the mark Older generation of the KamajiControlPlane, which follows
    // a health in a cell, shows in its details alone.
    ...deleting(
      "Cluster freelens-capi-kamaji-deleting",
      "KamajiControlPlane freelens-capi-kamaji-deleting (control plane)",
    ),
  ],
  "kamaji-healthy": [
    { text: "Cluster freelens-capi-kamaji-healthy", health: "Healthy", tones: OK, activities: ["Unknown"] },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-healthy (control plane)",
      health: "Healthy",
      tones: OK,
      activities: ["Unknown"],
    },
    ...healthyIdle(
      "DevCluster freelens-capi-kamaji-healthy (infrastructure cluster)",
      "ClusterResourceSet cni-kindnet",
    ),
    ...healthyIdle(
      "MachineDeployment freelens-capi-kamaji-healthy-md-0",
      "MachineSet freelens-capi-kamaji-healthy-md-0-7gpjd",
      "Machine freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss",
      "DevMachine freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-healthy-md-0-7gpjd-h8wss",
    ),
  ],
  "kamaji-not-ready": [
    {
      text: "Cluster freelens-capi-kamaji-not-ready",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Unknown"],
    },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-not-ready (control plane)",
      health: "Unhealthy",
      tones: ["error"],
      activities: ["Unknown"],
      stale: true,
    },
    ...healthyIdle(
      "DevCluster freelens-capi-kamaji-not-ready (infrastructure cluster)",
      "DevMachine freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6 (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6",
    ),
    ...[
      `MachineDeployment freelens-capi-kamaji-not-ready-md-0`,
      `MachineSet freelens-capi-kamaji-not-ready-md-0-jnlth`,
    ].map((text) => ({
      text,
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
      stale: true,
    })),
    {
      text: "Machine freelens-capi-kamaji-not-ready-md-0-jnlth-gchz6",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning"],
      stale: true,
    },
    { text: "ClusterResourceSet cni-kindnet", health: "Unhealthy", tones: ["error"], activities: ["Idle"] },
  ],
  "kamaji-paused": [
    {
      text: "Cluster freelens-capi-kamaji-paused",
      health: "Healthy",
      tones: OK,
      activities: ["Paused", "Unknown"],
      stale: true,
    },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-paused (control plane)",
      health: "Healthy",
      tones: OK,
      activities: ["Paused", "Unknown"],
      stale: true,
    },
    ...pausedHealthy("DevCluster freelens-capi-kamaji-paused (infrastructure cluster)"),
    ...healthyIdle("ClusterResourceSet cni-kindnet"),
    ...pausedHealthy(
      "MachineDeployment freelens-capi-kamaji-paused-md-0",
      "MachineSet freelens-capi-kamaji-paused-md-0-tdm64",
      "Machine freelens-capi-kamaji-paused-md-0-tdm64-zjcm4",
      "DevMachine freelens-capi-kamaji-paused-md-0-tdm64-zjcm4 (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-paused-md-0-tdm64-zjcm4",
    ),
  ],
  "kamaji-provisioning": [
    {
      text: "Cluster freelens-capi-kamaji-provisioning",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Unknown"],
    },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-provisioning (control plane)",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning", "Unknown"],
    },
    ...healthyIdle("DevCluster freelens-capi-kamaji-provisioning (infrastructure cluster)"),
  ],
  "kamaji-scaling": [
    { text: "Cluster freelens-capi-kamaji-scaling", health: "Unhealthy", tones: ["error"], activities: ["Unknown"] },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-scaling (control plane)",
      health: "Unhealthy",
      tones: ["error"],
      activities: ["Unknown"],
    },
    ...healthyIdle(
      "DevCluster freelens-capi-kamaji-scaling (infrastructure cluster)",
      "ClusterResourceSet cni-kindnet",
    ),
    ...healthyIdle(
      "MachineDeployment freelens-capi-kamaji-scaling-md-0",
      "MachineSet freelens-capi-kamaji-scaling-md-0-4lkln",
      "Machine freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp",
      "DevMachine freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-scaling-md-0-4lkln-5pwrp",
    ),
  ],
  "kamaji-sleeping": [
    {
      text: "Cluster freelens-capi-kamaji-sleeping",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Unknown"],
    },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-sleeping (control plane)",
      health: "Unhealthy",
      tones: ["error"],
      activities: ["Unknown"],
      stale: true,
    },
    ...healthyIdle(
      "DevCluster freelens-capi-kamaji-sleeping (infrastructure cluster)",
      "DevMachine freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7 (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7",
    ),
    ...[
      `MachineDeployment freelens-capi-kamaji-sleeping-md-0`,
      `MachineSet freelens-capi-kamaji-sleeping-md-0-w82mz`,
    ].map((text) => ({
      text,
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
      stale: true,
    })),
    {
      text: "Machine freelens-capi-kamaji-sleeping-md-0-w82mz-9lqm7",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning"],
      stale: true,
    },
    { text: "ClusterResourceSet cni-kindnet", health: "Unhealthy", tones: ["error"], activities: ["Idle"] },
  ],
  "kamaji-upgrading": [
    { text: "Cluster freelens-capi-kamaji-upgrading", health: "Healthy", tones: OK, activities: ["Unknown"] },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-upgrading (control plane)",
      health: "Healthy",
      tones: OK,
      activities: ["Upgrading", "Unknown"],
    },
    ...healthyIdle(
      "DevCluster freelens-capi-kamaji-upgrading (infrastructure cluster)",
      "ClusterResourceSet cni-kindnet",
    ),
    ...healthyIdle(
      "MachineDeployment freelens-capi-kamaji-upgrading-md-0",
      "MachineSet freelens-capi-kamaji-upgrading-md-0-s75j7",
      "Machine freelens-capi-kamaji-upgrading-md-0-s75j7-bv944",
      "DevMachine freelens-capi-kamaji-upgrading-md-0-s75j7-bv944 (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-upgrading-md-0-s75j7-bv944",
    ),
  ],
  "kamaji-version-refused": [
    { text: "Cluster freelens-capi-kamaji-version-refused", health: "Healthy", tones: OK, activities: ["Unknown"] },
    {
      text: "KamajiControlPlane freelens-capi-kamaji-version-refused (control plane)",
      health: "Degraded",
      tones: ["warning"],
      activities: ["Upgrading", "Unknown"],
      stale: true,
    },
    ...healthyIdle(
      "DevCluster freelens-capi-kamaji-version-refused (infrastructure cluster)",
      "ClusterResourceSet cni-kindnet",
    ),
    ...healthyIdle(
      "MachineDeployment freelens-capi-kamaji-version-refused-md-0",
      "MachineSet freelens-capi-kamaji-version-refused-md-0-nmk5k",
      "Machine freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f",
      "DevMachine freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f (infrastructure machine)",
      "KubeadmConfig freelens-capi-kamaji-version-refused-md-0-nmk5k-fv68f",
    ),
  ],
  "machine-pool-without-machines": [
    {
      text: "MachinePool freelens-capi-pool-without-machines-mp-0-th24z",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Unknown"],
    },
    {
      text: "Cluster freelens-capi-pool-without-machines",
      health: "Degraded",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
      note: POOL_NOTE,
    },
  ],
  // The set of SPEC-0010, P12. No pool has a Machine, so the health of each but the one that is deleting is Unknown, and
  // so is a part of the activity of each, for the conditions that no MachinePool writes. One scales up; the one whose
  // replicas something outside Cluster API sets does not, though it has more than it asks; the one that is provisioning
  // has no Node, and its infrastructure pool is Unhealthy and Provisioning; the one that is paused is stale. The Cluster
  // is Degraded for the Machine of its control plane, provisions through it and through that pool, and upgrades, since a
  // pool of its topology has a Node at an older version.
  "machine-pool-states": [
    {
      text: "MachinePool freelens-capi-pool-states-scaling-up-k7v2m",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Scaling up", "Unknown"],
    },
    ...unknown(
      "MachinePool freelens-capi-pool-states-autoscaled",
      "MachinePool freelens-capi-pool-states-two-versions-b5n8k",
      "MachinePool freelens-capi-pool-states-many",
      "MachinePool freelens-capi-pool-states-no-machine-yet",
    ),
    ...deleting(
      "MachinePool freelens-capi-pool-states-removed-w4f6j",
      "DevMachinePool freelens-capi-pool-states-removed-6gvc5 (infrastructure machine pool)",
    ),
    {
      text: "MachinePool freelens-capi-pool-states-paused",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Paused", "Unknown"],
      stale: true,
    },
    {
      text: "MachinePool freelens-capi-pool-states-provisioning",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning", "Unknown"],
    },
    {
      text: "DevMachinePool freelens-capi-pool-states-provisioning (infrastructure machine pool)",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    },
    ...healthyIdle(
      "DevMachinePool freelens-capi-pool-states-autoscaled (infrastructure machine pool)",
      "DevMachinePool freelens-capi-pool-states-many (infrastructure machine pool)",
      "DevMachinePool freelens-capi-pool-states-no-machine-yet (infrastructure machine pool)",
      "DevMachinePool freelens-capi-pool-states-paused (infrastructure machine pool)",
      "DevMachinePool freelens-capi-pool-states-scaling-up-rtlhp (infrastructure machine pool)",
      "DevMachinePool freelens-capi-pool-states-two-versions-8rsmh (infrastructure machine pool)",
      "KubeadmConfig freelens-capi-pool-states-autoscaled",
      "KubeadmConfig freelens-capi-pool-states-many",
      "KubeadmConfig freelens-capi-pool-states-no-machine-yet",
      "KubeadmConfig freelens-capi-pool-states-paused",
      "KubeadmConfig freelens-capi-pool-states-removed-2l4nb",
      "KubeadmConfig freelens-capi-pool-states-scaling-up-b5bkp",
      "KubeadmConfig freelens-capi-pool-states-two-versions-xcglj",
    ),
    {
      text: "Cluster freelens-capi-pool-states",
      health: "Degraded",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Upgrading"],
      note: "7 MachinePools of unknown health",
    },
  ],
  remediation: [
    {
      text: "Machine freelens-capi-remediation-md-0-qrjs5-t4crs-bd642",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating"],
    },
    ...[
      "MachineSet freelens-capi-remediation-md-0-qrjs5-t4crs",
      "MachineDeployment freelens-capi-remediation-md-0-qrjs5",
    ].map((text) => ({
      text,
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating", "Replacing"],
    })),
    ...deleting("Machine freelens-capi-remediation-md-0-qrjs5-t4crs-4g8dq"),
    {
      text: "MachineHealthCheck freelens-capi-remediation-md-0-qrjs5",
      health: "Degraded",
      tones: ["warning"],
      activities: ["Idle"],
    },
    {
      text: "Cluster freelens-capi-remediation",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating"],
    },
  ],
  // The set of SPEC-0015, P15: its Cluster and its parts Healthy and Idle, whose claims are none of its parts; the claims
  // with an address Healthy and Idle, the one with no condition among them (SPEC-0003, P13); every claim that waits
  // Provisioning, of no known health with no `Ready`, its deprecated one not read, and Blocked for a pool with no free
  // address, whose `Ready` `False` gives it a health in the tone of its own (SPEC-0015, P6); and the one being deleted,
  // which waits for nothing.
  "ip-addresses": [
    ...healthyIdle(
      "Cluster freelens-capi-ip-addresses",
      "DevCluster freelens-capi-ip-addresses (infrastructure cluster)",
      "KubeadmControlPlane freelens-capi-ip-addresses-control-plane",
      "Machine freelens-capi-ip-addresses-control-plane-q7m4t",
      "DevMachine freelens-capi-ip-addresses-control-plane-q7m4t (infrastructure machine)",
      "KubeadmConfig freelens-capi-ip-addresses-control-plane-q7m4t",
      "IPAddressClaim fulfilled",
      "IPAddressClaim fulfilled-v6",
      "IPAddressClaim no-condition",
    ),
    ...waitingClaims(
      "IPAddressClaim by-label",
      "IPAddressClaim deprecated-ready",
      "IPAddressClaim no-kind",
      "IPAddressClaim no-pool",
      "IPAddressClaim pool-not-ready",
      "IPAddressClaim waiting",
    ),
    {
      text: "IPAddressClaim exhausted",
      health: "Unhealthy",
      tones: ERROR,
      activities: ["Provisioning"],
      blocked: ["Provisioning"],
    },
    ...deleting("IPAddressClaim deleting"),
    ...noStatus(
      "DevMachineTemplate freelens-capi-ip-addresses-control-plane (template)",
      "IPAddress fulfilled",
      "IPAddress other",
      "IPAddress fulfilled-v6",
      "IPAddress no-condition",
    ),
  ],
  // The set of SPEC-0013, P14, its objects created by the apply, so each Machine that is not available and not deleting
  // Provisioning within its threshold (D3): the two that wait for their owner Remediating too, and with them the
  // MachineSet, which replaces the one that is deleting, and the Cluster, which has no part to provision through. The
  // checks by P11 of SPEC-0003: four with a Machine judged unhealthy, two on which no pass ended, one paused by its own
  // annotation, and two Healthy, one of them where no remediation is allowed.
  "health-check-states": [
    {
      text: "Cluster freelens-capi-health-check-states",
      health: "Degraded",
      tones: IN_FLIGHT,
      activities: ["Remediating"],
    },
    {
      text: "MachineSet freelens-capi-health-check-states-workers",
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating", "Replacing"],
    },
    ...["alone", "workers-c7fpx"].map((name) => ({
      text: `Machine freelens-capi-health-check-states-${name}`,
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning", "Remediating"],
    })),
    ...["g5rnd", "l6tkd", "m9xhs"].map((name) => ({
      text: `Machine freelens-capi-health-check-states-workers-${name}`,
      health: "Unhealthy",
      tones: IN_FLIGHT,
      activities: ["Provisioning"],
    })),
    {
      text: "Machine freelens-capi-health-check-states-workers-q3cyr",
      health: "Unknown",
      tones: VAGUE,
      activities: ["Provisioning"],
    },
    ...deleting("Machine freelens-capi-health-check-states-workers-n4bgw"),
    ...healthyIdle(
      "KubeadmControlPlane freelens-capi-health-check-states-control-plane",
      "Machine freelens-capi-health-check-states-control-plane-w7nqd",
      ...["bk4zt", "h8wqj", "j2vmc", "p7ldz", "r5snk"].map(
        (name) => `Machine freelens-capi-health-check-states-workers-${name}`,
      ),
      "MachineHealthCheck below-the-range",
      "MachineHealthCheck no-targets",
    ),
    ...["above-the-limit", "at-the-bound", "external", "no-owner"].map((name) => ({
      text: `MachineHealthCheck ${name}`,
      health: "Degraded",
      tones: ["warning"],
      activities: ["Idle"],
    })),
    ...pausedHealthy("MachineHealthCheck own-pause"),
    ...["not-shown", "range-reversed"].map((name) => ({
      text: `MachineHealthCheck ${name}`,
      health: "Unknown",
      tones: VAGUE,
      activities: ["Idle"],
    })),
  ],
  "no-status": [
    { ...unknown("Cluster freelens-capi-no-status")[0], note: POOL_NOTE },
    ...unknown(
      "Machine freelens-capi-no-status-machine-0",
      "MachinePool freelens-capi-no-status-mp-0",
      "KubeadmControlPlane freelens-capi-no-status-control-plane",
      "KubeadmConfig freelens-capi-no-status-machine-0",
      "KubeadmConfig freelens-capi-no-status-mp-0",
      "MachineDeployment freelens-capi-no-status-md-0",
      "MachineSet freelens-capi-no-status-set",
      "MachineHealthCheck freelens-capi-no-status-md-0",
      "ClusterResourceSet freelens-capi-no-status",
    ),
    ...waitingClaims("IPAddressClaim freelens-capi-no-status"),
    ...noStatus(
      "DevMachineTemplate freelens-capi-no-status-control-plane (template)",
      "DevMachineTemplate freelens-capi-no-status-md-0 (template)",
      "KubeadmConfigTemplate freelens-capi-no-status-md-0",
      "ClusterResourceSetBinding freelens-capi-no-status",
      "IPAddress freelens-capi-no-status",
    ),
  ],
};

// The rows that the tree of a Cluster shows when it opens, by the expansion at first (P13), as an outline, the rows
// that it shows collapsed, every other row with rows under it being expanded, and the counts that each row that holds
// objects shows, by its text (P11), for the three states of step 2 of the session. Each text is the row of one node in
// these rows.
export interface FirstExpansion {
  readonly outline: string;
  readonly collapsed: readonly string[];
  readonly counts: Readonly<Record<string, string>>;
}

export const FIRST_EXPANSIONS: Readonly<Record<string, FirstExpansion>> = {
  healthy: {
    outline: `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
  Workers
  ClusterClass quick-start
  Add-ons
  Health checks
`,
    collapsed: ["KubeadmControlPlane freelens-capi-healthy-d2lgq", "Workers", "Add-ons", "Health checks"],
    counts: {
      "Cluster freelens-capi-healthy": "21 objects: 17 Healthy, 4 with no health",
      "KubeadmControlPlane freelens-capi-healthy-d2lgq": "4 objects: 3 Healthy, 1 with no health",
      Workers: "10 objects: 8 Healthy, 2 with no health",
      "Add-ons": "2 objects: 1 Healthy, 1 with no health",
      "Health checks": "2 objects: 2 Healthy",
    },
  },
  "rolling-out": {
    outline: `
Cluster freelens-capi-rolling-out
  DevCluster freelens-capi-rolling-out-c8hvj (infrastructure cluster)
  KubeadmControlPlane freelens-capi-rolling-out-hsfpd
  Workers
    MachineDeployment freelens-capi-rolling-out-md-0-t96dp
      MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t
        Machine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
          DevMachine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n (infrastructure machine)
          KubeadmConfig freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
      MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62
      Templates
  ClusterClass quick-start
  Add-ons
  Health checks
`,
    collapsed: [
      "KubeadmControlPlane freelens-capi-rolling-out-hsfpd",
      "MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62",
      "Templates",
      "Add-ons",
      "Health checks",
    ],
    counts: {
      "Cluster freelens-capi-rolling-out": "25 objects: 2 Unhealthy, 1 Degraded, 18 Healthy, 4 with no health",
      "KubeadmControlPlane freelens-capi-rolling-out-hsfpd": "4 objects: 3 Healthy, 1 with no health",
      Workers: "14 objects: 2 Unhealthy, 1 Degraded, 9 Healthy, 2 with no health",
      "MachineDeployment freelens-capi-rolling-out-md-0-t96dp": "13 objects: 2 Unhealthy, 9 Healthy, 2 with no health",
      "MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t": "3 objects: 1 Unhealthy, 2 Healthy",
      "Machine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n": "2 objects: 2 Healthy",
      "MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62": "6 objects: 6 Healthy",
      Templates: "2 objects: 2 with no health",
      "Add-ons": "2 objects: 1 Healthy, 1 with no health",
      "Health checks": "2 objects: 2 Healthy",
    },
  },
  deleting: {
    outline: `
Cluster freelens-capi-deleting
  DevCluster freelens-capi-deleting-n2jlv (infrastructure cluster)
  KubeadmControlPlane freelens-capi-deleting-4kcdh
  Workers
    MachineDeployment freelens-capi-deleting-md-0-8dcql
      MachineSet freelens-capi-deleting-md-0-8dcql-vp49h
        Machine freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw
          DevMachine freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw (infrastructure machine)
          KubeadmConfig freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw
      Templates
        DevMachineTemplate freelens-capi-deleting-md-0-gq8t7 (template) [not found]
        KubeadmConfigTemplate freelens-capi-deleting-md-0-nddmd [not found]
  ClusterClass quick-start
  Health checks
`,
    collapsed: ["KubeadmControlPlane freelens-capi-deleting-4kcdh", "Health checks"],
    counts: {
      "Cluster freelens-capi-deleting": "15 objects: 2 not found, 9 Healthy, 4 with no health",
      "KubeadmControlPlane freelens-capi-deleting-4kcdh": "4 objects: 3 Healthy, 1 with no health",
      Workers: "7 objects: 2 not found, 2 Healthy, 3 with no health",
      "MachineDeployment freelens-capi-deleting-md-0-8dcql": "6 objects: 2 not found, 2 Healthy, 2 with no health",
      "MachineSet freelens-capi-deleting-md-0-8dcql-vp49h": "3 objects: 2 Healthy, 1 with no health",
      "Machine freelens-capi-deleting-md-0-8dcql-vp49h-nwsqw": "2 objects: 2 Healthy",
      Templates: "2 objects: 2 not found",
      "Health checks": "1 object: 1 Healthy",
    },
  },
};

// The searches of step 7 of the session, on the tree of `rolling-out` as it opens (P15): the words, how many nodes
// match, those whose own words hold them, never those whose counts alone do, and the rows that the search shows, the
// rows that match and the rows above them.
export interface ExpectedSearch {
  readonly words: string;
  readonly matches: number;
  readonly outline: string;
}

export const ROLLING_OUT_SEARCHES: readonly ExpectedSearch[] = [
  {
    words: "Unhealthy",
    matches: 2,
    outline: `
Cluster freelens-capi-rolling-out
  Workers
    MachineDeployment freelens-capi-rolling-out-md-0-t96dp
      MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t
        Machine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
`,
  },
  {
    words: "v1.37.0",
    matches: 10,
    outline: `
Cluster freelens-capi-rolling-out
  KubeadmControlPlane freelens-capi-rolling-out-hsfpd
    Machine freelens-capi-rolling-out-hsfpd-87hrn
  Workers
    MachineDeployment freelens-capi-rolling-out-md-0-t96dp
      MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t
        Machine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
      MachineSet freelens-capi-rolling-out-md-0-t96dp-xkg62
        Machine freelens-capi-rolling-out-md-0-t96dp-xkg62-kkdsc
        Machine freelens-capi-rolling-out-md-0-t96dp-xkg62-tfl6d
`,
  },
  {
    words: "freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n",
    matches: 3,
    outline: `
Cluster freelens-capi-rolling-out
  Workers
    MachineDeployment freelens-capi-rolling-out-md-0-t96dp
      MachineSet freelens-capi-rolling-out-md-0-t96dp-k525t
        Machine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
          DevMachine freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n (infrastructure machine)
          KubeadmConfig freelens-capi-rolling-out-md-0-t96dp-k525t-b5t8n
`,
  },
];

// The trees of the Cluster of `healthy` that the restricted session reads with a kind that the identity may not read
// in the namespace of `healthy`, or a definition that it may not get (SPEC-0005, "With a restricted identity", 6 to
// 9), every node expanded: the KubeadmConfigs refused, read under their Machines as not read and with the node of their
// kind under the Cluster, with no row under it; the Machines refused, the node of their kind holding the Machines that
// own the KubeadmConfigs of the set, each with its KubeadmConfig, and no DevMachine, whose kind only the Machines name;
// the ClusterResourceSetBindings refused, the node of their kind under the Cluster and the resource of the
// ClusterResourceSet not read; and the definition of the DevMachines refused, their nodes not read and the node of the
// kind, which stands for the DevMachines that no Machine names.
export const RESTRICTED_TREES: Readonly<Record<string, string>> = {
  "kubeadmconfigs-refused": `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
    Machine freelens-capi-healthy-d2lgq-zqlcx
      DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine)
      KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx [not read]
    Templates
      DevMachineTemplate freelens-capi-healthy-rclml (template)
  Workers
    MachineDeployment freelens-capi-healthy-md-0-m9x7h
      MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg [not read]
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 [not read]
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-healthy
  Health checks
    MachineHealthCheck freelens-capi-healthy-d2lgq
    MachineHealthCheck freelens-capi-healthy-md-0-m9x7h
  KubeadmConfigs [not read]
`,
  "machines-refused": `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
    Templates
      DevMachineTemplate freelens-capi-healthy-rclml (template)
  Workers
    MachineDeployment freelens-capi-healthy-md-0-m9x7h
      MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-healthy
  Health checks
    MachineHealthCheck freelens-capi-healthy-d2lgq
    MachineHealthCheck freelens-capi-healthy-md-0-m9x7h
  Machines [not read]
    Machine freelens-capi-healthy-d2lgq-zqlcx [not read]
      KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx
    Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg [not read]
      KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
    Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 [not read]
      KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
`,
  "bindings-refused": `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
    Machine freelens-capi-healthy-d2lgq-zqlcx
      DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine)
      KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx
    Templates
      DevMachineTemplate freelens-capi-healthy-rclml (template)
  Workers
    MachineDeployment freelens-capi-healthy-md-0-m9x7h
      MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine)
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [not read]
  Health checks
    MachineHealthCheck freelens-capi-healthy-d2lgq
    MachineHealthCheck freelens-capi-healthy-md-0-m9x7h
  ClusterResourceSetBindings [not read]
`,
  "machine-definition-refused": `
Cluster freelens-capi-healthy
  DevCluster freelens-capi-healthy-8fgcf (infrastructure cluster)
  KubeadmControlPlane freelens-capi-healthy-d2lgq
    Machine freelens-capi-healthy-d2lgq-zqlcx
      DevMachine freelens-capi-healthy-d2lgq-zqlcx (infrastructure machine) [not read]
      KubeadmConfig freelens-capi-healthy-d2lgq-zqlcx
    Templates
      DevMachineTemplate freelens-capi-healthy-rclml (template)
  Workers
    MachineDeployment freelens-capi-healthy-md-0-m9x7h
      MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg (infrastructure machine) [not read]
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg
        Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
          DevMachine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9 (infrastructure machine) [not read]
          KubeadmConfig freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9
      Templates
        DevMachineTemplate freelens-capi-healthy-md-0-xp9c7 (template)
        KubeadmConfigTemplate freelens-capi-healthy-md-0-2wh2v
  ClusterClass quick-start
  Add-ons
    ClusterResourceSet cni-kindnet
      ConfigMap cni-kindnet [applied]
    ClusterResourceSetBinding freelens-capi-healthy
  Health checks
    MachineHealthCheck freelens-capi-healthy-d2lgq
    MachineHealthCheck freelens-capi-healthy-md-0-m9x7h
  DevMachine objects [not read]
`,
};

// The writes of step 6 of the session, on the objects of `healthy` (SPEC-0005, "Tests", "In Freelens", 6), and what the
// tree of its Cluster says after each: the annotation `cluster.x-k8s.io/paused` on a worker Machine, which makes it
// Paused and stale, and the objects above it count it stale; a Machine with the labels of the Cluster and of its
// control plane and no owner, named to sort before `freelens-capi-healthy-d2lgq-zqlcx`, the Machine of the control
// plane of the set, whose infrastructure machine is not there; and the condition `Ready` `False` on another worker
// Machine, which makes it Unhealthy, and the objects above it count it.
export const LIVE_NAMESPACE = "freelens-capi-healthy";
export const PAUSED_WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg";
export const NOT_READY_WORKER = "freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9";
export const CREATED_MACHINE = "freelens-capi-healthy-d2lgq-a0000";

// The Machine that step 6 creates, as kubectl creates it.
export function createdMachine(): {
  apiVersion: string;
  kind: string;
  metadata: { name: string; namespace: string; labels: Record<string, string> };
  spec: Record<string, unknown>;
} {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Machine",
    metadata: {
      name: CREATED_MACHINE,
      namespace: LIVE_NAMESPACE,
      labels: { "cluster.x-k8s.io/cluster-name": TREE_CLUSTERS.healthy, "cluster.x-k8s.io/control-plane": "" },
    },
    spec: {
      clusterName: TREE_CLUSTERS.healthy,
      bootstrap: { dataSecretName: CREATED_MACHINE },
      infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: CREATED_MACHINE },
      version: "v1.37.0",
    },
  };
}

// The row that the created Machine adds, first under the KubeadmControlPlane (P7, P14), by its text: a node that a watch
// adds comes collapsed, since only the user expands once the tree is shown (P13), with the counts of what it holds, its
// infrastructure machine, which is not found (P11, P12).
export const CREATED_ROW = {
  text: `Machine ${CREATED_MACHINE}`,
  expanded: "false",
  counts: "1 object: 1 not found",
} as const;

// The row under the created Machine once the session expands it, by its text.
export const CREATED_CHILD = `DevMachine ${CREATED_MACHINE} (infrastructure machine) [not found]`;

// The condition `Ready` that step 6 writes on NOT_READY_WORKER through the status subresource, in place of its own.
export const NOT_READY = {
  type: "Ready",
  status: "False",
  reason: "NotReady",
  message: "Ready set to False by the session of the tree",
} as const;

// The counts of the nodes above a worker Machine (P11), by the texts of their rows: with the annotation on
// PAUSED_WORKER, and with the condition on NOT_READY_WORKER.
export const PAUSED_COUNTS: Readonly<Record<string, string>> = {
  "Cluster freelens-capi-healthy": "21 objects: 17 Healthy (1 stale), 4 with no health",
  Workers: "10 objects: 8 Healthy (1 stale), 2 with no health",
  "MachineDeployment freelens-capi-healthy-md-0-m9x7h": "9 objects: 7 Healthy (1 stale), 2 with no health",
  "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb": "6 objects: 6 Healthy (1 stale)",
};

export const NOT_READY_COUNTS: Readonly<Record<string, string>> = {
  "Cluster freelens-capi-healthy": "21 objects: 1 Unhealthy, 16 Healthy, 4 with no health",
  Workers: "10 objects: 1 Unhealthy, 7 Healthy, 2 with no health",
  "MachineDeployment freelens-capi-healthy-md-0-m9x7h": "9 objects: 1 Unhealthy, 6 Healthy, 2 with no health",
  "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb": "6 objects: 1 Unhealthy, 5 Healthy",
};
