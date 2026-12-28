/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The menu of a workload cluster in the catalog of Freelens (SPEC-0022, P12, P13): "Settings", the page of the host, and
// "Remove from Freelens"; and the word on the clusters that main dropped as it started (P8). The root window alone.

import { Common, Renderer } from "@freelensapp/extensions";
import { createElement } from "react";
import { ENTRY_SOURCE } from "../common/kubeconfig/messages";
import { ACCESS_WORDS, droppedWordsOf, removalOf, removalPlanOf } from "../common/views/cluster-access";
import { askDropped, kubeconfigWriteOf, tellMain } from "./writes/cluster-writes";

import type { ReactElement } from "react";

import type { KubeconfigRequest } from "../common/kubeconfig/messages";
import type { AccessPlan } from "../common/views/cluster-access";

const { ConfirmDialog, Notifications } = Renderer.Component;

// Main declares its channel as it starts, which can be after the root window asks.
const RETRY_MILLISECONDS = 5000;

/** Adds the two entries to the menu, for the entries of this extension alone; gives what takes them away. */
export function installCatalogMenu(): () => void {
  const { kubernetesClusterCategory } = Common.Catalog;

  kubernetesClusterCategory.on("contextMenuOpen", addToMenu);
  return () => void kubernetesClusterCategory.off("contextMenuOpen", addToMenu);
}

/** Asks main once which copies it did not publish, and tells each: an error stays until it is closed. */
export async function tellDroppedClusters(): Promise<void> {
  const answer = (await askDropped()) ?? (await askLater());

  for (const { end, words } of answer === undefined ? [] : droppedWordsOf(answer)) {
    if (end === "done") Notifications.ok(words);
    else Notifications.error(words);
  }
}

async function askLater(): ReturnType<typeof askDropped> {
  await new Promise((resolve) => setTimeout(resolve, RETRY_MILLISECONDS));
  return askDropped();
}

// The event comes for every cluster of the catalog, that of a kubeconfig file too (SPEC-0022, H5).
function addToMenu(
  entity: Common.Catalog.CatalogEntity,
  { menuItems, navigate }: Common.Catalog.CatalogEntityContextMenuContext,
): void {
  const { source, labels, name } = entity.metadata;
  const message = source === ENTRY_SOURCE ? removalOf({ labels: textsOf(labels) }) : undefined;

  if (message === undefined) return;
  // The toolbar of the details of an entity leaves out an item with no icon.
  menuItems.push(
    {
      title: ACCESS_WORDS.menuSettings,
      icon: "settings",
      onClick: () => navigate(`/entity/${entity.getId()}/settings`),
    },
    { title: ACCESS_WORDS.menuRemove, icon: "delete", onClick: () => confirmRemoval(message, name) },
  );
}

function textsOf(labels: Partial<Record<string, string>>): Record<string, string> {
  return Object.fromEntries(
    Object.entries(labels).filter((label): label is [string, string] => label[1] !== undefined),
  );
}

// The shared confirmation lives in the frame of a cluster, and the catalog has none: here the one of the host asks, in
// the same words. It closes when `ok` settles, on a failure too, so `ok` tells the end by itself (SPEC-0018, H5).
function confirmRemoval(message: KubeconfigRequest, name: string): void {
  const plan = removalPlanOf(name);

  ConfirmDialog.open({
    message: messageOf(plan),
    labelOk: plan.confirm,
    ok: () => remove(message, name, plan),
  });
}

function messageOf({ title, writesTitle, lines, then, notUndoneTitle, notUndone }: AccessPlan): ReactElement {
  const parts: readonly (readonly [string, readonly string[]])[] = [
    [title, []],
    [writesTitle, lines],
    ["What happens then", then],
    [notUndoneTitle, notUndone],
  ];

  return createElement(
    "div",
    { "data-testid": "capi-remove-cluster" },
    ...parts.flatMap(([heading, texts]) => [
      createElement("p", null, createElement("b", null, heading)),
      ...texts.map((text) => createElement("p", null, text)),
    ]),
  );
}

async function remove(message: KubeconfigRequest, name: string, { title, lines }: AccessPlan): Promise<void> {
  try {
    const outcome = await tellMain(kubeconfigWriteOf(message, { lines, entry: name, updating: false }));

    // Main has no other answer.
    if (outcome.state !== "told") return;
    if (outcome.end === "done") Notifications.ok(outcome.words);
    else if (outcome.end === "warned") Notifications.error(outcome.words);
    else if (outcome.end === "kept") {
      Notifications.error([`${title}:`, outcome.words, outcome.message].filter(Boolean).join(" "));
    }
  } catch (error) {
    Common.logger.error(`[CAPI] ${title}: ${String(error)}`);
    Notifications.error(`${title}: ${ACCESS_WORDS.noAnswerOfFreelens}`);
  }
}
