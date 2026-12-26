import { autorun, configure, observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host as stubHost } from "../../../test/freelens-extensions";
import { CONTROL_PLANE_TEMPLATE_WORDS } from "../../common/views/words";
import { KubeadmControlPlaneTemplate } from "../api/kubeadm-control-plane/kubeadm-control-plane-template-v1beta2";
import { ControlPlaneTemplateRead, HOST_CONTROL_PLANE_TEMPLATES } from "./control-plane-template-read";

import type { ControlPlaneTemplateHost, ControlPlaneTemplateState } from "./control-plane-template-read";

// The read of one KubeadmControlPlaneTemplate for its details (SPEC-0011, P13, P15, "Safety"; "Tests", "Unit", the cases
// of the reads): one `get` of its name in its namespace, no list and no watch of its kind, once for each object of the
// read, and what each answer says. No case prints the object that the `get` returns.

const NAMESPACE = "a-namespace";
const NAME = "a-template";
const NOW = Date.UTC(2026, 0, 1, 12);
const TEMPLATE = { kind: "KubeadmControlPlaneTemplate" } as unknown as KubeadmControlPlaneTemplate;

type Get = NonNullable<ReturnType<ControlPlaneTemplateHost["findApi"]>>["get"];

// The host of a case: the API of the kind with every read that the host gives it, there from the start or not.
function hostWith(get: Get, { registered = true } = {}) {
  const api = { get: vi.fn(get), list: vi.fn(), watch: vi.fn() };
  const found = observable.box<typeof api | undefined>(registered ? api : undefined, { deep: false });

  return {
    api,
    register: () => runInAction(() => found.set(api)),
    host: { findApi: () => found.get() } satisfies ControlPlaneTemplateHost,
  };
}

const settle = async () => {
  for (let turn = 0; turn < 10; turn++) await Promise.resolve();
};

// What a read says once its `get` was answered so.
async function stateAfter(get: Get): Promise<ControlPlaneTemplateState> {
  const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, hostWith(get).host);

  read.start();
  await settle();
  return read.state;
}

const rejecting =
  (error: unknown): Get =>
  () =>
    Promise.reject(error);

// The error that the client of the host makes of an answer that is neither a success nor a refused GET, which is no
// `Error`, with the code of the answer in a getter (freelens:packages/utility-features/json-api/src/json-api.ts:227-265).
class ParsedError {
  readonly #code: number;
  readonly #message: string;

  constructor(code: number, message: string) {
    this.#code = code;
    this.#message = message;
  }

  get code() {
    return this.#code;
  }

  toString() {
    return this.#message;
  }
}

beforeEach(() => {
  stubHost.reset();
  vi.useFakeTimers({ toFake: ["Date", "setTimeout", "setInterval"], now: NOW });
});

afterEach(() => {
  vi.useRealTimers();
});

