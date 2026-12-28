/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps D1 to D3 of the session of the actions: from a Machine or a MachinePool to its Node, and back (SPEC-0023,
// "Tests"). `actions.tests.ts` calls them once, before its last case. They write to no object through the frame, and send
// no request that is no GET. They make two Machines that name the Node of the kind cluster, set the Nodes of the
// MachinePool of the session, and write the annotations of the kind Node, all with `kubectl`:
//
// D1. a Machine, its Node and back in one cluster, by the keyboard alone (scenario 7);
// D3. the section "Cluster API": none on a Node with no annotation, or with one of the two of its Cluster; the text and no
//     button for a claim that is no name; the row of a MachinePool, there and back;
// D2. the same cluster through a second entry, an identity that may read no Node, in the place of a management cluster:
//     scenario 1 with the frame of the other entry loaded, and with that entry connected and no frame; the Machine of
//     another Node of the same name (scenario 4); the other entry disconnected (scenario 5), which stays so.
//
// D1 and D2 count the GETs of the search, with their clusters, in the log of the main process, which writes them at the
// level debug alone: none before the press, those of "The search" after it.
//
// Its planted run: TEST_PLANT_NODE_GET reads the Node through the host before the press of D1, which its count sees.
//
// Each case gives the Node its annotations back, also when it failed, and reads them back; the end deletes the Machines,
// the identity and its kubeconfig file, gives the MachinePool its Nodes back, and leaves the session at its page.

import { existsSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { ACTIONS_NAMESPACE, LONE_POOL, PLAIN_CLUSTER } from "./actions-objects";
import {
  catalogLists,
  disconnectCluster,
  kindClusterName,
  openCluster,
  openKindCluster,
  selectNamespaces,
  untilQuiet,
} from "./extension-helpers";
import { openMachineDeploymentsPage } from "./machine-deployments-page";
import { machinePoolDetailsOf, openMachinePoolsPage } from "./machine-pools-page";
import { MACHINE_DRAWER, MACHINES_PAGE, machineDetailsOf, machineDrawer, openMachinesPage } from "./machines-page";
import { nodePath, ownerPath, SAID, sentenceProblems } from "./node-visits-checks";
import {
  claimsOf,
  claimsPatch,
  FALSE_CLAIMS,
  MACHINE_CLAIMS,
  machineOf,
  NO_NODES,
  NO_NODES_FILE,
  NO_NODES_USER,
  NODE_MACHINE,
  noNodesObjects,
  OTHER_MACHINE,
  POOL_CLAIMS,
  poolStatusOf,
} from "./node-visits-objects";
import {
  annotationsShown,
  closeHostDetails,
  clusterIdOf,
  connectWithoutOpening,
  doorTo,
  folderProblem,
  framesOf,
  lineOf,
  MainGets,
  NODE_DOOR,
  NODE_PANEL,
  nodePanel,
  nodeShown,
  openNode,
  rowText,
  showCluster,
  statusOf,
  uidOfShown,
  untilShown,
  untilStatus,
} from "./node-visits-page";
import { kubeconfigOf } from "./restricted-access";
import { rendered, titleOf } from "./tree-page";

import type { Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { AppSession, recordRequests } from "./extension-helpers";
import type { Claims } from "./node-visits-objects";

const stepTimeout = 180 * 1000;
const viewTimeout = { timeout: 60 * 1000 };

const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const POOL = "machinepools.v1beta2.cluster.x-k8s.io";
const NAMESPACE = ["--namespace", ACTIONS_NAMESPACE];
const KIND_ENTRY = `kind-${kindClusterName}`;

const FOLDER = "TEST_RESTRICTED_KUBECONFIG_FOLDER";

/** What the session of the actions gives its cases. */
export interface NodeVisitHost {
  readonly cluster: DefinitionsSession;
  opened(): { session: AppSession; frame: Frame; recorder: ReturnType<typeof recordRequests> };
  /** Gives the session another frame, as D2 opens another entry, and as the frame of a cluster is loaded again. */
  use(frame: Frame): void;
  /** One step of the session, which checks the errors and the writes of its frames; it gives the writes, none here. */
  step(run: () => Promise<readonly NamedWrite[]>): Promise<void>;
}

/** Registers the cases, inside the `describe` of the session. */
export function nodeVisitCases(host: NodeVisitHost): void {
  const { cluster } = host;

  // What the cluster holds

  const readJson = (...args: string[]) => JSON.parse(cluster.kubectl([...args, "--output", "json"])) as KubeObject;
  const readNode = (name: string) => readJson("get", "node", name);

  function patch(resource: string, name: string, body: object, ...args: string[]) {
    cluster.kubectl(["patch", resource, name, "--type", "merge", "--patch", JSON.stringify(body), ...args]);
  }

  // The annotations that the Node has during a case, which `afterEach` takes back.
  function claim(claims: Claims) {
    patch("node", node().metadata.name, claimsPatch(claims));
  }

  function removeMachines() {
    cluster.kubectl(["delete", MACHINE, NODE_MACHINE, OTHER_MACHINE, ...NAMESPACE, "--ignore-not-found"]);
  }

  // The Node of the kind cluster, and the Nodes of the MachinePool, as the cases found them.
  let found: { readonly node: KubeObject; readonly nodeRefs: unknown } | undefined;

  function node(): KubeObject {
    if (found === undefined) throw new Error("The Node of the kind cluster was not read");
    return found.node;
  }

  // The views

  async function onMachine(frame: Frame, name: string): Promise<Locator> {
    await openMachinesPage(frame, { details: `${ACTIONS_NAMESPACE}/${name}` });
    return machineDetailsOf(frame, name);
  }

  // The details of the Node that the frame shows, once they have the claims of the case.
  async function claiming(frame: Frame, details: Locator, claims: Claims): Promise<Locator> {
    const { name } = node().metadata;

    await expect
      .poll(async () => claimsOf({ metadata: { name, annotations: await annotationsShown(frame, name) } }), {
        ...viewTimeout,
        message: "the annotations of the Node that the frame shows",
      })
      .toEqual(claims);
    await rendered(details);
    return details;
  }

  // The 404 of the metrics that the host asks for as it connects to a cluster and in the details of a Node, on a cluster
  // with no metrics server, left out of the errors until the end of the cases: those of the cluster of the frame, or of
  // the one with an id, whose frame need not be there yet.
  const ends: (() => void)[] = [];
  const noMetrics = ({ session, frame }: { session: AppSession; frame: Frame }, id?: string) => {
    const own = new URL(frame.url()).host;

    ends.push(session.expectNoMetrics(id === undefined ? own : own.replace(/^[^.]+/, id)));
  };

  const nothingWritten = (run: () => Promise<void>) =>
    host.step(async () => {
      await run();
      return [];
    });

  describe("from a Machine or a MachinePool to its Node, and back (SPEC-0023)", () => {
    beforeAll(async () => {
      const [name] = cluster.kubectl(["get", "nodes", "--output", "jsonpath={.items[*].metadata.name}"]).split(" ");
      const pool = readJson("get", POOL, LONE_POOL.name, ...NAMESPACE);

      found = { node: readNode(name), nodeRefs: (pool.status as { nodeRefs?: unknown } | undefined)?.nodeRefs ?? null };

      const { items } = readJson(
        ...["get", MACHINE, ...NAMESPACE, "--selector", `cluster.x-k8s.io/cluster-name=${PLAIN_CLUSTER}`],
      ) as unknown as { items: KubeObject[] };
      const [from] = items.filter((each) => ![NODE_MACHINE, OTHER_MACHINE].includes(each.metadata.name));

      if (from === undefined) throw new Error(`${PLAIN_CLUSTER} has no Machine in ${ACTIONS_NAMESPACE}`);
      for (const each of [NODE_MACHINE, OTHER_MACHINE]) {
        const machine = machineOf(node(), from, each);

        cluster.kubectl(["create", "--filename", "-"], { input: JSON.stringify(machine) });
        patch(MACHINE, each, { status: machine.status }, ...NAMESPACE, "--subresource=status");
      }
      patch(POOL, LONE_POOL.name, poolStatusOf(node()), ...NAMESPACE, "--subresource=status");
      noMetrics(host.opened());
    }, stepTimeout);

    afterEach(() => {
      const { metadata } = node();

      claim(claimsOf(node()));
      expect(claimsOf(readNode(metadata.name)), "the annotations of the Node, given back").toEqual(claimsOf(node()));
    });

    afterAll(() => {
      for (const end of ends) end();
      if (found === undefined) return;
      removeMachines();
      patch(POOL, LONE_POOL.name, { status: { nodeRefs: found.nodeRefs } }, ...NAMESPACE, "--subresource=status");
    });

    it(
      "D1: goes from a Machine to its Node and back in one cluster, by the keyboard alone, with one GET for each press and none before it (scenario 7; P1, P2, P3, P7)",
      async () => {
        const { session, frame, recorder } = host.opened();
        const { keyboard } = session.window;
        const { name, uid } = node().metadata;
        const id = await clusterIdOf(session, KIND_ENTRY);

        claim(MACHINE_CLAIMS);
        await nothingWritten(async () => {
          const gets = new MainGets();
          const view = await onMachine(frame, NODE_MACHINE);

          expect(await doorTo(view, name).count(), "the button with the name of the Node").toBe(1);
          await plantedGet(frame, id, name);
          await untilQuiet(recorder, Date.now());
          await gets.are([]);

          // The frame has the focus of the window from the title of the drawer; every step after it is a key.
          await machineDrawer(frame).locator(".drawer-title-text").click(viewTimeout);
          await tabTo(frame, session, `[data-testid="${MACHINE_DRAWER}"] [data-testid="${NODE_DOOR}"]`);
          await keyboard.press("Enter");

          const details = await claiming(frame, await nodeShown(frame, name), MACHINE_CLAIMS);

          expect(await uidOfShown(frame, name)).toBe(uid);
          await gets.are([{ cluster: id, path: nodePath(name) }]);
          expect(await rowText(details, "cluster")).toContain(`${ACTIONS_NAMESPACE}/${PLAIN_CLUSTER}`);
          expect(await rowText(details, "machine")).toContain(NODE_MACHINE);
          expect(await rowText(details, "owner")).toContain("MachineSet freelens-capi-actions-owner");

          await tabTo(frame, session, `[data-testid="${NODE_PANEL}"] [data-testid="${NODE_DOOR}"]`);
          await keyboard.press("Enter");
          await untilMachineAlone(frame);
          await machineDetailsOf(frame, NODE_MACHINE);
          await untilQuiet(recorder, Date.now());
          await gets.are([
            { cluster: id, path: nodePath(name) },
            { cluster: id, path: ownerPath("Machine", ACTIONS_NAMESPACE, NODE_MACHINE) },
          ]);
        });
      },
      stepTimeout,
    );

    it(
      "D3: draws no section on a Node with no annotation, or with the name of its Cluster alone, and a claim that is no name as text (P2, P9)",
      async () => {
        const { frame, recorder } = host.opened();
        const { name } = node().metadata;

        await nothingWritten(async () => {
          const gets = new MainGets();

          for (const claims of [{}, { "cluster-name": PLAIN_CLUSTER }]) {
            claim(claims);

            const details = await claiming(frame, await openNode(frame, name), claims);

            expect(await nodePanel(details).count(), JSON.stringify(claims)).toBe(0);
          }

          claim(FALSE_CLAIMS);

          const details = await claiming(frame, await openNode(frame, name), FALSE_CLAIMS);

          expect(await rowText(details, "machine")).toContain("../../secrets/x");
          expect(await nodePanel(details).getByRole("button").count(), "the buttons of the section").toBe(0);
          await untilQuiet(recorder, Date.now());
          await gets.are([]);
        });
      },
      stepTimeout,
    );

    it(
      "D3: names the MachinePool of a Node with no Machine, opens it, and opens the Node from it (P1, P2, P4)",
      async () => {
        const { session, frame } = host.opened();
        const { name, uid } = node().metadata;
        const id = await clusterIdOf(session, KIND_ENTRY);

        claim(POOL_CLAIMS);
        await nothingWritten(async () => {
          const gets = new MainGets();
          const details = await claiming(frame, await openNode(frame, name), POOL_CLAIMS);

          expect(await rowText(details, "machine-pool")).toContain(LONE_POOL.name);
          expect(await rowText(details, "machine")).toBe("");
          expect(await rowText(details, "owner")).toBe("");
          await doorTo(nodePanel(details), LONE_POOL.name).click(viewTimeout);

          const pool = await machinePoolDetailsOf(frame, LONE_POOL.name);

          await doorTo(pool, name).click(viewTimeout);
          await nodeShown(frame, name);
          expect(await uidOfShown(frame, name)).toBe(uid);
          await gets.are([
            { cluster: id, path: ownerPath("MachinePool", ACTIONS_NAMESPACE, LONE_POOL.name) },
            { cluster: id, path: nodePath(name) },
          ]);
        });
        // The page alone, for the next case.
        await openMachinePoolsPage(frame);
      },
      stepTimeout,
    );

    otherEntryCases();
  });

  // D2: two entries of the cluster. The first, in the place of a management cluster, is an identity that reads every kind
  // of the views and no Node; the second is the entry of the kind cluster, in the place of the workload cluster.
  function otherEntryCases() {
    const problem = folderProblem(FOLDER);

    if (problem !== undefined && !process.env.CI) console.warn(`Skipping D2 of SPEC-0023: ${problem}`);

    describe.skipIf(problem !== undefined && !process.env.CI)("in another cluster of Freelens", () => {
      const file = join(process.env[FOLDER] ?? "", NO_NODES_FILE);
      let first: { readonly id: string; readonly frame: Frame } | undefined;
      let second = "";

      function firstEntry() {
        if (first === undefined) throw new Error(`The cluster ${NO_NODES} is not open`);
        return first;
      }

      function removeIdentity() {
        rmSync(file, { force: true });
        for (const kind of ["clusterrolebindings", "clusterroles"]) {
          cluster.kubectl(["delete", `${kind}.rbac.authorization.k8s.io`, NO_NODES, "--ignore-not-found"]);
        }
        cluster.kubectl(["delete", "serviceaccount", NO_NODES, ...NAMESPACE, "--ignore-not-found"]);
      }

      // The first entry shown with the details of a Machine over its page.
      async function machineOfFirst(name: string): Promise<Locator> {
        const { id, frame } = firstEntry();

        await showCluster(host.opened().session, id);
        return onMachine(frame, name);
      }

      // The press that ends in the second entry: the window goes there, the Node is open, and the first keeps its page and
      // its drawer (scenario 1).
      async function goesThere(view: Locator): Promise<void> {
        const { session } = host.opened();
        const { name, uid } = node().metadata;
        const { id, frame } = firstEntry();
        const gets = new MainGets();
        const address = frame.url();

        noMetrics({ session, frame }, second);
        await doorTo(view, name).click(viewTimeout);

        const there = await untilShown(session, second);

        await nodeShown(there, name);
        expect(await uidOfShown(there, name)).toBe(uid);
        // This cluster first, which refuses, then the other one, both by the name alone; nothing more as it arrives.
        await gets.are([
          { cluster: id, path: nodePath(name) },
          { cluster: second, path: nodePath(name) },
        ]);
        expect(frame.url(), "the address of the first cluster").toBe(address);
        expect(await titleOf(machineDrawer(frame))).toBe(`Machine: ${NODE_MACHINE}`);
        // The host lists the events of a Node again as it changes, while its details are open: once a case after this one
        // disconnects the cluster, that list would fail.
        await closeHostDetails(there);
      }

      beforeAll(async () => {
        if (problem !== undefined) throw new Error(`Cannot run D2 of SPEC-0023: ${problem}`);
        const { session } = host.opened();
        const { name } = node().metadata;

        removeIdentity();
        cluster.apply(JSON.stringify({ apiVersion: "v1", kind: "List", items: noNodesObjects() }));
        // Until the cluster answers the identity as its role says: it reads the Machines, and not the Node.
        await vi.waitFor(
          () => {
            const machines = cluster.impersonate(NO_NODES_USER, [
              "get",
              MACHINE,
              "--all-namespaces",
              "--output",
              "name",
            ]);

            if (machines.status !== 0) throw new Error(`${NO_NODES} may not list the Machines yet: ${machines.stderr}`);
          },
          { timeout: 60 * 1000, interval: 1000 },
        );
        expect(cluster.impersonate(NO_NODES_USER, ["get", "node", name]).status, "the Node as that identity").not.toBe(
          0,
        );

        // The token goes from kubectl into the file alone.
        const token = cluster.kubectl(["create", "token", NO_NODES, ...NAMESPACE, "--duration", "3600s"]).trim();
        const { server, certificateAuthorityData } = cluster.apiServer();

        writeFileSync(file, kubeconfigOf(server, certificateAuthorityData, token, undefined, NO_NODES), {
          mode: 0o600,
        });
        await vi.waitFor(
          async () => {
            if (!(await catalogLists(session, NO_NODES))) {
              throw new Error(`The catalog does not list ${NO_NODES}: the profile must sync the folder of ${FOLDER}`);
            }
          },
          { timeout: 120 * 1000, interval: 1000 },
        );

        const frame = await openCluster(session, NO_NODES);

        second = await clusterIdOf(session, KIND_ENTRY);
        first = { id: await clusterIdOf(session, NO_NODES), frame };
        host.use(frame);
        await openMachinesPage(frame);
        await selectNamespaces(frame, [ACTIONS_NAMESPACE]);
      }, 2 * stepTimeout);

      afterAll(async () => {
        const { session } = host.opened();
        const failures: unknown[] = [];
        const attempt = async (run: () => unknown) => {
          try {
            await run();
          } catch (error) {
            failures.push(error);
          }
        };

        // The session goes on in the frame of the kind cluster, at the page that it had, whatever failed here.
        await attempt(async () => {
          const frame = await openKindCluster(session);

          host.use(frame);
          await openMachineDeploymentsPage(frame);
          await selectNamespaces(frame, [ACTIONS_NAMESPACE]);
        });
        if (first !== undefined) await attempt(() => disconnectCluster(session, NO_NODES));
        await attempt(removeIdentity);
        if (existsSync(file)) failures.push(new Error(`The session left ${file}`));
        if (failures.length > 0) throw new AggregateError(failures, failures.map(String).join("\n"));
      }, 2 * stepTimeout);

      it(
        "D2: opens the Node in the cluster whose frame is loaded, after a refusal in its own, which keeps its page and its drawer (scenario 1; P3, P4, P7)",
        async () => {
          const { session, frame } = host.opened();

          await nothingWritten(async () => {
            const view = await machineOfFirst(NODE_MACHINE);

            await untilStatus(session, frame, second, "connected");
            expect(await framesOf(session, second), "the frame of the second entry").toBe(1);
            await goesThere(view);
          });
        },
        stepTimeout,
      );

      it(
        "D2: opens nothing for a Machine whose provider ID is another, and says which field differs, in which cluster, and what the other answered (scenario 4; P5, P8)",
        async () => {
          const { session, frame, recorder } = host.opened();
          const { name } = node().metadata;
          const { id } = firstEntry();

          await nothingWritten(async () => {
            const view = await machineOfFirst(OTHER_MACHINE);
            const gets = new MainGets();

            await untilStatus(session, frame, second, "connected");
            await doorTo(view, name).click(viewTimeout);
            await untilSaid(view, [
              SAID.noneAnswered,
              SAID.otherProvider(KIND_ENTRY, name),
              SAID.refused(NO_NODES, name, NO_NODES_USER),
              SAID.advice(PLAIN_CLUSTER),
            ]);
            await untilQuiet(recorder, Date.now());
            await gets.are([
              { cluster: id, path: nodePath(name) },
              { cluster: second, path: nodePath(name) },
            ]);
            expect(new URL(session.window.url()).pathname, "the cluster of the window").toBe(`/cluster/${id}`);
          });
        },
        stepTimeout,
      );

      it(
        "D2: asks no cluster that is not connected, connects none, and says the words of the API server that refused (scenario 5; P3, P6, P8)",
        async () => {
          const { session, frame, recorder } = host.opened();
          const { name } = node().metadata;
          const { id } = firstEntry();

          await nothingWritten(async () => {
            const view = await machineOfFirst(NODE_MACHINE);

            await disconnectCluster(session, KIND_ENTRY);
            await untilStatus(session, frame, second, "disconnected");

            const gets = new MainGets();

            await doorTo(view, name).click(viewTimeout);
            await untilSaid(view, [
              SAID.noneAnswered,
              SAID.refused(NO_NODES, name, NO_NODES_USER),
              SAID.advice(PLAIN_CLUSTER),
            ]);
            expect(await lineOf(view), "a cluster that was not asked").not.toContain(KIND_ENTRY);
            await untilQuiet(recorder, Date.now());
            await gets.are([{ cluster: id, path: nodePath(name) }]);
            expect(await statusOf(session, second), "the entry that nobody connected").toBe("disconnected");
            expect(new URL(session.window.url()).pathname, "the cluster of the window").toBe(`/cluster/${id}`);
          });
        },
        stepTimeout,
      );

      it(
        "D2: opens the Node in a cluster that is connected and whose frame was not loaded (scenario 1; P7)",
        async () => {
          const { session, frame } = host.opened();

          await nothingWritten(async () => {
            const view = await machineOfFirst(NODE_MACHINE);

            // Connected anew with no frame, whatever the case before it left.
            await disconnectCluster(session, KIND_ENTRY);
            await untilStatus(session, frame, second, "disconnected");
            await expect
              .poll(() => framesOf(session, second), { ...viewTimeout, message: "the frame of the second entry, gone" })
              .toBe(0);
            await connectWithoutOpening(session, second);
            await untilStatus(session, frame, second, "connected");
            expect(await framesOf(session, second), "the frames of the second entry").toBe(0);
            await goesThere(view);
          });
        },
        2 * stepTimeout,
      );
    });
  }

  // Waits until the lines of a view say these sentences, in their order.
  async function untilSaid(view: Locator, sentences: readonly string[]) {
    await expect
      .poll(async () => sentenceProblems(await lineOf(view), sentences), { ...viewTimeout, message: "the line" })
      .toEqual([]);
  }

  // Presses Tab until an element of the frame has the focus.
  async function tabTo(frame: Frame, session: AppSession, selector: string) {
    const held = () => frame.evaluate((selector) => document.activeElement?.matches(selector) ?? false, selector);

    for (let presses = 0; !(await held()); presses++) {
      if (presses === 300) throw new Error(`300 presses of Tab did not reach ${selector}`);
      await session.window.keyboard.press("Tab");
    }
  }

  // Waits until the frame is at the details of the Machine on their page, and no details of the host are open.
  async function untilMachineAlone(frame: Frame) {
    await expect
      .poll(
        async () => {
          const { pathname, searchParams } = new URL(frame.url());

          return {
            page: pathname.endsWith(`/${MACHINES_PAGE}`),
            details: searchParams.get("details"),
            host: await frame.locator(".KubeObjectDetails").count(),
          };
        },
        { ...viewTimeout, message: "the details of the Machine" },
      )
      .toEqual({ page: true, details: `${ACTIONS_NAMESPACE}/${NODE_MACHINE}`, host: 0 });
  }

  // The second GET of TEST_PLANT_NODE_GET, before any press.
  async function plantedGet(frame: Frame, id: string, name: string) {
    if (!process.env.TEST_PLANT_NODE_GET) return;
    await frame.evaluate(
      ([id, name]) =>
        globalThis.FreelensExtensionApi.Renderer?.K8s.getResource(id, { apiVersion: "v1", kind: "Node", name }),
      [id, name] as const,
    );
  }
}
