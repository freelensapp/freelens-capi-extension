// @vitest-environment jsdom

// The expectations that the session of the health checks and of the drain rules reads in Freelens (SPEC-0013, "Tests", "In
// Freelens, on the definitions and the fixtures"; P2, P4 to P7, P9, P10), written by hand in
// `health-check-expectations.ts`, checked here against the files of the sets and against what the model, the cells and the
// two pages give them with no app, so that a session that does not find them in the page finds a fault of the page, not of
// its expectations. The pages are read by the readers of the session, so a test id that a page and its reader do not share
// fails here too.

import { act, cleanup, render } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  CHECK_STATES,
  CLOCK_PARTS,
  DRAIN_RULES_ORDER,
  EXPECTED_DRAIN_RULE_DETAILS,
  EXPECTED_DRAIN_RULES,
  EXPECTED_HEALTH_CHECK_DETAILS,
  EXPECTED_HEALTH_CHECKS,
  HEALTH_CHECKS_ORDER,
} from "../integration/__tests__/health-check-expectations";
import {
  checkDetailsProblems,
  drainRuleRowProblems,
  healthCheckRowProblems,
  modelDrainRuleRows,
  modelHealthCheckRows,
  modelNextLines,
  nextLinesProblems,
} from "../integration/__tests__/health-checks-checks";
import {
  DRAIN_RULE_LIST,
  DRAIN_RULE_SECTIONS,
  drainRuleRows,
  HEALTH_CHECK_LIST,
  HEALTH_CHECK_SECTIONS,
  healthCheckRows,
  readHealthCheckSections,
  readNextLines,
} from "../integration/__tests__/health-checks-page";
import { MachineDrainRulesPage } from "../src/renderer/pages/machine-drain-rules-page-v1beta2";
import { MachineHealthChecksPage } from "../src/renderer/pages/machine-health-checks-page-v1beta2";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, ofKind, STATES } from "./fixture-sets";
import { host, Renderer } from "./freelens-extensions";
import { APIS, DEFINITIONS, definition, hostObject, serve } from "./host-stores";

import type { Locator } from "playwright";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { ListKind } from "../integration/__tests__/list-page";
import type { ApiName } from "./host-stores";

const MINUTE = 60 * 1000;
const GROUP = "cluster.x-k8s.io";

// The times of a session after the apply of the fixtures, whose times move to it: within the window of 25 minutes, and past
// it, since the step of the session asks for no apply of its own.
const TIMES = [0, 1, 12, 24, 90, 300].map((minutes) => CAPTURE + minutes * MINUTE);

// The objects of a set as a session reads them: created, and deleted for those that are, at the apply, whose moment the
// API server writes in their times, the capture here (SPEC-0002, "Notes and deviations").
function applied(objects: readonly KubeObject[]): KubeObject[] {
  const at = new Date(CAPTURE).toISOString().replace(".000Z", "Z");

  return objects.map((object) => ({
    ...object,
    metadata: {
      ...object.metadata,
      creationTimestamp: at,
      ...(object.metadata.deletionTimestamp === undefined ? {} : { deletionTimestamp: at }),
    },
  }));
}

const EVERY = STATES.flatMap((state) => fixtureSet(state));
const APPLIED = applied(EVERY);

const addressOf = ({ namespace, name }: { readonly namespace?: string; readonly name: string }) =>
  `${namespace}/${name}`;
const addressesOf = (kind: string) => ofKind(EVERY, kind).map(({ metadata }) => addressOf(metadata));

// The addresses of the rows, sorted as the host sorts a column whose value has two parts, which it compares as one text
// (freelens:packages/core/src/renderer/components/table/sorting.ts).
function sortedBy<Row extends { readonly namespace: string; readonly name: string }>(
  rows: readonly Row[],
  first: (row: Row) => string,
): string[] {
  return rows
    .map((row) => ({ address: addressOf(row), sorts: String([first(row), row.name]) }))
    .sort((one, other) => (one.sorts < other.sorts ? -1 : 1))
    .map(({ address }) => address);
}

