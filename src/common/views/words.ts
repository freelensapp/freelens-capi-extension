/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The words of the views that the closed sets of SPEC-0003 give (DESIGN.md, "Words").

import type { ActivityName, DeprecatedReason, Health, ProviderRole } from "../status/index";
import type { StageId, StageState } from "./machine-details";

// The activities in the order of the closed set of SPEC-0003, "The closed sets", in which the views list them and
// the list sorts its rows (SPEC-0004, P28). The order is the model's: a unit test compares the two.
export const ACTIVITY_ORDER = [
  "Deleting",
  "Paused",
  "Rollout paused",
  "Provisioning",
  "Upgrading",
  "Rolling out",
  "Scaling up",
  "Scaling down",
  "Remediating",
  "Updating",
  "Replacing",
] as const satisfies readonly ActivityName[];

// Every activity of the model is in the order: a name that the model adds and that is missing here fails the type
// check.
type Missing = Exclude<ActivityName, (typeof ACTIVITY_ORDER)[number]>;
const COVERS_EVERY_ACTIVITY: [Missing] extends [never] ? true : never = true;

void COVERS_EVERY_ACTIVITY;

// The words of the list of Machines (SPEC-0008, "Words"; DESIGN.md, "Words"): the roles Control plane and Worker
// (fact 3), the mark Gone of a Node that was deleted (SPEC-0001, R2.44), wanted and reported for the two versions of
// a cell (P4), and the marks Updating and Not up to date of `UpToDate` (P4), each as written.
export const MACHINE_WORDS = {
  controlPlane: "Control plane",
  worker: "Worker",
  gone: "Gone",
  wanted: "wanted",
  reported: "reported",
  updating: "Updating",
  notUpToDate: "Not up to date",
} as const;

// The words of the details of a Machine (SPEC-0008, "Words"; DESIGN.md, "Words"), which no other module spells:
// "Reports", the label of the lines of `nodeInfo`, and "More", the label of the disclosure row of the Node section
// ("The details", 4); the two flags of `initialization` ("The details", 8), Provisioned as DESIGN.md has it and
// "Data Secret created"; the five states of a stage of a deletion, "limit" and "no limit" (P6); "rolled <n> days
// before" for the threshold of the certificates (P5); and the sentences that the sections say beside a fact: that the
// label of the name of the control plane may be a hash (fact 3), that the data Secret is never read (SPEC-0001, A3),
// what the limit of the Node stage counts from at v1.14 and at v1.15, while the status holds no start of that stage
// (P6, fact 9), and that the taints reach the Node only while the feature gate is on, whose default is not the same in
// the two releases and is not named (fact 10).
export const MACHINE_DETAIL_WORDS = {
  reports: "Reports",
  more: "More",
  dataSecretCreated: "Data Secret created",
  provisioned: "Provisioned",
  done: "done",
  inProgress: "in progress",
  notYet: "not yet",
  skipped: "skipped",
  didNotRun: "did not run",
  limit: "limit",
  noLimit: "no limit",
  rolledBefore: (days: number) => `rolled ${days} days before`,
  taintsNote: "Reach the Node only while the feature gate MachineTaintPropagation is on",
  controlPlaneNameNote: "The label holds a hash of the name when the name is longer than 63 characters",
  dataSecret: "data Secret",
  dataSecretNote: "not read: this extension never reads the Secret of the bootstrap data",
  // A KubeadmConfig whose Cluster the view does not know: the tree of that Cluster is the one view that opens it.
  configNoTree: "It opens in the tree of its Cluster, which the view does not know.",
  nodeLimitNote: "Cluster API v1.14 counts it from the start of the deletion, v1.15 from the start of this stage",
} as const;

// The words of the actions on a Machine (SPEC-0021, "When an action is off", "What the confirmations say", "What the
// user sees afterwards"; DESIGN.md, "Actions"): the deletion.
export const MACHINE_ACTION_WORDS = {
  deleteLabel: "Delete",
  deleteTitle: (name: string) => `Delete Machine ${name}`,
  holdsTitle: "What can hold it",
  // Why it is off.
  gone: "The Machine is not there any more.",
  notReadAgain: "The Machine could not be read again, so what this rests on is not known.",
  deleting: "It is already being deleted.",
  loading: "Still loading what this rests on.",
  leftNotRead: "What would be left of its control plane is not known: it was not read.",
  leftNotTold:
    "What would be left of its control plane is not known: its Cluster does not say whether it ever started.",
  last: "It is the last control plane Machine: the workload cluster would be lost with it. To remove the cluster, delete the Cluster.",
  anotherGoing: (name: string) =>
    `${name}, of the same control plane, is being deleted. Wait until it is replaced: one at a time.`,
  // `isDrained`, here and below: its Pods are moved first, so they have been by then.
  halfway: (why: string, isDrained: boolean) =>
    `The deletion would stop halfway${isDrained ? ", with its Pods already moved" : ""}: ${why}`,
  etcdWouldLack: (healthy: number, members: number, needed: number, names: string) =>
    `etcd, the database of the control plane, would have ${healthy} healthy of ${members} ${members === 1 ? "member" : "members"}, and needs ${needed}. Not healthy: ${names}.`,
  noOtherHealthy: (names: string) => `no other Machine of the control plane is healthy: ${names}.`,
  // What happens then: to its Node.
  noNode: "Its machine goes away.",
  ownerGoing: (kind: string) =>
    `Its machine goes away, and its Pods are not moved first: its ${kind} is being deleted.`,
  noOtherMember:
    "Its machine goes away. Its Pods are not moved first and its Node is not removed: the Cluster has no other control plane Machine.",
  nodeNotRead: (what: string) =>
    `Its machine goes away. Whether its Pods are moved first is not known: ${what} was not read.`,
  nodeLoading: (what: string) =>
    `Its machine goes away. Whether its Pods are moved first is not known: ${what} is still loading.`,
  excluded: "Its Pods are not moved first: it is marked not to be drained. Its Node and its machine go away.",
  drained: "Its Pods are moved to other Nodes. Then its Node and its machine go away.",
  // And what takes its place.
  setMakesOne: "Once it is gone, its MachineSet makes a new one.",
  setMakesOneOrRolls: "Once it is gone, its MachineSet makes a new one, unless the rollout goes on first.",
  deploymentMakesOne: "Once it is gone, a new one is made from the new template of its MachineDeployment.",
  surplus: (kind: string) => `No new one is made: its ${kind} has more Machines than it wants.`,
  // Of its MachineSet alone: where the current one still grows, the rollout goes on with a new one of that.
  rolloutTakesIt: "Its MachineSet makes no new one: the rollout was to take one of its Machines away anyway.",
  etcdMemberRemoved: "Its etcd member is removed.",
  controlPlaneReplacing: "Its control plane is replacing its Machines, and can still make a new one.",
  controlPlaneMakesOne: "Once it is gone, its control plane makes a new one. Until then it has one member less.",
  ownerDecides: (kind: string) => `Its ${kind} decides whether a new one is made.`,
  poolDecides: "Its infrastructure provider decides whether a new one is made.",
  poolStillAsks: (count: number) => `The MachinePool still asks for ${count}.`,
  noNewOne: "No new one is made.",
  noOwner: "No new one is made: nothing owns this Machine.",
  ownerNotRead: (kind: string) => `Its ${kind} was not read, so whether a new one is made is not known.`,
  // What can hold it.
  drainNoLimit: "Moving the Pods has no limit of time: one that may not be moved holds it.",
  drainLimit: (limit: string) => `After ${limit} it stops waiting for the Pods.`,
  // In its place where the volumes are not waited for next.
  drainLimitAlone: (limit: string) => `After ${limit} it stops waiting for the Pods, and goes on.`,
  volumesNoLimit:
    "The volumes of its Node have to be detached first, with no limit of time: a Pod that stays keeps its own.",
  volumesLimit: (limit: string) => `The volumes of its Node have to be detached first: it waits for ${limit} at most.`,
  unreachable: "The workload cluster does not answer: the deletion can wait for as long as that lasts.",
  unreachableLimited:
    "The workload cluster does not answer: the deletion can wait well past these limits, then it goes on by itself.",
  hooks: (keys: string) => `It waits until somebody takes off: ${keys}.`,
  paused: "It is paused, by itself or with its Cluster: nothing moves until the pause ends.",
  controlPlanePaused: (isDrained: boolean) =>
    `Its control plane is paused: the deletion stops halfway${isDrained ? ", with the Pods already moved," : ""} until the pause ends.`,
  machineSetPaused: "Its MachineSet is paused: no new one is made until the pause ends.",
  // Of the MachineDeployment that makes the new one in the place of its MachineSet.
  deploymentPaused: "Its MachineDeployment is paused: no new one is made until the pause ends.",
  rolloutsPaused: "The rollouts of its MachineDeployment are paused: no new one is made until they are resumed.",
  currentSetPaused:
    "The current MachineSet of its MachineDeployment is paused: no new one is made until the pause ends.",
  othersGoing: (kind: string) =>
    `Other Machines of its ${kind} are being deleted already: the new one can wait until they are gone too.`,
  newNotAvailable:
    "The new Machines of its MachineDeployment are not all available: the new one can wait until they are.",
  controlPlaneHolds: (activity: string) => `The control plane is ${activity}: the new one can wait until it is done.`,
  upgradeHolds: (version: string) =>
    `The control plane waits for its upgrade to ${version}: the new one can wait until it is done.`,
  versionsHold: (own: string, plane: string, kind: string) =>
    `Its ${kind} is at ${own} and the control plane at ${plane}: the new one can wait until they are the same.`,
  kubeadmWaits: (version: string) =>
    `Its control plane waits for its upgrade to ${version}: no new one is made until that begins.`,
  othersNotHealthy: (names: string) =>
    `Its control plane makes a new one only once its other Machines are healthy. Not healthy, or not known: ${names}.`,
  mayRefuse: (names: string, count: number, isDrained: boolean) =>
    `Its control plane may refuse to let it go${isDrained ? ", with its Pods already moved" : ""}: whether ${names} ${count === 1 ? "is" : "are"} healthy is not known.`,
  notUndone: "A deletion cannot be stopped once it has begun.",
  // The notification (G7).
  accepted: (name: string) => `Asked to delete Machine ${name}. Its details show how far it is.`,
  acceptedLate: (name: string) => `Machine ${name} is being deleted, or is gone already.`,
  // On the stage of the hooks before the end, while its control plane holds it (F10).
  held: (why: string) => `Its control plane holds it: ${why}`,
  etcdLacks: (healthy: number, members: number, needed: number, names: string) =>
    `etcd, its database, has ${healthy} healthy of the ${members} ${members === 1 ? "member that stays" : "members that stay"}, and needs ${needed}. Not healthy: ${names}.`,
  noOtherOfItsHealthy: (names: string) => `no other of its Machines is healthy: ${names}.`,
} as const;

// The three marks of a Machine (SPEC-0021, "The menu", "When an action is off", "What the confirmations say"): what a
// deletion says too is in `MACHINE_ACTION_WORDS`. A `kind` is that of the owner, as written on the object.
export const MACHINE_MARK_WORDS = {
  menu: "More actions",
  // The items, each with the one that takes its mark off.
  set: { first: "Mark to go first", remediate: "Force remediation", skip: "Skip remediation" },
  unset: { first: "Unmark as first to go", remediate: "Withdraw the remediation", skip: "Stop skipping remediation" },
  title: (item: string, name: string) => `${item}: Machine ${name}`,
  // Why one is off.
  skipped: "Remediation is skipped for this Machine. Stop skipping it first.",
  checksNotRead: "The health checks were not read, so who would act on it is not known.",
  noCheck: "No health check watches this Machine, so nothing would act on it.",
  ownerRemediatesNone: (kind: string) => `Its ${kind} does not remediate its Machines.`,
  noOwnerRemediates: "Nothing owns this Machine, so nothing remediates it.",
  onlyMember: "It is the only Machine of its control plane, which cannot replace it.",
  replacedAlready: "Its MachineDeployment is replacing it already, or will when its rollouts are resumed.",
  // In its place under OnDelete.
  replacedOnDelete:
    "Its MachineSet is not the current one, and remediates none. The strategy of its MachineDeployment is OnDelete: a Machine is replaced only when somebody deletes it.",
  wouldRefuse: (why: string) => `Its control plane would refuse: ${why}`,
  ownerGoing: (kind: string) => `Its ${kind} is being deleted, and all its Machines with it.`,
  nothingScales: "Nothing scales it down.",
  // Mark to go first, and its end.
  goesFirst: (kind: string) => `Nothing is deleted now. When its ${kind} scales down, this Machine goes first.`,
  mayFollow: (kind: string) => `Its ${kind} may follow the mark, and need not.`,
  removingNow: "Its control plane is removing Machines now: its next step can delete this one, up to date or not.",
  mayBeRemoving:
    "Whether its control plane is removing Machines now is not known: if it is, its next step can delete this one, up to date or not.",
  olderFirst: "Its MachineDeployment can take a Machine of an older MachineSet before it.",
  rolloutToo: "A rollout takes it first too.",
  usualOrder: (kind: string) => `When its ${kind} scales down, it goes by the usual order.`,
  // Force remediation, and its end.
  memberChecked:
    "Its control plane checks that it can do without it. If it cannot, nothing is deleted, and the details say why.",
  forced: (check: string, kind: string) =>
    `The health check ${check} declares it unhealthy, and its ${kind} deletes it, as with Delete: its Pods are moved first, and a new one is made.`,
  // In its place where the Pods are not moved, or where no new one is made: the lines of Delete say which follow it.
  forcedAsDelete: (check: string, kind: string) =>
    `The health check ${check} declares it unhealthy, and its ${kind} deletes it, as with Delete.`,
  forcedExternal: (check: string) =>
    `The health check ${check} asks an external controller to repair it, in its own way.`,
  notReadyMeanwhile: "From then on it counts as not ready and not available, until it is deleted or you withdraw this.",
  behindOthers: "It can wait behind other remediations: the details say so.",
  heldBack: (check: string, why: string) => `The health check ${check} is held back. ${why}.`,
  oneTooMany: (check: string) =>
    `With this one too many Machines are unhealthy: ${check} then starts no remediation at all, this one included, until fewer are.`,
  memberNotKnown: (names: string, count: number) =>
    `Its control plane may refuse to delete it: whether ${names} ${count === 1 ? "is" : "are"} healthy is not known.`,
  controlPlanePaused: "Its control plane is paused: it deletes nothing until the pause ends.",
  machineSetPaused: "Its MachineSet is paused: it deletes nothing until the pause ends.",
  controlPlaneHolds: (activity: string) =>
    `The control plane is ${activity}: its MachineSet can delete nothing until it is done.`,
  upgradeHolds: (version: string) =>
    `The control plane waits for its upgrade to ${version}: its MachineSet can delete nothing until it is done.`,
  versionsHold: (own: string, plane: string) =>
    `Its MachineSet is at ${own} and the control plane at ${plane}: it can delete nothing until they are the same.`,
  kubeadmWaits: (version: string) =>
    `Its control plane waits for its upgrade to ${version}: it deletes nothing until that begins.`,
  forceNotUndone: "Until the deletion begins you can withdraw it. After that it cannot be stopped.",
  judgedAgain: "The health check judges it again. A Machine that is healthy stays.",
  // Skip remediation, and its end.
  leftOut:
    "Its health checks leave it out: it is not replaced when it turns unhealthy. It can still go by a scale down, a rollout or a deletion.",
  leftOutLater: "No health check watches it now. The mark counts if one does later.",
  alreadyBegun: "A remediation has begun already, and goes on.",
  lookedAtAgain: "Its health checks look at it again, and can replace it at once if it is unhealthy.",
  // Of either, with none that watches it.
  nothingWatches: "No health check watches it now, so taking the mark off changes nothing until one does.",
  // Who can set again a mark that is taken off.
  setBy: (manager: string) => `${manager} set this mark, and can set it again.`,
  setByTemplate: (kind: string) => `The template of its ${kind} sets this mark, and puts it back.`,
  // The confirmation of Delete, for a member whose remediation can be forced.
  safer: "Force remediation is safer here: the control plane checks its etcd before the Pods are moved, not after.",
  // The notifications (G7); that of a mark that was taken off is one for the three.
  accepted: {
    first: (name: string) => `Machine ${name} is marked to go first.`,
    remediate: (name: string) => `Asked to remediate Machine ${name}. Its details show how far it is.`,
    skip: (name: string) => `Remediation is skipped for Machine ${name}.`,
  },
  takenOff: (name: string) => `The mark is off Machine ${name}.`,
  remediateLate: (name: string) => `Machine ${name} is marked to be remediated.`,
  // The row of the section Place.
  row: "Marks",
  marked: {
    first: "Goes first at a scale down",
    remediate: "To be remediated",
    skip: "Left out by its health checks",
  },
  notActedYet: "To be remediated, and no health check has acted on it yet",
} as const;

