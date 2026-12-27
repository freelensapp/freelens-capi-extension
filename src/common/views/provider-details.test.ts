import { describe, expect, it } from "vitest";
import {
  inventoryEntry,
  operatorOfVersions,
  operatorWithSettings,
  providerDeployment,
  providersOf,
  REFUSAL,
  SENTINEL,
  source,
} from "../../../test/provider-sources";
import { controllersOf } from "./context";
import {
  clustersSectionOf,
  contractCell,
  controllerSectionOf,
  installSectionsOf,
  inventorySectionOf,
  kindsSectionOf,
  providerDrawerStateOf,
} from "./provider-details";
import { contractsOf, contractWords, controllerWhy, kindsWords, providerRows } from "./provider-rows";
import { PROVIDER_LABEL } from "./providers";
import { PROVIDER_DETAILS_WORDS, PROVIDER_WORDS, PROVIDERS_PAGE_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ServedRead, ServedReads } from "./provider-cells";
import type { InstallSection } from "./provider-details";
import type { ProviderRow, ProvidersNotice, ProvidersPartInput } from "./provider-rows";
import type { ProviderSource } from "./providers";

// The cases of SPEC-0016, "Tests", "Unit", for the details of a provider and for the states of its drawer: the contract
// declared, reported and none (P7); each section with its rows, with none and under a refusal, every line of the table
// of P7 among them; and each state of the drawer (P12, "The states that are not the happy one").

const DOCKER = "infrastructure-docker";

function definition(...contracts: readonly string[]): KubeObjectData {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: {
      name: "devclusters.infrastructure.cluster.x-k8s.io",
      labels: {
        [PROVIDER_LABEL]: DOCKER,
        ...Object.fromEntries(contracts.map((contract) => [`cluster.x-k8s.io/${contract}`, contract])),
      },
    },
    spec: { group: "infrastructure.cluster.x-k8s.io", names: { kind: "DevCluster" }, versions: [] },
  };
}

// The row of a provider, from its definition, `undefined` where the definitions could not be listed, and the contract
// that each of its objects of the operator reports.
function rowOf(declared: readonly string[] | undefined, ...reported: readonly (string | undefined)[]): ProviderRow {
  const operators = reported.map((contract, index) => {
    const object = operatorOfVersions("InfrastructureProvider", "docker", `ns-${index}`, {});

    return { ...object, status: { ...(object.status as object), contract } } as KubeObjectData;
  });
  const [row] = providerRows({
    definitions: declared === undefined ? { state: "not-listed" } : { state: "read", items: [definition(...declared)] },
    providers: providersOf(source("InfrastructureProvider", operators)),
    controllers: { state: "given", record: {} },
    clusters: [],
    machines: [],
  });

  return row;
}

describe("the Contract of the Summary (P7, fact 4)", () => {
  it.each([
    ["the contracts declared, newest first", ["v1beta1", "v1beta2"], [], "v1beta2, v1beta1"],
    ["the same contract declared and reported, once", ["v1beta2"], ["v1beta2"], "v1beta2"],
    ["a contract reported that none declares, after them", ["v1beta2"], ["v1beta1"], "v1beta2, reported v1beta1"],
    ["a contract reported alone", [], ["v1beta1"], "reported v1beta1"],
    ["one that two objects report, once", [], ["v1beta1", "v1beta1"], "reported v1beta1"],
  ] as const)("shows %s", (_what, declared, reported, text) => {
    expect(contractCell(rowOf(declared, ...reported))).toEqual({ text, tooltip: [] });
  });

  it("is N/A with why where none is declared and none is reported", () => {
    expect(contractCell(rowOf([], undefined))).toEqual({
      text: "N/A",
      tooltip: ["No definition of this provider declares a contract."],
    });
  });

  it("says that the definitions were not listed, beside the contract that the operator reports as with none", () => {
    expect(contractCell(rowOf(undefined, undefined))).toEqual({
      text: "N/A",
      tooltip: [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission],
    });
    expect(contractCell(rowOf(undefined, "v1beta1"))).toEqual({
      text: "reported v1beta1",
      tooltip: [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission],
    });
  });

  it("gives the search each contract once, as written", () => {
    expect(contractsOf(rowOf(["v1beta2"], "v1beta1", "v1beta2"))).toEqual(["v1beta2", "v1beta1"]);
  });
});

