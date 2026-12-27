/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The ways from a view to the others, each a mock, for the tests that render a view: one place for them all, so that a
// way that the views get is added here, and the type check says it when it is not.

import { vi } from "vitest";

import type { ViewHost } from "../src/renderer/details/cluster-details-v1beta2";

export function viewHostOfMocks() {
  return {
    openCluster: vi.fn<ViewHost["openCluster"]>(),
    openTree: vi.fn<ViewHost["openTree"]>(),
    openMachine: vi.fn<ViewHost["openMachine"]>(),
    openMachinePool: vi.fn<ViewHost["openMachinePool"]>(),
    openMachineDeployment: vi.fn<ViewHost["openMachineDeployment"]>(),
    openMachineSet: vi.fn<ViewHost["openMachineSet"]>(),
    openMachineHealthCheck: vi.fn<ViewHost["openMachineHealthCheck"]>(),
    openMachineDrainRule: vi.fn<ViewHost["openMachineDrainRule"]>(),
    openIPAddressClaim: vi.fn<ViewHost["openIPAddressClaim"]>(),
    openIPAddress: vi.fn<ViewHost["openIPAddress"]>(),
    openControlPlane: vi.fn<ViewHost["openControlPlane"]>(),
    openList: vi.fn<ViewHost["openList"]>(),
    openOwnedMachines: vi.fn<ViewHost["openOwnedMachines"]>(),
    openHealthCheckMachines: vi.fn<ViewHost["openHealthCheckMachines"]>(),
    openDrainRuleMachines: vi.fn<ViewHost["openDrainRuleMachines"]>(),
    openClustersOfClass: vi.fn<ViewHost["openClustersOfClass"]>(),
    openClusterClass: vi.fn<ViewHost["openClusterClass"]>(),
    openExtensionConfig: vi.fn<ViewHost["openExtensionConfig"]>(),
    openProvider: vi.fn<ViewHost["openProvider"]>(),
    openPage: vi.fn<ViewHost["openPage"]>(),
  } satisfies ViewHost;
}
