# The claims and the addresses of an IPAM provider, written by hand

Thirteen IPAddressClaims, five IPAddresses and three pools, each in a state that
the views tell apart, around a Cluster at rest with a control plane of one
Machine and no worker (SPEC-0015, P15). This set is written by hand, and is no
capture: the test environment runs no IPAM provider, which is the one that
writes the status of a claim and makes its address.

Each state is the one that the contract of an IPAM provider and the types of
Cluster API `v1.15.1` allow, and the lines named below are those of the sources
of that release: `ipam` is
`docs/book/src/developer/providers/contracts/ipam.md`, `claim-types` is
`api/ipam/v1beta2/ipaddressclaim_types.go`, and `address-types` is
`api/ipam/v1beta2/ipaddress_types.go`. The two files of types, the schemas of
the two definitions and the checks of the webhooks of the two kinds are the same
at `v1.14.4`, so the set holds nothing that one of the two releases alone
accepts.

## The Cluster

It starts from the set of `without-topology`, a Cluster without a managed
topology at Kubernetes `v1.37.0`. It keeps the Cluster, the DevCluster, the
KubeadmControlPlane with the DevMachineTemplate of its Machines, and its Machine
with its DevMachine and its KubeadmConfig, in the namespace
`freelens-capi-ip-addresses`, with that name in place of
`freelens-capi-without-topology` and a new random part in the name of the
Machine. It leaves out the MachineDeployment, its MachineSet, its Machines and
their objects, the templates of the MachineDeployment, and the
ClusterResourceSet with its binding.

With no workers, the label `cni` is gone, `status.workers` is empty,
`WorkersAvailable` is `True` `NoWorkers`, and `WorkerMachinesReady` and
`WorkerMachinesUpToDate` are `True` `NoReplicas`
(`core/reconcilers/cluster/cluster_controller_status.go:208-216`, `660-680`,
`731-781`). Every other condition is the one of `without-topology`.

That set was captured at `v1.14.4`. The Machine has here the two fields more
that the controller of `v1.15.1` copies from its Node, `status.version` and
`status.nodeInfo.runningInUserNamespace`
(`core/reconcilers/machine/machine_controller_noderef.go:127-129`), as the
Machines of `machine-pools`, captured at that release, have them.

## The pools

Their kinds are of the test environment, in the group
`ipam.test-environment.freelens.app`, which no provider serves: the scripts
write their definitions (`ipamPoolDefinitions` of `e2e/scripts/manifests.mts`),
AddressPool with the label of the contract `v1beta2` and PrefixPool without it,
and the cluster of the definitions alone has them. The contract asks a condition
`Ready` of a pool (`ipam:20-21`), so the reasons and the messages here are made
up.

| Pool                     | State                                                  |
| ------------------------ | ------------------------------------------------------ |
| AddressPool `ready`      | `Ready` `True`; its four addresses are all given       |
| AddressPool `not-ready`  | `Ready` `False`, "The range of the pool has no prefix" |
| PrefixPool `unreported`  | No status                                              |

## The claims

A claim of a real provider has one style of status, that of its provider: this
set puts side by side those of several. `clusterName` is the Cluster of the set
but where the table says another thing.

| Claim              | State                                                           |
| ------------------ | --------------------------------------------------------------- |
| `fulfilled`        | `Ready` `True` and its address; of the DevMachine of the Machine |
| `fulfilled-v6`     | The same Machine, from the pool `unreported`                    |
| `no-condition`     | Its address and no condition                                    |
| `waiting`          | No status                                                       |
| `exhausted`        | `Ready` `False` `PoolExhausted`                                 |
| `pool-not-ready`   | No status; its pool is `not-ready`                              |
| `deprecated-ready` | A `Ready` `False` in the deprecated conditions alone            |
| `cluster-gone`     | No status; its Cluster, `freelens-capi-gone`, is not there      |
| `by-label`         | No status; no `clusterName`, the label of the Cluster           |
| `no-cluster`       | No status; neither the field nor the label                      |
| `deleting`         | No status; being deleted                                        |
| `no-pool`          | No status; its pool, AddressPool `gone`, is not there           |
| `no-kind`          | No status; its pool is a RetiredPool, a kind with no definition |

- An infrastructure provider makes a claim for its machine, with that machine as
  controller owner, and one claim for each of two families of addresses
  (`ipam:65`, `67-71`). The development provider makes none: `fulfilled` and
  `fulfilled-v6` have the DevMachine as such a provider would write it, and the
  addresses in the status of the Machine and of the DevMachine stay those of
  `without-topology`. The other claims have no owner.
- `Ready` and the three reasons of its `False` are those of the types
  (`claim-types:25-41`). The contract asks of the provider the address alone
  (`ipam:46`), so `no-condition` is a whole claim.
- The provider leaves a claim as it is while its Cluster is not found
  (`ipam:34-38`).
- `deprecated-ready` is what the API server keeps of a claim whose provider
  writes at `v1beta1` (`api/ipam/v1beta1/conversion.go:53-81`). Its reason and
  its message are made up.
- `deleting` names no finalizer: the scripts hold it with their own when they
  apply it, and leave that one out when they read it.

## The addresses

An address has the name of its claim, that claim as controller owner, its pool
as an owner that is not the controller, and the finalizer that the contract
proposes (`ipam:41-45`; `address-types:24-50`).

| Address        | State                                                          |
| -------------- | -------------------------------------------------------------- |
| `fulfilled`    | `10.10.0.11/24` with a gateway                                 |
| `fulfilled-v6` | `fd00:10:10::11/64`, no gateway                                |
| `no-condition` | `10.10.0.12/24` with a gateway                                 |
| `orphan`       | Its claim, `released`, is not there; the pool is its one owner |
| `other`        | Its claim is `fulfilled`, whose status names another address   |

No webhook refuses them: it compares the pool of an address with that of its
claim when that claim is there, and nothing else of the two
(`core/webhooks/admission/ipaddress.go:131-153`).

## The times

Every time is written as its offset from `2026-01-01T00:00:00Z`, as in every set
of the fixtures: the objects of `without-topology` 39 minutes earlier, so that
the Cluster is older than the 30 minutes in which a view takes no wait of it for
too long. With no worker, its `WorkersAvailable`, its `WorkerMachinesReady`, its
`RollingOut` and its `ScalingDown` have the time of its first status, its
`ScalingUp` that of its control plane, and its `Available` that of the last of
its gates, `ControlPlaneAvailable`.

The pools are created before the Cluster, 45 minutes before the capture. The two
claims of the Machine come one second after the first reconcile of its
DevMachine and get their addresses a second later, before its container is made:
such a provider waits for them (`ipam:72`). The others are created between 35
and 3 minutes before the capture, on both sides of the 10 minutes after which a
wait is a warning. On the cluster of the definitions the API server writes the
creation of every object at the apply.

The other changes of a capture are those of `without-topology`: what the API
server adds is left out, the kernel and the boot of the Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, with no
swap, and the capacity of the machine template is `cpu: "4"` and `memory: 8Gi`.
A new capture of `without-topology` does not change this set.
`pnpm e2e:fixtures:up ip-addresses` applies it to the cluster of the
definitions, and `pnpm e2e:fixtures:check ip-addresses` applies it, reads it
back and compares it with its files. A cluster of the definitions that was made
before this set has no definition of its pools, and
`pnpm e2e:cluster:up:definitions` adds them.
