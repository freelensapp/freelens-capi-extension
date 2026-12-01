import { describe, expect, it } from "vitest";
import { providerDeployment, providersOf, REFUSAL, source } from "../../../test/provider-sources";
import { providersLines, providersReadEnded, providersVersion, readOnceAt, sourceOf } from "./providers";
import { NO_READS, reduceReads, TIME } from "./read-state";

import type { KindDescriptor, ReadEvent } from "./read-state";

// The cases of SPEC-0006, "Tests", "Unit" (P3, P20), of the pure functions of the read of the providers: a source from
// the state of its loads, what it covers and holds, and the line of the details of a Cluster and of a node, once, for
// a source that could not be read, for a read that is not followed, and for a read that did not cover the whole
// cluster.

const DEPLOYMENTS: KindDescriptor = {
  kind: "Deployment",
  noun: "Deployments of the providers",
  resource: "deployments",
  group: "apps",
  feeds: "deployments",
};
const KEY = "/apis/apps/v1/deployments#1";

function loaded(
  namespaces: string[],
  options: { overWholeCluster?: boolean; followed?: boolean; failures?: boolean } = {},
) {
  const events: ReadEvent[] = [
    { type: "load-started", kind: KEY, id: 1, namespaces },
    ...(options.failures ? [{ type: "load-failed", kind: KEY, id: 1, failure: REFUSAL } as const] : []),
    {
      type: "load-ended",
      kind: KEY,
      id: 1,
      overWholeCluster: options.overWholeCluster ?? false,
      followed: options.followed ?? true,
      at: 3_000,
    },
  ];

  return events.reduce(reduceReads, NO_READS);
}

const capi = providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False");
const elsewhere = providerDeployment("capd-controller-manager", "capd-system", "infrastructure-docker", "False");

describe("a source of the read of the providers", () => {
  it("is pending until its first read has ended", () => {
    const reads = loaded(["capi-system"]);

    expect(
      sourceOf(DEPLOYMENTS, KEY, reads, [capi], { firstReadEnded: false, refusedOverCluster: undefined }).state,
    ).toBe("pending");
    expect(
      sourceOf(DEPLOYMENTS, KEY, NO_READS, [capi], { firstReadEnded: true, refusedOverCluster: undefined }).state,
    ).toBe("pending");
  });

  it("gives every object of a read over the whole cluster, and those of the namespaces that a read namespace by namespace reached alone", () => {
    const whole = sourceOf(DEPLOYMENTS, KEY, loaded(["a", "b"], { overWholeCluster: true }), [capi, elsewhere], {
      firstReadEnded: true,
      refusedOverCluster: undefined,
    });
    const some = sourceOf(DEPLOYMENTS, KEY, loaded(["capi-system"]), [capi, elsewhere], {
      firstReadEnded: true,
      refusedOverCluster: [REFUSAL],
    });

    expect(whole).toMatchObject({ state: "read", cover: { over: "cluster" }, items: [capi, elsewhere] });
    expect(some).toMatchObject({
      state: "read",
      cover: { over: "namespaces", namespaces: ["capi-system"], after: [REFUSAL] },
      items: [capi],
    });
  });

  it("is held back whole, with no object, after a load that failed", () => {
    const held = sourceOf(DEPLOYMENTS, KEY, loaded(["a", "b"], { overWholeCluster: true, failures: true }), [capi], {
      firstReadEnded: true,
      refusedOverCluster: undefined,
    });

    expect(held).toMatchObject({ state: "held", items: [], failures: [REFUSAL] });
  });

  it("is not followed after a read over the whole cluster that the host does not follow, with its time", () => {
    const once = sourceOf(DEPLOYMENTS, KEY, loaded(["a", "b"], { overWholeCluster: true, followed: false }), [capi], {
      firstReadEnded: true,
      refusedOverCluster: undefined,
    });

    expect(once).toMatchObject({ state: "read", notFollowed: true, readAt: 3_000 });
    expect(readOnceAt(providersOf(once))).toBe(3_000);
  });
});

