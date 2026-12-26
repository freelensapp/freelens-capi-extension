import { describe, expect, it } from "vitest";
import { fixtureSet, ofKind, STATES } from "../../../../test/fixture-sets";
import { IPAddress } from "./ip-address-v1beta2";

import type { KubeObjectData } from "../../../common/status/index";
import type { IPAddressSpec } from "./ip-address-v1beta2";

// The cases of SPEC-0015, "Tests", for the model of an IPAddress: its static metadata, and its types, read against every
// address of the fixtures (core/config/crd/bases/ipam.cluster.x-k8s.io_ipaddresses.yaml, the same at v1.14.4 and at
// v1.15.1). Its reference to a pool is that of a claim, whose test reads it.

type FieldsOf<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? "optional" : "required" };

const SPEC: FieldsOf<IPAddressSpec> = {
  claimRef: "required",
  poolRef: "required",
  address: "required",
  prefix: "required",
  gateway: "optional",
};

interface Fixture {
  readonly apiVersion: string;
  readonly spec: IPAddressSpec;
  readonly status?: unknown;
}

const ADDRESSES = STATES.flatMap((state) => ofKind<Fixture>(fixtureSet(state), "IPAddress"));

describe("the model of an IPAddress at v1beta2", () => {
  it("has the static metadata of the definition, and no title, since the kind has no page (SPEC-0015, P1)", () => {
    expect(IPAddress.kind).toBe("IPAddress");
    expect(IPAddress.namespaced).toBe(true);
    expect(IPAddress.apiBase).toBe("/apis/ipam.cluster.x-k8s.io/v1beta2/ipaddresses");
    expect(IPAddress.crd).toEqual({
      apiVersions: ["ipam.cluster.x-k8s.io/v1beta2"],
      plural: "ipaddresses",
      singular: "ipaddress",
    });
  });

  it("types every field of the addresses of the fixtures, requires none that one leaves out, and has no status", () => {
    const shape: Readonly<Record<string, string>> = SPEC;

    expect(ADDRESSES.length).toBeGreaterThan(0);
    for (const { apiVersion, spec, status } of ADDRESSES) {
      expect(apiVersion).toBe(IPAddress.crd.apiVersions[0]);
      expect(Object.keys(spec).filter((key) => !(key in shape))).toEqual([]);
      expect(Object.keys(shape).filter((key) => shape[key] === "required" && !(key in spec))).toEqual([]);
      expect([typeof spec.claimRef.name, typeof spec.address, typeof spec.prefix]).toEqual([
        "string",
        "string",
        "number",
      ]);
      expect(status).toBeUndefined();
    }
  });

  it("fits the input of the status model, and refuses an address that names no claim", () => {
    const asInput = (address: IPAddress): KubeObjectData => address;
    const poolRef = { apiGroup: "ipam.example.test", kind: "ExamplePool", name: "blue" };
    // @ts-expect-error: an address names its claim (crd, `spec.required`)
    const noClaim: IPAddressSpec = { poolRef, address: "10.0.0.1", prefix: 24 };

    expect([typeof asInput, noClaim]).toHaveLength(2);
  });
});
