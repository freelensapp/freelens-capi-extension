import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, STATES } from "../../../test/fixture-sets";
import { NO_READS, reduceReads } from "./read-state";
import {
  isKamajiControlPlane,
  KAMAJI_EXTENSION,
  servesVersion,
  tenantIsElsewhere,
  tenantOf,
  tenantRowOf,
  tenantSelfLink,
  tenantWords,
} from "./tenant";

import type { KubeObjectData } from "../status/index";
import type { ReadEvent, ReadFailure, ReadsState } from "./read-state";
import type { TenantGate, TenantObjects, TenantRow } from "./tenant";

// The cases of SPEC-0028, "Tests", "Unit", `tenant.test.ts` (P14, P17): the tenant of each Kamaji state, found by its
// name, its namespace and its owner reference of controller; the TenantControlPlanes that are not it; the field
// `spec.deployment.externalClusterReference`, written by the case, which no captured set holds (P1); and each answer of
// the table of P17, in its order, from the read state that the case gives. The expected values are written by hand
// from the files of the sets.

type Fields = Record<string, any>;

const KAMAJI_STATES = STATES.filter((state) => state.startsWith("kamaji-"));
const KEY = "/apis/kamaji.clastix.io/v1alpha1/tenantcontrolplanes";
const REFUSED: ReadFailure = {
  refused: true,
  message: 'tenantcontrolplanes.kamaji.clastix.io is forbidden: User "u" cannot list resource "tenantcontrolplanes"',
};

function setOf(state: string): Fields[] {
  return structuredClone(fixtureSet(state)) as unknown as Fields[];
}

function ofKind(objects: readonly Fields[], kind: string): Fields[] {
  return objects.filter((object) => object.kind === kind);
}

function controlPlaneOf(objects: readonly Fields[]): KubeObjectData {
  return ofKind(objects, "KamajiControlPlane")[0] as KubeObjectData;
}

// The TenantControlPlanes of a set, which a case may change.
function tenantsOf(objects: readonly Fields[]): Fields[] {
  return ofKind(objects, "TenantControlPlane");
}

// The reads of the store of the TenantControlPlanes in a namespace: its load ended, with the failures given, still
// running, or followed by a refresh that failed.
function readsOf(
  namespace: string,
  how: { pending?: boolean; failures?: readonly ReadFailure[]; refresh?: ReadFailure; filter?: readonly string[] } = {},
): ReadsState {
  const events: ReadEvent[] = [
    { type: "filter-changed", namespaces: [...(how.filter ?? [namespace])], selectedAll: false },
    { type: "load-started", kind: KEY, id: 1, namespaces: [namespace] },
  ];

  if (how.pending !== true) {
    for (const failure of how.failures ?? []) events.push({ type: "load-failed", kind: KEY, id: 1, failure });
    events.push({ type: "load-ended", kind: KEY, id: 1, overWholeCluster: false, followed: true, at: CAPTURE });
    if (how.refresh !== undefined) {
      events.push({ type: "refresh-failed", kind: KEY, failure: how.refresh, at: CAPTURE + 60_000 });
    }
  }
  return events.reduce(reduceReads, NO_READS);
}

function served(items: readonly Fields[]): TenantObjects {
  return { gate: "served", key: KEY, items: items as KubeObjectData[] };
}

