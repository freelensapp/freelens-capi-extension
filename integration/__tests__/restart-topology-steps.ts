/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of a restart whose date the topology of the Cluster sets, on the cluster of the definitions (SPEC-0020, D2
// to D4), which `actions.tests.ts` registers in one line. Its name does not match `*.tests.ts`, so Vitest does not
// collect it as a session.
//
// They make the objects of `healthy` in a namespace of their own beside that of the session, set the filter of the host
// to it, and at their end, also when a step failed, set the filter back and delete the namespace. No controller of the
// project runs there, so no date of the topology ever reaches an object, and each case starts from the spec of the
// Cluster of the files, which it puts back with `kubectl`. They check:
//
// 1. D2: a date that `kubectl` sets in the topology, of a MachineDeployment and of a control plane of one, whose name is
//    typed: the Cluster is written, the object is not, and the row says the date that the topology asks for;
// 2. D4: that date written by somebody else while the confirmation is open; and an entry that moves to another index
//    while it is open, which is written there;
// 3. D3: the button off for a topology that is paused by the annotation of its Cluster, and for a date ahead in the
//    topology alone;
// 4. P4 while the confirmation is open: a topology that sets the date no more, and a Cluster that goes.
//
// At the end of each step the requests that are no GET are exactly those that it names, whole.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { reviewOf, versionedResourceOf } from "./actions-objects";
import { ACTION_CONFIRM, ACTION_NAME, ACTION_USE, cancel, confirm, untilState } from "./actions-page";
import {
  asked,
  expectRestartOffWithNoCluster,
  expectSaid,
  gone,
  onItsPage,
  openRestart,
  read,
  replacedByNew,
  step,
  textOf,
  told,
  typeWrong,
  untilOff,
  untilRow,
  whyRestartIsOff,
  wroteLast,
} from "./actions-restart";
import { CONTROL_PLANE_LIST } from "./control-planes-page";
import { holdRequest, openExtensionPage, selectNamespaces, untilQuiet } from "./extension-helpers";
import { movedTo } from "./large-cluster";
import { MACHINE_DEPLOYMENT_LIST } from "./machine-deployments-page";
import {
  labelOfDate,
  restartTopologyNamespaceOf,
  topologyDateOf,
  topologyDateOperations,
  topologyDateProblems,
  topologyRestartOf,
} from "./restart-topology-checks";
import { DEPLOYMENT_ENTRY, placeOfEntry, SCALING_CLUSTERS } from "./topology-scaling-objects";
import { until } from "./tree-page";

import type { Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite, WrittenTarget } from "./actions-objects";
import type { RestartSession } from "./actions-restart";
import type { RestartedTarget } from "./actions-restart-checks";
import type { TopologyPlace } from "./topology-scaling-objects";
import type { UpgradeStepInputs } from "./upgrade-steps";

type Fields = Record<string, any>;

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CLUSTER = SCALING_CLUSTERS.healthy;
const PAUSED_ANNOTATION = "cluster.x-k8s.io/paused";
// Who writes the dates of the steps, a manager that the confirmation names (SPEC-0018, G3).
const ANOTHER = "another-tool";
const ENTRIES = "/spec/topology/workers/machineDeployments";

// The words of the views, written by hand and never taken from those of the code under test.
const LABEL = "Restart rollout";
const TOPOLOGY_PAUSED =
  "The topology of its Cluster is paused. End the pause first: a restart asked now would start by itself then.";
const NOT_SET_NOW = "The topology of its Cluster does not set this date any more.";
const AHEAD = /^A rollout is already set to start at .*\d.*\.$/;
const CHANGED = /^This date changed while you were here: it is now .*\d.*, so a restart may be on already\.$/;

/** Who else writes the date of a part, in the words of its confirmation (P5). */
export const setByTopology = (kind: RestartedTarget["kind"]): string =>
  `The topology of the Cluster sets this date, so it is written there, and the topology gives it to the ${kind}.`;

/** The instant that the row says the topology asks for, undefined while it says none (P7, "The row"). */
export async function askedInstantOf(view: Locator, { kind }: Pick<RestartedTarget, "kind">) {
  const { cellTestId } = kind === "MachineDeployment" ? MACHINE_DEPLOYMENT_LIST : CONTROL_PLANE_LIST;
  const line = view.getByTestId(`${cellTestId}-rollout-after-asked`);

  if ((await line.count()) === 0) return undefined;

  const said = await textOf(line);
  const [, instant] =
    /^The topology of its Cluster asks for (\S+), which this (?:MachineDeployment|KubeadmControlPlane) does not have yet\.$/.exec(
      said,
    ) ?? [];

  // In the time zone of the frame, to the second.
  if (instant === undefined) throw new Error(`The line of the date of the topology says "${said}"`);
  return Date.parse(instant);
}

/** An instant that has passed by some seconds, as a date of the project is written. */
export const secondsAgo = (seconds: number): string =>
  `${new Date(Date.now() - seconds * 1000).toISOString().slice(0, -".000Z".length)}Z`;

/** Registers D2 to D4 in a topology, in a namespace of their own, before the check of Safety of the session. */
export function restartTopologySteps(inputs: UpgradeStepInputs): void {
  const { opened, kubectl } = inputs;
  const namespace = restartTopologyNamespaceOf(inputs.namespace);

  describe("the restart of a part whose date the topology of its Cluster sets (SPEC-0020)", () => {
    const clusterTarget: WrittenTarget = { kind: "Cluster", namespace, name: CLUSTER };
    // The spec of the Cluster, as the API server took it from the files.
    let spec: unknown;

    const session = (): RestartSession => ({
      ...opened(),
      kubectl,
      named: inputs.named,
      hold: (request) => holdRequest(opened().session, opened().frame, request),
    });

    const kubectlOnCluster = (verb: string, ...args: string[]): string =>
      kubectl([verb, versionedResourceOf(clusterTarget), CLUSTER, "--namespace", namespace, ...args]);
    const readCluster = (): KubeObject =>
      JSON.parse(kubectlOnCluster("get", "--show-managed-fields", "--output", "json")) as KubeObject;
    const patchCluster = (operations: readonly unknown[]) =>
      kubectlOnCluster(
        "patch",
        ...["--type", "json", "--patch", JSON.stringify(operations), "--field-manager", ANOTHER],
      );
    const mergeMetadata = (metadata: Fields) =>
      kubectlOnCluster("patch", "--type", "merge", "--patch", JSON.stringify({ metadata }));
    const pause = (value: string | null) => mergeMetadata({ annotations: { [PAUSED_ANNOTATION]: value } });

    // The Cluster of the files again, for whatever a case before this one left, one that failed too.
    function restore() {
      pause(null);
      patchCluster([{ op: "replace", path: "/spec", value: spec }]);
    }

    function setDate(place: TopologyPlace, date: string | null) {
      patchCluster(topologyDateOperations(readCluster(), place, date));
    }

    function placeOfDeployment(cluster: KubeObject = readCluster()): TopologyPlace {
      const place = placeOfEntry(cluster, "machineDeployments", DEPLOYMENT_ENTRY);

      if (place === undefined) throw new Error(`The topology of ${CLUSTER} has no entry ${DEPLOYMENT_ENTRY}`);
      return place;
    }

    function deployment(): RestartedTarget {
      const name = kubectl([
        ...["get", versionedResourceOf({ kind: "MachineDeployment" }), "--namespace", namespace],
        ...["--selector", `topology.cluster.x-k8s.io/deployment-name=${DEPLOYMENT_ENTRY}`],
        ...["--output", "jsonpath={.items[*].metadata.name}"],
      ]).trim();

      if (!/^\S+$/.test(name)) throw new Error(`The MachineDeployment of the entry ${DEPLOYMENT_ENTRY}: "${name}"`);
      return { kind: "MachineDeployment", namespace, name };
    }

    const controlPlane = (): RestartedTarget => ({
      kind: "KubeadmControlPlane",
      namespace,
      name: String((spec as Fields).controlPlaneRef.name),
    });

    async function untilAsked(view: Locator, target: RestartedTarget, date: string | null) {
      await expect
        .poll(() => askedInstantOf(view, target), {
          ...viewTimeout,
          message: `the date that the topology asks for ${target.name}`,
        })
        .toBe(date === null ? undefined : Date.parse(date));
    }

    // The details of an object that has no date of its own, once its row says that of the topology.
    async function datedView(target: RestartedTarget, date: string): Promise<Locator> {
      const view = await onItsPage(opened().frame, target);

      await untilRow(view, target, "not set");
      await untilAsked(view, target, date);
      return view;
    }

    // The requests of a restart that the Cluster took: its date is the one that the topology has now.
    function restarted(before: KubeObject, place: TopologyPlace): NamedWrite[] {
      const after = readCluster();

      expect(topologyDateProblems(before, after, place), `the topology of ${CLUSTER}`).toEqual([]);
      return [
        reviewOf(clusterTarget),
        topologyRestartOf(before, place, topologyDateOf(before, place), String(topologyDateOf(after, place))),
      ];
    }

    // What becomes of the object: nothing, since no controller runs; its row says the new date of the topology.
    async function expectObjectAsItWas(view: Locator, target: RestartedTarget, before: KubeObject) {
      await untilAsked(view, target, topologyDateOf(readCluster(), placeOf(target)));
      await untilRow(view, target, "not set");
      expect(read({ kubectl }, target).metadata.resourceVersion, `the version of ${target.name}`).toBe(
        before.metadata.resourceVersion,
      );
    }

    const placeOf = ({ kind }: RestartedTarget): TopologyPlace =>
      kind === "KubeadmControlPlane" ? "controlPlane" : placeOfDeployment();

    // A step from the button of an object whose topology has a date of an hour ago.
    async function fromDate(
      target: RestartedTarget,
      run: (from: { readonly view: Locator; readonly dialog: Locator }) => Promise<readonly NamedWrite[]>,
    ) {
      const date = secondsAgo(60 * 60);

      restore();
      setDate(placeOf(target), date);
      await step(session(), async () => {
        const view = await datedView(target, date);

        return run({ view, dialog: await openRestart(opened().frame, view, target) });
      });
    }

    beforeAll(async () => {
      const { frame } = opened();
      const files = path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, "healthy");

      applyObjects({ kubectl }, namespace, movedTo(readFixtureSet(files), namespace));
      spec = readCluster().spec;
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
      await attempt(() => removeObjects({ kubectl }, namespace));
      if (failures.length > 0) {
        throw new Error(
          failures
            .map(
              (failure) =>
                `The end of the steps of the restart in a topology failed: ${failure instanceof Error ? failure.message : String(failure)}`,
            )
            .join("\n\n"),
        );
      }
    }, 600 * 1000);

    it(
      "D2: restarts a MachineDeployment through the entry of its topology, which has a date: one PATCH of the Cluster, the object as it was, and the row says the date that the topology asks for now (scenario 2; P1, P2, P5, P7, P10)",
      async () => {
        const target = deployment();
        const object = read({ kubectl }, target);

        await fromDate(target, async ({ view, dialog }) => {
          const before = readCluster();
          const place = placeOfDeployment(before);

          await untilState(dialog, "ready");
          await expectSaid(dialog, [
            `PATCH Cluster ${namespace}/${CLUSTER}`,
            replacedByNew(2),
            setByTopology(target.kind),
          ]);
          expect((await textOf(dialog)).split(`${labelOfDate(place)}: `).at(1), "the line of the write").toMatch(
            /^\S*\d\S* -> now/,
          );
          expect(await dialog.getByTestId(ACTION_NAME).count(), "the field of the name").toBe(0);
          await confirm(dialog, LABEL);
          await gone(dialog);
          await told(opened().frame, asked(2, target));
          await expectObjectAsItWas(view, target, object);
          return restarted(before, place);
        });
      },
      stepTimeout,
    );

    it(
      "D2: asks for the name of the control plane of one, never that of its Cluster, stays off with one letter wrong, and writes the date of the control plane in the topology (scenarios 2 and 3; P2, P5, P6)",
      async () => {
        const target = controlPlane();
        const object = read({ kubectl }, target);

        expect(object.spec?.replicas).toBe(1);
        await fromDate(target, async ({ view, dialog }) => {
          const before = readCluster();

          await typeWrong(dialog, target);
          await expectSaid(dialog, [
            `PATCH Cluster ${namespace}/${CLUSTER}`,
            `${labelOfDate("controlPlane")}: `,
            setByTopology(target.kind),
          ]);
          expect(topologyDateOf(readCluster(), "controlPlane"), "the date with one wrong letter").toBe(
            topologyDateOf(before, "controlPlane"),
          );
          await dialog.getByTestId(ACTION_NAME).fill(target.name);
          await confirm(dialog, LABEL);
          await gone(dialog);
          await told(opened().frame, asked(1, target));
          await expectObjectAsItWas(view, target, object);
          return restarted(before, "controlPlane");
        });
      },
      stepTimeout,
    );

    it(
      "D4: a date that somebody writes in the entry while the confirmation is open turns its button off and is said; Go on takes it, and the restart writes over it (scenario 6; P8)",
      async () => {
        const target = deployment();

        await fromDate(target, async ({ dialog }) => {
          const place = placeOfDeployment();

          await untilState(dialog, "ready");
          setDate(place, "2026-01-02T03:04:05Z");

          const between = readCluster();
          const use = dialog.getByTestId(ACTION_USE);

          expect(await untilState(dialog, "changed")).toMatch(CHANGED);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          expect(await textOf(use)).toBe("Go on");
          await use.click(viewTimeout);
          await untilState(dialog, "ready");
          await expectSaid(dialog, [setByTopology(target.kind), wroteLast(ANOTHER)]);
          await confirm(dialog, LABEL);
          await gone(dialog);
          await told(opened().frame, asked(2, target));
          return restarted(between, place);
        });
      },
      stepTimeout,
    );

    it(
      "D4: follows the entry to another index while the confirmation is open, and writes it there, by its name; a pause of the topology that begins meanwhile turns the button off until it ends (G2 of SPEC-0018, P4)",
      async () => {
        const target = deployment();

        await fromDate(target, async ({ dialog }) => {
          await untilState(dialog, "ready");
          patchCluster([
            { op: "add", path: `${ENTRIES}/0`, value: { class: "default-worker", name: "md-first", replicas: 0 } },
          ]);
          // Nothing on the page says the index of an entry. The pause comes after the move, so that a frame that says the
          // one has the other: the store takes the versions of the Cluster in their order.
          pause("");
          expect(await untilState(dialog, "input-refused")).toBe(TOPOLOGY_PAUSED);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          pause(null);
          await untilState(dialog, "ready");

          const moved = readCluster();
          const place = placeOfDeployment(moved);

          expect(place).toMatchObject({ index: 1 });
          await expectSaid(dialog, [`${labelOfDate(place)}: `]);
          await confirm(dialog, LABEL);
          await gone(dialog);
          await told(opened().frame, asked(2, target));
          return restarted(moved, place);
        });
      },
      stepTimeout,
    );

    it(
      "D3: the button is off and says why for a Cluster paused by its annotation, and for a date ahead in the topology alone, and nothing is sent (P4)",
      async () => {
        const target = deployment();
        const passed = secondsAgo(60 * 60);
        const ahead = "2099-01-01T00:00:00Z";

        restore();
        setDate(placeOfDeployment(), passed);
        await step(session(), async () => {
          const view = await datedView(target, passed);

          await until("the button to be on", async () => (await whyRestartIsOff(view)) === undefined);
          pause("");
          await untilOff(view, TOPOLOGY_PAUSED);
          pause(null);
          await until("the button to be on again", async () => (await whyRestartIsOff(view)) === undefined);
          setDate(placeOfDeployment(), ahead);
          await untilOff(view, AHEAD);
          await untilAsked(view, target, ahead);
          await untilRow(view, target, "not set");
          return [];
        });
      },
      stepTimeout,
    );

    // The last of these steps, since it takes the Cluster away.
    it(
      "P4: a topology that sets the date no more while the confirmation is open turns its button off, and the same date turns it on again; then the Cluster goes, and the confirmation says so and writes nothing (D3)",
      async () => {
        const target = deployment();

        await fromDate(target, async ({ view, dialog }) => {
          const place = placeOfDeployment();
          const date = topologyDateOf(readCluster(), place);

          await untilState(dialog, "ready");
          setDate(place, null);
          expect(await untilState(dialog, "input-refused")).toBe(NOT_SET_NOW);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          setDate(place, date);
          await untilState(dialog, "ready");

          // With what it owns left there, as nothing of the project runs to take its finalizer away.
          mergeMetadata({ finalizers: null });
          kubectlOnCluster("delete", "--cascade=orphan", "--wait", "--timeout", "60s");
          expect(await untilState(dialog, "gone")).toBe("The Cluster is not there any more.");
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await cancel(dialog);
          await expectRestartOffWithNoCluster(view);
          return [reviewOf(clusterTarget)];
        });
        expect(read({ kubectl }, target).spec?.rollout, `the rollout of ${target.name}`).not.toHaveProperty("after");
      },
      stepTimeout,
    );
  });
}