// The label of each stage of the deletion of a Machine, in the order of the controller (SPEC-0008, P6, fact 9). The
// reason of `Deleting`, the stage as the project names it, shows as written beside the label of the stage that it
// names.
export const STAGE_LABELS: Readonly<Record<StageId, string>> = {
  "pre-drain": "Pre-drain hooks",
  drain: "Drain",
  volumes: "Volumes",
  "pre-terminate": "Pre-terminate hooks",
  infrastructure: "Infrastructure",
  bootstrap: "Bootstrap",
  node: "Node",
};

// The word of each state of a stage (SPEC-0008, P6, "Words").
export const STAGE_STATE_WORDS: Readonly<Record<StageState, string>> = {
  done: MACHINE_DETAIL_WORDS.done,
  "in-progress": MACHINE_DETAIL_WORDS.inProgress,
  "not-yet": MACHINE_DETAIL_WORDS.notYet,
  skipped: MACHINE_DETAIL_WORDS.skipped,
  "did-not-run": MACHINE_DETAIL_WORDS.didNotRun,
};

// The roles of the objects of a provider, in the words of the closed set of SPEC-0003, the eight of `ProviderRole`
// (SPEC-0003, P15; DESIGN.md, "Words"), which the tree writes after the name of such an object (SPEC-0005, P9).
export const ROLE_WORDS = {
  "infrastructure-cluster": "infrastructure cluster",
  "control-plane": "control plane",
  "infrastructure-machine": "infrastructure machine",
  "bootstrap-config": "bootstrap config",
  "infrastructure-machine-pool": "infrastructure machine pool",
  "ipam-pool": "IPAM pool",
  "remediation-request": "remediation request",
  template: "template",
} as const satisfies Record<ProviderRole, string>;

// Why an object has no health, by what the status model says of it (SPEC-0003, "Health"), in the tooltip of its N/A:
// the words of the tree (SPEC-0005, P10, P11), which the Status of a MachineSet takes in its list (SPEC-0009, "The
// lists").
export const NO_HEALTH_WORDS = {
  deleting: "No health: it is deleting. The stage of its deletion is in its details.",
  "no status": "Its kind has no status.",
} as const satisfies Record<Extract<Health, { health: "none" }>["because"], string>;

// What the health of an object of a provider rests on when it writes no condition that sums it up and the field of its
// contract is `true` (SPEC-0003, P15): the words of its Status and the lines of their tooltip, in the tree (SPEC-0005,
// P10), in the list of the control planes and in the details of both.
export const CONTRACT_BASIS_WORDS = {
  ready: "Ready by its contract",
  why: (field: string) => [`${field}: true`, "It writes no condition that sums it up."],
} as const;

// The words of the details of a Cluster: after "Stage: ", while its Deleting tells no stage (SPEC-0026, P9).
export const CLUSTER_DETAIL_WORDS = {
  noStage: "none written yet",
} as const;

// The words of the rows of the providers (SPEC-0016, P2, P3): what Version and Namespace say beside a value, and the
// tooltips of the two and of Recorded by.
export const PROVIDER_WORDS = {
  wanted: (version: string) => `, wanted ${version}`,
  provisioning: (version: string | undefined) => (version === undefined ? "Provisioning" : `Provisioning ${version}`),
  inventory: (values: readonly string[]) => `inventory ${values.join(", ")}`,
  noVersion: "no version",
  notWritten: "not written",
  notInstalled: "No version is installed yet.",
  notInstalledNorSet: "No version is installed, and none is set yet.",
  entryNotUpdated:
    "clusterctl wrote the entry of the inventory, and the Cluster API Operator does not update the entry.",
  namedByDefinitions: (count: number) => `Named by ${count === 1 ? "its definition" : `its ${count} definitions`}.`,
  namedByDeployments: (deployments: readonly string[]) => `Named by ${deployments.join(", ")}.`,
  definitionsLeft: "Deleting a provider leaves its definitions.",
  // For the sources that were not read over the whole cluster, by their nouns joined, under clusterctl or Operator.
  otherNotRead: (nouns: string) =>
    `The ${nouns} were not read over the whole cluster: whether they record this provider too is not known.`,
  notReadYet: "The objects that record a provider were not read yet.",
  namespaceNotReadYet: "The objects that would name its namespace were not read yet.",
  clustersNotServed: "The providers are read only where the cluster serves the Clusters at v1beta2.",
  disagree: "The Deployments and the object of the Cluster API Operator do not agree.",
} as const;

// The words of the page of the providers (SPEC-0016, P5, P6, P12, "The page and its list", "The states that are not the
// happy one"): what the title of the column Clusters says of the filter; why a cell has no value, by the column; what a
// search that matches no provider says; and what the details say of a label with no provider, or with none any more.
export const PROVIDERS_PAGE_WORDS = {
  clustersNote: "The Clusters of the namespaces that the filter selects. The filter leaves out no provider.",
  noClusterField: "No field of a Cluster names a provider of this type.",
  noClusterServed: "No Cluster read in the namespaces selected names a kind of this provider.",
  clustersNotServed: "This cluster serves no Cluster at v1beta2, so none is counted.",
  machinesNotServed: "This cluster serves no Machine at v1beta2, which names the bootstrap provider of a Cluster.",
  notCounted: (noun: string, permission: string | undefined) =>
    `The ${noun} could not all be read in the namespaces selected${permission === undefined ? "." : `: reading them takes ${permission}.`}`,
  inventoryNoStatus: "The inventory of clusterctl records no status.",
  noOperatorObject: "No object of the Cluster API Operator names this provider.",
  deleting: (kind: string) => `This ${kind} is being deleted, and has no health.`,
  noMessage: "No condition says more, and no controller is not available.",
  controllerNoReason: "The controller is not available, and no reason is written.",
  noAge: "No object records this provider.",
  noMatch: (text: string) => `No providers match ${text}`,
  clustersNotSearched: "The names of the Clusters were not all searched, since they could not all be read.",
  contractReported: (contract: string) => `reported ${contract}`,
  notFound: (label: string) => `No provider ${label} was found.`,
  gone: "This provider is not there any more.",
  definitionsNotListed:
    "The definitions of this cluster could not be listed, so the kinds and the contracts of the providers, and the Clusters that each serves but the core, are not known.",
  definitionsPermission: "Listing them takes list on customresourcedefinitions of apiextensions.k8s.io.",
} as const;

// The words of the sections of the details of a provider (SPEC-0016, "The details", 2 to 6; P7 to P10): why a section has
// no row; the four conditions of the operator, and what a row says beside one or in its place (P7); and the settings of
// P9, by the member that each shows.
export const PROVIDER_DETAILS_WORDS = {
  noDeployment: "No Deployment of this provider was read.",
  noEntry: "No object of the inventory of clusterctl names this provider.",
  installed: "Version installed",
  wanted: "Version wanted",
  noneInstalled: "None yet",
  notSet: "Not set: the operator chooses it",
  wantedNote: "A version that is set can be the choice of the operator, which fills an empty one.",
  watchedNamespace: "Watched namespace",
  watchedNamespaceNote: "Deprecated by the project",
  preflight: "Preflight checks",
  providerInstalled: "Installed",
  upgraded: "Upgraded",
  controllerReady: "Controller ready",
  notReadYet: "Not written: the operator did not read this object yet.",
  readAndSilent: "Not written: the operator read this object. If this lasts, its log says why.",
  notWritten: "Not written.",
  preflightNotPassed: "Not written: the preflight checks have not passed.",
  laterStep: "Not written: a later step has not ended. If this lasts, the log of the operator says why.",
  staysInstalled: (version: string) => `${version} stays installed: a later step failed.`,
  onlyUpgrade: "Not written: only an upgrade writes it.",
  followsInstall: "Not written: it follows the install.",
  readyNote: "The operator rewrites the reason and the message only when the status changes.",
  readyNotUpdated: "Not updated while Installed is not True.",
  atNoVersion: "at no version",
  noContract: "This definition declares no contract.",
  everyCluster: "Every Cluster",
  openProvider: "Open the provider",
  options: {
    configSecret: "Variables and credentials",
    additionalManifests: "Additional manifests",
    fetchConfig: "Components fetched by",
    patchCount: "Patches",
    featureGates: "Feature gates",
    cacheNamespace: "Namespace watched",
    maxConcurrentReconciles: "Concurrent reconciles",
    verbosity: "Log verbosity",
    replicas: "Replicas set",
    additionalArgs: "Arguments of the manager",
    container: (name: string) => `Container ${name}`,
    imagePullSecrets: "Image pull Secrets",
    additionalDeployments: "Additional Deployments",
  },
  secret: (address: string) => `Secret ${address}`,
  configMap: (address: string) => `ConfigMap ${address}`,
  fetchedBy: { url: "URL", oci: "OCI", selector: "ConfigMaps by selector" },
  gate: (name: string, on: boolean) => `${name} ${on ? "Enabled" : "Disabled"}`,
  containerArgs: (names: readonly string[]) => `Arguments: ${names.join(", ")}`,
  // Joined, not written in one string: the check of the variables of a ClusterClass takes that word before a colon for a
  // field (`src/renderer/read-only.test.ts`).
  containerEnv: (names: readonly string[]) => ["Environment variables", names.join(", ")].join(": "),
} as const;

// The words of who sets the replicas of an object that a kind with replicas shares (SPEC-0009, P8; SPEC-0010, P7,
// "Words"): the three answers of the topology of its Cluster, and, for a control plane, which is no entry of a list of
// its topology, "no topology found" in the place of the third (SPEC-0011, P8); that of the MachineDeployment that
// controls a MachineSet; and the bounds that the annotations of the object give to an autoscaler, each value as written
// and N/A for the one that is missing, with their tooltip. Then why a value of such an object is missing, and why no
// version is reported (SPEC-0009, "Notes and deviations"): at 0, in the word of what its counters count, or with none
// while that word is pending; and past 0, the field that is not written. Last, the tooltip of the Condition of an object
// that is deleting, alone while its `Deleting` has no message (SPEC-0009, "The lists", Condition), for a
// ClusterResourceSet (SPEC-0014, P2) and for an IPAddressClaim (SPEC-0015, P2), and over the reason and the message of
// that condition for a control plane (SPEC-0011, "The list", Condition).
export const REPLICA_WORDS = {
  setByTopology: "set by the topology of its Cluster",
  // After it in the row Desired, while the entry and the object hold two numbers.
  asksFor: (count: number) => `, which asks for ${count}`,
  asksForNote: "The topology has not given this number to the object yet.",
  notSetByTopology: "not set by the topology",
  noTopologyEntry: "no entry of the topology found",
  noTopology: "no topology found",
  setByOwner: "set by its MachineDeployment",
  autoscalerBounds: (min: string | undefined, max: string | undefined) =>
    `Autoscaler bounds: ${min ?? "N/A"} to ${max ?? "N/A"}`,
  autoscalerBoundsNote:
    "The bounds are those that the annotations of the object give to an autoscaler. The view does not read whether one runs.",
  notRead: "Not read.",
  notWritten: "not written yet",
  countsNone: "the Cluster counts none",
  notSet: "not set",
  noVersion: {
    Machines: "no Machine reports a version",
    replicas: "no replica reports a version",
    pending: "no version is reported",
  },
  versionsNotWritten: "status.versions is not written",
  deleting: (kind: string) => `No health: the ${kind} is deleting`,
} as const;

// The words of the button Scale, of its form and of its confirmation (SPEC-0018, "Who owns the number", "What the form
// refuses", "What the confirmation says"; DESIGN.md, "Actions"). `of` is a count in the unit of the object, "2 Machines";
// `unit` that unit alone, in the number of its count.
export const SCALE_WORDS = {
  button: "Scale",
  title: (kind: string, name: string) => `Scale ${kind} ${name}`,
  field: "Replicas",
  now: (count: number) => `${count} now`,
  notSetNow: "not set now",
  confirm: (count: number) => `Scale to ${count}`,
  // Why the button is off (P4).
  setBackByOwner: "Its MachineDeployment sets this number back. Scale the MachineDeployment.",
  deleting: (kind: string) => `The ${kind} is being deleted.`,
  clusterDeleting: "Its Cluster is being deleted.",
  clusterLoading: "Its Cluster is still loading.",
  clusterNotRead: "Its Cluster was not read, so who sets this number is not known.",
  noTopologyEntry: "The topology of its Cluster has no entry for it.",
  // Why the button of an entry of Parts is off (P4).
  noObjectYet: "There is no object to scale yet.",
  objectNotRead: "Its object was not read.",
  objectLoading: "Its object is still loading.",
  gone: (kind: string) => `The ${kind} is not there any more.`,
  // What the open confirmation says of an object whose topology began to set the number meanwhile.
  setByTopologyNow: "The topology of the Cluster sets this number now.",
  // And of one whose number it set, and does not set any more.
  notSetByTopologyNow: "The topology of the Cluster does not set this number any more.",
  // And of a control plane that lost the number by which it had the button.
  noNumberNow: (kind: string) => `The ${kind} has no number of replicas any more.`,
  // What the form refuses (P5).
  notWhole: "Write a whole number, 0 or more.",
  unchanged: "It is the number of now.",
  kubeadmNotZero: "A kubeadm control plane has at least one Machine.",
  // What the form says of a number that it takes (F2).
  evenNumber: "An even number is refused, unless this control plane uses an external etcd.",
  // Who else writes the number (G3).
  setByTopology: (kind: string) =>
    `The topology of the Cluster sets it, so it is written there, and the topology gives it to the ${kind}.`,
  unsetByTopology: "The topology of the Cluster leaves this number unset, and does not put it back.",
  autoscaler: (bounds: string) => `${bounds}. An autoscaler that runs can change it again.`,
  outsideBounds: (count: number) => `${count} is outside its bounds.`,
  setOutside: (value: string) => `It is marked as set outside Cluster API: ${value}, which can write it again.`,
  setOutsideUnnamed: "It is marked as set outside Cluster API, and what sets it can write it again.",
  lastManager: (manager: string) => `${manager} wrote this number last, and can write it again.`,
  // What happens then (P7).
  created: (count: number, unit: string) =>
    count === 1 ? `1 more ${unit} is created.` : `${count} more ${unit} are created, all together.`,
  deleted: (count: number, unit: string, order: string) =>
    `${count === 1 ? `1 ${unit} is deleted` : `${count} ${unit} are deleted, all together`}: first those marked to go first, then those updating in place, then the unhealthy ones, then by the order ${order}.`,
  // That order is the one of a MachineSet: which of them loses its Machines comes before it (F12).
  olderSetsFirst:
    "With Machines of more than one MachineSet, those of the older ones can go first, whatever is marked.",
  poolAdds: (of: string) => `The infrastructure provider adds ${of}.`,
  poolRemoves: (of: string) => `The infrastructure provider removes ${of}, and chooses which.`,
  drained: (limit: string) => `The Node of each is drained first, for ${limit} at most.`,
  drainedWithNoLimit: "The Node of each is drained first, with no limit of time.",
  controlPlaneHolds: (activity: string) => `The control plane is ${activity}: new Machines can wait until it is done.`,
  upgradeHolds: (version: string) =>
    `The control plane waits for its upgrade to ${version}: new Machines can wait until it is done.`,
  versionsHold: (own: string, plane: string) =>
    `It is at ${own} and the control plane at ${plane}: new Machines can wait until they are the same.`,
  // In its place while its rollouts are paused and an older MachineSet makes the new Machines, at its own version.
  olderVersionHolds: (own: string, plane: string, templateToo: boolean) =>
    `With its rollouts paused a new Machine is at ${own}, and the control plane is at ${plane}: new ones can wait until the resume${templateToo ? ", and then until its template and the control plane are at the same version" : ""}.`,
  underMaxUnavailable: "This can leave fewer Machines available than maxUnavailable allows.",
  nothingLeft: (kind: string) => `Nothing is left of this ${kind}: its workloads have no Node of it to run on.`,
  paused: (kind: string) =>
    `The ${kind} is paused, by itself or with its Cluster: the number is written, and nothing moves until the pause ends.`,
  rollingOut: "A rollout is on, and goes on with the new number.",
  rolloutPaused: "Its rollout is paused. Its scaling is not.",
  // In its place, up, while an older MachineSet makes the new Machines and no check refuses its version.
  olderSetGrows: "Its rollouts are paused: the new Machines are of an older MachineSet, and the resume replaces them.",
  // Down, while its rollouts are paused halfway.
  overItsNumber: (count: number, unit: string) =>
    `With its rollout paused it has ${count} ${unit} over its number, which can go too.`,
  // Under OnDelete, before every other line, which holds from the resume on (F13).
  waitsForResume:
    "Its rollouts are paused, with Machines of an older template: it may scale only once they are resumed.",
  // Of a kubeadm control plane (F2, F11).
  kubeadmAdds: (count: number, unit: string) =>
    count === 1
      ? `1 more ${unit} is created, once the others are healthy.`
      : `${count} more ${unit} are created, one at a time, each once the others are healthy.`,
  kubeadmWaits: (version: string) =>
    `It waits for its upgrade to ${version}: no new Machine is made until that begins.`,
  kubeadmRemoves: (count: number) =>
    `${count === 1 ? "1 member of the control plane is deleted" : `${count} members of the control plane are deleted, one at a time`}, while the others are healthy: first one marked to go first, else the oldest of the failure domain that has most.`,
  kubeadmToOne:
    "On the way it has 2 members, and with an etcd of its own the loss of either stops the control plane. Then one is left, and the control plane does not survive its loss.",
  // The same of one that has 2 already.
  kubeadmOneLeft: "Then one is left, and the control plane does not survive its loss.",
  notHealthy: (health: string) => `The control plane is ${health}: a step starts only when its Machines are healthy.`,
  // Of another control plane (F16).
  providerBrings: (of: string) => `Its provider brings it to ${of}, in its own way.`,
  membersGo: (count: number) =>
    count === 1 ? "1 member of the control plane goes away." : `${count} members of the control plane go away.`,
  noMemberLeft:
    "No member of the control plane is left: the workload cluster cannot be managed until the number goes up again.",
  // While the topology sets the number (F8, F13).
  topologyPaused: (kind: string) =>
    `The topology of the Cluster is paused: the ${kind} gets the number when the pause ends.`,
  clusterUpgrading: (kind: string) =>
    `The Cluster is upgrading: the topology can hold the number until the turn of this ${kind}.`,
  upgradeDeferred: (kind: string) =>
    `An upgrade of the Cluster is deferred: a ${kind} that waits for it gets the number only when somebody lets it go on.`,
  topologyFailing:
    "The topology of the Cluster is failing, so the number may wait: see its condition TopologyReconciled.",
  notUndone: (units: string) =>
    `A higher number later makes new ${units}: one that is being deleted does not come back.`,
  // The notification (G7).
  accepted: (of: string, kind: string, name: string) =>
    `Asked for ${of} for ${kind} ${name}. Its details show how far it is.`,
  acceptedLate: (of: string, kind: string, name: string, count: number) =>
    `The cluster has the number: ${of} ${count === 1 ? "is" : "are"} asked for ${kind} ${name}.`,
} as const;

