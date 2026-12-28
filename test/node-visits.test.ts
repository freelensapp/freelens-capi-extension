/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps D1 to D3, R1 and R2 of the sessions of the actions make, write and count for the way from a Machine to
// its Node and back (SPEC-0023, "Tests"), with no app: the objects of `node-visits-objects.ts` and the readers of
// `node-visits-checks.ts`.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  getsByName,
  logsRequests,
  nodePath,
  ownerPath,
  sentenceProblems,
} from "../integration/__tests__/node-visits-checks";
import {
  claimsOf,
  claimsPatch,
  FALSE_CLAIMS,
  kubeconfigNamed,
  MACHINE_CLAIMS,
  machineOf,
  NO_NODES,
  NO_NODES_USER,
  NODE_MACHINE,
  noNodesObjects,
  OTHER_MACHINE,
  POOL_CLAIMS,
  poolStatusOf,
} from "../integration/__tests__/node-visits-objects";
import { MACHINES_PAGE_KINDS } from "../integration/__tests__/restricted-access";
import { machineIdentityOf, nodeFactsOf, poolIdentityOf, proofOf } from "../src/common/views/node-identity";
import { fixtureSet, ofKind } from "./fixture-sets";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { Claims } from "../integration/__tests__/node-visits-objects";

const NAMESPACE = "freelens-capi-actions";
const CLUSTER = "freelens-capi-without-topology";

const NODE_INFO = {
  architecture: "amd64",
  bootID: "10000000-0000-4000-8000-000000000000",
  containerRuntimeVersion: "containerd://2.3.4",
  kernelVersion: "6.12.0",
  kubeProxyVersion: "",
  kubeletVersion: "v1.37.0",
  machineID: "aaaa",
  operatingSystem: "linux",
  osImage: "Debian",
  systemUUID: "bbbb",
};

// The Node of a kind cluster as `kubectl` gives it, with a field that the schema of a Machine does not have.
function kindNode(annotations: Record<string, string> = {}): KubeObject {
  return {
    apiVersion: "v1",
    kind: "Node",
    metadata: { name: "a-control-plane", uid: "node-uid", annotations: { "a.b/c": "kept", ...annotations } },
    spec: { providerID: "kind://docker/a/a-control-plane" },
    status: { nodeInfo: { ...NODE_INFO, swap: { capacity: 1 } } },
  } as unknown as KubeObject;
}

// A Node with the claims of a case, as the patch leaves it.
function claiming(claims: Claims): KubeObject {
  return kindNode(
    Object.fromEntries(
      Object.entries(claimsPatch(claims).metadata.annotations).filter(
        (entry): entry is [string, string] => entry[1] !== null,
      ),
    ),
  );
}

const [made] = ofKind(fixtureSet("without-topology"), "Machine");

