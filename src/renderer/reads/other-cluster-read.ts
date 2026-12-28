/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one module that reads a cluster that is not that of the frame (SPEC-0023, "The requests", "Safety"; SPEC-0018,
// G9): one GET of one Node, Machine or MachinePool by its name, on a click, through `getResource` of the host (H2).

import { Renderer } from "@freelensapp/extensions";
import { isDnsName } from "../../common/views/node-identity";
import { isFields } from "../../common/views/objects";

import type { KubeObjectData } from "../../common/status/index";
import type { AskCluster, CatalogCluster, OtherClusterAnswer } from "../../common/views/node-search";
import type { VisitTarget } from "../../common/visits/messages";

/** An answer after more than this counts as none. */
export const ANSWER_MILLISECONDS = 10 * 1000;

/** The kinds that it asks for, each with its version; `read-only.test.ts` holds the same list, written by hand. */
export const ASKED_KINDS: Readonly<Record<VisitTarget["kind"], string>> = {
  Node: "v1",
  Machine: "cluster.x-k8s.io/v1beta2",
  MachinePool: "cluster.x-k8s.io/v1beta2",
};

// What the host answers for a cluster that is not connected (H2).
const NOT_CONNECTED = "Cluster not available. Ensure cluster is connected.";
// What it answers in the place of a status that it does not tell (H2).
const UNNAMED = "Unknown error";

/** Whether the entry is connected now, as the catalog says. */
export function isConnected(cluster: string): boolean {
  const entry: CatalogCluster | undefined = Renderer.Catalog.getClusterById(cluster);

  return entry?.status === "connected";
}

/**
 * Sends the GET, once. To a cluster that is not connected now it sends nothing, and answers what the host would. It
 * rejects when a name is no DNS name, a defect of the caller, with nothing sent (P9), and with the reason of the signal
 * when this is aborted: the host has no way to stop a GET, so its answer is dropped.
 */
export const askOtherCluster: AskCluster = async (cluster, target, signal) => {
  const names = target.kind === "Node" ? [target.name] : [target.namespace, target.name];

  signal.throwIfAborted();
  if (!names.every((name) => isDnsName(name))) throw new Error(`Not a DNS name in a request for a ${target.kind}`);
  if (!isConnected(cluster)) return { state: "refused", words: NOT_CONNECTED };

  const { promise, resolve, reject } = Promise.withResolvers<OtherClusterAnswer>();
  const timer = setTimeout(() => resolve({ state: "late" }), ANSWER_MILLISECONDS);
  const drop = () => reject(signal.reason);

  signal.addEventListener("abort", drop);
  void answerOf(cluster, target).then(resolve);

  try {
    return await promise;
  } finally {
    clearTimeout(timer);
    signal.removeEventListener("abort", drop);
  }
};

async function answerOf(cluster: string, target: VisitTarget): Promise<OtherClusterAnswer> {
  try {
    const object = await Renderer.K8s.getResource<KubeObjectData>(cluster, {
      apiVersion: ASKED_KINDS[target.kind],
      ...target,
    });

    if (object === null) return { state: "none" };
    return isFields(object) ? { state: "object", object } : { state: "unnamed" };
  } catch (error) {
    const words = error instanceof Error ? error.message : String(error);

    return words === UNNAMED || words === "" ? { state: "unnamed" } : { state: "refused", words };
  }
}
