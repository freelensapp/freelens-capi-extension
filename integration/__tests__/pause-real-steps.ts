/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the pause of a Cluster on the real project (SPEC-0019, R1, R2), which the session of the actions on the
// real project runs. They end with nothing paused, also after a failure. Its name does not match `*.tests.ts`, so Vitest
// does not collect it as a session.
//
// Each case is done and undone from the views, and read back with `kubectl` until the project has followed, each wait
// with a limit of its own. A Machine is a container of the machine that runs the session, and one that comes or goes
// changes its network interfaces: the watches of the frame that Chromium then aborts are left out of the errors, from the
// start of a case to its end, and counted (`expectNetworkChange`).

import { expect, it } from "vitest";
import {
  COUNTED_RESOURCES,
  conditionWords,
  countedObjects,
  deploymentLike,
  formsOf,
  namesOf,
  PAUSE_ICON,
  PRE_DRAIN_HOOK,
  pausedConditionOf,
  RESUME_ICON,
} from "./pause-checks";
import { pauseSteps } from "./pause-steps";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { PauseStepInputs } from "./pause-steps";

/** The Cluster of the steps, and its MachineDeployment outside the topology, which the session makes. */
interface PauseRealInputs extends PauseStepInputs {
  readonly cluster: string;
  readonly machineDeployment: string;
}

const MACHINES = "machines.v1beta2.cluster.x-k8s.io";
const DEPLOYMENTS = "machinedeployments.v1beta2.cluster.x-k8s.io";
const SETS = "machinesets.v1beta2.cluster.x-k8s.io";
const DEV_MACHINES = "devmachines.v1beta2.infrastructure.cluster.x-k8s.io";

// How long the project may take to say a pause or a resume, 7 s the slowest that was measured, and to make or to delete a
// Machine, about a minute.
const SAID_MILLISECONDS = 60 * 1000;
const MACHINE_MILLISECONDS = 180 * 1000;
// How long nothing may move while the Cluster is paused.
const STILL_MILLISECONDS = 60 * 1000;
const POLL = { interval: 2000 };

