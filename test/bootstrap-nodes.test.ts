// @vitest-environment jsdom

// What the session of the ClusterResourceSets expects at the nodes of the bootstrap kinds of `bootstrap-content`, how
// it reads them and what it finds wrong (SPEC-0014, "In Freelens", case 4; P10 to P12; Safety, 4): the expectations on
// the files of the set, the reader on the details that the extension renders from them, and each check on a read that
// is wrong.

import { act, cleanup, render } from "@testing-library/react";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MARK } from "../e2e/scripts/fixtures.mts";
import {
  BOOTSTRAP_STATE,
  bootstrapNodeOf,
  bootstrapNodeProblems,
  expectedBootstrapNodes,
  expectedMirrors,
  readBootstrapNode,
  withOneMoreFile,
} from "../integration/__tests__/bootstrap-nodes";
import { neverShownProblems } from "../integration/__tests__/cluster-resource-sets-checks";
import { TREE_CLUSTERS } from "../integration/__tests__/tree-expectations";
import { buildTree, evaluateTree, indexTree } from "../src/common/views/cluster-tree";
import { StatusMemo } from "../src/common/views/context";
import { nodeDetailsOf } from "../src/common/views/node-details";
import { ObjectDetails } from "../src/renderer/details/object-details";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, fixtureSetWithClass } from "./fixture-sets";
import { host } from "./freelens-extensions";
import { treeSourceOf } from "./tree-sources";
import { hostObjects } from "./view-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ExpectedBootstrapNode, ReadBootstrapNode } from "../integration/__tests__/bootstrap-nodes";
import type { KubeObjectData } from "../src/common/status/index";

const OBJECTS = fixtureSet(BOOTSTRAP_STATE);
const EXPECTED = expectedBootstrapNodes(OBJECTS);
const MIRRORS = expectedMirrors(OBJECTS);
const PREFIX = "freelens-capi-bootstrap-content";
const EVENTS = "capi-details-section-events";

// The parts that the case says to have no box, by their test ids.
let hidden: readonly string[] = [];

// The details of a node of the tree of a state as the extension renders them, each time of them that of the capture;
// the stand-in of the host writes the instant of a duration, where the host writes how long ago it was.
async function nodeOf(state: string, id: string): Promise<HTMLElement> {
  const name = TREE_CLUSTERS[state];
  const objects = hostObjects(fixtureSetWithClass(state)) as unknown as KubeObjectData[];
  const source = treeSourceOf(objects, { cluster: { namespace: name, name } });
  const index = indexTree(source.clusters, source.objects);
  const outcome = buildTree(index, name, name);

  if (outcome.state !== "found") throw new Error(`No tree of ${name}`);

  const memo = new StatusMemo();
  const statuses = evaluateTree(outcome.tree, index, CAPTURE, memo);
  const node = outcome.tree.nodes.get(id);

  if (node?.form !== "object") throw new Error(`No node ${id} with an object`);

  const status = statuses.get(id);
  const shared = { index: index.context, objects: source.objects.tree?.providers };
  const { container } = render(
    React.createElement(ObjectDetails, {
      details: nodeDetailsOf(outcome.tree, node, {
        status,
        conditions: status === undefined ? undefined : memo.conditions(node.object, status.context, status.key),
        context: source.objects,
        statusOf: (each) => statuses.get(each),
      }),
      links: { target: () => ({ form: "text" as const }), openCluster: vi.fn(), openNode: vi.fn() },
      openNode: vi.fn(),
      machine: shared,
      machinePool: shared,
    }),
  );

  // The events of the object are drawn once their store has them.
  await act(async () => undefined);
  for (const duration of container.querySelectorAll('[data-testid="host-duration"]')) {
    duration.textContent = `${(CAPTURE - Date.parse(duration.textContent ?? "")) / 1000}s`;
  }
  return container;
}

const readOf = async (state: string, expected: ExpectedBootstrapNode) =>
  readBootstrapNode(locatorOf(await nodeOf(state, bootstrapNodeOf(expected))), expected.name);

function expectedOf(name: string): ExpectedBootstrapNode {
  const found = EXPECTED.find((node) => node.name === name);

  if (found === undefined) throw new Error(`No node ${name} is expected`);
  return found;
}

