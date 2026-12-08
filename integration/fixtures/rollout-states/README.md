# The states of a MachineDeployment that no other set holds

A Cluster without a managed topology, written by the scripts from the schemas of
the release as that of `without-topology` is, with a DevCluster, a
KubeadmControlPlane of one Machine and kindnet applied by a ClusterResourceSet,
and three MachineDeployments in the place of its one, each with templates of its
own: `freelens-capi-rollout-states-on-delete`, of 2 replicas under the strategy
`OnDelete`; `freelens-capi-rollout-states-paused`, of 1 replica; and
`freelens-capi-rollout-states-percentages`, of 2 replicas, whose `maxSurge` and
`maxUnavailable` are `25%`, which carries the annotations of the autoscaler
`cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size` `1` and
`cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size` `5`, and whose
`spec.remediation.maxInFlight` is `20%`. Once every condition of every object is
at its normal value, `clusterctl alpha rollout restart` of the first sets its
`spec.rollout.after` to the present, and the scripts set `spec.paused` of the
second to `true` with a patch, then its `spec.rollout.after` to the present with
another, the field that the restart writes, since the tool refuses to restart a
paused MachineDeployment. No template changes. Captured once the first has an
old MachineSet, created before that instant, which carries
`cluster.x-k8s.io/disable-machine-create` `true` and holds both Machines, and a
new one, which holds none, the second has no new MachineSet, each reports
`RollingOut` `True` and each of their Machines `UpToDate` `False` with the line
`* MachineDeployment spec.rolloutAfter expired`, and the third is at rest.

The objects of the namespace `freelens-capi-rollout-states` of the real project
of the test environment, Cluster API `v1.14.4` with its development provider, at
Kubernetes `v1.37.0`, as its controllers and its webhooks wrote them, read at
`v1beta2`. `pnpm e2e:fixtures:capture rollout-states` captures them again, and
`pnpm e2e:fixtures:up rollout-states` applies them to the cluster of the
definitions (`docs/development/TESTING.md`).

Every time is written as its offset from the moment of the capture, from
`2026-01-01T00:00:00Z`, and every generation as its distance from the
generations that the status of its object observed. What the API server adds is
left out: the identifiers, the versions and the managed fields. So are the
Secrets and the ConfigMaps of the namespace. What the machine that ran the
capture tells of itself is not kept: the kernel and the boot of each Node are
`6.12.0-test-environment` and `00000000-0000-4000-8000-000000000000`, its swap
is left out, and its architecture is kept; the processors and the memory of the
machine, which the development provider writes into the capacity of each machine
template, are written as `cpu: "4"` and `memory: 8Gi`.

What SPEC-0001 A3 forbids showing is left out:
`KubeadmConfig spec.joinConfiguration.discovery.bootstrapToken.token`.
