/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The apply of the fixtures of every state between the two laps of the walk of the pass on the cluster of the definitions
// (SPEC-0007, P6): the one write of that session, which the scripts of the environment make as `pnpm e2e:fixtures:up all`
// does, in a process of their own, after the check of their target. The walk on the demo cluster never imports it.
//
// The scripts take the lock of their state folder, which a session of a test holds while it is open (`openDefinitions` of
// `commands.mts`): the walk closes its own before the apply, and opens it again after.

import { spawn } from "node:child_process";
import { resolve } from "node:path";

const ROOT = resolve(import.meta.dirname, "..", "..");

/** The longest that the apply may take, in milliseconds: the 10 minutes that the command of the pass gives its own. */
export const LAP_APPLY_LIMIT = 10 * 60 * 1000;

/** The command that applies the fixtures of every state, as the command of the pass runs it before a walk (P6). */
export const LAP_APPLY: readonly [string, ...string[]] = ["node", "e2e/scripts/environment.mts", "fixtures-up", "all"];

// The time between the TERM and the KILL of an apply that reached its limit, in milliseconds.
const GRACE = 10 * 1000;

/**
 * Applies the fixtures of every state, and throws when the apply fails or reaches its limit, once its process has ended.
 * The process is not waited for with `spawnSync`, which would stop the reading of what the browser sends, and it stays in
 * the group of the session, so that a signal of the command to that group ends it too.
 */
export async function applyEveryState(
  limit: number = LAP_APPLY_LIMIT,
  [command, ...args]: readonly [string, ...string[]] = LAP_APPLY,
  grace: number = GRACE,
): Promise<void> {
  const child = spawn(command, args, { cwd: ROOT, stdio: ["ignore", "inherit", "inherit"] });
  let limited = false;
  let kill: NodeJS.Timeout | undefined;
  const timer = setTimeout(() => {
    limited = true;
    child.kill("SIGTERM");
    kill = setTimeout(() => child.kill("SIGKILL"), grace);
  }, limit);

  try {
    const ended = await new Promise<string>((done, fail) => {
      child.once("error", fail);
      child.once("exit", (status, signal) => done(status === null ? `the signal ${signal}` : `the status ${status}`));
    });

    if (limited) {
      throw new Error(`The apply of the fixtures of every state reached its limit of ${limit / 1000} seconds`);
    }
    if (ended !== "the status 0") {
      throw new Error(`The apply of the fixtures of every state failed: its process ended with ${ended}`);
    }
  } finally {
    clearTimeout(timer);
    clearTimeout(kill);
  }
}
