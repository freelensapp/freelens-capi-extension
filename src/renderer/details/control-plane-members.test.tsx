// @vitest-environment jsdom

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { MEMBER_CONDITIONS } from "../../common/views/control-plane-members";
import { memberLayoutOf } from "../../common/views/member-columns";
import { CONTROL_PLANE_MEMBER_WORDS } from "../../common/views/words";
import { MembersView } from "./control-plane-members";
import styles from "./control-plane-members.module.scss";

import type { WeightedCondition } from "../../common/status/index";
import type { Mark, Time } from "../../common/views/cluster-cells";
import type { ConditionView, MessageLineView } from "../../common/views/cluster-details";
import type {
  ControlPlaneMember,
  ControlPlaneMembers,
  MemberConditionType,
  MembersSummary,
} from "../../common/views/control-plane-members";
import type { MembersLinks } from "./control-plane-members";

// The section Members of a KubeadmControlPlane (SPEC-0011, P10, "Tests") over values made here, whose rules are the
// cases of `control-plane-members.test.ts`: each row and each cell with its tooltip, the buttons of the page and of the
// tree, and, of what gives way in a narrow drawer, what can be proved with no layout: the steps on the box, the classes
// that they hide, and the only box that scrolls. The widths themselves are the sessions' to prove.

const PLANE = "one-control-plane";
const OWNER = `owner:controlplane.cluster.x-k8s.io/KubeadmControlPlane/one/${PLANE}` as const;
const SINCE: Time = { state: "written", text: "2025-12-31T23:50:00Z" };
const OK: Mark = { word: "Healthy", tone: "ok" };

const line = (text: string, children: readonly MessageLineView[] = []): MessageLineView => ({
  text,
  bullet: children.length === 0,
  subject: undefined,
  children,
});

function conditionOf(type: string, fields: Partial<WeightedCondition> = {}, lines: readonly MessageLineView[] = []) {
  return {
    condition: { type, status: "True", reason: "Running", weight: "Ok", olderGeneration: false, ...fields },
    since: SINCE,
    lines,
  } as ConditionView;
}

function memberOf(
  name: string,
  fields: Partial<ControlPlaneMember> = {},
  conditions: Partial<Record<MemberConditionType, ConditionView | undefined>> = {},
): ControlPlaneMember {
  return {
    namespace: "one",
    name,
    node: `cluster.x-k8s.io/Machine/${name}`,
    revision: `${name}@1`,
    nodeName: `node-of-${name}`,
    version: { text: "v1.37.0", wanted: "v1.37.0", reported: "v1.37.0", mark: undefined, tooltip: ["Version v1.37.0"] },
    pending: false,
    activity: { marks: [], sort: 0 },
    health: { mark: OK, none: undefined, stale: [], poolsUnknown: 0, sort: 0, deletingStage: undefined },
    conditions: new Map(
      MEMBER_CONDITIONS.map((type) => [type, type in conditions ? conditions[type] : conditionOf(type)]),
    ),
    ...fields,
  };
}

const ETCD: MembersSummary = {
  id: "etcd",
  type: "EtcdClusterHealthy",
  condition: conditionOf("EtcdClusterHealthy", { reason: "Healthy" }),
  notManaged: false,
};
const COMPONENTS: MembersSummary = {
  id: "components",
  type: "ControlPlaneComponentsHealthy",
  condition: conditionOf("ControlPlaneComponentsHealthy", { reason: "Healthy" }),
  notManaged: false,
};

function membersOf(fields: Partial<ControlPlaneMembers> = {}): ControlPlaneMembers {
  const members = fields.members ?? [memberOf("one-a"), memberOf("one-b")];

  return {
    summaries: [ETCD, COMPONENTS],
    machines: {
      state: "counted",
      total: members.length,
      counts: `${members.length} Machines: ${members.length} Healthy`,
    },
    members,
    columns: MEMBER_CONDITIONS,
    ...fields,
  };
}

