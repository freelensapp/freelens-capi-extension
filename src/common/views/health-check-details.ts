/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a MachineHealthCheck show (SPEC-0013, "The details of a health check", P4, P6, P7), as data, one
// content in the drawer of its page, in the panel in the details of the host and in the tree of its Cluster. Every state,
// count and cause comes from the outputs of the status model (`healthCheckOf`; P5), and none is computed again here; the
// groups of P4 come from `health-check-targets.ts`, the forms of P7 from `health-check-forms.ts`.

import { healthCheckOf } from "../status/index";
import { activityMark, conditionLines, countIn } from "./cluster-cells";
import { conditionViews, subjectKindsOf } from "./cluster-details";
import { inputStateOf } from "./context";
import { notAllowedWords, remediationCell, unhealthyCell, writesNoVerdict } from "./health-check-cells";
import { conditionCheckText, conditionForms, startupTimeoutText, triggerText } from "./health-check-forms";
import { checkGroupsOf, checksWatching } from "./health-check-targets";
import { topologyHealthCheckOf, topologyPartOf } from "./health-check-topology";
import { selectorText } from "./label-selector";
import { referenceWords } from "./machine-cells";
import { unreadMachines } from "./machine-counts";
import { healthCheckStatusSection } from "./node-details";
import { countOf, fieldsOf, labelOf, listOf, nameOf, namespaceOf } from "./objects";
import { clusterPlaceOf } from "./reference-sections";
import { objectReferenceOf } from "./references";
import { TOPOLOGY_OWNED } from "./replica-cells";
import { topologyRow } from "./replica-sections";
import { addressOf } from "./tree-address";
import { HEALTH_CHECK_DETAIL_WORDS, HEALTH_CHECK_WORDS, REPLICA_WORDS } from "./words";

import type {
  MachineHealthCheckObject,
  MachineObject,
  NextUnhealthy,
  RemediationHold,
  UnhealthyTarget,
  WeightedCondition,
} from "../status/index";
import type { FlatLine, Mark } from "./cluster-cells";
import type { ConditionView, SubjectTarget } from "./cluster-details";
import type { ContextIndex, HealthCheckRow } from "./context";
import type { DurationText } from "./health-check-forms";
import type { SkippedMachine } from "./health-check-targets";
import type { MachineCounts } from "./machine-counts";
import type { MachineHealthCheckOfNode, NodeStatusSection } from "./node-details";
import type { ClusterPlace } from "./reference-sections";
import type { ContractReference } from "./references";
import type { TopologyRow } from "./replica-sections";

const CORE = "cluster.x-k8s.io";

// The next unhealthy targets and the unhealthy ones that a section shows at most (P6, 4 and 5).
const NEXT_SHOWN = 5;
const UNHEALTHY_SHOWN = 20;

// The most of a condition of a Machine that the details of a check read by themselves: whether it is there (P7).
const EXTERNALLY_REMEDIATED = "ExternallyRemediated";

// The Machines of the namespace still load, or were not read, with why, the answers and the permission.
export type MachinesUnread = Extract<MachineCounts, { readonly state: "pending" | "not-read" }>;

// A text with the lines of its tooltip.
export interface CheckText {
  readonly text: string;
  readonly tooltip: readonly string[];
}

// Place (P6, 3)
export interface HealthCheckPlace {
  readonly cluster: ClusterPlace;
  readonly topology: TopologyRow;
  // Where the values are changed, "Not read." with why while the Cluster is not read, "pending" while it loads;
  // undefined for a check that no topology owns.
  readonly setBy: CheckText | "pending" | undefined;
}

// A target that can be the next unhealthy one: its Machine, and what follows its name.
export interface NextLine {
  readonly machine: string;
  readonly text: string;
}

// A target whose Machine the view did not find, text with why.
export interface MissingTarget {
  readonly name: string;
  readonly why: string;
}

