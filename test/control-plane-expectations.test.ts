// @vitest-environment jsdom

// The expectations that the session of the control planes reads in Freelens (SPEC-0011, "Tests", "In Freelens, on the
// definitions and the fixtures"; P3, P5, P9, P10, P12, P13, P14, P16), written by hand in `control-plane-expectations.ts`,
// checked here against the files of the sets and against what the model, the cells and the sections of the details give
// them with no app, so that a session that does not find them in the page finds a fault of the page, not of its
// expectations. The details are read by the readers of the session, so a test id that a section and its reader do not
// share fails here too.

import { act, cleanup, render } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { createElement } from "react";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import {
  CONTROL_PLANE_STATES,
  CONTROL_PLANES_ORDER,
  EXPECTED_CONTROL_PLANE_DETAILS,
  EXPECTED_CONTROL_PLANES,
  linesOfAvailable,
  membersOfState,
  namedControlPlane,
  templateOfState,
} from "../integration/__tests__/control-plane-expectations";
import {
  controlPlaneDetailsProblems,
  controlPlaneRowProblems,
  membersProblems,
  modelControlPlaneRows,
  modelMembers,
} from "../integration/__tests__/control-planes-checks";
import {
  CONTROL_PLANE_TEMPLATE_SECTIONS,
  controlPlaneRows,
  readControlPlaneSections,
  readMembers,
  readMembersBoxes,
  readTemplateSections,
} from "../integration/__tests__/control-planes-page";
import { indexTree } from "../src/common/views/cluster-tree";
import { controlPlaneRowOf, listedControlPlanesOf, StatusMemo } from "../src/common/views/context";
import { statusCell } from "../src/common/views/control-plane-cells";
import { ControlPlaneDetailsDrawer } from "../src/renderer/details/control-plane-details-drawer";
import { ControlPlaneTemplateDrawerBody } from "../src/renderer/details/control-plane-template-details-drawer";
import { ControlPlanesPage } from "../src/renderer/pages/control-planes-page";
import { locatorOf } from "./dom-locator";
import { CAPTURE, fixtureSet, fixtureSetWithClass, ofKind, STATES } from "./fixture-sets";
import { host, Renderer } from "./freelens-extensions";
import { DEFINITIONS, FakeStore, hostObject, KAMAJI_CONTROL_PLANES, serve, TREE_APIS } from "./host-stores";
import { treeSourceOf } from "./tree-sources";
import { viewHostOfMocks } from "./view-host";
import { hostObjects } from "./view-sources";

import type { Locator } from "playwright";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { KubeObjectData } from "../src/common/status/index";
import type { ShownControlPlane } from "../src/renderer/details/control-plane-details-drawer";

const MINUTE = 60 * 1000;

// The times of a session within the window of 25 minutes after the apply of the fixtures, whose times move to it.
const WINDOW = [1, 12, 24].map((minutes) => CAPTURE + minutes * MINUTE);

const HOLDING = Object.keys(EXPECTED_CONTROL_PLANES);
const KINDS = ["KubeadmControlPlane", "KamajiControlPlane"];

// The objects of a set as a session reads them: created, and deleted for those that are, at the apply, whose moment the
// API server writes in their times, the capture here (SPEC-0002, "Notes and deviations").
function applied(objects: readonly KubeObject[]): KubeObject[] {
  const at = new Date(CAPTURE).toISOString().replace(".000Z", "Z");

  return objects.map((object) => ({
    ...object,
    metadata: {
      ...object.metadata,
      creationTimestamp: at,
      ...(object.metadata.deletionTimestamp === undefined ? {} : { deletionTimestamp: at }),
    },
  }));
}

const EVERY = STATES.flatMap((state) => fixtureSet(state));

const planesOf = (objects: readonly KubeObject[]) => KINDS.flatMap((kind) => ofKind(objects, kind));
const addressOf = ({ metadata }: KubeObject) => `${metadata.namespace}/${metadata.name}`;

