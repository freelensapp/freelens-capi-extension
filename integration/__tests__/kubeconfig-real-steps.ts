/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the session of the actions on the real project on the kubeconfig of a workload cluster (SPEC-0022, "With
// the real project", R1 to R3), which `actions-real.tests.ts` calls in one line. The cluster is `freelens-capi-md`, whose
// API server answers on the address of a container, which the machine reaches with Docker Engine on Linux alone (F7):
// elsewhere the steps are skipped, and in CI they never are. They write in the management cluster once: `kubectl` deletes
// the Secret, which the control plane writes again (F2).
//
// The downloaded file is compared with the Secret, as `kubectl` reads it, and not with what `clusterctl get kubeconfig`
// prints: the scripts run the pinned clusterctl for the commands of their session alone, and that command prints the same
// bytes with a newline at the end. No message holds a part of a credential.
//
// The end, also when a step failed, takes away the entry with its files and the chosen file. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import { execFileSync } from "node:child_process";
import { existsSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync } from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { closeNotifications, confirm, notificationsOf, untilState } from "./actions-page";
import { openClusterDetails } from "./cluster-topology-page";
import { navigateCluster } from "./extension-helpers";
import {
  certificateEnd,
  copyProblems,
  currentOf,
  filesHolding,
  idOfEntry,
  keptFilesIn,
  keyPatterns,
  labelsOfEntry,
  secretOf,
  secretReviewOf,
} from "./kubeconfig-objects";
import { backToCluster, entriesOf, openAccess, openEntry, removeInCatalog, untilAccess } from "./kubeconfig-page";
import { MainLog, withSaveDialog } from "./main-process";
import { userDataOf } from "./pre-review-walk";
import { until } from "./tree-page";

import type { ConsoleMessage, Frame, Locator } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { NamedWrite } from "./actions-objects";
import type { AppSession } from "./extension-helpers";
import type { AccessAct, CatalogEntry } from "./kubeconfig-page";

/** What the steps take of the session that calls them. */
export interface RealKubeconfigSession {
  readonly real: RealProjectSession;
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  /** The requests that the steps of the session named, to which these add theirs. */
  readonly named: NamedWrite[];
  /** The Cluster. */
  readonly namespace: string;
  readonly name: string;
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 300 * 1000;
// How long the control plane may take to write its Secret again, and how often it is asked to look.
const WRITTEN_AGAIN_MILLISECONDS = 120 * 1000;
const ASKED_AGAIN_MILLISECONDS = 10 * 1000;
const CONTROL_PLANES = "kubeadmcontrolplanes.v1beta2.controlplane.cluster.x-k8s.io";
const ASKED = "freelens-capi-session";

const reached = process.platform === "linux" || Boolean(process.env.CI);

export function kubeconfigRealSteps({ real, opened, named, namespace, name }: RealKubeconfigSession): void {
  describe.skipIf(!reached)("the kubeconfig of a workload cluster of the real project (SPEC-0022)", () => {
    const secret = secretOf(name);
    const log = new MainLog();
    const said: string[] = [];
    const onConsole = (message: ConsoleMessage) => void said.push(message.text());
    let begun = 0;
    let folder = "";
    let userData = "";
    let management = "";
    let id = "";

    const read = (what: readonly string[], output: string) =>
      real.kubectl(["get", ...what, "--namespace", namespace, "--output", output]).trim();

    // The kubeconfig that the Secret holds now; it never goes in a message.
    const secretValue = () => Buffer.from(read(["secret", secret], "jsonpath={.data.value}"), "base64");
    const uidOfSecret = () => read(["secret", secret, "--ignore-not-found"], "jsonpath={.metadata.uid}");
    const certificateOf = (user: Readonly<Record<string, unknown>>) => String(user["client-certificate-data"]);
    const nodeNames = () =>
      read(
        ["machines.v1beta2.cluster.x-k8s.io", "--selector", `cluster.x-k8s.io/cluster-name=${name}`],
        "jsonpath={range .items[*]}{.status.nodeRef.name}{'\\n'}{end}",
      )
        .split("\n")
        .filter((node) => node !== "")
        .sort();

    const keptFiles = () =>
      id === "" ? [] : keptFilesIn(userData).filter((file) => path.basename(file).startsWith(id));

    async function entry(): Promise<CatalogEntry> {
      const found = (await entriesOf(opened().session)).filter(
        ({ labels }) => labels["cluster-api/cluster"] === name && labels["cluster-api/namespace"] === namespace,
      );

      expect(found.map((each) => each.id)).toEqual([id]);
      return found[0];
    }

    const details = () => openClusterDetails(opened().frame, namespace, name);

    // One action of the section, from its button to its notification, as the requests of the session name it.
    async function act(
      view: Locator,
      button: Exclude<AccessAct, "open">,
      label: string,
      words: string,
      send: (press: () => Promise<void>) => Promise<unknown> = (press) => press(),
    ) {
      const { frame } = opened();
      const dialog = await openAccess(frame, view, button);

      await untilState(dialog, "ready");
      if (button !== "remove") named.push(secretReviewOf(namespace, name));
      await send(async () => {
        await confirm(dialog, label);
        await dialog.waitFor({ state: "detached", ...viewTimeout });
      });
      expect(await notificationsOf(frame)).toEqual([{ status: "ok", text: words }]);
      await closeNotifications(frame);
    }

    // The copy holds the credential that the Secret has now, and the entry says its end.
    async function expectCredentialOfNow(): Promise<string> {
      const { parts, user } = currentOf(secretValue().toString("utf8"));
      const [, copy] = keptFiles();
      const uid = read(["clusters.v1beta2.cluster.x-k8s.io", name], "jsonpath={.metadata.uid}");
      const added = await entry();

      expect(copyProblems(readFileSync(copy, "utf8"), added.name, parts, user), "the fields of the copy").toEqual([]);
      expect(added.labels).toEqual(
        labelsOfEntry(management, { namespace, cluster: name, uid }, parts.server, certificateEnd(certificateOf(user))),
      );
      return copy;
    }

    // Open, and the Nodes that the Machines of the Cluster name in the list of the host.
    async function openNodes(view: Locator) {
      const { session, frame } = opened();
      const nodes = nodeNames();
      const workload = await openEntry(session, view, await entry());

      expect(nodes.length, "the Nodes that the Machines name").toBeGreaterThan(0);
      await navigateCluster(workload, "/nodes");
      for (const node of nodes) {
        await workload
          .locator(".TableRow .TableCell.name")
          .getByText(node, { exact: true })
          .first()
          .waitFor({ state: "visible", ...viewTimeout });
      }
      await backToCluster(session, frame);
      await untilAccess(view, "freelens", "In Freelens, connected");
    }

    async function removeEntry() {
      const { session, frame } = opened();

      for (const left of (await entriesOf(session)).filter((each) => each.id === id)) {
        await removeInCatalog(session, left);
        await closeNotifications(session.window.mainFrame());
        await backToCluster(session, frame);
      }
    }

    beforeAll(async () => {
      const { session, frame } = opened();

      begun = log.mark();
      session.window.on("console", onConsole);
      folder = realpathSync(mkdtempSync(path.join(tmpdir(), "freelens-capi-kubeconfig-")));
      userData = await userDataOf(session.window);
      if (!existsSync(userData)) {
        throw new Error("The profile of Freelens dev is on another machine: the steps read the files that it keeps");
      }
      [management] = new URL(frame.url()).host.split(".");
      id = idOfEntry(management, namespace, name);
      // Freelens asks a cluster for its metrics as soon as it connects to it, and again while it is connected.
      session.expectNoMetrics(new URL(frame.url()).host.replace(management, id));
      await removeEntry();
    }, stepTimeout);

    afterAll(async () => {
      const { session } = opened();

      session.window.off("console", onConsole);
      try {
        await removeEntry();
      } finally {
        for (const file of keptFiles()) rmSync(file, { force: true });
        if (folder !== "") rmSync(folder, { recursive: true, force: true });
      }
    }, stepTimeout);

    it(
      "SPEC-0022, R1: Add keeps the credential of the Secret, says the end of its certificate, and Open lists the Nodes that the Machines name; its private key is in the copy alone (P3, P5, P9)",
      async () => {
        const { session } = opened();
        const since = log.mark();
        const view = await details();

        await act(
          view,
          "add",
          "Add to Freelens",
          `The cluster ${name} is in Freelens. Open it from its details or from the catalog.`,
        );

        const copy = await expectCredentialOfNow();

        await openNodes(view);
        expect([1, undefined], "the GETs of the Secret").toContain(log.secretRequests(since, namespace, secret));

        const patterns = keyPatterns(String(currentOf(secretValue().toString("utf8")).user["client-key-data"]));
        const holds = (text: string) => patterns.some((pattern) => text.includes(pattern));
        const { holding, read: files, unread } = filesHolding(userData, patterns);

        console.log(
          `looked for the private key in ${files} files of the profile; ${unread.length} files or folders could not be read`,
        );
        expect(holding, "the files that hold the private key").toEqual([copy]);
        expect(holds(log.since(begun)), "whether the log of main holds the private key").toBe(false);
        expect(said.filter(holds).length, "the messages of the frames with the private key").toBe(0);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "SPEC-0022, R2: once the control plane wrote the Secret again, Update brings the new certificate in the same entry, and the cluster opens; Remove leaves no file (P11, P12, F2)",
      async () => {
        const { session } = opened();
        const before = { uid: uidOfSecret(), user: currentOf(secretValue().toString("utf8")).user };
        const view = await details();
        const controlPlane = read(["clusters.v1beta2.cluster.x-k8s.io", name], "jsonpath={.spec.controlPlaneRef.name}");
        const annotate = (annotation: string) =>
          real.kubectl(["annotate", CONTROL_PLANES, controlPlane, annotation, "--namespace", namespace, "--overwrite"]);

        real.kubectl(["delete", "secret", secret, "--namespace", namespace]);

        const deleted = Date.now();
        let asked = 0;

        try {
          // Its controller follows no Secret: a change of its own object makes it look before its next round, which can be
          // minutes away.
          await until(
            "the control plane to write the Secret again",
            async () => {
              if (Date.now() - asked > ASKED_AGAIN_MILLISECONDS) {
                asked = Date.now();
                annotate(`${ASKED}=${asked}`);
              }
              return ![before.uid, ""].includes(uidOfSecret());
            },
            WRITTEN_AGAIN_MILLISECONDS,
          );
        } finally {
          annotate(`${ASKED}-`);
        }
        console.log(
          `measured: the Secret was there again ${((Date.now() - deleted) / 1000).toFixed(1)} s after its end`,
        );
        expect(
          certificateOf(currentOf(secretValue().toString("utf8")).user) === certificateOf(before.user),
          "whether the Secret has the certificate of before",
        ).toBe(false);

        await act(view, "update", "Update", `Freelens has the kubeconfig of now for ${name}.`);
        await expectCredentialOfNow();
        await openNodes(view);

        await act(view, "remove", "Remove", `The cluster ${name} is no longer in Freelens.`);
        await untilAccess(view, "freelens", "Not added from here");
        expect((await entriesOf(session)).filter((each) => each.id === id)).toEqual([]);
        expect(keptFiles()).toEqual([]);
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );

    it(
      "SPEC-0022, R3: the downloaded file has the bytes of the Secret, for its user alone, and kubectl lists the Nodes with it (P7)",
      async () => {
        const { session } = opened();
        const file = path.join(folder, `${name}.kubeconfig`);

        await act(
          await details(),
          "save",
          "Choose the file",
          `The kubeconfig of ${name} is in ${file}. It is an administrator credential: keep it to yourself.`,
          (press) => withSaveDialog({ filePath: file }, press),
        );
        expect(readFileSync(file).equals(secretValue()), "whether the file has the bytes of the Secret").toBe(true);
        expect((statSync(file).mode & 0o777).toString(8)).toBe("600");
        expect(
          execFileSync("kubectl", ["--kubeconfig", file, "get", "nodes", "--output", "name"], {
            encoding: "utf8",
            timeout: 60 * 1000,
          })
            .trim()
            .split("\n")
            .map((node) => node.replace(/^node\//, ""))
            .sort(),
        ).toEqual(expect.arrayContaining(nodeNames()));
        expect(await session.newErrors()).toEqual([]);
      },
      stepTimeout,
    );
  });
}
