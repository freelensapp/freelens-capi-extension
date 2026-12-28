/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the form that creates a Cluster (SPEC-0024, D1 to D4, scenario 7 of D5, R1, R2), in a module of their own:
// the sessions `actions` and `actions-real` register each group in one line, on the app that they opened. Scenario 5 of
// D5, of an identity that may not create, is in `clusters-restricted.tests.ts`, which has that identity. Its name does
// not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// `creationSteps` goes after every other case of the session `actions` but its check of Safety: it applies the objects of
// `creation-objects.ts` in a namespace of their own, sets the filter of the host to it, and removes them at its end, also
// when a step failed, with the filter on `default`. No controller and no webhook of the project runs there, so no
// variable is judged and no default is added: a form that leaves out a variable with a default at its top is Unchecked,
// its button off (P10), and each step writes them, but the one that looks at that.
//
// At the end of each step the requests that are no GET are one review for each namespace, dry runs, and the POSTs that the
// step names (`creationRequestProblems`), and the session is told of them, so that its own check of Safety expects them.

import { closeSync, existsSync, fstatSync, openSync, readSync, statSync } from "node:fs";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import {
  ACTION_CONFIRM,
  closeNotifications,
  confirmationOf,
  notificationsOf,
  stateOf,
  untilState,
} from "./actions-page";
import { clusterClassDetailsOf, openClusterClassesPage } from "./cluster-classes-page";
import { clusterDetailsOf, openClusterDetails } from "./cluster-topology-page";
import {
  addedLines,
  appliedBeforeReplaced,
  createdClusterProblems,
  creationRequestProblems,
  creationRequestsOf,
  leakProblems,
  objectOfPane,
  sentValueProblems,
} from "./creation-checks";
import {
  bodyOf,
  CREATION_CLASS,
  CREATION_NAMESPACE,
  CREATION_PATCH,
  CREATION_POLICY,
  CREATION_POLICY_WORDS,
  CREATION_SET,
  CREATION_SET_LABELS,
  classWithVariables,
  creationObjects,
  creationPolicyObjects,
  FILLED_VALUES,
  LEAST_VALUES,
  PATCH_VARIABLE,
  POLICY_REGION,
  readyStatusOf,
  TYPED_ALONE,
  TYPED_VERSION,
  WRONG_VALUES,
} from "./creation-objects";
import {
  CREATION_IDS,
  cancelForm,
  choose,
  clustersPathOf,
  confirmCreate,
  controlOf,
  formOpened,
  goneForm,
  openFormOfPage,
  openMoreVariables,
  paneOf,
  ROWS,
  rowOf,
  turnBox,
  typeIn,
  typeJson,
  untilSaid,
  variableRow,
  widerThanTheirPlace,
  wordsOf,
} from "./creation-page";
import {
  extensionPageAddress,
  holdRequest,
  openExtensionPage,
  selectNamespaces,
  untilQuiet,
} from "./extension-helpers";
import { movedTo } from "./large-cluster";
import { LIST_HEAD } from "./list-search";
import { requestsBetween } from "./request-checks";
import { until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession, RealProjectSession, TierSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { ReadNotification } from "./actions-page";
import type { CreationRequest } from "./creation-checks";
import type { BodyOf } from "./creation-objects";
import type { ExpectedWriteAnswer } from "./expected-refusals";
import type { AppSession, SentRequest } from "./extension-helpers";

/** What the pull request of the actions adds to the application of a session, for the answers to a write (SPEC-0018, "Tests"). */
export interface WriteAnswers {
  expectWriteAnswers(expected: readonly ExpectedWriteAnswer[]): () => void;
  writeAnswersLeftOut(): string[];
}

/** What a session gives the steps, each as a function: it is there once the hooks of the session ran. */
export interface CreationSteps<Cluster extends TierSession = DefinitionsSession> {
  readonly session: () => AppSession & WriteAnswers;
  readonly frame: () => Frame;
  /** The requests of the frame, each that is no GET with its body (`recordRequests`). */
  readonly recorder: () => { requests(): (SentRequest & { readonly body?: string })[] };
  readonly cluster: () => Cluster;
  /** Tells the session of the requests that are no GET that a step was found to have sent rightly. */
  readonly named: (requests: readonly CreationRequest[]) => void;
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CLUSTERS = "clusters.v1beta2.cluster.x-k8s.io";
const CLUSTER_CLASSES = "clusterclasses.v1beta2.cluster.x-k8s.io";

// The words of the form, written by hand and never taken from those of the code under test.
const asked = (namespace: string, name: string) =>
  `Asked for the Cluster ${namespace}/${name}. Its details show how far it is.`;
const NOT_CHECKED = (namespace: string, name: string) =>
  `The Cluster ${namespace}/${name} was created, but its ClusterClass was not ready at that moment: its variables were not checked, and no default was added. Cluster API checks them once the class is ready: see its details.`;
const REFUSED = "The API server refused this. Nothing was written.";
const REFUSED_BY_CHECK = "The cluster would refuse this. Nothing was written.";
const UNCHECKED = "The cluster would create it without checking its variables.";
const NOT_KNOWN = "The cluster did not say whether it was created";
const OLDER_STATUS = "This ClusterClass changed, and Cluster API has not read the change yet.";

const isDryRun = (query: URLSearchParams) => query.get("dryRun") === "All";

// The two groups share these

interface Step {
  readonly namespaces: readonly string[];
  readonly creates: number;
  /** How many times it opens the form, which asks for the permission each time: once when it does not say. */
  readonly forms?: number;
  /** The answers to a POST that are no success: that of the create, or that of the check, any number of times each. */
  readonly answers?: readonly { readonly of: "create" | "check"; readonly status: string }[];
}

function sharedBy<Cluster extends TierSession>(app: CreationSteps<Cluster>) {
  const frameHost = () => new URL(app.frame().url()).host;

  // A step of a case, with every request that is no GET that the frame sends in it and the answers to them that are no
  // success; `run` ends once its checks passed.
  async function step({ namespaces, creates, forms, answers = [] }: Step, run: () => Promise<void>) {
    const session = app.session();
    const recorder = app.recorder();
    const leftOutBefore = session.writeAnswersLeftOut().length;
    const end = session.expectWriteAnswers(
      answers.flatMap(({ of, status }) =>
        namespaces.map((namespace) => ({
          frameHost: frameHost(),
          method: "POST" as const,
          path: clustersPathOf(namespace),
          ...(of === "check" ? { query: "?dryRun=All" } : {}),
          status,
        })),
      ),
    );
    const since = Date.now();

    try {
      await run();
      await untilQuiet(recorder, since);

      const requests = creationRequestsOf(requestsBetween(recorder.requests(), since));

      expect(creationRequestProblems(requests, { namespaces, creates, forms })).toEqual([]);
      app.named(requests);
      expect(await session.newErrors()).toEqual([]);
      expect(
        [
          ...new Set(
            session
              .writeAnswersLeftOut()
              .slice(leftOutBefore)
              .map((each) => each.split(" ")[0]),
          ),
        ].sort(),
        "the answers to a write that are no success",
      ).toEqual([...new Set(answers.map(({ status }) => status))].sort());
      await closeNotifications(app.frame());
    } finally {
      end();
    }
  }

  function read(resource: string, namespace: string, name: string): KubeObject {
    return JSON.parse(
      app.cluster().kubectl(["get", resource, name, "--namespace", namespace, "--output", "json"]),
    ) as KubeObject;
  }

  function isThere(resource: string, namespace: string, name: string): boolean {
    const args = ["get", resource, name, "--namespace", namespace, "--ignore-not-found", "--output", "name"];

    return app.cluster().kubectl(args).trim() !== "";
  }

  function remove(resource: string, namespace: string, name: string, seconds = 60) {
    app
      .cluster()
      .kubectl(
        [
          "delete",
          resource,
          name,
          "--namespace",
          namespace,
          "--ignore-not-found",
          "--wait",
          "--timeout",
          `${seconds}s`,
        ],
        { timeout: (seconds + 30) * 1000 },
      );
  }

  async function openPage(): Promise<Locator> {
    const frame = app.frame();

    await openExtensionPage(frame, "clusters");

    const page = frame.getByTestId("capi-clusters-page");

    await page.locator(LIST_HEAD).waitFor(viewTimeout);
    return page;
  }

  // The form from the button of the details of a class, on its page.
  async function openFormOfClass(namespace: string, name: string): Promise<Locator> {
    const frame = app.frame();

    await openClusterClassesPage(frame, { details: `${namespace}/${name}` });
    await clusterClassDetailsOf(frame, name);
    await frame.getByTestId(CREATION_IDS.classButton).click(viewTimeout);
    return formOpened(frame);
  }

  async function told(expected: readonly ReadNotification[]) {
    await expect
      .poll(() => notificationsOf(app.frame()), { timeout: 15 * 1000, interval: 100, message: "the notifications" })
      .toEqual(expected);
  }

  return { step, read, isThere, remove, openPage, openFormOfClass, told };
}

/** Registers D1 to D4, and scenario 7 of D5, for the session `actions`. */
export function creationSteps(app: CreationSteps): void {
  const { step, read, isThere, remove, openPage, openFormOfClass, told } = sharedBy(app);
  const NAMESPACE = CREATION_NAMESPACE;
  const HERE = { namespaces: [NAMESPACE] };

  // The three variables that a create that passes must have here, `region` as the class requires it.
  async function fillLeast(dialog: Locator, { region = "eu-west", tier = "gold" } = {}) {
    await choose(app.frame(), variableRow("region"), region);
    await openMoreVariables(dialog, "maxPods");
    await typeIn(dialog, variableRow("maxPods"), "50");
    await typeIn(dialog, variableRow("tier"), tier);
  }

  // The whole form for a create that passes. The name goes last, so that no check goes before the form is whole.
  async function fill(dialog: Locator, name: string, values: { region?: string; tier?: string } = {}) {
    await typeIn(dialog, ROWS.version, TYPED_VERSION);
    await fillLeast(dialog, values);
    await typeIn(dialog, ROWS.name, name);
  }

  // The pane holds the body that the step expects, and that is the one that was sent and that the cluster has.
  async function expectPane(dialog: Locator, expected: BodyOf) {
    expect(objectOfPane(await paneOf(dialog)), "the object of the pane").toEqual(bodyOf(expected));
  }

  function expectCreated(expected: BodyOf) {
    const { name, namespace = NAMESPACE } = expected;

    expect(createdClusterProblems(bodyOf(expected), read(CLUSTERS, namespace, name)), `the Cluster ${name}`).toEqual(
      [],
    );
  }

  // The page of the Clusters with no details open, before the Cluster of a step goes.
  async function removeCluster(name: string) {
    await openPage();
    remove(CLUSTERS, NAMESPACE, name);
  }

  function removePolicy() {
    for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
      app.cluster().kubectl(["delete", `${kind}.admissionregistration.k8s.io`, CREATION_POLICY, "--ignore-not-found"]);
    }
  }

  function createByHand(name: string, region = "eu-west", ...args: string[]) {
    const values = LEAST_VALUES.map((each) => (each.name === "region" ? { ...each, value: region } : each));

    app.cluster().kubectl(["create", "--filename", "-", ...args], { input: JSON.stringify(bodyOf({ name, values })) });
  }

  describe("the form that creates a Cluster (SPEC-0024)", () => {
    beforeAll(async () => {
      // What a run that was killed left goes first.
      removePolicy();
      removeObjects(app.cluster(), NAMESPACE);
      applyObjects(app.cluster(), NAMESPACE, creationObjects());
      await openPage();
      await selectNamespaces(app.frame(), [NAMESPACE]);
    }, stepTimeout);

    afterAll(async () => {
      // The frame leaves the namespace before it goes, so that no watch of it ends with an error.
      const failures: unknown[] = [];

      try {
        const dialog = confirmationOf(app.frame());

        if ((await dialog.count()) > 0) await cancelForm(dialog);
        await openPage();
        await selectNamespaces(app.frame(), ["default"]);
      } catch (error) {
        failures.push(error);
      }
      for (const run of [removePolicy, () => removeObjects(app.cluster(), NAMESPACE)]) {
        try {
          run();
        } catch (error) {
          failures.push(error);
        }
      }

      const left = app
        .cluster()
        .kubectl(["get", "namespace", NAMESPACE, "--ignore-not-found", "--output", "name"])
        .trim();

      if (left !== "") failures.push(new Error(`The steps left ${left}`));
      if (failures.length > 0) throw new AggregateError(failures, failures.map(String).join("\n"));
    }, stepTimeout);

    it(
      "D1: creates a Cluster from the round button of the page, with the class, the replicas and the workers that the form fills: the object of the pane is the one that is sent and the one that is there, the notification says so, and its details open (scenarios 1 and 2; P1, P2, P3, P8, P11, P12)",
      async () => {
        const name = "from-the-page";
        const frame = app.frame();

        try {
          await step({ ...HERE, creates: 1 }, async () => {
            await openPage();

            const dialog = await openFormOfPage(frame);

            await untilSaid(dialog, "Still to fill in");
            expect(await wordsOf(dialog.getByTestId(CREATION_IDS.form))).not.toContain("The class requires it.");
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of a form at rest").toBe(false);
            // The class gives the form a row of workers, whose fields stand side by side.
            expect(await widerThanTheirPlace(dialog), "what the form draws wider than its place").toEqual([]);
            await fill(dialog, name);
            await untilState(dialog, "ready");
            await expectPane(dialog, { name });
            expect(await wordsOf(dialog)).toContain(`POST Cluster ${NAMESPACE}/${name}`);
            expect(await wordsOf(dialog)).toContain("Cluster API makes 3 control plane Machines and 1 worker Machine");
            expect(isThere(CLUSTERS, NAMESPACE, name), "a Cluster after the dry runs alone").toBe(false);
            await confirmCreate(dialog);
            await goneForm(dialog);
            await told([{ status: "ok", text: asked(NAMESPACE, name) }]);
            await clusterDetailsOf(frame, name);
          });
          expectCreated({ name });
        } finally {
          await removeCluster(name);
        }
      },
      stepTimeout,
    );

    it(
      "D1: creates a Cluster from the button of the class with the keyboard alone, where Enter in a field sends nothing (scenario 1; P1, P11, The confirmation)",
      async () => {
        const name = "by-the-keyboard";
        const frame = app.frame();
        const { keyboard } = app.session().window;
        const drawer = "capi-cluster-class-details";
        const held = () =>
          frame.evaluate(() => {
            const active = document.activeElement;
            const row = active?.closest("[data-capi-field]")?.getAttribute("data-capi-field");

            return row ?? active?.getAttribute("data-testid") ?? "";
          });
        // Presses Tab until the focus is in a row, by its field, or on a control, by its test id.
        const tabTo = async (what: string) => {
          const passed: string[] = [];

          for (let at = await held(); at !== what; at = await held()) {
            if (passed.length === 200) {
              throw new Error(`200 presses of Tab did not reach ${what}, but ${[...new Set(passed)].join(", ")}`);
            }
            passed.push(at);
            await keyboard.press("Tab");
          }
        };

        try {
          await openClusterClassesPage(frame, { details: `${NAMESPACE}/${CREATION_CLASS}` });
          await clusterClassDetailsOf(frame, CREATION_CLASS);
          // The frame has the focus of the window from the title of the drawer; every step after it is a key.
          await frame.getByTestId(drawer).locator(".drawer-title-text").click(viewTimeout);
          await step({ ...HERE, creates: 1 }, async () => {
            await tabTo(CREATION_IDS.classButton);
            await keyboard.press("Enter");

            const dialog = await formOpened(frame);

            await until("the name to hold the focus", async () => (await held()) === ROWS.name);
            await keyboard.type(name);
            await keyboard.press("Enter");
            expect(await stateOf(dialog), "the state after Enter in a field").not.toBe("sending");
            await tabTo(ROWS.version);
            await keyboard.type(TYPED_VERSION);
            await tabTo(variableRow("region"));
            // The choice of the host filters its entries by what is typed, and Enter picks the one that is left.
            await keyboard.type("eu-west");
            await keyboard.press("Enter");
            await tabTo(CREATION_IDS.moreVariables);
            await keyboard.press("Enter");
            await tabTo(variableRow("maxPods"));
            await keyboard.type("50");
            await tabTo(variableRow("tier"));
            await keyboard.type("gold");
            await untilState(dialog, "ready");
            await expectPane(dialog, { name });
            await tabTo(ACTION_CONFIRM);
            await keyboard.press("Enter");
            await goneForm(dialog);
            await told([{ status: "ok", text: asked(NAMESPACE, name) }]);
            await clusterDetailsOf(frame, name);
          });
          expectCreated({ name });
        } finally {
          await removeCluster(name);
        }
      },
      stepTimeout,
    );

    it(
      "D2: sets a variable of each kind through its field, one as JSON and those that no field can draw in JSON, each read back with its type, and sends nothing of what was not set (scenario 8; P5, P6)",
      async () => {
        const name = "filled";
        const frame = app.frame();
        const labels = CREATION_SET_LABELS;

        try {
          await step({ namespaces: [NAMESPACE, "default"], creates: 1 }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

            // Another namespace asks for the permission there, and then names the namespace of the class.
            await choose(frame, ROWS.namespace, "default");
            await until("the object to be in default", async () => {
              const shown = objectOfPane(await paneOf(dialog)) as KubeObject;
              const { classRef } = (shown.spec as { topology: { classRef: unknown } }).topology;

              return (
                shown.metadata.namespace === "default" &&
                JSON.stringify(classRef) === JSON.stringify({ name: CREATION_CLASS, namespace: NAMESPACE })
              );
            });
            await choose(frame, ROWS.namespace, NAMESPACE);

            await typeIn(dialog, ROWS.version, TYPED_VERSION);
            await fillLeast(dialog);
            await typeIn(dialog, variableRow("cpuRatio"), "1.5");
            await choose(frame, variableRow("debug"), "false");
            await turnBox(dialog, "Set network");
            await typeIn(dialog, variableRow("network", "cidr"), "10.1.0.0/16");
            await typeJson(dialog, "window", '{"start":1,"end":5}');
            await typeJson(dialog, "tags", '{"team":"red"}');
            await typeJson(dialog, "mirror", '{"endpoint":{"host":"mirror.example.com","port":5000}}');
            await typeIn(dialog, variableRow(PATCH_VARIABLE), "gpu");
            // A list of zones takes JSON, says so, and keeps its description (scenario 8).
            const zones = await wordsOf(rowOf(dialog, variableRow("zones")));

            expect(zones).toContain("The zones, in the order in which they are filled.");
            expect(zones).toContain("A list: write it as JSON.");
            await typeJson(dialog, "zones", '["a1","b2"]');
            expect(await wordsOf(rowOf(dialog, variableRow("network", "mtu")))).toContain("Left empty: 1500");
            expect(await wordsOf(rowOf(dialog, variableRow("notes")))).toContain("Left empty: not set");
            expect(await wordsOf(rowOf(dialog, variableRow(PATCH_VARIABLE)))).toContain(`from patch ${CREATION_PATCH}`);
            await turnBox(dialog, CREATION_SET);
            await typeIn(dialog, ROWS.name, name);
            await untilState(dialog, "ready");
            await expectPane(dialog, { name, labels, values: FILLED_VALUES });
            await confirmCreate(dialog);
            await goneForm(dialog);
            await clusterDetailsOf(frame, name);
          });
          expectCreated({ name, labels, values: FILLED_VALUES });
        } finally {
          await removeCluster(name);
        }
      },
      stepTimeout,
    );

    it(
      "D2: a variable with a default that is left out, which nothing adds here, is a Cluster whose variables nobody checked: the form says so, its button is off, and nothing is created (P10)",
      async () => {
        const name = "unchecked";

        await step({ ...HERE, creates: 0 }, async () => {
          const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

          await fill(dialog, name);
          await untilState(dialog, "ready");
          await typeIn(dialog, variableRow("maxPods"), "");
          expect(await untilState(dialog, "unchecked")).toBe(UNCHECKED);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of an unchecked create").toBe(false);
          await cancelForm(dialog);
        });
        expect(isThere(CLUSTERS, NAMESPACE, name)).toBe(false);
      },
      stepTimeout,
    );

    it.each([
      {
        state: "topology-conflict",
        says: "VariableDiscovery failed: the following variables have conflicting schemas: clusterSize,networkMode",
      },
      { state: "topology-older-generation", says: undefined },
    ])(
      "D3: $state is not ready: its button is off with why, the form says so and sends a review alone, and, once its status is written ready, works with what was typed (scenario 4; P1, P4)",
      async ({ state, says }) => {
        const name = `of-${state}`;
        const frame = app.frame();
        const { kubectl } = app.cluster();
        const states = readFixtureSet(`${FIXTURES_FOLDER}/topology-states`);
        // A copy in the namespace of the steps: the fixture itself belongs to the other sessions.
        const copies = movedTo(
          states.filter((object) => object.kind === "ClusterClass" && object.metadata.name === state),
          NAMESPACE,
        );
        const writeStatus = (status: unknown) =>
          kubectl([
            ...["patch", CLUSTER_CLASSES, state, "--namespace", NAMESPACE, "--subresource=status"],
            ...["--type", "merge", "--patch", JSON.stringify({ status })],
          ]);

        expect(copies, `the class ${state} of the fixtures`).toHaveLength(1);
        try {
          const { status, ...rest } = copies[0] as KubeObject & { status?: Record<string, unknown> };

          kubectl(["create", "--filename", "-"], {
            input: JSON.stringify({ ...rest, metadata: { name: state, namespace: NAMESPACE } }),
          });
          // The status of the fixture is of the generation 1. The older one has then a second generation, by a change of its spec.
          writeStatus(status);
          if (says === undefined) {
            kubectl([
              ...["patch", CLUSTER_CLASSES, state, "--namespace", NAMESPACE, "--type", "merge"],
              ...["--patch", JSON.stringify({ spec: { kubernetesVersions: [TYPED_VERSION] } })],
            ]);
          }

          const generation = Number(read(CLUSTER_CLASSES, NAMESPACE, state).metadata.generation);

          expect(generation, "the generation of the class").toBe(says === undefined ? 2 : 1);
          await step({ ...HERE, creates: 0 }, async () => {
            await openClusterClassesPage(frame, { details: `${NAMESPACE}/${state}` });
            await clusterClassDetailsOf(frame, state);

            const button = frame.getByTestId(CREATION_IDS.classButton);
            const why = await button.getAttribute("aria-describedby");

            expect(await button.getAttribute("aria-disabled")).toBe("true");
            expect(await frame.locator(`[id="${why}"]`).textContent()).toContain(
              says ?? "Cluster API has not read the change yet",
            );
            // Playwright waits for a button that says it is off, so the click goes without that wait.
            await button.click({ force: true, ...viewTimeout });
            expect(await confirmationOf(frame).count(), "the confirmation of a button that is off").toBe(0);

            await openPage();

            const dialog = await openFormOfPage(frame);

            await choose(frame, ROWS.clusterClass, `${state} (not ready)`);
            await typeIn(dialog, ROWS.name, name);

            const words = await untilState(dialog, "not-ready");

            expect(words).toContain(
              says === undefined
                ? OLDER_STATUS
                : `This ClusterClass is not ready: ${says}. A Cluster created now would have variables that nobody checked.`,
            );
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
            await untilQuiet(app.recorder(), Date.now());

            const { spec } = read(CLUSTER_CLASSES, NAMESPACE, state);

            writeStatus(readyStatusOf(spec as Parameters<typeof readyStatusOf>[0], generation));
            await until("the class to be ready in the form", async () => (await stateOf(dialog)) !== "not-ready");
            expect(await controlOf(dialog, ROWS.name).inputValue(), "what was typed").toBe(name);
            // The form works: with what the class still needs, the cluster checks the Cluster and the button is on. The
            // older one has its version in its list and no variable; no webhook here fills a default (P10).
            if (says !== undefined) {
              await typeIn(dialog, ROWS.version, TYPED_VERSION);
              await openMoreVariables(dialog, "clusterSize");
              await choose(frame, variableRow("clusterSize"), "small");
            }
            await untilState(dialog, "ready");
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(true);
            await cancelForm(dialog);
          });
          expect(isThere(CLUSTERS, NAMESPACE, name)).toBe(false);
        } finally {
          await openPage();
          remove(CLUSTER_CLASSES, NAMESPACE, state);
        }
      },
      stepTimeout,
    );

    it(
      "D4: says at the name that a Cluster has it, by the store, with no dry run of it, and by the 409 of the check when the watch of the Clusters is held, and that Cluster stays as it was (scenario 6; P7, P9, P11)",
      async () => {
        const frame = app.frame();
        const [first, second] = ["taken", "taken-unseen"];

        try {
          createByHand(first);

          const before = read(CLUSTERS, NAMESPACE, first).metadata.resourceVersion;

          await step({ ...HERE, creates: 0 }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

            await fill(dialog, first);
            await untilState(dialog, "input-refused");
            await until(`the name ${first} to be refused by the form`, async () =>
              (await wordsOf(rowOf(dialog, ROWS.name).getByTestId(CREATION_IDS.problem))).includes(
                `A Cluster with this name exists already in ${NAMESPACE}.`,
              ),
            );
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
            await cancelForm(dialog);
          });

          // The list of the form ends and its watch waits: it does not see the second Cluster.
          const held = await holdRequest(app.session(), frame, {
            method: "GET",
            path: "/apis/cluster.x-k8s.io/v1beta2/clusters",
            at: "sent",
            when: (query) => query.has("watch"),
          });

          try {
            await step({ ...HERE, creates: 0, answers: [{ of: "check", status: "409" }] }, async () => {
              const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

              await held.arrived();
              createByHand(second);
              await fill(dialog, second);
              expect(await untilState(dialog, "refused-by-check")).toContain(REFUSED_BY_CHECK);
              await rowOf(dialog, ROWS.name).getByTestId(CREATION_IDS.refusal).first().waitFor(viewTimeout);
              expect(await wordsOf(rowOf(dialog, ROWS.name))).toContain("already exists");
              expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
              await held.end();
              await cancelForm(dialog);
            });
          } finally {
            await held.end();
          }
          expect(read(CLUSTERS, NAMESPACE, first).metadata.resourceVersion, `the version of ${first}`).toBe(before);
          expectCreated({ name: second });
        } finally {
          await removeCluster(first);
          remove(CLUSTERS, NAMESPACE, second);
        }
      },
      stepTimeout,
    );

    it(
      "D4: shows the words of a policy that refuses a region in the dialog, from the create and from the check, and nowhere else: no notification, no log of either process, no address and no storage has them, or what was typed, also when the dialog was closed in flight (P9, P11, P13)",
      async () => {
        const name = "refused";
        const frame = app.frame();
        const { window } = app.session();
        const logged: string[] = [];
        const onConsole = (message: { text(): string }) => logged.push(message.text());
        const mainLog = mainLogFromNow();
        const since = Date.now();
        const said: ReadNotification[] = [];
        const values = { region: POLICY_REGION, tier: TYPED_ALONE };

        window.on("console", onConsole);
        try {
          await step(
            {
              ...HERE,
              creates: 2,
              answers: [
                { of: "create", status: "422" },
                { of: "check", status: "422" },
              ],
            },
            async () => {
              const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

              await fill(dialog, name, values);
              await untilState(dialog, "ready");
              // The policy comes after the check, so that the create itself is refused. The API server takes it up some
              // seconds after its creation: a dry run of `kubectl` says when.
              app.cluster().kubectl(["create", "--filename", "-"], {
                input: JSON.stringify({ apiVersion: "v1", kind: "List", items: creationPolicyObjects() }),
              });
              await until("the policy to refuse a dry run", async () => {
                try {
                  createByHand(name, POLICY_REGION, "--dry-run=server");
                  return false;
                } catch (error) {
                  return String(error).includes(CREATION_POLICY_WORDS);
                }
              });
              await confirmCreate(dialog);
              expect(await untilState(dialog, "refused")).toContain(REFUSED);
              expect(await wordsOf(dialog)).toContain(CREATION_POLICY_WORDS);
              expect(await notificationsOf(frame), "the notifications of a refusal in the dialog").toEqual([]);

              // The same again, closed while it is on its way.
              const held = await holdRequest(app.session(), frame, {
                method: "POST",
                path: clustersPathOf(NAMESPACE),
                at: "sent",
                when: (query) => !isDryRun(query),
              });

              try {
                await confirmCreate(dialog);
                await held.arrived();
                await cancelForm(dialog);
                await held.letGo();
                await told([
                  {
                    status: "error",
                    text: `The Cluster ${NAMESPACE}/${name} was refused, and nothing was written.`,
                  },
                ]);
                said.push(...(await notificationsOf(frame)));
              } finally {
                await held.end();
              }
            },
          );
          await step({ ...HERE, creates: 0, answers: [{ of: "check", status: "422" }] }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

            await fill(dialog, name, values);
            expect(await untilState(dialog, "refused-by-check")).toContain(REFUSED_BY_CHECK);
            expect(await wordsOf(dialog)).toContain(CREATION_POLICY_WORDS);
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
            said.push(...(await notificationsOf(frame)));
            // The next change of the body takes the words away.
            await choose(frame, variableRow("region"), "us-east");
            await untilState(dialog, "ready");
            expect(await wordsOf(dialog)).not.toContain(CREATION_POLICY_WORDS);
            await cancelForm(dialog);
          });
          expect(isThere(CLUSTERS, NAMESPACE, name)).toBe(false);
          expect(
            leakProblems([CREATION_POLICY_WORDS, TYPED_ALONE], {
              "a notification": said.map(({ text }) => text).join("\n"),
              "the log of the frame": logged.join("\n"),
              "the log of the main process": mainLog(),
              "an address": requestsBetween(app.recorder().requests(), since)
                .map(({ url }) => url)
                .join("\n"),
              "the storage of the frame": await frame.evaluate(() =>
                [window.localStorage, window.sessionStorage]
                  .map((storage) => JSON.stringify({ ...storage }))
                  .join("\n"),
              ),
            }),
          ).toEqual([]);
        } finally {
          window.off("console", onConsole);
          removePolicy();
        }
      },
      stepTimeout,
    );

    it(
      "D5: takes as accepted, late, a create that the cluster made and whose answer was a 500, and there is one Cluster (scenario 7; P11)",
      async () => {
        const name = "answer-lost";
        const frame = app.frame();

        try {
          await step({ ...HERE, creates: 1, answers: [{ of: "create", status: "500" }] }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

            await fill(dialog, name);
            await untilState(dialog, "ready");

            const held = await holdRequest(app.session(), frame, {
              method: "POST",
              path: clustersPathOf(NAMESPACE),
              at: "answered",
              when: (query) => !isDryRun(query),
            });

            try {
              await confirmCreate(dialog);
              await held.arrived();
              expect(isThere(CLUSTERS, NAMESPACE, name), "the Cluster once the API server answered").toBe(true);
              await held.answer(500, "The answer was lost");
              await goneForm(dialog);
            } finally {
              await held.end();
            }
            // The notification of a late acceptance, which stays: `info`, with the address of the Cluster.
            await expect
              .poll(async () => (await notificationsOf(frame)).map(({ status }) => status), viewTimeout)
              .toEqual(["info"]);
            expect((await notificationsOf(frame))[0].text).toContain(`${NAMESPACE}/${name}`);
            await clusterDetailsOf(frame, name);
          });
          expectCreated({ name });
        } finally {
          await removeCluster(name);
        }
      },
      stepTimeout,
    );

    it(
      "D5: says that nobody knows of a create that never left, with no Cluster there, keeps saying it after a change, looks again before the next send, and makes one Cluster (scenario 7; P11, The requests)",
      async () => {
        const name = "never-arrived";
        const frame = app.frame();
        const session = app.session();
        const path = `${clustersPathOf(NAMESPACE)}/${name}`;
        const frameHost = new URL(frame.url()).host;
        // The look for a Cluster that is not there is a 404, on the page that the form was opened on.
        const end = session.expectNotFound([
          { frameHost, page: extensionPageAddress("cluster-classes").split("?")[0], path },
        ]);
        const leftOutBefore = session.notFoundLeftOut().length;

        try {
          await step({ ...HERE, creates: 2 }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, CREATION_CLASS);

            await fill(dialog, name);
            await untilState(dialog, "ready");

            const held = await holdRequest(session, frame, {
              method: "POST",
              path: clustersPathOf(NAMESPACE),
              at: "sent",
              when: (query) => !isDryRun(query),
            });

            try {
              await confirmCreate(dialog);
              await held.arrived();
              // The form gives up after 30 seconds and aborts the request, which so never arrives.
              await untilSaid(dialog, NOT_KNOWN);
            } finally {
              await held.end();
            }
            expect(await wordsOf(dialog)).toContain(`there is no Cluster ${NAMESPACE}/${name} now`);
            expect(isThere(CLUSTERS, NAMESPACE, name), "a Cluster that nobody made").toBe(false);
            expect(await notificationsOf(frame)).toEqual([]);

            await typeIn(dialog, variableRow("maxPods"), "60");
            await untilSaid(dialog, NOT_KNOWN);
            await typeIn(dialog, variableRow("maxPods"), "50");
            await untilState(dialog, "ready").catch(() => untilState(dialog, "not-known"));
            await confirmCreate(dialog);
            await goneForm(dialog);
            await clusterDetailsOf(frame, name);
          });
          // One look after the request that never arrived, and one before the second.
          expect(session.notFoundLeftOut().length - leftOutBefore, "the looks that found nothing").toBeGreaterThan(0);
          expectCreated({ name });
        } finally {
          end();
          await removeCluster(name);
        }
      },
      stepTimeout,
    );
  });
}

