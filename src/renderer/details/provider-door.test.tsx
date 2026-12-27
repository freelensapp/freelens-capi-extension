/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// @vitest-environment jsdom

// The link beside the cause Controller not available, "Open the provider" (SPEC-0016, P14), on every view that shows
// that cause: the details of a Cluster and those of each other kind, in the panel in the details of the host or over the
// list of their page, and the details of a node of the tree; none for another cause, and none for a view with no way.
// And the guard of the sources: a view that builds the links of its messages gives the way to the provider too, since
// the type of those links cannot ask for it: the messages of an object of the operator open nothing.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ADD_ON_NAMESPACE, addOnObjects } from "../../../integration/__tests__/add-on-objects";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { host, Renderer } from "../../../test/freelens-extensions";
import {
  APIS,
  DEFINITIONS,
  definition,
  FakeStore,
  hostObject,
  KAMAJI_CONTROL_PLANES,
  TREE_APIS,
} from "../../../test/host-stores";
import { providerDeployment } from "../../../test/provider-sources";
import { viewHostOfMocks } from "../../../test/view-host";
import { extensionConfigFixtures, objectsOfStates, POOL_GROUP } from "../../../test/view-sources";
import { ClusterResourceSetsPage } from "../pages/cluster-resource-sets-page-v1beta2";
import { ClusterTreePage } from "../pages/cluster-tree-page";
import { ControlPlanesPage } from "../pages/control-planes-page";
import { IPAddressesPage } from "../pages/ip-addresses-page-v1beta2";
import { MachineHealthChecksPage } from "../pages/machine-health-checks-page-v1beta2";
import { RuntimeExtensionsPage } from "../pages/runtime-extensions-page-v1beta2";
import { ClusterClassPanel } from "./cluster-class-details";
import { ClusterPanel, ProviderDoor } from "./cluster-details-v1beta2";
import { ControlPlanePanel } from "./control-plane-details-drawer";
import { ExtensionConfigPanel } from "./extension-config-details";
import { IPAddressClaimPanel } from "./ip-address-details";
import { MachineDeploymentPanel } from "./machine-deployment-details";
import { MachinePanel } from "./machine-details";
import { MachineHealthCheckPanel } from "./machine-health-check-details";
import { MachinePoolPanel } from "./machine-pool-details";
import { MachineSetPanel } from "./machine-set-details";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { ComponentType } from "react";

import type { HostObject } from "../../../test/host-stores";
import type { ViewHost } from "./cluster-details-v1beta2";

const DEPLOYMENTS = "/apis/apps/v1/deployments";
const HEALTHY = "freelens-capi-healthy";
const KAMAJI = "freelens-capi-kamaji-healthy";
const LINK = "capi-details-provider-link";

const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

// A Deployment that is not available for each provider that the objects of the cases belong to.
const NOT_AVAILABLE = ["cluster-api", "control-plane-kubeadm", "control-plane-kamaji", "ipam-example"].map(
  (provider) =>
    hostObject(
      providerDeployment(`${provider}-controller-manager`, "capi-system", provider, "False") as unknown as Parameters<
        typeof hostObject
      >[0],
    ) as unknown as object,
);

// The state whose objects are no fixture, since they are made for the ClusterResourceSets alone (SPEC-0014).
const ADD_ONS = ADD_ON_NAMESPACE.replace("freelens-capi-", "");

// The ExtensionConfig of the fixtures that the last discovery found, which is of no set and of no namespace (SPEC-0015,
// P15), and its API.
const EXTENSIONS = "extension-configs";
const DISCOVERED = extensionConfigFixtures().filter(({ metadata }) => metadata.name === "discovered");
const EXTENSION_API = {
  kind: "ExtensionConfig",
  apiVersionWithGroup: "runtime.cluster.x-k8s.io/v1beta2",
  apiBase: "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs",
  apiResource: "extensionconfigs",
  isNamespaced: false,
};

const EVERY_DEFINITION = [
  ...DEFINITIONS,
  KAMAJI_CONTROL_PLANES,
  definition("machinehealthchecks.cluster.x-k8s.io", "cluster.x-k8s.io", "MachineHealthCheck"),
  definition("clusterresourcesets.addons.cluster.x-k8s.io", "addons.cluster.x-k8s.io", "ClusterResourceSet"),
  definition("ipaddressclaims.ipam.cluster.x-k8s.io", "ipam.cluster.x-k8s.io", "IPAddressClaim"),
  definition("extensionconfigs.runtime.cluster.x-k8s.io", "runtime.cluster.x-k8s.io", "ExtensionConfig"),
  // The state of a claim is the work of the provider of its pool (SPEC-0015), which the definition of the pool names.
  definition(`addresspools.${POOL_GROUP}`, POOL_GROUP, "AddressPool", {
    "cluster.x-k8s.io/v1beta2": "v1alpha1",
    "cluster.x-k8s.io/provider": "ipam-example",
  }),
];

