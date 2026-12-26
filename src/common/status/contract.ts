/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The field of its contract that says that an object of a provider is ready (SPEC-0003, P17), read in one place for the
// activity Provisioning of the model and for the fact "Ready by its contract" of the views.

import { fieldOf, readFields, readFlag, UNREADABLE } from "./fields";

import type { ContractVersion } from "../parsers/contract-label";
import type { Fields } from "./fields";
import type { ProviderRole } from "./types";

// What the fields of a contract say: the first that is set decides, and `field` names it; "unset" when none is, with
// every field in `field`, joined by " or "; "unreadable" when the first that is set, or a parent of it, has a value of
// the wrong type, with `field` the path that cannot be read.
export interface ContractReady {
  readonly answer: "ready" | "not-ready" | "unset" | "unreadable";
  readonly field: string;
}

// The paths of the fields of the contract of a role, in the order in which they are read, none for a template. A role
// that is undefined is that of a KubeadmConfig. An infrastructure machine pool at `v1beta2` has two: Cluster API v1.15
// reads `status.ready` only when `status.initialization.provisioned` is not set
// (cluster-api-v1.15.1:internal/contract/infrastructure_machinepool.go:46-57, 80-92).
export function readyFieldsOf(role: ProviderRole | undefined, contract: ContractVersion): readonly string[] {
  const v1beta1 = contract === "v1beta1";

  switch (role) {
    case undefined:
      return ["status.initialization.dataSecretCreated"];
    case "template":
      return [];
    case "control-plane":
      return [v1beta1 ? "status.initialized" : "status.initialization.controlPlaneInitialized"];
    case "bootstrap-config":
      return [v1beta1 ? "status.ready" : "status.initialization.dataSecretCreated"];
    case "infrastructure-machine-pool":
      return v1beta1 ? ["status.ready"] : ["status.initialization.provisioned", "status.ready"];
    default:
      return [v1beta1 ? "status.ready" : "status.initialization.provisioned"];
  }
}

// Reads the fields in their order from an object, each level on its own, so that a parent of the wrong type is told
// from a field that is not set.
export function readContractReady(object: { readonly status?: unknown }, fields: readonly string[]): ContractReady {
  for (const field of fields) {
    const keys = field.split(".");
    let parent: Fields | undefined = { status: object.status };

    for (const [index, key] of keys.slice(0, -1).entries()) {
      const next = readFields(fieldOf(parent, key));

      if (next === UNREADABLE) return { answer: "unreadable", field: keys.slice(0, index + 1).join(".") };
      parent = next;
    }

    const flag = readFlag(fieldOf(parent, keys[keys.length - 1]));

    if (flag === UNREADABLE) return { answer: "unreadable", field };
    if (flag !== undefined) return { answer: flag ? "ready" : "not-ready", field };
  }
  return { answer: "unset", field: fields.join(" or ") };
}
