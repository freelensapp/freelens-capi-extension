/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one confirmation of the actions (SPEC-0018, "The confirmation"), mounted once for the frame. It draws the open
// action of `action-state.ts`, asks whether the user may do it (G6), sends its dry run (G10) and, when the user
// confirms, its writes, through `cluster-writes.ts` alone (G8). A write starts from the submit of the form, never from
// an effect, and goes on when the dialog closes: its outcome is then a notification of the host (G7).

import { Common, Renderer } from "@freelensapp/extensions";
import { observer } from "mobx-react";
import { Fragment, useEffect, useId, useRef, useState } from "react";
import {
  fromOf,
  outcomeWordsOf,
  questionOf,
  quietRefusalOf,
  SERVER_NOW,
  shownOf,
  writeLineOf,
} from "../../common/views/write-requests";
import { DatedText } from "../components/marks";
import styles from "./action-dialog.module.scss";
import {
  ACCEPTED_WITH_WARNING,
  arrivedLate,
  closeAction,
  confirmationOf,
  isReplaced,
  isSentDate,
  lookedAgain,
  lostArrived,
  NOT_UNDONE_TITLE,
  notSentWordsOf,
  OTHERS_TITLE,
  objectOf,
  openedAction,
  PLACE_TITLE,
  WRITES_TITLE,
  withFrom,
  writeKeyOf,
  writesToSend,
} from "./action-state";
import { checkWrite, lookFor, mayDo, mayWrite, sendWrite } from "./cluster-writes";

import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from "react";

import type {
  AccessQuestion,
  CheckRequest,
  NewTarget,
  RefusalCause,
  WriteOutcome,
  WritePermission,
  WriteRequest,
} from "../../common/views/write-requests";
import type {
  AcceptedOutcome,
  ActionList,
  ActionPlan,
  ConfirmationState,
  FieldValue,
  KnownOfAction,
  LostCreate,
  OpenedAction,
  PermissionAnswer,
  StandingOutcome,
} from "./action-state";

const {
  Catalog,
  Component: { Button, Checkbox, Dialog, DrawerItem, DrawerTitle, ErrorBoundary, Icon, Input, Notifications },
} = Renderer;

// The dry run of an input starts when the user has stopped typing it (SPEC-0018, P6).
const CHECK_DELAY = 500;

// The dialog is mounted anew for each action, so that nothing of one stays for the next. The one of the host closes on
// Escape, on a click outside and at any change of the address, and one Escape leaves the drawer under it open (H6). One
// that is `pinned` hears the change of the address alone (SPEC-0024, H3).
export const ActionDialog = observer(() => {
  const opened = openedAction();

  if (opened === undefined) return null;
  return (
    <Dialog
      key={opened.id}
      isOpen
      animated={false}
      pinned={opened.action.guarded === true}
      close={closeAction}
      data-testid="capi-action-dialog"
    >
      <ErrorBoundary resetKey={String(opened.id)}>
        <Confirmation opened={opened} />
      </ErrorBoundary>
    </Dialog>
  );
});

// The value that the confirmation shows, with the uid of the object that had it.
interface Shown {
  readonly uid: string;
  readonly value: FieldValue;
}

// A value that an answer of the API server gave, which holds until the store leaves the value that it had then.
interface Answered {
  readonly value: FieldValue;
  readonly stored: FieldValue;
}

// A create that nobody could tell the end of, with the plan that was confirmed for it.
interface LostWithPlan extends LostCreate {
  readonly plan: ActionPlan;
}

type ToldOutcome = Extract<WriteOutcome, { readonly state: "told" }>;

type ByWrite<Value> = ReadonlyMap<string, Value>;

function withEntry<Value>(map: ByWrite<Value>, key: string, value: Value): ByWrite<Value> {
  return new Map([...map, [key, value]]);
}

// The question of G6 is on a verb, a resource, a namespace and a name, whatever the field.
function questionKeyOf({ verb, target }: AccessQuestion): string {
  return JSON.stringify([verb, target.group, target.resource, target.namespace, target.name]);
}

// The value that the store has of a write; a deletion and a create have none.
const storedOf = fromOf;

// The value that a write that was accepted leaves. The time of the API server is alone in its plan, so that nothing is
// left to send after it.
function valueAfter(request: WriteRequest): FieldValue {
  if (request.verb !== "patch" && request.verb !== "annotate") return null;
  return request.to === SERVER_NOW ? null : request.to;
}

function uidOf({ target }: WriteRequest): string {
  return "uid" in target ? target.uid : "";
}