// The host of a cluster that holds the objects of some states, in its stores and at its API, and the Deployments.
function holding(states: readonly string[], deployments: readonly object[] = NOT_AVAILABLE): HostObject[] {
  const objects = states.flatMap((state) =>
    state === ADD_ONS || state === EXTENSIONS
      ? (state === ADD_ONS ? addOnObjects() : DISCOVERED).map((object) => hostObject(object as never))
      : objectsOfStates([state]),
  );

  for (const api of [...Object.values(APIS), ...Object.values(TREE_APIS), EXTENSION_API]) {
    const items = objects.filter((object) => object.kind === api.kind);
    const store = new FakeStore(api);

    store.set(items);
    host.registerApi(api, store);
    host.cluster.set(api.apiBase, { items, failures: [] });
  }
  host.cluster.set(DEPLOYMENTS, { items: [...deployments], failures: [] });
  runInAction(() => {
    host.crdStore.items = EVERY_DEFINITION;
    host.crdStore.isLoaded = true;
    host.context.contextNamespaces = states.map((state) => `freelens-capi-${state}`);
    host.context.allNamespaces = ["capi-system", "default", ...states.map((state) => `freelens-capi-${state}`)];
    host.context.hasSelectedAll = false;
    host.context.isLoadingAll = (asked: string[]) => asked.includes("capi-system");
    host.context.isGlobalWatchEnabled = () => true;
  });
  return objects;
}

async function settle() {
  for (let turn = 0; turn < 10; turn++) await act(async () => undefined);
}

function paramOf(initial: string) {
  const value = observable.box(initial);

  return {
    get: () => value.get(),
    set: (next: string) => runInAction(() => value.set(next)),
    clear: () => runInAction(() => value.set("")),
  };
}

// The line of the cause in the details that are open, with its link.
function causeOf(testId = "capi-details-stale"): { text: string; links: HTMLElement[] } {
  const cause = screen
    .getAllByTestId(testId)
    .find((line) => line.textContent?.includes("Controller not available")) as HTMLElement;

  return { text: cause.textContent ?? "", links: within(cause).queryAllByRole("button") };
}

