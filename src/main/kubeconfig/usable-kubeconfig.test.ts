/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { load } from "js-yaml";
import { describe, expect, it } from "vitest";
import { contextNameOf, usableKubeconfigOf } from "./usable-kubeconfig";

// A certificate made for these cases, of a key that was thrown away: it ends on 2036-12-25 at 16:32:27.
const CERTIFICATE = `-----BEGIN CERTIFICATE-----
MIIBbzCCASGgAwIBAgIUdzdJlhmZvPr68ipuWSAyH8tlQ84wBQYDK2VwMC0xFzAV
BgNVBAoMDnN5c3RlbTptYXN0ZXJzMRIwEAYDVQQDDAlzeW50aGV0aWMwHhcNMjYx
MjI4MTYzMjI3WhcNMzYxMjI1MTYzMjI3WjAtMRcwFQYDVQQKDA5zeXN0ZW06bWFz
dGVyczESMBAGA1UEAwwJc3ludGhldGljMCowBQYDK2VwAyEACJz3FGDLRYyvz1se
ire/XFVLji77jodOQyxnfobTSQajUzBRMB0GA1UdDgQWBBSSJYOcz0tcI2ihmyil
bQbhsrA+uTAfBgNVHSMEGDAWgBSSJYOcz0tcI2ihmyilbQbhsrA+uTAPBgNVHRMB
Af8EBTADAQH/MAUGAytlcANBALVQnlEClSP/cAuL2gUCqNmObYFkXutndByNSA4s
c/LNwb+ZZGKeDl0LF2+6YWMsIgIhrheWBK8VBCIGZSEfNA4=
-----END CERTIFICATE-----
`;
const certificate = Buffer.from(CERTIFICATE).toString("base64");
const KEY = Buffer.from("a key that is none").toString("base64");
const AUTHORITY = Buffer.from("an authority that is none").toString("base64");

type Fields = Record<string, unknown>;

const CLUSTER: Fields = { server: "https://192.0.2.7:6443", "certificate-authority-data": AUTHORITY };
const USER: Fields = { "client-certificate-data": certificate, "client-key-data": KEY };

// As Cluster API writes it (F2), with what a case changes of the three, and of the document. A field set to `undefined` is
// not there.
function kubeconfig({
  context = {},
  cluster = {},
  user = {},
  document = {},
}: {
  context?: Fields;
  cluster?: Fields;
  user?: Fields;
  document?: Fields;
} = {}): string {
  return JSON.stringify({
    apiVersion: "v1",
    kind: "Config",
    preferences: {},
    clusters: [{ name: "md", cluster: { ...CLUSTER, ...cluster } }],
    contexts: [{ name: "md-admin@md", context: { cluster: "md", user: "md-admin", ...context } }],
    users: [{ name: "md-admin", user: { ...USER, ...user } }],
    "current-context": "md-admin@md",
    ...document,
  });
}

function usable(text: string, name = "md") {
  const outcome = usableKubeconfigOf(text, name);

  if ("reason" in outcome) throw new Error(`refused: ${outcome.reason}`);
  return outcome;
}

const EXPECTED = {
  apiVersion: "v1",
  kind: "Config",
  clusters: [{ name: "md", cluster: CLUSTER }],
  users: [{ name: "md", user: USER }],
  contexts: [{ name: "md", context: { cluster: "md", user: "md" } }],
  "current-context": "md",
};

