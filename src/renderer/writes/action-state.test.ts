// @vitest-environment jsdom

import { Common } from "@freelensapp/extensions";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SERVER_NOW } from "../../common/views/write-requests";
import {
  arrivedLate,
  closeAction,
  confirmationOf,
  isReplaced,
  objectOf,
  openAction,
  openedAction,
  writeKeyOf,
  writesToSend,
} from "./action-state";

import type {
  AnnotationPatch,
  DeleteRequest,
  FieldPatch,
  ObjectCreate,
  WriteOutcome,
} from "../../common/views/write-requests";
import type { Action, ActionPlan, ConfirmedWrite, KnownOfAction } from "./action-state";

const REQUEST: FieldPatch = {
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

const CONTROL_PLANE: FieldPatch = {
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

const DELETE: DeleteRequest = { verb: "delete", target: REQUEST.target };
const DELETED: ConfirmedWrite = { request: DELETE, shown: null, live: null, replaced: false, permission: "allowed" };
const MARK: AnnotationPatch = {
  verb: "annotate",
  target: REQUEST.target,
  key: "example.io/mark",
  from: null,
  to: "",
  bare: false,
};
const UNMARK: AnnotationPatch = { ...MARK, from: "a", to: null };

function createOf(name: string): ObjectCreate {
  return {
    verb: "create",
    target: {
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "clusters",
      kind: "Cluster",
      namespace: "default",
      name,
    },
    body: {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name, namespace: "default" },
      spec: { topology: { version: "v1.36.1" } },
    },
  };
}

const CREATE = createOf("demo");
const CREATED: ConfirmedWrite = { request: CREATE, shown: null, live: null, replaced: false, permission: "allowed" };
const LOST = { request: CREATE, outcome: { state: "unknown", message: "a 504", read: true } } as const;
const LOST_WORDS =
  "The cluster did not say whether it was created, and there is no Cluster default/demo now. The request may still arrive: look at the list before you send again, under another name too.";
const ACKNOWLEDGE = { label: "I know.", of: "v1.36.1 to v1.37.0" };
const CREATE_QUESTION = {
  verb: "create",
  target: { group: "cluster.x-k8s.io", resource: "clusters", namespace: "default" },
} as const;
const CREATE_WORDS = {
  checking: "Checking with the cluster. Nothing is written.",
  refused: "The cluster would refuse this. Nothing was written.",
  notChecked: { before: "Not checked with the cluster:", after: "It is checked when you create it." },
};

function creation(over: Partial<ActionPlan> = {}, rest: Partial<KnownOfAction> = {}): KnownOfAction {
  return withPlan(
    { writes: [CREATE], check: CREATE, checkWords: CREATE_WORDS, ...over },
    { writes: [CREATED], check: { permission: "allowed", outcome: { state: "accepted", late: false } }, ...rest },
  );
}

const answered = (outcome: WriteOutcome) => ({ check: { permission: "allowed", outcome } }) as const;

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
        words:
          "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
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

describe("the states that the other actions add (SPEC-0021, SPEC-0024, SPEC-0025, SPEC-0026)", () => {
  const WARNED = { state: "accepted", late: false, warnings: ["one", "two"], answer: { spec: {} } } as const;
  const UNCHECKED = { is: () => true, words: "It would not check its variables", accepted: "Not checked." };

  it.each<[string, KnownOfAction, ReturnType<typeof confirmationOf>]>([
    [
      "Not allowed, by what the action asks for itself",
      creation({}, { asked: { question: CREATE_QUESTION, permission: "denied" } }),
      { name: "not-allowed", words: "Your account may not create clusters in the namespace default.", on: false },
    ],
    [
      "Not allowed, with what the action says after it",
      creation(
        { writes: [], afterDenial: "You can copy the object." },
        { writes: [], asked: { question: CREATE_QUESTION, permission: "denied" } },
      ),
      {
        name: "not-allowed",
        words: "Your account may not create clusters in the namespace default. You can copy the object.",
        on: false,
      },
    ],
    [
      "Asking, by what the action asks for itself",
      creation({}, { asked: { question: CREATE_QUESTION, permission: "asking" } }),
      { name: "asking", words: "Asking the cluster whether you may do this.", on: false },
    ],
    [
      "Not ready",
      creation({ notReady: "This ClusterClass is not ready." }),
      { name: "not-ready", words: "This ClusterClass is not ready.", on: false },
    ],
    [
      "Input refused, by what is missing, before what is wrong",
      creation({ problem: "Wrong.", missing: [{ label: "region", fieldId: "f-region" }] }),
      {
        name: "input-refused",
        words: "Still to fill in:",
        missing: [{ label: "region", fieldId: "f-region" }],
        on: false,
      },
    ],
    ["nothing is missing", creation({ missing: [] }), { name: "ready", on: true }],
    [
      "Reading",
      withPlan({ writes: [DELETE], waiting: "Reading what goes with this Cluster." }, { writes: [DELETED] }),
      { name: "reading", words: "Reading what goes with this Cluster.", on: false },
    ],
    [
      "Checking, in the words of the action",
      creation({}, { check: { permission: "allowed" } }),
      { name: "checking", words: "Checking with the cluster. Nothing is written.", on: false },
    ],
    [
      "Refused by a check, in the words of the action",
      creation({}, answered({ state: "refused", code: 422, message: "no", causes: [{ field: "spec", message: "x" }] })),
      {
        name: "refused-by-check",
        words: "The cluster would refuse this. Nothing was written.",
        message: "no",
        on: false,
      },
    ],
    [
      "Refused by a check, with the lines of the action for its causes",
      creation(
        { refusalLines: (causes) => causes.map(({ field }) => `At ${field}.`) },
        answered({ state: "refused", code: 422, message: "no", causes: [{ field: "spec", message: "x" }] }),
      ),
      {
        name: "refused-by-check",
        words: "The cluster would refuse this. Nothing was written.",
        lines: ["At spec."],
        on: false,
      },
    ],
    [
      "Refused by a check with no cause, whose message stays",
      creation({ refusalLines: () => ["Never."] }, answered({ state: "refused", code: 422, message: "no" })),
      {
        name: "refused-by-check",
        words: "The cluster would refuse this. Nothing was written.",
        message: "no",
        on: false,
      },
    ],
    [
      "Unchecked",
      creation({ unchecked: UNCHECKED }, answered(WARNED)),
      { name: "unchecked", words: "It would not check its variables:", lines: ["one", "two"], on: false },
    ],
    [
      "Unchecked with no warning",
      creation({ unchecked: UNCHECKED }, answered({ ...WARNED, warnings: [] })),
      { name: "unchecked", words: "It would not check its variables.", on: false },
    ],
    [
      "Warned",
      creation({ unchecked: { ...UNCHECKED, is: () => false } }, answered(WARNED)),
      { name: "warned", words: "The cluster warns:", lines: ["one", "two"], on: true },
    ],
    [
      "Ready, with no warning",
      creation({ unchecked: { ...UNCHECKED, is: () => false } }, answered({ ...WARNED, warnings: [] })),
      { name: "ready", on: true },
    ],
    [
      "To acknowledge",
      withPlan({ acknowledge: ACKNOWLEDGE }),
      { name: "to-acknowledge", words: "Tick the box to go on.", on: false },
    ],
    [
      "To acknowledge again, of another text",
      withPlan({ acknowledge: ACKNOWLEDGE }, { acknowledged: "v1.36.1 to v1.36.4" }),
      { name: "to-acknowledge", words: "Tick the box to go on.", on: false },
    ],
    [
      "acknowledged",
      withPlan({ acknowledge: ACKNOWLEDGE }, { acknowledged: ACKNOWLEDGE.of }),
      { name: "ready", on: true },
    ],
    [
      "Refused, with the lines of the action for its causes",
      creation(
        { refusalLines: (causes) => causes.map(({ field }) => `At ${field}.`) },
        {
          standing: {
            request: CREATE,
            outcome: { state: "refused", code: 422, message: "no", causes: [{ field: "spec", message: "x" }] },
          },
        },
      ),
      { name: "refused", words: "The API server refused this. Nothing was written.", lines: ["At spec."], on: true },
    ],
    [
      "Look again",
      creation({ notice: "The ClusterClass changed." }),
      { name: "look-again", words: "The ClusterClass changed.", on: true },
    ],
  ])("%s", (_name, state, expected) => {
    expect(confirmationOf(state)).toEqual(expected);
  });

  it("come in one order, each said when those before it are gone", () => {
    const REFUSAL = { permission: "allowed", outcome: { state: "refused", code: 409, message: "" } } as const;
    // Everything holds; each step takes away the first.
    const steps: [string, Partial<ActionPlan>, Partial<KnownOfAction>][] = [
      ["sending", {}, {}],
      ["gone", {}, { sending: false }],
      ["not-allowed", { gone: undefined }, {}],
      ["not-ready", {}, { asked: { question: CREATE_QUESTION, permission: "asking" } }],
      ["changed", { notReady: undefined }, {}],
      ["input-refused", {}, { writes: [CREATED] }],
      ["reading", { missing: undefined }, {}],
      ["asking", { waiting: undefined }, {}],
      ["checking", {}, { asked: { question: CREATE_QUESTION, permission: "allowed" } }],
      ["refused-by-check", {}, { check: REFUSAL }],
      ["unchecked", {}, answered(WARNED)],
      ["name-to-type", { unchecked: undefined }, {}],
      ["to-acknowledge", {}, { typedName: "demo" }],
      ["refused", {}, { acknowledged: ACKNOWLEDGE.of }],
      ["not-checked", {}, { standing: undefined, check: { permission: "allowed", outcome: LOST.outcome } }],
      ["look-again", {}, answered(WARNED)],
      ["warned", { notice: undefined }, {}],
      ["ready", {}, answered({ ...WARNED, warnings: [] })],
    ];
    let state = creation(
      {
        gone: "Gone.",
        notReady: "Not ready.",
        missing: [{ label: "region", fieldId: "f" }],
        waiting: "Reading.",
        unchecked: UNCHECKED,
        typedName: "demo",
        acknowledge: ACKNOWLEDGE,
        notice: "Look.",
      },
      {
        sending: true,
        asked: { question: CREATE_QUESTION, permission: "denied" },
        writes: [CREATED, { ...WRITE, live: 4 }],
        check: { permission: "allowed" },
        standing: REFUSED,
      },
    );
    const said = steps.map(([, plan, over]) => {
      state = { ...state, ...over, plan: { ...state.plan, ...plan } };
      return confirmationOf(state);
    });

    expect(said.map(({ name }) => name)).toEqual(steps.map(([name]) => name));
    expect(said.map(({ on }) => on)).toEqual([...Array(13).fill(false), ...Array(5).fill(true)]);
  });

  it.each([
    [400, "refused-by-check"],
    [403, "refused-by-check"],
    [404, "refused-by-check"],
    [409, "refused-by-check"],
    [422, "refused-by-check"],
    [429, "not-checked"],
    [500, "not-checked"],
  ])("a check of a create answered %i reads %s", (code, name) => {
    expect(confirmationOf(creation({}, answered({ state: "refused", code, message: "why" })))).toEqual(
      name === "refused-by-check"
        ? { name, words: CREATE_WORDS.refused, message: "why", on: false }
        : {
            name,
            words: CREATE_WORDS.notChecked.before,
            message: "why",
            after: CREATE_WORDS.notChecked.after,
            on: true,
          },
    );
  });

  it.each([404, 409])("a check of a field answered %i is still no refusal", (code) => {
    expect(confirmationOf(checkedBy({ state: "refused", code, message: "why" })).name).toBe("not-checked");
  });
});

describe("a mark that changed (SPEC-0021)", () => {
  const marked = (request: AnnotationPatch, shown: string | null, live: string | null) =>
    confirmationOf(known({ writes: [{ ...WRITE, request: { ...request, from: live }, shown, live }] }));

  it("leaves nothing to do when somebody set it, or took it off, meanwhile", () => {
    expect(marked(MARK, null, "b")).toEqual({ name: "changed", words: "Somebody marked it meanwhile.", on: false });
    expect(marked(UNMARK, "a", null)).toEqual({
      name: "changed",
      words: "Somebody took the mark off meanwhile.",
      on: false,
    });
  });

  it("is taken as it is now when it is to be taken off with another value", () => {
    expect(marked(UNMARK, "a", "b")).toEqual({
      name: "changed",
      words: "Somebody set this mark again meanwhile.",
      use: "Use it",
      on: false,
    });
  });

  it("that nobody could tell the end of has arrived when the key is there, whatever its value", () => {
    const standing = { request: MARK, outcome: { state: "unknown", message: "", read: true } } as const;
    const lost = (live: string | null) => known({ standing, writes: [{ ...WRITE, request: MARK, shown: null, live }] });

    expect([arrivedLate(lost("b")), arrivedLate(lost(null))]).toEqual([true, false]);
    expect(confirmationOf(lost("b")).name).toBe("not-known");
  });

  it("is sent from the value shown", () => {
    expect(writesToSend([{ ...WRITE, request: UNMARK, shown: "b", live: "b" }])).toEqual([{ ...UNMARK, from: "b" }]);
    expect(writesToSend([{ ...WRITE, request: MARK, shown: null, live: null }])).toEqual([MARK]);
  });
});

describe("a deletion", () => {
  const LOST_DELETE = { request: DELETE, outcome: { state: "unknown", message: "", read: true } } as const;
  const lostDelete = (plan: Partial<ActionPlan> = {}, writes: readonly ConfirmedWrite[] = [DELETED]) =>
    withPlan({ writes: [DELETE], ...plan }, { writes, standing: LOST_DELETE });

  it("has no value to change, and can be sent", () => {
    expect(confirmationOf(withPlan({ writes: [DELETE] }, { writes: [DELETED] }))).toEqual({ name: "ready", on: true });
  });

  it.each([
    ["the object has a deletion time", lostDelete({ deleting: true })],
    ["the object left the store", lostDelete({ gone: "The Machine is not there any more.", writes: [] }, [])],
    ["another object has its name", lostDelete({}, [{ ...DELETED, replaced: true }])],
  ])("that nobody could tell the end of has arrived when %s, and is not Gone", (_name, state) => {
    expect(arrivedLate(state)).toBe(true);
    expect(confirmationOf(state).name).toBe("not-known");
  });

  it("has not arrived while the object is as it was, nor by what happens after a refusal", () => {
    const refused = { request: DELETE, outcome: { state: "refused", code: 409, message: "" } } as const;

    expect(arrivedLate(lostDelete())).toBe(false);
    expect(arrivedLate({ ...lostDelete({ gone: "Gone." }), standing: refused })).toBe(false);
    expect(confirmationOf({ ...lostDelete({ gone: "Gone." }), standing: refused }).name).toBe("gone");
  });
});

describe("a create that nobody could tell the end of (SPEC-0024)", () => {
  const BESIDE = [{ words: LOST_WORDS, message: "a 504" }];

  it("stands beside the state, whatever it is, and leaves the button as it is", () => {
    expect(confirmationOf(creation({}, { lost: LOST }))).toEqual({ name: "ready", beside: BESIDE, on: true });
    expect(confirmationOf(creation({ problem: "Wrong." }, { lost: LOST }))).toEqual({
      name: "input-refused",
      words: "Wrong.",
      beside: BESIDE,
      on: false,
    });
  });

  it("stands before the words of an Escape over what was typed", () => {
    const leaving = { words: "Press Escape again, or Cancel, to lose what you wrote." };

    expect(confirmationOf(creation({}, { lost: LOST, leaving: true })).beside).toEqual([...BESIDE, leaving]);
    expect(confirmationOf(creation({}, { leaving: true })).beside).toEqual([leaving]);
  });

  it("has arrived when a store has it with every value that was sent, whatever is typed now", () => {
    const { body } = CREATE;
    const other = { ...body, spec: { topology: { version: "v1.35.0" } } };
    const now = { writes: [{ ...CREATED, request: createOf("another") }], lost: LOST };

    expect(arrivedLate(creation({}, { ...now, stored: { ...body, status: {} } }))).toBe(true);
    expect(arrivedLate(creation({}, { ...now, stored: other }))).toBe(false);
    expect(arrivedLate(creation({}, now))).toBe(false);
    expect(arrivedLate(creation({}, { stored: body }))).toBe(false);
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

// "The code" of SPEC-0020, P8.
describe("the date of a restart", () => {
  const SENT = "2026-12-28T15:20:31Z";
  const OLD = "2026-12-20T10:00:00Z";
  const RESTART: FieldPatch = {
    ...REQUEST,
    path: "/spec/rollout/after",
    label: "spec.rollout.after",
    to: SERVER_NOW,
  };
  const DATED: ConfirmedWrite = { ...WRITE, request: { ...RESTART, from: OLD }, shown: OLD, live: OLD };
  const sentDates = new Map([[writeKeyOf(RESTART), [SENT, "2026-12-28T15:21:00Z"]]]);

  it("is always something to write, and is ready with nothing sent", () => {
    const state = known({ writes: [DATED], sentDates });

    expect(writesToSend(state.writes)).toEqual([DATED.request]);
    expect([arrivedLate(state), confirmationOf(state)]).toEqual([false, { name: "ready", on: true }]);
  });

  it("reads Changed in words of its own, with a button that goes on, once somebody else wrote another", () => {
    const now = "2026-12-28T15:19:00Z";

    expect(confirmationOf(known({ writes: [{ ...DATED, live: now }], sentDates }))).toEqual({
      name: "changed",
      words: `This date changed while you were here: it is now ${now}, so a restart may be on already.`,
      use: "Go on",
      on: false,
    });
    expect(confirmationOf(known({ writes: [{ ...DATED, live: null }] }))).toMatchObject({
      words: "This date changed while you were here: it is not set any more.",
      use: "Go on",
    });
  });

  it.each([
    ["with no outcome that stands", undefined],
    ["after a second send that was refused", REFUSED],
    ["after one that nobody could tell the end of", UNKNOWN],
  ])("has arrived when the object has one of those that were sent, %s", (_what, standing) => {
    const arrived = known({ writes: [{ ...DATED, live: SENT }], sentDates, standing });

    expect(arrivedLate(arrived)).toBe(true);
    expect(confirmationOf(arrived).name).not.toBe("changed");
  });

  it("has not when the date that was sent is of another write", () => {
    const other = known({
      writes: [{ ...DATED, live: SENT }],
      sentDates: new Map([[writeKeyOf(REQUEST), [SENT]]]),
    });

    expect(arrivedLate(other)).toBe(false);
    expect(confirmationOf(other).name).toBe("changed");
  });

  it("is said to be still the one shown when nobody could tell the end", () => {
    const standing = {
      request: DATED.request,
      outcome: { state: "unknown", message: "a 504", read: true, sent: SENT },
    } as const;

    expect(confirmationOf(known({ writes: [DATED], sentDates, standing }))).toMatchObject({
      name: "not-known",
      words: expect.stringContaining("whether it was written, and the date is still the one shown."),
      on: true,
    });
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

  it("knows a create through a change of its name, and tells each other verb and each mark apart", () => {
    expect(writeKeyOf(createOf("another"))).toBe(writeKeyOf(CREATE));

    const keys = [REQUEST, DELETE, MARK, { ...MARK, key: "example.io/other" }, CREATE].map(writeKeyOf);

    expect(new Set(keys).size).toBe(5);
  });
});

describe("the object of an action", () => {
  const object = { kind: "MachineDeployment", namespace: "default", name: "md-0", cluster: "md", uid: "uid-1" };
  const action: Action<string> = { title: "Create Cluster", object, initial: "", plan: () => PLAN };

  it("is named from what is typed when it is a function", () => {
    expect(objectOf(action, "demo")).toBe(object);
    expect(objectOf({ ...action, object: (name) => ({ ...object, name }) }, "demo").name).toBe("demo");
  });

  it("is another one when a write on it, and on no other, has another uid (SPEC-0026)", () => {
    const again = { ...REQUEST, target: { ...REQUEST.target, uid: "uid-2" } };

    expect(isReplaced(object, again)).toBe(true);
    expect(isReplaced(object, REQUEST)).toBe(false);
    expect(isReplaced({ ...object, uid: undefined }, again)).toBe(false);
    expect(isReplaced({ ...object, kind: "Machine" }, again)).toBe(false);
    expect(isReplaced({ ...object, namespace: "other" }, again)).toBe(false);
    expect(isReplaced({ ...object, name: "md-1" }, again)).toBe(false);
    expect(isReplaced({ ...object, kind: "Cluster", name: "demo" }, CREATE)).toBe(false);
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

  it("begins what the action begins, once, after it is open, and ends it as it closes or as the next one opens", () => {
    const signals: AbortSignal[] = [];
    const open: boolean[] = [];
    const reading: Action<number> = {
      ...action,
      opened: (signal) => {
        signals.push(signal);
        open.push(openedAction()?.action.opened === reading.opened);
      },
    };

    openAction(reading, button());
    expect([signals.length, open, signals[0].aborted]).toEqual([1, [true], false]);
    openAction(reading, button());
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, false]);
    closeAction();
    expect(signals.map(({ aborted }) => aborted)).toEqual([true, true]);
  });

  it("stays open when what the action begins throws, which the log says", () => {
    const error = vi.spyOn(Common.logger, "error").mockImplementation(() => undefined);

    openAction(
      {
        ...action,
        opened: () => {
          throw new Error("no client");
        },
      },
      button(),
    );
    expect(openedAction()).toBeDefined();
    expect(error.mock.calls).toEqual([["[CAPI] Scale MachineDeployment md-0: Error: no client"]]);
    error.mockRestore();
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

  // The table Parts has one for each entry (SPEC-0018, P2).
  it("gives it to the button of the same name among those of the same test id, and to the first when none has it", () => {
    const named = (name: string) => {
      const drawn = button("scale");

      drawn.setAttribute("aria-label", name);
      return drawn;
    };
    const first = named("Scale md-0");
    const opener = named("Scale md-1");

    openAction(action, opener);
    opener.remove();

    const again = named("Scale md-1");

    closeAction();
    expect(document.activeElement).toBe(again);

    openAction(action, again);
    again.remove();
    closeAction();
    expect(document.activeElement).toBe(first);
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

describe("a plan with a basis (SPEC-0019, Changed)", () => {
  const CHANGED = { words: "The pause changed while you were here.", button: "Show it as it is now" };
  const basis = (over: Partial<ActionPlan>, refuted = false, rest: Partial<KnownOfAction> = {}) =>
    withPlan({ basis: "a", changed: CHANGED, ...over }, { basis: { shown: "a", refuted }, ...rest });

  it.each<[string, KnownOfAction, unknown]>([
    ["is ready while its basis is the one shown", basis({}), { name: "ready", on: true }],
    [
      "is changed with another, in the words and with the button of the plan of now",
      basis({ basis: "b" }),
      { name: "changed", words: CHANGED.words, use: CHANGED.button, on: false },
    ],
    [
      "offers nothing when nothing is left",
      basis({ basis: "b", changed: { words: "This Cluster is paused already." } }),
      { name: "changed", words: "This Cluster is paused already.", on: false },
    ],
    [
      "says that nothing is left as it opens, with no other basis shown before",
      basis({ basis: "b", changed: { words: "This Cluster is paused already." } }, false, {
        basis: undefined,
        writes: [{ ...WRITE, shown: 5, live: 5 }],
      }),
      { name: "input-refused", words: "This Cluster is paused already.", on: false },
    ],
    [
      "says it too once that basis is the one shown",
      basis({ changed: { words: "This Cluster is paused already." } }, false, {
        writes: [{ ...WRITE, shown: 5, live: 5 }],
      }),
      { name: "input-refused", words: "This Cluster is paused already.", on: false },
    ],
    [
      "says nothing of a write that would change nothing while something is left",
      basis({}, false, { writes: [{ ...WRITE, shown: 5, live: 5 }] }),
      { name: "input-refused", on: false },
    ],
    [
      "is changed with no button after an answer that the store does not have yet",
      basis({}, true),
      { name: "changed", words: CHANGED.words, on: false },
    ],
    [
      "says that its object is gone, and not that it changed",
      basis({ basis: "", gone: "The Cluster is not there any more." }),
      { name: "gone", words: "The Cluster is not there any more.", on: false },
    ],
    [
      "says that its object could not be read, and not that it changed",
      basis({ basis: "", problem: "The Cluster could not be read." }),
      { name: "input-refused", words: "The Cluster could not be read.", on: false },
    ],
  ])("%s", (_name, state, expected) => {
    expect(confirmationOf(state)).toEqual(expected);
  });

  it("is not changed by a write that nobody could tell the end of and that has arrived", () => {
    const arrived = basis({ basis: "b" }, false, {
      standing: UNKNOWN,
      writes: [{ ...WRITE, request: { ...REQUEST, from: 5 }, shown: 5, live: 5 }],
    });

    expect(arrivedLate(arrived)).toBe(true);
    expect(confirmationOf(arrived).name).not.toBe("changed");
  });
});
