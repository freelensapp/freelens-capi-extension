# A Cluster of Kamaji, healthy

A Cluster with a DevCluster whose endpoint is the endpoint of the tenant, the
one address of the pool of MetalLB of the scripts and the port of the tenant, a
tenant at Kubernetes `v1.36.4` and one worker at the same version, a
MachineDeployment of the development provider with kindnet applied by a
ClusterResourceSet. Its KamajiControlPlane has one replica, its Service of type
`LoadBalancer`, the default, and the addons CoreDNS, with the address of its
Service in the service network of the Cluster, and kube-proxy, which the kind
does not default; the provider runs with its gate `SkipInfraClusterPatch`.
Captured once every condition of every object is at its normal value, `True` for
a positive one and `False` for a negative one, the Node of the worker is ready,
and core has copied the counters of the control plane into the Cluster.

The objects of the namespace `freelens-capi-kamaji-healthy` of the cluster of
the captures of the test environment, Cluster API `v1.14.4` with its development
provider, the Kamaji control plane provider `v0.22.0` and Kamaji `26.9.3-edge`,
as their controllers and their webhooks wrote them, the KamajiControlPlane read
at `v1alpha2`, the TenantControlPlane at `v1alpha1` and the others at `v1beta2`;
the tenant made at Kubernetes `v1.36.4`, and its worker at the same version. The
DevCluster has the endpoint of the tenant written, `172.18.255.200:6443`, the
one address of the pool of MetalLB of the scripts and the port of the tenant, so
that the Cluster takes the endpoint of its tenant. Captured by the run
https://github.com/freelensapp/freelens-capi-extension/actions/runs/46302626049/attempts/1
of the workflow `kamaji-capture.yaml`.
`pnpm e2e:fixtures:capture:kamaji kamaji-healthy` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-healthy` applies them
to the cluster of the definitions (`docs/development/TESTING.md`).

Every time is written as its offset from the moment of the capture, from
`2026-01-01T00:00:00Z`, and every generation as its distance from the
generations that the status of its object observed, the TenantControlPlane by
its own `status.observedGeneration` alone, its other observed generations kept
as captured. What the API server adds is left out: the identifiers, the versions
and the managed fields. So are the Secrets, the ConfigMaps, the Deployments, the
Services and the Pods of the namespace, and the DataStore, which has no
namespace. Every checksum in the status of the TenantControlPlane, of the
content of a Secret or of a ConfigMap of the tenant, is written as one fixed
value, and their names are kept. What the machine that ran the capture tells of
itself is not kept: the kernel and the boot of each Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, its swap
is left out, and its architecture is kept; the processors and the memory of the
machine, which the development provider writes into the capacity of each machine
template, are written as `cpu: "4"` and `memory: 8Gi`. The addresses are those
of the network of Docker that ran it.

What SPEC-0001 A3 forbids showing is left out:
`KubeadmConfig spec.joinConfiguration.discovery.bootstrapToken.token`.

The row that `clusterctl describe cluster` printed for the Cluster with its
default flags, between the readings of the set, by the columns of its header,
SINCE, an age, and MESSAGE left out:

- REPLICAS: `2/2`
- AVAILABLE: `2`
- READY: `2`
- UP TO DATE: `2`
- STATUS: `True`
- REASON: `Available`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `058aa8c12ce080192f63e9a1007b4e6913d4255930a14a1bff9d3cda870055b6`
- `clusterresourceset.yaml`: `5f79586f483c36cee15e7a4a9df854879d9dbb692b54f800e796e56aef6dd875`
- `clusterresourcesetbinding.yaml`: `b69134624e4176728811f12a23375361cabf2aae6c662e57b2d9f02522d9c953`
- `devcluster.yaml`: `0dfd3ee45b097c816a7750a470d8890dcefdd1eb49fb8803d119fc5c10dc485b`
- `devmachine.yaml`: `a0d8f1ed781809da9bbd3c32d13020e0f76ddd0963d0f3d40971fb7d964e7219`
- `devmachinetemplate.yaml`: `46db8425e04b967f01891b8efa79d81c037448d9633a3136d6ba18ecaa4b3220`
- `kamajicontrolplane.yaml`: `d301104b2696b8c6cebc98a37cd422e35c10794b87fb67db0974576751149316`
- `kubeadmconfig.yaml`: `a7542601a63f6cc5ba95fbde15b2893b6364885fc2730ad12fe1fb4bbd0a5ac2`
- `kubeadmconfigtemplate.yaml`: `d91a202cf94ee08fff7c6c62fe9e52b38d8a9d9263263e6bb365316fbe7fb2cc`
- `machine.yaml`: `5e271984b7520bcb7493088269f429eb40286390c82be66672d53c47b312dcc2`
- `machinedeployment.yaml`: `2188281a9c5f389b425cea1d2a0a8398add16f2f17dc37f67ee01e84f5dc8c00`
- `machineset.yaml`: `35eb012b082c9477a3889b386e943e38c1a06c63e009ded912843a462d88d48a`
- `tenantcontrolplane.yaml`: `89208cddc86d41a91ffd8d86349dbc74ab94e086584837dc01e443303ac744e7`