// The words of Pause and Resume of a Cluster, of their confirmation and of the row "Paused objects" (SPEC-0019, "What the
// confirmation says", "After the write"; DESIGN.md, "Actions"). `names` is a list as the views write it, "Machine md-1-abc,
// MachineDeployment md-0"; `kinds` the same with no name.
export const PAUSE_ACTION_WORDS = {
  // The two actions: in the toolbar of the drawer, at the line that says how the Cluster is paused, and as titles.
  pauseTooltip: "Pause this Cluster",
  resumeTooltip: "Resume this Cluster",
  resumeText: "Resume",
  // Not a member `resume`, which would read as a method that writes (SPEC-0018, G8).
  confirmPause: "Pause",
  confirmResume: "Resume",
  pauseTitle: (name: string) => `Pause Cluster ${name}`,
  resumeTitle: (name: string) => `Resume Cluster ${name}`,
  // The two fields as the confirmation names them.
  fieldLabel: "spec.paused",
  annotationLabel: "metadata.annotations[cluster.x-k8s.io/paused]",
  // The states of the confirmation that are of these actions.
  gone: "The Cluster is not there any more.",
  notRead: "The Cluster could not be read.",
  changed: "The pause changed while you were here.",
  showNow: "Show it as it is now",
  pausedAlready: "This Cluster is paused already.",
  notPausedAnyMore: "This Cluster is not paused any more.",
  // Pause: what happens then, and what is not undone.
  pauseStops:
    "Cluster API stops working on this Cluster: no machine is created, replaced, repaired or deleted, and no upgrade goes on.",
  pauseRuns: "The workload cluster, and what runs on it, keeps running.",
  pauseWaits: "What is asked meanwhile, a deletion too, waits, and starts at the resume.",
  stoppedHalfway: (activities: string) => `Stopped halfway: ${activities}.`,
  machinesToo: "The Cluster alone is paused: this stops its machines too.",
  deletionStops:
    "Its deletion stops where it is, and goes on at the resume. What was already asked of the infrastructure goes on. The deletion is not cancelled, and nothing can cancel it.",
  providers: "What a provider runs stops only if the provider honours the pause. The details say which objects do.",
  addOns: "Its ClusterResourceSets go on applying.",
  defaults: "The API server may also fill in defaults of its class that this Cluster does not have yet.",
  token:
    "A Machine that is still starting may never join: its token lasts 15 minutes by default, and nobody renews it.",
  // Resume: what comes first.
  move: (machines: string) =>
    `clusterctl set this pause, as it does while it moves a Cluster to another management cluster. If a move is running, do not resume here: clusterctl resumes the Cluster by itself at its end. If a move stopped halfway, resume only in the management cluster where the Cluster is to stay, and only when all its Machines are there: ${machines} Resumed in both places, or with Machines missing, controllers can create and delete machines that are in use.`,
  moveMachines: (count: number) => `${count} ${count === 1 ? "is" : "are"} here now.`,
  moveMachinesNotRead: "its Machines could not be read here.",
  deletionGoesOn: "This Cluster is being deleted: its deletion goes on at once, and takes its machines.",
  // Resume: what happens then.
  resumeStarts: "Cluster API works on this Cluster again. What waited starts at once, all together.",
  topologyAgain:
    "The topology of the Cluster works again. Its machines were not paused: the annotation does not stop them.",
  clusterAgain: "Cluster API works on the Cluster object again. Its machines were not paused.",
  claimsToo: "Its claims of IP addresses go on too.",
  beingDeleted: (names: string) => `Being deleted: ${names}.`,
  withMachines: (name: string, count: number) => `${name}, with its ${count === 1 ? "Machine" : `${count} Machines`}`,
  goesOn: (activities: string) => `Goes on from where it stopped: ${activities}.`,
  changedMeanwhile: (names: string) => `Changed meanwhile: ${names}.`,
  changeNotKnown: (kinds: string) => `These do not say whether they changed: ${kinds}.`,
  remediation: (names: string) => `Marked for remediation: ${names}.`,
  rolloutDate: (names: string) => `Its date for a rollout has passed: ${names}.`,
  notReadHere: (kinds: string) => `Not read here: ${kinds}. What waits there is not listed.`,
  treeReadsMore: "The tree reads more.",
  nothingWaits: "Nothing read here says that it waits. Other work can still start.",
  topologyMore: "The topology may change more: what changed in the Cluster or in its class is not listed here.",
  healthChecks:
    "A health check counts the time spent paused: a Machine that was unhealthy for longer than its limit is replaced at once.",
  stillPausedAfter: (names: string) => `Still paused after this, by their own annotation: ${names}.`,
  resumeNotUndone: "A new pause stops what has started where it is, and brings nothing back.",
  // More than five names of a kind.
  more: (count: number) => `and ${count} more`,
  // Who else writes the field (G3). A pause is no number.
  othersTitle: "Who else writes",
  canWriteAgain: (manager: string) => `${manager} wrote this field last, and can write it again.`,
  setBy: (manager: string) => `Set by ${manager}.`,
  setAgain: "It can set it again.",
  // The kinds that the list and the details of the host do not read of a Cluster.
  notReadInTheList: ["bootstrap configs", "infrastructure machines", "IPAddressClaims"],
  // The notification (G7).
  pauseAccepted: (name: string) => `Asked to pause Cluster ${name}. Its details say which objects have stopped.`,
  resumeAccepted: (name: string) => `Asked to resume Cluster ${name}.`,
  pauseAcceptedLate: (name: string) => `Cluster ${name} is paused.`,
  resumeAcceptedLate: (name: string) => `Cluster ${name} is not paused any more.`,
  // The row of the section Status (P6).
  row: "Paused objects",
  sayPaused: (said: number, all: number) => `${said} of ${all} say that they are paused.`,
  notYet: (names: string) => `Not yet: ${names}.`,
  doNotSay: (count: number, names: string) => `${count} ${count === 1 ? "does" : "do"} not say: ${names}.`,
  stillSay: (said: number, all: number, names: string) => `${said} of ${all} still say that they are paused: ${names}.`,
  treeCounts: "The tree counts every object.",
  notCounted: (kinds: string) => `Not counted: ${kinds}, which could not be read.`,
} as const;

// The words of the row Rollouts of a MachineDeployment, of its two buttons and of their confirmation (SPEC-0019, P7, "Where
// the actions are", "What the confirmation says"; DESIGN.md, "Actions"). The word "Pause" alone is never one of them. The
// states of the confirmation that the pause of a Cluster has too are those of `PAUSE_ACTION_WORDS`.
export const ROLLOUT_PAUSE_WORDS = {
  // Not a member `resume`, which would read as a method that writes (SPEC-0018, G8).
  confirmPause: "Pause rollouts",
  confirmResume: "Resume rollouts",
  // The accessible name of the button, which holds the words that it shows.
  pauseName: (name: string) => `Pause rollouts of MachineDeployment ${name}`,
  resumeName: (name: string) => `Resume rollouts of MachineDeployment ${name}`,
  pauseTitle: (name: string) => `Pause the rollouts of MachineDeployment ${name}`,
  resumeTitle: (name: string) => `Resume the rollouts of MachineDeployment ${name}`,
  // The row, where nothing pauses them; `MACHINE_DEPLOYMENT_WORDS.rolloutPaused` is its other value.
  notPaused: "not paused",
  noneRepaired: "No unhealthy Machine is replaced until the resume.",
  // Under OnDelete, in the place of `MACHINE_DEPLOYMENT_DETAIL_WORDS.stillScales` (SPEC-0018, F13).
  mayNotScale: "The rollouts stop, and with Machines of an older template the object may not scale until the resume.",
  // Why the button is off, and what the confirmation says of an object that went.
  deleting: "It is being deleted.",
  gone: "The MachineDeployment is not there any more.",
  // Nothing is left to do.
  pausedAlready: "Its rollouts are paused already.",
  notPausedAnyMore: "Its rollouts are not paused any more.",
  // What happens then.
  pauseWaits: "A change of its template waits: no Machine is replaced for it.",
  // Never while it is paused as a whole, which stops these too (SPEC-0019, F1, F5).
  restGoesOn:
    "Scaling and deletions go on. Unhealthy Machines are replaced until its template is changed during the pause: from then on none is, until the resume.",
  // In its place under OnDelete.
  restMayWait:
    "Scaling and deletions go on, but with Machines of an older template a new number may wait until the resume. Unhealthy Machines are replaced until its template is changed during the pause: from then on none is, until the resume.",
  stopsHalfway: "The rollout stops halfway, with Machines of two kinds. Those of the old one are not repaired.",
  // In its place while the current MachineSet asks for no Machine yet: an older one gets the number back (SPEC-0019, F12).
  stopsBeforeTheFirst:
    "The rollout stops before its first new Machine: one that is going is replaced by another of the older template. Those are not repaired.",
  // In its place at the last step of a rollout (F12), with no older Machine asked for any more, or with some.
  endsAnyway: "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go.",
  endsOnceAvailable:
    "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go once all the new ones are available. Until then those are not repaired.",
  upgradeWaits: "The upgrade of the Cluster waits for it.",
  resumeStarts: (upToDate: number, all: number) =>
    `Its rollout starts at once: ${upToDate} of its ${all} ${all === 1 ? "Machine" : "Machines"} ${upToDate === 1 || all === 1 ? "is" : "are"} up to date.`,
  // The counters are not written, or are older than the spec.
  resumeNotKnown:
    "Its rollout starts at once if a change of its template waits: how many of its Machines are up to date is not known here.",
  allUpToDate: "All its Machines are as its template asks.",
  // The counters can be still those of before the date (SPEC-0020, F4).
  dateHasPassed: "Its date for a rollout has passed: its Machines are replaced once it is resumed.",
  // Under OnDelete alone, the one strategy whose scaling can wait (F12).
  scalingStarts: (wanted: number, has: number) =>
    `It asks for ${wanted} ${wanted === 1 ? "Machine" : "Machines"} and has ${has}: the scaling starts at once.`,
  onDelete: "Its strategy is OnDelete: a Machine is replaced only when somebody deletes it.",
  pausedWhole:
    "The MachineDeployment is paused as a whole too: until that pause ends it neither rolls out nor scales, and its deletion waits.",
  // The notification (SPEC-0018, G7).
  pauseAccepted: (name: string) => `Asked to pause the rollouts of MachineDeployment ${name}.`,
  resumeAccepted: (name: string) => `Asked to resume the rollouts of MachineDeployment ${name}.`,
  pauseAcceptedLate: (name: string) => `The rollouts of MachineDeployment ${name} are paused.`,
  resumeAcceptedLate: (name: string) => `The rollouts of MachineDeployment ${name} are not paused any more.`,
} as const;

// The words of the button Restart rollout, of the row Rollout after and of the confirmation (SPEC-0020, "When it is off",
// "What the confirmation says", "The row"; DESIGN.md, "Actions"). `n` is the Machines that are not deleting, undefined
// while they were not read; a date in a sentence is the text of the object, which `DatedText` draws.
export const RESTART_WORDS = {
  button: "Restart rollout",
  // The accessible name of the button, which holds the words that it shows.
  name: (kind: string, name: string) => `Restart rollout of ${kind} ${name}`,
  title: (kind: string, name: string) => `Restart the rollout of ${kind} ${name}`,
  // Why the button is off (P4).
  deleting: "It is being deleted.",
  clusterLoading: "Its Cluster is still loading.",
  clusterNotRead: "Its Cluster was not read, so who sets this date is not known.",
  noTopologyEntry: "The topology of its Cluster has no entry for it.",
  setByClass:
    "The class of its Cluster sets this date, and would put it back. Set controlPlane.rollout.after once in the topology of the Cluster, and it can be restarted from here.",
  paused:
    "It is paused, by itself or with its Cluster. End the pause first: a restart asked now would start by itself then.",
  rolloutsPaused: "Its rollouts are paused. Resume them first: a restart asked now would start by itself then.",
  ahead: (date: string) => `A rollout is already set to start at ${date}.`,
  noMachine: "There is no Machine to replace.",
  gone: (kind: string) => `The ${kind} is not there any more.`,
  // While the topology sets the date: its Cluster is paused by its annotation.
  topologyPaused:
    "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then.",
  // The topology began to set the date while the confirmation was open.
  setByTopologyNow: "The topology of its Cluster sets this date now, and would put it back.",
  // And it does not set any more the one that the confirmation was opened for.
  notSetByTopologyNow: "The topology of its Cluster does not set this date any more.",
  // What is written ("The clock").
  now: "now",
  byThisComputer:
    "by the clock of this computer, since the cluster gave no time: if that clock is wrong, the restart can start minutes late, or spare the newest Machines",
  // What happens then (P5). `all` begins the sentence: "All 3 Machines are", "Its 1 Machine is", "All its Machines are".
  all: (n: number | undefined) =>
    n === undefined ? "All its Machines are" : n === 1 ? "Its 1 Machine is" : `All ${n} Machines are`,
  replaced: (all: string, one: boolean) =>
    `${all} replaced by ${one ? "a new one" : "new ones"} made from its spec of now.`,
  oneByOne: (surge: number) =>
    `An old one goes only when a new one is available, with ${surge} more ${surge === 1 ? "Machine" : "Machines"} at most meanwhile.`,
  missing: (unavailable: number, surge: number) =>
    `Meanwhile up to ${unavailable} of them can be missing${surge === 0 ? "" : `, and there can be up to ${surge} more`}.`,
  noneLeft: (n: number | undefined) =>
    `${n === undefined ? "All its Machines" : n === 1 ? "Its 1 Machine" : `All ${n} Machines`} can go before a new one is available: for a while there may be no Node of this MachineDeployment, and its workloads have nowhere to run.`,
  onDelete: (n: number | undefined) =>
    `Nothing is replaced by itself: its strategy is OnDelete, so ${n === 1 ? "its 1 Machine" : `each of ${n === undefined ? "its" : `the ${n}`} Machines`} is replaced when somebody deletes it.`,
  membersAdded: (n: number | undefined) =>
    n === 1
      ? "The 1 Machine of the control plane is replaced: a new one is added, then the old one is deleted."
      : `The ${n === undefined ? "" : `${n} `}Machines of the control plane are replaced one at a time, while the others are healthy: a new one is added, then an old one is deleted.`,
  membersRemoved: (n: number | undefined) =>
    n === 1
      ? "The 1 Machine of the control plane is replaced: the old one is deleted, then a new one is added. Meanwhile there is one fewer."
      : `The ${n === undefined ? "" : `${n} `}Machines of the control plane are replaced one at a time, while the others are healthy: an old one is deleted, then a new one is added. Meanwhile there is one fewer.`,
  oneMember:
    "The control plane has one member, and it is replaced: a second Machine is added, then the first is deleted. While there are 2, and with an etcd of its own, the loss of either stops the control plane. Meanwhile the Cluster can show as not available, though its API server should go on answering.",
  replacedAgain: (made: number) =>
    made === 1
      ? "A rollout is on, and has made 1 new Machine: it is replaced again."
      : `A rollout is on, and has made ${made} new Machines: they are replaced again.`,
  takesItsPlace: "A rollout is on, and this restart takes its place.",
  replacedAgainUnread: "A rollout is on: the Machines that it has made are replaced again.",
  // Under OnDelete, where no Machine is replaced by itself.
  outOfDateToo: (made: number) =>
    made === 1
      ? "A rollout is on, and has made 1 new Machine: it counts as out of date too."
      : `A rollout is on, and has made ${made} new Machines: they count as out of date too.`,
  outOfDateTooUnread: "A rollout is on: the Machines that it has made count as out of date too.",
  // The date has passed, and the model says no rollout, as in the second after a restart (F12).
  olderLeft: (older: number) =>
    `This date has passed, and ${older} ${older === 1 ? "Machine was" : "Machines were"} created before it: a restart may be on already.`,
  beforeItsUpgrade: (kind: string) =>
    `The Cluster is upgrading: at the turn of this ${kind} its Machines are replaced again.`,
  beforeItsUpgradeOnDelete: (kind: string) =>
    `The Cluster is upgrading: at the turn of this ${kind} its Machines count as out of date again.`,
  controlPlaneHealth: (health: string) =>
    `The control plane is ${health}: a step starts only when its Machines are healthy.`,
  // While the topology sets the date (F7), with an end of its own under OnDelete.
  topologyUpgrading: (kind: string) =>
    `The Cluster is upgrading: the topology can hold the date until the turn of this ${kind}, and the restart starts by itself then.`,
  topologyUpgradingOnDelete: (kind: string) =>
    `The Cluster is upgrading: the topology can hold the date until the turn of this ${kind}, and its Machines count as out of date then.`,
  upgradeDeferred: (kind: string) =>
    `An upgrade of the Cluster is deferred: a ${kind} that waits for it gets the date only when somebody lets it go on, and the restart starts by itself then.`,
  upgradeDeferredOnDelete: (kind: string) =>
    `An upgrade of the Cluster is deferred: a ${kind} that waits for it gets the date only when somebody lets it go on, and its Machines count as out of date then.`,
  topologyFailing:
    "The topology of the Cluster is failing, so the date may wait until that is repaired, and the restart starts by itself then: see its condition TopologyReconciled.",
  topologyFailingOnDelete:
    "The topology of the Cluster is failing, so the date may wait until that is repaired, and its Machines count as out of date then: see its condition TopologyReconciled.",
  // Who else writes the date (G3).
  writers: "Who else writes this date",
  setByTopology: (kind: string) =>
    `The topology of the Cluster sets this date, so it is written there, and the topology gives it to the ${kind}.`,
  unsetByTopology: "The topology of the Cluster does not set this date, and does not put it back.",
  lastManager: (manager: string) => `${manager} wrote this date last, and can write it again.`,
  // What is not undone.
  notUndone: "Once begun it cannot be taken back, and what is only on the disks of the old Machines is lost.",
  notUndoneOnDelete: "The old Machines count as out of date from now on, and there is no way back from here.",
  // The state Changed and its button (P8), and what the object still has when the outcome is not known.
  changed: (date: string) =>
    `This date changed while you were here: it is now ${date}, so a restart may be on already.`,
  takenAway: "This date changed while you were here: it is not set any more.",
  goOn: "Go on",
  stillThere: "and the date is still the one shown",
  // The notification (G7).
  accepted: (n: number | undefined, kind: string, name: string) =>
    `Asked to replace ${n === undefined ? "the Machines" : n === 1 ? "the 1 Machine" : `the ${n} Machines`} of ${kind} ${name}. Its details show how far it is.`,
  acceptedOnDelete: (name: string) =>
    `Asked for a new rollout of MachineDeployment ${name}: each Machine is replaced when it is deleted.`,
  acceptedLate: (kind: string, name: string) =>
    `The cluster has the date: the rollout of ${kind} ${name} starts again.`,
  // The row (P7).
  notSet: "not set",
  passed: "passed",
  createdSince: (count: number, desired: number | undefined) =>
    desired === undefined
      ? `${count} ${count === 1 ? "Machine" : "Machines"} created since`
      : `${count} of ${desired} ${desired === 1 ? "Machine" : "Machines"} created since`,
  askedBefore: "The topology of its Cluster asks for ",
  askedAfter: (kind: string) => `, which this ${kind} does not have yet.`,
  note: "The Machines created before this instant are replaced once it has passed.",
  noteOnDelete: "Each is replaced only once it is deleted.",
} as const;