// What the section Targets takes of the Machines.
export interface TargetMachines {
  readonly state: "read";
  // Each N/A, with "not written yet", while the status holds nothing that says it.
  readonly unhealthy: CheckText;
  readonly waiting: CheckText;
  // Undefined with none to show.
  readonly next: readonly NextLine[] | undefined;
  // Why what can be next is not known, "Not read." or "Not found." of the Cluster, "pending" while it loads; undefined
  // when it is known, or when no target is left that can be next.
  readonly nextUnread: CheckText | "pending" | undefined;
  readonly skipped: readonly SkippedMachine[];
  readonly notYetIn: readonly string[];
}

// Targets (P6, 4)
export interface HealthCheckTargets {
  // `status.expectedMachines`; `opens` is false at 0 and while it is not written, where the row is no door.
  readonly watched: CheckText & { readonly opens: boolean };
  // The names of `status.targets`, for the links to the nodes of the tree, by name.
  readonly names: readonly string[];
  // Those of them with no Machine, "Not found." or "Not read.".
  readonly missing: readonly MissingTarget[];
  readonly healthy: CheckText;
  readonly machines: TargetMachines | MachinesUnread;
  // What the row Next does not know: the Node conditions, and the expressions of v1.15.
  readonly nextNotes: readonly string[];
  readonly selector: string;
}

// The remediation of an unhealthy target in the words of P5. For one that is marked: the mark of its activity, its start,
// its reason and the lines of its message; and the request that the check made, the kind and the name, with the group in
// the tooltip (P7).
export interface RemediationOfTarget {
  readonly text: string;
  readonly mark: Mark | undefined;
  readonly since: NodeStatusSection["activities"][number]["since"];
  readonly reason: string | undefined;
  readonly lines: readonly FlatLine[];
  readonly request: CheckText | undefined;
}

// Unhealthy targets (P6, 5)
export interface UnhealthyLine {
  readonly machine: string;
  readonly reason: string;
  readonly lines: readonly FlatLine[];
  readonly remediation: RemediationOfTarget;
  readonly alsoWatchedBy: readonly string[];
}

export type UnhealthyTargets =
  | MachinesUnread
  // 20 lines at most, and how many more there are, 0 for none; `none` is what the section says with no line.
  | {
      readonly state: "read";
      readonly lines: readonly UnhealthyLine[];
      readonly more: number;
      readonly none: string;
    };

// Remediation (P6, 6)
export interface HealthCheckRemediation {
  // The mark of SPEC-0003, P11, or N/A with why, and the lines of its message, which nest.
  readonly mark: Mark | undefined;
  readonly why: readonly string[];
  readonly lines: readonly FlatLine[];
  readonly trigger: string;
  readonly now: string | undefined;
  readonly allowedNow: string | undefined;
  readonly by: CheckText;
  // The causes of P5 in their order, and the line on the targets already marked.
  readonly held: readonly string[];
  readonly alreadyMarked: string | undefined;
}

// Checks (P6, 7)
export interface HealthCheckLooksFor {
  readonly startup: string;
  readonly machineConditions: readonly string[];
  readonly nodeConditions: readonly string[];
  readonly expressions: string | undefined;
}

export interface MachineHealthCheckDetails {
  readonly check: MachineHealthCheckObject;
  readonly status: NodeStatusSection;
  readonly place: HealthCheckPlace;
  readonly targets: HealthCheckTargets;
  // Undefined while the status names no target and counts none, which is not "No target is unhealthy": left out.
  readonly unhealthy: UnhealthyTargets | undefined;
  readonly remediation: HealthCheckRemediation;
  readonly checks: HealthCheckLooksFor;
  readonly conditions: readonly ConditionView[] | undefined;
}

export interface HealthCheckDetailsInput {
  // The index of the context of the view: of the page, of the read of one check, or of the tree.
  readonly index: ContextIndex;
  readonly row: HealthCheckRow;
  readonly now: number;
  readonly duration: DurationText;
}

const NOT_WRITTEN: CheckText = { text: "N/A", tooltip: [REPLICA_WORDS.notWritten] };

const countText = (count: number | undefined): CheckText =>
  count === undefined ? NOT_WRITTEN : { text: String(count), tooltip: [] };

