// @vitest-environment jsdom

import { Common } from "@freelensapp/extensions";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { StrictMode, useLayoutEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { SERVER_NOW } from "../../common/views/write-requests";
import { ActionDialog } from "./action-dialog";
import { closeAction, openAction, openedAction } from "./action-state";
import { checkWrite, mayWrite, sendWrite } from "./cluster-writes";

import type { ReactNode } from "react";

import type { FieldPatch, WriteOutcome, WritePermission } from "../../common/views/write-requests";
import type { Action, ActionFormProps, ActionPlan, ActionPreviewProps } from "./action-state";

// The dialog of SPEC-0018 with an action of the test, a number and a form of one field. The module that writes is
// replaced: what each call gets, and how many there are, is what these cases read (U4).
vi.mock("./cluster-writes", () => ({
  sendWrite: vi.fn(),
  checkWrite: vi.fn(),
  mayWrite: vi.fn(),
  lookFor: vi.fn(),
  mayDo: vi.fn(),
}));

// What the stores hold of the object, observable as they are.
const store = observable({ replicas: 3 as number | null, uid: "uid-1", there: true, name: "md-0" });

function requestTo(to: number, resource = "machinedeployments", kind = "MachineDeployment"): FieldPatch {
  return {
    verb: "patch",
    target: {
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource,
      kind,
      namespace: "default",
      name: store.name,
      uid: store.uid,
    },
    guards: [],
    path: "/spec/replicas",
    label: "spec.replicas",
    from: store.replicas,
    to,
  };
}

function planOf(typed: string): ActionPlan {
  const to = Number(typed);
  const problem =
    typed === "" ? "Write a whole number, 0 or more." : to === store.replicas ? "It is the number of now." : undefined;

  return {
    problem,
    gone: store.there ? undefined : "The MachineDeployment is not there any more.",
    writes: store.there ? [requestTo(to)] : [],
    then: [`Then ${typed}.`],
    others: [],
    notUndone: [],
    confirm: `Scale to ${typed}`,
    accepted: `Asked for ${typed} Machines.`,
    acceptedLate: `The cluster has the number: ${typed}.`,
  };
}

// What happens in the instant after the next render, before the effects of the dialog.
let afterRender: (() => void) | undefined;

function Form({ input, change, problem, hint }: ActionFormProps<string>) {
  useLayoutEffect(() => {
    const run = afterRender;

    afterRender = undefined;
    run?.();
  });

  return (
    <>
      <input data-testid="field" value={input} onChange={(event) => change(event.target.value)} />
      <span data-testid="under-field">{problem ?? hint}</span>
    </>
  );
}

function InPreview({ now }: ActionPreviewProps) {
  return <span data-testid="in-preview">{String(now)}</span>;
}

const ACTION: Action<string> = {
  title: "Scale MachineDeployment md-0",
  object: { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" },
  initial: "3",
  Form,
  plan: planOf,
};

function withPlan(over: (plan: ActionPlan, typed: string) => Partial<ActionPlan>): Action<string> {
  return { ...ACTION, plan: (typed) => ({ ...planOf(typed), ...over(planOf(typed), typed) }) };
}

const CHECK = () => requestTo(5, "kubeadmcontrolplanes", "KubeadmControlPlane");
const CHECKED = withPlan((_plan, typed) => ({
  check: { ...requestTo(Number(typed), "kubeadmcontrolplanes", "KubeadmControlPlane") },
}));

function deferred<Value>() {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });

  return { promise, resolve: (value: Value) => act(async () => resolve(value)) };
}

const ACCEPTED: WriteOutcome = { state: "accepted", late: false };

let opener: HTMLButtonElement;

async function open(action: Action<string> = ACTION, strict = false) {
  render(<ActionDialog />, strict ? { wrapper: StrictMode } : undefined);
  await act(async () => openAction(action, opener));
}

const dialog = () => screen.queryByRole("dialog");
const field = () => screen.getByTestId<HTMLInputElement>("field");
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const cancel = () => screen.getByTestId<HTMLButtonElement>("capi-action-cancel");
const said = () => screen.getByTestId("capi-action-state");
const stateName = () => said().dataset.state;

async function type(value: string) {
  await act(async () => fireEvent.change(field(), { target: { value } }));
}

// What an Enter in a field does in a browser: it presses the button of type "submit", unless it is off.
async function enter() {
  await act(async () => confirm().click());
}

// A submit that no button gave, as a script or a browser of another mind would.
async function submitAnyway() {
  const form = dialog()?.querySelector("form");

  await act(async () => fireEvent.submit(form as HTMLFormElement));
}

async function sendFive(outcome: WriteOutcome) {
  vi.mocked(sendWrite).mockResolvedValue(outcome);
  await type("5");
  await enter();
}

beforeEach(() => {
  host.reset();
  afterRender = undefined;
  runInAction(() => Object.assign(store, { replicas: 3, uid: "uid-1", there: true, name: "md-0" }));
  vi.mocked(sendWrite).mockReset().mockResolvedValue(ACCEPTED);
  vi.mocked(checkWrite).mockReset().mockResolvedValue(ACCEPTED);
  vi.mocked(mayWrite).mockReset().mockResolvedValue("allowed");
  opener = document.createElement("button");
  opener.dataset.testid = "scale";
  document.body.append(opener);
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  opener.remove();
  vi.useRealTimers();
});

describe("what the confirmation says (SPEC-0018, G4)", () => {
  it("draws nothing until an action opens it", () => {
    render(<ActionDialog />);
    expect(dialog()).toBeNull();
    expect(mayWrite).not.toHaveBeenCalled();
  });

  it("names the object, its Cluster and the management cluster, the write and its values, and what happens then", async () => {
    await open();
    await type("5");

    const text = dialog()?.textContent;

    expect(dialog()?.getAttribute("aria-modal")).toBe("true");
    expect(screen.getByRole("dialog", { name: "Scale MachineDeployment md-0" })).toBe(dialog());
    for (const words of [
      "Namespacedefault",
      "Clustermd",
      "Written inmanagement",
      "What is writtenPATCH MachineDeployment default/md-0spec.replicas: 3 -> 5",
      "What happens thenThen 5.",
    ]) {
      expect(text).toContain(words);
    }
    expect(confirm().textContent).toBe("Scale to 5");
  });

  it("draws no part without a line, and those of the others and of what is not undone with theirs", async () => {
    await open();
    expect(dialog()?.textContent).not.toContain("Who else writes this number");
    expect(dialog()?.textContent).not.toContain("What is not undone");

    await act(async () =>
      openAction(
        withPlan(() => ({ others: ["The topology."], notUndone: ["The Machines."] })),
        opener,
      ),
    );
    expect(dialog()?.textContent).toContain("Who else writes this numberThe topology.");
    expect(dialog()?.textContent).toContain("What is not undoneThe Machines.");
  });

  it("lists no write of an input that the form refuses, whose words are under its field alone", async () => {
    await open();
    await type("");
    expect(dialog()?.textContent).not.toContain("What is written");
    expect(screen.getByTestId("under-field").textContent).toBe("Write a whole number, 0 or more.");
    expect([stateName(), said().textContent, confirm().disabled]).toEqual(["input-refused", "", true]);
  });

  it("gives the form the hint of an input that it takes, with the button on", async () => {
    await open(withPlan(() => ({ hint: "An even number is refused." })));
    await type("4");
    expect(screen.getByTestId("under-field").textContent).toBe("An even number is refused.");
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
  });
});