const Confirmation = observer(({ opened }: { opened: OpenedAction }) => {
  const { action } = opened;
  const { Aside, Form } = action;
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState(action.initial);
  const object = objectOf(action, input);
  const [typedName, setTypedName] = useState("");
  const [shown, setShown] = useState<ByWrite<Shown>>(new Map());
  const [answered, setAnswered] = useState<ByWrite<Answered>>(new Map());
  const [permissions, setPermissions] = useState<ByWrite<WritePermission>>(new Map());
  const [checked, setChecked] = useState<{ readonly key: string; readonly outcome: WriteOutcome }>();
  const [standing, setStanding] = useState<StandingOutcome>();
  // The date of each write of `SERVER_NOW` that nobody could tell the end of: a second send makes another (SPEC-0020).
  const [sentDates, setSentDates] = useState<ByWrite<readonly string[]>>(new Map());
  const [lost, setLost] = useState<LostWithPlan>();
  const [notSent, setNotSent] = useState(false);
  const [acknowledged, setAcknowledged] = useState<string>();
  const [sending, setSending] = useState(false);
  // The writes that an action of several has sent, when a later one stopped it.
  const [written, setWritten] = useState<readonly string[]>([]);
  // The state follows the render, and two submits can come before one.
  const inFlight = useRef(false);
  // The plan of the last send: that of now can say something else, once the object has the value.
  const sentPlan = useRef<ActionPlan>(undefined);
  // The `basis` first shown, or taken since; the last plan that had it, which is drawn while that of now has another; and
  // the one that an answer refuted, until the store has a newer one (SPEC-0019).
  const [basis, setBasis] = useState<string>();
  const kept = useRef<ActionPlan>(undefined);
  const [refuted, setRefuted] = useState<string>();

  const liveOf = (request: WriteRequest): FieldValue => {
    const answer = answered.get(writeKeyOf(request));

    return answer !== undefined && answer.stored === storedOf(request) ? answer.value : storedOf(request);
  };
  // What the action says for the input. A value that an answer gave is the one that its words start from, as that of the
  // store is; the write keeps the value of the store, by which the answer is seen to be over. One value is of one write,
  // and an answer refutes a plan with a `basis` as a whole.
  const planOf = (): { readonly plan: ActionPlan; readonly given?: FieldValue } => {
    const plan = action.plan(input);
    const [write, another] = plan.writes;

    if (write === undefined || another !== undefined || plan.basis !== undefined) return { plan };

    const given = liveOf(write);

    if (given === storedOf(write)) return { plan };

    const { writes, ...said } = action.plan(input, given);

    return { plan: { ...said, writes: writes.map((each) => withFrom(each, storedOf(write))) }, given };
  };
  // An action that asks for itself asks one question, whose answer is that of its writes and of its check.
  const question = action.asks?.(input);
  const asked =
    question === undefined
      ? undefined
      : { question, permission: permissions.get(questionKeyOf(question)) ?? ("asking" as const) };
  const permissionOf = (request: WriteRequest): PermissionAnswer =>
    action.asks === undefined
      ? (permissions.get(questionKeyOf(questionOf(request))) ?? "asking")
      : (asked?.permission ?? "not-known");
  const guard = useGuard(action.guarded === true);
  const knownOf = (plan: ActionPlan): KnownOfAction => ({
    plan,
    writes: plan.writes.map((request) => {
      const first = shown.get(writeKeyOf(request));
      // A plan with a `basis` can have another write by now, so its object is that of the plan that is kept.
      const [write] = kept.current?.writes ?? [];
      const uid = write === undefined ? first?.uid : uidOf(write);

      return {
        request,
        live: liveOf(request),
        shown: first === undefined || plan.basis !== undefined ? storedOf(request) : first.value,
        replaced: (uid !== undefined && uid !== uidOf(request)) || isReplaced(object, request),
        permission: permissionOf(request),
      };
    }),
    sending,
    standing,
    sentDates,
    basis: basis === undefined ? undefined : { shown: basis, refuted: refuted === plan.basis },
    check:
      plan.check === undefined
        ? undefined
        : {
            permission: permissionOf(plan.check),
            outcome: checked?.key === checkKeyOf(plan.check, plan.checkOf) ? checked.outcome : undefined,
          },
    typedName,
    asked,
    acknowledged,
    lost,
    notSent,
    stored: lost === undefined ? undefined : action.stored?.(lost.request.target),
    leaving: guard.leaving,
  });

  const { plan, given } = planOf();
  const known = knownOf(plan);
  const state = confirmationOf(known);
  const drawn = basis === undefined || plan.basis === basis ? plan : (kept.current ?? plan);
  const toSend = drawn.problem === undefined ? writesToSend(knownOf(drawn).writes) : [];

  usePermissions(
    action.asks === undefined ? questionsOf(plan) : question === undefined ? [] : [askedBy(question)],
    (key, permission) => setPermissions((map) => withEntry(map, key, permission)),
  );
  useCheck(checkToSend(known), plan.checkOf, (key, outcome) => setChecked({ key, outcome }));
  useFocus(root, sending);

  // The first value of each write is the one shown, and an answer goes once the store has moved. An answer can come
  // between the render and this effect: it adds to the maps of then, and takes away only what it has seen.
  useEffect(() => {
    const unseen = plan.writes.filter((request) => !shown.has(writeKeyOf(request)));
    const followed = plan.writes.flatMap((request) => {
      const answer = answered.get(writeKeyOf(request));

      return answer !== undefined && answer.stored !== storedOf(request) ? [answer] : [];
    });

    if (unseen.length > 0) {
      setShown(
        (map) =>
          new Map([
            ...unseen.map((write) => [writeKeyOf(write), { uid: uidOf(write), value: storedOf(write) }] as const),
            ...map,
          ]),
      );
    }
    if (followed.length > 0) {
      setAnswered((map) => new Map([...map].filter(([, answer]) => !followed.includes(answer))));
    }
    // The box is ticked for one text, and does not come back with it (SPEC-0025, P9).
    if (acknowledged !== undefined && plan.acknowledge?.of !== acknowledged) setAcknowledged(undefined);
  });

  useEffect(() => {
    if (plan.basis === undefined || plan.problem !== undefined || plan.gone !== undefined) return;
    if (basis === undefined) setBasis(plan.basis);
    if ((basis ?? plan.basis) === plan.basis && !known.writes.some(({ replaced }) => replaced)) kept.current = plan;
    if (refuted !== undefined && refuted !== plan.basis) setRefuted(undefined);
  });

  const isOpen = () => openedAction() === opened;

  // The dialog goes, and the outcome is told once (G7). `ok` hides by itself; the others stay until they are closed.
  const end = (confirmed: ActionPlan, request: WriteRequest, outcome: AcceptedOutcome) => {
    const wasOpen = isOpen();
    const { kind, words } = acceptanceOf(confirmed, outcome);

    if (wasOpen) closeAction();
    if (kind === "ok" && wasOpen) Notifications.ok(words);
    else Notifications.info(words);
    // The user who closed the dialog is elsewhere (SPEC-0024, "After it").
    if (wasOpen) action.accepted?.(outcome, request);
  };
  const logDefect = (error: unknown) => Common.logger.error(`[CAPI] ${action.title}: ${String(error)}`);

  // The outcome of a kubeconfig says by itself what becomes of the dialog (SPEC-0022, "The outcomes").
  const endTold = (request: WriteRequest, outcome: ToldOutcome) => {
    const wasOpen = isOpen();

    switch (outcome.end) {
      case "back":
        return;
      case "kept":
        if (wasOpen) setStanding({ request, outcome });
        else Notifications.error([`${action.title}:`, outcome.words, outcome.message].filter(Boolean).join(" "));
        return;
      case "warned":
        if (wasOpen) closeAction();
        Notifications.error(outcome.words);
        return;
      case "done":
        if (wasOpen) closeAction();
        if (wasOpen) Notifications.ok(outcome.words);
        else Notifications.info(outcome.words);
    }
  };

  // A write is accepted while others of its plan are not sent: its value is the one shown from here on.
  const settle = (request: WriteRequest) => {
    const key = writeKeyOf(request);
    const now = known.writes.find((write) => writeKeyOf(write.request) === key)?.request ?? request;
    const value = valueAfter(request);

    setShown((map) => withEntry(map, key, { uid: uidOf(request), value }));
    setAnswered((map) => withEntry(map, key, { value, stored: storedOf(now) }));
    setWritten((lines) => [...lines, writeLineOf(request).request]);
  };

  // "Not known" ends when the store shows what was asked: the write had arrived. The effect sends nothing, and leaves a
  // send in flight its own end.
  const late = arrivedLate(known);
  // The write that arrived: that of a date can have no outcome that stands any more, once a second one was sent.
  const arrived =
    standing?.request ?? known.writes.find(({ request, live }) => isSentDate(sentDates, request, live))?.request;

  useEffect(() => {
    if (!late || inFlight.current || !isOpen()) return;
    if (lost !== undefined && lostArrived(known)) end(lost.plan, lost.request, ARRIVED);
    else if (arrived === undefined) return;
    else if (writesToSend(known.writes).some((request) => writeKeyOf(request) !== writeKeyOf(arrived))) {
      settle(arrived);
      setStanding(undefined);
    } else end(sentPlan.current ?? plan, arrived, ARRIVED);
  }, [late, sending]);

  // A check that finds the name of the lost create taken: it can be that one (SPEC-0024, "The requests").
  const lostNameTaken = lost !== undefined && isTaken(known, lost);

  useEffect(() => {
    if (!lostNameTaken || lost === undefined) return undefined;

    const controller = new AbortController();

    void lookFor(lost.request, controller.signal).then((found) => {
      if (controller.signal.aborted || inFlight.current || !isOpen()) return;
      if (found.state === "accepted") end(lost.plan, lost.request, found);
      else setLost((now) => (now === lost ? lookedAgain(lost, found) : now));
    });
    return () => controller.abort();
  }, [lostNameTaken]);

  const send = async (confirmed: ActionPlan, requests: readonly WriteRequest[]) => {
    const sent: string[] = [];
    let accepted: AcceptedOutcome = { state: "accepted", late: false };

    inFlight.current = true;
    sentPlan.current = confirmed;
    setSending(true);
    setStanding(undefined);
    setNotSent(false);
    try {
      if (lost !== undefined) {
        // The earlier create can have arrived meanwhile, and a second one of another name would make two. It is part of
        // the send, which goes on when the dialog closes.
        const found = await lookFor(lost.request, new AbortController().signal);

        if (found.state === "accepted") {
          end(lost.plan, lost.request, found);
          return;
        }
        setLost(lookedAgain(lost, found));
        // Nobody knows whether it is there: the same name again cannot make two, another one can.
        if (found.state === "unknown" && !found.read && requests.some(({ target }) => !isNameOf(target, lost))) {
          if (isOpen()) setNotSent(true);
          else Notifications.info(`${action.title}: ${notSentWordsOf(lost.request)}`);
          return;
        }
      }
      for (const [index, request] of requests.entries()) {
        const outcome = await sendWrite(request);

        if (outcome.state === "accepted") {
          accepted = { ...outcome, late: accepted.late || outcome.late };
          sent.push(writeLineOf(request).request);
          if (index < requests.length - 1) settle(request);
          continue;
        }
        // The first of two sends arrived, and the second found it.
        if (outcome.state === "changed" && isSentDate(sentDates, request, outcome.now)) {
          end(confirmed, request, ARRIVED);
          return;
        }
        if (outcome.state === "told") {
          endTold(request, outcome);
          return;
        }
        if (!isOpen()) {
          const before = sent.length === 0 ? undefined : `Written before it: ${sent.join(", ")}.`;
          const text = [...endWordsOf(action, confirmed, request, outcome), before]
            .filter((part) => part !== undefined)
            .join(" ");

          if (outcome.state === "refused") Notifications.error(text);
          // The date of the object, in the time of the host as in the dialog.
          else if (outcome.state === "changed" && request.verb === "patch" && request.to === SERVER_NOW)
            Notifications.info(<DatedText text={text} />);
          else Notifications.info(text);
        } else if (outcome.state === "changed" && confirmed.basis !== undefined) setRefuted(confirmed.basis);
        else if (outcome.state === "changed") {
          const now = known.writes.find((write) => writeKeyOf(write.request) === writeKeyOf(request))?.request;

          setAnswered((map) =>
            withEntry(map, writeKeyOf(request), { value: fieldValueOf(outcome.now), stored: storedOf(now ?? request) }),
          );
        } else if (request.verb === "create" && outcome.state === "unknown") {
          setLost({ request, outcome, plan: confirmed });
        } else {
          setStanding({ request, outcome });
          if (outcome.state === "unknown" && outcome.sent !== undefined) {
            const key = writeKeyOf(request);
            const { sent: date } = outcome;

            setSentDates((map) => withEntry(map, key, [...(map.get(key) ?? []), date]));
          }
        }
        return;
      }

      const last = requests.at(-1);

      if (last !== undefined) end(confirmed, last, accepted);
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || !isOpen()) return;

    // The store can have moved since the last render.
    const latest = knownOf(planOf().plan);

    if (!confirmationOf(latest).on) return;
    // `sendWrite` throws on a write that is not on its list: a defect of the action, and nothing was sent.
    send(latest.plan, writesToSend(latest.writes)).catch(logDefect);
  };

  const change = (next: unknown) => {
    setInput(next);
    guard.typed();
    // "Refused", "Moved" and "Not known" are of the input before; an object that is gone stays gone, and a lost create
    // stays with the name that was sent.
    setStanding((outcome) => (outcome?.outcome.state === "gone" ? outcome : undefined));
    setNotSent(false);
  };

  const useLive = () => {
    setBasis(plan.basis);
    setShown(
      (map) =>
        new Map([
          ...map,
          ...known.writes.map(
            ({ request, live }) => [writeKeyOf(request), { uid: uidOf(request), value: live }] as const,
          ),
        ]),
    );
  };

  const form =
    Form === undefined ? null : (
      <fieldset disabled={sending}>
        <Form
          input={input}
          change={change}
          problem={plan.problem}
          hint={plan.hint}
          causes={causesOf(known.check?.outcome) ?? causesOf(standing?.outcome)}
          now={given}
        />
      </fieldset>
    );
  const Preview = plan.preview;
  // With no form a problem takes the line over the buttons, and there is nothing to confirm (SPEC-0026, U4).
  const nameless = Form === undefined && plan.problem !== undefined;

  return (
    <div
      ref={root}
      className={Aside === undefined ? styles.dialog : `${styles.dialog} ${styles.wide}`}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDownCapture={ignoreHeldEnter}
      onKeyDown={action.guarded === true ? ignoreEnterInField : undefined}
      data-testid="capi-action"
    >
      <h2 id={titleId} className={styles.title}>
        {action.title}
      </h2>
      {/* The checks of the browser would stop a submit with words of their own. */}
      <form noValidate onSubmit={submit} className={styles.form}>
        <div className={styles.content} data-testid="capi-action-content">
          {object.namespace === "" ? null : <DrawerItem name="Namespace">{object.namespace}</DrawerItem>}
          {object.cluster === undefined ? null : <DrawerItem name="Cluster">{object.cluster}</DrawerItem>}
          <DrawerItem name={drawn.placeTitle ?? PLACE_TITLE}>{Catalog.getActiveCluster()?.name}</DrawerItem>
          {Aside === undefined ? (
            form
          ) : (
            <div className={styles.panes}>
              <div className={styles.fields}>{form}</div>
              <div className={styles.aside} data-testid="capi-action-aside">
                <Aside input={input} checked={known.check?.outcome} />
              </div>
            </div>
          )}
          <div className={Aside === undefined ? undefined : styles.parts}>
            <Part title="Written already" lines={written} />
            <Part
              title={drawn.writesTitle ?? WRITES_TITLE}
              lines={toSend.map((request) => {
                const line = writeLineOf(request);

                return (
                  <div key={writeKeyOf(request)} className={styles.write}>
                    <div>{line.request}</div>
                    {[line.field, ...(line.also ?? [])].map((field) =>
                      field === undefined ? null : (
                        <div key={field}>
                          <DatedText text={field} />
                        </div>
                      ),
                    )}
                  </div>
                );
              })}
            />
            {(drawn.lists ?? []).map((list, index) => (
              <ListPart key={index} list={list} />
            ))}
            {Preview === undefined ? null : (
              <div data-testid="capi-action-preview">
                <ErrorBoundary resetKey={`${object.kind} ${object.namespace}/${object.name}`}>
                  <Preview now={given} />
                </ErrorBoundary>
              </div>
            )}
            <Part title="What happens then" lines={drawn.then} />
            <Part title={drawn.othersTitle ?? OTHERS_TITLE} lines={drawn.others} />
            <Part title={drawn.notUndoneTitle ?? NOT_UNDONE_TITLE} lines={drawn.notUndone} />
          </div>
        </div>
        <div className={styles.footer}>
          <div role="status" className={styles.state} data-testid="capi-action-state" data-state={state.name}>
            <StateWords
              state={state}
              inForm={
                state.name === "input-refused" &&
                state.missing === undefined &&
                Form !== undefined &&
                // The fields beside a pane scroll by themselves, and the refused one can be out of sight (SPEC-0024).
                Aside === undefined
              }
            />
          </div>
          <div role="status" className={styles.state} data-testid="capi-action-beside">
            {(state.beside ?? []).map(({ words, message }) => (
              <Fragment key={words}>
                <p>{words}</p>
                {message === undefined ? null : <p className={styles.message}>{message}</p>}
              </Fragment>
            ))}
          </div>
          {/* Under the line that asks for it, and never scrolled away. */}
          {drawn.typedName === undefined || nameless ? null : (
            <fieldset disabled={sending} className={styles.name}>
              <DrawerItem name="Name">
                <Input
                  value={typedName}
                  onChange={setTypedName}
                  blurOnEnter={false}
                  aria-label={`Type ${drawn.typedName} to confirm`}
                  data-testid="capi-action-name"
                />
              </DrawerItem>
            </fieldset>
          )}
          {plan.acknowledge === undefined ? null : (
            <fieldset disabled={sending} className={styles.acknowledge}>
              <Checkbox
                label={plan.acknowledge.label}
                value={acknowledged === plan.acknowledge.of}
                onChange={(ticked: boolean) => setAcknowledged(ticked ? plan.acknowledge?.of : undefined)}
                {...{ "data-testid": ACKNOWLEDGE }}
              />
            </fieldset>
          )}
          <div className={styles.buttons}>
            {state.use === undefined ? null : (
              <Button className={styles.use} label={state.use} onClick={useLive} data-testid="capi-action-use" />
            )}
            <Button plain label={sending ? "Close" : "Cancel"} onClick={closeAction} data-testid="capi-action-cancel" />
            <Button
              primary
              type="submit"
              label={drawn.confirm}
              waiting={sending}
              disabled={!state.on}
              data-testid="capi-action-confirm"
            />
          </div>
        </div>
      </form>
    </div>
  );
});