describe("the read of one KubeadmControlPlaneTemplate (SPEC-0011, P13, P15)", () => {
  it("sends one get of its name in its namespace, once started, and nothing else: no list, no watch, and no second get with time", async () => {
    const { api, host } = hostWith(async () => TEMPLATE);
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

    await settle();
    expect(api.get).not.toHaveBeenCalled();
    expect(read.state).toEqual({ state: "pending" });

    read.start();
    expect(read.state).toEqual({ state: "pending" });
    await settle();
    await vi.advanceTimersByTimeAsync(3_600_000);

    expect(api.get.mock.calls).toEqual([[{ name: NAME, namespace: NAMESPACE }]]);
    expect(api.list).not.toHaveBeenCalled();
    expect(api.watch).not.toHaveBeenCalled();
  });

  it("gives the template with the time of the answer, not that of the request, and tells who follows it", async () => {
    let answer: (template: KubeadmControlPlaneTemplate) => void = () => undefined;
    const { host } = hostWith(
      () =>
        new Promise((resolve) => {
          answer = resolve;
        }),
    );
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);
    const states: string[] = [];
    const stop = autorun(() => states.push(read.state.state));

    read.start();
    vi.setSystemTime(NOW + 5_000);
    answer(TEMPLATE);
    await settle();
    stop();

    const { state } = read;

    expect(states).toEqual(["pending", "read"]);
    expect(state.state === "read" && state.at).toBe(NOW + 5_000);
    // The same object, compared by identity.
    expect(state.state === "read" && state.object === TEMPLATE).toBe(true);
  });

  it("writes its state in an action, as the host asks of every write", async () => {
    const warn = vi.spyOn(console, "warn").mockImplementation(() => undefined);

    configure({ enforceActions: "always" });
    try {
      const { host } = hostWith(async () => TEMPLATE);
      const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

      read.start();
      await settle();
      expect(read.state.state).toBe("read");
      expect(warn).not.toHaveBeenCalled();
    } finally {
      configure({ enforceActions: "observed" });
      warn.mockRestore();
    }
  });

  it("waits for the API of the kind that the host registers late, and then sends its one get", async () => {
    const { api, host, register } = hostWith(async () => TEMPLATE, { registered: false });
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

    read.start();
    await settle();
    expect(read.state).toEqual({ state: "pending" });

    register();
    await settle();
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(read.state.state).toBe("read");
  });

  it("sends nothing when the details closed before the API was there", async () => {
    const { api, host, register } = hostWith(async () => TEMPLATE, { registered: false });
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);
    const stop = read.start();

    stop();
    register();
    await settle();
    expect(api.get).not.toHaveBeenCalled();
    expect(read.state).toEqual({ state: "pending" });
  });

  it("waits again at a start after the end of the wait before it, as an effect that runs twice makes, and sends one get", async () => {
    const { api, host, register } = hostWith(async () => TEMPLATE, { registered: false });
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

    read.start()();
    read.start();
    read.start();
    register();
    await settle();
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(read.state.state).toBe("read");
  });

  it("sends nothing more at a second start, before the answer or after it", async () => {
    const { api, host } = hostWith(async () => TEMPLATE);
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

    read.start();
    read.start();
    await settle();
    read.start()();
    await settle();
    expect(api.get).toHaveBeenCalledTimes(1);
  });

  it("reads the template again for another object of the read, as details that open again make", async () => {
    const { api, host } = hostWith(async () => TEMPLATE);

    for (const times of [1, 2]) {
      const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

      read.start()();
      await settle();
      expect(api.get).toHaveBeenCalledTimes(times);
    }
  });

  it.each<[string, unknown]>([
    ["the parsed error of the host", new ParsedError(404, "not found")],
    ["a Status", { kind: "Status", code: 404, message: "not found" }],
    ["the cause of an error", new Error("Failed", { cause: { kind: "Status", code: 404 } })],
  ])("says that the template is not found for a 404 in %s, and never as a failure (P7)", async (_name, error) => {
    expect(await stateAfter(rejecting(error))).toEqual({ state: "not-found" });
  });

  it("says refused for a 403, with the message of the answer", async () => {
    const message = 'kubeadmcontrolplanetemplates "a-template" is forbidden: User "reader" cannot get resource';

    expect(await stateAfter(rejecting({ kind: "Status", code: 403, message }))).toEqual({
      state: "refused",
      failure: { refused: true, message },
    });
  });

  it.each<[string, unknown, string]>([
    ["a 500", new ParsedError(500, "etcdserver: request timed out"), "etcdserver: request timed out"],
    ["a request that did not leave", new TypeError("Failed to fetch"), "Failed to fetch"],
    ["a rejection that is no error", "unreachable", "unreachable"],
    // The brackets of an address quote no object.
    ["a dial", new ParsedError(503, "dial tcp [::1]:6443: refused"), "dial tcp [::1]:6443: refused"],
  ])("says that the read failed for %s, with its text", async (_name, error, message) => {
    expect(await stateAfter(rejecting(error))).toEqual({ state: "failed", failure: { refused: false, message } });
  });

  it("says that the read failed when the call itself throws, with no error of mobx in the console", async () => {
    const error = vi.spyOn(console, "error").mockImplementation(() => undefined);
    const state = await stateAfter(() => {
      throw new Error("no such client");
    });

    expect(state).toEqual({ state: "failed", failure: { refused: false, message: "no such client" } });
    expect(error).not.toHaveBeenCalled();
    error.mockRestore();
  });

  it("says that the answer holds no object for a null, which is no 404", async () => {
    expect(await stateAfter(async () => null)).toEqual({
      state: "failed",
      failure: { refused: false, message: CONTROL_PLANE_TEMPLATE_WORDS.noObject },
    });
  });

  // The host quotes the answer, the kubeadm configuration among it, in the error of a GET of one object that is answered
  // with a list (freelens:packages/utility-features/kube-api/src/kube-api.ts:778-780).
  it("keeps no value of the kubeadm configuration that an error of the host quotes, and writes none of it to the console (P4, Safety)", async () => {
    const consoles = (["log", "info", "warn", "error", "debug"] as const).map((method) =>
      vi.spyOn(console, method).mockImplementation(() => undefined),
    );
    const configuration = { files: [{ content: "MARKED-CONTENT" }], users: [{ passwd: "MARKED-HASH" }] };
    const answer = [{ spec: { template: { spec: { kubeadmConfigSpec: configuration } } } }];

    for (const quoted of [answer, answer[0]]) {
      const state = await stateAfter(
        rejecting(new Error(`GET single request to /apis/x returned an array: ${JSON.stringify(quoted)}`)),
      );

      expect(JSON.stringify(state)).not.toContain("MARKED");
      expect(state).toEqual({
        state: "failed",
        failure: { refused: false, message: "GET single request to /apis/x returned an array: ..." },
      });
    }
    for (const spy of consoles) {
      expect(spy).not.toHaveBeenCalled();
      spy.mockRestore();
    }
  });

  it("keeps an answer that arrives after the details closed in its own object, and sends nothing for it", async () => {
    const { api, host } = hostWith(async () => TEMPLATE);
    const read = new ControlPlaneTemplateRead(NAMESPACE, NAME, host);

    read.start()();
    await settle();
    expect(read.state.state).toBe("read");
    expect(new ControlPlaneTemplateRead(NAMESPACE, NAME, host).state).toEqual({ state: "pending" });
    expect(api.get).toHaveBeenCalledTimes(1);
  });
});

describe("the API of the kind that the read takes from the host", () => {
  const { apiBase, kind } = KubeadmControlPlaneTemplate;
  const api = (group: string, version: string, ofKind = kind) => ({
    kind: ofKind,
    apiBase: `/apis/${group}/${version}/${ofKind.toLowerCase()}s`,
    apiVersionWithGroup: `${group}/${version}`,
  });
  const GROUP = "controlplane.cluster.x-k8s.io";

  it("is that of the kind at v1beta2, and none of another version, group or kind", () => {
    for (const other of [
      api(GROUP, "v1beta1"),
      api("controlplane.example.com", "v1beta2"),
      api(GROUP, "v1beta2", "KubeadmControlPlane"),
    ]) {
      stubHost.registerApi(other as never);
    }
    expect(HOST_CONTROL_PLANE_TEMPLATES.findApi()).toBeUndefined();

    stubHost.registerApi(api(GROUP, "v1beta2") as never);
    expect(HOST_CONTROL_PLANE_TEMPLATES.findApi()).toMatchObject({ apiBase });
  });
});
