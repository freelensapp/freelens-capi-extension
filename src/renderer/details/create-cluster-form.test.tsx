// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { observer } from "mobx-react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { elementIdOf, FIELD } from "../../common/views/cluster-creation";
import { CREATION_WORDS } from "../../common/views/words";
import { closeAction, openAction } from "../writes/action-state";
import { CREATION_IDS, createClusterAction } from "./create-cluster-form";

import type * as ClusterClassStatus from "../../common/status/cluster-class";
import type { ClassAcceptance } from "../../common/status/cluster-class";
import type { KubeObjectData } from "../../common/status/index";
import type { CreationInput, CreationRead, FieldId } from "../../common/views/cluster-creation";
import type { ObjectCreate, RefusalCause, WriteOutcome } from "../../common/views/write-requests";
import type { CreationStart } from "./create-cluster-form";

// The action of "Create Cluster" by itself (SPEC-0024, U4): its members, its plan, its form and its pane, on reads that
// a case fills. What fills a field, what is refused and the words are the cases of `cluster-creation.test.ts` and of
// `variable-schemas.test.ts`; the way through the confirmation is in `create-cluster-form.dialog.test.tsx`.

// Whether a class accepts, by its name: the rule is of the status model, with cases of its own.
const acceptance = vi.hoisted(() => new Map<string, unknown>());

vi.mock("../../common/status/cluster-class", async (importOriginal) => ({
  ...(await importOriginal<typeof ClusterClassStatus>()),
  acceptsClusters: ({ metadata }: { metadata?: { name?: string } }) =>
    acceptance.get(metadata?.name ?? "") ?? { accepts: true },
}));

// The reads of the form, one box for each, as the last opening made them.
interface Reads {
  readonly classes: { get(): CreationRead; set(read: CreationRead): void };
  readonly clusters: { get(): CreationRead; set(read: CreationRead): void };
  readonly sets: { get(): CreationRead; set(read: CreationRead): void };
  readonly start: ReturnType<typeof vi.fn>;
  readonly follow: ReturnType<typeof vi.fn>;
  readonly held: ReturnType<typeof vi.fn>;
  readonly whenHeld: ReturnType<typeof vi.fn>;
}

const made = vi.hoisted(() => [] as unknown[]);

vi.mock("../reads/creation-reads", () => ({
  CreationReads: class {
    classes = observable.box<CreationRead>(read(), { deep: false });
    clusters_ = observable.box<CreationRead>(read(), { deep: false });
    sets = observable.box<CreationRead>(read(), { deep: false });
    start = vi.fn();
    follow = vi.fn();
    held = vi.fn();
    whenHeld = vi.fn(() => Promise.resolve());

    constructor() {
      const { classes, clusters_: clusters, sets, start, follow, held, whenHeld } = this;

      made.push({ classes, clusters, sets, start, follow, held, whenHeld });
    }

    clusterClasses = () => this.classes.get();
    clusters = () => this.clusters_.get();
    clusterResourceSets = () => this.sets.get();
  },
}));

function read(items: readonly KubeObjectData[] = [], over: Partial<CreationRead> = {}): CreationRead {
  return { items, isLoading: false, unread: [], ...over };
}

const REGION = { type: "string", enum: ["eu-west", "us-east"], description: "Where the machines run." };
const MAX_PODS = { type: "integer", minimum: 10, maximum: 250, default: 110 };
const NETWORK = { type: "object", required: ["cidr"], properties: { cidr: { type: "string" } } };

function variable(name: string, required: boolean, openAPIV3Schema: object) {
  return {
    spec: { name, required, schema: { openAPIV3Schema } },
    status: { name, definitions: [{ from: "inline", required, schema: { openAPIV3Schema } }] },
  };
}

interface ClassOptions {
  readonly namespace?: string;
  readonly generation?: number;
  readonly spec?: object;
  readonly settings?: ReturnType<typeof variable>[];
  readonly deletionTimestamp?: string;
}

const SETTINGS = [variable("region", true, REGION), variable("maxPods", false, MAX_PODS)];

function classOf(name = "quick-start", options: ClassOptions = {}): KubeObjectData {
  const { namespace = "default", generation = 1, spec, settings = SETTINGS, deletionTimestamp } = options;

  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "ClusterClass",
    metadata: {
      name,
      namespace,
      uid: `uid-${name}`,
      resourceVersion: String(generation),
      generation,
      deletionTimestamp,
    },
    spec: {
      controlPlane: {
        templateRef: {
          apiVersion: "controlplane.cluster.x-k8s.io/v1beta2",
          kind: "KubeadmControlPlaneTemplate",
          name: "control-plane",
        },
      },
      workers: {
        machineDeployments: [
          { class: "default-worker" },
          {
            class: "scaled-worker",
            metadata: {
              annotations: {
                "cluster.x-k8s.io/cluster-api-autoscaler-node-group-min-size": "1",
                "cluster.x-k8s.io/cluster-api-autoscaler-node-group-max-size": "5",
              },
            },
          },
        ],
        machinePools: [{ class: "default-pool" }],
      },
      kubernetesVersions: ["v1.35.0", "v1.36.1"],
      variables: settings.map((one) => one.spec),
      ...spec,
    },
    status: { observedGeneration: generation, variables: settings.map((one) => one.status) },
  } as unknown as KubeObjectData;
}

function setOf(name: string, clusterSelector: object, namespace = "default"): KubeObjectData {
  return {
    apiVersion: "addons.cluster.x-k8s.io/v1beta2",
    kind: "ClusterResourceSet",
    metadata: { name, namespace },
    spec: { clusterSelector },
  } as unknown as KubeObjectData;
}

const FROM_CLASS = { clusterClass: { namespace: "default", name: "quick-start" } };

/** The action, with what its reads hold. */
function actionOf(
  start: Partial<CreationStart> = FROM_CLASS,
  { classes = read([classOf()]), clusters = read(), sets = read() } = {},
) {
  const openCluster = vi.fn<CreationStart["openCluster"]>();
  const action = createClusterAction({ openCluster, ...start });
  const reads = made.at(-1) as Reads;

  runInAction(() => {
    reads.classes.set(classes);
    reads.clusters.set(clusters);
    reads.sets.set(sets);
  });
  return { action, reads, openCluster };
}

type Made = ReturnType<typeof actionOf>;

const REGION_SET: CreationInput["variableInputs"] = new Map([
  ["region", { asJson: false, form: "choice", text: '"eu-west"', isSet: false, members: new Map() }],
]);
const FILLED: CreationInput = { name: "demo", variableInputs: REGION_SET };

const requestOf = ({ action }: Made, input: CreationInput) => action.plan(input).writes[0] as ObjectCreate;

