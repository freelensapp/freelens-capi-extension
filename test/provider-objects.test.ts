// The objects of the session of the providers (SPEC-0016, "The objects of the session"), with no cluster: one object for
// each state of the table, that the definitions of the operator accept as far as the rules that a session could break
// by a change go, that the scripts can apply, and that hold a sentinel in each member that no view may show (P9).

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import { applyPlan, fixtureResourcesOn, MARK } from "../e2e/scripts/fixtures.mts";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import { neverShownProblems } from "../integration/__tests__/cluster-resource-sets-checks";
import {
  PROVIDERS_NAMESPACE,
  providerObjects,
  providerSentinels,
  providerVersions,
  RUNTIME_DEPLOYMENT,
  SESSION_PROVIDERS,
} from "../integration/__tests__/provider-objects";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

const OBJECTS = providerObjects();
const OPERATOR = OBJECTS.filter(({ apiVersion }) => apiVersion === "operator.cluster.x-k8s.io/v1alpha2");

// The label of an object of the operator, by the prefix that its kind gives a name.
const PREFIXES: Readonly<Record<string, string>> = {
  AddonProvider: "addon",
  BootstrapProvider: "bootstrap",
  ControlPlaneProvider: "control-plane",
  InfrastructureProvider: "infrastructure",
  IPAMProvider: "ipam",
};
const labelOf = ({ kind, metadata }: KubeObject) => `${PREFIXES[kind]}-${metadata.name}`;

function operatorOf(label: string): KubeObject {
  const found = OPERATOR.find((object) => labelOf(object) === label);

  if (found === undefined) throw new Error(`The session makes no object of the operator for ${label}`);
  return found;
}

// The value at a path of members, `undefined` where one is not there.
const at = (object: unknown, path: string): unknown =>
  path.split(".").reduce<unknown>((value, key) => (value as Record<string, unknown> | undefined)?.[key], object);

interface Status {
  readonly contract?: string;
  readonly installedVersion?: string;
  readonly observedGeneration?: number;
  readonly conditions?: readonly Record<string, string>[];
}

const statusOf = (object: KubeObject) => object.status as Status;

