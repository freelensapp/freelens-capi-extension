/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the cases of the way from a Machine to its Node decide from what they read (SPEC-0023, "Tests", D1 to D3, R1, R2),
// with no app, which `test/node-visits.test.ts` checks: the GETs of one object by its name that the main process sent,
// from its log, and the words of the line under the button, written by hand and never taken from the code under test. Its
// name does not match `*.tests.ts`, so Vitest does not collect it as a session.

/** A GET of one Node, Machine or MachinePool that the main process sent, by the id of its cluster and its path. */
export interface SentGet {
  readonly cluster: string;
  readonly path: string;
}

// The colors that the console of the host gives its lines.
const ANSI = /\u001b\[[0-9;]*m/g;
// A request in the log of the main process, which writes it at the level debug alone, once it is answered
// (freelens:packages/utility-features/json-api/src/json-api.ts:502).
const REQUEST = /\[JSON-API\] request (\S+) (\S+)/;
// The address of a request that main sends for a frame: that of the proxy of the host, the id of the cluster, and the
// path in its API (freelens:packages/core/src/main/cluster/freelens-proxy-cluster-url.injectable.ts:17). What main asks by
// `forCluster` goes under `/api-kube` instead, with the cluster in a header, and is not of the search.
const ONE_OBJECT =
  /^\/([^/]+)(\/(?:api\/v1\/nodes\/[^/]+|apis\/cluster\.x-k8s\.io\/[^/]+\/namespaces\/[^/]+\/machine(?:pool)?s\/[^/]+))$/;

// The requests of the log, a line that is still being written left out.
function requestsIn(log: string): { method: string; address: string }[] {
  return log
    .split("\n")
    .slice(0, -1)
    .flatMap((line) => {
      const [, method, address] = REQUEST.exec(line.replaceAll(ANSI, "")) ?? [];

      return method === undefined || address === undefined ? [] : [{ method, address }];
    });
}

/** Whether the log holds any request at all: with none, Freelens was started at another level than debug. */
export function logsRequests(log: string): boolean {
  return requestsIn(log).length > 0;
}

/** The GETs of the search in a part of the log of the main process, in their order. */
export function getsByName(log: string): SentGet[] {
  return requestsIn(log).flatMap(({ method, address }) => {
    if (method !== "GET" || !URL.canParse(address)) return [];

    const { pathname, search } = new URL(address);
    const [, cluster, path] = ONE_OBJECT.exec(pathname) ?? [];

    return cluster === undefined || path === undefined || search !== "" ? [] : [{ cluster, path }];
  });
}

export const nodePath = (name: string): string => `/api/v1/nodes/${name}`;

export function ownerPath(kind: "Machine" | "MachinePool", namespace: string, name: string): string {
  return `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/${kind.toLowerCase()}s/${name}`;
}

/** The sentences that a line should say, in their order, and does not, or says before the one that comes first. */
export function sentenceProblems(line: string, sentences: readonly string[]): string[] {
  let from = 0;

  return sentences.flatMap((sentence) => {
    const at = line.indexOf(sentence, from);

    if (at === -1) return [`"${sentence}" is not in its place in "${line}"`];
    from = at + sentence.length;
    return [];
  });
}

/** The words of "What the line says" that the cases read, by hand. */
export const SAID = {
  noneAnswered: "No cluster that answered has this Node.",
  otherProvider: (entry: string, node: string) =>
    `${entry} has a Node ${node}, but not the one of this Machine: its provider ID differs.`,
  refused: (entry: string, node: string, user: string) =>
    `${entry} could not say: nodes "${node}" is forbidden: User "${user}" cannot get resource "nodes" in API group "" at the cluster scope`,
  advice: (cluster: string) => `Connect the workload cluster ${cluster}, or add it to Freelens, then try again.`,
  toConnect: (entry: string) =>
    `${entry} is not connected. Freelens connects it, then opens the Node. Nothing is changed in either cluster.`,
} as const;