/** The form and the pane as the confirmation holds them: the input is its state, and `causes` and `checked` its own. */
function show(given: Made, initial: CreationInput = {}) {
  const { Form, Aside } = given.action;
  const known = observable(
    { input: initial, causes: undefined as readonly RefusalCause[] | undefined, checked: undefined as unknown },
    {},
    { deep: false },
  );
  const Shown = observer(() => {
    if (Form === undefined || Aside === undefined) return null;
    return (
      <>
        <Form
          input={known.input}
          change={(input) => runInAction(() => Object.assign(known, { input, causes: undefined, checked: undefined }))}
          causes={known.causes}
        />
        <Aside input={known.input} checked={known.checked as WriteOutcome | undefined} />
      </>
    );
  });

  render(<Shown />);
  return {
    input: () => known.input,
    refuse: (...causes: RefusalCause[]) => act(() => runInAction(() => Object.assign(known, { causes }))),
    check: (spec: unknown) =>
      act(() =>
        runInAction(() => Object.assign(known, { checked: { state: "accepted", late: false, answer: { spec } } })),
      ),
  };
}

const rowOf = (field: FieldId) =>
  screen.queryAllByTestId(CREATION_IDS.field).find(({ dataset }) => dataset.capiField === field);
const control = (field: FieldId) => document.getElementById(elementIdOf(field)) as HTMLInputElement;
const chosenIn = (field: FieldId) =>
  (document.getElementById(elementIdOf(field)) as HTMLSelectElement).selectedOptions[0].textContent;
const problemAt = (field: FieldId) =>
  rowOf(field)?.querySelector(`[data-testid="${CREATION_IDS.problem}"]`)?.textContent;
const refusalsAt = (field: FieldId) =>
  [...(rowOf(field)?.querySelectorAll(`[data-testid="${CREATION_IDS.refusal}"]`) ?? [])].map(
    ({ textContent }) => textContent,
  );
const type = (field: FieldId, value: string) => fireEvent.change(control(field), { target: { value } });
const leave = (field: FieldId) => fireEvent.blur(control(field), { relatedTarget: document.body });
const optionsOf = (element: Element) => [...element.querySelectorAll("option")].slice(1).map((one) => one.textContent);

function choose(element: HTMLElement, label: string) {
  const option = [...element.querySelectorAll("option")].find(({ textContent }) => textContent === label);

  fireEvent.change(element, { target: { value: option?.value } });
}

const yaml = () => screen.getByTestId(CREATION_IDS.yaml).textContent ?? "";
const formText = () => screen.getByTestId(CREATION_IDS.form).textContent ?? "";
const network = () => screen.getByRole("button", { name: CREATION_WORDS.labels.network });

beforeEach(() => {
  host.reset();
  runInAction(() => {
    host.context.allNamespaces = ["default", "team-a"];
  });
  acceptance.clear();
  made.length = 0;
});

afterEach(() => {
  cleanup();
  closeAction();
  vi.useRealTimers();
});

describe("the action of Create Cluster (SPEC-0024, P1, P11, P14)", () => {
  it("is guarded and quiet, and starts from nothing typed", () => {
    const { action } = actionOf();

    expect([action.title, action.guarded, action.quiet, action.initial]).toEqual(["Create Cluster", true, true, {}]);
  });

  it("reads until the dialog closes, and gives what a store holds of a name", () => {
    const { action, reads } = actionOf();
    const { signal } = new AbortController();
    const cluster = { metadata: { name: "demo" } };

    reads.held.mockReturnValue(cluster);
    action.opened?.(signal);
    expect(reads.start.mock.calls).toEqual([[signal]]);
    expect(
      action.stored?.({ group: "", version: "", resource: "", kind: "", namespace: "default", name: "demo" }),
    ).toBe(cluster);
    expect(reads.held.mock.calls).toEqual([["default", "demo"]]);
  });

  it("names the Cluster by what is typed, in the namespace that the form filled", () => {
    const { action } = actionOf();

    expect(typeof action.object === "function" && action.object({ name: "demo" })).toEqual({
      kind: "Cluster",
      namespace: "default",
      name: "demo",
      cluster: undefined,
    });
  });

  it("asks for `create` in each namespace, with no name, and nothing while there is no namespace", () => {
    const { action } = actionOf({});
    const question = (namespace: string) => ({
      verb: "create",
      target: { group: "cluster.x-k8s.io", resource: "clusters", namespace },
    });

    expect(action.asks?.({})).toBeUndefined();
    expect(action.asks?.({ name: "demo", namespace: "default" })).toEqual(question("default"));
    expect(action.asks?.({ namespace: "team-a" })).toEqual(question("team-a"));
    expect(actionOf({ namespace: "team-b" }).action.asks?.({})).toEqual(question("team-b"));
  });
});

describe("the details of the new Cluster (SPEC-0024, After it)", () => {
  function accepted(whenHeld: Promise<void> = Promise.resolve()) {
    const given = actionOf();
    const request = requestOf(given, FILLED);

    given.reads.whenHeld.mockReturnValue(whenHeld);
    given.action.accepted?.({ state: "accepted", late: false }, request);
    return given;
  }

  it("open once a store has it, waiting for five seconds at most", async () => {
    let hold = () => {};
    const { reads, openCluster } = accepted(
      new Promise((resolve) => {
        hold = resolve;
      }),
    );

    expect(reads.whenHeld.mock.calls).toEqual([["default", "demo", 5000]]);
    await act(async () => {});
    expect(openCluster).not.toHaveBeenCalled();
    await act(async () => hold());
    expect(openCluster.mock.calls).toEqual([["default", "demo"]]);
  });

  it("open all the same when the read fails", async () => {
    const { openCluster } = accepted(Promise.reject(new Error("no watch")));

    await act(async () => {});
    expect(openCluster.mock.calls).toEqual([["default", "demo"]]);
  });

  it("do not open once another action is open", async () => {
    const { openCluster } = accepted();

    openAction(actionOf().action, document.body);
    await act(async () => {});
    expect(openCluster).not.toHaveBeenCalled();
  });

  it("do not open once the address changed", async () => {
    const before = window.location.href;
    const { openCluster } = accepted();

    window.history.pushState({}, "", "#elsewhere");
    await act(async () => {});
    window.history.replaceState({}, "", before);
    expect(openCluster).not.toHaveBeenCalled();
  });

  describe("do not open for a user who came back meanwhile", () => {
    let hold: () => void;
    let openCluster: ReturnType<typeof actionOf>["openCluster"];

    beforeEach(() => {
      vi.useFakeTimers();
      ({ openCluster } = accepted(
        new Promise((resolve) => {
          hold = resolve;
        }),
      ));
    });

    afterEach(() => {
      vi.useRealTimers();
    });

    // A store has the Cluster, or the five seconds are over.
    async function untilOver() {
      await vi.advanceTimersByTimeAsync(500);
      await act(async () => hold());
    }

    it("to the address of the form, after another one", async () => {
      const before = window.location.href;

      window.history.pushState({}, "", "#elsewhere");
      await vi.advanceTimersByTimeAsync(500);
      window.history.replaceState({}, "", before);
      await untilOver();
      expect(openCluster).not.toHaveBeenCalled();
    });

    it("to no action, after another one", async () => {
      openAction(actionOf().action, document.body);
      await vi.advanceTimersByTimeAsync(500);
      closeAction();
      await untilOver();
      expect(openCluster).not.toHaveBeenCalled();
    });

    it("but open for one who stayed, and nothing goes on looking", async () => {
      await untilOver();
      expect(openCluster.mock.calls).toEqual([["default", "demo"]]);
      expect(vi.getTimerCount()).toBe(0);
    });
  });
});