// The row of a label, from the parts that a case gives.
function rowWith(label: string, input: Partial<ProvidersPartInput>): ProviderRow {
  const row = providerRows({
    definitions: { state: "read", items: [] },
    providers: providersOf(source("deployments", [])),
    controllers: { state: "given", record: {} },
    clusters: [],
    machines: [],
    ...input,
  }).find((each) => each.label === label);

  if (row === undefined) throw new Error(`No row ${label}`);
  return row;
}

function kindOf(
  label: string,
  group: string,
  kind: string,
  versions: readonly { readonly name: string; readonly served?: boolean; readonly storage?: boolean }[] = [],
  contracts: readonly string[] = [],
): KubeObjectData {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: {
      name: `${kind.toLowerCase()}s.${group}`,
      labels: {
        [PROVIDER_LABEL]: label,
        ...Object.fromEntries(contracts.map((contract) => [`cluster.x-k8s.io/${contract}`, contract])),
      },
    },
    spec: { group, names: { kind }, versions },
  };
}

const INFRASTRUCTURE = "infrastructure.cluster.x-k8s.io";
const DEV_CLUSTER = kindOf(DOCKER, INFRASTRUCTURE, "DevCluster");

describe("the section Controller (The details, 2)", () => {
  const definitions = { state: "read", items: [DEV_CLUSTER] } as const;

  it("has a row for each Deployment, by its namespace and then its name", () => {
    const row = rowWith(DOCKER, {
      providers: providersOf(
        source("deployments", [
          providerDeployment("a", "ns-b", DOCKER, "True", { availableReplicas: 2 }),
          providerDeployment("c", "ns-a", DOCKER, "False", { since: "2026-01-02T00:00:00Z" }),
          providerDeployment("b", "ns-a", DOCKER, undefined),
        ]),
      ),
    });

    expect(controllerSectionOf(row)).toEqual({
      deployments: [
        { name: "b", namespace: "ns-a", available: "not written", since: undefined, replicas: "0" },
        {
          name: "c",
          namespace: "ns-a",
          available: "False, MinimumReplicasUnavailable",
          since: { state: "written", text: "2026-01-02T00:00:00Z" },
          replicas: "0",
        },
        {
          name: "a",
          namespace: "ns-b",
          available: "True, MinimumReplicasAvailable",
          since: { state: "written", text: "2026-12-01T09:00:00Z" },
          replicas: "2",
        },
      ],
      none: [],
      disagree: undefined,
    });
  });

  it("shows the status alone of an Available with no reason", () => {
    const deployment = providerDeployment("a", "ns-a", DOCKER, "True", { reason: "" });
    const row = rowWith(DOCKER, { providers: providersOf(source("deployments", [deployment])) });

    expect(controllerSectionOf(row).deployments[0]?.available).toBe("True");
  });

  it("says why there is none: the controller not known, by the words of its column", () => {
    const none = rowWith(DOCKER, { definitions, controllers: { state: "not-read", record: {} } });
    const refused = rowWith(DOCKER, {
      definitions,
      providers: providersOf(source("deployments", [], { state: "held", failures: [REFUSAL] })),
      controllers: { state: "held", record: {} },
    });

    for (const row of [none, refused]) {
      expect(controllerWhy(row.controller)).toBeDefined();
      expect(controllerSectionOf(row)).toEqual({
        deployments: [],
        none: [controllerWhy(row.controller)],
        disagree: undefined,
      });
    }
    expect(controllerSectionOf(refused).none).not.toEqual(controllerSectionOf(none).none);
  });

  it("says that no Deployment was read where an object of the operator gives the controller", () => {
    const object = operatorOfVersions("InfrastructureProvider", "docker", "ns-a", {}, [
      { type: "Ready", status: "True" },
    ]);
    const providers = providersOf(source("deployments", []), source("InfrastructureProvider", [object]));
    const row = rowWith(DOCKER, { providers, controllers: controllersOf({ providers }) });

    expect(controllerWhy(row.controller)).toBeUndefined();
    expect(controllerSectionOf(row).none).toEqual([PROVIDER_DETAILS_WORDS.noDeployment]);
  });

  describe("says that the Deployments were not read whole, beside an object of the operator (P11)", () => {
    const REFUSED =
      "The Deployments of the providers could not be read over the whole cluster: reading them takes list and watch on deployments of apps over the whole cluster.";
    const IN_PART =
      "The Deployments of the providers were read in ns-x alone, and not over the whole cluster: reading the rest takes list and watch on deployments of apps over the whole cluster, with list on namespaces.";
    const ready = { type: "Ready", status: "True" };
    const rowOfOperator = (deployments: Partial<ProviderSource>, ...written: readonly (readonly Written[])[]) => {
      const objects = written.map((conditions, index) =>
        operatorOfVersions("InfrastructureProvider", "docker", `ns-${index}`, {}, conditions),
      );
      const providers = providersOf(source("deployments", [], deployments), source("InfrastructureProvider", objects));

      return rowWith(DOCKER, { providers, controllers: controllersOf({ providers }) });
    };

    it.each([
      ["held back", { state: "held", failures: [REFUSAL] }, REFUSED],
      ["read in some namespaces", { cover: { over: "namespaces", namespaces: ["ns-x"], after: [] } }, IN_PART],
      ["not read yet", { state: "pending" }, PROVIDER_WORDS.notReadYet],
    ] as const)("%s, where the object gives the controller", (_what, deployments, words) => {
      const row = rowOfOperator(deployments, [ready]);

      expect(row.unread.operator).toEqual([]);
      expect(controllerSectionOf(row).none).toEqual([words]);
    });

    it.each([
      ["writes no Ready", "no-ready", [[]]],
      ["does not agree with another", "operators-disagree", [[ready], [{ ...ready, status: "False" }]]],
    ] as const)("where the object %s", (_what, why, written) => {
      const row = rowOfOperator({ state: "held", failures: [REFUSAL] }, ...written);

      expect(row.controller).toMatchObject({ state: "not-known", why });
      expect(controllerSectionOf(row).none).toEqual([REFUSED, controllerWhy(row.controller)]);
    });
  });

  it("says that the Deployments and the operator do not agree", () => {
    const object = operatorOfVersions("InfrastructureProvider", "docker", "ns-a", {}, [
      { type: "Ready", status: "True" },
    ]);
    const row = rowWith(DOCKER, {
      providers: providersOf(
        source("deployments", [providerDeployment("a", "ns-a", DOCKER, "False")]),
        source("InfrastructureProvider", [object]),
      ),
    });

    expect(controllerSectionOf(row).disagree).toBe(PROVIDER_WORDS.disagree);
  });
});