describe("the rows that the session of the control planes expects", () => {
  it("are given for every state that holds a control plane, and for no other", () => {
    for (const state of STATES) {
      const names = planesOf(fixtureSet(state)).map(({ metadata }) => metadata.name);

      expect(
        (EXPECTED_CONTROL_PLANES[state] ?? []).map(({ name }) => name).sort(),
        `the control planes of ${state}`,
      ).toEqual(names.sort());
    }
    expect(HOLDING.filter((state) => !STATES.includes(state))).toEqual([]);
    expect(CONTROL_PLANE_STATES.filter((state) => !HOLDING.includes(state))).toEqual([]);
  });

  it("are in the default order of the list, by the Cluster and then by the name, each once (P9)", () => {
    // The host compares the two fields as one text (freelens:packages/core/src/renderer/components/table/sorting.ts).
    const fields = modelControlPlaneRows(EVERY, CAPTURE).map(({ namespace, expected }) => ({
      address: `${namespace}/${expected.name}`,
      sorts: String([expected.cluster, expected.name]),
    }));

    fields.sort((one, other) => (one.sorts < other.sorts ? -1 : 1));
    expect(CONTROL_PLANES_ORDER).toEqual(fields.map(({ address }) => address));
  });

  // The readers of the list keep a row by its namespace and its name.
  it("name no two control planes, of one kind or of two, by one namespace and one name", () => {
    const addresses = planesOf(EVERY).map(addressOf);

    expect(new Set(addresses).size).toBe(addresses.length);
  });

  // At the capture and at the times of the window, each over every set, as the session selects their namespaces.
  const times = [
    { now: CAPTURE, rows: modelControlPlaneRows(EVERY, CAPTURE) },
    ...WINDOW.map((now) => ({ now, rows: modelControlPlaneRows(applied(EVERY), now) })),
  ];

  it.each(HOLDING)(
    "are those that the model and the cells give the control plane of %s, at the capture and at any time of the window of a session",
    (state) => {
      for (const { now, rows } of times) {
        const shown = rows
          .filter(({ namespace }) => namespace === namedControlPlane(state).namespace)
          .map(({ expected }) => expected);

        expect(shown, `${(now - CAPTURE) / MINUTE} minutes after the apply`).toEqual(EXPECTED_CONTROL_PLANES[state]);
      }
    },
  );
});

describe("the names that the session reads in the files", () => {
  it("are the Machines that the model gives the table of the Members, for every KubeadmControlPlane", () => {
    const states = HOLDING.filter((state) => namedControlPlane(state).kind === "KubeadmControlPlane");

    expect(states.length).toBeGreaterThan(1);
    for (const state of states) {
      const members = modelMembers(fixtureSet(state), namedControlPlane(state), CAPTURE).map(({ name }) => name);

      expect(members.sort(), state).toEqual(membersOfState(state).sort());
    }
  });

  it("are the lines of the message of Available that the Status of control-plane-remediating has in its tooltip, the first with the words of the cell (P16)", () => {
    const state = "control-plane-remediating";
    const objects = hostObjects(fixtureSet(state)) as unknown as KubeObjectData[];
    const { namespace, name } = ofKind(fixtureSet(state), "Cluster")[0].metadata;
    const source = treeSourceOf(objects, { cluster: { namespace: namespace ?? "", name } });
    const { context: index } = indexTree(source.clusters, { ...source.objects, clusters: source.clusters });
    const [listed] = listedControlPlanesOf(index);

    if (listed === undefined) throw new Error(`No control plane in ${state}`);

    const lines = linesOfAvailable(state);

    expect(lines).toEqual(
      statusCell(controlPlaneRowOf(index, listed, CAPTURE, new StatusMemo())).lines.map(({ text }) => text),
    );
    expect(lines).toHaveLength(2);
    expect(lines[0]).toContain(EXPECTED_CONTROL_PLANES[state][0].status);
    expect(() => linesOfAvailable("healthy")).toThrow("has no message of Available");
  });

  it("are those of a template of the set, for a control plane that a topology made, and none for another", () => {
    const templates = ofKind(fixtureSet("healthy"), "KubeadmControlPlaneTemplate").map(({ metadata }) => metadata.name);

    expect(templates).toContain(templateOfState("healthy"));
    expect(() => templateOfState("without-topology")).toThrow("was made from no template");
  });
});

// What the views draw after their first render, such as the rows of their tables, each on a turn of its own.
async function settle() {
  for (let turn = 0; turn < 8; turn++) await act(async () => undefined);
}

// The details of the control plane of a state in the drawer of the page, over its set and the class that it names, as a
// locator that the readers of the session take.
async function detailsOf(state: string): Promise<Locator> {
  const set = structuredClone(fixtureSetWithClass(state));
  const [cluster] = ofKind(set, "Cluster");
  const { namespace = "", name } = cluster.metadata;
  const source = treeSourceOf(hostObjects(set) as unknown as KubeObjectData[], { cluster: { namespace, name } });
  const objects = { ...source.objects, clusters: source.clusters };
  const { context: index } = indexTree(source.clusters, objects);
  const [listed] = listedControlPlanesOf(index);

  if (listed === undefined) throw new Error(`No control plane in ${state}`);

  const row = controlPlaneRowOf(index, listed, CAPTURE, new StatusMemo());
  const { container } = render(
    createElement(ControlPlaneDetailsDrawer, {
      address: {
        state: "object",
        group: row.group,
        kind: row.kind,
        namespace: row.object.metadata?.namespace ?? "",
        name: row.object.metadata?.name ?? "",
      },
      state: { state: "control-plane", object: row.object as unknown as ShownControlPlane["object"], row },
      index,
      templates: objects.tree?.providers ?? new Map(),
      host: viewHostOfMocks(),
      close: vi.fn(),
      focusName: vi.fn(),
    }),
  );

  await settle();
  return locatorOf(container);
}

