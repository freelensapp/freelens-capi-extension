import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, fixtureSetWithClass, STATES } from "../../../test/fixture-sets";
import { hostObjects, RESOLVED, sourceOf } from "../../../test/view-sources";
import { clusterDetailsOf } from "./cluster-details";
import { topologySectionOf } from "./cluster-topology";
import { clusterPartsOf, indexContext, StatusMemo } from "./context";
import {
  planAskedOf,
  upgradeActionOf,
  upgradeClassOf,
  upgradeFormOf,
  upgradePreviewOf,
  upgradingFrom,
  upgradingOf,
  versionAskedIn,
} from "./upgrading";

import type { SourceOptions } from "../../../test/view-sources";
import type { ClusterObject } from "../status/index";
import type { UpgradeClass, UpgradeFacts, UpgradeForm, UpgradePart, Upgrading } from "./upgrading";

// The cases of SPEC-0025, "Tests", U2: whether a Cluster may be upgraded, on every set of the fixtures with a topology
// and on copies with one thing changed, then each row of the four tables of words, and the whole confirmation. Every
// sentence is written by hand.

type Fields = Record<string, any>;
type Offered = Extract<Upgrading, { state: "offered" }>;

const NOW = "v1.37.0";

/** The objects of a set by their kind, which a case changes before the view reads them. */
class Found {
  constructor(readonly objects: Fields[]) {}

  get cluster(): Fields {
    return this.one("Cluster");
  }

  get controlPlane(): Fields {
    return this.one("KubeadmControlPlane");
  }

  get topology(): Fields {
    return this.cluster.spec.topology;
  }

  get entries(): Fields[] {
    return this.topology.workers.machineDeployments;
  }

  one(kind: string): Fields {
    return this.objects.find((object) => object.kind === kind) as Fields;
  }

  annotate(annotations: Record<string, string>): void {
    this.cluster.metadata.annotations = { ...this.cluster.metadata.annotations, ...annotations };
  }

  remove(...kinds: string[]): void {
    this.objects.splice(0, this.objects.length, ...this.objects.filter(({ kind }) => !kinds.includes(kind)));
  }

  /** The entry md-0 and its object once more for each name, with its own annotations. */
  entriesOf(annotated: Record<string, Record<string, string>>): void {
    const [entry] = this.entries;
    const deployment = this.one("MachineDeployment");

    this.topology.workers.machineDeployments = Object.entries(annotated).map(([name, annotations]) => ({
      ...entry,
      name,
      metadata: { annotations },
    }));
    this.remove("MachineDeployment");
    for (const name of Object.keys(annotated)) {
      const copy = structuredClone(deployment);

      copy.metadata.name = `object-${name}`;
      copy.metadata.labels["topology.cluster.x-k8s.io/deployment-name"] = name;
      this.objects.push(copy);
    }
  }
}

type Change = (found: Found) => void;

function upgradingIn(state: string, change: Change = () => undefined, options: SourceOptions = {}, gone = false) {
  const found = new Found(structuredClone(fixtureSetWithClass(state)) as unknown as Fields[]);

  change(found);

  const objects = hostObjects(found.objects as never);
  const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;
  const index = indexContext(sourceOf(objects, options).objects());
  const parts = clusterPartsOf(index, cluster, CAPTURE, new StatusMemo());
  const details = clusterDetailsOf(parts, index, []);

  const section = topologySectionOf(details, parts, index);

  if (section === undefined) throw new Error(`${state} has no topology`);
  return upgradingOf(section, details, parts, index, gone);
}

function offeredIn(...given: Parameters<typeof upgradingIn>): Offered {
  const upgrading = upgradingIn(...given);

  if (upgrading.state !== "offered") throw new Error(JSON.stringify(upgrading));
  return upgrading;
}

function answerOf(upgrading: Upgrading): string {
  switch (upgrading.state) {
    case "none":
      return `none: ${upgrading.because}`;
    case "off":
      return upgrading.why;
    case "offered":
      return "offered";
  }
}

const answerIn = (...given: Parameters<typeof upgradingIn>) => answerOf(upgradingIn(...given));

const PAUSED =
  "This Cluster is paused. It would take the version, start nothing, and could not go back to v1.37.0. Resume it first.";
const CREATED = "The control plane is still being created.";
const HOOK =
  "Every part has v1.37.0, and the Cluster still waits for its hook AfterClusterUpgrade. Another version can be asked after it.";
const NOT_FINISHED =
  "The upgrade to v1.37.0 is not finished. Another version can be asked once every part has this one.";
const PINNED =
  "md-0 has a version of its own, which this release of Cluster API accepts and does not follow: the upgrade would take md-0 along.";
const NO_CLASS = "Its ClusterClass is not there, and no version can be asked without it.";
const NO_LATER = "The class lists no version after v1.37.0.";
const NOT_COMPARABLE = "The version of now cannot be compared with another.";
const LOADING = "Still reading its parts.";

describe("the button, on the Cluster of every set of the fixtures with a topology (P1, P2)", () => {
  const ANSWERS: Record<string, string> = {
    "control-plane-external-etcd": "offered",
    "control-plane-remediating": "offered",
    "control-plane-single": "offered",
    deleting: "none: deleting",
    healthy: "offered",
    "machine-pool-states": NOT_FINISHED,
    "machine-pool-without-machines": "offered",
    "machine-pools": "offered",
    "machine-states": "offered",
    "machine-without-node": "offered",
    paused: PAUSED,
    provisioning: CREATED,
    remediation: "offered",
    "rolling-out": "offered",
    "scaling-down": "offered",
    "scaling-up": "offered",
    "scaling-up-held": NOT_FINISHED,
    "topology-deferred": `${NOT_FINISHED} md-1 waits: its upgrade is held by md-1. md-2 waits: its upgrade is held by md-1.`,
    "topology-failed": "offered",
    "topology-hook-blocked": NOT_FINISHED,
    "topology-pending": NOT_FINISHED,
    "topology-shared-class": NO_LATER,
    "topology-states": `${NOT_FINISHED} md-1 waits: its upgrade is deferred.`,
    upgrading: NOT_FINISHED,
  };
  const withCluster = STATES.filter((state) => fixtureSet(state).some(({ kind }) => kind === "Cluster"));

  it.each(Object.entries(ANSWERS))("%s", (state, answer) => {
    expect(answerIn(state)).toBe(answer);
  });

  it("names every set that has a topology", () => {
    const withTopology = withCluster.filter((state) => {
      const cluster = fixtureSet(state).find(({ kind }) => kind === "Cluster") as Fields | undefined;

      return cluster?.spec.topology !== undefined;
    });

    expect(Object.keys(ANSWERS)).toEqual(withTopology);
  });
});

describe("no button (P1)", () => {
  it("is there for a Cluster that is not there any more, whatever it was", () => {
    for (const state of ["healthy", "deleting", "paused"]) {
      expect(answerIn(state, undefined, {}, true), state).toBe("none: gone");
    }
  });

  it("names the Cluster, also of one that is being deleted while it is paused", () => {
    const deleted = upgradingIn("paused", ({ cluster }) => {
      cluster.metadata.deletionTimestamp = "2025-12-31T23:59:00Z";
    });

    expect(deleted).toEqual({
      state: "none",
      object: { namespace: "freelens-capi-paused", name: "freelens-capi-paused" },
      because: "deleting",
    });
  });
});

