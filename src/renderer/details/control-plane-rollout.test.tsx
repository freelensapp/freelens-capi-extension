// @vitest-environment jsdom

import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { Common } from "../../../test/freelens-extensions";
import { CONTROL_PLANE_DETAIL_WORDS } from "../../common/views/words";
import styles from "./cluster-details.module.scss";
import { MemberCertificatesView, RemediationView, RolloutView } from "./control-plane-rollout";

import type { MessageLineView } from "../../common/views/cluster-details";
import type {
  ControlPlaneCertificates,
  ControlPlaneRemediation,
  ControlPlaneRollout,
  MemberCertificates,
} from "../../common/views/control-plane-rollout";
import type { MessageLinks } from "./cluster-details-v1beta2";

// The cases of SPEC-0011, P12 for the components of the sections Rollout, Remediation and Certificates, over data made
// up here: each row set, unset and hidden, the tooltips, the three states of the members, and what the name of a member
// opens, and where it breaks. The data themselves are the cases of `control-plane-rollout.test.ts`; the sections over
// the fixtures, in the two places that show them, those of `control-plane-details.test.tsx`.

const DAY = 86_400_000;
const NAMESPACE = "some-namespace";

const openNode = vi.fn<(node: string) => void>();
const openMachine = vi.fn<(namespace: string, name: string) => void>();
const nodeOf = (name: string) => `cluster.x-k8s.io/Machine/${name}`;
const TEXT: MessageLinks = { target: () => ({ form: "text" }), openCluster: vi.fn(), openNode };
// The Machines as the tree of their Cluster names them, and as a page that opens their details does.
const NODES: MessageLinks = {
  ...TEXT,
  target: (kind, name) =>
    kind === "Machine" ? { form: "machine", namespace: NAMESPACE, name, node: nodeOf(name) } : { form: "text" },
};
const DETAILS: MessageLinks = { ...NODES, openMachine };

const time = (offset: number) => ({ state: "written", text: new Date(CAPTURE + offset).toISOString() }) as const;
const line = (text: string, children: readonly MessageLineView[] = []): MessageLineView => ({
  text,
  bullet: false,
  subject: undefined,
  children,
});

const ROLLOUT: ControlPlaneRollout = {
  strategy: { type: "RollingUpdate", surge: { text: "max surge 1", tooltip: ["what the surge does"] } },
  after: { date: undefined, count: undefined, asked: undefined, tooltip: ["what it rolls"], at: undefined },
  restarting: {
    state: "offered",
    object: { kind: "KubeadmControlPlane", namespace: "default", name: "cp", cluster: "some-cluster" },
    target: {
      group: "controlplane.cluster.x-k8s.io",
      version: "v1beta2",
      resource: "kubeadmcontrolplanes",
      kind: "KubeadmControlPlane",
      namespace: "default",
      name: "cp",
      uid: "of-cp",
    },
    from: null,
    facts: {
      machines: 3,
      made: 0,
      older: 0,
      replicas: 3,
      strategy: { type: "rolling", surge: 1, unavailable: 0 },
      rollingOut: false,
      beforeItsUpgrade: false,
      controlPlane: undefined,
      nodeDrainSeconds: undefined,
      writers: [],
    },
    own: null,
    counted: undefined,
  },
  upToDate: { text: "3 of 3 Machines", tooltip: ["what holds a rollout"] },
  notUpToDate: { state: "read", rows: [] },
};
const REMEDIATION: ControlPlaneRemediation = {
  maxRetry: "no bound",
  periods: { retry: undefined, minHealthy: undefined },
  last: undefined,
  pending: { state: "read", rows: [] },
};
const CERTIFICATES: ControlPlaneCertificates = { threshold: { state: "none" }, members: { state: "read", rows: [] } };

const rollout = (fields: Partial<ControlPlaneRollout> = {}, links = TEXT, gone = false) =>
  render(<RolloutView rollout={{ ...ROLLOUT, ...fields }} links={links} gone={gone} />);
const remediation = (fields: Partial<ControlPlaneRemediation> = {}, links = TEXT) =>
  render(<RemediationView remediation={{ ...REMEDIATION, ...fields }} links={links} />);
