// What the objects of one fixture set say of each other, checked as the controllers of the release write it (SPEC-0012,
// P15): the counters that an object adds up from others, the words and the times that it repeats, the steps of an
// upgrade, which a Cluster says in its plans, in a message and in an annotation, and the claims and the addresses of an
// IPAM provider, which name each other (SPEC-0015, P15). The status of a set captured from the
// real project agrees by itself; that of a set written by hand agrees only where each number and each line was followed
// to the object that it comes from.
//
// Each rule names the lines of the release that it follows, takes a set as one Cluster with what is around it, as every
// set is, and holds on a set at rest: a capture taken in the middle of a change may hold an object that its controller
// has not reconciled since, as a MachineHealthCheck, which waits 15 seconds. It sees the sums and the repetitions, not
// whether the release would write a word at all, but for two annotations: the weight of a DevMachine and the step of an
// upgrade.

import { isDeepStrictEqual } from "node:util";
import { CAPTURE_TIME, isTime, objectKey } from "../e2e/scripts/fixtures.mts";
import { compareReleases } from "../e2e/scripts/pins.mts";
import { healthCheckTargets } from "../e2e/scripts/states.mts";
import { CONTROL_PLANE, conditionOf, nameOf, ObjectSet, path } from "./status-views";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { Condition } from "./status-views";

interface Reference {
  readonly kind: string;
  readonly name: string;
}

interface Version {
  readonly version: string;
  readonly replicas: number;
}

// The counters of a group of Machines, by the field of the status that holds them; `desiredReplicas` is the
// `spec.replicas` of every object but a Cluster, whose status holds it.
interface Counters {
  readonly desiredReplicas?: number;
  readonly replicas?: number;
  readonly readyReplicas?: number;
  readonly availableReplicas?: number;
  readonly upToDateReplicas?: number;
  readonly versions?: readonly Version[];
}

const NUMBERS = ["desiredReplicas", "replicas", "readyReplicas", "availableReplicas", "upToDateReplicas"] as const;
const DEPRECATED = ["status", "deprecated", "v1beta1"] as const;
const IPAM = "ipam.cluster.x-k8s.io/v1beta2";

// The objects of a kind that have a status.
function reporting(set: ObjectSet, kind: string, apiVersion?: string): KubeObject[] {
  return set.ofKind(kind, apiVersion).filter((object) => object.status !== undefined);
}

function isTrue(object: KubeObject, type: string): boolean {
  return conditionOf(object, type)?.status === "True";
}

// The conditions of an object, those of v1beta2 and the deprecated ones.
function conditionsOf(
  object: KubeObject,
  ...holder: readonly string[]
): (Condition & { observedGeneration?: number })[] {
  const conditions = path(object, ...holder, "conditions");

  return Array.isArray(conditions) ? conditions : [];
}

// The fields of an object that do not hold what they should, each with both values; a field that should not be there is
// expected undefined.
function differing(object: KubeObject, holder: readonly string[], expected: Record<string, unknown>): string[] {
  return Object.entries(expected).flatMap(([field, value]) => {
    const written = path(object, ...holder, field);

    return isDeepStrictEqual(written, value)
      ? []
      : [
          `${nameOf(object)}: ${[...holder, field].join(".")} is ${JSON.stringify(written)}, and should be ${JSON.stringify(value)}`,
        ];
  });
}

// The order of two versions, from the older.
function byVersion(a: string, b: string): number {
  return a.localeCompare(b, "en", { numeric: true });
}

// The versions of a list, each once with its replicas added up, from the oldest, or none
// (internal/util/version/version.go:35-61, 117-161).
function aggregated(versions: readonly Version[]): Version[] | undefined {
  const replicas = new Map<string, number>();

  for (const each of versions) replicas.set(each.version, (replicas.get(each.version) ?? 0) + each.replicas);
  if (replicas.size === 0) return undefined;
  return [...replicas]
    .map(([version, count]) => ({ version, replicas: count }))
    .sort((a, b) => byVersion(a.version, b.version));
}

// What a controller counts of Machines: by the conditions of each, and by the version of its kubelet, else of its spec
// (internal/util/version/version.go:63-115).
function countersOfMachines(machines: readonly KubeObject[]): Counters {
  const having = (type: string) => machines.filter((machine) => isTrue(machine, type)).length;

  return {
    replicas: machines.length,
    readyReplicas: having("Ready"),
    availableReplicas: having("Available"),
    upToDateReplicas: having("UpToDate"),
    versions: aggregated(
      machines.flatMap((machine) => {
        const version = path(machine, "status", "nodeInfo", "kubeletVersion") ?? path(machine, "spec", "version");

        return version === undefined ? [] : [{ version: String(version), replicas: 1 }];
      }),
    ),
  };
}