describe("the button that is off, and the first case that holds (P2)", () => {
  const paused: Change = ({ cluster }) => {
    cluster.spec.paused = true;
  };
  const planned: Change = ({ cluster }) => {
    cluster.status.workers.upgradePlan = [{ version: "v1.38.0" }];
  };
  const hooked: Change = (found) => {
    planned(found);
    found.annotate({ "runtime.cluster.x-k8s.io/pending-hooks": "AfterClusterUpgrade" });
  };
  const notCreated: Change = ({ cluster }) => {
    const initialized = cluster.status.conditions.find(({ type }: Fields) => type === "ControlPlaneInitialized");

    initialized.status = "False";
    initialized.reason = "NotInitialized";
  };
  const pinned: Change = ({ entries }) => {
    entries[0].version = "v1.36.4";
  };
  const noClass: Change = (found) => found.remove("ClusterClass");
  // On every part too: a part with another version would be an upgrade.
  const notComparable: Change = (found) => {
    found.topology.version = "latest";
    found.controlPlane.spec.version = "latest";
    found.one("MachineDeployment").spec.template.spec.version = "latest";
  };
  const listing =
    (...versions: string[]): Change =>
    (found) => {
      found.one("ClusterClass").spec.kubernetesVersions = versions;
    };
  const all =
    (...changes: Change[]): Change =>
    (found) => {
      for (const change of changes) change(found);
    };

  it("says the pause, by the field and by the annotation, before a control plane that is being created", () => {
    expect(answerIn("healthy", paused)).toBe(PAUSED);
    expect(answerIn("healthy", (found) => found.annotate({ "cluster.x-k8s.io/paused": "" }))).toBe(PAUSED);
    expect(answerIn("healthy", all(paused, notCreated))).toBe(PAUSED);
  });

  it("says that the control plane is being created, before an upgrade, also with no control plane yet", () => {
    expect(answerIn("healthy", notCreated)).toBe(CREATED);
    expect(answerIn("healthy", all(notCreated, hooked))).toBe(CREATED);
    expect(
      answerIn(
        "healthy",
        all(notCreated, (found) => {
          delete found.cluster.spec.controlPlaneRef;
          found.remove("KubeadmControlPlane");
        }),
      ),
    ).toBe(CREATED);
  });

  it("is on while an initialized control plane has a new Machine, which the project accepts (F4)", () => {
    const { facts } = offeredIn("scaling-up");

    expect(facts.parts[0]).toMatchObject({ unwell: "Degraded", busy: "scaling up" });
  });

  it("says the hook once every part is done, and else that the upgrade is not finished", () => {
    expect(answerIn("healthy", hooked)).toBe(HOOK);
    expect(answerIn("healthy", planned)).toBe(NOT_FINISHED);
    expect(
      answerIn(
        "healthy",
        all(hooked, (found) => {
          found.annotate({ "runtime.cluster.x-k8s.io/pending-hooks": "AfterControlPlaneUpgrade" });
        }),
      ),
    ).toBe(NOT_FINISHED);
    expect(
      answerIn(
        "healthy",
        all(hooked, (found) => {
          found.one("MachineDeployment").spec.template.spec.version = "v1.36.4";
        }),
      ),
    ).toBe(NOT_FINISHED);
  });

  it("names no entry that has the version asked already, whatever its annotations", () => {
    expect(
      answerIn(
        "healthy",
        all(planned, ({ entries }) => {
          entries[0].metadata = { annotations: { "topology.cluster.x-k8s.io/defer-upgrade": "" } };
        }),
      ),
    ).toBe(NOT_FINISHED);
  });

  it("says an upgrade before an entry with a version of its own, and that before a class that is not there", () => {
    expect(answerIn("healthy", all(planned, pinned))).toMatch(/^The upgrade to v1\.37\.0 is not finished\./);
    expect(answerIn("healthy", pinned)).toBe(PINNED);
    expect(answerIn("healthy", all(pinned, noClass))).toBe(PINNED);
  });

  it("names each entry with a version of its own", () => {
    expect(
      answerIn("healthy", (found) => {
        found.entriesOf({ "md-0": {}, "md-1": {} });
        for (const entry of found.entries) entry.version = NOW;
      }),
    ).toBe(`${PINNED} ${PINNED.replaceAll("md-0", "md-1")}`);
  });

  it("says a class that is not there before a version that cannot be compared", () => {
    expect(answerIn("healthy", noClass)).toBe(NO_CLASS);
    expect(answerIn("healthy", all(noClass, notComparable))).toBe(NO_CLASS);
  });

  it("says that the class lists no later version, also with an extension, before what still loads", () => {
    const last = listing("v1.36.4", NOW);

    expect(answerIn("healthy", last)).toBe(NO_LATER);
    expect(answerIn("healthy", listing("v1.36.4", NOW, "v1.37.0+1"))).toBe(NO_LATER);
    expect(
      answerIn(
        "healthy",
        all(last, (found) => {
          found.one("ClusterClass").spec.upgrade = { external: { generateUpgradePlanExtension: "plan.extension" } };
        }),
      ),
    ).toBe(NO_LATER);
    expect(answerIn("healthy", last, { pending: ["machines"] })).toBe(NO_LATER);
    expect(answerIn("healthy", listing("v1.36.4", NOW, "v1.37.1"))).toBe("offered");
  });

  it("says that a version of now cannot be compared, also with a list, before what still loads", () => {
    expect(answerIn("healthy", notComparable, { pending: ["machines"] })).toBe(NOT_COMPARABLE);
    expect(answerIn("healthy", all(notComparable, listing(NOW)))).toBe(NOT_COMPARABLE);
    expect(
      upgradingIn("healthy", ({ topology }) => {
        delete topology.version;
      }),
    ).toMatchObject({ state: "off", why: NOT_COMPARABLE, from: null });
  });

  it.each(["machines", "machineDeployments", "clusterClasses", "kubeadmControlPlanes", "machinePools"] as const)(
    "waits for the %s that still load",
    (kind) => {
      expect(answerIn("healthy", undefined, { pending: [kind] })).toBe(LOADING);
    },
  );

  it("waits for the definition of the control plane", () => {
    const resolution = { ...RESOLVED.kubeadmControlPlanes, state: "pending" } as const;

    expect(answerIn("healthy", undefined, { resolutions: { kubeadmControlPlanes: resolution } })).toBe(LOADING);
  });

  it("waits for a class of another namespace alone", () => {
    const own = "freelens-capi-topology-shared-class";
    const filter = [own, "freelens-capi-topology-states"];

    expect(answerIn("topology-shared-class", undefined, { loaded: [own], filter })).toBe(LOADING);
  });

  it("keeps the request and the version of now, for a confirmation that is open", () => {
    expect(upgradingIn("healthy", paused)).toEqual({
      state: "off",
      object: { namespace: "freelens-capi-healthy", name: "freelens-capi-healthy" },
      why: PAUSED,
      target: {
        group: "cluster.x-k8s.io",
        version: "v1beta2",
        resource: "clusters",
        kind: "Cluster",
        namespace: "freelens-capi-healthy",
        name: "freelens-capi-healthy",
        uid: expect.stringMatching(/./),
      },
      from: NOW,
    });
  });
});

