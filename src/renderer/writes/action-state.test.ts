// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from "vitest";
import {
  arrivedLate,
  closeAction,
  confirmationOf,
  openAction,
  openedAction,
  writeKeyOf,
  writesToSend,
} from "./action-state";

import type { WriteOutcome, WriteRequest } from "../../common/views/write-requests";
import type { Action, ActionPlan, ConfirmedWrite, KnownOfAction } from "./action-state";

const REQUEST: WriteRequest = {
  verb: "patch",
  target: {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "machinedeployments",
    kind: "MachineDeployment",
    namespace: "default",
    name: "md-0",
    uid: "uid-1",
  },
  guards: [],
  path: "/spec/replicas",
  label: "spec.replicas",
  from: 3,
  to: 5,
};

const CONTROL_PLANE: WriteRequest = {
  ...REQUEST,
  target: {
    ...REQUEST.target,
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    kind: "KubeadmControlPlane",
    name: "cp",
  },
};

const PLAN: ActionPlan = {
  writes: [REQUEST],
  then: [],
  others: [],
  notUndone: [],
  confirm: "Scale to 5",
  accepted: "Asked.",
  acceptedLate: "It has it.",
};

const WRITE: ConfirmedWrite = { request: REQUEST, shown: 3, live: 3, replaced: false, permission: "allowed" };

function known(over: Partial<KnownOfAction> = {}): KnownOfAction {
  return { plan: PLAN, writes: [WRITE], sending: false, typedName: "", ...over };
}

function withPlan(over: Partial<ActionPlan>, rest: Partial<KnownOfAction> = {}): KnownOfAction {
  return known({ plan: { ...PLAN, ...over }, ...rest });
}

function checkedBy(outcome: WriteOutcome | undefined, permission: "allowed" | "not-known" | "denied" = "allowed") {
  return withPlan({ check: CONTROL_PLANE }, { check: { permission, outcome } });
}

const MOVED = { request: REQUEST, outcome: { state: "moved" } } as const;
const REFUSED = { request: REQUEST, outcome: { state: "refused", code: 403, message: "no: a policy" } } as const;
const UNKNOWN = { request: REQUEST, outcome: { state: "unknown", message: "a 500", read: true } } as const;
const GONE = { request: REQUEST, outcome: { state: "gone" } } as const;

