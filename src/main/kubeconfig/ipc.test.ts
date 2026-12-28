/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { beforeEach, describe, expect, it, vi } from "vitest";
import { Common } from "../../../test/freelens-extensions";
import { clusterOfFrame, kubeconfigHandlerOf } from "./ipc";

import type { DroppedCopy, KubeconfigRequest } from "../../common/kubeconfig/messages";
import type { EntryRecord } from "./entries";
import type { KubeconfigServices, SenderEvent } from "./ipc";

vi.mock("electron", () => ({ dialog: {} }));

const frameOf = (cluster: string): SenderEvent => ({
  senderFrame: { url: `https://${cluster}.renderer.freelens.app:41234/overview` },
});
const ROOT: SenderEvent = { senderFrame: { url: "https://renderer.freelens.app:41234/catalog" } };
const FRAME = frameOf("management-1");

const request: KubeconfigRequest = {
  verb: "kubeconfig",
  act: "add",
  management: "management-1",
  namespace: "default",
  name: "md",
  uid: "uid-1",
};
const record = { id: "4d1d245827adfbb0335695600153aabe" } as EntryRecord;
const VALUE = new TextEncoder().encode(
  JSON.stringify({
    clusters: [{ name: "c", cluster: { server: "https://192.0.2.7:6443" } }],
    contexts: [{ name: "x", context: { cluster: "c", user: "u" } }],
    users: [{ name: "u", user: { token: "a-token" } }],
    "current-context": "x",
  }),
);

function servicesWith(change: Partial<KubeconfigServices> = {}) {
  const services = {
    entries: {
      find: vi.fn<KubeconfigServices["entries"]["find"]>(() => record),
      add: vi.fn<KubeconfigServices["entries"]["add"]>(async () => ({ state: "added", entry: "md", updated: false })),
      remove: vi.fn<KubeconfigServices["entries"]["remove"]>(async () => ({ state: "removed" })),
    },
    started: Promise.resolve([] as readonly DroppedCopy[]),
    readSecret: vi.fn<KubeconfigServices["readSecret"]>(async () => ({ state: "read", value: VALUE })),
    chooseFile: vi.fn<KubeconfigServices["chooseFile"]>(async () => "/home/user/md.kubeconfig"),
    writeFile: vi.fn<KubeconfigServices["writeFile"]>(async (path) => ({ state: "saved", path })),
    hasCluster: vi.fn<KubeconfigServices["hasCluster"]>((id) => id === "management-1"),
    navigate: vi.fn<KubeconfigServices["navigate"]>(async () => undefined),
  };

  return { ...services, ...change } as typeof services;
}

const NO_ANSWER = { state: "no-answer", of: "cluster" };
const FAILED = { state: "no-answer", of: "freelens" };

beforeEach(() => {
  vi.mocked(Common.logger.info).mockClear();
});

describe("clusterOfFrame (SPEC-0022, P4)", () => {
  it.each([
    ["the frame of a cluster", FRAME, "management-1"],
    ["the root window", ROOT, undefined],
    ["a frame that is gone", { senderFrame: null }, undefined],
    ["an address that is none", { senderFrame: { url: "about:blank" } }, undefined],
    ["an empty address", { senderFrame: { url: "" } }, undefined],
    ["another host", { senderFrame: { url: "https://management-1.renderer.freelens.app.example.org/" } }, undefined],
  ])("reads %s", (_name, event, cluster) => {
    expect(clusterOfFrame(event)).toBe(cluster);
  });
});

describe("kubeconfigHandlerOf, what it trusts (SPEC-0022, P4)", () => {
  it.each([
    ["a field more", { ...request, secret: "x" }],
    ["another verb", { ...request, verb: "patch" }],
    ["an act that is none", { ...request, act: "read" }],
    ["a management cluster that is none", { ...request, management: "a/b" }],
    ["a namespace that is none", { ...request, namespace: "../x" }],
    ["a name that is none", { ...request, name: "a/b" }],
    ["a uid that is none", { ...request, uid: "" }],
    ["nothing", undefined],
  ])("does not take a message with %s", async (_name, message) => {
    const services = servicesWith();

    expect(await kubeconfigHandlerOf(services)(FRAME, message)).toEqual({ state: "not-taken" });
    expect(services.readSecret).not.toHaveBeenCalled();
    expect(services.hasCluster).not.toHaveBeenCalled();
  });

  it.each(["add", "save", "open"] as const)("takes %s only from the frame of its management cluster", async (act) => {
    const services = servicesWith();
    const handle = kubeconfigHandlerOf(services);

    for (const event of [frameOf("other"), ROOT, { senderFrame: null }]) {
      expect(await handle(event, { ...request, act })).toEqual({ state: "not-taken" });
    }
    // A cluster that is not in the catalog, from its own frame.
    expect(await handle(frameOf("other"), { ...request, act, management: "other" })).toEqual({ state: "not-taken" });
    expect(services.chooseFile).not.toHaveBeenCalled();
    expect(services.readSecret).not.toHaveBeenCalled();
    expect(services.navigate).not.toHaveBeenCalled();
  });

  it("removes from any frame, also when the management cluster left the catalog", async () => {
    const services = servicesWith({ hasCluster: () => false });
    const handle = kubeconfigHandlerOf(services);
    const message = { ...request, act: "remove" };

    for (const event of [FRAME, ROOT, frameOf("other")]) {
      expect(await handle(event, message)).toEqual({ state: "removed" });
    }
    expect(services.entries.remove).toHaveBeenCalledTimes(3);
    expect(services.entries.remove).toHaveBeenCalledWith(message);
    expect(services.readSecret).not.toHaveBeenCalled();
  });
});

