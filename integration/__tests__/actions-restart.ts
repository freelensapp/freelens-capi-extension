/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the restart of a rollout (SPEC-0020, "In Freelens, on the definitions" and "With the real project"), which
// the sessions `actions`, the restricted one and `actions-real` call in one line each (SPEC-0018, "Tests"). At the end of
// each step the requests of the frame that are no GET are exactly those that it names, whole, and `kubectl` reads the
// object back.
//
// On the definitions no controller runs, so a step proves the request and what the views say of it, and a count stays at
// 0. The API server gives every object of a set its creation at the apply, so a date of now follows the creation of every
// Machine and of every MachineSet. Each step that writes with `kubectl` puts back what it wrote.
//
// On the real project the development provider makes each Machine a container of the machine that runs the session, so
// an instance that comes or goes changes its network interfaces, and Chromium then aborts the watches of the frame: the
// two steps leave those watches alone out of the errors (`expectNetworkChange`), and log how many.

import { expect, it } from "vitest";
import { namedWrites } from "./actions-objects";
import {
  ACTION_CANCEL,
  ACTION_CONFIRM,
  ACTION_NAME,
  ACTION_USE,
  cancel,
  closeNotifications,
  confirm,
  confirmationOf,
  notificationsOf,
  stateOf,
  untilClosed,
  untilState,
} from "./actions-page";
import {
  annotationPatches,
  availableFloor,
  conditionStatusOf,
  countProblems,
  createdSinceOf,
  DATE_POLICY,
  DATE_POLICY_WORDS,
  dateOf,
  datePolicyObjects,
  dateProblems,
  datesSent,
  dateWriterOf,
  moveClock,
  otherChanges,
  RESTART_NAMES,
  restartedPath,
  restartLeft,
  restartPatch,
  restartReview,
  versionedOf,
} from "./actions-restart-checks";
import {
  CONTROL_PLANE_LIST,
  controlPlaneAddressOf,
  controlPlaneDetailsOf,
  openControlPlanesPage,
} from "./control-planes-page";
import { untilQuiet } from "./extension-helpers";
import {
  MACHINE_DEPLOYMENT_LIST,
  openMachineDeploymentsPage,
  readReplicaStatus,
  replicaDetailsOf,
} from "./machine-deployments-page";
import { requestsBetween } from "./request-checks";
import { detailsOf, openTree, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { ReadNotification } from "./actions-page";
import type { RestartedTarget } from "./actions-restart-checks";
import type { AppSession, SentRequest } from "./extension-helpers";

/** What a step takes of the answers to a write that are no success, which the errors of the session leave out. */
interface WriteAnswers {
  expectWriteAnswers(
    expected: readonly {
      readonly frameHost: string;
      readonly method: "PATCH";
      readonly path: string;
      readonly status: string;
    }[],
  ): () => void;
  writeAnswersLeftOut(): string[];
}

/** A request of the frame that a step holds on its way. */
interface HeldRequest {
  arrived(): Promise<void>;
  letGo(): Promise<void>;
  end(): Promise<void>;
}

/** What a session gives its steps, once the application and the frame of the cluster are open. */
export interface RestartSession {
  readonly session: AppSession & WriteAnswers;
  readonly frame: Frame;
  /** The requests of the window since the session started, each that is no GET with its body. */
  readonly recorder: { requests(): (SentRequest & { readonly body?: string })[] };
  /** `kubectl` on the cluster of the frame, as the scripts reach it. */
  readonly kubectl: (args: string[], options?: { readonly input?: string }) => string;
  /** Holds the next request of the frame of a method at a path of the API of the cluster, before it leaves. */
  readonly hold: (request: {
    readonly method: string;
    readonly path: string;
    readonly at: "sent";
  }) => Promise<HeldRequest>;
  /** Takes the requests that a step named, in their order, for the check of "Safety" of the session. */
  readonly named: (writes: readonly NamedWrite[]) => void;
}

export type OpenedCluster = () => RestartSession;

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CORE = "cluster.x-k8s.io";
/** The button of the row Rollout after, on or off. */
const BUTTON = "capi-restart-rollout";

// How far ahead a step moves the clock of the frame (D1).
const AHEAD = 10 * 60 * 1000;

// The words of the views, written by hand and never taken from those of the code under test.
const LABEL = "Restart rollout";
const NOT_UNDONE = "Once begun it cannot be taken back, and what is only on the disks of the old Machines is lost.";
const PAUSED =
  "It is paused, by itself or with its Cluster. End the pause first: a restart asked now would start by itself then.";
const ROLLOUTS_PAUSED = "Its rollouts are paused. Resume them first: a restart asked now would start by itself then.";
const NO_MACHINE = "There is no Machine to replace.";
const CLUSTER_NOT_READ = "Its Cluster was not read, so who sets this date is not known.";
const ONE_MEMBER =
  "The control plane has one member, and it is replaced: a second Machine is added, then the first is deleted.";
const NOT_SET_BY_TOPOLOGY = "The topology of the Cluster does not set this date, and does not put it back.";
const CHANGED = /^This date changed while you were here: it is now .*\d.*, so a restart may be on already\.$/;
export const replacedByNew = (machines: number) =>
  `All ${machines} Machines are replaced by new ones made from its spec of now. An old one goes only when a new one is available, with 1 more Machine at most meanwhile.`;
export const wroteLast = (manager: string) => `${manager} wrote this date last, and can write it again.`;
export const asked = (machines: number, { kind, name }: RestartedTarget) => [
  {
    status: "ok",
    text: `Asked to replace the ${machines} Machine${machines === 1 ? "" : "s"} of ${kind} ${name}. Its details show how far it is.`,
  },
];

// The cluster

export function read({ kubectl }: Pick<RestartSession, "kubectl">, target: RestartedTarget): KubeObject {
  return JSON.parse(
    kubectl([
      ...["get", versionedOf(target), target.name, "--namespace", target.namespace],
      ...["--show-managed-fields", "--output", "json"],
    ]),
  ) as KubeObject;
}

function patch(
  { kubectl }: RestartSession,
  { kind, namespace, name }: { readonly kind: string; readonly namespace: string; readonly name: string },
  spec: Record<string, unknown>,
  ...args: string[]
): void {
  kubectl([
    ...["patch", kind, name, "--namespace", namespace, "--type", "merge", "--patch", JSON.stringify({ spec })],
    ...args,
  ]);
}

function setDate(cluster: RestartSession, target: RestartedTarget, after: string | null, ...args: string[]): void {
  patch(cluster, { ...target, kind: versionedOf(target) }, { rollout: { after } }, ...args);
}

// The parts of the spec that a step wrote with `kubectl`, as they were.
function putBack(cluster: RestartSession, target: RestartedTarget, before: KubeObject): void {
  const { replicas, rollout } = before.spec as { replicas: number; rollout?: { strategy?: unknown } };

  patch(
    cluster,
    { ...target, kind: versionedOf(target) },
    { replicas, rollout: { after: dateOf(before), strategy: rollout?.strategy ?? null } },
  );
}

// The views

/** The details of an object over the page of its kind, by their address. */
export async function onItsPage(frame: Frame, target: RestartedTarget): Promise<Locator> {
  if (target.kind === "KubeadmControlPlane") {
    await openControlPlanesPage(frame, { details: controlPlaneAddressOf(target) });
    return controlPlaneDetailsOf(frame, target);
  }
  await openMachineDeploymentsPage(frame, { details: `${target.namespace}/${target.name}` });
  return replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, target.name);
}

