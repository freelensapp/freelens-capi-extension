/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one open action of the frame, what a spec gives to open one, and the state of its confirmation: a pure function
// of what the dialog knows (SPEC-0018, "The confirmation"). `action-dialog.tsx` draws it.

import { Common } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import { RESTART_WORDS } from "../../common/views/words";
import {
  changesNothing,
  holdsEveryValue,
  outcomeWordsOf,
  questionOf,
  SERVER_NOW,
  shownOf,
  valueWordsOf,
} from "../../common/views/write-requests";

import type { ComponentType } from "react";

import type {
  AccessQuestion,
  CheckRequest,
  FieldPatch,
  NewTarget,
  ObjectCreate,
  RefusalCause,
  WriteOutcome,
  WritePermission,
  WriteRequest,
} from "../../common/views/write-requests";

export interface ActionObject {
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly cluster: string | undefined;
  /**
   * The uid as the action opened, kept by the action. A write of the plan carries the uid that the store has now, and
   * the dialog compares the two: another one is Gone (SPEC-0026), and is never sent.
   */
  readonly uid?: string;
}

/** An `Input` of the host in a form takes `blurOnEnter={false}`: by default it leaves the focus at the first Enter. */
export interface ActionFormProps<Input> {
  readonly input: Input;
  readonly change: (input: Input) => void;
  readonly problem?: string;
  readonly hint?: string;
  /** The errors of the last refusal, of the check or of the send, until the next change of the input (SPEC-0024, P9). */
  readonly causes?: readonly RefusalCause[];
  /** As `Action.plan` has it. */
  readonly now?: FieldValue;
}

/** What the dialog gives the `preview` of a plan. */
export interface ActionPreviewProps {
  /** As `Action.plan` has it. */
  readonly now?: FieldValue;
}

/** The pane at the right of the form (SPEC-0024, P2): `checked` is the answer of the check of this input. */
export interface ActionAsideProps<Input> {
  readonly input: Input;
  readonly checked?: WriteOutcome;
}

export type AcceptedOutcome = Extract<WriteOutcome, { readonly state: "accepted" }>;

export interface Action<Input> {
  /** `Scale MachineDeployment md-md-0-x7k2p`. */
  readonly title: string;
  /** As a function, for an object that is named from what is typed. */
  readonly object: ActionObject | ((input: Input) => ActionObject);
  readonly initial: Input;
  readonly Form?: ComponentType<ActionFormProps<Input>>;
  /** Its presence makes the dialog one of two panes, 1120 px wide. */
  readonly Aside?: ComponentType<ActionAsideProps<Input>>;
  /**
   * What G6 asks when it follows the input: asked again as it changes, not at all while it is undefined, and also while
   * the plan lists no write (SPEC-0024, P14). Without it the writes of the plan are asked for.
   */
  readonly asks?: (input: Input) => AccessQuestion | undefined;
  /** For a long form: Escape closes at once only while nothing was typed, and Enter in a field sends nothing. */
  readonly guarded?: true;
  /** A refusal told after a close has no message of the API server, which can hold a value (SPEC-0024, P13). */
  readonly quiet?: true;
  /** Called once by `openAction`; `closeAction`, and the next action, abort the signal (SPEC-0026). */
  readonly opened?: (signal: AbortSignal) => void;
  /** Called after the dialog closed by an acceptance, and not when the user had closed it before. */
  readonly accepted?: (outcome: AcceptedOutcome, request: WriteRequest) => void;
  /**
   * The object that a store of the action holds at an address, read while the dialog renders: how a create that nobody
   * could tell the end of is seen to have arrived (SPEC-0024, "The requests").
   */
  readonly stored?: (target: NewTarget) => unknown;
  /**
   * Called while the dialog renders, so that the plan follows the stores that it reads. `now` is the value that an answer
   * of the API server gave of the one write of the plan, null for one that is not set, as long as the store has the one
   * of before: the plan says from it what it says from that of the store (SPEC-0018, "The live value").
   */
  readonly plan: (input: Input, now?: FieldValue) => ActionPlan;
}

