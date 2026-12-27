// Cases of SPEC-0016, "Tests", "Unit", P1 to P3, and of SPEC-0006, "Tests", "Unit" (P10): the rows from the definitions
// of the first tier, in the order of the types of `clusterctl` and then of their labels, each with its kinds, their
// served and storage versions and their contract labels, the core with no contract; no row for the Cluster API Operator
// nor for the inventory, whose definitions carry no label of a provider; the `Provider` of `no-status` giving its row
// its version, its type and its namespace; a `Provider` of a provider that no definition names, its kinds N/A with the
// reason; the version from the operator; the column Controller from `controllers`, the availability that the model
// takes in every view, and "Not known" with why; the Deployments of a provider for the tooltip; and the Clusters that
// each provider serves; every object that names a provider, the words of Version and of Namespace from the operator and
// from the inventory, and what records it. The definitions are written here, synthetic, with the labels of the release,
// as those of `test/host-stores.ts` are: a copy of a definition of the project would reproduce its text (SPEC-0004,
// P30).

import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import {
  inventoryEntry,
  operatorOfVersions,
  providerDeployment,
  REFUSAL,
  source as readSource,
} from "../../../test/provider-sources";
import { conditionsOf, statusOf } from "../status/index";
import {
  clustersWords,
  contractsDeclared,
  contractWords,
  controllerSourceLines,
  controllerWhy,
  kindsWords,
  namespaceWords,
  providerRows,
  providersNotices,
  typeOfLabel,
  typeWords,
  versionWords,
} from "./provider-rows";
import { PROVIDER_LABEL } from "./providers";

