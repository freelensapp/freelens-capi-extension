/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { chmodSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { autorun } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { entryIdOf, entryRecordOf, fileCodeOf, KubeconfigEntries } from "./entries";

import type { EntryPlace } from "./entries";
import type { UsableKubeconfig } from "./usable-kubeconfig";

// The file system of the machine, but for the step that a case makes fail, by its function and its file (of a rename, the
// new name).
const disk = vi.hoisted(() => ({ fails: (_step: string, _file: string): string | undefined => undefined }));

vi.mock("node:fs/promises", async (original) => {
  const real = await original<typeof import("node:fs/promises")>();
  const failing = <Step extends "chmod" | "mkdir" | "readdir" | "readFile" | "rename" | "rm" | "writeFile">(
    step: Step,
  ) =>
    ((...args: unknown[]) => {
      const code = disk.fails(step, String(args[step === "rename" ? 1 : 0]));

      if (code !== undefined) return Promise.reject(Object.assign(new Error(`${code}: words of the system`), { code }));
      return (real[step] as (...args: unknown[]) => unknown)(...args);
    }) as (typeof real)[Step];

  return {
    ...real,
    chmod: failing("chmod"),
    mkdir: failing("mkdir"),
    readdir: failing("readdir"),
    readFile: failing("readFile"),
    rename: failing("rename"),
    rm: failing("rm"),
    writeFile: failing("writeFile"),
  };
});

const place: EntryPlace = { management: "management-1", namespace: "default", name: "md", uid: "uid-1" };
const ID = "4d1d245827adfbb0335695600153aabe";
const first: UsableKubeconfig = {
  text: "current-context: md\nfirst: 1\n",
  server: "192.0.2.7:6443",
  credential: "2036-12-25T16:32:27Z",
};
const second: UsableKubeconfig = {
  text: "current-context: md\nsecond: 2\n",
  server: "192.0.2.8:6443",
  credential: "token",
};

// THE RECORD OF FORM 1, AS THE FIRST RELEASE THAT HAD ONE WROTE IT. NEVER EDIT THIS TEXT: users have it on their disk. A new
// form adds its own text beside it, and `entryRecordOf` goes on reading both.
const RECORD_OF_FORM_1 = `{
  "form": 1,
  "id": "4d1d245827adfbb0335695600153aabe",
  "name": "md",
  "management": "management-1",
  "managementName": "kind-capi",
  "namespace": "default",
  "cluster": "md",
  "uid": "uid-1",
  "server": "192.0.2.7:6443",
  "credential": "2036-12-25T16:32:27Z"
}
`;

let root: string;
let folder: string;
let clusters: { id: string; name: string }[];

beforeEach(() => {
  root = mkdtempSync(join(tmpdir(), "capi-entries-"));
  folder = join(root, "kubeconfigs");
  clusters = [{ id: "management-1", name: "kind-capi" }];
});

afterEach(() => {
  disk.fails = () => undefined;
  rmSync(root, { recursive: true, force: true });
});

const entriesOf = () => new KubeconfigEntries({ folder: async () => folder, clusters: () => clusters });
const files = () => readdirSync(folder).sort();
const modeOf = (path: string) => statSync(path).mode & 0o777;
const textOf = (file: string) => readFileSync(join(folder, file), "utf8");

function onDisk(content: Readonly<Record<string, string>>) {
  mkdirSync(folder, { recursive: true });
  for (const [file, text] of Object.entries(content)) writeFileSync(join(folder, file), text);
}

async function started() {
  const entries = entriesOf();

  await entries.start();
  return entries;
}

describe("entryIdOf (SPEC-0022, P6)", () => {
  it("is the first 32 characters of the SHA-256 of the three names, whatever the uid", () => {
    expect(entryIdOf(place)).toBe(ID);
    expect(entryIdOf({ ...place, namespace: "other" })).not.toBe(ID);
    expect(entryIdOf(place, "uid-1")).toMatch(/^[0-9a-f]{32}$/);
    expect(entryIdOf(place, "uid-1")).not.toBe(ID);
  });
});

describe("entryRecordOf (SPEC-0022, P8)", () => {
  const record = JSON.parse(RECORD_OF_FORM_1);

  it("reads a record of form 1", () => {
    expect(entryRecordOf(record)).toEqual(record);
    expect(entryRecordOf({ ...record, credential: "token" })).toEqual({ ...record, credential: "token" });
  });

  it.each([
    ["nothing", undefined],
    ["a list", [record]],
    ["no form", { ...record, form: undefined }],
    ["a form that is a text", { ...record, form: "1" }],
    ["a later form", { ...record, form: 2 }],
    ["an id that is a path", { ...record, id: "../../x" }],
    ["no name", { ...record, name: "" }],
    ["no management cluster", { ...record, management: "" }],
    ["no name of the management cluster", { ...record, managementName: 1 }],
    ["a namespace that is none", { ...record, namespace: "A b" }],
    ["a cluster that is none", { ...record, cluster: "A b" }],
    ["no uid", { ...record, uid: undefined }],
    ["a server with a user", { ...record, server: "root:x@192.0.2.7:6443" }],
    ["a server with no port", { ...record, server: "192.0.2.7" }],
    ["a credential that is neither", { ...record, credential: "tomorrow" }],
  ])("refuses %s", (_name, value) => {
    expect(entryRecordOf(value)).toBeUndefined();
  });
});

describe("fileCodeOf", () => {
  it("gives the code of the system and nothing of the words", () => {
    expect(fileCodeOf(Object.assign(new Error("ENOSPC: a path"), { code: "ENOSPC" }))).toBe("ENOSPC");
    expect(fileCodeOf(Object.assign(new Error("x"), { code: "a token" }))).toBe("UNKNOWN");
    expect(fileCodeOf(undefined)).toBe("UNKNOWN");
  });
});

describe("KubeconfigEntries.start (SPEC-0022, P8)", () => {
  it("makes the folder for its user alone, with no entry", async () => {
    const entries = entriesOf();

    expect(await entries.start()).toEqual([]);
    expect(modeOf(folder)).toBe(0o700);
    expect([...entries.source]).toEqual([]);
  });

  it("takes the folder that is there from the others", async () => {
    mkdirSync(folder);
    chmodSync(folder, 0o755);
    await started();

    expect(modeOf(folder)).toBe(0o700);
  });

  it("publishes an entry for a copy with a record, and leaves both as they are", async () => {
    onDisk({ [`${ID}.yaml`]: first.text, [`${ID}.json`]: RECORD_OF_FORM_1 });

    const entries = entriesOf();

    expect(await entries.start()).toEqual([]);
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);
    expect(textOf(`${ID}.json`)).toBe(RECORD_OF_FORM_1);
    expect(entries.source).toHaveLength(1);
    expect(entries.source[0]).toMatchObject({
      metadata: {
        uid: ID,
        name: "md",
        source: "cluster-api",
        description: "Workload cluster default/md of kind-capi",
        labels: {
          "cluster-api/management": "management-1",
          "cluster-api/namespace": "default",
          "cluster-api/cluster": "md",
          "cluster-api/uid": "uid-1",
          "cluster-api/server": "192.0.2.7:6443",
          "cluster-api/credential": "2036-12-25T16:32:27Z",
        },
      },
      status: { phase: "disconnected" },
      spec: { kubeconfigPath: join(folder, `${ID}.yaml`), kubeconfigContext: "md" },
    });
  });

  it("deletes what has no valid record, and names the copies among it, with a record or with none", async () => {
    const other = (digit: string) => digit.repeat(32);

    onDisk({
      [`${ID}.yaml`]: first.text,
      [`${ID}.json`]: RECORD_OF_FORM_1,
      // A copy alone, and one whose context is no name of a Cluster.
      [`${other("a")}.yaml`]: "current-context: alone\n",
      [`${other("b")}.yaml`]: "current-context: root:token@x\n",
      // A record alone.
      [`${other("c")}.json`]: RECORD_OF_FORM_1.replace(ID, other("c")),
      // A record that is cut, one that is not valid, and one of another id.
      [`${other("d")}.yaml`]: "current-context: cut\n",
      [`${other("d")}.json`]: RECORD_OF_FORM_1.slice(0, 40),
      [`${other("e")}.yaml`]: "current-context: x\n",
      [`${other("e")}.json`]: JSON.stringify({ form: 1, name: "broken (default, kind-capi)" }),
      [`${other("f")}.yaml`]: "current-context: x\n",
      [`${other("f")}.json`]: RECORD_OF_FORM_1.replace('"md"', '"moved"'),
      // What a stop left, and a stranger.
      [`${ID}.yaml.new`]: second.text,
      [`${ID}.json.new`]: "{",
      "notes.txt": "x",
    });

    const entries = entriesOf();

    expect(await entries.start()).toEqual([
      { name: "alone", was: "file" },
      { name: "", was: "file" },
      { name: "cut", was: "entry" },
      { name: "broken (default, kind-capi)", was: "entry" },
      { name: "moved", was: "entry" },
    ]);
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);
    expect(entries.source.map((entity) => entity.getId())).toEqual([ID]);
  });

  it("neither shows nor deletes an entry of a later release", async () => {
    const later = JSON.stringify({ form: 2, whatever: true });

    onDisk({ [`${ID}.yaml`]: first.text, [`${ID}.json`]: later });

    const entries = entriesOf();

    expect(await entries.start()).toEqual([]);
    expect([...entries.source]).toEqual([]);
    expect(textOf(`${ID}.yaml`)).toBe(first.text);
    expect(textOf(`${ID}.json`)).toBe(later);
  });

  it("goes on with the others when a file cannot be read or deleted", async () => {
    // A folder is no file of ours: it can be neither.
    const stays = `${"a".repeat(32)}.yaml`;

    onDisk({ [`${ID}.yaml`]: first.text, [`${ID}.json`]: RECORD_OF_FORM_1, "z.txt": "x" });
    mkdirSync(join(folder, stays));

    const entries = entriesOf();

    expect(await entries.start()).toEqual([{ name: "", was: "file", left: join(folder, stays) }]);
    expect(entries.source).toHaveLength(1);
    expect(files()).not.toContain("z.txt");
  });

  it("says the path of what holds a credential and cannot be deleted", async () => {
    onDisk({ [`${ID}.yaml`]: first.text, [`${ID}.json`]: "{", [`${ID}.yaml.new`]: "half", "z.txt": "x" });
    disk.fails = (step) => (step === "rm" ? "EBUSY" : undefined);

    expect(await entriesOf().start()).toEqual([
      { name: "md", was: "entry", left: join(folder, `${ID}.yaml`) },
      { name: "", was: "file", left: join(folder, `${ID}.yaml.new`) },
    ]);
  });

  it("deletes nothing of an entry whose record the disk does not give, and the next start publishes it", async () => {
    onDisk({ [`${ID}.yaml`]: first.text, [`${ID}.json`]: RECORD_OF_FORM_1 });
    disk.fails = (step, file) => (step === "readFile" && file.endsWith(".json") ? "EIO" : undefined);

    const entries = entriesOf();

    expect(await entries.start()).toEqual([{ name: "md", was: "unread", left: join(folder, `${ID}.yaml`) }]);
    expect([...entries.source]).toEqual([]);
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);

    disk.fails = () => undefined;
    expect(await entries.start()).toEqual([]);
    expect(entries.source).toHaveLength(1);
  });

  it("starts with no entry when the folder cannot be made, and says why at the next Add", async () => {
    writeFileSync(folder, "a file in its place");

    const entries = entriesOf();

    expect(await entries.start()).toEqual([]);
    expect(await entries.add(place, first)).toEqual({
      state: "not-written",
      code: "EEXIST",
      path: join(folder, `${ID}.yaml`),
      partial: false,
    });
  });

  it("says why at an Add when the host cannot make its own folder, with the path when the system says it", async () => {
    const refused = (path?: string) =>
      new KubeconfigEntries({
        folder: () => Promise.reject(Object.assign(new Error("words"), { code: "EACCES", path })),
        clusters: () => clusters,
      }).add(place, first);

    expect(await refused("/data")).toEqual({ state: "not-written", code: "EACCES", path: "/data", partial: false });
    expect(await refused()).toMatchObject({ code: "EACCES", path: "" });
  });
});

