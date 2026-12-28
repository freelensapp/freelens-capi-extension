/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The apply of the fixtures between the two laps of the walk on the cluster of the definitions (SPEC-0007, P6; SPEC-0013,
// "Notes and deviations"): the command of the scripts, a failure of it, and its limit, on processes made for the cases,
// which write to no cluster.

import { mkdtempSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { applyEveryState, LAP_APPLY, LAP_APPLY_LIMIT } from "../e2e/scripts/pre-review-apply.mts";

const repository = join(import.meta.dirname, "..");
const sourceOf = (file: string) => readFileSync(join(repository, file), "utf8");

describe("the apply of the fixtures between the laps (SPEC-0007, P6)", () => {
  let folder = "";

  beforeEach(() => {
    folder = mkdtempSync(join(tmpdir(), "pre-review-apply-"));
  });

  afterEach(() => {
    rmSync(folder, { recursive: true, force: true });
  });

  // A process that runs a line of code, with the path of a file of the case as its argument.
  const running = (code: string): readonly [string, ...string[]] => [
    process.execPath,
    "-e",
    code,
    join(folder, "written"),
  ];
  const written = () => readFileSync(join(folder, "written"), "utf8");

  it("is the command that `pnpm e2e:fixtures:up all` runs, with the limit that the command of the pass gives its own apply", () => {
    const scripts = JSON.parse(sourceOf("package.json")).scripts as Record<string, string>;
    const [, minutes] = /^const APPLY_LIMIT = (\d+) \* 60 \* 1000;/m.exec(sourceOf("e2e/scripts/pre-review.mts")) ?? [];

    expect(LAP_APPLY.join(" ")).toBe(`${scripts["e2e:fixtures:up"]} all`);
    expect(LAP_APPLY_LIMIT).toBe(Number(minutes) * 60 * 1000);
  });

  it("ends once its process has ended, which runs in the folder of the repository", async () => {
    await applyEveryState(
      20_000,
      running("setTimeout(() => require('node:fs').writeFileSync(process.argv[1], process.cwd()), 200)"),
    );
    expect(written()).toBe(repository);
  });

  it("fails with the status of a process that fails, and with one that cannot start", async () => {
    await expect(applyEveryState(20_000, running("process.exit(3)"))).rejects.toThrow(
      "The apply of the fixtures of every state failed: its process ended with the status 3",
    );
    await expect(applyEveryState(20_000, running("process.kill(process.pid, 'SIGKILL')"))).rejects.toThrow(
      "its process ended with the signal SIGKILL",
    );
    await expect(applyEveryState(20_000, [join(folder, "nothing")])).rejects.toThrow("ENOENT");
  });

  it("stops the process at its limit, and says so also when the process then ends well", async () => {
    await expect(
      applyEveryState(
        1000,
        running(
          "process.on('SIGTERM', () => { require('node:fs').writeFileSync(process.argv[1], 'TERM'); process.exit(0); }); setInterval(() => {}, 1000)",
        ),
        20_000,
      ),
    ).rejects.toThrow("The apply of the fixtures of every state reached its limit of 1 seconds");
    expect(written()).toBe("TERM");
  });

  it("kills a process that stays after the TERM of its limit", async () => {
    const started = Date.now();

    await expect(
      applyEveryState(1000, running("process.on('SIGTERM', () => {}); setTimeout(() => {}, 15000)"), 300),
    ).rejects.toThrow("reached its limit");
    expect(Date.now() - started).toBeLessThan(10_000);
  });
});
