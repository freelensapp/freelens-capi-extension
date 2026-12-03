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
// 3. The resize of a column, the screenshots and the sizes run under the command of the pass alone, which the second
//    pull request of SPEC-0007 brings: in the suite of a pull request the walk takes none, in the theme of its profile,
//    at 1280 by 900 (P4, P10, P12).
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
import { CATALOG } from "../../e2e/scripts/pre-review-catalog.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  installExtension,
  openKindCluster,
  recordRequests,
} from "./extension-helpers";
import { checkEntry, followReferences, leaveEntry, openEntry, recordResponses } from "./pre-review-walk";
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

// The limits of the places fit the step of the tests of the integration workflow together (P4; F7): the step has 1500
// seconds, the sessions before and after the walk took 654 of them in the first run of this pull request, and the walk
// 120, so the places share 13 minutes, which leaves room for the start and the end of the walk. Each place has a minute,
// and a share of the rest by its number of entries.
const PLACES_SECONDS = 13 * 60;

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
    before = versionsOfFixtures();
    withNoCluster = namespaceWithNoCluster();
    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    responses = recordResponses(session.window);
    await installExtension(session);
    // The walk installs no Kamaji extension: the row Tenant is the text of an extension not enabled (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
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

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, 300 * 1000);

  it("connects, installs the checkout and opens the cluster, with no error, and reads the theme of both frames (1; R4; F2)", async () => {
    const { session, frame } = opened();
    const [root] = await checkTheme([
      ["the root frame", session.window],
      ["the frame of the cluster", frame],
    ]);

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
          const started = Date.now();
          const problems: string[] = [];
          const measured: string[] = [];

          if (group.some((entry) => entry.window)) {
            const minutes = minutesSinceApply();

            if (!(minutes + slowest / 60000 <= WINDOW_MINUTES)) {
              throw new Error(
                `The fixtures are past their window: applied ${Math.round(minutes)} minutes ago, and the slowest group took ${Math.round(slowest / 1000)} s, where the marks hold for ${WINDOW_MINUTES} minutes after the apply. Apply them again with pnpm e2e:fixtures:up all`,
              );
            }
          }
          for (const [index, entry] of group.entries()) {
            const where = `${entry.place} ${entry.state}`;

            // A place that reached its limit, or the time after which its last entry would pass it, stops driving the
            // frame, and names every entry that it did not open.
            if (signal.aborted || Date.now() > deadline) {
              problems.push(
                ...group
                  .slice(index)
                  .map(
                    (left) =>
                      `${left.place} ${left.state}: not opened, the place took ${Math.round((Date.now() - started) / 1000)} s of its ${limit}`,
                  ),
              );
              break;
            }

            const since = Date.now();
            const errorsBefore = (await opened().session.errors()).length;

            try {
              const root = await openEntry(target(), entry);
              const checked = await checkEntry(target(), entry, root, {
                since,
                responses: (from) => responses?.responses(from) ?? [],
                width: VIEWPORT.width,
                errorsBefore,
              });

              problems.push(...checked.problems);
              measured.push(...checked.measured);
              console.log(`${where}: read ${JSON.stringify(checked.read)}`);
              if (entry.rules.includes("references")) {
                const followed = await followReferences(target(), entry, (from) => responses?.responses(from) ?? []);

                console.log(`${where}: ${followed.followed} references followed`);
                if (followed.followed === 0) problems.push(`${where}: references: nothing read`);
                problems.push(...followed.problems);
              }
            } catch (error) {
              problems.push(
                `${where}: the entry did not open: ${error instanceof Error ? error.message : String(error)}`,
              );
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
          for (const line of measured) console.log(`measured: ${line}`);
          console.log(`the place ${place} took ${Math.round((Date.now() - started) / 1000)} s of its ${limit}`);
          slowest = Math.max(slowest, Date.now() - started);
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
    expect(requests.length).toBeGreaterThan(0);
    expect(after.size).toBeGreaterThan(0);
    expect([
      ...(writes.length === 0 ? [] : [`The frames sent requests other than a GET:\n${requestLines(writes)}`]),
      ...(changed.length === 0 ? [] : [`Objects of the fixtures changed their version:\n${changed.join("\n")}`]),
    ]).toEqual([]);
  });
});
