/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The planted runs of the walk of the pass before a milestone review, on the cluster of the definitions and on the
// demo cluster (SPEC-0007, "Seen failing"): each case, set by a variable `TEST_PLANT_<NAME>` that counts only when it
// holds a value, opens one entry of the catalog and runs the readers and the functions of the checks on it twice, first
// on the page as it is, where the words of the plant must not be found, then after it plants a defect in the page,
// where they must, so that the plant alone fails its check; it undoes what it planted by loading the page again, also
// when the check did not fail. A plant changes the page itself, an element removed, emptied, moved or replaced by a
// copy of itself, or a style set on the element, and that element is the one that the reader of its check reads, found
// by the test ids that the sessions of the views use, never by the words that the reader looks for; a plant on the rows
// of a list follows its row. The planted builds `COLOR`, `DEAD_LINK`, `MISSING_ROW` and `NO_FOCUS_BACK` are no case of
// this session: each is a patch of the views, kept on the throwaway branch that sees the plants fail, and the walk
// itself, `pre-review.tests.ts`, or `pre-review-real.tests.ts` for `NO_FOCUS_BACK`, fails on the build made from it
// (SPEC-0007, "Notes and deviations"). `NO_RESET` skips the resets of the check of the resize, which runs under the
// command alone, and gives every column back itself once the check has failed.
//
// The cases above run on the cluster of the definitions. A run with `TEST_KIND_CLUSTER_NAME` naming the demo cluster
// runs the two parts at the end of the file instead, each case on its variable: the plants of the keyboard path,
// `NO_OUTLINE`, `NO_ENTER` and the keyboard half of `MISSING_PART`, which run on the demo cluster alone, where the
// keyboard path runs (P11; F10), and the plants that write to no cluster, on one entry of the demo each, which prove the
// checks on the pages of the demo, with the setup of the walk of the demo that their cases repeat, and not the wiring of
// the walk itself.
//
// This session is no module of the walk and no session that the command of the pass runs (P1): in a normal run every
// case is skipped. The two writes, `WRITE` and `WRITE_CORE`, label an object of the fixtures through the API of the
// host in the frame, and the end of the session removes the label through the scripts.

import { readFileSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions, openRealProject } from "../../e2e/scripts/commands.mts";
import { CATALOG, DEMO_NAMESPACE } from "../../e2e/scripts/pre-review-catalog.mts";
import { storageFileOf, storageProblems, storedColumns } from "../../e2e/scripts/pre-review-checks.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  installExtension,
  openKindCluster,
  recordRequests,
  reloadClusterFrame,
} from "./extension-helpers";
import {
  checkEntry,
  checkKeyboard,
  checkResize,
  clusterIdOf,
  openEntry,
  recordResponses,
  resetColumns,
  rootOf,
  userDataOf,
} from "./pre-review-walk";
import { checkTheme } from "./theme-shots";
import { writesOfAnyGroup, writesOfTheFrame } from "./tree-checks";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { Entry } from "../../e2e/scripts/pre-review-catalog.mts";
import type { AppSession } from "./extension-helpers";
import type { WalkTarget } from "./pre-review-walk";

const VIEWPORT = { width: 1280, height: 900 };
const PLANTED_LABEL = "freelens-capi-planted";

const states = statesOf(["all"]);
const everyState = states.map((state) => state.namespace);
const healthy = states.find((state) => state.name === "healthy")?.namespace ?? "freelens-capi-healthy";

function entryOf(place: string, state: string): Entry {
  const found = CATALOG.find((entry) => entry.place === place && entry.state === state);

  if (found === undefined) throw new Error(`No entry ${place} ${state} in the catalog`);
  return found;
}

// A plant: its variable, the entry that it opens, what it changes in the frame, which it gives in words, and the words
// of the problem that the check must find, which the check must not find on the page before the plant.
interface Plant {
  readonly name: string;
  readonly entry: Entry;
  readonly theme?: string;
  readonly plant: (frame: Frame) => Promise<string>;
  readonly words: RegExp;
}

