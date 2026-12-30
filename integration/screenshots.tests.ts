/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pictures of the README (SPEC-0027, "The demo, the pictures and the video"), which `pnpm screenshots` takes in the
// official Freelens over the fleet of `pnpm demo:fleet`: each a view in a state, the window alone, 1440x900 at scale 2.
// The text of the window is read before a picture and after it, and nothing is written when it holds what P8 forbids. A
// confirmation is brought to where it can be confirmed, and closed with Cancel: nothing is written to the cluster. It is
// no test, and it is outside `__tests__`, so that no suite collects it.

import { mkdirSync, writeFileSync } from "node:fs";
import { homedir, hostname, userInfo } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../e2e/scripts/commands.mts";
import { FLEET, FLEET_CLASSES_NAMESPACE } from "../e2e/scripts/fleet.mts";
import { forbiddenIn, PUBLISHED, picturesOf } from "../e2e/scripts/screenshots-checks.mts";
import { cancel, openScale, SCALE_FIELD, untilState } from "./__tests__/actions-page";
import { openClusterDetails } from "./__tests__/cluster-topology-page";
import { CONTROL_PLANE_LIST, controlPlaneAddressOf, openControlPlanesPage } from "./__tests__/control-planes-page";
import {
  cancelForm,
  choose,
  openFormOfPage,
  openMoreVariables,
  ROWS,
  typeIn,
  variableRow,
} from "./__tests__/creation-page";
import {
  connectApp,
  installExtensionFile,
  openExtensionPage,
  openKindCluster,
  selectNamespaces,
} from "./__tests__/extension-helpers";
import { extensionName } from "./__tests__/extension-pages";
import { drawerDetailsOf } from "./__tests__/list-page";
import {
  MACHINE_DEPLOYMENT_LIST,
  openMachineDeploymentsPage,
  replicaSectionTestId,
} from "./__tests__/machine-deployments-page";
import { settle } from "./__tests__/theme-shots";
import { openTree, until } from "./__tests__/tree-page";
import { acknowledge, choicesOf, chooseVersion, openUpgrade } from "./__tests__/upgrade-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../e2e/scripts/commands.mts";
import type { FleetCluster, FleetState } from "../e2e/scripts/fleet.mts";
import type { Picture, PictureFacts } from "../e2e/scripts/screenshots-checks.mts";
import type { AppSession } from "./__tests__/extension-helpers";

const SIZE = { width: 1440, height: 900, deviceScaleFactor: 2, mobile: false };
// The overview in a wider window: its six rings are then in one row, and the lists that name what is wrong in view.
const WIDE = { ...SIZE, width: 1728, height: 1080 };
// The namespace of the classes too, so that the overview reads those that the Clusters use.
const NAMESPACES = [...new Set([...FLEET.map(({ namespace }) => namespace), FLEET_CLASSES_NAMESPACE])];
const FOLDER = process.env.TEST_SCREENSHOTS_DIR || "docs/screenshots";

const viewTimeout = { timeout: 60 * 1000 };

/** What a view leaves to the picture and to what comes after it. */
interface View {
  /** The element that was brought into the window, whose scrollers keep their scroll. */
  readonly keep?: string;
  /** Closes what the view opened over its page. */
  readonly close?: () => Promise<void>;
}

