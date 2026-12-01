/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The planted runs of the walk of the pass before a milestone review on the cluster of the definitions (SPEC-0007,
// "Seen failing"): each case, set by a variable `TEST_PLANT_<NAME>` that counts only when it holds a value, opens one
// entry of the catalog, plants a defect in the page, runs the reader and the function of its check on it, and expects
// the check to fail with the words of the plant; it undoes what it planted by loading the page again. A plant changes
// the page itself, an element removed, emptied or moved, or a style set on the element, and finds what it changes by
// the test ids that the sessions of the views use, never by the selector of the reader of its check. `COLOR`,
// `DEAD_LINK` and `MISSING_ROW` are planted builds, made from a change that is no part of the pull request: their cases
// run the check on the build that the application has, and are set only on such a build. The plants of the keyboard
// path and `NO_RESET` run with the walk of the demo cluster and the resize, which the second pull request brings.
//
// This session is no module of the walk and no session that the command of the pass runs (P1): in a normal run every
// case is skipped. The two writes, `WRITE` and `WRITE_CORE`, label an object of the fixtures through the API of the
// host in the frame, and the end of the session removes the label through the scripts.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { CATALOG } from "../../e2e/scripts/pre-review-catalog.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  openKindCluster,
  recordRequests,
  reloadClusterFrame,
} from "./extension-helpers";
import { checkEntry, followReferences, openEntry, recordResponses } from "./pre-review-walk";
import { writesOfAnyGroup, writesOfTheFrame } from "./tree-checks";

import type { Frame } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { Entry } from "../../e2e/scripts/pre-review-catalog.mts";
import type { AppSession } from "./extension-helpers";
import type { WalkTarget } from "./pre-review-walk";

const VIEWPORT = { width: 1280, height: 900 };
const NARROW = { width: 1024, height: 900 };
const PLANTED_LABEL = "freelens-capi-planted";

const states = statesOf(["all"]);
const everyState = states.map((state) => state.namespace);
const healthy = states.find((state) => state.name === "healthy")?.namespace ?? "freelens-capi-healthy";

function entryOf(place: string, state: string): Entry {
  const found = CATALOG.find((entry) => entry.place === place && entry.state === state);

  if (found === undefined) throw new Error(`No entry ${place} ${state} in the catalog`);
  return found;
}

// A plant: its variable, the entry that it opens, what it changes in the frame, and the words of the problem that the
// check must find.
interface Plant {
  readonly name: string;
  readonly entry: Entry;
  readonly width?: number;
  readonly theme?: string;
  readonly plant: (frame: Frame) => Promise<unknown>;
  readonly words: RegExp;
}