describe("KubeconfigEntries.add, the first time (SPEC-0022, P6, P9)", () => {
  it("writes the copy and its record for the user alone, and publishes the entry", async () => {
    const entries = await started();
    const seen: number[] = [];
    const stop = autorun(() => seen.push(entries.source.length));

    expect(await entries.add(place, first)).toEqual({ state: "added", entry: "md", updated: false });
    stop();
    expect(seen).toEqual([0, 1]);
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);
    expect(textOf(`${ID}.yaml`)).toBe(first.text);
    expect(textOf(`${ID}.json`)).toBe(RECORD_OF_FORM_1);
    expect([modeOf(join(folder, `${ID}.yaml`)), modeOf(join(folder, `${ID}.json`))]).toEqual([0o600, 0o600]);
    expect(entries.source[0]?.spec).toEqual({
      kubeconfigPath: join(folder, `${ID}.yaml`),
      kubeconfigContext: "md",
    });
    expect(entries.source[0]?.status.phase).toBe("disconnected");
  });

  it("gives the long name when another cluster of the catalog has that name, and the next start keeps it", async () => {
    clusters.push({ id: "of-a-file", name: "md" });

    const entries = await started();

    expect(await entries.add(place, first)).toEqual({
      state: "added",
      entry: "md (default, kind-capi)",
      updated: false,
    });
    expect((await started()).source.map((entity) => entity.getName())).toEqual(["md (default, kind-capi)"]);
  });

  it("tells two Clusters of one name apart", async () => {
    const entries = await started();

    await entries.add(place, first);
    await entries.add({ ...place, namespace: "apps", uid: "uid-2" }, second);

    expect(entries.source.map((entity) => entity.getName())).toEqual(["md", "md (apps, kind-capi)"]);
    expect(files()).toHaveLength(4);
  });

  it("writes over a .new that a stop left, with its own mode", async () => {
    const entries = await started();

    writeFileSync(join(folder, `${ID}.yaml.new`), "x", { mode: 0o644 });
    await entries.add(place, first);

    expect(textOf(`${ID}.yaml`)).toBe(first.text);
    expect(modeOf(join(folder, `${ID}.yaml`))).toBe(0o600);
  });
});

