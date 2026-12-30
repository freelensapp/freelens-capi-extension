/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the actions on the real project (SPEC-0018, "Tests", R1 to R3), a session of the real tier, which the long
// suite runs in Freelens dev, and nothing else (SPEC-0004, P33). It is the last of the tier, and the only one whose
// frame writes. The scripts make in `freelens-capi-md`, whose topology says nothing of them, a MachineDeployment and a
// MachineSet of 0 replicas each, with the templates of the MachineDeployment that the project has there (`apartFrom` of
// `actions-objects.ts`). For each:
//
// 1. the view scales it from 0 to 1, and the project makes its Machine: `kubectl` reads one replica, then one available,
//    and the row Available of the view follows with no reload;
// 2. the view scales it from 1 to 0, with its name typed, and the project deletes that Machine;
// 3. nothing puts either number back: at the end of each, the whole spec is as it was but for the number asked for.
//
// Then, on the objects that the topology of `freelens-capi-md` owns, the restart of a rollout (SPEC-0020, "Tests", R1 and
// R3, `actions-restart.ts`), followed to its end; and the pause and the resume of that Cluster (SPEC-0019, "Tests",
// `pause-real-steps.ts`), and those of the rollouts of a MachineDeployment that the step makes beside the two (R3 of the
// same, `rollout-pause-real-steps.ts`). Then two Clusters that the session makes are deleted from their details, to their end
// (SPEC-0026, "Tests", R1 and R2, `deletion-real-steps.ts`), and three Machines: a worker, the instance of a MachinePool,
// and a member of the control plane, which the steps take to three and back (SPEC-0021, "Tests", R1 and R4,
// `machine-deletion-real-steps.ts`).
// Then the marks of a Machine: a worker marked to go first at a scale down, one whose remediation is forced and one whose
// remediation is skipped for a while (SPEC-0021, "Tests", R2 to R4, `machine-marks-real-steps.ts`).
// Then `freelens-capi-md` is added to Freelens, opened, updated, removed and downloaded
// (SPEC-0022, "Tests", R1 to R3, `kubeconfig-real-steps.ts`), and the views go from a Machine and from a MachinePool to
// their Nodes in the two workload clusters, and back (SPEC-0023, "Tests", R1 and R2, `node-visits-real.ts`). The last case
// is the check of "Safety": every request of the frame that is no GET is one that a step names.
//
// Before 4 it runs the steps of the upgrade of a workload cluster of their own (`upgrade-real-steps.ts`; SPEC-0025).
// Before the last case, those that scale the workers of `freelens-capi-md` and of `freelens-capi-mp`, and the control
// plane of the first, through the topology of their Cluster, and put each number back (`topology-scaling-real-steps.ts`;
// SPEC-0018, R1 and R3); then the restart of the first whose date its topology sets, while a rollout is on
// (`restart-topology-real-steps.ts`; SPEC-0020, R2).
//
// The end of the session, also when a step failed, deletes the two objects and waits until nothing of them is left; its
// start deletes first what a run that was killed left.
//
// The development provider makes each Machine a container of the machine that runs the session, so an instance that
// comes or goes changes the network interfaces of that machine, and Chromium then aborts the watches of the frame. As
// the other sessions of the tier that change instances do, this one leaves those watches alone out of the errors, from
// the first number to the last (`expectNetworkChange`), and logs how many. It fails on any other error.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import { apartFrom, namedWrites, resourceOf, reviewOf, scaleOf, specProblems } from "./actions-objects";
import {
  ACTION_NAME,
  cancel,
  closeNotifications,
  confirm,
  notificationsOf,
  openScale,
  SCALE_FIELD,
  untilState,
} from "./actions-page";
import { realRestartSteps } from "./actions-restart";
import { realCreationSteps } from "./creation-steps";
import { deletionRealCases } from "./deletion-real-steps";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  holdRequest,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import { kubeconfigRealSteps } from "./kubeconfig-real-steps";
import { machineDeletionRealCases } from "./machine-deletion-real-steps";
import {
  MACHINE_DEPLOYMENT_LIST,
  MACHINE_SET_LIST,
  openMachineDeploymentsPage,
  openMachineSetsPage,
  replicaDetailsOf,
} from "./machine-deployments-page";
import { machineMarkRealCases } from "./machine-marks-real-steps";
import { nodeVisitRealCases } from "./node-visits-real";
import { pauseRealCases } from "./pause-real-steps";
import { realRestartTopologySteps } from "./restart-topology-real-steps";
import { rolloutPauseRealCases } from "./rollout-pause-real-steps";
import { realTopologyScalingSteps } from "./topology-scaling-real-steps";
import { realUpgradeSteps } from "./upgrade-real-steps";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite, ScaledTarget } from "./actions-objects";
import type { AppSession } from "./extension-helpers";

