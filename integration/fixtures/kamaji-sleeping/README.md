# A Cluster of Kamaji whose tenant is scaled to 0

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, `spec.replicas` of the
KamajiControlPlane is changed to 0, which Kamaji keeps `Sleeping`. Read once
every controller has reported a tenant that no longer answers: no Pod of the
tenant ending, the probe of core of the workload cluster failed after a success,
and, past their grace, the conditions `NodeReady` and `NodeHealthy` of the
worker Machine `Unknown` `ConnectionDown`, with the time of the last probe that
succeeded, and the objects that sum them up after it.

The objects of the namespace `freelens-capi-kamaji-sleeping` of the cluster of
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
`pnpm e2e:fixtures:capture:kamaji kamaji-sleeping` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-sleeping` applies them
to the cluster of the definitions (`docs/development/TESTING.md`).

Every time is written as its offset from the moment of the capture, from
`2026-01-01T00:00:00Z`, and every generation as its distance from the
generations that the status of its object observed, the TenantControlPlane by
its own `status.observedGeneration` alone, its other observed generations kept
as captured. What the API server adds is left out: the identifiers, the versions
and the managed fields. So are the Secrets, the ConfigMaps, the Deployments, the
Services and the Pods of the namespace, and the DataStore, which has no
namespace. The time of the last probe of core that succeeded, inside the
messages of its conditions, moves as the time of a field. Every checksum in the
status of the TenantControlPlane, of the content of a Secret or of a ConfigMap
of the tenant, is written as one fixed value, and their names are kept. What the
machine that ran the capture tells of itself is not kept: the kernel and the
boot of each Node are `6.12.0-test-environment` and
`00000000-0000-4000-8000-000000000000`, its swap is left out, and its
architecture is kept; the processors and the memory of the machine, which the
development provider writes into the capacity of each machine template, are
written as `cpu: "4"` and `memory: 8Gi`. The addresses are those of the network
of Docker that ran it.

What SPEC-0001 A3 forbids showing is left out:
`KubeadmConfig spec.joinConfiguration.discovery.bootstrapToken.token`.

The row that `clusterctl describe cluster` printed for the Cluster with its
default flags, between the readings of the set, by the columns of its header,
SINCE, an age, and MESSAGE left out:

- REPLICAS: `1/1`
- AVAILABLE: `0`
- READY: `0`
- UP TO DATE: `1`
- STATUS: `False`
- REASON: `NotAvailable`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `ab4bc4c4b6a1db4305757f895607387f080997d5371f5513ee32212e179c8e7c`
- `clusterresourceset.yaml`: `c8ca00c56aca91af669356a1a7b262f851719c373814b79faa1e24a42dfff757`
- `clusterresourcesetbinding.yaml`: `701a7a5a01d8074d8b66ecb7449b3712fe22d3e5efc4694eb49532ce7ecba8c1`
- `devcluster.yaml`: `f144d260a6fb9d4bbcb42221a4670c55728cc187f6f6153025a184c25caf918c`
- `devmachine.yaml`: `71946ca562588db7c79e6c422e9d7fea5669d9b3b1971d881f416d63f5c27dfc`
- `devmachinetemplate.yaml`: `c3c2382ef24eeed7cd66e8362657cafa0218afc75343bc2ed28f15c3135fb65d`
- `kamajicontrolplane.yaml`: `64bb0e66fe7cd93d8f44d6c3cd60ced5f60a6967da004320e3ba76d0f9297caf`
- `kubeadmconfig.yaml`: `f259be66c1e9bf6c11421d8d693096942b67e97b1ee3325a0678c7b7b133354f`
- `kubeadmconfigtemplate.yaml`: `25b2e40b8688d4905768855dde5aa9180d12760a472cc50db8a97e434ac7d3ea`
- `machine.yaml`: `38c43bdf4170c25bd1a144cd196467798c7c21a43be29c12905c1a0883b614f0`
- `machinedeployment.yaml`: `24f09a330ebe131753bebdaeb5cc44235b414948104ca55e345cf3b5b7165871`
- `machineset.yaml`: `e032270dd419407bca0ae6174ba4a2ecf4a8e48db024dca58c4d585733d2740c`
- `tenantcontrolplane.yaml`: `43a60a534025a212c55c78200c99121ed4650e082072348354e590f0c3b53246`
