/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the kubeconfig read of the log of the main process, and how they reach it through its inspector
// (SPEC-0022, "Tests"), against a Node that has an inspector, whose `require` gives a dialog as that of Electron does.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { appendFileSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import {
  hasDebugLines,
  inspectorsIn,
  MainLog,
  openMainProcess,
  secretRequestsIn,
  valueOfAnswer,
  withSaveDialog,
} from "../integration/__tests__/main-process";
import type { ChildProcess } from "node:child_process";

import type { MainProcess } from "../integration/__tests__/main-process";

const folder = mkdtempSync(join(tmpdir(), "freelens-capi-main-process-"));

afterAll(() => rmSync(folder, { recursive: true, force: true }));
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

const request = (method: string, path: string) =>
  `freelens:dev: \u001b[34mdebug\u001b[39m: \u001b[2m▪\u001b[0m [JSON-API] request ${method} https://127.0.0.1:55555/api-kube${path} { status: 200 }\n`;
const SECRET = "/api/v1/namespaces/default/secrets/md-kubeconfig";

describe("the log of the main process", () => {
  it("names the inspectors, the newest first and each once", () => {
    const log = [
      "Debugger listening on ws://127.0.0.1:5858/first",
      "\u001b[32mfreelens:dev: Debugger listening on ws://127.0.0.1:5858/second\u001b[39m",
      "Debugger listening on ws://127.0.0.1:5858/second",
    ].join("\n");

    expect(inspectorsIn(log)).toEqual(["ws://127.0.0.1:5858/second", "ws://127.0.0.1:5858/first"]);
    expect(inspectorsIn("nothing")).toEqual([]);
  });

  it("counts the requests for the one Secret, and none for another name, another namespace or the list", () => {
    const log = [
      request("GET", SECRET),
      request("GET", `${SECRET}?dryRun=All`),
      request("DELETE", SECRET),
      request("GET", `${SECRET}-other`),
      request("GET", "/api/v1/namespaces/other/secrets/md-kubeconfig"),
      request("GET", "/api/v1/namespaces/default/secrets"),
      `info: a line that names ${SECRET}\n`,
    ].join("");

    expect(secretRequestsIn(log, "default", "md-kubeconfig")).toEqual(["GET", "GET", "DELETE"]);
  });

  it("knows whether the level is debug by a line of it, and by no line that names it", () => {
    expect(hasDebugLines(request("GET", SECRET))).toBe(true);
    expect(hasDebugLines("debug: one\n")).toBe(true);
    expect(hasDebugLines("info: the level is debug: no\n")).toBe(false);
  });

  it("counts from a mark on", () => {
    const file = join(folder, "counted.log");
    const log = new MainLog(file);

    expect(log.mark()).toBe(0);
    writeFileSync(file, request("GET", SECRET));

    const mark = log.mark();

    expect(log.secretRequests(mark, "default", "md-kubeconfig")).toBe(0);
    appendFileSync(file, request("GET", SECRET));
    expect(log.secretRequests(mark, "default", "md-kubeconfig")).toBe(1);
    expect(log.secretRequests(0, "default", "md-kubeconfig")).toBe(2);
    expect(log.since(mark)).toBe(request("GET", SECRET));
  });

  it("never gives a zero that it did not count: with no line of debug, or with no log, it fails in CI and says so elsewhere", () => {
    const file = join(folder, "info.log");
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    writeFileSync(file, "info: started\n");
    vi.stubEnv("CI", "");
    expect(new MainLog(file).secretRequests(0, "default", "md-kubeconfig")).toBeUndefined();
    expect(warn).toHaveBeenCalledWith(expect.stringContaining("were not counted"));
    vi.stubEnv("CI", "true");
    expect(() => new MainLog(file).secretRequests(0, "default", "md-kubeconfig")).toThrow("LOG_LEVEL=debug");
    expect(() => new MainLog(join(folder, "none")).secretRequests(0, "default", "md-kubeconfig")).toThrow(
      "were not counted",
    );
  });
});