/** A section of the spec's own, after "What is written" (SPEC-0026). */
export interface ActionList {
  readonly title: string;
  /** Drawn in the mark of a warning. */
  readonly tone?: "warning";
  readonly lines: readonly string[];
}

/** The sentences of the check, for one that is not of a number on a control plane (SPEC-0025). */
export interface CheckWords {
  readonly checking: string;
  readonly refused: string;
  /** Before the why, and after it. */
  readonly notChecked: { readonly before: string; readonly after: string };
}

export interface ActionPlan {
  /** Why nothing can be sent whatever the input, said over the buttons: `This ClusterClass is not ready: ...` */
  readonly notReady?: string;
  /** The fields that are still empty, said over the buttons, each a button that goes to the element of its id. */
  readonly missing?: readonly { readonly label: string; readonly fieldId: string }[];
  /** What is read before the user can confirm: the button is off (SPEC-0026, the state Reading). */
  readonly waiting?: string;
  /** What changed around the input, said with the button on, until the next change (SPEC-0024, "Class changed"). */
  readonly notice?: string;
  /** What a denial says after its own words: `You can copy the object.` */
  readonly afterDenial?: string;
  /** The object has a deletion time: a DELETE that nobody could tell the end of has arrived (SPEC-0021). */
  readonly deleting?: boolean;
  /** Sections of the spec's own, after "What is written". */
  readonly lists?: readonly ActionList[];
  /** A part of its own after the `lists`; one that throws leaves the dialog as it is (SPEC-0025). */
  readonly preview?: ComponentType<ActionPreviewProps>;
  /** A box to tick over the buttons. `of` is what is acknowledged, as text: another text clears the box. */
  readonly acknowledge?: { readonly label: string; readonly of: string };
  readonly checkWords?: CheckWords;
  /**
   * Of a create: whether an answer says that the project did not look at it whole. The check is then a refusal, with
   * these words, which end with no mark of their own, and an acceptance has a notification of its own (SPEC-0024, P10).
   */
  readonly unchecked?: {
    readonly is: (answer: { readonly spec: unknown }) => boolean;
    readonly words: string;
    readonly accepted: string;
  };
  /** The lines of a refusal with causes, in the place of its message, when the form shows some at its fields. */
  readonly refusalLines?: (causes: readonly RefusalCause[]) => readonly string[];
  /** The titles of three parts, for an action that writes nothing to the cluster (SPEC-0022). */
  readonly writesTitle?: string;
  readonly placeTitle?: string;
  readonly notUndoneTitle?: string;
  /** The title of `others`: "Who else writes this number" when it is absent. */
  readonly othersTitle?: string;
  /**
   * Why the form refuses the input: no write is listed. The form says it at its field; the dialog says it over the
   * buttons when there is no form, or when the action has an `Aside`, whose form says the words of each field.
   */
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
  readonly check?: CheckRequest;
  /**
   * What the answer of the check depends on beside its request, as the class of a new Cluster (SPEC-0024, P4): with
   * another text the check goes again, and the answer of before counts no more.
   */
  readonly checkOf?: string;
  /** The values that the plan rests on, as text: another text than the one first shown is "Changed" (SPEC-0019). */
  readonly basis?: string;
  /** What "Changed" says of a plan with a `basis`, and the button that takes the plan of now; none, nothing is left. */
  readonly changed?: { readonly words: string; readonly button?: string };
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
  /** Ends what `Action.opened` began. */
  readonly closing: AbortController;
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
  const next = { id: count, action: action as unknown as Action<unknown>, opener, closing: new AbortController() };
  const before = opened.get();

