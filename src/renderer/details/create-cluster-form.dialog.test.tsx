// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { elementIdOf, FIELD } from "../../common/views/cluster-creation";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openAction, openedAction } from "../writes/action-state";
import { checkWrite, lookFor, mayDo, mayWrite, sendWrite } from "../writes/cluster-writes";
import { CREATION_IDS, createClusterAction } from "./create-cluster-form";

import type { KubeObjectData } from "../../common/status/index";
import type { CreationRead, FieldId } from "../../common/views/cluster-creation";
import type { ObjectCreate, RefusalCause, WriteOutcome, WritePermission } from "../../common/views/write-requests";
import type { CreationStart } from "./create-cluster-form";

// "Create Cluster" through the confirmation of the frame (SPEC-0024, U4): the order of its states, the question on the
// permission, the dry run, the request, the keyboard, the notifications and what opens after it. The module that writes
// is replaced: what each call gets, and how many there are, is what these cases read. The rule of the status model on
// the class is the one of the extension.
vi.mock("../writes/cluster-writes", () => ({
  sendWrite: vi.fn(),
  checkWrite: vi.fn(),
  mayWrite: vi.fn(),
  mayDo: vi.fn(),
  lookFor: vi.fn(),
}));

const store = vi.hoisted(() => ({ reads: undefined as unknown, held: undefined as unknown }));

vi.mock("../reads/creation-reads", () => ({
  CreationReads: class {
    clusterClasses = () => reads().classes;
    clusters = () => reads().clusters;
    clusterResourceSets = () => ({ items: [], isLoading: false, unread: [] });
    follow = () => undefined;
    start = () => undefined;
    held = () => (store.held as { get(): unknown }).get();
    whenHeld = () => Promise.resolve();
  },
}));

interface Reads {
  classes: CreationRead;
  clusters: CreationRead;
}

const reads = () => store.reads as Reads;
const read = (items: readonly KubeObjectData[] = []): CreationRead => ({ items, isLoading: false, unread: [] });

const SECRET = "a-value-of-the-user";
const REGION = { type: "string", description: "Where the machines run." };
const MAX_PODS = { type: "integer", default: 110 };
const REGION_FIELD = FIELD.variable("region");

interface ClassOptions {
  readonly generation?: number;
  readonly observed?: number;
  readonly ready?: string;
  readonly message?: string;
}

function classOf(options: ClassOptions = {}): KubeObjectData {
  const { generation = 1, observed = generation, ready = "True", message = "" } = options;
  const settings = [
    { name: "region", required: true, openAPIV3Schema: REGION },
    { name: "maxPods", required: false, openAPIV3Schema: MAX_PODS },
  ];

  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "ClusterClass",
    metadata: { name: "quick-start", namespace: "default", generation, resourceVersion: String(generation) },
    spec: {
      kubernetesVersions: ["v1.36.1"],
      variables: settings.map(({ name, required, openAPIV3Schema }) => ({
        name,
        required,
        schema: { openAPIV3Schema },
      })),
    },
    status: {
      observedGeneration: observed,
      conditions: [{ type: "VariablesReady", status: ready, reason: "Read", message, observedGeneration: observed }],
      variables: settings.map(({ name, required, openAPIV3Schema }) => ({
        name,
        definitions: [{ from: "inline", required, schema: { openAPIV3Schema } }],
      })),
    },
  } as unknown as KubeObjectData;
}

/** What the API server gives back for a body: what was sent, and the default of maxPods when the variables were read. */
function answered(region: string, { checked = true, warnings = [] as string[] } = {}): WriteOutcome {
  const sent = { name: "region", value: region };

  return {
    state: "accepted",
    late: false,
    warnings,
    answer: { spec: { topology: { variables: checked ? [sent, { name: "maxPods", value: 110 }] : [sent] } } },
  };
}

function refusedWith(
  causes: readonly RefusalCause[],
  code = 422,
  message = `Invalid value: "${SECRET}"`,
): WriteOutcome {
  return { state: "refused", code, message, causes };
}

