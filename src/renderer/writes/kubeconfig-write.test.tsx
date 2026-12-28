// @vitest-environment jsdom

// U3 of SPEC-0022, its part in the frame: what is handed to main, what is asked of the API server, and what becomes of
// the confirmation. The module that writes is the real one, and `host.invoke` is main.

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { questionOf } from "../../common/views/write-requests";
import { ActionDialog } from "./action-dialog";
import { closeAction, notAllowedWordsOf, openAction } from "./action-state";
import { askDropped, kubeconfigWriteOf, MainChannel, mayWrite, sendWrite } from "./cluster-writes";

import type { Renderer } from "@freelensapp/extensions";

import type { KubeconfigAct, KubeconfigRequest } from "../../common/kubeconfig/messages";
import type { WriteOutcome } from "../../common/views/write-requests";
import type { Action, ActionPlan } from "./action-state";

const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";
const ACTS: readonly KubeconfigAct[] = ["add", "save", "remove", "open"];
const NO_ANSWER = "Freelens did not answer: look at the section Access before you try again.";

const messageTo = (act: KubeconfigAct): KubeconfigRequest => ({
  verb: "kubeconfig",
  act,
  management: "frame-cluster",
  namespace: "default",
  name: "md",
  uid: "uid-md",
});

const LINES = ["GET Secret default/md-kubeconfig", "A file on this computer"];
const writeTo = (act: KubeconfigAct) =>
  kubeconfigWriteOf(messageTo(act), { lines: LINES, entry: "md", updating: false });
const stopped = () => new AbortController().signal;

function deferred() {
  let resolve: (value: unknown) => void = () => undefined;
  const promise = new Promise<unknown>((done) => {
    resolve = done;
  });

  return { promise, resolve: (value: unknown) => act(async () => resolve(value)) };
}

beforeEach(() => {
  host.reset();
  MainChannel.createInstance({} as Renderer.LensExtension);
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  MainChannel.resetInstance();
  vi.useRealTimers();
});

describe("what is handed to main (SPEC-0022, P3)", () => {
  it("is a write whose target is the Secret, with the uid of the Cluster", () => {
    expect(writeTo("add")).toEqual({
      verb: "kubeconfig",
      target: {
        group: "",
        version: "v1",
        resource: "secrets",
        kind: "Secret",
        namespace: "default",
        name: "md-kubeconfig",
        uid: "uid-md",
      },
      message: messageTo("add"),
      lines: LINES,
      entry: "md",
      updating: false,
    });
  });

  it.each(ACTS)(
    "for %s is the message, once, with nothing of the write around it and no request to the cluster",
    async (act) => {
      host.invoke.mockResolvedValue({ state: "busy" });

      await sendWrite(writeTo(act));
      expect(host.invoke.mock.calls).toEqual([
        [
          "kubeconfig",
          { verb: "kubeconfig", act, management: "frame-cluster", namespace: "default", name: "md", uid: "uid-md" },
        ],
      ]);
      expect(host.requests).toEqual([]);
    },
  );

  it("is nothing for an act, or for another resource, that the list does not hold", () => {
    const write = writeTo("add");

    expect(() => sendWrite({ ...write, message: { ...write.message, act: "dropped" as KubeconfigAct } })).toThrow(
      "Not in ALLOWED_WRITES: kubeconfig secrets. dropped",
    );
    expect(() => sendWrite({ ...write, target: { ...write.target, resource: "configmaps" } })).toThrow(
      "Not in ALLOWED_WRITES: kubeconfig configmaps. add",
    );
    expect(host.invoke).not.toHaveBeenCalled();
  });
});

