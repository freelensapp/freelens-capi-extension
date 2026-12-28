/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The last steps of the session of the actions on the real project: a Cluster with one control plane Machine and one
// worker, deleted from its details to its end (SPEC-0026, "Tests", R1, R2). `actions-real.tests.ts` calls them in one
// line. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// Each case makes its own Cluster, of the class of the one that the environment has, and waits until its two Machines
// run; its end deletes what is left of it, also when the case failed. A Machine is a container of the machine that runs
// the session, and one that comes or goes changes its network interfaces: the watches of the frame that Chromium then
// aborts are left out of the errors, from the start of a case to its end, and counted (`expectNetworkChange`).

import { execFileSync } from "node:child_process";
import { expect, it } from "vitest";
import { FIXTURE_RESOURCES } from "../../e2e/scripts/fixtures.mts";
import { closeNotifications } from "./actions-page";
import {
  clusterLike,
  deletionOf,
  deletionReviewOf,
  HOOK,
  HOOK_ANNOTATION,
  LASTING_STAGES,
  stageOf,
  stageProblems,
} from "./deletion-objects";
import { confirmDeletion, openDeletion, openFromPage, partsOf, untilTold } from "./deletion-steps";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { DeletedCluster } from "./deletion-objects";
import type { AppSession } from "./extension-helpers";

export interface RealDeletionStage {
  readonly project: RealProjectSession;
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  readonly named: NamedWrite[];
}

const NAMESPACE = "default";
/** The Cluster of the environment whose class and add-on those of the steps have, and the other one. */
const MODEL = "freelens-capi-md";
const OTHER = "freelens-capi-mp";
/** Neither name begins with the other, since what is left of one is looked for by its name. */
const DELETED: DeletedCluster = { namespace: NAMESPACE, name: "freelens-capi-gone" };
const HOOKED: DeletedCluster = { namespace: NAMESPACE, name: "freelens-capi-hooked" };

const CLUSTERS = "clusters.v1beta2.cluster.x-k8s.io";
const CLASSES = "clusterclasses.v1beta2.cluster.x-k8s.io";
const MACHINES = "machines.v1beta2.cluster.x-k8s.io";

// About two minutes for the two Machines, 18 s for the deletion that was measured, and about 10 s for the garbage
// collector after it.
const MADE_MILLISECONDS = 8 * 60 * 1000;
const GONE_MILLISECONDS = 4 * 60 * 1000;
const COLLECTED_MILLISECONDS = 90 * 1000;
const CASE_MILLISECONDS = MADE_MILLISECONDS + 2 * GONE_MILLISECONDS + COLLECTED_MILLISECONDS + 2 * 60 * 1000;
// Between two reads of the stage. The last of the stages lasts less, and is missed.
const POLL_MILLISECONDS = 500;
// How long the hook is seen to hold the deletion before it is taken away.
const HELD_MILLISECONDS = 15 * 1000;

interface Condition {
  readonly type: string;
  readonly status: string;
  readonly reason?: string;
  readonly message?: string;
}

