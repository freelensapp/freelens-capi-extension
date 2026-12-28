/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the steps of the kubeconfig make, name and compare (SPEC-0022, "Tests"), with no cluster and no Freelens.

import { createHash, generateKeyPairSync, X509Certificate } from "node:crypto";
import { chmodSync, mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterAll, describe, expect, it } from "vitest";
import { FIXTURES_FOLDER, readFixtureSet } from "../e2e/scripts/fixtures.mts";
import { ACTIONS_NAMESPACE, PLAIN_CLUSTER } from "../integration/__tests__/actions-objects";
import {
  ACCESS_CLUSTER,
  accessClusterOf,
  accountObjects,
  certificateEnd,
  copyProblems,
  currentOf,
  filesHolding,
  idOfEntry,
  keptFilesIn,
  keyPatterns,
  kubeconfigWith,
  labelsOfEntry,
  leakPatterns,
  secretObject,
  secretReviewOf,
  selfSignedUser,
  signatureOf,
  userWithCommand,
} from "../integration/__tests__/kubeconfig-objects";

const folder = mkdtempSync(path.join(tmpdir(), "freelens-capi-kubeconfig-objects-"));

afterAll(() => rmSync(folder, { recursive: true, force: true }));

const PARTS = { server: "https://127.0.0.1:6443", certificateAuthorityData: "QVVUSE9SSVRZ" };
const DAY = 24 * 60 * 60 * 1000;

describe("the objects of the steps", () => {
  it("copy the Cluster of without-topology under a name of its own, with its endpoint and its references", () => {
    const fixture = readFixtureSet(path.resolve(import.meta.dirname, "..", FIXTURES_FOLDER, "without-topology")).find(
      ({ kind, metadata }) => kind === "Cluster" && metadata.name === PLAIN_CLUSTER,
    );

    if (fixture === undefined) throw new Error("without-topology has no Cluster");

    const plain = {
      ...fixture,
      metadata: { ...fixture.metadata, namespace: ACTIONS_NAMESPACE, uid: "of-the-first", resourceVersion: "1" },
    };
    const { create, status } = accessClusterOf(plain);

    expect(create.metadata).toEqual({
      name: ACCESS_CLUSTER,
      namespace: ACTIONS_NAMESPACE,
      labels: { "cluster.x-k8s.io/cluster-name": ACCESS_CLUSTER },
    });
    expect(create.spec).toEqual(fixture.spec);
    expect(create.spec?.controlPlaneEndpoint).toEqual({ host: "172.19.0.18", port: 6443 });
    expect(create).not.toHaveProperty("status");
    expect(status).toEqual({ status: fixture.status });
  });

  it("bind the ServiceAccount of the namespace of the session, and no other", () => {
    const [account, binding] = accountObjects();

    expect(account.metadata).toEqual({ name: ACCESS_CLUSTER, namespace: ACTIONS_NAMESPACE });
    expect(binding.subjects).toEqual([{ kind: "ServiceAccount", name: ACCESS_CLUSTER, namespace: ACTIONS_NAMESPACE }]);
  });

  it("write the Secret as the control plane does, or with no value", () => {
    const { metadata, type, data } = secretObject("a kubeconfig");

    expect(metadata.name).toBe(`${ACCESS_CLUSTER}-kubeconfig`);
    expect(metadata.namespace).toBe(ACTIONS_NAMESPACE);
    expect(type).toBe("cluster.x-k8s.io/secret");
    expect(data).toEqual({ value: "YSBrdWJlY29uZmln" });
    expect(secretObject(undefined).data).toEqual({});
  });

  it("write a kubeconfig whose current context gives its server and its user", () => {
    const user = userWithCommand("/a/file");

    expect(currentOf(kubeconfigWith(user, PARTS))).toEqual({ parts: PARTS, user });
    expect(user.exec).toMatchObject({ command: "touch", args: ["/a/file"] });
  });

  it("sign a certificate that ends after the days asked, with its key", () => {
    const user = selfSignedUser(20);
    const end = Date.parse(certificateEnd(user["client-certificate-data"]));

    expect(certificateEnd(user["client-certificate-data"])).toMatch(/^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\dZ$/);
    expect(end - Date.now()).toBeGreaterThan(20 * DAY - 60_000);
    expect(end - Date.now()).toBeLessThanOrEqual(20 * DAY);
    expect(new X509Certificate(Buffer.from(user["client-certificate-data"], "base64")).subject).toContain(
      "CN=kubernetes-admin",
    );
    expect(Buffer.from(user["client-key-data"], "base64").toString()).toContain("PRIVATE KEY-----");
  });
});

describe("what a step names", () => {
  it("asks for the get of the one Secret, whole", () => {
    expect(secretReviewOf("default", "md")).toEqual({
      method: "POST",
      path: "/api-kube/apis/authorization.k8s.io/v1/selfsubjectaccessreviews",
      query: "",
      body: {
        apiVersion: "authorization.k8s.io/v1",
        kind: "SelfSubjectAccessReview",
        spec: {
          resourceAttributes: {
            verb: "get",
            group: "",
            resource: "secrets",
            namespace: "default",
            name: "md-kubeconfig",
          },
        },
      },
    });
  });
});

