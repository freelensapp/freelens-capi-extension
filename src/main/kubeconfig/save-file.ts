/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The file that the user chooses for the kubeconfig (SPEC-0022, P7): the dialog of the system, then the bytes as they are.

import { constants, open, rm } from "node:fs/promises";
import * as electron from "electron";
import { fileCodeOf } from "./entries";
import type { FileHandle } from "node:fs/promises";

import type { KubeconfigOutcome } from "../../common/kubeconfig/messages";

/** Asks for the file, with `<cluster>.kubeconfig` suggested; `undefined` when the dialog was closed. */
export async function chooseFile(cluster: string): Promise<string | undefined> {
  // Taken from Electron at each save, never kept: a session puts one of its own there.
  const { canceled, filePath } = await electron.dialog.showSaveDialog({
    defaultPath: `${cluster}.kubeconfig`,
    properties: ["createDirectory", "showOverwriteConfirmation"],
  });

  return canceled || filePath === "" ? undefined : filePath;
}

// The file, and whether this save made it. One that was there is opened in place and not renamed over: a sandboxed
// Freelens can be given that one path alone.
async function opened(path: string): Promise<{ readonly file: FileHandle; readonly made: boolean }> {
  try {
    return { file: await open(path, "wx", 0o600), made: true };
  } catch (error) {
    if (fileCodeOf(error) !== "EEXIST") throw error;
    // Not emptied here: when its mode cannot be set it stays as it was.
    return { file: await open(path, constants.O_WRONLY | constants.O_CREAT, 0o600), made: false };
  }
}

// A device has nothing to empty and nothing to flush.
async function butOnDevice(step: Promise<void>): Promise<void> {
  try {
    await step;
  } catch (error) {
    if (fileCodeOf(error) !== "EINVAL") throw error;
  }
}

/** Writes the bytes in the file, for its user alone. Its promise never rejects. */
export async function writeChosenFile(
  path: string,
  bytes: Uint8Array,
): Promise<Extract<KubeconfigOutcome, { readonly state: "saved" | "not-written" }>> {
  let made = false;
  // Whether what was in the file is gone, and a part of the bytes may be there.
  let begun = false;
  let file: FileHandle | undefined;

  try {
    ({ file, made } = await opened(path));
    // Before the bytes, since a file that was there has a mode of its own.
    await file.chmod(0o600);
    await butOnDevice(file.truncate());
    begun = true;
    await file.writeFile(bytes);
    await butOnDevice(file.sync());
    await file.close();
    return { state: "saved", path };
  } catch (error) {
    const partial = file !== undefined && !(await undone(file, made ? path : undefined)) && begun;

    return { state: "not-written", code: fileCodeOf(error), path, partial };
  }
}

// Closes the file and deletes the one that this save made; what was written over one that was there stays.
async function undone(file: FileHandle, made: string | undefined): Promise<boolean> {
  try {
    await file.close();
  } catch {
    // It was the closing that failed.
  }
  if (made === undefined) return false;
  try {
    await rm(made, { force: true });
    return true;
  } catch {
    return false;
  }
}