function expectedOf(check: MachineHealthCheckObject): number | undefined {
  return countOf(fieldsOf(check.status)?.expectedMachines);
}

// The lines of the message of a condition, without the first of `conditionLines`, which says its status and its reason.
function messageOf(condition: WeightedCondition | undefined): readonly FlatLine[] {
  return condition === undefined ? [] : conditionLines(condition).slice(1);
}

// Why no Machine of the namespace is given: undefined once they are read, or for a cluster that serves none. By the same
// two states the row of a check is given its Machines (`context.ts`), so its outputs then know its unhealthy targets.
function unreadOf({ index }: HealthCheckDetailsInput, namespace: string): MachinesUnread | undefined {
  const state = inputStateOf(index.objects.reads, index.objects.machines.key, namespace);

  return state === "given" || state === "not-served" ? undefined : unreadMachines(index, namespace, state);
}

// Whether the check judges no target whatever its Cluster says: by its trigger, or by a pause of its own. A pause that is
// of the Cluster may have ended, and only the Cluster says so.
function judgesNone(held: readonly RemediationHold[]): boolean {
  return held.some((hold) => hold.cause === "trigger-not-valid" || (hold.cause === "paused" && hold.by === "check"));
}

function machinesIn(index: ContextIndex, namespace: string): readonly MachineObject[] {
  return inputStateOf(index.objects.reads, index.objects.machines.key, namespace) === "given"
    ? index.objects.machines.items.filter((machine) => namespaceOf(machine) === namespace)
    : [];
}

// Why a row that rests on the Cluster does not know what it would say, with the reason in the tooltip; "pending" while the
// Clusters load.
function clusterUnread(
  cluster: Exclude<HealthCheckRow["cluster"], object>,
  place: ClusterPlace,
): CheckText | "pending" {
  const words = HEALTH_CHECK_DETAIL_WORDS;

  if (cluster === "pending") return cluster;
  return {
    text: cluster === "not-found" ? words.notFound : words.notRead,
    tooltip: [referenceWords("Cluster", "Clusters", cluster, place.name, place.namespace)],
  };
}

// Place (P6, 3; F9)

function placeSection({ index, row: { check, cluster } }: HealthCheckDetailsInput): HealthCheckPlace {
  const words = HEALTH_CHECK_DETAIL_WORDS;
  const place = clusterPlaceOf(index, check, cluster);
  const owned = labelOf(check, TOPOLOGY_OWNED) !== undefined;
  const part = owned ? topologyPartOf(fieldsOf(fieldsOf(check.spec)?.selector)?.matchLabels) : undefined;

  // A check with the label of a topology whose selector names no part, which no topology writes, has no words but those of
  // every kind, and nothing that sets it.
  if (part === undefined) return { cluster: place, topology: topologyRow(owned), setBy: undefined };

  const name = nameOf(check) ?? "N/A";
  const setBy = (): HealthCheckPlace["setBy"] => {
    if (typeof cluster === "string") return clusterUnread(cluster, place);

    const set = topologyHealthCheckOf(cluster.object, part);

    if (set?.setInCluster === true) return { text: words.setByCluster(set.path), tooltip: [] };
    return set?.clusterClass === undefined ? undefined : { text: words.setByClass(set.clusterClass), tooltip: [] };
  };

  return {
    cluster: place,
    topology: {
      text: part.of === "control-plane" ? words.topologyOfControlPlane(name) : words.topologyOfMachineDeployment(name),
      tooltip: undefined,
    },
    setBy: setBy(),
  };
}

// Targets (P4; P6, 4)

function watchedOf(check: MachineHealthCheckObject): HealthCheckTargets["watched"] {
  const expected = expectedOf(check);

  if (expected === undefined) return { ...NOT_WRITTEN, opens: false };
  if (expected === 0) {
    return { text: HEALTH_CHECK_WORDS.noTargets, tooltip: [HEALTH_CHECK_WORDS.noTargetsNote], opens: false };
  }
  return { text: countIn(expected, "Machines"), tooltip: [], opens: true };
}

