// Cases of SPEC-0006, "Tests", "Unit", `overview-providers.test.ts` (P10): the rows from the definitions of the first
// tier, in the order of the types of `clusterctl` and then of their labels, each with its kinds, their served and
// storage versions and their contract labels, the core with no contract; no row for the Cluster API Operator nor for
// the inventory, whose definitions carry no label of a provider; the `Provider` of `no-status` giving its row its
// version, its type and its namespace; a `Provider` of a provider that no definition names, its kinds N/A with the
// reason; the version from the operator; the column Controller from `controllers`, the availability that the model
// takes in every view, and "Not known" with why; the Deployments of a provider for the tooltip; and the Clusters that
// each provider serves. The definitions are written here, synthetic, with the labels of the release, as those of
// `test/host-stores.ts` are: a copy of a definition of the project would reproduce its text (SPEC-0004, P30).

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { providerRows, typeOfLabel } from "./overview-providers";
import { PROVIDER_LABEL } from "./providers";

import type { KubeObjectData } from "../status/index";
import type { ProvidersPartInput } from "./overview-providers";
import type { ProviderSource, ProvidersObjects } from "./providers";

const CONTRACT_V1BETA2 = "cluster.x-k8s.io/v1beta2";
const CONTRACT_V1BETA1 = "cluster.x-k8s.io/v1beta1";

function definition(
  plural: string,
  group: string,
  kind: string,
  labels: Record<string, string>,
  versions: readonly { name: string; served: boolean; storage: boolean }[] = [
    { name: "v1beta2", served: true, storage: true },
  ],
): KubeObjectData {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name: `${plural}.${group}`, labels },
    spec: { group, names: { kind, plural }, scope: "Namespaced", versions },
  };
}

// The definitions of the first tier, as their labels are: the core with no contract label (R1.17), the providers of
// the pins with theirs, and the inventory and the operator with no label of a provider (C1; SPEC-0003, P24).
const FIRST_TIER: readonly KubeObjectData[] = [
  definition("clusters", "cluster.x-k8s.io", "Cluster", { [PROVIDER_LABEL]: "cluster-api" }, [
    { name: "v1beta1", served: true, storage: false },
    { name: "v1beta2", served: true, storage: true },
  ]),
  definition("machines", "cluster.x-k8s.io", "Machine", { [PROVIDER_LABEL]: "cluster-api" }),
  definition("kubeadmconfigs", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", {
    [PROVIDER_LABEL]: "bootstrap-kubeadm",
    [CONTRACT_V1BETA2]: "v1beta2",
  }),
  definition("kubeadmcontrolplanes", "controlplane.cluster.x-k8s.io", "KubeadmControlPlane", {
    [PROVIDER_LABEL]: "control-plane-kubeadm",
    [CONTRACT_V1BETA1]: "v1beta1",
    [CONTRACT_V1BETA2]: "v1beta2",
  }),
  definition(
    "kamajicontrolplanes",
    "controlplane.cluster.x-k8s.io",
    "KamajiControlPlane",
    { [PROVIDER_LABEL]: "control-plane-kamaji", [CONTRACT_V1BETA1]: "v1alpha1", [CONTRACT_V1BETA2]: "v1alpha2" },
    [{ name: "v1alpha2", served: true, storage: true }],
  ),
  definition("devclusters", "infrastructure.cluster.x-k8s.io", "DevCluster", {
    [PROVIDER_LABEL]: "infrastructure-docker",
    [CONTRACT_V1BETA2]: "v1beta2",
  }),
  definition("providers", "clusterctl.cluster.x-k8s.io", "Provider", {}, [
    { name: "v1alpha3", served: true, storage: true },
  ]),
  definition("coreproviders", "operator.cluster.x-k8s.io", "CoreProvider", {}, [
    { name: "v1alpha2", served: true, storage: true },
  ]),
];

function source(feeds: "deployments" | "controllers" | "inventory", items: readonly KubeObjectData[]): ProviderSource {
  return {
    kind: feeds,
    noun: feeds,
    resource: feeds,
    group: feeds,
    feeds,
    key: feeds,
    state: "read",
    items,
    cover: { over: "cluster" },
    failures: [],
    notFollowed: false,
    readAt: 1,
  };
}

function input(options: Partial<ProvidersPartInput> & { readonly inventory?: readonly KubeObjectData[] } = {}) {
  const providers: ProvidersObjects = options.providers ?? {
    sources: [source("deployments", []), source("controllers", [])],
    ...(options.inventory === undefined ? {} : { inventory: source("inventory", options.inventory) }),
  };

  return {
    definitions: options.definitions ?? { state: "read", items: FIRST_TIER },
    providers,
    controllers: options.controllers ?? { state: "given", record: {} },
    clusters: options.clusters ?? [],
    machines: options.machines ?? [],
  } satisfies ProvidersPartInput;
}

