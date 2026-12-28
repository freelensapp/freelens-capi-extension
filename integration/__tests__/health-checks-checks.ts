/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pure checks of the session of the health checks and of the drain rules (SPEC-0013), each a list of problems, empty
// when what was read holds, and what the model, the cells and the filters of the extension give the objects that a
// session read back from the cluster. As `modelRows` of `machines-checks.ts`, the second prove that the page shows what
// the cells give the objects of the cluster, never that the cells are right, which their unit cases and the rows written
// by hand prove. Its unit test sees each fail.

import { listedOf } from "../../src/common/views/cluster-filter";
import { drainRuleRowOf, healthCheckRowOf, indexContext, StatusMemo } from "../../src/common/views/context";
import { parseDetailsAddress } from "../../src/common/views/details-address";
import { drainRuleCells } from "../../src/common/views/drain-rule-cells";
import { listedDrainRulesOf, machinesOfDrainRule } from "../../src/common/views/drain-rule-machines";
import { rowCells } from "../../src/common/views/health-check-cells";
import { machineHealthCheckDetailsOf } from "../../src/common/views/health-check-details";
import { isTargetOf } from "../../src/common/views/health-check-targets";
import { READ_NO_DEPLOYMENT } from "../../test/provider-sources";
import { activityProblems, comparableText, readsOf } from "./machines-checks";
import { secretRequests } from "./request-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { MachineHealthCheckObject } from "../../src/common/status/index";
import type { ExpectedCheckDetails, ExpectedDrainRule, ExpectedHealthCheck } from "./health-check-expectations";
import type { ReadDrainRuleRow, ReadHealthCheckRow } from "./health-checks-page";
import type { RecordedRequest } from "./request-checks";

/** The kinds that the two pages read for their rows, by kind and by the resource that kubectl lists. */
export const HEALTH_CHECK_ROW_KINDS: Readonly<Record<string, string>> = {
  Cluster: "clusters.v1beta2.cluster.x-k8s.io",
  Machine: "machines.v1beta2.cluster.x-k8s.io",
  MachineHealthCheck: "machinehealthchecks.v1beta2.cluster.x-k8s.io",
  MachineDrainRule: "machinedrainrules.v1beta2.cluster.x-k8s.io",
};

// What begins the three texts of the check `not-shown` that no view may show (P7, P14).
const NEVER_SHOWN = "never-shown";

/** The parts of a view, each by its name and its text, that show a value which no view may show (P7). */
export function neverShownProblems(what: string, texts: Readonly<Record<string, string>>): string[] {
  return Object.entries(texts)
    .filter(([, text]) => text.includes(NEVER_SHOWN))
    .map(([part, text]) => `${what}: ${part} shows a value that no view may show: ${JSON.stringify(text)}`);
}

// What differs between texts of a row and those that its expectation gives them, each by the title of its column.
function cellProblems(address: string, cells: readonly (readonly [title: string, read: unknown, expected: unknown])[]) {
  return cells
    .filter(([, read, expected]) => read !== expected)
    .map(
      ([title, read, expected]) =>
        `${address}: ${title} reads ${JSON.stringify(read)}, expected ${JSON.stringify(expected)}`,
    );
}

/** What differs between a row of the list of the health checks and its expectation. */
export function healthCheckRowProblems(read: ReadHealthCheckRow, expected: ExpectedHealthCheck): string[] {
  const address = `${expected.namespace}/${expected.name}`;

  return [
    ...cellProblems(address, [
      ["the address", `${read.namespace}/${read.name}`, address],
      ["the Cluster", read.cluster, expected.cluster],
      ["Targets", read.targets, expected.targets],
      ["Unhealthy", read.unhealthy, expected.unhealthy],
      ["Remediation", read.remediation, expected.remediation],
      ["the Condition", read.health, expected.condition],
      ["the mark stale", read.stale, expected.stale ?? false],
    ]),
    ...activityProblems(address, read.activities, expected.activities),
    ...neverShownProblems(address, { "the row": Object.values(read).join(" ") }),
  ];
}

/** What differs between a row of the list of the drain rules and its expectation. */
export function drainRuleRowProblems(read: ReadDrainRuleRow, expected: ExpectedDrainRule): string[] {
  const address = `${expected.namespace}/${expected.name}`;

  return cellProblems(address, [
    ["the address", `${read.namespace}/${read.name}`, address],
    ["Behavior", read.behavior, expected.behavior],
    ["the mark Deleting", read.deleting, false],
    ["Order", read.order, expected.order],
    ["Machines", read.machines, expected.machines],
    // Every rule of the fixtures has selectors that are valid, so that each cell is a door (P9, P12).
    ["what Machines opens", read.opens, `drain-rule:${address}`],
    ["Pods", read.pods, expected.pods],
  ]);
}