describe("the plan of the confirmation (SPEC-0024, The confirmation; P2, P4, P7, P8)", () => {
  it("creates the object of the form, and checks the same request first", () => {
    const given = actionOf();
    const plan = given.action.plan(FILLED);

    expect(plan.writes).toEqual([
      {
        verb: "create",
        target: {
          group: "cluster.x-k8s.io",
          version: "v1beta2",
          resource: "clusters",
          kind: "Cluster",
          namespace: "default",
          name: "demo",
        },
        body: {
          apiVersion: "cluster.x-k8s.io/v1beta2",
          kind: "Cluster",
          metadata: { name: "demo", namespace: "default" },
          spec: {
            topology: {
              classRef: { name: "quick-start" },
              version: "v1.36.1",
              controlPlane: { replicas: 3 },
              workers: { machineDeployments: [{ class: "default-worker", name: "md-0", replicas: 1 }] },
              variables: [{ name: "region", value: "eu-west" }],
            },
          },
        },
      },
    ]);
    expect(plan.check).toBe(plan.writes[0]);
    expect([plan.notReady, plan.missing, plan.problem, plan.notice]).toEqual([
      undefined,
      undefined,
      undefined,
      undefined,
    ]);
    expect([plan.checkWords, plan.confirm, plan.afterDenial]).toEqual([
      CREATION_WORDS.check,
      "Create Cluster",
      "You can copy the object.",
    ]);
    expect(plan.accepted).toBe("Asked for the Cluster default/demo. Its details show how far it is.");
    expect(plan.notUndone).toEqual(["To take it back, delete the Cluster: its Machines go with it."]);
  });

  it("names what is still to fill in, each with the element to go to, and neither writes nor checks", () => {
    const plan = actionOf().action.plan({});

    expect(plan.missing).toEqual([
      { label: "Name", fieldId: elementIdOf(FIELD.name) },
      { label: "region", fieldId: elementIdOf(FIELD.variable("region")) },
    ]);
    expect([plan.problem, plan.writes, plan.check]).toEqual([undefined, [], undefined]);
  });

  it("says that a value is refused, beside what is missing", () => {
    const { action } = actionOf();

    expect(action.plan({ ...FILLED, name: "Demo" })).toMatchObject({
      problem: "Some values are refused by the form.",
      writes: [],
    });
    expect(action.plan({ ...FILLED, name: "Demo" }).check).toBeUndefined();
    expect(action.plan({ ...FILLED, name: "Demo" }).missing).toBeUndefined();
    expect(action.plan({ name: "Demo" }).missing).toHaveLength(1);
  });

  it.each<[string, ClassAcceptance, string]>([
    [
      "is not ready",
      { accepts: false, cause: "not-ready", message: "a patch failed" },
      "This ClusterClass is not ready: a patch failed. A Cluster created now would have variables that nobody checked.",
    ],
    [
      "has an older status",
      { accepts: false, cause: "older-status" },
      "This ClusterClass changed, and Cluster API has not read the change yet.",
    ],
  ])("checks nothing with a class that %s, and says why", (_case, answer, words) => {
    acceptance.set("quick-start", answer);

    const plan = actionOf().action.plan(FILLED);

    expect(plan.notReady).toBe(words);
    expect(plan.check).toBeUndefined();
  });

  it("checks nothing with a class that is being deleted", () => {
    const classes = read([classOf("quick-start", { deletionTimestamp: "2026-12-28T10:00:00Z" })]);
    const plan = actionOf(FROM_CLASS, { classes }).action.plan(FILLED);

    expect([plan.notReady, plan.check]).toEqual(["This ClusterClass is being deleted.", undefined]);
  });

  it("asks for a class again when the one of the form is gone", () => {
    const given = actionOf(FROM_CLASS, { classes: read([classOf(), classOf("other")]) });

    given.action.plan(FILLED);
    act(() => runInAction(() => given.reads.classes.set(read([classOf("other")]))));
    expect(given.action.plan(FILLED).notice).toBeUndefined();
    expect(given.action.plan(FILLED).missing).toContainEqual({
      label: "ClusterClass",
      fieldId: elementIdOf(FIELD.clusterClass),
    });
  });

  it("says that the class changed until the next change of the input, and not of one that had still to load", () => {
    const given = actionOf(FROM_CLASS, { classes: read([], { isLoading: true }) });
    const { action, reads } = given;
    const hold = (generation: number) =>
      runInAction(() => reads.classes.set(read([classOf("quick-start", { generation })])));

    expect(action.plan(FILLED).notice).toBeUndefined();
    hold(1);
    expect(action.plan(FILLED).notice).toBeUndefined();
    hold(2);
    expect(action.plan(FILLED).notice).toBe(
      "The ClusterClass changed while you were here: look at its variables again.",
    );
    expect(action.plan(FILLED).notice).toBeDefined();
    expect(action.plan({ ...FILLED }).notice).toBeUndefined();
  });

  it("ties the answer of the check to the class: its generation, the definitions of its status and which class it is", () => {
    const given = actionOf();
    const checkOf = (clusterClass: KubeObjectData) => {
      runInAction(() => given.reads.classes.set(read([clusterClass])));
      return given.action.plan(FILLED).checkOf;
    };
    const first = checkOf(classOf());
    const labelled = classOf();
    const again = classOf();

    Object.assign(labelled.metadata as object, { resourceVersion: "9", labels: { team: "red" } });
    Object.assign(again.metadata as object, { uid: "another" });
    expect(first).toBeDefined();
    expect(checkOf(labelled)).toBe(first);
    expect(checkOf(classOf("quick-start", { generation: 2 }))).not.toBe(first);
    expect(checkOf(again)).not.toBe(first);

    const patched = classOf();

    Object.assign(patched.status as object, { variables: [SETTINGS[0].status] });
    expect(checkOf(patched)).not.toBe(first);
  });

  it("does not take another class for one that changed", () => {
    const classes = read([classOf(), classOf("other", { generation: 7 })]);
    const { action } = actionOf(FROM_CLASS, { classes });

    action.plan(FILLED);
    expect(action.plan({ ...FILLED, classRef: { namespace: "default", name: "other" } }).notice).toBeUndefined();
  });

  it("does not take the class that the form fills in the place of one that is gone for one that changed", () => {
    const { action, reads } = actionOf({ namespace: "default" });

    action.plan(FILLED);
    runInAction(() => reads.classes.set(read([classOf("other", { generation: 7 })])));
    expect(action.plan(FILLED).notice).toBeUndefined();
  });

  it("does not take a class that comes back for one that changed", () => {
    const input = { ...FILLED, classRef: { namespace: "default", name: "quick-start" } };
    const { action, reads } = actionOf({ namespace: "default" }, { classes: read([classOf("other")]) });

    action.plan(input);
    runInAction(() => reads.classes.set(read([classOf("other"), classOf("quick-start", { generation: 2 })])));
    expect(action.plan(input).notice).toBeUndefined();
  });

  it("takes a check that did not look at the variables for a refusal", () => {
    const { unchecked } = actionOf().action.plan(FILLED);
    const sent = [{ name: "region", value: "eu-west" }];

    // The class has a default for maxPods, which an answer that was checked has.
    expect(unchecked?.is({ spec: { topology: { variables: sent } } })).toBe(true);
    expect(unchecked?.is({ spec: { topology: { variables: [...sent, { name: "maxPods", value: 110 }] } } })).toBe(
      false,
    );
    expect(unchecked?.words).toBe("The cluster would create it without checking its variables");
    expect(unchecked?.accepted).toContain("The Cluster default/demo was created, but its ClusterClass was not ready");
  });

  it("counts the refusals that stand at the fields, and lists the others", () => {
    const { refusalLines } = actionOf().action.plan(FILLED);

    expect(
      refusalLines?.([
        { field: "spec.topology.variables[region].value", message: "no such region" },
        { field: "spec.topology.version", message: "no such version" },
        { field: "", message: "no quota" },
      ]),
    ).toEqual(["2 values are refused, at Kubernetes and region.", "no quota"]);
  });

  it("has nothing to do with no class at all: its words stand in the place of the form", () => {
    const { action } = actionOf({}, { classes: read() });
    const plan = action.plan({});

    expect(plan).toMatchObject({ writes: [], then: [], notUndone: [] });
    // The confirmation would say a `problem` over the buttons too.
    expect([plan.problem, plan.missing, plan.check]).toEqual([undefined, undefined, undefined]);
  });
});