// The counters that an object reports, none for one that is not in the set.
function countersOf(object: KubeObject | undefined): Counters {
  return {
    ...(path(object, "status") as Counters | undefined),
    desiredReplicas: path(object, "spec", "replicas") as number | undefined,
  };
}

function sumOf(values: readonly (number | undefined)[]): number | undefined {
  const given = values.filter((value) => value !== undefined);

  return given.length === 0 ? undefined : given.reduce((sum, value) => sum + value, 0);
}

// The sum of what objects report, each number missing where none reports it.
function total(items: readonly Counters[]): Counters {
  return {
    ...Object.fromEntries(NUMBERS.map((field) => [field, sumOf(items.map((item) => item[field]))])),
    versions: aggregated(items.flatMap((item) => item.versions ?? [])),
  };
}

// Every owner reference names an object of the set, at its version: `creationLevels` refuses an owner that the set does
// not hold, and reads no version.
function ownerProblems(set: ObjectSet): string[] {
  const held = new Set(set.objects.map((object) => `${object.apiVersion} ${objectKey(object)}`));

  return set.objects.flatMap((object) =>
    (object.metadata.ownerReferences ?? [])
      .filter(({ apiVersion, kind, name }) => {
        const metadata = { ...object.metadata, name };

        return !held.has(`${apiVersion} ${objectKey({ apiVersion, kind, metadata })}`);
      })
      .map((owner) => `${nameOf(object)}: its owner ${owner.apiVersion} ${owner.kind} ${owner.name} is not in the set`),
  );
}

// A Machine repeats in `status.version` the version of the kubelet of its Node since v1.15, which v1.14 has no field for
// (cluster-api-v1.15.1:core/reconcilers/machine/machine_controller_noderef.go:127-129), so the release of the set says
// whether the field is there.
function machineProblems(set: ObjectSet, release: string): string[] {
  const repeated = compareReleases(release, "v1.15.0") >= 0;

  return reporting(set, "Machine").flatMap((machine) =>
    differing(machine, ["status"], {
      version: repeated ? path(machine, "status", "nodeInfo", "kubeletVersion") : undefined,
    }),
  );
}

// A MachineSet counts the Machines that it controls
// (core/reconcilers/machineset/machineset_controller_status.go:78-109), one updated in place as none of the three,
// which no set holds.
function machineSetProblems(set: ObjectSet): string[] {
  return reporting(set, "MachineSet").flatMap((each) =>
    differing(each, ["status"], { ...countersOfMachines(set.controlledBy(each, "Machine")) }),
  );
}

// A KubeadmControlPlane counts them too, and its deprecated version is the oldest
// (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/status.go:147-154, 212-230). Its deprecated counters are the
// Machines up to date, and those whose Node is not ready (55-62, 94-108): the Nodes are not in a set.
function controlPlaneProblems(set: ObjectSet): string[] {
  return reporting(set, "KubeadmControlPlane", CONTROL_PLANE).flatMap((each) => {
    const counters = countersOfMachines(set.controlledBy(each, "Machine"));
    const ready = Number(path(each, ...DEPRECATED, "readyReplicas"));

    return [
      ...differing(each, ["status"], { ...counters, version: counters.versions?.[0].version }),
      ...differing(each, DEPRECATED, {
        updatedReplicas: counters.upToDateReplicas,
        unavailableReplicas: Number(counters.replicas) - ready,
      }),
    ];
  });
}

// A MachineDeployment adds up its MachineSets (core/reconcilers/machinedeployment/machinedeployment_status.go:82-100),
// and its deprecated counters theirs: updated the Machines of the newest, unavailable what is missing from the replicas
// that the MachineSets ask, never below zero (core/reconcilers/machinedeployment/machinedeployment_sync.go:257-279).
// It leaves the deprecated ones as they are while it is deleted, and a paused one has no newest after a change of its
// template.
function deploymentProblems(set: ObjectSet): string[] {
  return reporting(set, "MachineDeployment").flatMap((each) => {
    const machineSets = set.controlledBy(each, "MachineSet");
    const { desiredReplicas, ...counters } = total(machineSets.map(countersOf));
    const revisionOf = (object: KubeObject) =>
      Number(object.metadata.annotations?.["machinedeployment.clusters.x-k8s.io/revision"]);
    const [newest] = [...machineSets].sort((a, b) => revisionOf(b) - revisionOf(a));
    const deprecated = (field: string) =>
      Number(sumOf(machineSets.map((object) => path(object, ...DEPRECATED, field) as number)));

    return [
      ...differing(each, ["status"], counters),
      ...(each.metadata.deletionTimestamp !== undefined
        ? []
        : differing(each, DEPRECATED, {
            ...(path(each, "spec", "paused") === true ? {} : { updatedReplicas: countersOf(newest).replicas }),
            readyReplicas: deprecated("readyReplicas"),
            availableReplicas: deprecated("availableReplicas"),
            unavailableReplicas: Math.max(0, Number(desiredReplicas) - deprecated("availableReplicas")),
          })),
    ];
  });
}