type Written = {
  readonly type: string;
  readonly status: string;
  readonly reason?: string;
  readonly message?: string;
};

interface OperatorOptions {
  readonly namespace?: string;
  readonly wanted?: string;
  readonly installed?: string;
  readonly generation?: number;
  readonly observedGeneration?: number;
  readonly deleting?: boolean;
}

function operatorOf(conditions: readonly Written[], options: OperatorOptions = {}): KubeObjectData {
  const { namespace = "capd-system", wanted, installed, generation, observedGeneration, deleting = false } = options;
  const object = operatorOfVersions(
    "InfrastructureProvider",
    "docker",
    namespace,
    { ...(wanted === undefined ? {} : { wanted }), ...(installed === undefined ? {} : { installed }) },
    conditions,
  );

  return {
    ...object,
    metadata: {
      ...object.metadata,
      ...(generation === undefined ? {} : { generation }),
      ...(deleting ? { deletionTimestamp: "2026-01-01T00:00:30Z", finalizers: ["provider.cluster.x-k8s.io"] } : {}),
    },
    status: { ...(object.status as object), ...(observedGeneration === undefined ? {} : { observedGeneration }) },
  } as KubeObjectData;
}

function installOf(...objects: readonly KubeObjectData[]): readonly InstallSection[] {
  return installSectionsOf(
    rowWith(DOCKER, {
      definitions: { state: "read", items: [DEV_CLUSTER] },
      providers: providersOf(source("deployments", []), source("InfrastructureProvider", objects)),
    }),
  );
}