describe("the details that the session of the control planes opens", () => {
  beforeEach(() => {
    vi.setSystemTime(CAPTURE);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("are each of one control plane, of both forms of the details, each once", () => {
    const states = EXPECTED_CONTROL_PLANE_DETAILS.map(({ state }) => state);
    const kinds = new Set(EXPECTED_CONTROL_PLANE_DETAILS.map(({ kind }) => kind));

    expect(new Set(states).size).toBe(states.length);
    expect([...kinds].sort()).toEqual([...KINDS].sort());
    expect(CONTROL_PLANE_STATES.filter((state) => !states.includes(state))).toEqual([]);
  });

  it.each(EXPECTED_CONTROL_PLANE_DETAILS)(
    "are those that the sections draw for the control plane of $state, in their order (P5, P14)",
    async (expected) => {
      // Every section that either form of the details has, so that one too many is seen.
      const read = await readControlPlaneSections(await detailsOf(expected.state), [
        ...new Set(EXPECTED_CONTROL_PLANE_DETAILS.flatMap(({ sections }) => sections)),
      ]);

      expect(controlPlaneDetailsProblems(read, expected)).toEqual([]);
    },
  );

  it("are, for a KubeadmControlPlaneTemplate, its sections in their order (P13)", async () => {
    const [template] = ofKind(fixtureSet("healthy"), "KubeadmControlPlaneTemplate");
    const { namespace = "", name } = template.metadata;
    const group = "controlplane.cluster.x-k8s.io";

    host.reset();
    host.registerApi({
      kind: template.kind,
      apiVersionWithGroup: `${group}/v1beta2`,
      apiBase: `/apis/${group}/v1beta2/kubeadmcontrolplanetemplates`,
      get: async () => hostObject(template as never),
    } as never);

    const { container } = render(
      createElement(ControlPlaneTemplateDrawerBody, {
        address: { group, kind: template.kind, namespace, name },
        host: viewHostOfMocks(),
      }),
    );

    await settle();
    expect(Object.keys(await readTemplateSections(locatorOf(container)))).toEqual([...CONTROL_PLANE_TEMPLATE_SECTIONS]);
  });

  it.each(EXPECTED_CONTROL_PLANE_DETAILS.filter(({ kind }) => kind === "KubeadmControlPlane"))(
    "have the table of the Members that the model gives $state, cell by cell (P10)",
    async (expected) => {
      const read = await readMembers(await detailsOf(expected.state));
      const members = modelMembers(fixtureSetWithClass(expected.state), expected, CAPTURE);

      expect(read.length).toBeGreaterThan(0);
      expect(membersProblems(read, members)).toEqual([]);
      expect(read).toEqual(members);
    },
  );

  it("have no table of the Members for a control plane of another provider (P14)", async () => {
    expect(await readMembers(await detailsOf("kamaji-healthy"))).toEqual([]);
  });
});

// The boxes of the table of the Members (P10). jsdom has no layout: the case gives each element its box.
describe("the boxes that the session of the control planes reads in the table of the Members", () => {
  it("have no part for the empty element that the host puts after the text of a badge with a tooltip, and one for each element drawn", async () => {
    // The cell of the Machine as the host draws it: its badge, whose text is a button, and after it the empty element
    // (freelens:packages/ui-components/tooltip/src/withTooltip.tsx:52-57), a block as wide as the badge, of no height.
    const view = document.createElement("div");

    view.innerHTML = `
      <section data-testid="capi-control-plane-members-box" data-floor="395" data-steps="reasons">
        <div class="TableHead"><div class="TableCell">Machine</div></div>
        <div class="TableRow" data-testid="capi-control-plane-member">
          <div class="TableCell">
            <div data-testid="capi-control-plane-member-name"><button>one-a</button><div></div></div>
          </div>
        </div>
      </section>`;

    let height = 0;
    const rect = vi.spyOn(Element.prototype, "getBoundingClientRect").mockImplementation(function (this: Element) {
      return { left: 10, right: 110, width: 100, height: this.matches("button + div") ? height : 17 } as DOMRect;
    });
    const rects = vi.spyOn(Element.prototype, "getClientRects").mockReturnValue([{}] as unknown as DOMRectList);
    const lines = vi.fn(() => []);

    onTestFinished(() => {
      rect.mockRestore();
      rects.mockRestore();
      Reflect.deleteProperty(Range.prototype, "getClientRects");
    });
    Object.defineProperty(Range.prototype, "getClientRects", { configurable: true, value: lines });

    expect(await readMembersBoxes(locatorOf(view))).toMatchObject({ floor: 395, steps: ["reasons"], overlaps: [] });
    expect(lines).toHaveBeenCalled();

    // The same element, drawn over the name.
    height = 17;
    expect((await readMembersBoxes(locatorOf(view))).overlaps).toEqual([
      'one-a: in the cell Machine, "" -100.0 px after "one-a"',
    ]);
  });
});

// The page of the control planes over the sets of some states, every kind that it lists loaded.
interface Adapter {
  readonly api: { readonly kind: string };
  loadAll(options: unknown): Promise<unknown>;
}

const STORES = {
  Cluster: "clusters",
  KubeadmControlPlane: "kubeadmControlPlanes",
  Machine: "machines",
  MachineHealthCheck: "healthChecks",
} as const;

async function pageOf(states: readonly string[]): Promise<Locator> {
  const objects = states.flatMap((state) => fixtureSet(state));
  const held = (kind: string) => ofKind(objects, kind).map((object) => hostObject(object as never));
  const stores = serve(Object.values(STORES), [...DEFINITIONS, KAMAJI_CONTROL_PLANES]);
  const kamaji = new FakeStore(TREE_APIS.kamajiControlPlanes);
  const selected = states.map((state) => namedControlPlane(state).namespace);
  const param = () => {
    const value = observable.box("");

    return { get: () => value.get(), set: vi.fn(), clear: vi.fn() };
  };

  host.registerApi(TREE_APIS.kamajiControlPlanes, kamaji);
  for (const [kind, name] of Object.entries(STORES)) stores[name]?.set(held(kind));
  kamaji.set(held("KamajiControlPlane"));
  runInAction(() => {
    host.context.contextNamespaces = selected;
    host.context.allNamespaces = [...selected, "default"];
    host.context.hasSelectedAll = false;
  });

  const { container } = render(
    createElement(ControlPlanesPage, {
      params: { cluster: param(), details: param() },
      extension: new Renderer.LensExtension({ name: "@freelensapp/capi-extension" }),
    } as never),
  );
  const load = async (kinds?: readonly string[]) => {
    const calls = vi.mocked(Renderer.Component.KubeObjectListLayout).mock.calls;
    const { store, dependentStores } = calls[calls.length - 1][0] as unknown as {
      store: Adapter;
      dependentStores: Adapter[];
    };

    await act(async () => {
      await Promise.all(
        [store, ...dependentStores]
          .filter(({ api }) => kinds === undefined || kinds.includes(api.kind))
          .map((adapter) =>
            adapter.loadAll({
              namespaces: selected,
              reqInit: { signal: new AbortController().signal },
              onLoadFailure: vi.fn(),
            }),
          ),
      );
    });
  };

  await load();
  // The Clusters name the kind of the control planes of the other provider, whose store the page then loads.
  await load(["KamajiControlPlane"]);
  await settle();
  return locatorOf(container);
}

describe("the rows that the session of the control planes reads in the cells of the page", () => {
  beforeEach(() => {
    host.reset();
    vi.setSystemTime(CAPTURE);
  });

  afterEach(() => {
    cleanup();
    vi.useRealTimers();
  });

  it("are those that it expects, a row stale, one Blocked, one of two versions and those of another provider among them", async () => {
    const states = ["healthy", "paused", "control-plane-single", "upgrading", "kamaji-healthy", "kamaji-deleting"];
    const rows = await controlPlaneRows(await pageOf(states));

    expect(rows.map(({ name }) => name).sort()).toEqual(states.map((state) => namedControlPlane(state).name).sort());
    for (const state of states) {
      const { namespace, name } = namedControlPlane(state);
      const read = rows.find((row) => row.name === name);
      const [expected] = EXPECTED_CONTROL_PLANES[state];

      if (read === undefined) throw new Error(`No row of ${state}`);
      expect(controlPlaneRowProblems(read, expected), state).toEqual([]);
      expect(read, state).toMatchObject({ namespace, clusterIsLink: true });
    }
  });
});
