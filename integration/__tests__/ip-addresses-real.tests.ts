/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the IP addresses and of the runtime extensions on the real project (SPEC-0015, P16), a session of the
// real tier, which the job of the real project of test-environment.yaml runs in Freelens dev on each release of the
// integration tests, and nothing else runs (SPEC-0004, P33). It opens the cluster of the real project, on which the scripts
// install the IPAM provider `in-cluster` and the test extension of Cluster API, makes in a namespace of its own, which
// holds no Cluster, the objects of `ip-addresses-real-checks.ts`, and compares the two pages with what kubectl, the tool of
// the project, reads through the scripts:
//
// 1. before any object is made kubectl lists no IPAddressClaim, no IPAddress and no ExtensionConfig in the whole cluster,
//    and each page says in the place of its rows that there is none, with no notice;
// 2. a pool of one address and a claim of it: the row and the details show the address that kubectl reads, and the pool
//    opens in the details of the host, from the row and with a link in the details. A second claim, which the provider took
//    and to which it has no address to give, waits, Provisioning; once the first is deleted, it gets the address and its
//    row follows, that of the first goes, and the frame was not loaded again;
// 3. an ExtensionConfig of the test extension is discovered: its row and its details show the handlers that kubectl reads,
//    their hooks, timeouts and failure policies, the one namespace that its selector takes, its endpoint with the Secret of
//    its CA, and the key of its setting, whose value is in nothing that the frame draws, tooltips included;
// 4. one whose service is not there: its discovery fails, and the message that the controller writes shows in the row and
//    in the details with its address cut (SPEC-0014, P12), its path in nothing that the frame draws. The case deletes it
//    at its end, whatever failed: one that still fails would end the core manager at its next start (fact 10);
// 5. the end, as a case: once the objects are deleted both pages are Empty again, and so they are with another namespace
//    selected once that of the session is gone;
// 6. the frame sent no request but a GET, to any group, but the one of the metrics of the host, none that reads a Secret or
//    a Service, and none that reads the kinds of the two pages at another version than theirs (`requestProblems`).
//
// Each case gathers what it finds wrong in one list, so that one run shows more than one problem, and reads both sides again
// until they agree: 2 minutes at most for the first address and for each discovery, 3 for the address that the second
// claim gets, and 1 for what the view shows of an object that is there.
//
// The planted runs, each a variable that makes one check fail, or those of one object, by the case that it fails:
//
// - 1: `TEST_PLANT_REAL_BEFORE` makes the pool, the second claim and the ExtensionConfig of the test extension before the
//   first look, which kubectl then lists and the two pages show; the case removes them at its end;
// - 2: `TEST_PLANT_REAL_CLAIM_ROW` and `TEST_PLANT_REAL_CLAIM_DETAILS` expect another address in the row of the first claim
//   and another gateway in its details; `TEST_PLANT_REAL_POOL` expects another pool in the details of the host and in the
//   link of the section Pool, and takes the details of the host for those of the row; `TEST_PLANT_REAL_WAITS` expects an
//   address in the row of the claim that waits; `TEST_PLANT_REAL_STAYS` looks for the second claim where the first, once
//   deleted, must be gone; `TEST_PLANT_REAL_RELOAD` loads the frame again before the second claim is read;
// - 3: `TEST_PLANT_REAL_EXTENSION_ROW` expects one handler less in the row; `TEST_PLANT_REAL_EXTENSION_DETAILS` expects one
//   more key of the settings; `TEST_PLANT_NEVER_SHOWN` draws the marker on the page, as a text and in a tooltip;
// - 4: `TEST_PLANT_REAL_MESSAGE` expects another message, in the row and in the details;
// - 5: `TEST_PLANT_REAL_LEFT` leaves the second claim, and with it the pool, before the first look at the empty pages; the
//   case still removes them after it;
// - 6: `TEST_PLANT_WRITE`, a label patched on the second claim from the frame, and `TEST_PLANT_SECRET_READ`, a list of the
//   Secrets of the namespace of the session, which holds none that matters; the frame sends both at the end of 2.
//   `TEST_PLANT_REAL_KINDS` asks for the lists of one kind more, which no view reads.
//
// It writes to the cluster of the real project alone, through the scripts, which check the target before every request: the
// namespace, the pool, the two claims and the two ExtensionConfigs, whose selector takes the namespace of the session alone,
// so that no hook runs for a Cluster of the project. The end of the session deletes them also when a case failed, the
// ExtensionConfigs first, then the claims, the pool and the namespace, since a pool stays while a claim has its address. A
// run that is killed leaves them, and the start of the next one removes them. It fails on any error that either process
// logs.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  extensionPageAddress,
  installExtension,
  navigateCluster,
  openKindCluster,
  recordRequests,
  reloadClusterFrame,
  selectNamespaces,
} from "./extension-helpers";
import { neverShownProblems, requestProblems } from "./ip-addresses-checks";
import {
  drawnIn,
  IP_ADDRESS_LIST,
  ipAddressCell,
  ipAddressDetailsOf,
  ipAddressDrawer,
  ipAddressRows,
  openIPAddressesPage,
  readIPAddressSections,
  tooltipsIn,
  unclaimedNotice,
} from "./ip-addresses-page";
import {
  discoveryProblems,
  FIRST_CLAIM,
  GONE_EXTENSION,
  goneExtension,
  REAL_EXTENSION,
  REAL_NAMESPACE,
  REAL_POOL,
  REAL_POOL_KIND,
  realClaim,
  realClaimProblems,
  realExtension,
  realExtensionProblems,
  realPool,
  SECOND_CLAIM,
  waitingClaimProblems,
} from "./ip-addresses-real-checks";
import { rowsOfList } from "./list-page";
import { requestsBetween } from "./request-checks";
import {
  EXTENSION_CONFIG_LIST,
  extensionConfigDetailsOf,
  extensionConfigRows,
  openRuntimeExtensionsPage,
  readExtensionConfigSections,
} from "./runtime-extensions-page";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession } from "./extension-helpers";
import type { ReadTooltips } from "./ip-addresses-page";
import type { ListKind } from "./list-page";

