import { describe, expect, it } from "vitest";
import { providerRows } from "../../../common/views/provider-rows";
import { ClusterClass } from "../cluster-class/cluster-class-v1beta2";
import { ClusterResourceSet } from "../cluster-resource-set/cluster-resource-set-v1beta2";
import { IPAddress } from "../ip-address/ip-address-v1beta2";
import { IPAddressClaim } from "../ip-address-claim/ip-address-claim-v1beta2";
import { KubeadmControlPlane } from "../kubeadm-control-plane/kubeadm-control-plane-v1beta2";
import { Machine } from "../machine/machine-v1beta2";
import { MachineDeployment } from "../machine-deployment/machine-deployment-v1beta2";
import { MachineHealthCheck } from "../machine-health-check/machine-health-check-v1beta2";
import { MachinePool } from "../machine-pool/machine-pool-v1beta2";
import { MachineSet } from "../machine-set/machine-set-v1beta2";
import * as contextModels from "./context-models";
import {
  AddonProvider,
  BootstrapProvider,
  ClusterctlProvider,
  ClusterResourceSetBinding,
  CONTEXT_MODELS,
  ControlPlaneProvider,
  CoreProvider,
  InfrastructureProvider,
  IPAMProvider,
  KubeadmConfig,
  KubeadmConfigTemplate,
  OPERATOR_MODELS,
  ProviderDeployment,
  RuntimeExtensionProvider,
  TREE_MODELS,
} from "./context-models";

import type {
  ClusterResourceSetBindingObject,
  ClusterResourceSetObject,
  IPAddressClaimObject,
  KubeadmConfigObject,
  KubeObjectData,
  MachineHealthCheckObject,
  OperatorProviderObject,
} from "../../../common/status/index";
import type { ProviderSource } from "../../../common/views/providers";
import type { ContractVersionedObjectReference, MachineSpec, MachineTemplateSpec, ObjectMeta } from "../types";
import type { InventoryFields } from "./context-models";

// Whether two types are the same, for the cases of what a model types.
type Same<One, Other> = [One] extends [Other] ? ([Other] extends [One] ? true : false) : false;

// The cases of SPEC-0004, "Tests", "Unit", `context-models.test.ts`: the models of the kinds that the view reads as the
// context of the status model (P1), with the metadata of their definitions at Cluster API v1.14.4 and the Cluster API
// Operator v0.30.1.

