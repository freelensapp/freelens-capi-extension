import { describe, expect, it } from "vitest";
import { operatorWithSettings, SENTINEL } from "../../../test/provider-sources";
import { operatorSettingsOf } from "./operator-settings";

import type { OperatorSetting } from "./operator-settings";

// The cases of SPEC-0016, "Tests", "Unit", for P9: each row of its table with its member there, absent and of another
// form; and, of an object with a sentinel in every member that the table does not show, no text that holds it.

const NAMESPACE = "capd-system";
const linesOf = (spec: unknown) =>
  operatorSettingsOf(spec, NAMESPACE).map(({ id, name, lines }) => [id, name, ...lines]);
const settingOf = (settings: readonly OperatorSetting[], id: string) => settings.find((each) => each.id === id);

describe("the settings of an object of the operator (SPEC-0016, P9)", () => {
  it.each([
    ["no spec", undefined],
    ["a spec that is a text", "spec"],
    ["a spec with no member but its version", { version: "v1.15.1" }],
    ["members with nothing in them", { manager: {}, deployment: {}, fetchConfig: {}, patches: [], configSecret: {} }],
  ])("are none for %s", (_what, spec) => {
    expect(operatorSettingsOf(spec, NAMESPACE)).toEqual([]);
  });

  it.each([
    [
      "the Secret of the variables in the namespace that it names",
      { configSecret: { name: "variables", namespace: "elsewhere" } },
      ["configSecret", "Variables and credentials", "Secret elsewhere/variables"],
    ],
    [
      "the Secret of the variables in the namespace of the object where it names none",
      { configSecret: { name: "variables" } },
      ["configSecret", "Variables and credentials", `Secret ${NAMESPACE}/variables`],
    ],
    [
      "the ConfigMap of the manifests",
      { additionalManifests: { name: "manifests", namespace: "elsewhere" } },
      ["additionalManifests", "Additional manifests", "ConfigMap elsewhere/manifests"],
    ],
    [
      "the ConfigMap of the manifests in the namespace of the object",
      { additionalManifests: { name: "manifests" } },
      ["additionalManifests", "Additional manifests", `ConfigMap ${NAMESPACE}/manifests`],
    ],
    [
      "that a URL gives the components",
      { fetchConfig: { url: "https://components.example" } },
      ["fetchConfig", "Components fetched by", "URL"],
    ],
    [
      "that an OCI address gives them",
      { fetchConfig: { oci: "oci://components.example" } },
      ["fetchConfig", "Components fetched by", "OCI"],
    ],
    [
      "that a selector gives them",
      { fetchConfig: { selector: { matchLabels: {} } } },
      ["fetchConfig", "Components fetched by", "ConfigMaps by selector"],
    ],
    ["the number of the patches of one list", { patches: [{}, {}] }, ["patchCount", "Patches", "2"]],
    ["the number of the patches of the other list", { manifestPatches: ["a"] }, ["patchCount", "Patches", "1"]],
    [
      "each feature gate by its name, on or off",
      { manager: { featureGates: { Second: false, First: true } } },
      ["featureGates", "Feature gates", "First Enabled", "Second Disabled"],
    ],
    [
      "the namespace watched",
      { manager: { cacheNamespace: "team-a" } },
      ["cacheNamespace", "Namespace watched", "team-a"],
    ],
    [
      "the concurrent reconciles",
      { manager: { maxConcurrentReconciles: 10 } },
      ["maxConcurrentReconciles", "Concurrent reconciles", "10"],
    ],
    ["the verbosity, 0 among its values", { manager: { verbosity: 0 } }, ["verbosity", "Log verbosity", "0"]],
    ["the replicas, 0 among them", { deployment: { replicas: 0 } }, ["replicas", "Replicas set", "0"]],
    [
      "the names of the arguments of the manager",
      { manager: { additionalArgs: { "--one": "1", "--two": "2" } } },
      ["additionalArgs", "Arguments of the manager", "--one", "--two"],
    ],
    [
      "a container with the names of its arguments and of its environment variables",
      { deployment: { containers: [{ name: "manager", args: { "--one": "1", "--two": "2" }, env: [{ name: "A" }] }] } },
      ["container:manager", "Container manager", "Arguments: --one, --two", "Environment variables: A"],
    ],
    [
      "a container with neither by its name alone",
      { deployment: { containers: [{ name: "manager", args: {}, env: [] }] } },
      ["container:manager", "Container manager", "manager"],
    ],
    [
      "the pull Secrets",
      { deployment: { imagePullSecrets: [{ name: "one" }, { name: "two" }] } },
      ["imagePullSecrets", "Image pull Secrets", "one", "two"],
    ],
    [
      "the additional Deployments",
      { additionalDeployments: { second: {}, third: {} } },
      ["additionalDeployments", "Additional Deployments", "second", "third"],
    ],
  ])("show %s", (_what, spec, row) => {
    expect(linesOf(spec)).toEqual([row]);
  });

  it.each([
    ["a Secret that is a text", { configSecret: "variables" }],
    ["a Secret whose name is no text", { configSecret: { name: 1, namespace: "a" } }],
    ["a ConfigMap with an empty name", { additionalManifests: { name: "" } }],
    ["a way to fetch that is a list", { fetchConfig: ["url"] }],
    ["patches that are no list", { patches: { length: 3 }, manifestPatches: "ab" }],
    ["gates that are a list", { manager: { featureGates: [true] } }],
    ["a gate whose value is no switch", { manager: { featureGates: { One: "true" } } }],
    ["a namespace that is no text", { manager: { cacheNamespace: 1 } }],
    ["an empty namespace", { manager: { cacheNamespace: "" } }],
    ["reconciles that are a text", { manager: { maxConcurrentReconciles: "10" } }],
    ["a verbosity below 0", { manager: { verbosity: -1 } }],
    ["replicas that are no integer", { deployment: { replicas: 1.5 } }],
    ["arguments that are a list", { manager: { additionalArgs: ["--one=1"] } }],
    ["containers that are no list", { deployment: { containers: { name: "manager" } } }],
    ["a container with no name", { deployment: { containers: [{ args: { "--one": "1" } }, null] } }],
    ["pull Secrets that are texts", { deployment: { imagePullSecrets: ["one", { name: "" }] } }],
    ["additional Deployments that are a list", { additionalDeployments: [{}] }],
    ["a manager and a Deployment that are texts", { manager: "m", deployment: "d" }],
  ])("give no row to %s", (_what, spec) => {
    expect(operatorSettingsOf(spec, NAMESPACE)).toEqual([]);
  });

  it("count the patches of the two lists as one number", () => {
    expect(linesOf({ manifestPatches: ["a"], patches: [{}, {}] })).toEqual([["patchCount", "Patches", "3"]]);
  });

  it("keep of a container the entries that have a name, each once", () => {
    const env = [{ name: "A" }, { value: "x" }, "B", { name: "A" }];

    expect(linesOf({ deployment: { containers: [{ name: "manager", args: ["--one"], env }] } })).toEqual([
      ["container:manager", "Container manager", "Environment variables: A"],
    ]);
  });

  it("show two entries of one container once, with the names of both", () => {
    const containers = [
      { name: "manager", args: { "--one": "1" } },
      { name: "sidecar" },
      { name: "manager", args: { "--two": "2" }, env: [{ name: "A" }] },
    ];

    expect(linesOf({ deployment: { containers } })).toEqual([
      ["container:manager", "Container manager", "Arguments: --one, --two", "Environment variables: A"],
      ["container:sidecar", "Container sidecar", "sidecar"],
    ]);
  });

  it("cut a value that stands after an = in the name of an argument", () => {
    expect(linesOf({ manager: { additionalArgs: { "--one=a\nb=c": "", "--one": "1" } } })).toEqual([
      ["additionalArgs", "Arguments of the manager", "--one"],
    ]);
  });

  it("leave out an argument that starts with an =, which names nothing", () => {
    const args = { "=secret": "1" };

    expect(linesOf({ manager: { additionalArgs: args } })).toEqual([]);
    expect(linesOf({ manager: { additionalArgs: { ...args, "--one": "1" } } })).toEqual([
      ["additionalArgs", "Arguments of the manager", "--one"],
    ]);
    expect(linesOf({ deployment: { containers: [{ name: "manager", args }] } })).toEqual([
      ["container:manager", "Container manager", "manager"],
    ]);
  });

  describe("of an object with every member", () => {
    const object = operatorWithSettings("InfrastructureProvider", "docker", NAMESPACE);
    const settings = operatorSettingsOf(object.spec, NAMESPACE);

    it("are in the order of the table of P9", () => {
      expect(settings.map(({ id }) => id)).toEqual([
        "configSecret",
        "additionalManifests",
        "fetchConfig",
        "patchCount",
        "featureGates",
        "cacheNamespace",
        "maxConcurrentReconciles",
        "verbosity",
        "replicas",
        "additionalArgs",
        "container:manager",
        "container:sidecar",
        "imagePullSecrets",
        "additionalDeployments",
      ]);
    });

    it("take a copy control for the Secrets and the ConfigMap alone (P10)", () => {
      expect(settings.filter(({ copy }) => copy).map(({ id }) => id)).toEqual([
        "configSecret",
        "additionalManifests",
        "imagePullSecrets",
      ]);
    });

    it("hold no text of a member that P9 does not show", () => {
      // The object holds it, or the line under this one proves nothing.
      expect(JSON.stringify(object.spec)).toContain(SENTINEL);
      expect(JSON.stringify(settings)).not.toContain(SENTINEL);
    });

    it("hold the names of the arguments, of the environment variables and of the gates", () => {
      expect(settingOf(settings, "additionalArgs")?.lines).toEqual(["--manager-argument", "--joined"]);
      expect(settingOf(settings, "container:manager")?.lines).toEqual([
        "Arguments: --container-argument",
        "Environment variables: PLAIN_VARIABLE, REFERRED_VARIABLE",
      ]);
      expect(settingOf(settings, "featureGates")?.lines).toEqual(["ClusterTopology Disabled", "MachinePool Enabled"]);
      expect(settingOf(settings, "fetchConfig")?.lines).toEqual(["URL", "OCI", "ConfigMaps by selector"]);
      expect(settingOf(settings, "patchCount")?.lines).toEqual(["3"]);
    });
  });
});
