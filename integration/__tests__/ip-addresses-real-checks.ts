/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the IP addresses and of the runtime extensions on the real project makes, and what it compares
// (SPEC-0015, P16): the objects that the scripts apply, and pure functions that give the problems in words, nothing when
// what was read holds, so that their unit test sees each of them fail. What a row and the details must show is worked out
// from the object that kubectl reads, by the rules of the spec and not by the functions of the views, but for the message
// of a discovery, which has one cut in the code. Its name does not match `*.tests.ts`, so Vitest does not collect it as a
// session.

import { shownMessage } from "../../src/common/status/shown-message";
import { neverShownProblems, sectionProblems } from "./ip-addresses-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadDetailsSections, ReadIPAddressRow } from "./ip-addresses-page";
import type { ReadExtensionConfigRow } from "./runtime-extensions-page";

/** The namespace of the session, which holds no Cluster and which its end deletes. */
export const REAL_NAMESPACE = "freelens-capi-ip-addresses-real";

/** The pool of one address, of the kind of the IPAM provider that has a namespace. */
export const REAL_POOL = "freelens-capi-one-address";
export const REAL_POOL_KIND = "InClusterIPPool";

/** The claim that gets the address, and the one that waits until the first is deleted. */
export const FIRST_CLAIM = "freelens-capi-first";
export const SECOND_CLAIM = "freelens-capi-second";

/** The ExtensionConfig of the test extension, and the one whose service is not there. */
export const REAL_EXTENSION = "freelens-capi-real";
export const GONE_EXTENSION = "freelens-capi-real-gone";

const IPAM_GROUP = "ipam.cluster.x-k8s.io";
const EXTENSION_VERSION = "runtime.cluster.x-k8s.io/v1beta2";

// The label that Kubernetes gives every namespace, its name.
const NAMESPACE_NAME = "kubernetes.io/metadata.name";

// The annotation that names the Secret from which the controller copies the CA of an ExtensionConfig (fact 8), and the
// Secret of the certificate of the test extension, in its own namespace.
const INJECT_CA = "runtime.cluster.x-k8s.io/inject-ca-from-secret";
const TEST_EXTENSION_NAMESPACE = "test-extension-system";
const TEST_EXTENSION_SERVICE = "test-extension-webhook-service";

// The markers of the fixtures (P15), in a value and in a path that no view may show.
const HIDDEN_SETTING = "never-shown-setting";
const HIDDEN_PATH = "/never-shown-path";

/** The pool of one address, with its gateway, in the range that is kept for documentation. */
export function realPool(): KubeObject {
  return {
    // The one version that the session writes by hand: the views take it from the definition of the kind (P4).
    apiVersion: `${IPAM_GROUP}/v1alpha2`,
    kind: REAL_POOL_KIND,
    metadata: { name: REAL_POOL, namespace: REAL_NAMESPACE },
    spec: { addresses: ["192.0.2.10"], prefix: 24, gateway: "192.0.2.1" },
  };
}

/** A claim of the pool that names no Cluster. */
export function realClaim(name: string): KubeObject {
  return {
    apiVersion: `${IPAM_GROUP}/v1beta2`,
    kind: "IPAddressClaim",
    metadata: { name, namespace: REAL_NAMESPACE },
    spec: { poolRef: { apiGroup: IPAM_GROUP, kind: REAL_POOL_KIND, name: REAL_POOL } },
  };
}

// The namespace of the session alone, so that no hook runs for a Cluster of the demo (fact 12).
const ONLY_THE_SESSION = {
  matchExpressions: [{ key: NAMESPACE_NAME, operator: "In", values: [REAL_NAMESPACE] }],
};