// How long one number may take to be that of the project: about 56 s for a Machine with its Node, 16 s for its end.
const SCALED_MILLISECONDS = 150 * 1000;
// How long the deletion of the two objects may take, with a Machine that a failed step left.
const DELETED_SECONDS = 120;

const NAMESPACE = "default";
const MD = "freelens-capi-md";
const NAME = "freelens-capi-md-actions";
// The label of the two objects, by which their end finds them and their Machines are told apart.
const LABEL = { "freelens-capi-actions": "real" } as const;

const TARGETS = [
  { kind: "MachineDeployment", namespace: NAMESPACE, name: NAME },
  { kind: "MachineSet", namespace: NAMESPACE, name: `${NAME}-set` },
] as const satisfies readonly ScaledTarget[];

async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the real project: it cannot be reached through the scripts: ${error instanceof Error ? error.message : error}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)("the actions on the real project", () => {
  const real = project as RealProjectSession;
  let session: AppSession | undefined;
  let frame: Frame | undefined;
  let recorder: ReturnType<typeof recordRequests> | undefined;
  // Every request that a step named, in the order of the steps.
  const named: NamedWrite[] = [];

  function opened(): { session: AppSession; frame: Frame; recorder: ReturnType<typeof recordRequests> } {
    if (!session || !frame || !recorder) throw new Error("The cluster of the real project is not open");
    return { session, frame, recorder };
  }

  const versioned = (target: Pick<ScaledTarget, "kind">) => `${resourceOf(target)}.v1beta2.cluster.x-k8s.io`;

  function read({ kind, namespace, name }: ScaledTarget): KubeObject {
    return JSON.parse(
      real.kubectl(["get", versioned({ kind }), name, "--namespace", namespace, "--output", "json"]),
    ) as KubeObject;
  }

  // The two objects and what they made, by their label and by the names of the two; the MachineSet of the
  // MachineDeployment and the Machines go with the objects that own them, and the deletion in the foreground waits for
  // them.
  function removeBoth() {
    for (const { kind, namespace, name } of TARGETS) {
      real.kubectl([
        ...["delete", versioned({ kind }), name, "--namespace", namespace, "--ignore-not-found"],
        ...["--cascade=foreground", "--wait", "--timeout", `${DELETED_SECONDS}s`],
      ]);
    }
  }

  async function detailsOf({ kind, namespace, name }: ScaledTarget): Promise<Locator> {
    const { frame } = opened();
    const deployment = kind === "MachineDeployment";
    const list = deployment ? MACHINE_DEPLOYMENT_LIST : MACHINE_SET_LIST;

    await (deployment ? openMachineDeploymentsPage : openMachineSetsPage)(frame, { details: `${namespace}/${name}` });
    return replicaDetailsOf(frame, list, name);
  }

  // One number of an object, from its view to the project, with the view open and no reload.
  async function scaled(target: ScaledTarget, view: Locator, from: number, to: number) {
    const { frame } = opened();
    const { cellTestId } = target.kind === "MachineDeployment" ? MACHINE_DEPLOYMENT_LIST : MACHINE_SET_LIST;
    const before = read(target);
    const words = `${to} Machine${to === 1 ? "" : "s"}`;
    const dialog = await openScale(frame, view);

    expect(before.spec?.replicas).toBe(from);
    await dialog.getByTestId(SCALE_FIELD).fill(String(to));
    if (to === 0) await dialog.getByTestId(ACTION_NAME).fill(target.name);
    await confirm(dialog, `Scale to ${to}`);

    const sentAt = Date.now();

    named.push(reviewOf(target), scaleOf(target, String(before.metadata.uid), from, to));
    await dialog.waitFor({ state: "detached", timeout: 60 * 1000 });
    expect(await notificationsOf(frame)).toEqual([
      { status: "ok", text: `Asked for ${words} for ${target.kind} ${target.name}. Its details show how far it is.` },
    ]);
    await closeNotifications(frame);

    await expect
      .poll(
        async () => {
          const { status } = read(target) as { status?: { replicas?: number; availableReplicas?: number } };

          return {
            replicas: status?.replicas ?? 0,
            available: status?.availableReplicas ?? 0,
            shown: ((await view.getByTestId(`${cellTestId}-counter-available-value`).textContent()) ?? "").trim(),
          };
        },
        { timeout: SCALED_MILLISECONDS, interval: 2000, message: `${target.kind} ${target.name} at ${to}` },
      )
      .toEqual({ replicas: to, available: to, shown: expect.stringMatching(new RegExp(`^${to}\\b`)) });
    console.log(
      `measured: ${target.kind} from ${from} to ${to} in kubectl and in the view ${((Date.now() - sentAt) / 1000).toFixed(1)} s after the request`,
    );
    // Nobody put the number back: neither the topology of the Cluster nor another controller.
    expect(specProblems(before, read(target), to), `${target.kind} ${target.name}`).toEqual([]);
  }

  beforeAll(async () => {
    removeBoth();

    const deployments = (
      JSON.parse(
        real.kubectl([
          ...["get", versioned({ kind: "MachineDeployment" }), "--namespace", NAMESPACE],
          ...["--selector", `cluster.x-k8s.io/cluster-name=${MD}`, "--output", "json"],
        ]),
      ) as { items: KubeObject[] }
    ).items;

    if (deployments.length !== 1) throw new Error(`${MD} has ${deployments.length} MachineDeployments, not one`);
    real.kubectl(["create", "--filename", "-"], {
      input: JSON.stringify({
        apiVersion: "v1",
        kind: "List",
        items: TARGETS.map(({ kind, name }) => apartFrom(deployments[0], kind, name, LABEL)),
      }),
    });

    session = await connectApp();
    recorder = recordRequests(session.window);
    await installExtension(session);
    frame = await openKindCluster(session);
    await openMachineDeploymentsPage(frame);
    await selectNamespaces(frame, [NAMESPACE]);
  }, 600 * 1000);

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
    const errors = await attempt(async () => {
      await session?.stopCollecting();
      return (await session?.newErrors()) ?? [];
    }, [] as string[]);

    recorder?.stop();
    if (session) {
      const app = session;

      await attempt(() => disconnectKindCluster(app), undefined);
      await attempt(() => app.close(), undefined);
    }
    await attempt(removeBoth, undefined);
    await attempt(() => real.close(), undefined);

    const failed = [
      ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
      ...failures.map(
        (failure) => `The end of the session failed: ${failure instanceof Error ? failure.message : String(failure)}`,
      ),
    ];

    if (failed.length > 0) throw new Error(failed.join("\n\n"));
  }, 600 * 1000);

  it.each(TARGETS.map((target) => ({ ...target })))(
    "R2: scales a $kind of a Cluster with a topology that says nothing of it from 0 to 1 and back to 0, the project follows, and nothing puts the number back (scenario 2; G12, P3)",
    async (target) => {
      const { session, frame } = opened();
      const leftOutBefore = session.networkChangesLeftOut().length;
      const end = session.expectNetworkChange(new URL(frame.url()).host);

      try {
        const view = await detailsOf(target);

        await scaled(target, view, 0, 1);
        await scaled(target, view, 1, 0);
      } finally {
        end();
        console.log(
          `measured: ${session.networkChangesLeftOut().length - leftOutBefore} watches of the frame that a change of the network of the machine aborted, left out of the errors`,
        );
      }
      expect(await session.newErrors()).toEqual([]);
    },
    // Its two numbers, and what the view takes around them.
    2 * SCALED_MILLISECONDS + 60 * 1000,
  );

  realRestartSteps(() => ({
    ...opened(),
    kubectl: real.kubectl,
    hold: (request) => holdRequest(opened().session, opened().frame, request),
    named: (writes) => void named.push(...writes),
  }));

  pauseRealCases({
    opened,
    kubectl: real.kubectl,
    namespace: NAMESPACE,
    cluster: MD,
    machineDeployment: NAME,
    wrote: console.log,
    step: async (run) => {
      named.push(...(await run()));
      await closeNotifications(opened().frame);
    },
    dialog: { confirm, cancel, untilState, notificationsOf },
  });

  rolloutPauseRealCases({
    opened,
    kubectl: real.kubectl,
    namespace: NAMESPACE,
    machineDeployment: NAME,
    wrote: console.log,
    step: async (run) => {
      named.push(...(await run()));
      await closeNotifications(opened().frame);
    },
    dialog: { confirm, cancel, untilState, notificationsOf },
  });

  deletionRealCases({ project: real, opened, named });

  machineDeletionRealCases({ opened, kubectl: real.kubectl, named });

  machineMarkRealCases({ opened, kubectl: real.kubectl, named });

  kubeconfigRealSteps({ real, opened, named, namespace: NAMESPACE, name: MD });

  nodeVisitRealCases({ real, opened, named, use: (next) => (frame = next) });

  realUpgradeSteps({ opened, project: real, named: (writes) => named.push(...writes) });

  realCreationSteps({
    session: () => opened().session,
    frame: () => opened().frame,
    recorder: () => opened().recorder,
    cluster: () => real,
    named: (requests) => void named.push(...requests),
  });

  realTopologyScalingSteps({ opened, project: real, named: (writes) => named.push(...writes) });

  realRestartTopologySteps({ opened, project: real, named: (writes) => named.push(...writes) });

  it("sends no request that is no GET but those that the steps name (Safety)", () => {
    const requests = recorder?.requests() ?? [];

    console.log(`the check of Safety read ${requests.length} requests`);
    expect(named.length, "the requests that the steps named").toBeGreaterThan(0);
    expect(namedWrites(requests)).toEqual(named);
  });
});
