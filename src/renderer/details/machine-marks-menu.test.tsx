// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { parseDetailsAddress } from "../../common/views/details-address";
import { markActionsOf } from "../../common/views/machine-marks";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { mayWrite, sendWrite } from "../writes/cluster-writes";
import { MachineDetailsDrawer } from "./machine-details-drawer";
import { MACHINE_MARK_ITEMS, MACHINE_MARKS_BUTTON } from "./machine-marks-menu";
import { MACHINE_DELETE, MachineToolbar } from "./machine-toolbar";
import toolbar from "./toolbar-icon.module.scss";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { MachineMark } from "../../common/status/index";
import type { MachineSource } from "./machine-details";

// The menu "More actions" beside the icon Delete (SPEC-0021, P1, P2, P4, H3; U3), over the objects of the fixtures in a
// store that a case changes, with the drawer of the page and the confirmation of the frame. The menu of the host is that of
// the stub, which hears the keys and the clicks where the host does. The module that writes is a mock: the request on the
// wire is the case of its own tests. Why an item is off, and each line of the confirmations, are the cases of
// `machine-marks.test.ts`; where the menu is, those of `machine-toolbar.test.tsx`.

vi.mock("../writes/cluster-writes", () => ({
  ALLOWED_WRITES: [],
  sendWrite: vi.fn(),
  checkWrite: vi.fn(),
  mayWrite: vi.fn(),
}));

// The model of the marks as it is, but for the case where it throws.
vi.mock("../../common/views/machine-marks", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-marks")>();

  return { ...actual, markActionsOf: vi.fn(actual.markActionsOf) };
});

