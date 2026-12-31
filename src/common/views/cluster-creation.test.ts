import { describe, expect, it } from "vitest";
import {
  addedWorkerOf,
  classChoicesOf,
  classOf,
  clusterBodyOf,
  elementIdOf,
  FIELD,
  fieldPathsOf,
  filledOf,
  hintsOf,
  labelsOf,
  notReadyWordsOf,
  placeCauses,
  problemsOf,
  refusalLinesOf,
  setChoicesOf,
  thenLinesOf,
  unreadLinesOf,
  workerClassesOf,
} from "./cluster-creation";
import { NOT_SET, variableFieldsOf } from "./variable-schemas";

import type { KubeObjectData } from "../status/index";
import type { ClassAddress, CreationFacts, CreationInput, CreationRead, WorkerInput } from "./cluster-creation";
import type { VariableInput } from "./variable-schemas";

// What the form that creates a Cluster computes (SPEC-0024, U1): what fills each field, what the form refuses, the body
// whole, the path of each field and the place of each refusal, on objects made here and on the causes that a real
// project answered.

const KUBEADM = {
  apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
  kind: "KubeadmControlPlaneTemplate",
  name: "cp",
};
const OTHER = { apiVersion: "controlplane.dev.example/v1alpha1", kind: "ExampleControlPlaneTemplate", name: "cp" };
const MIN = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size";
const MAX = "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size";
const CLASS: ClassAddress = { namespace: "default", name: "quick-start" };

interface ClassOptions {
  readonly namespace?: string;
  readonly name?: string;
  readonly spec?: object;
  readonly metadata?: object;
  readonly status?: object;
}

const REGION = { type: "string", enum: ["eu-west", "us-east"] };
const NETWORK = {
  type: "object",
  required: ["cidr"],
  properties: { cidr: { type: "string" }, mtu: { type: "integer", default: 1500 } },
};

function variable(name: string, required: boolean, openAPIV3Schema: object) {
  return { name, definitions: [{ from: "inline", required, schema: { openAPIV3Schema } }] };
}

function classWith({ namespace, name, spec, metadata, status }: ClassOptions = {}): KubeObjectData {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "ClusterClass",
    metadata: { namespace: namespace ?? "default", name: name ?? "quick-start", generation: 2, ...metadata },
    spec: {
      controlPlane: { templateRef: KUBEADM },
      workers: { machineDeployments: [{ class: "default-worker" }], machinePools: [{ class: "default-pool" }] },
      ...spec,
    },
    status: { observedGeneration: 2, conditions: [{ type: "VariablesReady", status: "True" }], ...status },
  } as KubeObjectData;
}

const NOT_READY = { conditions: [{ type: "VariablesReady", status: "False", message: "two definitions of region." }] };

function clusterOf(name: string, namespace = "default", version = "v1.35.0", classRef: object = { name: CLASS.name }) {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name, namespace },
    spec: { topology: { classRef, version } },
  } as KubeObjectData;
}

function setOf(name: string, clusterSelector?: unknown): KubeObjectData {
  return {
    kind: "ClusterResourceSet",
    metadata: { name, namespace: "default" },
    spec: { clusterSelector },
  } as KubeObjectData;
}

const read = (items: readonly KubeObjectData[] = [], changes: Partial<CreationRead> = {}): CreationRead => ({
  items,
  isLoading: false,
  unread: [],
  ...changes,
});

function factsOf(changes: Partial<CreationFacts> = {}): CreationFacts {
  return {
    opened: { clusterClass: CLASS },
    clusterClasses: read([classWith()]),
    clusters: read(),
    clusterResourceSets: read(),
    ...changes,
  };
}

const withClass = (options: ClassOptions, changes: Partial<CreationFacts> = {}) =>
  factsOf({ clusterClasses: read([classWith(options)]), ...changes });

/** The class of the cases on the variables: one that is required, an object with members, and a name that begins another. */
const VARIED = {
  status: {
    variables: [
      variable("network", false, NETWORK),
      variable("region", true, REGION),
      variable("region2", false, { type: "string" }),
    ],
  },
  spec: { kubernetesVersions: ["v1.35.2", "v1.36.1"] },
};

const inputOf = (changes: Partial<VariableInput>): VariableInput => ({ ...NOT_SET, ...changes });

/** The body, the problems and the rest for what was typed, as the form asks for them. */
function formOf(input: CreationInput, facts: CreationFacts) {
  const filled = filledOf(input, facts);
  const clusterClass = classOf(facts, filled.classRef);
  const fields = clusterClass === undefined ? [] : variableFieldsOf(clusterClass);

  return {
    filled,
    fields,
    body: clusterBodyOf(filled, facts, fields),
    problems: problemsOf(filled, facts, fields),
    paths: fieldPathsOf(filled, fields),
    labels: labelsOf(filled, fields),
    hints: hintsOf(filled, facts),
  };
}

const row = (changes: Partial<WorkerInput>): WorkerInput => ({
  id: 0,
  kind: "MachineDeployment",
  class: "default-worker",
  name: "md-0",
  replicas: "1",
  ...changes,
});

/** The words at the fields, without those that a case has no name for: the one form that is right but for its input. */
function wordsOf(input: CreationInput, facts = withClass({ spec: { kubernetesVersions: ["v1.36.1"] } })) {
  return formOf({ name: "demo", ...input }, facts).problems.map(({ field, words, isMissing }) => [
    field,
    words,
    ...(isMissing ? ["missing"] : []),
  ]);
}