describe("the objects of the session of the providers (SPEC-0016)", () => {
  it("are one for each provider of the table, the entry alone and the Deployment alone among them, in a namespace of the scripts that no state holds", () => {
    const others = OBJECTS.filter((object) => !OPERATOR.includes(object));

    expect(others.map(({ kind, metadata }) => `${kind} ${metadata.name}`)).toEqual([
      "Provider odd",
      `Deployment ${RUNTIME_DEPLOYMENT}`,
    ]);
    expect([...OPERATOR.map(labelOf), "odd", "runtime-extension-alpha"].sort()).toEqual([...SESSION_PROVIDERS].sort());
    expect(new Set(OBJECTS.map(({ metadata }) => metadata.namespace))).toEqual(new Set([PROVIDERS_NAMESPACE]));
    expect(ownNamespaceProblem(PROVIDERS_NAMESPACE)).toBeUndefined();
    expect(SET_STATES.map(({ namespace }) => namespace)).not.toContain(PROVIDERS_NAMESPACE);
  });

  it("hold no Secret and no ConfigMap, whose names alone they give", () => {
    expect(OBJECTS.map(({ kind }) => kind).filter((kind) => ["Secret", "ConfigMap"].includes(kind))).toEqual([]);
    expect(at(operatorOf("control-plane-beta"), "spec.configSecret")).toEqual({
      name: "provider-variables",
      namespace: "provider-secrets",
    });
  });

  it("are of kinds that the scripts read and remove, but for the Deployment, which goes with its namespace, and are applied with the generation that each has", () => {
    const groups = fixtureResourcesOn("definitions");

    for (const object of OPERATOR) {
      const plan = applyPlan(object, 60);

      expect(groups, object.kind).toContain(`${object.kind.toLowerCase()}s.v1alpha2.operator.cluster.x-k8s.io`);
      // The generation comes from a change of the spec, or from the deletion.
      expect(plan.changes, labelOf(object)).toHaveLength(plan.deleting ? 0 : (object.metadata.generation ?? 1) - 1);
      expect(plan.status, labelOf(object)).toBeDefined();
    }
  });

  it("take one way of fetching the components at most, and never both kinds of patches, as the definitions refuse", () => {
    const ways = OPERATOR.map(
      (object) => [labelOf(object), Object.keys(at(object, "spec.fetchConfig") ?? {})] as const,
    );

    expect(ways.filter(([, keys]) => keys.length > 0)).toEqual([
      ["bootstrap-beta", ["oci"]],
      ["control-plane-beta", ["url"]],
      ["infrastructure-beta", ["url"]],
      ["addon-alpha", ["selector"]],
    ]);
    expect(
      OPERATOR.filter(
        (object) => at(object, "spec.patches") !== undefined && at(object, "spec.manifestPatches") !== undefined,
      ),
    ).toEqual([]);
  });

  it("have whole conditions, each type once, and a contract with an installed version alone (fact 4)", () => {
    for (const object of OPERATOR) {
      const { conditions = [], contract, installedVersion } = statusOf(object);

      for (const condition of conditions) {
        expect(Object.keys(condition).sort(), labelOf(object)).toEqual([
          "lastTransitionTime",
          "message",
          "reason",
          "status",
          "type",
        ]);
        expect(condition.reason, labelOf(object)).toMatch(/^[A-Za-z]([A-Za-z0-9_,:]*[A-Za-z0-9_])?$/);
      }
      expect(new Set(conditions.map(({ type }) => type)).size, labelOf(object)).toBe(conditions.length);
      expect(contract === undefined, labelOf(object)).toBe(installedVersion === undefined);
    }
  });

  it("are one generation ahead of their status where the operator failed on a change of the spec or on the deletion alone (fact 5)", () => {
    expect(
      OPERATOR.filter(({ metadata, status }) => (metadata.generation ?? 1) !== (status as Status).observedGeneration)
        .map(labelOf)
        .sort(),
    ).toEqual(["addon-alpha", "infrastructure-epsilon", "infrastructure-gamma", "ipam-alpha"]);
    expect(OPERATOR.filter(({ metadata }) => metadata.deletionTimestamp !== undefined).map(labelOf)).toEqual([
      "infrastructure-epsilon",
    ]);
  });

  it("have the versions of the table, each from that of the entry of the fixtures", () => {
    const { entry, next, previous, older } = providerVersions();
    const numbers = (version: string) => version.slice(1).split(".").map(Number);
    const [major = 0, minor = 0, patch = 0] = numbers(entry);

    expect([next, previous, older].map(numbers)).toEqual([
      [major, minor, patch + 1],
      [major, minor, patch - 1],
      [major, minor - 1, 0],
    ]);
    expect(
      OPERATOR.map((object) => [
        labelOf(object),
        statusOf(object).installedVersion ?? "none",
        at(object, "spec.version") ?? "not set",
      ]),
    ).toEqual([
      ["infrastructure-docker", next, next],
      ["bootstrap-alpha", entry, entry],
      ["bootstrap-beta", entry, entry],
      ["control-plane-alpha", "none", entry],
      ["control-plane-beta", entry, entry],
      ["infrastructure-alpha", "none", entry],
      ["infrastructure-beta", "none", entry],
      ["infrastructure-epsilon", entry, entry],
      ["infrastructure-gamma", previous, entry],
      ["infrastructure-zeta", "none", "not set"],
      ["ipam-alpha", entry, older],
      ["addon-alpha", previous, entry],
    ]);
  });

  it("scale the one Deployment to none, so that it pulls no image, with the label of its provider", () => {
    const deployment = OBJECTS.find(({ kind }) => kind === "Deployment");

    expect(deployment?.spec?.replicas).toBe(0);
    expect(at(deployment, "metadata.labels")).toMatchObject({
      "cluster.x-k8s.io/provider": "runtime-extension-alpha",
      "test-environment.freelens.app/session": "providers",
    });
  });
});