describe("the section Install and upgrade (The details, 3; P7, P9)", () => {
  const PREFLIGHT = { type: "PreflightCheckPassed", status: "True" };
  const INSTALLED = { type: "ProviderInstalled", status: "True" };
  const UPGRADED = { type: "ProviderUpgraded", status: "True" };
  const READY = { type: "Ready", status: "True" };
  // The lines beside each of the four, or in its place, by its type.
  const remarksOf = (conditions: readonly Written[], options?: OperatorOptions) =>
    Object.fromEntries(
      (installOf(operatorOf(conditions, options))[0]?.conditions ?? []).map(({ type, remarks }) => [type, remarks]),
    );

  it("is none with no object of the operator", () => {
    expect(installOf()).toEqual([]);
  });

  it("is one for each object of the operator, told by its kind, its namespace and its name", () => {
    const sections = installOf(
      operatorOf([READY], { namespace: "ns-b", installed: "v1.15.1" }),
      operatorOf([], { namespace: "ns-a", installed: "v1.14.4" }),
    );

    expect(sections.map(({ object, installed }) => [object, installed])).toEqual([
      ["InfrastructureProvider ns-a/docker", "v1.14.4"],
      ["InfrastructureProvider ns-b/docker", "v1.15.1"],
    ]);
    expect(sections.map(({ conditions }) => conditions.length)).toEqual([0, 4]);
  });

  it("shows the version wanted as written, also where it is the one installed, and says that it can be a choice of the operator", () => {
    expect(installOf(operatorOf([], { installed: "v1.15.1", wanted: "v1.15.1" }))[0]).toMatchObject({
      installed: "v1.15.1",
      wanted: { text: "v1.15.1", tooltip: PROVIDER_DETAILS_WORDS.wantedNote },
    });
  });

  it("says that nothing is installed yet and that the operator chooses the version", () => {
    expect(installOf(operatorOf([]))[0]).toMatchObject({
      installed: "None yet",
      wanted: { text: "Not set: the operator chooses it", tooltip: undefined },
    });
  });

  it("shows the generation only while the operator observed an older one", () => {
    const generationOf = (generation: number, observedGeneration: number) =>
      installOf(operatorOf([READY], { generation, observedGeneration }))[0]?.generation;

    expect(generationOf(3, 2)).toBe("generation 3, observed 2");
    expect(generationOf(3, 3)).toBeUndefined();
  });

  it("says in the place of the four that the operator did not read the object, or that it did and wrote none", () => {
    expect(installOf(operatorOf([]))[0]).toMatchObject({
      unwritten: "Not written: the operator did not read this object yet.",
      conditions: [],
    });
    expect(installOf(operatorOf([], { observedGeneration: 1 }))[0]).toMatchObject({
      unwritten: "Not written: the operator read this object. If this lasts, its log says why.",
      conditions: [],
    });
  });

  it("keeps the other conditions where none of the four is written, and says so", () => {
    const [section] = installOf(operatorOf([{ type: "Custom", status: "True" }]));

    expect(section?.unwritten).toBe(PROVIDER_DETAILS_WORDS.notReadYet);
    expect(section?.others.map(({ condition }) => condition.type)).toEqual(["Custom"]);
  });

  it("shows the four in the order of the work, whatever the order in which they are written, and every other apart", () => {
    const [section] = installOf(
      operatorOf([READY, { type: "Custom", status: "False" }, UPGRADED, INSTALLED, PREFLIGHT]),
    );

    expect(section?.unwritten).toBeUndefined();
    expect(section?.conditions.map(({ name, view, remarks }) => [name, view?.condition.type, remarks])).toEqual([
      ["Preflight checks", "PreflightCheckPassed", []],
      ["Installed", "ProviderInstalled", []],
      ["Upgraded", "ProviderUpgraded", []],
      ["Controller ready", "Ready", []],
    ]);
    expect(section?.conditions[0]?.view?.since).toEqual({ state: "written", text: "2026-01-01T00:00:00Z" });
    expect(section?.others.map(({ condition }) => condition.type)).toEqual(["Custom"]);
  });

  it("says that the preflight checks are not written where another of the four is", () => {
    expect(remarksOf([INSTALLED]).PreflightCheckPassed).toEqual(["Not written."]);
  });

  it.each([
    ["the preflight checks refused it", [{ ...PREFLIGHT, status: "False" }]],
    ["the preflight checks are not written", [UPGRADED]],
  ])("says of Installed, absent, that the preflight checks have not passed where %s", (_what, conditions) => {
    expect(remarksOf(conditions).ProviderInstalled).toEqual(["Not written: the preflight checks have not passed."]);
  });

  it("says of Installed, absent after the preflight checks, that a later step has not ended", () => {
    expect(remarksOf([PREFLIGHT]).ProviderInstalled).toEqual([
      "Not written: a later step has not ended. If this lasts, the log of the operator says why.",
    ]);
  });

  it.each(["False", "Unknown"])("says of Installed %s that the version installed stays", (status) => {
    const conditions = [PREFLIGHT, { ...INSTALLED, status }];

    expect(remarksOf(conditions, { installed: "v1.14.4" }).ProviderInstalled).toEqual([
      "v1.14.4 stays installed: a later step failed.",
    ]);
    // Nothing is installed, or the object goes: no version stays.
    expect(remarksOf(conditions).ProviderInstalled).toEqual([]);
    expect(remarksOf(conditions, { installed: "v1.14.4", deleting: true }).ProviderInstalled).toEqual([]);
  });

  it("says no version stays while Installed is True", () => {
    expect(remarksOf([PREFLIGHT, INSTALLED], { installed: "v1.14.4" }).ProviderInstalled).toEqual([]);
  });

  it("says of Upgraded, absent, that only an upgrade writes it", () => {
    expect(remarksOf([PREFLIGHT, INSTALLED]).ProviderUpgraded).toEqual(["Not written: only an upgrade writes it."]);
  });

  it("says of Controller ready, absent, that it follows the install, with no note on its reason", () => {
    const ready = installOf(operatorOf([PREFLIGHT]))[0]?.conditions[3];

    expect(ready?.remarks).toEqual(["Not written: it follows the install."]);
    expect(ready?.tooltip).toBeUndefined();
  });

  it("says in the tooltip of Controller ready, and of no other, when its reason is rewritten", () => {
    expect(installOf(operatorOf([PREFLIGHT, INSTALLED, READY]))[0]?.conditions.map(({ tooltip }) => tooltip)).toEqual([
      undefined,
      undefined,
      undefined,
      "The operator rewrites the reason and the message only when the status changes.",
    ]);
  });

  it.each([
    ["False", [{ ...INSTALLED, status: "False" }, READY]],
    ["not written", [READY]],
  ])("says that Controller ready is not updated while Installed is %s", (_what, conditions) => {
    expect(remarksOf(conditions).Ready).toEqual(["Not updated while Installed is not True."]);
  });

  it("shows of an address in a message its scheme, its host and its port alone", () => {
    const message = "failed to fetch https://user:password@host.example:8443/path?query=1 from the repository";
    const conditions = [PREFLIGHT, { ...INSTALLED, status: "False", reason: "ComponentsFetchError", message }];
    const [section] = installOf(operatorOf(conditions));
    const text = JSON.stringify(section?.conditions);

    expect(section?.conditions[1]?.view?.lines[0]?.text).toContain("https://host.example:8443");
    for (const hidden of ["user", "password", "/path", "query"]) expect(text).not.toContain(hidden);
  });

  it("holds the settings of P9, and no text of another member of the spec", () => {
    const object = operatorWithSettings("InfrastructureProvider", "docker", "capd-system");
    const sections = installOf(object);

    expect(JSON.stringify(object)).toContain(SENTINEL);
    expect(sections[0]?.options.map(({ id }) => id)).toEqual(expect.arrayContaining(["configSecret", "replicas"]));
    expect(JSON.stringify(sections)).not.toContain(SENTINEL);
  });
});

