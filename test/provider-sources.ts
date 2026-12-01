// What the read of the providers holds, as plain data, for the unit cases of the context and of the views (SPEC-0006,
// P3, P20): its sources, each in the state that a case gives it, and the Deployments and the objects of the operator
// that a case writes, as the cluster writes their status (H20).

import { PROVIDER_LABEL } from "../src/common/views/providers";

import type { KubeObjectData } from "../src/common/status/index";
import type { ProviderSource, ProvidersObjects, SourceCover } from "../src/common/views/providers";
import type { ReadFailure } from "../src/common/views/read-state";

const DESCRIPTORS: Readonly<
  Record<string, Omit<ProviderSource, "key" | "state" | "items" | "cover" | "failures" | "notFollowed" | "readAt">>
> = {
  deployments: {
    kind: "Deployment",
    noun: "Deployments of the providers",
    resource: "deployments",
    group: "apps",
    feeds: "deployments",
  },
  CoreProvider: {
    kind: "CoreProvider",
    noun: "CoreProviders",
    resource: "coreproviders",
    group: "operator.cluster.x-k8s.io",
    feeds: "controllers",
  },
  InfrastructureProvider: {
    kind: "InfrastructureProvider",
    noun: "InfrastructureProviders",
    resource: "infrastructureproviders",
    group: "operator.cluster.x-k8s.io",
    feeds: "controllers",
  },
};

export interface SourceOptions {
  readonly state?: ProviderSource["state"];
  readonly cover?: SourceCover;
  readonly failures?: readonly ReadFailure[];
  readonly notFollowed?: boolean;
  readonly readAt?: number;
}

// A source of the read: the Deployments, or a kind of the operator by its kind, read over the whole cluster unless the
// case says otherwise.
export function source(
  which: "deployments" | "CoreProvider" | "InfrastructureProvider",
  items: readonly KubeObjectData[],
  options: SourceOptions = {},
): ProviderSource {
  const state = options.state ?? "read";

  return {
    ...DESCRIPTORS[which],
    key: `/providers/${which}`,
    state,
    items: state === "read" ? items : [],
    cover: state === "pending" ? undefined : (options.cover ?? { over: "cluster" }),
    failures: options.failures ?? [],
    notFollowed: options.notFollowed ?? false,
    readAt: state === "pending" ? undefined : (options.readAt ?? 1_000),
  };
}

export function providersOf(...sources: readonly ProviderSource[]): ProvidersObjects {
  return { sources };
}

// The read of a cluster whose Deployments of the providers were read with none not available, and whose cluster
// serves no kind of the operator: every controller that it does not name is not known.
export const READ_NO_DEPLOYMENT: ProvidersObjects = providersOf(source("deployments", []));

export const REFUSAL: ReadFailure = {
  refused: true,
  message:
    'deployments.apps is forbidden: User "reader" cannot list resource "deployments" in API group "apps" at the cluster scope',
};

// A Deployment of a provider, in the status that the cluster writes: `Available` with its status, `Unknown` among them,
// its reason and its transition, and the count of its available replicas, which an absent count leaves out (H20).
export function providerDeployment(
  name: string,
  namespace: string,
  provider: string | undefined,
  available: "True" | "False" | "Unknown" | undefined,
  options: { availableReplicas?: number; reason?: string; since?: string; resourceVersion?: string } = {},
): KubeObjectData {
  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name,
      namespace,
      uid: `uid-${namespace}-${name}`,
      resourceVersion: options.resourceVersion ?? "1",
      labels: provider === undefined ? {} : { [PROVIDER_LABEL]: provider },
    },
    status: {
      ...(options.availableReplicas === undefined ? {} : { availableReplicas: options.availableReplicas }),
      ...(available === undefined
        ? {}
        : {
            conditions: [
              {
                type: "Available",
                status: available,
                reason:
                  options.reason ?? (available === "True" ? "MinimumReplicasAvailable" : "MinimumReplicasUnavailable"),
                lastTransitionTime: options.since ?? "2026-12-01T09:00:00Z",
              },
            ],
          }),
    },
  } as KubeObjectData;
}

// An object of a kind of the operator, with its `Ready` (SPEC-0003, P24).
export function operatorObject(
  kind: string,
  name: string,
  namespace: string,
  ready: string,
  reason = "R",
): KubeObjectData {
  return {
    apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
    kind,
    metadata: { name, namespace, uid: `${kind}-${name}`, resourceVersion: "1" },
    status: {
      conditions: [{ type: "Ready", status: ready, reason, message: "", lastTransitionTime: "2025-12-31T23:00:00Z" }],
    },
  } as KubeObjectData;
}

// The stores of the extension's own class that a view builds itself, without those of the read of the providers, which
// every view holds while it is mounted, and which the module of the read builds and keeps (SPEC-0006, P20): the
// Deployments of the providers and the kinds of the operator.
export function withoutProvidersRead<T>(stores: readonly T[]): T[] {
  return stores.filter((store) => {
    const base = (store as { readonly api?: { readonly apiBase?: string } }).api?.apiBase ?? "";

    return base !== "/apis/apps/v1/deployments" && !base.startsWith("/apis/operator.cluster.x-k8s.io/");
  });
}
