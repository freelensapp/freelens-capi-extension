/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The walk of the pass before a milestone review on the cluster of the definitions, with the fixtures of every state
// (SPEC-0007, "Tests", "In Freelens, on the definitions and the fixtures"; P5 to P11):
//
// 1. It connects to the application, installs the checkout and opens the cluster by its name, with no error in either
//    process, and reads the theme of each frame, which it checks when the run names one (R4; F2).
// 2. For each place of the catalog on this cluster, a case, which opens its entries in their order: before a group of
//    entries that depends on the window of the fixtures, it reads when the Clusters of the fixtures were created and
//    fails, naming the window, when the group cannot end inside it (P6); then, for each entry, it opens the entry,
//    waits for its parts, and makes the checks of P9 to P11 that apply to it, every reader counting what it read. A
//    failed check is recorded with what was expected and what was found, the walk goes on to the next entry, and the
//    case fails at its end with every problem. It asserts the value of no mark: those belong to the sessions of the
//    views.
// 3. The resize of a column, the screenshots and the sizes run under the command of the pass alone, `pnpm pre-review`,
//    with the records of the walk: in the integration workflow, whose full scope runs the walk (SPEC-0007, "Notes and
//    deviations"), it takes none, in the theme of its profile, at 1280 by 900 (P4, P10, P12, P13).
// 4. Last, the check of "Safety": no request of the frames that is not a GET, to any group and on any path of the host
//    of the frame, but `POST /api/metrics` (`writesOfAnyGroup`), and every object of the fixtures at the version that
//    it had before the walk.
//
// It writes nothing, through Freelens or through kubectl: every read of the cluster goes through the scripts, with
// `openDefinitions`, which check the target before every request ("Safety"). Its planted cases are in a session of
// their own, `pre-review-plants.tests.ts` ("Seen failing").

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openDefinitions } from "../../e2e/scripts/commands.mts";
import { fixtureResourcesOn } from "../../e2e/scripts/fixtures.mts";
import { CATALOG, entryName } from "../../e2e/scripts/pre-review-catalog.mts";
import { closingRecord } from "../../e2e/scripts/pre-review-report.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  EnvironmentFailure,
  expectNoKamajiExtension,
  installExtension,
  openKindCluster,
  recordRequests,
} from "./extension-helpers";
import {
  checkEntry,
  checkResize,
  expandRootEntry,
  followReferences,
  leaveEntry,
  openEntry,
  photograph,
  recordResponses,
  recordsFile,
  userDataOf,
  writeRecord,
} from "./pre-review-walk";
import { requestLines } from "./request-checks";
import { checkTheme } from "./theme-shots";
import { writesOfAnyGroup } from "./tree-checks";

import type { Frame } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { Entry, Place } from "../../e2e/scripts/pre-review-catalog.mts";
import type { AppSession } from "./extension-helpers";
import type { WalkTarget } from "./pre-review-walk";

// The size of the window of the walk, the base size of the screenshots of P12, which the sessions of the tree give it.
const VIEWPORT = { width: 1280, height: 900 };

// The minutes after the apply of the fixtures within which the marks of a state in flight hold (P6; R9).
const WINDOW_MINUTES = 25;

// The limits of the places fit the step of the tests of the integration workflow together (P4; F7), in its full
// scope, the one that runs the walk. The step has 1500 seconds, which is also the window of the marks of the
// fixtures, so it cannot grow. It took 931 of them in CI before the Machines of SPEC-0008, 206 of them the places of
// the walk, and 890 on a workstation with the cases and the entries of the Machines, 243 of them the places and 311
// the cases of the restricted session. The places share 15 minutes, each a minute and a share of the rest by its
// number of entries, eight places and 117 entries since the set `rollout-states`, the three sets of a control plane,
// the six of a managed topology and the one of the IP addresses added their details and their trees, two entries each
// (SPEC-0009, P14; SPEC-0011, P16; SPEC-0012, P15; SPEC-0015, P15). Two runs in CI measured 103 of them, before the
// six and the one of the IP addresses, in December 2026, 242 seconds for the eight places together and 334: the page
// of the Clusters 70 s, where they took 15 and 23; the details of a Cluster 196, 40 and 66; the panel 77, 17 and 29;
// the tree 214, 84 and 98; the details of a node 92, 11 and 17; the overview 74, 23 and 27; the page of the Machines
// 74, 36 and 47; the details of a Machine 99, 16 and 27: each limit more than one and a half times the slower, until
// a run with the 117 is measured, whose seconds this comment then records (SPEC-0011, SPEC-0012 and SPEC-0015, "Notes
// and deviations"). The step took 521 and 746 seconds in them. With 900 seconds for the places, the sessions before
// and after the walk must end within 600, which those of the step no longer did together, 725 in CI before the cases
// 16 to 19 of the restricted session: that session, the longest of them, runs in a step of its own of the workflow,
// which leaves it out of this one, and the session of the Machines in another (SPEC-0008, "Notes and deviations";
// docs/development/TESTING.md, "Continuous integration").
const PLACES_SECONDS = 15 * 60;

