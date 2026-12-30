import { describe, expect, it } from "vitest";
import { ipamPoolDefinitions } from "../../../e2e/scripts/manifests.mts";
import { parseDocuments } from "../../../e2e/scripts/yaml.mts";
import { fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { POOL_DEFINITIONS } from "../../../test/view-sources";
import {
  CONTROL_PLANE_TEMPLATE,
  classReferenceOf,
  classTemplateRuleOf,
  clusterNamesOf,
  clusterReferencesOf,
  contractReferenceOf,
  controlPlaneTemplateOf,
  definitionOf,
  findDefinition,
  followedObjectsOf,
  followedReferencesOf,
  isClusterApiKind,
  isKubeadmControlPlane,
  isKubeadmControlPlaneTemplate,
  isTemplateKind,
  kubeadmTemplateReferencesOf,
  machinePoolObjectReferencesOf,
  machineReferencesOf,
  objectReferenceOf,
  opensInTree,
  poolReferenceOf,
  providerTemplateOfControlPlane,
  providerTemplateReferencesOf,
  resolvePool,
  resolveReference,
  targetReadOf,
  templateReferencesOf,
} from "./references";

import type { ClusterObject, KubeObjectData } from "../status/index";
import type { DefinitionData, DefinitionVersion } from "./references";

// The cases of SPEC-0004, "Tests", "Unit", `references.test.ts` (P3): the version of a reference of the contract, from
// the labels of the definition of its kind, which the release of Cluster API v1.14.4 gives its kubeadm and
// development providers (SPEC-0001, R1.17, R1.19;
// controlplane/kubeadm/config/crd/kustomization.yaml:1-6; controlplane/kubeadm/config/default/kustomization.yaml:8;
// test/infrastructure/docker/config/crd/kustomization.yaml:1-6; test/infrastructure/docker/config/default/kustomization.yaml:8).

function definition(name: string, group: string, kind: string, labels?: Record<string, string>): KubeObjectData {
  const plural = name.slice(0, name.indexOf("."));

  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: { name, ...(labels === undefined ? {} : { labels }) },
    spec: {
      group,
      names: { kind, plural, singular: kind.toLowerCase(), listKind: `${kind}List` },
      scope: "Namespaced",
    },
  };
}

const CONTRACTS = { "cluster.x-k8s.io/v1beta1": "v1beta1", "cluster.x-k8s.io/v1beta2": "v1beta2" };

const KUBEADM_CONTROL_PLANES = definitionOf(
  definition(
    "kubeadmcontrolplanes.controlplane.cluster.x-k8s.io",
    "controlplane.cluster.x-k8s.io",
    "KubeadmControlPlane",
    {
      ...CONTRACTS,
      "cluster.x-k8s.io/provider": "control-plane-kubeadm",
    },
  ),
) as DefinitionData;

const DEV_CLUSTERS = definitionOf(
  definition("devclusters.infrastructure.cluster.x-k8s.io", "infrastructure.cluster.x-k8s.io", "DevCluster", {
    ...CONTRACTS,
    "cluster.x-k8s.io/provider": "infrastructure-docker",
  }),
) as DefinitionData;

// The definition of the KamajiControlPlane on the first tier: the contract label of the release, and the label of the
// provider that clusterctl gives its components (SPEC-0028, K2, P8).
const KAMAJI_CONTROL_PLANES = definitionOf(
  definition(
    "kamajicontrolplanes.controlplane.cluster.x-k8s.io",
    "controlplane.cluster.x-k8s.io",
    "KamajiControlPlane",
    { "cluster.x-k8s.io/v1beta2": "v1alpha2", "cluster.x-k8s.io/provider": "control-plane-kamaji" },
  ),
) as DefinitionData;

