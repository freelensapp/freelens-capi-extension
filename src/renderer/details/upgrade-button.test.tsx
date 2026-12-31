// @vitest-environment jsdom

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observer } from "mobx-react";
import { createElement, useState } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { closeAction, openedAction } from "../writes/action-state";
import {
  UPGRADE_BUTTON,
  UPGRADE_CHOICE,
  UPGRADE_FIELD,
  UPGRADE_HINT,
  UPGRADE_MACHINES,
  UPGRADE_NO_STEPS,
  UPGRADE_NOW,
  UPGRADE_PART,
  UPGRADE_PREVIEW,
  UPGRADE_PROBLEM,
  UPGRADE_STEP,
  UpgradeButton,
} from "./upgrade-button";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type { UpgradeClass, Upgrading } from "../../common/views/upgrading";
import type * as ActionState from "../writes/action-state";

// The button Upgrade, its form and its preview (SPEC-0025, P1 to P3, P5, P6; U3), without the dialog of the frame, whose
// cases are in `upgrade-button-dialog.test.tsx`: the form and the preview are those that the open action has, drawn as
// the dialog draws them. Who may be upgraded, and each line of the plan, are the cases of `upgrading.test.ts`.

// `openAction` as it is, but for `opened`, which these cases call by themselves, to see the form before it and after it.
const frame = vi.hoisted((): { opened?: (signal: AbortSignal) => void } => ({}));

vi.mock("../writes/action-state", async (original) => {
  const actual = await original<typeof ActionState>();

  return {
    ...actual,
    openAction: ({ opened, ...action }: ActionState.Action<unknown>, opener: HTMLElement) => {
      frame.opened = opened;
      actual.openAction(action, opener);
    },
  };
});

type Offered = Extract<Upgrading, { readonly state: "offered" }>;

const OBJECT = { namespace: "default", name: "md" };
const TARGET = {
  group: "cluster.x-k8s.io",
  version: "v1beta2",
  resource: "clusters",
  kind: "Cluster",
  namespace: "default",
  name: "md",
  uid: "uid-md",
};
const CLASS = "/apis/cluster.x-k8s.io/v1beta2/namespaces/classes/clusterclasses/quick";

const OFFERED: Offered = {
  state: "offered",
  object: OBJECT,
  target: TARGET,
  from: "v1.36.4",
  paused: null,
  clusterClass: { state: "found", versions: [], extension: false },
  classTarget: { namespace: "classes", name: "quick" },
  facts: {
    parts: [
      {
        role: "control-plane",
        kind: "KubeadmControlPlane",
        name: "md-x",
        absent: undefined,
        now: "v1.36.4",
        count: 2,
        machines: ["md-x-1", "md-x-2"],
        way: { by: "kubeadm", newFirst: true },
        keptBack: undefined,
        unwell: undefined,
        busy: undefined,
        paused: false,
      },
      {
        role: "workers",
        kind: "MachinePool",
        name: "mp-0",
        absent: undefined,
        now: "v1.36.4",
        count: 4,
        machines: undefined,
        way: { by: "pool" },
        keptBack: undefined,
        unwell: undefined,
        busy: undefined,
        paused: false,
      },
    ],
    concurrency: 1,
    controlPlane: undefined,
    failing: false,
    unreachable: false,
    holdingKeys: [],
    unsafeKeys: [],
    writer: undefined,
  },
};
const NONE: Upgrading = { state: "none", object: OBJECT, because: "deleting" };
const PAUSED = "This Cluster is paused.";

const off = (why = PAUSED): Upgrading => ({
  state: "off",
  object: OBJECT,
  why,
  target: TARGET,
  from: "v1.36.4",
});
const withClass = (clusterClass: UpgradeClass): Offered => ({ ...OFFERED, clusterClass });
const withVersions = (...versions: string[]) => withClass({ state: "found", versions, extension: false });
const READING = withClass({ state: "reading" });

const classWith = (...kubernetesVersions: string[]): StubAnswer => ({
  status: 200,
  body: { kind: "ClusterClass", metadata: { name: "quick", uid: "uid-quick" }, spec: { kubernetesVersions } },
});

// What the dialog of the frame does with an action, no more: its plan, its form and its preview for one input.
const Opened = observer(() => {
  const opened = openedAction();
  const [input, setInput] = useState<unknown>("");

  if (opened === undefined) return null;

  const { Form, plan } = opened.action;
  const { problem, preview } = plan(input);

  return (
    <div role="dialog" tabIndex={-1} data-testid="dialog">
      <button type="button" data-testid="capi-action-cancel" />
      <button type="button" data-testid="another" />
      {Form === undefined ? null : createElement(Form, { input, change: setInput, problem })}
      {preview === undefined ? null : createElement(preview)}
    </div>
  );
});