  runInAction(() => opened.set(next));
  before?.closing.abort();
  // Here and in no effect, which runs twice in development (SPEC-0026).
  try {
    action.opened?.(next.closing.signal);
  } catch (error) {
    Common.logger.error(`[CAPI] ${action.title}: ${String(error)}`);
  }
}

/** Closes the dialog. A request in flight goes on, and its outcome is a notification. */
export function closeAction(): void {
  const closing = opened.get();

  // The dialog of the host calls its `close` at any change of the address (H6).
  if (closing === undefined) return;
  runInAction(() => opened.set(undefined));
  closing.closing.abort();
  openerNow(closing.opener)?.focus();
}

/**
 * The button that opened the action, or, when the view drew it anew, the one of the same test id and the same name, since
 * a table can have one for each of its rows (SPEC-0018, P2); with none of that name, the first of the test id.
 */
function openerNow(opener: HTMLElement): HTMLElement | undefined {
  if (opener.isConnected) return opener;

  const name = opener.getAttribute("aria-label");
  const drawn = [...document.querySelectorAll<HTMLElement>("[data-testid]")].filter(
    ({ dataset }) => dataset.testid === opener.dataset.testid,
  );

  return drawn.find((button) => button.getAttribute("aria-label") === name) ?? drawn[0];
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
  /** The dates that this dialog sent for `SERVER_NOW` with no answer that told their end, by `writeKeyOf` (SPEC-0020). */
  readonly sentDates?: ReadonlyMap<string, readonly string[]>;
  /** The `basis` first shown, or taken since, and whether an answer found another value than the store has. */
  readonly basis?: { readonly shown: string; readonly refuted: boolean };
  /** The dry run of the plan: whether the user may send it, and its answer for the input of now. */
  readonly check?: { readonly permission: PermissionAnswer; readonly outcome?: WriteOutcome };
  readonly typedName: string;
  /** What `Action.asks` asks for the input of now, with its answer; absent when it asks nothing. */
  readonly asked?: { readonly question: AccessQuestion; readonly permission: PermissionAnswer };
  /** The `of` that the box was ticked for. */
  readonly acknowledged?: string;
  /** A create that nobody could tell the end of, which outlasts a change of the input (SPEC-0024, "The requests"). */
  readonly lost?: LostCreate;
  /** The look before the last send could not tell whether the lost create is there, and nothing was sent. */
  readonly notSent?: boolean;
  /** What `Action.stored` gives of the lost create. */
  readonly stored?: unknown;
  /** An Escape was pressed over what was typed (SPEC-0024, "Keyboard"). */
  readonly leaving?: boolean;
}

export interface LostCreate {
  readonly request: ObjectCreate;
  readonly outcome: Extract<WriteOutcome, { readonly state: "unknown" }>;
}

/** A lost create after a later look that did not find it: the words say that nothing is there only when it read so. */
export function lookedAgain<Lost extends LostCreate>(lost: Lost, found: WriteOutcome): Lost {
  return { ...lost, outcome: { ...lost.outcome, read: found.state === "unknown" && found.read } };
}

/** What the user reads when a create was not sent, since the one before it could be there (SPEC-0024, "The requests"). */
export function notSentWordsOf({ target: { kind, namespace, name } }: ObjectCreate): string {
  return `Nothing was sent: the cluster did not say whether the ${kind} ${namespace}/${name} is there now. Send again to look once more.`;
}

export type ConfirmationName =
  | "sending"
  | "gone"
  | "not-allowed"
  | "not-ready"
  | "changed"
  | "input-refused"
  | "reading"
  | "asking"
  | "checking"
  | "refused-by-check"
  | "unchecked"
  | "name-to-type"
  | "to-acknowledge"
  | "refused"
  | "moved"
  | "not-known"
  | "not-checked"
  | "look-again"
  | "warned"
  | "ready";

