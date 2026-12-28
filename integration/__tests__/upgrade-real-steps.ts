/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the upgrade of a workload cluster of the real project (SPEC-0025, R1 to R3), which the session
// `actions-real` registers in one line, on the app that it opened. The Cluster is that of `pnpm e2e:upgrade`, made here by
// `startUpgrade` and deleted at the end, also after a failure. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.
//
// 1. R3, before: the check of the confirmation on the KubeadmControlPlane is accepted, and changes nothing of it;
// 2. R1: the confirmation asks the version of the pins, and `kubectl` and the section Topology are read until the project
//    is done. While it runs, R3 again: `kubectl` asks a lower and a third version, each with a dry run;
// 3. R2: the class lists four minor versions more, a hook of the Cluster holds the start, and the plan that the project
//    writes in the status is that of the confirmation. The Cluster is deleted with that upgrade held.
//
// The containers of the workload cluster come and go from its creation to its deletion, so the watches of the frame that
// a change of the network of the machine aborts are left out of the errors for that whole time.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openUpgradeWorkload } from "../../e2e/scripts/commands.mts";
import { UPGRADE_NAMESPACE } from "../../e2e/scripts/upgrade.mts";
import { namedWrites } from "./actions-objects";
import { cancel, closeNotifications, confirm, notificationsOf, untilState } from "./actions-page";
import { openClusterDetails, readTopology } from "./cluster-topology-page";
import { openExtensionPage, recordRequests, selectNamespaces, untilQuiet } from "./extension-helpers";
import { requestsBetween } from "./request-checks";
import { checkOf, minorsAfter, reviewOfUpgrade, upgradeOf, versionedResource } from "./upgrade-objects";
import {
  acknowledge,
  choicesOf,
  chooseVersion,
  openUpgrade,
  previewOf,
  typeVersion,
  upgradeButtonOf,
} from "./upgrade-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession, UpgradeWorkload } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { AppSession } from "./extension-helpers";
import type { UpgradedObject } from "./upgrade-objects";

type Fields = Record<string, any>;

export interface RealUpgradeInputs {
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  readonly project: RealProjectSession;
  /** Takes the requests that a step named, for the check of Safety of the session. */
  readonly named: (writes: readonly NamedWrite[]) => void;
}

const MINUTE = 60 * 1000;
const viewTimeout = { timeout: MINUTE };

// The limits, about twice what was measured on 2026-12-28 for a control plane Machine and a worker: 8 minutes for the
// whole upgrade, 5.3 of them for one slow join.
const UPGRADED_MILLISECONDS = 16 * MINUTE;
// The deletion of what a killed run left, then the wait of `healthyWorkload`, 20 minutes, and what it takes before it.
const STARTED_MILLISECONDS = 35 * MINUTE;
const ENDED_MILLISECONDS = 15 * MINUTE;
// How long nothing of the Cluster may move while the hook holds its upgrade.
const HELD_MILLISECONDS = 30 * 1000;

const CLUSTERS = versionedResource("clusters");
const CONTROL_PLANES = versionedResource("kubeadmcontrolplanes");
const DEPLOYMENTS = "machinedeployments.v1beta2.cluster.x-k8s.io";
const MACHINES = "machines.v1beta2.cluster.x-k8s.io";
const CLASSES = "clusterclasses.v1beta2.cluster.x-k8s.io";
const PENDING_HOOKS = "runtime.cluster.x-k8s.io/pending-hooks";
const HOLDS_THE_START = "before-upgrade.hook.cluster.cluster.x-k8s.io/freelens-capi";

