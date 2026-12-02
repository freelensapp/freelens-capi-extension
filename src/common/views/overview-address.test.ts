// The cases of SPEC-0006, "Tests", "Unit", `overview-address.test.ts` (P2): `details` and `show` read and written; each
// form of `show`; the empty value; a word of health in another case, a kind of no panel, a group with a part missing
// and a value of another form, each naming no list, with the Clusters that need a look and the value as written; the
// address that a door writes, with no parameter of an empty value (SPEC-0005, "Notes and deviations", `treeParams`).

import { describe, expect, it } from "vitest";
import { overviewParams, parseOverviewAddress, parseShow, showValueOf } from "./overview-address";

import type { Show } from "./overview-address";

describe("the parameter details of the overview", () => {
  it("is read and written as the parameter details of the page of the Clusters", () => {
    expect(parseOverviewAddress({ details: "freelens-capi-healthy/freelens-capi-healthy" }).details).toEqual({
      state: "cluster",
      namespace: "freelens-capi-healthy",
      name: "freelens-capi-healthy",
    });
    expect(parseOverviewAddress({}).details).toEqual({ state: "closed" });
    expect(parseOverviewAddress({ details: "../x" }).details).toEqual({ state: "invalid", value: "../x" });
    expect(overviewParams({ details: { namespace: "ns", name: "cluster-a" } })).toEqual({ details: "ns/cluster-a" });
  });
});

describe("the parameter show of the overview", () => {
  // Each form of `show`, with the value that writes it back.
  const forms: readonly (readonly [string, Show])[] = [
    ["all", { show: "all" }],
    ["health:Healthy", { show: "health", health: "Healthy" }],
    ["health:Degraded", { show: "health", health: "Degraded" }],
    ["health:Unhealthy", { show: "health", health: "Unhealthy" }],
    ["health:Unknown", { show: "health", health: "Unknown" }],
    ["stale", { show: "stale" }],
    ["changing", { show: "changing" }],
    ["holds:Cluster", { show: "holds", kind: "Cluster" }],
    ["holds:ControlPlane", { show: "holds", kind: "ControlPlane" }],
    ["holds:MachineDeployment", { show: "holds", kind: "MachineDeployment" }],
    ["holds:MachinePool", { show: "holds", kind: "MachinePool" }],
    ["holds:Machine", { show: "holds", kind: "Machine" }],
    ["holds:ClusterClass", { show: "holds", kind: "ClusterClass" }],
    [
      "reason:Machine;unhealthy-in-progress;Ready;False;NodeNotReady",
      {
        show: "reason",
        reason: { kind: "Machine", group: "unhealthy-in-progress", restsOn: ["Ready", "False", "NodeNotReady"] },
      },
    ],
    ["provider:bootstrap-kubeadm", { show: "provider", provider: "bootstrap-kubeadm" }],
    ["provider:cluster-api", { show: "provider", provider: "cluster-api" }],
    // The longest value of a label of Kubernetes, 63 characters.
    [`provider:infrastructure-${"x".repeat(48)}`, { show: "provider", provider: `infrastructure-${"x".repeat(48)}` }],
  ];

  it("reads each of its forms, and writes it back as it was read", () => {
    for (const [value, show] of forms) {
      expect(parseShow(value), value).toEqual(show);
      expect(showValueOf(show), value).toBe(value);
    }
  });

  it("reads the empty value, and no value, as the Clusters that need a look, which it writes as no value", () => {
    expect(parseShow("")).toEqual({ show: "look" });
    expect(parseShow(undefined)).toEqual({ show: "look" });
    expect(showValueOf({ show: "look" })).toBe("");
  });

  it("names no list for a word of health in another case, a kind of no panel, a group with a part missing or a value of another form, each with the value as written", () => {
    for (const value of [
      "health:healthy",
      "health:HEALTHY",
      "health:Paused",
      "holds:MachineSet",
      "holds:machine",
      "holds:",
      "reason:Machine;unhealthy-in-progress",
      "reason:;unhealthy;Ready;False;NodeNotReady",
      "reason:Machine;;Ready;False",
      "reason:Machine;Unhealthy;Ready;False;NodeNotReady",
      "reason:Machine;unhealthy;;False;NodeNotReady",
      "reason:Machine;unhealthy;%E0%A4%A",
      "provider:",
      "provider:-bootstrap",
      "provider:a/b",
      // One character past the longest value of a label of Kubernetes, 64 characters.
      `provider:infrastructure-${"x".repeat(49)}`,
      "Healthy",
      "everything",
      "stale:",
      "all:Cluster",
    ]) {
      expect(parseShow(value), value).toEqual({ show: "invalid", value });
    }
    // The list then shows the Clusters that need a look: the value writes no parameter.
    expect(showValueOf({ show: "invalid", value: "holds:MachineSet" })).toBe("");
  });

  it("encodes each part of a group as a component of an address, so that a semicolon of a kind of a provider never splits a part", () => {
    const show: Show = {
      show: "reason",
      reason: { kind: "Kind;Of;A;Provider", group: "unhealthy", restsOn: ["Ready", "False", "Reason with spaces"] },
    };
    const value = showValueOf(show);

    expect(value).toBe("reason:Kind%3BOf%3BA%3BProvider;unhealthy;Ready;False;Reason%20with%20spaces");
    expect(parseShow(value)).toEqual(show);
  });

  it("keeps a condition with no reason, whose last part is empty, as a group", () => {
    expect(parseShow("reason:Machine;unhealthy;Ready;False;")).toEqual({
      show: "reason",
      reason: { kind: "Machine", group: "unhealthy", restsOn: ["Ready", "False", ""] },
    });
  });
});

describe("the address that a door writes", () => {
  it("has no parameter of an empty value", () => {
    expect(overviewParams()).toEqual({});
    expect(overviewParams({ show: { show: "look" } })).toEqual({});
    expect(overviewParams({ show: { show: "invalid", value: "x" } })).toEqual({});
    expect(overviewParams({ show: { show: "holds", kind: "Machine" } })).toEqual({ show: "holds:Machine" });
    expect(
      overviewParams({ details: { namespace: "ns", name: "c" }, show: { show: "health", health: "Unhealthy" } }),
    ).toEqual({ details: "ns/c", show: "health:Unhealthy" });
  });
});
