/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The messages between the frames and main for a visit to the cluster of another frame (SPEC-0023, "Going there"), as
// types and guards, and the names of their channels.

import { isDnsName } from "../views/node-identity";
import { isFields } from "../views/objects";

import type { NodeIdentity } from "../views/node-identity";

/** From a frame to main: go to a cluster and show an object there. Answers a `VisitOutcome`. */
export const VISIT_CHANNEL = "visit";
/** From a frame to main, with the id of its cluster: the visit that waits for it, once. Answers a `TakenVisit`. */
export const TAKE_CHANNEL = "take";
/** From main to every frame, with no argument, since the host logs it: a visit waits. */
export const ARRIVE_CHANNEL = "arrive";

/** After this a visit is late, and opens nothing. */
export const LATE_MILLISECONDS = 2 * 60 * 1000;

/** The object to open; it is also what one GET of the search asks for ("The requests"). */
export type VisitTarget =
  | { readonly kind: "Node"; readonly name: string }
  | { readonly kind: "Machine" | "MachinePool"; readonly namespace: string; readonly name: string };

export interface Visit {
  /** The id of the entry to show. */
  readonly cluster: string;
  readonly target: VisitTarget;
  /** Only after "Connect and open": what the arrival compares. */
  readonly prove?: NodeIdentity;
}

export type VisitOutcome = "opened" | "not-connected";

export interface TakenVisit {
  readonly visit: Visit;
  readonly late: boolean;
}

/** Whether a message has the form of a visit, whole: no other key, each name a DNS name, `prove` for a Node alone. */
export function isVisit(message: unknown): message is Visit {
  return (
    isShape(message, { cluster: isClusterId, target: isTarget }, { prove: isIdentity }) &&
    (message.prove === undefined || isNodeOf(message.target, message.prove))
  );
}

type Check = (value: unknown) => boolean;
type Checks = Readonly<Record<string, Check>>;

// Whether a value has every one of these fields, perhaps some of the others, and nothing else.
function isShape<N extends string, O extends string = never>(
  value: unknown,
  needed: Readonly<Record<N, Check>>,
  optional?: Readonly<Record<O, Check>>,
): value is Readonly<Record<N | O, unknown>> {
  if (!isFields(value)) return false;

  const others: Checks = optional ?? {};

  return (
    Object.keys(value).every((key) => Object.hasOwn(needed, key) || Object.hasOwn(others, key)) &&
    Object.entries<Check>(needed).every(([key, check]) => check(value[key])) &&
    Object.entries(others).every(([key, check]) => value[key] === undefined || check(value[key]))
  );
}

const isText: Check = (value) => typeof value === "string";
// The id enters the path `/cluster/<id>` of the window.
const isClusterId: Check = (value) => typeof value === "string" && /^[A-Za-z0-9_-]+$/.test(value);
const isKind =
  (...kinds: readonly string[]): Check =>
  (value) =>
    typeof value === "string" && kinds.includes(value);

const isTarget: Check = (value) =>
  isShape(value, { kind: isKind("Node"), name: isDnsName }) ||
  isShape(value, { kind: isKind("Machine", "MachinePool"), namespace: isDnsName, name: isDnsName });

const isCluster: Check = (value) => isShape(value, { namespace: isDnsName, name: isDnsName }, { uid: isText });

const OWNER: Checks = { namespace: isDnsName, name: isDnsName, cluster: isCluster, node: isDnsName };

const isIdentity: Check = (value) =>
  isShape(
    value,
    { ...OWNER, kind: isKind("Machine") },
    { providerID: isText, machineID: isText, systemUUID: isText },
  ) || isShape(value, { ...OWNER, kind: isKind("MachinePool") }, { nodeUid: isText });

// The arrival compares the Node that it opens, and no other object has a proof.
function isNodeOf(target: unknown, identity: unknown): boolean {
  return isFields(target) && isFields(identity) && target.kind === "Node" && target.name === identity.node;
}
