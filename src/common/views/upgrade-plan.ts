/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The versions that an upgrade goes through (SPEC-0025, P3, P5, F6 to F8), computed here from the version of now and from
// what the ClusterClass lists: pure functions of texts. The section Topology shows the plan of the project alone; this
// one is for the confirmation of an upgrade, before there is any.

import { compareKubernetesVersions, parseKubernetesVersion } from "../parsers/kubernetes-version";

import type { KubernetesVersion, VersionOrder } from "../parsers/kubernetes-version";

/** Who makes the plan (F6). */
export type PlanSource =
  /** A class with neither a list nor an extension: the version asked, in one step. */
  | { readonly state: "one-step" }
  | { readonly state: "list"; readonly versions: readonly string[] }
  /** The class asks an extension, after the write. */
  | { readonly state: "extension" }
  /** The class could not be read. */
  | { readonly state: "not-read" };

/** One step: a side of the Cluster takes a version. */
export interface PlanStep {
  readonly of: "control-plane" | "workers";
  readonly version: string;
}

export type UpgradePlan =
  /** In the order of F9: the control plane before the workers at one version. */
  | { readonly state: "steps"; readonly steps: readonly PlanStep[] }
  | { readonly state: "not-known"; readonly because: "extension" | "not-read" }
  /** The control plane would skip a minor version, `missing`, as `v1.36` (F7). */
  | { readonly state: "refused"; readonly because: "minor-missing"; readonly missing: string }
  /** The list gives no step: the version comes no later by its numbers and its pre-release (F8). */
  | { readonly state: "refused"; readonly because: "no-step" };

export interface UpgradeAsked {
  readonly now: string;
  readonly to: string;
  readonly source: PlanSource;
  /** Whether the topology has any part of the workers. */
  readonly workers: boolean;
}

type Known = Extract<KubernetesVersion, { state: "known" }>;

/** How many minor versions a worker may stay behind its control plane, so that it stops at each third one (F7). */
export const MOST_BEHIND = 3;

/** Where a version comes against another by the numbers and the pre-release alone, with no build metadata (F8). */
export function orderWithoutBuild(one: string, other: string): VersionOrder {
  return compareKubernetesVersions(withoutBuild(one), withoutBuild(other));
}

function withoutBuild(text: string): KubernetesVersion {
  const version = parseKubernetesVersion(text);

  return version.state === "known" ? { ...version, build: [] } : version;
}

/** The versions of a list that come after the one of now, in the order of the list, build metadata left out (P3, F8). */
export function upgradeTargetsOf(now: string, listed: readonly string[]): readonly string[] {
  return listed.filter((version) => orderWithoutBuild(version, now) === "after");
}

/** The steps of each side, or why there are none (P5). */
export function upgradePlanOf({ now, to, source, workers }: UpgradeAsked): UpgradePlan {
  if (source.state === "extension" || source.state === "not-read") {
    return { state: "not-known", because: source.state };
  }

  const from = parseKubernetesVersion(now);
  const asked = parseKubernetesVersion(to);
  const taken = source.state === "list" ? listedStepsOf(from, asked, source.versions) : oneStepOf(from, asked);

  if (from.state !== "known" || asked.state !== "known" || taken.length === 0) {
    return { state: "refused", because: "no-step" };
  }

  // The control plane never skips a minor version (F7).
  let last = from;

  for (const step of taken) {
    const isNext = step.major === last.major && step.minor - last.minor <= 1;

    if (!isNext) {
      return { state: "refused", because: "minor-missing", missing: `v${last.major}.${last.minor + 1}` };
    }
    last = step;
  }

  const stops = workers ? stopsOf(from, asked, taken) : [];

  return {
    state: "steps",
    steps: taken.flatMap(({ text }): PlanStep[] => [
      { of: "control-plane", version: text },
      ...(stops.includes(text) ? [{ of: "workers", version: text } as const] : []),
    ]),
  };
}

/** With no list, the version asked: a change of the build metadata alone is a step too (F8). */
function oneStepOf(from: KubernetesVersion, asked: KubernetesVersion): readonly Known[] {
  const order = compareKubernetesVersions(asked, from);

  return asked.state === "known" && (order === "after" || order === "unordered") ? [asked] : [];
}

/** From a list, the last version of each minor after that of now, up to the one asked (F7). */
function listedStepsOf(from: KubernetesVersion, asked: KubernetesVersion, listed: readonly string[]): readonly Known[] {
  if (from.state !== "known" || asked.state !== "known") return [];

  const candidates: Known[] = [];

  for (const text of upgradeTargetsOf(from.text, listed)) {
    const version = parseKubernetesVersion(text);

    if (version.state !== "known") continue;
    if (compareKubernetesVersions(version, asked) === "after") break;
    candidates.push(version);
    if (text === asked.text) break;
  }
  // A list that does not hold the version asked gives no plan that ends there.
  if (candidates[candidates.length - 1]?.text !== asked.text) return [];
  if (isSameMinor(asked, from)) return [asked];
  return candidates.filter((version, index) => {
    const next = candidates[index + 1];

    return !isSameMinor(version, from) && (next === undefined || !isSameMinor(version, next));
  });
}

function isSameMinor(one: Known, other: Known): boolean {
  return one.major === other.major && one.minor === other.minor;
}

/** The versions that the workers take: a stop at each third minor after that of now, then the version asked (F7). */
function stopsOf(from: Known, asked: Known, taken: readonly Known[]): readonly string[] {
  return taken
    .filter(({ minor }) => minor < asked.minor && minor > from.minor && (minor - from.minor) % MOST_BEHIND === 0)
    .map(({ text }) => text)
    .concat(asked.text);
}
