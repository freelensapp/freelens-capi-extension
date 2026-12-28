/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import {
  droppedAnswerOf,
  ENTRY_LABELS,
  entryNameOf,
  kubeconfigOutcomeOf,
  kubeconfigRequestOf,
  secretNameOf,
  UNUSABLE_REASONS,
} from "./messages";

const request = {
  verb: "kubeconfig",
  act: "add",
  management: "0123456789abcdef",
  namespace: "default",
  name: "md",
  uid: "7f1c0a52-1111-4222-8333-444455556666",
};

describe("the names that both sides share (SPEC-0022)", () => {
  it("has the labels of the entry as the spec writes them, and the name of the Secret", () => {
    expect(ENTRY_LABELS).toEqual({
      management: "cluster-api/management",
      namespace: "cluster-api/namespace",
      cluster: "cluster-api/cluster",
      uid: "cluster-api/uid",
      server: "cluster-api/server",
      credential: "cluster-api/credential",
    });
    expect(secretNameOf("md")).toBe("md-kubeconfig");
  });
});

describe("kubeconfigRequestOf (P4)", () => {
  it.each(["add", "save", "remove", "open"])("takes the act %s with its four texts", (act) => {
    expect(kubeconfigRequestOf({ ...request, act })).toEqual({ ...request, act });
  });

  it("takes the longest names, and a name with dots", () => {
    const longest = { ...request, namespace: "n".repeat(63), name: "c".repeat(253), uid: "u".repeat(253) };

    expect(kubeconfigRequestOf(longest)).toEqual(longest);
    expect(kubeconfigRequestOf({ ...request, name: "a.b-1.c" })).toBeDefined();
  });

  it.each([
    ["no object", "kubeconfig"],
    ["nothing", undefined],
    ["a list", [request]],
    ["another verb", { ...request, verb: "patch" }],
    ["an act that is none", { ...request, act: "delete" }],
    ["an act of the prototype", { ...request, act: "toString" }],
    ["a field more", { ...request, path: "/etc/passwd" }],
    ["a field less", { verb: "kubeconfig", act: "add", management: "a", namespace: "default", name: "md" }],
    ["a namespace that climbs", { ...request, namespace: "../kube-system" }],
    ["a namespace with a dot", { ...request, namespace: "a.b" }],
    ["a namespace with a capital", { ...request, namespace: "Default" }],
    ["a namespace too long", { ...request, namespace: "n".repeat(64) }],
    ["a namespace with a line after it", { ...request, namespace: "default\n" }],
    ["a namespace that is a list", { ...request, namespace: ["default"] }],
    ["a name with a slash", { ...request, name: "md/x" }],
    ["a name with a query", { ...request, name: "md?x" }],
    ["a name that begins with a dot", { ...request, name: ".md" }],
    ["a name with two dots", { ...request, name: "a..b" }],
    ["a name too long", { ...request, name: "c".repeat(254) }],
    ["an empty name", { ...request, name: "" }],
    ["an empty management cluster", { ...request, management: "" }],
    ["a management cluster with a slash", { ...request, management: "a/b" }],
    ["a management cluster too long", { ...request, management: "a".repeat(254) }],
    ["an empty uid", { ...request, uid: "" }],
    ["a uid with a control character", { ...request, uid: "a\u0000b" }],
    ["a uid that is a number", { ...request, uid: 7 }],
  ])("refuses %s", (_name, message) => {
    expect(kubeconfigRequestOf(message)).toBeUndefined();
  });

  it("takes the question on the entries that were dropped with its two fields alone", () => {
    const question = { verb: "kubeconfig", act: "dropped" };

    expect(kubeconfigRequestOf(question)).toEqual(question);
    expect(kubeconfigRequestOf({ ...question, management: "a" })).toBeUndefined();
  });
});

