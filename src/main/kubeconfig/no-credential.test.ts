/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// No part of a credential leaves main (SPEC-0022, P3, "Safety"): a kubeconfig with a key and a token that are two known
// texts goes through every act, whole and with each step failing in turn, and neither is anywhere but in the copy and in
// the file that the user chose.
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import * as electron from "electron";
import { toJS } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Common, host } from "../../../test/freelens-extensions";
import { KubeconfigEntries } from "./entries";
import { kubeconfigHandlerOf } from "./ipc";
import { chooseFile, writeChosenFile } from "./save-file";
import { readKubeconfigOf } from "./secret-read";

import type { StubAnswer } from "../../../test/freelens-extensions";

const KEY = "MARKER-OF-THE-KEY";
const TOKEN = "MARKER-OF-THE-TOKEN";

// The disk quotes what it was given in its words, as no system does and as none may be trusted not to.
const disk = vi.hoisted(() => ({ fails: (_step: string, _file: string): boolean => false }));

vi.mock("electron", () => ({ dialog: { showSaveDialog: vi.fn() } }));
vi.mock("node:fs/promises", async (original) => {
  const real = await original<Record<string, (...args: unknown[]) => Promise<unknown>>>();
  const steps = ["chmod", "mkdir", "open", "readdir", "readFile", "rename", "rm", "writeFile"];
  const failing =
    (step: string) =>
    async (...args: unknown[]) => {
      if (disk.fails(step, String(args[step === "rename" ? 1 : 0]))) {
        throw Object.assign(new Error(`EIO: ${args.map(String).join(" ")} MARKER-OF-THE-TOKEN`), { code: "EIO" });
      }
      return real[step](...args);
    };

  return { ...real, ...Object.fromEntries(steps.map((step) => [step, failing(step)])) };
});

