/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the deletion of a Cluster in the session of the actions, on the cluster of the definitions, and that of an
// identity that may only read (SPEC-0026, "Tests", D1 to D6). `actions.tests.ts` and `clusters-restricted.tests.ts` call
// each in one line. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// No controller and no webhook of the project runs there: a Cluster with its finalizer keeps its deletion time and stays
// until a step takes the finalizer away, and one without it goes with the DELETE. The garbage collector of Kubernetes
// runs, and deletes what had the Cluster as its owner once it is gone, so each step that deletes one has a Cluster of its
// own. A step names every request of the frame that is no GET, whole, and the lists of the Nodes: one for each
// confirmation, as the question about the permission is one for each.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { ACTIONS_NAMESPACE, madeAgain, namedWrites } from "./actions-objects";
import {
  ACTION_CONFIRM,
  ACTION_CONTENT,
  ACTION_NAME,
  cancel,
  closeNotifications,
  confirm,
  confirmationOf,
  notificationsOf,
  stateOf,
  untilState,
} from "./actions-page";
import {
  ABSENT_CLASS,
  APPLIED,
  appliedCluster,
  CLUSTER_FINALIZER,
  clusterPathOf,
  DELETE_CLUSTER,
  DELETING,
  DELETION_NAMESPACE,
  DELETION_POLICY,
  DELETION_POLICY_WORDS,
  deletionObjects,
  deletionOf,
  deletionPolicyObjects,
  deletionReviewOf,
  FROM_THE_PAGE,
  FROM_THE_TREE,
  HELD,
  HELD_DEPLOYMENT,
  HELD_MACHINE,
  HOOK,
  LIKE_THE_MANAGEMENT,
  LOST_ANSWER,
  MADE_AGAIN,
  machineOnNode,
  NODE_CLUSTER_NAME,
  NODE_CLUSTER_NAMESPACE,
  NODES_PATH,
  NOT_HELD,
  nodeRequests,
  PAUSED_ANNOTATION,
  PAUSED_BY_STEPS,
  REFUSED_DELETION,
} from "./deletion-objects";
import { holdRequest, openExtensionPage, recordRequests, selectNamespaces, untilQuiet } from "./extension-helpers";
import { requestsBetween } from "./request-checks";
import { IDENTITY_USER } from "./restricted-access";
import { activeOf, detailsOf, openTree, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { ReadNotification } from "./actions-page";
import type { DeletedCluster } from "./deletion-objects";
import type { AppSession } from "./extension-helpers";

/** What a session gives to steps of its own, each read when a case runs. */
export interface DeletionStage {
  readonly cluster: DefinitionsSession;
  readonly opened: () => {
    readonly session: AppSession;
    readonly frame: Frame;
    readonly recorder: ReturnType<typeof recordRequests>;
  };
  /** The requests that the steps named, which the last case of the session compares with those that the frame sent. */
  readonly named: NamedWrite[];
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const CLUSTERS = "clusters.v1beta2.cluster.x-k8s.io";
const MACHINES = "machines.v1beta2.cluster.x-k8s.io";

const setOf = (state: string) => readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state));

// The words of the views, written by hand and never taken from those of the code under test (SPEC-0026, "The button", "The
// management cluster itself", "The confirmation").
const WHY_DELETING = "It is already being deleted.";
const WHY_PAUSED =
  "This Cluster is paused: its deletion would wait, and start by itself when somebody resumes it. Resume it first, in the toolbar of its details.";
const GONE = "The Cluster is not there any more.";
const HALFWAY = "If it is, the deletion stops halfway and leaves the rest at your provider.";
const AT_PROVIDER =
  "Load balancers and volumes that its workloads asked for can stay at your provider, and cost. Delete them from inside the cluster first.";
const ITS_ENTRY = "Its entry in Freelens, if you added one, which opens nothing any more, until you remove it.";
const MADE_WITH_KUBEADM =
  "What was made for it alone: health checks, templates, certificates and the Secret of its kubeconfig";
const MADE_FOR_IT = "What was made for it alone: health checks, templates and what its control plane keeps";
const THEN = [
  "The workers go first, then the control plane, then the infrastructure.",
  "What runs on them is not moved away first: it stops with its machine.",
];
const NOT_UNDONE =
  "A deletion cannot be taken back once it is asked: a pause only holds what is left. The state of the cluster, and what is stored only on its machines, are lost.";
const askedToDelete = ({ name }: DeletedCluster): ReadNotification => ({
  status: "ok",
  text: `Asked to delete Cluster ${name}. Its details show how far it is.`,
});

