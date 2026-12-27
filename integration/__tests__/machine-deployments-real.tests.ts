/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the MachineDeployments and of the MachineSets on the real project (SPEC-0009, "With the real project",
// `machine-deployments-real.tests.ts`), a session of the real tier, which the job of the real project of
// test-environment.yaml runs in Freelens dev on each release of the integration tests, and nothing else runs
// (SPEC-0004, P33). It opens the cluster of the real project, whose workload cluster `freelens-capi-md` has one
// MachineDeployment (TESTING.md, "The real project"), and compares the two pages and the details of that
// MachineDeployment with what the tools of the project read through the scripts:
//
// 1. the row of the MachineDeployment, with the counters in the tooltip of its Replicas and in the section Replicas of
//    its details, and the rows of its MachineSets, against `kubectl get machinedeployments` and `kubectl get
//    machinesets` with `--output wide`: the Cluster, the counters and the version (`replicaRowDifferences` and
//    `replicaDetailDifferences` of `real-project-checks.ts`);
// 2. the MachineSets of the section Rollout against the rows that `clusterctl describe cluster freelens-capi-md` prints
//    under the MachineDeployment with `TREE_FLAGS`, with the Machines under each (`describedSetsDifferences`);
// 3. last, a rollout that the scripts start with `clusterctl alpha rollout restart`, with the page and the details open
//    and no reload, to its end. Each read of the page, its row and its details in one call, stands between two reads of
//    kubectl and agrees with one of them (`rolloutDifferences`): Rolling out in both when, and only when, `RollingOut`
//    is `True`, always with its duration, the MachineSet of the next revision with the word Current and the one before
//    it Old, the column Up to date and the counters. A state that lasts seconds is not waited for: a read that agrees
//    with neither is of a moment between them, and the case fails when no read agrees for a minute, or when no read met
//    Rolling out with both MachineSets. Once a read did, the Machines of each MachineSet on the page of the Machines
//    under its chip, against the owner references that kubectl reads; one that is gone by then is left out, and logged.
//    At the end the old MachineSet is gone from the table and from the page of the MachineSets, and the
//    MachineDeployment reads Idle with every Machine up to date (`rolloutEndProblems`). Then, also when a check failed,
//    the case waits until nothing of the rollout is left running and the Cluster is Healthy in its row, and fails
//    saying so when its time passes (`TEST_PLANT_FAILED_ROLLOUT` fails a check once the rollout is sent, and the case
//    logs that wait and fails on the planted check alone);
// 4. the frame sent no request but a GET, to any group, but the one of the metrics of the host
//    (`writesOfAnyGroup`), which `TEST_PLANT_WRITE`, a label patched on the MachineDeployment from the frame, makes
//    fail.
//
// The objects of the real project change as its controllers write them, so 1 and 2 read both sides again until they
// agree, five minutes at most each. The rollout has ten minutes, and the wait after it ten more, estimates until a run
// has measured them: the case logs the seconds of its rollout (TESTING.md, "Continuous integration").
//
// It writes to the cluster of the real project alone, through the scripts, which check the target before every
// request: `spec.rollout.after` of the MachineDeployment, whose controller then replaces its workers and its MachineSet
// by others of new names; and, planted, the label that its end removes. A run that is killed inside the rollout leaves
// it running, and the project ends it by itself.
//
// The development provider makes each Machine a container of the machine that runs the session, so an instance that
// comes or goes changes the network interfaces of that machine, and Chromium then aborts the requests that the frame
// has in flight, its watches, with `net::ERR_NETWORK_CHANGED`; the client of the host connects them again. As the
// sessions of the MachinePools and of the Machines do, this one leaves out of the errors those watches alone, from the
// rollout to the end of the wait (`expectNetworkChange`), and logs how many; it then compares the page again after that
// window, when it leaves nothing out. It fails on any other error that either process logs.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  installExtension,
  openExtensionPage,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { searchList } from "./list-page";
import {
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_SET_LIST,
  machineSetRows,
  openMachineDeploymentsPage,
  openMachineSetsPage,
  ROLLOUT_SET,
  readMachineDeploymentRow,
  readMachineSetRow,
  readRolloutSets,
  readValues,
  replicaDetailsOf,
  replicaRow,
} from "./machine-deployments-page";
import { openMachinesPage } from "./machines-page";
import {
  describedSetsDifferences,
  describedTree,
  OWNED_MACHINE_PATH,
  printedOwnedMachines,
  printedRollout,
  ROLLOUT_PATH,
  replicaDetailDifferences,
  replicaRowDifferences,
  rolloutDifferences,
  rolloutEndProblems,
  rolloutReadProblems,
  TREE_FLAGS,
  unsettledRollout,
  wideMachineDeployments,
  wideMachineSets,
} from "./real-project-checks";
import { requestLines } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";
import { tooltipLines } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";
import type { ListKind } from "./list-page";
import type {
  PrintedOwnedMachine,
  PrintedRollout,
  ShownReplicaRow,
  ShownRollout,
  WideMachineDeployment,
  WideMachineSet,
} from "./real-project-checks";

// The time within which the view and the tools agree on objects that the controllers still write.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };
// The end of the rollout on both sides, from before the write, and that of the wait after it, until nothing of it is
// left running (SPEC-0009, "With the real project").
const ROLLOUT_MILLISECONDS = 10 * 60 * 1000;
const SETTLED_MILLISECONDS = 10 * 60 * 1000;
// How long the reads of the page may agree with neither of the reads of kubectl around them.
const DISAGREEMENT_MILLISECONDS = 60 * 1000;

// The workload cluster of the real project with the MachineDeployment, in the namespace where `pnpm e2e:cluster:up`
// makes it.
const NAMESPACE = "default";
const MD = "freelens-capi-md";

// The kinds that the scripts read, each at the version that the views read.
const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const MACHINE_DEPLOYMENT = "machinedeployments.v1beta2.cluster.x-k8s.io";
const MACHINE_SET = "machinesets.v1beta2.cluster.x-k8s.io";
// The label of the project that names the Cluster of an object.
const OF_CLUSTER = ["--selector", `cluster.x-k8s.io/cluster-name=${MD}`, "--namespace", NAMESPACE];

// The counters of the section Replicas of the details, by the end of the test id of their values.
const COUNTERS = [
  ["Desired", "desired"],
  ["Current", "current"],
  ["Ready", "ready"],
  ["Available", "available"],
  ["Up to date", "up-to-date"],
] as const;

// The label that the planted write gives the MachineDeployment from the frame.
const PLANTED_LABEL = "freelens-capi-planted";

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

describe.skipIf(project === undefined)(
  "the MachineDeployment of the real project, against kubectl and clusterctl",
  () => {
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

    // The page of the MachineSets with the whole list, no search kept from before.
    async function openWholeSetsPage(): Promise<Locator> {
      const page = await openMachineSetsPage(opened().frame);

      await searchList(page, "");
      return page;
    }

    // The one MachineDeployment of `freelens-capi-md`, as the table of kubectl prints it now.
    function printedDeployment(): WideMachineDeployment {
      const deployments = wideMachineDeployments(
        real.kubectl(["get", MACHINE_DEPLOYMENT, ...OF_CLUSTER, "--output", "wide"]),
      );

      if (deployments.length !== 1) {
        throw new Error(`kubectl prints ${deployments.length} MachineDeployments of ${MD}, not one`);
      }
      return deployments[0];
    }

    function printedSets(): WideMachineSet[] {
      const sets = wideMachineSets(real.kubectl(["get", MACHINE_SET, ...OF_CLUSTER, "--output", "wide"]));

      if (sets.length === 0) throw new Error(`kubectl prints no MachineSet of ${MD}`);
      return sets;
    }

    // The MachineDeployment and its MachineSets, in one request of kubectl.
    function rolloutNow(): PrintedRollout {
      return printedRollout(
        real.kubectl([
          ...["get", `${MACHINE_DEPLOYMENT},${MACHINE_SET}`, ...OF_CLUSTER],
          ...["--output", `jsonpath=${ROLLOUT_PATH}`],
        ]),
      );
    }

    function machinesNow(): PrintedOwnedMachine[] {
      return printedOwnedMachines(
        real.kubectl(["get", MACHINE, ...OF_CLUSTER, "--output", `jsonpath=${OWNED_MACHINE_PATH}`]),
      );
    }

    // The row of an object of either list, as its reader reads it, with the lines of the tooltip of its Replicas.
    async function shownRow(
      page: Locator,
      list: ListKind,
      name: string,
      read: (page: Locator, name: string) => Promise<Omit<ShownReplicaRow, "replicasLines">>,
    ): Promise<ShownReplicaRow> {
      const { session, frame } = opened();
      const row = await replicaRow(page, list, name);
      const replicasLines = await tooltipLines(frame, session.window, row.getByTestId(`${list.cellTestId}-replicas`));

      return { ...(await read(page, name)), replicasLines };
    }

    // The page of the MachineDeployments with the details of one open, by their address, their Status section drawn, over
    // its row, which the search of its name keeps: the host keeps the last search of a list, that of another session of
    // the application too (`list-search.ts`).
    async function openDetails(name: string): Promise<Locator> {
      const { frame } = opened();

      await replicaRow(await openMachineDeploymentsPage(frame), MACHINE_DEPLOYMENT_LIST, name);
      await openMachineDeploymentsPage(frame, { details: `${NAMESPACE}/${name}` });
      return replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, name);
    }

    // The row of the MachineDeployment and its details over the page that is open, with no address opened, in one call
    // in the page, which runs as one task, so that no answer of a watch comes between the cells.
    async function shownRollout(name: string): Promise<ShownRollout> {
      const read = await opened().frame.evaluate(
        ({ page, drawer, attribute, address, cell, set, counters }) => {
          const row = document
            .querySelector(`[data-testid="${page}-page"] [${attribute}="${address}"]`)
            ?.closest(".TableRow");
          const view = document.querySelector(`[data-testid="${drawer}-view"]`);

          if (!row || !view) return undefined;

          const words = (found: Element | null | undefined) => (found?.textContent ?? "").replace(/\s+/g, " ").trim();
          const one = (within: Element, testId: string) => within.querySelector(`[data-testid="${testId}"]`);
          const marks = (within: Element, testId: string) =>
            [...within.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`)].map((mark) => ({
              word: mark.dataset.word ?? "",
              text: words(mark),
            }));

          return {
            replicas: words(one(row, `${cell}-replicas`)),
            upToDate: words(one(row, `${cell}-up-to-date`)),
            version: words(one(row, `${cell}-version`)),
            activities: marks(row, `${cell}-activity`),
            detailActivities: marks(view, "capi-details-activity"),
            counters: counters.map(
              ([label, end]) => [label, words(one(view, `${cell}-counter-${end}-value`))] as [string, string],
            ),
            revision: words(one(view, `${cell}-revision`)?.querySelector(":scope > .value")),
            sets: [...view.querySelectorAll(`[data-testid="${set}"]`)].map((each) => ({
              revision: words(one(each, `${set}-revision`)),
              name: words(one(each, `${set}-name`)),
              replicas: words(one(each, `${set}-replicas`)),
              version: words(one(each, `${set}-version`)),
            })),
          };
        },
        {
          page: MACHINE_DEPLOYMENT_LIST.pageTestId,
          drawer: `${MACHINE_DEPLOYMENT_LIST.cellTestId}-details`,
          attribute: MACHINE_DEPLOYMENT_LIST.nameAttribute,
          address: `${NAMESPACE}/${name}`,
          cell: MACHINE_DEPLOYMENT_LIST.cellTestId,
          set: ROLLOUT_SET,
          counters: COUNTERS.map(([label, end]) => [label, end]),
        },
      );

      if (read === undefined) throw new Error(`The row of ${name}, or its details, are not drawn`);
      return { ...read, counters: new Map(read.counters) };
    }

    // The names of the Machines that the page of the Machines lists now under the chip of a MachineSet, its page open;
    // the page of a MachineSet with no Machine has no row.
    async function listedMachines(page: Locator): Promise<string[]> {
      return page.evaluate((element) =>
        [...element.querySelectorAll<HTMLElement>("[data-capi-machine]")].map((name) =>
          (name.dataset.capiMachine ?? "").replace(/^.*\//, ""),
        ),
      );
    }

    // The Machines of a MachineSet on the page of the Machines, under the chip that the count of its row opens (P10),
    // against the owner references that kubectl reads, each side read again for a minute at most until they agree. What
    // the log says of it: one that the rollout has deleted meanwhile is left out.
    async function comparedMachines(name: string): Promise<string> {
      const { frame } = opened();
      const page = await openMachinesPage(frame, { owner: `cluster.x-k8s.io/MachineSet/${NAMESPACE}/${name}` });
      const chip = frame.getByTestId("capi-machines-owner-chip");

      await searchList(page, "");
      await chip.waitFor({ timeout: 60 * 1000 });
      expect(await chip.getAttribute("aria-label"), "the chip of the page of the Machines").toBe(
        `Remove the filter by MachineSet ${name}`,
      );

      let said = "";

      await expect
        .poll(
          async () => {
            if (!rolloutNow().sets.some((set) => set.name === name)) {
              said = `${name} was gone before its Machines were compared`;
              return [];
            }

            const printed = machinesNow().flatMap((machine) => (machine.controller === name ? [machine.name] : []));
            const listed = await listedMachines(page);

            said = `${name} with ${printed.length} Machines, as kubectl`;
            return printed.sort().join(", ") === listed.sort().join(", ")
              ? []
              : [
                  `the page of the Machines lists ${listed.join(", ") || "none"} under the chip of ${name}, and kubectl reads ${printed.join(", ") || "none"}`,
                ];
          },
          { timeout: 60 * 1000, interval: 1000 },
        )
        .toEqual([]);
      return said;
    }

    // The word of the health of the Cluster in its row, on the page of the Clusters that is open.
    async function clusterHealth(): Promise<string> {
      const { frame } = opened();
      const row = frame
        .getByTestId("capi-clusters-page")
        .locator(".TableRow")
        .filter({ has: frame.locator(`[data-capi-cluster="${NAMESPACE}/${MD}"]`) })
        .first();

      return (
        (
          await row
            .getByTestId("capi-cluster-health")
            .first()
            .textContent({ timeout: 30 * 1000 })
        )?.trim() ?? ""
      );
    }

    beforeAll(async () => {
      session = await connectApp();
      // Every request of the renderer from the start of the session, those of the frame of the cluster included, for
      // the check of 4.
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
      // The writes that a case could not undo, each tried whatever the others did.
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
      "lists the MachineDeployment of freelens-capi-md and its MachineSets, and counts in the details, as kubectl get prints them with --output wide: the Cluster, the five counters and the version (1)",
      async () => {
        await expect
          .poll(async () => {
            const deployment = printedDeployment();
            const page = await openMachineDeploymentsPage(opened().frame);
            const row = await shownRow(page, MACHINE_DEPLOYMENT_LIST, deployment.name, readMachineDeploymentRow);
            const testIds = COUNTERS.map(
              ([label, end]) => [label, `${MACHINE_DEPLOYMENT_LIST.cellTestId}-counter-${end}-value`] as const,
            );
            const values = await readValues(
              await openDetails(deployment.name),
              testIds.map(([, testId]) => testId),
            );

            return [
              ...replicaRowDifferences(deployment, row),
              ...replicaDetailDifferences(
                deployment,
                new Map(testIds.map(([label, testId]) => [label, values[testId] ?? ""])),
              ),
            ];
          }, settleTimeout)
          .toEqual([]);

        await expect
          .poll(async () => {
            const sets = printedSets();
            const page = await openWholeSetsPage();
            const listed = (await machineSetRows(page)).filter(({ cluster }) => cluster === MD).map(({ name }) => name);
            const names = sets.map(({ name }) => name);
            const differences =
              listed.sort().join(", ") === names.sort().join(", ")
                ? []
                : [`the list shows the MachineSets ${listed.join(", ") || "none"}, and kubectl ${names.join(", ")}`];

            for (const set of sets.filter(({ name }) => listed.includes(name))) {
              differences.push(
                ...replicaRowDifferences(set, await shownRow(page, MACHINE_SET_LIST, set.name, readMachineSetRow)),
              );
            }
            return differences;
          }, settleTimeout)
          .toEqual([]);
        expect(await opened().session.errors()).toEqual([]);
      },
      // The two polls, five minutes at most each, and their last readings.
      12 * 60 * 1000,
    );

    it(
      "shows in the section Rollout of its details the MachineSets that clusterctl describe cluster prints under it, with their replicas, their versions and as many Machines (2)",
      async () => {
        await expect
          .poll(async () => {
            const { name } = printedDeployment();
            const described = describedTree(await real.describeCluster(MD, TREE_FLAGS));

            return describedSetsDifferences(described, name, await readRolloutSets(await openDetails(name)));
          }, settleTimeout)
          .toEqual([]);
        expect(await opened().session.errors()).toEqual([]);
      },
      7 * 60 * 1000,
    );

    // Before the rollout, so that the rollout is the last write of the session.
    it.runIf(process.env.TEST_PLANT_WRITE)(
      "plants a write from the frame of the cluster, a label on the MachineDeployment of freelens-capi-md, which the check of 4 sees",
      async () => {
        const { name } = printedDeployment();

        pending.set(`the planted label of ${name}`, () => {
          real.kubectl([
            ...["patch", MACHINE_DEPLOYMENT, name, "--namespace", NAMESPACE, "--type", "merge"],
            ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
          ]);
        });
        await opened().frame.evaluate(
          async ({ namespace, name, label }) => {
            const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
              (item) => item.kind === "MachineDeployment" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
            );

            if (!api) throw new Error("The host registered no API of the MachineDeployments at v1beta2");
            await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
          },
          { namespace: NAMESPACE, name, label: PLANTED_LABEL },
        );
      },
    );

    it(
      "follows a rollout of the MachineDeployment that the scripts start, with its details open and no reload, to the end that kubectl reads: Rolling out with its duration, the new MachineSet Current and the one before it Old, the counters, the Machines of each, then one MachineSet and Idle (3)",
      async () => {
        const { session: app, frame } = opened();
        const seconds = (from: number) => ((Date.now() - from) / 1000).toFixed(1);
        const left = (deadline: number) => ({ timeout: Math.max(deadline - Date.now(), 1000), interval: 1000 });
        const deadline = Date.now() + ROLLOUT_MILLISECONDS;

        // Nothing of the project may still be moving, or the case would take the end of that for the end of its own.
        await expect
          .poll(() => unsettledRollout(rolloutNow(), machinesNow()), {
            ...left(deadline),
            message: `${MD} at rest before the rollout`,
          })
          .toEqual([]);

        const before = rolloutNow();
        const { name } = before.deployment;
        const old = before.sets.map((set) => set.name);
        // The time at which the document of the frame started, which a reload changes.
        const documentStart = () => frame.evaluate(() => performance.timeOrigin);
        const startedAt = await documentStart();
        // What the reads of the page held.
        const reads = { all: 0, agreed: 0, rolling: 0, both: 0, agreedAt: Date.now(), problems: [] as string[] };
        const machinesOfSets: string[] = [];

        // The page with the details open before the write, which its watches follow.
        await openDetails(name);

        const leftOutBefore = app.networkChangesLeftOut().length;
        const endNetworkChange = app.expectNetworkChange(new URL(frame.url()).host);
        let sent = false;
        let failure: { readonly error: unknown } | undefined;

        try {
          await real.restartRollout(name);
          sent = true;

          const sentAt = Date.now();

          // TEST_PLANT_FAILED_ROLLOUT: a check that fails once the rollout is sent, after which the end of the case
          // waits for the project to be at rest again.
          if (process.env.TEST_PLANT_FAILED_ROLLOUT) {
            throw new Error(`Planted: a check failed with the rollout of ${name} sent`);
          }

          reads.agreedAt = sentAt;
          for (;;) {
            const first = rolloutNow();
            const shown = await shownRollout(name);
            const second = rolloutNow();
            const differences = [first, second].map((printed) => rolloutDifferences(printed, shown));
            const agreed = differences.some((each) => each.length === 0);
            const rolling = shown.activities.some(({ word }) => word === "Rolling out");

            reads.all += 1;
            reads.problems.push(...rolloutReadProblems(shown));
            if (agreed) {
              reads.agreed += 1;
              reads.agreedAt = Date.now();
              if (rolling) reads.rolling += 1;
            } else if (Date.now() - reads.agreedAt > DISAGREEMENT_MILLISECONDS) {
              throw new Error(
                `No read of the page of ${name} agreed with kubectl for ${DISAGREEMENT_MILLISECONDS / 1000} s; the last: ${differences[1].join("; ")}`,
              );
            }

            // The new MachineSet, Current, over the one before it, Old, as kubectl reads both, while the rollout runs.
            if (agreed && rolling && shown.sets.length > 1 && shown.sets[0].revision.endsWith(" Current")) {
              reads.both += 1;
              if (reads.both === 1) {
                console.log(
                  `met ${seconds(sentAt)} s after the rollout was sent: ${shown.activities.map(({ text }) => text).join(", ")}; up to date ${shown.upToDate}; ${shown.sets.map((set) => `${set.name} ${set.revision} ${set.replicas}`).join("; ")}`,
                );
                // The page of the Machines takes the place of this one, and the details open again after it.
                for (const set of shown.sets) machinesOfSets.push(await comparedMachines(set.name));
                await openDetails(name);
                reads.agreedAt = Date.now();
              }
            }

            const problems = rolloutEndProblems(before, second, machinesNow(), shown);

            if (problems.length === 0) break;
            if (Date.now() > deadline) {
              throw new Error(
                `The rollout of ${name} did not end within ${ROLLOUT_MILLISECONDS / 1000} s: ${problems.join("; ")}`,
              );
            }
            await new Promise((resolve) => setTimeout(resolve, 1000));
          }

          console.log(`measured: the rollout of ${name} over in its page and in kubectl ${seconds(sentAt)} s after it`);
          expect(reads.both, "the reads that met Rolling out with both MachineSets").toBeGreaterThan(0);
          expect(reads.problems, "a duration after Rolling out, and one Current at most").toEqual([]);
          // No reload between the write and the end: what the page shows came through its watches.
          expect(await documentStart(), "the start of the document of the frame").toBe(startedAt);

          // The page of the MachineSets, and the Machines of the one that is left.
          const page = await openWholeSetsPage();
          const { sets } = rolloutNow();

          await expect
            .poll(
              async () =>
                (await machineSetRows(page))
                  .filter(({ cluster }) => cluster === MD)
                  .map((set) => `${set.name} ${set.revision}`),
              left(deadline),
            )
            .toEqual(sets.map((set) => `${set.name} ${set.revision} Current`));
          for (const set of sets) machinesOfSets.push(await comparedMachines(set.name));
        } catch (error) {
          failure = { error };
        }
        console.log(
          `the page of ${name}: ${reads.all} reads, ${reads.agreed} agreed with kubectl, ${reads.rolling} of them met Rolling out, ${reads.both} with both MachineSets; the Machines under the chips: ${machinesOfSets.join("; ") || "not compared"}`,
        );

        // The wait, also when a check failed: nothing of the rollout left running, and the Cluster Healthy in its row,
        // so that no session after this one meets it. A rollout that was sent has not begun while the MachineSet of
        // before is still there. What fails here never hides what failed before it.
        const waitedFrom = Date.now();
        const settledBy = waitedFrom + SETTLED_MILLISECONDS;
        let last: string[] = ["never read"];

        try {
          await openExtensionPage(frame, "clusters");
          await searchList(frame.getByTestId("capi-clusters-page"), "");
          await expect
            .poll(async () => {
              last = unsettledRollout(rolloutNow(), machinesNow(), sent ? old : []);

              const health = await clusterHealth();

              if (health !== "Healthy") last = [...last, `the Cluster ${MD} reads "${health}" in its row, not Healthy`];
              return last;
            }, left(settledBy))
            .toEqual([]);
          console.log(
            `measured: nothing of the rollout left running, and ${MD} Healthy in its row, ${seconds(waitedFrom)} s after`,
          );
        } catch (error) {
          const said = `${name} was not at rest within ${SETTLED_MILLISECONDS / 1000} s after its rollout: ${last.join("; ")}`;

          if (failure === undefined) failure = { error: new Error(said, { cause: error }) };
          else
            console.error(`After a failed check, ${said}: ${error instanceof Error ? error.message : String(error)}`);
        } finally {
          endNetworkChange();
          console.log(
            `measured: ${app.networkChangesLeftOut().length - leftOutBefore} watches of the frame that a change of the network of the machine aborted, left out of the errors from the rollout to the end of the wait`,
          );
        }

        if (failure !== undefined) throw failure.error;

        // After the window, when no error is left out any more, the page is that of the MachineDeployment as kubectl
        // reads it.
        await openDetails(name);
        await expect
          .poll(async () => rolloutDifferences(rolloutNow(), await shownRollout(name)), {
            timeout: 60 * 1000,
            interval: 1000,
          })
          .toEqual([]);
        expect(await opened().session.errors()).toEqual([]);
      },
      // Ten minutes for the rollout, ten for the wait after it, one for the last comparison, and the last readings.
      ROLLOUT_MILLISECONDS + SETTLED_MILLISECONDS + 5 * 60 * 1000,
    );

    it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (4; Safety)", () => {
      const requests = recorder?.requests() ?? [];
      const writes = writesOfAnyGroup(requests);

      console.log(`the check of Safety read ${requests.length} requests`);
      expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
      expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
    });
  },
);
