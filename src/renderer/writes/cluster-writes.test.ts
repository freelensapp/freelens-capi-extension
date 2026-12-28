import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ALLOWED_WRITES, checkWrite, mayWrite, sendWrite } from "./cluster-writes";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type { FieldPatch } from "../../common/views/write-requests";

const PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/md-0";
const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";

const request: FieldPatch = {
  verb: "patch",
  target: {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "machinedeployments",
    kind: "MachineDeployment",
    namespace: "default",
    name: "md-0",
    uid: "uid-md-0",
  },
  guards: [],
  path: "/spec/replicas",
  label: "spec.replicas",
  from: 3,
  to: 5,
};

// The message of the API server for a test that fails, whichever it is.
const GENERIC = "the server rejected our request due to an error in our request";

function objectWith(replicas: number | undefined, uid = "uid-md-0"): StubAnswer {
  return { status: 200, body: { kind: "MachineDeployment", metadata: { name: "md-0", uid }, spec: { replicas } } };
}

function failure(status: number, message = `message of ${status}`): StubAnswer {
  return { status, body: { kind: "Status", apiVersion: "v1", metadata: {}, status: "Failure", message, code: status } };
}

const noAnswer = () => new Promise<StubAnswer>(() => undefined);

// What answers the write, or its dry run, and the read after it.
function answers(write: () => StubAnswer | Promise<StubAnswer>, read?: () => StubAnswer | Promise<StubAnswer>) {
  host.answer.mockImplementation(({ method, url }) => {
    if (method === "PATCH") return write();
    if (method === "GET" && read !== undefined) return read();
    throw new Error(`no answer for ${method} ${url}`);
  });
}

const sent = () => host.requests.map(({ method, url }) => `${method} ${url}`);

beforeEach(() => {
  host.reset();
  vi.useFakeTimers();
});

afterEach(() => {
  // A limit that a request leaves behind would end nothing, but it would be there.
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

// U1 of SPEC-0018, without the items of a list, which come with their lines of `ALLOWED_WRITES`.
describe("the request of a write", () => {
  it("is one JSON patch to the object, in the cluster of the frame", async () => {
    answers(() => objectWith(5));

    await expect(sendWrite(request)).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: PATH,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md-0" },
          { op: "test", path: "/spec/replicas", value: 3 },
          { op: "replace", path: "/spec/replicas", value: 5 },
        ],
      },
    ]);
  });

  it("adds a value that is not set, after a test with null", async () => {
    answers(() => objectWith(5));

    await sendWrite({ ...request, from: null });
    expect(host.requests.map(({ body }) => body)).toEqual([
      [
        { op: "test", path: "/metadata/uid", value: "uid-md-0" },
        { op: "test", path: "/spec/replicas", value: null },
        { op: "add", path: "/spec/replicas", value: 5 },
      ],
    ]);
  });

  it("encodes the parts of the path", async () => {
    answers(() => objectWith(5));

    await sendWrite({ ...request, target: { ...request.target, name: "a/b?c" } });
    expect(sent()).toEqual(["PATCH /apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/a%2Fb%3Fc"]);
  });

  it("goes to the cluster that the frame has when it is sent", async () => {
    host.activeCluster = { id: "another-frame", name: "another" };
    answers(() => objectWith(5));

    await sendWrite(request);
    expect(host.requests.map(({ cluster }) => cluster)).toEqual(["another-frame"]);
  });

  it("sends one request for each call", async () => {
    answers(() => objectWith(5));

    await Promise.all([sendWrite(request), sendWrite(request)]);
    expect(sent()).toEqual([`PATCH ${PATH}`, `PATCH ${PATH}`]);
  });

  it("sends nothing in a frame with no cluster, and says so", async () => {
    host.activeCluster = undefined;

    await expect(sendWrite(request)).resolves.toEqual({
      state: "unknown",
      message: "this frame has no cluster",
      read: false,
    });
    expect(sent()).toEqual([]);
  });
});