describe("the permission (SPEC-0018, G6)", () => {
  it("is asked once for an open action, however much is typed, and writes nothing", async () => {
    // A plan that gives no write beside its problem asks nothing more when it has one again.
    await open(withPlan(({ problem, writes }) => ({ writes: problem === undefined ? writes : [] })));
    expect(mayWrite).not.toHaveBeenCalled();
    await type("5");
    await type("");
    await type("6");
    expect(vi.mocked(mayWrite).mock.calls.map(([{ target }]) => target.resource)).toEqual(["machinedeployments"]);
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it("keeps the button off while it is asked, and lets it on with no answer about it", async () => {
    const answer = deferred<WritePermission>();

    vi.mocked(mayWrite).mockReturnValue(answer.promise);
    await open();
    await type("5");
    expect([stateName(), confirm().disabled]).toEqual(["asking", true]);
    await answer.resolve("not-known");
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
  });

  it("turns the button off when it is denied, and says which one is missing", async () => {
    vi.mocked(mayWrite).mockResolvedValue("denied");
    await open();
    await type("5");
    expect(said().textContent).toBe("Your account may not patch machinedeployments in the namespace default.");
    expect(confirm().disabled).toBe(true);
    await submitAnyway();
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it("ends with the dialog", async () => {
    vi.mocked(mayWrite).mockReturnValue(new Promise(() => undefined));
    await open();

    const [[, signal]] = vi.mocked(mayWrite).mock.calls;

    expect(signal.aborted).toBe(false);
    act(() => closeAction());
    expect(signal.aborted).toBe(true);
  });

  // Freelens dev runs in the strict mode, where each effect runs, is cleaned up and runs again.
  it("is answered in the strict mode of React, where the first question is dropped", async () => {
    await open(ACTION, true);
    await type("5");

    const signals = vi.mocked(mayWrite).mock.calls.map(([, signal]) => signal.aborted);

    expect(signals).toEqual([true, false]);
    expect(stateName()).toBe("ready");
    expect(sendWrite).not.toHaveBeenCalled();
  });
});

describe("a write (SPEC-0018, G1, G7)", () => {
  it("is sent once, as it is listed, closes the dialog and gives one notification, in words of asking", async () => {
    await open();
    await sendFive(ACCEPTED);
    expect(vi.mocked(sendWrite).mock.calls).toEqual([[{ ...requestTo(5), from: 3 }]]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind: "ok", message: "Asked for 5 Machines." }]);
  });

  it("says that the cluster has the number when only the read after it told, in a notification that stays", async () => {
    await open();
    await sendFive({ state: "accepted", late: true });
    expect(host.notifications).toEqual([{ kind: "info", message: "The cluster has the number: 5." }]);
  });

  it("is not sent twice while the first is in flight, nor while the button is off", async () => {
    const answer = deferred<WriteOutcome>();

    await open();
    await submitAnyway();
    expect(sendWrite).not.toHaveBeenCalled();

    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await type("5");
    await act(async () => {
      const form = dialog()?.querySelector("form") as HTMLFormElement;

      // Two submits before a render.
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await submitAnyway();
    expect(sendWrite).toHaveBeenCalledTimes(1);
    expect([stateName(), said().textContent]).toEqual(["sending", "Sent, waiting for the answer."]);
    expect([confirm().disabled, confirm().dataset.waiting, cancel().textContent]).toEqual([true, "true", "Close"]);
    expect(field().closest("fieldset")?.disabled).toBe(true);

    await answer.resolve({ state: "refused", code: 403, message: "" });
    expect(cancel().textContent).toBe("Cancel");
    expect(field().closest("fieldset")?.disabled).toBe(false);
  });

  it("is not sent over a value that changed after the last render", async () => {
    await open();
    await type("5");
    act(() => {
      runInAction(() => {
        store.replicas = 4;
      });
      fireEvent.submit(dialog()?.querySelector("form") as HTMLFormElement);
    });
    expect(sendWrite).not.toHaveBeenCalled();
    expect(stateName()).toBe("changed");
  });

  it.each<[string, WriteOutcome, string]>([
    [
      "refused",
      { state: "refused", code: 422, message: "admission webhook denied: no\n  - field" },
      "The API server refused this. Nothing was written.admission webhook denied: no\n  - field",
    ],
    [
      "moved",
      { state: "moved" },
      "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
    ],
    [
      "moved",
      { state: "moved", beside: { path: "/spec/paused", now: true } },
      "The MachineDeployment was paused meanwhile, and nothing was written.",
    ],
    [
      "not-known",
      { state: "unknown", message: "a 500", read: true },
      "The cluster did not say whether it was written, and the object still has 3. The request may still arrive: look at the object before you send it again.a 500",
    ],
  ])(
    "stays in the dialog when it is %s, with what was typed and the button on, until the input changes",
    async (name, outcome, words) => {
      await open();
      await sendFive(outcome);
      expect([stateName(), said().textContent, field().value]).toEqual([name, words, "5"]);
      expect(confirm().disabled).toBe(false);
      expect(host.notifications).toEqual([]);

      await type("6");
      expect([stateName(), said().textContent]).toEqual(["ready", ""]);
      expect(sendWrite).toHaveBeenCalledTimes(1);
    },
  );

  // SPEC-0018, D4: an entry of a topology, whose label stays while its index changes.
  it("goes again where the entry is by now after a write that found it moved, with one more click", async () => {
    const LIST = "/spec/topology/workers/machineDeployments";
    const place = observable.box(0);
    const inTopology = withPlan(({ writes: [write] }) => ({
      writes: [
        {
          ...(write as FieldPatch),
          guards: [{ path: `${LIST}/${place.get()}/name`, value: "md-0" }],
          path: `${LIST}/${place.get()}/replicas`,
          label: "spec.topology.workers.machineDeployments[md-0].replicas",
        },
      ],
    }));

    await open(inTopology);
    await sendFive({ state: "moved" });
    expect([stateName(), said().textContent, confirm().disabled]).toEqual([
      "moved",
      "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
      false,
    ]);
    expect(host.notifications).toEqual([]);

    vi.mocked(sendWrite).mockResolvedValue(ACCEPTED);
    await act(async () => runInAction(() => place.set(2)));
    expect([field().value, confirm().disabled]).toEqual(["5", false]);
    await enter();
    expect(vi.mocked(sendWrite).mock.calls.map(([request]) => (request as FieldPatch).path)).toEqual([
      `${LIST}/0/replicas`,
      `${LIST}/2/replicas`,
    ]);
    expect(vi.mocked(sendWrite).mock.calls[1][0]).toMatchObject({
      guards: [{ path: `${LIST}/2/name`, value: "md-0" }],
      from: 3,
      to: 5,
    });
    expect(dialog()).toBeNull();
    // The label is the same, so nothing more is asked about the permission.
    expect(mayWrite).toHaveBeenCalledTimes(1);
  });

  it("turns the button off when the entry left the topology, and says which", async () => {
    await open();
    await sendFive({ state: "gone", item: "md-0" });
    expect([stateName(), said().textContent, confirm().disabled]).toEqual([
      "gone",
      "The entry md-0 is not in the topology of the Cluster any more.",
      true,
    ]);
  });

  it("turns the button off for good when the object is gone", async () => {
    await open();
    await sendFive({ state: "gone" });
    expect([stateName(), confirm().disabled]).toEqual(["gone", true]);
    await type("6");
    expect([stateName(), said().textContent]).toEqual(["gone", "The MachineDeployment is not there any more."]);
  });

  it("says a defect of the action in the log, and can be closed, when the module takes no such write", async () => {
    vi.mocked(sendWrite).mockImplementation(() => {
      throw new Error("not on the list");
    });
    await open();
    await type("5");
    await enter();
    expect([stateName(), host.notifications]).toEqual(["ready", []]);
    expect(Common.logger.error).toHaveBeenCalledWith("[CAPI] Scale MachineDeployment md-0: Error: not on the list");
  });
});

describe("the live value (SPEC-0018, G2)", () => {
  const change = (over: Partial<typeof store>) => act(async () => runInAction(() => Object.assign(store, over)));

  it("turns the button off when it changes, and the new one is taken with what was typed", async () => {
    await open();
    await type("5");
    await change({ replicas: 4 });
    expect(said().textContent).toBe("This number changed while you were here: it was 3 and is now 4.");
    expect(confirm().disabled).toBe(true);
    expect(dialog()?.textContent).toContain("spec.replicas: 3 -> 5");

    fireEvent.click(screen.getByText("Use 4"));
    expect([stateName(), field().value]).toEqual(["ready", "5"]);
    expect(dialog()?.textContent).toContain("spec.replicas: 4 -> 5");
    expect(screen.queryByTestId("capi-action-use")).toBeNull();

    await enter();
    expect(vi.mocked(sendWrite).mock.calls[0][0]).toMatchObject({ from: 4 });
  });

  it("is that of the answer when the write found another, before the store has it, and follows the store after", async () => {
    await open();
    await sendFive({ state: "changed", now: 4 });
    expect(said().textContent).toBe("This number changed while you were here: it was 3 and is now 4.");
    expect(host.notifications).toEqual([]);

    fireEvent.click(screen.getByText("Use 4"));
    expect(stateName()).toBe("ready");
    await change({ replicas: 4 });
    expect(stateName()).toBe("ready");
    await change({ replicas: 3 });
    expect(said().textContent).toBe("This number changed while you were here: it was 4 and is now 3.");
  });

  it("reads not set when the write found no value", async () => {
    await open();
    await sendFive({ state: "changed", now: null });
    expect(said().textContent).toBe("This number changed while you were here: it was 3 and is now not set.");
  });

  // The words, the name to type, the form and the preview of an action that says the value of now.
  const SAYING: Action<string> = {
    ...ACTION,
    Form: ({ now, ...props }) => (
      <>
        <Form {...props} />
        <span data-testid="in-form">{String(now)}</span>
      </>
    ),
    plan: (typed, now) => {
      const from = now === undefined ? store.replicas : Number(now);

      return {
        ...planOf(typed),
        then: [`From ${from} to ${typed}.`],
        ...(from !== null && Number(typed) < from ? { typedName: "md-0" } : {}),
        preview: InPreview,
      };
    },
  };
  const nowOfParts = () => ["in-form", "in-preview"].map((id) => screen.getByTestId(id).textContent);

  it("is what the action says, its form and its preview start from, once an answer gave it before the store", async () => {
    await open(SAYING);
    await sendFive({ state: "changed", now: 9 });
    expect([stateName(), ...nowOfParts()]).toEqual(["changed", "9", "9"]);
    expect(dialog()?.textContent).toContain("spec.replicas: 3 -> 5");
    expect(dialog()?.textContent).toContain("From 9 to 5.");

    // The number goes down from there, and its name is asked.
    fireEvent.click(screen.getByText("Use 9"));
    expect([stateName(), said().textContent, confirm().disabled]).toEqual([
      "name-to-type",
      "Type md-0 to confirm.",
      true,
    ]);
    expect(dialog()?.textContent).toContain("spec.replicas: 9 -> 5");
    await submitAnyway();
    expect(sendWrite).toHaveBeenCalledTimes(1);

    vi.mocked(sendWrite).mockResolvedValue(ACCEPTED);
    await act(async () => fireEvent.change(screen.getByTestId("capi-action-name"), { target: { value: "md-0" } }));
    await enter();
    expect(vi.mocked(sendWrite).mock.calls.map(([request]) => (request as FieldPatch).from)).toEqual([3, 9]);
    expect(dialog()).toBeNull();
  });

  it("is not set for the action when the answer found none", async () => {
    await open(SAYING);
    await sendFive({ state: "changed", now: null });
    expect(nowOfParts()).toEqual(["null", "null"]);
  });

  it("is that of the store again for the action as soon as the store moves", async () => {
    await open(SAYING);
    await sendFive({ state: "changed", now: 9 });
    await change({ replicas: 7 });
    expect(nowOfParts()).toEqual(["undefined", "undefined"]);
    expect(dialog()?.textContent).toContain("From 7 to 5.");
    expect(said().textContent).toBe("This number changed while you were here: it was 3 and is now 7.");
  });

  it("leaves nothing to take when the action has nothing to write from it", async () => {
    const plan = (_input: string, now?: unknown): ActionPlan =>
      now === undefined ? planOf("5") : { ...planOf("5"), writes: [], problem: `It is ${String(now)}.` };

    await open({ ...ACTION, Form: undefined, plan });
    vi.mocked(sendWrite).mockResolvedValue({ state: "changed", now: 9 });
    await enter();
    expect([stateName(), said().textContent, confirm().disabled]).toEqual(["input-refused", "It is 9.", true]);
    expect(screen.queryByTestId("capi-action-use")).toBeNull();
    // The answer holds as long as the store has the value that it had then.
    await submitAnyway();
    expect(sendWrite).toHaveBeenCalledTimes(1);
    await change({ replicas: 4 });
    expect(stateName()).toBe("changed");
  });

  it("is not given to an action of two writes, whose value it is not known to be", async () => {
    const plan = vi.fn((typed: string, _now?: unknown): ActionPlan => {
      const { writes, ...said } = planOf(typed);

      return { ...said, writes: [...writes, { ...CHECK(), path: "/spec/version", label: "spec.version", from: 1 }] };
    });

    await open({ ...ACTION, plan });
    await sendFive({ state: "changed", now: 9 });
    expect(stateName()).toBe("changed");
    expect(plan.mock.calls.every(([, now]) => now === undefined)).toBe(true);
  });

  it("is not there when the object left the store, or when another one took its name", async () => {
    await open();
    await type("5");
    await change({ uid: "uid-2" });
    expect([stateName(), confirm().disabled]).toEqual(["gone", true]);
    await change({ uid: "uid-1" });
    expect(stateName()).toBe("ready");
    await change({ there: false });
    expect([stateName(), said().textContent]).toEqual(["gone", "The MachineDeployment is not there any more."]);
  });

  it("ends a write that nobody could tell the end of when it is the number asked: accepted, late, once", async () => {
    await open();
    await sendFive({ state: "unknown", message: "", read: true });
    expect(stateName()).toBe("not-known");
    await change({ replicas: 5 });
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind: "info", message: "The cluster has the number: 5." }]);
    expect(sendWrite).toHaveBeenCalledTimes(1);
  });

  it("gives no notification of a write that nobody could tell the end of when the dialog closes as it arrives", async () => {
    const answer = deferred<WriteOutcome>();

    await open();
    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await type("5");
    await enter();
    await change({ replicas: 5 });
    afterRender = closeAction;
    await answer.resolve({ state: "unknown", message: "", read: true });
    expect(afterRender).toBeUndefined();
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([]);
  });
});

describe("the dry run (SPEC-0018, G10)", () => {
  const wait = (time: number) => act(async () => vi.advanceTimersByTimeAsync(time));

  beforeEach(() => {
    vi.useFakeTimers();
  });

  it("checks the number once the user has stopped typing, with the button off from the change on", async () => {
    const answer = deferred<WriteOutcome>();

    vi.mocked(checkWrite).mockReturnValue(answer.promise);
    await open(CHECKED);
    await type("1");
    await wait(100);
    await type("15");
    expect([stateName(), confirm().disabled]).toEqual(["checking", true]);
    // 500 ms after the last change (P6).
    await wait(499);
    expect(checkWrite).not.toHaveBeenCalled();
    await wait(1);
    expect(vi.mocked(checkWrite).mock.calls.map(([request]) => (request as FieldPatch).to)).toEqual([15]);
    await answer.resolve(ACCEPTED);
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it("asks for the permission of the check too", async () => {
    await open(CHECKED);
    await type("5");
    expect(vi.mocked(mayWrite).mock.calls.map(([{ target }]) => target.resource)).toEqual([
      "machinedeployments",
      "kubeadmcontrolplanes",
    ]);
  });

  it("drops an earlier check with its answer", async () => {
    const first = deferred<WriteOutcome>();

    vi.mocked(checkWrite).mockReturnValueOnce(first.promise);
    await open(CHECKED);
    await type("4");
    await wait(1000);

    const [[, signal]] = vi.mocked(checkWrite).mock.calls;

    await type("5");
    expect(signal.aborted).toBe(true);
    await first.resolve({ state: "refused", code: 422, message: "even" });
    expect(stateName()).toBe("checking");
    await wait(1000);
    expect(stateName()).toBe("ready");
    await type("6");
    expect(stateName()).toBe("checking");
  });

  it("ends with the dialog, and one that has not left is not sent", async () => {
    vi.mocked(checkWrite).mockReturnValue(new Promise(() => undefined));
    await open(CHECKED);
    await type("5");
    await wait(1000);

    const [[, signal]] = vi.mocked(checkWrite).mock.calls;

    act(() => closeAction());
    expect(signal.aborted).toBe(true);

    await act(async () => openAction(CHECKED, opener));
    await type("5");
    act(() => closeAction());
    await wait(1000);
    expect(checkWrite).toHaveBeenCalledTimes(1);
  });

  it("is not sent for an input that the form refuses, nor when either permission is denied", async () => {
    await open(CHECKED);
    await type("");
    await wait(1000);
    expect(checkWrite).not.toHaveBeenCalled();

    for (const denied of ["machinedeployments", "kubeadmcontrolplanes"]) {
      vi.mocked(mayWrite).mockImplementation(async ({ target }) => (target.resource === denied ? "denied" : "allowed"));
      await act(async () => openAction(CHECKED, opener));
      await type("5");
      await wait(1000);
      expect(checkWrite).not.toHaveBeenCalled();
    }
    // The write itself is allowed: the number is not checked, and the button is on.
    expect([stateName(), confirm().disabled]).toEqual(["not-checked", false]);
    expect(said().textContent).toBe(
      "Not checked with the control plane:Your account may not patch kubeadmcontrolplanes in the namespace default.If it refuses the number, the topology of the Cluster stops, its workers included.",
    );
  });

  it("says beside a hint that the control plane would refuse the number, with its words and the button off", async () => {
    const message = "spec.replicas: Forbidden: cannot be an even number when etcd is stacked";

    vi.mocked(checkWrite).mockResolvedValueOnce({ state: "refused", code: 422, message });
    await open(withPlan((plan, typed) => ({ check: CHECKED.plan(typed).check, hint: `${plan.confirm}?` })));
    await type("4");
    await wait(1000);
    expect([stateName(), confirm().disabled]).toEqual(["refused-by-check", true]);
    expect(said().textContent).toBe(`The control plane would refuse this. Nothing was written.${message}`);
    expect(screen.getByTestId("under-field").textContent).toBe("Scale to 4?");
    // An etcd of its own is not told by the number: a check that takes it leaves the hint and the button.
    await type("6");
    await wait(1000);
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    expect(screen.getByTestId("under-field").textContent).toBe("Scale to 6?");
    expect(sendWrite).not.toHaveBeenCalled();
  });

  it.each([
    ["allowed", "refused-by-check", true],
    ["not-known", "not-checked", false],
  ] as const)("answered 403 to an account whose permission is %s reads %s", async (permission, name, off) => {
    vi.mocked(mayWrite).mockResolvedValue(permission);
    vi.mocked(checkWrite).mockResolvedValue({ state: "refused", code: 403, message: "a 403" });
    await open(CHECKED);
    await type("5");
    await wait(1000);
    expect([stateName(), confirm().disabled]).toEqual([name, off]);
    expect(said().textContent).toContain("a 403");
  });

  it("goes with the uid and the number of the control plane, whose request is the plan's", async () => {
    await open(CHECKED);
    await type("5");
    await wait(1000);
    expect(vi.mocked(checkWrite).mock.calls[0][0]).toEqual(CHECK());
  });
});

describe("closed while the write is in flight (SPEC-0018, G7)", () => {
  it.each<[string, WriteOutcome, string, string]>([
    ["accepted", ACCEPTED, "info", "Asked for 5 Machines."],
    ["accepted, late", { state: "accepted", late: true }, "info", "The cluster has the number: 5."],
    [
      "refused",
      { state: "refused", code: 403, message: "no: a policy" },
      "error",
      "Scale MachineDeployment md-0: The API server refused this. Nothing was written. no: a policy",
    ],
    [
      "changed",
      { state: "changed", now: 4 },
      "info",
      "Scale MachineDeployment md-0: This number changed while you were here: it was 3 and is now 4.",
    ],
    [
      "moved",
      { state: "moved" },
      "info",
      "Scale MachineDeployment md-0: The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
    ],
    ["gone", { state: "gone" }, "info", "Scale MachineDeployment md-0: The MachineDeployment is not there any more."],
    [
      "unknown",
      { state: "unknown", message: "a 500", read: false },
      "info",
      "Scale MachineDeployment md-0: The cluster did not say whether it was written. The request may still arrive: look at the object before you send it again. a 500",
    ],
  ])("gives one notification when it ends %s", async (_name, outcome, kind, message) => {
    const answer = deferred<WriteOutcome>();

    await open();
    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await type("5");
    await enter();
    fireEvent.click(cancel());
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([]);
    await answer.resolve(outcome);
    expect(host.notifications).toEqual([{ kind, message }]);
  });

  it("leaves alone the action that was opened meanwhile", async () => {
    const answer = deferred<WriteOutcome>();

    await open();
    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await type("5");
    await enter();
    fireEvent.click(cancel());
    await act(async () => openAction({ ...ACTION, title: "Another" }, opener));
    await answer.resolve(ACCEPTED);
    expect(openedAction()?.action.title).toBe("Another");
    expect([stateName(), host.notifications.length]).toEqual(["input-refused", 1]);
  });
});

describe("an action of several writes (SPEC-0018, G1)", () => {
  // The second write is on another resource, with a value of its own.
  const TWO = withPlan(({ writes }) => ({
    writes: [...writes, { ...requestTo(9, "machinesets", "MachineSet"), from: 1 }],
  }));

  it("sends them in their order, each after the one before, and tells the end once", async () => {
    const first = deferred<WriteOutcome>();

    await open(TWO);
    await type("5");
    vi.mocked(sendWrite).mockReturnValueOnce(first.promise);
    await enter();
    expect(sendWrite).toHaveBeenCalledTimes(1);
    await first.resolve(ACCEPTED);
    expect(vi.mocked(sendWrite).mock.calls.map(([{ target }]) => target.resource)).toEqual([
      "machinedeployments",
      "machinesets",
    ]);
    expect(host.notifications).toEqual([{ kind: "ok", message: "Asked for 5 Machines." }]);
  });

  it("stops at the first that is not accepted, says what is written, and sends again only what is left", async () => {
    await open(TWO);
    await type("5");
    vi.mocked(sendWrite)
      .mockResolvedValueOnce(ACCEPTED)
      .mockResolvedValueOnce({ state: "refused", code: 403, message: "" });
    await enter();
    expect(stateName()).toBe("refused");
    expect(dialog()?.textContent).toContain("Written alreadyPATCH MachineDeployment default/md-0");
    expect(dialog()?.textContent).not.toContain("spec.replicas: 3 -> 5");

    await enter();
    expect(vi.mocked(sendWrite).mock.calls.map(([{ target }]) => target.resource)).toEqual([
      "machinedeployments",
      "machinesets",
      "machinesets",
    ]);
    expect(dialog()).toBeNull();
  });

  it("goes on with what is left when one that nobody could tell the end of has arrived", async () => {
    await open(
      withPlan(({ writes }) => ({
        ...TWO.plan("5"),
        writes: [...writes, ...TWO.plan("5").writes.slice(1)],
        problem: undefined,
      })),
    );
    await type("5");
    vi.mocked(sendWrite).mockResolvedValueOnce({ state: "unknown", message: "", read: true });
    await enter();
    expect(stateName()).toBe("not-known");
    await act(async () =>
      runInAction(() => {
        store.replicas = 5;
      }),
    );
    expect(stateName()).toBe("ready");
    expect(host.notifications).toEqual([]);
    expect(dialog()?.textContent).toContain("Written alreadyPATCH MachineDeployment default/md-0");
    await enter();
    expect(vi.mocked(sendWrite).mock.calls.map(([{ target }]) => target.resource)).toEqual([
      "machinedeployments",
      "machinesets",
    ]);
  });

  it("keeps the answer to a write that comes while the one before it leaves for the value of the store", async () => {
    const first = Promise.withResolvers<WriteOutcome>();
    const second = Promise.withResolvers<WriteOutcome>();

    await open(withPlan((_plan, typed) => ({ ...TWO.plan(typed), problem: undefined })));
    await type("5");
    vi.mocked(sendWrite).mockReturnValueOnce(first.promise).mockReturnValueOnce(second.promise);
    await enter();
    await act(async () =>
      runInAction(() => {
        store.replicas = 5;
      }),
    );
    // Outside `act`, which would run the effects of a render before anything else can come.
    afterRender = () => second.resolve({ state: "changed", now: 2 });
    first.resolve(ACCEPTED);
    await waitFor(() => expect(stateName()).not.toBe("sending"));
    expect(said().textContent).toBe("This number changed while you were here: it was 1 and is now 2.");
  });

  it("says in the notification what was written before the one that was refused", async () => {
    const answer = deferred<WriteOutcome>();

    await open(TWO);
    await type("5");
    vi.mocked(sendWrite).mockResolvedValueOnce(ACCEPTED).mockReturnValueOnce(answer.promise);
    await enter();
    fireEvent.click(cancel());
    await answer.resolve({ state: "refused", code: 403, message: "" });
    expect(host.notifications).toEqual([
      {
        kind: "error",
        message:
          "Scale MachineDeployment md-0: The API server refused this. Nothing was written. Written before it: PATCH MachineDeployment default/md-0.",
      },
    ]);
  });
});

describe("the name to type (SPEC-0018, G4)", () => {
  it("keeps the button off until it is the name, whole", async () => {
    await open(withPlan(() => ({ typedName: "md-0" })));
    await type("5");

    const name = screen.getByLabelText("Type md-0 to confirm");

    expect([said().textContent, confirm().disabled]).toEqual(["Type md-0 to confirm.", true]);
    fireEvent.change(name, { target: { value: "md-" } });
    expect(confirm().disabled).toBe(true);
    fireEvent.change(name, { target: { value: "md-0" } });
    expect([said().textContent, confirm().disabled]).toEqual(["", false]);
  });

  it("is typed between the line that asks for it and the buttons, out of what scrolls", async () => {
    await open(withPlan(() => ({ typedName: "md-0" })));
    await type("5");

    const parts = [...(said().parentElement?.children ?? [])];
    const name = screen.getByTestId("capi-action-name");

    // Between them are the lines and the box of other actions, with nothing in them here.
    expect(
      parts.map((part) => [said(), name, confirm()].findIndex((one) => part.contains(one))).filter((at) => at >= 0),
    ).toEqual([0, 1, 2]);
    expect(parts.some((part) => part.contains(field()))).toBe(false);
  });
});

describe("the keyboard and the focus (SPEC-0018)", () => {
  // The focus goes on by itself in a browser, unless the dialog has moved it: `true` when the key was left to it.
  const tab = (shiftKey = false) =>
    fireEvent.keyDown(document.activeElement ?? document.body, { key: "Tab", code: "Tab", shiftKey });

  it("starts in the first field, else on Cancel", async () => {
    await open();
    expect(document.activeElement).toBe(field());
    await act(async () => openAction({ ...ACTION, Form: undefined, initial: "5" }, opener));
    expect(document.activeElement).toBe(cancel());
  });

  it("keeps Tab in the dialog, both ways and from outside, past what is off", async () => {
    await open();

    // The confirming button is off: Cancel is the last stop.
    cancel().focus();
    expect(tab()).toBe(false);
    expect(document.activeElement).toBe(field());
    expect(tab(true)).toBe(false);
    expect(document.activeElement).toBe(cancel());

    await type("5");
    expect(tab()).toBe(true);
    confirm().focus();
    tab();
    expect(document.activeElement).toBe(field());

    opener.focus();
    tab();
    expect(document.activeElement).toBe(field());
  });

  it("stops at what scrolls and holds no control, as the browser does, so that the keyboard reaches the last words", async () => {
    await open();
    await act(async () => openAction({ ...ACTION, Form: undefined, initial: "5" }, opener));

    const content = screen.getByTestId("capi-action-content");

    confirm().focus();
    expect(tab()).toBe(false);
    expect(document.activeElement, "while it all fits").toBe(cancel());

    // jsdom lays nothing out, and gives no focus to what has no `tabindex`.
    Object.defineProperties(content, { scrollHeight: { value: 900 }, clientHeight: { value: 400 } });
    content.style.overflowY = "auto";
    content.tabIndex = -1;
    expect(tab(true), "back from Cancel").toBe(true);
    confirm().focus();
    expect(tab()).toBe(false);
    expect(document.activeElement).toBe(content);
    expect(tab(), "on to Cancel").toBe(true);
    expect(tab(true)).toBe(false);
    expect(document.activeElement).toBe(confirm());
  });

  it("leaves Tab to the browser on what is no stop, while one is left that way", async () => {
    await open();
    dialog()?.focus();
    expect(document.activeElement).toBe(dialog());
    expect(tab()).toBe(true);
    expect(tab(true)).toBe(false);
    expect(document.activeElement).toBe(cancel());
  });

  it("submits through the button of the form, and ignores an Enter that is held", async () => {
    await open();
    await type("5");
    expect([confirm().type, cancel().type]).toEqual(["submit", "button"]);
    expect(fireEvent.keyDown(field(), { key: "Enter", code: "Enter" })).toBe(true);
    expect(fireEvent.keyDown(field(), { key: "Enter", code: "Enter", repeat: true })).toBe(false);
  });

  it("takes the focus itself while the write is in flight, and gives it back to what had it", async () => {
    const answer = deferred<WriteOutcome>();

    await open();
    await type("5");
    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await enter();
    expect(document.activeElement).toBe(dialog());
    await answer.resolve({ state: "refused", code: 403, message: "" });
    expect(document.activeElement).toBe(field());
  });

  it("closes on Escape and leaves the drawer under it open, with the focus on the button that opened it", async () => {
    const drawer = vi.fn();

    window.addEventListener("keydown", drawer);
    await open();
    fireEvent.keyDown(field(), { key: "Escape", code: "Escape" });
    window.removeEventListener("keydown", drawer);
    expect(dialog()).toBeNull();
    expect(drawer).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
  });

  it("closes on a click outside, not on one in it, and neither reaches the drawer under it", async () => {
    const drawer = vi.fn();

    window.addEventListener("click", drawer);
    await open();
    fireEvent.click(said());
    expect(dialog()).not.toBeNull();
    fireEvent.click(screen.getByTestId("capi-action-dialog"));
    window.removeEventListener("click", drawer);
    expect(dialog()).toBeNull();
    expect(drawer).not.toHaveBeenCalled();
    expect(document.activeElement).toBe(opener);
  });

  it("closes at a change of the address, and nothing of it stays for the next action", async () => {
    await open();
    await type("5");
    act(() => runInAction(() => host.params.set("details", "default/md")));
    expect(dialog()).toBeNull();
    await act(async () => openAction(ACTION, opener));
    expect(field().value).toBe("3");
    await type("5");
    await act(async () => openAction(ACTION, opener));
    expect(field().value).toBe("3");
  });
});

// The two forms of the pause of a Cluster stand for any plan that rests on more than one value.
describe("a plan with a basis (SPEC-0019, Changed)", () => {
  type Forms = { field: boolean | null; annotation: string | null; uid: string; seen: "read" | "gone" | "not-read" };

  const forms = observable<Forms>({ field: true, annotation: null, uid: "uid-md", seen: "read" });
  const ANNOTATION = "/metadata/annotations/cluster.x-k8s.io~1paused";
  const field = () => ({ path: "/spec/paused", label: "spec.paused", from: forms.field, to: null });
  const annotation = () => ({ path: ANNOTATION, label: "the annotation", from: forms.annotation, to: null });
  const base = () => ({
    verb: "patch" as const,
    target: { ...requestTo(5, "clusters", "Cluster").target, name: "md", uid: forms.uid },
    guards: [],
  });

  function resumePlan(): ActionPlan {
    const words = { then: [], others: ["Set by a-tool."], notUndone: [], confirm: "Resume" };
    const told = { accepted: "Asked to resume.", acceptedLate: "It is not paused any more." };

    if (forms.seen === "gone") {
      return { ...words, ...told, writes: [], basis: "", changed: { words: "Never." }, gone: "It is gone." };
    }
    if (forms.seen === "not-read") {
      return { ...words, ...told, writes: [], basis: "", changed: { words: "Never." }, problem: "It was not read." };
    }

    const over = { ...words, ...told, basis: JSON.stringify([forms.field, forms.annotation]) };

    if (forms.field === null && forms.annotation === null) {
      return {
        ...over,
        writes: [
          { ...base(), ...field() },
          { ...base(), ...annotation() },
        ],
        changed: { words: "Not paused any more." },
      };
    }
    return {
      ...over,
      then: [`Takes away ${String(forms.field)} and ${String(forms.annotation)}.`],
      typedName: forms.annotation === "typed" ? "md" : undefined,
      writes: [
        forms.field === null
          ? { ...base(), ...annotation() }
          : { ...base(), ...field(), ...(forms.annotation === null ? {} : { also: [annotation()] }) },
      ],
      changed: { words: "The pause changed.", button: "Show it as it is now" },
      othersTitle: "Who else writes",
    };
  }

  const RESUME: Action<string> = {
    title: "Resume Cluster md",
    object: { kind: "Cluster", namespace: "default", name: "md", cluster: undefined },
    initial: "",
    plan: resumePlan,
  };
  const set = (over: Partial<Forms>) => act(async () => runInAction(() => Object.assign(forms, over)));
  const use = () => screen.queryByTestId("capi-action-use");
  const text = () => dialog()?.textContent ?? "";
  const lastSent = () => vi.mocked(sendWrite).mock.lastCall?.[0];

  beforeEach(() => {
    runInAction(() => Object.assign(forms, { field: true, annotation: null, uid: "uid-md", seen: "read" }));
  });

  it("draws every field of one request, and who else writes", async () => {
    await set({ annotation: "true" });
    await open(RESUME);

    expect(text()).toContain("PATCH Cluster default/mdspec.paused: true -> not setthe annotation: true -> not set");
    expect(screen.getByText("Who else writes")).toBeDefined();
    expect(text()).not.toContain("this number");
    await enter();
    expect(lastSent()).toEqual({ ...base(), ...field(), also: [annotation()] });
  });

  it("keeps what it showed when a form comes, and takes the plan of now with its button", async () => {
    await open(RESUME);
    await set({ annotation: "typed" });

    expect([stateName(), confirm().disabled]).toEqual(["changed", true]);
    expect(said().textContent).toBe("The pause changed.");
    expect(text()).toContain("Takes away true and null.");
    expect(text()).not.toContain("the annotation");
    expect(screen.queryByTestId("capi-action-name")).toBeNull();

    await act(async () => fireEvent.click(use() as HTMLElement));
    expect(text()).toContain("Takes away true and typed.");
    expect([stateName(), use()]).toEqual(["name-to-type", null]);
    await act(async () => fireEvent.change(screen.getByTestId("capi-action-name"), { target: { value: "md" } }));
    await enter();
    expect(lastSent()).toMatchObject({ also: [{ ...annotation(), from: "typed" }] });
  });

  it("follows a form that goes, and what it showed is good again when it is back", async () => {
    await set({ annotation: "true" });
    await open(RESUME);
    await set({ field: null });
    expect(stateName()).toBe("changed");
    await set({ field: true });
    expect([stateName(), confirm().disabled, use()]).toEqual(["ready", false, null]);

    await set({ field: null });
    await act(async () => fireEvent.click(use() as HTMLElement));
    await enter();
    expect(lastSent()).toEqual({ ...base(), ...annotation() });
  });

  it("offers nothing when nothing is left to do", async () => {
    await open(RESUME);
    await set({ field: null });

    expect([stateName(), said().textContent, use(), confirm().disabled]).toEqual([
      "changed",
      "Not paused any more.",
      null,
      true,
    ]);
    expect(text()).toContain("spec.paused: true -> not set");
  });

  it.each([
    ["gone", "gone", "It is gone."],
    ["not-read", "input-refused", "It was not read."],
  ] as const)("keeps what it showed when its object is %s", async (seen, state, words) => {
    await open(RESUME);
    await set({ seen });

    expect([stateName(), said().textContent, confirm().disabled]).toEqual([state, words, true]);
    expect(text()).toContain("spec.paused: true -> not set");
  });

  it("is of the object that it showed: another one with its name is never taken, whatever form pauses it", async () => {
    await open(RESUME);
    await set({ uid: "uid-other", field: null, annotation: "true" });
    // A second render, once the write of the other object was seen.
    await set({ annotation: "false" });

    expect([stateName(), use(), confirm().disabled]).toEqual(["gone", null, true]);
  });

  it("waits for the store after an answer that found another form, then offers what is there", async () => {
    await open(RESUME);
    vi.mocked(sendWrite).mockResolvedValue({ state: "changed", now: true });
    await enter();

    expect([stateName(), said().textContent, use(), confirm().disabled]).toEqual([
      "changed",
      "The pause changed.",
      null,
      true,
    ]);
    await set({ annotation: "true" });
    expect(use()?.textContent).toBe("Show it as it is now");
    await act(async () => fireEvent.click(use() as HTMLElement));
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    // The form of before is what the user sees again, and no answer refutes it any more.
    await set({ annotation: null });
    await act(async () => fireEvent.click(use() as HTMLElement));
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
  });

  it("ends a write that nobody could tell the end of when nothing is left of it: accepted, late", async () => {
    await set({ annotation: "true" });
    await open(RESUME);
    vi.mocked(sendWrite).mockResolvedValue({ state: "unknown", message: "", read: true });
    await enter();
    expect(stateName()).toBe("not-known");
    await set({ field: null, annotation: null });

    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind: "info", message: "It is not paused any more." }]);
  });

  it("ends it too when what is gone was shown by itself before", async () => {
    await set({ field: null, annotation: "true" });
    await open(RESUME);
    await set({ field: true });
    await act(async () => fireEvent.click(use() as HTMLElement));
    vi.mocked(sendWrite).mockResolvedValue({ state: "unknown", message: "", read: true });
    await enter();
    await set({ field: null, annotation: null });

    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind: "info", message: "It is not paused any more." }]);
  });

  it.each<[string, WriteOutcome, string]>([
    ["a refusal", { state: "changed", now: true }, "Resume Cluster md: The pause changed. Nothing was written."],
    // It can have been written, and changed again after it.
    ["no answer", { state: "changed", now: null, unanswered: true }, "Resume Cluster md: The pause changed."],
  ])("says in the notification that the pause changed after %s, and never a number", async (_, outcome, message) => {
    const answer = deferred<WriteOutcome>();

    await open(RESUME);
    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await enter();
    fireEvent.click(cancel());
    await answer.resolve(outcome);
    expect(host.notifications).toEqual([{ kind: "info", message }]);
  });

  it("holds in the strict mode of React", async () => {
    await open(RESUME, true);
    await set({ annotation: "true" });
    await act(async () => fireEvent.click(use() as HTMLElement));
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
  });
});

