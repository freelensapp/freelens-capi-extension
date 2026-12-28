/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the upgrade of a Cluster on the cluster of the definitions (SPEC-0025, D1 to D7), which the session of the
// actions and the restricted one register in one line each, on the app that they opened. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.
//
// `upgradeSteps` makes its objects in a namespace of its own beside that of the session (`upgradeNamespaceOf`), sets the
// filter of the host to it, and at its end, also when a step failed, sets the filter back and deletes the namespace and
// the policy of D5 and D6. It goes before the check of Safety of its session. No controller and no webhook of the project
// runs there, so a version that was written stays asked, and each case starts from the specs of the files, which it puts
// back with `kubectl`. It checks:
//
// 1. D1: a version one minor up, by the keyboard alone, the requests, what changed, and the rows of the upgrade;
// 2. D2: the plan by the list of the class, by an extension, of workers that are a MachinePool, by the class of another
//    namespace, which one GET reads, and beside a MachineDeployment under OnDelete, another writer and an entry that
//    defers, none of them written;
// 3. D3: the words of the button that is off;
// 4. D4: a pause and another version that come over an open confirmation, and a pause while the request is on its way;
// 5. D5, D6: a policy that refuses the version on the Cluster, and on its control plane.
//
// `upgradeWithoutPermission` is D7, whole: the frame of the session of the actions is that of an administrator, to whom
// no role can refuse the control plane, so the identity that may patch the Clusters alone is that of the restricted
// session too. Nothing is written there.
//
// At the end of each step the requests that are no GET are exactly those that it names, whole.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { namedWrites } from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_USE,
  cancel,
  closeNotifications,
  confirm,
  confirmationOf,
  notificationsOf,
  stateOf,
  untilState,
} from "./actions-page";
import { openClusterDetails, readTopology } from "./cluster-topology-page";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { holdRequest, openExtensionPage, recordRequests, selectNamespaces, untilQuiet } from "./extension-helpers";
import { requestsBetween } from "./request-checks";
import { until } from "./tree-page";
import {
  changedBesideVersion,
  checkOf,
  minorsAfter,
  reviewOfUpgrade,
  SHARED_CLASS,
  UPGRADE_CLASS,
  UPGRADE_CLUSTERS,
  UPGRADE_POLICY,
  UPGRADE_POLICY_WORDS,
  upgradeNamespaceOf,
  upgradeObjects,
  upgradeOf,
  upgradePathOf,
  upgradePolicyObjects,
  versionedResource,
} from "./upgrade-objects";
import {
  ACTION_ACKNOWLEDGE,
  acknowledge,
  choicesOf,
  chooseVersion,
  isAcknowledged,
  openUpgrade,
  previewOf,
  typeVersion,
  UPGRADE_BUTTON,
  UPGRADE_FIELD,
  UPGRADE_HINT,
  UPGRADE_MACHINES,
  UPGRADE_NOW,
  upgradeButtonOf,
  upgradeForm,
  wordsOfUpgrade,
} from "./upgrade-page";

import type { Frame, Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { AppSession } from "./extension-helpers";
import type { UpgradedObject, UpgradedResource } from "./upgrade-objects";

type Fields = Record<string, any>;

/** What a session gives its steps: the app, the frame, its requests, `kubectl` on the cluster, and a namespace. */
export interface UpgradeStepInputs {
  readonly opened: () => {
    readonly session: AppSession;
    readonly frame: Frame;
    readonly recorder: ReturnType<typeof recordRequests>;
  };
  /** That of `DefinitionsSession`. */
  readonly kubectl: (args: string[], options?: { input?: string; timeout?: number }) => string;
  /** The namespace of the session, to which the filter goes back at the end. */
  readonly namespace: string;
  /** Takes the requests that a step named, for the check of Safety of the session. */
  readonly named: (writes: readonly NamedWrite[]) => void;
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const setOf = (state: string) => readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state));

// The words of the views, written by hand and never taken from those of the code under test.
const PAUSED = (now: string) =>
  `This Cluster is paused. It would take the version, start nothing, and could not go back to ${now}. Resume it first.`;
const NOT_FINISHED = (version: string) =>
  `The upgrade to ${version} is not finished. Another version can be asked once every part has this one.`;
const PINNED = (entry: string) =>
  `${entry} has a version of its own, which this release of Cluster API accepts and does not follow: the upgrade would take ${entry} along.`;
const NO_LATER = (now: string) => `The class lists no version after ${now}.`;
const TICK = "Tick the box to go on.";
const REFUSED = "The API server refused this. Nothing was written.";
const EXTENSION_STEPS = "The class asks an extension for the steps: they are known once the upgrade starts.";
const CLASS_NOT_READ = "The steps are not known: the ClusterClass could not be read.";

/** An answer of the frame's own that is no success, which a step expects. */
interface RefusedWrite {
  readonly path: string;
  /** The query of a dry run, which `ExpectedWriteAnswer` takes with the steps that create (SPEC-0024). */
  readonly query?: string;
  readonly status: string;
}

