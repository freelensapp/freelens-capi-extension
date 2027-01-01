import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind, STATES } from "../../../test/fixture-sets";
import { READ_NO_DEPLOYMENT } from "../../../test/provider-sources";
import { treeSourceOf } from "../../../test/tree-sources";
import { indexContext, machineDeploymentRowOf, StatusMemo } from "./context";
import { machineDeploymentDetailsOf } from "./machine-deployment-details";
import { REVISION_ANNOTATION, revisionOf } from "./revisions";
import {
  goneRollouts,
  heldScalingOf,
  pausedScalingOf,
  rolloutsPauseOf,
  rolloutsPlanOf,
  rolloutsRowOf,
} from "./rollout-pause";

import type { KubeObjectData, MachineDeploymentObject, ObjectStatus } from "../status/index";
import type { ReadControlPlane } from "./action-facts";
import type { DeploymentSetRow, InputState, MachineClusterInput } from "./context";
import type { MachineDeploymentRollout } from "./machine-deployment-details";
import type { OfferedRollouts, RolloutsPause, RolloutsVerb } from "./rollout-pause";

// The pause of the rollouts of a MachineDeployment (SPEC-0019, P7; U2, U3): the row, the action that it offers, its
// request and each line of its confirmation, over objects written here and over every set of the fixtures. The words are
// written here as the spec has them.

const WAITS = "A change of its template waits: no Machine is replaced for it.";
const GOES_ON =
  "Scaling and deletions go on. Unhealthy Machines are replaced until its template is changed during the pause: from then on none is, until the resume.";
const GOES_ON_DELETE =
  "Scaling and deletions go on, but with Machines of an older template a new number may wait until the resume. Unhealthy Machines are replaced until its template is changed during the pause: from then on none is, until the resume.";
const HALFWAY = "The rollout stops halfway, with Machines of two kinds. Those of the old one are not repaired.";
const BEFORE_FIRST =
  "The rollout stops before its first new Machine: one that is going is replaced by another of the older template. Those are not repaired.";
const ENDS = "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go.";
const ENDS_ONCE =
  "The rollout that is on still ends: a pause does not stop its last step, and the older Machines go once all the new ones are available. Until then those are not repaired.";
const UPGRADE = "The upgrade of the Cluster waits for it.";
const ALL = "All its Machines are as its template asks.";
const NOT_KNOWN =
  "Its rollout starts at once if a change of its template waits: how many of its Machines are up to date is not known here.";
const DATE_PASSED = "Its date for a rollout has passed: its Machines are replaced once it is resumed.";
const ON_DELETE = "Its strategy is OnDelete: a Machine is replaced only when somebody deletes it.";
const WHOLE =
  "The MachineDeployment is paused as a whole too: until that pause ends it neither rolls out nor scales, and its deletion waits.";
const STILL_SCALES = "The rollouts stop, and the object still scales.";
const MAY_NOT_SCALE =
  "The rollouts stop, and with Machines of an older template the object may not scale until the resume.";
const NONE_REPAIRED = "No unhealthy Machine is replaced until the resume.";
const DELETED = "2025-12-31T23:59:50Z";
const CREATED = "2025-12-31T23:00:00Z";
const NOW = Date.parse("2026-01-01T00:00:00Z");
/** What makes a MachineSet the newer of two. */
const LATER = { created: "2025-12-31T23:30:00Z" };

/** Its MachineSets as its view reads them, or how they are not given. */
type Sets = readonly DeploymentSetRow[] | InputState;

interface Case {
  /** `spec.paused`; undefined for one that is not set. */
  readonly paused?: unknown;
  readonly spec?: object;
  readonly metadata?: object;
  /** Its revision, as its annotation has it; "1" when the case says none. */
  readonly revision?: string;
  readonly counters?: object;
  readonly does?: readonly string[];
  readonly notes?: readonly string[];
  readonly changed?: "yes" | "no" | "not-known";
  readonly clusterDoes?: readonly string[];
  readonly cluster?: MachineClusterInput;
  readonly controlPlane?: ReadControlPlane;
  /** The one of its revision "1", with 3 Machines, when the case says none. */
  readonly sets?: Sets;
  /** By the clock of the API server. */
  readonly now?: number;
}

/** A MachineSet by its revision and its number, with that many Machines but where the case gives others. */
const setOf = (
  revision: string,
  replicas: number,
  {
    created = CREATED,
    machines = Array(replicas).fill({ metadata: {} }),
    version,
  }: { created?: string; machines?: unknown; version?: string } = {},
) =>
  ({
    set: {
      metadata: { creationTimestamp: created, annotations: { [REVISION_ANNOTATION]: revision } },
      spec: { replicas, ...(version === undefined ? {} : { template: { spec: { version } } }) },
    },
    machines,
  }) as unknown as DeploymentSetRow;

const deployment = ({
  paused,
  spec,
  metadata,
  revision = "1",
  counters = { replicas: 3, upToDateReplicas: 3 },
}: Case = {}) =>
  ({
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineDeployment",
    metadata: {
      namespace: "ns",
      name: "md-0",
      uid: "uid-md-0",
      annotations: { [REVISION_ANNOTATION]: revision },
      ...metadata,
    },
    spec: { clusterName: "named", replicas: 3, ...(paused === undefined ? {} : { paused }), ...spec },
    status: counters,
  }) as unknown as KubeObjectData;

const statusOf = (
  activities: readonly string[],
  notes: readonly string[] = [],
  changed: Case["changed"] = "no",
): ObjectStatus =>
  ({
    activities: { state: "read", activities: activities.map((name) => ({ name, state: "Progressing" })) },
    pause: { asked: "none", said: "not-paused", changed },
    notes: notes.map((code) => ({ code })),
  }) as unknown as ObjectStatus;

const clusterOf = (metadata: object = {}) =>
  ({
    object: { kind: "Cluster", metadata: { name: "md", ...metadata }, spec: { topology: { version: "v1.37.0" } } },
  }) as unknown as MachineClusterInput;

/** A control plane of kubeadm at a version, with one Machine that reports it, and what it is doing. */
const planeOf = (version: string, does: readonly string[] = []) =>
  ({
    object: {
      kind: "KubeadmControlPlane",
      spec: { version },
      status: { versions: [{ version, replicas: 1 }] },
    },
    status: statusOf(does),
  }) as unknown as ReadControlPlane;
const UPGRADING = planeOf("v1.37.0", ["Upgrading"]);
const HOLDS = "The control plane is upgrading: new Machines can wait until it is done.";

