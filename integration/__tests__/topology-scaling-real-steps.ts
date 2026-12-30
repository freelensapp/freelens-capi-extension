/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps that scale the workers of a topology and its control plane on the real project (SPEC-0018, R1, R3), which
// `actions-real.tests.ts` registers in one line, before its check of Safety. They put every number back. Its name does not
// match `*.tests.ts`, so Vitest does not collect it as a session.
//
// 1. R1: the MachineDeployment of `freelens-capi-md`, then the MachinePool of `freelens-capi-mp`, one more and back, from
//    the row Desired of their pages to the Machines, by the counters that `kubectl` and the view read. `ScalingUp` lasts
//    some three seconds, so what the row and the activities said on the way is a line of the log and no check;
// 2. R3: the control plane of `freelens-capi-md`: 2 is refused by the check with the words of the KubeadmControlPlane, and
//    nothing is written; then 3, and 1 again, one member at a time. Last, a number that `kubectl` writes on the
//    KubeadmControlPlane is seen put back by the topology. An annotation holds its controller until that write, which takes
//    it off: the controller says first that its pause is over, and so has no time to make a member.
//
// The containers of the Machines come and go, so the watches of the frame that a change of the network of the machine
// aborts are left out of the errors from the start of a case to its end, and counted.

import { describe, expect, it } from "vitest";
import { namedWrites, pathOf, reviewOf, versionedResourceOf } from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_NAME,
  cancel,
  closeNotifications,
  confirm,
  notificationsOf,
  openScale,
  SCALE_FIELD,
  untilClosed,
  untilState,
} from "./actions-page";
import { recordRequests, untilQuiet } from "./extension-helpers";
import { conditionOf, isRunning, MACHINES, membersNotSettled } from "./machine-deletion-checks";
import { requestsBetween } from "./request-checks";
import {
  numberAt,
  placeOfEntry,
  scaleCheckOf,
  topologyProblems,
  topologyScaleOf,
  writtenOf,
} from "./topology-scaling-objects";
import { askedFor, desiredRowOf, scaledDetailsOf, untilDesired, untilScaleButton } from "./topology-scaling-steps";

import type { Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite, WrittenTarget } from "./actions-objects";
import type { TopologyPlace } from "./topology-scaling-objects";
import type { RealUpgradeInputs } from "./upgrade-real-steps";

type Fields = Record<string, any>;

const NAMESPACE = "default";
const MD = "freelens-capi-md";
const MP = "freelens-capi-mp";

const MINUTE = 60 * 1000;
const viewTimeout = { timeout: MINUTE };

// How long one number may take to be that of the project, twice what was measured on 2026-12-28 and more: a worker 38 to
// 56 s after the write and 26 s to go, the control plane 101 s from one member to three and 150 s back; the instance of a
// MachinePool has the limits of `machine-pools-real.tests.ts`.
const WORKER_MILLISECONDS = 150 * 1000;
const POOL_MILLISECONDS = { more: 5 * MINUTE, fewer: 10 * MINUTE };
const MEMBERS_MILLISECONDS = 5 * MINUTE;
// The topology gives a number in 2 s at most, and puts one back in 3.
const GIVEN_MILLISECONDS = 30 * 1000;

const SET_BY = "set by the topology of its Cluster";
const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
const PAUSED = "cluster.x-k8s.io/paused";
const EVEN = "cannot be an even number when etcd is stacked";

const seconds = (from: number) => `${((Date.now() - from) / 1000).toFixed(1)} s`;
const machinesOf = (count: number) => `${count} Machine${count === 1 ? "" : "s"}`;

