// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { CAPTURE, fixtureSet } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { viewHostOfMocks } from "../../../test/view-host";
import { hostObjects, sourceOf } from "../../../test/view-sources";
import { indexContext } from "../../common/views/context";
import { parseDetailsAddress } from "../../common/views/details-address";
import { machineActionsOf } from "../../common/views/machine-actions";
import { addressOf, parseNodeAddress } from "../../common/views/tree-address";
import { publishPageSource } from "../reads/cluster-source";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { mayWrite, sendWrite } from "../writes/cluster-writes";
import { MachinePanel } from "./machine-details";
import { MachineDetailsDrawer } from "./machine-details-drawer";
import { MACHINE_MARKS_BUTTON } from "./machine-marks-menu";
import { MACHINE_DELETE, MachineToolbar } from "./machine-toolbar";
import { TreeDetailsDrawer } from "./tree-details-drawer";

import type { KubeObject } from "../../../e2e/scripts/fixtures.mts";
import type { SourceOptions } from "../../../test/view-sources";
import type { Machine } from "../api/machine/machine-v1beta2";
import type { MessageLinks } from "./cluster-details-v1beta2";
import type { MachineSource } from "./machine-details";

// The icon Delete in the toolbar of the two drawers that show a Machine (SPEC-0021, P1, P3, P4, P6; U3), over the
// objects of the fixtures in a store that a case changes, with the confirmation of the frame as it is. The module that
// writes is a mock: the request on the wire is the case of its own tests. Who may be deleted, and each line of the
// confirmation, are the cases of `machine-actions.test.ts`. The menu of the marks is beside the icon wherever the icon is,
// which these cases hold; what it does is in `machine-marks-menu.test.tsx`.

vi.mock("../writes/cluster-writes", () => ({
  ALLOWED_WRITES: [],
  sendWrite: vi.fn(),
  checkWrite: vi.fn(),
  mayWrite: vi.fn(),
}));

// The model of the actions as it is, but for the case where it throws.
vi.mock("../../common/views/machine-actions", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../../common/views/machine-actions")>();

  return { ...actual, machineActionsOf: vi.fn(actual.machineActionsOf) };
});

const HEALTHY = "freelens-capi-healthy";
const WORKER = `${HEALTHY}-md-0-m9x7h-m5gtb-2xxxg`;
const OTHER_WORKER = `${HEALTHY}-md-0-m9x7h-m5gtb-5pzv9`;
const LAST = `${HEALTHY}-d2lgq-zqlcx`;
// Three members, of which v5j8k alone is not healthy.
const THREE = "freelens-capi-control-plane-remediating";
const MEMBER = `${THREE}-r8m2q-v5j8k`;
const GOOD_MEMBER = `${THREE}-r8m2q-f2n9s`;

const LAST_WORDS =
  "It is the last control plane Machine: the workload cluster would be lost with it. To remove the cluster, delete the Cluster.";
const GONE_WORDS = "The Machine is not there any more.";
const DELETING_WORDS = "It is already being deleted.";

type Writable = Record<string, any>;

// The reads of a view over the objects of a fixture set, which a case changes as a watch does.
function readsOver(state: string) {
  const namespace = state === "healthy" ? HEALTHY : THREE;
  // The files hold no uid, and one of each reading would be another object.
  let objects = fixtureSet(state).map((object) => {
    const { metadata, ...rest } = structuredClone(object);

    return { ...rest, metadata: { uid: `uid of ${object.kind} ${metadata.name}`, ...metadata } } as KubeObject;
  });
  let options: SourceOptions = {};
  const sourceNow = () => sourceOf(hostObjects(objects), { loaded: [namespace], ...options });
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
    namespace,
    uidOf: (name: string) =>
      objects.find((each) => each.kind === "Machine" && each.metadata.name === name)?.metadata.uid,
    changes: (name: string, change: (machine: Writable) => void) => {
      const machine = objects.find((each) => each.kind === "Machine" && each.metadata.name === name) as Writable;

      machine.metadata.resourceVersion = `${machine.metadata.resourceVersion}1`;
      change(machine);
      return follow();
    },
    loses: (name: string, kind = "Machine") => {
      objects = objects.filter((each) => each.kind !== kind || each.metadata.name !== name);
      return follow();
    },
    reads: (next: SourceOptions) => {
      options = next;
      return follow();
    },
  };
}

