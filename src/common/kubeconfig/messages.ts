/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What a frame asks of the main process about the kubeconfig of a workload cluster, what comes back, and the names that
// both sides share (SPEC-0022, "The modules"). Nothing here can hold a part of a credential: an outcome has a message of
// the API server, a path, a code of the system or a reason of a closed list, and no more (P3).

import { isFields } from "../views/objects";

import type { Fields } from "../views/objects";

/** The one channel of the extension between a frame and main, for `invoke` and `handle`: never for a `broadcast`. */
export const KUBECONFIG_CHANNEL = "kubeconfig";

/** The id of the source of the catalog that main publishes, and the `metadata.source` of each entry (P8, P9). */
export const CATALOG_SOURCE = "workload-clusters";
export const ENTRY_SOURCE = "cluster-api";

/** The labels of an entry ("The entry in the catalog"), by which SPEC-0023 finds the cluster of a Machine too. */
export const ENTRY_LABELS = {
  management: "cluster-api/management",
  namespace: "cluster-api/namespace",
  cluster: "cluster-api/cluster",
  uid: "cluster-api/uid",
  server: "cluster-api/server",
  credential: "cluster-api/credential",
} as const;

/** The value of the label of the credential for a token: any other value is the end of a client certificate. */
export const TOKEN_CREDENTIAL = "token";

/** `add` is also the Update of an entry that is there (P11). */
export type KubeconfigAct = "add" | "save" | "remove" | "open";

export interface KubeconfigRequest {
  readonly verb: "kubeconfig";
  readonly act: KubeconfigAct;
  /** The id of the management cluster in the catalog of Freelens. */
  readonly management: string;
  /** Of the Cluster. */
  readonly namespace: string;
  readonly name: string;
  readonly uid: string;
}

/** Which clusters main could not publish as it started, asked once by the root window (P8). */
export interface DroppedQuestion {
  readonly verb: "kubeconfig";
  readonly act: "dropped";
}

/** Why Add refuses a kubeconfig, each as it ends "This kubeconfig ..." ("What Add takes"). */
export const UNUSABLE_REASONS = {
  unreadable: "cannot be read",
  context: "has no usable context",
  address: "has no usable address",
  file: "names a file",
  unchecked: "does not check who answers",
  command: "runs a command",
  "no-credential": "holds no credential",
  unknown: "has a setting that this extension does not know",
} as const;

export type UnusableReason = keyof typeof UNUSABLE_REASONS;

export type KubeconfigOutcome =
  | { readonly state: "opened" }
  /** `entry`: the name of the entry in the catalog; `updated`: it was there already. */
  | { readonly state: "added"; readonly entry: string; readonly updated: boolean }
  | { readonly state: "saved"; readonly path: string }
  /** The dialog of the system was closed. */
  | { readonly state: "closed" }
  /**
   * `left`: the path of a copy that could not be deleted. `back`: its record stays as it was too, so the next start would
   * publish the entry again.
   */
  | { readonly state: "removed"; readonly left?: string; readonly back?: true }
  /** A 4xx of the API server, with its message as it came. */
  | { readonly state: "refused"; readonly code: number; readonly message: string }
  | { readonly state: "not-usable"; readonly reason: UnusableReason }
  | { readonly state: "no-value" }
  /** `partial`: what was written could not be undone, so the file may hold a part of the credential. */
  | { readonly state: "not-written"; readonly code: string; readonly path: string; readonly partial: boolean }
  | { readonly state: "busy" }
  /** `of`: who did not answer; of Freelens, the frame says it for main, and main for an error of its own. */
  | { readonly state: "no-answer"; readonly of: "cluster" | "freelens" }
  /** There is no entry to open. */
  | { readonly state: "not-there" }
  /** A message that main does not trust (P4). */
  | { readonly state: "not-taken" };

/** A copy of the disk that main did not publish as it started (P8). */
export interface DroppedCopy {
  /** Of its cluster, empty when it could not be read. */
  readonly name: string;
  /**
   * `entry`: what was kept about it is not valid. `file`: nothing was, as after a removal that could not delete the copy,
   * so it was no entry any more. `unread`: the disk did not give it, so nothing was deleted.
   */
  readonly was: "entry" | "file" | "unread";
  /** The path of a copy that is still there. */
  readonly left?: string;
}

export interface DroppedAnswer {
  readonly state: "dropped";
  readonly copies: readonly DroppedCopy[];
}

/** The name of the Secret of a Cluster (F1). */
export function secretNameOf(cluster: string): string {
  return `${cluster}-kubeconfig`;
}

/** The name of an entry as it is added: the one of the Cluster, or the long one when another cluster has that (P9). */
export function entryNameOf(
  { namespace, name }: Pick<KubeconfigRequest, "namespace" | "name">,
  managementName: string,
  others: readonly { readonly name: string }[],
): string {
  return others.some((other) => other.name === name) ? `${name} (${namespace}, ${managementName})` : name;
}

type Check = (value: unknown) => boolean;

const isText: Check = (value) => typeof value === "string";
const isFlag: Check = (value) => typeof value === "boolean";