describe("what the confirmation of an offered upgrade rests on", () => {
  const REFUSED = { refused: true, message: "forbidden" };

  it("is the Cluster at its own version, its pause as it is, and the class with its versions", () => {
    const offered = offeredIn("healthy", ({ cluster }) => {
      cluster.metadata.uid = "uid-of-the-cluster";
    });

    expect(offered).toMatchObject({
      target: { group: "cluster.x-k8s.io", version: "v1beta2", resource: "clusters", uid: "uid-of-the-cluster" },
      from: NOW,
      paused: null,
      clusterClass: { state: "found", versions: [], extension: false },
      classTarget: { namespace: "freelens-capi-healthy", name: "quick-start" },
    });
    expect(
      offeredIn("healthy", (found) => {
        found.cluster.spec.paused = false;
        found.one("ClusterClass").spec.kubernetesVersions = [NOW, "", 7, "v1.38.0"];
        found.one("ClusterClass").spec.upgrade = { external: { generateUpgradePlanExtension: "plan.extension" } };
      }),
    ).toMatchObject({
      paused: false,
      clusterClass: { state: "found", versions: [NOW, "v1.38.0"], extension: true },
    });
  });

  it("asks for a class of another namespace that the view does not read, and for one that was refused", () => {
    const own = ["freelens-capi-topology-shared-class"];

    expect(offeredIn("topology-shared-class", undefined, { loaded: own })).toMatchObject({
      clusterClass: { state: "reading" },
      classTarget: { namespace: "freelens-capi-topology-states", name: "topology-full" },
    });
    expect(offeredIn("healthy", undefined, { failures: { clusterClasses: [REFUSED] } }).clusterClass).toEqual({
      state: "reading",
    });
  });

  it("is each part with its Machines by their owners, and how it takes a version", () => {
    const { parts } = offeredIn("machine-pools").facts;

    expect(parts).toEqual([
      {
        role: "control-plane",
        kind: "KubeadmControlPlane",
        name: "freelens-capi-machine-pools-ft5nz",
        absent: undefined,
        now: NOW,
        count: 1,
        machines: ["freelens-capi-machine-pools-ft5nz-q58rs"],
        way: { by: "kubeadm", newFirst: true },
        keptBack: undefined,
        unwell: "Degraded",
        busy: undefined,
        paused: false,
      },
      {
        role: "workers",
        kind: "MachinePool",
        name: "mp-0",
        absent: undefined,
        now: NOW,
        count: 1,
        machines: ["worker-bpnyd0"],
        way: { by: "pool" },
        keptBack: undefined,
        unwell: "Unhealthy",
        busy: undefined,
        paused: false,
      },
    ]);
  });

  it("has the Machines of a MachineDeployment through its MachineSets, in the order of their names", () => {
    const [, workers] = offeredIn("healthy").facts.parts;

    expect(workers).toMatchObject({
      count: 2,
      way: { by: "rolling", limits: "max surge 1, max unavailable 0" },
      unwell: undefined,
    });
    expect(workers.machines).toHaveLength(2);
    expect(workers.machines).toEqual([...(workers.machines ?? [])].sort());
  });

  it("has the replicas asked, with no names, for Machines that were not read and for a MachinePool with none", () => {
    const { parts } = offeredIn("healthy", undefined, { failures: { machines: [REFUSED] } }).facts;

    expect(parts.map(({ count, machines }) => [count, machines])).toEqual([
      [1, undefined],
      [2, undefined],
    ]);
    expect(offeredIn("machine-pool-without-machines").facts.parts[1]).toMatchObject({ count: 1, machines: undefined });
  });

  it("says a part with no object and one that was not read in the words of the table", () => {
    const [, gone] = offeredIn("healthy", (found) => found.remove("MachineDeployment")).facts.parts;
    const [, unread] = offeredIn("healthy", undefined, { failures: { machineDeployments: [REFUSED] } }).facts.parts;

    expect(gone).toMatchObject({ absent: "no object yet", now: undefined, count: undefined, machines: undefined });
    expect(unread.absent).toMatch(/^Not read\. ./);
  });

  it.each([
    [0, false],
    ["0", false],
    ["0%", false],
    [1, true],
    [undefined, true],
  ])("replaces the old Machine of a kubeadm control plane first at a max surge of %j: %s", (maxSurge, newFirst) => {
    const { parts } = offeredIn("healthy", ({ controlPlane }) => {
      controlPlane.spec.rollout = { strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge } } };
    }).facts;

    expect(parts[0].way).toEqual({ by: "kubeadm", newFirst });
  });

  it("has the limits of a MachineDeployment as written, and OnDelete", () => {
    const wayWith = (strategy: Fields) =>
      offeredIn("healthy", (found) => {
        found.one("MachineDeployment").spec.rollout = { strategy };
      }).facts.parts[1].way;

    expect(wayWith({ type: "RollingUpdate", rollingUpdate: { maxSurge: "25%", maxUnavailable: 2 } })).toEqual({
      by: "rolling",
      limits: "max surge 25%, max unavailable 2",
    });
    expect(wayWith({ type: "RollingUpdate" })).toEqual({
      by: "rolling",
      limits: "max surge N/A, max unavailable N/A",
    });
    expect(wayWith({ type: "OnDelete" })).toEqual({ by: "on-delete" });
  });

  it("knows before an upgrade which entries an annotation keeps back, the holder among them (F9)", () => {
    const HOLD = { "topology.cluster.x-k8s.io/hold-upgrade-sequence": "" };
    const DEFER = { "topology.cluster.x-k8s.io/defer-upgrade": "" };
    const { parts } = offeredIn("healthy", (found) => {
      found.entriesOf({ "md-0": {}, "md-1": DEFER, "md-2": HOLD, "md-3": {}, "md-4": DEFER, "md-5": HOLD, "md-6": {} });
    }).facts;

    expect(parts.map(({ keptBack }) => keptBack)).toEqual([
      undefined,
      undefined,
      { by: "defer" },
      { by: "hold", entry: "md-2" },
      { by: "hold", entry: "md-2" },
      { by: "defer" },
      { by: "hold", entry: "md-5" },
      { by: "hold", entry: "md-5" },
    ]);
  });

  it("does not hold a MachinePool by a MachineDeployment", () => {
    const { parts } = offeredIn("machine-pools", ({ topology }) => {
      topology.workers.machineDeployments = [
        {
          class: "default-worker",
          name: "md-0",
          metadata: { annotations: { "topology.cluster.x-k8s.io/hold-upgrade-sequence": "" } },
        },
      ];
    }).facts;

    expect(parts.map(({ name, keptBack }) => [name, keptBack]).slice(1)).toEqual([
      ["md-0", { by: "hold", entry: "md-0" }],
      ["mp-0", undefined],
    ]);
  });

  it.each([
    [undefined, 1],
    ["3", 3],
    ["0", 1],
    ["many", 1],
    ["1.5", 1],
  ])("reads the concurrency %j as %i", (value, concurrency) => {
    const change: Change = (found) =>
      value === undefined ? undefined : found.annotate({ "topology.cluster.x-k8s.io/upgrade-concurrency": value });

    expect(offeredIn("healthy", change).facts.concurrency).toBe(concurrency);
  });

  it("has the control plane for the check at the version of its definition, and none that was not read (P7)", () => {
    const { controlPlane } = offeredIn("healthy", (found) => {
      found.controlPlane.metadata.uid = "uid-of-the-control-plane";
    }).facts;

    expect(controlPlane).toEqual({
      target: {
        group: "controlplane.cluster.x-k8s.io",
        version: "v1beta2",
        resource: "kubeadmcontrolplanes",
        kind: "KubeadmControlPlane",
        namespace: "freelens-capi-healthy",
        name: "freelens-capi-healthy-d2lgq",
        uid: "uid-of-the-control-plane",
      },
      version: NOW,
    });
    expect(
      offeredIn("healthy", undefined, { failures: { kubeadmControlPlanes: [REFUSED] } }).facts.controlPlane,
    ).toBeUndefined();
  });

  it("has a control plane of another provider, at the version of its contract, in its own way", () => {
    const { controlPlane, parts } = offeredIn("healthy", (found) => {
      const kamaji = structuredClone(fixtureSet("kamaji-healthy")).find(
        ({ kind }) => kind === "KamajiControlPlane",
      ) as unknown as Fields;

      kamaji.metadata.namespace = found.cluster.metadata.namespace;
      kamaji.spec.version = NOW;
      found.objects.push(kamaji);
      found.cluster.spec.controlPlaneRef = {
        apiGroup: "controlplane.cluster.x-k8s.io",
        kind: "KamajiControlPlane",
        name: kamaji.metadata.name,
      };
    }).facts;

    expect(controlPlane?.target).toMatchObject({
      version: "v1alpha2",
      resource: "kamajicontrolplanes",
      kind: "KamajiControlPlane",
    });
    expect(parts[0]).toMatchObject({ kind: "KamajiControlPlane", way: { by: "provider" } });
  });

  it("has the marks of the model: a topology that fails, a rollout, a pause of one part, a workload not reached", () => {
    expect(offeredIn("topology-failed").facts.failing).toBe(true);
    expect(offeredIn("healthy").facts).toMatchObject({ failing: false, unreachable: false });
    expect(offeredIn("machine-states").facts.parts[0].busy).toBe("rolling out and scaling up");
    expect(
      offeredIn("healthy", ({ controlPlane }) => {
        controlPlane.metadata.annotations = { "cluster.x-k8s.io/paused": "" };
      }).facts.parts.map(({ paused }) => paused),
    ).toEqual([true, false]);
    // Of its rollouts too, also with every Machine up to date, as they are until the upgrade comes to it; and by that
    // field of a MachineDeployment alone.
    for (const type of ["RollingUpdate", "OnDelete"]) {
      const { facts } = offeredIn("healthy", (found) => {
        Object.assign(found.one("MachineDeployment").spec, { paused: true, rollout: { strategy: { type } } });
        found.controlPlane.spec.paused = true;
      });

      expect(facts.parts.map(({ paused }) => paused)).toEqual([false, true]);
    }
    expect(
      offeredIn("healthy", ({ cluster }) => {
        cluster.status.conditions = [
          ...cluster.status.conditions.filter(({ type }: Fields) => type !== "RemoteConnectionProbe"),
          { type: "RemoteConnectionProbe", status: "False", reason: "ProbeFailed" },
        ];
      }).facts.unreachable,
    ).toBe(true);
  });

  it("has the keys of the annotations of F11 and of G9, and the last manager of the version", () => {
    const hook = "before-upgrade.hook.cluster.cluster.x-k8s.io";
    const { facts } = offeredIn("healthy", (found) => {
      found.annotate({
        [`${hook}/window`]: "a value",
        [`${hook}/audit`]: "a value",
        "unsafe.topology.cluster.x-k8s.io/disable-update-version-check": "",
        "unsafe.topology.cluster.x-k8s.io/disable-update-class-name-check": "",
      });
      found.cluster.metadata.managedFields = [
        { manager: "a-pipeline", operation: "Update", fieldsV1: { "f:spec": { "f:topology": { "f:version": {} } } } },
      ];
    });

    expect(facts).toMatchObject({
      holdingKeys: [`${hook}/audit`, `${hook}/window`],
      unsafeKeys: ["unsafe.topology.cluster.x-k8s.io/disable-update-version-check"],
      writer: "a-pipeline",
    });
    expect(offeredIn("healthy").facts).toMatchObject({ holdingKeys: [], unsafeKeys: [], writer: undefined });
  });
});