const certificates = (fields: Partial<ControlPlaneCertificates> = {}, links = TEXT) =>
  render(<MemberCertificatesView certificates={{ ...CERTIFICATES, ...fields }} links={links} />);

const id = (end: string) => `capi-control-plane-${end}`;

// The words of a row, those of its tooltips left out, and the lines of its tooltips.
function valueOf(end: string): string | null | undefined {
  const row = screen.getByTestId(id(end)).cloneNode(true) as HTMLElement;

  for (const hidden of row.querySelectorAll("[hidden]")) hidden.remove();
  return row.querySelector(".value")?.textContent;
}
const tooltipOf = (end: string) =>
  [...screen.getByTestId(id(end)).querySelectorAll(".value [hidden] > *")].map((each) => each.textContent);
// The words of the row Rollout after, without the button that ends it.
const dateWords = () => screen.getByTestId(id("rollout-after-value")).textContent;
// The names of the rows of a section, in their order.
const labels = () => [...document.querySelectorAll("[data-drawer-item-name]")].map((name) => name.textContent);

beforeEach(() => {
  openNode.mockClear();
  openMachine.mockClear();
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Rollout (SPEC-0011, The details, 6; P12)", () => {
  it("shows the strategy with its surge and what the surge does, and how many members are up to date with where what holds a rollout is, and hides the rows that have nothing to say", () => {
    rollout();

    expect(within(screen.getByTestId(id("section-rollout"))).getByText("Rollout").tagName).toBe("H6");
    expect(labels()).toEqual(["Strategy", "Rollout after", "Up to date"]);
    expect(dateWords()).toBe("not set");
    expect(valueOf("rollout-strategy")).toBe("RollingUpdate, max surge 1");
    expect(tooltipOf("rollout-strategy")).toEqual(["what the surge does"]);
    expect(valueOf("rollout-up-to-date")).toBe("3 of 3 Machines");
    expect(tooltipOf("rollout-up-to-date")).toEqual(["what holds a rollout"]);
  });

  it("says N/A with not set for a strategy with no type, and no surge", () => {
    rollout({ strategy: { type: undefined, surge: undefined } });

    expect(valueOf("rollout-strategy")).toBe("N/A");
    expect(tooltipOf("rollout-strategy")).toEqual(["not set"]);
  });

  it.each([
    ["ahead", false, 1000, ""],
    ["passed", true, -1000, ", passed"],
  ])("shows spec.rollout.after %s, with what it rolls in its tooltip", (_name, passed, offset, end) => {
    rollout({ after: { ...ROLLOUT.after, date: { time: time(offset), passed } } });

    expect(labels()).toEqual(["Strategy", "Rollout after", "Up to date"]);
    expect(dateWords()).toBe(`${time(offset).text}${end}`);
    expect(tooltipOf("rollout-after")).toEqual(["what it rolls"]);
  });

  it("ends the row Rollout after in the button of the restart, off once the control plane is gone (SPEC-0020, P1, P4)", () => {
    const restarting: ControlPlaneRollout["restarting"] = {
      state: "off",
      object: { kind: "KubeadmControlPlane", namespace: NAMESPACE, name: "some", cluster: undefined },
      why: "some reason",
      gone: false,
    };
    const button = () => within(screen.getByTestId(id("rollout-after"))).getByTestId("capi-restart-rollout");
    const why = () => document.getElementById(button().getAttribute("aria-describedby") ?? "")?.textContent;

    rollout({ restarting });
    expect(why()).toBe("some reason");
    cleanup();
    rollout({ restarting }, TEXT, true);
    expect(why()).toBe("The KubeadmControlPlane is not there any more.");
  });

  it("shows each member that is not up to date with its mark and the message of its UpToDate, nested, in the order given", () => {
    rollout({
      notUpToDate: {
        state: "read",
        rows: [
          {
            name: "second",
            mark: { word: "Updating", tone: "info" },
            lines: [line("In-place update in progress", [line("of its files")])],
          },
          { name: "first", mark: { word: "Not up to date", tone: "warning" }, lines: [line("Version v1.36.0")] },
        ],
      },
    });

    expect(labels()).toEqual(["Strategy", "Rollout after", "Up to date", "Not up to date"]);

    const members = screen.getAllByTestId(id("not-up-to-date-member"));

    expect(members.map((member) => within(member).getByTestId(id("member-name")).textContent)).toEqual([
      "second",
      "first",
    ]);
    expect(
      members.map((member) => {
        const mark = member.querySelector<HTMLElement>("[data-tone]");

        return [mark?.dataset.word, mark?.dataset.tone];
      }),
    ).toEqual([
      ["Updating", "info"],
      ["Not up to date", "warning"],
    ]);
    expect(members.map((member) => within(member).getAllByTestId("capi-details-line").length)).toEqual([2, 1]);
    expect(members[0].querySelector("ul ul")?.textContent).toBe("of its files");
  });
});