function nextLine({ machine, at, cause }: NextUnhealthy, { now, duration }: HealthCheckDetailsInput): NextLine {
  const words = HEALTH_CHECK_DETAIL_WORDS;
  // The type of a condition that the check names is of a user, and has one form in every row (P7).
  const forms = cause.form === "condition" ? conditionForms(cause) : undefined;
  const why = forms === undefined ? words.noNode : `${forms.type} ${forms.status}`;

  return {
    machine: machine.name ?? "N/A",
    text: at <= now ? words.due(why) : words.notBefore(duration(at - now), why),
  };
}

function targetsSection(input: HealthCheckDetailsInput, namespace: string): HealthCheckTargets {
  const words = HEALTH_CHECK_DETAIL_WORDS;
  const { index, row } = input;
  const { check, outputs, cluster } = row;
  const { checks, counts, next } = outputs;
  const unread = unreadOf(input, namespace);
  const { targets, skipped, notYetIn } = checkGroupsOf(check, machinesIn(index, namespace));
  const unhealthy = unhealthyCell(row);
  const waiting = countText(counts.waiting);

  return {
    watched: watchedOf(check),
    names: targets.map(({ name }) => name),
    missing:
      unread?.state === "pending"
        ? []
        : targets.flatMap(({ name, machine }) =>
            machine === undefined ? [{ name, why: unread === undefined ? words.notFound : words.notRead }] : [],
          ),
    healthy: countText(counts.healthy),
    machines: unread ?? {
      state: "read",
      unhealthy: { text: unhealthy.text, tooltip: unhealthy.tooltip },
      waiting: counts.waiting === undefined ? waiting : { ...waiting, tooltip: [words.waitingNote] },
      next:
        next === undefined || next.length === 0
          ? undefined
          : next.slice(0, NEXT_SHOWN).map((entry) => nextLine(entry, input)),
      // Without the Cluster the model gives no answer, which is not that nothing is next. A target that is unhealthy
      // already cannot be next, and none can while the check judges none, whatever its Cluster says.
      nextUnread:
        next === undefined &&
        typeof cluster === "string" &&
        !judgesNone(outputs.held) &&
        targets.length > (outputs.unhealthy ?? []).length
          ? clusterUnread(cluster, clusterPlaceOf(index, check, cluster))
          : undefined,
      skipped,
      notYetIn,
    },
    nextNotes: [
      ...(checks.nodeConditions.length > 0 ? [words.nodeConditionsNotShown] : []),
      ...(checks.expressions > 0 ? [words.expressionsNotShown(checks.expressions)] : []),
    ],
    selector: selectorText(fieldsOf(check.spec)?.selector) ?? words.notShown("a valid selector"),
  };
}

// Unhealthy targets (P5; P6, 5)

// The template of an external remediation; undefined for a check whose owners remediate.
export function templateOf(check: MachineHealthCheckObject): ContractReference | undefined {
  return objectReferenceOf(fieldsOf(fieldsOf(check.spec)?.remediation)?.templateRef);
}

// The request that the check made for a target, whose `ExternallyRemediated` is there, true or not: of the kind of the
// template without `Template`, and of the name of the Machine
// (core/reconcilers/machinehealthcheck/machinehealthcheck_controller.go:517, 797-803).
function requestOf(
  template: ContractReference | undefined,
  machine: MachineObject | undefined,
  name: string,
): CheckText | undefined {
  const conditions = listOf(fieldsOf(machine?.status)?.conditions);

  if (template === undefined) return undefined;
  if (!conditions.some((condition) => fieldsOf(condition)?.type === EXTERNALLY_REMEDIATED)) return undefined;
  return { text: `${template.kind.replace(/Template$/, "")} ${name}`, tooltip: [template.apiGroup] };
}

