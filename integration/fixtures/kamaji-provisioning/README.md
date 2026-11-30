# A Cluster of Kamaji provisioning, its tenant waiting for an address

A Cluster with a KamajiControlPlane at Kubernetes `v1.36.4` and no worker, whose
DevCluster has no endpoint written, so that the development provider gives it
the address of its own load balancer. Its KamajiControlPlane has one replica,
its Service of type `LoadBalancer`, the default, and the addons CoreDNS, with
the address of its Service in the service network of the Cluster, and
kube-proxy, which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Within the same capture, a helper Cluster of Kamaji of
the scripts, in the namespace `freelens-capi-kamaji-address`, which the capture
does not read, takes first the one address of the pool of MetalLB, so that the
tenant of this Cluster waits for an address for as long as the helper keeps it.
Captured once the DevCluster is provisioned and the KamajiControlPlane waits at
`TenantControlPlaneAddressReady` `False` `Pending`; both Clusters are deleted
after it.

The objects of the namespace `freelens-capi-kamaji-provisioning` of the cluster
of the captures of the test environment, Cluster API `v1.14.4` with its
development provider, the Kamaji control plane provider `v0.22.0` and Kamaji
`26.9.3-edge`, as their controllers and their webhooks wrote them, the
KamajiControlPlane read at `v1alpha2`, the TenantControlPlane at `v1alpha1` and
the others at `v1beta2`; the tenant made at Kubernetes `v1.36.4`, with no
worker. The DevCluster has no endpoint written, and the development provider
gave it the address of its own load balancer, `172.18.0.4:6443`, which the
Cluster took. Captured by the run
https://github.com/freelensapp/freelens-capi-extension/actions/runs/46302626049/attempts/1
of the workflow `kamaji-capture.yaml`.
`pnpm e2e:fixtures:capture:kamaji kamaji-provisioning` captures them again, on
the cluster of the captures, and `pnpm e2e:fixtures:up kamaji-provisioning`
applies them to the cluster of the definitions (`docs/development/TESTING.md`).

Every time is written as its offset from the moment of the capture, from
`2026-01-01T00:00:00Z`, and every generation as its distance from the
generations that the status of its object observed, the TenantControlPlane by
its own `status.observedGeneration` alone, its other observed generations kept
as captured. What the API server adds is left out: the identifiers, the versions
and the managed fields. So are the Secrets, the ConfigMaps, the Deployments, the
Services and the Pods of the namespace, and the DataStore, which has no
namespace. Every checksum in the status of the TenantControlPlane, of the
content of a Secret or of a ConfigMap of the tenant, is written as one fixed
value, and their names are kept. The addresses are those of the network of
Docker that ran it.

No field that SPEC-0001 A3 forbids showing is in these objects.

The row that `clusterctl describe cluster` printed for the Cluster with its
default flags, between the readings of the set, by the columns of its header,
SINCE, an age, and MESSAGE left out:

- REPLICAS: `0/1`
- AVAILABLE: empty
- READY: empty
- UP TO DATE: empty
- STATUS: `False`
- REASON: `NotAvailable`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `a272d9140ac7419fe8924c512713d2d3317a3f56b377d51533c4ad193bf22ccb`
- `devcluster.yaml`: `ce123436777e9fdf6a5bc90ac634bd25556065842038574ef9c436ea32171219`
- `kamajicontrolplane.yaml`: `9f821112282203ffd5031c3c5fa17fdc72897302dcecd595b6815a574289dab6`
- `tenantcontrolplane.yaml`: `612225c65f92e16dc1c712cc732d3711c390052d026efd55ff04317acfd86ecf`