// The Cluster of the mock of the spec, by hand: a control plane of three Machines, md-0 of twelve, md-1 deferred.
const machinesOf = (name: string, count: number) => Array.from({ length: count }, (_, at) => `${name}-${at}`);

const CONTROL_PLANE: UpgradePart = {
  role: "control-plane",
  kind: "KubeadmControlPlane",
  name: "md-x",
  absent: undefined,
  now: "v1.35.2",
  count: 3,
  machines: machinesOf("md-x", 3),
  way: { by: "kubeadm", newFirst: true },
  keptBack: undefined,
  unwell: undefined,
  busy: undefined,
  paused: false,
};

const workersPart = (name: string, change: Partial<UpgradePart> = {}): UpgradePart => ({
  ...CONTROL_PLANE,
  role: "workers",
  kind: "MachineDeployment",
  name,
  count: 2,
  machines: machinesOf(name, 2),
  way: { by: "rolling", limits: "max surge 1, max unavailable 0" },
  ...change,
});

const poolPart = (name: string, change: Partial<UpgradePart> = {}): UpgradePart =>
  workersPart(name, { kind: "MachinePool", way: { by: "pool" }, ...change });

const DEFERRED: Partial<UpgradePart> = { keptBack: { by: "defer" } };

const CLUSTER = {
  group: "cluster.x-k8s.io",
  version: "v1beta2",
  resource: "clusters",
  kind: "Cluster",
  namespace: "default",
  name: "md",
  uid: "uid-of-the-cluster",
};
const OWNER = {
  group: "controlplane.cluster.x-k8s.io",
  version: "v1beta2",
  resource: "kubeadmcontrolplanes",
  kind: "KubeadmControlPlane",
  namespace: "default",
  name: "md-x",
  uid: "uid-of-the-control-plane",
};

const FACTS: UpgradeFacts = {
  parts: [CONTROL_PLANE, workersPart("md-0")],
  concurrency: 1,
  controlPlane: { target: OWNER, version: "v1.35.2" },
  failing: false,
  unreachable: false,
  holdingKeys: [],
  unsafeKeys: [],
  writer: undefined,
};

const listing = (...versions: string[]): UpgradeClass => ({ state: "found", versions, extension: false });

const LISTED = listing("v1.35.2", "v1.36.3", "v1.36.4", "v1.37.0");
const PLAIN = listing();
const EXTENSION: UpgradeClass = { state: "found", versions: [], extension: true };
const NOT_READ: UpgradeClass = { state: "not-read" };

const offeredWith = (facts: Partial<UpgradeFacts> = {}, from = "v1.35.2"): Offered => ({
  state: "offered",
  object: { namespace: "default", name: "md" },
  target: CLUSTER,
  from,
  paused: null,
  clusterClass: LISTED,
  classTarget: { namespace: "default", name: "quick-start" },
  facts: { ...FACTS, ...facts },
});

const OFF: Upgrading = {
  state: "off",
  object: { namespace: "default", name: "md" },
  why: "This Cluster is paused.",
  target: CLUSTER,
  from: "v1.35.2",
};
const noneOf = (because: "gone" | "deleting"): Upgrading => ({
  state: "none",
  object: { namespace: "default", name: "md" },
  because,
});

describe("the class from the one GET of the dialog ('The class')", () => {
  it("has the versions and the extension alone, and is not there or not read otherwise", () => {
    expect(
      upgradeClassOf({
        state: "found",
        object: {
          spec: {
            kubernetesVersions: ["v1.36.4", "", null, "v1.37.0"],
            upgrade: { external: { generateUpgradePlanExtension: "plan.extension" } },
            variables: [{ name: "secret" }],
          },
        },
      }),
    ).toEqual({ state: "found", versions: ["v1.36.4", "v1.37.0"], extension: true });
    expect(upgradeClassOf({ state: "found", object: { spec: {} } })).toEqual(PLAIN);
    expect(
      upgradeClassOf({
        state: "found",
        object: { spec: { upgrade: { external: { generateUpgradePlanExtension: "" } } } },
      }),
    ).toEqual(PLAIN);
    expect(upgradeClassOf({ state: "found", object: "text" })).toEqual(NOT_READ);
    expect(upgradeClassOf({ state: "not-found" })).toEqual({ state: "not-there" });
    expect(upgradeClassOf({ state: "not-read" })).toEqual(NOT_READ);
  });
});