type Reads = ReturnType<typeof readsOver>;

const etcdOf = (status: string) => (machine: Writable) => {
  machine.status.conditions.find((each: Writable) => each.type === "EtcdMemberHealthy").status = status;
};

function pageView({ source, namespace }: Reads, name: string) {
  return (
    <>
      <ActionDialog />
      <MachineDetailsDrawer
        address={parseDetailsAddress(name === "" ? "" : `${namespace}/${name}`)}
        page={source}
        host={viewHostOfMocks()}
        close={vi.fn()}
        focusName={vi.fn()}
      />
    </>
  );
}

const LINKS: MessageLinks = {
  target: () => ({ form: "text" }),
  openCluster: () => undefined,
  openNode: () => undefined,
};

// The read of the tree gives its index no Cluster, as every view of one Cluster (`cluster-namespace-read.ts`).
function treeSourceOf(source: MachineSource): MachineSource {
  const objects = () => {
    const { clusters: _, ...rest } = source.objects();

    return rest;
  };

  return { ...source, reads: source.reads, objects, index: () => indexContext(objects()) };
}

function treeView({ source, namespace }: Reads, details: string) {
  return (
    <>
      <ActionDialog />
      <TreeDetailsDrawer
        address={parseNodeAddress(details)}
        // The toolbar follows the address and the reads alone.
        contentOf={() => ({ state: "loading" })}
        namespace={namespace}
        name={namespace}
        source={treeSourceOf(source)}
        host={viewHostOfMocks()}
        links={LINKS}
        openNode={vi.fn()}
        close={vi.fn()}
      />
    </>
  );
}

const machineNode = (name: string) => addressOf("cluster.x-k8s.io", "Machine", name);

async function settle() {
  for (let turn = 0; turn < 4; turn++) await act(async () => undefined);
}

async function shown(view: React.ReactElement) {
  const { rerender } = render(view);

  await settle();
  return {
    becomes: async (next: React.ReactElement) => {
      rerender(next);
      await settle();
    },
  };
}

const icon = () => screen.getByTestId<HTMLButtonElement>(MACHINE_DELETE);
// The menu of the marks is there when the icon is, and not when it is not.
const noIcon = () => {
  const missing = [MACHINE_DELETE, MACHINE_MARKS_BUTTON].map((id) => screen.queryByTestId(id) === null);

  expect(missing[1]).toBe(missing[0]);
  return missing[0];
};
const why = () => document.getElementById(icon().getAttribute("aria-describedby") ?? "")?.textContent;
const press = () => act(async () => icon().click());
const dialog = () => screen.queryByRole("dialog");
const nameField = () => screen.getByTestId<HTMLInputElement>("capi-action-name");
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const stateName = () => screen.getByTestId("capi-action-state").dataset.state;
const stateWords = () => screen.getByTestId("capi-action-state").textContent;
const type = (name: string) => act(async () => fireEvent.change(nameField(), { target: { value: name } }));

// What an Enter in a field does in a browser: it presses the button of type "submit", unless it is off. The field of the
// name is not drawn while the deletion cannot be done (SPEC-0018, G4).
async function enter() {
  await act(async () => {
    const at = screen.queryByTestId("capi-action-name") ?? (document.activeElement as Element);

    fireEvent.keyDown(at, { key: "Enter", code: "Enter" });
    confirm().click();
  });
}

beforeEach(() => {
  host.reset();
  vi.setSystemTime(CAPTURE);
  vi.mocked(machineActionsOf).mockClear();
  vi.mocked(mayWrite).mockReset().mockResolvedValue("allowed");
  vi.mocked(sendWrite).mockReset().mockResolvedValue({ state: "accepted", late: false });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  vi.useRealTimers();
});

