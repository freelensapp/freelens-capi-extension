/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the deletion of a Machine on the real project (SPEC-0021, R1, R4), which the session of the actions on the
// real project runs. They wait until the project made every Machine again. Its name does not match `*.tests.ts`, so
// Vitest does not collect it as a session.
//
// Each case deletes one Machine from a view, by the uid that `kubectl` read before, and follows it with `kubectl` and in
// the view until its owner has as many Machines as it wants. A Machine is a container of the machine that runs the
// session, and one that comes or goes changes its network interfaces: the watches of the frame that Chromium then aborts
// are left out of the errors, from the start of a case to its end, and counted (`expectNetworkChange`).

import { expect, it } from "vitest";
import { closeNotifications } from "./actions-page";
import {
  isDeleting,
  isRunning,
  MACHINE_DELETE,
  MACHINES,
  machinesOf,
  membersNotSettled,
  newMachines,
} from "./machine-deletion-checks";
import {
  DRAINED,
  machineSteps,
  OFF_LAST,
  offAnotherGoing,
  offerOf,
  SET_MAKES_ONE,
  untilOffer,
} from "./machine-deletion-steps";
import { drawnRows, rowInView } from "./tree-page";

import type { Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { MachineStepInputs } from "./machine-deletion-steps";

/** The requests that the steps send go to `named`, which the last case of the session compares with those recorded. */
export interface MachineRealInputs extends Omit<MachineStepInputs, "step"> {
  readonly named: NamedWrite[];
}

export const NAMESPACE = "default";
export const MD = "freelens-capi-md";
const MP = "freelens-capi-mp";

const CORE = "cluster.x-k8s.io";
export const CLUSTERS = `clusters.v1beta2.${CORE}`;
const MACHINE_POOLS = `machinepools.v1beta2.${CORE}`;
export const MACHINE_SETS = `machinesets.v1beta2.${CORE}`;
const CONTROL_PLANES = "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io";
const CLUSTER_NAME = `${CORE}/cluster-name`;
export const TOPOLOGY_DEPLOYMENT = "topology.cluster.x-k8s.io/deployment-name";

// The hook by which the step of three members holds the one that goes, so that the others are read meanwhile: with no Pod
// to wait for a Machine is gone in 5 seconds.
const HOLD = "pre-drain.delete.hook.machine.cluster.x-k8s.io/freelens-capi-actions";

// How long a Machine and its place may take: a worker was gone after 3 s and its successor Available after 47 s; a
// control plane member after 5 s, its successor with its Node after 106 s, and then the conditions of three, while the
// API server of the workload cluster was unsteady for some four minutes.
export const WORKER_MILLISECONDS = 180 * 1000;
const POOL_MILLISECONDS = 120 * 1000;
const MEMBER_MILLISECONDS = 420 * 1000;
// From one member to three took 101 s, and back to one 150 s.
const SCALED_MILLISECONDS = 300 * 1000;

const POLL = { interval: 1000 };

/** The readings and the steps on the real project that its cases of the deletion and of the marks share. */
export function stepsOf(inputs: MachineRealInputs) {
  const { opened, kubectl, named } = inputs;
  const steps = machineSteps(inputs, NAMESPACE);
  const inNamespace = ["--namespace", NAMESPACE];

  function list(resources: string, cluster: string): KubeObject[] {
    return (
      JSON.parse(
        kubectl(["get", resources, ...inNamespace, "--selector", `${CLUSTER_NAME}=${cluster}`, "--output", "json"]),
      ) as { items: KubeObject[] }
    ).items;
  }

  const only = (resources: string, cluster: string): KubeObject => {
    const found = list(resources, cluster);

    if (found.length !== 1) throw new Error(`${cluster} has ${found.length} ${resources}, not one`);
    return found[0];
  };

  const seconds = (from: number) => `${((Date.now() - from) / 1000).toFixed(1)} s`;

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

  // A Machine deleted from its icon; its two requests are named before the confirmation can send the second.
  async function erase(icon: Locator, machine: KubeObject, lines: readonly string[]) {
    named.push(...steps.requestsOf(machine));
    await steps.erase(icon, machine.metadata.name, lines);
    await closeNotifications(opened().frame);
  }

  return { ...steps, list, only, seconds, withNetworkChange, erase, inNamespace };
}

/** Registers the cases of R1, and those of R4, in the `describe` that calls it. */
export function machineDeletionRealCases(inputs: MachineRealInputs): void {
  const { kubectl } = inputs;
  const { list, only, seconds, withNetworkChange, erase, inNamespace, onItsPage, inItsTree } = stepsOf(inputs);

  it(
    "R1: deletes a worker of a MachineDeployment from its node in the tree: it goes, its MachineSet, Replacing meanwhile, makes one new Machine and never two, and that one runs (SPEC-0021, scenario 1; P3, P6, P7)",
    async () => {
      const set = list(MACHINE_SETS, MD).find(
        ({ metadata, spec }) => metadata.labels?.[TOPOLOGY_DEPLOYMENT] !== undefined && Number(spec?.replicas) > 0,
      );

      if (set === undefined) throw new Error(`${MD} has no MachineSet of its topology with a Machine`);

      const { name: setName, uid } = set.metadata;
      const before = machinesOf(list(MACHINES, MD), "MachineSet", String(uid));
      const [machine] = before;

      expect(before.length, `the Machines of ${setName}`).toBe(Number(set.spec?.replicas));
      expect(before.every(isRunning), `whether each Machine of ${setName} is Running`).toBe(true);
      await withNetworkChange(async () => {
        const { tree, drawer, icon } = await inItsTree(MD, machine.metadata.name);
        const setRow = `${CORE}/MachineSet/${setName}`;

        await rowInView(tree, setRow);
        await erase(icon, machine, [DRAINED, SET_MAKES_ONE]);

        // The Machine is gone in some 3 seconds, so each reading takes the row of its MachineSet and the drawer together.
        const sentAt = Date.now();
        const activities = new Set<string>();
        const offers = new Set<string>();
        let most = 0;
        let goneAt: number | undefined;

        for (;;) {
          const row = (await drawnRows(tree)).find(({ id }) => id === setRow);

          for (const { word } of row?.activities ?? []) activities.add(word);
          if ((await icon.count()) > 0) offers.add(await offerOf(icon).catch(() => "not there"));

          const now = list(MACHINES, MD);
          const made = newMachines(before, machinesOf(now, "MachineSet", String(uid)));

          most = Math.max(most, made.length);
          if (goneAt === undefined && !now.some((each) => each.metadata.uid === machine.metadata.uid)) {
            goneAt = Date.now();
            console.log(`measured: ${machine.metadata.name} gone ${seconds(sentAt)} after its DELETE`);
          }

          const running = machinesOf(now, "MachineSet", String(uid)).filter(isRunning);

          if (goneAt !== undefined && made.length > 0 && running.length === before.length) {
            console.log(`measured: ${made.join(", ")} Running ${seconds(sentAt)} after the DELETE`);
            break;
          }
          if (Date.now() - sentAt > WORKER_MILLISECONDS) {
            throw new Error(
              `${setName} has ${running.length} Machines Running and ${made.length} new ones, ${seconds(sentAt)} after the DELETE; ${machine.metadata.name} is ${goneAt === undefined ? "still there" : "gone"}`,
            );
          }
          await new Promise((resolve) => setTimeout(resolve, goneAt === undefined ? 200 : 1000));
        }
        console.log(`read: the activities of ${setName}: ${[...activities].join(", ")}`);
        console.log(`read: what the icon offered: ${[...offers].join(" | ")}`);
        expect(most, `the new Machines of ${setName} at one time`).toBe(1);
        expect([...activities], `the activities of ${setName} meanwhile`).toContain("Replacing");
        expect([...offers], "what the icon offered while the Machine went").toContain("It is already being deleted.");
        await expect
          .poll(async () => (await drawer.textContent()) ?? "", { ...POLL, timeout: 60 * 1000 })
          .toContain("was there, and is gone.");
      });
    },
    WORKER_MILLISECONDS + 120 * 1000,
  );

  it(
    "R1: deletes the instance of a MachinePool from the page of the Machines: it goes, and what its provider then does is written in the log as a fact (SPEC-0021, P3, P6)",
    async () => {
      const pool = only(MACHINE_POOLS, MP);
      const before = machinesOf(list(MACHINES, MP), "MachinePool", String(pool.metadata.uid));
      const [machine] = before;

      if (machine === undefined) throw new Error(`The MachinePool of ${MP} has no Machine`);
      await withNetworkChange(async () => {
        const { icon } = await onItsPage(machine.metadata.name);

        await erase(icon, machine, [
          `Its infrastructure provider decides whether a new one is made. The MachinePool still asks for ${Number(pool.spec?.replicas)}.`,
        ]);

        const sentAt = Date.now();

        await expect
          .poll(() => list(MACHINES, MP).some((each) => each.metadata.uid === machine.metadata.uid), {
            ...POLL,
            timeout: WORKER_MILLISECONDS,
            message: `whether ${machine.metadata.name} is still there`,
          })
          .toBe(false);
        console.log(`measured: ${machine.metadata.name}, of a MachinePool, gone ${seconds(sentAt)} after its DELETE`);

        // A fact of the provider and no promise of the view, so nothing is asserted: how many Machines the pool has now.
        const wanted = Number(pool.spec?.replicas);
        let made: readonly string[] = [];
        let running = 0;

        while (running < wanted && Date.now() - sentAt < POOL_MILLISECONDS) {
          const now = machinesOf(list(MACHINES, MP), "MachinePool", String(pool.metadata.uid));

          made = newMachines(before, now);
          running = now.filter(isRunning).length;
          if (running < wanted) await new Promise((resolve) => setTimeout(resolve, 2000));
        }
        console.log(
          `a fact of the provider of the MachinePool: ${made.length === 0 ? "no new Machine" : `${made.join(", ")} made`}, ${running} of ${wanted} Running ${seconds(sentAt)} after the DELETE`,
        );
      });
    },
    WORKER_MILLISECONDS + POOL_MILLISECONDS + 60 * 1000,
  );

  it(
    "R4: refuses the only control plane Machine of a Cluster, with its words (SPEC-0021, scenario 2; P5)",
    async () => {
      const members = list(MACHINES, MD).filter(
        ({ metadata }) => metadata.labels?.[`${CORE}/control-plane`] !== undefined,
      );

      expect(members.length, `the control plane Machines of ${MD}`).toBe(1);
      await untilOffer((await onItsPage(members[0].metadata.name)).icon, OFF_LAST);
      expect(
        isDeleting(list(MACHINES, MD).find(({ metadata }) => metadata.uid === members[0].metadata.uid) ?? members[0]),
      ).toBe(false);
    },
    120 * 1000,
  );

  // A case of its own until the step R3 of SPEC-0018, which has the control plane at three, calls `deleteMemberOfThree`.
  it(
    "R4: with the control plane at three, deletes one member, with the two others off meanwhile, and the control plane has three again and its etcd healthy (SPEC-0021, P5, P7)",
    async () => {
      const scaleTo = async (replicas: number) => {
        const from = Date.now();

        kubectl([
          ...["patch", CLUSTERS, MD, ...inNamespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ spec: { topology: { controlPlane: { replicas } } } })],
        ]);
        await expect
          .poll(() => membersNotSettled(list(MACHINES, MD), only(CONTROL_PLANES, MD), replicas), {
            ...POLL,
            timeout: SCALED_MILLISECONDS,
            message: `the control plane of ${MD} at ${replicas}`,
          })
          .toEqual([]);
        console.log(`measured: the control plane of ${MD} at ${replicas} ${seconds(from)} after the patch`);
      };

      await withNetworkChange(async () => {
        try {
          await scaleTo(3);
          await deleteMemberOfThree(inputs);
        } finally {
          await scaleTo(1);
        }
      });
    },
    2 * SCALED_MILLISECONDS + MEMBER_MILLISECONDS + 120 * 1000,
  );
}

