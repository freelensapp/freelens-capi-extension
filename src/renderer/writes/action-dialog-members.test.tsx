// @vitest-environment jsdom

import { Common } from "@freelensapp/extensions";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ActionDialog } from "./action-dialog";
import styles from "./action-dialog.module.scss";
import { closeAction, openAction, openedAction } from "./action-state";
import { checkWrite, lookFor, mayDo, mayWrite, sendWrite } from "./cluster-writes";

import type {
  AnnotationPatch,
  DeleteRequest,
  ObjectCreate,
  WriteOutcome,
  WritePermission,
} from "../../common/views/write-requests";
import type { Action, ActionAsideProps, ActionFormProps, ActionPlan } from "./action-state";

// What the actions that create, delete, mark and upgrade ask of the confirmation (SPEC-0021, SPEC-0024, SPEC-0025,
// SPEC-0026), with actions of the test. The module that writes is replaced, as in `action-dialog.test.tsx`.
vi.mock("./cluster-writes", () => ({
  sendWrite: vi.fn(),
  checkWrite: vi.fn(),
  mayWrite: vi.fn(),
  lookFor: vi.fn(),
  mayDo: vi.fn(),
}));

const ACCEPTED: WriteOutcome = { state: "accepted", late: false };
const CREATED: WriteOutcome = { state: "accepted", late: false, warnings: [], answer: { spec: {} } };
const LOST: WriteOutcome = { state: "unknown", message: "a 504", read: true };

// What the stores hold, observable as they are.
const store = observable({
  uid: "uid-1",
  there: true,
  deleting: false,
  mark: null as string | null,
  waiting: undefined as string | undefined,
  of: "v1 to v2",
});
const clusters = observable.map<string, unknown>([], { deep: false });

const TARGET = {
  group: "cluster.x-k8s.io",
  version: "v1beta2",
  resource: "machines",
  kind: "Machine",
  namespace: "default",
  name: "m-0",
};

const deletion = (): DeleteRequest => ({ verb: "delete", target: { ...TARGET, uid: store.uid } });
const mark = (): AnnotationPatch => ({
  verb: "annotate",
  target: { ...TARGET, uid: store.uid },
  key: "example.io/mark",
  from: store.mark,
  to: "",
  bare: false,
});

function deletePlan(over: Partial<ActionPlan> = {}): ActionPlan {
  return {
    gone: store.there ? undefined : "The Machine is not there any more.",
    deleting: store.deleting,
    waiting: store.waiting,
    writes: store.there ? [deletion()] : [],
    then: ["It goes away."],
    others: ["A Pod that may not be moved holds it."],
    notUndone: ["A deletion cannot be stopped."],
    confirm: "Delete",
    accepted: "Asked to delete Machine m-0.",
    acceptedLate: "Machine m-0 is being deleted.",
    ...over,
  };
}

function deleting(over: () => Partial<ActionPlan> = () => ({}), rest: Partial<Action<undefined>> = {}) {
  const action: Action<undefined> = {
    title: "Delete Machine m-0",
    object: { kind: "Machine", namespace: "default", name: "m-0", cluster: "md", uid: "uid-1" },
    initial: undefined,
    plan: () => deletePlan(over()),
    ...rest,
  };

  return action;
}

interface Typed {
  readonly name: string;
  readonly namespace: string;
}

function createOf({ name, namespace }: Typed): ObjectCreate {
  return {
    verb: "create",
    target: { ...TARGET, resource: "clusters", kind: "Cluster", namespace, name },
    body: {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Cluster",
      metadata: { name, namespace },
      spec: { topology: { version: "v1.36.1" } },
    },
  };
}

function Form({ input, change, causes }: ActionFormProps<Typed>) {
  return (
    <>
      <input
        id="field-name"
        data-testid="name"
        value={input.name}
        onChange={(event) => change({ ...input, name: event.target.value })}
      />
      <input
        id="field-namespace"
        data-testid="namespace"
        value={input.namespace}
        onChange={(event) => change({ ...input, namespace: event.target.value })}
      />
      <textarea data-testid="text" />
      <input data-testid="choice" role="combobox" aria-expanded="false" aria-controls="none" readOnly />
      <span data-testid="causes">{causes?.map(({ field, message }) => `${field}: ${message}`).join()}</span>
    </>
  );
}

function Aside({ input, checked }: ActionAsideProps<Typed>) {
  return (
    <pre>
      {input.name} {checked?.state ?? "not checked"}
    </pre>
  );
}

