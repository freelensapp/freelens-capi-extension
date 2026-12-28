/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps R1 and R2 of the session of the actions on the real project: from a Machine or a MachinePool to its Node in
// the workload cluster, and back (SPEC-0023, "Tests"). `actions-real.tests.ts` calls them once, before its last case, after
// the steps on the kubeconfig. They write to no cluster. Each pair is checked against `kubectl` on both clusters:
//
// R2. `freelens-capi-mp` added by hand, so with no label: from its MachinePool to its Node, and back by the section
//     "Cluster API" of the Node, to the Machine of the Node when the project gave it one, else to the pool;
// R1. `freelens-capi-md` added from its Cluster (SPEC-0022) and not connected: the question, "Connect and open", the Node,
//     back, and there again with no question; then a Node of each workload cluster, both connected. The entry is added
//     by the button of the section Access, whose question about the Secret is the one request that is no GET, and the end
//     removes it with its files.
//
// "By hand" is the kubeconfig that the project writes in the Secret of the Cluster, copied into a folder that the profile
// of Freelens dev syncs, TEST_WORKLOAD_KUBECONFIG_FOLDER, under a name of the session. It is an administrator credential:
// it goes from `kubectl` into files that this user alone may read, which the end deletes, and never into a message.

import { execFileSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { closeNotifications, confirm, notificationsOf, untilState } from "./actions-page";
import { openClusterDetails } from "./cluster-topology-page";
import {
  catalogLists,
  disconnectCluster,
  kindClusterName,
  openCluster,
  openKindCluster,
  selectNamespaces,
} from "./extension-helpers";
import { idOfEntry, secretReviewOf } from "./kubeconfig-objects";
import { entriesOf, openAccess, removeInCatalog } from "./kubeconfig-page";
import { openMachineDeploymentsPage } from "./machine-deployments-page";
import { machinePoolDetailsOf, openMachinePoolsPage } from "./machine-pools-page";
import { machineDetailsOf, openMachinesPage } from "./machines-page";
import { SAID } from "./node-visits-checks";
import { claimsOf, kubeconfigNamed } from "./node-visits-objects";
import {
  closeHostDetails,
  clusterIdOf,
  doorTo,
  folderProblem,
  lineOf,
  NODE_DOOR_CONNECT,
  nodePanel,
  nodeShown,
  rowText,
  showCluster,
  statusOf,
  uidOfShown,
  untilShown,
  untilStatus,
} from "./node-visits-page";

import type { Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { AppSession } from "./extension-helpers";

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 300 * 1000;

const NAMESPACE = "default";
const MD = "freelens-capi-md";
const MP = "freelens-capi-mp";
/** The entry of `freelens-capi-mp`, whose name tells it from one that the extension would add. */
const MP_ENTRY = `${MP}-by-hand`;

const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const POOL = "machinepools.v1beta2.cluster.x-k8s.io";
const FOLDER = "TEST_WORKLOAD_KUBECONFIG_FOLDER";

/** What the session of the real project gives its cases. */
export interface NodeVisitRealHost {
  readonly real: RealProjectSession;
  opened(): { session: AppSession; frame: Frame };
  /** Gives the session its frame again, once it is opened anew. */
  use(frame: Frame): void;
  /** The requests that the steps of the session named, to which R1 adds its question about the Secret. */
  readonly named: NamedWrite[];
}

/** Registers the cases, inside the `describe` of the session. */
export function nodeVisitRealCases(host: NodeVisitRealHost): void {
  const problem = folderProblem(FOLDER);

  if (problem !== undefined && !process.env.CI) console.warn(`Skipping R1 and R2 of SPEC-0023: ${problem}`);

  describe.skipIf(problem !== undefined && !process.env.CI)("from the management cluster to a Node (SPEC-0023)", () => {
    const synced = join(process.env[FOLDER] ?? "", `${MP_ENTRY}.kubeconfig`);
    let privateFolder: string | undefined;
    let management = "";
    // The id of the entry that R1 adds, from the moment that it asks for it.
    let added: string | undefined;

    // What the two clusters hold

    function itemsOf(resource: string, cluster: string): KubeObject[] {
      const { items } = JSON.parse(
        host.real.kubectl([
          ...["get", resource, "--namespace", NAMESPACE],
          ...["--selector", `cluster.x-k8s.io/cluster-name=${cluster}`, "--output", "json"],
        ]),
      ) as { items: KubeObject[] };

      return items;
    }

    // The kubeconfig of a workload cluster, from its Secret, in a private file under the name given.
    function writeKubeconfig(cluster: string, name: string, file: string) {
      const data = host.real.kubectl([
        ...["get", "secret", `${cluster}-kubeconfig`, "--namespace", NAMESPACE],
        ...["--output", "jsonpath={.data.value}"],
      ]);

      privateFolder ??= mkdtempSync(join(tmpdir(), "freelens-capi-visits-"));

      const raw = join(privateFolder, `${cluster}.raw`);

      writeFileSync(raw, Buffer.from(data, "base64"), { mode: 0o600 });

      const printed = execFileSync("kubectl", ["config", "view", "--raw", "--output", "json", "--kubeconfig", raw], {
        encoding: "utf8",
      });

      rmSync(raw);
      writeFileSync(file, kubeconfigNamed(printed, name), { mode: 0o600 });
    }

    // The Nodes of a workload cluster, as `kubectl` reads them there.
    function nodesOf(file: string, context: string): KubeObject[] {
      const printed = execFileSync(
        "kubectl",
        ["--kubeconfig", file, "--context", context, "get", "nodes", "--output", "json", "--request-timeout", "60s"],
        { encoding: "utf8", maxBuffer: 64 * 1024 * 1024 },
      );

      return (JSON.parse(printed) as { items: KubeObject[] }).items;
    }

    function byProviderID(nodes: readonly KubeObject[], providerID: unknown): KubeObject {
      const found = nodes.filter((node) => node.spec?.providerID === providerID);

      if (found.length !== 1) throw new Error(`${found.length} Nodes have the provider ID ${providerID}, not one`);
      return found[0];
    }

    // The one MachinePool of `freelens-capi-mp`, the name of its Node, and that Node by its provider ID.
    function poolAndNode() {
      const [pool] = itemsOf(POOL, MP);
      const [providerID] = (pool?.spec?.providerIDList ?? []) as string[];
      const node = byProviderID(nodesOf(synced, MP_ENTRY), providerID);

      return { pool: pool.metadata.name, node };
    }

    // The views

    async function onPool(name: string): Promise<Locator> {
      const { session, frame } = host.opened();

      await showCluster(session, management);
      await openMachinePoolsPage(frame, { details: `${NAMESPACE}/${name}` });
      return machinePoolDetailsOf(frame, name);
    }

    async function onMachine(name: string): Promise<Locator> {
      const { session, frame } = host.opened();

      await showCluster(session, management);
      await openMachinesPage(frame, { details: `${NAMESPACE}/${name}` });
      return machineDetailsOf(frame, name);
    }

    // The host asks a cluster for its metrics as soon as it connects to it, and neither workload cluster has a metrics
    // server: the 404s are left out by the frame that the cluster will have.
    function noMetricsOf(id: string) {
      const { session, frame } = host.opened();

      session.expectNoMetrics(new URL(frame.url()).host.replace(/^[^.]+/, id));
    }

    // The window goes to the workload cluster, whose frame shows that very Node.
    async function arrives(id: string, node: KubeObject): Promise<{ frame: Frame; details: Locator }> {
      const { session } = host.opened();
      const frame = await untilShown(session, id);
      const details = await nodeShown(frame, node.metadata.name);

      expect(await uidOfShown(frame, node.metadata.name), "the uid of the Node by its provider ID").toBe(
        node.metadata.uid,
      );
      return { frame, details };
    }

    // Adds a workload cluster to Freelens by the button of its details (SPEC-0022, P5), and gives the id of its entry,
    // which nothing has connected yet.
    async function addToFreelens(cluster: string): Promise<string> {
      const { session, frame } = host.opened();

      await showCluster(session, management);

      const dialog = await openAccess(frame, await openClusterDetails(frame, NAMESPACE, cluster), "add");
      const id = idOfEntry(management, NAMESPACE, cluster);

      await untilState(dialog, "ready");
      host.named.push(secretReviewOf(NAMESPACE, cluster));
      added = id;
      noMetricsOf(id);
      await confirm(dialog, "Add to Freelens");
      await dialog.waitFor({ state: "detached", ...viewTimeout });
      expect(await notificationsOf(frame)).toEqual([
        { status: "ok", text: `The cluster ${cluster} is in Freelens. Open it from its details or from the catalog.` },
      ]);
      await closeNotifications(frame);
      expect(await clusterIdOf(session, cluster), "the id of the entry").toBe(id);
      return id;
    }

    // The host lists the events of a Node again as it changes, while its details are open: in the frame of a cluster that
    // goes away the list would fail. A cluster that is not connected is left alone, since showing it would connect it.
    async function closeNodeOf(id: string) {
      const { session } = host.opened();

      if ((await statusOf(session, id)) !== "connected") return;
      await showCluster(session, id);
      await closeHostDetails(await untilShown(session, id));
    }

    async function removeAdded() {
      const { session } = host.opened();

      for (const entry of (await entriesOf(session)).filter(({ id }) => id === added)) {
        await removeInCatalog(session, entry);
        await closeNotifications(session.window.mainFrame());
      }
    }

    beforeAll(async () => {
      if (problem !== undefined) throw new Error(`Cannot run R1 and R2 of SPEC-0023: ${problem}`);
      const { session } = host.opened();

      management = await clusterIdOf(session, `kind-${kindClusterName}`);
      writeKubeconfig(MP, MP_ENTRY, synced);
      await vi.waitFor(
        async () => {
          if (!(await catalogLists(session, MP_ENTRY))) {
            throw new Error(`The catalog does not list ${MP_ENTRY}: the profile must sync the folder of ${FOLDER}`);
          }
        },
        { timeout: 120 * 1000, interval: 1000 },
      );
      noMetricsOf(await clusterIdOf(session, MP_ENTRY));
      await openCluster(session, MP_ENTRY);
    }, stepTimeout);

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

      await attempt(async () => {
        if (added !== undefined) await closeNodeOf(added);
      });
      await attempt(async () => closeNodeOf(await clusterIdOf(session, MP_ENTRY)));
      // From the catalog: the window comes back to the management cluster after it.
      await attempt(removeAdded);
      await attempt(async () => {
        const frame = await openKindCluster(session);

        host.use(frame);
        await openMachineDeploymentsPage(frame);
        await selectNamespaces(frame, [NAMESPACE]);
      });
      await attempt(() => disconnectCluster(session, MP_ENTRY));
      await attempt(() => rmSync(synced, { force: true }));
      await attempt(() => {
        if (privateFolder !== undefined) rmSync(privateFolder, { recursive: true, force: true });
      });
      if (failures.length > 0) throw new AggregateError(failures, failures.map(String).join("\n"));
    }, stepTimeout);

    it(
      "R2: opens the Node of a MachinePool in a workload cluster added by hand, with no label, and comes back from it (P1, P4, P7)",
      async () => {
        const { session, frame } = host.opened();
        const { pool, node } = poolAndNode();
        const claims = claimsOf(node);
        const id = await clusterIdOf(session, MP_ENTRY);
        const view = await onPool(pool);

        await untilStatus(session, frame, id, "connected");
        await doorTo(view, node.metadata.name).click(viewTimeout);

        const { details } = await arrives(id, node);

        await nodePanel(details).waitFor(viewTimeout);
        expect(await rowText(details, "cluster")).toContain(`${NAMESPACE}/${MP}`);
        console.log(`the Node of the MachinePool ${pool} says: ${JSON.stringify(claims)}`);

        // The provider of the pool may keep a Machine for each Node, which the section then names (SPEC-0010, P9).
        const back = claims.machine ?? pool;

        await doorTo(nodePanel(details), back).click(viewTimeout);
        await untilShown(session, management);
        await (claims.machine === undefined ? machinePoolDetailsOf : machineDetailsOf)(frame, back);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "R1: asks before it connects the workload cluster that it added, opens the Node there, comes back, and opens it again with no question; then a Node of each workload cluster (scenarios 2 and 3; P5, P6, P7)",
      async () => {
        const { session, frame } = host.opened();
        const id = await addToFreelens(MD);
        // A worker of now: the steps before these replaced those that the project made first, and waited for the new ones.
        const machine = itemsOf(MACHINE, MD).find(
          ({ metadata }) =>
            metadata.labels?.["cluster.x-k8s.io/control-plane"] === undefined &&
            metadata.deletionTimestamp === undefined,
        );

        if (machine === undefined) throw new Error(`${MD} has no worker`);
        privateFolder ??= mkdtempSync(join(tmpdir(), "freelens-capi-visits-"));

        const own = join(privateFolder, `${MD}.kubeconfig`);

        writeKubeconfig(MD, MD, own);

        const { name } = machine.metadata;
        const node = byProviderID(nodesOf(own, MD), machine.spec?.providerID);
        const view = await onMachine(name);

        // The question, which connects nothing.
        await untilStatus(session, frame, id, "disconnected");
        await doorTo(view, node.metadata.name).click(viewTimeout);
        await view.getByTestId(NODE_DOOR_CONNECT).waitFor(viewTimeout);
        expect(await lineOf(view)).toContain(SAID.toConnect(MD));
        expect(await statusOf(session, id), "the cluster before the answer").toBe("disconnected");
        await view.getByTestId(NODE_DOOR_CONNECT).click(viewTimeout);

        const { details } = await arrives(id, node);

        // Back, to that very Machine.
        await nodePanel(details).waitFor(viewTimeout);
        await doorTo(nodePanel(details), name).click(viewTimeout);
        await untilShown(session, management);

        // There again, with no question.
        const again = await machineDetailsOf(frame, name);

        await untilStatus(session, frame, id, "connected");
        await doorTo(again, node.metadata.name).click(viewTimeout);
        await arrives(id, node);

        // Both connected: the other one opens the Node of its own pool.
        const other = poolAndNode();
        const mp = await clusterIdOf(session, MP_ENTRY);

        await untilStatus(session, frame, mp, "connected");
        await doorTo(await onPool(other.pool), other.node.metadata.name).click(viewTimeout);
        await arrives(mp, other.node);
        expect(await session.newErrors()).toEqual([]);
      },
      2 * stepTimeout,
    );
  });
}
