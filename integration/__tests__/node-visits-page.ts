/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The button to a Node and back, the section "Cluster API" of a Node and the visits, as the sessions and the walk of the
// pass read them (SPEC-0023, "Where the control is", "What the line says", "Going there"), each by its test id; the
// clusters of the catalog; and the log of the main process. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.

import { closeSync, existsSync, openSync, readSync, realpathSync, statSync } from "node:fs";
import * as path from "node:path";
import { expect } from "vitest";
import { isInside } from "../../e2e/scripts/state.mts";
import { clusterFrameHost, navigate, navigateCluster } from "./extension-helpers";
import { getsByName, logsRequests, nodePath } from "./node-visits-checks";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator, Page } from "playwright";

import type { AppSession } from "./extension-helpers";
import type { SentGet } from "./node-visits-checks";

/** The button with the name of a Node, of a Machine or of a MachinePool, its line, and the buttons under the line. */
export const NODE_DOOR = "capi-node-door";
export const NODE_DOOR_LINE = "capi-node-door-line";
export const NODE_DOOR_CONNECT = "capi-node-door-connect";
/** The section "Cluster API" in the details of a Node of the host, and each of its rows after it. */
export const NODE_PANEL = "capi-node-panel";

const viewTimeout = { timeout: 60 * 1000 };
// A cluster that connects starts its proxy and loads its frame.
const clusterTimeout = { timeout: 120 * 1000 };
const pollTimeout = { timeout: 30 * 1000, interval: 200 };

// The folder of the kubeconfig files

/**
 * Why no kubeconfig can be written for the profile of Freelens dev in the folder that a variable names, or nothing when it
 * can: a folder that the profile syncs, outside the repository, where a credential never ends up in a commit.
 */
export function folderProblem(variable: string): string | undefined {
  const folder = process.env[variable];

  if (!folder) return `${variable} names no folder that the profile of Freelens dev syncs`;
  if (!existsSync(folder) || !statSync(folder).isDirectory()) {
    return `${folder}, which ${variable} names, is not a folder`;
  }
  return isInside(realpathSync(path.resolve(import.meta.dirname, "..", "..")), realpathSync(folder))
    ? `${folder} is inside the repository, where a credential could end up in a commit`
    : undefined;
}

// The clusters

/** The id of a cluster of the catalog, by its name. */
export async function clusterIdOf(session: AppSession, name: string): Promise<string> {
  return (await clusterFrameHost(session, name)).split(".")[0];
}

/** The status of a cluster as the catalog of the root window, or that of the frame of another cluster, has it now. */
function statusIn(from: Page | Frame, id: string): Promise<string | undefined> {
  return from.evaluate(
    (id) => globalThis.FreelensExtensionApi.Renderer?.Catalog.getClusterById(id)?.status as string | undefined,
    id,
  );
}

/** Waits until the root window and a frame both have a cluster at a status, which the button reads in its frame. */
export async function untilStatus({ window }: AppSession, frame: Frame, id: string, status: string): Promise<void> {
  for (const [where, from] of [
    ["window", window],
    ["frame", frame],
  ] as const) {
    await until(
      `the ${where} to have the cluster ${id} ${status}`,
      async () => (await statusIn(from, id)) === status,
      clusterTimeout.timeout,
    );
  }
}

/** The status of a cluster now, by the root window. */
export function statusOf({ window }: AppSession, id: string): Promise<string | undefined> {
  return statusIn(window, id);
}

/** Connects a cluster with the `connect()` of its entity, which opens nothing: its frame is not loaded. */
export async function connectWithoutOpening({ window }: AppSession, id: string): Promise<void> {
  await window.evaluate(async (id) => {
    const entity = globalThis.FreelensExtensionApi.Renderer?.Catalog.catalogEntities.getById(id) as
      | { connect?: () => Promise<void> }
      | undefined;

    await entity?.connect?.();
  }, id);
}

/** How many frames the window holds for a cluster: none while it was not opened, one once it was. */
export function framesOf({ window }: AppSession, id: string): Promise<number> {
  return window.locator(`#cluster-frame-${id}`).count();
}

/** Shows a cluster whose frame is loaded already, as it was left. */
export async function showCluster(session: AppSession, id: string): Promise<void> {
  await navigate(session.window, `/cluster/${id}`);
  await untilShown(session, id);
}

/** Waits until the window shows a cluster, and gives its frame. */
export async function untilShown({ window }: AppSession, id: string): Promise<Frame> {
  await until(
    `the window to show the cluster ${id}`,
    async () => new URL(window.url()).pathname === `/cluster/${id}`,
    viewTimeout.timeout,
  );

  const element = await window.waitForSelector(`#cluster-frame-${id}`, { state: "visible", ...clusterTimeout });
  const frame = await element.contentFrame();

  if (!frame) throw new Error(`The cluster ${id} has no frame`);
  return frame;
}

// The Node

const hostDetails = (frame: Frame): Locator => frame.locator(".KubeObjectDetails");

