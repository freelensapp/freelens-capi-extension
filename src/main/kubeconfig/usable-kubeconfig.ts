/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The kubeconfig that Add keeps (SPEC-0022, P5, "What Add takes"): built from a closed list of fields of the current
// context, so that nothing that nobody thought of reaches the proxy of the host. Pure. A parser can quote what it could not
// read, so only a reason of the closed list leaves this module.

import { X509Certificate } from "node:crypto";
import { CORE_SCHEMA, dump, load } from "js-yaml";
import { isObjectName, TOKEN_CREDENTIAL } from "../../common/kubeconfig/messages";
import { fieldsOf, isFields } from "../../common/views/objects";

import type { UnusableReason } from "../../common/kubeconfig/messages";
import type { Fields } from "../../common/views/objects";

export interface UsableKubeconfig {
  /** The kubeconfig of our own, as YAML. */
  readonly text: string;
  /** `<host>:<port>` of its server, the port of https when it names none. */
  readonly server: string;
  /** `TOKEN_CREDENTIAL`, or the end of its client certificate in RFC 3339. */
  readonly credential: string;
}

type Kind = "context" | "cluster" | "user";

// "What Add takes": the fields of each of the three that go in the copy, and those that refuse it for a reason of their
// own. A field that is in neither list refuses it too, as a setting that is not known.
const TAKEN: Readonly<Record<Kind, readonly string[]>> = {
  context: ["cluster", "user", "namespace"],
  cluster: ["server", "certificate-authority-data", "tls-server-name", "proxy-url", "disable-compression"],
  user: ["client-certificate-data", "client-key-data", "token"],
};
const UNCHECKED = "insecure-skip-tls-verify";
const REFUSED: Readonly<Record<Kind, Readonly<Record<string, UnusableReason>>>> = {
  context: {},
  cluster: { "certificate-authority": "file", [UNCHECKED]: "unchecked" },
  user: {
    exec: "command",
    "auth-provider": "command",
    tokenFile: "file",
    "client-certificate": "file",
    "client-key": "file",
  },
};
const PROXY_PROTOCOLS = ["http:", "https:", "socks5:"];

class Unusable extends Error {
  constructor(readonly reason: UnusableReason) {
    super(reason);
  }
}

// A YAML that is not hostile: no alias, so none that grows, one document, no key twice, no type but those of JSON.
function parsed(text: string): Fields {
  let document: unknown;

  try {
    document = load(text, { schema: CORE_SCHEMA, maxAliases: 0, maxDepth: 20 });
  } catch {
    // The words of the parser quote the text that it could not read.
    throw new Unusable("unreadable");
  }
  if (!isFields(document)) throw new Unusable("unreadable");
  return document;
}

// A field that holds nothing is one that is not there, as for the client that reads the copy.
const isEmpty = (value: unknown) => value === undefined || value === null || value === "";

function textIn(fields: Fields, name: string): string | undefined {
  const value = fields[name];

  if (isEmpty(value)) return undefined;
  if (typeof value !== "string") throw new Unusable("unreadable");
  return value;
}

interface Entry {
  readonly body: Fields;
  /** Whether the entry has more than its name and its body. */
  readonly more: boolean;
}

// The one entry of a list that has a name. Two are none: which one a client takes is its own choice.
function entryOf(document: Fields, list: string, kind: Kind, name: string | undefined): Entry {
  const entries = document[list] ?? [];

  if (!Array.isArray(entries)) throw new Unusable("unreadable");

  const [entry, second] = entries.map(fieldsOf).filter((fields) => fields !== undefined && fields.name === name);

  if (name === undefined || entry === undefined || second !== undefined) throw new Unusable("context");

  const body = entry[kind] ?? {};

  if (!isFields(body)) throw new Unusable("unreadable");
  return { body, more: Object.keys(entry).some((field) => field !== "name" && field !== kind) };
}

// Why the fields of one of the three refuse it, those with a reason of their own.
function refusalsOf(kind: Kind, body: Fields): readonly UnusableReason[] {
  return Object.entries(REFUSED[kind])
    .filter(([field]) => !isEmpty(body[field]) && !(field === UNCHECKED && body[field] === false))
    .map(([, reason]) => reason);
}

function isUnknown(kind: Kind, field: string, value: unknown): boolean {
  if (TAKEN[kind].includes(field) || Object.hasOwn(REFUSED[kind], field)) return false;
  if (field !== "extensions" || value === null) return field !== "extensions";
  return Array.isArray(value) ? value.length > 0 : !isFields(value) || Object.keys(value).length > 0;
}