// A MachinePool takes its replicas from the pool of its provider, and counts the rest on its Machines when that one
// names their kind; else it takes them as ready and available, and its versions from the Nodes, which are not in a set
// (core/reconcilers/machinepool/machinepool_controller_phases.go:323-329, machinepool_controller_scope.go:51-62 and
// machinepool_controller_status.go:51-107). What is missing in its deprecated counters is unavailable
// (machinepool_controller_noderef.go:140-142), a count that a pool with none leaves out
// (api/core/v1beta2/machinepool_types.go:240). A pool takes the replicas once its provider provisioned it
// (machinepool_controller_phases.go:310-329), so it has none to report until the pool of its provider has some, and
// nothing is missing from none; and it counts its Nodes once it lists a provider ID, so that a pool with none has no
// deprecated counter (machinepool_controller_noderef.go:104-107). Only from v1.15 on has a pool the condition
// `MachinesUpToDate`, and never one whose provider keeps no Machines, from which the controller takes it away; it is
// `True` when that of each Machine is, and while there is none
// (cluster-api-v1.15.1:core/reconcilers/machinepool/machinepool_controller_status.go:113-190).
function poolProblems(set: ObjectSet): string[] {
  return reporting(set, "MachinePool").flatMap((each) => {
    const reference = path(each, "spec", "template", "spec", "infrastructureRef") as Reference;
    const provided = set.named(reference.kind, reference.name);
    const provisioned = path(each, "status", "initialization", "infrastructureProvisioned") === true;
    const replicas = provisioned ? (path(provided, "status", "replicas") as number | undefined) : undefined;
    const desired = countersOf(each).desiredReplicas;
    const withMachines = path(provided, "status", "infrastructureMachineKind") !== undefined;
    const machines = set.controlledBy(each, "Machine");
    const expected: Counters = withMachines
      ? { ...countersOfMachines(machines), replicas }
      : { replicas, readyReplicas: replicas, availableReplicas: replicas, upToDateReplicas: desired };
    const upToDate = conditionOf(each, "MachinesUpToDate");
    const listed = ((path(each, "spec", "providerIDList") ?? []) as string[]).length > 0;
    const missing = Number(replicas ?? 0) - Number(path(each, ...DEPRECATED, "availableReplicas") ?? 0);

    return [
      ...differing(each, ["status"], { ...expected, phase: phaseOfPool(each, provisioned) }),
      ...differing(
        each,
        DEPRECATED,
        listed
          ? { unavailableReplicas: missing === 0 ? undefined : missing }
          : { readyReplicas: undefined, availableReplicas: undefined, unavailableReplicas: undefined },
      ),
      ...(upToDate !== undefined && !withMachines
        ? [`${nameOf(each)}: it has the condition MachinesUpToDate, and its provider keeps no Machines`]
        : []),
      ...(upToDate !== undefined &&
      withMachines &&
      (upToDate.status === "True") !== machines.every((machine) => isTrue(machine, "UpToDate"))
        ? [`${nameOf(each)}: its condition MachinesUpToDate is ${upToDate.status}, and not what its Machines say`]
        : []),
    ];
  });
}

// The phase of a MachinePool, which for a provisioned one compares the replicas that it asks with the deprecated count of
// those ready, 0 when it is left out, and which says no direction when something outside Cluster API sets them
// (core/reconcilers/machinepool/machinepool_controller_phases.go:53-105).
function phaseOfPool(pool: KubeObject, provisioned: boolean): string {
  const asked = Number(countersOf(pool).desiredReplicas);
  const ready = Number(path(pool, ...DEPRECATED, "readyReplicas") ?? 0);
  const managedBy = pool.metadata.annotations?.["cluster.x-k8s.io/replicas-managed-by"];

  if (pool.metadata.deletionTimestamp !== undefined) return "Deleting";
  if (!provisioned) {
    if (path(pool, "status", "nodeRefs") !== undefined) return "Provisioned";
    return path(pool, "status", "initialization", "bootstrapDataSecretCreated") === true ? "Provisioning" : "Pending";
  }
  if (asked === ready) return "Running";
  if (managedBy !== undefined && managedBy !== "false") return "Scaling";
  return asked > ready ? "ScalingUp" : "ScalingDown";
}

