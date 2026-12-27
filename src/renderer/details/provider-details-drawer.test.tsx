// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { host, Renderer } from "../../../test/freelens-extensions";
import { definition, serve } from "../../../test/host-stores";
import {
  inventoryEntry,
  operatorOfVersions,
  providerDeployment,
  providersOf,
  source,
} from "../../../test/provider-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { controllersOf } from "../../common/views/context";
import { providerRows } from "../../common/views/provider-rows";
import { holdProvidersRead } from "../reads/providers-read";
import { ProviderDetailsDrawer } from "./provider-details-drawer";

import type { KubeObjectData } from "../../common/status/index";
import type { ProviderDrawerState } from "../../common/views/provider-details";
import type { ProviderRow, ProvidersNotice } from "../../common/views/provider-rows";

// The drawer of a provider (SPEC-0016, "The details"): its states, the Summary (1), the sections after it, and its focus.
// What each section draws is of `provider-details.test.tsx`; the words of each value are cases of `provider-rows.test.ts`
// and of `provider-details.test.ts`; that the page opens it, those of `providers-page.test.tsx`.

const SERVED = { clusters: { state: "read" }, machines: { state: "read" } } as const;
const LABEL = "infrastructure-docker";
const CORE = "cluster-api";
const NOTICE: ProvidersNotice = {
  id: "inventory",
  text: "The Provider objects of clusterctl could not be read.",
  messages: ["providers is forbidden"],
  permission: "Reading them takes list and watch.",
  at: undefined,
};

const DEFINITIONS = [
  definition("devclusters.infrastructure.cluster.x-k8s.io", "infrastructure.cluster.x-k8s.io", "DevCluster", {
    "cluster.x-k8s.io/provider": LABEL,
    "cluster.x-k8s.io/v1beta2": "v1beta2",
    "cluster.x-k8s.io/v1beta1": "v1beta1",
  }),
  definition("clusters.cluster.x-k8s.io", "cluster.x-k8s.io", "Cluster", { "cluster.x-k8s.io/provider": CORE }),
] as unknown as KubeObjectData[];

// An object of the operator for the provider, in a namespace, with the message of a `ProviderInstalled` that is not
// `True` where the case gives one.
function operator(namespace: string, message?: string): KubeObjectData {
  const status = message === undefined ? "True" : "False";
  const object = operatorOfVersions("InfrastructureProvider", "docker", namespace, { installed: "v1.15.1" });

  return {
    ...object,
    status: {
      ...(object.status as object),
      conditions: ["PreflightCheckPassed", "ProviderInstalled", "Ready"].map((type) => ({
        type,
        status: type === "PreflightCheckPassed" ? "True" : status,
        reason: status === "True" ? "Installed" : "ComponentsFetchError",
        message: status === "True" ? "" : message,
        lastTransitionTime: "2026-01-01T00:00:00Z",
      })),
    },
  } as KubeObjectData;
}

function rowsOf(operators: readonly KubeObjectData[]): ProviderRow[] {
  const providers = {
    ...providersOf(
      source("deployments", [
        providerDeployment("capd-controller-manager", "capd-system", LABEL, "True", { availableReplicas: 1 }),
      ]),
      source("InfrastructureProvider", operators),
    ),
    inventory: source("inventory", [inventoryEntry(CORE, "capi-system", { type: "CoreProvider", version: "v1.15.1" })]),
  };

  return providerRows({
    now: Date.parse("2026-01-02T00:00:00Z"),
    definitions: { state: "read", items: DEFINITIONS },
    providers,
    controllers: controllersOf({ providers }),
    clusters: [],
    machines: [],
  });
}

function rowOf(label: string, operators: readonly KubeObjectData[] = []): ProviderRow {
  const row = rowsOf(operators).find((each) => each.label === label);

  if (row === undefined) throw new Error(`No row ${label}`);
  return row;
}

const shown = (label: string, operators?: readonly KubeObjectData[]): ProviderDrawerState => ({
  state: "shown",
  label,
  row: rowOf(label, operators),
});

function drawn(state: ProviderDrawerState) {
  const close = vi.fn();
  const focusName = vi.fn();
  const element = (next: ProviderDrawerState) => (
    <ProviderDetailsDrawer state={next} served={SERVED} host={viewHostOfMocks()} close={close} focusName={focusName} />
  );
  const view = render(element(state));

  return { close, focusName, show: (next: ProviderDrawerState) => view.rerender(element(next)) };
}

const textOf = (part: string) => screen.getByTestId(`capi-provider-details-${part}`).textContent;
const tooltipOf = (part: string) => textOf(`${part}-tooltip`);