describe("kubeconfigOutcomeOf (P3)", () => {
  it.each([
    { state: "opened" },
    { state: "added", entry: "md", updated: false },
    { state: "saved", path: "/home/user/md.kubeconfig" },
    { state: "closed" },
    { state: "removed" },
    { state: "removed", left: "/folder/a.yaml" },
    { state: "removed", left: "/folder/a.yaml", back: true },
    { state: "refused", code: 404, message: "not found" },
    ...Object.keys(UNUSABLE_REASONS).map((reason) => ({ state: "not-usable", reason })),
    { state: "no-value" },
    { state: "not-written", code: "ENOSPC", path: "", partial: true },
    { state: "busy" },
    { state: "no-answer", of: "cluster" },
    { state: "no-answer", of: "freelens" },
    { state: "not-there" },
    { state: "not-taken" },
  ])("takes $state", (outcome) => {
    expect(kubeconfigOutcomeOf(outcome)).toEqual(outcome);
  });

  it.each([
    ["nothing", undefined],
    ["a text", "added"],
    ["a state that is none", { state: "done" }],
    ["a state of the prototype", { state: "constructor" }],
    ["a field more", { state: "opened", kubeconfig: "apiVersion: v1" }],
    ["a field less", { state: "added", entry: "md" }],
    ["a flag that is a text", { state: "added", entry: "md", updated: "no" }],
    ["a path that is no text", { state: "saved", path: 1 }],
    ["a copy left that is no text", { state: "removed", left: true }],
    ["an entry that is back as a text", { state: "removed", left: "/folder/a.yaml", back: "yes" }],
    ["a refusal that is a 500", { state: "refused", code: 500, message: "x" }],
    ["a refusal that is a 302", { state: "refused", code: 302, message: "x" }],
    ["a refusal with no words", { state: "refused", code: 403 }],
    ["a reason out of the list", { state: "not-usable", reason: "it says token: abc" }],
    ["a reason of the prototype", { state: "not-usable", reason: "toString" }],
    ["somebody else who did not answer", { state: "no-answer", of: "you" }],
  ])("refuses %s", (_name, answer) => {
    expect(kubeconfigOutcomeOf(answer)).toBeUndefined();
  });
});

describe("entryNameOf (P9)", () => {
  it("is the name of the Cluster, or the long one when another cluster has it", () => {
    expect(entryNameOf(request, "kind-capi", [{ name: "kind-capi" }, { name: "md-2" }])).toBe("md");
    expect(entryNameOf(request, "kind-capi", [{ name: "kind-capi" }, { name: "md" }])).toBe("md (default, kind-capi)");
  });
});

describe("droppedAnswerOf (P8)", () => {
  const copy = { name: "md", was: "entry" };

  it("takes a list of copies, an empty one and an empty name among them", () => {
    const copies = [copy, { name: "", was: "file" }, { name: "md", was: "unread", left: "/a.yaml" }];

    expect(droppedAnswerOf({ state: "dropped", copies: [] })).toEqual({ state: "dropped", copies: [] });
    expect(droppedAnswerOf({ state: "dropped", copies })).toEqual({ state: "dropped", copies });
  });

  it.each([
    ["nothing", undefined],
    ["another state", { state: "not-taken", copies: [] }],
    ["no list", { state: "dropped", copies: "md" }],
    ["a copy that is a text", { state: "dropped", copies: [copy, "md"] }],
    ["a name that is none", { state: "dropped", copies: [{ ...copy, name: 1 }] }],
    ["a copy that was nothing we know", { state: "dropped", copies: [{ ...copy, was: "x" }] }],
    ["a path that is none", { state: "dropped", copies: [{ ...copy, left: 1 }] }],
    ["a field more of a copy", { state: "dropped", copies: [{ ...copy, more: "x" }] }],
    ["a field more", { state: "dropped", copies: [], more: 1 }],
  ])("refuses %s", (_name, answer) => {
    expect(droppedAnswerOf(answer)).toBeUndefined();
  });
});