describe("Remediation (SPEC-0011, The details, 7; P12)", () => {
  it("says what holds with no setting, with what each means, that there is no remediation yet, and no row Pending", () => {
    remediation();

    expect(within(screen.getByTestId(id("section-remediation"))).getByText("Remediation").tagName).toBe("H6");
    expect(labels()).toEqual(["Max retries", "Retry period", "Min healthy period", "Last"]);
    expect(valueOf("remediation-max-retries")).toBe("no bound");
    expect(tooltipOf("remediation-max-retries")).toEqual([]);
    expect(valueOf("remediation-retry-period")).toBe("none");
    expect(tooltipOf("remediation-retry-period")).toEqual([CONTROL_PLANE_DETAIL_WORDS.retryPeriodNote]);
    expect(valueOf("remediation-min-healthy-period")).toBe("1h, the default of the controller");
    expect(tooltipOf("remediation-min-healthy-period")).toEqual([CONTROL_PLANE_DETAIL_WORDS.minHealthyPeriodNote]);
    expect(valueOf("remediation-last")).toBe("none yet");
  });

  it("writes the periods that are set as durations of the host, a retry period with no tooltip", () => {
    remediation({ maxRetry: "5", periods: { retry: 600, minHealthy: 7200 } });

    expect(valueOf("remediation-max-retries")).toBe("5");
    expect(valueOf("remediation-retry-period")).toBe(Common.Util.formatDuration(600_000));
    expect(tooltipOf("remediation-retry-period")).toEqual([]);
    expect(valueOf("remediation-min-healthy-period")).toBe(Common.Util.formatDuration(7_200_000));
    expect(tooltipOf("remediation-min-healthy-period")).toEqual([CONTROL_PLANE_DETAIL_WORDS.minHealthyPeriodNote]);
  });

  it("writes a period of 0 as a duration, never as unset, and says that a retry then starts at once", () => {
    remediation({ periods: { retry: 0, minHealthy: 0 } });

    expect(valueOf("remediation-retry-period")).toBe(Common.Util.formatDuration(0));
    expect(tooltipOf("remediation-retry-period")).toEqual([CONTROL_PLANE_DETAIL_WORDS.retryPeriodNote]);
    expect(valueOf("remediation-min-healthy-period")).toBe(Common.Util.formatDuration(0));
  });

  it("names the Machine of the last remediation as text while no member has its name, with its time and its retry", () => {
    remediation({ last: { machine: "gone", member: false, time: time(-DAY), retry: "retry 2" } }, NODES);

    // The duration of the stub is the instant that it takes.
    expect(valueOf("remediation-last")).toBe(`gone, ${time(-DAY).text}, ${time(-DAY).text}, retry 2`);
    expect(tooltipOf("remediation-last")).toEqual([CONTROL_PLANE_DETAIL_WORDS.retryNote]);
    expect(within(screen.getByTestId(id("remediation-last"))).queryByRole("button")).toBeNull();
  });

  it("names it as a button while a member has its name, and says nothing of a time or a count that is not written", () => {
    remediation({ last: { machine: "here", member: true, time: undefined, retry: undefined } }, NODES);

    expect(valueOf("remediation-last")).toBe("here");
    fireEvent.click(within(screen.getByTestId(id("remediation-last"))).getByRole("button"));
    expect(openNode).toHaveBeenCalledExactlyOnceWith(nodeOf("here"));
  });

  it("shows each member whose remediation is pending with its reason as written, the state that it is given and the message, the spinner while the state loads, and no word for a member that is given none", () => {
    remediation({
      pending: {
        state: "read",
        rows: [
          {
            name: "a",
            reason: "RemediationDeferred",
            state: { word: "Progressing", tone: "info" },
            lines: [line("m")],
          },
          { name: "b", reason: "WaitingForRemediation", state: "pending", lines: [] },
          { name: "c", reason: "CannotBeRemediated", state: undefined, lines: [line("n")] },
          { name: "d", reason: undefined, state: { word: "Unknown", tone: "neutral" } as never, lines: [] },
        ],
      },
    });

    expect(labels().at(-1)).toBe("Pending");

    const members = screen.getAllByTestId(id("remediation-pending-member"));

    expect(members.map((member) => member.textContent)).toEqual([
      "aRemediationDeferredProgressingm",
      "bWaitingForRemediation",
      "cCannotBeRemediatedn",
      "dUnknown",
    ]);
    expect(members.map((member) => member.querySelector<HTMLElement>("[data-tone]")?.dataset.word)).toEqual([
      "Progressing",
      undefined,
      undefined,
      "Unknown",
    ]);
    expect(members.map((member) => within(member).queryByTestId("capi-details-spinner") !== null)).toEqual([
      false,
      true,
      false,
      false,
    ]);
  });
});