function createPlan(input: Typed, over: Partial<ActionPlan> = {}): ActionPlan {
  const missing = Object.entries(input)
    .filter(([, value]) => value === "")
    .map(([label]) => ({ label, fieldId: `field-${label}` }));

  return {
    missing,
    writes: missing.length > 0 ? [] : [createOf(input)],
    check: missing.length > 0 ? undefined : createOf(input),
    then: [],
    others: [],
    notUndone: [],
    confirm: "Create Cluster",
    accepted: `Asked for the Cluster ${input.namespace}/${input.name}.`,
    acceptedLate: `The Cluster ${input.namespace}/${input.name} is there.`,
    ...over,
  };
}

function creating(over: Partial<ActionPlan> = {}, rest: Partial<Action<Typed>> = {}): Action<Typed> {
  return {
    title: "Create Cluster",
    object: ({ name, namespace }) => ({ kind: "Cluster", namespace, name, cluster: undefined }),
    initial: { name: "demo", namespace: "default" },
    Form,
    Aside,
    guarded: true,
    quiet: true,
    asks: ({ namespace }) =>
      namespace === ""
        ? undefined
        : { verb: "create", target: { group: TARGET.group, resource: "clusters", namespace } },
    stored: ({ namespace, name }) => clusters.get(`${namespace}/${name}`),
    plan: (input) => createPlan(input, over),
    ...rest,
  };
}

function deferred<Value>() {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });

  return { promise, resolve: (value: Value) => act(async () => resolve(value)) };
}

let opener: HTMLButtonElement;

async function open<Input>(action: Action<Input>) {
  render(<ActionDialog />);
  await act(async () => openAction(action, opener));
}

// The dry run goes when the typing has stopped.
async function settle(milliseconds = 500) {
  await act(async () => vi.advanceTimersByTimeAsync(milliseconds));
}

async function openCreate(over: Partial<ActionPlan> = {}, rest: Partial<Action<Typed>> = {}) {
  await open(creating(over, rest));
  await settle();
}

const dialog = () => screen.queryByRole("dialog");
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const cancel = () => screen.getByTestId<HTMLButtonElement>("capi-action-cancel");
const said = () => screen.getByTestId("capi-action-state");
const beside = () => screen.getByTestId("capi-action-beside").textContent;
const state = () => [said().dataset.state, confirm().disabled ? "off" : "on"];
const box = () => screen.getByTestId<HTMLInputElement>("capi-action-acknowledge");
const titles = () => [...(dialog()?.querySelectorAll("h6") ?? [])].map(({ textContent }) => textContent);

async function type(value: string, field = "name") {
  await act(async () => fireEvent.change(screen.getByTestId(field), { target: { value } }));
}

async function press(button: () => HTMLElement = confirm) {
  await act(async () => button().click());
}

const escape = (over: KeyboardEventInit = {}) =>
  act(() => fireEvent.keyDown(document.activeElement ?? document.body, { key: "Escape", code: "Escape", ...over }));

async function change(over: Partial<typeof store>) {
  await act(async () => runInAction(() => Object.assign(store, over)));
}

beforeEach(() => {
  host.reset();
  vi.useFakeTimers();
  runInAction(() => {
    Object.assign(store, {
      uid: "uid-1",
      there: true,
      deleting: false,
      mark: null,
      waiting: undefined,
      of: "v1 to v2",
    });
    clusters.clear();
  });
  vi.mocked(sendWrite).mockReset().mockResolvedValue(ACCEPTED);
  vi.mocked(checkWrite).mockReset().mockResolvedValue(CREATED);
  vi.mocked(mayWrite).mockReset().mockResolvedValue("allowed");
  vi.mocked(mayDo).mockReset().mockResolvedValue("allowed");
  vi.mocked(lookFor).mockReset().mockResolvedValue(LOST);
  opener = document.createElement("button");
  document.body.append(opener);
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  opener.remove();
  vi.useRealTimers();
});

