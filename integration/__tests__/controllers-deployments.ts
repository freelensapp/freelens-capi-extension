/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The Deployments that the session of the controllers makes on the cluster of the definitions (SPEC-0006, P21), and
// that cases of the restricted session make too, as pure data and functions, which their unit test checks with no
// cluster: three Deployments that pull no image, in a namespace of their own that no state holds. Kubernetes writes
// their status itself, so the session reads it through the scripts before it reads a view, and fails there when it is
// not the one that SPEC-0006, H20 found:
//
// - one of `cluster-api`, of one replica whose Pod no node takes, by a node selector that no node of the cluster
//   carries: `Available` `False`, with the reason `MinimumReplicasUnavailable`, and one unavailable replica;
// - one of `bootstrap-kubeadm`, scaled to none: `Available` `True`, and no available replica in its status, which the
//   rule of SPEC-0006, P10 reads Not available, since no replica runs;
// - one with no label of a provider, which no view may receive (P3).
//
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

// The namespace of the Deployments: a namespace of the scripts, which `applyObjects` and `removeObjects` accept.
export const CONTROLLERS_NAMESPACE = "freelens-capi-controllers";

export const PROVIDER_LABEL = "cluster.x-k8s.io/provider";

export const CORE_DEPLOYMENT = "capi-controller-manager";
export const BOOTSTRAP_DEPLOYMENT = "capi-kubeadm-bootstrap-controller-manager";
export const UNLABELLED_DEPLOYMENT = "freelens-capi-unlabelled";

// The label of every object of a session, by which it finds them: its value is the name of the session.
const SESSION_LABEL = "test-environment.freelens.app/session";

// A node selector that no node of a kind cluster carries, so that the Pod of the Deployment is never scheduled and
// pulls no image.
const NO_NODE = { "test-environment.freelens.app/no-such-node": "true" };

// A Deployment of a provider, or of none, that runs no Pod: of the session of the controllers unless another, as that of
// the providers (SPEC-0016, "The objects of the session"), gives its namespace and its name.
export function controllerDeployment(
  name: string,
  provider: string | undefined,
  replicas: number,
  { namespace = CONTROLLERS_NAMESPACE, session = "controllers" } = {},
): KubeObject {
  const selector = { "test-environment.freelens.app/controller": name };

  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name,
      namespace,
      labels: { [SESSION_LABEL]: session, ...(provider === undefined ? {} : { [PROVIDER_LABEL]: provider }) },
    },
    spec: {
      replicas,
      selector: { matchLabels: selector },
      template: {
        metadata: { labels: selector },
        spec: {
          nodeSelector: NO_NODE,
          containers: [{ name: "controller", image: "registry.k8s.io/pause:3.10" }],
        },
      },
    },
  } as unknown as KubeObject;
}

// The three Deployments, in the order in which the session makes them.
export function controllerDeployments(): KubeObject[] {
  return [
    controllerDeployment(CORE_DEPLOYMENT, "cluster-api", 1),
    controllerDeployment(BOOTSTRAP_DEPLOYMENT, "bootstrap-kubeadm", 0),
    controllerDeployment(UNLABELLED_DEPLOYMENT, undefined, 0),
  ];
}

interface DeploymentStatus {
  readonly metadata?: { readonly name?: string };
  readonly status?: {
    readonly availableReplicas?: number;
    readonly unavailableReplicas?: number;
    readonly conditions?: readonly { readonly type?: string; readonly status?: string; readonly reason?: string }[];
  };
}

function availableOf(item: DeploymentStatus) {
  return item.status?.conditions?.find((condition) => condition.type === "Available");
}

// What differs from what SPEC-0006, H20 found in the status that the cluster wrote on the Deployments, from the list
// that kubectl prints as JSON; none when the cluster wrote what the session expects of each.
export function statusProblems(printed: string): string[] {
  const items = (JSON.parse(printed) as { items?: DeploymentStatus[] }).items ?? [];
  const named = (name: string) => items.find((item) => item.metadata?.name === name);
  const core = named(CORE_DEPLOYMENT);
  const bootstrap = named(BOOTSTRAP_DEPLOYMENT);
  const problems: string[] = [];

  if (core === undefined) problems.push(`no Deployment ${CORE_DEPLOYMENT}`);
  else {
    const available = availableOf(core);

    if (available?.status !== "False" || available.reason !== "MinimumReplicasUnavailable") {
      problems.push(
        `${CORE_DEPLOYMENT} writes Available ${available?.status ?? "none"} ${available?.reason ?? ""}, not False MinimumReplicasUnavailable`,
      );
    }
  }
  if (bootstrap === undefined) problems.push(`no Deployment ${BOOTSTRAP_DEPLOYMENT}`);
  else {
    const available = availableOf(bootstrap);

    if (available?.status !== "True") {
      problems.push(`${BOOTSTRAP_DEPLOYMENT} writes Available ${available?.status ?? "none"}, not True`);
    }
    if ((bootstrap.status?.availableReplicas ?? 0) !== 0) {
      problems.push(
        `${BOOTSTRAP_DEPLOYMENT} writes ${bootstrap.status?.availableReplicas} available replicas, not none`,
      );
    }
  }
  return problems;
}