// The plants on the rows of the list of the page of the Clusters, run in the frame (SPEC-0007, "Seen failing"). Each
// finds the element that the reader of its check reads by the test ids that the sessions of the views use, in the first
// row drawn that holds one, and changes that element. The list of the host draws only the rows in view, and the reader
// of every row scrolls it to its end and back, so the plant follows its row: the frame plants again each row of it that
// the list draws anew, until the frame is loaded again. It gives what it changed, in words, with the change itself.
function plantOnRows(plant: string): string {
  interface Target {
    readonly cluster: string;
    readonly find: (row: Element) => HTMLElement | null;
    readonly change: (element: HTMLElement) => string;
  }

  const store = globalThis as unknown as { capiPlantObserver?: MutationObserver };
  const page = () => document.querySelector('[data-testid="capi-clusters-page"]');
  const rows = [...(page()?.querySelectorAll(".TableRow") ?? [])];
  const drawn = (element: Element) => {
    const box = element.getBoundingClientRect();

    return box.width > 0 && box.height > 0;
  };
  const clusterOf = (row: Element) => row.querySelector("[data-capi-cluster]")?.getAttribute("data-capi-cluster") ?? "";
  // The first element drawn in a row that a selector finds and that a test keeps.
  const finder =
    (selector: string, keep: (element: HTMLElement) => boolean = () => true) =>
    (row: Element) =>
      [...row.querySelectorAll<HTMLElement>(selector)].find((element) => drawn(element) && keep(element)) ?? null;
  // The first row that holds what a target finds.
  const first = (find: Target["find"], change: Target["change"]): Target => {
    const row = rows.find((each) => find(each) !== null);

    if (row === undefined) throw new Error(`${plant}: no row of the list drawn holds what the plant changes`);
    return { cluster: clusterOf(row), find, change };
  };
  // The marks of a cell of marks, by the test ids of the marks of activity and of health.
  const MARKS =
    '[data-testid="capi-cluster-activity"], [data-testid="capi-cluster-health"], [data-testid="capi-cluster-stale"]';
  const marksOf = (cell: Element | null) =>
    [...(cell?.querySelectorAll<HTMLElement>(MARKS) ?? [])].filter((mark) => drawn(mark));
  const toned = (mark: HTMLElement) => mark.hasAttribute("data-tone");
  let targets: Target[];

  switch (plant) {
    case "BORDER":
      // The first mark of health that carries a tone, which the reader of the marks reads: the N/A of a Cluster that is
      // deleting carries none.
      targets = [
        first(finder('[data-testid="capi-cluster-health"]', toned), (mark) => {
          mark.style.borderColor = "rgb(255, 0, 0)";
          return "the border of the mark of health set to rgb(255, 0, 0)";
        }),
      ];
      break;
    case "EMPTY_CELL":
      targets = [
        first(finder('[data-testid="capi-cluster-version"]'), (version) => {
          version.textContent = "";
          return "the text of the cell Version removed";
        }),
      ];
      break;
    case "RAW_DIGITS":
      targets = [
        first(finder('[data-testid="capi-cluster-version"]'), (version) => {
          version.textContent = "1234567s";
          return "the text of the cell Version set to 1234567s";
        }),
      ];
      break;
    case "TWO_LINES":
      // The button of the name holds its text and keeps it on one line itself (`white-space: nowrap`), so the plant
      // lets that button wrap, one character wide.
      targets = [
        first(finder('[data-testid="capi-cluster-name"] button'), (button) => {
          button.style.whiteSpace = "normal";
          button.style.width = "1ch";
          return "the button of the name let wrap, one character wide";
        }),
      ];
      break;
    case "PARTS_TOGETHER":
      // The second mark of a cell that draws two, moved onto the first by the distance between their boxes.
      targets = [
        first(
          (row) =>
            [...row.querySelectorAll('[data-testid="capi-cluster-activities"], [data-testid="capi-cluster-condition"]')]
              .map((cell) => marksOf(cell))
              .find((marks) => marks.length >= 2)?.[1] ?? null,
          (second) => {
            const [one] = marksOf(second.parentElement);
            const shift = second.getBoundingClientRect().left - one.getBoundingClientRect().left;

            second.style.transform = `translateX(${-shift}px)`;
            return `the mark "${(second.textContent ?? "").trim()}" moved ${shift.toFixed(1)} px back onto "${(one.textContent ?? "").trim()}"`;
          },
        ),
      ];
      break;
    case "NO_TOOLTIP":
      // The name made longer than its cell, which cuts it, in a copy of its badge put in the place of the badge. The
      // host binds the tooltip to the element of the badge itself, with listeners of the pointer
      // (freelens:packages/ui-components/tooltip/src/tooltip.tsx:86-88), which a copy does not carry: the walk hovers
      // the copy by its test id, as it hovers every name that is cut, and no tooltip shows. A badge deaf to the pointer
      // would take no hover of the walk, which waits for the element to receive the pointer.
      targets = [
        first(finder('[data-testid="capi-cluster-name"]'), (badge) => {
          const copy = badge.cloneNode(true) as HTMLElement;
          const button = copy.querySelector("button");

          if (button !== null) button.textContent = `${button.textContent ?? ""} ${"x".repeat(200)}`;
          badge.replaceWith(copy);
          return "the name made 201 characters longer, in a copy of its badge that carries no tooltip";
        }),
      ];
      break;
    case "LOW_CONTRAST":
      // A mark of a mixed tone and a mark of Unknown, each with the background set to the color of its word.
      targets = [
        first(
          finder('[data-testid="capi-cluster-health"]', (mark) => toned(mark) && mark.dataset.tone !== "vague"),
          (mark) => {
            mark.style.backgroundColor = getComputedStyle(mark).color;
            return "the background of a mark of health of a mixed tone set to the color of its word";
          },
        ),
        first(
          finder(MARKS, (mark) => mark.dataset.tone === "vague"),
          (mark) => {
            mark.style.backgroundColor = getComputedStyle(mark).color;
            return "the background of a mark of Unknown set to the color of its word";
          },
        ),
      ];
      break;
    default:
      throw new Error(`${plant} is no plant on the rows of a list`);
  }

  const done: string[] = [];
  const apply = () => {
    for (const target of targets) {
      const row = page()?.querySelector(`[data-capi-cluster="${target.cluster}"]`)?.closest(".TableRow");
      const element = row ? target.find(row) : null;

      if (element !== null && element.dataset.capiPlanted === undefined) {
        element.dataset.capiPlanted = plant;
        done.push(`${target.cluster}: ${target.change(element)}, by ${target.change.toString()}`);
      }
    }
  };

  apply();
  store.capiPlantObserver?.disconnect();
  store.capiPlantObserver = new MutationObserver(apply);
  store.capiPlantObserver.observe(document.body, { childList: true, subtree: true });
  return done.join("\n");
}

