/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the three marks of a Machine on the cluster of the definitions (SPEC-0021, D3, D4, and D5 for a mark),
// which the session of the actions runs, and the step of the restricted session, each called with what the session has.
// Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// The steps of the actions make the objects of five states in a namespace of their own, with a health check of two
// workers that no check of their state watches, and delete it at their end, also when a step failed. No controller of the
// project runs there: nothing acts on a mark, and a condition changes when a step writes it with `kubectl`. A mark that a
// step sets is read back with `kubectl`, with the annotations that were there.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { ACTIONS_NAMESPACE, namedWrites } from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_NAME,
  cancel,
  closeNotifications,
  confirm,
  confirmationOf,
  notificationsOf,
  untilClosed,
  untilState,
} from "./actions-page";
import { hostLists, navigateCluster, recordRequests, selectNamespaces, untilQuiet } from "./extension-helpers";
import { MACHINES, machinePathOf, oneLetterWrong, withCondition } from "./machine-deletion-checks";
import { machineSteps } from "./machine-deletion-steps";
import {
  annotationProblems,
  annotationsOf,
  INSTANCE_CHECK,
  instanceCheckOf,
  isBare,
  MACHINE_MARKS_BUTTON,
  MARK_CLUSTER,
  MARK_ITEMS,
  MARK_KEYS,
  MARK_LABELS,
  MARK_LINE,
  MARK_MACHINES,
  MARK_STATES,
  MARKS_NAMESPACE,
  MARKS_ROW,
  markOf,
  markReviewOf,
  markStepObjects,
  unmarkOf,
  verdictOf,
  WORKERS_CHECK,
} from "./machine-marks-checks";
import { openMachinesPage } from "./machines-page";
import { requestsBetween } from "./request-checks";
import { titleOf, until } from "./tree-page";

import type { Locator } from "playwright";

import type { NamedWrite } from "./actions-objects";
import type { MachineCaseInputs, MachineStepInputs, RestrictedMachineInputs } from "./machine-deletion-steps";
import type { MarkName } from "./machine-marks-checks";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CORE = "cluster.x-k8s.io";
const HEALTH_CHECKS = `machinehealthchecks.v1beta2.${CORE}`;

// The words, written by hand from the spec and never taken from those of the views.

const GOES_FIRST = "Nothing is deleted now. When its MachineSet scales down, this Machine goes first.";
const OLDER_FIRST = "Its MachineDeployment can take a Machine of an older MachineSet before it.";
const REMOVING_NOW =
  "Its control plane is removing Machines now: its next step can delete this one, up to date or not.";
const MEMBER_CHECKED =
  "Its control plane checks that it can do without it. If it cannot, nothing is deleted, and the details say why.";
/** The start of the line of Force remediation, whose end depends on whether a new Machine is made. */
export const forcedBy = (check: string, kind: string): string =>
  `The health check ${check} declares it unhealthy, and its ${kind} deletes it, as with Delete`;
const PODS_AND_A_NEW_ONE = ": its Pods are moved first, and a new one is made.";
export const NOT_READY_MEANWHILE =
  "From then on it counts as not ready and not available, until it is deleted or you withdraw this.";
const BEHIND_OTHERS = "It can wait behind other remediations: the details say so.";
const oneTooMany = (check: string) =>
  `With this one too many Machines are unhealthy: ${check} then starts no remediation at all, this one included, until fewer are.`;
export const FORCE_NOT_UNDONE = "Until the deletion begins you can withdraw it. After that it cannot be stopped.";
export const LEFT_OUT =
  "Its health checks leave it out: it is not replaced when it turns unhealthy. It can still go by a scale down, a rollout or a deletion.";
export const LOOKED_AT_AGAIN = "Its health checks look at it again, and can replace it at once if it is unhealthy.";
const SET_AGAIN = "set this mark, and can set it again.";

