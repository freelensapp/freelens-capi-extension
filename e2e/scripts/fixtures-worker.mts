/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// A worker of a command of the fixtures, which works on several states at a time (`onFixtures` of commands.mts): it takes
// its states from those that the workers share, and sends the ones that failed.

import { parentPort, workerData } from "node:worker_threads";
import { workOnFixtures } from "./commands.mts";

parentPort?.postMessage(workOnFixtures(workerData));
