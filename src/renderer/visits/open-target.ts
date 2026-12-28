/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// How the frame opens the object of a visit, or of a search that ended in its own cluster (SPEC-0023, P7): a Node in the
// details of the host, over the page that is shown (H6), a Machine or a MachinePool through the doors of the extension.

import { Renderer } from "@freelensapp/extensions";

import type { VisitTarget } from "../../common/visits/messages";
import type { ViewHost } from "../details/cluster-details-v1beta2";

export type TargetDoors = Pick<ViewHost, "openMachine" | "openMachinePool">;

/** Opens the details of the object in this frame. A Node needs no door; without one a Machine throws, a defect. */
export function openTarget(target: VisitTarget, doors?: TargetDoors): void {
  if (target.kind === "Node") {
    Renderer.Navigation.showDetails(`/api/v1/nodes/${target.name}`);
    return;
  }
  if (doors === undefined) throw new Error(`No door to a ${target.kind}`);

  const open = target.kind === "Machine" ? doors.openMachine : doors.openMachinePool;

  open(target.namespace, target.name);
}