// What a Cluster counts of a worker Machine that it owns itself, which stands for one that is asked: a condition that is
// not `True` adds nothing, not a zero (core/reconcilers/cluster/cluster_controller_status.go:281-302).
function countersOfStandAlone(machine: KubeObject): Counters {
  const { readyReplicas, availableReplicas, upToDateReplicas, ...counters } = countersOfMachines([machine]);

  return {
    ...counters,
    desiredReplicas: 1,
    readyReplicas: readyReplicas || undefined,
    availableReplicas: availableReplicas || undefined,
    upToDateReplicas: upToDateReplicas || undefined,
  };
}

// A Cluster repeats the counters of its control plane, of whatever kind, and adds up those of its MachinePools, of its
// MachineDeployments, and of the MachineSets and the worker Machines that it owns itself
// (core/reconcilers/cluster/cluster_controller_status.go:121-206, 208-309). The Cluster of `machine-without-node` had
// not counted its MachineSet yet.
function clusterProblems(set: ObjectSet): string[] {
  return reporting(set, "Cluster").flatMap((cluster) => {
    const reference = path(cluster, "spec", "controlPlaneRef") as Reference;
    const controlPlane = set.named(reference.kind, reference.name);
    // The owner reference that the Cluster has on one of its own names no controller.
    const owned = (kind: string) =>
      set
        .ofKind(kind)
        .filter((object) =>
          object.metadata.ownerReferences?.some(
            (owner) => owner.kind === "Cluster" && owner.name === cluster.metadata.name,
          ),
        );
    const workers = [
      ...[...set.ofKind("MachinePool"), ...set.ofKind("MachineDeployment"), ...owned("MachineSet")].map(countersOf),
      ...owned("Machine")
        .filter((machine) => machine.metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined)
        .map(countersOfStandAlone),
    ];

    return [
      ...differing(cluster, ["status", "controlPlane"], { ...total([countersOf(controlPlane)]) }),
      ...differing(cluster, ["status", "workers"], { ...total(workers) }),
    ];
  });
}

// The development provider puts the container of a control plane Machine behind the load balancer once it is there, and
// writes its weight on the DevMachine, 0 as the Machine is deleted; that of a worker has none
// (test/infrastructure/docker/internal/controllers/backends/docker/dockermachine_backend.go:106-111, 257-294).
function weightProblems(set: ObjectSet): string[] {
  return set.objects
    .filter((object) => object.kind === "DevMachine")
    .flatMap((each) => {
      const [machine] = set.machinesOf(each) ?? [];
      const balanced =
        machine?.metadata.labels?.["cluster.x-k8s.io/control-plane"] !== undefined &&
        isTrue(each, "ContainerProvisioned");
      const weight = machine?.metadata.deletionTimestamp === undefined ? "100" : "0";

      return differing(each, ["metadata", "annotations"], {
        "devmachine.infrastructure.cluster.x-k8s.io/weight": balanced ? weight : undefined,
      });
    });
}

// Whether the versions of a plan lead from one to another, each later than the one before it and at most so many minors
// away, the first of them the one that the parts ahead of the others have taken; none lead from a version to itself.
function leads(plan: readonly string[], from: string, to: string, minors: number, ahead: readonly string[]): boolean {
  const steps = [from, ...plan];
  const minorOf = (version: string) => Number(version.split(".")[1]);

  return (
    steps.at(-1) === to &&
    plan.every((version, i) => byVersion(version, steps[i]) > 0 && minorOf(version) - minorOf(steps[i]) <= minors) &&
    ahead.every((version) => version === plan[0])
  );
}

// What a line of `TopologyReconciled` says of the versions of a kind: the kind, what its objects do, and the versions.
const UPGRADE_LINE = /^\s*\* ([A-Z]\w+?)s? (?:.*? )??(pending upgrade|upgrading|upgrade) to version (.+)$/gm;