describe("the fields of the form (SPEC-0024, The fields)", () => {
  it("stand in the order of the table, filled, the name with the focus", () => {
    show(actionOf());

    expect(screen.getAllByTestId(CREATION_IDS.field).map(({ dataset }) => dataset.capiField)).toEqual([
      FIELD.name,
      FIELD.namespace,
      FIELD.clusterClass,
      FIELD.version,
      FIELD.controlPlane,
      FIELD.worker(0, "name"),
      FIELD.worker(0, "class"),
      FIELD.worker(0, "replicas"),
      FIELD.variable("region"),
    ]);
    expect(document.activeElement).toBe(control(FIELD.name));
    expect(control(FIELD.controlPlane).value).toBe("3");
    expect(control(FIELD.worker(0, "name")).value).toBe("md-0");
    expect(control(FIELD.worker(0, "replicas")).value).toBe("1");
    expect(chosenIn(FIELD.version)).toBe("v1.36.1");
    for (const label of ["Name * required", "Namespace * required", "ClusterClass * required", "Control plane"]) {
      expect(screen.getAllByLabelText(label).length).toBeGreaterThan(0);
    }
  });

  it("give what is typed and nothing of what the form filled", () => {
    const shown = show(actionOf());

    type(FIELD.name, "demo");
    expect(shown.input()).toEqual({ name: "demo" });
    type(FIELD.controlPlane, "1");
    expect(shown.input()).toEqual({ name: "demo", controlPlane: "1" });
    expect(rowOf(FIELD.controlPlane)?.textContent).toContain("With 1, the loss of that Machine stops");
    choose(control(FIELD.version), "v1.35.0");
    choose(control(FIELD.variable("region")), "eu-west");
    expect(shown.input().version).toBe("v1.35.0");
    expect(yaml()).toContain("name: region");
    expect(yaml()).toContain("version: v1.35.0");
  });

  it("follow the namespace, which reads its ClusterResourceSets", () => {
    const given = actionOf();
    const shown = show(given);

    expect(given.reads.follow.mock.calls).toEqual([["default"]]);
    choose(control(FIELD.namespace), "team-a");
    expect(shown.input()).toEqual({ namespace: "team-a" });
    expect(given.reads.follow).toHaveBeenLastCalledWith("team-a");
  });

  it("follow no namespace while there is none", () => {
    const given = actionOf({});

    show(given);
    expect(given.reads.follow.mock.calls).toEqual([[undefined]]);
  });

  it("offer the classes of the namespace first, the others with theirs, one that is not ready marked", () => {
    acceptance.set("broken", { accepts: false, cause: "not-ready" });

    const classes = read([classOf("shared", { namespace: "platform" }), classOf("broken"), classOf()]);
    const shown = show(actionOf({ namespace: "default" }, { classes }));

    expect(optionsOf(control(FIELD.clusterClass))).toEqual(["broken (not ready)", "quick-start", "platform/shared"]);
    expect(chosenIn(FIELD.clusterClass)).toBe("quick-start");
    choose(control(FIELD.clusterClass), "platform/shared");
    expect(shown.input()).toEqual({ classRef: { namespace: "platform", name: "shared" } });
    expect(yaml()).toContain("namespace: platform");
  });

  it("keep the class that the form chose while it is not ready, in its namespace alone, and none that is gone", () => {
    const given = actionOf({ namespace: "default" });
    const shown = show(given, { variableInputs: REGION_SET });
    const chosen = () => chosenIn(FIELD.clusterClass);
    const hold = (...items: KubeObjectData[]) => act(() => runInAction(() => given.reads.classes.set(read(items))));

    expect(chosen()).toBe("quick-start");
    acceptance.set("quick-start", { accepts: false, cause: "older-status" });
    hold(classOf("quick-start", { generation: 2 }));
    expect(chosen()).toBe("quick-start (not ready)");
    expect(chosenIn(FIELD.variable("region"))).toBe("eu-west");
    expect(shown.input().classRef).toBeUndefined();
    choose(control(FIELD.namespace), "team-a");
    expect(chosen()).toBe("Choose");
    choose(control(FIELD.namespace), "default");
    hold(classOf("other"), classOf("third"));
    expect(chosen()).toBe("Choose");
  });

  it("take a version as a text when the class has no list, and keep one that is off the list of another", () => {
    const classes = read([classOf(), classOf("free", { spec: { kubernetesVersions: undefined } })]);

    show(actionOf(FROM_CLASS, { classes }));
    choose(control(FIELD.clusterClass), "free");
    expect(control(FIELD.version).tagName).toBe("INPUT");
    type(FIELD.version, "v1.34.2");
    choose(control(FIELD.clusterClass), "quick-start");
    expect(control(FIELD.version).tagName).toBe("SELECT");
    expect(chosenIn(FIELD.version)).toBe("v1.34.2");
  });

  it("say what is missing once the field was left, and what is wrong at once", () => {
    show(actionOf());

    expect(problemAt(FIELD.name)).toBeUndefined();
    type(FIELD.name, "Demo");
    expect(problemAt(FIELD.name)).toBe(CREATION_WORDS.name);
    expect(control(FIELD.name).getAttribute("aria-invalid")).toBe("true");
    type(FIELD.name, "");
    expect(problemAt(FIELD.name)).toBeUndefined();
    leave(FIELD.name);
    expect(problemAt(FIELD.name)).toBe("Required.");
    expect(problemAt(FIELD.variable("region"))).toBeUndefined();
  });

  it("keep the text that is no number, to refuse it", () => {
    show(actionOf());
    type(FIELD.controlPlane, "three");

    expect(control(FIELD.controlPlane).type).not.toBe("number");
    expect(problemAt(FIELD.controlPlane)).toBe("Write a whole number, 0 or more.");
  });

  it("send no Enter, and stay where they are", () => {
    show(actionOf());

    for (const field of [FIELD.name, FIELD.controlPlane, FIELD.worker(0, "name"), FIELD.worker(0, "replicas")]) {
      control(field).focus();
      fireEvent.keyDown(control(field), { key: "Enter" });
      expect(document.activeElement).toBe(control(field));
    }
  });

  it("keep the caret where the user types, though the boundary of the host draws what it holds one commit late", () => {
    show(actionOf(), { name: "demo" });

    const name = control(FIELD.name);

    // As a browser does for a key in the middle of the text: the value, then the caret, then the event.
    Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(name, "de-mo");
    name.setSelectionRange(3, 3);
    fireEvent.input(name);
    expect([name.value, name.selectionStart]).toEqual(["de-mo", 3]);
  });
});

