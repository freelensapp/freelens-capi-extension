/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the pause of a Cluster on the cluster of the definitions (SPEC-0019, D1 to D3, D5), which the session of
// the actions runs, and the step of the restricted session, each called with what the session has. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.
//
// The steps of the actions make the Clusters of `healthy`, `paused` and `deleting` in a namespace of their own, and delete
// it at their end, with the policy of D5, also when a step failed. No controller and no webhook of the project runs there:
// a pause changes the object and nothing else, and a condition `Paused` changes when a step writes it. A step begins from
// the forms of the pause that it writes itself, as another client does.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { ACTION, ACTION_CONFIRM, ACTION_NAME, ACTION_USE } from "./actions-page";
import { hostLists, navigateCluster, openExtensionPage, selectNamespaces } from "./extension-helpers";
import {
  changedBesidePause,
  clusterPath,
  countedObjects,
  formsOf,
  namesOf,
  PAUSE_ICON,
  PAUSE_POLICY,
  PAUSE_POLICY_WORDS,
  PAUSED_ANNOTATION,
  PAUSED_OBJECTS,
  pausedRowOf,
  pauseObjects,
  pausePolicyObjects,
  RESUME_ICON,
  RESUME_TEXT,
  requestsOfPause,
  reviewOfPause,
  STEP_CLUSTERS,
  withPaused,
  writtenLines,
} from "./pause-checks";
import { activeOf, detailsOf, openTree, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { AppSession } from "./extension-helpers";
import type { NamedRequest, PausedRow, PauseForms, PauseVerb } from "./pause-checks";

/** An answer to a write of a step that is no success, by its path and its status. */
export interface StepAnswer {
  /** `PATCH` where it is absent. */
  readonly method?: "PATCH" | "DELETE";
  readonly path: string;
  readonly status: string;
}

/** A request of the frame that a session holds on its way. */
interface HeldWrite {
  arrived(): Promise<void>;
  letGo(): Promise<void>;
  end(): Promise<void>;
}

/** What a session gives its steps: the application, the frame of its cluster, `kubectl` on it, and a namespace of theirs. */
export interface PauseStepInputs {
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  readonly kubectl: (args: string[], options?: { readonly input?: string }) => string;
  readonly namespace: string;
  /** Prints a write of the steps in the record of the session. */
  readonly wrote: (what: string) => void;
  /**
   * One step of the session. `run` gives the requests that are no GET that it must have sent, whole and in their order,
   * and the session fails on any other, on an error and on an answer that is no success but those named; it then closes
   * the notifications.
   */
  readonly step: (run: () => Promise<readonly NamedRequest[]>, answers?: readonly StepAnswer[]) => Promise<void>;
  /** The confirmation of an action and the notifications of the host, by the functions of `actions-page.ts`. */
  readonly dialog: {
    readonly confirm: (dialog: Locator, label: string) => Promise<void>;
    readonly cancel: (dialog: Locator) => Promise<void>;
    readonly untilState: (dialog: Locator, state: string) => Promise<string>;
    readonly notificationsOf: (frame: Frame) => Promise<{ readonly status: string; readonly text: string }[]>;
  };
}

/** What the session of the actions on the definitions gives beside it. */
interface PauseCaseInputs extends PauseStepInputs {
  /** Makes the objects of the steps in their namespace, in the place of what it holds, and removes it with them. */
  readonly apply: (namespace: string, objects: readonly KubeObject[]) => void;
  readonly remove: (namespace: string) => void;
  /** Holds the next PATCH of the frame at a path before it leaves. */
  readonly hold: (path: string) => Promise<HeldWrite>;
}

/** What the restricted session gives: a Cluster of the fixtures that its identity reads and may not patch. */
interface RestrictedPauseInputs extends Omit<PauseStepInputs, "wrote"> {
  readonly cluster: string;
  /** Gives the identity the access of the case, in a frame that has it. */
  readonly ready: () => Promise<unknown>;
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CLUSTERS = "clusters.v1beta2.cluster.x-k8s.io";
const NONE: PauseForms = { field: null, annotation: null };
// A value of the annotation that says that the steps read it and never write one of their own in its place.
const BY_HAND = "by-hand";

// The words of the views, written by hand (SPEC-0019, "What the confirmation says").
const CHANGED = "The pause changed while you were here.";
const PAUSE_LINES = [
  "Cluster API stops working on this Cluster: no machine is created, replaced, repaired or deleted, and no upgrade goes on.",
  "The workload cluster, and what runs on it, keeps running.",
  "What is asked meanwhile, a deletion too, waits, and starts at the resume.",
];
const RESUME_FIELD_LINES = [
  "Cluster API works on this Cluster again. What waited starts at once, all together.",
  "A new pause stops what has started where it is, and brings nothing back.",
];
const TOPOLOGY_DEFAULTS = "The API server may also fill in defaults of its class that this Cluster does not have yet.";
const NOTIFICATIONS: Readonly<Record<PauseVerb, (name: string) => string>> = {
  pause: (name) => `Asked to pause Cluster ${name}. Its details say which objects have stopped.`,
  resume: (name) => `Asked to resume Cluster ${name}.`,
};
const LABELS: Readonly<Record<PauseVerb, string>> = { pause: "Pause", resume: "Resume" };

/** The steps that the cases on the definitions, those on the real project and that of the restricted session share. */
export function pauseSteps(inputs: Omit<PauseStepInputs, "wrote">, wrote: (what: string) => void = () => undefined) {
  const { opened, kubectl, namespace, step, dialog: page } = inputs;

  function read(name: string): KubeObject {
    return JSON.parse(kubectl(["get", CLUSTERS, name, "--namespace", namespace, "--output", "json"])) as KubeObject;
  }

  // Another client writes the forms of the pause: each that is not as given, in one merge patch.
  function setForms(name: string, forms: PauseForms, ...args: string[]) {
    const { field, annotation } = formsOf(read(name));
    const patch = {
      ...(field === forms.field ? {} : { spec: { paused: forms.field } }),
      ...(annotation === forms.annotation
        ? {}
        : { metadata: { annotations: { [PAUSED_ANNOTATION]: forms.annotation } } }),
    };

    if (Object.keys(patch).length === 0) return;
    kubectl([
      ...["patch", CLUSTERS, name, "--namespace", namespace, "--type", "merge"],
      ...["--patch", JSON.stringify(patch), ...args],
    ]);
    wrote(`the pause of Cluster ${namespace}/${name}: ${JSON.stringify(forms)}`);
  }

  // The places of the actions

  // The details over the page of the Clusters, opened by a click on the name in the list.
  async function fromList(name: string): Promise<Locator> {
    const { frame } = opened();
    const drawer = frame.getByTestId("capi-cluster-details");

    await openExtensionPage(frame, "clusters");
    await drawer.waitFor({ state: "detached", ...viewTimeout });
    await frame.getByTestId("capi-cluster-name").getByText(name, { exact: true }).click(viewTimeout);
    await until(`the details of ${name}`, async () => (await titleOf(drawer)) === `Cluster: ${name}`);
    return drawer;
  }

  // The details of the root of its tree, by their address.
  async function fromTree(name: string): Promise<Locator> {
    const { frame } = opened();

    await openTree(frame, namespace, name, { details: `cluster.x-k8s.io/Cluster/${name}` });
    await until(
      `the details of the root of the tree of ${name}`,
      async () => (await titleOf(detailsOf(frame))) === `Cluster: ${name}`,
    );
    return detailsOf(frame);
  }

  // The forms that a view shows, by the line that says how the Cluster is paused, which names each form that is there.
  async function untilForms(view: Locator, { field, annotation }: PauseForms) {
    const line = view.getByTestId("capi-details-pause");

    await until(`the view to show the pause ${JSON.stringify({ field, annotation })}`, async () => {
      const words = (await line.count()) === 0 ? "" : ((await line.first().textContent()) ?? "");

      return (
        words.includes("spec.paused") === (field === true) &&
        words.includes(PAUSED_ANNOTATION) === (annotation !== null)
      );
    });
  }

  // The actions that the toolbar of a drawer offers, and whether the line of the pause ends with its button (P2).
  async function untilOffered(drawer: Locator, icons: readonly PauseVerb[], text = icons.includes("resume")) {
    await expect
      .poll(
        async () => ({
          pause: await drawer.getByTestId(PAUSE_ICON).count(),
          resume: await drawer.getByTestId(RESUME_ICON).count(),
          text: await drawer.getByTestId(RESUME_TEXT).count(),
        }),
        { ...viewTimeout, message: "the actions that the details offer" },
      )
      .toEqual({
        pause: Number(icons.includes("pause")),
        resume: Number(icons.includes("resume")),
        text: Number(text),
      });
  }

  // The row "Paused objects", once it says what is expected; undefined, no row.
  async function untilRow(view: Locator, expected: PausedRow | undefined) {
    const row = view.getByTestId(PAUSED_OBJECTS);

    await expect
      .poll(async () => ((await row.count()) === 0 ? undefined : pausedRowOf((await row.textContent()) ?? "")), {
        ...viewTimeout,
        message: "the row Paused objects",
      })
      .toEqual(expected);
  }

  // The confirmation

  async function open(control: Locator): Promise<Locator> {
    const dialog = opened().frame.getByTestId(ACTION);

    await control.click(viewTimeout);
    await dialog.waitFor(viewTimeout);
    return dialog;
  }

  // Waits until the confirmation says each of these lines, since what waits is said once every kind was read.
  async function untilSays(dialog: Locator, lines: readonly (string | RegExp)[]) {
    await expect
      .poll(
        async () => {
          const words = ((await dialog.textContent()) ?? "").replace(/\s+/g, " ");

          return lines
            .filter((line) => (typeof line === "string" ? !words.includes(line) : !line.test(words)))
            .map(String);
        },
        { ...viewTimeout, message: "the lines that the confirmation does not say" },
      )
      .toEqual([]);
  }

  const isOn = (dialog: Locator): Promise<boolean> => dialog.getByTestId(ACTION_CONFIRM).isEnabled();

  // The button stays off with one letter of the name wrong, and Enter sends nothing: the Cluster is as it was (P5).
  async function typeName(dialog: Locator, name: string) {
    const before = read(name);
    const field = dialog.getByTestId(ACTION_NAME);

    expect(await page.untilState(dialog, "name-to-type")).toContain(`Type ${name} to confirm.`);
    await field.fill(`${name.slice(0, -1)}${name.endsWith("x") ? "y" : "x"}`);
    await field.press("Enter");
    await page.untilState(dialog, "name-to-type");
    expect(await isOn(dialog), "the button with one letter of the name wrong").toBe(false);
    expect(read(name).metadata.resourceVersion, "the version of the Cluster").toBe(before.metadata.resourceVersion);
    await field.fill(name);
  }

  // The end of an accepted write: the confirmation closes, and one notification says what was asked (G7).
  async function ended(dialog: Locator, verb: PauseVerb, name: string) {
    await dialog.waitFor({ state: "detached", ...viewTimeout });
    await expect
      .poll(() => page.notificationsOf(opened().frame), { timeout: 10 * 1000, interval: 100, message: "what was told" })
      .toEqual([{ status: "ok", text: NOTIFICATIONS[verb](name) }]);
  }

  // The Cluster after an accepted write: neither form after a resume, the field after a pause, and all the rest as it was.
  function expectWritten(verb: PauseVerb, before: KubeObject) {
    const after = read(before.metadata.name);

    expect(formsOf(after)).toEqual(verb === "resume" ? NONE : { ...formsOf(before), field: true });
    expect(changedBesidePause(before, after)).toEqual([]);
  }

  // An action from its control to its end, as one step: its confirmation, its one PATCH, its notification, the object.
  async function act(
    verb: PauseVerb,
    name: string,
    control: Locator,
    lines: readonly (string | RegExp)[],
    { typed = false } = {},
  ) {
    const before = read(name);

    await step(async () => {
      const dialog = await open(control);

      expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`${LABELS[verb]} Cluster ${name}`);
      await untilSays(dialog, [`PATCH Cluster ${namespace}/${name}`, ...writtenLines(verb, before), ...lines]);
      if (typed) await typeName(dialog, name);
      else expect(await dialog.getByTestId(ACTION_NAME).count(), "the field of the name").toBe(0);
      await page.confirm(dialog, LABELS[verb]);
      await ended(dialog, verb, name);
      return requestsOfPause(verb, before);
    });
    expectWritten(verb, before);
  }

  return {
    read,
    setForms,
    fromList,
    fromTree,
    untilForms,
    untilOffered,
    untilRow,
    open,
    untilSays,
    isOn,
    ended,
    expectWritten,
    act,
  };
}

/** Registers the cases of D1 to D3, and the refusal of a policy of D5, in the `describe` that calls it. */
export function pauseCases(inputs: PauseCaseInputs): void {
  const { opened, kubectl, namespace, wrote, step, hold, dialog: page } = inputs;
  const { healthy, paused, deleting } = STEP_CLUSTERS;
  const objects = pauseObjects(
    ["healthy", "paused", "deleting"].map((state) =>
      readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state)),
    ),
    namespace,
  );
  const steps = pauseSteps(inputs, wrote);
  const { read, setForms, fromList, untilForms, untilOffered, untilRow, open, untilSays, isOn, act } = steps;

  const counted = (cluster: string, place: "list" | "tree") => namesOf(countedObjects(objects, cluster, place));
  // The row of a pause that these objects say, and the others not yet.
  const rowOf = (all: readonly string[], saying: readonly string[], treeCounts: boolean): PausedRow => ({
    said: saying.length,
    all: all.length,
    still: [],
    notYet: all.filter((name) => !saying.includes(name)),
    doNotSay: [],
    treeCounts,
  });

  // Writes the condition Paused of a Machine, as its controller would.
  function say(machine: string, status: "True" | "False") {
    const args = ["machines.v1beta2.cluster.x-k8s.io", machine, "--namespace", namespace];
    const object = JSON.parse(kubectl(["get", ...args, "--output", "json"])) as KubeObject;
    const conditions = withPaused(object, status, new Date().toISOString().replace(/\.\d+Z$/, "Z"));

    kubectl([
      ...["patch", ...args, "--subresource", "status", "--type", "merge"],
      ...["--patch", JSON.stringify({ status: { conditions } })],
    ]);
    wrote(`Paused ${status} in the status of Machine ${machine}`);
  }

  function removePolicy() {
    for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
      kubectl(["delete", `${kind}.admissionregistration.k8s.io`, PAUSE_POLICY, "--ignore-not-found"]);
    }
  }

  describe("the pause of a Cluster (SPEC-0019)", () => {
    const machine = counted(healthy, "list")
      .find((name) => name.startsWith("Machine "))
      ?.slice("Machine ".length) as string;

    beforeAll(async () => {
      const { frame } = opened();

      // What a run that was killed left goes first: the policy could refuse the objects.
      removePolicy();
      inputs.apply(namespace, objects);
      wrote(`applied ${objects.length} objects in ${namespace}`);
      await openExtensionPage(frame, "clusters");
      await selectNamespaces(frame, [namespace]);
    }, stepTimeout);

    afterAll(async () => {
      const { frame } = opened();

      removePolicy();
      try {
        // The frame leaves the namespace before it goes.
        await openExtensionPage(frame, "clusters");
        await selectNamespaces(frame, ["default"]);
      } finally {
        inputs.remove(namespace);
      }
    }, 600 * 1000);

    it(
      "D1: pauses a Cluster from the toolbar of its details over the list, by the mouse: the field alone is written, the toolbar turns to Resume, no object says it yet, and one that says it is counted (scenario 1; P1, P2, P4, P6)",
      async () => {
        const all = counted(healthy, "list");
        const drawer = await fromList(healthy);

        await untilOffered(drawer, ["pause"]);
        await untilRow(drawer, undefined);
        await act("pause", healthy, drawer.getByTestId(PAUSE_ICON), [...PAUSE_LINES, TOPOLOGY_DEFAULTS]);
        await untilOffered(drawer, ["resume"]);
        await untilForms(drawer, { field: true, annotation: null });
        await untilRow(drawer, rowOf(all, [], true));

        say(machine, "True");
        await untilRow(drawer, rowOf(all, [`Machine ${machine}`], true));

        // Somebody else resumes it: the object that says it still is named, and none once it does not (P6).
        setForms(healthy, NONE);
        await untilOffered(drawer, ["pause"]);
        await untilRow(drawer, { ...rowOf(all, [], true), said: 1, still: [`Machine ${machine}`], notYet: [] });
        say(machine, "False");
        await untilRow(drawer, undefined);
      },
      stepTimeout,
    );

    it(
      "D1: pauses it from the root of its tree by the keyboard alone, where every object is counted, and the focus goes to the icon that takes the place of the one pressed (scenario 1; P1, P2, P6)",
      async () => {
        const { session, frame } = opened();
        const { keyboard } = session.window;
        const all = counted(healthy, "tree");
        const held = () => frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");
        const tabTo = async (testId: string) => {
          for (let presses = 0; (await held()) !== testId; presses++) {
            if (presses === 200) throw new Error(`200 presses of Tab did not reach ${testId}`);
            await keyboard.press("Tab");
          }
        };

        setForms(healthy, NONE);

        const before = read(healthy);
        const tree = await openTree(frame, namespace, healthy);
        const drawer = detailsOf(frame);

        // The search of the page gives the frame the focus of the window; every step after it is a key.
        await frame.getByTestId("capi-tree-page").locator('input[placeholder^="Search"]').click(viewTimeout);
        for (let presses = 0; !(await activeOf(tree)).focused; presses++) {
          if (presses === 20) throw new Error("20 presses of Tab did not reach the tree");
          await keyboard.press("Tab");
        }
        await keyboard.press("Home");
        await keyboard.press("Enter");
        await until("the details of the root", async () => (await titleOf(drawer)) === `Cluster: ${healthy}`);
        await untilOffered(drawer, ["pause"]);

        await step(async () => {
          const dialog = frame.getByTestId(ACTION);

          await tabTo(PAUSE_ICON);
          await keyboard.press("Enter");
          await dialog.waitFor(viewTimeout);
          await untilSays(dialog, [...writtenLines("pause", before), ...PAUSE_LINES]);
          await page.untilState(dialog, "ready");
          await tabTo(ACTION_CONFIRM);
          await keyboard.press("Enter");
          await steps.ended(dialog, "pause", healthy);
          await untilOffered(drawer, ["resume"]);
          await until("the icon Resume to hold the focus", async () => (await held()) === RESUME_ICON);
          return requestsOfPause("pause", before);
        });
        steps.expectWritten("pause", before);
        await untilRow(drawer, rowOf(all, [], false));
        say(machine, "True");
        await untilRow(drawer, rowOf(all, [`Machine ${machine}`], false));
        say(machine, "False");
      },
      stepTimeout,
    );

    it(
      "D2: resumes a Cluster that both forms pause from the text button of the panel in the details of the host, which has no Pause, with one PATCH, and neither form is there after it (P1, P2, P4, P6)",
      async () => {
        const { frame } = opened();
        const host = frame.locator(".KubeObjectDetails");
        const panel = host.getByTestId("capi-cluster-details-view");
        const all = counted(paused, "list");
        const both = { field: true, annotation: BY_HAND };

        setForms(paused, both);
        await hostLists(frame, { group: "cluster.x-k8s.io", plural: "clusters" }, namespace, [paused]);
        await navigateCluster(frame, `?kube-details=${encodeURIComponent(clusterPath(read(paused)))}`);
        await untilForms(panel, both);
        // The toolbar there is that of the host: the text button alone.
        await untilOffered(host, [], true);
        await untilRow(panel, rowOf(all, all, true));
        await act("resume", paused, panel.getByTestId(RESUME_TEXT), [
          ...RESUME_FIELD_LINES,
          "Nothing read here says that it waits. Other work can still start.",
          "The tree reads more.",
          "The topology may change more: what changed in the Cluster or in its class is not listed here.",
          TOPOLOGY_DEFAULTS,
        ]);
        await untilOffered(host, []);
        // No controller runs, so each object goes on saying what its status says.
        await untilRow(panel, { ...rowOf(all, all, true), still: all });
        await host.locator('.drawer-title [data-icon-name="close"]').click();
        await host.waitFor({ state: "detached", ...viewTimeout });
      },
      stepTimeout,
    );

    it(
      "D2: turns the button off when somebody takes the annotation away, or adds it, while the confirmation of Resume is open, and writes what is there now once it is shown (scenario 6; P1, P4)",
      async () => {
        const both = { field: true, annotation: BY_HAND };
        const field = { field: true, annotation: null };

        for (const { from, then } of [
          { from: both, then: field },
          { from: field, then: both },
        ]) {
          setForms(paused, from);

          const drawer = await fromList(paused);

          await untilForms(drawer, from);
          await step(async () => {
            const first = writtenLines("resume", read(paused));
            const dialog = await open(drawer.getByTestId(RESUME_ICON));

            await untilSays(dialog, first);
            await page.untilState(dialog, "ready");
            setForms(paused, then);

            const now = read(paused);

            expect(await page.untilState(dialog, "changed")).toContain(CHANGED);
            expect(await isOn(dialog), "the button over a pause that changed").toBe(false);
            // What was shown stays until the user takes what is there now.
            await untilSays(dialog, first);

            const use = dialog.getByTestId(ACTION_USE);

            expect(((await use.textContent()) ?? "").trim()).toBe("Show it as it is now");
            await use.click(viewTimeout);
            await page.untilState(dialog, "ready");
            await untilSays(dialog, writtenLines("resume", now));
            expect(((await dialog.textContent()) ?? "").includes(`metadata.annotations[${PAUSED_ANNOTATION}]`)).toBe(
              then.annotation !== null,
            );
            await page.confirm(dialog, "Resume");
            await steps.ended(dialog, "resume", paused);
            return requestsOfPause("resume", now);
          });
          expect(formsOf(read(paused))).toEqual(NONE);
          await untilOffered(drawer, ["pause"]);
        }
      },
      stepTimeout,
    );

    it(
      "D2: writes nothing over a form that somebody takes away, or adds, while the PATCH of Resume is on its way, and says that the pause changed (scenario 6; P1)",
      async () => {
        const { frame } = opened();
        const other = "freelens-capi-pause-steps";
        const both = { field: true, annotation: BY_HAND };
        const field = { field: true, annotation: null };

        // An annotation of its own, so that the test of the one that is not there has where to look ("The requests").
        kubectl(["annotate", CLUSTERS, paused, `${other}=held`, "--namespace", namespace, "--overwrite"]);
        wrote(`the annotation ${other} on Cluster ${paused}`);
        for (const { from, then } of [
          { from: both, then: field },
          { from: field, then: both },
        ]) {
          setForms(paused, from);

          const before = read(paused);
          const drawer = await fromList(paused);

          await untilForms(drawer, from);
          await step(async () => {
            const dialog = await open(drawer.getByTestId(RESUME_ICON));

            await untilSays(dialog, writtenLines("resume", before));
            await page.untilState(dialog, "ready");

            const held = await hold(clusterPath(before));

            try {
              await page.confirm(dialog, "Resume");
              await held.arrived();
              setForms(paused, then);
              await held.letGo();
              expect(await page.untilState(dialog, "changed")).toContain(CHANGED);
              expect(await isOn(dialog), "the button after a write that found another pause").toBe(false);
            } finally {
              await held.end();
            }
            expect(await page.notificationsOf(frame), "the notifications of a write that wrote nothing").toEqual([]);
            await page.cancel(dialog);
            return requestsOfPause("resume", before);
          }, [{ path: clusterPath(before), status: "422" }]);
          expect(formsOf(read(paused)), "the pause that somebody else left").toEqual(then);
        }
        kubectl(["annotate", CLUSTERS, paused, `${other}-`, "--namespace", namespace]);
      },
      stepTimeout,
    );

    it(
      "D2: says that nothing is left to do when somebody pauses the Cluster while the confirmation of Pause is open, and offers nothing (scenario 6; P2)",
      async () => {
        setForms(healthy, NONE);

        const drawer = await fromList(healthy);

        await untilForms(drawer, NONE);
        await step(async () => {
          const dialog = await open(drawer.getByTestId(PAUSE_ICON));

          await page.untilState(dialog, "ready");
          setForms(healthy, { field: true, annotation: null });
          expect(await page.untilState(dialog, "changed")).toContain("This Cluster is paused already.");
          expect(await dialog.getByTestId(ACTION_USE).count(), "the button that shows it as it is now").toBe(0);
          expect(await isOn(dialog)).toBe(false);
          await page.cancel(dialog);
          return [reviewOfPause(read(healthy))];
        });
      },
      stepTimeout,
    );

    it(
      "D3: warns first of a move when clusterctl set the field, and asks for the name of the Cluster, which one wrong letter does not give (scenario 3; P4, P5)",
      async () => {
        const warning = "clusterctl set this pause, as it does while it moves a Cluster to another management cluster.";

        setForms(healthy, NONE);
        setForms(healthy, { field: true, annotation: null }, "--field-manager=clusterctl");

        const drawer = await fromList(healthy);

        await untilForms(drawer, { field: true, annotation: null });
        await act(
          "resume",
          healthy,
          drawer.getByTestId(RESUME_ICON),
          // The warning comes before what happens then.
          [
            warning,
            "3 are here now.",
            new RegExp(`${warning}.*Cluster API works on this Cluster again\\.`),
            "Set by clusterctl.",
          ],
          { typed: true },
        );
        await untilOffered(drawer, ["pause"]);
      },
      stepTimeout,
    );

    it(
      "D3: pauses a Cluster that is being deleted with no name to type, saying that its deletion waits and is not cancelled, and asks for the name to resume it, saying that it goes on at once (scenario 4; P3, P4, P5)",
      async () => {
        setForms(deleting, NONE);

        const drawer = await fromList(deleting);

        await untilOffered(drawer, ["pause"]);
        await act("pause", deleting, drawer.getByTestId(PAUSE_ICON), [
          ...PAUSE_LINES,
          "Its deletion stops where it is, and goes on at the resume. What was already asked of the infrastructure goes on. The deletion is not cancelled, and nothing can cancel it.",
        ]);
        await untilOffered(drawer, ["resume"]);
        await act(
          "resume",
          deleting,
          drawer.getByTestId(RESUME_ICON),
          [
            "This Cluster is being deleted: its deletion goes on at once, and takes its machines.",
            /Being deleted: [^.]*MachineDeployment freelens-capi-deleting-md-0-8dcql, with its Machine\b/,
          ],
          { typed: true },
        );
        await untilOffered(drawer, ["pause"]);
      },
      stepTimeout,
    );

    it(
      "D5: keeps the sentence of a policy that refuses the pause in the confirmation, with no notification and nothing written (P8; SPEC-0018, G7)",
      async () => {
        const { frame } = opened();

        setForms(healthy, NONE);
        kubectl(["create", "--filename", "-"], {
          input: JSON.stringify({ apiVersion: "v1", kind: "List", items: pausePolicyObjects(namespace, healthy) }),
        });
        wrote(`created the policy ${PAUSE_POLICY} and its binding`);
        try {
          // The API server takes a policy up some seconds after its creation: a dry run of `kubectl` says when.
          await until("the policy to refuse a dry run", async () => {
            try {
              kubectl([
                ...["patch", CLUSTERS, healthy, "--namespace", namespace, "--type", "merge"],
                ...["--patch", JSON.stringify({ spec: { paused: true } }), "--dry-run=server"],
              ]);
              return false;
            } catch (error) {
              return String(error).includes(PAUSE_POLICY_WORDS);
            }
          });

          const before = read(healthy);
          const drawer = await fromList(healthy);

          await untilForms(drawer, NONE);
          await step(async () => {
            const dialog = await open(drawer.getByTestId(PAUSE_ICON));

            await page.confirm(dialog, "Pause");

            const said = await page.untilState(dialog, "refused");

            expect(said).toContain("The API server refused this. Nothing was written.");
            expect(said).toContain(PAUSE_POLICY_WORDS);
            expect(await page.notificationsOf(frame), "the notifications of a refusal").toEqual([]);
            await page.cancel(dialog);
            return requestsOfPause("pause", before);
          }, [{ path: clusterPath(before), status: "422" }]);
          expect(read(healthy).metadata.resourceVersion, "the version of the Cluster").toBe(
            before.metadata.resourceVersion,
          );
          await untilOffered(drawer, ["pause"]);
        } finally {
          removePolicy();
        }
      },
      stepTimeout,
    );
  });
}

