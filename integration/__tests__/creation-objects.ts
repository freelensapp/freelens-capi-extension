/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the form that creates a Cluster start from (SPEC-0024, "In Freelens, on the definitions", "With the
// real project"): the ClusterClass `creation-class`, with a variable for each row of the table "The variables", what the
// steps type in each of them, and the bodies that they expect, written by hand and never taken from the code under test.
// Pure, with its unit cases in `test/creation-objects.test.ts`. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.
//
// The class is no fixture set: a folder of `integration/fixtures/` joins every set and changes what the other sessions
// count (SPEC-0024, "Notes and deviations"). It is applied with `applyObjects` in a namespace of its own.

import { CAPTURE_TIME, shiftTime } from "../../e2e/scripts/fixtures.mts";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

/** The namespace of the objects: one of the scripts, which `applyObjects` and `removeObjects` accept. */
export const CREATION_NAMESPACE = "freelens-capi-creation";
export const CREATION_CLASS = "creation-class";
/** Its ClusterResourceSet, whose box adds this label (SPEC-0024, "The form"). */
export const CREATION_SET = "creation-add-ons";
export const CREATION_SET_LABELS: Readonly<Record<string, string>> = { "add-ons": "creation" };

/** The patch of the class that defines a variable of its status alone (F10), and that variable. */
export const CREATION_PATCH = "node-labels";
export const PATCH_VARIABLE = "nodeLabel";

// The fields of an object of the cluster, of any kind, as `kubectl` prints it.
type Fields = Record<string, any>;
type Named = Readonly<Record<string, unknown>> & { readonly name: string };

const CORE = "cluster.x-k8s.io/v1beta2";

// A schema in the place that the class gives it.
function variable(name: string, required: boolean, openAPIV3Schema: Readonly<Record<string, unknown>>): Named {
  return { name, required, schema: { openAPIV3Schema } };
}

// One for each row of the table "The variables", in the order of the class. The limits are whole numbers, as the type of
// the project has them (cluster-api-v1.15.1:api/core/v1beta2/clusterclass_types.go:1090-1107). Three have a default at
// their top, so a create that leaves one out is Unchecked where no webhook adds it (P10): the steps write each of them,
// but where that is what they look at.
const VARIABLES: readonly Named[] = [
  variable("region", true, {
    type: "string",
    description: "Where the machines run.",
    example: "eu-west",
    enum: ["eu-west", "eu-north", "us-east"],
  }),
  variable("maxPods", false, {
    type: "integer",
    description: "The most pods of a node.",
    default: 110,
    minimum: 10,
    maximum: 250,
  }),
  variable("tier", true, {
    type: "string",
    description: "The tier of support, free text.",
    default: "standard",
    maxLength: 40,
  }),
  variable("cpuRatio", false, { type: "number", description: "Virtual CPUs for each one.", minimum: 1, maximum: 4 }),
  variable("debug", false, { type: "boolean", description: "Verbose logs on the nodes." }),
  variable("network", false, {
    type: "object",
    description: "The network of the nodes.",
    required: ["cidr"],
    properties: {
      cidr: { type: "string", format: "cidr", description: "The range of the nodes." },
      mtu: { type: "integer", default: 1500, minimum: 576, maximum: 9000 },
    },
  }),
  variable("zones", false, {
    type: "array",
    description: "The zones, in the order in which they are filled.",
    items: { type: "string", minLength: 2 },
    minItems: 1,
    maxItems: 3,
  }),
  variable("tags", false, {
    type: "object",
    description: "Tags of the machines.",
    additionalProperties: { type: "string" },
  }),
  variable("window", false, {
    type: "object",
    description: "The hours of the maintenance.",
    required: ["start", "end"],
    properties: {
      start: { type: "integer", minimum: 0, maximum: 23 },
      end: { type: "integer", minimum: 0, maximum: 23 },
    },
    "x-kubernetes-validations": [
      { rule: "self.start < self.end", message: "start must be before end", fieldPath: ".end" },
    ],
  }),
  variable("mirror", false, {
    type: "object",
    description: "A mirror of the images.",
    properties: {
      endpoint: { type: "object", properties: { host: { type: "string" }, port: { type: "integer" } } },
    },
  }),
  variable("notes", false, { type: "string", description: "Left empty by every step." }),
];

const NODE_LABEL = { type: "string", description: "A label of every node.", maxLength: 63 };

/** The entries of the spec of the class that define its variables, which R1 adds to a copy of the class of the environment. */
export function creationVariables(): readonly Readonly<Record<string, unknown>>[] {
  return structuredClone(VARIABLES);
}

/** The status of a class that the project reconciled at this generation, its variables sorted by name (F9, F10). */
export function readyStatusOf(
  { variables = [] }: { readonly variables?: readonly Fields[] },
  generation: number,
  fromPatches: readonly Fields[] = [],
): Fields {
  const condition = (type: string, status: "True" | "False", reason: string) => ({
    lastTransitionTime: shiftTime(CAPTURE_TIME, -60),
    message: "",
    observedGeneration: generation,
    reason,
    status,
    type,
  });

  return {
    conditions: [
      condition("RefVersionsUpToDate", "True", "RefVersionsUpToDate"),
      condition("VariablesReady", "True", "VariablesReady"),
      condition("Paused", "False", "NotPaused"),
    ],
    observedGeneration: generation,
    variables: [
      ...variables.map(({ name, required, schema }) => ({ name, from: "inline", required: required ?? false, schema })),
      ...fromPatches,
    ]
      .sort((one, other) => (one.name < other.name ? -1 : 1))
      .map(({ name, ...definition }: Fields) => ({ definitions: [definition], definitionsConflict: false, name })),
  };
}

function metadataOf(name: string) {
  return { creationTimestamp: shiftTime(CAPTURE_TIME, -120), name, namespace: CREATION_NAMESPACE };
}

const template = (group: string, kind: string, name: string) => ({
  templateRef: { apiVersion: `${group}.cluster.x-k8s.io/v1beta2`, kind, name },
});

const MACHINES = "creation-machines";

function templateObject(group: string, kind: string, name: string, spec: Fields): KubeObject {
  return {
    apiVersion: `${group}.cluster.x-k8s.io/v1beta2`,
    kind,
    metadata: {
      ...metadataOf(name),
      ownerReferences: [{ apiVersion: CORE, kind: "ClusterClass", name: CREATION_CLASS }],
    },
    spec: { template: { spec } },
  } as KubeObject;
}

/** The class, its templates and its ClusterResourceSet, with a status as the project writes it. */
export function creationObjects(): readonly KubeObject[] {
  const infrastructure = template("infrastructure", "DevMachineTemplate", MACHINES);
  const spec = {
    infrastructure: template("infrastructure", "DevClusterTemplate", "creation-cluster"),
    controlPlane: {
      ...template("controlplane", "KubeadmControlPlaneTemplate", "creation-control-plane"),
      machineInfrastructure: infrastructure,
    },
    workers: {
      machineDeployments: [
        {
          class: "default-worker",
          bootstrap: template("bootstrap", "KubeadmConfigTemplate", "creation-workers"),
          infrastructure,
        },
      ],
    },
    patches: [
      {
        name: CREATION_PATCH,
        description: "Labels the nodes, with a variable of its own.",
        external: {
          discoverVariablesExtension: "discover-variables.creation",
          generatePatchesExtension: "generate-patches.creation",
        },
      },
    ],
    variables: creationVariables(),
  };

  return [
    {
      apiVersion: CORE,
      kind: "ClusterClass",
      metadata: metadataOf(CREATION_CLASS),
      spec,
      status: readyStatusOf(spec as unknown as { variables: Fields[] }, 1, [
        { name: PATCH_VARIABLE, from: CREATION_PATCH, required: false, schema: { openAPIV3Schema: NODE_LABEL } },
      ]),
    } as KubeObject,
    templateObject("infrastructure", "DevClusterTemplate", "creation-cluster", {
      backend: { docker: { loadBalancer: {} } },
    }),
    templateObject("infrastructure", "DevMachineTemplate", MACHINES, {
      backend: { docker: { customImage: "kindest/node:v1.36.1" } },
    }),
    templateObject("controlplane", "KubeadmControlPlaneTemplate", "creation-control-plane", {
      kubeadmConfigSpec: { clusterConfiguration: { apiServer: { certSANs: ["localhost"] } } },
    }),
    templateObject("bootstrap", "KubeadmConfigTemplate", "creation-workers", {
      joinConfiguration: { nodeRegistration: { criSocket: "unix:///run/containerd/containerd.sock" } },
    }),
    {
      apiVersion: "addons.cluster.x-k8s.io/v1beta2",
      kind: "ClusterResourceSet",
      metadata: metadataOf(CREATION_SET),
      spec: {
        clusterSelector: { matchLabels: { ...CREATION_SET_LABELS } },
        resources: [{ kind: "ConfigMap", name: "creation-network" }],
      },
    } as KubeObject,
  ];
}

/** A copy of a class that a cluster has, under another name of its namespace, with the variables of `creation-class` (R1). */
export function classWithVariables(from: KubeObject, name: string): KubeObject {
  const spec = structuredClone(from.spec ?? {}) as Fields;

  return {
    apiVersion: from.apiVersion,
    kind: from.kind,
    metadata: { name, namespace: from.metadata.namespace },
    spec: { ...spec, variables: [...(spec.variables ?? []), ...creationVariables()] },
  } as KubeObject;
}

// What the steps type

/** The version that the steps type: no Cluster of the namespace has one that the form could fill. */
export const TYPED_VERSION = "v1.36.1";
/** A value that is typed for one variable and stands nowhere else, which P13 is held against. */
export const TYPED_ALONE = "typed in the form alone";

/** The variables of a create that passes on the definitions: the required one, and those with a default at their top. */
export const LEAST_VALUES: readonly Named[] = [
  { name: "region", value: "eu-west" },
  { name: "maxPods", value: 50 },
  { name: "tier", value: "gold" },
];

/** Every variable but `notes`, each as its field gives it, in the order of the class, that of the patch last (D2). */
export const FILLED_VALUES: readonly Named[] = [
  ...LEAST_VALUES,
  { name: "cpuRatio", value: 1.5 },
  { name: "debug", value: false },
  // Its `mtu` is left empty, and so not sent: the class then gives it 1500 (P6).
  { name: "network", value: { cidr: "10.1.0.0/16" } },
  { name: "zones", value: ["a1", "b2"] },
  { name: "tags", value: { team: "red" } },
  { name: "window", value: { start: 1, end: 5 } },
  { name: "mirror", value: { endpoint: { host: "mirror.example.com", port: 5000 } } },
  { name: PATCH_VARIABLE, value: "gpu" },
];

/** A value that the project refuses for a variable, as JSON, with the member that the refusal names (T2; R1). */
export interface WrongValue {
  readonly variable: string;
  readonly json: string;
  /** Where the refusal goes when the variable is drawn as fields. */
  readonly member?: string;
}

/** One for each variable of the spec of the class. */
export const WRONG_VALUES: readonly WrongValue[] = [
  { variable: "region", json: '"mars"' },
  { variable: "maxPods", json: "500" },
  { variable: "tier", json: "5" },
  { variable: "cpuRatio", json: "9" },
  { variable: "debug", json: '"true"' },
  { variable: "network", json: '{"cidr":"hello"}', member: "cidr" },
  { variable: "zones", json: "[]" },
  { variable: "tags", json: '{"team":3}' },
  { variable: "window", json: '{"start":9,"end":5}', member: "end" },
  { variable: "mirror", json: '{"endpoint":{"host":"a","port":"b"}}' },
  { variable: "notes", json: "7" },
];

/** What differs from the body of a create that types the name, the version and the least variables alone. */
export interface BodyOf {
  readonly name: string;
  readonly namespace?: string;
  readonly clusterClass?: string;
  readonly labels?: Readonly<Record<string, string>>;
  readonly values?: readonly Named[];
}

/** The body that a step expects, whole: the three Machines of a kubeadm control plane and one worker, as the form fills them. */
export function bodyOf({
  name,
  namespace = CREATION_NAMESPACE,
  clusterClass = CREATION_CLASS,
  labels,
  values = LEAST_VALUES,
}: BodyOf): Record<string, unknown> {
  return {
    apiVersion: CORE,
    kind: "Cluster",
    metadata: { name, namespace, ...(labels === undefined ? {} : { labels }) },
    spec: {
      topology: {
        classRef: { name: clusterClass },
        version: TYPED_VERSION,
        controlPlane: { replicas: 3 },
        workers: { machineDeployments: [{ class: "default-worker", name: "md-0", replicas: 1 }] },
        variables: values,
      },
    },
  };
}

// The policy of D4

/** The policy of the steps and its binding, which are of the whole cluster and have one name. */
export const CREATION_POLICY = "freelens-capi-creation-region";
/** The one region that it refuses: an entry of the enum, so that the form takes it. */
export const POLICY_REGION = "eu-north";
export const CREATION_POLICY_WORDS = "The north is closed by the test of the creation.";

/** The policy that refuses a Cluster in that region, and its binding to the namespace of the steps alone. */
export function creationPolicyObjects(): KubeObject[] {
  const variables = "object.spec.topology.variables";

  return [
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicy",
      metadata: { name: CREATION_POLICY },
      spec: {
        failurePolicy: "Fail",
        matchConstraints: {
          resourceRules: [
            {
              apiGroups: ["cluster.x-k8s.io"],
              apiVersions: ["v1beta2"],
              operations: ["CREATE"],
              resources: ["clusters"],
            },
          ],
        },
        validations: [
          {
            expression: `!has(object.spec.topology) || !has(${variables}) || !${variables}.exists(each, each.name == 'region' && each.value == '${POLICY_REGION}')`,
            message: CREATION_POLICY_WORDS,
          },
        ],
      },
    },
    {
      apiVersion: "admissionregistration.k8s.io/v1",
      kind: "ValidatingAdmissionPolicyBinding",
      metadata: { name: CREATION_POLICY },
      spec: {
        policyName: CREATION_POLICY,
        validationActions: ["Deny"],
        matchResources: { namespaceSelector: { matchLabels: { "kubernetes.io/metadata.name": CREATION_NAMESPACE } } },
      },
    },
  ] as KubeObject[];
}
