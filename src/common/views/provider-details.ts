/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a provider show (SPEC-0016, "The details"), as pure functions of the row that the list shows: the
// Contract of the Summary (1), the sections Controller (2), Install and upgrade (3; P7, P9), Inventory (4), Kinds (5; P8)
// and Clusters (6), each with why it has no row, and the states of the drawer.

import { parseTime } from "../parsers/time";
import { healthCell } from "./cluster-cells";
import { conditionViews, parsedTimeOf } from "./cluster-details";
import { kindPageOf } from "./kind-pages";
import { servedClustersOf } from "./provider-cells";
import { contractsReported, contractWords, controllerWhy, kindsWords, objectLine } from "./provider-rows";
import { PROVIDER_DETAILS_WORDS, PROVIDER_WORDS, PROVIDERS_PAGE_WORDS } from "./words";

import type { Time } from "./cluster-cells";
import type { ConditionView } from "./cluster-details";
import type { KindPage } from "./kind-pages";
import type { OperatorSetting } from "./operator-settings";
import type { ServedReads } from "./provider-cells";
import type { ProviderInventoryEntry, ProviderOperatorObject, ProviderRow, ProvidersNotice } from "./provider-rows";

// The Contract of the Summary (P7, fact 4): the contracts that the definitions declare, newest first, then the one that
// the operator reports where it is not among them, or alone; N/A with why.
export function contractCell(row: ProviderRow): { readonly text: string; readonly tooltip: readonly string[] } {
  const parts = [...row.contracts, ...contractsReported(row).map(PROVIDERS_PAGE_WORDS.contractReported)];
  const notListed =
    row.kinds.state === "na" && row.kinds.why === "not-listed"
      ? [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission]
      : undefined;

  return parts.length > 0
    ? { text: parts.join(", "), tooltip: notListed ?? [] }
    : { text: "N/A", tooltip: notListed ?? contractWords(row).tooltip };
}

// The section Controller (2): a row for each Deployment, or why there is none; and the line that says that the
// Deployments and the operator disagree.
export interface DeploymentRow {
  readonly name: string;
  readonly namespace: string;
  // `Available` with its reason, as `True, MinimumReplicasAvailable`, or "not written".
  readonly available: string;
  readonly since: Time | undefined;
  readonly replicas: string;
}

export interface ControllerSection {
  readonly deployments: readonly DeploymentRow[];
  readonly none: readonly string[];
  readonly disagree: string | undefined;
}

// Why the section has no row. The words of the column say which read was held back, unless an object of the operator
// gives the controller, or fails to: the section then says by itself that the Deployments were not read whole (P11).
function noDeploymentWhy({ controller, unread }: ProviderRow): readonly string[] {
  const why = controllerWhy(controller);
  const ofOperator =
    controller.state !== "not-known" || controller.why === "no-ready" || controller.why === "operators-disagree";

  if (ofOperator && unread.deployments.length > 0) return [...unread.deployments, ...(why === undefined ? [] : [why])];
  return [why ?? PROVIDER_DETAILS_WORDS.noDeployment];
}

export function controllerSectionOf(row: ProviderRow): ControllerSection {
  const deployments = row.deployments
    .map(
      ({ name, namespace, available, reason, since, availableReplicas }): DeploymentRow => ({
        name,
        namespace,
        available: available ? [available, ...(reason ? [reason] : [])].join(", ") : PROVIDER_WORDS.notWritten,
        since: parsedTimeOf(parseTime(since)),
        replicas: String(availableReplicas),
      }),
    )
    .sort((one, other) => one.namespace.localeCompare(other.namespace) || one.name.localeCompare(other.name));

  return {
    deployments,
    none: deployments.length > 0 ? [] : noDeploymentWhy(row),
    disagree: row.disagree ? PROVIDER_WORDS.disagree : undefined,
  };
}

// One of the four conditions of the operator (P7), by its type: its name in the view, the condition where it is
// written, the lines beside it or in its place, and the tooltip of its name.
export interface InstallCondition {
  readonly type: "PreflightCheckPassed" | "ProviderInstalled" | "ProviderUpgraded" | "Ready";
  readonly name: string;
  readonly view: ConditionView | undefined;
  readonly remarks: readonly string[];
  readonly tooltip: string | undefined;
}