// The words of the upgrade of a Cluster (SPEC-0025; DESIGN.md, "Actions"): the button of the row Version asked and why it
// is off, what the form refuses, the plan and the rows of the parts, and the confirmation. The words of now are never
// those of the project: its message is shown as it comes.
export const UPGRADE_WORDS = {
  button: "Upgrade",
  title: (name: string) => `Upgrade Cluster ${name}`,
  field: "Version",
  now: (version: string) => `${version} now`,
  confirm: (version: string) => `Upgrade to ${version}`,
  gone: "The Cluster is not there any more.",
  // A deletion over an open confirmation (P1).
  deleting: "This Cluster is being deleted.",
  // Why the button is off, in the order of the table (P2).
  paused: (now: string) =>
    `This Cluster is paused. It would take the version, start nothing, and could not go back to ${now}. Resume it first.`,
  provisioning: "The control plane is still being created.",
  hookPending: (version: string) =>
    `Every part has ${version}, and the Cluster still waits for its hook AfterClusterUpgrade. Another version can be asked after it.`,
  notFinished: (version: string) =>
    `The upgrade to ${version} is not finished. Another version can be asked once every part has this one.`,
  waits: (name: string, why: string) => `${name} waits: ${why}.`,
  pinned: (name: string) =>
    `${name} has a version of its own, which this release of Cluster API accepts and does not follow: the upgrade would take ${name} along.`,
  classNotThere: "Its ClusterClass is not there, and no version can be asked without it.",
  noLaterVersion: (now: string) => `The class lists no version after ${now}.`,
  notComparable: "The version of now cannot be compared with another.",
  loading: "Still reading its parts.",
  // Why an annotation of the topology keeps a part at its version (F9).
  deferred: "its upgrade is deferred",
  held: (entry: string) => `its upgrade is held by ${entry}`,
  // The hint of the text field, and what it refuses (P3).
  hint: (now: string, most: string) => `After ${now}, up to ${most}.`,
  hintOfExtension: (now: string) => `After ${now}.`,
  hintOfNotRead: (now: string) => `After ${now}. Which versions the ClusterClass allows is not known here.`,
  notWhole: "Write the whole version, such as v1.37.0.",
  unchanged: "It is the version of now.",
  before: (now: string) => `It comes before ${now}, and a version cannot go back.`,
  buildNotKnown: "Whether the class allows this is not known: it could not be read.",
  tooFar: (most: string) => `At most one minor at a time: up to ${most}.`,
  minorMissing: (minor: string) =>
    `The class lists no version of ${minor}, and a control plane takes one minor at a time.`,
  noStep: "The list of the class gives no step to this version.",
  chooseOne: "Choose a version.",
  readingClass: "Reading the ClusterClass.",
  // The plan and the parts (P5, P6).
  preview: "The plan, computed here from the objects of now",
  // With no step computed.
  previewWithNoSteps: "The plan",
  controlPlane: "Control plane",
  workers: "Workers",
  stepsOfExtension: "The class asks an extension for the steps: they are known once the upgrade starts.",
  stepsNotRead: "The steps are not known: the ClusterClass could not be read.",
  columns: { part: "Part", now: "Now", machines: "Machines", happens: "What happens" },
  replacedAt: (steps: string) => `Replaced at ${steps}`,
  steps: (numbers: readonly number[]) =>
    numbers.length === 1
      ? `step ${numbers[0]}`
      : `steps ${numbers.slice(0, -1).join(", ")} and ${numbers[numbers.length - 1]}`,
  // With no steps to name.
  replaced: "Replaced",
  newFirst: "one at a time, each new one first",
  oldFirst: "one at a time, each old one first",
  at: (steps: string) => `At ${steps}.`,
  ofProvider: "Its provider upgrades it in its own way.",
  ofPool: "Its infrastructure provider replaces its machines.",
  onDelete: "Waits for you to delete its Machines.",
  stays: (why: string) => `Stays: ${why}`,
  notKnown: (version: string) =>
    `Not known from here: whether ${version} exists and a machine image has it, how long it takes, whether an extension holds a step, whether a Machine is updated in place, and what the class changes with the version.`,
  // Look at this first (P8).
  lookFirst: "Look at this first",
  controlPlaneUnwell: (health: string) =>
    `The control plane is ${health}. It replaces a Machine only while the others are well, so the upgrade can wait, or stop halfway.`,
  otherControlPlaneUnwell: (health: string) => `The control plane is ${health}: the upgrade can wait, or stop halfway.`,
  controlPlaneBusy: (activity: string) => `The control plane is ${activity} already: the upgrade adds to it.`,
  partUnwell: (names: string, several: boolean, health: string) =>
    several
      ? `${names} are ${health}: their replacement can stop, and what comes after them waits.`
      : `${names} is ${health}: its replacement can stop, and what comes after it waits.`,
  partPaused: (names: string, several: boolean) =>
    several
      ? `${names} are paused: they replace nothing until their pause ends, and what comes after them can wait until then.`
      : `${names} is paused: it replaces nothing until its pause ends, and what comes after it can wait until then.`,
  // In its place where the upgrade does not wait for it: with no Machine, or kept back too.
  partPausedAlone: (names: string, several: boolean) =>
    several
      ? `${names} are paused: they replace nothing until their pause ends.`
      : `${names} is paused: it replaces nothing until its pause ends.`,
  topologyFailing:
    "The topology of the Cluster is failing, as the row Reconciled says. The version would be taken, and nothing starts until that is solved.",
  unreachable: "The workload cluster is not reached, and with MachinePools Cluster API refuses an upgrade then.",
  extensionChecksNothing: (version: string) =>
    `Nothing checks ${version} before the write: the class asks its extension for the steps after it. If the extension or the control plane refuses, the upgrade does not go on, and the version cannot go back.`,
  notCheckedFirst: (what: "the ClusterClass" | "the control plane", version: string) =>
    `Not checked with the control plane: ${what} could not be read. If it refuses ${version}, the upgrade does not start, and the version cannot go back.`,
  keptBack: (names: string, several: boolean, now: string, why: string, losesMachines: boolean) =>
    `${names} ${several ? "stay" : "stays"} at ${now}: ${several ? why.replace(/^its /, "their ") : why}. Until that annotation is removed the upgrade is not finished, ${losesMachines ? "" : "and "}no other version can be asked${losesMachines ? `, and a Machine of ${several ? "them" : "it"} that is lost is not replaced` : ""}.`,
  controlPlaneWaits: (several: boolean, version: string) =>
    `The control plane waits for ${several ? "them" : "it"} at ${version}.`,
  replacedOnDelete: (names: string, several: boolean) =>
    several
      ? `${names} replace a Machine only when you delete it. The upgrade is not finished before.`
      : `${names} replaces a Machine only when you delete it. The upgrade is not finished before.`,
  startHeld: (key: string) => `The annotation ${key} can hold the start until somebody removes it.`,
  checksOff: (key: string) => `The annotation ${key} turns off the checks of Cluster API on this version.`,
  more: (names: string, count: number) => `${names} and ${count} more`,
  // What happens then.
  eachStepWaits: "Each step waits for the one before.",
  workersGo: (of: string) => `The workers go ${of} at a time.`,
  drained:
    "A Node is drained before its Machine goes: what runs there moves to other Nodes, and a Pod that may not move can hold the upgrade there.",
  noOtherChange: "Until its turn a part gets no other change of the topology.",
  noOtherChangeNorMachine:
    "Until its turn a part gets no other change of the topology, and a MachineDeployment makes no new Machine: one that is lost is not replaced.",
  oneMachine: "The control plane has one Machine: while it is replaced the Cluster can be shown as not available.",
  // Who else writes this version (G3).
  others: "Who else writes this version",
  lastManager: (manager: string, now: string) =>
    `${manager} wrote this version last. Change it there too: otherwise it goes on asking for ${now}, which is refused.`,
  // What is not undone, and the box (P9).
  notBack: (now: string) => `The version cannot go back to ${now}, not even before the first Machine is replaced.`,
  stopsThere: (version: string) =>
    `If the control plane cannot reach ${version} the upgrade stops there, and no other version can be asked.`,
  pauseStops: "A pause of the Cluster stops the upgrade where it is, and takes nothing back.",
  acknowledge: "I know that this cannot be taken back.",
  // The check with the control plane (P7).
  checking: "Checking the version with the control plane. Nothing is written.",
  checkRefused: "The control plane would refuse this. Nothing was written.",
  notCheckedBefore: "Not checked with the control plane:",
  notCheckedAfter: (version: string) =>
    `If it refuses ${version}, the upgrade does not start, and the version cannot go back.`,
  // The notification (G7).
  accepted: (version: string, name: string) =>
    `Asked for Kubernetes ${version} for Cluster ${name}. The section Topology of its details shows how far it is.`,
  acceptedLate: (version: string, name: string) =>
    `The cluster has the version: ${version} is asked for Cluster ${name}.`,
} as const;

// The words of the section Topology of the details of a Cluster (SPEC-0012, P11, P12, "Words"; DESIGN.md, "Words"): why
// its class was not read, next to those of a class below; the versions that the class allows; the headline of an
// upgrade that the model does not report, and an empty plan; the step and the concurrency; what a part says of its
// object, of its version, of the annotations of its entry, of the entry that holds it and of the class that the control
// plane does not name; and the states of a stage. "Not read." and "not set by the topology" are those of the kinds with
// replicas, above.
export const TOPOLOGY_WORDS = {
  classOutside: (namespace: string) => `This view does not read the ClusterClasses of the namespace ${namespace}.`,
  classNotRead: (namespace: string) => `The ClusterClasses of the namespace ${namespace} could not be read.`,
  allowed: "allowed by the class:",
  asked: "(asked)",
  notReported: "Not reported as upgrading",
  upgradeUnreadNote:
    "Whether a Cluster is upgrading is read from its condition TopologyReconciled, which does not say it here: the row Reconciled shows what is there.",
  none: "none",
  planNote:
    "The topology controller writes these versions again at each reconcile that computes its plan, and keeps them as they were at one that does not. For the workers it writes one list, which is the plan of the MachinePools when the Cluster has both kinds.",
  stepAt: (version: string) => `control plane at ${version}`,
  concurrencyNote:
    "How many MachineDeployments, and how many MachinePools, the Cluster lets upgrade at once, each kind counted apart.",
  noObject: "no object yet",
  noClassNote: "The control plane of a topology names no class: a ClusterClass defines one control plane.",
  pinnedAt: (version: string) => `pinned at ${version}`,
  heldBy: (entry: string) => `held by ${entry}`,
  // Its colon is written by the view: the check of Safety takes the name with a colon after it for a declaration of the
  // overrides (`src/renderer/read-only.test.ts`; SPEC-0012, P1).
  overriding: "overrides",
  notSet: "Not set:",
  notSetNote:
    "The variables that the ClusterClass defines and the Cluster does not set, by the names of its spec and of its status together.",
  deferUpgrade: "defer-upgrade",
  deferUpgradeNote:
    "topology.cluster.x-k8s.io/defer-upgrade asks the topology controller to leave this entry at its version.",
  holdSequence: "hold-upgrade-sequence",
  holdSequenceNote: (kind: "MachineDeployment" | "MachinePool") =>
    `topology.cluster.x-k8s.io/hold-upgrade-sequence asks the topology controller to leave this entry, and the ${kind} entries after it, at their version. It holds no entry of the other kind.`,
  done: MACHINE_DETAIL_WORDS.done,
  inProgress: MACHINE_DETAIL_WORDS.inProgress,
  notYet: MACHINE_DETAIL_WORDS.notYet,
  atStep: (version: string) => `at the step ${version}`,
  inProgressNote: {
    MachineDeployment:
      "Its status.versions holds a version other than the one it asks. Cluster API decides from its Machines whether it is upgrading, and this list can lag behind them.",
    MachinePool:
      "Its status.versions holds a version other than the one it asks. Cluster API decides from the Nodes that its status names whether it is upgrading, and from no Machine.",
  },
  notYetNote:
    "The topology controller upgrades as many MachineDeployments, and as many MachinePools, at once as the annotation topology.cluster.x-k8s.io/upgrade-concurrency of the Cluster says, and one of each kind where the Cluster does not set it, at Cluster API v1.14.4.",
} as const;

// The words of the view of the MachineDeployments (SPEC-0009, "Words"; DESIGN.md, "Words"): the column Up to date (P2);
// "Current MachineSet", over the message of its Scaling up in the tooltip of that column (P2) and under the MachineSets
// of the details (P9); and "paused by spec.paused" (P6, P9).
export const MACHINE_DEPLOYMENT_WORDS = {
  upToDate: "Up to date",
  currentMachineSet: "Current MachineSet",
  rolloutPaused: "paused by spec.paused",
} as const;