function remediationOfTarget(
  remediation: UnhealthyTarget["remediation"],
  request: CheckText | undefined,
): RemediationOfTarget {
  const words = HEALTH_CHECK_DETAIL_WORDS;

  if (remediation.state !== "marked") {
    const text = { "no-owner": words.noOwner, deleting: words.deleting, "not-marked": words.notMarked };

    return {
      text: text[remediation.state],
      mark: undefined,
      since: undefined,
      reason: undefined,
      lines: [],
      request,
    };
  }

  const { activity, by } = remediation;
  const mark = activityMark(activity);

  return {
    text: by === "owner" ? words.byItsOwner : words.external,
    mark,
    since: mark.since,
    reason: activity.condition?.reason,
    lines: messageOf(activity.condition),
    request,
  };
}

function unhealthySection(input: HealthCheckDetailsInput, namespace: string): UnhealthyTargets | undefined {
  const { index, row } = input;
  const { check, outputs } = row;
  const unread = unreadOf(input, namespace);

  if (unread !== undefined) return unread;
  if (!Array.isArray(fieldsOf(check.status)?.targets) && expectedOf(check) === undefined) return undefined;

  const template = templateOf(check);
  const machines = new Map(machinesIn(index, namespace).map((machine) => [nameOf(machine) ?? "", machine]));
  const checks = index.checksByNamespace.get(namespace) ?? [];
  const unhealthy = outputs.unhealthy ?? [];

  return {
    state: "read",
    lines: unhealthy.slice(0, UNHEALTHY_SHOWN).map(({ machine, verdict, remediation }) => {
      const name = machine.name ?? "N/A";

      return {
        machine: name,
        reason: verdict.reason ?? "N/A",
        lines: messageOf(verdict),
        remediation: remediationOfTarget(remediation, requestOf(template, machines.get(name), name)),
        alsoWatchedBy: checksWatching({ namespace, name }, checks)
          .map((each) => nameOf(each) ?? "")
          .filter((each) => each !== nameOf(check)),
      };
    }),
    more: Math.max(0, unhealthy.length - UNHEALTHY_SHOWN),
    none: writesNoVerdict(row) ? HEALTH_CHECK_DETAIL_WORDS.noVerdict : HEALTH_CHECK_DETAIL_WORDS.noneUnhealthy,
  };
}

// Remediation (P5; P6, 6)

function heldWords(hold: RemediationHold): string {
  const words = HEALTH_CHECK_DETAIL_WORDS;

  switch (hold.cause) {
    case "paused":
      return hold.by === "cluster" ? words.clusterPaused : words.checkPaused;
    case "workload-cluster-unreachable":
      return words.unreachable;
    case "trigger-not-valid":
      return hold.because === "range-reversed" ? HEALTH_CHECK_WORDS.rangeReversed : HEALTH_CHECK_WORDS.limitNotValid;
    case "not-allowed":
      return notAllowedWords(hold);
    case "infrastructure-not-ready":
      return words.infrastructureNotReady;
    case "control-plane-not-initialized":
      return words.controlPlaneNotInitialized;
    case "not-asked":
      return words.notAsked(hold.targets);
    case "cluster-not-read":
      return words.clusterNotRead;
  }
}

// What holds the remediation of a check back now, each cause in its words, in the order of the table of P5: the row Held
// back, and the confirmation of a forced remediation (SPEC-0021, "What the confirmations say").
export function heldBackOf({ outputs, cluster }: HealthCheckRow): readonly string[] {
  return holdsOf(outputs.held, cluster).map(heldWords);
}

// While the Clusters still load, none is said not to be read: the marks show the spinner.
function holdsOf(held: readonly RemediationHold[], cluster: HealthCheckRow["cluster"]): readonly RemediationHold[] {
  return held.filter((hold) => hold.cause !== "cluster-not-read" || cluster !== "pending");
}

