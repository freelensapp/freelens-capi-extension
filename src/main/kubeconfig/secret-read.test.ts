/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { readKubeconfigOf } from "./secret-read";

const place = { management: "management-1", namespace: "default", cluster: "md" };
const base64 = (text: string) => Buffer.from(text).toString("base64");
const secretWith = (data: unknown) => ({ status: 200, body: { kind: "Secret", apiVersion: "v1", data } });

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  vi.useRealTimers();
});

describe("readKubeconfigOf (SPEC-0022, P3)", () => {
  it("sends one GET, of the one name, to the management cluster, and gives the bytes as they are", async () => {
    const bytes = Uint8Array.from([0x61, 0x0d, 0x0a, 0xff, 0x00, 0x20]);

    host.answer.mockResolvedValue(secretWith({ value: Buffer.from(bytes).toString("base64") }));

    const read = await readKubeconfigOf(place);

    expect(read.state === "read" && [...read.value]).toEqual([...bytes]);
    expect(host.requests).toEqual([
      {
        cluster: "management-1",
        method: "GET",
        url: "/api/v1/namespaces/default/secrets/md-kubeconfig",
        headers: expect.objectContaining({ accept: "application/json" }),
      },
    ]);
  });

  it("encodes each part of the path", async () => {
    host.answer.mockResolvedValue({ status: 404, body: { kind: "Status", code: 404, message: "no" } });
    await readKubeconfigOf({ ...place, namespace: "a/b", cluster: "c?d" });

    expect(host.requests.map(({ url }) => url)).toEqual(["/api/v1/namespaces/a%2Fb/secrets/c%3Fd-kubeconfig"]);
  });

  it("gives the code and the words of a 403, which the client rejects with as it came", async () => {
    const message = 'secrets "md-kubeconfig" is forbidden: User "reader" cannot get resource "secrets"';

    host.answer.mockResolvedValue({ status: 403, body: { kind: "Status", code: 403, message } });

    expect(await readKubeconfigOf(place)).toEqual({ state: "refused", code: 403, message });
  });

  it("gives the code and the words of a 404 of a Secret that is not there, which is no Error", async () => {
    const message = 'secrets "md-kubeconfig" not found';

    host.answer.mockResolvedValue({ status: 404, body: { kind: "Status", code: 404, message } });

    expect(await readKubeconfigOf(place)).toEqual({ state: "refused", code: 404, message });
  });

  it.each([
    ["a 500", { status: 500, body: { kind: "Status", code: 500, message: "etcd" } }],
    ["a 503", { status: 503, body: "" }],
    ["a 200 that is a page", { status: 200, body: { page: "sign in" } }],
    ["a 200 of another kind", { status: 200, body: { kind: "ConfigMap", data: { value: base64("a") } } }],
    ["a 200 that is empty", { status: 200, body: "" }],
  ])("says that the cluster did not answer for %s", async (_name, answer) => {
    host.answer.mockResolvedValue(answer);

    expect(await readKubeconfigOf(place)).toEqual({ state: "no-answer" });
  });

  it("says that the cluster did not answer when the request fails, and nothing of why", async () => {
    host.answer.mockRejectedValue(new Error("connect ECONNREFUSED"));

    expect(await readKubeconfigOf(place)).toEqual({ state: "no-answer" });
  });

  it("stops the request after 30 seconds and not before, and leaves no timer after an answer", async () => {
    vi.useFakeTimers();
    host.answer.mockReturnValue(new Promise(() => undefined));

    const ended = vi.fn();
    const read = readKubeconfigOf(place).then((outcome) => {
      ended(outcome);
    });

    await vi.advanceTimersByTimeAsync(29_999);
    expect(ended).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(ended).toHaveBeenCalledWith({ state: "no-answer" });
    await read;

    host.answer.mockResolvedValue(secretWith({ value: base64("a") }));
    await readKubeconfigOf(place);
    expect(vi.getTimerCount()).toBe(0);
  });

  it.each([
    ["no data", undefined],
    ["no value", { other: base64("a") }],
    ["an empty value", { value: "" }],
    ["a value that is no text", { value: 7 }],
    ["a value that is no base64", { value: "apiVersion: v1" }],
    ["a base64 that is cut", { value: base64("apiVersion").slice(0, -1) }],
  ])("says that the Secret holds none for %s", async (_name, data) => {
    host.answer.mockResolvedValue(secretWith(data));

    expect(await readKubeconfigOf(place)).toEqual({ state: "no-value" });
  });
});