describe("the parts that an action adds", () => {
  const LISTS = [
    { title: "Look at this first", tone: "warning", lines: ["Another tool wrote it."] },
    { title: "What goes", lines: ["Its Node."] },
    { title: "What stays", lines: [] },
  ] as const;
  const Preview = () => <p>From v1 to v2.</p>;

  it("stand in one order, with the title that the action gives the others, and none without a line", async () => {
    await open(deleting(() => ({ lists: LISTS, preview: Preview, othersTitle: "What can hold it", typedName: "m-0" })));
    expect(titles()).toEqual([
      "What is written",
      "Look at this first",
      "What goes",
      "What happens then",
      "What can hold it",
      "What is not undone",
    ]);

    const text = dialog()?.textContent ?? "";
    const places = ["What goes", "From v1 to v2.", "What happens then"].map((part) => text.indexOf(part));

    expect(places).toEqual([...places].sort((one, other) => one - other));
    expect(places).not.toContain(-1);
  });

  it("have the mark of a warning on the list of that tone alone", async () => {
    await open(deleting(() => ({ lists: LISTS })));

    const lists = screen.getAllByTestId("capi-action-list");

    expect(lists.map(({ dataset }) => dataset.tone)).toEqual(["warning", undefined]);
    expect(lists.map((list) => list.className)).toEqual([styles.warning, ""]);
    expect(lists.map((list) => list.textContent?.includes("Another tool wrote it."))).toEqual([true, false]);
    expect(lists.map((list) => list.querySelectorAll('[data-icon="warning"]').length)).toEqual([1, 0]);
  });

  it("leave the confirmation when the preview throws", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await open(
      deleting(() => ({
        preview: Broken,
      })),
    );
    expect(within(screen.getByTestId("capi-action-preview")).getByText("Error: no preview")).toBeDefined();
    expect(state()).toEqual(["ready", "on"]);
    await press();
    expect(sendWrite).toHaveBeenCalledTimes(1);
    error.mockRestore();
  });

  it("draw a preview again for another object, though the one before threw", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);

    await openCreate({ preview: BrokenOnce });
    expect(screen.getByTestId("capi-action-preview").querySelector(".ErrorBoundary")).not.toBeNull();
    broken = false;
    await type("other");
    expect(screen.getByTestId("capi-action-preview").textContent).toBe("whole");
    broken = true;
    error.mockRestore();
  });

  it("draw no row for a namespace that is not chosen, and name the object from what is typed", async () => {
    await openCreate({}, { initial: { name: "demo", namespace: "" } });

    const rows = () => [...(dialog()?.querySelectorAll(".DrawerItem") ?? [])].map(({ textContent }) => textContent);

    expect(rows().some((row) => row?.startsWith("Namespace"))).toBe(false);
    await type("team", "namespace");
    expect(rows()[0]).toBe("Namespaceteam");
  });

  it("say what is read before the user can confirm, until it is", async () => {
    await change({ waiting: "Reading what goes with it." });
    await open(deleting());
    expect([...state(), said().textContent]).toEqual(["reading", "off", "Reading what goes with it."]);
    await change({ waiting: undefined });
    expect(state()).toEqual(["ready", "on"]);
  });

  it("ask for no name while a problem of an action with no form stands, which takes the line", async () => {
    let problem: string | undefined = "It is the cluster that you are in.";

    await open(deleting(() => ({ typedName: "m-0", problem: store.waiting === undefined ? problem : undefined })));
    expect(screen.queryByTestId("capi-action-name")).toBeNull();
    expect([...state(), said().textContent]).toEqual(["input-refused", "off", problem]);
    expect(titles()).not.toContain("What is written");
    problem = undefined;
    await change({ uid: "uid-1", waiting: "Reading." });
    expect(screen.getByTestId("capi-action-name")).toBeDefined();
  });
});

let broken = true;

function Broken(): never {
  throw new Error("no preview");
}

function BrokenOnce() {
  if (broken) throw new Error("no preview");
  return <>whole</>;
}

describe("the box to tick (SPEC-0025, P9)", () => {
  const acknowledging = () => deleting(() => ({ acknowledge: { label: "I know.", of: store.of } }));

  async function tick() {
    await act(async () => fireEvent.click(box()));
  }

  it("turns the button on, and off again", async () => {
    await open(acknowledging());
    expect(box().closest("label")?.textContent).toBe("I know.");
    expect([box().checked, ...state()]).toEqual([false, "to-acknowledge", "off"]);
    await tick();
    expect([box().checked, ...state()]).toEqual([true, "ready", "on"]);
    await tick();
    expect([box().checked, ...state()]).toEqual([false, "to-acknowledge", "off"]);
  });

  it("is cleared by another text, and does not come back ticked with the first one", async () => {
    await open(acknowledging());
    await tick();
    await change({ of: "v1 to v3" });
    expect([box().checked, ...state()]).toEqual([false, "to-acknowledge", "off"]);
    await change({ of: "v1 to v2" });
    expect([box().checked, ...state()]).toEqual([false, "to-acknowledge", "off"]);
  });

  it("does not have the focus first, and is a stop of Tab", async () => {
    await open(acknowledging());
    expect(document.activeElement).toBe(cancel());
    fireEvent.keyDown(cancel(), { key: "Tab", code: "Tab" });
    expect(document.activeElement).toBe(box());
  });

  it("is off while the write is in flight", async () => {
    const answer = deferred<WriteOutcome>();

    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await open(acknowledging());
    await tick();
    await press();
    expect(box().matches(":disabled")).toBe(true);
    await answer.resolve({ state: "refused", code: 403, message: "" });
    expect(box().matches(":disabled")).toBe(false);
  });
});