beforeEach(() => {
  host.reset();
  hidden = [];
  vi.setSystemTime(CAPTURE);
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
    const box = hidden.includes(this.getAttribute("data-testid") ?? "")
      ? { width: 200, height: 0 }
      : { width: 200, height: 20 };

    return box as DOMRect;
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the nodes that the session expects (SPEC-0014, In Freelens, case 4)", () => {
  it("are the four KubeadmConfigs of the set, then its template, with whether their data were made, why not, and the rows of P10", () => {
    const of = ({ kind, name, created, why, secret, configuration, cut }: ExpectedBootstrapNode) => ({
      kind,
      name,
      created,
      why,
      secret,
      configuration,
      cut,
    });
    const cut = "Failed to prepare spec.files: (the rest is not shown: it can quote a file)";
    const failed = "The data could not be built from this configuration";
    const worker = [
      "Format: ignition",
      "Kubeadm sections: join",
      "Files: 1",
      "Users: 1",
      "Commands: boot 0, before kubeadm 1, after kubeadm 0",
      "Ignition: Additional configuration set, Strict: Yes",
      "Content: not shown",
    ];

    expect(EXPECTED.map(of)).toEqual([
      {
        kind: "KubeadmConfig",
        name: `${PREFIX}-control-plane-n4k7d`,
        created: "Yes",
        why: null,
        secret: `${PREFIX}-control-plane-n4k7d`,
        configuration: [
          "Format: cloud-config",
          "Verbosity: 4",
          "Kubeadm sections: cluster, init",
          "Files: 2, 1 from a Secret",
          "Users: 2, 1 from a Secret",
          "Commands: boot 1, before kubeadm 2, after kubeadm 1",
          "Mounts: 1",
          "Disk setup: 1 partition, 1 filesystem",
          "NTP: Enabled, 1 server",
          "Content: not shown",
        ],
        cut: undefined,
      },
      {
        kind: "KubeadmConfig",
        name: `${PREFIX}-md-0-x6v2r-q8wzt`,
        created: "No",
        why: failed,
        secret: null,
        configuration: worker,
        cut,
      },
      {
        kind: "KubeadmConfig",
        name: `${PREFIX}-mp-0`,
        created: "No",
        why: failed,
        secret: null,
        configuration: [
          "Format: cloud-config (default)",
          "Verbosity: 2",
          "Kubeadm sections: join",
          "Files: 1, 1 from a Secret",
          "Users: 1, 1 from a Secret",
          "Disk setup: 1 partition, 0 filesystems",
          "Content: not shown",
        ],
        cut,
      },
      {
        kind: "KubeadmConfig",
        name: `${PREFIX}-worker-1`,
        created: "No",
        why: "The certificates of the Cluster could not be read or made",
        secret: null,
        configuration: [
          "Format: cloud-config (default)",
          "Kubeadm sections: join",
          "Commands: boot 0, before kubeadm 0, after kubeadm 1",
          "Mounts: 2",
          "NTP: Disabled, 1 server",
          "Content: not shown",
        ],
        cut: undefined,
      },
      {
        kind: "KubeadmConfigTemplate",
        name: "bootstrap-content-worker",
        created: null,
        why: null,
        secret: null,
        configuration: worker,
        cut: undefined,
      },
    ]);
  });

  it("say Unknown for a KubeadmConfig with no status, no reason for one that the table of P6 does not hold, and another value for a format that is none of the two", () => {
    const change = (part: Record<string, unknown>) => {
      const object = structuredClone(
        OBJECTS.find((each) => each.kind === "KubeadmConfig" && each.metadata.name === `${PREFIX}-worker-1`),
      );

      return expectedBootstrapNodes([{ ...object, ...part } as KubeObject])[0];
    };
    const condition = { type: "DataSecretAvailable", status: "False", reason: "SomethingElse" };

    expect(change({ status: undefined })).toMatchObject({ created: "Unknown", why: null });
    expect(change({ status: { deprecated: { v1beta1: { conditions: [condition] } } } })).toMatchObject({
      created: "No",
      why: null,
    });
    expect(change({ spec: { format: "never" } }).configuration).toEqual([
      "Format: another value",
      "Content: not shown",
    ]);
  });

  it("name the Machine that repeats the error of its KubeadmConfig in a condition, and the MachinePool that repeats it in a deprecated one, each with the words of P12 for it (fact 16, fact 17)", () => {
    expect(MIRRORS).toEqual([
      {
        kind: "Machine",
        name: `${PREFIX}-md-0-x6v2r-q8wzt`,
        node: `cluster.x-k8s.io/Machine/${PREFIX}-md-0-x6v2r-q8wzt`,
        cut: "Failed to prepare spec.files: (the rest is not shown: it can quote a file)",
      },
      {
        kind: "MachinePool",
        name: `${PREFIX}-mp-0`,
        node: `cluster.x-k8s.io/MachinePool/${PREFIX}-mp-0`,
        cut: "(not shown: it can quote a file)",
      },
    ]);
  });
});