describe("kubeconfigHandlerOf, each act (SPEC-0022, P3)", () => {
  it("adds the kubeconfig of its own, made of what it read", async () => {
    const services = servicesWith();

    expect(await kubeconfigHandlerOf(services)(FRAME, request)).toEqual({
      state: "added",
      entry: "md",
      updated: false,
    });
    expect(services.readSecret).toHaveBeenCalledExactlyOnceWith({
      management: "management-1",
      namespace: "default",
      cluster: "md",
    });
    expect(services.entries.add).toHaveBeenCalledExactlyOnceWith(
      request,
      expect.objectContaining({ server: "192.0.2.7:6443", credential: "token" }),
    );
  });

  it.each([
    [{ state: "refused", code: 403, message: "no" } as const, { state: "refused", code: 403, message: "no" }],
    [{ state: "no-value" } as const, { state: "no-value" }],
    [{ state: "no-answer" } as const, NO_ANSWER],
  ])("gives the outcome of a read that is $state, and keeps nothing", async (read, outcome) => {
    const services = servicesWith({ readSecret: async () => read });
    const handle = kubeconfigHandlerOf(services);

    expect(await handle(FRAME, request)).toEqual(outcome);
    expect(await handle(FRAME, { ...request, act: "save" })).toEqual(outcome);
    expect(services.entries.add).not.toHaveBeenCalled();
    expect(services.writeFile).not.toHaveBeenCalled();
  });

  it("says why a kubeconfig cannot be added, that of bytes that are no text among them", async () => {
    const bytes = (value: Uint8Array) => servicesWith({ readSecret: async () => ({ state: "read", value }) });
    const bad = bytes(VALUE.with(new TextDecoder().decode(VALUE).indexOf("a-token"), 0xff));
    const empty = bytes(new TextEncoder().encode("{}"));

    expect(await kubeconfigHandlerOf(bad)(FRAME, request)).toEqual({ state: "not-usable", reason: "unreadable" });
    expect(await kubeconfigHandlerOf(empty)(FRAME, request)).toEqual({ state: "not-usable", reason: "context" });
    expect(bad.entries.add).not.toHaveBeenCalled();
    expect(empty.entries.add).not.toHaveBeenCalled();
  });

  it("asks for the file, then reads the Secret, then writes its bytes as they are", async () => {
    const order: string[] = [];
    const value = Uint8Array.from([0xff, 0x00]);
    const services = servicesWith({
      chooseFile: async (cluster) => {
        order.push(`choose ${cluster}`);
        return "/x";
      },
      readSecret: async () => {
        order.push("read");
        return { state: "read", value };
      },
      writeFile: async (path, bytes) => {
        order.push(`write ${path} ${bytes === value}`);
        return { state: "saved", path };
      },
    });

    expect(await kubeconfigHandlerOf(services)(FRAME, { ...request, act: "save" })).toEqual({
      state: "saved",
      path: "/x",
    });
    expect(order).toEqual(["choose md", "read", "write /x true"]);
  });

  it("reads no Secret when the dialog was closed", async () => {
    const services = servicesWith({ chooseFile: async () => undefined });

    expect(await kubeconfigHandlerOf(services)(FRAME, { ...request, act: "save" })).toEqual({ state: "closed" });
    expect(services.readSecret).not.toHaveBeenCalled();
  });

  it("reads no Secret when the management cluster left the catalog while the dialog was open", async () => {
    let there = true;
    const services = servicesWith({
      hasCluster: () => there,
      chooseFile: async () => {
        there = false;
        return "/x";
      },
    });

    expect(await kubeconfigHandlerOf(services)(FRAME, { ...request, act: "save" })).toEqual(NO_ANSWER);
    expect(services.readSecret).not.toHaveBeenCalled();
  });

  it("opens the entry by its id, or says that there is none", async () => {
    const services = servicesWith();
    const handle = kubeconfigHandlerOf(services);

    expect(await handle(FRAME, { ...request, act: "open" })).toEqual({ state: "opened" });
    expect(services.navigate).toHaveBeenCalledExactlyOnceWith("/cluster/4d1d245827adfbb0335695600153aabe");
    services.entries.find.mockReturnValue(undefined);
    expect(await handle(FRAME, { ...request, act: "open" })).toEqual({ state: "not-there" });
    expect(services.navigate).toHaveBeenCalledOnce();
  });

  it("adds nothing before the start has ended, which would forget it", async () => {
    const start = Promise.withResolvers<readonly DroppedCopy[]>();
    const services = servicesWith({ started: start.promise });
    const answer = kubeconfigHandlerOf(services)(FRAME, request);

    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(services.readSecret).toHaveBeenCalledOnce();
    expect(services.entries.add).not.toHaveBeenCalled();
    start.resolve([]);
    expect(await answer).toMatchObject({ state: "added" });
  });

  it("waits for the entries that main reads as it starts", async () => {
    const start = Promise.withResolvers<readonly DroppedCopy[]>();
    const services = servicesWith({ started: start.promise });
    const handle = kubeconfigHandlerOf(services);
    const answers = [handle(FRAME, { ...request, act: "open" }), handle(FRAME, { ...request, act: "remove" })];

    await new Promise((resolve) => setTimeout(resolve, 5));
    expect(services.entries.find).not.toHaveBeenCalled();
    expect(services.entries.remove).not.toHaveBeenCalled();
    start.resolve([]);
    expect(await Promise.all(answers)).toEqual([{ state: "opened" }, { state: "removed" }]);
  });
});