// The section Install and upgrade of one object of the operator (3; P7, P9).
export interface InstallSection {
  // `<Kind> <namespace>/<name>`, by which the object is told from another of the same provider.
  readonly object: string;
  readonly installed: string;
  readonly wanted: { readonly text: string; readonly tooltip: string | undefined };
  // "generation <n>, observed <m>" while they differ, from the mark of freshness of the model.
  readonly generation: string | undefined;
  // What stands in the place of the four while none of them is written.
  readonly unwritten: string | undefined;
  // In the order of the work; none while `unwritten` says why.
  readonly conditions: readonly InstallCondition[];
  readonly others: readonly ConditionView[];
  readonly options: readonly OperatorSetting[];
}

// The four conditions in the order of the work, each with its name in the view (P7).
const INSTALL_CONDITIONS: readonly (readonly [InstallCondition["type"], string])[] = [
  ["PreflightCheckPassed", PROVIDER_DETAILS_WORDS.preflight],
  ["ProviderInstalled", PROVIDER_DETAILS_WORDS.providerInstalled],
  ["ProviderUpgraded", PROVIDER_DETAILS_WORDS.upgraded],
  ["Ready", PROVIDER_DETAILS_WORDS.controllerReady],
];

// What a row says beside its condition, or in its place: the table of P7.
function remarksOf(
  type: InstallCondition["type"],
  written: ReadonlyMap<InstallCondition["type"], ConditionView>,
  object: ProviderOperatorObject,
): readonly string[] {
  const statusOf = (each: InstallCondition["type"]) => written.get(each)?.condition.status;
  const isWritten = written.has(type);

  switch (type) {
    // The table has no line for it: the operator writes it before the others.
    case "PreflightCheckPassed":
      return isWritten ? [] : [PROVIDER_DETAILS_WORDS.notWritten];
    case "ProviderInstalled": {
      if (!isWritten) {
        return [
          statusOf("PreflightCheckPassed") === "True"
            ? PROVIDER_DETAILS_WORDS.laterStep
            : PROVIDER_DETAILS_WORDS.preflightNotPassed,
        ];
      }

      const { health } = object.status;
      const isDeleting = health.health === "none" && health.because === "deleting";

      return statusOf(type) !== "True" && object.installed !== undefined && !isDeleting
        ? [PROVIDER_DETAILS_WORDS.staysInstalled(object.installed)]
        : [];
    }
    case "ProviderUpgraded":
      return isWritten ? [] : [PROVIDER_DETAILS_WORDS.onlyUpgrade];
    case "Ready":
      if (!isWritten) return [PROVIDER_DETAILS_WORDS.followsInstall];
      return statusOf("ProviderInstalled") === "True" ? [] : [PROVIDER_DETAILS_WORDS.readyNotUpdated];
  }
}

function installSectionOf(object: ProviderOperatorObject): InstallSection {
  const views = conditionViews(object.conditions) ?? [];
  const written = new Map(
    INSTALL_CONDITIONS.flatMap(([type]) => {
      const view = views.find((each) => each.condition.type === type);

      return view === undefined ? [] : [[type, view] as const];
    }),
  );
  const shown = [...written.values()];

  return {
    object: objectLine(object.kind, object),
    installed: object.installed ?? PROVIDER_DETAILS_WORDS.noneInstalled,
    wanted:
      object.wanted === undefined
        ? { text: PROVIDER_DETAILS_WORDS.notSet, tooltip: undefined }
        : { text: object.wanted, tooltip: PROVIDER_DETAILS_WORDS.wantedNote },
    generation: healthCell(object.status).stale.find(({ cause }) => cause === "Older generation")?.detail,
    unwritten:
      written.size > 0
        ? undefined
        : object.observedGeneration === undefined
          ? PROVIDER_DETAILS_WORDS.notReadYet
          : PROVIDER_DETAILS_WORDS.readAndSilent,
    conditions:
      written.size === 0
        ? []
        : INSTALL_CONDITIONS.map(([type, name]) => ({
            type,
            name,
            view: written.get(type),
            remarks: remarksOf(type, written, object),
            tooltip: type === "Ready" && written.has(type) ? PROVIDER_DETAILS_WORDS.readyNote : undefined,
          })),
    others: views.filter((view) => !shown.includes(view)),
    options: object.options,
  };
}

export function installSectionsOf(row: ProviderRow): readonly InstallSection[] {
  return row.operators.map(installSectionOf);
}