describe("usableKubeconfigOf, what is taken (SPEC-0022, P5)", () => {
  it("writes a kubeconfig of its own, whole, with its three named as the Cluster", () => {
    const { text, server, credential } = usable(kubeconfig());

    expect(load(text)).toEqual(EXPECTED);
    expect(server).toBe("192.0.2.7:6443");
    expect(credential).toBe("2036-12-25T16:32:27Z");
  });

  it("reads YAML as it reads JSON", () => {
    const text = `
apiVersion: v1
kind: Config
clusters:
- name: md
  cluster:
    certificate-authority-data: ${AUTHORITY}
    server: https://192.0.2.7:6443
contexts:
- name: md-admin@md
  context: {cluster: md, user: md-admin}
current-context: md-admin@md
users:
- name: md-admin
  user:
    client-certificate-data: ${certificate}
    client-key-data: ${KEY}
`;

    expect(load(usable(text).text)).toEqual(EXPECTED);
  });

  it("takes every other field of the list", () => {
    const { text } = usable(
      kubeconfig({
        context: { namespace: "apps" },
        cluster: { "tls-server-name": "api", "proxy-url": "http://192.0.2.1:3128", "disable-compression": true },
      }),
    );

    expect(load(text)).toEqual({
      ...EXPECTED,
      clusters: [
        {
          name: "md",
          cluster: {
            ...CLUSTER,
            "tls-server-name": "api",
            "proxy-url": "http://192.0.2.1:3128",
            "disable-compression": true,
          },
        },
      ],
      contexts: [{ name: "md", context: { cluster: "md", user: "md", namespace: "apps" } }],
    });
  });

  it("takes a token, and says that it is one", () => {
    const { text, credential } = usable(
      kubeconfig({
        user: { "client-certificate-data": undefined, "client-key-data": undefined, token: "a-token" },
      }),
    );

    expect(load(text)).toMatchObject({ users: [{ name: "md", user: { token: "a-token" } }] });
    expect(credential).toBe("token");
  });

  it("says the end of the certificate when a token stands beside it", () => {
    const { text, credential } = usable(kubeconfig({ user: { token: "a-token" } }));

    expect(load(text)).toMatchObject({ users: [{ user: { ...USER, token: "a-token" } }] });
    expect(credential).toBe("2036-12-25T16:32:27Z");
  });

  it("leaves out empty extensions, a check that is on, and what the other contexts name", () => {
    const text = kubeconfig({
      context: { extensions: [] },
      cluster: { extensions: null, "insecure-skip-tls-verify": false },
      user: { extensions: {} },
      document: {
        extensions: [{ name: "x", extension: {} }],
        users: [
          { name: "md-admin", user: USER },
          { name: "other", user: { exec: { command: "touch" } } },
        ],
      },
    });

    expect(load(usable(text).text)).toEqual(EXPECTED);
  });

  it("writes a name that reads as a number as a text", () => {
    expect(load(usable(kubeconfig(), "123").text)).toMatchObject({
      "current-context": "123",
      users: [{ name: "123" }],
    });
  });

  it.each([
    ["https://api.example.org", "https://api.example.org", "api.example.org:443"],
    ["https://API.example.org:443/", "https://api.example.org", "api.example.org:443"],
    ["https://192.0.2.7:6443/k8s/clusters/a", "https://192.0.2.7:6443/k8s/clusters/a", "192.0.2.7:6443"],
    ["https://[2001:db8::1]:6443", "https://[2001:db8::1]:6443", "[2001:db8::1]:6443"],
  ])("writes the address %s as it read it", (server, written, label) => {
    const outcome = usable(kubeconfig({ cluster: { server } }));

    expect(load(outcome.text)).toMatchObject({ clusters: [{ cluster: { server: written } }] });
    expect(outcome.server).toBe(label);
  });
});

