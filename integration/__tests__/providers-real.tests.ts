/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the providers on the real project (SPEC-0016, "In Freelens", `providers-real.tests.ts`), a
// session of the real tier, which the job of the real project of test-environment.yaml runs in Freelens dev on each
// release of the integration tests, and nothing else runs (SPEC-0004, P33). It opens the cluster of the real project,
// whose providers `clusterctl` installed (TESTING.md, "The real project"), and compares the page of the providers and the
// details of one of them with what the tools of the project read through the scripts:
//
// 1. the rows against `clusterctl upgrade plan`: the name, the namespace and the version of each provider, and no other
//    row, each recorded by clusterctl with its controller available;
// 2. the details of the infrastructure provider: its Summary against its row of the plan, its Deployments and its entry of
//    the inventory against those that kubectl lists, and its Clusters, a link each, against those of the namespace
//    selected, since every Cluster of the real project uses that provider;
// 3. the page of the IP addresses and that of the runtime extensions, of which the real project has no object: each says so
//    in the place of its rows, with no notice (SPEC-0015, P1, P10). The IPAM provider and the runtime extension run there,
//    and installing them makes none; `ip-addresses-real.tests.ts`, which makes some, runs after this session (P16);
// 4. the frame sent no request but a GET, to any group, but the one of the metrics of the host (`writesOfAnyGroup`),
//    which `TEST_PLANT_WRITE`, a label patched on a Cluster from the frame, makes fail.
//
// The objects of the real project change as its controllers write them, so 1 and 2 read both sides again until they
// agree, five minutes at most each. It writes nothing to the cluster but, planted, the label that its end removes, so it
// runs before the sessions that change the project, which are the last of the real tier.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { IP_ADDRESS_LIST, ipAddressRows, openIPAddressesPage, unclaimedNotice } from "./ip-addresses-page";
import {
  openProvidersPage,
  PROVIDER_DRAWER,
  providerDrawer,
  providerRows,
  readProviderDetails,
} from "./providers-page";
import { upgradePlanRows } from "./real-project-checks";
import { requestLines } from "./request-checks";
import { EXTENSION_CONFIG_LIST, extensionConfigRows, openRuntimeExtensionsPage } from "./runtime-extensions-page";
import { writesOfAnyGroup } from "./tree-checks";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";

// The time within which the view and the tools agree on objects that the controllers still write.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };

// The provider whose details the session reads, by its manifest label; the namespace where `pnpm e2e:cluster:up` makes
// the Clusters that it serves; and the one of them that the planted write labels.
const PROVIDER = "infrastructure-docker";
const NAMESPACE = "default";
const MD = "freelens-capi-md";

// The kinds that the scripts read, and the label of the project that names the provider of an object.
const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";
const DEPLOYMENT = "deployments.apps";
const INVENTORY = "providers.clusterctl.cluster.x-k8s.io";
const PROVIDER_LABEL = "cluster.x-k8s.io/provider";

// The label that the planted write gives the Cluster from the frame.
const PLANTED_LABEL = "freelens-capi-planted";

// What the page and the drawer say of a provider that `clusterctl` installed and whose Deployments run.
const RECORDED_BY = "clusterctl";
const CONTROLLER = "Available";