/** Waits until the details of the host show a Node, and gives them. */
export async function nodeShown(frame: Frame, name: string): Promise<Locator> {
  const details = hostDetails(frame);

  await until(
    `the details of the Node ${name}`,
    async () => (await titleOf(details)) === `Node: ${name}`,
    clusterTimeout.timeout,
  );
  // A part of the host, drawn with every registered one: what is not there now is not drawn at all.
  await details.locator(".DrawerItem").first().waitFor(viewTimeout);
  return details;
}

/** The uid of a Node that the details of the host show, from the store that gave it to them. */
export async function uidOfShown(frame: Frame, name: string): Promise<string | undefined> {
  return frame.evaluate(
    (name) => globalThis.FreelensExtensionApi.Renderer?.K8sApi.nodesStore.getByName(name)?.getId(),
    name,
  );
}

/**
 * The annotations of a Node as the frame has them now. The host shows a Node that its store holds as it is there, and
 * follows it from then on, so one that is opened again shows what it was a moment longer
 * (freelens:packages/core/src/renderer/components/kube-object-details/current-kube-object-in-details.injectable.ts).
 */
export async function annotationsShown(frame: Frame, name: string): Promise<Record<string, string>> {
  return frame.evaluate((name) => {
    const node = globalThis.FreelensExtensionApi.Renderer?.K8sApi.nodesStore.getByName(name);

    return { ...node?.metadata.annotations } as Record<string, string>;
  }, name);
}

/** Opens the details of a Node by their address, over the page of the frame. */
export async function openNode(frame: Frame, name: string): Promise<Locator> {
  await closeHostDetails(frame);
  await navigateCluster(frame, `?kube-details=${encodeURIComponent(nodePath(name))}`);
  return nodeShown(frame, name);
}

/** Closes the details of the host when they are open. */
export async function closeHostDetails(frame: Frame): Promise<void> {
  const details = hostDetails(frame);

  if ((await details.count()) === 0) return;
  await details.getByTestId("kube-object-details-close").click(viewTimeout);
  await details.waitFor({ state: "detached", ...viewTimeout });
}

/** The section "Cluster API" of a Node, whether it is there or not. */
export function nodePanel(details: Locator): Locator {
  return details.getByTestId(NODE_PANEL);
}

/** A row of the section, with the white space of its text made one space. */
export async function rowText(
  details: Locator,
  row: "cluster" | "machine" | "machine-pool" | "owner",
): Promise<string> {
  return words(details.getByTestId(`${NODE_PANEL}-${row}`));
}

// The button

/** The button with a name, in a view of a Machine or of a MachinePool, or in the section of a Node. */
export function doorTo(view: Locator, name: string): Locator {
  return view.getByTestId(NODE_DOOR).filter({ hasText: name });
}

/** What the lines under the buttons of a view say now. */
export async function lineOf(view: Locator): Promise<string> {
  return words(view.getByTestId(NODE_DOOR_LINE));
}

async function words(element: Locator): Promise<string> {
  return (await element.allTextContents()).join(" ").replace(/\s+/g, " ").trim();
}

// The log of the main process

const mainLogFile = process.env.FREELENS_MAIN_LOG;

/** The GETs of one object that main sends from a moment on, by its log at the level debug (H2). */
export class MainGets {
  private readonly from = sizeOfLog();

  /**
   * Waits until main sent these since the moment, and no other, in their order. Main logs a request once it is answered,
   * so a check with none is followed by one, of the same moment, that counts what came after. Without the log, or at
   * another level, the check fails in CI, and is left out with a warning elsewhere.
   */
  async are(expected: readonly SentGet[]): Promise<void> {
    if (mainLogFile === undefined || !existsSync(mainLogFile)) return notCounted("FREELENS_MAIN_LOG names no file");
    if (expected.length > 0) {
      const logged = await until(
        "a request in the log",
        async () => logsRequests(this.text()),
        pollTimeout.timeout,
      ).then(
        () => true,
        () => false,
      );

      if (!logged) return notCounted("the main log holds no request: start Freelens dev with LOG_LEVEL=debug");
    }
    await expect.poll(() => getsByName(this.text()), { ...pollTimeout, message: "the GETs of main" }).toEqual(expected);
  }

  private text(): string {
    if (mainLogFile === undefined) return "";

    // Not the whole file: at the level debug it grows by megabytes.
    const buffer = Buffer.alloc(Math.max(0, sizeOfLog() - this.from));
    const file = openSync(mainLogFile, "r");

    try {
      return buffer.toString("utf8", 0, readSync(file, buffer, 0, buffer.length, this.from));
    } finally {
      closeSync(file);
    }
  }
}

function sizeOfLog(): number {
  return mainLogFile !== undefined && existsSync(mainLogFile) ? statSync(mainLogFile).size : 0;
}

function notCounted(reason: string): void {
  if (process.env.CI) throw new Error(`The GETs of the search cannot be counted: ${reason}`);
  console.warn(`The GETs of the search are not counted: ${reason}`);
}
