import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind } from "../../../test/fixture-sets";
import { withCondition, withMetadata, withoutCondition, withSpec } from "../../../test/status-objects";
import { hostObjects, keyOf, readsOf, sourceOf } from "../../../test/view-sources";
import {
  classTemplateKey,
  classTemplateOf,
  classTemplateReadOf,
  classTemplatesOf,
  clusterClassDetailsOf,
  PATCH_COLUMNS,
  PATCHES_GIVE_WAY,
  providerTemplatesOf,
  VARIABLE_COLUMNS,
  VARIABLES_GIVE_WAY,
} from "./cluster-class-details";
import { clusterClassRowOf, StatusMemo } from "./context";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { KubeObjectData } from "../status/index";
import type { AppliesToLine, ClassTemplateObjects, ClusterClassDetails, TextWithNote } from "./cluster-class-details";
import type { ClusterClassRow } from "./context";

// The cases of SPEC-0012, "Tests", "Unit", `cluster-class-details.test.ts`: the template that a part of a class names
// (facts 2 and 16), the templates of the providers and how each was read (P8, P13), and the sections of the details from
// the fixtures of SPEC-0002, those of P15 among them, and from classes and Clusters that a case changes.

const REFERENCE = { apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2", kind: "DevClusterTemplate", name: "a" };

describe("the template that a part of a class names (SPEC-0012, facts 2 and 16)", () => {
  it("is the reference of the part, with its kind, its name and its version", () => {
    const [{ spec }] = ofKind<{ spec: { controlPlane: { machineInfrastructure: unknown } } }>(
      fixtureSet("healthy"),
      "ClusterClass",
    );

    expect(classTemplateOf(spec.controlPlane)).toEqual({
      form: "reference",
      kind: "KubeadmControlPlaneTemplate",
      name: "quick-start-control-plane",
      apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
    });
    expect(classTemplateOf(spec.controlPlane.machineInfrastructure)).toMatchObject({ kind: "DevMachineTemplate" });
  });

  it("is the inline template where there is no reference, by its kind and its version alone, with nothing else of it", () => {
    const template = {
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
      kind: "DevClusterTemplate",
      spec: { template: { spec: { files: [{ content: "not read" }] } } },
    };

    expect(classTemplateOf({ template })).toEqual({
      form: "inline",
      kind: "DevClusterTemplate",
      apiVersion: "infrastructure.cluster.x-k8s.io/v1beta2",
    });
    expect(classTemplateOf({ template: { kind: "DevClusterTemplate" } })).toEqual({
      form: "inline",
      kind: "DevClusterTemplate",
      apiVersion: undefined,
    });
  });

  it("is the reference of a part that has both, and the inline template beside a reference with a field missing or empty", () => {
    const template = { apiVersion: "example.com/v1", kind: "InlineTemplate" };

    expect(classTemplateOf({ templateRef: REFERENCE, template })).toEqual({ form: "reference", ...REFERENCE });
    for (const name of ["apiVersion", "kind", "name"] as const) {
      expect(classTemplateOf({ templateRef: { ...REFERENCE, [name]: "" }, template })?.form).toBe("inline");
      expect(classTemplateOf({ templateRef: { ...REFERENCE, [name]: undefined }, template })?.form).toBe("inline");
    }
  });

  it("is none for a part with neither, or that is not of the kind that the schema declares", () => {
    for (const part of [
      undefined,
      null,
      "text",
      {},
      { templateRef: "a" },
      { templateRef: { ...REFERENCE, name: 1 } },
      { template: {} },
      { template: { kind: "" } },
      { template: ["a"] },
    ]) {
      expect(classTemplateOf(part)).toBeUndefined();
    }
  });
});

const NAMESPACE = "freelens-capi-topology-states";
const DEV = "infrastructure.cluster.x-k8s.io/v1beta2";

type Change = (clusterClass: KubeObjectData) => KubeObjectData;
const unchanged: Change = (clusterClass) => clusterClass;

// The class `name` of `topology-states`, as `change` leaves it.
function classNamed(name = "topology-full", change: Change = unchanged): KubeObjectData {
  const found = ofKind<KubeObjectData>(fixtureSet("topology-states"), "ClusterClass").find(
    (each) => each.metadata?.name === name,
  );

  if (found === undefined) throw new Error(`no ClusterClass ${name}`);
  return change(found);
}

// A Cluster of `topology-full`, from the one of `topology-shared-class`, which names the class by its namespace.
interface Asked {
  readonly name: string;
  readonly version?: string;
  // The reason of its TopologyReconciled: `True` with none, `False` with the reason, "Unknown" for that status, or
  // "not-written".
  readonly topology?: string;
  readonly workers?: object;
}

function clusterOf({ name, version, topology, workers }: Asked): KubeObject {
  const [shared] = ofKind<KubeObjectData & { spec: { topology: object } }>(
    fixtureSet("topology-shared-class"),
    "Cluster",
  );
  const asked = withSpec(withMetadata(shared, { name, uid: `uid-${name}` }), {
    topology: { ...shared.spec.topology, ...(version === undefined ? {} : { version }), ...(workers && { workers }) },
  });
  const written =
    topology === undefined
      ? asked
      : topology === "not-written"
        ? withoutCondition(asked, "TopologyReconciled")
        : withCondition(asked, "TopologyReconciled", {
            status: topology === "Unknown" ? "Unknown" : "False",
            reason: topology,
          });

  return written as unknown as KubeObject;
}

interface Given {
  readonly clusters?: readonly Asked[];
  readonly change?: Change;
  readonly name?: string;
  readonly options?: SourceOptions;
  readonly countedIn?: "reads" | "tree";
}

function rowOf({ clusters = [], change = unchanged, name, options }: Given): ClusterClassRow {
  const objects = [classNamed(name, change) as unknown as KubeObject, ...clusters.map(clusterOf)];
  const index = sourceOf(hostObjects(objects), options).index();

  return clusterClassRowOf(index, index.objects.clusterClasses.items[0], CAPTURE, new StatusMemo());
}

function detailsOf(given: Given = {}): ClusterClassDetails {
  return clusterClassDetailsOf(rowOf(given), given.countedIn ?? "reads", CAPTURE);
}

function named(count: number, topology?: string): Asked[] {
  return ["a", "b", "c", "d", "e"].slice(0, count).map((name) => ({ name, topology }));
}

const said = (text: string, ...tooltip: string[]): TextWithNote => ({ text, tooltip });

// How the controller resolves the limits of a rollout, in the words of SPEC-0009, P9.
const ROLLING_UPDATE_NOTE =
  "The controller resolves a percentage against the desired Machines, the surge rounded up and the unavailable down. It takes an unavailable of 1 when both resolve to 0, and never one above the desired Machines.";

describe("the templates of a class and those of the providers (SPEC-0012, P5, P8, P13)", () => {
  const remediation = {
    form: "reference",
    kind: "RebootRemediationTemplate",
    name: "topology-full-batch-worker-remediation",
    apiVersion: "remediation.example.com/v1",
  };

  it("are those of every part, that of the remediation only when it is asked", () => {
    const names = (withRemediation: boolean) =>
      classTemplatesOf(classNamed(), withRemediation).map((template) =>
        template?.form === "reference" ? template.name : template,
      );
    const bootstrap = "topology-full-default-worker-bootstraptemplate";
    const machine = "topology-full-default-worker-machinetemplate";
    const parts = [
      "topology-full-cluster",
      "topology-full-control-plane",
      "topology-full-control-plane",
      ...[bootstrap, machine, bootstrap, machine, bootstrap, "topology-full-default-worker-machinepooltemplate"],
    ];

    expect(names(false)).toEqual(parts);
    // The control plane, the two classes of MachineDeployments and that of the MachinePools, in that order.
    expect(names(true)).toEqual([...parts, undefined, undefined, remediation.name, undefined]);
  });

  it("of the providers are one for each kind and version, with no kind of Cluster API and no inline template", () => {
    expect(providerTemplatesOf(classNamed()).map(({ apiVersion, kind }) => classTemplateKey(apiVersion, kind))).toEqual(
      [
        `${DEV}/DevClusterTemplate`,
        `${DEV}/DevMachineTemplate`,
        `${DEV}/DevMachinePoolTemplate`,
        "remediation.example.com/v1/RebootRemediationTemplate",
      ],
    );
    // Two versions of one kind are two, and an inline template names no object.
    const infrastructure = { template: { apiVersion: DEV, kind: "OtherTemplate" } };
    const controlPlane = { machineInfrastructure: { templateRef: { ...REFERENCE, apiVersion: "a.example.com/v1" } } };
    const workers = {
      machinePools: [{ class: "a", infrastructure: { templateRef: { ...REFERENCE, apiVersion: "a.example.com/v2" } } }],
    };

    expect(
      providerTemplatesOf(
        classNamed("topology-full", (each) => ({ ...each, spec: { infrastructure, controlPlane, workers } })),
      ).map(({ apiVersion }) => apiVersion),
    ).toEqual(["a.example.com/v1", "a.example.com/v2"]);
    expect(providerTemplatesOf(classNamed("topology-full", (each) => ({ ...each, spec: undefined })))).toEqual([]);
  });
});

describe("how a template of a provider was read (SPEC-0012, P13)", () => {
  const reference = { form: "reference", ...REFERENCE, name: "topology-full-cluster" } as const;
  // The reads of any kind serve: a template is followed under the key of its own store.
  const key = keyOf("devClusters");
  const [found] = ofKind<KubeObjectData>(fixtureSet("topology-states"), "DevClusterTemplate").filter(
    (item) => item.metadata?.name === reference.name,
  );
  // Another object of the kind comes first.
  const items = [withMetadata(found, { name: "another" }), found];
  const templates = (change: Partial<ClassTemplateObjects> = {}) =>
    new Map<string, ClassTemplateObjects>([
      [
        classTemplateKey(DEV, "DevClusterTemplate"),
        {
          kind: "DevClusterTemplate",
          apiVersion: DEV,
          served: true,
          resource: "devclustertemplates",
          objects: { key, items },
          ...change,
        },
      ],
    ]);
  const reads = (options: SourceOptions = {}) => readsOf([], { loaded: [NAMESPACE], ...options });
  const noApi = { state: "unread", why: [`the host has no API for ${DEV}`], failures: [] };

  it("is found, with its object, by its name in the namespace of the class", () => {
    expect(classTemplateReadOf(reads(), templates(), NAMESPACE, reference)).toEqual({
      state: "found",
      object: found,
    });
  });

  it("is not found, with the namespace, for a name that another namespace alone holds", () => {
    const elsewhere = items.map((item) => withMetadata(item, { namespace: "other" }));

    expect(
      classTemplateReadOf(reads(), templates({ objects: { key, items: elsewhere } }), NAMESPACE, reference),
    ).toEqual({
      state: "unread",
      why: [`Not found in ${NAMESPACE}, which the view read`],
      failures: [],
    });
  });

  it("waits while its kind loads there", () => {
    expect(classTemplateReadOf(reads({ pending: ["devClusters"] }), templates(), NAMESPACE, reference)).toEqual({
      state: "pending",
    });
  });

  it("says that the host has no API for its version, never for another version of the kind", () => {
    const later = { ...reference, apiVersion: "infrastructure.cluster.x-k8s.io/v1beta3" };

    expect(classTemplateReadOf(reads(), new Map(), NAMESPACE, reference)).toEqual(noApi);
    expect(classTemplateReadOf(reads(), templates({ served: false }), NAMESPACE, reference)).toEqual(noApi);
    expect(
      classTemplateReadOf(reads(), templates({ objects: { key: undefined, items: [] } }), NAMESPACE, reference),
    ).toEqual(noApi);
    expect(classTemplateReadOf(reads(), templates(), NAMESPACE, later)).toMatchObject({
      why: ["the host has no API for infrastructure.cluster.x-k8s.io/v1beta3"],
    });
  });

  it("says why its kind was not read, each answer, and the permission of a refusal alone", () => {
    const refused = { refused: true, message: "devclustertemplates is forbidden" };
    const failed = { refused: false, message: "the server is away" };
    const read = (failure: typeof refused) =>
      classTemplateReadOf(reads({ failures: { devClusters: [failure] } }), templates(), NAMESPACE, reference);

    expect(read(refused)).toEqual({
      state: "unread",
      why: [
        "Not read.",
        refused.message,
        "Reading them takes get, list and watch on devclustertemplates of infrastructure.cluster.x-k8s.io, in those namespaces or over the whole cluster.",
      ],
      failures: [refused],
    });
    expect(read(failed)).toEqual({ state: "unread", why: ["Not read.", failed.message], failures: [failed] });
  });
});

describe("the Clusters of a class (SPEC-0012, The details of a ClusterClass, 3)", () => {
  const WHERE = `counted in the namespaces freelens-capi-topology-shared-class and ${NAMESPACE}`;

  it("are the count in the words of the button, their health, the versions, the topology and where they were counted", () => {
    const { clusters } = detailsOf({ clusters: [{ name: "a" }, { name: "b", version: "v1.36.4" }, { name: "c" }] });

    expect(clusters).toMatchObject({
      state: "counted",
      count: "3 Clusters",
      health: "3 Healthy",
      label: "Open the 3 Clusters of the ClusterClass topology-full",
      versionsAsked: [
        { version: "v1.37.0", count: 2 },
        { version: "v1.36.4", count: 1 },
      ],
      topology: { reconciled: 3, not: 0, reasons: [], unknown: 0 },
    });
    expect(clusters.where[0]).toBe(WHERE);
    expect(detailsOf({ clusters: [{ name: "a" }] }).clusters.count).toBe("1 Cluster");
  });

  it("give the versions the highest first by the parser, then one that does not parse, then the Clusters that name none", () => {
    const versions = ["v1.9.0", "latest", "v1.36.4", "v1.10.0", "", "v1.36.4"];
    const { clusters } = detailsOf({ clusters: versions.map((version, index) => ({ name: `c${index}`, version })) });

    expect(clusters.versionsAsked.map(({ version, count }) => `${version}: ${count}`)).toEqual([
      "v1.36.4: 2",
      "v1.10.0: 1",
      "v1.9.0: 1",
      "latest: 1",
      "names no version: 1",
    ]);
  });

  it("count the topologies: reconciled, not by reason, an issue first and then by count, and Unknown, a reason that the release does not define among them", () => {
    const { topology } = detailsOf({
      clusters: [
        { name: "a" },
        { name: "b", topology: "ClusterUpgrading" },
        { name: "c", topology: "ClusterUpgrading" },
        { name: "d", topology: "ReconcileFailed" },
        { name: "e", topology: "ClusterCreating" },
        { name: "f", topology: "Unknown" },
        { name: "g", topology: "not-written" },
        { name: "h", topology: "AReasonOfALaterRelease" },
      ],
    }).clusters;

    expect(topology).toEqual({
      reconciled: 1,
      not: 4,
      reasons: [
        {
          reason: "ReconcileFailed",
          count: 1,
          tone: "error",
          clusters: [{ namespace: "freelens-capi-topology-shared-class", name: "d" }],
          more: 0,
        },
        { reason: "ClusterUpgrading", count: 2, tone: "info", clusters: [], more: 0 },
        { reason: "ClusterCreating", count: 1, tone: "info", clusters: [], more: 0 },
      ],
      unknown: 3,
    });
  });

  it.each([
    [1, ["a"], 0],
    [3, ["a", "b", "c"], 0],
    [5, ["a", "b", "c"], 2],
  ])("name of %i Clusters of a reason that is an issue %j, and %i more", (count, names, more) => {
    const [reason] = detailsOf({ clusters: named(count, "ReconcileFailed") }).clusters.topology.reasons;

    expect(reason.count).toBe(count);
    expect(reason.clusters.map(({ name }) => name)).toEqual(names);
    expect(reason.more).toBe(more);
  });

  it("name in the tree none, count the Cluster of the tree alone, however the others were read, and have no button", () => {
    const given = {
      clusters: named(1, "ReconcileFailed"),
      options: { failures: { clusters: [{ refused: true, message: "forbidden" }] } },
      countedIn: "tree",
    } as const;
    const inTree = [
      "counted in this tree alone",
      "The page Cluster Classes counts the Clusters of the namespaces that it read.",
    ];

    // The row of the tree has the one Cluster of the tree, whose read ended.
    const { clusters } = rowOf({ clusters: given.clusters });
    const row = { ...rowOf(given), clusters };
    const section = clusterClassDetailsOf(row, "tree", CAPTURE).clusters;

    expect(clusterClassDetailsOf(row, "reads", CAPTURE).clusters.state).toBe("not-read");
    expect(section).toMatchObject({ state: "counted", count: "1 Cluster", label: undefined, where: inTree });
    expect(section.topology.reasons).toEqual([
      { reason: "ReconcileFailed", count: 1, tone: "error", clusters: [], more: 0 },
    ]);
    expect(clusterClassDetailsOf({ ...row, clusters: [] }, "tree", CAPTURE).clusters).toMatchObject({
      state: "none",
      where: inTree,
    });
  });

  it("are the words that none uses the class, the spinner, or not read with why", () => {
    expect(detailsOf().clusters).toMatchObject({
      state: "none",
      count: "No Cluster of the namespaces read uses this class",
      label: undefined,
      where: [`counted in the namespace ${NAMESPACE} alone`],
    });
    expect(detailsOf({ options: { pending: ["clusters"] } }).clusters).toMatchObject({ state: "pending", why: [] });

    const failures = { clusters: [{ refused: false, message: "the server is away" }] };
    const { clusters, workers } = detailsOf({ options: { failures } });

    expect(clusters.state).toBe("not-read");
    expect(clusters.why).toContain("the server is away");
    expect(workers[0].usedBy).toEqual(said("Not read.", ...clusters.why));
  });

  it("have every namespace counted for the tooltip of the line that names the first three, in a read in part too, and none in the tree", () => {
    const row = rowOf({ clusters: [{ name: "a" }] });
    const clustersRead = { ...row.clustersRead, everyNamespace: false, namespaces: ["a", "b", "c", "d"] };
    const of = (given: Partial<ClusterClassRow>, countedIn: "reads" | "tree" = "reads") =>
      clusterClassDetailsOf({ ...row, clustersRead, ...given }, countedIn, CAPTURE).clusters;
    const namespaces = { line: "counted in the namespaces a, b, c and 1 more", every: "a, b, c, d" };

    expect(of({}).namespaces).toEqual(namespaces);
    expect(of({}).where[0]).toBe(namespaces.line);

    const inPart = of({ clusters: [], clustersRead: { ...clustersRead, state: "in-part", held: ["e"] } });

    expect(inPart.namespaces).toEqual(namespaces);
    expect(inPart.why).toContain(namespaces.line);
    expect(of({}, "tree").namespaces).toBeUndefined();
    expect(detailsOf().clusters.namespaces).toBeUndefined();
  });

  it("are at least their number when some namespaces are held back, and wait for the marks alone while an input loads", () => {
    const row = rowOf({ clusters: [{ name: "a" }] });
    const inPart = { ...row.clustersRead, state: "in-part", held: ["b"] } as const;

    // The label of the button too, which a reader of the screen hears in the place of the number.
    expect(clusterClassDetailsOf({ ...row, clustersRead: inPart }, "reads", CAPTURE).clusters).toMatchObject({
      count: "at least 1 Cluster",
      label: "Open the Clusters of the ClusterClass topology-full, at least 1",
    });
    expect(clusterClassDetailsOf({ ...row, pending: true }, "reads", CAPTURE).clusters).toMatchObject({
      state: "counted",
      count: "1 Cluster",
      health: undefined,
    });
  });
});

describe("the versions of a class (SPEC-0012, The details of a ClusterClass, 4)", () => {
  it("are those allowed, in the order of the list, with the extension of the upgrade plan", () => {
    expect(detailsOf().versions).toEqual({
      allowed: ["v1.35.2", "v1.36.4", "v1.37.0"],
      noList: undefined,
      planFrom: "generate-upgrade-plan.test-environment",
    });
  });

  it("say with no list who checks the step of an upgrade, by whether the class names an extension", () => {
    const upgrade = { external: { generateUpgradePlanExtension: "plan.extension" } };
    const none = detailsOf({ change: (each) => withSpec(each, { kubernetesVersions: undefined, upgrade: undefined }) });
    const planned = detailsOf({ change: (each) => withSpec(each, { kubernetesVersions: [], upgrade }) });

    expect(none.versions).toEqual({
      allowed: [],
      noList:
        "The class lists no version and names no extension for its upgrade plan, so the webhook of the Cluster checks the ceiling of the step of an upgrade.",
      planFrom: undefined,
    });
    expect(planned.versions).toEqual({
      allowed: [],
      noList:
        "The class lists no version and names an extension for its upgrade plan, so the extension plans the steps and the webhook of the Cluster checks no ceiling.",
      planFrom: "plan.extension",
    });
  });
});

describe("the parts of a class (SPEC-0012, The details of a ClusterClass, 5 to 8)", () => {
  it("are its infrastructure, with its template and the template of its name, and nothing for one with neither", () => {
    expect(detailsOf().infrastructure).toEqual({
      template: { form: "reference", ...REFERENCE, name: "topology-full-cluster" },
      nameTemplate: "{{ .cluster.name }}-{{ .random }}",
    });

    const inline = { template: { apiVersion: DEV, kind: "DevClusterTemplate" } };

    expect(detailsOf({ change: (each) => withSpec(each, { infrastructure: inline }) }).infrastructure).toEqual({
      template: { form: "inline", apiVersion: DEV, kind: "DevClusterTemplate" },
      nameTemplate: undefined,
    });
    expect(detailsOf({ change: (each) => withSpec(each, { infrastructure: {} }) }).infrastructure).toBeUndefined();
  });

  it("are its control plane, with its templates, the fields of its Machines and its health check", () => {
    const { controlPlane } = detailsOf();

    expect(controlPlane).toMatchObject({
      template: { kind: "KubeadmControlPlaneTemplate", name: "topology-full-control-plane" },
      machines: { kind: "DevMachineTemplate", name: "topology-full-control-plane" },
      nameTemplate: "{{ .cluster.name }}-{{ .random }}",
      kind: "ControlPlaneClass",
      fields: {
        nodeDrainTimeoutSeconds: 600,
        readinessGates: [{ type: "example.com/NodeAudited", polarity: "Positive" }],
        labels: [{ key: "example.com/tier", value: "control-plane" }],
      },
    });
    expect(controlPlane?.healthCheck).toEqual({
      nodeStartupTimeoutSeconds: 600,
      nodeConditions: [
        { type: "Ready", status: "Unknown", seconds: 300 },
        { type: "Ready", status: "False", seconds: 300 },
      ],
      machineConditions: [
        { type: "NodeReady", status: "Unknown", seconds: 300 },
        { type: "NodeReady", status: "False", seconds: 300 },
      ],
      expressions: 0,
      trigger: "at most 1 not healthy",
      maxInFlight: undefined,
      remediation: undefined,
    });
  });

  it("count the expressions of a health check too, which the quick start of v1.15 gives its control plane in the place of the two lists", () => {
    const { controlPlane, workers } = detailsOf({
      change: () => ofKind<KubeObjectData>(fixtureSet("machine-pools"), "ClusterClass")[0],
    });

    expect(controlPlane?.healthCheck).toMatchObject({ nodeConditions: [], machineConditions: [], expressions: 2 });
    // Its class of MachineDeployments keeps the lists.
    expect(workers[0].healthCheck).toMatchObject({
      nodeConditions: [{ type: "Ready" }, { type: "Ready" }],
      machineConditions: [{ type: "NodeReady" }, { type: "NodeReady" }],
      expressions: 0,
    });
  });

  it("say the trigger of a health check in the forms of a MachineHealthCheck, with no count of targets, and none while it is unset (SPEC-0013, P7)", () => {
    const triggerOfPart = (remediation: object | undefined) =>
      detailsOf({ change: (each) => withSpec(each, { controlPlane: { healthCheck: { remediation } } }) }).controlPlane
        ?.healthCheck?.trigger;

    expect(triggerOfPart({ triggerIf: { unhealthyLessThanOrEqualTo: "40%" } })).toBe("at most 40% not healthy");
    // The range goes first, as the project reads the two (SPEC-0013, F6).
    expect(triggerOfPart({ triggerIf: { unhealthyLessThanOrEqualTo: 2, unhealthyInRange: "[1-3]" } })).toBe(
      "from 1 to 3 not healthy",
    );
    expect(triggerOfPart({ triggerIf: { unhealthyLessThanOrEqualTo: "never-shown" } })).toBe(
      "not shown: not a number or a percentage",
    );
    for (const unset of [undefined, {}, { triggerIf: {} }]) expect(triggerOfPart(unset)).toBeUndefined();
  });

  it("count in a health check what the model reads of a MachineHealthCheck, with no entry that it cannot read (SPEC-0013, P5)", () => {
    const [Ready, NodeReady] = ["Ready", "NodeReady"].map((type) => ({ type, status: "False", timeoutSeconds: 300 }));
    const checks = {
      nodeStartupTimeoutSeconds: 600,
      unhealthyNodeConditions: [Ready, null, { ...Ready, status: 5 }],
      unhealthyMachineConditions: [NodeReady, { ...NodeReady, status: "Other" }],
      unhealthyExpressions: "true",
    };
    const { controlPlane } = detailsOf({
      change: (each) => withSpec(each, { controlPlane: { healthCheck: { checks } } }),
    });

    expect(controlPlane?.healthCheck).toMatchObject({
      nodeStartupTimeoutSeconds: 600,
      nodeConditions: [{ type: "Ready", status: "False", seconds: 300 }],
      machineConditions: [{ type: "NodeReady", status: "False", seconds: 300 }],
      expressions: 0,
    });
  });

  it("have a control plane with no more than its template, and none for a class that names none", () => {
    expect(detailsOf({ name: "topology-older-generation" }).controlPlane).toMatchObject({
      nameTemplate: undefined,
      healthCheck: undefined,
      fields: { minReadySeconds: undefined, taints: [], labels: [] },
    });
    for (const controlPlane of [undefined, {}]) {
      expect(detailsOf({ change: (each) => withSpec(each, { controlPlane }) }).controlPlane).toBeUndefined();
    }
  });

  it("are its classes of MachineDeployments and then of MachinePools, each with what its type can set", () => {
    const [general, batch, pool, ...others] = detailsOf().workers;

    expect(others).toEqual([]);
    expect(general).toMatchObject({
      of: "MachineDeployment",
      name: "default-worker",
      kind: "MachineDeploymentClass",
      bootstrap: { kind: "KubeadmConfigTemplate" },
      infrastructure: { kind: "DevMachineTemplate" },
      fields: { failureDomain: "fd6", minReadySeconds: 10 },
      failureDomains: [],
      nameTemplate: "{{ .cluster.name }}-{{ .machineDeployment.topologyName }}-{{ .random }}",
      deletionOrder: "Oldest",
      strategy: said("RollingUpdate, max surge 1, max unavailable 0", ROLLING_UPDATE_NOTE),
      healthCheck: { trigger: "at most 50% not healthy", maxInFlight: "1" },
    });
    expect(batch).toMatchObject({
      name: "batch-worker",
      deletionOrder: "Newest",
      strategy: said("OnDelete", "A Machine is replaced only once it is deleted."),
      healthCheck: {
        trigger: "from 0 to 2 not healthy",
        maxInFlight: "20%",
        remediation: { kind: "RebootRemediationTemplate", apiVersion: "remediation.example.com/v1" },
      },
    });
    expect(pool).toMatchObject({
      of: "MachinePool",
      name: "default-worker",
      kind: "MachinePoolClass",
      infrastructure: { kind: "DevMachinePoolTemplate" },
      fields: { minReadySeconds: 5, readinessGates: [] },
      failureDomains: ["fd6", "fd7"],
      nameTemplate: "{{ .cluster.name }}-{{ .machinePool.topologyName }}-{{ .random }}",
      deletionOrder: undefined,
      strategy: undefined,
      healthCheck: undefined,
    });
  });

  it("have a strategy with the limits that are written alone, and give a pool no field that its type lacks", () => {
    const rollout = { strategy: { type: "RollingUpdate", rollingUpdate: { maxUnavailable: "10%" } } };
    const extra = { rollout, deletion: { order: "Oldest" }, healthCheck: { checks: {} } };
    const workers = {
      machineDeployments: [
        { class: "a", ...extra },
        { class: "b", rollout: { strategy: { type: "RollingUpdate" } } },
        { class: "c" },
      ],
      machinePools: [{ class: "a", ...extra }, {}],
    };
    const views = detailsOf({ change: (each) => withSpec(each, { workers }) }).workers;

    // How a percentage is resolved is said only where a limit is written.
    expect(views.map(({ strategy }) => strategy)).toEqual([
      said("RollingUpdate, max unavailable 10%", ROLLING_UPDATE_NOTE),
      said("RollingUpdate"),
      undefined,
      undefined,
      undefined,
    ]);
    expect(views.map(({ deletionOrder }) => deletionOrder)).toEqual([
      "Oldest",
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect(views.map(({ healthCheck }) => healthCheck !== undefined)).toEqual([true, false, false, false, false]);
    expect(views.map(({ name }) => name)).toEqual(["a", "b", "c", "a", "N/A"]);
  });

  it("say how many entries of the topologies name a class of workers, by its kind, and of how many Clusters", () => {
    const entry = (name: string, of: string) => ({ name, class: of });
    const two = {
      machineDeployments: [
        entry("md-0", "default-worker"),
        entry("md-1", "default-worker"),
        entry("md-2", "batch-worker"),
      ],
    };
    const { workers, clusters } = detailsOf({
      clusters: [
        { name: "a", workers: two },
        { name: "b", workers: { machineDeployments: [entry("md-0", "default-worker")] } },
        { name: "c", workers: {} },
      ],
    });

    expect(workers.map(({ usedBy }) => usedBy?.text)).toEqual([
      "3 MachineDeployments of 2 Clusters",
      "1 MachineDeployment of 1 Cluster",
      "no Cluster read",
    ]);
    expect(workers[0].usedBy?.tooltip).toEqual(clusters.where);
    expect(detailsOf({ options: { pending: ["clusters"] } }).workers[0].usedBy).toBeUndefined();
  });

  it("say at least how many while a namespace is held back, and Not read. where such a read names none, never as whole (Partial)", () => {
    const workers = { machineDeployments: [{ name: "md-0", class: "default-worker" }] };
    const row = rowOf({ clusters: [{ name: "a", workers }] });
    const held = { ...row.clustersRead, state: "in-part", held: ["b"] } as const;
    const { clusters, workers: views } = clusterClassDetailsOf({ ...row, clustersRead: held }, "reads", CAPTURE);
    const notRead = said("Not read.", "no Cluster read", ...clusters.where);

    expect(clusters.where.join(" ")).toContain("The Clusters of the namespace b could not be read");
    expect(views.map(({ usedBy }) => usedBy)).toEqual([
      said("at least 1 MachineDeployment of 1 Cluster", ...clusters.where),
      notRead,
      notRead,
    ]);
    // The tree counts its own Cluster whole, however its namespace was read (P7).
    expect(
      clusterClassDetailsOf({ ...row, clustersRead: held }, "tree", CAPTURE).workers.map(({ usedBy }) => usedBy?.text),
    ).toEqual(["1 MachineDeployment of 1 Cluster", "no Cluster read", "no Cluster read"]);
  });

  it("count in the tree the entries of its Cluster alone", () => {
    const [cluster] = ofKind<KubeObject>(fixtureSet("topology-states"), "Cluster");
    const row = { ...rowOf({}), clusters: rowOf({ clusters: [{ name: "a" }] }).clusters };
    const ofTree = { ...row, clusters: [{ ...row.clusters[0], cluster: cluster as never }] };

    expect(clusterClassDetailsOf(ofTree, "tree", CAPTURE).workers.map(({ usedBy }) => usedBy)).toEqual(
      ["1 MachineDeployment of 1 Cluster", "1 MachineDeployment of 1 Cluster", "1 MachinePool of 1 Cluster"].map(
        (text) => said(text, ...clusterClassDetailsOf(ofTree, "tree", CAPTURE).clusters.where),
      ),
    );
  });

  it("are the availability gates with their polarity, Positive for one that names none", () => {
    expect(detailsOf().availabilityGates).toEqual([{ type: "example.com/BackupsReady", polarity: "Positive" }]);

    const availabilityGates = [{ conditionType: "A" }, { conditionType: "B", polarity: "Negative" }];

    expect(detailsOf({ change: (each) => withSpec(each, { availabilityGates }) }).availabilityGates).toEqual([
      { type: "A", polarity: "Positive" },
      { type: "B", polarity: "Negative" },
    ]);
  });
});

describe("the table of the variables of a class (SPEC-0012, P1, P16)", () => {
  const NOTE =
    "VariablesReady is not True, or the status is older than the spec: a name here comes from an external patch, or is one that the spec no longer defines.";
  const headings = (given: Given) =>
    detailsOf(given).variableGroups.map(({ heading, note, rows }) => [heading, note, rows.map(({ name }) => name)]);
  // The rows of a class whose status alone holds one name, with the definitions given.
  const ofStatusAlone = (definitions: readonly object[], definitionsConflict = false) => {
    const [group] = detailsOf({
      change: (each) => ({
        ...withSpec(each, { variables: undefined }),
        status: { ...(each.status as object), variables: [{ name: "a", definitionsConflict, definitions }] },
      }),
    }).variableGroups;

    return group.rows[0];
  };
  const typed = (type?: string) => ({ schema: { openAPIV3Schema: { type } } });

  it("has the names of the spec, then those that the last discovery found, with its five cells", () => {
    expect(headings({})).toEqual([
      [undefined, undefined, ["registryMirror", "nodeProfile", "controlPlanePort", "nodeBanner", "maintenance"]],
      ["Discovered", undefined, ["auditLevel"]],
    ]);

    const [{ rows }, discovered] = detailsOf().variableGroups;

    expect(rows[3]).toEqual({
      name: "nodeBanner",
      required: said("No"),
      type: said("boolean"),
      definedBy: said("inline", "inline"),
      conflict: said("No"),
    });
    expect(discovered.rows[0]).toEqual({
      name: "auditLevel",
      required: said("No"),
      type: said("string"),
      definedBy: said("patch audit-policy", "patch audit-policy"),
      conflict: said("No"),
    });
  });

  it.each([
    ["a call that failed", { name: "topology-call-failed" }],
    ["a conflict", { name: "topology-conflict" }],
    ["VariablesReady missing", { change: (each: KubeObjectData) => withoutCondition(each, "VariablesReady") }],
    [
      "VariablesReady Unknown",
      { change: (each: KubeObjectData) => withCondition(each, "VariablesReady", { status: "Unknown" }) },
    ],
    ["an older generation", { change: (each: KubeObjectData) => withMetadata(each, { generation: 2 }) }],
  ])(
    "heads the names of the status alone In the status alone, with one sentence and no cause, after %s",
    (_after, given) => {
      const [, alone] = headings(given);

      expect(alone.slice(0, 2)).toEqual(["In the status alone", NOTE]);
    },
  );

  it("says why a cell is N/A: not written, no type, one that is none of the six, and no entry in the status", () => {
    const variables = [{ name: "a", schema: { openAPIV3Schema: { type: "null" } } }];
    const [{ rows }] = detailsOf({
      change: (each) => ({ ...withSpec(each, { variables }), status: undefined }),
    }).variableGroups;

    expect(rows).toEqual([
      {
        name: "a",
        required: said("N/A", "not written"),
        type: said("N/A", "the schema names no type"),
        definedBy: said("N/A", "no entry in the status"),
        conflict: said("N/A", "no entry in the status"),
      },
    ]);
  });

  it("gives of a name of the status alone each value once, with where each comes from only when they differ", () => {
    const inline = { from: "inline", required: true, ...typed("string") };

    expect(ofStatusAlone([inline, { ...inline, from: "sizing" }])).toMatchObject({
      required: said("Yes"),
      type: said("string"),
      definedBy: said("inline, patch sizing", "inline, patch sizing"),
    });
    expect(
      ofStatusAlone([inline, { ...inline, from: "p", required: false }, { ...inline, from: "q" }], true),
    ).toMatchObject({
      required: said("Yes (inline, patch q), No (patch p)"),
      type: said("string"),
      conflict: said("Conflict", "The definitions of this name differ, and the message of VariablesReady names it."),
    });
    expect(ofStatusAlone([inline, { ...inline, from: "p", ...typed("integer") }]).type).toEqual(
      said("string (inline), integer (patch p)"),
    );
    // One that does not write the member, beside one that does, and none that does.
    expect(ofStatusAlone([inline, { from: "p" }])).toMatchObject({
      required: said("Yes (inline), N/A (patch p)", "not written"),
      type: said("string (inline), N/A (patch p)", "the schema names no type"),
    });
    expect(ofStatusAlone([{ from: "p" }]).required).toEqual(said("N/A", "not written"));
    expect(ofStatusAlone([])).toMatchObject({
      required: said("N/A", "not written"),
      definedBy: said("N/A", "not written"),
      conflict: said("No"),
    });
  });

  it("is left out with no name at all, and has one group alone when a list has none", () => {
    const { variableGroups, patchRows } = detailsOf({ name: "topology-older-generation" });

    expect([variableGroups, patchRows]).toEqual([[], []]);
    expect(headings({ change: (each) => ({ ...each, status: undefined }) })).toHaveLength(1);
  });

  it("gives way first in the sources of a name and then in the name, of its five columns (P16)", () => {
    expect(VARIABLE_COLUMNS.map(({ title }) => title)).toEqual(["Name", "Required", "Type", "Defined by", "Conflict"]);
    expect(VARIABLES_GIVE_WAY).toEqual(["defined-by", "name"]);
  });
});

describe("the table of the patches of a class (SPEC-0012, P1, P16)", () => {
  const PATTERN =
    "* matches every class of its kind, and a name that begins or ends with * matches every class whose name ends or begins with the rest of it.";
  const withPatches = (list: readonly object[]) =>
    detailsOf({ change: (each) => withSpec(each, { patches: list }) }).patchRows;
  const definition = (kind: string, matchResources: object = {}) => ({
    selector: { apiVersion: "a.example.com/v1", kind, matchResources },
  });
  const linesOf = (row: ClusterClassDetails["patchRows"][number]) => {
    if (!("lines" in row.appliesTo)) throw new Error("no line");
    return row.appliesTo;
  };
  const textOf = (line: AppliesToLine) => line.parts.join("; ");

  it("has the patches in the order in which they apply, with their form and whether each has a condition", () => {
    expect(detailsOf().patchRows.map(({ name, form, enabled }) => [name, form.text, enabled])).toEqual([
      [
        "node-banner",
        "inline",
        said(
          "conditional",
          "The patch applies only when its condition holds. This extension never shows the text of a condition.",
        ),
      ],
      ["infrastructure", "inline", said("always")],
      ["audit-policy", "external", said("always")],
    ]);
  });

  it("says what each definition applies to: the kind, its version and the parts that it matches", () => {
    const [banner] = detailsOf().patchRows;

    expect(linesOf(banner)).toEqual({
      lines: [
        {
          kind: "KubeadmControlPlaneTemplate",
          apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
          parts: ["control plane"],
          tooltip: ["KubeadmControlPlaneTemplate (controlplane.cluster.x-k8s.io/v1beta2): control plane"],
        },
        {
          kind: "KubeadmConfigTemplate",
          apiVersion: "bootstrap.cluster.x-k8s.io/v1beta2",
          parts: ["MachineDeployment classes default-worker, batch-worker"],
          tooltip: [
            "KubeadmConfigTemplate (bootstrap.cluster.x-k8s.io/v1beta2): MachineDeployment classes default-worker, batch-worker",
          ],
        },
      ],
      more: 0,
      tooltip: [
        "KubeadmControlPlaneTemplate (controlplane.cluster.x-k8s.io/v1beta2): control plane",
        "KubeadmConfigTemplate (bootstrap.cluster.x-k8s.io/v1beta2): MachineDeployment classes default-worker, batch-worker",
      ],
    });
  });

  it.each([
    [1, 1, 0],
    [5, 5, 0],
    [7, 5, 2],
  ])("shows of %i definitions the first %i and %i more, and every one in the tooltip", (count, shown, more) => {
    const definitions = Array.from({ length: count }, (_, index) => definition(`Kind${index}`));
    const [row] = withPatches([{ name: "a", definitions }]);
    const { lines, more: rest, tooltip } = linesOf(row);

    expect([lines.length, rest, tooltip.length]).toEqual([shown, more, count]);
    expect(lines[0].tooltip).toEqual(["Kind0 (a.example.com/v1)"]);
  });

  it("has in its tooltip a line for each definition, of two with one selector too, as the cell draws them", () => {
    const [row] = withPatches([{ name: "a", definitions: [definition("A"), definition("A")] }]);
    const { lines, tooltip } = linesOf(row);

    expect(lines).toHaveLength(2);
    expect(tooltip).toEqual(lines.map((line) => line.tooltip[0]));
  });

  it("says a pattern as written, with what it matches in the tooltip once, and nothing more of a whole name", () => {
    const [row] = withPatches([
      {
        name: "a",
        definitions: [
          definition("A", { machineDeploymentClass: { names: ["*"] }, infrastructureCluster: true }),
          definition("B", {
            machinePoolClass: { names: ["default-*"] },
            machineDeploymentClass: { names: ["workers"] },
          }),
          definition("C", { machinePoolClass: { names: ["workers"] } }),
        ],
      },
    ]);
    const { lines, tooltip } = linesOf(row);

    expect(lines.map(textOf)).toEqual([
      "infrastructure cluster; MachineDeployment classes *",
      "MachineDeployment classes workers; MachinePool classes default-*",
      "MachinePool classes workers",
    ]);
    expect(lines.map((line) => line.tooltip.slice(1))).toEqual([[PATTERN], [PATTERN], []]);
    expect(tooltip).toEqual([...lines.map((line) => line.tooltip[0]), PATTERN]);
  });

  it("is N/A, with why, for an external patch, and for one that is neither inline nor external", () => {
    expect(detailsOf().patchRows[2].appliesTo).toEqual(
      said("N/A", "an external patch has no selector: its extension decides what it changes"),
    );
    expect(withPatches([{ name: "a" }])[0]).toMatchObject({
      form: said("N/A", "neither inline nor external"),
      appliesTo: said("N/A", "neither inline nor external"),
    });
  });

  it("gives way in the version of a line, then in the lines, which wrap, then in the name, of its four columns (P16)", () => {
    expect(PATCH_COLUMNS.map(({ title }) => title)).toEqual(["Name", "Form", "Enabled", "Applies to"]);
    expect(PATCHES_GIVE_WAY).toEqual(["applies-to-version", "applies-to-lines", "name"]);
  });
});

describe("the conditions of a class, and what no section holds (SPEC-0012, The details of a ClusterClass, 11; P1)", () => {
  it("are each with its weight and the lines of its message, RefVersionsUpToDate in each of its statuses", () => {
    const upToDate = (given: Given) =>
      detailsOf(given).conditions?.find(({ condition }) => condition.type === "RefVersionsUpToDate");
    const unknown = upToDate({
      change: (each) => withCondition(each, "RefVersionsUpToDate", { status: "Unknown", reason: "InternalError" }),
    });

    expect(detailsOf().conditions).toHaveLength(3);
    expect(upToDate({})?.condition.weight).toBe("Ok");
    expect(upToDate({ name: "topology-old-reference" })).toMatchObject({ condition: { weight: "Issue" } });
    expect(upToDate({ name: "topology-old-reference" })?.lines.length).toBeGreaterThan(0);
    expect(unknown?.condition.weight).toBe("Unknown");
  });

  it("are none while none is written", () => {
    expect(detailsOf({ change: (each) => ({ ...each, status: undefined }) }).conditions).toBeUndefined();
  });

  it("hold no text of the class but those that the decision lets a view show, in any place", () => {
    const objects = hostObjects([...fixtureSet("topology-states"), ...fixtureSetWithClass("topology-shared-class")]);
    const index = sourceOf(objects).index();
    const clusterClass = index.objects.clusterClasses.items.find((each) => each.metadata?.name === "topology-full");

    if (clusterClass === undefined) throw new Error("no class");

    const row = clusterClassRowOf(index, clusterClass, CAPTURE, new StatusMemo());

    expect(JSON.stringify(clusterClass)).toContain("never-shown");
    for (const countedIn of ["reads", "tree"] as const) {
      const details = JSON.stringify(clusterClassDetailsOf(row, countedIn, CAPTURE));

      expect(details).toContain("2 Clusters");
      expect(details).not.toContain("never-shown");
    }
  });
});