describe("the workers (SPEC-0024, The fields)", () => {
  const add = () => screen.getByLabelText("Add workers");

  it("are added from every class of the ClusterClass, by their kind", () => {
    const shown = show(actionOf());

    expect(optionsOf(add())).toEqual(["default-worker", "scaled-worker", "default-pool"]);
    choose(add(), "default-pool");
    expect(shown.input().workers).toEqual([
      { id: 0, kind: "MachineDeployment", class: "default-worker", name: "md-0", replicas: "1" },
      { id: 1, kind: "MachinePool", class: "default-pool", name: "mp-0", replicas: "1" },
    ]);
    // The list of a row has the classes of its kind alone.
    expect(optionsOf(control(FIELD.worker(1, "class")))).toEqual(["default-pool"]);
  });

  it("change one row and leave the others", () => {
    const shown = show(actionOf());

    choose(add(), "default-worker");
    type(FIELD.worker(1, "name"), "gpu");
    type(FIELD.worker(1, "replicas"), "4");
    expect(shown.input().workers?.map(({ name, replicas }) => [name, replicas])).toEqual([
      ["md-0", "1"],
      ["gpu", "4"],
    ]);
  });

  it("have no number of their own when an autoscaler sets it", () => {
    show(actionOf());
    choose(control(FIELD.worker(0, "class")), "scaled-worker");

    expect(control(FIELD.worker(0, "replicas")).disabled).toBe(true);
    expect(rowOf(FIELD.worker(0, "replicas"))?.textContent).toContain("An autoscaler sets it.");
    expect(yaml()).not.toContain("replicas: 1");
  });

  it("leave one row at a time, by a button of its name, and the focus goes to Add workers", () => {
    const shown = show(actionOf());
    const remove = screen.getByRole("button", { name: "Remove the workers md-0" });

    expect(formText()).not.toContain("No workers.");
    remove.focus();
    fireEvent.click(remove);
    expect(shown.input().workers).toEqual([]);
    expect(formText()).toContain("No workers.");
    expect(document.activeElement).toBe(add());
    expect(yaml()).not.toContain("workers");
  });
});

describe("the variables in the form (SPEC-0024, The variables, Where a refusal goes)", () => {
  const more = () => screen.getByTestId(CREATION_IDS.moreVariables);
  const isOpen = () => more().getAttribute("aria-expanded") === "true";
  const maxPods: RefusalCause = { field: "spec.topology.variables[maxPods].value", message: "too many" };

  it("open the closed ones for a refusal in them, once for each answer, and not for one elsewhere", () => {
    const shown = show(actionOf(), FILLED);

    expect(isOpen()).toBe(false);
    shown.refuse({ field: "spec.topology.variables[region].value", message: "no such region" });
    expect(isOpen()).toBe(false);
    expect(refusalsAt(FIELD.variable("region"))).toEqual(["no such region"]);
    shown.refuse(maxPods);
    expect(isOpen()).toBe(true);
    expect(refusalsAt(FIELD.variable("maxPods"))).toEqual(["too many"]);
    fireEvent.click(more());
    expect(isOpen()).toBe(false);
    shown.refuse({ ...maxPods });
    expect(isOpen()).toBe(true);
  });

  it("take the words of the last answer away at the next change", () => {
    const shown = show(actionOf(), FILLED);

    shown.refuse({ field: "metadata.name", message: "not this one" });
    expect(refusalsAt(FIELD.name)).toEqual(["not this one"]);
    type(FIELD.name, "demo-2");
    expect(refusalsAt(FIELD.name)).toEqual([]);
  });

  it("stay open over a member that is still to fill in, whose name goes to it", () => {
    const classes = read([classOf("quick-start", { settings: [...SETTINGS, variable("network", false, NETWORK)] })]);
    const given = actionOf(FROM_CLASS, { classes });
    const shown = show(given, FILLED);
    const cidr = FIELD.variable("network", "cidr");

    fireEvent.click(more());
    fireEvent.click(control(FIELD.variable("network")));
    expect(given.action.plan(shown.input()).missing).toEqual([{ label: "network.cidr", fieldId: elementIdOf(cidr) }]);
    fireEvent.click(more());
    expect(control(cidr)).not.toBeNull();
    type(cidr, "10.0.0.0/8");
    fireEvent.click(more());
    expect(isOpen()).toBe(false);
  });

  it("are made again when the class changes, with what was typed kept by its name", () => {
    const given = actionOf();
    const shown = show(given, FILLED);
    const settings = [variable("tier", true, { type: "string" }), ...SETTINGS];

    act(() => runInAction(() => given.reads.classes.set(read([classOf("quick-start", { generation: 2, settings })]))));
    expect(control(FIELD.variable("tier")).value).toBe("");
    expect(chosenIn(FIELD.variable("region"))).toBe("eu-west");
    expect(shown.input()).toBe(FILLED);
  });

  it("are shown as the class writes them, never as markup", () => {
    const bold = variable("region", true, { type: "string", description: "<b>Where</b>" });

    show(actionOf(FROM_CLASS, { classes: read([classOf("quick-start", { settings: [bold] })]) }));
    expect(rowOf(FIELD.variable("region"))?.textContent).toContain("<b>Where</b>");
  });

  it("send a pasted text of several lines whole, with the focus in the field that has it now", () => {
    const settings = [...SETTINGS, variable("config", true, { type: "string" })];
    const given = actionOf(FROM_CLASS, { classes: read([classOf("quick-start", { settings })]) });
    const shown = show(given, FILLED);
    const config = FIELD.variable("config");

    control(config).focus();
    fireEvent.paste(control(config), { clipboardData: { getData: () => "a: 1\r\nb: 2\r\n" } });
    expect(requestOf(given, shown.input()).body.spec).toMatchObject({
      topology: {
        variables: [
          { name: "region", value: "eu-west" },
          { name: "config", value: "a: 1\nb: 2" },
        ],
      },
    });
    expect(yaml()).toMatch(/value: \|-\n +a: 1\n +b: 2/);
    expect(control(config).tagName).toBe("TEXTAREA");
    expect(document.activeElement).toBe(control(config));
  });
});