function viewOf(upgrading: Upgrading) {
  return (
    <>
      <div data-testid="row">
        <UpgradeButton upgrading={upgrading} />
      </div>
      <Opened />
    </>
  );
}

function show(upgrading: Upgrading) {
  const { rerender } = render(viewOf(upgrading));

  return { becomes: (next: Upgrading) => act(async () => rerender(viewOf(next))) };
}

const button = () => screen.getByTestId<HTMLButtonElement>(UPGRADE_BUTTON);
const field = () => screen.getByTestId<HTMLInputElement>(UPGRADE_FIELD);
const textOf = (testId: string) => screen.queryByTestId(testId)?.textContent;
const textsOf = (testId: string) => screen.queryAllByTestId(testId).map(({ textContent }) => textContent);
const choices = () => screen.getAllByTestId(UPGRADE_CHOICE);
const choice = (version: string) => choices().find(({ dataset }) => dataset.version === version) as HTMLElement;
const radio = (version: string) => within(choice(version)).getByRole<HTMLInputElement>("radio");
const chosen = () =>
  choices()
    .filter((each) => within(each).getByRole<HTMLInputElement>("radio").checked)
    .map(({ dataset }) => dataset.version);

const press = () => act(async () => button().click());

async function type(value: string) {
  await act(async () => fireEvent.change(field(), { target: { value } }));
}

// What the frame does as it opens an action, with the signal of the dialog that closes.
async function readClass() {
  const closing = new AbortController();

  await act(async () => frame.opened?.(closing.signal));
  return closing;
}

const sent = () => host.requests.map(({ method, url }) => `${method} ${url}`);

