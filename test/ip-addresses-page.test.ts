// @vitest-environment jsdom

// The readers of the page of the IP addresses and of that of the runtime extensions that the sessions run in the frame
// (SPEC-0015, "Tests"), on the pages that the extension renders over the fixtures: a value written by hand that is wrong,
// and a test id that a view and its reader do not share, fail here, with no app. What the details show is in
// `ip-address-expectations.test.ts` and in `extension-config-expectations.test.ts`.

import { act, cleanup, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ipamPoolDefinitions } from "../e2e/scripts/manifests.mts";
import { parseDocuments } from "../e2e/scripts/yaml.mts";
import { EXPECTED_EXTENSION_CONFIGS, SELECTED_NAMESPACE } from "../integration/__tests__/extension-config-expectations";
import {
  claimsInTheDefaultOrder,
  EXPECTED_IP_ADDRESS_CLAIMS,
  EXPECTED_UNCLAIMED,
  IP_ADDRESSES_STATE,
} from "../integration/__tests__/ip-address-expectations";
import { claimListProblems, extensionListProblems } from "../integration/__tests__/ip-addresses-checks";
import {
  drawnIn,
  IP_ADDRESS_COLUMNS,
  IP_ADDRESS_DRAWER,
  ipAddressClaimAddresses,
  ipAddressDetailsOf,
  ipAddressRows,
  readIPAddressSections,
  sectionsIn,
  tooltipsIn,
  unclaimedNotice,
} from "../integration/__tests__/ip-addresses-page";
import { cutCellsIn, listBoxesIn } from "../integration/__tests__/list-page";
import {
  EXTENSION_CONFIG_COLUMNS,
  EXTENSION_CONFIG_LIST,
  extensionConfigDetailsOf,
  extensionConfigRows,
  readExtensionConfigSections,
} from "../integration/__tests__/runtime-extensions-page";
import { linesOfTooltip } from "../integration/__tests__/tree-page";
import { IPAddressesPage } from "../src/renderer/pages/ip-addresses-page-v1beta2";
import { RuntimeExtensionsPage } from "../src/renderer/pages/runtime-extensions-page-v1beta2";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, ofKind } from "./fixture-sets";
import { host, Renderer } from "./freelens-extensions";
import { DEFINITIONS, definition, FakeStore, hostObject, serve, TREE_APIS } from "./host-stores";
import { extensionConfigFixtures, POOL_GROUP } from "./view-sources";

import type { Renderer as Extensions } from "@freelensapp/extensions";

import type { Frame } from "playwright";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { HostObject } from "./host-stores";

type Fields = Record<string, unknown>;

interface Adapter {
  api: { kind: string };
  loadAll(opts: unknown): Promise<unknown>;
}

interface LayoutProps {
  store: Adapter;
  dependentStores: Adapter[];
  items: HostObject[];
  sortingCallbacks: Record<string, (item: HostObject) => string | number | (string | number)[]>;
  renderTableHeader: { title?: { props?: { children?: unknown } } | string }[];
  tableProps: { sortByDefault: { sortBy: string } };
}

const layout = Renderer.Component.KubeObjectListLayout;
const EXTENSION = new Renderer.LensExtension({
  name: "@freelensapp/capi-extension",
}) as unknown as Extensions.LensExtension;

const lastLayout = () => layout.mock.calls.at(-1)?.[0] as unknown as LayoutProps;
const objectOf = (object: KubeObject) => hostObject(object as unknown as Fields);
const frame = () => locatorOf(document.body) as unknown as Frame;

function paramOf(initial = "") {
  const value = observable.box(initial);

  return { get: () => value.get(), set: vi.fn(), clear: vi.fn() };
}

// Loads the stores of a page as the host does, those of the rows first, which name the kinds of the pools.
async function loadEvery(namespaces: readonly string[]) {
  for (const ofRows of [true, false]) {
    const { store, dependentStores } = lastLayout();

    await act(async () => {
      await Promise.all(
        (ofRows ? [store] : dependentStores).map((adapter) =>
          adapter.loadAll({ namespaces, reqInit: { signal: new AbortController().signal }, onLoadFailure: vi.fn() }),
        ),
      );
    });
  }
}

function select(namespaces: readonly string[]) {
  runInAction(() => {
    host.context.contextNamespaces = [...namespaces];
    host.context.allNamespaces = [...namespaces, "default"];
    host.context.hasSelectedAll = false;
  });
}