describe("what main answers (SPEC-0022, The requests, The outcomes)", () => {
  it("is told with the name of the entry, and as an Update when an entry was there", async () => {
    host.invoke.mockResolvedValue({ state: "added", entry: "md (default)", updated: true });

    await expect(
      sendWrite(kubeconfigWriteOf(messageTo("add"), { lines: LINES, entry: "md (default)", updating: true })),
    ).resolves.toEqual({ state: "told", end: "done", words: "Freelens has the kubeconfig of now for md (default)." });

    host.invoke.mockResolvedValue({ state: "no-value" });
    await expect(
      sendWrite(kubeconfigWriteOf(messageTo("add"), { lines: LINES, entry: "md", updating: true })),
    ).resolves.toEqual({
      state: "told",
      end: "kept",
      words: "The Secret md-kubeconfig holds no kubeconfig. The file of before is still there.",
    });
  });

  it.each([
    ["nothing", undefined],
    ["a state that is none", { state: "accepted" }],
    ["a field more", { state: "added", entry: "md", updated: false, value: "a part of a credential" }],
  ])("is no answer of Freelens when it is %s", async (_what, answer) => {
    host.invoke.mockResolvedValue(answer);
    await expect(sendWrite(writeTo("add"))).resolves.toEqual({ state: "told", end: "kept", words: NO_ANSWER });
  });

  it("is no answer of Freelens when main refuses the call, whose words are not passed on", async () => {
    host.invoke.mockRejectedValue(new Error("Error invoking remote method: a part of a credential"));
    await expect(sendWrite(writeTo("add"))).resolves.toEqual({ state: "told", end: "kept", words: NO_ANSWER });
  });

  it("is no answer of Freelens in a frame whose extension has no channel", async () => {
    MainChannel.resetInstance();
    await expect(sendWrite(writeTo("remove"))).resolves.toEqual({ state: "told", end: "kept", words: NO_ANSWER });
  });

  it.each(["add", "remove", "open"] as const)("is waited for 45 seconds for %s, and not less", async (act) => {
    const ended = vi.fn<(outcome: WriteOutcome) => void>();

    vi.useFakeTimers();
    host.invoke.mockReturnValue(new Promise(() => undefined));
    void sendWrite(writeTo(act)).then(ended);
    await vi.advanceTimersByTimeAsync(44_999);
    expect(ended).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(ended.mock.calls).toEqual([[{ state: "told", end: "kept", words: NO_ANSWER }]]);
  });

  it("is waited for with no limit for a save, while the window to choose the file is open", async () => {
    const ended = vi.fn<(outcome: WriteOutcome) => void>();
    const answer = deferred();

    vi.useFakeTimers();
    host.invoke.mockReturnValue(answer.promise);
    void sendWrite(writeTo("save")).then(ended);
    await vi.advanceTimersByTimeAsync(3_600_000);
    expect(ended).not.toHaveBeenCalled();
    await answer.resolve({ state: "saved", path: "/home/user/md.kubeconfig" });
    expect(ended.mock.calls).toEqual([
      [
        {
          state: "told",
          end: "done",
          words:
            "The kubeconfig of md is in /home/user/md.kubeconfig. It is an administrator credential: keep it to yourself.",
        },
      ],
    ]);
  });

  it("leaves no timer behind", async () => {
    vi.useFakeTimers();
    host.invoke.mockResolvedValue({ state: "busy" });
    await sendWrite(writeTo("add"));
    expect(vi.getTimerCount()).toBe(0);
  });
});

describe("the permission (SPEC-0022, P15)", () => {
  it.each(["add", "save"] as const)("is asked for %s as get on the one name", async (act) => {
    host.answer.mockResolvedValue({ status: 201, body: { status: { allowed: false } } });

    await expect(mayWrite(writeTo(act), stopped())).resolves.toBe("denied");
    expect(host.requests.map(({ cluster, method, url, body }) => ({ cluster, method, url, body }))).toEqual([
      {
        cluster: "frame-cluster",
        method: "POST",
        url: REVIEWS,
        body: {
          apiVersion: "authorization.k8s.io/v1",
          kind: "SelfSubjectAccessReview",
          spec: {
            resourceAttributes: {
              verb: "get",
              group: "",
              resource: "secrets",
              namespace: "default",
              name: "md-kubeconfig",
            },
          },
        },
      },
    ]);
  });

  it.each(["remove", "open"] as const)("is not asked for %s, which reads no Secret", async (act) => {
    await expect(mayWrite(writeTo(act), stopped())).resolves.toBe("allowed");
    expect(host.requests).toEqual([]);
  });

  it("says when it is missing the one Secret that it is about", () => {
    expect(notAllowedWordsOf(questionOf(writeTo("add")))).toBe(
      "Your account may not get the Secret md-kubeconfig in the namespace default.",
    );
    expect(questionOf(writeTo("add")).verb).toBe("get");
  });
});

describe("the clusters that main dropped (SPEC-0022, P8)", () => {
  it("are asked for by a question of its own", async () => {
    host.invoke.mockResolvedValue({ state: "dropped", copies: [{ name: "md", was: "entry" }] });
    await expect(askDropped()).resolves.toEqual({ state: "dropped", copies: [{ name: "md", was: "entry" }] });
    expect(host.invoke.mock.calls).toEqual([["kubeconfig", { verb: "kubeconfig", act: "dropped" }]]);
  });

  it("are not known when main refuses the question, or answers something else", async () => {
    host.invoke.mockRejectedValueOnce(new Error("No handler registered"));
    await expect(askDropped()).resolves.toBeUndefined();
    host.invoke.mockResolvedValueOnce({ state: "busy" });
    await expect(askDropped()).resolves.toBeUndefined();
  });
});

const PLAN: Omit<ActionPlan, "writes"> = {
  writesTitle: "What is read and written",
  placeTitle: "Read from",
  notUndoneTitle: "Keep in mind",
  then: ["Then."],
  others: [],
  notUndone: ["Keep."],
  confirm: "Add to Freelens",
  accepted: "accepted",
  acceptedLate: "accepted late",
};

function actionOf(kind: KubeconfigAct, over: Partial<ActionPlan> = {}): Action<undefined> {
  return {
    title: "Add the cluster md to Freelens",
    object: { kind: "Cluster", namespace: "default", name: "md", cluster: "md" },
    initial: undefined,
    plan: () => ({ ...PLAN, writes: [writeTo(kind)], ...over }),
  };
}

