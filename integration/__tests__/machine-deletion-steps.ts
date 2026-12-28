/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the deletion of a Machine on the cluster of the definitions (SPEC-0021, D1, D2, D5), which the session of
// the actions runs, and the step of the restricted session, each called with what the session has. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.
//
// The steps of the actions make the objects of seven states in a namespace of their own and delete it at their end, with
// the policy of D5, also when a step failed. No controller of the project runs there: a deleted Machine keeps its
// finalizer, so its `deletionTimestamp` is the proof, and a condition changes when a step writes it with `kubectl`. The
// end takes every finalizer off before the namespace goes (`removeObjects`).

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { ACTIONS_NAMESPACE, madeAgain, namedWrites } from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_NAME,
  cancel,
  confirm,
  confirmationOf,
  notificationsOf,
  stateOf,
  untilState,
} from "./actions-page";
import {
  holdRequest,
  hostLists,
  navigateCluster,
  recordRequests,
  selectNamespaces,
  untilQuiet,
} from "./extension-helpers";
import {
  conditionOf,
  DELETION_POLICY,
  DELETION_POLICY_WORDS,
  deletionOf,
  deletionPolicyObjects,
  deletionReviewOf,
  isDeleting,
  linesNotSaid,
  MACHINE_DELETE,
  MACHINE_STATES,
  MACHINES,
  MACHINES_NAMESPACE,
  machinePathOf,
  machineStepObjects,
  oneLetterWrong,
  STAGE_HELD,
  STEP_CLUSTERS,
  STEP_MACHINES,
  withCondition,
} from "./machine-deletion-checks";
import { machineDetailsOf, machineDrawer, openMachinesPage, sectionTestId } from "./machines-page";
import { requestsBetween } from "./request-checks";
import { detailsOf, openTree, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { AppSession } from "./extension-helpers";

/** What a session gives its steps: the application, the frame of its cluster, and `kubectl` on it. */
export interface MachineStepInputs {
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  readonly kubectl: (args: string[], options?: { readonly input?: string }) => string;
  /**
   * One step of the session, which checks that the requests that are no GET are those that `run` gives, and its answers
   * that are no success those of `answers`.
   */
  readonly step: (
    run: () => Promise<readonly NamedWrite[]>,
    answers?: readonly { readonly method: "DELETE"; readonly path: string; readonly status: string }[],
  ) => Promise<void>;
}

/** What the session of the actions gives beside it: the cluster of the scripts, where the steps make their namespace. */
export interface MachineCaseInputs extends MachineStepInputs {
  readonly cluster: DefinitionsSession;
}

/** What the restricted session gives: a Machine that its identity reads and may not delete. */
export interface RestrictedMachineInputs extends Omit<MachineStepInputs, "step"> {
  readonly namespace: string;
  readonly name: string;
  /** Gives the identity the access of the case, in a frame that has it. */
  readonly ready: () => Promise<unknown>;
  /** Leaves the page of the Machines with nothing on its way. */
  readonly settled: (page: Locator) => Promise<void>;
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CORE = "cluster.x-k8s.io";

// The words of the views, written by hand (SPEC-0021, "When an action is off", "What the confirmations say").
export const OFF_DELETING = "It is already being deleted.";
export const OFF_LAST =
  "It is the last control plane Machine: the workload cluster would be lost with it. To remove the cluster, delete the Cluster.";
export const offAnotherGoing = (name: string) =>
  `${name}, of the same control plane, is being deleted. Wait until it is replaced: one at a time.`;
const offEtcd = (healthy: number, members: number, needed: number, names: string) =>
  `The deletion would stop halfway, with its Pods already moved: etcd, the database of the control plane, would have ${healthy} healthy of ${members} members, and needs ${needed}. Not healthy: ${names}.`;
const MAY_REFUSE = (name: string) =>
  `Its control plane may refuse to let it go, with its Pods already moved: whether ${name} is healthy is not known.`;
const HELD = (names: string) =>
  `Its control plane holds it: etcd, its database, has 1 healthy of the 2 members that stay, and needs 2. Not healthy: ${names}.`;
const GONE = "The Machine is not there any more.";
export const DRAINED = "Its Pods are moved to other Nodes. Then its Node and its machine go away.";
export const SET_MAKES_ONE = "Once it is gone, its MachineSet makes a new one.";
export const NOT_UNDONE = "A deletion cannot be stopped once it has begun.";
const NO_LIMIT = "Moving the Pods has no limit of time: one that may not be moved holds it.";

const wordsOf = async (element: Locator): Promise<string> =>
  ((await element.textContent()) ?? "").replace(/\s+/g, " ").trim();

/** What the icon Delete offers: on, or off with why, as a reader of the screen is told. */
export function offerOf(icon: Locator): Promise<"on" | string> {
  return icon.evaluate((button) => {
    if (button.getAttribute("aria-disabled") !== "true") return "on";

    const why = button.getAttribute("aria-describedby");

    return (why === null ? null : document.getElementById(why))?.textContent?.trim() ?? "off, and no reason";
  });
}

/** Waits until the icon offers what is expected: its reads end after the Machine shows, and say "Still loading". */
export async function untilOffer(icon: Locator, expected: "on" | string, timeout = viewTimeout.timeout): Promise<void> {
  await expect.poll(() => offerOf(icon), { timeout, message: "what the icon Delete offers" }).toBe(expected);
}

/** The steps that the cases on the definitions, those on the real project and that of the restricted session share. */
export function machineSteps({ opened, kubectl }: Pick<MachineStepInputs, "opened" | "kubectl">, namespace: string) {
  const machineOf = (name: string) => ({ namespace, name });

  function read(name: string): KubeObject {
    return JSON.parse(kubectl(["get", MACHINES, name, "--namespace", namespace, "--output", "json"])) as KubeObject;
  }

  const uidOf = (machine: KubeObject): string => String(machine.metadata.uid);

  // The two requests of an accepted deletion of a Machine as it was read.
  const requestsOf = (machine: KubeObject): NamedWrite[] => [
    deletionReviewOf(machineOf(machine.metadata.name)),
    deletionOf(machineOf(machine.metadata.name), uidOf(machine)),
  ];

  // The places of the icon

  // The details over the page of the Machines, by their address.
  async function onItsPage(name: string): Promise<{ drawer: Locator; view: Locator; icon: Locator }> {
    const { frame } = opened();

    await openMachinesPage(frame, { details: `${namespace}/${name}` });

    const view = await machineDetailsOf(frame, name);
    const drawer = machineDrawer(frame);
    const icon = drawer.getByTestId(MACHINE_DELETE);

    await icon.waitFor(viewTimeout);
    return { drawer, view, icon };
  }

  // The details of its node in the tree of its Cluster, by their address.
  async function inItsTree(
    cluster: string,
    name: string,
  ): Promise<{ tree: Locator; drawer: Locator; view: Locator; icon: Locator }> {
    const { frame } = opened();
    const tree = await openTree(frame, namespace, cluster, { details: `${CORE}/Machine/${name}` });
    const drawer = detailsOf(frame);
    const icon = drawer.getByTestId(MACHINE_DELETE);

    await until(`the details of ${name} in the tree`, async () => (await titleOf(drawer)) === `Machine: ${name}`);
    await icon.waitFor(viewTimeout);
    return { tree, drawer, view: drawer, icon };
  }

  // The confirmation

  async function open(icon: Locator): Promise<Locator> {
    const dialog = confirmationOf(opened().frame);

    await untilOffer(icon, "on");
    await icon.click(viewTimeout);
    await dialog.getByTestId(ACTION_NAME).waitFor(viewTimeout);
    return dialog;
  }

  // Waits until the confirmation says each of these lines: some come with a read that is still on its way.
  async function untilSays(dialog: Locator, lines: readonly string[]) {
    await expect
      .poll(async () => linesNotSaid((await dialog.textContent()) ?? "", lines), {
        ...viewTimeout,
        message: "the lines that the confirmation does not say",
      })
      .toEqual([]);
  }

  const isOn = (dialog: Locator): Promise<boolean> => dialog.getByTestId(ACTION_CONFIRM).isEnabled();

  // What a confirmation says of every deletion, whatever the Machine.
  async function untilSaysDeletion(dialog: Locator, name: string, lines: readonly string[]) {
    expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`Delete Machine ${name}`);
    await untilSays(dialog, [`DELETE Machine ${namespace}/${name}`, ...lines, NOT_UNDONE]);
  }

  // The end of an accepted deletion: the confirmation closes, and one notification says what was asked (G7).
  async function ended(dialog: Locator, name: string) {
    await dialog.waitFor({ state: "detached", ...viewTimeout });
    await expect
      .poll(() => notificationsOf(opened().frame), { timeout: 10 * 1000, interval: 100, message: "what was told" })
      .toEqual([{ status: "ok", text: `Asked to delete Machine ${name}. Its details show how far it is.` }]);
  }

  // A deletion from its icon to its end, with the name typed.
  async function erase(icon: Locator, name: string, lines: readonly string[]) {
    const dialog = await open(icon);

    await untilSaysDeletion(dialog, name, lines);
    await dialog.getByTestId(ACTION_NAME).fill(name);
    await confirm(dialog, "Delete");
    await ended(dialog, name);
  }

  // The Machine in its drawer, which stayed open: its activity, its section Deletion, and the icon off.
  async function untilDeleting(view: Locator, icon: Locator) {
    await view.getByTestId(sectionTestId("deletion")).waitFor(viewTimeout);
    await expect
      .poll(() => wordsOf(view.getByTestId(sectionTestId("status")).first()), { ...viewTimeout, message: "its Status" })
      .toContain("Deleting");
    await untilOffer(icon, OFF_DELETING);
  }

  return {
    read,
    uidOf,
    requestsOf,
    onItsPage,
    inItsTree,
    open,
    untilSays,
    untilSaysDeletion,
    isOn,
    ended,
    erase,
    untilDeleting,
  };
}

/** Registers the cases of D1, D2 and D5 in the `describe` that calls it, with the namespace that they make and remove. */
export function machineDeletionCases(inputs: MachineCaseInputs): void {
  const { opened, kubectl, step, cluster } = inputs;
  const steps = machineSteps(inputs, MACHINES_NAMESPACE);
  const { read, uidOf, requestsOf, onItsPage, inItsTree, open, untilSays, untilSaysDeletion, isOn } = steps;
  const inNamespace = ["--namespace", MACHINES_NAMESPACE];
  const machineOf = (name: string) => ({ namespace: MACHINES_NAMESPACE, name });
  const objects = machineStepObjects(
    MACHINE_STATES.map((state) =>
      readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state)),
    ),
  );

  function removePolicy() {
    for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
      kubectl(["delete", `${kind}.admissionregistration.k8s.io`, DELETION_POLICY, "--ignore-not-found"]);
    }
  }

  // Another client writes a condition of a Machine, as its control plane does.
  function write(name: string, type: string, status: "True" | "False" | "Unknown", reason: string) {
    kubectl([
      ...["patch", MACHINES, name, ...inNamespace, "--subresource=status", "--type", "json"],
      ...["--patch", JSON.stringify(withCondition(read(name), type, status, reason))],
    ]);
    expect(conditionOf(read(name), type), `${type} of ${name}`).toBe(status);
  }

  // The Machine deleted, with what it owns left as it is, and made again under its name.
  function makeAgain(name: string): KubeObject {
    const again = madeAgain(read(name));

    kubectl([
      ...["patch", MACHINES, name, ...inNamespace, "--type", "merge"],
      ...["--patch", JSON.stringify({ metadata: { finalizers: null } })],
    ]);
    kubectl(["delete", MACHINES, name, ...inNamespace, "--cascade=orphan", "--wait", "--timeout", "60s"]);
    kubectl(["create", "--filename", "-"], { input: JSON.stringify(again) });
    return read(name);
  }

  // What must hold of a Machine that a step left alone.
  function expectUntouched(before: KubeObject) {
    const after = read(before.metadata.name);

    expect(uidOf(after), "the uid of the Machine").toBe(uidOf(before));
    expect(isDeleting(after), "whether the Machine is being deleted").toBe(false);
  }

  function expectDeleted(before: KubeObject) {
    const after = read(before.metadata.name);

    expect(uidOf(after), "the uid of the Machine").toBe(uidOf(before));
    expect(after.metadata.deletionTimestamp, "its deletionTimestamp").toMatch(/^\d{4}-\d{2}-\d{2}T/);
  }

  const focused = () =>
    opened().frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "nothing with a test id");

  // The focus on the icon by Tab alone, from the title of the drawer.
  async function tabToIcon(drawer: Locator) {
    const { keyboard } = opened().session.window;

    await drawer.locator(".drawer-title-text").click(viewTimeout);
    for (let presses = 0; (await focused()) !== MACHINE_DELETE; presses++) {
      if (presses === 200) throw new Error("200 presses of Tab did not reach the icon Delete");
      await keyboard.press("Tab");
    }
  }

  describe("the deletion of a Machine (SPEC-0021)", () => {
    beforeAll(async () => {
      // What a run that was killed left goes first, the policy before the Machines that it keeps.
      removePolicy();
      applyObjects(cluster, MACHINES_NAMESPACE, objects);
      console.log(`applied ${objects.length} objects in ${MACHINES_NAMESPACE}`);
      await openMachinesPage(opened().frame);
      await selectNamespaces(opened().frame, [MACHINES_NAMESPACE]);
    }, 300 * 1000);

    afterAll(async () => {
      const failures: unknown[] = [];

      // The selection first, so that the frame no longer reads the namespace that goes; the policy before the namespace,
      // since the API server asks it about each Machine that the end of the namespace deletes.
      for (const end of [
        () => selectNamespaces(opened().frame, [ACTIONS_NAMESPACE]),
        removePolicy,
        () => removeObjects(cluster, MACHINES_NAMESPACE),
      ]) {
        try {
          await end();
        } catch (error) {
          failures.push(error);
        }
      }

      const left = [
        ["namespace", MACHINES_NAMESPACE],
        ["validatingadmissionpolicies.admissionregistration.k8s.io", DELETION_POLICY],
      ]
        .map((each) => kubectl(["get", ...each, "--ignore-not-found", "--output", "name"]).trim())
        .filter((line) => line !== "");

      if (left.length > 0) failures.push(new Error(`the steps left ${left.join(", ")}`));
      if (failures.length > 0) {
        throw new Error(
          `The end of the deletions failed:\n${failures.map((failure) => (failure instanceof Error ? failure.message : String(failure))).join("\n")}`,
        );
      }
    }, 300 * 1000);

    it(
      "D1: deletes a worker from its page by the keyboard alone, off with one letter of the name wrong; one DELETE leaves, whole, the details stay open on Deleting, and the focus comes back to the icon, off by then (scenario 1; P1, P3, P6, P7)",
      async () => {
        const { session, frame } = opened();
        const { keyboard } = session.window;
        const name = STEP_MACHINES.worker;
        const before = read(name);
        const { drawer, view, icon } = await onItsPage(name);

        await untilOffer(icon, "on");
        await step(async () => {
          const dialog = confirmationOf(frame);
          const wrong = oneLetterWrong(name);

          await tabToIcon(drawer);
          await keyboard.press("Enter");
          await dialog.waitFor(viewTimeout);
          await until("the field of the name to hold the focus", async () => (await focused()) === "capi-action-name");
          await untilSaysDeletion(dialog, name, [DRAINED, SET_MAKES_ONE, "What can hold it", NO_LIMIT]);
          await keyboard.type(wrong);
          await keyboard.press("Enter");
          expect(await untilState(dialog, "name-to-type")).toContain(`Type ${name} to confirm.`);
          expect(await isOn(dialog), "the button with one letter of the name wrong").toBe(false);
          expectUntouched(before);
          await keyboard.press("Backspace");
          await keyboard.type(name.slice(-1));
          await untilState(dialog, "ready");
          await keyboard.press("Enter");
          await steps.ended(dialog, name);
          expect(await focused(), "what has the focus once the confirmation closed").toBe(MACHINE_DELETE);
          expect(await titleOf(drawer), "the title of the details, which stayed open").toBe(`Machine: ${name}`);
          await steps.untilDeleting(view, icon);
          return requestsOf(before);
        });
        expectDeleted(before);
      },
      stepTimeout,
    );

    it(
      "D1: deletes a worker from its node in the tree by the mouse, and its details there say Deleting (scenario 1; P1, P6)",
      async () => {
        const name = STEP_MACHINES.treeWorker;
        const before = read(name);
        const { drawer, view, icon } = await inItsTree(STEP_CLUSTERS.healthy, name);

        await step(async () => {
          const dialog = await open(icon);
          const field = dialog.getByTestId(ACTION_NAME);

          await untilSaysDeletion(dialog, name, [DRAINED, SET_MAKES_ONE, NO_LIMIT]);
          await field.fill(oneLetterWrong(name));
          await untilState(dialog, "name-to-type");
          expect(await isOn(dialog), "the button with one letter of the name wrong").toBe(false);
          await field.fill(name);
          await confirm(dialog, "Delete");
          await steps.ended(dialog, name);
          expect(await titleOf(drawer), "the title of the details, which stayed open").toBe(`Machine: ${name}`);
          await steps.untilDeleting(view, icon);
          return requestsOf(before);
        });
        expectDeleted(before);
      },
      stepTimeout,
    );

    it(
      "D1: says what takes the place of an instance of a MachinePool, of a Machine that nothing owns and of a worker under a control plane of another provider, and writes nothing once it is cancelled (P6)",
      async () => {
        const said = [
          [
            STEP_MACHINES.instance,
            ["Its infrastructure provider decides whether a new one is made. The MachinePool still asks for 1."],
          ],
          [STEP_MACHINES.alone, [DRAINED, "No new one is made: nothing owns this Machine."]],
          [STEP_MACHINES.tenantWorker, [DRAINED, SET_MAKES_ONE]],
        ] as const;

        await step(async () => {
          for (const [name, lines] of said) {
            const dialog = await open((await onItsPage(name)).icon);

            await untilSaysDeletion(dialog, name, lines);
            await cancel(dialog);
          }
          return said.map(([name]) => deletionReviewOf(machineOf(name)));
        });
        for (const [name] of said) expect(isDeleting(read(name)), `whether ${name} is being deleted`).toBe(false);
      },
      stepTimeout,
    );

    it(
      "D2: refuses the only control plane Machine of a Cluster: the icon is a stop of Tab that says why, and Enter opens nothing (scenario 2; P1, P5)",
      async () => {
        const { session, frame } = opened();
        const before = read(STEP_MACHINES.only);
        const { drawer, icon } = await onItsPage(STEP_MACHINES.only);

        await untilOffer(icon, OFF_LAST);
        await step(async () => {
          await tabToIcon(drawer);
          await session.window.keyboard.press("Enter");
          await icon.click({ ...viewTimeout, force: true });
          await new Promise((resolve) => setTimeout(resolve, 500));
          expect(await confirmationOf(frame).count(), "the confirmations open").toBe(0);
          return [];
        });
        expectUntouched(before);
      },
      stepTimeout,
    );

    it(
      "D2: with one member of three that has no healthy etcd, Delete is off on a healthy one and names it, and on on that one (scenario 3; P5)",
      async () => {
        const { member, unhealthy } = STEP_MACHINES;

        await step(async () => {
          await untilOffer((await onItsPage(member)).icon, offEtcd(1, 2, 2, unhealthy));
          await untilOffer((await onItsPage(unhealthy)).icon, "on");
          return [];
        });
      },
      stepTimeout,
    );

    it(
      "D2: with the confirmation open on that member, the etcd of another that turns False puts the button off with the words of the icon, and Unknown puts it on again with a warning; then it goes, and the line of its last stage says that its control plane holds it, on the page, in the tree and in the details of the host (scenario 4; P4, P5, P7)",
      async () => {
        const { frame } = opened();
        const { unhealthy, other } = STEP_MACHINES;
        const before = read(unhealthy);
        const { view, icon } = await onItsPage(unhealthy);

        await step(async () => {
          const dialog = await open(icon);

          await dialog.getByTestId(ACTION_NAME).fill(unhealthy);
          await untilState(dialog, "ready");
          write(other, "EtcdMemberHealthy", "False", "NotHealthy");
          expect(await untilState(dialog, "input-refused")).toBe(offEtcd(1, 2, 2, other));
          expect(await isOn(dialog), "the button while etcd would be lost").toBe(false);
          write(other, "EtcdMemberHealthy", "Unknown", "InspectionFailed");
          await untilState(dialog, "ready");
          await untilSays(dialog, [MAY_REFUSE(other)]);
          expect(await dialog.getByTestId(ACTION_NAME).inputValue(), "the name that was typed").toBe(unhealthy);
          await confirm(dialog, "Delete");
          await steps.ended(dialog, unhealthy);
          await steps.untilDeleting(view, icon);
          return requestsOf(before);
        });
        expectDeleted(before);

        // Its deletion as the project writes it at its last hook, with the other member lost meanwhile (F10).
        write(unhealthy, "Deleting", "True", "WaitingForPreTerminateHook");
        write(other, "EtcdMemberHealthy", "False", "NotHealthy");

        const untilHeld = async (place: Locator, what: string) => {
          await expect
            .poll(async () => (await place.getByTestId(STAGE_HELD).allTextContents()).map((each) => each.trim()), {
              ...viewTimeout,
              message: `the line of the stage ${what}`,
            })
            .toEqual([HELD(other)]);
        };

        await step(async () => {
          const host = frame.locator(".KubeObjectDetails");

          await untilHeld(view, "on the page");
          await untilHeld((await inItsTree(STEP_CLUSTERS.remediating, unhealthy)).drawer, "in the tree");
          await hostLists(frame, { group: CORE, plural: "machines" }, MACHINES_NAMESPACE, [unhealthy]);
          await navigateCluster(frame, `?kube-details=${encodeURIComponent(machinePathOf(machineOf(unhealthy)))}`);
          await untilHeld(host.getByTestId("capi-machine-details-view"), "in the details of the host");
          // The panel in the details of the host has no icon (P1).
          expect(await host.getByTestId(MACHINE_DELETE).count(), "the icons Delete in the details of the host").toBe(0);
          await host.locator('.drawer-title [data-icon-name="close"]').click(viewTimeout);
          await host.waitFor({ state: "detached", ...viewTimeout });
          return [];
        });
      },
      stepTimeout,
    );

    it(
      "D5: shows the sentence of a policy that refuses the deletion, whole, with the name still typed and no notification, and the Machine stays (P3; SPEC-0018, G7)",
      async () => {
        const { frame } = opened();
        const name = STEP_MACHINES.refused;
        const before = read(name);

        try {
          kubectl(["create", "--filename", "-"], {
            input: JSON.stringify({ apiVersion: "v1", kind: "List", items: deletionPolicyObjects(name) }),
          });
          // The API server takes a policy up some seconds after its creation: a dry run of `kubectl` says when.
          await until("the policy to refuse a dry run", async () => {
            try {
              kubectl(["delete", MACHINES, name, ...inNamespace, "--dry-run=server"]);
              return false;
            } catch (error) {
              return String(error).includes(DELETION_POLICY_WORDS);
            }
          });
          await step(async () => {
            const dialog = await open((await onItsPage(name)).icon);

            await dialog.getByTestId(ACTION_NAME).fill(name);
            await confirm(dialog, "Delete");

            const said = await untilState(dialog, "refused");

            expect(said).toContain("The API server refused this. Nothing was written.");
            expect(said).toContain(DELETION_POLICY_WORDS);
            expect(await dialog.getByTestId(ACTION_NAME).inputValue(), "the name that was typed").toBe(name);
            expect(await notificationsOf(frame), "the notifications of a refusal").toEqual([]);
            await cancel(dialog);
            return requestsOf(before);
          }, [{ method: "DELETE", path: machinePathOf(machineOf(name)), status: "422" }]);
          expectUntouched(before);
        } finally {
          removePolicy();
        }
      },
      stepTimeout,
    );

    it(
      "D5: says that the Machine is gone when another one takes its name while the confirmation is open, and sends nothing (scenario 8; P3, P4)",
      async () => {
        const name = STEP_MACHINES.replaced;
        const before = read(name);
        let after: KubeObject | undefined;

        await step(async () => {
          const dialog = await open((await onItsPage(name)).icon);

          await dialog.getByTestId(ACTION_NAME).fill(name);
          await untilState(dialog, "ready");
          after = makeAgain(name);
          expect(uidOf(after)).not.toBe(uidOf(before));
          expect(await untilState(dialog, "gone")).toBe(GONE);
          expect(await isOn(dialog), "the button once the Machine is gone").toBe(false);
          await dialog.getByTestId(ACTION_NAME).press("Enter");
          expect(await stateOf(dialog)).toBe("gone");
          await cancel(dialog);
          return [deletionReviewOf(machineOf(name))];
        });
        if (after === undefined) throw new Error("The Machine was not made again");
        expectUntouched(after);
      },
      stepTimeout,
    );

    it(
      "D5: deletes nothing when another Machine takes the name while the DELETE is on its way: a 409, and the new one stays (scenario 8; P3)",
      async () => {
        const { session, frame } = opened();
        const name = STEP_MACHINES.replaced;
        const before = read(name);
        const requestPath = machinePathOf(machineOf(name));
        let after: KubeObject | undefined;

        await step(async () => {
          const dialog = await open((await onItsPage(name)).icon);
          const held = await holdRequest(session, frame, { method: "DELETE", path: requestPath, at: "sent" });

          try {
            await dialog.getByTestId(ACTION_NAME).fill(name);
            await confirm(dialog, "Delete");
            await held.arrived();
            after = makeAgain(name);
            expect(uidOf(after)).not.toBe(uidOf(before));
            await held.letGo();
            expect(await untilState(dialog, "gone")).toBe(GONE);
            expect(await isOn(dialog), "the button once the Machine is gone").toBe(false);
          } finally {
            await held.end();
          }
          expect(await notificationsOf(frame), "the notifications of a Machine that is gone").toEqual([]);
          await cancel(dialog);
          return requestsOf(before);
        }, [{ method: "DELETE", path: requestPath, status: "409" }]);
        if (after === undefined) throw new Error("The Machine was not made again");
        expectUntouched(after);
      },
      stepTimeout,
    );
  });
}

