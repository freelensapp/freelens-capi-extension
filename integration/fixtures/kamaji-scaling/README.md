# A Cluster of Kamaji whose tenant scales up, held by a quota

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, a ResourceQuota of the scripts in
its namespace allows one Pod, the one that the tenant has, and the
KamajiControlPlane is scaled to three replicas through its subresource `scale`:
the Deployment of the tenant cannot make the new Pods, so Kamaji keeps its
rollout in progress, `Unknown`. Captured while the quota holds it.

The objects of the namespace `freelens-capi-kamaji-scaling` of the cluster of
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
`pnpm e2e:fixtures:capture:kamaji kamaji-scaling` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-scaling` applies them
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

- REPLICAS: `2/4`
- AVAILABLE: `2`
- READY: `2`
- UP TO DATE: `2`
- STATUS: `False`
- REASON: `NotAvailable`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `cb08c2267d8fb90c4cb60e7edc5307cbf45cd5bf15c9fd2d94e3b83b5ed96a2a`
- `clusterresourceset.yaml`: `a26b031e3f2df86627d1f4ab62617ea4808882db10c2d0a06fada6b74219958d`
- `clusterresourcesetbinding.yaml`: `f8f8818e6a98bf444368622dd8a46a7f2c9d9665249b924e85448898553c7733`
- `devcluster.yaml`: `1278db9f1822d2b0b958f826a02ae8ba30a441ddfeb525c07afcf3cfb163c926`
- `devmachine.yaml`: `5c1ca155d962176073d46c758a444449725b356ec74b4be623429fb90e5a7a43`
- `devmachinetemplate.yaml`: `43b66cbf15f2d682a5c100479763fc94c0e79ce2c53625ed71a5ae5d96213b8a`
- `kamajicontrolplane.yaml`: `4f77b92235eb5944dcf548683e9b8ebf854a48bfb1315857641f58e18c245660`
- `kubeadmconfig.yaml`: `16a4316d887811e421abdf6d83ad196ba079b7db3ef7fca36ab2f44ed8b35141`
- `kubeadmconfigtemplate.yaml`: `ceaf1aab8467056eb50a2777de811c70039bad709ab077613b80c957f48bdb2d`
- `machine.yaml`: `2ba5f1d7ed9d17424d67d846351703de5f711072d5bca4ce8bfe0bfcbc833b79`
- `machinedeployment.yaml`: `947efffef11ad12b7f4764b377c69dae1556563a37a440f77b1f4c8b1a6b3380`
- `machineset.yaml`: `eb02ad9a8d5f13bfc2b8085978976cf2c756b9f70fc28d6b885f21ea291e8f87`
- `tenantcontrolplane.yaml`: `5e24a0c6504eef811fb8f203c02acbccababe942d0a49d18802731c3e125d140`