beforeEach(() => {
  host.reset();
  Renderer.Component.KubeObjectListLayout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the link beside the cause Controller not available (SPEC-0016, P14)", () => {
  // Each kind with a panel in the details of the host, in the state of the fixtures that holds it, with its provider.
  const PANELS: readonly (readonly [string, string, string, ComponentType<{ object: never } & ViewHost>])[] = [
    ["Cluster", "healthy", "cluster-api", ClusterPanel],
    ["Machine", "healthy", "cluster-api", MachinePanel],
    ["MachineDeployment", "healthy", "cluster-api", MachineDeploymentPanel],
    ["MachineSet", "healthy", "cluster-api", MachineSetPanel],
    ["MachinePool", "machine-pools", "cluster-api", MachinePoolPanel],
    ["KubeadmControlPlane", "healthy", "control-plane-kubeadm", ControlPlanePanel],
    ["ClusterClass", "healthy", "cluster-api", ClusterClassPanel],
    ["MachineHealthCheck", "health-check-states", "cluster-api", MachineHealthCheckPanel],
    ["IPAddressClaim", "ip-addresses", "ipam-example", IPAddressClaimPanel],
    ["ExtensionConfig", EXTENSIONS, "cluster-api", ExtensionConfigPanel],
  ];

  it.each(PANELS)("opens the provider from the panel of a %s, once for a click", async (kind, state, label, Panel) => {
    const object = holding([state]).find((each) => each.kind === kind);
    const doors = viewHostOfMocks();
    const outside = vi.fn();

    window.addEventListener("click", outside);
    render(<Panel object={object as never} {...doors} />);
    await settle();

    const { text, links } = causeOf();

    expect(text).toContain(`Controller not available, ${label}: MinimumReplicasUnavailable since `);
    expect(text).toMatch(/ Open the provider$/);
    expect(links.map((link) => [link.dataset.testid, link.dataset.capiOpens])).toEqual([[LINK, `provider:${label}`]]);
    fireEvent.click(links[0]);
    window.removeEventListener("click", outside);
    expect(doors.openProvider.mock.calls).toEqual([[label]]);
    // The click stops at the link: what holds it does not handle it as well.
    expect(outside).not.toHaveBeenCalled();
  });

  // The details over the list of a page, by the address of an object.
  const [CLAIM] = fixtureSet("ip-addresses")
    .filter((object) => object.kind === "IPAddressClaim")
    .map((object) => `${object.metadata.namespace}/${object.metadata.name}`);
  const [CHECK] = fixtureSet("health-check-states")
    .filter((object) => object.kind === "MachineHealthCheck")
    .map((object) => `${object.metadata.namespace}/${object.metadata.name}`);
  const PAGES: readonly (readonly [string, string, string, string, ComponentType<never>])[] = [
    ["a MachineHealthCheck", "health-check-states", CHECK, "cluster-api", MachineHealthChecksPage],
    ["a ClusterResourceSet", ADD_ONS, `${ADD_ON_NAMESPACE}/complete`, "cluster-api", ClusterResourceSetsPage],
    ["an IPAddressClaim", "ip-addresses", CLAIM, "ipam-example", IPAddressesPage],
    ["an ExtensionConfig", EXTENSIONS, "discovered", "cluster-api", RuntimeExtensionsPage],
    [
      "a control plane of another provider",
      "kamaji-healthy",
      `controlplane.cluster.x-k8s.io/KamajiControlPlane/${KAMAJI}/${KAMAJI}`,
      "control-plane-kamaji",
      ControlPlanesPage,
    ],
  ];

  async function pageOf(Page: ComponentType<never>, params: Record<string, string>, namespace: string) {
    const View = Page as unknown as ComponentType<{ params: unknown; extension: unknown }>;

    render(
      <View
        params={Object.fromEntries(Object.entries(params).map(([name, value]) => [name, paramOf(value)]))}
        extension={EXTENSION}
      />,
    );
    // The loads that the layout of the host asks for, twice, since the kinds that the objects read name join after.
    for (let turn = 0; turn < 2; turn++) {
      const call = Renderer.Component.KubeObjectListLayout.mock.calls.at(-1)?.[0] as unknown as
        | { store: FakeStore; dependentStores: FakeStore[] }
        | undefined;

      await act(async () => {
        await Promise.all(
          (call === undefined ? [] : [call.store, ...call.dependentStores]).map((store) =>
            store.loadAll({ namespaces: [namespace], onLoadFailure: vi.fn() }),
          ),
        );
      });
      await settle();
    }
  }

  it.each(PAGES)(
    "opens the provider from the details of %s over its list",
    async (_of, state, address, label, Page) => {
      holding([state]);
      await pageOf(Page, { details: address, cluster: "" }, `freelens-capi-${state}`);

      const { links } = causeOf();

      expect(links.map((link) => link.dataset.capiOpens)).toEqual([`provider:${label}`]);
      host.navigateExtension.mockClear();
      fireEvent.click(links[0]);
      expect(host.navigateExtension.mock.calls).toEqual([["providers", { details: label }]]);
    },
  );

  it.each([
    ["the root of the tree", `cluster.x-k8s.io/Cluster/${HEALTHY}`, "cluster-api"],
    ["the node of a Machine", undefined, "cluster-api"],
    ["the node of a control plane", undefined, "control-plane-kubeadm"],
  ])("opens the page of the provider from the details of %s, the exception of a node", async (of, node, label) => {
    const objects = holding(["healthy"]);
    const kind = of === "the node of a Machine" ? "Machine" : "KubeadmControlPlane";
    const object = objects.find((each) => each.kind === kind) as HostObject;
    const group = kind === "Machine" ? "cluster.x-k8s.io" : "controlplane.cluster.x-k8s.io";

    await pageOf(
      ClusterTreePage as unknown as ComponentType<never>,
      { cluster: `${HEALTHY}/${HEALTHY}`, details: node ?? `${group}/${kind}/${object.getName()}` },
      HEALTHY,
    );

    const { links } = causeOf();

    expect(links.map((link) => link.dataset.capiOpens)).toEqual([`provider:${label}`]);
    host.navigateExtension.mockClear();
    fireEvent.click(links[0]);
    expect(host.navigateExtension.mock.calls).toEqual([["providers", { details: label }]]);
  });

  it("is not there for another cause of freshness, nor where the view gives no way", async () => {
    const [cluster] = holding(["paused"], []).filter((each) => each.kind === "Cluster");

    render(<ClusterPanel object={cluster as never} {...viewHostOfMocks()} />);
    await settle();
    expect(screen.getByTestId("capi-details-stale").textContent).toMatch(/^stale Paused/);
    expect(screen.queryByTestId(LINK)).toBeNull();
    cleanup();

    const { container } = render(
      <>
        <ProviderDoor provider="cluster-api" openProvider={undefined} />
        <ProviderDoor provider={undefined} openProvider={vi.fn()} />
      </>,
    );

    expect(container.textContent).toBe("");
  });
});