/** Registers R1 and R2, each of which makes its Cluster and leaves nothing of it. */
export function deletionRealCases({ project, opened, named }: RealDeletionStage): void {
  const inNamespace = ["--namespace", NAMESPACE];

  // An object by its name; undefined once it is gone.
  function find(resource: string, name: string): KubeObject | undefined {
    const text = project
      .kubectl(["get", resource, name, ...inNamespace, "--ignore-not-found", "--output", "json"])
      .trim();

    return text === "" ? undefined : (JSON.parse(text) as KubeObject);
  }

  function read(resource: string, name: string): KubeObject {
    const found = find(resource, name);

    if (found === undefined) throw new Error(`The project has no ${resource} ${name}`);
    return found;
  }

  const machinesOf = ({ name }: DeletedCluster): KubeObject[] =>
    (
      JSON.parse(
        project.kubectl([
          ...["get", MACHINES, ...inNamespace, "--selector", `cluster.x-k8s.io/cluster-name=${name}`],
          ...["--output", "json"],
        ]),
      ) as { items: KubeObject[] }
    ).items;
  const deletingOf = (object: KubeObject | undefined): Condition | undefined =>
    ((object?.status?.conditions ?? []) as Condition[]).find(
      ({ type, status }) => type === "Deleting" && status === "True",
    );

  const linesOf = (text: string) => text.split("\n").filter((line) => line !== "");

  // What is there of a Cluster beside itself: every object with its label, its Secrets by their names alone, and the
  // containers of its machines and of its load balancer, by the label that the development provider gives them.
  function whatIsThereOf({ name }: DeletedCluster) {
    return {
      objects: linesOf(
        project.kubectl([
          ...["get", FIXTURE_RESOURCES.join(","), ...inNamespace, "--output", "name"],
          ...["--selector", `cluster.x-k8s.io/cluster-name=${name}`],
        ]),
      ),
      secrets: linesOf(project.kubectl(["get", "secrets", ...inNamespace, "--output", "name"])).filter((line) =>
        line.startsWith(`secret/${name}-`),
      ),
      containers: linesOf(
        execFileSync(
          "docker",
          ["ps", "--all", "--filter", `label=io.x-k8s.kind.cluster=${name}`, "--format", "{{.Names}}"],
          { encoding: "utf8" },
        ),
      ),
    };
  }

  // What must be as it was once a Cluster of the same class is gone: the class, and the two Clusters of the environment.
  function theOthers() {
    const className = (read(CLUSTERS, MODEL).spec as { topology?: { classRef?: { name?: string } } }).topology?.classRef
      ?.name;

    if (className === undefined) throw new Error(`${MODEL} has no class`);
    return [read(CLASSES, className), read(CLUSTERS, MODEL), read(CLUSTERS, OTHER)].map(({ kind, metadata, spec }) => ({
      kind,
      name: metadata.name,
      uid: metadata.uid,
      deletionTimestamp: metadata.deletionTimestamp,
      spec,
    }));
  }

  const annotate = (machine: string, annotation: string) =>
    project.kubectl(["annotate", MACHINES, machine, annotation, ...inNamespace, "--overwrite"]);

  // Whatever is left of the Cluster of a step, with the hook that would hold it.
  function remove(target: DeletedCluster) {
    for (const { metadata } of machinesOf(target)) {
      if (metadata.annotations?.[HOOK_ANNOTATION] !== undefined) annotate(metadata.name, `${HOOK_ANNOTATION}-`);
    }
    project.kubectl(
      [
        ...["delete", CLUSTERS, target.name, ...inNamespace, "--ignore-not-found"],
        ...["--wait", "--timeout", `${GONE_MILLISECONDS / 1000}s`],
      ],
      { timeout: GONE_MILLISECONDS + 30 * 1000 },
    );
  }

  // The Cluster of a step, once its two Machines run.
  async function make(target: DeletedCluster): Promise<KubeObject> {
    const since = Date.now();

    project.kubectl(["create", "--filename", "-"], {
      input: JSON.stringify(clusterLike(read(CLUSTERS, MODEL), target.name)),
    });
    await expect
      .poll(() => machinesOf(target).map(({ status }) => status?.phase), {
        timeout: MADE_MILLISECONDS,
        interval: 3000,
        message: `the Machines of ${target.name}`,
      })
      .toEqual(["Running", "Running"]);
    console.log(`measured: ${target.name} has its two Machines ${((Date.now() - since) / 1000).toFixed(1)} s after it`);
    return read(CLUSTERS, target.name);
  }

  // Deletes the Cluster from its details, which stay open. `check` reads the parts of the confirmation, which is live,
  // before the name is typed.
  async function deleteFromDetails(
    before: KubeObject,
    target: DeletedCluster,
    check: (parts: () => Promise<Readonly<Record<string, readonly string[]>>>) => Promise<void>,
  ): Promise<Locator> {
    const { frame } = opened();
    const drawer = await openFromPage(frame, target);
    const dialog = await openDeletion(frame, drawer);

    await check(() => partsOf(dialog));
    named.push(deletionReviewOf(target));
    await confirmDeletion(dialog, target);
    named.push(deletionOf(target, String(before.metadata.uid)));
    await untilTold(frame, [
      { status: "ok", text: `Asked to delete Cluster ${target.name}. Its details show how far it is.` },
    ]);
    await closeNotifications(frame);
    return drawer;
  }

  // The line of the stage in the details; undefined while they show none.
  const stageLine = async (drawer: Locator) =>
    (await drawer.getByTestId("capi-details-stage").allTextContents()).find((line) => line.startsWith("Stage: "));

  // Reads the stage of the deletion in the details and with `kubectl`, each change of it, until the Cluster is gone.
  async function followed(target: DeletedCluster, drawer: Locator): Promise<{ shown: string[]; written: string[] }> {
    const shown: string[] = [];
    const written: string[] = [];
    const since = Date.now();
    const add = (stages: string[], stage: string | undefined) => {
      if (stage !== undefined && stages.at(-1) !== stage) stages.push(stage);
    };

    for (;;) {
      const now = find(CLUSTERS, target.name);

      if (now === undefined) break;
      if (Date.now() - since > GONE_MILLISECONDS) {
        throw new Error(
          `${target.name} was still there after ${GONE_MILLISECONDS / 1000} s, at ${written.join(", ") || "no stage"}`,
        );
      }
      add(written, deletingOf(now)?.reason);

      const line = await stageLine(drawer);

      add(shown, line === undefined ? undefined : stageOf(line));
      await new Promise((resolve) => setTimeout(resolve, POLL_MILLISECONDS));
    }
    console.log(
      `measured: ${target.name} gone ${((Date.now() - since) / 1000).toFixed(1)} s later; kubectl read ${written.join(", ")}; the details showed ${shown.join(", ")}`,
    );
    return { shown, written };
  }

  // The order of F1 in both, and the two stages that last in both, so that neither is empty.
  function expectStages({
    shown,
    written,
  }: {
    readonly shown: readonly string[];
    readonly written: readonly string[];
  }) {
    for (const [who, stages] of [
      ["the stages that kubectl read", written],
      ["the stages that the details showed", shown],
    ] as const) {
      expect(stageProblems(stages), who).toEqual([]);
      expect(stages, who).toEqual(expect.arrayContaining([...LASTING_STAGES]));
    }
  }

  async function untilNothingLeft(target: DeletedCluster) {
    await expect
      .poll(() => whatIsThereOf(target), {
        timeout: COLLECTED_MILLISECONDS,
        interval: 2000,
        message: `what is left of ${target.name}`,
      })
      .toEqual({ objects: [], secrets: [], containers: [] });
  }

  // A case with its Cluster, from what a run that was killed left to the end, which deletes what the case left; the first
  // failure is the one told, and that of the end beside it.
  async function withCluster(target: DeletedCluster, run: (before: KubeObject) => Promise<void>) {
    const { session, frame } = opened();
    const leftOutBefore = session.networkChangesLeftOut().length;
    const end = session.expectNetworkChange(new URL(frame.url()).host);
    const failures: unknown[] = [];

    for (const each of [
      async () => {
        remove(target);

        const others = theOthers();
        const before = await make(target);
        const there = whatIsThereOf(target);

        // What must be gone at the end is there now.
        expect(there.objects.length, "the objects of the Cluster").toBeGreaterThan(0);
        expect(there.secrets.length, "the Secrets of the Cluster").toBeGreaterThan(0);
        expect(there.containers.length, "the containers of the Cluster").toBeGreaterThanOrEqual(2);
        await run(before);
        await untilNothingLeft(target);
        expect(theOthers(), "the class and the two Clusters of the environment").toEqual(others);
      },
      () => remove(target),
    ]) {
      try {
        await each();
      } catch (error) {
        failures.push(error);
      }
    }
    end();
    console.log(
      `measured: ${session.networkChangesLeftOut().length - leftOutBefore} watches of the frame that a change of the network of the machine aborted, left out of the errors`,
    );
    if (failures.length === 1) throw failures[0];
    if (failures.length > 1) {
      throw new AggregateError(failures, `The case failed, and its end too: ${failures.join("; ")}`);
    }
    expect(await session.newErrors()).toEqual([]);
  }

  it(
    "R1: deletes a Cluster from its details: the stages that the details show are those that kubectl reads, in the order of the project, then nothing of it is left, and its class and the other Clusters are as they were (SPEC-0026; P3, P9)",
    async () => {
      await withCluster(DELETED, async (before) => {
        const drawer = await deleteFromDetails(before, DELETED, async (read) => {
          const parts = await read();

          expect(parts["What goes"]?.[0]).toBe("1 MachineDeployment, with 1 Machine");
          expect(parts["What goes"]?.[1]).toMatch(/^KubeadmControlPlane \S+, with 1 Machine$/);
          expect(Object.keys(parts), "what is said of a Cluster that nothing holds").not.toContain("What can hold it");
          expect(Object.keys(parts), "what is said of a Cluster that is not this one").not.toContain(
            "Look at this first",
          );
        });

        expectStages(await followed(DELETED, drawer));
      });
    },
    CASE_MILLISECONDS,
  );

  it(
    "R2: says the hook of a worker before the deletion, which then waits for it, with the Machine named by the Cluster, and goes on once the hook is taken away (SPEC-0026; P6, P9)",
    async () => {
      await withCluster(HOOKED, async (before) => {
        const worker = machinesOf(HOOKED).find(
          ({ metadata }) => metadata.labels?.["cluster.x-k8s.io/deployment-name"] !== undefined,
        )?.metadata.name;

        if (worker === undefined) throw new Error(`${HOOKED.name} has no worker Machine`);
        annotate(worker, `${HOOK_ANNOTATION}=`);

        const drawer = await deleteFromDetails(before, HOOKED, async (parts) => {
          await expect
            .poll(async () => (await parts())["What can hold it"], {
              timeout: 30 * 1000,
              message: "the line of the hook",
            })
            .toEqual([`Machine ${worker} has the hook ${HOOK}: the deletion waits until it is done.`]);
        });
        const waiting = () => ({
          machine: deletingOf(find(MACHINES, worker))?.reason,
          named: (deletingOf(find(CLUSTERS, HOOKED.name))?.message ?? "").includes(worker),
        });
        const held = { machine: "WaitingForPreTerminateHook", named: true };

        await expect
          .poll(waiting, { timeout: GONE_MILLISECONDS, interval: 1000, message: "the deletion that the hook holds" })
          .toEqual(held);
        await expect
          .poll(() => stageLine(drawer), { timeout: 30 * 1000, message: "the stage in the details" })
          .toMatch(new RegExp(`^Stage: ${LASTING_STAGES[0]}.*${worker}`, "s"));
        await new Promise((resolve) => setTimeout(resolve, HELD_MILLISECONDS));
        expect(waiting(), `the deletion ${HELD_MILLISECONDS / 1000} s later`).toEqual(held);

        annotate(worker, `${HOOK_ANNOTATION}-`);
        expectStages(await followed(HOOKED, drawer));
      });
    },
    CASE_MILLISECONDS,
  );
}