describe("the models of the context (P1)", () => {
  it.each([
    [Machine, "Machine", "cluster.x-k8s.io/v1beta2", "/apis/cluster.x-k8s.io/v1beta2/machines"],
    [MachineSet, "MachineSet", "cluster.x-k8s.io/v1beta2", "/apis/cluster.x-k8s.io/v1beta2/machinesets"],
    [
      MachineDeployment,
      "MachineDeployment",
      "cluster.x-k8s.io/v1beta2",
      "/apis/cluster.x-k8s.io/v1beta2/machinedeployments",
    ],
    [MachinePool, "MachinePool", "cluster.x-k8s.io/v1beta2", "/apis/cluster.x-k8s.io/v1beta2/machinepools"],
    [
      KubeadmControlPlane,
      "KubeadmControlPlane",
      "controlplane.cluster.x-k8s.io/v1beta2",
      "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanes",
    ],
    [
      MachineHealthCheck,
      "MachineHealthCheck",
      "cluster.x-k8s.io/v1beta2",
      "/apis/cluster.x-k8s.io/v1beta2/machinehealthchecks",
    ],
    [ClusterClass, "ClusterClass", "cluster.x-k8s.io/v1beta2", "/apis/cluster.x-k8s.io/v1beta2/clusterclasses"],
    [
      CoreProvider,
      "CoreProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/coreproviders",
    ],
    [
      BootstrapProvider,
      "BootstrapProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/bootstrapproviders",
    ],
    [
      ControlPlaneProvider,
      "ControlPlaneProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/controlplaneproviders",
    ],
    [
      InfrastructureProvider,
      "InfrastructureProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/infrastructureproviders",
    ],
    [
      AddonProvider,
      "AddonProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/addonproviders",
    ],
    [
      IPAMProvider,
      "IPAMProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/ipamproviders",
    ],
    [
      RuntimeExtensionProvider,
      "RuntimeExtensionProvider",
      "operator.cluster.x-k8s.io/v1alpha2",
      "/apis/operator.cluster.x-k8s.io/v1alpha2/runtimeextensionproviders",
    ],
  ] as const)(
    "%o has the kind, the version, the scope and the base of its definition",
    (model, kind, apiVersion, apiBase) => {
      expect(model.kind).toBe(kind);
      expect(model.namespaced).toBe(true);
      expect(model.apiBase).toBe(apiBase);
      expect(model.crd.apiVersions).toEqual([apiVersion]);
      expect(apiBase.endsWith(`/${model.crd.plural}`)).toBe(true);
    },
  );

  it("are the fourteen kinds of What the view reads, the seven of the operator among them, the Machine, the MachineSet, the MachineDeployment, the MachinePool, the KubeadmControlPlane and the ClusterClass each from its own module (SPEC-0008; SPEC-0009; SPEC-0010; SPEC-0011; SPEC-0012)", () => {
    expect(CONTEXT_MODELS.map((model) => model.kind)).toEqual([
      "Machine",
      "MachineSet",
      "MachineDeployment",
      "MachinePool",
      "KubeadmControlPlane",
      "MachineHealthCheck",
      "ClusterClass",
      "CoreProvider",
      "BootstrapProvider",
      "ControlPlaneProvider",
      "InfrastructureProvider",
      "AddonProvider",
      "IPAMProvider",
      "RuntimeExtensionProvider",
    ]);
  });

  it("hold the Machine, the MachineSet, the MachineDeployment, the MachinePool, the KubeadmControlPlane and the ClusterClass of the modules of their views, and export a model of none of the six (SPEC-0008; SPEC-0009, SPEC-0010, SPEC-0011, Changes to the approved specs; SPEC-0012, The model of a ClusterClass)", () => {
    expect(CONTEXT_MODELS[0]).toBe(Machine);
    expect(CONTEXT_MODELS[1]).toBe(MachineSet);
    expect(CONTEXT_MODELS[2]).toBe(MachineDeployment);
    expect(CONTEXT_MODELS[3]).toBe(MachinePool);
    expect(CONTEXT_MODELS[4]).toBe(KubeadmControlPlane);
    expect(CONTEXT_MODELS[6]).toBe(ClusterClass);
    expect(
      Object.keys(contextModels).filter((name) =>
        /^(?:Machine(?:Set|Deployment|Pool)?|KubeadmControlPlane|ClusterClass)(?:Api|Store)?$/.test(name),
      ),
    ).toEqual([]);
  });

  it("fit the input of the rule of each in SPEC-0003, those of the Machine, the MachineSet, the MachineDeployment, the MachinePool, the KubeadmControlPlane and the ClusterClass checked with their own models", () => {
    const inputs = [
      (object: MachineHealthCheck): MachineHealthCheckObject => object,
      (object: CoreProvider): OperatorProviderObject => object,
      (object: BootstrapProvider): OperatorProviderObject => object,
      (object: ControlPlaneProvider): OperatorProviderObject => object,
      (object: InfrastructureProvider): OperatorProviderObject => object,
      (object: AddonProvider): OperatorProviderObject => object,
      (object: IPAMProvider): OperatorProviderObject => object,
      (object: RuntimeExtensionProvider): OperatorProviderObject => object,
    ];

    expect(inputs).toHaveLength(8);
  });
});