describe("the sentinels of the objects of the session of the providers (SPEC-0016, P9)", () => {
  // The members that no view shows, or whose names alone it shows, by the provider whose object has them.
  it.each([
    ["bootstrap-beta", ["spec.fetchConfig.oci", "spec.manifestPatches"]],
    ["addon-alpha", ["spec.fetchConfig.selector"]],
    ["infrastructure-beta", ["spec.fetchConfig.url", "status.conditions"]],
    [
      "control-plane-beta",
      [
        "spec.fetchConfig.url",
        "spec.patches",
        "spec.manager.profilerAddress",
        "spec.manager.additionalArgs",
        "spec.manager.controller",
        "spec.manager.leaderElection",
        "spec.manager.metrics",
        "spec.manager.health",
        "spec.manager.webhook",
        "spec.deployment.nodeSelector",
        "spec.deployment.tolerations",
        "spec.deployment.affinity",
        "spec.deployment.serviceAccountName",
        "spec.deployment.containers",
        "spec.additionalDeployments.second-manager",
      ],
    ],
  ])("stand in each member of %s that no view shows", (label, paths) => {
    const object = operatorOf(label);

    expect(paths.filter((path) => !JSON.stringify(at(object, path) ?? null).includes(MARK))).toEqual([]);
  });

  it("stand in every value of the manager and of the Deployment of control-plane-beta but those that P9 shows and those that are no free text", () => {
    const plain = (value: unknown, path: string): string[] =>
      typeof value === "object" && value !== null
        ? Object.entries(value).flatMap(([key, each]) =>
            plain(each, key.includes(MARK) || /^\d+$/.test(key) ? path : `${path}.${key}`),
          )
        : String(value).includes(MARK)
          ? []
          : [path];
    const { manager, deployment } = operatorOf("control-plane-beta").spec as Record<string, unknown>;

    expect([...plain(manager, "manager"), ...plain(deployment, "deployment")].sort()).toEqual(
      [
        // What P9 shows.
        "manager.cacheNamespace",
        "manager.featureGates.ClusterTopology",
        "manager.featureGates.MachinePool",
        "manager.maxConcurrentReconciles",
        "manager.verbosity",
        "deployment.replicas",
        "deployment.imagePullSecrets.name",
        "deployment.imagePullSecrets.name",
        "deployment.containers.name",
        "deployment.containers.env.name",
        "deployment.containers.env.name",
        // The durations, the numbers, the booleans, the quantities and the words of a closed set, which no view shows either.
        "manager.controller.groupKindConcurrency",
        "manager.syncPeriod",
        "manager.gracefulShutDown",
        "manager.leaderElection.leaderElect",
        "manager.leaderElection.leaseDuration",
        "manager.leaderElection.renewDeadline",
        "manager.leaderElection.retryPeriod",
        "manager.webhook.port",
        "deployment.tolerations.effect",
        "deployment.tolerations.operator",
        "deployment.containers.resources.limits.cpu",
        "deployment.containers.resources.limits.memory",
      ].sort(),
    );
  });

  it("stand in every value of a container and of a patch that is left out", () => {
    const [container] = at(operatorOf("control-plane-beta"), "spec.deployment.containers") as Record<string, unknown>[];
    const [patch] = at(operatorOf("control-plane-beta"), "spec.patches") as Record<string, unknown>[];

    for (const member of ["imageUrl", "args", "command", "env"]) {
      expect(JSON.stringify(container?.[member]), member).toContain(MARK);
    }
    for (const value of [patch?.patch, ...Object.values(patch?.target ?? {})]) expect(value).toContain(MARK);
  });

  it("are each found whole by the check of Safety, and are no part of the name of an object", () => {
    const sentinels = providerSentinels();

    expect(sentinels.length).toBeGreaterThan(0);
    for (const sentinel of sentinels) {
      expect(neverShownProblems("a text", `(${sentinel}).`)).toEqual([`a text shows ${sentinel}`]);
    }
    expect(OBJECTS.flatMap(({ metadata }) => neverShownProblems("a name", JSON.stringify(metadata)))).toEqual([]);
  });
});
