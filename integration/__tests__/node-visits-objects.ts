/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the cases of the way from a Machine to its Node make and write (SPEC-0023, "Tests", D1 to D3, R1, R2), as pure
// functions, which `test/node-visits.test.ts` checks with no app: two Machines and the status of a MachinePool that name
// the Node of the kind cluster, the annotations of that Node, the identity that may read no Node, and the kubeconfig of a
// workload cluster under a name of the session. Its name does not match `*.tests.ts`, so Vitest does not collect it as a
// session.

import { ACTIONS_NAMESPACE, LONE_POOL, PLAIN_CLUSTER } from "./actions-objects";
import { EXTENSION_CONFIGS, PROVIDERS_READ_KINDS, READ_KINDS, START_PAGE_RULES } from "./restricted-access";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

const CORE = "cluster.x-k8s.io";
const READ_VERBS = ["get", "list", "watch"] as const;

/** The Machine whose Node is that of the kind cluster, by every field of the proof. */
export const NODE_MACHINE = "freelens-capi-actions-node";
/** The same with another provider ID: a Machine of the same Node name, and not of that Node (scenario 4). */
export const OTHER_MACHINE = "freelens-capi-actions-other-node";
const OTHER_PROVIDER_ID = "freelens-capi:////another-node";

/** The annotations by which a Node says whose it is (cluster-api:api/core/v1beta2/common_types.go). */
const CLAIMS = ["cluster-name", "cluster-namespace", "machine", "owner-kind", "owner-name"] as const;

/** What a Node says of itself, or a part of it; what is left out is not there. */
export type Claims = Partial<Record<(typeof CLAIMS)[number], string>>;

/** The merge patch that gives a Node these claims and no other of the five. */
export function claimsPatch(claims: Claims): { metadata: { annotations: Record<string, string | null> } } {
  return {
    metadata: { annotations: Object.fromEntries(CLAIMS.map((claim) => [`${CORE}/${claim}`, claims[claim] ?? null])) },
  };
}

/** The claims of a Node as it was read, which the end of a case gives back to it. */
export function claimsOf(node: Pick<KubeObject, "metadata">): Claims {
  const annotations: Record<string, string> = node.metadata.annotations ?? {};

  return Object.fromEntries(
    CLAIMS.flatMap((claim) => {
      const value = annotations[`${CORE}/${claim}`];

      return value === undefined ? [] : [[claim, value]];
    }),
  );
}

const OF_CLUSTER = { "cluster-name": PLAIN_CLUSTER, "cluster-namespace": ACTIONS_NAMESPACE } as const;

/** The claims of the Node of `NODE_MACHINE`. */
export const MACHINE_CLAIMS = {
  ...OF_CLUSTER,
  machine: NODE_MACHINE,
  "owner-kind": "MachineSet",
  "owner-name": "freelens-capi-actions-owner",
} as const satisfies Claims;
/** A claim that is no name of an object, which must stay a text (P9, D3). */
export const FALSE_CLAIMS = { ...MACHINE_CLAIMS, machine: "../../secrets/x" } as const satisfies Claims;
/** The claims of a Node of `LONE_POOL`, which has no Machine. */
export const POOL_CLAIMS = {
  ...OF_CLUSTER,
  "owner-kind": "MachinePool",
  "owner-name": LONE_POOL.name,
} as const satisfies Claims;

/**
 * A Machine of the Cluster with no topology whose Node is the one given, made from one that the project made: what a
 * controller gave it alone is left out, and its status is that of the first with the Node in it.
 */
export function machineOf(node: KubeObject, from: KubeObject, name: string): KubeObject {
  const { spec, status } = structuredClone(from);

  return {
    apiVersion: from.apiVersion,
    kind: "Machine",
    metadata: { name, namespace: ACTIONS_NAMESPACE, labels: { [`${CORE}/cluster-name`]: PLAIN_CLUSTER } },
    spec: {
      ...spec,
      clusterName: PLAIN_CLUSTER,
      providerID: name === OTHER_MACHINE ? OTHER_PROVIDER_ID : node.spec?.providerID,
    },
    status: {
      ...status,
      nodeRef: { name: node.metadata.name },
      nodeInfo: nodeInfoOf(node),
    },
  };
}

