/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the three marks of a Machine on the real project (SPEC-0021, R2, R3, and R4 for Force remediation), which
// the session of the actions on the real project runs. They take every mark and every hook off, and leave the numbers as
// they were. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// Each mark is set, and taken off, from the menu in the details of the Machine; what the project then does is read with
// `kubectl`, and in the same details. The number of the MachineDeployment is written with `kubectl`, in the topology of
// its Cluster: no view scales through a topology yet. As in the steps of the deletion, the watches that a change of the
// network aborts are left out of the errors, and counted.

import { expect, it } from "vitest";
import { PRE_DRAIN_HOOK } from "../../e2e/scripts/states.mts";
import { closeNotifications } from "./actions-page";
import { isDeleting, isRunning, MACHINES, machinesOf } from "./machine-deletion-checks";
import {
  CLUSTERS,
  MACHINE_SETS,
  MD,
  NAMESPACE,
  stepsOf,
  TOPOLOGY_DEPLOYMENT,
  WORKER_MILLISECONDS,
} from "./machine-deletion-real-steps";
import { MARK_KEYS, MARK_LABELS, topologyScaleOf, verdictOf } from "./machine-marks-checks";
import {
  FORCE_NOT_UNDONE,
  forcedBy,
  LEFT_OUT,
  LOOKED_AT_AGAIN,
  markSteps,
  NOT_READY_MEANWHILE,
  OFF_ONLY_MEMBER,
  OFF_SKIPPED,
  ROW_ACTED,
} from "./machine-marks-steps";
import { sectionTestId } from "./machines-page";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { MachineRealInputs } from "./machine-deletion-real-steps";

const CORE = "cluster.x-k8s.io";
const HEALTH_CHECKS = `machinehealthchecks.v1beta2.${CORE}`;

// How long a health check may take to see a mark: it looks at its targets every some 20 seconds (from 0 to 20 seconds
// measured for a forced remediation, and up to 35 for a Machine that is left out).
const PASS_MILLISECONDS = 90 * 1000;

const POLL = { interval: 1000 };

