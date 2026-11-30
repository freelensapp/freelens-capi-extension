# A Cluster of Kamaji deleting, its control plane held

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, its KamajiControlPlane gets the
finalizer of the scripts, `test-environment.freelens.app/fixture`, which holds
it, and the Cluster is deleted. Captured once the worker is gone, while the
Cluster waits for the deletion of its control plane; the capture removes the
finalizer before it deletes the Cluster again.

The objects of the namespace `freelens-capi-kamaji-deleting` of the cluster of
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
`pnpm e2e:fixtures:capture:kamaji kamaji-deleting` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-deleting` applies them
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
itself is not kept: the processors and the memory of the machine, which the
development provider writes into the capacity of each machine template, are
written as `cpu: "4"` and `memory: 8Gi`. The addresses are those of the network
of Docker that ran it.

No field that SPEC-0001 A3 forbids showing is in these objects.

The row that `clusterctl describe cluster` printed for the Cluster with its
default flags, between the readings of the set, by the columns of its header,
SINCE, an age, and MESSAGE left out:

- REPLICAS: `1/1`
- AVAILABLE: `1`
- READY: `1`
- UP TO DATE: `1`
- STATUS: `False`
- REASON: `NotAvailable`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `7311cd72ce5dcea42842006834efd78b7247ddf69b801c8ef5bdfa2c02a735cf`
- `clusterresourceset.yaml`: `207237949cc6cf987ac9e54377192cf41b34780a0bcc1027604d5a47198b7aec`
- `devcluster.yaml`: `0a653e6bb73713f9977afffd042cfcf9c46ea21281e2416e1b1c8c3c856bfafe`
- `devmachinetemplate.yaml`: `edec7da1ad9a3bd68ca5efd66866ddf83d5ec0646a009f8312dd37a583048f69`
- `kamajicontrolplane.yaml`: `e7350612cc8eeddf99e291ee04a3de478a3c560f2bb77d645379f4e85a71be8a`
- `kubeadmconfigtemplate.yaml`: `c3369c35bc62a74d361b0c7a82a27a939f4de91303fe887344866364bdf4101b`
- `tenantcontrolplane.yaml`: `80712187cfc7f1157aef587e2d2d7065a50b41d9179b58cf868d438811d73cbe`