const dialog = () => screen.queryByRole("dialog");
const confirm = () => screen.getByTestId<HTMLButtonElement>("capi-action-confirm");
const said = () => screen.getByTestId("capi-action-state");

async function open(action: Action<undefined>) {
  host.answer.mockResolvedValue({ status: 201, body: { status: { allowed: true } } });
  render(<ActionDialog />);
  await act(async () => openAction(action, document.body));
}

// Confirms, closes the dialog when the case says so, then lets main answer.
async function answered(kind: KubeconfigAct, answer: unknown, closed: boolean) {
  const main = deferred();

  host.invoke.mockReturnValue(main.promise);
  await open(actionOf(kind));
  await act(async () => confirm().click());
  if (closed) act(() => closeAction());
  await main.resolve(answer);
}

describe("the confirmation of a kubeconfig (SPEC-0022, What the confirmation says)", () => {
  it("has the three titles of its plan, and lists what is read and what is written", async () => {
    await open(actionOf("add"));

    const text = dialog()?.textContent;

    for (const words of [
      "Read frommanagement",
      "What is read and writtenGET Secret default/md-kubeconfigA file on this computer",
      "Keep in mindKeep.",
    ]) {
      expect(text).toContain(words);
    }
    for (const words of ["Written in", "What is written", "What is not undone"]) expect(text).not.toContain(words);
  });

  it("names the management cluster as the plan of a removal does", async () => {
    await open(actionOf("remove", { placeTitle: "Management cluster" }));
    expect(dialog()?.textContent).toContain("Management clustermanagement");
    expect(dialog()?.textContent).not.toContain("Read from");
    expect(host.requests).toEqual([]);
  });

  it("is off, with the one permission that is missing, when it is denied", async () => {
    render(<ActionDialog />);
    host.answer.mockResolvedValue({ status: 201, body: { status: { allowed: false } } });
    await act(async () => openAction(actionOf("add"), document.body));
    expect(said().textContent).toBe("Your account may not get the Secret md-kubeconfig in the namespace default.");
    expect(confirm().disabled).toBe(true);
  });

  it("hands one message to main for two submits", async () => {
    host.invoke.mockReturnValue(new Promise(() => undefined));
    await open(actionOf("add"));
    await act(async () => {
      const form = dialog()?.querySelector("form") as HTMLFormElement;

      // Two submits before a render.
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
      form.dispatchEvent(new Event("submit", { bubbles: true, cancelable: true }));
    });
    await act(async () => fireEvent.submit(dialog()?.querySelector("form") as HTMLFormElement));
    expect(host.invoke).toHaveBeenCalledTimes(1);
  });
});

describe("the end of a confirmed kubeconfig (SPEC-0022, The outcomes)", () => {
  const ADDED = "The cluster md is in Freelens. Open it from its details or from the catalog.";
  const REFUSED = "The cluster did not give the Secret. Nothing was kept.";

  it.each([
    [false, "ok"],
    [true, "info"],
  ])("closes the dialog when it is done, and is told in one notification (closed before: %s)", async (closed, kind) => {
    await answered("add", { state: "added", entry: "md", updated: false }, closed);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([{ kind, message: ADDED }]);
  });

  it.each([false, true])(
    "is an error, with the dialog closed, when a file stayed (closed before: %s)",
    async (closed) => {
      await answered("remove", { state: "removed", left: "/data/md.yaml" }, closed);
      expect(dialog()).toBeNull();
      expect(host.notifications).toEqual([
        { kind: "error", message: "It could not delete /data/md.yaml, which holds a credential: delete it yourself." },
      ]);
    },
  );

  it("stays in the open dialog when nothing was kept, with the message as it came and the button on", async () => {
    await answered("add", { state: "refused", code: 403, message: "secrets is forbidden\n  - no" }, false);
    expect([said().dataset.state, said().textContent]).toEqual(["refused", `${REFUSED}secrets is forbidden\n  - no`]);
    expect(confirm().disabled).toBe(false);
    expect(host.notifications).toEqual([]);

    // It goes at the next send.
    host.invoke.mockReturnValue(new Promise(() => undefined));
    await act(async () => confirm().click());
    expect(said().dataset.state).toBe("sending");
  });

  it("is a notification of error with the title of the action when the dialog was closed before", async () => {
    await answered("add", { state: "refused", code: 403, message: "secrets is forbidden" }, true);
    expect(host.notifications).toEqual([
      { kind: "error", message: `Add the cluster md to Freelens: ${REFUSED} secrets is forbidden` },
    ]);
  });

  it("leaves the dialog as it was when the window to choose the file was closed", async () => {
    await answered("save", { state: "closed" }, false);
    expect([said().dataset.state, said().textContent, confirm().disabled]).toEqual(["ready", "", false]);
    expect(host.notifications).toEqual([]);
  });

  it("says nothing of a window that was closed after the dialog", async () => {
    await answered("save", { state: "closed" }, true);
    expect(dialog()).toBeNull();
    expect(host.notifications).toEqual([]);
  });
});
