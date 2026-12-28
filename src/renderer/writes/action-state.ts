/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one open action of the frame, what a spec gives to open one, and the state of its confirmation: a pure function
// of what the dialog knows (SPEC-0018, "The confirmation"). `action-dialog.tsx` draws it.

import { observable, runInAction } from "mobx";
import { outcomeWordsOf, valueWordsOf } from "../../common/views/write-requests";

import type { ComponentType } from "react";

import type { FieldPatch, WriteOutcome, WritePermission, WriteRequest } from "../../common/views/write-requests";

export interface ActionObject {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
}

/** An `Input` of the host in a form takes `blurOnEnter={false}`: by default it leaves the focus at the first Enter. */
export interface ActionFormProps<Input> {
  readonly input: Input;
  readonly change: (input: Input) => void;
  readonly problem?: string;
  readonly hint?: string;
}

export interface Action<Input> {
  /** `Scale MachineDeployment md-md-0-x7k2p`. */
  readonly title: string;
  readonly object: ActionObject;
  readonly initial: Input;
  readonly Form?: ComponentType<ActionFormProps<Input>>;
  /** Called while the dialog renders, so that the plan follows the stores that it reads. */
  readonly plan: (input: Input) => ActionPlan;
}

export interface ActionPlan {
  /** Why the form refuses the input: no write is listed. */
  readonly problem?: string;
  /** What the form says of an input that it takes. */
  readonly hint?: string;
  /** What left the store, in a sentence: `The Cluster is not there any more.` */
  readonly gone?: string;
  /**
   * The writes, each from the value of now. They stand beside a `problem` too, as long as the object is there, with any
   * `to`: the dialog lists none of them then, and still asks for the permission and follows the live value, which is how
   * it sees that a write whose answer was lost has arrived.
   */
  readonly writes: readonly WriteRequest[];
  /** The dry run of G10. */
  readonly check?: WriteRequest;
  /** What happens then. */
  readonly then: readonly string[];
  /** Who else writes the field, and what holds it. */
  readonly others: readonly string[];
  readonly notUndone: readonly string[];
  /** The name to type before the button is on. */
  readonly typedName?: string;
  /** The label of the button: `Scale to 5`. */
  readonly confirm: string;
  /** The words of the notification. */
  readonly accepted: string;
  /** Those of a write that the read after it found, when its answer did not say it. */
  readonly acceptedLate: string;
}

export interface OpenedAction {
  /** Tells an action from the next one, of the same object too. */
  readonly id: number;
  readonly action: Action<unknown>;
  readonly opener: HTMLElement;
}

const opened = observable.box<OpenedAction | undefined>(undefined, { deep: false });
let count = 0;

/** The open action of the frame, observable. */
export function openedAction(): OpenedAction | undefined {
  return opened.get();
}

/** Opens the action in the one dialog of the frame. `opener` has the focus again as the dialog closes. */
export function openAction<Input>(action: Action<Input>, opener: HTMLElement): void {
  count += 1;
  // The dialog gives a plan and a form only what they gave it, or `initial`.
  const next = { id: count, action: action as unknown as Action<unknown>, opener };

  runInAction(() => opened.set(next));
}

/** Closes the dialog. A request in flight goes on, and its outcome is a notification. */
export function closeAction(): void {
  const closing = opened.get();

  // The dialog of the host calls its `close` at any change of the address (H6).
  if (closing === undefined) return;
  runInAction(() => opened.set(undefined));
  openerNow(closing.opener)?.focus();
}

/** The button that opened the action, or the one of the same test id when the view drew it anew. */
function openerNow(opener: HTMLElement): HTMLElement | undefined {
  if (opener.isConnected) return opener;

  return [...document.querySelectorAll<HTMLElement>("[data-testid]")].find(
    ({ dataset }) => dataset.testid === opener.dataset.testid,
  );
}

export type FieldValue = FieldPatch["from"];