// A part with no line is not drawn.
function Part({ title, lines }: { title: string; lines: readonly ReactNode[] }) {
  if (lines.length === 0) return null;
  return (
    <>
      <DrawerTitle size="sub-title">{title}</DrawerTitle>
      <ul className={styles.lines}>
        {lines.map((line, index) => (
          <li key={index}>{line}</li>
        ))}
      </ul>
    </>
  );
}

// A section of the action's own, whose words keep the color of the text (SPEC-0026, "Look at this first").
function ListPart({ list: { title, tone, lines } }: { list: ActionList }) {
  if (lines.length === 0) return null;
  return (
    <div className={tone === "warning" ? styles.warning : undefined} data-tone={tone} data-testid="capi-action-list">
      {tone === "warning" ? <Icon material="warning" small /> : null}
      <div>
        <Part title={title} lines={lines} />
      </div>
    </div>
  );
}

// What the form says of an input stands under its field, and is not said twice.
function StateWords({ state, inForm }: { state: ConfirmationState; inForm: boolean }) {
  if (inForm || state.words === undefined) return null;
  return (
    <>
      <p>
        <DatedText text={state.words} />
        {state.missing === undefined ? null : <MissingFields fields={state.missing} />}
      </p>
      {state.lines === undefined ? null : (
        <ul className={styles.lines}>
          {state.lines.map((line, index) => (
            <li key={index}>{line}</li>
          ))}
        </ul>
      )}
      {state.message === undefined ? null : <p className={styles.message}>{state.message}</p>}
      {state.after === undefined ? null : <p>{state.after}</p>}
    </>
  );
}