const controlPlaneRef = { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlane", name: "md-abcde" };
const infrastructureRef = { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevCluster", name: "md-fghij" };

describe("a reference of the contract (P3)", () => {
  it("resolves a KubeadmControlPlane to v1beta2 from the labels of its definition, with its plural and provider", () => {
    expect(resolveReference(controlPlaneRef, { state: "read", definition: KUBEADM_CONTROL_PLANES })).toEqual({
      state: "resolved",
      reference: controlPlaneRef,
      apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
      plural: "kubeadmcontrolplanes",
      contract: "v1beta2",
      provider: "control-plane-kubeadm",
    });
  });

  it.each(STATES.filter((state) => state.startsWith("kamaji-")))(
    "resolves the KamajiControlPlane of %s to v1alpha2, the version that the contract label of its definition gives (SPEC-0028, K2)",
    (state) => {
      const cluster = fixtureSet(state).find((object) => object.kind === "Cluster") as unknown as ClusterObject;
      const reference = (cluster.spec as { controlPlaneRef: { apiGroup: string; kind: string; name: string } })
        .controlPlaneRef;

      expect(reference).toEqual({
        apiGroup: "controlplane.cluster.x-k8s.io",
        kind: "KamajiControlPlane",
        name: state.replace("kamaji-", "freelens-capi-kamaji-"),
      });
      expect(resolveReference(reference, { state: "read", definition: KAMAJI_CONTROL_PLANES })).toEqual({
        state: "resolved",
        reference,
        apiVersion: "controlplane.cluster.x-k8s.io/v1alpha2",
        plural: "kamajicontrolplanes",
        contract: "v1beta2",
        provider: "control-plane-kamaji",
      });
    },
  );

  it("resolves the infrastructure cluster of the development provider to the version its labels give", () => {
    expect(resolveReference(infrastructureRef, { state: "read", definition: DEV_CLUSTERS })).toMatchObject({
      state: "resolved",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      provider: "infrastructure-docker",
    });
  });

  it("takes v1beta2 when the label lists v1beta1 too, and the plural of the definition, never a guessed one", () => {
    const geese = definitionOf(
      definition("geese.infrastructure.example.com", "infrastructure.example.com", "Goose", {
        "cluster.x-k8s.io/v1beta2": "v1beta1_v1beta2",
      }),
    ) as DefinitionData;

    expect(
      resolveReference(
        { apiGroup: "infrastructure.example.com", kind: "Goose", name: "one" },
        {
          state: "read",
          definition: geese,
        },
      ),
    ).toMatchObject({ apiVersion: "infrastructure.example.com/v1beta2", plural: "geese", provider: undefined });
  });

  it("is text with its reason: refused, failed, no contract label that the parser knows, a kind not served", () => {
    const refused = { refused: true, message: "customresourcedefinitions.apiextensions.k8s.io is forbidden" };
    const failed = { refused: false, message: "Failed to load: timeout" };
    const core = definitionOf(definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster")) as DefinitionData;

    expect(resolveReference(infrastructureRef, { state: "refused", failure: refused })).toEqual({
      state: "unresolved",
      reference: infrastructureRef,
      reason: "definition-refused",
      failure: refused,
    });
    expect(resolveReference(infrastructureRef, { state: "failed", failure: failed })).toMatchObject({
      reason: "definition-failed",
      failure: failed,
    });
    expect(resolveReference(infrastructureRef, { state: "read", definition: core })).toMatchObject({
      state: "unresolved",
      reason: "no-known-version",
    });
    expect(resolveReference(infrastructureRef, { state: "not-served" })).toMatchObject({
      state: "unresolved",
      reason: "not-served",
    });
    expect(resolveReference(infrastructureRef, { state: "pending" })).toEqual({
      state: "pending",
      reference: infrastructureRef,
    });
  });

  it.each([
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfig"],
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"],
  ])(
    "never resolves %s %s, which holds the configuration of kubeadm, whatever its definition says",
    (apiGroup, kind) => {
      const reference = { apiGroup, kind, name: "one" };
      const served = definitionOf(
        definition(`${kind.toLowerCase()}s.${apiGroup}`, apiGroup, kind, CONTRACTS),
      ) as DefinitionData;
      const reads = [
        { state: "read", definition: served },
        { state: "pending" },
        { state: "not-served" },
        { state: "refused", failure: { refused: true, message: "forbidden" } },
      ] as const;

      for (const read of reads) {
        expect(resolveReference(reference, read), read.state).toEqual({
          state: "unresolved",
          reference,
          reason: "kubeadm-configuration",
          failure: undefined,
        });
      }
      // The same name in the group of a provider is a kind of that provider, resolved as any other.
      const another = { ...reference, apiGroup: "controlplane.dev.example" };

      expect(
        resolveReference(another, { state: "read", definition: { ...served, group: another.apiGroup } }).state,
      ).toBe("resolved");
    },
  );

  it("finds the definition of a group and a kind, and reads a reference only when it names all three", () => {
    expect(
      findDefinition([KUBEADM_CONTROL_PLANES, DEV_CLUSTERS], "infrastructure.cluster.x-k8s.io", "DevCluster"),
    ).toBe(DEV_CLUSTERS);
    expect(findDefinition([KUBEADM_CONTROL_PLANES], "infrastructure.cluster.x-k8s.io", "DevCluster")).toBeUndefined();
    expect(contractReferenceOf(controlPlaneRef)).toEqual(controlPlaneRef);
    expect(contractReferenceOf({ kind: "KubeadmControlPlane", name: "x" })).toBeUndefined();
    expect(contractReferenceOf({ apiGroup: "", kind: "KubeadmControlPlane", name: "x" })).toBeUndefined();
    expect(contractReferenceOf(undefined)).toBeUndefined();
  });
});

// The number of a control plane that another provider serves (SPEC-0018, F16, P1).
describe("the scale of the version that a reference resolves to", () => {
  const GROUP = "controlplane.example.com";
  const reference = { apiGroup: GROUP, kind: "Goose", name: "one" };
  const replicas = { scale: { specReplicasPath: ".spec.replicas", statusReplicasPath: ".status.replicas" } };
  const served = (versions: readonly object[], labels: object = { "cluster.x-k8s.io/v1beta2": "v1" }) =>
    definitionOf({
      metadata: { name: `geese.${GROUP}`, labels },
      spec: { group: GROUP, names: { kind: "Goose", plural: "geese" }, scope: "Namespaced", versions },
    } as never) as DefinitionData;

  it("is on spec.replicas, or is not said at all", () => {
    const version = { name: "v1", served: true, storage: true };

    expect(served([{ ...version, subresources: replicas }]).versions).toStrictEqual([
      { ...version, scalesReplicas: true },
    ]);
    for (const subresources of [
      undefined,
      {},
      { status: {} },
      { scale: {} },
      { scale: { specReplicasPath: ".spec.size", statusReplicasPath: ".spec.replicas" } },
    ]) {
      expect(served([{ ...version, subresources }]).versions).toStrictEqual([version]);
    }
  });

  it("is that of the version of the contract, and of no other", () => {
    const of = (...versions: object[]) => resolveReference(reference, { state: "read", definition: served(versions) });
    const scaled = { name: "v1", served: true, storage: true, subresources: replicas };
    const bare = { name: "v1", served: true, storage: true };

    expect(of({ ...bare, name: "v2" }, scaled)).toMatchObject({ apiVersion: `${GROUP}/v1`, scalesReplicas: true });
    expect(of({ ...scaled, name: "v2" }, bare)).not.toHaveProperty("scalesReplicas");
    // The label names a version that the definition has not.
    expect(of({ ...scaled, name: "v2" })).not.toHaveProperty("scalesReplicas");
  });

  it("is that of the version of a pool with no contract too", () => {
    const of = (subresources: object) =>
      resolvePool(reference, {
        state: "read",
        definition: served([{ name: "v1", served: true, storage: true, subresources }], {}),
      });

    expect(of(replicas)).toMatchObject({ contract: undefined, scalesReplicas: true });
    expect(of({})).not.toHaveProperty("scalesReplicas");
  });
});

describe("the ClusterClass of a Cluster (SPEC-0001, R3.12)", () => {
  function clusterWith(classRef: unknown): ClusterObject {
    return {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name: "one", namespace: "team" },
      spec: classRef === undefined ? {} : { topology: { classRef, version: "v1.37.0" } as never },
    };
  }

  it("is in the namespace of the Cluster when the reference names none, and in the one it names otherwise", () => {
    expect(classReferenceOf(clusterWith({ name: "quick-start" }))).toEqual({
      name: "quick-start",
      namespace: "team",
      elsewhere: false,
    });
    expect(classReferenceOf(clusterWith({ name: "quick-start", namespace: "classes" }))).toEqual({
      name: "quick-start",
      namespace: "classes",
      elsewhere: true,
    });
    expect(classReferenceOf(clusterWith(undefined))).toBeUndefined();
  });
});

describe("the target of a reference (P18)", () => {
  const resolved = resolveReference(infrastructureRef, { state: "read", definition: DEV_CLUSTERS });
  const read = { state: "read" } as const;

  it("is found when the object is in the store that the view read", () => {
    expect(targetReadOf(resolved, read, [], true)).toEqual({ state: "found" });
  });

  it("is text, with why, when its definition cannot be read, names no known version, or its kind is not served", () => {
    const refused = { refused: true, message: "forbidden" };

    expect(
      targetReadOf(resolveReference(infrastructureRef, { state: "refused", failure: refused }), read, [], false),
    ).toEqual({
      state: "unread",
      reason: "definition-refused",
      failures: [refused],
    });
    expect(
      targetReadOf(
        resolveReference(infrastructureRef, { state: "read", definition: { ...DEV_CLUSTERS, labels: {} } }),
        read,
        [],
        false,
      ),
    ).toEqual({ state: "unread", reason: "no-known-version", failures: [] });
    expect(targetReadOf(resolveReference(infrastructureRef, { state: "not-served" }), read, [], false)).toEqual({
      state: "unread",
      reason: "not-served",
      failures: [],
    });
    // The definition names a version that the cluster does not serve: the kind is there, not at that version.
    expect(targetReadOf(resolved, "not-served", [], false)).toEqual({
      state: "unread",
      reason: "version-not-served",
      failures: [],
    });
  });

  it("is text, with why, for an object that does not exist in the namespace, which was read", () => {
    expect(targetReadOf(resolved, read, [], false)).toEqual({ state: "unread", reason: "not-found", failures: [] });
  });

  it("is text, with the failures, when its kind could not be read in the namespace", () => {
    const failed = { refused: false, message: "the connection was reset" };

    expect(targetReadOf(resolved, { state: "held" }, [failed], false)).toEqual({
      state: "unread",
      reason: "kind-not-read",
      failures: [failed],
    });
  });

  it("is still being read while its definition or its namespace is", () => {
    expect(targetReadOf(resolveReference(infrastructureRef, { state: "pending" }), read, [], false)).toEqual({
      state: "pending",
    });
    expect(targetReadOf(undefined, read, [], false)).toEqual({ state: "pending" });
    expect(targetReadOf(resolved, { state: "pending" }, [], false)).toEqual({ state: "pending" });
  });
});

// The cases of SPEC-0005, "Tests", "Unit", `references.test.ts` (P5, P6): what is of Cluster API, the references that
// the tree follows, and a reference of the `v1beta1` contract of a control plane.

describe("the kinds of Cluster API (SPEC-0005, P5)", () => {
  it.each([
    ["cluster.x-k8s.io", "Cluster"],
    ["cluster.x-k8s.io", "ClusterClass"],
    ["cluster.x-k8s.io", "Machine"],
    ["cluster.x-k8s.io", "MachineSet"],
    ["cluster.x-k8s.io", "MachineDeployment"],
    ["cluster.x-k8s.io", "MachinePool"],
    ["cluster.x-k8s.io", "MachineHealthCheck"],
    ["cluster.x-k8s.io", "MachineDrainRule"],
    ["addons.cluster.x-k8s.io", "ClusterResourceSet"],
    ["addons.cluster.x-k8s.io", "ClusterResourceSetBinding"],
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfig"],
    ["bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate"],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlane"],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"],
    ["ipam.cluster.x-k8s.io", "IPAddress"],
    ["ipam.cluster.x-k8s.io", "IPAddressClaim"],
    ["runtime.cluster.x-k8s.io", "ExtensionConfig"],
    ["clusterctl.cluster.x-k8s.io", "Provider"],
    ["operator.cluster.x-k8s.io", "CoreProvider"],
    ["operator.cluster.x-k8s.io", "BootstrapProvider"],
    ["operator.cluster.x-k8s.io", "ControlPlaneProvider"],
    ["operator.cluster.x-k8s.io", "InfrastructureProvider"],
    ["operator.cluster.x-k8s.io", "AddonProvider"],
    ["operator.cluster.x-k8s.io", "IPAMProvider"],
    ["operator.cluster.x-k8s.io", "RuntimeExtensionProvider"],
  ])("%s %s is of Cluster API", (group, kind) => {
    expect(isClusterApiKind(group, kind)).toBe(true);
  });

  it.each([
    ["bootstrap.cluster.x-k8s.io", "ExampleConfig"],
    ["controlplane.cluster.x-k8s.io", "ExampleControlPlane"],
    // The kinds of the Kamaji sets of SPEC-0028: the control plane of a provider in the group of the control planes of
    // the project, and the tenant of another project.
    ["controlplane.cluster.x-k8s.io", "KamajiControlPlane"],
    ["kamaji.clastix.io", "TenantControlPlane"],
    ["ipam.cluster.x-k8s.io", "InClusterIPPool"],
    ["infrastructure.cluster.x-k8s.io", "DevCluster"],
    ["infrastructure.cluster.x-k8s.io", "DevMachineTemplate"],
    ["operator.cluster.x-k8s.io", "Machine"],
  ])("%s %s is of a provider, whatever its group", (group, kind) => {
    expect(isClusterApiKind(group, kind)).toBe(false);
  });
});

// The test on the kind of the control plane that the project writes itself, one for the counters of the Clusters and of
// the tree, the details of a node, the rows of the control planes and their cells (SPEC-0011, P1, P8).
describe("the KubeadmControlPlane (SPEC-0011, P1)", () => {
  it("is the kind of that name in its group", () => {
    expect(isKubeadmControlPlane("controlplane.cluster.x-k8s.io", "KubeadmControlPlane")).toBe(true);
  });

  it.each([
    // The same kind of another group, the template, and the control plane of another provider in the same group.
    ["controlplane.dev.example", "KubeadmControlPlane"],
    ["cluster.x-k8s.io", "KubeadmControlPlane"],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"],
    ["controlplane.cluster.x-k8s.io", "KamajiControlPlane"],
  ])("is not %s %s", (group, kind) => {
    expect(isKubeadmControlPlane(group, kind)).toBe(false);
  });
});

describe("the KubeadmControlPlaneTemplate (SPEC-0011, P7, P13)", () => {
  it("is the kind of that name in its group, the one that an address of its details names", () => {
    const { group, kind } = CONTROL_PLANE_TEMPLATE;

    expect([group, kind]).toEqual(["controlplane.cluster.x-k8s.io", "KubeadmControlPlaneTemplate"]);
    expect(isKubeadmControlPlaneTemplate(group, kind)).toBe(true);
  });

  it.each([
    ["controlplane.example.com", "KubeadmControlPlaneTemplate"],
    ["", "KubeadmControlPlaneTemplate"],
    ["controlplane.cluster.x-k8s.io", "KubeadmControlPlane"],
    ["controlplane.cluster.x-k8s.io", "KamajiControlPlaneTemplate"],
  ])("is not %s %s", (group, kind) => {
    expect(isKubeadmControlPlaneTemplate(group, kind)).toBe(false);
  });
});

describe("the template of a KubeadmControlPlane whose object its page and its details read (SPEC-0011, P13, P15)", () => {
  const [controlPlane] = (fixtureSet("healthy") as unknown as KubeObjectData[]).filter(
    (object) => object.kind === "KubeadmControlPlane",
  );
  const naming = (infrastructureRef: Record<string, string> | undefined): KubeObjectData => ({
    ...controlPlane,
    spec: { machineTemplate: { spec: infrastructureRef === undefined ? {} : { infrastructureRef } } },
  });

  it("is the template of its infrastructure machines", () => {
    expect(kubeadmTemplateReferencesOf(controlPlane).map(({ from: _from, ...entry }) => entry)).toEqual([
      {
        field: "spec.machineTemplate.spec.infrastructureRef",
        role: "template",
        reference: {
          apiGroup: "infrastructure.cluster.x-k8s.io",
          kind: "DevMachineTemplate",
          name: "freelens-capi-healthy-rclml",
        },
      },
    ]);
  });

  it.each([
    ["a template of Cluster API", { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfigTemplate", name: "a" }],
    [
      "a template of a control plane",
      { apiGroup: "controlplane.cluster.x-k8s.io", kind: "KubeadmControlPlaneTemplate", name: "a" },
    ],
    ["a MachineSet", { apiGroup: "cluster.x-k8s.io", kind: "MachineSet", name: "a" }],
    ["a kind that is no template", { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "a" }],
    ["nothing", undefined],
  ])("is none for a reference to %s", (_what, reference) => {
    expect(kubeadmTemplateReferencesOf(naming(reference))).toEqual([]);
    expect(providerTemplateOfControlPlane(naming(reference), "v1beta2")).toEqual([]);
  });

  it("is, for a control plane of any provider, that of the field of its contract, and none of Cluster API there either (P8, P14)", () => {
    const at = (kind: string, apiVersion = "infrastructure.cluster.x-k8s.io/v1beta1"): KubeObjectData => ({
      ...controlPlane,
      spec: { machineTemplate: { infrastructureRef: { apiVersion, kind, name: "a" } } },
    });
    const fieldsOf = (...given: Parameters<typeof providerTemplateOfControlPlane>) =>
      providerTemplateOfControlPlane(...given).map(({ field, reference }) => `${field} ${reference.name}`);

    expect(fieldsOf(controlPlane, "v1beta2")).toEqual([
      "spec.machineTemplate.spec.infrastructureRef freelens-capi-healthy-rclml",
    ]);
    expect(fieldsOf(controlPlane, "v1beta1")).toEqual([]);
    expect(fieldsOf(at("DevMachineTemplate"), "v1beta1")).toEqual(["spec.machineTemplate.infrastructureRef a"]);
    expect(fieldsOf(at("DevMachineTemplate"), "v1beta2")).toEqual([]);
    expect(fieldsOf(at("MachineSet", "cluster.x-k8s.io/v1beta1"), "v1beta1")).toEqual([]);
  });
});

describe("the references that the tree follows (SPEC-0005, P6, P7, P8)", () => {
  const healthy = fixtureSet("healthy") as unknown as KubeObjectData[];
  const pools = fixtureSet("machine-pools") as unknown as KubeObjectData[];
  const named = (objects: KubeObjectData[], kind: string, name?: string) =>
    objects.find(
      (object) => object.kind === kind && (name === undefined || (object.metadata as { name: string }).name === name),
    ) as KubeObjectData;
  const summary = (entries: ReturnType<typeof followedReferencesOf>) =>
    entries.map(
      ({ reference, field, role }) => `${field} ${role} ${reference.apiGroup}/${reference.kind}/${reference.name}`,
    );

  it("are the infrastructure cluster and the control plane of a Cluster", () => {
    expect(summary(clusterReferencesOf(named(healthy, "Cluster")))).toEqual([
      "spec.infrastructureRef infrastructure-cluster infrastructure.cluster.x-k8s.io/DevCluster/freelens-capi-healthy-8fgcf",
      "spec.controlPlaneRef control-plane controlplane.cluster.x-k8s.io/KubeadmControlPlane/freelens-capi-healthy-d2lgq",
    ]);
  });

  it("are the infrastructure machine and the bootstrap config of a Machine", () => {
    expect(summary(machineReferencesOf(named(healthy, "Machine", "freelens-capi-healthy-d2lgq-zqlcx")))).toEqual([
      "spec.infrastructureRef infrastructure-machine infrastructure.cluster.x-k8s.io/DevMachine/freelens-capi-healthy-d2lgq-zqlcx",
      "spec.bootstrap.configRef bootstrap-config bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-healthy-d2lgq-zqlcx",
    ]);
  });

  it("are the templates of a MachineDeployment and of a MachineSet, kinds whose names end in Template", () => {
    const expected = [
      "spec.template.spec.infrastructureRef template infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-md-0-xp9c7",
      "spec.template.spec.bootstrap.configRef template bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate/freelens-capi-healthy-md-0-2wh2v",
    ];

    expect(summary(templateReferencesOf(named(healthy, "MachineDeployment")))).toEqual(expected);
    expect(summary(templateReferencesOf(named(healthy, "MachineSet")))).toEqual(expected);
    expect(isTemplateKind("DevMachineTemplate")).toBe(true);
    expect(isTemplateKind("DevMachine")).toBe(false);
  });

  it("are the infrastructure machine pool and the bootstrap config of a MachinePool, which name no template", () => {
    expect(summary(templateReferencesOf(named(pools, "MachinePool")))).toEqual([
      "spec.template.spec.infrastructureRef infrastructure-machine-pool infrastructure.cluster.x-k8s.io/DevMachinePool/freelens-capi-machine-pools-mp-0-j85p6",
      "spec.template.spec.bootstrap.configRef bootstrap-config bootstrap.cluster.x-k8s.io/KubeadmConfig/freelens-capi-machine-pools-mp-0-p8zd8",
    ]);
  });

  it("are none of a MachineDeployment for a kind that is no template", () => {
    const deployment = structuredClone(named(healthy, "MachineDeployment")) as KubeObjectData & {
      spec: { template: { spec: { infrastructureRef: { kind: string } } } };
    };

    deployment.spec.template.spec.infrastructureRef.kind = "DevMachine";
    expect(summary(templateReferencesOf(deployment)).map((line) => line.split(" ")[0])).toEqual([
      "spec.template.spec.bootstrap.configRef",
    ]);
  });

  it("are, for the page of the MachineDeployments and that of the MachineSets, the templates of a provider alone, and never the KubeadmConfigTemplate that they name (SPEC-0009, P12)", () => {
    const infrastructure =
      "spec.template.spec.infrastructureRef template infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-md-0-xp9c7";

    for (const kind of ["MachineDeployment", "MachineSet"]) {
      const owner = named(healthy, kind);
      const other = structuredClone(owner) as KubeObjectData & {
        spec: { template: { spec: { bootstrap: { configRef: { kind: string; name: string } } } } };
      };

      expect(summary(templateReferencesOf(owner)), kind).toHaveLength(2);
      expect(summary(providerTemplateReferencesOf(owner)), kind).toEqual([infrastructure]);

      // The bootstrap template of another provider, in the same group, which its definition gives and the page reads.
      other.spec.template.spec.bootstrap.configRef = {
        ...other.spec.template.spec.bootstrap.configRef,
        kind: "ExampleConfigTemplate",
        name: "one",
      };
      expect(summary(providerTemplateReferencesOf(other)), kind).toEqual([
        infrastructure,
        "spec.template.spec.bootstrap.configRef template bootstrap.cluster.x-k8s.io/ExampleConfigTemplate/one",
      ]);
    }
  });

  it("open in the tree for the two bootstrap kinds of Cluster API that only the tree lists, by their group and kind (SPEC-0009, P11)", () => {
    const bootstrap = "bootstrap.cluster.x-k8s.io";

    expect(opensInTree(bootstrap, "KubeadmConfig")).toBe(true);
    expect(opensInTree(bootstrap, "KubeadmConfigTemplate")).toBe(true);
    expect(opensInTree(bootstrap, "ExampleConfigTemplate")).toBe(false);
    expect(opensInTree("bootstrap.dev.example", "KubeadmConfigTemplate")).toBe(false);
    expect(opensInTree("bootstrap.dev.example", "KubeadmConfig")).toBe(false);
  });

  it("are the template of the Machines of a control plane, by the field of its contract", () => {
    const controlPlane = named(healthy, "KubeadmControlPlane");

    expect(summary(controlPlaneTemplateOf(controlPlane, "v1beta2"))).toEqual([
      "spec.machineTemplate.spec.infrastructureRef template infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml",
    ]);

    // At v1beta1 the contract names an object reference, with `apiVersion` in the place of `apiGroup`.
    const v1beta1 = {
      ...controlPlane,
      spec: {
        machineTemplate: {
          infrastructureRef: {
            apiVersion: "infrastructure.cluster.x-k8s.io/v1beta1",
            kind: "DevMachineTemplate",
            name: "old-contract",
          },
        },
      },
    };

    expect(summary(controlPlaneTemplateOf(v1beta1, "v1beta1"))).toEqual([
      "spec.machineTemplate.infrastructureRef template infrastructure.cluster.x-k8s.io/DevMachineTemplate/old-contract",
    ]);
    expect(controlPlaneTemplateOf(v1beta1, "v1beta2")).toEqual([]);
    expect(followedReferencesOf(v1beta1, { contract: "v1beta1" })).toHaveLength(1);
  });

  it("are said for each object by one function: of a Cluster, a Machine, a MachineDeployment, a MachineSet and a MachinePool by their kinds, and of a KubeadmControlPlane at v1beta2 with no definition", () => {
    for (const [objects, kind] of [
      [healthy, "Cluster"],
      [healthy, "Machine"],
      [healthy, "MachineDeployment"],
      [healthy, "MachineSet"],
      [pools, "MachinePool"],
    ] as const) {
      const object = named(objects, kind);
      const expected = {
        Cluster: clusterReferencesOf,
        Machine: machineReferencesOf,
        MachineDeployment: templateReferencesOf,
        MachineSet: templateReferencesOf,
        MachinePool: templateReferencesOf,
      }[kind](object);

      expect(expected.length, kind).toBeGreaterThan(0);
      expect(followedReferencesOf(object), kind).toEqual(expected);
    }
    expect(summary(followedReferencesOf(named(healthy, "KubeadmControlPlane")))).toEqual([
      "spec.machineTemplate.spec.infrastructureRef template infrastructure.cluster.x-k8s.io/DevMachineTemplate/freelens-capi-healthy-rclml",
    ]);
  });

  it("give the group of an object reference of v1beta1, and never its version", () => {
    const reference = objectReferenceOf({
      apiVersion: "controlplane.example.test/v1beta1",
      kind: "ExampleMachineTemplate",
      name: "one",
    });

    expect(reference).toEqual({ apiGroup: "controlplane.example.test", kind: "ExampleMachineTemplate", name: "one" });
    expect(Object.values(reference ?? {}).some((value) => value.includes("v1beta1"))).toBe(false);
    expect(objectReferenceOf({ apiVersion: "v1", kind: "ConfigMap", name: "one" })).toBeUndefined();
    expect(objectReferenceOf({ kind: "ExampleMachineTemplate", name: "one" })).toBeUndefined();
  });

  it("are none of the objects whose references the tree never follows: a MachineHealthCheck, an IPAddressClaim, an IPAddress and a ClusterClass", () => {
    const noStatus = fixtureSet("no-status") as unknown as KubeObjectData[];
    const check = {
      ...named(noStatus, "MachineHealthCheck"),
      spec: {
        clusterName: "freelens-capi-no-status",
        remediation: {
          templateRef: {
            apiVersion: "infrastructure.example.test/v1beta2",
            kind: "ExampleRemediationTemplate",
            name: "one",
          },
        },
      },
    };

    for (const object of [
      check,
      named(noStatus, "IPAddressClaim"),
      named(noStatus, "IPAddress"),
      named(healthy, "ClusterClass"),
      named(noStatus, "MachineDrainRule"),
    ]) {
      expect(followedReferencesOf(object), String(object.kind)).toEqual([]);
    }
    // The Node of a Machine is no reference that the tree follows.
    expect(summary(followedReferencesOf(named(healthy, "Machine"))).map((line) => line.split(" ")[0])).toEqual([
      "spec.infrastructureRef",
      "spec.bootstrap.configRef",
    ]);
  });
});

describe("the objects of a Cluster that the reads of its tree follow (SPEC-0005, P6, P7)", () => {
  const HEALTHY = "freelens-capi-healthy";

  type Writable = KubeObjectData & {
    metadata: { name: string; namespace?: string; labels?: Record<string, string> };
    spec: { clusterName?: string; controlPlaneRef?: unknown };
  };

  function healthy(): Writable[] {
    return structuredClone(fixtureSet("healthy")) as unknown as Writable[];
  }

  function of(objects: readonly Writable[], kind: string): Writable[] {
    return objects.filter((object) => object.kind === kind);
  }

  function sources(objects: readonly Writable[]) {
    return {
      machines: of(objects, "Machine"),
      machineDeployments: of(objects, "MachineDeployment"),
      machineSets: of(objects, "MachineSet"),
      machinePools: of(objects, "MachinePool"),
      kubeadmControlPlanes: of(objects, "KubeadmControlPlane"),
    };
  }

  function followed(cluster: KubeObjectData, given: Parameters<typeof followedObjectsOf>[1]): string[] {
    return followedObjectsOf(cluster, given).map(
      ({ object, controlPlane }) =>
        `${String(object.kind)} ${(object.metadata as { name: string }).name}${controlPlane === undefined ? "" : ` at ${controlPlane.contract}`}`,
    );
  }

  it("give the names of the Clusters of an object by its label and by spec.clusterName", () => {
    const [machine] = of(healthy(), "Machine");

    expect(clusterNamesOf(machine)).toEqual([HEALTHY]);
    machine.metadata.labels = { "cluster.x-k8s.io/cluster-name": "other" };
    expect(clusterNamesOf(machine)).toEqual(["other", HEALTHY]);
    machine.spec.clusterName = "";
    expect(clusterNamesOf(machine)).toEqual(["other"]);
  });

  it("are the Machines, the MachineDeployments and the MachineSets of the Cluster, and the KubeadmControlPlane that it names at v1beta2", () => {
    const objects = healthy();
    const [cluster] = of(objects, "Cluster");

    expect(followed(cluster, sources(objects)).sort()).toEqual(
      [
        "KubeadmControlPlane freelens-capi-healthy-d2lgq at v1beta2",
        "Machine freelens-capi-healthy-d2lgq-zqlcx",
        "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-2xxxg",
        "Machine freelens-capi-healthy-md-0-m9x7h-m5gtb-5pzv9",
        "MachineDeployment freelens-capi-healthy-md-0-m9x7h",
        "MachineSet freelens-capi-healthy-md-0-m9x7h-m5gtb",
      ].sort(),
    );
  });

  it("leave out an object of another Cluster of the namespace, and keep one that names the Cluster by its label or its spec.clusterName alone", () => {
    const objects = healthy();
    const [cluster] = of(objects, "Cluster");
    const [first, second, third] = of(objects, "Machine");

    first.metadata.labels = {};
    second.spec.clusterName = "other";
    third.metadata.labels = { "cluster.x-k8s.io/cluster-name": "other" };
    third.spec.clusterName = "other";

    const machines = followed(cluster, sources(objects)).filter((line) => line.startsWith("Machine "));

    expect(machines).toEqual([`Machine ${first.metadata.name}`, `Machine ${second.metadata.name}`]);
  });

  it("are every control plane of the Cluster: one that it does not name but labels, and none of another Cluster", () => {
    const objects = healthy();
    const [cluster] = of(objects, "Cluster");
    const [controlPlane] = of(objects, "KubeadmControlPlane");
    const labelled = structuredClone(controlPlane);
    const foreign = structuredClone(controlPlane);

    delete cluster.spec.controlPlaneRef;
    labelled.metadata.name = "labelled";
    foreign.metadata.name = "foreign";
    foreign.metadata.labels = { "cluster.x-k8s.io/cluster-name": "other" };

    const lines = followed(cluster, sources([...objects, labelled, foreign])).filter((line) =>
      line.startsWith("KubeadmControlPlane "),
    );

    expect(lines).toEqual([
      `KubeadmControlPlane ${controlPlane.metadata.name} at v1beta2`,
      "KubeadmControlPlane labelled at v1beta2",
    ]);
  });

  it("are a control plane of a provider that the Cluster names, with no label, at the contract of its definition", () => {
    const objects = healthy();
    const [cluster] = of(objects, "Cluster");
    const provider = {
      apiVersion: "controlplane.example.test/v1beta1",
      kind: "ExampleControlPlane",
      metadata: { name: "example", namespace: HEALTHY },
      spec: {},
    } as unknown as Writable;
    const other = { ...provider, metadata: { name: "other", namespace: HEALTHY } } as unknown as Writable;

    cluster.spec.controlPlaneRef = {
      apiGroup: "controlplane.example.test",
      kind: "ExampleControlPlane",
      name: "example",
    };

    expect(
      followed(cluster, { ...sources([]), controlPlanes: { objects: [provider, other], contract: "v1beta1" } }),
    ).toEqual(["ExampleControlPlane example at v1beta1"]);
  });
});

describe("the references of a MachinePool whose objects its page and its details read (SPEC-0010, P6, P11, P15)", () => {
  const WITH_POOLS = STATES.filter((state) => fixtureSet(state).some((object) => object.kind === "MachinePool"));
  const [pool] = fixtureSet("machine-pools").filter((object) => object.kind === "MachinePool") as KubeObjectData[];
  const template = (pool.spec as { template: { spec: Record<string, unknown> } }).template.spec;
  const naming = (changes: Record<string, unknown>): KubeObjectData => ({
    ...pool,
    spec: { ...(pool.spec as Record<string, unknown>), template: { spec: { ...template, ...changes } } },
  });

  it("keeps the infrastructure pool of each pool of the fixtures, and leaves its KubeadmConfig out", () => {
    expect(WITH_POOLS).toEqual(
      expect.arrayContaining(["machine-pools", "machine-pool-without-machines", "machine-pool-states", "no-status"]),
    );

    const withoutConfig: string[] = [];

    for (const state of WITH_POOLS) {
      for (const each of fixtureSet(state).filter((object) => object.kind === "MachinePool") as KubeObjectData[]) {
        const references = machinePoolObjectReferencesOf(each);

        // The pools of the fixtures name a KubeadmConfig, which the tree alone lists, but the one whose bootstrap data the
        // user gave.
        if (!templateReferencesOf(each).some(({ reference }) => reference.kind === "KubeadmConfig")) {
          withoutConfig.push(each.metadata.name);
        }
        expect(
          references.map(({ reference, field, role }) => [reference.apiGroup, reference.kind, field, role]),
        ).toEqual([
          [
            "infrastructure.cluster.x-k8s.io",
            "DevMachinePool",
            "spec.template.spec.infrastructureRef",
            "infrastructure-machine-pool",
          ],
        ]);
        expect(references[0].from).toBe(each);
      }
    }
    expect(withoutConfig).toEqual(["freelens-capi-pool-states-provisioning"]);
  });

  it("keeps the bootstrap config of another provider, with the role of a bootstrap config, after the infrastructure pool (P11, P15)", () => {
    const other = naming({
      bootstrap: { configRef: { apiGroup: "bootstrap.example.io", kind: "OtherConfig", name: "config-0" } },
    });
    const references = machinePoolObjectReferencesOf(other);

    expect(references.map(({ reference, field, role }) => [reference, field, role])).toEqual([
      [
        {
          apiGroup: "infrastructure.cluster.x-k8s.io",
          kind: "DevMachinePool",
          name: "freelens-capi-machine-pools-mp-0-j85p6",
        },
        "spec.template.spec.infrastructureRef",
        "infrastructure-machine-pool",
      ],
      [
        { apiGroup: "bootstrap.example.io", kind: "OtherConfig", name: "config-0" },
        "spec.template.spec.bootstrap.configRef",
        "bootstrap-config",
      ],
    ]);
    expect(references.map(({ from }) => from)).toEqual([other, other]);
    // The tree follows the same two objects, by the same fields.
    expect(templateReferencesOf(other)).toEqual(references);
  });

  it("leaves a KubeadmConfig out whichever field names it, and no kind of that name of another group (P11)", () => {
    const kubeadm = { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig", name: "config-0" };
    const ofAnotherGroup = { ...kubeadm, apiGroup: "bootstrap.example.io" };

    expect(
      machinePoolObjectReferencesOf(naming({ infrastructureRef: kubeadm, bootstrap: { configRef: kubeadm } })),
    ).toEqual([]);
    expect(
      machinePoolObjectReferencesOf(naming({ bootstrap: { configRef: ofAnotherGroup } })).map(
        ({ reference }) => `${reference.apiGroup}/${reference.kind}`,
      ),
    ).toEqual(["infrastructure.cluster.x-k8s.io/DevMachinePool", "bootstrap.example.io/KubeadmConfig"]);
  });

  it("gives the infrastructure pool alone for a pool with no bootstrap reference, and none for one with no reference", () => {
    expect(machinePoolObjectReferencesOf(naming({ bootstrap: { dataSecretName: "data" } }))).toHaveLength(1);
    expect(machinePoolObjectReferencesOf(naming({ bootstrap: undefined, infrastructureRef: undefined }))).toEqual([]);
    expect(machinePoolObjectReferencesOf({ ...pool, spec: undefined } as never)).toEqual([]);
  });

  it("reads each object by the field that names it, a kind whose name ends in Template included", () => {
    const templated = naming({
      infrastructureRef: { apiGroup: "infrastructure.example.io", kind: "PoolTemplate", name: "pool-0" },
      bootstrap: { configRef: { apiGroup: "bootstrap.example.io", kind: "ConfigTemplate", name: "config-0" } },
    });

    expect(machinePoolObjectReferencesOf(templated).map(({ reference, role }) => [reference.kind, role])).toEqual([
      ["PoolTemplate", "infrastructure-machine-pool"],
      ["ConfigTemplate", "bootstrap-config"],
    ]);
  });
});

describe("the rule of a template that a class names (SPEC-0012, P8)", () => {
  it.each([
    ["infrastructure.cluster.x-k8s.io/v1beta2", "DevClusterTemplate", "provider"],
    ["remediation.example.com/v1", "RebootRemediationTemplate", "provider"],
    ["controlplane.cluster.x-k8s.io/v1alpha2", "KamajiControlPlaneTemplate", "provider"],
    ["bootstrap.cluster.x-k8s.io/v1beta2", "KubeadmConfigTemplate", "bootstrap-template"],
    ["bootstrap.cluster.x-k8s.io/v1beta1", "KubeadmConfigTemplate", "bootstrap-template"],
    ["controlplane.cluster.x-k8s.io/v1beta2", "KubeadmControlPlaneTemplate", "control-plane-template"],
    ["cluster.x-k8s.io/v1beta2", "MachineSet", "cluster-api"],
    ["controlplane.cluster.x-k8s.io/v1beta2", "KubeadmControlPlane", "cluster-api"],
    // The kinds of the same names in another group are of a provider.
    ["bootstrap.example.com/v1", "KubeadmConfigTemplate", "provider"],
    ["controlplane.example.com/v1", "KubeadmControlPlaneTemplate", "provider"],
    ["infrastructure.cluster.x-k8s.io/v1beta2", "KubeadmConfigTemplate", "provider"],
  ])("of a %s %s is %s", (apiVersion, kind, rule) => {
    expect(classTemplateRuleOf(apiVersion, kind)).toBe(rule);
  });
});

describe("the pool of an IPAddressClaim (SPEC-0015, P4)", () => {
  const GROUP = "ipam.example.test";
  const poolRef = { apiGroup: GROUP, kind: "ExamplePool", name: "blue" };

  function pools(changes: Partial<DefinitionData> = {}): DefinitionData {
    return {
      name: `examplepools.${GROUP}`,
      group: GROUP,
      kind: "ExamplePool",
      plural: "examplepools",
      labels: undefined,
      versions: [],
      namespaced: true,
      ...changes,
    };
  }

  // A version of a definition from its name, with `stored` for the storage version and `gone` for one not served.
  function versions(...names: readonly string[]): DefinitionVersion[] {
    return names.map((name) => ({
      name: name.split(" ")[0],
      served: !name.includes("gone"),
      storage: name.includes("stored"),
    }));
  }

  const versionOf = (definition: DefinitionData) => {
    const resolution = resolvePool(poolRef, { state: "read", definition });

    return resolution.state === "resolved" ? resolution.apiVersion : resolution;
  };

  it("takes the version of the contract label, whatever the storage version is, as every other reference", () => {
    const definition = pools({
      labels: { "cluster.x-k8s.io/v1beta2": "v1alpha2", "cluster.x-k8s.io/provider": "ipam-example" },
      versions: versions("v1alpha1 stored", "v1alpha2", "v1"),
    });

    expect(resolvePool(poolRef, { state: "read", definition })).toEqual({
      state: "resolved",
      reference: poolRef,
      apiVersion: `${GROUP}/v1alpha2`,
      plural: "examplepools",
      contract: "v1beta2",
      provider: "ipam-example",
      namespaced: true,
    });
  });

  it("takes the storage version of a definition with no contract label, and not the served one of the highest priority, with no contract and with the provider that it names", () => {
    const definition = pools({
      labels: { "cluster.x-k8s.io/provider": "ipam-example" },
      versions: versions("v1", "v1alpha1 stored"),
    });

    expect(resolvePool(poolRef, { state: "read", definition })).toEqual({
      state: "resolved",
      reference: poolRef,
      apiVersion: `${GROUP}/v1alpha1`,
      plural: "examplepools",
      contract: undefined,
      provider: "ipam-example",
      namespaced: true,
    });
    // An empty label is none, as the parser of the label reads it.
    expect(versionOf({ ...definition, labels: { "cluster.x-k8s.io/v1beta2": "" } })).toBe(`${GROUP}/v1alpha1`);
  });

  it("takes the served version of the highest priority when the storage version is not served", () => {
    expect(versionOf(pools({ versions: versions("v1alpha1 stored gone", "v1beta1", "v1beta2", "v1alpha2") }))).toBe(
      `${GROUP}/v1beta2`,
    );
  });

  it("gives no version when the cluster serves none", () => {
    expect(versionOf(pools({ versions: versions("v1 stored gone", "v1beta1 gone") }))).toEqual({
      state: "unresolved",
      reference: poolRef,
      reason: "version-not-served",
      failure: undefined,
    });
  });

  it("does not fall back from a contract label that names no version that the extension knows", () => {
    expect(
      versionOf(pools({ labels: { "cluster.x-k8s.io/v1beta2": "next" }, versions: versions("v1 stored") })),
    ).toMatchObject({ state: "unresolved", reason: "no-known-version" });
  });

  it("says that a kind has no namespace, by either rule", () => {
    const definition = pools({ namespaced: false, versions: versions("v1 stored") });
    const labelled = { ...definition, labels: { "cluster.x-k8s.io/v1beta2": "v1" } };

    for (const each of [definition, labelled]) {
      expect(resolvePool(poolRef, { state: "read", definition: each })).toMatchObject({
        apiVersion: `${GROUP}/v1`,
        namespaced: false,
      });
    }
  });

  it.each([
    [{ state: "pending" } as const, { state: "pending", reference: poolRef }],
    [{ state: "not-served" } as const, { state: "unresolved", reason: "not-served", failure: undefined }],
    [
      { state: "refused", failure: { refused: true, message: "forbidden" } } as const,
      { state: "unresolved", reason: "definition-refused", failure: { refused: true, message: "forbidden" } },
    ],
    [
      { state: "failed", failure: { refused: false, message: "reset" } } as const,
      { state: "unresolved", reason: "definition-failed", failure: { refused: false, message: "reset" } },
    ],
  ])("says why with a definition that is not read: %o", (read, expected) => {
    expect(resolvePool(poolRef, read)).toMatchObject(expected);
  });

  it("reaches no kind but a pool: another reference to a kind with no contract label has no version still", () => {
    const definition = pools({ versions: versions("v1 stored") });

    expect(versionOf(definition)).toBe(`${GROUP}/v1`);
    expect(resolveReference(poolRef, { state: "read", definition })).toEqual({
      state: "unresolved",
      reference: poolRef,
      reason: "no-known-version",
      failure: undefined,
    });
  });

  it("is named by a group, a kind and a name; one with an empty group names no kind (fact 6)", () => {
    const claim = (spec: unknown) => ({ kind: "IPAddressClaim", metadata: {}, spec }) as KubeObjectData;

    expect(poolReferenceOf(claim({ poolRef }))).toEqual(poolRef);
    expect(poolReferenceOf(claim({ poolRef: { ...poolRef, apiGroup: "" } }))).toBeUndefined();
    expect(poolReferenceOf(claim({}))).toBeUndefined();
    for (const object of ofKind<KubeObjectData>(fixtureSet("ip-addresses"), "IPAddress")) {
      expect(poolReferenceOf(object)).toEqual((object.spec as { poolRef: unknown }).poolRef);
    }
  });

  it("resolves the two kinds of the test environment to v1alpha1, one by its label and one by its storage version", () => {
    const definitions = ipamPoolDefinitions().flatMap((text) =>
      parseDocuments(text).map((object) => definitionOf(object as unknown as KubeObjectData) as DefinitionData),
    );

    expect(definitions.map((each) => [each.kind, each.versions, each.namespaced])).toEqual([
      ["AddressPool", [{ name: "v1alpha1", served: true, storage: true }], true],
      [
        "PrefixPool",
        [
          { name: "v1alpha1", served: true, storage: true },
          { name: "v1beta1", served: true, storage: false },
        ],
        true,
      ],
    ]);
    for (const definition of definitions) {
      const reference = { apiGroup: definition.group, kind: definition.kind, name: "ready" };
      const resolution = resolvePool(reference, { state: "read", definition });
      const ofTests = definitionOf(POOL_DEFINITIONS[definition.kind as keyof typeof POOL_DEFINITIONS]);

      expect(resolution).toMatchObject({
        apiVersion: `${definition.group}/v1alpha1`,
        contract: definition.kind === "AddressPool" ? "v1beta2" : undefined,
      });
      // The definitions that the other cases take give the same answer.
      expect(resolvePool(reference, { state: "read", definition: ofTests as DefinitionData })).toEqual(resolution);
    }
  });

  it("reads the versions and the scope of a definition, a version with no name left out and a missing field as false", () => {
    const object = definition(`examplepools.${GROUP}`, GROUP, "ExamplePool");
    const read = (spec: Record<string, unknown>) =>
      definitionOf({ ...object, spec: { ...(object.spec as Record<string, unknown>), ...spec } });

    expect(read({ versions: [{ name: "v1", served: true }, { served: true }, "v2"] })?.versions).toEqual([
      { name: "v1", served: true, storage: false },
    ]);
    expect(definitionOf(object)?.versions).toEqual([]);
    expect([read({ scope: "Cluster" })?.namespaced, read({})?.namespaced]).toEqual([false, true]);
  });
});
