/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The two sections that the node of a KubeadmConfig and that of a KubeadmConfigTemplate add to the details of a node of the
// tree (SPEC-0014, P10, P11), as pure functions: Bootstrap data, whether the data Secret of a KubeadmConfig was made, its
// name and why it was not, and Kubeadm configuration, the rows of the summary of its spec. The spec is read by
// `kubeadm-config-summary.ts` alone, and nothing here reads a Secret.

import { deprecatedFailureOf } from "./deprecated-failure";
import { kubeadmConfigSummaryOf } from "./kubeadm-config-summary";
import { fieldsOf, textOf } from "./objects";
import { BOOTSTRAP_FAILURE_WORDS, BOOTSTRAP_WORDS } from "./words";

import type { KubeObjectData, ObjectStatus } from "../status/index";
import type { DeprecatedFailure } from "./deprecated-failure";
import type { EntryCounts, KubeadmConfigSummary } from "./kubeadm-config-summary";

// The section Bootstrap data of a KubeadmConfig (P11).
export interface BootstrapDataSection {
  // `status.initialization.dataSecretCreated` in the three words of SPEC-0004, P27.
  readonly created: "Yes" | "No" | "Unknown";
  // The words of the deprecated reason with the time that it gives (P6); undefined once the Secret was made, and for a
  // KubeadmConfig with no such reason.
  readonly why: DeprecatedFailure | undefined;
  // `status.dataSecretName`, undefined when unset.
  readonly secretName: string | undefined;
}

// A row of the section Kubeadm configuration (P10): its id for the test id, its name, and what it shows.
export interface KubeadmConfigRow {
  readonly id:
    | "format"
    | "verbosity"
    | "sections"
    | "files"
    | "users"
    | "commands"
    | "mounts"
    | "disk-setup"
    | "ntp"
    | "ignition";
  readonly label: string;
  readonly text: string;
}

// The section Bootstrap data of a KubeadmConfig, with the notes of its status, undefined while its status is pending.
export function bootstrapDataOf(
  config: KubeObjectData,
  status: Pick<ObjectStatus, "notes"> | undefined,
): BootstrapDataSection | undefined {
  if (status === undefined) return undefined;

  const written = fieldsOf(config.status);
  const secretName = textOf(written?.dataSecretName);
  const created = createdOf(written);

  return {
    created,
    why: created === "Yes" ? undefined : deprecatedFailureOf(status, BOOTSTRAP_FAILURE_WORDS),
    secretName: secretName === "" ? undefined : secretName,
  };
}

// Yes once true, No while it is unset on an object that has a status, since the controller writes it only as true, and
// Unknown with no status or for a value of another type, as `readyFact` of `node-details.ts` reads the fields of a contract.
function createdOf(status: ReturnType<typeof fieldsOf>): BootstrapDataSection["created"] {
  const { initialization } = status ?? {};

  if (status === undefined || (isSet(initialization) && fieldsOf(initialization) === undefined)) return "Unknown";

  const created = fieldsOf(initialization)?.dataSecretCreated;

  if (created === true) return "Yes";
  return created === false || !isSet(created) ? "No" : "Unknown";
}

function isSet(value: unknown): boolean {
  return value !== undefined && value !== null;
}

// The rows of the section Kubeadm configuration, in the order of the table of P10, those hidden left out; undefined for a
// kind that has no such section.
export function kubeadmConfigRowsOf(object: KubeObjectData): readonly KubeadmConfigRow[] | undefined {
  const summary = kubeadmConfigSummaryOf(object);

  if (summary === undefined) return undefined;

  const { verbosity, kubeadmSections, commandCounts, mountCount, diskCounts } = summary;

  return [
    ...rowOf("format", BOOTSTRAP_WORDS.format, [summary.format]),
    ...rowOf("verbosity", BOOTSTRAP_WORDS.verbosity, verbosity === undefined ? [] : [`${verbosity}`]),
    ...rowOf("sections", BOOTSTRAP_WORDS.sections, kubeadmSections),
    ...rowOf("files", BOOTSTRAP_WORDS.filesRow, countedOf(summary.fileCounts)),
    ...rowOf("users", BOOTSTRAP_WORDS.usersRow, countedOf(summary.userCounts)),
    ...rowOf(
      "commands",
      BOOTSTRAP_WORDS.commands,
      commandCounts === undefined
        ? []
        : [BOOTSTRAP_WORDS.commandCounts(commandCounts.boot, commandCounts.before, commandCounts.after)],
    ),
    ...rowOf("mounts", BOOTSTRAP_WORDS.mounts, mountCount === undefined ? [] : [`${mountCount}`]),
    ...rowOf(
      "disk-setup",
      BOOTSTRAP_WORDS.diskSetup,
      diskCounts === undefined ? [] : [BOOTSTRAP_WORDS.diskCounts(diskCounts.partitions, diskCounts.filesystems)],
    ),
    ...rowOf("ntp", BOOTSTRAP_WORDS.ntp, timeSyncParts(summary.timeSync)),
    ...rowOf("ignition", BOOTSTRAP_WORDS.ignitionRow, ignitionParts(summary.ignitionSet)),
  ];
}

// A row of the parts that it shows, none when it has nothing to show.
function rowOf(id: KubeadmConfigRow["id"], label: string, parts: readonly string[]): readonly KubeadmConfigRow[] {
  return parts.length === 0 ? [] : [{ id, label, text: parts.join(", ") }];
}

function countedOf(counts: EntryCounts | undefined): readonly string[] {
  return counts === undefined ? [] : [BOOTSTRAP_WORDS.counted(counts.total, counts.fromSecret)];
}

function timeSyncParts(time: KubeadmConfigSummary["timeSync"]): readonly string[] {
  if (time === undefined) return [];

  const { enabled, serverCount } = time;
  const state = enabled === undefined ? [] : [enabled ? BOOTSTRAP_WORDS.enabled : BOOTSTRAP_WORDS.disabled];

  return [...state, BOOTSTRAP_WORDS.servers(serverCount)];
}

function ignitionParts(set: KubeadmConfigSummary["ignitionSet"]): readonly string[] {
  if (set === undefined) return [];
  return [
    ...(set.additionalConfiguration ? [BOOTSTRAP_WORDS.additionalConfiguration] : []),
    ...(set.strict === undefined ? [] : [BOOTSTRAP_WORDS.strict(set.strict)]),
  ];
}