describe("the tenant of a KamajiControlPlane (SPEC-0028, P14)", () => {
  it("the nine Kamaji states each hold one KamajiControlPlane and one TenantControlPlane", () => {
    expect(KAMAJI_STATES).toHaveLength(9);
    for (const state of KAMAJI_STATES) {
      expect([state, ofKind(setOf(state), "KamajiControlPlane").length, tenantsOf(setOf(state)).length]).toEqual([
        state,
        1,
        1,
      ]);
    }
  });

  it.each(KAMAJI_STATES)("%s: found by its name, its namespace and its owner reference of controller", (state) => {
    const objects = setOf(state);
    const name = state.replace("kamaji-", "freelens-capi-kamaji-");
    const tenant = tenantOf(controlPlaneOf(objects), tenantsOf(objects) as KubeObjectData[]);

    expect(tenant?.metadata).toMatchObject({ name, namespace: name });
    expect(tenant?.kind).toBe("TenantControlPlane");
  });

  it("a TenantControlPlane of the same name whose owner reference has no flag of controller is not it", () => {
    // kamaji-healthy, the flag of controller of the owner reference of its tenant taken out by the case.
    const objects = setOf("kamaji-healthy");

    delete tenantsOf(objects)[0].metadata.ownerReferences[0].controller;
    expect(tenantOf(controlPlaneOf(objects), tenantsOf(objects) as KubeObjectData[])).toBeUndefined();
  });

  it("a TenantControlPlane of the same name with no owner reference is not it", () => {
    // kamaji-healthy, the owner references of its tenant taken out by the case, as one that the provider did not make.
    const objects = setOf("kamaji-healthy");

    delete tenantsOf(objects)[0].metadata.ownerReferences;
    expect(tenantOf(controlPlaneOf(objects), tenantsOf(objects) as KubeObjectData[])).toBeUndefined();
  });

  it.each([
    ["another name", { name: "another" }],
    ["another kind", { kind: "KubeadmControlPlane" }],
    ["another group", { apiVersion: "kamaji.clastix.io/v1alpha1" }],
  ])("a TenantControlPlane of the same name whose controller is an object of %s is not it", (_, change) => {
    // kamaji-healthy, the owner reference of its tenant changed by the case.
    const objects = setOf("kamaji-healthy");

    Object.assign(tenantsOf(objects)[0].metadata.ownerReferences[0], change);
    expect(tenantOf(controlPlaneOf(objects), tenantsOf(objects) as KubeObjectData[])).toBeUndefined();
  });

  it("the owner is matched whatever the version of its group", () => {
    // kamaji-healthy, the version of the owner reference of its tenant changed by the case: an owner is matched by its
    // group, its kind and its name (SPEC-0005, P7).
    const objects = setOf("kamaji-healthy");

    tenantsOf(objects)[0].metadata.ownerReferences[0].apiVersion = "controlplane.cluster.x-k8s.io/v1alpha3";
    expect(tenantOf(controlPlaneOf(objects), tenantsOf(objects) as KubeObjectData[])).toBeDefined();
  });

  it("a TenantControlPlane of that name and that owner in another namespace is not looked at", () => {
    // kamaji-healthy, its tenant moved to another namespace by the case.
    const objects = setOf("kamaji-healthy");

    tenantsOf(objects)[0].metadata.namespace = "another";
    expect(tenantOf(controlPlaneOf(objects), tenantsOf(objects) as KubeObjectData[])).toBeUndefined();
  });

  it("the tenant of one Kamaji state is not that of the control plane of another", () => {
    const healthy = setOf("kamaji-healthy");
    const scaling = setOf("kamaji-scaling");
    const tenants = [...tenantsOf(scaling), ...tenantsOf(healthy)] as KubeObjectData[];

    expect(tenantOf(controlPlaneOf(healthy), tenants)?.metadata.name).toBe("freelens-capi-kamaji-healthy");
    expect(tenantOf(controlPlaneOf(healthy), tenantsOf(scaling) as KubeObjectData[])).toBeUndefined();
  });

  it("KamajiControlPlane of controlplane.cluster.x-k8s.io alone is the kind whose tenant a view looks for", () => {
    expect(isKamajiControlPlane("controlplane.cluster.x-k8s.io", "KamajiControlPlane")).toBe(true);
    expect(isKamajiControlPlane("controlplane.cluster.x-k8s.io", "KubeadmControlPlane")).toBe(false);
    expect(isKamajiControlPlane("kamaji.clastix.io", "KamajiControlPlane")).toBe(false);
  });
});

