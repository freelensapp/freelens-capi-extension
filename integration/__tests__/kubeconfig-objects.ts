/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the kubeconfig make, name and compare (SPEC-0022, "Tests"), with no cluster and no Freelens, which
// their unit test checks: the Cluster of the steps, its Secret and the kubeconfigs in it, the identity whose token they
// hold, the request that a step names, the files that main must have written, and the search of a credential where none
// may be. NO PART OF A CREDENTIAL IS IN A MESSAGE: a comparison gives the names of the fields that differ, and a search
// the paths of the files. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { execFileSync } from "node:child_process";
import { createHash, X509Certificate } from "node:crypto";
import { mkdtempSync, readdirSync, readFileSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { load } from "js-yaml";
import { ACTIONS_NAMESPACE, madeAgain } from "./actions-objects";
import { ACCESS_REVIEWS } from "./actions-page";
import { API_KUBE_PREFIX } from "./expected-refusals";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";

type Fields = Record<string, any>;

/** The Cluster of the steps, its ServiceAccount, and the binding of that one, which has no namespace. */
export const ACCESS_CLUSTER = "freelens-capi-actions-access";

const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";

/**
 * The Cluster of the steps, made from one of the fixtures as the cluster has it: with its spec, so its endpoint, and with
 * a name of its own, so that no step of another action meets it. Its status goes in a patch of its own.
 */
export function accessClusterOf(plain: KubeObject): { readonly create: KubeObject; readonly status: unknown } {
  const { status } = plain;
  const again = madeAgain(plain);

  return {
    create: {
      ...again,
      metadata: {
        name: ACCESS_CLUSTER,
        namespace: again.metadata.namespace,
        labels: { [CLUSTER_NAME]: ACCESS_CLUSTER },
      },
    },
    status: { status },
  };
}

/**
 * The identity whose token is in the kubeconfig of the steps, with the rights that the user of a real one has: a frame of
 * its cluster is refused nothing, so the session expects no refusal.
 */
export function accountObjects(): KubeObject[] {
  return [
    {
      apiVersion: "v1",
      kind: "ServiceAccount",
      metadata: { name: ACCESS_CLUSTER, namespace: ACTIONS_NAMESPACE },
    },
    {
      apiVersion: "rbac.authorization.k8s.io/v1",
      kind: "ClusterRoleBinding",
      metadata: { name: ACCESS_CLUSTER },
      roleRef: { apiGroup: "rbac.authorization.k8s.io", kind: "ClusterRole", name: "cluster-admin" },
      subjects: [{ kind: "ServiceAccount", name: ACCESS_CLUSTER, namespace: ACTIONS_NAMESPACE }],
    },
  ];
}

/** The name of the Secret of a Cluster (F1). */
export const secretOf = (cluster: string): string => `${cluster}-kubeconfig`;

/** The Secret as the control plane writes it, or with no `value` when no kubeconfig is given (D3). */
export function secretObject(kubeconfig: string | undefined): KubeObject {
  return {
    apiVersion: "v1",
    kind: "Secret",
    type: "cluster.x-k8s.io/secret",
    metadata: {
      name: secretOf(ACCESS_CLUSTER),
      namespace: ACTIONS_NAMESPACE,
      labels: { [CLUSTER_NAME]: ACCESS_CLUSTER },
    },
    data: kubeconfig === undefined ? {} : { value: Buffer.from(kubeconfig).toString("base64") },
  };
}

/** The API server and its authority, which the scripts give. */
export interface ServerParts {
  readonly server: string;
  readonly certificateAuthorityData: string;
}

/** A kubeconfig with the names that a control plane gives, which are not those of the copy, and one user (F2). */
export function kubeconfigWith(
  user: Readonly<Record<string, unknown>>,
  { server, certificateAuthorityData }: ServerParts,
): string {
  const admin = `${ACCESS_CLUSTER}-admin`;
  const context = `${admin}@${ACCESS_CLUSTER}`;

  return `${JSON.stringify(
    {
      apiVersion: "v1",
      kind: "Config",
      clusters: [{ name: ACCESS_CLUSTER, cluster: { server, "certificate-authority-data": certificateAuthorityData } }],
      contexts: [{ name: context, context: { cluster: ACCESS_CLUSTER, user: admin } }],
      "current-context": context,
      preferences: {},
      users: [{ name: admin, user }],
    },
    null,
    2,
  )}\n`;
}

/** A user whose command would make a file, by which D3 tells whether it ran. */
export const userWithCommand = (marker: string) => ({
  exec: {
    apiVersion: "client.authentication.k8s.io/v1",
    command: "touch",
    args: [marker],
    interactiveMode: "Never",
  },
});

/**
 * A client certificate that nobody trusts, signed by itself with `openssl`, which ends after some days, and its key, as a
 * kubeconfig holds them (D2). Its folder is gone at the end.
 */
export function selfSignedUser(days: number): {
  readonly "client-certificate-data": string;
  readonly "client-key-data": string;
} {
  const folder = mkdtempSync(path.join(tmpdir(), "freelens-capi-certificate-"));
  const [certificate, key] = ["certificate", "key"].map((name) => path.join(folder, name));

  try {
    execFileSync(
      "openssl",
      [
        ...["req", "-x509", "-newkey", "rsa:2048", "-nodes", "-subj", "/O=system:masters/CN=kubernetes-admin"],
        ...["-days", String(days), "-keyout", key, "-out", certificate],
      ],
      { stdio: "pipe" },
    );
    return {
      "client-certificate-data": readFileSync(certificate).toString("base64"),
      "client-key-data": readFileSync(key).toString("base64"),
    };
  } finally {
    rmSync(folder, { recursive: true, force: true });
  }
}

/** The end of a certificate of a kubeconfig, in RFC 3339, as the label of the entry holds it. */
export function certificateEnd(data: string): string {
  return new Date(new X509Certificate(Buffer.from(data, "base64")).validTo).toISOString().replace(/\.\d+Z$/, "Z");
}

/** What the current context of a kubeconfig names: its server, its authority and its user. */
export function currentOf(kubeconfig: string): { readonly parts: ServerParts; readonly user: Record<string, unknown> } {
  const config = load(kubeconfig) as Fields;
  const named = (list: Fields[], name: unknown) => list.find((each) => each.name === name) as Fields;
  const { context } = named(config.contexts, config["current-context"]);
  const { cluster } = named(config.clusters, context.cluster);

  return {
    parts: { server: cluster.server, certificateAuthorityData: cluster["certificate-authority-data"] },
    user: named(config.users, context.user).user,
  };
}

// The requests that a step names

/** The question about the permission to read the one Secret (P15). */
export function secretReviewOf(namespace: string, cluster: string): NamedWrite {
  return {
    method: "POST",
    path: `${API_KUBE_PREFIX}${ACCESS_REVIEWS}`,
    query: "",
    body: {
      apiVersion: "authorization.k8s.io/v1",
      kind: "SelfSubjectAccessReview",
      spec: {
        resourceAttributes: { verb: "get", group: "", resource: "secrets", namespace, name: secretOf(cluster) },
      },
    },
  };
}

// What main keeps

/** The id of an entry: of its management cluster, its namespace and its name (P6). */
export function idOfEntry(management: string, namespace: string, cluster: string): string {
  return createHash("sha256").update(`${management}/${namespace}/${cluster}`).digest("hex").slice(0, 32);
}

/** The labels of an entry (P9, "The entry in the catalog"). */
export function labelsOfEntry(
  management: string,
  { namespace, cluster, uid }: { readonly namespace: string; readonly cluster: string; readonly uid: string },
  server: string,
  credential: string,
): Record<string, string> {
  const { hostname, port } = new URL(server);

  return {
    "cluster-api/management": management,
    "cluster-api/namespace": namespace,
    "cluster-api/cluster": cluster,
    "cluster-api/uid": uid,
    "cluster-api/server": `${hostname}:${port || "443"}`,
    "cluster-api/credential": credential,
  };
}

/** The fields of a copy that are not those of a context of its own, all three named by the Cluster: none when right (P5). */
export function copyProblems(
  copy: string,
  name: string,
  { server, certificateAuthorityData }: ServerParts,
  user: Readonly<Record<string, unknown>>,
): string[] {
  const {
    apiVersion: _apiVersion,
    kind: _kind,
    preferences: _preferences,
    ...config
  } = leavesOf(load(copy)) as Record<string, unknown>;
  const expected = leavesOf({
    clusters: [{ name, cluster: { server, "certificate-authority-data": certificateAuthorityData } }],
    contexts: [{ name, context: { cluster: name, user: name } }],
    "current-context": name,
    users: [{ name, user }],
  });

  return [...new Set([...Object.keys(expected), ...Object.keys(config)])]
    .filter((field) => config[field] !== expected[field])
    .sort();
}

// The values of a document by their paths, so that a difference is told by its path alone.
function leavesOf(value: unknown, at = ""): Record<string, unknown> {
  if (typeof value !== "object" || value === null) return { [at]: value };
  return Object.assign(
    {},
    ...Object.entries(value).map(([key, each]) => leavesOf(each, at === "" ? key : `${at}.${key}`)),
  ) as Record<string, unknown>;
}

/** The files of the folders `kubeconfigs` of the extensions, in the data folder of Freelens, with their paths, sorted. */
export function keptFilesIn(userData: string): string[] {
  const root = path.join(userData, "extension_data");

  return everyFile(root)
    .files.filter((file) => path.basename(path.dirname(file)) === "kubeconfigs")
    .sort();
}

// The search of a credential (D6)

/**
 * What to look for to find a credential, of which a part is given that is its own and long enough: a piece of its middle,
 * since the ends of a PEM and of a token are the same for many (T3, A5), and the same piece in base64, which has three
 * forms by where it starts.
 */
export function leakPatterns(secret: string): string[] {
  const length = 48;

  if (secret.length < 2 * length) throw new Error(`The part to look for has ${secret.length} characters, too few`);

  const start = Math.floor((secret.length - length) / 2);
  const piece = secret.slice(start, start + length);

  return [
    piece,
    // The groups of 4 that a character before the piece, or one after it, has a part in are left out.
    ...[0, 1, 2].map((before) =>
      Buffer.from("\0".repeat(before) + piece)
        .toString("base64")
        .slice(before === 0 ? 0 : 4, -4),
    ),
  ];
}

/** What to look for of the key of a client certificate: as a kubeconfig holds it, and a line of the PEM that it is. */
export function keyPatterns(keyData: string): string[] {
  const lines = Buffer.from(keyData, "base64").toString("utf8").trim().split("\n");

  return [...leakPatterns(keyData), lines[Math.floor(lines.length / 2)]];
}

/** The signature of a token, the part that is of this one alone. */
export const signatureOf = (token: string): string => token.split(".").at(-1) ?? "";

/** The files under a folder that hold one of the patterns, how many were read, and those that could not be. */
export function filesHolding(
  root: string,
  patterns: readonly string[],
): { readonly holding: string[]; readonly read: number; readonly unread: string[] } {
  const { files, unread } = everyFile(root);
  const holding: string[] = [];
  let read = 0;

  for (const file of files) {
    try {
      const content = readFileSync(file);

      read += 1;
      if (patterns.some((pattern) => content.includes(pattern))) holding.push(file);
    } catch {
      unread.push(file);
    }
  }
  return { holding: holding.sort(), read, unread };
}

// Every file under a folder, no link followed, and the folders that could not be read.
function everyFile(root: string): { files: string[]; unread: string[] } {
  const files: string[] = [];
  const unread: string[] = [];
  const folders = [root];

  for (let folder = folders.pop(); folder !== undefined; folder = folders.pop()) {
    try {
      for (const entry of readdirSync(folder, { withFileTypes: true })) {
        const full = path.join(folder, entry.name);

        if (entry.isDirectory()) folders.push(full);
        else if (entry.isFile()) files.push(full);
      }
    } catch {
      unread.push(folder);
    }
  }
  return { files, unread };
}
