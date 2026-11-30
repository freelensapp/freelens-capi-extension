# A Cluster of Kamaji whose control plane asks for a version that Kamaji refuses

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, `spec.version` of the
KamajiControlPlane is changed to `v1.38.0`, a minor above the one that Kamaji
supports: the webhook of Kamaji refuses the update of the TenantControlPlane
that the provider makes, and the state holds by itself. Captured once the
KamajiControlPlane reports `TenantControlPlaneCreated` `False`.

The objects of the namespace `freelens-capi-kamaji-version-refused` of the
cluster of the captures of the test environment, Cluster API `v1.14.4` with its
development provider, the Kamaji control plane provider `v0.22.0` and Kamaji
`26.9.3-edge`, as their controllers and their webhooks wrote them, the
KamajiControlPlane read at `v1alpha2`, the TenantControlPlane at `v1alpha1` and
the others at `v1beta2`; the tenant made at Kubernetes `v1.36.4`, and its worker
at the same version. The DevCluster has the endpoint of the tenant written,
`172.18.255.200:6443`, the one address of the pool of MetalLB of the scripts and
the port of the tenant, so that the Cluster takes the endpoint of its tenant.
Captured by the run
https://github.com/freelensapp/freelens-capi-extension/actions/runs/46302626049/attempts/1
of the workflow `kamaji-capture.yaml`.
`pnpm e2e:fixtures:capture:kamaji kamaji-version-refused` captures them again,
on the cluster of the captures, and
`pnpm e2e:fixtures:up kamaji-version-refused` applies them to the cluster of the
definitions (`docs/development/TESTING.md`).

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

- `cluster.yaml`: `bbbc1eb7b8b42270abd6a5322ea3ed96f43ecca0694c5e7b9caf71c4470bc165`
- `clusterresourceset.yaml`: `4cf6f82a80aefcd5e3230cd3b012c84016322bdfb8e4a14916869448ec27b9b9`
- `clusterresourcesetbinding.yaml`: `978744146bc41ba26f25ac34d0dc8a5069c2e3da0a6ba65184a3b1fe4c0a4329`
- `devcluster.yaml`: `e26c365d56c51b0c6deb6c74707ec2df98655a4ed470deccc2cfd4c3037ef92b`
- `devmachine.yaml`: `490bf895d012b2cd267391202eb59b46ad87120d7e1f694c245f86f21f52349d`
- `devmachinetemplate.yaml`: `66bcc57544886733bd53804399f913cf1bae3916ecf9d8cfb721d2a548a22393`
- `kamajicontrolplane.yaml`: `f3079e98fbc01f8565833a212401df30caed3947ae2659e1a956251462e0d3e6`
- `kubeadmconfig.yaml`: `5862266478ede4993140abb323eb7c3ee3720ba975aad6412dcbe29aa9072907`
- `kubeadmconfigtemplate.yaml`: `d31856ecddbdf93a890879b407b31654ae93976d036ac9dcc7260dcf793cc58b`
- `machine.yaml`: `16b62d6dae8c4722ed42a75ea09290c94472bad5e6a1a217d24a3476ff4c96e3`
- `machinedeployment.yaml`: `1fae93c545d6ebfe4ce602dde75f91301efa56e122bfbdef288306d25981751e`
- `machineset.yaml`: `992743a2937c7fde746eb9d4caa22a377e32edd51af7654e04c5b40d1288dcad`
- `tenantcontrolplane.yaml`: `02299c6368a406b7b20394407225af2990969f3e4323f2ff865367eb1c8c694c`
