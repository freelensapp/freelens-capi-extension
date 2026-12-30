/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The readers of the section Topology of the details of a Cluster (SPEC-0012, P11, P12), shared by the session of the
// ClusterClasses and by that of the real tier. Its name does not match `*.tests.ts`, so Vitest does not collect it as a
// session.

import { extensionPageAddress, navigateCluster } from "./extension-helpers";
import { titleOf, until } from "./tree-page";

import type { Frame, Locator } from "playwright";

/** The section Topology of the details of a Cluster. */
export const TOPOLOGY_SECTION = "capi-details-section-topology";

/** A part of a topology as the table Parts shows it. */
export interface ReadTopologyPart {
  // The kind of the part, "Control plane" when the Cluster names none yet, and the name of its object or of its entry.
  readonly kind: string;
  readonly name: string;
  // "pinned at <version>", for a control plane that the topology keeps at a version (P11).
  readonly pinned?: string;
  readonly className: string;
  readonly replicas: string;
  readonly versions: string;
  // Undefined while no upgrade is on, when the table has no such column.
  readonly stage?: string;
  readonly health?: string;
  readonly activities: readonly string[];
  // The words of the annotations of its entry; "held by <entry>"; and "overrides: <names>".
  readonly marks: readonly string[];
  readonly heldBy?: string;
  readonly overrides?: string;
}

/** The section Topology as a session reads it, each row absent from the section undefined. */
export interface ReadTopology {
  // The class as its button writes it, `<namespace>/<name>` when it is of another namespace, the word of its health, each
  // cause for which it is stale without the time since then, and why the view shows no health.
  readonly className: string;
  readonly classHealth?: string;
  readonly classStale?: string;
  readonly classUnread?: string;
  // Yes, No or Unknown with the reason, without the time since then, and the lines of the message.
  readonly reconciled: string;
  readonly message: readonly string[];
  readonly versionAsked: string;
  readonly allowed?: string;
  // The rows of an upgrade that is on; `upgrade` is the word of the mark, with its state after it when it has one, as
  // "Upgrading Blocked", or the words that none is reported.
  readonly upgrade?: string;
  readonly controlPlanePlan?: string;
  readonly workersPlan?: string;
  readonly step?: string;
  readonly concurrency?: string;
  readonly parts: readonly ReadTopologyPart[];
  readonly variables?: string;
  readonly unset?: string;
  readonly hooks?: string;
}

/** The drawer of the details of a Cluster over its page, titled "Cluster: <name>". */
export const CLUSTER_DRAWER = "capi-cluster-details";

/**
 * Waits until the drawer of the page of the Clusters shows the Cluster of a name, its Status section drawn and no
 * spinner, and gives the view of its details. When the drawer does not show it, the failure gives what the frame shows.
 */
export async function clusterDetailsOf(frame: Frame, name: string): Promise<Locator> {
  const drawer = frame.getByTestId(CLUSTER_DRAWER);
  const view = drawer.getByTestId(`${CLUSTER_DRAWER}-view`);

  await until(
    `the details of the Cluster ${name}, titled "Cluster: ${name}"`,
    async () => (await titleOf(drawer)) === `Cluster: ${name}`,
    undefined,
    async () => {
      const open = (await drawer.count()) > 0;
      const text = await (open ? drawer : frame.locator("body")).innerText();

      return `${open ? "the drawer" : "no drawer"}, ${new URL(frame.url()).pathname}, ${text.replaceAll(/\s+/g, " ").slice(0, 600)}`;
    },
  );
  await until(
    `the details of the Cluster ${name} to show their Status and no spinner`,
    async () =>
      (await view.getByTestId("capi-details-section-status").count()) > 0 &&
      (await view.locator(".Spinner").count()) === 0,
  );
  return view;
}

/**
 * Opens the details of a Cluster on the page of the Clusters by their address and gives their view once they show the
 * Cluster of that name, its Status section and no spinner.
 */
export async function openClusterDetails(frame: Frame, namespace: string, name: string): Promise<Locator> {
  await navigateCluster(
    frame,
    `${extensionPageAddress("clusters")}?${new URLSearchParams({ details: `${namespace}/${name}` })}`,
  );
  return clusterDetailsOf(frame, name);
}

/**
 * The section Topology of the details of a Cluster that a view shows, or undefined when they have none, read in one
 * evaluation from the elements that hold each word. Its times since an instant move with the clock, so no row holds them.
 */