// " region, zones.", each name a button that goes to its field (SPEC-0024, "The form").
function MissingFields({ fields }: { fields: NonNullable<ConfirmationState["missing"]> }) {
  return (
    <>
      {fields.map(({ label, fieldId }, index) => (
        <Fragment key={fieldId}>
          {index === 0 ? " " : ", "}
          <button
            type="button"
            className={styles.missing}
            onClick={() => document.getElementById(fieldId)?.focus()}
            data-testid="capi-action-missing"
          >
            {label}
          </button>
        </Fragment>
      ))}
      .
    </>
  );
}

// What the store showed of a write whose answer was lost.
const ARRIVED: AcceptedOutcome = { state: "accepted", late: true };

// The notification of an acceptance (SPEC-0024, "The notification").
function acceptanceOf(
  { accepted, acceptedLate, unchecked }: ActionPlan,
  { late, answer, warnings = [] }: AcceptedOutcome,
): { readonly kind: "ok" | "info"; readonly words: string } {
  if (late) return { kind: "info", words: acceptedLate };
  if (answer !== undefined && unchecked?.is(answer) === true) return { kind: "info", words: unchecked.accepted };
  if (warnings.length > 0) return { kind: "info", words: `${accepted} ${ACCEPTED_WITH_WARNING}` };
  return { kind: "ok", words: accepted };
}

