import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind } from "../../../test/fixture-sets";
import { byRevision, isCurrent, REVISION_ANNOTATION, revisionOf, revisionSort } from "./revisions";

import type { KubeObjectData } from "../status/index";

// The cases of the revisions of a rollout (SPEC-0009, P2, P4, P9, facts 5 and 8): the test by which the MachineSet
// controller tells the current MachineSet, in the five cases of the table of P4, and the order of the views, on the
// MachineSets of the fixtures of SPEC-0002 and on objects made here.

// An object with a revision, or with no annotation of it.
function object(name: string, revision?: string): KubeObjectData {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "MachineSet",
    metadata: {
      name,
      namespace: "default",
      ...(revision === undefined ? {} : { annotations: { [REVISION_ANNOTATION]: revision } }),
    },
  } as KubeObjectData;
}

function nameOf(set: KubeObjectData): string {
  return (set.metadata as { name: string }).name;
}

const names = (sets: readonly KubeObjectData[]) => sets.map(nameOf);

// The MachineSets of a set of the fixtures, and its MachineDeployment of a name.
function rolloutOf(state: string, deployment: string): { sets: KubeObjectData[]; deployment: KubeObjectData } {
  const objects = fixtureSet(state);
  const found = ofKind<KubeObjectData>(objects, "MachineDeployment").find((entry) => nameOf(entry) === deployment);

  if (found === undefined) throw new Error(`no MachineDeployment ${deployment} in ${state}`);
  return { sets: ofKind<KubeObjectData>(objects, "MachineSet"), deployment: found };
}

describe("the revision of an object", () => {
  it("is the annotation as written, empty when the object carries none", () => {
    expect(revisionOf(object("a", "12"))).toBe("12");
    expect(revisionOf(object("a", "not a number"))).toBe("not a number");
    expect(revisionOf(object("a", ""))).toBe("");
    expect(revisionOf(object("a"))).toBe("");
  });
});

describe("the current MachineSet (P4)", () => {
  it("is Current with the revision of its MachineDeployment, and not with another", () => {
    expect(isCurrent(object("set", "2"), object("deployment", "2"))).toBe(true);
    expect(isCurrent(object("set", "1"), object("deployment", "2"))).toBe(false);
  });

  it("is not Current with a value against a missing or an empty one, either way", () => {
    for (const missing of [undefined, ""]) {
      expect(isCurrent(object("set", "1"), object("deployment", missing))).toBe(false);
      expect(isCurrent(object("set", missing), object("deployment", "1"))).toBe(false);
    }
  });

  it("is Current with none on either, a missing one counting as an empty one", () => {
    for (const [set, deployment] of [
      [undefined, undefined],
      ["", ""],
      [undefined, ""],
      ["", undefined],
    ]) {
      expect(isCurrent(object("set", set), object("deployment", deployment))).toBe(true);
    }
  });

  it("compares the two values as written, and not the numbers that they write", () => {
    expect(isCurrent(object("set", "02"), object("deployment", "2"))).toBe(false);
  });

  it("is the new MachineSet of a rollout, and none of a MachineDeployment whose rollouts are paused with a change pending", () => {
    const rolling = rolloutOf("rolling-out", "freelens-capi-rolling-out-md-0-t96dp");
    const paused = rolloutOf("rollout-states", "freelens-capi-rollout-states-paused");
    const current = ({ sets, deployment }: typeof rolling) => names(sets.filter((set) => isCurrent(set, deployment)));

    expect(current(rolling)).toEqual(["freelens-capi-rolling-out-md-0-t96dp-k525t"]);
    expect(
      current({ ...paused, sets: paused.sets.filter((set) => nameOf(set).includes("rollout-states-paused-")) }),
    ).toEqual([]);
  });
});