describe("the form (P3)", () => {
  it("is one choice among the later versions of the list, also with an extension", () => {
    const choice = {
      state: "choice",
      choices: [
        { version: "v1.36.3", off: undefined },
        { version: "v1.36.4", off: undefined },
        { version: "v1.37.0", off: undefined },
      ],
    };

    expect(upgradeFormOf(offeredWith(), LISTED)).toEqual(choice);
    expect(upgradeFormOf(offeredWith(), { ...LISTED, extension: true } as UpgradeClass)).toEqual(choice);
    expect(upgradeFormOf(OFF, LISTED)).toEqual(choice);
  });

  it("has a choice off whose plan would skip a minor, with its words", () => {
    expect(upgradeFormOf(offeredWith(), listing("v1.35.2", "v1.35.3", "v1.37.0"))).toEqual({
      state: "choice",
      choices: [
        { version: "v1.35.3", off: undefined },
        {
          version: "v1.37.0",
          off: "The class lists no version of v1.36, and a control plane takes one minor at a time.",
        },
      ],
    });
  });

  it("is a text field with the hint of its case, and waits for the class", () => {
    const now = offeredWith({}, "v1.36.4");

    expect(upgradeFormOf(now, PLAIN)).toEqual({ state: "text", hint: "After v1.36.4, up to v1.37." });
    expect(upgradeFormOf(now, EXTENSION)).toEqual({ state: "text", hint: "After v1.36.4." });
    expect(upgradeFormOf(now, NOT_READ)).toEqual({
      state: "text",
      hint: "After v1.36.4. Which versions the ClusterClass allows is not known here.",
    });
    expect(upgradeFormOf(now, { state: "reading" })).toEqual({ state: "reading" });
    expect(upgradeFormOf(noneOf("deleting"), PLAIN)).toEqual({ state: "text", hint: "" });
  });

  it("asks what is typed with its v, and nothing while the class is read", () => {
    const text: UpgradeForm = { state: "text", hint: "" };

    expect(versionAskedIn(text, " 1.37.0 ")).toBe("v1.37.0");
    expect(versionAskedIn(text, "v1.37.0")).toBe("v1.37.0");
    expect(versionAskedIn(text, "  ")).toBe("");
    expect(versionAskedIn({ state: "reading" }, "v1.37.0")).toBe("");
  });

  it("asks the choice, and by itself the one that is alone and on", () => {
    const one = { version: "v1.36.4", off: undefined };
    const other = { version: "v1.37.0", off: undefined };

    expect(versionAskedIn({ state: "choice", choices: [one] }, "")).toBe("v1.36.4");
    expect(versionAskedIn({ state: "choice", choices: [one, other] }, "")).toBe("");
    expect(versionAskedIn({ state: "choice", choices: [one, other] }, "v1.37.0")).toBe("v1.37.0");
    expect(versionAskedIn({ state: "choice", choices: [{ ...one, off: "why" }] }, "")).toBe("");
    expect(versionAskedIn({ state: "choice", choices: [] }, "")).toBe("");
  });
});

const problemOf = (upgrading: Upgrading, clusterClass: UpgradeClass, input: string) =>
  upgradeActionOf(upgrading, clusterClass, input).problem;

describe("what the form refuses (P3)", () => {
  const now = offeredWith({}, "v1.36.4");

  it.each([
    ["", "Write the whole version, such as v1.37.0."],
    ["v1.37", "Write the whole version, such as v1.37.0."],
    ["latest", "Write the whole version, such as v1.37.0."],
    ["1.36.4", "It is the version of now."],
    ["v1.36.3", "It comes before v1.36.4, and a version cannot go back."],
    ["v1.36.4-rc.1", "It comes before v1.36.4, and a version cannot go back."],
    ["v1.38.0", "At most one minor at a time: up to v1.37."],
    ["v2.0.0", "At most one minor at a time: up to v1.37."],
    ["v1.36.4+vendor", undefined],
    ["1.37.9", undefined],
  ])("refuses %j with a class that has neither a list nor an extension: %s", (input, words) => {
    expect(problemOf(now, PLAIN, input)).toBe(words);
    expect(planAskedOf(now, PLAIN, input) === undefined).toBe(words !== undefined);
  });

  it("refuses another build metadata alone with a class that was not read, and takes it with an extension (F8)", () => {
    const build = offeredWith({}, "v1.36.4+2");
    const unknown = "Whether the class allows this is not known: it could not be read.";

    for (const input of ["v1.36.4+3", "v1.36.4+vendor"]) {
      expect(problemOf(build, NOT_READ, input), input).toBe(unknown);
      expect(problemOf(build, EXTENSION, input), input).toBeUndefined();
      expect(problemOf(build, PLAIN, input), input).toBeUndefined();
    }
    expect(problemOf(build, NOT_READ, "v1.36.4+1")).toBe("It comes before v1.36.4+2, and a version cannot go back.");
  });

  it("takes more than one minor when the class was not read, or has an extension", () => {
    expect(planAskedOf(now, NOT_READ, "v1.39.0")).toEqual({ state: "not-known", because: "not-read" });
    expect(planAskedOf(now, EXTENSION, "v1.39.0")).toEqual({ state: "not-known", because: "extension" });
  });

  it("asks for a choice, and says why one is off", () => {
    expect(problemOf(offeredWith(), LISTED, "")).toBe("Choose a version.");
    expect(problemOf(offeredWith(), LISTED, "v1.36.9")).toBe("Choose a version.");
    expect(problemOf(offeredWith(), listing("v1.35.3", "v1.37.0"), "v1.37.0")).toBe(
      "The class lists no version of v1.36, and a control plane takes one minor at a time.",
    );
    expect(problemOf(offeredWith(), listing("v1.35.2", "v1.36.4"), "")).toBeUndefined();
  });

  it("says a class that the GET did not find, or that lists no later version, as the button does", () => {
    expect(problemOf(offeredWith(), { state: "not-there" }, "v1.36.4")).toBe(NO_CLASS);
    expect(problemOf(offeredWith(), listing("v1.35.2"), "")).toBe("The class lists no version after v1.35.2.");
  });

  it("still lists the write beside a problem, to follow the version of now, and nothing else", () => {
    const refused = upgradeActionOf(offeredWith({ writer: "a-pipeline" }), LISTED, "");

    expect(refused).toMatchObject({ confirm: "Upgrade", then: [], notUndone: [] });
    expect(refused.writes).toMatchObject([{ from: "v1.35.2", to: "v1.35.2" }]);
    expect(refused).not.toHaveProperty("acknowledge");
    expect(refused).not.toHaveProperty("check");
    expect(refused).not.toHaveProperty("lists");
    expect(upgradePreviewOf(offeredWith(), LISTED, "")).toBeUndefined();
  });
});

