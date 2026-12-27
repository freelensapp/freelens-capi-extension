import { describe, expect, it } from "vitest";
import { fixtureSet, STATES } from "../../../test/fixture-sets";
import {
  detailsAddressOf,
  extensionOfHandler,
  ipAddressDetailsAddressOf,
  objectAddressOf,
  parseDetailsAddress,
  parseExtensionConfigAddress,
  parseIPAddressesAddress,
  parseObjectAddress,
} from "./details-address";

// The parameter `details` of the page of the Clusters (SPEC-0004, P6): `<namespace>/<name>` of the Cluster whose details
// are open, and a value that is not a namespace, a DNS-1123 label, and a name, a DNS-1123 subdomain, joined by one `/`
// names no Cluster, as written. That of a page of several kinds names the group and the kind too (SPEC-0011, P7).

describe("the address of the details of a Cluster (P6)", () => {
  it("is closed when the parameter is empty or not there", () => {
    expect(parseDetailsAddress("")).toEqual({ state: "closed" });
    expect(parseDetailsAddress(undefined)).toEqual({ state: "closed" });
  });

  it("names a Cluster by its namespace and its name, joined by one slash", () => {
    expect(parseDetailsAddress("freelens-capi-healthy/freelens-capi-healthy")).toEqual({
      state: "cluster",
      namespace: "freelens-capi-healthy",
      name: "freelens-capi-healthy",
    });
    expect(detailsAddressOf("freelens-capi-healthy", "freelens-capi-healthy")).toBe(
      "freelens-capi-healthy/freelens-capi-healthy",
    );
  });

  it.each([
    ["a-name-alone"],
    ["a/b/c"],
    ["/a-name"],
    ["a-namespace/"],
    ["/"],
    ["a//b"],
    // Dot segments, which the host would join into the path of its requests as they are, reading over the whole
    // cluster or elsewhere.
    ["../x"],
    ["./x"],
    ["x/.."],
    ["x/."],
    // Not a DNS-1123 label as a namespace, or not a DNS-1123 subdomain as a name.
    ["a b/x"],
    ["Upper/x"],
    ["-a/x"],
    ["a.b/x"],
    [`${"a".repeat(64)}/x`],
    ["a/x_y"],
    ["a/x."],
  ])("names no Cluster with %s, kept as written", (value) => {
    expect(parseDetailsAddress(value)).toEqual({ state: "invalid", value });
  });

  it("takes a name of several labels, as a subdomain", () => {
    expect(parseDetailsAddress("a-namespace/a.name-2")).toEqual({
      state: "cluster",
      namespace: "a-namespace",
      name: "a.name-2",
    });
  });
});

describe("the address of the details on the page of the IP addresses (SPEC-0015, Two pages, P1)", () => {
  it("is closed when the parameter is empty or not there", () => {
    expect(parseIPAddressesAddress("")).toEqual({ state: "closed" });
    expect(parseIPAddressesAddress(undefined)).toEqual({ state: "closed" });
  });

  it("names a claim with two parts and an address with three, each as its writer writes it", () => {
    const names = { namespace: "a-namespace", name: "a.name-2" };

    expect(ipAddressDetailsAddressOf("a-namespace", "a.name-2")).toBe("address/a-namespace/a.name-2");
    expect(parseIPAddressesAddress(detailsAddressOf("a-namespace", "a.name-2"))).toEqual({
      state: "object",
      kind: "IPAddressClaim",
      ...names,
    });
    expect(parseIPAddressesAddress(ipAddressDetailsAddressOf("a-namespace", "a.name-2"))).toEqual({
      state: "object",
      kind: "IPAddress",
      ...names,
    });
  });

  it("tells the two apart by the number of parts, so that a namespace named address is one as any other", () => {
    const names = { namespace: "address", name: "x" };

    expect(parseIPAddressesAddress("address/x")).toEqual({ state: "object", kind: "IPAddressClaim", ...names });
    expect(parseIPAddressesAddress("address/address/x")).toEqual({ state: "object", kind: "IPAddress", ...names });
  });

  it.each([
    ["a-name-alone"],
    ["address"],
    // Of three parts whose first is another word, and of four.
    ["claim/a-namespace/a-name"],
    ["a/b/c"],
    ["Address/a-namespace/a-name"],
    ["address/a-namespace/a-name/more"],
    ["address/a-namespace/a-name/"],
    // A part that is empty.
    ["/"],
    ["/a-name"],
    ["a-namespace/"],
    ["address//a-name"],
    ["address/a-namespace/"],
    ["/a-namespace/a-name"],
    // Dot segments, which the host would join into the path of its requests as they are.
    ["../x"],
    ["address/../x"],
    ["address/x/.."],
    // Not a DNS-1123 label as a namespace, or not a DNS-1123 subdomain as a name.
    ["Upper/x"],
    ["address/Upper/x"],
    ["address/a.b/x"],
    ["address/a/X"],
    [`${"a".repeat(64)}/x`],
    [`address/${"a".repeat(64)}/x`],
    [`address/a/${"a".repeat(254)}`],
  ])("names neither with %s, kept as written", (value) => {
    expect(parseIPAddressesAddress(value)).toEqual({ state: "invalid", value });
  });
});

