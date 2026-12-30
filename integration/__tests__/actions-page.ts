/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button Scale and the confirmation of an action as the sessions and the walk of the pass read them (SPEC-0018,
// "The confirmation"), each by its test id; and the steps of the sessions on them. Its name does not match `*.tests.ts`,
// so Vitest does not collect it as a session.

import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

/** The button Scale in the row Desired, on or off. */
export const SCALE_BUTTON = "capi-scale";
/** The field of its form, the number of now beside it, and the words of what it refuses. */
export const SCALE_FIELD = "capi-scale-replicas";
export const SCALE_NOW = "capi-scale-now";
export const SCALE_PROBLEM = "capi-scale-problem";
/** The words of a number that the form takes, and that the project can refuse. */
export const SCALE_HINT = "capi-scale-hint";

/** The confirmation of the frame, the line of its state, which carries `data-state`, and its controls. */
export const ACTION = "capi-action";
export const ACTION_CONTENT = "capi-action-content";
export const ACTION_STATE = "capi-action-state";
export const ACTION_NAME = "capi-action-name";
export const ACTION_USE = "capi-action-use";
export const ACTION_CANCEL = "capi-action-cancel";
export const ACTION_CONFIRM = "capi-action-confirm";

/** The path of the question about a permission that an opened confirmation asks, the one POST of the frames (G6). */
export const ACCESS_REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";

const viewTimeout = { timeout: 60 * 1000 };

/** The open confirmation of the frame, over the drawer that holds its button. */
export function confirmationOf(frame: Frame): Locator {
  return frame.getByTestId(ACTION);
}

/** What a button Scale scales, by which its name tells it from the others of the table Parts. */
export interface ScaledByButton {
  readonly kind: string;
  readonly name: string;
}

/** The button Scale of an object in a view, by its name: the details of a Cluster have one for each part. */
export function scaleButtonOf(view: Locator, { kind, name }: ScaledByButton): Locator {
  return view.locator(`[data-testid="${SCALE_BUTTON}"][aria-label="Scale ${kind} ${name}"]`);
}

/** Whether a button Scale is on, and why when it is off; undefined where the view has none, or more than one. */
export async function scaleButtonState(
  button: Locator,
): Promise<{ readonly on: boolean; readonly why: string | undefined } | undefined> {
  const states = await button.evaluateAll((elements) =>
    elements.map((element) => {
      const why = element.getAttribute("aria-describedby");

      return {
        on: element.getAttribute("aria-disabled") !== "true",
        why: why === null ? undefined : (document.getElementById(why)?.textContent ?? "").trim(),
      };
    }),
  );

  return states.length === 1 ? states[0] : undefined;
}

/**
 * Presses the button Scale of a view of an object and gives the confirmation, whose field holds the focus. `scaled`
 * names the object, in a view that has more than one button.
 */
export async function openScale(frame: Frame, view: Locator, scaled?: ScaledByButton): Promise<Locator> {
  const dialog = confirmationOf(frame);

  await (scaled === undefined ? view.getByTestId(SCALE_BUTTON) : scaleButtonOf(view, scaled)).click(viewTimeout);
  await dialog.getByTestId(SCALE_FIELD).waitFor(viewTimeout);
  return dialog;
}

/** The name of the state that the confirmation is in, as `action-state.ts` names it. */
export function stateOf(dialog: Locator): Promise<string | null> {
  return dialog.getByTestId(ACTION_STATE).getAttribute("data-state");
}

/** Waits until the confirmation is in a state, and gives the words of that state. */
export async function untilState(dialog: Locator, state: string): Promise<string> {
  await until(`the confirmation to be ${state}`, async () => (await stateOf(dialog)) === state);
  return ((await dialog.getByTestId(ACTION_STATE).textContent()) ?? "").replace(/\s+/g, " ").trim();
}

/** Presses the button that confirms, once it is on, with the label that it must have. */
export async function confirm(dialog: Locator, label: string): Promise<void> {
  const button = dialog.getByTestId(ACTION_CONFIRM);

  await until(
    `the button ${label} to be on`,
    async () => (await button.isEnabled()) && ((await button.textContent()) ?? "").trim() === label,
  );
  await button.click(viewTimeout);
}

/** Waits until the confirmation closed. One that stays open says why, a refusal among them, and the failure gives it. */
export async function untilClosed(dialog: Locator): Promise<void> {
  await until(
    "the confirmation to close",
    async () => (await dialog.count()) === 0,
    undefined,
    async () => (await dialog.innerText()).replace(/\s+/g, " ").trim(),
  );
}

/** Closes the confirmation with Cancel, which writes nothing. */
export async function cancel(dialog: Locator): Promise<void> {
  await dialog.getByTestId(ACTION_CANCEL).click(viewTimeout);
  await dialog.waitFor({ state: "detached", ...viewTimeout });
}

/** A notification of the host in the frame of a cluster. */
export interface ReadNotification {
  /** `ok`, `info` or `error`, by its class (freelens:packages/ui-components/notifications/src/notifications.store.ts:19). */
  readonly status: string;
  readonly text: string;
}

/** The notifications that the frame shows now. One of the status `ok` goes by itself after five seconds. */
export function notificationsOf(frame: Frame): Promise<ReadNotification[]> {
  return frame.locator(".Notifications .notification").evaluateAll((elements) =>
    elements.map((element) => ({
      status: ["ok", "info", "error"].find((status) => element.classList.contains(status)) ?? "",
      text: (element.querySelector(".message")?.textContent ?? "").trim(),
    })),
  );
}

/** Closes every notification that the frame shows, so that the next step reads its own alone. */
export async function closeNotifications(frame: Frame): Promise<void> {
  const icons = frame.locator('.Notifications [data-testid^="close-notification-for-"]');

  await until("the notifications to close", async () => {
    if ((await icons.count()) > 0) await icons.first().click({ timeout: 1000 });
    return (await icons.count()) === 0;
  });
}
