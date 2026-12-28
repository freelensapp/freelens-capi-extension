// @vitest-environment jsdom

// What the session of the real project makes and compares (SPEC-0015, P16), with no app and no cluster: the objects that
// it applies, and its checks against the functions and the details of the views, over objects such as the IPAM provider
// and the controller of Cluster API write them. What a check expects that the views do not show fails here, and each of
// its problems is seen once.

import { act, cleanup, render } from "@testing-library/react";
import { runInAction } from "mobx";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { neverShownProblems } from "../integration/__tests__/ip-addresses-checks";
import { readIPAddressSections } from "../integration/__tests__/ip-addresses-page";
import {
  discoveryProblems,
  FIRST_CLAIM,
  GONE_EXTENSION,
  goneExtension,
  REAL_EXTENSION,
  REAL_NAMESPACE,
  REAL_POOL,
  realClaim,
  realClaimProblems,
  realExtension,
  realExtensionProblems,
  realPool,
  SECOND_CLAIM,
  waitingClaimProblems,
} from "../integration/__tests__/ip-addresses-real-checks";
import { readExtensionConfigSections } from "../integration/__tests__/runtime-extensions-page";
import { extensionConfigRowOf, indexContext, ipAddressClaimRowOf, StatusMemo } from "../src/common/views/context";
import { extensionConfigRowCells } from "../src/common/views/extension-config-cells";
import { rowCells } from "../src/common/views/ip-address-cells";
import { definitionOf, resolvePool } from "../src/common/views/references";
import { SourcedExtensionConfigView } from "../src/renderer/details/extension-config-details";
import { SourcedIPAddressClaimView } from "../src/renderer/details/ip-address-details";
import { locatorOf } from "./dom-locator";
import { CAPTURE } from "./fixture-sets";
import { host } from "./freelens-extensions";
import { providerDeployment, providersOf, source } from "./provider-sources";
import { viewHostOfMocks } from "./view-host";
import { extensionSourceOf, hostObjects, IPAM_KEYS, ipamObjectsOf } from "./view-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ReadDetailsSections, ReadIPAddressRow } from "../integration/__tests__/ip-addresses-page";
import type { ReadExtensionConfigRow } from "../integration/__tests__/runtime-extensions-page";
import type { KubeObjectData } from "../src/common/status/index";

const WRITTEN = "2025-12-31T23:59:00Z";

// The controllers of the two, each available, as those of the real project are.
const PROVIDERS = providersOf(
  source("deployments", [
    providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "True", { availableReplicas: 1 }),
    providerDeployment(
      "capi-ipam-in-cluster-controller-manager",
      "capi-ipam-in-cluster-system",
      "ipam-in-cluster",
      "True",
      { availableReplicas: 1 },
    ),
  ]),
);

// The definition of the kind of the pool as the release of the provider has it: its label, two versions, the one stored
// first, and no contract label.
const POOL_DEFINITION = {
  apiVersion: "apiextensions.k8s.io/v1",
  kind: "CustomResourceDefinition",
  metadata: {
    name: "inclusterippools.ipam.cluster.x-k8s.io",
    labels: { "cluster.x-k8s.io/provider": "ipam-in-cluster" },
  },
  spec: {
    group: "ipam.cluster.x-k8s.io",
    names: { kind: "InClusterIPPool", plural: "inclusterippools" },
    scope: "Namespaced",
    versions: [
      { name: "v1alpha1", served: true, storage: false },
      { name: "v1alpha2", served: true, storage: true },
    ],
  },
} as unknown as KubeObjectData;

function written<T extends KubeObject>(object: T, own: Partial<KubeObject> = {}): T {
  return {
    ...object,
    ...own,
    metadata: {
      ...object.metadata,
      uid: `uid-${object.metadata.name}`,
      resourceVersion: "1",
      generation: 1,
      creationTimestamp: WRITTEN,
    },
  };
}

// The pool, whose status holds counts and no condition, the claim that has its address and the one that waits.
const POOL = written(realPool(), {
  status: { ipAddresses: { total: 1, free: 0, used: 1, outOfRange: 0 } },
});
const SERVED = written(realClaim(FIRST_CLAIM), { status: { addressRef: { name: FIRST_CLAIM } } });
const WAITING = written(realClaim(SECOND_CLAIM));
const ADDRESS = written({
  apiVersion: "ipam.cluster.x-k8s.io/v1beta2",
  kind: "IPAddress",
  metadata: {
    name: FIRST_CLAIM,
    namespace: REAL_NAMESPACE,
    ownerReferences: [
      {
        apiVersion: "ipam.cluster.x-k8s.io/v1beta2",
        kind: "IPAddressClaim",
        name: FIRST_CLAIM,
        uid: `uid-${FIRST_CLAIM}`,
        controller: true,
      },
    ],
  },
  spec: {
    address: "192.0.2.10",
    prefix: 24,
    gateway: "192.0.2.1",
    claimRef: { name: FIRST_CLAIM },
    poolRef: (SERVED.spec as { poolRef: object }).poolRef,
  },
} as unknown as KubeObject);