const openMachines = vi.fn();
const openMachine = vi.fn<(name: string) => void>();
const openNode = vi.fn<(node: string) => void>();
const PAGE: MembersLinks = {
  machines: { open: openMachines, opens: OWNER },
  machine: (name) => ({ open: () => openMachine(name), opens: `machine:one/${name}` }),
  messages: {
    target: (kind, name) =>
      kind === "Machine" ? { form: "machine", namespace: "one", name, node: name } : { form: "text" },
    openCluster: vi.fn(),
    openNode,
    openMachine: (_namespace, name) => openMachine(name),
  },
};
const TREE: MembersLinks = {
  machines: undefined,
  machine: (name) => ({ open: () => openNode(name), opens: `node:cluster.x-k8s.io/Machine/${name}` }),
  messages: { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode },
};

const viewOf = (members: ControlPlaneMembers, links: MembersLinks = PAGE) => (
  <MembersView members={members} name={PLANE} links={links} />
);
const show = (members: ControlPlaneMembers, links?: MembersLinks) => render(viewOf(members, links));

// The words of an element, those of its tooltips left out.
function wordsOf(element: Element): string {
  const copy = element.cloneNode(true) as Element;

  for (const hidden of copy.querySelectorAll("[hidden]")) hidden.remove();
  return copy.textContent ?? "";
}

const wordsAt = (testId: string) => wordsOf(screen.getByTestId(testId));
const box = () => screen.getByTestId("capi-control-plane-members-box");
const rows = () => screen.queryAllByTestId("capi-control-plane-member");
const cellsOf = (row: Element) => [...row.children].map(wordsOf);
// The lines of the tooltip of a cell of a row.
const tooltipOf = (testId: string, row: HTMLElement) =>
  [...within(row).getByTestId(`${testId}-tooltip`).children].map((each) => each.textContent);

