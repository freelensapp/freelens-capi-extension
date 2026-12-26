import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { IPAddressClaim } from "./ip-address-claim-v1beta2";

import type { IPAddressClaimObject } from "../../../common/status/index";
import type { Condition, IPPoolReference, V1Beta1Condition } from "../types";
import type { IPAddressClaimSpec, IPAddressClaimStatus, IPAddressReference } from "./ip-address-claim-v1beta2";

// The cases of SPEC-0015, "Tests", for the model of an IPAddressClaim: its static metadata, and its types, read against
// every claim of the fixtures (core/config/crd/bases/ipam.cluster.x-k8s.io_ipaddressclaims.yaml, the same at v1.14.4 and
// at v1.15.1), and their fit with the input of its rule of SPEC-0003.

// The fields of an interface, checked against it by the type check: every key, with whether the interface requires it.
type FieldsOf<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? "optional" : "required" };

const SPEC: FieldsOf<IPAddressClaimSpec> = { clusterName: "optional", poolRef: "required" };
const POOL: FieldsOf<IPPoolReference> = { name: "required", kind: "required", apiGroup: "required" };
const STATUS: FieldsOf<IPAddressClaimStatus> = {
  conditions: "optional",
  addressRef: "optional",
  deprecated: "optional",
};
const ADDRESS: FieldsOf<IPAddressReference> = { name: "required" };
const CONDITION: FieldsOf<Condition> = {
  type: "required",
  status: "required",
  observedGeneration: "optional",
  lastTransitionTime: "required",
  reason: "required",
  message: "required",
};
const DEPRECATED: FieldsOf<V1Beta1Condition> = {
  type: "required",
  status: "required",
  severity: "optional",
  lastTransitionTime: "required",
  reason: "optional",
  message: "optional",
};

// The fields of an object that the interface does not declare, and those that it requires and the object has not.
function misfits(value: object, shape: Readonly<Record<string, "optional" | "required">>): string[] {
  return [
    ...Object.keys(value).filter((key) => !(key in shape)),
    ...Object.keys(shape).filter((key) => shape[key] === "required" && !(key in value)),
  ];
}

interface Fixture {
  readonly apiVersion: string;
  readonly spec: IPAddressClaimSpec;
  readonly status?: IPAddressClaimStatus;
}

const CLAIMS = STATES.flatMap((state) => ofKind<Fixture>(fixtureSet(state), "IPAddressClaim"));

describe("the model of an IPAddressClaim at v1beta2", () => {
  it("has the static metadata of the definition, and the title of the page (SPEC-0015, P1)", () => {
    expect(IPAddressClaim.kind).toBe("IPAddressClaim");
    expect(IPAddressClaim.namespaced).toBe(true);
    expect(IPAddressClaim.apiBase).toBe("/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddressclaims");
    expect(IPAddressClaim.crd).toEqual({
      apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"],
      plural: "ipaddressclaims",
      singular: "ipaddressclaim",
      title: "IP Addresses",
    });
  });

  it("types every field of the claims of the fixtures, and requires none that one leaves out", () => {
    expect(CLAIMS.length).toBeGreaterThan(0);
    for (const { apiVersion, spec, status } of CLAIMS) {
      expect(apiVersion).toBe(IPAddressClaim.crd.apiVersions[0]);
      expect(misfits(spec, SPEC)).toEqual([]);
      expect(misfits(spec.poolRef, POOL)).toEqual([]);
      if (status === undefined) continue;
      expect(misfits(status, STATUS)).toEqual([]);
      if (status.addressRef !== undefined) expect(misfits(status.addressRef, ADDRESS)).toEqual([]);
      for (const condition of status.conditions ?? []) expect(misfits(condition, CONDITION)).toEqual([]);
      for (const condition of status.deprecated?.v1beta1?.conditions ?? []) {
        expect(misfits(condition, DEPRECATED)).toEqual([]);
      }
    }
  });

  it("fits the input of the status model, and refuses a claim that names no pool", () => {
    const asInput = (claim: IPAddressClaim): IPAddressClaimObject => claim;
    // @ts-expect-error: a claim names its pool (crd, `spec.required`)
    const noPool: IPAddressClaimSpec = { clusterName: "c" };
    // @ts-expect-error: the reference to a pool names its group (crd, `spec.poolRef.required`)
    const noGroup: IPPoolReference = { name: "blue", kind: "ExamplePool" };

    expect([typeof asInput, noPool, noGroup]).toHaveLength(3);
  });
});
