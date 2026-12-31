/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the actions (SPEC-0018, "Tests", "In Freelens, on the definitions"), on the cluster of the
// definitions, in the long suite: the one session there whose frame changes objects. It makes through the scripts, in a
// namespace of its own, the objects of `actions-objects.ts`. No controller and no webhook of the project runs there, so
// each case proves the request and what the views say of it, and that nothing else was sent. It checks:
//
// 1. a MachineDeployment from its page, first by the keyboard alone, a MachineSet that nothing controls from the details
//    of the host, and a MachinePool from its node in the tree, each with one PATCH, one notification, its number read
//    back and the rest of its spec as it was (D1); and the manager under which the API server keeps that number (G3);
// 2. who else writes a number, in the words of the confirmation: an autoscaler, a topology that leaves it unset, another
//    tool; the button that is off on the MachineSet of a MachineDeployment; and the one that is on where the topology
//    sets the number, which the steps of `topology-scaling-steps.ts` press (D2);
// 3. a number that a policy of the session refuses, with the sentence of the policy, then another from the same
//    confirmation (D3);
// 4. a number that changes while the confirmation is open, and while the request is on its way, once more with the watch
//    of the view held, so that the answer alone gives the new one; a 500 after the write was applied; and an object made
//    again under its name while the request is on its way (D4);
// 5. a MachineDeployment to 0, whose name must be typed (D6);
// 6. the restart of a rollout (SPEC-0020, "Tests", D1 to D4), whose cases are those of `actions-restart.ts`;
// 7. the pause and the resume of a Cluster (SPEC-0019, "Tests"), whose cases are those of `pause-steps.ts`, in a namespace
//    of their own; then the pause and the resume of the rollouts of a MachineDeployment (its D4), from
//    `rollout-pause-steps.ts`, on two objects of 1 to 6, each left as it was;
// 8. the deletion of a Cluster, whose steps are in `deletion-steps.ts`, with objects in a namespace of their own (SPEC-0026,
//    D1 to D5);
// 9. the deletion of a Machine (SPEC-0021, "Tests", D1, D2 and D5), from `machine-deletion-steps.ts`, in a namespace of its
//    own;
//    then the three marks of a Machine (SPEC-0021, "Tests", D3 and D4), from `machine-marks-steps.ts`, in another;
// 10. the kubeconfig of a workload cluster (SPEC-0022, "Tests", D1 to D5), whose steps are in `kubeconfig-steps.ts`;
// 11. the way from a Machine to its Node and back (SPEC-0023, "Tests", D1 to D3), whose cases are in `node-visits.ts`;
// 12. the check of "Safety": every request of the frame that is no GET is one that a step names, none reads a Secret, none

//    is at `v1beta1`, and none is for a subresource `scale`.
//
// Before 6 it runs the steps of the upgrade of a Cluster, in a namespace of their own (`upgrade-steps.ts`; SPEC-0025).
// After them, those that scale through the topology of a Cluster and the control planes, in a namespace of their own too
// (`topology-scaling-steps.ts`; SPEC-0018, D1, D2, D4, D6, D7); then those of a restart whose date the topology sets, in
// another (`restart-topology-steps.ts`; SPEC-0020, D2 to D4).
//
// At the end of each step the requests that are no GET are exactly those that it names, whole, and `kubectl` reads the
// object back. D5 of each action, of an identity that may only read, is in `clusters-restricted.tests.ts`.
//
// Its planted run: TEST_PLANT_WRITE sends a second PATCH from the frame in the first step, a label on the
// MachineDeployment, which that step and the last case see.
//
// The end of the session, also when a step failed, deletes the policy of 3 with its binding, and the namespace, and checks
// that they are gone; its start deletes first what a run that was killed left.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, openDefinitions, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import {
  ACTIONS_NAMESPACE,
  AUTOSCALED,
  actionObjects,
  DEPLOYMENT,
  EMPTIED,
  LONE_POOL,
  LONE_SET,
  listPathOf,
  madeAgain,
  managersOfReplicas,
  namedWrites,
  PLAIN_CLUSTER,
  POLICY,
  POLICY_REFUSES,
  POLICY_WORDS,
  pathOf,
  policyObjects,
  REFUSED,
  resourceOf,
  reviewOf,
  SET_OF_DEPLOYMENT,
  scaleOf,
  specProblems,
  TOPOLOGY_DEPLOYMENT,
  TOPOLOGY_POOL,
  UNSET_POOL,
} from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_NAME,
  ACTION_USE,
  cancel,
  closeNotifications,
  confirm,
  confirmationOf,
  notificationsOf,
  openScale,
  SCALE_BUTTON,
  SCALE_FIELD,
  SCALE_NOW,
  SCALE_PROBLEM,
  scaleButtonOf,
  scaleButtonState,
  stateOf,
  untilClosed,
  untilState,
} from "./actions-page";
import { restartSteps } from "./actions-restart";
import { creationSteps } from "./creation-steps";
import { deletionCases } from "./deletion-steps";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  expectNoKamajiExtension,
  holdRequest,
  hostLists,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
  untilQuiet,
} from "./extension-helpers";
import { kubeconfigSteps } from "./kubeconfig-steps";
import { machineDeletionCases } from "./machine-deletion-steps";
import {
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_SET_LIST,
  openMachineDeploymentsPage,
  openMachineSetsPage,
  replicaDetailsOf,
} from "./machine-deployments-page";
import { machineMarkCases } from "./machine-marks-steps";
import { MACHINE_POOL_LIST, machinePoolDetailsOf, openMachinePoolsPage } from "./machine-pools-page";
import { nodeVisitCases } from "./node-visits";
import { pauseCases } from "./pause-steps";
import { requestLines, requestsBetween, scaleRequests, secretRequests, v1beta1Requests } from "./request-checks";
import { restartTopologySteps } from "./restart-topology-steps";
import { rolloutPauseCases } from "./rollout-pause-steps";
import { openRuntimeExtensionsPage } from "./runtime-extensions-page";
import { topologyScalingSteps } from "./topology-scaling-steps";
import { detailsOf, openTree, titleOf, until } from "./tree-page";
import { upgradeSteps } from "./upgrade-steps";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite, ScaledTarget } from "./actions-objects";
import type { ReadNotification } from "./actions-page";
import type { AppSession } from "./extension-helpers";
import type { StepAnswer } from "./pause-steps";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