const OFF_NO_CHECK = "No health check watches this Machine, so nothing would act on it.";
const OFF_POOL = "Its MachinePool does not remediate its Machines.";
export const OFF_SKIPPED = "Remediation is skipped for this Machine. Stop skipping it first.";
export const OFF_ONLY_MEMBER = "It is the only Machine of its control plane, which cannot replace it.";

const ROW = {
  first: "Goes first at a scale down",
  waiting: "To be remediated, and no health check has acted on it yet",
  acted: "To be remediated",
  skip: "Left out by its health checks",
} as const;
export const ROW_ACTED: string = ROW.acted;

const acceptedOf = (mark: MarkName, set: boolean, name: string): string => {
  if (!set) return `The mark is off Machine ${name}.`;
  switch (mark) {
    case "first":
      return `Machine ${name} is marked to go first.`;
    case "remediate":
      return `Asked to remediate Machine ${name}. Its details show how far it is.`;
    case "skip":
      return `Remediation is skipped for Machine ${name}.`;
  }
};

/** An item of the open menu: its label, and "on" or why it is off, as a reader of the screen is told. */
interface ReadItem {
  readonly label: string;
  readonly offer: "on" | string;
}

function itemOf(item: Locator): Promise<ReadItem> {
  return item.evaluate((element) => {
    const text = (from: Element | null) => (from?.textContent ?? "").replace(/\s+/g, " ").trim();
    const id = element.getAttribute("aria-describedby");
    const why = id === null ? "" : text(document.getElementById(id));
    const whole = text(element);

    return {
      label: why !== "" && whole.endsWith(why) ? whole.slice(0, -why.length).trim() : whole,
      offer: element.getAttribute("aria-disabled") === "true" ? why || "off, and no reason" : "on",
    };
  });
}

/** What a step expects of the confirmation of a mark. */
interface ExpectedConfirmation {
  readonly lines: readonly string[];
  /** The name is asked, and the button stays off while one letter of it is wrong. */
  readonly typed?: boolean;
  /** Lines that must not be there. */
  readonly never?: readonly string[];
}

