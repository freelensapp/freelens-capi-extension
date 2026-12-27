import { describe, expect, it } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { providersOf, source } from "../../../test/provider-sources";
import { withCondition, withMetadata, withoutCondition, withSpec, withStatus } from "../../../test/status-objects";
import { extensionConfigFixtures, extensionSourceOf } from "../../../test/view-sources";
import { extensionConfigRowOf, StatusMemo } from "./context";
import { extensionConfigRowCells } from "./extension-config-cells";

import type { ExtensionConfigObject } from "../status/index";
import type { HostNamespaces } from "./extension-config-details";
import type { ProvidersObjects } from "./providers";

// The cases of SPEC-0015, "Tests", "Unit", `extension-config-cells.test.ts` (P10): every cell of the list of the
// ExtensionConfigs, what it shows when its value is missing, how it sorts, the words of the search, and that no marker of
// the fixtures is in a cell, in a tooltip or in a word of the search (P14).

const IP_ADDRESSES = "freelens-capi-ip-addresses";
const HEALTHY = "freelens-capi-healthy";
const NAMESPACES: HostNamespaces = {
  labelsKnown: true,
  items: [IP_ADDRESSES, "default", HEALTHY].map((name) => ({ name, labels: { "kubernetes.io/metadata.name": name } })),
};
const NO_LABELS: HostNamespaces = { labelsKnown: false, items: [] };
const NAMES = extensionConfigFixtures().map(({ metadata }) => metadata.name ?? "");

function extensionOf(name: string): ExtensionConfigObject {
  const found = extensionConfigFixtures().find((object) => object.metadata.name === name);

  if (found === undefined) throw new Error(`No ExtensionConfig ${name}`);
  return found as unknown as ExtensionConfigObject;
}

function cellsOf(extension: ExtensionConfigObject | string, namespaces = NAMESPACES, providers?: ProvidersObjects) {
  const object = typeof extension === "string" ? extensionOf(extension) : extension;

  return extensionConfigRowCells(
    extensionConfigRowOf(extensionSourceOf([], { providers }).index(), object, CAPTURE, new StatusMemo()),
    namespaces,
  );
}

const orderBy = <T>(names: readonly string[], sortOf: (name: string) => T, compare: (one: T, other: T) => number) =>
  [...names].sort((one, other) => compare(sortOf(one), sortOf(other)));

describe("the Endpoint of an ExtensionConfig in the list (SPEC-0015, P10)", () => {
  it("is the Service or the URL, with its port, and its text sorts it", () => {
    expect(cellsOf("discovered").endpoint).toEqual({
      text: `Service ${IP_ADDRESSES}/discovered:443`,
      sort: `Service ${IP_ADDRESSES}/discovered:443`,
      tooltip: [],
    });
    expect(cellsOf("not-discovered").endpoint.text).toBe("URL extensions.example:9443");
  });

  it("is N/A with why, and sorts last, with none, and says a URL that does not parse", () => {
    const withEndpoint = (fields: unknown) => withSpec(extensionOf("discovered"), { clientConfig: fields });

    expect(cellsOf(withEndpoint({})).endpoint).toEqual({
      text: "N/A",
      sort: undefined,
      tooltip: ["Neither a service nor a URL is set"],
    });
    expect(cellsOf(withEndpoint({ url: "not a URL" })).endpoint).toMatchObject({
      text: "URL not readable",
      sort: "URL not readable",
    });
  });
});

describe("the Handlers of an ExtensionConfig in the list (SPEC-0015, P10)", () => {
  it("are their count, with the hooks in the tooltip, each once", () => {
    expect(cellsOf("discovered").handlers).toEqual({
      text: "4",
      sort: 4,
      tooltip: ["BeforeClusterCreate", "GeneratePatches", "GenerateUpgradePlan", "UpdateMachine"],
    });

    const hook = (name: string) => ({ name, requestHook: { hook: "UpdateMachine" } });

    expect(cellsOf(withStatus(extensionOf("never"), { handlers: [hook("a.x"), hook("b.x")] })).handlers).toEqual({
      text: "2",
      sort: 2,
      tooltip: ["UpdateMachine"],
    });
  });

  it("are 0 with why: none discovered yet, or no hook while Discovered is True", () => {
    expect(cellsOf("never").handlers).toEqual({ text: "0", sort: 0, tooltip: ["No handler discovered yet"] });
    expect(cellsOf(withStatus(extensionOf("discovered"), { handlers: [] })).handlers.tooltip).toEqual([
      "It answers no hook",
    ]);
  });
});

