// @vitest-environment jsdom

// What the session of the providers expects (SPEC-0016, "The objects of the session"), against the page itself: the page
// of the providers drawn over the objects of the session, the Clusters and the Machines of every fixture set and the
// definitions of their providers, and read by the readers of the session. A value written by hand that is wrong, a test id
// that the view and a reader do not share, and a sentinel that the view shows fail here, with no app. The
// Clusters that a provider serves are checked by the names of the sets too, another way than that of the expectation.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SET_STATES } from "../e2e/scripts/sets.mts";
import { neverShownProblems } from "../integration/__tests__/cluster-resource-sets-checks";
import {
  clustersServedBy,
  DEFINITIONS_PROVIDER_TYPES,
  DEFINITIONS_PROVIDERS,
  expectedProviders,
  expectedSearches,
  sessionProviders,
  TOOLTIPS_READ,
} from "../integration/__tests__/provider-expectations";
import { PROVIDERS_NAMESPACE, providerObjects, SESSION_PROVIDERS } from "../integration/__tests__/provider-objects";
import {
  keptProvidersProblems,
  providerDetailsProblems,
  providerListProblems,
} from "../integration/__tests__/providers-checks";
import {
  PROVIDER_COLUMNS,
  pendingParts,
  providerCell,
  providerHead,
  providerRows,
  providerSections,
  providersCount,
  providersNotices,
} from "../integration/__tests__/providers-page";
import { ProvidersPage } from "../src/renderer/pages/providers-page";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, ofKind } from "./fixture-sets";
import { host, Renderer } from "./freelens-extensions";
import { APIS, definition, FakeStore, hostObject, INVENTORY_API, serve } from "./host-stores";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../src/common/status/index";
import type { ApiName } from "./host-stores";

const FIXTURES = SET_STATES.flatMap(({ name }) => fixtureSet(name));
const SESSION = providerObjects();
const EXPECTED = expectedProviders(FIXTURES);

const OPERATOR_KINDS = {
  AddonProvider: "addonproviders",
  BootstrapProvider: "bootstrapproviders",
  ControlPlaneProvider: "controlplaneproviders",
  CoreProvider: "coreproviders",
  InfrastructureProvider: "infrastructureproviders",
  IPAMProvider: "ipamproviders",
  RuntimeExtensionProvider: "runtimeextensionproviders",
} as const;

// Some kinds of each provider of the cluster of the definitions, those that the Clusters name among them.
const DEFINITIONS = (
  [
    ["cluster-api", "cluster.x-k8s.io", "Cluster", "clusters"],
    ["cluster-api", "cluster.x-k8s.io", "MachineHealthCheck", "machinehealthchecks"],
    ["bootstrap-kubeadm", "bootstrap.cluster.x-k8s.io", "KubeadmConfig", "kubeadmconfigs"],
    ["bootstrap-kubeadm", "bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate", "kubeadmconfigtemplates"],
    ["control-plane-kamaji", "controlplane.cluster.x-k8s.io", "KamajiControlPlane", "kamajicontrolplanes"],
    ["control-plane-kubeadm", "controlplane.cluster.x-k8s.io", "KubeadmControlPlane", "kubeadmcontrolplanes"],
    [
      "control-plane-kubeadm",
      "controlplane.cluster.x-k8s.io",
      "KubeadmControlPlaneTemplate",
      "kubeadmcontrolplanetemplates",
    ],
    ["infrastructure-docker", "infrastructure.cluster.x-k8s.io", "DevCluster", "devclusters"],
    ["infrastructure-docker", "infrastructure.cluster.x-k8s.io", "DevMachineTemplate", "devmachinetemplates"],
  ] as const
).map(([provider, group, kind, plural]) =>
  definition(`${plural}.${group}`, group, kind, {
    "cluster.x-k8s.io/provider": provider,
    ...(provider === "cluster-api" ? {} : { "cluster.x-k8s.io/v1beta2": "v1beta2" }),
  }),
);

const holdItems = (apiBase: string, items: readonly KubeObject[]) =>
  host.cluster.set(apiBase, {
    items: items.map((item) => hostObject({ ...(item as unknown as KubeObjectData) })),
    failures: [],
  });

// The Deployment as the cluster writes its status, scaled to none (SPEC-0006, H20).
const scaledToNone = (deployment: KubeObject): KubeObject => ({
  ...deployment,
  status: {
    conditions: [
      {
        type: "Available",
        status: "True",
        reason: "MinimumReplicasAvailable",
        lastTransitionTime: "2026-01-01T00:00:00Z",
      },
    ],
  },
});

