/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The doors of a view to the MachinePools and to the Machines of an owner (SPEC-0010, P3, P9, P14, "The page and its
// sidebar entry"; SPEC-0009, P10), in one place, so that every view that names a pool opens it alike: the pages of the
// lists, the overview, the page of the tree and the panels in the details of the host.
//
// Each opens a page with the one parameter that it names. The navigation of the extension builds the address from the
// parameters that it is given alone, so a door clears the others of that page, a filter or the details that were open,
// also when it opens the page that it is pressed on, and it adds one entry to the history of the frame. None passes a
// parameter with an empty value (SPEC-0006, P2).

import { detailsAddressOf } from "../../common/views/details-address";
import { ownerAddressOf } from "../../common/views/owner-address";
import { MACHINE_POOLS_PAGE, MACHINES_PAGE } from "./page-ids";

import type { Renderer } from "@freelensapp/extensions";

import type { ViewHost } from "../details/cluster-details-v1beta2";

export function poolDoors(
  extension: Renderer.LensExtension,
): Pick<ViewHost, "openMachinePool" | "openMachinePools" | "openOwnedMachines"> {
  return {
    openMachinePool: (namespace, name) =>
      void extension.navigate(MACHINE_POOLS_PAGE, { details: detailsAddressOf(namespace, name) }),
    openMachinePools: (namespace, cluster) =>
      void extension.navigate(MACHINE_POOLS_PAGE, { cluster: detailsAddressOf(namespace, cluster) }),
    openOwnedMachines: (owner) => void extension.navigate(MACHINES_PAGE, { owner: ownerAddressOf(owner) }),
  };
}
