/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The one read of a Secret of this extension (SPEC-0022, P3, "The requests"): one GET, of one name, in main, once the user
// has confirmed. What it gives never leaves main but in the file that the user asked for.

import { Main } from "@freelensapp/extensions";
import { secretNameOf } from "../../common/kubeconfig/messages";
import { fieldsOf, textOf } from "../../common/views/objects";

export interface SecretPlace {
  /** The id of the management cluster in the catalog, which the caller found there: its 404 says the same (T3, A1). */
  readonly management: string;
  readonly namespace: string;
  /** Of the Cluster: the name of the Secret is built here. */
  readonly cluster: string;
}

export type SecretRead =
  /** The bytes of `value`, decoded and otherwise as they are. */
  | { readonly state: "read"; readonly value: Uint8Array }
  | { readonly state: "refused"; readonly code: number; readonly message: string }
  | { readonly state: "no-value" }
  | { readonly state: "no-answer" };

const LIMIT_SECONDS = 30;

function pathOf({ namespace, cluster }: SecretPlace): string {
  return `/api/v1/namespaces/${encodeURIComponent(namespace)}/secrets/${encodeURIComponent(secretNameOf(cluster))}`;
}

// A 403 rejects with the `Status` of the API server, and every other refusal with an object that has its words in
// `toString()` alone: neither is an `Error` (T3, A1).
function messageOf(refusal: unknown): string {
  return textOf(fieldsOf(refusal)?.message) ?? String(refusal);
}

// `Buffer` leaves out what is no base64: only a text that it writes back as it was is one.
function decoded(value: string): Uint8Array | undefined {
  const bytes = Buffer.from(value, "base64");

  return bytes.length > 0 && bytes.toString("base64") === value ? bytes : undefined;
}

function valueOf(answer: unknown): SecretRead {
  const secret = fieldsOf(answer);

  // The client gives a 2xx that is no JSON as it came, so an answer is a Secret only when it says so.
  if (secret?.kind !== "Secret") return { state: "no-answer" };

  const text = textOf(fieldsOf(secret.data)?.value);
  const value = text === undefined ? undefined : decoded(text);

  return value === undefined ? { state: "no-value" } : { state: "read", value };
}

/** Reads the kubeconfig of a Cluster, with a limit of 30 seconds. Its promise never rejects. */
export async function readKubeconfigOf(place: SecretPlace): Promise<SecretRead> {
  const limit = new AbortController();
  const timer = setTimeout(() => limit.abort(), LIMIT_SECONDS * 1000);

  try {
    const client = Main.K8sApi.KubeJsonApi.forCluster(place.management);

    return valueOf(
      await client.get(pathOf(place), {}, { headers: { accept: "application/json" }, signal: limit.signal }),
    );
  } catch (error) {
    const code = Main.K8sApi.getStatusCode(error);

    return code !== undefined && code >= 400 && code < 500
      ? { state: "refused", code, message: messageOf(error) }
      : { state: "no-answer" };
  } finally {
    clearTimeout(timer);
  }
}