/** The answer of G6: `asking` until there is one. */
export type PermissionAnswer = WritePermission | "asking";

/** One write of the plan, with what the dialog knows of it. */
export interface ConfirmedWrite {
  readonly request: WriteRequest;
  /** The value that the confirmation shows, and the one that the object has now. */
  readonly shown: FieldValue;
  readonly live: FieldValue;
  /** Another object has the name now: its uid is not the one that the confirmation showed first. */
  readonly replaced: boolean;
  readonly permission: PermissionAnswer;
}

/** How a write ended that was not accepted. One that found another value is a live value, and no outcome here. */
export interface StandingOutcome {
  readonly request: WriteRequest;
  readonly outcome: Exclude<WriteOutcome, { readonly state: "accepted" | "changed" }>;
}

export interface KnownOfAction {
  readonly plan: ActionPlan;
  readonly writes: readonly ConfirmedWrite[];
  readonly sending: boolean;
  readonly standing?: StandingOutcome;
  /** The dry run of the plan: whether the user may send it, and its answer for the input of now. */
  readonly check?: { readonly permission: PermissionAnswer; readonly outcome?: WriteOutcome };
  readonly typedName: string;
}

export type ConfirmationName =
  | "sending"
  | "gone"
  | "not-allowed"
  | "changed"
  | "input-refused"
  | "asking"
  | "checking"
  | "refused-by-check"
  | "name-to-type"
  | "refused"
  | "moved"
  | "not-known"
  | "not-checked"
  | "ready";

export interface ConfirmationState {
  readonly name: ConfirmationName;
  /** The words of the extension; none when the form says them, or when there is nothing to say. */
  readonly words?: string;
  /** Those of the API server, as they came. */
  readonly message?: string;
  /** The words after the message. */
  readonly after?: string;
  /** The label of the button that takes the live value as the one shown. */
  readonly use?: string;
  /** Whether the confirming button is on. */
  readonly on: boolean;
}

/** What is left to write: a write that would change nothing is not offered (G1). */
export function writesToSend(writes: readonly ConfirmedWrite[]): readonly WriteRequest[] {
  // The request goes from the value shown, which its `test` holds (G2).
  return writes.map(({ request, shown }) => ({ ...request, from: shown })).filter(({ from, to }) => from !== to);
}

/** Whether a write that nobody could tell the end of has arrived: the object has its value now. */
export function arrivedLate({ standing, writes }: Pick<KnownOfAction, "standing" | "writes">): boolean {
  return (
    standing?.outcome.state === "unknown" &&
    writes.some(({ request, live }) => isSameWrite(request, standing.request) && live === standing.request.to)
  );
}

/** The same field of the same object by its names: the uid and the index of an item of a list can change meanwhile. */
export function writeKeyOf({ target, label }: WriteRequest): string {
  return JSON.stringify([target.group, target.resource, target.namespace, target.name, label]);
}

function isSameWrite(one: WriteRequest, other: WriteRequest): boolean {
  return writeKeyOf(one) === writeKeyOf(other);
}

export function notAllowedWordsOf({ verb, target }: WriteRequest): string {
  return `Your account may not ${verb} ${target.resource} in the namespace ${target.namespace}.`;
}

/**
 * The state of the confirmation: the first of the table that holds is said, and the button is on when none that holds
 * turns it off (SPEC-0018, "The confirmation").
 */
export function confirmationOf(known: KnownOfAction): ConfirmationState {
  const holding = statesOf(known);

  return { ...(holding[0] ?? { name: "ready", on: true }), on: holding.every(({ on }) => on) };
}