// The words of any other outcome after a close. The message of the API server can hold a value of a form that is
// `quiet` (SPEC-0024, P13).
function endWordsOf(
  { title, quiet }: OpenedAction["action"],
  { changed }: ActionPlan,
  request: WriteRequest,
  outcome: Exclude<WriteOutcome, AcceptedOutcome>,
): readonly (string | undefined)[] {
  if (quiet === true && outcome.state === "refused") return [quietRefusalOf(request)];

  if (outcome.state === "changed" && changed !== undefined) {
    return [`${title}:`, changed.words, outcome.unanswered === true ? undefined : "Nothing was written."];
  }

  const { words, message } = outcomeWordsOf(outcome, shownOf(request));

  return [`${title}:`, words, quiet === true ? undefined : message];
}

function causesOf(outcome: WriteOutcome | undefined): readonly RefusalCause[] | undefined {
  return outcome?.state === "refused" ? outcome.causes : undefined;
}

// Whether the check of now was refused with a 409 on the name of the lost create.
function isTaken({ plan, check }: KnownOfAction, lost: LostCreate): boolean {
  return (
    plan.check?.verb === "create" &&
    check?.outcome?.state === "refused" &&
    check.outcome.code === 409 &&
    isNameOf(plan.check.target, lost)
  );
}