/** The words of the row Rollout after, without its button; the instant is in the time zone of the frame. */
export async function rowOf(view: Locator, { kind }: Pick<RestartedTarget, "kind">): Promise<string> {
  const { cellTestId } = kind === "MachineDeployment" ? MACHINE_DEPLOYMENT_LIST : CONTROL_PLANE_LIST;

  return textOf(view.getByTestId(`${cellTestId}-rollout-after-value`));
}

export async function textOf(element: Locator): Promise<string> {
  return ((await element.textContent(viewTimeout)) ?? "").replace(/\s+/g, " ").trim();
}

export async function untilRow(view: Locator, target: RestartedTarget, words: string | RegExp): Promise<void> {
  await expect
    .poll(() => rowOf(view, target), { ...viewTimeout, message: `the row Rollout after of ${target.name}` })
    .toMatch(typeof words === "string" ? new RegExp(`^${words}$`) : words);
}

// A date ends with a digit, or with the letter Z where the clock of the machine is that of UTC.
const createdSince = (count: number, desired: number) =>
  new RegExp(`[\\dZ], passed: ${count} of ${desired} Machines? created since$`);

/** Why the button of a view is off, undefined for one that is on (SPEC-0020, P4). */
export async function whyRestartIsOff(view: Locator): Promise<string | undefined> {
  return view.getByTestId(BUTTON).evaluate(
    (button) => {
      if (button.getAttribute("aria-disabled") !== "true") return undefined;
      return document.getElementById(button.getAttribute("aria-describedby") ?? "")?.textContent ?? "";
    },
    undefined,
    viewTimeout,
  );
}

export async function untilOff(view: Locator, words: string | RegExp): Promise<void> {
  await expect
    .poll(() => whyRestartIsOff(view), { ...viewTimeout, message: "why the button is off" })
    .toEqual(typeof words === "string" ? words : expect.stringMatching(words));
}

// The confirmation

export async function openRestart(frame: Frame, view: Locator, { kind, name }: RestartedTarget): Promise<Locator> {
  const dialog = confirmationOf(frame);

  await until(`the button of ${name} to be on`, async () => (await whyRestartIsOff(view)) === undefined);
  await view.getByTestId(BUTTON).click(viewTimeout);
  await dialog.waitFor(viewTimeout);
  expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`Restart the rollout of ${kind} ${name}`);
  return dialog;
}