describe("a tenant in a cluster of its own (SPEC-0028, P14, K9)", () => {
  it("no captured KamajiControlPlane names a cluster of its own", () => {
    for (const state of KAMAJI_STATES)
      expect([state, tenantIsElsewhere(controlPlaneOf(setOf(state)))]).toEqual([state, false]);
  });

  it("the field written by the case is read as there, whatever it holds, and an absent or empty parent as not", () => {
    // kamaji-healthy, spec.deployment.externalClusterReference written by the case: no captured set holds one (P1).
    const objects = setOf("kamaji-healthy");
    const controlPlane = controlPlaneOf(objects) as Fields;

    controlPlane.spec.deployment = { externalClusterReference: {} };
    expect(tenantIsElsewhere(controlPlane as KubeObjectData)).toBe(true);
    controlPlane.spec.deployment = { externalClusterReference: { anything: "x" } };
    expect(tenantIsElsewhere(controlPlane as KubeObjectData)).toBe(true);
    controlPlane.spec.deployment = {};
    expect(tenantIsElsewhere(controlPlane as KubeObjectData)).toBe(false);
    controlPlane.spec.deployment = { strategy: {} };
    expect(tenantIsElsewhere(controlPlane as KubeObjectData)).toBe(false);
    delete controlPlane.spec.deployment;
    expect(tenantIsElsewhere(controlPlane as KubeObjectData)).toBe(false);
  });
});