function isNameOf({ namespace, name }: NewTarget, { request: { target } }: LostCreate): boolean {
  return namespace === target.namespace && name === target.name;
}

function fieldValueOf(now: unknown): FieldValue {
  if (now === null || now === undefined) return null;
  return typeof now === "string" || typeof now === "number" || typeof now === "boolean" ? now : JSON.stringify(now);
}

// An Enter that is held sends nothing again (G1), nor does the one that opened the dialog press what it finds in it.
function ignoreHeldEnter(event: KeyboardEvent): void {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
}

// In a form as long as that of a new Cluster it would send by mistake (SPEC-0024, "Keyboard"). It comes after what a
// field does with the key itself, which a Select chooses with.
function ignoreEnterInField(event: KeyboardEvent): void {
  if (event.key === "Enter" && event.target instanceof HTMLInputElement) event.preventDefault();
}

interface Guard {
  /** An Escape was pressed over what was typed. */
  readonly leaving: boolean;
  /** To call at each change of the input. */
  readonly typed: () => void;
}

// The Escape of a form that is `guarded`, whose dialog hears none (SPEC-0024, H3 and "Keyboard"): it closes at once while
// nothing was typed, else at the second. The drawer under it listens on the window, and never hears it.
function useGuard(guarded: boolean): Guard {
  const [leaving, setLeaving] = useState(false);
  // Two keys can come before a render.
  const now = useRef({ typed: false, leaving: false });

  useEffect(() => {
    if (!guarded) return undefined;

    // A Select prevents the default of every Escape, and its menu is closed by the time that the body hears it.
    let menuOpen = false;
    const beforeEscape = ({ target }: globalThis.KeyboardEvent) => {
      menuOpen = target instanceof Element && target.getAttribute("aria-expanded") === "true";
    };
    const onEscape = (event: globalThis.KeyboardEvent) => {
      if (event.code !== "Escape") return;
      event.stopPropagation();
      // An open menu took it, or it is held.
      if ((menuOpen && event.defaultPrevented) || event.repeat) return;
      if (!now.current.typed || now.current.leaving) {
        closeAction();
        return;
      }
      now.current.leaving = true;
      setLeaving(true);
    };

    document.body.addEventListener("keydown", beforeEscape, true);
    document.body.addEventListener("keydown", onEscape);
    return () => {
      document.body.removeEventListener("keydown", beforeEscape, true);
      document.body.removeEventListener("keydown", onEscape);
    };
  }, [guarded]);

  return {
    leaving,
    typed: () => {
      now.current = { typed: true, leaving: false };
      setLeaving(false);
    },
  };
}

