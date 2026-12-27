/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the providers on the cluster of the definitions (SPEC-0016, "Tests", "In Freelens"), a session of its
// own, which reaches the app through `connectApp` and runs through `vitest.integration-providers.config.ts`
// (docs/development/TESTING.md, "Integration tests"). Its steps, in their order:
// 1. the list: a row for each provider, cell by cell, those of the definitions alone Not recorded; the first sort of
//    Condition and that of Controller; the search by "Upgrading", by "Not recorded" and by the name of the Cluster of
//    `healthy`; and the count of the Clusters after a change of the namespace filter, which leaves out no provider;
// 2. the details of each provider of the session, opened by the keyboard on its name and closed by Escape, with the focus
//    back on the name: the sections, in their order, the Summary and the words of "Install and upgrade";
// 3. the overview: the label of a provider and a click on its row open its details on the page, and Version, Namespace
//    and Controller are the same in the two views;
// 4. last, "Safety".
//
// It makes the objects of `provider-objects.ts` in a namespace of its own through the scripts (`openDefinitions`,
// `applyObjects`), which check the target before every request, never on the current context, removes what a run that was
// killed left first, and deletes the namespace at its end, also after a failure. Of the fixtures it reads the entry of the
// inventory of `no-status` and the Clusters with their Machines, which no time changes, so it needs no apply of them just
// before it, and it writes on none of them. A provider that is being installed reads Provisioning for the ten minutes
// after its creation (SPEC-0003, P14): the session says so when it reads later than that.
//
// Its check of "Safety" (SPEC-0016, "Safety"): no text that the steps read, the tooltips of the cells that repeat what an
// object says among them, holds a value that no view may show; from the first page of the providers on, no request but a
// GET, and none for a Secret, a ConfigMap, a KubeadmConfig or a kind at `v1beta1`; and every object of the fixtures has
// the version that it had. Its planted runs, each a branch of the step that sees it, so that a run with none registers no
// planted case: TEST_PLANT_PROVIDERS_ROW expects another word in a row, in the step of the list;
// TEST_PLANT_PROVIDERS_SENTINEL adds a value that no view may show to the texts read; TEST_PLANT_WRITE patches a label of
// an object of the session from the frame, which goes with its namespace at the end; TEST_PLANT_SECRET_READ,
// TEST_PLANT_CONFIG_MAP_READ, TEST_PLANT_V1BETA1_READ and TEST_PLANT_CONFIG_READ list the Secrets, the ConfigMaps, the
// Clusters at `v1beta1` and the KubeadmConfigs of the namespace of the session.
//
// With TEST_SCREENSHOTS_DIR it takes the screenshots of the list and of the details of a provider whose install is
// blocked, of one that is upgrading and of one that is being deleted.

import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import {
  FIXTURES_FOLDER,
  fixtureResourcesOn,
  OPERATOR_RESOURCES,
  readFixtureSet,
} from "../../e2e/scripts/fixtures.mts";
import { SET_STATES, statesOf } from "../../e2e/scripts/sets.mts";
import { neverShownProblems, setsRequestProblems } from "./cluster-resource-sets-checks";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  extensionPageAddress,
  installExtension,
  navigateCluster,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { searchList } from "./list-page";
