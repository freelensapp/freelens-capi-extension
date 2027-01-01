/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of Pause rollouts and Resume rollouts of a MachineDeployment (SPEC-0019, P7), which the session of the actions
// calls on the cluster of the definitions (D4), and the step of the restricted session (D5). Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.
//
// The steps act on two objects of the session itself, which others of its steps scale and read: each case leaves
// `spec.paused` as it found it, also when it failed. No controller and no webhook of the project runs there, so a step
// proves the request, what the views say of it and that nothing else changed; what a paused rollout does and does not is
// measured on the real project (`rollout-pause-real-steps.ts`).

import { beforeAll, describe, expect, it } from "vitest";
import { namedWrites, TOPOLOGY_DEPLOYMENT } from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_NAME,
  ACTION_USE,
  cancel,
  confirmationOf,
  untilClosed,
  untilState,
} from "./actions-page";
import { RESTART_NAMES } from "./actions-restart-checks";
import { selectNamespaces, untilQuiet } from "./extension-helpers";
import { MACHINE_DEPLOYMENT_LIST, openMachineDeploymentsPage, replicaDetailsOf } from "./machine-deployments-page";
import { pauseSteps } from "./pause-steps";
import { requestsBetween } from "./request-checks";
import {
  changedBesideRollouts,
  PAUSE_ROLLOUTS,
  RESUME_ROLLOUTS,
  ROLLOUTS_REMARKS,
  ROLLOUTS_VALUE,
  requestsOfRollouts,
  resumeLineOf,
  reviewOfRollouts,
  rolloutsFieldOf,
  writtenRollouts,
} from "./rollout-pause-checks";
import { detailsOf, openTree, titleOf, until } from "./tree-page";