const NAME_WORDS = "Small letters, digits, - and . alone, 63 at most, with a letter or a digit at both ends.";

describe("the body of the request", () => {
  it("is whole for the least form: no empty part, no member with no value", () => {
    const facts = withClass({ spec: { controlPlane: { templateRef: OTHER } } });
    const { body } = formOf({ name: "demo", version: "1.36.1", workers: [] }, facts);

    expect(body).toStrictEqual({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name: "demo", namespace: "default" },
      spec: { topology: { classRef: { name: "quick-start" }, version: "v1.36.1" } },
    });
  });

  it("is whole for the full form, each member in its order", () => {
    const facts = factsOf({
      clusterClasses: read([classWith({ namespace: "platform", ...VARIED })]),
      clusterResourceSets: read([setOf("cni", { matchLabels: { cni: "kindnet", tier: "one" } })]),
      opened: { clusterClass: { namespace: "platform", name: "quick-start" } },
    });
    const { body } = formOf(
      {
        name: "demo",
        namespace: "default",
        controlPlane: "1",
        workers: [
          row({}),
          row({ id: 1, kind: "MachinePool", class: "default-pool", name: "mp-0", replicas: "" }),
          row({ id: 2, name: "md-1", replicas: "0" }),
        ],
        variableInputs: new Map([["region", inputOf({ form: "choice", text: '"us-east"' })]]),
        sets: ["cni"],
        labels: [
          { id: 0, key: "tier", value: "two" },
          { id: 1, key: "", value: "" },
          { id: 2, key: "empty", value: "" },
        ],
        pods: "10.0.0.0/16, fd00::/48",
        services: "10.96.0.0/12",
        serviceDomain: "cluster.local",
      },
      facts,
    );

    expect(body).toStrictEqual({
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name: "demo", namespace: "default", labels: { cni: "kindnet", tier: "two", empty: "" } },
      spec: {
        clusterNetwork: {
          pods: { cidrBlocks: ["10.0.0.0/16", "fd00::/48"] },
          services: { cidrBlocks: ["10.96.0.0/12"] },
          serviceDomain: "cluster.local",
        },
        topology: {
          classRef: { name: "quick-start", namespace: "platform" },
          version: "v1.36.1",
          controlPlane: { replicas: 1 },
          workers: {
            machineDeployments: [
              { class: "default-worker", name: "md-0", replicas: 1 },
              { class: "default-worker", name: "md-1", replicas: 0 },
            ],
            machinePools: [{ class: "default-pool", name: "mp-0" }],
          },
          variables: [{ name: "region", value: "us-east" }],
        },
      },
    });
    expect([body, body.metadata, body.spec, body.spec.topology].map((part) => Object.keys(part))).toEqual([
      ["apiVersion", "kind", "metadata", "spec"],
      ["name", "namespace", "labels"],
      ["clusterNetwork", "topology"],
      ["classRef", "version", "controlPlane", "workers", "variables"],
    ]);
  });

  it("leaves out, for the pane, what is still to fill in and a number that is none", () => {
    const { body } = formOf({ controlPlane: "x", workers: [row({ class: "gone", replicas: "-1" })] }, factsOf());

    expect(body.metadata).toStrictEqual({ namespace: "default" });
    expect(body.spec).toStrictEqual({
      topology: { classRef: { name: "quick-start" }, workers: { machineDeployments: [{ name: "md-0" }] } },
    });
    expect(formOf({}, factsOf({ clusterClasses: read() })).body.spec).toStrictEqual({ topology: {} });
  });

  it("keeps a suffix of the version, and gives it the v that it has not", () => {
    const versionOf = (version: string) => formOf({ version }, factsOf()).body.spec.topology.version;

    expect(["1.36.1-rc.1", "v1.36.1+k3s1"].map(versionOf)).toEqual(["v1.36.1-rc.1", "v1.36.1+k3s1"]);
  });
});