const viewTimeout = { timeout: 60 * 1000 };
// What the view shows of an object that kubectl reads.
const VIEW_MILLISECONDS = 60 * 1000;
// The first address of the pool, and a discovery, the copy of the CA before it included.
const CONTROLLER_MILLISECONDS = 2 * 60 * 1000;
// The address that the second claim gets, from the deletion of the first.
const SECOND_ADDRESS_MILLISECONDS = 3 * 60 * 1000;

// The namespace of the workload clusters, which is there before the session and after it.
const OTHER_NAMESPACE = "default";

// The kinds that the scripts read and write, each at the version that the views read, and the pool at that of its release.
const CLAIMS = "ipaddressclaims.v1beta2.ipam.cluster.x-k8s.io";
const ADDRESSES = "ipaddresses.v1beta2.ipam.cluster.x-k8s.io";
const POOLS = "inclusterippools.v1alpha2.ipam.cluster.x-k8s.io";
const EXTENSIONS = "extensionconfigs.v1beta2.runtime.cluster.x-k8s.io";

// The label that the planted write gives the second claim from the frame.
const PLANTED_LABEL = "freelens-capi-planted";

const wordsOf = (error: unknown) => (error instanceof Error ? error.message : String(error));
const addressOf = (name: string) => `${REAL_NAMESPACE}/${name}`;

// Reads again until a check finds nothing wrong, within a limit: what it found last, nothing once it holds.
async function settled(limit: number, read: () => Promise<string[]>): Promise<string[]> {
  const deadline = Date.now() + limit;

  for (;;) {
    const problems = await read();

    if (problems.length === 0 || Date.now() >= deadline) return problems;
    await new Promise((resolve) => setTimeout(resolve, 2000));
  }
}

