# A Cluster of Kamaji whose tenant has no ready replica, held by a quota

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, a ResourceQuota of the scripts in
its namespace allows no Pod, and the Pods of the tenant are deleted, so that its
Deployment has no ready replica and can make none, `NotReady`. Read once every
controller has reported a tenant that no longer answers: no Pod of the tenant
ending, the probe of core of the workload cluster failed after a success, and,
past their grace, the conditions `NodeReady` and `NodeHealthy` of the worker
Machine `Unknown` `ConnectionDown`, with the time of the last probe that
succeeded, and the objects that sum them up after it.

The objects of the namespace `freelens-capi-kamaji-not-ready` of the cluster of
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
`pnpm e2e:fixtures:capture:kamaji kamaji-not-ready` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-not-ready` applies
them to the cluster of the definitions (`docs/development/TESTING.md`).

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

- REPLICAS: `1/2`
- AVAILABLE: `0`
- READY: `0`
- UP TO DATE: `1`
- STATUS: `False`
- REASON: `NotAvailable`

The SHA-256 of each YAML file of the set, as the capture wrote it:

- `cluster.yaml`: `45016b99b9430d1e22d89688f73ea9faab57ff14b8257c3acedfe53ccc2c76b2`
- `clusterresourceset.yaml`: `3e4c976688dabacc2c7ba41cf69cd857cb93a1fd2ae5175f040b02fb862b34aa`
- `clusterresourcesetbinding.yaml`: `4f497c6f84d83d33e057c2f9e4f8e0eccfb1b75428ca17ae47e060c48627881e`
- `devcluster.yaml`: `8b17d3155fd38d800da1912e0587bc3f7b95c0955662e92f8739603baa41893f`
- `devmachine.yaml`: `906f579397892864b256d7b20224c871827e3ffcfc3f27e7e29f4d82d64a63b8`
- `devmachinetemplate.yaml`: `4c762713622791d19ff4b0b8499698d522d370cefbea0d592bff9ad6f8e69ac2`
- `kamajicontrolplane.yaml`: `78de930f0f08693df4ca89f8b233ddab61fd6b2fb3c82533565a04520f705cab`
- `kubeadmconfig.yaml`: `b9397d2ad66d8a298ae1fced2b83276a7cf86a38a8a750d2fdd1b981cd65d63b`
- `kubeadmconfigtemplate.yaml`: `6eaa9a0379f4ab90c5e9db875b3e0d7ed6ea0e4f8715008179f57183b1debdd2`
- `machine.yaml`: `d83e4a9c7d56a8aa94b5227aa8d5a765623ad222cc04e08e7e4bb22871a66beb`
- `machinedeployment.yaml`: `2f64548dd4bd6fa9da55b600507295842e13fabe962a03eb53bf468698c69ed8`
- `machineset.yaml`: `b57b6c3f1d1283f2fc083cba7fd95635be790759801eccb0ef29f2a4ea419654`
- `tenantcontrolplane.yaml`: `511c984bcc38e10086c1e1cd34ae49d50172bf6edaa0a2fa93e60437fcbb7b59`