import type { Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { RestartSession } from "./actions-restart";
import type { RestartedTarget } from "./actions-restart-checks";
import type { PauseVerb } from "./pause-checks";
import type { PauseStepInputs } from "./pause-steps";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CORE = "cluster.x-k8s.io";
const DEPLOYMENTS = `machinedeployments.v1beta2.${CORE}`;
const CLUSTERS = `clusters.v1beta2.${CORE}`;

// The words of the views, written by hand (SPEC-0019, "Where the actions are" and "What the confirmation says").
/** What the confirmation of Pause rollouts always says, and what it says of one that nothing pauses as a whole. */
export const PAUSE_WAITS = "A change of its template waits: no Machine is replaced for it.";
export const REST_GOES_ON =
  "Scaling and deletions go on. Unhealthy Machines are replaced until its template is changed during the pause: from then on none is, until the resume.";
/** The words under a row that says that the rollouts are paused, and the second while no MachineSet is the current one. */
export const STILL_SCALES = "The rollouts stop, and the object still scales.";
export const NONE_REPAIRED = "No unhealthy Machine is replaced until the resume.";
const NOT_ROLLING_OUT = "The rollout stops halfway";
const NOT_ENDING = "The rollout that is on still ends";
const NOT_UPGRADING = "The upgrade of the Cluster waits for it.";
const NOT_PAUSED_ANY_MORE = "Its rollouts are not paused any more.";

const BUTTONS: Readonly<Record<PauseVerb, string>> = { pause: PAUSE_ROLLOUTS, resume: RESUME_ROLLOUTS };
const LABELS: Readonly<Record<PauseVerb, string>> = { pause: "Pause rollouts", resume: "Resume rollouts" };
const TITLES: Readonly<Record<PauseVerb, string>> = {
  pause: "Pause the rollouts of MachineDeployment",
  resume: "Resume the rollouts of MachineDeployment",
};
const OTHER: Readonly<Record<PauseVerb, PauseVerb>> = { pause: "resume", resume: "pause" };

const textOf = async (element: Locator): Promise<string> =>
  ((await element.textContent(viewTimeout)) ?? "").replace(/\s+/g, " ").trim();

/** The steps that the cases on the definitions and that on the real project share. */
export function rolloutPauseSteps(inputs: PauseStepInputs) {
  const { opened, kubectl, namespace, wrote, step, dialog: page } = inputs;
  const { open, untilSays, isOn } = pauseSteps(inputs, wrote);

  function readOf(resource: string, name: string): KubeObject {
    return JSON.parse(kubectl(["get", resource, name, "--namespace", namespace, "--output", "json"])) as KubeObject;
  }

  const read = (name: string): KubeObject => readOf(DEPLOYMENTS, name);

  // Another client writes the field, null to take it away. A field that is as given already is left alone.
  function setField(name: string, paused: boolean | null, ...args: string[]) {
    if (rolloutsFieldOf(read(name)) === paused) return;
    kubectl([
      ...["patch", DEPLOYMENTS, name, "--namespace", namespace, "--type", "merge"],
      ...["--patch", JSON.stringify({ spec: { paused } }), ...args],
    ]);
    wrote(`spec.paused of MachineDeployment ${namespace}/${name}: ${paused}`);
  }

  // The places of the actions

  // The details over the page of the MachineDeployments, by their address.
  async function onItsPage(name: string): Promise<Locator> {
    const { frame } = opened();

    await openMachineDeploymentsPage(frame, { details: `${namespace}/${name}` });
    return replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, name);
  }

  // The details of its node in the tree of its Cluster, by their address.
  async function inTree(name: string): Promise<Locator> {
    const { frame } = opened();

    await openTree(frame, namespace, String(read(name).spec?.clusterName), {
      details: `${CORE}/MachineDeployment/${name}`,
    });
    await until(
      `the details of the node of ${name}`,
      async () => (await titleOf(detailsOf(frame))) === `MachineDeployment: ${name}`,
    );
    return detailsOf(frame);
  }

  // The row Rollouts, whole: its words, those under it, none where there are none, and its one button, which is on.
  async function untilRow(view: Locator, paused: boolean, remarks: readonly string[] = []) {
    const under = view.getByTestId(ROLLOUTS_REMARKS);
    const offers = paused ? RESUME_ROLLOUTS : PAUSE_ROLLOUTS;

    await expect
      .poll(
        async () => ({
          value: (await view.getByTestId(ROLLOUTS_VALUE).allTextContents()).map((each) => each.trim()),
          remarks: (await under.count()) === 0 ? [] : await under.locator("p").allTextContents(),
          pause: await view.getByTestId(PAUSE_ROLLOUTS).count(),
          resume: await view.getByTestId(RESUME_ROLLOUTS).count(),
          off: await view.locator(`[data-testid="${offers}"][aria-disabled="true"]`).count(),
        }),
        { ...viewTimeout, message: "the row Rollouts" },
      )
      .toEqual({
        value: [paused ? "paused by spec.paused" : "not paused"],
        remarks,
        pause: Number(!paused),
        resume: Number(paused),
        off: 0,
      });
  }

  // An action from its button to its end, as one step: its confirmation, its one PATCH, its notification, the focus on the
  // same button, which says the other action now, and the object. Of the rest of the object a controller that runs changes
  // its annotations when the rollouts go on, so that there the spec alone is compared.
  async function act(
    verb: PauseVerb,
    name: string,
    view: Locator,
    lines: readonly (string | RegExp)[],
    { never = [], compared = "object" }: { never?: readonly string[]; compared?: "object" | "spec" } = {},
  ) {
    const { frame } = opened();
    const before = read(name);

    await step(async () => {
      const dialog = await open(view.getByTestId(BUTTONS[verb]));

      expect(await textOf(dialog.getByRole("heading", { level: 2 }))).toBe(`${TITLES[verb]} ${name}`);
      await untilSays(dialog, [
        `PATCH MachineDeployment ${namespace}/${name}`,
        writtenRollouts(verb, before),
        ...lines,
      ]);

      const said = await textOf(dialog);

      expect(
        never.filter((line) => said.includes(line)),
        "the lines that are of another case",
      ).toEqual([]);
      expect(await dialog.getByTestId(ACTION_NAME).count(), "the field of a name").toBe(0);
      await page.confirm(dialog, LABELS[verb]);
      await untilClosed(dialog);
      await expect
        .poll(() => page.notificationsOf(frame), { timeout: 10 * 1000, interval: 100, message: "what was told" })
        .toEqual([{ status: "ok", text: `Asked to ${verb} the rollouts of MachineDeployment ${name}.` }]);
      // Before the notifications are closed, which takes the focus from where it is.
      await until(
        `the focus to be on ${LABELS[OTHER[verb]]}`,
        async () =>
          (await frame.evaluate(() => document.activeElement?.getAttribute("data-testid"))) === BUTTONS[OTHER[verb]],
      );
      return requestsOfRollouts(verb, before);
    });

    const after = read(name);

    // Taken away by a resume, and never left there as `false`.
    expect(rolloutsFieldOf(after), "spec.paused").toBe(verb === "pause" ? true : null);
    expect(
      changedBesideRollouts(before, after).filter((each) => compared === "object" || each.startsWith("spec.")),
      "the rest of the MachineDeployment",
    ).toEqual([]);
  }

  return { readOf, read, setField, onItsPage, inTree, untilRow, open, untilSays, isOn, act };
}