describe("the confirmation of the mock of the spec", () => {
  const mock = offeredWith({
    parts: [
      CONTROL_PLANE,
      workersPart("md-0", { count: 12, machines: machinesOf("md-0", 12) }),
      workersPart("md-1", DEFERRED),
    ],
  });

  it("writes the version alone, after its proofs, checks the first step, and says the rest (P4, P7 to P9)", () => {
    expect(upgradeActionOf(mock, LISTED, "v1.37.0")).toEqual({
      writes: [
        {
          verb: "patch",
          target: CLUSTER,
          guards: [{ path: "/spec/paused", value: null, toEnter: true }],
          path: "/spec/topology/version",
          label: "spec.topology.version",
          from: "v1.35.2",
          to: "v1.37.0",
          noun: "version",
        },
      ],
      check: {
        verb: "patch",
        target: OWNER,
        guards: [],
        path: "/spec/version",
        label: "spec.version",
        from: "v1.35.2",
        to: "v1.36.4",
        noun: "version",
      },
      checkWords: {
        checking: "Checking the version with the control plane. Nothing is written.",
        refused: "The control plane would refuse this. Nothing was written.",
        notChecked: {
          before: "Not checked with the control plane:",
          after: "If it refuses v1.36.4, the upgrade does not start, and the version cannot go back.",
        },
      },
      lists: [
        {
          title: "Look at this first",
          tone: "warning",
          lines: [
            "md-1 stays at v1.35.2: its upgrade is deferred. Until that annotation is removed the upgrade is not finished, no other version can be asked, and a Machine of it that is lost is not replaced.",
          ],
        },
      ],
      then: [
        "Each step waits for the one before.",
        "The workers go one MachineDeployment at a time.",
        "A Node is drained before its Machine goes: what runs there moves to other Nodes, and a Pod that may not move can hold the upgrade there.",
        "Until its turn a part gets no other change of the topology, and a MachineDeployment makes no new Machine: one that is lost is not replaced.",
      ],
      others: [],
      othersTitle: "Who else writes this version",
      notUndone: [
        "The version cannot go back to v1.35.2, not even before the first Machine is replaced.",
        "If the control plane cannot reach v1.37.0 the upgrade stops there, and no other version can be asked.",
        "A pause of the Cluster stops the upgrade where it is, and takes nothing back.",
      ],
      acknowledge: { label: "I know that this cannot be taken back.", of: expect.any(String) },
      confirm: "Upgrade to v1.37.0",
      accepted: "Asked for Kubernetes v1.37.0 for Cluster md. The section Topology of its details shows how far it is.",
      acceptedLate: "The cluster has the version: v1.37.0 is asked for Cluster md.",
    });
  });

  it("shows the steps and a row for each part (P5, P6)", () => {
    expect(upgradePreviewOf(mock, LISTED, "v1.37.0")).toEqual({
      steps: [
        { part: "Control plane", version: "v1.36.4" },
        { part: "Control plane", version: "v1.37.0" },
        { part: "Workers", version: "v1.37.0" },
      ],
      noSteps: undefined,
      rows: [
        {
          key: "KubeadmControlPlane/md-x",
          part: "KubeadmControlPlane md-x",
          now: "v1.35.2",
          count: "3",
          names: ["md-x-0", "md-x-1", "md-x-2"],
          happens: "Replaced at steps 1 and 2, one at a time, each new one first",
        },
        {
          key: "MachineDeployment/md-0",
          part: "MachineDeployment md-0",
          now: "v1.35.2",
          count: "12",
          names: machinesOf("md-0", 12),
          happens: "Replaced at step 3, max surge 1, max unavailable 0",
        },
        {
          key: "MachineDeployment/md-1",
          part: "MachineDeployment md-1",
          now: "v1.35.2",
          count: "2",
          names: ["md-1-0", "md-1-1"],
          happens: "Stays: its upgrade is deferred",
        },
      ],
      notKnown:
        "Not known from here: whether v1.37.0 exists and a machine image has it, how long it takes, whether an extension holds a step, whether a Machine is updated in place, and what the class changes with the version.",
    });
  });
});

describe("the preview of the other parts and of a plan that is not known (P5, P6)", () => {
  const happens = (parts: readonly UpgradePart[], clusterClass: UpgradeClass = LISTED, input = "v1.37.0") =>
    upgradePreviewOf(offeredWith({ parts }), clusterClass, input)?.rows.map((row) => row.happens);

  it("says of each kind and strategy what happens to it", () => {
    expect(
      happens([
        { ...CONTROL_PLANE, way: { by: "kubeadm", newFirst: false } },
        workersPart("md-0", { way: { by: "on-delete" } }),
        workersPart("md-1", { keptBack: { by: "hold", entry: "md-1" } }),
        poolPart("mp-0"),
      ]),
    ).toEqual([
      "Replaced at steps 1 and 2, one at a time, each old one first",
      "Waits for you to delete its Machines.",
      "Stays: its upgrade is held by md-1",
      "Its infrastructure provider replaces its machines.",
    ]);
    expect(happens([{ ...CONTROL_PLANE, kind: "KamajiControlPlane", way: { by: "provider" } }])).toEqual([
      "At steps 1 and 2. Its provider upgrades it in its own way.",
    ]);
  });

  it("names every step of the workers, a stop included", () => {
    const list = listing("v1.36.0", "v1.37.0", "v1.38.0", "v1.39.0");

    expect(happens([CONTROL_PLANE, workersPart("md-0")], list, "v1.39.0")).toEqual([
      "Replaced at steps 1, 2, 3 and 5, one at a time, each new one first",
      "Replaced at steps 4 and 6, max surge 1, max unavailable 0",
    ]);
  });

  it("says why there is no step, and what happens with none", () => {
    const noSteps = (clusterClass: UpgradeClass) => {
      const preview = upgradePreviewOf(offeredWith(), clusterClass, "v1.36.4");

      return [preview?.steps, preview?.noSteps];
    };

    expect(noSteps(EXTENSION)).toEqual([
      [],
      "The class asks an extension for the steps: they are known once the upgrade starts.",
    ]);
    expect(noSteps(NOT_READ)).toEqual([[], "The steps are not known: the ClusterClass could not be read."]);
    expect(happens([CONTROL_PLANE, workersPart("md-0")], NOT_READ)).toEqual([
      "Replaced, one at a time, each new one first",
      "Replaced, max surge 1, max unavailable 0",
    ]);
    expect(happens([{ ...CONTROL_PLANE, way: { by: "provider" } }], NOT_READ)).toEqual([
      "Its provider upgrades it in its own way.",
    ]);
  });

  it("says a part with no object, one that was not read, and a number with no names", () => {
    const rows = upgradePreviewOf(
      offeredWith({
        parts: [
          {
            ...CONTROL_PLANE,
            kind: undefined,
            name: "",
            absent: "no object yet",
            count: undefined,
            machines: undefined,
          },
          workersPart("md-0", { machines: undefined }),
          poolPart("mp-0", { absent: "Not read. Why.", now: undefined, count: 0, machines: [] }),
        ],
      }),
      LISTED,
      "v1.36.4",
    )?.rows;

    expect(rows).toEqual([
      {
        key: "control-plane/",
        part: "Control plane",
        now: "no object yet",
        count: "N/A",
        names: undefined,
        happens: "N/A",
      },
      {
        key: "MachineDeployment/md-0",
        part: "MachineDeployment md-0",
        now: "v1.35.2",
        count: "2",
        names: undefined,
        happens: "Replaced at step 2, max surge 1, max unavailable 0",
      },
      {
        key: "MachinePool/mp-0",
        part: "MachinePool mp-0",
        now: "Not read. Why.",
        count: "0",
        names: undefined,
        happens: "N/A",
      },
    ]);
  });
});