describe("what fills the form", () => {
  it("leaves the name empty and takes the class and the namespace that it was opened from", () => {
    const { filled } = formOf({}, withClass({}, { opened: { clusterClass: CLASS, namespace: "other" } }));

    expect(filled).toMatchObject({ name: "", namespace: "default", classRef: CLASS, sets: [], labels: [] });
    expect([filled.pods, filled.services, filled.serviceDomain]).toEqual(["", "", ""]);
  });

  it("takes the namespace of the page, and the only class of it that is ready", () => {
    const opened = { namespace: "default" };
    const classes = [
      classWith(),
      classWith({ name: "not-ready", status: NOT_READY }),
      classWith({ name: "deleting", metadata: { deletionTimestamp: "2026-01-01T00:00:00Z" } }),
      classWith({ namespace: "platform", name: "elsewhere" }),
    ];

    expect(filledOf({}, factsOf({ opened, clusterClasses: read(classes) }))).toMatchObject({
      namespace: "default",
      classRef: CLASS,
    });
    expect(
      filledOf({}, factsOf({ opened, clusterClasses: read([...classes, classWith({ name: "second" })]) })).classRef,
    ).toBeUndefined();
    expect(filledOf({}, factsOf({ opened: {} }))).toMatchObject({ namespace: "" });
    expect(filledOf({}, factsOf({ opened: {} })).classRef).toBeUndefined();
  });

  it("empties the class that is gone, and does not take another in its place", () => {
    const facts = factsOf({ clusterClasses: read([classWith({ name: "other" })]) });

    expect(filledOf({}, facts).classRef).toBeUndefined();
    expect(filledOf({ classRef: CLASS }, { ...facts, opened: { namespace: "default" } }).classRef).toBeUndefined();
  });

  it("takes the last version of the class, else the newest that a Cluster of it asks for, else none", () => {
    const clusters = read([
      clusterOf("one", "default", "v1.9.3"),
      clusterOf("two", "team", "v1.36.0", { name: "quick-start", namespace: "default" }),
      clusterOf("no-version", "default", "latest"),
      clusterOf("other-class", "default", "v1.38.0", { name: "other" }),
      // A class of the same name, in the namespace of this Cluster.
      clusterOf("elsewhere", "team", "v1.37.0"),
    ]);
    const listed = withClass({ spec: { kubernetesVersions: ["v1.34.0", "v1.35.1"] } }, { clusters });

    expect(filledOf({}, listed).version).toBe("v1.35.1");
    expect(filledOf({}, factsOf({ clusters })).version).toBe("v1.36.0");
    expect(filledOf({}, factsOf()).version).toBe("");
    // Typed, it stays, also off the list.
    expect(filledOf({ version: "v1.30.0" }, listed).version).toBe("v1.30.0");
  });

  it("asks for three Machines of a kubeadm control plane, and for no number of another provider", () => {
    const planeOf = (controlPlane: object) => filledOf({}, withClass({ spec: { controlPlane } })).controlPlane;

    expect(planeOf({ templateRef: KUBEADM })).toBe("3");
    expect(planeOf({ template: { apiVersion: KUBEADM.apiVersion, kind: KUBEADM.kind } })).toBe("3");
    expect(planeOf({ templateRef: OTHER })).toBe("");
    expect(filledOf({}, factsOf({ clusterClasses: read() })).controlPlane).toBe("");
    expect(filledOf({ controlPlane: "" }, factsOf()).controlPlane).toBe("");
  });

  it("gives one row of workers: of the MachineDeployments, else of the MachinePools, else none", () => {
    const rowsOf = (workers: object) => filledOf({}, withClass({ spec: { workers } })).workers;
    const machinePools = [{ class: "default-pool" }];

    expect(filledOf({}, factsOf()).workers).toEqual([row({})]);
    expect(rowsOf({ machinePools })).toEqual([row({ kind: "MachinePool", class: "default-pool", name: "mp-0" })]);
    expect(rowsOf({})).toEqual([]);
    expect(rowsOf({ machineDeployments: [{ class: "w", metadata: { annotations: { [MIN]: "1" } } }] })).toEqual([
      row({ class: "w", replicas: "" }),
    ]);
  });

  it("keeps what was typed when the class changes, and fills the rest again", () => {
    const classes = read([
      classWith({ spec: { kubernetesVersions: ["v1.35.0"] } }),
      classWith({
        name: "other",
        spec: {
          kubernetesVersions: ["v1.36.0"],
          controlPlane: { templateRef: OTHER },
          workers: {
            machineDeployments: [{ class: "auto", metadata: { annotations: { [MAX]: "5" } } }, { class: "big" }],
          },
        },
      }),
    ]);
    const facts = factsOf({ clusterClasses: classes });
    const classRef = { namespace: "default", name: "other" };
    const typed = {
      name: "demo",
      workers: [
        row({ replicas: "7" }),
        row({ id: 1, name: "a", class: "auto", replicas: "4" }),
        row({ id: 2, class: "big" }),
      ],
      classRef,
    };

    expect(filledOf({ name: "demo" }, facts)).toMatchObject({ version: "v1.35.0", controlPlane: "3" });
    expect(filledOf({ name: "demo", classRef }, facts)).toMatchObject({
      name: "demo",
      version: "v1.36.0",
      controlPlane: "",
      workers: [row({ class: "auto", replicas: "" })],
    });
    // The row whose class is gone is to choose again; an autoscaler has the number of another.
    expect(filledOf(typed, facts).workers).toEqual([
      row({ class: "", replicas: "7" }),
      row({ id: 1, name: "a", class: "auto", replicas: "" }),
      row({ id: 2, class: "big" }),
    ]);
  });

  it("keeps what was typed when the namespace changes, but for the box of a set that is not there", () => {
    const facts = factsOf({
      clusterResourceSets: read([setOf("cni", { matchLabels: { cni: "x" } }), setOf("all", {})]),
    });

    expect(filledOf({ namespace: "team", version: "v1.1.1", sets: ["cni", "gone", "all"] }, facts)).toMatchObject({
      namespace: "team",
      version: "v1.1.1",
      classRef: CLASS,
      sets: ["cni"],
    });
  });
});