// The page of the IP addresses over these objects, every store loaded.
async function openedAddresses(objects: readonly KubeObject[] = fixtureSet("ip-addresses"), details = "") {
  const pools = ipamPoolDefinitions().map((text) => (parseDocuments(text) as Fields[])[0]);
  const { clusters, machines } = serve(undefined, [
    ...DEFINITIONS,
    definition("ipaddressclaims.ipam.cluster.x-k8s.io", "ipam.cluster.x-k8s.io", "IPAddressClaim"),
    ...pools.map(hostObject),
  ]);
  const poolApi = (kind: string, plural: string) => ({
    kind,
    apiVersionWithGroup: `${POOL_GROUP}/v1alpha1`,
    apiBase: `/apis/${POOL_GROUP}/v1alpha1/${plural}`,
    isNamespaced: true,
  });

  clusters?.set(ofKind(objects, "Cluster").map(objectOf));
  machines?.set(ofKind(objects, "Machine").map(objectOf));
  for (const api of [
    TREE_APIS.ipAddressClaims,
    TREE_APIS.ipAddresses,
    poolApi("AddressPool", "addresspools"),
    poolApi("PrefixPool", "prefixpools"),
  ]) {
    const store = new FakeStore(api);

    store.set(ofKind(objects, api.kind).map(objectOf));
    host.registerApi(api, store);
  }
  select([IP_ADDRESSES_STATE]);
  render(
    createElement(IPAddressesPage, {
      params: { details: paramOf(details), cluster: paramOf() },
      extension: EXTENSION,
    } as never),
  );
  await loadEvery([IP_ADDRESSES_STATE]);
  return locatorOf(screen.getByTestId("capi-ip-addresses-page"));
}

// The page of the runtime extensions over those of the fixtures.
async function openedExtensions(details = "") {
  const api = {
    kind: "ExtensionConfig",
    apiVersionWithGroup: "runtime.cluster.x-k8s.io/v1beta2",
    apiBase: "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs",
    apiResource: "extensionconfigs",
    isNamespaced: false,
  };
  const { clusterClasses } = serve(undefined, [
    ...DEFINITIONS,
    definition("extensionconfigs.runtime.cluster.x-k8s.io", "runtime.cluster.x-k8s.io", "ExtensionConfig"),
  ]);
  const store = new FakeStore(api);

  store.set(extensionConfigFixtures().map(objectOf));
  host.registerApi(api, store);
  clusterClasses?.set(ofKind(fixtureSet("ip-addresses"), "ClusterClass").map(objectOf));
  runInAction(() => {
    host.namespaceStore.items = [IP_ADDRESSES_STATE, SELECTED_NAMESPACE, "default"].map((name) => ({
      getName: () => name,
      metadata: { name, labels: { "kubernetes.io/metadata.name": name } },
    }));
  });
  select([IP_ADDRESSES_STATE]);
  render(
    createElement(RuntimeExtensionsPage, { params: { details: paramOf(details) }, extension: EXTENSION } as never),
  );
  await loadEvery([IP_ADDRESSES_STATE]);
  return locatorOf(screen.getByTestId("capi-runtime-extensions-page"));
}

// The rows that a reader gives, in the order in which the table of the host sorts them by the default column of the page,
// the keys of two rows compared element by element (freelens:packages/core/src/renderer/components/table/sorting.ts:11-52,
// at v2.2.0): the layout of the stub draws them as the store holds them.
function inTheOrderOfTheHost<Row extends { readonly name: string }>(rows: readonly Row[]): Row[] {
  const { items, sortingCallbacks, tableProps } = lastLayout();
  const keysOf = (row: Row) => {
    const item = items.find((each) => each.getName() === row.name);

    return item === undefined ? [] : [sortingCallbacks[tableProps.sortByDefault.sortBy](item)].flat();
  };

  return [...rows].sort((one, other) => {
    const [keys, others] = [keysOf(one), keysOf(other)];
    const at = keys.findIndex((key, index) => key !== others[index]);

    return at === -1 ? 0 : keys[at] < others[at] ? -1 : 1;
  });
}

// The lines of the tooltip of each cell that an expectation names, as the reader of the sessions reads them.
async function tooltipsOf(
  prefix: string,
  rows: readonly { readonly name: string; readonly tooltips: Readonly<Record<string, readonly string[]>> }[],
) {
  const read: Record<string, Record<string, string[]>> = {};

  for (const { name, tooltips } of rows) {
    const row = screen
      .getAllByTestId("host-row")
      .find((each) => within(each).getByTestId(`${prefix}-name`).textContent === name);

    if (row === undefined) throw new Error(`No row ${name}`);
    read[name] = {};
    for (const column of Object.keys(tooltips)) {
      read[name][column] = await linesOfTooltip(locatorOf(within(row).getByTestId(`${prefix}-${column}-tooltip`)));
    }
  }
  return read;
}