/**
 * What is wrong with something read once, against what the model gives it at each of the times around the read: the
 * problems of the first when it agrees with none, and none when it agrees with one, since a threshold may move a word
 * between them.
 */
export function atEveryTime(problems: readonly (readonly string[])[]): readonly string[] {
  return problems.some((each) => each.length === 0) ? [] : (problems[0] ?? ["no time to hold it to"]);
}

const NONE = { key: undefined, items: [] };

// The context that the two pages give their rows on objects read back: every kind of `HEALTH_CHECK_ROW_KINDS` read in
// their namespaces and followed (P13), and no Deployment of a provider not available.
function contextOf(objects: readonly KubeObject[], now: number) {
  const items = (kind: string) => objects.filter((object) => object.kind === kind) as never[];

  return indexContext({
    reads: readsOf(Object.keys(HEALTH_CHECK_ROW_KINDS), objects, now),
    clusters: { key: "Cluster", items: items("Cluster") },
    machines: { key: "Machine", items: items("Machine") },
    healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
    drainRules: { key: "MachineDrainRule", items: items("MachineDrainRule") },
    machineSets: NONE,
    machineDeployments: NONE,
    machinePools: NONE,
    clusterClasses: NONE,
    providers: READ_NO_DEPLOYMENT,
    controlPlanes: new Map(),
  });
}

/** The rows that the model and the cells give the MachineHealthChecks of objects at a time. */
export function modelHealthCheckRows(objects: readonly KubeObject[], now: number): ExpectedHealthCheck[] {
  const index = contextOf(objects, now);
  const memo = new StatusMemo();

  return index.objects.healthChecks.items.map((check) => {
    const { name = "", namespace = "" } = check.metadata;
    const cells = rowCells(healthCheckRowOf(index, check, now, memo));
    const blocked = cells.activity.marks.filter(({ state }) => state === "Blocked");

    if (cells.pending) throw new Error(`The context holds back an input of the MachineHealthCheck ${name}`);
    if (blocked.length > 0) throw new Error(`The MachineHealthCheck ${name} is Blocked, which no expectation says`);
    return {
      namespace,
      name,
      cluster: cells.cluster.text,
      targets: cells.targets.text,
      unhealthy: cells.unhealthy.text,
      remediation: [cells.remediation.mark?.word ?? "N/A", ...(cells.remediation.more ?? "").split("\n")]
        .filter((part) => part !== "")
        .join(" "),
      activities: cells.activity.marks.map(({ word }) => word),
      condition: cells.condition.mark?.word ?? "N/A",
      // The mark stale stands beside the health: a cell with none reads N/A alone.
      ...(cells.condition.mark === undefined || cells.condition.stale.length === 0 ? {} : { stale: true }),
    };
  });
}

/** The rows that the cells give the MachineDrainRules of objects. */
export function modelDrainRuleRows(objects: readonly KubeObject[], now: number): ExpectedDrainRule[] {
  const index = contextOf(objects, now);
  const memo = new StatusMemo();

  return (index.objects.drainRules?.items ?? []).map((rule) => {
    const { name = "", namespace = "" } = rule.metadata;
    const cells = drainRuleCells(drainRuleRowOf(index, rule, now, memo), machinesOfDrainRule(index, rule));

    return {
      namespace,
      name,
      behavior: cells.behavior.text,
      order: cells.order.text,
      machines: cells.machines.text,
      pods: cells.pods.text,
    };
  });
}

// The object of a kind of an address, `<namespace>/<name>`, among objects.
function objectAt(objects: readonly KubeObject[], kind: string, address: string): KubeObject {
  const found = objects.find(
    (object) => object.kind === kind && `${object.metadata.namespace}/${object.metadata.name}` === address,
  );

  if (found === undefined) throw new Error(`The objects hold no ${kind} ${address}`);
  return found;
}

/** The names of the Machines that the page of the Machines lists under the filter by a check or by a rule (P8), sorted. */
export function modelFilteredMachines(
  objects: readonly KubeObject[],
  kind: "MachineHealthCheck" | "MachineDrainRule",
  address: string,
): string[] {
  const object = objectAt(objects, kind, address);
  const index = contextOf(objects, 0);
  const applied = kind === "MachineDrainRule" ? machinesOfDrainRule(index, object) : undefined;

  if (applied !== undefined && applied.state !== "read") throw new Error(`The Machines of ${address} were not read`);

  const machines = applied?.machines ?? index.objects.machines.items.filter((machine) => isTargetOf(object, machine));

  return machines.map((machine) => machine.metadata.name ?? "").sort();
}

