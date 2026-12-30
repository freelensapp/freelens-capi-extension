/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The restart of a MachineDeployment whose date the topology of its Cluster sets, on the real project (SPEC-0020, R2),
// which `actions-real.tests.ts` registers in one line, before its check of Safety. Its name does not match `*.tests.ts`,
// so Vitest does not collect it as a session.
//
// `kubectl` gives the class of the MachineDeployment of `freelens-capi-md` a strategy that is no default, without which a
// strategy that is lost would come back as it was (S10). Then it gives its entry a date, which starts a rollout, and the
// frame restarts it once the first new Machine is there. That Machine works some 40 s after it was made, and the old
// ones begin to go then: the confirmation is read in that time, or while the second new one is made. The development
// provider makes each Machine a container of the machine that runs the session, so the watches that a change of its
// network aborts are left out of the errors, and their number is logged.

import { describe, expect, it } from "vitest";
import { namedWrites, reviewOf, versionedResourceOf } from "./actions-objects";
import { closeNotifications, confirm, notificationsOf, untilState } from "./actions-page";
import { expectSaid, gone, onItsPage, openRestart, read, rowOf, textOf, uidOf } from "./actions-restart";
import {
  countProblems,
  createdSinceOf,
  dateOf,
  otherChanges,
  restartLeft,
  versionedOf,
} from "./actions-restart-checks";
import { recordRequests } from "./extension-helpers";
import { MACHINES } from "./machine-deletion-checks";
import { readReplicaStatus } from "./machine-deployments-page";
import { requestsBetween } from "./request-checks";
import {
  CLASS_STRATEGY,
  classStrategyOperations,
  labelOfDate,
  topologyDateOf,
  topologyDateOperations,
  topologyDateProblems,
  topologyRestartOf,
} from "./restart-topology-checks";
import { askedInstantOf, secondsAgo, setByTopology } from "./restart-topology-steps";
import { placeOfEntry } from "./topology-scaling-objects";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { WrittenTarget } from "./actions-objects";
import type { RestartedTarget } from "./actions-restart-checks";
import type { TopologyPlace } from "./topology-scaling-objects";
import type { RealUpgradeInputs } from "./upgrade-real-steps";

type Fields = Record<string, any>;

const NAMESPACE = "default";
const CLUSTER = "freelens-capi-md";
const CLASSES = "clusterclasses.v1beta2.cluster.x-k8s.io";
const DEPLOYMENT_NAME = "cluster.x-k8s.io/deployment-name";
const TOPOLOGY_ENTRY = "topology.cluster.x-k8s.io/deployment-name";

const LABEL = "Restart rollout";

const MINUTE = 60 * 1000;
// The project at rest, after what a step before this one did.
const REST_MILLISECONDS = 5 * MINUTE;
// The topology gives what it holds in 2 s at most.
const GIVEN_MILLISECONDS = 30 * 1000;
// A new Machine is an object a second after the date is on the MachineDeployment.
const MADE_MILLISECONDS = MINUTE;
// The second restart over: 71 s after it, by the trial of 2026-12-28 on the object itself.
const POOL_MILLISECONDS = 5 * MINUTE;

const seconds = (from: number) => `${((Date.now() - from) / 1000).toFixed(1)} s`;

// The words of a rollout that is on, by the new Machines that it has made, written by hand (P5).
const replacedAgain = (made: number) =>
  made === 1
    ? "A rollout is on, and has made 1 new Machine: it is replaced again."
    : `A rollout is on, and has made ${made} new Machines: they are replaced again.`;

/**
 * Registers R2 on `freelens-capi-md`, and takes the date out of its topology and the strategy out of its class again,
 * also when a step failed.
 */