describe("a question of the action's own (SPEC-0024, P14)", () => {
  it("is not asked without a namespace, then once for each, in the place of those of the writes", async () => {
    await openCreate({}, { initial: { name: "demo", namespace: "" } });
    expect(mayDo).not.toHaveBeenCalled();
    expect(state()).toEqual(["input-refused", "off"]);
    for (const namespace of ["one", "two", "one"]) {
      await type(namespace, "namespace");
      await settle();
    }
    expect(vi.mocked(mayDo).mock.calls.map(([question]) => question)).toEqual(
      ["one", "two"].map((namespace) => ({
        verb: "create",
        target: { group: "cluster.x-k8s.io", resource: "clusters", namespace },
      })),
    );
    expect(mayWrite).not.toHaveBeenCalled();
  });

  it("says a denial while no write is listed, and sends no dry run after one", async () => {
    vi.mocked(mayDo).mockResolvedValue("denied");
    await openCreate({ afterDenial: "You can copy the object." }, { initial: { name: "", namespace: "default" } });

    const words = "Your account may not create clusters in the namespace default. You can copy the object.";

    expect([...state(), said().textContent]).toEqual(["not-allowed", "off", words]);
    await type("demo");
    await settle();
    expect([said().textContent, vi.mocked(checkWrite).mock.calls.length]).toEqual([words, 0]);
  });

  it("holds the dry run until it is answered, and ends with the dialog", async () => {
    const answer = deferred<WritePermission>();

    vi.mocked(mayDo).mockReturnValue(answer.promise);
    await openCreate();
    expect([...state(), vi.mocked(checkWrite).mock.calls.length]).toEqual(["asking", "off", 0]);
    await answer.resolve("allowed");
    await settle();
    expect([...state(), vi.mocked(checkWrite).mock.calls.length]).toEqual(["ready", "on", 1]);

    const signal = vi.mocked(mayDo).mock.calls[0][1];

    expect(signal.aborted).toBe(false);
    act(() => closeAction());
    expect(signal.aborted).toBe(true);
  });
});

describe("the form of two panes (SPEC-0024, The form)", () => {
  const pane = () => screen.getByTestId("capi-action-aside").textContent;

  it("has the pane beside the fields, with the answer about the input of now alone", async () => {
    const answer = deferred<WriteOutcome>();

    await openCreate();
    expect(screen.getByTestId("capi-action").className).toBe(`${styles.dialog} ${styles.wide}`);
    expect(pane()).toBe("demo accepted");
    vi.mocked(checkWrite).mockReturnValue(answer.promise);
    await type("other");
    expect(pane()).toBe("other not checked");
    await settle();
    await answer.resolve(CREATED);
    expect(pane()).toBe("other accepted");
  });

  it("is of one pane without it", async () => {
    await open(deleting());
    expect(screen.getByTestId("capi-action").className).toBe(styles.dialog);
    expect(screen.queryByTestId("capi-action-aside")).toBeNull();
  });

  it("names what is missing over the buttons, each name a button to its field", async () => {
    await openCreate({}, { initial: { name: "", namespace: "" } });
    expect([...state(), said().textContent]).toEqual(["input-refused", "off", "Still to fill in: name, namespace."]);

    const [, namespace] = screen.getAllByTestId<HTMLButtonElement>("capi-action-missing");

    expect(namespace.type).toBe("button");
    await press(() => namespace);
    expect(document.activeElement).toBe(screen.getByTestId("namespace"));
    expect(checkWrite).not.toHaveBeenCalled();
  });

  it("says over the buttons that the form refuses a value, whose field can be out of sight", async () => {
    const problem = "Some values are refused by the form.";

    await openCreate({ problem });
    expect([...state(), said().textContent]).toEqual(["input-refused", "off", problem]);
  });

  it("sends no dry run while something is missing, or while nothing can be sent", async () => {
    await openCreate({ missing: [{ label: "region", fieldId: "x" }], check: createOf(creating().initial) });
    expect(checkWrite).not.toHaveBeenCalled();
    await act(async () => openAction(creating({ notReady: "Not ready." }), opener));
    await settle();
    expect([...state(), vi.mocked(checkWrite).mock.calls.length]).toEqual(["not-ready", "off", 0]);
  });

  it("gives the form the causes of a check, then of a send, each until the next change", async () => {
    const refused = (message: string): WriteOutcome => ({
      state: "refused",
      code: 422,
      message: "no",
      causes: [{ field: "spec.topology", message }],
    });
    const causes = () => screen.getByTestId("causes").textContent;

    vi.mocked(checkWrite).mockResolvedValueOnce(refused("of the check"));
    await openCreate();
    expect([causes(), ...state()]).toEqual(["spec.topology: of the check", "refused-by-check", "off"]);
    await type("other");
    expect(causes()).toBe("");
    await settle();
    vi.mocked(sendWrite).mockResolvedValue(refused("of the send"));
    await press();
    expect([causes(), ...state()]).toEqual(["spec.topology: of the send", "refused", "on"]);
    await type("another");
    expect(causes()).toBe("");
  });
});