/** Registers the cases of D4 in the `describe` that calls it, over the objects of the session in its own namespace. */
export function rolloutPauseCases(inputs: PauseStepInputs): void {
  const { opened, namespace, step, dialog: page } = inputs;
  const steps = rolloutPauseSteps(inputs);
  const { readOf, read, setField, onItsPage, inTree, untilRow, open, untilSays, isOn, act } = steps;
  const ofTopology = TOPOLOGY_DEPLOYMENT.name;
  const paused = RESTART_NAMES.rolloutsPaused;

  // A case on an object whose field is given first, and is after it as it was before, also when the case failed.
  async function from(name: string, field: boolean | null, run: () => Promise<void>) {
    const was = rolloutsFieldOf(read(name));

    try {
      setField(name, field);
      await run();
    } finally {
      setField(name, was);
    }
  }

  describe("the pause of the rollouts of a MachineDeployment (SPEC-0019, P7)", () => {
    beforeAll(async () => {
      const { frame } = opened();

      await openMachineDeploymentsPage(frame);
      await selectNamespaces(frame, [namespace]);
    }, stepTimeout);

    it(
      "D4: Pause rollouts of a MachineDeployment that a topology owns, from its page: the field alone is written, the row says it and offers Resume rollouts, which has the focus, and its Cluster is not touched (P7)",
      async () => {
        await from(ofTopology, null, async () => {
          const cluster = String(read(ofTopology).spec?.clusterName);
          const version = readOf(CLUSTERS, cluster).metadata.resourceVersion;
          const view = await onItsPage(ofTopology);

          await untilRow(view, false);
          await act("pause", ofTopology, view, [PAUSE_WAITS, REST_GOES_ON], {
            never: [NOT_ROLLING_OUT, NOT_ENDING, NOT_UPGRADING],
          });
          // The session made none of its MachineSets, so that nothing says that none of them is the current one.
          await untilRow(view, true, [STILL_SCALES]);
          expect(readOf(CLUSTERS, cluster).metadata.resourceVersion, "the version of the Cluster").toBe(version);
        });
      },
      stepTimeout,
    );

    it(
      "D4: Resume rollouts of the paused one of rollout-states, from its node in the tree: the confirmation says how many Machines are up to date, or that it is not known, and the field is gone, with no false left (P7)",
      async () => {
        await from(paused, true, async () => {
          const view = await inTree(paused);

          await untilRow(view, true, [STILL_SCALES, NONE_REPAIRED]);
          await act("resume", paused, view, [resumeLineOf(read(paused))], { never: [PAUSE_WAITS] });
          await untilRow(view, false);
        });
      },
      stepTimeout,
    );

    it(
      "D4: names another tool that wrote the field last, and says that nothing is left to do when somebody resumes the rollouts while the confirmation of Resume is open, with nothing sent (P7; SPEC-0018, G3, G4)",
      async () => {
        await from(paused, null, async () => {
          const view = await onItsPage(paused);

          await untilRow(view, false);
          setField(paused, true, "--field-manager", "another-tool");
          await untilRow(view, true, [STILL_SCALES, NONE_REPAIRED]);
          await step(async () => {
            const dialog = await open(view.getByTestId(RESUME_ROLLOUTS));

            await untilSays(dialog, [
              writtenRollouts("resume", read(paused)),
              "another-tool wrote this field last, and can write it again.",
            ]);
            await page.untilState(dialog, "ready");
            setField(paused, null);
            expect(await page.untilState(dialog, "changed")).toContain(NOT_PAUSED_ANY_MORE);
            expect(await dialog.getByTestId(ACTION_USE).count(), "the button that shows it as it is now").toBe(0);
            expect(await isOn(dialog), "the button with nothing left to do").toBe(false);
            await page.cancel(dialog);
            return [reviewOfRollouts(read(paused))];
          });
          await untilRow(view, false);
        });
      },
      stepTimeout,
    );
  });
}

/**
 * D5, inside a case of the restricted session, whose access it needs: an identity that reads everything and may patch
 * nothing, over the details of the MachineDeployment that are open. The confirmation says so before a request, its button
 * stays off, and no PATCH is sent (scenario 5; P8).
 */
export async function rolloutsWithoutPermission(
  { frame, recorder, kubectl }: Pick<RestartSession, "frame" | "recorder" | "kubectl">,
  { namespace, name }: Omit<RestartedTarget, "kind">,
): Promise<void> {
  const read = () =>
    JSON.parse(kubectl(["get", DEPLOYMENTS, name, "--namespace", namespace, "--output", "json"])) as KubeObject;
  const before = read();
  const view = await replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, name);
  const since = Date.now();
  const dialog = confirmationOf(frame);

  await view.getByTestId(PAUSE_ROLLOUTS).click(viewTimeout);
  await dialog.waitFor(viewTimeout);
  expect(await untilState(dialog, "not-allowed")).toBe(
    `Your account may not patch machinedeployments in the namespace ${namespace}.`,
  );
  expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may not patch").toBe(false);
  await cancel(dialog);
  await untilQuiet(recorder, since);
  expect(namedWrites(requestsBetween(recorder.requests(), since))).toEqual([reviewOfRollouts(before)]);
  expect(read().metadata.resourceVersion, "the version of the MachineDeployment").toBe(before.metadata.resourceVersion);
}