// The real project through the scripts; outside CI the session skips with a warning when it is not up, in CI it fails
// instead.
async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the real project: it cannot be reached through the scripts: ${wordsOf(error)}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)(
  "the IP addresses and the runtime extensions of the real project, against kubectl",
  () => {
    const real = project as RealProjectSession;
    let session: AppSession | undefined;
    let frame: Frame | undefined;
    let recorder: ReturnType<typeof recordRequests> | undefined;
    // The moment from which the frame shows a page of the extension: the host may show before it the page that it restored
    // as the cluster opened, whose requests are its own.
    let from = Number.POSITIVE_INFINITY;

    function opened(): { session: AppSession; frame: Frame } {
      if (!session || !frame) throw new Error("The cluster of the real project is not open");
      return { session, frame };
    }

    // An object as kubectl reads it; undefined for one that is not there.
    function objectOf(kind: string, name: string, namespaced = true): KubeObject | undefined {
      const read = real.kubectl([
        ...["get", kind, name, "--ignore-not-found", "--output", "json"],
        ...(namespaced ? ["--namespace", REAL_NAMESPACE] : []),
      ]);

      return read.trim() === "" ? undefined : (JSON.parse(read) as KubeObject);
    }

    // The objects of a kind of the whole cluster, by the names that kubectl prints.
    function namesOf(kind: string, scope: readonly string[]): string[] {
      return real
        .kubectl(["get", kind, ...scope, "--output", "name"])
        .split("\n")
        .filter((line) => line.trim() !== "");
    }

    // Deletes objects by their names, those that are there, and waits until they are gone.
    function remove(
      kind: string,
      names: readonly string[],
      scope: readonly string[] = ["--namespace", REAL_NAMESPACE],
    ) {
      real.kubectl(["delete", kind, ...names, ...scope, "--ignore-not-found", "--timeout", "60s"]);
    }

    // Everything that the session makes, in the order in which it can go: the ExtensionConfigs first, since one that fails
    // would end the core manager at its next start (fact 10); the pool once no claim has its address; then the namespace.
    const removals: readonly (() => void)[] = [
      () => remove(EXTENSIONS, [GONE_EXTENSION, REAL_EXTENSION], []),
      () => remove(CLAIMS, [FIRST_CLAIM, SECOND_CLAIM]),
      () => remove(POOLS, [REAL_POOL]),
      () => remove("namespaces", [REAL_NAMESPACE], []),
    ];

    // What a claim must show, from the claim and the address that it names in kubectl.
    function claimAndAddress(name: string): { claim: KubeObject; address: KubeObject | undefined } | undefined {
      const claim = objectOf(CLAIMS, name);
      const named = (claim?.status as { addressRef?: { name?: string } } | undefined)?.addressRef?.name;

      return claim === undefined
        ? undefined
        : { claim, address: named === undefined ? undefined : objectOf(ADDRESSES, named) };
    }

    // A claim that has its address, in its row, and in its details when a view of them is given.
    async function servedProblems(
      page: Locator,
      name: string,
      planted: Readonly<Record<string, unknown>> = {},
      details?: Locator,
    ): Promise<string[]> {
      const read = claimAndAddress(name);

      if (read?.address === undefined) return [`kubectl reads no address of ${name}`];

      const { claim, address } = read;

      return realClaimProblems(
        claim,
        { ...address, spec: { ...address.spec, ...planted } },
        {
          row: (await ipAddressRows(page)).find((row) => row.name === name),
          details: details === undefined ? undefined : await readIPAddressSections(details, `the details of ${name}`),
        },
      );
    }

    // What the frame draws now that no view may show, in a text or in an attribute, and what the tooltips of a view hold,
    // which the host draws under the pointer alone. A view with no tooltip would let the second pass on nothing.
    async function markerProblems(what: string, view: Locator): Promise<string[]> {
      const { frame, session } = opened();
      let read: ReadTooltips = { targets: 0, tooltips: [] };

      await session.window.mouse.move(5, 5);
      await until(
        "the tooltip of the hover before to go",
        async () => (await frame.locator('[role="tooltip"]').count()) === 0,
      );
      await until(`every tooltip of ${what} to be drawn`, async () => {
        read = await view.evaluate(tooltipsIn);
        return read.tooltips.length >= read.targets;
      });
      return [
        ...neverShownProblems(what, await frame.locator("body").evaluate(drawnIn)),
        ...neverShownProblems(`a tooltip of ${what}`, read.tooltips.join("\n")),
        ...(read.targets === 0 ? [`${what} gave no tooltip to read`] : []),
      ];
    }

    // The planted run of `markerProblems`: a text on the page, and an element whose tooltip is drawn as the host draws one,
    // each with the marker; and how to take them back.
    async function plantMarker(page: Locator): Promise<() => Promise<void>> {
      await page.evaluate((element) => {
        const target = document.createElement("span");
        const tooltip = document.createElement("div");

        target.id = "tooltip_target_planted";
        target.textContent = "never-shown-planted-text";
        tooltip.setAttribute("role", "tooltip");
        tooltip.textContent = "never-shown-planted-tooltip";
        target.addEventListener("mouseenter", () => document.body.append(tooltip));
        target.addEventListener("mouseleave", () => tooltip.remove());
        element.append(target);
      });
      return () => page.evaluate(() => document.getElementById("tooltip_target_planted")?.remove());
    }

    // An ExtensionConfig, made by the scripts, once its discovery ended with a status: its row, then its details beside the
    // row, against what kubectl reads, and nothing that no view may show in either.
    async function extensionProblems(
      extension: KubeObject,
      status: "True" | "False",
      planted: {
        readonly row?: boolean;
        readonly details?: boolean;
        readonly message?: boolean;
        readonly marker?: boolean;
      },
    ): Promise<string[]> {
      const { frame } = opened();
      const { name } = extension.metadata;
      const page = await openRuntimeExtensionsPage(frame);

      real.apply(JSON.stringify(extension));

      // The object of kubectl, changed by the planted runs in what the check expects of it.
      const read = (which: "row" | "details"): KubeObject | undefined => {
        const object = objectOf(EXTENSIONS, name, false);

        if (object === undefined) return undefined;

        const own = object.status as
          | { handlers?: unknown[]; conditions?: { type: string; message?: string }[] }
          | undefined;

        return {
          ...object,
          spec: {
            ...object.spec,
            ...(planted.details && which === "details"
              ? { settings: { ...(object.spec?.settings as object | undefined), planted: "" } }
              : {}),
          },
          status: {
            ...own,
            ...(planted.row && which === "row" ? { handlers: own?.handlers?.slice(1) } : {}),
            ...(planted.message
              ? {
                  conditions: own?.conditions?.map((condition) =>
                    condition.type === "Discovered"
                      ? { ...condition, message: `${condition.message}, planted` }
                      : condition,
                  ),
                }
              : {}),
          },
        };
      };
      const compared = async (which: "row" | "details", details?: Locator): Promise<string[]> => {
        const object = read(which);

        if (object === undefined) return [`kubectl reads no ExtensionConfig ${name}`];

        const discovery = discoveryProblems(object, status);

        // The view is read once the discovery ended: before it there is nothing to compare.
        if (discovery.length > 0) return discovery;
        return realExtensionProblems(object, {
          row: (await extensionConfigRows(page)).find((row) => row.name === name),
          details:
            details === undefined ? undefined : await readExtensionConfigSections(details, `the details of ${name}`),
        });
      };
      const problems = await settled(CONTROLLER_MILLISECONDS, () => compared("row"));
      const takeBack = planted.marker ? await plantMarker(page) : undefined;

      problems.push(...(await markerProblems(`the page with ${name}`, page)));
      await takeBack?.();
      await openRuntimeExtensionsPage(frame, name);

      const view = await extensionConfigDetailsOf(frame, name);

      problems.push(...(await settled(VIEW_MILLISECONDS, () => compared("details", view))));
      problems.push(...(await markerProblems(`the details of ${name}`, view)));
      console.log(
        `${name}: ${discoveryProblems(read("row") ?? extension, status).join("; ") || `Discovered ${status}`}`,
      );
      return problems;
    }

    // What the two pages show that is not their Empty state, with no notice.
    async function emptyProblems(when: string): Promise<string[]> {
      const { frame } = opened();
      const pages: readonly [ListKind, string, () => Promise<Locator>][] = [
        [IP_ADDRESS_LIST, "No IPAddressClaims in the selected namespaces", () => openIPAddressesPage(frame)],
        [EXTENSION_CONFIG_LIST, "No ExtensionConfigs in this cluster", () => openRuntimeExtensionsPage(frame)],
      ];
      const problems: string[] = [];

      for (const [list, words, openPage] of pages) {
        const page = await openPage();
        const what = `The page of the ${list.plural} ${when}`;

        problems.push(
          ...(await settled(VIEW_MILLISECONDS, async () => {
            const said = (await page.getByTestId(`${list.pageTestId}-empty`).allTextContents()).map((text) =>
              text.trim(),
            );
            const rows = await rowsOfList(page, list).count();
            const notices = await page.locator('[data-testid^="capi-notice-"]').allTextContents();
            const unclaimed = list === IP_ADDRESS_LIST ? await unclaimedNotice(page) : null;

            return [
              ...(said.join() === words ? [] : [`${what} says ${JSON.stringify(said)}, not "${words}"`]),
              ...(rows === 0 ? [] : [`${what} shows ${rows === 1 ? "1 row" : `${rows} rows`}`]),
              ...notices.map((notice) => `${what} shows the notice ${JSON.stringify(notice)}`),
              ...(unclaimed === null ? [] : [`${what} shows "${unclaimed.title}"`]),
            ];
          })),
        );
      }
      return problems;
    }

    // The end of a case: nothing that it found wrong, and no error that either process logged during it.
    async function expectNone(problems: readonly string[]) {
      const errors = (await opened().session.newErrors()).map((error) => `The app logged: ${error}`);

      expect([...problems, ...errors]).toEqual([]);
    }

    beforeAll(
      async () => {
        // What a run that was killed left.
        for (const removal of removals) removal();
        real.apply(JSON.stringify({ apiVersion: "v1", kind: "Namespace", metadata: { name: REAL_NAMESPACE } }));
        session = await connectApp();
        // Every request of the renderer, those of the frame of the cluster included, for the check of 6.
        recorder = recordRequests(session.window);
        await installExtension(session);
        frame = await openKindCluster(session);
        await navigateCluster(frame, extensionPageAddress("clusters"));
        await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
        await selectNamespaces(frame, [REAL_NAMESPACE]);
        from = Date.now();
      },
      // The start of the app and, after a run that was killed alone, the four removals.
      8 * 60 * 1000,
    );

    afterAll(
      async () => {
        const failures: unknown[] = [];
        const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
          try {
            return await step();
          } catch (error) {
            failures.push(error);
            return otherwise;
          }
        };
        // The errors stop being collected before the cluster is disconnected: what the app logs while it disconnects says
        // nothing about the extension. The last ones are those that no case gave.
        const errors = await attempt(async () => {
          await session?.stopCollecting();
          return (await session?.newErrors()) ?? [];
        }, [] as string[]);

        recorder?.stop();
        // Each tried whatever the others did; the last case removed them already when it ran to its end.
        for (const removal of removals) await attempt(removal, undefined);
        if (session) {
          const app = session;

          // The host keeps the filter of a cluster: that of a namespace that is gone is not left to the next session.
          if (frame) await attempt(() => selectNamespaces(frame as Frame, [OTHER_NAMESPACE]), undefined);
          await attempt(() => disconnectKindCluster(app), undefined);
          await attempt(() => app.close(), undefined);
        }
        await attempt(() => real.close(), undefined);

        const failed = [
          ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
          ...failures.map((failure) => `The end of the session failed: ${wordsOf(failure)}`),
        ];

        if (failed.length > 0) {
          throw new Error(`${failed.length} checks at the end of the session failed:\n\n${failed.join("\n\n")}`);
        }
      },
      8 * 60 * 1000,
    );

    it(
      "says on both pages that there is none before any object is made, as kubectl lists none in the whole cluster (1)",
      async () => {
        const planted = Boolean(process.env.TEST_PLANT_REAL_BEFORE);

        if (planted) {
          for (const object of [realPool(), realClaim(SECOND_CLAIM), realExtension()]) {
            real.apply(JSON.stringify(object));
          }
        }
        try {
          const listed = [
            ...namesOf(CLAIMS, ["--all-namespaces"]),
            ...namesOf(ADDRESSES, ["--all-namespaces"]),
            ...namesOf(EXTENSIONS, []),
          ].map((name) => `kubectl lists ${name} before the session makes one`);

          await expectNone([...listed, ...(await emptyProblems("before any object is made"))]);
        } finally {
          // All but the namespace, which the next cases need.
          if (planted) for (const removal of removals.slice(0, -1)) removal();
        }
      },
      // Two pages, and the three removals of the planted run.
      6 * 60 * 1000,
    );

    it(
      "shows of a claim of a pool of one address the address that kubectl reads, opens the pool in the details of the host, and shows a second claim that waits and that gets the address once the first is deleted, its row with no reload (2)",
      async () => {
        const { session, frame } = opened();
        const problems: string[] = [];
        // A step whose failure is one problem more, and does not keep the others from being read.
        const step = async (what: string, run: () => Promise<void>) => {
          try {
            await run();
          } catch (error) {
            problems.push(`${what}: ${wordsOf(error)}`);
          }
        };
        const page = await openIPAddressesPage(frame);
        const plantedPool = Boolean(process.env.TEST_PLANT_REAL_POOL);
        const poolName = plantedPool ? `${REAL_POOL}-planted` : REAL_POOL;

        real.apply(JSON.stringify(realPool()));
        real.apply(JSON.stringify(realClaim(FIRST_CLAIM)));
        problems.push(
          ...(await settled(CONTROLLER_MILLISECONDS, () =>
            servedProblems(page, FIRST_CLAIM, process.env.TEST_PLANT_REAL_CLAIM_ROW ? { address: "192.0.2.99" } : {}),
          )),
        );
        await step("the pool in the details of the host", async () => {
          const hostDetails = frame.locator(".KubeObjectDetails");
          const title = `${REAL_POOL_KIND}: ${poolName}`;

          await ipAddressCell(page, addressOf(FIRST_CLAIM), "pool").locator("a").click(viewTimeout);
          problems.push(
            ...(await settled(VIEW_MILLISECONDS, async () => {
              const shown = await titleOf(hostDetails);

              return shown === title ? [] : [`The details of the host show ${JSON.stringify(shown)}, not "${title}"`];
            })),
          );
          // The click opened the pool, and not the details of its row.
          if ((await titleOf(plantedPool ? hostDetails : ipAddressDrawer(frame))) !== null)
            problems.push("The pool opened with the details of its row");
          await hostDetails.locator('.drawer-title [data-icon-name="close"]').click(viewTimeout);
          await hostDetails.waitFor({ state: "detached", ...viewTimeout });
        });
        await step("the details of the first claim", async () => {
          await openIPAddressesPage(frame, { details: addressOf(FIRST_CLAIM) });

          const view = await ipAddressDetailsOf(frame, addressOf(FIRST_CLAIM));
          const planted = process.env.TEST_PLANT_REAL_CLAIM_DETAILS ? { gateway: "192.0.2.99" } : {};

          problems.push(...(await settled(VIEW_MILLISECONDS, () => servedProblems(page, FIRST_CLAIM, planted, view))));

          const links = await view
            .getByTestId("capi-ip-address-claim-section-pool")
            .locator("a[href]")
            .evaluateAll((found) => found.map((link) => decodeURIComponent(link.getAttribute("href") ?? "")));

          if (links.length !== 1 || !links[0].includes(`/${REAL_NAMESPACE}/inclusterippools/${poolName}`)) {
            problems.push(`The section Pool of the details links ${JSON.stringify(links)}, not the pool ${poolName}`);
          }
        });
        await openIPAddressesPage(frame);
        real.apply(JSON.stringify(realClaim(SECOND_CLAIM)));
        problems.push(
          ...(await settled(VIEW_MILLISECONDS, async () => {
            const read = claimAndAddress(SECOND_CLAIM);

            if (read === undefined) return [`kubectl reads no claim ${SECOND_CLAIM}`];

            const row = (await ipAddressRows(page)).find((shown) => shown.name === SECOND_CLAIM);

            // The planted run expects of this row what one with its address shows.
            return process.env.TEST_PLANT_REAL_WAITS
              ? realClaimProblems(
                  { ...read.claim, status: { addressRef: { name: "planted" } } },
                  { ...read.claim, metadata: { name: "planted" }, spec: { address: "192.0.2.99", prefix: 24 } },
                  { row },
                )
              : waitingClaimProblems(read.claim, read.address, row);
          })),
        );
        await step("the planted requests", plantRequests);

        // The mark goes with the document of the frame: one that is loaded again has it no more.
        await frame.evaluate(() => {
          (globalThis as { capiNotLoadedAgain?: boolean }).capiNotLoadedAgain = true;
        });

        const started = Date.now();
        const gone = process.env.TEST_PLANT_REAL_STAYS ? SECOND_CLAIM : FIRST_CLAIM;

        remove(CLAIMS, [FIRST_CLAIM]);
        if (process.env.TEST_PLANT_REAL_RELOAD) {
          await reloadClusterFrame(session, frame);
          await openIPAddressesPage(frame);
        }
        problems.push(
          ...(await settled(SECOND_ADDRESS_MILLISECONDS, async () => [
            ...(await servedProblems(page, SECOND_CLAIM)),
            ...((await ipAddressRows(page)).some((row) => row.name === gone)
              ? [`The list still shows ${gone}, which is deleted`]
              : []),
          ])),
        );
        console.log(
          `the second claim had its address ${Math.round((Date.now() - started) / 1000)} s after the deletion`,
        );
        if (
          !(await frame.evaluate(() => (globalThis as { capiNotLoadedAgain?: boolean }).capiNotLoadedAgain === true))
        ) {
          problems.push("The frame was loaded again before the second claim showed its address");
        }
        await expectNone(problems);
      },
      // 2 minutes for the first address, 1 for the pool, 1 for the details, 1 for the second claim, 3 for its address, and
      // the steps of the host, the two applies and the deletion.
      12 * 60 * 1000,
    );

    it(
      "shows of an ExtensionConfig of the test extension that it is discovered, the handlers that kubectl reads, the namespace that its selector takes, its endpoint and the key of its setting, and never the value (3)",
      async () => {
        await expectNone(
          await extensionProblems(realExtension(), "True", {
            row: Boolean(process.env.TEST_PLANT_REAL_EXTENSION_ROW),
            details: Boolean(process.env.TEST_PLANT_REAL_EXTENSION_DETAILS),
            marker: Boolean(process.env.TEST_PLANT_NEVER_SHOWN),
          }),
        );
      },
      6 * 60 * 1000,
    );

    it(
      "shows of an ExtensionConfig whose service is not there that its discovery failed, with the message of the controller, its address cut to the scheme and the host (4)",
      async () => {
        try {
          await expectNone(
            await extensionProblems(goneExtension(), "False", {
              message: Boolean(process.env.TEST_PLANT_REAL_MESSAGE),
            }),
          );
        } finally {
          // It is there for this case alone.
          remove(EXTENSIONS, [GONE_EXTENSION], []);
        }
      },
      6 * 60 * 1000,
    );

    it(
      "says on both pages that there is none once the objects are deleted, and once the namespace of the session is gone (5)",
      async () => {
        const { frame } = opened();
        const [extensions, claims, pool, namespace] = removals;

        extensions();
        // A pool stays while a claim has its address: the planted run leaves the two.
        if (process.env.TEST_PLANT_REAL_LEFT) {
          console.log(`TEST_PLANT_REAL_LEFT: ${SECOND_CLAIM} is left for the first look at the pages`);
        } else {
          claims();
          pool();
        }

        const problems = await emptyProblems("once the objects are deleted");

        claims();
        pool();
        await selectNamespaces(frame, [OTHER_NAMESPACE]);
        namespace();
        problems.push(...(await emptyProblems("once the namespace of the session is gone")));
        await expectNone(problems);
      },
      8 * 60 * 1000,
    );

    // The planted runs of 6, sent from the frame while the second claim is there, each once the recorder holds it.
    async function plantRequests() {
      const { frame } = opened();
      const recorded = (plant: string, method: string, end: string) =>
        until(`the request that ${plant} plants to be recorded`, async () =>
          (recorder?.requests() ?? []).some(
            (request) => request.method === method && new URL(request.url).pathname.endsWith(end),
          ),
        );

      if (process.env.TEST_PLANT_WRITE) {
        console.log(`TEST_PLANT_WRITE: the frame patches a label of ${SECOND_CLAIM}`);
        await frame.evaluate(
          async ({ namespace, name, label }) => {
            const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
              (item) => item.kind === "IPAddressClaim" && item.apiVersionWithGroup === "ipam.cluster.x-k8s.io/v1beta2",
            );

            if (!api) throw new Error("The host registered no API of the IPAddressClaims at v1beta2");
            await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
          },
          { namespace: REAL_NAMESPACE, name: SECOND_CLAIM, label: PLANTED_LABEL },
        );
        await recorded("TEST_PLANT_WRITE", "PATCH", `/ipaddressclaims/${SECOND_CLAIM}`);
      }
      if (process.env.TEST_PLANT_SECRET_READ) {
        const path = `/api/v1/namespaces/${REAL_NAMESPACE}/secrets`;

        console.log(`TEST_PLANT_SECRET_READ: the frame asks for ${path}`);
        await frame.evaluate(async (address) => {
          await fetch(`${location.origin}/api-kube${address}`);
        }, path);
        await recorded("TEST_PLANT_SECRET_READ", "GET", path);
      }
    }

    it("sent no request but a GET from the frame, to any group, none that reads a Secret or a Service, and none at a version that no view reads (6)", async () => {
      const requests = requestsBetween(recorder?.requests() ?? [], from);
      const paths = requests.map(({ url }) => (URL.canParse(url) ? new URL(url).pathname : url));
      // What the two pages read, the pool at the version of its definition among them, so that a check of requests that
      // recorded none of them says so.
      const kinds = [
        ["ipam.cluster.x-k8s.io/v1beta2", "ipaddressclaims"],
        ["ipam.cluster.x-k8s.io/v1beta2", "ipaddresses"],
        ["ipam.cluster.x-k8s.io/v1alpha2", "inclusterippools"],
        ["runtime.cluster.x-k8s.io/v1beta2", "extensionconfigs"],
        ...(process.env.TEST_PLANT_REAL_KINDS ? [["runtime.cluster.x-k8s.io/v1beta2", "planted"]] : []),
      ];

      console.log(`the check of Safety read ${requests.length} requests`);
      await expectNone([
        ...kinds
          .filter(
            ([version, plural]) =>
              !paths.some((path) => path.includes(`/apis/${version}/`) && path.endsWith(`/${plural}`)),
          )
          .map(([version, plural]) => `No request of the frame lists the ${plural} at ${version}`),
        ...requestProblems(requests),
      ]);
    });
  },
);