describe("the keyboard of a guarded form (SPEC-0024, Keyboard)", () => {
  const LEAVING = "Press Escape again, or Cancel, to lose what you wrote.";
  const drawer = vi.fn();

  beforeEach(() => {
    drawer.mockReset();
    window.addEventListener("keydown", drawer);
  });

  afterEach(() => window.removeEventListener("keydown", drawer));

  it("closes at the first Escape while nothing was typed", async () => {
    await openCreate();
    await escape();
    expect([dialog(), drawer.mock.calls.length]).toEqual([null, 0]);
    expect(document.activeElement).toBe(opener);
  });

  it("asks for a second Escape after something was typed, and a change begins again", async () => {
    await openCreate();
    await type("other");
    await escape();
    expect(beside()).toBe(LEAVING);
    await type("others");
    expect(beside()).toBe("");
    await escape();
    expect([dialog() === null, beside()]).toEqual([false, LEAVING]);
    await escape();
    expect([dialog(), drawer.mock.calls.length]).toEqual([null, 0]);
  });

  // The Select of the host prevents the default of every Escape, and closes its menu before the body hears it.
  function choice(open: boolean) {
    const field = screen.getByTestId("choice");

    field.setAttribute("aria-expanded", String(open));
    field.addEventListener("keydown", (event) => {
      event.preventDefault();
      field.setAttribute("aria-expanded", "false");
    });
    field.focus();
  }

  it("closes at an Escape on a Select whose menu is closed, while nothing was typed", async () => {
    await openCreate();
    choice(false);
    await escape();
    expect([dialog(), drawer.mock.calls.length]).toEqual([null, 0]);
  });

  it("asks for a second Escape on a Select whose menu is closed, after something was typed", async () => {
    await openCreate();
    await type("other");
    choice(false);
    await escape();
    expect([dialog() === null, beside()]).toEqual([false, LEAVING]);
  });

  it("takes an Escape on a section that is open, which does nothing with it", async () => {
    await openCreate();
    screen.getByTestId("choice").setAttribute("aria-expanded", "true");
    screen.getByTestId("choice").focus();
    await escape();
    expect(dialog()).toBeNull();
  });

  it("leaves alone an Escape that an open menu took, and one that is held", async () => {
    await openCreate();
    await type("other");
    choice(true);
    await escape();
    expect(beside()).toBe("");
    await escape();
    await escape({ repeat: true });
    expect([dialog() === null, beside(), drawer.mock.calls.length]).toEqual([false, LEAVING, 0]);
  });

  it("needs the two while the create is in flight", async () => {
    vi.mocked(sendWrite).mockReturnValue(new Promise(() => undefined));
    await openCreate();
    await type("other");
    await settle();
    await press();
    await escape();
    expect([...state(), beside()]).toEqual(["sending", "off", LEAVING]);
    await escape();
    expect(dialog()).toBeNull();
  });

  it("does nothing at a click outside", async () => {
    await openCreate();
    fireEvent.click(screen.getByTestId("capi-action-dialog"));
    expect(dialog()).not.toBeNull();
  });

  it("sends nothing at an Enter in a field, and leaves that of a button and of a text", async () => {
    const enter = (element: HTMLElement) => fireEvent.keyDown(element, { key: "Enter", code: "Enter" });

    await openCreate();
    expect(["name", "text"].map((id) => enter(screen.getByTestId(id)))).toEqual([false, true]);
    expect(enter(confirm())).toBe(true);
  });
});