// The upgrade of a managed topology, in the status of its Cluster, in its message and in its annotation:
// - a plan leads to the version of the topology, for the control plane from its own, a minor at a time, and for the
//   workers from the oldest of them, three minors at most at a time. Its first version stays in it until every worker
//   has it, so those ahead of the oldest are at that one (exp/topology/desiredstate/upgrade_plan.go:48-137, 141-285;
//   exp/topology/desiredstate/desired_state.go:1159-1177);
// - a line names the plan of what waits, and for what takes a step or defers it the version of the control plane, with
//   the rest of the plan for what takes it (core/reconcilers/topology/cluster/status.go:245-264, 282-292, 340-353). A
//   plan with a step less can give the same line, so the plans are held by the versions of the parts;
// - the annotation says the step, the version of the control plane, while the hook after the upgrade is still to be
//   called. With the gate of the hooks off, which a set shows by no hook that waits and none that blocks, it says it
//   while there is a plan (exp/topology/desiredstate/desired_state.go:768-784).
function upgradeProblems(set: ObjectSet): string[] {
  return reporting(set, "Cluster").flatMap((cluster) => {
    const wanted = path(cluster, "spec", "topology", "version") as string | undefined;
    const { kind, name } = path(cluster, "spec", "controlPlaneRef") as Reference;
    const at = path(set.named(kind, name), "spec", "version") as string | undefined;

    if (wanted === undefined || at === undefined) return [];

    const planOf = (part: string) =>
      ((path(cluster, "status", part, "upgradePlan") ?? []) as { version: string }[]).map(({ version }) => version);
    const [ofControlPlane, ofWorkers] = [planOf("controlPlane"), planOf("workers")];
    // With no worker, and with none that asks for a version, there is nothing to plan.
    const [oldest = wanted, ...ahead] = [
      ...new Set(
        [...set.ofKind("MachineDeployment"), ...set.ofKind("MachinePool")].flatMap(
          (each) => (path(each, "spec", "template", "spec", "version") as string | undefined) ?? [],
        ),
      ),
    ].sort(byVersion);
    const plans = [
      { part: "controlPlane", plan: ofControlPlane, from: at, minors: 1, ahead: [] },
      { part: "workers", plan: ofWorkers, from: oldest, minors: 3, ahead },
    ];
    const message = conditionOf(cluster, "TopologyReconciled")?.message ?? "";
    const lines = [...message.matchAll(UPGRADE_LINE)].flatMap(([line, of, does, versions]) => {
      const plan = of === kind ? ofControlPlane : ofWorkers;
      const rest = plan.filter((version) => version !== at);
      const expected = {
        "pending upgrade": plan.join(", "),
        upgrading: rest.length === 0 ? at : `${at} (${rest.join(", ")} pending)`,
        upgrade: at,
      }[does];

      return versions.replace(/ deferred using .+$/, "") === expected
        ? []
        : [`${nameOf(cluster)}: TopologyReconciled says "${line.trim()}", and should say ${expected || "no version"}`];
    });
    const hooks = cluster.metadata.annotations?.["runtime.cluster.x-k8s.io/pending-hooks"]?.split(",");
    const underWay =
      hooks === undefined && !message.includes("hooks are blocking upgrade")
        ? ofControlPlane.length + ofWorkers.length > 0
        : hooks?.includes("AfterClusterUpgrade") === true;

    return [
      ...plans
        .filter((each) => !leads(each.plan, each.from, wanted, each.minors, each.ahead))
        .map(
          (each) =>
            `${nameOf(cluster)}: status.${each.part}.upgradePlan is ${JSON.stringify(each.plan)}, and should lead from ${[each.from, ...each.ahead].join(" by ")} to ${wanted}`,
        ),
      ...lines,
      ...differing(cluster, ["metadata", "annotations"], {
        "topology.internal.cluster.x-k8s.io/upgrade-step": underWay ? at : undefined,
      }),
    ];
  });
}

// When a MachineHealthCheck lets a Machine be remediated, by how many are unhealthy.
interface Trigger {
  readonly unhealthyLessThanOrEqualTo?: number | string;
  readonly unhealthyInRange?: string;
}

// How many Machines more a MachineHealthCheck lets be remediated: up to the end of the range of its trigger, else up to
// the number or the percentage, rounded down, and up to all of them with no trigger; none when the unhealthy ones are
// not within it (core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:321-322, 388, 731-794). Undefined
// for a trigger that fails the pass before it writes any: a range whose end is under its start, or a limit that is
// neither a number nor a percentage (the same file, 288-291, 775-777, 782-786).
function remediationsAllowed(trigger: Trigger | undefined, checked: number, unhealthy: number): number | undefined {
  const limit = trigger?.unhealthyLessThanOrEqualTo ?? "100%";

  if (trigger?.unhealthyInRange === undefined && typeof limit === "string" && !/^\d+%$/.test(limit)) return undefined;

  const [least, most] = trigger?.unhealthyInRange?.match(/\d+/g)?.map(Number) ?? [
    0,
    typeof limit === "number" ? limit : Math.floor((Number.parseInt(limit, 10) * checked) / 100),
  ];

  if (most < least) return undefined;
  return unhealthy < least || unhealthy > most ? 0 : most - unhealthy;
}

