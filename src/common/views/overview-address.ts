/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The address of the overview (SPEC-0006, P2): two parameters of the page, `details`, the Cluster whose details are open
// over it, read and written as the parameter `details` of the page of the Clusters (SPEC-0004, P6), and `show`, what
// the list of the Clusters shows (P7), one value of a closed form, empty for the Clusters that need a look:
//
// - `all`, every Cluster of the namespaces read;
// - `health:` and a word of the health of SPEC-0003, `Healthy`, `Degraded`, `Unhealthy` or `Unknown`, written so;
// - `stale`, the Clusters whose health has a mark of freshness;
// - `changing`, those with an activity other than Idle and Unknown;
// - `holds:` and a kind of the numbers of P4, `Cluster`, `ControlPlane`, `MachineDeployment`, `MachinePool`, `Machine`
//   or `ClusterClass`;
// - `reason:` and a group of "Why" (P8): its kind, the id of its group of P4 and what its health rests on, each part
//   encoded as a component of an address and the parts joined by a semicolon, which the encoding of a part never
//   holds, as `reason:Machine;unhealthy-in-progress;Ready;False;NodeNotReady`;
// - `provider:` and the manifest label of a provider of P10, as `bootstrap-kubeadm` (C2).
//
// A value of another form names no list: the list shows the Clusters that need a look, under words that say so, with
// the value as written (P15). A filter that the user chooses writes `show`, and a view that opens the overview passes
// no parameter with an empty value, which the history of the host would add a second time (SPEC-0005, "Notes and
// deviations", `treeParams`).

import { detailsAddressOf, parseDetailsAddress } from "./details-address";

import type { DetailsAddress } from "./details-address";

// The words of the health of SPEC-0003 that `health:` takes, as the project writes them.
export const SHOW_HEALTHS = ["Unhealthy", "Degraded", "Unknown", "Healthy"] as const;

export type ShowHealth = (typeof SHOW_HEALTHS)[number];

// The kinds of the panels of the numbers of P4, which `holds:` takes.
export const SHOW_KINDS = [
  "Cluster",
  "ControlPlane",
  "MachineDeployment",
  "MachinePool",
  "Machine",
  "ClusterClass",
] as const;

export type ShowKind = (typeof SHOW_KINDS)[number];

// The ids of the thirteen groups of P4, each its words in lower case, the commas dropped and the spaces made hyphens.
export const GROUP_IDS = [
  "healthy",
  "healthy-stale",
  "with-no-health",
  "not-found",
  "not-read",
  "unknown",
  "degraded-in-progress",
  "unhealthy-in-progress",
  "degraded",
  "with-no-health-past-its-threshold",
  "degraded-past-its-threshold",
  "unhealthy-past-its-threshold",
  "unhealthy",
] as const;

export type GroupId = (typeof GROUP_IDS)[number];

// A group of "Why" as the address names it (P8): its kind, the id of its group of P4, and what its health rests on,
// one part or more, as a condition gives its type, its status and its reason.
export interface ReasonGroup {
  readonly kind: string;
  readonly group: GroupId;
  readonly restsOn: readonly string[];
}

// What the list shows, read from `show`.
export type Show =
  // The empty value: the Clusters that need a look (P5).
  | { readonly show: "look" }
  | { readonly show: "all" }
  | { readonly show: "health"; readonly health: ShowHealth }
  | { readonly show: "stale" }
  | { readonly show: "changing" }
  | { readonly show: "holds"; readonly kind: ShowKind }
  | { readonly show: "reason"; readonly reason: ReasonGroup }
  | { readonly show: "provider"; readonly provider: string }
  // A value of another form, as written: the list shows the Clusters that need a look, and says that the address
  // names no such list (P15).
  | { readonly show: "invalid"; readonly value: string };

// A manifest label of a provider is the value of a label (C2): at most 63 characters, letters, digits, `-`, `_` and
// `.`, starting and ending with a letter or a digit.
const LABEL_VALUE = /^[A-Za-z0-9]([-_.A-Za-z0-9]*[A-Za-z0-9])?$/;

function isOneOf<T extends string>(values: readonly T[], value: string): value is T {
  return (values as readonly string[]).includes(value);
}

// A part of a group, decoded; undefined when it is no component of an address.
function decoded(part: string): string | undefined {
  try {
    return decodeURIComponent(part);
  } catch {
    return undefined;
  }
}

// A group of "Why" from the address: a kind, the id of a group of P4 and at least one part of what its health rests
// on, the first of them not empty; a part of a condition after it may be empty, as the reason of a condition that
// the project writes with none.
function parseReason(value: string): ReasonGroup | undefined {
  const parts = value.split(";").map(decoded);

  if (parts.length < 3 || parts.some((part) => part === undefined)) return undefined;

  const [kind, group, ...restsOn] = parts as string[];

  if (kind === "" || !isOneOf(GROUP_IDS, group) || restsOn[0] === "") return undefined;
  return { kind, group, restsOn };
}

export function parseShow(value: string | undefined): Show {
  if (value === undefined || value === "") return { show: "look" };
  if (value === "all" || value === "stale" || value === "changing") return { show: value };

  const colon = value.indexOf(":");
  const prefix = colon < 0 ? value : value.slice(0, colon);
  const rest = colon < 0 ? undefined : value.slice(colon + 1);

  if (rest !== undefined) {
    if (prefix === "health" && isOneOf(SHOW_HEALTHS, rest)) return { show: "health", health: rest };
    if (prefix === "holds" && isOneOf(SHOW_KINDS, rest)) return { show: "holds", kind: rest };
    if (prefix === "provider" && rest.length <= 63 && LABEL_VALUE.test(rest))
      return { show: "provider", provider: rest };
    if (prefix === "reason") {
      const reason = parseReason(rest);

      if (reason !== undefined) return { show: "reason", reason };
    }
  }
  return { show: "invalid", value };
}

// The value of `show` for what the list shows: empty for the Clusters that need a look, and for a value that named no
// list, which a filter that the user chooses replaces.
export function showValueOf(show: Show): string {
  switch (show.show) {
    case "look":
    case "invalid":
      return "";
    case "all":
    case "stale":
    case "changing":
      return show.show;
    case "health":
      return `health:${show.health}`;
    case "holds":
      return `holds:${show.kind}`;
    case "provider":
      return `provider:${show.provider}`;
    case "reason":
      return `reason:${[show.reason.kind, show.reason.group, ...show.reason.restsOn].map(encodeURIComponent).join(";")}`;
  }
}

// The address of the overview, read from its two parameters.
export interface OverviewAddress {
  readonly details: DetailsAddress;
  readonly show: Show;
}

export function parseOverviewAddress(params: {
  readonly details?: string | undefined;
  readonly show?: string | undefined;
}): OverviewAddress {
  return { details: parseDetailsAddress(params.details), show: parseShow(params.show) };
}

// The parameters of the overview for a view that opens it, or for a door that writes `show`: the Cluster whose details
// open over it and what its list shows, with no parameter of an empty value.
export function overviewParams(
  options: { readonly details?: { readonly namespace: string; readonly name: string }; readonly show?: Show } = {},
): { details?: string; show?: string } {
  const show = options.show === undefined ? "" : showValueOf(options.show);
  const details =
    options.details === undefined ? "" : detailsAddressOf(options.details.namespace, options.details.name);

  return { ...(details === "" ? {} : { details }), ...(show === "" ? {} : { show }) };
}