// A step, with the requests that are no GET that the frame sends in it, each whole and in their order, and the answers to
// them that are no success. `run` gives the requests that it must have sent, once it is over.
async function step(
  { opened, named }: Pick<UpgradeStepInputs, "opened" | "named">,
  run: () => Promise<readonly NamedWrite[]>,
  answers: readonly RefusedWrite[] = [],
): Promise<void> {
  const { session, frame, recorder } = opened();
  const leftOutBefore = session.writeAnswersLeftOut().length;
  const frameHost = new URL(frame.url()).host;
  const end = session.expectWriteAnswers(answers.map((each) => ({ frameHost, method: "PATCH", ...each }) as const));
  const since = Date.now();

  try {
    const expected = await run();

    await untilQuiet(recorder, since);
    named(expected);
    expect(namedWrites(requestsBetween(recorder.requests(), since)), "the requests that are no GET").toEqual(expected);
    expect(await session.newErrors()).toEqual([]);
    expect(
      session
        .writeAnswersLeftOut()
        .slice(leftOutBefore)
        .map((each) => each.split(" ")[0]),
      "the answers to a write that are no success",
    ).toEqual(answers.map(({ status }) => status));
    await closeNotifications(frame);
  } finally {
    end();
  }
}

/** D1 to D6, as cases of the session `actions`. */
export function upgradeSteps(inputs: UpgradeStepInputs): void {
  const { opened, kubectl } = inputs;
  const namespace = upgradeNamespaceOf(inputs.namespace);

  describe("the upgrade of a Cluster (SPEC-0025)", () => {
    // The specs that a case changes, as the cluster took them from the files.
    const specs = new Map<string, unknown>();

    const read = (resource: string, name: string): KubeObject =>
      JSON.parse(
        kubectl(["get", resource, name, "--namespace", namespace, "--show-managed-fields", "--output", "json"]),
      ) as KubeObject;
    const patch = (resource: string, name: string, type: "merge" | "json", body: unknown, ...args: string[]) =>
      kubectl([
        ...["patch", resource, name, "--namespace", namespace],
        ...["--type", type, "--patch", JSON.stringify(body), ...args],
      ]);

    const CLUSTERS = versionedResource("clusters");
    const CLASSES = "clusterclasses.v1beta2.cluster.x-k8s.io";
    const DEPLOYMENTS = "machinedeployments.v1beta2.cluster.x-k8s.io";
    const ENTRY = "md-0";

    const readCluster = (name: string = UPGRADE_CLUSTERS.healthy) => read(CLUSTERS, name);
    const versionOf = (cluster: KubeObject): string => (cluster.spec as Fields).topology.version;
    const upgraded = ({ metadata: { name, uid } }: KubeObject): UpgradedObject => ({
      namespace,
      name,
      uid: String(uid),
    });
    const controlPlaneOf = (cluster: KubeObject): KubeObject =>
      read(versionedResource("kubeadmcontrolplanes"), (cluster.spec as Fields).controlPlaneRef.name);
    const deploymentOf = (cluster: string): string =>
      kubectl([
        ...["get", DEPLOYMENTS, "--namespace", namespace, "--output", "jsonpath={.items[*].metadata.name}"],
        ...[
          "--selector",
          `cluster.x-k8s.io/cluster-name=${cluster},topology.cluster.x-k8s.io/deployment-name=${ENTRY}`,
        ],
      ]).trim();

    const HEALTHY = UPGRADE_CLUSTERS.healthy;
    // What the cases change, each by its resource and its name.
    const CHANGED = () =>
      [
        [CLUSTERS, HEALTHY],
        [CLASSES, UPGRADE_CLASS],
        [DEPLOYMENTS, deploymentOf(HEALTHY)],
      ] as const;

    // The specs of the files again, for whatever a case before this one left, one that failed too.
    function restore() {
      for (const [resource, name] of CHANGED()) {
        patch(resource, name, "json", [
          { op: "replace", path: "/spec", value: specs.get(`${resource}/${name}`) ?? read(resource, name).spec },
        ]);
      }
    }

    const setClass = (spec: Fields) => patch(CLASSES, UPGRADE_CLASS, "merge", { spec });
    const pause = (paused: boolean | null) => patch(CLUSTERS, HEALTHY, "merge", { spec: { paused } });
    const setVersion = (version: string, ...args: string[]) =>
      patch(CLUSTERS, HEALTHY, "merge", { spec: { topology: { version } } }, ...args);

    // The details of a Cluster over its page, once the row Version asked has the version that the cluster has.
    async function detailsOf(name: string): Promise<Locator> {
      const { frame } = opened();
      const version = versionOf(readCluster(name));
      const view = await openClusterDetails(frame, namespace, name);

      await expect.poll(async () => (await readTopology(view))?.versionAsked, viewTimeout).toBe(version);
      return view;
    }

    async function untilButton(view: Locator, expected: { on: boolean; why: string | undefined }) {
      await expect
        .poll(() => upgradeButtonOf(view), { ...viewTimeout, message: "the button Upgrade" })
        .toEqual(expected);
    }

    // The confirmation of `healthy`, from its details, with the button on.
    async function openOn(name: string = HEALTHY): Promise<{ view: Locator; dialog: Locator }> {
      const view = await detailsOf(name);

      await untilButton(view, { on: true, why: undefined });
      return { view, dialog: await openUpgrade(opened().frame, view) };
    }

    async function gone(dialog: Locator) {
      await dialog.waitFor({ state: "detached", ...viewTimeout });
    }

    // Waits until the confirmation says each of these, in its one line of text.
    async function untilSaid(dialog: Locator, ...words: readonly string[]) {
      for (const each of words) {
        await expect
          .poll(() => wordsOfUpgrade(dialog), { ...viewTimeout, message: "the confirmation" })
          .toContain(each);
      }
    }

    function removePolicy() {
      for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
        kubectl(["delete", `${kind}.admissionregistration.k8s.io`, UPGRADE_POLICY, "--ignore-not-found"]);
      }
    }

    // Runs a step under the policy, which the API server takes up, and drops, some seconds after `kubectl` says so.
    async function underPolicy(resource: UpgradedResource, name: string, version: string, run: () => Promise<void>) {
      const body = resource === "clusters" ? { spec: { topology: { version } } } : { spec: { version } };
      const refused = (): boolean => {
        try {
          patch(versionedResource(resource), name, "merge", body, "--dry-run=server");
          return false;
        } catch (error) {
          if (String(error).includes(UPGRADE_POLICY_WORDS)) return true;
          throw error;
        }
      };

      kubectl(["create", "--filename", "-"], {
        input: JSON.stringify({
          apiVersion: "v1",
          kind: "List",
          items: upgradePolicyObjects(resource, version, namespace),
        }),
      });
      try {
        await until("the policy to refuse a dry run", async () => refused());
        await run();
      } finally {
        removePolicy();
      }
      await until("the policy to be gone from a dry run", async () => !refused());
    }

    beforeAll(async () => {
      const { frame } = opened();

      removePolicy();
      if (!kubectl(["get", CLASSES, SHARED_CLASS.name, "--namespace", SHARED_CLASS.namespace, "--output", "name"])) {
        throw new Error(`The cluster holds no fixtures of ${SHARED_CLASS.namespace}: run pnpm e2e:fixtures:up first`);
      }
      applyObjects(
        { kubectl },
        namespace,
        upgradeObjects(
          {
            healthy: setOf("healthy"),
            machinePools: setOf("machine-pools"),
            paused: setOf("paused"),
            upgrading: setOf("upgrading"),
            topologyDeferred: setOf("topology-deferred"),
            topologySharedClass: setOf("topology-shared-class"),
          },
          namespace,
        ),
      );
      for (const [resource, name] of CHANGED()) specs.set(`${resource}/${name}`, read(resource, name).spec);
      await openExtensionPage(frame, "clusters");
      await selectNamespaces(frame, [namespace]);
    }, 600 * 1000);

    afterAll(async () => {
      const failures: unknown[] = [];
      const attempt = async (run: () => unknown) => {
        try {
          await run();
        } catch (error) {
          failures.push(error);
        }
      };

      // The page with no details, on the namespace of the session, before what the frame reads goes.
      await attempt(async () => {
        const { frame, recorder } = opened();
        const since = Date.now();

        await openExtensionPage(frame, "clusters");
        await selectNamespaces(frame, [inputs.namespace]);
        await untilQuiet(recorder, since);
      });
      await attempt(removePolicy);
      await attempt(() => removeObjects({ kubectl }, namespace));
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
    }, 600 * 1000);

    it(
      "D1: upgrades a Cluster one minor by the keyboard alone, with one PATCH after the check of the control plane, and shows the upgrade that nothing carries out, its button off (scenario 1; G1, P1, P3, P4, P6, P7, P9, P10)",
      async () => {
        restore();

        const { session, frame, recorder } = opened();
        const before = readCluster();
        const controlPlane = controlPlaneOf(before);
        const from = versionOf(before);
        const to = minorsAfter(from, 1);
        const { keyboard } = session.window;
        const held = () => frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");
        const tabTo = async (testId: string) => {
          for (let presses = 0; (await held()) !== testId; presses++) {
            if (presses === 200) throw new Error(`200 presses of Tab did not reach ${testId}`);
            await keyboard.press("Tab");
          }
        };
        const view = await detailsOf(HEALTHY);

        await untilButton(view, { on: true, why: undefined });
        // The frame has the focus of the window from the title of the drawer; every step after it is a key.
        await frame.getByTestId("capi-cluster-details").locator(".drawer-title-text").click(viewTimeout);
        await step(inputs, async () => {
          const since = Date.now();

          await tabTo(UPGRADE_BUTTON);
          await keyboard.press("Enter");

          const dialog = await upgradeForm(frame);

          expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`Upgrade Cluster ${HEALTHY}`);
          expect(await dialog.getByTestId(UPGRADE_NOW).textContent()).toBe(`${from} now`);
          expect(await dialog.getByTestId(UPGRADE_HINT).textContent()).toBe(
            `After ${from}, up to ${minorsAfter(from, 1).replace(/\.0$/, "")}.`,
          );
          await until("the field to hold the focus", async () => (await held()) === UPGRADE_FIELD);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          // One question as it opens, and nothing of the control plane before a version is there to check.
          await untilQuiet(recorder, since);
          expect(namedWrites(requestsBetween(recorder.requests(), since))).toEqual([
            reviewOfUpgrade("clusters", upgraded(before)),
          ]);

          // With no "v", which is added.
          await keyboard.type(to.slice(1));
          expect(await untilState(dialog, "to-acknowledge")).toBe(TICK);
          expect(await previewOf(dialog)).toEqual({
            steps: [`Control plane ${to}`, `Workers ${to}`],
            noSteps: undefined,
            parts: [
              {
                part: `KubeadmControlPlane ${controlPlane.metadata.name}`,
                now: from,
                machines: "1",
                happens: "Replaced at step 1, one at a time, each new one first",
              },
              {
                part: `MachineDeployment ${ENTRY}`,
                now: from,
                machines: "2",
                happens: "Replaced at step 2, max surge 1, max unavailable 0",
              },
            ],
          });
          await untilSaid(
            dialog,
            `PATCH Cluster ${namespace}/${HEALTHY}`,
            `spec.topology.version: ${from} -> ${to}`,
            "The plan, computed here from the objects of now",
            `The version cannot go back to ${from}, not even before the first Machine is replaced.`,
          );
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await tabTo(ACTION_ACKNOWLEDGE);
          await keyboard.press("Space");
          await untilState(dialog, "ready");
          expect((await dialog.getByTestId(ACTION_CONFIRM).textContent())?.trim()).toBe(`Upgrade to ${to}`);
          await tabTo(ACTION_CONFIRM);
          await keyboard.press("Enter");
          await gone(dialog);
          await expect
            .poll(() => notificationsOf(frame), { timeout: 10 * 1000, interval: 100, message: "the notifications" })
            .toEqual([
              {
                status: "ok",
                text: `Asked for Kubernetes ${to} for Cluster ${HEALTHY}. The section Topology of its details shows how far it is.`,
              },
            ]);
          expect(await held(), "what has the focus once the confirmation closed").toBe(UPGRADE_BUTTON);
          return [
            reviewOfUpgrade("clusters", upgraded(before)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
            checkOf(upgraded(controlPlane), to),
            upgradeOf(upgraded(before), null, from, to),
          ];
        });

        // No controller follows: the parts keep their version, and the section says what the project has to do.
        await untilButton(view, { on: false, why: NOT_FINISHED(to) });

        const topology = await readTopology(view);

        expect(topology?.versionAsked).toBe(to);
        expect(topology?.upgrade, "the row Upgrade").toBeDefined();
        expect(topology?.parts.map(({ stage }) => stage)).toEqual(["not yet", "not yet"]);

        const after = readCluster();

        expect(versionOf(after)).toBe(to);
        expect(changedBesideVersion(before, after)).toEqual([]);
        expect(controlPlaneOf(after).metadata.resourceVersion, "the control plane, after its dry run").toBe(
          controlPlane.metadata.resourceVersion,
        );
      },
      stepTimeout,
    );

    it(
      "D2: offers the versions that the class lists after the present one, and plans two minors by them, with the Machines of each part behind their fold (scenario 2; P3, P5, P6)",
      async () => {
        restore();

        const before = readCluster();
        const controlPlane = controlPlaneOf(before);
        const from = versionOf(before);
        const [low, next, last] = [minorsAfter(from, 1, 3), minorsAfter(from, 1, 4), minorsAfter(from, 2)];

        setClass({ kubernetesVersions: [from, low, next, last] });
        await step(inputs, async () => {
          const { dialog } = await openOn();

          await expect
            .poll(() => choicesOf(dialog), { ...viewTimeout, message: "the versions of the form" })
            .toEqual([low, next, last].map((version) => ({ version, on: true, chosen: false })));
          await chooseVersion(dialog, last);
          await untilState(dialog, "to-acknowledge");

          const preview = await previewOf(dialog);

          expect(preview?.steps).toEqual([`Control plane ${next}`, `Control plane ${last}`, `Workers ${last}`]);
          expect(preview?.parts.map(({ part, happens }) => ({ part, happens }))).toEqual([
            {
              part: `KubeadmControlPlane ${controlPlane.metadata.name}`,
              happens: "Replaced at steps 1 and 2, one at a time, each new one first",
            },
            {
              part: `MachineDeployment ${ENTRY}`,
              happens: "Replaced at step 3, max surge 1, max unavailable 0",
            },
          ]);

          // The names of the Machines of the control plane, once their fold is open.
          const machines = kubectl([
            ...["get", "machines.v1beta2.cluster.x-k8s.io", "--namespace", namespace],
            ...["--selector", `cluster.x-k8s.io/cluster-name=${HEALTHY},cluster.x-k8s.io/control-plane`],
            ...["--output", "jsonpath={.items[*].metadata.name}"],
          ])
            .trim()
            .split(/\s+/);

          await dialog.getByTestId(UPGRADE_MACHINES).first().click(viewTimeout);
          for (const machine of machines) await untilSaid(dialog, machine);
          await cancel(dialog);
          return [
            reviewOfUpgrade("clusters", upgraded(before)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
            // The first step alone: two minors away the control plane would refuse the last for that.
            checkOf(upgraded(controlPlane), next),
          ];
        });
        expect(versionOf(readCluster())).toBe(from);
      },
      stepTimeout,
    );

    it(
      "D2: with a class that asks an extension for the plan shows no step and says why, and sends no dry run (P5, P7)",
      async () => {
        restore();

        const before = readCluster();
        const from = versionOf(before);
        const to = minorsAfter(from, 2);

        setClass({ upgrade: { external: { generateUpgradePlanExtension: "generate-upgrade-plan.test-environment" } } });
        await step(inputs, async () => {
          const { dialog } = await openOn();

          await expect
            .poll(() => dialog.getByTestId(UPGRADE_HINT).textContent(), { ...viewTimeout, message: "the hint" })
            .toBe(`After ${from}.`);
          await typeVersion(dialog, to);
          await untilState(dialog, "to-acknowledge");

          const preview = await previewOf(dialog);

          expect(preview?.steps).toEqual([]);
          expect(preview?.noSteps).toBe(EXTENSION_STEPS);
          expect(await wordsOfUpgrade(dialog), "the title of a plan that nobody computed").not.toContain(
            "computed here",
          );
          await untilSaid(dialog, `Nothing checks ${to} before the write`);
          await cancel(dialog);
          return [reviewOfUpgrade("clusters", upgraded(before))];
        });
      },
      stepTimeout,
    );

    it(
      "D2: plans workers that are a MachinePool, which their infrastructure provider replaces (P5 to P7)",
      async () => {
        restore();

        const name = UPGRADE_CLUSTERS.machinePools;
        const before = readCluster(name);
        const controlPlane = controlPlaneOf(before);
        const from = versionOf(before);
        const to = minorsAfter(from, 1);

        await step(inputs, async () => {
          const { dialog } = await openOn(name);

          await typeVersion(dialog, to);
          // The case before this one gave the class an extension, and the view can still have it for a moment.
          await expect
            .poll(() => previewOf(dialog), { ...viewTimeout, message: "the plan" })
            .toEqual({
              steps: [`Control plane ${to}`, `Workers ${to}`],
              noSteps: undefined,
              parts: [
                {
                  part: `KubeadmControlPlane ${controlPlane.metadata.name}`,
                  now: from,
                  machines: "1",
                  happens: "Replaced at step 1, one at a time, each new one first",
                },
                {
                  part: "MachinePool mp-0",
                  now: from,
                  machines: "1",
                  happens: "Its infrastructure provider replaces its machines.",
                },
              ],
            });
          await untilSaid(dialog, "The workers go one MachinePool at a time.");
          // Only now: the plan with an extension asks for no check, and the state is the same with no answer of one.
          await untilState(dialog, "to-acknowledge");
          await cancel(dialog);
          return [
            reviewOfUpgrade("clusters", upgraded(before)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
            checkOf(upgraded(controlPlane), to),
          ];
        });
        expect(versionOf(readCluster(name))).toBe(from);
      },
      stepTimeout,
    );

    it(
      "D2: reads the class of another namespace, which the filter leaves out, by one GET, and says that it lists no later version (The class; P2, P3)",
      async () => {
        const { recorder } = opened();
        const before = readCluster(UPGRADE_CLUSTERS.topologySharedClass);
        const classPath = `${API_KUBE_PREFIX}${upgradePathOf("clusterclasses", SHARED_CLASS)}`;

        await step(inputs, async () => {
          const since = Date.now();
          const { dialog } = await openOn(UPGRADE_CLUSTERS.topologySharedClass);

          await untilSaid(dialog, NO_LATER(versionOf(before)));
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          expect(
            requestsBetween(recorder.requests(), since).filter(({ url }) => new URL(url).pathname === classPath).length,
            "the reads of the class",
          ).toBe(1);
          await cancel(dialog);
          return [reviewOfUpgrade("clusters", upgraded(before))];
        });
      },
      stepTimeout,
    );

    it(
      "D2: says first what can hold the upgrade, a MachineDeployment under OnDelete and an entry that defers, and who wrote the version last; a line that appears clears the box (P6, P8, P9; G3)",
      async () => {
        restore();

        const deployment = deploymentOf(HEALTHY);
        const from = versionOf(readCluster());
        const to = minorsAfter(from, 1);

        patch(DEPLOYMENTS, deployment, "json", [
          { op: "replace", path: "/spec/rollout/strategy", value: { type: "OnDelete" } },
        ]);
        // The version as it is, under the name of another tool: a patch that changes nothing would leave no name.
        kubectl(["apply", "--server-side", "--field-manager=another-tool", "--filename", "-"], {
          input: JSON.stringify({
            apiVersion: "cluster.x-k8s.io/v1beta2",
            kind: "Cluster",
            metadata: { name: HEALTHY, namespace },
            spec: { topology: { version: from } },
          }),
        });

        const before = readCluster();
        const controlPlane = controlPlaneOf(before);

        await step(inputs, async () => {
          const { dialog } = await openOn();

          await typeVersion(dialog, to);
          await untilState(dialog, "to-acknowledge");
          await untilSaid(
            dialog,
            "Look at this first",
            `${ENTRY} replaces a Machine only when you delete it. The upgrade is not finished before.`,
            `another-tool wrote this version last. Change it there too: otherwise it goes on asking for ${from}, which is refused.`,
          );
          expect((await previewOf(dialog))?.parts[1]?.happens).toContain("Waits for you to delete its Machines.");
          await acknowledge(dialog);
          await untilState(dialog, "ready");

          patch(CLUSTERS, HEALTHY, "json", [
            {
              op: "add",
              path: "/spec/topology/workers/machineDeployments/0/metadata",
              value: { annotations: { "topology.cluster.x-k8s.io/defer-upgrade": "" } },
            },
          ]);
          await untilSaid(dialog, `${ENTRY} stays at ${from}: its upgrade is deferred.`);
          await untilState(dialog, "to-acknowledge");
          expect(await isAcknowledged(dialog), "the box after another line").toBe(false);
          expect((await previewOf(dialog))?.parts[1]?.happens).toBe("Stays: its upgrade is deferred");
          await cancel(dialog);
          return [
            reviewOfUpgrade("clusters", upgraded(before)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
            checkOf(upgraded(controlPlane), to),
          ];
        });
        expect(versionOf(readCluster())).toBe(from);
      },
      stepTimeout,
    );

    it(
      "D3: is off with its words on a paused Cluster, during an upgrade, under entries that hold it, with a version of an entry and with a class that lists no later version, opens nothing and sends nothing (scenarios 3 and 4; P2)",
      async () => {
        restore();

        const { frame } = opened();
        const from = versionOf(readCluster());
        const off = async (name: string, why: string) => {
          const view = await detailsOf(name);

          await untilButton(view, { on: false, why });
          // Playwright waits for a button that says it is off, so the click goes without that wait.
          await view.getByTestId(UPGRADE_BUTTON).click({ force: true, ...viewTimeout });
          expect(await confirmationOf(frame).count(), "the confirmation of a button that is off").toBe(0);
        };

        await step(inputs, async () => {
          const { paused, upgrading, topologyDeferred } = UPGRADE_CLUSTERS;

          await off(paused, PAUSED(versionOf(readCluster(paused))));
          await off(upgrading, NOT_FINISHED(versionOf(readCluster(upgrading))));
          // Its second entry holds the sequence, itself included.
          await off(
            topologyDeferred,
            [
              NOT_FINISHED(versionOf(readCluster(topologyDeferred))),
              "md-1 waits: its upgrade is held by md-1.",
              "md-2 waits: its upgrade is held by md-1.",
            ].join(" "),
          );

          patch(CLUSTERS, HEALTHY, "json", [
            { op: "add", path: "/spec/topology/workers/machineDeployments/0/version", value: from },
          ]);
          await off(HEALTHY, PINNED(ENTRY));
          restore();
          setClass({ kubernetesVersions: [from] });
          await off(HEALTHY, NO_LATER(from));
          return [];
        });
      },
      stepTimeout,
    );

    it(
      "D4: turns its confirmation off when a pause comes over it, and when the version changes says both, and once the new one is taken that an upgrade is on (scenario 3; G2, P2)",
      async () => {
        restore();

        const before = readCluster();
        const controlPlane = controlPlaneOf(before);
        const from = versionOf(before);
        const to = minorsAfter(from, 1);
        const other = minorsAfter(from, 0, 9);
        const checksSince = (since: number) =>
          requestsBetween(opened().recorder.requests(), since).filter(
            ({ url }) => new URL(url).search === "?dryRun=All",
          ).length;

        await step(inputs, async () => {
          const since = Date.now();
          const { dialog } = await openOn();

          await typeVersion(dialog, to);
          await untilState(dialog, "to-acknowledge");
          pause(true);
          await untilState(dialog, "input-refused");
          await untilSaid(dialog, PAUSED(from));
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);

          pause(null);
          await untilState(dialog, "to-acknowledge");
          // The check goes again half a second after the plan is back, and the next change would stop it before.
          await until("the second check with the control plane", async () => checksSince(since) === 2);
          setVersion(other);
          expect(await untilState(dialog, "changed")).toContain(
            `This version changed while you were here: it was ${from} and is now ${other}.`,
          );
          expect((await dialog.getByTestId(ACTION_USE).textContent())?.trim()).toBe(`Use ${other}`);
          await dialog.getByTestId(ACTION_USE).click(viewTimeout);
          await untilState(dialog, "input-refused");
          await untilSaid(dialog, NOT_FINISHED(other));
          await cancel(dialog);
          return [
            reviewOfUpgrade("clusters", upgraded(before)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
            checkOf(upgraded(controlPlane), to),
            // Again after the pause, which had taken the plan and its check away.
            checkOf(upgraded(controlPlane), to),
          ];
        });
        expect(versionOf(readCluster())).toBe(other);
      },
      stepTimeout,
    );

    it(
      "D4: locks no version into a Cluster that somebody pauses while the request is on its way: it is refused, and the version is as it was (F4; G2)",
      async () => {
        restore();

        const { session, frame } = opened();
        const before = readCluster();
        const controlPlane = controlPlaneOf(before);
        const from = versionOf(before);
        const to = minorsAfter(from, 1);
        const clusterPath = upgradePathOf("clusters", upgraded(before));

        await step(inputs, async () => {
          const { dialog } = await openOn();
          const held = await holdRequest(session, frame, { method: "PATCH", path: clusterPath, at: "sent" });

          try {
            await typeVersion(dialog, to);
            await untilState(dialog, "to-acknowledge");
            await acknowledge(dialog);
            await confirm(dialog, `Upgrade to ${to}`);
            await held.arrived();
            expect(await stateOf(dialog)).toBe("sending");
            pause(true);
            await held.letGo();
            // The pause is said before the refusal, whose own words name no field.
            await untilState(dialog, "input-refused");
            await untilSaid(dialog, PAUSED(from));
          } finally {
            await held.end();
          }
          expect(await notificationsOf(frame)).toEqual([]);
          await cancel(dialog);
          return [
            reviewOfUpgrade("clusters", upgraded(before)),
            reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
            checkOf(upgraded(controlPlane), to),
            upgradeOf(upgraded(before), null, from, to),
          ];
        }, [{ path: clusterPath, status: "422" }]);
        expect(versionOf(readCluster())).toBe(from);
      },
      stepTimeout,
    );

    it(
      "D5: shows the sentence of a policy that refuses the version on the Cluster, and keeps the version typed and the box ticked (scenario 6; G7, P11)",
      async () => {
        restore();

        const { frame } = opened();
        const before = readCluster();
        const controlPlane = controlPlaneOf(before);
        const from = versionOf(before);
        const to = minorsAfter(from, 1);

        await underPolicy("clusters", HEALTHY, to, () =>
          step(inputs, async () => {
            const { dialog } = await openOn();

            await typeVersion(dialog, to);
            await untilState(dialog, "to-acknowledge");
            await acknowledge(dialog);
            await confirm(dialog, `Upgrade to ${to}`);

            const said = await untilState(dialog, "refused");

            expect(said).toContain(REFUSED);
            expect(said).toContain(UPGRADE_POLICY_WORDS);
            expect(await dialog.getByTestId(UPGRADE_FIELD).inputValue()).toBe(to);
            expect(await isAcknowledged(dialog), "the box after a refusal").toBe(true);
            expect(await notificationsOf(frame), "the notifications of a refusal").toEqual([]);
            await cancel(dialog);
            return [
              reviewOfUpgrade("clusters", upgraded(before)),
              reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
              checkOf(upgraded(controlPlane), to),
              upgradeOf(upgraded(before), null, from, to),
            ];
          }, [{ path: upgradePathOf("clusters", upgraded(before)), status: "422" }]),
        );
        expect(versionOf(readCluster())).toBe(from);
      },
      stepTimeout,
    );

    it(
      "D6: shows the sentence of a policy that refuses the first step on the control plane, stays off, and does not write the Cluster (scenario 5; G10, P7)",
      async () => {
        restore();

        const before = readCluster();
        const controlPlane = controlPlaneOf(before);
        const to = minorsAfter(versionOf(before), 1);

        await underPolicy("kubeadmcontrolplanes", controlPlane.metadata.name, to, () =>
          step(inputs, async () => {
            const { dialog } = await openOn();

            await typeVersion(dialog, to);

            const said = await untilState(dialog, "refused-by-check");

            expect(said).toContain("The control plane would refuse this. Nothing was written.");
            expect(said).toContain(UPGRADE_POLICY_WORDS);
            await acknowledge(dialog);
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
            await cancel(dialog);
            return [
              reviewOfUpgrade("clusters", upgraded(before)),
              reviewOfUpgrade("kubeadmcontrolplanes", upgraded(controlPlane)),
              checkOf(upgraded(controlPlane), to),
            ];
          }, [
            {
              path: upgradePathOf("kubeadmcontrolplanes", upgraded(controlPlane)),
              query: "?dryRun=All",
              status: "422",
            },
          ]),
        );
        expect(readCluster().metadata.resourceVersion, "the Cluster").toBe(before.metadata.resourceVersion);
      },
      stepTimeout,
    );
  });
}

/** What the identity of the restricted session may do in a case, on the Clusters of the namespace of the case. */
export type RestrictedRights =
  /** To read every kind. */
  | "reads"
  /** That, and to patch the Clusters. */
  | "patches-clusters"
  /** To read every kind but the ClusterClasses, and to patch the Clusters. */
  | "reads-no-class";

export interface RestrictedUpgradeInputs {
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  /** A Cluster of the fixtures with a topology, whose upgrade is offered; nothing is written to it. */
  readonly cluster: { readonly namespace: string; readonly name: string };
  /** The Cluster as `kubectl` of the scripts reads it. */
  readonly read: () => KubeObject;
  /** Gives the identity its rights, runs a step on the page of the Clusters on that namespace, and settles that page. */
  readonly withRights: (rights: RestrictedRights, run: () => Promise<void>) => Promise<void>;
}

/** D7, as cases of the restricted session. */
export function upgradeWithoutPermission({ opened, cluster, read, withRights }: RestrictedUpgradeInputs): void {
  // The confirmation with the next minor typed, what `then` reads of it, and the requests that it sent, all of them
  // questions, or a dry run.
  const typed = (rights: RestrictedRights, then: (dialog: Locator) => Promise<readonly NamedWrite[]>) =>
    withRights(rights, async () => {
      const { session, frame } = opened();
      const recorder = recordRequests(session.window);
      const before = read();

      try {
        const view = await openClusterDetails(frame, cluster.namespace, cluster.name);

        await expect
          .poll(() => upgradeButtonOf(view), { ...viewTimeout, message: "the button Upgrade" })
          .toEqual({ on: true, why: undefined });

        const from = Date.now();
        const dialog = await openUpgrade(frame, view);

        await typeVersion(dialog, minorsAfter((before.spec as Fields).topology.version, 1));

        const expected = await then(dialog);

        await cancel(dialog);
        await untilQuiet(recorder, from);
        expect(namedWrites(requestsBetween(recorder.requests(), from)), "the requests that are no GET").toEqual(
          expected,
        );
        expect(read().metadata.resourceVersion, "the Cluster").toBe(before.metadata.resourceVersion);
      } finally {
        recorder.stop();
      }
    });
  const controlPlaneOf = () => {
    const { name } = (read().spec as Fields).controlPlaneRef;

    return { namespace: cluster.namespace, name };
  };
  const steps = () => {
    const to = minorsAfter((read().spec as Fields).topology.version, 1);

    return [`Control plane ${to}`, `Workers ${to}`];
  };

  it(
    "the upgrade, for an identity that reads and may patch nothing: the plan can be read, the confirmation says which permission is missing, and its button stays off (SPEC-0025, D7; scenario 7; G6)",
    async () => {
      await typed("reads", async (dialog) => {
        expect(await untilState(dialog, "not-allowed")).toBe(
          `Your account may not patch clusters in the namespace ${cluster.namespace}.`,
        );
        await expect
          .poll(async () => (await previewOf(dialog))?.steps, { ...viewTimeout, message: "the plan" })
          .toEqual(steps());
        await acknowledge(dialog);
        expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may not patch").toBe(false);
        return [reviewOfUpgrade("clusters", cluster), reviewOfUpgrade("kubeadmcontrolplanes", controlPlaneOf())];
      });
    },
    stepTimeout,
  );

  it(
    "the upgrade, for an identity that may patch the Clusters and not their control plane: the confirmation says that the version was not checked, why, and what that risks, and its button can be turned on (SPEC-0025, D7; P7, P12)",
    async () => {
      const to = minorsAfter((read().spec as Fields).topology.version, 1);

      await typed("patches-clusters", async (dialog) => {
        await untilState(dialog, "to-acknowledge");
        await acknowledge(dialog);

        const said = await untilState(dialog, "not-checked");

        expect(said).toContain("Not checked with the control plane:");
        expect(said).toContain(
          `Your account may not patch kubeadmcontrolplanes in the namespace ${cluster.namespace}.`,
        );
        expect(said).toContain(`If it refuses ${to}, the upgrade does not start, and the version cannot go back.`);
        expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may patch").toBe(true);
        return [reviewOfUpgrade("clusters", cluster), reviewOfUpgrade("kubeadmcontrolplanes", controlPlaneOf())];
      });
    },
    stepTimeout,
  );

  it(
    "the upgrade, for an identity that may not read the ClusterClass: the form says that the versions of the class are not known, the dialog that the steps are not, and no dry run is sent (SPEC-0025, D7; P5, P12)",
    async () => {
      const now = (read().spec as Fields).topology.version;

      await typed("reads-no-class", async (dialog) => {
        expect(await dialog.getByTestId(UPGRADE_HINT).textContent()).toBe(
          `After ${now}. Which versions the ClusterClass allows is not known here.`,
        );
        await untilState(dialog, "to-acknowledge");

        const preview = await previewOf(dialog);

        expect(preview?.steps).toEqual([]);
        expect(preview?.noSteps).toBe(CLASS_NOT_READ);
        expect(await wordsOfUpgrade(dialog)).toContain(
          "Not checked with the control plane: the ClusterClass could not be read.",
        );
        return [reviewOfUpgrade("clusters", cluster)];
      });
    },
    stepTimeout,
  );
}