function pausingOf(given: Case = {}): RolloutsPause {
  const { does = [], notes, changed, clusterDoes, cluster = clusterOf(), sets = [setOf("1", 3)], now = NOW } = given;
  const status = statusOf(does, notes, changed);
  const clusterStatus = clusterDoes && statusOf(clusterDoes);

  return rolloutsPauseOf(
    deployment(given),
    { status, clusterStatus, controlPlane: given.controlPlane, sets, now },
    cluster,
  );
}

function offered(pausing: RolloutsPause): OfferedRollouts {
  if (pausing.state !== "offered") throw new Error(`The button is off: ${pausing.why}`);
  return pausing;
}

const planOf = (verb: RolloutsVerb, given: Case = {}) => rolloutsPlanOf(verb, pausingOf(given));
const pauseSays = (given: Case = {}) => planOf("pause", given).then;
const resumeSays = (given: Case = {}) => planOf("resume", { paused: true, ...given }).then;

const OWNED = { labels: { "topology.cluster.x-k8s.io/owned": "" } };
const DELETE_ALONE = { rollout: { strategy: { type: "OnDelete" } } };

// The MachineSets of one of revision "2", in its cases with Machines of an older template.
const TWO = [setOf("2", 1), setOf("1", 2)];
const OLDER_ALONE = [setOf("2", 0), setOf("1", 3)];

describe("whether a new number waits for the resume of the rollouts (SPEC-0018, F13)", () => {
  const PAUSED: Case = { paused: true, spec: DELETE_ALONE, revision: "2" };
  const heldOf = (sets: Sets | undefined, given: Case = {}) => {
    const { does = [], notes, changed, ...rest } = { ...PAUSED, ...given };

    return heldScalingOf(deployment(rest), statusOf(does, notes, changed), sets);
  };

  it.each<[string, string, Sets]>([
    ["holds", "Machines of the current MachineSet and of an older one", TWO],
    ["holds", "those of two older ones", [setOf("1", 1), setOf("0", 1)]],
    // It gets the number and makes no Machine: a lower one is carried out, and a higher one waits.
    ["may", "those of an older one alone", OLDER_ALONE],
    ["may", "those of an older one, with none for the template of now", [setOf("1", 3)]],
    ["may", "no MachineSet yet", []],
    ["no", "those of the current one alone", [setOf("2", 3)]],
    ["no", "those of the current one, and an older one with none", [setOf("2", 3), setOf("1", 0)]],
    ["no", "none, the current one there", [setOf("2", 0), setOf("1", 0)]],
  ])("%s with %s, whatever the counters say", (answer, _what, sets) => {
    expect(heldOf(sets, { counters: { replicas: 3, upToDateReplicas: 3 } })).toBe(answer);
    expect(heldOf(sets, { counters: { replicas: 3, upToDateReplicas: 1 } })).toBe(answer);
    expect(heldOf(sets, { counters: {}, changed: "yes" })).toBe(answer);
  });

  it.each([undefined, "pending", "held", "not-read"] as const)("goes by the counters with MachineSets %s", (sets) => {
    const counters = (upToDateReplicas?: number, replicas?: number) => ({ counters: { upToDateReplicas, replicas } });

    expect(heldOf(sets, counters(3, 3))).toBe("no");
    expect(heldOf(sets, counters(0, 0))).toBe("no");
    expect(heldOf(sets, counters(1, 3))).toBe("may");
    expect(heldOf(sets, counters(0, 3))).toBe("may");
    // Not written, or older than the spec: not known.
    expect(heldOf(sets, counters(3))).toBe("may");
    expect(heldOf(sets, counters(undefined, 3))).toBe("may");
    expect(heldOf(sets, { changed: "yes" })).toBe("may");
    expect(heldOf(sets, { changed: "not-known" })).toBe("may");
    expect(heldOf(sets, { revision: "" })).toBe("may");
    expect(heldOf(sets, { notes: ["machines-differ-from-spec"] })).toBe("may");
  });

  it("is never so but under OnDelete, with the rollouts paused", () => {
    for (const sets of [TWO, OLDER_ALONE, undefined]) {
      expect(heldOf(sets, { spec: {}, changed: "yes" })).toBe("no");
      expect(heldOf(sets, { spec: { rollout: { strategy: { type: "RollingUpdate" } } }, changed: "yes" })).toBe("no");
      expect(heldOf(sets, { paused: undefined, changed: "yes" })).toBe("no");
      expect(heldOf(sets, { paused: false, changed: "yes" })).toBe("no");
    }
  });
});

describe("what a new number meets while the rollouts are paused under RollingUpdate (SPEC-0018, F13)", () => {
  const meets = (sets: Sets | undefined, given: Case = {}) => {
    const found = pausedScalingOf(deployment({ paused: true, revision: "2", ...given }), sets);

    return found && { grows: found.grows && revisionOf(found.grows), over: found.over };
  };

  // It asks for 3. The one of the revision "2" is the current one.
  it.each<[string, Sets, { readonly grows?: string; readonly over: number }]>([
    ["the one MachineSet that asks for some", [setOf("2", 3)], { grows: "2", over: 0 }],
    ["the same, an older one", [setOf("2", 0), setOf("1", 3)], { grows: "1", over: 0 }],
    ["the same, before the next pass gives it a lower number", [setOf("2", 5)], { grows: "2", over: 0 }],
    ["the largest of two, the older", [setOf("2", 1, LATER), setOf("1", 3)], { grows: "1", over: 1 }],
    ["the largest of two, the current one", [setOf("2", 3), setOf("1", 1, LATER)], { grows: "2", over: 1 }],
    ["the newer of two that are as large", [setOf("2", 2, LATER), setOf("1", 2)], { grows: "2", over: 1 }],
    // A template that is again that of before makes current a MachineSet that is there.
    ["the same, the older revision made later", [setOf("2", 2), setOf("3", 2, LATER)], { grows: "3", over: 1 }],
    ["the largest of three", [setOf("2", 1, LATER), setOf("1", 1), setOf("0", 2)], { grows: "0", over: 1 }],
    ["none over its number, with fewer than it", [setOf("2", 1, LATER), setOf("1", 1)], { grows: "2", over: 0 }],
    ["the current one, with none that asks for any", [setOf("1", 0, LATER), setOf("2", 0)], { grows: "2", over: 0 }],
    ["else the newest of them", [setOf("0", 0), setOf("1", 0, LATER)], { grows: "1", over: 0 }],
    ["none, with no MachineSet", [], { over: 0 }],
  ])("goes to %s", (_what, sets, found) => {
    expect(meets(sets)).toEqual(found);
  });

  it("is not known while its MachineSets are not given, and is asked only of one whose rollouts are paused", () => {
    for (const sets of [undefined, "pending", "held", "not-read"] as const) {
      expect(meets(sets)).toEqual({ grows: undefined, over: 0 });
    }
    for (const paused of [undefined, false]) expect(meets(TWO, { paused })).toBeUndefined();
    // Whose number waits, or may.
    expect(meets(TWO, { spec: DELETE_ALONE })).toBeUndefined();
  });
});