describe("KubeconfigEntries.add, again (SPEC-0022, P6, P11)", () => {
  it("keeps the entry and its name, and disconnects it once both files are in place", async () => {
    const entries = await started();

    await entries.add(place, first);
    clusters.push({ id: ID, name: "md" }, { id: "of-a-file", name: "md" });

    const [entity] = entries.source;
    const atDisconnect: string[] = [];

    vi.mocked(entity.disconnect).mockImplementation(async () => {
      atDisconnect.push(textOf(`${ID}.yaml`), JSON.parse(textOf(`${ID}.json`)).server);
    });

    expect(await entries.add(place, second)).toEqual({ state: "added", entry: "md", updated: true });
    expect(atDisconnect).toEqual([second.text, "192.0.2.8:6443"]);
    expect(entries.source).toHaveLength(1);
    expect(entries.source[0]).toBe(entity);
    expect(entity.metadata.labels).toMatchObject({
      "cluster-api/server": "192.0.2.8:6443",
      "cluster-api/credential": "token",
    });
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);
  });

  it("is done also when the host does not disconnect it", async () => {
    const entries = await started();

    await entries.add(place, first);
    vi.mocked(entries.source[0].disconnect).mockRejectedValue(new Error("no"));

    expect(await entries.add(place, second)).toMatchObject({ state: "added", updated: true });
    expect(entries.source[0].metadata.labels["cluster-api/credential"]).toBe("token");
  });

  it("finds the entry by the uid when the management cluster has another id, and keeps its id", async () => {
    const entries = await started();
    const moved = { ...place, management: "management-2" };

    await entries.add(place, first);
    clusters.push({ id: "management-2", name: "kind-again" });

    expect(await entries.add(moved, second)).toMatchObject({ entry: "md", updated: true });
    expect(entries.source.map((entity) => entity.getId())).toEqual([ID]);
    expect(entries.source[0].metadata).toMatchObject({
      description: "Workload cluster default/md of kind-again",
      labels: { "cluster-api/management": "management-2" },
    });
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);

    // The Cluster was made again there: its names find the entry, whose id is not that of its names.
    expect(await entries.add({ ...moved, uid: "uid-2" }, first)).toMatchObject({ updated: true });
    expect(entries.source.map((entity) => entity.getId())).toEqual([ID]);
  });

  it("never writes over the entry of another Cluster that kept the id of these names", async () => {
    const entries = await started();

    await entries.add(place, first);
    // The management cluster got another id, then the old one came back with a Cluster of the same names.
    await entries.add({ ...place, management: "management-2" }, first);

    const again = { ...place, uid: "uid-9" };
    const id = entryIdOf(again, "uid-9");

    expect(entries.find(again)).toBeUndefined();
    expect(await entries.add(again, second)).toEqual({
      state: "added",
      entry: "md (default, kind-capi)",
      updated: false,
    });
    expect(entries.source.map((entity) => entity.getId())).toEqual([ID, id]);
    expect([textOf(`${ID}.yaml`), textOf(`${id}.yaml`)]).toEqual([first.text, second.text]);
    expect(await entriesOf().start()).toEqual([]);
  });

  it("finds the entry of a Cluster that was made again with the same names", async () => {
    const entries = await started();

    await entries.add(place, first);

    expect(await entries.add({ ...place, uid: "uid-2" }, second)).toMatchObject({ updated: true });
    expect(entries.source.map((entity) => entity.metadata.labels["cluster-api/uid"])).toEqual(["uid-2"]);
    expect(entries.find({ ...place, uid: "uid-3" })?.uid).toBe("uid-2");
    expect(entries.find({ ...place, name: "other", uid: "uid-3" })).toBeUndefined();
  });

  it("writes over the files of a later release, which has no entry here", async () => {
    onDisk({ [`${ID}.yaml`]: "later", [`${ID}.json`]: '{ "form": 2 }' });

    const entries = await started();

    expect(await entries.add(place, first)).toMatchObject({ updated: false });
    expect(textOf(`${ID}.json`)).toBe(RECORD_OF_FORM_1);
  });
});