const PLANTS: readonly Plant[] = [
  {
    name: "BORDER",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        (document.querySelector('[data-testid="capi-cluster-health"]') as HTMLElement).style.borderColor =
          "rgb(255, 0, 0)";
      }),
    words: /the border rgb\(255, 0, 0\) is not the token of its tone/,
  },
  {
    name: "EMPTY_CELL",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        (document.querySelector('[data-testid="capi-cluster-version"]') as HTMLElement).textContent = "";
      }),
    words: /the cell version of the row .+ is empty/,
  },
  {
    name: "RAW_DIGITS",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        (document.querySelector('[data-testid="capi-cluster-version"]') as HTMLElement).textContent = "1234567s";
      }),
    words: /holds the raw quantity 1234567s/,
  },
  {
    name: "TWO_LINES",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        const name = document.querySelector('[data-testid="capi-cluster-name"]') as HTMLElement;

        name.style.whiteSpace = "normal";
        name.style.width = "1ch";
        name.style.display = "inline-block";
      }),
    words: /on \d+ lines/,
  },
  {
    name: "PARTS_TOGETHER",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        const marks = [...document.querySelectorAll('[data-testid="capi-cluster-activity"]')].find(
          (mark) => mark.nextElementSibling !== null,
        );

        (marks?.nextElementSibling as HTMLElement).style.marginLeft = "-40px";
      }),
    words: /px after/,
  },
  {
    name: "NO_TOOLTIP",
    entry: entryOf("clusters", "every-state"),
    width: NARROW.width,
    plant: (frame) =>
      frame.evaluate(() => {
        const name = document.querySelector('[data-testid="capi-cluster-name"]') as HTMLElement;

        name.textContent = `${name.textContent} ${"x".repeat(200)}`;
        name.setAttribute("title", "");
        name.style.pointerEvents = "none";
      }),
    words: /is cut and has no tooltip/,
  },
  {
    name: "OVERFLOW",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        (document.querySelector('[data-testid="capi-clusters-page"]') as HTMLElement).style.minWidth = "5000px";
      }),
    words: /the document is \d+ px wider than its window/,
  },
  {
    name: "NO_EMPTY_STATE",
    entry: entryOf("clusters", "no-match"),
    plant: (frame) =>
      frame.evaluate(() => {
        for (const element of document.querySelectorAll('[data-testid="capi-clusters-page"] *')) {
          if (element.children.length === 0 && element.textContent?.trim() === "No items found.") element.remove();
        }
      }),
    words: /empty-state: nothing read/,
  },
  {
    name: "MISSING_PART",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        document.querySelector('[data-testid="capi-details-section-tree"]')?.remove();
      }),
    words: /the part the button "Open the tree of this Cluster" was found 0 times/,
  },
  {
    name: "EMPTY_ROW",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        const value = document.querySelector('[data-testid="capi-details-tree"] > .value') as HTMLElement;

        value.replaceChildren();
      }),
    words: /the row Tree of the details has no value/,
  },
  {
    name: "NESTED_LINK",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        const link = document.querySelector('[data-testid="capi-details-control-plane-reference"] a');
        const button = document.querySelector('[data-testid="capi-details-open-tree"]');

        if (link && button) link.append(button);
      }),
    words: /the button "Open the tree of this Cluster" is inside an a/,
  },
  {
    name: "OVERLAP",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        (document.querySelector('[data-testid="capi-details-tree"] > .value') as HTMLElement).style.transform =
          "translateX(-200px)";
      }),
    words: /the label Tree and the value of Tree overlap/,
  },
  {
    name: "LOW_CONTRAST",
    entry: entryOf("clusters", "every-state"),
    theme: "high-contrast",
    plant: (frame) =>
      frame.evaluate(() => {
        const marks = [...document.querySelectorAll<HTMLElement>('[data-testid="capi-cluster-health"]')];
        const mixed = marks.find((mark) => mark.getAttribute("data-tone") !== "vague");
        const unknown = marks.find((mark) => mark.getAttribute("data-tone") === "vague");

        for (const mark of [mixed, unknown]) {
          if (mark) mark.style.backgroundColor = getComputedStyle(mark).color;
        }
      }),
    words: /to 1, under 7 to 1/,
  },
  {
    name: "PAGE_ERROR",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        console.error("pre-review planted error");
      }),
    words: /an error: .*pre-review planted error/,
  },
  {
    name: "FAILED_REQUEST",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(async () => {
        await fetch("/api-kube/apis/pre-review.example.com/v1/nothings");
      }),
    words: /a request failed with 404/,
  },
  // The planted builds: the check runs on the build that the application has.
  { name: "COLOR", entry: entryOf("clusters", "every-state"), plant: async () => undefined, words: /the word is/ },
  {
    name: "MISSING_ROW",
    entry: entryOf("clusters", "every-state"),
    plant: async () => undefined,
    words: /rows read, where the header of the list states/,
  },
];

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(`Skipping the plants of the walk: ${error instanceof Error ? error.message : error}`);
    return undefined;
  }
}