describe("the row Rollouts (SPEC-0019, P7, Where the actions are)", () => {
  const CURRENT = [setOf("1", 3)];
  const NONE_CURRENT = [setOf("0", 3)];

  it.each([
    ["not set", undefined],
    ["false", false],
  ])("says that nothing pauses them while the field is %s, whatever is current", (_what, paused) => {
    for (const sets of [CURRENT, NONE_CURRENT, "pending"] as const) {
      expect(rolloutsRowOf(deployment({ paused, spec: DELETE_ALONE }), statusOf([]), sets)).toEqual({
        value: "not paused",
        remarks: [],
      });
    }
  });

  it("says what pauses them, and that no unhealthy Machine is replaced only while no MachineSet is current (F12)", () => {
    const object = deployment({ paused: true });

    // None there, and none that was read, say nothing of it.
    for (const sets of [CURRENT, [], "pending", "held", "not-read"] as const) {
      expect(rolloutsRowOf(object, statusOf([]), sets)).toEqual({
        value: "paused by spec.paused",
        remarks: [STILL_SCALES],
      });
    }
    expect(rolloutsRowOf(object, statusOf([]), NONE_CURRENT)).toEqual({
      value: "paused by spec.paused",
      remarks: [STILL_SCALES, NONE_REPAIRED],
    });
  });

  it("says under OnDelete that it may not scale, with Machines of an older template (F12)", () => {
    const remarksOf = (sets: Sets, given: Case = {}) =>
      rolloutsRowOf(deployment({ paused: true, spec: DELETE_ALONE, revision: "2", ...given }), statusOf([]), sets)
        .remarks;

    expect(remarksOf(TWO)).toEqual([MAY_NOT_SCALE]);
    expect(remarksOf(OLDER_ALONE)).toEqual([MAY_NOT_SCALE]);
    expect(remarksOf(TWO, { revision: "" })).toEqual([MAY_NOT_SCALE, NONE_REPAIRED]);
    expect(remarksOf([setOf("2", 3), setOf("1", 0)])).toEqual([STILL_SCALES]);
    expect(remarksOf("pending", { counters: { replicas: 3, upToDateReplicas: 1 } })).toEqual([MAY_NOT_SCALE]);
    expect(remarksOf("pending")).toEqual([STILL_SCALES]);
    // Under RollingUpdate each of its MachineSets takes a part of the number.
    expect(remarksOf(TWO, { spec: {} })).toEqual([STILL_SCALES]);
  });
});

describe("the row Rollouts of one that is paused as a whole too (SPEC-0019, F1)", () => {
  it("does not say that it scales, nor that it may not, and still says that nothing repairs", () => {
    const object = deployment({ paused: true });

    expect(rolloutsRowOf(object, statusOf(["Paused"]), [setOf("1", 3)]).remarks).toEqual([]);
    expect(rolloutsRowOf(object, statusOf(["Paused"]), [setOf("0", 3)]).remarks).toEqual([NONE_REPAIRED]);
    expect(
      rolloutsRowOf(deployment({ paused: true, spec: DELETE_ALONE, revision: "2" }), statusOf(["Paused"]), TWO).remarks,
    ).toEqual([]);
  });
});

describe("the action that the row offers (SPEC-0019, P7)", () => {
  it.each([
    ["not set", undefined, "pause", null],
    ["false", false, "pause", false],
    ["true", true, "resume", true],
    ["no boolean", "true", "pause", null],
  ])("with a field that is %s", (_what, paused, verb, from) => {
    expect(pausingOf({ paused })).toMatchObject({
      state: "offered",
      verb,
      from,
      object: { kind: "MachineDeployment", namespace: "ns", name: "md-0", cluster: "md" },
      target: {
        group: "cluster.x-k8s.io",
        version: "v1beta2",
        resource: "machinedeployments",
        kind: "MachineDeployment",
        namespace: "ns",
        name: "md-0",
        uid: "uid-md-0",
      },
    });
  });

  it.each([
    ["the MachineDeployment", { metadata: { deletionTimestamp: DELETED } }],
    ["its Cluster", { cluster: clusterOf({ deletionTimestamp: DELETED }) }],
  ])("is off while %s is being deleted, for both", (_what, given) => {
    const off = { state: "off", why: "It is being deleted.", gone: false };

    expect(pausingOf(given)).toMatchObject({ ...off, verb: "pause" });
    expect(pausingOf({ ...given, paused: true })).toMatchObject({ ...off, verb: "resume" });
  });

  it.each(["pending", "not-read", "not-served", "not-found"] as const)(
    "is on with a Cluster that is %s, by the name that the object gives it, and says nothing of it",
    (cluster) => {
      expect(offered(pausingOf({ cluster }))).toMatchObject({
        object: { cluster: "named" },
        facts: { upgradeWaits: false },
      });
    },
  );

  it("is off, and gone, once the object left the store, and keeps its verb", () => {
    expect(goneRollouts(pausingOf({ paused: true }))).toEqual({
      state: "off",
      verb: "resume",
      object: { kind: "MachineDeployment", namespace: "ns", name: "md-0", cluster: "md" },
      why: "The MachineDeployment is not there any more.",
      gone: true,
    });
  });
});