describe("the choices", () => {
  it("are the classes of the namespace first, then the others, with those that are not ready", () => {
    const facts = factsOf({
      clusterClasses: read([
        classWith({ namespace: "alpha", name: "z" }),
        classWith({ name: "two", status: { observedGeneration: 1 } }),
        classWith({ name: "one", metadata: { deletionTimestamp: "2026-01-01T00:00:00Z" } }),
        classWith({ name: "three" }),
      ]),
    });

    expect(classChoicesOf(facts, "default")).toEqual([
      { address: { namespace: "default", name: "one" }, isReady: false, isOfNamespace: true },
      { address: { namespace: "default", name: "three" }, isReady: true, isOfNamespace: true },
      { address: { namespace: "default", name: "two" }, isReady: false, isOfNamespace: true },
      { address: { namespace: "alpha", name: "z" }, isReady: true, isOfNamespace: false },
    ]);
  });

  it("are the classes of workers by their kind, with the bounds of an autoscaler", () => {
    const clusterClass = classWith({
      spec: {
        workers: {
          machinePools: [{ class: "pool", metadata: { annotations: { [MAX]: "3" } } }],
          machineDeployments: [{ class: "one", metadata: { annotations: { other: "1" } } }, { class: "two" }],
        },
      },
    });

    expect(workerClassesOf(clusterClass)).toEqual([
      { kind: "MachineDeployment", class: "one", isAutoscaled: false },
      { kind: "MachineDeployment", class: "two", isAutoscaled: false },
      { kind: "MachinePool", class: "pool", isAutoscaled: true },
    ]);
    expect(workerClassesOf(undefined)).toEqual([]);
  });

  it("give a new row a name and an id that no other has", () => {
    const rows = [row({ id: 4 }), row({ id: 2, name: "md-2" }), row({ id: 3, kind: "MachinePool", name: "md-1" })];

    expect(addedWorkerOf({ kind: "MachineDeployment", class: "w", isAutoscaled: false }, rows)).toEqual(
      row({ id: 5, class: "w", name: "md-1" }),
    );
    expect(addedWorkerOf({ kind: "MachinePool", class: "p", isAutoscaled: true }, rows)).toEqual(
      row({ id: 5, kind: "MachinePool", class: "p", name: "mp-0", replicas: "" }),
    );
  });

  it("are a box for a set that looks for pairs alone, and the text of any other selector", () => {
    const facts = factsOf({
      clusterResourceSets: read([
        setOf("d-invalid", { matchLabels: { "not a key": "x" } }),
        setOf("c-expression", {
          matchLabels: { cni: "a" },
          matchExpressions: [{ key: "team", operator: "Exists" }],
        }),
        setOf("b-empty", {}),
        setOf("a-pairs", { matchLabels: { cni: "a", size: "s" } }),
      ]),
    });
    const choicesOf = (input: CreationInput) => setChoicesOf(facts, filledOf(input, facts));

    expect(choicesOf({})).toEqual([
      { name: "a-pairs", labels: { cni: "a", size: "s" }, selector: "cni=a, size=s", takes: false },
      { name: "b-empty", selector: "None: it selects no Cluster", takes: false },
      { name: "c-expression", selector: "cni=a, team", takes: false },
      { name: "d-invalid", selector: "Selector not valid", takes: false },
    ]);

    const takers = (input: CreationInput) =>
      choicesOf(input)
        .filter(({ takes }) => takes)
        .map(({ name }) => name);

    expect(takers({ sets: ["a-pairs"] })).toEqual(["a-pairs"]);
    expect(takers({ sets: ["a-pairs"], labels: [{ id: 0, key: "team", value: "" }] })).toEqual([
      "a-pairs",
      "c-expression",
    ]);
    // A row wins over the pair of a box.
    expect(takers({ sets: ["a-pairs"], labels: [{ id: 0, key: "cni", value: "b" }] })).toEqual([]);
  });

  it("keep the pair that two boxes share while either is on", () => {
    const facts = factsOf({
      clusterResourceSets: read([
        setOf("one", { matchLabels: { shared: "x", one: "1" } }),
        setOf("two", { matchLabels: { shared: "x" } }),
      ]),
    });

    expect(formOf({ sets: ["two"] }, facts).body.metadata.labels).toEqual({ shared: "x" });
    expect(formOf({ sets: ["one", "two"] }, facts).body.metadata.labels).toEqual({ shared: "x", one: "1" });
  });
});

