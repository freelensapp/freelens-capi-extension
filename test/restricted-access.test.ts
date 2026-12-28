// The second identity of the restricted session (SPEC-0004, P23), with no cluster: the kinds that it is granted, those
// of the page of the Clusters and of the tree of a Cluster (SPEC-0005, P19) and the events (SPEC-0017, P2, P8), what
// each access lets it read, the objects of RBAC that grant an access, the reviews that ask the cluster about it, the
// refusals that a step expects, and its kubeconfig.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { ipamPoolDefinitions } from "../e2e/scripts/manifests.mts";
import { parseDocuments } from "../e2e/scripts/yaml.mts";
import { expectedClusterResourceSets } from "../integration/__tests__/cluster-resource-sets-checks";
import { CONTROLLERS_NAMESPACE } from "../integration/__tests__/controllers-deployments";
import { SET_BY_TOPOLOGY } from "../integration/__tests__/machine-deployment-expectations";
import { EXPECTED_MACHINES } from "../integration/__tests__/machine-expectations";
import {
  accessObjects,
  accessReviews,
  allows,
  allowsDefinitions,
  allowsProviders,
  CLASS_TEMPLATE_KINDS,
  CLUSTER_CLASS_NAMESPACES,
  CLUSTER_CLASSES_ACCESSES,
  CLUSTER_CLASSES_PAGE_KINDS,
  CLUSTER_RESOURCE_SET_NAMESPACES,
  CLUSTER_RESOURCE_SETS_ACCESSES,
  CLUSTER_RESOURCE_SETS_PAGE_KINDS,
  CLUSTER_TEMPLATE,
  CLUSTERS_PAGE_DEFINITIONS,
  CLUSTERS_PAGE_KINDS,
  CONTROL_PLANE_DEFINITION,
  CONTROL_PLANE_NAMESPACES,
  CONTROL_PLANE_TEMPLATE,
  CONTROL_PLANES_ACCESSES,
  CONTROL_PLANES_PAGE_DEFINITIONS,
  CONTROL_PLANES_PAGE_KINDS,
  DEFINITIONS_PATH,
  DEPLOYMENTS,
  DRAIN_RULE_NAMESPACES,
  DRAIN_RULES_PAGE_KINDS,
  EVENTS,
  EVENTS_ACCESSES,
  EXTENSION_CONFIGS,
  extraObjects,
  grantedToExtensions,
  grantedToProviders,
  grantedWhole,
  HEALTH_CHECK_NAMESPACES,
  HEALTH_CHECKS_ACCESSES,
  HEALTH_CHECKS_PAGE_KINDS,
  IDENTITY,
  IDENTITY_USER,
  INFRASTRUCTURE,
  INFRASTRUCTURE_DEFINITION,
  INFRASTRUCTURE_MACHINE,
  INFRASTRUCTURE_POOL,
  INVENTORY,
  IP_ADDRESS_NAMESPACES,
  IP_ADDRESSES_ACCESSES,
  IP_ADDRESSES_PAGE_KINDS,
  identityObjects,
  KAMAJI_CONTROL_PLANE,
  KAMAJI_CONTROL_PLANE_DEFINITION,
  keyOf,
  kubeconfigOf,
  listPath,
  MACHINE_DEFINITION,
  MACHINE_DEPLOYMENT_NAMESPACES,
  MACHINE_DEPLOYMENTS_ACCESSES,
  MACHINE_DEPLOYMENTS_PAGE_DEFINITIONS,
  MACHINE_DEPLOYMENTS_PAGE_KINDS,
  MACHINE_DRAIN_RULES,
  MACHINE_OWNER_KINDS,
  MACHINE_POOL_DEFINITION,
  MACHINE_POOL_NAMESPACES,
  MACHINE_POOLS_ACCESSES,
  MACHINE_POOLS_PAGE_DEFINITIONS,
  MACHINE_POOLS_PAGE_KINDS,
  MACHINE_TEMPLATE_DEFINITION,
  MACHINES_ACCESSES,
  MACHINES_PAGE_DEFINITIONS,
  MACHINES_PAGE_KINDS,
  NAMED_DEFINITIONS,
  NAMESPACES,
  OPERATOR_KINDS,
  OVERVIEW_KINDS,
  PAGE_KINDS,
  POOL_KINDS,
  PROVIDER_KINDS,
  PROVIDER_LABEL_SELECTOR,
  PROVIDERS_PAGE_KINDS,
  PROVIDERS_READ_KINDS,
  permissionsOf,
  READ_KINDS,
  RUNTIME_EXTENSIONS_ACCESSES,
  RUNTIME_EXTENSIONS_PAGE_KINDS,
  refusedDefinitions,
  refusedLists,
  refusedProviderReads,
  SHOTS_KEPT_IN_VIEW,
  START_PAGE_RULES,
  TREE_KINDS,
  wrongAnswers,
} from "../integration/__tests__/restricted-access";
import { providerTemplatesOf } from "../src/common/views/cluster-class-details";
import { noteWords } from "../src/common/views/cluster-details";
import {
  indexContext,
  machineDeploymentRowOf,
  machineRowOf,
  machineSetRowOf,
  StatusMemo,
} from "../src/common/views/context";
import { rowCells } from "../src/common/views/machine-cells";
import { rowCells as machineDeploymentCells } from "../src/common/views/machine-deployment-cells";
import { rowCells as machineSetCells } from "../src/common/views/machine-set-cells";
import { NO_READS, reduceReads } from "../src/common/views/read-state";
import {
  definitionOf,
  followedObjectsOf,
  followedReferencesOf,
  isClusterApiKind,
  machineObjectReferencesOf,
  poolReferenceOf,
  resolvePool,
} from "../src/common/views/references";
import { Cluster } from "../src/renderer/api/cluster/cluster-v1beta2";
import {
  ClusterctlProvider,
  CONTEXT_MODELS,
  OPERATOR_MODELS,
  ProviderDeployment,
  TREE_MODELS,
} from "../src/renderer/api/context/context-models";
import { ExtensionConfig } from "../src/renderer/api/extension-config/extension-config-v1beta2";
import { MachineDrainRule } from "../src/renderer/api/machine-drain-rule/machine-drain-rule-v1beta2";
import { CAPTURE, fixtureSet, STATES } from "./fixture-sets";
import { READ_NO_DEPLOYMENT } from "./provider-sources";

import type { Access, Kind } from "../integration/__tests__/restricted-access";
import type { KubeObjectData } from "../src/common/status/index";
import type { ReadEvent, ReadFailure } from "../src/common/views/read-state";

const HEALTHY = "freelens-capi-healthy";
const PAUSED = "freelens-capi-paused";
// The definition of the bootstrap configs, which the page of the Machines and that of the MachinePools never read.
const KUBEADM_CONFIGS = "kubeadmconfigs.bootstrap.cluster.x-k8s.io";

const kind = (plural: string) => READ_KINDS.find((each) => each.plural === plural) as Kind;

const CLUSTERS_IN_PAUSED: Access = {
  scope: "namespaces",
  refused: [{ plural: "clusters", namespace: PAUSED }],
  definitions: "list",
};
const MACHINES_IN_BOTH: Access = {
  scope: "namespaces",
  refused: [
    { plural: "machines", namespace: HEALTHY },
    { plural: "machines", namespace: PAUSED },
  ],
  definitions: "list",
};
const BY_NAME: Access = { scope: "namespaces", refused: [], definitions: [CONTROL_PLANE_DEFINITION] };
const OVER_THE_CLUSTER: Access = { scope: "cluster" };
const ACCESSES = [CLUSTERS_IN_PAUSED, MACHINES_IN_BOTH, BY_NAME, OVER_THE_CLUSTER];

type Manifest = Record<string, any>;

function objectsOfKind(objects: readonly Manifest[], kindName: string): Manifest[] {
  return objects.filter((object) => object.kind === kindName);
}

// A kind that a model reads, as the identity is granted it: its group, its version and its plural.
function kindOfModel(model: { crd: { apiVersions: readonly string[]; plural: string } }): Kind {
  const [group, version] = model.crd.apiVersions[0].split("/");

  return { group, version, plural: model.crd.plural };
}

// The kinds of the providers that the tree of the Cluster of each state of the fixtures reads, by `group/Kind`: those
// that the references of the Cluster name, and those that the objects of the Cluster whose references the reads of the
// tree follow name (SPEC-0005, P6), as the read of one Cluster follows them.
function providerKindsOfTheFixtures(): string[] {
  const kinds = new Set<string>();

  for (const state of STATES) {
    const objects = fixtureSet(state) as unknown as KubeObjectData[];
    const ofKind = (kind: string) => objects.filter((object) => object.kind === kind);
    const [cluster] = ofKind("Cluster");
    const references = [
      ...followedReferencesOf(cluster),
      ...followedObjectsOf(cluster, {
        machines: ofKind("Machine"),
        machineDeployments: ofKind("MachineDeployment"),
        machineSets: ofKind("MachineSet"),
        machinePools: ofKind("MachinePool"),
        kubeadmControlPlanes: ofKind("KubeadmControlPlane"),
      }).flatMap(({ object, controlPlane }) => followedReferencesOf(object, controlPlane)),
    ];

    for (const { reference } of references) {
      if (!isClusterApiKind(reference.apiGroup, reference.kind)) kinds.add(`${reference.apiGroup}/${reference.kind}`);
    }
  }
  return [...kinds].sort();
}

describe("the screenshots of the restricted session that keep an element in view (SPEC-0007, P12)", () => {
  it("scroll to the element that tells the state of their name below the fold: the notice of the Clusters refused over the whole cluster as little as it needs, and the heading of the part of the providers of the overview, where cases 10, 11 and 12 say their refusals, to the top of the window, the same place in the three, and the notice of the section Events, where case 30 says its own, as little as it needs", () => {
    expect(SHOTS_KEPT_IN_VIEW).toEqual({
      "clusters-restricted": { selector: '[data-testid="capi-notice-list-restricted"]', start: false },
      "overview-inventory-refused": { selector: '[data-testid="capi-overview-providers"] > h6', start: true },
      "overview-definitions-refused": { selector: '[data-testid="capi-overview-providers"] > h6', start: true },
      "overview-providers-refused": { selector: '[data-testid="capi-overview-providers"] > h6', start: true },
      "events-refused": { selector: '[data-testid="capi-events-notice"]', start: false },
      "events-not-followed": { selector: '[data-testid="capi-events-notice"]', start: false },
    });
  });
});