describe("the pictures of the README (SPEC-0027)", () => {
  let real: RealProjectSession;
  let session: AppSession;
  let frame: Frame;
  let facts: PictureFacts;
  let resize: (size: typeof SIZE) => Promise<unknown>;
  let capture: () => Promise<Buffer>;

  beforeAll(async () => {
    real = await openRealProject();
    facts = {
      hostname: hostname(),
      user: userInfo().username,
      home: homedir(),
      demo: real.kubectl(["get", "cluster-api", "--all-namespaces", "--output", "json"]),
    };
    session = await connectApp();
    await installExtensionFile(session, process.env.TEST_EXTENSION || PUBLISHED, extensionName);

    const cdp = await session.window.context().newCDPSession(session.window);

    resize = (size) => cdp.send("Emulation.setDeviceMetricsOverride", size);
    await resize(SIZE);
    capture = async () => Buffer.from((await cdp.send("Page.captureScreenshot", { format: "png" })).data, "base64");
    frame = await openKindCluster(session);
    await selectNamespaces(frame, NAMESPACES);
    mkdirSync(FOLDER, { recursive: true });
  }, 600 * 1000);

  afterAll(async () => {
    await session?.close();
    real?.close();
  }, 120 * 1000);

  function inState(state: FleetState): FleetCluster {
    const cluster = FLEET.find((each) => each.state === state);

    if (cluster === undefined) throw new Error(`The fleet has no Cluster that is ${state}`);
    return cluster;
  }

  // The name that a controller gave to the one object of a kind of a Cluster.
  function nameOf(resource: string, { namespace, name }: FleetCluster): string {
    return real
      .kubectl([
        ...["get", resource, "--namespace", namespace, "--selector", `cluster.x-k8s.io/cluster-name=${name}`],
        ...["--output", "jsonpath={.items[0].metadata.name}"],
      ])
      .trim();
  }

  async function machineDeploymentOf(cluster: FleetCluster): Promise<Locator> {
    const name = nameOf("machinedeployments.cluster.x-k8s.io", cluster);

    await openMachineDeploymentsPage(frame, { details: `${cluster.namespace}/${name}` });
    return drawerDetailsOf(frame, MACHINE_DEPLOYMENT_LIST, name);
  }

  // Brings a section of the details of a drawer to the top of what the drawer shows.
  async function toSection(view: Locator, testId: string): Promise<View> {
    await view.getByTestId(testId).evaluate((section) => section.scrollIntoView({ block: "start" }));
    return { keep: `[data-testid="${testId}"]` };
  }

  const views: Readonly<Record<Picture, () => Promise<View>>> = {
    "overview-dark.png": async () => {
      await openExtensionPage(frame, "overview");
      await frame.getByTestId("capi-overview-why-row").first().waitFor(viewTimeout);
      await frame.getByTestId("capi-overview-change").first().waitFor(viewTimeout);
      return {};
    },
    "cluster-tree-dark.png": async () => {
      const { namespace, name } = inState("degraded");
      const tree = await openTree(frame, namespace, name);

      await tree.getByText("container runtime is down").first().waitFor(viewTimeout);
      return {};
    },
    "upgrade-dark.png": async () => {
      const { namespace, name } = inState("healthy");
      const dialog = await openUpgrade(frame, await openClusterDetails(frame, namespace, name));

      await chooseVersion(dialog, (await choicesOf(dialog)).at(-1)?.version ?? "");
      await untilState(dialog, "to-acknowledge");
      await acknowledge(dialog);
      await untilState(dialog, "ready");
      return { close: () => cancel(dialog) };
    },
    "clusters-dark.png": async () => {
      await openExtensionPage(frame, "clusters");
      for (const { name } of FLEET) await frame.getByText(name, { exact: true }).first().waitFor(viewTimeout);
      return {};
    },
    "control-plane-dark.png": async () => {
      const cluster = inState("degraded");
      const name = nameOf("kubeadmcontrolplanes.controlplane.cluster.x-k8s.io", cluster);
      const details = controlPlaneAddressOf({ kind: "KubeadmControlPlane", namespace: cluster.namespace, name });

      await openControlPlanesPage(frame, { details });
      return toSection(await drawerDetailsOf(frame, CONTROL_PLANE_LIST, name), "capi-control-plane-section-members");
    },
    "rollout-dark.png": async () =>
      toSection(
        await machineDeploymentOf(inState("rolling out")),
        replicaSectionTestId(MACHINE_DEPLOYMENT_LIST, "rollout"),
      ),
    "scale-dark.png": async () => {
      const cluster = inState("healthy");
      const dialog = await openScale(frame, await machineDeploymentOf(cluster));

      await dialog.getByTestId(SCALE_FIELD).fill(String(cluster.workers + 2), viewTimeout);
      await untilState(dialog, "ready");
      return { close: () => cancel(dialog) };
    },
    "create-dark.png": async () => {
      await openExtensionPage(frame, "clusters");

      const dialog = await openFormOfPage(frame);

      await choose(frame, ROWS.namespace, "web");
      // A class of another namespace than the one chosen has its own in the words.
      await choose(frame, ROWS.clusterClass, `${FLEET_CLASSES_NAMESPACE}/standard`);
      await typeIn(dialog, ROWS.name, "web-preview");
      // The class has a default for each of its variables, so they stand under one line that is closed.
      await openMoreVariables(dialog, "region");
      await choose(frame, variableRow("region"), "us-east-1");
      await untilState(dialog, "ready");
      return { close: () => cancelForm(dialog) };
    },
  };

  // What the window shows as text, in every frame, with what its fields hold.
  async function shown(): Promise<string> {
    const texts = await Promise.all(
      session.window.frames().map((each) =>
        each.evaluate(() => {
          const fields = [...document.querySelectorAll<HTMLInputElement>("input, textarea")];

          return [document.title, document.body.innerText, ...fields.map(({ value }) => value)].join("\n");
        }),
      ),
    );

    return texts.join("\n");
  }

  it.each(picturesOf((process.env.TEST_PICTURES ?? "").split(",").filter(Boolean)))(
    "%s",
    async (picture) => {
      await resize(picture === "overview-dark.png" ? WIDE : SIZE);

      const { keep, close } = await views[picture]();

      try {
        await until("nothing to be loading", async () => (await frame.locator(".Spinner:visible").count()) === 0);
        expect(await settle(session.window, { keepScroll: keep }), "what is not at rest").toEqual([]);

        const before = await shown();
        const image = await capture();

        expect(forbiddenIn(`${before}\n${await shown()}`, facts), "what no picture may show (P8)").toEqual([]);
        writeFileSync(join(FOLDER, picture), image);
        console.log(`${join(FOLDER, picture)}: ${Math.round(image.length / 1024)} KiB`);
      } finally {
        await close?.();
      }
    },
    300 * 1000,
  );
});
