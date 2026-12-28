import { describe, expect, it } from "vitest";
import { yamlOf } from "./yaml-text";

import type { ObjectBody } from "./write-requests";

// The YAML of the object of the form that creates a Cluster (SPEC-0024, P2), as text: nothing in `src/` reads YAML, and
// a text that YAML takes for another type is right between quotes alone.

function bodyWith(spec: Record<string, unknown>, labels?: Record<string, string>): ObjectBody {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name: "demo", namespace: "default", ...(labels === undefined ? {} : { labels }) },
    spec,
  };
}

/** The line of one value in the YAML. */
function lineOf(value: unknown): string {
  return yamlOf(bodyWith({ value })).split("spec:\n")[1];
}

describe("the YAML of the object of the form", () => {
  it("is the object whole, in the order of its members", () => {
    const body = bodyWith(
      {
        clusterNetwork: { pods: { cidrBlocks: ["10.0.0.0/16", "fd00::/48"] } },
        topology: {
          classRef: { name: "quick-start" },
          version: "v1.36.1",
          controlPlane: { replicas: 3 },
          workers: { machineDeployments: [{ class: "default-worker", name: "md-0", replicas: 1 }] },
        },
      },
      { cni: "kindnet" },
    );

    expect(yamlOf(body)).toBe(`apiVersion: cluster.x-k8s.io/v1beta2
kind: Cluster
metadata:
  name: demo
  namespace: default
  labels:
    cni: kindnet
spec:
  clusterNetwork:
    pods:
      cidrBlocks:
        - 10.0.0.0/16
        - fd00::/48
  topology:
    classRef:
      name: quick-start
    version: v1.36.1
    controlPlane:
      replicas: 3
    workers:
      machineDeployments:
        - class: default-worker
          name: md-0
          replicas: 1
`);
  });

  it.each([
    "yes",
    "no",
    "on",
    "off",
    "y",
    "n",
    "true",
    "null",
    "~",
    "010",
    "0x1f",
    "1.10",
    "1e3",
    "1",
    "",
    "2026-01-01",
  ])("puts the text %j between quotes", (text) => {
    expect(lineOf(text)).toBe(`  value: '${text}'\n`);
  });

  it("quotes no value that is not a text", () => {
    expect([true, 10, 1.5, null].map(lineOf)).toEqual([
      "  value: true\n",
      "  value: 10\n",
      "  value: 1.5\n",
      "  value: null\n",
    ]);
  });

  it("leaves a long line whole", () => {
    const long = Array.from({ length: 60 }, () => "word").join(" ");

    expect(lineOf(long)).toBe(`  value: ${long}\n`);
  });

  it("writes twice what is there twice, with no reference of YAML", () => {
    const shared = { cidr: "10.0.0.0/16" };

    expect(yamlOf(bodyWith({ one: shared, other: shared }))).not.toMatch(/[&*]/);
  });

  it("quotes such a key and such a value of a label", () => {
    expect(yamlOf(bodyWith({}, { on: "010" }))).toContain("    'on': '010'\n");
  });
});