// The cases of SPEC-0005, "Tests", "Unit", `context-models.test.ts` (P6): the models of the kinds that the tree adds,
// with the metadata of their definitions at Cluster API v1.14.4, and the fields that the models gain for the tree.
describe("the models of the tree (SPEC-0005, P6)", () => {
  it.each([
    [
      KubeadmConfig,
      "KubeadmConfig",
      "bootstrap.cluster.x-k8s.io/v1beta2",
      "/apis/bootstrap.cluster.x-k8s.io/v1beta2/kubeadmconfigs",
    ],
    [
      KubeadmConfigTemplate,
      "KubeadmConfigTemplate",
      "bootstrap.cluster.x-k8s.io/v1beta2",
      "/apis/bootstrap.cluster.x-k8s.io/v1beta2/kubeadmconfigtemplates",
    ],
    [
      ClusterResourceSet,
      "ClusterResourceSet",
      "addons.cluster.x-k8s.io/v1beta2",
      "/apis/addons.cluster.x-k8s.io/v1beta2/clusterresourcesets",
    ],
    [
      ClusterResourceSetBinding,
      "ClusterResourceSetBinding",
      "addons.cluster.x-k8s.io/v1beta2",
      "/apis/addons.cluster.x-k8s.io/v1beta2/clusterresourcesetbindings",
    ],
    [
      IPAddressClaim,
      "IPAddressClaim",
      "ipam.cluster.x-k8s.io/v1beta2",
      "/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddressclaims",
    ],
    [IPAddress, "IPAddress", "ipam.cluster.x-k8s.io/v1beta2", "/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddresses"],
  ] as const)(
    "%o has the kind, the version, the scope and the base of its definition",
    (model, kind, apiVersion, apiBase) => {
      expect(model.kind).toBe(kind);
      expect(model.namespaced).toBe(true);
      expect(model.apiBase).toBe(apiBase);
      expect(model.crd.apiVersions).toEqual([apiVersion]);
      expect(apiBase.endsWith(`/${model.crd.plural}`)).toBe(true);
      expect(model.crd.singular).toBe(kind.toLowerCase());
    },
  );

  it("are the six kinds that What the tree reads adds, apart from those of the context", () => {
    expect(TREE_MODELS.map((model) => model.kind)).toEqual([
      "KubeadmConfig",
      "KubeadmConfigTemplate",
      "ClusterResourceSet",
      "ClusterResourceSetBinding",
      "IPAddressClaim",
      "IPAddress",
    ]);
    expect(CONTEXT_MODELS.filter((model) => (TREE_MODELS as readonly unknown[]).includes(model))).toEqual([]);
  });

  it("fit the input of the rule of each in SPEC-0003, a kind with no status that of any object", () => {
    const inputs = [
      (object: KubeadmConfig): KubeadmConfigObject => object,
      (object: KubeadmConfigTemplate): KubeObjectData => object,
      (object: ClusterResourceSet): ClusterResourceSetObject => object,
      (object: ClusterResourceSetBinding): ClusterResourceSetBindingObject => object,
      (object: IPAddressClaim): IPAddressClaimObject => object,
      (object: IPAddress): KubeObjectData => object,
    ];

    expect(inputs).toHaveLength(6);
  });

  it("type no field of the spec of a KubeadmConfig or of a KubeadmConfigTemplate (SPEC-0001, A3, R3.35, R3.36)", () => {
    const none: [Same<keyof KubeadmConfig["spec"], never>, Same<keyof KubeadmConfigTemplate["spec"], never>] = [
      true,
      true,
    ];
    // @ts-expect-error: the spec of the model holds no file
    const files: KubeadmConfig["spec"]["files"] = undefined;
    // @ts-expect-error: nor does that of its template
    const template: KubeadmConfigTemplate["spec"]["template"] = undefined;

    expect([none, files, template]).toEqual([[true, true], undefined, undefined]);
  });

  it("type the whole spec of a Machine and the metadata of the template as the template of a MachineDeployment, a MachineSet and a MachinePool (SPEC-0008, The model of a Machine; SPEC-0010, The model of a MachinePool)", () => {
    type Template<Model extends { spec: { template: { spec: unknown } } }> = Model["spec"]["template"]["spec"];
    type Metadata<Model extends { spec: { template: { metadata?: unknown } } }> = Model["spec"]["template"]["metadata"];

    const machine: [
      Same<Machine["spec"], MachineSpec>,
      Same<
        keyof MachineSpec,
        | "clusterName"
        | "bootstrap"
        | "infrastructureRef"
        | "version"
        | "providerID"
        | "failureDomain"
        | "minReadySeconds"
        | "readinessGates"
        | "deletion"
        | "taints"
      >,
      Same<Machine["spec"]["infrastructureRef"], ContractVersionedObjectReference>,
      Same<Machine["spec"]["bootstrap"]["configRef"], ContractVersionedObjectReference | undefined>,
      Same<Machine["spec"]["providerID"], string | undefined>,
    ] = [true, true, true, true, true];
    const templates: [
      Same<Template<MachineDeployment>, MachineSpec>,
      Same<Template<MachineSet>, MachineSpec>,
      Same<Template<MachinePool>, MachineSpec>,
      Same<MachineSpec["version"], string | undefined>,
    ] = [true, true, true, true];
    // The metadata of the template, its labels and its annotations, which the schema does not require
    // (api/core/v1beta2/machineset_types.go:259-270; api/core/v1beta2/common_types.go:361-375).
    const metadata: [
      Same<keyof MachineTemplateSpec, "metadata" | "spec">,
      Same<Metadata<MachineDeployment>, ObjectMeta | undefined>,
      Same<Metadata<MachineSet>, ObjectMeta | undefined>,
      Same<Metadata<MachinePool>, ObjectMeta | undefined>,
      Same<keyof ObjectMeta, "labels" | "annotations">,
      Same<MachinePool["spec"]["template"], MachineTemplateSpec>,
    ] = [true, true, true, true, true, true];

    expect([machine, templates, metadata]).toEqual([
      [true, true, true, true, true],
      [true, true, true, true],
      [true, true, true, true, true, true],
    ]);
  });

  it("type the reference to the remediation template of a MachineHealthCheck", () => {
    const reference: Same<
      NonNullable<MachineHealthCheck["spec"]["remediation"]>["templateRef"],
      { kind: string; name: string; apiVersion: string } | undefined
    > = true;

    expect(reference).toBe(true);
  });
});

