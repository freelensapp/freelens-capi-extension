/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */
// @vitest-environment jsdom

import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { act, cleanup, render, screen, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Common, host } from "../../../test/freelens-extensions";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { MainChannel } from "../writes/cluster-writes";
import { ACCESS_IDS, AccessSection } from "./access-section";

import type { Renderer } from "@freelensapp/extensions";

import type { StubCluster } from "../../../test/freelens-extensions";
import type { KubeconfigOutcome } from "../../common/kubeconfig/messages";
import type { ClusterObject } from "../../common/status/index";
import type { AccessSectionProps } from "./access-section";

// The section Access as it is drawn (SPEC-0022, U4), with the confirmation of the frame and the module that writes as
// they are: what leaves the frame for main, and for the cluster, is what these cases read. Which words and which buttons
// there are is the matter of `cluster-access.test.ts`.

const NOW = Date.parse("2026-12-28T10:00:00Z");
const DAY = 86_400_000;
const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";
const PLACE = { management: "frame-cluster", namespace: "default", name: "md", uid: "uid-md" };

function clusterWith(metadata: object = {}): ClusterObject {
  return {
    apiVersion: "cluster.x-k8s.io/v1beta2",
    kind: "Cluster",
    metadata: { name: "md", namespace: "default", uid: "uid-md", ...metadata },
    spec: {},
  } as unknown as ClusterObject;
}

const PROPS: AccessSectionProps = {
  cluster: clusterWith(),
  endpoint: "10.10.0.20:6443",
  initialized: "Yes",
  probe: "True",
  gone: false,
};

function entryWith(
  labels: Record<string, string> = {},
  name = "md",
  status: StubCluster["status"] = "disconnected",
): StubCluster {
  return {
    id: "entry",
    name,
    status,
    labels: {
      "cluster-api/management": "frame-cluster",
      "cluster-api/namespace": "default",
      "cluster-api/cluster": "md",
      "cluster-api/uid": "uid-md",
      "cluster-api/server": "10.10.0.20:6443",
      "cluster-api/credential": new Date(NOW + 40 * DAY).toISOString(),
      ...labels,
    },
  };
}

function catalogHas(...entries: StubCluster[]) {
  host.setClusters(entries);
}

function viewOf(props: AccessSectionProps | undefined) {
  return (
    <>
      <ActionDialog />
      {props === undefined ? null : <AccessSection {...props} />}
    </>
  );
}

function show(over: Partial<AccessSectionProps> = {}) {
  const { rerender } = render(viewOf({ ...PROPS, ...over }));

  return {
    becomes: (next: Partial<AccessSectionProps>) => act(async () => rerender(viewOf({ ...PROPS, ...next }))),
    leaves: () => act(async () => rerender(viewOf(undefined))),
  };
}

const button = (id: string) => screen.getByTestId<HTMLButtonElement>(`${ACCESS_IDS.button}-${id}`);
const press = (id: string) => act(async () => button(id).click());
const dialog = () => screen.queryByRole("dialog");
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const said = () => screen.getByTestId("capi-action-state");
const row = (id: keyof typeof ACCESS_IDS) => screen.queryByTestId(ACCESS_IDS[id])?.textContent;
const labels = () => within(screen.getByTestId(ACCESS_IDS.section)).getAllByRole("button");