describe("the closed list", () => {
  it("holds the replicas of the workers that no topology sizes, and the two forms of the pause of a Cluster", () => {
    expect(ALLOWED_WRITES).toEqual([
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/replicas" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinesets", path: "/spec/replicas" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinepools", path: "/spec/replicas" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/paused", to: [true, null] },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "clusters",
        path: "/metadata/annotations/cluster.x-k8s.io~1paused",
        to: [null],
      },
    ]);
  });

  const { target } = request;

  it.each([
    ["another verb", { ...request, verb: "delete" } as unknown as FieldPatch],
    ["another group", { ...request, target: { ...target, group: "apps" } }],
    ["another resource", { ...request, target: { ...target, resource: "clusters" } }],
    [
      "a resource of the list with its subresource",
      { ...request, target: { ...target, resource: "machinedeployments/scale" } },
    ],
    ["another field", { ...request, path: "/spec/paused" }],
    ["a field under one of the list", { ...request, path: "/spec/replicas/0" }],
    ["a parent of a field of the list", { ...request, path: "/spec" }],
  ])("throws at once on %s, and sends nothing", (_what, off) => {
    const { signal } = new AbortController();

    expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
    expect(() => checkWrite(off, signal)).toThrow("Not in ALLOWED_WRITES");
    expect(() => mayWrite(off, signal)).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });
});

describe("the outcome of a write", () => {
  it("is gone after a 404, with no read", async () => {
    answers(() => failure(404));

    await expect(sendWrite(request)).resolves.toEqual({ state: "gone" });
    expect(sent()).toEqual([`PATCH ${PATH}`]);
  });

  it.each([400, 401, 403, 409, 415, 429])("is a refusal after a %i, with its message and no read", async (code) => {
    answers(() => failure(code));

    await expect(sendWrite(request)).resolves.toEqual({ state: "refused", code, message: `message of ${code}` });
    expect(sent()).toEqual([`PATCH ${PATH}`]);
  });

  // What the read after the write finds: the table of "The modules".
  const reads = {
    noObject: () => failure(404),
    anotherUid: () => objectWith(3, "uid-of-another"),
    theNewValue: () => objectWith(5),
    anotherValue: () => objectWith(4),
    noValue: () => objectWith(undefined),
    theOldValue: () => objectWith(3),
    refused: () => failure(403),
    failed: () => failure(500),
    noObjectInIt: () => ({ status: 200, body: "" }),
    lost: () => Promise.reject(new TypeError("Failed to fetch")),
  };

  it.each([
    ["no object", reads.noObject, { state: "gone" }],
    ["another uid", reads.anotherUid, { state: "gone" }],
    ["the new value", reads.theNewValue, { state: "accepted", late: true }],
    ["another value", reads.anotherValue, { state: "changed", now: 4 }],
    ["no value", reads.noValue, { state: "changed", now: null }],
    ["the old value", reads.theOldValue, { state: "refused", code: 422, message: GENERIC }],
    ["a refusal of the read", reads.refused, { state: "refused", code: 422, message: GENERIC }],
    ["a failure of the read", reads.failed, { state: "refused", code: 422, message: GENERIC }],
    ["an empty answer", reads.noObjectInIt, { state: "refused", code: 422, message: GENERIC }],
    ["no answer", reads.lost, { state: "refused", code: 422, message: GENERIC }],
  ])("after a 422, when the read finds %s", async (_what, read, outcome) => {
    answers(() => failure(422, GENERIC), read);

    await expect(sendWrite(request)).resolves.toEqual(outcome);
    expect(sent()).toEqual([`PATCH ${PATH}`, `GET ${PATH}`]);
  });

  const lostWrites = [
    ["a 500", () => failure(500), "message of 500"],
    ["a 503", () => failure(503), "message of 503"],
    ["a 504", () => failure(504), "message of 504"],
    [
      "a 200 that does not parse",
      () => ({ status: 200, body: '{"kind":"Mach' }),
      "Response with status 200 is not valid JSON",
    ],
    ["an empty 200", () => ({ status: 200, body: "" }), "the answer does not hold the object"],
    ["a lost connection", () => Promise.reject(new TypeError("Failed to fetch")), "Failed to fetch"],
    ["no answer in 30 seconds", noAnswer, "no answer in 30 seconds"],
  ] as const;

  describe.each(lostWrites)("after %s", (_after, write, message) => {
    it.each([
      ["no object", reads.noObject, { state: "gone" }],
      ["another uid", reads.anotherUid, { state: "gone" }],
      ["the new value", reads.theNewValue, { state: "accepted", late: true }],
      ["another value", reads.anotherValue, { state: "changed", now: 4 }],
      ["no value", reads.noValue, { state: "changed", now: null }],
      ["the old value", reads.theOldValue, { state: "unknown", message, read: true }],
      ["a refusal of the read", reads.refused, { state: "unknown", message, read: false }],
      ["a failure of the read", reads.failed, { state: "unknown", message, read: false }],
      ["an empty answer", reads.noObjectInIt, { state: "unknown", message, read: false }],
      ["no answer", reads.lost, { state: "unknown", message, read: false }],
    ])("when the read finds %s", async (_what, read, outcome) => {
      answers(write, read);

      const written = sendWrite(request);

      await vi.advanceTimersByTimeAsync(30_000);
      await expect(written).resolves.toEqual(outcome);
      expect(sent()).toEqual([`PATCH ${PATH}`, `GET ${PATH}`]);
    });
  });

  it("takes a value that is still not set for the one of before", async () => {
    answers(() => failure(422, GENERIC), reads.noValue);

    await expect(sendWrite({ ...request, from: null })).resolves.toEqual({
      state: "refused",
      code: 422,
      message: GENERIC,
    });
  });

  it("waits 30 seconds for the answer, and not less", async () => {
    answers(noAnswer, reads.theOldValue);

    const written = sendWrite(request);

    await vi.advanceTimersByTimeAsync(29_999);
    expect(sent()).toEqual([`PATCH ${PATH}`]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent()).toEqual([`PATCH ${PATH}`, `GET ${PATH}`]);
    await written;
  });

  it("ends when the read has no answer either", async () => {
    answers(() => failure(500), noAnswer);

    const written = sendWrite(request);

    await vi.advanceTimersByTimeAsync(30_000);
    await expect(written).resolves.toEqual({ state: "unknown", message: "message of 500", read: false });
  });
});