function deployment(name: string, namespace: string, provider: string | undefined): KubeObjectData {
  return {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: { name, namespace, labels: provider === undefined ? {} : { [PROVIDER_LABEL]: provider } },
    status: { availableReplicas: 1, conditions: [{ type: "Available", status: "True" }] },
  };
}

describe("the rows of the providers", () => {
  it("come from the definitions of the first tier, in the order of the types of clusterctl and then of their labels, none for the operator or the inventory", () => {
    const rows = providerRows(input());

    expect(rows.map((row) => [row.label, row.type])).toEqual([
      ["cluster-api", "CoreProvider"],
      ["bootstrap-kubeadm", "BootstrapProvider"],
      ["control-plane-kamaji", "ControlPlaneProvider"],
      ["control-plane-kubeadm", "ControlPlaneProvider"],
      ["infrastructure-docker", "InfrastructureProvider"],
    ]);
  });

  it("give each provider its kinds, with their served and storage versions, and the contracts of their labels, the core none", () => {
    const rows = new Map(providerRows(input()).map((row) => [row.label, row]));

    expect(rows.get("cluster-api")?.kinds).toEqual({
      state: "known",
      kinds: [
        {
          kind: "Cluster",
          group: "cluster.x-k8s.io",
          served: ["v1beta1", "v1beta2"],
          storage: "v1beta2",
          contract: undefined,
        },
        { kind: "Machine", group: "cluster.x-k8s.io", served: ["v1beta2"], storage: "v1beta2", contract: undefined },
      ],
    });
    expect(rows.get("cluster-api")?.contracts).toEqual([]);
    expect(rows.get("control-plane-kubeadm")?.contracts).toEqual(["v1beta2"]);
    expect(rows.get("control-plane-kamaji")?.kinds).toMatchObject({
      kinds: [{ kind: "KamajiControlPlane", served: ["v1alpha2"], storage: "v1alpha2", contract: "v1beta2" }],
    });
  });

  it("take the version, the type and the namespace of a provider from its Provider of the inventory, as that of no-status", () => {
    const [provider] = ofKind<KubeObjectData>(fixtureSet("no-status"), "Provider");
    const row = providerRows(input({ inventory: [provider] })).find((each) => each.label === "infrastructure-docker");

    expect([row?.version, row?.type, row?.namespace]).toEqual([
      { state: "known", version: "v1.14.4", from: "inventory" },
      "InfrastructureProvider",
      "freelens-capi-no-status",
    ]);
  });

  it("give a Provider of a provider that no definition names a row of its own, its kinds N/A with the reason", () => {
    const entry = {
      apiVersion: "clusterctl.cluster.x-k8s.io/v1alpha3",
      kind: "Provider",
      metadata: { name: "ipam-in-cluster", namespace: "capi-ipam-system" },
      providerName: "in-cluster",
      type: "IPAMProvider",
      version: "v1.0.3",
    };
    const row = providerRows(input({ inventory: [entry] })).find((each) => each.label === "ipam-in-cluster");

    expect(row).toMatchObject({
      type: "IPAMProvider",
      version: { state: "known", version: "v1.0.3" },
      namespace: "capi-ipam-system",
      kinds: { state: "na", why: "no-definition" },
    });
  });

  it("say N/A with why for the version where neither the inventory nor the operator gives one", () => {
    const rows = new Map(providerRows(input()).map((row) => [row.label, row]));
    const read = new Map(providerRows(input({ inventory: [] })).map((row) => [row.label, row]));

    expect(rows.get("cluster-api")?.version).toEqual({ state: "na", why: "inventory-not-served" });
    expect(read.get("cluster-api")?.version).toEqual({ state: "na", why: "no-object" });
  });

  it("take the version from the status of the object of the operator where the inventory has none", () => {
    const object = {
      apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
      kind: "BootstrapProvider",
      metadata: { name: "kubeadm", namespace: "capi-kubeadm-bootstrap-system" },
      spec: { version: "v1.14.4" },
      status: { installedVersion: "v1.14.3" },
    };
    const row = providerRows(
      input({ providers: { sources: [source("deployments", []), source("controllers", [object])] } }),
    ).find((each) => each.label === "bootstrap-kubeadm");

    expect([row?.version, row?.namespace]).toEqual([
      { state: "known", version: "v1.14.3", from: "operator" },
      "capi-kubeadm-bootstrap-system",
    ]);
  });

  it("say N/A for the kinds of every row, with the reason, where the definitions could not be listed", () => {
    const rows = providerRows(
      input({
        definitions: { state: "not-listed" },
        providers: {
          sources: [source("deployments", [deployment("capi-controller-manager", "capi-system", "cluster-api")])],
        },
      }),
    );

    expect(rows.map((row) => [row.label, row.kinds])).toEqual([["cluster-api", { state: "na", why: "not-listed" }]]);
  });
});

