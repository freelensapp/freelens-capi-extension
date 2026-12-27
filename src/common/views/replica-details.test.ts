import { describe, expect, it } from "vitest";
import { amountOf, boundOf, countersIn, replicaSubjectTarget, selectorOf, written } from "./replica-details";

import type { KubeObjectData } from "../status/index";

// The cases of what the details of a MachineDeployment and of a MachineSet share (SPEC-0009, "The details", P7, P11),
// for what the cases of the two kinds, in `machine-deployment-details.test.ts` and `machine-set-details.test.ts`, do
// not ask: the forms of a value, the words of a bound by its kind, and what a name in a message opens, in both
// directions.

const object = (kind: string, name: string, namespace: string, fields: object = {}): KubeObjectData =>
  ({ apiVersion: "cluster.x-k8s.io/v1beta2", kind, metadata: { name, namespace }, ...fields }) as KubeObjectData;

describe("a value as written", () => {
  it("is a text, undefined while unset, empty or of another type", () => {
    expect([written("a"), written(""), written(undefined), written({})]).toEqual([
      "a",
      undefined,
      undefined,
      undefined,
    ]);
  });

  it("is, for an amount, a number too, 0 among them, or a percentage", () => {
    expect([amountOf(0), amountOf(2), amountOf("25%"), amountOf(undefined), amountOf("")]).toEqual([
      "0",
      "2",
      "25%",
      undefined,
      undefined,
    ]);
  });

  it("is the selector of the status, hidden while unset", () => {
    expect(selectorOf(object("MachineSet", "a", "one", { status: { selector: "a=b" } }))).toBe("a=b");
    expect(selectorOf(object("MachineSet", "a", "one", { status: { selector: "" } }))).toBeUndefined();
    expect(selectorOf(object("MachineSet", "a", "one"))).toBeUndefined();
  });
});

describe("the counters", () => {
  it("take the tooltip of each from the caller, by its label, in Machines", () => {
    const counts = { Desired: "d", Current: "c", Ready: "r", Available: "a", "Up to date": "u" };
    const rows = countersIn(
      object("MachineSet", "a", "one", { spec: { replicas: 1 }, status: { replicas: 2 } }),
      counts,
    );

    expect(rows.map(({ label, text, tooltip }) => [label, text, ...tooltip])).toEqual([
      ["Desired", "1 Machine", "d"],
      ["Current", "2 Machines", "c"],
      ["Ready", "N/A, not written yet", "r"],
      ["Available", "N/A, not written yet", "a"],
      ["Up to date", "N/A, not written yet", "u"],
    ]);
  });
});

describe("the bound of the remediations (The details, 8)", () => {
  const bound = (maxInFlight: unknown) =>
    boundOf(
      object("MachineDeployment", "a", "one", { spec: { remediation: { maxInFlight } } }),
      (percentage) => `${percentage} of the caller`,
    );

  it("is a number, a percentage in the words of the caller, or none", () => {
    expect(bound(1)).toBe("at most 1 remediation at once");
    expect(bound(2)).toBe("at most 2 remediations at once");
    expect(bound(0)).toBe("at most 0 remediations at once");
    expect(bound("20%")).toBe("20% of the caller");
    expect(bound(undefined)).toBe("No bound");
    expect(boundOf(object("MachineDeployment", "a", "one"), () => "of the caller")).toBe("No bound");
  });
});

describe("a name in a message (P11)", () => {
  it.each([
    ["MachineSet", "machine-set"],
    ["MachineDeployment", "machine-deployment"],
  ] as const)(
    "opens the %s that the view read in the namespace, alone and in the plural, and is text otherwise",
    (kind, form) => {
      const other = { kind, objects: [object(kind, "here", "one"), object(kind, "there", "two")] };
      const target = (written: string, name: string) => replicaSubjectTarget(other, "one", written, name);

      for (const written of [kind, `${kind}s`]) {
        expect(target(written, "here"), written).toEqual({ form, namespace: "one", name: "here" });
        expect(target(written, "there"), written).toEqual({ form: "text" });
        expect(target(written, "absent"), written).toEqual({ form: "text" });
      }
      for (const written of [kind === "MachineSet" ? "MachineDeployment" : "MachineSet", "Machine", "Machines"]) {
        expect(target(written, "here"), written).toEqual({ form: "text" });
      }
    },
  );
});