beforeEach(() => {
  host.reset();
  host.answer.mockImplementation(({ method, url }) => {
    throw new Error(`no answer for ${method} ${url}`);
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
});

describe("the button (SPEC-0025, P1, P2)", () => {
  it("is not there for a Cluster that is being deleted", () => {
    show(NONE);
    expect(screen.getByTestId("row").innerHTML).toBe("");
  });

  it("names the Cluster to who hears it alone, and is on, with nothing asked of the cluster", () => {
    show(READING);
    expect(button().textContent).toBe("Upgrade");
    expect(screen.getByRole("button", { name: "Upgrade Cluster md" })).toBe(button());
    expect([button().getAttribute("aria-disabled"), button().hasAttribute("data-capi-opens")]).toEqual([null, false]);
    expect(host.requests).toEqual([]);
  });

  it("is off with why as its description, keeps its stop of Tab, and opens nothing", async () => {
    show(off());
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(button().disabled).toBe(false);
    expect(document.getElementById(button().getAttribute("aria-describedby") ?? "")?.textContent).toBe(PAUSED);

    await press();
    expect(openedAction()).toBeUndefined();
  });

  it("opens the action on the Cluster, with its uid", async () => {
    show(OFFERED);
    await press();
    expect(openedAction()?.action).toMatchObject({
      title: "Upgrade Cluster md",
      object: { kind: "Cluster", namespace: "default", name: "md", cluster: "md", uid: "uid-md" },
      initial: "",
    });
  });
});

describe("the text field (SPEC-0025, P3)", () => {
  it("opens empty, with the version of now, its hint and no word of blame, and has the focus", async () => {
    show(OFFERED);
    await press();
    expect(field().value).toBe("");
    expect(field().getAttribute("aria-label")).toBe("Version");
    expect([textOf(UPGRADE_NOW), textOf(UPGRADE_HINT), textOf(UPGRADE_PROBLEM)]).toEqual([
      "v1.36.4 now",
      "After v1.36.4, up to v1.37.",
      undefined,
    ]);
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect(document.activeElement).toBe(field());
  });

  it("says why it refuses what was typed, in its description, and no more once it takes it", async () => {
    show(OFFERED);
    await press();
    await type("1.38.0");
    expect(textOf(UPGRADE_PROBLEM)).toBe("At most one minor at a time: up to v1.37.");
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(
      (field().getAttribute("aria-describedby") ?? "").split(" ").map((id) => document.getElementById(id)?.textContent),
    ).toEqual(["v1.36.4 now", "After v1.36.4, up to v1.37.", "At most one minor at a time: up to v1.37."]);

    await type("1.37.0");
    expect(textOf(UPGRADE_PROBLEM)).toBeUndefined();
    expect(openedAction()?.action.plan(field().value).writes[0]).toMatchObject({ from: "v1.36.4", to: "v1.37.0" });
  });

  it("keeps the focus at an Enter", async () => {
    show(OFFERED);
    await press();
    fireEvent.keyDown(field(), { key: "Enter" });
    expect(document.activeElement).toBe(field());
  });

  it("keeps what was typed when the button goes off, and says why, though nothing was typed", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes(off());
    expect([field().value, textOf(UPGRADE_PROBLEM), textOf(UPGRADE_HINT)]).toEqual([
      "",
      PAUSED,
      "After v1.36.4, up to v1.37.",
    ]);

    await becomes(OFFERED);
    await type("v1.37.0");
    await becomes(off());
    expect([field().value, textOf(UPGRADE_PROBLEM)]).toEqual(["v1.37.0", PAUSED]);
  });
});

describe("one choice among the versions of the class (SPEC-0025, P3)", () => {
  it("is a group named Version, with the later versions of the list, none chosen of several", async () => {
    show(withVersions("v1.35.2", "v1.36.4", "v1.36.5", "v1.37.0"));
    await press();
    expect(screen.getByRole("group", { name: "Version" }).tagName).toBe("FIELDSET");
    expect(choices().map(({ dataset }) => dataset.version)).toEqual(["v1.36.5", "v1.37.0"]);
    expect([chosen(), screen.queryByTestId(UPGRADE_FIELD)]).toEqual([[], null]);
    expect(textOf(UPGRADE_NOW)).toBe("v1.36.4 now");
  });

  it("asks for a choice at once, with no blame, in the description of the group, and no more once one is chosen", async () => {
    show(withVersions("v1.36.4", "v1.36.5", "v1.37.0"));
    await press();

    const asked = screen.getByTestId(UPGRADE_PROBLEM);

    expect([asked.textContent, asked.className]).toEqual(["Choose a version.", expect.stringContaining("hint")]);
    expect(screen.getByRole("group", { name: "Version" }).getAttribute("aria-describedby")).toContain(asked.id);
    await act(async () => radio("v1.37.0").click());
    expect([chosen(), textOf(UPGRADE_PROBLEM)]).toEqual([["v1.37.0"], undefined]);
  });

  it("is chosen already when it is one alone, with its plan", async () => {
    show(withVersions("v1.36.4", "v1.37.0"));
    await press();
    expect(chosen()).toEqual(["v1.37.0"]);
    expect(document.activeElement).toBe(radio("v1.37.0"));
    expect(textsOf(UPGRADE_STEP)).toEqual(["Control plane v1.37.0", "Workers v1.37.0"]);
  });

  it("says beside a choice why it is off, and takes no click on it", async () => {
    show(withVersions("v1.36.5", "v1.38.0"));
    await press();
    expect(choice("v1.38.0").textContent).toBe(
      "v1.38.0The class lists no version of v1.37, and a control plane takes one minor at a time.",
    );
    expect([choice("v1.36.5").textContent, radio("v1.36.5").disabled]).toEqual(["v1.36.5", false]);
    expect(radio("v1.38.0").disabled).toBe(true);

    act(() => radio("v1.38.0").click());
    expect(chosen()).toEqual([]);
  });

  it("neither chooses nor gives the focus to one that is alone and off", async () => {
    show(withVersions("v1.38.0"));
    await press();
    expect(chosen()).toEqual([]);
    expect(choice("v1.38.0").contains(document.activeElement)).toBe(false);
  });

  it("has each choice as one stop, chooses at an Enter there, sends nothing with it and keeps the focus", async () => {
    show(withVersions("v1.36.5", "v1.37.0"));
    await press();

    const label = (version: string) => radio(version).closest("label") as HTMLLabelElement;

    expect(document.activeElement).toBe(label("v1.36.5"));
    label("v1.37.0").focus();

    let went = true;

    await act(async () => {
      went = fireEvent.keyDown(label("v1.37.0"), { key: "Enter" });
    });
    // Its default, which sends the form, does not happen.
    expect(went).toBe(false);
    expect(chosen()).toEqual(["v1.37.0"]);
    // The label is no stop any more: the input of the choice is.
    expect([label("v1.36.5").tabIndex, label("v1.37.0").tabIndex]).toEqual([0, -1]);
    expect(document.activeElement).toBe(radio("v1.37.0"));

    await act(async () => void fireEvent.keyDown(label("v1.36.5"), { key: " " }));
    expect(chosen()).toEqual(["v1.36.5"]);
    expect(document.activeElement).toBe(radio("v1.36.5"));
  });
});

describe("the class that the view did not read (SPEC-0025, The class)", () => {
  it("is asked by one GET as the dialog opens, and its one version is chosen then", async () => {
    host.answer.mockImplementation(() => classWith("v1.36.4", "v1.37.0"));
    show(READING);
    await press();
    expect(sent()).toEqual([]);
    expect([screen.queryByTestId(UPGRADE_FIELD), screen.queryAllByTestId(UPGRADE_CHOICE)]).toEqual([null, []]);
    expect([textOf(UPGRADE_NOW), textOf(UPGRADE_PROBLEM)]).toEqual(["v1.36.4 now", undefined]);
    expect(openedAction()?.action.plan("").waiting).toBe("Reading the ClusterClass.");

    await readClass();
    expect(sent()).toEqual([`GET ${CLASS}`]);
    expect(chosen()).toEqual(["v1.37.0"]);
    expect(textsOf(UPGRADE_STEP)).toHaveLength(2);
    expect(openedAction()?.action.plan("").waiting).toBeUndefined();
  });

  it("is not asked for when the view has read it", async () => {
    show(OFFERED);
    await press();
    await readClass();
    expect(host.requests).toEqual([]);
  });

  it("that is not there is said at once, with nothing to type", async () => {
    host.answer.mockImplementation(() => ({ status: 404, body: { kind: "Status", code: 404, message: "no" } }));
    show(READING);
    await press();
    await readClass();
    expect(textOf(UPGRADE_PROBLEM)).toBe("Its ClusterClass is not there, and no version can be asked without it.");
    expect([screen.queryByTestId(UPGRADE_FIELD), screen.queryByTestId(UPGRADE_HINT)]).toEqual([null, null]);
  });

  it("that has no later version is said at once", async () => {
    host.answer.mockImplementation(() => classWith("v1.35.2", "v1.36.4"));
    show(READING);
    await press();
    await readClass();
    expect(textOf(UPGRADE_PROBLEM)).toBe("The class lists no version after v1.36.4.");
    expect(screen.queryAllByTestId(UPGRADE_CHOICE)).toEqual([]);
  });

  it("that could not be read leaves the text field, with its hint, and a plan with no step", async () => {
    host.answer.mockImplementation(() => ({ status: 403, body: { kind: "Status", code: 403, message: "no" } }));
    show(READING);
    await press();
    await readClass();
    expect(textOf(UPGRADE_HINT)).toBe("After v1.36.4. Which versions the ClusterClass allows is not known here.");
    await type("v1.38.0");
    expect(textOf(UPGRADE_NO_STEPS)).toBe("The steps are not known: the ClusterClass could not be read.");
    // Nothing was computed, and the title claims nothing.
    expect(screen.getByTestId(UPGRADE_PREVIEW).firstElementChild?.textContent).toBe("The plan");
    expect(textsOf(UPGRADE_STEP)).toEqual([]);
  });

  it("changes nothing once the dialog has closed", async () => {
    let answer: (answer: StubAnswer) => void = () => undefined;

    host.answer.mockImplementation(
      () =>
        new Promise<StubAnswer>((resolve) => {
          answer = resolve;
        }),
    );
    show(READING);
    await press();

    const closing = await readClass();

    closing.abort();
    await act(async () => answer(classWith("v1.37.0")));
    expect(openedAction()?.action.plan("").waiting).toBe("Reading the ClusterClass.");
  });

  it("is that of the view as soon as the view reads it, and stays when the view loses it", async () => {
    host.answer.mockImplementation(() => classWith("v1.37.0"));

    const { becomes } = show(READING);

    await press();
    await readClass();
    await becomes(withVersions("v1.36.5", "v1.37.0"));
    expect(choices()).toHaveLength(2);

    await becomes(READING);
    expect(choices()).toHaveLength(1);
  });

  it("gives the focus to the form once it is there, unless somebody went elsewhere in the dialog", async () => {
    host.answer.mockImplementation(() => classWith("v1.36.5", "v1.37.0"));
    show(READING);
    await press();
    act(() => screen.getByTestId("capi-action-cancel").focus());
    await readClass();
    expect(document.activeElement).toBe(radio("v1.36.5").closest("label"));

    act(() => closeAction());
    await press();
    act(() => screen.getByTestId("another").focus());
    await readClass();
    expect(choices()).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getByTestId("another"));
  });
});

