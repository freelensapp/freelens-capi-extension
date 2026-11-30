# A Cluster of Kamaji, paused

The Cluster of `kamaji-healthy`, with a DevCluster whose endpoint is the
endpoint of the tenant, the one address of the pool of MetalLB of the scripts
and the port of the tenant, a tenant at Kubernetes `v1.36.4` and one worker at
the same version, a MachineDeployment of the development provider with kindnet
applied by a ClusterResourceSet. Its KamajiControlPlane has one replica, its
Service of type `LoadBalancer`, the default, and the addons CoreDNS, with the
address of its Service in the service network of the Cluster, and kube-proxy,
which the kind does not default; the provider runs with its gate
`SkipInfraClusterPatch`. Once it is healthy, the Cluster is paused through
`spec.paused`. The provider writes `Paused` only at an event of the
KamajiControlPlane, of a Secret that it owns or of its tenant, and watches no
Cluster, so it is read before any such event, its KamajiControlPlane with no
`Paused`, once every other controller has reported the pause; a `Paused` that
the KamajiControlPlane gets meanwhile stops the capture.

The objects of the namespace `freelens-capi-kamaji-paused` of the cluster of the
captures of the test environment, Cluster API `v1.14.4` with its development
provider, the Kamaji control plane provider `v0.22.0` and Kamaji `26.9.3-edge`,
as their controllers and their webhooks wrote them, the KamajiControlPlane read
at `v1alpha2`, the TenantControlPlane at `v1alpha1` and the others at `v1beta2`;
the tenant made at Kubernetes `v1.36.4`, and its worker at the same version. The
DevCluster has the endpoint of the tenant written, `172.18.255.200:6443`, the
one address of the pool of MetalLB of the scripts and the port of the tenant, so
that the Cluster takes the endpoint of its tenant. Captured by the run
https://github.com/freelensapp/freelens-capi-extension/actions/runs/46302626049/attempts/1
of the workflow `kamaji-capture.yaml`.
`pnpm e2e:fixtures:capture:kamaji kamaji-paused` captures them again, on the
cluster of the captures, and `pnpm e2e:fixtures:up kamaji-paused` applies them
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

- `cluster.yaml`: `f26059f1c4d5663a8581237a93549585fa13693b9e64793dca4ad12c447740f0`
- `clusterresourceset.yaml`: `5d66cff80b5b011c6a91efcbd6a6b9df3f0a327db0e73abb23de38ad1b9e04b6`
- `clusterresourcesetbinding.yaml`: `380dd628431dfe0ff34ebbde2daa12f84323a57e18b0a970e53541de08e96169`
- `devcluster.yaml`: `43b12f9e2c114f9dd2513775ae09adec6765a79b65949ba2d84658cd467606bc`
- `devmachine.yaml`: `63736c92706a714cf19b6969c350810a06b186f5ce38b9ecbd550d0748b42840`
- `devmachinetemplate.yaml`: `991e4ff114816d9522ab7cc2c991b576223c90cda98745606593c333c3720160`
- `kamajicontrolplane.yaml`: `4e106acd2287c5e1596d0e1bf46c881f5f0e92054dc1ac37d4f634fee41a61a6`
- `kubeadmconfig.yaml`: `672c2e76c5f4faf2e1685666fc1f2f57a47c7667e5e0fac32e9cfb9642106c2f`
- `kubeadmconfigtemplate.yaml`: `bc4f3660071dcc883ac07b41671c47bb8b7090e0afc08e7f971d8d225cffb307`
- `machine.yaml`: `44fd78f4a601f3d3efa8ce6ff4b50137898be5ffe85be37206d8dac43cd7c0c8`
- `machinedeployment.yaml`: `9bc690012a918f5dd26eb4a13656df271028d6171fe791e873f40491b1b2de0e`
- `machineset.yaml`: `423139192e6de564b7fb1f8902e44bdbb5ca0c79607fc8427561292591dd0599`
- `tenantcontrolplane.yaml`: `5406f4969f3ec7516380690e32585a16cf480aaddeaa396006d1f4e4cc2023b8`