describe("the state of the confirmation (SPEC-0018, the table of its states)", () => {
  it.each<[string, KnownOfAction, ReturnType<typeof confirmationOf>]>([
    ["Sending", known({ sending: true }), { name: "sending", words: "Sent, waiting for the answer.", on: false }],
    [
      "Gone, by an outcome",
      known({ standing: GONE }),
      { name: "gone", words: "The MachineDeployment is not there any more.", on: false },
    ],
    [
      "Gone, from the store",
      withPlan({ gone: "The Cluster is not there any more.", writes: [] }, { writes: [] }),
      { name: "gone", words: "The Cluster is not there any more.", on: false },
    ],
    [
      "Gone, with another object of its name",
      known({ writes: [{ ...WRITE, replaced: true }] }),
      { name: "gone", words: "The MachineDeployment is not there any more.", on: false },
    ],
    [
      "Not allowed",
      known({ writes: [{ ...WRITE, permission: "denied" }] }),
      {
        name: "not-allowed",
        words: "Your account may not patch machinedeployments in the namespace default.",
        on: false,
      },
    ],
    [
      "Changed",
      known({ writes: [{ ...WRITE, live: 4 }] }),
      {
        name: "changed",
        words: "This number changed while you were here: it was 3 and is now 4.",
        use: "Use 4",
        on: false,
      },
    ],
    [
      "Input refused",
      withPlan({ problem: "Write a whole number, 0 or more." }),
      { name: "input-refused", words: "Write a whole number, 0 or more.", on: false },
    ],
    [
      "A write that would change nothing",
      known({ writes: [{ ...WRITE, shown: 5, live: 5 }] }),
      { name: "input-refused", on: false },
    ],
    [
      "Asking",
      known({ writes: [{ ...WRITE, permission: "asking" }] }),
      { name: "asking", words: "Asking the cluster whether you may do this.", on: false },
    ],
    [
      "Checking",
      checkedBy(undefined),
      { name: "checking", words: "Checking the number with the control plane. Nothing is written.", on: false },
    ],
    [
      "Refused by a check",
      checkedBy({ state: "refused", code: 422, message: "spec.replicas: Forbidden" }),
      {
        name: "refused-by-check",
        words: "The control plane would refuse this. Nothing was written.",
        message: "spec.replicas: Forbidden",
        on: false,
      },
    ],
    [
      "Name to type",
      withPlan({ typedName: "md-0" }, { typedName: "md-" }),
      { name: "name-to-type", words: "Type md-0 to confirm.", on: false },
    ],
    [
      "Refused",
      known({ standing: REFUSED }),
      {
        name: "refused",
        words: "The API server refused this. Nothing was written.",
        message: "no: a policy",
        on: true,
      },
    ],
    [
      "Moved",
      known({ standing: MOVED }),
      {
        name: "moved",
        words: "The list in the topology changed meanwhile, and nothing was written. Send it again.",
        on: true,
      },
    ],
    [
      "Not known",
      known({ standing: UNKNOWN }),
      {
        name: "not-known",
        words:
          "The cluster did not say whether it was written, and the object still has 3. The request may still arrive: look at the object before you send it again.",
        message: "a 500",
        on: true,
      },
    ],
    [
      "Not checked",
      checkedBy({ state: "unknown", message: "a 503", read: false }),
      {
        name: "not-checked",
        words: "Not checked with the control plane:",
        message: "a 503",
        after: "If it refuses the number, the topology of the Cluster stops, its workers included.",
        on: true,
      },
    ],
    ["Ready", known(), { name: "ready", on: true }],
    ["Ready, with a check that passed", checkedBy({ state: "accepted", late: false }), { name: "ready", on: true }],
    [
      "Ready, no answer about the permission",
      known({ writes: [{ ...WRITE, permission: "not-known" }] }),
      { name: "ready", on: true },
    ],
    ["Ready, with the name typed", withPlan({ typedName: "md-0" }, { typedName: "md-0" }), { name: "ready", on: true }],
    [
      "Ready, with blanks around the name typed",
      withPlan({ typedName: "md-0" }, { typedName: " md-0  " }),
      { name: "ready", on: true },
    ],
    [
      "Name to type, in another case",
      withPlan({ typedName: "md-0" }, { typedName: "MD-0" }),
      { name: "name-to-type", words: "Type md-0 to confirm.", on: false },
    ],
    ["Ready, with a hint", withPlan({ hint: "An even number is refused." }), { name: "ready", on: true }],
  ])("%s", (_name, state, expected) => {
    expect(confirmationOf(state)).toEqual(expected);
  });

  it("says the first of the table when several hold, and is off while one of them turns the button off", () => {
    // Everything holds; each step takes away the first.
    const steps: [string, Partial<KnownOfAction>][] = [
      ["sending", {}],
      ["gone", { sending: false }],
      ["not-allowed", { plan: { ...PLAN, problem: "No.", check: CONTROL_PLANE, typedName: "md-0" } }],
      ["changed", { writes: [{ ...WRITE, live: 4, permission: "asking" }] }],
      ["input-refused", { writes: [{ ...WRITE, permission: "asking" }] }],
      ["asking", { plan: { ...PLAN, check: CONTROL_PLANE, typedName: "md-0" } }],
      ["checking", { writes: [WRITE] }],
      ["refused-by-check", { check: { permission: "allowed", outcome: { state: "refused", code: 400, message: "" } } }],
      ["name-to-type", { check: { permission: "denied" } }],
      ["refused", { typedName: "md-0" }],
      ["not-checked", { standing: undefined }],
    ];
    let state = known({
      sending: true,
      plan: { ...PLAN, gone: "Gone.", problem: "No.", check: CONTROL_PLANE, typedName: "md-0" },
      writes: [{ ...WRITE, live: 4, permission: "denied" }],
      check: { permission: "allowed" },
      standing: REFUSED,
    });
    const said = steps.map(([, over]) => {
      state = { ...state, ...over };
      return confirmationOf(state);
    });

    expect(said.map(({ name }) => name)).toEqual(steps.map(([name]) => name));
    expect(said.map(({ on }) => on)).toEqual([...Array(9).fill(false), true, true]);
  });

  it("takes a value not set for null, in the words and on the button", () => {
    expect(confirmationOf(known({ writes: [{ ...WRITE, shown: null, live: 1 }] })).words).toBe(
      "This number changed while you were here: it was not set and is now 1.",
    );
    expect(confirmationOf(known({ writes: [{ ...WRITE, live: null }] })).use).toBe("Use not set");
  });

  it("compares each write of a plan of several", () => {
    const second = { ...WRITE, request: CONTROL_PLANE, shown: 1, live: 3 };

    expect(confirmationOf(known({ writes: [WRITE, second] })).words).toBe(
      "This number changed while you were here: it was 1 and is now 3.",
    );
  });
});

