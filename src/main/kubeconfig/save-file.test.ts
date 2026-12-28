/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { chmodSync, existsSync, mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as electron from "electron";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { chooseFile, writeChosenFile } from "./save-file";

// The steps of the file that a case makes fail, by their names.
const disk = vi.hoisted(() => ({ fails: {} as Record<string, string>, steps: [] as string[], modes: [] as number[] }));

vi.mock("electron", () => ({ dialog: { showSaveDialog: vi.fn() } }));
vi.mock("node:fs/promises", async (original) => {
  const real = await original<typeof import("node:fs/promises")>();
  const run = (name: string, step: () => Promise<unknown>) => {
    const code = disk.fails[name];

    disk.steps.push(name);
    return code === undefined ? step() : Promise.reject(Object.assign(new Error("words"), { code }));
  };

  return {
    ...real,
    rm: (...args: Parameters<typeof real.rm>) => run("rm", () => real.rm(...args)),
    open: async (...args: Parameters<typeof real.open>) => {
      const file = await real.open(...args);

      disk.modes.push((await file.stat()).mode & 0o777);

      return {
        chmod: (mode: number) => run("chmod", () => file.chmod(mode)),
        truncate: () => run("truncate", () => file.truncate()),
        // A write that fails halfway: some of the bytes are in the file.
        writeFile: async (bytes: Uint8Array) => {
          if (disk.fails.write !== undefined) await file.write(bytes.subarray(0, 3));
          return run("write", () => file.writeFile(bytes));
        },
        sync: () => run("sync", () => file.sync()),
        close: async () => {
          await file.close().catch(() => undefined);
          return run("close", () => Promise.resolve());
        },
      };
    },
  };
});

const BYTES = Uint8Array.from([0x61, 0x62, 0x63, 0x0d, 0x0a, 0xff, 0x00]);

let root: string;
let path: string;

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "capi-save-"));
  path = join(root, "md.kubeconfig");
  disk.fails = {};
  disk.steps.length = 0;
  disk.modes.length = 0;
});

afterEach(() => {
  chmodSync(root, 0o700);
  rmSync(root, { recursive: true, force: true });
});

const modeOf = (file: string) => statSync(file).mode & 0o777;

describe("chooseFile (SPEC-0022, P7)", () => {
  it("suggests the name of the Cluster, and gives the file that was chosen", async () => {
    const dialog = vi.mocked(electron.dialog.showSaveDialog);

    dialog.mockResolvedValue({ canceled: false, filePath: path });

    expect(await chooseFile("md")).toBe(path);
    expect(dialog).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ defaultPath: "md.kubeconfig" }));
  });

  it.each([
    ["closed", { canceled: true, filePath: "" }],
    ["closed with a path", { canceled: true, filePath: "/x" }],
    ["with no path", { canceled: false, filePath: "" }],
  ])("gives nothing for a dialog that was %s", async (_name, answer) => {
    vi.mocked(electron.dialog.showSaveDialog).mockResolvedValue(answer);

    expect(await chooseFile("md")).toBeUndefined();
  });

  it("takes the dialog from Electron at each save", async () => {
    vi.mocked(electron.dialog.showSaveDialog).mockResolvedValue({ canceled: true, filePath: "" });
    await chooseFile("md");

    const before = electron.dialog.showSaveDialog;

    electron.dialog.showSaveDialog = vi.fn(async () => ({ canceled: false, filePath: "/stood/in" }));
    expect(await chooseFile("md")).toBe("/stood/in");
    electron.dialog.showSaveDialog = before;
  });
});

describe("writeChosenFile (SPEC-0022, P7)", () => {
  it("writes the bytes as they are in a file for the user alone", async () => {
    expect(await writeChosenFile(path, BYTES)).toEqual({ state: "saved", path });
    expect([...readFileSync(path)]).toEqual([...BYTES]);
    expect(modeOf(path)).toBe(0o600);
    // From the moment that it is there.
    expect(disk.modes).toEqual([0o600]);
  });

  it("takes a file that was there from the others before it writes, and leaves nothing of what it held", async () => {
    writeFileSync(path, "x".repeat(100));
    chmodSync(path, 0o644);

    expect(await writeChosenFile(path, BYTES)).toEqual({ state: "saved", path });
    expect([...readFileSync(path)]).toEqual([...BYTES]);
    expect(modeOf(path)).toBe(0o600);
    expect(disk.steps).toEqual(["chmod", "truncate", "write", "sync", "close"]);
  });

  it("does not take a device, which empties and flushes nothing, for a failure", async () => {
    disk.fails = { truncate: "EINVAL", sync: "EINVAL" };

    expect(await writeChosenFile(path, BYTES)).toEqual({ state: "saved", path });
  });

  it.each(["chmod", "truncate", "write", "sync", "close"])(
    "deletes the file that it made when the %s fails",
    async (step) => {
      disk.fails = { [step]: "ENOSPC" };

      expect(await writeChosenFile(path, BYTES)).toEqual({
        state: "not-written",
        code: "ENOSPC",
        path,
        partial: false,
      });
      expect(existsSync(path)).toBe(false);
    },
  );

  it.each(["chmod", "truncate"])("leaves a file that was there as it was: %s", async (step) => {
    writeFileSync(path, "of before");
    disk.fails = { [step]: "EPERM" };

    expect(await writeChosenFile(path, BYTES)).toEqual({ state: "not-written", code: "EPERM", path, partial: false });
    expect(readFileSync(path, "utf8")).toBe("of before");
    expect(disk.steps).not.toContain("rm");
  });

  it.each(["write", "sync", "close"])("says that a file that was there may hold a part: %s", async (step) => {
    writeFileSync(path, "of before");
    disk.fails = { [step]: "ENOSPC" };

    expect(await writeChosenFile(path, BYTES)).toEqual({ state: "not-written", code: "ENOSPC", path, partial: true });
    expect(existsSync(path)).toBe(true);
    expect(disk.steps).not.toContain("rm");
  });

  it("says so for a file that it made and cannot delete", async () => {
    disk.fails = { write: "ENOSPC", rm: "EBUSY" };

    expect(await writeChosenFile(path, BYTES)).toEqual({ state: "not-written", code: "ENOSPC", path, partial: true });
  });

  it("touches nothing when the file cannot be opened", async () => {
    const lost = join(root, "none", "md.kubeconfig");

    expect(await writeChosenFile(lost, BYTES)).toEqual({
      state: "not-written",
      code: "ENOENT",
      path: lost,
      partial: false,
    });
    expect(disk.steps).toEqual([]);
  });
});