// The address, written again by the parser of this process: what the label says is where the client goes.
function addressOf(server: string | undefined): { readonly server: string; readonly label: string } {
  const url = server === undefined ? null : URL.parse(server);

  if (
    url === null ||
    url.protocol !== "https:" ||
    url.username !== "" ||
    url.password !== "" ||
    url.search !== "" ||
    url.hash !== ""
  ) {
    throw new Unusable("address");
  }
  return {
    server: `${url.origin}${url.pathname === "/" ? "" : url.pathname}`,
    label: `${url.hostname}:${url.port === "" ? "443" : url.port}`,
  };
}

// A proxy may hold a user and a password, which the copy does not take.
function isPlainProxy(proxy: string): boolean {
  const url = URL.parse(proxy);

  return (
    url !== null &&
    PROXY_PROTOCOLS.includes(url.protocol) &&
    url.hostname !== "" &&
    url.username === "" &&
    url.password === ""
  );
}

function credentialOf(user: Readonly<Record<string, string | undefined>>): string {
  const certificate = user["client-certificate-data"];
  const key = user["client-key-data"];

  if (certificate === undefined && key === undefined && user.token !== undefined) return TOKEN_CREDENTIAL;
  if (certificate === undefined || key === undefined) throw new Unusable("no-credential");
  try {
    const { validToDate } = new X509Certificate(Buffer.from(certificate, "base64"));

    return validToDate.toISOString().replace(/\.\d+Z$/, "Z");
  } catch {
    throw new Unusable("no-credential");
  }
}

// Without the fields that are not there: `dump` refuses an `undefined`.
function present(fields: Fields): Fields {
  return Object.fromEntries(Object.entries(fields).filter(([, value]) => value !== undefined));
}

function usableOf(text: string, name: string): UsableKubeconfig {
  const document = parsed(text);
  const context = entryOf(document, "contexts", "context", textIn(document, "current-context"));
  const cluster = entryOf(document, "clusters", "cluster", textIn(context.body, "cluster"));
  const user = entryOf(document, "users", "user", textIn(context.body, "user"));
  const three = { context, cluster, user };
  const kinds = Object.keys(three) as Kind[];
  const refusals = kinds.flatMap((kind) => refusalsOf(kind, three[kind].body));
  // What would run on the computer of the user is said first.
  const refusal = (["command", "file", "unchecked"] as const).find((reason) => refusals.includes(reason));

  if (refusal !== undefined) throw new Unusable(refusal);

  const texts = (body: Fields, kind: Kind) =>
    Object.fromEntries(
      TAKEN[kind].filter((field) => field !== "disable-compression").map((field) => [field, textIn(body, field)]),
    );
  const { namespace } = texts(context.body, "context");
  const taken = texts(cluster.body, "cluster");
  const credentials = texts(user.body, "user");
  const uncompressed = cluster.body["disable-compression"] ?? undefined;

  if (uncompressed !== undefined && typeof uncompressed !== "boolean") throw new Unusable("unreadable");

  const address = addressOf(taken.server);
  const proxy = taken["proxy-url"];
  const unknown = kinds.some(
    (kind) =>
      three[kind].more || Object.entries(three[kind].body).some(([field, value]) => isUnknown(kind, field, value)),
  );

  if (unknown || (proxy !== undefined && !isPlainProxy(proxy))) throw new Unusable("unknown");

  const credential = credentialOf(credentials);

  return {
    text: dump(
      {
        apiVersion: "v1",
        kind: "Config",
        clusters: [
          { name, cluster: present({ ...taken, server: address.server, "disable-compression": uncompressed }) },
        ],
        users: [{ name, user: present(credentials) }],
        contexts: [{ name, context: present({ cluster: name, user: name, namespace }) }],
        "current-context": name,
      },
      { lineWidth: -1, noRefs: true },
    ),
    server: address.label,
    credential,
  };
}

/** The kubeconfig to keep, whose context, cluster and user are all named `cluster`, or why there is none. */
export function usableKubeconfigOf(
  text: string,
  cluster: string,
): UsableKubeconfig | { readonly reason: UnusableReason } {
  try {
    return usableOf(text, cluster);
  } catch (error) {
    return { reason: error instanceof Unusable ? error.reason : "unreadable" };
  }
}

/** The name of the current context of a copy, for a copy whose record is lost (P8); `undefined` when it has none. */
export function contextNameOf(text: string): string | undefined {
  try {
    const name = parsed(text)["current-context"];

    // A copy of ours has the name of its Cluster there: any other text is not repeated.
    return isObjectName(name) ? name : undefined;
  } catch {
    return undefined;
  }
}