/** The ExtensionConfig of the test extension: the annotation of the CA, one setting, the namespace of the session alone. */
export function realExtension(): KubeObject {
  return {
    apiVersion: EXTENSION_VERSION,
    kind: "ExtensionConfig",
    metadata: {
      name: REAL_EXTENSION,
      annotations: { [INJECT_CA]: `${TEST_EXTENSION_NAMESPACE}/${TEST_EXTENSION_SERVICE}-cert` },
    },
    spec: {
      clientConfig: {
        service: { namespace: TEST_EXTENSION_NAMESPACE, name: TEST_EXTENSION_SERVICE, port: 443 },
      },
      namespaceSelector: ONLY_THE_SESSION,
      settings: { extensionConfigName: HIDDEN_SETTING },
    },
  };
}

/** The ExtensionConfig whose service is not there, with a path that no view may show. */
export function goneExtension(): KubeObject {
  return {
    apiVersion: EXTENSION_VERSION,
    kind: "ExtensionConfig",
    metadata: { name: GONE_EXTENSION },
    spec: {
      clientConfig: {
        service: { namespace: REAL_NAMESPACE, name: "freelens-capi-gone", port: 443, path: HIDDEN_PATH },
      },
      namespaceSelector: ONLY_THE_SESSION,
    },
  };
}

interface ReadCondition {
  readonly type: string;
  readonly status: string;
  readonly reason?: string;
  readonly message?: string;
}

function conditionsOf({ status }: KubeObject): readonly ReadCondition[] {
  return (status as { conditions?: ReadCondition[] } | undefined)?.conditions ?? [];
}

// What tells a row from the one expected, field by field, or that the list does not show it.
function rowProblems<Row extends object>(name: string, row: Row | undefined, expected: Row): string[] {
  if (row === undefined) return [`The list does not show ${name}`];
  return (Object.keys(expected) as (keyof Row & string)[]).flatMap((field) => {
    const [shown, right] = [JSON.stringify(row[field]), JSON.stringify(expected[field])];

    return shown === right ? [] : [`The ${field} of ${name} is ${shown}, not ${right}`];
  });
}

/**
 * What tells the row of a claim that waits for the only address of its pool from the claim in kubectl, once the provider
 * took it: the finalizer is all that the provider writes on a claim that it has no address to give.
 */
export function waitingClaimProblems(
  claim: KubeObject,
  address: KubeObject | undefined,
  row: ReadIPAddressRow | undefined,
): string[] {
  const { name, finalizers } = claim.metadata;

  if (((finalizers as readonly string[] | undefined) ?? []).length === 0) return [`The provider did not take ${name}`];
  if (address !== undefined) return [`${name} has an address while the first claim has the only one`];
  return realClaimProblems(claim, undefined, { row });
}

/** What tells the row of a claim, and the sections of its details once read, from the claim and its address in kubectl. */
export function realClaimProblems(
  claim: KubeObject,
  address: KubeObject | undefined,
  shown: { readonly row: ReadIPAddressRow | undefined; readonly details?: ReadDetailsSections },
): string[] {
  const { name } = claim.metadata;
  const { poolRef } = claim.spec as { poolRef: { kind: string; name: string; apiGroup: string } };
  const pool = `${poolRef.kind} ${poolRef.name}`;
  const named = (claim.status as { addressRef?: { name?: string } } | undefined)?.addressRef?.name;
  const given = address?.spec as { address: string; prefix: number; gateway?: string } | undefined;
  const text = given === undefined ? "N/A" : `${given.address}/${given.prefix}`;
  const waits = given === undefined;

  // The two objects that kubectl reads, before what the view shows of them.
  if (named !== address?.metadata.name) {
    return [`kubectl reads ${name} with the address ${named ?? "none"}, and the IPAddress ${address?.metadata.name}`];
  }

  // The provider writes no condition on a claim, so its health rests on its address alone (P16; SPEC-0003, P13).
  const health = waits ? "Unknown" : "Healthy";
  const problems = rowProblems(name, shown.row, {
    name,
    namespace: REAL_NAMESPACE,
    cluster: "N/A",
    machine: "N/A",
    pool,
    address: text,
    activities: [{ word: waits ? "Provisioning" : "Idle", state: "", tone: "info" }],
    health,
    stale: false,
    status: "N/A",
  });

  if (shown.details === undefined) return problems;
  return [
    ...problems,
    ...sectionProblems(`the details of ${name}`, shown.details, {
      metadata: [],
      status: [
        `Health: ${health}`,
        `Rests on: ${waits ? "No address yet" : `IPAddress ${named}`}`,
        ...(waits ? ["Activities: Provisioning", "Waiting for an address"] : ["Activities: Idle"]),
      ],
      place: ["Cluster: N/A", "Machine: N/A"],
      // The status of this kind of pool holds counts alone, so nothing says its health (P16).
      pool: [`Pool: ${pool}`, poolRef.apiGroup, "Health: Unknown"],
      address: waits
        ? ["Address: No address yet"]
        : [
            `IPAddress: ${named}`,
            `Address: ${text}`,
            ...(given.gateway === undefined ? [] : [`Gateway: ${given.gateway}`]),
          ],
      events: [],
    }),
  ];
}