describe("the objects of the way to a Node (SPEC-0023, D1 to D3)", () => {
  it("make a Machine whose every field of the proof is that of the Node, and that nothing controls", () => {
    const machine = machineOf(kindNode(), made, NODE_MACHINE);

    expect(machine.metadata).toEqual({
      name: "freelens-capi-actions-node",
      namespace: NAMESPACE,
      labels: { "cluster.x-k8s.io/cluster-name": CLUSTER },
    });
    expect(machine.spec?.clusterName).toBe(CLUSTER);
    expect(machine.spec?.providerID).toBe("kind://docker/a/a-control-plane");
    expect(machine.spec?.infrastructureRef).toEqual(made.spec?.infrastructureRef);
    expect(machine.status?.nodeRef).toEqual({ name: "a-control-plane" });
    expect(machine.status?.nodeInfo).toEqual(NODE_INFO);
    expect(machine.status?.phase).toBe(made.status?.phase);
    expect(made.spec?.providerID, "the Machine that it is made from").not.toBe("kind://docker/a/a-control-plane");
  });

  it("make another whose provider ID alone is not that of the Node", () => {
    const [machine, other] = [NODE_MACHINE, OTHER_MACHINE].map((name) => machineOf(kindNode(), made, name));

    expect(other.spec?.providerID).toBe("freelens-capi:////another-node");
    expect({ ...other.spec, providerID: "" }).toEqual({ ...machine.spec, providerID: "" });
    expect(other.status).toEqual(machine.status);
    expect(other.metadata.name).toBe("freelens-capi-actions-other-node");
  });

  it("are a pair for the proof of the extension, or are none, as each case needs", () => {
    const identityOf = (name: string) => machineIdentityOf(machineOf(kindNode(), made, name)) as never;
    const pool = {
      metadata: { name: "freelens-capi-actions-pool", namespace: NAMESPACE },
      spec: { clusterName: CLUSTER },
      ...poolStatusOf(kindNode()),
    };

    // Each field that the proof compares is there, so that no case passes for want of one.
    expect(identityOf(NODE_MACHINE)).toEqual({
      kind: "Machine",
      namespace: NAMESPACE,
      name: "freelens-capi-actions-node",
      cluster: { namespace: NAMESPACE, name: CLUSTER },
      node: "a-control-plane",
      providerID: "kind://docker/a/a-control-plane",
      machineID: "aaaa",
      systemUUID: "bbbb",
    });
    // With the claims of D1, and with none, as D2 has the Node.
    expect(proofOf(identityOf(NODE_MACHINE), nodeFactsOf(claiming(MACHINE_CLAIMS)))).toEqual({ proved: true });
    expect(proofOf(identityOf(NODE_MACHINE), nodeFactsOf(kindNode()))).toEqual({ proved: true });
    expect(proofOf(identityOf(OTHER_MACHINE), nodeFactsOf(kindNode()))).toEqual({
      proved: false,
      differs: "providerID",
    });
    expect(
      proofOf(poolIdentityOf(pool as never, "a-control-plane") as never, nodeFactsOf(claiming(POOL_CLAIMS))),
    ).toEqual({ proved: true });
  });

  it("give the MachinePool one Node, by its name and its uid", () => {
    expect(poolStatusOf(kindNode())).toEqual({
      status: { nodeRefs: [{ apiVersion: "v1", kind: "Node", name: "a-control-plane", uid: "node-uid" }] },
    });
  });

  it("write the five annotations of a Node and no other, each that a case leaves out taken away", () => {
    const own = "cluster.x-k8s.io";

    expect(claimsPatch(MACHINE_CLAIMS).metadata.annotations).toEqual({
      [`${own}/cluster-name`]: CLUSTER,
      [`${own}/cluster-namespace`]: NAMESPACE,
      [`${own}/machine`]: "freelens-capi-actions-node",
      [`${own}/owner-kind`]: "MachineSet",
      [`${own}/owner-name`]: "freelens-capi-actions-owner",
    });
    expect(claimsPatch(POOL_CLAIMS).metadata.annotations).toEqual({
      [`${own}/cluster-name`]: CLUSTER,
      [`${own}/cluster-namespace`]: NAMESPACE,
      [`${own}/machine`]: null,
      [`${own}/owner-kind`]: "MachinePool",
      [`${own}/owner-name`]: "freelens-capi-actions-pool",
    });
    expect(FALSE_CLAIMS.machine).toBe("../../secrets/x");
    expect(Object.values(claimsPatch({}).metadata.annotations)).toEqual([null, null, null, null, null]);
  });

  it("read back the claims that a Node had, an empty one too, so that the end of a case gives them back", () => {
    expect(claimsOf(kindNode())).toEqual({});
    expect(claimsOf(claiming(MACHINE_CLAIMS))).toEqual(MACHINE_CLAIMS);
    expect(claimsOf(kindNode({ "cluster.x-k8s.io/machine": "" }))).toEqual({ machine: "" });
  });
});

