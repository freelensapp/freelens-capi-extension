/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps that scale through the topology of a Cluster, and the control planes, on the cluster of the definitions
// (SPEC-0018, D1, D2, D4, D6, D7), which the session of the actions and the restricted one register in one line each, on
// the app that they opened. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.
//
// `topologyScalingSteps` makes its objects in a namespace of its own beside that of the session, sets the filter of the
// host to it, and at its end, also when a step failed, sets the filter back and deletes the namespace and the policy of
// D7. No controller of the project runs there, so an object keeps its number while the topology asks for another, and
// each case starts from the specs of the Clusters of the files, which it puts back with `kubectl`. It checks:
//
// 1. D1: the number of a MachineDeployment written in the topology of its Cluster from its page, from its node in the
//    tree and, by the keyboard alone, from the table Parts; that of a MachinePool; and that of a control plane, after its
//    dry run: one PATCH of the Cluster each, one notification, "which asks for" in the row Desired;
// 2. D2: a control plane of another provider to 0, with its name typed;
// 3. D4: the entry that moves to another index while the confirmation is open, and while the request is on its way; a
//    number that changes; and an entry that is taken away, beside one of its name in the other list, which stays;
// 4. D6: a KubeadmControlPlane that no topology sizes to fewer, whose name must be typed;
// 5. D7: a policy that refuses a number of the control plane as invalid, and another as forbidden: the Cluster is not
//    written.
//
// `scalingWithoutCheck` is the rest of D7: the identity that may patch the Clusters and not their control plane is that
// of the restricted session. Nothing is written there.
//
// At the end of each step the requests that are no GET are exactly those that it names, whole.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { applyObjects, removeObjects } from "../../e2e/scripts/commands.mts";
import { FIXTURES_FOLDER, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { namedWrites, pathOf, reviewOf, scaleOf, specProblems, versionedResourceOf } from "./actions-objects";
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
  SCALE_HINT,
  SCALE_NOW,
  scaleButtonOf,
  scaleButtonState,
  stateOf,
  untilClosed,
  untilState,
} from "./actions-page";
import { openClusterDetails, readTopology } from "./cluster-topology-page";
import {
  CONTROL_PLANE_LIST,
  controlPlaneAddressOf,
  controlPlaneDetailsOf,
  openControlPlanesPage,
} from "./control-planes-page";
import { holdRequest, openExtensionPage, recordRequests, selectNamespaces, untilQuiet } from "./extension-helpers";
import { MACHINE_DEPLOYMENT_LIST, openMachineDeploymentsPage, replicaDetailsOf } from "./machine-deployments-page";
import { MACHINE_POOL_LIST, machinePoolDetailsOf, openMachinePoolsPage } from "./machine-pools-page";
import { requestsBetween } from "./request-checks";
import {
  DEPLOYMENT_ENTRY,
  labelOfNumber,
  numberAt,
  PLAIN_SCALING,
  POOL_ENTRY,
  placeOfEntry,
  SCALING_CLUSTERS,
  SCALING_POLICY,
  SCALING_REFUSALS,
  scaleCheckOf,
  scalingPolicyObjects,
  TWIN_REPLICAS,
  topologyProblems,
  topologyScaleOf,
  topologyScalingNamespaceOf,
  topologyScalingObjects,
  writtenOf,
} from "./topology-scaling-objects";
import { detailsOf, openTree, titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite, WrittenTarget } from "./actions-objects";
import type { TopologyPlace } from "./topology-scaling-objects";
import type { RestrictedUpgradeInputs, UpgradeStepInputs } from "./upgrade-steps";

type Fields = Record<string, any>;

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;

const setOf = (state: string) => readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state));

// The words of the views, written by hand and never taken from those of the code under test.
const SET_BY = "set by the topology of its Cluster";
const ASKS = (count: number) => `${SET_BY}, which asks for ${count}`;
const WRITTEN_THERE = (kind: string) =>
  `The topology of the Cluster sets it, so it is written there, and the topology gives it to the ${kind}.`;
const NO_ENTRY = "The topology of its Cluster has no entry for it.";
const EVEN = "An even number is refused, unless this control plane uses an external etcd.";
const REFUSED_BY_CHECK = "The control plane would refuse this. Nothing was written.";
const MOVED =
  "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.";

/** The words of the notification of a scaling that was accepted. */
export const askedFor = (of: string, { kind, name }: Pick<WrittenTarget, "kind" | "name">) => ({
  status: "ok",
  text: `Asked for ${of} for ${kind} ${name}. Its details show how far it is.`,
});

// The views, which the steps on the real project open too

const listOf = ({ kind }: Pick<WrittenTarget, "kind">) =>
  kind === "MachineDeployment"
    ? MACHINE_DEPLOYMENT_LIST
    : kind === "MachinePool"
      ? MACHINE_POOL_LIST
      : CONTROL_PLANE_LIST;