export async function expectSaid(dialog: Locator, words: readonly string[]): Promise<void> {
  const said = await textOf(dialog);

  for (const each of words) expect(said).toContain(each);
}

export const gone = untilClosed;

// One wrong letter keeps the button off, also under Enter; the confirmation then waits with that name.
export async function typeWrong(dialog: Locator, { name }: RestartedTarget): Promise<void> {
  expect(await untilState(dialog, "name-to-type")).toBe(`Type ${name} to confirm.`);

  const field = dialog.getByTestId(ACTION_NAME);

  await field.fill(`${name.slice(0, -1)}${name.endsWith("x") ? "y" : "x"}`);
  await field.press("Enter");
  expect(await stateOf(dialog)).toBe("name-to-type");
  expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button with one wrong letter").toBe(false);
}

// The notifications

export async function told(frame: Frame, expected: readonly ReadNotification[]): Promise<void> {
  await expect
    .poll(() => notificationsOf(frame), { timeout: 10 * 1000, interval: 100, message: "the notifications" })
    .toEqual(expected);
}

// A step, with every request that is no GET that the frame sends in it, in their order and each whole. `run` gives the
// requests that it must have sent, and reads those sent so far with `sent`; `refused` is the answer to a PATCH that is no
// success.
export async function step(
  cluster: RestartSession,
  run: (sent: () => NamedWrite[]) => Promise<readonly NamedWrite[]>,
  refused: readonly { readonly target: RestartedTarget; readonly status: string }[] = [],
): Promise<void> {
  const { session, frame, recorder, named } = cluster;
  const leftOutBefore = session.writeAnswersLeftOut().length;
  const end = session.expectWriteAnswers(
    refused.map(({ target, status }) => ({
      frameHost: new URL(frame.url()).host,
      method: "PATCH",
      path: restartedPath(target),
      status,
    })),
  );
  const since = Date.now();
  const sent = () => namedWrites(requestsBetween(recorder.requests(), since));

  try {
    const expected = await run(sent);

    await untilQuiet(recorder, since);
    named(expected);
    expect(sent(), "the requests that are no GET").toEqual(expected);
    expect(await session.newErrors()).toEqual([]);
    expect(
      session
        .writeAnswersLeftOut()
        .slice(leftOutBefore)
        .map((each) => each.split(" ")[0]),
      "the answers to a write that are no success",
    ).toEqual(refused.map(({ status }) => status));
    await closeNotifications(frame);
  } finally {
    end();
  }
}

export const uidOf = (object: KubeObject): string => String(object.metadata.uid);

// The requests of a restart that the cluster took: its date is the one that the object has now.
function restarted(cluster: RestartSession, target: RestartedTarget, before: KubeObject): NamedWrite[] {
  const after = read(cluster, target);

  expect(dateProblems(after), `the date of ${target.name}`).toEqual([]);
  expect(otherChanges(before, after), `the rest of the spec of ${target.name}`).toEqual([]);
  return [restartReview(target), restartPatch(target, uidOf(before), dateOf(before), String(dateOf(after)))];
}

