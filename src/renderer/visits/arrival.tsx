/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The component of the frame of a cluster that receives the visits, and draws nothing (SPEC-0023, "Going there", 2, 3).

import { Renderer } from "@freelensapp/extensions";
import { useEffect, useRef } from "react";
import { arrivalLineOf } from "../../common/views/node-search";
import { NODE_WORDS } from "../../common/views/node-words";
import { LATE_MILLISECONDS } from "../../common/visits/messages";
import { ANSWER_MILLISECONDS, askOtherCluster, isConnected } from "../reads/other-cluster-read";
import { onArrive, takeVisit } from "./channel";
import { openTarget } from "./open-target";

import type { Visit } from "../../common/visits/messages";
import type { TargetDoors } from "./open-target";

const {
  Catalog,
  Component: { Notifications },
} = Renderer;

const LOOK_AGAIN_MILLISECONDS = 100;

export interface VisitArrivalProps {
  readonly doors: TargetDoors;
}

/** Takes the visit of its cluster as it mounts and at each `arrive`, and opens it, or says why it does not. */
export function VisitArrival({ doors }: VisitArrivalProps): null {
  const latestDoors = useRef(doors);

  useEffect(() => {
    latestDoors.current = doors;
  });

  useEffect(() => {
    // `take` spends the visit, and where React runs the effects twice, as Freelens dev does, the answer comes to the
    // first of them, which is cleaned up by then: the cleanup ends the subscription alone, and never drops a visit.
    const receive = () => void receiveVisit(() => latestDoors.current);
    const stop = onArrive(receive);

    receive();
    return stop;
  }, []);

  return null;
}

async function receiveVisit(doors: () => TargetDoors): Promise<void> {
  const cluster = Catalog.getActiveCluster();

  if (cluster === undefined) return;

  // Nobody asked anything in this frame, so a `take` that fails says nothing.
  const taken = await takeVisit(cluster.id).catch(() => undefined);

  if (taken === undefined) return;

  const { target, prove } = taken.visit;

  // The frame goes from `/` to its start page, which would close the details opened before (H5).
  if (taken.late || !(await holds(() => globalThis.location.pathname !== "/", LATE_MILLISECONDS))) {
    Notifications.info(lateWordsOf(cluster.name, taken.visit));
    return;
  }

  if (prove !== undefined) {
    // The catalog of a frame that has just started may say `connecting` a moment more.
    await holds(() => isConnected(cluster.id), ANSWER_MILLISECONDS);

    const answer = await askOtherCluster(cluster.id, target, new AbortController().signal);
    const line = arrivalLineOf(cluster, prove, answer);

    if (line !== undefined) {
      Notifications.error(line);
      return;
    }
  }
  openTarget(target, doors());
}

// Only `prove` says whether a visit to a Node came from a Machine or from a MachinePool.
function lateWordsOf(entry: string, { target, prove }: Visit): string {
  return NODE_WORDS.late(entry, target.kind, target.kind === "Node" ? prove?.kind : "Node");
}

// Whether something becomes true within a limit, looked at again and again: the path of the frame tells nobody.
async function holds(isTrue: () => boolean, limit: number): Promise<boolean> {
  const end = Date.now() + limit;

  while (!isTrue()) {
    if (Date.now() >= end) return false;
    await new Promise((resolve) => setTimeout(resolve, LOOK_AGAIN_MILLISECONDS));
  }
  return true;
}