describe("the cases of the restricted session", () => {
  it("have each a number of its own, from 1 on, in whatever order they run, but the second part of case 14, which has that of the first, and none left out but 47 and 57, which no case has taken, each told in the head of the session", () => {
    const folder = join(import.meta.dirname, "..", "integration", "__tests__");
    const session = readFileSync(join(folder, "clusters-restricted.tests.ts"), "utf8");
    // The case of an action is in the module of the steps of that action, which the session imports.
    const steps = [...session.matchAll(/ from "\.\/([\w-]+-steps)";$/gm)].map(([, name]) =>
      readFileSync(join(folder, `${name}.ts`), "utf8"),
    );
    const cases = [...[session, ...steps].join("\n").matchAll(/^ +"case (\d+)(, second part)?: /gm)];
    const numbered = (second: boolean) =>
      cases
        .filter(([, , part]) => (part !== undefined) === second)
        .map(([, number]) => Number(number))
        .sort((one, other) => one - other);

    expect(numbered(true)).toEqual([14]);
    expect(numbered(false).length).toBeGreaterThanOrEqual(29);

    // The numbers that no case has taken: 47, and 57, between the case of SPEC-0014 and the five of SPEC-0015. Once a
    // case takes one, it stands here twice, and this case fails until the number leaves the list.
    const kept = [47, 57];
    const numbers = [...numbered(false), ...kept].sort((one, other) => one - other);

    expect(numbers).toEqual(numbers.map((_, place) => place + 1));

    // The head names each, alone or in a run of them: "31. to 33." and "44. and 45.".
    const told = [
      ...session.matchAll(/^\/\/ (\d+)\.(?:(?:,? (?:to|and) |, )(\d+)\.)*(?: (?:to|and) (\d+)\.)? /gm),
    ].flatMap(([line]) => {
      const named = [...line.matchAll(/(\d+)\./g)].map(([, number]) => Number(number));
      const [first, last] = [named[0], named.at(-1) ?? named[0]];

      return line.includes(" to ") ? Array.from({ length: last - first + 1 }, (_, place) => first + place) : named;
    });

    expect([...new Set(told)].sort((one, other) => one - other)).toEqual([...new Set(numbered(false))]);
  });

  it("run those of the pages of the IP addresses and of the runtime extensions, 58 to 62, in their order, after case 55 and before case 10 (SPEC-0015)", () => {
    const session = readFileSync(
      join(import.meta.dirname, "..", "integration", "__tests__", "clusters-restricted.tests.ts"),
      "utf8",
    );
    const order = [...session.matchAll(/^ +"case (\d+): /gm)].map(([, number]) => Number(number));
    const from = order.indexOf(55);

    expect(order.slice(from, from + 7)).toEqual([55, 58, 59, 60, 61, 62, 10]);
  });
});

describe("the identity of the restricted session (P23)", () => {
  it("is granted the kinds that the page reads, at the versions that it reads them, and the infrastructure cluster of the fixtures", () => {
    expect(PAGE_KINDS).toEqual(
      [Cluster, ...CONTEXT_MODELS.filter((model) => !(OPERATOR_MODELS as readonly unknown[]).includes(model))].map(
        kindOfModel,
      ),
    );
    expect(READ_KINDS).toEqual([
      ...PAGE_KINDS,
      MACHINE_DRAIN_RULES,
      ...TREE_KINDS,
      ...PROVIDER_KINDS,
      ...CLASS_TEMPLATE_KINDS,
      CONTROL_PLANE_TEMPLATE,
      ...POOL_KINDS,
      EVENTS,
    ]);
    // The rules, which the page of the Clusters and the tree do not read (SPEC-0013, P13).
    expect(MACHINE_DRAIN_RULES).toEqual(kindOfModel(MachineDrainRule));
    for (const kinds of [PAGE_KINDS, TREE_KINDS, CLUSTERS_PAGE_KINDS]) {
      expect(kinds).not.toContainEqual(MACHINE_DRAIN_RULES);
    }
    expect(PROVIDER_KINDS[0]).toEqual(INFRASTRUCTURE);
    expect(NAMESPACES[0]).toBe("default");
    expect(NAMESPACES).toContain(HEALTHY);
    expect(NAMESPACES).toContain(PAUSED);
  });

  it("is granted the kinds that the tree of a Cluster reads: those of the models of the tree, and those of the providers of the fixtures that the tree reads, each under its group (SPEC-0005, P19)", () => {
    expect(TREE_KINDS).toEqual(TREE_MODELS.map(kindOfModel));
    // The kinds of the development provider, whose definitions in the release name the contract v1beta2 alone, at that
    // version, and the KamajiControlPlane, whose definition names it at v1alpha2 (SPEC-0028, K2), with the plurals of
    // their definitions, the kind in lower case and an s.
    expect(PROVIDER_KINDS.map((kind) => `${kind.group}/${kind.version}/${kind.plural}`).sort()).toEqual(
      providerKindsOfTheFixtures()
        .map((kind) => {
          const [group, name] = kind.split("/");

          return `${group}/${name === "KamajiControlPlane" ? "v1alpha2" : "v1beta2"}/${name.toLowerCase()}s`;
        })
        .sort(),
    );
    expect(providerKindsOfTheFixtures()).toEqual([
      "controlplane.cluster.x-k8s.io/KamajiControlPlane",
      "infrastructure.cluster.x-k8s.io/DevCluster",
      "infrastructure.cluster.x-k8s.io/DevMachine",
      "infrastructure.cluster.x-k8s.io/DevMachinePool",
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate",
    ]);
    // The KamajiControlPlanes granted in the namespace of each Kamaji state, in every access (SPEC-0028, "Tests").
    for (const access of ACCESSES) {
      for (const state of STATES.filter((each) => each.startsWith("kamaji-"))) {
        expect(allows(access, KAMAJI_CONTROL_PLANE, `freelens-capi-${state}`), `${state}`).toBe(true);
      }
    }
    // Each kind once, under its group.
    expect(new Set(READ_KINDS.map((kind) => `${kind.plural}.${kind.group}`)).size).toBe(READ_KINDS.length);
  });

  it("is granted get, list and watch on the events of the core group in default and in every namespace of the fixtures, in every access, those of the pages of the Machines, of the MachinePools, of the ClusterClasses, of the ClusterResourceSets, of the MachineDeployments, of the MachineSets, of the control planes, of the health checks, of the drain rules, of the IP addresses and of the runtime extensions among them, for the details of an object and the tree of a Cluster, and over the whole cluster in the access over the whole cluster alone (SPEC-0017, P2, P8, P14)", () => {
    expect(EVENTS).toEqual({ group: "", version: "v1", plural: "events" });
    for (const access of [
      ...ACCESSES,
      ...[
        MACHINES_ACCESSES,
        MACHINE_POOLS_ACCESSES,
        CLUSTER_CLASSES_ACCESSES,
        CLUSTER_RESOURCE_SETS_ACCESSES,
        MACHINE_DEPLOYMENTS_ACCESSES,
        CONTROL_PLANES_ACCESSES,
        HEALTH_CHECKS_ACCESSES,
        IP_ADDRESSES_ACCESSES,
        RUNTIME_EXTENSIONS_ACCESSES,
      ].flatMap((each) => Object.values(each)),
    ]) {
      const objects = accessObjects(access);
      const roles = new Map(objectsOfKind(objects, "ClusterRole").map((role) => [role.metadata.name, role.rules]));
      // The namespaces where a binding grants the three verbs on the events, one over the whole cluster as `every`.
      const granted = (bindings: string) =>
        objectsOfKind(objects, bindings)
          .filter((binding) =>
            (roles.get(binding.roleRef.name) as Manifest[]).some(
              (rule) =>
                rule.apiGroups.includes("") &&
                rule.resources.includes("events") &&
                ["get", "list", "watch"].every((verb) => rule.verbs.includes(verb)),
            ),
          )
          .map((binding) => binding.metadata.namespace ?? "every");
      const everywhere = access.scope === "cluster";

      expect(granted("ClusterRoleBinding")).toEqual(everywhere ? ["every"] : []);
      if (!everywhere) expect([...new Set(granted("RoleBinding"))].sort()).toEqual([...NAMESPACES].sort());
      for (const namespace of NAMESPACES) expect(allows(access, EVENTS, namespace), namespace).toBe(true);
      expect(allows(access, EVENTS, undefined)).toBe(everywhere);
      // The namespace of the Deployments of the session of the controllers, which the access over the whole cluster
      // alone reaches: the events that the details of the host list there are the refusal of case 15.
      expect(allows(access, EVENTS, CONTROLLERS_NAMESPACE)).toBe(everywhere);
    }
  });

  it("is granted nothing of kamaji.clastix.io in any access: the session installs no Kamaji extension, so no view asks for a TenantControlPlane (SPEC-0028, P16, Tests)", () => {
    // No kind that the identity reads is of the group of Kamaji, and no definition that it reads by its name either:
    // the row Tenant that this identity is shown is the text of an extension that is not enabled, which reads nothing.
    expect(READ_KINDS.filter((each) => each.group.includes("kamaji.clastix.io"))).toEqual([]);
    expect(NAMED_DEFINITIONS.filter((name) => name.endsWith("kamaji.clastix.io"))).toEqual([]);
    for (const access of ACCESSES) {
      const rules = objectsOfKind(accessObjects(access), "ClusterRole").flatMap(
        (role) => (role.rules ?? []) as { apiGroups?: string[]; resources?: string[]; resourceNames?: string[] }[],
      );
      const named = rules.flatMap((rule) => [
        ...(rule.apiGroups ?? []),
        ...(rule.resources ?? []),
        ...(rule.resourceNames ?? []),
      ]);

      expect(
        named.filter((name) => name.includes("kamaji.clastix.io") || name === "tenantcontrolplanes" || name === "*"),
      ).toEqual([]);
      // The KamajiControlPlanes, of the group of the control planes of Cluster API, are granted, as before.
      expect(named).toContain("kamajicontrolplanes");
    }
  });

  it("may get by their names the definitions that the tree of healthy reads, beside those of the references of a Cluster, and that of the infrastructure pools", () => {
    expect(NAMED_DEFINITIONS).toEqual([
      CONTROL_PLANE_DEFINITION,
      KAMAJI_CONTROL_PLANE_DEFINITION,
      INFRASTRUCTURE_DEFINITION,
      MACHINE_DEFINITION,
      MACHINE_TEMPLATE_DEFINITION,
      MACHINE_POOL_DEFINITION,
    ]);
    expect(KAMAJI_CONTROL_PLANE_DEFINITION).toBe(`${KAMAJI_CONTROL_PLANE.plural}.${KAMAJI_CONTROL_PLANE.group}`);
    for (const name of [
      INFRASTRUCTURE_DEFINITION,
      MACHINE_DEFINITION,
      MACHINE_TEMPLATE_DEFINITION,
      MACHINE_POOL_DEFINITION,
    ]) {
      const [plural, ...group] = name.split(".");

      expect(PROVIDER_KINDS, name).toContainEqual({ group: group.join("."), version: "v1beta2", plural });
    }
  });

  it("may read with each access what its case says, and nothing outside default and the namespaces of the fixtures", () => {
    expect(allows(CLUSTERS_IN_PAUSED, kind("clusters"), HEALTHY)).toBe(true);
    expect(allows(CLUSTERS_IN_PAUSED, kind("clusters"), PAUSED)).toBe(false);
    expect(allows(CLUSTERS_IN_PAUSED, kind("machines"), PAUSED)).toBe(true);
    expect(allows(CLUSTERS_IN_PAUSED, kind("clusters"), undefined)).toBe(false);
    expect(allows(CLUSTERS_IN_PAUSED, kind("clusters"), "kube-system")).toBe(false);
    expect(allows(MACHINES_IN_BOTH, kind("machines"), HEALTHY)).toBe(false);
    expect(allows(MACHINES_IN_BOTH, kind("clusters"), PAUSED)).toBe(true);
    expect(allows(OVER_THE_CLUSTER, kind("clusters"), undefined)).toBe(true);
    expect(allows(OVER_THE_CLUSTER, INFRASTRUCTURE, "kube-system")).toBe(true);
    expect(allowsDefinitions(CLUSTERS_IN_PAUSED)).toBe(true);
    expect(allowsDefinitions(BY_NAME)).toBe(false);
    expect(allowsDefinitions(BY_NAME, CONTROL_PLANE_DEFINITION)).toBe(true);
    expect(allowsDefinitions(BY_NAME, INFRASTRUCTURE_DEFINITION)).toBe(false);
  });

  it("is granted reading alone, get, list and watch, never a Secret or every resource, through bindings named as their roles, each with the label of the session", () => {
    for (const access of ACCESSES) {
      const objects: Manifest[] = accessObjects(access);

      for (const object of [...objects, ...(identityObjects() as Manifest[])]) {
        expect(object.metadata.labels, `${object.kind} ${object.metadata.name}`).toEqual({
          [IDENTITY.label]: IDENTITY.labelValue,
        });
      }
      for (const role of objectsOfKind(objects, "ClusterRole")) {
        for (const rule of role.rules) {
          expect(["get", "list", "watch"], role.metadata.name).toEqual(expect.arrayContaining(rule.verbs));
          expect(rule.resources).not.toContain("secrets");
          expect(rule.resources).not.toContain("*");
          expect(rule.apiGroups).not.toContain("*");
        }
      }
      for (const binding of [
        ...objectsOfKind(objects, "RoleBinding"),
        ...objectsOfKind(objects, "ClusterRoleBinding"),
      ]) {
        expect(binding.metadata.name).toBe(binding.roleRef.name);
        expect(binding.roleRef.kind).toBe("ClusterRole");
        expect(binding.subjects).toEqual([
          { kind: "ServiceAccount", name: IDENTITY.serviceAccount, namespace: IDENTITY.namespace },
        ]);
        expect(objectsOfKind(objects, "ClusterRole").map((role) => role.metadata.name)).toContain(binding.roleRef.name);
      }
    }
  });

  it("may read with every access the namespaces over the whole cluster, and what the start page of the host reads in default", () => {
    for (const access of ACCESSES) {
      const objects = accessObjects(access);
      const roles = new Map(objectsOfKind(objects, "ClusterRole").map((role) => [role.metadata.name, role]));
      const namespaces = objectsOfKind(objects, "ClusterRoleBinding").find(
        (binding) => binding.roleRef.name === `${IDENTITY.serviceAccount}-namespaces`,
      );
      const startPage = objectsOfKind(objects, "RoleBinding").find(
        (binding) => binding.roleRef.name === `${IDENTITY.serviceAccount}-start-page`,
      );

      expect(roles.get(namespaces?.roleRef.name)?.rules).toEqual([
        { apiGroups: [""], resources: ["namespaces"], verbs: ["get", "list", "watch"] },
      ]);
      expect(startPage?.metadata.namespace).toBe("default");
      expect(roles.get(startPage?.roleRef.name)?.rules).toEqual(
        START_PAGE_RULES.map((rule) => ({ ...rule, verbs: ["get", "list", "watch"] })),
      );
    }
  });

  it("binds in each namespace the role of what it refuses there, each kind under its group, and over the whole cluster the role of every kind", () => {
    const objects = accessObjects(CLUSTERS_IN_PAUSED);
    const roles = new Map(objectsOfKind(objects, "ClusterRole").map((role) => [role.metadata.name, role]));
    // Each resource that a role grants, as `plural.group`, so that a kind granted under another group differs.
    const resources = (name: string): string[] =>
      roles
        .get(name)
        ?.rules.flatMap((rule: Manifest) =>
          rule.apiGroups.flatMap((group: string) => rule.resources.map((plural: string) => `${plural}.${group}`)),
        ) ?? [];
    const bindings = objectsOfKind(objects, "RoleBinding").filter((binding) => binding.roleRef.name.includes("-reads"));

    expect(bindings.map((binding) => binding.metadata.namespace).sort()).toEqual([...NAMESPACES].sort());
    for (const binding of bindings) {
      expect(resources(binding.roleRef.name).sort(), binding.metadata.namespace).toEqual(
        READ_KINDS.filter((each) => binding.metadata.namespace !== PAUSED || each.plural !== "clusters")
          .map((each) => `${each.plural}.${each.group}`)
          .sort(),
      );
    }
    expect(objectsOfKind(objects, "ClusterRoleBinding").map((binding) => binding.roleRef.name)).not.toContain(
      `${IDENTITY.serviceAccount}-reads`,
    );

    const cluster = accessObjects(OVER_THE_CLUSTER);

    expect(objectsOfKind(cluster, "RoleBinding").map((binding) => binding.roleRef.name)).toEqual([
      `${IDENTITY.serviceAccount}-start-page`,
    ]);
    expect(objectsOfKind(cluster, "ClusterRoleBinding").map((binding) => binding.roleRef.name)).toContain(
      `${IDENTITY.serviceAccount}-reads`,
    );
  });

  it("may get the definitions by their names alone when the access names them, and list them otherwise", () => {
    const rules = (access: Access) =>
      objectsOfKind(accessObjects(access), "ClusterRole").find(
        (role) => role.metadata.name === `${IDENTITY.serviceAccount}-definitions`,
      )?.rules;

    expect(rules(BY_NAME)).toEqual([
      {
        apiGroups: ["apiextensions.k8s.io"],
        resources: ["customresourcedefinitions"],
        resourceNames: [CONTROL_PLANE_DEFINITION],
        verbs: ["get"],
      },
    ]);
    expect(rules(CLUSTERS_IN_PAUSED)).toEqual([
      {
        apiGroups: ["apiextensions.k8s.io"],
        resources: ["customresourcedefinitions"],
        verbs: ["get", "list", "watch"],
      },
    ]);
  });

  it("deletes, from one access to the next, the objects that the next does not have", () => {
    const before = accessObjects(CLUSTERS_IN_PAUSED).map(keyOf);
    const next = accessObjects(MACHINES_IN_BOTH);
    const extra = extraObjects(before, next);

    // The Clusters read again in paused, and the Machines refused in healthy and in paused: the role and the binding
    // of paused that refused the Clusters go, and so does the binding of healthy that let it read every kind.
    expect(extra.map((key) => `${key.kind} ${key.namespace}/${key.name}`).sort()).toEqual([
      `ClusterRole /${IDENTITY.serviceAccount}-reads-but-clusters`,
      `RoleBinding ${HEALTHY}/${IDENTITY.serviceAccount}-reads`,
      `RoleBinding ${PAUSED}/${IDENTITY.serviceAccount}-reads-but-clusters`,
    ]);
    expect(extraObjects(next.map(keyOf), next)).toEqual([]);
  });

  it("asks the cluster every permission that an access decides, as the identity with its groups, and finds the answers that differ", () => {
    const permissions = permissionsOf(CLUSTERS_IN_PAUSED);
    const reviews = accessReviews(permissions);
    const refusedAt = permissions.findIndex(
      (permission) => permission.resource === "clusters" && permission.namespace === PAUSED,
    );

    // The list of the namespaces first (SPEC-0006, case 14), then each kind in each namespace and over the whole cluster,
    // the ExtensionConfigs once, over the whole cluster (SPEC-0015), then the definitions.
    expect(permissions).toHaveLength(
      1 +
        (PROVIDERS_READ_KINDS.length + READ_KINDS.length) * (NAMESPACES.length + 1) +
        1 +
        1 +
        NAMED_DEFINITIONS.length,
    );
    expect(permissions[refusedAt].allowed).toBe(false);
    expect(reviews[refusedAt]).toEqual({
      apiVersion: "authorization.k8s.io/v1",
      kind: "SubjectAccessReview",
      spec: {
        user: IDENTITY_USER,
        groups: ["system:serviceaccounts", `system:serviceaccounts:${IDENTITY.namespace}`, "system:authenticated"],
        resourceAttributes: { verb: "list", group: "cluster.x-k8s.io", resource: "clusters", namespace: PAUSED },
      },
    });

    // The answers as kubectl prints the objects of a list that it creates: each review whole, one after the other, in
    // the order of the list, and never a List of them.
    const printed = (allowed: (index: number) => boolean) =>
      reviews
        .map((review, index) => JSON.stringify({ ...review, status: { allowed: allowed(index) } }, null, 4))
        .join("\n");

    expect(
      wrongAnswers(
        permissions,
        printed((index) => permissions[index].allowed),
      ),
    ).toEqual([]);
    expect(
      wrongAnswers(
        permissions,
        printed((index) => permissions[index].allowed || index === refusedAt),
      ),
    ).toEqual([`allowed: list clusters.cluster.x-k8s.io in ${PAUSED}`]);
    expect(wrongAnswers(permissions, "")).toEqual([`The cluster answered 0 reviews of ${permissions.length}`]);
  });

  it("expects the refusals of the lists that an access refuses where the page reads, and of the definitions", () => {
    expect(refusedLists(CLUSTERS_IN_PAUSED, [HEALTHY, PAUSED])).toEqual([
      `/apis/cluster.x-k8s.io/v1beta2/namespaces/${PAUSED}/clusters`,
    ]);
    expect(refusedLists(MACHINES_IN_BOTH, [HEALTHY, PAUSED])).toEqual([
      `/apis/cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/machines`,
      `/apis/cluster.x-k8s.io/v1beta2/namespaces/${PAUSED}/machines`,
    ]);
    expect(refusedLists(CLUSTERS_IN_PAUSED, "every")).toEqual([
      ...[
        ...PAGE_KINDS,
        MACHINE_DRAIN_RULES,
        ...TREE_KINDS,
        ...PROVIDER_KINDS,
        ...CLASS_TEMPLATE_KINDS,
        CONTROL_PLANE_TEMPLATE,
        ...POOL_KINDS,
      ].map((each) => `/apis/${each.group}/${each.version}/${each.plural}`),
      "/api/v1/events",
    ]);
    expect(refusedLists(OVER_THE_CLUSTER, "every")).toEqual([]);
    expect(refusedDefinitions(CLUSTERS_IN_PAUSED)).toEqual([]);
    expect(refusedDefinitions(BY_NAME)).toEqual([
      "/apis/apiextensions.k8s.io/v1/customresourcedefinitions",
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${KAMAJI_CONTROL_PLANE_DEFINITION}`,
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${INFRASTRUCTURE_DEFINITION}`,
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${MACHINE_DEFINITION}`,
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${MACHINE_TEMPLATE_DEFINITION}`,
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${MACHINE_POOL_DEFINITION}`,
    ]);
  });

  it("names the list of a kind of the core group under /api, and that of any other group under /apis, in a namespace and over the whole cluster (SPEC-0017, P2)", () => {
    expect(listPath(EVENTS, HEALTHY)).toBe(`/api/v1/namespaces/${HEALTHY}/events`);
    expect(listPath(EVENTS)).toBe("/api/v1/events");
    expect(listPath(kind("machines"), HEALTHY)).toBe(`/apis/cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/machines`);
    expect(listPath(DEPLOYMENTS)).toBe("/apis/apps/v1/deployments");
  });

  // The cases of the page of the Clusters leave out the refusals of what that page reads alone, so that the page of the
  // Clusters reading a kind or a definition of the tree, which it never reads, is a refusal that no case expects.
  it("expects in the cases of the page of the Clusters the refusals of the kinds and of the definitions that that page reads alone", () => {
    // The two kinds of the section Add-ons come last, and the overview does not read them (SPEC-0014, P3).
    const addOns = TREE_KINDS.filter((each) => each.group === "addons.cluster.x-k8s.io");

    expect(addOns.map((each) => each.plural)).toEqual(["clusterresourcesets", "clusterresourcesetbindings"]);
    expect(OVERVIEW_KINDS).toEqual([...PAGE_KINDS, INFRASTRUCTURE, KAMAJI_CONTROL_PLANE]);
    expect(CLUSTERS_PAGE_KINDS).toEqual([...OVERVIEW_KINDS, ...addOns]);
    expect(CLUSTERS_PAGE_DEFINITIONS).toEqual([
      CONTROL_PLANE_DEFINITION,
      KAMAJI_CONTROL_PLANE_DEFINITION,
      INFRASTRUCTURE_DEFINITION,
    ]);
    expect(refusedLists(CLUSTERS_IN_PAUSED, "every", CLUSTERS_PAGE_KINDS)).toEqual(
      [...PAGE_KINDS, INFRASTRUCTURE, KAMAJI_CONTROL_PLANE, ...addOns].map(
        (each) => `/apis/${each.group}/${each.version}/${each.plural}`,
      ),
    );
    for (const each of [
      ...TREE_KINDS.filter((kind) => !addOns.includes(kind)),
      ...PROVIDER_KINDS.filter((provider) => provider !== INFRASTRUCTURE && provider !== KAMAJI_CONTROL_PLANE),
      // The events, which the details over the page read in a namespace whose events the identity may read, so that a
      // refusal of theirs is none of the page (SPEC-0017, P2).
      EVENTS,
    ]) {
      expect(refusedLists(CLUSTERS_IN_PAUSED, "every", CLUSTERS_PAGE_KINDS)).not.toContain(listPath(each));
    }
    expect(refusedDefinitions(BY_NAME, CLUSTERS_PAGE_DEFINITIONS)).toEqual([
      "/apis/apiextensions.k8s.io/v1/customresourcedefinitions",
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${KAMAJI_CONTROL_PLANE_DEFINITION}`,
      `/apis/apiextensions.k8s.io/v1/customresourcedefinitions/${INFRASTRUCTURE_DEFINITION}`,
    ]);
  });

  it("has a kubeconfig of one cluster, verified with the authority of kind, one user that holds its token, and one current context of its name", () => {
    const kubeconfig = JSON.parse(kubeconfigOf("https://127.0.0.1:41234", "Q0E=", "a-made-up-token"));
    const name = IDENTITY.context;

    expect(kubeconfig).toEqual({
      apiVersion: "v1",
      kind: "Config",
      clusters: [{ name, cluster: { server: "https://127.0.0.1:41234", "certificate-authority-data": "Q0E=" } }],
      users: [{ name, user: { token: "a-made-up-token" } }],
      contexts: [{ name, context: { cluster: name, user: name } }],
      "current-context": name,
      preferences: {},
    });
  });
});

// The cases of SPEC-0006, "Tests", "Unit", `test/restricted-access.test.ts` (P15, P20): the seven kinds of the operator
// are no longer among the kinds of the page, but among those of the read of the providers, with the Deployments; the
// grants of that read over the whole cluster and in some namespaces; and the refusals that each case expects of it,
// each by its address, the selector of the label included for the Deployments (H16).
describe("the read of the providers for the restricted identity (SPEC-0006, P20)", () => {
  const NONE: Access = { scope: "namespaces", refused: [], definitions: "list" };
  const OVER_THE_CLUSTER: Access = { ...NONE, providers: { scope: "cluster" } };
  const IN_TWO: Access = { ...NONE, providers: { scope: "namespaces", namespaces: [HEALTHY, CONTROLLERS_NAMESPACE] } };

  it("reads the Deployments by the label of a provider and the seven kinds of the operator, which leave the kinds of the page", () => {
    const [, , group, version, plural] = ProviderDeployment.apiBase.split("/");

    expect(DEPLOYMENTS).toEqual({ group, version, plural });
    expect(OPERATOR_KINDS).toEqual(OPERATOR_MODELS.map(kindOfModel));
    // The inventory of `clusterctl`, which the read reads while the overview or the page of the providers holds it
    // (SPEC-0006, P3, P20; SPEC-0016, P13), at the version and by the resource of its model.
    expect(INVENTORY).toEqual(kindOfModel(ClusterctlProvider));
    expect(PROVIDERS_READ_KINDS).toEqual([DEPLOYMENTS, ...OPERATOR_KINDS, INVENTORY]);
    expect(PAGE_KINDS.filter((each) => each.group === "operator.cluster.x-k8s.io")).toEqual([]);
    expect(PROVIDER_LABEL_SELECTOR).toBe("cluster.x-k8s.io/provider");
  });

  it("is granted by no access but the Deployments of default, which the start page of the host reads", () => {
    expect(accessObjects(NONE).some((object) => String(JSON.stringify(object)).includes("-providers"))).toBe(false);

    const refusals = refusedProviderReads(NONE);

    expect(refusals).toContainEqual({ path: "/apis/apps/v1/deployments", labelSelector: PROVIDER_LABEL_SELECTOR });
    expect(refusals).toContainEqual({
      path: `/apis/apps/v1/namespaces/${HEALTHY}/deployments`,
      labelSelector: PROVIDER_LABEL_SELECTOR,
    });
    expect(refusals).not.toContainEqual(
      expect.objectContaining({ path: "/apis/apps/v1/namespaces/default/deployments" }),
    );
    expect(refusals).toContainEqual({ path: "/apis/operator.cluster.x-k8s.io/v1alpha2/coreproviders" });
    expect(refusals).toContainEqual({ path: "/apis/clusterctl.cluster.x-k8s.io/v1alpha3/providers" });
    expect(refusals).toContainEqual({
      path: `/apis/clusterctl.cluster.x-k8s.io/v1alpha3/namespaces/${HEALTHY}/providers`,
    });
    expect(refusals).toContainEqual({
      path: "/apis/operator.cluster.x-k8s.io/v1alpha2/namespaces/default/coreproviders",
    });
  });

  it("is granted over the whole cluster by a role of the cluster, with no refusal", () => {
    const objects = accessObjects(OVER_THE_CLUSTER) as {
      kind: string;
      metadata: { name: string; namespace?: string };
      rules?: { apiGroups: string[]; resources: string[]; verbs: string[] }[];
    }[];
    const role = objects.find((object) => object.kind === "ClusterRole" && object.metadata.name.endsWith("-providers"));

    expect(role?.rules).toEqual([
      { apiGroups: ["apps"], resources: ["deployments"], verbs: ["get", "list", "watch"] },
      {
        apiGroups: ["operator.cluster.x-k8s.io"],
        resources: OPERATOR_KINDS.map((each) => each.plural),
        verbs: ["get", "list", "watch"],
      },
      { apiGroups: ["clusterctl.cluster.x-k8s.io"], resources: ["providers"], verbs: ["get", "list", "watch"] },
    ]);
    expect(
      objects.filter((object) => object.kind === "ClusterRoleBinding" && object.metadata.name.endsWith("-providers")),
    ).toHaveLength(1);
    expect(refusedProviderReads(OVER_THE_CLUSTER)).toEqual([]);
  });

  it("is granted in some namespaces by bindings there, refused over the whole cluster and elsewhere", () => {
    const bindings = (
      accessObjects(IN_TWO) as { kind: string; metadata: { name: string; namespace?: string } }[]
    ).filter((object) => object.kind === "RoleBinding" && object.metadata.name.endsWith("-providers"));

    expect(bindings.map((binding) => binding.metadata.namespace).sort()).toEqual(
      [CONTROLLERS_NAMESPACE, HEALTHY].sort(),
    );

    const refusals = refusedProviderReads(IN_TWO, [HEALTHY, PAUSED, CONTROLLERS_NAMESPACE]);

    expect(refusals).toContainEqual({ path: "/apis/apps/v1/deployments", labelSelector: PROVIDER_LABEL_SELECTOR });
    expect(refusals).toContainEqual({
      path: `/apis/apps/v1/namespaces/${PAUSED}/deployments`,
      labelSelector: PROVIDER_LABEL_SELECTOR,
    });
    expect(refusals.map((refusal) => refusal.path)).not.toContain(`/apis/apps/v1/namespaces/${HEALTHY}/deployments`);
    expect(refusals.map((refusal) => refusal.path)).not.toContain(
      `/apis/apps/v1/namespaces/${CONTROLLERS_NAMESPACE}/deployments`,
    );
  });

  it("asks the cluster the permissions of the read, in the namespaces of its grant too", () => {
    const permissions = permissionsOf(IN_TWO);
    const deployments = permissions.filter(
      (permission) => permission.group === "apps" && permission.resource === "deployments",
    );

    expect(deployments.find((permission) => permission.namespace === undefined)?.allowed).toBe(false);
    expect(deployments.find((permission) => permission.namespace === CONTROLLERS_NAMESPACE)?.allowed).toBe(true);
    expect(deployments.find((permission) => permission.namespace === "default")?.allowed).toBe(true);
    expect(deployments.find((permission) => permission.namespace === PAUSED)?.allowed).toBe(false);
  });
});

// The grants of cases 10, 11 and 14 of SPEC-0006, "With a restricted identity": the read of the providers over the whole
// cluster but the inventory of `clusterctl`; and an identity that may not list the namespaces, whose kubeconfig names
// the namespace of its context (H13).
describe("the grants of cases 10, 11 and 14 of the restricted identity (SPEC-0006)", () => {
  const NONE: Access = { scope: "namespaces", refused: [], definitions: "list" };
  const BUT_THE_INVENTORY: Access = { ...NONE, providers: { scope: "cluster", but: [INVENTORY.plural] } };

  it("grants the read of the providers over the whole cluster but the inventory, which it refuses there and in every namespace", () => {
    const objects = accessObjects(BUT_THE_INVENTORY) as {
      kind: string;
      metadata: { name: string };
      rules?: { apiGroups: string[]; resources: string[] }[];
    }[];
    const role = objects.find((object) => object.kind === "ClusterRole" && object.metadata.name.endsWith("-providers"));

    expect(role?.rules?.flatMap((rule) => rule.resources)).not.toContain(INVENTORY.plural);
    expect(role?.rules?.flatMap((rule) => rule.resources)).toContain(DEPLOYMENTS.plural);
    expect(refusedProviderReads(BUT_THE_INVENTORY, [HEALTHY])).toEqual([
      { path: "/apis/clusterctl.cluster.x-k8s.io/v1alpha3/providers" },
      { path: `/apis/clusterctl.cluster.x-k8s.io/v1alpha3/namespaces/${HEALTHY}/providers` },
    ]);

    const inventory = permissionsOf(BUT_THE_INVENTORY).filter((permission) => permission.resource === INVENTORY.plural);

    expect(inventory.every((permission) => !permission.allowed)).toBe(true);
  });

  it("grants every access the list of the namespaces, but one that sets it false, which the cluster then refuses", () => {
    const named = (access: Access) =>
      (accessObjects(access) as { metadata: { name: string } }[]).some((object) =>
        object.metadata.name.endsWith("-namespaces"),
      );
    const listsNamespaces = (access: Access) =>
      permissionsOf(access).find((permission) => permission.resource === "namespaces")?.allowed;

    expect(named(NONE)).toBe(true);
    expect(listsNamespaces(NONE)).toBe(true);
    expect(named({ ...NONE, namespaces: false })).toBe(false);
    expect(listsNamespaces({ ...NONE, namespaces: false })).toBe(false);
  });

  it("binds what the start page reads in default, and in the namespaces that an access names for it", () => {
    const startPage = (access: Access) =>
      (accessObjects(access) as { kind: string; metadata: { name: string; namespace?: string } }[])
        .filter((object) => object.kind === "RoleBinding" && object.metadata.name.endsWith("-start-page"))
        .map((object) => object.metadata.namespace)
        .sort();

    expect(startPage(NONE)).toEqual(["default"]);
    expect(startPage({ ...NONE, startPage: ["default", HEALTHY] })).toEqual(["default", HEALTHY].sort());
  });

  it("writes the namespace of the context in the kubeconfig when one is given, and none otherwise", () => {
    const withNamespace = JSON.parse(kubeconfigOf("https://127.0.0.1:1", "Y2E=", "token", HEALTHY));
    const without = JSON.parse(kubeconfigOf("https://127.0.0.1:1", "Y2E=", "token"));

    expect(withNamespace.contexts[0].context.namespace).toBe(HEALTHY);
    expect(without.contexts[0].context).not.toHaveProperty("namespace");
  });

  it("names the cluster, the user and the context of the second kubeconfig of case 14 by the name given, a cluster of its own in the catalog", () => {
    const second = JSON.parse(
      kubeconfigOf("https://127.0.0.1:1", "Y2E=", "token", HEALTHY, IDENTITY.namespacedContext),
    );

    expect(IDENTITY.namespacedContext).not.toBe(IDENTITY.context);
    expect(IDENTITY.namespacedFile).not.toBe(IDENTITY.file);
    expect(second.clusters.map((cluster: { name: string }) => cluster.name)).toEqual([IDENTITY.namespacedContext]);
    expect(second.users.map((user: { name: string }) => user.name)).toEqual([IDENTITY.namespacedContext]);
    expect(second.contexts[0]).toEqual({
      name: IDENTITY.namespacedContext,
      context: { cluster: IDENTITY.namespacedContext, user: IDENTITY.namespacedContext, namespace: HEALTHY },
    });
    expect(second["current-context"]).toBe(IDENTITY.namespacedContext);
  });
});

// The accesses of case 30 (SPEC-0017, "In Freelens", 4): the events refused in the namespace of `healthy`, then listed
// there and not watched.
describe("the events for the restricted identity (SPEC-0017, P6, P12)", () => {
  const { refused, unwatched } = EVENTS_ACCESSES;
  const READS = `${IDENTITY.serviceAccount}-reads`;
  const eventsOfHealthy = `/api/v1/namespaces/${HEALTHY}/events`;
  // The verbs that the bindings of an access grant on a kind in a namespace, the grant of the start page left out.
  const verbsOn = (access: Access, plural: string, namespace: string): string[] => {
    const objects = accessObjects(access);
    const roles = objectsOfKind(objects, "RoleBinding")
      .filter((binding) => binding.metadata.namespace === namespace && binding.roleRef.name.startsWith(READS))
      .map((binding) => binding.roleRef.name);

    return objectsOfKind(objects, "ClusterRole")
      .filter((role) => roles.includes(role.metadata.name))
      .flatMap((role) => role.rules as Manifest[])
      .filter((rule) => rule.apiGroups.includes(kind(plural).group) && rule.resources.includes(plural))
      .flatMap((rule) => rule.verbs);
  };

  it("are granted get and list alone in the namespace where an access leaves them unwatched, by a role whose name says so, every other kind and every other namespace as before", () => {
    const objects = accessObjects(unwatched);

    expect(verbsOn(unwatched, "events", HEALTHY)).toEqual(["get", "list"]);
    for (const { plural } of READ_KINDS.filter((each) => each.plural !== "events")) {
      expect(verbsOn(unwatched, plural, HEALTHY), plural).toEqual(["get", "list", "watch"]);
    }
    for (const namespace of NAMESPACES.filter((each) => each !== HEALTHY)) {
      expect(verbsOn(unwatched, "events", namespace), namespace).toEqual(["get", "list", "watch"]);
    }
    expect(
      objectsOfKind(objects, "RoleBinding")
        .filter((binding) => binding.metadata.namespace === HEALTHY)
        .map((binding) => binding.roleRef.name),
    ).toEqual([`${READS}-unwatched-events`]);
    // The role of the other namespaces is that of an access that refuses nothing.
    const roleOf = (access: Access) =>
      objectsOfKind(accessObjects(access), "ClusterRole").find((role) => role.metadata.name === READS);

    expect(roleOf(unwatched)).toEqual(roleOf({ scope: "namespaces", refused: [], definitions: "list" }));
  });

  it("are granted nothing in the namespace where an access refuses them, and every other kind there", () => {
    expect(verbsOn(refused, "events", HEALTHY)).toEqual([]);
    expect(verbsOn(refused, "machines", HEALTHY)).toEqual(["get", "list", "watch"]);
    expect(allows(refused, EVENTS, HEALTHY)).toBe(false);
    expect(allows(unwatched, EVENTS, HEALTHY)).toBe(true);
  });

  it("names apart the roles of what an access refuses and of what it leaves unwatched, so that no two namespaces that differ share one", () => {
    const access: Access = {
      scope: "namespaces",
      refused: [
        { plural: "machines", namespace: HEALTHY },
        { plural: "machines", namespace: PAUSED },
      ],
      unwatched: [{ plural: "events", namespace: HEALTHY }],
      definitions: "list",
    };
    const roles = objectsOfKind(accessObjects(access), "RoleBinding")
      .filter((binding) => [HEALTHY, PAUSED].includes(binding.metadata.namespace))
      .map((binding) => binding.roleRef.name)
      .sort();

    expect(roles).toEqual([`${READS}-but-machines`, `${READS}-but-machines-unwatched-events`]);
    expect(verbsOn(access, "events", PAUSED)).toEqual(["get", "list", "watch"]);
    expect(verbsOn(access, "events", HEALTHY)).toEqual(["get", "list"]);
  });

  it("asks the cluster for the watch that an access refuses beside a list that it allows, and for no watch otherwise", () => {
    const watches = (access: Access) => permissionsOf(access).filter((permission) => permission.verb === "watch");
    const [watch] = watches(unwatched);

    expect(watches(unwatched)).toEqual([
      { verb: "watch", group: "", resource: "events", namespace: HEALTHY, allowed: false },
    ]);
    expect(accessReviews([watch])[0].spec).toMatchObject({
      resourceAttributes: { verb: "watch", group: "", resource: "events", namespace: HEALTHY },
    });
    expect(wrongAnswers([watch], JSON.stringify({ status: { allowed: true } }))).toEqual([
      `allowed: watch events. in ${HEALTHY}`,
    ]);
    expect(
      permissionsOf(unwatched).filter(
        (permission) =>
          permission.resource === "events" && permission.verb === "list" && permission.namespace === HEALTHY,
      ),
    ).toEqual([expect.objectContaining({ allowed: true })]);
    for (const access of [refused, ...ACCESSES]) expect(watches(access)).toEqual([]);
  });

  it("are the one list that the first access refuses in that namespace, and the second refuses none", () => {
    expect(refusedLists(refused, [HEALTHY])).toEqual([eventsOfHealthy]);
    expect(refusedLists(refused, [PAUSED, "default"])).toEqual([]);
    expect(refusedLists(unwatched, [HEALTHY])).toEqual([]);
  });
});

// The kinds of a provider that the page of the Machines reads over the fixtures, by `group/Kind`, as the page finds them
// (SPEC-0008, "What the view reads", P8): the control planes that the Clusters name, and the objects that the Machines
// name, through `machineObjectReferencesOf`, which leaves out the KubeadmConfig.
function machinesPageProviderKinds(): string[] {
  const kinds = new Set<string>();

  for (const state of STATES) {
    const objects = fixtureSet(state) as unknown as KubeObjectData[];

    for (const cluster of objects.filter((object) => object.kind === "Cluster")) {
      const reference = (cluster.spec as { controlPlaneRef?: { apiGroup?: string; kind?: string } } | undefined)
        ?.controlPlaneRef;

      if (reference?.apiGroup !== undefined && reference.kind !== undefined) {
        kinds.add(`${reference.apiGroup}/${reference.kind}`);
      }
    }
    for (const machine of objects.filter((object) => object.kind === "Machine")) {
      for (const { reference } of machineObjectReferencesOf(machine))
        kinds.add(`${reference.apiGroup}/${reference.kind}`);
    }
  }
  return [...kinds].sort();
}

// The cases of the page of the Machines of the restricted identity (SPEC-0008, "Tests", "In Freelens, on the
// definitions and the fixtures"): what that page reads, which its cases leave out the refusals of, and the accesses of
// cases 16 to 19, with the one of their planted run.
describe("the page of the Machines for the restricted identity (SPEC-0008)", () => {
  const {
    machinesRefused,
    ownersRefused,
    ownersAndClustersRefused,
    definitionRefused,
    definitionGiven,
    providersRefused,
  } = MACHINES_ACCESSES;
  const inHealthy = (plural: string) =>
    `/apis/${kind(plural).group}/${kind(plural).version}/namespaces/${HEALTHY}/${plural}`;

  it("reads the kinds and the definitions that What the view reads lists, the KubeadmConfigs, the ClusterClasses and the Secrets not among them", () => {
    // The Clusters and the kinds of the context of the model but the ClusterClasses, which the page does not read.
    expect(MACHINES_PAGE_KINDS).toEqual([
      ...[
        Cluster,
        ...CONTEXT_MODELS.filter(
          (model) => !(OPERATOR_MODELS as readonly unknown[]).includes(model) && model.kind !== "ClusterClass",
        ),
      ].map(kindOfModel),
      MACHINE_DRAIN_RULES,
      KAMAJI_CONTROL_PLANE,
      INFRASTRUCTURE_MACHINE,
    ]);
    // The kinds of a provider of the fixtures that the page reads, each among its kinds at the version of its contract,
    // and its definition among those that the page reads by their names: the KubeadmConfig is none of them.
    expect(machinesPageProviderKinds()).toEqual([
      "controlplane.cluster.x-k8s.io/KamajiControlPlane",
      "controlplane.cluster.x-k8s.io/KubeadmControlPlane",
      "infrastructure.cluster.x-k8s.io/DevMachine",
    ]);
    for (const provider of machinesPageProviderKinds()) {
      const [group, name] = provider.split("/");
      const plural = `${name.toLowerCase()}s`;

      expect(
        MACHINES_PAGE_KINDS.filter((each) => each.group === group && each.plural === plural),
        provider,
      ).toHaveLength(1);
      expect(MACHINES_PAGE_DEFINITIONS, provider).toContain(`${plural}.${group}`);
    }
    expect(MACHINES_PAGE_DEFINITIONS).toEqual([
      CONTROL_PLANE_DEFINITION,
      KAMAJI_CONTROL_PLANE_DEFINITION,
      MACHINE_DEFINITION,
    ]);
    expect(
      MACHINES_PAGE_KINDS.filter((each) => ["kubeadmconfigs", "clusterclasses", "secrets"].includes(each.plural)),
    ).toEqual([]);
    expect(MACHINES_PAGE_DEFINITIONS.filter((name) => name.startsWith("kubeadmconfigs."))).toEqual([]);
    // Every kind and definition of the page is one that the identity is granted, or refused, by an access.
    for (const each of MACHINES_PAGE_KINDS) expect(READ_KINDS).toContainEqual(each);
    for (const name of MACHINES_PAGE_DEFINITIONS) expect(NAMED_DEFINITIONS).toContain(name);
  });

  it("refuses with the accesses of cases 16 to 19 what each case says, in the namespace of healthy alone, and expects the refusals of the lists and of the definitions of the page alone", () => {
    const owners = MACHINES_PAGE_KINDS.filter((each) => MACHINE_OWNER_KINDS.includes(each.plural)).map((each) =>
      inHealthy(each.plural),
    );

    // Case 16: the Machines.
    expect(refusedLists(machinesRefused, [HEALTHY, PAUSED], MACHINES_PAGE_KINDS)).toEqual([inHealthy("machines")]);
    // Case 17: the owners of a Machine and the MachineHealthChecks, then the Clusters too.
    expect(owners).toHaveLength(MACHINE_OWNER_KINDS.length);
    expect(refusedLists(ownersRefused, [HEALTHY, PAUSED], MACHINES_PAGE_KINDS)).toEqual(owners);
    expect(allows(ownersRefused, kind("clusters"), HEALTHY)).toBe(true);
    expect(refusedLists(ownersAndClustersRefused, [HEALTHY, PAUSED], MACHINES_PAGE_KINDS)).toEqual([
      inHealthy("clusters"),
      ...owners,
    ]);
    // Each case may read the rules in every namespace, so that none meets a refusal that its case does not name.
    for (const access of Object.values(MACHINES_ACCESSES)) {
      expect(allows(access, MACHINE_DRAIN_RULES, HEALTHY)).toBe(true);
    }
    // Case 18: the definition of the DevMachines refused by its name, then given, and the KubeadmConfigs refused in
    // both, which the page never reads, so that no refusal of theirs is one that the case leaves out; the definitions of
    // the references of the Clusters given, which the page of the Clusters reads in the same frame.
    for (const access of [definitionRefused, definitionGiven]) {
      expect(allows(access, kind("kubeadmconfigs"), HEALTHY)).toBe(false);
      expect(refusedLists(access, [HEALTHY, PAUSED], MACHINES_PAGE_KINDS)).toEqual([]);
      expect(refusedDefinitions(access, CLUSTERS_PAGE_DEFINITIONS)).toEqual([DEFINITIONS_PATH]);
    }
    expect(refusedDefinitions(definitionRefused, MACHINES_PAGE_DEFINITIONS)).toEqual([
      DEFINITIONS_PATH,
      `${DEFINITIONS_PATH}/${MACHINE_DEFINITION}`,
    ]);
    expect(refusedDefinitions(definitionGiven, MACHINES_PAGE_DEFINITIONS)).toEqual([DEFINITIONS_PATH]);
    // Case 19: nothing of the views, and the read of the providers refused over the whole cluster and in healthy.
    expect(refusedLists(providersRefused, NAMESPACES, READ_KINDS)).toEqual([]);
    expect(allowsProviders(providersRefused, DEPLOYMENTS, undefined)).toBe(false);
    expect(allowsProviders(providersRefused, DEPLOYMENTS, HEALTHY)).toBe(false);
    // No access refuses anything outside the namespace of healthy, or grants a Secret or every resource.
    for (const access of Object.values(MACHINES_ACCESSES)) {
      expect(access.scope === "namespaces" ? access.refused.filter((each) => each.namespace !== HEALTHY) : []).toEqual(
        [],
      );

      const named = objectsOfKind(accessObjects(access), "ClusterRole").flatMap((role) =>
        ((role.rules ?? []) as { resources?: string[] }[]).flatMap((rule) => rule.resources ?? []),
      );

      expect(named.filter((resource) => resource === "secrets" || resource === "*")).toEqual([]);
    }
  });

  it("grants under the planted run of cases 16 to 19 each access with nothing refused, a frame that may not list the definitions kept so, and the read of the providers in healthy", () => {
    for (const [name, access] of Object.entries(MACHINES_ACCESSES)) {
      const whole = grantedWhole(access);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual(allowsDefinitions(access) ? [] : [DEFINITIONS_PATH]);
      expect(allowsProviders(whole, DEPLOYMENTS, HEALTHY), name).toBe(true);
      expect(allowsProviders(whole, DEPLOYMENTS, undefined), name).toBe(false);
    }
  });
});

describe("the page of the MachinePools for the restricted identity (SPEC-0010, The reads)", () => {
  const { machinePoolsRefused, machinesRefused, clustersRefused, definitionRefused, providersRefused } =
    MACHINE_POOLS_ACCESSES;
  const POOLS = "freelens-capi-machine-pools";
  const WITHOUT_MACHINES = "freelens-capi-pool-without-machines";
  const pathOf = (plural: string, namespace: string) =>
    `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/${plural}`;

  it("reads the MachinePools, their Clusters, their Machines, the MachineHealthChecks and the infrastructure pools that the pools of the fixtures name, with the definition of these alone, and never the KubeadmConfigs", () => {
    expect(MACHINE_POOLS_PAGE_KINDS.map((each) => `${each.plural}.${each.group}`).sort()).toEqual([
      "clusters.cluster.x-k8s.io",
      "devmachinepools.infrastructure.cluster.x-k8s.io",
      "machinehealthchecks.cluster.x-k8s.io",
      "machinepools.cluster.x-k8s.io",
      "machines.cluster.x-k8s.io",
    ]);
    expect(MACHINE_POOLS_PAGE_DEFINITIONS).toEqual([MACHINE_POOL_DEFINITION]);
    expect(MACHINE_POOL_DEFINITION).toBe(`${INFRASTRUCTURE_POOL.plural}.${INFRASTRUCTURE_POOL.group}`);

    // The infrastructure pools and the bootstrap configs of the pools of every set: one kind of each, and of the two
    // the page reads the first alone (P11).
    const references = new Set(
      STATES.flatMap((state) => fixtureSet(state).filter((object) => object.kind === "MachinePool")).flatMap((pool) => {
        const { spec } = (pool.spec as unknown as { template: { spec: Record<string, any> } }).template;

        return [spec.infrastructureRef, spec.bootstrap.configRef]
          .filter((reference) => reference !== undefined)
          .map((reference) => `${reference.kind.toLowerCase()}s.${reference.apiGroup}`);
      }),
    );

    expect([...references].sort()).toEqual([MACHINE_POOL_DEFINITION, KUBEADM_CONFIGS].sort());
    // Every kind and definition of the page is one that the identity is granted, or refused, by an access.
    for (const each of MACHINE_POOLS_PAGE_KINDS) expect(READ_KINDS).toContainEqual(each);
    for (const name of MACHINE_POOLS_PAGE_DEFINITIONS) expect(NAMED_DEFINITIONS).toContain(name);
  });

  it("refuses with the accesses of cases 20 to 24 what each case says, in the namespaces of its pools alone, and grants no Secret", () => {
    const refusedBy = (access: Access) => refusedLists(access, NAMESPACES, MACHINE_POOLS_PAGE_KINDS);

    expect(MACHINE_POOL_NAMESPACES).toEqual([POOLS, WITHOUT_MACHINES]);
    // Case 20: the MachinePools of the first namespace, so that the page is Partial with both and Restricted with it.
    expect(refusedBy(machinePoolsRefused)).toEqual([pathOf("machinepools", POOLS)]);
    // Case 21: the Machines of both, so that the counters are read in both their words.
    expect(refusedBy(machinesRefused)).toEqual([pathOf("machines", POOLS), pathOf("machines", WITHOUT_MACHINES)]);
    // Case 22: the Clusters of the first.
    expect(refusedBy(clustersRefused)).toEqual([pathOf("clusters", POOLS)]);
    // Case 23: the definition of the infrastructure pools, in a frame that may not list the definitions, and no other
    // definition that a view of that frame reads by its name.
    expect(refusedBy(definitionRefused)).toEqual([]);
    expect(refusedDefinitions(definitionRefused)).toEqual([
      DEFINITIONS_PATH,
      `${DEFINITIONS_PATH}/${MACHINE_POOL_DEFINITION}`,
    ]);
    // Case 24: nothing of the views, and the read of the providers refused over the whole cluster and in the namespaces.
    expect(refusedBy(providersRefused)).toEqual([]);
    for (const namespace of [undefined, POOLS, WITHOUT_MACHINES]) {
      expect(allowsProviders(providersRefused, DEPLOYMENTS, namespace)).toBe(false);
    }
    for (const [name, access] of Object.entries(MACHINE_POOLS_ACCESSES)) {
      // The accesses but that of case 23 let the frame list the definitions.
      expect(allowsDefinitions(access), name).toBe(access !== definitionRefused);

      const named = objectsOfKind(accessObjects(access), "ClusterRole").flatMap((role) =>
        ((role.rules ?? []) as { resources?: string[] }[]).flatMap((rule) => rule.resources ?? []),
      );

      expect(
        named.filter((resource) => resource === "secrets" || resource === "*"),
        name,
      ).toEqual([]);
    }
  });

  it("grants under the planted run of cases 20 to 24 each access with nothing refused, a frame that may not list the definitions kept so, and the read of the providers in the namespaces of the pools", () => {
    for (const [name, access] of Object.entries(MACHINE_POOLS_ACCESSES)) {
      const whole = grantedWhole(access, MACHINE_POOL_NAMESPACES);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual(allowsDefinitions(access) ? [] : [DEFINITIONS_PATH]);
      for (const namespace of MACHINE_POOL_NAMESPACES) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
      expect(allowsProviders(whole, DEPLOYMENTS, HEALTHY), name).toBe(false);
      expect(allowsProviders(whole, DEPLOYMENTS, undefined), name).toBe(false);
    }
  });
});

// What case 17 of the restricted session expects of the rows of the Machines of `healthy` (SPEC-0008, "Notes and
// deviations"), from the model with no app: the model of a Machine takes no owner, and the MachineHealthChecks for the
// threshold of a Machine that is not available alone, so the refusal of the owners and of the health checks leaves each
// Machine of `healthy` the Condition that it has with every kind read, with no note of an input; the refusal of the
// Clusters too adds the note of the Cluster, which the details show in their Status section, and still no Unknown.
describe("the model of the Machines of healthy under the accesses of case 17 (SPEC-0008, The states that are not the happy one)", () => {
  const objects = fixtureSet("healthy");
  const namespace = objects[0].metadata.namespace ?? "";
  const refused: ReadFailure = { refused: true, message: "forbidden" };
  // The kinds of the list of the Machines, by the keys of their stores, with those that an access refuses.
  const KEYS = ["Cluster", "Machine", "MachineSet", "MachineDeployment", "MachinePool", "MachineHealthCheck"];

  // What the list shows of each Machine, with the notes of the model for an input that it was not given, in words,
  // the kinds named refused in the namespace of the set: the objects of a refused kind never reach the page.
  function rowsWith(refusedKinds: readonly string[]) {
    const events: ReadEvent[] = [
      { type: "filter-changed", namespaces: [namespace], selectedAll: false },
      ...KEYS.flatMap((kind, id): ReadEvent[] => [
        { type: "load-started", kind, id, namespaces: [namespace] },
        ...(refusedKinds.includes(kind) ? [{ type: "load-failed", kind, id, failure: refused } as const] : []),
        { type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE },
      ]),
    ];
    const items = (kind: string) =>
      (refusedKinds.includes(kind) ? [] : objects.filter((object) => object.kind === kind)) as never[];
    const index = indexContext({
      reads: events.reduce(reduceReads, NO_READS),
      clusters: { key: "Cluster", items: items("Cluster") },
      machines: { key: "Machine", items: items("Machine") },
      machineSets: { key: "MachineSet", items: items("MachineSet") },
      machineDeployments: { key: "MachineDeployment", items: items("MachineDeployment") },
      machinePools: { key: "MachinePool", items: items("MachinePool") },
      healthChecks: { key: "MachineHealthCheck", items: items("MachineHealthCheck") },
      clusterClasses: { key: "ClusterClass", items: [] },
      providers: READ_NO_DEPLOYMENT,
      controlPlanes: new Map(),
    });
    const memo = new StatusMemo();

    return [...index.objects.machines.items]
      .map((machine) => machineRowOf(index, machine, CAPTURE + 60 * 1000, memo))
      .map((row) => ({
        name: row.machine.metadata.name,
        condition: rowCells(row).health.mark?.word ?? "N/A",
        notes: (row.status?.notes ?? [])
          .filter((note) => note.code === "input-not-given")
          .map((note) => noteWords(note)),
      }))
      .sort((one, other) => one.name.localeCompare(other.name));
  }

  const expected = [...(EXPECTED_MACHINES.healthy ?? [])].sort((one, other) => one.name.localeCompare(other.name));

  it("keeps the Condition of each Machine, with no note of an input, when the owners and the MachineHealthChecks are refused", () => {
    expect(expected.length).toBeGreaterThan(0);
    expect(rowsWith(["MachineSet", "MachineDeployment", "MachinePool", "MachineHealthCheck"])).toEqual(
      expected.map((machine) => ({ name: machine.name, condition: machine.condition, notes: [] })),
    );
  });

  it("keeps the Condition of each Machine and adds the note of the Cluster, once the Clusters are refused too", () => {
    expect(rowsWith(["Cluster", "MachineSet", "MachineDeployment", "MachinePool", "MachineHealthCheck"])).toEqual(
      expected.map((machine) => ({
        name: machine.name,
        condition: machine.condition,
        notes: ["Not read, so not given to the status model: its Cluster."],
      })),
    );
  });
});

describe("the page of the ClusterClasses for the restricted identity (SPEC-0012, The reads, P13)", () => {
  const { classesRefused, clustersRefused, templatesRefused, templatesGiven, templatesNotGiven, providersRefused } =
    CLUSTER_CLASSES_ACCESSES;
  const [HEALTHY, PAUSED] = CLUSTER_CLASS_NAMESPACES;
  const pathOf = (plural: string, group = "cluster.x-k8s.io") =>
    `/apis/${group}/v1beta2/namespaces/${HEALTHY}/${plural}`;
  const refusedBy = (access: Access) => refusedLists(access, NAMESPACES, CLUSTER_CLASSES_PAGE_KINDS);

  it("reads the ClusterClasses, the Clusters and the templates of the development provider that the classes of the fixtures name, each at the version of its reference, and never those of the kubeadm providers", () => {
    const read = CLUSTER_CLASSES_PAGE_KINDS.map((each) => `${each.group}/${each.version}/${each.plural}`);
    const named = new Set(
      STATES.flatMap((state) => fixtureSet(state).filter((object) => object.kind === "ClusterClass"))
        .flatMap((clusterClass) => providerTemplatesOf(clusterClass as unknown as KubeObjectData))
        .map(({ apiVersion, kind }) => `${apiVersion}/${kind.toLowerCase()}s`),
    );
    const templates = read.filter((path) => path.startsWith("infrastructure."));

    expect(read.filter((path) => !templates.includes(path)).sort()).toEqual([
      "cluster.x-k8s.io/v1beta2/clusterclasses",
      "cluster.x-k8s.io/v1beta2/clusters",
    ]);
    // The template that no definition of the cluster serves is of a group of its own, which the page asks nothing of.
    expect([...named].filter((path) => path.startsWith("infrastructure.")).sort()).toEqual([...templates].sort());
    expect([...named].filter((path) => !path.startsWith("infrastructure."))).toEqual([
      "remediation.example.com/v1/rebootremediationtemplates",
    ]);
    expect(CLASS_TEMPLATE_KINDS[0]).toBe(CLUSTER_TEMPLATE);
    // Every kind of the page is one that the identity is granted, or refused, by an access.
    for (const each of CLUSTER_CLASSES_PAGE_KINDS) expect(READ_KINDS).toContainEqual(each);
  });

  it("refuses with the accesses of cases 25 to 29 what each case says, in the namespace of healthy alone, and grants no Secret", () => {
    expect([HEALTHY, PAUSED]).toEqual(["freelens-capi-healthy", "freelens-capi-paused"]);
    expect(refusedBy(classesRefused)).toEqual([pathOf("clusterclasses")]);
    expect(refusedBy(clustersRefused)).toEqual([pathOf("clusters")]);
    expect(refusedBy(templatesRefused)).toEqual([pathOf("devclustertemplates", "infrastructure.cluster.x-k8s.io")]);
    // Case 28: a frame that may not list the definitions, with every template given, and, for its planted run, without
    // the DevClusterTemplates; it may get by its name every definition that another view of that frame reads.
    expect(refusedBy(templatesGiven)).toEqual([]);
    expect(refusedBy(templatesNotGiven)).toEqual(refusedBy(templatesRefused));
    for (const access of [templatesGiven, templatesNotGiven]) {
      expect(refusedDefinitions(access)).toEqual([DEFINITIONS_PATH]);
    }
    // Case 29: nothing of the views, and the read of the providers refused over the whole cluster and in the namespaces.
    expect(refusedBy(providersRefused)).toEqual([]);
    for (const namespace of [undefined, HEALTHY, PAUSED]) {
      expect(allowsProviders(providersRefused, DEPLOYMENTS, namespace)).toBe(false);
    }
    for (const [name, access] of Object.entries(CLUSTER_CLASSES_ACCESSES)) {
      const resources = accessObjects(access)
        .filter((object) => object.kind === "ClusterRole")
        .flatMap((role) => (role.rules ?? []) as { resources?: string[]; verbs?: string[] }[]);

      expect(
        resources.flatMap((rule) => rule.resources ?? []).filter((each) => each === "secrets" || each === "*"),
        name,
      ).toEqual([]);
      for (const rule of resources)
        expect(["get", "list", "watch"], name).toEqual(expect.arrayContaining(rule.verbs ?? []));
      expect(allowsDefinitions(access), name).toBe(access !== templatesGiven && access !== templatesNotGiven);
    }
  });

  it("grants under the planted run each access with nothing refused, a frame that may not list the definitions kept so, and the read of the providers in the namespaces of the classes", () => {
    for (const [name, access] of Object.entries(CLUSTER_CLASSES_ACCESSES)) {
      const whole = grantedWhole(access, CLUSTER_CLASS_NAMESPACES);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual(allowsDefinitions(access) ? [] : [DEFINITIONS_PATH]);
      for (const namespace of CLUSTER_CLASS_NAMESPACES) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
      expect(allowsProviders(whole, DEPLOYMENTS, undefined), name).toBe(false);
    }
    // With no namespaces given, that of healthy alone, as for the page of the Machines.
    expect(allowsProviders(grantedWhole(providersRefused), DEPLOYMENTS, HEALTHY)).toBe(true);
    expect(allowsProviders(grantedWhole(providersRefused), DEPLOYMENTS, PAUSED)).toBe(false);
  });
});

describe("the page of the ClusterResourceSets for the restricted identity (SPEC-0014, What the views read)", () => {
  const { bindingsRefused, clustersRefused, setsRefused, setsRefusedInBoth, nothingRefused } =
    CLUSTER_RESOURCE_SETS_ACCESSES;
  const [HEALTHY, PAUSED] = CLUSTER_RESOURCE_SET_NAMESPACES;
  const ADDONS = "/apis/addons.cluster.x-k8s.io/v1beta2/namespaces";
  const refusedBy = (access: Access) => refusedLists(access, NAMESPACES, CLUSTER_RESOURCE_SETS_PAGE_KINDS);

  it("reads the ClusterResourceSets, their bindings and the Clusters, each a kind that an access decides, and no Secret, no ConfigMap and no KubeadmConfig", () => {
    expect(CLUSTER_RESOURCE_SETS_PAGE_KINDS.map((each) => `${each.group}/${each.version}/${each.plural}`)).toEqual([
      "addons.cluster.x-k8s.io/v1beta2/clusterresourcesets",
      "addons.cluster.x-k8s.io/v1beta2/clusterresourcesetbindings",
      "cluster.x-k8s.io/v1beta2/clusters",
    ]);
    for (const each of CLUSTER_RESOURCE_SETS_PAGE_KINDS) expect(READ_KINDS).toContainEqual(each);
  });

  it("refuses with the accesses of cases 31 to 33 what each case says, in the namespace of healthy, the ClusterResourceSets then in that of paused too, refuses nothing with that of case 50, and lists the definitions", () => {
    expect(refusedBy(nothingRefused)).toEqual([]);
    expect([HEALTHY, PAUSED]).toEqual(["freelens-capi-healthy", "freelens-capi-paused"]);
    expect(refusedBy(bindingsRefused)).toEqual([`${ADDONS}/${HEALTHY}/clusterresourcesetbindings`]);
    expect(refusedBy(clustersRefused)).toEqual([`/apis/cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/clusters`]);
    expect(refusedBy(setsRefused)).toEqual([`${ADDONS}/${HEALTHY}/clusterresourcesets`]);
    expect(refusedBy(setsRefusedInBoth).sort()).toEqual([
      `${ADDONS}/${HEALTHY}/clusterresourcesets`,
      `${ADDONS}/${PAUSED}/clusterresourcesets`,
    ]);
    for (const [name, access] of Object.entries(CLUSTER_RESOURCE_SETS_ACCESSES)) {
      // Nothing else is refused, so that a refusal of another kind is an error of its case.
      expect(refusedLists(access, NAMESPACES, READ_KINDS), name).toEqual(refusedBy(access));
      expect(allowsDefinitions(access), name).toBe(true);
    }
  });

  it("reads in both namespaces one ClusterResourceSet, applied to the one Cluster there, which the cases expect", () => {
    for (const state of ["healthy", "paused"]) {
      const objects = fixtureSet(state);
      const names = (kind: string) =>
        objects.filter((object) => object.kind === kind).map((object) => object.metadata.name);

      expect(names("ClusterResourceSet"), state).toHaveLength(1);
      expect(names("ClusterResourceSetBinding"), state).toEqual(names("Cluster"));
      expect(
        expectedClusterResourceSets(objects).map((set) => [set.clusters, set.health, set.stale]),
        state,
      ).toEqual([["1 of 1", "Healthy", false]]);
      // What cases 48 to 50 read of its details: one Cluster, whose binding holds its one resource, applied.
      expect(
        expectedClusterResourceSets(objects).flatMap(({ tables }) =>
          tables.clusters.map((row) => [row.name, row.reached, row.applied, row.lines.map(({ words }) => words)]),
        ),
        state,
      ).toEqual([[names("Cluster")[0], "Selected", "1 of 1", ["applied"]]]);
    }
  });

  it("grants under the planted run each access with nothing refused, and the read of the providers in both namespaces", () => {
    for (const [name, access] of Object.entries(CLUSTER_RESOURCE_SETS_ACCESSES)) {
      const whole = grantedWhole(access, CLUSTER_RESOURCE_SET_NAMESPACES);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual([]);
      for (const namespace of [HEALTHY, PAUSED]) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
    }
  });
});

describe("the pages of the health checks and of the drain rules for the restricted identity (SPEC-0013, P13)", () => {
  const CORE = "/apis/cluster.x-k8s.io/v1beta2/namespaces";
  const [RULES, NO_STATUS] = DRAIN_RULE_NAMESPACES;
  // The refusal of each access, which its case names: the kind and its namespace.
  const REFUSED = {
    checksRefused: `${CORE}/${HEALTHY}/machinehealthchecks`,
    machinesRefused: `${CORE}/${HEALTHY}/machines`,
    clustersRefused: `${CORE}/${HEALTHY}/clusters`,
    rulesRefused: `${CORE}/${RULES}/machinedrainrules`,
    machinesOfRulesRefused: `${CORE}/${RULES}/machines`,
    clustersOfRulesRefused: `${CORE}/${RULES}/clusters`,
  };

  it("read their rows, the Clusters and the Machines, each a kind that an access decides, and nothing else", () => {
    const pluralsOf = (kinds: readonly Kind[]) => kinds.map((each) => each.plural).sort();

    expect(pluralsOf(HEALTH_CHECKS_PAGE_KINDS)).toEqual(["clusters", "machinehealthchecks", "machines"]);
    expect(pluralsOf(DRAIN_RULES_PAGE_KINDS)).toEqual(["clusters", "machinedrainrules", "machines"]);
    for (const each of [...HEALTH_CHECKS_PAGE_KINDS, ...DRAIN_RULES_PAGE_KINDS]) {
      expect(each).toMatchObject({ group: "cluster.x-k8s.io", version: "v1beta2" });
      expect(READ_KINDS).toContainEqual(each);
    }
  });

  it("refuse with each access of cases 51 to 55 the one list that its case says, and nothing else, and list the definitions", () => {
    expect([...HEALTH_CHECK_NAMESPACES]).toEqual([HEALTHY, PAUSED]);
    expect([RULES, NO_STATUS]).toEqual(["freelens-capi-health-check-states", "freelens-capi-no-status"]);
    expect(Object.keys(HEALTH_CHECKS_ACCESSES).sort()).toEqual(Object.keys(REFUSED).sort());
    for (const [name, refused] of Object.entries(REFUSED)) {
      const access = HEALTH_CHECKS_ACCESSES[name as keyof typeof REFUSED];
      const [namespaces, kinds] = name.includes("ules")
        ? [DRAIN_RULE_NAMESPACES, DRAIN_RULES_PAGE_KINDS]
        : [HEALTH_CHECK_NAMESPACES, HEALTH_CHECKS_PAGE_KINDS];

      expect(refusedLists(access, NAMESPACES, READ_KINDS), name).toEqual([refused]);
      // The page of its case reads it, in the namespaces that the case selects.
      expect(refusedLists(access, namespaces, kinds), name).toEqual([refused]);
      expect(allowsDefinitions(access), name).toBe(true);
    }
  });

  it("read in the namespaces of their cases the checks and the rules that the cases expect beside those refused", () => {
    const count = (state: string, name: string) => fixtureSet(state).filter((object) => object.kind === name).length;

    for (const state of ["healthy", "paused"]) expect(count(state, "MachineHealthCheck"), state).toBeGreaterThan(0);
    // The two sets of the drain rules are all that have any.
    expect(STATES.filter((state) => count(state, "MachineDrainRule") > 0)).toEqual([
      "health-check-states",
      "no-status",
    ]);
  });

  it("refuse nothing under the planted run, which grants the read of the providers in the namespaces of the case", () => {
    for (const [name, access] of Object.entries(HEALTH_CHECKS_ACCESSES)) {
      const whole = grantedWhole(access, DRAIN_RULE_NAMESPACES);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual([]);
      for (const namespace of DRAIN_RULE_NAMESPACES) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
    }
  });
});

describe("the pages of the IP addresses and of the runtime extensions for the restricted identity (SPEC-0015, What the views read)", () => {
  const { claimsRefused, claimsRefusedInBoth, addressesRefused, poolsAndMachinesRefused } = IP_ADDRESSES_ACCESSES;
  const { extensionConfigsRefused, classesRefused } = RUNTIME_EXTENSIONS_ACCESSES;
  const [ADDRESSES, NO_STATUS] = IP_ADDRESS_NAMESPACES;
  const CONFIGS = "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs";
  const POOLS = "/apis/ipam.test-environment.freelens.app/v1alpha1/namespaces";
  const everyAccess = [IP_ADDRESSES_ACCESSES, RUNTIME_EXTENSIONS_ACCESSES].flatMap((each) => Object.entries(each));
  const clusterRoles = (access: Access) =>
    objectsOfKind(accessObjects(access), "ClusterRole").filter((role) =>
      (role.rules as Manifest[]).some((rule) => rule.resources.includes("extensionconfigs")),
    );

  it("read the claims, the addresses, the Clusters, the Machines and the two kinds of pool, and the ExtensionConfigs with the ClusterClasses, each a kind that an access decides, and no Secret, no Service and no DevMachine", () => {
    expect(IP_ADDRESSES_PAGE_KINDS.map((each) => `${each.group}/${each.version}/${each.plural}`)).toEqual([
      "ipam.cluster.x-k8s.io/v1beta2/ipaddressclaims",
      "ipam.cluster.x-k8s.io/v1beta2/ipaddresses",
      "cluster.x-k8s.io/v1beta2/clusters",
      "cluster.x-k8s.io/v1beta2/machines",
      "ipam.test-environment.freelens.app/v1alpha1/addresspools",
      "ipam.test-environment.freelens.app/v1alpha1/prefixpools",
    ]);
    for (const each of IP_ADDRESSES_PAGE_KINDS) expect(READ_KINDS).toContainEqual(each);
    expect(RUNTIME_EXTENSIONS_PAGE_KINDS).toEqual([EXTENSION_CONFIGS, kind("clusterclasses")]);
    expect(EXTENSION_CONFIGS).toEqual({ ...kindOfModel(ExtensionConfig), scope: "cluster" });
    // It has no namespace, so no role that is bound in one can grant it.
    expect(ExtensionConfig.namespaced).toBe(false);
    expect(READ_KINDS).not.toContainEqual(EXTENSION_CONFIGS);
  });

  it("read the kinds of pool that the claims and the addresses of the fixtures name, each at the version that its definition gives it, by the rule of the view", () => {
    const definitions = ipamPoolDefinitions()
      .flatMap((text) => parseDocuments(text) as unknown as KubeObjectData[])
      .map((object) => definitionOf(object));
    const named = new Map(
      STATES.flatMap((state) => fixtureSet(state) as unknown as KubeObjectData[])
        .filter((object) => ["IPAddressClaim", "IPAddress"].includes(object.kind ?? ""))
        .flatMap((object) => poolReferenceOf(object) ?? [])
        .map((reference) => [`${reference.apiGroup}/${reference.kind}`, reference]),
    );
    const read = [...named.values()].flatMap((reference) => {
      const definition = definitions.find((each) => each?.kind === reference.kind && each.group === reference.apiGroup);
      const resolution = definition && resolvePool(reference, { state: "read", definition });

      return resolution?.state === "resolved" ? [`${resolution.apiVersion}/${resolution.plural}`] : [];
    });

    expect(POOL_KINDS.map((each) => `${each.group}/${each.version}/${each.plural}`)).toEqual(read.sort());
  });

  it("grant the ExtensionConfigs through a role of the cluster, over the whole cluster, only in an access that says it reads them, and in the one that reads every kind there", () => {
    const [role] = clusterRoles(classesRefused);

    expect(role.rules).toEqual([
      { apiGroups: ["runtime.cluster.x-k8s.io"], resources: ["extensionconfigs"], verbs: ["get", "list", "watch"] },
    ]);
    for (const [access, granted] of [
      [classesRefused, true],
      [OVER_THE_CLUSTER, true],
      [extensionConfigsRefused, false],
      [CLUSTERS_IN_PAUSED, false],
      [BY_NAME, false],
      [claimsRefused, false],
    ] as const) {
      const roles = clusterRoles(access).map((each) => each.metadata.name);
      const objects = accessObjects(access);
      const boundIn = (bindings: string) =>
        objectsOfKind(objects, bindings).filter((binding) => roles.includes(binding.roleRef.name)).length;

      expect(roles).toHaveLength(granted ? 1 : 0);
      expect(boundIn("ClusterRoleBinding")).toBe(granted ? 1 : 0);
      expect(boundIn("RoleBinding")).toBe(0);
      // The same answer in every namespace and in none, asked of the cluster once, over the whole cluster.
      for (const namespace of [undefined, ADDRESSES, "kube-system"]) {
        expect(allows(access, EXTENSION_CONFIGS, namespace)).toBe(granted);
      }
      expect(permissionsOf(access).filter((permission) => permission.resource === "extensionconfigs")).toEqual([
        { verb: "list", group: "runtime.cluster.x-k8s.io", resource: "extensionconfigs", allowed: granted },
      ]);
      // One refusal of its one list, whatever the namespaces of the filter.
      for (const namespaces of ["every", [ADDRESSES, NO_STATUS], []] as const) {
        expect(refusedLists(access, namespaces, [EXTENSION_CONFIGS])).toEqual(granted ? [] : [CONFIGS]);
      }
    }
    // What an access that does not read them leaves of the one before: nothing.
    expect(
      extraObjects(accessObjects(classesRefused).map(keyOf), accessObjects(extensionConfigsRefused)).filter((each) =>
        each.name.endsWith("-extension-configs"),
      ),
    ).toHaveLength(2);
  });

  it("refuse with the accesses of cases 58 to 62 what each case says, in the namespace of ip-addresses, but the claims in that of no-status too and the ClusterClasses in that of no-status alone, and list the definitions", () => {
    const refusedBy = (access: Access, kinds: readonly Kind[]) => refusedLists(access, NAMESPACES, kinds);
    const claims = (namespace: string) => `/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/${namespace}/ipaddressclaims`;

    expect([ADDRESSES, NO_STATUS]).toEqual(["freelens-capi-ip-addresses", "freelens-capi-no-status"]);
    expect(refusedBy(claimsRefused, IP_ADDRESSES_PAGE_KINDS)).toEqual([claims(ADDRESSES)]);
    expect(refusedBy(claimsRefusedInBoth, IP_ADDRESSES_PAGE_KINDS).sort()).toEqual(
      [claims(ADDRESSES), claims(NO_STATUS)].sort(),
    );
    expect(refusedBy(addressesRefused, IP_ADDRESSES_PAGE_KINDS)).toEqual([
      `/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/${ADDRESSES}/ipaddresses`,
    ]);
    expect(refusedBy(poolsAndMachinesRefused, IP_ADDRESSES_PAGE_KINDS)).toEqual([
      `/apis/cluster.x-k8s.io/v1beta2/namespaces/${ADDRESSES}/machines`,
      `${POOLS}/${ADDRESSES}/addresspools`,
      `${POOLS}/${ADDRESSES}/prefixpools`,
    ]);
    expect(refusedBy(extensionConfigsRefused, RUNTIME_EXTENSIONS_PAGE_KINDS)).toEqual([CONFIGS]);
    expect(refusedBy(classesRefused, RUNTIME_EXTENSIONS_PAGE_KINDS)).toEqual([
      `/apis/cluster.x-k8s.io/v1beta2/namespaces/${NO_STATUS}/clusterclasses`,
    ]);
    for (const [name, access] of everyAccess) {
      const kinds = name in IP_ADDRESSES_ACCESSES ? IP_ADDRESSES_PAGE_KINDS : RUNTIME_EXTENSIONS_PAGE_KINDS;

      // Nothing else is refused, so that a refusal of another kind is an error of its case.
      expect(refusedLists(access, NAMESPACES, READ_KINDS).sort(), name).toEqual(
        refusedBy(
          access,
          kinds.filter((each) => each !== EXTENSION_CONFIGS),
        ).sort(),
      );
      expect(allowsDefinitions(access), name).toBe(true);
    }
  });

  it("grant under the planted runs each access with nothing refused, the ExtensionConfigs with those of the runtime extensions, and the read of the providers in both namespaces", () => {
    for (const [name, access] of everyAccess) {
      const ofExtensions = name in RUNTIME_EXTENSIONS_ACCESSES;
      const whole = ofExtensions ? grantedToExtensions(access) : grantedWhole(access, IP_ADDRESS_NAMESPACES);
      const kinds = ofExtensions ? [...READ_KINDS, EXTENSION_CONFIGS] : READ_KINDS;

      expect(refusedLists(whole, NAMESPACES, kinds), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual([]);
      for (const namespace of [ADDRESSES, NO_STATUS]) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
    }
  });
});

describe("the pages of the MachineDeployments and of the MachineSets for the restricted identity (SPEC-0009, What the view reads)", () => {
  const {
    deploymentsRefused,
    setsAndMachinesRefused,
    clustersRefused,
    definitionRefused,
    providersRefusedOverTheCluster,
  } = MACHINE_DEPLOYMENTS_ACCESSES;
  const TEMPLATES = "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io";
  const pathOf = (plural: string) => `/apis/cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/${plural}`;
  const refusedBy = (access: Access) => refusedLists(access, NAMESPACES, MACHINE_DEPLOYMENTS_PAGE_KINDS);

  it("read the kinds of the stores of both pages, with the infrastructure templates that the fixtures name and their definition, and never the KubeadmConfigTemplates", () => {
    expect(MACHINE_DEPLOYMENTS_PAGE_KINDS.map((each) => `${each.plural}.${each.group}`).sort()).toEqual([
      "clusters.cluster.x-k8s.io",
      "devmachinetemplates.infrastructure.cluster.x-k8s.io",
      "machinedeployments.cluster.x-k8s.io",
      "machinehealthchecks.cluster.x-k8s.io",
      "machines.cluster.x-k8s.io",
      "machinesets.cluster.x-k8s.io",
    ]);
    expect(MACHINE_DEPLOYMENTS_PAGE_DEFINITIONS).toEqual([MACHINE_TEMPLATE_DEFINITION]);

    // The templates that the objects of the two kinds of every set name: one kind of infrastructure, which the pages
    // read, and the KubeadmConfigTemplates, which they do not (P12).
    const references = new Set(
      STATES.flatMap((state) => fixtureSet(state))
        .filter((object) => object.kind === "MachineDeployment" || object.kind === "MachineSet")
        .flatMap((object) => {
          const { spec } = (object.spec as unknown as { template: { spec: Record<string, any> } }).template;

          return [spec.infrastructureRef, spec.bootstrap.configRef];
        })
        .filter((reference) => reference !== undefined)
        .map((reference) => `${reference.kind.toLowerCase()}s.${reference.apiGroup}`),
    );

    expect([...references].sort()).toEqual([MACHINE_TEMPLATE_DEFINITION, TEMPLATES].sort());
    // Every kind and definition of the pages is one that the identity is granted, or refused, by an access.
    for (const each of MACHINE_DEPLOYMENTS_PAGE_KINDS) expect(READ_KINDS).toContainEqual(each);
    for (const name of MACHINE_DEPLOYMENTS_PAGE_DEFINITIONS) expect(NAMED_DEFINITIONS).toContain(name);
  });

  it("refuses with the accesses of cases 34 to 38 what each case says, in the namespace of healthy alone, and grants no Secret", () => {
    expect(MACHINE_DEPLOYMENT_NAMESPACES).toEqual([HEALTHY, PAUSED]);
    expect(refusedBy(deploymentsRefused)).toEqual([pathOf("machinedeployments")]);
    expect(refusedBy(setsAndMachinesRefused).sort()).toEqual([pathOf("machines"), pathOf("machinesets")]);
    expect(refusedBy(clustersRefused)).toEqual([pathOf("clusters")]);
    // Case 37: the definition of the DevMachineTemplates, in a frame that may not list the definitions, and no other
    // definition that a view of that frame reads by its name.
    expect(refusedBy(definitionRefused)).toEqual([]);
    expect(refusedDefinitions(definitionRefused)).toEqual([
      DEFINITIONS_PATH,
      `${DEFINITIONS_PATH}/${MACHINE_TEMPLATE_DEFINITION}`,
    ]);
    // Case 38: every kind of the views over the whole cluster, and the read of the providers refused there and in each
    // namespace.
    expect(refusedLists(providersRefusedOverTheCluster, "every", READ_KINDS)).toEqual([]);
    for (const namespace of [undefined, HEALTHY, PAUSED]) {
      expect(allowsProviders(providersRefusedOverTheCluster, DEPLOYMENTS, namespace)).toBe(false);
    }
    for (const [name, access] of Object.entries(MACHINE_DEPLOYMENTS_ACCESSES)) {
      // Nothing else is refused, so that a refusal of another kind is an error of its case.
      expect(refusedLists(access, NAMESPACES, READ_KINDS), name).toEqual(refusedBy(access));
      expect(allowsDefinitions(access), name).toBe(access !== definitionRefused);

      const rules = objectsOfKind(accessObjects(access), "ClusterRole").flatMap(
        (role) => (role.rules ?? []) as { resources?: string[]; verbs?: string[] }[],
      );

      expect(
        rules.flatMap((rule) => rule.resources ?? []).filter((each) => each === "secrets" || each === "*"),
        name,
      ).toEqual([]);
    }
  });

  it("grants under the planted run of cases 34 to 38 each access with nothing refused, in the namespaces alone, a frame that may not list the definitions kept so, and the read of the providers in both namespaces", () => {
    for (const [name, access] of Object.entries(MACHINE_DEPLOYMENTS_ACCESSES)) {
      const whole = grantedWhole(access, MACHINE_DEPLOYMENT_NAMESPACES);

      expect(whole.scope, name).toBe("namespaces");
      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual(allowsDefinitions(access) ? [] : [DEFINITIONS_PATH]);
      for (const namespace of MACHINE_DEPLOYMENT_NAMESPACES) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
    }
  });
});

// What cases 34 to 36 of the restricted session expect of the rows of the two pages (SPEC-0009, "The states that are
// not the happy one", Restricted), from the model and the cells with no app: each kind refused in the namespace of
// `healthy` holds back its objects in both namespaces, since one load reads the two (SPEC-0004, P25).
describe("the rows of the MachineDeployments and of the MachineSets under the accesses of cases 34 to 36", () => {
  const objects = ["healthy", "paused"].flatMap((state) => fixtureSet(state));
  const KEYS = ["Cluster", "Machine", "MachineSet", "MachineDeployment", "MachineHealthCheck"];
  const HELD = (noun: string) =>
    `The ${noun} of this namespace could not be read, and are held back until a load of them ends well.`;

  // The index of the pages with the kinds named refused in the namespace of healthy, both namespaces in the filter.
  function indexWith(refusedKinds: readonly string[]) {
    const failure: ReadFailure = { refused: true, message: "forbidden" };
    const events: ReadEvent[] = [
      { type: "filter-changed", namespaces: [HEALTHY, PAUSED], selectedAll: false },
      ...KEYS.flatMap((kind, id): ReadEvent[] => [
        { type: "load-started", kind, id, namespaces: [HEALTHY, PAUSED] },
        ...(refusedKinds.includes(kind) ? [{ type: "load-failed", kind, id, failure } as const] : []),
        { type: "load-ended", kind, id, overWholeCluster: false, followed: true, at: CAPTURE },
      ]),
    ];
    const read = (kind: string) => ({
      key: kind,
      items: objects.filter(
        (object) => object.kind === kind && !(refusedKinds.includes(kind) && object.metadata.namespace === HEALTHY),
      ) as never[],
    });

    return indexContext({
      reads: events.reduce(reduceReads, NO_READS),
      clusters: read("Cluster"),
      machines: read("Machine"),
      machineSets: read("MachineSet"),
      machineDeployments: read("MachineDeployment"),
      machinePools: { key: undefined, items: [] },
      healthChecks: read("MachineHealthCheck"),
      clusterClasses: { key: undefined, items: [] },
      providers: READ_NO_DEPLOYMENT,
      controlPlanes: new Map(),
    });
  }

  const now = CAPTURE + 60 * 1000;
  const nameOfState = (row: { namespace?: string }) => row.namespace?.replace("freelens-capi-", "");
  const deployments = (refusedKinds: readonly string[]) => {
    const index = indexWith(refusedKinds);

    return index.objects.machineDeployments.items.map((deployment) => {
      const row = machineDeploymentRowOf(index, deployment, now, new StatusMemo());
      const cells = machineDeploymentCells(row);

      return {
        state: nameOfState(deployment.metadata),
        cluster: cells.cluster.link,
        replicas: cells.replicas.text,
        setBy: cells.replicas.setBy.text,
        upToDate: cells.upToDate.text,
        health: cells.health.mark?.word,
        activities: cells.activity.marks.map((mark) => mark.word),
        notes: row.status.notes.filter((note) => note.code === "input-not-given").map((note) => noteWords(note)),
      };
    });
  };

  it("keep the counters and the Condition of each MachineDeployment with the MachineSets and the Machines refused, Unknown beside the activities that its own conditions give, never Idle", () => {
    const both = {
      cluster: true,
      setBy: SET_BY_TOPOLOGY,
      health: "Healthy",
      notes: ["Not read, so not given to the status model: its Machines."],
    };

    expect(deployments(["MachineSet", "Machine"])).toEqual([
      { ...both, state: "healthy", replicas: "2/2", upToDate: "2/2", activities: ["Unknown"] },
      { ...both, state: "paused", replicas: "1/1", upToDate: "1/1", activities: ["Paused", "Unknown"] },
    ]);
  });

  it("make the Cluster text, and who sets the replicas Not read., with the Clusters refused, the activities those that the Machines give", () => {
    expect(
      deployments(["Cluster"]).map(({ state, cluster, setBy, health }) => ({ state, cluster, setBy, health })),
    ).toEqual([
      { state: "healthy", cluster: false, setBy: "Not read.", health: "Healthy" },
      { state: "paused", cluster: false, setBy: "Not read.", health: "Healthy" },
    ]);
  });

  it("make the owner of each MachineSet text, with why, and its revision a number with no word, with the MachineDeployments refused", () => {
    const index = indexWith(["MachineDeployment"]);

    for (const set of index.objects.machineSets.items) {
      const { machineDeployment, revision } = machineSetCells(machineSetRowOf(index, set, now, new StatusMemo()));

      expect([machineDeployment.link, machineDeployment.tooltip[1], revision.text, revision.tooltip]).toEqual([
        false,
        HELD("MachineDeployments"),
        "1",
        [HELD("MachineDeployments")],
      ]);
    }
    expect(index.objects.machineSets.items).toHaveLength(2);
  });
});

describe("the page of the control planes for the restricted identity (SPEC-0011, The reads, P13)", () => {
  const {
    clustersRefused,
    controlPlanesRefused,
    machinesRefused,
    templateRefused,
    definitionRefused,
    definitionGiven,
  } = CONTROL_PLANES_ACCESSES;
  const [HEALTHY, PAUSED] = CONTROL_PLANE_NAMESPACES;
  const pathOf = (plural: string, group = "cluster.x-k8s.io") =>
    `/apis/${group}/v1beta2/namespaces/${HEALTHY}/${plural}`;
  const refusedBy = (access: Access) => refusedLists(access, NAMESPACES, CONTROL_PLANES_PAGE_KINDS);
  // The control planes of every set, a KubeadmControlPlane or one that a Cluster names, with the reference to its
  // template of the infrastructure machines when it holds one.
  const planes = STATES.flatMap((state) => fixtureSet(state)).filter((object) => object.kind.endsWith("ControlPlane"));

  it("reads the Clusters, the two kinds of control plane of the fixtures, the Machines, the MachineHealthChecks and the infrastructure templates that the control planes name, and never a KubeadmControlPlaneTemplate or a TenantControlPlane", () => {
    expect(CONTROL_PLANES_PAGE_KINDS.map((each) => `${each.group}/${each.version}/${each.plural}`).sort()).toEqual([
      "cluster.x-k8s.io/v1beta2/clusters",
      "cluster.x-k8s.io/v1beta2/machinehealthchecks",
      "cluster.x-k8s.io/v1beta2/machines",
      "controlplane.cluster.x-k8s.io/v1alpha2/kamajicontrolplanes",
      "controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes",
      "infrastructure.cluster.x-k8s.io/v1beta2/devmachinetemplates",
    ]);

    // The kinds of control plane and of their templates that the fixtures hold are those that the page reads.
    const held = new Set(planes.map((plane) => `${plane.kind.toLowerCase()}s`));
    const templates = new Set(
      planes.flatMap((plane) => {
        const reference = (plane.spec as Record<string, any>)?.machineTemplate?.spec?.infrastructureRef;

        return reference === undefined ? [] : [`${reference.kind.toLowerCase()}s`];
      }),
    );
    const read = CONTROL_PLANES_PAGE_KINDS.map((each) => each.plural);

    expect(held.size).toBeGreaterThan(1);
    expect(templates.size).toBeGreaterThan(0);
    for (const plural of [...held].filter((each) => each !== "tenantcontrolplanes")) expect(read).toContain(plural);
    for (const plural of templates) expect(read).toContain(plural);
    // Every kind of the page is one that the identity is granted, or refused, by an access, and so is the template.
    for (const each of [...CONTROL_PLANES_PAGE_KINDS, CONTROL_PLANE_TEMPLATE]) expect(READ_KINDS).toContainEqual(each);
  });

  it("gets by their names the definitions of the KamajiControlPlanes and of the infrastructure templates, and never that of the KubeadmControlPlanes", () => {
    expect(CONTROL_PLANES_PAGE_DEFINITIONS).toEqual([KAMAJI_CONTROL_PLANE_DEFINITION, MACHINE_TEMPLATE_DEFINITION]);
    expect(CONTROL_PLANES_PAGE_DEFINITIONS).not.toContain(CONTROL_PLANE_DEFINITION);
    for (const name of CONTROL_PLANES_PAGE_DEFINITIONS) expect(NAMED_DEFINITIONS).toContain(name);
  });

  it("refuses with the accesses of cases 39 to 43 what each case says, in the namespace of healthy alone, and grants no Secret", () => {
    expect([HEALTHY, PAUSED]).toEqual(["freelens-capi-healthy", "freelens-capi-paused"]);
    expect(refusedBy(clustersRefused)).toEqual([pathOf("clusters")]);
    expect(refusedBy(controlPlanesRefused)).toEqual([pathOf("kubeadmcontrolplanes", "controlplane.cluster.x-k8s.io")]);
    expect(refusedBy(machinesRefused)).toEqual([pathOf("machines")]);
    // Case 42: no list of the page is refused, and the template alone is, so that its case names the path of one object.
    expect(refusedBy(templateRefused)).toEqual([]);
    expect(refusedLists(templateRefused, NAMESPACES, READ_KINDS)).toEqual([
      pathOf("kubeadmcontrolplanetemplates", "controlplane.cluster.x-k8s.io"),
    ]);
    expect(allows(templateRefused, CONTROL_PLANE_TEMPLATE, PAUSED)).toBe(true);
    // Case 43: the definition of the KamajiControlPlanes, in a frame that may not list the definitions, and no other
    // that a view of that frame reads by its name; then every one of them given.
    expect(refusedBy(definitionRefused)).toEqual([]);
    expect(refusedDefinitions(definitionRefused)).toEqual([
      DEFINITIONS_PATH,
      `${DEFINITIONS_PATH}/${KAMAJI_CONTROL_PLANE_DEFINITION}`,
    ]);
    expect(refusedDefinitions(definitionGiven)).toEqual([DEFINITIONS_PATH]);
    for (const [name, access] of Object.entries(CONTROL_PLANES_ACCESSES)) {
      const rules = objectsOfKind(accessObjects(access), "ClusterRole").flatMap(
        (role) => (role.rules ?? []) as { resources?: string[]; verbs?: string[] }[],
      );

      expect(
        rules.flatMap((rule) => rule.resources ?? []).filter((each) => each === "secrets" || each === "*"),
        name,
      ).toEqual([]);
      for (const rule of rules)
        expect(["get", "list", "watch"], name).toEqual(expect.arrayContaining(rule.verbs ?? []));
      expect(allowsDefinitions(access), name).toBe(access !== definitionRefused && access !== definitionGiven);
    }
  });

  it("grants under the planted run each access with nothing refused, a frame that may not list the definitions kept so, and the read of the providers in the namespaces of the control planes", () => {
    for (const [name, access] of Object.entries(CONTROL_PLANES_ACCESSES)) {
      const whole = grantedWhole(access, CONTROL_PLANE_NAMESPACES);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS), name).toEqual([]);
      expect(refusedDefinitions(whole), name).toEqual(allowsDefinitions(access) ? [] : [DEFINITIONS_PATH]);
      for (const namespace of CONTROL_PLANE_NAMESPACES) {
        expect(allowsProviders(whole, DEPLOYMENTS, namespace), name).toBe(true);
      }
      expect(allowsProviders(whole, DEPLOYMENTS, undefined), name).toBe(false);
    }
  });
});

describe("the page of the providers for the restricted identity (SPEC-0016, P13)", () => {
  const refusedIn = (plural: string): Access => ({
    scope: "namespaces",
    refused: [HEALTHY, PAUSED].map((namespace) => ({ plural, namespace })),
    definitions: "list",
  });

  it("reads the Clusters and the Machines beside the read of the providers, each a kind that an access decides, and nothing that the read of the providers holds", () => {
    expect(PROVIDERS_PAGE_KINDS.map((each) => `${each.group}/${each.version}/${each.plural}`)).toEqual([
      "cluster.x-k8s.io/v1beta2/clusters",
      "cluster.x-k8s.io/v1beta2/machines",
    ]);
    for (const each of PROVIDERS_PAGE_KINDS) {
      expect(PAGE_KINDS).toContainEqual(each);
      expect(PROVIDERS_READ_KINDS).not.toContainEqual(each);
    }
  });

  it("leaves out, in cases 44 and 45, the refusals of the one kind that each refuses, in both namespaces", () => {
    for (const plural of ["clusters", "machines"]) {
      expect(refusedLists(refusedIn(plural), NAMESPACES, PROVIDERS_PAGE_KINDS).sort(), plural).toEqual(
        [HEALTHY, PAUSED].map((namespace) => listPath(kind(plural), namespace)).sort(),
      );
    }
  });

  it("grants under the planted run nothing refused and the read of the providers over the whole cluster, the inventory among them, so that no provider is left Not known for a refusal", () => {
    for (const access of [refusedIn("clusters"), refusedIn("machines"), refusedIn("none")]) {
      const whole = grantedToProviders(access);

      expect(refusedLists(whole, NAMESPACES, READ_KINDS)).toEqual([]);
      expect(refusedDefinitions(whole)).toEqual([]);
      for (const each of PROVIDERS_READ_KINDS) expect(allowsProviders(whole, each, undefined), each.plural).toBe(true);
      expect(refusedProviderReads(whole, NAMESPACES)).toEqual([]);
    }
  });
});