/** Registers the cases of R1 and R2 in the `describe` that calls it. */
export function pauseRealCases(inputs: PauseRealInputs): void {
  const { opened, kubectl, namespace, wrote, cluster, machineDeployment } = inputs;
  const { read, setForms, fromList, fromTree, untilOffered, untilRow, act } = pauseSteps(inputs, wrote);

  const inNamespace = ["--namespace", namespace];

  function list(resources: string, ...args: string[]): KubeObject[] {
    return (
      JSON.parse(kubectl(["get", resources, ...inNamespace, ...args, "--output", "json"])) as { items: KubeObject[] }
    ).items;
  }

  // An object by its name; undefined once it is gone.
  function find(resource: string, name: string): KubeObject | undefined {
    const text = kubectl(["get", resource, name, ...inNamespace, "--ignore-not-found", "--output", "json"]).trim();

    return text === "" ? undefined : (JSON.parse(text) as KubeObject);
  }

  const machinesOf = (deployment: string): KubeObject[] =>
    list(MACHINES, "--selector", `cluster.x-k8s.io/deployment-name=${deployment}`);
  const machineNames = (deployment: string) => machinesOf(deployment).map(({ metadata }) => metadata.name);
  const isDeleting = (object: KubeObject | undefined) => object?.metadata.deletionTimestamp !== undefined;
  const everyObject = () => countedObjects(list(COUNTED_RESOURCES.join(",")), cluster, "tree");

  function patch(resource: string, name: string, change: unknown) {
    kubectl(["patch", resource, name, ...inNamespace, "--type", "merge", "--patch", JSON.stringify(change)]);
    wrote(`${resource} ${name}: ${JSON.stringify(change)}`);
  }

  function remove(resource: string, name: string) {
    kubectl(["delete", resource, name, ...inNamespace, "--ignore-not-found", "--wait=false"]);
    wrote(`${resource} ${name}: deleted`);
  }

  const annotate = (machine: string, annotation: string, value: string | null) =>
    patch(MACHINES, machine, { metadata: { annotations: { [annotation]: value } } });

  // Waits until the Machines of a MachineDeployment are as many as asked for, each available and none being deleted.
  async function untilRuns(deployment: string, count: number) {
    await expect
      .poll(
        () => {
          const machines = machinesOf(deployment);

          return {
            machines: machines.length,
            available: machines.filter((each) => /^True /.test(conditionWords(each, "Available"))).length,
            deleting: machines.filter(isDeleting).length,
          };
        },
        { ...POLL, timeout: MACHINE_MILLISECONDS, message: `the Machines of ${deployment}` },
      )
      .toEqual({ machines: count, available: count, deleting: 0 });
  }

  function scale(deployment: string, replicas: number) {
    patch(DEPLOYMENTS, deployment, { spec: { replicas } });
  }

  // Waits until the Cluster and every object of it say that they are paused, or that they are not (F4).
  async function untilAllSay(status: "True" | "False") {
    const since = Date.now();

    await expect
      .poll(() => namesOf([read(cluster), ...everyObject()].filter((each) => pausedConditionOf(each) !== status)), {
        interval: 500,
        timeout: SAID_MILLISECONDS,
        message: `the objects whose Paused is not ${status}`,
      })
      .toEqual([]);
    console.log(`measured: every object says Paused ${status} ${((Date.now() - since) / 1000).toFixed(1)} s later`);
  }

  // Reads the same thing for a minute, each time as it must be: nothing moves while the Cluster is paused (F5, F7).
  async function staysFor(what: string, holds: () => unknown, expected: unknown) {
    const end = Date.now() + STILL_MILLISECONDS;

    while (Date.now() < end) {
      expect(holds(), what).toEqual(expected);
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
    expect(holds(), what).toEqual(expected);
  }

  // Each step of the end is made also when one before it failed, and the first failure of the case is the one told.
  async function restored(run: () => Promise<void>, ...undo: readonly (() => void | Promise<void>)[]) {
    const { session, frame } = opened();
    const leftOutBefore = session.networkChangesLeftOut().length;
    const end = session.expectNetworkChange(new URL(frame.url()).host);
    const failures: unknown[] = [];

    for (const each of [run, () => setForms(cluster, { field: null, annotation: null }), ...undo]) {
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
    if (failures.length > 1)
      throw new AggregateError(failures, `The case failed, and its end too: ${failures.join("; ")}`);
    expect(await session.newErrors()).toEqual([]);
  }

  const emptied = async () => {
    scale(machineDeployment, 0);
    await untilRuns(machineDeployment, 0);
  };

  it(
    "R1: pauses a Cluster from the root of its tree, every object says so and is counted; a scale and the deletion of a Machine wait for a minute; Resume names both, then the Machine goes and two run (scenarios 1 and 2; P1, P4, P6)",
    async () => {
      await restored(async () => {
        scale(machineDeployment, 1);
        await untilRuns(machineDeployment, 1);

        const [machine] = machineNames(machineDeployment);
        const drawer = await fromTree(cluster);

        await untilOffered(drawer, ["pause"]);
        await act("pause", cluster, drawer.getByTestId(PAUSE_ICON), [
          "What is asked meanwhile, a deletion too, waits, and starts at the resume.",
        ]);
        await untilAllSay("True");

        const count = everyObject().length;

        await untilRow(drawer, { said: count, all: count, still: [], notYet: [], doNotSay: [], treeCounts: false });

        scale(machineDeployment, 2);
        remove(MACHINES, machine);
        await staysFor(
          "the Machines of a paused Cluster",
          () => ({
            machines: machineNames(machineDeployment),
            deletionAsked: isDeleting(find(MACHINES, machine)),
            infrastructure: find(DEV_MACHINES, machine) !== undefined && !isDeleting(find(DEV_MACHINES, machine)),
          }),
          { machines: [machine], deletionAsked: true, infrastructure: true },
        );

        await act("resume", cluster, drawer.getByTestId(RESUME_ICON), [
          `Being deleted: Machine ${machine}.`,
          new RegExp(`Changed meanwhile: [^.]*MachineDeployment ${machineDeployment}\\b`),
        ]);
        await untilAllSay("False");
        await expect
          .poll(() => find(MACHINES, machine)?.metadata.name, { ...POLL, timeout: MACHINE_MILLISECONDS })
          .toBeUndefined();
        await untilRuns(machineDeployment, 2);
        await untilOffered(drawer, ["pause"]);
        await untilRow(drawer, undefined);
      }, emptied);
    },
    // The Machine before the pause, the minute, the end of one and the two after it, the way back, and the views.
    4 * MACHINE_MILLISECONDS + STILL_MILLISECONDS + 5 * SAID_MILLISECONDS,
  );

  it(
    "R2: under the annotation alone the topology stops and a Machine that is deleted goes all the same; Pause beside it, then one Resume, and the Cluster has neither form (P1, P2)",
    async () => {
      await restored(async () => {
        scale(machineDeployment, 1);
        await untilRuns(machineDeployment, 1);

        const [machine] = machineNames(machineDeployment);
        const annotation = { field: null, annotation: "" };

        setForms(cluster, annotation);
        await expect
          .poll(() => conditionWords(read(cluster), "TopologyReconciled"), { ...POLL, timeout: SAID_MILLISECONDS })
          .toBe("False Paused");
        remove(MACHINES, machine);
        await expect
          .poll(() => find(MACHINES, machine)?.metadata.name, { ...POLL, timeout: MACHINE_MILLISECONDS })
          .toBeUndefined();
        expect(formsOf(read(cluster)), "the forms while the Machine went").toEqual(annotation);
        // The MachineSet, which the annotation does not stop, makes another. The objects of a Machine say nothing of a pause
        // until the Machine is their owner, which a pause at that very moment would hold back.
        await untilRuns(machineDeployment, 1);

        const drawer = await fromList(cluster);

        await untilOffered(drawer, ["pause", "resume"]);
        await untilRow(drawer, undefined);
        await act("pause", cluster, drawer.getByTestId(PAUSE_ICON), [
          "The Cluster alone is paused: this stops its machines too.",
        ]);
        await untilAllSay("True");
        await untilOffered(drawer, ["resume"]);
        await act("resume", cluster, drawer.getByTestId(RESUME_ICON), [
          "Cluster API works on this Cluster again. What waited starts at once, all together.",
        ]);
        await untilAllSay("False");
        await untilOffered(drawer, ["pause"]);
      }, emptied);
    },
    4 * MACHINE_MILLISECONDS + 5 * SAID_MILLISECONDS,
  );

  it(
    "R2: a pause holds a deletion that has begun: a MachineDeployment whose Machine a hook holds stays for a minute once the hook is gone, and all of it goes at the resume (F5; P3, P4)",
    async () => {
      const name = `${machineDeployment}-hook`;
      const source = find(DEPLOYMENTS, machineDeployment);

      if (source === undefined) throw new Error(`The session made no MachineDeployment ${machineDeployment}`);

      const setsOf = () => list(SETS, "--selector", `cluster.x-k8s.io/deployment-name=${name}`);
      const left = () => [
        ...namesOf([find(DEPLOYMENTS, name)].filter((each) => each !== undefined)),
        ...namesOf(setsOf()),
        ...namesOf(machinesOf(name)),
      ];
      const untilGone = () =>
        expect.poll(left, { ...POLL, timeout: MACHINE_MILLISECONDS, message: `what is left of ${name}` }).toEqual([]);

      await restored(
        async () => {
          kubectl(["create", "--filename", "-"], { input: JSON.stringify(deploymentLike(source, name)) });
          wrote(`created MachineDeployment ${name}`);
          await untilRuns(name, 1);

          const [machine] = machineNames(name);

          annotate(machine, PRE_DRAIN_HOOK, "");
          remove(DEPLOYMENTS, name);
          await expect
            .poll(() => conditionWords(find(MACHINES, machine) as KubeObject, "Deleting"), {
              ...POLL,
              timeout: SAID_MILLISECONDS,
              message: "the deletion that the hook holds",
            })
            .toBe("True WaitingForPreDrainHook");

          const drawer = await fromList(cluster);

          await untilOffered(drawer, ["pause"]);
          await act("pause", cluster, drawer.getByTestId(PAUSE_ICON), []);
          await untilAllSay("True");

          const held = left();

          annotate(machine, PRE_DRAIN_HOOK, null);
          await staysFor("what the pause holds of the deletion", left, held);
          await act("resume", cluster, drawer.getByTestId(RESUME_ICON), [
            new RegExp(`Being deleted: [^.]*MachineDeployment ${name}, with its Machine\\b`),
          ]);
          await untilAllSay("False");
          await untilGone();
        },
        () => {
          for (const each of machineNames(name)) annotate(each, PRE_DRAIN_HOOK, null);
        },
        async () => {
          remove(DEPLOYMENTS, name);
          await untilGone();
        },
      );
    },
    3 * MACHINE_MILLISECONDS + STILL_MILLISECONDS + 6 * SAID_MILLISECONDS,
  );
}