// The variables of the plants of this session. `TEST_PLANT_WRITE` is also that of the planted write of the sessions of
// the Clusters and of the tree: a run with it set plants a write in each, which each must see.
const VARIABLES = [...PLANTS.map((plant) => plant.name), "DEAD_LINK", "WRITE", "WRITE_CORE"].map(
  (name) => `TEST_PLANT_${name}`,
);
const planted = VARIABLES.some((name) => process.env[name]);
const definitions = planted && (await appReady({ cluster: true, namespace: healthy })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the plants of the walk of the pass (SPEC-0007, Seen failing)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  let responses: ReturnType<typeof recordResponses> | undefined;
  const undo = new Map<string, () => void>();

  function target(theme = process.env.TEST_THEME || "freelens"): WalkTarget {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame, everyState, withNoCluster: "default", theme };
  }

  beforeAll(async () => {
    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    responses = recordResponses(session.window);
    await installExtension(session);
    frame = await openKindCluster(session);
  }, 300 * 1000);

  afterAll(async () => {
    // A planted error is what a case expects, so the end logs the errors and does not fail on them.
    console.log(`the errors of the plants: ${JSON.stringify((await session?.stopCollecting()) ?? [])}`);
    recorder?.stop();
    responses?.stop();
    for (const [what, step] of undo) {
      console.log(`the end of the session undoes ${what}`);
      step();
    }
    if (session) {
      await disconnectKindCluster(session);
      await session.close();
    }
    cluster.close();
  }, 300 * 1000);

  for (const plant of PLANTS) {
    it.runIf(process.env[`TEST_PLANT_${plant.name}`])(
      `plants ${plant.name} on ${plant.entry.place} ${plant.entry.state}, and its check fails`,
      async () => {
        const walk = target(plant.theme);

        await walk.session.window.setViewportSize({ width: plant.width ?? VIEWPORT.width, height: VIEWPORT.height });

        const since = Date.now();
        const errorsBefore = (await walk.session.errors()).length;
        const root = await openEntry(walk, plant.entry);

        await plant.plant(walk.frame);
        console.log(`planted ${plant.name}: ${plant.plant.toString()}`);

        const { problems } = await checkEntry(walk, plant.entry, root, {
          since,
          responses: (from) => responses?.responses(from) ?? [],
          width: plant.width ?? VIEWPORT.width,
          errorsBefore,
        });

        console.log(`${plant.name}: ${problems.join("\n")}`);
        expect(problems.some((problem) => plant.words.test(problem))).toBe(true);
        if (plant.name === "EMPTY_CELL")
          expect(problems.filter((problem) => /cell null|menu/.test(problem))).toEqual([]);
        if (plant.name === "LOW_CONTRAST") {
          expect(problems.filter((problem) => /under 7 to 1/.test(problem))).toHaveLength(1);
        }
        await walk.session.window.setViewportSize(VIEWPORT);
        // The page is loaded again, which undoes the plant, with the helper that the sessions load a frame with.
        await reloadClusterFrame(walk.session, walk.frame);
      },
      300 * 1000,
    );
  }

  it.runIf(process.env.TEST_PLANT_DEAD_LINK)(
    "follows the references of a build that draws a link to an object that does not exist, and the check of what opened fails (DEAD_LINK)",
    async () => {
      const { problems } = await followReferences(
        target(),
        entryOf("cluster-details", "healthy"),
        (from) => responses?.responses(from) ?? [],
      );

      console.log(`DEAD_LINK: ${problems.join("\n")}`);
      expect(problems.some((problem) => /empty title|loading failed|answered 404/.test(problem))).toBe(true);
    },
    300 * 1000,
  );

  for (const [name, resource, object] of [
    ["WRITE", "clusters.v1beta2.cluster.x-k8s.io", "Cluster"],
    ["WRITE_CORE", "namespaces", "Namespace"],
  ] as const) {
    it.runIf(process.env[`TEST_PLANT_${name}`])(
      `plants a label on the ${object} of healthy through the API of the host in the frame, which the check of Safety counts (${name})`,
      async () => {
        const { frame } = target();
        const from = Date.now();
        const versionOf = () =>
          cluster
            .kubectl([
              "get",
              resource,
              healthy,
              ...(object === "Cluster" ? ["--namespace", healthy] : []),
              "--output",
              "jsonpath={.metadata.resourceVersion}",
            ])
            .trim();
        const before = versionOf();

        undo.set(`the planted label of ${name}`, () => {
          cluster.kubectl([
            ...[
              "patch",
              resource,
              healthy,
              ...(object === "Cluster" ? ["--namespace", healthy] : []),
              "--type",
              "merge",
            ],
            ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
          ]);
        });
        await frame.evaluate(
          async ({ object, namespace, label }) => {
            const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
              (item) =>
                item.kind === object &&
                (object === "Namespace" || item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2"),
            );

            await api?.patch(
              object === "Namespace" ? { name: namespace } : { name: namespace, namespace },
              { metadata: { labels: { [label]: "write" } } },
              "merge",
            );
          },
          { object, namespace: healthy, label: PLANTED_LABEL },
        );

        const requests = (recorder?.requests() ?? []).filter((request) => request.at >= from);

        console.log(
          `${name}: writesOfAnyGroup counts ${writesOfAnyGroup(requests).length}, writesOfTheFrame counts ${writesOfTheFrame(requests).length}`,
        );
        expect(writesOfAnyGroup(requests).length).toBeGreaterThan(0);
        // The second half of the check of Safety: the version of the object moved.
        expect(versionOf()).not.toBe(before);
        if (name === "WRITE_CORE") expect(writesOfTheFrame(requests)).toEqual([]);
      },
      120 * 1000,
    );
  }
});