const UNKNOWN: WriteOutcome = { state: "unknown", message: "timed out", read: true };

function deferred<Value>() {
  let resolve: (value: Value) => void = () => undefined;
  const promise = new Promise<Value>((done) => {
    resolve = done;
  });

  return { promise, resolve: (value: Value) => act(async () => resolve(value)) };
}

let opener: HTMLButtonElement;
let openCluster: ReturnType<typeof vi.fn<CreationStart["openCluster"]>>;

async function open(start: Partial<CreationStart> = { namespace: "default" }) {
  render(<ActionDialog />);
  await act(async () => openAction(createClusterAction({ openCluster, ...start }), opener));
}

const control = (field: FieldId) => document.getElementById(elementIdOf(field)) as HTMLInputElement;
const said = () => screen.getByTestId("capi-action-state");
const beside = () => screen.getByTestId("capi-action-beside").textContent;
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const state = () => [said().dataset.state, confirm().disabled ? "off" : "on"];
const isThere = () => screen.queryByRole("dialog") !== null;

async function type(field: FieldId, value: string) {
  await act(async () => {
    fireEvent.change(control(field), { target: { value } });
  });
}

/** The time after which the dry run leaves, and its answer. */
async function wait(milliseconds = 500) {
  await act(async () => {
    await vi.advanceTimersByTimeAsync(milliseconds);
  });
}

async function fill(name = "demo", region = SECRET) {
  await type(FIELD.name, name);
  await type(REGION_FIELD, region);
}

/** The form filled, and its check answered. */
async function openFilled(checked: WriteOutcome = answered(SECRET)) {
  vi.mocked(checkWrite).mockResolvedValue(checked);
  await open();
  await fill();
  await wait();
}

async function press() {
  await act(async () => confirm().click());
}

async function key(code: string, target: Element = document.activeElement ?? document.body) {
  await act(async () => {
    fireEvent.keyDown(target, { key: code, code });
  });
}

function holdClass(options: ClassOptions) {
  return act(async () => runInAction(() => Object.assign(reads(), { classes: read([classOf(options)]) })));
}

/** The body for a name and a region, as the user filled the form. */
function bodyOf(name: string, region = SECRET): ObjectCreate["body"] {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name, namespace: "default" },
    spec: {
      topology: {
        classRef: { name: "quick-start" },
        version: "v1.36.1",
        variables: [{ name: "region", value: region }],
      },
    },
  };
}

beforeEach(() => {
  host.reset();
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  store.reads = observable({ classes: read([classOf()]), clusters: read() }, {}, { deep: false });
  store.held = observable.box<unknown>(undefined, { deep: false });
  runInAction(() => {
    host.context.allNamespaces = ["default", "team-a"];
  });
  vi.mocked(sendWrite).mockReset().mockResolvedValue(answered(SECRET));
  vi.mocked(checkWrite).mockReset().mockResolvedValue(answered(SECRET));
  vi.mocked(mayWrite).mockReset().mockResolvedValue("allowed");
  vi.mocked(mayDo).mockReset().mockResolvedValue("allowed");
  vi.mocked(lookFor).mockReset().mockResolvedValue(UNKNOWN);
  openCluster = vi.fn<CreationStart["openCluster"]>();
  opener = document.createElement("button");
  document.body.append(opener);
});

afterEach(() => {
  cleanup();
  act(() => closeAction());
  opener.remove();
  vi.useRealTimers();
  vi.restoreAllMocks();
});