describe("the dry run", () => {
  const check = (signal = new AbortController().signal) => checkWrite(request, signal);

  it("sends the test of the uid and an add, with dryRun=All", async () => {
    answers(() => objectWith(5));

    await expect(check()).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: `${PATH}?dryRun=All`,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md-0" },
          { op: "add", path: "/spec/replicas", value: 5 },
        ],
      },
    ]);
  });

  it.each([400, 403, 404, 409, 422, 429])("gives the code and the message of a %i, and reads nothing", async (code) => {
    answers(() => failure(code));

    await expect(check()).resolves.toEqual({ state: "refused", code, message: `message of ${code}` });
    expect(sent()).toEqual([`PATCH ${PATH}?dryRun=All`]);
  });

  it.each([
    ["a 500", () => failure(500), "message of 500"],
    ["a 200 that does not parse", () => ({ status: 200, body: "{" }), "Response with status 200 is not valid JSON"],
    ["no answer in 5 seconds", noAnswer, "no answer in 5 seconds"],
  ])("does not know after %s, and reads nothing", async (_after, write, message) => {
    answers(write);

    const checked = check();

    await vi.advanceTimersByTimeAsync(5_000);
    await expect(checked).resolves.toEqual({ state: "unknown", message, read: false });
    expect(sent()).toEqual([`PATCH ${PATH}?dryRun=All`]);
  });

  it("ends when it is stopped", async () => {
    answers(noAnswer);

    const stop = new AbortController();
    const checked = check(stop.signal);

    stop.abort();
    await expect(checked).resolves.toEqual({ state: "unknown", message: "stopped", read: false });
  });

  it("sends nothing when it was stopped before", async () => {
    await expect(check(AbortSignal.abort())).resolves.toEqual({ state: "unknown", message: "stopped", read: false });
    expect(sent()).toEqual([]);
  });
});

