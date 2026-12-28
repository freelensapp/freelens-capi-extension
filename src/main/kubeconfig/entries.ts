/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The clusters that the user added: the folder, a copy and a record for each, and the source of the catalog made of them
// (SPEC-0022, P6, P8, P9, P11, P12).

import { hash } from "node:crypto";
import { chmod, mkdir, readdir, readFile, rename, rm, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { Common } from "@freelensapp/extensions";
import { observable, runInAction } from "mobx";
import {
  ENTRY_LABELS,
  ENTRY_SOURCE,
  entryNameOf,
  isPlaceOfCluster,
  TOKEN_CREDENTIAL,
} from "../../common/kubeconfig/messages";
import { fieldsOf, textOf } from "../../common/views/objects";
import { contextNameOf } from "./usable-kubeconfig";

import type { IObservableArray } from "mobx";

import type { DroppedCopy, KubeconfigOutcome, KubeconfigRequest } from "../../common/kubeconfig/messages";
import type { UsableKubeconfig } from "./usable-kubeconfig";

/** The form of the records that this release writes. A later one reads every form that was ever written. */
export const RECORD_FORM = 1;

/** What is kept of an entry beside its copy: its labels and its two names, and no credential. */
export interface EntryRecord {
  readonly form: typeof RECORD_FORM;
  readonly id: string;
  /** Of the entry in the catalog. */
  readonly name: string;
  readonly management: string;
  /** Of the management cluster, as it was. */
  readonly managementName: string;
  readonly namespace: string;
  readonly cluster: string;
  readonly uid: string;
  readonly server: string;
  readonly credential: string;
}

/** The Cluster of a message. */
export type EntryPlace = Pick<KubeconfigRequest, "management" | "namespace" | "name" | "uid">;

export interface EntriesOptions {
  /** Asks for `kubeconfigs` in the folder of the extension: it is made here, with its mode. */
  readonly folder: () => Promise<string>;
  /** The clusters of the catalog now, those of others among them (P9). */
  readonly clusters: () => readonly { readonly id: string; readonly name: string }[];
}

/**
 * The id of an entry: 32 hexadecimal characters of the SHA-256 of `<management>/<namespace>/<name>`, with `/<uid>` after
 * them when the entry of another Cluster has that id (P6, H4).
 */
export function entryIdOf({ management, namespace, name }: Omit<EntryPlace, "uid">, uid?: string): string {
  const names = `${management}/${namespace}/${name}`;

  return hash("sha256", uid === undefined ? names : `${names}/${uid}`, "hex").slice(0, 32);
}

const ID = /^[0-9a-f]{32}$/;
const SERVER = /^[^\s/@?#]+:\d{1,5}$/;
const DATE = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/;

/** A record as it was read from a file, of any form that a release wrote, or `undefined` when it is not valid. */
export function entryRecordOf(value: unknown): EntryRecord | undefined {
  const fields = fieldsOf(value);

  // A new form is read here beside this one, and turned into it: an Update of the extension loses no entry.
  if (fields?.form !== 1) return undefined;

  const text = (name: Exclude<keyof EntryRecord, "form">) => textOf(fields[name]) ?? "";
  const record: EntryRecord = {
    form: RECORD_FORM,
    id: text("id"),
    name: text("name"),
    management: text("management"),
    managementName: text("managementName"),
    namespace: text("namespace"),
    cluster: text("cluster"),
    uid: text("uid"),
    server: text("server"),
    credential: text("credential"),
  };
  const valid =
    ID.test(record.id) &&
    record.name !== "" &&
    record.managementName !== "" &&
    isPlaceOfCluster({ ...record, name: record.cluster }) &&
    SERVER.test(record.server) &&
    (record.credential === TOKEN_CREDENTIAL || DATE.test(record.credential));

  return valid ? record : undefined;
}

// Somebody went back to this release from one that writes another form: its entries are not for this one to delete.
function isOfLaterRelease(value: unknown): boolean {
  const form = fieldsOf(value)?.form;

  return Number.isInteger(form) && Number(form) > RECORD_FORM;
}

// What is written over a record that cannot be deleted: it is not valid, so the next start deletes the copy that it was of
// and does not publish it (P12). The name is for what that start says.
function markOfRemoval({ name }: EntryRecord): string {
  return `${JSON.stringify({ form: RECORD_FORM, name, removed: true })}\n`;
}

function isRemoved(value: unknown): boolean {
  return fieldsOf(value)?.removed === true;
}

/** The code of an error of the file system, and nothing of its words. */
export function fileCodeOf(error: unknown): string {
  const code = textOf(fieldsOf(error)?.code);

  return code !== undefined && /^[A-Z][A-Z0-9_]*$/.test(code) ? code : "UNKNOWN";
}

/** The path that an error of the file system names, or an empty text. */
function pathOfError(error: unknown): string {
  return textOf(fieldsOf(error)?.path) ?? "";
}

const COPY = ".yaml";
const RECORD = ".json";
const besideOf = (file: string) => `${file}.new`;

async function makeFolder(folder: string): Promise<void> {
  await mkdir(folder, { recursive: true, mode: 0o700 });
  // The folder may be there already, with another mode.
  await chmod(folder, 0o700);
}

/** Whether a file is there no more: one that was not there is not. */
async function deleted(file: string): Promise<boolean> {
  try {
    await rm(file, { force: true });
    return true;
  } catch {
    return false;
  }
}

// In place and not beside: a folder that lets nobody delete a file of it can still let its owner write over one.
async function marked(file: string, record: EntryRecord): Promise<boolean> {
  try {
    await writeFile(file, markOfRemoval(record), { mode: 0o600, flush: true });
    return true;
  } catch {
    return false;
  }
}

async function readIfThere(file: string): Promise<Uint8Array | undefined> {
  try {
    return await readFile(file);
  } catch (error) {
    if (fileCodeOf(error) === "ENOENT") return undefined;
    throw error;
  }
}

// `wx` makes the file, so that its mode is ours from its first byte: one that a stop left there goes first.
async function writeBeside(file: string, content: string | Uint8Array): Promise<void> {
  await rm(besideOf(file), { force: true });
  await writeFile(besideOf(file), content, { flag: "wx", mode: 0o600, flush: true });
}

// What the disk did not give, which is not a record that is not valid: the next start may read it.
const UNREAD = Symbol("a record that could not be read");

async function readRecord(file: string): Promise<unknown> {
  let text: string;

  try {
    text = await readFile(file, "utf8");
  } catch {
    return UNREAD;
  }
  try {
    return JSON.parse(text);
  } catch {
    return undefined;
  }
}

async function nameOfCopy(record: unknown, copy: string): Promise<string> {
  const name = textOf(fieldsOf(record)?.name);

  if (name !== undefined && name !== "") return name;
  try {
    return contextNameOf(await readFile(copy, "utf8")) ?? "";
  } catch {
    return "";
  }
}

function descriptionOf({ namespace, cluster, managementName }: EntryRecord): string {
  return `Workload cluster ${namespace}/${cluster} of ${managementName}`;
}

function labelsOf(record: EntryRecord): Record<string, string> {
  return {
    [ENTRY_LABELS.management]: record.management,
    [ENTRY_LABELS.namespace]: record.namespace,
    [ENTRY_LABELS.cluster]: record.cluster,
    [ENTRY_LABELS.uid]: record.uid,
    [ENTRY_LABELS.server]: record.server,
    [ENTRY_LABELS.credential]: record.credential,
  };
}

function entityOf(record: EntryRecord, copy: string): Common.Catalog.KubernetesCluster {
  return new Common.Catalog.KubernetesCluster({
    metadata: {
      uid: record.id,
      name: record.name,
      source: ENTRY_SOURCE,
      description: descriptionOf(record),
      labels: labelsOf(record),
    },
    status: { phase: "disconnected" },
    spec: { kubeconfigPath: copy, kubeconfigContext: record.cluster },
  });
}

type NotWritten = Extract<KubeconfigOutcome, { readonly state: "not-written" }>;

export class KubeconfigEntries {
  /** What main publishes: one entity for each copy that has a valid record. */
  readonly source: IObservableArray<Common.Catalog.KubernetesCluster> = observable.array([], { deep: false });

  // The record of each entity of the source.
  #records: readonly EntryRecord[] = [];

  // Where the files of every entry of the source are: found by the start or by the Add that published it.
  #folder = "";

  constructor(readonly options: EntriesOptions) {}

  /** Reads the folder, fills the source, deletes what has no valid record, and gives the copies that it did not publish. */
  async start(): Promise<readonly DroppedCopy[]> {
    let folder: string;
    let files: readonly string[];

    try {
      folder = await this.options.folder();
      await makeFolder(folder);
      files = (await readdir(folder)).sort();
    } catch {
      // No entry, and the extension starts: an Add tries again, and says why it cannot.
      return [];
    }

    this.#folder = folder;

    const read = new Map<string, unknown>();
    const kept = new Set<string>();
    const records: EntryRecord[] = [];

    for (const file of files.filter((name) => name.endsWith(RECORD))) {
      const id = file.slice(0, -RECORD.length);
      const value = await readRecord(join(folder, file));
      const record = entryRecordOf(value);
      const valid = record?.id === id && files.includes(`${id}${COPY}`);

      read.set(id, value);
      if (valid) records.push(record);
      if (valid || value === UNREAD || isOfLaterRelease(value)) kept.add(file).add(`${id}${COPY}`);
    }

    const dropped: DroppedCopy[] = [];

    for (const file of files) {
      const path = join(folder, file);
      const isCopy = file.endsWith(COPY);
      const id = file.slice(0, -COPY.length);
      const unread = isCopy && read.get(id) === UNREAD;

      if (kept.has(file) && !unread) continue;

      // Before the copy goes, which can be all that says it.
      const name = isCopy ? await nameOfCopy(read.get(id), path) : "";
      const wasEntry = read.has(id) && !isRemoved(read.get(id));
      const left = unread || !(await deleted(path)) ? { left: path } : {};

      if (isCopy) dropped.push({ name, was: unread ? "unread" : wasEntry ? "entry" : "file", ...left });
      // A copy that a stop left half made holds the credential too.
      else if (left.left !== undefined && file.endsWith(besideOf(COPY))) dropped.push({ name, was: "file", ...left });
    }

    this.#records = records;
    runInAction(() => {
      this.source.replace(records.map((record) => entityOf(record, join(folder, `${record.id}${COPY}`))));
    });
    return dropped;
  }

  /** The entry with the uid of the Cluster, else the one of its names (P6). */
  find(place: EntryPlace): EntryRecord | undefined {
    // As the frame finds it, and never by the id alone: an entry that its uid found under another management cluster kept
    // the id of its names of before, which a Cluster there can have now.
    return (
      this.#records.find(({ uid }) => uid === place.uid) ??
      this.#records.find(
        ({ management, namespace, cluster }) =>
          management === place.management && namespace === place.namespace && cluster === place.name,
      )
    );
  }

  /** Writes the copy and the record, then adds or replaces the entry; an entry that was there is disconnected (P11). */
  async add(
    place: EntryPlace,
    kubeconfig: UsableKubeconfig,
  ): Promise<Extract<KubeconfigOutcome, { readonly state: "added" | "not-written" }>> {
    const before = this.find(place);
    const id = before?.id ?? this.#freeIdOf(place);
    const managementName =
      this.options.clusters().find((cluster) => cluster.id === place.management)?.name ?? place.management;
    const record: EntryRecord = {
      form: RECORD_FORM,
      id,
      name: before?.name ?? this.#nameOf(id, place, managementName),
      management: place.management,
      managementName,
      namespace: place.namespace,
      cluster: place.name,
      uid: place.uid,
      server: kubeconfig.server,
      credential: kubeconfig.credential,
    };
    let folder: string;

    try {
      folder = await this.options.folder();
    } catch (error) {
      // The host makes the folder at each question, so the disk can refuse here too.
      return { state: "not-written", code: fileCodeOf(error), path: pathOfError(error), partial: false };
    }

    const copy = join(folder, `${id}${COPY}`);
    const failure = await writeBoth(folder, copy, kubeconfig.text, join(folder, `${id}${RECORD}`), record);

    if (failure !== undefined) return failure;
    this.#folder = folder;
    this.#records = [...this.#records.filter((other) => other.id !== id), record];

    const entity = this.source.find((other) => other.getId() === id);

    if (entity === undefined) {
      runInAction(() => this.source.push(entityOf(record, copy)));
      return { state: "added", entry: record.name, updated: false };
    }
    try {
      // The proxy of the host reads the file as it starts (H1): the next opening finds the one of now.
      await entity.disconnect();
    } catch {
      // Both files are in place, so the Update is done.
    }
    runInAction(() => {
      entity.metadata.labels = labelsOf(record);
      entity.metadata.description = descriptionOf(record);
    });
    return { state: "added", entry: record.name, updated: true };
  }

  /** Takes the entry away, then deletes its record and its copy (P12). One that is not there is removed already. */
  async remove(place: EntryPlace): Promise<Extract<KubeconfigOutcome, { readonly state: "removed" }>> {
    const record = this.find(place);

    if (record === undefined) return { state: "removed" };
    this.#records = this.#records.filter((other) => other !== record);
    runInAction(() => this.source.replace(this.source.filter((entity) => entity.getId() !== record.id)));

    // Not asked for again: a folder that could not be made would leave the credential there with no word.
    const copy = join(this.#folder, `${record.id}${COPY}`);
    const recordFile = join(this.#folder, `${record.id}${RECORD}`);
    // What refuses to delete the record can refuse the copy too, and the next start would publish the two again.
    const forgotten = (await deleted(recordFile)) || (await marked(recordFile, record));

    if (await deleted(copy)) return { state: "removed" };
    return { state: "removed", left: copy, ...(forgotten ? {} : { back: true }) };
  }

  #freeIdOf(place: EntryPlace): string {
    const id = entryIdOf(place);

    return this.#records.some((record) => record.id === id) ? entryIdOf(place, place.uid) : id;
  }

  // By the clusters of the catalog, and by the entries that the host may not have there yet.
  #nameOf(id: string, place: EntryPlace, managementName: string): string {
    const others = this.options.clusters().filter((cluster) => cluster.id !== id);

    return entryNameOf(place, managementName, [...others, ...this.#records]);
  }
}

// Writes both beside, then renames them, the copy first, and undoes what it did when a step fails (P6).
async function writeBoth(
  folder: string,
  copy: string,
  text: string,
  recordFile: string,
  record: EntryRecord,
): Promise<NotWritten | undefined> {
  let before: Uint8Array | undefined;
  let begun = false;
  let renamed = false;

  try {
    await makeFolder(folder);
    before = await readIfThere(copy);
    begun = true;
    await writeBeside(copy, text);
    await writeBeside(recordFile, `${JSON.stringify(record, null, 2)}\n`);
    await rename(besideOf(copy), copy);
    renamed = true;
    await rename(besideOf(recordFile), recordFile);
    return undefined;
  } catch (error) {
    const undone = !renamed || (before === undefined ? await deleted(copy) : await putBack(copy, before));
    const clean = !begun || (await deleted(besideOf(copy)));

    if (begun) await deleted(besideOf(recordFile));
    return {
      state: "not-written",
      code: fileCodeOf(error),
      path: undone && !clean ? besideOf(copy) : copy,
      partial: !(undone && clean),
    };
  }
}

async function putBack(copy: string, content: Uint8Array): Promise<boolean> {
  try {
    await writeBeside(copy, content);
    await rename(besideOf(copy), copy);
    return true;
  } catch {
    return false;
  }
}