describe("the way through the confirmation (SPEC-0024, P2, P8, P11, P12)", () => {
  it("sends the object of the pane once, after a dry run of the same, and opens the details of the new Cluster", async () => {
    await openFilled();

    const request: ObjectCreate = {
      verb: "create",
      target: {
        group: "cluster.x-k8s.io",
        version: "v1beta2",
        resource: "clusters",
        kind: "Cluster",
        namespace: "default",
        name: "demo",
      },
      body: bodyOf("demo"),
    };

    expect(document.activeElement).not.toBe(document.body);
    expect(vi.mocked(checkWrite).mock.calls.map(([sent]) => sent)).toEqual([request]);
    expect(state()).toEqual(["ready", "on"]);
    expect(sendWrite).not.toHaveBeenCalled();
    await press();
    expect(vi.mocked(sendWrite).mock.calls).toEqual([[request]]);
    expect(isThere()).toBe(false);
    expect(openCluster.mock.calls).toEqual([["default", "demo"]]);
    expect(host.notifications).toEqual([
      { kind: "ok", message: "Asked for the Cluster default/demo. Its details show how far it is." },
    ]);
  });

  it("gives the name the focus as it opens", async () => {
    await open();
    expect(document.activeElement).toBe(control(FIELD.name));
  });

  it("checks half a second after the last change, and drops the answer about an earlier body", async () => {
    const first = deferred<WriteOutcome>();

    vi.mocked(checkWrite).mockReturnValueOnce(first.promise);
    await open();
    await fill();
    await wait(499);
    expect(checkWrite).not.toHaveBeenCalled();
    expect(state()).toEqual(["checking", "off"]);
    expect(said().textContent).toBe("Checking with the cluster. Nothing is written.");
    await wait(1);
    expect(checkWrite).toHaveBeenCalledTimes(1);
    await type(FIELD.name, "demo-2");
    await first.resolve(refusedWith([{ field: "metadata.name", message: "not this one" }]));
    expect(state()).toEqual(["checking", "off"]);
    expect(screen.queryByText("not this one")).toBeNull();
    await wait();
    expect(vi.mocked(checkWrite).mock.calls.map(([{ target }]) => "name" in target && target.name)).toEqual([
      "demo",
      "demo-2",
    ]);
    expect(state()).toEqual(["ready", "on"]);
  });

  it("asks for the permission once for each namespace, and not at all while there is none", async () => {
    await open({});
    expect(mayDo).not.toHaveBeenCalled();
    expect(state()).toEqual(["input-refused", "off"]);

    const choose = (index: string) =>
      act(async () => {
        fireEvent.change(control(FIELD.namespace), { target: { value: index } });
      });

    await choose("0");
    await choose("1");
    await choose("0");
    expect(vi.mocked(mayDo).mock.calls.map(([question]) => question)).toEqual(
      ["default", "team-a"].map((namespace) => ({
        verb: "create",
        target: { group: "cluster.x-k8s.io", resource: "clusters", namespace },
      })),
    );
    expect(mayWrite).not.toHaveBeenCalled();
  });
});