/** The steps on the marks of the Machines of a namespace, over those of `machineSteps`. */
export function markSteps(inputs: Pick<MachineStepInputs, "opened" | "kubectl">, namespace: string) {
  const { opened } = inputs;
  const machines = machineSteps(inputs, namespace);
  const { read, uidOf, untilSays, isOn } = machines;

  const focused = () =>
    opened().frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "nothing with a test id");

  const buttonOf = (drawer: Locator) => drawer.getByTestId(MACHINE_MARKS_BUTTON);
  const shownItem = (drawer: Locator, mark: MarkName) => drawer.getByTestId(MARK_ITEMS[mark]);

  async function openMenu(drawer: Locator) {
    if ((await shownItem(drawer, "first").count()) === 0) await buttonOf(drawer).click(viewTimeout);
    await shownItem(drawer, "first").waitFor(viewTimeout);
  }

  const menuGone = (drawer: Locator) =>
    until("the menu of the marks to close", async () => (await shownItem(drawer, "first").count()) === 0);

  // The reads of the menu end after the details show, and a store of the host shows a change up to a second after it.
  async function untilItem(drawer: Locator, mark: MarkName, expected: ReadItem) {
    await expect
      .poll(() => itemOf(shownItem(drawer, mark)), { ...viewTimeout, message: `the item of the mark ${mark}` })
      .toEqual(expected);
  }

  // The confirmation of an item that is on, with its title.
  async function openMark(drawer: Locator, name: string, mark: MarkName, set: boolean): Promise<Locator> {
    const dialog = confirmationOf(opened().frame);
    const label = MARK_LABELS[mark][set ? "set" : "unset"];

    await openMenu(drawer);
    await untilItem(drawer, mark, { label, offer: "on" });
    await shownItem(drawer, mark).click(viewTimeout);
    await dialog.getByTestId(ACTION_CONFIRM).waitFor(viewTimeout);
    expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`${label}: Machine ${name}`);
    return dialog;
  }

  /**
   * A mark set, or taken off, from the menu to its end: the confirmation, the one notification, the focus back on the
   * button of the menu and the annotations as `kubectl` reads them. `send` has each request before it can leave.
   */
  async function change(
    drawer: Locator,
    name: string,
    mark: MarkName,
    set: boolean,
    { lines, typed = false, never = [] }: ExpectedConfirmation,
    send: (request: NamedWrite) => unknown,
  ) {
    const machine = { namespace, name };
    const before = read(name);
    const value = annotationsOf(before)[MARK_KEYS[mark]];
    const label = MARK_LABELS[mark][set ? "set" : "unset"];

    expect(value === undefined, `whether ${name} has no mark ${mark} before the step`).toBe(set);
    send(markReviewOf(machine));

    const dialog = await openMark(drawer, name, mark, set);

    await untilSays(dialog, [
      `PATCH Machine ${namespace}/${name}`,
      `metadata.annotations[${MARK_KEYS[mark]}]: ${set ? 'not set -> ""' : `${value === "" ? '""' : value} -> not set`}`,
      ...lines,
    ]);

    const said = ((await dialog.textContent()) ?? "").replace(/\s+/g, " ");

    for (const line of never) expect(said, "what the confirmation says").not.toContain(line);
    expect(await dialog.getByTestId(ACTION_NAME).count(), "the fields of the name").toBe(typed ? 1 : 0);
    if (typed) {
      await dialog.getByTestId(ACTION_NAME).fill(oneLetterWrong(name));
      await untilState(dialog, "name-to-type");
      expect(await isOn(dialog), "the button with one letter of the name wrong").toBe(false);
      await dialog.getByTestId(ACTION_NAME).fill(name);
    }
    send(
      set ? markOf(machine, uidOf(before), mark, isBare(before)) : unmarkOf(machine, uidOf(before), mark, value ?? ""),
    );
    await confirm(dialog, label);
    await untilClosed(dialog);
    await expect
      .poll(() => notificationsOf(opened().frame), { timeout: 10 * 1000, interval: 100, message: "what was told" })
      .toEqual([{ status: "ok", text: acceptedOf(mark, set, name) }]);
    // Read before the click that closes the notification, which takes the focus.
    expect(await focused(), "what has the focus once the confirmation closed").toBe(MACHINE_MARKS_BUTTON);
    await closeNotifications(opened().frame);
    expect(annotationProblems(before, read(name), mark, set ? "" : null), `the annotations of ${name}`).toEqual([]);
  }

  // The lines of the row Marks of a view, none for a Machine with no mark, whose row is not there.
  async function untilMarked(view: Locator, lines: readonly string[], where: string) {
    await expect
      .poll(async () => (await view.getByTestId(MARK_LINE).allTextContents()).map((line) => line.trim()), {
        ...viewTimeout,
        message: `the lines of the row Marks ${where}`,
      })
      .toEqual(lines);
    expect(await view.getByTestId(MARKS_ROW).count(), `the rows Marks ${where}`).toBe(lines.length === 0 ? 0 : 1);
  }

  return { ...machines, focused, buttonOf, shownItem, openMenu, menuGone, untilItem, openMark, change, untilMarked };
}