describe("what main keeps", () => {
  it("has the id of its place", () => {
    // `printf management/default/md | shasum -a 256`, its first 32 characters.
    expect(idOfEntry("management", "default", "md")).toBe("a82d8aa0e5992ded10f110cbcba3bb80");
  });

  it("has the six labels, with the port of https when the server names none", () => {
    const place = { namespace: "default", cluster: "md", uid: "a-uid" };

    expect(labelsOfEntry("m", place, "https://10.10.0.20:6443", "token")).toEqual({
      "cluster-api/management": "m",
      "cluster-api/namespace": "default",
      "cluster-api/cluster": "md",
      "cluster-api/uid": "a-uid",
      "cluster-api/server": "10.10.0.20:6443",
      "cluster-api/credential": "token",
    });
    expect(labelsOfEntry("m", place, "https://api.example.org", "token")["cluster-api/server"]).toBe(
      "api.example.org:443",
    );
  });

  const COPY = `
apiVersion: v1
kind: Config
clusters:
  - name: md
    cluster:
      server: https://127.0.0.1:6443
      certificate-authority-data: QVVUSE9SSVRZ
contexts:
  - name: md
    context:
      cluster: md
      user: md
current-context: md
users:
  - name: md
    user:
      token: a-secret-token
`;

  it("is right with the fields of the one context, all named by the Cluster", () => {
    expect(copyProblems(COPY, "md", PARTS, { token: "a-secret-token" })).toEqual([]);
  });

  it("tells a field more, a field less and another value by its path, and never by its value", () => {
    const problems = [
      copyProblems(COPY, "md", PARTS, { token: "another" }),
      copyProblems(
        COPY.replace("      token: a-secret-token\n", "      token: a-secret-token\n      as: root\n"),
        "md",
        PARTS,
        {
          token: "a-secret-token",
        },
      ),
      copyProblems(COPY.replace("current-context: md\n", ""), "md", PARTS, { token: "a-secret-token" }),
      copyProblems(COPY.replace("  - name: md\n    user", "  - name: md-admin\n    user"), "md", PARTS, {
        token: "a-secret-token",
      }),
    ];

    expect(problems).toEqual([["users.0.user.token"], ["users.0.user.as"], ["current-context"], ["users.0.name"]]);
  });

  it("is found in the folders of the extensions, whatever they are under, and nowhere else", () => {
    const data = path.join(folder, "profile", "extension_data", "a-hash");

    mkdirSync(path.join(data, "kubeconfigs"), { recursive: true });
    mkdirSync(path.join(folder, "profile", "kubeconfigs"));
    for (const file of ["b.yaml", "a.json"]) writeFileSync(path.join(data, "kubeconfigs", file), "");
    writeFileSync(path.join(data, "other.yaml"), "");
    writeFileSync(path.join(folder, "profile", "kubeconfigs", "c.yaml"), "");
    expect(keptFilesIn(path.join(folder, "profile"))).toEqual(
      ["a.json", "b.yaml"].map((file) => path.join(data, "kubeconfigs", file)),
    );
    expect(keptFilesIn(path.join(folder, "none"))).toEqual([]);
  });
});

describe("the search of a credential", () => {
  // As long as that of a token, and with no part that comes twice, which would be found where it does not start.
  const signature = Buffer.concat(
    ["one", "two", "three", "four"].map((text) => createHash("sha512").update(text).digest()),
  ).toString("base64url");
  const token = `eyJhbGciOiJSUzI1NiJ9.eyJzdWIiOiJtZCJ9.${signature}`;
  const found = (text: string, patterns: readonly string[]) => patterns.some((pattern) => text.includes(pattern));

  it("finds the token as it is and in base64, wherever it starts in what was encoded", () => {
    const patterns = leakPatterns(signatureOf(token));

    expect(signatureOf(token)).toBe(signature);
    expect(found(`a line with ${token} in it`, patterns)).toBe(true);
    for (const before of ["", "x", "xx", "xxx"]) {
      const encoded = Buffer.from(`${before}${token} and more`).toString("base64");

      expect(found(encoded, patterns), `after ${before.length} characters`).toBe(true);
    }
    expect(found(`${token.slice(0, 60)}...`, patterns), "the start, which every token of the cluster has").toBe(false);
  });

  it("refuses a part that is too short to prove anything", () => {
    expect(() => leakPatterns("short")).toThrow("too few");
  });

  it("finds a key as a kubeconfig holds it, as its PEM and in the base64 of a Secret, and no other key", () => {
    const keyData = () =>
      Buffer.from(
        generateKeyPairSync("rsa", { modulusLength: 2048 }).privateKey.export({ type: "pkcs1", format: "pem" }),
      ).toString("base64");
    const data = keyData();
    const patterns = keyPatterns(data);

    expect(found(`client-key-data: ${data}`, patterns)).toBe(true);
    expect(found(Buffer.from(data, "base64").toString(), patterns)).toBe(true);
    expect(found(Buffer.from(`client-key-data: ${data}\n`).toString("base64"), patterns)).toBe(true);

    const other = keyData();

    expect(found(`${other} ${Buffer.from(other, "base64").toString()}`, patterns)).toBe(false);
  });

  it("gives the files that hold it at any depth, follows no link, and counts what it could not read", () => {
    const root = path.join(folder, "searched");
    const patterns = leakPatterns(signatureOf(token));

    mkdirSync(path.join(root, "deep", "er"), { recursive: true });
    writeFileSync(path.join(root, "clean"), "nothing");
    writeFileSync(path.join(root, "deep", "er", "holds"), Buffer.concat([Buffer.from([0, 255]), Buffer.from(token)]));
    writeFileSync(path.join(root, "closed"), token);
    chmodSync(path.join(root, "closed"), 0);
    symlinkSync(path.join(root, "deep"), path.join(root, "link"));

    const { holding, read, unread } = filesHolding(root, patterns);
    const asRoot = process.getuid?.() === 0;

    expect(holding.filter((file) => !file.endsWith("closed"))).toEqual([path.join(root, "deep", "er", "holds")]);
    expect({ read, unread }).toEqual(
      asRoot ? { read: 3, unread: [] } : { read: 2, unread: [path.join(root, "closed")] },
    );
  });
});