describe("the rows that the session of the health checks expects", () => {
  it("name every check of the sets that it writes by hand, and no other", () => {
    expect(Object.keys(EXPECTED_HEALTH_CHECKS).sort()).toEqual(
      [CHECK_STATES, "no-status", "paused", "provisioning", "remediation"].sort(),
    );
    for (const [state, rows] of Object.entries(EXPECTED_HEALTH_CHECKS)) {
      expect(rows.map(addressOf).sort(), state).toEqual(
        ofKind(fixtureSet(state), "MachineHealthCheck")
          .map(({ metadata }) => addressOf(metadata))
          .sort(),
      );
    }
  });

  it("name every drain rule of the files", () => {
    expect(Object.values(EXPECTED_DRAIN_RULES).flat().map(addressOf).sort()).toEqual(
      addressesOf("MachineDrainRule").sort(),
    );
  });

  it("are, in their order, every check and every rule of the files, each once, in the default order of each list (P2, P9)", () => {
    expect([...HEALTH_CHECKS_ORDER].sort()).toEqual(addressesOf("MachineHealthCheck").sort());
    expect([...DRAIN_RULES_ORDER].sort()).toEqual(addressesOf("MachineDrainRule").sort());
    expect(HEALTH_CHECKS_ORDER).toEqual(sortedBy(modelHealthCheckRows(EVERY, CAPTURE), ({ cluster }) => cluster));
    expect(DRAIN_RULES_ORDER).toEqual(sortedBy(modelDrainRuleRows(EVERY, CAPTURE), ({ namespace }) => namespace));
  });

  it.each(Object.entries(EXPECTED_HEALTH_CHECKS))(
    "are those that the model and the cells give the checks of %s, at any time of a session",
    (_state, expected) => {
      const addresses = expected.map(addressOf);

      for (const now of TIMES) {
        const rows = modelHealthCheckRows(APPLIED, now).filter((row) => addresses.includes(addressOf(row)));

        expect(rows, `${(now - CAPTURE) / MINUTE} minutes after the apply`).toEqual(expected);
      }
    },
  );

  it("are those that the cells give the drain rules, at any time of a session", () => {
    for (const now of TIMES) {
      expect(modelDrainRuleRows(APPLIED, now)).toEqual(Object.values(EXPECTED_DRAIN_RULES).flat());
    }
  });

  it("change for no other check with the time, so that the session holds every row to one text", () => {
    const [first, ...others] = TIMES.map((now) => modelHealthCheckRows(APPLIED, now));

    expect(first).toHaveLength(HEALTH_CHECKS_ORDER.length);
    for (const rows of others) expect(rows).toEqual(first);
  });
});

// The addresses stand in the titles with %s, since Vitest cuts a long value of $address, which makes them equal.
describe("the parts of the details that follow the clock", () => {
  const nextAt = (address: string) => TIMES.map((now) => modelNextLines(APPLIED, address, now).join("; "));

  it.each(CLOCK_PARTS.map(({ address, why }) => [address, why]))("are needed for %s: %s", (address) => {
    expect(new Set(nextAt(address)).size).toBeGreaterThan(1);
  });

  it("are all of those that the session opens", () => {
    const changing = EXPECTED_HEALTH_CHECK_DETAILS.map(({ address }) => address).filter(
      (address) => new Set(nextAt(address)).size > 1,
    );

    expect(changing.sort()).toEqual(CLOCK_PARTS.map(({ address }) => address).sort());
  });
});

// The page of one of the two lists over the sets of some states, every kind that it reads loaded, with the details of an
// address open when it is given, as a locator that the readers of the session take.
interface Adapter {
  loadAll(options: unknown): Promise<unknown>;
}

const PAGES = [
  { list: HEALTH_CHECK_LIST, Page: MachineHealthChecksPage, plural: "machinehealthchecks" },
  { list: DRAIN_RULE_LIST, Page: MachineDrainRulesPage, plural: "machinedrainrules" },
] as const;

async function pageOf(kind: ListKind, states: readonly string[], details = ""): Promise<Locator> {
  const page = PAGES.find(({ list }) => list === kind);

  if (page === undefined) throw new Error(`No page of ${kind.plural}`);

  const objects = states.flatMap((state) => fixtureSet(state));
  const namespaces = [...new Set(objects.map(({ metadata }) => metadata.namespace ?? ""))];
  const definitions = PAGES.map(({ list, plural }) => definition(`${plural}.${GROUP}`, GROUP, list.kind));
  const stores = serve(Object.keys(APIS) as ApiName[], [...DEFINITIONS, ...definitions]);
  const param = (initial: string) => {
    const value = observable.box(initial);

    return { get: () => value.get(), set: vi.fn(), clear: vi.fn() };
  };

  for (const [name, { kind }] of Object.entries(APIS)) {
    stores[name as ApiName]?.set(ofKind(objects, kind).map((object) => hostObject(object as never)));
  }
  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = [...namespaces, "default"];
    host.context.hasSelectedAll = false;
  });
  render(
    createElement(page.Page, {
      params: { cluster: param(""), details: param(details) },
      extension: new Renderer.LensExtension({ name: "@freelensapp/capi-extension" }),
    } as never),
  );

  const calls = vi.mocked(Renderer.Component.KubeObjectListLayout).mock.calls;
  const { store, dependentStores } = calls[calls.length - 1][0] as unknown as {
    store: Adapter;
    dependentStores: Adapter[];
  };

  await act(async () => {
    await Promise.all(
      [store, ...dependentStores].map((adapter) =>
        adapter.loadAll({
          namespaces,
          reqInit: { signal: new AbortController().signal },
          onLoadFailure: vi.fn(),
        }),
      ),
    );
  });
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
  return locatorOf(document.body);
}