// What the sets of `healthy` and of `without-topology` have, in the words of "What goes", the numbers counted by hand.
const GOES_WITH_HEALTHY = [
  "1 MachineDeployment, with 2 Machines",
  "KubeadmControlPlane freelens-capi-healthy-d2lgq, with 1 Machine",
  "DevCluster freelens-capi-healthy-8fgcf, the infrastructure of the cluster",
  MADE_WITH_KUBEADM,
];
const GOES_WITHOUT_TOPOLOGY = [
  "1 MachineDeployment, with 2 Machines",
  "KubeadmControlPlane freelens-capi-without-topology-control-plane, with 1 Machine",
  "DevCluster freelens-capi-without-topology, the infrastructure of the cluster",
  MADE_WITH_KUBEADM,
];

// The places of the button

/** The details over the page of the Clusters, opened by a click on the name in the list. */
export async function openFromPage(frame: Frame, { name }: DeletedCluster): Promise<Locator> {
  const drawer = frame.getByTestId("capi-cluster-details");

  await openExtensionPage(frame, "clusters");
  await drawer.waitFor({ state: "detached", ...viewTimeout });
  await rowOf(frame, name).click(viewTimeout);
  await until(`the details of ${name}`, async () => (await titleOf(drawer)) === `Cluster: ${name}`);
  return drawer;
}

function rowOf(frame: Frame, name: string): Locator {
  return frame.getByTestId("capi-clusters-page").getByTestId("capi-cluster-name").getByText(name, { exact: true });
}

/** Waits until the bin is on, or off with this reason, which describes it to who cannot see its tooltip (P2). */
export async function untilBin(drawer: Locator, why: string | undefined): Promise<void> {
  await expect
    .poll(
      () =>
        drawer.getByTestId(DELETE_CLUSTER).evaluateAll((bins) =>
          bins.map((bin) => ({
            off: bin.getAttribute("aria-disabled") === "true",
            why: (bin.getAttribute("aria-describedby") ?? "")
              .split(/\s+/)
              .map((id) => (id === "" ? "" : (document.getElementById(id)?.textContent ?? "")))
              .join(" ")
              .trim(),
          })),
        ),
      { ...viewTimeout, message: "the bin of the toolbar" },
    )
    .toEqual([{ off: why !== undefined, why: why ?? "" }]);
}

// The confirmation

/** Presses the bin, and gives the confirmation once it says what goes and asks for the name, or is refused. */
export async function openDeletion(frame: Frame, drawer: Locator, state = "name-to-type"): Promise<Locator> {
  const dialog = confirmationOf(frame);

  await untilBin(drawer, undefined);
  await drawer.getByTestId(DELETE_CLUSTER).click(viewTimeout);
  await dialog.waitFor(viewTimeout);
  await untilState(dialog, state);
  return dialog;
}

/** The parts of the confirmation, each by its title with its lines, as a reader sees them; one with no line is not there. */
export function partsOf(dialog: Locator): Promise<Record<string, string[]>> {
  return dialog.evaluate((element) => {
    const textOf = (each: Element) => (each.textContent ?? "").replace(/\s+/g, " ").trim();
    const lists = [...element.querySelectorAll("ul")].filter((list) => list.closest('[role="status"]') === null);

    return Object.fromEntries(
      lists.map((list) => [
        list.previousElementSibling === null ? "" : textOf(list.previousElementSibling),
        [...list.children].map(textOf),
      ]),
    );
  });
}

// Waits until a part says these lines and no other: a part that rests on a read comes once it was read.
async function untilPart(dialog: Locator, title: string, lines: readonly string[] | undefined) {
  await expect.poll(async () => (await partsOf(dialog))[title], { ...viewTimeout, message: title }).toEqual(lines);
}

/** Types the name and confirms, and waits until the confirmation closed. */
export async function confirmDeletion(dialog: Locator, { name }: DeletedCluster): Promise<void> {
  await dialog.getByTestId(ACTION_NAME).fill(name);
  await confirm(dialog, "Delete Cluster");
  await dialog.waitFor({ state: "detached", ...viewTimeout });
}

/** The notifications of a deletion: exactly these. */
export async function untilTold(frame: Frame, expected: readonly ReadNotification[]): Promise<void> {
  await expect
    .poll(() => notificationsOf(frame), { timeout: 10 * 1000, interval: 100, message: "the notifications" })
    .toEqual(expected);
}

// The button stays off with one letter of the name wrong, and Enter in its field sends nothing (P7).
async function typeWrong(dialog: Locator, { name }: DeletedCluster) {
  const field = dialog.getByTestId(ACTION_NAME);

  expect(await untilState(dialog, "name-to-type")).toContain(`Type ${name} to confirm.`);
  await field.fill(`${name.slice(0, -1)}${name.endsWith("x") ? "y" : "x"}`);
  await field.press("Enter");
  expect(await stateOf(dialog)).toBe("name-to-type");
  expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button with one letter wrong").toBe(false);
}