// The words of the list of the MachineSets (SPEC-0009, P4, "Words"; DESIGN.md, "Words"): "Stand-alone", for a
// MachineSet that no MachineDeployment controls, with what its tooltip says of its owners and of a label that names a
// MachineDeployment; "Current" and "Old", what a revision is to its MachineDeployment, with the sentences of its
// tooltip, by where the annotation is and what it holds, which the Rollout section of the details of a
// MachineDeployment says too (P9).
export const MACHINE_SET_WORDS = {
  standAlone: "Stand-alone",
  ownedByCluster: "No MachineDeployment controls it: its Cluster owns it.",
  noOwner: "No MachineDeployment controls it: it has no owner yet.",
  // The group of a controller that is not of Cluster API is named, since its kind may be called MachineDeployment too;
  // the core group, that of the kinds of `v1`, has no name to say.
  controlledBy: ({ group, kind, name }: { readonly group: string; readonly kind: string; readonly name: string }) =>
    `No MachineDeployment controls it: ${kind} ${name}${group === "" || group === "cluster.x-k8s.io" ? "" : ` of ${group}`} does.`,
  notControlled: "No MachineDeployment controls it.",
  notAdopted: (name: string) =>
    `Its label cluster.x-k8s.io/deployment-name names the MachineDeployment ${name}, which has not adopted it.`,
  current: "Current",
  old: "Old",
  sameRevision: "Its MachineDeployment is at this revision.",
  otherRevision: (revision: string) => `Its MachineDeployment is at revision ${revision}.`,
  noRevisionOnOwner: "Its MachineDeployment carries no revision, so this MachineSet is not the current one.",
  noRevisionOnEither:
    "not written yet, neither here nor on its MachineDeployment: the project takes the two for equal.",
} as const;

// The words of the view of the MachinePools (SPEC-0010, "Words"; DESIGN.md, "Words"): the column Nodes; "set outside
// Cluster API" (P7), with what its tooltip says alone and beside the topology; the three sentences of the note of a
// pool with no Machines, by what its infrastructure pool says (P4); the lines of what the counters of a pool count, in
// the three cases that have an answer (P4); the sentence of the field of P6 of an infrastructure pool with no status
// yet, and that of a type that is not text, the one that the details give a field of the model of the wrong type;
// "Ready Nodes: <n> of <m>" with its label and the lines of its tooltip (P16); "No health: the MachinePool is deleting"
// (P17); why the activity of a pool reads Unknown (SPEC-0003, "Activity"); and the sentence of the Empty state on the
// feature gate, on by default at Cluster API v1.14.4 (feature/feature.go:103).
export const MACHINE_POOL_WORDS = {
  nodes: "Nodes",
  setOutside: "set outside Cluster API",
  setOutsideNote: "The number asked then follows what is observed, and is not a target.",
  setByBothNote:
    "The topology writes the number into the MachinePool. The annotation marks the scaling of its instances as made outside Cluster API, which the phase reads.",
  noMachinesNoKind:
    "This MachinePool has no Machines: its counters count the instances of its provider, whatever the readiness of their Nodes.",
  noMachinesYet: (kind: string) =>
    `This MachinePool has no Machines yet: its provider keeps Machines for it, as ${kind}, and has made none.`,
  noMachines: "This MachinePool has no Machines.",
  kindNotWritten: "The field status.infrastructureMachineKind is not written yet.",
  wrongType: "The field status.infrastructureMachineKind holds a value of the wrong type, read as unknown.",
  countsMachines: [
    "Ready, Available and Up to date count the Machines of the pool whose Ready, Available and UpToDate is True.",
    "Current is the count that its infrastructure pool reports.",
  ],
  countsReplicas: [
    "Its provider keeps no Machines for the pool.",
    "Ready and Available copy Current, whatever the readiness of the Nodes.",
    "Up to date copies Desired.",
    "Current is the count that its infrastructure pool reports.",
  ],
  countsNotKnown: "The infrastructure pool tells what these counters count.",
  readyNodes: (ready: string, replicas: string) => `Ready Nodes: ${ready} of ${replicas}`,
  deprecated: "deprecated",
  readyNodesAvailable: (count: string) =>
    `Available (deprecated), the Nodes ready for at least minReadySeconds: ${count}`,
  readyNodesUnavailable: (count: string) => `Unavailable (deprecated): ${count}`,
  readyNodesNote:
    "The controller counted them from the Nodes of the provider IDs of the pool when it last wrote the Node references. It does not count again while its count of ready Nodes equals Current and the number of references and those Nodes still exist, so a Node that turned not ready since still counts as ready.",
  deleting: "No health: the MachinePool is deleting",
  activityUnknown:
    "A MachinePool writes neither RollingOut nor Remediating, so whether it rolls out or remediates cannot be read.",
  machinesNotRead: "Not read, so not given to the status model: its Machines.",
  featureGate: "MachinePools need the feature gate MachinePool of Cluster API, which is on by default.",
} as const;

// The words of the view of the ClusterClasses (SPEC-0012, "Words", "The list"; DESIGN.md, "Words"): why a template and a
// class of workers is missing; the inline template of v1.15; a class or a template that is not there, one constant for
// the three places that say it; a class that no Cluster read uses, and the Clusters that were not counted, with why
// (P4); what the health of the Clusters of a class leaves out on this page ("What the view
// reads"); the tooltip of the Condition of a class that is deleting; and the sentence of the Empty state on the feature
// gate, which names no default, so that it holds where the gate is off unless set and where it is on (P2, fact 1).
export const CLUSTER_CLASS_WORDS = {
  noInfrastructure: "the class names no infrastructure template",
  noControlPlane: "the class names no control plane template",
  noWorkers: "the class defines no class of workers",
  inline: "inline",
  // Of an object that is not in its namespace: the class that a Cluster names, in its section Topology, the class that
  // the address of the details names, and the template that a class names ("The states that are not the happy one").
  notFoundIn: (namespace: string) => `Not found in ${namespace}, which the view read`,
  noCluster: "No Cluster of the namespaces read uses this class",
  notCounted: "Not counted",
  clustersNotServed: "This cluster serves no Clusters at cluster.x-k8s.io/v1beta2.",
  healthWithoutPools: "Their health leaves out their MachinePools, which this page does not read.",
  deleting: "No health: the ClusterClass is deleting",
  // What the mark of a class whose generation is not observed says of its Clusters (SPEC-0003, P8).
  topologiesHeld: "The topology of its Clusters is not reconciled until the class is.",
  featureGate: "Cluster API takes ClusterClasses only while its feature gate ClusterTopology is on.",
} as const;

// The words of the details of a ClusterClass (SPEC-0012, "The details of a ClusterClass", "Words", P1, P7, P8, P13,
// P16; DESIGN.md, "Words"). Those of Deletion order and of Strategy are the words that SPEC-0009, P9 gives those rows.
export const CLUSTER_CLASS_DETAIL_WORDS = {
  useIt: "Use it",
  versionsAsked: "Versions asked",
  topology: "Topology",
  reconciled: "reconciled",
  notReconciled: "not",
  unknown: "Unknown",
  noVersionAsked: "names no version",
  countedInTree: "counted in this tree alone",
  countedOnPage: "The page Cluster Classes counts the Clusters of the namespaces that it read.",
  allowed: "Allowed",
  noVersionList:
    "The class lists no version and names no extension for its upgrade plan, so the webhook of the Cluster checks the ceiling of the step of an upgrade.",
  noVersionListExtension:
    "The class lists no version and names an extension for its upgrade plan, so the extension plans the steps and the webhook of the Cluster checks no ceiling.",
  upgradePlanFrom: "Upgrade plan from",
  template: "Template",
  machines: "Machines",
  bootstrap: "Bootstrap",
  nameTemplate: "Name template",
  nameOfInfrastructure: "The template of the name of the infrastructure cluster object.",
  nameOfControlPlane: "The template of the name of the control plane object, not of the names of its Machines.",
  nameOfMachineDeployment: "The template of the name of the MachineDeployment.",
  nameOfMachinePool: "The template of the name of the MachinePool.",
  failureDomains: "Failure domains",
  healthCheck: "Health check",
  nodeStartupTimeout: "Node startup timeout",
  nodeConditions: "Node conditions",
  machineConditions: "Machine conditions",
  expressions: "Expressions",
  trigger: "Trigger",
  maxInFlight: "maxInFlight",
  remediationTemplate: "Remediation template",
  deletionOrder: "Deletion order",
  strategy: "Strategy",
  maxSurge: "max surge",
  maxUnavailable: "max unavailable",
  rollingUpdateNote:
    "The controller resolves a percentage against the desired Machines, the surge rounded up and the unavailable down. It takes an unavailable of 1 when both resolve to 0, and never one above the desired Machines.",
  onDelete: "A Machine is replaced only once it is deleted.",
  usedBy: "Used by",
  noClusterRead: "no Cluster read",
  gatesNote: "A Cluster with a list of its own does not take these.",
  // A KubeadmConfigTemplate that a class names (SPEC-0014, P9).
  noViewOfItsOwn:
    "It has no view of its own: the tree of a Cluster shows the templates that the parts of that Cluster name.",
  noNodeOfTree: "This template is no node of this tree. It opens from the details of the class on its page.",
  noApi: (apiVersion: string) => `the host has no API for ${apiVersion}`,
  discovered: "Discovered",
  inStatusAlone: "In the status alone",
  inStatusAloneNote:
    "VariablesReady is not True, or the status is older than the spec: a name here comes from an external patch, or is one that the spec no longer defines.",
  name: "Name",
  required: "Required",
  type: "Type",
  definedBy: "Defined by",
  conflict: "Conflict",
  conflictNote: "The definitions of this name differ, and the message of VariablesReady names it.",
  fromPatch: (name: string) => `patch ${name}`,
  notWritten: "not written",
  noType: "the schema names no type",
  noStatusEntry: "no entry in the status",
  variablesNote: "Their descriptions, their defaults and what a Cluster sets them to are not read.",
  form: "Form",
  enabled: "Enabled",
  appliesTo: "Applies to",
  external: "external",
  noForm: "neither inline nor external",
  always: "always",
  conditional: "conditional",
  conditionalNote:
    "The patch applies only when its condition holds. This extension never shows the text of a condition.",
  controlPlanePart: "control plane",
  infrastructureClusterPart: "infrastructure cluster",
  machineDeploymentClasses: (names: string) => `MachineDeployment classes ${names}`,
  machinePoolClasses: (names: string) => `MachinePool classes ${names}`,
  patternNote:
    "* matches every class of its kind, and a name that begins or ends with * matches every class whose name ends or begins with the rest of it.",
  externalNote: "an external patch has no selector: its extension decides what it changes",
  more: (count: number) => `and ${count} more`,
  patchesOrder: "In the order in which they apply.",
  patchesNote: "What a patch writes, its description and the text of its condition are not read.",
} as const;

// The words of the details that the kinds with replicas share (SPEC-0010, P1, P2, "Words"; DESIGN.md, "Words"): the row
// Topology of the section Place, and why it holds no name; a version wanted that no field sets; and the rows of the
// template of the Machines, with the words of an unset limit of the Node deletion, by the kind that takes them, and of
// the annotation that the extension never shows (DESIGN.md, "What the details never show"). The limits themselves, and
// what follows the taints, are the words of the details of a Machine above.
export const REPLICA_DETAIL_WORDS = {
  managedByTopology: "managed by the topology of its Cluster",
  notManagedByTopology: "Not managed by a topology",
  noTopologyLabel: (label: string) => `It carries no label ${label}, which holds its name in the topology.`,
  noVersionWanted: "Not set: its spec wants no version.",
  failureDomain: "Failure domain",
  minReady: "Min ready",
  nodeDrain: "Node drain",
  volumeDetach: "Volume detach",
  nodeDeletion: "Node deletion",
  nodeDeletionOfMachine: "not set: a Machine takes 10s when it is created",
  nodeDeletionOfPool: "not set: no limit for this MachinePool, whose webhook sets 10s when it admits it",
  readinessGates: "Readiness gates",
  taints: "Taints",
  labels: "Labels",
  annotations: "Annotations",
  heldAnnotation: (key: string) =>
    `${key}: held, and not shown, since it copies the spec of the object as it was applied`,
  machinesOutside: "Not read. The Machines of this namespace are not read: it is not selected in the namespace filter.",
} as const;

// The words of the details of a MachineDeployment (SPEC-0009, "Words", "The details"; DESIGN.md, "Words"): what its
// counters count (fact 4); what pauses the rollouts, and what follows from a pause (fact 9); the rows of its rollout
// (P9), where the revision of each MachineSet has the words of the list of the MachineSets (`MACHINE_SET_WORDS`, P4);
// the rows of its own spec in the section Template, and what a change of the template does (fact 5); and the bound of
// the remediations, with which MachineSet remediates (fact 8).
export const MACHINE_DEPLOYMENT_DETAIL_WORDS = {
  countsDesired: "The Machines that this MachineDeployment is asked.",
  countsCurrent: "The Machines that its MachineSets control, those that are deleting among them.",
  countsReady: "Its Machines whose Ready is True.",
  countsAvailable: "Its Machines whose Available is True.",
  countsUpToDate: "Its Machines whose UpToDate is True.",
  noStatus: "This MachineDeployment has no status yet.",
  nothingReconciled: "Nothing of this MachineDeployment is reconciled meanwhile.",
  rolloutsPausedBy: "Paused by spec.paused of this MachineDeployment.",
  stillScales: "The rollouts stop, and the object still scales.",
  selector: "Selector",
  maxSurge: "max surge",
  maxUnavailable: "max unavailable",
  limitsNote:
    "The controller resolves a percentage against the desired Machines, the surge rounded up and the unavailable down. It takes an unavailable of 1 when both resolve to 0, and never one above the desired Machines.",
  onDelete: "A Machine is replaced only once it is deleted.",
  noMachinePast: (count: string) => `no Machine created past ${count} during a rollout`,
  noMachinePastNote:
    "The desired Machines plus the surge, as the controller resolved it. It creates no Machine while its MachineSets hold that number or more, those that are deleting included, so after a scale down there may be more Machines than that.",
  noMachineSets: "No MachineSets yet",
  noCurrentMachineSet: "No MachineSet is the current one",
  machineSetsOutside:
    "Not read. The MachineSets of this namespace are not read: it is not selected in the namespace filter.",
  machinesCounted: "The Machines that the MachineSets of this MachineDeployment control, by their owner references.",
  noMachines: "0 Machines",
  machineNames: "Machine names",
  deletionOrder: "Deletion order",
  templateChange:
    "A change of the version, of the bootstrap, of the infrastructure reference or of the failure domain rolls the Machines out. A change of the Machine names or of the deletion order reaches the MachineSets alone, and one of any other row reaches the Machines in place.",
  noBound: "No bound",
  bound: (count: string) => (count === "1" ? "at most 1 remediation at once" : `at most ${count} remediations at once`),
  boundOfDesired: (percentage: string) => `at most ${percentage} remediations at once, of the desired Machines`,
  currentRemediates: "Only the current MachineSet remediates.",
  noneRemediates: "No MachineSet is the current one, and so none remediates.",
  noneRemediatesPaused: "No MachineSet is the current one, and so none remediates until the rollouts resume.",
} as const;

// The door of a panel of the overview to the list of its kind (SPEC-0006, P4 and "Notes and deviations"): its words, and
// its accessible name, which holds them, with the plural of the kind.
export const LIST_DOOR_WORDS = {
  open: "Open the list",
  openOf: (plural: string) => `Open the list of the ${plural}`,
} as const;

// What the links "n Machines" of the details of a Cluster open, their tooltip, and in their accessible name what follows
// the words that they show (SPEC-0008, P2 and "Notes and deviations"): the list of the whole Cluster, which holds more than the link of a part counts, or the
// Machines of the control plane alone.
export const MACHINES_LINK_WORDS = {
  workers: (cluster: string) => `Open the Machines of Cluster ${cluster}, those of its control plane included`,
  controlPlane: (cluster: string) => `Open the Machines of Cluster ${cluster}, those of its workers included`,
  owned: (kind: string, name: string) => `Open the Machines of ${kind} ${name}`,
} as const;

// The words of the details of a MachineSet (SPEC-0009, "Words", "The details"; DESIGN.md, "Words"): what its counters
// count (fact 4); what follows from its pause (fact 9); what a change of its template does, by who writes it (fact 5);
// and which remediation its label gives it, with whose bound (fact 8). Its owner and its revision have the words of the
// list (`MACHINE_SET_WORDS`), and the rows that it shares with a MachineDeployment those of
// `MACHINE_DEPLOYMENT_DETAIL_WORDS`.
export const MACHINE_SET_DETAIL_WORDS = {
  countsDesired: "The Machines that this MachineSet is asked.",
  countsCurrent: "The Machines that it controls, those that are deleting among them.",
  noStatus: "This MachineSet has no status yet.",
  nothingReconciled: "Nothing of this MachineSet is reconciled meanwhile.",
  machinesCounted: "The Machines that this MachineSet controls, by their owner references.",
  // Before the name of the MachineDeployment, a link when the view read it, and after it.
  templateWrittenBy: "Its MachineDeployment",
  writesTemplate: "writes this template.",
  templateChange:
    "A change of the labels, of the annotations, of Min ready, of the readiness gates, of the limits of the deletion or of the taints reaches its Machines in place. A change of the deletion order holds from its next scale down, and one of any other row for the Machines that it creates after it.",
  boundOfDeployment: (percentage: string) =>
    `at most ${percentage} remediations at once, of the desired Machines of its MachineDeployment`,
  currentRemediates: (deployment: string) =>
    `It is the current MachineSet of the MachineDeployment ${deployment}, and so it remediates.`,
  oldRemediatesNone: (deployment: string) =>
    `It is not the current MachineSet of the MachineDeployment ${deployment}, and so it remediates none.`,
  labelNamesNone: (deployment: string) =>
    `Its label cluster.x-k8s.io/deployment-name names the MachineDeployment ${deployment}, which is not in its namespace: it remediates with no bound.`,
  labelEmpty:
    "Its label cluster.x-k8s.io/deployment-name names no MachineDeployment: its controller stops there, and remediates none.",
  standAloneRemediates: "It is stand-alone: it remediates with no bound.",
} as const;