describe("what Pause rollouts says (SPEC-0019, What the confirmation says)", () => {
  // The current MachineSet asks for 1 of its 3 Machines, and for all of them.
  const HALF: Case = { revision: "2", sets: [setOf("2", 1), setOf("1", 3)] };
  const LAST: Case = { revision: "2", sets: [setOf("2", 3), setOf("1", 1)] };
  const LAST_GOING: Case = { revision: "2", sets: [setOf("2", 3), setOf("1", 0)] };

  it.each<[string, Case, string[]]>([
    ["nothing else", {}, [WAITS, GOES_ON]],
    ["Rolling out", { ...HALF, does: ["Rolling out"] }, [WAITS, GOES_ON, HALFWAY]],
    [
      "Rolling out, with its MachineSets not read",
      { sets: "not-read", does: ["Rolling out"] },
      [WAITS, GOES_ON, HALFWAY],
    ],
    ["Rolling out at its last step", { ...LAST, does: ["Rolling out"] }, [WAITS, GOES_ON, ENDS_ONCE]],
    [
      "the same, with the older Machines on their way",
      { ...LAST_GOING, does: ["Rolling out"] },
      [WAITS, GOES_ON, ENDS],
    ],
    ["Scaling up alone", { does: ["Scaling up"] }, [WAITS, GOES_ON]],
    ["its Cluster Upgrading", { metadata: OWNED, clusterDoes: ["Upgrading"] }, [WAITS, GOES_ON, UPGRADE]],
    ["its Cluster that does another thing", { metadata: OWNED, clusterDoes: ["Rolling out"] }, [WAITS, GOES_ON]],
    ["an upgrade of a topology that it is not of", { clusterDoes: ["Upgrading"] }, [WAITS, GOES_ON]],
    [
      "OnDelete, in the place of the rollout",
      { spec: DELETE_ALONE, does: ["Rolling out"] },
      [WAITS, GOES_ON_DELETE, ON_DELETE],
    ],
    [
      "OnDelete, with Machines of an older template already",
      { spec: DELETE_ALONE, revision: "2", sets: TWO, notes: ["machines-differ-from-spec"] },
      [WAITS, GOES_ON_DELETE, ON_DELETE],
    ],
    ["paused whole, in the place of the rollout", { does: ["Rolling out", "Paused"] }, [WAITS, WHOLE]],
    ["OnDelete and paused whole", { spec: DELETE_ALONE, does: ["Paused"] }, [WAITS, ON_DELETE, WHOLE]],
    [
      "every other case",
      { ...HALF, metadata: OWNED, does: ["Rolling out"], clusterDoes: ["Upgrading"] },
      [WAITS, GOES_ON, HALFWAY, UPGRADE],
    ],
  ])("with %s", (_what, given, lines) => {
    expect(pauseSays(given)).toEqual(lines);
  });

  // The Cluster asks for v1.37.0 (internal/topology/check/upgrade.go:34-66 of the project).
  // It asks for 3, and the one of the revision "2" is the current one. What they ask for together is brought to 3 and
  // the surge first, over the largest of them.
  it.each<[says: string, what: string, surge: number | string, Sets]>([
    [ENDS, "with the current one alone", 0, [setOf("2", 2), setOf("1", 0)]],
    [ENDS, "with none that asks for any, between two steps", 0, [setOf("2", 0), setOf("1", 0)]],
    [BEFORE_FIRST, "with an older one alone", 0, [setOf("2", 0), setOf("1", 2)]],
    [BEFORE_FIRST, "with two older ones alone", 1, [setOf("2", 0), setOf("1", 1), setOf("0", 3)]],
    [BEFORE_FIRST, "with no current one yet", 1, [setOf("1", 3)]],
    [HALFWAY, "with no MachineSet that was found", 1, []],
    [ENDS_ONCE, "with the current one at the number", 2, [setOf("2", 3), setOf("1", 2)]],
    [ENDS_ONCE, "with the current one that comes to it, the largest", 1, [setOf("2", 2), setOf("1", 1)]],
    [HALFWAY, "with an older one that grows, the largest", 1, [setOf("2", 1), setOf("1", 2)]],
    [HALFWAY, "with the current one that passes it", 2, [setOf("2", 3), setOf("1", 1)]],
    [ENDS_ONCE, "with the current one that goes down to it", 1, [setOf("2", 4), setOf("1", 1)]],
    [
      ENDS_ONCE,
      "with the current one that grows, the newer of two as large",
      "34%",
      [setOf("1", 2), setOf("2", 2, LATER)],
    ],
    [HALFWAY, "with an older one that grows, the newer of the two", "34%", [setOf("1", 2, LATER), setOf("2", 2)]],
    [ENDS_ONCE, "with an older one that shrinks, the older of the two", 1, [setOf("2", 3, LATER), setOf("1", 3)]],
    [HALFWAY, "with the current one that shrinks, the older of the two", 1, [setOf("2", 3), setOf("1", 3, LATER)]],
  ])("%s, %s", (line, _what, maxSurge, sets) => {
    const spec = { rollout: { strategy: { type: "RollingUpdate", rollingUpdate: { maxSurge } } } };

    expect(pauseSays({ revision: "2", does: ["Rolling out"], spec, sets })).toEqual([WAITS, GOES_ON, line]);
  });

  it.each<[string, boolean, string, object]>([
    ["has the version before", true, "v1.36.4", { replicas: 2, versions: [{ version: "v1.36.4", replicas: 2 }] }],
    [
      "has the version, and a Machine of the one before",
      true,
      "v1.37.0",
      {
        replicas: 2,
        versions: [
          { version: "v1.36.4", replicas: 1 },
          { version: "v1.37.0", replicas: 1 },
        ],
      },
    ],
    [
      "has a Machine whose version is not reported",
      true,
      "v1.37.0",
      { replicas: 2, versions: [{ version: "v1.37.0", replicas: 1 }] },
    ],
    ["does not say how many Machines it has", true, "v1.37.0", { versions: [{ version: "v1.37.0", replicas: 2 }] }],
    ["does not say which versions they have", true, "v1.37.0", { replicas: 2, upToDateReplicas: 2 }],
    ["is done with it", false, "v1.37.0", { replicas: 2, versions: [{ version: "v1.37.0", replicas: 2 }] }],
    ["has the version and no Machine", false, "v1.37.0", { replicas: 0 }],
  ])("that the upgrade waits, of one of the topology that %s: %s", (_what, waits, version, counters) => {
    const given = {
      metadata: { ...OWNED, annotations: { [REVISION_ANNOTATION]: "2" } },
      clusterDoes: ["Upgrading"],
      spec: { template: { spec: { version } } },
      counters,
    };
    const says = (more: Case) => pauseSays({ ...given, ...more }).includes(UPGRADE);

    expect(says(HALF)).toBe(waits);
    // What a rollout to that version still lacks comes during the pause, once the current MachineSet asks for it all.
    expect(says(LAST)).toBe(version !== "v1.37.0");
    expect(says(LAST_GOING)).toBe(version !== "v1.37.0");
    // And none of it while the number is still that of the older one.
    expect(says({ revision: "2", sets: OLDER_ALONE })).toBe(waits);
    expect(says({ ...LAST, spec: { ...given.spec, ...DELETE_ALONE } })).toBe(version !== "v1.37.0");
    // But for a pause of the whole, which stops that too.
    expect(says({ ...LAST, does: ["Paused"] })).toBe(waits);
  });
});

