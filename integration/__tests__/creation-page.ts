/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The form that creates a Cluster as the sessions and the walk of the pass find it (SPEC-0024), by its test ids, written
// here by hand beside `CREATION_IDS` of `src/renderer/details/create-cluster-form.tsx`, which a unit case compares; and
// the steps of the sessions on it. The confirmation that holds the form is in `actions-page.ts`. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { ACTION_CANCEL, ACTION_CONFIRM, confirmationOf } from "./actions-page";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

export const CREATION_IDS = {
  classButton: "capi-create-cluster",
  form: "capi-creation",
  object: "capi-creation-object",
  yaml: "capi-creation-yaml",
  added: "capi-creation-added",
  toFill: "capi-creation-to-fill",
  refusals: "capi-creation-refusals",
  moreVariables: "capi-creation-more-variables",
  field: "capi-creation-field",
  problem: "capi-creation-problem",
  refusal: "capi-creation-refusal",
} as const;

/** The round button of the host on the page of the Clusters, which has no test id (freelens:add-remove-buttons.tsx at v2.2.0). */
export const ROUND_BUTTON = ".AddRemoveButtons .add-button";

/** The fields of the form as its rows name them, by hand: a unit case compares them with `FIELD` of `cluster-creation.ts`. */
export const ROWS = {
  name: "name",
  namespace: "namespace",
  clusterClass: "class",
  version: "version",
  controlPlane: "control-plane",
  pods: "pods",
} as const;

/** The row of a variable, or of a member of it. */
export function variableRow(name: string, member?: string): string {
  return JSON.stringify(["variable", name, member ?? null]);
}

/** The path of every POST of the form, in a namespace. */
export function clustersPathOf(namespace: string): string {
  return `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusters`;
}

const viewTimeout = { timeout: 60 * 1000 };

// The form

/** Opens the form from the round button of the page of the Clusters, which the frame shows. */
export async function openFormOfPage(frame: Frame): Promise<Locator> {
  await frame.locator(ROUND_BUTTON).click(viewTimeout);
  return formOpened(frame);
}

/** Waits until the form shows its fields, its classes read, and gives the confirmation that holds it. */
export async function formOpened(frame: Frame): Promise<Locator> {
  const dialog = confirmationOf(frame);

  await dialog.getByTestId(CREATION_IDS.form).waitFor(viewTimeout);
  await rowOf(dialog, ROWS.name).waitFor(viewTimeout);
  return dialog;
}

/** What the form draws wider than its place, each with its widths: a field past the edge of its row covers the next one. */
export async function widerThanTheirPlace(dialog: Locator): Promise<string[]> {
  return dialog
    .getByTestId(CREATION_IDS.form)
    .evaluate(
      (form, row) =>
        [form, ...form.querySelectorAll(`[data-testid="${row}"]`)]
          .filter((each) => each.scrollWidth > each.clientWidth + 1)
          .map(
            (each) =>
              `${each.getAttribute("data-capi-field") ?? "the form"}: ${each.scrollWidth} px in ${each.clientWidth}`,
          ),
      CREATION_IDS.field,
    );
}

export function rowOf(dialog: Locator, field: string): Locator {
  // The name of the row of a variable has double quotes, which JSON escapes as a text of CSS does.
  return dialog.locator(`[data-testid="${CREATION_IDS.field}"][data-capi-field=${JSON.stringify(field)}]`);
}

/** The control of a row that takes text: an `Input`, a text of JSON, or the search of a choice. */
export function controlOf(dialog: Locator, field: string): Locator {
  return rowOf(dialog, field).locator("input, textarea").first();
}

export async function typeIn(dialog: Locator, field: string, text: string): Promise<void> {
  await controlOf(dialog, field).fill(text, viewTimeout);
}

/** Picks an entry of a choice by its whole words, in the menu that the host draws on the body of the frame. */
export async function choose(frame: Frame, field: string, words: string): Promise<void> {
  const whole = new RegExp(`^\\s*${words.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`);

  await rowOf(confirmationOf(frame), field).locator(".Select__control").click(viewTimeout);
  // The words stand in the entry itself, which holds no element of its own.
  await frame.locator(".Select__option").filter({ hasText: whole }).click(viewTimeout);
}

/** Opens the variables that the class does not require, unless they are open. */
export async function openMoreVariables(dialog: Locator, name: string): Promise<void> {
  if ((await rowOf(dialog, variableRow(name)).count()) > 0) return;
  await dialog.getByTestId(CREATION_IDS.moreVariables).click(viewTimeout);
  await rowOf(dialog, variableRow(name)).waitFor(viewTimeout);
}

/** Turns the field of a variable into the one that takes JSON, and writes there. */
export async function typeJson(dialog: Locator, name: string, json: string): Promise<void> {
  const asJson = dialog.getByRole("button", { name: `${name} as JSON`, exact: true });

  // A variable that no field can draw takes JSON already.
  if ((await asJson.count()) > 0) await asJson.click(viewTimeout);
  await rowOf(dialog, variableRow(name)).locator("textarea").fill(json, viewTimeout);
}

/** Turns a box of the form by its words. The host hides the input of a box, so the click is on its label. */
export async function turnBox(dialog: Locator, words: string): Promise<void> {
  await dialog.locator("label.Checkbox").filter({ hasText: words }).click(viewTimeout);
}

export async function wordsOf(element: Locator): Promise<string> {
  return ((await element.textContent()) ?? "").replace(/\s+/g, " ").trim();
}

/** The YAML of the object in the pane, whole. */
export async function paneOf(dialog: Locator): Promise<string> {
  return (await dialog.getByTestId(CREATION_IDS.yaml).textContent()) ?? "";
}

/** Waits until the confirmation says these words anywhere: a state can stand beside the first (SPEC-0024, "The confirmation"). */
export async function untilSaid(dialog: Locator, words: string): Promise<void> {
  await until(`the confirmation to say "${words}"`, async () => (await wordsOf(dialog)).includes(words));
}

/** Presses "Create Cluster" of the confirmation, once it is on. */
export async function confirmCreate(dialog: Locator): Promise<void> {
  const button = dialog.getByTestId(ACTION_CONFIRM);

  await until(
    "the button Create Cluster of the confirmation to be on",
    async () => (await button.isEnabled()) && (await wordsOf(button)) === "Create Cluster",
  );
  await button.click(viewTimeout);
}

/** Closes the confirmation with Cancel, or with Close while a request is on its way: neither writes. */
export async function cancelForm(dialog: Locator): Promise<void> {
  await dialog.getByTestId(ACTION_CANCEL).click(viewTimeout);
  await goneForm(dialog);
}

export async function goneForm(dialog: Locator): Promise<void> {
  await dialog.waitFor({ state: "detached", ...viewTimeout });
}