describe("the states in their order (SPEC-0024, The confirmation)", () => {
  it("says that it was sent, before anything else", async () => {
    vi.mocked(sendWrite).mockReturnValue(new Promise(() => undefined));
    await openFilled(answered(SECRET, { warnings: ["deprecated"] }));
    await press();
    expect(state()).toEqual(["sending", "off"]);
  });

  it("says Not allowed before Not ready, and what can still be done", async () => {
    vi.mocked(mayDo).mockResolvedValue("denied");
    runInAction(() =>
      Object.assign(reads(), { classes: read([classOf({ ready: "False", message: "a patch failed" })]) }),
    );
    await open({ clusterClass: { namespace: "default", name: "quick-start" } });
    expect(state()).toEqual(["not-allowed", "off"]);
    expect(said().textContent).toBe(
      "Your account may not create clusters in the namespace default. You can copy the object.",
    );
    expect(screen.getByTestId(CREATION_IDS.yaml).textContent).toContain("name: quick-start");
  });

  it("says Not ready before what is still to fill in, and checks nothing", async () => {
    runInAction(() =>
      Object.assign(reads(), { classes: read([classOf({ ready: "False", message: "a patch failed" })]) }),
    );
    await open({ clusterClass: { namespace: "default", name: "quick-start" } });
    expect(state()).toEqual(["not-ready", "off"]);
    expect(said().textContent).toBe(
      "This ClusterClass is not ready: a patch failed. A Cluster created now would have variables that nobody checked.",
    );
    await fill();
    await wait();
    expect(checkWrite).not.toHaveBeenCalled();
    expect(state()).toEqual(["not-ready", "off"]);
  });

  it("names what is still to fill in before it asks, each a button that goes to its field", async () => {
    vi.mocked(mayDo).mockReturnValue(new Promise<WritePermission>(() => undefined));
    await open();
    expect(state()).toEqual(["input-refused", "off"]);
    expect(said().textContent).toBe("Still to fill in: Name, region.");
    await act(async () => screen.getByRole("button", { name: "region" }).click());
    expect(document.activeElement).toBe(control(REGION_FIELD));
    await fill();
    expect(state()).toEqual(["asking", "off"]);
  });

  it("is off for a value that the form refuses", async () => {
    await open();
    await fill("Demo");
    await wait();
    expect(state()).toEqual(["input-refused", "off"]);
    expect(said().textContent).toBe("Some values are refused by the form.");
    expect(checkWrite).not.toHaveBeenCalled();
  });

  it("puts the refusals of a check at their fields, opens the closed variables, and lists the others", async () => {
    await openFilled(
      refusedWith([
        { field: "spec.topology.variables[maxPods].value", message: "too many" },
        { field: "spec.topology.variables[region].value", message: "no such region" },
        { field: "", message: "no quota" },
      ]),
    );
    expect(state()).toEqual(["refused-by-check", "off"]);
    expect(said().textContent).toBe(
      "The cluster would refuse this. Nothing was written.2 values are refused, at region and maxPods.no quota",
    );
    expect(screen.getAllByTestId(CREATION_IDS.refusal).map(({ textContent }) => textContent)).toEqual([
      "no such region",
      "too many",
    ]);
    await type(REGION_FIELD, "other");
    expect(screen.queryAllByTestId(CREATION_IDS.refusal)).toEqual([]);
  });

  it("is off when the check did not look at the variables, with the warnings", async () => {
    await openFilled(answered(SECRET, { checked: false, warnings: ["the class is not reconciled"] }));
    expect(state()).toEqual(["unchecked", "off"]);
    expect(said().textContent).toBe(
      "The cluster would create it without checking its variables:the class is not reconciled",
    );
  });

  it("stays on after a refusal of the send, which it says before a warning", async () => {
    vi.mocked(sendWrite).mockResolvedValue(refusedWith([{ field: "metadata.name", message: "not this one" }]));
    await openFilled(answered(SECRET, { warnings: ["deprecated"] }));
    await press();
    expect(state()).toEqual(["refused", "on"]);
    expect(said().textContent).toContain("1 value is refused, at Name.");
    expect(screen.getByTestId(CREATION_IDS.refusal).textContent).toBe("not this one");
    expect(isThere()).toBe(true);
  });

  it("stays on when the check gave no answer", async () => {
    await openFilled(UNKNOWN);
    expect(state()).toEqual(["not-checked", "on"]);
    expect(said().textContent).toBe("Not checked with the cluster:timed outIt is checked when you create it.");
  });

  it("says that the class changed, with what was typed kept, before a warning and until the next change", async () => {
    await openFilled(answered(SECRET, { warnings: ["deprecated"] }));
    expect(state()).toEqual(["warned", "on"]);
    expect(said().textContent).toBe("The cluster warns:deprecated");
    await holdClass({ generation: 2, observed: 1 });
    expect(state()).toEqual(["not-ready", "off"]);
    await holdClass({ generation: 2 });
    await wait();
    expect(checkWrite).toHaveBeenCalledTimes(2);
    expect(state()).toEqual(["look-again", "on"]);
    expect(said().textContent).toBe("The ClusterClass changed while you were here: look at its variables again.");
    expect([control(FIELD.name).value, control(REGION_FIELD).value]).toEqual(["demo", SECRET]);
    await type(FIELD.name, "demo-2");
    await wait();
    expect(state()).toEqual(["warned", "on"]);
  });
});