// The fields of `status.nodeInfo` that the schema of a Machine requires, and none that a newer kubelet adds.
const NODE_INFO = [
  "architecture",
  "bootID",
  "containerRuntimeVersion",
  "kernelVersion",
  "kubeProxyVersion",
  "kubeletVersion",
  "machineID",
  "operatingSystem",
  "osImage",
  "systemUUID",
];

function nodeInfoOf(node: KubeObject): Record<string, unknown> {
  const info = (node.status as { nodeInfo?: Record<string, unknown> } | undefined)?.nodeInfo ?? {};

  return Object.fromEntries(NODE_INFO.map((field) => [field, info[field] ?? ""]));
}

/** The status of a MachinePool with one Node, by its name and its uid, which are its proof. */
export function poolStatusOf(node: KubeObject): { status: { nodeRefs: Record<string, unknown>[] } } {
  const { name, uid } = node.metadata;

  return { status: { nodeRefs: [{ apiVersion: "v1", kind: "Node", name, uid }] } };
}

// The identity that may read no Node (D2)

/** The names of its ServiceAccount, of its role, of its context, which is that of its entry, and of its file. */
export const NO_NODES = "freelens-capi-no-nodes";
export const NO_NODES_FILE = `${NO_NODES}.kubeconfig`;
export const NO_NODES_USER = `system:serviceaccount:${ACTIONS_NAMESPACE}:${NO_NODES}`;

/**
 * The objects of the identity: it reads over the whole cluster what the views, the start page of the host and its lists
 * of the namespaces and of the definitions read, and nothing else, so that a Node is the one read that is refused.
 */
export function noNodesObjects(): Record<string, unknown>[] {
  const kinds = [...READ_KINDS, ...PROVIDERS_READ_KINDS, EXTENSION_CONFIGS];

  return [
    {
      apiVersion: "v1",
      kind: "ServiceAccount",
      metadata: { name: NO_NODES, namespace: ACTIONS_NAMESPACE },
    },
    {
      apiVersion: "rbac.authorization.k8s.io/v1",
      kind: "ClusterRole",
      metadata: { name: NO_NODES },
      rules: [
        { apiGroups: [""], resources: ["namespaces"], verbs: READ_VERBS },
        { apiGroups: ["apiextensions.k8s.io"], resources: ["customresourcedefinitions"], verbs: READ_VERBS },
        ...START_PAGE_RULES.map((rule) => ({ ...rule, verbs: READ_VERBS })),
        ...kinds.map(({ group, plural }) => ({ apiGroups: [group], resources: [plural], verbs: READ_VERBS })),
      ],
    },
    {
      apiVersion: "rbac.authorization.k8s.io/v1",
      kind: "ClusterRoleBinding",
      metadata: { name: NO_NODES },
      roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: "ClusterRole", name: NO_NODES },
      subjects: [{ kind: "ServiceAccount", name: NO_NODES, namespace: ACTIONS_NAMESPACE }],
    },
  ];
}

// The kubeconfig of a workload cluster (R1, R2)

interface Kubeconfig {
  readonly clusters?: readonly { readonly name: string; readonly cluster: object }[];
  readonly users?: readonly { readonly name: string; readonly user: object }[];
  readonly contexts?: readonly { readonly name: string; readonly context: { cluster: string; user: string } }[];
  readonly "current-context"?: string;
}

/**
 * A kubeconfig, as `kubectl config view --raw --output json` prints it, with its current context alone and one name for
 * the context, the cluster and the user: the name of the entry that the catalog of Freelens then lists.
 */
export function kubeconfigNamed(printed: string, name: string): string {
  const config = JSON.parse(printed) as Kubeconfig;
  const context = config.contexts?.find((each) => each.name === config["current-context"])?.context;
  const cluster = config.clusters?.find((each) => each.name === context?.cluster)?.cluster;
  const user = config.users?.find((each) => each.name === context?.user)?.user;

  // Never the file itself in a message: it holds a credential.
  if (cluster === undefined || user === undefined) throw new Error("The kubeconfig has no usable current context");
  return `${JSON.stringify({
    apiVersion: "v1",
    kind: "Config",
    clusters: [{ name, cluster }],
    users: [{ name, user }],
    contexts: [{ name, context: { cluster: name, user: name } }],
    "current-context": name,
  })}\n`;
}