// The row of a claim and its details, as the page and the reader of the sessions give them.
async function shownClaim(name: string): Promise<{ row: ReadIPAddressRow; details: ReadDetailsSections }> {
  const definition = definitionOf(POOL_DEFINITION);

  if (definition === undefined) throw new Error("The definition of the pool cannot be read");

  const items = hostObjects([POOL, SERVED, WAITING, ADDRESS]) as unknown as KubeObjectData[];
  const objects = ipamObjectsOf(items, {
    providers: PROVIDERS,
    definitions: { InClusterIPPool: { state: "read", definition } },
  });
  const { poolRef } = SERVED.spec as { poolRef: Parameters<typeof resolvePool>[0] };

  if (objects.ipam === undefined) throw new Error("The page gives no object of the addresses");

  // The pools of the provider, under the key of a kind of pool that the page read.
  const withPool = {
    ...objects,
    ipam: {
      ...objects.ipam,
      pools: new Map([
        [
          "ipam.cluster.x-k8s.io/InClusterIPPool",
          {
            key: IPAM_KEYS.addressPools,
            items: items.filter(({ kind }) => kind === "InClusterIPPool"),
            resolution: resolvePool(poolRef, { state: "read", definition }),
          },
        ],
      ]),
    },
  };
  const index = indexContext(withPool);
  const claim = objects.ipam.claims.items.find(({ metadata }) => metadata.name === name);
  const cells = rowCells(ipAddressClaimRowOf(index, claim as never, CAPTURE, new StatusMemo()));
  const page = {
    reads: withPool.reads,
    clusters: () => withPool.clusters,
    objects: () => withPool,
    index: () => index,
    kinds: () => [],
    ipAddressClaims: () => withPool.ipam.claims,
    ipAddresses: () => withPool.ipam.addresses,
    providerObjects: () => new Map(),
  };
  const { container } = await act(async () =>
    render(
      React.createElement(SourcedIPAddressClaimView, {
        page,
        namespace: REAL_NAMESPACE,
        name,
        host: viewHostOfMocks(),
        metadata: true,
      } as never),
    ),
  );

  return {
    row: {
      name,
      namespace: REAL_NAMESPACE,
      cluster: cells.cluster.text,
      machine: cells.machine.text,
      pool: cells.pool.text,
      address: cells.address.text,
      activities: cells.activity.marks.map(({ word, state = "", tone }) => ({ word, state, tone })),
      health: cells.condition.mark?.word ?? "N/A",
      stale: cells.condition.stale.length > 0,
      status: cells.status.text,
    },
    details: await readIPAddressSections(locatorOf(container), name),
  };
}

const NOT_PAUSED = { type: "Paused", status: "False", reason: "NotPaused", message: "", lastTransitionTime: WRITTEN };

const handler = (name: string, hook: string, own: object = {}) => ({
  name: `${name}.${REAL_EXTENSION}`,
  requestHook: { apiVersion: "hooks.runtime.cluster.x-k8s.io/v1alpha1", hook },
  failurePolicy: "Fail",
  ...own,
});

// An ExtensionConfig whose discovery worked, whose handlers are in no order and are of each line of "Used by".
const DISCOVERED = written(realExtension(), {
  spec: {
    ...realExtension().spec,
    clientConfig: { ...(realExtension().spec as { clientConfig: object }).clientConfig, caBundle: "Q0E=" },
  },
  status: {
    conditions: [
      { type: "Discovered", status: "True", reason: "Discovered", message: "", lastTransitionTime: WRITTEN },
      NOT_PAUSED,
    ],
    handlers: [
      handler("update-machine", "UpdateMachine", { timeoutSeconds: 10 }),
      handler("before-cluster-create", "BeforeClusterCreate", { timeoutSeconds: 5, failurePolicy: "Ignore" }),
      handler("validate-topology", "ValidateTopology"),
      handler("generate-patches", "GeneratePatches", { timeoutSeconds: 0 }),
      handler("generate-upgrade-plan", "GenerateUpgradePlan"),
      handler("can-update-machineset", "CanUpdateMachineSet"),
      handler("can-update-machine", "CanUpdateMachine"),
    ],
  },
});

