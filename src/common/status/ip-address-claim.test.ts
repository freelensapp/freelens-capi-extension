// What an IPAddressClaim names (SPEC-0015, P5 and P6): its Cluster, by `spec.clusterName` else by its label, and the
// address of `status.addressRef`, with the field that cannot be read. The claim is that of the fixtures of SPEC-0002
// (test/status-objects.ts), which each case changes as it says.

import { describe, expect, it } from "vitest";
import { noStatus, withMetadata, withSpec, withStatus } from "../../../test/status-objects";
import { UNREADABLE } from "./fields";
import { CLUSTER_NAME_LABEL, claimAddress, claimClusterName } from "./index";

import type { KubeObjectData } from "./index";

describe("the Cluster of a claim (SPEC-0015, P5)", () => {
  const claim = (clusterName: unknown, labels?: unknown): KubeObjectData =>
    withMetadata(withSpec(noStatus.ipAddressClaim, { clusterName }), { labels });

  it.each([
    ["the field", "by-field", undefined, "by-field"],
    ["the label, with no field", undefined, { [CLUSTER_NAME_LABEL]: "by-label" }, "by-label"],
    ["the field over a label that names another", "by-field", { [CLUSTER_NAME_LABEL]: "by-label" }, "by-field"],
    ["the label, with an empty field", "", { [CLUSTER_NAME_LABEL]: "by-label" }, "by-label"],
    ["none, with neither", undefined, undefined, undefined],
    ["none, with an empty field and no label", "", undefined, undefined],
    ["none, with an empty label", undefined, { [CLUSTER_NAME_LABEL]: "" }, undefined],
    ["none, with the label of something else", undefined, { "example.com/cluster": "other" }, undefined],
    ["unreadable, with a field that is not text, whatever the label", 5, { [CLUSTER_NAME_LABEL]: "x" }, UNREADABLE],
    ["unreadable, with a label that is not text", undefined, { [CLUSTER_NAME_LABEL]: 5 }, UNREADABLE],
    ["unreadable, with labels that are not a record", undefined, "labels", UNREADABLE],
  ])("is %s", (_, clusterName, labels, expected) => {
    expect(claimClusterName(claim(clusterName, labels))).toBe(expected);
  });

  it("is named by the label of the project", () => {
    expect(CLUSTER_NAME_LABEL).toBe("cluster.x-k8s.io/cluster-name");
  });
});

describe("the address of a claim (SPEC-0015, P6)", () => {
  it.each([
    ["the name", { addressRef: { name: "address" } }, { name: "address", unreadable: undefined }],
    ["none, with no reference", { conditions: [] }, { name: undefined, unreadable: undefined }],
    ["none, with an empty name", { addressRef: { name: "" } }, { name: undefined, unreadable: undefined }],
    ["none, with no name", { addressRef: {} }, { name: undefined, unreadable: undefined }],
    ["unreadable, a reference that is text", { addressRef: "a" }, { name: undefined, unreadable: "status.addressRef" }],
    [
      "unreadable, a name that is not text",
      { addressRef: { name: 5 } },
      { name: undefined, unreadable: "status.addressRef.name" },
    ],
  ])("is %s", (_, status, expected) => {
    expect(claimAddress(withStatus(noStatus.ipAddressClaim, status))).toEqual(expected);
  });

  it("is none with no status, and unreadable with a status of the wrong type", () => {
    expect(claimAddress(noStatus.ipAddressClaim)).toEqual({ name: undefined, unreadable: undefined });
    expect(claimAddress({ ...noStatus.ipAddressClaim, status: "ready" } as KubeObjectData)).toEqual({
      name: undefined,
      unreadable: "status",
    });
  });
});