// What the main process logs from now on, by the file that the sessions read its errors from; nothing without one.
function mainLogFromNow(): () => string {
  const file = process.env.FREELENS_MAIN_LOG;

  if (file === undefined || !existsSync(file)) {
    console.log("FREELENS_MAIN_LOG names no file: the log of the main process is not read");
    return () => "";
  }

  const from = statSync(file).size;

  return () => {
    const descriptor = openSync(file, "r");

    try {
      const buffer = Buffer.alloc(Math.max(0, fstatSync(descriptor).size - from));

      readSync(descriptor, buffer, 0, buffer.length, from);
      return buffer.toString("utf8");
    } finally {
      closeSync(descriptor);
    }
  };
}

// With the real project

// The class of the environment and its namespace (TESTING.md, "The real project"), the copy of it that the steps make, and
// the Clusters that they create.
const REAL_NAMESPACE = "default";
const REAL_CLASS = "quick-start";
const REAL_COPY = "freelens-capi-creation";
const REAL_CLUSTER = "freelens-capi-created";
const REAL_UNCHECKED = "freelens-capi-unchecked";
// The set of the environment that applies the network add-on, and the range that the add-on is made for.
const NETWORK_SET = "cni-kindnet";
const PODS = "192.168.0.0/16";
const CLUSTER_NAME = "cluster.x-k8s.io/cluster-name";
// SPEC-0024, R2: a first Machine that is replaced included, whose replacement alone takes ten.
const INITIALIZED_MILLISECONDS = 15 * 60 * 1000;
const NODES_MILLISECONDS = 8 * 60 * 1000;
const DELETED_SECONDS = 5 * 60;