interface Asked {
  readonly key: string;
  readonly ask: (signal: AbortSignal) => Promise<WritePermission>;
}

function questionsOf({ writes, check }: ActionPlan): readonly Asked[] {
  return (check === undefined ? writes : [...writes, check]).map((request) => ({
    key: questionKeyOf(questionOf(request)),
    ask: (signal) => mayWrite(request, signal),
  }));
}

function askedBy(question: AccessQuestion): Asked {
  return { key: questionKeyOf(question), ask: (signal) => mayDo(question, signal) };
}

// Each question of G6 is asked once for an open action, and ends with the dialog.
function usePermissions(
  toAsk: readonly Asked[],
  onAnswer: (question: string, permission: WritePermission) => void,
): void {
  const asked = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const questions = asked.current;

    return () => {
      for (const controller of questions.values()) controller.abort();
      questions.clear();
    };
  }, []);

  useEffect(() => {
    for (const { key, ask } of toAsk) {
      if (asked.current.has(key)) continue;

      const controller = new AbortController();

      asked.current.set(key, controller);
      void ask(controller.signal).then((permission) => {
        if (!controller.signal.aborted) onAnswer(key, permission);
      });
    }
  }, [[...new Set(toAsk.map(({ key }) => key))].join()]);
}

// What a dry run asks, and what its answer depends on beside it: the value shown is not in it (G10).
function checkKeyOf(request: CheckRequest, of: string | undefined): string {
  if (request.verb === "create") return JSON.stringify([request.body, of]);
  return JSON.stringify([request.target.uid, request.path, request.to, of]);
}