describe("the row Tenant, in the first case of P17 that holds (SPEC-0028, P17)", () => {
  const NAME = "freelens-capi-kamaji-healthy";
  const rowOf = (
    objects: readonly Fields[],
    tenants: TenantObjects | undefined,
    reads: ReadsState = readsOf(NAME),
  ): TenantRow => tenantRowOf(controlPlaneOf(objects), tenants, reads);

  it.each<TenantGate>(["not-enabled", "pending", "not-served", "not-in-discovery", "served"])(
    "a cluster of its own for the tenant comes first, whatever the extension and the store hold: gate %s",
    (gate) => {
      // kamaji-healthy, spec.deployment.externalClusterReference written by the case, its tenant left in the store.
      const objects = setOf("kamaji-healthy");

      (controlPlaneOf(objects) as Fields).spec.deployment = { externalClusterReference: {} };
      expect(
        rowOf(objects, {
          gate,
          key: gate === "served" ? KEY : undefined,
          items: tenantsOf(objects) as KubeObjectData[],
        }),
      ).toEqual({
        state: "elsewhere",
      });
    },
  );

  it("the Kamaji extension not enabled: text, and nothing read, also when the view gives no tenants at all", () => {
    const objects = setOf("kamaji-healthy");

    expect(rowOf(objects, { gate: "not-enabled", key: undefined, items: [] })).toEqual({ state: "not-enabled" });
    expect(rowOf(objects, undefined)).toEqual({ state: "not-enabled" });
  });

  it("enabled, the definitions of the cluster still loading: the spinner", () => {
    expect(rowOf(setOf("kamaji-healthy"), { gate: "pending", key: undefined, items: [] })).toEqual({
      state: "pending",
    });
  });

  it("enabled, the definitions read and serving no TenantControlPlane at v1alpha1: said from the definitions", () => {
    expect(rowOf(setOf("kamaji-healthy"), { gate: "not-served", key: undefined, items: [] })).toEqual({
      state: "not-served",
      from: "definitions",
    });
  });

  it("enabled, the definitions not listed and no API of the kind from the discovery: said from the discovery", () => {
    expect(rowOf(setOf("kamaji-healthy"), { gate: "not-in-discovery", key: undefined, items: [] })).toEqual({
      state: "not-served",
      from: "discovery",
    });
  });

  it("enabled, served, the store of the view not built yet, or its load still running: the spinner", () => {
    const objects = setOf("kamaji-healthy");

    expect(rowOf(objects, { gate: "served", key: undefined, items: [] })).toEqual({ state: "pending" });
    expect(rowOf(objects, served(tenantsOf(objects)), readsOf(NAME, { pending: true }))).toEqual({ state: "pending" });
  });

  it("enabled, served, the kind refused in that namespace: not read, with the answer of the cluster", () => {
    const objects = setOf("kamaji-healthy");

    expect(rowOf(objects, served([]), readsOf(NAME, { failures: [REFUSED] }))).toEqual({
      state: "not-read",
      failures: [REFUSED],
    });
  });

  it("enabled, served, the kind held back after a refresh that failed: not read, also with the tenant in the store", () => {
    const objects = setOf("kamaji-healthy");
    const failure: ReadFailure = { refused: false, message: "the server is currently unable to handle the request" };

    expect(rowOf(objects, served(tenantsOf(objects)), readsOf(NAME, { refresh: failure }))).toEqual({
      state: "not-read",
      failures: [failure],
    });
  });

  it("a refusal of the TenantControlPlanes in one namespace is given to no control plane of another", () => {
    const objects = setOf("kamaji-healthy");
    const other = "freelens-capi-kamaji-scaling";
    const events: ReadEvent[] = [
      { type: "filter-changed", namespaces: [NAME, other], selectedAll: false },
      { type: "load-started", kind: KEY, id: 1, namespaces: [NAME] },
      { type: "load-ended", kind: KEY, id: 1, overWholeCluster: false, followed: true, at: CAPTURE },
      { type: "load-started", kind: KEY, id: 2, namespaces: [other] },
      { type: "load-failed", kind: KEY, id: 2, failure: REFUSED },
      { type: "load-ended", kind: KEY, id: 2, overWholeCluster: false, followed: true, at: CAPTURE },
    ];
    const reads = events.reduce(reduceReads, NO_READS);

    expect(rowOf(objects, served(tenantsOf(objects)), reads).state).toBe("found");
    expect(rowOf(setOf("kamaji-scaling"), served([]), reads)).toEqual({ state: "not-read", failures: [REFUSED] });
  });

  it("enabled, read, and no such tenant in that namespace: not found, with the name that the provider gives it", () => {
    const objects = setOf("kamaji-healthy");

    expect(rowOf(objects, served([]))).toEqual({ state: "not-found", name: NAME });
    // A TenantControlPlane of that name that the provider did not make, its owner references taken out by the case.
    delete tenantsOf(objects)[0].metadata.ownerReferences;
    expect(rowOf(objects, served(tenantsOf(objects)))).toEqual({ state: "not-found", name: NAME });
  });

  it.each(KAMAJI_STATES)(
    "%s: enabled, read, the tenant found, with the address of the details of the host",
    (state) => {
      const objects = setOf(state);
      const name = state.replace("kamaji-", "freelens-capi-kamaji-");

      expect(rowOf(objects, served(tenantsOf(objects)), readsOf(name))).toEqual({
        state: "found",
        name,
        selfLink: `/apis/kamaji.clastix.io/v1alpha1/namespaces/${name}/tenantcontrolplanes/${name}`,
      });
    },
  );

  it("the tenant found carries the address built from its namespace and its name, the selfLink that the host writes, and never the selfLink of its object, which a view does not read (P16, P17)", () => {
    const objects = setOf("kamaji-healthy");

    // Another text in the selfLink of the object, written by the case, so that a read of it shows.
    tenantsOf(objects)[0].metadata.selfLink =
      "/apis/kamaji.clastix.io/v1alpha1/namespaces/n/tenantcontrolplanes/as-given";
    expect(rowOf(objects, served(tenantsOf(objects)))).toMatchObject({
      state: "found",
      selfLink: `/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAME}/tenantcontrolplanes/${NAME}`,
    });
    expect(tenantSelfLink("ns", "name")).toBe(
      "/apis/kamaji.clastix.io/v1alpha1/namespaces/ns/tenantcontrolplanes/name",
    );
  });

  it("a namespace that the filter of the reads does not hold is still to be read: the spinner", () => {
    const objects = setOf("kamaji-healthy");

    expect(rowOf(objects, served(tenantsOf(objects)), readsOf("another", { filter: ["another"] }))).toEqual({
      state: "pending",
    });
  });
});

