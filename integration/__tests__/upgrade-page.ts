/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button Upgrade, the form and the preview of its confirmation as the sessions and the walk of the pass read them
// (SPEC-0025), each by its test id. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { confirmationOf } from "./actions-page";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

/** The button in the row Version asked, on or off. */
export const UPGRADE_BUTTON = "capi-upgrade";
/** The text field, or a choice of the list of the class, the version of now, the hint and the words of a refusal. */
export const UPGRADE_FIELD = "capi-upgrade-version";
export const UPGRADE_CHOICE = "capi-upgrade-choice";
export const UPGRADE_NOW = "capi-upgrade-now";
export const UPGRADE_HINT = "capi-upgrade-hint";
export const UPGRADE_PROBLEM = "capi-upgrade-problem";
/** The plan: a step, why there is none, a row of a part, and the fold of its Machines. */
export const UPGRADE_PREVIEW = "capi-upgrade-preview";
export const UPGRADE_STEP = "capi-upgrade-step";
export const UPGRADE_NO_STEPS = "capi-upgrade-no-steps";
export const UPGRADE_PART = "capi-upgrade-part";
export const UPGRADE_MACHINES = "capi-upgrade-machines";

/** The plan as the confirmation shows it. */
export interface ReadPreview {
  /** `Control plane v1.36.4`, in their order. */
  readonly steps: readonly string[];
  readonly noSteps: string | undefined;
  readonly parts: readonly {
    readonly part: string;
    readonly now: string;
    readonly machines: string;
    readonly happens: string;
  }[];
}

/** The box of what cannot be taken back, over the buttons of the confirmation. */
export const ACTION_ACKNOWLEDGE = "capi-action-acknowledge";

const viewTimeout = { timeout: 60 * 1000 };

const inOneLine = (text: string | null): string => (text ?? "").replace(/\s+/g, " ").trim();

/** Presses Upgrade in a view of a Cluster and gives the confirmation, once its form is drawn. */
export async function openUpgrade(frame: Frame, view: Locator): Promise<Locator> {
  await view.getByTestId(UPGRADE_BUTTON).click(viewTimeout);
  return upgradeForm(frame);
}

/** The confirmation of an upgrade once its form is drawn, the class that it may ask for read (SPEC-0025, "The class"). */
export async function upgradeForm(frame: Frame): Promise<Locator> {
  const dialog = confirmationOf(frame);

  // A class that allows nothing has neither the field nor a choice, and its words at once.
  await dialog
    .getByTestId(UPGRADE_FIELD)
    .or(dialog.getByTestId(UPGRADE_CHOICE))
    .or(dialog.getByTestId(UPGRADE_PROBLEM))
    .first()
    .waitFor(viewTimeout);
  return dialog;
}

/** Whether the button is on, and the words that say why it is not, as it is described by them (P2). */
export interface ReadUpgradeButton {
  readonly on: boolean;
  readonly why: string | undefined;
}

/** The button Upgrade of a view, undefined where there is none. */
export async function upgradeButtonOf(view: Locator): Promise<ReadUpgradeButton | undefined> {
  const [read] = await view.getByTestId(UPGRADE_BUTTON).evaluateAll((buttons) =>
    buttons.map((button) => {
      const why = button.getAttribute("aria-describedby");

      return {
        on: button.getAttribute("aria-disabled") !== "true",
        why: why === null ? undefined : (document.getElementById(why)?.textContent ?? undefined),
      };
    }),
  );

  return read;
}

/** A version that the class lists, as the form offers it. */
export interface ReadChoice {
  readonly version: string;
  readonly on: boolean;
  readonly chosen: boolean;
}

/** The versions of the form, in their order; none for a text field. */
export function choicesOf(dialog: Locator): Promise<ReadChoice[]> {
  return dialog.getByTestId(UPGRADE_CHOICE).evaluateAll((choices) =>
    choices.map((choice) => {
      const input = choice.querySelector<HTMLInputElement>('input[type="radio"]');

      return {
        version: choice.getAttribute("data-version") ?? "",
        on: input?.disabled === false,
        chosen: input?.checked === true,
      };
    }),
  );
}

/** Chooses a version of the list, by its label, since the host hides the input of a radio button. */
export async function chooseVersion(dialog: Locator, version: string): Promise<void> {
  const choice = dialog.locator(`[data-testid="${UPGRADE_CHOICE}"][data-version="${version}"]`);

  await choice.locator(".Radio").click(viewTimeout);
  await until(`the version ${version} to be chosen`, async () =>
    (await choicesOf(dialog)).some((each) => each.version === version && each.chosen),
  );
}

/** Writes a version in the text field of the form, in the place of what is there. */
export async function typeVersion(dialog: Locator, version: string): Promise<void> {
  await dialog.getByTestId(UPGRADE_FIELD).fill(version, viewTimeout);
}

/** Ticks the box, which the host draws in the place of its input. */
export async function acknowledge(dialog: Locator): Promise<void> {
  await dialog.locator(`.Checkbox:has([data-testid="${ACTION_ACKNOWLEDGE}"])`).click(viewTimeout);
}

export function isAcknowledged(dialog: Locator): Promise<boolean> {
  return dialog
    .getByTestId(ACTION_ACKNOWLEDGE)
    .evaluateAll((boxes) => boxes.some((box) => (box as HTMLInputElement).checked));
}

/** The whole text of the confirmation, in one line. */
export async function wordsOfUpgrade(dialog: Locator): Promise<string> {
  return inOneLine(await dialog.textContent());
}

/** The plan as the confirmation shows it; undefined while it shows none. */
export async function previewOf(dialog: Locator): Promise<ReadPreview | undefined> {
  const [read] = await dialog.getByTestId(UPGRADE_PREVIEW).evaluateAll(
    (previews, ids) =>
      previews.map((preview) => {
        // The words of an element, with a blank between those of two of its elements.
        const words = (element: Element | null | undefined): string => {
          const parts: string[] = [];
          const walker = document.createTreeWalker(element ?? document.createElement("i"), NodeFilter.SHOW_TEXT);

          while (walker.nextNode()) parts.push(walker.currentNode.textContent ?? "");
          return parts.join(" ").replace(/\s+/g, " ").trim();
        };
        const all = (root: Element, id: string) => [...root.querySelectorAll(`[data-testid="${id}"]`)];
        const [noSteps] = all(preview, ids.noSteps);

        return {
          steps: all(preview, ids.step).map(words),
          noSteps: noSteps === undefined ? undefined : words(noSteps),
          parts: all(preview, ids.part).map((row) => {
            const [part, now, machines, happens] = [...row.querySelectorAll(".TableCell")];

            // The count alone, which is the button of the fold or stands by itself: the names are behind it.
            const [count] = machines === undefined ? [] : all(machines, ids.machines);

            return { part: words(part), now: words(now), machines: words(count), happens: words(happens) };
          }),
        };
      }),
    { noSteps: UPGRADE_NO_STEPS, step: UPGRADE_STEP, part: UPGRADE_PART, machines: UPGRADE_MACHINES },
  );

  return read;
}
