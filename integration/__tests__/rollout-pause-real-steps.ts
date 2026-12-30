/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The step of Pause rollouts and Resume rollouts on the real project (SPEC-0019, "Tests", R3), which the session
// `actions-real` calls in one line. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// It acts on a MachineDeployment of its own, made from the one of the session, beside a topology that knows nothing of it
// and leaves it alone, with a MachineHealthCheck and a copy of its infrastructure template, whose name is the change that
// waits. The end of the step, also after a failure, deletes the three; its start deletes first what a run that was killed
// left.
//
// The development provider makes each Machine a container of the machine that runs the session, so an instance that comes
// or goes changes its network interfaces, and Chromium then aborts the watches of the frame: the step leaves those watches
// alone out of the errors (`expectNetworkChange`), and logs how many.

import { expect, it } from "vitest";
import { conditionStatusOf } from "./actions-restart-checks";
import { conditionWords, deploymentLike, namesOf } from "./pause-checks";
import {
  CLONED_FROM_NAME,
  healthCheckFor,
  REMEDIATE_MACHINE,
  resumeLineOf,
  templateCopy,
  withTemplate,
} from "./rollout-pause-checks";
import { NONE_REPAIRED, PAUSE_WAITS, REST_GOES_ON, rolloutPauseSteps, STILL_SCALES } from "./rollout-pause-steps";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { PauseStepInputs } from "./pause-steps";

/** The MachineDeployment of the session outside the topology, which the step makes its own from. */
interface RolloutPauseRealInputs extends PauseStepInputs {
  readonly machineDeployment: string;
}

const MACHINES = "machines.v1beta2.cluster.x-k8s.io";
const DEPLOYMENTS = "machinedeployments.v1beta2.cluster.x-k8s.io";
const SETS = "machinesets.v1beta2.cluster.x-k8s.io";
const HEALTH_CHECKS = "machinehealthchecks.v1beta2.cluster.x-k8s.io";
const TEMPLATES = "devmachinetemplates.v1beta2.infrastructure.cluster.x-k8s.io";
const DEV_MACHINES = "devmachines.v1beta2.infrastructure.cluster.x-k8s.io";

// How long the project may take to say something in a status, and to make or to delete a Machine, about a minute.
const SAID_MILLISECONDS = 60 * 1000;
const MACHINE_MILLISECONDS = 180 * 1000;
// How long nothing may move while a change waits.
const STILL_MILLISECONDS = 60 * 1000;
const POLL = { interval: 2000 };