describe("what the form refuses", () => {
  it("is nothing for the quick one", () => {
    expect(wordsOf({})).toEqual([]);
  });

  it("is each field that is required and empty, in the order of the fields", () => {
    const facts = factsOf({ opened: {}, clusterClasses: read() });

    expect(formOf({}, facts).problems).toEqual([
      { field: "name", label: "Name", words: "Required.", isMissing: true },
      { field: "namespace", label: "Namespace", words: "Required.", isMissing: true },
      { field: "class", label: "ClusterClass", words: "Required.", isMissing: true },
      { field: "version", label: "Kubernetes", words: "Required.", isMissing: true },
    ]);
  });

  it.each(["Demo", "de_mo", "-demo", "demo-", "demo.", "a..b", " demo", "a".repeat(64)])("is the name %j", (name) => {
    expect(wordsOf({ name })).toEqual([["name", NAME_WORDS]]);
  });

  it.each(["a", "1.trial", "a-b.c", "a".repeat(63)])("is not the name %j", (name) => {
    expect(wordsOf({ name })).toEqual([]);
  });

  it("is a name that a Cluster of the namespace has, once the Clusters were read", () => {
    const facts = (changes: Partial<CreationRead> = {}) =>
      withClass({ spec: { kubernetesVersions: ["v1.36.1"] } }, { clusters: read([clusterOf("demo")], changes) });

    expect(wordsOf({}, facts())).toEqual([["name", "A Cluster with this name exists already in default."]]);
    expect(wordsOf({ namespace: "team" }, facts())).toEqual([]);
    expect(wordsOf({ name: "demo2" }, facts())).toEqual([]);
    expect(wordsOf({}, facts({ isLoading: true }))).toEqual([]);
  });

  it.each(["latest", "v1.36", "1", "v", "V1.36.1", "v1.36.1 "])("is the version %j", (version) => {
    expect(wordsOf({ version })).toEqual([["version", "Write the whole version, such as v1.36.1."]]);
  });

  it.each(["1.36.1", "v1.36.1", "v1.36.1-rc.1", "v1.36.1+k3s1"])("is not the version %j", (version) => {
    expect(wordsOf({ version })).toEqual([]);
  });

  it.each(["-1", "1.5", "three", "1e1", " ", "2147483648"])("is the number %j", (typed) => {
    const words = "Write a whole number, 0 or more.";

    expect(wordsOf({ controlPlane: typed, workers: [row({ replicas: typed })] })).toEqual([
      ["control-plane", words],
      ["workers:0:replicas", words],
    ]);
  });

  it("is no Machine for a kubeadm control plane, and not an even number, an empty one or that of another provider", () => {
    const other = withClass({ spec: { kubernetesVersions: ["v1.36.1"], controlPlane: { templateRef: OTHER } } });

    expect(wordsOf({ controlPlane: "0" })).toEqual([
      ["control-plane", "A kubeadm control plane has at least one Machine."],
    ]);
    expect(["2", "", "2147483647"].map((controlPlane) => wordsOf({ controlPlane }))).toEqual([[], [], []]);
    expect(wordsOf({ controlPlane: "0" }, other)).toEqual([]);
    expect(wordsOf({ workers: [row({ replicas: "0" })] })).toEqual([]);
  });

  it("is a name of workers that is empty, wrong, or twice in its list, and a class that is to choose", () => {
    const words = "Each one needs a name of its own.";
    const pool = { kind: "MachinePool", class: "default-pool" } as const;

    expect(
      wordsOf({
        workers: [
          row({ id: 0 }),
          row({ id: 1, name: "" }),
          row({ id: 2, name: "MD" }),
          row({ id: 3 }),
          row({ id: 4, ...pool }),
          row({ id: 5, name: "last", class: "gone" }),
        ],
      }),
    ).toEqual([
      ["workers:1:name", words, "missing"],
      ["workers:2:name", words],
      ["workers:3:name", words],
      ["workers:5:class", "Required.", "missing"],
    ]);
  });

  it.each([
    "10.0.0.0",
    "10.0.0.0/33",
    "10.0.0/8",
    "fd00::/129",
    "10.0.0.0/8,",
    "10.0.0.0/8/8",
    "10.0.0.0/",
    "a,b",
    "::/0,::/0,::/0",
  ])("is the range %j", (typed) => {
    const words = "Write a range, such as 192.168.0.0/16.";

    expect(wordsOf({ pods: typed, services: typed })).toEqual([
      ["pods", words],
      ["services", words],
    ]);
  });

  it.each(["10.0.0.0/8", "0.0.0.0/0", "10.0.0.0/32", "fd00::/128", "10.0.0.0/16 , fd00::/48", " "])(
    "is not the range %j",
    (typed) => {
      expect(wordsOf({ pods: typed, services: typed })).toEqual([]);
    },
  );

  it("is a label that Kubernetes refuses, and not a row with nothing in it", () => {
    expect(
      wordsOf({
        labels: [
          { id: 0, key: "", value: "" },
          { id: 1, key: "a b", value: "fine" },
          { id: 2, key: "example.com/team", value: "-x" },
          { id: 3, key: "", value: "x" },
        ],
      }),
    ).toEqual([
      ["label:1:key", "Not a valid key."],
      ["label:2:value", "Not a valid value."],
      ["label:3:key", "Not a valid key.", "missing"],
    ]);
  });

  it("is the second label of a key, whatever its value, and not one beside a row with nothing in it", () => {
    expect(
      wordsOf({
        labels: [
          { id: 0, key: "team", value: "red" },
          { id: 1, key: "tier", value: "red" },
          { id: 2, key: "team", value: "red" },
          { id: 3, key: "", value: "" },
          { id: 4, key: "", value: "" },
        ],
      }),
    ).toEqual([["label:2:key", "Another label has this key."]]);
  });

  it.each([" cluster.local", "cluster.local ", " ", "Cluster.local", "cluster..local", "a_b", "a".repeat(254)])(
    "is the service domain %j",
    (serviceDomain) => {
      expect(wordsOf({ serviceDomain })).toEqual([
        ["service-domain", "Small letters, digits, - and . alone, 253 at most, a letter or a digit at both ends."],
      ]);
    },
  );

  it.each(["", "cluster.local", "k8s", "a".repeat(253)])("is not the service domain %j", (serviceDomain) => {
    expect(wordsOf({ serviceDomain })).toEqual([]);
  });

  it("is what the variables refuse, between the workers and the labels, with the names of the fields", () => {
    const { problems } = formOf(
      {
        name: "demo",
        workers: [row({ name: "" })],
        labels: [{ id: 1, key: "team", value: "-" }],
        variableInputs: new Map([["network", inputOf({ isSet: true })]]),
      },
      withClass(VARIED),
    );

    expect(problems.map(({ field, label, isMissing }) => [field, label, isMissing])).toEqual([
      ["workers:0:name", "name of a worker", true],
      [FIELD.variable("network", "cidr"), "network.cidr", true],
      [FIELD.variable("region"), "region", true],
      ["label:1:value", "value of the label team", false],
    ]);
  });
});