// The size of the window, as the sessions of the Machines, of the tree and of the events have it.
const VIEWPORT = { width: 1280, height: 900 };

const CORE = "cluster.x-k8s.io";

const setOf = (state: string) => readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state));
const OBJECTS = actionObjects({
  withoutTopology: setOf("without-topology"),
  machinePools: setOf("machine-pools"),
  rolloutStates: setOf("rollout-states"),
  healthy: setOf("healthy"),
  paused: setOf("paused"),
});

// The words of the views, written by hand and never taken from those of the code under test.
const DELETION = (count: string) =>
  `${count}: first those marked to go first, then those updating in place, then the unhealthy ones, then by the order Random.`;
const NOT_UNDONE = "A higher number later makes new Machines: one that is being deleted does not come back.";
const asked = (of: string, { kind, name }: ScaledTarget): ReadNotification => ({
  status: "ok",
  text: `Asked for ${of} for ${kind} ${name}. Its details show how far it is.`,
});

async function open(): Promise<DefinitionsSession | undefined> {
  try {
    return await openDefinitions();
  } catch (error) {
    const reason = `the cluster of the definitions cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`;

    if (process.env.CI) throw new Error(`Cannot run the session of the actions: ${reason}`);
    console.warn(`Skipping the session of the actions: ${reason}`);
    return undefined;
  }
}

const definitions = (await appReady({ cluster: true })) ? await open() : undefined;

