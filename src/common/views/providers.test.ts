import { describe, expect, it } from "vitest";
import { providerDeployment, providersOf, REFUSAL, source } from "../../../test/provider-sources";
import { providersLines, providersReadEnded, providersVersion, sourceOf } from "./providers";
import { NO_READS, readOnceAt, reduceReads, TIME } from "./read-state";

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
  options: { overWholeCluster?: boolean; followed?: boolean; failures?: boolean; pastBudget?: boolean } = {},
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
      pastBudget: options.pastBudget,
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

  it("is not followed after a read namespace by namespace past the share of the read, with its time and the namespaces that it covered (P3; SPEC-0004, P19)", () => {
    const record = { firstReadEnded: true, refusedOverCluster: [REFUSAL] };
    const past = sourceOf(DEPLOYMENTS, KEY, loaded(["capi-system"], { pastBudget: true }), [capi, elsewhere], record);

    expect(past).toMatchObject({
      state: "read",
      notFollowed: true,
      readAt: 3_000,
      cover: { over: "namespaces", namespaces: ["capi-system"], after: [REFUSAL] },
      items: [capi],
    });
    expect(readOnceAt(providersOf(past))).toBe(3_000);
    expect(sourceOf(DEPLOYMENTS, KEY, loaded(["capi-system"]), [capi], record).notFollowed).toBe(false);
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

  it("say a refusal in one line, once, with which reads, the message of the Deployments alone, whatever the sources and the namespaces refused, and the permission", () => {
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
        text: "The Deployments of the providers and CoreProviders could not be read.",
        messages: [REFUSAL.message],
        lines: [
          "Reading them takes list and watch on deployments of apps and on coreproviders of operator.cluster.x-k8s.io.",
        ],
        at: undefined,
      },
    ]);
  });

  it("say the message of the Deployments in the line of a refusal also when a kind of the operator comes first, and that of the first source when the Deployments were read", () => {
    const [both] = providersLines(
      providersOf(
        source("CoreProvider", [], { state: "held", failures: [OPERATOR_REFUSAL] }),
        source("deployments", [], { state: "held", failures: [REFUSAL] }),
      ),
    );
    const [operatorAlone] = providersLines(
      providersOf(source("CoreProvider", [], { state: "held", failures: [OPERATOR_REFUSAL] })),
    );

    expect(both.messages).toEqual([REFUSAL.message]);
    expect(operatorAlone.messages).toEqual([OPERATOR_REFUSAL.message]);
  });

  it("say in the line of what a read did not cover one refusal over the whole cluster, that of the Deployments, whatever the sources that it followed", () => {
    const [line] = providersLines(
      providersOf(
        source("CoreProvider", [], {
          cover: { over: "namespaces", namespaces: ["default"], after: [OPERATOR_REFUSAL] },
        }),
        source("deployments", [], {
          cover: { over: "namespaces", namespaces: ["default"], after: [REFUSAL] },
        }),
      ),
    );

    expect(line.messages).toEqual([REFUSAL.message]);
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

  it("say of a read past the share that it is not followed, why and what to select, and then what it covered", () => {
    const namespaces = Array.from({ length: 13 }, (_, index) => `ns-${index + 1}`);
    const cover = { over: "namespaces", namespaces, after: [REFUSAL] } as const;
    const lines = providersLines(
      providersOf(
        source("deployments", [], { cover, readAt: 6_000 }),
        source("CoreProvider", [], { cover, notFollowed: true, readAt: 7_000 }),
      ),
    );

    expect(lines.map((line) => line.id)).toEqual(["providers:not-followed", "providers:cover"]);
    expect(lines[0]).toEqual({
      id: "providers:not-followed",
      text: `The controllers of the providers were read once, at ${TIME}, and are not followed.`,
      messages: [],
      lines: [
        "A change reaches them when the namespace filter changes or a view of this cluster opens again. Freelens watches each kind of the providers in each namespace that it reads, within 25 watches: 2 kinds in 13 namespaces take more. Select fewer namespaces to have them followed.",
      ],
      at: 7_000,
    });
  });

  it("say of a read over the whole cluster that is not followed why, in the words of today", () => {
    const [line] = providersLines(providersOf(source("deployments", [], { notFollowed: true })));

    expect(line.lines).toEqual([
      "A change reaches them when a view of this cluster opens again. Freelens follows a read over the whole cluster only for a user who may watch every resource of the core group over the whole cluster.",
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

describe("the inventory of clusterctl, apart from the sources (P3, P20)", () => {
  // The `Provider` objects of `clusterctl` as the read gives them to the overview, beside its sources.
  const INVENTORY: KindDescriptor = {
    kind: "Provider",
    noun: "Provider objects of clusterctl",
    resource: "providers",
    group: "clusterctl.cluster.x-k8s.io",
    feeds: "inventory",
  };
  const read = providersOf(source("deployments", [capi]));
  const inventoryOf = (state: "pending" | "held" | "read", notFollowed = false) => ({
    ...source("deployments", [], {
      state,
      notFollowed,
      readAt: 500,
      ...(state === "held" ? { failures: [REFUSAL] } : {}),
    }),
    ...INVENTORY,
    key: "/providers/inventory",
  });

  it("changes neither the end of the first read, nor the version that keys the model, nor the time of a read that is not followed, nor the lines of the details", () => {
    for (const inventory of [inventoryOf("pending"), inventoryOf("held"), inventoryOf("read", true)]) {
      const withInventory = { ...read, inventory };

      expect(providersReadEnded(withInventory), inventory.state).toBe(true);
      expect(providersVersion(withInventory), inventory.state).toBe(providersVersion(read));
      expect(readOnceAt(withInventory), inventory.state).toBeUndefined();
      expect(providersLines(withInventory), inventory.state).toEqual([]);
    }
  });
});
