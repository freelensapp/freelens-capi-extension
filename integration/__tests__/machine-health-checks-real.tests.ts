/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The session of the health checks and of the drain rules on the real project (SPEC-0013, "With the real project",
// `machine-health-checks-real.tests.ts`), a session of the real tier, which the job of the real project of
// test-environment.yaml runs in Freelens dev on each release of the integration tests, and nothing else runs (SPEC-0004,
// P33). It opens the cluster of the real project, through the copy of the kubeconfig of the scripts that the profile of
// Freelens dev syncs, and compares the two pages with what kubectl, the tool of the project, reads through the scripts:
//
// 1. the MachineHealthChecks of the workload clusters in the list are those that kubectl prints, with their Clusters, the
//    healthy of their targets and whether they allow a remediation (`healthCheckDifferences` of `real-project-checks.ts`);
// 2. a MachineDrainRule that the session applies, `Skip`, with a selector of the workers of `freelens-capi-md`, counts the
//    Machines that kubectl finds with that selector, and its door opens the page of the Machines on them alone; the
//    project holds no other rule before it, and none after the case, which removes it, also when a check failed;
// 3. one worker of `freelens-capi-md` gets the pre-drain hook of the scripts, then the annotation
//    `cluster.x-k8s.io/remediate-machine`, as the capture of `remediation` gives them: the details of its check say that it
//    is unhealthy with `HasRemediateAnnotation`, then that its owner deletes it, which the hook holds; then the session
//    removes the hook, and the Machine goes, its replacement runs, and the check says that no target is unhealthy. When a
//    check fails once the annotation is sent, the end of the case still removes the hook and waits, within the same ten
//    minutes, until the workers run and the check counts every target healthy, so that the session leaves the real project
//    as it found it (`TEST_PLANT_FAILED_REMEDIATION` fails a check with the worker held at the hook, and the case logs that
//    wait). A worker that its owner did not delete by then loses the annotation. With no MachineHealthCheck for those
//    workers the case fails, saying so: it is never skipped;
// 4. the frame sent no request but a GET, to any group, but the one of the metrics of the host (`writesOfAnyGroup`), which
//    `TEST_PLANT_WRITE`, a label patched on a MachineHealthCheck from the frame, makes fail.
//
// The objects of the real project change as its controllers write them, so the comparisons of 1 and 2 read both sides
// again until they agree, five minutes at most. The hook makes the stage of 3 last until the session has read it: two
// minutes for each reading, three for the Machine to go once the hook is removed, and ten from the annotation for the
// replacement, as the session of the Machines measured them; this session logs the seconds from the annotation to each.
//
// It writes to the cluster of the real project alone, through the scripts, which check the target before every request:
// the rule of 2, which it removes; the hook and the annotation of 3 on the worker that its owner then deletes, which
// leaves a worker of a new name, with its infrastructure machine, its bootstrap object and its Node, and nothing else; and,
// planted, the label that its end removes. A run that is killed can leave the rule, the hook and the annotation, which the
// start of the next one removes, waiting for the workers to run (`undoWhatAKilledRunLeft`).
//
// The deletion of a container of the development provider and the creation of another change the network interfaces of the
// machine that runs the session, and the watches that Chromium aborts for it are left out of the errors from the
// annotation to the replacement, as in `machines-real.tests.ts`, each kept. It fails on any other error that either
// process logs.

import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { openRealProject } from "../../e2e/scripts/commands.mts";
import { PRE_DRAIN_HOOK } from "../../e2e/scripts/states.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  extensionPageAddress,
  installExtension,
  openKindCluster,
  recordRequests,
  selectNamespaces,
} from "./extension-helpers";
import {
  DRAIN_RULE_LIST,
  drainRuleRows,
  HEALTH_CHECK_LIST,
  healthCheckDetailsOf,
  healthCheckRows,
  MACHINES_DRAIN_RULE_CHIP,
  openDrainRulesPage,
  openHealthChecksPage,
} from "./health-checks-page";
import { rowsOfList } from "./list-page";
import { MACHINES_PAGE, machineRows } from "./machines-page";
import {
  checkOfWorkers,
  HEALTH_CHECK_PATH,
  healthCheckDifferences,
  printedHealthChecks,
  unhealthyChecks,
  unsettledCheck,
  unsettledWorkers,
} from "./real-project-checks";
import { requestLines } from "./request-checks";
import { writesOfAnyGroup } from "./tree-checks";
import { until } from "./tree-page";