// The words of the details of a MachinePool (SPEC-0010, "The details", "Words"; DESIGN.md, "Words"): what the project
// counts in each of its counters, by what its infrastructure pool says (P4); the line of a pool that is deleting, and
// the flag Provisioned that reads No, which names no release (decided while implementing, under the delegation for M2);
// the four sentences of a pool with no Node reference, and "Show <n> more" (P8); the three sentences of a pool with no
// Machine, each with what follows from it, those of a pool that is deleting and of one asked 0 replicas, which await no
// Machine (decided while implementing, as above), the kind of the Machines that its provider keeps, and what the count
// counts (P9); a pool whose bootstrap data the user gave; and the row Failure domains, of its own spec (P2).
export const MACHINE_POOL_DETAIL_WORDS = {
  countsDesired: "The replicas that this MachinePool is asked.",
  countsCurrent: "The count that its infrastructure pool reports.",
  countsReadyMachines: "The Machines of this MachinePool whose Ready is True.",
  countsAvailableMachines: "The Machines of this MachinePool whose Available is True.",
  countsUpToDateMachines:
    "The Machines of this MachinePool whose UpToDate is True, which is every Machine that is not deleting.",
  copiesCurrent: (counter: string) =>
    `Its provider keeps no Machines for this MachinePool: ${counter} copies Current, whatever the readiness of the Nodes.`,
  copiesDesired: "Its provider keeps no Machines for this MachinePool: Up to date copies Desired.",
  asItWas:
    "This MachinePool is deleting: its counters, its versions and its Nodes are as they were when the deletion started.",
  noNodesDeleting: "No Node references: none was written before the deletion started.",
  noNodesAsked: "No Node references: this MachinePool is asked 0 replicas.",
  noNodesNoProviderID: "No Node references yet. This MachinePool lists no provider ID.",
  noNodesOfProviderIDs: (count: number) =>
    `No Node references yet. None of its ${count} provider IDs has a Node reference.`,
  showMore: (count: number) => `Show ${count} more`,
  machinesNone: "None: its provider keeps no Machines for this pool.",
  machinesNoneNote:
    "Its ready and available counters copy the count of its provider, whatever the readiness of its Nodes.",
  machinesNoneUnknown:
    "While the pool is asked replicas, the status model cannot read its health from Machines, and says Unknown.",
  machinesNotYet: (kind: string) => `None yet: its provider keeps Machines for this pool, as ${kind}.`,
  machinesNotYetNote:
    "Its Ready, its Available and its Up to date count its Machines, none yet, and read 0 whatever its Current, which is the count of its provider.",
  machinesNotKnown: "None found. Whether its provider keeps Machines is not known.",
  machinesDeleting: "None: this MachinePool is deleting.",
  machinesAsked: "None: this MachinePool is asked 0 replicas.",
  machinesKeptAs: (kind: string) => `kept by its provider as ${kind}`,
  machinesCounted:
    "The Machines that this MachinePool controls, by their owner references. A Machine that carries the labels of the pool and has no controller is in the counters of the controller, and not in this count.",
  userDataSecret: (name: string) =>
    `No bootstrap config: its bootstrap data are in the Secret ${name}, which the view does not read.`,
  notProvisioned:
    "The flag may follow the readiness of the infrastructure pool: No can also mean that it is not ready now.",
  noStatus: "This MachinePool has no status yet.",
  failureDomains: "Failure domains",
} as const;

// The words of the view of the control planes (SPEC-0011, "Words"; DESIGN.md, "Words"): the tooltip of the Cluster of a
// control plane that no Cluster read names, by the label of its name or with none, and of one that several name (P2);
// "externally managed", which the search matches, and its sentence in the tooltip of the Kind (P8, P9); why a control
// plane has no replicas ("The list", Replicas); the three words of Initialized, which the search matches (P8, P9), and
// why one is Unknown; and the label of the issues in the tooltip of the Condition, whose "No health: the <Kind> is
// deleting" is that of the kinds with replicas, above.
export const CONTROL_PLANE_WORDS = {
  noCluster: (namespace: string) =>
    `No Cluster that the view read in the namespace ${namespace} names this control plane.`,
  clusterLabel: (name: string) => `The name ${name} is that of its label cluster.x-k8s.io/cluster-name.`,
  otherClusters: (names: readonly string[]) => `Other Clusters name this control plane too: ${names.join(", ")}.`,
  externallyManaged: "externally managed",
  externallyManagedNote: "externally managed: its instances are no Nodes of the workload cluster",
  noReplicas: "a kind that keeps no replicas",
  initialized: (word: "Yes" | "No" | "Unknown") => `Initialized: ${word}`,
  noStatus: "no status yet",
  issues: "Issues",
} as const;

// The words of the details of a KubeadmControlPlane (SPEC-0011, "The details of a KubeadmControlPlane", "Words";
// DESIGN.md, "Words"): what the project counts in each of its counters (fact 3); what follows from its pause (fact 13)
// and from a workload cluster that it cannot reach (fact 7); the template that it was made from, which is no node of a
// tree (P5); the rows of its own spec in the section Template, with what a change of it does (P4; facts 8, 14); and the
// rows of its rollout, of its remediation and of the certificates of its members (P12; facts 8 to 12).
export const CONTROL_PLANE_DETAIL_WORDS = {
  countsDesired: "The Machines that this control plane is asked.",
  countsCurrent: "The Machines that it controls, those that are deleting among them.",
  countsReady: "Its Machines whose Ready is True.",
  countsAvailable: "Its Machines whose Available is True.",
  countsUpToDate: "Its Machines whose UpToDate is True.",
  noStatus: "This control plane has no status yet.",
  nothingReconciled: "Nothing of this control plane is reconciled meanwhile, its scale and its remediation included.",
  checksKeepLast:
    "The checks of etcd and of the components keep their last value for the grace period of the controller.",
  madeFrom: "Made from",
  madeFromGroup: (group: string) => `A template of ${group}.`,
  madeFromNoNode: "The template is no node of this tree.",
  madeFromOnPage: 'It opens from the details of the control plane on the page "Control Planes".',
  madeFromNamespace: "The template is in the namespace of the class of its Cluster, which this view does not know.",
  madeFromNoClass: "The Cluster of this control plane names no class.",
  openTemplate: (name: string) => `Open KubeadmControlPlaneTemplate ${name}`,
  infrastructure: "Infrastructure",
  machineNames: "Machine names",
  machineNamesNote: "It names the Machines created from now on: a change of it renames none.",
  kubeadmConfiguration: "Kubeadm configuration",
  notShown: "not shown",
  notShownNote: "This extension never shows it, since it can hold the content of files, passwords and tokens.",
  gatesNote: "The control plane adds its own to every Machine: four, and six when it manages etcd.",
  templateChange:
    "A change of the version, of the infrastructure template or of the kubeadm configuration rolls the Machines out. A change of the labels, of the annotations or of the three limits of the deletion reaches the Machines in place.",
  // Rollout, Remediation and Certificates (P12).
  openMachine: (name: string) => `Open Machine ${name}`,
  strategy: "Strategy",
  maxSurge: (count: string) => `max surge ${count}`,
  maxSurgeNote:
    "With 1 the control plane creates a Machine before it deletes one, up to one above the desired. With 0 it deletes one first.",
  rolloutAfter: "Rollout after",
  passed: "passed",
  rolloutAfterNote: "The Machines created before this instant are rolled once it has passed.",
  upToDate: "Up to date",
  upToDateOf: (count: string, desired: string) => `${count} of ${desired} Machines`,
  upToDateNote:
    "What holds a rollout is in the messages of Scaling up and of Scaling down, which the section Status shows while the control plane has one of the two.",
  notUpToDate: "Not up to date",
  maxRetries: "Max retries",
  noBound: "no bound",
  retryPeriod: "Retry period",
  noRetryPeriod: "none",
  retryPeriodNote: "A retry then starts at once.",
  minHealthyPeriod: "Min healthy period",
  minHealthyPeriodDefault: "1h, the default of the controller",
  minHealthyPeriodNote: "A Machine that fails after that time starts a new count of the retries.",
  lastRemediation: "Last",
  retry: (count: number) => (count === 0 ? "no retry" : `retry ${count}`),
  retryNote: "A retry is the remediation of a Machine that replaced a remediated one.",
  noRemediationYet: "none yet",
  pendingRemediation: "Pending",
  threshold: "Threshold",
  expiry: "Expiry",
  noThreshold: "no threshold: this control plane rolls nothing for the certificates",
} as const;

// The words of the details of a control plane of another provider (SPEC-0011, P14; DESIGN.md, "Words"): the rows of its
// place, and those of the fields of its contract. Those of its counters, of its versions and of its Machines are above
// and below, with those of the other kinds.
export const OTHER_CONTROL_PLANE_WORDS = {
  kind: "Kind",
  kindOf: (kind: string, group: string) => `${kind} of ${group}`,
  tenant: "Tenant",
  inFreelens: "In Freelens",
  replicas: "Replicas",
  unavailable: (count: number) => `The desired less ${count} unavailable.`,
  fromField: (version: string, field: string) => `${version} (${field})`,
  contract: "Contract",
  initialized: "Initialized",
  endpoint: "Endpoint",
  externallyManaged: "Externally managed",
  externallyManagedYes: "Yes, its instances are no Nodes of the workload cluster",
  machines: "Machines",
} as const;

// The words of the details of a KubeadmControlPlaneTemplate (SPEC-0011, P7, P13, "Words"; DESIGN.md, "Words"): how it was
// read, and that it is not there, two sentences, always both; that its kind has no status; and "not set" for a field
// that it does not set, with what a control plane whose spec leaves that field unset does. The other words of its rows
// are those of a control plane, above.
export const CONTROL_PLANE_TEMPLATE_WORDS = {
  readAt: "Shown as it was read at ",
  readAgain: ". It is not followed: these details read it again when they open again.",
  notFound: (name: string, namespace: string) =>
    `No KubeadmControlPlaneTemplate ${name} in the namespace ${namespace}.`,
  goneSince:
    "What named it, as the annotations of a control plane made from it, may name a template that is gone since.",
  unread: (name: string, namespace: string) =>
    `The KubeadmControlPlaneTemplate ${name} of the namespace ${namespace} could not be read.`,
  permission: "get on kubeadmcontrolplanetemplates of controlplane.cluster.x-k8s.io",
  noObject: "The answer of the cluster holds no object.",
  openClass: (name: string) => `Open ClusterClass ${name}`,
  noStatus: "A KubeadmControlPlaneTemplate has no status.",
  notSet: "not set",
  strategyUnset:
    "The webhook of a KubeadmControlPlane then sets RollingUpdate with a max surge of 1 on a control plane whose spec leaves it unset.",
  maxSurgeNotSet: "max surge not set",
  threshold: "Certificates threshold",
  thresholdUnset: "A control plane whose spec leaves it unset rolls nothing for the certificates.",
  maxRetriesUnset: "A control plane whose spec leaves it unset retries with no bound.",
  retryPeriodUnset: "A control plane whose spec leaves it unset starts a retry at once.",
  minHealthyPeriodUnset: "A control plane whose spec leaves it unset takes 1h, the default of the controller.",
  controlPlaneLabels: "Control plane labels",
  controlPlaneAnnotations: "Control plane annotations",
  writtenByTopology:
    "The topology of a Cluster writes the replicas, the version and the infrastructure template of the control planes made from this template.",
} as const;

// The words of the Members of a control plane (SPEC-0011, P10, "Words"; DESIGN.md, "Words"): the title of the section,
// its rows, the heads of its table, those of the conditions by their type, the Node in the tooltip of a member, the row
// etcd of a control plane whose Machines carry no readiness gate of etcd, and a control plane with no Machine.
export const CONTROL_PLANE_MEMBER_WORDS = {
  title: "Members",
  etcd: "etcd",
  components: "Components",
  machines: "Machines",
  machine: "Machine",
  version: "Version",
  state: "State",
  conditions: {
    APIServerPodHealthy: "API server",
    ControllerManagerPodHealthy: "Controller manager",
    SchedulerPodHealthy: "Scheduler",
    EtcdPodHealthy: "etcd Pod",
    EtcdMemberHealthy: "etcd member",
  },
  node: (name: string) => `Node: ${name}`,
  noNode: "no Node yet",
  notManaged: "not managed by this control plane",
  notManagedNote:
    "Its Machines carry no readiness gate of etcd, which a KubeadmControlPlane sets only when it manages etcd.",
  noMachines: "0 Machines",
  counted: "The Machines that this control plane controls, by their owner references.",
} as const;

// The words of the list of the health checks (SPEC-0013, P2; DESIGN.md, "Words"): the targets, how many of them are
// unhealthy and their names, whether remediation is allowed (SPEC-0003, P11), and, of what holds a remediation back (P5),
// the two causes that this list says, a trigger that is not valid and a remediation that is not allowed; and what the
// health of a check rests on (P6, 2). A value that is not written yet reads as those of the kinds with replicas, above.
export const HEALTH_CHECK_WORDS = {
  healthyTargets: (healthy: number, expected: number) => `${healthy} of ${expected} healthy`,
  targetsHealthy: (healthy: number | undefined, expected: number | undefined) =>
    `${healthy ?? "N/A"} of ${expected ?? "N/A"} targets healthy`,
  noTargets: "No targets",
  noTargetsNote: "no Machine matches its selector, or each is skipped",
  machinesNotRead: "the Machines were not read",
  noVerdict: "the check fails before it writes a verdict",
  moreNames: (count: number) => `and ${count} more`,
  allowed: "Allowed",
  notAllowed: "Not allowed",
  moreAllowed: (count: number) => `${count} more`,
  rangeReversed: "The range ends before it begins: remediation never starts",
  limitNotValid: "The limit is not valid: remediation never starts",
  notHealthy: (count: number, expected: number) =>
    `${count} of ${expected} targets ${count === 1 ? "is" : "are"} not healthy`,
  aboveLimit: ", above the limit",
  belowRange: ", below the range",
  remediationNotAllowed: "Remediation is not allowed",
} as const;