describe("what Resume rollouts says (SPEC-0019, What the confirmation says)", () => {
  const starts = (count: string) => `Its rollout starts at once: ${count} up to date.`;
  const counters = (upToDateReplicas?: number, replicas?: number) => ({ upToDateReplicas, replicas });

  it.each([
    [1, 3, "1 of its 3 Machines is"],
    [0, 3, "0 of its 3 Machines are"],
    [2, 3, "2 of its 3 Machines are"],
    [0, 1, "0 of its 1 Machine is"],
  ])("with %i of %i Machines up to date", (upToDate, all, count) => {
    expect(resumeSays({ counters: counters(upToDate, all), does: ["Rollout paused"] })).toEqual([starts(count)]);
  });

  it("says that all are as the template asks when they are", () => {
    expect(resumeSays()).toEqual([ALL]);
  });

  it.each<[string, Case]>([
    ["no counter of those up to date", { counters: counters(undefined, 3) }],
    ["no counter of all", { counters: counters(3) }],
    ["no counter at all", { counters: {} }],
    ["a spec that is newer than the status", { changed: "yes" }],
    ["a status that does not say what it saw", { changed: "not-known" }],
    ["some not up to date in a status that is older", { counters: counters(1, 3), changed: "yes" }],
    ["equal counters while the model says that a change waits", { does: ["Rollout paused"] }],
    ["equal counters while its revision is empty, before the model says it", { revision: "" }],
  ])("does not say how many with %s", (_what, given) => {
    expect(resumeSays(given)).toEqual([NOT_KNOWN]);
  });

  it.each<[string, Case, string[]]>([
    ["OnDelete", { spec: DELETE_ALONE }, [ON_DELETE]],
    ["a pause of the whole", { does: ["Paused"] }, [WHOLE]],
    ["both", { spec: DELETE_ALONE, does: ["Paused"] }, [ON_DELETE, WHOLE]],
  ])("says under %s that nothing starts at once, and still when all are as asked", (_what, given, lines) => {
    expect(resumeSays({ ...given, counters: counters(1, 3) })).toEqual(lines);
    expect(resumeSays({ ...given, changed: "yes" })).toEqual(lines);
    expect(resumeSays(given)).toEqual([ALL, ...lines]);
  });

  it("never says under OnDelete that all are as asked while the model says that they differ", () => {
    expect(resumeSays({ spec: DELETE_ALONE, notes: ["machines-differ-from-spec"] })).toEqual([ON_DELETE]);
    expect(resumeSays({ spec: DELETE_ALONE, notes: ["another-note"] })).toEqual([ALL, ON_DELETE]);
  });

  it("says nothing of a rollout or of an upgrade, which are of a Pause", () => {
    expect(resumeSays({ metadata: OWNED, does: ["Rolling out"], clusterDoes: ["Upgrading"] })).toEqual([ALL]);
  });
});

describe("what holds back the new Machines that a Resume asks for (SPEC-0018, F12)", () => {
  const STARTS = "Its rollout starts at once: 1 of its 3 Machines is up to date.";
  const SOME = { replicas: 3, upToDateReplicas: 1 };

  // The topology of its Cluster asks for v1.37.0.
  it.each<[string, ReadControlPlane, version: string, string[]]>([
    ["is upgrading", UPGRADING, "v1.37.0", [HOLDS]],
    [
      "waits for its upgrade",
      planeOf("v1.36.4"),
      "v1.36.4",
      ["The control plane waits for its upgrade to v1.37.0: new Machines can wait until it is done."],
    ],
    [
      "is past the version of the template",
      planeOf("v1.37.0"),
      "v1.36.4",
      ["It is at v1.36.4 and the control plane at v1.37.0: new Machines can wait until they are the same."],
    ],
    ["holds nothing back", planeOf("v1.37.0"), "v1.37.0", []],
  ])("is said after the rollout that starts, with a control plane that %s", (_what, controlPlane, version, lines) => {
    const given = { controlPlane, counters: SOME, spec: { template: { spec: { version } } } };

    expect(resumeSays(given)).toEqual([STARTS, ...lines]);
    // Of no Pause, which asks for none.
    expect(pauseSays(given)).toEqual([WAITS, GOES_ON]);
  });

  it("is said where a rollout may start, and not where none is needed, or the whole is paused", () => {
    expect(resumeSays({ controlPlane: UPGRADING, counters: {} })).toEqual([NOT_KNOWN, HOLDS]);
    expect(
      resumeSays({
        controlPlane: UPGRADING,
        spec: { rollout: { after: DELETED } },
        sets: [setOf("1", 3, { created: CREATED })],
      }),
    ).toEqual([DATE_PASSED, HOLDS]);
    expect(resumeSays({ controlPlane: UPGRADING })).toEqual([ALL]);
    expect(resumeSays({ controlPlane: UPGRADING, counters: SOME, does: ["Paused"] })).toEqual([WHOLE]);
  });

  it("is said under OnDelete of a higher number that waited, and of no other", () => {
    const asks = (replicas: number, does: readonly string[] = []) =>
      resumeSays({
        controlPlane: UPGRADING,
        spec: { ...DELETE_ALONE, replicas },
        revision: "2",
        sets: TWO,
        counters: SOME,
        does,
      });

    expect(asks(5)).toEqual(["It asks for 5 Machines and has 3: the scaling starts at once.", HOLDS, ON_DELETE]);
    expect(asks(2)).toEqual(["It asks for 2 Machines and has 3: the scaling starts at once.", ON_DELETE]);
    expect(asks(3)).toEqual([ON_DELETE]);
    expect(asks(5, ["Paused"])).toEqual([ON_DELETE, WHOLE]);
  });

  it("is not said where the control plane or the Cluster was not read", () => {
    expect(resumeSays({ counters: SOME })).toEqual([STARTS]);
    expect(resumeSays({ counters: SOME, controlPlane: UPGRADING, cluster: "not-read" })).toEqual([STARTS]);
  });
});