/** Registers the case of D5 for a user who may only read, in the restricted session. */
export function restrictedPauseCase(inputs: RestrictedPauseInputs): void {
  const { opened, namespace, cluster, ready, step, dialog: page } = inputs;
  const { read, fromList, untilOffered, open, isOn } = pauseSteps(inputs);

  it(
    "case 64: an identity that reads a Cluster and may not patch it: the confirmation of Pause names the permission that is missing, its button stays off, and nothing is written (SPEC-0019, scenario 5, P8; SPEC-0018, G6)",
    async () => {
      await ready();
      await openExtensionPage(opened().frame, "clusters");
      await selectNamespaces(opened().frame, [namespace]);

      const before = read(cluster);
      const drawer = await fromList(cluster);

      await untilOffered(drawer, ["pause"]);
      await step(async () => {
        const dialog = await open(drawer.getByTestId(PAUSE_ICON));

        expect(await page.untilState(dialog, "not-allowed")).toBe(
          `Your account may not patch clusters in the namespace ${namespace}.`,
        );
        expect(await isOn(dialog), "the button of who may not patch").toBe(false);
        await page.cancel(dialog);
        return [reviewOfPause(before)];
      });
      expect(read(cluster).metadata.resourceVersion, "the version of the Cluster").toBe(
        before.metadata.resourceVersion,
      );
    },
    stepTimeout,
  );
}
