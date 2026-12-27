/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { describe, expect, it } from "vitest";
import { parseDetailsAddress } from "./details-address";
import { OBJECT_FILTERS, objectChipWords, objectEmptyWords } from "./object-filter";
import { ownerChipWords, ownerEmptyWords, parseOwnerAddress } from "./owner-address";

import type { ObjectListRead, SetObjectFilter } from "./object-filter";
import type { OwnerListRead, SetOwnerFilter } from "./owner-address";

// The words of the filters of the page of the Machines by an object that is not their owner (SPEC-0013, P8): those of
// the filter by owner (SPEC-0009, P10, P15), with the kind and the noun of the object in the place of its.

const { healthCheck, drainRule } = OBJECT_FILTERS;

function filterOf(value: string): SetObjectFilter {
  const filter = parseDetailsAddress(value);

  if (filter.state === "closed") throw new Error(`"${value}" sets no filter`);
  return filter;
}

function ownerOf(value: string): SetOwnerFilter {
  const filter = parseOwnerAddress(value);

  if (filter.state === "closed") throw new Error(`"${value}" sets no filter`);
  return filter;
}

const CHECK = filterOf("team-a/blue");
const OWNER = ownerOf("cluster.x-k8s.io/MachineSet/team-a/blue");

// What the filter by owner says of a MachineSet, said of a MachineHealthCheck.
function ofCheck(words: string): string {
  return words.replaceAll("MachineSet ", "MachineHealthCheck ").replaceAll("no owner", "no health check");
}

describe("the filter by a health check (SPEC-0013, P8)", () => {
  it("is the parameter health-check of the page, which names a MachineHealthCheck", () => {
    expect(healthCheck).toEqual({ param: "health-check", kind: "MachineHealthCheck", noun: "health check" });
  });

  it("shows the kind and the name on its chip, as that of an owner, and a value that names no check as written", () => {
    expect(objectChipWords(healthCheck, CHECK)).toEqual({
      text: "MachineHealthCheck blue",
      label: "Remove the filter by MachineHealthCheck blue",
    });
    expect(objectChipWords(healthCheck, CHECK).label).toBe(ofCheck(ownerChipWords(OWNER).label));
    for (const value of ["blue", "a/b/c", "a/"]) {
      expect(objectChipWords(healthCheck, filterOf(value))).toEqual({
        text: value,
        label: `Remove the filter by health check ${value}`,
      });
    }
  });

  it.each<[ObjectListRead, OwnerListRead, string]>([
    ["read", "read", "No Machines of MachineHealthCheck blue in team-a"],
    [
      "missing",
      "missing",
      "The address names no health check that the page read: no MachineHealthCheck blue in the namespace team-a, which it read.",
    ],
    [
      "outside",
      "outside",
      "The namespace team-a of the MachineHealthCheck blue is not selected in the namespace filter, so the page has not read its Machines.",
    ],
  ])("says in the place of the rows, of a check %s, what the filter by owner says", (read, ofOwner, words) => {
    expect(objectEmptyWords(healthCheck, CHECK, read, [])).toBe(words);
    expect(ofCheck(ownerEmptyWords(OWNER, ofOwner))).toBe(words);
  });

  it("says that the checks are held back, which tell the Machines, and never that there is none", () => {
    expect(objectEmptyWords(healthCheck, CHECK, "held", ["web in team-a"])).toBe(
      "The MachineHealthChecks of the namespace team-a, which tell the Machines of the MachineHealthCheck blue, could not be read, and are held back until a load of them ends well.",
    );
  });

  it("says with the other filters that no Machine is of all that they name, and nothing of any alone", () => {
    expect(objectEmptyWords(healthCheck, CHECK, "read", ["web in team-a"])).toBe(
      ofCheck(ownerEmptyWords(OWNER, "read", { namespace: "team-a", name: "web" })),
    );
    expect(objectEmptyWords(healthCheck, CHECK, "read", ["MachineSet md-0"])).toBe(
      "No Machines of MachineSet md-0 are of MachineHealthCheck blue in team-a",
    );
    expect(objectEmptyWords(healthCheck, CHECK, "read", ["web in team-a", "MachineSet md-0"])).toBe(
      "No Machines of web in team-a and of MachineSet md-0 are of MachineHealthCheck blue in team-a",
    );
  });

  it("gives a value of another form as written, whatever the page read", () => {
    for (const read of ["read", "missing", "outside", "held"] as const) {
      expect(objectEmptyWords(healthCheck, filterOf("a/b/c"), read, ["web in team-a"])).toBe(
        'The address names no health check: the value of health-check is "a/b/c", which is not <namespace>/<name>.',
      );
    }
  });
});

// The words of the filter by a health check, said of a MachineDrainRule: they are one place for the two (SPEC-0013, P8).
function ofRule(words: string): string {
  return words
    .replaceAll("MachineHealthCheck", "MachineDrainRule")
    .replaceAll("health check", "drain rule")
    .replaceAll("health-check", "drain-rule");
}

describe("the filter by a drain rule (SPEC-0013, P8)", () => {
  it("is the parameter drain-rule of the page, which names a MachineDrainRule", () => {
    expect(drainRule).toEqual({ param: "drain-rule", kind: "MachineDrainRule", noun: "drain rule" });
  });

  it("shows the kind and the name on its chip, and a value that names no rule as written", () => {
    expect(objectChipWords(drainRule, CHECK)).toEqual({
      text: "MachineDrainRule blue",
      label: "Remove the filter by MachineDrainRule blue",
    });
    expect(objectChipWords(drainRule, filterOf("a/b/c"))).toEqual({
      text: "a/b/c",
      label: "Remove the filter by drain rule a/b/c",
    });
  });

  it("says in the place of the rows what the filter by a health check says, with its own kind and noun", () => {
    for (const read of ["read", "missing", "outside", "held"] as const) {
      for (const [value, others] of [
        ["team-a/blue", []],
        ["team-a/blue", ["web in team-a"]],
        ["blue", []],
      ] as const) {
        const filter = filterOf(value);

        expect(objectEmptyWords(drainRule, filter, read, others)).toBe(
          ofRule(objectEmptyWords(healthCheck, filter, read, others)),
        );
      }
    }
    expect(objectEmptyWords(drainRule, CHECK, "missing", [])).toBe(
      "The address names no drain rule that the page read: no MachineDrainRule blue in the namespace team-a, which it read.",
    );
  });

  it("says of a rule with a selector that is not valid that it selects no Machine and that the drain fails, and never just that it has none (P11)", () => {
    for (const others of [[], ["web in team-a"]]) {
      expect(objectEmptyWords(drainRule, CHECK, "not-valid", others)).toBe(
        "A selector of the MachineDrainRule blue in team-a is not valid, so it selects no Machine, and the drain of a Machine of the namespace fails.",
      );
    }
  });

  it("says that the Clusters could not be read, whose labels the rule asks, and never that it has no Machine", () => {
    expect(objectEmptyWords(drainRule, CHECK, "unread-clusters", ["web in team-a"])).toBe(
      "The Clusters of the namespace team-a, whose labels the MachineDrainRule blue asks, could not be read.",
    );
  });

  it("gives a value of another form as written, whatever the page read", () => {
    for (const read of ["not-valid", "unread-clusters"] as const) {
      expect(objectEmptyWords(drainRule, filterOf("a/b/c"), read, [])).toBe(
        'The address names no drain rule: the value of drain-rule is "a/b/c", which is not <namespace>/<name>.',
      );
    }
  });
});