// The refusal of a confirmation: its words, the button off, and no field for the name (P7).
async function untilRefused(dialog: Locator, words: string) {
  await expect.poll(() => stateOf(dialog), viewTimeout).toBe("input-refused");
  expect(await untilState(dialog, "input-refused")).toContain(words);
  expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of a refused deletion").toBe(false);
  expect(await dialog.getByTestId(ACTION_NAME).count(), "the field of the name").toBe(0);
}

/** Registers D1 to D5, with the objects that they make and take away. */
export function deletionCases({ cluster, opened, named }: DeletionStage): void {
  // What the cluster holds

  function onCluster(verb: string, { namespace, name }: DeletedCluster, ...args: string[]): string {
    return cluster.kubectl([verb, CLUSTERS, name, "--namespace", namespace, ...args]);
  }

  const read = (target: DeletedCluster) => JSON.parse(onCluster("get", target, "--output", "json")) as KubeObject;
  const isThere = (target: DeletedCluster) =>
    onCluster("get", target, "--ignore-not-found", "--output", "name").trim() !== "";
  const uidOf = (object: KubeObject) => String(object.metadata.uid);

  function patch(target: DeletedCluster, change: unknown) {
    onCluster("patch", target, "--type", "merge", "--patch", JSON.stringify(change));
  }

  function create(objects: readonly KubeObject[]) {
    cluster.kubectl(["create", "--filename", "-"], {
      input: JSON.stringify({ apiVersion: "v1", kind: "List", items: objects }),
    });
  }

  // The deletion ends as the controller of the project would end it.
  const letGo = (target: DeletedCluster) => patch(target, { metadata: { finalizers: null } });

  // Another client deletes the Cluster and makes one of the same name.
  function makeAgain(target: DeletedCluster): KubeObject {
    const again = madeAgain(read(target));

    letGo(target);
    onCluster("delete", target, "--wait", "--timeout", "60s");
    create([again]);
    return read(target);
  }

  function removePolicy() {
    for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
      cluster.kubectl(["delete", `${kind}.admissionregistration.k8s.io`, DELETION_POLICY, "--ignore-not-found"]);
    }
  }

  function expectAsked(before: KubeObject, target: DeletedCluster) {
    const after = read(target);

    expect(uidOf(after)).toBe(uidOf(before));
    expect(after.metadata.deletionTimestamp, "the deletion time").toEqual(expect.any(String));
    expect(after.metadata.finalizers).toEqual([CLUSTER_FINALIZER]);
  }

  function expectNotAsked(target: DeletedCluster) {
    expect(read(target).metadata.deletionTimestamp, `the deletion time of ${target.name}`).toBeUndefined();
  }

  // A step of a case, with every request that is no GET that the frame sends in it, in their order and each whole, the
  // lists of the Nodes, one for each question about the permission, since each is of one opening, and the answers to a
  // DELETE that are no success. `run` gives the requests that it must have sent, once it is over.
  async function step(
    run: () => Promise<readonly NamedWrite[]>,
    answers: readonly { readonly target: DeletedCluster; readonly status: string }[] = [],
  ) {
    const { session, frame, recorder } = opened();
    const leftOutBefore = session.writeAnswersLeftOut().length;
    const end = session.expectWriteAnswers(
      answers.map(({ target, status }) => ({
        frameHost: new URL(frame.url()).host,
        method: "DELETE",
        path: clusterPathOf(target),
        status,
      })),
    );
    const since = Date.now();

    try {
      const expected = await run();

      await untilQuiet(recorder, since);
      named.push(...expected);

      const sent = requestsBetween(recorder.requests(), since);

      expect(namedWrites(sent), "the requests that are no GET").toEqual(expected);
      expect(nodeRequests(sent), "the lists of the Nodes, one for each confirmation").toEqual(
        expected.filter(({ method }) => method === "POST").map(() => NODES_PATH),
      );
      expect(await session.newErrors()).toEqual([]);
      expect(
        session
          .writeAnswersLeftOut()
          .slice(leftOutBefore)
          .map((each) => each.split(" ")[0]),
        "the answers to a DELETE that are no success",
      ).toEqual(answers.map(({ status }) => status));
      await closeNotifications(frame);
    } finally {
      end();
    }
  }

  // What the views show of an accepted deletion that no controller has begun: Deleting, with no stage, and the bin off.
  async function untilShownDeleting(details: Locator) {
    const row = details
      .getByTestId("capi-details-activity-row")
      .filter({ has: opened().frame.locator('[data-testid="capi-details-activity"][data-word="Deleting"]') });

    await expect
      .poll(() => row.getByTestId("capi-details-stage").allTextContents(), { ...viewTimeout, message: "the stage" })
      .toEqual(["Stage: none written yet"]);
    await untilBin(details, WHY_DELETING);
  }

  describe("the deletion of a Cluster (SPEC-0026)", () => {
    beforeAll(async () => {
      const { frame } = opened();
      const objects = deletionObjects({
        healthy: setOf("healthy"),
        withoutTopology: setOf("without-topology"),
        machinePools: setOf("machine-pools"),
        deleting: setOf("deleting"),
      });

      // What a run that was killed left goes first: the policy would refuse the deletion of a Cluster.
      removePolicy();
      applyObjects(cluster, DELETION_NAMESPACE, objects);
      console.log(`applied ${objects.length} objects in ${DELETION_NAMESPACE}`);
      await openExtensionPage(frame, "clusters");
      await selectNamespaces(frame, [DELETION_NAMESPACE]);
    }, stepTimeout);

    // Every step of the end is made also when one before it failed. `removeObjects` takes the finalizers away before it
    // deletes the namespace, which no controller would do here: a namespace with a Cluster that keeps its own never goes.
    afterAll(async () => {
      const { frame } = opened();
      const failures: unknown[] = [];

      for (const end of [
        removePolicy,
        // The frame leaves the namespace before it goes.
        async () => {
          await openExtensionPage(frame, "clusters");
          await selectNamespaces(frame, [ACTIONS_NAMESPACE]);
        },
        () => removeObjects(cluster, DELETION_NAMESPACE),
      ]) {
        try {
          await end();
        } catch (error) {
          failures.push(error);
        }
      }
      if (failures.length > 0) {
        throw new AggregateError(failures, `The end of the steps of the deletion failed: ${failures.join("; ")}`);
      }
    }, 600 * 1000);

    it(
      "D1: deletes a Cluster from the toolbar of its details over the page, by the mouse: every line of the confirmation, one wrong letter that keeps the button off, one DELETE, and Deleting with no stage until the finalizer goes, then no row (scenario 1; P1, P3, P4, P7, P9, P11)",
      async () => {
        const { frame } = opened();
        const target = FROM_THE_PAGE;
        const before = read(target);
        const drawer = await openFromPage(frame, target);

        await step(async () => {
          const dialog = await openDeletion(frame, drawer);

          expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(`Delete Cluster ${target.name}`);
          // Every part and every line, so that nothing is said of a proof, of a manager or of what holds it.
          expect(await partsOf(dialog)).toEqual({
            "What is written": [`DELETE Cluster ${target.namespace}/${target.name}`],
            "What goes": GOES_WITH_HEALTHY,
            "What stays": [
              AT_PROVIDER,
              `The ClusterClass quick-start, and everything else in the namespace ${target.namespace}.`,
              ITS_ENTRY,
            ],
            "What happens then": THEN,
            "What is not undone": [NOT_UNDONE],
          });
          await typeWrong(dialog, target);
          expectNotAsked(target);
          await confirmDeletion(dialog, target);
          await untilTold(frame, [askedToDelete(target)]);
          await untilShownDeleting(drawer);
          return [deletionReviewOf(target), deletionOf(target, uidOf(before))];
        });
        expectAsked(before, target);

        // The end of the deletion, which the controller of the project writes: no Cluster, no row, no bin.
        letGo(target);
        await until("the Cluster to go", async () => !isThere(target));
        await rowOf(frame, target.name).waitFor({ state: "detached", ...viewTimeout });
        await expect.poll(() => drawer.getByTestId(DELETE_CLUSTER).count(), viewTimeout).toBe(0);
      },
      stepTimeout,
    );

    it(
      "D1: deletes a Cluster with no topology from the root of its tree by the keyboard alone, with one name and Enter, and the focus comes back to the bin (scenario 1; P1, P3, P4, P7, P9)",
      async () => {
        const { session, frame } = opened();
        const { keyboard } = session.window;
        const target = FROM_THE_TREE;
        const before = read(target);
        const tree = await openTree(frame, target.namespace, target.name);
        const drawer = detailsOf(frame);
        const held = () => frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");

        // The search of the page gives the frame the focus of the window; every step after it is a key.
        await frame.getByTestId("capi-tree-page").locator('input[placeholder^="Search"]').click(viewTimeout);
        for (let presses = 0; !(await activeOf(tree)).focused; presses++) {
          if (presses === 20) throw new Error("20 presses of Tab did not reach the tree");
          await keyboard.press("Tab");
        }
        await keyboard.press("Home");
        await keyboard.press("Enter");
        await until("the details of the root", async () => (await titleOf(drawer)) === `Cluster: ${target.name}`);
        await untilBin(drawer, undefined);

        await step(async () => {
          const dialog = confirmationOf(frame);

          for (let presses = 0; (await held()) !== DELETE_CLUSTER; presses++) {
            if (presses === 200) throw new Error("200 presses of Tab did not reach the bin");
            await keyboard.press("Tab");
          }
          await keyboard.press("Enter");
          await dialog.waitFor(viewTimeout);
          await untilState(dialog, "name-to-type");
          await until("the field of the name to hold the focus", async () => (await held()) === ACTION_NAME);

          const parts = await partsOf(dialog);

          expect(parts["What goes"]).toEqual(GOES_WITHOUT_TOPOLOGY);
          expect(parts["What stays"]).toEqual([
            AT_PROVIDER,
            `Everything else in the namespace ${target.namespace}.`,
            ITS_ENTRY,
          ]);

          // The words are longer than the window: the part that scrolls is the stop of Tab before the field.
          await keyboard.press("Shift+Tab");
          expect(await held(), "the stop before the field").toBe(ACTION_CONTENT);
          await keyboard.press("PageDown");
          await expect
            .poll(() => dialog.getByTestId(ACTION_CONTENT).evaluate(({ scrollTop }) => scrollTop), {
              ...viewTimeout,
              message: "how far the keyboard scrolled the words",
            })
            .toBeGreaterThan(0);
          await keyboard.press("Tab");
          expect(await held(), "the stop after them").toBe(ACTION_NAME);
          await keyboard.type(target.name);
          await untilState(dialog, "ready");
          await keyboard.press("Enter");
          await dialog.waitFor({ state: "detached", ...viewTimeout });
          await untilTold(frame, [askedToDelete(target)]);
          expect(await held(), "what has the focus once the confirmation closed").toBe(DELETE_CLUSTER);
          await untilShownDeleting(drawer);
          return [deletionReviewOf(target), deletionOf(target, uidOf(before))];
        });
        expectAsked(before, target);
        letGo(target);
        await until("the Cluster to go", async () => !isThere(target));
        await expect.poll(() => drawer.getByTestId(DELETE_CLUSTER).count(), viewTimeout).toBe(0);
      },
      stepTimeout,
    );

    it(
      "D2: turns the bin off, with why, for a Cluster that either form pauses, and for one that is being deleted, whose stage the details show; a press opens nothing (scenario 3; P1, P2, P9)",
      async () => {
        const { frame } = opened();
        const target = PAUSED_BY_STEPS;

        await step(async () => {
          const drawer = await openFromPage(frame, target);
          const pressed = async (view: Locator) => {
            // The bin says that it is off by `aria-disabled` alone, for which Playwright would wait.
            await view.getByTestId(DELETE_CLUSTER).click({ force: true });
            expect(await confirmationOf(frame).count(), "the confirmation of a bin that is off").toBe(0);
          };

          for (const [form, change, back] of [
            ["the field", { spec: { paused: true } }, { spec: { paused: null } }],
            [
              "the annotation",
              { metadata: { annotations: { [PAUSED_ANNOTATION]: "" } } },
              { metadata: { annotations: { [PAUSED_ANNOTATION]: null } } },
            ],
          ] as const) {
            await untilBin(drawer, undefined);
            console.log(`pause ${target.name} by ${form}`);
            patch(target, change);
            try {
              await untilBin(drawer, WHY_PAUSED);
              await pressed(drawer);
            } finally {
              patch(target, back);
            }
          }
          await untilBin(drawer, undefined);

          await openTree(frame, DELETING.namespace, DELETING.name, {
            details: `cluster.x-k8s.io/Cluster/${DELETING.name}`,
          });

          const root = detailsOf(frame);

          await until("the details of the root", async () => (await titleOf(root)) === `Cluster: ${DELETING.name}`);
          await untilBin(root, WHY_DELETING);
          expect(await root.getByTestId("capi-details-stage").textContent()).toMatch(
            /^Stage: WaitingForWorkersDeletion/,
          );
          await pressed(root);
          return [];
        });
        expectNotAsked(target);
      },
      stepTimeout,
    );

    it(
      "D3: warns when the Node of this cluster is marked as a machine of the Cluster, refuses with no field when a Machine of it has the provider ID of that Node too, and warns when it is the Machine alone (scenario 2; P5, P7, P11)",
      async () => {
        const { frame } = opened();
        const target = LIKE_THE_MANAGEMENT;
        const [node] = (JSON.parse(cluster.kubectl(["get", "nodes", "--output", "json"])) as { items: KubeObject[] })
          .items;
        const providerID = node.spec?.providerID;
        const { name } = node.metadata;
        const machine = machineOnNode(
          { withoutTopology: setOf("without-topology") },
          String(providerID),
          uidOf(read(target)),
        );
        const look = "Look at this first";
        const marked = `This may be the cluster that you are in: the Node ${name} is marked as a machine of it. ${HALFWAY}`;
        const annotationsOf = () =>
          (JSON.parse(cluster.kubectl(["get", "node", name, "--output", "json"])) as KubeObject).metadata.annotations;
        const mark = (...values: string[]) => cluster.kubectl(["annotate", "node", name, ...values, "--overwrite"]);
        const unmark = () => mark(`${NODE_CLUSTER_NAME}-`, `${NODE_CLUSTER_NAMESPACE}-`);
        const removeMachine = () =>
          cluster.kubectl([
            ...["delete", MACHINES, machine.metadata.name, "--namespace", target.namespace],
            ...["--ignore-not-found", "--wait", "--timeout", "60s"],
          ]);

        if (typeof providerID !== "string" || providerID === "") throw new Error(`The Node ${name} has no provider ID`);
        for (const annotation of [NODE_CLUSTER_NAME, NODE_CLUSTER_NAMESPACE]) {
          expect(annotationsOf()?.[annotation], `${annotation} of the Node before the step`).toBeUndefined();
        }

        try {
          await step(async () => {
            mark(`${NODE_CLUSTER_NAME}=${target.name}`, `${NODE_CLUSTER_NAMESPACE}=${target.namespace}`);

            const drawer = await openFromPage(frame, target);
            const first = await openDeletion(frame, drawer);

            await untilPart(first, look, [marked]);
            expect(await first.getByTestId(ACTION_NAME).count(), "the field of the name beside a warning").toBe(1);

            // The second proof, while the confirmation is open: the Nodes are not listed again, and the Machines are live.
            create([machine]);
            await untilRefused(
              first,
              `You are in this cluster: the Node ${name} is one of its machines. What deletes a Cluster runs here, and would stop halfway, leaving the rest at your provider. Move the management to another cluster first.`,
            );
            await cancel(first);

            // The Machine alone.
            unmark();

            const second = await openDeletion(frame, drawer);

            await untilPart(second, look, [
              `This may be the cluster that you are in: the Node ${name} has the same machine as Machine ${machine.metadata.name}. ${HALFWAY}`,
            ]);
            expect(await second.getByTestId(ACTION_NAME).count(), "the field of the name beside a warning").toBe(1);
            await cancel(second);
            return [deletionReviewOf(target), deletionReviewOf(target)];
          });
        } finally {
          try {
            unmark();
          } finally {
            removeMachine();
          }
        }
        for (const annotation of [NODE_CLUSTER_NAME, NODE_CLUSTER_NAMESPACE]) {
          expect(annotationsOf()?.[annotation], `${annotation} of the Node after the step`).toBeUndefined();
        }
        expectNotAsked(target);
      },
      stepTimeout,
    );

    it(
      "D4: names another tool that also wrote the Cluster, in the mark of a warning (scenario 4; P6)",
      async () => {
        const { frame } = opened();

        cluster.kubectl(["apply", "--server-side", "--field-manager=another-tool", "--filename", "-"], {
          input: JSON.stringify(appliedCluster({ healthy: setOf("healthy") })),
        });
        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, APPLIED));

          await untilPart(dialog, "Look at this first", [
            "another-tool also wrote this Cluster, and can create it again, new and empty.",
          ]);
          expect(
            await dialog.locator('[data-testid="capi-action-list"][data-tone="warning"]').count(),
            "the parts in the mark of a warning",
          ).toBe(1);
          await cancel(dialog);
          return [deletionReviewOf(APPLIED)];
        });
        expectNotAsked(APPLIED);
      },
      stepTimeout,
    );

    it(
      "D4: says what can hold the deletion, a class that is not there, a part that is paused and a hook of a Machine, for a Cluster with its finalizer, and that nothing holds one without it, which one DELETE removes (scenario 4; P4, P6)",
      async () => {
        const { frame } = opened();
        const before = read(NOT_HELD);

        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, HELD));

          await untilPart(dialog, "What can hold it", [
            `Its ClusterClass ${ABSENT_CLASS} is not there: the deletion can wait until it is back, and then starts by itself.`,
            `MachineDeployment ${HELD_DEPLOYMENT} is paused: the deletion waits there until it is resumed.`,
            `Machine ${HELD_MACHINE} has the hook ${HOOK}: the deletion waits until it is done.`,
          ]);

          const parts = await partsOf(dialog);

          expect(parts["What goes"]).toEqual([
            "1 MachineDeployment, with 1 Machine",
            "1 Machine on its own",
            MADE_FOR_IT,
          ]);
          expect(parts["What happens then"]).toEqual(THEN);
          await cancel(dialog);
          return [deletionReviewOf(HELD)];
        });
        expectNotAsked(HELD);

        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, NOT_HELD));

          await untilPart(dialog, "What happens then", [
            "Nothing holds this Cluster: it goes at once, and what it owns after it.",
          ]);
          expect(Object.keys(await partsOf(dialog))).not.toContain("What can hold it");
          await confirmDeletion(dialog, NOT_HELD);
          await untilTold(frame, [askedToDelete(NOT_HELD)]);
          return [deletionReviewOf(NOT_HELD), deletionOf(NOT_HELD, uidOf(before))];
        });
        expect(isThere(NOT_HELD), "the Cluster with no finalizer after its DELETE").toBe(false);
        await rowOf(frame, NOT_HELD.name).waitFor({ state: "detached", ...viewTimeout });
      },
      stepTimeout,
    );

    it(
      "D5: says that the Cluster is gone when somebody makes it again while the confirmation is open, and deletes nothing (scenario 6; P3, G7)",
      async () => {
        const { frame } = opened();
        const before = read(MADE_AGAIN);
        let after: KubeObject | undefined;

        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, MADE_AGAIN));

          await dialog.getByTestId(ACTION_NAME).fill(MADE_AGAIN.name);
          await untilState(dialog, "ready");
          after = makeAgain(MADE_AGAIN);
          expect(uidOf(after)).not.toBe(uidOf(before));
          expect(await untilState(dialog, "gone")).toBe(GONE);
          // The new one is in the store by now, and still is another Cluster.
          await untilQuiet(opened().recorder, Date.now());
          expect(await stateOf(dialog)).toBe("gone");
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await cancel(dialog);
          return [deletionReviewOf(MADE_AGAIN)];
        });
        expect(uidOf(read(MADE_AGAIN))).toBe(after === undefined ? "" : uidOf(after));
        expectNotAsked(MADE_AGAIN);
      },
      stepTimeout,
    );

    it(
      "D5: deletes no other Cluster that has the name now, made while the DELETE is on its way (scenario 6; P3, G2, G7)",
      async () => {
        const { session, frame } = opened();
        const before = read(MADE_AGAIN);
        let after: KubeObject | undefined;

        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, MADE_AGAIN));
          const held = await holdRequest(session, frame, {
            method: "DELETE",
            path: clusterPathOf(MADE_AGAIN),
            at: "sent",
          });

          try {
            await dialog.getByTestId(ACTION_NAME).fill(MADE_AGAIN.name);
            await confirm(dialog, "Delete Cluster");
            await held.arrived();
            expect(await stateOf(dialog)).toBe("sending");
            after = makeAgain(MADE_AGAIN);
            expect(uidOf(after)).not.toBe(uidOf(before));
            await held.letGo();
            expect(await untilState(dialog, "gone")).toBe(GONE);
            expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          } finally {
            await held.end();
          }
          expect(await notificationsOf(frame)).toEqual([]);
          await cancel(dialog);
          return [deletionReviewOf(MADE_AGAIN), deletionOf(MADE_AGAIN, uidOf(before))];
        }, [{ target: MADE_AGAIN, status: "409" }]);
        expect(uidOf(read(MADE_AGAIN))).toBe(after === undefined ? "" : uidOf(after));
        expectNotAsked(MADE_AGAIN);
      },
      stepTimeout,
    );

    it(
      "D5: turns the button off when somebody pauses the Cluster while the confirmation is open, and asks for the name again once it is resumed (P8)",
      async () => {
        const { frame } = opened();
        const target = PAUSED_BY_STEPS;

        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, target));

          try {
            patch(target, { spec: { paused: true } });
            await untilRefused(dialog, WHY_PAUSED);
          } finally {
            patch(target, { spec: { paused: null } });
          }
          await dialog.getByTestId(ACTION_NAME).waitFor(viewTimeout);
          await untilState(dialog, "name-to-type");
          await cancel(dialog);
          return [deletionReviewOf(target)];
        });
        expectNotAsked(target);
      },
      stepTimeout,
    );

    it(
      "D5: shows the sentence of a policy that refuses the DELETE, with no notification and the Cluster as it was, and deletes it from the same confirmation once the policy is gone (scenario 7; P3, G7)",
      async () => {
        const { frame } = opened();
        const target = REFUSED_DELETION;
        const before = read(target);
        // The API server takes a policy up, and lets it go, some seconds later: a dry run of `kubectl` says when.
        const untilPolicy = (refuses: boolean) =>
          until(`the policy to ${refuses ? "refuse" : "let"} a dry run`, async () => {
            try {
              onCluster("delete", target, "--dry-run=server");
              return !refuses;
            } catch (error) {
              return refuses && String(error).includes(DELETION_POLICY_WORDS);
            }
          });

        create(deletionPolicyObjects());
        try {
          await untilPolicy(true);
          await step(async () => {
            const dialog = await openDeletion(frame, await openFromPage(frame, target));

            await dialog.getByTestId(ACTION_NAME).fill(target.name);
            await confirm(dialog, "Delete Cluster");

            const said = await untilState(dialog, "refused");

            expect(said).toContain("The API server refused this. Nothing was written.");
            expect(said).toContain(DELETION_POLICY_WORDS);
            expect(await notificationsOf(frame), "the notifications of a refusal").toEqual([]);
            expect(read(target).metadata.resourceVersion, "the version of the Cluster").toBe(
              before.metadata.resourceVersion,
            );

            removePolicy();
            await untilPolicy(false);
            await confirmDeletion(dialog, target);
            await untilTold(frame, [askedToDelete(target)]);
            return [deletionReviewOf(target), deletionOf(target, uidOf(before)), deletionOf(target, uidOf(before))];
          }, [{ target, status: "422" }]);
        } finally {
          removePolicy();
        }
        expectAsked(before, target);
      },
      stepTimeout,
    );

    it(
      "D5: tells as accepted, late, a DELETE that the cluster applied and whose answer was a 500, and sends it once (P3, G7)",
      async () => {
        const { session, frame } = opened();
        const target = LOST_ANSWER;
        const before = read(target);

        await step(async () => {
          const dialog = await openDeletion(frame, await openFromPage(frame, target));
          const held = await holdRequest(session, frame, {
            method: "DELETE",
            path: clusterPathOf(target),
            at: "answered",
          });

          try {
            await dialog.getByTestId(ACTION_NAME).fill(target.name);
            await confirm(dialog, "Delete Cluster");
            await held.arrived();
            expectAsked(before, target);
            await held.answer(500, "The answer was lost");
            await dialog.waitFor({ state: "detached", ...viewTimeout });
          } finally {
            await held.end();
          }
          await untilTold(frame, [{ status: "info", text: `Cluster ${target.name} is being deleted.` }]);
          return [deletionReviewOf(target), deletionOf(target, uidOf(before))];
        }, [{ target, status: "500" }]);
        expectAsked(before, target);
      },
      stepTimeout,
    );
  });
}

