// @vitest-environment jsdom

import { act, cleanup, render, renderHook, screen } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { definition, hostObject } from "../../../test/host-stores";
import { operatorOfVersions, providerDeployment, providersOf, REFUSAL, source } from "../../../test/provider-sources";
import { controllersOf } from "../../common/views/context";
import { providerRows } from "../../common/views/provider-rows";
import { TIME } from "../../common/views/read-state";
import {
  ControllerView,
  definitionsKey,
  definitionsOf,
  operatorServedWords,
  ProvidersNoticeView,
  useDefinitionsFailure,
  Words,
} from "./provider-parts";

import type { KubeObjectData } from "../../common/status/index";
import type { ProviderRow } from "../../common/views/provider-rows";
import type { ProvidersObjects } from "../../common/views/providers";

// What the two views of the providers share (SPEC-0016, P4, P11), each part once under the test id that its view gives
// it. That the part of the overview draws them as it did before they moved here is the cases of `overview-page.test.tsx`.

const LABEL = "infrastructure-docker";
const REPORTED = "2025-12-31T23:00:00Z";

// The row of a provider that the sources of the read name, with its controller as the context of a view tells it.
function rowOf(providers: ProvidersObjects): ProviderRow {
  const [row] = providerRows({
    now: Date.parse("2026-01-01T00:00:00Z"),
    definitions: { state: "read", items: [] },
    providers,
    controllers: controllersOf({ providers }),
    clusters: [],
    machines: [],
  });

  return row;
}

const deploymentOf = (available: "True" | "False", reason?: string): KubeObjectData =>
  providerDeployment("capd-controller-manager", "capd-system", LABEL, available, {
    availableReplicas: available === "True" ? 1 : 0,
    since: REPORTED,
    ...(reason === undefined ? {} : { reason }),
  });

beforeEach(() => {
  host.reset();
});

afterEach(cleanup);

describe("the cell of the controller (SPEC-0006, P10; SPEC-0016, P4)", () => {
  it.each([
    ["True", "Available", "ok", `Available, since ${REPORTED}`],
    ["False", "Not available", "error", `Not available, since ${REPORTED}: NoReplicas`],
  ] as const)(
    "says %s as %s, with since when, the reason of one that is not available and its source",
    (available, word, tone, line) => {
      render(
        <ControllerView
          row={rowOf(providersOf(source("deployments", [deploymentOf(available, "NoReplicas")])))}
          testId="a-controller"
        />,
      );

      const mark = screen.getByTestId("a-controller");
      const tooltip = screen.getByTestId("a-controller-tooltip").textContent;

      expect(mark.dataset.word).toBe(word);
      expect(mark.dataset.tone).toBe(tone);
      expect(tooltip).toContain(line);
      expect(tooltip).toContain(`Deployment capd-system/capd-controller-manager: Available ${available}`);
    },
  );

  it("says Not known, with why, where the Deployments were refused", () => {
    render(
      <ControllerView
        row={rowOf(
          providersOf(
            source("deployments", [], { state: "held", failures: [REFUSAL] }),
            source("InfrastructureProvider", [
              operatorOfVersions("InfrastructureProvider", "docker", "capd-system", { installed: "v1.15.1" }),
            ]),
          ),
        )}
        testId="a-controller"
      />,
    );

    expect(screen.getByTestId("a-controller").dataset.word).toBe("Not known");
    expect(screen.getByTestId("a-controller").dataset.tone).toBe("vague");
    expect(screen.getByTestId("a-controller-tooltip").textContent).toMatch(/^Not known: /);
  });

  it("shows the spinner of the host while the Deployments load", () => {
    const row: ProviderRow = {
      ...rowOf(providersOf(source("deployments", [deploymentOf("True")]))),
      controller: { state: "pending" },
    };

    render(<ControllerView row={row} testId="a-controller" />);
    expect(screen.getByTestId("host-cell-spinner")).toBeDefined();
    expect(screen.queryByTestId("a-controller")).toBeNull();
  });
});

describe("a cell of words", () => {
  it("draws a line of the tooltip for each, under the test id of its view", () => {
    render(<Words text="N/A" tooltip={["one", "two"]} testId="a-cell" />);
    expect(screen.getByTestId("a-cell").textContent).toBe("N/A");
    expect(screen.getByTestId("a-cell-tooltip").textContent).toBe("one\ntwo");
  });

  it("is in the badge of the host, which cuts it, with a test id and no tooltip, and the text alone with neither", () => {
    const { container } = render(<Words text="v1.15.1" tooltip={[]} testId="a-cell" />);

    expect(screen.getByTestId("a-cell").dataset.expandable).toBe("false");
    expect(screen.queryByTestId("a-cell-tooltip")).toBeNull();
    cleanup();

    const alone = render(<Words text="v1.15.1" tooltip={undefined} />);

    expect(alone.container.innerHTML).toBe("v1.15.1");
    expect(container).not.toBe(alone.container);
  });
});

