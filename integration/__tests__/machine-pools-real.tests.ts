/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the MachinePools on the real project (SPEC-0010, "With the real project",
// `machine-pools-real.tests.ts`), a session of the real tier, which the job of the real project of test-environment.yaml
// runs in Freelens dev on each release of the integration tests, and nothing else runs (SPEC-0004, P33). It opens the
// cluster of the real project, whose workload cluster `freelens-capi-mp` has one MachinePool of one replica, with a
// Machine, since the development provider keeps them, and a Node that never becomes ready (TESTING.md, "The real
// project"), and compares the page of the MachinePools and the details of that pool with what the tools of the project
// read through the scripts:
//
// 1. the row of the pool, with the counters in the tooltip of its Replicas and the names in that of its Nodes, against
//    `kubectl get machinepools` with a jsonpath: the replicas asked, the four counters of the status, the version of its
//    template and the names of its node references (`machinePoolDifferences` of `real-project-checks.ts`);
// 2. the section Machines of its details against `clusterctl describe cluster freelens-capi-mp` with `TREE_FLAGS`: the
//    Machines under the row of the pool are as many as the section counts and those that the page of the Machines lists
//    under the chip of the pool; and the kind after the count against `status.infrastructureMachineKind` of its
//    DevMachinePool, read with a jsonpath (`poolMachinesDifferences`);
// 3. its health, Unhealthy in the list and in the details, with an issue of its Machine, a condition whose status is the
//    one that the scripts read of it (`poolHealthProblems`);
// 4. last, a scale through the scripts, which set the replicas of the pool in the topology of the Cluster to 2, and the
//    end of it on both sides: 2 asked, 2 current, two node references and two Machines, under the same names, the row
//    with no reload of its page, and Desired "set by the topology of its Cluster" with the new number. Scaling up is a
//    state of seconds on the development provider, so the case does not wait for it: at each read it hovers the cell
//    Replicas, then reads the Activity and the open tooltip in one call in the page, and Scaling up must be there when,
//    and only when, Current is below Desired in that tooltip (`scaleOfRow`); the run logs whether it met one. At its
//    end, also when a check failed, the case sets the replicas back to 1 and waits for the project to be as before
//    (`TEST_PLANT_FAILED_SCALE` fails a check once the scale is sent, and the case logs that wait and fails on the
//    planted check alone);
// 5. the frame sent no request but a GET, to any group, but the one of the metrics of the host
//    (`writesOfAnyGroup`), which `TEST_PLANT_WRITE`, a label patched on the MachinePool from the frame, makes fail.
//
// The objects of the real project change as its controllers write them, so 1 to 3 read both sides again until they
// agree, five minutes at most each. The scale has five minutes and the way back ten.
//
// It writes to the cluster of the real project alone, through the scripts, which check the target before every
// request: the replicas of the pool in the topology of `freelens-capi-mp`, 2 and then 1 again, which leaves one Machine
// and one Node, maybe not those that it found, with the same health, since no Node of that Cluster becomes ready; and,
// planted, the label that its end removes. A run that is killed inside the scale leaves the pool at 2 replicas, a state
// that the other sessions read and compare as any other.
//
// The development provider makes each Machine a container of the machine that runs the session, so an instance that
// comes or goes changes the network interfaces of that machine, and Chromium then aborts the requests that the frame has
// in flight, its watches, with `net::ERR_NETWORK_CHANGED`; the client of the host connects them again. As the session of
// the Machines does over the deletion of a worker, this one leaves out of the errors those watches alone, from the scale
// to the end of the way back (`expectNetworkChange`), and logs how many; it then reads the row again after that window,
// when it leaves nothing out. It fails on any other error that either process logs.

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
import {
  MACHINE_POOL_LIST,
  machinePoolDetailsOf,
  machinePoolRow,
  openMachinePoolsPage,
  readMachinePoolRow,
} from "./machine-pools-page";
import { machineRows, openMachinesPage } from "./machines-page";
import {
  describedMachinesOf,
  describedTree,
  desiredProblem,
  MACHINE_POOL_PATH,
  machinePoolDifferences,
  poolHealthProblems,
  poolMachinesDifferences,
  printedMachinePools,
  scaleEndProblems,
  scaleOfRow,
  TREE_FLAGS,
} from "./real-project-checks";
import { requestLines } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";
import { tooltipLines } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";
import type { PrintedMachinePool, ShownMachinePool } from "./real-project-checks";

// The time within which the view and the tools agree on objects that the controllers still write.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };
// The end of the scale to 2 on both sides, from the write, and that of the way back to 1 (SPEC-0010, "With the real
// project").
const SCALE_MILLISECONDS = 5 * 60 * 1000;
const BACK_MILLISECONDS = 10 * 60 * 1000;

// The workload cluster of the real project with the MachinePool, in the namespace where `pnpm e2e:cluster:up` makes it.
const NAMESPACE = "default";
const MP = "freelens-capi-mp";

// The kinds that the scripts read, each at the version that the views read.
const CLUSTER = "clusters.v1beta2.cluster.x-k8s.io";
const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const MACHINE_POOL = "machinepools.v1beta2.cluster.x-k8s.io";
const DEV_MACHINE = "devmachines.v1beta2.infrastructure.cluster.x-k8s.io";
const DEV_MACHINE_POOL = "devmachinepools.v1beta2.infrastructure.cluster.x-k8s.io";
// The labels of the project that name the Cluster of an object, and the MachinePool of a Machine and of its DevMachine
// (cluster-api:api/core/v1beta2/machine_types.go:46-48).
const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";
const POOL_NAME_LABEL = "cluster.x-k8s.io/pool-name";

// The label that the planted write gives the MachinePool from the frame.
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

describe.skipIf(project === undefined)("the MachinePool of the real project, against kubectl and clusterctl", () => {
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

  // A jsonpath of kubectl on the cluster of the real project, through the scripts: the fields that it names alone.
  function jsonpath(args: readonly string[], path: string): string {
    return real.kubectl([...args, "--namespace", NAMESPACE, "--output", `jsonpath=${path}`]);
  }

  // The one MachinePool of `freelens-capi-mp`, as kubectl reads it now.
  function printedPool(): PrintedMachinePool {
    const pools = printedMachinePools(
      jsonpath(["get", MACHINE_POOL, "--selector", `${CLUSTER_NAME_LABEL}=${MP}`], MACHINE_POOL_PATH),
    );

    if (pools.length !== 1) throw new Error(`kubectl prints ${pools.length} MachinePools of ${MP}, not one`);
    return pools[0];
  }

  // The Machines of the pool, or their DevMachines, by the label of the project, each with whether it is deleting.
  function ofPool(kind: string, pool: string): { name: string; deleting: boolean }[] {
    return jsonpath(
      ["get", kind, "--selector", `${POOL_NAME_LABEL}=${pool}`],
      '{range .items[*]}{.metadata.name}{" "}{.metadata.deletionTimestamp}{"\\n"}{end}',
    )
      .split("\n")
      .filter((line) => line.trim() !== "")
      .map((line) => {
        const [name, deletion] = line.trim().split(" ");

        return { name, deleting: (deletion ?? "") !== "" };
      });
  }

  // The row of the pool on the page that is open, with no address opened: the names in the tooltip of its Nodes, then,
  // with the pointer on its cell Replicas, the cells and the open tooltip in one call in the page, which runs as one
  // task, so that no answer of a watch changes the page between the reads (SPEC-0010, "With the real project").
  async function shownPool(page: Locator, name: string): Promise<ShownMachinePool> {
    const { session, frame } = opened();
    const row = await machinePoolRow(page, name);
    const nodeNames = (
      await tooltipLines(frame, session.window, row.getByTestId(`${MACHINE_POOL_LIST.cellTestId}-nodes`))
    ).flatMap((line) => line.split("\n"));

    await tooltipLines(frame, session.window, row.getByTestId(`${MACHINE_POOL_LIST.cellTestId}-replicas`));

    const read = await page.evaluate(
      (element, { attribute, address, cell }) => {
        const row = element.querySelector(`[${attribute}="${address}"]`)?.closest(".TableRow");
        const tooltip = document.querySelector('[role="tooltip"].visible');

        if (!row || !tooltip) return undefined;

        const text = (id: string) => (row.querySelector(`[data-testid="${cell}-${id}"]`)?.textContent ?? "").trim();

        return {
          replicas: text("replicas"),
          nodes: text("nodes"),
          version: text("version"),
          activities: [...row.querySelectorAll<HTMLElement>(`[data-testid="${cell}-activity"]`)].map(
            (mark) => mark.dataset.word ?? "",
          ),
          replicasLines: [...tooltip.querySelectorAll(":scope > div > div")].map((line) =>
            (line.textContent ?? "").trim(),
          ),
        };
      },
      {
        attribute: MACHINE_POOL_LIST.nameAttribute,
        address: `${NAMESPACE}/${name}`,
        cell: MACHINE_POOL_LIST.cellTestId,
      },
    );

    // The row drawn again under the pointer takes its tooltip away: the poll reads again.
    if (read === undefined) throw new Error(`The row of ${name}, or the tooltip of its Replicas, is not drawn`);
    return { name, nodeNames: nodeNames.filter((node) => node !== "0"), ...read };
  }

  // The names of the Machines that the page of the Machines lists under the chip of the pool, as the count of the
  // section Machines of its details opens it (SPEC-0010, P3, P9).
  async function listedMachines(pool: string): Promise<string[]> {
    const { frame } = opened();
    const page = await openMachinesPage(frame, { owner: `cluster.x-k8s.io/MachinePool/${NAMESPACE}/${pool}` });
    const chip = frame.getByTestId("capi-machines-owner-chip");

    await chip.waitFor({ timeout: 60 * 1000 });

    const label = (await chip.getAttribute("aria-label")) ?? "";

    if (label !== `Remove the filter by MachinePool ${pool}`) {
      throw new Error(`The chip of the page of the Machines reads "${label}", not the filter by MachinePool ${pool}`);
    }
    return (await machineRows(page)).map((row) => row.name);
  }

  // The details of the pool, by their address, with their Status section drawn.
  async function detailsView(pool: string): Promise<Locator> {
    const { frame } = opened();

    await openMachinePoolsPage(frame, { details: `${NAMESPACE}/${pool}` });
    return machinePoolDetailsOf(frame, pool);
  }

  // The text of an element of a view, empty when it is not there.
  async function textOf(view: Locator, testId: string): Promise<string> {
    const found = view.getByTestId(testId);

    return (await found.count()) === 0 ? "" : ((await found.first().textContent()) ?? "").trim();
  }

  // The replicas of the pool in the topology of its Cluster, through the scripts: the entry by its name, which the write
  // tests again as it changes it, so that it never writes another one.
  function scaleTopology(entry: string, replicas: number): void {
    const names = jsonpath(["get", CLUSTER, MP], "{.spec.topology.workers.machinePools[*].name}").trim().split(/\s+/);
    const index = names.indexOf(entry);

    if (index === -1) throw new Error(`The topology of ${MP} holds no MachinePool ${entry}: ${names.join(", ")}`);

    const path = `/spec/topology/workers/machinePools/${index}`;

    real.kubectl([
      ...["patch", CLUSTER, MP, "--namespace", NAMESPACE, "--type", "json"],
      ...[
        "--patch",
        JSON.stringify([
          { op: "test", path: `${path}/name`, value: entry },
          { op: "replace", path: `${path}/replicas`, value: replicas },
        ]),
      ],
    ]);
  }

  beforeAll(async () => {
    session = await connectApp();
    // Every request of the renderer from the start of the session, those of the frame of the cluster included, for the
    // check of 5.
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
    "lists the MachinePool of freelens-capi-mp as kubectl get machinepools reads it with a jsonpath: the replicas asked, the four counters, the version and the names of its Nodes (1)",
    async () => {
      const page = await openMachinePoolsPage(opened().frame);

      // The view and the tool, each read again until they agree: what differs, empty once they do.
      await expect
        .poll(async () => {
          const printed = printedPool();

          return machinePoolDifferences(printed, await shownPool(page, printed.name));
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    // The poll, five minutes at most, and its last reading.
    7 * 60 * 1000,
  );

  it(
    "counts in the section Machines of its details, and lists on the page of the Machines under the chip of the pool, the Machines that clusterctl describe cluster prints under it, of the kind that its infrastructure pool names (2)",
    async () => {
      await expect
        .poll(async () => {
          const pool = printedPool();
          const described = describedMachinesOf(describedTree(await real.describeCluster(MP, TREE_FLAGS)), pool.name);
          const kind = jsonpath(
            ["get", DEV_MACHINE_POOL, pool.infrastructure ?? ""],
            "{.status.infrastructureMachineKind}",
          ).trim();
          const view = await detailsView(pool.name);

          // The count takes the place of the spinner once the Machines are read.
          await view.getByTestId("capi-machine-pool-open-machines").waitFor({ timeout: 60 * 1000 });

          const count = await textOf(view, "capi-machine-pool-open-machines");
          const keptAs = await textOf(view, "capi-machine-pool-machines-kept-as");

          return poolMachinesDifferences(described, kind, { count, keptAs, listed: await listedMachines(pool.name) });
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  it(
    "says the MachinePool Unhealthy in the list and in its details, with an issue of its Machine whose status is that of the condition that the scripts read (3)",
    async () => {
      await expect
        .poll(async () => {
          const pool = printedPool();
          const conditions = new Map(
            ofPool(MACHINE, pool.name).map(({ name }) => [
              name,
              new Map(
                jsonpath(["get", MACHINE, name], '{range .status.conditions[*]}{.type}{"="}{.status}{" "}{end}')
                  .split(" ")
                  .filter((each) => each !== "")
                  .map((each) => each.split("=") as [string, string]),
              ),
            ]),
          );
          const listed = await readMachinePoolRow(await openMachinePoolsPage(opened().frame), pool.name);
          const view = await detailsView(pool.name);
          const health = await textOf(view, "capi-details-health");
          const issues = (await view.getByTestId("capi-details-issue").allTextContents()).map((issue) => issue.trim());

          return [
            ...(listed.health === "Unhealthy" ? [] : [`the list says ${listed.health}, not Unhealthy`]),
            ...poolHealthProblems(health, issues, conditions),
          ];
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    7 * 60 * 1000,
  );

  // Before the scale, so that the scale is the last write of the session.
  it.runIf(process.env.TEST_PLANT_WRITE)(
    "plants a write from the frame of the cluster, a label on the MachinePool of freelens-capi-mp, which the check of 5 sees",
    async () => {
      const { name } = printedPool();

      pending.set(`the planted label of ${name}`, () => {
        real.kubectl([
          ...["patch", MACHINE_POOL, name, "--namespace", NAMESPACE, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
        ]);
      });
      await opened().frame.evaluate(
        async ({ namespace, name, label }) => {
          const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
            (item) => item.kind === "MachinePool" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
          );

          if (!api) throw new Error("The host registered no API of the MachinePools at v1beta2");
          await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
        },
        { namespace: NAMESPACE, name, label: PLANTED_LABEL },
      );
    },
  );

  it(
    "follows a scale of the MachinePool to 2 in the topology of its Cluster, with no reload, to the end that kubectl reads, two replicas, two Nodes and two Machines, with Scaling up when, and only when, Current is below Desired, and back to 1 (4)",
    async () => {
      const { session: app, frame } = opened();
      const before = printedPool();
      const { name, topologyName } = before;

      expect(topologyName, `the entry of the topology of ${MP} that ${name} comes from`).toBeDefined();
      expect(
        { desired: before.desired, current: before.current, machines: ofPool(MACHINE, name).length },
        `${name} before the scale`,
      ).toEqual({ desired: 1, current: 1, machines: 1 });

      const entry = topologyName as string;
      const back = `the scale of ${name} to 2`;
      // What the reads of the row held: how many had Current below Desired, and what was wrong with their Activity.
      const scale = { reads: 0, below: 0, problems: [] as string[] };
      // What is not yet as the scale leaves it, on both sides, from the row alone or with the Machines of the page under
      // the chip, which is another page.
      const unsettled = async (wanted: number, page: Locator, machines?: readonly string[]): Promise<string[]> => {
        const shown = await shownPool(page, name);
        const { desired, current, problem } = scaleOfRow(shown);

        scale.reads += 1;
        if (current < desired) scale.below += 1;
        if (problem !== undefined) scale.problems.push(problem);

        const printed = printedPool();
        const row = shown.replicasLines.find((line) => line.startsWith("Desired: ")) ?? "";

        return [
          ...scaleEndProblems(
            wanted,
            {
              desired: printed.desired,
              current: printed.current,
              nodes: printed.nodes,
              machines: ofPool(MACHINE, name).map((machine) => machine.name),
            },
            { desired, current, nodes: shown.nodeNames, machines },
          ),
          ...[desiredProblem(row, wanted)].filter((each) => each !== undefined),
        ];
      };
      const seconds = (from: number) => ((Date.now() - from) / 1000).toFixed(1);
      const left = (deadline: number) => ({ timeout: Math.max(deadline - Date.now(), 1000), interval: 1000 });

      // The page opened before the write, which its watch follows.
      let page = await openMachinePoolsPage(frame);

      await machinePoolRow(page, name);

      const leftOutBefore = app.networkChangesLeftOut().length;
      const endNetworkChange = app.expectNetworkChange(new URL(frame.url()).host);
      let failure: { readonly error: unknown } | undefined;

      pending.set(back, () => scaleTopology(entry, 1));
      try {
        const sentAt = Date.now();
        const deadline = sentAt + SCALE_MILLISECONDS;

        scaleTopology(entry, 2);
        // TEST_PLANT_FAILED_SCALE: a check that fails once the scale is sent, after which the end of the case sets the
        // replicas back and waits for the project as it was.
        if (process.env.TEST_PLANT_FAILED_SCALE) {
          throw new Error(`Planted: a check failed with ${name} scaled to 2`);
        }

        await expect.poll(() => unsettled(2, page), left(deadline)).toEqual([]);
        console.log(`measured: ${name} at 2 in its row and in kubectl ${seconds(sentAt)} s after the scale`);
        console.log(
          scale.below > 0
            ? `${scale.below} of the ${scale.reads} reads of the row met Current below Desired`
            : `none of the ${scale.reads} reads of the row met Current below Desired: this run did not see Scaling up`,
        );
        expect(scale.problems, "Scaling up when, and only when, Current is below Desired").toEqual([]);

        // The Machines, on their own page, against those that the scripts read, then the row Desired of the details.
        await expect
          .poll(async () => {
            const machines = await listedMachines(name);

            page = await openMachinePoolsPage(frame);
            return unsettled(2, page, machines);
          }, left(deadline))
          .toEqual([]);

        const view = await detailsView(name);

        expect(
          desiredProblem(await textOf(view, "capi-machine-pool-counter-desired"), 2),
          "the row Desired of the details",
        ).toBeUndefined();
      } catch (error) {
        failure = { error };
      }

      // The way back, also when a check failed: the replicas at 1 again, and the project as it was, on both sides, with
      // no Machine and no DevMachine of the pool deleting, so that no session after this one meets the scale. What fails
      // here never hides what failed before it.
      let last: string[] = ["never read"];

      try {
        const sentAt = Date.now();
        const deadline = sentAt + BACK_MILLISECONDS;

        scaleTopology(entry, 1);
        pending.delete(back);
        page = await openMachinePoolsPage(frame);
        await expect
          .poll(async () => {
            const deleting = [MACHINE, DEV_MACHINE].flatMap((kind) =>
              ofPool(kind, name)
                .filter((each) => each.deleting)
                .map((each) => `${kind.split(".")[0]} ${each.name} is deleting`),
            );

            last = [...deleting, ...(await unsettled(1, page))];
            if (last.length > 0) return last;
            // The Machines of the page under the chip, once the row agrees: its page takes the place of the list.
            const machines = await listedMachines(name);

            page = await openMachinePoolsPage(frame);
            last = await unsettled(1, page, machines);
            return last;
          }, left(deadline))
          .toEqual([]);
        console.log(`measured: ${name} back at 1 on both sides, nothing of it deleting, ${seconds(sentAt)} s after`);
      } catch (error) {
        if (failure === undefined) failure = { error };
        else {
          console.error(
            `After a failed check, ${name} was not back at 1 within ${BACK_MILLISECONDS / 1000} s: ${last.join("; ")}: ${error instanceof Error ? error.message : String(error)}`,
          );
        }
      } finally {
        endNetworkChange();
        console.log(
          `measured: ${app.networkChangesLeftOut().length - leftOutBefore} watches of the frame that a change of the network of the machine aborted, left out of the errors from the scale to the end of the way back`,
        );
      }

      if (failure !== undefined) throw failure.error;
      // The reads of the way back follow the same rule, where Current is above Desired.
      expect(scale.problems, "Scaling up when, and only when, Current is below Desired").toEqual([]);

      // After the window, when no error is left out any more, the row is that of the pool as kubectl reads it.
      await expect
        .poll(async () => {
          const printed = printedPool();

          return machinePoolDifferences(printed, await shownPool(page, printed.name));
        }, settleTimeout)
        .toEqual([]);
      expect(await opened().session.errors()).toEqual([]);
    },
    // Five minutes for the scale, ten for the way back, five for the last comparison, and its last reading.
    22 * 60 * 1000,
  );

  it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (5; Safety)", () => {
    const requests = recorder?.requests() ?? [];
    const writes = writesOfAnyGroup(requests);

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
    expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
  });
});