/** What the restricted session gives to D6. */
export interface RestrictedStage extends Pick<DeletionStage, "cluster"> {
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  /**
   * Runs with an identity that lists the Clusters and their parts in the namespace of `healthy`, but no Machine and no
   * Node, and deletes nothing, on the page of the Clusters of that namespace, with the refusals of its reads expected.
   */
  readonly withoutMachines: (run: () => Promise<void>) => Promise<void>;
}

/** Registers D6. */
export function restrictedDeletionCase(title: string, { cluster, opened, withoutMachines }: RestrictedStage): void {
  // The message of the refusal as the cluster writes it, which the confirmation repeats.
  function refusalOfNodes(): string {
    const { status, stderr } = cluster.impersonate(IDENTITY_USER, ["get", "--raw", NODES_PATH]);
    const message = /^Error from server \(Forbidden\): (.+)$/m.exec(stderr)?.[1]?.trim();

    if (status === 0 || message === undefined) throw new Error("The cluster does not refuse the Nodes to the identity");
    return message;
  }

  it(
    title,
    async () => {
      const target = { namespace: "freelens-capi-healthy", name: "freelens-capi-healthy" };
      const versionOf = () =>
        cluster.kubectl([
          ...["get", CLUSTERS, target.name, "--namespace", target.namespace],
          ...["--output", "jsonpath={.metadata.uid} {.metadata.resourceVersion} {.metadata.deletionTimestamp}"],
        ]);
      const before = versionOf();

      await withoutMachines(async () => {
        const { session, frame } = opened();
        const drawer = await openFromPage(frame, target);
        const recorder = recordRequests(session.window);

        try {
          const since = Date.now();
          const dialog = await openDeletion(frame, drawer, "not-allowed");

          expect(await untilState(dialog, "not-allowed")).toBe(
            `Your account may not delete clusters in the namespace ${target.namespace}.`,
          );
          // The two reads that are missing, each said, and neither turns anything off by itself (P5, P10).
          await untilPart(dialog, "Look at this first", [
            `Not checked whether this is the cluster that you are in: its Nodes could not be read. ${refusalOfNodes()}`,
            "The Machines could not be read: more can go than this list says.",
          ]);
          // What was read is counted as it is, the Machines from what their owners write.
          expect((await partsOf(dialog))["What goes"]).toEqual(GOES_WITH_HEALTHY);

          // The name alone does not turn the button on for who may not delete.
          await dialog.getByTestId(ACTION_NAME).fill(target.name);
          await dialog.getByTestId(ACTION_NAME).press("Enter");
          expect(await stateOf(dialog)).toBe("not-allowed");
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may not delete").toBe(false);
          expect(await notificationsOf(frame), "the notifications of a list that is refused").toEqual([]);
          await cancel(dialog);

          const sent = await untilQuiet(recorder, since);

          expect(namedWrites(sent), "the requests that are no GET").toEqual([deletionReviewOf(target)]);
          expect(nodeRequests(sent), "the lists of the Nodes").toEqual([NODES_PATH]);
        } finally {
          recorder.stop();
        }
      });
      expect(versionOf(), "the Cluster after the step").toBe(before);
    },
    stepTimeout,
  );
}