describe("after an acceptance", () => {
  const WARNED: WriteOutcome = { ...CREATED, warnings: ["unknown field"] } as WriteOutcome;
  const UNCHECKED = {
    is: (answer: { spec: unknown }) => answer.spec === "bare",
    words: "Not whole:",
    accepted: "Bare.",
  };

  it.each<[string, WriteOutcome, string, string]>([
    ["whole", CREATED, "ok", "Asked for the Cluster default/demo."],
    ["with a warning", WARNED, "info", "Asked for the Cluster default/demo. The cluster answered with a warning."],
    ["that was not checked", { ...WARNED, answer: { spec: "bare" } } as WriteOutcome, "info", "Bare."],
    ["late", { ...WARNED, late: true } as WriteOutcome, "info", "The Cluster default/demo is there."],
  ])("one %s has its notification, and the action goes on", async (_name, outcome, kind, message) => {
    const accepted = vi.fn(() => expect(openedAction()).toBeUndefined());

    vi.mocked(sendWrite).mockResolvedValue(outcome);
    await openCreate({ unchecked: UNCHECKED }, { accepted });
    await press();
    expect(host.notifications).toEqual([{ kind, message }]);
    expect(accepted.mock.calls).toEqual([[outcome, createOf(creating().initial)]]);
  });

  it.each([
    ["closed the dialog", async () => press(cancel)],
    ["opened another action", async () => act(async () => openAction(deleting(), opener))],
  ])("the action does not go on when the user %s meanwhile", async (_name, leave) => {
    const answer = deferred<WriteOutcome>();
    const accepted = vi.fn();

    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await openCreate({}, { accepted });
    await press();
    await leave();
    await answer.resolve(CREATED);
    expect(accepted).not.toHaveBeenCalled();
    expect(host.notifications).toEqual([{ kind: "info", message: "Asked for the Cluster default/demo." }]);
  });
});

describe("a quiet action closed in flight (SPEC-0024, P13)", () => {
  it.each<[string, WriteOutcome, string, string]>([
    [
      "refused",
      { state: "refused", code: 422, message: "a secret value" },
      "error",
      "The Cluster default/demo was refused, and nothing was written.",
    ],
    [
      "unknown",
      { state: "unknown", message: "a secret value", read: false },
      "info",
      "Create Cluster: The cluster did not say whether it was created. The request may still arrive: look at the list before you send again, under another name too.",
    ],
  ])("tells that it was %s with no word of the API server", async (_name, outcome, kind, message) => {
    const answer = deferred<WriteOutcome>();

    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await openCreate();
    await press();
    await press(cancel);
    await answer.resolve(outcome);
    expect(host.notifications).toEqual([{ kind, message }]);
  });
});

