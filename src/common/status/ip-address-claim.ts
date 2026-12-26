/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What an IPAddressClaim names, read once for the model and for the views (SPEC-0015, P5 and P6): its Cluster and the
// IPAddress that its provider gave it. The tree alone reads the field and the label of its Cluster each for itself,
// since it holds a claim in the trees of both (SPEC-0005, P7).

import { fieldOf, readEntry, readFields, readText, UNREADABLE } from "./fields";

import type { Unreadable } from "./fields";
import type { KubeObjectData } from "./types";

// The label that names the Cluster of an object (SPEC-0001, A13).
export const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";

// The name of the Cluster of a claim, in its namespace: `spec.clusterName`, else the label (SPEC-0015, P5). Undefined
// when it names none, an empty text included; unreadable when the one that is read first is not text.
export function claimClusterName(claim: KubeObjectData): string | undefined | Unreadable {
  const named = readText(fieldOf(readFields(claim.spec), "clusterName"));

  if (named !== undefined && named !== "") return named;

  const label = readEntry(fieldOf(readFields(claim.metadata), "labels"), CLUSTER_NAME_LABEL);

  return label === "" ? undefined : label;
}

// The name in `status.addressRef` of a claim: undefined when it has none, an empty text included, with the field that
// could not be read when it is of the wrong type.
export interface ClaimAddress {
  readonly name: string | undefined;
  readonly unreadable: "status" | "status.addressRef" | "status.addressRef.name" | undefined;
}

export function claimAddress(claim: KubeObjectData): ClaimAddress {
  const status = readFields(claim.status);
  const reference = readFields(fieldOf(status, "addressRef"));
  const name = readText(fieldOf(reference, "name"));

  if (status === UNREADABLE) return { name: undefined, unreadable: "status" };
  if (reference === UNREADABLE) return { name: undefined, unreadable: "status.addressRef" };
  if (name === UNREADABLE) return { name: undefined, unreadable: "status.addressRef.name" };
  return { name: name === "" ? undefined : name, unreadable: undefined };
}