describe("the preview (SPEC-0025, P5, P6)", () => {
  it("is not there before a version is taken, then has the steps, a row for each part and what is not known", async () => {
    show(OFFERED);
    await press();
    expect(screen.queryByTestId(UPGRADE_PREVIEW)).toBeNull();

    await type("v1.37.0");

    const preview = screen.getByTestId(UPGRADE_PREVIEW);

    expect(preview.textContent).toContain("The plan, computed here from the objects of now");
    expect(textsOf(UPGRADE_STEP)).toEqual(["Control plane v1.37.0", "Workers v1.37.0"]);
    expect(screen.getAllByTestId(UPGRADE_STEP)[0].parentElement?.tagName).toBe("OL");
    expect(screen.queryByTestId(UPGRADE_NO_STEPS)).toBeNull();
    expect(
      screen.getAllByTestId(UPGRADE_PART).map((row) => [...row.children].map(({ textContent }) => textContent)),
    ).toEqual([
      ["KubeadmControlPlane md-x", "v1.36.4", "2", "Replaced at step 1, one at a time, each new one first"],
      ["MachinePool mp-0", "v1.36.4", "4", "Its infrastructure provider replaces its machines."],
    ]);
    expect(preview.textContent).toContain("Not known from here: whether v1.37.0 exists");
  });

  it("folds the names of the Machines behind their number, and has no fold for a part with no names", async () => {
    show(OFFERED);
    await press();
    await type("v1.37.0");

    const [ofControlPlane, ofPool] = screen.getAllByTestId(UPGRADE_MACHINES);

    expect([ofControlPlane.tagName, ofControlPlane.getAttribute("aria-expanded"), ofPool.tagName]).toEqual([
      "BUTTON",
      "false",
      "SPAN",
    ]);
    expect(textOf(`${UPGRADE_MACHINES}-lines`)).toBe("");
    fireEvent.click(ofControlPlane);
    expect([...screen.getByTestId(`${UPGRADE_MACHINES}-lines`).children].map((line) => line.textContent)).toEqual([
      "md-x-1",
      "md-x-2",
    ]);
  });

  it("keeps a fold open over a change of the version and of the Cluster", async () => {
    const { becomes } = show(OFFERED);
    const names = () => textOf(`${UPGRADE_MACHINES}-lines`);
    const [controlPlane, pool] = OFFERED.facts.parts;

    await press();
    await type("v1.37.0");
    fireEvent.click(screen.getAllByTestId(UPGRADE_MACHINES)[0]);
    await type("v1.37.1");
    expect([textsOf(UPGRADE_STEP)[0], names()]).toEqual(["Control plane v1.37.1", "md-x-1md-x-2"]);

    await becomes({
      ...OFFERED,
      facts: { ...OFFERED.facts, parts: [{ ...controlPlane, count: 1, machines: ["md-x-3"] }, pool] },
    });
    expect(names()).toBe("md-x-3");
  });
});