describe("what holds back a Machine of the older template once a Pause stops before the first new one (SPEC-0018, F12)", () => {
  const WAITS_FOR_RESUME =
    "With its rollouts paused a new Machine is at v1.36.4, and the control plane is at v1.37.0: new ones can wait until the resume";
  const OLD = { version: "v1.36.4" };
  const SAME = { version: "v1.37.0" };
  const says = (sets: Sets, controlPlane?: ReadControlPlane, version = "v1.37.0", given: Case = {}) =>
    pauseSays({
      revision: "2",
      does: ["Rolling out"],
      sets,
      controlPlane,
      ...given,
      spec: { template: { spec: { version } }, ...given.spec },
    });
  const AT = planeOf("v1.37.0");

  // The topology of its Cluster asks for v1.37.0, and no check lets another version than that of the control plane pass.
  it.each<[string, Sets, ReadControlPlane | undefined, version: string, string[]]>([
    ["its version is refused", [setOf("2", 0), setOf("1", 2, OLD)], AT, "v1.37.0", [`${WAITS_FOR_RESUME}.`]],
    ["the same, with no current one yet", [setOf("1", 3, OLD)], AT, "v1.37.0", [`${WAITS_FOR_RESUME}.`]],
    [
      "that of the template is refused too",
      [setOf("2", 0), setOf("1", 2, OLD)],
      AT,
      "v1.38.0",
      [`${WAITS_FOR_RESUME}, and then until its template and the control plane are at the same version.`],
    ],
    [
      "that of the largest of two is refused",
      [setOf("2", 0), setOf("1", 1, SAME), setOf("0", 3, OLD)],
      AT,
      "v1.37.0",
      [`${WAITS_FOR_RESUME}.`],
    ],
    [
      "that of the smaller of two is refused, which makes none",
      [setOf("2", 0), setOf("1", 3, SAME), setOf("0", 1, OLD)],
      AT,
      "v1.37.0",
      [],
    ],
    ["that of the template alone is refused", [setOf("2", 0), setOf("1", 2, SAME)], AT, "v1.38.0", []],
    ["the control plane is upgrading", [setOf("2", 0), setOf("1", 2, SAME)], UPGRADING, "v1.37.0", [HOLDS]],
    [
      "the control plane waits for its upgrade",
      [setOf("2", 0), setOf("1", 2, OLD)],
      planeOf("v1.36.4"),
      "v1.36.4",
      ["The control plane waits for its upgrade to v1.37.0: new Machines can wait until it is done."],
    ],
    ["the control plane was not read", [setOf("2", 0), setOf("1", 2, OLD)], undefined, "v1.37.0", []],
  ])("is said after it where %s", (_what, sets, controlPlane, version, lines) => {
    expect(says(sets, controlPlane, version)).toEqual([WAITS, GOES_ON, BEFORE_FIRST, ...lines]);
  });

  it("is said of no other pause", () => {
    const first = [setOf("2", 0), setOf("1", 2, OLD)];

    // Of the three other ends of the rollout, each with an older MachineSet at the version that is refused.
    expect(says([setOf("2", 1, SAME), setOf("1", 3, OLD)], AT)).toEqual([WAITS, GOES_ON, HALFWAY]);
    expect(says([setOf("2", 3, SAME), setOf("1", 1, OLD)], AT)).toEqual([WAITS, GOES_ON, ENDS_ONCE]);
    expect(says([setOf("2", 3, SAME), setOf("1", 0, OLD)], AT)).toEqual([WAITS, GOES_ON, ENDS]);
    expect(says(first, AT, "v1.37.0", { does: [] })).toEqual([WAITS, GOES_ON]);
    expect(says(first, AT, "v1.37.0", { does: ["Rolling out", "Paused"] })).toEqual([WAITS, WHOLE]);
    expect(says(first, AT, "v1.37.0", { spec: DELETE_ALONE })).toEqual([WAITS, GOES_ON_DELETE, ON_DELETE]);
  });
});

describe("the number that waited for the resume (SPEC-0019, F12)", () => {
  const scaling = (asked: string, has: number) => `It asks for ${asked} and has ${has}: the scaling starts at once.`;
  const asks = (replicas: number | undefined, has: number, given: Case = {}) =>
    resumeSays({
      spec: { ...DELETE_ALONE, replicas },
      revision: "2",
      sets: TWO,
      counters: { replicas: has, upToDateReplicas: 1 },
      ...given,
    });

  it("is said under OnDelete with Machines of an older template, more or fewer, before the strategy", () => {
    expect(asks(5, 3)).toEqual([scaling("5 Machines", 3), ON_DELETE]);
    expect(asks(2, 3)).toEqual([scaling("2 Machines", 3), ON_DELETE]);
    expect(asks(1, 3)).toEqual([scaling("1 Machine", 3), ON_DELETE]);
    expect(asks(0, 3)).toEqual([scaling("0 Machines", 3), ON_DELETE]);
    expect(asks(3, 3)).toEqual([ON_DELETE]);
  });

  it("is said of an older MachineSet alone, and of those that were not read, only when it is higher", () => {
    // A lower number is carried out during the pause, or may be.
    for (const sets of [OLDER_ALONE, "pending", "held", "not-read"] as const) {
      expect(asks(5, 3, { sets })).toEqual([scaling("5 Machines", 3), ON_DELETE]);
      expect(asks(2, 3, { sets })).toEqual([ON_DELETE]);
    }
  });

  it("is not said where nothing waited, or where that is not known", () => {
    const upToDate = { replicas: 3, upToDateReplicas: 3 };

    // One MachineSet, the current one, takes any number.
    expect(asks(5, 3, { sets: [setOf("2", 5)], counters: upToDate })).toEqual([ALL, ON_DELETE]);
    // The rest of the MachineDeployment is paused, and so it does not start.
    expect(asks(5, 3, { does: ["Paused"] })).toEqual([ON_DELETE, WHOLE]);
    expect(asks(5, 3, { changed: "yes" })).toEqual([ON_DELETE]);
    expect(asks(undefined, 3)).toEqual([ON_DELETE]);
    expect(asks(5, 3, { counters: { upToDateReplicas: 1 } })).toEqual([ON_DELETE]);
  });

  it("is never said under RollingUpdate, whose scaling goes on during the pause", () => {
    expect(asks(5, 3, { spec: { replicas: 5 } })).toEqual([
      "Its rollout starts at once: 1 of its 3 Machines is up to date.",
    ]);
  });
});

