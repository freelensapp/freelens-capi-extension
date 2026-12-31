/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { mkdtempSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../test/freelens-extensions";
import CapiMain from "./index";
import { KubeconfigIpc } from "./kubeconfig/ipc";

vi.mock("electron", () => ({ dialog: {} }));

// The two calls that the host makes.
class Extension extends CapiMain {
  start() {
    return this.onActivate();
  }

  stop() {
    this.onDeactivate();
    // The host does so for every channel of an extension that stops
    // (freelens:packages/core/src/extensions/ipc/ipc-main.ts:36, at v2.2.0).
    KubeconfigIpc.resetInstance();
  }
}

const FRAME = { senderFrame: { url: "https://management-1.renderer.freelens.app:41234/overview" } };
const request = { verb: "kubeconfig", management: "management-1", namespace: "default", name: "md", uid: "uid-1" };
const kubeconfig = {
  clusters: [{ name: "c", cluster: { server: "https://192.0.2.7:6443" } }],
  contexts: [{ name: "x", context: { cluster: "c", user: "u" } }],
  users: [{ name: "u", user: { token: "a-token" } }],
  "current-context": "x",
};

let extension: Extension;

const ask = (act: string) => host.ipc.handlers.get("kubeconfig")?.(FRAME, { ...request, act });
const source = () => host.catalogSources.get("workload-clusters") as { getName(): string }[] | undefined;

beforeEach(() => {
  host.reset();
  host.extensionFolder = mkdtempSync(join(tmpdir(), "capi-main-"));
  host.answer.mockResolvedValue({
    status: 200,
    body: { kind: "Secret", data: { value: Buffer.from(JSON.stringify(kubeconfig)).toString("base64") } },
  });
  runInAction(() => host.clusters.push({ id: "management-1", name: "kind-capi", status: "connected", labels: {} }));
  extension = new Extension({} as ConstructorParameters<typeof CapiMain>[0]);
});

afterEach(async () => {
  KubeconfigIpc.resetInstance();
  // The start makes its folder on its own, and an act that is not taken does not wait for it.
  await vi.waitFor(() => statSync(join(host.extensionFolder, "kubeconfigs")));
  rmSync(host.extensionFolder, { recursive: true, force: true });
});

describe("the extension in the main process (SPEC-0022, P8)", () => {
  it("has its channels and its source as soon as it starts, before it read its folder", async () => {
    expect(extension.start()).toBeUndefined();
    expect([...host.ipc.handlers.keys()]).toEqual(["kubeconfig", "visit", "take"]);
    expect(source()).toEqual([]);
    expect(await ask("open")).toEqual({ state: "not-there" });
    expect(statSync(join(host.extensionFolder, "kubeconfigs")).mode & 0o777).toBe(0o700);
  });

  it("adds a cluster to the source that it published, reads it as it starts again, and opens it", async () => {
    extension.start();
    expect(await ask("add")).toEqual({ state: "added", entry: "md", updated: false });
    expect(source()?.map((entity) => entity.getName())).toEqual(["md"]);

    extension.stop();
    expect(source()).toBeUndefined();
    host.ipc.handlers.clear();
    host.requests.length = 0;

    extension.start();
    expect(await ask("open")).toEqual({ state: "opened" });
    expect(source()?.map((entity) => entity.getName())).toEqual(["md"]);
    expect(host.navigateWindow).toHaveBeenCalledExactlyOnceWith("/cluster/4d1d245827adfbb0335695600153aabe");
    expect(host.requests).toEqual([]);
  });

  it("does not take a message on a cluster that is not in the catalog", async () => {
    runInAction(() => host.clusters.clear());
    extension.start();

    expect(await ask("add")).toEqual({ state: "not-taken" });
    expect(host.requests).toEqual([]);
  });

  it("starts also when its folder cannot be made", async () => {
    writeFileSync(join(host.extensionFolder, "kubeconfigs"), "a file in its place");
    extension.start();

    expect(await ask("add")).toMatchObject({ state: "not-written", partial: false });
    expect(source()).toEqual([]);
  });
});