export interface ConfirmationState {
  readonly name: ConfirmationName;
  /** The words of the extension; none when the form says them, or when there is nothing to say. */
  readonly words?: string;
  /** Those of the API server, as they came. */
  readonly message?: string;
  /** Lines of their own, in the place of the message: warnings, or the causes that no field shows. */
  readonly lines?: readonly string[];
  /** The words after the message. */
  readonly after?: string;
  /** What stands beside the state and leaves the button as it is: a lost create, an Escape over what was typed. */
  readonly beside?: readonly { readonly words: string; readonly message?: string }[];
  /** The fields to go to, said after the words. */
  readonly missing?: ActionPlan["missing"];
  /** The label of the button that takes the live value as the one shown. */
  readonly use?: string;
  /** Whether the confirming button is on. */
  readonly on: boolean;
}

/** The words that the states of the table have by themselves. */
export const STATE_WORDS = {
  acknowledge: "Tick the box to go on.",
  missing: "Still to fill in:",
  warned: "The cluster warns:",
  leaving: "Press Escape again, or Cancel, to lose what you wrote.",
} as const;

/** What a notification of an acceptance adds when the answer had a warning (SPEC-0024, "The notification"). */
export const ACCEPTED_WITH_WARNING = "The cluster answered with a warning.";

export const CONTROL_PLANE_CHECK: CheckWords = {
  checking: "Checking the number with the control plane. Nothing is written.",
  refused: "The control plane would refuse this. Nothing was written.",
  notChecked: {
    before: "Not checked with the control plane:",
    after: "If it refuses the number, the topology of the Cluster stops, its workers included.",
  },
};

/** The titles of a write to the cluster, when the plan has none of its own. */
export const WRITES_TITLE = "What is written";
export const PLACE_TITLE = "Written in";
export const NOT_UNDONE_TITLE = "What is not undone";

export const OTHERS_TITLE = "Who else writes this number";

/** The object that an action names for an input. */
export function objectOf<Input>({ object }: Action<Input>, input: Input): ActionObject {
  return typeof object === "function" ? object(input) : object;
}

/** What is left to write: a write that would change nothing is not offered (G1). */
export function writesToSend(writes: readonly ConfirmedWrite[]): readonly WriteRequest[] {
  // The request goes from the value shown, which its `test` holds (G2).
  return writes
    .filter(({ request, shown }) => !changesNothing(request, shown))
    .map(({ request, shown }) => withFrom(request, shown));
}

/** The same write, from another value. */
export function withFrom(request: WriteRequest, from: FieldValue): WriteRequest {
  switch (request.verb) {
    case "patch":
      return { ...request, from };
    case "annotate":
      return { ...request, from: from === null ? null : String(from) };
    default:
      return request;
  }
}

/** Whether a lost create is in a store with every value that was sent (SPEC-0024, "The requests"). */
export function lostArrived({ lost, stored }: Pick<KnownOfAction, "lost" | "stored">): boolean {
  return lost !== undefined && holdsEveryValue(lost.request.body, stored);
}

/**
 * Whether a write that nobody could tell the end of has arrived: the object has its value now, it is going or gone
 * after a DELETE (SPEC-0021), or a store has what was created.
 */
export function arrivedLate(
  known: Pick<KnownOfAction, "plan" | "standing" | "sentDates" | "writes" | "lost" | "stored">,
): boolean {
  return lostArrived(known) || standingArrived(known);
}

/** Whether a value is a date that this dialog sent for that write. */
export function isSentDate(sentDates: KnownOfAction["sentDates"], request: WriteRequest, value: unknown): boolean {
  return sentDates?.get(writeKeyOf(request))?.some((date) => date === value) ?? false;
}

function standingArrived({
  plan,
  standing,
  sentDates,
  writes,
}: Pick<KnownOfAction, "plan" | "standing" | "sentDates" | "writes">): boolean {
  // Each send of a date makes another, so that any of those that were sent is one, whatever came of the sends after it.
  if (writes.some(({ request, live }) => isSentDate(sentDates, request, live))) return true;
  if (standing?.outcome.state !== "unknown") return false;

  const same = writes.filter(({ request }) => isSameWrite(request, standing.request));

  if (standing.request.verb === "delete") {
    return plan.deleting === true || plan.gone !== undefined || same.some(({ replaced }) => replaced);
  }
  return same.some(({ live }) => changesNothing(standing.request, live));
}