describe("KubeconfigEntries.add, when a step fails (SPEC-0022, P6)", () => {
  const steps = [
    ["the folder", "mkdir", ""],
    ["the mode of the folder", "chmod", ""],
    ["the copy of before", "readFile", ".yaml"],
    ["the copy, written beside", "writeFile", ".yaml.new"],
    ["the record, written beside", "writeFile", ".json.new"],
    ["the copy, renamed", "rename", ".yaml"],
    ["the record, renamed", "rename", ".json"],
  ] as const;
  // Once, so that undoing it can use the same step.
  const failOnce = (step: string, end: string) => {
    let failed = false;

    disk.fails = (name, file) => {
      if (failed || name !== step || !file.endsWith(end)) return undefined;
      failed = true;
      return "ENOSPC";
    };
  };
  const failure = { state: "not-written", code: "ENOSPC", path: "", partial: false };

  it.each(steps)("keeps nothing of a first Add: %s", async (_name, step, end) => {
    const entries = await started();

    failOnce(step, end);

    expect(await entries.add(place, first)).toEqual({ ...failure, path: join(folder, `${ID}.yaml`) });
    expect(files()).toEqual([]);
    expect([...entries.source]).toEqual([]);
    expect(entries.find(place)).toBeUndefined();
    expect(await entries.add(place, first)).toMatchObject({ state: "added", updated: false });
  });

  it.each(steps)("puts back what an Update found: %s", async (_name, step, end) => {
    const entries = await started();

    await entries.add(place, first);
    failOnce(step, end);

    expect(await entries.add(place, second)).toEqual({ ...failure, path: join(folder, `${ID}.yaml`) });
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);
    expect(textOf(`${ID}.yaml`)).toBe(first.text);
    expect(textOf(`${ID}.json`)).toBe(RECORD_OF_FORM_1);
    expect(modeOf(join(folder, `${ID}.yaml`))).toBe(0o600);
    expect(entries.source[0].disconnect).not.toHaveBeenCalled();
    expect(entries.source[0].metadata.labels["cluster-api/server"]).toBe("192.0.2.7:6443");
  });

  it("says which file may hold a part when it cannot be undone", async () => {
    const entries = await started();
    const copy = join(folder, `${ID}.yaml`);

    // A first copy that cannot be deleted.
    disk.fails = (step, file) =>
      (step === "rename" && file.endsWith(".json")) || (step === "rm" && file.endsWith(".yaml")) ? "EIO" : undefined;
    expect(await entries.add(place, first)).toEqual({ state: "not-written", code: "EIO", path: copy, partial: true });

    // What was written beside, and stays: it was not there before.
    let written = false;

    disk.fails = (step, file) => {
      if (step === "rename") return "EIO";
      if (step === "writeFile") written = true;
      return step === "rm" && written && file.endsWith(".yaml.new") ? "EIO" : undefined;
    };
    expect(await entries.add(place, first)).toEqual({
      state: "not-written",
      code: "EIO",
      path: `${copy}.new`,
      partial: true,
    });
  });

  it("says so for an Update whose copy of before cannot be put back", async () => {
    const entries = await started();

    await entries.add(place, first);

    let renamed = 0;

    disk.fails = (step) => (step === "rename" && ++renamed > 1 ? "EIO" : undefined);
    expect(await entries.add(place, second)).toEqual({
      state: "not-written",
      code: "EIO",
      path: join(folder, `${ID}.yaml`),
      partial: true,
    });
  });
});