import type { Frame } from "playwright";

import type { RealProjectSession } from "../../e2e/scripts/commands.mts";
import type { AppSession } from "./extension-helpers";
import type { PrintedHealthCheck } from "./real-project-checks";

const viewTimeout = { timeout: 60 * 1000 };
// The time within which the view and the tool agree on objects that the controllers still write.
const settleTimeout = { timeout: 5 * 60 * 1000, interval: 5 * 1000 };
// A reading of a step of the remediation, which the hook holds until the session has read it.
const stepTimeout = { timeout: 2 * 60 * 1000, interval: 1000 };
// The Machine gone once the hook is removed.
const GONE_MILLISECONDS = 3 * 60 * 1000;
// The replacement of the worker Running, and every target of the check healthy, from the annotation.
const REPLACEMENT_MILLISECONDS = 10 * 60 * 1000;

// The workload cluster with the two workers, in the namespace where `pnpm e2e:cluster:up` makes the workload clusters
// (TESTING.md, "The real project").
const NAMESPACE = "default";
const MD = "freelens-capi-md";

// The kinds that the scripts read and write, each at the version that the views read.
const GROUP = "cluster.x-k8s.io";
const MACHINE = "machines.v1beta2.cluster.x-k8s.io";
const HEALTH_CHECK = "machinehealthchecks.v1beta2.cluster.x-k8s.io";
const DRAIN_RULE = "machinedrainrules.v1beta2.cluster.x-k8s.io";
// The labels of the project that name the Cluster of a Machine and its MachineDeployment, and the annotation that asks for
// the remediation of a Machine.
const CLUSTER_NAME_LABEL = "cluster.x-k8s.io/cluster-name";
const DEPLOYMENT_NAME_LABEL = "cluster.x-k8s.io/deployment-name";
const WORKERS = `${CLUSTER_NAME_LABEL}=${MD},${DEPLOYMENT_NAME_LABEL}`;
const REMEDIATE_MACHINE = "cluster.x-k8s.io/remediate-machine";

// The rule of case 2, whose selector is that of `WORKERS`.
const RULE = "freelens-capi-session-skips-workers";
const RULE_OBJECT = {
  apiVersion: `${GROUP}/v1beta2`,
  kind: "MachineDrainRule",
  metadata: { name: RULE, namespace: NAMESPACE },
  spec: {
    drain: { behavior: "Skip" },
    machines: [
      {
        selector: {
          matchLabels: { [CLUSTER_NAME_LABEL]: MD },
          matchExpressions: [{ key: DEPLOYMENT_NAME_LABEL, operator: "Exists" }],
        },
      },
    ],
  },
};

// The label that the planted write gives a MachineHealthCheck from the frame.
const PLANTED_LABEL = "freelens-capi-planted";

const wordsOf = (error: unknown) => (error instanceof Error ? error.message : String(error));

// The real project through the scripts; outside CI the session skips with a warning when it is not up, in CI it fails
// instead.
async function open(): Promise<RealProjectSession | undefined> {
  try {
    return await openRealProject();
  } catch (error) {
    if (process.env.CI) throw error;
    console.warn(
      `Skipping the session of the real project: it cannot be reached through the scripts: ${wordsOf(error)}`,
    );
    return undefined;
  }
}

const project = (await appReady({ cluster: false })) ? await open() : undefined;

