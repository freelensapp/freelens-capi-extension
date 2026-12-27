// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { Common, host, Renderer } from "../../../test/freelens-extensions";
import { APIS, DEFINITIONS, definition, FakeStore, serve } from "../../../test/host-stores";
import { withMetadata, withoutCondition, withSpec, withStatus } from "../../../test/status-objects";
import { viewHostOfMocks } from "../../../test/view-host";
import { extensionConfigFixtures, extensionSourceOf, hostObjects } from "../../../test/view-sources";
import { publishPageSource } from "../reads/cluster-source";
import { heldProvidersRead } from "../reads/providers-read";
import { ExtensionConfigPanel, SourcedExtensionConfigView } from "./extension-config-details";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { ExtensionSourceOptions } from "../../../test/view-sources";
import type { ExtensionConfig } from "../api/extension-config/extension-config-v1beta2";
import type { ViewHost } from "./cluster-details-v1beta2";
import type { ExtensionConfigSource } from "./extension-config-details";

// The cases of SPEC-0015, "Tests", "Unit", `extension-config-details.test.tsx` (P11, P13, P14): the sections of the
// details of an ExtensionConfig, from the fixtures and from copies of them for what none holds, each left out when it
// has nothing to show and inside an error boundary of its own; the copy control of a handler; the button of a class that
// names one; the states of the read of the classes and of the view; the panel, from the reads of the page or from its
// own; and that no path, no query, no user, no bundle and no value of the settings is in the page, in a tooltip or in an
// attribute. What the sections hold is the case of `src/common/views/extension-config-details.test.ts`.

type Writable = Record<string, any>;

const T = "capi-extension-config";
const VIEW = "capi-extension-config-details-view";
const IP_ADDRESSES = "freelens-capi-ip-addresses";
const HEALTHY = "freelens-capi-healthy";
const REFUSED = { refused: true, message: 'clusterclasses is forbidden: User "reader" cannot list the resource' };

const METADATA = "capi-details-section-metadata";
const STATUS = "capi-details-section-status";
const CONDITIONS = "capi-details-section-conditions";
const EVENTS = "capi-details-section-events";
const section = (name: string) => `${T}-section-${name}`;

function fixture(name: string): KubeObject {
  const found = extensionConfigFixtures().find((object) => object.metadata.name === name);

  if (found === undefined) throw new Error(`No ExtensionConfig ${name}`);
  return found;
}

const CLASSES = fixtureSet("ip-addresses").filter(({ kind }) => kind === "ClusterClass");

// The reads of the page over the ExtensionConfigs of the fixtures, one of them replaced by that of the case, and over
// the classes of the set of the IP addresses.
function sourceWith(replaced?: KubeObject, options?: ExtensionSourceOptions, classes = CLASSES): ExtensionConfigSource {
  const extensions = extensionConfigFixtures().filter(({ metadata }) => metadata.name !== replaced?.metadata.name);

  return extensionSourceOf(
    hostObjects([...extensions, ...(replaced === undefined ? [] : [replaced]), ...classes]),
    options,
  );
}

const viewOf = (name: string, source = sourceWith(), viewHost: ViewHost = viewHostOfMocks(), metadata = true) => (
  <SourcedExtensionConfigView page={source} name={name} host={viewHost} metadata={metadata} />
);
const shown = (...args: Parameters<typeof viewOf>) => render(viewOf(...args));

const sectionIds = () =>
  [...document.querySelectorAll("[data-testid*='-section-']")].map((each) => each.getAttribute("data-testid"));

// The words of an element, without those of its tooltips, with the spinner of the host as one.
function wordsOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;

  for (const hidden of copy.querySelectorAll("[hidden]")) hidden.remove();
  for (const spinner of copy.querySelectorAll('[data-testid="capi-details-spinner"]')) {
    spinner.textContent = "(spinner)";
  }
  return copy.textContent ?? "";
}

function rows(testId: string): string[] {
  return [...screen.getByTestId(testId).querySelectorAll("[data-drawer-item]")].map(
    (row) =>
      `${row.querySelector("[data-drawer-item-name]")?.textContent}: ${wordsOf(row.querySelector(".value") ?? row)}`,
  );
}

const settle = async () => {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
};

function holdNamespaces(names: readonly string[], labelled = true) {
  runInAction(() => {
    host.namespaceStore.items = names.map((name) => ({
      getName: () => name,
      metadata: { name, ...(labelled ? { labels: { "kubernetes.io/metadata.name": name } } : {}) },
    }));
  });
}