describe("Look at this first (P8)", () => {
  const linesOf = (facts: Partial<UpgradeFacts>, clusterClass: UpgradeClass = LISTED, input = "v1.36.4") =>
    upgradeActionOf(offeredWith(facts), clusterClass, input).lists?.flatMap(({ lines }) => lines);
  const withParts = (...parts: UpgradePart[]) => linesOf({ parts });

  it("is not there with nothing to say", () => {
    expect(linesOf({})).toBeUndefined();
  });

  it("says a control plane that is not well, and one that is busy, in this order", () => {
    expect(withParts({ ...CONTROL_PLANE, unwell: "Degraded", busy: "rolling out" })).toEqual([
      "The control plane is Degraded. It replaces a Machine only while the others are well, so the upgrade can wait, or stop halfway.",
      "The control plane is rolling out already: the upgrade adds to it.",
    ]);
  });

  it("says of another control plane that is not well no way of replacing its Machines, which it may not have", () => {
    const other: UpgradePart = { ...CONTROL_PLANE, kind: "KamajiControlPlane", way: { by: "provider" } };

    expect(withParts({ ...other, unwell: "Unhealthy" })).toEqual([
      "The control plane is Unhealthy: the upgrade can wait, or stop halfway.",
    ]);
  });

  it("says the workers that are not well by their health, and none that is not replaced", () => {
    expect(
      withParts(
        CONTROL_PLANE,
        workersPart("md-0", { unwell: "Degraded" }),
        workersPart("md-1", { unwell: "Unhealthy" }),
        poolPart("mp-0", { unwell: "Degraded" }),
      ),
    ).toEqual([
      "md-0 and mp-0 are Degraded: their replacement can stop, and what comes after them waits.",
      "md-1 is Unhealthy: its replacement can stop, and what comes after it waits.",
    ]);
    expect(withParts(CONTROL_PLANE, workersPart("md-0", { unwell: "Degraded", ...DEFERRED }))).toHaveLength(1);
  });

  it("says a part that is paused by itself", () => {
    expect(withParts({ ...CONTROL_PLANE, paused: true }, workersPart("md-0", { paused: true }))).toEqual([
      "KubeadmControlPlane md-x is paused: it replaces nothing until its pause ends, and what comes after it can wait until then.",
      "md-0 is paused: it replaces nothing until its pause ends, and what comes after it can wait until then.",
    ]);
    expect(
      withParts(CONTROL_PLANE, workersPart("md-0", { paused: true }), workersPart("md-1", { paused: true })),
    ).toEqual([
      "md-0 and md-1 are paused: they replace nothing until their pause ends, and what comes after them can wait until then.",
    ]);
  });

  it("does not say that the others can wait for a paused part with no Machine, nor for one that is kept back too", () => {
    const empty = { count: 0, machines: [] };

    expect(
      withParts(
        CONTROL_PLANE,
        workersPart("md-0", { paused: true, ...empty }),
        workersPart("md-1", { paused: true }),
        poolPart("mp-0", { paused: true, ...empty }),
      ),
    ).toEqual([
      "md-1 is paused: it replaces nothing until its pause ends, and what comes after it can wait until then.",
      "md-0 and mp-0 are paused: they replace nothing until their pause ends.",
    ]);
    for (const keptBack of [{ by: "defer" }, { by: "hold", entry: "md-0" }] as const) {
      expect(withParts(CONTROL_PLANE, workersPart("md-0", { paused: true, keptBack }))?.[0]).toBe(
        "md-0 is paused: it replaces nothing until its pause ends.",
      );
    }
    // How many it has was not read.
    expect(
      withParts(CONTROL_PLANE, workersPart("md-0", { paused: true, count: undefined, machines: undefined })),
    ).toEqual([
      "md-0 is paused: it replaces nothing until its pause ends, and what comes after it can wait until then.",
    ]);
  });

  it("says a topology that fails, and a workload cluster not reached only with a MachinePool (F3)", () => {
    const failing =
      "The topology of the Cluster is failing, as the row Reconciled says. The version would be taken, and nothing starts until that is solved.";

    expect(linesOf({ failing: true, unreachable: true })).toEqual([failing]);
    expect(linesOf({ failing: true, unreachable: true, parts: [CONTROL_PLANE, poolPart("mp-0")] })).toEqual([
      failing,
      "The workload cluster is not reached, and with MachinePools Cluster API refuses an upgrade then.",
    ]);
  });

  it("says that nothing is checked, once: with an extension, a class not read, a control plane not read", () => {
    const extension =
      "Nothing checks v1.36.4 before the write: the class asks its extension for the steps after it. If the extension or the control plane refuses, the upgrade does not go on, and the version cannot go back.";
    const noClass =
      "Not checked with the control plane: the ClusterClass could not be read. If it refuses v1.36.4, the upgrade does not start, and the version cannot go back.";

    for (const facts of [{}, { controlPlane: undefined }]) {
      expect(linesOf(facts, EXTENSION)).toEqual([extension]);
      expect(linesOf(facts, NOT_READ)).toEqual([noClass]);
    }
    // By the first step, which the control plane would refuse.
    expect(linesOf({ controlPlane: undefined }, LISTED, "v1.37.0")).toEqual([
      "Not checked with the control plane: the control plane could not be read. If it refuses v1.36.4, the upgrade does not start, and the version cannot go back.",
    ]);
  });

  it("checks nothing with no step or no control plane, and never says both", () => {
    for (const [facts, clusterClass] of [
      [{}, EXTENSION],
      [{}, NOT_READ],
      [{ controlPlane: undefined }, LISTED],
    ] as const) {
      const action = upgradeActionOf(offeredWith(facts), clusterClass, "v1.36.4");

      expect(action.check).toBeUndefined();
      expect(action.checkWords).toBeUndefined();
    }
  });

  it("says the parts that are kept back, by their kind and their reason, with three names and how many more", () => {
    expect(
      withParts(
        CONTROL_PLANE,
        ...["md-0", "md-1", "md-2", "md-3", "md-4"].map((name) => workersPart(name, DEFERRED)),
        workersPart("md-5", { keptBack: { by: "hold", entry: "md-5" } }),
        poolPart("mp-0", DEFERRED),
      ),
    ).toEqual([
      "md-0, md-1, md-2 and 2 more stay at v1.35.2: their upgrade is deferred. Until that annotation is removed the upgrade is not finished, no other version can be asked, and a Machine of them that is lost is not replaced.",
      "md-5 stays at v1.35.2: its upgrade is held by md-5. Until that annotation is removed the upgrade is not finished, no other version can be asked, and a Machine of it that is lost is not replaced.",
      "mp-0 stays at v1.35.2: its upgrade is deferred. Until that annotation is removed the upgrade is not finished, and no other version can be asked.",
    ]);
  });

  it("says where the control plane waits for one that is kept back, with a stop of the workers", () => {
    const list = listing("v1.36.0", "v1.37.0", "v1.38.1", "v1.39.0");
    const parts = [CONTROL_PLANE, workersPart("md-0"), workersPart("md-1", DEFERRED)];

    expect(linesOf({ parts }, list, "v1.39.0")?.[0]).toMatch(/ The control plane waits for it at v1\.38\.1\.$/);
    expect(linesOf({ parts }, list, "v1.38.1")?.[0]).toMatch(/ that is lost is not replaced\.$/);
  });

  it("says a MachineDeployment under OnDelete, unless it is kept back", () => {
    const onDelete = { way: { by: "on-delete" } } as const;

    expect(withParts(CONTROL_PLANE, workersPart("md-0", onDelete))).toEqual([
      "md-0 replaces a Machine only when you delete it. The upgrade is not finished before.",
    ]);
    expect(withParts(CONTROL_PLANE, workersPart("md-0", { ...onDelete, ...DEFERRED }))).toHaveLength(1);
  });

  it("says the annotations that hold the start or turn the checks off, by their keys, last", () => {
    expect(
      linesOf({
        holdingKeys: ["before-upgrade.hook.cluster.cluster.x-k8s.io/window"],
        unsafeKeys: ["unsafe.topology.cluster.x-k8s.io/disable-update-version-check"],
        failing: true,
      })?.slice(1),
    ).toEqual([
      "The annotation before-upgrade.hook.cluster.cluster.x-k8s.io/window can hold the start until somebody removes it.",
      "The annotation unsafe.topology.cluster.x-k8s.io/disable-update-version-check turns off the checks of Cluster API on this version.",
    ]);
  });

  it("keeps the order of its table when several hold", () => {
    const lines = linesOf(
      {
        parts: [
          { ...CONTROL_PLANE, unwell: "Degraded", busy: "remediating" },
          workersPart("md-0", { unwell: "Unknown", paused: true, way: { by: "on-delete" } }),
          workersPart("md-1", DEFERRED),
          poolPart("mp-0"),
        ],
        failing: true,
        unreachable: true,
        holdingKeys: ["hold"],
        unsafeKeys: ["unsafe"],
      },
      EXTENSION,
    );

    expect(lines?.map((line) => line.split(" ").slice(0, 4).join(" "))).toEqual([
      "The control plane is",
      "The control plane is",
      "md-0 is Unknown: its",
      "md-0 is paused: it",
      "The topology of the",
      "The workload cluster is",
      "Nothing checks v1.36.4 before",
      "md-1 stays at v1.35.2:",
      "md-0 replaces a Machine",
      "The annotation hold can",
      "The annotation unsafe turns",
    ]);
  });
});

