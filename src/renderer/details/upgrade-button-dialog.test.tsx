// @vitest-environment jsdom

/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction } from "../writes/action-state";
import {
  UPGRADE_BUTTON,
  UPGRADE_CHOICE,
  UPGRADE_FIELD,
  UPGRADE_MACHINES,
  UPGRADE_NOW,
  UPGRADE_PREVIEW,
  UPGRADE_PROBLEM,
  UpgradeButton,
} from "./upgrade-button";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type { UpgradeFacts, Upgrading } from "../../common/views/upgrading";

// The upgrade in the confirmation of the frame, with the module that writes, over the client of the stub (SPEC-0025, P2,
// P4, P7 to P10; U3): what leaves the frame is what these cases read.

type Offered = Extract<Upgrading, { readonly state: "offered" }>;

const CLUSTER = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md";
const CONTROL_PLANE = "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/md-x";
const CLASS = "/apis/cluster.x-k8s.io/v1beta2/namespaces/classes/clusterclasses/quick";
const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";
const OBJECT = { namespace: "default", name: "md" };
const TARGET = {
  group: "cluster.x-k8s.io",
  version: "v1beta2",
  resource: "clusters",
  kind: "Cluster",
  ...OBJECT,
  uid: "uid-md",
};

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
        count: 3,
        machines: ["md-x-1", "md-x-2", "md-x-3"],
        way: { by: "kubeadm", newFirst: true },
        keptBack: undefined,
        unwell: undefined,
        busy: undefined,
        paused: false,
      },
    ],
    concurrency: 1,
    controlPlane: {
      target: {
        group: "controlplane.cluster.x-k8s.io",
        version: "v1beta2",
        resource: "kubeadmcontrolplanes",
        kind: "KubeadmControlPlane",
        namespace: "default",
        name: "md-x",
        uid: "uid-md-x",
      },
      version: "v1.36.4",
    },
    failing: false,
    unreachable: false,
    holdingKeys: [],
    unsafeKeys: [],
    writer: undefined,
  },
};
const PAUSED = "This Cluster is paused.";
const off = (from = "v1.36.4", why = PAUSED): Upgrading => ({
  state: "off",
  object: OBJECT,
  why,
  target: TARGET,
  from,
});
const withFacts = (facts: Partial<UpgradeFacts>): Offered => ({ ...OFFERED, facts: { ...OFFERED.facts, ...facts } });
const READING: Offered = { ...OFFERED, clusterClass: { state: "reading" } };
const UNWELL = withFacts({ parts: [{ ...OFFERED.facts.parts[0], unwell: "Degraded" }] });

function viewOf(upgrading: Upgrading) {
  return (
    <>
      <ActionDialog />
      <UpgradeButton upgrading={upgrading} />
    </>
  );
}

function show(upgrading: Upgrading) {
  const { rerender } = render(viewOf(upgrading));

  return { becomes: (next: Upgrading) => act(async () => rerender(viewOf(next))) };
}

const button = () => screen.getByTestId<HTMLButtonElement>(UPGRADE_BUTTON);
const field = () => screen.getByTestId<HTMLInputElement>(UPGRADE_FIELD);
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const box = () => screen.getByTestId<HTMLInputElement>("capi-action-acknowledge");
const dialog = () => screen.queryByRole("dialog");
const state = () => screen.getByTestId("capi-action-state");
const lists = () =>
  screen.queryAllByTestId("capi-action-list").map(({ dataset, textContent }) => [dataset.tone, textContent]);

const after = (milliseconds: number) => act(async () => void (await vi.advanceTimersByTimeAsync(milliseconds)));

async function press() {
  await act(async () => button().click());
  await after(0);
}

async function type(value: string) {
  await act(async () => fireEvent.change(field(), { target: { value } }));
}

// The check leaves 500 ms after the last change (P7).
async function typeAndCheck(value: string) {
  await type(value);
  await after(500);
}

const tick = () => act(async () => box().click());

