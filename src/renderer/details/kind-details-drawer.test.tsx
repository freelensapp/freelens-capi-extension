// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { serve } from "../../../test/host-stores";
import { keyOf, objectsOfStates, readsOf } from "../../../test/view-sources";
import { parseDetailsAddress } from "../../common/views/details-address";
import { holdProvidersRead } from "../reads/providers-read";
import { KindDetailsDrawer, kindDrawerStateOf, RowStatusView } from "./kind-details-drawer";

import type { Renderer as Sdk } from "@freelensapp/extensions";

import type { ReactNode } from "react";

import type { SourceOptions } from "../../../test/view-sources";
import type { NodeStatusSection } from "../../common/views/node-details";

// The shell of the details that a page shows from the row of its list (SPEC-0009, "Pull requests", 3): its states and
// their words, by the reads of the page; the object that is not there any more; its error boundary, with a planted
// error; and the Status section that the kinds draw alike, whose rows are cases of the pages too. The focus is a case of
// every page with a drawer.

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
    const object = objectsOfStates(["healthy"]).find(({ kind }) => kind === "MachineSet");

    if (object === undefined) throw new Error("No MachineSet in the fixture of healthy");
    // React says on the console each error that a boundary keeps.
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    render(
      <>
        <p>the list</p>
        <KindDetailsDrawer
          kind="MachineSet"
          noun="MachineSets"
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

describe("what the shell shows for the address of its page (SPEC-0004, P6, P25; SPEC-0009, The states that are not the happy one)", () => {
  const OBJECTS = objectsOfStates(["healthy"]);
  const SET = OBJECTS.find(({ kind }) => kind === "MachineSet");
  const NAMESPACE = SET?.getNs() ?? "";
  const NAME = SET?.getName() ?? "";
  const REFUSED = { namespace: NAMESPACE, refused: true, message: "machinesets is forbidden" };

  // The drawer over the reads of a page, which hold the MachineSets of the names given.
  function shell(value: string, options: SourceOptions = {}, held: readonly string[] = [NAME]) {
    const address = parseDetailsAddress(value);

    return (
      <KindDetailsDrawer
        kind="MachineSet"
        noun="MachineSets"
        testId="the-details"
        viewTestId="the-details-view"
        address={address}
        state={kindDrawerStateOf(address, readsOf(OBJECTS, options), keyOf("machineSets"), (namespace, name) =>
          SET !== undefined && namespace === NAMESPACE && name === NAME && held.includes(name)
            ? { object: SET as unknown as Sdk.K8sApi.KubeObject }
            : undefined,
        )}
        close={vi.fn()}
        focusName={vi.fn()}
      >
        {() => <p>the sections</p>}
      </KindDetailsDrawer>
    );
  }

  it("is nothing while the page has no address, and the object, with its sections, once its page read it", () => {
    const { rerender } = render(shell(""));

    expect(screen.queryByTestId("the-details")).toBeNull();
    rerender(shell(`${NAMESPACE}/${NAME}`));
    expect(within(screen.getByTestId("the-details-view")).getByText("the sections")).toBeDefined();
    expect(screen.getByTestId("the-details").textContent).toContain(`MachineSet: ${NAME}`);
  });

  it.each<[string, string, string, SourceOptions]>([
    [
      "an address that names no object, as written",
      "no-slash",
      'The address names no MachineSet: the value of details is "no-slash", which is not <namespace>/<name>.',
      {},
    ],
    [
      "a namespace that the filter does not select",
      "elsewhere/a-set",
      "The namespace elsewhere is not selected in the namespace filter, so the page has not read it.",
      {},
    ],
    [
      "a namespace held back after a read that failed",
      `${NAMESPACE}/${NAME}`,
      `The MachineSets of the namespace ${NAMESPACE} could not be read, and are held back until a load of them ends well.`,
      { failures: { machineSets: [REFUSED] } },
    ],
    [
      "an object that its namespace, which was read, does not hold",
      `${NAMESPACE}/${NAME}`,
      `No MachineSet ${NAMESPACE}/${NAME} is in the namespace ${NAMESPACE}, which was read.`,
      {},
    ],
  ])("says %s", (_which, value, words, options) => {
    render(shell(value, options, []));

    expect(screen.getByRole("status").textContent).toBe(words);
    expect(screen.queryByTestId("the-details-view")).toBeNull();
  });

  it("is the spinner while the objects of the namespace load", () => {
    render(shell(`${NAMESPACE}/${NAME}`, { pending: ["machineSets"] }, []));

    expect(within(screen.getByTestId("the-details")).getByTestId("capi-details-spinner")).toBeDefined();
  });

  it("keeps an object that is not there any more, with a line that says so, and nothing of it for another address", () => {
    const { rerender } = render(shell(`${NAMESPACE}/${NAME}`));

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(shell(`${NAMESPACE}/${NAME}`, {}, []));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This MachineSet is not there any more: what it showed is kept until the details close.",
    );
    expect(screen.getByText("the sections")).toBeDefined();

    rerender(shell(`${NAMESPACE}/another`, {}, []));
    expect(screen.queryByTestId("the-details-view")).toBeNull();
    expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
  });
});

describe("the Status section of an object from its row (SPEC-0009, Pull requests, 3; SPEC-0006, P20)", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  const NAMESPACE = "freelens-capi-healthy";
  // The status of an object that a controller which is not available makes stale, with a message that names a Cluster.
  const SECTION: NodeStatusSection = {
    pending: false,
    health: {
      mark: { word: "Healthy", tone: "ok" },
      stale: [
        {
          cause: "Controller not available",
          detail: "cluster-api",
          since: undefined,
          readOnce: undefined,
          provider: "cluster-api",
        },
      ],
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
    // The page gave no way to the provider: the cause is alone on its line (SPEC-0016, P14).
    expect(section.queryByRole("button")).toBeNull();
  });

  it("opens the provider of a controller that is not available from a link beside the cause, of that cause alone, where the page gives the way (SPEC-0016, P14)", () => {
    const openProvider = vi.fn();
    const stale = [
      { cause: "Older generation", detail: "generation 2, observed 1", since: undefined },
      { cause: "Controller not available", detail: "cluster-api", since: undefined, provider: "cluster-api" },
    ];

    render(
      <RowStatusView section={{ ...SECTION, health: { ...SECTION.health, stale } }} openProvider={openProvider} />,
    );

    expect(screen.getAllByTestId("capi-details-stale").map((line) => line.textContent)).toEqual([
      "stale Older generation, generation 2, observed 1",
      "stale Controller not available, cluster-api Open the provider",
    ]);

    // One button in the section: the names of a message stay text.
    const link = screen.getByRole("button", { name: "Open the provider" });

    expect(link.dataset.capiOpens).toBe("provider:cluster-api");
    fireEvent.click(link);
    expect(openProvider.mock.calls).toEqual([["cluster-api"]]);
  });
});