// A certificate made for these cases, of a key that was thrown away: it ends on 2036-12-25 at 16:32:27.
const CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIBbzCCASGgAwIBAgIUdzdJlhmZvPr68ipuWSAyH8tlQ84wBQYDK2VwMC0xFzAV
BgNVBAoMDnN5c3RlbTptYXN0ZXJzMRIwEAYDVQQDDAlzeW50aGV0aWMwHhcNMjYx
MjI4MTYzMjI3WhcNMzYxMjI1MTYzMjI3WjAtMRcwFQYDVQQKDA5zeXN0ZW06bWFz
dGVyczESMBAGA1UEAwwJc3ludGhldGljMCowBQYDK2VwAyEACJz3FGDLRYyvz1se
ire/XFVLji77jodOQyxnfobTSQajUzBRMB0GA1UdDgQWBBSSJYOcz0tcI2ihmyil
bQbhsrA+uTAfBgNVHSMEGDAWgBSSJYOcz0tcI2ihmyilbQbhsrA+uTAPBgNVHRMB
Af8EBTADAQH/MAUGAytlcANBALVQnlEClSP/cAuL2gUCqNmObYFkXutndByNSA4s
c/LNwb+ZZGKeDl0LF2+6YWMsIgIhrheWBK8VBCIGZSEfNA4=
-----END CERTIFICATE-----
`;
const base64 = (text: string) => Buffer.from(text).toString("base64");
const user = {
  "client-certificate-data": base64(CERTIFICATE),
  "client-key-data": base64(KEY),
  token: TOKEN,
};
const kubeconfigWith = (change: object = {}) =>
  JSON.stringify({
    clusters: [{ name: "md", cluster: { server: "https://192.0.2.7:6443" } }],
    contexts: [{ name: "x", context: { cluster: "md", user: "u" } }],
    users: [{ name: "u", user: { ...user, ...change } }],
    "current-context": "x",
  });
const secretOf = (kubeconfig: string): StubAnswer => ({
  status: 200,
  body: { kind: "Secret", data: { value: base64(kubeconfig) } },
});

// Each text as it is, in base64, and in the base64 of a base64, at each of the three places where it can begin in it.
const FORBIDDEN = [KEY, TOKEN, base64(KEY)].flatMap((text) => [
  text,
  ...["", "x", "xx"].map((before) => base64(before + text).slice(before === "" ? 0 : 4, -4)),
]);
const foundIn = (value: unknown) => {
  const text = typeof value === "string" ? value : JSON.stringify(value);

  return FORBIDDEN.filter((forbidden) => text.includes(forbidden));
};

let root: string;
let folder: string;
let chosen: string;
let entries: KubeconfigEntries;
let started: ReturnType<KubeconfigEntries["start"]>;
let outcomes: unknown[];

beforeEach(async () => {
  host.reset();
  root = mkdtempSync(join(tmpdir(), "capi-credential-"));
  folder = join(root, "kubeconfigs");
  chosen = join(root, "md.kubeconfig");
  outcomes = [];
  for (const log of Object.values(Common.logger)) vi.mocked(log).mockClear();
  vi.mocked(electron.dialog.showSaveDialog).mockResolvedValue({ canceled: false, filePath: chosen });
  host.answer.mockResolvedValue(secretOf(kubeconfigWith()));
  entries = new KubeconfigEntries({ folder: async () => folder, clusters: () => [{ id: "m", name: "kind-capi" }] });
  started = Promise.resolve([]);
});

afterEach(async () => {
  disk.fails = () => false;
  // The start makes its folder on its own, and an act that a read or a refusal ends does not wait for it.
  await started;
  rmSync(root, { recursive: true, force: true });
});

function handlerOf() {
  started = entries.start();

  const handle = kubeconfigHandlerOf({
    entries,
    started,
    readSecret: readKubeconfigOf,
    chooseFile,
    writeFile: writeChosenFile,
    hasCluster: () => true,
    navigate: () => Promise.resolve(),
  });

  return async (act: string) => {
    const outcome = await handle(
      { senderFrame: { url: "https://m.renderer.freelens.app:1/" } },
      act === "dropped"
        ? { verb: "kubeconfig", act }
        : { verb: "kubeconfig", act, management: "m", namespace: "default", name: "md", uid: "u" },
    );

    outcomes.push(outcome);
    return outcome;
  };
}

// All that leaves main: the outcomes, the lines of the log, the entries, and the records on the disk.
function expectNothingOfIt() {
  const records = readdirSync(root, { recursive: true, encoding: "utf8" }).filter((file) => file.includes(".json"));

  expect(foundIn(outcomes)).toEqual([]);
  expect(foundIn(Object.values(Common.logger).map((log) => vi.mocked(log).mock.calls))).toEqual([]);
  expect(foundIn(entries.source.map(({ metadata, status, spec }) => toJS({ metadata, status, spec })))).toEqual([]);
  for (const file of records) expect(foundIn(readFileSync(join(root, file), "utf8"))).toEqual([]);
}

describe("a kubeconfig whose key and token are two known texts (SPEC-0022, Safety)", () => {
  it("would be found, in the clear and in base64", () => {
    expect(foundIn(`a ${KEY}`)).toEqual([KEY]);
    expect(foundIn({ token: TOKEN })).toEqual([TOKEN]);
    expect(foundIn(base64(kubeconfigWith()))).not.toEqual([]);
    expect(foundIn(kubeconfigWith({ token: undefined }))).toContain(base64(KEY));
    expect(foundIn(kubeconfigWith({ token: undefined, "client-key-data": undefined }))).toEqual([]);
  });

  it("is in the copy and in the chosen file alone", async () => {
    const act = handlerOf();

    for (const name of ["add", "add", "save", "open", "dropped"]) await act(name);

    expect(outcomes).toMatchObject([
      { state: "added", updated: false },
      { state: "added", updated: true },
      { state: "saved" },
      { state: "opened" },
      { state: "dropped" },
    ]);
    expectNothingOfIt();
    for (const file of [entries.source[0].spec.kubeconfigPath, chosen]) {
      expect(foundIn(readFileSync(file, "utf8"))).toEqual(expect.arrayContaining([base64(KEY), TOKEN]));
    }
    await act("remove");
    expect(readdirSync(folder)).toEqual([]);
    expectNothingOfIt();
  });

  it.each([
    ["mkdir", ""],
    ["chmod", ""],
    ["readdir", ""],
    ["readFile", ".yaml"],
    ["writeFile", ".yaml.new"],
    ["writeFile", ".json.new"],
    ["rename", ".yaml"],
    ["rename", ".json"],
    ["rm", ".yaml"],
    ["rm", ".new"],
    ["open", ".kubeconfig"],
  ])("is in nothing that says why the disk refused: %s %s", async (step, end) => {
    disk.fails = (name, file) => name === step && file.endsWith(end);

    const act = handlerOf();

    for (const name of ["add", "add", "save", "remove", "dropped"]) await act(name);
    expect(outcomes).toHaveLength(5);
    expectNothingOfIt();

    // And as the next start finds what stayed.
    disk.fails = () => false;
    outcomes.push(await entries.start());
    expectNothingOfIt();
  });

  it.each([
    ["a command", kubeconfigWith({ exec: { command: TOKEN } }), { state: "not-usable", reason: "command" }],
    ["a field that is not known", kubeconfigWith({ password: TOKEN }), { state: "not-usable", reason: "unknown" }],
    ["a certificate that is none", kubeconfigWith({ "client-certificate-data": KEY }), { reason: "no-credential" }],
    ["a text that is cut", kubeconfigWith().slice(0, -3), { state: "not-usable", reason: "unreadable" }],
    ["a tab in a YAML", `users:\n\t- token: ${TOKEN}`, { state: "not-usable", reason: "unreadable" }],
    ["a current context that is it", `current-context: ${TOKEN}`, { state: "not-usable", reason: "context" }],
  ])("is in no word of a refusal for %s", async (_name, kubeconfig, outcome) => {
    host.answer.mockResolvedValue(secretOf(kubeconfig));
    await handlerOf()("add");

    expect(outcomes).toMatchObject([outcome]);
    expectNothingOfIt();
  });

  it.each([
    ["an answer of another kind", { status: 200, body: { kind: "List", items: [secretOf(kubeconfigWith()).body] } }],
    ["a 500 that repeats it", { status: 500, body: { kind: "Status", code: 500, message: TOKEN } }],
  ])("is in no word of a read that failed: %s", async (_name, answer) => {
    host.answer.mockResolvedValue(answer);

    const act = handlerOf();

    await act("add");
    await act("save");
    expect(outcomes).toEqual([
      { state: "no-answer", of: "cluster" },
      { state: "no-answer", of: "cluster" },
    ]);
    expectNothingOfIt();
  });

  it("is in no word of a service that threw", async () => {
    vi.mocked(electron.dialog.showSaveDialog).mockRejectedValue(new Error(TOKEN));
    host.answer.mockRejectedValue(new Error(TOKEN));

    const act = handlerOf();

    await act("save");
    await act("add");
    expectNothingOfIt();
  });
});