describe("a create that nobody could tell the end of (SPEC-0024, The requests)", () => {
  const WORDS =
    "The cluster did not say whether it was created, and there is no Cluster default/demo now. The request may still arrive: look at the list before you send again, under another name too.a 504";
  const UNREAD_WORDS = WORDS.replace(", and there is no Cluster default/demo now", "");
  const FOUND: WriteOutcome = { state: "accepted", late: true, warnings: [], answer: { spec: {} } };
  const ARRIVED = [{ kind: "info", message: "The Cluster default/demo is there." }];

  async function lose(rest: Partial<Action<Typed>> = {}) {
    vi.mocked(sendWrite).mockResolvedValueOnce(LOST);
    await openCreate({}, rest);
    await press();
  }

  it("stands beside the state over a change of the name, with the button on", async () => {
    await lose();
    expect([...state(), beside()]).toEqual(["ready", "on", WORDS]);
    await type("other");
    await settle();
    expect([...state(), beside()]).toEqual(["ready", "on", WORDS]);
  });

  it("is looked for before the next send, which does not leave when it is there", async () => {
    const accepted = vi.fn();
    const look = deferred<WriteOutcome>();

    await lose({ accepted });
    await type("other");
    await settle();
    vi.mocked(lookFor).mockReturnValue(look.promise);
    await press();
    expect(state()).toEqual(["sending", "off"]);
    expect(vi.mocked(lookFor).mock.calls.map(([request]) => request.target.name)).toEqual(["demo"]);
    await look.resolve(FOUND);
    expect(sendWrite).toHaveBeenCalledTimes(1);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual(ARRIVED);
    expect(accepted.mock.calls).toEqual([[FOUND, createOf({ name: "demo", namespace: "default" })]]);
  });

  it.each<[string, WriteOutcome]>([
    ["nothing", LOST],
    ["another one", { state: "refused", code: 409, message: "" }],
  ])("lets the next one leave when the look finds %s", async (_name, outcome) => {
    await lose();
    vi.mocked(lookFor).mockResolvedValue(outcome);
    await type("other");
    await settle();
    await press();
    expect(vi.mocked(sendWrite).mock.calls.map(([{ target }]) => target.name)).toEqual(["demo", "other"]);
    expect(host.notifications).toEqual([{ kind: "ok", message: "Asked for the Cluster default/other." }]);
  });

  describe("when the look before the next send has no answer", () => {
    const UNREAD: WriteOutcome = { state: "unknown", message: "", read: false };
    const NOT_SENT =
      "Nothing was sent: the cluster did not say whether the Cluster default/demo is there now. Send again to look once more.";
    const names = () => vi.mocked(sendWrite).mock.calls.map(([{ target }]) => target.name);

    it("sends nothing under another name, says so until the next change, and looks again", async () => {
      await lose();
      vi.mocked(lookFor).mockResolvedValue(UNREAD);
      await type("other");
      await settle();
      await press();
      expect([names(), ...state()]).toEqual([["demo"], "ready", "on"]);
      expect(beside()).toBe(`${UNREAD_WORDS}${NOT_SENT}`);
      await type("others");
      await settle();
      expect(beside()).toBe(UNREAD_WORDS);
      await press();
      expect(beside()).toBe(`${UNREAD_WORDS}${NOT_SENT}`);
      vi.mocked(lookFor).mockResolvedValue(LOST);
      vi.mocked(sendWrite).mockResolvedValueOnce({ state: "refused", code: 403, message: "" });
      await press();
      expect([names(), beside()]).toEqual([["demo", "others"], WORDS]);
    });

    it("sends the same name again, which cannot make two", async () => {
      await lose();
      vi.mocked(lookFor).mockResolvedValue(UNREAD);
      await press();
      expect(names()).toEqual(["demo", "demo"]);
    });

    it("says in a notification that nothing was sent, after a close", async () => {
      const look = deferred<WriteOutcome>();

      await lose();
      await type("other");
      await settle();
      vi.mocked(lookFor).mockReturnValue(look.promise);
      await press();
      await press(cancel);
      await look.resolve(UNREAD);
      expect(names()).toEqual(["demo"]);
      expect(host.notifications).toEqual([{ kind: "info", message: `Create Cluster: ${NOT_SENT}` }]);
    });
  });

  it("gives its place to a second one", async () => {
    await lose();
    await type("other");
    await settle();
    vi.mocked(sendWrite).mockResolvedValueOnce(LOST);
    await press();
    expect(beside()).toBe(WORDS.replace("default/demo", "default/other"));
  });

  it("stays through another end of the next send", async () => {
    await lose();
    await type("other");
    await settle();
    vi.mocked(sendWrite).mockResolvedValueOnce({ state: "refused", code: 403, message: "" });
    await press();
    expect([...state(), beside()]).toEqual(["refused", "on", WORDS]);
  });

  it("is looked for once when the check says that its name is taken, and not for another name", async () => {
    const TAKEN: WriteOutcome = { state: "refused", code: 409, message: "exists" };

    await lose();
    vi.mocked(checkWrite).mockResolvedValue(TAKEN);
    // Another one has the name.
    vi.mocked(lookFor).mockResolvedValue({ state: "refused", code: 409, message: "" });
    await type("other");
    await settle();
    expect([...state(), vi.mocked(lookFor).mock.calls.length]).toEqual(["refused-by-check", "off", 0]);
    await type("demo");
    await settle();
    await settle(5000);
    expect([...state(), vi.mocked(lookFor).mock.calls.length]).toEqual(["refused-by-check", "off", 1]);
    expect(beside()).toBe(UNREAD_WORDS);
    vi.mocked(lookFor).mockResolvedValue(FOUND);
    await type("demo-2");
    await type("demo");
    await settle();
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual(ARRIVED);
    expect(sendWrite).toHaveBeenCalledTimes(1);
  });

  it("ends the dialog when a store has it with every value that was sent, and not with others", async () => {
    const accepted = vi.fn();
    const { body } = createOf({ name: "demo", namespace: "default" });

    await lose({ accepted });
    await type("other");
    await act(async () =>
      runInAction(() => clusters.set("default/demo", { ...body, spec: { topology: { version: "v1" } } })),
    );
    expect(dialog()).not.toBeNull();
    await act(async () => runInAction(() => clusters.set("default/demo", { ...body, status: {} })));
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual(ARRIVED);
    expect(accepted).toHaveBeenCalledTimes(1);
    expect(sendWrite).toHaveBeenCalledTimes(1);
  });

  it("leaves a send in flight its own end, then ends the dialog", async () => {
    const answer = deferred<WriteOutcome>();
    const { body } = createOf({ name: "demo", namespace: "default" });

    await lose();
    await type("other");
    await settle();
    vi.mocked(sendWrite).mockReturnValue(answer.promise);
    await press();
    await act(async () => runInAction(() => clusters.set("default/demo", body)));
    expect([...state(), host.notifications]).toEqual(["sending", "off", []]);
    await answer.resolve({ state: "refused", code: 403, message: "" });
    expect([dialog(), host.notifications]).toEqual([null, ARRIVED]);
  });
});