describe("a date that has passed during the pause (SPEC-0020, F2, F4)", () => {
  const DATE = "2025-12-31T23:59:50Z";
  const after = Date.parse(DATE);
  const dated = (given: Case = {}, date: unknown = DATE) =>
    resumeSays({ sets: [setOf("1", 3)], ...given, spec: { ...given.spec, rollout: { after: date } } });

  it("says that its Machines are replaced, while the counters are still those of before", () => {
    expect(dated()).toEqual([DATE_PASSED]);
    expect(dated({ now: after })).toEqual([DATE_PASSED]);
    // Those of one MachineSet of two are enough.
    expect(dated({ sets: [setOf("1", 2, { created: DATE }), setOf("0", 1)] })).toEqual([DATE_PASSED]);
    // With no count of those up to date the date is known all the same.
    expect(dated({ counters: {} })).toEqual([DATE_PASSED]);
  });

  it("says that all are as its template asks before the date, and with no Machine that is older than it", () => {
    expect(dated({ now: after - 1000 })).toEqual([ALL]);
    expect(dated({}, null)).toEqual([ALL]);
    expect(dated({}, "soon")).toEqual([ALL]);
    expect(dated({ sets: [setOf("1", 3, { created: DATE })] })).toEqual([ALL]);
    expect(dated({ sets: [setOf("1", 3, { machines: [{ metadata: { deletionTimestamp: DELETED } }] })] })).toEqual([
      ALL,
    ]);
    expect(dated({ sets: [setOf("1", 0)] })).toEqual([ALL]);
  });

  it("does not say how many are up to date where its Machines were not read, once the date has passed", () => {
    for (const sets of [
      "pending",
      "held",
      "not-read",
      [setOf("1", 3, { machines: "pending" })],
      [setOf("1", 3, { machines: "held" })],
    ] as const) {
      expect(dated({ sets })).toEqual([NOT_KNOWN]);
      expect(dated({ sets, now: after - 1000 })).toEqual([ALL]);
      expect(dated({ sets }, "soon")).toEqual([ALL]);
      expect(resumeSays({ sets })).toEqual([ALL]);
    }
  });

  it("leaves the count of those up to date, once the controller made it", () => {
    expect(dated({ counters: { replicas: 3, upToDateReplicas: 0 }, does: ["Rollout paused"] })).toEqual([
      "Its rollout starts at once: 0 of its 3 Machines are up to date.",
    ]);
  });

  it("leaves the line of OnDelete and that of the whole pause, and says beside them that all are as asked only when they are", () => {
    const onDelete = (given: Case = {}) =>
      resumeSays({ ...given, spec: { rollout: { after: DATE, strategy: { type: "OnDelete" } } } });

    expect(onDelete()).toEqual([ON_DELETE]);
    expect(onDelete({ sets: "not-read" })).toEqual([ON_DELETE]);
    expect(onDelete({ now: after - 1000 })).toEqual([ALL, ON_DELETE]);
    expect(dated({ does: ["Paused"] })).toEqual([WHOLE]);
    expect(dated({ does: ["Paused"], now: after - 1000 })).toEqual([ALL, WHOLE]);
  });

  it("is of no Pause", () => {
    expect(pauseSays({ spec: { rollout: { after: DATE } } })).toEqual([WAITS, GOES_ON]);
  });
});

describe("who else writes the field (SPEC-0018, G3)", () => {
  const wrote = (manager: string, field = "f:paused") => ({
    metadata: {
      managedFields: [
        { manager, operation: "Update", time: "2026-01-01T00:00:00Z", fieldsV1: { "f:spec": { [field]: {} } } },
      ],
    },
  });

  it.each(["pause", "resume"] as const)("is named for a %s, clusterctl too, when it can write it again", (verb) => {
    const others = (given: Case) => planOf(verb, { ...given, paused: verb === "resume" }).others;

    for (const manager of ["clusterctl", "another-tool"]) {
      expect(others(wrote(manager))).toEqual([`${manager} wrote this field last, and can write it again.`]);
    }
    expect(others(wrote("Freelens"))).toEqual([]);
    expect(others(wrote("kubectl-patch"))).toEqual([]);
    expect(others(wrote("another-tool", "f:replicas"))).toEqual([]);
    expect(others({})).toEqual([]);
  });
});

describe("what is written (SPEC-0019, The requests)", () => {
  const target = offered(pausingOf()).target;
  const write = (from: boolean | null, to: true | null) => ({
    verb: "patch",
    target,
    guards: [],
    path: "/spec/paused",
    label: "spec.paused",
    from,
    to,
  });

  it.each([
    ["not set", undefined, null],
    ["false", false, false],
  ])("by a Pause of a field that is %s", (_what, paused, from) => {
    expect(planOf("pause", { paused })).toEqual({
      writes: [write(from, true)],
      then: [WAITS, GOES_ON],
      others: [],
      notUndone: [],
      confirm: "Pause rollouts",
      accepted: "Asked to pause the rollouts of MachineDeployment md-0.",
      acceptedLate: "The rollouts of MachineDeployment md-0 are paused.",
      basis: JSON.stringify([from]),
      changed: { words: "The pause changed while you were here.", button: "Show it as it is now" },
    });
  });

  it("by a Resume, which takes the field away and leaves no false", () => {
    expect(planOf("resume", { paused: true })).toEqual({
      writes: [write(true, null)],
      then: [ALL],
      others: [],
      notUndone: [],
      confirm: "Resume rollouts",
      accepted: "Asked to resume the rollouts of MachineDeployment md-0.",
      acceptedLate: "The rollouts of MachineDeployment md-0 are not paused any more.",
      basis: "[true]",
      changed: { words: "The pause changed while you were here.", button: "Show it as it is now" },
    });
  });

  it.each([
    ["a Pause", "pause", true, true, "Its rollouts are paused already."],
    ["a Resume of a field that is not set", "resume", undefined, null, "Its rollouts are not paused any more."],
    ["a Resume of a field that is false", "resume", false, null, "Its rollouts are not paused any more."],
  ] as const)(
    "by %s with nothing left: a write that changes nothing, and no button",
    (_what, verb, paused, to, words) => {
      const plan = planOf(verb, { paused });

      expect(plan.writes).toEqual([write(to, to)]);
      expect(plan.changed).toEqual({ words });
      expect(plan.then).toEqual([]);
    },
  );

  it("is nothing once the button is off, with why, and never on the basis of a value of the field", () => {
    const deleting = planOf("pause", { metadata: { deletionTimestamp: DELETED } });
    const gone = rolloutsPlanOf("resume", goneRollouts(pausingOf({ paused: true })));

    expect(deleting).toMatchObject({ writes: [], then: [], problem: "It is being deleted." });
    expect(deleting.gone).toBeUndefined();
    expect(deleting.changed).toEqual({ words: "It is being deleted." });
    expect(gone).toMatchObject({ writes: [], then: [], gone: "The MachineDeployment is not there any more." });
    expect(gone.problem).toBeUndefined();
    expect(gone.changed).toEqual({ words: "The MachineDeployment is not there any more." });
    for (const { basis } of [deleting, gone]) expect(["[null]", "[true]", "[false]"]).not.toContain(basis);
  });

  it("rests on the value of the field alone", () => {
    const basis = (given: Case) => planOf("pause", given).basis;

    expect(new Set([basis({}), basis({ paused: false }), basis({ paused: true })]).size).toBe(3);
    expect(basis({ does: ["Rolling out"], counters: { replicas: 1 }, metadata: OWNED })).toBe(basis({}));
  });
});