describe("what happens then, and who else writes", () => {
  const thenOf = (facts: Partial<UpgradeFacts>, input = "v1.36.4") =>
    upgradeActionOf(offeredWith(facts), LISTED, input).then;
  const DRAINED =
    "A Node is drained before its Machine goes: what runs there moves to other Nodes, and a Pod that may not move can hold the upgrade there.";
  const NO_OTHER = "Until its turn a part gets no other change of the topology.";

  it("counts each kind of the workers apart, by the concurrency", () => {
    const parts = [CONTROL_PLANE, workersPart("md-0"), poolPart("mp-0")];

    expect(thenOf({ parts })).toContain("The workers go one MachineDeployment and one MachinePool at a time.");
    expect(thenOf({ parts, concurrency: 3 })).toContain(
      "The workers go 3 MachineDeployments and 3 MachinePools at a time.",
    );
  });

  it("says nothing of workers that all stay, and nothing of a step alone", () => {
    expect(thenOf({ parts: [CONTROL_PLANE, workersPart("md-0", DEFERRED)] }).join(" ")).not.toContain("The workers go");
    expect(thenOf({ parts: [CONTROL_PLANE] })).toEqual([DRAINED, NO_OTHER]);
  });

  it("says the drain only of Machines that the project replaces, and not of a MachinePool", () => {
    const provider: UpgradePart = { ...CONTROL_PLANE, way: { by: "provider" } };

    expect(thenOf({ parts: [provider, poolPart("mp-0")] })).toEqual([
      "Each step waits for the one before.",
      "The workers go one MachinePool at a time.",
      NO_OTHER,
    ]);
    expect(thenOf({ parts: [provider, workersPart("md-0")] })).toContain(DRAINED);
    expect(thenOf({ parts: [provider, workersPart("md-0", { way: { by: "on-delete" } })] })).not.toContain(DRAINED);
    expect(thenOf({ parts: [provider, workersPart("md-0", DEFERRED)] })).not.toContain(DRAINED);
  });

  it("says a kubeadm control plane of one Machine (F16)", () => {
    const one = "The control plane has one Machine: while it is replaced the Cluster can be shown as not available.";

    expect(thenOf({ parts: [{ ...CONTROL_PLANE, count: 1 }] })).toContain(one);
    expect(thenOf({ parts: [CONTROL_PLANE] })).not.toContain(one);
    expect(thenOf({ parts: [{ ...CONTROL_PLANE, count: 1, way: { by: "provider" } }] })).not.toContain(one);
  });

  it("names the last manager of the version, also before one is asked (G3)", () => {
    for (const input of ["", "v1.36.4"]) {
      expect(upgradeActionOf(offeredWith({ writer: "a-pipeline" }), LISTED, input).others).toEqual([
        "a-pipeline wrote this version last. Change it there too: otherwise it goes on asking for v1.35.2, which is refused.",
      ]);
    }
  });
});

describe("what is acknowledged (P9)", () => {
  const ofIn = (
    facts: Partial<UpgradeFacts> = {},
    clusterClass: UpgradeClass = LISTED,
    input = "v1.37.0",
    from?: string,
  ) => upgradeActionOf(offeredWith(facts, from), clusterClass, input).acknowledge?.of;

  it("is the same at every render", () => {
    expect(ofIn()).toBe(ofIn());
    expect(ofIn({ parts: [...FACTS.parts] })).toBe(ofIn());
  });

  it("changes with the version of now, the one asked, a step and a line of Look at this first", () => {
    const others = [
      ofIn({}, LISTED, "v1.37.0", "v1.35.1"),
      ofIn({}, LISTED, "v1.36.4"),
      ofIn({}, listing("v1.36.3", "v1.37.0")),
      ofIn({ failing: true }),
    ];

    expect(new Set([ofIn(), ...others]).size).toBe(5);
  });
});

describe("the action of a Cluster that is not offered, and of a class that is read", () => {
  it("waits for the class, with the write that it follows", () => {
    const waiting = upgradeActionOf(offeredWith(), { state: "reading" }, "");

    expect(waiting).toMatchObject({ waiting: "Reading the ClusterClass.", confirm: "Upgrade" });
    expect(waiting.writes).toHaveLength(1);
    expect(waiting.problem).toBeUndefined();
  });

  it("keeps the write of a button that went off, beside why", () => {
    const off = upgradeActionOf(OFF, LISTED, "v1.37.0");

    expect(off).toMatchObject({ problem: "This Cluster is paused.", confirm: "Upgrade" });
    expect(off.writes).toMatchObject([{ target: CLUSTER, path: "/spec/topology/version", from: "v1.35.2" }]);
    expect(off).not.toHaveProperty("acknowledge");
    expect(planAskedOf(OFF, LISTED, "v1.37.0")).toBeUndefined();
    expect(upgradePreviewOf(OFF, LISTED, "v1.37.0")).toBeUndefined();
  });

  it("says that the Cluster is gone or is being deleted, and writes nothing", () => {
    expect(upgradeActionOf(noneOf("gone"), LISTED, "")).toMatchObject({
      gone: "The Cluster is not there any more.",
      writes: [],
    });
    expect(upgradeActionOf(noneOf("deleting"), LISTED, "")).toMatchObject({
      problem: "This Cluster is being deleted.",
      writes: [],
    });
  });

  it("goes on from the version that an answer gave as it does once the view has it (SPEC-0018, G2)", () => {
    const DEFER = { "topology.cluster.x-k8s.io/defer-upgrade": "" };
    const HOLD = { "topology.cluster.x-k8s.io/hold-upgrade-sequence": "" };
    const annotations: readonly Record<string, Record<string, string>>[] = [
      { "md-0": {}, "md-1": {} },
      { "md-0": DEFER, "md-1": HOLD, "md-2": {} },
    ];

    for (const annotated of annotations) {
      const at = (version: string) =>
        upgradingIn("healthy", (found) => {
          found.entriesOf(annotated);
          found.topology.version = version;
        });

      const opened = at(NOW);
      const after = at("v1.37.4");

      expect([opened.state, answerOf(after)]).toEqual(["offered", expect.stringMatching(/^The upgrade to v1\.37\.4 /)]);
      // The set gives its objects other uids at each read.
      expect({ ...upgradingFrom(opened, "v1.37.4"), target: undefined }).toEqual({ ...after, target: undefined });
      expect(upgradingFrom(opened, undefined)).toBe(opened);
      expect(upgradingFrom(after, "v1.37.5")).toBe(after);
    }
    expect(upgradingFrom(offeredIn("healthy"), null)).toMatchObject({ state: "off", why: NOT_COMPARABLE, from: null });
    // With no part that was read at another version, nothing says that the upgrade is on.
    expect(upgradingFrom(offeredWith({ parts: [] }), "v1.36.4")).toEqual(offeredWith({ parts: [] }, "v1.36.4"));

    // Whoever wrote the version that the view has goes on asking for that one, and did not write the other.
    const written = offeredWith({ parts: [], writer: "a-pipeline" });

    expect(upgradeActionOf(written, LISTED, "v1.37.0").others).toEqual([
      expect.stringMatching(
        /^a-pipeline wrote this version last\..* goes on asking for v1\.35\.2, which is refused\.$/,
      ),
    ]);
    expect(upgradeActionOf(upgradingFrom(written, "v1.36.4"), LISTED, "v1.37.0").others).toEqual([]);
  });

  it("has the guard of the pause as the Cluster has it", () => {
    expect(upgradeActionOf({ ...offeredWith(), paused: false }, LISTED, "v1.36.4").writes[0].guards).toEqual([
      { path: "/spec/paused", value: false, toEnter: true },
    ]);
  });
});