const HOST_OF_THE_GONE = `freelens-capi-gone.${REAL_NAMESPACE}.svc`;
const failedWith = (message: string) =>
  written(goneExtension(), {
    status: {
      conditions: [
        { type: "Discovered", status: "False", reason: "NotDiscovered", message, lastTransitionTime: WRITTEN },
        NOT_PAUSED,
      ],
    },
  });
const FAILED = failedWith(
  `Error in discovery: failed to discover extension "${GONE_EXTENSION}": http call failed: Post "https://${HOST_OF_THE_GONE}:443/never-shown-path/hooks.runtime.cluster.x-k8s.io/v1alpha1/discovery?timeout=10s": dial tcp: lookup ${HOST_OF_THE_GONE} on 10.96.0.10:53: no such host`,
);

const NAMESPACES = [REAL_NAMESPACE, "default"].map((name) => ({
  name,
  labels: { "kubernetes.io/metadata.name": name },
}));

// The row of an ExtensionConfig and its details, as the page and the reader of the sessions give them, and what they draw.
async function shownExtension(
  extension: KubeObject,
): Promise<{ row: ReadExtensionConfigRow; details: ReadDetailsSections; drawn: string }> {
  const { name } = extension.metadata;
  const page = extensionSourceOf(hostObjects([extension]), { providers: PROVIDERS });
  const cells = extensionConfigRowCells(
    extensionConfigRowOf(page.index(), extension as never, CAPTURE, new StatusMemo()),
    { labelsKnown: true, items: NAMESPACES },
  );
  const { container } = await act(async () =>
    render(
      React.createElement(SourcedExtensionConfigView, {
        page,
        name,
        host: viewHostOfMocks(),
        metadata: true,
      } as never),
    ),
  );

  return {
    row: {
      name,
      namespace: "",
      endpoint: cells.endpoint.text,
      handlers: cells.handlers.text,
      namespaces: cells.namespaces.text,
      activities: cells.activity.marks.map(({ word, state = "", tone }) => ({ word, state, tone })),
      health: cells.health.mark?.word ?? "N/A",
      stale: cells.health.stale.length > 0,
      status: cells.status.text,
    },
    details: await readExtensionConfigSections(locatorOf(container), name),
    drawn: `${JSON.stringify(cells)}\n${container.innerHTML}`,
  };
}

// The sections read, with one of them changed.
const withText = (details: ReadDetailsSections, section: string, change: (text: string) => string) => ({
  ...details,
  texts: { ...details.texts, [section]: change(details.texts[section]) },
});

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
  runInAction(() => {
    host.namespaceStore.items = NAMESPACES.map((metadata) => ({ getName: () => metadata.name, metadata }));
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the objects that the session applies", () => {
  it("are a pool of one address with its gateway, and claims of it that name no Cluster, in the namespace of the session", () => {
    expect(realPool()).toEqual({
      apiVersion: "ipam.cluster.x-k8s.io/v1alpha2",
      kind: "InClusterIPPool",
      metadata: { name: REAL_POOL, namespace: REAL_NAMESPACE },
      spec: { addresses: ["192.0.2.10"], prefix: 24, gateway: "192.0.2.1" },
    });
    expect(realClaim(SECOND_CLAIM)).toEqual({
      apiVersion: "ipam.cluster.x-k8s.io/v1beta2",
      kind: "IPAddressClaim",
      metadata: { name: SECOND_CLAIM, namespace: REAL_NAMESPACE },
      spec: { poolRef: { apiGroup: "ipam.cluster.x-k8s.io", kind: "InClusterIPPool", name: REAL_POOL } },
    });
  });

  it("are an ExtensionConfig of the test extension with the Secret of its CA, and one whose service is not there and has a path, each for the namespace of the session alone, with the marker in what no view may show", () => {
    const onlyTheSession = {
      matchExpressions: [{ key: "kubernetes.io/metadata.name", operator: "In", values: [REAL_NAMESPACE] }],
    };

    expect(realExtension()).toEqual({
      apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
      kind: "ExtensionConfig",
      metadata: {
        name: REAL_EXTENSION,
        annotations: {
          "runtime.cluster.x-k8s.io/inject-ca-from-secret": "test-extension-system/test-extension-webhook-service-cert",
        },
      },
      spec: {
        clientConfig: {
          service: { namespace: "test-extension-system", name: "test-extension-webhook-service", port: 443 },
        },
        namespaceSelector: onlyTheSession,
        settings: { extensionConfigName: "never-shown-setting" },
      },
    });
    expect(goneExtension()).toEqual({
      apiVersion: "runtime.cluster.x-k8s.io/v1beta2",
      kind: "ExtensionConfig",
      metadata: { name: GONE_EXTENSION },
      spec: {
        clientConfig: {
          service: { namespace: REAL_NAMESPACE, name: "freelens-capi-gone", port: 443, path: "/never-shown-path" },
        },
        namespaceSelector: onlyTheSession,
      },
    });
  });
});