describe("where the icon is (SPEC-0021, P1)", () => {
  it.each([
    ["the page of the Machines", (reads: Reads) => pageView(reads, WORKER), "capi-machine-details"],
    ["the tree", (reads: Reads) => treeView(reads, machineNode(WORKER)), "capi-tree-details"],
  ])("is in the drawer of %s, once, named after its Machine", async (_where, viewOf, drawer) => {
    await shown(viewOf(readsOver("healthy")));

    expect(within(screen.getByTestId(drawer)).getAllByTestId(MACHINE_DELETE)).toEqual([icon()]);
    expect(within(screen.getByTestId(drawer)).getAllByTestId(MACHINE_MARKS_BUTTON)).toHaveLength(1);
    expect(screen.getByRole("button", { name: `Delete Machine ${WORKER}` })).toBe(icon());
    expect(icon().querySelector("[data-icon]")?.getAttribute("data-icon")).toBe("delete");
    // The walk of the pass follows what opens an object of the extension, and this opens none.
    expect(icon().hasAttribute("data-capi-opens")).toBe(false);
    expect(icon().type).toBe("button");
  });

  it("is not in the panel in the details of the host", async () => {
    const { source } = readsOver("healthy");
    const object = source.machines().items.find((each) => each.metadata.name === WORKER) as unknown as Machine;

    onTestFinished(publishPageSource(source));
    await shown(<MachinePanel object={object} {...viewHostOfMocks()} />);
    expect(screen.getByTestId("capi-machine-details-view")).toBeDefined();
    expect(noIcon()).toBe(true);
  });

  it.each([
    ["another kind", addressOf("cluster.x-k8s.io", "MachineSet", WORKER)],
    ["another group", addressOf("other.example", "Machine", WORKER)],
    ["a Machine in another namespace", addressOf("cluster.x-k8s.io", "Machine", WORKER, HEALTHY)],
    ["a Machine that is not there", machineNode("no-such-machine")],
    ["an address that names no node", "not-a-node"],
  ])("is not in the drawer of the tree for %s", async (_what, details) => {
    await shown(treeView(readsOver("healthy"), details));
    expect(screen.getByTestId("capi-tree-details")).toBeDefined();
    expect(noIcon()).toBe(true);
  });

  it("is not in the drawer of the tree for a Machine of another Cluster of the namespace, which the page has", async () => {
    const reads = readsOver("healthy");

    await reads.changes(WORKER, (machine) => {
      machine.spec.clusterName = "another";
    });

    const { becomes } = await shown(treeView(reads, machineNode(WORKER)));

    expect(noIcon()).toBe(true);
    await becomes(pageView(reads, WORKER));
    expect(noIcon()).toBe(false);
  });

  it("is not in the drawer of the page for a Machine that is not there, nor for an address that names none", async () => {
    const reads = readsOver("healthy");
    const { becomes } = await shown(pageView(reads, "no-such-machine"));

    expect(noIcon()).toBe(true);
    await becomes(pageView(reads, "a/b"));
    expect(screen.getByTestId("capi-details-invalid")).toBeDefined();
    expect(noIcon()).toBe(true);
  });

  it("is not there while the Machines load, and comes with them", async () => {
    const reads = readsOver("healthy");

    await reads.reads({ pending: ["machines"] });
    await shown(treeView(reads, machineNode(WORKER)));
    expect(noIcon()).toBe(true);
    await reads.reads({});
    expect(noIcon()).toBe(false);
  });

  it("throws alone, and leaves the details", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);
    vi.mocked(machineActionsOf).mockImplementation(() => {
      throw new Error("no actions");
    });
    onTestFinished(() => {
      vi.mocked(console.error).mockRestore();
      vi.mocked(machineActionsOf).mockRestore();
    });
    await shown(pageView(readsOver("healthy"), WORKER));
    expect(document.querySelector(".ErrorBoundary")?.textContent).toContain("no actions");
    expect(noIcon()).toBe(true);
    expect(screen.getByTestId("capi-machine-section-node")).toBeDefined();
  });
});