interface Condition {
  readonly type: string;
  readonly status: string;
}

/** Registers R1 and R2, for the session `actions-real`. */
export function realCreationSteps(app: CreationSteps<RealProjectSession>): void {
  const { step, read, isThere, remove, openPage, openFormOfClass, told } = sharedBy(app);
  const NAMESPACE = REAL_NAMESPACE;
  const HERE = { namespaces: [NAMESPACE] };

  const conditionOf = (object: KubeObject, type: string) =>
    ((object as { status?: { conditions?: Condition[] } }).status?.conditions ?? []).find((each) => each.type === type)
      ?.status;

  // The class is ready when the project read its last generation (F9).
  async function untilClassReady() {
    await until(`the ClusterClass ${REAL_COPY} to be ready`, async () => {
      const found = read(CLUSTER_CLASSES, NAMESPACE, REAL_COPY) as KubeObject & {
        status?: { observedGeneration?: number };
      };

      return (
        found.status?.observedGeneration === found.metadata.generation &&
        conditionOf(found, "VariablesReady") === "True"
      );
    });
  }

  function patchClass(patch: unknown) {
    app
      .cluster()
      .kubectl([
        ...["patch", CLUSTER_CLASSES, REAL_COPY, "--namespace", NAMESPACE],
        ...["--type", "merge", "--patch", JSON.stringify(patch)],
      ]);
  }

  // What every create of these steps types: one control plane Machine, and what the class requires, last the name.
  async function fill(dialog: Locator, name: string) {
    await typeIn(dialog, ROWS.version, app.cluster().kubernetesVersion);
    await typeIn(dialog, ROWS.controlPlane, "1");
    await choose(app.frame(), variableRow("region"), "eu-west");
    await openMoreVariables(dialog, "maxPods");
    // Checked and with no member it sends `{}`, whose members the class then fills: its patch reads them.
    await turnBox(dialog, "Set podSecurityStandard");
    await typeIn(dialog, ROWS.name, name);
  }

  // The lines of "The cluster adds", sorted as `addedLines` gives them.
  async function addedOf(dialog: Locator): Promise<string[]> {
    const part = dialog.getByTestId(CREATION_IDS.added);

    await part.waitFor(viewTimeout);
    return (await part.locator("li").allTextContents()).sort();
  }

  describe("the form that creates a Cluster, with the real project (SPEC-0024)", () => {
    beforeAll(
      async () => {
        const real = app.cluster();

        for (const name of [REAL_CLUSTER, REAL_UNCHECKED]) remove(CLUSTERS, NAMESPACE, name, DELETED_SECONDS);
        remove(CLUSTER_CLASSES, NAMESPACE, REAL_COPY);
        real.kubectl(["create", "--filename", "-"], {
          input: JSON.stringify(classWithVariables(read(CLUSTER_CLASSES, NAMESPACE, REAL_CLASS), REAL_COPY)),
        });
        await untilClassReady();
        await openPage();
        await selectNamespaces(app.frame(), [NAMESPACE]);
      },
      15 * 60 * 1000,
    );

    afterAll(
      async () => {
        const dialog = confirmationOf(app.frame());

        try {
          if ((await dialog.count()) > 0) await cancelForm(dialog);
          await openPage();
        } finally {
          for (const name of [REAL_CLUSTER, REAL_UNCHECKED]) remove(CLUSTERS, NAMESPACE, name, DELETED_SECONDS);
          remove(CLUSTER_CLASSES, NAMESPACE, REAL_COPY);
        }
      },
      15 * 60 * 1000,
    );

    it(
      "R1: a wrong value for each variable, in JSON, is refused by the check at its variable, those that a field can hold at their member too, and no Cluster is there (scenario 3; P5, P8, P9)",
      async () => {
        const name = "freelens-capi-refused";

        await step({ ...HERE, creates: 0, forms: 2, answers: [{ of: "check", status: "422" }] }, async () => {
          const dialog = await openFormOfClass(NAMESPACE, REAL_COPY);

          await fill(dialog, name);
          await untilState(dialog, "ready");
          for (const { variable, json } of WRONG_VALUES) await typeJson(dialog, variable, json);
          expect(await untilState(dialog, "refused-by-check")).toContain(REFUSED_BY_CHECK);
          for (const { variable } of WRONG_VALUES) {
            await until(`a refusal at ${variable}`, async () => {
              return (await rowOf(dialog, variableRow(variable)).getByTestId(CREATION_IDS.refusal).count()) > 0;
            });
          }
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await cancelForm(dialog);

          // Through the fields, those whose wrong value the form takes: the refusal goes to the member that it names.
          const again = await openFormOfClass(NAMESPACE, REAL_COPY);

          await fill(again, name);
          await turnBox(again, "Set network");
          await typeIn(again, variableRow("network", "cidr"), "hello");
          await turnBox(again, "Set window");
          await typeIn(again, variableRow("window", "start"), "9");
          await typeIn(again, variableRow("window", "end"), "5");
          await untilState(again, "refused-by-check");
          for (const { variable, member } of WRONG_VALUES) {
            if (member === undefined) continue;
            await until(`a refusal at ${variable}.${member}`, async () => {
              return (await rowOf(again, variableRow(variable, member)).getByTestId(CREATION_IDS.refusal).count()) > 0;
            });
          }
          await cancelForm(again);
        });
        expect(isThere(CLUSTERS, NAMESPACE, name)).toBe(false);
      },
      stepTimeout,
    );

    it(
      "R1: a class that is paused and changed while the create is on its way gives a Cluster, and the notification says that its variables were not checked (P10, F9)",
      async () => {
        const name = REAL_UNCHECKED;
        const frame = app.frame();

        try {
          await step({ ...HERE, creates: 1 }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, REAL_COPY);

            await fill(dialog, name);
            await untilState(dialog, "ready");

            const held = await holdRequest(app.session(), frame, {
              method: "POST",
              path: clustersPathOf(NAMESPACE),
              at: "sent",
              when: (query) => !isDryRun(query),
            });

            try {
              await confirmCreate(dialog);
              await held.arrived();
              patchClass({ metadata: { annotations: { "cluster.x-k8s.io/paused": "" } } });
              patchClass({ spec: { kubernetesVersions: [app.cluster().kubernetesVersion] } });
              await held.letGo();
              await goneForm(dialog);
            } finally {
              await held.end();
            }
            await told([{ status: "info", text: NOT_CHECKED(NAMESPACE, name) }]);
          });
          expect(isThere(CLUSTERS, NAMESPACE, name)).toBe(true);
        } finally {
          // The Cluster goes before its class is ready again, so that the project makes no Machine of it.
          await openPage();
          remove(CLUSTERS, NAMESPACE, name, DELETED_SECONDS);
          // With a list of versions the form would offer a choice, and the steps type the version.
          patchClass({
            metadata: { annotations: { "cluster.x-k8s.io/paused": null } },
            spec: { kubernetesVersions: null },
          });
          await untilClassReady();
        }
      },
      stepTimeout + DELETED_SECONDS * 1000,
    );

    it(
      "R2: one control plane Machine and one worker from the form: the Cluster has every value that was shown and the defaults that the form listed, reads Provisioning in its details, its control plane starts, and its Nodes are Ready with the network add-on of its label (scenario 1; G12, P8, P12)",
      async () => {
        const name = REAL_CLUSTER;
        const frame = app.frame();
        const { kubectl } = app.cluster();
        const session = app.session();
        // The Events of the drawer go on naming each phase that the Cluster had.
        const statusOf = (view: Locator) => wordsOf(view.getByTestId("capi-details-section-status"));
        const machines = (labels = "") =>
          (
            JSON.parse(
              kubectl([
                ...["get", "machines.v1beta2.cluster.x-k8s.io", "--namespace", NAMESPACE, "--output", "json"],
                ...["--selector", `${CLUSTER_NAME}=${name}${labels}`],
              ]),
            ) as { items: KubeObject[] }
          ).items;
        // A workload cluster changes the network of the machine as it is made and as it goes.
        const end = session.expectNetworkChange(new URL(frame.url()).host);
        let shown: unknown;
        let added: string[] = [];

        try {
          await step({ ...HERE, creates: 1 }, async () => {
            const dialog = await openFormOfClass(NAMESPACE, REAL_COPY);

            await fill(dialog, name);
            await turnBox(dialog, NETWORK_SET);
            await dialog.getByRole("button", { name: "Network", exact: true }).click(viewTimeout);
            await typeIn(dialog, ROWS.pods, PODS);
            await untilState(dialog, "ready");
            shown = objectOfPane(await paneOf(dialog));
            added = await addedOf(dialog);
            await confirmCreate(dialog);
            await goneForm(dialog);
            await told([{ status: "ok", text: asked(NAMESPACE, name) }]);

            const view = await clusterDetailsOf(frame, name);

            await until("the details to read Provisioning", async () =>
              (await statusOf(view)).includes("Provisioning"),
            );
          });

          const created = read(CLUSTERS, NAMESPACE, name);

          expect(sentValueProblems(shown, created), "the values that were shown").toEqual([]);
          expect(created.metadata.labels).toMatchObject({ cni: "kindnet" });

          const lines = addedLines(shown, created);

          expect(lines.length, "the defaults that the project added").toBeGreaterThan(0);
          expect(added, 'the lines of "The cluster adds", against the defaults read back').toEqual(lines);

          const from = Date.now();

          await until(
            `the control plane of ${name} to start`,
            async () => conditionOf(read(CLUSTERS, NAMESPACE, name), "ControlPlaneInitialized") === "True",
            INITIALIZED_MILLISECONDS,
          );
          console.log(
            `measured: ControlPlaneInitialized ${((Date.now() - from) / 1000).toFixed(0)} s after the create`,
          );

          // One replaced Machine is allowed. When the add-on was applied to the one that is gone, its binding goes, once,
          // and the project applies the set again (F8).
          const binding = [
            "clusterresourcesetbindings.v1beta2.addons.cluster.x-k8s.io",
            name,
            "--namespace",
            NAMESPACE,
          ];
          const applied = kubectl([
            ...["get", ...binding, "--ignore-not-found"],
            ...["--output", "jsonpath={.spec.bindings[*].resources[*].lastAppliedTime}"],
          ])
            .trim()
            .split(" ")[0];

          if (appliedBeforeReplaced(applied, machines(",cluster.x-k8s.io/control-plane"))) {
            console.log(
              "the control plane Machine was replaced after the network add-on was applied: its binding goes, once",
            );
            kubectl(["delete", ...binding]);
          }
          await until(
            `the two Nodes of ${name} to be Ready`,
            async () => {
              const ready = machines().map((machine) => conditionOf(machine, "NodeReady"));

              return ready.length === 2 && ready.every((status) => status === "True");
            },
            NODES_MILLISECONDS,
          );
          console.log(`measured: both Nodes Ready ${((Date.now() - from) / 1000).toFixed(0)} s after the create`);

          const view = await openClusterDetails(frame, NAMESPACE, name);

          await until("the details to end Provisioning", async () => !(await statusOf(view)).includes("Provisioning"));
          expect(await session.newErrors()).toEqual([]);
        } finally {
          await openPage();
          // By `kubectl` until the deletion has a check of its own, which takes this Cluster (SPEC-0026).
          remove(CLUSTERS, NAMESPACE, name, DELETED_SECONDS);
          end();
        }
      },
      INITIALIZED_MILLISECONDS + NODES_MILLISECONDS + 2 * DELETED_SECONDS * 1000,
    );
  });
}