describe("the check of a claim", () => {
  it("says nothing of the row and of the details that the views show, for a claim with its address and for one that waits", async () => {
    expect(realClaimProblems(SERVED, ADDRESS, await shownClaim(FIRST_CLAIM))).toEqual([]);
    cleanup();
    expect(realClaimProblems(WAITING, undefined, await shownClaim(SECOND_CLAIM))).toEqual([]);
  });

  it("reads the row alone when it is given no details, and says of a row that is not there that it is not", async () => {
    const { row } = await shownClaim(FIRST_CLAIM);

    expect(realClaimProblems(SERVED, ADDRESS, { row })).toEqual([]);
    expect(realClaimProblems(SERVED, ADDRESS, { row: undefined })).toEqual([`The list does not show ${FIRST_CLAIM}`]);
  });

  it("compares the row of the claim that waits once the provider took it, and says that it did not, or that the claim has an address already", async () => {
    const { row } = await shownClaim(SECOND_CLAIM);
    const taken = {
      ...WAITING,
      metadata: { ...WAITING.metadata, finalizers: ["ipam.cluster.x-k8s.io/ReleaseAddress"] },
    };

    expect(waitingClaimProblems(taken, undefined, row)).toEqual([]);
    expect(waitingClaimProblems(taken, undefined, undefined)).toEqual([`The list does not show ${SECOND_CLAIM}`]);
    expect(waitingClaimProblems(WAITING, undefined, row)).toEqual([`The provider did not take ${SECOND_CLAIM}`]);
    expect(waitingClaimProblems(taken, ADDRESS, row)).toEqual([
      `${SECOND_CLAIM} has an address while the first claim has the only one`,
    ]);
  });

  it("says each cell that differs", async () => {
    const { row } = await shownClaim(FIRST_CLAIM);
    const wrong = {
      namespace: "other",
      cluster: "other",
      machine: "other",
      pool: "other",
      address: "192.0.2.99/24",
      activities: [],
      health: "other",
      stale: true,
      status: "other",
    };

    for (const [field, value] of Object.entries(wrong)) {
      expect(realClaimProblems(SERVED, ADDRESS, { row: { ...row, [field]: value } })).toEqual([
        `The ${field} of ${FIRST_CLAIM} is ${JSON.stringify(value)}, not ${JSON.stringify(row[field as keyof typeof row])}`,
      ]);
    }
  });

  it("says what a section of the details does not say, and one that nothing expects", async () => {
    const { row, details } = await shownClaim(FIRST_CLAIM);
    const other = { ...ADDRESS, spec: { ...ADDRESS.spec, gateway: "192.0.2.2" } };

    expect(realClaimProblems(SERVED, other, { row, details })).toEqual([
      expect.stringContaining('does not say "Gateway: 192.0.2.2"'),
      expect.stringContaining('says "Gateway: 192.0.2.1", which nothing expects'),
    ]);
    expect(
      realClaimProblems(SERVED, ADDRESS, {
        row,
        details: { ...details, sections: [...details.sections, "conditions"] },
      }),
    ).toEqual([expect.stringContaining("shows the sections")]);
  });

  it("compares nothing with the view while the two objects of kubectl do not name each other", async () => {
    const shown = await shownClaim(FIRST_CLAIM);

    expect(realClaimProblems(SERVED, undefined, shown)).toEqual([
      `kubectl reads ${FIRST_CLAIM} with the address ${FIRST_CLAIM}, and the IPAddress undefined`,
    ]);
    expect(realClaimProblems(WAITING, ADDRESS, shown)).toEqual([
      `kubectl reads ${SECOND_CLAIM} with the address none, and the IPAddress ${FIRST_CLAIM}`,
    ]);
  });
});