/** Registers the case of R3 in the `describe` that calls it. */
export function rolloutPauseRealCases(inputs: RolloutPauseRealInputs): void {
  const { opened, kubectl, namespace, wrote, machineDeployment } = inputs;
  const { read, onItsPage, untilRow, act } = rolloutPauseSteps(inputs);
  const name = `${machineDeployment}-rollouts`;

  const inNamespace = ["--namespace", namespace];

  // An object by its name; undefined once it is gone.
  function find(resource: string, object: string): KubeObject | undefined {
    const text = kubectl(["get", resource, object, ...inNamespace, "--ignore-not-found", "--output", "json"]).trim();

    return text === "" ? undefined : (JSON.parse(text) as KubeObject);
  }

  function found(resource: string, object: string): KubeObject {
    const there = find(resource, object);

    if (there === undefined) throw new Error(`There is no ${resource} ${object}`);
    return there;
  }

  // What the MachineDeployment of the step made, by its name in the labels.
  function made(resource: string): KubeObject[] {
    const selector = ["--selector", `cluster.x-k8s.io/deployment-name=${name}`];

    return (
      JSON.parse(kubectl(["get", resource, ...inNamespace, ...selector, "--output", "json"])) as {
        items: KubeObject[];
      }
    ).items;
  }

  function create(object: KubeObject) {
    kubectl(["create", "--filename", "-"], { input: JSON.stringify(object) });
    wrote(`created ${object.kind} ${object.metadata.name}`);
  }

  function patch(resource: string, object: string, change: unknown) {
    kubectl(["patch", resource, object, ...inNamespace, "--type", "merge", "--patch", JSON.stringify(change)]);
    wrote(`${resource} ${object}: ${JSON.stringify(change)}`);
  }

  async function removed(resource: string, left: () => readonly KubeObject[]) {
    kubectl(["delete", resource, name, ...inNamespace, "--ignore-not-found", "--wait=false"]);
    wrote(`${resource} ${name}: deleted`);
    await expect
      .poll(() => namesOf(left()), { ...POLL, timeout: MACHINE_MILLISECONDS, message: `what is left of ${name}` })
      .toEqual([]);
  }

  const itself = (resource: string) => [find(resource, name)].filter((each) => each !== undefined);

  // The MachineHealthCheck goes first, so that it repairs nothing of what goes after it; the template last, since the
  // Machines are made from it.
  const undo = [
    () => removed(HEALTH_CHECKS, () => itself(HEALTH_CHECKS)),
    () => removed(DEPLOYMENTS, () => [...itself(DEPLOYMENTS), ...made(SETS), ...made(MACHINES)]),
    () => removed(TEMPLATES, () => itself(TEMPLATES)),
  ];

  const isDeleting = ({ metadata }: KubeObject) => metadata.deletionTimestamp !== undefined;
  const uidsOf = (objects: readonly KubeObject[]) => objects.map(({ metadata }) => String(metadata.uid)).sort();
  const rollingOut = () => conditionStatusOf(read(name), "RollingOut");

  // Waits until the Machines are as many as asked for, each available and none being deleted, and gives them.
  async function untilRuns(count: number): Promise<KubeObject[]> {
    await expect
      .poll(
        () => {
          const machines = made(MACHINES);

          return {
            machines: machines.length,
            available: machines.filter((each) => conditionStatusOf(each, "Available") === "True").length,
            deleting: machines.filter(isDeleting).length,
          };
        },
        { ...POLL, timeout: MACHINE_MILLISECONDS, message: `the Machines of ${name}` },
      )
      .toEqual({ machines: count, available: count, deleting: 0 });
    return made(MACHINES);
  }

  // Reads the same thing for a minute, each time as it must be.
  async function staysFor(what: string, holds: () => unknown, expected: unknown) {
    const end = Date.now() + STILL_MILLISECONDS;

    for (;;) {
      expect(holds(), what).toEqual(expected);
      if (Date.now() >= end) return;
      await new Promise((resolve) => setTimeout(resolve, 5000));
    }
  }

  // Each step of the end is made also when one before it failed, and the first failure of the case is the one told.
  async function cleared(run: () => Promise<void>) {
    const { session, frame } = opened();
    const leftOutBefore = session.networkChangesLeftOut().length;
    const end = session.expectNetworkChange(new URL(frame.url()).host);
    const failures: unknown[] = [];

    for (const each of [run, ...undo]) {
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

  it(
    "R3: with its rollouts paused from its page a MachineDeployment makes no MachineSet for a change of its template and still scales, and a Machine marked for remediation is not replaced; Resume rollouts replaces them all (P7, F12)",
    async () => {
      await cleared(async () => {
        for (const each of undo) await each();

        const source = found(DEPLOYMENTS, machineDeployment);
        const { infrastructureRef } = (source.spec as Record<string, any>).template.spec;

        create(templateCopy(found(TEMPLATES, infrastructureRef.name), name));
        create(deploymentLike(source, name));
        create(healthCheckFor(read(name), name));

        const [first] = await untilRuns(1);
        const sets = uidsOf(made(SETS));

        expect(sets, "the MachineSets before the change").toHaveLength(1);

        const view = await onItsPage(name);

        await untilRow(view, false);
        await act("pause", name, view, [PAUSE_WAITS, REST_GOES_ON], { compared: "spec" });
        await untilRow(view, true, [STILL_SCALES]);

        patch(DEPLOYMENTS, name, withTemplate(name));
        await expect
          .poll(rollingOut, { ...POLL, timeout: SAID_MILLISECONDS, message: "RollingOut after the change" })
          .toBe("True");
        await staysFor(
          "what a paused rollout makes for a change of its template",
          () => ({ sets: uidsOf(made(SETS)), machines: uidsOf(made(MACHINES)), rollingOut: rollingOut() }),
          { sets, machines: uidsOf([first]), rollingOut: "True" },
        );
        // From here no MachineSet is the current one, and the row says what follows (F12).
        await untilRow(view, true, [STILL_SCALES, NONE_REPAIRED]);

        patch(DEPLOYMENTS, name, { spec: { replicas: 2 } });

        const old = await untilRuns(2);

        expect(uidsOf(made(SETS)), "the MachineSets after the scaling").toEqual(sets);

        const marked = first.metadata.name;

        patch(MACHINES, marked, { metadata: { annotations: { [REMEDIATE_MACHINE]: "" } } });
        await expect
          .poll(() => conditionStatusOf(found(MACHINES, marked), "OwnerRemediated"), {
            ...POLL,
            timeout: SAID_MILLISECONDS,
            message: "OwnerRemediated of the marked Machine",
          })
          .toBe("False");
        await staysFor(
          "the Machines while one of them is marked for remediation",
          () => ({
            machines: uidsOf(made(MACHINES)),
            deleting: namesOf(made(MACHINES).filter(isDeleting)),
            ownerRemediated: conditionStatusOf(found(MACHINES, marked), "OwnerRemediated"),
          }),
          { machines: uidsOf(old), deleting: [], ownerRemediated: "False" },
        );
        console.log(
          `measured: a minute after its mark, OwnerRemediated of the Machine is ${conditionWords(found(MACHINES, marked), "OwnerRemediated")}`,
        );

        const waiting = resumeLineOf(read(name));

        expect(waiting, "what the confirmation says of the Machines").toBe(
          "Its rollout starts at once: 0 of its 2 Machines are up to date.",
        );
        await act("resume", name, view, [waiting], { compared: "spec" });

        const resumedAt = Date.now();

        await expect
          .poll(
            () => {
              const machines = made(MACHINES);

              return {
                machines: machines.length,
                deleting: machines.filter(isDeleting).length,
                available: machines.filter((each) => conditionStatusOf(each, "Available") === "True").length,
                ofBefore: uidsOf(machines).filter((uid) => uidsOf(old).includes(uid)).length,
                // The object of the provider has the name of its Machine, and says of which template it was made.
                ofTheCopy: machines.filter(
                  ({ metadata }) =>
                    find(DEV_MACHINES, metadata.name)?.metadata.annotations?.[CLONED_FROM_NAME] === name,
                ).length,
                rollingOut: rollingOut(),
              };
            },
            { ...POLL, timeout: 3 * MACHINE_MILLISECONDS, message: `the Machines of ${name} after the resume` },
          )
          .toEqual({ machines: 2, deleting: 0, available: 2, ofBefore: 0, ofTheCopy: 2, rollingOut: "False" });
        console.log(
          `measured: every Machine replaced ${((Date.now() - resumedAt) / 1000).toFixed(1)} s after the resume`,
        );
        await untilRow(view, false);
      });
    },
    // The two waits for a Machine, those of the rollout, the end of what is there before and after, the two minutes, and
    // what the views and the statuses take around them.
    11 * MACHINE_MILLISECONDS + 2 * STILL_MILLISECONDS + 6 * SAID_MILLISECONDS,
  );
}