// The dry run to send now: none of an input that the form refuses or that is not whole, nor while nothing can be sent
// whatever the input (SPEC-0024, P8), before the answers about the permission, nor when the user may not do the write or
// the dry run itself.
function checkToSend({ plan, writes, check, asked }: KnownOfAction): CheckRequest | undefined {
  if (check === undefined || plan.problem !== undefined || plan.notReady !== undefined) return undefined;
  if (plan.missing !== undefined && plan.missing.length > 0) return undefined;

  const answers = [...writes.map(({ permission }) => permission), check.permission, asked?.permission];

  return answers.some((answer) => answer === "asking" || answer === "denied") ? undefined : plan.check;
}

// An earlier check is dropped with its request.
function useCheck(
  request: CheckRequest | undefined,
  of: string | undefined,
  onAnswer: (key: string, outcome: WriteOutcome) => void,
): void {
  const key = request === undefined ? undefined : checkKeyOf(request, of);

  useEffect(() => {
    if (request === undefined || key === undefined) return undefined;

    const controller = new AbortController();
    const timer = setTimeout(() => {
      void checkWrite(request, controller.signal).then((outcome) => {
        if (!controller.signal.aborted) onAnswer(key, outcome);
      });
    }, CHECK_DELAY);

    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [key]);
}

const ACKNOWLEDGE = "capi-action-acknowledge";
const CONTROLS = "input, select, textarea, button, a[href], [tabindex]";

function isOff(element: Element): boolean {
  return element.matches(":disabled") || element.closest("fieldset:disabled") !== null;
}

const isStop = (element: HTMLElement) => element.matches(CONTROLS) && element.tabIndex >= 0 && !isOff(element);

// What is longer than its room and holds no control: the browser makes it a stop by itself, for the keyboard to scroll it.
function isScroller(element: HTMLElement): boolean {
  return (
    element.scrollHeight > element.clientHeight &&
    ["auto", "scroll"].includes(getComputedStyle(element).overflowY) &&
    ![...element.querySelectorAll<HTMLElement>(CONTROLS)].some(isStop)
  );
}

// "Keyboard and focus" of SPEC-0018: the first field has the focus, else Cancel, and Tab stays in the dialog, from
// wherever the focus is. The host does neither (H6). The box to tick is no field: it comes after what it is about.
function useFocus(root: RefObject<HTMLDivElement | null>, sending: boolean): void {
  // What had the focus when the write left.
  const before = useRef<Element | null>(null);

  useEffect(() => {
    const dialog = root.current;
    const field = [...(dialog?.querySelectorAll<HTMLElement>("input, select, textarea") ?? [])].find(
      (element) => !isOff(element) && element.dataset.testid !== ACKNOWLEDGE,
    );

    (field ?? dialog?.querySelector<HTMLElement>('[data-testid="capi-action-cancel"]'))?.focus();

    const onTab = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Tab" || dialog === null) return;

      const stops = [...dialog.querySelectorAll<HTMLElement>("*")].filter(
        (element) => isStop(element) || isScroller(element),
      );
      const held = document.activeElement;

      // By the order in the document, since what has the focus can be no stop, as the dialog itself. As long as a stop is
      // left that way, the browser goes on.
      if (held !== null && dialog.contains(held)) {
        const way = event.shiftKey ? held.DOCUMENT_POSITION_PRECEDING : held.DOCUMENT_POSITION_FOLLOWING;

        if (stops.some((stop) => (held.compareDocumentPosition(stop) & way) !== 0)) return;
      }
      event.preventDefault();
      stops[event.shiftKey ? stops.length - 1 : 0]?.focus();
    };

    document.addEventListener("keydown", onTab, true);
    return () => document.removeEventListener("keydown", onTab, true);
  }, []);

  useEffect(() => {
    if (sending) return;

    const back = before.current;

    before.current = null;
    if (back instanceof HTMLElement && back.isConnected && !isOff(back) && document.activeElement === root.current) {
      back.focus();
    }
  }, [sending]);

  // A control that goes off loses the focus: the dialog itself takes it, where an Enter presses nothing.
  useEffect(() => {
    const held = document.activeElement;

    if (held !== null && held !== document.body && !(root.current?.contains(held) && isOff(held))) return;
    if (sending) before.current = held;
    root.current?.focus();
  });
}