// Whether a MachineHealthCheck found a Machine healthy at its last pass: by its verdict, or, with a `templateRef`, by
// the Node of a Machine that has none, since the check patches no healthy Machine for which it asked no remediation;
// but neither one being deleted nor one on its way to unhealthy, by a condition of the Machine that the check names
// (core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:385-418 and
// machinehealthcheck_controller.go:420-428). v1.15 counts the one on its way to unhealthy too, until its time has
// passed and the check fails
// (cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:412-449), so the release of
// the set says which of the two rules counted it, and the expressions of a check, of v1.15, need not be read here. The
// Nodes are not in a set: a Machine that waits for the timeout of a condition of its Node alone counts here as healthy.
function isHealthyTarget(machine: KubeObject, check: KubeObject, release: string): boolean {
  const countsTheLikely = compareReleases(release, "v1.15.0") >= 0;
  const external = path(check, "spec", "remediation", "templateRef") !== undefined;
  const unasked = external && conditionOf(machine, "HealthCheckSucceeded") === undefined;
  const conditions = path(check, "spec", "checks", "unhealthyMachineConditions") as readonly Condition[] | undefined;

  return (
    (isTrue(machine, "HealthCheckSucceeded") || (unasked && path(machine, "status", "nodeRef") !== undefined)) &&
    machine.metadata.deletionTimestamp === undefined &&
    (countsTheLikely || !conditions?.some(({ type, status }) => conditionOf(machine, type)?.status === status))
  );
}

// A MachineHealthCheck names and counts the Machines of its Cluster that its selector matches, less those that an
// annotation keeps out of it, and the healthy ones among them (machinehealthcheck_controller.go:262-285 and
// machinehealthcheck_targets.go:297-362). A paused one keeps the status of its last pass, which may be older than its
// spec and than its Machines (machinehealthcheck_controller.go:206-208). A pass that fails on its trigger has counted,
// and writes neither `RemediationAllowed` nor `status.observedGeneration` (the same file, 209-228, 288-291).
function healthCheckProblems(set: ObjectSet, release: string): string[] {
  return reporting(set, "MachineHealthCheck")
    .filter((check) => !isTrue(check, "Paused"))
    .flatMap((check) => {
      const trigger = path(check, "spec", "remediation", "triggerIf") as Trigger | undefined;
      const targets = healthCheckTargets(set.objects, check);
      const healthy = targets.filter((machine) => isHealthyTarget(machine, check, release)).length;
      const allowed = remediationsAllowed(trigger, targets.length, targets.length - healthy);

      return [
        ...differing(check, ["status"], {
          expectedMachines: targets.length,
          currentHealthy: healthy,
          remediationsAllowed: allowed,
          targets: targets.length === 0 ? undefined : targets.map((machine) => machine.metadata.name).sort(),
        }),
        ...(allowed === undefined && conditionOf(check, "RemediationAllowed") !== undefined
          ? [`${nameOf(check)}: it says RemediationAllowed, which no pass writes with a trigger that is not valid`]
          : []),
      ];
    });
}

// No status, and no condition, observed a generation after the one of its object, 1 where the file leaves it out.
function generationProblems(set: ObjectSet): string[] {
  return set.objects.flatMap((object) => {
    const generation = object.metadata.generation ?? 1;
    const observed: [string, unknown][] = [
      ["status", path(object, "status", "observedGeneration")],
      ...conditionsOf(object, "status").map((each): [string, unknown] => [
        `condition ${each.type}`,
        each.observedGeneration,
      ]),
    ];

    return observed
      .filter(([, value]) => Number(value) > generation)
      .map(
        ([where, value]) =>
          `${nameOf(object)}: its ${where} observed the generation ${value}, after its own, ${generation}`,
      );
  });
}

// The conditions that a controller writes twice at once, by kind and type: the type of the deprecated one, and its
// reason and severity, which it has unless it is `True`.
const MIRRORS: readonly {
  readonly kind: string;
  readonly type: string;
  readonly deprecated: string;
  readonly because: (condition: Condition) => { reason?: string; severity?: string };
}[] = [
  // core/reconcilers/topology/cluster/status.go:85-338.
  {
    kind: "Cluster",
    type: "TopologyReconciled",
    deprecated: "TopologyReconciled",
    because: ({ reason }) =>
      reason === "ReconcileFailed"
        ? { reason: "TopologyReconcileFailed", severity: "Error" }
        : { reason, severity: "Info" },
  },
  // core/reconcilers/clusterclass/clusterclass_controller_status.go:36-85.
  {
    kind: "ClusterClass",
    type: "RefVersionsUpToDate",
    deprecated: "RefVersionsUpToDate",
    because: ({ status }) =>
      status === "Unknown" ? { reason: "InternalError" } : { reason: "OutdatedRefVersions", severity: "Warning" },
  },
  // The same file, 87-110.
  {
    kind: "ClusterClass",
    type: "VariablesReady",
    deprecated: "VariablesReconciled",
    because: () => ({ reason: "VariableDiscoveryFailed", severity: "Error" }),
  },
];