describe("the section Inventory (The details, 4)", () => {
  const inventoryOf = (inventory: ProviderSource) =>
    inventorySectionOf(
      rowWith(DOCKER, {
        definitions: { state: "read", items: [DEV_CLUSTER] },
        providers: { ...providersOf(source("deployments", [])), inventory },
      }),
    );

  it("has every entry that names the provider", () => {
    const section = inventoryOf(
      source("inventory", [
        inventoryEntry(DOCKER, "ns-b", { version: "v1.15.1", watchedNamespace: "team-a" }),
        inventoryEntry(DOCKER, "ns-a", { version: "v1.14.4" }),
      ]),
    );

    expect(section.none).toEqual([]);
    expect(section.entries.map((each) => [each.namespace, each.version, each.watchedNamespace])).toEqual([
      ["ns-a", "v1.14.4", undefined],
      ["ns-b", "v1.15.1", "team-a"],
    ]);
  });

  it("says that no entry names it where the inventory was read whole", () => {
    expect(inventoryOf(source("inventory", []))).toEqual({
      entries: [],
      none: ["No object of the inventory of clusterctl names this provider."],
    });
  });

  it("says that the inventory was not read, and never that no entry names it, under a refusal", () => {
    const { none } = inventoryOf(source("inventory", [], { state: "held", failures: [REFUSAL] }));

    expect(none).toHaveLength(1);
    expect(none[0]).toContain("could not be read over the whole cluster");
  });
});

