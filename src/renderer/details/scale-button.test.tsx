// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { SCALE_BUTTON, SCALE_FIELD, SCALE_NOW, SCALE_PROBLEM, ScaleButton } from "./scale-button";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type { OfferedScaling, Scaling } from "../../common/views/scaling";
import type { Action } from "../writes/action-state";

// The button Scale and its form (SPEC-0018, P2, P4, P5; U4) with the confirmation of the frame and the module that
// writes, as they are, over the client of the stub: what leaves the frame is what these cases read. Who may be scaled,
// and each line of the confirmation, are the cases of `scaling.test.ts`.

const PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/md-0";
const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";
const OBJECT = { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" } as const;

const OFFERED: OfferedScaling = {
  state: "offered",
  object: OBJECT,
  target: {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "machinedeployments",
    kind: "MachineDeployment",
    namespace: "default",
    name: "md-0",
    uid: "uid-md-0",
  },
  from: 3,
  facts: {
    unit: "Machines",
    paused: false,
    rollingOut: false,
    rolloutPaused: false,
    controlPlane: undefined,
    nodeDrainSeconds: undefined,
    deletionOrder: "Random",
    bounds: undefined,
    writers: [],
  },
};
const NONE: Scaling = { state: "none", object: OBJECT };

function off(why: string, gone = false): Scaling {
  return { state: "off", object: OBJECT, why, gone };
}

function objectWith(replicas: number): StubAnswer {
  return {
    status: 200,
    body: { kind: "MachineDeployment", metadata: { name: "md-0", uid: "uid-md-0" }, spec: { replicas } },
  };
}

// The view, which draws the button of the object as its store has it, and the dialog of the frame beside it.
function viewOf(scaling: Scaling | undefined) {
  return (
    <>
      <ActionDialog />
      <div data-testid="row">{scaling === undefined ? null : <ScaleButton scaling={scaling} />}</div>
    </>
  );
}

function show(scaling: Scaling) {
  const { rerender } = render(viewOf(scaling));

  return { becomes: (next: Scaling | undefined) => act(async () => rerender(viewOf(next))) };
}

const button = () => screen.getByTestId<HTMLButtonElement>(SCALE_BUTTON);
const field = () => screen.getByTestId<HTMLInputElement>(SCALE_FIELD);
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const dialog = () => screen.queryByRole("dialog");
const words = () => dialog()?.textContent;
const problem = () => screen.queryByTestId(SCALE_PROBLEM)?.textContent;
const stateName = () => screen.getByTestId("capi-action-state").dataset.state;

const press = () => act(async () => button().click());

async function type(value: string) {
  await act(async () => fireEvent.change(field(), { target: { value } }));
}

// What an Enter in a field does in a browser: it presses the button of type "submit", unless it is off.
async function enter() {
  await act(async () => {
    fireEvent.keyDown(field(), { key: "Enter", code: "Enter" });
    confirm().click();
  });
}

beforeEach(() => {
  host.reset();
  host.answer.mockImplementation(({ method, body }) => {
    if (method === "POST") return { status: 201, body: { status: { allowed: true } } };
    if (method === "PATCH") return objectWith((body as { value: number }[])[2].value);
    throw new Error(`no answer for ${method}`);
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
});

describe("the button (SPEC-0018, P2, P4)", () => {
  it("is not there for an object whose number the topology of its Cluster sets", () => {
    show(NONE);
    expect(screen.getByTestId("row").innerHTML).toBe("");
  });

  it("says what it scales to who hears it alone, and is on, with nothing asked of the cluster", () => {
    show(OFFERED);
    expect(button().textContent).toBe("Scale");
    expect(screen.getByRole("button", { name: "Scale MachineDeployment md-0" })).toBe(button());
    expect([button().getAttribute("aria-disabled"), button().getAttribute("aria-describedby")]).toEqual([null, null]);
    // The walk of the pass follows what opens an object of the extension, and this opens none.
    expect(button().hasAttribute("data-capi-opens")).toBe(false);
    expect(host.requests).toEqual([]);
  });

  it("keeps its click from what holds it, on and off", async () => {
    const outside = vi.fn();
    const { rerender } = render(<div onClick={outside}>{viewOf(OFFERED)}</div>);

    await press();
    rerender(<div onClick={outside}>{viewOf(off("Why."))}</div>);
    await press();
    expect(outside).not.toHaveBeenCalled();
  });

  it("is off with why as its description, keeps its place and its stop of Tab, and opens nothing", async () => {
    show(off("The MachineDeployment is being deleted."));

    const described = document.getElementById(button().getAttribute("aria-describedby") ?? "");

    expect(button().textContent).toBe("Scale");
    expect(button().getAttribute("aria-disabled")).toBe("true");
    expect(described?.textContent).toBe("The MachineDeployment is being deleted.");
    expect([button().disabled, button().tabIndex]).toEqual([false, 0]);
    button().focus();
    expect(document.activeElement).toBe(button());

    await press();
    expect(openedAction()).toBeUndefined();
    expect(dialog()).toBeNull();
    expect(host.requests).toEqual([]);
  });

  it("shows why it is off under the pointer and under the focus, and not once both have left", () => {
    show(off("Why."));
    expect(screen.queryByRole("tooltip")).toBeNull();
    fireEvent.mouseEnter(button());
    expect(screen.getByRole("tooltip").textContent).toBe("Why.");
    fireEvent.mouseLeave(button());
    expect(screen.queryByRole("tooltip")).toBeNull();
    act(() => button().focus());
    expect(screen.getByRole("tooltip").textContent).toBe("Why.");
    act(() => button().blur());
    expect(screen.queryByRole("tooltip")).toBeNull();
  });
});

describe("the form (SPEC-0018, P5)", () => {
  it("opens with the number of now in a field that has the focus, selected, the same number beside it, and the button off with no word of blame", async () => {
    show(OFFERED);
    await press();

    expect(screen.getByRole("dialog", { name: "Scale MachineDeployment md-0" })).toBe(dialog());
    expect(field().value).toBe("3");
    expect(document.activeElement).toBe(field());
    expect(["type", "min", "step", "aria-label"].map((name) => field().getAttribute(name))).toEqual([
      "number",
      "0",
      "1",
      "Replicas",
    ]);
    expect(screen.getByTestId(SCALE_NOW).textContent).toBe("3 now");
    expect(document.getElementById(field().getAttribute("aria-describedby") ?? "")).toBe(screen.getByTestId(SCALE_NOW));
    expect(problem()).toBeUndefined();
    expect(field().getAttribute("aria-invalid")).toBe("false");
    expect([stateName(), confirm().disabled]).toEqual(["input-refused", true]);
  });

  it("selects the number as the field takes the focus", async () => {
    const select = vi.spyOn(HTMLInputElement.prototype, "select");

    show(OFFERED);
    await press();
    expect(select.mock.contexts).toEqual([field()]);
    select.mockRestore();
  });

  it("opens empty for a number that is not set, and says so beside the field", async () => {
    show({ ...OFFERED, from: null });
    await press();
    expect(field().value).toBe("");
    expect(screen.getByTestId(SCALE_NOW).textContent).toBe("not set now");
    expect(problem()).toBeUndefined();
    await type("2");
    expect(words()).toContain("spec.replicas: not set -> 2");
    expect(confirm().disabled).toBe(false);
  });

  it.each([
    ["nothing", "", "Write a whole number, 0 or more."],
    ["a fraction", "2.5", "Write a whole number, 0 or more."],
    ["a number under 0", "-1", "Write a whole number, 0 or more."],
    ["the number of now", "3", "It is the number of now."],
  ])("refuses %s once it was typed, under the field and tied to it, and lists no write", async (_what, typed, said) => {
    show(OFFERED);
    await press();
    // Another number first, so that each is a change of the field.
    await type("4");
    await type(typed);

    expect(problem()).toBe(said);
    expect(field().getAttribute("aria-invalid")).toBe("true");
    expect(field().getAttribute("aria-describedby")?.split(" ")).toContain(screen.getByTestId(SCALE_PROBLEM).id);
    expect(screen.getByTestId(SCALE_PROBLEM).closest('[role="status"]')).not.toBeNull();
    expect(words()).not.toContain("What is written");
    expect([stateName(), confirm().disabled]).toEqual(["input-refused", true]);
    // The words stand under the field alone.
    expect(words()?.split(said)).toHaveLength(2);
  });

  it("lists what is written, with the number of now and the one typed, and names both in the button", async () => {
    show(OFFERED);
    await press();
    await type("5");
    expect(words()).toContain("PATCH MachineDeployment default/md-0spec.replicas: 3 -> 5");
    expect(problem()).toBeUndefined();
    expect([confirm().textContent, confirm().disabled]).toEqual(["Scale to 5", false]);
  });

  it("asks the name of the object to go to 0, and then writes 0", async () => {
    show(OFFERED);
    await press();
    await type("0");
    expect([stateName(), confirm().disabled]).toEqual(["name-to-type", true]);
    await act(async () => fireEvent.change(screen.getByTestId("capi-action-name"), { target: { value: "md-0" } }));
    expect(confirm().disabled).toBe(false);
    await enter();
    expect(host.requests.at(-1)).toMatchObject({
      method: "PATCH",
      body: [
        { op: "test", path: "/metadata/uid", value: "uid-md-0" },
        { op: "test", path: "/spec/replicas", value: 3 },
        { op: "replace", path: "/spec/replicas", value: 0 },
      ],
    });
  });
});

describe("the write (SPEC-0018, P3, G1, G2)", () => {
  it("is one request after an Enter, after the question about the permission, and gives one notification", async () => {
    show(OFFERED);
    await press();
    await type("5");
    expect(host.requests.map(({ method }) => method)).toEqual(["POST"]);
    await enter();

    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "POST",
        url: REVIEWS,
        headers: { "content-type": "application/json" },
        body: {
          apiVersion: "authorization.k8s.io/v1",
          kind: "SelfSubjectAccessReview",
          spec: {
            resourceAttributes: {
              verb: "patch",
              group: "cluster.x-k8s.io",
              resource: "machinedeployments",
              namespace: "default",
              name: "md-0",
            },
          },
        },
      },
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: PATH,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md-0" },
          { op: "test", path: "/spec/replicas", value: 3 },
          { op: "replace", path: "/spec/replicas", value: 5 },
        ],
      },
    ]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([
      { kind: "ok", message: "Asked for 5 Machines for MachineDeployment md-0. Its details show how far it is." },
    ]);
    expect(document.activeElement).toBe(button());
  });

  it("keeps the focus in the field at an Enter that sends nothing", async () => {
    show(OFFERED);
    await press();
    await enter();
    expect(document.activeElement).toBe(field());
    expect(host.requests.map(({ method }) => method)).toEqual(["POST"]);
  });

  it("gives the focus back to the button when the confirmation is left, and sends nothing", async () => {
    show(OFFERED);
    await press();
    await type("5");
    await act(async () => screen.getByTestId("capi-action-cancel").click());
    expect(dialog()).toBeNull();
    expect(document.activeElement).toBe(button());
    expect(host.requests.map(({ method }) => method)).toEqual(["POST"]);
  });
});

