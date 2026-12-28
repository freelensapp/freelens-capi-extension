/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Main's side of the visits (SPEC-0023, "Going there", 1, 2): it keeps one visit, moves the window to its cluster, and
// gives the visit to the frame of that cluster. The one module that broadcasts ("Safety").

import { Main } from "@freelensapp/extensions";
import { ENTRY_LABELS } from "../common/kubeconfig/messages";
import { ARRIVE_CHANNEL, isVisit, LATE_MILLISECONDS, TAKE_CHANNEL, VISIT_CHANNEL } from "../common/visits/messages";

import type { CatalogCluster } from "../common/views/node-search";
import type { TakenVisit, Visit, VisitOutcome } from "../common/visits/messages";

/** Registers `visit` and `take`, as the extension starts in main. */
export function handleVisits(extension: Main.LensExtension): void {
  const visits = Visits.createInstance(extension);

  visits.handle(VISIT_CHANNEL, (_event, message: unknown) => visits.visit(message));
  visits.handle(TAKE_CHANNEL, (_event, cluster: unknown) => visits.take(cluster));
}

// The host keeps one instance of each class that extends its `Ipc`, so the visits have a class of their own.
class Visits extends Main.Ipc {
  // The one visit that waits, each in the place of the one before.
  private waiting: { readonly visit: Visit; readonly since: number } | undefined;

  async visit(message: unknown): Promise<VisitOutcome> {
    if (!isVisit(message)) throw new Error("Not a visit");
    if (!mayGoTo(message)) return "not-connected";

    const kept = { visit: message, since: Date.now() };

    this.waiting = kept;
    try {
      await Main.Navigation.navigate(`/cluster/${message.cluster}`);
    } catch (error) {
      // The frame that asked says that it failed: nothing opens later by itself.
      if (this.waiting === kept) this.waiting = undefined;
      throw error;
    }
    this.broadcast(ARRIVE_CHANNEL);
    return "opened";
  }

  take(cluster: unknown): TakenVisit | undefined {
    if (typeof cluster !== "string") throw new Error("Not the id of a cluster");

    const { waiting } = this;

    // Every frame hears `arrive`: a visit is given to the frame of its own cluster alone.
    if (waiting?.visit.cluster !== cluster) return undefined;
    this.waiting = undefined;
    return { visit: waiting.visit, late: Date.now() - waiting.since > LATE_MILLISECONDS };
  }
}

// The window connects the cluster that it goes to (H3). So without `prove` the entry is connected already, and with it
// the entry is one that SPEC-0022 made for the Cluster of the identity (P6): no message can connect a cluster that the
// user added by hand.
function mayGoTo({ cluster, prove }: Visit): boolean {
  const entry: CatalogCluster | undefined = Main.Catalog.getClusterById(cluster);

  if (entry === undefined) return false;
  if (prove === undefined) return entry.status === "connected";

  const { namespace, name, uid } = prove.cluster;
  const { labels } = entry;

  return (
    Boolean(labels[ENTRY_LABELS.management]) &&
    labels[ENTRY_LABELS.namespace] === namespace &&
    labels[ENTRY_LABELS.cluster] === name &&
    Boolean(uid) &&
    labels[ENTRY_LABELS.uid] === uid
  );
}