describe("a class that changes under a check that passed (SPEC-0024, P4)", () => {
  const checked = "The cluster checked the name, the version, the workers and the variables.";
  const dialogText = () => screen.getByRole("dialog").textContent;

  it("is checked again when its new generation comes with its status, the body being the same", async () => {
    await openFilled();
    expect(state()).toEqual(["ready", "on"]);
    expect(dialogText()).toContain(checked);
    await holdClass({ generation: 2 });
    expect(state()).toEqual(["checking", "off"]);
    expect(dialogText()).not.toContain(checked);
    await press();
    expect(sendWrite).not.toHaveBeenCalled();
    await wait();
    expect(checkWrite).toHaveBeenCalledTimes(2);
    expect(vi.mocked(checkWrite).mock.calls[1][0]).toEqual(vi.mocked(checkWrite).mock.calls[0][0]);
    expect(state()).toEqual(["look-again", "on"]);
    expect(dialogText()).toContain(checked);
  });

  it("waits for the new answer once it is ready again", async () => {
    await openFilled();
    await holdClass({ generation: 2, observed: 1 });
    expect(state()).toEqual(["not-ready", "off"]);

    const answer = deferred<WriteOutcome>();

    vi.mocked(checkWrite).mockReturnValue(answer.promise);
    await holdClass({ generation: 2 });
    expect(state()).toEqual(["checking", "off"]);
    await wait();
    expect(state()).toEqual(["checking", "off"]);
    await answer.resolve(answered(SECRET));
    expect(state()).toEqual(["look-again", "on"]);
  });
});

describe("a form with no ClusterClass (SPEC-0024, Where it is)", () => {
  it("says so once, with the button off and no words over it", async () => {
    runInAction(() => Object.assign(reads(), { classes: { items: [], isLoading: false, unread: ["platform"] } }));
    await open();

    const words = "The ClusterClasses of platform could not be read.";

    expect(screen.getByRole("dialog").textContent?.split(words)).toHaveLength(2);
    expect(state()).toEqual(["input-refused", "off"]);
  });
});

describe("a create that nobody could tell the end of (SPEC-0024, The requests)", () => {
  const LOST = "The cluster did not say whether it was created";

  async function lose() {
    vi.mocked(sendWrite).mockResolvedValueOnce(UNKNOWN);
    await openFilled();
    await press();
  }

  it("stays beside the state over a new name, and is looked for before the next send", async () => {
    await lose();
    expect(beside()).toContain(LOST);
    await type(FIELD.name, "demo-2");
    expect(beside()).toContain(`${LOST}, and there is no Cluster default/demo now`);
    await wait();
    await press();
    expect(vi.mocked(lookFor).mock.calls.map(([request]) => request.body)).toEqual([bodyOf("demo")]);
    expect(vi.mocked(sendWrite).mock.calls.map(([request]) => request.target.name)).toEqual(["demo", "demo-2"]);
    expect(vi.mocked(lookFor).mock.invocationCallOrder[0]).toBeLessThan(
      vi.mocked(sendWrite).mock.invocationCallOrder[1],
    );
  });

  it("makes no second Cluster when the look finds the first", async () => {
    await lose();
    await type(FIELD.name, "demo-2");
    await wait();
    vi.mocked(lookFor).mockResolvedValue({ state: "accepted", late: true });
    await press();
    expect(sendWrite).toHaveBeenCalledTimes(1);
    expect(openCluster.mock.calls).toEqual([["default", "demo"]]);
    expect(host.notifications).toEqual([
      { kind: "info", message: "Asked for the Cluster default/demo. Its details show how far it is." },
    ]);
  });

  it("ends when a store has what was sent", async () => {
    await lose();
    await act(async () => runInAction(() => (store.held as { set(value: unknown): void }).set(bodyOf("demo"))));
    expect(isThere()).toBe(false);
    expect(openCluster.mock.calls).toEqual([["default", "demo"]]);
  });
});