// The section Inventory (4): the entries, or why there is none.
export interface InventorySection {
  readonly entries: readonly ProviderInventoryEntry[];
  readonly none: readonly string[];
}

export function inventorySectionOf(row: ProviderRow): InventorySection {
  const { inventory } = row.unread;

  return {
    entries: row.inventory,
    none: row.inventory.length > 0 ? [] : inventory.length > 0 ? inventory : [PROVIDER_DETAILS_WORDS.noEntry],
  };
}

// The section Kinds (5; P8): a row for each definition, with the page of its kind where the extension has one, or why
// there is none.
export interface KindRow {
  readonly kind: string;
  readonly group: string;
  readonly served: string;
  readonly storage: string;
  readonly contract: { readonly text: string; readonly tooltip: readonly string[] };
  readonly page: KindPage | undefined;
}

export interface KindsSection {
  readonly kinds: readonly KindRow[];
  readonly none: readonly string[];
}

// Why a definition shows no contract: the definitions of the core carry none by design, as the list says (P8; R1.17).
function noContractWhy(row: ProviderRow): readonly string[] {
  return row.type === "CoreProvider" && row.contracts.length === 0
    ? contractWords(row).tooltip
    : [PROVIDER_DETAILS_WORDS.noContract];
}

export function kindsSectionOf(row: ProviderRow): KindsSection {
  if (row.kinds.state === "na") return { kinds: [], none: kindsWords(row).tooltip };
  return {
    kinds: row.kinds.kinds
      .map(
        ({ kind, group, served, storage, contracts }): KindRow => ({
          kind,
          group,
          served: served.filter((version) => version !== "").join(", ") || "-",
          storage: storage || "-",
          contract:
            contracts.length > 0
              ? { text: contracts.join(", "), tooltip: [] }
              : { text: "N/A", tooltip: noContractWhy(row) },
          page: kindPageOf(group, kind),
        }),
      )
      .sort((one, other) => one.group.localeCompare(other.group) || one.kind.localeCompare(other.kind)),
    none: [],
  };
}

// The section Clusters (6): the spinner while they load; every Cluster for the core; those that the provider serves in
// the namespaces selected, by name; or the text of the column, "0" or "N/A", with why.
export type ClustersSection =
  | { readonly state: "pending" }
  | { readonly state: "every" }
  | { readonly state: "served"; readonly clusters: readonly { readonly namespace: string; readonly name: string }[] }
  | { readonly state: "none"; readonly text: string; readonly why: readonly string[] };

// The core serves every Cluster, so it waits for none of them; a refusal comes before it, as in its column.
export function clustersSectionOf(row: ProviderRow, reads: ServedReads): ClustersSection {
  const served = servedClustersOf(row, reads);

  if (served.state === "not-counted") return { state: "none", text: "N/A", why: served.why };
  if (row.type === "CoreProvider") return { state: "every" };
  if (served.state === "pending") return { state: "pending" };
  if (served.clusters.length === 0) {
    return { state: "none", text: "0", why: [PROVIDERS_PAGE_WORDS.noClusterServed] };
  }
  return {
    state: "served",
    clusters: served.clusters.map((cluster) => {
      const slash = cluster.indexOf("/");

      return { namespace: cluster.slice(0, slash), name: cluster.slice(slash + 1) };
    }),
  };
}

// What the drawer shows for the label in the address of the page: nothing; the spinner until the first rows; the
// provider; or a label that no row holds, with the notice of each source that was not read whole, which could name it.
export type ProviderDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "pending"; readonly label: string }
  | { readonly state: "shown"; readonly label: string; readonly row: ProviderRow }
  | { readonly state: "not-found"; readonly label: string; readonly notices: readonly ProvidersNotice[] };

export function providerDrawerStateOf(
  label: string | undefined,
  page: {
    // Whether the page draws its rows (`providersPartEnded`, P13).
    readonly ended: boolean;
    readonly rows: readonly ProviderRow[];
    // The notices of the page over its table, those of the definitions included.
    readonly notices: readonly ProvidersNotice[];
  },
): ProviderDrawerState {
  if (label === undefined || label === "") return { state: "closed" };
  if (!page.ended) return { state: "pending", label };

  const row = page.rows.find((each) => each.label === label);

  return row === undefined ? { state: "not-found", label, notices: page.notices } : { state: "shown", label, row };
}