describe("the answer of a dry run (SPEC-0018, G10)", () => {
  const refusal = (code: number): WriteOutcome => ({ state: "refused", code, message: `a ${code}` });

  it.each([
    [400, "allowed", "refused-by-check"],
    [422, "allowed", "refused-by-check"],
    [422, "not-known", "refused-by-check"],
    [403, "allowed", "refused-by-check"],
    [403, "not-known", "not-checked"],
    [404, "allowed", "not-checked"],
    [409, "allowed", "not-checked"],
    [429, "allowed", "not-checked"],
  ] as const)("a %i to an account whose permission is %s reads %s", (code, permission, name) => {
    const state = confirmationOf(checkedBy(refusal(code), permission));

    expect([state.name, state.message, state.on]).toEqual([name, `a ${code}`, name === "not-checked"]);
  });

  it("is not there without the permission, and says which one is missing", () => {
    expect(confirmationOf(checkedBy(undefined, "denied"))).toMatchObject({
      name: "not-checked",
      message: "Your account may not patch kubeadmcontrolplanes in the namespace default.",
      on: true,
    });
  });

  it("says that it gave no answer when it has no message", () => {
    expect(confirmationOf(checkedBy({ state: "unknown", message: "", read: false })).message).toBe(
      "it gave no answer.",
    );
  });

  it("waits for the answer about its own permission", () => {
    expect(confirmationOf(withPlan({ check: CONTROL_PLANE }, { check: { permission: "asking" } })).name).toBe("asking");
  });
});

describe("a write that nobody could tell the end of (SPEC-0018, Not known)", () => {
  it("has arrived when the object has its value, and is then no change of somebody else", () => {
    const arrived = known({ standing: UNKNOWN, writes: [{ ...WRITE, live: 5 }] });

    expect(arrivedLate(arrived)).toBe(true);
    expect(confirmationOf(arrived).name).toBe("not-known");
  });

  it("has not while the object has another value, which reads Changed", () => {
    const other = known({ standing: UNKNOWN, writes: [{ ...WRITE, live: 4 }] });

    expect(arrivedLate(other)).toBe(false);
    expect(confirmationOf(other).name).toBe("changed");
  });

  it("is no other outcome: after a refusal the value that was asked is a change of somebody else", () => {
    const refused = known({ standing: REFUSED, writes: [{ ...WRITE, live: 5 }] });

    expect(arrivedLate(refused)).toBe(false);
    expect(confirmationOf(refused).name).toBe("changed");
  });
});

describe("what is sent (SPEC-0018, G1, G2)", () => {
  it("goes from the value shown, and leaves out what would change nothing", () => {
    const done = { ...WRITE, request: CONTROL_PLANE, shown: 5 };

    expect(writesToSend([{ ...WRITE, shown: 2 }, done])).toEqual([{ ...REQUEST, from: 2 }]);
  });

  it("knows a write by the names of its object and of its field, whatever the uid and the index", () => {
    const again = { ...REQUEST, path: "/spec/other", target: { ...REQUEST.target, uid: "uid-2" } };

    expect(writeKeyOf(again)).toBe(writeKeyOf(REQUEST));
    expect(writeKeyOf({ ...REQUEST, label: "spec.paused" })).not.toBe(writeKeyOf(REQUEST));
    expect(writeKeyOf(CONTROL_PLANE)).not.toBe(writeKeyOf(REQUEST));
  });
});

describe("the open action of the frame", () => {
  const action: Action<number> = {
    title: "Scale MachineDeployment md-0",
    object: { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md" },
    initial: 3,
    plan: () => PLAN,
  };

  function button(testId?: string): HTMLButtonElement {
    const element = document.createElement("button");

    if (testId !== undefined) element.dataset.testid = testId;
    document.body.append(element);
    return element;
  }

  afterEach(() => {
    closeAction();
    document.body.replaceChildren();
  });

  it("is one: the next takes its place, with an id of its own", () => {
    openAction(action, button());

    const first = openedAction();

    openAction(action, button());
    expect(openedAction()?.id).not.toBe(first?.id);
    closeAction();
    expect(openedAction()).toBeUndefined();
  });

  it("gives the focus back to its button as it closes", () => {
    const opener = button("scale");

    openAction(action, opener);
    closeAction();
    expect(document.activeElement).toBe(opener);
  });

  it("gives it to the button of the same test id when the view drew it anew", () => {
    const opener = button("scale");

    button("another");
    openAction(action, opener);
    opener.remove();

    const again = button("scale");

    closeAction();
    expect(document.activeElement).toBe(again);
  });

  it("gives it to nothing when the button is gone and had no test id", () => {
    const opener = button();

    button();
    openAction(action, opener);
    opener.remove();
    closeAction();
    expect(document.activeElement).toBe(document.body);
  });

  // The dialog of the host calls its `close` at any change of the address (H6).
  it("closes harmlessly when none is open", () => {
    const opener = button();

    openAction(action, opener);
    closeAction();

    const focus = vi.spyOn(opener, "focus");

    closeAction();
    expect(focus).not.toHaveBeenCalled();
  });
});