/** R3 before and during R1, R1, then R2, as cases of the session `actions-real`. */
export function realUpgradeSteps({ opened, project, named }: RealUpgradeInputs): void {
  describe("the upgrade of a workload cluster (SPEC-0025)", () => {
    const namespace = UPGRADE_NAMESPACE;
    let workload: UpgradeWorkload | undefined;
    let recorder: ReturnType<typeof recordRequests> | undefined;
    let endNetworkChange: (() => void) | undefined;

    const kubectl = (...args: string[]) => project.kubectl([...args, "--namespace", namespace]);
    const read = (resource: string, name: string) =>
      JSON.parse(kubectl("get", resource, name, "--output", "json")) as KubeObject;
    const list = (resource: string) =>
      (JSON.parse(kubectl("get", resource, "--output", "json")) as { items: KubeObject[] }).items;
    const upgraded = ({ metadata: { name, uid } }: KubeObject): UpgradedObject => ({
      namespace,
      name,
      uid: String(uid),
    });
    const topologyOf = (cluster: KubeObject): Fields => (cluster.spec as Fields).topology;

    // The Cluster, its control plane and its one MachineDeployment, as `kubectl` reads them now.
    function readAll() {
      const cluster = read(CLUSTERS, namespace);
      const controlPlane = read(CONTROL_PLANES, (cluster.spec as Fields).controlPlaneRef.name);
      const deployments = list(DEPLOYMENTS);

      if (deployments.length !== 1)
        throw new Error(`${namespace} has ${deployments.length} MachineDeployments, not one`);
      return { cluster, controlPlane, deployment: deployments[0] };
    }

    // The status and the reason of `TopologyReconciled`.
    function reconciledOf(cluster: KubeObject): string {
      const conditions: Fields[] = (cluster.status as Fields | undefined)?.conditions ?? [];

      return conditions.find(({ type }) => type === "TopologyReconciled")?.status ?? "none";
    }

    function versions(): { from: string; to: string } {
      if (!workload) throw new Error("The workload cluster of the upgrade was not made");
      return workload;
    }

    // The confirmation of the Cluster, from its details, once the button is on.
    async function openOn(): Promise<{ view: Locator; dialog: Locator }> {
      const { frame } = opened();
      const view = await openClusterDetails(frame, namespace, namespace);

      await expect
        .poll(() => upgradeButtonOf(view), { ...viewTimeout, message: "the button Upgrade" })
        .toEqual({ on: true, why: undefined });
      return { view, dialog: await openUpgrade(frame, view) };
    }

    // Confirms a version that waits for its box, and reads the notification.
    async function ask(dialog: Locator, version: string) {
      const { frame } = opened();

      await acknowledge(dialog);
      await untilState(dialog, "ready");
      await confirm(dialog, `Upgrade to ${version}`);
      await dialog.waitFor({ state: "detached", ...viewTimeout });
      expect(await notificationsOf(frame)).toEqual([
        {
          status: "ok",
          text: `Asked for Kubernetes ${version} for Cluster ${namespace}. The section Topology of its details shows how far it is.`,
        },
      ]);
      await closeNotifications(frame);
    }

    // A step, with the requests that are no GET that the frame sends in it, each whole and in their order.
    async function step(expected: readonly NamedWrite[], run: () => Promise<void>) {
      if (!recorder) throw new Error("The requests of the frame are not recorded");

      const since = Date.now();

      await run();
      await untilQuiet(recorder, since);
      named(expected);
      expect(namedWrites(requestsBetween(recorder.requests(), since)), "the requests that are no GET").toEqual(
        expected,
      );
      expect(await opened().session.newErrors()).toEqual([]);
    }

    // What the API server says to a version asked with `kubectl`, in a dry run.
    function answerTo(version: string): string {
      try {
        return kubectl(
          ...["patch", CLUSTERS, namespace, "--type", "merge", "--dry-run=server"],
          ...["--patch", JSON.stringify({ spec: { topology: { version } } })],
        );
      } catch (error) {
        return String(error);
      }
    }

    beforeAll(async () => {
      const { session, frame } = opened();

      endNetworkChange = session.expectNetworkChange(new URL(frame.url()).host);
      recorder = recordRequests(session.window);
      workload = await openUpgradeWorkload();

      const startedAt = Date.now();

      await workload.start();
      console.log(
        `measured: the workload cluster healthy ${((Date.now() - startedAt) / 1000).toFixed(0)} s after its start`,
      );
      await openExtensionPage(frame, "clusters");
      await selectNamespaces(frame, [namespace]);
    }, STARTED_MILLISECONDS);

    afterAll(async () => {
      const failures: unknown[] = [];
      const attempt = async (run: () => unknown) => {
        try {
          await run();
        } catch (error) {
          failures.push(error);
        }
      };

      await attempt(async () => {
        const { frame } = opened();

        await openExtensionPage(frame, "clusters");
        await selectNamespaces(frame, ["default"]);
      });
      await attempt(() => workload?.end());
      recorder?.stop();
      endNetworkChange?.();
      if (failures.length > 0) {
        throw new Error(
          failures
            .map(
              (failure) =>
                `The end of the steps of the upgrade failed: ${failure instanceof Error ? failure.message : String(failure)}`,
            )
            .join("\n\n"),
        );
      }
    }, ENDED_MILLISECONDS);

    it(
      "R3: checks the version with the KubeadmControlPlane before anything is written, which accepts it and stays as it was (P7)",
      async () => {
        const { to } = versions();
        const before = readAll();

        await step(
          [
            reviewOfUpgrade("clusters", upgraded(before.cluster)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(before.controlPlane)),
            checkOf(upgraded(before.controlPlane), to),
          ],
          async () => {
            const { dialog } = await openOn();

            await typeVersion(dialog, to);
            await untilState(dialog, "to-acknowledge");
            // With the box ticked, ready is the state of a check that was accepted: one that was not made says so.
            await acknowledge(dialog);
            await untilState(dialog, "ready");
            await cancel(dialog);
          },
        );

        const after = readAll();

        expect(after.controlPlane.metadata.generation).toBe(before.controlPlane.metadata.generation);
        expect(after.controlPlane.spec).toEqual(before.controlPlane.spec);
        expect(after.cluster.spec).toEqual(before.cluster.spec);
      },
      5 * MINUTE,
    );

    it(
      "R1, R3: upgrades the Cluster from its details, the control plane first and then its MachineDeployment, each Machine replaced, while the API server refuses a lower and a third version (G12, P4, P7, P10, P11)",
      async () => {
        const { from, to } = versions();
        const before = readAll();
        const machinesBefore = list(MACHINES).map(({ metadata }) => metadata.name);
        const { paused } = before.cluster.spec as Fields;
        // The stages of the control plane and of the MachineDeployment, each once for as long as it lasts, and when each
        // of the two had the version first.
        const stages: [string[], string[]] = [[], []];
        const seenAt: { controlPlane?: number; workers?: number } = {};
        let view: Locator | undefined;

        expect(topologyOf(before.cluster).version).toBe(from);
        expect(machinesBefore.length).toBeGreaterThan(0);

        await step(
          [
            reviewOfUpgrade("clusters", upgraded(before.cluster)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(before.controlPlane)),
            checkOf(upgraded(before.controlPlane), to),
            upgradeOf(upgraded(before.cluster), paused ?? null, from, to),
          ],
          async () => {
            const confirmation = await openOn();

            view = confirmation.view;
            await typeVersion(confirmation.dialog, to);
            await untilState(confirmation.dialog, "to-acknowledge");
            expect((await previewOf(confirmation.dialog))?.steps).toEqual([`Control plane ${to}`, `Workers ${to}`]);
            await ask(confirmation.dialog, to);
          },
        );

        const askedAt = Date.now();
        const seconds = () => Math.round((Date.now() - askedAt) / 1000);
        const shown = view as unknown as Locator;

        // One look at the project and at the view, with no reload.
        async function look() {
          const { cluster, controlPlane, deployment } = readAll();
          const topology = await readTopology(shown);

          if ((controlPlane.spec as Fields).version === to) seenAt.controlPlane ??= seconds();
          if ((deployment.spec as Fields).template.spec.version === to) seenAt.workers ??= seconds();
          topology?.parts.forEach(({ stage }, index) => {
            if (stage !== undefined && stages[index]?.at(-1) !== stage) stages[index]?.push(stage);
          });
          return { cluster, topology };
        }

        // The hook is pending some seconds after the write, whether or not somebody registered one for it.
        await expect
          .poll(async () => (await look()).cluster.metadata.annotations?.[PENDING_HOOKS] ?? "", {
            timeout: 2 * MINUTE,
            interval: 1000,
            message: `the annotation ${PENDING_HOOKS}`,
          })
          .toContain("AfterClusterUpgrade");
        expect(answerTo(from)).toContain(`version cannot be decreased from "${to.slice(1)}" to "${from.slice(1)}"`);
        expect(answerTo(minorsAfter(to, 1))).toContain(
          'version cannot be changed when the "AfterClusterUpgrade" hook is still blocking',
        );
        expect((await upgradeButtonOf(shown))?.on, "the button Upgrade while it runs").toBe(false);

        await expect
          .poll(
            async () => {
              const { cluster } = await look();

              return {
                hooks: cluster.metadata.annotations?.[PENDING_HOOKS] ?? "",
                reconciled: reconciledOf(cluster),
                machines: [...new Set(list(MACHINES).map(({ spec }) => (spec as Fields).version))],
              };
            },
            { timeout: UPGRADED_MILLISECONDS, interval: 1000, message: `the project to be done with ${to}` },
          )
          .toEqual({ hooks: "", reconciled: "True", machines: [to] });
        console.log(
          `measured: ${from} to ${to} in ${seconds()} s, the control plane asked for it after ${seenAt.controlPlane} s and the MachineDeployment after ${seenAt.workers} s; the stages ${stages.map((each) => each.join(", ")).join(" | ")}`,
        );

        expect(seenAt.controlPlane, "when the control plane was asked for the version").toBeDefined();
        expect(seenAt.workers ?? 0, "when the MachineDeployment was").toBeGreaterThan(seenAt.controlPlane ?? 0);
        expect(stages[0].slice(-2), "the stages of the control plane").toEqual(["in progress", "done"]);
        // The upgrade can be over, and the column of the stages gone, before a look finds the last part done.
        expect(stages[1].filter((stage) => stage !== "done").at(-1), "the stages of the MachineDeployment").toBe(
          "in progress",
        );

        const machinesAfter = list(MACHINES).map(({ metadata }) => metadata.name);

        expect(machinesAfter).toHaveLength(machinesBefore.length);
        expect(machinesAfter.filter((name) => machinesBefore.includes(name))).toEqual([]);
        await expect
          .poll(() => upgradeButtonOf(shown), { ...viewTimeout, message: "the button Upgrade once it is done" })
          .toEqual({ on: true, why: undefined });
        expect((await readTopology(shown))?.versionAsked).toBe(to);
        expect(await opened().session.newErrors()).toEqual([]);
      },
      UPGRADED_MILLISECONDS + 6 * MINUTE,
    );

    it(
      "R2: plans four minor versions as the project does, with the stop of the workers among them, and no Machine is replaced while a hook holds the start (P5)",
      async () => {
        const { to: now } = versions();
        const before = readAll();
        const { classRef } = topologyOf(before.cluster);
        const minors = [1, 2, 3, 4].map((count) => minorsAfter(now, count));
        const [first, second, third, last] = minors;
        const { paused } = before.cluster.spec as Fields;
        const machinesBefore = list(MACHINES)
          .map(({ metadata }) => metadata.name)
          .sort();
        let steps: readonly string[] = [];

        expect(topologyOf(before.cluster).version, "the version that R1 left").toBe(now);
        kubectl("annotate", CLUSTERS, namespace, `${HOLDS_THE_START}=`, "--overwrite");
        kubectl(
          ...["patch", CLASSES, classRef.name, "--type", "merge"],
          ...["--patch", JSON.stringify({ spec: { kubernetesVersions: [now, ...minors] } })],
        );

        await step(
          [
            reviewOfUpgrade("clusters", upgraded(before.cluster)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(before.controlPlane)),
            // The first step alone.
            checkOf(upgraded(before.controlPlane), first),
            upgradeOf(upgraded(before.cluster), paused ?? null, now, last),
          ],
          async () => {
            const { dialog } = await openOn();

            await expect
              .poll(async () => (await choicesOf(dialog)).map(({ version }) => version), {
                ...viewTimeout,
                message: "the versions of the form",
              })
              .toEqual(minors);
            await chooseVersion(dialog, last);
            await untilState(dialog, "to-acknowledge");
            steps = (await previewOf(dialog))?.steps ?? [];
            await ask(dialog, last);
          },
        );
        // A worker stays three minor versions behind its control plane at most, so the workers stop at the third.
        expect(steps).toEqual([
          ...[first, second, third].map((version) => `Control plane ${version}`),
          `Workers ${third}`,
          `Control plane ${last}`,
          `Workers ${last}`,
        ]);

        const planned = (cluster: KubeObject, part: "controlPlane" | "workers"): string[] =>
          ((cluster.status as Fields)[part]?.upgradePlan ?? []).map(({ version }: Fields) => version);
        const shownFor = (side: string) =>
          steps.filter((each) => each.startsWith(`${side} `)).map((each) => each.slice(side.length + 1));

        await expect
          .poll(
            () => {
              const cluster = read(CLUSTERS, namespace);

              return { controlPlane: planned(cluster, "controlPlane"), workers: planned(cluster, "workers") };
            },
            { timeout: 3 * MINUTE, interval: 1000, message: "the plan of the project" },
          )
          .toEqual({ controlPlane: shownFor("Control plane"), workers: shownFor("Workers") });

        // The hook holds: no part is asked for a version, and the Machines are those of before.
        await new Promise((resolve) => setTimeout(resolve, HELD_MILLISECONDS));

        const after = readAll();

        expect((after.controlPlane.spec as Fields).version).toBe(now);
        expect((after.deployment.spec as Fields).template.spec.version).toBe(now);
        expect(
          list(MACHINES)
            .map(({ metadata }) => metadata.name)
            .sort(),
        ).toEqual(machinesBefore);
        expect(await opened().session.newErrors()).toEqual([]);
      },
      8 * MINUTE,
    );
  });
}
