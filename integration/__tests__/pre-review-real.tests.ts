/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The walk of the pass before a milestone review on the demo cluster, the cluster of the real project (SPEC-0007,
// "Tests", "With the real project"; P5 to P11), a session of the real tier:
//
// 1. It connects to the application, installs the checkout and opens the cluster by its name, with no error in either
//    process, and reads the theme of each frame, which it checks when the run names one (R4; F2).
// 2. Once for each Cluster of the demo, before the first entry that opens it, it waits for its health alone, read in its
//    row of the page of the Clusters, `freelens-capi-md` Healthy and `freelens-capi-mp` Degraded, for five minutes at
//    most, and says what it found, the health and the activities of the row, under "Measured" (P6; F12). A Cluster
//    that did not reach its health in that time is opened as it is: no check of the walk depends on its state.
// 3. For each place of the catalog on this cluster, a case, which opens its entries in their order, waits for their
//    parts, and makes the checks of P9 to P11 that apply to each, every reader counting what it read; follows every
//    reference of the details of both Clusters, of their panels and of the nodes that it opens (P10); and runs the
//    keyboard path on the entries that the catalog gives it, one of each place but the sidebar and the overview, whose
//    controls P11 does not name (P11). Under the command it also takes the screenshots of each entry and appends its
//    records, as the walk on the cluster of the definitions does (P12, P13).
// 4. Last, the check of "Safety": no request of the frames that is not a GET, to any group and on any path of the host
//    of the frame, but `POST /api/metrics` (`writesOfAnyGroup`).
//
// It writes nothing, through Freelens or through kubectl, and applies nothing: the demo is read as `pnpm demo:up` left
// it ("Safety"). It reaches the real project through the scripts, with `openRealProject`, as the sessions of the real
// tier do, and finds the cluster in the catalog by `TEST_KIND_CLUSTER_NAME`, `freelens-capi-management` in the job of
// the real project.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  CATALOG,
  DEMO_CLUSTERS,
  DEMO_NAMESPACE,
  entryName,
  nodeKindOf,
  nodePartsOf,
  placeEnds,
} from "../../e2e/scripts/pre-review-catalog.mts";
import { closingRecord } from "../../e2e/scripts/pre-review-report.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  EnvironmentFailure,
  expectNoKamajiExtension,
  installExtension,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import {
  checkEntry,
  checkKeyboard,
  followReferences,
  openEntry,
  photograph,
  readMarks,
  recordResponses,
  recordsFile,
  showEntries,
  writeRecord,
} from "./pre-review-walk";
import { requestLines } from "./request-checks";
import { checkTheme } from "./theme-shots";
import { writesOfAnyGroup } from "./tree-checks";
import { allRows, detailsOf, expandAll, treeOf } from "./tree-page";

import type { Frame } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { Entry, Place } from "../../e2e/scripts/pre-review-catalog.mts";
import type { AppSession } from "./extension-helpers";
import type { WalkTarget } from "./pre-review-walk";

// The size of the window of the walk, the base size of the screenshots of P12.
const VIEWPORT = { width: 1280, height: 900 };

// The limits of the walk fit in the step of the job of the real project, which gives the sessions of the real tier 4200
// seconds together (F7): its start 300, the health of both Clusters 2 times 240, its places 1600 and the case of every
// node 300, 2680 seconds at most, which leaves 1520 to the other sessions of the real tier, the four that took 86
// seconds in the run of `main` at `f4104c3` and the sessions of the control planes, of the ClusterClasses, of the
// providers, of the health checks, of the MachineDeployments, of the MachinePools and of the Machines on the real
// project.
// The health that the walk waits for, for each Cluster of the demo (P6; F12), and how long.
const SETTLED: Readonly<Record<string, string>> = { "demo-md": "Healthy", "demo-mp": "Degraded" };
const SETTLE_MILLISECONDS = 4 * 60 * 1000;