/** Registers the cases of D3 and D4 in the `describe` that calls it, with the namespace that they make and remove. */
export function machineMarkCases(inputs: MachineCaseInputs): void {
  const { opened, kubectl, step, cluster } = inputs;
  const steps = markSteps(inputs, MARKS_NAMESPACE);
  const { read, onItsPage, inItsTree, isOn, focused, buttonOf, shownItem, openMenu, menuGone } = steps;
  const { untilItem, openMark, change, untilMarked } = steps;
  const inNamespace = ["--namespace", MARKS_NAMESPACE];
  const machineOf = (name: string) => ({ namespace: MARKS_NAMESPACE, name });
  const objects = markStepObjects(
    MARK_STATES.map((state) => readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state))),
  );

  // Another client writes the annotations of a Machine: null takes one off.
  function annotate(name: string, marks: Partial<Record<MarkName, string | null>>, manager?: string) {
    kubectl([
      ...["annotate", MACHINES, name, ...inNamespace, "--overwrite"],
      ...(manager === undefined ? [] : [`--field-manager=${manager}`]),
      ...Object.entries(marks).map(([mark, value]) =>
        value === null ? `${MARK_KEYS[mark as MarkName]}-` : `${MARK_KEYS[mark as MarkName]}=${value}`,
      ),
    ]);
  }

  // The focus on an element by the keyboard alone.
  async function press(key: "Tab" | "ArrowDown", testId: string, most: number) {
    const { keyboard } = opened().session.window;

    for (let presses = 0; (await focused()) !== testId; presses++) {
      if (presses === most) throw new Error(`${most} presses of ${key} did not reach ${testId}`);
      await keyboard.press(key);
    }
  }

  const drawerCount = () => opened().frame.locator(".Drawer").count();

  describe("the marks of a Machine (SPEC-0021)", () => {
    beforeAll(async () => {
      applyObjects(cluster, MARKS_NAMESPACE, objects);
      console.log(`applied ${objects.length} objects in ${MARKS_NAMESPACE}`);
      await openMachinesPage(opened().frame);
      await selectNamespaces(opened().frame, [MARKS_NAMESPACE]);
    }, 300 * 1000);

    afterAll(async () => {
      const failures: unknown[] = [];

      // The selection first, so that the frame no longer reads the namespace that goes.
      for (const end of [
        () => selectNamespaces(opened().frame, [ACTIONS_NAMESPACE]),
        () => removeObjects(cluster, MARKS_NAMESPACE),
      ]) {
        try {
          await end();
        } catch (error) {
          failures.push(error);
        }
      }
      if (kubectl(["get", "namespace", MARKS_NAMESPACE, "--ignore-not-found", "--output", "name"]).trim() !== "") {
        failures.push(new Error(`the steps left the namespace ${MARKS_NAMESPACE}`));
      }
      if (failures.length > 0) {
        throw new Error(
          `The end of the marks failed:\n${failures.map((failure) => (failure instanceof Error ? failure.message : String(failure))).join("\n")}`,
        );
      }
    }, 300 * 1000);

    it(
      "D3: sets each mark on a worker with no annotations at all and takes it off, from the menu of its details: the question and one PATCH each time, whole and with no query, one notification, and the row Marks follows (P2, P3, P7)",
      async () => {
        const name = MARK_MACHINES.worker;

        kubectl([
          ...["patch", MACHINES, name, ...inNamespace, "--type", "merge"],
          ...["--patch", JSON.stringify({ metadata: { annotations: null } })],
        ]);
        expect(isBare(read(name)), `whether ${name} has no annotations at all`).toBe(true);

        const { drawer, view } = await onItsPage(name);
        const never = [SET_AGAIN];

        await untilMarked(view, [], "before a mark");
        await step(async () => {
          const sent: NamedWrite[] = [];
          const send = (request: NamedWrite) => sent.push(request);

          await change(drawer, name, "first", true, { lines: [GOES_FIRST, OLDER_FIRST] }, send);
          await untilMarked(view, [ROW.first], "of a Machine marked to go first");
          await change(
            drawer,
            name,
            "first",
            false,
            { lines: ["When its MachineSet scales down, it goes by the usual order."], never },
            send,
          );
          await untilMarked(view, [], "once that mark is off");
          await change(
            drawer,
            name,
            "remediate",
            true,
            {
              typed: true,
              lines: [
                `${forcedBy(WORKERS_CHECK, "MachineSet")}${PODS_AND_A_NEW_ONE}`,
                NOT_READY_MEANWHILE,
                BEHIND_OTHERS,
                FORCE_NOT_UNDONE,
              ],
              never: ["With this one too many Machines are unhealthy"],
            },
            send,
          );
          await untilMarked(view, [ROW.waiting], "of a Machine to be remediated");
          await change(
            drawer,
            name,
            "remediate",
            false,
            { lines: ["The health check judges it again. A Machine that is healthy stays."], never },
            send,
          );
          // A write is made from the object that the view holds: until the watch brings the one with no annotations left,
          // the API server refuses it, and the confirmation stays open and asks to send it again ("What is written").
          await untilMarked(view, [], "once the remediation is withdrawn");
          await change(drawer, name, "skip", true, { lines: [LEFT_OUT] }, send);
          await untilMarked(view, [ROW.skip], "of a Machine left out");
          await change(drawer, name, "skip", false, { lines: [LOOKED_AT_AGAIN], never }, send);
          await untilMarked(view, [], "once every mark is off");
          return sent;
        });
      },
      2 * stepTimeout,
    );

    it(
      "D3: sets marks on a member of a control plane that has other annotations, which stay as they were, asks for its name while its control plane is removing Machines, and names another client that set a mark, on taking it off (P2, P3, P6)",
      async () => {
        const name = MARK_MACHINES.member;
        const check = "freelens-capi-control-plane-remediating-r8m2q";

        expect(Object.keys(annotationsOf(read(name))), `the annotations of ${name}`).toHaveLength(2);
        annotate(name, { skip: "by-hand" }, "another-tool");

        const { drawer, view } = await onItsPage(name);

        await untilMarked(view, [ROW.skip], "of a Machine that another client marked");
        await step(async () => {
          const sent: NamedWrite[] = [];
          const send = (request: NamedWrite) => sent.push(request);

          await change(drawer, name, "skip", false, { lines: [LOOKED_AT_AGAIN, `another-tool ${SET_AGAIN}`] }, send);
          await change(
            drawer,
            name,
            "first",
            true,
            { typed: true, lines: [REMOVING_NOW], never: ["Nothing is deleted now."] },
            send,
          );
          await change(drawer, name, "first", false, { lines: [], never: [SET_AGAIN] }, send);
          await change(
            drawer,
            name,
            "remediate",
            true,
            {
              typed: true,
              lines: [MEMBER_CHECKED, forcedBy(check, "KubeadmControlPlane"), NOT_READY_MEANWHILE, FORCE_NOT_UNDONE],
            },
            send,
          );
          await change(drawer, name, "remediate", false, { lines: [], never: [SET_AGAIN] }, send);
          return sent;
        });
      },
      2 * stepTimeout,
    );

    it(
      "D3: turns the confirmation off when somebody sets the mark, or takes it off, while it is open, and sends nothing (P3, P4)",
      async () => {
        const name = MARK_MACHINES.worker;
        const { drawer } = await onItsPage(name);

        for (const { set, meanwhile, said } of [
          { set: true, meanwhile: "", said: "Somebody marked it meanwhile." },
          { set: false, meanwhile: null, said: "Somebody took the mark off meanwhile." },
        ]) {
          await step(async () => {
            const dialog = await openMark(drawer, name, "first", set);

            await untilState(dialog, "ready");
            annotate(name, { first: meanwhile });
            expect(await untilState(dialog, "changed")).toContain(said);
            expect(await isOn(dialog), "the button once somebody else did it").toBe(false);
            await cancel(dialog);
            return [markReviewOf(machineOf(name))];
          });
        }
        expect(annotationsOf(read(name))[MARK_KEYS.first], `the mark of ${name}`).toBeUndefined();
      },
      stepTimeout,
    );

    it(
      "D3: closes the open menu with Escape and leaves the details open, with the focus back on its button, and the next Escape closes the details (P1; SPEC-0018, H3)",
      async () => {
        const { session } = opened();
        const { keyboard } = session.window;
        const name = MARK_MACHINES.worker;
        const { drawer } = await onItsPage(name);

        await step(async () => {
          await openMenu(drawer);
          await untilItem(drawer, "first", { label: MARK_LABELS.first.set, offer: "on" });
          await press("ArrowDown", MARK_ITEMS.remediate, 6);
          await keyboard.press("Escape");
          await menuGone(drawer);
          await until(
            "the button of the menu to have the focus",
            async () => (await focused()) === MACHINE_MARKS_BUTTON,
          );
          // A drawer that closes slides for 100 ms.
          await new Promise((resolve) => setTimeout(resolve, 500));
          expect(await titleOf(drawer), "the title of the details, which stayed open").toBe(`Machine: ${name}`);
          await keyboard.press("Escape");
          await until("the details to close", async () => (await drawerCount()) === 0);
          return [];
        });
      },
      stepTimeout,
    );

    it(
      "D3: shows a line for each mark in the section Place, on the page, in the tree and in the details of the host, and no longer says that no health check acted once its verdict names the mark (P7)",
      async () => {
        const { frame } = opened();
        const name = MARK_MACHINES.other;

        annotate(name, { skip: "", first: "false", remediate: "" });

        const everywhere = async (lines: readonly string[]) => {
          await untilMarked((await onItsPage(name)).view, lines, "on the page");
          await untilMarked((await inItsTree(MARK_CLUSTER, name)).drawer, lines, "in the tree");

          const host = frame.locator(".KubeObjectDetails");
          const panel = host.getByTestId("capi-machine-details-view");

          await hostLists(frame, { group: CORE, plural: "machines" }, MARKS_NAMESPACE, [name]);
          await navigateCluster(frame, `?kube-details=${encodeURIComponent(machinePathOf(machineOf(name)))}`);
          await panel.waitFor(viewTimeout);
          await untilMarked(panel, lines, "in the details of the host");
          // The menu is where the icon Delete is, and the panel has neither (P1).
          expect(await host.getByTestId(MACHINE_MARKS_BUTTON).count(), "the menus in the details of the host").toBe(0);
          await host.locator('.drawer-title [data-icon-name="close"]').click(viewTimeout);
          await host.waitFor({ state: "detached", ...viewTimeout });
        };

        await step(async () => {
          await everywhere([ROW.first, ROW.waiting, ROW.skip]);
          // The verdict as the health check of the project writes it (F15).
          kubectl([
            ...["patch", MACHINES, name, ...inNamespace, "--subresource=status", "--type", "json"],
            ...[
              "--patch",
              JSON.stringify(withCondition(read(name), "HealthCheckSucceeded", "False", "HasRemediateAnnotation")),
            ],
          ]);
          expect(verdictOf(read(name), "HealthCheckSucceeded")).toBe("False HasRemediateAnnotation");
          await everywhere([ROW.first, ROW.acted, ROW.skip]);
          return [];
        });
      },
      2 * stepTimeout,
    );

    it(
      "D4: with no health check that watches the instance of a MachinePool, Force remediation is off and says so to the keyboard, and Enter on it sends nothing and leaves the menu open; with one, its MachinePool does not remediate it (scenario 6; P4)",
      async () => {
        const { session, frame } = opened();
        const { keyboard } = session.window;
        const name = MARK_MACHINES.instance;
        const { drawer } = await onItsPage(name);
        const label = MARK_LABELS.remediate.set;

        await step(async () => {
          await drawer.locator(".drawer-title-text").click(viewTimeout);
          await press("Tab", MACHINE_MARKS_BUTTON, 200);
          await keyboard.press("Enter");
          await untilItem(drawer, "remediate", { label, offer: OFF_NO_CHECK });
          await press("ArrowDown", MARK_ITEMS.remediate, 6);
          await keyboard.press("Enter");
          await new Promise((resolve) => setTimeout(resolve, 500));
          expect(await confirmationOf(frame).count(), "the confirmations open").toBe(0);
          expect(await focused(), "what has the focus after Enter on an item that is off").toBe(MARK_ITEMS.remediate);
          expect(await itemOf(shownItem(drawer, "remediate"))).toEqual({ label, offer: OFF_NO_CHECK });

          // The menu stays open while the health check comes: its words follow the reads.
          const { status, ...check } = instanceCheckOf(objects);

          kubectl(["create", "--filename", "-"], { input: JSON.stringify(check) });
          kubectl([
            ...["patch", HEALTH_CHECKS, INSTANCE_CHECK, ...inNamespace, "--subresource=status", "--type", "merge"],
            ...["--patch", JSON.stringify({ status })],
          ]);
          await untilItem(drawer, "remediate", { label, offer: OFF_POOL });
          await keyboard.press("Escape");
          await menuGone(drawer);
          return [];
        });
        expect(annotationsOf(read(name)), `the annotations of ${name}`).toEqual({});
      },
      stepTimeout,
    );

    it(
      "D4: Force remediation is off on the Machine that skips its remediation, and a click on it opens nothing (P4)",
      async () => {
        const { frame } = opened();
        const { drawer, view } = await onItsPage(MARK_MACHINES.skipped);

        await step(async () => {
          await untilMarked(view, [ROW.skip], "of the Machine that skips its remediation");
          await openMenu(drawer);
          await untilItem(drawer, "remediate", { label: MARK_LABELS.remediate.set, offer: OFF_SKIPPED });
          await untilItem(drawer, "skip", { label: MARK_LABELS.skip.unset, offer: "on" });
          await shownItem(drawer, "remediate").click({ ...viewTimeout, force: true });
          await new Promise((resolve) => setTimeout(resolve, 500));
          expect(await confirmationOf(frame).count(), "the confirmations open").toBe(0);
          expect(await shownItem(drawer, "remediate").count(), "the item in the menu, which stays open").toBe(1);
          await buttonOf(drawer).press("Escape");
          await menuGone(drawer);
          return [];
        });
      },
      stepTimeout,
    );

    it(
      "D4: asks for the remediation of a healthy target with its name typed, and says that its health check then starts none, since with this one too many are unhealthy; one PATCH (P3, P6)",
      async () => {
        const name = MARK_MACHINES.atTheBound;
        const { drawer, view } = await onItsPage(name);

        await step(async () => {
          const sent: NamedWrite[] = [];

          await change(
            drawer,
            name,
            "remediate",
            true,
            {
              typed: true,
              lines: [
                forcedBy("at-the-bound", "MachineSet"),
                NOT_READY_MEANWHILE,
                oneTooMany("at-the-bound"),
                FORCE_NOT_UNDONE,
              ],
            },
            (request) => sent.push(request),
          );
          await untilMarked(view, [ROW.waiting], "of a Machine to be remediated");
          return sent;
        });
      },
      stepTimeout,
    );
  });
}