/** R4 with the control plane at 3: one member deleted, and three again. The scaling of the control planes calls it. */
export async function deleteMemberOfThree(inputs: MachineRealInputs): Promise<void> {
  const { opened, kubectl } = inputs;
  const { list, only, seconds, erase, inNamespace, onItsPage } = stepsOf(inputs);
  const controlPlane = only(CONTROL_PLANES, MD);
  const members = machinesOf(list(MACHINES, MD), "KubeadmControlPlane", String(controlPlane.metadata.uid));
  const [machine, ...others] = members;
  const { name, uid } = machine.metadata;

  const hold = (value: string | null) => {
    // Gone already, or never held: nothing to take off.
    if (value === null && !list(MACHINES, MD).some(({ metadata }) => metadata.uid === uid)) return;
    kubectl([
      ...["patch", MACHINES, name, ...inNamespace, "--type", "merge"],
      ...["--patch", JSON.stringify({ metadata: { uid, annotations: { [HOLD]: value } } })],
    ]);
  };

  expect(members.length, `the members of the control plane of ${MD}`).toBe(3);
  try {
    hold("");

    const { icon } = await onItsPage(name);

    // The conditions of the other members may still say otherwise for some seconds.
    await untilOffer(icon, "on", 120 * 1000);
    await erase(icon, { ...machine }, [
      DRAINED,
      "Its etcd member is removed.",
      "Once it is gone, its control plane makes a new one. Until then it has one member less.",
      `It waits until somebody takes off: ${HOLD}.`,
    ]);
    for (const other of others) {
      await untilOffer((await onItsPage(other.metadata.name)).icon, offAnotherGoing(name));
    }
  } finally {
    hold(null);
  }

  const from = Date.now();

  await expect
    .poll(
      () => {
        const machines = list(MACHINES, MD);

        return [
          ...(machines.some(({ metadata }) => metadata.uid === uid) ? [`${name} is still there`] : []),
          ...membersNotSettled(machines, only(CONTROL_PLANES, MD), 3),
        ];
      },
      { ...POLL, timeout: MEMBER_MILLISECONDS, message: `the control plane of ${MD} after ${name}` },
    )
    .toEqual([]);
  console.log(`measured: three members again, etcd healthy, ${seconds(from)} after ${name} was let go`);

  // The icon of a member that stayed is on again, once the views read what the project says.
  await onItsPage(others[0].metadata.name);
  await untilOffer(opened().frame.getByTestId(MACHINE_DELETE), "on", 120 * 1000);
}