function mirrorProblems(set: ObjectSet): string[] {
  return MIRRORS.flatMap(({ kind, type, deprecated, because }) =>
    set.ofKind(kind).flatMap((object) => {
      const condition = conditionOf(object, type);
      const mirror = conditionsOf(object, ...DEPRECATED).find((each) => each.type === deprecated);

      if (condition === undefined && mirror === undefined) return [];
      if (condition === undefined || mirror === undefined) {
        return [`${nameOf(object)}: ${type} and its deprecated ${deprecated} are not both there`];
      }

      const { lastTransitionTime: _, ...written } = mirror;
      const expected = {
        type: deprecated,
        status: condition.status,
        ...(condition.status === "True" ? {} : because(condition)),
        ...(condition.message ? { message: condition.message } : {}),
      };

      return isDeepStrictEqual(written, expected)
        ? []
        : [
            `${nameOf(object)}: the deprecated ${deprecated} is ${JSON.stringify(written)}, and should be ${JSON.stringify(expected)}`,
          ];
    }),
  );
}

// The conditions that the summary `Available` of a Cluster reads, before its availability gates, the last one of a
// managed topology alone, and the reasons of `TopologyReconciled` that make it false
// (core/reconcilers/cluster/cluster_controller_status.go:1152-1156, 1170-1177, 1206-1208).
const SUMMARIZED = [
  "Deleting",
  "RemoteConnectionProbe",
  "InfrastructureReady",
  "ControlPlaneAvailable",
  "WorkersAvailable",
  "TopologyReconciled",
];
const TOPOLOGY_ISSUES = ["ReconcileFailed", "ClusterClassNotReconciled"];

// A message inside a summary: on the line of its type, or on lines of its own when it has several or holds a bullet
// (util/conditions/merge_strategies.go:559-596).
const BULLET = /\s*\*\s+/;

function nested(message: string): string {
  if (!message.includes("\n") && !BULLET.test(message)) return ` ${message}`;

  const lines = message.split("\n");
  const bulleted = lines.every((line) => BULLET.test(line));
  const prefixOf = (line: string) => (bulleted ? "  " : BULLET.test(line) ? "    " : "  * ");

  return `\n${lines.map((line) => `${prefixOf(line)}${line}`).join("\n")}`;
}

// `Available` of a Cluster is the summary of its other conditions: false with an issue, else unknown, else true, and it
// repeats the messages of the issues and of the unknown ones, or those of all when it is true. The gates are those of
// the Cluster, else of its class (core/reconcilers/cluster/cluster_controller_status.go:1167-1225;
// util/conditions/summary.go:118-134; util/conditions/merge_strategies.go:215-272, 357-388). The controller writes no
// summary of a paused Cluster, and while it deletes one, an infrastructure cluster or a control plane that is gone is
// no issue (the same controller file, 1142-1150), which no set holds.
function availableProblems(set: ObjectSet): string[] {
  return set.ofKind("Cluster").flatMap((cluster) => {
    const available = conditionOf(cluster, "Available");

    if (available === undefined || path(cluster, "spec", "paused") === true) return [];

    const topology = path(cluster, "spec", "topology", "classRef") as Reference | undefined;
    const clusterClass = topology === undefined ? undefined : set.named("ClusterClass", topology.name);
    const gates = (path(cluster, "spec", "availabilityGates") ??
      path(clusterClass, "spec", "availabilityGates") ??
      []) as { conditionType: string; polarity?: string }[];
    const negative = ["Deleting", ...gates.filter((g) => g.polarity === "Negative").map((g) => g.conditionType)];
    const inputs = [...SUMMARIZED, ...gates.map((gate) => gate.conditionType)]
      .filter((type) => type !== "TopologyReconciled" || topology !== undefined)
      .map((type) => {
        const condition = conditionOf(cluster, type) ?? {
          type,
          status: "Unknown",
          message: "Condition not yet reported",
        };
        const waits =
          type === "TopologyReconciled" &&
          condition.status === "False" &&
          !TOPOLOGY_ISSUES.includes(String(condition.reason));
        const good = waits || condition.status === (negative.includes(type) ? "False" : "True");

        return { ...condition, group: good ? "info" : condition.status === "Unknown" ? "unknown" : "issue" };
      });
    const [status, reason] = inputs.some(({ group }) => group === "issue")
      ? ["False", "NotAvailable"]
      : inputs.some(({ group }) => group === "unknown")
        ? ["Unknown", "AvailableUnknown"]
        : ["True", "Available"];
    const message = inputs
      .filter((input) => input.group !== "info" || (status === "True" && input.message))
      .map((input) => `* ${input.type}:${input.message ? nested(input.message) : ` ${input.reason}`}`)
      .join("\n");

    const written = [available.status, available.reason, available.message];
    const expected = [status, reason, message];

    return isDeepStrictEqual(written, expected)
      ? []
      : [`${nameOf(cluster)}: Available is ${JSON.stringify(written)}, and should be ${JSON.stringify(expected)}`];
  });
}