import type { KubeObjectData } from "../status/index";
import type { ProviderRow, ProvidersPartInput } from "./provider-rows";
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
    ...(options.servesClusters === undefined ? {} : { servesClusters: options.servesClusters }),
    ...(options.now === undefined ? {} : { now: options.now }),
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
          contracts: [],
        },
        { kind: "Machine", group: "cluster.x-k8s.io", served: ["v1beta2"], storage: "v1beta2", contracts: [] },
      ],
    });
    expect(rows.get("cluster-api")?.contracts).toEqual([]);
    expect(rows.get("control-plane-kubeadm")?.contracts).toEqual(["v1beta2", "v1beta1"]);
    expect(rows.get("bootstrap-kubeadm")?.contracts).toEqual(["v1beta2"]);
    expect(rows.get("control-plane-kamaji")?.kinds).toMatchObject({
      kinds: [
        { kind: "KamajiControlPlane", served: ["v1alpha2"], storage: "v1alpha2", contracts: ["v1beta2", "v1beta1"] },
      ],
    });
    // Every contract label that a definition declares, each with a value, newest first.
    expect(contractsDeclared({ [CONTRACT_V1BETA1]: "v1beta1" })).toEqual(["v1beta1"]);
    expect(contractsDeclared({ [CONTRACT_V1BETA1]: "", [CONTRACT_V1BETA2]: "v1beta2" })).toEqual(["v1beta2"]);
  });

  it("take the version, the type and the namespace of a provider from its Provider of the inventory, as that of no-status", () => {
    const [provider] = ofKind<KubeObjectData>(fixtureSet("no-status"), "Provider");
    const row = providerRows(input({ inventory: [provider] })).find((each) => each.label === "infrastructure-docker");

    expect([row?.version, row?.type, row?.namespace, row?.recordedBy]).toEqual([
      { state: "inventory", versions: ["v1.14.4"] },
      "InfrastructureProvider",
      { state: "known", namespaces: ["freelens-capi-no-status"], inventory: [] },
      { word: "clusterctl", lines: ["Provider freelens-capi-no-status/infrastructure-docker"] },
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
      version: { state: "inventory", versions: ["v1.0.3"] },
      namespace: { state: "known", namespaces: ["capi-ipam-system"], inventory: [] },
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
      status: { installedVersion: "v1.14.4" },
    };
    const row = providerRows(
      input({ providers: { sources: [source("deployments", []), source("controllers", [object])] } }),
    ).find((each) => each.label === "bootstrap-kubeadm");

    expect([row?.version, row?.namespace]).toEqual([
      { state: "operator", values: [{ installed: "v1.14.4", wanted: undefined }], inventory: [] },
      { state: "known", namespaces: ["capi-kubeadm-bootstrap-system"], inventory: [] },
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
      {
        name: "capi-controller-manager",
        namespace: "capi-system",
        available: "True",
        availableReplicas: 1,
        noReplicaRuns: false,
      },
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
    ).toEqual({ state: "not-known", why: "not-read", sources: ["deployments"], messages: [], permission: undefined });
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
    ).toEqual({ state: "not-known", why: "not-read", sources: [], messages: [], permission: undefined });
    expect(
      label(providerRows(input({ controllers: { state: "pending", record: {} } })), "cluster-api")?.controller,
    ).toEqual({ state: "pending" });
  });

  it("is Not known with why for a Deployment that writes Available Unknown, never that it writes no Available", () => {
    const written = {
      ...deployment("capi-controller-manager", "capi-system", "cluster-api"),
      status: { conditions: [{ type: "Available", status: "Unknown" }] },
    };
    const controller = rowOf(
      providerRows(
        input({
          providers: { sources: [source("deployments", [written])] },
          controllers: { state: "given", record: { "cluster-api": { available: "unknown" } } },
        }),
      ),
      "cluster-api",
    )?.controller;

    expect(controller).toEqual({ state: "not-known", why: "no-condition", status: "Unknown" });
    expect(controller === undefined ? undefined : controllerWhy(controller)).toBe(
      "A Deployment of this provider writes Available Unknown, neither True nor False.",
    );
    expect(controllerWhy({ state: "not-known", why: "no-condition" })).toBe(
      "A Deployment of this provider writes no Available yet.",
    );
  });

  it("is Not known with why where no Deployment is read and the object of the operator writes no Ready, or another status of it", () => {
    const controllerFrom = (object: KubeObjectData) =>
      rowOf(
        providerRows(
          input({
            providers: { sources: [source("deployments", []), source("controllers", [object])] },
            // As `controllers` gives it: the `Ready` of the object, which it does not write, or writes `Unknown`.
            controllers: { state: "given", record: { "cluster-api": { available: "unknown" } } },
          }),
        ),
        "cluster-api",
      )?.controller;
    const none = controllerFrom(
      operatorObject("CoreProvider", "cluster-api", "capi-system", "v1.14.4", "v1.14.4", undefined),
    );
    const unknown = controllerFrom(
      operatorObject("CoreProvider", "cluster-api", "capi-system", "v1.14.4", "v1.14.4", "Unknown"),
    );

    expect(none).toEqual({ state: "not-known", why: "no-ready" });
    expect(none === undefined ? undefined : controllerWhy(none)).toBe(
      "No Deployment of this provider was read, and its object of the Cluster API Operator writes no Ready yet.",
    );
    expect(unknown).toEqual({ state: "not-known", why: "no-ready", status: "Unknown" });
    expect(unknown === undefined ? undefined : controllerWhy(unknown)).toBe(
      "No Deployment of this provider was read, and its object of the Cluster API Operator writes Ready Unknown, neither True nor False.",
    );
  });

  it("is Not known with why where no Deployment is read and two objects of the operator of one label do not agree", () => {
    const objects = [
      operatorObject("CoreProvider", "cluster-api", "capi-system", "v1.14.4", "v1.14.4", "True"),
      operatorObject("CoreProvider", "cluster-api", "capi-other", "v1.14.4", "v1.14.4", "False"),
    ];
    const controller = rowOf(
      providerRows(
        input({
          providers: { sources: [source("deployments", []), source("controllers", objects)] },
          // As `controllers` gives it: two objects of one label that disagree leave the availability unknown.
          controllers: { state: "given", record: { "cluster-api": { available: "unknown" } } },
        }),
      ),
      "cluster-api",
    )?.controller;

    expect(controller).toEqual({ state: "not-known", why: "operators-disagree" });
    expect(controller === undefined ? undefined : controllerWhy(controller)).toBe(
      "No Deployment of this provider was read, and the objects of the Cluster API Operator that name it do not agree on Ready.",
    );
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
  it("is that of its prefix, the core for cluster-api, and not known for another label with no prefix of a type", () => {
    expect(["widgets", "capi", "cluster-api-extra"].map(typeOfLabel)).toEqual([undefined, undefined, undefined]);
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

  it("gives a provider whose label has no prefix of a type a type not known, with its words, last, serving no Cluster, never a second core", () => {
    const widgets = definition("widgets", "widgets.example.com", "Widget", { [PROVIDER_LABEL]: "widgets" });
    const cluster: KubeObjectData = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name: "one", namespace: "ns" },
      spec: {},
    };
    const rows = providerRows(
      input({ definitions: { state: "read", items: [...FIRST_TIER, widgets] }, clusters: [cluster] }),
    );
    const row = rowOf(rows, "widgets");

    expect(rows.map((each) => [each.label, each.type])).toEqual([
      ["cluster-api", "CoreProvider"],
      ["bootstrap-kubeadm", "BootstrapProvider"],
      ["control-plane-kamaji", "ControlPlaneProvider"],
      ["control-plane-kubeadm", "ControlPlaneProvider"],
      ["infrastructure-docker", "InfrastructureProvider"],
      ["widgets", undefined],
    ]);
    expect(row?.clusters).toEqual([]);
    expect(row === undefined ? undefined : typeWords(row)).toEqual({
      text: "Not known",
      tooltip:
        "The label of this provider has no prefix of a type of clusterctl, and no object of the inventory of clusterctl or of the Cluster API Operator records its type.",
    });
    expect(row === undefined ? undefined : clustersWords(row)).toEqual({
      text: "N/A",
      tooltip: "The type of this provider is not known, and the Clusters that a provider serves follow from its type.",
    });
    expect(rowOf(rows, "cluster-api")?.clusters).toEqual(["ns/one"]);
  });

  it("takes the type of a provider from the kind of its object of the operator, which names it by its own name", () => {
    const object = operatorObject("CoreProvider", "core", "capi-system", "v1.14.4", "v1.14.4", "True");
    const row = rowOf(
      providerRows(input({ providers: { sources: [source("deployments", []), source("controllers", [object])] } })),
      "core",
    );

    expect(row?.type).toBe("CoreProvider");
    expect(row === undefined ? undefined : typeWords(row)).toEqual({ text: "CoreProvider", tooltip: undefined });
  });
});

// An object of the operator as the operator writes it (R2.88): its `spec.version`, its `status.installedVersion` and
// its `Ready`.
function operatorObject(
  kind: string,
  name: string,
  namespace: string,
  version: string | undefined,
  installed: string | undefined,
  ready: string | undefined,
): KubeObjectData {
  return {
    apiVersion: "operator.cluster.x-k8s.io/v1alpha2",
    kind,
    metadata: { name, namespace, creationTimestamp: "2026-01-01T00:00:00Z" },
    spec: version === undefined ? {} : { version },
    status: {
      ...(installed === undefined ? {} : { installedVersion: installed }),
      conditions:
        ready === undefined ? [] : [{ type: "Ready", status: ready, lastTransitionTime: "2026-01-01T00:00:00Z" }],
    },
  };
}

function rowOf(rows: ReturnType<typeof providerRows>, label: string) {
  return rows.find((row) => row.label === label);
}

describe("the source of the column Controller", () => {
  it("names each Deployment with its Available and its available replicas, no replica running for one scaled to none, and the object of the operator, which disagrees", () => {
    const scaled = {
      ...deployment("capi-controller-manager", "capi-system", "cluster-api"),
      status: { conditions: [{ type: "Available", status: "True" }] },
    };
    const object = operatorObject("CoreProvider", "cluster-api", "capi-system", "v1.14.4", "v1.14.4", "True");
    const row = rowOf(
      providerRows(
        input({
          providers: { sources: [source("deployments", [scaled]), source("controllers", [object])] },
          controllers: { state: "given", record: { "cluster-api": { available: false, reason: "no replica runs" } } },
        }),
      ),
      "cluster-api",
    );

    expect(row?.deployments).toEqual([
      {
        name: "capi-controller-manager",
        namespace: "capi-system",
        available: "True",
        reason: undefined,
        since: undefined,
        availableReplicas: 0,
        noReplicaRuns: true,
      },
    ]);
    // The health of the object of the operator is the word that the model gives it (SPEC-0003, P14).
    expect(row?.operators[0]).toMatchObject({
      kind: "CoreProvider",
      name: "cluster-api",
      ready: "True",
      status: { health: statusOf(object, { now: 0 }).health },
    });
    expect(row?.disagree).toBe(true);
    expect(row?.controller).toEqual({ state: "known", availability: { available: false, reason: "no replica runs" } });
  });

  it("is the object of the operator alone while the Deployments are held back, with no disagreement", () => {
    const held: ProviderSource = { ...source("deployments", []), state: "held", items: [] };
    const object = operatorObject("CoreProvider", "cluster-api", "capi-system", "v1.14.4", "v1.14.4", "True");
    const row = rowOf(
      providerRows(
        input({
          providers: { sources: [held, source("controllers", [object])] },
          controllers: { state: "held", record: { "cluster-api": { available: true } } },
        }),
      ),
      "cluster-api",
    );

    expect([row?.controller, row?.deployments, row?.operators[0]?.ready, row?.disagree]).toEqual([
      { state: "known", availability: { available: true } },
      [],
      "True",
      false,
    ]);
  });
});

describe("the states of the read of the providers (P15)", () => {
  const refused = {
    refused: true,
    message: 'deployments.apps is forbidden: User "reader" cannot list resource "deployments"',
  };

  it("say each source refused in a notice of its own, with the message, the permission and what a user may be granted, and a failure with no permission", () => {
    const sources: ProviderSource[] = [
      {
        ...source("deployments", []),
        noun: "Deployments of the providers",
        resource: "deployments",
        group: "apps",
        state: "held",
        items: [],
        failures: [refused],
      },
      {
        ...source("controllers", []),
        noun: "CoreProviders",
        resource: "coreproviders",
        group: "operator.cluster.x-k8s.io",
        state: "held",
        items: [],
        failures: [{ refused: false, message: "etcdserver: timeout" }],
      },
    ];
    const inventory: ProviderSource = {
      ...source("inventory", []),
      noun: "Provider objects of clusterctl",
      resource: "providers",
      group: "clusterctl.cluster.x-k8s.io",
      state: "held",
      items: [],
      failures: [{ refused: true, message: "providers.clusterctl.cluster.x-k8s.io is forbidden" }],
    };
    const notices = providersNotices({ sources, inventory });

    expect(notices.map((notice) => [notice.text, notice.messages, notice.permission])).toEqual([
      [
        "The Provider objects of clusterctl could not be read.",
        ["providers.clusterctl.cluster.x-k8s.io is forbidden"],
        "Reading them takes list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster, with list on namespaces, or the same in every accessible namespace of this cluster set in Freelens, the namespaces of the providers among them.",
      ],
      [
        "The Deployments of the providers could not be read.",
        [refused.message],
        "Reading them takes list and watch on deployments of apps over the whole cluster, with list on namespaces, or the same in every accessible namespace of this cluster set in Freelens, the namespaces of the providers among them.",
      ],
      ["The CoreProviders could not be read.", ["etcdserver: timeout"], undefined],
    ]);
    const controller = rowOf(providerRows(input({ providers: { sources } })), "cluster-api")?.controller;

    expect(controller).toEqual({
      state: "not-known",
      why: "not-read",
      sources: ["Deployments of the providers", "CoreProviders"],
      messages: [refused.message],
      permission: "list and watch on deployments of apps over the whole cluster",
    });
    expect(controller === undefined ? undefined : controllerWhy(controller)).toBe(
      `The Deployments of the providers and CoreProviders could not be read, the cluster answering: ${refused.message}. Reading them takes list and watch on deployments of apps over the whole cluster.`,
    );
  });

  it("say, in the column Controller of a read that failed with no refusal, the message of the answer and no permission", () => {
    const failed: ProviderSource = {
      ...source("deployments", []),
      noun: "Deployments of the providers",
      resource: "deployments",
      group: "apps",
      state: "held",
      items: [],
      failures: [{ refused: false, message: "etcdserver: request timed out" }],
    };
    const controller = rowOf(providerRows(input({ providers: { sources: [failed] } })), "cluster-api")?.controller;

    expect(controller).toEqual({
      state: "not-known",
      why: "not-read",
      sources: ["Deployments of the providers"],
      messages: ["etcdserver: request timed out"],
      permission: undefined,
    });
    expect(controller === undefined ? undefined : controllerWhy(controller)).toBe(
      "The Deployments of the providers could not be read, the cluster answering: etcdserver: request timed out.",
    );
  });

  it("say, in the Version and the Namespace of a provider, an inventory read in some namespaces alone with them and the permission, never that no object names it", () => {
    const inventory: ProviderSource = {
      ...source("inventory", []),
      noun: "Provider objects of clusterctl",
      resource: "providers",
      group: "clusterctl.cluster.x-k8s.io",
      cover: {
        over: "namespaces",
        namespaces: ["freelens-capi-healthy"],
        after: [{ refused: true, message: "providers.clusterctl.cluster.x-k8s.io is forbidden" }],
      },
    };
    const permission =
      "list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster, with list on namespaces";
    const row = rowOf(
      providerRows(
        input({ providers: { sources: [source("deployments", []), source("controllers", [])], inventory } }),
      ),
      "cluster-api",
    );

    expect(row?.version).toEqual({
      state: "na",
      why: "not-covered",
      sources: ["Provider objects of clusterctl"],
      namespaces: ["freelens-capi-healthy"],
      permission,
    });
    expect(row === undefined ? undefined : versionWords(row).tooltip).toBe(
      `The Provider objects of clusterctl were read in freelens-capi-healthy alone, and not over the whole cluster: reading the rest takes ${permission}.`,
    );
    expect(row?.namespace).toEqual({
      state: "na",
      why: "not-covered",
      namespaces: ["freelens-capi-healthy"],
      permission,
    });
    expect(row === undefined ? undefined : namespaceWords(row).tooltip).toBe(
      `The objects that would name its namespace were read in freelens-capi-healthy alone: reading the rest takes ${permission}.`,
    );
  });

  it("say, in the Version of a provider, the inventory or a kind of the operator held back, with the permission of a refusal", () => {
    const inventory: ProviderSource = {
      ...source("inventory", []),
      noun: "Provider objects of clusterctl",
      resource: "providers",
      group: "clusterctl.cluster.x-k8s.io",
      state: "held",
      items: [],
      failures: [{ refused: true, message: "providers.clusterctl.cluster.x-k8s.io is forbidden" }],
    };
    const operator: ProviderSource = {
      ...source("controllers", []),
      noun: "CoreProviders",
      resource: "coreproviders",
      group: "operator.cluster.x-k8s.io",
      state: "held",
      items: [],
      failures: [{ refused: false, message: "etcdserver: request timed out" }],
    };
    const coreOf = (providers: ProvidersObjects) => rowOf(providerRows(input({ providers })), "cluster-api");
    const held = coreOf({ sources: [source("deployments", [])], inventory });
    const failed = coreOf({ sources: [source("deployments", []), operator], inventory: source("inventory", []) });

    expect(held?.version).toEqual({
      state: "na",
      why: "not-read",
      sources: ["Provider objects of clusterctl"],
      permission: "list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster",
    });
    expect(held === undefined ? undefined : versionWords(held).tooltip).toBe(
      "The Provider objects of clusterctl could not be read over the whole cluster: reading them takes list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster.",
    );
    expect(failed?.version).toEqual({
      state: "na",
      why: "not-read",
      sources: ["CoreProviders"],
      permission: undefined,
    });
    expect(failed === undefined ? undefined : versionWords(failed).tooltip).toBe(
      "The CoreProviders could not be read over the whole cluster.",
    );
  });

  it("say a read that is not followed with its time", () => {
    const once: ProviderSource = {
      ...source("deployments", []),
      noun: "Deployments of the providers",
      notFollowed: true,
      readAt: 42,
    };

    expect(providersNotices({ sources: [once] })).toEqual([
      {
        id: "deployments:not-followed",
        text: "The Deployments of the providers were read once, at {time}, over the whole cluster, and are not followed.",
        messages: [],
        permission: undefined,
        at: 42,
      },
    ]);
  });

  it("say a read past the share of the read with its time, why and what to select, beside what it covered, the inventory among the kinds that the share counts", () => {
    const namespaces = Array.from({ length: 13 }, (_, index) => `ns-${index + 1}`);
    const some = (which: ProviderSource, notFollowed: boolean): ProviderSource => ({
      ...which,
      cover: { over: "namespaces", namespaces, after: [refused] },
      notFollowed,
      readAt: 42,
    });
    const deployments = { ...source("deployments", []), noun: "Deployments of the providers" };
    const inventory = { ...source("inventory", []), noun: "Provider objects of clusterctl" };
    const notices = providersNotices({ sources: [some(deployments, false)], inventory: some(inventory, true) });

    expect(notices.map((notice) => notice.id)).toEqual([
      "inventory:not-followed",
      "inventory:cover",
      "deployments:cover",
    ]);
    expect(notices[0]).toEqual({
      id: "inventory:not-followed",
      text: "The Provider objects of clusterctl were read once, at {time}, and are not followed. Freelens watches each kind of the providers in each namespace that it reads, within 25 watches: 2 kinds in 13 namespaces take more. Select fewer namespaces to have them followed.",
      messages: [],
      permission: undefined,
      at: 42,
    });
    expect(notices[1].text).toBe(
      `The Provider objects of clusterctl were read in ${namespaces.join(", ")} alone, after a refusal over the whole cluster.`,
    );
  });

  it("say a read of one namespace with that namespace and the permission, and Not known with them for a provider that it does not answer for", () => {
    const one: ProviderSource = {
      ...source("deployments", [deployment("capi-controller-manager", "capi-system", "cluster-api")]),
      noun: "Deployments of the providers",
      resource: "deployments",
      group: "apps",
      cover: { over: "namespaces", namespaces: ["capi-system"], after: [] },
    };
    const rows = providerRows(
      input({
        providers: { sources: [one] },
        controllers: { state: "given", record: { "cluster-api": { available: true } } },
      }),
    );
    const kubeadm = rowOf(rows, "bootstrap-kubeadm")?.controller;

    expect(providersNotices({ sources: [one] }).map((notice) => [notice.text, notice.permission])).toEqual([
      [
        "The Deployments of the providers were read in capi-system alone.",
        "Reading the rest takes list and watch on deployments of apps over the whole cluster, with list on namespaces.",
      ],
    ]);
    expect(rowOf(rows, "cluster-api")?.controller).toEqual({ state: "known", availability: { available: true } });
    expect(kubeadm).toEqual({
      state: "not-known",
      why: "not-covered",
      namespaces: ["capi-system"],
      permission: "list and watch on deployments of apps over the whole cluster, with list on namespaces",
    });
    expect(kubeadm === undefined ? undefined : controllerWhy(kubeadm)).toBe(
      "The controllers were read in capi-system alone: reading the rest takes list and watch on deployments of apps over the whole cluster, with list on namespaces.",
    );
  });

  it("say a read over none, every Controller Not known with that reason and the permission", () => {
    const none: ProviderSource = {
      ...source("deployments", []),
      noun: "Deployments of the providers",
      resource: "deployments",
      group: "apps",
      cover: { over: "namespaces", namespaces: [], after: [] },
    };
    const rows = providerRows(input({ providers: { sources: [none] } }));

    expect(providersNotices({ sources: [none] }).map((notice) => notice.text)).toEqual([
      "The Deployments of the providers were read in no namespace, since Freelens knows none of this cluster.",
    ]);
    for (const row of rows) {
      expect(row.controller, row.label).toEqual({
        state: "not-known",
        why: "not-covered",
        namespaces: [],
        permission: "list and watch on deployments of apps over the whole cluster, with list on namespaces",
      });
      expect(controllerWhy(row.controller), row.label).toBe(
        "The controllers were read in no namespace, since Freelens knows none of this cluster: reading the rest takes list and watch on deployments of apps over the whole cluster, with list on namespaces.",
      );
    }
  });

  it("give, on a cluster that does not serve the Clusters at v1beta2, Version and Namespace N/A and Controller Not known, each with its tooltip", () => {
    const [provider] = ofKind<KubeObjectData>(fixtureSet("no-status"), "Provider");
    const rows = providerRows(input({ servesClusters: false, inventory: [provider] }));

    for (const row of rows) {
      expect([row.version, row.namespace, row.controller], row.label).toEqual([
        { state: "na", why: "clusters-not-served" },
        { state: "na", why: "clusters-not-served" },
        { state: "not-known", why: "clusters-not-served" },
      ]);
      expect(versionWords(row).tooltip).toBe(
        "The providers are read only where the cluster serves the Clusters at v1beta2.",
      );
      expect(controllerWhy(row.controller)).toBe(
        "The providers are read only where the cluster serves the Clusters at v1beta2.",
      );
    }
  });

  it("give, on a cluster that serves no Provider of clusterctl, the versions from the operator, no notice, and the tooltip of an N/A", () => {
    const object = operatorObject("InfrastructureProvider", "docker", "capd-system", "v1.14.4", "v1.14.4", "True");
    const providers: ProvidersObjects = { sources: [source("deployments", []), source("controllers", [object])] };
    const rows = providerRows(input({ providers }));

    expect(rowOf(rows, "infrastructure-docker")?.version).toEqual({
      state: "operator",
      values: [{ installed: "v1.14.4", wanted: undefined }],
      inventory: [],
    });
    expect(providersNotices(providers)).toEqual([]);

    const core = rowOf(rows, "cluster-api");

    expect(core?.version).toEqual({ state: "na", why: "inventory-not-served" });
    expect(core === undefined ? undefined : versionWords(core).tooltip).toContain("serves no Provider of clusterctl");
  });
});

describe("the Clusters that each provider serves, on every state of the fixtures", () => {
  it("are every Cluster for the core and the nine Kamaji Clusters for control-plane-kamaji", () => {
    const clusters = STATES.flatMap((state) => ofKind<KubeObjectData>(fixtureSet(state), "Cluster"));
    const rows = new Map(providerRows(input({ clusters })).map((row) => [row.label, row.clusters]));
    const kamaji = clusters.filter((cluster) => cluster.metadata?.name?.startsWith("freelens-capi-kamaji-"));

    expect(rows.get("cluster-api")).toHaveLength(clusters.length);
    expect(kamaji).toHaveLength(9);
    expect(rows.get("control-plane-kamaji")).toEqual(
      kamaji.map((cluster) => `${cluster.metadata?.namespace}/${cluster.metadata?.name}`),
    );
  });
});

describe("the tooltips of an N/A (P10)", () => {
  it("say why the column Namespace is N/A: no object read names it, the read could not hold them with the permission, or the Clusters are not served", () => {
    const named = providerRows(
      input({
        providers: {
          sources: [source("deployments", [deployment("capi-controller-manager", "capi-system", "cluster-api")])],
        },
      }),
    );
    const held: ProviderSource = {
      ...source("controllers", []),
      state: "held",
      items: [],
      resource: "coreproviders",
      group: "operator.cluster.x-k8s.io",
    };
    const refused = providerRows(input({ providers: { sources: [source("deployments", []), held] } }));
    const notServed = providerRows(input({ servesClusters: false }));

    expect(namespaceWords(rowOf(named, "cluster-api") as ProviderRow)).toEqual({
      text: "capi-system",
      tooltip: "capi-system",
    });
    expect(namespaceWords(rowOf(named, "bootstrap-kubeadm") as ProviderRow)).toEqual({
      text: "N/A",
      tooltip: "No object that the read of the providers holds names this provider.",
    });
    expect(namespaceWords(rowOf(refused, "bootstrap-kubeadm") as ProviderRow)).toEqual({
      text: "N/A",
      tooltip:
        "The objects that would name its namespace could not be read: reading them takes list and watch on coreproviders of operator.cluster.x-k8s.io over the whole cluster, with list on namespaces.",
    });
    expect(namespaceWords(rowOf(notServed, "cluster-api") as ProviderRow)).toEqual({
      text: "N/A",
      tooltip: "The providers are read only where the cluster serves the Clusters at v1beta2.",
    });
  });

  it("say why the column Clusters is N/A for a provider that no field of a Cluster names, the core counting every Cluster", () => {
    const objects = fixtureSet("healthy");
    const rows = providerRows(
      input({
        clusters: ofKind<KubeObjectData>(objects, "Cluster"),
        machines: ofKind<KubeObjectData>(objects, "Machine"),
      }),
    );

    expect(clustersWords(rowOf(rows, "cluster-api") as ProviderRow)).toEqual({ text: "1", tooltip: undefined });
    expect(clustersWords(rowOf(rows, "control-plane-kubeadm") as ProviderRow)).toEqual({
      text: "1",
      tooltip: undefined,
    });
    expect(clustersWords(rowOf(rows, "control-plane-kamaji") as ProviderRow)).toEqual({
      text: "N/A",
      tooltip: "No field of a Cluster that was read names a kind of this provider.",
    });
    expect(clustersWords(rowOf(providerRows(input()), "cluster-api") as ProviderRow)).toEqual({
      text: "0",
      tooltip: undefined,
    });
  });

  it("say, in the kinds and the contract of every row, that the definitions could not be listed, with the permission", () => {
    const rows = providerRows(
      input({
        definitions: { state: "not-listed" },
        providers: {
          sources: [
            source("deployments", [
              deployment("capi-controller-manager", "capi-system", "cluster-api"),
              deployment("capd-controller-manager", "capd-system", "infrastructure-docker"),
            ]),
          ],
        },
      }),
    );
    const permission = [
      "The definitions could not be listed: reading them takes list on customresourcedefinitions of apiextensions.k8s.io.",
    ];

    expect(rows.map((row) => row.label)).toEqual(["cluster-api", "infrastructure-docker"]);
    for (const row of rows) {
      expect(kindsWords(row), row.label).toEqual({ text: "N/A", tooltip: permission });
      expect(contractWords(row), row.label).toEqual({ text: "N/A", tooltip: permission });
    }
  });

  it("give the kinds of a row with their versions, its contracts, and the core no contract, with why", () => {
    const rows = providerRows(input());
    const core = rowOf(rows, "cluster-api") as ProviderRow;
    const kubeadm = rowOf(rows, "control-plane-kubeadm") as ProviderRow;

    expect(kindsWords(core)).toEqual({
      text: "2",
      tooltip: [
        "Cluster of cluster.x-k8s.io, served v1beta1, v1beta2, stored v1beta2",
        "Machine of cluster.x-k8s.io, served v1beta2, stored v1beta2",
      ],
    });
    expect(contractWords(core)).toEqual({
      text: "N/A",
      tooltip: ["The definitions of the core carry no contract label."],
    });
    expect(contractWords(kubeadm)).toEqual({ text: "v1beta2, v1beta1", tooltip: [] });
  });
});

const DOCKER = "infrastructure-docker";
const NAMED_BY_DEFINITION = "Named by its definition.";
const NOT_UPDATED =
  "clusterctl wrote the entry of the inventory, and the Cluster API Operator does not update the entry.";

// The row of `infrastructure-docker` from the objects that name it, every source read over the whole cluster.
function dockerRow(
  objects: {
    readonly entries?: readonly KubeObjectData[];
    readonly operators?: readonly KubeObjectData[];
    readonly deployments?: readonly KubeObjectData[];
  },
  options: Partial<ProvidersPartInput> = {},
): ProviderRow {
  const providers: ProvidersObjects = {
    sources: [
      readSource("deployments", objects.deployments ?? []),
      readSource("InfrastructureProvider", objects.operators ?? []),
    ],
    inventory: readSource("inventory", objects.entries ?? []),
  };

  return rowOf(providerRows(input({ providers, ...options })), DOCKER) as ProviderRow;
}

function docker(namespace: string, versions: { readonly wanted?: string; readonly installed?: string }) {
  return operatorOfVersions("InfrastructureProvider", "docker", namespace, versions);
}

function entry(namespace: string, version?: string) {
  return inventoryEntry(DOCKER, namespace, version === undefined ? {} : { version });
}

describe("why an object that names a provider could be there and not be known (SPEC-0016, P11)", () => {
  const rowOf = (inventory: ProviderSource, operator: ProviderSource) =>
    providerRows({
      definitions: { state: "read", items: [] },
      providers: {
        sources: [readSource("deployments", [providerDeployment("m", "ns", DOCKER, "True")]), operator],
        inventory,
      },
      controllers: { state: "given", record: {} },
      clusters: [],
      machines: [],
    })[0];
  const held = { state: "held", failures: [REFUSAL] } as const;

  it("is said of the inventory alone, of the kinds of the operator alone, and of both", () => {
    const inventory = rowOf(readSource("inventory", [], held), readSource("InfrastructureProvider", []))?.unread;
    const operator = rowOf(readSource("inventory", []), readSource("InfrastructureProvider", [], held))?.unread;

    expect(inventory?.inventory).toHaveLength(1);
    expect(inventory).toEqual({
      inventory: inventory?.records,
      operator: [],
      records: inventory?.records,
      deployments: [],
    });
    expect(operator?.operator).toHaveLength(1);
    expect(operator).toEqual({
      inventory: [],
      operator: operator?.records,
      records: operator?.records,
      deployments: [],
    });
  });
});

describe("every object that names a provider (SPEC-0016, P1)", () => {
  it("is kept, the entries and the objects of the operator in the order of their namespaces", () => {
    const row = dockerRow({
      entries: [entry("ns-b", "v1.14.4"), entry("ns-a", "v1.14.3")],
      operators: [docker("ns-d", { installed: "v1.14.4" }), docker("ns-c", { installed: "v1.14.3" })],
    });

    expect(row.inventory.map((each) => each.namespace)).toEqual(["ns-a", "ns-b"]);
    expect(row.operators.map((each) => each.namespace)).toEqual(["ns-c", "ns-d"]);
  });

  it("gives its plain fields: those of an entry, those of an object of the operator with the outcome of the model, and the reason and the time of a Deployment", () => {
    const conditions = ["Ready", "ProviderInstalled", "PreflightCheckPassed"].map((type) => ({ type, status: "True" }));
    const versions = { installed: "v1.14.3", wanted: "v1.14.4" };
    const given = operatorOfVersions("InfrastructureProvider", "docker", "capd-system", versions, conditions);
    const object = {
      ...given,
      spec: { version: versions.wanted, deployment: { replicas: 2 } },
      status: { ...(given.status as object), observedGeneration: 4 },
    } as KubeObjectData;
    const row = dockerRow({
      entries: [
        inventoryEntry(DOCKER, "capd-system", {
          providerName: "docker",
          type: "InfrastructureProvider",
          version: "v1.13.2",
          watchedNamespace: "team-a",
        }),
      ],
      operators: [{ ...object, status: { ...(object.status as object), contract: "v1beta2" } } as KubeObjectData],
      deployments: [
        providerDeployment("capd-controller-manager", "capd-system", DOCKER, "False", {
          reason: "MinimumReplicasUnavailable",
          since: "2026-01-02T00:00:00Z",
        }),
      ],
    });

    expect(row.inventory).toEqual([
      {
        name: DOCKER,
        namespace: "capd-system",
        providerName: "docker",
        type: "InfrastructureProvider",
        version: "v1.13.2",
        watchedNamespace: "team-a",
        createdAt: "2026-01-01T00:00:00Z",
      },
    ]);
    expect(row.operators).toEqual([
      {
        kind: "InfrastructureProvider",
        name: "docker",
        namespace: "capd-system",
        createdAt: "2026-01-01T00:00:00Z",
        status: statusOf(
          { ...object, status: { ...(object.status as object), contract: "v1beta2" } } as KubeObjectData,
          { now: 0 },
        ),
        conditions: conditionsOf(
          { ...object, status: { ...(object.status as object), contract: "v1beta2" } } as KubeObjectData,
          { now: 0 },
        ),
        ready: "True",
        installed: "v1.14.3",
        wanted: "v1.14.4",
        contract: "v1beta2",
        observedGeneration: 4,
        options: [{ id: "replicas", name: "Replicas set", lines: ["2"], copy: false }],
      },
    ]);
    expect(row.operators[0]?.status.health.health).toBe("Healthy");
    expect(row.deployments).toMatchObject([
      { available: "False", reason: "MinimumReplicasUnavailable", since: "2026-01-02T00:00:00Z" },
    ]);
  });

  it("takes the type from the first entry that writes one of the seven, past an unknown one", () => {
    const label = "acme-one";
    const row = rowOf(
      providerRows(
        input({
          inventory: [
            inventoryEntry(label, "ns-b", { type: "AddonProvider" }),
            inventoryEntry(label, "ns-a", { type: "SomethingElse" }),
          ],
        }),
      ),
      label,
    );

    expect(row?.type).toBe("AddonProvider");
    expect(row?.inventory.map((each) => each.type)).toEqual(["SomethingElse", "AddonProvider"]);
  });

  it("takes the type from an entry before the kind of an object of the operator", () => {
    const row = dockerRow({
      entries: [inventoryEntry(DOCKER, "capd-system", { type: "AddonProvider" })],
      operators: [docker("capd-system", {})],
    });

    expect(row.type).toBe("AddonProvider");
  });

  it("says N/A in the source of the column Controller for an object of the operator that is deleting, which has no health", () => {
    const object = docker("capd-system", { installed: "v1.14.4" });
    const row = dockerRow({
      operators: [{ ...object, metadata: { ...object.metadata, deletionTimestamp: "2026-01-02T00:00:00Z" } }],
    });

    expect(row.operators[0]?.status.health.health).toBe("none");
    expect(controllerSourceLines(row)).toEqual(["InfrastructureProvider capd-system/docker: Ready not written, N/A"]);
  });

  it("has a line of its own in the source of the column Controller, two of one name apart by their namespaces, the second alone disagreeing", () => {
    const withReady = (namespace: string, status: string) =>
      operatorOfVersions("InfrastructureProvider", "docker", namespace, { installed: "v1.14.4" }, [
        { type: "Ready", status },
      ]);
    const row = dockerRow({
      operators: [withReady("ns-a", "True"), withReady("ns-b", "False")],
      deployments: [providerDeployment("capd-controller-manager", "ns-a", DOCKER, "True", { availableReplicas: 1 })],
    });
    const health = (index: number) => row.operators[index]?.status.health.health;

    expect(row.disagree).toBe(true);
    expect(controllerSourceLines(row)).toEqual([
      "Deployment ns-a/capd-controller-manager: Available True, 1 available replica",
      `InfrastructureProvider ns-a/docker: Ready True, ${health(0)}`,
      `InfrastructureProvider ns-b/docker: Ready False, ${health(1)}`,
      "The Deployments and the object of the Cluster API Operator do not agree.",
    ]);
  });
});

describe("the column Version (SPEC-0016, P2)", () => {
  it.each([
    ["one bare version", { installed: "v1.14.4", wanted: "v1.14.4" }, "v1.14.4", undefined],
    ["no spec.version", { installed: "v1.14.4" }, "v1.14.4", undefined],
    [
      "a higher version wanted",
      { installed: "v1.14.3", wanted: "v1.14.4" },
      "v1.14.3, wanted v1.14.4",
      "v1.14.3, wanted v1.14.4",
    ],
    [
      "a lower version wanted",
      { installed: "v1.14.4", wanted: "v1.13.0" },
      "v1.14.4, wanted v1.13.0",
      "v1.14.4, wanted v1.13.0",
    ],
    [
      "none installed and one set",
      { wanted: "v1.14.4" },
      "Provisioning v1.14.4",
      ["Provisioning v1.14.4", "No version is installed yet."],
    ],
    ["none installed and none set", {}, "Provisioning", "No version is installed, and none is set yet."],
    [
      "an empty version installed",
      { installed: "", wanted: "v1.14.4" },
      "Provisioning v1.14.4",
      ["Provisioning v1.14.4", "No version is installed yet."],
    ],
    [
      "an empty version set",
      { installed: "", wanted: "" },
      "Provisioning",
      "No version is installed, and none is set yet.",
    ],
  ])("says of one object of the operator, for %s, its words and its tooltip", (_case, versions, text, tooltip) => {
    expect(versionWords(dockerRow({ operators: [docker("capd-system", versions)] }))).toEqual({ text, tooltip });
  });

  it.each([
    [
      "another version than the one installed",
      { installed: "v1.14.4" },
      "v1.13.2",
      "v1.14.4, inventory v1.13.2",
      ["v1.14.4, inventory v1.13.2", NOT_UPDATED],
    ],
    ["the version installed", { installed: "v1.14.4" }, "v1.14.4", "v1.14.4", undefined],
    [
      "the version wanted, which is another than the one installed",
      { installed: "v1.14.3", wanted: "v1.14.4" },
      "v1.14.4",
      "v1.14.3, wanted v1.14.4, inventory v1.14.4",
      ["v1.14.3, wanted v1.14.4, inventory v1.14.4", NOT_UPDATED],
    ],
    [
      "another version than the one being installed",
      { wanted: "v1.14.4" },
      "v1.13.2",
      "Provisioning v1.14.4, inventory v1.13.2",
      ["Provisioning v1.14.4, inventory v1.13.2", "No version is installed yet.", NOT_UPDATED],
    ],
    [
      "the version being installed",
      { wanted: "v1.14.4" },
      "v1.14.4",
      "Provisioning v1.14.4",
      ["Provisioning v1.14.4", "No version is installed yet."],
    ],
    [
      "a version while none is installed or set",
      {},
      "v1.13.2",
      "Provisioning, inventory v1.13.2",
      ["Provisioning, inventory v1.13.2", "No version is installed, and none is set yet.", NOT_UPDATED],
    ],
    ["no version", { installed: "v1.14.4" }, undefined, "v1.14.4", undefined],
  ])(
    "says of one object of the operator beside an entry with %s, its words and its tooltip",
    (_case, versions, inventory, text, tooltip) => {
      const row = dockerRow({
        entries: [entry("capd-system", inventory)],
        operators: [docker("capd-system", versions)],
      });

      expect(versionWords(row)).toEqual({ text, tooltip });
    },
  );

  it("says each distinct value of two objects in the order of the namespaces, by a semicolon, with a line for each object, then the inventory", () => {
    const operators = [
      docker("ns-b", { installed: "v1.14.4" }),
      docker("ns-a", { installed: "v1.14.3", wanted: "v1.14.4" }),
    ];
    const lines = [
      "InfrastructureProvider ns-a/docker: v1.14.3, wanted v1.14.4",
      "InfrastructureProvider ns-b/docker: v1.14.4",
    ];

    expect(versionWords(dockerRow({ operators }))).toEqual({
      text: "v1.14.3, wanted v1.14.4; v1.14.4",
      tooltip: ["v1.14.3, wanted v1.14.4; v1.14.4", ...lines],
    });
    expect(versionWords(dockerRow({ operators, entries: [entry("ns-a", "v1.13.2")] }))).toEqual({
      text: "v1.14.3, wanted v1.14.4; v1.14.4; inventory v1.13.2",
      tooltip: ["v1.14.3, wanted v1.14.4; v1.14.4; inventory v1.13.2", ...lines, NOT_UPDATED],
    });
  });

  it("keeps apart two objects with one version installed of which one alone wants another", () => {
    const operators = [
      docker("ns-a", { installed: "v1.14.3" }),
      docker("ns-b", { installed: "v1.14.3", wanted: "v1.14.4" }),
    ];

    expect(versionWords(dockerRow({ operators })).text).toBe("v1.14.3; v1.14.3, wanted v1.14.4");
  });

  it("says the equal value of two objects once, with a line for each", () => {
    const operators = [docker("ns-a", { installed: "v1.14.4" }), docker("ns-b", { installed: "v1.14.4" })];

    expect(versionWords(dockerRow({ operators }))).toEqual({
      text: "v1.14.4",
      tooltip: ["InfrastructureProvider ns-a/docker: v1.14.4", "InfrastructureProvider ns-b/docker: v1.14.4"],
    });
  });

  it("says Provisioning on the line of each of two objects that have none installed, and no sentence for the two", () => {
    const operators = [docker("ns-a", { wanted: "v1.14.4" }), docker("ns-b", {})];

    expect(versionWords(dockerRow({ operators }))).toEqual({
      text: "Provisioning v1.14.4; Provisioning",
      tooltip: [
        "Provisioning v1.14.4; Provisioning",
        "InfrastructureProvider ns-a/docker: Provisioning v1.14.4",
        "InfrastructureProvider ns-b/docker: Provisioning",
      ],
    });
  });

  it("says Provisioning of an object of the operator with no status, whose activities the model leaves unknown", () => {
    const { status: _status, ...object } = docker("capd-system", { wanted: "v1.14.4" });
    const row = dockerRow({ operators: [object as KubeObjectData] });

    expect(versionWords(row).text).toBe("Provisioning v1.14.4");
    expect(row.operators[0]?.status.activities).toMatchObject({ activities: [], idle: false, unknown: true });
  });

  it("reads an empty version of an entry as none", () => {
    const row = dockerRow({ entries: [entry("ns-a", ""), entry("ns-b", "v1.14.4"), entry("ns-c", "v1.14.3")] });

    expect(row.inventory[0]?.version).toBeUndefined();
    expect(versionWords(row).tooltip).toContain("Provider ns-a/infrastructure-docker: no version");
  });

  it("is N/A as not read yet while a source that could give it is pending, or while no read is started", () => {
    const pending = { state: "pending" } as const;
    const held = { state: "held" } as const;
    const notYet = { text: "N/A", tooltip: "The objects that record a provider were not read yet." };
    const of = (providers: ProvidersObjects) => versionWords(dockerRow({}, { providers }));

    expect(of({ sources: [] })).toEqual(notYet);
    expect(of({ sources: [], inventory: readSource("inventory", [], pending) })).toEqual(notYet);
    expect(
      of({
        sources: [readSource("InfrastructureProvider", [], pending)],
        inventory: readSource("inventory", [], held),
      }),
    ).toEqual(notYet);
    expect(of({ sources: [readSource("deployments", [], pending)], inventory: readSource("inventory", []) })).toEqual({
      text: "N/A",
      tooltip: "No object of the inventory of clusterctl or of the Cluster API Operator names this provider.",
    });
  });

  it("says each distinct version of the entries alone in the order of their namespaces, a line for each entry", () => {
    const two = dockerRow({ entries: [entry("ns-c"), entry("ns-b", "v1.14.3"), entry("ns-a", "v1.14.4")] });
    const one = dockerRow({ entries: [entry("ns-b", "v1.14.4"), entry("ns-a", "v1.14.4")] });

    expect(two.version).toEqual({ state: "inventory", versions: ["v1.14.4", "v1.14.3"] });
    expect(versionWords(two)).toEqual({
      text: "v1.14.4, v1.14.3",
      tooltip: [
        "v1.14.4, v1.14.3",
        "Provider ns-a/infrastructure-docker: v1.14.4",
        "Provider ns-b/infrastructure-docker: v1.14.3",
        "Provider ns-c/infrastructure-docker: no version",
      ],
    });
    expect(versionWords(one)).toEqual({ text: "v1.14.4", tooltip: undefined });
  });

  it("is N/A for an entry with no version, with a sentence of its own, unless a source that could give one was not read", () => {
    const entries = [entry("capd-system")];
    const refused = dockerRow(
      {},
      {
        providers: {
          sources: [readSource("InfrastructureProvider", [], { state: "held" })],
          inventory: readSource("inventory", entries),
        },
      },
    );

    expect(versionWords(dockerRow({ entries }))).toEqual({
      text: "N/A",
      tooltip: "The inventory of clusterctl names this provider, and its entry has no version.",
    });
    expect(versionWords(refused).tooltip).toBe("The InfrastructureProviders could not be read over the whole cluster.");
  });
});

describe("the column Namespace (SPEC-0016, P2)", () => {
  it("is that of the object of the operator, then the one of an entry in another, with the whole text and the entry in its tooltip", () => {
    const operators = [docker("capd-system", { installed: "v1.14.4" })];

    expect(namespaceWords(dockerRow({ operators, entries: [entry("capd-system")] }))).toEqual({
      text: "capd-system",
      tooltip: "capd-system",
    });
    expect(namespaceWords(dockerRow({ operators, entries: [entry("old-system")] }))).toEqual({
      text: "capd-system, inventory old-system",
      tooltip: ["capd-system, inventory old-system", NOT_UPDATED],
    });
  });

  it("is each distinct one of the objects of the operator, in their order, with each other one of the entries", () => {
    const row = dockerRow({
      operators: [docker("ns-c", {}), docker("ns-b", {})],
      entries: [entry("ns-d"), entry("ns-b"), entry("ns-a")],
      deployments: [providerDeployment("capd-controller-manager", "ns-e", DOCKER, "True")],
    });

    expect(row.namespace).toEqual({ state: "known", namespaces: ["ns-b", "ns-c"], inventory: ["ns-a", "ns-d"] });
    expect(namespaceWords(row).text).toBe("ns-b, ns-c, inventory ns-a, ns-d");
  });

  it("is each of the entries alone, before those of the Deployments", () => {
    const row = dockerRow({
      entries: [entry("ns-b"), entry("ns-a")],
      deployments: [providerDeployment("capd-controller-manager", "ns-e", DOCKER, "True")],
    });

    expect(namespaceWords(row)).toEqual({ text: "ns-a, ns-b", tooltip: "ns-a, ns-b" });
  });

  it("passes to the entries, then to the Deployments, where no object of the operator gives a namespace", () => {
    const operators = [docker("", { installed: "v1.14.4" })];
    const deployments = [providerDeployment("capd-controller-manager", "ns-e", DOCKER, "True")];

    expect(namespaceWords(dockerRow({ operators, entries: [entry("ns-a")], deployments })).text).toBe("ns-a");
    expect(namespaceWords(dockerRow({ operators, deployments })).text).toBe("ns-e");
  });

  it("is each distinct one of the Deployments, in the order of the namespaces, where nothing records the provider", () => {
    const row = dockerRow({
      deployments: [
        providerDeployment("a", "ns-b", DOCKER, "True"),
        providerDeployment("b", "ns-a", DOCKER, "True"),
        providerDeployment("c", "ns-b", DOCKER, "True"),
      ],
    });

    expect(row.deployments.map((each) => each.namespace)).toEqual(["ns-b", "ns-a", "ns-b"]);
    expect(row.namespace).toEqual({ state: "known", namespaces: ["ns-a", "ns-b"], inventory: [] });
  });
});

describe("the column Namespace while the read has not ended (SPEC-0016, P2)", () => {
  it("is N/A as not read yet while any source is pending, the Deployments among them, or while no read is started", () => {
    const pending = { state: "pending" } as const;
    const notYet = { text: "N/A", tooltip: "The objects that would name its namespace were not read yet." };
    const of = (providers: ProvidersObjects) => namespaceWords(dockerRow({}, { providers }));

    expect(of({ sources: [] })).toEqual(notYet);
    expect(of({ sources: [readSource("deployments", [], pending)], inventory: readSource("inventory", []) })).toEqual(
      notYet,
    );
    expect(of({ sources: [readSource("deployments", [])], inventory: readSource("inventory", [], pending) })).toEqual(
      notYet,
    );
  });
});

describe("what records a provider (SPEC-0016, P3)", () => {
  const entries = [entry("ns-b", "v1.14.4"), entry("ns-a", "v1.14.4")];
  const operators = [docker("ns-d", { installed: "v1.14.4" }), docker("ns-c", { installed: "v1.14.4" })];
  const manager = providerDeployment("capd-controller-manager", "capd-system", DOCKER, "True");
  const part = { over: "namespaces", namespaces: ["team-a"], after: [] } as const;
  const refusal = { refused: true, message: "it is forbidden" };
  const recorded = (providers: ProvidersObjects) => dockerRow({}, { providers }).recordedBy;

  it("is clusterctl, Operator or the two, with every object that names it", () => {
    expect(dockerRow({ entries }).recordedBy).toEqual({
      word: "clusterctl",
      lines: ["Provider ns-a/infrastructure-docker", "Provider ns-b/infrastructure-docker"],
    });
    expect(dockerRow({ operators }).recordedBy).toEqual({
      word: "Operator",
      lines: ["InfrastructureProvider ns-c/docker", "InfrastructureProvider ns-d/docker"],
    });
    expect(dockerRow({ entries, operators }).recordedBy).toEqual({
      word: "clusterctl and Operator",
      lines: [
        "Provider ns-a/infrastructure-docker",
        "Provider ns-b/infrastructure-docker",
        "InfrastructureProvider ns-c/docker",
        "InfrastructureProvider ns-d/docker",
        NOT_UPDATED,
      ],
    });
  });

  it("is Not recorded where neither names it and the two were read whole, with the Deployments and the definitions that do", () => {
    expect(dockerRow({ deployments: [manager] }).recordedBy).toEqual({
      word: "Not recorded",
      lines: ["Named by Deployment capd-system/capd-controller-manager.", NAMED_BY_DEFINITION],
    });
    expect(dockerRow({}).recordedBy).toEqual({
      word: "Not recorded",
      lines: [NAMED_BY_DEFINITION, "Deleting a provider leaves its definitions."],
    });
    expect(rowOf(providerRows(input({ inventory: [] })), "cluster-api")?.recordedBy.lines).toEqual([
      "Named by its 2 definitions.",
      "Deleting a provider leaves its definitions.",
    ]);
  });

  it("counts a source that the cluster does not serve, and one read once and not followed, as read", () => {
    const inventory = readSource("inventory", []);
    const kind = readSource("InfrastructureProvider", []);
    const deployments = readSource("deployments", []);

    expect(recorded({ sources: [deployments, kind] }).word).toBe("Not recorded");
    expect(recorded({ sources: [deployments], inventory }).word).toBe("Not recorded");
    expect(recorded({ sources: [deployments] }).word).toBe("Not recorded");
    expect(recorded({ sources: [], inventory }).word).toBe("Not recorded");
    expect(
      recorded({
        sources: [deployments, readSource("InfrastructureProvider", [], { notFollowed: true })],
        inventory: readSource("inventory", [], { notFollowed: true }),
      }).word,
    ).toBe("Not recorded");
  });

  it("does not wait for the Deployments, which record nothing, held back, read in part or pending, and then does not say that the definitions alone are left", () => {
    for (const options of [{ state: "held", failures: [refusal] }, { cover: part }, { state: "pending" }] as const) {
      expect(
        recorded({
          sources: [readSource("deployments", [], options), readSource("InfrastructureProvider", [])],
          inventory: readSource("inventory", []),
        }),
      ).toEqual({
        word: "Not recorded",
        lines: [NAMED_BY_DEFINITION],
      });
    }
    expect(recorded({ sources: [], inventory: readSource("inventory", []) }).lines).toEqual([NAMED_BY_DEFINITION]);
  });

  it("is Not known while a source that could name it was held back or read in some namespaces alone, with the sentence of each", () => {
    const inventoryHeld =
      "The Provider objects of clusterctl could not be read over the whole cluster: reading them takes list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster.";
    const operatorHeld =
      "The InfrastructureProviders could not be read over the whole cluster: reading them takes list and watch on infrastructureproviders of operator.cluster.x-k8s.io over the whole cluster.";
    const inventoryPart =
      "The Provider objects of clusterctl were read in team-a alone, and not over the whole cluster: reading the rest takes list and watch on providers of clusterctl.cluster.x-k8s.io over the whole cluster, with list on namespaces.";
    const operatorPart =
      "The InfrastructureProviders were read in team-a alone, and not over the whole cluster: reading the rest takes list and watch on infrastructureproviders of operator.cluster.x-k8s.io over the whole cluster, with list on namespaces.";
    const held = { state: "held", failures: [refusal] } as const;
    const deployments = readSource("deployments", [manager]);
    const of = (inventory: Parameters<typeof readSource>[2], operator: Parameters<typeof readSource>[2]) =>
      recorded({
        sources: [deployments, readSource("InfrastructureProvider", [], operator)],
        inventory: readSource("inventory", [], inventory),
      });

    expect(of(held, {})).toEqual({ word: "Not known", lines: [inventoryHeld] });
    expect(of({}, held)).toEqual({ word: "Not known", lines: [operatorHeld] });
    expect(of({ cover: part }, {})).toEqual({ word: "Not known", lines: [inventoryPart] });
    expect(of({}, { cover: part })).toEqual({ word: "Not known", lines: [operatorPart] });
    expect(of({ cover: part }, held)).toEqual({ word: "Not known", lines: [operatorHeld, inventoryPart] });
  });

  it("is Not known while a source that could name it is pending, or while no read is started", () => {
    const notYet = { word: "Not known", lines: ["The objects that record a provider were not read yet."] };
    const pending = { state: "pending" } as const;
    const deployments = readSource("deployments", []);

    expect(recorded({ sources: [deployments], inventory: readSource("inventory", [], pending) })).toEqual(notYet);
    expect(
      recorded({
        sources: [deployments, readSource("InfrastructureProvider", [], pending)],
        inventory: readSource("inventory", []),
      }),
    ).toEqual(notYet);
    expect(recorded({ sources: [] })).toEqual(notYet);
  });

  it("is Not known where the cluster does not serve the Clusters at v1beta2, where the read does not start", () => {
    const notServed = {
      word: "Not known",
      lines: ["The providers are read only where the cluster serves the Clusters at v1beta2."],
    };

    expect(dockerRow({}, { servesClusters: false, providers: { sources: [] } }).recordedBy).toEqual(notServed);
    expect(dockerRow({ entries }, { servesClusters: false }).recordedBy).toEqual(notServed);
  });

  it("names, under clusterctl or Operator, the other source that was not read whole", () => {
    const refused = recorded({
      sources: [
        readSource("CoreProvider", [], { state: "held", failures: [refusal] }),
        readSource("InfrastructureProvider", [], { cover: part }),
        readSource("BootstrapProvider", []),
      ],
      inventory: readSource("inventory", [entry("ns-a")]),
    });
    const inPart = recorded({
      sources: [readSource("InfrastructureProvider", [docker("ns-c", {})])],
      inventory: readSource("inventory", [], { cover: part }),
    });
    const pending = recorded({
      sources: [readSource("InfrastructureProvider", [docker("ns-c", {})])],
      inventory: readSource("inventory", [], { state: "pending" }),
    });

    expect(refused).toEqual({
      word: "clusterctl",
      lines: [
        "Provider ns-a/infrastructure-docker",
        "The CoreProviders and InfrastructureProviders were not read over the whole cluster: whether they record this provider too is not known.",
      ],
    });
    expect(pending).toEqual(inPart);
    expect(inPart).toEqual({
      word: "Operator",
      lines: [
        "InfrastructureProvider ns-c/docker",
        "The Provider objects of clusterctl were not read over the whole cluster: whether they record this provider too is not known.",
      ],
    });
  });
});