import { expandRootEntry } from "./pre-review-walk";
import {
  DEFINITIONS_PROVIDERS,
  expectedProviders,
  expectedSearches,
  sessionProviders,
  TOOLTIPS_READ,
} from "./provider-expectations";
import { PROVIDERS_NAMESPACE, providerObjects, providerSentinels } from "./provider-objects";
import {
  keptProvidersProblems,
  providerDetailsProblems,
  providerListProblems,
  providerSortProblems,
  sameInBothViewsProblems,
} from "./providers-checks";
import {
  openProvidersPage,
  overviewProviderRows,
  PROVIDER_COLUMNS,
  PROVIDERS_PAGE,
  providerCell,
  providerDrawer,
  providerHead,
  providerRows,
  providersCount,
  providersNotices,
  readProviderDetails,
} from "./providers-page";
import { requestsBetween } from "./request-checks";
import { checkTheme, makeScreenshotsFolder, screenshotsFolder, settle, shoot } from "./theme-shots";
import { TREE_PAGE, titleOf, tooltipLines, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";
import type { ExpectedProvider } from "./provider-expectations";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

// The size of the window of the session, as the sessions of the lists have it.
const VIEWPORT = { width: 1280, height: 900 };

// How long an object that is being installed reads Provisioning (SPEC-0003, P14).
const PROVISIONING = 10 * 60 * 1000;

const objectsOf = (state: string) => readFixtureSet(join(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state));

const NAMESPACES = SET_STATES.map(({ namespace }) => namespace);
const FIXTURES = SET_STATES.flatMap(({ name }) => objectsOf(name));
const EXPECTED = expectedProviders(FIXTURES);
const [HEALTHY] = statesOf(["healthy"]);

// The details whose screenshots the session takes, by the state that each shows.
const DETAILS_SHOTS: Readonly<Record<string, string>> = {
  "infrastructure-beta": "providers-details-blocked.png",
  "infrastructure-gamma": "providers-details-upgrading.png",
  "infrastructure-epsilon": "providers-details-deleting.png",
};

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the providers: ${reason}`);
    console.warn(`Skipping the session of the providers: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the page of the providers (SPEC-0016)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The version of every object of the fixtures, before the session writes its own.
  let before: Map<string, string> | undefined;
  // The moment from which an object of the session may read Provisioning no more.
  let old = 0;
  // The moment of the first page of the providers.
  let from = Number.POSITIVE_INFINITY;
  // Every text that the steps read, with what holds it.
  const texts: [string, string][] = [];

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) throw new Error("The cluster is not open");
    return { session, frame };
  }

  // Takes a screenshot of the root window into the folder of the screenshots, when there is one, through the helpers that
  // the walk of the pass and the other sessions share (SPEC-0007, P8, P12).
  async function shot(file: string) {
    if (screenshotsFolder() === undefined) return;
    expect(await settle(opened().session.window), file).toEqual([]);
    await shoot(opened().session.window, file);
  }

  // The version of every object of the fixtures, by kind, namespace and name.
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
        .filter(([, namespace]) => NAMESPACES.includes(namespace ?? ""))
        .map(([kind, namespace, name, version]) => [`${kind}/${namespace}/${name}`, version ?? ""]),
    );
  }

  // Waits until the rows are those expected, cell by cell, in the default order: the counts of the Clusters and the
  // status that the cluster writes on the Deployment come after the head.
  async function lists(page: Locator, what: string, expected: readonly ExpectedProvider[]) {
    expect(
      Date.now(),
      "the providers that are being installed read Provisioning no more: run the session again",
    ).toBeLessThan(old);
    await expect
      .poll(async () => providerListProblems(await providerRows(page), expected), { ...viewTimeout, message: what })
      .toEqual([]);
  }

  // Waits until the list keeps the providers of these names, and no other: the host filters a moment after the search.
  async function keeps(page: Locator, what: string, expected: readonly string[]) {
    await expect
      .poll(
        async () =>
          keptProvidersProblems(
            (await providerRows(page)).map(({ name }) => name),
            expected,
          ),
        {
          ...viewTimeout,
          message: what,
        },
      )
      .toEqual([]);
  }

  async function sortBy(page: Locator, title: "Name" | "Condition" | "Controller") {
    await providerHead(page, title).click(viewTimeout);
  }

  // Which page the frame shows, and whose details are open over it.
  function addressOf() {
    const { pathname, searchParams } = new URL(opened().frame.url());

    return { page: pathname, details: searchParams.get("details") ?? "" };
  }

  // Waits until the drawer shows the details that a provider must have, and keeps their text.
  async function showsDetails(expected: ExpectedProvider) {
    const { frame } = opened();
    const { name } = expected;

    await expect
      .poll(async () => providerDetailsProblems(await readProviderDetails(frame, name), expected), {
        ...viewTimeout,
        message: `the details of ${name}`,
      })
      .toEqual([]);
    texts.push([`the details of ${name}`, (await providerDrawer(frame).textContent()) ?? ""]);
  }

  async function closes(name: string) {
    const { frame } = opened();

    await frame.page().keyboard.press("Escape");
    await until(`the details of ${name} to close`, async () => (await titleOf(providerDrawer(frame))) === null);
    expect(addressOf().details).toBe("");
  }

  beforeAll(async () => {
    // What a run that was killed left goes first.
    removeObjects(cluster, PROVIDERS_NAMESPACE);
    before = versionsOfFixtures();

    const read = [...before.keys()];
    const missing = NAMESPACES.filter((namespace) => !read.some((key) => key.split("/")[1] === namespace));

    if (missing.length > 0) {
      throw new Error(`The cluster has no fixture in ${missing.join(", ")}: run pnpm e2e:fixtures:up all`);
    }
    old = Date.now() + PROVISIONING;
    applyObjects(cluster, PROVIDERS_NAMESPACE, providerObjects());

    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    await installExtension(session);
    // This session installs no Kamaji extension, and fails at once when the profile holds one (SPEC-0028, P17).
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    // As a cluster opens, the host restores the last page that the frame showed, whose requests are its own: the frame
    // leaves it before the filter changes. An app that another session used holds the read of the providers through that
    // page, and the read goes on from page to page (SPEC-0006, P20): the page of the tree with no Cluster, which holds
    // it not, comes first, so that the page of the Clusters starts it anew and the recorder sees each of its kinds.
    await navigateCluster(frame, TREE_PAGE);
    await frame.getByTestId("capi-tree-no-cluster").waitFor(viewTimeout);
    await navigateCluster(frame, extensionPageAddress("clusters"));
    await frame.getByTestId("capi-clusters-page").waitFor(viewTimeout);
    await selectNamespaces(frame, NAMESPACES);
    from = Date.now();
    if (screenshotsFolder() !== undefined) makeScreenshotsFolder();
    // Once, before a drawer is open, so that no click on the sidebar is one outside a drawer.
    await expandRootEntry(frame);
  }, 300 * 1000);

  // The errors that a case left unread as it failed are said with its failure, so that they fail no other case.
  afterEach(async ({ task }) => {
    if (task.result?.state !== "fail" || session === undefined) return;
    expect(await session.newErrors(), "the errors that the case that failed left unread").toEqual([]);
  });

  afterAll(async () => {
    const failures: unknown[] = [];
    const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await step();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };

    // The last errors that no case gave, before the namespace that the frame reads goes.
    const errors = await attempt(async () => {
      await session?.stopCollecting();
      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    recorder?.stop();
    await attempt(() => removeObjects(cluster, PROVIDERS_NAMESPACE), undefined);

    const left = await attempt(
      () => cluster.kubectl(["get", "namespace", PROVIDERS_NAMESPACE, "--ignore-not-found", "--output", "name"]).trim(),
      "",
    );

    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...(left === "" ? [] : [`The session left: ${left}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, 300 * 1000);

  it("shows the theme that the run names, in the root frame and in the frame of the cluster", async () => {
    const { session, frame } = opened();

    await checkTheme([
      ["the root frame", session.window],
      ["the frame of the cluster", frame],
    ]);
  });

  it(
    "step 1: the list has a row for each provider, cell by cell, in the default order, those of the definitions alone Not recorded; it sorts by Condition and by Controller, worst first, finds a provider by an activity, by Not recorded and by a Cluster, and counts again the Clusters of the namespaces selected (P2 to P6, P12)",
    async () => {
      const { session, frame } = opened();
      const page = await openProvidersPage(frame);
      const titles = await page.getByTestId("capi-providers-head").allTextContents();

      expect(
        titles.map((title) => title.trim()),
        "the titles of the columns",
      ).toEqual([...PROVIDER_COLUMNS]);

      const expected = process.env.TEST_PLANT_PROVIDERS_ROW
        ? EXPECTED.map((each) => (each.name === "infrastructure-gamma" ? { ...each, health: "Healthy" } : each))
        : EXPECTED;

      await lists(page, "every provider", expected);
      expect(await providersCount(page)).toBe(`${EXPECTED.length} items`);
      expect(await providersNotices(page)).toEqual([]);

      const notRecorded = (await providerRows(page))
        .filter(({ recordedBy }) => recordedBy === "Not recorded")
        .map(({ name }) => name);

      expect(notRecorded).toEqual(
        expect.arrayContaining(DEFINITIONS_PROVIDERS.filter((name) => name !== "infrastructure-docker")),
      );
      texts.push(["the list", (await page.textContent()) ?? ""]);
      for (const [name, column] of TOOLTIPS_READ) {
        const lines = await tooltipLines(frame, session.window, providerCell(page, name, column).first());

        expect(lines.join(""), `the tooltip of the ${column} of ${name}`).not.toBe("");
        texts.push([`the tooltip of the ${column} of ${name}`, lines.join("\n")]);
      }
      await session.window.mouse.move(5, 5);
      await shot("providers-list.png");

      try {
        for (const title of ["Condition", "Controller"] as const) {
          await sortBy(page, title);
          await expect
            .poll(async () => providerSortProblems(title, await providerRows(page)), {
              ...viewTimeout,
              message: `the first sort by ${title}`,
            })
            .toEqual([]);
          await keeps(
            page,
            `every provider, sorted by ${title}`,
            EXPECTED.map(({ name }) => name),
          );
        }
        for (const [text, names] of expectedSearches(FIXTURES, HEALTHY.namespace)) {
          await searchList(page, text);
          await keeps(page, `the providers that the search of "${text}" keeps`, names);
          expect(await providersCount(page)).toBe(`Filtered: ${names.length} / ${EXPECTED.length}`);
        }
      } finally {
        // The host keeps the sort of a table: the default order again, for the next run on this profile.
        await searchList(page, "");
        await sortBy(page, "Name");
      }
      await lists(page, "every provider again", EXPECTED);

      try {
        await selectNamespaces(frame, [HEALTHY.namespace]);
        await lists(
          page,
          `every provider, with the Clusters of ${HEALTHY.namespace} alone`,
          expectedProviders(objectsOf(HEALTHY.name)),
        );
      } finally {
        await selectNamespaces(frame, NAMESPACES);
      }
      await lists(page, "every provider, with the Clusters of every namespace", EXPECTED);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 2: Enter on the name of each provider opens its details, with their sections, the Summary and what the operator says of the install, and Escape closes them with the focus back on the name (P7 to P10, P14)",
    async () => {
      const { session, frame } = opened();
      const page = await openProvidersPage(frame);
      const focused = () =>
        frame.evaluate(() =>
          document.activeElement instanceof HTMLElement ? (document.activeElement.dataset.capiProvider ?? null) : null,
        );

      await lists(page, "every provider", EXPECTED);
      for (const expected of sessionProviders(EXPECTED)) {
        const { name } = expected;

        await page.locator(`button[data-capi-provider="${name}"]`).focus(viewTimeout);
        await frame.page().keyboard.press("Enter");
        await showsDetails(expected);
        expect(addressOf()).toEqual({ page: extensionPageAddress(PROVIDERS_PAGE), details: name });

        const file = DETAILS_SHOTS[name];

        if (file !== undefined) await shot(file);
        await closes(name);
        await until(`the focus back on the name of ${name}`, async () => (await focused()) === name);
      }
      expect(Date.now(), "the details were read after the ten minutes of a Provisioning").toBeLessThan(old);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "step 3: the overview says the same Version, Namespace and Controller of every provider, and the label of one and a click on the row of another open their details on the page (P14)",
    async () => {
      const { session, frame } = opened();
      const page = await openProvidersPage(frame);

      await lists(page, "every provider", EXPECTED);

      const rows = await providerRows(page);
      const overview = frame.getByTestId("capi-overview-page");
      const openOverview = async () => {
        await navigateCluster(frame, extensionPageAddress("overview"));
        await overview.getByTestId("capi-overview-provider").first().waitFor(viewTimeout);
        await expect
          .poll(async () => sameInBothViewsProblems(await overviewProviderRows(overview), rows), {
            ...viewTimeout,
            message: "the providers of the overview, as the page shows them",
          })
          .toEqual([]);
      };
      const rowOf = (name: string) =>
        overview.locator('[data-testid="capi-overview-provider"]').filter({
          has: frame.getByTestId("capi-overview-provider-label").filter({ hasText: new RegExp(`^${name}$`) }),
        });

      await openOverview();
      texts.push([
        "the providers of the overview",
        (await overview.getByTestId("capi-overview-providers").textContent()) ?? "",
      ]);
      for (const [name, part] of [
        ["infrastructure-gamma", '[data-testid="capi-overview-provider-label"]'],
        // Its third cell, the Version, which holds no control.
        ["bootstrap-alpha", ":scope > .TableCell:nth-child(3)"],
      ] as const) {
        const expected = EXPECTED.find((each) => each.name === name);

        if (expected === undefined) throw new Error(`The page has no provider ${name}`);
        await openOverview();
        await rowOf(name).locator(part).click(viewTimeout);
        await showsDetails(expected);
        expect(addressOf()).toEqual({ page: extensionPageAddress(PROVIDERS_PAGE), details: name });
        await closes(name);
      }
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  // A request of a planted run, sent from the frame, once the recorder of the session holds it.
  async function plantedRequest(plant: string, address: string, patch?: object) {
    console.log(`${plant}: the frame asks for ${address}`);

    const status = await opened().frame.evaluate(
      async ({ path, body }) => {
        const answer = await fetch(
          `${location.origin}/api-kube${path}`,
          body === undefined
            ? {}
            : { method: "PATCH", headers: { "content-type": "application/merge-patch+json" }, body },
        );

        return answer.status;
      },
      { path: address, body: patch === undefined ? undefined : JSON.stringify(patch) },
    );

    console.log(`${plant}: the answer is ${status}`);
    await until(`the request that ${plant} plants to be recorded`, async () =>
      (recorder?.requests() ?? []).some(({ url }) => new URL(url).pathname.endsWith(address)),
    );
  }

  // The planted runs of the last step, each what its variable asks for.
  async function plants() {
    const reads = [
      ["TEST_PLANT_SECRET_READ", "/api/v1", "secrets"],
      ["TEST_PLANT_CONFIG_MAP_READ", "/api/v1", "configmaps"],
      ["TEST_PLANT_V1BETA1_READ", "/apis/cluster.x-k8s.io/v1beta1", "clusters"],
      ["TEST_PLANT_CONFIG_READ", "/apis/bootstrap.cluster.x-k8s.io/v1beta2", "kubeadmconfigs"],
    ] as const;

    if (process.env.TEST_PLANT_PROVIDERS_SENTINEL) texts.push(["a planted text", providerSentinels()[0] ?? ""]);
    if (process.env.TEST_PLANT_WRITE) {
      // The namespace goes with its objects at the end of the session, and the label with it.
      await plantedRequest(
        "TEST_PLANT_WRITE",
        `/apis/operator.cluster.x-k8s.io/v1alpha2/namespaces/${PROVIDERS_NAMESPACE}/infrastructureproviders/docker`,
        { metadata: { labels: { "freelens-capi-planted": "write" } } },
      );
    }
    for (const [plant, version, plural] of reads) {
      if (process.env[plant]) await plantedRequest(plant, `${version}/namespaces/${PROVIDERS_NAMESPACE}/${plural}`);
    }
  }

  it("step 4: shows no value that no view may show, sends no request but a GET from the frame, to any group, none that reads a Secret, a ConfigMap or a KubeadmConfig and none at v1beta1, and leaves every object of the fixtures as it was (Safety)", async () => {
    await plants();

    const recorded = recorder?.requests() ?? [];
    const requests = requestsBetween(recorded, from);
    // The kinds of the page, so that a check of requests that recorded none of them says so. The page of the Clusters
    // reads those of the operator too, before the first page of the providers, which goes on with that read.
    const kinds = [
      ...OPERATOR_RESOURCES.map((resource) => resource.slice(0, resource.indexOf("."))),
      "providers",
      "deployments",
      "clusters",
      "machines",
    ];
    const paths = recorded.map(({ url }) => new URL(url).pathname);

    console.log(`the check of Safety read ${requests.length} requests and ${texts.length} texts`);
    expect(
      kinds.filter((plural) => !paths.some((path) => path.endsWith(`/${plural}`))),
      "the kinds of the page that no request names",
    ).toEqual([]);
    expect(texts.length, "the texts that the steps read").toBeGreaterThan(0);

    const after = versionsOfFixtures();
    const changed = [...(before ?? new Map<string, string>())]
      .filter(([key, version]) => after.get(key) !== version)
      .map(([key, version]) => `${key}: ${version} before, ${after.get(key) ?? "gone"} after`);

    expect({
      shown: texts.flatMap(([what, text]) => neverShownProblems(what, text)),
      requests: setsRequestProblems(requests),
      changed,
    }).toEqual({ shown: [], requests: [], changed: [] });
    expect(await opened().session.newErrors()).toEqual([]);
  });
});