beforeEach(() => {
  for (const way of [openMachines, openMachine, openNode]) way.mockClear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("the rows etcd and Components (SPEC-0011, P10)", () => {
  const etcd = "capi-control-plane-members-etcd";

  it("show the weight as a mark of its tone, the reason, when it began and the message nested, whose names open what the caller gives", () => {
    const subject = { kind: "Machine", names: ["one-b"], length: "Machine one-b".length };
    const lines = [
      { ...line("Machine one-b:", [line("EtcdMemberHealthy: not responding")]), bullet: true, subject },
      line("Node gone has no Machine"),
    ];

    show(
      membersOf({
        summaries: [
          {
            ...ETCD,
            condition: conditionOf(ETCD.type, { status: "False", reason: "NotHealthy", weight: "Issue" }, lines),
          },
          COMPONENTS,
        ],
      }),
    );

    const row = within(screen.getByTestId(etcd));

    expect(row.getByText("etcd")).toBeDefined();
    expect(row.getByTestId("capi-details-weight").textContent).toBe("Issue");
    expect(row.getByTestId("capi-details-weight").getAttribute("data-tone")).toBe("error");
    expect(wordsAt(etcd)).toContain("NotHealthy");
    expect(row.getByTestId("capi-details-since").textContent).toContain(SINCE.state === "written" ? SINCE.text : "");
    expect(row.getAllByTestId("capi-details-line").map((each) => each.textContent)).toEqual([
      "* Machine one-b:",
      "* EtcdMemberHealthy: not responding",
      "* Node gone has no Machine",
    ]);
    expect(row.queryByTestId("capi-details-older-generation")).toBeNull();
    fireEvent.click(row.getByRole("button"));
    expect(openMachine.mock.calls).toEqual([["one-b"]]);
    expect(wordsAt("capi-control-plane-members-components")).toContain("Healthy");
  });

  it("say that a condition is of an older generation", () => {
    show(membersOf({ summaries: [{ ...ETCD, condition: conditionOf(ETCD.type, { olderGeneration: true }) }] }));

    expect(within(screen.getByTestId(etcd)).getByTestId("capi-details-older-generation")).toBeDefined();
  });

  it("say N/A, not written yet, for one that the control plane does not report", () => {
    show(membersOf({ summaries: [ETCD, { ...COMPONENTS, condition: undefined }] }));

    const missing = "capi-control-plane-members-components-not-written";

    expect(wordsAt(missing)).toBe("N/A");
    expect(screen.getByTestId(`${missing}-tooltip`).textContent).toBe("not written yet");
    expect(screen.queryByTestId(`${etcd}-not-written`)).toBeNull();
  });

  it("say of a control plane that does not manage etcd that it does not, with why, never N/A, and then the condition that it still holds", () => {
    const notManaged = { ...ETCD, notManaged: true, condition: undefined };
    const { rerender } = show(membersOf({ summaries: [notManaged, COMPONENTS] }));

    expect(wordsAt(etcd)).toBe("etcdnot managed by this control plane");
    expect(screen.getByTestId(`${etcd}-not-managed-tooltip`).textContent).toBe(
      CONTROL_PLANE_MEMBER_WORDS.notManagedNote,
    );

    const held = conditionOf(ETCD.type, { status: "Unknown", reason: "ConnectionDown", weight: "Unknown" });

    rerender(viewOf(membersOf({ summaries: [{ ...notManaged, condition: held }, COMPONENTS] })));
    expect(wordsAt(etcd)).toMatch(/^etcdnot managed by this control planeUnknownConnectionDown since /);
  });
});

describe("the row Machines (SPEC-0011, P10, P11)", () => {
  it("counts them in a button that opens the page of the Machines with the control plane, and in text in the tree", () => {
    const { unmount } = show(membersOf());
    const button = screen.getByTestId("capi-control-plane-open-machines");

    expect(button.textContent).toBe("2 Machines: 2 Healthy");
    expect(button.getAttribute("aria-label")).toBe(`Open the 2 Machines of KubeadmControlPlane ${PLANE}`);
    expect(button.getAttribute("data-capi-opens")).toBe(OWNER);
    expect(screen.getByTestId("capi-control-plane-machine-counts-tooltip").textContent).toBe(
      CONTROL_PLANE_MEMBER_WORDS.counted,
    );
    fireEvent.click(button);
    expect(openMachines).toHaveBeenCalledTimes(1);
    unmount();

    show(membersOf(), TREE);
    expect(wordsAt("capi-control-plane-machine-count")).toBe("Machines2 Machines: 2 Healthy");
    expect(within(screen.getByTestId("capi-control-plane-machine-count")).queryByRole("button")).toBeNull();
  });

  it("says 0 Machines in text, with no table", () => {
    show(membersOf({ machines: { state: "none" }, members: [] }));

    expect(wordsAt("capi-control-plane-machine-count")).toBe("Machines0 Machines");
    expect(within(screen.getByTestId("capi-control-plane-machine-count")).queryByRole("button")).toBeNull();
    expect(screen.queryByTestId("capi-control-plane-members-box")).toBeNull();
  });

  it("shows the spinner while they load, and says why they are not read, with the answer and the permission, with no table and the two rows above it", () => {
    const { rerender } = show(membersOf({ machines: { state: "pending" }, members: [] }));

    expect(
      within(screen.getByTestId("capi-control-plane-machine-count")).getByTestId("capi-details-spinner"),
    ).toBeDefined();
    rerender(
      viewOf(
        membersOf({
          machines: {
            state: "not-read",
            why: "Not read. Its kind could not be read.",
            messages: ["machines is forbidden"],
            permission: "get, list and watch on machines of cluster.x-k8s.io",
          },
          members: [],
        }),
      ),
    );
    expect(wordsAt("capi-control-plane-machines-unread")).toBe("Not read. Its kind could not be read.");
    expect(wordsAt("capi-control-plane-machine-count")).toContain("machines is forbidden");
    expect(wordsAt("capi-control-plane-permission")).toContain("get, list and watch on machines of cluster.x-k8s.io");
    expect(screen.queryByTestId("capi-control-plane-members-box")).toBeNull();
    expect(wordsAt("capi-control-plane-members-etcd")).toContain("Healthy");
  });
});

describe("the table of the Members (SPEC-0011, P10)", () => {
  it("has a row for each member in the order given, under the eight heads of the spec, and with no column of etcd under six", () => {
    const { rerender } = show(membersOf());
    const heads = () => [...box().querySelectorAll("[data-host-table-head] > *")].map(wordsOf);

    expect(heads()).toEqual([
      "Machine",
      "Version",
      "State",
      "API server",
      "Controller manager",
      "Scheduler",
      "etcd Pod",
      "etcd member",
    ]);
    expect(rows().map(cellsOf)).toEqual(
      ["one-a", "one-b"].map((name) => [name, "v1.37.0", "Healthy", ...MEMBER_CONDITIONS.map(() => "OkRunning")]),
    );

    rerender(viewOf(membersOf({ columns: MEMBER_CONDITIONS.slice(0, 3) })));
    expect(heads()).toEqual(["Machine", "Version", "State", "API server", "Controller manager", "Scheduler"]);
    expect(rows().map((row) => row.children.length)).toEqual([6, 6]);
  });

  it("names a member in a button, its details on the page and its node in the tree, with its whole name and its Node in the tooltip", () => {
    const members = membersOf({ members: [memberOf("one-a"), memberOf("one-b", { nodeName: undefined })] });
    const { unmount } = show(members);
    const buttons = () => rows().map((row) => within(row).getByRole("button"));
    const name = "capi-control-plane-member-name";

    expect(buttons().map((button) => button.getAttribute("data-capi-opens"))).toEqual([
      "machine:one/one-a",
      "machine:one/one-b",
    ]);
    expect(buttons().map((button) => button.getAttribute("aria-label"))).toEqual([
      "Open Machine one-a",
      "Open Machine one-b",
    ]);
    expect(rows().map((row) => tooltipOf(name, row))).toEqual([
      ["one-a", "Node: node-of-one-a"],
      ["one-b", "no Node yet"],
    ]);
    fireEvent.click(buttons()[1]);
    expect(openMachine.mock.calls).toEqual([["one-b"]]);
    unmount();

    show(members, TREE);
    expect(buttons().map((button) => button.getAttribute("data-capi-opens"))).toEqual([
      "node:cluster.x-k8s.io/Machine/one-a",
      "node:cluster.x-k8s.io/Machine/one-b",
    ]);
    fireEvent.click(buttons()[0]);
    expect(openNode.mock.calls).toEqual([["one-a"]]);
  });

  it("gives way in the middle of a name, whose end is a part of its own, in a button and in text, with the whole name in the label and in the tooltip", () => {
    const long = "freelens-capi-upgrading-52g8b-2xtlv";
    const members = membersOf({ members: [memberOf(long), memberOf("one")] });
    const partsOf = (row: HTMLElement) =>
      [...within(row).getByTestId("capi-control-plane-member-name").querySelectorAll(`.${styles.name} > *`)].map(
        (part) => [part.className, part.textContent],
      );

    for (const links of [PAGE, { ...TREE, machine: () => undefined }]) {
      const { unmount } = show(members, links);

      expect(rows().map(partsOf)).toEqual([
        [
          [styles.start, "freelens-capi-upgrading-52g8b-"],
          [styles.end, "2xtlv"],
        ],
        [[styles.end, "one"]],
      ]);
      expect(tooltipOf("capi-control-plane-member-name", rows()[0])[0]).toBe(long);
      unmount();
    }

    show(members);
    expect(within(rows()[0]).getByRole("button", { name: `Open Machine ${long}` })).toBeDefined();
  });

  it("names in text a member that the caller opens nowhere", () => {
    show(membersOf({ members: [memberOf("one-a")] }), { ...TREE, machine: () => undefined });

    expect(cellsOf(rows()[0])[0]).toBe("one-a");
    expect(within(rows()[0]).queryByRole("button")).toBeNull();
  });

  it("shows the Version as the list of the Machines does, the mark of UpToDate before the versions, in the classes by which the text gives way", () => {
    show(
      membersOf({
        members: [
          memberOf("one-a", {
            version: {
              text: "v1.36.4",
              wanted: "v1.36.4",
              reported: "v1.36.4",
              mark: { word: "Not up to date", tone: "warning" },
              tooltip: ["Version v1.36.4", "Not up to date: Version v1.36.4, v1.37.0 required"],
            },
          }),
        ],
      }),
    );

    const cell = within(rows()[0]).getByTestId("capi-control-plane-member-version");

    expect(cell.textContent).toBe("Not up to datev1.36.4");
    expect(cell.className.split(" ")).toContain(styles.cell);
    expect(cell.lastElementChild?.className.split(" ")).toEqual(expect.arrayContaining([styles.text, styles.version]));
    expect(within(rows()[0]).getByTestId("capi-control-plane-member-version-tooltip").textContent).toContain(
      "v1.37.0 required",
    );
  });

  it("shows in State the activities, each a mark with its state and its time, and then the health, with the tooltips of both", () => {
    show(
      membersOf({
        members: [
          memberOf("one-a", {
            activity: {
              marks: [
                { word: "Provisioning", tone: "warning", since: SINCE },
                { word: "Remediating", tone: "error", state: "Blocked" },
              ],
              sort: 0,
            },
            health: {
              mark: { word: "Unhealthy", tone: "error" },
              none: undefined,
              stale: [{ cause: "Not reported", detail: undefined, since: undefined }],
              poolsUnknown: 0,
              sort: 0,
              deletingStage: undefined,
            },
          }),
          memberOf("one-b"),
        ],
      }),
    );

    const state = within(rows()[0]).getByTestId("capi-control-plane-member-state");

    expect([...state.children].map((part) => [part.className, wordsOf(part)])).toEqual([
      [styles.activities, `Provisioning ${SINCE.state === "written" ? SINCE.text : ""}Remediating Blocked`],
      [`${styles.text} ${styles.health}`, "Unhealthystale"],
    ]);
    expect(within(rows()[0]).getByTestId("capi-control-plane-member-state-tooltip").textContent).toMatch(
      /^Provisioning, for .*Remediating BlockedUnhealthyStale: Not reported$/,
    );
    // A member that does nothing shows its health alone.
    expect(
      [...within(rows()[1]).getByTestId("capi-control-plane-member-state").children].map((part) => part.className),
    ).toEqual([`${styles.text} ${styles.health}`]);
  });

  it("says N/A for the health of a member that is deleting, with its stage in the tooltip, after its activity", () => {
    show(
      membersOf({
        members: [
          memberOf("one-a", {
            activity: { marks: [{ word: "Deleting", tone: "info" }], sort: 0 },
            health: {
              mark: undefined,
              none: "deleting",
              stale: [],
              poolsUnknown: 0,
              sort: 0,
              deletingStage: "DrainingNode",
            },
          }),
        ],
      }),
    );

    expect(cellsOf(rows()[0])[2]).toBe("DeletingN/A");
    expect(within(rows()[0]).getByTestId("capi-control-plane-member-state-tooltip").textContent).toBe(
      "DeletingNo health: the Machine is deleting, at the stage DrainingNode",
    );
  });

  it("shows the spinner in the State alone of a member whose inputs load", () => {
    show(membersOf({ members: [memberOf("one-a", { pending: true })] }));

    const [, version, state, api] = rows()[0].children;

    expect(within(state as HTMLElement).getByTestId("capi-details-spinner")).toBeDefined();
    expect(within(state as HTMLElement).queryByTestId("capi-control-plane-member-health")).toBeNull();
    expect([version, api].map(wordsOf)).toEqual(["v1.37.0", "OkRunning"]);
  });

  it("shows a condition as the mark of its weight and its reason, with its type, its status, its reason, its message nested and its instant in the tooltip, where a name opens nothing", () => {
    const failing = conditionOf(
      "SchedulerPodHealthy",
      { status: "Unknown", reason: "ConnectionDown", weight: "Unknown", olderGeneration: true },
      [
        {
          ...line("Machine one-b: Pod not reachable", [line("no answer")]),
          subject: { kind: "Machine", names: ["one-b"], length: "Machine one-b".length },
        },
      ],
    );

    show(
      membersOf({
        members: [
          memberOf(
            "one-a",
            {},
            {
              SchedulerPodHealthy: failing,
              EtcdPodHealthy: conditionOf("EtcdPodHealthy", { reason: undefined }),
              EtcdMemberHealthy: undefined,
            },
          ),
        ],
      }),
    );

    const row = within(rows()[0]);
    const cell = row.getByTestId("capi-control-plane-member-SchedulerPodHealthy");
    const mark = within(cell).getByTestId("capi-control-plane-member-weight");

    expect(cellsOf(rows()[0]).slice(3)).toEqual(["OkRunning", "OkRunning", "UnknownConnectionDown", "Ok", "N/A"]);
    expect([mark.textContent, mark.getAttribute("data-tone")]).toEqual(["Unknown", "vague"]);
    expect(within(cell).getByTestId("capi-control-plane-member-reason").className.split(" ")).toEqual([
      styles.text,
      styles.reason,
    ]);

    const tooltip = row.getByTestId("capi-control-plane-member-SchedulerPodHealthy-tooltip");

    expect(tooltip.textContent).toBe(
      `SchedulerPodHealthyUnknown, ConnectionDownolder generationMachine one-b: Pod not reachable* no answersince ${SINCE.state === "written" ? SINCE.text : ""}`,
    );
    expect(tooltip.querySelector("button")).toBeNull();
    expect(row.getByTestId("capi-control-plane-member-EtcdMemberHealthy-tooltip").textContent).toBe(
      "EtcdMemberHealthy: not written yet",
    );
  });
});

interface Rule {
  readonly selector: string;
  body: string;
}

function rulesOf(text: string): readonly Rule[] {
  const rules: Rule[] = [];
  const open: Rule[] = [];
  let read = "";

  for (const letter of text) {
    if (letter === "{") {
      // After the declarations of the rule around it, the selector of the next one.
      const at = read.lastIndexOf(";") + 1;
      const around = open.at(-1);

      if (around !== undefined) around.body += read.slice(0, at);
      open.push({ selector: read.slice(at).trim(), body: "" });
      read = "";
    } else if (letter === "}") {
      const rule = open.pop() as Rule;

      rule.body += read;
      rules.push(rule);
      read = "";
    } else {
      read += letter;
    }
  }
  return rules;
}

describe("the table in a narrow drawer (SPEC-0011, P10, Keyboard and focus)", () => {
  const STYLESHEET = readFileSync(
    join(process.cwd(), "src", "renderer", "details", "control-plane-members.module.scss"),
    "utf8",
  );
  // The rules of the stylesheet, one in another too, each with its own declarations, and what those of a selector say.
  const RULES = rulesOf(STYLESHEET.replace(/\/\/.*$/gm, ""));
  const bodyOf = (selector: string) =>
    RULES.filter((rule) => rule.selector === selector)
      .map(({ body }) => body)
      .join("");
  const members = membersOf({
    members: [memberOf("one-a", { activity: { marks: [{ word: "Provisioning", tone: "info" }], sort: 0 } })],
  });
  const { floor } = memberLayoutOf(Number.POSITIVE_INFINITY, members.members, members.columns);

  let width = 0;
  let resized: (() => void) | undefined;
  let frames: (() => void)[] = [];
  const disconnect = vi.fn();
  const observed: Element[] = [];

  // The box gets another width, which the observer says, and the next frame comes.
  function resize(next: number) {
    width = next;
    act(() => resized?.());
    act(() => {
      for (const frame of frames.splice(0)) frame();
    });
  }

  beforeEach(() => {
    width = 2000;
    resized = undefined;
    frames = [];
    observed.length = 0;
    disconnect.mockClear();
    vi.spyOn(HTMLElement.prototype, "clientWidth", "get").mockImplementation(() => width);
    vi.stubGlobal(
      "ResizeObserver",
      class {
        constructor(callback: () => void) {
          resized = callback;
        }
        observe = (element: Element) => observed.push(element);
        disconnect = disconnect;
      },
    );
    vi.stubGlobal("requestAnimationFrame", (frame: () => void) => frames.push(frame));
    vi.stubGlobal("cancelAnimationFrame", (id: number) => {
      frames[id - 1] = () => undefined;
    });
  });

  it("takes the steps of the width of its box, in one attribute for every row, as the drawer is resized", () => {
    const { unmount } = show(members);

    expect(observed).toEqual([box()]);
    expect(box().getAttribute("data-steps")).toBe("");
    for (const next of [floor + 250, floor + 30, floor]) {
      resize(next);
      expect(box().getAttribute("data-steps")).toBe(
        memberLayoutOf(next, members.members, members.columns).steps.join(" "),
      );
    }
    expect(box().getAttribute("data-steps")).toBe("reasons version name health");
    unmount();
    expect(disconnect).toHaveBeenCalledTimes(1);
  });

  it("takes the width that its box has as it opens, before any resize", () => {
    width = floor;
    show(members);

    expect(box().getAttribute("data-steps")).toBe("reasons version name health");
  });

  it("waits for the next frame to follow a resize, and keeps the last width while the box is not drawn", () => {
    show(members);
    width = floor;
    act(() => resized?.());
    expect(box().getAttribute("data-steps")).toBe("");
    act(() => frames.splice(0)[0]());
    expect(box().getAttribute("data-steps")).toBe("reasons version name health");
    resize(0);
    expect(box().className).toBe(styles.box);
  });

  it("gives every cell of a column the width of the layout, its head too", () => {
    show(members);
    resize(floor);

    const { widths } = memberLayoutOf(floor, members.members, members.columns);
    const expected = [widths.machine, widths.version, widths.state, ...widths.conditions].map((each) => `${each}px`);

    for (const row of [box().querySelector("[data-host-table-head]"), rows()[0]]) {
      const cells = [...(row?.children ?? [])] as HTMLElement[];

      expect(cells.map((cell) => cell.style.minWidth)).toEqual(expected);
      expect(cells.map((cell) => cell.style.flexBasis)).toEqual(expected);
      expect(cells[0].className.split(" ")).toContain(styles.machine);
    }
  });

  it("scrolls inside its own box, which Tab reaches, under the floor alone, at the widths of the floor", () => {
    show(members);
    resize(floor);
    expect(box().className).toBe(styles.box);
    expect(box().hasAttribute("tabindex")).toBe(false);

    resize(floor - 1);
    expect(box().className.split(" ")).toEqual([styles.box, styles.scrolls]);
    expect(box().tabIndex).toBe(0);
    expect(box().getAttribute("aria-label")).toBe("Members, one row for each Machine");
    expect((box().firstElementChild as HTMLElement).style.minWidth).toBe(`${floor}px`);

    resize(floor + 1);
    expect(box().className).toBe(styles.box);
    expect(box().hasAttribute("tabindex")).toBe(false);
  });

  it("takes no step with no observer of the size, as in a test", () => {
    vi.stubGlobal("ResizeObserver", undefined);
    show(members);

    expect(box().getAttribute("data-steps")).toBe("");
  });

  it("is in the small font of the host, by its variable, set once, on the box, so that the rows above it keep their own", () => {
    expect(RULES.filter(({ body }) => body.includes("font")).map(({ selector }) => selector)).toEqual([".box"]);
    expect(bodyOf(".box")).toContain("font-size: var(--font-size-small);");
  });

  it("cuts the start of a name and never its end, and puts the ellipsis in the place of the start at the step of the name", () => {
    expect(bodyOf(".start")).toMatch(
      /flex: 0 1 auto;[^]*min-width: 0;[^]*overflow: hidden;[^]*text-overflow: ellipsis;/,
    );
    expect(bodyOf(".end").trim()).toBe("flex: none;");
    expect(bodyOf('.box[data-steps~="name"] .start').trim()).toBe("flex-basis: 0;");
    expect(bodyOf('.box[data-steps~="name"] .start + .end::before').trim()).toBe('content: "\\2026";');
  });

  it("has one class that scrolls sideways, a rule for each other step that hides something, and marks that never shrink", () => {
    expect(
      RULES.filter(({ body }) => /overflow(-x)?: (auto|scroll)/.test(body)).map(({ selector }) => selector),
    ).toEqual([".scrolls"]);
    expect(
      RULES.find(({ body }) => body.includes("display: none"))
        ?.selector.split(",")
        .map((each) => each.trim()),
    ).toEqual([
      '.box[data-steps~="reasons"] .cell > .reason',
      '.box[data-steps~="version"] .cell > .version',
      '.box[data-steps~="health"] .cell > .activities + .health',
    ]);
    expect(RULES.some(({ selector, body }) => selector.endsWith("> *") && body.includes("flex-shrink: 0"))).toBe(true);
    expect(RULES.find(({ selector }) => selector === ".box .cell > .text")?.body).toContain("text-overflow: ellipsis");
  });

  it("parts a text from the mark before it by the margin of the text, and by no gap, which would part the empty element of the tooltip of the host too", () => {
    expect(RULES.filter(({ body }) => body.includes("gap"))).toEqual([]);
    expect(
      RULES.filter(({ body }) => body.includes("margin-left")).map(({ selector, body }) => [selector, body.trim()]),
    ).toEqual([["> * + .text", "margin-left: 0.25em;"]]);
  });
});