/**
 * Whether a write is on the object that the action was opened on, by its names, and that is another one now. The uid of
 * the write is that of the store: one that the plan took from the opening would never differ (SPEC-0026).
 */
export function isReplaced({ kind, namespace, name, uid }: ActionObject, { target }: WriteRequest): boolean {
  return (
    uid !== undefined &&
    "uid" in target &&
    target.uid !== uid &&
    target.kind === kind &&
    target.namespace === namespace &&
    target.name === name
  );
}

/** The same field of the same object by its names: the uid and the index of an item of a list can change meanwhile. */
export function writeKeyOf(request: WriteRequest): string {
  const { group, resource, namespace, name } = request.target;

  switch (request.verb) {
    case "patch":
      return JSON.stringify([group, resource, namespace, name, request.label]);
    case "annotate":
      return JSON.stringify([group, resource, namespace, name, "annotate", request.key]);
    case "delete":
      return JSON.stringify([group, resource, namespace, name, "delete"]);
    case "kubeconfig":
      return JSON.stringify([group, resource, namespace, name, "kubeconfig", request.message.act]);
    // Its name follows what is typed.
    case "create":
      return JSON.stringify([group, resource, "create"]);
  }
}

function isSameWrite(one: WriteRequest, other: WriteRequest): boolean {
  return writeKeyOf(one) === writeKeyOf(other);
}

export function notAllowedWordsOf({ verb, target }: AccessQuestion): string {
  // The one question on one name of a kind that no view lists (SPEC-0022, P15).
  if (verb === "get") return `Your account may not get the Secret ${target.name} in the namespace ${target.namespace}.`;

  return `Your account may not ${verb} ${target.resource} in the namespace ${target.namespace}.`;
}

/**
 * The state of the confirmation: the first of the table that holds is said, and the button is on when none that holds
 * turns it off (SPEC-0018, "The confirmation").
 */
export function confirmationOf(known: KnownOfAction): ConfirmationState {
  const holding = statesOf(known);
  const beside = besideOf(known);

  return {
    ...(holding[0] ?? { name: "ready", on: true }),
    ...(beside.length === 0 ? {} : { beside }),
    on: holding.every(({ on }) => on),
  };
}

function besideOf({ lost, notSent, leaving }: KnownOfAction): NonNullable<ConfirmationState["beside"]> {
  return [
    ...(lost === undefined ? [] : [outcomeWordsOf(lost.outcome, shownOf(lost.request))]),
    ...(lost === undefined || notSent !== true ? [] : [{ words: notSentWordsOf(lost.request) }]),
    ...(leaving === true ? [{ words: STATE_WORDS.leaving }] : []),
  ];
}