describe("a notice of a source over the table (SPEC-0006, P15; SPEC-0016, P11)", () => {
  it("says its words with the time of the read in its place, each message and the permission, under the test id of its view, as a status", () => {
    render(
      <ProvidersNoticeView
        notice={{
          id: "the-source",
          text: `The Deployments were read once, at ${TIME}, and are not followed.`,
          messages: ["the first answer", "the second answer"],
          permission: "Reading them takes list.",
          at: Date.parse("2026-01-01T00:00:00Z"),
        }}
        testId="a-notice"
      />,
    );

    const notice = screen.getByTestId("a-notice");

    expect(notice.getAttribute("role")).toBe("status");
    expect([...notice.children].map((line) => line.textContent)).toEqual([
      "The Deployments were read once, at 2026-01-01T00:00:00.000Z, and are not followed.",
      "the first answer",
      "the second answer",
      "Reading them takes list.",
    ]);
  });
});

describe("the definitions as the views of the providers read them (SPEC-0006, P10, P15)", () => {
  const clusters = definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster");

  function hold(items: unknown[], failedLoading = false) {
    runInAction(() => {
      host.crdStore.items = items;
      host.crdStore.failedLoading = failedLoading;
    });
  }

  it("are those of the store of the host, or not listed where it could not list them", () => {
    hold([clusters]);
    expect(definitionsOf()).toEqual({ state: "read", items: [clusters] });
    hold([], true);
    expect(definitionsOf()).toEqual({ state: "not-listed" });
  });

  it("give a text that changes with the version of a definition, and with a list that failed", () => {
    const keyOf = (resourceVersion: string) =>
      definitionsKey({
        state: "read",
        items: [
          hostObject({
            kind: "CustomResourceDefinition",
            metadata: { name: "clusters.cluster.x-k8s.io", resourceVersion },
          }) as unknown as KubeObjectData,
        ],
      });

    expect(keyOf("1")).toBe(keyOf("1"));
    expect(keyOf("2")).not.toBe(keyOf("1"));
    expect(definitionsKey({ state: "not-listed" })).not.toBe(definitionsKey({ state: "read", items: [] }));
  });

  it("ask the cluster once for the answer to a list that failed, and nothing while none did", async () => {
    host.crdList.mockRejectedValue(
      new Error("Failed to list", { cause: { kind: "Status", code: 403, message: "definitions is forbidden" } }),
    );

    const hook = renderHook(({ failed }) => useDefinitionsFailure(failed), { initialProps: { failed: false } });

    expect(host.crdList).not.toHaveBeenCalled();
    hook.rerender({ failed: true });
    expect(hook.result.current).toBeUndefined();
    await act(async () => undefined);
    hook.rerender({ failed: true });
    expect(host.crdList).toHaveBeenCalledTimes(1);
    expect(host.crdList).toHaveBeenCalledWith({ limit: 1 });
    expect(hook.result.current).toEqual({ refused: true, message: "definitions is forbidden" });
  });

  it("give null once the list is answered, and drop an answer that comes after the view has gone", async () => {
    host.crdList.mockResolvedValue([]);

    const answered = renderHook(() => useDefinitionsFailure(true));

    await act(async () => undefined);
    expect(answered.result.current).toBeNull();

    let refuse: (error: unknown) => void = vi.fn();

    host.crdList.mockReturnValue(
      new Promise((_resolve, reject) => {
        refuse = reject;
      }),
    );

    const gone = renderHook(() => useDefinitionsFailure(true));

    gone.unmount();
    refuse(new Error("too late"));
    await act(async () => undefined);
    expect(gone.result.current).toBeUndefined();
  });
});

describe("whether the cluster serves the kinds of the operator (SPEC-0006, P15)", () => {
  it("is not said where the definitions could not be listed, and follows the group of the definitions where they were", () => {
    expect(operatorServedWords()).toBe("This cluster serves no kind of the Cluster API Operator.");
    runInAction(() => {
      host.crdStore.failedLoading = true;
    });
    expect(operatorServedWords()).toBeUndefined();
  });
});
