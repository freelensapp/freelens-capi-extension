import { describe, expect, it } from "vitest";
import { operatorOfVersions, providersOf, source } from "../../../test/provider-sources";
import { contractCell, contractsOf, providerDrawerStateOf } from "./provider-details";
import { providerRows } from "./provider-rows";
import { PROVIDER_LABEL } from "./providers";
import { PROVIDERS_PAGE_WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ProviderRow, ProvidersNotice } from "./provider-rows";

// The cases of SPEC-0016, "Tests", "Unit", for the Summary of the details of a provider and for the states of its
// drawer: the contract declared, reported and none (P7); and each state (P12, "The states that are not the happy one").

const DOCKER = "infrastructure-docker";

function definition(...contracts: readonly string[]): KubeObjectData {
  return {
    apiVersion: "apiextensions.k8s.io/v1",
    kind: "CustomResourceDefinition",
    metadata: {
      name: "devclusters.infrastructure.cluster.x-k8s.io",
      labels: {
        [PROVIDER_LABEL]: DOCKER,
        ...Object.fromEntries(contracts.map((contract) => [`cluster.x-k8s.io/${contract}`, contract])),
      },
    },
    spec: { group: "infrastructure.cluster.x-k8s.io", names: { kind: "DevCluster" }, versions: [] },
  };
}

// The row of a provider, from its definition, `undefined` where the definitions could not be listed, and the contract
// that each of its objects of the operator reports.
function rowOf(declared: readonly string[] | undefined, ...reported: readonly (string | undefined)[]): ProviderRow {
  const operators = reported.map((contract, index) => {
    const object = operatorOfVersions("InfrastructureProvider", "docker", `ns-${index}`, {});

    return { ...object, status: { ...(object.status as object), contract } } as KubeObjectData;
  });
  const [row] = providerRows({
    definitions: declared === undefined ? { state: "not-listed" } : { state: "read", items: [definition(...declared)] },
    providers: providersOf(source("InfrastructureProvider", operators)),
    controllers: { state: "given", record: {} },
    clusters: [],
    machines: [],
  });

  return row;
}

describe("the Contract of the Summary (P7, fact 4)", () => {
  it.each([
    ["the contracts declared, newest first", ["v1beta1", "v1beta2"], [], "v1beta2, v1beta1"],
    ["the same contract declared and reported, once", ["v1beta2"], ["v1beta2"], "v1beta2"],
    ["a contract reported that none declares, after them", ["v1beta2"], ["v1beta1"], "v1beta2, reported v1beta1"],
    ["a contract reported alone", [], ["v1beta1"], "reported v1beta1"],
    ["one that two objects report, once", [], ["v1beta1", "v1beta1"], "reported v1beta1"],
  ] as const)("shows %s", (_what, declared, reported, text) => {
    expect(contractCell(rowOf(declared, ...reported))).toEqual({ text, tooltip: [] });
  });

  it("is N/A with why where none is declared and none is reported", () => {
    expect(contractCell(rowOf([], undefined))).toEqual({
      text: "N/A",
      tooltip: ["No definition of this provider declares a contract."],
    });
  });

  it("says that the definitions were not listed, beside the contract that the operator reports as with none", () => {
    expect(contractCell(rowOf(undefined, undefined))).toEqual({
      text: "N/A",
      tooltip: [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission],
    });
    expect(contractCell(rowOf(undefined, "v1beta1"))).toEqual({
      text: "reported v1beta1",
      tooltip: [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission],
    });
  });

  it("gives the search each contract once, as written", () => {
    expect(contractsOf(rowOf(["v1beta2"], "v1beta1", "v1beta2"))).toEqual(["v1beta2", "v1beta1"]);
  });
});

describe("the state of the drawer (P12, The states that are not the happy one)", () => {
  const row = rowOf(["v1beta2"], undefined);
  const notices: readonly ProvidersNotice[] = ["inventory", "definitions"].map((id) => ({
    id,
    text: id,
    messages: [],
    permission: undefined,
    at: undefined,
  }));
  const page = { ended: true, rows: [row], notices };

  it("is closed with no label", () => {
    expect(providerDrawerStateOf(undefined, page)).toEqual({ state: "closed" });
    expect(providerDrawerStateOf("", { ...page, ended: false })).toEqual({ state: "closed" });
  });

  it("waits for the first rows, whatever the rows are by then", () => {
    expect(providerDrawerStateOf(DOCKER, { ...page, ended: false })).toEqual({ state: "pending", label: DOCKER });
  });

  it("shows the row of the label", () => {
    expect(providerDrawerStateOf(DOCKER, page)).toEqual({ state: "shown", label: DOCKER, row });
  });

  it("finds none for a label that no row holds, with every notice of the page", () => {
    expect(providerDrawerStateOf("infrastructure-dock", page)).toEqual({
      state: "not-found",
      label: "infrastructure-dock",
      notices,
    });
  });
});