/** Registers the cases of R2 and R3, and that of R4 with the control plane at 1, in the `describe` that calls it. */
export function machineMarkRealCases(inputs: MachineRealInputs): void {
  const { opened, kubectl, named } = inputs;
  const { list, seconds, withNetworkChange, inNamespace, onItsPage } = stepsOf(inputs);
  const { change, openMenu, menuGone, buttonOf, untilItem, untilMarked } = markSteps(inputs, NAMESPACE);
  const send = (request: (typeof named)[number]) => named.push(request);

  // The MachineSet of the topology that has Machines, with those Machines by their names, each Running.
  function workers(): { readonly set: KubeObject; readonly machines: readonly KubeObject[] } {
    const set = list(MACHINE_SETS, MD).find(
      ({ metadata, spec }) => metadata.labels?.[TOPOLOGY_DEPLOYMENT] !== undefined && Number(spec?.replicas) > 0,
    );

    if (set === undefined) throw new Error(`${MD} has no MachineSet of its topology with a Machine`);

    const machines = [...machinesOf(list(MACHINES, MD), "MachineSet", String(set.metadata.uid))].sort((a, b) =>
      a.metadata.name < b.metadata.name ? -1 : 1,
    );

    expect(
      machines.map((machine) => isRunning(machine)),
      `whether each Machine of ${set.metadata.name} is Running`,
    ).toEqual([true, true]);
    return { set, machines };
  }

  const there = (machine: KubeObject): KubeObject | undefined =>
    list(MACHINES, MD).find(({ metadata }) => metadata.uid === machine.metadata.uid);

  const targetsOf = (check: string): readonly string[] =>
    (list(HEALTH_CHECKS, MD).find(({ metadata }) => metadata.name === check)?.status?.targets ??
      []) as readonly string[];

  // The health check that has a Machine among its targets, as the project writes them.
  function checkOf({ metadata: { name } }: KubeObject): string {
    const checks = list(HEALTH_CHECKS, MD)
      .map(({ metadata }) => metadata.name)
      .filter((check) => targetsOf(check).includes(name));

    if (checks.length !== 1)
      throw new Error(`${checks.length} health checks have ${name} among their targets, not one`);
    return checks[0];
  }

  // Annotations of a Machine written by `kubectl`, null for one to take off, unless the Machine is gone.
  function annotate(machine: KubeObject, annotations: Readonly<Record<string, string | null>>) {
    if (there(machine) === undefined) return;
    kubectl([
      ...["patch", MACHINES, machine.metadata.name, ...inNamespace, "--type", "merge"],
      ...["--patch", JSON.stringify({ metadata: { uid: machine.metadata.uid, annotations } })],
    ]);
  }

  const unmarked = { [MARK_KEYS.first]: null, [MARK_KEYS.remediate]: null, [MARK_KEYS.skip]: null };

  // Until the MachineSet has this many Machines, each Running and none being deleted, and its health check them all.
  async function untilWorkers(set: KubeObject, check: string, count: number, what: string) {
    const from = Date.now();

    await expect
      .poll(
        () => {
          const machines = list(MACHINES, MD).filter(
            ({ metadata }) => metadata.ownerReferences?.some((owner) => owner.uid === set.metadata.uid) === true,
          );
          const targets = targetsOf(check);

          return [
            ...(machines.length === count ? [] : [`${machines.length} Machines, not ${count}`]),
            ...machines.filter((machine) => !isRunning(machine)).map(({ metadata }) => `${metadata.name} not Running`),
            ...machines
              .filter((machine) => verdictOf(machine, "Ready")?.startsWith("True") !== true)
              .map(({ metadata }) => `${metadata.name} not Ready`),
            ...machines
              .filter(({ metadata }) => !targets.includes(metadata.name))
              .map(({ metadata }) => `${metadata.name} no target of ${check}`),
          ];
        },
        { ...POLL, timeout: WORKER_MILLISECONDS, message: `the workers of ${set.metadata.name} ${what}` },
      )
      .toEqual([]);
    console.log(
      `measured: ${count} Machines of ${set.metadata.name} ${what} ${seconds(from)} after they were asked for`,
    );
  }

  it(
    "R2: marks to go first the worker that the order of the project would not take first, then a scale down of its MachineDeployment from 2 to 1 deletes that one and leaves the other (SPEC-0021, scenario 5; P2, P7)",
    async () => {
      const { set, machines } = workers();
      const [stays, marked] = machines;
      const { name } = marked.metadata;
      const check = checkOf(marked);
      const deployment = String(set.metadata.labels?.[TOPOLOGY_DEPLOYMENT]);
      const scaleTo = (replicas: number): number => {
        const [cluster] = list(CLUSTERS, MD);
        const { from, patch } = topologyScaleOf(cluster, deployment, replicas);

        kubectl([...["patch", CLUSTERS, MD, ...inNamespace, "--type", "json"], ...["--patch", JSON.stringify(patch)]]);
        return from;
      };

      await withNetworkChange(async () => {
        let before: number | undefined;

        try {
          const { drawer, view } = await onItsPage(name);

          // With no mark the first by name goes, of two that are healthy: this is the last.
          await change(
            drawer,
            name,
            "first",
            true,
            { lines: ["Nothing is deleted now. When its MachineSet scales down, this Machine goes first."] },
            send,
          );
          await untilMarked(view, ["Goes first at a scale down"], "of the worker marked to go first");
          expect(isDeleting(there(marked) ?? marked), `whether ${name} is being deleted before the scale down`).toBe(
            false,
          );

          const from = Date.now();

          before = scaleTo(1);
          expect(before, `the replicas of ${deployment} before the step`).toBe(2);
          await expect
            .poll(
              () =>
                list(MACHINES, MD)
                  .filter(({ metadata }) => metadata.ownerReferences?.some(({ uid }) => uid === set.metadata.uid))
                  .map(({ metadata }) => metadata.name),
              { ...POLL, timeout: WORKER_MILLISECONDS, message: `the Machines of ${set.metadata.name} at 1` },
            )
            .toEqual([stays.metadata.name]);
          console.log(`measured: ${name}, marked to go first, gone ${seconds(from)} after the scale down`);
          expect(there(marked), "the Machine that was marked").toBeUndefined();
          expect(there(stays)?.metadata.deletionTimestamp, "the deletionTimestamp of the other").toBeUndefined();
        } finally {
          annotate(marked, unmarked);
          if (before !== undefined) {
            scaleTo(before);
            await untilWorkers(set, check, before, "back at their number");
          }
        }
      });
    },
    2 * WORKER_MILLISECONDS + 120 * 1000,
  );

  it(
    "R3: forces the remediation of a worker held by a pre-drain hook: its health check declares it unhealthy for the mark, with Ready and Available False, its owner deletes it, and the details say both; the hook off, it is replaced (SPEC-0021, P2, P6, P7)",
    async () => {
      const { set, machines } = workers();
      const [machine] = machines;
      const { name } = machine.metadata;
      const check = checkOf(machine);

      await withNetworkChange(async () => {
        try {
          annotate(machine, { [PRE_DRAIN_HOOK]: "" });

          const { drawer, view } = await onItsPage(name);

          await change(
            drawer,
            name,
            "remediate",
            true,
            {
              typed: true,
              lines: [
                `${forcedBy(check, "MachineSet")}: its Pods are moved first, and a new one is made.`,
                NOT_READY_MEANWHILE,
                // The hook too, which says that the view has the annotations that the PATCH leaves as they are.
                `It waits until somebody takes off: ${PRE_DRAIN_HOOK}.`,
                FORCE_NOT_UNDONE,
              ],
            },
            send,
          );

          const from = Date.now();

          // Some 0.2 seconds between the verdict and the deletion, so both are read of a Machine that the hook holds.
          await expect
            .poll(
              () => {
                const now = there(machine);

                return now === undefined
                  ? "gone"
                  : {
                      verdict: verdictOf(now, "HealthCheckSucceeded"),
                      owner: verdictOf(now, "OwnerRemediated"),
                      ready: verdictOf(now, "Ready")?.split(" ")[0],
                      available: verdictOf(now, "Available")?.split(" ")[0],
                      deleting: isDeleting(now),
                    };
              },
              { ...POLL, timeout: PASS_MILLISECONDS, message: `what the project says of ${name}` },
            )
            .toEqual({
              verdict: "False HasRemediateAnnotation",
              owner: "False MachineDeleting",
              ready: "False",
              available: "False",
              deleting: true,
            });
          console.log(`measured: ${name} deleted by its owner ${seconds(from)} after it was asked to be remediated`);
          await untilMarked(view, [ROW_ACTED], "of a Machine whose health check acted");
          await expect
            .poll(async () => (await view.getByTestId(sectionTestId("conditions")).textContent()) ?? "", {
              timeout: 60 * 1000,
              message: `the conditions of ${name} in its details`,
            })
            .toMatch(/^(?=.*False, HasRemediateAnnotation)(?=.*False, MachineDeleting)/s);
          // A Machine that is being deleted has no health, and its activities name the deletion alone.
          await expect
            .poll(async () => (await view.getByTestId(sectionTestId("status")).first().textContent()) ?? "", {
              timeout: 60 * 1000,
              message: `the Status of ${name} in its details`,
            })
            .toContain("Deleting");
          annotate(machine, { [PRE_DRAIN_HOOK]: null });
          await expect
            .poll(() => there(machine) === undefined, {
              ...POLL,
              timeout: WORKER_MILLISECONDS,
              message: `whether ${name} is gone`,
            })
            .toBe(true);
          console.log(`measured: ${name} gone ${seconds(from)} after it was asked to be remediated`);
          await untilWorkers(set, check, 2, `with the one that took the place of ${name}`);
        } finally {
          // The mark off a Machine that its owner does not delete, or the owner could replace it during a later step.
          annotate(machine, { ...unmarked, [PRE_DRAIN_HOOK]: null });
        }
      });
    },
    PASS_MILLISECONDS + 2 * WORKER_MILLISECONDS + 180 * 1000,
  );

  it(
    "R3: skips the remediation of another worker: its name leaves the targets of its health check, Force remediation is off on it meanwhile, and after Stop skipping remediation it is a target again (SPEC-0021, P2, P4, P7)",
    async () => {
      const { machines } = workers();
      const machine = machines[1];
      const { name } = machine.metadata;
      const check = checkOf(machine);

      const untilTarget = async (expected: boolean, what: string) => {
        const from = Date.now();

        await expect
          .poll(() => targetsOf(check).includes(name), {
            ...POLL,
            timeout: PASS_MILLISECONDS,
            message: `whether ${name} is a target of ${check} ${what}`,
          })
          .toBe(expected);
        console.log(
          `measured: ${name} ${expected ? "among" : "out of"} the targets of ${check} ${seconds(from)} ${what}`,
        );
      };

      try {
        const { drawer, view } = await onItsPage(name);

        await change(drawer, name, "skip", true, { lines: [LEFT_OUT] }, send);
        await untilTarget(false, "after its remediation was skipped");
        await untilMarked(view, ["Left out by its health checks"], "of the worker that is left out");
        await openMenu(drawer);
        await untilItem(drawer, "remediate", { label: MARK_LABELS.remediate.set, offer: OFF_SKIPPED });
        await buttonOf(drawer).press("Escape");
        await menuGone(drawer);
        await change(drawer, name, "skip", false, { lines: [LOOKED_AT_AGAIN] }, send);
        await untilTarget(true, "after its remediation was no longer skipped");
        await untilMarked(view, [], "of the worker that is a target again");
        expect(isRunning(there(machine) ?? { ...machine, status: {} }), `whether ${name} still runs`).toBe(true);
      } finally {
        annotate(machine, unmarked);
        await closeNotifications(opened().frame);
      }
      expect(await opened().session.newErrors()).toEqual([]);
    },
    2 * PASS_MILLISECONDS + 180 * 1000,
  );

  it(
    "R4: with the control plane at one, Force remediation is off on its only Machine, with its words (SPEC-0021, P4, P5)",
    async () => {
      const members = list(MACHINES, MD).filter(
        ({ metadata }) => metadata.labels?.[`${CORE}/control-plane`] !== undefined,
      );

      expect(members.length, `the control plane Machines of ${MD}`).toBe(1);

      const { drawer } = await onItsPage(members[0].metadata.name);

      await openMenu(drawer);
      await untilItem(drawer, "remediate", { label: MARK_LABELS.remediate.set, offer: OFF_ONLY_MEMBER });
      await buttonOf(drawer).press("Escape");
      await menuGone(drawer);
    },
    120 * 1000,
  );
}