describe("what was typed, for a class whose fields are others (SPEC-0024, P4)", () => {
  const TEXT = { type: "string" };
  const NUMBER = { type: "integer" };
  const objectOf = (properties: object) => ({ type: "object", properties });
  const LIST = { type: "array" };
  const STAYS_JSON = "It stays JSON: its fields cannot hold this value.";
  const FIRST = [
    variable("size", true, { ...TEXT, enum: ["m5.large", "m5.xlarge"] }),
    variable("ids", true, LIST),
    variable("tag", true, TEXT),
    variable("net", true, objectOf({ zone: { ...TEXT, enum: ["z1", "z2"] } })),
    variable("disk", true, objectOf({ gb: NUMBER })),
    variable("proxy", true, { type: "object", additionalProperties: TEXT }),
  ];
  const SECOND = [
    variable("size", true, TEXT),
    variable("ids", true, TEXT),
    variable("tag", true, LIST),
    variable("net", true, objectOf({ zone: TEXT })),
    variable("disk", true, { type: "object", additionalProperties: NUMBER }),
    variable("proxy", true, objectOf({ host: TEXT, port: NUMBER })),
  ];
  const VALUES = [
    { name: "size", value: "m5.large" },
    { name: "ids", value: ["i-1"] },
    { name: "tag", value: "12" },
    { name: "net", value: { zone: "z1" } },
    { name: "disk", value: { gb: 20 } },
    { name: "proxy", value: { host: "a", port: 3128 } },
  ];
  const [first, second] = [classOf("quick-start", { settings: FIRST }), classOf("other", { settings: SECOND })];
  const optional = (name: string, schema: object) =>
    classOf(name, { settings: [variable("region", true, REGION), variable("extra", false, schema)] });
  const hold = ({ reads }: Made, ...items: KubeObjectData[]) =>
    act(() => runInAction(() => reads.classes.set(read(items))));
  const variablesOf = (given: Made, input: CreationInput) =>
    (requestOf(given, input).body.spec as { topology: { variables: unknown } }).topology.variables;

  /** The form of the first class, the one that it chose by itself, filled as a user fills it. */
  function fill() {
    const given = actionOf({ namespace: "default" }, { classes: read([first]) });
    const shown = show(given);

    type(FIELD.name, "demo");
    choose(control(FIELD.variable("size")), "m5.large");
    type(FIELD.variable("ids"), '["i-1"]');
    type(FIELD.variable("tag"), "12");
    choose(control(FIELD.variable("net", "zone")), "z1");
    type(FIELD.variable("disk", "gb"), "20");
    type(FIELD.variable("proxy"), '{"host": "a", "port": 3128}');
    expect(variablesOf(given, shown.input())).toEqual(VALUES);
    return { given, shown };
  }

  it.each<[string, (given: Made) => void]>([
    [
      "that is chosen",
      (given) => {
        hold(given, first, second);
        choose(control(FIELD.clusterClass), "other");
      },
    ],
    ["edited meanwhile", (given) => hold(given, classOf("quick-start", { generation: 2, settings: SECOND }))],
    ["that the form chooses, the first being gone", (given) => hold(given, second)],
  ])("is sent by its value for one %s, and is to fill in again where it has no place", (_which, turn) => {
    const { given, shown } = fill();
    const valueIn = (name: string, member?: string) => control(FIELD.variable(name, member)).value;

    turn(given);
    expect(yaml()).toContain("value: m5.large");
    expect([valueIn("size"), valueIn("net", "zone"), valueIn("tag")]).toEqual(["m5.large", "z1", '"12"']);
    expect([valueIn("disk"), valueIn("proxy", "host"), valueIn("proxy", "port")]).toEqual([
      '{\n  "gb": 20\n}',
      "a",
      "3128",
    ]);
    expect(valueIn("ids")).toBe("");
    expect(given.action.plan(shown.input()).missing?.map(({ label }) => label)).toEqual(["ids"]);

    type(FIELD.variable("ids"), "i-2");
    expect(variablesOf(given, shown.input())).toEqual(
      VALUES.map((one) => (one.name === "ids" ? { name: "ids", value: "i-2" } : one)),
    );
  });

  it("is there again, as it was typed, when the first class is chosen again", () => {
    const { given, shown } = fill();
    const { variableInputs } = shown.input();

    hold(given, first, second);
    choose(control(FIELD.clusterClass), "other");
    choose(control(FIELD.clusterClass), "quick-start");
    expect(control(FIELD.variable("ids")).value).toBe('["i-1"]');
    expect(variablesOf(given, shown.input())).toEqual(VALUES);
    // The choice of a class writes nothing over it.
    expect(shown.input().variableInputs).toBe(variableInputs);
  });

  it("is not lost by JSON either, which has a place for what the field of the other class has not", () => {
    const { given, shown } = fill();
    const turn = (words: string) => fireEvent.click(screen.getByRole("button", { name: `ids ${words}` }));
    const ids = () => control(FIELD.variable("ids")).value;

    hold(given, first, second);
    choose(control(FIELD.clusterClass), "other");
    expect(ids()).toBe("");
    turn("as JSON");
    expect(ids()).toBe('["i-1"]');
    turn("as fields");
    expect(ids()).toBe('["i-1"]');
    expect(formText()).toContain(STAYS_JSON);

    choose(control(FIELD.clusterClass), "quick-start");
    expect(ids()).toBe('["i-1"]');
    // This class takes nothing else, and has no way back to fields.
    expect(formText()).not.toContain(STAYS_JSON);
    expect(variablesOf(given, shown.input())).toEqual(VALUES);
  });

  it("is said to stay JSON as long as the fields of the class cannot hold it", () => {
    const given = actionOf(
      { namespace: "default" },
      { classes: read([optional("quick-start", objectOf({ host: TEXT }))]) },
    );
    const turn = (words: string) => fireEvent.click(screen.getByRole("button", { name: `extra ${words}` }));

    show(given);
    fireEvent.click(screen.getByTestId(CREATION_IDS.moreVariables));
    turn("as JSON");
    type(FIELD.variable("extra"), '{"port": 3}');
    turn("as fields");
    expect(formText()).toContain(STAYS_JSON);

    hold(given, optional("other", objectOf({ host: TEXT, zone: TEXT })));
    expect(formText()).toContain(STAYS_JSON);
    hold(given, optional("other", objectOf({ port: NUMBER })));
    expect(formText()).not.toContain(STAYS_JSON);
    turn("as fields");
    expect(control(FIELD.variable("extra", "port")).value).toBe("3");
  });

  it("counts among the variables that are set only where it has a place", () => {
    const given = actionOf({ namespace: "default" }, { classes: read([optional("quick-start", LIST)]) });
    const more = () => screen.getByTestId(CREATION_IDS.moreVariables);

    show(given);
    fireEvent.click(more());
    type(FIELD.variable("extra"), '["i-1"]');
    expect(more().textContent).toBe("1 more variable, 1 set");
    hold(given, optional("other", TEXT));
    expect(more().textContent).toBe("1 more variable, not set");
  });

  it("is, of an object that was typed as JSON, a box that is ticked and its members, to clear and to type in", () => {
    const given = actionOf({ namespace: "default" }, { classes: read([optional("quick-start", LIST)]) });

    show(given);
    fireEvent.click(screen.getByTestId(CREATION_IDS.moreVariables));
    type(FIELD.variable("extra"), '{"host": "a"}');
    hold(given, optional("other", objectOf({ host: TEXT })));

    const box = () => screen.getByLabelText<HTMLInputElement>("Set extra");
    const host = FIELD.variable("extra", "host");

    expect([box().checked, control(host).value]).toEqual([true, "a"]);
    fireEvent.click(box());
    expect(box().checked).toBe(false);
    fireEvent.click(box());
    type(host, "b");
    expect(control(host).value).toBe("b");
  });
});