/** Registers the case of D5 of who reads a Machine and may not delete it, in the `describe` that calls it. */
export function restrictedMachineCase(inputs: RestrictedMachineInputs): void {
  const { opened, namespace, name, ready, settled } = inputs;
  const { read, uidOf, onItsPage, open, isOn } = machineSteps(inputs, namespace);

  it(
    "case 67: an identity that reads a Machine and may not delete it: the confirmation names the permission that is missing, its button stays off, and nothing but the question about it is sent (SPEC-0021, scenario 7; SPEC-0018, G6)",
    async () => {
      const { session, frame } = opened();
      const recorder = recordRequests(session.window);
      const before = read(name);

      try {
        await ready();

        const page = await openMachinesPage(frame);

        await selectNamespaces(frame, [namespace]);

        const { drawer, icon } = await onItsPage(name);
        const from = Date.now();
        const dialog = await open(icon);

        await dialog.getByTestId(ACTION_NAME).fill(name);
        expect(await untilState(dialog, "not-allowed")).toBe(
          `Your account may not delete machines in the namespace ${namespace}.`,
        );
        expect(await isOn(dialog), "the button of who may not delete").toBe(false);
        await dialog.getByTestId(ACTION_NAME).press("Enter");
        await cancel(dialog);
        await untilQuiet(recorder, from);
        expect(namedWrites(requestsBetween(recorder.requests(), from)), "the requests that are no GET").toEqual([
          deletionReviewOf({ namespace, name }),
        ]);

        const after = read(name);

        expect(uidOf(after), "the uid of the Machine").toBe(uidOf(before));
        expect(isDeleting(after), "whether the Machine is being deleted").toBe(false);
        await drawer.getByTestId("capi-machine-details-close").click(viewTimeout);
        await drawer.waitFor({ state: "detached", ...viewTimeout });
        await settled(page);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        recorder.stop();
      }
    },
    stepTimeout,
  );
}