describe("an answer of the inspector", () => {
  it("is its value, or what was thrown, or why it was refused", () => {
    expect(valueOfAnswer({ id: 1, result: { result: { type: "object", value: ["a"] } } })).toEqual(["a"]);
    expect(valueOfAnswer({ id: 1, result: { result: { type: "undefined" } } })).toBeUndefined();
    expect(() =>
      valueOfAnswer({
        id: 1,
        result: { result: {}, exceptionDetails: { text: "Uncaught", exception: { description: "Error: no" } } },
      }),
    ).toThrow("The main process threw: Error: no");
    expect(() => valueOfAnswer({ id: 1, error: { message: "no such method" } })).toThrow("no such method");
  });
});

describe("the main process, by its inspector", () => {
  const file = join(folder, "main.log");
  let child: ChildProcess | undefined;
  let main: MainProcess | undefined;

  // A main process in little: its `require` gives `electron`, by the loader of the modules, as Electron does.
  const SOURCE = `
    const Module = require("node:module");
    const load = Module._load;
    const dialog = { showSaveDialog: async () => ({ canceled: false, filePath: "/of/the/system" }) };
    Module._load = (name, ...rest) => (name === "electron" ? { dialog } : load(name, ...rest));
    globalThis.save = (...options) => dialog.showSaveDialog(...options);
    setInterval(() => undefined, 1000);
  `;

  beforeAll(async () => {
    const started = spawn(process.execPath, ["--inspect=127.0.0.1:0", "--eval", SOURCE], {
      stdio: ["ignore", "ignore", "pipe"],
    });

    child = started;
    writeFileSync(file, "");
    started.stderr.on("data", (data: Buffer) => appendFileSync(file, data));
    await vi.waitFor(() => expect(new MainLog(file).inspectors()).toHaveLength(1), 10_000);
    vi.stubEnv("FREELENS_MAIN_LOG", file);
    // An inspector that is gone is passed over.
    main = await openMainProcess(["ws://127.0.0.1:1/gone", ...new MainLog(file).inspectors()]);
  });

  // It writes on its log as it ends, so the folder goes after that.
  afterAll(async () => {
    const ended = child && once(child, "close");

    main?.close();
    child?.kill();
    await ended;
  });

  const save = () => main?.evaluate('save({ title: "x", defaultPath: "md.kubeconfig" })');
  const REAL = { canceled: false, filePath: "/of/the/system" };

  it("gives the value of a promise, and what an expression throws", async () => {
    expect(await main?.evaluate("Promise.resolve({ a: [1] })")).toEqual({ a: [1] });
    await expect(main?.evaluate('Promise.reject(new Error("no"))')).rejects.toThrow("Error: no");
  });

  it("stands in for the dialog of the system, gives the names that it was given, and puts the real one back", async () => {
    vi.stubEnv("FREELENS_MAIN_LOG", file);
    expect(await save()).toEqual(REAL);
    expect(
      await withSaveDialog({ filePath: "/chosen" }, async () => {
        expect(await save()).toEqual({ canceled: false, filePath: "/chosen" });
      }),
    ).toEqual(["md.kubeconfig"]);
    expect(await save()).toEqual(REAL);
    expect(
      await withSaveDialog("closed", async () => {
        expect(await save()).toEqual({ canceled: true, filePath: "" });
      }),
    ).toEqual(["md.kubeconfig"]);
    expect(await withSaveDialog("closed", async () => undefined)).toEqual([]);
  });

  it("puts the real dialog back after a step that failed, whose failure it gives", async () => {
    vi.stubEnv("FREELENS_MAIN_LOG", file);
    await expect(
      withSaveDialog("closed", async () => {
        throw new Error("the step failed");
      }),
    ).rejects.toThrow("the step failed");
    expect(await save()).toEqual(REAL);
  });

  it("says that nothing was reached, with an address and without", async () => {
    await expect(openMainProcess([])).rejects.toThrow("names no log with the address of its inspector");
    await expect(openMainProcess(["ws://127.0.0.1:1/gone"])).rejects.toThrow("no inspector of its log answers");
  });
});