const expectedTooltips = (rows: Parameters<typeof tooltipsOf>[1]) =>
  Object.fromEntries(rows.map(({ name, tooltips }) => [name, tooltips]));

// The class of the title of a drawer is the host's, which the stub leaves out.
function titled() {
  screen.getByTestId("host-drawer-title").classList.add("drawer-title-text");
}

beforeEach(() => {
  host.reset();
  layout.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the page of the IP addresses as the sessions read it", () => {
  it("has the row of every claim of the fixtures, in the default order by the times of their files", async () => {
    const page = await openedAddresses();
    const rows = inTheOrderOfTheHost(await ipAddressRows(page));
    const claims = ofKind<KubeObject>(fixtureSet("ip-addresses"), "IPAddressClaim");

    expect(rows.map(({ name }) => name)).toEqual(claimsInTheDefaultOrder(claims));
    expect((await ipAddressClaimAddresses(page)).sort()).toEqual(
      EXPECTED_IP_ADDRESS_CLAIMS.map(({ name }) => `${IP_ADDRESSES_STATE}/${name}`).sort(),
    );
  });

  it("has each row as the session expects it, in the default order, for the claims of one apply, which have the same time of creation", async () => {
    const objects = structuredClone(fixtureSet("ip-addresses")) as KubeObject[];

    for (const { metadata } of objects) metadata.creationTimestamp = "2025-12-31T23:59:00Z";

    const rows = inTheOrderOfTheHost(await ipAddressRows(await openedAddresses(objects)));

    expect(
      claimListProblems(
        rows,
        EXPECTED_IP_ADDRESS_CLAIMS,
        claimsInTheDefaultOrder(ofKind<KubeObject>(objects, "IPAddressClaim")),
      ),
    ).toEqual([]);
  });

  it("has the mark of stale on the claims of a paused Cluster alone", async () => {
    const objects = structuredClone(fixtureSet("ip-addresses")) as KubeObject[];

    for (const { spec } of ofKind<KubeObject & { spec: Fields }>(objects, "Cluster")) spec.paused = true;

    const rows = await ipAddressRows(await openedAddresses(objects));
    const staleOf = (name: string) => rows.find((row) => row.name === name)?.stale;

    expect([staleOf("by-label"), staleOf("no-cluster")]).toEqual([true, false]);
  });

  it("says in the tooltips of its cells what the session expects", async () => {
    await openedAddresses();
    expect(await tooltipsOf("capi-ip-address-claim", EXPECTED_IP_ADDRESS_CLAIMS)).toEqual(
      expectedTooltips(EXPECTED_IP_ADDRESS_CLAIMS),
    );
  });

  it("shows the notice of the addresses with no claim that the session expects, and none once each has its claim", async () => {
    expect(await unclaimedNotice(await openedAddresses())).toEqual(EXPECTED_UNCLAIMED);
    cleanup();
    host.reset();

    const claimed = fixtureSet("ip-addresses").filter(
      ({ kind, metadata }) => kind !== "IPAddress" || !["orphan", "other"].includes(metadata.name ?? ""),
    );

    expect(await unclaimedNotice(await openedAddresses(claimed))).toBeNull();
  });

  it("opens in one drawer the details of a claim and those of an address, which the reader tells apart by their title", async () => {
    await openedAddresses(undefined, `address/${IP_ADDRESSES_STATE}/other`);
    titled();
    expect(await frame().getByTestId(IP_ADDRESS_DRAWER).count()).toBe(1);

    const address = await ipAddressDetailsOf(frame(), `address/${IP_ADDRESSES_STATE}/other`);

    expect((await readIPAddressSections(address, "the address")).texts.address).toContain("Family: IPv4");
    cleanup();
    host.reset();
    await openedAddresses(undefined, `${IP_ADDRESSES_STATE}/fulfilled`);
    titled();

    const claim = await ipAddressDetailsOf(frame(), `${IP_ADDRESSES_STATE}/fulfilled`);

    expect((await readIPAddressSections(claim, "the claim")).texts.address).toContain("IPAddress: fulfilled");
  });
});