const sent = () => host.requests.map(({ method, url }) => `${method} ${url}`);
const writes = () => host.requests.filter(({ method, url }) => method === "PATCH" && !url.includes("dryRun"));

let answers: Record<string, () => StubAnswer>;

beforeEach(() => {
  host.reset();
  vi.useFakeTimers();
  answers = {
    [`POST ${REVIEWS}`]: () => ({ status: 201, body: { status: { allowed: true } } }),
    [`PATCH ${CONTROL_PLANE}?dryRun=All`]: () => ({ status: 200, body: { metadata: { uid: "uid-md-x" } } }),
    [`PATCH ${CLUSTER}`]: () => ({ status: 200, body: { metadata: { uid: "uid-md" } } }),
  };
  host.answer.mockImplementation(({ method, url }) => {
    const answer = answers[`${method} ${url}`];

    if (answer === undefined) throw new Error(`no answer for ${method} ${url}`);
    return answer();
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  vi.useRealTimers();
});

describe("the confirmation of an upgrade (SPEC-0025)", () => {
  it("checks the first step on the control plane, asks for the box, and then sends one PATCH", async () => {
    show(OFFERED);
    await press();
    expect(document.activeElement).toBe(field());
    expect(sent().filter((request) => request.startsWith("PATCH"))).toEqual([]);

    await type("v1.37.0");
    expect(state().textContent).toBe("Checking the version with the control plane. Nothing is written.");
    await after(500);
    expect([state().dataset.state, state().textContent, confirm().disabled]).toEqual([
      "to-acknowledge",
      "Tick the box to go on.",
      true,
    ]);
    expect(host.requests.filter(({ url }) => url.includes("dryRun")).map(({ url, body }) => ({ url, body }))).toEqual([
      {
        url: `${CONTROL_PLANE}?dryRun=All`,
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md-x" },
          { op: "add", path: "/spec/version", value: "v1.37.0" },
        ],
      },
    ]);

    await tick();
    expect([confirm().disabled, confirm().textContent]).toEqual([false, "Upgrade to v1.37.0"]);
    await act(async () => confirm().click());
    await after(0);
    expect(writes().map(({ url, body }) => ({ url, body }))).toEqual([
      {
        url: CLUSTER,
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md" },
          { op: "test", path: "/spec/paused", value: null },
          { op: "test", path: "/spec/topology/version", value: "v1.36.4" },
          { op: "replace", path: "/spec/topology/version", value: "v1.37.0" },
        ],
      },
    ]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([
      {
        kind: "ok",
        message:
          "Asked for Kubernetes v1.37.0 for Cluster md. The section Topology of its details shows how far it is.",
      },
    ]);
  });

  it("clears the box when the version changes", async () => {
    show(OFFERED);
    await press();
    await typeAndCheck("v1.37.0");
    await tick();
    expect(box().checked).toBe(true);
    await typeAndCheck("v1.37.1");
    expect([box().checked, state().dataset.state, confirm().disabled]).toEqual([false, "to-acknowledge", true]);
  });

  it("clears the box when a warning appears after the tick, and says it first", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await typeAndCheck("v1.37.0");
    expect(lists()).toEqual([]);
    await tick();
    expect(confirm().disabled).toBe(false);

    await becomes(UNWELL);
    expect(lists()).toEqual([
      [
        "warning",
        "Look at this firstThe control plane is Degraded. It replaces a Machine only while the others are well, so the upgrade can wait, or stop halfway.",
      ],
    ]);
    expect([box().checked, confirm().disabled]).toEqual([false, true]);
  });

  it("says a refusal of the control plane as it came, and writes nothing", async () => {
    answers[`PATCH ${CONTROL_PLANE}?dryRun=All`] = () => ({
      status: 403,
      body: { kind: "Status", code: 403, message: "admission webhook denied the request: no v1.37.0 here" },
    });
    show(OFFERED);
    await press();
    await typeAndCheck("v1.37.0");
    expect([state().dataset.state, confirm().disabled]).toEqual(["refused-by-check", true]);
    expect(state().textContent).toBe(
      "The control plane would refuse this. Nothing was written.admission webhook denied the request: no v1.37.0 here",
    );
    expect(writes()).toEqual([]);
  });

  it("waits for the class, then takes the focus from Cancel to the form", async () => {
    answers[`GET ${CLASS}`] = () => ({
      status: 200,
      body: { metadata: { uid: "uid-quick" }, spec: { kubernetesVersions: ["v1.36.4", "v1.37.0"] } },
    });
    show(READING);
    await act(async () => button().click());
    await after(0);
    expect(sent().filter((request) => request === `GET ${CLASS}`)).toHaveLength(1);
    expect(screen.getAllByTestId(UPGRADE_CHOICE)).toHaveLength(1);
    expect(screen.getByTestId(UPGRADE_CHOICE).contains(document.activeElement)).toBe(true);
    expect(screen.getByTestId(UPGRADE_PREVIEW)).toBeTruthy();
  });

  it("says that it reads the class until it answers, with its button off", async () => {
    host.answer.mockImplementation(({ method }) =>
      method === "GET"
        ? new Promise<StubAnswer>(() => undefined)
        : { status: 201, body: { status: { allowed: true } } },
    );
    show(READING);
    await press();
    expect([state().dataset.state, state().textContent, confirm().disabled]).toEqual([
      "reading",
      "Reading the ClusterClass.",
      true,
    ]);

    await after(5_000);
    expect(state().dataset.state).not.toBe("reading");
    expect(field()).toBeTruthy();
  });

  it("sends nothing at an Enter on a choice", async () => {
    show({ ...OFFERED, clusterClass: { state: "found", versions: ["v1.36.5", "v1.37.0"], extension: false } });
    await press();

    const label = screen.getAllByTestId(UPGRADE_CHOICE)[1].querySelector("label") as HTMLLabelElement;

    await act(async () => void fireEvent.keyDown(label, { key: "Enter" }));
    await after(500);
    expect(screen.getByTestId(UPGRADE_PREVIEW)).toBeTruthy();
    expect(label.contains(document.activeElement)).toBe(true);
    expect(writes()).toEqual([]);
  });

  it("says a pause that comes while it is open, and is on again once it ends", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await typeAndCheck("v1.37.0");
    await tick();
    await becomes(off());
    expect([screen.getByTestId(UPGRADE_PROBLEM).textContent, confirm().disabled]).toEqual([PAUSED, true]);
    expect(field().value).toBe("v1.37.0");

    await becomes(OFFERED);
    await after(500);
    expect(screen.queryByTestId(UPGRADE_PROBLEM)).toBeNull();
    expect(state().dataset.state).toBe("to-acknowledge");
  });

  it("says a deletion that begins while it is open", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await typeAndCheck("v1.37.0");
    await becomes({ state: "none", object: OBJECT, because: "deleting" });
    expect([screen.getByTestId(UPGRADE_PROBLEM).textContent, confirm().disabled]).toEqual([
      "This Cluster is being deleted.",
      true,
    ]);
  });

  it("says that the version changed meanwhile, before why the button went off", async () => {
    const { becomes } = show(OFFERED);

    await press();
    await typeAndCheck("v1.37.0");
    await becomes(off("v1.36.5", "The upgrade to v1.36.5 is not finished."));
    expect([state().dataset.state, state().textContent, confirm().disabled]).toEqual([
      "changed",
      "This version changed while you were here: it was v1.36.4 and is now v1.36.5.",
      true,
    ]);
  });

  it("takes no version from one that an answer gave, whose upgrade is on, before the view has it", async () => {
    answers[`PATCH ${CLUSTER}`] = () => ({ status: 422, body: { message: "the server rejected our request" } });
    answers[`GET ${CLUSTER}`] = () => ({
      status: 200,
      body: { metadata: { uid: "uid-md" }, spec: { topology: { version: "v1.37.2" } } },
    });
    show(OFFERED);
    await press();
    await typeAndCheck("v1.37.0");
    await tick();
    expect(screen.getByTestId(UPGRADE_PREVIEW)).toBeTruthy();
    await act(async () => confirm().click());
    await after(0);
    expect([state().dataset.state, state().textContent]).toEqual([
      "changed",
      "This version changed while you were here: it was v1.36.4 and is now v1.37.2.",
    ]);
    expect(screen.getByTestId(UPGRADE_NOW).textContent).toBe("v1.37.2 now");
    expect(screen.getByTestId(UPGRADE_PROBLEM).textContent).toBe(
      "The upgrade to v1.37.2 is not finished. Another version can be asked once every part has this one.",
    );
    expect(screen.queryByTestId(UPGRADE_PREVIEW)).toBeNull();

    await act(async () => screen.getByTestId("capi-action-use").click());
    expect([state().dataset.state, confirm().disabled]).toEqual(["input-refused", true]);
    expect(writes()).toHaveLength(1);
  });

  // The view does not have the pause yet: the guard on it keeps the version out (P2).
  const PAUSED_MEANWHILE = "The Cluster was paused meanwhile, and nothing was written.";
  const clusterNow = (paused: boolean, version: string) => () => ({
    status: 200,
    body: { metadata: { uid: "uid-md" }, spec: { paused, topology: { version } } },
  });

  const refusal = () => ({ status: 422, body: { message: "the server rejected our request" } });
  const lost = () => ({ status: 504, body: { message: "gateway timeout" } });

  async function send(answer: () => StubAnswer, now: () => StubAnswer) {
    answers[`PATCH ${CLUSTER}`] = answer;
    answers[`GET ${CLUSTER}`] = now;
    show(OFFERED);
    await press();
    await typeAndCheck("v1.37.0");
    await tick();
    await act(async () => confirm().click());
    await after(0);
  }

  it("says that the Cluster was paused meanwhile when that kept the version out, until the input changes", async () => {
    await send(refusal, clusterNow(true, "v1.36.4"));
    expect([state().dataset.state, state().textContent, confirm().disabled]).toEqual([
      "moved",
      PAUSED_MEANWHILE,
      false,
    ]);
    expect(host.notifications).toEqual([]);

    await typeAndCheck("v1.36.5");
    expect(state().textContent).toBe("Tick the box to go on.");
  });

  it("says it in the notification when it was closed meanwhile", async () => {
    await send(
      () => {
        closeAction();
        return refusal();
      },
      clusterNow(true, "v1.36.4"),
    );
    expect(host.notifications).toEqual([{ kind: "info", message: `Upgrade Cluster md: ${PAUSED_MEANWHILE}` }]);
  });

  it("does not take a lost answer for nothing written, whatever the pause is by then", async () => {
    await send(lost, clusterNow(true, "v1.36.4"));
    expect(state().textContent).toMatch(
      /^The cluster did not say whether it was written, and the object still has v1\.36\.4\./,
    );
  });

  it("ends when the version arrived with its answer lost, whatever the pause is by then", async () => {
    await send(lost, clusterNow(true, "v1.37.0"));
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([
      { kind: "info", message: "The cluster has the version: v1.37.0 is asked for Cluster md." },
    ]);
  });

  it("keeps the dialog when the preview throws", async () => {
    vi.spyOn(console, "error").mockImplementation(() => undefined);

    const parts = [{ ...OFFERED.facts.parts[0], machines: [Symbol("not a name")] as unknown as string[] }];

    show(withFacts({ parts }));
    await press();
    await typeAndCheck("v1.37.0");
    fireEvent.click(screen.getByTestId(UPGRADE_MACHINES));
    expect(dialog()?.querySelector(".ErrorBoundary")).not.toBeNull();
    expect([field().value, screen.getByTestId("capi-action-confirm") !== null]).toEqual(["v1.37.0", true]);
  });
});