describe("the check of an ExtensionConfig", () => {
  it.each([
    ["one that was discovered", DISCOVERED],
    ["one whose service is not there", FAILED],
  ])(
    "says nothing of the row and of the details that the views show of %s, which hold no marker",
    async (_, extension) => {
      const { row, details, drawn } = await shownExtension(extension);

      expect(realExtensionProblems(extension, { row, details })).toEqual([]);
      expect(neverShownProblems("the view", drawn)).toEqual([]);
    },
  );

  it("wants the message of the failed discovery with its address cut to the scheme and the host", async () => {
    const { row } = await shownExtension(FAILED);

    expect(row.status).toContain(`Post "https://${HOST_OF_THE_GONE}": dial tcp`);
    expect(realExtensionProblems(FAILED, { row: { ...row, status: "other" } })).toEqual([
      expect.stringContaining(`The status of ${GONE_EXTENSION} is "other", not `),
    ]);
  });

  it("refuses a message that holds nothing to cut, which would prove nothing of the cut", async () => {
    const plain = failedWith("Error in discovery: made up");

    expect(realExtensionProblems(plain, await shownExtension(plain))).toEqual([
      `kubectl reads a message of ${GONE_EXTENSION} that holds nothing to cut: Error in discovery: made up`,
    ]);
  });

  it("says each cell that differs, and that the list does not show the ExtensionConfig", async () => {
    const { row } = await shownExtension(DISCOVERED);
    const wrong = {
      endpoint: "other",
      handlers: "16",
      namespaces: "All",
      activities: [],
      health: "other",
      stale: true,
      status: "other",
    };

    for (const [field, value] of Object.entries(wrong)) {
      expect(realExtensionProblems(DISCOVERED, { row: { ...row, [field]: value } })).toEqual([
        `The ${field} of ${REAL_EXTENSION} is ${JSON.stringify(value)}, not ${JSON.stringify(row[field as keyof typeof row])}`,
      ]);
    }
    expect(realExtensionProblems(DISCOVERED, { row: undefined })).toEqual([`The list does not show ${REAL_EXTENSION}`]);
  });

  it("says a handler that differs, one that is shown twice, and the handlers in another order", async () => {
    const { row, details } = await shownExtension(DISCOVERED);
    const lines = details.texts.handlers.split("\n");
    const problemsOf = (text: readonly string[]) =>
      realExtensionProblems(DISCOVERED, { row, details: withText(details, "handlers", () => text.join("\n")) });

    expect(problemsOf(lines.map((line) => line.replace("| 5 s | Ignore", "| 5 s | Fail")))).toEqual([
      expect.stringContaining("| 5 s | Ignore"),
      expect.stringContaining("| 5 s | Fail"),
      expect.stringContaining("The handlers of the details of"),
    ]);
    for (const text of [
      [...lines, lines[1]],
      [lines[0], lines[2], lines[1], ...lines.slice(3)],
    ]) {
      expect(problemsOf(text)).toEqual([expect.stringContaining("The handlers of the details of")]);
    }
  });

  it("says a section that differs, by its name", async () => {
    const { row, details } = await shownExtension(DISCOVERED);

    for (const section of ["status", "endpoint", "namespaces", "setting-keys", "used-by", "conditions"]) {
      expect(
        realExtensionProblems(DISCOVERED, {
          row,
          details: withText(details, section, (text) => `${text}\nmade up`),
        }),
      ).toEqual([`The section ${section} of the details of ${REAL_EXTENSION} says "made up", which nothing expects`]);
    }
  });

  it("compares nothing before the controller writes Discovered", () => {
    expect(realExtensionProblems(written(realExtension()), { row: undefined })).toEqual([
      `kubectl reads no Discovered of ${REAL_EXTENSION}`,
    ]);
  });
});

describe("the check of a discovery", () => {
  it("holds for the status wanted, with a handler when it worked", () => {
    expect(discoveryProblems(DISCOVERED, "True")).toEqual([]);
    expect(discoveryProblems(FAILED, "False")).toEqual([]);
  });

  it("says another status, one that is not written, and a discovery that gave no handler", () => {
    expect(discoveryProblems(FAILED, "True")).toEqual([
      `kubectl reads Discovered of ${GONE_EXTENSION} as False, not True`,
    ]);
    expect(discoveryProblems(written(realExtension()), "True")).toEqual([
      `kubectl reads Discovered of ${REAL_EXTENSION} as not written, not True`,
    ]);
    expect(discoveryProblems({ ...DISCOVERED, status: { ...DISCOVERED.status, handlers: undefined } }, "True")).toEqual(
      [`kubectl reads no handler of ${REAL_EXTENSION}`],
    );
  });
});