describe("the page of the runtime extensions as the sessions read it", () => {
  it("has the row of every ExtensionConfig of the fixtures, each as the session expects it, in the default order", async () => {
    const rows = inTheOrderOfTheHost(await extensionConfigRows(await openedExtensions()));

    expect(extensionListProblems(rows, EXPECTED_EXTENSION_CONFIGS)).toEqual([]);
  });

  it("says in the tooltips of its cells what the session expects", async () => {
    await openedExtensions();
    expect(await tooltipsOf("capi-extension", EXPECTED_EXTENSION_CONFIGS)).toEqual(
      expectedTooltips(EXPECTED_EXTENSION_CONFIGS),
    );
  });

  it("opens the details that the reader finds, with their sections", async () => {
    await openedExtensions("with-settings");
    titled();

    const view = await extensionConfigDetailsOf(frame(), "with-settings");

    expect((await readExtensionConfigSections(view, "the details")).texts["setting-keys"]).toContain("logLevel");
  });
});

describe("the parts that the readers share", () => {
  it("give no row for a list that says why it has none, in the words of the page, of the host or of a notice", async () => {
    const pages = [
      ["capi-ip-addresses", ipAddressRows],
      ["capi-runtime-extensions", extensionConfigRows],
    ] as const;

    for (const [pageTestId, rowsOf] of pages) {
      for (const none of [
        `<div data-testid="${pageTestId}-empty">None</div>`,
        '<div class="NoItems">No items</div>',
        '<div data-testid="capi-notice-refused">Refused</div>',
      ]) {
        document.body.innerHTML = `<div data-testid="page"><div class="ItemListLayout">${none}</div></div>`;
        expect(await rowsOf(locatorOf(document.body).getByTestId("page"))).toEqual([]);
      }
    }
    document.body.innerHTML = "";
  });

  it("read a section line by line: the rows by their names, a table by its cells, a text alone, with no title and no control", () => {
    const view = document.createElement("div");

    view.innerHTML = `
      <div data-testid="capi-x-section-first">
        <div class="DrawerTitle">First</div>
        <p>A remark</p>
        <div class="DrawerItem"><span class="name">Address</span><span class="value">10.0.0.1<button data-testid="x-copy">copy</button></span></div>
        <div class="Table"><div class="TableHead"><div class="TableCell">Name</div><div class="TableCell">Hook</div></div>
        <div class="TableRow"><div class="TableCell">one<i class="Icon">copy</i></div><div class="TableCell">Two</div></div></div>
      </div>
      <div data-testid="capi-x-section-second-part"></div>`;
    expect(sectionsIn(view)).toEqual([
      { name: "first", text: "A remark\nAddress: 10.0.0.1\nName | Hook\none | Two" },
      { name: "second-part", text: "" },
    ]);
  });

  it("read once, whole, a row that holds other rows", () => {
    const view = document.createElement("div");

    view.innerHTML = `
      <div data-testid="capi-x-section-first">
        <div class="DrawerItem"><span class="name">Keys</span><span class="value">2 <span class="DrawerItem">inside</span></span></div>
      </div>`;
    expect(sectionsIn(view)).toEqual([{ name: "first", text: "Keys: 2 inside" }]);
  });

  it("give what a frame draws with its attributes, without the details of the host and the scripts", () => {
    const body = document.createElement("div");

    body.innerHTML = `<p title="in-a-title">in-a-text</p><a href="/in-a-link">x</a>
      <div class="KubeObjectDetails">of-the-host</div><script>in-a-script</script>`;

    const drawn = drawnIn(body);

    for (const found of ["in-a-title", "in-a-text", "in-a-link"]) expect(drawn).toContain(found);
    for (const left of ["of-the-host", "in-a-script"]) expect(drawn).not.toContain(left);
    expect(body.textContent).toContain("of-the-host");
  });

  it("give every tooltip of a view, as it is written, each drawn only while the pointer is over its target", async () => {
    const view = document.createElement("div");

    for (const words of ["first", "second"]) {
      const target = document.createElement("span");
      const tooltip = document.createElement("div");

      target.id = `tooltip_target_${words}`;
      tooltip.setAttribute("role", "tooltip");
      tooltip.title = `the title of the ${words}`;
      target.addEventListener("mouseenter", () => document.body.append(tooltip));
      target.addEventListener("mouseleave", () => tooltip.remove());
      view.append(target);
    }
    view.append(document.createElement("span"));
    document.body.append(view);

    const { targets, tooltips } = await tooltipsIn(view);

    expect(targets).toBe(2);
    expect(tooltips.map((tooltip) => /title="([^"]*)"/.exec(tooltip)?.[1])).toEqual([
      "the title of the first",
      "the title of the second",
    ]);
    expect(document.querySelectorAll('[role="tooltip"]')).toHaveLength(0);
    view.remove();
  });

  it("read of a list the width of each column, the rows that it cuts and whether it scrolls sideways", () => {
    const page = document.createElement("div");
    const cell = (text: string, inside = text) => `<div class="TableCell" title="${text}">${inside}</div>`;

    // The host writes the arrow of a sort as a text beside the title, and the namespaces of its filter over the list.
    page.innerHTML = `<div class="ItemListLayout">
      <div class="header"><p class="namespaces">Namespace: one</p></div>
      <div class="TableHead">${cell("Name", 'Name<i class="Icon">arrow_drop_down</i>')}${cell("Condition")}<div class="TableCell"></div></div>
      <div class="TableRow">${cell("one")}${cell("Healthy", '<b data-word="Healthy">Healthy</b>')}<div class="TableCell"></div></div>
      <div class="TableRow">${cell("two")}${cell("Unhealthy", '<b data-word="Unhealthy">Unhealthy</b>')}<div class="TableCell"></div></div>
    </div>`;
    document.body.append(page);

    // jsdom lays nothing out: a letter is 7 px wide, and a cell of 60 px holds its text or cuts it.
    for (const element of page.querySelectorAll<HTMLElement>("*")) {
      const letters = (element.textContent ?? "").replace("arrow_drop_down", "").length * 7;
      const isCell = element.classList.contains("TableCell");
      const width = isCell ? 60 : letters;

      element.getBoundingClientRect = () => ({ width, height: letters === 0 ? 0 : 20, right: width }) as DOMRect;
      Object.defineProperty(element, "clientWidth", { value: width, configurable: true });
      Object.defineProperty(element, "scrollWidth", { value: isCell ? Math.max(width, letters) : width });
      if (isCell) {
        element.style.overflowX = "hidden";
        element.style.textOverflow = element.textContent === "Condition" ? "clip" : "ellipsis";
      }
    }

    // The empty block that the host draws after the text of a badge with a tooltip: as wide as the badge, and of no height.
    const empty = document.createElement("div");

    empty.style.overflowX = "auto";
    empty.getBoundingClientRect = () => ({ width: 30, height: 0, right: 30 }) as DOMRect;
    Object.defineProperty(empty, "scrollWidth", { value: 90 });
    Object.defineProperty(empty, "clientWidth", { value: 30 });

    const clipped = empty.cloneNode() as HTMLElement;

    clipped.style.overflowX = "hidden";
    clipped.getBoundingClientRect = empty.getBoundingClientRect;
    Object.defineProperty(clipped, "scrollWidth", { value: 90 });
    Object.defineProperty(clipped, "clientWidth", { value: 30 });
    page.querySelector(".TableRow .TableCell")?.append(empty, clipped);

    const namespaces = page.querySelector<HTMLElement>(".namespaces") as HTMLElement;

    namespaces.style.overflowX = "scroll";
    Object.defineProperty(namespaces, "clientWidth", { value: 50 });
    expect(listBoxesIn(page)).toEqual({
      columns: [
        { title: "Name", width: 60, cut: [], cutWithNoEllipsis: [] },
        {
          title: "Condition",
          width: 60,
          cut: ["the head", "two"],
          cutWithNoEllipsis: ["the head"],
        },
      ],
      scrolls: false,
    });

    const list = page.querySelector<HTMLElement>(".ItemListLayout") as HTMLElement;

    list.style.overflowX = "auto";
    expect(listBoxesIn(page).scrolls).toBe(false);
    Object.defineProperty(list, "clientWidth", { value: 50 });
    expect(listBoxesIn(page).scrolls).toBe(true);
    page.remove();
  });
});

describe("the cells that a list keeps", () => {
  it("are told by the object of their row, whose attribute each kind names", () => {
    const row = document.createElement("div");

    row.innerHTML = '<button data-capi-extension-config="discovered">discovered</button>';
    expect(cutCellsIn([row], { ...EXTENSION_CONFIG_LIST, whole: [], word: ["health"] })).toEqual([
      { address: "discovered", cell: "health", text: "no such cell" },
    ]);
  });
});

describe("the columns that the sessions expect", () => {
  const titlesOf = () =>
    lastLayout()
      .renderTableHeader.map(({ title }) => {
        const { container } = render(createElement("div", null, title as never));

        for (const tooltip of container.querySelectorAll("[hidden]")) tooltip.remove();
        return (container.textContent ?? "").trim();
      })
      .filter((title) => title !== "");

  it("are those of the page of the IP addresses and of that of the runtime extensions, in their order", async () => {
    await openedAddresses();
    expect(titlesOf()).toEqual([...IP_ADDRESS_COLUMNS]);
    cleanup();
    host.reset();
    await openedExtensions();
    expect(titlesOf()).toEqual([...EXTENSION_CONFIG_COLUMNS]);
  });
});