// The names of objects in a message, as the controllers write them: the kind, or its plural, then a name with its
// namespace or without, or several, each a name with a hyphen, as every name of a set is.
const NAMED =
  /\b([A-Z][A-Za-z]+) ((?:[a-z0-9]+(?:-[a-z0-9]+)+\/)?[a-z0-9]+(?:-[a-z0-9]+)+(?:, [a-z0-9]+(?:-[a-z0-9]+)+)*)/g;
// The container of a machine of the development provider, by its provider ID.
const PROVIDER_ID = /docker:\/{4}[a-z0-9-]+/g;

// Every object that a condition names in its message is in the set: a Node by the reference of its Machine, a container
// by the provider ID of its Machine.
function namedProblems(set: ObjectSet): string[] {
  const held = new Set(
    set.objects.flatMap((object) => [
      `${object.kind} ${object.metadata.name}`,
      `Node ${path(object, "status", "nodeRef", "name")}`,
      path(object, "spec", "providerID"),
    ]),
  );

  return set.objects.flatMap((object) => {
    const text = [...conditionsOf(object, "status"), ...conditionsOf(object, ...DEPRECATED)]
      .map(({ message }) => message ?? "")
      .join("\n");
    // A kind is singular, or plural before the names of several.
    const named = [...text.matchAll(NAMED)].flatMap(([, kind, names]) =>
      names
        .split(", ")
        .map((name) => name.split("/").at(-1))
        .filter((name) => !held.has(`${kind} ${name}`) && !held.has(`${kind.replace(/s$/, "")} ${name}`))
        .map((name) => `${kind} ${name}`),
    );
    const containers = (text.match(PROVIDER_ID) ?? []).filter((id) => !held.has(id));

    return [...new Set([...named, ...containers])].map(
      (name) => `${nameOf(object)}: a message names ${name}, which is not in the set`,
    );
  });
}

// The times that a certificate is good until, which are after the capture.
const EXPIRIES = ["certificatesExpiryDate", "machine.cluster.x-k8s.io/certificates-expiry"];

// The times of a value, by the path of each, but the expiry of a certificate.
function timesOf(value: unknown, at = ""): [string, string][] {
  if (typeof value === "string") return isTime(value) ? [[at, value]] : [];
  return Object.entries((value ?? {}) as Record<string, unknown>)
    .filter(([key]) => !EXPIRIES.includes(key))
    .flatMap(([key, item]) => timesOf(item, `${at}.${key}`));
}

// Every time of an object is between its creation and the capture.
function timeProblems(set: ObjectSet): string[] {
  return set.objects.flatMap((object) => {
    const created = Date.parse(String(object.metadata.creationTimestamp));

    return timesOf(object)
      .filter(([, time]) => Date.parse(time) < created || Date.parse(time) > Date.parse(CAPTURE_TIME))
      .map(([at, time]) => `${nameOf(object)}: ${at} is ${time}, before its creation or after the capture`);
  });
}

// The claim and the address of an IPAM provider name each other: the address in the status of a claim is there and names
// that claim, and an address whose claim is there names the pool of it, which the webhook asks
// (core/webhooks/admission/ipaddress.go:131-153).
function addressProblems(set: ObjectSet): string[] {
  const claims = set.ofKind("IPAddressClaim", IPAM);
  const addresses = set.ofKind("IPAddress", IPAM);
  const claimOf = (address: KubeObject) => path(address, "spec", "claimRef", "name");

  return [
    ...claims.flatMap((claim) => {
      const name = path(claim, "status", "addressRef", "name");
      const address = addresses.find((each) => each.metadata.name === name);

      if (name === undefined) return [];
      if (address === undefined) return [`${nameOf(claim)}: its address ${name} is not in the set`];
      return claimOf(address) === claim.metadata.name
        ? []
        : [`${nameOf(claim)}: its address ${name} is for the claim ${claimOf(address)}`];
    }),
    ...addresses.flatMap((address) => {
      const claim = claims.find((each) => each.metadata.name === claimOf(address));

      return claim === undefined ? [] : differing(address, ["spec"], { poolRef: path(claim, "spec", "poolRef") });
    }),
  ];
}

const RULES = [
  ownerProblems,
  machineProblems,
  machineSetProblems,
  controlPlaneProblems,
  deploymentProblems,
  poolProblems,
  clusterProblems,
  weightProblems,
  upgradeProblems,
  healthCheckProblems,
  generationProblems,
  mirrorProblems,
  availableProblems,
  namedProblems,
  timeProblems,
  addressProblems,
];

// One line for each disagreement of the objects of a set, none when they agree, by the release of Cluster API that its
// README names. A Cluster whose class is in another namespace is read with it (`fixtureSetWithClass`).
export function coherenceProblems(objects: readonly KubeObject[], release: string): string[] {
  const set = new ObjectSet("", objects);

  return RULES.flatMap((rule) => rule(set, release));
}