describe("the Namespaces of an ExtensionConfig in the list (SPEC-0015, P10)", () => {
  const withSelector = (namespaceSelector: unknown) => withSpec(extensionOf("discovered"), { namespaceSelector });
  const SELECTOR = `kubernetes.io/metadata.name in (${IP_ADDRESSES}, ${HEALTHY})`;

  it("are All, how many the selector matches, or Selected while the host knows no labels, with the selector in the tooltip", () => {
    expect(cellsOf("discovered").namespaces).toMatchObject({ text: "All", tooltip: [] });
    expect(cellsOf("selected").namespaces).toMatchObject({ text: "2 selected", tooltip: [SELECTOR] });
    expect(cellsOf("selected", NO_LABELS).namespaces).toMatchObject({ text: "Selected", tooltip: [SELECTOR] });
  });

  it("are Not set, which matches none, and Selector not valid", () => {
    expect(cellsOf(withSelector(undefined)).namespaces).toMatchObject({
      text: "Not set",
      tooltip: ["Matches no namespace"],
    });
    expect(cellsOf(withSelector("a")).namespaces).toMatchObject({ text: "Selector not valid" });
  });

  it("sort all first, then by the count, then the rest", () => {
    const sortOf = (selector: unknown, namespaces = NAMESPACES) =>
      cellsOf(withSelector(selector), namespaces).namespaces.sort;
    const all = sortOf({});
    const none = sortOf({ matchLabels: { a: "b" } });
    const two = cellsOf("selected").namespaces.sort;

    expect(none).toBe(0);
    expect(two).toBe(2);
    expect(all as number).toBeLessThan(none as number);
    for (const last of [sortOf(undefined), sortOf("a"), sortOf({ matchLabels: { a: "b" } }, NO_LABELS)]) {
      expect(last).toBeUndefined();
    }
  });
});

describe("the state of an ExtensionConfig in the list (SPEC-0015, P10, P12)", () => {
  it("is the health of Discovered, the worst first in the order of the column", () => {
    const wordOf = (name: string) => cellsOf(name).health.mark?.word;

    expect(wordOf("discovered")).toBe("Healthy");
    expect(wordOf("not-discovered")).toBe("Unhealthy");
    expect(wordOf("never")).toBe("Unknown");
    expect(
      orderBy(
        ["discovered", "never", "not-discovered"],
        (name) => cellsOf(name).health.sort,
        (one, other) => one - other,
      ),
    ).toEqual(["not-discovered", "never", "discovered"]);
  });

  it("has the mark of a CA that is not injected with its sentence, and none for one that is paused, which is stale for its pause", () => {
    expect(cellsOf("ca-pending").health.stale).toEqual([
      {
        cause: "CA not injected",
        detail: `The controller runs no discovery until it can copy the CA from the Secret ${IP_ADDRESSES}/extension-ca`,
        since: undefined,
      },
    ]);
    expect(cellsOf("paused").health.stale.map(({ cause }) => cause)).toEqual(["Paused"]);
  });

  it("has the activities Paused and Deleting, and Idle with none", () => {
    const wordsOf = (extension: ExtensionConfigObject | string) =>
      cellsOf(extension).activity.marks.map(({ word }) => word);
    const deleting = withMetadata(extensionOf("discovered"), { deletionTimestamp: "2025-12-31T23:59:50Z" });

    expect(wordsOf("paused")).toEqual(["Paused"]);
    expect(wordsOf(deleting)).toEqual(["Deleting"]);
    expect(wordsOf("discovered")).toEqual(["Idle"]);
    expect(cellsOf(deleting).health).toMatchObject({ mark: undefined, none: "deleting" });
  });

  it("is pending while the providers load, and gives no word to the search then", () => {
    const cells = cellsOf("not-discovered", NAMESPACES, providersOf(source("deployments", [], { state: "pending" })));

    expect(cells.pending).toBe(true);
    expect(cells.search).not.toContain("Unhealthy");
    expect(cells.search).toContain("URL extensions.example:9443");
    expect(cellsOf("not-discovered").pending).toBe(false);
  });
});

describe("the Status of an ExtensionConfig in the list (SPEC-0015, P10)", () => {
  it("is Discovered while the condition is True, whatever its message says, which the tooltip holds", () => {
    expect(cellsOf("discovered").status).toEqual({ text: "Discovered", lines: [], reported: true });
    expect(
      cellsOf(withCondition(extensionOf("discovered"), "Discovered", { message: "found 4 handlers", reason: "Other" }))
        .status,
    ).toMatchObject({ text: "Discovered", lines: [{ text: "found 4 handlers" }] });
  });

  it("is the headline of the message while it is not, its address cut, whole in the tooltip", () => {
    const { text, lines } = cellsOf("not-discovered").status;

    expect(text).toContain('Error in discovery: failed to discover extension "not-discovered"');
    expect(text).toContain("https://extensions.example:9443");
    expect(lines.map((line) => line.text).join("\n")).toContain("no such host");
  });

  it("is N/A, not reported, with no Discovered yet", () => {
    const none = { text: "N/A", lines: [], reported: false };

    expect(cellsOf("never").status).toEqual(none);
    expect(cellsOf(withoutCondition(extensionOf("discovered"), "Discovered")).status).toEqual(none);
  });
});

describe("the search of the list of the ExtensionConfigs (SPEC-0015, P10)", () => {
  it("matches the endpoint as shown, the names and the hooks of the handlers and the words of state", () => {
    expect(cellsOf("not-discovered").search).toEqual([
      "URL extensions.example:9443",
      "before-delete.not-discovered",
      "BeforeClusterDelete",
      "can-update-set.not-discovered",
      "CanUpdateMachineSet",
      "Unhealthy",
      "Idle",
      cellsOf("not-discovered").status.text,
    ]);
    expect(cellsOf("ca-pending").search).toContain("stale");
    expect(cellsOf(withSpec(extensionOf("never"), { clientConfig: undefined })).search).not.toContain("N/A");
  });

  it.each(NAMES)(
    "holds no marker of the fixtures in the cells of %s, in their tooltips and in the search (P14)",
    (name) => {
      expect(JSON.stringify(cellsOf(name))).not.toContain("never-shown");
    },
  );
});