describe("the keyboard and the ways out (SPEC-0024, Keyboard)", () => {
  it("closes at the first Escape while nothing was typed", async () => {
    await open();
    await key("Escape");
    expect(isThere()).toBe(false);
  });

  it("closes at the second Escape after something was typed, and says so at the first", async () => {
    await open();
    await type(FIELD.name, "demo");
    await key("Escape");
    expect(isThere()).toBe(true);
    expect(beside()).toBe("Press Escape again, or Cancel, to lose what you wrote.");
    await key("Escape");
    expect(isThere()).toBe(false);
  });

  it("does nothing at a click outside, and sends nothing at an Enter in a field", async () => {
    await openFilled();
    await act(async () => {
      fireEvent.click(document.body);
    });
    expect(isThere()).toBe(true);

    const enter = new KeyboardEvent("keydown", { key: "Enter", bubbles: true, cancelable: true });

    // What a browser submits a form by.
    await act(async () => control(FIELD.name).dispatchEvent(enter));
    expect(enter.defaultPrevented).toBe(true);
    expect(sendWrite).not.toHaveBeenCalled();
  });
});

describe("the notifications, and what stays of the form (SPEC-0024, The notification; P13)", () => {
  const messages = () => host.notifications.map(({ kind, message }) => [kind, message]);

  it("adds that the cluster warned", async () => {
    vi.mocked(sendWrite).mockResolvedValue(answered(SECRET, { warnings: [`"${SECRET}" is deprecated`] }));
    await openFilled();
    await press();
    expect(messages()).toEqual([
      [
        "info",
        "Asked for the Cluster default/demo. Its details show how far it is. The cluster answered with a warning.",
      ],
    ]);
  });

  it("says that the variables were not checked of one that the class did not check", async () => {
    vi.mocked(sendWrite).mockResolvedValue(answered(SECRET, { checked: false }));
    await openFilled();
    await press();
    expect(messages()).toEqual([
      [
        "info",
        "The Cluster default/demo was created, but its ClusterClass was not ready at that moment: its variables were not checked, and no default was added. Cluster API checks them once the class is ready: see its details.",
      ],
    ]);
  });

  it.each<[string, WriteOutcome, string, string]>([
    ["accepted", answered(SECRET), "info", "Asked for the Cluster default/demo. Its details show how far it is."],
    ["refused", refusedWith([]), "error", "The Cluster default/demo was refused, and nothing was written."],
  ])(
    "tells one %s after a close in flight, with no word of the cluster, and opens nothing",
    async (_case, outcome, kind, words) => {
      const answer = deferred<WriteOutcome>();

      vi.mocked(sendWrite).mockReturnValue(answer.promise);
      await openFilled();
      await press();
      await act(async () => closeAction());
      await answer.resolve(outcome);
      await wait(5000);
      expect(messages()).toEqual([[kind, words]]);
      expect(openCluster).not.toHaveBeenCalled();
    },
  );

  it("writes no value of a variable in a notification or in the console, whatever came of the request", async () => {
    const written = (["log", "info", "warn", "error", "debug"] as const).map((method) => vi.spyOn(console, method));
    const outcomes = [answered(SECRET, { checked: false }), refusedWith([]), { ...UNKNOWN, message: SECRET }];

    for (const outcome of outcomes) {
      const answer = deferred<WriteOutcome>();

      vi.mocked(sendWrite).mockReturnValue(answer.promise);
      await openFilled();
      await press();
      await act(async () => closeAction());
      await answer.resolve(outcome as WriteOutcome);
      cleanup();
    }
    expect(openedAction()).toBeUndefined();
    expect(host.notifications).toHaveLength(3);
    expect(JSON.stringify(host.notifications)).not.toContain(SECRET);
    expect(JSON.stringify(written.flatMap((spy) => spy.mock.calls.map((call) => call.map(String))))).not.toContain(
      SECRET,
    );
    expect(window.location.href).not.toContain(SECRET);
  });
});