// U3 of SPEC-0020: an action with no form, whose value is the time of the API server.
describe("a restart (SPEC-0020, P8)", () => {
  const OLD = "2026-12-20T10:00:00Z";
  const FIRST = "2026-12-28T15:20:31Z";
  const SECOND = "2026-12-28T15:21:00Z";
  const OTHER = "2026-12-28T15:19:00Z";
  const LATE = { kind: "info", message: "The cluster has the date." };
  // What the stores hold of the object, and what its view says of it.
  const dated = observable({
    after: OLD as string | null,
    line: "A rollout is on.",
    problem: undefined as string | undefined,
  });

  const RESTART: Action<undefined> = {
    title: "Restart the rollout of MachineDeployment md-0",
    object: { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" },
    initial: undefined,
    plan: () => ({
      problem: dated.problem,
      writes: [
        {
          ...requestTo(0),
          path: "/spec/rollout/after",
          label: "spec.rollout.after",
          from: dated.after,
          to: SERVER_NOW,
        },
      ],
      then: [dated.line],
      others: ["kustomize wrote this date last, and can write it again."],
      othersTitle: "Who else writes this date",
      notUndone: [],
      confirm: "Restart rollout",
      accepted: "Asked to replace the 3 Machines.",
      acceptedLate: "The cluster has the date.",
    }),
  };
  const lost = (sent: string): WriteOutcome => ({ state: "unknown", message: "a 504", read: true, sent });
  const change = (over: Partial<typeof dated>) => act(async () => runInAction(() => Object.assign(dated, over)));

  async function openRestart(over: Partial<ActionPlan> = {}) {
    render(<ActionDialog />);
    await act(async () => openAction({ ...RESTART, plan: () => ({ ...RESTART.plan(undefined), ...over }) }, opener));
  }

  async function sendWith(outcome: WriteOutcome) {
    vi.mocked(sendWrite).mockResolvedValueOnce(outcome);
    await enter();
  }

  beforeEach(() => {
    runInAction(() => Object.assign(dated, { after: OLD, line: "A rollout is on.", problem: undefined }));
  });

  it("opens with the focus on Cancel, or in the name when it is to type, and with its button on", async () => {
    await openRestart();
    expect(document.activeElement).toBe(cancel());
    expect([stateName(), confirm().disabled, confirm().textContent]).toEqual(["ready", false, "Restart rollout"]);

    await act(async () =>
      openAction({ ...RESTART, plan: () => ({ ...RESTART.plan(undefined), typedName: "md-0" }) }, opener),
    );
    expect(document.activeElement).toBe(screen.getByTestId("capi-action-name"));
    expect([stateName(), confirm().disabled]).toEqual(["name-to-type", true]);
  });

  it("lists the date shown in the time of the host, and says who else writes this date, which is no number", async () => {
    await openRestart();
    expect(dialog()?.textContent).toContain(`spec.rollout.after: ${OLD} -> now`);
    expect([...(dialog()?.querySelectorAll("time") ?? [])].map(({ textContent }) => textContent)).toEqual([OLD]);
    expect(dialog()?.textContent).toContain("Who else writes this datekustomize wrote this date last");
    expect(dialog()?.textContent).not.toContain("this number");
  });

  it("says over the buttons why it can be sent no more, with no form that would", async () => {
    await openRestart();
    await change({ problem: `A rollout is already set to start at ${SECOND}.` });
    expect([stateName(), said().textContent, confirm().disabled]).toEqual([
      "input-refused",
      `A rollout is already set to start at ${SECOND}.`,
      true,
    ]);
    expect(said().querySelector("time")?.textContent).toBe(SECOND);
    expect(dialog()?.textContent).not.toContain("What is written");
  });

  it("stops at a date of somebody else, and goes on from it with the lines drawn again", async () => {
    await openRestart();
    await change({ after: OTHER, line: "A rollout is on, and has made 1 new Machine." });
    expect(said().textContent).toBe(
      `This date changed while you were here: it is now ${OTHER}, so a restart may be on already.`,
    );
    expect(said().querySelector("time")?.textContent).toBe(OTHER);
    expect([confirm().disabled, screen.getByTestId("capi-action-use").textContent]).toEqual([true, "Go on"]);

    fireEvent.click(screen.getByText("Go on"));
    expect([stateName(), confirm().disabled]).toEqual(["ready", false]);
    expect(dialog()?.textContent).toContain(`spec.rollout.after: ${OTHER} -> now`);
    expect(dialog()?.textContent).toContain("has made 1 new Machine.");
    await enter();
    expect(
      vi.mocked(sendWrite).mock.calls.map(([sent]) => [(sent as FieldPatch).from, (sent as FieldPatch).to]),
    ).toEqual([[OTHER, SERVER_NOW]]);
  });

  it("stops at a date that was taken away, and at one that the write found", async () => {
    await openRestart();
    await change({ after: null });
    expect(said().textContent).toBe("This date changed while you were here: it is not set any more.");
    fireEvent.click(screen.getByText("Go on"));
    expect(dialog()?.textContent).toContain("spec.rollout.after: not set -> now");

    await sendWith({ state: "changed", now: OTHER });
    expect([stateName(), said().querySelector("time")?.textContent]).toEqual(["changed", OTHER]);
    expect(host.notifications).toEqual([]);
  });

  it("tells after a close the date that the write found in the time of the host, and a message as it came", async () => {
    async function toldAfterClose(outcome: WriteOutcome) {
      const answer = deferred<WriteOutcome>();

      host.notifications.length = 0;
      vi.mocked(sendWrite).mockReturnValueOnce(answer.promise);
      await openRestart();
      await enter();
      fireEvent.click(cancel());
      await answer.resolve(outcome);
      expect(host.notifications).toHaveLength(1);

      const { container } = render(<>{host.notifications[0].message as ReactNode}</>);

      return { text: container.textContent, date: container.querySelector("time")?.textContent };
    }

    expect(await toldAfterClose({ state: "changed", now: OTHER })).toEqual({
      text: `Restart the rollout of MachineDeployment md-0: This date changed while you were here: it is now ${OTHER}, so a restart may be on already.`,
      date: OTHER,
    });
    cleanup();
    expect(await toldAfterClose({ state: "refused", code: 422, message: `no restart before ${SECOND}` })).toEqual({
      text: `Restart the rollout of MachineDeployment md-0: The API server refused this. Nothing was written. no restart before ${SECOND}`,
      date: undefined,
    });
  });

  it("leaves the message of the API server as it came, with its dates", async () => {
    await openRestart();
    await sendWith({ state: "refused", code: 422, message: `no restart before ${SECOND}` });
    expect(said().textContent).toContain(`no restart before ${SECOND}`);
    expect(said().querySelector("time")).toBeNull();
  });

  it("ends when the date of a send that nobody could tell the end of arrives: accepted, late, once", async () => {
    await openRestart();
    await sendWith(lost(FIRST));
    expect([stateName(), confirm().disabled]).toEqual(["not-known", false]);
    expect(said().textContent).toContain("and the date is still the one shown.");
    await change({ after: FIRST });
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([LATE]);
    expect(sendWrite).toHaveBeenCalledTimes(1);
  });

  it("takes another date after it for one of somebody else", async () => {
    await openRestart();
    await sendWith(lost(FIRST));
    await change({ after: OTHER });
    expect(stateName()).toBe("changed");
    expect(host.notifications).toEqual([]);
  });

  it("is accepted, late, when a second send finds the date of the first", async () => {
    await openRestart();
    await sendWith(lost(FIRST));
    await sendWith({ state: "changed", now: FIRST });
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([LATE]);
    expect(sendWrite).toHaveBeenCalledTimes(2);
  });

  it("keeps the date of each send, and not that of the last alone", async () => {
    await openRestart();
    await sendWith(lost(FIRST));
    await sendWith(lost(SECOND));
    await change({ after: FIRST });
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([LATE]);
  });

  it("is accepted, late, when the first date arrives after a second send that was refused", async () => {
    await openRestart();
    await sendWith(lost(FIRST));
    await sendWith({ state: "refused", code: 429, message: "" });
    expect(stateName()).toBe("refused");
    await change({ after: FIRST });
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([LATE]);
  });

  it.each([
    ["with the dialog open", false],
    ["with the dialog closed", true],
  ])("tells the end once when the first date arrives while the second is in flight, %s", async (_what, closed) => {
    const answer = deferred<WriteOutcome>();

    await openRestart();
    await sendWith(lost(FIRST));
    vi.mocked(sendWrite).mockReturnValueOnce(answer.promise);
    await enter();
    await change({ after: FIRST });
    expect([stateName(), host.notifications]).toEqual(["sending", []]);
    if (closed) act(() => closeAction());
    await answer.resolve({ state: "changed", now: FIRST });
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([LATE]);
  });

  it("forgets the dates with the dialog", async () => {
    await openRestart();
    await sendWith(lost(FIRST));
    // The next action, with no close before it.
    await act(async () => openAction(RESTART, opener));
    await change({ after: FIRST });
    expect(stateName()).toBe("changed");
  });
});