describe("the labels (SPEC-0024, The fields)", () => {
  const sets = read([
    setOf("cni", { matchLabels: { cni: "kindnet" } }),
    setOf("by-tier", { matchExpressions: [{ key: "tier", operator: "Exists" }] }),
  ]);

  it("are added by the box of each ClusterResourceSet, and one with expressions shows what it looks for", () => {
    const shown = show(actionOf(FROM_CLASS, { sets }));

    expect(formText()).toContain(CREATION_WORDS.setsApply);
    expect(formText()).toContain(CREATION_WORDS.noSetTakes);
    expect(screen.getAllByRole("checkbox")).toHaveLength(1);
    expect(formText()).toMatch(/by-tier: .*tier/);
    fireEvent.click(screen.getByLabelText("cni: cni=kindnet"));
    expect(shown.input()).toEqual({ sets: ["cni"] });
    expect(yaml()).toContain("cni: kindnet");
    expect(formText()).not.toContain(CREATION_WORDS.noSetTakes);
    fireEvent.click(screen.getByLabelText("cni: cni=kindnet"));
    expect(shown.input()).toEqual({ sets: [] });
  });

  it("say under a box when its set does not take the Cluster, or takes it all the same, and refuse nothing", () => {
    const given = actionOf(FROM_CLASS, {
      sets: read([
        setOf("calico", { matchLabels: { cni: "calico" } }),
        setOf("cilium", { matchLabels: { cni: "cilium" } }),
        setOf("monitoring", { matchLabels: { tier: "x" } }),
      ]),
    });
    const shown = show(given, FILLED);
    const box = (name: string) => screen.getByLabelText<HTMLInputElement>(name);
    // What a screen reader says of a box, after its name.
    const saidOf = (name: string) =>
      document.getElementById(box(name).getAttribute("aria-describedby") ?? "")?.textContent;

    fireEvent.click(box("cilium: cni=cilium"));
    fireEvent.click(box("calico: cni=calico"));
    expect(saidOf("calico: cni=calico")).toBe(
      "It does not take the Cluster: it needs cni=calico, and the Cluster has cni=cilium.",
    );
    expect(saidOf("cilium: cni=cilium")).toBeUndefined();

    fireEvent.click(screen.getByRole("button", { name: "Add a label" }));
    type(FIELD.label(0, "key"), "tier");
    type(FIELD.label(0, "value"), "x");
    expect(saidOf("monitoring: tier=x")).toBe("The labels of the Cluster make this set take it too.");
    expect(box("monitoring: tier=x").checked).toBe(false);

    const { problem, missing, writes } = given.action.plan(shown.input());

    expect([problem, missing, writes.length]).toEqual([undefined, undefined, 1]);
    fireEvent.click(box("cilium: cni=cilium"));
    expect(saidOf("calico: cni=calico")).toBeUndefined();
  });

  it("have rows of a key and a value, each refused at its field, that leave to Add a label", () => {
    const shown = show(actionOf());
    const add = screen.getByRole("button", { name: "Add a label" });

    fireEvent.click(add);
    fireEvent.click(add);
    type(FIELD.label(0, "key"), "team");
    type(FIELD.label(0, "value"), "not valid!");
    expect(shown.input().labels).toEqual([
      { id: 0, key: "team", value: "not valid!" },
      { id: 1, key: "", value: "" },
    ]);
    expect(problemAt(FIELD.label(0, "value"))).toBe("Not a valid value.");
    fireEvent.click(screen.getByRole("button", { name: "Remove the label team" }));
    expect(shown.input().labels).toEqual([{ id: 1, key: "", value: "" }]);
    expect(document.activeElement).toBe(add);
  });

  it("say the refusals of the project that name no row", () => {
    const shown = show(actionOf(), FILLED);

    shown.refuse({ field: "metadata.labels", message: "a label is refused" });
    expect(formText()).toContain("a label is refused");
  });
});