beforeEach(() => {
  host.reset();
  Common.logger.error.mockClear();
  vi.setSystemTime(CAPTURE);
  holdNamespaces([IP_ADDRESSES, "default", HEALTHY]);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("the sections of the details of an ExtensionConfig (SPEC-0015, P11)", () => {
  it("are, for one that the last discovery found, in the order of the spec, with the metadata first and the events last", () => {
    shown("discovered");

    expect(sectionIds()).toEqual([
      METADATA,
      STATUS,
      section("endpoint"),
      section("handlers"),
      section("namespaces"),
      section("used-by"),
      CONDITIONS,
      EVENTS,
    ]);
    expect(rows(section("endpoint"))).toEqual([
      `Service: ${IP_ADDRESSES}/discovered`,
      "Port: 443",
      "Path: set",
      "CA bundle: not set",
    ]);
    expect(rows(section("namespaces"))).toEqual(["Selector: All namespaces"]);
  });

  it("have the Settings, with the count and the keys, for one that has settings, and no Conditions for one that has none", () => {
    const { unmount } = shown("with-settings");

    expect(sectionIds()).toContain(section("setting-keys"));
    expect(screen.getByTestId(`${T}-setting-keys`).querySelector(".value")?.textContent).toBe("2logLevelregistry");
    unmount();

    shown("never");
    expect(sectionIds()).toEqual([
      METADATA,
      STATUS,
      section("endpoint"),
      section("handlers"),
      section("namespaces"),
      EVENTS,
    ]);
  });

  it("have a row of the annotations, which names the one of kubectl apply and shows nothing of it (P11, 1)", () => {
    shown("not-discovered");

    expect(within(screen.getByTestId(METADATA)).getByTestId("capi-details-annotations").textContent).toContain(
      "kubectl.kubernetes.io/last-applied-configuration: held, and not shown",
    );
    expect(document.body.outerHTML).not.toContain("never-shown");
  });

  it("say what holds back the CA in the row of the bundle, and in the Status", () => {
    shown("ca-pending");

    expect(screen.getByTestId(`${T}-endpoint-bundle-remark`).textContent).toBe(
      `To be injected from the Secret ${IP_ADDRESSES}/extension-ca`,
    );
    expect(screen.getByTestId(STATUS).textContent).toContain(
      `The controller runs no discovery until it can copy the CA from the Secret ${IP_ADDRESSES}/extension-ca`,
    );
  });

  it("say that neither a service nor a URL is set, in the place of the rows", () => {
    shown("discovered", sourceWith(withSpec(fixture("discovered"), { clientConfig: {} }) as KubeObject));

    expect(screen.getByTestId(`${T}-endpoint-none`).textContent).toContain("Neither a service nor a URL is set");
  });

  it("say in the Status that the controllers stop 60 seconds after a start while Discovered is False, and not otherwise", () => {
    const note = "they try the discovery for 60 seconds and then stop";
    const { unmount } = shown("not-discovered");

    expect(screen.getByTestId(STATUS).textContent).toContain(note);
    unmount();
    shown("discovered");
    expect(screen.getByTestId(STATUS).textContent).not.toContain(note);
  });
});

describe("the handlers (SPEC-0015, P11, 4)", () => {
  const cells = () =>
    screen.getAllByTestId(`${T}-handler`).map((row) => [...row.querySelectorAll(".TableCell")].map(wordsOf));

  it("are the rows of a table, sorted by hook and then by name, the apiVersion of the hook in its tooltip", () => {
    shown("discovered");

    expect(cells().map(([, ...others]) => others)).toEqual([
      ["BeforeClusterCreate", "10 s", "Fail"],
      ["GeneratePatches", "10 s", "Fail"],
      ["GenerateUpgradePlan", "10 s", "Fail"],
      ["UpdateMachine", "10 s (default)", "Fail"],
    ]);
    expect(screen.getAllByTestId(`${T}-handler-name`).map((name) => name.textContent)).toEqual([
      "create.discovered",
      "patch.discovered",
      "plan.discovered",
      "update.discovered",
    ]);
    expect(screen.getAllByTestId(`${T}-handler-hook-tooltip`)[0].textContent).toBe(
      "hooks.runtime.cluster.x-k8s.io/v1alpha1",
    );
    // The table drops every child that is no row of its own.
    for (const row of screen.getAllByTestId(`${T}-handler`)) {
      expect(row.parentElement).toBe(screen.getAllByTestId(`${T}-handler`)[0].parentElement);
    }
  });

  it("say that they are from the last discovery that worked while Discovered is not True", () => {
    const line = () => screen.queryByTestId(`${T}-last-discovery`)?.textContent;
    const discovered = fixture("discovered");
    const { unmount } = shown("not-discovered");

    expect(line()).toBe("From the last discovery that worked");
    unmount();

    const absent = shown("discovered", sourceWith(withoutCondition(discovered as never, "Discovered") as KubeObject));

    expect(line()).toBe("From the last discovery that worked");
    absent.unmount();
    shown("discovered");
    expect(line()).toBeUndefined();
  });

  it("give way to why there is none", () => {
    const { unmount } = shown("never");

    expect(screen.getByTestId(`${T}-no-handler`).textContent).toBe("No handler discovered yet");
    expect(screen.queryAllByTestId(`${T}-handler`)).toEqual([]);
    unmount();
    shown("discovered", sourceWith(withStatus(fixture("discovered") as never, { handlers: [] }) as KubeObject));
    expect(screen.getByTestId(`${T}-no-handler`).textContent).toBe("It answers no hook");
  });

  it("have a control that copies the name of a handler as the status writes it, with a label that names it", async () => {
    const writeText = vi.fn(async () => undefined);

    vi.stubGlobal("navigator", { ...window.navigator, clipboard: { writeText } });
    shown("discovered");

    const copy = screen.getByRole("button", { name: "Copy the name of the handler plan.discovered" });

    fireEvent.click(copy);
    await settle();
    expect(writeText.mock.calls).toEqual([["plan.discovered"]]);
  });
});

describe("the namespaces (SPEC-0015, P11, 5)", () => {
  const withSelector = (namespaceSelector: unknown) =>
    sourceWith(withSpec(fixture("discovered") as never, { namespaceSelector }) as KubeObject);

  it("are the selector in words, how many it matches and the namespaces, badges of the host, which follow its store", () => {
    shown("selected");

    expect(rows(section("namespaces"))[0]).toBe(
      `Selector: kubernetes.io/metadata.name in (${IP_ADDRESSES}, ${HEALTHY})`,
    );
    expect(screen.getByTestId(`${T}-namespaces`).textContent).toContain("2 selected");
    expect(screen.getAllByTestId("host-namespace").map((badge) => badge.textContent)).toEqual([HEALTHY, IP_ADDRESSES]);

    act(() => holdNamespaces([IP_ADDRESSES, "default"]));
    expect(screen.getAllByTestId("host-namespace").map((badge) => badge.textContent)).toEqual([IP_ADDRESSES]);
  });

  it("say that the host holds no labels, and names none", () => {
    holdNamespaces([IP_ADDRESSES, HEALTHY], false);
    shown("selected");

    expect(rows(section("namespaces"))[1]).toBe(
      "Namespaces: The host holds no labels of the namespaces: the view cannot tell which match",
    );
    expect(screen.queryByTestId("host-namespace")).toBeNull();
  });

  it("say that a selector that is absent matches none, and that one is not valid", () => {
    const { unmount } = shown("discovered", withSelector(undefined));

    expect(rows(section("namespaces"))).toEqual(["Selector: Not setMatches no namespace"]);
    unmount();
    shown("discovered", withSelector("a"));
    expect(rows(section("namespaces"))).toEqual(["Selector: Selector not valid"]);
  });
});

describe("Used by (SPEC-0015, P11, 7)", () => {
  it("names the ClusterClasses whose upgrade plan names a handler, buttons to their details, with Not discovered for a handler that the status does not hold", () => {
    const viewHost = viewHostOfMocks();

    shown("discovered", undefined, viewHost);

    const lines = screen.getAllByTestId(`${T}-used-by-class`);

    expect(lines.map(wordsOf)).toEqual([
      `${IP_ADDRESSES}/freelens-capi-plan-discovered: plan.discovered`,
      `${IP_ADDRESSES}/freelens-capi-plan-gone: gone.discovered Not discovered`,
    ]);

    const button = within(lines[1]).getByRole("button");

    expect(button.dataset.capiOpens).toBe(`cluster-class:${IP_ADDRESSES}/freelens-capi-plan-gone`);
    fireEvent.click(button);
    expect(viewHost.openClusterClass.mock.calls).toEqual([[IP_ADDRESSES, "freelens-capi-plan-gone"]]);
  });

  it("has a line for each other hook, with whom it is called for", () => {
    shown("discovered");

    expect(rows(section("used-by")).slice(1)).toEqual([
      "GeneratePatches: Called for the ClusterClasses whose patches name it, which this view does not read",
      "BeforeClusterCreate: Called for every Cluster with a managed topology of the namespaces above",
      "UpdateMachine: Called for the Machines of the namespaces above, to update them in place",
    ]);
  });

  it("says that no class names a handler, that they load, that the cluster serves none, and that they could not be read, with the permission", () => {
    const first = (options?: ExtensionSourceOptions, classes: KubeObject[] = []) => {
      const { unmount } = shown("discovered", sourceWith(undefined, options, classes));
      const [words] = rows(section("used-by"));

      unmount();
      return words;
    };

    expect(first()).toBe(
      "GenerateUpgradePlan: No ClusterClass of the selected namespaces names a handler of this extension for its upgrade plan",
    );
    expect(first({ classes: "pending" })).toContain("(spinner)");
    expect(first({ classes: "not-served" })).toContain("ClusterClass");
    expect(first({ classes: "not-served" })).not.toContain("names a handler");

    const refused = first({ classes: REFUSED });

    expect(refused).toContain("Not read.");
    expect(refused).toContain(REFUSED.message);
    expect(refused).toContain("get, list and watch on clusterclasses of cluster.x-k8s.io");
    expect(refused).not.toContain("names a handler");
  });
});

describe("what no view of an ExtensionConfig shows (SPEC-0015, P14)", () => {
  it.each(extensionConfigFixtures().map(({ metadata }) => metadata.name ?? ""))(
    "is in no text, in no tooltip and in no attribute of the details of %s",
    async (name) => {
      shown(name);
      await settle();

      expect(screen.getByTestId(VIEW)).toBeDefined();
      expect(document.body.outerHTML).not.toContain("never-shown");
      expect(document.body.outerHTML).not.toContain("bmV2ZXItc2hvd24tYnVuZGxl");
    },
  );
});

describe("the states of the view (SPEC-0015; SPEC-0004, P25)", () => {
  it("are the spinner while it loads, not found once it was read, and the refusal with the permission over the whole cluster", () => {
    const { unmount } = shown("discovered", extensionSourceOf([], { extensions: "pending" }));

    expect(screen.getByTestId("capi-details-loading")).toBeDefined();
    unmount();

    const notFound = shown("another");

    expect(screen.getByTestId("capi-details-not-found").textContent).toBe("ExtensionConfig another not found");
    notFound.unmount();

    shown("discovered", extensionSourceOf([], { extensions: { refused: true, message: "it is forbidden" } }));

    const words = screen.getByTestId("capi-details-not-read").textContent;

    expect(words).toContain("The ExtensionConfigs cannot be read: you may not list them.");
    expect(words).toContain("it is forbidden");
    expect(words).toContain(
      "get, list and watch on extensionconfigs of runtime.cluster.x-k8s.io, over the whole cluster",
    );
    expect(words).not.toContain("namespace");
  });

  it("keep what they showed of one that is not there any more, say so, and nothing of it for another name", () => {
    const { rerender } = shown("discovered");
    const handlers = screen.getByTestId(section("handlers")).textContent;

    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    rerender(viewOf("discovered", extensionSourceOf(hostObjects([fixture("never")]))));
    expect(screen.getByTestId("capi-details-gone").textContent).toBe(
      "This ExtensionConfig is not there any more: what it showed is kept until the details close.",
    );
    expect(screen.getByTestId(section("handlers")).textContent).toBe(handlers);

    rerender(viewOf("another", extensionSourceOf([])));
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.getByTestId("capi-details-not-found")).toBeDefined();
  });

  // The store of the host empties when a load of it fails, so that the extension is in no list then either.
  it.each([
    ["refused", { refused: true, message: "it is forbidden" }],
    ["failed", { refused: false, message: "it timed out" }],
  ])("say that the read was %s, and never that what they showed is not there any more", (_, extensions) => {
    const { rerender } = shown("discovered");

    rerender(viewOf("discovered", extensionSourceOf([], { extensions })));
    expect(screen.queryByTestId("capi-details-gone")).toBeNull();
    expect(screen.queryByTestId(VIEW)).toBeNull();
    expect(screen.getByTestId("capi-details-not-read").textContent).toContain(extensions.message);
  });

  it("evaluate the model again at the time that its result names, and run no clock once it is gone", () => {
    vi.useFakeTimers();
    vi.setSystemTime(CAPTURE);

    // Its deletion passes the threshold of the model at 899 s, on no tick of the view.
    const deleting = withMetadata(fixture("discovered") as never, {
      deletionTimestamp: new Date(CAPTURE - 1_000).toISOString(),
    }) as KubeObject;
    const source = sourceWith(deleting);
    const index = vi.fn(source.index);
    const { rerender } = shown("discovered", { ...source, index });
    const status = () => screen.getByTestId(STATUS).innerHTML;
    const before = status();

    act(() => vi.advanceTimersByTime(898_999));
    expect(status()).toBe(before);
    index.mockClear();
    act(() => vi.advanceTimersByTime(2));
    expect(index).toHaveBeenCalled();
    expect(status()).not.toBe(before);

    rerender(viewOf("discovered", extensionSourceOf([])));
    expect(screen.getByTestId("capi-details-gone")).toBeDefined();
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the error boundaries of the sections (SPEC-0015, P11)", () => {
  // Makes the row of a test id throw as it renders, until the function that it gives is called or the case ends.
  function breakRow(testId: string): () => void {
    const item = Renderer.Component.DrawerItem;
    const draw = item.getMockImplementation();
    const written = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const restore = () => {
      if (draw !== undefined) item.mockImplementation(draw);
    };

    onTestFinished(() => {
      restore();
      written.mockRestore();
    });
    item.mockImplementation((props) => {
      if ((props as Writable)["data-testid"] === testId) throw new Error("the row failed");
      return draw?.(props) ?? null;
    });
    return restore;
  }

  const versioned = (resourceVersion: string, name = "with-settings", change: Writable = {}) => {
    const object = fixture(name);

    return withMetadata({ ...object, ...change } as never, { resourceVersion, uid: `uid-${name}` }) as KubeObject;
  };

  it.each([
    ["with-settings", `${T}-endpoint-url`, section("endpoint")],
    ["with-settings", `${T}-selector`, section("namespaces")],
    ["with-settings", `${T}-setting-keys`, section("setting-keys")],
    ["discovered", `${T}-used-by`, section("used-by")],
  ])("of %s: one whose row %s throws leaves the others", (name, row, lost) => {
    const whole = shown(name);
    const every = sectionIds();

    whole.unmount();
    breakRow(row);
    shown(name);
    expect(every).toContain(lost);
    expect(sectionIds()).toEqual(every.filter((id) => id !== lost));
  });

  it.each([
    [`${T}-endpoint-url`, section("endpoint")],
    [`${T}-selector`, section("namespaces")],
    [`${T}-setting-keys`, section("setting-keys")],
  ])("draw the section of the row %s again with another version of the extension, and not before", (row, lost) => {
    const restore = breakRow(row);
    const { rerender } = shown("with-settings", sourceWith(versioned("1")));

    restore();
    rerender(viewOf("with-settings", sourceWith(versioned("1"))));
    expect(sectionIds()).not.toContain(lost);
    rerender(viewOf("with-settings", sourceWith(versioned("2"))));
    expect(sectionIds()).toContain(lost);
  });

  it("draw Namespaces again when the host holds other namespaces, and Used by when the classes change, with the same version", () => {
    const restoreSelector = breakRow(`${T}-selector`);
    const first = shown("selected", sourceWith(versioned("1", "selected")));

    restoreSelector();
    expect(sectionIds()).not.toContain(section("namespaces"));
    act(() => holdNamespaces([HEALTHY]));
    expect(sectionIds()).toContain(section("namespaces"));
    first.unmount();

    const restoreUsedBy = breakRow(`${T}-used-by`);
    const { rerender } = shown("discovered", sourceWith(versioned("1", "discovered")));

    restoreUsedBy();
    rerender(viewOf("discovered", sourceWith(versioned("1", "discovered"))));
    expect(sectionIds()).not.toContain(section("used-by"));
    rerender(viewOf("discovered", sourceWith(versioned("1", "discovered"), undefined, [])));
    expect(sectionIds()).toContain(section("used-by"));
  });
});

describe("the panel in the details of the host, and whose reads it takes (SPEC-0015, P11; SPEC-0004, P16, P31; SPEC-0017, P7)", () => {
  const EXTENSION_API = {
    kind: "ExtensionConfig",
    apiVersionWithGroup: "runtime.cluster.x-k8s.io/v1beta2",
    apiBase: "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs",
    apiResource: "extensionconfigs",
    isNamespaced: false,
  };
  const OF_PANEL = [
    STATUS,
    section("endpoint"),
    section("handlers"),
    section("namespaces"),
    section("used-by"),
    CONDITIONS,
  ];

  function published(source: Parameters<typeof publishPageSource>[0]) {
    onTestFinished(publishPageSource(source));
  }

  function panel(viewHost: ViewHost = viewHostOfMocks()) {
    const [object] = hostObjects([fixture("discovered")]);

    return render(<ExtensionConfigPanel object={object as unknown as ExtensionConfig} {...viewHost} />);
  }

  function serveObjects() {
    serve(undefined, [
      ...DEFINITIONS,
      definition("extensionconfigs.runtime.cluster.x-k8s.io", "runtime.cluster.x-k8s.io", "ExtensionConfig"),
    ]);
    for (const { apiBase } of Object.values(APIS)) host.cluster.set(apiBase, { items: [], failures: [] });
    host.registerApi(EXTENSION_API, new FakeStore(EXTENSION_API));
    host.cluster.set(EXTENSION_API.apiBase, { items: hostObjects(extensionConfigFixtures()), failures: [] });
    host.cluster.set("/apis/apps/v1/deployments", { items: [], failures: [] });
    host.cluster.set(APIS.clusterClasses.apiBase, { items: hostObjects(CLASSES), failures: [] });
    runInAction(() => {
      host.context.allNamespaces = ["capi-system", IP_ADDRESSES, HEALTHY, "default"];
      host.context.isLoadingAll = (asked: string[]) => asked.includes("capi-system");
      host.context.isGlobalWatchEnabled = () => true;
      host.context.contextNamespaces = [IP_ADDRESSES];
      host.context.hasSelectedAll = false;
    });
  }

  it("has the sections with neither the metadata nor the events, which are the host's, from the reads of the page while it is mounted, with no store of its own", async () => {
    const built = host.builtStores.length;

    published(sourceWith());
    panel();
    await settle();

    expect(sectionIds()).toEqual(OF_PANEL);
    expect(screen.queryByTestId(EVENTS)).toBeNull();
    expect(host.builtStores).toHaveLength(built);
  });

  it("reads the extension and the classes with stores of its own while no page that reads them is mounted, with the words of the page", async () => {
    const page = shown("discovered");
    const words = () =>
      OF_PANEL.filter((id) => id !== STATUS && id !== CONDITIONS).map((id) => screen.getByTestId(id).textContent);
    const ofPage = words();

    page.unmount();
    serveObjects();
    // The page of another kind: its reads hold no ExtensionConfig.
    const { extensionConfigs: _extensions, extensionClasses: _classes, ...another } = sourceWith();

    published(another);

    const built = host.builtStores.length;
    const doors = viewHostOfMocks();

    panel(doors);
    await settle();

    expect(host.builtStores.length).toBeGreaterThan(built);
    expect(sectionIds()).toEqual(OF_PANEL);
    expect(words()).toEqual(ofPage);
    // It holds the read of the providers of the frame, without which the marks of state would wait for ever.
    expect(heldProvidersRead()?.holders).toBe(1);
    expect(screen.getByTestId("capi-details-health").textContent).toBe("Healthy");
    fireEvent.click(within(screen.getAllByTestId(`${T}-used-by-class`)[0]).getByRole("button"));
    expect(doors.openClusterClass.mock.calls).toEqual([[IP_ADDRESSES, "freelens-capi-plan-discovered"]]);
  });

  // The two ways in which a page reads a kind once and does not follow it (SPEC-0004, P19, P34).
  it.each([
    ["the extensions over the whole cluster", 0, { overWholeCluster: true, followed: false }],
    ["the classes past the budget of the page", 1, { followed: false, pastBudget: true }],
  ])("reads with stores of its own while the page read once, and does not follow, %s", async (_, at, last) => {
    serveObjects();

    const source = sourceWith();
    const { key } = source.kinds()[at];
    const of = source.reads.kinds[key];

    if (of?.last === undefined) throw new Error(`No load of ${key}`);
    published({
      ...source,
      reads: { ...source.reads, kinds: { ...source.reads.kinds, [key]: { ...of, last: { ...of.last, ...last } } } },
    });

    const built = host.builtStores.length;

    panel();
    await settle();

    expect(host.builtStores.length).toBeGreaterThan(built);
    expect(sectionIds()).toEqual(OF_PANEL);
  });

  it("says that it cannot read them where the host registered no API of the kind, with nothing thrown", async () => {
    panel();
    await settle();

    expect(sectionIds()).toEqual([]);
    expect(document.body.textContent).not.toContain("not found");
  });
});