const PLANTS: readonly Plant[] = [
  {
    name: "BORDER",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) => frame.evaluate(plantOnRows, "BORDER"),
    words: /the border rgb\(255, 0, 0\) is not the token of its tone/,
  },
  {
    name: "EMPTY_CELL",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) => frame.evaluate(plantOnRows, "EMPTY_CELL"),
    words: /the cell version of the row .+ is empty/,
  },
  {
    name: "RAW_DIGITS",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) => frame.evaluate(plantOnRows, "RAW_DIGITS"),
    words: /holds the raw quantity 1234567s/,
  },
  {
    name: "TWO_LINES",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) => frame.evaluate(plantOnRows, "TWO_LINES"),
    words: /on \d+ lines/,
  },
  {
    name: "PARTS_TOGETHER",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) => frame.evaluate(plantOnRows, "PARTS_TOGETHER"),
    // A part that starts before the end of the one before it: the room between them below zero.
    words: /"[^"]*" -\d+(\.\d+)? px after "/,
  },
  {
    name: "NO_TOOLTIP",
    entry: entryOf("clusters", "every-state"),
    // At the size of the walk: the check makes the window 1024 px wide for the rule of the tooltips, and gives it back
    // after, and the plant follows its row through both.
    plant: (frame) => frame.evaluate(plantOnRows, "NO_TOOLTIP"),
    words: /is cut and has no tooltip/,
  },
  {
    name: "OVERFLOW",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        const page = document.querySelector<HTMLElement>('[data-testid="capi-clusters-page"]');

        if (page === null) throw new Error("OVERFLOW: the page of the Clusters is not in the frame");
        // The main layout of the host clips what overflows in its flow (`.contents`, `overflow: hidden`), which the
        // width of the document never shows; out of the flow, as the drawer of the details is, the page widens it.
        page.style.position = "absolute";
        page.style.width = "5000px";
        return "the page of the Clusters taken out of the flow, 5000 px wide";
      }),
    words: /the document is \d+ px wider than its window/,
  },
  {
    name: "NO_EMPTY_STATE",
    entry: entryOf("clusters", "no-match"),
    plant: (frame) =>
      frame.evaluate(() => {
        // The empty state of the list of the host, by its class, as the sessions read it, never by its words.
        const empty = document.querySelector('[data-testid="capi-clusters-page"] .NoItems');

        if (empty === null) throw new Error("NO_EMPTY_STATE: the list shows no empty state");
        empty.remove();
        return "the empty state of the list removed";
      }),
    words: /empty-state: nothing read/,
  },
  {
    name: "MISSING_PART",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        const section = document.querySelector('[data-testid="capi-details-section-tree"]');

        if (section === null) throw new Error("MISSING_PART: the details hold no row Tree");
        section.remove();
        return "the row Tree of the details removed";
      }),
    words: /the part the button "Open the tree of this Cluster" was found 0 times/,
  },
  {
    name: "EMPTY_ROW",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        const value = document.querySelector<HTMLElement>('[data-testid="capi-details-tree"] > .value');

        if (value === null) throw new Error("EMPTY_ROW: the details hold no value of the row Tree");
        value.replaceChildren();
        return "the value of the row Tree emptied";
      }),
    words: /the row Tree of the details has no value/,
  },
  {
    name: "NESTED_LINK",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        // The infrastructure cluster of `healthy` is a link to the details of the host; its control plane, of Cluster
        // API, is a button.
        const link = document.querySelector('[data-testid="capi-details-infrastructure-reference"] a');
        const button = document.querySelector('[data-testid="capi-details-open-tree"]');

        if (link === null || button === null) {
          throw new Error(
            "NESTED_LINK: the details hold no link of the infrastructure cluster, or no button of the tree",
          );
        }
        link.append(button);
        return "the button of the row Tree moved into the link of the infrastructure cluster";
      }),
    words: /the button "Open the tree of this Cluster" is inside an a/,
  },
  {
    name: "OVERLAP",
    entry: entryOf("cluster-details", "healthy"),
    plant: (frame) =>
      frame.evaluate(() => {
        const value = document.querySelector<HTMLElement>('[data-testid="capi-details-tree"] > .value');

        if (value === null) throw new Error("OVERLAP: the details hold no value of the row Tree");
        value.style.transform = "translateX(-200px)";
        return "the value of the row Tree moved 200 px over its label";
      }),
    words: /the label Tree and the value of Tree overlap/,
  },
  {
    name: "LOW_CONTRAST",
    entry: entryOf("clusters", "every-state"),
    theme: "high-contrast",
    plant: (frame) => frame.evaluate(plantOnRows, "LOW_CONTRAST"),
    words: /to 1, under 7 to 1/,
  },
  {
    name: "PAGE_ERROR",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        console.error("pre-review planted error");
        return "an error logged by the frame";
      }),
    words: /an error: .*pre-review planted error/,
  },
  {
    // An error view with the markup of the host at v2.2.0
    // (freelens:packages/ui-components/error-boundary/src/error-boundary.tsx:96-120), and no error logged with it, as the
    // view of a part that failed before the entry opened.
    name: "ERROR_VIEW",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(() => {
        const page = document.querySelector('[data-testid="capi-clusters-page"]');

        if (page === null) throw new Error("ERROR_VIEW: the page of the Clusters is not in the frame");

        const view = document.createElement("div");
        const wrapper = document.createElement("div");

        for (const [line, stack] of [
          ["Component stack:", "\n    at planted"],
          ["Error stack:", "Error: pre-review planted view\n    at planted"],
        ]) {
          const code = document.createElement("code");
          const words = document.createElement("p");

          words.textContent = line;
          code.append(words, stack);
          wrapper.append(code);
        }
        view.className = "ErrorBoundary";
        view.append(wrapper);
        page.append(view);
        return "an error view of the host in the page of the Clusters, with no error logged";
      }),
    words: /an error view of the host in the place of a part: Error: pre-review planted view/,
  },
  {
    name: "FAILED_REQUEST",
    entry: entryOf("clusters", "every-state"),
    plant: (frame) =>
      frame.evaluate(async () => {
        const answer = await fetch("/api-kube/apis/pre-review.example.com/v1/nothings");

        return `a GET of a kind that the cluster does not serve, answered ${answer.status}`;
      }),
    words: /a request failed with 404/,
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
const VARIABLES = [...PLANTS.map((plant) => plant.name), "NO_RESET", "WRITE", "WRITE_CORE"].map(
  (name) => `TEST_PLANT_${name}`,
);
// A run on the demo cluster, which `TEST_KIND_CLUSTER_NAME` names, runs the two parts below, those of the keyboard path
// and of the plants that write to no cluster, and none of the cases above.
const onDemo = process.env.TEST_KIND_CLUSTER_NAME === "freelens-capi-management";
const planted = !onDemo && VARIABLES.some((name) => process.env[name]);
const definitions = planted && (await appReady({ cluster: true, namespace: healthy })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the plants of the walk of the pass (SPEC-0007, Seen failing)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  let responses: ReturnType<typeof recordResponses> | undefined;
  const undo = new Map<string, () => void>();
  // What failed in an undo or at the end, which the end throws once it has done the rest.
  const failures: unknown[] = [];
  const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
    try {
      return await step();
    } catch (error) {
      failures.push(error);
      return otherwise;
    }
  };

  // The themes that the two frames show, read once the cluster is open: the judge of the contrast takes the theme that
  // the frames show, never the one that a plant names.
  let themes: string[] = [];

  function target(): WalkTarget {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame, everyState, withNoCluster: "default", theme: themes[0] ?? "" };
  }

  beforeAll(async () => {
    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    responses = recordResponses(session.window);
    await installExtension(session);
    // The plants install no Kamaji extension, as the walk installs none (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    themes = (
      await checkTheme([
        ["the root frame", session.window],
        ["the frame of the cluster", frame],
      ])
    ).map((theme) => theme.name ?? "");
  }, 300 * 1000);

  afterAll(async () => {
    // A planted error is what a case expects, so the end logs the errors and does not fail on them. Each step of the
    // end is tried whatever failed before it, and the end throws last with every step that failed.
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    console.log(`the errors of the plants: ${JSON.stringify(errors)}`);
    recorder?.stop();
    responses?.stop();
    for (const [what, step] of undo) {
      console.log(`the end of the session undoes ${what}`);
      await attempt(step, undefined);
    }
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => cluster.close(), undefined);
    if (failures.length > 0) {
      throw new Error(
        failures
          .map(
            (failure) =>
              `The end of the plants failed: ${failure instanceof Error ? failure.message : String(failure)}`,
          )
          .join("\n\n"),
      );
    }
  }, 300 * 1000);

  for (const plant of PLANTS) {
    it.runIf(process.env[`TEST_PLANT_${plant.name}`])(
      `plants ${plant.name} on ${plant.entry.place} ${plant.entry.state}, and its check fails`,
      async () => {
        const walk = target();
        const check = async (root: Locator, since: number, errorsBefore: number) =>
          (
            await checkEntry(walk, plant.entry, root, {
              since,
              responses: (from) => responses?.responses(from) ?? [],
              width: VIEWPORT.width,
              errorsBefore,
            })
          ).problems;

        // A plant that names a theme runs in it, which the frames must show: the profile of the run sets it.
        if (plant.theme !== undefined) {
          expect(
            themes,
            `${plant.name} runs in the theme ${plant.theme}, which the profile of the run must set`,
          ).toEqual([plant.theme, plant.theme]);
        }
        try {
          await walk.session.window.setViewportSize(VIEWPORT);

          const opened = Date.now();
          const errorsAtOpen = (await walk.session.errors()).length;
          const root = await openEntry(walk, plant.entry);
          // First the page as it is: the check of the plant holds there, so that the plant alone makes it fail. It runs
          // the reader of every row, which leaves the list at its top, and the plant follows.
          const without = await check(root, opened, errorsAtOpen);

          console.log(`${plant.name}, before the plant: ${without.join("\n")}`);
          expect(
            without.filter((problem) => plant.words.test(problem)),
            `${plant.name}: the check fails on the page before the plant`,
          ).toEqual([]);

          const since = Date.now();
          const errorsBefore = (await walk.session.errors()).length;

          // The line broken on purpose, in words and as the code that broke it.
          console.log(`planted ${plant.name}: ${await plant.plant(walk.frame)}`);

          const problems = await check(root, since, errorsBefore);

          console.log(`${plant.name}, after the plant: ${problems.join("\n")}`);
          expect(problems.some((problem) => plant.words.test(problem))).toBe(true);
          if (plant.name === "EMPTY_CELL")
            expect(problems.filter((problem) => /cell null|menu/.test(problem))).toEqual([]);
          // One mark fails the ratio, the one of a mixed tone, however many windows of the list drew its row; the mark
          // of Unknown is measured alone.
          if (plant.name === "LOW_CONTRAST") {
            expect(new Set(problems.filter((problem) => /under 7 to 1/.test(problem))).size).toBe(1);
          }
        } finally {
          // The undo, also when the check did not fail as it should: the size of the window, and the page loaded
          // again, with the helper that the sessions load a frame with.
          await attempt(() => walk.session.window.setViewportSize(VIEWPORT), undefined);
          await attempt(() => reloadClusterFrame(walk.session, walk.frame), undefined);
        }
      },
      300 * 1000,
    );
  }

  // NO_RESET (P10; "Seen failing"): the check of the resize on the entry that the catalog gives it, first as it is,
  // where it holds, then with its resets skipped after the drag, where the width that is not back and the storage that
  // holds the columns must be a failure of the environment; then the plant gives every column that the storage holds
  // back itself, and the storage must read {} (F8).
  it.runIf(process.env.TEST_PLANT_NO_RESET)(
    "plants NO_RESET on the resize of the page of the Clusters, and the check fails as a failure of the environment",
    async () => {
      const walk = target();
      const entry = CATALOG.find((each) => each.rules.includes("resize")) as Entry;
      const userData = await userDataOf(walk.session.window);
      const file = storageFileOf(userData, await clusterIdOf(walk.frame));
      const storage = () => JSON.parse(readFileSync(file, "utf8")) as unknown;

      try {
        await walk.session.window.setViewportSize(VIEWPORT);
        await openEntry(walk, entry);

        const without = await checkResize(walk, entry, { userData });

        console.log(`NO_RESET, before the plant: ${[...without.problems, ...without.environment].join("\n")}`);
        expect([...without.problems, ...without.environment], "NO_RESET: the resize fails before the plant").toEqual(
          [],
        );
        console.log("planted NO_RESET: the resets after the drag skipped, by checkResize(..., { skipResets: true })");

        const planted = await checkResize(walk, entry, { userData, skipResets: true });

        console.log(`NO_RESET, after the plant: ${planted.environment.join("\n")}`);
        expect(planted.environment.some((problem) => /not \{\}|as before the drag/.test(problem))).toBe(true);
        await resetColumns(rootOf(walk.frame, entry).locator(".ItemListLayout").first(), storedColumns(storage()));
        await until(
          "the storage to hold no width of the table",
          async () => storageProblems("", storage()).length === 0,
        );
      } finally {
        await attempt(() => walk.session.window.setViewportSize(VIEWPORT), undefined);
        await attempt(() => reloadClusterFrame(walk.session, walk.frame), undefined);
      }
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

// The plants of the keyboard path, on the entries of the demo cluster that run it (P11; "Seen failing"): each runs the
// keyboard path on the page as it is, where its words must not be found, then plants, on the element that the path
// reads, found by its test id, and runs it again, where they must; it undoes the plant by loading the frame again.
// `NO_OUTLINE` takes the outline of the name of each row of the page of the Clusters away as a style of its own;
// `NO_ENTER` stops the key Enter on the name before the view gets it; and `MISSING_PART`, in its keyboard half, removes
// the row Tree of the details of a Cluster, whose button the path then does not reach.
const KEYBOARD_PLANTS = [
  {
    // The keyboard half of MISSING_PART, whose other half runs on the cluster of the definitions above.
    name: "MISSING_PART",
    place: "cluster-details",
    // What the plant plants on, which the walk waits for before it plants: the page may still be drawing its rows.
    ready: '[data-testid="capi-details-section-tree"]',
    words: /Tab does not reach the button "Open the tree of this Cluster"/,
    plant: (frame: Frame) =>
      frame.evaluate(() => {
        const section = document.querySelector('[data-testid="capi-details-section-tree"]');

        if (section === null) throw new Error("MISSING_PART: the details hold no row Tree");
        section.parentNode?.removeChild(section);
        return "the row Tree of the details removed, by removeChild";
      }),
  },
  {
    name: "NO_OUTLINE",
    place: "clusters",
    ready: '[data-testid="capi-cluster-name"] button',
    words: /shows no outline in the token of the focus/,
    plant: (frame: Frame) =>
      frame.evaluate(() => {
        const names = [...document.querySelectorAll<HTMLElement>('[data-testid="capi-cluster-name"] button')];

        // A plant on no name would plant nothing, and its check could hold: the rows must be drawn.
        if (names.length === 0) throw new Error("NO_OUTLINE: the page draws no name to plant on");
        for (const name of names) name.style.setProperty("outline", "none", "important");
        return `${names.length} names given outline: none !important, by style.setProperty`;
      }),
  },
  {
    name: "NO_ENTER",
    place: "clusters",
    ready: '[data-testid="capi-cluster-name"] button',
    words: /Enter on .* does not open its details/,
    plant: (frame: Frame) =>
      frame.evaluate(() => {
        const names = [...document.querySelectorAll<HTMLElement>('[data-testid="capi-cluster-name"] button')];

        // A plant on no name would plant nothing, and its check could hold: the rows must be drawn.
        if (names.length === 0) throw new Error("NO_ENTER: the page draws no name to plant on");
        for (const name of names) {
          name.addEventListener(
            "keydown",
            (event) => {
              if (event.key === "Enter") {
                event.preventDefault();
                event.stopPropagation();
              }
            },
            { capture: true },
          );
        }
        return `${names.length} names given a listener that stops Enter, in its capture`;
      }),
  },
] as const;

// `MISSING_PART` is also a plant of the cluster of the definitions: a run on the demo cluster, which the run names,
// runs its keyboard half alone, the part above skipping on a cluster with no fixtures.
const keyboardPlanted = onDemo && KEYBOARD_PLANTS.some((plant) => process.env[`TEST_PLANT_${plant.name}`]);

async function openDemo() {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the plants of the demo cluster: it cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const demoProject = keyboardPlanted && (await appReady({ cluster: false })) ? await openDemo() : undefined;

describe.skipIf(demoProject === undefined)(
  "the plants of the keyboard path of the walk (SPEC-0007, Seen failing)",
  () => {
    // The entry of each place of the demo that runs the keyboard path.
    const entryOn = (place: string) =>
      CATALOG.find(
        (each) => each.cluster === "demo" && each.place === place && each.rules.includes("keyboard"),
      ) as Entry;
    let session: AppSession | undefined;
    let frame: Frame | undefined;
    let responses: ReturnType<typeof recordResponses> | undefined;

    function target(): WalkTarget {
      if (!session || !frame) throw new Error("The demo cluster is not open");
      return { session, frame, everyState: ["default"], withNoCluster: "default", theme: "" };
    }

    beforeAll(async () => {
      session = await connectApp();
      await session.window.setViewportSize(VIEWPORT);
      responses = recordResponses(session.window);
      await installExtension(session);
      frame = await openKindCluster(session);
    }, 300 * 1000);

    afterAll(async () => {
      responses?.stop();
      if (session) {
        await disconnectKindCluster(session).catch(() => undefined);
        await session.close();
      }
      demoProject?.close();
    }, 300 * 1000);

    for (const plant of KEYBOARD_PLANTS) {
      it.runIf(process.env[`TEST_PLANT_${plant.name}`])(
        `plants ${plant.name} on the ${plant.place} of the demo, and the keyboard path fails`,
        async () => {
          const walk = target();
          const entry = entryOn(plant.place);

          try {
            await openEntry(walk, entry);

            const without = await checkKeyboard(walk, entry);

            console.log(`${plant.name}, before the plant: ${without.problems.join("\n")}`);
            expect(without.problems.filter((problem) => plant.words.test(problem))).toEqual([]);
            await openEntry(walk, entry);
            await walk.frame
              .locator(plant.ready)
              .first()
              .waitFor({ timeout: 60 * 1000 });
            console.log(`planted ${plant.name}: ${await plant.plant(walk.frame)}`);

            const planted = await checkKeyboard(walk, entry);

            console.log(`${plant.name}, after the plant: ${planted.problems.join("\n")}`);
            expect(planted.problems.some((problem) => plant.words.test(problem))).toBe(true);
          } finally {
            await reloadClusterFrame(walk.session, walk.frame).catch(() => undefined);
          }
        },
        300 * 1000,
      );
    }
  },
);

// The plants that write to no cluster also run on the demo cluster, on one entry each, with `TEST_KIND_CLUSTER_NAME`
// naming it. They prove the checks on the pages of the demo, with the setup of the walk of the demo that their cases
// repeat (the recorder of the responses, the start of the window of each read, the errors before it and the width of the
// viewport), and not the wiring of the walk itself, which no case runs: a drift between that setup and the walk would
// not show here (SPEC-0007, "Seen failing"). Each plant of the list below is the plant of the same name above, on the entry of the
// demo that has the rule of its check: the page of the Clusters in `default` for the plants on its rows and on its
// page, and the details of `freelens-capi-md` for the plants on its row Tree. Four have no case here, each for its own
// reason. `NO_RESET`: the check of the resize runs under the command on the page of the Clusters of the cluster of the
// definitions alone, and no entry of the demo has the rule of the resize. `NO_EMPTY_STATE`: no entry of the demo has
// the rule of the empty state. `LOW_CONTRAST`: it needs the profile in `high-contrast` and a mark of Unknown beside a
// mark of a mixed tone, and TRY-IT.md lists no mark of Unknown among those of the demo. The parts half of
// `MISSING_PART`: its variable runs the keyboard half above on this cluster, which removes the row Tree as well, so
// that a run holds one case of the plant. Every case runs the check on the page as it is first, where the words of the
// plant must not be found, then plants, then runs it again, and undoes the plant by loading the frame again, as the
// cases of the definitions do.
const DEMO_PLANT_NAMES = [
  "BORDER",
  "EMPTY_CELL",
  "RAW_DIGITS",
  "TWO_LINES",
  "PARTS_TOGETHER",
  "NO_TOOLTIP",
  "OVERFLOW",
  "EMPTY_ROW",
  "NESTED_LINK",
  "OVERLAP",
  "PAGE_ERROR",
  "ERROR_VIEW",
  "FAILED_REQUEST",
];

function demoEntryOf(place: string, state: string): Entry {
  const found = CATALOG.find((entry) => entry.cluster === "demo" && entry.place === place && entry.state === state);

  if (found === undefined) throw new Error(`No entry ${place} ${state} of the demo in the catalog`);
  return found;
}

const DEMO_PLANTS: readonly Plant[] = PLANTS.filter((plant) => DEMO_PLANT_NAMES.includes(plant.name)).map((plant) => ({
  ...plant,
  entry: plant.entry.place === "clusters" ? demoEntryOf("clusters", "demo") : demoEntryOf(plant.entry.place, "demo-md"),
}));

// What a case waits for before it checks the page and plants, when the demo draws it late, bounded: past its bound the
// case fails, saying that it waited and for what. The demo draws the second mark of the activities of
// `freelens-capi-mp`, Remediating Blocked, from about four minutes after the project is up (TRY-IT.md, part 1), and the
// session reaches the plant of its first case about a minute and a quarter after the project is up when the caches of
// the job are warm (1.3 minutes in the first run of the plants on the demo), so `PARTS_TOGETHER`, which needs a cell of
// two marks, has about two and a half minutes to wait for one. Its bound is five minutes: about twice that wait, ending
// a run six and a half minutes after the project is up, a mark more than half as late again as TRY-IT.md says. A longer
// bound would only put off the failure of a demo that never draws the mark, and the job holds an hour.
const DEMO_WAITS: Readonly<Record<string, { readonly what: string; readonly minutes: number }>> = {
  PARTS_TOGETHER: {
    what: "a row of the page of the Clusters to draw a cell with two marks, which freelens-capi-mp draws once its activities include Remediating Blocked, from about four minutes after the demo is up (TRY-IT.md, part 1)",
    minutes: 5,
  },
};

// Whether a row of the list of the page of the Clusters draws a cell with two marks, read in the frame, which changes
// nothing: the cells and the marks that the plant `PARTS_TOGETHER` of `plantOnRows` takes its second mark from.
function cellOfTwoMarksDrawn(): boolean {
  const cells = '[data-testid="capi-cluster-activities"], [data-testid="capi-cluster-condition"]';
  const marks =
    '[data-testid="capi-cluster-activity"], [data-testid="capi-cluster-health"], [data-testid="capi-cluster-stale"]';
  const drawn = (element: Element) => {
    const box = element.getBoundingClientRect();

    return box.width > 0 && box.height > 0;
  };
  const rows = [...(document.querySelector('[data-testid="capi-clusters-page"]')?.querySelectorAll(".TableRow") ?? [])];

  return rows.some((row) =>
    [...row.querySelectorAll(cells)].some((cell) => [...cell.querySelectorAll(marks)].filter(drawn).length >= 2),
  );
}

const demoPlanted = onDemo && !keyboardPlanted && DEMO_PLANTS.some((plant) => process.env[`TEST_PLANT_${plant.name}`]);
const demoPlantsProject = demoPlanted && (await appReady({ cluster: false })) ? await openDemo() : undefined;

describe.skipIf(demoPlantsProject === undefined)(
  "the plants of the walk of the pass on the demo cluster (SPEC-0007, Seen failing)",
  () => {
    let session: AppSession | undefined;
    let frame: Frame | undefined;
    let responses: ReturnType<typeof recordResponses> | undefined;
    // The themes that the two frames show, read once the cluster is open, as the cases of the definitions read them.
    let themes: string[] = [];

    function target(): WalkTarget {
      if (!session || !frame) throw new Error("The demo cluster is not open");
      return { session, frame, everyState: [DEMO_NAMESPACE], withNoCluster: DEMO_NAMESPACE, theme: themes[0] ?? "" };
    }

    beforeAll(async () => {
      session = await connectApp();
      await session.window.setViewportSize(VIEWPORT);
      responses = recordResponses(session.window);
      await installExtension(session);
      // The plants install no Kamaji extension, as the walk of the demo installs none (SPEC-0028, P17).
      await expectNoKamajiExtension(session);
      frame = await openKindCluster(session);
      themes = (
        await checkTheme([
          ["the root frame", session.window],
          ["the frame of the cluster", frame],
        ])
      ).map((theme) => theme.name ?? "");
    }, 300 * 1000);

    afterAll(async () => {
      // A planted error is what a case expects, so the end logs the errors and does not fail on them.
      const errors = await session?.stopCollecting().catch(() => [] as string[]);

      console.log(`the errors of the plants: ${JSON.stringify(errors ?? [])}`);
      responses?.stop();
      if (session) {
        await disconnectKindCluster(session).catch(() => undefined);
        await session.close();
      }
      demoPlantsProject?.close();
    }, 300 * 1000);

    for (const plant of DEMO_PLANTS) {
      it.runIf(process.env[`TEST_PLANT_${plant.name}`])(
        `plants ${plant.name} on the ${plant.entry.place} of the demo, and its check fails`,
        async () => {
          const walk = target();
          const check = async (root: Locator, since: number, errorsBefore: number) =>
            (
              await checkEntry(walk, plant.entry, root, {
                since,
                responses: (from) => responses?.responses(from) ?? [],
                width: VIEWPORT.width,
                errorsBefore,
              })
            ).problems;

          try {
            await walk.session.window.setViewportSize(VIEWPORT);

            const opened = Date.now();
            const errorsAtOpen = (await walk.session.errors()).length;
            const root = await openEntry(walk, plant.entry);
            const wait = DEMO_WAITS[plant.name];

            // What the demo draws late is waited for before the check on the page as it is, so that the check runs on
            // the page with the cell that the plant changes.
            if (wait !== undefined) {
              const waiting = Date.now();

              await until(wait.what, () => walk.frame.evaluate(cellOfTwoMarksDrawn), wait.minutes * 60 * 1000);
              console.log(`${plant.name}: waited ${Math.round((Date.now() - waiting) / 1000)} s for ${wait.what}`);
            }
            // First the page as it is: the check of the plant holds there, so that the plant alone makes it fail.
            const without = await check(root, opened, errorsAtOpen);

            console.log(`${plant.name}, before the plant: ${without.join("\n")}`);
            expect(
              without.filter((problem) => plant.words.test(problem)),
              `${plant.name}: the check fails on the page before the plant`,
            ).toEqual([]);

            const since = Date.now();
            const errorsBefore = (await walk.session.errors()).length;

            // The line broken on purpose, in words and as the code that broke it.
            console.log(`planted ${plant.name}: ${await plant.plant(walk.frame)}`);

            const problems = await check(root, since, errorsBefore);

            console.log(`${plant.name}, after the plant: ${problems.join("\n")}`);
            expect(problems.some((problem) => plant.words.test(problem))).toBe(true);
          } finally {
            // The undo, also when the check did not fail as it should: the size of the window, and the page loaded
            // again, with the helper that the sessions load a frame with.
            await walk.session.window.setViewportSize(VIEWPORT).catch(() => undefined);
            await reloadClusterFrame(walk.session, walk.frame).catch(() => undefined);
          }
        },
        // The time of a case, and the wait of the plant that has one.
        300 * 1000 + (DEMO_WAITS[plant.name]?.minutes ?? 0) * 60 * 1000,
      );
    }
  },
);
