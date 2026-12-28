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
import { useEffect, useId, useRef, useState } from "react";
import { outcomeWordsOf, writeLineOf } from "../../common/views/write-requests";
import styles from "./action-dialog.module.scss";
import { arrivedLate, closeAction, confirmationOf, openedAction, writeKeyOf, writesToSend } from "./action-state";
import { checkWrite, mayWrite, sendWrite } from "./cluster-writes";

import type { FormEvent, KeyboardEvent, ReactNode, RefObject } from "react";

import type { WriteOutcome, WritePermission, WriteRequest } from "../../common/views/write-requests";
import type {
  ActionPlan,
  ConfirmationState,
  FieldValue,
  KnownOfAction,
  OpenedAction,
  StandingOutcome,
} from "./action-state";

const {
  Catalog,
  Component: { Button, Dialog, DrawerItem, DrawerTitle, ErrorBoundary, Input, Notifications },
} = Renderer;

// The dry run of an input starts when the user has stopped typing it (SPEC-0018, P6).
const CHECK_DELAY = 500;

// The dialog is mounted anew for each action, so that nothing of one stays for the next. The one of the host closes on
// Escape, on a click outside and at any change of the address, and one Escape leaves the drawer under it open (H6).
export const ActionDialog = observer(() => {
  const opened = openedAction();

  if (opened === undefined) return null;
  return (
    <Dialog key={opened.id} isOpen animated={false} close={closeAction} data-testid="capi-action-dialog">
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

type ByWrite<Value> = ReadonlyMap<string, Value>;

function withEntry<Value>(map: ByWrite<Value>, key: string, value: Value): ByWrite<Value> {
  return new Map([...map, [key, value]]);
}

// The question of G6 is on a verb, a resource, a namespace and a name, whatever the field.
function questionOf({ verb, target }: WriteRequest): string {
  return JSON.stringify([verb, target.group, target.resource, target.namespace, target.name]);
}

const Confirmation = observer(({ opened }: { opened: OpenedAction }) => {
  const { action } = opened;
  const { Form, object } = action;
  const titleId = useId();
  const root = useRef<HTMLDivElement>(null);
  const [input, setInput] = useState(action.initial);
  const [typedName, setTypedName] = useState("");
  const [shown, setShown] = useState<ByWrite<Shown>>(new Map());
  const [answered, setAnswered] = useState<ByWrite<Answered>>(new Map());
  const [permissions, setPermissions] = useState<ByWrite<WritePermission>>(new Map());
  const [checked, setChecked] = useState<{ readonly key: string; readonly outcome: WriteOutcome }>();
  const [standing, setStanding] = useState<StandingOutcome>();
  const [sending, setSending] = useState(false);
  // The writes that an action of several has sent, when a later one stopped it.
  const [written, setWritten] = useState<readonly string[]>([]);
  // The state follows the render, and two submits can come before one.
  const inFlight = useRef(false);
  // The plan of the last send: that of now can say something else, once the object has the value.
  const sentPlan = useRef<ActionPlan>(undefined);

  const liveOf = (request: WriteRequest): FieldValue => {
    const answer = answered.get(writeKeyOf(request));

    return answer !== undefined && answer.stored === request.from ? answer.value : request.from;
  };
  const permissionOf = (request: WriteRequest) => permissions.get(questionOf(request)) ?? "asking";
  const knownOf = (plan: ActionPlan): KnownOfAction => ({
    plan,
    writes: plan.writes.map((request) => {
      const first = shown.get(writeKeyOf(request));

      return {
        request,
        live: liveOf(request),
        shown: first === undefined ? request.from : first.value,
        replaced: first !== undefined && first.uid !== request.target.uid,
        permission: permissionOf(request),
      };
    }),
    sending,
    standing,
    check:
      plan.check === undefined
        ? undefined
        : {
            permission: permissionOf(plan.check),
            outcome: checked?.key === checkKeyOf(plan.check) ? checked.outcome : undefined,
          },
    typedName,
  });

  const plan = action.plan(input);
  const known = knownOf(plan);
  const state = confirmationOf(known);
  const toSend = plan.problem === undefined ? writesToSend(known.writes) : [];

  usePermissions(plan, (question, permission) => setPermissions((map) => withEntry(map, question, permission)));
  useCheck(checkToSend(known), (key, outcome) => setChecked({ key, outcome }));
  useFocus(root, sending);

  // The first value of each write is the one shown, and an answer goes once the store has moved. An answer can come
  // between the render and this effect: it adds to the maps of then, and takes away only what it has seen.
  useEffect(() => {
    const unseen = plan.writes.filter((request) => !shown.has(writeKeyOf(request)));
    const followed = plan.writes.flatMap((request) => {
      const answer = answered.get(writeKeyOf(request));

      return answer !== undefined && answer.stored !== request.from ? [answer] : [];
    });

    if (unseen.length > 0) {
      setShown(
        (map) =>
          new Map([
            ...unseen.map((write) => [writeKeyOf(write), { uid: write.target.uid, value: write.from }] as const),
            ...map,
          ]),
      );
    }
    if (followed.length > 0) {
      setAnswered((map) => new Map([...map].filter(([, answer]) => !followed.includes(answer))));
    }
  });

  const isOpen = () => openedAction() === opened;

  // The dialog goes, and the outcome is told once (G7). `ok` hides by itself; the others stay until they are closed.
  const end = ({ accepted, acceptedLate }: ActionPlan, late: boolean) => {
    const wasOpen = isOpen();

    if (wasOpen) closeAction();
    if (late) Notifications.info(acceptedLate);
    else if (wasOpen) Notifications.ok(accepted);
    else Notifications.info(accepted);
  };

  // A write is accepted while others of its plan are not sent: its value is the one shown from here on.
  const settle = (request: WriteRequest) => {
    const key = writeKeyOf(request);
    const stored = known.writes.find((write) => writeKeyOf(write.request) === key)?.request.from ?? request.from;

    setShown((map) => withEntry(map, key, { uid: request.target.uid, value: request.to }));
    setAnswered((map) => withEntry(map, key, { value: request.to, stored }));
    setWritten((lines) => [...lines, writeLineOf(request).request]);
  };

  // "Not known" ends when the store shows the value that was asked: the write had arrived. The effect sends nothing.
  const late = arrivedLate(known);

  useEffect(() => {
    if (!late || standing === undefined || !isOpen()) return;
    if (writesToSend(known.writes).some((request) => writeKeyOf(request) !== writeKeyOf(standing.request))) {
      settle(standing.request);
      setStanding(undefined);
    } else end(sentPlan.current ?? plan, true);
  }, [late]);

  const send = async (confirmed: ActionPlan, requests: readonly WriteRequest[]) => {
    const sent: string[] = [];
    let anyLate = false;

    inFlight.current = true;
    sentPlan.current = confirmed;
    setSending(true);
    setStanding(undefined);
    try {
      for (const [index, request] of requests.entries()) {
        const outcome = await sendWrite(request);

        if (outcome.state === "accepted") {
          anyLate ||= outcome.late;
          sent.push(writeLineOf(request).request);
          if (index < requests.length - 1) settle(request);
          continue;
        }
        if (!isOpen()) {
          const { words, message } = outcomeWordsOf(outcome, { kind: request.target.kind, from: request.from });
          const before = sent.length === 0 ? undefined : `Written before it: ${sent.join(", ")}.`;
          const text = [`${action.title}:`, words, message, before].filter((part) => part !== undefined).join(" ");

          if (outcome.state === "refused") Notifications.error(text);
          else Notifications.info(text);
        } else if (outcome.state === "changed") {
          const stored = known.writes.find((write) => writeKeyOf(write.request) === writeKeyOf(request))?.request.from;

          setAnswered((map) =>
            withEntry(map, writeKeyOf(request), { value: fieldValueOf(outcome.now), stored: stored ?? request.from }),
          );
        } else setStanding({ request, outcome });
        return;
      }
      end(confirmed, anyLate);
    } finally {
      inFlight.current = false;
      setSending(false);
    }
  };

  const submit = (event: FormEvent) => {
    event.preventDefault();
    if (inFlight.current || !isOpen()) return;

    // The store can have moved since the last render.
    const now = knownOf(action.plan(input));

    if (!confirmationOf(now).on) return;
    send(now.plan, writesToSend(now.writes)).catch((error: unknown) => {
      // `sendWrite` throws on a write that is not on its list: a defect of the action, and nothing was sent.
      Common.logger.error(`[CAPI] ${action.title}: ${String(error)}`);
    });
  };

  const change = (next: unknown) => {
    setInput(next);
    // "Refused", "Moved" and "Not known" are of the input before; an object that is gone stays gone.
    setStanding((outcome) => (outcome?.outcome.state === "gone" ? outcome : undefined));
  };

  const useLive = () =>
    setShown(
      (map) =>
        new Map([
          ...map,
          ...known.writes.map(
            ({ request, live }) => [writeKeyOf(request), { uid: request.target.uid, value: live }] as const,
          ),
        ]),
    );

  return (
    <div
      ref={root}
      className={styles.dialog}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
      tabIndex={-1}
      onKeyDownCapture={ignoreHeldEnter}
      data-testid="capi-action"
    >
      <h2 id={titleId} className={styles.title}>
        {action.title}
      </h2>
      {/* The checks of the browser would stop a submit with words of their own. */}
      <form noValidate onSubmit={submit} className={styles.form}>
        <div className={styles.content}>
          <DrawerItem name="Namespace">{object.namespace}</DrawerItem>
          {object.cluster === undefined ? null : <DrawerItem name="Cluster">{object.cluster}</DrawerItem>}
          <DrawerItem name="Written in">{Catalog.getActiveCluster()?.name}</DrawerItem>
          {Form === undefined ? null : (
            <fieldset disabled={sending}>
              <Form input={input} change={change} problem={plan.problem} hint={plan.hint} />
            </fieldset>
          )}
          <Part title="Written already" lines={written} />
          <Part
            title="What is written"
            lines={toSend.map((request) => {
              const line = writeLineOf(request);

              return (
                <div key={writeKeyOf(request)} className={styles.write}>
                  <div>{line.request}</div>
                  <div>{line.field}</div>
                </div>
              );
            })}
          />
          <Part title="What happens then" lines={plan.then} />
          <Part title="Who else writes this number" lines={plan.others} />
          <Part title="What is not undone" lines={plan.notUndone} />
        </div>
        <div className={styles.footer}>
          <div role="status" className={styles.state} data-testid="capi-action-state" data-state={state.name}>
            <StateWords state={state} inForm={state.name === "input-refused" && Form !== undefined} />
          </div>
          {/* Under the line that asks for it, and never scrolled away. */}
          {plan.typedName === undefined ? null : (
            <fieldset disabled={sending} className={styles.name}>
              <DrawerItem name="Name">
                <Input
                  value={typedName}
                  onChange={setTypedName}
                  blurOnEnter={false}
                  aria-label={`Type ${plan.typedName} to confirm`}
                  data-testid="capi-action-name"
                />
              </DrawerItem>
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
              label={plan.confirm}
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

// What the form says of an input stands under its field, and is not said twice.
function StateWords({ state, inForm }: { state: ConfirmationState; inForm: boolean }) {
  if (inForm || state.words === undefined) return null;
  return (
    <>
      <p>{state.words}</p>
      {state.message === undefined ? null : <p className={styles.message}>{state.message}</p>}
      {state.after === undefined ? null : <p>{state.after}</p>}
    </>
  );
}

function fieldValueOf(now: unknown): FieldValue {
  if (now === null || now === undefined) return null;
  return typeof now === "string" || typeof now === "number" || typeof now === "boolean" ? now : JSON.stringify(now);
}

// An Enter that is held sends nothing again (G1), nor does the one that opened the dialog press what it finds in it.
function ignoreHeldEnter(event: KeyboardEvent): void {
  if (event.key === "Enter" && event.repeat) event.preventDefault();
}

// Each question of G6 is asked once for an open action, and ends with the dialog.
function usePermissions(plan: ActionPlan, onAnswer: (question: string, permission: WritePermission) => void): void {
  const requests = plan.check === undefined ? plan.writes : [...plan.writes, plan.check];
  const asked = useRef(new Map<string, AbortController>());

  useEffect(() => {
    const questions = asked.current;

    return () => {
      for (const controller of questions.values()) controller.abort();
      questions.clear();
    };
  }, []);

  useEffect(() => {
    for (const request of requests) {
      const question = questionOf(request);

      if (asked.current.has(question)) continue;

      const controller = new AbortController();

      asked.current.set(question, controller);
      void mayWrite(request, controller.signal).then((permission) => {
        if (!controller.signal.aborted) onAnswer(question, permission);
      });
    }
  }, [[...new Set(requests.map(questionOf))].join()]);
}

// What a dry run asks: the value shown is not in it (G10).
function checkKeyOf({ target, path, to }: WriteRequest): string {
  return JSON.stringify([target.uid, path, to]);
}

// The dry run to send now: none of an input that the form refuses, before the answers about the permission, nor when
// the user may not do the write or the dry run itself.
function checkToSend({ plan, writes, check }: KnownOfAction): WriteRequest | undefined {
  if (plan.problem !== undefined || check === undefined) return undefined;

  const answers = [...writes.map(({ permission }) => permission), check.permission];

  return answers.some((answer) => answer === "asking" || answer === "denied") ? undefined : plan.check;
}

// An earlier check is dropped with its request.
function useCheck(request: WriteRequest | undefined, onAnswer: (key: string, outcome: WriteOutcome) => void): void {
  const key = request === undefined ? undefined : checkKeyOf(request);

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

const CONTROLS = "input, select, textarea, button, a[href], [tabindex]";

function isOff(element: Element): boolean {
  return element.matches(":disabled") || element.closest("fieldset:disabled") !== null;
}

// "Keyboard and focus" of SPEC-0018: the first field has the focus, else Cancel, and Tab stays in the dialog, from
// wherever the focus is. The host does neither (H6).
function useFocus(root: RefObject<HTMLDivElement | null>, sending: boolean): void {
  // What had the focus when the write left.
  const before = useRef<Element | null>(null);

  useEffect(() => {
    const dialog = root.current;
    const field = [...(dialog?.querySelectorAll<HTMLElement>("input, select, textarea") ?? [])].find(
      (element) => !isOff(element),
    );

    (field ?? dialog?.querySelector<HTMLElement>('[data-testid="capi-action-cancel"]'))?.focus();

    const onTab = (event: globalThis.KeyboardEvent) => {
      if (event.key !== "Tab" || dialog === null) return;

      const stops = [...dialog.querySelectorAll<HTMLElement>(CONTROLS)].filter(
        (element) => element.tabIndex >= 0 && !isOff(element),
      );
      const held = stops.indexOf(document.activeElement as HTMLElement);
      const last = stops.length - 1;
      const inside = event.shiftKey ? held > 0 : held !== -1 && held < last;

      if (inside) return;
      event.preventDefault();
      stops[event.shiftKey ? last : 0]?.focus();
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