// The words of the details of a MachineHealthCheck (SPEC-0013, P5 to P7; DESIGN.md, "Words"), beside those of its list,
// above. What a target waits for, and why nothing holds a mark back, are true at v1.14 and at v1.15 of Cluster API (F14).
export const HEALTH_CHECK_DETAIL_WORDS = {
  topologyOfControlPlane: (name: string) => `Created by the topology of its Cluster, for its control plane ${name}`,
  topologyOfMachineDeployment: (name: string) =>
    `Created by the topology of its Cluster, for its MachineDeployment ${name}`,
  setBy: "Set by",
  setByCluster: (path: string) => `The Cluster, ${path}`,
  setByClass: (name: string) => `The ClusterClass ${name}`,
  notRead: "Not read.",
  notFound: "Not found.",
  watched: "Watched",
  healthy: "Healthy",
  unhealthy: "Unhealthy",
  waiting: "Waiting",
  waitingNote:
    "Starting, deleting, or with no verdict yet; before Cluster API v1.15, inside a timeout too: the limit counts them as not healthy",
  next: "Next",
  notBefore: (duration: string, cause: string) => `not before ${duration}: ${cause}`,
  due: (cause: string) => `due: ${cause}`,
  noNode: "no Node",
  nodeConditionsNotShown:
    "A Node condition inside its timeout is not shown: the Nodes are in the workload cluster, which this view does not read.",
  expressionsNotShown: (count: number) =>
    count === 1
      ? "What its 1 expression can turn unhealthy is not shown: the extension does not evaluate it."
      : `What its ${count} expressions can turn unhealthy is not shown: the extension does not evaluate them.`,
  skipped: "Skipped",
  notYetIn: "Not yet in",
  notYetInNote: "the check has not counted it yet",
  selector: "Selector",
  noneUnhealthy: "No target is unhealthy.",
  noVerdict: "No verdict: the check fails before it writes one.",
  alsoWatchedBy: "also watched by",
  request: "Request",
  noOwner: "Marked, and no owner remediates it",
  byItsOwner: "By its owner",
  external: "External",
  deleting: "Not marked: the Machine is deleting",
  notMarked: "Not marked for remediation",
  trigger: "Trigger",
  now: (count: number, expected: number) => `now ${count} of ${expected} not healthy`,
  allowedNow: "Allowed now",
  noneAllowed: "0 more: one more target that stops being healthy stops remediation",
  by: "By",
  byOwners: "The owner of each Machine",
  byExternal: (kind: string, name: string) => `An external controller, by a request made from ${kind} ${name}`,
  heldBack: "Held back",
  checkPaused: "The check is paused",
  clusterPaused: "Its Cluster is paused",
  unreachable: "The workload cluster cannot be reached: no target is judged",
  infrastructureNotReady:
    "The infrastructure of the Cluster is not ready: no target is judged, but one annotated to be remediated",
  controlPlaneNotInitialized:
    "The control plane is not initialized: no worker is judged, but one annotated to be remediated",
  notAsked: (count: number) =>
    count === 1
      ? "1 target is not healthy and shows no request: it waits, or the check stopped before it, at a request already open or at one that it could not create"
      : `${count} targets are not healthy and show no request: they wait, or the check stopped before them, at a request already open or at one that it could not create`,
  clusterNotRead: "The Cluster was not read: what holds a remediation back is not all known",
  alreadyMarked: (count: number) =>
    count === 1
      ? "1 target already marked is not held back by this"
      : `${count} targets already marked are not held back by this`,
  startupTimeout: "Node startup timeout",
  off: "off",
  machineConditions: "Machine conditions",
  nodeConditions: "Node conditions",
  expressions: "Expressions",
  forMoreThan: (type: string, status: string, duration: string) => `${type} ${status} for more than ${duration}`,
  always:
    "A Machine annotated cluster.x-k8s.io/remediate-machine, or whose Node was deleted, is unhealthy whatever the checks.",
  notShown: (what: string) => `not shown: not ${what}`,
  range: (from: number, to: number) => `from ${from} to ${to} not healthy`,
  atMost: (count: number) => `at most ${count} not healthy`,
  atMostPercent: (percent: number) => `at most ${percent}% not healthy`,
  atMostPercentOf: (percent: number, bound: number, expected: number) =>
    `at most ${percent}%, ${bound} of ${expected}, not healthy`,
  noLimit: "no limit (100%)",
} as const;

// The row Health checks of the details of a Machine (SPEC-0013, P12).
export const MACHINE_HEALTH_CHECKS_WORDS = {
  title: "Health checks",
  none: "None watches this Machine",
  off: "the topology of its Cluster turns it off",
} as const;

// The words of the list of the drain rules (SPEC-0013, P9; DESIGN.md, "Words").
export const DRAIN_RULE_WORDS = {
  behaviorNotSet: "not set",
  behaviorNotKnown: "not one of Drain, Skip, WaitCompleted",
  orderNotSet: "not set: 0",
  orderFixed: "fixed by the project",
  orderOfSkip: "its Pods are not waited for",
  orderNotWhole: "not a whole number",
  allOfNamespace: "All of the namespace",
  machines: (count: number) => (count === 1 ? "1 Machine" : `${count} Machines`),
  machinesNoNumber: "Machines",
  // Why there is no number, once a read ended and did not give them.
  machinesNotRead: "the Machines were not read",
  clustersNotRead: "the Clusters were not read",
  selectorNotValid: "Selector not valid",
  allPods: "All",
  selectors: (count: number) => (count === 1 ? "1 selector" : `${count} selectors`),
  // Under the words of an empty list.
  noRules: "Every Pod that a drain evicts has the order 0",
  // Under the chip of a Cluster that is not there (P3).
  clusterNotFound: (name: string, namespace: string) =>
    `The page did not find the Cluster ${name} in the namespace ${namespace}, so it does not know which rules apply to its Machines.`,
  // Under the same chip, when the Clusters of its namespace were not read.
  clusterNotRead: (name: string, namespace: string) =>
    `The Clusters of the namespace ${namespace} were not read, so the page does not know which rules apply to the Machines of the Cluster ${name}.`,
} as const;

// The words of the details of a MachineDrainRule (SPEC-0013, P10; DESIGN.md, "Words"), beside those of its list, above.
// Those of WaitCompleted are true at v1.14 and at v1.15 of Cluster API (F14).
export const DRAIN_RULE_DETAIL_WORDS = {
  notValid: "A selector of this rule is not valid. While it stays, the drain of a Machine of this namespace fails",
  behaviors: {
    Drain: "The Pods are evicted, in the order below",
    Skip: "The Pods are left on the Node and the drain does not wait for them",
    WaitCompleted:
      "The Pods are not evicted, and the drain waits until they complete or are gone from the Node; before Cluster API v1.15, until completed ones are gone too",
  },
  orderOfDrain: "Pods of a lower order go first, and the drain waits for them",
  orderOfWait: "The Pods of an order above 0 wait for these",
  enough: "One of these entries is enough",
  everyMachine: "Every Machine of the namespace",
  machinesOf: (machines: string, clusters: string) => `Machines ${machines} of Clusters ${clusters}`,
  appliesTo: "Applies to",
  clusters: "Clusters",
  clustersCount: (count: number) => (count === 1 ? "1 Cluster" : `${count} Clusters`),
  everyPod: "Every Pod",
  podsIn: (pods: string, namespaces: string) => `Pods ${pods} in Namespaces ${namespaces}`,
  validSelector: "a valid selector",
  podsNotRead: "The Pods are in the workload clusters, which this view does not read.",
  orderAmong: "Order among the rules",
  decidedBefore:
    "A static Pod, a Pod that a DaemonSet still runs, and a Pod whose label cluster.x-k8s.io/drain is skip or wait-completed are decided before any rule",
  firstByName: "Of the rules that apply to a Machine, the first by name that matches a Pod decides",
  notDrained: "A Machine annotated machine.cluster.x-k8s.io/exclude-node-draining is not drained",
  triedBefore: "Tried before this rule",
  triedFirst: "None: this rule is tried first",
  // For a rule that applies to no Machine, which no drain tries.
  triedByNone: "None: this rule applies to no Machine",
  // Why the row Applies to is not read, before the answers of the cluster and the permission.
  heldBack: (noun: string) => `Not read. The ${noun} of this namespace could not be read.`,
} as const;

// The row Drain rules of the details of a Machine (SPEC-0013, P12).
export const MACHINE_DRAIN_RULES_WORDS = {
  title: "Drain rules",
  none: "None: every Pod that its drain evicts has the order 0",
  notDrained: "This Machine is not drained",
  // Beside the names of the rules of the namespace whose selector is not valid (F12).
  drainFails: "The drain of this Machine fails: a selector is not valid in",
} as const;

// What a cell says of a kind that a row joins and that was not read (SPEC-0004, P18, P25), the same in the lists of the
// ClusterResourceSets and of the IP addresses (`joined-kinds.ts`); that of the health checks says of the Machines the
// words that its spec gives (SPEC-0013, P2), above.
export const JOINED_KIND_WORDS = {
  notRead: "Not read.",
  readingTakes: (permission: string) => `Reading them takes ${permission}.`,
  notSelected: (noun: string, namespace: string) =>
    `The ${noun} of the namespace ${namespace} are not read: it is not selected in the namespace filter.`,
  notServed: (kind: string, apiVersion: string) => `This cluster serves no ${kind} at ${apiVersion}.`,
} as const;

// The words of the view of the IP addresses (SPEC-0015, P2, P4, P9; DESIGN.md, "Words"): why a claim has no Cluster, no
// Machine and no address, in the tooltip of each cell; the lines of its Status, with why it is N/A; why a pool is text,
// or a link that rests on its definition alone, and what the details say when that definition names no provider; and the
// notice of the addresses with no claim, with why of each.
export const IP_ADDRESS_WORDS = {
  ...JOINED_KIND_WORDS,
  noCluster: "This claim names no Cluster",
  noOwner: "No controller owner",
  noMachine: "No Machine names the owner of this claim",
  noAddress: "No address yet",
  addressNotFound: (name: string) => `IPAddress ${name} not found`,
  noReady: "No Ready condition on this claim",
  clusterNotFound: (name: string) => `Cluster ${name} not found: the provider does not serve this claim`,
  poolNotFound: (name: string) => `Pool ${name} not found`,
  poolNotReady: (name: string, why: string) => `Pool ${name} not ready: ${why}`,
  poolNoGroup: "Its reference names no API group, and so no kind.",
  poolKindNotRead: "Its kind could not be read in this namespace.",
  poolNotServed: "Its definition gives no version of this kind that this cluster serves.",
  poolOfClusterApi: "It names a kind of Cluster API, which is no pool: this view does not read it.",
  poolNoProvider:
    "The definition of its pool names no provider, so whether the controller of that provider is available is not known.",
  poolNoNamespace: "Its kind has no namespace: the link rests on its definition, and this view does not read the pool.",
  unclaimed: (count: number) => (count === 1 ? "1 address with no claim" : `${count} addresses with no claim`),
  claimNotFound: (name: string) => `claim ${name} not found`,
  claimHasAnother: (name: string) => `claim ${name} has another address`,
  claimNamesMissing: (name: string, address: string) => `claim ${name} names IPAddress ${address}, not found`,
  claimNotOwner: (name: string) => `claim ${name} does not own it`,
  showAll: (count: number) => `Show all ${count}`,
  // The details of a claim and of an address (P7).
  waiting: "Waiting for an address",
  namesNoAddress: "The claim names no IPAddress",
  claimMissing: (name: string) => `Claim ${name} not found`,
  gatewayNotSet: "not set",
  copyAddress: "Copy the address",
  openAddress: (text: string, name: string) => `${text}, open the details of IPAddress ${name}`,
  ownerNotRead: "Its definition could not be read, so there is no link to it.",
  ownerByDefinition: "The link rests on the definition of its kind: this view does not read the owner.",
  ownerOfCore: "It is of a core kind of Kubernetes, to which this view gives no link.",
  ownerOfClusterApi: "It is of a kind of Cluster API, whose details this link does not open.",
  // The pool in the tree, which reads its definition alone.
  poolNotReadInTree: "The link rests on the definition of its kind: the tree does not read the pool.",
  poolOfClaim: "Pool of the claim",
  addressOfNoClaim: (why: string) => `It is the address of no claim: ${why}.`,
  addressInvalid: (value: string) =>
    `The address names no IPAddressClaim and no IPAddress: the value of details is "${value}", which is neither <namespace>/<name> nor address/<namespace>/<name>.`,
} as const;

// The sentence of the mark CA not injected of an ExtensionConfig, with the Secret as its annotation names it
// (SPEC-0015, P12).
export function caNotInjectedSentence(secret: string): string {
  return `The controller runs no discovery until it can copy the CA from the Secret ${secret}`;
}

// The words of the runtime extensions (SPEC-0015, P10, P11, "The states that are not the happy one"): the cells of the
// list, then the sections of the details.
export const EXTENSION_CONFIG_WORDS = {
  empty: "No ExtensionConfigs in this cluster",
  // The Endpoint, which shows no path, no query and no user (P14).
  service: (service: string, port: string) => `Service ${service}:${port}`,
  // With no port, a URL that names none and whose scheme gives none.
  url: (host: string, port: number | undefined) => `URL ${host}${port === undefined ? "" : `:${port}`}`,
  urlNotReadable: "URL not readable",
  noEndpoint: "Neither a service nor a URL is set",
  // The Handlers.
  noHandler: "No handler discovered yet",
  answersNoHook: "It answers no hook",
  // The Namespaces.
  all: "All",
  selected: (count: number) => `${count} selected`,
  selectedNotKnown: "Selected",
  notSet: "Not set",
  matchesNone: "Matches no namespace",
  notValid: "Selector not valid",
  // The Status of an extension that the last discovery found, and of one with no `Discovered` yet.
  discovered: "Discovered",
  notWritten: "Not written yet",
  // The details: what they say of the start of the controllers while `Discovered` is `False` (fact 10).
  startOfControllers:
    "When the controllers start again, they try the discovery for 60 seconds and then stop: no Cluster is reconciled until it works",
  // The rows of the section Endpoint, and what they say of the path and of the bundle, whether each is set.
  serviceName: "Service",
  urlHost: "URL host",
  port: "Port",
  path: "Path",
  pathSet: "set",
  pathNone: "none",
  bundle: "CA bundle",
  bundleSet: "set",
  bundleNotSet: "not set",
  notReadable: "not readable",
  injectedFrom: (secret: string) => `Injected from the Secret ${secret}`,
  toBeInjectedFrom: (secret: string) => `To be injected from the Secret ${secret}`,
  copyHandler: "Copy the name of the handler",
  timeout: (seconds: number) => `${seconds} s`,
  timeoutDefault: "10 s (default)",
  failurePolicyDefault: "Fail (default)",
  lastDiscovery: "From the last discovery that worked",
  deleting: "No health: the ExtensionConfig is deleting",
  gone: "This ExtensionConfig is not there any more: what it showed is kept until the details close.",
  allNamespaces: "All namespaces",
  noLabels: "The host holds no labels of the namespaces: the view cannot tell which match",
  // "Used by", one line for each hook (fact 12).
  noClass: "No ClusterClass of the selected namespaces names a handler of this extension for its upgrade plan",
  notDiscovered: "Not discovered",
  externalPatches: "Called for the ClusterClasses whose patches name it, which this view does not read",
  everyCluster: "Called for every Cluster with a managed topology of the namespaces above",
  inPlace: (noun: "Machines" | "MachineSets") =>
    `Called for the ${noun} of the namespaces above, to update them in place`,
  notFound: (name: string) => `ExtensionConfig ${name} not found`,
  addressInvalid: (value: string) =>
    `The address names no ExtensionConfig: the value of details is "${value}", which is not the name of one.`,
} as const;

// The words of the ClusterResourceSets (SPEC-0014, "Words", P2, P3, P6).
export const ADD_ON_WORDS = {
  reachesNone: "It reaches no Cluster",
  noResource: "It names no resource",
  anotherValue: "another value",
  // The tooltip of the Clusters column: the first of the Clusters that are not complete, and how many it no longer
  // reaches.
  notComplete: (names: string) => `Not every resource applied: ${names}`,
  noLongerReached: (count: number) => `It no longer reaches ${count} ${count === 1 ? "Cluster" : "Clusters"}`,
  // The chip of a Cluster (P3).
  clustersNotRead: (cluster: string) =>
    `The Clusters could not be read: a ClusterResourceSet that selects ${cluster} and recorded nothing for it is not shown.`,
  bindingsNotRead: (cluster: string) =>
    `The ClusterResourceSetBindings could not be read: a ClusterResourceSet that no longer selects ${cluster} is not shown.`,
  neitherRead: (cluster: string) =>
    `Neither the Clusters nor the ClusterResourceSetBindings could be read: the page cannot tell the ClusterResourceSets of ${cluster}.`,
} as const;

// The words of the details of a ClusterResourceSet, over its list, in the panel and at its node in the tree (SPEC-0014,
// "The details of a ClusterResourceSet", P5, P6, P7).
export const ADD_ON_DETAIL_WORDS = {
  // Status: the issues counted, in the place of a line for each.
  issues: (resources: number, clusters: number) =>
    `${resources} ${resources === 1 ? "resource" : "resources"} missing or not applied in ${clusters} ${clusters === 1 ? "Cluster" : "Clusters"}`,
  // The row Last failure, under its words of `LAST_FAILURE_WORDS` and its age.
  failureLogs: "The controller logs hold the error.",
  // Selection.
  selectorNotValid: "Selector not valid",
  selectsNone: "None: it selects no Cluster",
  strategies: {
    ApplyOnce: "a resource already applied is not applied again when it changes",
    Reconcile: "a resource is applied again when its content changes",
  },
  countsAsApplied: "An object that was already in the Cluster counts as applied.",
  strategyFixed:
    "The strategy and the selector of a ClusterResourceSet cannot be changed: another strategy takes another set.",
  // The column Reached, and what follows from no longer.
  selected: "Selected",
  beingDeleted: "Being deleted",
  noLongerSelected: "No longer selected",
  bindingKeeps: "Its binding keeps what was applied. Nothing removes it from the Cluster.",
  reachNotKnown: "Not known",
  clusterNotFound: "Not found",
  // The column Applied.
  applied: (applied: number, resources: number) => `${applied} of ${resources}`,
  nothingRecorded: "Nothing recorded",
  notRead: "not read",
  entryNotReadable: "Its entry in the binding could not be read.",
  // Why a Cluster reached now has no entry, where the last failure does not say it.
  whyDeleting: "The ClusterResourceSet is being deleted: it applies nothing more.",
  whyPaused: "The ClusterResourceSet is paused: it applies nothing until it is resumed.",
  whyUnknown: "The project has recorded nothing for this Cluster yet. If it stays so, the controller logs say why.",
  // The line of a resource under the row of a Cluster, with its age where the state has one, and its tooltip.
  resourceApplied: "applied",
  resourceNotApplied: "not applied, last tried",
  resourceNotAppliedNoTime: "not applied",
  resourceMissing: "in no binding of this Cluster",
  resourceNoLongerNamed: "no longer named by the set",
  applyFailed: "The apply failed. A part of its objects may be in the Cluster.",
  contentNotRead:
    "Its content could not be read as Kubernetes objects. The project says so in the controller logs alone.",
  missingWhy:
    "The project skips a resource that it does not find, and applies nothing to a Cluster that it cannot reach.",
  missingNotReached: "The ClusterResourceSet no longer reaches this Cluster, so nothing applies it.",
  nothingRemoves: "Nothing removes it from the Cluster.",
  // After the table.
  completeFolded: (count: number) => `${count} Clusters with every resource applied`,
  notSelected: (names: string) => `Not selected in this namespace: ${names}`,
  // Resources.
  appliedTo: (applied: number, reached: number) =>
    `applied to ${applied} of ${reached} ${reached === 1 ? "Cluster" : "Clusters"}`,
  // The tree, whose table has the Cluster of the tree alone.
  countedInTree: "counted in this tree alone: the page Cluster Resource Sets shows every Cluster",
} as const;