/** Registers the case of D5 for a user who may only read, in the restricted session. */
export function restrictedMachineMarkCase(inputs: RestrictedMachineInputs): void {
  const { opened, namespace, name, ready, settled } = inputs;
  const { read, onItsPage, isOn, openMark, untilMarked } = markSteps(inputs, namespace);

  it(
    "case 69: an identity that reads a Machine and may not write it: the confirmation of a mark names the permission that is missing, its button stays off, and nothing but the question about it is sent (SPEC-0021, D5; SPEC-0018, G6)",
    async () => {
      const { session, frame } = opened();
      const recorder = recordRequests(session.window);
      const before = read(name);

      try {
        await ready();

        const page = await openMachinesPage(frame);

        await selectNamespaces(frame, [namespace]);

        const { drawer, view } = await onItsPage(name);
        const from = Date.now();
        const dialog = await openMark(drawer, name, "first", true);

        expect(await untilState(dialog, "not-allowed")).toBe(
          `Your account may not patch machines in the namespace ${namespace}.`,
        );
        expect(await isOn(dialog), "the button of who may not write").toBe(false);
        await cancel(dialog);
        await untilQuiet(recorder, from);
        expect(namedWrites(requestsBetween(recorder.requests(), from)), "the requests that are no GET").toEqual([
          markReviewOf({ namespace, name }),
        ]);
        expect(annotationProblems(before, read(name), "first", null), `the annotations of ${name}`).toEqual([]);
        await untilMarked(view, [], "of a Machine with no mark");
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