describe("the identity that may read no Node (SPEC-0023, D2)", () => {
  const [account, role, binding] = noNodesObjects() as {
    kind: string;
    metadata: { name: string; namespace?: string };
    rules: { apiGroups: string[]; resources: string[]; verbs: string[]; resourceNames?: string[] }[];
    roleRef: object;
    subjects: object[];
  }[];

  it("is a ServiceAccount of the namespace of the session, bound over the whole cluster to a role of its own", () => {
    expect([account.kind, account.metadata]).toEqual(["ServiceAccount", { name: NO_NODES, namespace: NAMESPACE }]);
    expect([role.kind, role.metadata]).toEqual(["ClusterRole", { name: NO_NODES }]);
    expect(binding.kind).toBe("ClusterRoleBinding");
    expect(binding.roleRef).toEqual({ apiGroup: "rbac.authorization.k8s.io", kind: "ClusterRole", name: NO_NODES });
    expect(binding.subjects).toEqual([{ kind: "ServiceAccount", name: NO_NODES, namespace: NAMESPACE }]);
    expect(NO_NODES_USER).toBe("system:serviceaccount:freelens-capi-actions:freelens-capi-no-nodes");
  });

  it("reads what the page of the Machines reads, only reads, and has no rule that a Node or a Secret falls under", () => {
    const reads = (group: string, resource: string) =>
      role.rules.some((rule) => rule.apiGroups.includes(group) && rule.resources.includes(resource));

    for (const { group, plural } of MACHINES_PAGE_KINDS) expect(reads(group, plural), plural).toBe(true);
    for (const plural of ["namespaces", "pods", "events"]) expect(reads("", plural), plural).toBe(true);
    expect(role.rules.flatMap((rule) => rule.resources).filter((each) => /^(nodes|secrets|\*)/.test(each))).toEqual([]);
    expect(role.rules.flatMap((rule) => rule.apiGroups)).not.toContain("*");
    for (const rule of role.rules) expect(rule.verbs).toEqual(["get", "list", "watch"]);
  });
});

describe("the kubeconfig of a workload cluster added by hand (SPEC-0023, R2)", () => {
  const printed = {
    kind: "Config",
    apiVersion: "v1",
    clusters: [
      { name: "another", cluster: { server: "https://another" } },
      { name: "md", cluster: { server: "https://172.18.0.4:6443", "certificate-authority-data": "authority" } },
    ],
    users: [
      { name: "another", user: { token: "another" } },
      { name: "md-admin", user: { "client-key-data": "key" } },
    ],
    contexts: [
      { name: "another", context: { cluster: "another", user: "another" } },
      { name: "md-admin@md", context: { cluster: "md", user: "md-admin" } },
    ],
    "current-context": "md-admin@md",
  };

  it("keeps the cluster and the user of the current context alone, under the one name of the entry", () => {
    expect(JSON.parse(kubeconfigNamed(JSON.stringify(printed), "by-hand"))).toEqual({
      apiVersion: "v1",
      kind: "Config",
      clusters: [
        { name: "by-hand", cluster: { server: "https://172.18.0.4:6443", "certificate-authority-data": "authority" } },
      ],
      users: [{ name: "by-hand", user: { "client-key-data": "key" } }],
      contexts: [{ name: "by-hand", context: { cluster: "by-hand", user: "by-hand" } }],
      "current-context": "by-hand",
    });
  });

  it("refuses one with no usable context, with no part of the file in its words", () => {
    const refused = () => kubeconfigNamed(JSON.stringify({ ...printed, "current-context": "gone" }), "by-hand");

    expect(refused).toThrow(/^The kubeconfig has no usable current context$/);
  });
});