/** The addresses of the checks, or of the rules, that a page lists under the chip of a Cluster (P3), sorted. */
export function modelUnderCluster(
  objects: readonly KubeObject[],
  kind: "MachineHealthCheck" | "MachineDrainRule",
  cluster: string,
): string[] {
  const filter = parseDetailsAddress(cluster);
  const index = contextOf(objects, 0);
  const listed =
    kind === "MachineHealthCheck"
      ? listedOf(index.objects.healthChecks.items, filter)
      : listedDrainRulesOf(index.objects.drainRules?.items ?? [], filter, index).items;

  return listed.map(({ metadata: { namespace, name } }) => `${namespace}/${name}`).sort();
}

/**
 * What differs between the sections of the details, as read in their order, and their expectation: the sections and their
 * order, each word that a section must say, and a value that no view may show.
 */
export function checkDetailsProblems(
  sections: readonly string[],
  read: Readonly<Record<string, string>>,
  expected: ExpectedCheckDetails,
): string[] {
  const { address } = expected;

  return [
    ...(sections.join(", ") === expected.sections.join(", ")
      ? []
      : [`${address}: the sections are ${sections.join(", ")}, expected ${expected.sections.join(", ")}`]),
    ...Object.entries(expected.words).flatMap(([section, words]) =>
      words
        .filter((word) => !(read[section] ?? "").includes(word))
        .map(
          (word) =>
            `${address}: ${section} does not say ${JSON.stringify(word)}, but ${JSON.stringify(read[section] ?? "nothing")}`,
        ),
    ),
    ...neverShownProblems(address, read),
  ];
}

/**
 * The lines of the row Next that the model gives a check of objects at a time (P5, P6), each with its durations as
 * `comparableText` writes them, since the two are read apart.
 */
export function modelNextLines(objects: readonly KubeObject[], address: string, now: number): string[] {
  const check = objectAt(objects, "MachineHealthCheck", address) as unknown as MachineHealthCheckObject;
  const index = contextOf(objects, now);
  const row = healthCheckRowOf(index, check, now, new StatusMemo());
  const { machines } = machineHealthCheckDetailsOf({ index, row, now, duration: () => "1m" }).targets;

  if (machines.state !== "read") throw new Error(`The Machines of ${address} were not read`);
  return (machines.next ?? []).map(({ machine, text }) => comparableText(`${machine}, ${text}`));
}

/** What differs between the lines of the row Next that a view shows and those of the model at one of several times. */
export function nextLinesProblems(
  address: string,
  read: readonly string[],
  atTimes: readonly (readonly string[])[],
): readonly string[] {
  const shown = read.map(comparableText).join("; ");

  return atEveryTime(
    atTimes.map((lines) =>
      shown === lines.join("; ")
        ? []
        : [`${address}: Next shows ${JSON.stringify(shown)}, expected ${JSON.stringify(lines.join("; "))}`],
    ),
  );
}

// A Node or a Pod of the cluster of the frame, through the core API.
const NODES_AND_PODS = /\/api\/v1\/(?:namespaces\/[^/]+\/)?(?:nodes|pods)(?:\/|$)/;

// A remediation template or the request that a health check makes from one, of any group, by its plural: the kind of a
// request is that of its template without `Template` (F8). Their definitions too, by their names.
const REMEDIATIONS =
  /\/apis\/[^/]+\/[^/]+\/(?:namespaces\/[^/]+\/)?[a-z0-9]*remediation(?:template)?s(?:\/|$)|\/customresourcedefinitions\/[a-z0-9]*remediation(?:template)?s\./;

/**
 * The requests that no view of SPEC-0013 may send (P13): for a Secret, a Node, a Pod, a remediation template or a request
 * of a remediation. Those for the KubeadmConfigs, which the tree of a Cluster lists, are of `kubeadmConfigRequests`.
 */
export function healthCheckRequestsNotAllowed<T extends RecordedRequest>(requests: readonly T[]): T[] {
  const secrets = new Set(secretRequests(requests));

  return requests.filter((request) => {
    const path = URL.canParse(request.url) ? new URL(request.url).pathname : request.url;

    return secrets.has(request) || NODES_AND_PODS.test(path) || REMEDIATIONS.test(path);
  });
}