describe("the nodes that the extension renders, as the session reads them", () => {
  it.each(EXPECTED.map((node) => [`${node.kind} ${node.name}`, node] as const))(
    "%s, with nothing wrong",
    async (_, node) => {
      const read = await readOf(BOOTSTRAP_STATE, node);

      expect(bootstrapNodeProblems(read, node)).toEqual([]);
      // The value of the row apart from the words nested in it, which carry their age.
      expect(read.created).toBe(node.created);
      if (node.why !== null) expect(read.why).toMatch(/reported \d+s$/);
    },
  );

  it("the template of the workers of healthy, which the restricted session reads", async () => {
    const templates = expectedBootstrapNodes(fixtureSet("healthy")).filter(
      (node) => node.kind === "KubeadmConfigTemplate" && node.name.startsWith(TREE_CLUSTERS.healthy),
    );

    expect(templates).toHaveLength(1);
    expect(bootstrapNodeProblems(await readOf("healthy", templates[0]), templates[0])).toEqual([]);
  });

  it.each(MIRRORS.map((mirror) => [mirror.kind, mirror] as const))(
    "the %s that repeats an error, with the words in its place and no mark",
    async (_, { node, cut }) => {
      const text = (await nodeOf(BOOTSTRAP_STATE, node)).textContent ?? "";

      expect(text.replace(/\s+/g, " ")).toContain(cut);
      expect(neverShownProblems("the node", text)).toEqual([]);
    },
  );

  it("leave out a section and a row whose box has no height, which the page does not show", async () => {
    const node = expectedOf(`${PREFIX}-control-plane-n4k7d`);

    hidden = [EVENTS, "capi-node-kubeadm-files", "capi-node-bootstrap-secret"];

    const read = await readOf(BOOTSTRAP_STATE, node);

    expect(read.sections).toEqual(node.sections.filter((section) => section !== EVENTS));
    expect(read.configuration).toEqual(node.configuration.filter((row) => !row.startsWith("Files: ")));
    expect(read.secret).toBeNull();
  });
});

describe("what the session finds wrong at a node", () => {
  const node = expectedOf(`${PREFIX}-md-0-x6v2r-q8wzt`);
  const good: ReadBootstrapNode = {
    sections: node.sections,
    created: node.created,
    why: `${node.why}reported 41s`,
    secret: node.secret,
    configuration: node.configuration,
    text: `Conditions ${node.cut}`,
  };

  it("is nothing for a node read as it is expected", () => {
    expect(bootstrapNodeProblems(good, node)).toEqual([]);
  });

  it.each([
    ["a section missing", { sections: node.sections.slice(1) }, "the sections"],
    ["the events before the conditions", { sections: [...node.sections].reverse() }, "the sections"],
    ["another word of whether its data were made", { created: "Yes" }, "Data Secret created"],
    // As many letters as the right ones, so that the age stands where it must.
    ["other words under it", { why: `${"x".repeat((node.why ?? "").length)}reported 41s` }, "why"],
    ["no age after them", { why: node.why }, "why"],
    ["no words under it", { why: null }, "why"],
    ["a Secret that it does not have", { secret: "a" }, "Data Secret"],
    ["a row missing", { configuration: node.configuration.slice(1) }, "Kubeadm configuration"],
    ["no words in the place of the error", { text: "Conditions" }, "does not say"],
    ["a mark", { text: `${good.text} ${MARK}md-file-path` }, `shows ${MARK}md-file-path`],
  ])("is %s", (_, wrong, says) => {
    const problems = bootstrapNodeProblems({ ...good, ...wrong }, node);

    expect(problems).toHaveLength(1);
    expect(problems[0]).toContain(says);
    expect(problems[0]).toContain(node.name);
  });

  it("is one file more, which a planted run expects of the first node that the session reads", () => {
    const [first] = EXPECTED;
    const planted = withOneMoreFile(first);

    expect(planted.configuration).toContain("Files: 3, 1 from a Secret");
    expect(bootstrapNodeProblems({ ...first, text: "" }, planted)).toHaveLength(1);
  });
});