describe("the order of the MachineSets (P9)", () => {
  it("puts the highest revision first, by number and never by text", () => {
    expect(names(byRevision([object("nine", "9"), object("ten", "10"), object("two", "2")]))).toEqual([
      "ten",
      "nine",
      "two",
    ]);
    // Two numbers that a double cannot tell apart, in an order that their names would not give.
    expect(names(byRevision([object("a-low", "9007199254740992"), object("b-high", "9007199254740993")]))).toEqual([
      "b-high",
      "a-low",
    ]);
  });

  it("reads a revision written with a sign as the number that it writes, as the project parses it", () => {
    // The names would give the other order, and one that is no number stays last.
    expect(
      names(
        byRevision([object("a-text", "1a"), object("b-minus", "-1"), object("c-two", "2"), object("d-plus", "+3")]),
      ),
    ).toEqual(["d-plus", "c-two", "b-minus", "a-text"]);
  });

  it("puts those with no number last, a missing one, an empty one and a text alike", () => {
    expect(
      names(byRevision([object("c-missing"), object("b-empty", ""), object("a-text", "1a"), object("z-first", "1")])),
    ).toEqual(["z-first", "a-text", "b-empty", "c-missing"]);
  });

  it("orders those of one revision by the name, and gives a new list, the one that it takes left as it is", () => {
    const sets = [object("set-b", "3"), object("set-a", "3"), object("set-c", "4")];

    expect(names(byRevision(sets))).toEqual(["set-c", "set-a", "set-b"]);
    expect(names(sets)).toEqual(["set-b", "set-a", "set-c"]);
  });

  it("puts the new MachineSet of a rollout before the old one, whatever their names", () => {
    const { sets } = rolloutOf("rolling-out", "freelens-capi-rolling-out-md-0-t96dp");
    const onDelete = rolloutOf("rollout-states", "freelens-capi-rollout-states-on-delete").sets.filter((set) =>
      nameOf(set).includes("on-delete"),
    );

    expect(byRevision([...sets].reverse()).map((set) => [nameOf(set), revisionOf(set)])).toEqual([
      ["freelens-capi-rolling-out-md-0-t96dp-k525t", "2"],
      ["freelens-capi-rolling-out-md-0-t96dp-xkg62", "1"],
    ]);
    expect(byRevision(onDelete).map((set) => revisionOf(set))).toEqual(["2", "1"]);
  });
});

describe("the sort of the column Revision (P4, P6)", () => {
  // As the host sorts a column in its ascending order, two numbers by their difference, from the reverse of the order.
  const sorted = (...sets: readonly KubeObjectData[]) =>
    names(
      [...sets].reverse().sort((one, other) => {
        const [a, b] = [revisionSort(one), revisionSort(other)];

        return a === b ? 0 : a < b ? -1 : 1;
      }),
    );

  it("gives the number of the revision, the highest first, so by number and never by text", () => {
    expect(sorted(object("ten", "10"), object("nine", "9"), object("two", "2"), object("minus", "-1"))).toEqual([
      "ten",
      "nine",
      "two",
      "minus",
    ]);
    // A sign as the project parses it.
    expect(revisionSort(object("plus", "+3"))).toBe(revisionSort(object("three", "3")));
  });

  it("puts those with no number last, a missing one, an empty one and a text alike", () => {
    for (const revision of [undefined, "", "1a", "next"]) {
      expect(revisionSort(object("none", revision))).toBe(Number.POSITIVE_INFINITY);
    }
    expect(sorted(object("one", "1"), object("zero", "0"), object("text", "9a"))).toEqual(["one", "zero", "text"]);
  });

  it("gives the MachineSets of the fixtures the order of the MachineSets of a MachineDeployment", () => {
    const { sets } = rolloutOf("rollout-states", "freelens-capi-rollout-states-on-delete");
    const own = sets.filter((set) => nameOf(set).includes("on-delete"));

    expect(own).toHaveLength(2);
    expect(sorted(...byRevision(own))).toEqual(names(byRevision(own)));
  });
});
