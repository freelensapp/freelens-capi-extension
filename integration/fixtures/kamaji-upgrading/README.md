# A Cluster of Kamaji whose tenant upgrades, held by a quota

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, a ResourceQuota of the scripts in
its namespace allows one Pod, the one that the tenant has, and `spec.version` of
the KamajiControlPlane is changed to `v1.37.0`: Kamaji rolls a tenant out with a
surge and no replica unavailable, so the quota keeps the new Pod from being made
and the old one runs, `Upgrading`. Captured while the quota holds it.

The objects of the namespace `freelens-capi-kamaji-upgrading` of the cluster of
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
`pnpm e2e:fixtures:capture:kamaji kamaji-upgrading` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-upgrading` applies
them to the cluster of the definitions (`docs/development/TESTING.md`).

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
- UP TO DATE: `1`
- STATUS: `True`
- REASON: `Available`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `f7c97b23c979cf7e52cc7ca5b81c2aa413f57d72a0b38ef6df69e30dab1f404d`
- `clusterresourceset.yaml`: `56c64874c28c30f2f5023efbaa854de323aeaeb2089f7e2a4cb5eeb9dc8ced96`
- `clusterresourcesetbinding.yaml`: `9ffef7598637bddbb1c8c6b9742e7bf084aa4f04d48289083d0fb51ffc3743b3`
- `devcluster.yaml`: `6cfe5d832148662385f4a6c573e26493f4b2cff8731b9bf2e1505e8c5aebea84`
- `devmachine.yaml`: `796c8b43344e3ef07e19eb2026d2c3b266ce94b05de4b3c49e7f63addddb68f7`
- `devmachinetemplate.yaml`: `ca07af20b25a198dbe07ae8bc88a663eeac68df57c6e2442f5a1539d9e1d558d`
- `kamajicontrolplane.yaml`: `21a098180ebd4a5a35894c1e08a7a22e1fe0403584e893577a4b210becef8338`
- `kubeadmconfig.yaml`: `7325b283d339b14d0de9531ff0f96b5e0923b1902836dadda09b5f9c2222c1c0`
- `kubeadmconfigtemplate.yaml`: `e5ab82a908eac43f0febdcdde733c4ba810ff77279a6b117bd3aef8eac531901`
- `machine.yaml`: `58132048324290f4af143a64d8f4861b2fea7a2c30c6ed92f246ccac8cbdb1b5`
- `machinedeployment.yaml`: `e593543c4f2f250a4dac3bb427e7bf139a13bf3b57f227c35093f35558f91ed5`
- `machineset.yaml`: `a9feaa8796792005d433e545c6f38e41c95011574486b3e2463494e6345d9f9d`
- `tenantcontrolplane.yaml`: `e7ae3598d5de7d78d8e6338ebe40fc5699e42461d5f1a494a2adfa9eff1ba4d0`