const HEALTHY = "freelens-capi-healthy";
const WORKER = `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
// The one member of its control plane, whose remediation is off.
const LAST = `${HEALTHY}-d2lgq-zqlcx`;

const KEYS = {
  first: "cluster.x-k8s.io/delete-machine",
  remediate: "cluster.x-k8s.io/remediate-machine",
  skip: "cluster.x-k8s.io/skip-remediation",
};
const MARKS = ["first", "remediate", "skip"] as const;

const ONLY_WORDS = "It is the only Machine of its control plane, which cannot replace it.";
const GONE_WORDS = "The Machine is not there any more.";
const DELETING_WORDS = "It is already being deleted.";

type Writable = Record<string, any>;

// The reads of the page over the objects of the healthy Cluster, which a case changes as a watch does.
function readsOver() {
  let objects = fixtureSet("healthy").map((object) => {
    const { metadata, ...rest } = structuredClone(object);

    // The files hold no uid.
    return { ...rest, metadata: { uid: `uid of ${object.kind} ${metadata.name}`, ...metadata } } as KubeObject;
  });
  let options: SourceOptions = {};
  const sourceNow = () => sourceOf(hostObjects(objects), { loaded: [HEALTHY], ...options });
  const now = observable.box(sourceNow(), { deep: false });
  const follow = () => act(async () => runInAction(() => now.set(sourceNow())));
  const source: MachineSource = {
    get reads() {
      return now.get().reads;
    },
    definitions: now.get().definitions,
    clusters: () => now.get().clusters(),
    objects: () => now.get().objects(),
    index: () => now.get().index(),
    kinds: () => now.get().kinds(),
    machines: () => now.get().objects().machines,
    providerObjects: () => new Map(),
  };

  return {
    source,
    changes: (name: string, change: (metadata: Writable) => void) => {
      const { metadata } = objects.find((each) => each.kind === "Machine" && each.metadata.name === name) as Writable;

      metadata.resourceVersion = `${metadata.resourceVersion}1`;
      change(metadata);
      return follow();
    },
    loses: (name: string) => {
      objects = objects.filter((each) => each.metadata.name !== name);
      return follow();
    },
    reads: (next: SourceOptions) => {
      options = next;
      return follow();
    },
  };
}

type Reads = ReturnType<typeof readsOver>;

// The annotations of a Machine: no object at all where none is given.
const annotated = (annotations?: Record<string, string>) => (metadata: Writable) => {
  if (annotations === undefined) delete metadata.annotations;
  else metadata.annotations = annotations;
};
const going = (metadata: Writable) => {
  metadata.deletionTimestamp = new Date(CAPTURE).toISOString();
};

const closeDrawer = vi.fn();

async function shownOver(reads: Reads, name: string, around = (view: React.ReactElement) => view) {
  render(
    around(
      <>
        <ActionDialog />
        <MachineDetailsDrawer
          address={parseDetailsAddress(`${HEALTHY}/${name}`)}
          page={reads.source}
          host={viewHostOfMocks()}
          close={closeDrawer}
          focusName={vi.fn()}
        />
      </>,
    ),
  );
  for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
}

const button = () => screen.getByTestId<HTMLButtonElement>(MACHINE_MARKS_BUTTON);
const item = (mark: MachineMark) => screen.getByTestId(MACHINE_MARK_ITEMS[mark]);
const isOpen = () => screen.queryByTestId(MACHINE_MARK_ITEMS.first) !== null;
const openMenu = () => act(async () => button().click());
const choose = (mark: MachineMark) => act(async () => item(mark).click());
const textById = (id: string | null) => document.getElementById(id ?? "none")?.textContent;
const labels = () => MARKS.map((mark) => textById(item(mark).getAttribute("aria-labelledby")));
const why = (mark: MachineMark) => textById(item(mark).getAttribute("aria-describedby"));
const dialog = () => screen.queryByRole("dialog");
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const stateName = () => screen.getByTestId("capi-action-state").dataset.state;
const stateWords = () => screen.getByTestId("capi-action-state").textContent;

// A key where the focus is: it goes down from the window and up again, and a button that nobody kept it from is pressed,
// as a browser does. With whether it came up to the window, where the drawer hears it.
async function key(code: "Escape" | "Enter" | "Space" | "ArrowUp" | "ArrowDown") {
  const heard = vi.fn();
  const at = document.activeElement as HTMLElement;

  window.addEventListener("keydown", heard);
  await act(async () => {
    const kept = !fireEvent.keyDown(at, { key: code === "Space" ? " " : code, code });

    if (!kept && (code === "Enter" || code === "Space") && at instanceof HTMLButtonElement) at.click();
  });
  window.removeEventListener("keydown", heard);
  return heard.mock.calls.length > 0;
}

beforeEach(() => {
  host.reset();
  closeDrawer.mockReset();
  vi.setSystemTime(CAPTURE);
  vi.mocked(mayWrite).mockReset().mockResolvedValue("allowed");
  vi.mocked(sendWrite).mockReset().mockResolvedValue({ state: "accepted", late: false });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  vi.useRealTimers();
});

describe("the menu of the marks (SPEC-0021, P1, P2)", () => {
  it("has a button beside Delete with the look of it, which says More actions under the pointer and the focus, but over the open menu", async () => {
    await shownOver(readsOver(), WORKER);

    expect(screen.getByRole("button", { name: "More actions" })).toBe(button());
    expect(screen.getByTestId(MACHINE_DELETE).className).toBe(toolbar.toolbarIcon);
    expect([button().className, button().type]).toEqual([toolbar.toolbarIcon, "button"]);
    expect([button().getAttribute("aria-haspopup"), button().getAttribute("aria-expanded")]).toEqual(["menu", "false"]);
    expect(button().querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("more_vert");
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.mouseEnter(button());
    expect(screen.getByRole("tooltip").textContent).toBe("More actions");
    fireEvent.mouseLeave(button());
    act(() => button().focus());
    expect(screen.getByRole("tooltip").textContent).toBe("More actions");
    await openMenu();
    expect([button().getAttribute("aria-expanded"), screen.queryByRole("tooltip")]).toEqual(["true", null]);
    await openMenu();
    expect([isOpen(), button().getAttribute("aria-expanded")]).toEqual([false, "false"]);
    act(() => button().blur());
    expect(screen.queryByRole("tooltip")).toBeNull();
  });

  it("opens in the drawer, with the three marks in their order, each to set", async () => {
    await shownOver(readsOver(), WORKER);
    expect(isOpen()).toBe(false);
    await openMenu();
    expect(screen.getAllByRole("menuitem")).toEqual(MARKS.map(item));
    expect(labels()).toEqual(["Mark to go first", "Force remediation", "Skip remediation"]);
    expect(MARKS.map((mark) => item(mark).closest(".Drawer") !== null)).toEqual([true, true, true]);
    expect(MARKS.map((mark) => item(mark).getAttribute("aria-disabled"))).toEqual([null, null, null]);
  });

  it.each([
    ["first", "Unmark as first to go"],
    ["remediate", "Withdraw the remediation"],
    ["skip", "Stop skipping remediation"],
  ] as const)("turns the item of the mark %s into %s once it is set, whatever its value", async (mark, label) => {
    const reads = readsOver();

    await shownOver(reads, WORKER);
    await openMenu();
    for (const value of ["", "false"]) {
      await reads.changes(WORKER, annotated({ [KEYS[mark]]: value }));
      expect(textById(item(mark).getAttribute("aria-labelledby")), value).toBe(label);
    }
    await reads.changes(WORKER, annotated({}));
    expect(labels()).not.toContain(label);
  });

  it("keeps its clicks from what holds it, on its button, on an item that is on and on one that is off", async () => {
    const outside = vi.fn();

    await shownOver(readsOver(), LAST, (view) => <div onClick={outside}>{view}</div>);
    await openMenu();
    await choose("remediate");
    await choose("skip");
    expect(dialog()).not.toBeNull();
    expect(outside).not.toHaveBeenCalled();
  });

  it("throws alone, and leaves the details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(markActionsOf).mockImplementation(() => {
      throw new Error("no marks");
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      vi.mocked(markActionsOf).mockRestore();
    });
    await shownOver(readsOver(), WORKER);
    expect(document.querySelector(".ErrorBoundary")?.textContent).toContain("no marks");
    expect(screen.getByTestId("capi-machine-section-node")).toBeDefined();
  });
});

describe("the menu by the keyboard alone (SPEC-0021, H3)", () => {
  it("opens, moves by one item at each arrow, and opens one confirmation, named after the item and the Machine", async () => {
    await shownOver(readsOver(), WORKER);
    act(() => button().focus());
    await key("Enter");
    expect(isOpen()).toBe(true);

    const visited: (Element | null)[] = [];

    for (const code of ["ArrowDown", "ArrowDown", "ArrowDown", "ArrowDown", "ArrowUp"] as const) {
      await key(code);
      visited.push(document.activeElement);
    }
    expect(visited).toEqual([item("first"), item("remediate"), item("skip"), item("skip"), item("remediate")]);
    await key("ArrowUp");
    await key("Enter");
    expect(isOpen()).toBe(false);
    expect(screen.getByRole("dialog", { name: `Mark to go first: Machine ${WORKER}` })).toBe(dialog());
  });

  it.each(["Enter", "Space"] as const)("opens one action at an %s, which the host hears twice", async (code) => {
    await shownOver(readsOver(), WORKER);
    await openMenu();
    await choose("skip");

    const before = openedAction()?.id ?? 0;

    act(() => closeAction());
    await openMenu();
    act(() => item("skip").focus());
    await key(code);
    expect(openedAction()?.id).toBe(before + 1);
  });

  it("keeps an item that is off in the order of Tab, with its reason, where Enter, Space and a click do nothing and the menu stays", async () => {
    await shownOver(readsOver(), LAST);
    await openMenu();
    expect([item("remediate").getAttribute("aria-disabled"), item("remediate").tabIndex]).toEqual(["true", 0]);
    expect(why("remediate")).toBe(ONLY_WORDS);
    // The name of the item is its label, and its reason describes it.
    expect(screen.getByRole("menuitem", { name: "Force remediation" })).toBe(item("remediate"));
    await key("ArrowDown");
    await key("ArrowDown");
    expect(document.activeElement).toBe(item("remediate"));
    await key("Enter");
    await key("Space");
    await choose("remediate");
    expect(isOpen()).toBe(true);
    expect(openedAction()).toBeUndefined();
    expect(mayWrite).not.toHaveBeenCalled();
  });

  it("closes alone at an Escape, with the focus back on its button, and the next one closes the drawer", async () => {
    await shownOver(readsOver(), WORKER);
    await openMenu();
    act(() => item("remediate").focus());
    expect(await key("Escape")).toBe(false);
    expect([isOpen(), closeDrawer.mock.calls.length]).toEqual([false, 0]);
    expect(document.activeElement).toBe(button());
    expect(await key("Escape")).toBe(true);
    expect(closeDrawer).toHaveBeenCalledTimes(1);
  });

  it("closes alone at an Escape on its button too", async () => {
    await shownOver(readsOver(), WORKER);
    act(() => button().focus());
    await openMenu();
    expect(await key("Escape")).toBe(false);
    expect(isOpen()).toBe(false);
  });

  it("lets an Escape go on after a click elsewhere closed it", async () => {
    await shownOver(readsOver(), WORKER);
    await openMenu();
    act(() => button().focus());
    await act(async () => screen.getByTestId("capi-machine-section-node").click());
    expect(isOpen()).toBe(false);
    expect(await key("Escape")).toBe(true);
  });
});

describe("the items of a Machine that its view no longer offers (SPEC-0021, P4)", () => {
  it("are all off, each with its reason, in a menu that stays, while it is being deleted", async () => {
    const reads = readsOver();

    await shownOver(reads, WORKER);
    await openMenu();
    await reads.changes(WORKER, going);
    expect(MARKS.map(why)).toEqual([DELETING_WORDS, DELETING_WORDS, DELETING_WORDS]);
  });

  it("are all off once it could not be read again, and once it is gone", async () => {
    const reads = readsOver();
    const notRead = "The Machine could not be read again, so what this rests on is not known.";

    await shownOver(reads, WORKER);
    act(() => button().focus());
    await openMenu();
    await reads.reads({ pending: ["machines"] });
    expect(MARKS.map(why)).toEqual([notRead, notRead, notRead]);
    await reads.reads({});
    expect(MARKS.map(why)).toEqual([undefined, undefined, undefined]);
    await reads.loses(WORKER);
    expect(MARKS.map(why)).toEqual([GONE_WORDS, GONE_WORDS, GONE_WORDS]);
    expect(document.activeElement).toBe(button());
  });

  it("hold no word of the Machine that the same drawer showed before", async () => {
    const { source } = readsOver();
    const { rerender } = render(<MachineToolbar source={source} namespace={HEALTHY} name={LAST} />);

    await openMenu();
    expect(why("remediate")).toBe(ONLY_WORDS);
    rerender(<MachineToolbar source={source} namespace={HEALTHY} name="no-such-machine" />);
    expect(screen.queryByTestId(MACHINE_MARKS_BUTTON)).toBeNull();
    rerender(<MachineToolbar source={source} namespace={HEALTHY} name={WORKER} />);
    expect(isOpen()).toBe(false);
    await openMenu();
    expect(why("remediate")).toBeUndefined();
  });
});

describe("the confirmation of a mark (SPEC-0021, P3, P4)", () => {
  async function openedOn(mark: MachineMark, annotations?: Record<string, string>) {
    const reads = readsOver();

    await reads.changes(WORKER, annotated(annotations));
    await shownOver(reads, WORKER);
    await openMenu();
    await choose(mark);
    return reads;
  }

  const target = {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "machines",
    kind: "Machine",
    namespace: HEALTHY,
    name: WORKER,
    uid: `uid of Machine ${WORKER}`,
  };

  it.each([
    ["the first annotation of the Machine", "first", undefined, { from: null, to: "", bare: true }],
    ["one beside others", "skip", { other: "x" }, { from: null, to: "", bare: false }],
    ["one off, which is set with an empty value", "first", { [KEYS.first]: "" }, { from: "", to: null, bare: false }],
    ["one off, with the value that it has", "skip", { [KEYS.skip]: "yes" }, { from: "yes", to: null, bare: false }],
  ] as const)("asks for %s in one write, by the uid of the Machine", async (_what, mark, annotations, change) => {
    await openedOn(mark, annotations);
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    await act(async () => confirm().click());
    expect(vi.mocked(sendWrite).mock.calls).toEqual([[{ verb: "annotate", target, key: KEYS[mark], ...change }]]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toHaveLength(1);
    expect(document.activeElement).toBe(button());
  });

  it("asks for the name of the Machine to force its remediation", async () => {
    await openedOn("remediate");
    expect([stateName(), confirm().disabled]).toEqual(["name-to-type", true]);
    fireEvent.change(screen.getByTestId("capi-action-name"), { target: { value: WORKER } });
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
  });

  it("gives the focus back to the button of the menu when it is left, and sends nothing", async () => {
    await openedOn("first");
    await act(async () => screen.getByTestId("capi-action-cancel").click());
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it("follows the Machine: marked by somebody meanwhile, no more, and being deleted", async () => {
    const reads = await openedOn("first");

    await reads.changes(WORKER, annotated({ [KEYS.first]: "" }));
    expect([stateName(), confirm().disabled]).toEqual(["changed", true]);
    expect(stateWords()).toContain("Somebody marked it meanwhile.");
    // The action is the one that was chosen, not the one that the item offers now.
    expect(screen.getByRole("dialog", { name: `Mark to go first: Machine ${WORKER}` })).toBe(dialog());
    await reads.changes(WORKER, annotated());
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    await reads.changes(WORKER, going);
    expect(stateWords()).toContain(DELETING_WORDS);
    await act(async () => confirm().click());
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it("is off while the Machine cannot be read again, and is gone with it, also under the same name", async () => {
    const reads = await openedOn("skip");

    await reads.reads({ pending: ["machines"] });
    expect(confirm().disabled).toBe(true);
    expect(stateWords()).toContain("The Machine could not be read again");
    await reads.reads({});
    expect(confirm().disabled).toBe(false);
    await reads.changes(WORKER, (metadata) => {
      metadata.uid = "another-uid";
    });
    expect([stateName(), confirm().disabled]).toEqual(["gone", true]);
    // What it would write is still the mark of the one that it was opened on.
    expect(
      openedAction()
        ?.action.plan(undefined)
        .writes.map((write) => write.target),
    ).toEqual([target]);
    await act(async () => confirm().click());
    expect(sendWrite).not.toHaveBeenCalled();
    await reads.loses(WORKER);
    expect(stateWords()).toContain(GONE_WORDS);
  });
});