describe("the question about the permission", () => {
  const ask = (signal = new AbortController().signal) => mayWrite(request, signal);
  const review = (status: unknown) => host.answer.mockReturnValue({ status: 201, body: { status } });

  it("asks for the verb on the resource, in the namespace and on the name", async () => {
    review({ allowed: true });

    await expect(ask()).resolves.toBe("allowed");
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "POST",
        url: REVIEWS,
        headers: { "content-type": "application/json" },
        body: {
          apiVersion: "authorization.k8s.io/v1",
          kind: "SelfSubjectAccessReview",
          spec: {
            resourceAttributes: {
              verb: "patch",
              group: "cluster.x-k8s.io",
              resource: "machinedeployments",
              namespace: "default",
              name: "md-0",
            },
          },
        },
      },
    ]);
  });

  it.each([
    ["a denial", { allowed: false }, "denied"],
    ["a denial with its reason", { allowed: false, denied: true, reason: "no" }, "denied"],
    ["an answer that does not say", {}, "not-known"],
    ["an answer with no status", undefined, "not-known"],
  ])("takes %s, status %j, as %s", async (_what, status, permission) => {
    review(status);

    await expect(ask()).resolves.toBe(permission);
    expect(sent()).toEqual([`POST ${REVIEWS}`]);
  });

  it.each([403, 500])("does not know when the question is answered %i", async (code) => {
    host.answer.mockReturnValue(failure(code));

    await expect(ask()).resolves.toBe("not-known");
    expect(sent()).toEqual([`POST ${REVIEWS}`]);
  });

  it("does not know after 5 seconds, and waits as long", async () => {
    const settled = vi.fn();

    host.answer.mockImplementation(noAnswer);
    void ask().then(settled);
    await vi.advanceTimersByTimeAsync(4_999);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(settled).toHaveBeenCalledExactlyOnceWith("not-known");
    expect(sent()).toEqual([`POST ${REVIEWS}`]);
  });

  it("ends when it is stopped, and sends nothing when it was stopped before", async () => {
    const stop = new AbortController();

    host.answer.mockImplementation(noAnswer);

    const asked = ask(stop.signal);

    stop.abort();
    await expect(asked).resolves.toBe("not-known");
    await expect(ask(stop.signal)).resolves.toBe("not-known");
    expect(sent()).toEqual([`POST ${REVIEWS}`]);
  });
});

