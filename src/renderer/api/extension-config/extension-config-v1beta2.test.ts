/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { readExtensionConfigs } from "../../../../e2e/scripts/fixtures.mts";
import { ExtensionConfig } from "./extension-config-v1beta2";

import type { Condition, LabelSelector, V1Beta1Condition } from "../types";
import type {
  ExtensionConfigSpec,
  ExtensionConfigStatus,
  ExtensionHandler,
  GroupVersionHook,
} from "./extension-config-v1beta2";

// The cases of SPEC-0015, "Tests", for the model of an ExtensionConfig: its static metadata, with no namespace, and its
// types, read against the seven of the fixtures, whose spec holds more than the model types: the endpoint and the
// settings, which one module alone reads (P14).

// The fields of an interface, checked against it by the type check: every key, with whether the interface requires it.
type FieldsOf<T> = { readonly [K in keyof T]-?: {} extends Pick<T, K> ? "optional" : "required" };

const SPEC: FieldsOf<ExtensionConfigSpec> = { namespaceSelector: "optional" };
const SELECTOR: FieldsOf<LabelSelector> = { matchLabels: "optional", matchExpressions: "optional" };
const STATUS: FieldsOf<ExtensionConfigStatus> = {
  conditions: "optional",
  handlers: "optional",
  deprecated: "optional",
};
const HANDLER: FieldsOf<ExtensionHandler> = {
  name: "required",
  requestHook: "required",
  timeoutSeconds: "optional",
  failurePolicy: "optional",
};
const HOOK: FieldsOf<GroupVersionHook> = { apiVersion: "required", hook: "required" };
const CONDITION: FieldsOf<Condition> = {
  type: "required",
  status: "required",
  observedGeneration: "optional",
  lastTransitionTime: "required",
  reason: "required",
  message: "required",
};
const DEPRECATED: FieldsOf<V1Beta1Condition> = {
  type: "required",
  status: "required",
  severity: "optional",
  lastTransitionTime: "required",
  reason: "optional",
  message: "optional",
};

// The fields of an object that the interface does not declare, and those that it requires and the object has not.
function misfits(value: object, shape: Readonly<Record<string, "optional" | "required">>): string[] {
  return [
    ...Object.keys(value).filter((key) => !(key in shape)),
    ...Object.keys(shape).filter((key) => shape[key] === "required" && !(key in value)),
  ];
}

interface Fixture {
  readonly apiVersion: string;
  readonly kind: string;
  readonly metadata: { readonly name: string; readonly namespace?: string };
  readonly spec: ExtensionConfigSpec;
  readonly status?: ExtensionConfigStatus;
}

// From the root of the repository, where Vitest runs.
const FIXTURES = readExtensionConfigs(join(process.cwd(), "integration", "fixtures")) as unknown as Fixture[];

describe("the model of an ExtensionConfig at v1beta2", () => {
  it("has the static metadata of the definition, no namespace, and the title of the page (SPEC-0015, Two pages)", () => {
    expect(ExtensionConfig.kind).toBe("ExtensionConfig");
    expect(ExtensionConfig.namespaced).toBe(false);
    expect(ExtensionConfig.apiBase).toBe("/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs");
    expect(ExtensionConfig.crd).toEqual({
      apiVersions: ["runtime.cluster.x-k8s.io/v1beta2"],
      plural: "extensionconfigs",
      singular: "extensionconfig",
      title: "Runtime Extensions",
    });
  });

  it("types every field of the seven of the fixtures but the endpoint and the settings, and requires none that one leaves out (P14)", () => {
    const untyped = new Set<string>();

    expect(FIXTURES).toHaveLength(7);
    for (const { apiVersion, metadata, spec, status } of FIXTURES) {
      const { name } = metadata;

      expect(apiVersion).toBe(ExtensionConfig.crd.apiVersions[0]);
      for (const field of misfits(spec, SPEC)) untyped.add(field);
      expect(misfits(spec.namespaceSelector ?? {}, SELECTOR), name).toEqual([]);
      if (status === undefined) continue;
      expect(misfits(status, STATUS), name).toEqual([]);
      for (const handler of status.handlers ?? []) {
        expect(misfits(handler, HANDLER), handler.name).toEqual([]);
        expect(misfits(handler.requestHook, HOOK), handler.name).toEqual([]);
        expect(["Fail", "Ignore", undefined]).toContain(handler.failurePolicy);
      }
      for (const condition of status.conditions ?? []) expect(misfits(condition, CONDITION), name).toEqual([]);
      for (const condition of status.deprecated?.v1beta1?.conditions ?? []) {
        expect(misfits(condition, DEPRECATED), name).toEqual([]);
      }
    }
    // What the model leaves to the one module that reads it, and nothing else.
    expect([...untyped].sort()).toEqual(["clientConfig", "settings"]);
  });

  it("types neither the endpoint nor the settings, and refuses a third failure policy (P14)", () => {
    const spec: ExtensionConfigSpec = {};
    // @ts-expect-error: the endpoint can hold a credential (SPEC-0015, P14)
    const endpoint = spec.clientConfig;
    // @ts-expect-error: a setting can hold a credential (SPEC-0015, P14)
    const settings = spec.settings;
    // @ts-expect-error: a failure policy is one of two words (crd, `failurePolicy`)
    const policy: ExtensionHandler["failurePolicy"] = "Retry";

    expect([endpoint, settings, policy]).toEqual([undefined, undefined, "Retry"]);
  });

  it("gives no namespace for an object of the kind", () => {
    for (const fixture of FIXTURES) {
      const config = new ExtensionConfig(fixture as never);

      expect(config.getName()).toBe(fixture.metadata.name);
      expect(config.getNs()).toBeUndefined();
    }
  });
});