function remediationSection(row: HealthCheckRow): HealthCheckRemediation {
  const words = HEALTH_CHECK_DETAIL_WORDS;
  const { check, status, outputs, cluster } = row;
  const cell = remediationCell(row);
  const expected = expectedOf(check);
  const { healthy } = outputs.counts;
  const template = templateOf(check);
  const held = holdsOf(outputs.held, cluster);
  const marked = (outputs.unhealthy ?? []).filter(({ remediation }) => remediation.state === "marked").length;
  // A pause of the Cluster stops the owners too, and one that was not read may be paused (F8). So does a workload cluster
  // that cannot be reached: a KubeadmControlPlane ends its pass before it remediates
  // (controlplane/kubeadm/reconcilers/kubeadmcontrolplane/kubeadmcontrolplane_controller.go:508, 539, 1126, at v1.15.1),
  // and the Machine that a MachineSet deletes waits for the drain of its Node
  // (core/reconcilers/machine/machine_controller.go:895-898).
  const ownersAct =
    typeof cluster === "object" &&
    !held.some(
      (hold) => hold.cause === "workload-cluster-unreachable" || (hold.cause === "paused" && hold.by === "cluster"),
    );

  return {
    mark: cell.mark,
    why: cell.mark === undefined ? cell.tooltip : [],
    lines: cell.mark === undefined ? [] : messageOf(status.remediation?.condition),
    trigger: triggerText(outputs.trigger, expected),
    // The count that the limit reads, the targets that are not healthy (F5).
    now:
      expected === undefined || healthy === undefined
        ? undefined
        : words.now(Math.max(0, expected - healthy), expected),
    // The cell of the list has the number while the mark is Allowed and the bound is under the targets.
    allowedNow:
      cell.more !== undefined && countOf(fieldsOf(check.status)?.remediationsAllowed) === 0
        ? words.noneAllowed
        : cell.more,
    by:
      template === undefined
        ? { text: words.byOwners, tooltip: [] }
        : { text: words.byExternal(template.kind, template.name), tooltip: [template.apiGroup] },
    held: heldBackOf(row),
    alreadyMarked: held.length > 0 && marked > 0 && ownersAct ? words.alreadyMarked(marked) : undefined,
  };
}

// Checks (P6, 7; P7)

function checksSection({ row, duration }: HealthCheckDetailsInput): HealthCheckLooksFor {
  const { startupSeconds, machineConditions, nodeConditions, expressions } = row.outputs.checks;

  return {
    startup: startupTimeoutText(startupSeconds, duration),
    machineConditions: machineConditions.map((check) => conditionCheckText(check, duration)),
    nodeConditions: nodeConditions.map((check) => conditionCheckText(check, duration)),
    expressions: expressions === 0 ? undefined : String(expressions),
  };
}

// The details of a check, from its row.
export function machineHealthCheckDetailsOf(input: HealthCheckDetailsInput): MachineHealthCheckDetails {
  const { row } = input;
  const namespace = namespaceOf(row.check) ?? "";

  return {
    check: row.check,
    status: healthCheckStatusSection(row),
    place: placeSection(input),
    targets: targetsSection(input, namespace),
    unhealthy: unhealthySection(input, namespace),
    remediation: remediationSection(row),
    checks: checksSection(input),
    conditions: conditionViews(row.conditions),
  };
}

// The row of a check of the tree, with its outputs of P5 computed for the time of the render, since the tree waits for the
// times of the status alone.
export function healthCheckRowOfNode({ row, context }: MachineHealthCheckOfNode, now: number): HealthCheckRow {
  const outputs = healthCheckOf(row.check, { ...context, now });

  // The model gives them to every MachineHealthCheck, and the node is of one.
  if (outputs === undefined) throw new Error("The status model does not know this object as a MachineHealthCheck.");
  return { ...row, outputs };
}

// What a name in a message of a check opens on its page and in its panel (SPEC-0004, P18): a Machine that the view read in
// the namespace, its details; every other name is text.
export function healthCheckSubjectTarget(
  index: ContextIndex,
  namespace: string,
  kind: string,
  name: string,
): SubjectTarget {
  const read =
    subjectKindsOf("Machine").includes(kind) &&
    machinesIn(index, namespace).some((machine) => nameOf(machine) === name);

  return read ? { form: "machine", namespace, name, node: addressOf(CORE, "Machine", name) } : { form: "text" };
}