describe("the pause of the rollouts on every set of the fixtures", () => {
  interface Found {
    readonly state: string;
    readonly name: string;
    readonly rollout: MachineDeploymentRollout;
  }

  // The row and the action as the details of each MachineDeployment give them, from the reads of its set.
  const found = STATES.flatMap((state): Found[] => {
    const objects = fixtureSet(state) as unknown as KubeObjectData[];
    const source = treeSourceOf(objects, { providers: READ_NO_DEPLOYMENT });
    const index = indexContext({ ...source.objects, clusters: source.clusters });
    const read = { index, now: CAPTURE, memo: new StatusMemo(), kinds: source.objects.tree?.providers };

    return ofKind<MachineDeploymentObject>(objects as never, "MachineDeployment").map((object) => ({
      state,
      name: object.metadata.name ?? "",
      rollout: machineDeploymentDetailsOf({ ...read, row: machineDeploymentRowOf(index, object, CAPTURE, read.memo) })
        .rollout,
    }));
  });

  const sayingOf = (line: string) =>
    found
      .filter(({ rollout: { pausing } }) => rolloutsPlanOf(pausing.verb, pausing).then.includes(line))
      .map(({ name }) => name.replace("freelens-capi-", ""));

  it("is on for each but the one that is deleted with its Cluster, and a Resume for the one that is paused", () => {
    // Counted in the files.
    expect(found).toHaveLength(
      STATES.flatMap((state) => fixtureSet(state)).filter(({ kind }) => kind === "MachineDeployment").length,
    );
    expect(
      found.filter(({ rollout: { pausing } }) => pausing.state === "off").map(({ state, name }) => [state, name]),
    ).toEqual([["deleting", "freelens-capi-deleting-md-0-8dcql"]]);
    expect(found.filter(({ rollout: { pausing } }) => pausing.verb === "resume").map(({ name }) => name)).toEqual([
      "freelens-capi-rollout-states-paused",
    ]);
    for (const { name, rollout } of found) {
      expect([name, rollout.rollouts.value]).toEqual([
        name,
        name.endsWith("rollout-states-paused") ? "paused by spec.paused" : "not paused",
      ]);
    }
  });

  it("says of the one whose rollouts are paused what waits, and that nothing repairs its Machines", () => {
    const { rollouts, pausing } = found.filter(({ name }) => name.endsWith("rollout-states-paused"))[0].rollout;

    expect(rollouts.remarks).toEqual([STILL_SCALES, "No unhealthy Machine is replaced until the resume."]);
    expect(rolloutsPlanOf("resume", pausing).then).toEqual([
      "Its rollout starts at once: 0 of its 1 Machine is up to date.",
    ]);
  });

  it("says of a Pause what the model says of each and of its Cluster", () => {
    expect(sayingOf(WAITS)).toHaveLength(found.length - 2);
    // But of the two that are paused as a whole, and of the two under OnDelete.
    expect(sayingOf(GOES_ON)).toHaveLength(found.length - 6);
    expect(sayingOf(GOES_ON_DELETE)).toEqual(["rollout-states-on-delete", "topology-states-md-1-jd5hr"]);
    expect(sayingOf(HALFWAY)).toEqual(["rolling-out-md-0-t96dp"]);
    expect(sayingOf(BEFORE_FIRST)).toEqual([]);
    // Whose current MachineSet asks for all its Machines, that of the second beside an older one that asks for some.
    expect(sayingOf(ENDS)).toEqual(["machine-states-md-0-h6t4w"]);
    expect(sayingOf(ENDS_ONCE)).toEqual(["topology-states-md-0-rz8kw"]);
    expect(sayingOf(ON_DELETE)).toEqual(["rollout-states-on-delete", "topology-states-md-1-jd5hr"]);
    expect(sayingOf(WHOLE)).toEqual(["kamaji-paused-md-0", "paused-md-0-vzf8f"]);
    expect(sayingOf(UPGRADE)).toEqual([
      "scaling-up-held-md-0-fn7vm",
      "topology-deferred-md-1-h4dxw",
      "topology-deferred-md-2-r9gpz",
      "topology-hook-blocked-md-0-5z68p",
      "topology-pending-md-0-j8xwd",
      "topology-pending-md-1-q2lpv",
      "topology-pending-md-2-v5nqr",
      "topology-pending-md-3-d9krs",
      "topology-pending-md-4-t4zdj",
      "topology-states-md-0-rz8kw",
      "topology-states-md-1-jd5hr",
      "upgrading-md-0-82krw",
    ]);
  });

  it("knows how many Machines of each are up to date, but of the one with no status", () => {
    const machinesIn = (end: string) =>
      offered(found.filter(({ name }) => name.endsWith(end))[0].rollout.pausing).facts.machines;

    expect(
      found
        .filter(({ rollout: { pausing } }) => pausing.state === "offered" && pausing.facts.machines === undefined)
        .map(({ name }) => name),
    ).toEqual(["freelens-capi-no-status-md-0"]);
    expect(machinesIn("rolling-out-md-0-t96dp")).toEqual({ upToDate: 1, all: 3 });
    expect(machinesIn("rollout-states-paused")).toEqual({ upToDate: 0, all: 1 });
  });

  it("asks for no name, and never calls its button Pause alone", () => {
    for (const { rollout } of found) {
      for (const verb of ["pause", "resume"] as const) {
        const plan = rolloutsPlanOf(verb, rollout.pausing);

        expect(plan.typedName).toBeUndefined();
        expect(plan.confirm).toBe(verb === "pause" ? "Pause rollouts" : "Resume rollouts");
      }
    }
  });
});