const DEPLOYMENTS = "/apis/apps/v1/deployments";

// The reads that can end, ended, with what the page draws of them.
async function settled() {
  await act(async () => {
    for (let turn = 0; turn < 20; turn++) await Promise.resolve();
  });
}

async function openPage(details = "") {
  const value = observable.box(details);
  const view = render(
    createElement(ProvidersPage, {
      params: {
        details: {
          get: () => value.get(),
          set: (next: string) => runInAction(() => value.set(next)),
          clear: () => runInAction(() => value.set("")),
        } as unknown as Extensions.Navigation.PageParam<string>,
      },
      extension: new Renderer.LensExtension({
        name: "@freelensapp/capi-extension",
      }) as unknown as Extensions.LensExtension,
    }),
  );

  await settled();
  return { page: () => locatorOf(screen.getByTestId("capi-providers-page")), close: () => view.unmount() };
}

beforeEach(() => {
  // The model reads the clock for a Provisioning, which the session reads within ten minutes of the apply.
  vi.useFakeTimers({ toFake: ["Date"], now: CAPTURE });
  host.reset();
  serve(Object.keys(APIS) as ApiName[], DEFINITIONS);
  host.registerApi(INVENTORY_API, new FakeStore(INVENTORY_API));
  for (const [kind, plural] of Object.entries(OPERATOR_KINDS)) {
    const apiBase = `/apis/operator.cluster.x-k8s.io/v1alpha2/${plural}`;

    if (kind !== "CoreProvider") {
      host.registerApi({
        kind,
        apiVersionWithGroup: "operator.cluster.x-k8s.io/v1alpha2",
        apiBase,
        isNamespaced: true,
      });
    }
    holdItems(apiBase, ofKind(SESSION, kind));
  }
  holdItems(APIS.clusters.apiBase, ofKind(FIXTURES, "Cluster"));
  holdItems(APIS.machines.apiBase, ofKind(FIXTURES, "Machine"));
  holdItems(INVENTORY_API.apiBase, [...ofKind(FIXTURES, "Provider"), ...ofKind(SESSION, "Provider")]);
  holdItems(DEPLOYMENTS, ofKind(SESSION, "Deployment").map(scaledToNone));

  const namespaces = SET_STATES.map(({ namespace }) => namespace);

  runInAction(() => {
    host.context.contextNamespaces = namespaces;
    host.context.allNamespaces = [...namespaces, PROVIDERS_NAMESPACE, "default"];
    host.context.hasSelectedAll = false;
    host.context.isLoadingAll = (asked) => asked.length === host.context.allNamespaces.length;
  });
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the expectations of the session of the providers (SPEC-0016, The objects of the session)", () => {
  it("name every provider of the session and of the definitions once, and those of the session apart", () => {
    const names = EXPECTED.map(({ name }) => name);

    expect(new Set(names).size).toBe(names.length);
    expect([...names].sort()).toEqual([...new Set<string>([...DEFINITIONS_PROVIDERS, ...SESSION_PROVIDERS])].sort());
    expect(
      sessionProviders(EXPECTED)
        .map(({ name }) => name)
        .sort(),
    ).toEqual([...SESSION_PROVIDERS].sort());
    expect(Object.keys(DEFINITIONS_PROVIDER_TYPES)).toEqual([...DEFINITIONS_PROVIDERS]);
  });

  it("count the Clusters that each provider of the definitions serves from the objects given, by the kind that a field names", () => {
    const kamaji = SET_STATES.filter(({ name }) => name.startsWith("kamaji-")).map(
      ({ namespace }) => `${namespace}/${namespace}`,
    );

    expect(kamaji.length).toBeGreaterThan(0);
    expect(clustersServedBy("control-plane-kamaji", FIXTURES)).toEqual(kamaji);
    expect(clustersServedBy("cluster-api", FIXTURES)).toHaveLength(SET_STATES.length);
    expect(clustersServedBy("bootstrap-kubeadm", fixtureSet("healthy"))).toEqual([
      "freelens-capi-healthy/freelens-capi-healthy",
    ]);
    expect(
      clustersServedBy(
        "bootstrap-kubeadm",
        fixtureSet("healthy").filter(({ kind }) => kind !== "Machine"),
      ),
    ).toEqual([]);
    expect(clustersServedBy("infrastructure-alpha", FIXTURES)).toEqual([]);
  });

  it("are what the page draws of the objects, every row in the default order, with no sentinel and no notice", async () => {
    const { page } = await openPage();

    expect(await pendingParts(page())).toBe(0);
    expect(providerListProblems(await providerRows(page()), EXPECTED)).toEqual([]);
    expect(await providersCount(page())).toBe(`${EXPECTED.length} items`);
    expect(await providersNotices(page())).toEqual([]);
    expect(await providerCell(page(), "odd", "recorded-by").textContent()).toBe("clusterctl");
    // The page as it is, its tooltips included.
    expect(neverShownProblems("the page", screen.getByTestId("capi-providers-page").textContent ?? "")).toEqual([]);
  });

  it("are read once nothing is pending: the spinner in the place of the rows, then that of each count of Clusters", async () => {
    const releaseDeployments = host.deferLoadsOf(DEPLOYMENTS);
    const releaseClusters = host.deferLoadsOf(APIS.clusters.apiBase);
    const { page } = await openPage();

    expect(await providerRows(page())).toEqual([]);
    expect(await pendingParts(page())).toBe(1);
    releaseDeployments();
    await settled();
    expect(await providerRows(page())).toHaveLength(EXPECTED.length);
    expect(await pendingParts(page())).toBeGreaterThanOrEqual(DEFINITIONS_PROVIDERS.length);
    releaseClusters();
    await settled();
    expect(await pendingParts(page())).toBe(0);
  });

  it("find the title of each column in its own cell of the head of the list, which the session clicks to sort", async () => {
    const { page } = await openPage();

    for (const [index, title] of PROVIDER_COLUMNS.entries()) {
      expect(
        await providerHead(page(), title).evaluate((head) => {
          const cell = head.closest(".TableCell");

          return [...(cell?.parentElement?.children ?? [])].indexOf(cell as Element);
        }),
        title,
      ).toBe(index);
    }
  });

  it("search the whole address of a Cluster, as the page does, where its namespace has another name", () => {
    const cluster = { ...ofKind(fixtureSet("healthy"), "Cluster")[0] } as KubeObject;
    const renamed = { ...cluster, metadata: { ...cluster.metadata, name: "other" } };
    const [, , [, byNamespace]] = expectedSearches([renamed], "freelens-capi-healthy") as [
      unknown,
      unknown,
      readonly [string, readonly string[]],
    ];

    expect(byNamespace).toContain("cluster-api");
  });

  it("are what each search of the session keeps, one that finds nothing among none of them", async () => {
    const searches = expectedSearches(FIXTURES, "freelens-capi-healthy");
    const { page } = await openPage();

    for (const [text, names] of searches) {
      expect(names.length, text).toBeGreaterThan(0);
      fireEvent.change(screen.getByPlaceholderText("Search Providers..."), { target: { value: text } });
      expect(
        keptProvidersProblems(
          (await providerRows(page())).map(({ name }) => name),
          names,
        ),
        text,
      ).toEqual([]);
      expect(await providersCount(page())).toBe(`Filtered: ${names.length} / ${EXPECTED.length}`);
    }
  });

  it("name a cell that has a tooltip for each tooltip that the session reads", async () => {
    await openPage();

    for (const [name, column] of TOOLTIPS_READ) {
      const row = screen
        .getAllByTestId("capi-provider-row")
        .find((each) => each.querySelector(`[data-capi-provider="${name}"]`) !== null);
      const cell = row?.querySelector(`[data-testid="capi-provider-${column}"]`);

      expect(cell?.closest(".TableCell")?.querySelector("span[hidden]")?.textContent, `${column} of ${name}`).toMatch(
        /./,
      );
    }
  });

  it("count, for the Clusters of one set, those of that set alone, no provider left out", () => {
    const healthy = expectedProviders(fixtureSet("healthy"));

    expect(healthy.map(({ name }) => name)).toEqual(EXPECTED.map(({ name }) => name));
    expect(healthy.filter(({ clusters }) => clusters === "1").map(({ name }) => name)).toEqual([
      "cluster-api",
      "bootstrap-kubeadm",
      "control-plane-kubeadm",
      "infrastructure-docker",
    ]);
  });

  it.each(EXPECTED.map((expected) => [expected.name, expected] as const))(
    "are what the details of %s draw, with no sentinel, its tooltips included",
    async (name, expected) => {
      await openPage(name);

      const drawer = screen.getByTestId("capi-provider-details");
      const read = await providerSections(locatorOf(drawer));

      expect(providerDetailsProblems({ title: name, ...read }, expected)).toEqual([]);
      expect(neverShownProblems(`the details of ${name}`, drawer.textContent ?? "")).toEqual([]);
    },
  );
});