/** The details of a MachineDeployment, a MachinePool or a control plane over the page of its kind, by their address. */
export async function scaledDetailsOf(frame: Frame, { kind, namespace, name }: WrittenTarget): Promise<Locator> {
  const details = `${namespace}/${name}`;

  switch (kind) {
    case "MachineDeployment":
      await openMachineDeploymentsPage(frame, { details });
      return replicaDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, name);
    case "MachinePool":
      await openMachinePoolsPage(frame, { details });
      return machinePoolDetailsOf(frame, name);
    default:
      await openControlPlanesPage(frame, { details: controlPlaneAddressOf({ kind, namespace, name }) });
      return controlPlaneDetailsOf(frame, { kind, name });
  }
}

const textOf = async (locator: Locator) => ((await locator.textContent()) ?? "").replace(/\s+/g, " ").trim();

/** The row Desired as a view shows it: the number with its unit, and who sets it, with the number that it asks for. */
export async function desiredRowOf(
  view: Locator,
  target: Pick<WrittenTarget, "kind">,
): Promise<{ readonly desired: string; readonly setBy: string | undefined }> {
  const { cellTestId } = listOf(target);
  const setBy = view.getByTestId(`${cellTestId}-set-by`);

  return {
    desired: await textOf(view.getByTestId(`${cellTestId}-counter-desired-value`)),
    setBy: (await setBy.count()) === 0 ? undefined : await textOf(setBy.first()),
  };
}

/** Waits until the row Desired of a view says a number and who sets it. */
export async function untilDesired(
  view: Locator,
  target: Pick<WrittenTarget, "kind" | "name">,
  expected: { readonly desired: string; readonly setBy: string | undefined },
) {
  await expect
    .poll(() => desiredRowOf(view, target), { ...viewTimeout, message: `the row Desired of ${target.name}` })
    .toEqual(expected);
}

/** Waits until the button Scale of an object of a view is on, or off with why. */
export async function untilScaleButton(
  view: Locator,
  scaled: Pick<WrittenTarget, "kind" | "name">,
  why: string | undefined = undefined,
) {
  await expect
    .poll(() => scaleButtonState(scaleButtonOf(view, scaled)), {
      ...viewTimeout,
      message: `the button Scale of ${scaled.name}`,
    })
    .toEqual({ on: why === undefined, why });
}

async function gone(dialog: Locator) {
  await untilClosed(dialog);
}

async function type(dialog: Locator, count: number) {
  await dialog.getByTestId(SCALE_FIELD).fill(String(count));
}

async function expectSaid(dialog: Locator, ...words: readonly string[]) {
  const said = await textOf(dialog);

  for (const each of words) expect(said).toContain(each);
}