/** Registers R1 on `freelens-capi-md` and `freelens-capi-mp`, then R3 on the control plane of `freelens-capi-md`. */
export function realTopologyScalingSteps({ opened, project, named }: RealUpgradeInputs): void {
  describe("the scaling through the topology of a Cluster, and of its control plane (SPEC-0018)", () => {
    const inNamespace = ["--namespace", NAMESPACE];

    const read = (target: WrittenTarget): KubeObject =>
      JSON.parse(
        project.kubectl(["get", versionedResourceOf(target), target.name, ...inNamespace, "--output", "json"]),
      ) as KubeObject;
    const list = (resources: string, cluster: string): KubeObject[] =>
      (
        JSON.parse(
          project.kubectl([
            ...["get", resources, ...inNamespace],
            ...["--selector", `${CLUSTER_NAME}=${cluster}`, "--output", "json"],
          ]),
        ) as { items: KubeObject[] }
      ).items;
    const patch = (target: WrittenTarget, body: unknown, type: "merge" | "json" = "merge") =>
      project.kubectl([
        ...["patch", versionedResourceOf(target), target.name, ...inNamespace],
        ...["--type", type, "--patch", JSON.stringify(body)],
      ]);
    const clusterOf = (name: string): WrittenTarget => ({ kind: "Cluster", namespace: NAMESPACE, name });

    // The one object of a kind that the topology of a Cluster made for an entry of its workers, and its place there.
    function workersOf(cluster: string, kind: "MachineDeployment" | "MachinePool") {
      const label = `topology.cluster.x-k8s.io/${kind === "MachineDeployment" ? "deployment-name" : "pool-name"}`;
      const found = list(versionedResourceOf({ kind }), cluster).filter(
        ({ metadata }) => metadata.labels?.[label] !== undefined,
      );

      if (found.length !== 1) throw new Error(`The topology of ${cluster} made ${found.length} ${kind}s, not one`);

      const [object] = found;
      const place = placeOfEntry(
        read(clusterOf(cluster)),
        kind === "MachineDeployment" ? "machineDeployments" : "machinePools",
        String(object.metadata.labels?.[label]),
      );

      if (place === undefined) throw new Error(`The topology of ${cluster} has no entry for ${object.metadata.name}`);
      return { target: writtenOf({ ...object, kind }), place, label };
    }

    const controlPlane = (): KubeObject => {
      const { name } = (read(clusterOf(MD)).spec as Fields).controlPlaneRef;

      return read({ kind: "KubeadmControlPlane", namespace: NAMESPACE, name });
    };

    // A case with the watches that a change of the network aborts left out of the errors.
    async function withNetworkChange(run: () => Promise<void>) {
      const { session, frame } = opened();
      const before = session.networkChangesLeftOut().length;
      const end = session.expectNetworkChange(new URL(frame.url()).host);

      try {
        await run();
      } finally {
        end();
        console.log(
          `measured: ${session.networkChangesLeftOut().length - before} watches of the frame that a change of the network of the machine aborted, left out of the errors`,
        );
      }
      expect(await session.newErrors()).toEqual([]);
    }

    // The requests that are no GET that the frame sends in a step, each whole and in their order.
    async function step(run: () => Promise<readonly NamedWrite[]>) {
      const { session } = opened();
      const recorder = recordRequests(session.window);
      const since = Date.now();

      try {
        const expected = await run();

        await untilQuiet(recorder, since);
        named(expected);
        expect(namedWrites(requestsBetween(recorder.requests(), since)), "the requests that are no GET").toEqual(
          expected,
        );
      } finally {
        recorder.stop();
      }
    }

    // One number of a topology written from the row Desired of its object, until the object has it, and gives the moment
    // of the write. The view stays open, with no reload.
    async function ask(view: Locator, target: WrittenTarget, cluster: string, place: TopologyPlace, to: number) {
      const { frame } = opened();
      const before = read(clusterOf(cluster));
      const ofObject = read(target);
      const from = Number(numberAt(before, place));
      let sentAt = 0;

      expect(ofObject.spec?.replicas, `the number of ${target.name}, before ${to}`).toBe(from);
      await untilDesired(view, target, { desired: machinesOf(from), setBy: SET_BY });
      await untilScaleButton(view, target);
      await step(async () => {
        const dialog = await openScale(frame, view);

        await dialog.getByTestId(SCALE_FIELD).fill(String(to));
        if (place === "controlPlane" && to < from) await dialog.getByTestId(ACTION_NAME).fill(target.name);
        // Ready is the state of a check that was accepted: one that was not made says so.
        await untilState(dialog, "ready");
        await confirm(dialog, `Scale to ${to}`);
        sentAt = Date.now();
        await untilClosed(dialog);
        expect(await notificationsOf(frame)).toEqual([askedFor(machinesOf(to), target)]);
        await closeNotifications(frame);
        return [
          reviewOf(clusterOf(cluster)),
          ...(place === "controlPlane" ? [reviewOf(target), scaleCheckOf(ofObject, "kubeadmcontrolplanes", to)] : []),
          topologyScaleOf(before, place, from, to),
        ];
      });

      const said = new Set<string>();

      await expect
        .poll(
          async () => {
            said.add((await desiredRowOf(view, target)).setBy ?? "nothing");
            return read(target).spec?.replicas;
          },
          { timeout: GIVEN_MILLISECONDS, interval: 200, message: `the number that the topology gives ${target.name}` },
        )
        .toBe(to);
      console.log(`measured: ${target.kind} ${target.name} asked for ${to} ${seconds(sentAt)} after the click`);
      // The row says "which asks for" no more once the object has the number.
      await untilDesired(view, target, { desired: machinesOf(to), setBy: SET_BY });
      console.log(`read: who sets the number, on the way: ${[...said].join(" | ")}`);
      expect(topologyProblems(before, read(clusterOf(cluster)), place, to), cluster).toEqual([]);
      return sentAt;
    }

    // What is not yet as a number leaves workers: the counters of their object, its Machines and the row of the last
    // counter. No replica of the MachinePool is ever available, since `freelens-capi-mp` has no network add-on: the project
    // is done with it when it counts the replicas.
    async function workersNotSettled(view: Locator, target: WrittenTarget, machines: KubeObject[], wanted: number) {
      const { status } = read(target) as { status?: { replicas?: number; availableReplicas?: number } };
      const [cell, row, counters] =
        target.kind === "MachinePool"
          ? (["capi-machine-pool", "Current", ["replicas"]] as const)
          : (["capi-machine-deployment", "Available", ["replicas", "availableReplicas"]] as const);
      const shown = ((await view.getByTestId(`${cell}-counter-${row.toLowerCase()}-value`).textContent()) ?? "").trim();
      const running = machines.filter(isRunning).length;

      return [
        ...counters.flatMap((counter) =>
          (status?.[counter] ?? 0) === wanted ? [] : [`its ${counter} are ${status?.[counter]}`],
        ),
        ...(machines.length === wanted ? [] : [`${machines.length} Machines, not ${wanted}`]),
        ...(running === wanted ? [] : [`${running} Machines Running, not ${wanted}`]),
        ...(new RegExp(`^${wanted}\\b`).test(shown) ? [] : [`the row ${row} says ${shown}`]),
      ];
    }

    // The number of the topology as it was, for a case that failed on its way: `kubectl` writes it, with the operations of
    // the frame, so that no request of the frame is one that no step names.
    function putBack(cluster: string, place: TopologyPlace, number: number) {
      const before = read(clusterOf(cluster));
      const now = Number(numberAt(before, place));

      if (now === number) return;
      patch(clusterOf(cluster), topologyScaleOf(before, place, now, number).body, "json");
      console.log(`put back with kubectl: ${cluster} from ${now} to ${number}`);
    }

    it.each([
      {
        cluster: MD,
        kind: "MachineDeployment",
        limits: { more: WORKER_MILLISECONDS, fewer: WORKER_MILLISECONDS },
      },
      { cluster: MP, kind: "MachinePool", limits: POOL_MILLISECONDS },
    ] as const)(
      "R1: scales the $kind of $cluster to one more through the topology of its Cluster and back, and the project follows: the Cluster has the number, then the object, then its Machines, with no reload (scenario 1; G12, P3, P9)",
      async ({ cluster, kind, limits }) => {
        const { target, place, label } = workersOf(cluster, kind);
        const was = Number(numberAt(read(clusterOf(cluster)), place));
        const machines = () =>
          list(MACHINES, cluster).filter(({ metadata }) => metadata.labels?.[label] === place.name);

        await withNetworkChange(async () => {
          const view = await scaledDetailsOf(opened().frame, target);

          try {
            for (const to of [was + 1, was]) {
              const sentAt = await ask(view, target, cluster, place, to);

              await expect
                .poll(() => workersNotSettled(view, target, machines(), to), {
                  timeout: to > was ? limits.more : limits.fewer,
                  interval: 2000,
                  message: `${kind} ${target.name} at ${to}`,
                })
                .toEqual([]);
              console.log(`measured: ${kind} at ${to} in kubectl and in the view ${seconds(sentAt)} after the write`);
            }
          } finally {
            putBack(cluster, place, was);
          }
        });
      },
      POOL_MILLISECONDS.more + POOL_MILLISECONDS.fewer + 3 * MINUTE,
    );

    it(
      "R3: refuses an even number of the control plane by the check, in the words of the KubeadmControlPlane, and writes nothing (scenario 3; G10, P6, P10)",
      async () => {
        const { session, frame } = opened();
        const before = read(clusterOf(MD));
        const object = controlPlane();
        const target = writtenOf(object);
        const leftOutBefore = session.writeAnswersLeftOut().length;
        const end = session.expectWriteAnswers([
          {
            frameHost: new URL(frame.url()).host,
            method: "PATCH",
            path: pathOf(target),
            query: "?dryRun=All",
            status: "422",
          },
        ]);

        expect(numberAt(before, "controlPlane"), `the control plane of ${MD}`).toBe(1);
        try {
          await step(async () => {
            const view = await scaledDetailsOf(frame, target);

            await untilDesired(view, target, { desired: "1 Machine", setBy: SET_BY });
            await untilScaleButton(view, target);

            const dialog = await openScale(frame, view);

            await dialog.getByTestId(SCALE_FIELD).fill("2");

            const said = await untilState(dialog, "refused-by-check");

            console.log(`read: the refusal of the check: ${said}`);
            expect(said).toContain("The control plane would refuse this. Nothing was written.");
            expect(said).toContain(EVEN);
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
            await cancel(dialog);
            return [reviewOf(clusterOf(MD)), reviewOf(target), scaleCheckOf(object, "kubeadmcontrolplanes", 2)];
          });
          expect(session.writeAnswersLeftOut().length - leftOutBefore, "the refusals of the check").toBe(1);
        } finally {
          end();
        }

        const after = read(clusterOf(MD));

        expect(after.metadata.generation, `the generation of ${MD}`).toBe(before.metadata.generation);
        expect(numberAt(after, "controlPlane")).toBe(1);
        expect(controlPlane().metadata.generation, "the generation of the control plane").toBe(
          object.metadata.generation,
        );
        expect(await session.newErrors()).toEqual([]);
      },
      3 * MINUTE,
    );

    it(
      "R3: scales the control plane from 1 to 3 and back to 1 through the topology, with its name typed on the way back, one member at a time, and it is Available at the end (G10, G12, P3, P6, P8)",
      async () => {
        const target = writtenOf(controlPlane());

        await withNetworkChange(async () => {
          const view = await scaledDetailsOf(opened().frame, target);

          try {
            for (const to of [3, 1]) {
              const sentAt = await ask(view, target, MD, "controlPlane", to);
              // The members of each reading, those that are being deleted too.
              const counts: number[] = [];

              await expect
                .poll(
                  () => {
                    const members = list(MACHINES, MD);
                    const now = read(target);
                    const count = members.filter(({ metadata }) =>
                      metadata.ownerReferences?.some(({ uid }) => uid === now.metadata.uid),
                    ).length;

                    if (counts.at(-1) !== count) counts.push(count);
                    return [
                      ...membersNotSettled(members, now, to),
                      ...(conditionOf(read(clusterOf(MD)), "Available") === "True" ? [] : [`${MD} is not Available`]),
                    ];
                  },
                  { timeout: MEMBERS_MILLISECONDS, interval: 1000, message: `the control plane of ${MD} at ${to}` },
                )
                .toEqual([]);
              console.log(
                `measured: the control plane at ${to}, Available, ${seconds(sentAt)} after the write, by ${counts.join(", ")} members`,
              );
              expect(counts, "the members on the way").toContain(2);
              expect(
                counts.slice(1).every((count, index) => Math.abs(count - counts[index]) === 1),
                `whether ${counts.join(", ")} go one at a time`,
              ).toBe(true);
            }
          } finally {
            putBack(MD, "controlPlane", 1);
          }
        });
      },
      2 * MEMBERS_MILLISECONDS + 4 * MINUTE,
    );

    it(
      "R3: a number that somebody writes on the KubeadmControlPlane itself is put back by the topology, which is why the frame writes it there (G3, P3)",
      async () => {
        const object = controlPlane();
        const target = writtenOf(object);
        const hold = (value: string | null) => patch(target, { metadata: { annotations: { [PAUSED]: value } } });

        expect(object.spec?.replicas, `the number of ${target.name}`).toBe(1);
        hold("true");
        try {
          await expect
            .poll(() => conditionOf(read(target), "Paused"), {
              ...viewTimeout,
              message: "the pause of the control plane",
            })
            .toBe("True");
          // The number and the end of the pause in one write. No event of a paused object reaches the topology, which
          // puts the number back once the pause ends, while the controller of the control plane says first that it ended.
          patch(target, { metadata: { annotations: { [PAUSED]: null } }, spec: { replicas: 3 } });

          const written = Date.now();

          await expect
            .poll(() => read(target).spec?.replicas, {
              timeout: GIVEN_MILLISECONDS,
              interval: 200,
              message: `the number of ${target.name}, which the topology puts back`,
            })
            .toBe(1);
          console.log(`measured: the number of the control plane put back ${seconds(written)} after kubectl wrote it`);
          // The write and the one that puts it back, each a generation: with one alone nothing was put back.
          expect(Number(read(target).metadata.generation)).toBeGreaterThanOrEqual(
            Number(object.metadata.generation) + 2,
          );
        } finally {
          hold(null);
        }
        await expect
          .poll(() => membersNotSettled(list(MACHINES, MD), read(target), 1), {
            timeout: MEMBERS_MILLISECONDS,
            interval: 1000,
            message: `the control plane of ${MD} after the pause`,
          })
          .toEqual([]);
        expect(await opened().session.newErrors()).toEqual([]);
      },
      MEMBERS_MILLISECONDS + 3 * MINUTE,
    );
  });
}