// The seconds that the places of the walk share, by their number of entries, each with what the places before it left
// (`placeEnds` of the catalog), less the 30 that the last entry may take, within which the walk opens no other: 1600
// since those of the IP addresses and of the runtime extensions of SPEC-0015, one on the page of each, 1500 since those
// of the health checks and of the drain rules of SPEC-0013, the page of each and the details of one check, 46.5 for
// each, one and a half times the most that any other place took, 1360 since those of the ClusterResourceSets of
// SPEC-0014, one on their page and one of their details, 1280 since those of
// the MachineDeployments and of the MachineSets of SPEC-0009, a page and the details of one object for each kind, 1080
// since those of the control planes of SPEC-0011 and of the providers of SPEC-0016, for each one on their page and one
// of their details, and 1020 since those of the MachinePools of SPEC-0010, whose first run took 290 seconds for the
// places, 168 of them the details of the 25 nodes, which took 209 at most before (SPEC-0007, "Notes and deviations"). A
// unit case holds one and a half times the most that each place took on the entries of the catalog, those of the
// ClusterClasses of SPEC-0012 among them, one on their page and one of their details, which took 7 seconds together at
// most in the first two runs, and gives each place that no run has measured yet, such as those of the
// health checks, of the ClusterResourceSets, of the MachineDeployments and of the IP addresses, the most that any other
// place took.
const PLACES_SECONDS = 1600;
const LAST_ENTRY_SECONDS = 30;
// The seconds of the case of every node of both trees, with a deadline of its own as a place has.
const EVERY_NODE_SECONDS = 5 * 60;

const entries: readonly Entry[] = CATALOG.filter((entry) => entry.cluster === "demo");
const places: readonly Place[] = [...new Set(entries.map((entry) => entry.place))];
const ends = placeEnds(entries, "by number", PLACES_SECONDS, LAST_ENTRY_SECONDS);

