/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The endpoint and the settings of an ExtensionConfig, by what a view may show of them (SPEC-0015, P14): this module
// alone names the two fields that hold them, which no model types. Of a URL it answers the host and the port, of the
// settings the keys, of a path and of a bundle whether each is set, and never a value, a user name, a password, a path,
// a query, a fragment or a byte of a bundle.

import { fieldOf, readCount, readFields, readText, UNREADABLE } from "../status/fields";
import { hostCanBeUser } from "../status/shown-message";

import type { Fields, Unreadable } from "../status/fields";
import type { KubeObjectData } from "../status/types";

// The field of the endpoint, for the note of one that cannot be read.
export const ENDPOINT_FIELD = "spec.clientConfig";

// The port of a service that names none, and of an `https` URL that names none
// (cluster-api-v1.15.1:api/runtime/v1beta2/extensionconfig_types.go:105-109).
export const DEFAULT_EXTENSION_PORT = 443;

// Where the server of an extension is, as its object says it.
export type ExtensionEndpoint =
  // A Service of the cluster, its namespace and its name undefined when they are not text.
  | {
      readonly form: "service";
      readonly namespace: string | undefined;
      readonly name: string | undefined;
      readonly port: number | undefined;
      readonly pathSet: boolean;
    }
  // A URL that parses and has a host.
  | { readonly form: "url"; readonly host: string; readonly port: number | undefined; readonly pathSet: boolean }
  // A URL that does not parse, that has no host, or whose host can be a part of a user or of a password: nothing of it is
  // answered.
  | { readonly form: "url-not-parsed" }
  // Neither of the two, or an object that cannot be read.
  | { readonly form: "none" };

// A URL whose host is written as one: a scheme, `//`, and an authority that no space and no backslash cuts. The parser
// of the runtime takes more than that of the release: for `https:///a/b` it answers the host `a`, a part of a path,
// and for `https://a\b@host` the host `a`, a part of a user name, which no answer may hold.
const WRITTEN_HOST = /^[a-z][a-z\d+.-]*:\/\/[^/?#\\\s]+(?:[/?#]|$)/i;

// What the answers read of a URL, and nothing else of it.
type UrlRead = Readonly<Pick<URL, "protocol" | "hostname" | "port" | "pathname">>;

// The URL that a text holds; undefined when it does not parse, and when an `@` after its authority tells that its host
// can be a part of a user or of a password, as `admin` in `https://admin:12/34@host`: the message of `Discovered` shows
// the scheme alone of that same URL (SPEC-0014, P12). The error of the parser quotes the text, so nothing takes it.
function urlOf(text: string): UrlRead | undefined {
  if (!WRITTEN_HOST.test(text) || hostCanBeUser(text.slice(text.indexOf("//") + 2))) return undefined;
  try {
    return new URL(text);
  } catch {
    return undefined;
  }
}

function endpointFields(extension: KubeObjectData): Fields | undefined | Unreadable {
  const spec = readFields(extension.spec);

  return spec === UNREADABLE ? UNREADABLE : readFields(fieldOf(spec, "clientConfig"));
}

// The text of a field, undefined when it is not text.
function textIn(fields: Fields, key: string): string | undefined {
  const text = readText(fields[key]);

  return text === UNREADABLE ? undefined : text;
}

function serviceEndpoint(service: Fields): ExtensionEndpoint {
  const port = readCount(service.port);
  const path = readText(service.path);

  return {
    form: "service",
    namespace: textIn(service, "namespace"),
    name: textIn(service, "name"),
    port: port === UNREADABLE ? undefined : (port ?? DEFAULT_EXTENSION_PORT),
    pathSet: path !== undefined && path !== "",
  };
}

// The form of the endpoint of an ExtensionConfig, with the parts of it that a view may show. With both a service and a
// URL, which the webhook refuses, the service is the endpoint, as the client of the release reads them
// (cluster-api-v1.15.1:pkg/runtimesdk/client/client.go:735-769).
export function endpointOf(extension: KubeObjectData): ExtensionEndpoint {
  const endpoint = endpointFields(extension);
  const service = readFields(fieldOf(endpoint, "service"));
  const text = readText(fieldOf(endpoint, "url"));

  if (service !== undefined && service !== UNREADABLE && Object.keys(service).length > 0) {
    return serviceEndpoint(service);
  }
  if (text === undefined || text === "") return { form: "none" };

  const url = text === UNREADABLE ? undefined : urlOf(text);

  if (url === undefined || url.hostname === "") return { form: "url-not-parsed" };
  return {
    form: "url",
    host: url.hostname,
    port: url.port === "" ? (url.protocol === "https:" ? DEFAULT_EXTENSION_PORT : undefined) : Number(url.port),
    pathSet: url.pathname !== "" && url.pathname !== "/",
  };
}

// Whether an ExtensionConfig holds a bundle of its CA: false when it is unset or empty, unreadable when it is not text
// or when the endpoint that holds it cannot be read.
export function bundleSet(extension: KubeObjectData): boolean | Unreadable {
  const endpoint = endpointFields(extension);
  const bundle = readText(fieldOf(endpoint, "caBundle"));

  if (endpoint === UNREADABLE || bundle === UNREADABLE) return UNREADABLE;
  return bundle !== undefined && bundle !== "";
}

// The keys of the settings of an ExtensionConfig, sorted by their code units, and never a value; none when the settings
// cannot be read.
export function settingKeysOf(extension: KubeObjectData): readonly string[] {
  const settings = readFields(fieldOf(readFields(extension.spec), "settings"));

  return settings === undefined || settings === UNREADABLE ? [] : Object.keys(settings).sort();
}
