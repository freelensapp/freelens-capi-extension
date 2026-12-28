/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The summary of a kubeadm configuration (SPEC-0014, P10), decided by the maintainer on 2026-12-25: the `spec` of a
// KubeadmConfig and the `spec.template.spec` of a KubeadmConfigTemplate can hold the content of files, passwords and
// tokens (SPEC-0001, A3, R3.36), so this module alone of the views reads them, as `variable-names.ts` alone reads the
// variables of a class, and it returns numbers, booleans and words of a closed set, and no text that it read, which the
// check of Safety of `src/renderer/read-only.test.ts` asserts.

import { fieldsOf, groupOf, listOf, textOf } from "./objects";
import { isKubeadmConfig, isKubeadmConfigTemplate } from "./references";

import type { KubeObjectData } from "../status/index";

// The words of the format: the two of the project, any other, and the default of the project for one that is unset.
export type KubeadmFormat = "cloud-config" | "ignition" | "another value" | "cloud-config (default)";

// The three kubeadm sections, of which the presence alone is read.
export type KubeadmSection = "cluster" | "init" | "join";

// How many entries a list has, and how many of them take their content or their password from a Secret.
export interface EntryCounts {
  readonly total: number;
  readonly fromSecret: number;
}

// Each member is undefined, or empty, when that of the configuration is unset, empty or of another type than its schema.
export interface KubeadmConfigSummary {
  readonly format: KubeadmFormat;
  readonly verbosity: number | undefined;
  readonly kubeadmSections: readonly KubeadmSection[];
  readonly fileCounts: EntryCounts | undefined;
  readonly userCounts: EntryCounts | undefined;
  readonly commandCounts: { readonly boot: number; readonly before: number; readonly after: number } | undefined;
  readonly mountCount: number | undefined;
  readonly diskCounts: { readonly partitions: number; readonly filesystems: number } | undefined;
  readonly timeSync: { readonly enabled: boolean | undefined; readonly serverCount: number } | undefined;
  readonly ignitionSet: { readonly additionalConfiguration: boolean; readonly strict: boolean | undefined } | undefined;
}

// The summary of the configuration of a KubeadmConfig or of a KubeadmConfigTemplate; undefined for any other kind.
export function kubeadmConfigSummaryOf(object: KubeObjectData): KubeadmConfigSummary | undefined {
  const group = groupOf(textOf(object.apiVersion) ?? "");
  const kind = textOf(object.kind) ?? "";

  if (isKubeadmConfig(group, kind)) return summaryOf(object.spec);
  if (isKubeadmConfigTemplate(group, kind)) return summaryOf(fieldsOf(fieldsOf(object.spec)?.template)?.spec);
  return undefined;
}

// Whether a member is there, whatever it holds.
function isSet(value: unknown): boolean {
  return value !== undefined && value !== null;
}

function formatOf(value: unknown): KubeadmFormat {
  if (!isSet(value) || value === "") return "cloud-config (default)";
  return value === "cloud-config" || value === "ignition" ? value : "another value";
}

function booleanOf(value: unknown): boolean | undefined {
  return typeof value === "boolean" ? value : undefined;
}

function hasFields(value: unknown): boolean {
  return Object.keys(fieldsOf(value) ?? {}).length > 0;
}

// The entries of a list, and those of them that take a value from a Secret, of which the presence of the member that says
// so is read and nothing of it.
function countsOf(value: unknown, takesFromSecret: (entry: unknown) => boolean): EntryCounts | undefined {
  const entries = listOf(value);

  if (entries.length === 0) return undefined;
  return { total: entries.length, fromSecret: entries.filter(takesFromSecret).length };
}

function commandCountsOf(boot: number, before: number, after: number): KubeadmConfigSummary["commandCounts"] {
  return boot + before + after === 0 ? undefined : { boot, before, after };
}

function diskCountsOf(disks: unknown): KubeadmConfigSummary["diskCounts"] {
  const partitions = listOf(fieldsOf(disks)?.partitions).length;
  const filesystems = listOf(fieldsOf(disks)?.filesystems).length;

  return partitions + filesystems === 0 ? undefined : { partitions, filesystems };
}

function timeSyncOf(ntp: unknown): KubeadmConfigSummary["timeSync"] {
  const enabled = booleanOf(fieldsOf(ntp)?.enabled);
  const serverCount = listOf(fieldsOf(ntp)?.servers).length;

  return enabled === undefined && serverCount === 0 ? undefined : { enabled, serverCount };
}

function ignitionSetOf(ignition: unknown): KubeadmConfigSummary["ignitionSet"] {
  const linux = fieldsOf(fieldsOf(ignition)?.containerLinuxConfig);
  const additionalConfiguration = (textOf(linux?.additionalConfig) ?? "") !== "";
  const strict = booleanOf(linux?.strict);

  return !additionalConfiguration && strict === undefined ? undefined : { additionalConfiguration, strict };
}

function summaryOf(value: unknown): KubeadmConfigSummary {
  const spec = fieldsOf(value);
  const mounts = listOf(spec?.mounts).length;

  return {
    format: formatOf(spec?.format),
    verbosity: Number.isSafeInteger(spec?.verbosity) ? (spec?.verbosity as number) : undefined,
    kubeadmSections: [
      ...(hasFields(spec?.clusterConfiguration) ? (["cluster"] as const) : []),
      ...(hasFields(spec?.initConfiguration) ? (["init"] as const) : []),
      ...(hasFields(spec?.joinConfiguration) ? (["join"] as const) : []),
    ],
    fileCounts: countsOf(spec?.files, (entry) => isSet(fieldsOf(entry)?.contentFrom)),
    userCounts: countsOf(spec?.users, (entry) => isSet(fieldsOf(entry)?.passwdFrom)),
    commandCounts: commandCountsOf(
      listOf(spec?.bootCommands).length,
      listOf(spec?.preKubeadmCommands).length,
      listOf(spec?.postKubeadmCommands).length,
    ),
    mountCount: mounts === 0 ? undefined : mounts,
    diskCounts: diskCountsOf(spec?.diskSetup),
    timeSync: timeSyncOf(spec?.ntp),
    ignitionSet: ignitionSetOf(spec?.ignition),
  };
}