describe("a deletion (SPEC-0021, SPEC-0026)", () => {
  it("is listed and sent as it is, with no line of a field", async () => {
    await open(deleting());
    expect(dialog()?.querySelector(`.${styles.write}`)?.textContent).toBe("DELETE Machine default/m-0");
    await press();
    expect(vi.mocked(sendWrite).mock.calls).toEqual([[deletion()]]);
    expect(checkWrite).not.toHaveBeenCalled();
    expect(host.notifications).toEqual([{ kind: "ok", message: "Asked to delete Machine m-0." }]);
  });

  it("is Gone from the first draw when another object has the name of the one that was opened", async () => {
    await change({ uid: "uid-2" });
    await open(deleting());
    expect([...state(), said().textContent]).toEqual(["gone", "off", "The Machine is not there any more."]);
  });

  it.each<[string, Partial<typeof store>]>([
    ["is going", { deleting: true }],
    ["left the store", { there: false }],
    ["gave its name to another", { uid: "uid-2" }],
  ])("that nobody could tell the end of has arrived once the object %s", async (_name, now) => {
    vi.mocked(sendWrite).mockResolvedValue({ state: "unknown", message: "", read: true });
    await open(deleting());
    await press();
    expect([...state(), said().textContent]).toEqual([
      "not-known",
      "on",
      "The cluster did not say whether it was done, and the Machine is as it was. The request may still arrive: look at it before you send it again.",
    ]);
    await change(now);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind: "info", message: "Machine m-0 is being deleted." }]);
  });
});

describe("a mark (SPEC-0021)", () => {
  const marking = () => deleting(() => ({ writes: [mark()], confirm: "Mark" }), { title: "Mark Machine m-0" });

  it("is listed with its key, and sent as it is", async () => {
    await open(marking());
    expect(dialog()?.querySelector(`.${styles.write}`)?.textContent).toMatch(
      /^PATCH Machine default\/m-0metadata\.annotations\[example\.io\/mark\]: not set -> /,
    );
    await press();
    expect(vi.mocked(sendWrite).mock.calls).toEqual([[mark()]]);
  });

  it("that somebody set meanwhile leaves nothing to do, and no button to take it", async () => {
    await open(marking());
    await change({ mark: "x" });
    expect([...state(), said().textContent]).toEqual(["changed", "off", "Somebody marked it meanwhile."]);
    expect(screen.queryByTestId("capi-action-use")).toBeNull();
  });
});

it("says in the log what the look of a defective action throws, and leaves the dialog", async () => {
  const error = vi.spyOn(Common.logger, "error").mockImplementation(() => undefined);

  vi.mocked(sendWrite).mockResolvedValueOnce(LOST);
  await openCreate();
  await press();
  vi.mocked(lookFor).mockImplementation(() => {
    throw new Error("Not in ALLOWED_WRITES");
  });
  await press();
  expect(error.mock.calls).toEqual([["[CAPI] Create Cluster: Error: Not in ALLOWED_WRITES"]]);
  expect(state()).toEqual(["ready", "on"]);
  error.mockRestore();
});