describe("what stands beside a field", () => {
  const hintAt = (field: string, input: CreationInput, facts = factsOf()) => formOf(input, facts).hints.get(field);

  it("says where the version comes from, and nothing over the list of the class", () => {
    const facts = factsOf({ clusters: read([clusterOf("one", "default", "v1.36.0")]) });
    const suchAs = ["Such as v1.36.1. The images of the class must exist for it."];

    expect(hintAt(FIELD.version, {}, facts)).toEqual(["The newest that a Cluster of this class has."]);
    expect(hintAt(FIELD.version, { version: "v1.35.0" }, facts)).toEqual(suchAs);
    expect(hintAt(FIELD.version, {})).toEqual(suchAs);
    expect(hintAt(FIELD.version, {}, withClass(VARIED))).toBeUndefined();
  });

  it("says what a number of the control plane means", () => {
    const other = withClass({ spec: { controlPlane: { templateRef: OTHER } } });
    const of = (facts: CreationFacts) =>
      ["", "0", "1", "2", "3", "4"].map((controlPlane) => hintAt(FIELD.controlPlane, { controlPlane }, facts)?.join());
    const even = expect.stringMatching(/^An even number is refused after the Cluster is created, unless/);

    expect(of(factsOf())).toEqual([
      "Left empty: 1.",
      undefined,
      "With 1, the loss of that Machine stops the workload cluster.",
      even,
      undefined,
      even,
    ]);
    expect(of(other)).toEqual(["Left empty: its provider decides.", ...Array(5).fill(undefined)]);
  });

  it("says who sets the number of workers with the bounds of an autoscaler", () => {
    const spec = {
      workers: { machineDeployments: [{ class: "a", metadata: { annotations: { [MIN]: "1" } } }, { class: "b" }] },
    };
    const { hints } = formOf(
      { workers: [row({ class: "a" }), row({ id: 1, name: "x", class: "b" })] },
      withClass({ spec }),
    );

    expect(hints.get(FIELD.worker(0, "replicas"))).toEqual(["An autoscaler sets it."]);
    expect(hints.has(FIELD.worker(1, "replicas"))).toBe(false);
  });

  it("says that no set takes the Cluster, once those of the namespace were read", () => {
    const sets = [setOf("cni", { matchLabels: { cni: "x" } })];
    const none = "No ClusterResourceSet takes this Cluster. Without a network add-on its Nodes do not become Ready.";
    const says = (clusterResourceSets: CreationRead, input: CreationInput = {}) =>
      hintAt(FIELD.labels, input, factsOf({ clusterResourceSets }))?.includes(none);

    expect(says(read(sets))).toBe(true);
    expect(says(read())).toBe(true);
    expect(says(read(sets), { sets: ["cni"] })).toBe(false);
    expect(says(read(sets, { isLoading: true }))).toBe(false);
    expect(says(read([], { unread: ["default"] }))).toBe(false);
    expect(says(read(), { namespace: "" })).toBe(false);
    expect(hintAt(FIELD.labels, {})?.[0]).toMatch(/^Each ClusterResourceSet applies its objects/);
  });

  describe("under the box of a set that says the contrary of what the labels do", () => {
    const labelled = (key: string, value: string) => ({ labels: [{ id: 0, key, value }] });
    const linesOf = (sets: readonly KubeObjectData[], input: CreationInput) => {
      const { hints } = formOf(input, factsOf({ clusterResourceSets: read(sets) }));

      return Object.fromEntries([...hints].filter(([field]) => field.startsWith("set:")));
    };
    const networks = [
      setOf("calico", { matchLabels: { cni: "calico" } }),
      setOf("cilium", { matchLabels: { cni: "cilium" } }),
    ];

    it("says that one that is ticked does not take the Cluster, for another box or for a row, with each pair", () => {
      expect(linesOf(networks, { sets: ["cilium", "calico"] })).toEqual({
        "set:calico": ["It does not take the Cluster: it needs cni=calico, and the Cluster has cni=cilium."],
      });
      expect(linesOf(networks, { sets: ["calico"], ...labelled("cni", "") })).toEqual({
        "set:calico": ["It does not take the Cluster: it needs cni=calico, and the Cluster has cni=."],
      });

      const both = [
        setOf("large", { matchLabels: { cni: "a", size: "l", tier: "x" } }),
        setOf("small", { matchLabels: { cni: "b", size: "s", tier: "x" } }),
      ];

      expect(linesOf(both, { sets: ["large", "small"] })).toEqual({
        "set:large": ["It does not take the Cluster: it needs cni=a, size=l, and the Cluster has cni=b, size=s."],
      });
    });

    it("says that one whose box is clear takes it too, for another box or for a row", () => {
      const sets = [
        setOf("a-net", { matchLabels: { net: "a", tier: "x" } }),
        setOf("b-net", { matchLabels: { net: "b", tier: "x" } }),
        setOf("tier", { matchLabels: { tier: "x" } }),
      ];
      const words = ["The labels of the Cluster make this set take it too."];

      expect(linesOf(sets, { sets: ["a-net"] })).toEqual({ "set:tier": words });
      expect(linesOf(sets, labelled("tier", "x"))).toEqual({ "set:tier": words });
    });

    it("says nothing where the box is right, nor of a set with no box, and refuses nothing", () => {
      const byTier = setOf("by-tier", { matchExpressions: [{ key: "cni", operator: "Exists" }] });

      expect(linesOf([...networks, byTier], {})).toEqual({});
      expect(linesOf([...networks, byTier], { sets: ["calico"] })).toEqual({});
      expect(
        formOf(
          { name: "demo", version: "v1.36.1", sets: ["calico", "cilium"] },
          factsOf({ clusterResourceSets: read(networks) }),
        ).problems,
      ).toEqual([]);
    });
  });
});