// What the view knows of the object moves while the confirmation is open.
describe("an open confirmation follows the object (SPEC-0018, G2)", () => {
  it("says the number of now, turns its button off until the user takes it, and then writes from it", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await type("5");
    await becomes({ ...OFFERED, from: 4 });
    expect(screen.getByTestId(SCALE_NOW).textContent).toBe("4 now");
    expect([stateName(), confirm().disabled]).toEqual(["changed", true]);
    // What was typed stays.
    expect(field().value).toBe("5");

    await act(async () => screen.getByTestId("capi-action-use").click());
    expect(words()).toContain("spec.replicas: 4 -> 5");
    await enter();
    expect(host.requests.at(-1)?.body).toContainEqual({ op: "test", path: "/spec/replicas", value: 4 });
  });

  it("renders nothing again while nothing of the object changes", async () => {
    const { becomes } = show(OFFERED);

    await press();

    const plan = vi.spyOn(openedAction()?.action as Action<unknown>, "plan");

    await becomes(structuredClone(OFFERED));
    expect(plan).not.toHaveBeenCalled();
    await becomes({ ...OFFERED, from: 4 });
    expect(plan).toHaveBeenCalled();
  });

  it("says that the object is not there any more, with no number of now", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await type("5");
    await becomes(off("The MachineDeployment is not there any more.", true));
    expect([stateName(), confirm().disabled]).toEqual(["gone", true]);
    expect(screen.getByTestId("capi-action-state").textContent).toBe("The MachineDeployment is not there any more.");
    expect(screen.queryByTestId(SCALE_NOW)).toBeNull();
  });

  it("says why the button went off, though nothing was typed", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await becomes(off("The MachineDeployment is being deleted."));
    expect(problem()).toBe("The MachineDeployment is being deleted.");
    expect(confirm().disabled).toBe(true);
  });

  it("offers no write once the topology of the Cluster sets the number", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await type("5");
    await becomes(NONE);
    expect(words()).not.toContain("What is written");
    expect(confirm().disabled).toBe(true);
  });

  it("never says of its object what is true of the next one, whose number a topology sets", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await type("5");
    await becomes({ state: "none", object: { ...OBJECT, name: "md-1" } });
    expect(words()).toContain("What is written");
    expect(confirm().disabled).toBe(false);
  });

  it.each<[string, Partial<OfferedScaling["object"]>]>([
    ["of another name", { name: "md-1" }],
    ["of its name in another namespace", { namespace: "other" }],
    ["of its name and of another kind", { kind: "MachineSet" }],
  ])("never passes to the object %s that the same place shows next", async (_, other) => {
    const { becomes } = show(OFFERED);

    await press();
    await type("5");
    await becomes({
      ...OFFERED,
      object: { ...OBJECT, ...other },
      target: { ...OFFERED.target, ...other, uid: "uid-of-another" },
      from: 1,
    });
    expect(words()).toContain("PATCH MachineDeployment default/md-0spec.replicas: 3 -> 5");
    expect(confirm().disabled).toBe(false);
  });

  it("stays as it was when its button leaves the view, and can still write", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await type("5");
    await becomes(undefined);
    expect(screen.queryByTestId(SCALE_BUTTON)).toBeNull();
    expect(within(dialog() as HTMLElement).getByTestId(SCALE_NOW).textContent).toBe("3 now");
    await enter();
    expect(host.requests.map(({ method }) => method)).toEqual(["POST", "PATCH"]);
  });
});