function mainAnswers(outcome: KubeconfigOutcome) {
  host.invoke.mockResolvedValue(outcome);
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "setInterval", "clearInterval", "Date"] });
  vi.setSystemTime(NOW);
  host.reset();
  Common.logger.error.mockClear();
  MainChannel.createInstance({} as Renderer.LensExtension);
  host.answer.mockImplementation(({ method, url }) => {
    if (method === "POST" && url === REVIEWS) return { status: 201, body: { status: { allowed: true } } };
    throw new Error(`no answer for ${method} ${url}`);
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  MainChannel.resetInstance();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("the rows (SPEC-0022, The section Access)", () => {
  it("are two for a Cluster that is not in Freelens, with nothing asked of the cluster nor of main", () => {
    show();

    expect(screen.getByTestId(ACCESS_IDS.section).querySelector("h6")?.textContent).toBe("Access");
    expect([row("freelens"), row("credential"), row("address"), row("kubeconfig")]).toEqual([
      "FreelensNot added from here Add to Freelens",
      undefined,
      undefined,
      "KubeconfigSecret md-kubeconfig Download",
    ]);
    expect([host.requests, host.invoke.mock.calls]).toEqual([[], []]);
  });

  it("follow the catalog, with no Cluster that changed", async () => {
    show();
    await act(async () => catalogHas(entryWith()));
    expect(row("freelens")).toBe("FreelensIn Freelens, not connected Open Update Remove");
    expect(row("credential")).toMatch(/^CredentialClient certificate, ends 2027-02-06T10:00:00\.000Z ?in 960h$/);

    await act(async () => catalogHas(entryWith({ "cluster-api/server": "10.10.0.21:6443" }, "md", "connected")));
    expect(row("freelens")).toBe("FreelensIn Freelens, connected Open Update Remove");
    expect(row("address")).toBe("Address10.10.0.21:6443, from the kubeconfig: it is not the endpoint of the Cluster.");

    await act(async () => catalogHas(entryWith({ "cluster-api/credential": "token" })));
    expect(row("credential")).toBe("CredentialToken: it can end within minutes, and Freelens cannot tell when.");
    await act(async () => catalogHas());
    expect(row("freelens")).toBe("FreelensNot added from here Add to Freelens");
  });

  it("say each button to who hears it alone, and none says that it opens an object, so that the walk of the pass presses none", () => {
    catalogHas(entryWith());
    show();

    expect(labels().map((each) => each.getAttribute("aria-label"))).toEqual([
      "Open md in Freelens",
      "Read the kubeconfig of md again",
      "Remove md from Freelens",
      "Download the kubeconfig of md",
    ]);
    expect(labels().filter((each) => each.hasAttribute("data-capi-opens"))).toEqual([]);
  });

  it("give the end of the certificate its tone as the time passes, at the instant at which it changes", async () => {
    catalogHas(entryWith({ "cluster-api/credential": new Date(NOW + 30 * DAY + 10_000).toISOString() }));
    show();

    const left = () => screen.getByTestId(`${ACCESS_IDS.button}-certificates-left`);

    expect(left().getAttribute("data-tone")).toBeNull();
    await act(async () => vi.advanceTimersByTime(10_001));
    expect(left().getAttribute("data-tone")).toBe("warning");

    // Past its end, which the tick finds near.
    vi.setSystemTime(NOW + 31 * DAY);
    await act(async () => vi.advanceTimersByTime(30_000));
    expect(left().getAttribute("data-tone")).toBe("error");
    expect(left().textContent).toMatch(/^expired .* ago$/);
  });

  it("run no clock with no certificate", () => {
    catalogHas(entryWith({ "cluster-api/credential": "token" }));
    show();
    expect(vi.getTimerCount()).toBe(0);
  });

  it("stay with every button off while Freelens names no cluster of the frame", async () => {
    host.activeCluster = undefined;
    catalogHas(entryWith());
    show();

    expect(labels().map((each) => each.getAttribute("aria-disabled"))).toEqual(Array(4).fill("true"));
    for (const id of ["open", "update", "remove", "save"]) await press(id);
    expect([dialog(), host.invoke.mock.calls]).toEqual([null, []]);
  });

  it("are drawn by the details of a Cluster alone, and by no list", () => {
    const root = join(import.meta.dirname, "..");
    const users = readdirSync(root, { recursive: true, encoding: "utf8" }).filter(
      (path) =>
        /\.tsx?$/.test(path) &&
        !/\.test\.tsx?$/.test(path) &&
        /from "[^"]*access-section"/.test(readFileSync(join(root, path), "utf8")),
    );

    expect(users).toEqual([join("details", "cluster-details-v1beta2.tsx")]);
  });
});

describe("Open (SPEC-0022, P2)", () => {
  it("asks main to open the entry, with no confirmation, no request and nothing said, and keeps its click", async () => {
    const outside = vi.fn();

    catalogHas(entryWith({ "cluster-api/management": "the-id-of-before" }));
    mainAnswers({ state: "opened" });
    render(<div onClick={outside}>{viewOf(PROPS)}</div>);
    await press("open");

    expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "open", ...PLACE }]]);
    expect([dialog(), host.requests, host.notifications]).toEqual([null, [], []]);
    expect(outside).not.toHaveBeenCalled();
  });

  it("tells a failure in a notification", async () => {
    catalogHas(entryWith());
    mainAnswers({ state: "not-there" });
    show();
    await press("open");

    expect(host.notifications).toEqual([
      { kind: "error", message: "The cluster md is not in Freelens any more: add it again." },
    ]);
  });
});