describe("what could not be read, and a class that is not ready", () => {
  it("names the namespaces", () => {
    const facts = (classes: readonly string[], sets: readonly string[] = []) =>
      factsOf({ clusterClasses: read([], { unread: classes }), clusterResourceSets: read([], { unread: sets }) });

    expect(unreadLinesOf(facts(["platform", "team"], ["default"]), "default")).toEqual([
      "The ClusterClasses of platform, team could not be read.",
      "The ClusterResourceSets of default could not be read: write the labels that your add-ons look for.",
    ]);
    expect(unreadLinesOf(facts([""]), "")).toEqual(["The ClusterClasses of every namespace could not be read."]);
    expect(unreadLinesOf(facts([], ["default"]), "team")).toEqual([]);
    expect(unreadLinesOf(facts([]), "default")).toEqual([]);
  });

  it("says why the class creates nothing", () => {
    const older = "This ClusterClass changed, and Cluster API has not read the change yet.";

    expect(notReadyWordsOf(undefined)).toBeUndefined();
    expect(notReadyWordsOf(classWith())).toBeUndefined();
    expect(notReadyWordsOf(classWith({ status: NOT_READY }))).toBe(
      "This ClusterClass is not ready: two definitions of region. A Cluster created now would have variables that nobody checked.",
    );
    expect(notReadyWordsOf(classWith({ status: NOT_READY }), (message) => `Off: ${message}`)).toBe(
      "Off: two definitions of region",
    );
    expect(notReadyWordsOf(classWith({ status: { conditions: [] } }))).toBe(older);
    expect(notReadyWordsOf(classWith({ status: { observedGeneration: 1 } }))).toBe(older);
    expect(notReadyWordsOf(classWith({ metadata: { deletionTimestamp: "2026-01-01T00:00:00Z" } }))).toBe(
      "This ClusterClass is being deleted.",
    );
  });
});