describe("the read of the providers as a whole", () => {
  it("has ended once every source has, and never with no source", () => {
    expect(providersReadEnded(providersOf())).toBe(false);
    expect(
      providersReadEnded(providersOf(source("deployments", []), source("CoreProvider", [], { state: "pending" }))),
    ).toBe(false);
    expect(providersReadEnded(providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] })))).toBe(
      true,
    );
  });

  it("has a version that changes with the state, the cover, the time and the objects of a source", () => {
    const base = providersVersion(providersOf(source("deployments", [capi])));

    expect(providersVersion(providersOf(source("deployments", [capi])))).toBe(base);
    expect(providersVersion(providersOf(source("deployments", [capi], { state: "held" })))).not.toBe(base);
    expect(providersVersion(providersOf(source("deployments", [capi], { notFollowed: true })))).not.toBe(base);
    expect(
      providersVersion(
        providersOf(
          source("deployments", [
            providerDeployment("capi-controller-manager", "capi-system", "cluster-api", "False", {
              resourceVersion: "2",
            }),
          ]),
        ),
      ),
    ).not.toBe(base);
  });
});

describe("the lines of the details (P20)", () => {
  // A refusal of the load of one namespace, after the refusal over the whole cluster, as the cluster words it.
  const refusedIn = (namespace: string) => ({
    refused: true,
    message: `deployments.apps is forbidden: User "reader" cannot list resource "deployments" in API group "apps" in the namespace "${namespace}"`,
  });
  const OPERATOR_REFUSAL = {
    refused: true,
    message:
      'coreproviders.operator.cluster.x-k8s.io is forbidden: User "reader" cannot list resource "coreproviders" in API group "operator.cluster.x-k8s.io" at the cluster scope',
  };

  it("say a refusal once, with which read, the message of each source once, whatever the namespaces refused, and the permission", () => {
    const lines = providersLines(
      providersOf(
        source("deployments", [], {
          state: "held",
          cover: { over: "namespaces", namespaces: ["capi-system", "default"], after: [REFUSAL] },
          failures: [refusedIn("capi-system"), refusedIn("default")],
        }),
        source("CoreProvider", [], { state: "held", failures: [OPERATOR_REFUSAL] }),
      ),
    );

    expect(lines).toEqual([
      {
        id: "providers:held",
        text: "The Deployments of the providers and CoreProviders could not be read, so the availability of the controllers of their providers is not known.",
        messages: [REFUSAL.message, OPERATOR_REFUSAL.message],
        lines: [
          "Reading them takes list and watch on deployments of apps and on coreproviders of operator.cluster.x-k8s.io, over the whole cluster, with list on namespaces.",
        ],
        at: undefined,
      },
    ]);
  });

  it("say a failure with its message, each message once, and no permission", () => {
    const timeout = { refused: false, message: "timeout" };
    const [line] = providersLines(
      providersOf(
        source("deployments", [], { state: "held", failures: [timeout] }),
        source("CoreProvider", [], { state: "held", failures: [timeout] }),
      ),
    );

    expect(line.messages).toEqual(["timeout"]);
    expect(line.lines).toEqual([]);
  });

  it("say that a read is not followed, with its time", () => {
    expect(providersLines(providersOf(source("deployments", [], { notFollowed: true, readAt: 7_000 })))).toEqual([
      expect.objectContaining({
        id: "providers:not-followed",
        text: `The controllers of the providers were read once, at ${TIME}, over the whole cluster, and are not followed.`,
        at: 7_000,
      }),
    ]);
  });

  it("say which namespaces a read covered, or that it covered none, with the refusal that it followed and the permission that covers the rest", () => {
    const [some] = providersLines(
      providersOf(
        source("deployments", [], {
          cover: { over: "namespaces", namespaces: ["capi-system", "default"], after: [REFUSAL] },
        }),
      ),
    );
    const [none] = providersLines(
      providersOf(source("deployments", [], { cover: { over: "namespaces", namespaces: [], after: [] } })),
    );

    expect(some).toEqual({
      id: "providers:cover",
      text: "The controllers of the providers were read in the namespaces capi-system, default alone, after a refusal over the whole cluster: the availability of the others is not known.",
      messages: [REFUSAL.message],
      lines: [
        "Reading the rest takes list and watch on deployments of apps, over the whole cluster, with list on namespaces.",
      ],
      at: undefined,
    });
    expect(none.text).toBe(
      "The controllers of the providers were read in no namespace, since Freelens knows none of this cluster: the availability of the others is not known.",
    );
  });

  it("are none for a read over the whole cluster that is followed", () => {
    expect(providersLines(providersOf(source("deployments", [capi]), source("CoreProvider", [])))).toEqual([]);
  });
});
