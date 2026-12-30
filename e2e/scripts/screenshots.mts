/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// `pnpm screenshots` (SPEC-0027, P7, P8): takes the pictures of the README again. It starts the official Freelens with a
// profile of its own, whose one cluster is that of the demo, has `integration/screenshots.tests.ts` install the extension
// and take the pictures, and ends the application and its profile, which holds a copy of the kubeconfig, whatever comes.

import { copyFileSync, existsSync, mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { homedir, platform, tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { setTimeout as delay } from "node:timers/promises";
import { ensure } from "./checks.mts";
import { kindClusterOf } from "./pre-review-command.mts";
import { interruptsOf, runChild } from "./pre-review-run.mts";
import { profileOfPictures, screenshotsRunOf } from "./screenshots-checks.mts";
import { stateFolder } from "./state.mts";
import type { AddressInfo } from "node:net";

import type { ChildEnd, Interrupts } from "./pre-review-run.mts";

const ROOT = join(import.meta.dirname, "../..");
const START_LIMIT = 2 * 60 * 1000;
const PICTURES_LIMIT = 30 * 60 * 1000;

async function freePort(): Promise<number> {
  const server = createServer();

  await new Promise<void>((listening) => server.listen(0, "127.0.0.1", listening));

  const { port } = server.address() as AddressInfo;

  await new Promise((closed) => server.close(closed));
  return port;
}

async function answers(endpoint: string): Promise<boolean> {
  try {
    return (await fetch(`${endpoint}/json/version`, { signal: AbortSignal.timeout(2000) })).ok;
  } catch {
    return false;
  }
}

// Starts the application in a process group of its own, which `end` ends as a signal of the run does.
function start(freelens: string, port: number, profile: string, interrupts: Interrupts) {
  const command = [freelens, `--remote-debugging-port=${port}`];
  // A machine with no screen, as a workstation reached through a terminal.
  const screen =
    platform() === "linux" && !process.env.DISPLAY ? ["xvfb-run", "-a", "-s", "-screen 0 1600x1000x24"] : [];
  const [program, ...args] = [...screen, ...command];
  let over: NodeJS.Signals | undefined;
  let ended: ChildEnd | undefined;
  let group: number | undefined;
  const app = runChild(
    program,
    args,
    { cwd: profile, env: { ...process.env, FREELENS_INTEGRATION_TESTING_DIR: profile } as Record<string, string> },
    {
      ...interrupts,
      signal: () => over ?? interrupts.signal(),
      hold: (leader) => {
        group = leader;
        return interrupts.hold(leader);
      },
    },
  ).then((end) => {
    ended = end;
  });

  return {
    ended: () => ended,
    end: async () => {
      over ??= "SIGTERM";
      if (ended === undefined && group !== undefined) process.kill(-group, over);
      await app;
    },
  };
}

async function main(argv: readonly string[]): Promise<number> {
  const run = screenshotsRunOf(argv, platform(), process.cwd());
  const cluster = kindClusterOf("demo");
  const kubeconfig = join(stateFolder(process.env, homedir()), cluster, "kubeconfig");

  ensure(existsSync(run.freelens), `There is no Freelens at ${run.freelens}: --freelens names another program`);
  ensure(existsSync(kubeconfig), "The demo is not up: pnpm demo:up, then pnpm demo:fleet");

  const interrupts = interruptsOf(undefined, {
    first: (signal) => `Error: ${signal}: the application is ended, with its profile`,
    again: (first) => `The run is ending on ${first} already`,
  });
  const profile = mkdtempSync(join(tmpdir(), "freelens-capi-screenshots-"));

  try {
    const copy = join(profile, "kubeconfig");
    const { file, store } = profileOfPictures(profile, copy);

    copyFileSync(kubeconfig, copy);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, JSON.stringify(store));

    const port = await freePort();
    const endpoint = `http://127.0.0.1:${port}`;
    const app = start(run.freelens, port, profile, interrupts);

    try {
      const deadline = Date.now() + START_LIMIT;

      while (!(await answers(endpoint))) {
        if (interrupts.signal() !== undefined) return 1;
        ensure(app.ended() === undefined && Date.now() < deadline, `${run.freelens} did not start`);
        await delay(500);
      }

      const { status } = await runChild(
        "pnpm",
        ["screenshots:take", "--reporter=verbose"],
        {
          cwd: ROOT,
          env: {
            ...process.env,
            FREELENS_CDP_URL: endpoint,
            TEST_KIND_CLUSTER_NAME: cluster,
            TEST_EXTENSION: run.extension,
            TEST_PICTURES: run.pictures.join(","),
            TEST_SCREENSHOTS_DIR: join(ROOT, "docs", "screenshots"),
          } as Record<string, string>,
          limit: PICTURES_LIMIT,
        },
        interrupts,
      );

      return status ?? 1;
    } finally {
      await app.end();
    }
  } finally {
    rmSync(profile, { recursive: true, force: true });
    interrupts.dispose();
  }
}

try {
  process.exitCode = await main(process.argv.slice(2));
} catch (error) {
  console.error(`Error: ${error instanceof Error ? error.message : String(error)}`);
  process.exitCode = 1;
}