/** D1, D3 and D4, and the two names of D2 that the object alone decides, as cases of the session `actions`. */
export function restartSteps(opened: OpenedCluster, namespace: string): void {
  const deployment: RestartedTarget = { kind: "MachineDeployment", namespace, name: RESTART_NAMES.deployment };
  const controlPlane: RestartedTarget = { kind: "KubeadmControlPlane", namespace, name: RESTART_NAMES.controlPlane };
  const inNamespace = (name: string): RestartedTarget => ({ kind: "MachineDeployment", namespace, name });

  // The confirmation opens under the moved clock, so the answer to its question about the permission tells the frame by
  // how much. Once the clock is back the frame knows a difference that is over, until the next confirmation asks: the
  // case after these two opens that of an object with no date, whose button rests on no clock.
  async function tenMinutesAhead(frame: Frame, run: () => Promise<void>): Promise<void> {
    await frame.evaluate(moveClock, AHEAD);
    try {
      expect(Math.abs((await frame.evaluate(() => Date.now())) - Date.now() - AHEAD)).toBeLessThan(60 * 1000);
      await run();
    } finally {
      await frame.evaluate(moveClock, 0);
    }
  }

  it(
    "D1: restarts a MachineDeployment with no date from the row Rollout after of its page, with the clock of the frame 10 minutes ahead: one PATCH with the time of the API server, one notification, and a count that stays at 0 (SPEC-0020, scenario 1; P1 to P3, P5, P7)",
    async () => {
      const cluster = opened();
      const { frame } = cluster;
      const before = read(cluster, deployment);

      expect(dateOf(before), "the date before").toBeNull();
      await tenMinutesAhead(frame, () =>
        step(cluster, async () => {
          const view = await onItsPage(frame, deployment);

          await untilRow(view, deployment, "not set");

          const dialog = await openRestart(frame, view, deployment);

          await untilState(dialog, "ready");
          await expectSaid(dialog, [
            `PATCH MachineDeployment ${namespace}/${deployment.name}`,
            "spec.rollout.after: not set -> now",
            replacedByNew(2),
            NOT_UNDONE,
          ]);
          expect(await textOf(dialog), "the clock of the computer, when the cluster gave its time").not.toContain(
            "by the clock of this computer",
          );
          expect(await dialog.getByTestId(ACTION_NAME).count(), "the field of the name").toBe(0);
          await confirm(dialog, LABEL);
          await gone(dialog);
          await told(frame, asked(2, deployment));
          await untilRow(view, deployment, createdSince(0, 2));
          // No controller runs, so the count is the same once the frame is quiet.
          await untilQuiet(cluster.recorder, Date.now());
          await untilRow(view, deployment, createdSince(0, 2));
          return restarted(cluster, deployment, before);
        }),
      );
    },
    stepTimeout,
  );

  it(
    "D1: restarts it again from its node in the tree by the keyboard alone, from the date that it has, and the focus comes back to the button (SPEC-0020, scenario 1; P1 to P3)",
    async () => {
      const cluster = opened();
      const { session, frame } = cluster;
      const { keyboard } = session.window;
      const before = read(cluster, deployment);
      const held = () => frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");
      const tabTo = async (testId: string) => {
        for (let presses = 0; (await held()) !== testId; presses++) {
          if (presses === 200) throw new Error(`200 presses of Tab did not reach ${testId}`);
          await keyboard.press("Tab");
        }
      };

      expect(dateOf(before), "the date that the case before left").not.toBeNull();
      await tenMinutesAhead(frame, () =>
        step(cluster, async () => {
          await openTree(frame, namespace, RESTART_NAMES.cluster, {
            details: `${CORE}/MachineDeployment/${deployment.name}`,
          });
          await until(
            `the details of the node of ${deployment.name}`,
            async () => (await titleOf(detailsOf(frame))) === `MachineDeployment: ${deployment.name}`,
          );

          const view = detailsOf(frame);
          const dialog = confirmationOf(frame);

          await untilRow(view, deployment, createdSince(0, 2));
          // The frame has the focus of the window from the title of the drawer; every step after it is a key.
          await view.locator(".drawer-title-text").click(viewTimeout);
          await tabTo(BUTTON);
          await keyboard.press("Enter");
          await dialog.waitFor(viewTimeout);
          await until("Cancel to hold the focus", async () => (await held()) === ACTION_CANCEL);
          await untilState(dialog, "ready");
          expect(await textOf(dialog)).toMatch(/spec\.rollout\.after: .*\d.* -> now/);
          await tabTo(ACTION_CONFIRM);
          await keyboard.press("Enter");
          await gone(dialog);
          await told(frame, asked(2, deployment));
          await until("the button to hold the focus again", async () => (await held()) === BUTTON);
          await untilRow(view, deployment, createdSince(0, 2));
          expect(dateOf(read(cluster, deployment)), "the second date").not.toBe(dateOf(before));
          return restarted(cluster, deployment, before);
        }),
      );
    },
    stepTimeout,
  );

  it(
    "D2: asks for the name of a control plane of one, stays off with one letter wrong, and writes with the name (SPEC-0020, scenario 3; P2, P5, P6)",
    async () => {
      const cluster = opened();
      const { frame } = cluster;
      const before = read(cluster, controlPlane);

      expect(before.spec?.replicas).toBe(1);
      await step(cluster, async () => {
        const view = await onItsPage(frame, controlPlane);
        const dialog = await openRestart(frame, view, controlPlane);

        await typeWrong(dialog, controlPlane);
        await expectSaid(dialog, [ONE_MEMBER, NOT_UNDONE]);
        expect(dateOf(read(cluster, controlPlane)), "the date with one wrong letter").toBe(dateOf(before));

        await dialog.getByTestId(ACTION_NAME).fill(controlPlane.name);
        await confirm(dialog, LABEL);
        await gone(dialog);
        await told(frame, asked(1, controlPlane));
        await untilRow(view, controlPlane, createdSince(0, 1));
        return restarted(cluster, controlPlane, before);
      });
    },
    stepTimeout,
  );

  it(
    "D2: asks for the name of a MachineDeployment of 1 replica with no surge, whose Machines can all go before a new one is available, and writes nothing with one letter wrong (SPEC-0020, P5, P6)",
    async () => {
      const cluster = opened();
      const { frame } = cluster;
      const before = read(cluster, deployment);

      try {
        patch(
          cluster,
          { ...deployment, kind: versionedOf(deployment) },
          { replicas: 1, rollout: { strategy: { rollingUpdate: { maxSurge: 0, maxUnavailable: 1 } } } },
        );
        await step(cluster, async () => {
          const view = await onItsPage(frame, deployment);

          await untilRow(view, deployment, createdSince(0, 1));

          const dialog = await openRestart(frame, view, deployment);

          await typeWrong(dialog, deployment);
          // It keeps its 2 Machines, since no controller runs.
          await expectSaid(dialog, [
            "All 2 Machines can go before a new one is available: for a while there may be no Node of this MachineDeployment, and its workloads have nowhere to run.",
          ]);
          await cancel(dialog);
          expect(dateOf(read(cluster, deployment)), "the date with one wrong letter").toBe(dateOf(before));
          return [restartReview(deployment)];
        });
      } finally {
        putBack(cluster, deployment, before);
      }
    },
    stepTimeout,
  );

  it(
    "D3: the button is off and says why on the MachineDeployment of a paused Cluster, on one whose rollouts are paused, with a date ahead and with 0 replicas, and nothing is sent (SPEC-0020, scenario 5; P4)",
    async () => {
      const cluster = opened();
      const { frame } = cluster;
      const before = read(cluster, deployment);

      try {
        await step(cluster, async () => {
          const paused = await onItsPage(frame, inNamespace(RESTART_NAMES.paused));

          await untilOff(paused, PAUSED);
          // Playwright waits for a button that says it is off, so the click goes without that wait.
          await paused.getByTestId(BUTTON).click({ force: true, ...viewTimeout });
          expect(await confirmationOf(frame).count(), "the confirmation of a button that is off").toBe(0);

          await untilOff(await onItsPage(frame, inNamespace(RESTART_NAMES.rolloutsPaused)), ROLLOUTS_PAUSED);

          const view = await onItsPage(frame, deployment);

          await until("the button to be on", async () => (await whyRestartIsOff(view)) === undefined);
          setDate(cluster, deployment, "2099-01-01T00:00:00Z");
          await untilOff(view, /^A rollout is already set to start at .*\d.*\.$/);
          expect(await rowOf(view, deployment), "the row of a date ahead").not.toContain("passed");
          setDate(cluster, deployment, dateOf(before));
          patch(cluster, { ...deployment, kind: versionedOf(deployment) }, { replicas: 0 });
          await untilOff(view, NO_MACHINE);
          return [];
        });
      } finally {
        putBack(cluster, deployment, before);
      }
    },
    stepTimeout,
  );

  it(
    "D3: a Cluster that is paused while the confirmation is open turns its button off, and its end turns it on again (SPEC-0020, P4)",
    async () => {
      const cluster = opened();
      const { frame } = cluster;
      const before = read(cluster, deployment);
      const owner = { kind: `clusters.v1beta2.${CORE}`, namespace, name: RESTART_NAMES.cluster };

      try {
        await step(cluster, async () => {
          const dialog = await openRestart(frame, await onItsPage(frame, deployment), deployment);

          await untilState(dialog, "ready");
          patch(cluster, owner, { paused: true });
          expect(await untilState(dialog, "input-refused")).toBe(PAUSED);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          patch(cluster, owner, { paused: null });
          await untilState(dialog, "ready");
          await cancel(dialog);
          return [restartReview(deployment)];
        });
      } finally {
        patch(cluster, owner, { paused: null });
      }
      expect(dateOf(read(cluster, deployment))).toBe(dateOf(before));
    },
    stepTimeout,
  );

  it(
    "D4: a date that somebody writes while the confirmation is open turns its button off and is said; Go on takes it, and the restart writes over it (SPEC-0020, scenario 6; P8)",
    async () => {
      const cluster = opened();
      const { frame } = cluster;

      await step(cluster, async () => {
        const view = await onItsPage(frame, deployment);
        const dialog = await openRestart(frame, view, deployment);

        await untilState(dialog, "ready");
        setDate(cluster, deployment, "2026-01-02T03:04:05Z", "--field-manager", "another-tool");

        const between = read(cluster, deployment);

        expect(await untilState(dialog, "changed")).toMatch(CHANGED);
        expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);

        const use = dialog.getByTestId(ACTION_USE);

        expect(await textOf(use)).toBe("Go on");
        await use.click(viewTimeout);
        await untilState(dialog, "ready");
        await expectSaid(dialog, ["Who else writes this date", wroteLast("another-tool"), replacedByNew(2)]);
        await confirm(dialog, LABEL);
        await gone(dialog);
        await told(frame, asked(2, deployment));
        await untilRow(view, deployment, createdSince(0, 2));
        return restarted(cluster, deployment, between);
      });
    },
    stepTimeout,
  );

  it(
    "D4: writes nothing over a date that somebody writes while the request is on its way, and says that one (SPEC-0020, scenario 6; P8, P9)",
    async () => {
      const cluster = opened();
      const { frame, hold } = cluster;
      const before = read(cluster, deployment);
      const other = "2026-01-03T03:04:05Z";

      await step(
        cluster,
        async (sent) => {
          const dialog = await openRestart(frame, await onItsPage(frame, deployment), deployment);
          const held = await hold({ method: "PATCH", path: restartedPath(deployment), at: "sent" });

          try {
            await confirm(dialog, LABEL);
            await held.arrived();
            expect(await stateOf(dialog)).toBe("sending");
            setDate(cluster, deployment, other, "--field-manager", "another-tool");
            await held.letGo();
            expect(await untilState(dialog, "changed")).toMatch(CHANGED);
          } finally {
            await held.end();
          }
          expect(await notificationsOf(frame), "the notifications of a write that did not pass").toEqual([]);
          await cancel(dialog);

          const after = read(cluster, deployment);

          expect(dateOf(after)).toBe(other);
          expect(otherChanges(before, after)).toEqual([]);
          return [
            restartReview(deployment),
            // The date that nobody has: the one of the request itself.
            restartPatch(deployment, uidOf(before), dateOf(before), datesSent(sent())[0]),
          ];
        },
        [{ target: deployment, status: "422" }],
      );
    },
    stepTimeout,
  );

  it(
    "D4: shows the sentence of a policy that refuses the date, with no notification and the date as it was (SPEC-0020, scenario 7; P9)",
    async () => {
      const cluster = opened();
      const { frame, kubectl } = cluster;
      const before = read(cluster, deployment);
      const removePolicy = () => {
        for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
          kubectl(["delete", `${kind}.admissionregistration.k8s.io`, DATE_POLICY, "--ignore-not-found"]);
        }
      };

      // What a run that was killed left goes first.
      removePolicy();
      try {
        kubectl(["create", "--filename", "-"], {
          input: JSON.stringify({ apiVersion: "v1", kind: "List", items: datePolicyObjects(namespace) }),
        });
        // The API server takes a policy up some seconds after its creation: a dry run of `kubectl` says when.
        await until("the policy to refuse a dry run", async () => {
          try {
            setDate(cluster, deployment, "2026-01-04T03:04:05Z", "--dry-run=server");
            return false;
          } catch (error) {
            return String(error).includes(DATE_POLICY_WORDS);
          }
        });
        await step(
          cluster,
          async (sent) => {
            const dialog = await openRestart(frame, await onItsPage(frame, deployment), deployment);

            await confirm(dialog, LABEL);

            const said = await untilState(dialog, "refused");

            expect(said).toContain("The API server refused this. Nothing was written.");
            expect(said).toContain(DATE_POLICY_WORDS);
            expect(await notificationsOf(frame), "the notifications of a refusal").toEqual([]);
            await cancel(dialog);
            expect(dateOf(read(cluster, deployment))).toBe(dateOf(before));
            return [
              restartReview(deployment),
              restartPatch(deployment, uidOf(before), dateOf(before), datesSent(sent())[0]),
            ];
          },
          [{ target: deployment, status: "422" }],
        );
      } finally {
        removePolicy();
      }
    },
    stepTimeout,
  );
}