// The status that the scale of the Deployment of `cluster-api` to none gives it (step 4): `Available` `True` and no
// available replica; what differs, from the list that kubectl prints as JSON.
export function scaledDownProblems(printed: string): string[] {
  const core = ((JSON.parse(printed) as { items?: DeploymentStatus[] }).items ?? []).find(
    (item) => item.metadata?.name === CORE_DEPLOYMENT,
  );
  const available = core === undefined ? undefined : availableOf(core);

  return available?.status === "True" && (core?.status?.availableReplicas ?? 0) === 0
    ? []
    : [
        `${CORE_DEPLOYMENT} writes Available ${available?.status ?? "none"} with ${core?.status?.availableReplicas ?? 0} available replicas`,
      ];
}

// A request of the renderer, as the session records it.
interface Request {
  readonly method: string;
  readonly url: string;
}

// The requests for Deployments that the renderer sent, the lists and the watches, each with whether it carries the
// selector of the label of a provider (SPEC-0006, H15, "Safety"); the watches are those with `watch` in their query.
export function deploymentRequests(requests: readonly Request[]): {
  readonly lists: readonly string[];
  readonly watches: readonly string[];
  readonly withoutSelector: readonly string[];
} {
  const deployments = requests.filter((request) => {
    if (!URL.canParse(request.url)) return false;

    const { pathname } = new URL(request.url);

    return /\/apis\/apps\/v1\/(?:namespaces\/[^/]+\/)?deployments$/.test(pathname);
  });
  const urls = deployments.map((request) => new URL(request.url));

  return {
    lists: urls.filter((url) => !url.searchParams.has("watch")).map((url) => url.href),
    watches: urls.filter((url) => url.searchParams.has("watch")).map((url) => url.href),
    withoutSelector: urls
      .filter((url) => url.searchParams.get("labelSelector") !== PROVIDER_LABEL)
      .map((url) => url.href),
  };
}

// The cause Controller not available as the tooltip of a cell of state words it (SPEC-0006, P20): `Stale: `, the cause
// with its provider and its reason, then `, since ` and the time at which it began, and, from a read that the host does
// not follow, `, read once at `, the time of that read and `, not followed`.
export interface StaleCause {
  readonly words: string;
  readonly since: string | undefined;
  readonly readOnce: string | undefined;
}

const STALE = "Stale: ";
const SINCE = ", since ";
const READ_ONCE = ", read once at ";

// The cause Controller not available that a line of a tooltip says, or undefined when no line says it.
export function staleCauseOf(lines: readonly string[]): StaleCause | undefined {
  const line = lines.find((each) => each.startsWith(`${STALE}Controller not available`));

  if (line === undefined) return undefined;

  let text = line.slice(STALE.length);
  let readOnce: string | undefined;
  const once = text.indexOf(READ_ONCE);

  if (once >= 0) {
    readOnce = text.slice(once + READ_ONCE.length).replace(/, not followed$/, "");
    text = text.slice(0, once);
  }

  const since = text.indexOf(SINCE);

  return since < 0
    ? { words: text, since: undefined, readOnce }
    : { words: text.slice(0, since), since: text.slice(since + SINCE.length), readOnce };
}

// Whether the cause in the details, the mark, the cause with its provider and its reason, ` since `, the time and how
// long it has lasted, with the link to the provider after them (`capi-details-stale`; SPEC-0016, P14), says the words
// and the time of a cause that a tooltip says.
export function detailsSay(text: string, cause: StaleCause): boolean {
  return cause.since !== undefined && text.includes(`${cause.words} since ${cause.since}, `);
}

// A row of the tree as the session reads it: the identity of its node, the word stale, and its `aria-expanded`.
interface TreeRowState {
  readonly id: string;
  readonly stale: boolean;
  readonly expanded: string | null;
}

// What differs from a tree that opens with the nodes of the objects that the marks make stale expanded (SPEC-0006,
// P21, step 3; SPEC-0005, P13): each stale node of the whole tree, every node expanded, that the rows at its opening do
// not show, and each stale node that they show collapsed.
export function hiddenStaleProblems(atFirst: readonly TreeRowState[], every: readonly TreeRowState[]): string[] {
  const shown = new Set(atFirst.map((row) => row.id));

  return [
    ...every
      .filter((row) => row.stale && !shown.has(row.id))
      .map((row) => `${row.id} is stale, and not shown as the tree opens`),
    ...atFirst
      .filter((row) => row.stale && row.expanded === "false")
      .map((row) => `${row.id} is stale, and collapsed as the tree opens`),
  ];
}
