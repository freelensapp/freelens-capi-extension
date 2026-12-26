import { describe, expect, it } from "vitest";
import { machinePools, provisioning, withStatus } from "../../../test/status-objects";
import { readContractReady, readyFieldsOf } from "./contract";

import type { ContractReady } from "./contract";
import type { ProviderRole } from "./types";

// The field of the contract of an object of a provider that says that it is ready (SPEC-0003, P17).

const PROVISIONED = "status.initialization.provisioned";
const READY = "status.ready";
const DATA_SECRET = "status.initialization.dataSecretCreated";

describe("the fields that say that an object is ready", () => {
  it.each<[string, ProviderRole | undefined, string[], string[]]>([
    ["a KubeadmConfig, whatever the contract", undefined, [DATA_SECRET], [DATA_SECRET]],
    ["a template", "template", [], []],
    ["a control plane", "control-plane", ["status.initialized"], ["status.initialization.controlPlaneInitialized"]],
    ["a bootstrap config", "bootstrap-config", [READY], [DATA_SECRET]],
    ["an infrastructure cluster", "infrastructure-cluster", [READY], [PROVISIONED]],
    ["an infrastructure machine", "infrastructure-machine", [READY], [PROVISIONED]],
    ["an infrastructure machine pool", "infrastructure-machine-pool", [READY], [PROVISIONED, READY]],
  ])("of %s, at v1beta1 and at v1beta2", (_words, role, v1beta1, v1beta2) => {
    expect(readyFieldsOf(role, "v1beta1")).toEqual(v1beta1);
    expect(readyFieldsOf(role, "v1beta2")).toEqual(v1beta2);
  });
});

describe("what the fields of a contract say of an object", () => {
  const POOL_FIELDS = readyFieldsOf("infrastructure-machine-pool", "v1beta2");

  // `undefined` is a field that is not set.
  it.each<[boolean | undefined, boolean | undefined, ContractReady["answer"], string]>([
    [true, true, "ready", PROVISIONED],
    [true, false, "ready", PROVISIONED],
    [true, undefined, "ready", PROVISIONED],
    [false, true, "not-ready", PROVISIONED],
    [false, false, "not-ready", PROVISIONED],
    [false, undefined, "not-ready", PROVISIONED],
    [undefined, true, "ready", READY],
    [undefined, false, "not-ready", READY],
    [undefined, undefined, "unset", `${PROVISIONED} or ${READY}`],
  ])("a pool at v1beta2 with provisioned %s and ready %s is %s, by %s", (provisioned, ready, answer, field) => {
    const pool = withStatus(machinePools.devMachinePool, { initialization: { provisioned }, ready });

    expect(readContractReady(pool, POOL_FIELDS)).toEqual({ answer, field });
  });

  it("a pool at v1beta1 by its ready alone", () => {
    const fields = readyFieldsOf("infrastructure-machine-pool", "v1beta1");
    const read = (status: Record<string, unknown>) =>
      readContractReady(withStatus(machinePools.devMachinePool, status), fields);

    expect(read({ initialization: { provisioned: true } })).toEqual({ answer: "unset", field: READY });
    expect(read({ initialization: { provisioned: false }, ready: true })).toEqual({ answer: "ready", field: READY });
    expect(read({ initialization: { provisioned: true }, ready: false })).toEqual({
      answer: "not-ready",
      field: READY,
    });
  });

  it.each<[string, Record<string, unknown> | undefined, ContractReady]>([
    [
      "a second field of the wrong type is not read after the first",
      { initialization: { provisioned: true }, ready: "yes" },
      { answer: "ready", field: PROVISIONED },
    ],
    [
      "a second field of the wrong type is met when the first is not set",
      { initialization: {}, ready: "yes" },
      { answer: "unreadable", field: READY },
    ],
    [
      "a first field of the wrong type is never passed over",
      { initialization: { provisioned: "yes" }, ready: true },
      { answer: "unreadable", field: PROVISIONED },
    ],
    [
      "a parent of the wrong type is named, and never taken for a field that is not set",
      { initialization: "pending", ready: true },
      { answer: "unreadable", field: "status.initialization" },
    ],
    ["a status of null is one that is not set", undefined, { answer: "unset", field: `${PROVISIONED} or ${READY}` }],
  ])("%s", (_words, status, expected) => {
    expect(readContractReady({ status: status ?? null }, POOL_FIELDS)).toEqual(expected);
  });

  it("an object with no status, and one whose status is no object", () => {
    expect(readContractReady({}, [READY])).toEqual({ answer: "unset", field: READY });
    expect(readContractReady({ status: "Ready" }, [READY])).toEqual({ answer: "unreadable", field: "status" });
  });

  it("a KubeadmConfig before and after its data Secret is made", () => {
    const read = (dataSecretCreated: boolean | undefined) =>
      readContractReady(
        withStatus(provisioning.workerKubeadmConfig, { initialization: { dataSecretCreated } }),
        readyFieldsOf(undefined, "v1beta2"),
      ).answer;

    expect([read(undefined), read(false), read(true)]).toEqual(["unset", "not-ready", "ready"]);
  });
});