// The model of the Deployments of the providers (SPEC-0006, "Tests", "Unit", `context-models.test.ts`, P3): built from a
// Deployment with a template of its Pods, the annotation that `kubectl apply` writes and three conditions, it keeps
// what P3 lists, and nothing else. It is the case that can fail on a `spec` or a template kept, which the check of the
// modules cannot ("Safety").
describe("the model of the Deployments of the providers", () => {
  const applied = {
    apiVersion: "apps/v1",
    kind: "Deployment",
    metadata: {
      name: "capi-controller-manager",
      namespace: "capi-system",
      uid: "uid-capi",
      resourceVersion: "7",
      selfLink: "/apis/apps/v1/namespaces/capi-system/deployments/capi-controller-manager",
      generation: 2,
      labels: { "cluster.x-k8s.io/provider": "cluster-api", control: "manager" },
      annotations: { "kubectl.kubernetes.io/last-applied-configuration": '{"spec":{"template":{}}}' },
      managedFields: [{ manager: "kubectl", operation: "Apply" }],
      ownerReferences: [{ kind: "Something", name: "owner" }],
    },
    spec: {
      replicas: 1,
      template: { spec: { containers: [{ name: "manager", image: "registry/manager:v1", args: ["--flag"] }] } },
    },
    status: {
      observedGeneration: 2,
      replicas: 1,
      updatedReplicas: 1,
      readyReplicas: 1,
      availableReplicas: 1,
      unavailableReplicas: 1,
      terminatingReplicas: 1,
      conditions: [
        {
          type: "Available",
          status: "True",
          reason: "MinimumReplicasAvailable",
          message: "Deployment has minimum availability.",
          lastTransitionTime: "2026-11-30T10:00:00Z",
          lastUpdateTime: "2026-11-30T10:00:00Z",
        },
        { type: "Progressing", status: "True", reason: "NewReplicaSetAvailable" },
        { type: "ReplicaFailure", status: "False", reason: "Created" },
      ],
    },
  };

  it("keeps its identity, its labels, its Available and the counts of its replicas, and nothing else", () => {
    const object = new ProviderDeployment(applied as never);

    expect({ ...object, spec: object.spec }).toEqual({
      apiVersion: "apps/v1",
      kind: "Deployment",
      metadata: {
        name: "capi-controller-manager",
        namespace: "capi-system",
        uid: "uid-capi",
        resourceVersion: "7",
        selfLink: "/apis/apps/v1/namespaces/capi-system/deployments/capi-controller-manager",
        labels: { "cluster.x-k8s.io/provider": "cluster-api", control: "manager" },
      },
      spec: undefined,
      status: {
        replicas: 1,
        updatedReplicas: 1,
        readyReplicas: 1,
        availableReplicas: 1,
        unavailableReplicas: 1,
        terminatingReplicas: 1,
        conditions: [
          {
            type: "Available",
            status: "True",
            reason: "MinimumReplicasAvailable",
            lastTransitionTime: "2026-11-30T10:00:00Z",
          },
        ],
      },
    });
    expect(JSON.stringify(object)).not.toContain("template");
    expect(JSON.stringify(object)).not.toContain("last-applied-configuration");
    expect(JSON.stringify(object)).not.toContain("managedFields");
  });

  it("keeps no status for a Deployment that has none yet", () => {
    const { status: _status, ...created } = applied;
    const object = new ProviderDeployment(created as never);

    expect(object.status).toBeUndefined();
    expect(object.getName()).toBe("capi-controller-manager");
  });

  it("is a kind of apps/v1 with no `crd`, so that nothing registers it and it is in no `customResources`", () => {
    expect([ProviderDeployment.kind, ProviderDeployment.namespaced, ProviderDeployment.apiBase]).toEqual([
      "Deployment",
      true,
      "/apis/apps/v1/deployments",
    ]);
    expect(Object.hasOwn(ProviderDeployment, "crd")).toBe(false);
    expect(CONTEXT_MODELS).not.toContain(ProviderDeployment as never);
  });
});

