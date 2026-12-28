// @vitest-environment jsdom

// What the session expects of the runtime extensions (SPEC-0015, P10 to P12), written by hand, against the fixtures and
// against the functions and the details of the views: a value that is wrong fails here, with no app. The cells and the
// tooltips of the page itself are in `ip-addresses-page.test.ts`.

import { act, cleanup, render } from "@testing-library/react";
import { runInAction } from "mobx";
import React from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EXPECTED_EXTENSION_CONFIGS,
  GONE_PLAN_CLASS,
  PLAN_CLASS,
  SELECTED_NAMESPACE,
} from "../integration/__tests__/extension-config-expectations";
import { IP_ADDRESSES_STATE } from "../integration/__tests__/ip-address-expectations";
import { neverShownProblems, sectionProblems } from "../integration/__tests__/ip-addresses-checks";
import { readExtensionConfigSections } from "../integration/__tests__/runtime-extensions-page";
import { extensionConfigRowOf, StatusMemo } from "../src/common/views/context";
import { extensionConfigRowCells } from "../src/common/views/extension-config-cells";
import { SourcedExtensionConfigView } from "../src/renderer/details/extension-config-details";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, ofKind } from "./fixture-sets";
import { host } from "./freelens-extensions";
import { viewHostOfMocks } from "./view-host";
import { extensionConfigFixtures, extensionSourceOf, hostObjects } from "./view-sources";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";

const CLASSES = ofKind<KubeObject>(fixtureSet("ip-addresses"), "ClusterClass");
const NAMESPACES = [IP_ADDRESSES_STATE, SELECTED_NAMESPACE, "default"].map((name) => ({
  name,
  labels: { "kubernetes.io/metadata.name": name },
}));

const sourceOf = () => extensionSourceOf(hostObjects([...extensionConfigFixtures(), ...CLASSES]));

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
  runInAction(() => {
    host.namespaceStore.items = NAMESPACES.map((metadata) => ({ getName: () => metadata.name, metadata }));
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("what the session expects of the ExtensionConfigs", () => {
  it("is of every one of the fixtures, each once, those of the worst health first", () => {
    const names = EXPECTED_EXTENSION_CONFIGS.map(({ name }) => name);

    expect([...names].sort()).toEqual(
      extensionConfigFixtures()
        .map(({ metadata }) => metadata.name)
        .sort(),
    );
    expect([...new Set(EXPECTED_EXTENSION_CONFIGS.map(({ health }) => health))]).toEqual([
      "Unhealthy",
      "Unknown",
      "Healthy",
    ]);
  });

  it("is in each cell what the row of the ExtensionConfig gives it", () => {
    const index = sourceOf().index();

    for (const expected of EXPECTED_EXTENSION_CONFIGS) {
      const config = extensionConfigFixtures().find(({ metadata }) => metadata.name === expected.name);
      const cells = extensionConfigRowCells(extensionConfigRowOf(index, config as never, CAPTURE, new StatusMemo()), {
        labelsKnown: true,
        items: NAMESPACES,
      } as never);

      expect({
        endpoint: cells.endpoint.text,
        handlers: cells.handlers.text,
        namespaces: cells.namespaces.text,
        activities: cells.activity.marks.map(({ word, state = "", tone }) => ({ word, state, tone })),
        health: cells.health.mark?.word,
        stale: cells.health.stale.length > 0,
        status: cells.status.text,
      }).toEqual({
        endpoint: expected.endpoint,
        handlers: expected.handlers,
        namespaces: expected.namespaces,
        activities: expected.activities,
        health: expected.health,
        stale: expected.stale,
        status: expected.status,
      });
    }
  });

  it.each(EXPECTED_EXTENSION_CONFIGS.map(({ name, sections }) => [name, sections] as const))(
    "is in the sections of the details what the view says of %s, with nothing that no view may show",
    async (name, sections) => {
      const { container } = await act(async () =>
        render(
          React.createElement(SourcedExtensionConfigView, {
            page: sourceOf(),
            name,
            host: viewHostOfMocks(),
            metadata: true,
          } as never),
        ),
      );

      expect(sectionProblems(name, await readExtensionConfigSections(locatorOf(container), name), sections)).toEqual(
        [],
      );
      expect(neverShownProblems(name, container.textContent ?? "")).toEqual([]);
    },
  );

  it("names the classes of the fixtures whose upgrade plan names a handler of discovered, which has that of the first alone", () => {
    const plans = CLASSES.map(({ metadata, spec }) => [
      metadata.name,
      (spec as { upgrade?: { external?: { generateUpgradePlanExtension?: string } } }).upgrade?.external
        ?.generateUpgradePlanExtension,
    ]);

    expect(plans).toEqual(
      expect.arrayContaining([
        [PLAN_CLASS, "plan.discovered"],
        [GONE_PLAN_CLASS, "gone.discovered"],
      ]),
    );
    expect(EXPECTED_EXTENSION_CONFIGS.find(({ name }) => name === "discovered")?.sections.handlers.join()).toMatch(
      /plan\.discovered(?!.*gone\.discovered)/,
    );
  });
});