// Main trusts no message (P4), so these say what a name of Kubernetes is, and not only what the API server would refuse.
const LABEL = "[a-z0-9](?:[-a-z0-9]*[a-z0-9])?";
const NAMESPACE = new RegExp(`^${LABEL}$`);
const OBJECT_NAME = new RegExp(`^${LABEL}(?:\\.${LABEL})*$`);

function isNamespace(value: unknown): value is string {
  return typeof value === "string" && value.length <= 63 && NAMESPACE.test(value);
}

/** Whether a value is a name that a Cluster can have. */
export function isObjectName(value: unknown): value is string {
  return typeof value === "string" && value.length <= 253 && OBJECT_NAME.test(value);
}

// Ids that are of no form of Kubernetes: they reach the hash of the id of an entry, whose parts a slash separates (P6).
function isId(value: unknown): value is string {
  return typeof value === "string" && value !== "" && value.length <= 253 && !/[\p{Cc}/]/u.test(value);
}

/** Whether these are the four texts that name a Cluster, as a message and a record have them. */
export function isPlaceOfCluster(place: Readonly<Record<"management" | "namespace" | "name" | "uid", unknown>>) {
  return isId(place.management) && isNamespace(place.namespace) && isObjectName(place.name) && isId(place.uid);
}

function hasExactly(fields: Fields, names: readonly string[]): boolean {
  return Object.keys(fields).length === names.length && names.every((name) => Object.hasOwn(fields, name));
}

const ACTS: readonly unknown[] = ["add", "save", "remove", "open"] satisfies readonly KubeconfigAct[];

/** The message as main takes it, or `undefined` for one with a field more, a field less, or a name that is none (P4). */
export function kubeconfigRequestOf(message: unknown): KubeconfigRequest | DroppedQuestion | undefined {
  if (!isFields(message) || message.verb !== "kubeconfig") return undefined;
  if (message.act === "dropped") {
    return hasExactly(message, ["verb", "act"]) ? { verb: "kubeconfig", act: "dropped" } : undefined;
  }

  const { management, namespace, name, uid } = message;

  return hasExactly(message, ["verb", "act", "management", "namespace", "name", "uid"]) &&
    ACTS.includes(message.act) &&
    isPlaceOfCluster({ management, namespace, name, uid })
    ? (message as unknown as KubeconfigRequest)
    : undefined;
}

type OutcomeOf<State extends KubeconfigOutcome["state"]> = Extract<KubeconfigOutcome, { readonly state: State }>;

// What each outcome has beside its state: a field that is not here is no part of an outcome (P3).
const FIELDS_OF_OUTCOME: {
  readonly [State in KubeconfigOutcome["state"]]: Readonly<Record<Exclude<keyof OutcomeOf<State>, "state">, Check>>;
} = {
  opened: {},
  added: { entry: isText, updated: isFlag },
  saved: { path: isText },
  closed: {},
  removed: {
    left: (value) => value === undefined || isText(value),
    back: (value) => value === undefined || value === true,
  },
  refused: { code: (value) => Number.isInteger(value) && Number(value) >= 400 && Number(value) < 500, message: isText },
  "not-usable": { reason: (value) => typeof value === "string" && Object.hasOwn(UNUSABLE_REASONS, value) },
  "no-value": {},
  "not-written": { code: isText, path: isText, partial: isFlag },
  busy: {},
  "no-answer": { of: (value) => value === "cluster" || value === "freelens" },
  "not-there": {},
  "not-taken": {},
};

/** The answer of main as the frame takes it, or `undefined` for anything else. */
export function kubeconfigOutcomeOf(answer: unknown): KubeconfigOutcome | undefined {
  if (!isFields(answer)) return undefined;

  const { state, ...fields } = answer;

  if (typeof state !== "string" || !Object.hasOwn(FIELDS_OF_OUTCOME, state)) return undefined;

  const checks: Readonly<Record<string, Check>> = FIELDS_OF_OUTCOME[state as KubeconfigOutcome["state"]];

  return Object.keys(fields).every((name) => Object.hasOwn(checks, name)) &&
    Object.entries(checks).every(([name, check]) => check(fields[name]))
    ? (answer as unknown as KubeconfigOutcome)
    : undefined;
}

function isDroppedCopy(value: unknown): value is DroppedCopy {
  return (
    isFields(value) &&
    hasExactly(value, "left" in value ? ["name", "was", "left"] : ["name", "was"]) &&
    Object.values(value).every(isText) &&
    (value.was === "entry" || value.was === "file" || value.was === "unread")
  );
}

/** The answer of main to `DroppedQuestion`, or `undefined` for anything else. */
export function droppedAnswerOf(answer: unknown): DroppedAnswer | undefined {
  return isFields(answer) &&
    hasExactly(answer, ["state", "copies"]) &&
    answer.state === "dropped" &&
    Array.isArray(answer.copies) &&
    answer.copies.every(isDroppedCopy)
    ? { state: "dropped", copies: answer.copies }
    : undefined;
}