beforeEach(() => {
  host.reset();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("the states of the drawer (SPEC-0016, The states that are not the happy one)", () => {
  it("is closed with no label, and shows the spinner of the host until the page draws its rows, under the label", () => {
    const { show } = drawn({ state: "closed" });

    expect(screen.queryByTestId("capi-provider-details")).toBeNull();

    show({ state: "pending", label: LABEL });
    expect(screen.getByTestId("host-drawer-title").textContent).toBe(LABEL);
    expect(within(screen.getByTestId("host-drawer-content")).queryByTestId("capi-provider-details-view")).toBeNull();
    expect(screen.getByTestId("host-drawer-content").querySelector("[data-testid]")).not.toBeNull();
  });

  it("says that no provider of the label was found, with the notice of each source that was not read whole", () => {
    drawn({ state: "not-found", label: "infrastructure-gone", notices: [NOTICE] });

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe("No provider infrastructure-gone was found.");
    expect(textOf("notice")).toBe(`${NOTICE.text}${NOTICE.messages[0]}${NOTICE.permission}`);
    expect(screen.queryByTestId("capi-provider-details-type")).toBeNull();
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
  });

  it("keeps what it showed of a provider whose row left the list, under the words that it is not there any more, and forgets it for another label", () => {
    const { show } = drawn(shown(LABEL));

    show({ state: "not-found", label: LABEL, notices: [] });
    expect(screen.getByTestId("capi-details-gone").textContent).toBe("This provider is not there any more.");
    expect(screen.queryByTestId("capi-details-not-found")).toBeNull();
    expect(textOf("type")).toBe("InfrastructureProvider");

    show({ state: "not-found", label: "infrastructure-other", notices: [] });
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
    expect(screen.queryByTestId("capi-provider-details-type")).toBeNull();
  });

  it("does not say that a provider is gone while a source that could name it was not read whole, and keeps what it showed", () => {
    const { show } = drawn(shown(LABEL));

    show({ state: "not-found", label: LABEL, notices: [NOTICE] });
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-not-found").textContent).toBe(`No provider ${LABEL} was found.`);
    expect(textOf("notice")).toContain(NOTICE.text);
    expect(textOf("type")).toBe("InfrastructureProvider");
  });
});

describe("the Summary (SPEC-0016, The details, 1)", () => {
  it("gives the type, the version, the namespace, what records it, the contracts and the controller, and N/A with why for the state of a provider with no object of the operator", () => {
    drawn(shown(LABEL));

    expect(textOf("type")).toBe("InfrastructureProvider");
    expect(textOf("version")).toBe("N/A");
    expect(tooltipOf("version")).not.toBe("");
    expect(textOf("namespace")).toBe("capd-system");
    expect(textOf("recorded-by")).toBe("Not recorded");
    expect(tooltipOf("recorded-by")).not.toBe("");
    expect(textOf("contract")).toBe("v1beta2, v1beta1");
    expect(screen.getByTestId("capi-provider-details-controller").dataset.word).toBe("Available");
    expect(textOf("activity")).toBe("N/A");
    expect(tooltipOf("activity")).toBe("No object of the Cluster API Operator names this provider.");
    expect(textOf("condition")).toBe("N/A");
    expect(tooltipOf("condition")).toBe("No object of the Cluster API Operator names this provider.");
    expect(screen.queryByTestId("capi-provider-details-object")).toBeNull();
  });

  it("says why no object of the operator is known where its kinds were refused, and never that none names the provider (P11)", () => {
    const row = rowOf(LABEL);
    const why = "The InfrastructureProviders could not be read over the whole cluster.";

    drawn({
      state: "shown",
      label: LABEL,
      row: { ...row, unread: { operator: [why], inventory: [], records: [why], deployments: [] } },
    });
    expect(tooltipOf("activity")).toBe(why);
    expect(tooltipOf("condition")).toBe(why);
  });

  it("says that the inventory records no status for a provider that it alone records", () => {
    drawn(shown(CORE));

    expect(textOf("type")).toBe("CoreProvider");
    expect(textOf("version")).toBe("v1.15.1");
    expect(textOf("recorded-by")).toBe("clusterctl");
    expect(textOf("contract")).toBe("N/A");
    expect(tooltipOf("activity")).toBe("The inventory of clusterctl records no status.");
    expect(tooltipOf("condition")).toBe("The inventory of clusterctl records no status.");
  });

  it("shows no metadata of the host and no events, since a provider is no one object (SPEC-0017, Scope)", () => {
    drawn(shown(LABEL, [operator("capd-system")]));

    expect(screen.queryByTestId("host-meta")).toBeNull();
    expect(screen.getByTestId("capi-provider-details").querySelector('[data-testid*="event"]')).toBeNull();
  });

  it("shows the Status of the object of the operator with no title of its own where there is one, and each under its kind, its namespace and its name where there are two", () => {
    const { show } = drawn(shown(LABEL, [operator("team-a")]));

    expect(screen.getAllByTestId("capi-details-section-status")).toHaveLength(1);
    expect(screen.getByTestId("capi-provider-details-object").querySelector("h6")?.textContent).toBe("Status");
    expect(screen.queryByTestId("capi-provider-details-activity")).toBeNull();

    show(shown(LABEL, [operator("team-b", "the second fails"), operator("team-a")]));

    const objects = screen.getAllByTestId("capi-provider-details-object");

    expect(objects.map((object) => object.querySelector("h6")?.textContent)).toEqual([
      "InfrastructureProvider team-a/docker",
      "InfrastructureProvider team-b/docker",
    ]);
    expect(objects.map((object) => within(object).getByTestId("capi-details-health").dataset.word)).toEqual([
      "Healthy",
      "Unhealthy",
    ]);
    expect(objects[0].textContent).not.toContain("the second fails");
    expect(objects[1].textContent).toContain("the second fails");
  });

  it("says in the Status of an object that the read of the providers was refused, as that of every other kind does (SPEC-0006, P20)", async () => {
    const failures = ["", "team-a"].map((namespace) => ({
      namespace,
      error: new Error("Failed to load the Deployments", {
        cause: { kind: "Status", code: 403, message: "deployments.apps is forbidden", reason: "Forbidden" },
      }),
    }));

    serve(["clusters"]);
    runInAction(() => {
      host.context.contextNamespaces = ["team-a"];
      host.context.allNamespaces = ["team-a"];
    });
    host.cluster.set("/apis/apps/v1/deployments", { items: [], failures });
    onTestFinished(holdProvidersRead());
    drawn(shown(LABEL, [operator("team-a")]));
    for (let turn = 0; turn < 5; turn++) await act(async () => undefined);

    const status = within(screen.getByTestId("capi-details-section-status"));

    expect(status.getAllByTestId("capi-details-providers-held").map((line) => line.textContent)).toEqual([
      "The Deployments of the providers could not be read.deployments.apps is forbiddenReading them takes list and watch on deployments of apps.",
    ]);
  });

  it("cuts an address in the message of an issue, so that no password, path or query of it is shown (P7; SPEC-0014, P12)", () => {
    drawn(
      shown(LABEL, [
        operator("capd-system", "failed to get https://reader:the-password@example.com/the-path?token=the-token now"),
      ]),
    );

    const drawer = screen.getByTestId("capi-provider-details").textContent ?? "";

    expect(drawer).toContain("failed to get https://example.com now");
    for (const hidden of ["reader", "the-password", "the-path", "the-token"]) expect(drawer).not.toContain(hidden);
  });
});

describe("the sections after the Summary (SPEC-0016, The details, 2 to 6)", () => {
  const titles = () =>
    [...screen.getByTestId("capi-provider-details").querySelectorAll("h6")].map((title) => title.textContent);
  const SECTIONS = ["Controller", "Inventory", "Kinds", "Clusters"];

  it("follow it, and stay with it for a provider whose row left the list or was not read whole", () => {
    const { show } = drawn(shown(LABEL));

    expect(titles()).toEqual(["Summary", ...SECTIONS]);

    show({ state: "not-found", label: LABEL, notices: [] });
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(titles()).toEqual(["Summary", ...SECTIONS]);

    show({ state: "not-found", label: LABEL, notices: [NOTICE] });
    expect(titles()).toEqual(["Summary", ...SECTIONS]);

    show({ state: "not-found", label: "infrastructure-other", notices: [] });
    expect(titles()).toEqual([]);
  });

  it("have Install and upgrade after the Status of the object of the operator", () => {
    drawn(shown(LABEL, [operator("team-a")]));

    const [controller, ...others] = SECTIONS;

    expect(titles()).toEqual(["Summary", "Status", controller, "Install and upgrade", ...others]);
  });
});

describe("the frame of the drawer (SPEC-0004, P15)", () => {
  it("clears the address and gives the focus back to the name of the provider on its icon and on Escape", () => {
    const { close, focusName } = drawn(shown(LABEL));

    fireEvent.click(screen.getByTestId("capi-provider-details-close"));
    expect(close).toHaveBeenCalledTimes(1);
    expect(focusName).toHaveBeenLastCalledWith(LABEL);

    focusName.mockClear();
    fireEvent.keyDown(window, { code: "Escape", key: "Escape" });
    expect(close).toHaveBeenCalledTimes(2);
    expect(focusName).toHaveBeenLastCalledWith(LABEL);
  });

  it("keeps an error inside the details, and draws those of the next provider", () => {
    const item = vi.mocked(Renderer.Component.DrawerItem);
    const draw = item.getMockImplementation();

    if (draw === undefined) throw new Error("The stub draws no item");
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    item.mockImplementation(() => {
      throw new TypeError("the summary failed");
    });

    const { show } = drawn(shown(LABEL));

    expect(document.querySelector(".ErrorBoundary")?.textContent).toContain("the summary failed");

    item.mockImplementation(draw);
    show(shown(CORE));
    expect(document.querySelector(".ErrorBoundary")).toBeNull();
    expect(textOf("type")).toBe("CoreProvider");
  });
});