export async function readTopology(view: Locator): Promise<ReadTopology | undefined> {
  const [read] = await view.getByTestId(TOPOLOGY_SECTION).evaluateAll((sections) =>
    sections.map((section) => {
      const all = (root: ParentNode, testId: string) => [
        ...root.querySelectorAll<HTMLElement>(`[data-testid="${testId}"]`),
      ];
      const one = (root: ParentNode, testId: string) => all(root, testId)[0];
      const words = (element: Element | undefined | null) => {
        const copy = element?.cloneNode(true) as Element | undefined;

        for (const since of copy?.querySelectorAll('[data-testid="capi-details-since"]') ?? []) since.remove();
        return (copy?.textContent ?? "").replace(/\s+/g, " ").trim();
      };
      // The words of an element that the section may not have.
      const wordsOf = (root: ParentNode, testId: string) => {
        const found = one(root, testId);

        return found === undefined ? undefined : words(found);
      };
      const value = (testId: string) => one(section, testId)?.querySelector(".value");
      const row = (testId: string) => (one(section, testId) === undefined ? undefined : words(value(testId)));
      const joined = (found: readonly string[]) => (found.length === 0 ? undefined : found.join("; "));

      const reconciled = value("capi-details-topology-reconciled")?.cloneNode(true) as Element | undefined;
      const message = reconciled === undefined ? [] : all(reconciled, "capi-details-line").map(words);

      for (const line of reconciled === undefined ? [] : all(reconciled, "capi-details-line")) line.remove();

      const upgrade = one(section, "capi-details-topology-upgrade-mark");
      const names = value("capi-details-variables")?.firstElementChild;
      const unset = wordsOf(section, "capi-details-topology-unset");

      return {
        className: words(one(section, "capi-details-class")?.querySelector("button")),
        classHealth:
          one(section, "capi-details-topology-class-health")?.dataset.word ??
          wordsOf(section, "capi-details-topology-class-health"),
        classStale: joined(all(section, "capi-details-topology-class-stale").map(words)),
        classUnread: wordsOf(section, "capi-details-topology-class-unread"),
        reconciled: words(reconciled),
        message,
        versionAsked: wordsOf(section, "capi-details-topology-version-asked") ?? "",
        allowed: wordsOf(section, "capi-details-topology-allowed"),
        upgrade:
          upgrade === undefined
            ? row("capi-details-topology-upgrade")
            : [upgrade.dataset.word ?? "", upgrade.dataset.state ?? ""].filter((word) => word !== "").join(" "),
        controlPlanePlan: wordsOf(section, "capi-details-topology-plan-control-plane"),
        workersPlan: wordsOf(section, "capi-details-topology-plan-workers"),
        step: row("capi-details-topology-step"),
        concurrency: row("capi-details-topology-concurrency"),
        parts: all(section, "capi-details-topology-part").map((part) => ({
          kind: wordsOf(part, "capi-details-topology-part-kind") ?? "",
          name: wordsOf(part, "capi-details-topology-part-name") ?? "",
          pinned: wordsOf(part, "capi-details-topology-part-pinned"),
          className: wordsOf(part, "capi-details-topology-part-class") ?? "",
          replicas: wordsOf(part, "capi-details-topology-part-replicas") ?? "",
          versions: wordsOf(part, "capi-details-topology-part-versions") ?? "",
          stage: wordsOf(part, "capi-details-topology-part-stage"),
          health:
            one(part, "capi-details-topology-part-health")?.dataset.word ??
            wordsOf(part, "capi-details-topology-part-no-state"),
          activities: all(part, "capi-details-topology-part-activity").map((mark) =>
            [mark.dataset.word ?? "", mark.dataset.state ?? ""].filter((word) => word !== "").join(" "),
          ),
          marks: all(part, "capi-details-topology-part-mark").map(words),
          heldBy: wordsOf(part, "capi-details-topology-part-held"),
          overrides: wordsOf(part, "capi-details-topology-part-overrides"),
        })),
        variables:
          unset !== undefined && names?.querySelector('[data-testid="capi-details-topology-unset"]') !== null
            ? undefined
            : names === undefined || names === null
              ? undefined
              : words(names),
        unset,
        hooks: row("capi-details-hooks"),
      };
    }),
  );

  return read;
}