/** An answer of the frame's own that is no success, which a step expects. */
interface RefusedWrite {
  readonly path: string;
  /** The query of a dry run. */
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

/** Registers D1, D2, D4, D6 and D7 in a namespace of their own, before the check of Safety of the session. */
export function topologyScalingSteps(inputs: UpgradeStepInputs): void {
  const { opened, kubectl } = inputs;
  const namespace = topologyScalingNamespaceOf(inputs.namespace);

  describe("the scaling through the topology of a Cluster, and of the control planes (SPEC-0018)", () => {
    const { healthy: HEALTHY, machinePools: POOLS, controlPlaneRemediating: REMEDIATING } = SCALING_CLUSTERS;
    // The specs that the cases change, as the cluster took them from the files.
    const specs = new Map<string, unknown>();

    const target = (kind: WrittenTarget["kind"], name: string): WrittenTarget => ({ kind, namespace, name });
    const clusterOf = (name: string) => target("Cluster", name);
    const CONTROL_PLANE_RESOURCE = "kubeadmcontrolplanes";

    function kubectlOn(object: WrittenTarget, verb: string, ...args: string[]): string {
      return kubectl([verb, versionedResourceOf(object), object.name, "--namespace", namespace, ...args]);
    }

    const read = (object: WrittenTarget): KubeObject =>
      JSON.parse(kubectlOn(object, "get", "--output", "json")) as KubeObject;
    const patch = (object: WrittenTarget, body: readonly unknown[]) =>
      kubectlOn(object, "patch", "--type", "json", "--patch", JSON.stringify(body));

    // The one object that a Cluster has of a kind, by the label of its entry.
    function ofEntry(kind: "MachineDeployment" | "MachinePool", cluster: string, entry: string): WrittenTarget {
      const label = kind === "MachineDeployment" ? "deployment-name" : "pool-name";
      const names = kubectl([
        ...["get", versionedResourceOf({ kind }), "--namespace", namespace],
        ...["--selector", `cluster.x-k8s.io/cluster-name=${cluster},topology.cluster.x-k8s.io/${label}=${entry}`],
        ...["--output", "jsonpath={.items[*].metadata.name}"],
      ]).trim();

      if (!/^\S+$/.test(names)) throw new Error(`The ${kind} of the entry ${entry} of ${cluster}: "${names}"`);
      return target(kind, names);
    }

    const deployment = () => ofEntry("MachineDeployment", HEALTHY, DEPLOYMENT_ENTRY);
    const controlPlaneOf = (cluster: KubeObject): KubeObject =>
      read(target("KubeadmControlPlane", (cluster.spec as Fields).controlPlaneRef.name));

    function placeOf(cluster: KubeObject, list: "machineDeployments" | "machinePools", name: string): TopologyPlace {
      const place = placeOfEntry(cluster, list, name);

      if (place === undefined) throw new Error(`The topology of ${cluster.metadata.name} has no ${name} in ${list}`);
      return place;
    }
    const placeOfDeployment = (cluster: KubeObject) => placeOf(cluster, "machineDeployments", DEPLOYMENT_ENTRY);

    // The specs of the files again, for whatever a case before this one left, one that failed too.
    function restore() {
      for (const name of [HEALTHY, POOLS, REMEDIATING]) {
        patch(clusterOf(name), [
          { op: "replace", path: "/spec", value: specs.get(name) ?? read(clusterOf(name)).spec },
        ]);
      }
    }

    // What somebody else does to the topology of `healthy` meanwhile.
    const ENTRIES = "/spec/topology/workers/machineDeployments";
    const FIRST = "md-first";
    const insertFirst = () =>
      patch(clusterOf(HEALTHY), [
        { op: "add", path: `${ENTRIES}/0`, value: { class: "default-worker", name: FIRST, replicas: 0 } },
      ]);
    // The list whole, since the API server refuses an empty one, and that entry is its only one.
    const removeEntry = () =>
      patch(clusterOf(HEALTHY), [
        { op: "test", path: `${ENTRIES}/0/name`, value: DEPLOYMENT_ENTRY },
        { op: "remove", path: ENTRIES },
      ]);

    // The number and the name of each part, as the table Parts shows them.
    const partsOf = async (view: Locator) =>
      ((await readTopology(view))?.parts ?? []).map(({ name, replicas }) => `${name} ${replicas}`);

    async function untilParts(view: Locator, expected: readonly string[]) {
      await expect.poll(() => partsOf(view), { ...viewTimeout, message: "the table Parts" }).toEqual(expected);
    }

    // The parts of `healthy` as the files have them, the entry of the pools under the same name the last.
    const partsOfHealthy = (cluster: KubeObject, ...others: readonly string[]) => [
      `${(cluster.spec as Fields).controlPlaneRef.name} 1`,
      ...others,
      `${DEPLOYMENT_ENTRY} 2`,
      `${DEPLOYMENT_ENTRY} ${TWIN_REPLICAS}`,
    ];

    // The details of `healthy` over the page of the Clusters, once their table says what the files do.
    async function partsOfFiles(): Promise<Locator> {
      const view = await openClusterDetails(opened().frame, namespace, HEALTHY);

      await untilParts(view, partsOfHealthy(read(clusterOf(HEALTHY))));
      return view;
    }

    // The details of the MachineDeployment of `healthy`, once its row says that nothing else is asked.
    async function deploymentOfFiles(object: WrittenTarget): Promise<Locator> {
      const view = await scaledDetailsOf(opened().frame, object);

      await untilDesired(view, object, { desired: "2 Machines", setBy: SET_BY });
      await untilScaleButton(view, object);
      return view;
    }

    async function told(...expected: readonly { readonly status: string; readonly text: string }[]) {
      await expect
        .poll(() => notificationsOf(opened().frame), {
          timeout: 10 * 1000,
          interval: 100,
          message: "the notifications",
        })
        .toEqual(expected);
    }

    // One number of a topology from the row Desired of its object to the Cluster, as one step: the words of the
    // confirmation, the one PATCH, the one notification, "which asks for" in the row, and the Cluster read back. The
    // object keeps its own number, since no controller runs.
    async function scaleInRow(
      { cluster, place, object, unit }: { cluster: string; place: TopologyPlace; object: WrittenTarget; unit: string },
      openView: () => Promise<Locator>,
      to: number,
      then: readonly string[],
    ) {
      const { frame } = opened();
      const before = read(clusterOf(cluster));
      const ofObject = read(object);
      const from = Number(numberAt(before, place));
      const own = Number(ofObject.spec?.replicas);
      const of = (count: number) => `${count} ${unit}${count === 1 ? "" : "s"}`;

      await step(inputs, async () => {
        const view = await openView();

        await untilDesired(view, object, { desired: of(own), setBy: from === own ? SET_BY : ASKS(from) });
        await untilScaleButton(view, object);

        const dialog = await openScale(frame, view);

        expect(await textOf(dialog.getByRole("heading", { level: 2 }))).toBe(`Scale ${object.kind} ${object.name}`);
        // The number of the entry, and not that of the object.
        expect(await textOf(dialog.getByTestId(SCALE_NOW))).toBe(`${from} now`);
        await type(dialog, to);
        await untilState(dialog, "ready");
        await expectSaid(
          dialog,
          `PATCH Cluster ${namespace}/${cluster}`,
          `${labelOfNumber(place)}: ${from} -> ${to}`,
          WRITTEN_THERE(object.kind),
          ...then,
        );
        await confirm(dialog, `Scale to ${to}`);
        await gone(dialog);
        await told(askedFor(of(to), object));
        await untilDesired(view, object, { desired: of(own), setBy: to === own ? SET_BY : ASKS(to) });
        return [
          reviewOf(clusterOf(cluster)),
          // The dry run goes to the control plane alone (G10).
          ...(place === "controlPlane" ? [reviewOf(object), scaleCheckOf(ofObject, CONTROL_PLANE_RESOURCE, to)] : []),
          topologyScaleOf(before, place, from, to),
        ];
      });
      expect(topologyProblems(before, read(clusterOf(cluster)), place, to), cluster).toEqual([]);
      expect(read(object).metadata.resourceVersion, `the ${object.kind} ${object.name}`).toBe(
        ofObject.metadata.resourceVersion,
      );
    }

    function removePolicy() {
      for (const kind of ["validatingadmissionpolicybindings", "validatingadmissionpolicies"]) {
        kubectl(["delete", `${kind}.admissionregistration.k8s.io`, SCALING_POLICY, "--ignore-not-found"]);
      }
    }

    // Runs a step under the policy, which the API server takes up, and drops, some seconds after `kubectl` says so.
    async function underPolicy(object: WrittenTarget, run: () => Promise<void>) {
      const refused = (): boolean =>
        SCALING_REFUSALS.every(({ replicas, words }) => {
          try {
            kubectlOn(
              object,
              "patch",
              ...["--type", "merge", "--dry-run=server", "--patch", JSON.stringify({ spec: { replicas } })],
            );
            return false;
          } catch (error) {
            if (String(error).includes(words)) return true;
            throw error;
          }
        });

      kubectl(["create", "--filename", "-"], {
        input: JSON.stringify({ apiVersion: "v1", kind: "List", items: scalingPolicyObjects(namespace) }),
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
      applyObjects(
        { kubectl },
        namespace,
        topologyScalingObjects(
          {
            healthy: setOf("healthy"),
            machinePools: setOf("machine-pools"),
            controlPlaneRemediating: setOf("control-plane-remediating"),
            kamajiHealthy: setOf("kamaji-healthy"),
          },
          namespace,
        ),
      );
      for (const name of [HEALTHY, POOLS, REMEDIATING]) specs.set(name, read(clusterOf(name)).spec);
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
                `The end of the steps of the scaling failed: ${failure instanceof Error ? failure.message : String(failure)}`,
            )
            .join("\n\n"),
        );
      }
    }, 600 * 1000);

    it(
      "D1, D2: writes the number of a MachineDeployment in the topology of its Cluster from the row Desired of its page, then from its node in the tree, and the row says which number the topology asks for while the object keeps its own (scenario 1; G1, G3, G7, P2, P3, P9)",
      async () => {
        restore();

        const { frame } = opened();
        const object = deployment();
        const scaled = {
          cluster: HEALTHY,
          place: placeOfDeployment(read(clusterOf(HEALTHY))),
          object,
          unit: "Machine",
        };

        await scaleInRow(scaled, () => scaledDetailsOf(frame, object), 4, [
          "2 more Machines are created, all together.",
        ]);
        await scaleInRow(
          scaled,
          async () => {
            await openTree(frame, namespace, HEALTHY, {
              details: `cluster.x-k8s.io/MachineDeployment/${object.name}`,
            });
            await until(
              `the details of the node of ${object.name}`,
              async () => (await titleOf(detailsOf(frame))) === `MachineDeployment: ${object.name}`,
            );
            return detailsOf(frame);
          },
          3,
          [
            "1 Machine is deleted: first those marked to go first",
            "A higher number later makes new Machines: one that is being deleted does not come back.",
          ],
        );
      },
      2 * stepTimeout,
    );

    it(
      "D1: writes the number of a MachineDeployment from its entry of the table Parts by the keyboard alone, and the focus comes back to the button of that entry; an entry with no object has its button off, and says why (scenario 1; G11, P2, P4, P5)",
      async () => {
        restore();

        const { session, frame } = opened();
        const { keyboard } = session.window;
        const before = read(clusterOf(HEALTHY));
        const place = placeOfDeployment(before);
        const object = deployment();
        const view = await partsOfFiles();
        const held = () =>
          frame.evaluate(() =>
            ["data-testid", "aria-label"].map((name) => document.activeElement?.getAttribute(name) ?? "").join(" "),
          );
        const own = `${SCALE_BUTTON} Scale MachineDeployment ${object.name}`;

        await untilScaleButton(view, object);
        // The entry of the pools under the same name has no object.
        await expect
          .poll(
            () =>
              scaleButtonState(view.locator(`[data-testid="${SCALE_BUTTON}"][aria-label="Scale ${DEPLOYMENT_ENTRY}"]`)),
            { ...viewTimeout, message: "the button of an entry with no object" },
          )
          .toEqual({ on: false, why: "There is no object to scale yet." });
        // The frame has the focus of the window from the title of the drawer; every step after it is a key.
        await frame.getByTestId("capi-cluster-details").locator(".drawer-title-text").click(viewTimeout);
        await step(inputs, async () => {
          const dialog = confirmationOf(frame);

          for (let presses = 0; (await held()) !== own; presses++) {
            if (presses === 300) throw new Error(`300 presses of Tab did not reach the button of ${object.name}`);
            await keyboard.press("Tab");
          }
          await keyboard.press("Enter");
          await dialog.waitFor(viewTimeout);
          await until("the field to hold the focus", async () => (await held()).startsWith(SCALE_FIELD));
          // The number of now is selected, so what is typed takes its place.
          await keyboard.type("5");
          await untilState(dialog, "ready");
          await expectSaid(dialog, `${labelOfNumber(place)}: 2 -> 5`);
          await keyboard.press("Enter");
          await gone(dialog);
          await told(askedFor("5 Machines", object));
          expect(await held(), "what has the focus once the confirmation closed").toBe(own);
          await untilParts(
            view,
            partsOfHealthy(before).map((part) => (part === `${DEPLOYMENT_ENTRY} 2` ? `${DEPLOYMENT_ENTRY} 5` : part)),
          );
          return [reviewOf(clusterOf(HEALTHY)), topologyScaleOf(before, place, 2, 5)];
        });
        // The entry of that name in the list of the pools among what stays.
        expect(topologyProblems(before, read(clusterOf(HEALTHY)), place, 5)).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D1, D2: writes the number of a MachinePool in its own list of the topology, whose provider adds what is asked (G3, P1, P3, P7)",
      async () => {
        restore();

        const object = ofEntry("MachinePool", POOLS, POOL_ENTRY);

        await scaleInRow(
          {
            cluster: POOLS,
            place: placeOf(read(clusterOf(POOLS)), "machinePools", POOL_ENTRY),
            object,
            unit: "Machine",
          },
          () => scaledDetailsOf(opened().frame, object),
          2,
          ["The infrastructure provider adds 1 Machine."],
        );
      },
      stepTimeout,
    );

    it(
      "D1, D7: writes the number of a KubeadmControlPlane in the topology of its Cluster, once the control plane took it in a dry run that changes nothing of it (G3, G10, P1, P3, P6, P7)",
      async () => {
        restore();

        const cluster = read(clusterOf(REMEDIATING));
        const object = writtenOf(controlPlaneOf(cluster));

        await scaleInRow(
          { cluster: REMEDIATING, place: "controlPlane", object, unit: "Machine" },
          () => scaledDetailsOf(opened().frame, object),
          5,
          ["2 more Machines are created, one at a time, each once the others are healthy."],
        );
      },
      stepTimeout,
    );

    it(
      "D2: takes a control plane of another provider to 0 with its name typed, in the unit of what it counts, and says what is lost (G3, P1, P3, P7, P8)",
      async () => {
        const { frame } = opened();
        const object = target("KamajiControlPlane", SCALING_CLUSTERS.kamajiHealthy);
        const before = read(object);

        await step(inputs, async () => {
          const view = await scaledDetailsOf(frame, object);

          await untilDesired(view, object, { desired: "1 replica", setBy: undefined });
          await untilScaleButton(view, object);

          const dialog = await openScale(frame, view);

          await type(dialog, 0);
          expect(await untilState(dialog, "name-to-type")).toContain(`Type ${object.name} to confirm.`);
          await expectSaid(
            dialog,
            `PATCH KamajiControlPlane ${namespace}/${object.name}`,
            "spec.replicas: 1 -> 0",
            "1 member of the control plane goes away.",
            "Its provider brings it to 0 replicas, in its own way.",
            "No member of the control plane is left: the workload cluster cannot be managed until the number goes up again.",
          );
          await dialog.getByTestId(ACTION_NAME).fill(object.name);
          await confirm(dialog, "Scale to 0");
          await gone(dialog);
          await told(askedFor("0 replicas", object));
          await untilDesired(view, object, { desired: "0 replicas", setBy: undefined });
          return [reviewOf(object), scaleOf(object, String(before.metadata.uid), 1, 0)];
        });
        expect(specProblems(before, read(object), 0)).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D4: follows the entry to another index while the confirmation is open, and writes it there, by its name (scenario 6; G2)",
      async () => {
        restore();

        const { frame } = opened();
        const object = deployment();
        const view = await partsOfFiles();
        let moved: KubeObject | undefined;

        await step(inputs, async () => {
          const dialog = await openScale(frame, view, object);

          await type(dialog, 4);
          await untilState(dialog, "ready");
          insertFirst();
          moved = read(clusterOf(HEALTHY));
          // The details under the confirmation say when the frame has the new list.
          await untilParts(view, partsOfHealthy(moved, `${FIRST} 0`));
          expect(await untilState(dialog, "ready"), "the words of a list that changed").toBe("");
          await expectSaid(dialog, `${labelOfNumber(placeOfDeployment(moved))}: 2 -> 4`);
          await confirm(dialog, "Scale to 4");
          await gone(dialog);
          await told(askedFor("4 Machines", object));
          expect(placeOfDeployment(moved)).toMatchObject({ index: 1 });
          return [reviewOf(clusterOf(HEALTHY)), topologyScaleOf(moved, placeOfDeployment(moved), 2, 4)];
        });
        if (moved === undefined) throw new Error("The entry was not moved");
        expect(topologyProblems(moved, read(clusterOf(HEALTHY)), placeOfDeployment(moved), 4)).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D4: writes nothing when the entry moves while the request is on its way, says that the list changed, and the next click writes the entry of that name at its new index (scenario 6; G2, G7)",
      async () => {
        restore();

        const { session, frame } = opened();
        const object = deployment();
        const before = read(clusterOf(HEALTHY));
        const clusterPath = pathOf(clusterOf(HEALTHY));
        const view = await partsOfFiles();
        let moved: KubeObject | undefined;

        await step(inputs, async () => {
          const dialog = await openScale(frame, view, object);
          const held = await holdRequest(session, frame, { method: "PATCH", path: clusterPath, at: "sent" });

          try {
            await type(dialog, 3);
            await confirm(dialog, "Scale to 3");
            await held.arrived();
            expect(await stateOf(dialog)).toBe("sending");
            insertFirst();
            moved = read(clusterOf(HEALTHY));
            // So that the next click goes from the list of now.
            await untilParts(view, partsOfHealthy(moved, `${FIRST} 0`));
            await held.letGo();
            expect(await untilState(dialog, "moved")).toContain(MOVED);
          } finally {
            await held.end();
          }
          expect(topologyProblems(moved, read(clusterOf(HEALTHY)), placeOfDeployment(moved), 2)).toEqual([]);
          expect(await notificationsOf(frame), "the notifications of a write that was not made").toEqual([]);
          await confirm(dialog, "Scale to 3");
          await gone(dialog);
          await told(askedFor("3 Machines", object));
          return [
            reviewOf(clusterOf(HEALTHY)),
            topologyScaleOf(before, placeOfDeployment(before), 2, 3),
            topologyScaleOf(moved, placeOfDeployment(moved), 2, 3),
          ];
        }, [{ path: clusterPath, status: "422" }]);
        if (moved === undefined) throw new Error("The entry was not moved");
        expect(topologyProblems(moved, read(clusterOf(HEALTHY)), placeOfDeployment(moved), 3)).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D4: says both numbers when that of the entry changes while the confirmation is open, and writes from the new one once it is taken (scenario 6; G2)",
      async () => {
        restore();

        const { frame } = opened();
        const object = deployment();
        const before = read(clusterOf(HEALTHY));
        const place = placeOfDeployment(before);

        await step(inputs, async () => {
          const view = await deploymentOfFiles(object);
          const dialog = await openScale(frame, view);

          await type(dialog, 4);
          await untilState(dialog, "ready");
          patch(clusterOf(HEALTHY), [{ op: "replace", path: `${ENTRIES}/0/replicas`, value: 6 }]);
          expect(await untilState(dialog, "changed")).toContain(
            "This number changed while you were here: it was 2 and is now 6.",
          );
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          expect(await textOf(dialog.getByTestId(ACTION_USE))).toBe("Use 6");
          await dialog.getByTestId(ACTION_USE).click(viewTimeout);
          await untilState(dialog, "ready");
          await expectSaid(dialog, `${labelOfNumber(place)}: 6 -> 4`);
          await confirm(dialog, "Scale to 4");
          await gone(dialog);
          await told(askedFor("4 Machines", object));
          await untilDesired(view, object, { desired: "2 Machines", setBy: ASKS(4) });
          return [reviewOf(clusterOf(HEALTHY)), topologyScaleOf(before, place, 6, 4)];
        });
        expect(topologyProblems(before, read(clusterOf(HEALTHY)), place, 4)).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D4: writes nothing for an entry that is taken away, while the confirmation is open, from the details of its object or from the table Parts, or while the request is on its way, and leaves the entry of the same name in the other list as it is (G2, P4)",
      async () => {
        restore();

        const { session, frame } = opened();
        const object = deployment();
        const before = read(clusterOf(HEALTHY));
        const clusterPath = pathOf(clusterOf(HEALTHY));
        const twin = placeOf(before, "machinePools", DEPLOYMENT_ENTRY);

        await step(inputs, async () => {
          const view = await deploymentOfFiles(object);
          const dialog = await openScale(frame, view);

          await type(dialog, 4);
          await untilState(dialog, "ready");
          removeEntry();
          await untilState(dialog, "input-refused");
          await expectSaid(dialog, NO_ENTRY);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await cancel(dialog);
          await untilScaleButton(view, object, NO_ENTRY);
          expect(numberAt(read(clusterOf(HEALTHY)), twin), "the entry of the pools").toBe(TWIN_REPLICAS);
          return [reviewOf(clusterOf(HEALTHY))];
        });

        // From the table Parts, whose row goes with the entry, and its button with it.
        restore();
        await step(inputs, async () => {
          const view = await partsOfFiles();
          const dialog = await openScale(frame, view, object);

          await type(dialog, 4);
          await untilState(dialog, "ready");
          removeEntry();
          await untilState(dialog, "input-refused");
          await expectSaid(dialog, NO_ENTRY);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await untilParts(
            view,
            partsOfHealthy(before).filter((part) => part !== `${DEPLOYMENT_ENTRY} 2`),
          );
          await cancel(dialog);
          return [reviewOf(clusterOf(HEALTHY))];
        });

        restore();
        await step(inputs, async () => {
          const dialog = await openScale(frame, await deploymentOfFiles(object));
          const held = await holdRequest(session, frame, { method: "PATCH", path: clusterPath, at: "sent" });

          try {
            await type(dialog, 4);
            await confirm(dialog, "Scale to 4");
            await held.arrived();
            removeEntry();
            await held.letGo();
            expect(await untilState(dialog, "gone")).toBe(
              `The entry ${DEPLOYMENT_ENTRY} is not in the topology of the Cluster any more.`,
            );
          } finally {
            await held.end();
          }
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          expect(await notificationsOf(frame)).toEqual([]);
          await cancel(dialog);
          expect(numberAt(read(clusterOf(HEALTHY)), twin), "the entry of the pools").toBe(TWIN_REPLICAS);
          return [reviewOf(clusterOf(HEALTHY)), topologyScaleOf(before, placeOfDeployment(before), 2, 4)];
        }, [{ path: clusterPath, status: "422" }]);
      },
      3 * stepTimeout,
    );

    it(
      "D6: asks for the name of a KubeadmControlPlane that no topology sizes as it goes from 3 to 1, stays off with one letter wrong, and writes the object itself with the name, with no dry run (P2, P3, P7, P8)",
      async () => {
        const { frame, recorder } = opened();
        const object = target("KubeadmControlPlane", PLAIN_SCALING);
        const before = read(object);

        await step(inputs, async () => {
          const view = await scaledDetailsOf(frame, object);

          await untilDesired(view, object, { desired: "3 Machines", setBy: undefined });
          await untilScaleButton(view, object);

          const dialog = await openScale(frame, view);
          const name = dialog.getByTestId(ACTION_NAME);

          await type(dialog, 1);
          expect(await untilState(dialog, "name-to-type")).toContain(`Type ${object.name} to confirm.`);
          await expectSaid(
            dialog,
            `PATCH KubeadmControlPlane ${namespace}/${object.name}`,
            "2 members of the control plane are deleted, one at a time, while the others are healthy",
            "Then one is left, and the control plane does not survive its loss.",
          );
          await name.fill(`${object.name.slice(0, -1)}x`);
          // An Enter in the form of a button that is off sends nothing either.
          await name.press("Enter");
          expect(await stateOf(dialog)).toBe("name-to-type");
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled()).toBe(false);
          await untilQuiet(recorder, Date.now());
          expect(read(object).metadata.resourceVersion).toBe(before.metadata.resourceVersion);

          await name.fill(object.name);
          await confirm(dialog, "Scale to 1");
          await gone(dialog);
          await told(askedFor("1 Machine", object));
          await untilDesired(view, object, { desired: "1 Machine", setBy: undefined });
          return [reviewOf(object), scaleOf(object, String(before.metadata.uid), 3, 1)];
        });
        expect(specProblems(before, read(object), 1)).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D7: shows the sentence of a policy that refuses a number of the control plane, as invalid and as forbidden, stays off, and does not write the Cluster; an even number is only a hint (scenario 3; G10, P5, P6)",
      async () => {
        restore();

        const { frame } = opened();
        const before = read(clusterOf(REMEDIATING));
        const controlPlane = controlPlaneOf(before);
        const object = writtenOf(controlPlane);

        await underPolicy(object, () =>
          step(
            inputs,
            async () => {
              const view = await scaledDetailsOf(frame, object);

              await untilDesired(view, object, { desired: "3 Machines", setBy: SET_BY });
              await untilScaleButton(view, object);

              const dialog = await openScale(frame, view);

              for (const { replicas, words } of SCALING_REFUSALS) {
                await type(dialog, replicas);
                // The answer about the number before this one can still be there.
                await expect
                  .poll(() => textOf(dialog), { ...viewTimeout, message: `the check of ${replicas}` })
                  .toContain(words);

                const said = await untilState(dialog, "refused-by-check");

                expect(said).toContain(REFUSED_BY_CHECK);
                expect(said).toContain(words);
                expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), `the button at ${replicas}`).toBe(false);
              }
              // No webhook answers here, so the check takes an even number: the form says what the project does with it.
              await type(dialog, 4);
              expect(await textOf(dialog.getByTestId(SCALE_HINT))).toBe(EVEN);
              await untilState(dialog, "ready");
              await cancel(dialog);
              expect(await notificationsOf(frame)).toEqual([]);
              return [
                reviewOf(clusterOf(REMEDIATING)),
                reviewOf(object),
                ...[...SCALING_REFUSALS.map(({ replicas }) => replicas), 4].map((replicas) =>
                  scaleCheckOf(controlPlane, CONTROL_PLANE_RESOURCE, replicas),
                ),
              ];
            },
            SCALING_REFUSALS.map(({ status }) => ({ path: pathOf(object), query: "?dryRun=All", status })),
          ),
        );

        const after = read(clusterOf(REMEDIATING));

        expect(after.metadata.generation, "the generation of the Cluster").toBe(before.metadata.generation);
        expect(after.metadata.resourceVersion, "the Cluster").toBe(before.metadata.resourceVersion);
        expect(controlPlaneOf(after).metadata.resourceVersion, "the control plane, after its dry runs").toBe(
          controlPlane.metadata.resourceVersion,
        );
      },
      stepTimeout,
    );
  });
}

/** The control plane whose dry run the identity may not send, and the Cluster that it may patch (D7, G10). */
export function scalingWithoutCheck({ opened, cluster, read, withRights }: RestrictedUpgradeInputs): void {
  it(
    "the scaling of a control plane through the topology, for an identity that may patch the Clusters and not their control plane: the confirmation says that the number was not checked, why, and what that risks, sends no dry run, and its button is on (SPEC-0018, D7; G10, P6, P11)",
    async () => {
      await withRights("patches-clusters", async () => {
        const { session, frame } = opened();
        const recorder = recordRequests(session.window);
        const before = read();
        const place = "controlPlane";
        const object: WrittenTarget = {
          kind: "KubeadmControlPlane",
          namespace: cluster.namespace,
          name: (before.spec as Fields).controlPlaneRef.name,
        };
        const from = Number(numberAt(before, place));

        try {
          const view = await openClusterDetails(frame, cluster.namespace, cluster.name);

          await untilScaleButton(view, object);

          const since = Date.now();
          const dialog = await openScale(frame, view, object);

          await type(dialog, from + 2);

          const said = await untilState(dialog, "not-checked");

          expect(said).toContain("Not checked with the control plane:");
          expect(said).toContain(
            `Your account may not patch kubeadmcontrolplanes in the namespace ${cluster.namespace}.`,
          );
          expect(said).toContain("If it refuses the number, the topology of the Cluster stops, its workers included.");
          await expectSaid(dialog, `${labelOfNumber(place)}: ${from} -> ${from + 2}`);
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), "the button of who may patch").toBe(true);
          await cancel(dialog);
          await untilQuiet(recorder, since);
          expect(namedWrites(requestsBetween(recorder.requests(), since)), "the requests that are no GET").toEqual([
            reviewOf({ kind: "Cluster", ...cluster }),
            reviewOf(object),
          ]);
          expect(read().metadata.resourceVersion, "the Cluster").toBe(before.metadata.resourceVersion);
        } finally {
          recorder.stop();
        }
      });
    },
    stepTimeout,
  );
}