describe("the section Kinds (The details, 5; P8)", () => {
  it("has a row for each definition, by its group and then its kind, with the page of a kind that has one", () => {
    const row = rowWith("cluster-api", {
      definitions: {
        state: "read",
        items: [
          kindOf("cluster-api", "ipam.cluster.x-k8s.io", "IPAddress", [
            { name: "v1beta2", served: true, storage: true },
            { name: "v1beta1", served: true },
            { name: "v1alpha1", served: false },
          ]),
          kindOf("cluster-api", "cluster.x-k8s.io", "MachineDrainRule", [
            { name: "v1beta2", served: false, storage: true },
          ]),
          kindOf("cluster-api", "cluster.x-k8s.io", "Cluster", [{ name: "v1beta2", served: true }]),
          // A kind of the core that no page lists.
          kindOf("cluster-api", "addons.cluster.x-k8s.io", "ClusterResourceSetBinding", [
            { name: "v1beta2", served: true },
          ]),
        ],
      },
    });
    const contract = { text: "N/A", tooltip: ["The definitions of the core carry no contract label."] };

    expect(contractWords(row).tooltip).toEqual(contract.tooltip);
    expect(kindsSectionOf(row)).toEqual({
      kinds: [
        {
          kind: "ClusterResourceSetBinding",
          group: "addons.cluster.x-k8s.io",
          served: "v1beta2",
          storage: "-",
          contract,
          page: undefined,
        },
        { kind: "Cluster", group: "cluster.x-k8s.io", served: "v1beta2", storage: "-", contract, page: "clusters" },
        {
          kind: "MachineDrainRule",
          group: "cluster.x-k8s.io",
          served: "-",
          storage: "v1beta2",
          contract,
          page: "machine-drain-rules",
        },
        {
          kind: "IPAddress",
          group: "ipam.cluster.x-k8s.io",
          served: "v1beta2, v1beta1",
          storage: "v1beta2",
          contract,
          page: "ip-addresses",
        },
      ],
      none: [],
    });
  });

  it("shows the contracts of a definition, newest first, and of one with none that it declares none", () => {
    const row = rowWith(DOCKER, {
      definitions: {
        state: "read",
        items: [
          kindOf(DOCKER, INFRASTRUCTURE, "DevCluster", [], ["v1beta1", "v1beta2"]),
          kindOf(DOCKER, INFRASTRUCTURE, "Other"),
        ],
      },
    });

    expect(kindsSectionOf(row).kinds.map(({ contract }) => contract)).toEqual([
      { text: "v1beta2, v1beta1", tooltip: [] },
      { text: "N/A", tooltip: ["This definition declares no contract."] },
    ]);
  });

  it("says why there is none, by the words of the column Kinds: no definition, or definitions that were not listed", () => {
    const providers = { ...providersOf(), inventory: source("inventory", [inventoryEntry(DOCKER, "ns-a")]) };
    const none = rowWith(DOCKER, { providers });
    const notListed = rowWith(DOCKER, { providers, definitions: { state: "not-listed" } });

    expect(kindsSectionOf(none)).toEqual({
      kinds: [],
      none: ["No definition that the cluster serves carries the label of this provider."],
    });
    expect(kindsSectionOf(notListed)).toEqual({ kinds: [], none: kindsWords(notListed).tooltip });
    expect(kindsSectionOf(notListed).none[0]).toContain("customresourcedefinitions");
  });
});