// The guard of the sources.

interface Module {
  readonly name: string;
  readonly source: string;
}

const SOURCES = join(process.cwd(), "src", "renderer");

function modulesOf(folder: string): Module[] {
  return readdirSync(folder).flatMap((file) => {
    const path = join(folder, file);

    if (statSync(path).isDirectory()) return modulesOf(path);
    if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file) || /\.d\.s?css\.ts$/.test(file)) return [];
    return [{ name: relative(SOURCES, path), source: readFileSync(path, "utf8") }];
  });
}

const withoutComments = (source: string) => source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/^\s*\/\/.*$/gm, "");

// The text of the braces that hold a place of a source, the nearest around it.
function bracesAround(source: string, at: number): string {
  let from = at;

  for (let depth = 0; from >= 0; from--) {
    if (source[from] === "}") depth++;
    if (source[from] === "{" && depth-- === 0) break;
  }

  let to = from;

  for (let depth = 0; to < source.length; to++) {
    if (source[to] === "{") depth++;
    if (source[to] === "}" && --depth === 0) break;
  }
  return source.slice(from, to + 1);
}

// The links that a module builds and that forget the way to a provider: an object with the `target` of the names of a
// message, or one made of `NO_LINKS`, and the Status section of a row, `RowStatusView`. `NO_LINKS` itself is where a
// message opens nothing, and the drawer of a provider draws the objects of the operator, which never have the cause.
function linksWithNoProvider({ name, source }: Module): string[] {
  const code = withoutComments(source).replace(/export const NO_LINKS: MessageLinks = \{[^}]*\}[^}]*\};/, "");
  const objects = [...code.matchAll(/(?<!readonly )\btarget: \(|\.\.\.NO_LINKS\b/g)].map(({ index }) =>
    bracesAround(code, index),
  );
  const sections = name.endsWith("provider-details-drawer.tsx")
    ? []
    : [...code.matchAll(/<RowStatusView\b[^>]*>/g)].map(([element]) => element);

  return [...new Set([...objects, ...sections])].filter((links) => !/\bopenProvider\b/.test(links));
}

describe("the views that build the links of their messages (SPEC-0016, P14)", () => {
  const modules = modulesOf(SOURCES);

  it("give the way to the provider of the cause Controller not available, every one", () => {
    expect(
      modules.flatMap((each) => linksWithNoProvider(each).map((links) => `${each.name} forgets it: ${links}`)),
    ).toEqual([]);
  });

  it("are found by the guard, those of every kind, and a view that forgets it fails", () => {
    const builders = modules
      .filter(({ source }) =>
        /(?<!readonly )\btarget: \(|\.\.\.NO_LINKS\b|<RowStatusView\b/.test(withoutComments(source)),
      )
      .map(({ name }) => name);

    expect(builders).toEqual(
      expect.arrayContaining([
        "details/cluster-class-details.tsx",
        "details/cluster-details-v1beta2.tsx",
        "details/cluster-resource-set-details-drawer.tsx",
        "details/control-plane-details-drawer.tsx",
        "details/extension-config-details.tsx",
        "details/ip-address-details.tsx",
        "details/kind-details-drawer.tsx",
        "details/machine-deployment-details.tsx",
        "details/machine-details.tsx",
        "details/machine-health-check-details.tsx",
        "details/machine-pool-details.tsx",
        "details/machine-set-details.tsx",
        "pages/cluster-tree-page.tsx",
      ]),
    );

    const forgetful = (source: string) => linksWithNoProvider({ name: "details/a-view.tsx", source });

    expect(forgetful("const links = { target: (kind) => { return textOf(kind); }, openCluster };")).toHaveLength(1);
    expect(forgetful("const links = { messages: { ...NO_LINKS, openMachine }, openProvider };")).toHaveLength(1);
    expect(forgetful("<RowStatusView section={statusOf(row)} />")).toHaveLength(1);
    // A comment that names it is no way.
    expect(forgetful("const links = {\n  // openProvider\n  ...NO_LINKS,\n};")).toHaveLength(1);
    expect(forgetful("const links = { target: (kind) => { return textOf(kind); }, openProvider };")).toEqual([]);
  });
});