describe("the network (SPEC-0024, The fields)", () => {
  it("is closed at first, and says once what is left empty", () => {
    const shown = show(actionOf());

    expect(network().getAttribute("aria-expanded")).toBe("false");
    expect(rowOf(FIELD.pods)).toBeUndefined();
    fireEvent.click(network());
    expect(formText().split(CREATION_WORDS.networkEmpty)).toHaveLength(2);
    type(FIELD.pods, "10.0.0.0/8");
    type(FIELD.services, "10.1.0.0/16");
    type(FIELD.serviceDomain, "cluster.test");
    expect(shown.input()).toEqual({ pods: "10.0.0.0/8", services: "10.1.0.0/16", serviceDomain: "cluster.test" });
    fireEvent.click(network());
    expect(rowOf(FIELD.pods)).toBeUndefined();
  });

  it("is opened by a refusal in it", () => {
    const shown = show(actionOf(), FILLED);

    shown.refuse({ field: "spec.clusterNetwork.pods.cidrBlocks[0]", message: "invalid CIDR address" });
    expect(network().getAttribute("aria-expanded")).toBe("true");
    expect(refusalsAt(FIELD.pods)).toEqual(["invalid CIDR address"]);
  });

  it("is opened by a value that the form refuses", () => {
    show(actionOf(), { ...FILLED, pods: "none" });
    expect(problemAt(FIELD.pods)).toBe("Write a range, such as 192.168.0.0/16.");
  });
});

describe("what a restricted identity sees (SPEC-0024, P14)", () => {
  it("waits for the classes beside their field, with the name already there to type", () => {
    show(actionOf({}, { classes: read([], { isLoading: true }) }));

    expect(within(rowOf(FIELD.clusterClass) as HTMLElement).getByTestId("host-cell-spinner")).toBeDefined();
    expect(document.activeElement).toBe(control(FIELD.name));
    expect(formText()).not.toContain(CREATION_WORDS.noClass);
    expect(screen.getByTestId(CREATION_IDS.object)).toBeDefined();
  });

  it("has no form with no class at all, but the words", () => {
    show(actionOf({}, { classes: read() }));

    expect(formText()).toBe(CREATION_WORDS.noClass);
    expect(screen.queryByTestId(CREATION_IDS.object)).toBeNull();
    expect(screen.queryAllByTestId(CREATION_IDS.field)).toEqual([]);
  });

  it("has no form when no class could be read, but the line that says so", () => {
    show(actionOf({}, { classes: read([], { unread: ["platform"] }), sets: read([], { unread: ["default"] }) }));

    expect(formText()).toBe("The ClusterClasses of platform could not be read.");
  });

  it("creates from the classes that were read, beside those that could not be", () => {
    show(actionOf(FROM_CLASS, { classes: read([classOf()], { unread: ["platform"] }) }));

    expect(rowOf(FIELD.clusterClass)?.textContent).toContain("The ClusterClasses of platform could not be read.");
    expect(yaml()).toContain("name: quick-start");
  });

  it("writes the labels itself when the ClusterResourceSets could not be read", () => {
    show(actionOf(FROM_CLASS, { sets: read([], { unread: ["default"] }) }));

    expect(formText()).toContain("The ClusterResourceSets of default could not be read: write the labels");
    expect(formText()).not.toContain(CREATION_WORDS.noSetTakes);
  });
});

describe("the pane of the object (SPEC-0024, P2, P8)", () => {
  it("shows the body of the request, in a box that the keyboard reaches and scrolls, and copies it", () => {
    const writeText = vi.fn(() => Promise.resolve());

    vi.stubGlobal("navigator", { clipboard: { writeText } });
    show(actionOf(), FILLED);

    const box = screen.getByRole("region", { name: "What is created" });

    expect(box.tagName).toBe("PRE");
    expect(box.tabIndex).toBe(0);
    expect(yaml()).toBe(
      [
        "apiVersion: cluster.x-k8s.io/v1beta2",
        "kind: Cluster",
        "metadata:",
        "  name: demo",
        "  namespace: default",
        "spec:",
        "  topology:",
        "    classRef:",
        "      name: quick-start",
        "    version: v1.36.1",
        "    controlPlane:",
        "      replicas: 3",
        "    workers:",
        "      machineDeployments:",
        "        - class: default-worker",
        "          name: md-0",
        "          replicas: 1",
        "    variables:",
        "      - name: region",
        "        value: eu-west",
        "",
      ].join("\n"),
    );
    fireEvent.click(within(screen.getByTestId(CREATION_IDS.object)).getByLabelText("Copy"));
    expect(writeText.mock.calls).toEqual([[yaml()]]);
    vi.unstubAllGlobals();
  });

  it("leaves out what is still to fill in", () => {
    show(actionOf());
    expect(yaml()).not.toMatch(/^ {2}name:/m);
    expect(yaml()).toContain("namespace: default");
  });

  it("shows what was typed while no class is chosen", () => {
    show(actionOf({ namespace: "default" }, { classes: read([classOf("one"), classOf("two")]) }));
    type(FIELD.name, "demo");
    type(FIELD.version, "1.36.1");
    expect(yaml()).toBe(
      [
        "apiVersion: cluster.x-k8s.io/v1beta2",
        "kind: Cluster",
        "metadata:",
        "  name: demo",
        "  namespace: default",
        "spec:",
        "  topology:",
        "    version: v1.36.1",
        "",
      ].join("\n"),
    );
  });

  it("lists what the cluster adds, once it answered and until the next change, and then says that it checked", () => {
    const given = actionOf();
    const shown = show(given, FILLED);
    const checked = "The cluster checked the name, the version, the workers and the variables.";
    const region = { name: "region", value: "eu-west" };

    expect(screen.queryByTestId(CREATION_IDS.added)).toBeNull();
    expect(given.action.plan(shown.input()).then).not.toContain(checked);
    shown.check({ topology: { variables: [region, { name: "maxPods", value: 110 }] } });
    expect(screen.getByTestId(CREATION_IDS.added).textContent).toBe("The cluster addsmaxPods: 110");
    expect(given.action.plan(shown.input()).then).toContain(checked);
    // Before the pane draws the next input.
    expect(given.action.plan({ ...shown.input() }).then).not.toContain(checked);
    type(FIELD.name, "demo-2");
    expect(screen.queryByTestId(CREATION_IDS.added)).toBeNull();
    expect(given.action.plan(shown.input()).then).not.toContain(checked);
  });

  it("says nothing added, nor checked, of an answer that did not look at the variables", () => {
    const given = actionOf();
    const shown = show(given, FILLED);

    shown.check({ topology: { variables: [{ name: "region", value: "eu-west" }] } });
    expect(screen.queryByTestId(CREATION_IDS.added)).toBeNull();
    expect(given.action.plan(shown.input()).then.join(" ")).not.toContain("The cluster checked");
  });
});
