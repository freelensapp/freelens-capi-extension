import { describe, expect, it } from "vitest";
import { parseIPAddress } from "./ip-address";

// The cases of SPEC-0015, "Tests", for the order of the Address column (P2): an address by its number, IPv4 first.

function digitsOf(value: string): string {
  const parsed = parseIPAddress(value);

  if (parsed.state !== "read") throw new Error(`${value} is not read`);
  return `${parsed.family}${parsed.digits}`;
}

describe("the text of an IP address (SPEC-0015, P2)", () => {
  it.each([
    ["10.0.0.9", 4, "0a000009"],
    ["10.0.0.10", 4, "0a00000a"],
    ["0.0.0.0", 4, "00000000"],
    ["255.255.255.255", 4, "ffffffff"],
    ["::", 6, "0".repeat(32)],
    ["::1", 6, `${"0".repeat(31)}1`],
    ["fd00:10:10::11", 6, `fd0000100010${"0".repeat(16)}0011`],
    ["FD00:10:10::AB", 6, `fd0000100010${"0".repeat(16)}00ab`],
    ["2001:0db8:0000:0000:0000:0000:0000:0001", 6, `20010db8${"0".repeat(23)}1`],
    ["1:2:3:4:5:6:7::", 6, "00010002000300040005000600070000"],
    ["::ffff:10.0.0.9", 6, `${"0".repeat(20)}ffff0a000009`],
    ["1:2:3:4:5:6:10.0.0.9", 6, "0001000200030004000500060a000009"],
  ] as const)("reads %s as the number of an address of its family", (text, family, digits) => {
    expect(parseIPAddress(text)).toEqual({ state: "read", family, digits });
  });

  it("puts 10.0.0.9 before 10.0.0.10, as their text does not, and every IPv4 address before every IPv6 one", () => {
    const written = ["::", "10.0.0.10", "fd00:10:10::11", "10.0.0.9", "255.255.255.255"];

    expect(written.toSorted((one, other) => (digitsOf(one) < digitsOf(other) ? -1 : 1))).toEqual([
      "10.0.0.9",
      "10.0.0.10",
      "255.255.255.255",
      "::",
      "fd00:10:10::11",
    ]);
  });

  it.each([
    ["a part above 255", "10.0.0.256"],
    ["a part with a leading zero", "10.0.0.09"],
    ["three parts", "10.0.0"],
    ["five parts", "10.0.0.1.2"],
    ["an empty part", "10..0.1"],
    ["a prefix", "10.0.0.1/24"],
    ["two `::`", "1::2::3"],
    ["seven groups", "1:2:3:4:5:6:7"],
    ["nine groups", "1:2:3:4:5:6:7:8:9"],
    ["eight groups and a `::`", "1:2:3:4::5:6:7:8"],
    ["a group of five digits", "::12345"],
    ["a group that is no number", "::g"],
    ["a colon at the start", ":1:2:3:4:5:6:7"],
    ["a zone", "fe80::1%eth0"],
    ["an IPv4 address that is not at the end", "::10.0.0.9:1"],
    ["an IPv4 address before the `::`", "10.0.0.9::"],
    ["an IPv4 address of its own that is not one", "::10.0.0.256"],
    ["an empty text", ""],
    ["a text of 40 characters", "0000:0000:0000:0000:0000:0000:10.0.0.100"],
    ["a word", "gateway"],
  ])("refuses %s", (_what, text) => {
    expect(parseIPAddress(text)).toEqual({ state: "unknown" });
  });

  it("holds the longest address that the schema takes, of 39 characters, and the refused one has 40", () => {
    expect(parseIPAddress("2001:0db8:0000:0000:0000:0000:0000:0001").state).toBe("read");
    expect("2001:0db8:0000:0000:0000:0000:0000:0001").toHaveLength(39);
    expect("0000:0000:0000:0000:0000:0000:10.0.0.100").toHaveLength(40);
  });

  it.each([undefined, null, 10, {}, ["10.0.0.1"]])("reads no address in %o, and never throws", (value) => {
    expect(parseIPAddress(value)).toEqual({ state: "unknown" });
  });
});