describe("the icon (SPEC-0021, P4)", () => {
  it("says Delete under the pointer and under the focus, and not once both have left", async () => {
    await shown(pageView(readsOver("healthy"), WORKER));
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.mouseEnter(icon());
    expect(screen.getByRole("tooltip").textContent).toBe("Delete");
    fireEvent.mouseLeave(icon());
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => icon().focus());
    expect(screen.getByRole("tooltip").textContent).toBe("Delete");
    act(() => icon().blur());
    expect(screen.queryByRole("tooltip")).toBeNull();
    expect([icon().getAttribute("aria-disabled"), icon().getAttribute("aria-describedby")]).toEqual([null, null]);
  });

  it.each([
    ["the page", (reads: Reads) => pageView(reads, LAST)],
    ["the tree", (reads: Reads) => treeView(reads, machineNode(LAST))],
  ])(
    "is off in %s for the last control plane Machine, keeps its stop of Tab where its reason is read, and opens nothing",
    async (_where, viewOf) => {
      await shown(viewOf(readsOver("healthy")));

      expect([icon().getAttribute("aria-disabled"), icon().disabled, icon().tabIndex]).toEqual(["true", false, 0]);
      act(() => icon().focus());
      expect(document.activeElement).toBe(icon());
      expect(why()).toBe(LAST_WORDS);
      expect(screen.getByRole("tooltip").textContent).toBe(LAST_WORDS);

      await press();
      expect(openedAction()).toBeUndefined();
      expect(mayWrite).not.toHaveBeenCalled();
    },
  );

  it.each([
    ["on", WORKER],
    ["off", LAST],
  ])("keeps its click from what holds it, %s", async (_how, name) => {
    const outside = vi.fn();

    await shown(<div onClick={outside}>{pageView(readsOver("healthy"), name)}</div>);
    await press();
    expect(outside).not.toHaveBeenCalled();
  });

  it("stays, off, once its Machine has left, and says that it could not be read again when it is held back", async () => {
    const reads = readsOver("healthy");

    await shown(treeView(reads, machineNode(WORKER)));
    act(() => icon().focus());
    await reads.reads({ pending: ["machines"] });
    expect(why()).toBe("The Machine could not be read again, so what this rests on is not known.");
    await reads.reads({});
    expect(why()).toBeUndefined();
    await reads.loses(WORKER);
    expect(why()).toBe(GONE_WORDS);
    expect(document.activeElement).toBe(icon());
  });

  it("holds no word of the Machine that the same drawer showed before", async () => {
    const reads = readsOver("healthy");
    const { becomes } = await shown(<MachineToolbar source={reads.source} namespace={HEALTHY} name={LAST} />);

    expect(why()).toBe(LAST_WORDS);
    await becomes(<MachineToolbar source={reads.source} namespace={HEALTHY} name="no-such-machine" />);
    expect(noIcon()).toBe(true);
    await becomes(<MachineToolbar source={reads.source} namespace={HEALTHY} name={WORKER} />);
    expect(screen.getByRole("button", { name: `Delete Machine ${WORKER}` })).toBe(icon());
    expect(why()).toBeUndefined();
  });
});