// The real project through the scripts; outside CI the session skips with a warning when it is not up, in CI it fails
// instead.
async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the real project: it cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)("the providers of the real project, against clusterctl and kubectl", () => {
  const real = project as RealProjectSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The writes of the session that its end undoes, also when a check failed, by what each is.
  const pending = new Map<string, () => void>();

  function opened(): { session: AppSession; frame: Frame } {
    if (!session || !frame) {
      throw new Error("The cluster of the real project is not open");
    }
    return { session, frame };
  }

  // The fields that a jsonpath names of each object that kubectl lists, a line for each object, sorted.
  function listed(args: readonly string[], fields: readonly string[]): string[] {
    const path = `{range .items[*]}${fields.map((field) => `{${field}}`).join('{" | "}')}{"\\n"}{end}`;

    return real
      .kubectl(["get", ...args, "--output", `jsonpath=${path}`])
      .split("\n")
      .filter((line) => line !== "")
      .sort();
  }

  // The first cells of each row of a table of the drawer, by the test id of its rows, sorted; a cell without the control
  // that copies its text.
  async function cellsOf(drawer: Locator, row: string, count: number): Promise<string[]> {
    const rows = await drawer.locator(`[data-testid="${PROVIDER_DRAWER}-${row}"]`).evaluateAll(
      (elements, { cells, copy }) =>
        elements.map((element) =>
          [...element.querySelectorAll(".TableCell")]
            .slice(0, cells)
            .map((cell) => {
              const read = cell.cloneNode(true) as Element;

              for (const control of read.querySelectorAll(`[data-testid="${copy}"]`)) control.remove();
              return (read.textContent ?? "").trim();
            })
            .join(" | "),
        ),
      { cells: count, copy: `${PROVIDER_DRAWER}-copy` },
    );

    return rows.sort();
  }

  beforeAll(async () => {
    // clusterctl set up once, so that a setup that fails fails here, at once, and not each wait for its whole time.
    await real.upgradePlan();
    session = await connectApp();
    // Every request of the renderer from the start of the session, those of the frame of the cluster included, for the
    // check of 4.
    recorder = recordRequests(session.window);
    await installExtension(session);
    frame = await openKindCluster(session);
    await selectNamespaces(frame, [NAMESPACE]);
  }, 240 * 1000);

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
    // The errors stop being collected before the cluster is disconnected: what the app logs while it disconnects says
    // nothing about the extension.
    const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

    recorder?.stop();
    // The planted write, undone whatever the cases did.
    for (const [what, undo] of pending) {
      console.log(`the end of the session undoes ${what}`);
      await attempt(undo, undefined);
    }
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => real.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) {
      throw new Error(`${failed.length} checks at the end of the session failed:\n\n${failed.join("\n\n")}`);
    }
  }, 240 * 1000);

  it(
    "lists the providers that clusterctl upgrade plan prints, each with its namespace and its version, recorded by clusterctl, its controller available, and no other (1)",
    async () => {
      const page = await openProvidersPage(opened().frame);

      await expect
        .poll(async () => {
          const planned = upgradePlanRows(await real.upgradePlan())
            .map(({ name, namespace, version }) => [name, namespace, version, RECORDED_BY, CONTROLLER].join(" | "))
            .sort();
          const shown = (await providerRows(page))
            .map(({ name, namespace, version, recordedBy, controller }) =>
              [name, namespace, version, recordedBy, controller].join(" | "),
            )
            .sort();

          return planned.length > 0 && JSON.stringify(planned) === JSON.stringify(shown) ? "agree" : { planned, shown };
        }, settleTimeout)
        .toBe("agree");
      expect(await opened().session.errors()).toEqual([]);
    },
    // The poll, five minutes at most, and its last reading.
    7 * 60 * 1000,
  );

  it(
    "shows in the details of infrastructure-docker its version and its namespace of the plan, the Deployments and the entry of the inventory that kubectl lists, and each Cluster of the namespace selected as a link (2)",
    async () => {
      const { frame } = opened();

      await openProvidersPage(frame, { details: PROVIDER });
      await expect
        .poll(async () => {
          const plan = upgradePlanRows(await real.upgradePlan()).find(({ name }) => name === PROVIDER);
          const { summary } = await readProviderDetails(frame, PROVIDER);
          const drawer = providerDrawer(frame);
          const asked = {
            summary: [plan?.version, plan?.namespace, RECORDED_BY, CONTROLLER],
            deployments: listed(
              [DEPLOYMENT, "--all-namespaces", "--selector", `${PROVIDER_LABEL}=${PROVIDER}`],
              [".metadata.name", ".metadata.namespace"],
            ),
            entries: listed(
              [INVENTORY, "--all-namespaces", "--field-selector", `metadata.name=${PROVIDER}`],
              [".metadata.name", ".metadata.namespace", ".type", ".providerName", ".version"],
            ),
            clusters: listed([CLUSTER, "--namespace", NAMESPACE], [".metadata.namespace", ".metadata.name"]).map(
              (line) => `cluster:${line.replace(" | ", "/")}`,
            ),
          };
          const shown = {
            summary: ["version", "namespace", "recorded-by", "controller"].map((line) => summary[line]),
            deployments: await cellsOf(drawer, "deployment", 2),
            entries: await cellsOf(drawer, "entry", 5),
            clusters: (
              await drawer
                .locator(`[data-testid="${PROVIDER_DRAWER}-cluster"] button[data-capi-opens]`)
                .evaluateAll((links) => links.map((link) => link.getAttribute("data-capi-opens") ?? ""))
            ).sort(),
          };
          // A selector that finds nothing prints nothing: each of them has something to compare.
          const found =
            plan !== undefined && [asked.deployments, asked.entries, asked.clusters].every((each) => each[0]);

          return found && JSON.stringify(asked) === JSON.stringify(shown) ? "agree" : { asked, shown };
        }, settleTimeout)
        .toBe("agree");
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  it(
    "says on the page of the IP addresses and on that of the runtime extensions that the project has none, with no notice (3)",
    async () => {
      const { session, frame } = opened();
      // What a page says in the place of its rows, once it read its kind, and that it shows no notice at that moment: no
      // mark of the page says that its other reads ended, so a notice that one of them brings later is not seen here.
      const saysNone = async (page: Locator, { pageTestId }: { readonly pageTestId: string }, words: string) => {
        await expect
          .poll(
            async () => (await page.getByTestId(`${pageTestId}-empty`).allTextContents()).map((text) => text.trim()),
            {
              timeout: 60 * 1000,
            },
          )
          .toEqual([words]);
        expect(await page.locator('[data-testid^="capi-notice-"]').allTextContents()).toEqual([]);
      };
      const addresses = await openIPAddressesPage(frame);

      await saysNone(addresses, IP_ADDRESS_LIST, "No IPAddressClaims in the selected namespaces");
      expect(await ipAddressRows(addresses)).toEqual([]);
      expect(await unclaimedNotice(addresses)).toBeNull();

      const extensions = await openRuntimeExtensionsPage(frame);

      await saysNone(extensions, EXTENSION_CONFIG_LIST, "No ExtensionConfigs in this cluster");
      expect(await extensionConfigRows(extensions)).toEqual([]);
      expect(await session.errors()).toEqual([]);
    },
    3 * 60 * 1000,
  );

  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on the Cluster freelens-capi-md, which the check of 4 sees",
    async () => {
      pending.set(`the planted label of ${MD}`, () => {
        real.kubectl([
          ...["patch", CLUSTER, MD, "--namespace", NAMESPACE, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name, label }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "Cluster" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the Clusters at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
        },
        { namespace: NAMESPACE, name: MD, label: PLANTED_LABEL },
      );
    },
  );

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (4; Safety)", () => {
    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
    expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
  });
});