describe("where a refusal goes", () => {
  const input: CreationInput = {
    name: "demo",
    workers: [
      row({ id: 7, kind: "MachinePool", class: "default-pool", name: "mp-0" }),
      row({ id: 3 }),
      row({ id: 5, name: "" }),
    ],
  };
  const { paths, labels, filled, fields } = formOf(input, withClass(VARIED));
  const place = (field: string) => [...placeCauses([{ field, message: "no" }], paths).atFields.keys()];

  it("knows the path of each field", () => {
    expect(Object.fromEntries(paths.map(({ field, paths: each }) => [field, each]))).toEqual({
      name: ["metadata.name"],
      namespace: ["metadata.namespace"],
      class: ["spec.topology.classRef"],
      version: ["spec.topology.version"],
      "control-plane": ["spec.topology.controlPlane.replicas"],
      ...Object.fromEntries(
        [
          [3, ["machineDeployments[md-0]", "machineDeployments[0]"]] as const,
          [5, ["machineDeployments[1]"]] as const,
          [7, ["machinePools[mp-0]", "machinePools[0]"]] as const,
        ].flatMap(([id, rows]) => {
          const whole = rows.map((each) => `spec.topology.workers.${each}`);

          return [
            [`workers:${id}:name`, whole],
            [`workers:${id}:class`, whole.map((each) => `${each}.class`)],
            [`workers:${id}:replicas`, whole.map((each) => `${each}.replicas`)],
          ];
        }),
      ),
      [FIELD.variable("network")]: ["spec.topology.variables[network]"],
      [FIELD.variable("network", "cidr")]: ["spec.topology.variables[network].value.cidr"],
      [FIELD.variable("network", "mtu")]: ["spec.topology.variables[network].value.mtu"],
      [FIELD.variable("region")]: ["spec.topology.variables[region]"],
      [FIELD.variable("region2")]: ["spec.topology.variables[region2]"],
      labels: ["metadata.labels"],
      pods: ["spec.clusterNetwork.pods.cidrBlocks"],
      services: ["spec.clusterNetwork.services.cidrBlocks"],
      "service-domain": ["spec.clusterNetwork.serviceDomain"],
    });
  });

  it("is the field with the longest path that begins its own, and ends there", () => {
    expect(place("spec.topology.variables[network].value.cidr")).toEqual([FIELD.variable("network", "cidr")]);
    expect(place("spec.topology.variables[network].value.cidrs")).toEqual([FIELD.variable("network")]);
    expect(place("spec.topology.variables[network]")).toEqual([FIELD.variable("network")]);
    expect(place("spec.topology.variables[region2].value")).toEqual([FIELD.variable("region2")]);
    expect(place("spec.topology.variables[region].value.[1]")).toEqual([FIELD.variable("region")]);
    expect(place("spec.clusterNetwork.pods.cidrBlocks[0]")).toEqual(["pods"]);
    expect(place("spec.topology.classRef.namespace")).toEqual(["class"]);
    // The webhook, when it cannot read the class (core/webhooks/admission/cluster.go:306 at v1.15.1).
    expect(place("spec.topology.classRef")).toEqual(["class"]);
    expect(place("spec.topology.versions")).toEqual([]);
  });

  it("is the same row of the workers by its name and by its index in its own list", () => {
    expect(place("spec.topology.workers.machineDeployments[md-0].replicas")).toEqual(["workers:3:replicas"]);
    expect(place("spec.topology.workers.machineDeployments[0].class")).toEqual(["workers:3:class"]);
    expect(place("spec.topology.workers.machineDeployments[1]")).toEqual(["workers:5:name"]);
    expect(place("spec.topology.workers.machinePools[0].class")).toEqual(["workers:7:class"]);
    expect(place("spec.topology.workers.machineDeployments[md-0].metadata")).toEqual(["workers:3:name"]);
  });

  it("is the whole variable for one that takes JSON", () => {
    const asJson = { ...filled, variableInputs: new Map([["network", inputOf({ asJson: true })]]) };
    const { atFields } = placeCauses(
      [{ field: "spec.topology.variables[network].value.cidr", message: "no" }],
      fieldPathsOf(asJson, fields),
    );

    expect([...atFields.keys()]).toEqual([FIELD.variable("network")]);
  });

  it("places the causes that a real project answered, each once, in the order of the fields", () => {
    const notDefined = {
      field: "spec.topology.variables[ghost]",
      message: 'Invalid value: "1": variable is not defined',
    };
    const missing = (name: string) => ({
      field: "spec.topology.variables",
      message: `Required value: required variable "${name}" must be set`,
    });
    const pattern = `Invalid value: "\\"mars\\"": should match '^[a-z]+-[a-z]+$'`;
    const entries = `Unsupported value: "\\"mars\\"": supported values: "eu-west", "us-east", "us-west"`;
    const placed = placeCauses(
      [
        notDefined,
        missing("etcdImageTag"),
        missing("tier"),
        { field: "spec.topology.variables[region].value", message: pattern },
        { field: "spec.topology.variables[region].value", message: entries },
        { field: "spec.topology.variables[region].value", message: pattern },
        { field: "metadata.name", message: "too long" },
        { field: "", message: "no field" },
        notDefined,
      ],
      paths,
    );

    expect([...placed.atFields]).toEqual([
      ["name", ["too long"]],
      [FIELD.variable("region"), [pattern, entries]],
    ]);
    expect(placed.others).toEqual([
      notDefined.message,
      missing("etcdImageTag").message,
      missing("tier").message,
      "no field",
    ]);
    expect(refusalLinesOf(placed, labels)).toEqual(["2 values are refused, at Name and region.", ...placed.others]);
  });

  it("counts the fields over the buttons", () => {
    const linesOf = (...causes: readonly string[]) =>
      refusalLinesOf(
        placeCauses(
          causes.map((field) => ({ field, message: "no" })),
          paths,
        ),
        labels,
      );

    expect(linesOf()).toEqual([]);
    expect(linesOf("elsewhere")).toEqual(["no"]);
    expect(linesOf("spec.topology.workers.machineDeployments[md-0].class")).toEqual([
      "1 value is refused, at class of md-0.",
    ]);
    expect(linesOf("metadata.name", "spec.topology.version", "spec.clusterNetwork.pods")).toEqual([
      "2 values are refused, at Name and Kubernetes.",
      "no",
    ]);
    expect(linesOf("metadata.name", "spec.topology.version", "spec.topology.variables[network].value.cidr")).toEqual([
      "3 values are refused, at Name, Kubernetes and network.cidr.",
    ]);
  });
});

describe("the fields by their ids", () => {
  it("are told apart, each with the id of an element that has no blank", () => {
    const ids = [
      ...formOf({ workers: [row({})], labels: [{ id: 0, key: "", value: "" }] }, withClass(VARIED)).labels.keys(),
      FIELD.variable("a b"),
      FIELD.variable("a", "b"),
    ].map(elementIdOf);

    expect(new Set(ids).size).toBe(ids.length);
    expect(ids.filter((id) => /\s/.test(id))).toEqual([]);
  });
});

describe("what happens then", () => {
  const facts = factsOf();
  const madeBy = (input: CreationInput) => thenLinesOf(filledOf(input, facts), false)[0];

  it.each([
    ["1", ["1"], "1 control plane Machine and 1 worker Machine"],
    ["3", ["2", "3"], "3 control plane Machines and 5 worker Machines"],
    ["", ["2", ""], "its control plane and workers"],
    ["3", [], "3 control plane Machines and no worker Machines"],
  ])("counts the Machines of %j and %j", (controlPlane, workers, words) => {
    expect(madeBy({ controlPlane, workers: workers.map((replicas, id) => row({ id, replicas })) })).toBe(
      `Cluster API makes ${words} through its infrastructure provider, which takes minutes and can cost money.`,
    );
  });

  it("says that the cluster checked it only once it did", () => {
    const checked = "The cluster checked the name, the version, the workers and the variables.";
    const after =
      "Whether the control plane and the provider can make them shows only afterwards, in the details of the Cluster.";

    expect(thenLinesOf(filledOf({}, facts), true).slice(1)).toEqual([checked, after]);
    expect(thenLinesOf(filledOf({}, facts), false).slice(1)).toEqual([after]);
  });
});