describe("the confirmation (SPEC-0021, P3, P6)", () => {
  it("opens with the focus in the field of the name, and keeps its button off until the name is right", async () => {
    await shown(pageView(readsOver("healthy"), WORKER));
    await press();

    expect(screen.getByRole("dialog", { name: `Delete Machine ${WORKER}` })).toBe(dialog());
    expect(document.activeElement).toBe(nameField());
    expect([stateName(), confirm().disabled, confirm().textContent]).toEqual(["name-to-type", true, "Delete"]);
    expect(dialog()?.textContent).toContain(`DELETE Machine ${HEALTHY}/${WORKER}`);
    expect(dialog()?.textContent).toContain("Once it is gone, its MachineSet makes a new one.");
    await type(`${WORKER}x`);
    expect(confirm().disabled).toBe(true);
    await enter();
    expect(sendWrite).not.toHaveBeenCalled();
    await type(WORKER);
    expect(confirm().disabled).toBe(false);
  });

  it("says the limits of the drain and of the volumes as the section Deletion says them", async () => {
    const reads = readsOver("healthy");

    await reads.changes(WORKER, (machine) => {
      machine.spec.deletion = { nodeDrainTimeoutSeconds: 600, nodeVolumeDetachTimeoutSeconds: 300 };
    });
    await shown(pageView(reads, WORKER));
    await press();
    expect(dialog()?.textContent).toMatch(/After (10m|10m 0s) it stops waiting for the Pods\./);
    expect(dialog()?.textContent).toMatch(/have to be detached first: it waits for (5m|5m 0s) at most\./);
  });

  it("asks for one deletion, by the uid of the Machine, and leaves the details open, the focus on the icon, which is then off", async () => {
    const reads = readsOver("healthy");

    await shown(pageView(reads, WORKER));
    await press();
    await type(WORKER);
    await enter();

    expect(vi.mocked(sendWrite).mock.calls).toEqual([
      [
        {
          verb: "delete",
          target: {
            group: "cluster.x-k8s.io",
            version: "v1beta2",
            resource: "machines",
            kind: "Machine",
            namespace: HEALTHY,
            name: WORKER,
            uid: reads.uidOf(WORKER),
          },
        },
      ],
    ]);
    expect(reads.uidOf(WORKER)).toMatch(/./);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([
      { kind: "ok", message: `Asked to delete Machine ${WORKER}. Its details show how far it is.` },
    ]);
    expect(screen.getByTestId("capi-machine-details-view")).toBeDefined();
    expect(document.activeElement).toBe(icon());

    await reads.changes(WORKER, (machine) => {
      machine.metadata.deletionTimestamp = new Date(CAPTURE).toISOString();
    });
    expect(why()).toBe(DELETING_WORDS);
    expect(document.activeElement).toBe(icon());
  });

  it("gives the focus back to the icon when it is left, and sends nothing", async () => {
    await shown(treeView(readsOver("healthy"), machineNode(WORKER)));
    await press();
    await type(WORKER);
    await act(async () => screen.getByTestId("capi-action-cancel").click());
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(icon());
    expect(sendWrite).not.toHaveBeenCalled();
  });
});