describe("the open confirmation follows the Cluster (SPEC-0025, P1, P2)", () => {
  it("says a deletion that begins, though the button is not there any more", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes({ state: "none", object: OBJECT, because: "deleting" });
    expect(screen.queryByTestId(UPGRADE_BUTTON)).toBeNull();
    expect(textOf(UPGRADE_PROBLEM)).toBe("This Cluster is being deleted.");
    expect(screen.queryByTestId(UPGRADE_NOW)).toBeNull();
  });

  it("says that the Cluster is not there any more", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes({ state: "none", object: OBJECT, because: "gone" });
    expect(openedAction()?.action.plan("").gone).toBe("The Cluster is not there any more.");
  });

  it.each([
    ["another name", { namespace: "default", name: "other" }],
    ["another namespace", { namespace: "elsewhere", name: "md" }],
  ])("never passes to the Cluster of %s that the same place shows next", async (_what, object) => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes({ ...OFFERED, object, from: "v1.35.2" });
    expect(textOf(UPGRADE_NOW)).toBe("v1.36.4 now");
    await becomes({ state: "none", object, because: "deleting" });
    expect(textOf(UPGRADE_PROBLEM)).toBeUndefined();
  });

  it("writes from the version of now, with the guard of the pause as it is", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes({ ...OFFERED, from: "v1.36.5", paused: false });
    expect(openedAction()?.action.plan("v1.37.0").writes).toEqual([
      {
        verb: "patch",
        target: TARGET,
        guards: [{ path: "/spec/paused", value: false, toEnter: true }],
        path: "/spec/topology/version",
        label: "spec.topology.version",
        from: "v1.36.5",
        to: "v1.37.0",
        noun: "version",
      },
    ]);
  });

  it("keeps its click from what holds it", async () => {
    const outside = vi.fn();

    render(<div onClick={outside}>{viewOf(OFFERED)}</div>);
    await press();
    expect(outside).not.toHaveBeenCalled();
  });
});