/** Why the discovery of an ExtensionConfig, as kubectl reads it, has not ended as it must: with this status. */
export function discoveryProblems(extension: KubeObject, wanted: "True" | "False"): string[] {
  const { name } = extension.metadata;
  const status = conditionsOf(extension).find(({ type }) => type === "Discovered")?.status ?? "not written";
  const { handlers = [] } = (extension.status ?? {}) as { handlers?: unknown[] };

  if (status !== wanted) return [`kubectl reads Discovered of ${name} as ${status}, not ${wanted}`];
  // A discovery that gave no handler would leave nothing to compare.
  return wanted === "True" && handlers.length === 0 ? [`kubectl reads no handler of ${name}`] : [];
}

interface ReadHandler {
  readonly name: string;
  readonly requestHook: { readonly apiVersion: string; readonly hook: string };
  readonly timeoutSeconds?: number;
  readonly failurePolicy?: string;
}

// Whom the project calls each hook for (P11, 7), in the order of the lines of "Used by"; a hook that none of them names
// has no line.
const USED_BY: readonly (readonly [hooks: readonly string[], words: string])[] = [
  [
    ["GenerateUpgradePlan"],
    "No ClusterClass of the selected namespaces names a handler of this extension for its upgrade plan",
  ],
  [
    ["GeneratePatches", "ValidateTopology", "DiscoverVariables"],
    "Called for the ClusterClasses whose patches name it, which this view does not read",
  ],
  [
    [
      ...["BeforeClusterCreate", "AfterControlPlaneInitialized", "BeforeClusterUpgrade", "BeforeControlPlaneUpgrade"],
      ...["AfterControlPlaneUpgrade", "BeforeWorkersUpgrade", "AfterWorkersUpgrade", "AfterClusterUpgrade"],
      "BeforeClusterDelete",
    ],
    "Called for every Cluster with a managed topology of the namespaces above",
  ],
  [["CanUpdateMachineSet"], "Called for the MachineSets of the namespaces above, to update them in place"],
  [["CanUpdateMachine", "UpdateMachine"], "Called for the Machines of the namespaces above, to update them in place"],
];

const compare = (one: string, other: string) => (one < other ? -1 : one > other ? 1 : 0);