describe.skipIf(project === undefined)(
  "the health checks and the drain rules of the real project, against kubectl",
  () => {
    const real = project as RealProjectSession;
    let session: AppSession | undefined;
    let frame: Frame | undefined;
    let recorder: ReturnType<typeof recordRequests> | undefined;
    // The writes of the session that its end undoes, also when a check failed, by what each is.
    const pending = new Map<string, () => void>();

    function opened(): { session: AppSession; frame: Frame } {
      if (!session || !frame) throw new Error("The cluster of the real project is not open");
      return { session, frame };
    }

    // A jsonpath of kubectl on the namespace of the workload clusters, through the scripts: the fields that it names alone.
    function jsonpath(args: readonly string[], path: string): string {
      return real.kubectl([...args, "--namespace", NAMESPACE, "--output", `jsonpath=${path}`]);
    }

    // The MachineHealthChecks that kubectl prints in the namespace of the workload clusters.
    const checks = (): PrintedHealthCheck[] => printedHealthChecks(jsonpath(["get", HEALTH_CHECK], HEALTH_CHECK_PATH));

    // The workers of the MachineDeployment of `freelens-capi-md`, by their names, with their phases and whether they are
    // deleting, as kubectl finds them with the selector of the rule.
    function workers(): { name: string; phase: string; deleting: boolean }[] {
      return jsonpath(
        ["get", MACHINE, "--selector", WORKERS],
        '{range .items[*]}{.metadata.name}{"|"}{.status.phase}{"|"}{.metadata.deletionTimestamp}{"\\n"}{end}',
      )
        .split("\n")
        .filter((line) => line.trim() !== "")
        .map((line) => line.split("|"))
        .map(([name, phase, deletion]) => ({ name, phase, deleting: deletion !== "" }));
    }

    // The names of the drain rules of every namespace of the cluster.
    function rules(): string[] {
      return real
        .kubectl(["get", DRAIN_RULE, "--all-namespaces", "--output", "name"])
        .split("\n")
        .filter((line) => line.trim() !== "");
    }

    function removeRule() {
      real.kubectl(["delete", DRAIN_RULE, RULE, "--namespace", NAMESPACE, "--ignore-not-found"]);
    }

    // A merge patch of the annotations of a Machine through the scripts, a value of null removing its key.
    function annotate(name: string, annotations: Record<string, string | null>) {
      real.kubectl([
        ...["patch", MACHINE, name, "--namespace", NAMESPACE, "--type", "merge"],
        ...["--patch", JSON.stringify({ metadata: { annotations } })],
      ]);
    }

    // Whether a Machine is still there, through the scripts.
    function exists(name: string): boolean {
      return (
        real
          .kubectl(["get", MACHINE, name, "--namespace", NAMESPACE, "--ignore-not-found", "--output", "name"])
          .trim() !== ""
      );
    }

    // What a run that was killed left: its rule, and the hook and the annotation of the remediation on a worker, which a
    // merge patch of null takes off one that has them and which changes nothing on another. A worker that its owner was
    // deleting then goes, and the session waits for its replacement, so that its cases find the project at rest; the
    // cases themselves say what is not.
    async function undoWhatAKilledRunLeft() {
      removeRule();
      for (const { name } of workers()) {
        if (exists(name)) annotate(name, { [PRE_DRAIN_HOOK]: null, [REMEDIATE_MACHINE]: null });
      }

      const read = () => [...unsettledWorkers(workers()), ...unhealthyChecks(checks(), MD)];
      const deadline = Date.now() + REPLACEMENT_MILLISECONDS;
      let left = read();

      if (left.length === 0) return;
      console.log(`${MD} is not at rest before the session, which waits for it: ${left.join("; ")}`);
      // A loop, since `expect.poll` runs in a case alone.
      while (left.length > 0 && Date.now() < deadline) {
        await new Promise((resolve) => setTimeout(resolve, 5000));
        left = read();
      }
      if (left.length > 0) {
        console.error(`${MD} was not at rest within ${REPLACEMENT_MILLISECONDS / 1000} s: ${left.join("; ")}`);
      }
    }

    beforeAll(
      async () => {
        await undoWhatAKilledRunLeft();
        session = await connectApp();
        // Every request of the renderer from the start of the session, those of the frame of the cluster included, for the
        // check of 4.
        recorder = recordRequests(session.window);
        await installExtension(session);
        frame = await openKindCluster(session);
        await selectNamespaces(frame, [NAMESPACE]);
      },
      // The start of the app and, after a run that was killed alone, the wait for the workers.
      300 * 1000 + REPLACEMENT_MILLISECONDS,
    );

    afterAll(async () => {
      const failures: unknown[] = [];
      const attempt = async <T>(step: () => T | Promise<T>, otherwise: T): Promise<T> => {
        try {
          return await step();
        } catch (error) {
          failures.push(error);
          return otherwise;
        }
      };
      // The errors stop being collected before the cluster is disconnected: what the app logs while it disconnects says
      // nothing about the extension.
      const errors = await attempt(async () => (await session?.stopCollecting()) ?? [], [] as string[]);

      recorder?.stop();
      // The writes that a case could not undo, each tried whatever the others did.
      for (const [what, undo] of pending) {
        console.log(`the end of the session undoes ${what}`);
        await attempt(undo, undefined);
      }
      if (session) {
        const app = session;

        await attempt(() => disconnectKindCluster(app), undefined);
        await attempt(() => app.close(), undefined);
      }
      await attempt(() => real.close(), undefined);

      const failed = [
        ...(errors.length === 0 ? [] : [`The app logged errors:\n${errors.join("\n")}`]),
        ...failures.map((failure) => `The end of the session failed: ${wordsOf(failure)}`),
      ];

      if (failed.length > 0) {
        throw new Error(`${failed.length} checks at the end of the session failed:\n\n${failed.join("\n\n")}`);
      }
    }, 240 * 1000);

    it(
      "lists the MachineHealthChecks that kubectl prints, with their Clusters, the healthy of their targets and whether they allow a remediation (1)",
      async () => {
        // The view and the tool, each read again until they agree: what differs, empty once they do.
        await expect
          .poll(async () => {
            const printed = checks();
            const rows = await healthCheckRows(await openHealthChecksPage(opened().frame));

            return healthCheckDifferences(
              printed,
              rows.filter((row) => row.namespace === NAMESPACE),
            );
          }, settleTimeout)
          .toEqual([]);
        console.log(
          `kubectl prints ${checks()
            .map(({ name, healthy, expected }) => `${name} ${healthy} of ${expected}`)
            .join(", ")}`,
        );
        expect(await opened().session.errors()).toEqual([]);
      },
      // The poll, five minutes at most, and its last reading.
      7 * 60 * 1000,
    );

    it(
      "counts the Machines that a drain rule applies to as kubectl finds them with its selector, and lists them alone behind its door (2)",
      async () => {
        const { frame } = opened();
        const address = `${NAMESPACE}/${RULE}`;

        expect(rules(), "the drain rules of the real project before the case").toEqual([]);
        pending.set(`the drain rule ${RULE}`, removeRule);
        try {
          real.apply(JSON.stringify(RULE_OBJECT));
          await expect
            .poll(async () => {
              const own = workers().length;
              const rows = await drainRuleRows(await openDrainRulesPage(frame));

              return {
                own: own > 0,
                rows: rows.map((row) => [row.name, row.behavior, row.machines === `${own} Machines`]),
              };
            }, settleTimeout)
            .toEqual({ own: true, rows: [[RULE, "Skip", true]] });

          const [row] = await drainRuleRows(frame.getByTestId(`${DRAIN_RULE_LIST.pageTestId}-page`));

          expect(row.opens).toBe(`drain-rule:${address}`);
          await frame.locator(`button[data-capi-opens="drain-rule:${address}"]`).click();
          await frame.getByTestId(MACHINES_DRAIN_RULE_CHIP).waitFor(viewTimeout);

          const url = new URL(frame.url());

          expect([url.pathname, url.searchParams.get("drain-rule")]).toEqual([
            extensionPageAddress(MACHINES_PAGE),
            address,
          ]);
          await expect
            .poll(async () => {
              const shown = (await machineRows(frame.getByTestId("capi-machines-page"))).map(({ name }) => name).sort();
              const own = workers()
                .map(({ name }) => name)
                .sort();

              return shown.join(", ") === own.join(", ")
                ? "the workers alone"
                : `${shown.join(", ")}, not ${own.join(", ")}`;
            }, settleTimeout)
            .toBe("the workers alone");
        } finally {
          removeRule();
          pending.delete(`the drain rule ${RULE}`);
        }
        expect(rules(), "the drain rules of the real project after the case").toEqual([]);

        const page = await openDrainRulesPage(frame);

        await until(
          "the list of the drain rules to hold none",
          async () => (await rowsOfList(page, DRAIN_RULE_LIST).count()) === 0,
        );
        expect(await opened().session.errors()).toEqual([]);
      },
      // The two polls, five minutes at most each, and the end.
      12 * 60 * 1000,
    );

    it(
      "says of a worker of freelens-capi-md that is asked to be remediated that it is unhealthy, then that its owner deletes it, held at the pre-drain hook, then that no target is unhealthy, its replacement counted (3)",
      async () => {
        const { frame, session: app } = opened();
        const running = workers();

        expect(
          running.map(({ phase, deleting }) => [phase, deleting]),
          `the workers of ${MD} before the case`,
        ).toEqual([
          ["Running", false],
          ["Running", false],
        ]);
        expect(rules(), "the drain rules of the real project before the case").toEqual([]);

        const names = running.map(({ name }) => name).sort();
        const before = checkOfWorkers(checks(), MD, names);
        const [remediated] = names;

        expect(before.healthy, `the healthy targets of ${before.name} before the case`).toBe(before.expected);

        const removeHook = () => {
          if (exists(remediated)) annotate(remediated, { [PRE_DRAIN_HOOK]: null });
        };
        // The annotation taken back from a Machine that its owner does not delete: the check gives its verdict at each pass
        // as long as it is there (cluster-api-v1.15.1:core/reconcilers/machinehealthcheck/machinehealthcheck_targets.go:84),
        // so the owner could replace the worker during a session after this one.
        const removeMark = () => {
          if (workers().some(({ name, deleting }) => name === remediated && !deleting)) {
            annotate(remediated, { [REMEDIATE_MACHINE]: null });
          }
        };
        // What is not yet as before, through the scripts alone.
        const unsettled = (): string[] => {
          const now = workers().filter(({ name }) => name !== remediated);

          return [
            ...(exists(remediated) ? [`${remediated} is still there`] : []),
            ...(now.length === running.length
              ? []
              : [`${MD} has ${now.length} workers besides ${remediated}, not ${running.length}`]),
            ...unsettledWorkers(now),
            ...unsettledCheck(
              before,
              checks().find(({ name }) => name === before.name),
              remediated,
            ),
          ];
        };
        let network: { end: () => void; leftOut: () => number } | undefined;
        let askedAt: number | undefined;
        let settled = false;

        pending.set(`the hook of ${remediated}`, removeHook);
        try {
          annotate(remediated, { [PRE_DRAIN_HOOK]: "" });

          // The details of the check open on its healthy targets, which they follow through the watches of the page.
          await openHealthChecksPage(frame, { details: `${NAMESPACE}/${before.name}` });

          const view = await healthCheckDetailsOf(frame, HEALTH_CHECK_LIST, before.name);
          const text = async (testId: string) =>
            (await view.getByTestId(testId).allTextContents()).join(" ").replace(/\s+/g, " ").trim();
          const line = async () => {
            const unhealthy = await view.getByTestId("capi-machine-health-check-unhealthy-target").allTextContents();

            return unhealthy.find((each) => each.includes(remediated)) ?? `no line of ${remediated}`;
          };

          await expect
            .poll(() => text("capi-machine-health-check-none-unhealthy"), viewTimeout)
            .toBe("No target is unhealthy.");

          const leftOutBefore = app.networkChangesLeftOut().length;

          network = {
            end: app.expectNetworkChange(new URL(frame.url()).host),
            leftOut: () => app.networkChangesLeftOut().length - leftOutBefore,
          };

          // Taken before the call, which can fail once the server took the annotation: the end of the case then waits too.
          const sentAt = Date.now();
          const measured = (what: string) =>
            console.log(`measured: ${what} ${((Date.now() - sentAt) / 1000).toFixed(1)} s after the annotation`);

          askedAt = sentAt;
          pending.set(`the annotation of ${remediated} that asks for its remediation`, removeMark);
          annotate(remediated, { [REMEDIATE_MACHINE]: "" });
          await expect.poll(line, stepTimeout).toContain("HasRemediateAnnotation");
          measured(`${remediated} unhealthy in the details of ${before.name}`);

          // Its owner, the MachineSet, deletes it, and the hook of the scripts holds the deletion before the drain.
          await expect.poll(line, stepTimeout).toMatch(/HasRemediateAnnotation.*MachineDeleting/s);
          measured(`${remediated} deleted by its owner in the details of ${before.name}`);
          expect(workers().find(({ name }) => name === remediated)?.deleting, "the worker held at the hook").toBe(true);
          // TEST_PLANT_FAILED_REMEDIATION: a check that fails with the worker held at its hook, after which the end of the
          // case removes the hook and waits for the replacement.
          if (process.env.TEST_PLANT_FAILED_REMEDIATION) {
            throw new Error(`Planted: a check failed with ${remediated} held at its pre-drain hook`);
          }

          removeHook();
          await expect.poll(() => exists(remediated), { timeout: GONE_MILLISECONDS, interval: 2000 }).toBe(false);
          measured(`${remediated} gone`);
          pending.delete(`the hook of ${remediated}`);
          pending.delete(`the annotation of ${remediated} that asks for its remediation`);

          await expect
            .poll(unsettled, {
              timeout: Math.max(sentAt + REPLACEMENT_MILLISECONDS - Date.now(), 1000),
              interval: 5000,
            })
            .toEqual([]);
          measured(`the replacement of ${remediated} Running, and every target of ${before.name} healthy,`);
          settled = true;
          network.end();

          // The view after the window, when no error is left out any more: the check with its new target, as its row.
          await openHealthChecksPage(frame, { details: `${NAMESPACE}/${before.name}` });
          await healthCheckDetailsOf(frame, HEALTH_CHECK_LIST, before.name);
          await expect
            .poll(() => text("capi-machine-health-check-none-unhealthy"), viewTimeout)
            .toBe("No target is unhealthy.");
          await expect
            .poll(async () => {
              const rows = await healthCheckRows(await openHealthChecksPage(frame));

              return healthCheckDifferences(
                checks(),
                rows.filter((row) => row.namespace === NAMESPACE),
              );
            }, stepTimeout)
            .toEqual([]);
          expect(await app.errors()).toEqual([]);
        } finally {
          // The hook removed if the Machine is still there, also when a check failed, so that the controllers end its
          // deletion; the end of the session tries again when this fails.
          let hookRemoved = false;

          try {
            removeHook();
            pending.delete(`the hook of ${remediated}`);
            hookRemoved = true;
          } catch (error) {
            console.error(
              `The hook of ${remediated} could not be removed at the end of the case, which the end of the session tries again: ${wordsOf(error)}`,
            );
          }
          // A check failed after the annotation was sent: the owner still replaces the worker. The case waits within what is
          // left of the ten minutes, says what it found, and the failure of the check stays the failure of the case. A
          // worker that its owner did not delete by then loses the annotation, here or at the end of the session.
          if (askedAt !== undefined && !settled && hookRemoved) {
            const sentAt = askedAt;
            let last: string[] = ["never read"];

            try {
              await expect
                .poll(
                  () => {
                    last = unsettled();
                    return last;
                  },
                  { timeout: Math.max(sentAt + REPLACEMENT_MILLISECONDS - Date.now(), 1000), interval: 5000 },
                )
                .toEqual([]);
              console.log(
                `measured: after a failed check, the workers of ${MD} Running and ${before.name} as before ${((Date.now() - sentAt) / 1000).toFixed(1)} s after the annotation`,
              );
            } catch {
              console.error(
                `After a failed check, ${MD} was not as before within ${REPLACEMENT_MILLISECONDS / 1000} s of the annotation: ${last.join("; ")}`,
              );
            }
            try {
              removeMark();
              pending.delete(`the annotation of ${remediated} that asks for its remediation`);
            } catch (error) {
              console.error(
                `The annotation of ${remediated} could not be taken back at the end of the case, which the end of the session tries again: ${wordsOf(error)}`,
              );
            }
          }
          if (network) {
            network.end();
            console.log(
              `measured: ${network.leftOut()} watches of the frame that a change of the network of the machine aborted, left out of the errors from the annotation to the replacement`,
            );
          }
        }
      },
      15 * 60 * 1000,
    );

    it.runIf(process.env.TEST_PLANT_WRITE)(
      "plants a write from the frame of the cluster, a label on a MachineHealthCheck, which the check of 4 sees",
      async () => {
        const [{ name }] = checks();

        pending.set(`the planted label of ${name}`, () => {
          real.kubectl([
            ...["patch", HEALTH_CHECK, name, "--namespace", NAMESPACE, "--type", "merge"],
            ...["--patch", JSON.stringify({ metadata: { labels: { [PLANTED_LABEL]: null } } })],
          ]);
        });
        await opened().frame.evaluate(
          async ({ namespace, name, label, group }) => {
            const api = globalThis.FreelensExtensionApi.Renderer?.K8sApi.apiManager.getApi(
              (item) => item.kind === "MachineHealthCheck" && item.apiVersionWithGroup === `${group}/v1beta2`,
            );

            if (!api) throw new Error("The host registered no API of the MachineHealthChecks at v1beta2");
            await api.patch({ name, namespace }, { metadata: { labels: { [label]: "write" } } }, "merge");
          },
          { namespace: NAMESPACE, name, label: PLANTED_LABEL, group: GROUP },
        );
      },
    );

    it("sends no request but a GET from the frames, to any group, but the one of the metrics of the host (4; Safety)", () => {
      const requests = recorder?.requests() ?? [];
      const writes = writesOfAnyGroup(requests);

      console.log(`the check of Safety read ${requests.length} requests`);
      expect(requests.length, "the requests recorded from the start of the session").toBeGreaterThan(0);
      expect(writes.length === 0 ? "" : `The frames sent requests other than a GET:\n${requestLines(writes)}`).toBe("");
    });
  },
);