// U1 of SPEC-0019: the two forms of the pause of a Cluster, in one request.
describe("the pause of a Cluster (SPEC-0019, P1)", () => {
  const FIELD = "/spec/paused";
  const ANNOTATION = "/metadata/annotations/cluster.x-k8s.io~1paused";
  const CLUSTER = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md";
  const field = { path: FIELD, label: "spec.paused", from: true, to: null };
  const annotation = { path: ANNOTATION, label: "the annotation", from: "true", to: null };
  const base = {
    verb: "patch",
    target: { ...request.target, resource: "clusters", kind: "Cluster", name: "md", uid: "uid-md" },
    guards: [],
  } as const;
  const pause: FieldPatch = { ...base, ...field, from: null, to: true };
  const both: FieldPatch = { ...base, ...field, also: [annotation] };
  const fieldAlone: FieldPatch = { ...base, ...field, guards: [{ path: ANNOTATION, value: null }] };
  const annotationAlone: FieldPatch = { ...base, ...annotation, guards: [{ path: FIELD, value: null }] };

  // The Cluster that the read finds: `undefined` for a form that is not there.
  const cluster = (paused?: boolean, annotated?: string) => (): StubAnswer => ({
    status: 200,
    body: {
      kind: "Cluster",
      metadata: {
        name: "md",
        uid: "uid-md",
        annotations: { other: "x", ...(annotated === undefined ? {} : { "cluster.x-k8s.io/paused": annotated }) },
      },
      spec: { ...(paused === undefined ? {} : { paused }) },
    },
  });

  it("sends the two forms in one PATCH", async () => {
    answers(cluster());

    await expect(sendWrite(both)).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests.map(({ method, url, body }) => [method, url, body])).toEqual([
      [
        "PATCH",
        CLUSTER,
        [
          { op: "test", path: "/metadata/uid", value: "uid-md" },
          { op: "test", path: FIELD, value: true },
          { op: "test", path: ANNOTATION, value: "true" },
          { op: "remove", path: FIELD },
          { op: "remove", path: ANNOTATION },
        ],
      ],
    ]);
  });

  it.each<[string, FieldPatch]>([
    ["sets the annotation", { ...base, ...annotation, from: null, to: "true" }],
    ["sets the annotation beside the field", { ...both, also: [{ ...annotation, from: null, to: "true" }] }],
    ["writes false in the field", { ...pause, from: true, to: false }],
    ["changes another field beside it", { ...both, also: [{ ...annotation, path: "/spec/topology" }] }],
    ["pauses another kind", { ...pause, target: { ...pause.target, resource: "machinedeployments" } }],
  ])("throws on a request that %s, and sends nothing", (_what, off) => {
    expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
    expect(() => mayWrite(off, new AbortController().signal)).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });

  const DONE = { state: "accepted", late: true };
  const REFUSED = { state: "refused", code: 422, message: GENERIC };

  it.each<[string, FieldPatch, () => StubAnswer, unknown]>([
    ["both: both done", both, cluster(), DONE],
    ["both: a field that is there with false counts as taken away", both, cluster(false), DONE],
    ["both: both as before", both, cluster(true, "true"), REFUSED],
    ["both: the field alone done", both, cluster(undefined, "true"), { state: "changed", now: null }],
    ["both: the annotation alone done", both, cluster(true), { state: "changed", now: true }],
    ["both: the annotation with another value", both, cluster(true, "false"), { state: "changed", now: true }],
    ["the field: done", fieldAlone, cluster(), DONE],
    ["the field: as before", fieldAlone, cluster(true), REFUSED],
    ["the field: the annotation is there now", fieldAlone, cluster(true, ""), { state: "changed", now: true }],
    [
      "the field: done, but the annotation is there now",
      fieldAlone,
      cluster(undefined, ""),
      { state: "changed", now: null },
    ],
    ["the annotation: done", annotationAlone, cluster(), DONE],
    ["the annotation: as before", annotationAlone, cluster(undefined, "true"), REFUSED],
    [
      "the annotation: the field is there now",
      annotationAlone,
      cluster(true, "true"),
      { state: "changed", now: "true" },
    ],
    [
      "the annotation: the field is there now with false, which the test with null refuses",
      annotationAlone,
      cluster(false, "true"),
      { state: "changed", now: "true" },
    ],
    ["the pause: done", pause, cluster(true), DONE],
    ["the pause: as before", pause, cluster(), REFUSED],
    ["the pause: a false that was not there", pause, cluster(false), { state: "changed", now: false }],
  ])("after a 422, %s", async (_what, patch, read, outcome) => {
    answers(() => failure(422, GENERIC), read);

    await expect(sendWrite(patch)).resolves.toEqual(outcome);
    expect(sent()).toEqual([`PATCH ${CLUSTER}`, `GET ${CLUSTER}`]);
  });

  it("does not know after a lost answer while both are as before", async () => {
    answers(() => failure(504), cluster(true, "true"));

    await expect(sendWrite(both)).resolves.toEqual({ state: "unknown", message: "message of 504", read: true });
  });
});