describe("the model of the `Provider` of clusterctl (SPEC-0006, P3, C2)", () => {
  // An entry of the inventory as `clusterctl` writes it: its fields beside its metadata, and no status.
  const entry = {
    apiVersion: "clusterctl.cluster.x-k8s.io/v1alpha3",
    kind: "Provider",
    metadata: {
      name: "bootstrap-kubeadm",
      namespace: "capi-kubeadm-bootstrap-system",
      uid: "uid-inventory",
      resourceVersion: "7",
      selfLink:
        "/apis/clusterctl.cluster.x-k8s.io/v1alpha3/namespaces/capi-kubeadm-bootstrap-system/providers/bootstrap-kubeadm",
      labels: { "cluster.x-k8s.io/provider": "bootstrap-kubeadm", "clusterctl.cluster.x-k8s.io/core": "inventory" },
    },
    providerName: "kubeadm",
    type: "BootstrapProvider",
    version: "v1.14.4",
    watchedNamespace: "team-a",
  };

  it("is the kind of the inventory at clusterctl.cluster.x-k8s.io/v1alpha3, its one version, namespaced", () => {
    expect([ClusterctlProvider.kind, ClusterctlProvider.namespaced, ClusterctlProvider.apiBase]).toEqual([
      "Provider",
      true,
      "/apis/clusterctl.cluster.x-k8s.io/v1alpha3/providers",
    ]);
    expect(ClusterctlProvider.crd).toEqual({
      apiVersions: ["clusterctl.cluster.x-k8s.io/v1alpha3"],
      plural: "providers",
      singular: "provider",
    });
  });

  it("types the name, the type, the version and the watched namespace of the provider, which stand beside the metadata, as the host keeps them (SPEC-0016, P1)", () => {
    const provider = new ClusterctlProvider(entry as never);
    const fields: Required<InventoryFields> = {
      providerName: "kubeadm",
      type: "BootstrapProvider",
      version: "v1.14.4",
      watchedNamespace: "team-a",
    };

    expect({
      providerName: provider.providerName,
      type: provider.type,
      version: provider.version,
      watchedNamespace: provider.watchedNamespace,
    }).toEqual(fields);
    expect(provider.getNs()).toBe("capi-kubeadm-bootstrap-system");
  });

  it("fits the input of the part of the providers, which gives its row the version, the type and the namespace of its entry, and keeps the entry (P10; SPEC-0016, P1, P2)", () => {
    const provider = new ClusterctlProvider(entry as never);
    const inventory: ProviderSource = {
      kind: "Provider",
      noun: "Provider objects of clusterctl",
      resource: "providers",
      group: "clusterctl.cluster.x-k8s.io",
      feeds: "inventory",
      key: "inventory",
      state: "read",
      items: [provider],
      cover: { over: "cluster" },
      failures: [],
      notFollowed: false,
      readAt: 1,
    };
    const [row] = providerRows({
      definitions: { state: "read", items: [] },
      providers: { sources: [], inventory },
      controllers: { state: "given", record: {} },
      clusters: [],
      machines: [],
    });

    expect([row?.label, row?.type, row?.version, row?.namespace]).toEqual([
      "bootstrap-kubeadm",
      "BootstrapProvider",
      { state: "inventory", versions: ["v1.14.4"] },
      { state: "known", namespaces: ["capi-kubeadm-bootstrap-system"], inventory: [] },
    ]);
    expect(row?.inventory.map((each) => [each.name, each.watchedNamespace])).toEqual([["bootstrap-kubeadm", "team-a"]]);
  });

  it("is no model of the context, of the operator or of the tree, which the views read for other ends", () => {
    expect(CONTEXT_MODELS).not.toContain(ClusterctlProvider as never);
    expect(OPERATOR_MODELS).not.toContain(ClusterctlProvider as never);
    expect(TREE_MODELS).not.toContain(ClusterctlProvider as never);
  });
});
