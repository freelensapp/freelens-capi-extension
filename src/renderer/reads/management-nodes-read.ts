/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one read of the Nodes of the management cluster (SPEC-0026, P5, P11): one list, asked for by the confirmation of the
// deletion of a Cluster alone, of which `managementNodeOf` keeps what the two proofs need. It stores nothing, watches
// nothing and shows no refusal by itself. `src/renderer/read-only.test.ts` holds it to that.

import { Renderer } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import { fieldsOf } from "../../common/views/objects";
import { failureOf } from "../../common/views/read-state";
import { managementNodeOf } from "../../common/views/self-managed";

import type { ManagementNodes } from "../../common/views/self-managed";

const NODES_PATH = "/api/v1/nodes";

/** How long the confirmation waits for the Nodes before it lets the user go on (P5). */
export const NODES_SECONDS = 5;

export interface ManagementNodesRead {
  /** Observable: reading, late after `NODES_SECONDS`, then the Nodes or the failure, whenever they come. */
  readonly nodes: () => ManagementNodes;
  /** Sends the list, once, until the signal ends it: the `opened` of the action. */
  readonly start: (signal: AbortSignal) => void;
}

/** A read for one confirmation, not started. */
export function managementNodesRead(): ManagementNodesRead {
  const answer = observable.object<{ now: ManagementNodes }>({ now: { state: "reading" } }, {}, { deep: false });
  let started = false;

  return {
    nodes: () => answer.now,
    start: (signal) => {
      if (started || signal.aborted) return;
      started = true;
      void follow(signal, (nodes) =>
        runInAction(() => {
          answer.now = nodes;
        }),
      );
    },
  };
}

// Never rejects, and tells nothing once the signal has ended: the confirmation is closed.
async function follow(signal: AbortSignal, tell: (nodes: ManagementNodes) => void): Promise<void> {
  const late = setTimeout(() => tell({ state: "late" }), NODES_SECONDS * 1000);
  const stop = () => clearTimeout(late);

  signal.addEventListener("abort", stop, { once: true });

  const nodes = await answerOf(signal);

  stop();
  signal.removeEventListener("abort", stop);
  if (!signal.aborted) tell(nodes);
}

async function answerOf(signal: AbortSignal): Promise<ManagementNodes> {
  try {
    const cluster = Renderer.Catalog.getActiveCluster();

    if (cluster === undefined) throw new Error("This frame has no cluster.");

    const list = await Renderer.K8sApi.KubeJsonApi.forCluster(cluster.id).get<unknown>(NODES_PATH, {}, { signal });
    const items = fieldsOf(list)?.items;

    // An answer with no list says nothing of the Nodes: it is never read as "there are none".
    if (!Array.isArray(items)) return { state: "failed", message: "" };
    return { state: "read", nodes: items.flatMap((item) => managementNodeOf(item) ?? []) };
  } catch (error) {
    // The client of the host rejects with an object of its own, or with the body of a 403 (SPEC-0018, H3).
    return { state: "failed", message: failureOf(error).message };
  }
}