async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the walk of the demo: the cluster of the real project cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)("the walk of the pass on the demo cluster (SPEC-0007)", () => {
  const real = project as RealProjectSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  let responses: ReturnType<typeof recordResponses> | undefined;
  let theme = "";
  let driving: Promise<void> = Promise.resolve();
  // When the first place started, in milliseconds, later by each wait for the health of a Cluster: the ends of the places
  // count from it (`placeEnds`).
  let walkStarted: number | undefined;
  const walkSecond = () => Math.round((Date.now() - (walkStarted ?? Date.now())) / 1000);
  // The Clusters of the demo whose health the walk has waited for (P6).
  const settled = new Set<string>();
  // Under the command (P2, P13), as in the walk on the cluster of the definitions.
  const started = new Date().toISOString();
  const underCommand = recordsFile() !== undefined;
  let themeProblems: string[] = [];
  let environmentFailure: string | undefined;

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster of the real project is not open");
    return { session, frame };
  }

  function target(): WalkTarget {
    const { session, frame } = opened();

    return { session, frame, everyState: [DEMO_NAMESPACE], withNoCluster: DEMO_NAMESPACE, theme };
  }

  function recordChecks(entry: Entry, read: Record<string, number>, byRule: Record<string, string[]>): void {
    const where = entryName(entry);

    for (const rule of new Set([...Object.keys(read), ...Object.keys(byRule)])) {
      writeRecord({
        type: "check",
        entry: where,
        place: entry.place,
        rule,
        read: read[rule] ?? 0,
        problems: byRule[rule] ?? [],
      });
    }
    writeRecord({ type: "check", entry: where, place: entry.place, rule: "theme", read: 2, problems: themeProblems });
  }

  function recordNotRun(entry: Entry, reason: string, recorded: readonly string[] = []): void {
    for (const rule of ["errors", "requests", "parts", "theme", "writes", ...entry.rules]) {
      if (!recorded.includes(rule)) {
        writeRecord({ type: "not-run", entry: entryName(entry), place: entry.place, rule, reason });
      }
    }
  }

  // An entry that did not open, or a step of it that threw, writes a failed record of its own: its parts when it did not
  // open, else the rule of the step that threw; every check of it that was not recorded is not run (P14, P16).
  function recordThrown(entry: Entry, rule: string, recorded: readonly string[], problem: string): void {
    writeRecord({ type: "check", entry: entryName(entry), place: entry.place, rule, read: 0, problems: [problem] });
    recordNotRun(entry, "the entry did not open, or a step of it threw", [...recorded, rule]);
  }

  // Waits for the health of the Cluster of an entry of the demo, once in the walk, in its row of the page of the
  // Clusters, and says what it found, the health and the activities of its row (P6; F12).
  async function settle(entry: Entry): Promise<void> {
    // An entry of the demo as a whole, the sidebar or the page of the Clusters, waits for both Clusters (P6; F12).
    for (const state of entry.state in DEMO_CLUSTERS ? [entry.state] : Object.keys(DEMO_CLUSTERS)) {
      await settleCluster(state);
    }
  }

  async function settleCluster(state: string): Promise<void> {
    const address = DEMO_CLUSTERS[state];

    if (address === undefined || settled.has(state)) return;
    settled.add(state);

    const { frame } = opened();
    const row = frame
      .getByTestId("capi-clusters-page")
      .locator(".TableRow")
      .filter({ has: frame.locator(`[data-capi-cluster="${address}"]`) })
      .first();
    const health = async () => ((await row.getByTestId("capi-cluster-health").first().textContent()) ?? "").trim();
    const deadline = Date.now() + SETTLE_MILLISECONDS;

    await selectNamespaces(frame, [DEMO_NAMESPACE]);
    await openExtensionPage(frame, "clusters");
    while (Date.now() < deadline && (await health().catch(() => "")) !== SETTLED[state]) {
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }

    const found = await health().catch(() => "");
    // The texts of the cells of the row apart and whole, as a person reads them (P14).
    const text = await row
      .evaluate((element) =>
        [...element.children]
          .map((cell) => ((cell as HTMLElement).innerText ?? cell.textContent ?? "").replace(/\s+/g, " ").trim())
          .filter((each) => each !== "")
          .join(" | "),
      )
      .catch(() => "");
    const line = `${address}: health ${found || "not read"}${found === SETTLED[state] ? "" : `, not ${SETTLED[state]} after ${SETTLE_MILLISECONDS / 60000} minutes`}; its row: ${text}`;

    console.log(`measured: ${line}`);
    writeRecord({ type: "measured", text: line });
  }

  beforeAll(async () => {
    try {
      session = await connectApp();
      await session.window.setViewportSize(VIEWPORT);
      recorder = recordRequests(session.window);
      responses = recordResponses(session.window);
      await installExtension(session);
      // The walk installs no Kamaji extension, as on the cluster of the definitions.
      await expectNoKamajiExtension(session);
      frame = await openKindCluster(session);
      // The project has no metrics server, and the walk opens the Deployment of a provider in the host, whose details ask
      // for the metrics of its pods.
      session.expectNoMetrics(new URL(frame.url()).host);
      // The root entry of the sidebar and its groups expanded before the first screenshot, so that each shows the entry
      // of its page (P12; SPEC-0008, P10).
      await showEntries(frame);
    } catch (error) {
      // What keeps the walk from starting is a failure of its environment, which its closing line says (P16).
      environmentFailure = `the start of the walk: ${error instanceof Error ? error.message : String(error)}`;
      throw error;
    }
  }, 300 * 1000);

  afterAll(async () => {
    await driving;

    const failures: unknown[] = [];
    const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    recorder?.stop();
    responses?.stop();
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => real.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the walk failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    // The closing line, as on the cluster of the definitions: a failure of the environment when the end failed too.
    writeRecord(
      closingRecord(started, new Date().toISOString(), [
        ...(environmentFailure === undefined ? [] : [environmentFailure]),
        ...failed,
      ]),
    );
    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, 300 * 1000);

  it("connects, installs the checkout and opens the cluster, with no error, and reads the theme of both frames (1; R4; F2)", async () => {
    const { session, frame } = opened();
    const [root] = await checkTheme([
      ["the root frame", session.window],
      ["the frame of the cluster", frame],
    ]).catch((error: unknown) => {
      themeProblems = [error instanceof Error ? error.message : String(error)];
      environmentFailure = `the theme of the walk: ${themeProblems[0]}`;
      throw new EnvironmentFailure(environmentFailure);
    });

    theme = root?.name ?? "";
    expect(await session.errors()).toEqual([]);
  });

  for (const place of places) {
    const group = entries.filter((entry) => entry.place === place);
    const end = ends.get(place) ?? 0;

    it(
      `opens the entries of the place ${place}, ${group.length} of them, and checks each, before the second ${end} of the walk (2, 3; P6, P9 to P11)`,
      async ({ signal }) => {
        // Each Cluster waits for its health before the first entry of the place opens it, within its own five minutes,
        // which the walk does not count: its start moves by as much.
        walkStarted ??= Date.now();

        await driving;

        let ended = () => {};

        driving = new Promise<void>((resolve) => {
          ended = resolve;
        });
        try {
          const begun = Date.now();
          const problems: string[] = [];
          const measured: string[] = [];

          for (const [index, entry] of group.entries()) {
            const where = entryName(entry);

            if (environmentFailure !== undefined) {
              for (const left of group.slice(index)) {
                recordNotRun(left, `the environment failed: ${environmentFailure}`);
              }
              break;
            }
            if (signal.aborted || walkSecond() > end) {
              problems.push(
                ...group
                  .slice(index)
                  .map(
                    (left) =>
                      `${entryName(left)}: not opened, the place took ${Math.round((Date.now() - begun) / 1000)} s, and the walk is at its second ${walkSecond()}, past the ${end} of the place`,
                  ),
              );
              for (const left of group.slice(index)) recordNotRun(left, "the place reached its end");
              break;
            }
            const settling = Date.now();

            await settle(entry);
            walkStarted += Date.now() - settling;

            const since = Date.now();
            const errorsBefore = (await opened().session.errors()).length;
            // The rule of the step that runs, and the rules recorded, for an entry that throws.
            let running = "parts";
            let openedEntry = false;
            const recorded: string[] = [];

            try {
              const root = await openEntry(target(), entry);

              openedEntry = true;
              let overflow: { problems: string[]; measured: string[] } = { problems: [], measured: [] };

              if (underCommand) {
                const shots = await photograph(target(), entry);

                overflow = shots.overflow;
                if (shots.environment.length > 0) {
                  environmentFailure = shots.environment.join("; ");
                  problems.push(...shots.environment);
                  recordNotRun(entry, `the environment failed: ${environmentFailure}`);
                  continue;
                }
              }

              const checked = await checkEntry(target(), entry, root, {
                since,
                responses: (from) => responses?.responses(from) ?? [],
                width: VIEWPORT.width,
                errorsBefore,
              });

              problems.push(...checked.problems, ...overflow.problems);
              measured.push(...checked.measured, ...overflow.measured);
              recordChecks(entry, checked.read, {
                ...checked.byRule,
                overlap: [...(checked.byRule.overlap ?? []), ...overflow.problems],
              });
              recorded.push(
                ...new Set([...Object.keys(checked.read), ...Object.keys(checked.byRule), "overlap", "theme"]),
              );
              console.log(`${where}: read ${JSON.stringify(checked.read)}`);
              // The keyboard path changes what the page shows, so it runs after the checks that read it as it opened.
              if (entry.rules.includes("keyboard")) {
                running = "keyboard";

                const keyboard = await checkKeyboard(target(), entry);

                problems.push(...keyboard.problems);
                measured.push(...keyboard.measured);
                writeRecord({
                  type: "check",
                  entry: where,
                  place: entry.place,
                  rule: "keyboard",
                  read: keyboard.read,
                  problems: keyboard.problems,
                });
                recorded.push("keyboard");
              }
              if (entry.rules.includes("references")) {
                running = "references";

                const followed = await followReferences(target(), entry, (from) => responses?.responses(from) ?? []);
                const found = [
                  ...(followed.followed === 0 ? [`${where}: references: nothing read`] : []),
                  ...followed.problems,
                ];

                console.log(`${where}: ${followed.followed} references followed`);
                problems.push(...found);
                writeRecord({
                  type: "check",
                  entry: where,
                  place: entry.place,
                  rule: "references",
                  read: followed.followed,
                  problems: found,
                });
                recorded.push("references");
              }
            } catch (error) {
              const step =
                running !== "parts"
                  ? `the step ${running} threw`
                  : openedEntry
                    ? "its checks threw"
                    : "the entry did not open";
              const problem = `${where}: ${step}: ${error instanceof Error ? error.message : String(error)}`;

              problems.push(problem);
              // A failure of the environment that the harness raises ends the walk: nothing after it can be judged (P16).
              if (error instanceof EnvironmentFailure) {
                environmentFailure = error.message;
                recordNotRun(entry, `the environment failed: ${environmentFailure}`, recorded);
              } else recordThrown(entry, running, recorded, problem);
            }
          }
          for (const line of measured) {
            console.log(`measured: ${line}`);
            writeRecord({ type: "measured", text: line });
          }
          console.log(
            `the place ${place} took ${Math.round((Date.now() - begun) / 1000)} s, to the second ${walkSecond()} of its ${end}`,
          );
          writeRecord({
            type: "measured",
            text: `the place ${place} took ${Math.round((Date.now() - begun) / 1000)} s`,
          });
          expect(problems).toEqual([]);
        } finally {
          ended();
        }
      },
      // The wait for the health of the two Clusters comes on top of the end of the place.
      (end + LAST_ENTRY_SECONDS) * 1000 + 2 * SETTLE_MILLISECONDS,
    );
  }

  // Every node of both trees, checked (P7): the walk opens above one node of each kind, by its name, photographed;
  // here the details of every node that the tree draws with every node expanded, an object of Cluster API or of a
  // provider, each by the address of the tree that names it, with the checks of the details of a node but the
  // references, which the entries above follow, and the colors and the contrast where the details draw a mark. No
  // screenshot is taken.
  it(
    "opens the details of every node of both trees of the demo and checks each (3; P7, P9, P10)",
    async ({ signal }) => {
      await driving;

      let ended = () => {};

      // One case drives the frame at a time, as the places do: the end of the walk waits for it (P6).
      driving = new Promise<void>((resolve) => {
        ended = resolve;
      });

      const problems: string[] = [];
      const begun = Date.now();
      let checkedNodes = 0;

      try {
        for (const state of Object.keys(DEMO_CLUSTERS)) {
          const base = entries.find((entry) => entry.place === "node-details" && entry.state === state);
          const tree = entries.find(
            (entry) => entry.place === "cluster-tree" && entry.state === state && entry.shots[0]?.part === "expanded",
          );

          if (base === undefined || tree === undefined || environmentFailure !== undefined) continue;
          await settle(base);
          await openEntry(target(), tree);
          await expandAll(treeOf(opened().frame));

          // The rows of objects, by their ids, `<group>/<kind>/<name>`: not the rows of a kind or of an entry of a set.
          const ids = (await allRows(treeOf(opened().frame)))
            .map((row) => row.id)
            .filter((id) => !id.includes(":") && id.split("/").length >= 3);

          for (const [index, id] of ids.entries()) {
            // A deadline of its own, as a place has, a moment before the limit of the case, and the walk ends on a
            // failure of the environment (P16).
            if (environmentFailure !== undefined) break;
            if (signal.aborted || Date.now() > begun + (EVERY_NODE_SECONDS - LAST_ENTRY_SECONDS) * 1000) {
              problems.push(
                `${state}: ${ids.length - index} nodes not opened, the case took ${Math.round((Date.now() - begun) / 1000)} s of its ${EVERY_NODE_SECONDS}`,
              );
              break;
            }

            const node: Entry = {
              ...base,
              way: { page: "cluster-tree", cluster: DEMO_CLUSTERS[state], details: id },
              steps: [],
              // The parts of the details of a node of its kind, the view of a Cluster for the node of the Cluster.
              parts: nodePartsOf(nodeKindOf(id)),
              // A part that names the node in the problems of its checks and in its records, with no screenshot.
              shots: [{ part: id, widths: [] }],
              rules: base.rules.filter((rule) => !["references", "keyboard", "colors", "contrast"].includes(rule)),
            };
            const since = Date.now();
            const errorsBefore = (await opened().session.errors()).length;

            try {
              const root = await openEntry(target(), node);
              const marked = (await readMarks(detailsOf(opened().frame))).length > 0;
              const checked = await checkEntry(
                target(),
                marked ? { ...node, rules: [...node.rules, "colors", "contrast"] } : node,
                root,
                {
                  since,
                  responses: (from) => responses?.responses(from) ?? [],
                  width: VIEWPORT.width,
                  errorsBefore,
                },
              );

              checkedNodes++;
              problems.push(...checked.problems);
              recordChecks(node, checked.read, checked.byRule);
            } catch (error) {
              const problem = `${state} ${id}: the details did not open: ${error instanceof Error ? error.message : error}`;

              problems.push(problem);
              if (error instanceof EnvironmentFailure) environmentFailure = error.message;
              else recordThrown(node, "parts", [], problem);
            }
          }
        }
        console.log(`the details of ${checkedNodes} nodes of the trees of the demo checked`);
        writeRecord({
          type: "measured",
          text: `the details of ${checkedNodes} nodes of the trees of the demo checked in ${Math.round((Date.now() - begun) / 1000)} s`,
        });
        if (environmentFailure === undefined) expect(checkedNodes).toBeGreaterThan(0);
        expect(problems).toEqual([]);
      } finally {
        ended();
      }
    },
    EVERY_NODE_SECONDS * 1000,
  );

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (4; Safety)", async () => {
    await driving;

    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);
    const found = writes.length === 0 ? [] : [`The frames sent requests other than a GET:\n${requestLines(writes)}`];

    console.log(`the check of Safety read ${requests.length} requests`);
    for (const entry of entries) {
      writeRecord({
        type: "check",
        entry: entryName(entry),
        place: entry.place,
        rule: "writes",
        read: requests.length,
        problems: found,
      });
    }
    expect(requests.length).toBeGreaterThan(0);
    expect(found).toEqual([]);
  });
});