describe("Certificates (SPEC-0011, The details, 9; P12)", () => {
  const MEMBERS: readonly MemberCertificates[] = [
    {
      name: "soon",
      certificates: { expiresAt: time(DAY), tone: "warning", threshold: { state: "none" }, why: undefined },
    },
    {
      name: "never",
      certificates: { expiresAt: undefined, tone: undefined, threshold: { state: "none" }, why: "Not set yet." },
    },
  ];

  it("shows the threshold of the control plane, and a row for each member in the order given, named by it, with the expiry that the details of the Machine show", () => {
    certificates({ threshold: { state: "days", days: 7 }, members: { state: "read", rows: MEMBERS } });

    expect(within(screen.getByTestId(id("section-certificates"))).getByText("Certificates").tagName).toBe("H6");
    expect(labels()).toEqual(["Threshold", "soon", "never"]);
    expect(valueOf("certificates-threshold")).toBe("rolled 7 days before");

    const [soon, never] = screen.getAllByTestId(id("certificates-member"));

    expect(within(soon).getByTestId(id("certificates-left")).textContent).toBe(`in ${Common.Util.formatDuration(DAY)}`);
    expect(within(soon).getByTestId(id("certificates-left")).dataset.tone).toBe("warning");
    expect(within(never).getByTestId(id("certificates-none")).textContent).toBe("N/A");
    expect(within(never).getByTestId(id("certificates-none-tooltip")).textContent).toBe("Not set yet.");
  });

  it("says that nothing is rolled for the certificates with no threshold, alone for a control plane with no member", () => {
    certificates();

    expect(labels()).toEqual(["Threshold"]);
    expect(valueOf("certificates-threshold")).toBe(
      "no threshold: this control plane rolls nothing for the certificates",
    );
  });

  it.each([
    ["text, with no target", TEXT, []],
    ["a button of its node, in the tree", NODES, [`node:${nodeOf("soon")}`, `node:${nodeOf("never")}`]],
    [
      "a button of its details, where the caller opens them",
      DETAILS,
      [`machine:${NAMESPACE}/soon`, `machine:${NAMESPACE}/never`],
    ],
  ] as const)("names a member as %s", (_name, links, opens) => {
    certificates({ members: { state: "read", rows: MEMBERS } }, links);

    const buttons = screen.queryAllByRole("button");

    expect(buttons.map((button) => button.getAttribute("data-capi-opens"))).toEqual(opens);
    // Each says what it opens ("Keyboard and focus").
    expect(buttons.map((button) => button.getAttribute("aria-label"))).toEqual(
      opens.length === 0 ? [] : ["Open Machine soon", "Open Machine never"],
    );
    if (buttons.length === 0) return;
    fireEvent.click(buttons[0]);
    if (links.openMachine === undefined) expect(openNode).toHaveBeenCalledExactlyOnceWith(nodeOf("soon"));
    else expect(openMachine).toHaveBeenCalledExactlyOnceWith(NAMESPACE, "soon");
  });
});