describe("kubeconfigHandlerOf, one at a time (SPEC-0022, P4)", () => {
  it("is busy while the dialog is open, but for an open, and takes the next once it ended", async () => {
    const dialog = Promise.withResolvers<string | undefined>();
    const services = servicesWith({ chooseFile: () => dialog.promise });
    const handle = kubeconfigHandlerOf(services);
    const save = handle(FRAME, { ...request, act: "save" });

    for (const act of ["add", "save", "remove"]) {
      expect(await handle(FRAME, { ...request, act })).toEqual({ state: "busy" });
    }
    expect(await handle(FRAME, { ...request, act: "open" })).toEqual({ state: "opened" });
    expect(services.entries.add).not.toHaveBeenCalled();
    expect(services.entries.remove).not.toHaveBeenCalled();

    dialog.resolve(undefined);
    expect(await save).toEqual({ state: "closed" });
    // The one that was busy was not kept for later.
    expect(services.entries.add).not.toHaveBeenCalled();
    expect(await handle(FRAME, request)).toMatchObject({ state: "added" });
  });

  it("serves one of two messages that come together", async () => {
    const handle = kubeconfigHandlerOf(servicesWith());

    expect(await Promise.all([handle(FRAME, request), handle(FRAME, request)])).toEqual([
      { state: "added", entry: "md", updated: false },
      { state: "busy" },
    ]);
  });

  it("answers for a service that throws, never as the cluster, says none of its words, and takes the next", async () => {
    const services = servicesWith();
    const handle = kubeconfigHandlerOf(services);
    const words = new Error("token: a-token");

    services.readSecret.mockRejectedValueOnce(words);
    expect(await handle(FRAME, request)).toEqual(FAILED);
    services.chooseFile.mockRejectedValueOnce(words);
    expect(await handle(FRAME, { ...request, act: "save" })).toEqual(FAILED);
    services.entries.remove.mockRejectedValueOnce(words);
    expect(await handle(FRAME, { ...request, act: "remove" })).toEqual(FAILED);
    services.navigate.mockRejectedValueOnce(words);
    expect(await handle(FRAME, { ...request, act: "open" })).toEqual(FAILED);
    expect(await handle(FRAME, request)).toMatchObject({ state: "added" });
  });
});

describe("kubeconfigHandlerOf, the entries that were dropped (SPEC-0022, P8)", () => {
  it("tells them once", async () => {
    const start = Promise.withResolvers<readonly DroppedCopy[]>();
    const handle = kubeconfigHandlerOf(servicesWith({ started: start.promise }));
    const question = { verb: "kubeconfig", act: "dropped" };
    const answers = [handle(ROOT, question), handle(ROOT, question)];

    start.resolve([{ name: "md", was: "entry" }]);
    expect(await Promise.all(answers)).toEqual([
      { state: "dropped", copies: [{ name: "md", was: "entry" }] },
      { state: "dropped", copies: [] },
    ]);
  });
});

describe("kubeconfigHandlerOf, the log (SPEC-0022, P3)", () => {
  it("writes one line for each message, with the act and the state and nothing else", async () => {
    const handle = kubeconfigHandlerOf(servicesWith());

    await handle(FRAME, request);
    await handle(FRAME, { ...request, act: "save" });
    await handle(FRAME, { ...request, act: "a token" });
    await handle(ROOT, { verb: "kubeconfig", act: "dropped" });

    expect(vi.mocked(Common.logger.info).mock.calls).toEqual([
      ["[CAPI]: kubeconfig, add: added"],
      ["[CAPI]: kubeconfig, save: saved"],
      ["[CAPI]: kubeconfig, a message that is none: not-taken"],
      ["[CAPI]: kubeconfig, dropped: dropped"],
    ]);
  });
});