describe("the GETs of the search in the log of the main process (SPEC-0023, D1, D2)", () => {
  const PROXY = "https://127.0.0.1:41234";
  const line = (method: string, address: string) =>
    `freelens:dev: \u001b[34mdebug\u001b[39m:   [JSON-API] request ${method} ${address} \u001b[33m{ status: 200, bodyLength: 9 }\u001b[39m +2ms\n`;
  const MACHINE = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machines/md-0";
  const POOL = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinepools/mp-0";

  it("are those of one Node, Machine or MachinePool by its name, each with its cluster, in their order", () => {
    const log = [
      line("GET", `${PROXY}/first/api/v1/nodes/worker-0`),
      line("GET", `${PROXY}/second/api/v1/nodes/worker-0`),
      line("GET", `${PROXY}/first${MACHINE}`),
      line("GET", `${PROXY}/first${POOL}`),
    ].join("");

    expect(getsByName(log)).toEqual([
      { cluster: "first", path: "/api/v1/nodes/worker-0" },
      { cluster: "second", path: "/api/v1/nodes/worker-0" },
      { cluster: "first", path: MACHINE },
      { cluster: "first", path: POOL },
    ]);
    expect(nodePath("worker-0")).toBe("/api/v1/nodes/worker-0");
    expect(ownerPath("Machine", "default", "md-0")).toBe(MACHINE);
    expect(ownerPath("MachinePool", "default", "mp-0")).toBe(POOL);
  });

  it.each([
    ["a list", "GET", `${PROXY}/first/api/v1/nodes`],
    ["a part of a Node", "GET", `${PROXY}/first/api/v1/nodes/worker-0/proxy`],
    ["a GET with a query", "GET", `${PROXY}/first/api/v1/nodes/worker-0?watch=1`],
    ["a POST", "POST", `${PROXY}/first/api/v1/nodes/worker-0`],
    ["another kind", "GET", `${PROXY}/first/api/v1/namespaces/default/secrets/a-kubeconfig`],
    ["another group", "GET", `${PROXY}/first/apis/metrics.k8s.io/v1beta1/nodes/worker-0`],
    ["a list of Machines", "GET", `${PROXY}/first/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machines`],
    ["an address that is none", "GET", "nowhere"],
  ])("are not %s", (_what, method, address) => {
    expect(getsByName(line(method, address))).toEqual([]);
    expect(logsRequests(line(method, address))).toBe(true);
  });

  it("are not a line that is still being written, nor one with no request, which is no sign of the level debug", () => {
    const whole = line("GET", `${PROXY}/first/api/v1/nodes/worker-0`);

    expect(getsByName(whole.slice(0, whole.indexOf("-0") + 1))).toEqual([]);
    expect(logsRequests("info: the window opened /api/v1/nodes/worker-0\n")).toBe(false);
    expect(logsRequests("")).toBe(false);
  });
});

describe("the sentences of the line (SPEC-0023, D2)", () => {
  it("are all there, in their order, or each is named", () => {
    const said = "None has it. One has another. Connect it.";

    expect(sentenceProblems(said, ["None has it.", "One has another.", "Connect it."])).toEqual([]);
    expect(sentenceProblems(said, ["One has another.", "None has it."])).toEqual([
      `"None has it." is not in its place in "${said}"`,
    ]);
    expect(sentenceProblems(said, ["Nobody.", "Connect it."])).toEqual([`"Nobody." is not in its place in "${said}"`]);
  });
});

describe("the calls of the cases in the two sessions (SPEC-0023, Tests)", () => {
  const callsIn = (file: string, call: string, last: string) => {
    const text = readFileSync(`integration/__tests__/${file}`, "utf8");

    return { calls: text.split(`  ${call}(`).length - 1, before: text.indexOf(`  ${call}(`) < text.indexOf(last) };
  };

  it("stand once in each, before the check of Safety, which reads their requests too", () => {
    const once = { calls: 1, before: true };

    expect(callsIn("actions.tests.ts", "nodeVisitCases", '  it("sends no request that is no GET')).toEqual(once);
    expect(callsIn("actions-real.tests.ts", "nodeVisitRealCases", '  it("sends no request that is no GET')).toEqual(
      once,
    );
  });
});