// The words of the section Add-ons of the details of a Cluster at zero (SPEC-0014, P3); above zero it is a door.
export const CLUSTER_ADD_ON_WORDS = {
  none: "None: no ClusterResourceSet of its namespace selects it",
  noneDeleting: "None",
} as const;

// Between the words of a failure that a deprecated condition reports, `LAST_FAILURE_WORDS` or `BOOTSTRAP_FAILURE_WORDS`,
// and its age (SPEC-0014, P6, P11).
export const FAILURE_REPORTED = "reported";

// The last failure of a ClusterResourceSet, by the reason of its deprecated `ResourcesApplied` (SPEC-0014, P6, fact 8).
// The status model gives the reasons of other kinds too, which have no words here.
export const LAST_FAILURE_WORDS: Readonly<Partial<Record<DeprecatedReason, string>>> = {
  ClusterMatchFailed: "The Clusters that it selects could not be listed",
  RetrievingResourceFailed: "A resource could not be read",
  WrongSecretType: "A Secret is not of the type addons.cluster.x-k8s.io/resource-set",
  RemoteClusterClientFailed: "A workload cluster could not be reached",
  ApplyFailed: "A resource could not be applied to a workload cluster",
};

// The words of the nodes of a KubeadmConfig and of a KubeadmConfigTemplate in the tree of a Cluster (SPEC-0014, P10, P11).
export const BOOTSTRAP_WORDS = {
  // Bootstrap data (P11).
  data: "Bootstrap data",
  created: "Data Secret created",
  createdUnknown: "Its controller has written no status yet, or a value that this extension does not know.",
  secret: "Data Secret",
  secretNote: "The extension never reads it.",
  // Kubeadm configuration (P10).
  configuration: "Kubeadm configuration",
  format: "Format",
  verbosity: "Verbosity",
  sections: "Kubeadm sections",
  // Named so, since the check of Safety takes `files` and `users` for a read of the fields of R3.36.
  filesRow: "Files",
  usersRow: "Users",
  commands: "Commands",
  mounts: "Mounts",
  diskSetup: "Disk setup",
  ntp: "NTP",
  ignitionRow: "Ignition",
  counted: (total: number, fromSecret: number) =>
    fromSecret === 0 ? `${total}` : `${total}, ${fromSecret} from a Secret`,
  commandCounts: (boot: number, before: number, after: number) =>
    `boot ${boot}, before kubeadm ${before}, after kubeadm ${after}`,
  diskCounts: (partitions: number, filesystems: number) =>
    `${partitions} ${partitions === 1 ? "partition" : "partitions"}, ${filesystems} ${filesystems === 1 ? "filesystem" : "filesystems"}`,
  enabled: "Enabled",
  disabled: "Disabled",
  servers: (count: number) => `${count} ${count === 1 ? "server" : "servers"}`,
  additionalConfiguration: "Additional configuration set",
  strict: (strict: boolean) => `Strict: ${strict ? "Yes" : "No"}`,
  content: "Content",
  notShown: "not shown",
  notShownNote:
    "This extension never shows the content of a kubeadm configuration: it can hold files, passwords and tokens. The object is in the Custom Resources of Freelens, for who may read it.",
} as const;

// Why the bootstrap data of a KubeadmConfig were not made, by the reason of its deprecated conditions (SPEC-0014, P6,
// fact 15). The status model gives the reasons of other kinds too, which have no words here.
export const BOOTSTRAP_FAILURE_WORDS: Readonly<Partial<Record<DeprecatedReason, string>>> = {
  WaitingForClusterInfrastructure: "Waiting for the infrastructure of the Cluster",
  WaitingForControlPlaneAvailable: "Waiting for the control plane to be initialized",
  DataSecretGenerationFailed: "The data could not be built from this configuration",
  CertificatesGenerationFailed: "The certificates of the Cluster could not be read or made",
  CertificatesCorrupted: "The certificates of the Cluster could not be read or made",
};

// The words of the deletion of a Cluster (SPEC-0026): "The button", "The management cluster itself", "The confirmation"
// and "The states of the confirmation".
export const DELETION_WORDS = {
  button: "Delete this Cluster",
  title: (name: string) => `Delete Cluster ${name}`,
  confirm: "Delete Cluster",
  accepted: (name: string) => `Asked to delete Cluster ${name}. Its details show how far it is.`,
  acceptedLate: (name: string) => `Cluster ${name} is being deleted.`,
  gone: "The Cluster is not there any more.",
  // Why it is off (P2).
  deleting: "It is already being deleted.",
  paused:
    "This Cluster is paused: its deletion would wait, and start by itself when somebody resumes it. Resume it first, in the toolbar of its details.",
  stale: "This Cluster could not be read again: whether it is paused or being deleted now is not known.",
  // What is read before the user can confirm.
  readingParts: "Reading what goes with this Cluster.",
  readingNodes: "Looking whether this is the cluster that you are in.",
  // The management cluster itself (P5).
  selfManaged: (node: string) =>
    `You are in this cluster: the Node ${node} is one of its machines. What deletes a Cluster runs here, and would stop halfway, leaving the rest at your provider. Move the management to another cluster first.`,
  markedNode: (node: string) =>
    `This may be the cluster that you are in: the Node ${node} is marked as a machine of it. If it is, the deletion stops halfway and leaves the rest at your provider.`,
  sameMachine: (node: string, machine: string) =>
    `This may be the cluster that you are in: the Node ${node} has the same machine as ${machine}. If it is, the deletion stops halfway and leaves the rest at your provider.`,
  machinesNotCompared: "Not checked whether this is the cluster that you are in: its Machines could not be read.",
  nodesNotRead: (message: string) =>
    `Not checked whether this is the cluster that you are in: its Nodes could not be read.${message === "" ? "" : ` ${message}`}`,
  // Look at this first.
  look: "Look at this first",
  createsAgain: (manager: string) => `${manager} also wrote this Cluster, and can create it again, new and empty.`,
  notRead: (kinds: string) => `The ${kinds} could not be read: more can go than this list says.`,
  // What goes (P4).
  goes: "What goes",
  machineDeployments: (count: number, machines: string) =>
    `${count} MachineDeployment${count === 1 ? "" : "s"}, ${machines}`,
  machineSets: (count: number, machines: string) => `${count} MachineSet${count === 1 ? "" : "s"}, ${machines}`,
  machinePools: (count: number, machines: string) => `${count} MachinePool${count === 1 ? "" : "s"}, ${machines}`,
  withMachines: (count: number) => `with ${count} Machine${count === 1 ? "" : "s"}`,
  withReplicas: (count: number) => `with ${count} replica${count === 1 ? "" : "s"}`,
  // Those of a MachinePool are not always Machines.
  withPoolMachines: (count: number) => `with ${count} machine${count === 1 ? "" : "s"}`,
  notCounted: "Machines not counted",
  poolNotCounted: "machines not counted",
  workerMachines: (count: number) => (count === 1 ? "1 Machine on its own" : `${count} Machines on their own`),
  controlPlaneMachines: (count: number) => `${count} control plane Machine${count === 1 ? "" : "s"}`,
  infrastructure: (kind: string, name: string) => `${kind} ${name}, the infrastructure of the cluster`,
  madeForIt: "What was made for it alone: health checks, templates, certificates and the Secret of its kubeconfig",
  madeForItElsewhere: "What was made for it alone: health checks, templates and what its control plane keeps",
  // What stays.
  stays: "What stays",
  atProvider:
    "Load balancers and volumes that its workloads asked for can stay at your provider, and cost. Delete them from inside the cluster first.",
  everythingElse: (namespace: string) => `Everything else in the namespace ${namespace}.`,
  // `name` has its namespace before it when that is another one.
  classAndElse: (name: string, namespace: string) =>
    `The ClusterClass ${name}, and everything else in the namespace ${namespace}.`,
  entry: "Its entry in Freelens, if you added one, which opens nothing any more, until you remove it.",
  // What happens then.
  order: "The workers go first, then the control plane, then the infrastructure.",
  // Of a Cluster that names no control plane, and has the Machines of one.
  orderTogether: "The workers and the control plane Machines go together, then the infrastructure.",
  notMoved: "What runs on them is not moved away first: it stops with its machine.",
  nothingHolds: "Nothing holds this Cluster: it goes at once, and what it owns after it.",
  // Finalizers that are not of the project, with none of the project beside them.
  heldByOthers: (names: string, many: boolean) =>
    many
      ? `The finalizers ${names} hold this Cluster until their owners take them away.`
      : `The finalizer ${names} holds this Cluster until its owner takes it away.`,
  // What can hold it (P6).
  holds: "What can hold it",
  classGone: (name: string) =>
    `Its ClusterClass ${name} is not there: the deletion can wait until it is back, and then starts by itself.`,
  partPaused: (names: string, many: boolean) =>
    many
      ? `${names} are paused: the deletion waits there until they are resumed.`
      : `${names} is paused: the deletion waits there until it is resumed.`,
  hook: (name: string, hook: string) => `Machine ${name} has the hook ${hook}: the deletion waits until it is done.`,
  // Several objects can have one controller or more.
  controllerGone: (names: string, many: boolean) =>
    many
      ? `${names} have a controller that is not available: the deletion waits there for it.`
      : `The controller of ${names} is not available: the deletion waits there for it.`,
  more: (count: number) => `and ${count} more`,
  // What is not undone.
  notUndone:
    "A deletion cannot be taken back once it is asked: a pause only holds what is left. The state of the cluster, and what is stored only on its machines, are lost.",
} as const;

// The words of the form that creates a Cluster (SPEC-0024). A colon never follows the word of the check of Safety on the
// names of a class: such a text is joined.
export const CREATION_WORDS = {
  create: "Create Cluster",
  copy: "Copy",
  written: "What is created",
  adds: "The cluster adds",
  noClass:
    "No ClusterClass was found. A Cluster is created here from a class, which your infrastructure provider or your team gives.",
  // The accessible name of the button on the title of a ClusterClass.
  fromClass: (name: string) => `Create Cluster from the ClusterClass ${name}`,
  classNotReady: (message: string) => `This ClusterClass is not ready: ${message}.`,
  classDeleting: "This ClusterClass is being deleted.",
  labels: {
    name: "Name",
    namespace: "Namespace",
    clusterClass: "ClusterClass",
    version: "Kubernetes",
    controlPlane: "Control plane",
    workers: "Workers",
    needed: "Variables that the class requires",
    addOns: "Add-ons and labels",
    network: "Network",
    pods: "Pods",
    services: "Services",
    serviceDomain: "Service domain",
  },
  notReadyMark: "not ready",
  notSet: "Not set",
  // What the form refuses.
  required: "Required.",
  name: "Small letters, digits, - and . alone, 63 at most, with a letter or a digit at both ends.",
  nameTaken: (namespace: string) => `A Cluster with this name exists already in ${namespace}.`,
  wholeVersion: "Write the whole version, such as v1.36.1.",
  wholeNumber: "Write a whole number, 0 or more.",
  oneMachine: "A kubeadm control plane has at least one Machine.",
  workerName: "Each one needs a name of its own.",
  range: "Write a range, such as 192.168.0.0/16.",
  labelKey: "Not a valid key.",
  labelValue: "Not a valid value.",
  labelTwice: "Another label has this key.",
  serviceDomain: "Small letters, digits, - and . alone, 253 at most, a letter or a digit at both ends.",
  classRequires: "The class requires it.",
  tooLarge: "Too large to be written exactly here.",
  notJson: "This is not JSON. A text goes between double quotes.",
  refusedByForm: "Some values are refused by the form.",
  // What stands beside a field.
  newestVersion: "The newest that a Cluster of this class has.",
  suchVersion: "Such as v1.36.1. The images of the class must exist for it.",
  oneReplica: "With 1, the loss of that Machine stops the workload cluster.",
  evenReplicas:
    "An even number is refused after the Cluster is created, unless this class uses an external etcd: the Cluster would stay with no control plane.",
  emptyKubeadm: "Left empty: 1.",
  emptyProvider: "Left empty: its provider decides.",
  autoscaler: "An autoscaler sets it.",
  addWorkers: "Add workers",
  noWorkers: "No workers.",
  inClear: "The Cluster keeps these values in clear, for whoever may read it.",
  moreNotSet: (count: number) => `${count} more ${count === 1 ? "variable" : "variables"}, not set`,
  moreSet: (count: number, set: number) => `${count} more ${count === 1 ? "variable" : "variables"}, ${set} set`,
  fromPatch: (name: string) => `from patch ${name}`,
  suchAs: (example: string) => `Such as ${example}`,
  asJson: "as JSON",
  asFields: "as fields",
  severalLines: "It has more than one line, so it is written as JSON.",
  setObject: (name: string) => `Set ${name}`,
  leftEmpty: (value: string) => `Left empty: ${value}`,
  emptyText: "an empty text",
  notSetValue: "not set",
  setsApply: "Each ClusterResourceSet applies its objects, often the network add-on, to the Clusters with its labels.",
  noSetTakes: "No ClusterResourceSet takes this Cluster. Without a network add-on its Nodes do not become Ready.",
  // Under the box of one that is on, and of one that is clear, when the labels do the contrary; pairs as `cni=calico`.
  setTakesNot: (needed: string, found: string) =>
    `It does not take the Cluster: it needs ${needed}, and the Cluster has ${found}.`,
  setTakesToo: "The labels of the Cluster make this set take it too.",
  networkEmpty: "Left empty: the kubeadm defaults, or those of the provider.",
  // What a restricted identity sees.
  everyNamespace: "every namespace",
  classesNotRead: (namespaces: string) => `The ClusterClasses of ${namespaces} could not be read.`,
  setsNotRead: (namespace: string) =>
    `The ClusterResourceSets of ${namespace} could not be read: write the labels that your add-ons look for.`,
  // The confirmation.
  notReady: (message: string) =>
    `This ClusterClass is not ready: ${message}. A Cluster created now would have variables that nobody checked.`,
  olderStatus: "This ClusterClass changed, and Cluster API has not read the change yet.",
  // `afterDenial` of the plan, after the words of the dialog on the permission.
  copyIt: "You can copy the object.",
  check: {
    checking: "Checking with the cluster. Nothing is written.",
    refused: "The cluster would refuse this. Nothing was written.",
    notChecked: { before: "Not checked with the cluster:", after: "It is checked when you create it." },
  },
  // The part of a row, in "Still to fill in" and in the count of the refusals; `name` is empty while the row has none.
  partOfWorker: (part: string, name: string) => `${part} of ${name === "" ? "a worker" : name}`,
  partOfLabel: (part: string, key: string) => `${part} of ${key === "" ? "a label" : `the label ${key}`}`,
  andLast: (others: string, last: string) => `${others} and ${last}`,
  valuesRefused: (count: number, names: string) =>
    count === 1 ? `1 value is refused, at ${names}.` : `${count} values are refused, at ${names}.`,
  unchecked: "The cluster would create it without checking its variables",
  classChanged: "The ClusterClass changed while you were here: look at its variables again.",
  makes: (controlPlane: string, workers: string) =>
    `Cluster API makes ${controlPlane} and ${workers} through its infrastructure provider, which takes minutes and can cost money.`,
  controlPlaneMachines: (count: number) =>
    `${count === 0 ? "no" : count} control plane ${count === 1 ? "Machine" : "Machines"}`,
  workerMachines: (count: number) => `${count === 0 ? "no" : count} worker ${count === 1 ? "Machine" : "Machines"}`,
  itsControlPlane: "its control plane",
  someWorkers: "workers",
  checked: "The cluster checked the name, the version, the workers and the variables.",
  onlyAfterwards:
    "Whether the control plane and the provider can make them shows only afterwards, in the details of the Cluster.",
  notUndone: "To take it back, delete the Cluster: its Machines go with it.",
  // The notifications of an acceptance. The dialog has those of every other outcome.
  asked: (address: string) => `Asked for the Cluster ${address}. Its details show how far it is.`,
  notChecked: (address: string) =>
    `The Cluster ${address} was created, but its ClusterClass was not ready at that moment: its variables were not checked, and no default was added. Cluster API checks them once the class is ready: see its details.`,
} as const;