describe("the two pages, read by the readers of the session", () => {
  beforeEach(() => {
    host.reset();
    vi.setSystemTime(CAPTURE);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("have the rows expected of the health checks, each Cluster a link (P2)", async () => {
    const rows = await healthCheckRows(await pageOf(HEALTH_CHECK_LIST, Object.keys(EXPECTED_HEALTH_CHECKS)));
    const expected = Object.values(EXPECTED_HEALTH_CHECKS).flat();

    expect(rows).toHaveLength(expected.length);
    for (const each of expected) {
      const read = rows.find((row) => addressOf(row) === addressOf(each));

      if (read === undefined) throw new Error(`No row of ${addressOf(each)}`);
      expect(healthCheckRowProblems(read, each)).toEqual([]);
      expect(read.clusterIsLink, addressOf(each)).toBe(true);
    }
  });

  it("have the rows expected of the drain rules, each a door to its Machines (P9)", async () => {
    const rows = await drainRuleRows(await pageOf(DRAIN_RULE_LIST, Object.keys(EXPECTED_DRAIN_RULES)));
    const expected = Object.values(EXPECTED_DRAIN_RULES).flat();

    expect(rows).toHaveLength(expected.length);
    for (const each of expected) {
      const read = rows.find((row) => addressOf(row) === addressOf(each));

      if (read === undefined) throw new Error(`No row of ${addressOf(each)}`);
      expect(drainRuleRowProblems(read, each)).toEqual([]);
    }
  });

  // The state of the set of an address, by its namespace.
  const stateOf = (address: string) => {
    const found = STATES.find((state) =>
      fixtureSet(state).some(({ metadata }) => metadata.namespace === address.split("/")[0]),
    );

    if (found === undefined) throw new Error(`No set holds the namespace of ${address}`);
    return found;
  };
  // The view in the drawer, whose title the stub of the host draws in its own way, once it is settled.
  const viewOf = async (list: ListKind, address: string) => {
    const view = (await pageOf(list, [stateOf(address)], address)).getByTestId(`${list.cellTestId}-details-view`);

    expect(await view.locator(".Spinner").count(), "the spinners of the details").toBe(0);
    return view;
  };

  it.each(EXPECTED_HEALTH_CHECK_DETAILS.map((expected) => [expected.address, expected] as const))(
    "have the details expected of the check %s (P4 to P7)",
    async (_address, expected) => {
      const view = await viewOf(HEALTH_CHECK_LIST, expected.address);
      const read = await readHealthCheckSections(view, HEALTH_CHECK_LIST);

      expect(checkDetailsProblems(Object.keys(read), read, expected)).toEqual([]);
      expect(
        nextLinesProblems(expected.address, await readNextLines(view), [
          modelNextLines(EVERY, expected.address, CAPTURE),
        ]),
      ).toEqual([]);
    },
  );

  it.each(EXPECTED_DRAIN_RULE_DETAILS.map((expected) => [expected.address, expected] as const))(
    "have the details expected of the rule %s (P10)",
    async (_address, expected) => {
      const read = await readHealthCheckSections(await viewOf(DRAIN_RULE_LIST, expected.address), DRAIN_RULE_LIST);

      expect(checkDetailsProblems(Object.keys(read), read, expected)).toEqual([]);
    },
  );
});

describe("the details that the session opens", () => {
  it("are those of every check of the sets written by hand and of every rule, each once", () => {
    expect(EXPECTED_HEALTH_CHECK_DETAILS.map(({ address }) => address).sort()).toEqual(
      Object.values(EXPECTED_HEALTH_CHECKS).flat().map(addressOf).sort(),
    );
    expect(EXPECTED_DRAIN_RULE_DETAILS.map(({ address }) => address).sort()).toEqual([...DRAIN_RULES_ORDER].sort());
  });

  it("have only the sections of their kind, and expect words of each", () => {
    for (const [details, sections] of [
      [EXPECTED_HEALTH_CHECK_DETAILS, HEALTH_CHECK_SECTIONS],
      [EXPECTED_DRAIN_RULE_DETAILS, DRAIN_RULE_SECTIONS],
    ] as const) {
      for (const { address, sections: own, words } of details) {
        expect(
          own.filter((section) => !sections.includes(section)),
          address,
        ).toEqual([]);
        expect(Object.keys(words).sort(), address).toEqual([...own].sort());
      }
    }
  });
});