describe("the confirmations (SPEC-0022, P2, P3, P12)", () => {
  it("of Add asks for the Secret by its name, sends its message once confirmed, and tells the end", async () => {
    mainAnswers({ state: "added", entry: "md", updated: false });
    show();
    await press("add");

    expect(screen.getByRole("dialog", { name: "Add the cluster md to Freelens" })).toBe(dialog());
    for (const words of [
      "Read frommanagement",
      "What is read and written",
      "GET Secret default/md-kubeconfig",
      "for you alone",
      "expected 10.10.0.20:6443.",
      "Keep in mind",
    ]) {
      expect(dialog()?.textContent).toContain(words);
    }
    expect(host.requests.map(({ method, url }) => [method, url])).toEqual([["POST", REVIEWS]]);
    expect(host.requests[0]?.body).toMatchObject({
      spec: {
        resourceAttributes: { verb: "get", resource: "secrets", namespace: "default", name: "md-kubeconfig" },
      },
    });
    expect([confirm().textContent, confirm().disabled]).toEqual(["Add to Freelens", false]);
    expect(host.invoke).not.toHaveBeenCalled();

    await act(async () => confirm().click());
    expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "add", ...PLACE }]]);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([
      { kind: "ok", message: "The cluster md is in Freelens. Open it from its details or from the catalog." },
    ]);
  });

  it("of Update keeps the words of an Update in a failure, and stays open with its button on", async () => {
    catalogHas(entryWith());
    mainAnswers({ state: "no-answer", of: "cluster" });
    show();
    await press("update");
    expect(dialog()?.textContent).toContain("Read the kubeconfig of md again");
    await act(async () => confirm().click());

    expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "add", ...PLACE }]]);
    expect(said().textContent).toContain("The cluster did not answer. The file of before is still there.");
    expect(confirm().disabled).toBe(false);
  });

  it("of Download names the Cluster in its end, whatever the name of the entry", async () => {
    catalogHas(entryWith({}, "md (default, management)"));
    mainAnswers({ state: "saved", path: "/home/u/md.yaml" });
    show();
    await press("save");
    expect(confirm().textContent).toBe("Choose the file");
    await act(async () => confirm().click());

    expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "save", ...PLACE }]]);
    expect(host.notifications.map(({ message }) => message)).toEqual([
      "The kubeconfig of md is in /home/u/md.yaml. It is an administrator credential: keep it to yourself.",
    ]);
  });

  it("of Remove sends what the entry says of itself, of an earlier Cluster too, and asks the cluster nothing", async () => {
    catalogHas(entryWith({ "cluster-api/uid": "uid-before" }));
    mainAnswers({ state: "removed" });
    show({ gone: true });
    await press("remove");
    expect(dialog()?.textContent).toContain("Management clustermanagement");
    await act(async () => confirm().click());

    expect(host.invoke.mock.calls).toEqual([
      ["kubeconfig", { verb: "kubeconfig", act: "remove", ...PLACE, uid: "uid-before" }],
    ]);
    expect(host.requests).toEqual([]);
    expect(host.notifications).toEqual([{ kind: "ok", message: "The cluster md is no longer in Freelens." }]);
  });

  it.each([
    ["Windows", "Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "with the permissions of its folder"],
    ["macOS", "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Darwin", "for you alone"],
  ])("say on %s who can read the file", async (_what, userAgent, words) => {
    vi.stubGlobal("navigator", { ...window.navigator, userAgent });
    show();
    await press("add");
    expect(dialog()?.textContent).toContain(`on this computer, ${words}`);
  });

  it.each<[string, Partial<AccessSectionProps>, string]>([
    ["its Cluster is not there any more", { gone: true }, "The Cluster is not there any more."],
    [
      "another Cluster has its name",
      { cluster: clusterWith({ uid: "uid-after" }) },
      "The Cluster is not there any more.",
    ],
    ["its Cluster lost its address", { endpoint: undefined }, "The control plane has no address yet."],
    [
      "its Cluster is being deleted",
      { cluster: clusterWith({ deletionTimestamp: "2026-12-28T09:59:00Z" }) },
      "The Cluster is being deleted.",
    ],
  ])("goes off while it is open once %s", async (_what, next, words) => {
    const { becomes } = show();

    await press("add");
    expect(confirm().disabled).toBe(false);
    await becomes(next);
    expect(said().textContent).toContain(words);
    expect(confirm().disabled).toBe(true);
  });

  it("never passes to another Cluster that the same place shows next", async () => {
    const { becomes } = show();

    await press("add");
    await becomes({ cluster: clusterWith({ name: "other", uid: "uid-other" }), endpoint: undefined });
    expect(said().textContent).not.toContain("The control plane has no address yet.");
    mainAnswers({ state: "added", entry: "md", updated: false });
    await act(async () => confirm().click());
    expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "add", ...PLACE }]]);
  });

  it("follows its Cluster also once its entry came and its button left", async () => {
    const { becomes } = show();

    await press("add");
    await act(async () => catalogHas(entryWith()));
    expect(screen.queryByTestId(`${ACCESS_IDS.button}-add`)).toBeNull();
    await becomes({ gone: true });
    expect(said().textContent).toContain("The Cluster is not there any more.");
  });
});

describe("the focus (SPEC-0022, by the keyboard alone)", () => {
  async function add() {
    button("add").focus();
    await press("add");
    expect(dialog()?.contains(document.activeElement)).toBe(true);
    await act(async () => confirm().click());
  }

  it("goes to Open when the entry came before the answer, and Add left while the confirmation was open", async () => {
    show();
    host.invoke.mockImplementation(async () => {
      act(() => catalogHas(entryWith()));
      return { state: "added", entry: "md", updated: false };
    });
    await add();
    expect(openedAction()).toBeUndefined();
    expect(document.activeElement).toBe(button("open"));
  });

  it("goes to Open when the entry comes after the answer, and Add leaves with the focus on it", async () => {
    show();
    mainAnswers({ state: "added", entry: "md", updated: false });
    await add();
    expect(document.activeElement).toBe(button("add"));
    await act(async () => catalogHas(entryWith()));
    expect(document.activeElement).toBe(button("open"));
  });

  it("is not taken once the user has left the section, nor by a section that never had it", async () => {
    show();
    await act(async () => catalogHas(entryWith()));
    expect(document.activeElement).toBe(document.body);
    act(() => button("remove").focus());
    act(() => button("remove").blur());
    await act(async () => catalogHas());
    expect(document.activeElement).toBe(document.body);
  });
});
