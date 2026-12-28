/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The frame's side of the visits (SPEC-0023, "Going there"): the one module that invokes `visit` and `take`, and
// listens to `arrive` ("Safety").

import { Renderer } from "@freelensapp/extensions";
import { ARRIVE_CHANNEL, TAKE_CHANNEL, VISIT_CHANNEL } from "../../common/visits/messages";

import type { TakenVisit, Visit, VisitOutcome } from "../../common/visits/messages";

// The host keeps one instance of each class that extends its `Ipc`, so the visits have a class of their own.
class Visits extends Renderer.Ipc {}

let channel: Visits | undefined;

/** Makes the channel of the frame, as the extension starts there. */
export function startVisits(extension: Renderer.LensExtension): void {
  channel = Visits.createInstance(extension);
}

function started(): Visits {
  if (channel === undefined) throw new Error("The visits have not started in this frame");
  return channel;
}

/** Asks main to go to another cluster and to show an object there. */
export async function sendVisit(visit: Visit): Promise<VisitOutcome> {
  return await started().invoke(VISIT_CHANNEL, visit);
}

/** The visit that waits for the cluster of this frame, which main gives once. */
export async function takeVisit(cluster: string): Promise<TakenVisit | undefined> {
  return await started().invoke(TAKE_CHANNEL, cluster);
}

/** Calls back at each `arrive`; the function that it returns ends it. */
export function onArrive(arrived: () => void): () => void {
  return started().listen(ARRIVE_CHANNEL, () => arrived());
}