// The seconds that one entry may still take once its place stops opening entries: the longest wait of the readers of
// an entry is a minute, and the first run opened and checked an entry in 6 seconds at most.
const LAST_ENTRY_SECONDS = 30;

const states = statesOf(["all"]);
const everyState = states.map((state) => state.namespace);
const healthy = states.find((state) => state.name === "healthy")?.namespace ?? "freelens-capi-healthy";
const entries: readonly Entry[] = CATALOG.filter((entry) => entry.cluster === "definitions");
const places: readonly Place[] = [...new Set(entries.map((entry) => entry.place))];

// The limit of a place, in seconds: a minute, and its share of the rest by its number of entries.
function limitOf(group: readonly Entry[]): number {
  return 60 + Math.floor(((PLACES_SECONDS - 60 * places.length) * group.length) / entries.length);
}

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the walk: the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true, namespace: healthy })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the walk of the pass on the cluster of the definitions (SPEC-0007)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  let responses: ReturnType<typeof recordResponses> | undefined;
  let before: Map<string, string> | undefined;
  let withNoCluster = "default";
  let theme = "";
  // The longest that a group of entries took so far, in milliseconds (P6).
  let slowest = 0;
  // The loop of the place that drives the frame, until it ends: a case that reaches its limit fails, and its loop opens
  // no entry after it, but ends the one in flight, so the next case, and the end, start once it has ended.
  let driving: Promise<void> = Promise.resolve();
  // Under the command (P2, P13): when the walk started, the problems of the case of the theme, which every entry records
  // as its check of the theme, and the failure of the environment after which the walk ends (P16).
  const started = new Date().toISOString();
  const underCommand = recordsFile() !== undefined;
  let themeProblems: string[] = [];
  let environmentFailure: string | undefined;

  // Records each check of P9 and each rule of an entry under the command, with what its reader read and its problems.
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

  // Records every check of an entry that was not opened, with its reason (P14, P16).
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

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  function target(): WalkTarget {
    const { session, frame } = opened();

    return { session, frame, everyState, withNoCluster, theme };
  }

  // The version of every object of the fixtures, by kind, namespace and name, as the session of the tree reads them.
  function versionsOfFixtures(): Map<string, string> {
    const listed = cluster.kubectl([
      "get",
      fixtureResourcesOn("definitions").join(","),
      "--all-namespaces",
      "--output",
      'jsonpath={range .items[*]}{.kind}{"\\t"}{.metadata.namespace}{"\\t"}{.metadata.name}{"\\t"}{.metadata.resourceVersion}{"\\n"}{end}',
    ]);

    return new Map(
      listed
        .split("\n")
        .filter((line) => line.length > 0)
        .map((line) => line.split("\t"))
        .filter(([, namespace]) => everyState.includes(namespace ?? ""))
        .map(([kind, namespace, name, version]) => [`${kind}/${namespace}/${name}`, version ?? ""]),
    );
  }

  // The states of the fixtures whose namespace holds one of their objects, from the versions read before the walk.
  function statesFound(versions: ReadonlyMap<string, string>): string[] {
    const namespaces = new Set([...versions.keys()].map((key) => key.split("/")[1]));

    return states.filter((state) => namespaces.has(state.namespace)).map((state) => state.name);
  }

  // The minutes since the Clusters of the fixtures were created, which their apply moved to its moment (R9).
  function minutesSinceApply(): number {
    const created = Date.parse(
      cluster.kubectl([
        "get",
        "clusters.v1beta2.cluster.x-k8s.io",
        healthy,
        "--namespace",
        healthy,
        "--output",
        "jsonpath={.metadata.creationTimestamp}",
      ]),
    );

    return (Date.now() - created) / 60000;
  }

  // A namespace that holds no Cluster, read on the cluster: `default` when it holds none (P7).
  function namespaceWithNoCluster(): string {
    const all = cluster
      .kubectl(["get", "namespaces", "--output", "jsonpath={.items[*].metadata.name}"])
      .split(/\s+/)
      .filter((name) => name.length > 0);
    const holding = new Set(
      cluster
        .kubectl([
          "get",
          "clusters.v1beta2.cluster.x-k8s.io",
          "--all-namespaces",
          "--output",
          "jsonpath={.items[*].metadata.namespace}",
        ])
        .split(/\s+/),
    );
    const free = all.filter((name) => !holding.has(name));

    if (free.length === 0) throw new Error("No namespace of the cluster holds no Cluster");
    return free.includes("default") ? "default" : free[0];
  }

  beforeAll(async () => {
    try {
      before = versionsOfFixtures();
      // The states whose namespaces hold objects of the fixtures, which the head of the report names for a walk of either
      // form, also when a step outside the command applied them (P14).
      writeRecord({ type: "found", states: statesFound(before) });
      withNoCluster = namespaceWithNoCluster();
      session = await connectApp();
      await session.window.setViewportSize(VIEWPORT);
      recorder = recordRequests(session.window);
      responses = recordResponses(session.window);
      await installExtension(session);
      // The walk installs no Kamaji extension: the row Tenant is the text of an extension not enabled (SPEC-0028, P17).
      await expectNoKamajiExtension(session);
      frame = await openKindCluster(session);
      // The root entry of the sidebar expanded before the first screenshot, so that each shows its active child (P12).
      await expandRootEntry(frame);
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
    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the walk failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    // The closing line of the records, under the command: how the walk ended, a failure of its environment when its
    // end failed too, after the end, so that the report never reads a walk whose end failed as one that ended (P13,
    // P16).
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
    // A theme that is not the one of the walk is a failure of the environment, after which the walk ends (R4; P16).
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
    const limit = limitOf(group);

    it(
      `opens the entries of the place ${place}, ${group.length} of them, and checks each, within ${limit} s (2; P6, P9 to P11)`,
      async ({ signal }) => {
        // The loop opens no entry after this, so that the entry in flight ends within the limit of the place, which
        // Vitest counts from the start of the case, the wait for the loop before it included.
        const deadline = Date.now() + (limit - LAST_ENTRY_SECONDS) * 1000;

        await driving;

        let ended = () => {};

        driving = new Promise<void>((resolve) => {
          ended = resolve;
        });
        try {
          const begun = Date.now();
          const problems: string[] = [];
          const measured: string[] = [];

          // After a failure of the environment the walk ends, and records every entry that it did not open (P16).
          if (environmentFailure !== undefined) {
            for (const entry of group) recordNotRun(entry, `the environment failed: ${environmentFailure}`);
            return;
          }
          if (group.some((entry) => entry.window)) {
            const minutes = minutesSinceApply();

            // Under the command, a group that would be opened past the window of the fixtures is not run (P6).
            if (underCommand && !(minutes + slowest / 60000 <= WINDOW_MINUTES)) {
              for (const entry of group) recordNotRun(entry, "past the window of the fixtures");
              return;
            }
            if (!(minutes + slowest / 60000 <= WINDOW_MINUTES)) {
              throw new Error(
                `The fixtures are past their window: applied ${Math.round(minutes)} minutes ago, and the slowest group took ${Math.round(slowest / 1000)} s, where the marks hold for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
              );
            }
          }
          for (const [index, entry] of group.entries()) {
            const where = `${entry.place} ${entry.state}`;

            // After a failure of the environment the walk opens no entry, and records each that it did not open (P16).
            if (environmentFailure !== undefined) {
              for (const left of group.slice(index))
                recordNotRun(left, `the environment failed: ${environmentFailure}`);
              break;
            }
            // A place that reached its limit, or the time after which its last entry would pass it, stops driving the
            // frame, and names every entry that it did not open.
            if (signal.aborted || Date.now() > deadline) {
              problems.push(
                ...group
                  .slice(index)
                  .map(
                    (left) =>
                      `${left.place} ${left.state}: not opened, the place took ${Math.round((Date.now() - begun) / 1000)} s of its ${limit}`,
                  ),
              );
              for (const left of group.slice(index)) recordNotRun(left, "the place reached its limit");
              break;
            }

            const since = Date.now();
            const errorsBefore = (await opened().session.errors()).length;
            // The rule of the step that runs, and the rules recorded, for an entry that throws.
            let running = "parts";
            let openedEntry = false;
            const recorded: string[] = [];

            try {
              const root = await openEntry(target(), entry);

              openedEntry = true;

              // Under the command, the screenshots of the entry, before any check changes what the page shows (P12),
              // with the overflow at the other sizes that the walk takes.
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
                  entry: entryName(entry),
                  place: entry.place,
                  rule: "references",
                  read: followed.followed,
                  problems: found,
                });
                recorded.push("references");
              }
              // Under the command alone, the resize of a column, after the screenshots of its entry and its checks: a
              // width that is not given back, or a storage that is not {}, is a failure of the environment, and the walk
              // ends there (P10, P16).
              if (underCommand && entry.rules.includes("resize")) {
                running = "resize";

                const resized = await checkResize(target(), entry, {
                  userData: await userDataOf(opened().session.window),
                });

                problems.push(...resized.problems, ...resized.environment);
                writeRecord({
                  type: "check",
                  entry: entryName(entry),
                  place: entry.place,
                  rule: "resize",
                  read: resized.read,
                  problems: resized.problems,
                });
                recorded.push("resize");
                if (resized.environment.length > 0) environmentFailure = resized.environment.join("; ");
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
              // So does a throw of the resize after its drag, which can leave the list resized for the sessions after
              // the walk (P10).
              if (error instanceof EnvironmentFailure || running === "resize") {
                environmentFailure = error instanceof EnvironmentFailure ? error.message : problem;
                recordNotRun(entry, `the environment failed: ${environmentFailure}`, recorded);
              } else recordThrown(entry, running, recorded, problem);
            }
            // An entry that searches clears its search, which the host would give back to the next list.
            try {
              await leaveEntry(target(), entry);
            } catch (error) {
              problems.push(
                `${where}: its search was not cleared: ${error instanceof Error ? error.message : String(error)}`,
              );
            }
          }
          for (const line of measured) {
            console.log(`measured: ${line}`);
            writeRecord({ type: "measured", text: line });
          }
          console.log(`the place ${place} took ${Math.round((Date.now() - begun) / 1000)} s of its ${limit}`);
          writeRecord({
            type: "measured",
            text: `the place ${place} took ${Math.round((Date.now() - begun) / 1000)} s`,
          });
          slowest = Math.max(slowest, Date.now() - begun);
          expect(problems).toEqual([]);
        } finally {
          ended();
        }
      },
      limit * 1000,
    );
  }

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host, and leaves every object of the fixtures at its version (4; Safety)", async () => {
    await driving;

    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);
    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== version)
      .map(([key]) => key);

    console.log(`the check of Safety read ${requests.length} requests and ${after.size} objects`);
    // The check of the writes of P9 is one for the walk, which every entry records (P14).
    for (const entry of entries) {
      writeRecord({
        type: "check",
        entry: entryName(entry),
        place: entry.place,
        rule: "writes",
        read: requests.length,
        problems: [
          ...(writes.length === 0 ? [] : [`The frames sent requests other than a GET:\n${requestLines(writes)}`]),
          ...(changed.length === 0 ? [] : [`Objects of the fixtures changed their version:\n${changed.join("\n")}`]),
        ],
      });
    }
    expect(requests.length).toBeGreaterThan(0);
    expect(after.size).toBeGreaterThan(0);
    expect([
      ...(writes.length === 0 ? [] : [`The frames sent requests other than a GET:\n${requestLines(writes)}`]),
      ...(changed.length === 0 ? [] : [`Objects of the fixtures changed their version:\n${changed.join("\n")}`]),
    ]).toEqual([]);
  });
});