/**
 * D5, inside a case of the restricted session, whose access it needs: an identity that reads everything and may patch
 * nothing. The confirmation says so before a request, its button stays off, and no PATCH is sent (scenario 7; P10).
 */
export async function restartWithoutPermission(
  cluster: Pick<RestartSession, "frame" | "recorder" | "kubectl">,
  target: RestartedTarget,
): Promise<void> {
  const { frame, recorder } = cluster;
  const before = read(cluster, target);
  const view = await onItsPage(frame, target);
  const since = Date.now();
  const dialog = await openRestart(frame, view, target);

  expect(await untilState(dialog, "not-allowed")).toBe(
    `Your account may not patch ${target.kind.toLowerCase()}s in the namespace ${target.namespace}.`,
  );
  expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may not patch").toBe(false);
  await cancel(dialog);
  await untilQuiet(recorder, since);
  expect(namedWrites(requestsBetween(recorder.requests(), since))).toEqual([restartReview(target)]);
  expect(read(cluster, target).metadata.resourceVersion, "the version of the object").toBe(
    before.metadata.resourceVersion,
  );
}

/** The button of a view that could not read the Cluster of its object, which is off and says so (SPEC-0020, P4). */
export async function expectRestartOffWithNoCluster(view: Locator): Promise<void> {
  await untilOff(view, CLUSTER_NOT_READ);
}