describe("the name of a member (P12, Notes and deviations)", () => {
  const NAME = "freelens-capi-healthy-d2lgq-7qlcx";
  const DRAWN = "freelens-<wbr>capi-<wbr>healthy-<wbr>d2lgq-<wbr>7qlcx";
  const drawn = (shown: HTMLElement) => (shown.querySelector("button") ?? shown).innerHTML;

  it.each([
    ["text", TEXT, 0],
    ["a button of its node", NODES, 4],
    ["a button of its details", DETAILS, 4],
  ] as const)("has a chance to break between its words in each section, as %s", (_name, links, buttons) => {
    rollout(
      {
        notUpToDate: {
          state: "read",
          rows: [{ name: NAME, mark: { word: "Not up to date", tone: "warning" }, lines: [] }],
        },
      },
      links,
    );
    remediation(
      {
        last: { machine: NAME, member: true, time: undefined, retry: undefined },
        pending: { state: "read", rows: [{ name: NAME, reason: undefined, state: undefined, lines: [] }] },
      },
      links,
    );
    certificates(
      {
        members: {
          state: "read",
          rows: [
            {
              name: NAME,
              certificates: {
                expiresAt: undefined,
                tone: undefined,
                threshold: { state: "none" },
                why: undefined,
              },
            },
          ],
        },
      },
      links,
    );

    expect(screen.getAllByTestId(id("member-name")).map(drawn)).toEqual([DRAWN, DRAWN, DRAWN, DRAWN]);
    // The label of a button says the name whole.
    expect(screen.queryAllByRole("button", { name: `Open Machine ${NAME}` })).toHaveLength(buttons);
    // In the column of the labels it wraps as the label of a condition does.
    expect(screen.getByTestId(id("certificates-member")).className.split(" ")).toContain(styles.member);
  });

  it("has it too for the Machine that was remediated and is no member any more", () => {
    remediation({ last: { machine: NAME, member: false, time: undefined, retry: undefined } }, NODES);

    expect(drawn(screen.getByTestId(id("member-name")))).toBe(DRAWN);
    expect(screen.queryByRole("button")).toBeNull();
  });
});

describe("the members that are not read (SPEC-0011, The states that are not the happy one)", () => {
  const PLACES = [
    ["Not up to date", "not-up-to-date", (members: never) => rollout({ notUpToDate: members })],
    ["Pending", "remediation-pending", (members: never) => remediation({ pending: members })],
    ["Expiry", "certificates-members", (members: never) => certificates({ members })],
  ] as const;

  it.each(PLACES)("show the spinner in the row %s while the Machines load", (label, end, show) => {
    show({ state: "pending" } as never);

    expect(labels()).toContain(label);
    expect(within(screen.getByTestId(id(end))).getByTestId("capi-details-spinner")).toBeDefined();
    expect(screen.queryByTestId(id(`${end}-unread`))).toBeNull();
  });

  it.each(PLACES)(
    "say in the row %s why they are not read, with the answer of the cluster and the permission",
    (label, end, show) => {
      show({ state: "not-read", why: "Not read.", messages: ["machines is forbidden"], permission: "list" } as never);

      const row = screen.getByTestId(id(end));

      expect(labels()).toContain(label);
      expect(screen.getByTestId(id(`${end}-unread`)).textContent).toBe("Not read.");
      expect(row.textContent).toContain("machines is forbidden");
      expect(within(row).getByTestId(id("permission")).textContent).toMatch(/^Reading it takes list,/);
      expect(within(row).queryByTestId("capi-details-spinner")).toBeNull();
    },
  );
});
