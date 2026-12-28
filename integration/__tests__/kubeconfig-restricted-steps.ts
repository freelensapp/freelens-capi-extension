/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The step of the restricted session on the kubeconfig of a workload cluster (SPEC-0022, scenario 3, P15; the first part
// of D6), which `clusters-restricted.tests.ts` calls in one line: an identity that reads the Clusters and no Secret. It
// comes after case 13, whose end leaves the frame loaded again, in `default`, with every kind of the views granted and the
// read of the providers refused, whose refusals the session leaves out for its whole length; and it leaves the same behind
// it. Its name does not match `*.tests.ts`, so Vitest does not collect it as a session.

import { expect, it } from "vitest";
import { namedWrites } from "./actions-objects";
import { ACTION_CONFIRM, cancel, notificationsOf, untilState } from "./actions-page";
import { openClusterDetails } from "./cluster-topology-page";
import { recordRequests, reloadClusterFrame, selectNamespaces, untilQuiet } from "./extension-helpers";
import { secretOf, secretReviewOf } from "./kubeconfig-objects";
import { accessButtons, accessWords, entriesOf, openAccess } from "./kubeconfig-page";
import { MainLog } from "./main-process";
import { requestsBetween, secretRequests } from "./request-checks";

import type { Frame, Locator } from "playwright";

import type { AppSession } from "./extension-helpers";

/** What the step takes of the session that calls it. */
export interface RestrictedKubeconfigSession {
  readonly opened: () => { readonly session: AppSession; readonly frame: Frame };
  /** The page of the Clusters, with its list. */
  readonly openPage: () => Promise<Locator>;
  /** Closes the details over that page. */
  readonly closeDetails: (details: Locator) => Promise<void>;
  /** The page in `default`, which holds no Cluster. */
  readonly settle: (page: Locator) => Promise<void>;
  /** The Cluster of healthy, which the identity may read. */
  readonly namespace: string;
  readonly name: string;
}

export function kubeconfigRestrictedSteps({
  opened,
  openPage,
  closeDetails,
  settle,
  namespace,
  name,
}: RestrictedKubeconfigSession): void {
  it(
    "SPEC-0022, D6: an identity that reads the Clusters and no Secret: the section Access is whole, the confirmations of Add and of Download name the missing permission and stay off, each asks for it once, and nobody requests the Secret (scenario 3; P3, P15)",
    async () => {
      const { session, frame } = opened();
      const log = new MainLog();
      const begun = log.mark();
      const recorder = recordRequests(session.window);
      const secret = secretOf(name);

      try {
        const page = await openPage();

        await selectNamespaces(frame, [namespace]);

        const view = await openClusterDetails(frame, namespace, name);

        for (const act of ["add", "save"] as const) {
          const since = Date.now();
          const dialog = await openAccess(frame, view, act);

          expect(await untilState(dialog, "not-allowed"), act).toBe(
            `Your account may not get the Secret ${secret} in the namespace ${namespace}.`,
          );
          expect(await dialog.getByTestId(ACTION_CONFIRM).isEnabled(), `the button of ${act}`).toBe(false);
          await cancel(dialog);
          await untilQuiet(recorder, since);
          expect(namedWrites(requestsBetween(recorder.requests(), since)), act).toEqual([
            secretReviewOf(namespace, name),
          ]);
        }
        expect(await accessWords(view, "freelens")).toBe("Not added from here");
        expect(await accessWords(view, "kubeconfig")).toBe(`Secret ${secret}`);
        expect(await accessButtons(view)).toEqual(["add", "save"]);
        expect(await notificationsOf(frame)).toEqual([]);
        expect(secretRequests(recorder.requests()), "the requests of the frame for a Secret").toEqual([]);
        // `undefined` outside CI alone, where the log can be without its requests.
        expect([0, undefined], "the requests of main for the Secret").toContain(
          log.secretRequests(begun, namespace, secret),
        );
        expect(
          (await entriesOf(session)).filter(({ labels }) => labels["cluster-api/cluster"] === name),
          "the entries of the Cluster",
        ).toEqual([]);

        await closeDetails(frame.getByTestId("capi-cluster-details"));
        await settle(page);
        await reloadClusterFrame(session, frame);
        expect(await session.newErrors()).toEqual([]);
      } finally {
        recorder.stop();
      }
    },
    180 * 1000,
  );
}