describe.skipIf(definitions === undefined)("the actions on the objects (SPEC-0018)", () => {
  const cluster = definitions as DefinitionsSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // The moment from which the frame shows the pages of the extension.
  let from = Number.POSITIVE_INFINITY;
  // Every request that a step named, in the order of the steps, for the last case.
  const named: NamedWrite[] = [];

  function opened(): { session: AppSession; frame: Frame; recorder: ReturnType<typeof recordRequests> } {
    if (!session || !frame || !recorder) throw new Error("The cluster is not open");
    return { session, frame, recorder };
  }

  // What the cluster holds

  function kubectlOn(target: ScaledTarget, verb: string, ...args: string[]): string {
    return cluster.kubectl([
      ...[verb, `${resourceOf(target)}.v1beta2.${CORE}`, target.name, "--namespace", target.namespace],
      ...args,
    ]);
  }

  function read(target: ScaledTarget): KubeObject {
    return JSON.parse(kubectlOn(target, "get", "--show-managed-fields", "--output", "json")) as KubeObject;
  }

  const numberOf = (object: KubeObject): unknown => object.spec?.replicas;
  const uidOf = (object: KubeObject): string => String(object.metadata.uid);

  // Another client sets the number, as somebody does while the confirmation is open.
  function setApart(target: ScaledTarget, replicas: number, ...args: string[]) {
    kubectlOn(target, "patch", "--type", "merge", "--patch", JSON.stringify({ spec: { replicas } }), ...args);
  }

  // The object deleted, with what its MachineSet is left as it is, and made again under its name.
  function makeAgain(target: ScaledTarget): KubeObject {
    const again = madeAgain(read(target));

    kubectlOn(target, "patch", "--type", "merge", "--patch", JSON.stringify({ metadata: { finalizers: null } }));
    kubectlOn(target, "delete", "--cascade=orphan", "--wait", "--timeout", "60s");
    cluster.kubectl(["create", "--filename", "-"], { input: JSON.stringify(again) });
    return read(target);
  }

  function removePolicy() {
    for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
      cluster.kubectl(["delete", `${kind}.admissionregistration.k8s.io`, POLICY, "--ignore-not-found"]);
    }
  }

  // The places of the button

  // The details over the page of the kind, by their address.
  async function onItsPage({ kind, namespace, name }: ScaledTarget): Promise<Locator> {
    const { frame } = opened();
    const details = `${namespace}/${name}`;

    if (kind === "MachinePool") {
      await openMachinePoolsPage(frame, { details });
      return machinePoolDetailsOf(frame, name);
    }

    const list = kind === "MachineDeployment" ? MACHINE_DEPLOYMENT_LIST : MACHINE_SET_LIST;

    await (kind === "MachineDeployment" ? openMachineDeploymentsPage : openMachineSetsPage)(frame, { details });
    return replicaDetailsOf(frame, list, name);
  }

  const cellsOf = ({ kind }: ScaledTarget): string =>
    ({
      MachineDeployment: MACHINE_DEPLOYMENT_LIST,
      MachineSet: MACHINE_SET_LIST,
      MachinePool: MACHINE_POOL_LIST,
    })[kind].cellTestId;

  // The number of the row Desired, in the words of the view.
  const desiredOf = async (view: Locator, target: ScaledTarget): Promise<string> =>
    ((await view.getByTestId(`${cellsOf(target)}-counter-desired-value`).textContent()) ?? "").trim();

  async function untilDesired(view: Locator, target: ScaledTarget, words: string) {
    await expect
      .poll(() => desiredOf(view, target), { ...viewTimeout, message: `the row Desired of ${target.name}` })
      .toBe(words);
  }

  async function wordsOf(dialog: Locator): Promise<string> {
    return ((await dialog.textContent()) ?? "").replace(/\s+/g, " ");
  }

  async function type(dialog: Locator, count: number | string) {
    await dialog.getByTestId(SCALE_FIELD).fill(String(count));
  }

  // The notifications of a step: exactly these, and none of a step before it, whose own are closed.
  async function told(expected: readonly ReadNotification[]) {
    await expect
      .poll(() => notificationsOf(opened().frame), { timeout: 10 * 1000, interval: 100, message: "the notifications" })
      .toEqual(expected);
  }

  async function gone(dialog: Locator) {
    await untilClosed(dialog);
  }

  // A step of a case, with every request that is no GET that the frame sends in it, in their order and each whole, and the
  // answers to them that are no success, each by its method, its path and its status. `run` gives the requests that it
  // must have sent, once it is over.
  async function step(run: () => Promise<readonly NamedWrite[]>, answers: readonly StepAnswer[] = []) {
    const { session, frame, recorder } = opened();
    const leftOutBefore = session.writeAnswersLeftOut().length;
    const end = session.expectWriteAnswers(
      answers.map(({ method = "PATCH", path, status }) => ({
        frameHost: new URL(frame.url()).host,
        method,
        path,
        status,
      })),
    );
    const since = Date.now();

    try {
      const expected = await run();

      await untilQuiet(recorder, since);
      named.push(...expected);
      expect(namedWrites(requestsBetween(recorder.requests(), since)), "the requests that are no GET").toEqual(
        expected,
      );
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

  // A scaling from a view to its end, as one step: the words of the confirmation, the one PATCH, the one notification, the
  // row Desired that follows, and the object read back.
  async function scale(
    target: ScaledTarget,
    openView: () => Promise<Locator>,
    to: number,
    words: (unit: string) => { readonly then: readonly string[]; readonly of: string },
    during?: () => Promise<void>,
  ) {
    const { frame } = opened();
    const before = read(target);
    const was = Number(numberOf(before));

    await step(async () => {
      const view = await openView();
      const unit = /replica/.test(await desiredOf(view, target)) ? "replica" : "Machine";
      const { then, of } = words(unit);
      const dialog = await openScale(frame, view);

      expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`Scale ${target.kind} ${target.name}`);
      expect(await dialog.getByTestId(SCALE_NOW).textContent()).toBe(`${was} now`);
      // The number of now is refused, and the form says so of what somebody typed alone (P5).
      expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
      expect(await dialog.getByTestId(SCALE_PROBLEM).count()).toBe(0);
      await type(dialog, to);
      await untilState(dialog, "ready");

      const said = await wordsOf(dialog);

      for (const each of [
        `PATCH ${target.kind} ${target.namespace}/${target.name}`,
        `spec.replicas: ${was} -> ${to}`,
        ...then,
      ]) {
        expect(said).toContain(each);
      }
      await confirm(dialog, `Scale to ${to}`);
      await gone(dialog);
      await told([asked(of, target)]);
      await untilDesired(view, target, of);
      await during?.();
      return [reviewOf(target), scaleOf(target, uidOf(before), was, to)];
    });
    expect(specProblems(before, read(target), to), `${target.kind} ${target.name}`).toEqual([]);
  }

  // The second PATCH of TEST_PLANT_WRITE, from the frame.
  async function plantedWrite() {
    if (!process.env.TEST_PLANT_WRITE) return;
    await opened().frame.evaluate(
      async ({ namespace, name }) => {
        const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
          (item) => item.kind === "MachineDeployment" && item.apiVersionWithGroup === "cluster.x-k8s.io/v1beta2",
        );

        if (!api) throw new Error("The host registered no API of the MachineDeployments at v1beta2");
        await api.patch({ name, namespace }, { metadata: { labels: { "freelens-capi-planted": "write" } } }, "merge");
      },
      { namespace: DEPLOYMENT.namespace, name: DEPLOYMENT.name },
    );
  }

  beforeAll(async () => {
    // What a run that was killed left goes first.
    removePolicy();
    removeObjects(cluster, ACTIONS_NAMESPACE);
    applyObjects(cluster, ACTIONS_NAMESPACE, OBJECTS);
    console.log(`applied ${OBJECTS.length} objects in ${ACTIONS_NAMESPACE}`);

    session = await connectApp();
    await session.window.setViewportSize(VIEWPORT);
    recorder = recordRequests(session.window);
    await installExtension(session);
    await expectNoKamajiExtension(session);
    frame = await openKindCluster(session);
    await openMachineDeploymentsPage(frame);
    await selectNamespaces(frame, [ACTIONS_NAMESPACE]);
    from = Date.now();
  }, stepTimeout);

  afterAll(async () => {
    const failures: unknown[] = [];
    const attempt = async <T>(run: () => T | Promise<T>, otherwise: T): Promise<T> => {
      try {
        return await run();
      } catch (error) {
        failures.push(error);
        return otherwise;
      }
    };

    // The last errors that no case gave, before the namespace that the frame reads goes.
    const errors = await attempt(async () => {
      await session?.stopCollecting();
      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    recorder?.stop();
    await attempt(removePolicy, undefined);
    await attempt(() => removeObjects(cluster, ACTIONS_NAMESPACE), undefined);

    const left = await attempt(
      () =>
        [
          ["namespace", ACTIONS_NAMESPACE],
          ["validatingadmissionpolicies.admissionregistration.k8s.io", POLICY],
          ["validatingadmissionpolicybindings.admissionregistration.k8s.io", POLICY],
        ]
          .map((each) => cluster.kubectl(["get", ...each, "--ignore-not-found", "--output", "name"]).trim())
          .filter((line) => line !== ""),
      [] as string[],
    );

    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(() => cluster.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...(left.length === 0 ? [] : [`The session left: ${left.join(", ")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, 600 * 1000);

  it(
    "D1: scales a MachineDeployment from the row Desired of its page by the keyboard alone, the button, the number and Enter, and the focus comes back to the button (G1, G4, G7, G11, P2, P5)",
    async () => {
      const { session, frame } = opened();
      const before = read(DEPLOYMENT);
      const view = await onItsPage(DEPLOYMENT);
      const { keyboard } = session.window;
      const held = () => frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");

      // The frame has the focus of the window from the title of the drawer; every step after it is a key.
      await frame
        .getByTestId(`${cellsOf(DEPLOYMENT)}-details`)
        .locator(".drawer-title-text")
        .click(viewTimeout);
      await step(async () => {
        const dialog = confirmationOf(frame);

        for (let presses = 0; (await held()) !== SCALE_BUTTON; presses++) {
          if (presses === 200) throw new Error("200 presses of Tab did not reach the button Scale");
          await keyboard.press("Tab");
        }
        await keyboard.press("Enter");
        await dialog.waitFor(viewTimeout);
        await until("the field to hold the focus", async () => (await held()) === SCALE_FIELD);
        // The number of now is selected, so what is typed takes its place.
        await keyboard.type("3");
        expect(await dialog.getByTestId(SCALE_FIELD).inputValue()).toBe("3");
        await untilState(dialog, "ready");
        expect(await wordsOf(dialog)).toContain("1 more Machine is created.");
        await keyboard.press("Enter");
        await gone(dialog);
        await told([asked("3 Machines", DEPLOYMENT)]);
        expect(await held(), "what has the focus once the confirmation closed").toBe(SCALE_BUTTON);
        await untilDesired(view, DEPLOYMENT, "3 Machines");
        await plantedWrite();
        return [reviewOf(DEPLOYMENT), scaleOf(DEPLOYMENT, uidOf(before), 2, 3)];
      });
      expect(specProblems(before, read(DEPLOYMENT), 3)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D1: says that two Machines are deleted together, and that they do not come back, as a MachineDeployment goes from 3 to 1; the API server keeps the number under the name Freelens (scenario 2; P7; G3)",
    async () => {
      await scale(
        DEPLOYMENT,
        () => onItsPage(DEPLOYMENT),
        1,
        () => ({ then: [DELETION("2 Machines are deleted, all together"), NOT_UNDONE], of: "1 Machine" }),
      );

      const managers = managersOfReplicas(read(DEPLOYMENT));

      console.log(`the managers of spec.replicas after two writes of the frame: ${managers.join(", ")}`);
      // The name that the confirmation leaves out (G3): with another it would name the extension itself as another writer.
      // The scripts applied the object, and the API server can keep the entry of who applied it beside the new one.
      expect(managers.filter((manager) => manager !== "freelens-capi-environment")).toEqual(["Freelens"]);
    },
    stepTimeout,
  );

  it(
    "D1: scales a MachineSet that no MachineDeployment controls from the panel in the details of the host (G11, P1)",
    async () => {
      const { frame } = opened();
      const host = frame.locator(".KubeObjectDetails");

      await scale(
        LONE_SET,
        async () => {
          await hostLists(frame, { group: CORE, plural: resourceOf(LONE_SET) }, ACTIONS_NAMESPACE, [LONE_SET.name]);
          await frame.evaluate(
            (address) => {
              window.history.pushState({}, "", address);
              window.dispatchEvent(new PopStateEvent("popstate"));
            },
            `?kube-details=${encodeURIComponent(pathOf(LONE_SET))}`,
          );

          const panel = host.getByTestId(`${cellsOf(LONE_SET)}-details-view`);

          await panel.getByTestId(SCALE_BUTTON).waitFor(viewTimeout);
          return panel;
        },
        3,
        () => ({ then: ["1 more Machine is created."], of: "3 Machines" }),
      );
      await host.locator('.drawer-title [data-icon-name="close"]').click();
      await host.waitFor({ state: "detached", ...viewTimeout });
    },
    stepTimeout,
  );

  it(
    "D1: scales a MachinePool of a Cluster with no topology from its node in the tree, whose provider adds what is asked (G11, P1, P7)",
    async () => {
      const { frame } = opened();

      await scale(
        LONE_POOL,
        async () => {
          await openTree(frame, ACTIONS_NAMESPACE, PLAIN_CLUSTER, {
            details: `${CORE}/MachinePool/${LONE_POOL.name}`,
          });
          await until(
            `the details of the node of ${LONE_POOL.name}`,
            async () => (await titleOf(detailsOf(frame))) === `MachinePool: ${LONE_POOL.name}`,
          );
          await detailsOf(frame).getByTestId(SCALE_BUTTON).waitFor(viewTimeout);
          return detailsOf(frame);
        },
        2,
        (unit) => ({ then: [`The infrastructure provider adds 1 ${unit}.`], of: `2 ${unit}s` }),
      );
    },
    stepTimeout,
  );

  it(
    "D2: names an autoscaler with its bounds, a topology that leaves the number unset, and another tool that wrote it last, and one Escape closes the confirmation and leaves the drawer (G3, P3, P5)",
    async () => {
      const { session, frame } = opened();

      setApart(DEPLOYMENT, 2, "--field-manager", "another-tool");
      for (const { target, typed, words } of [
        {
          target: AUTOSCALED,
          typed: 6,
          words: ["Autoscaler bounds: 1 to 5. An autoscaler that runs can change it again. 6 is outside its bounds."],
        },
        {
          target: UNSET_POOL,
          typed: 2,
          words: ["The topology of the Cluster leaves this number unset, and does not put it back."],
        },
        {
          target: DEPLOYMENT,
          typed: 3,
          words: ["another-tool wrote this number last, and can write it again."],
        },
      ]) {
        const before = read(target);

        await step(async () => {
          const view = await onItsPage(target);

          if (target === DEPLOYMENT) await untilDesired(view, target, "2 Machines");

          const dialog = await openScale(frame, view);

          await type(dialog, typed);
          await untilState(dialog, "ready");

          const said = await wordsOf(dialog);

          for (const each of ["Who else writes this number", ...words]) expect(said, target.name).toContain(each);
          await session.window.keyboard.press("Escape");
          await gone(dialog);
          expect(await view.getByTestId(SCALE_BUTTON).count(), "the button in the drawer that is still open").toBe(1);
          await told([]);
          return [reviewOf(target)];
        });
        expect(specProblems(before, read(target), Number(numberOf(before)))).toEqual([]);
      }
    },
    stepTimeout,
  );

  it(
    "D2: the button of the MachineSet of a MachineDeployment is off and says why, with the way to that MachineDeployment beside it; that of an object whose topology sets the number is on, and nothing is sent (scenario 8; P1, P4)",
    async () => {
      const { frame } = opened();

      await step(async () => {
        const view = await onItsPage(SET_OF_DEPLOYMENT);
        const button = view.getByTestId(SCALE_BUTTON);
        const why = await button.getAttribute("aria-describedby");

        expect(await button.getAttribute("aria-disabled")).toBe("true");
        expect(await frame.locator(`[id="${why}"]`).textContent()).toBe(
          "Its MachineDeployment sets this number back. Scale the MachineDeployment.",
        );
        // Playwright waits for a button that says it is off, so the click goes without that wait.
        await button.click({ force: true, ...viewTimeout });
        expect(await confirmationOf(frame).count(), "the confirmation of a button that is off").toBe(0);
        expect(
          await view
            .getByTestId(`${cellsOf(SET_OF_DEPLOYMENT)}-set-by`)
            .locator("[data-capi-opens]")
            .textContent(),
        ).toContain("MachineDeployment");

        for (const target of [TOPOLOGY_DEPLOYMENT, TOPOLOGY_POOL]) {
          const managed = await onItsPage(target);

          await until(`the row Desired of ${target.name} to say who sets it`, async () =>
            (
              (await managed
                .getByTestId(`${cellsOf(target)}-set-by`)
                .first()
                .textContent()) ?? ""
            ).includes("topology"),
          );
          expect(await scaleButtonState(scaleButtonOf(managed, target)), `the button of ${target.name}`).toEqual({
            on: true,
            why: undefined,
          });
        }
        return [];
      });
    },
    stepTimeout,
  );

  it(
    "D3: shows the sentence of a policy that refuses 7, with 7 in its field, no notification and the number as it was, and takes 6 from the same confirmation (scenario 4; G2, G7, P10)",
    async () => {
      const { frame } = opened();
      const before = read(REFUSED);

      cluster.kubectl(["create", "--filename", "-"], {
        input: JSON.stringify({ apiVersion: "v1", kind: "List", items: policyObjects() }),
      });
      // The API server takes a policy up some seconds after its creation: a dry run of `kubectl` says when.
      await until("the policy to refuse a dry run", async () => {
        try {
          setApart(REFUSED, POLICY_REFUSES, "--dry-run=server");
          return false;
        } catch (error) {
          return String(error).includes(POLICY_WORDS);
        }
      });

      await step(async () => {
        const dialog = await openScale(frame, await onItsPage(REFUSED));

        await type(dialog, POLICY_REFUSES);
        await confirm(dialog, `Scale to ${POLICY_REFUSES}`);

        const said = await untilState(dialog, "refused");

        expect(said).toContain("The API server refused this. Nothing was written.");
        expect(said).toContain(POLICY_WORDS);
        expect(await dialog.getByTestId(SCALE_FIELD).inputValue()).toBe(String(POLICY_REFUSES));
        expect(await notificationsOf(frame), "the notifications of a refusal").toEqual([]);
        expect(specProblems(before, read(REFUSED), Number(numberOf(before)))).toEqual([]);

        await type(dialog, 6);
        await confirm(dialog, "Scale to 6");
        await gone(dialog);
        await told([asked("6 Machines", REFUSED)]);
        return [
          reviewOf(REFUSED),
          scaleOf(REFUSED, uidOf(before), Number(numberOf(before)), POLICY_REFUSES),
          scaleOf(REFUSED, uidOf(before), Number(numberOf(before)), 6),
        ];
      }, [{ path: pathOf(REFUSED), status: "422" }]);
      expect(specProblems(before, read(REFUSED), 6)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D4: turns the button off when the number changes while the confirmation is open, says both numbers, and writes from the new one once it is taken (scenario 6; G2)",
    async () => {
      const { frame } = opened();
      const before = read(DEPLOYMENT);

      expect(numberOf(before), "the number that D2 left").toBe(2);
      await step(async () => {
        const view = await onItsPage(DEPLOYMENT);
        const dialog = await openScale(frame, view);

        await type(dialog, 4);
        await untilState(dialog, "ready");
        setApart(DEPLOYMENT, 3);
        expect(await untilState(dialog, "changed")).toContain(
          "This number changed while you were here: it was 2 and is now 3.",
        );
        expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);

        const use = dialog.getByTestId(ACTION_USE);

        expect(((await use.textContent()) ?? "").trim()).toBe("Use 3");
        await use.click(viewTimeout);
        await untilState(dialog, "ready");
        expect(await wordsOf(dialog)).toContain("spec.replicas: 3 -> 4");
        await confirm(dialog, "Scale to 4");
        await gone(dialog);
        await told([asked("4 Machines", DEPLOYMENT)]);
        await untilDesired(view, DEPLOYMENT, "4 Machines");
        return [reviewOf(DEPLOYMENT), scaleOf(DEPLOYMENT, uidOf(before), 3, 4)];
      });
      expect(specProblems(before, read(DEPLOYMENT), 4)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D4: writes nothing over a number that somebody sets while the request is on its way, and says what it is now (scenario 6; G2)",
    async () => {
      const { session, frame } = opened();
      const before = read(DEPLOYMENT);

      await step(async () => {
        const dialog = await openScale(frame, await onItsPage(DEPLOYMENT));
        const held = await holdRequest(session, frame, { method: "PATCH", path: pathOf(DEPLOYMENT), at: "sent" });

        try {
          await type(dialog, 5);
          await confirm(dialog, "Scale to 5");
          await held.arrived();
          expect(await stateOf(dialog)).toBe("sending");
          setApart(DEPLOYMENT, 6);
          await held.letGo();
          expect(await untilState(dialog, "changed")).toContain("it was 4 and is now 6.");
        } finally {
          await held.end();
        }
        expect(await notificationsOf(frame)).toEqual([]);
        await cancel(dialog);
        return [reviewOf(DEPLOYMENT), scaleOf(DEPLOYMENT, uidOf(before), 4, 5)];
      }, [{ path: pathOf(DEPLOYMENT), status: "422" }]);
      expect(specProblems(before, read(DEPLOYMENT), 6)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D4: says everything from the number that the answer alone gave, while the watch of the view waits: a number asked as a higher one deletes Machines by then, and the write goes from the new one (scenario 6; G2, G4)",
    async () => {
      const { session, frame } = opened();
      const before = read(DEPLOYMENT);

      expect(numberOf(before), "the number that the step before left").toBe(6);
      // Another page first, which reads no MachineDeployment: the next one lists them again, and starts another watch.
      await openRuntimeExtensionsPage(frame);

      const watch = await holdRequest(session, frame, {
        method: "GET",
        path: listPathOf(DEPLOYMENT),
        at: "sent",
        when: (query) => query.has("watch"),
      });

      try {
        await step(async () => {
          const view = await onItsPage(DEPLOYMENT);
          const dialog = await openScale(frame, view);

          await watch.arrived();
          setApart(DEPLOYMENT, 9);
          // Not 7, which the policy of D3 refuses for as long as the session runs.
          await type(dialog, 8);
          await untilState(dialog, "ready");
          expect(await wordsOf(dialog)).toContain("2 more Machines are created");
          await confirm(dialog, "Scale to 8");
          expect(await untilState(dialog, "changed")).toContain("it was 6 and is now 9.");
          expect(await desiredOf(view, DEPLOYMENT), "the number of the view, which the watch did not reach").toBe(
            "6 Machines",
          );
          expect(await dialog.getByTestId(SCALE_NOW).textContent()).toBe("9 now");

          await dialog.getByTestId(ACTION_USE).click(viewTimeout);
          await untilState(dialog, "ready");

          const said = await wordsOf(dialog);

          expect(said).toContain("spec.replicas: 9 -> 8");
          expect(said).toContain("1 Machine is deleted");
          expect(said).toContain(NOT_UNDONE);
          expect(said).not.toContain("created");
          await confirm(dialog, "Scale to 8");
          await gone(dialog);
          await told([asked("8 Machines", DEPLOYMENT)]);
          await watch.end();
          await untilDesired(view, DEPLOYMENT, "8 Machines");
          return [
            reviewOf(DEPLOYMENT),
            scaleOf(DEPLOYMENT, uidOf(before), 6, 8),
            scaleOf(DEPLOYMENT, uidOf(before), 9, 8),
          ];
        }, [{ path: pathOf(DEPLOYMENT), status: "422" }]);
      } finally {
        await watch.end();
      }
      expect(specProblems(before, read(DEPLOYMENT), 8)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D4: tells as accepted, late, a write that the cluster applied and whose answer was a 500, and sends it once (G7)",
    async () => {
      const { session, frame } = opened();
      const before = read(DEPLOYMENT);

      await step(async () => {
        const dialog = await openScale(frame, await onItsPage(DEPLOYMENT));
        const held = await holdRequest(session, frame, { method: "PATCH", path: pathOf(DEPLOYMENT), at: "answered" });

        try {
          await type(dialog, 3);
          await confirm(dialog, "Scale to 3");
          await held.arrived();
          expect(numberOf(read(DEPLOYMENT)), "the number once the API server answered").toBe(3);
          await held.answer(500, "The answer was lost");
          await gone(dialog);
        } finally {
          await held.end();
        }
        await told([
          {
            status: "info",
            text: `The cluster has the number: 3 Machines are asked for MachineDeployment ${DEPLOYMENT.name}.`,
          },
        ]);
        return [reviewOf(DEPLOYMENT), scaleOf(DEPLOYMENT, uidOf(before), 8, 3)];
      }, [{ path: pathOf(DEPLOYMENT), status: "500" }]);
      expect(specProblems(before, read(DEPLOYMENT), 3)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D4: writes nothing to another object that has the name now, made while the request is on its way (G2)",
    async () => {
      const { session, frame } = opened();
      const before = read(DEPLOYMENT);
      let after: KubeObject | undefined;

      await step(async () => {
        const dialog = await openScale(frame, await onItsPage(DEPLOYMENT));
        const held = await holdRequest(session, frame, { method: "PATCH", path: pathOf(DEPLOYMENT), at: "sent" });

        try {
          await type(dialog, 4);
          await confirm(dialog, "Scale to 4");
          await held.arrived();
          after = makeAgain(DEPLOYMENT);
          expect(uidOf(after)).not.toBe(uidOf(before));
          await held.letGo();
          expect(await untilState(dialog, "gone")).toBe("The MachineDeployment is not there any more.");
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
        } finally {
          await held.end();
        }
        expect(await notificationsOf(frame)).toEqual([]);
        await cancel(dialog);
        return [reviewOf(DEPLOYMENT), scaleOf(DEPLOYMENT, uidOf(before), 3, 4)];
      }, [{ path: pathOf(DEPLOYMENT), status: "422" }]);
      if (after === undefined) throw new Error("The MachineDeployment was not made again");
      expect(specProblems(after, read(DEPLOYMENT), 3)).toEqual([]);
    },
    stepTimeout,
  );

  it(
    "D6: asks for the name of a MachineDeployment that goes to 0, stays off with one letter wrong, and writes with the name (P2, P8)",
    async () => {
      const { session, frame } = opened();
      const before = read(EMPTIED);

      await step(async () => {
        const view = await onItsPage(EMPTIED);
        const dialog = await openScale(frame, view);
        const name = dialog.getByTestId(ACTION_NAME);

        await type(dialog, 0);
        expect(await untilState(dialog, "name-to-type")).toContain(`Type ${EMPTIED.name} to confirm.`);
        expect(await wordsOf(dialog)).toContain(
          "Nothing is left of this MachineDeployment: its workloads have no Node of it to run on.",
        );
        await name.fill(`${EMPTIED.name.slice(0, -1)}x`);
        // An Enter in the form of a button that is off sends nothing either.
        await name.press("Enter");
        expect(await stateOf(dialog)).toBe("name-to-type");
        expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
        await untilQuiet(opened().recorder, Date.now());
        expect(specProblems(before, read(EMPTIED), Number(numberOf(before)))).toEqual([]);

        await name.fill(EMPTIED.name);
        await confirm(dialog, "Scale to 0");
        await gone(dialog);
        await told([asked("0 Machines", EMPTIED)]);
        await untilDesired(view, EMPTIED, "0 Machines");
        return [reviewOf(EMPTIED), scaleOf(EMPTIED, uidOf(before), Number(numberOf(before)), 0)];
      });
      expect(specProblems(before, read(EMPTIED), 0)).toEqual([]);
      expect(await session.newErrors()).toEqual([]);
    },
    stepTimeout,
  );

  restartSteps(
    () => ({
      ...opened(),
      kubectl: cluster.kubectl,
      hold: (request) => holdRequest(opened().session, opened().frame, request),
      named: (writes) => void named.push(...writes),
    }),
    ACTIONS_NAMESPACE,
  );

  pauseCases({
    opened,
    kubectl: cluster.kubectl,
    namespace: "freelens-capi-pause",
    wrote: console.log,
    step,
    dialog: { confirm, cancel, untilState, notificationsOf },
    apply: (namespace, objects) => void applyObjects(cluster, namespace, objects),
    remove: (namespace) => removeObjects(cluster, namespace),
    hold: (path) => holdRequest(opened().session, opened().frame, { method: "PATCH", path, at: "sent" }),
  });

  rolloutPauseCases({
    opened,
    kubectl: cluster.kubectl,
    namespace: ACTIONS_NAMESPACE,
    wrote: console.log,
    step,
    dialog: { confirm, cancel, untilState, notificationsOf },
  });

  deletionCases({ cluster, opened, named });

  machineDeletionCases({ opened, kubectl: cluster.kubectl, step, cluster });

  machineMarkCases({ opened, kubectl: cluster.kubectl, step, cluster });

  kubeconfigSteps({ cluster, opened, step, told });

  nodeVisitCases({ cluster, opened, step, use: (next) => (frame = next) });

  upgradeSteps({
    opened,
    // A skipped session registers its cases too, with no cluster.
    kubectl: (args, options) => cluster.kubectl(args, options),
    namespace: ACTIONS_NAMESPACE,
    named: (writes) => named.push(...writes),
  });

  topologyScalingSteps({
    opened,
    kubectl: (args, options) => cluster.kubectl(args, options),
    namespace: ACTIONS_NAMESPACE,
    named: (writes) => named.push(...writes),
  });

  restartTopologySteps({
    opened,
    kubectl: (args, options) => cluster.kubectl(args, options),
    namespace: ACTIONS_NAMESPACE,
    named: (writes) => named.push(...writes),
  });

  creationSteps({
    session: () => opened().session,
    frame: () => opened().frame,
    recorder: () => opened().recorder,
    cluster: () => cluster,
    named: (requests) => void named.push(...requests),
  });

  it("sends no request that is no GET but those that the steps name, reads no Secret, and asks for nothing at v1beta1 and for no subresource scale (Safety)", async () => {
    const { session, recorder } = opened();
    const requests = requestsBetween(recorder.requests(), from);
    const writes = namedWrites(requests);
    const problems = [
      ["read a Secret", secretRequests(requests)],
      ["asked for a kind of Cluster API at v1beta1", v1beta1Requests(requests)],
      ["asked for a subresource scale", scaleRequests(requests)],
    ] as const;

    console.log(`the check of Safety read ${requests.length} requests, ${writes.length} of them no GET`);
    console.log(writes.map((each) => `${each.method} ${each.path}${each.query}`).join("\n"));
    expect(named.length, "the requests that the steps named").toBeGreaterThan(0);
    expect(writes).toEqual(named);
    expect(
      problems.flatMap(([what, found]) => (found.length === 0 ? [] : [`The frame ${what}:\n${requestLines(found)}`])),
    ).toEqual([]);
    expect(await session.newErrors()).toEqual([]);
  });
});