/** Every state that holds, in the order of the table. */
function statesOf(known: KnownOfAction): ConfirmationState[] {
  const { plan, writes, sending, standing, check, typedName, asked, acknowledged } = known;
  const outcome = standing?.outcome;
  const states: ConfirmationState[] = [];

  if (sending) states.push({ name: "sending", words: "Sent, waiting for the answer.", on: false });

  // What was asked and has arrived is neither gone nor changed: the dialog ends with it.
  const late = standingArrived(known);
  const replaced = writes.find((write) => write.replaced);

  if (outcome?.state === "gone") states.push({ name: "gone", ...wordsOf(standing, plan), on: false });
  else if (!late && plan.gone !== undefined) states.push({ name: "gone", words: plan.gone, on: false });
  else if (!late && replaced !== undefined) {
    states.push({ name: "gone", ...outcomeWordsOf({ state: "gone" }, shownOf(replaced.request)), on: false });
  }

  const denied = writes.find(({ permission }) => permission === "denied");
  const deniedQuestion =
    asked?.permission === "denied" ? asked.question : denied === undefined ? undefined : questionOf(denied.request);

  if (deniedQuestion !== undefined) {
    const words = [notAllowedWordsOf(deniedQuestion), plan.afterDenial].filter((part) => part !== undefined);

    states.push({ name: "not-allowed", words: words.join(" "), on: false });
  }

  if (plan.notReady !== undefined) states.push({ name: "not-ready", words: plan.notReady, on: false });

  const changed = late ? undefined : writes.find(({ shown, live }) => shown !== live);
  const otherBasis = late ? undefined : otherBasisOf(known);

  if (otherBasis !== undefined) states.push(otherBasis);
  else if (changed !== undefined) states.push(changedStateOf(changed));

  if (plan.missing !== undefined && plan.missing.length > 0) {
    states.push({ name: "input-refused", words: STATE_WORDS.missing, missing: plan.missing, on: false });
  } else if (plan.problem !== undefined) states.push({ name: "input-refused", words: plan.problem, on: false });
  else if (plan.waiting === undefined && !late && writesToSend(writes).length === 0)
    states.push({ name: "input-refused", ...nothingLeftOf(plan), on: false });

  if (plan.waiting !== undefined) states.push({ name: "reading", words: plan.waiting, on: false });

  if (
    writes.some(({ permission }) => permission === "asking") ||
    check?.permission === "asking" ||
    asked?.permission === "asking"
  ) {
    states.push({ name: "asking", words: "Asking the cluster whether you may do this.", on: false });
  }

  const checked = check === undefined ? undefined : checkStateOf(check, plan);

  // Checking, Refused by a check, Unchecked.
  if (checked?.on === false) states.push(checked);
  // The blanks around it are forgiven, its case is not (P8).
  if (plan.typedName !== undefined && plan.typedName !== typedName.trim()) {
    states.push({ name: "name-to-type", words: `Type ${plan.typedName} to confirm.`, on: false });
  }
  // Another text than the one that it was ticked for clears the box (SPEC-0025, P9).
  if (plan.acknowledge !== undefined && plan.acknowledge.of !== acknowledged) {
    states.push({ name: "to-acknowledge", words: STATE_WORDS.acknowledge, on: false });
  }

  if (outcome?.state === "refused") states.push({ name: "refused", ...wordsOf(standing, plan), on: true });
  // Of a kubeconfig, in its own words (SPEC-0022, "The outcomes").
  if (outcome?.state === "told") states.push({ name: "refused", ...wordsOf(standing, plan), on: true });
  if (outcome?.state === "moved") states.push({ name: "moved", ...wordsOf(standing, plan), on: true });
  if (outcome?.state === "unknown") states.push({ name: "not-known", ...wordsOf(standing, plan), on: true });
  if (checked?.name === "not-checked") states.push(checked);
  if (plan.notice !== undefined) states.push({ name: "look-again", words: plan.notice, on: true });
  if (checked?.name === "warned") states.push(checked);
  return states;
}

function changedStateOf({ request, shown, live }: ConfirmedWrite): ConfirmationState {
  const words = outcomeWordsOf({ state: "changed", now: live }, shownOf(withFrom(request, shown)));

  if (request.verb !== "annotate") {
    const isDate = request.verb === "patch" && request.to === SERVER_NOW;

    return { name: "changed", ...words, use: isDate ? RESTART_WORDS.goOn : `Use ${valueWordsOf(live)}`, on: false };
  }
  // A mark that somebody else set or took off as it was asked leaves nothing to do (SPEC-0021).
  return { name: "changed", ...words, ...(changesNothing(request, live) ? {} : { use: "Use it" }), on: false };
}