describe("the address of the details on the page of the runtime extensions (SPEC-0015, Two pages)", () => {
  it("is closed when the parameter is empty or not there", () => {
    expect(parseExtensionConfigAddress("")).toEqual({ state: "closed" });
    expect(parseExtensionConfigAddress(undefined)).toEqual({ state: "closed" });
  });

  it.each(["discovered", "not-discovered", "extension.example.org"])(
    "names the ExtensionConfig %s by its name",
    (name) => {
      expect(parseExtensionConfigAddress(name)).toEqual({ state: "extension", name });
    },
  );

  it.each(["freelens-capi-healthy/discovered", "Discovered", "a b", "-a", "a..b", "/"])(
    "names none for %s, which it keeps as written",
    (value) => {
      expect(parseExtensionConfigAddress(value)).toEqual({ state: "invalid", value });
    },
  );
});

// Two DNS labels joined by one dot (SPEC-0015, P13, fact 11): the field of a class is free text.
describe("the ExtensionConfig of the name of a handler (SPEC-0015, P13)", () => {
  it("is the part after the dot", () => {
    expect(extensionOfHandler("plan.discovered")).toBe("discovered");
    expect(extensionOfHandler("generate-upgrade-plan.test-environment")).toBe("test-environment");
  });

  it.each([
    "",
    "discovered",
    "a.plan.discovered",
    "plan.",
    ".discovered",
    "Plan.discovered",
    "plan.Discovered",
    "a b.c",
  ])('is none for "%s"', (handler) => {
    expect(extensionOfHandler(handler)).toBeUndefined();
  });
});

describe("the address of the details of an object of a page of several kinds (SPEC-0011, P7)", () => {
  it("is closed when the parameter is empty or not there", () => {
    expect(parseObjectAddress("")).toEqual({ state: "closed" });
    expect(parseObjectAddress(undefined)).toEqual({ state: "closed" });
  });

  it("names an object by its group, its kind, its namespace and its name, joined by one slash each", () => {
    const address = "controlplane.cluster.x-k8s.io/KamajiControlPlane/freelens-capi-kamaji-healthy/a.name-2";
    const object = {
      group: "controlplane.cluster.x-k8s.io",
      kind: "KamajiControlPlane",
      namespace: "freelens-capi-kamaji-healthy",
      name: "a.name-2",
    };

    expect(parseObjectAddress(address)).toEqual({ state: "object", ...object });
    expect(objectAddressOf(object)).toBe(address);
  });

  it("gives back every object of the fixtures that has a group and a namespace, as it was given", () => {
    const objects = STATES.flatMap((state) => fixtureSet(state)).flatMap(({ apiVersion, kind, metadata }) => {
      const [group, version] = apiVersion.split("/");
      const { namespace, name } = metadata;

      return version === undefined || namespace === undefined || name === undefined
        ? []
        : [{ group, kind, namespace, name }];
    });

    expect(new Set(objects.map(({ kind }) => kind))).toContain("KamajiControlPlane");
    for (const object of objects) {
      expect(parseObjectAddress(objectAddressOf(object))).toEqual({ state: "object", ...object });
    }
  });

  it.each([
    // Of two, of three and of five parts, the address of a Cluster among them.
    ["a-namespace/a-name"],
    ["AKind/a-namespace/a-name"],
    ["a.group/AKind/a-namespace/a-name/more"],
    ["a.group/AKind/a-namespace/a-name/"],
    // A part that is empty.
    ["///"],
    ["/AKind/a-namespace/a-name"],
    ["a.group//a-namespace/a-name"],
    ["a.group/AKind//a-name"],
    ["a.group/AKind/a-namespace/"],
    // Dot segments, in each part.
    ["../AKind/a-namespace/a-name"],
    ["a.group/../a-namespace/a-name"],
    ["a.group/AKind/../a-name"],
    ["a.group/AKind/a-namespace/.."],
    ["a.group/AKind/a-namespace/."],
    // Not a DNS-1123 subdomain as a group or a name, or not a DNS-1123 label as a namespace.
    ["A.group/AKind/a-namespace/a-name"],
    ["a group/AKind/a-namespace/a-name"],
    [`${"a".repeat(254)}/AKind/a-namespace/a-name`],
    ["a.group/AKind/a.namespace/a-name"],
    ["a.group/AKind/Upper/a-name"],
    ["a.group/AKind/a-namespace/A-name"],
    ["a.group/AKind/a-namespace/a_name"],
    // Not the kind of a definition: letters, digits and "-", from a letter to a letter or a digit, 63 at most.
    ["a.group/A.Kind/a-namespace/a-name"],
    ["a.group/A Kind/a-namespace/a-name"],
    ["a.group/A_Kind/a-namespace/a-name"],
    ["a.group/2Kind/a-namespace/a-name"],
    ["a.group/-Kind/a-namespace/a-name"],
    ["a.group/Kind-/a-namespace/a-name"],
    [`a.group/${"K".repeat(64)}/a-namespace/a-name`],
  ])("names no object with %s, kept as written", (value) => {
    expect(parseObjectAddress(value)).toEqual({ state: "invalid", value });
  });

  it.each([["K"], ["aKind"], ["A-Kind2"], ["K".repeat(63)]])(
    "takes the kind %s, in mixed case, of digits and dashes too",
    (kind) => {
      expect(parseObjectAddress(`a.group/${kind}/a-namespace/a-name`)).toEqual({
        state: "object",
        group: "a.group",
        kind,
        namespace: "a-namespace",
        name: "a-name",
      });
    },
  );
});