describe("usableKubeconfigOf, what is refused (SPEC-0022, P5)", () => {
  const list = (name: string, ...entries: unknown[]) => kubeconfig({ document: { [name]: entries } });

  it.each([
    ["an empty text", ""],
    ["a text that is no YAML", "a: [1"],
    ["a list", "- a"],
    ["a word", "kubeconfig"],
    ["a second document", `${kubeconfig()}\n---\n${kubeconfig()}`],
    ["a key twice", kubeconfig().replace('"kind":"Config"', '"kind":"Config","kind":"Config"')],
    ["an alias", `x: &x 1\ny: *x\n`],
    ["a type of its own", "a: !!js/function 'x'"],
    ["one too deep", kubeconfig({ document: { preferences: JSON.parse(`${"[".repeat(30)}${"]".repeat(30)}`) } })],
    ["a server that is a number", kubeconfig({ cluster: { server: 7 } })],
    ["a key that is a list", kubeconfig({ user: { "client-key-data": [KEY] } })],
    ["a compression that is a text", kubeconfig({ cluster: { "disable-compression": "true" } })],
    ["contexts that are no list", kubeconfig({ document: { contexts: {} } })],
    ["a user that is a text", list("users", { name: "md-admin", user: "root" })],
    ["a current context that is a number", kubeconfig({ document: { "current-context": 7 } })],
  ])("says that it cannot read %s", (_name, text) => {
    expect(usableKubeconfigOf(text, "md")).toEqual({ reason: "unreadable" });
  });

  it("ends at once with aliases that grow", () => {
    const lines = ["a0: &a0 [x, x, x, x, x, x, x, x, x, x]"];

    for (let level = 1; level < 12; level++) {
      lines.push(
        `a${level}: &a${level} [${Array(10)
          .fill(`*a${level - 1}`)
          .join(", ")}]`,
      );
    }
    expect(usableKubeconfigOf(lines.join("\n"), "md")).toEqual({ reason: "unreadable" });
  });

  it.each([
    ["no current context", kubeconfig({ document: { "current-context": undefined } })],
    ["an empty one", kubeconfig({ document: { "current-context": "" } })],
    ["one that is not there", kubeconfig({ document: { "current-context": "other" } })],
    ["no contexts", kubeconfig({ document: { contexts: undefined } })],
    ["a context with no user", kubeconfig({ context: { user: undefined } })],
    ["a cluster that is not there", kubeconfig({ context: { cluster: "other" } })],
    ["a user that is not there", kubeconfig({ context: { user: "other" } })],
    ["a user twice", list("users", { name: "md-admin", user: USER }, { name: "md-admin", user: USER })],
    ["a cluster twice", list("clusters", { name: "md", cluster: CLUSTER }, { name: "md", cluster: CLUSTER })],
  ])("has no usable context with %s", (_name, text) => {
    expect(usableKubeconfigOf(text, "md")).toEqual({ reason: "context" });
  });

  it.each([
    ["none", undefined],
    ["http", "http://192.0.2.7:6443"],
    ["a user", "https://root@192.0.2.7:6443"],
    ["a password", "https://:secret@192.0.2.7:6443"],
    ["a query", "https://192.0.2.7:6443/?a=b"],
    ["a fragment", "https://192.0.2.7:6443/#a"],
    ["no protocol", "192.0.2.7:6443"],
  ])("has no usable address with %s", (_name, server) => {
    expect(usableKubeconfigOf(kubeconfig({ cluster: { server } }), "md")).toEqual({ reason: "address" });
  });

  it.each([
    ["exec", { user: { exec: { command: "touch", args: ["/tmp/x"] } } }, "command"],
    ["auth-provider", { user: { "auth-provider": { name: "oidc" } } }, "command"],
    ["tokenFile", { user: { tokenFile: "/token" } }, "file"],
    ["client-certificate", { user: { "client-certificate": "/crt" } }, "file"],
    ["client-key", { user: { "client-key": "/key" } }, "file"],
    ["certificate-authority", { cluster: { "certificate-authority": "/ca" } }, "file"],
    ["a check that is off", { cluster: { "insecure-skip-tls-verify": true } }, "unchecked"],
    ["a check that is off, as a text", { cluster: { "insecure-skip-tls-verify": "true" } }, "unchecked"],
    ["another field of the user", { user: { username: "root" } }, "unknown"],
    ["another field of the cluster", { cluster: { "tls-min-version": "1.0" } }, "unknown"],
    ["another field of the context", { context: { as: "root" } }, "unknown"],
    ["a command in the cluster", { cluster: { exec: { command: "x" } } }, "unknown"],
    ["a field of the prototype", { user: { constructor: "x" } }, "unknown"],
    ["extensions with something", { cluster: { extensions: [{ name: "x" }] } }, "unknown"],
    ["extensions that are a mapping with something", { user: { extensions: { x: 1 } } }, "unknown"],
    ["extensions that are a number", { user: { extensions: 7 } }, "unknown"],
    ["a proxy with a password", { cluster: { "proxy-url": "http://a:b@192.0.2.1:3128" } }, "unknown"],
    ["a proxy with a password alone", { cluster: { "proxy-url": "http://:b@192.0.2.1:3128" } }, "unknown"],
    ["a proxy with a user alone", { cluster: { "proxy-url": "http://a@192.0.2.1:3128" } }, "unknown"],
    ["a proxy of another protocol", { cluster: { "proxy-url": "ftp://192.0.2.1" } }, "unknown"],
    ["no certificate, no token", { user: { "client-certificate-data": "", "client-key-data": "" } }, "no-credential"],
    ["a certificate with no key", { user: { "client-key-data": undefined } }, "no-credential"],
    ["a key with no certificate", { user: { "client-certificate-data": undefined } }, "no-credential"],
    ["half a certificate, and a token", { user: { "client-key-data": undefined, token: "t" } }, "no-credential"],
    ["a certificate that is none", { user: { "client-certificate-data": KEY } }, "no-credential"],
  ])("refuses %s", (_name, change, reason) => {
    expect(usableKubeconfigOf(kubeconfig(change), "md")).toEqual({ reason });
  });

  it("refuses a field beside the body of an entry", () => {
    expect(usableKubeconfigOf(list("users", { name: "md-admin", user: USER, more: 1 }), "md")).toEqual({
      reason: "unknown",
    });
  });

  it("says the first of several reasons, a command before all but the context", () => {
    const user = { exec: { command: "x" }, tokenFile: "/token", other: 1 };
    const cluster = { "insecure-skip-tls-verify": true, server: "http://a" };
    const reasonOf = (change: Parameters<typeof kubeconfig>[0]) => usableKubeconfigOf(kubeconfig(change), "md");

    expect(reasonOf({ user, cluster, context: { cluster: "other" } })).toEqual({ reason: "context" });
    expect(reasonOf({ user, cluster })).toEqual({ reason: "command" });
    expect(reasonOf({ user: { ...user, exec: undefined }, cluster })).toEqual({ reason: "file" });
    expect(reasonOf({ user: { other: 1 }, cluster })).toEqual({ reason: "unchecked" });
    expect(reasonOf({ user: { other: 1 }, cluster: { server: "http://a" } })).toEqual({ reason: "address" });
    expect(reasonOf({ user: { other: 1, "client-key-data": "" } })).toEqual({ reason: "unknown" });
  });
});

describe("contextNameOf (SPEC-0022, P8)", () => {
  it("gives the name of the Cluster of a copy, and no other text", () => {
    expect(contextNameOf(usable(kubeconfig()).text)).toBe("md");
    expect(contextNameOf("current-context: root:a token@md")).toBeUndefined();
    expect(contextNameOf("kind: Config")).toBeUndefined();
    expect(contextNameOf("a: [1")).toBeUndefined();
  });
});