/** "Changed" of a plan with a `basis`: with no button while the store has nothing newer than an answer that refuted it. */
function otherBasisOf({ plan, basis }: KnownOfAction): ConfirmationState | undefined {
  if (basis === undefined || plan.gone !== undefined || plan.problem !== undefined) return undefined;

  const moved = plan.basis !== basis.shown;

  if (!moved && !basis.refuted) return undefined;
  return { name: "changed", words: plan.changed?.words, use: moved ? plan.changed?.button : undefined, on: false };
}

/** The words of a plan with a `basis` that has nothing left as the confirmation opens: no other was shown before it. */
function nothingLeftOf({ changed }: ActionPlan): { words?: string } {
  return changed === undefined || changed.button !== undefined ? {} : { words: changed.words };
}

function wordsOf(
  standing: StandingOutcome | undefined,
  plan: ActionPlan,
): Pick<ConfirmationState, "words" | "message" | "lines"> {
  if (standing === undefined) return {};

  const { request, outcome } = standing;
  const { words, message } = outcomeWordsOf(outcome, shownOf(request));

  return { words, ...reasonOf(outcome, message, plan) };
}

// The message of the API server says every cause in one line: the lines of the plan take its place (SPEC-0024, P9).
function reasonOf(
  outcome: WriteOutcome,
  message: string | undefined,
  { refusalLines }: ActionPlan,
): Pick<ConfirmationState, "message" | "lines"> {
  const causes = outcome.state === "refused" ? (outcome.causes ?? []) : [];

  if (causes.length > 0 && refusalLines !== undefined) return { lines: refusalLines(causes) };
  return message === undefined || message === "" ? {} : { message };
}

/** What the dry run says, or `undefined` when it found nothing wrong (G10). */
function checkStateOf(
  { permission, outcome }: NonNullable<KnownOfAction["check"]>,
  plan: ActionPlan,
): ConfirmationState | undefined {
  const { check: request, checkWords = CONTROL_PLANE_CHECK } = plan;

  if (request === undefined) return undefined;
  if (permission === "denied") return notChecked(notAllowedWordsOf(questionOf(request)), checkWords);
  if (outcome === undefined) return { name: "checking", words: checkWords.checking, on: false };
  if (outcome.state === "accepted") return answeredStateOf(outcome, plan);
  if (outcome.state === "refused") {
    if (!isRefusalOfCheck(outcome.code, request, permission)) return notChecked(outcome.message, checkWords);
    return {
      name: "refused-by-check",
      words: checkWords.refused,
      ...reasonOf(outcome, outcome.message, plan),
      on: false,
    };
  }
  if (outcome.state === "unknown") return notChecked(outcome.message, checkWords);
  return notChecked(outcomeWordsOf(outcome, shownOf(request)).words, checkWords);
}

function isRefusalOfCheck(code: number, { verb }: CheckRequest, permission: PermissionAnswer): boolean {
  // A 403 is a refusal of the project only for who has the permission: else it can be the missing permission.
  if (code === 403) return permission === "allowed";
  // The name of a create is taken, or its namespace is not there.
  return code === 400 || code === 422 || (verb === "create" && (code === 404 || code === 409));
}

/** A check that found nothing wrong, but was not made whole, or has a warning (SPEC-0024, P10). */
function answeredStateOf({ answer, warnings = [] }: AcceptedOutcome, plan: ActionPlan): ConfirmationState | undefined {
  const lines = warnings.length === 0 ? {} : { lines: warnings };

  if (answer !== undefined && plan.unchecked?.is(answer) === true) {
    const mark = warnings.length === 0 ? "." : ":";

    return { name: "unchecked", words: `${plan.unchecked.words}${mark}`, ...lines, on: false };
  }
  return warnings.length === 0 ? undefined : { name: "warned", words: STATE_WORDS.warned, ...lines, on: true };
}

function notChecked(why: string, { notChecked: { before, after } }: CheckWords): ConfirmationState {
  return { name: "not-checked", words: before, message: why === "" ? "it gave no answer." : why, after, on: true };
}