describe("the section Clusters (The details, 6; P11)", () => {
  const BOOTSTRAP = "bootstrap.cluster.x-k8s.io";
  const READ: ServedReads = { clusters: { state: "read" }, machines: { state: "read" } };
  const items = [
    kindOf("cluster-api", "cluster.x-k8s.io", "Cluster"),
    DEV_CLUSTER,
    kindOf("bootstrap-kubeadm", BOOTSTRAP, "KubeadmConfig"),
    kindOf("ipam-demo", "ipam.dev.example", "DemoPool"),
    kindOf("other", "dev.example", "Other"),
  ];
  const clusters = [
    ["team-b", "alpha"],
    ["team-a", "beta"],
    ["team-a", "alpha"],
  ].map(([namespace, name]) => ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name, namespace },
    spec: { infrastructureRef: { apiGroup: INFRASTRUCTURE, kind: "DevCluster", name } },
  })) as KubeObjectData[];
  const sectionOf = (label: string, reads: Partial<ServedReads> = {}, input: Partial<ProvidersPartInput> = {}) =>
    clustersSectionOf(rowWith(label, { definitions: { state: "read", items }, clusters, ...input }), {
      ...READ,
      ...reads,
    });
  const PENDING: ServedRead = { state: "pending" };
  const held = (noun: string): ServedRead => ({ state: "held", noun, permission: "list on them" });

  it("has the Clusters that the provider serves, by their names and then their namespaces", () => {
    expect(sectionOf(DOCKER)).toEqual({
      state: "served",
      clusters: [
        { namespace: "team-a", name: "alpha" },
        { namespace: "team-b", name: "alpha" },
        { namespace: "team-a", name: "beta" },
      ],
    });
  });

  it("says that no Cluster names it, with 0, once they are read", () => {
    expect(sectionOf(DOCKER, {}, { clusters: [] })).toEqual({
      state: "none",
      text: "0",
      why: [PROVIDERS_PAGE_WORDS.noClusterServed],
    });
  });

  it("is every Cluster for the core, which waits for none of them", () => {
    expect(sectionOf("cluster-api")).toEqual({ state: "every" });
    expect(sectionOf("cluster-api", {}, { clusters: [] })).toEqual({ state: "every" });
    expect(sectionOf("cluster-api", { clusters: PENDING })).toEqual({ state: "every" });
  });

  it("waits for the Clusters, and for the Machines for a bootstrap provider alone", () => {
    expect(sectionOf(DOCKER, { clusters: PENDING })).toEqual({ state: "pending" });
    expect(sectionOf("bootstrap-kubeadm", { machines: PENDING })).toEqual({ state: "pending" });
    expect(sectionOf(DOCKER, { machines: PENDING }).state).toBe("served");
  });

  it.each([
    ["not started", { state: "not-started" }, PROVIDER_WORDS.clustersNotServed],
    ["not served", { state: "not-served" }, PROVIDERS_PAGE_WORDS.clustersNotServed],
    ["refused", held("Clusters"), PROVIDERS_PAGE_WORDS.notCounted("Clusters", "list on them")],
  ] as const)("is N/A with why, for the core too, where the Clusters are %s", (_what, read, why) => {
    for (const label of ["cluster-api", DOCKER, "bootstrap-kubeadm"]) {
      expect(sectionOf(label, { clusters: read })).toEqual({ state: "none", text: "N/A", why: [why].flat() });
    }
  });

  it("is N/A with why for a bootstrap provider alone where the Machines are refused or not served", () => {
    expect(sectionOf("bootstrap-kubeadm", { machines: held("Machines") })).toEqual({
      state: "none",
      text: "N/A",
      why: [PROVIDERS_PAGE_WORDS.notCounted("Machines", "list on them")].flat(),
    });
    expect(sectionOf("bootstrap-kubeadm", { machines: { state: "not-served" } }).state).toBe("none");
    expect(sectionOf(DOCKER, { machines: held("Machines") }).state).toBe("served");
  });

  it("is N/A with why for a type that no field of a Cluster names, and for a type not known", () => {
    expect(sectionOf("ipam-demo")).toEqual({
      state: "none",
      text: "N/A",
      why: [PROVIDERS_PAGE_WORDS.noClusterField].flat(),
    });
    expect(sectionOf("other")).toMatchObject({ state: "none", text: "N/A" });
  });
});

describe("the state of the drawer (P12, The states that are not the happy one)", () => {
  const row = rowOf(["v1beta2"], undefined);
  const notices: readonly ProvidersNotice[] = ["inventory", "definitions"].map((id) => ({
    id,
    text: id,
    messages: [],
    permission: undefined,
    at: undefined,
  }));
  const page = { ended: true, rows: [row], notices };

  it("is closed with no label", () => {
    expect(providerDrawerStateOf(undefined, page)).toEqual({ state: "closed" });
    expect(providerDrawerStateOf("", { ...page, ended: false })).toEqual({ state: "closed" });
  });

  it("waits for the first rows, whatever the rows are by then", () => {
    expect(providerDrawerStateOf(DOCKER, { ...page, ended: false })).toEqual({ state: "pending", label: DOCKER });
  });

  it("shows the row of the label", () => {
    expect(providerDrawerStateOf(DOCKER, page)).toEqual({ state: "shown", label: DOCKER, row });
  });

  it("finds none for a label that no row holds, with every notice of the page", () => {
    expect(providerDrawerStateOf("infrastructure-dock", page)).toEqual({
      state: "not-found",
      label: "infrastructure-dock",
      notices,
    });
  });
});