describe("the words of the row Tenant (SPEC-0028, P17)", () => {
  it("each row that is text says a whole sentence, the package named in the text of an extension not enabled", () => {
    expect(KAMAJI_EXTENSION).toBe("@freelensapp/kamaji-extension");
    expect(tenantWords({ state: "elsewhere" })).toBe(
      "This control plane names a cluster of its own for its tenant, which this view does not follow.",
    );
    expect(tenantWords({ state: "not-enabled" })).toBe(
      "Its tenant shows in the Kamaji extension, @freelensapp/kamaji-extension, which is not enabled here. The Extensions page of Freelens installs and enables it.",
    );
    expect(tenantWords({ state: "not-served", from: "definitions" })).toBe(
      "This cluster serves no TenantControlPlane at kamaji.clastix.io/v1alpha1.",
    );
    expect(tenantWords({ state: "not-served", from: "discovery" })).toBe(
      "This cluster serves no TenantControlPlane at kamaji.clastix.io/v1alpha1, as its discovery lists the kinds that it serves: its definitions are not listed here.",
    );
    // The permission when an answer is a refusal, as the notice of the kind says it, and the reason alone for any other
    // failure, a refresh that failed among them.
    expect(tenantWords({ state: "not-read", failures: [{ refused: false, message: "503" }, REFUSED] })).toBe(
      "Not read. Its kind could not be read in the namespace of the control plane: reading it takes get, list and watch on tenantcontrolplanes of kamaji.clastix.io in that namespace.",
    );
    expect(tenantWords({ state: "not-read", failures: [{ refused: false, message: "503" }] })).toBe(
      "Not read. Its kind could not be read in the namespace of the control plane.",
    );
    expect(tenantWords({ state: "not-read", failures: [] })).toBe(
      "Not read. Its kind could not be read in the namespace of the control plane.",
    );
    expect(tenantWords({ state: "not-found", name: "x" })).toBe(
      "No TenantControlPlane of this control plane is in its namespace, which was read.",
    );
  });
});

describe("whether a definition serves a kind at a version (SPEC-0028, P16)", () => {
  const definition = (versions: unknown, group = "kamaji.clastix.io", kind = "TenantControlPlane"): KubeObjectData =>
    ({
      apiVersion: "apiextensions.k8s.io/v1",
      kind: "CustomResourceDefinition",
      metadata: { name: "tenantcontrolplanes.kamaji.clastix.io" },
      spec: { group, names: { kind, plural: "tenantcontrolplanes" }, versions },
    }) as KubeObjectData;
  const serves = (object: KubeObjectData) =>
    servesVersion(object, "kamaji.clastix.io", "TenantControlPlane", "v1alpha1");

  it("the version served, as the definition of the chart of Kamaji serves it", () => {
    expect(serves(definition([{ name: "v1alpha1", served: true, storage: true }]))).toBe(true);
  });

  it("another version, a version not served, no version, another group and another kind are not it", () => {
    expect(serves(definition([{ name: "v1beta1", served: true, storage: true }]))).toBe(false);
    expect(serves(definition([{ name: "v1alpha1", served: false, storage: true }]))).toBe(false);
    expect(serves(definition(undefined))).toBe(false);
    expect(serves(definition([{ name: "v1alpha1", served: true }], "other.io"))).toBe(false);
    expect(serves(definition([{ name: "v1alpha1", served: true }], "kamaji.clastix.io", "DataStore"))).toBe(false);
  });
});