describe("KubeconfigEntries.remove (SPEC-0022, P12)", () => {
  it("takes the entry away, then deletes the record, then the copy", async () => {
    const entries = await started();
    const order: string[] = [];

    await entries.add(place, first);
    disk.fails = (step, file) => {
      if (step === "rm") order.push(`${file.slice(-5)}, ${entries.source.length} entries`);
      return undefined;
    };

    expect(await entries.remove(place)).toEqual({ state: "removed" });
    expect(order).toEqual([".json, 0 entries", ".yaml, 0 entries"]);
    expect(files()).toEqual([]);
    expect(entries.find(place)).toBeUndefined();
  });

  it("leaves the other entries", async () => {
    const entries = await started();
    const other = { ...place, name: "other", uid: "uid-2" };

    await entries.add(place, first);
    await entries.add(other, second);
    await entries.remove(place);

    expect(entries.source.map((entity) => entity.getName())).toEqual(["other"]);
    expect(files()).toEqual([`${entryIdOf(other)}.json`, `${entryIdOf(other)}.yaml`]);
  });

  it("says the path of a copy that cannot be deleted, which the next start deletes", async () => {
    const entries = await started();

    await entries.add(place, first);
    disk.fails = (step, file) => (step === "rm" && file.endsWith(".yaml") ? "EBUSY" : undefined);

    expect(await entries.remove(place)).toEqual({ state: "removed", left: join(folder, `${ID}.yaml`) });
    expect([...entries.source]).toEqual([]);
    expect(files()).toEqual([`${ID}.yaml`]);

    disk.fails = () => undefined;
    // It was no entry any more, so nothing says that one was lost.
    expect(await entriesOf().start()).toEqual([{ name: "md", was: "file" }]);
    expect(files()).toEqual([]);
  });

  it("does not bring back at the next start an entry whose two files cannot be deleted", async () => {
    const entries = await started();

    await entries.add(place, first);
    disk.fails = (step) => (step === "rm" ? "EACCES" : undefined);

    expect(await entries.remove(place)).toEqual({ state: "removed", left: join(folder, `${ID}.yaml`) });
    expect(files()).toEqual([`${ID}.json`, `${ID}.yaml`]);

    // Nothing can be deleted yet, then all can.
    const next = entriesOf();

    expect(await next.start()).toEqual([{ name: "md", was: "file", left: join(folder, `${ID}.yaml`) }]);
    expect([...next.source]).toEqual([]);
    disk.fails = () => undefined;
    expect(await next.start()).toEqual([{ name: "md", was: "file" }]);
    expect([...next.source]).toEqual([]);
    expect(files()).toEqual([]);
  });

  it("deletes the copy also when the record stays, and the next start says nothing of it", async () => {
    const entries = await started();

    await entries.add(place, first);
    disk.fails = (step, file) => (step === "rm" && file.endsWith(".json") ? "EBUSY" : undefined);

    expect(await entries.remove(place)).toEqual({ state: "removed" });
    expect(files()).toEqual([`${ID}.json`]);
    disk.fails = () => undefined;
    expect(await entriesOf().start()).toEqual([]);
    expect(files()).toEqual([]);
  });

  it("says that the entry comes back when its record can be neither deleted nor written over", async () => {
    const entries = await started();

    await entries.add(place, first);
    disk.fails = (step) => (step === "rm" || step === "writeFile" ? "EROFS" : undefined);

    expect(await entries.remove(place)).toEqual({ state: "removed", left: join(folder, `${ID}.yaml`), back: true });
    expect([...entries.source]).toEqual([]);
    expect(textOf(`${ID}.json`)).toBe(RECORD_OF_FORM_1);
  });

  it("deletes the files, or says their path, also when the host cannot make its folder any more", async () => {
    let asked = 0;
    const entries = new KubeconfigEntries({
      folder: () => (asked++ < 2 ? Promise.resolve(folder) : Promise.reject(new Error("words"))),
      clusters: () => clusters,
    });

    await entries.start();
    await entries.add(place, first);
    expect(await entries.remove(place)).toEqual({ state: "removed" });
    expect(files()).toEqual([]);
  });

  it("deletes the files of an entry of the first Add after a start that found no folder", async () => {
    let asked = 0;
    const entries = new KubeconfigEntries({
      folder: () => (asked++ === 0 ? Promise.reject(new Error("words")) : Promise.resolve(folder)),
      clusters: () => clusters,
    });

    await entries.start();
    await entries.add(place, first);
    expect(await entries.remove(place)).toEqual({ state: "removed" });
    expect(files()).toEqual([]);
  });

  it("is done for files that somebody deleted, and for an entry that is not there", async () => {
    const entries = await started();

    expect(await entries.remove(place)).toEqual({ state: "removed" });
    await entries.add(place, first);
    rmSync(join(folder, `${ID}.yaml`));
    rmSync(join(folder, `${ID}.json`));
    expect(await entries.remove(place)).toEqual({ state: "removed" });
    expect([...entries.source]).toEqual([]);
  });
});
