/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The address of the details of a Cluster (SPEC-0004, P6): the parameter `details` of the page of the Clusters holds
// `<namespace>/<name>` of the Cluster whose details are open. The list sets it, closing the details clears it, and any
// view opens the details of a Cluster by navigating to the page with it. A namespace is a DNS-1123 label and the name
// of a Cluster a DNS-1123 subdomain, as the API server takes them, so a value that is not such a namespace and such a
// name joined by one `/` names no Cluster: the details say so, with the value as written, and nothing is read for it.
// The host joins the namespace into the path of its requests as it is, so a value such as `../x` would otherwise
// read over the whole cluster.

export type DetailsAddress =
  // No details are open.
  | { readonly state: "closed" }
  | { readonly state: "cluster"; readonly namespace: string; readonly name: string }
  // A value that names no Cluster, as written.
  | { readonly state: "invalid"; readonly value: string };

// A DNS-1123 label, of at most 63 characters, and a DNS-1123 subdomain, of at most 253: lowercase letters, digits and
// `-`, starting and ending with a letter or a digit, the labels of a subdomain joined by `.`. Neither is `.` or `..`.
const LABEL = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;
const SUBDOMAIN = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*$/;

function isNamespace(value: string): boolean {
  return value.length <= 63 && LABEL.test(value);
}

function isName(value: string): boolean {
  return value.length <= 253 && SUBDOMAIN.test(value);
}

export function parseDetailsAddress(value: string | undefined): DetailsAddress {
  if (value === undefined || value === "") return { state: "closed" };

  const parts = value.split("/");

  if (parts.length !== 2 || !isNamespace(parts[0]) || !isName(parts[1])) return { state: "invalid", value };
  return { state: "cluster", namespace: parts[0], name: parts[1] };
}

// The value of the parameter for a Cluster.
export function detailsAddressOf(namespace: string, name: string): string {
  return `${namespace}/${name}`;
}

// The address of the details on the page of the IP addresses, which opens those of an IPAddressClaim,
// `<namespace>/<name>`, and those of an IPAddress, which has no page of its own, `address/<namespace>/<name>`
// (SPEC-0015, "Two pages", P1). The number of its parts tells the two apart, so that a namespace named `address` is one
// as any other.
export type IPAddressesAddress =
  // No details are open.
  | { readonly state: "closed" }
  | {
      readonly state: "object";
      readonly kind: "IPAddressClaim" | "IPAddress";
      readonly namespace: string;
      readonly name: string;
    }
  // A value that names neither, as written.
  | { readonly state: "invalid"; readonly value: string };

// The first of the three parts of the address of an IPAddress.
const ADDRESS_PART = "address";

// The address that a value of the parameter names.
export function parseIPAddressesAddress(value: string | undefined): IPAddressesAddress {
  if (value === undefined || value === "") return { state: "closed" };

  const parts = value.split("/");
  const ofAddress = parts.length === 3 && parts[0] === ADDRESS_PART;

  if (parts.length !== 2 && !ofAddress) return { state: "invalid", value };

  const [namespace, name] = ofAddress ? parts.slice(1) : parts;

  if (!isNamespace(namespace) || !isName(name)) return { state: "invalid", value };
  return { state: "object", kind: ofAddress ? "IPAddress" : "IPAddressClaim", namespace, name };
}

// The value of the parameter for an IPAddress; that for an IPAddressClaim is `detailsAddressOf`.
export function ipAddressDetailsAddressOf(namespace: string, name: string): string {
  return [ADDRESS_PART, namespace, name].join("/");
}

// The address of the details of an ExtensionConfig on the page of the runtime extensions (SPEC-0015, "Two pages"): its
// name alone, a DNS-1123 subdomain, since the kind has no namespace.
export type ExtensionConfigAddress =
  // No details are open.
  | { readonly state: "closed" }
  | { readonly state: "extension"; readonly name: string }
  // A value that names no ExtensionConfig, as written.
  | { readonly state: "invalid"; readonly value: string };

// The address that a value of the parameter names; the value of the parameter for an ExtensionConfig is its name.
export function parseExtensionConfigAddress(value: string | undefined): ExtensionConfigAddress {
  if (value === undefined || value === "") return { state: "closed" };
  return isName(value) ? { state: "extension", name: value } : { state: "invalid", value };
}

// The name of the ExtensionConfig in the name of a handler, `<handler>.<name>`, the part after the dot: undefined unless
// the text is two DNS labels joined by one dot (SPEC-0015, P13, fact 11).
export function extensionOfHandler(handler: string): string | undefined {
  const parts = handler.split(".");

  return parts.length === 2 && parts.every(isNamespace) ? parts[1] : undefined;
}

// The address of the details of an object on a page that lists objects of several kinds (SPEC-0011, P7), where two of
// them in one namespace can share a name: `<group>/<Kind>/<namespace>/<name>`, the four joined by one `/` each. The
// group is a DNS-1123 subdomain, and the namespace and the name are those of the address of a Cluster; the kind is what
// the API server takes as the kind of a definition, a DNS-1035 label once lowercased, in mixed case
// (kubernetes/apiextensions-apiserver v0.36.0, pkg/apis/apiextensions/validation/validation.go:793-794). A value of any
// other form names no object: the details say so, with the value as written, and nothing is read for it. Whether an
// object of that kind, or of that name, is there is for the page to say, once it has read its kinds.

export type ObjectAddress =
  // No details are open.
  | { readonly state: "closed" }
  | {
      readonly state: "object";
      readonly group: string;
      readonly kind: string;
      readonly namespace: string;
      readonly name: string;
    }
  // A value that names no object, as written.
  | { readonly state: "invalid"; readonly value: string };

// A DNS-1035 label in mixed case, of at most 63 characters: letters, digits and `-`, starting with a letter and ending
// with a letter or a digit.
const KIND = /^[A-Za-z]([-A-Za-z0-9]*[A-Za-z0-9])?$/;

function isKind(value: string): boolean {
  return value.length <= 63 && KIND.test(value);
}

export function parseObjectAddress(value: string | undefined): ObjectAddress {
  if (value === undefined || value === "") return { state: "closed" };

  const [group, kind, namespace, name, ...rest] = value.split("/");

  if (name === undefined || rest.length > 0) return { state: "invalid", value };
  if (!isName(group) || !isKind(kind) || !isNamespace(namespace) || !isName(name)) return { state: "invalid", value };
  return { state: "object", group, kind, namespace, name };
}

// The value of the parameter for an object.
export function objectAddressOf(object: {
  readonly group: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
}): string {
  return [object.group, object.kind, object.namespace, object.name].join("/");
}
