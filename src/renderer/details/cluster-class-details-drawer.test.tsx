// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { classSourceOf, hostObjects } from "../../../test/view-sources";
import { parseDetailsAddress } from "../../common/views/details-address";
import { closeAction, openedAction } from "../writes/action-state";
import { ClusterClassDetailsDrawer } from "./cluster-class-details-drawer";
import * as CreateForm from "./create-cluster-form";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type * as ClusterClassStatus from "../../common/status/cluster-class";
import type { ClassAcceptance } from "../../common/status/cluster-class";

// "Create Cluster" on the title of the details of a ClusterClass (SPEC-0024, P1, "Where it is"; SPEC-0018, G11). What
// the drawer shows, and its states, are the cases of `cluster-class-details.test.tsx` and of the page.

// The rule of the status model has cases of its own.
const acceptance = vi.hoisted(() => ({ now: { accepts: true } as unknown }));

vi.mock("../../common/status/cluster-class", async (importOriginal) => ({
  ...(await importOriginal<typeof ClusterClassStatus>()),
  acceptsClusters: () => {
    if (acceptance.now instanceof Error) throw acceptance.now;
    return acceptance.now;
  },
}));

const DRAWER = "capi-cluster-class-details";
const SPACE = "freelens-capi-topology-states";
const NAME = "topology-full";

function show(value = `${SPACE}/${NAME}`, change: (metadata: Record<string, unknown>) => void = () => undefined) {
  const objects = structuredClone(fixtureSet("topology-states")) as unknown as {
    kind: string;
    metadata: Record<string, unknown>;
  }[];

  for (const { kind, metadata } of objects) if (kind === "ClusterClass" && metadata.name === NAME) change(metadata);

  const viewHost = viewHostOfMocks();

  render(
    <ClusterClassDetailsDrawer
      address={parseDetailsAddress(value)}
      page={classSourceOf(hostObjects(objects as unknown as KubeObject[]))}
      host={viewHost}
      close={() => undefined}
      focusName={() => undefined}
    />,
  );
  return viewHost;
}

const button = () => within(screen.getByTestId(DRAWER)).queryByTestId(CreateForm.CREATION_IDS.classButton);
const why = () => document.getElementById(button()?.getAttribute("aria-describedby") ?? "")?.textContent;

beforeEach(() => {
  host.reset();
  acceptance.now = { accepts: true } satisfies ClassAcceptance;
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  act(() => closeAction());
  vi.useRealTimers();
});

describe("Create Cluster in the details of a ClusterClass (SPEC-0024, P1)", () => {
  it("opens the form with the class and its namespace, whose Cluster opens on the page of the Clusters", () => {
    const start = vi.spyOn(CreateForm, "createClusterAction");
    const viewHost = show();

    expect(button()?.textContent).toBe("Create Cluster");
    expect(why()).toBeUndefined();
    fireEvent.click(button() as HTMLElement);
    expect(openedAction()?.action.title).toBe("Create Cluster");
    expect(openedAction()?.opener).toBe(button());
    expect(start.mock.calls[0][0].clusterClass).toEqual({ namespace: SPACE, name: NAME });
    start.mock.calls[0][0].openCluster("default", "demo");
    expect(viewHost.openCluster.mock.calls).toEqual([["default", "demo"]]);
    start.mockRestore();
  });

  it.each<[string, ClassAcceptance, string]>([
    [
      "is not ready",
      { accepts: false, cause: "not-ready", message: "a patch failed." },
      "This ClusterClass is not ready: a patch failed.",
    ],
    [
      "is not ready, with no message",
      { accepts: false, cause: "not-ready" },
      "This ClusterClass changed, and Cluster API has not read the change yet.",
    ],
    [
      "has an older status",
      { accepts: false, cause: "older-status" },
      "This ClusterClass changed, and Cluster API has not read the change yet.",
    ],
  ])("is off for a class that %s, with why", (_case, answer, words) => {
    acceptance.now = answer;
    show();
    expect(why()).toBe(words);
    fireEvent.click(button() as HTMLElement);
    expect(openedAction()).toBeUndefined();
  });

  it("is off for a class that is being deleted, before any other why", () => {
    acceptance.now = { accepts: false, cause: "older-status" } satisfies ClassAcceptance;
    show(undefined, (metadata) => Object.assign(metadata, { deletionTimestamp: new Date(CAPTURE).toISOString() }));
    expect(why()).toBe("This ClusterClass is being deleted.");
  });

  it("fails alone: the details of the class stay", () => {
    const logged = vi.spyOn(console, "error").mockImplementation(() => undefined);

    acceptance.now = new Error("no answer");
    show();
    expect(button()).toBeNull();
    expect(screen.getByTestId(DRAWER).textContent).toContain("Error: no answer");
    expect(within(screen.getByTestId(DRAWER)).getAllByText(NAME).length).toBeGreaterThan(0);
    logged.mockRestore();
  });

  it("is not there with no class: one that is not found, or a value that names none", () => {
    show(`${SPACE}/no-such`);
    expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
    expect(button()).toBeNull();
    cleanup();
    show("nothing");
    expect(screen.getByTestId("capi-details-invalid")).toBeDefined();
    expect(button()).toBeNull();
  });
});