/** What tells the row of an ExtensionConfig, and the sections of its details once read, from the object in kubectl. */
export function realExtensionProblems(
  extension: KubeObject,
  shown: { readonly row: ReadExtensionConfigRow | undefined; readonly details?: ReadDetailsSections },
): string[] {
  const { name, annotations } = extension.metadata;
  const { clientConfig, settings = {} } = extension.spec as {
    clientConfig: {
      service: { namespace: string; name: string; port?: number; path?: string };
      caBundle?: string;
    };
    settings?: Record<string, string>;
  };
  const { service } = clientConfig;
  const conditions = conditionsOf(extension);
  const discovered = conditions.find(({ type }) => type === "Discovered");

  if (discovered === undefined) return [`kubectl reads no Discovered of ${name}`];

  const works = discovered.status === "True";
  const raw = discovered.message ?? "";
  // A message that repeats no path would let the check of the cut pass on nothing.
  const problems =
    !works && neverShownProblems(name, raw).length === 0
      ? [`kubectl reads a message of ${name} that holds nothing to cut: ${raw}`]
      : [];
  const message = shownMessage({ of: "extension-config" }, raw);
  const handlers = [...((extension.status as { handlers?: ReadHandler[] }).handlers ?? [])].sort(
    (one, other) => compare(one.requestHook.hook, other.requestHook.hook) || compare(one.name, other.name),
  );
  const port = service.port ?? 443;
  const health = works ? "Healthy" : "Unhealthy";

  problems.push(
    ...rowProblems(name, shown.row, {
      name,
      namespace: "",
      endpoint: `Service ${service.namespace}/${service.name}:${port}`,
      handlers: String(handlers.length),
      namespaces: "1 selected",
      activities: [{ word: "Idle", state: "", tone: "info" }],
      health,
      stale: false,
      status: works ? "Discovered" : message,
    }),
  );
  if (shown.details === undefined) return problems;

  const secret = annotations?.[INJECT_CA];
  const answered = new Set(handlers.map(({ requestHook }) => requestHook.hook));
  const usedBy = USED_BY.flatMap(([hooks, words]) => {
    const own = hooks.filter((hook) => answered.has(hook));

    return own.length === 0 ? [] : [`${own.join(", ")}: ${words}`];
  });
  const lines = handlers.map(
    ({ name: handler, requestHook, timeoutSeconds = 0, failurePolicy }) =>
      `${handler} | ${requestHook.hook} | ${timeoutSeconds > 0 ? `${timeoutSeconds} s` : "10 s (default)"} | ${failurePolicy ?? "Fail"}`,
  );
  const table = ["Name | Hook | Timeout | Failure policy", ...lines];
  const keys = Object.keys(settings).sort(compare);
  const what = `the details of ${name}`;

  problems.push(
    ...sectionProblems(what, shown.details, {
      metadata: [],
      status: [
        `Health: ${health}`,
        `Rests on: Discovered: ${discovered.status}`,
        "Activities: Idle",
        `Summary: Discovered: ${discovered.status}, ${discovered.reason} since`,
        ...(works
          ? []
          : [
              message,
              "When the controllers start again, they try the discovery for 60 seconds and then stop: no Cluster is reconciled until it works",
            ]),
      ],
      endpoint: [
        `Service: ${service.namespace}/${service.name}`,
        `Port: ${port}`,
        `Path: ${service.path === undefined ? "none" : "set"}`,
        // Whether there is a bundle, and never a byte of it.
        `CA bundle: ${clientConfig.caBundle === undefined ? "not set" : "set"}`,
        ...(secret === undefined ? [] : [`Injected from the Secret ${secret}`]),
      ],
      handlers: handlers.length === 0 ? ["No handler discovered yet"] : table,
      namespaces: [`Selector: ${NAMESPACE_NAME} in (${REAL_NAMESPACE})`, "Namespaces: 1 selected", REAL_NAMESPACE],
      ...(keys.length === 0 ? {} : { "setting-keys": [`Keys: ${keys.length}`, ...keys] }),
      ...(usedBy.length === 0 ? {} : { "used-by": usedBy }),
      conditions: conditions.flatMap(({ type, status, reason, message: written = "" }) => [
        // The name of the condition, then its status after the mark of its weight, which the model gives.
        `${type}: `,
        `${status}, ${reason} since`,
        ...(written === "" ? [] : [shownMessage({ of: "extension-config" }, written)]),
      ]),
      events: [],
    }),
  );

  // The table whole, each handler once and in its place, which the words of a section do not tell.
  const shownTable = shown.details.texts.handlers?.split("\n");

  if (handlers.length > 0 && shownTable !== undefined && shownTable.join("\n") !== table.join("\n")) {
    problems.push(`The handlers of ${what} are ${JSON.stringify(shownTable)}, not ${JSON.stringify(table)}`);
  }
  return problems;
}
