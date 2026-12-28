/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The steps of the session of the actions on the kubeconfig of a workload cluster (SPEC-0022, "In Freelens, on the
// definitions", D1 to D5 and the search of D6), which `actions.tests.ts` calls in one line. They make in its namespace a
// Cluster of their own, a copy of that of `without-topology`, the Secret of its kubeconfig, and a ServiceAccount whose
// token is in it: the kubeconfig leads back to the same kind cluster, so the entry connects with no controller. In order:
//
// 1. what Add refuses, from one confirmation, whose folder stays empty (D3);
// 2. what Download saves, and what it cannot write, with the dialog of the system stood in for in main (D4);
// 3. Add from the page by the keyboard alone, and Open; Remove, then Add again, from the node of the tree (D1, D5);
// 4. Update to a certificate of 20 days, then to the token, with a preference that is kept, and the extension turned off
//    and on, which runs the start of its main process again, since a session cannot restart Freelens dev (D2, D5);
// 5. the token looked for in the logs, in the console of the frames and in every file of the profile (D6);
// 6. Settings and Remove in the menu of the catalog, once the Cluster is gone (D5).
//
// The GETs of the Secret are counted in the log of the main process, whose level must be `debug`: without it, or without
// FREELENS_MAIN_LOG, the steps fail in CI. No message holds a part of a credential.
//
// Its planted run: TEST_PLANT_KUBECONFIG writes the token in the log of the main process, which 5 finds.
//
// The end, also when a step failed, takes away the entry with its files, the chosen files, the Cluster, the Secret, the
// ServiceAccount and its binding; the start deletes first what a run that was killed left. Its name does not match
// `*.tests.ts`, so Vitest does not collect it as a session.

import {
  chmodSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  realpathSync,
  rmSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { ACTIONS_NAMESPACE, PLAIN_CLUSTER } from "./actions-objects";
import {
  ACTION_CONFIRM,
  cancel,
  closeNotifications,
  confirm,
  confirmationOf,
  notificationsOf,
  untilState,
} from "./actions-page";
import { openClusterDetails } from "./cluster-topology-page";
import { extensionName, openExtensionPage, reloadClusterFrame, setExtensionEnabled } from "./extension-helpers";
import {
  ACCESS_CLUSTER,
  accessClusterOf,
  accountObjects,
  certificateEnd,
  copyProblems,
  filesHolding,
  idOfEntry,
  keptFilesIn,
  kubeconfigWith,
  labelsOfEntry,
  leakPatterns,
  secretObject,
  secretOf,
  secretReviewOf,
  selfSignedUser,
  signatureOf,
  userWithCommand,
} from "./kubeconfig-objects";
import {
  accessButtonId,
  accessButtons,
  accessWords,
  backToCluster,
  entriesOf,
  namespaceSettingsOf,
  namespacesIn,
  openAccess,
  openEntry,
  openMenuOf,
  pressInMenu,
  removeInCatalog,
  shownNamespaceSettings,
  untilAccess,
  untilRefused,
  wordsOf,
} from "./kubeconfig-page";
import { MainLog, openMainProcess, withSaveDialog } from "./main-process";
import { userDataOf } from "./pre-review-walk";
import { detailsOf, openTree, titleOf, until } from "./tree-page";

import type { ConsoleMessage, Frame, Locator } from "playwright";

import type { DefinitionsSession } from "../../e2e/scripts/commands.mts";
import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedWrite } from "./actions-objects";
import type { ReadNotification } from "./actions-page";
import type { AppSession } from "./extension-helpers";
import type { ServerParts } from "./kubeconfig-objects";
import type { CatalogEntry } from "./kubeconfig-page";

/** What the steps take of the session that calls them. */
export interface KubeconfigSession {
  readonly cluster: DefinitionsSession;
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  /** A step, with the requests that are no GET that it must have sent. */
  readonly step: (run: () => Promise<readonly NamedWrite[]>) => Promise<void>;
  /** The notifications of the frame, exactly these. */
  readonly told: (expected: readonly ReadNotification[]) => Promise<void>;
}

const viewTimeout = { timeout: 60 * 1000 };
const stepTimeout = 180 * 1000;
// Two openings of a cluster, the settings of the host and a frame that loads again.
const longTimeout = 360 * 1000;

const CLUSTERS = "clusters.v1beta2.cluster.x-k8s.io";
const SECRET = secretOf(ACCESS_CLUSTER);
const REVIEW = secretReviewOf(ACTIONS_NAMESPACE, ACCESS_CLUSTER);
const inNamespace = ["--namespace", ACTIONS_NAMESPACE, "--ignore-not-found"];

// The words of the views, written by hand and never taken from those of the code under test.
const NOT_ADDED = "Not added from here";
const NOT_CONNECTED = "In Freelens, not connected";
const TOKEN = "Token: it can end within minutes, and Freelens cannot tell when.";
const ADDED = `The cluster ${ACCESS_CLUSTER} is in Freelens. Open it from its details or from the catalog.`;
const UPDATED = `Freelens has the kubeconfig of now for ${ACCESS_CLUSTER}.`;
const REMOVED = `The cluster ${ACCESS_CLUSTER} is no longer in Freelens.`;
const REMOVAL = [
  `Remove ${ACCESS_CLUSTER} from Freelens`,
  "The file of its kubeconfig, on this computer: deleted",
  `${ACCESS_CLUSTER} is disconnected and leaves the catalog. The workload cluster is not touched.`,
  "Its credential still works until it ends, for who has another copy.",
];
const ADMINISTRATOR = [
  `This is an administrator credential, with full control of the cluster ${ACCESS_CLUSTER}.`,
  "It is meant for a first access: give it to nobody, and for lasting access make a certificate of your own.",
  "It cannot be taken back before it ends: deleting the file revokes nothing.",
];
const ok = (text: string): ReadNotification => ({ status: "ok", text });

export function kubeconfigSteps({ cluster, opened, step, told }: KubeconfigSession): void {
  describe("the kubeconfig of a workload cluster (SPEC-0022)", () => {
    const log = new MainLog();
    // What the frames wrote on their console, for the search of the token.
    const said: string[] = [];
    const onConsole = (message: ConsoleMessage) => void said.push(message.text());
    let begun = 0;
    let folder = "";
    let userData = "";
    let parts: ServerParts | undefined;
    let token = "";
    let id = "";
    let uid = "";
    let endpoint = "";

    const marker = () => path.join(folder, "the-command-ran");
    const readOnlyFolder = () => path.join(folder, "read-only");
    const parted = (): ServerParts => {
      if (parts === undefined) throw new Error("The API server of the definitions is not known");
      return parts;
    };
    const withToken = () => kubeconfigWith({ token }, parted());

    // What the cluster holds

    function putSecret(kubeconfig: string | undefined) {
      deleteSecret();
      cluster.kubectl(["create", "--filename", "-"], { input: JSON.stringify(secretObject(kubeconfig)) });
    }

    function deleteSecret() {
      cluster.kubectl(["delete", "secret", SECRET, "--namespace", ACTIONS_NAMESPACE, "--ignore-not-found"]);
    }

    function deleteCluster() {
      if (cluster.kubectl(["get", CLUSTERS, ACCESS_CLUSTER, ...inNamespace, "--output", "name"]).trim() === "") return;
      cluster.kubectl([
        ...["patch", CLUSTERS, ACCESS_CLUSTER, "--namespace", ACTIONS_NAMESPACE, "--type", "merge"],
        ...["--patch", JSON.stringify({ metadata: { finalizers: null } })],
      ]);
      cluster.kubectl(["delete", CLUSTERS, ACCESS_CLUSTER, ...inNamespace, "--wait", "--timeout", "60s"]);
    }

    function deleteAll() {
      deleteSecret();
      deleteCluster();
      cluster.kubectl(["delete", "serviceaccount", ACCESS_CLUSTER, ...inNamespace]);
      cluster.kubectl(["delete", "clusterrolebinding", ACCESS_CLUSTER, "--ignore-not-found"]);
    }

    // What Freelens holds

    const reads = (since: number) => log.secretRequests(since, ACTIONS_NAMESPACE, SECRET);

    // The GETs of the Secret since a moment, once the log has them: main writes it a moment after.
    async function untilReads(since: number, count: number) {
      if (reads(since) === undefined) return;
      await expect.poll(() => reads(since), { timeout: 10 * 1000, message: "the GETs of the Secret" }).toBe(count);
    }

    // The files of the entry: those of another entry of the profile are of its user.
    const keptFiles = () =>
      id === "" ? [] : keptFilesIn(userData).filter((file) => path.basename(file).startsWith(id));

    async function entry(): Promise<CatalogEntry> {
      const found = (await entriesOf(opened().session)).filter((each) => each.name === ACCESS_CLUSTER);

      expect(
        found.map((each) => each.id),
        "the entries of the Cluster in the catalog",
      ).toEqual([id]);
      return found[0];
    }

    const listed = async () => (await entriesOf(opened().session)).some((each) => each.id === id);

    // The copy and the record of the entry, and nothing beside them: their modes, and the copy by its fields (P5, P6).
    function expectCopy(user: Readonly<Record<string, unknown>>): string {
      const files = keptFiles();

      expect(files.map((file) => path.basename(file))).toEqual([`${id}.json`, `${id}.yaml`]);

      const [record, copy] = files;

      expect(
        [path.dirname(copy), copy, record].map((each) => (statSync(each).mode & 0o777).toString(8)),
        "the modes of the folder, of the copy and of the record",
      ).toEqual(["700", "600", "600"]);
      expect(
        copyProblems(readFileSync(copy, "utf8"), ACCESS_CLUSTER, parted(), user),
        "the fields of the copy",
      ).toEqual([]);
      return copy;
    }

    // The places of the section

    const onItsPage = () => openClusterDetails(opened().frame, ACTIONS_NAMESPACE, ACCESS_CLUSTER);

    async function inTheTree(): Promise<Locator> {
      const { frame } = opened();

      await openTree(frame, ACTIONS_NAMESPACE, ACCESS_CLUSTER, {
        details: `cluster.x-k8s.io/Cluster/${ACCESS_CLUSTER}`,
      });
      await until("the details of the root of the tree", async () => {
        return (await titleOf(detailsOf(frame))) === `Cluster: ${ACCESS_CLUSTER}`;
      });
      return detailsOf(frame);
    }

    const closed = (dialog: Locator) => dialog.waitFor({ state: "detached", ...viewTimeout });

    async function expectWords(dialog: Locator, title: string, lines: readonly string[]) {
      expect(await dialog.getByRole("heading", { level: 2 }).textContent()).toBe(title);

      const words = await wordsOf(dialog);

      for (const line of lines) expect(words).toContain(line);
    }

    // Update, from its button to the notification, with its one GET.
    async function update(view: Locator) {
      const { frame } = opened();
      const since = log.mark();

      await step(async () => {
        const dialog = await openAccess(frame, view, "update");

        await untilState(dialog, "ready");
        await expectWords(dialog, `Read the kubeconfig of ${ACCESS_CLUSTER} again`, [
          `GET Secret ${ACTIONS_NAMESPACE}/${SECRET}`,
          `The file that Freelens keeps is replaced. If ${ACCESS_CLUSTER} is connected, it is disconnected: open it again.`,
        ]);
        await confirm(dialog, "Update");
        await closed(dialog);
        await told([ok(UPDATED)]);
        return [REVIEW];
      });
      await untilReads(since, 1);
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

      const [management] = new URL(frame.url()).host.split(".");

      id = idOfEntry(management, ACTIONS_NAMESPACE, ACCESS_CLUSTER);
      // What a run that was killed left goes first.
      for (const left of (await entriesOf(session)).filter((each) => each.id === id)) {
        await removeInCatalog(session, left);
        await closeNotifications(session.window.mainFrame());
        await backToCluster(session, frame);
      }
      deleteAll();

      const plain = JSON.parse(
        cluster.kubectl(["get", CLUSTERS, PLAIN_CLUSTER, "--namespace", ACTIONS_NAMESPACE, "--output", "json"]),
      ) as KubeObject;
      const { create, status } = accessClusterOf(plain);
      const { host, port } = plain.spec?.controlPlaneEndpoint as { host: string; port: number };

      endpoint = `${host}:${port}`;
      cluster.kubectl(["create", "--filename", "-"], {
        input: JSON.stringify({ apiVersion: "v1", kind: "List", items: [...accountObjects(), create] }),
      });
      cluster.kubectl([
        ...["patch", CLUSTERS, ACCESS_CLUSTER, "--namespace", ACTIONS_NAMESPACE],
        ...["--subresource", "status", "--type", "merge", "--patch", JSON.stringify(status)],
      ]);
      uid = cluster
        .kubectl(["get", CLUSTERS, ACCESS_CLUSTER, ...inNamespace, "--output", "jsonpath={.metadata.uid}"])
        .trim();
      parts = cluster.apiServer();
      // The token goes from kubectl into the Secret, and into the search of the last step but one.
      token = cluster
        .kubectl(["create", "token", ACCESS_CLUSTER, "--namespace", ACTIONS_NAMESPACE, "--duration", "3600s"])
        .trim();
    }, stepTimeout);

    afterAll(async () => {
      const { session, frame } = opened();
      const failures: string[] = [];
      const attempt = async (run: () => unknown) => {
        try {
          await run();
        } catch (error) {
          failures.push(error instanceof Error ? error.message : String(error));
        }
      };

      session.window.off("console", onConsole);
      await attempt(async () => {
        for (const left of (await entriesOf(session)).filter((each) => each.id === id)) {
          await removeInCatalog(session, left);
        }
      });
      // A file that stayed goes too, whatever left it there.
      await attempt(() => {
        for (const file of keptFiles()) rmSync(file, { force: true });
      });
      await attempt(() => closeNotifications(session.window.mainFrame()));
      await attempt(() => backToCluster(session, frame));
      // The details of the Cluster go before it does, and the steps of the other actions find their page.
      await attempt(() => openExtensionPage(frame, "clusters"));
      if (folder !== "") {
        await attempt(() => {
          if (existsSync(readOnlyFolder())) chmodSync(readOnlyFolder(), 0o700);
          rmSync(folder, { recursive: true, force: true });
        });
      }
      await attempt(deleteAll);
      if (failures.length > 0)
        throw new Error(`The end of the steps of the kubeconfig failed:\n${failures.join("\n")}`);
    }, stepTimeout);

    it(
      "D3: keeps nothing of a Secret that is not there, of a kubeconfig that runs a command, which does not run, of one that names a file and of a Secret with no value, each with its words in one confirmation, whose button stays on (scenarios 4 and 5; P5, P14)",
      async () => {
        const { frame } = opened();
        const since = log.mark();
        const refusals = [
          {
            put: deleteSecret,
            words: [
              "The cluster did not give the Secret. Nothing was kept.",
              "The control plane writes it once it has an address and its certificates: try again later.",
              `secrets "${SECRET}" not found`,
            ],
          },
          {
            put: () => putSecret(kubeconfigWith(userWithCommand(marker()), parted())),
            words: [
              "This kubeconfig runs a command, so it was not added. Nothing was kept.",
              "Download it to read it.",
            ],
          },
          {
            put: () => putSecret(kubeconfigWith({ tokenFile: marker() }, parted())),
            words: ["This kubeconfig names a file, so it was not added. Nothing was kept."],
          },
          {
            put: () => putSecret(undefined),
            words: [`The Secret ${SECRET} holds no kubeconfig. Nothing was kept.`],
          },
        ];

        await step(async () => {
          const view = await onItsPage();

          expect(await accessWords(view, "freelens")).toBe(NOT_ADDED);
          expect(await accessWords(view, "kubeconfig")).toBe(`Secret ${SECRET}`);
          expect(await accessButtons(view)).toEqual(["add", "save"]);

          const dialog = await openAccess(frame, view, "add");

          await untilState(dialog, "ready");
          for (const [sent, { put, words }] of refusals.entries()) {
            put();
            await untilReads(since, sent);
            await confirm(dialog, "Add to Freelens");
            await untilRefused(dialog, words);
            await untilReads(since, sent + 1);
            expect(keptFiles(), words[0]).toEqual([]);
            expect(await listed(), words[0]).toBe(false);
          }
          expect(await notificationsOf(frame), "the notifications of what was refused").toEqual([]);
          await cancel(dialog);
          return [REVIEW];
        });
        expect(existsSync(marker()), "whether the command ran").toBe(false);
      },
      stepTimeout,
    );

    it(
      "D4: downloads the bytes of the Secret over a file that others could read, for its user alone; reads nothing when the dialog is closed; and says what a folder and a device refuse (scenario 2; P7, P14)",
      async () => {
        const { frame } = opened();
        const chosen = path.join(folder, `${ACCESS_CLUSTER}.kubeconfig`);
        const refused = path.join(readOnlyFolder(), "refused.kubeconfig");

        putSecret(withToken());
        // Longer than what takes its place, so that a file that was not cut would show.
        writeFileSync(chosen, "x".repeat(64 * 1024));
        chmodSync(chosen, 0o644);
        mkdirSync(readOnlyFolder());
        chmodSync(readOnlyFolder(), 0o500);

        await step(async () => {
          const since = log.mark();
          const view = await onItsPage();
          const dialog = await openAccess(frame, view, "save");

          await untilState(dialog, "ready");
          await expectWords(dialog, `Download the kubeconfig of ${ACCESS_CLUSTER}`, [
            `GET Secret ${ACTIONS_NAMESPACE}/${SECRET}`,
            "The file that you choose next, for you alone",
            "The kubeconfig is saved as it is, unchecked. It connects to the cluster from where the address in it can be reached.",
            ...ADMINISTRATOR,
          ]);

          const asked = await withSaveDialog("closed", async () => {
            await confirm(dialog, "Choose the file");
            // The state is `ready` before the press too: main says that its dialog was opened, below.
            await new Promise((resolve) => setTimeout(resolve, 1000));
            await untilState(dialog, "ready");
          });

          expect(asked, "the names suggested").toEqual([`${ACCESS_CLUSTER}.kubeconfig`]);
          expect(await notificationsOf(frame)).toEqual([]);
          await untilReads(since, 0);

          await withSaveDialog({ filePath: chosen }, async () => {
            await confirm(dialog, "Choose the file");
            await closed(dialog);
          });
          await told([
            ok(
              `The kubeconfig of ${ACCESS_CLUSTER} is in ${chosen}. It is an administrator credential: keep it to yourself.`,
            ),
          ]);
          await untilReads(since, 1);

          const value = cluster.kubectl([
            ...["get", "secret", SECRET, "--namespace", ACTIONS_NAMESPACE],
            ...["--output", "jsonpath={.data.value}"],
          ]);

          expect(
            readFileSync(chosen).equals(Buffer.from(value, "base64")),
            "whether the file has the bytes of the Secret, and no more",
          ).toBe(true);
          expect((statSync(chosen).mode & 0o777).toString(8)).toBe("600");
          return [REVIEW];
        });

        await step(async () => {
          const since = log.mark();
          const view = await onItsPage();
          const dialog = await openAccess(frame, view, "save");
          const refusals = [
            { file: refused, words: [`The file could not be written: EACCES. ${refused} Nothing was kept.`] },
            // It opens and takes nothing. Its mode is of its owner, so who is not root is stopped before anything changes.
            ...(process.platform === "linux"
              ? [
                  {
                    file: "/dev/full",
                    words: [
                      process.getuid?.() === 0
                        ? "The file could not be written: ENOSPC. /dev/full may hold a part of the credential: delete it."
                        : "The file could not be written: EPERM. /dev/full Nothing was kept.",
                    ],
                  },
                ]
              : []),
          ];

          await untilState(dialog, "ready");
          for (const [sent, { file, words }] of refusals.entries()) {
            await withSaveDialog({ filePath: file }, async () => {
              await confirm(dialog, "Choose the file");
              await untilRefused(dialog, words);
            });
            await untilReads(since, sent + 1);
          }
          expect(readdirSync(readOnlyFolder())).toEqual([]);
          await cancel(dialog);
          return [REVIEW];
        });
        expect(keptFiles(), "what a download leaves in the profile").toEqual([]);
      },
      stepTimeout,
    );

    it(
      "D1: adds the cluster from its page by the keyboard alone, with one review and one GET after the confirmation, keeps a kubeconfig of its own for its user alone, and Open shows that cluster (scenario 1; P1 to P3, P6, P9)",
      async () => {
        const { session, frame } = opened();
        const { keyboard } = session.window;
        const held = () => frame.evaluate(() => document.activeElement?.getAttribute("data-testid") ?? "");
        const since = log.mark();
        const { server } = parted();
        const tabTo = async (testId: string) => {
          for (let presses = 0; (await held()) !== testId; presses++) {
            if (presses === 200) throw new Error(`200 presses of Tab did not reach ${testId}`);
            await keyboard.press("Tab");
          }
        };

        putSecret(withToken());

        const view = await onItsPage();

        // The frame has the focus of the window from the title of the drawer; every step after it is a key.
        await frame.getByTestId("capi-cluster-details").locator(".drawer-title-text").click(viewTimeout);
        await step(async () => {
          const dialog = confirmationOf(frame);

          await tabTo(accessButtonId("add"));
          await keyboard.press("Enter");
          await dialog.waitFor(viewTimeout);
          await untilState(dialog, "ready");
          await expectWords(dialog, `Add the cluster ${ACCESS_CLUSTER} to Freelens`, [
            `GET Secret ${ACTIONS_NAMESPACE}/${SECRET}`,
            "A file in the data folder of Freelens, on this computer, for you alone",
            `${ACCESS_CLUSTER} appears in the catalog. Freelens connects to it when you open it, from this computer, at the address in its kubeconfig, expected ${endpoint}.`,
            "The docker provider gives an address that answers only on a computer with Docker Engine on Linux.",
            ...ADMINISTRATOR,
            `The file stays until you remove ${ACCESS_CLUSTER} from Freelens, also when this extension is turned off or uninstalled.`,
          ]);
          await untilReads(since, 0);
          await tabTo(ACTION_CONFIRM);
          await keyboard.press("Enter");
          await closed(dialog);
          await told([ok(ADDED)]);
          // The button Add left the section with the focus on it. It is read here: the end of the step closes the
          // notification with a click, which takes the focus from wherever it is.
          await untilAccess(view, "freelens", NOT_CONNECTED);
          await until("the first button of the section to have the focus", async () => {
            return (await held()) === accessButtonId("open");
          });
          return [REVIEW];
        });
        await untilReads(since, 1);

        const added = await entry();
        const copy = expectCopy({ token });

        expect(realpathSync(added.path)).toBe(realpathSync(copy));
        expect(added).toMatchObject({ name: ACCESS_CLUSTER, context: ACCESS_CLUSTER, status: "disconnected" });
        expect(added.labels).toEqual(
          labelsOfEntry(
            new URL(frame.url()).host.split(".")[0],
            { namespace: ACTIONS_NAMESPACE, cluster: ACCESS_CLUSTER, uid },
            server,
            "token",
          ),
        );
        await untilAccess(view, "freelens", NOT_CONNECTED);
        expect(await accessWords(view, "credential")).toBe(TOKEN);
        expect(await accessWords(view, "address")).toBe(
          `${added.labels["cluster-api/server"]}, from the kubeconfig: it is not the endpoint of the Cluster.`,
        );
        expect(await accessButtons(view)).toEqual(["open", "update", "remove", "save"]);

        await step(async () => {
          const workload = await openEntry(session, view, added);

          await until("the frame of the added cluster to have read the namespaces of the kind cluster", async () => {
            return (await namespacesIn(workload)).includes(ACTIONS_NAMESPACE);
          });
          await backToCluster(session, frame);
          await untilAccess(view, "freelens", "In Freelens, connected");
          return [];
        });
        await untilReads(since, 1);
      },
      stepTimeout,
    );

    it(
      "D1: from the node of the tree, Remove takes the connected cluster and its files away with no question about a permission, and Add brings it back (P1, P12)",
      async () => {
        const { frame } = opened();
        const since = log.mark();
        const view = await inTheTree();

        await step(async () => {
          const dialog = await openAccess(frame, view, "remove");

          await untilState(dialog, "ready");
          await expectWords(dialog, REMOVAL[0], REMOVAL.slice(1));
          await confirm(dialog, "Remove");
          await closed(dialog);
          await told([ok(REMOVED)]);
          return [];
        });
        await untilAccess(view, "freelens", NOT_ADDED);
        expect(await listed()).toBe(false);
        expect(keptFiles()).toEqual([]);
        await untilReads(since, 0);

        await step(async () => {
          const dialog = await openAccess(frame, view, "add");

          await untilState(dialog, "ready");
          await confirm(dialog, "Add to Freelens");
          await closed(dialog);
          await told([ok(ADDED)]);
          return [REVIEW];
        });
        await untilAccess(view, "freelens", NOT_CONNECTED);
        await entry();
        expectCopy({ token });
        await untilReads(since, 1);
      },
      stepTimeout,
    );

    it(
      "D2: warns of a certificate that ends in 20 days, and Update brings the credential of now in the same entry, which keeps its preference; the extension turned off and on takes the entry away and brings it back, and reads no Secret (scenarios 6 and 8; P6, P8, P10, P11, D5)",
      async () => {
        const { session, frame } = opened();
        const user = selfSignedUser(20);

        putSecret(kubeconfigWith(user, parted()));

        const view = await onItsPage();

        await update(view);
        expect((await entry()).labels["cluster-api/credential"]).toBe(certificateEnd(user["client-certificate-data"]));
        expectCopy(user);
        await until("the row Credential to say the end of the certificate", async () => {
          // The instant and its mark are two elements, with no space between their words.
          return /^Client certificate, ends .+ ?in (?:19|20)d/.test((await accessWords(view, "credential")) ?? "");
        });
        expect(
          await view.getByTestId("capi-details-access-certificates-left").getAttribute("data-tone"),
          "the tone of a certificate in its last 30 days",
        ).toBe("warning");

        await (await namespaceSettingsOf(session, await entry())).add(ACTIONS_NAMESPACE);
        await backToCluster(session, frame);

        try {
          putSecret(withToken());
          await update(view);
          expectCopy({ token });
          expect(await accessWords(view, "credential")).toBe(TOKEN);
          await step(async () => {
            const workload = await openEntry(session, view, await entry());

            await until("the frame of the updated cluster to have read its namespace", async () => {
              return (await namespacesIn(workload)).includes(ACTIONS_NAMESPACE);
            });
            return [];
          });
          expect(await (await namespaceSettingsOf(session, await entry())).read()).toEqual([ACTIONS_NAMESPACE]);

          const since = log.mark();
          const files = keptFiles();

          await setExtensionEnabled(session, extensionName, false);
          await until("the entry to leave the catalog with the extension", async () => !(await listed()));
          expect(keptFiles(), "the files of an extension that is off").toEqual(files);
          await setExtensionEnabled(session, extensionName, true);
          await until("the entry to come back with the extension", listed);
          expect((await entry()).status).toBe("disconnected");
          expectCopy({ token });
          expect(await (await namespaceSettingsOf(session, await entry())).read()).toEqual([ACTIONS_NAMESPACE]);
          await untilReads(since, 0);
        } finally {
          // The host keeps the preferences of an id for good, and a later run has the same one.
          if (await listed()) await (await namespaceSettingsOf(session, await entry())).empty();
          await backToCluster(session, frame);
          // The frame had the pages of the extension that was turned off.
          await reloadClusterFrame(session, frame);
        }
        await untilAccess(await onItsPage(), "freelens", NOT_CONNECTED);
        expect(await session.newErrors()).toEqual([]);
      },
      longTimeout,
    );

    it(
      "D6: after all of that, the token is in the copy alone: not in the log of the main process, nor in the console of the frames, nor in another file of the profile (P3)",
      async () => {
        const patterns = leakPatterns(signatureOf(token));
        const [, copy] = keptFiles();

        if (process.env.TEST_PLANT_KUBECONFIG) {
          const main = await openMainProcess();

          await main.evaluate(`console.log(${JSON.stringify(token)})`);
          main.close();
          await new Promise((resolve) => setTimeout(resolve, 1000));
        }

        const { holding, read, unread } = filesHolding(userData, patterns);
        const holds = (text: string) => patterns.some((pattern) => text.includes(pattern));
        const written = log.since(begun);

        console.log(
          `looked for the token in ${read} files of the profile, ${written.length} characters of the log of main and ${said.length} messages of the frames; ${unread.length} files or folders could not be read`,
        );
        // The copy is the control: the search finds the token where it is.
        expect(holding, "the files that hold the token").toEqual([copy]);
        // Without the level `debug` the log of main says too little to prove anything: `reads` fails in CI.
        reads(begun);
        expect(holds(written), "whether the log of main holds the token").toBe(false);
        expect(said.filter(holds).length, "the messages of the frames with the token").toBe(0);
      },
      stepTimeout,
    );

    it(
      "D5: once the Cluster is gone, the menu of the entry in the catalog has Settings, which opens, and Remove from Freelens, which takes the entry and its files away (scenario 7; P8, P12, P13)",
      async () => {
        const { session, frame } = opened();
        const { window } = session;
        const since = log.mark();
        const added = await entry();

        await openExtensionPage(frame, "clusters");
        deleteCluster();
        await step(async () => {
          const items = await openMenuOf(session, added);

          expect(items.filter((item) => item === "Settings").length, `Settings among ${items.join(", ")}`).toBe(1);
          await pressInMenu(session, "Settings");
          await until("the window to show the settings of the entry", async () => {
            return new URL(window.url()).pathname === `/entity/${added.id}/settings`;
          });
          expect(await (await shownNamespaceSettings(session)).read()).toEqual([]);

          const words = await removeInCatalog(session, added);

          for (const line of REMOVAL) expect(words).toContain(line);
          await expect
            .poll(() => notificationsOf(window.mainFrame()), { timeout: 10 * 1000, interval: 100 })
            .toContainEqual(ok(REMOVED));
          await closeNotifications(window.mainFrame());
          expect(keptFiles()).toEqual([]);
          await backToCluster(session, frame);
          return [];
        });
        await untilReads(since, 0);
      },
      stepTimeout,
    );
  });
}
