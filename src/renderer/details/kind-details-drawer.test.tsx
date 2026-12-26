// @vitest-environment jsdom

import { act, cleanup, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { serve } from "../../../test/host-stores";
import { objectsOfStates } from "../../../test/view-sources";
import { parseDetailsAddress } from "../../common/views/details-address";
import { holdProvidersRead } from "../reads/providers-read";
import { KindDetailsDrawer, RowStatusView } from "./kind-details-drawer";

import type { Renderer as Sdk } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { NodeStatusSection } from "../../common/views/node-details";

// The shell of the details that a page shows from the row of its list (SPEC-0009, SPEC-0010, "Pull requests"). Its
// states, their words, the object that is not there any more and the focus are cases of the pages that take it; these
// are the case of its error boundary, with a planted error, and those of the Status section that the kinds draw alike,
// whose rows are cases of the pages too.

function broken(): never {
  throw new TypeError("the sections failed");
}

function Broken(): ReactNode {
  return broken();
}

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("an error in the sections of a kind (SPEC-0004, P15)", () => {
  it.each<[string, () => ReactNode]>([
    ["in the function that makes them", broken],
    ["in one of them", () => <Broken />],
  ])("stays inside the details and leaves the list, %s", (_where, sections) => {
    const object = objectsOfStates(["healthy"]).find(({ kind }) => kind === "MachineDeployment");

    if (object === undefined) throw new Error("No MachineDeployment in the fixture of healthy");
    // React says on the console each error that a boundary keeps.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <p>the list</p>
        <KindDetailsDrawer
          kind="MachineDeployment"
          noun="MachineDeployments"
          testId="the-details"
          viewTestId="the-details-view"
          address={parseDetailsAddress(`${object.getNs()}/${object.getName()}`)}
          state={{ state: "shown", shown: { object: object as unknown as Sdk.K8sApi.KubeObject } }}
          close={vi.fn()}
          focusName={vi.fn()}
        >
          {sections}
        </KindDetailsDrawer>
      </>,
    );

    expect(screen.getByText("the list")).toBeDefined();
    expect(screen.getByTestId("the-details")).toBeDefined();
    expect(screen.queryByTestId("the-details-view")).toBeNull();
  });
});

describe("the Status section of an object from its row (SPEC-0009, Pull requests, 2, 3; SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  const NAMESPACE = "freelens-capi-healthy";
  // The status of an object that a controller which is not available makes stale, with a message that names a Cluster.
  const SECTION: NodeStatusSection = {
    pending: false,
    health: {
      mark: { word: "Healthy", tone: "ok" },
      stale: [{ cause: "Controller not available", detail: "cluster-api", since: undefined, readOnce: undefined }],
      none: undefined,
      poolsUnknown: 0,
      sort: 0,
    },
    restsOn: { text: "2 of 2 Machines available", tooltip: [] },
    toneSource: undefined,
    activities: [],
    otherActivities: [{ word: "Idle", tone: "vague" }],
    summary: {
      type: "Available",
      status: "True",
      reason: "Available",
      since: undefined,
      lines: [
        {
          text: `Cluster ${NAMESPACE}: ready`,
          bullet: true,
          subject: { kind: "Cluster", names: [NAMESPACE], length: `Cluster ${NAMESPACE}`.length },
          children: [],
        },
      ],
    },
    issues: [],
    notes: [],
    phase: undefined,
    failure: undefined,
  };

  // The section under the read of the providers that a page holds, once it ended.
  async function withProviders() {
    serve(["clusters"]);

    const letGo = holdProvidersRead({ now: () => CAPTURE });

    onTestFinished(letGo);
    render(<RowStatusView section={SECTION} />);
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);
    return within(screen.getByTestId("capi-details-section-status"));
  }

  it("follows the read of the providers that the page holds, and says after the notes that it was refused", async () => {
    const error = () =>
      new Error(`Failed to load ${DEPLOYMENTS}`, {
        cause: { kind: "Status", code: 403, message: "deployments.apps is forbidden", reason: "Forbidden" },
      });

    runInAction(() => {
      host.context.contextNamespaces = [NAMESPACE];
      host.context.allNamespaces = [NAMESPACE];
    });
    host.cluster.set(DEPLOYMENTS, {
      items: [],
      failures: [
        { namespace: "", error: error() },
        { namespace: NAMESPACE, error: error() },
      ],
    });

    const section = await withProviders();

    expect(section.getAllByTestId("capi-details-providers-held").map((line) => line.textContent)).toEqual([
      "The Deployments of the providers could not be read.deployments.apps is forbiddenReading them takes list and watch on deployments of apps.",
    ]);
  });

  it("says beside a controller that is not available when the read that said so was made, while the host does not follow it, and shows the names of a message as text", async () => {
    runInAction(() => {
      host.context.contextNamespaces = [NAMESPACE];
      host.context.allNamespaces = [NAMESPACE, "default"];
      host.context.isLoadingAll = () => true;
      host.context.isGlobalWatchEnabled = () => false;
    });
    host.cluster.set(DEPLOYMENTS, { items: [], failures: [] });

    const section = await withProviders();

    expect(section.getByTestId("capi-details-stale").textContent).toBe(
      "stale Controller not available, cluster-api, read once at 2026-01-01T00:00:00.000Z, not followed",
    );
    expect(section.getByTestId("capi-details-summary").textContent).toContain(`Cluster ${NAMESPACE}: ready`);
    expect(section.queryByRole("button")).toBeNull();
  });
});