/** Every state that holds, in the order of the table. */
function statesOf(known: KnownOfAction): ConfirmationState[] {
  const { plan, writes, sending, standing, check, typedName } = known;
  const outcome = standing?.outcome;
  const states: ConfirmationState[] = [];

  if (sending) states.push({ name: "sending", words: "Sent, waiting for the answer.", on: false });

  const replaced = writes.find((write) => write.replaced);

  if (outcome?.state === "gone") states.push({ name: "gone", ...wordsOf(standing), on: false });
  else if (plan.gone !== undefined) states.push({ name: "gone", words: plan.gone, on: false });
  else if (replaced !== undefined) {
    const { request, shown } = replaced;
    const words = outcomeWordsOf({ state: "gone" }, { kind: request.target.kind, from: shown });

    states.push({ name: "gone", ...words, on: false });
  }

  const denied = writes.find(({ permission }) => permission === "denied");

  if (denied !== undefined) {
    states.push({ name: "not-allowed", words: notAllowedWordsOf(denied.request), on: false });
  }

  const changed = arrivedLate(known) ? undefined : writes.find(({ shown, live }) => shown !== live);

  if (changed !== undefined) {
    const { request, shown, live } = changed;
    const words = outcomeWordsOf({ state: "changed", now: live }, { kind: request.target.kind, from: shown });

    states.push({ name: "changed", ...words, use: `Use ${valueWordsOf(live)}`, on: false });
  }

  if (plan.problem !== undefined) states.push({ name: "input-refused", words: plan.problem, on: false });
  else if (writesToSend(writes).length === 0) states.push({ name: "input-refused", on: false });

  if (writes.some(({ permission }) => permission === "asking") || check?.permission === "asking") {
    states.push({ name: "asking", words: "Asking the cluster whether you may do this.", on: false });
  }

  const checked = check === undefined ? undefined : checkStateOf(check, plan.check);

  if (checked?.on === false) states.push(checked);
  // The blanks around it are forgiven, its case is not (P8).
  if (plan.typedName !== undefined && plan.typedName !== typedName.trim()) {
    states.push({ name: "name-to-type", words: `Type ${plan.typedName} to confirm.`, on: false });
  }

  if (outcome?.state === "refused") states.push({ name: "refused", ...wordsOf(standing), on: true });
  if (outcome?.state === "moved") states.push({ name: "moved", ...wordsOf(standing), on: true });
  if (outcome?.state === "unknown") states.push({ name: "not-known", ...wordsOf(standing), on: true });
  if (checked?.on === true) states.push(checked);
  return states;
}

function wordsOf(standing: StandingOutcome | undefined): { words?: string; message?: string } {
  if (standing === undefined) return {};

  const { request, outcome } = standing;

  return outcomeWordsOf(outcome, { kind: request.target.kind, from: request.from });
}

/** What the dry run says, or `undefined` when it found nothing wrong (G10). */
function checkStateOf(
  { permission, outcome }: NonNullable<KnownOfAction["check"]>,
  request: WriteRequest | undefined,
): ConfirmationState | undefined {
  if (request === undefined) return undefined;
  if (permission === "denied") return notChecked(notAllowedWordsOf(request));
  if (outcome === undefined) {
    return {
      name: "checking",
      words: "Checking the number with the control plane. Nothing is written.",
      on: false,
    };
  }
  if (outcome.state === "accepted") return undefined;
  if (outcome.state === "refused") {
    // A 403 is a refusal of the project only for who has the permission: else it can be the missing permission.
    const refuses = [400, 422].includes(outcome.code) || (outcome.code === 403 && permission === "allowed");

    if (!refuses) return notChecked(outcome.message);
    return {
      name: "refused-by-check",
      words: "The control plane would refuse this. Nothing was written.",
      ...(outcome.message === "" ? {} : { message: outcome.message }),
      on: false,
    };
  }
  if (outcome.state === "unknown") return notChecked(outcome.message);
  return notChecked(outcomeWordsOf(outcome, { kind: request.target.kind, from: request.from }).words);
}

function notChecked(why: string): ConfirmationState {
  return {
    name: "not-checked",
    words: "Not checked with the control plane:",
    message: why === "" ? "it gave no answer." : why,
    after: "If it refuses the number, the topology of the Cluster stops, its workers included.",
    on: true,
  };
}
