/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The parser of the text of an IP address, for the order of a column of addresses (SPEC-0015, P2, Address): by the
// number of the address, IPv4 first. The API server checks the address of an IPAddress in its webhook, and its schema
// only that it is a text of up to 39 characters, so a text of another form is told apart and never thrown.

export type ParsedIPAddress =
  // `digits` is the number of the address in hexadecimal, 8 digits for IPv4 and 32 for IPv6, so that two addresses of
  // one family compare as text.
  { readonly state: "read"; readonly family: 4 | 6; readonly digits: string } | { readonly state: "unknown" };

// The longest text that the schema takes (`spec.address`, `maxLength: 39`).
const LONGEST = 39;

// A decimal part of an IPv4 address, with no leading zero, and a group of an IPv6 address.
const PART = /^(0|[1-9]\d{0,2})$/;
const GROUP = /^[0-9a-f]{1,4}$/;
const GROUPS = 8;

function hexOf(value: number, digits: number): string {
  return value.toString(16).padStart(digits, "0");
}

// The 8 digits of an IPv4 address of four decimal parts, each from 0 to 255.
function ipv4Digits(text: string): string | undefined {
  const parts = text.split(".");

  if (parts.length !== 4 || !parts.every((part) => PART.test(part) && Number(part) <= 255)) return undefined;
  return parts.map((part) => hexOf(Number(part), 2)).join("");
}

// The groups of one side of the `::` of an IPv6 address, each of 4 digits; the last two may be an IPv4 address when the
// side ends the text.
function groupsOf(text: string, last: boolean): string[] | undefined {
  if (text === "") return [];

  const groups: string[] = [];
  const parts = text.split(":");

  for (const [index, part] of parts.entries()) {
    const embedded = last && index === parts.length - 1 && part.includes(".") ? ipv4Digits(part) : undefined;

    if (embedded !== undefined) groups.push(embedded.slice(0, 4), embedded.slice(4));
    else if (GROUP.test(part)) groups.push(part.padStart(4, "0"));
    else return undefined;
  }
  return groups;
}

// The 32 digits of an IPv6 address: eight groups, or fewer with one `::` in the place of one group of zeros or more. A
// zone, which names an interface of one host, is no part of the number, and a text with one is not read.
function ipv6Digits(text: string): string | undefined {
  const sides = text.split("::");

  if (sides.length > 2) return undefined;

  const [head, tail] = [groupsOf(sides[0], sides.length === 1), groupsOf(sides[1] ?? "", true)];

  if (head === undefined || tail === undefined) return undefined;

  const written = head.length + tail.length;

  if (sides.length === 1 ? written !== GROUPS : written >= GROUPS) return undefined;
  return [...head, ...Array<string>(GROUPS - written).fill("0000"), ...tail].join("");
}

export function parseIPAddress(value: unknown): ParsedIPAddress {
  if (typeof value !== "string" || value.length > LONGEST) return { state: "unknown" };

  const text = value.toLowerCase();
  const family = text.includes(":") ? 6 : 4;
  const digits = family === 6 ? ipv6Digits(text) : ipv4Digits(text);

  return digits === undefined ? { state: "unknown" } : { state: "read", family, digits };
}