describe("the column Controller", () => {
  it("is the availability that controllers gives the model, with the Deployments of the provider for its tooltip", () => {
    const rows = new Map(
      providerRows(
        input({
          providers: {
            sources: [
              source("deployments", [
                deployment("capi-controller-manager", "capi-system", "cluster-api"),
                deployment("unlabelled", "kube-system", undefined),
              ]),
            ],
          },
          controllers: {
            state: "given",
            record: {
              "cluster-api": { available: true, since: "2026-01-01T00:00:00Z" },
              "bootstrap-kubeadm": { available: false, reason: "no replica runs" },
            },
          },
        }),
      ).map((row) => [row.label, row]),
    );

    expect(rows.get("cluster-api")?.controller).toEqual({
      state: "known",
      availability: { available: true, since: "2026-01-01T00:00:00Z" },
    });
    expect(rows.get("cluster-api")?.deployments).toEqual([
      { name: "capi-controller-manager", namespace: "capi-system" },
    ]);
    expect(rows.get("bootstrap-kubeadm")?.controller).toEqual({
      state: "known",
      availability: { available: false, reason: "no replica runs" },
    });
    expect([...rows.keys()]).toEqual([
      "cluster-api",
      "bootstrap-kubeadm",
      "control-plane-kamaji",
      "control-plane-kubeadm",
      "infrastructure-docker",
    ]);
  });

  it("is Not known with why: nothing read names it, a source held back, a Deployment with no Available, or no read", () => {
    const held: ProviderSource = { ...source("deployments", []), state: "held", items: [] };
    const label = (rows: ReturnType<typeof providerRows>, name: string) => rows.find((row) => row.label === name);

    expect(label(providerRows(input()), "cluster-api")?.controller).toEqual({ state: "not-known", why: "no-object" });
    expect(
      label(providerRows(input({ providers: { sources: [held, source("controllers", [])] } })), "cluster-api")
        ?.controller,
    ).toEqual({ state: "not-known", why: "not-read" });
    expect(
      label(
        providerRows(
          input({
            providers: {
              sources: [
                source("deployments", [
                  { ...deployment("capi-controller-manager", "capi-system", "cluster-api"), status: {} },
                ]),
              ],
            },
            controllers: { state: "given", record: { "cluster-api": { available: "unknown" } } },
          }),
        ),
        "cluster-api",
      )?.controller,
    ).toEqual({ state: "not-known", why: "no-condition" });
    expect(
      label(providerRows(input({ controllers: { state: "not-read", record: {} } })), "cluster-api")?.controller,
    ).toEqual({ state: "not-known", why: "not-read" });
    expect(
      label(providerRows(input({ controllers: { state: "pending", record: {} } })), "cluster-api")?.controller,
    ).toEqual({ state: "pending" });
  });
});

describe("the Clusters that a provider serves", () => {
  it("are every Cluster for the core, by their references for a control plane and an infrastructure, by their Machines for a bootstrap", () => {
    const objects = fixtureSet("healthy");
    const clusters = ofKind<KubeObjectData>(objects, "Cluster");
    const machines = ofKind<KubeObjectData>(objects, "Machine");
    const rows = new Map(providerRows(input({ clusters, machines })).map((row) => [row.label, row.clusters]));

    expect(rows.get("cluster-api")).toEqual(["freelens-capi-healthy/freelens-capi-healthy"]);
    expect(rows.get("control-plane-kubeadm")).toEqual(["freelens-capi-healthy/freelens-capi-healthy"]);
    expect(rows.get("control-plane-kamaji")).toEqual([]);
    expect(rows.get("infrastructure-docker")).toEqual(["freelens-capi-healthy/freelens-capi-healthy"]);
    expect(rows.get("bootstrap-kubeadm")).toEqual(["freelens-capi-healthy/freelens-capi-healthy"]);
  });

  it("are the Kamaji Clusters for control-plane-kamaji", () => {
    const objects = fixtureSet("kamaji-healthy");
    const clusters = ofKind<KubeObjectData>(objects, "Cluster");
    const rows = new Map(providerRows(input({ clusters })).map((row) => [row.label, row.clusters]));

    expect(rows.get("control-plane-kamaji")).toEqual(["freelens-capi-kamaji-healthy/freelens-capi-kamaji-healthy"]);
    expect(rows.get("control-plane-kubeadm")).toEqual([]);
  });
});

describe("the type of a manifest label (C2)", () => {
  it("is that of its prefix, and the core for a label with none", () => {
    expect(
      [
        "cluster-api",
        "bootstrap-kubeadm",
        "control-plane-kamaji",
        "infrastructure-docker",
        "ipam-in-cluster",
        "runtime-extension-x",
        "addon-helm",
      ].map(typeOfLabel),
    ).toEqual([
      "CoreProvider",
      "BootstrapProvider",
      "ControlPlaneProvider",
      "InfrastructureProvider",
      "IPAMProvider",
      "RuntimeExtensionProvider",
      "AddonProvider",
    ]);
  });
});