// What the stores hold moves while the confirmation is open.
describe("an open confirmation follows the objects (SPEC-0021, P4)", () => {
  async function openedOn(state: string, name: string) {
    const reads = readsOver(state);

    await shown(pageView(reads, name));
    await press();
    await type(name);
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    return reads;
  }

  it("turns off once the etcd of another member is False, with why, and warns once it is Unknown", async () => {
    const reads = await openedOn("control-plane-remediating", MEMBER);
    const mayRefuse = `whether ${GOOD_MEMBER} is healthy is not known.`;

    expect(dialog()?.textContent).not.toContain(mayRefuse);
    await reads.changes(GOOD_MEMBER, etcdOf("False"));
    expect([stateName(), confirm().disabled]).toEqual(["input-refused", true]);
    expect(stateWords()).toContain(
      `The deletion would stop halfway, with its Pods already moved: etcd, the database of the control plane, would have 1 healthy of 2 members, and needs 2. Not healthy: ${GOOD_MEMBER}.`,
    );
    await enter();
    expect(sendWrite).not.toHaveBeenCalled();

    await reads.changes(GOOD_MEMBER, etcdOf("Unknown"));
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    expect(dialog()?.textContent).toContain(mayRefuse);
    expect(nameField().value).toBe(MEMBER);
  });

  it("turns off once another asked for the same deletion", async () => {
    const reads = await openedOn("healthy", WORKER);

    await reads.changes(WORKER, (machine) => {
      machine.metadata.deletionTimestamp = new Date(CAPTURE).toISOString();
    });
    expect(confirm().disabled).toBe(true);
    expect(stateWords()).toContain(DELETING_WORDS);
    await enter();
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it("says that the Machine is gone, and that of the same name is another", async () => {
    const reads = await openedOn("healthy", WORKER);
    const opened = reads.uidOf(WORKER);

    await reads.changes(WORKER, (machine) => {
      machine.metadata.uid = "another-uid";
    });
    expect([stateName(), confirm().disabled]).toEqual(["gone", true]);
    expect(stateWords()).toContain(GONE_WORDS);
    // What it would write is still the deletion of the one that it was opened on.
    expect(
      openedAction()
        ?.action.plan(undefined)
        .writes.map(({ target }) => target),
    ).toEqual([expect.objectContaining({ name: WORKER, uid: opened })]);
    await enter();
    expect(sendWrite).not.toHaveBeenCalled();

    // The icon is that of the new one, and a new confirmation is about it.
    expect(why()).toBeUndefined();
    await reads.loses(WORKER);
    expect([stateName(), confirm().disabled]).toEqual(["gone", true]);
    expect(why()).toBe(GONE_WORDS);
    await act(async () => screen.getByTestId("capi-action-cancel").click());
    expect(document.activeElement).toBe(icon());
  });

  it("turns off while the Machine cannot be read again", async () => {
    const reads = await openedOn("healthy", WORKER);

    await reads.reads({ pending: ["machines"] });
    expect(confirm().disabled).toBe(true);
    expect(stateWords()).toContain("The Machine could not be read again, so what this rests on is not known.");
    await reads.reads({});
    expect(confirm().disabled).toBe(false);
  });

  it("does not follow another Machine", async () => {
    const reads = await openedOn("healthy", WORKER);

    await reads.loses(OTHER_WORKER);
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
  });
});

// The remediation of a member asks the control plane before its Pods are moved, and its deletion after.
describe("the way that is safer than Delete (SPEC-0021, The confirmation of Delete)", () => {
  const SAFER =
    "Force remediation is safer here: the control plane checks its etcd before the Pods are moved, not after.";
  const CHECK = `${THREE}-r8m2q`;
  const marked = (key: string) => (machine: Writable) => {
    machine.metadata.annotations = { ...machine.metadata.annotations, [`cluster.x-k8s.io/${key}`]: "" };
  };

  it("is said for a member of three that are healthy, and goes as the stores say that it is not there", async () => {
    const reads = readsOver("control-plane-remediating");

    await reads.changes(MEMBER, etcdOf("True"));
    await shown(pageView(reads, GOOD_MEMBER));
    await press();
    expect(dialog()?.textContent).toContain(SAFER);

    await reads.changes(GOOD_MEMBER, marked("skip-remediation"));
    expect(dialog()?.textContent).not.toContain(SAFER);
    await reads.changes(GOOD_MEMBER, (machine) => {
      delete machine.metadata.annotations;
    });
    expect(dialog()?.textContent).toContain(SAFER);
    await reads.changes(GOOD_MEMBER, marked("remediate-machine"));
    expect(dialog()?.textContent).not.toContain(SAFER);
  });

  it("is not said for a member that no health check watches", async () => {
    const reads = readsOver("control-plane-remediating");

    await reads.changes(MEMBER, etcdOf("True"));
    await shown(pageView(reads, GOOD_MEMBER));
    await press();
    expect(dialog()?.textContent).toContain(SAFER);
    await reads.loses(CHECK, "MachineHealthCheck");
    expect([dialog() === null, dialog()?.textContent?.includes(SAFER)]).toEqual([false, false]);
  });

  it("is not said for a worker, nor while the deletion is off, nor once the Machine is gone", async () => {
    const workers = readsOver("healthy");

    await shown(pageView(workers, WORKER));
    await press();
    expect([dialog() === null, dialog()?.textContent?.includes(SAFER)]).toEqual([false, false]);
    act(() => closeAction());
    cleanup();

    const reads = readsOver("control-plane-remediating");

    await shown(pageView(reads, MEMBER));
    await press();
    expect(dialog()?.textContent).toContain(SAFER);
    await reads.changes(GOOD_MEMBER, etcdOf("False"));
    expect([stateName(), dialog()?.textContent?.includes(SAFER)]).toEqual(["input-refused", false]);
    await reads.changes(GOOD_MEMBER, etcdOf("True"));
    expect(dialog()?.textContent).toContain(SAFER);
    await reads.loses(MEMBER);
    expect([stateName(), dialog()?.textContent?.includes(SAFER)]).toEqual(["gone", false]);
  });
});