export function realRestartTopologySteps({ opened, project, named }: RealUpgradeInputs): void {
  describe("the restart of a part whose date the topology of its Cluster sets (SPEC-0020)", () => {
    const clusterTarget: WrittenTarget = { kind: "Cluster", namespace: NAMESPACE, name: CLUSTER };
    const onCluster = (verb: string, ...args: string[]): string =>
      project.kubectl([verb, versionedResourceOf(clusterTarget), CLUSTER, "--namespace", NAMESPACE, ...args]);
    const readCluster = (): KubeObject =>
      JSON.parse(onCluster("get", "--show-managed-fields", "--output", "json")) as KubeObject;
    const list = (resources: string, selector: string): KubeObject[] =>
      (
        JSON.parse(
          project.kubectl([
            ...["get", resources, "--namespace", NAMESPACE, "--selector", selector],
            ...["--output", "json"],
          ]),
        ) as { items: KubeObject[] }
      ).items;

    // The one MachineDeployment that the topology of the Cluster owns, and its entry: the session has one of its own.
    function deploymentOfTopology(): { readonly target: RestartedTarget; readonly place: TopologyPlace } {
      const found = list(
        versionedOf({ kind: "MachineDeployment" }),
        `cluster.x-k8s.io/cluster-name=${CLUSTER},${TOPOLOGY_ENTRY}`,
      );

      if (found.length !== 1) throw new Error(`The topology of ${CLUSTER} owns ${found.length} MachineDeployments`);

      const [{ metadata }] = found;
      const place = placeOfEntry(readCluster(), "machineDeployments", String(metadata.labels?.[TOPOLOGY_ENTRY]));

      if (place === undefined) throw new Error(`The topology of ${CLUSTER} has no entry for ${metadata.name}`);
      return { target: { kind: "MachineDeployment", namespace: NAMESPACE, name: metadata.name }, place };
    }

    const machinesOf = ({ name }: RestartedTarget) => list(MACHINES, `${DEPLOYMENT_NAME}=${name}`);
    const setsOf = ({ name }: RestartedTarget) =>
      list(versionedResourceOf({ kind: "MachineSet" }), `${DEPLOYMENT_NAME}=${name}`);

    function setDate(place: TopologyPlace, date: string | null) {
      const operations = topologyDateOperations(readCluster(), place, date);

      if (operations.length > 0) onCluster("patch", "--type", "json", "--patch", JSON.stringify(operations));
    }

    // The class of the entry, given the strategy of R2 or without it, which starts no rollout.
    function setClassStrategy(place: TopologyPlace, isGiven: boolean) {
      if (place === "controlPlane") throw new Error("The control plane has no class of the workers");

      const { classRef, workers } = (readCluster().spec as Fields).topology;
      const onClass = (verb: string, ...args: string[]) =>
        project.kubectl([verb, CLASSES, classRef.name, "--namespace", classRef.namespace ?? NAMESPACE, ...args]);
      const operations = classStrategyOperations(
        JSON.parse(onClass("get", "--output", "json")) as KubeObject,
        workers[place.list][place.index].class,
        isGiven,
      );

      if (operations.length > 0) onClass("patch", "--type", "json", "--patch", JSON.stringify(operations));
    }

    async function untilClassStrategy(target: RestartedTarget, isGiven: boolean) {
      await expect
        .poll(
          () =>
            (read(project, target).spec as Fields).rollout?.strategy?.rollingUpdate?.maxSurge ===
            CLASS_STRATEGY.rollingUpdate.maxSurge,
          {
            timeout: GIVEN_MILLISECONDS,
            interval: 500,
            message: `${target.name} ${isGiven ? "with" : "without"} the strategy given to its class`,
          },
        )
        .toBe(isGiven);
    }

    async function untilAtRest(target: RestartedTarget, when: string) {
      await expect
        .poll(() => restartLeft(read(project, target), machinesOf(target), []), {
          timeout: REST_MILLISECONDS,
          interval: 2000,
          message: `${target.name} at rest ${when}`,
        })
        .toEqual([]);
    }

    async function untilDate(target: RestartedTarget, date: string | null) {
      const from = Date.now();

      await expect
        .poll(() => dateOf(read(project, target)), {
          timeout: GIVEN_MILLISECONDS,
          interval: 200,
          message: `the date that the topology gives ${target.name}`,
        })
        .toBe(date);
      console.log(`measured: the date ${date ?? "gone from"} on ${target.name} within ${seconds(from)}`);
    }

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

    // The restart from the view while the rollout of the first date is on: the words, the one PATCH of the Cluster, and
    // the rollout to its end, with the view open and no reload.
    async function restartedMeanwhile(target: RestartedTarget, place: TopologyPlace, given: string) {
      const { session, frame } = opened();
      const recorder = recordRequests(session.window);

      try {
        const view = await onItsPage(frame, target);
        const since = Date.now();
        const dialog = await openRestart(frame, view, target);

        await untilState(dialog, "ready");
        // A Machine can come between the words and `kubectl`, so they are held to one of the two reads around them.
        await expect
          .poll(
            async () => {
              const made = () =>
                machinesOf(target).filter(
                  ({ metadata }) =>
                    metadata.deletionTimestamp === undefined &&
                    Date.parse(String(metadata.creationTimestamp)) >= Date.parse(given),
                ).length;
              const before = made();
              const said = await textOf(dialog);
              const around = [before, made()];

              return around.some((count) => said.includes(replacedAgain(count)))
                ? []
                : [`kubectl counts ${around.join(", then ")} new Machines, and the confirmation says: ${said}`];
            },
            { timeout: 10 * 1000, interval: 500, message: "the new Machines that the confirmation counts" },
          )
          .toEqual([]);
        await expectSaid(dialog, [
          `PATCH Cluster ${NAMESPACE}/${CLUSTER}`,
          `${labelOfDate(place)}: `,
          setByTopology(target.kind),
        ]);

        const dated = readCluster();
        const old = machinesOf(target).map(uidOf);

        await confirm(dialog, LABEL);

        const sentAt = Date.now();

        await gone(dialog);
        // The count is that of the Machines of the moment, those of the rollout that is on among them.
        await expect
          .poll(async () => (await notificationsOf(frame)).map(({ status, text }) => `${status}: ${text}`), {
            timeout: 10 * 1000,
            interval: 100,
            message: "the notifications",
          })
          .toEqual([
            expect.stringMatching(
              new RegExp(
                `^ok: Asked to replace the \\d Machines of MachineDeployment ${target.name}\\. Its details show how far it is\\.$`,
              ),
            ),
          ]);

        const after = readCluster();
        const sent = String(topologyDateOf(after, place));
        const writes = [reviewOf(clusterTarget), topologyRestartOf(dated, place, given, sent)];

        named(writes);
        expect(topologyDateProblems(dated, after, place), `the topology of ${CLUSTER}`).toEqual([]);
        expect(namedWrites(requestsBetween(recorder.requests(), since)), "the requests that are no GET").toEqual(
          writes,
        );
        await closeNotifications(frame);

        const counts: number[] = [];
        let reached = false;

        for (;;) {
          const object = read(project, target);
          const desired = Number(object.spec?.replicas);
          const row = await rowOf(view, target);
          // The row says the date of before, with its count, until the watch brings the new one: that count is left out.
          const isNew = Date.parse(row.split(", passed")[0]) === Date.parse(sent);
          const count = isNew ? createdSinceOf(row) : undefined;
          const { activities } = await readReplicaStatus(view);

          if (!reached && dateOf(object) === sent) {
            reached = true;
            console.log(`measured: the second date on ${target.name} ${seconds(sentAt)} after the click`);
          }
          if (count !== undefined && count !== counts.at(-1)) {
            counts.push(count);
            console.log(`measured: ${count} new Machines in the row ${seconds(sentAt)} after the click`);
          }

          const left = [
            ...(reached ? [] : [`the date of ${target.name} is ${dateOf(object)}, not ${sent}`]),
            ...restartLeft(object, machinesOf(target), old),
            ...(count === desired ? [] : [`the row says "${row}"`]),
            ...(activities.includes("Rolling out") ? ["the view says Rolling out"] : []),
          ];

          if (left.length === 0) {
            expect(countProblems(counts, desired), "the count of the row").toEqual([]);
            break;
          }
          if (Date.now() - sentAt > POOL_MILLISECONDS) {
            throw new Error(
              `The restart of ${target.name} did not end within ${POOL_MILLISECONDS / 1000} s: ${left.join("; ")}`,
            );
          }
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }
        console.log(`measured: the restart of ${target.name} over ${seconds(sentAt)} after the click`);
        expect(await askedInstantOf(view, target), "another date that the topology asks for").toBeUndefined();
      } finally {
        recorder.stop();
      }
    }

    it(
      "R2: restarts the MachineDeployment while a rollout that its topology asked for is on: the confirmation counts the new Machine, the Cluster has the date, then the object, that Machine is replaced too, and the strategy of its class is as before, also once the date is out of the topology (scenario 2; G12, P2, P5, P7; S10)",
      async () => {
        const { target, place } = deploymentOfTopology();

        await withNetworkChange(async () => {
          // What a run that was killed left goes first.
          setDate(place, null);
          setClassStrategy(place, false);
          await untilClassStrategy(target, false);

          const withoutStrategy = read(project, target);

          try {
            setClassStrategy(place, true);
            await untilClassStrategy(target, true);
            await untilAtRest(target, "before the first date");

            const before = read(project, target);
            const old = machinesOf(target).map(uidOf);
            const topology = readCluster().spec;

            try {
              // By a second that has passed, so that the rollout starts at once.
              const given = secondsAgo(1);

              setDate(place, given);
              await untilDate(target, given);
              await expect
                .poll(() => machinesOf(target).filter((machine) => !old.includes(uidOf(machine))).length, {
                  timeout: MADE_MILLISECONDS,
                  interval: 500,
                  message: "the first new Machine",
                })
                .toBeGreaterThan(0);
              await restartedMeanwhile(target, place, given);
              expect(otherChanges(before, read(project, target)), "the strategy, with the date").toEqual([]);
            } finally {
              setDate(place, null);
            }

            const machines = machinesOf(target).map(uidOf).sort();
            const sets = setsOf(target).map(uidOf);

            expect((readCluster().spec as Fields).topology, `the topology of ${CLUSTER} as it was`).toEqual(
              (topology as Fields).topology,
            );
            await untilDate(target, null);
            // Its controller has seen the object with no date, and would have made the new MachineSet of a rollout by now.
            await expect
              .poll(
                () => {
                  const { metadata, status } = read(project, target);

                  return Number(status?.observedGeneration) >= Number(metadata.generation);
                },
                { timeout: GIVEN_MILLISECONDS, interval: 500, message: `${target.name} with no date, observed` },
              )
              .toBe(true);
            await untilAtRest(target, "once the date is out of the topology");
            expect(machinesOf(target).map(uidOf).sort(), "the Machines once the date is out of the topology").toEqual(
              machines,
            );
            expect(
              setsOf(target)
                .map(uidOf)
                .filter((uid) => !sets.includes(uid)),
              "the MachineSets made since",
            ).toEqual([]);
            expect(otherChanges(before, read(project, target)), "the strategy and the rest of the spec").toEqual([]);
          } finally {
            setClassStrategy(place, false);
          }
          await untilClassStrategy(target, false);
          expect(otherChanges(withoutStrategy, read(project, target)), "the spec, once the class is as it was").toEqual(
            [],
          );
        });
      },
      2 * REST_MILLISECONDS + POOL_MILLISECONDS + 5 * MINUTE,
    );
  });
}