// The workload cluster of the real project, in the namespace where `pnpm e2e:cluster:up` makes it, and its objects.
const REAL_NAMESPACE = "default";
const REAL_CLUSTER = "freelens-capi-md";
const OF_TOPOLOGY = `cluster.x-k8s.io/cluster-name=${REAL_CLUSTER},topology.cluster.x-k8s.io/owned`;
const DEPLOYMENT_NAME = "cluster.x-k8s.io/deployment-name";
const TOPOLOGY_ENTRY = "topology.cluster.x-k8s.io/deployment-name";
const ANNOTATION = "freelens-capi-actions-restart";

// How long a restart may take to its end: about 80 s for either, with 47 s to the first new Machine that works.
const POOL_MILLISECONDS = 5 * 60 * 1000;
const MEMBER_MILLISECONDS = 10 * 60 * 1000;
// The project at rest before a restart, after what a session before this one did, and the topology that writes again.
const REST_MILLISECONDS = 5 * 60 * 1000;

/** R1, then R3, as cases of the session `actions-real`. */
export function realRestartSteps(opened: OpenedCluster): void {
  const list = (kind: string, selector: string): KubeObject[] =>
    (
      JSON.parse(
        opened().kubectl([
          ...["get", kind, "--namespace", REAL_NAMESPACE, "--selector", selector],
          ...["--show-managed-fields", "--output", "json"],
        ]),
      ) as { items: KubeObject[] }
    ).items;

  // The one object of a kind that the topology of the Cluster owns: the session has others of its own there.
  function targetOf(kind: RestartedTarget["kind"]): RestartedTarget {
    const found = list(versionedOf({ kind }), OF_TOPOLOGY);

    if (found.length !== 1) throw new Error(`The topology of ${REAL_CLUSTER} owns ${found.length} ${kind}s, not one`);
    return { kind, namespace: REAL_NAMESPACE, name: found[0].metadata.name };
  }

  const machinesOf = ({ kind, name }: RestartedTarget): KubeObject[] =>
    list(
      `machines.v1beta2.${CORE}`,
      kind === "MachineDeployment"
        ? `${DEPLOYMENT_NAME}=${name}`
        : `cluster.x-k8s.io/cluster-name=${REAL_CLUSTER},cluster.x-k8s.io/control-plane`,
    );
  const cluster = (): KubeObject =>
    JSON.parse(
      opened().kubectl([
        ...["get", `clusters.v1beta2.${CORE}`, REAL_CLUSTER, "--namespace", REAL_NAMESPACE, "--output", "json"],
      ]),
    ) as KubeObject;

  // A restart from the view to its end, followed with the view open and no reload: every Machine is another one, the row
  // counts them up to all, and Rolling out is gone. `each` reads the object and its Machines every second. The row says
  // the date of before, with its count, until the watch brings the new one: those words are left out.
  async function followed(
    target: RestartedTarget,
    words: readonly string[],
    typed: boolean,
    limit: number,
    each: (object: KubeObject, machines: readonly KubeObject[]) => void,
  ): Promise<void> {
    const session = opened();
    const { frame, recorder, named } = session;

    await expect
      .poll(() => restartLeft(read(session, target), machinesOf(target), []), {
        timeout: REST_MILLISECONDS,
        interval: 2000,
        message: `${target.name} at rest before the restart`,
      })
      .toEqual([]);

    const before = read(session, target);
    const old = machinesOf(target).map(uidOf);
    const writer = dateWriterOf(before);
    const view = await onItsPage(frame, target);
    const rowBefore = await rowOf(view, target);
    const since = Date.now();
    const dialog = await openRestart(frame, view, target);

    // Somebody else may have restarted it before, as another session does with clusterctl: the confirmation names it.
    await expectSaid(dialog, [
      ...words,
      NOT_SET_BY_TOPOLOGY,
      ...(writer === undefined || writer.manager === "Freelens" ? [] : [wroteLast(writer.manager)]),
    ]);
    if (typed) {
      await typeWrong(dialog, target);
      await dialog.getByTestId(ACTION_NAME).fill(target.name);
    }
    await confirm(dialog, LABEL);
    await gone(dialog);
    await told(frame, asked(old.length, target));

    const sentAt = Date.now();
    const writes = restarted(session, target, before);

    named(writes);
    expect(namedWrites(requestsBetween(recorder.requests(), since))).toEqual(writes);
    await closeNotifications(frame);

    const counts: number[] = [];
    let left: string[] = [];

    for (;;) {
      const object = read(session, target);
      const machines = machinesOf(target);
      const row = await rowOf(view, target);
      const count = row === rowBefore ? undefined : createdSinceOf(row);
      const { activities } = await readReplicaStatus(view);

      each(object, machines);
      if (count !== undefined && count !== counts.at(-1)) {
        counts.push(count);
        console.log(`measured: ${count} new Machines in the row ${((Date.now() - sentAt) / 1000).toFixed(1)} s after`);
      }
      left = [
        ...restartLeft(object, machines, old),
        ...(count === old.length ? [] : [`the row says "${row}"`]),
        ...(activities.includes("Rolling out") ? ["the view says Rolling out"] : []),
      ];
      if (left.length === 0) break;
      if (Date.now() - sentAt > limit) {
        throw new Error(`The restart of ${target.name} did not end within ${limit / 1000} s: ${left.join("; ")}`);
      }
      await new Promise((resolve) => setTimeout(resolve, 1000));
    }
    console.log(
      `measured: the restart of ${target.kind} ${target.name} over in kubectl and in the view ${((Date.now() - sentAt) / 1000).toFixed(1)} s after the request`,
    );
    expect(countProblems(counts, old.length), "the count of the row").toEqual([]);
    expect(otherChanges(before, read(session, target)), "the rest of the spec, at the end").toEqual([]);
  }

  async function withNetworkChanges(run: () => Promise<void>): Promise<void> {
    const { session, frame } = opened();
    const leftOutBefore = session.networkChangesLeftOut().length;
    const end = session.expectNetworkChange(new URL(frame.url()).host);

    try {
      await run();
    } finally {
      end();
      console.log(
        `measured: ${session.networkChangesLeftOut().length - leftOutBefore} watches of the frame that a change of the network of the machine aborted, left out of the errors`,
      );
    }
    expect(await session.newErrors()).toEqual([]);
  }

  it(
    "R1: restarts the MachineDeployment of a topology that sets no date: a new MachineSet, every Machine another one, the count of the row up to all and never back, never fewer Machines available than its strategy allows, and the date still there after the topology wrote the object again (SPEC-0020, P2, P7)",
    async () => {
      const target = targetOf("MachineDeployment");
      const setsOf = () => list(`machinesets.v1beta2.${CORE}`, `${DEPLOYMENT_NAME}=${target.name}`).map(uidOf);
      const sets = setsOf();
      const before = read(opened(), target);
      const floor = availableFloor(before);
      const available: number[] = [];

      await withNetworkChanges(async () => {
        await followed(target, [replacedByNew(Number(before.spec?.replicas))], false, POOL_MILLISECONDS, (object) => {
          available.push(Number(object.status?.availableReplicas ?? 0));
        });
        console.log(`measured: ${Math.min(...available)} Machines available at the fewest, ${floor} allowed`);
        expect(Math.min(...available), "the fewest Machines available").toBeGreaterThanOrEqual(floor);
        expect(
          setsOf().filter((uid) => !sets.includes(uid)),
          "the new MachineSets",
        ).toHaveLength(1);

        // The topology writes the MachineDeployment again, twice, and the date stays.
        const after = read(opened(), target);
        const entry = String(after.metadata.labels?.[TOPOLOGY_ENTRY]);
        const patches = annotationPatches(cluster(), entry, ANNOTATION);
        const annotated = () => read(opened(), target).metadata.annotations?.[ANNOTATION];
        const write = (operations: readonly unknown[]) =>
          opened().kubectl([
            ...["patch", `clusters.v1beta2.${CORE}`, REAL_CLUSTER, "--namespace", REAL_NAMESPACE],
            ...["--type", "json", "--patch", JSON.stringify(operations)],
          ]);

        write(patches.add);
        try {
          await expect.poll(annotated, { timeout: REST_MILLISECONDS, interval: 1000 }).toBe("seen");
        } finally {
          write(patches.undo);
        }
        await expect.poll(annotated, { timeout: REST_MILLISECONDS, interval: 1000 }).toBeUndefined();

        const last = read(opened(), target);

        expect(dateOf(last), "the date once the topology wrote again").toBe(dateOf(after));
        expect(otherChanges(before, last), "the strategy and the rest of the spec").toEqual([]);
      });
    },
    // The project at rest, the restart, the topology twice, and what the view takes around them.
    3 * REST_MILLISECONDS + POOL_MILLISECONDS + 2 * 60 * 1000,
  );

  it(
    "R3: restarts a control plane of one with its name typed: a second Machine, then one with another uid, and the Cluster available at the end (SPEC-0020, scenario 3; P6, P7)",
    async () => {
      const target = targetOf("KubeadmControlPlane");
      let most = 0;

      expect(read(opened(), target).spec?.replicas, "the members of the control plane").toBe(1);
      await withNetworkChanges(async () => {
        // The Cluster can read as not available meanwhile, with its API server answering, so only its end is compared.
        await followed(target, [ONE_MEMBER], true, MEMBER_MILLISECONDS, (_object, machines) => {
          most = Math.max(most, machines.length);
        });
        expect(most, "the Machines of the control plane at the most").toBe(2);
        await expect
          .poll(() => conditionStatusOf(cluster(), "Available"), {
            timeout: REST_MILLISECONDS,
            interval: 2000,
            message: `${REAL_CLUSTER} available after the restart`,
          })
          .toBe("True");
      });
    },
    2 * REST_MILLISECONDS + MEMBER_MILLISECONDS + 2 * 60 * 1000,
  );
}
