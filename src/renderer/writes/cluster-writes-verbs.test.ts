// The verbs that no line of `ALLOWED_WRITES` has yet: a deletion, a mark, a create, and a field that is checked alone
// (SPEC-0021, U1; SPEC-0024, U3; SPEC-0025, "The requests"; SPEC-0026, U1). The list of the build stays as it is: these
// cases put lines of their own in it, and take them out.

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { ALLOWED_WRITES, checkWrite, lookFor, mayDo, mayWrite, sendWrite } from "./cluster-writes";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type {
  AccessQuestion,
  AnnotationPatch,
  CheckRequest,
  DeleteRequest,
  FieldPatch,
  ObjectCreate,
  WriteRequest,
} from "../../common/views/write-requests";
import type { AllowedWrite } from "./cluster-writes";

const GROUP = "cluster.x-k8s.io";
const MARK = "cluster.x-k8s.io/delete-machine";
const LINES: readonly AllowedWrite[] = [
  { verb: "delete", group: GROUP, resource: "machines" },
  { verb: "annotate", group: GROUP, resource: "machines", key: MARK },
  { verb: "create", group: GROUP, resource: "clusters" },
  { verb: "patch", group: GROUP, resource: "clusters", path: "/spec/example", checkOnly: true },
];

const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";
const MACHINE = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machines/md-0-x7k2p";
const CLUSTERS = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters";
const DEMO = `${CLUSTERS}/demo`;

const machine = {
  group: GROUP,
  version: "v1beta2",
  resource: "machines",
  kind: "Machine",
  namespace: "default",
  name: "md-0-x7k2p",
  uid: "uid-machine",
};
const deletion: DeleteRequest = { verb: "delete", target: machine };
const marked: AnnotationPatch = { verb: "annotate", target: machine, key: MARK, from: null, to: "", bare: false };
const markedBare: AnnotationPatch = { ...marked, bare: true };
const unmarked: AnnotationPatch = { ...marked, from: "yes", to: null };
const creation: ObjectCreate = {
  verb: "create",
  target: {
    group: GROUP,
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
    spec: { topology: { version: "v1.36.1", variables: [{ name: "tier", value: "small" }] } },
  },
};
const checkedAlone: FieldPatch = {
  verb: "patch",
  target: { ...creation.target, uid: "uid-demo" },
  guards: [],
  path: "/spec/example",
  label: "spec.example",
  from: null,
  to: true,
};

const GENERIC = "the server rejected our request due to an error in our request";
const NOT_IN_IT = "the answer does not hold the object";

function machineWith(metadata: Record<string, unknown> = {}): StubAnswer {
  return { status: 200, body: { kind: "Machine", metadata: { name: machine.name, uid: machine.uid, ...metadata } } };
}

const machineMarked = (value: string, more: Record<string, string> = {}) =>
  machineWith({ annotations: { ...more, [MARK]: value } });

// What the project gives back: the defaults that it adds, and a uid.
function clusterWith(spec: Record<string, unknown> = {}, headers?: Record<string, string>): StubAnswer {
  const topology = {
    ...(creation.body.spec.topology as object),
    variables: [
      { name: "tier", value: "small" },
      { name: "maxPods", value: 110 },
    ],
  };

  return {
    status: 201,
    body: {
      ...creation.body,
      metadata: { ...creation.body.metadata, uid: "uid-of-no-object", generation: 1 },
      spec: { topology, ...spec },
    },
    ...(headers === undefined ? {} : { headers }),
  };
}

const answered = (spec: Record<string, unknown> = {}) => ({
  spec: (clusterWith(spec).body as { spec: unknown }).spec,
});

function failure(status: number, message = `message of ${status}`, causes?: readonly unknown[]): StubAnswer {
  return {
    status,
    body: {
      kind: "Status",
      apiVersion: "v1",
      metadata: {},
      status: "Failure",
      message,
      code: status,
      ...(causes === undefined ? {} : { details: { causes } }),
    },
  };
}

const lost = () => Promise.reject(new TypeError("Failed to fetch"));
const noAnswer = () => new Promise<StubAnswer>(() => undefined);

type Answering = () => StubAnswer | Promise<StubAnswer>;

// What answers the write, or its dry run, and the read after it.
function answers(write: Answering, read?: Answering) {
  host.answer.mockImplementation(({ method, url }) => {
    if (method !== "GET") return write();
    if (read !== undefined) return read();
    throw new Error(`no answer for ${method} ${url}`);
  });
}

const sent = () => host.requests.map(({ method, url }) => `${method} ${url}`);
const signal = () => new AbortController().signal;

const listed = ALLOWED_WRITES.length;

beforeEach(() => {
  host.reset();
  vi.useFakeTimers();
  (ALLOWED_WRITES as AllowedWrite[]).push(...LINES);
});

afterEach(() => {
  (ALLOWED_WRITES as AllowedWrite[]).splice(listed);
  expect(ALLOWED_WRITES).toHaveLength(listed);
  // A limit that a request leaves behind would end nothing, but it would be there.
  expect(vi.getTimerCount()).toBe(0);
  vi.useRealTimers();
});

// What ends a write without saying whether it was done, with the words of it.
const lostWrites: readonly (readonly [string, Answering, string])[] = [
  ["a 500", () => failure(500), "message of 500"],
  ["a 503", () => failure(503), "message of 503"],
  ["a 504", () => failure(504), "message of 504"],
  ["a lost connection", lost, "Failed to fetch"],
  ["no answer in 30 seconds", noAnswer, "no answer in 30 seconds"],
];

// A read that gives no object, whatever the write was.
const failedReads: readonly (readonly [string, Answering])[] = [
  ["a refusal of the read", () => failure(403)],
  ["a failure of the read", () => failure(500)],
  ["an empty answer", () => ({ status: 200, body: "" })],
  ["no answer", lost],
];

describe("a deletion (SPEC-0021, SPEC-0026)", () => {
  it("is one DELETE with its options in the body, and no query", async () => {
    answers(() => machineWith({ deletionTimestamp: "2026-12-28T10:00:00Z" }));

    await expect(sendWrite(deletion)).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "DELETE",
        url: MACHINE,
        headers: { "content-type": "application/json" },
        body: {
          kind: "DeleteOptions",
          apiVersion: "v1",
          propagationPolicy: "Background",
          preconditions: { uid: "uid-machine" },
        },
      },
    ]);
  });

  it("is accepted with a Status of success, of an object that had no finalizer", async () => {
    answers(() => ({ status: 200, body: { kind: "Status", apiVersion: "v1", metadata: {}, status: "Success" } }));

    await expect(sendWrite(deletion)).resolves.toEqual({ state: "accepted", late: false });
    expect(sent()).toEqual([`DELETE ${MACHINE}`]);
  });

  it("is gone after a 404, with no read", async () => {
    answers(() => failure(404));

    await expect(sendWrite(deletion)).resolves.toEqual({ state: "gone" });
    expect(sent()).toEqual([`DELETE ${MACHINE}`]);
  });

  it.each([400, 401, 403, 429])("is a refusal after a %i, with its message and no read", async (code) => {
    answers(() => failure(code));

    await expect(sendWrite(deletion)).resolves.toEqual({ state: "refused", code, message: `message of ${code}` });
    expect(sent()).toEqual([`DELETE ${MACHINE}`]);
  });

  const noObject: Answering = () => failure(404);
  const anotherUid: Answering = () => machineWith({ uid: "uid-of-another" });
  const going: Answering = () => machineWith({ deletionTimestamp: "2026-12-28T10:00:00Z" });
  const asItWas: Answering = () => machineWith();
  const late = { state: "accepted", late: true };

  it.each([
    [409, "no object", noObject, { state: "gone" }],
    [409, "another uid", anotherUid, { state: "gone" }],
    [409, "a deletion time", going, late],
    [409, "the object as it was", asItWas, { state: "refused", code: 409, message: "message of 409" }],
    [422, "no object", noObject, late],
    [422, "another uid", anotherUid, late],
    [422, "a deletion time", going, late],
    [422, "the object as it was", asItWas, { state: "refused", code: 422, message: "message of 422" }],
  ])("after a %i, when the read finds %s", async (code, _what, read, outcome) => {
    answers(() => failure(code), read);

    await expect(sendWrite(deletion)).resolves.toEqual(outcome);
    expect(sent()).toEqual([`DELETE ${MACHINE}`, `GET ${MACHINE}`]);
  });

  it.each([409, 422].flatMap((code) => failedReads.map(([what, read]) => [code, what, read] as const)))(
    "is a refusal after a %i, when the read finds %s",
    async (code, _what, read) => {
      answers(() => failure(code), read);

      await expect(sendWrite(deletion)).resolves.toEqual({ state: "refused", code, message: `message of ${code}` });
      expect(sent()).toEqual([`DELETE ${MACHINE}`, `GET ${MACHINE}`]);
    },
  );

  describe.each([
    ...lostWrites,
    ["a 200 that does not parse", () => ({ status: 200, body: "{" }), "Response with status 200 is not valid JSON"],
    ["an empty 200", () => ({ status: 200, body: "" }), NOT_IN_IT],
    ["the Status of a failure under a 200", () => ({ ...failure(500), status: 200 }), NOT_IN_IT],
    ["another object under a 200", anotherUid, NOT_IN_IT],
  ] as const)("after %s", (_after, write, message) => {
    it.each([
      ["no object", noObject, late],
      ["another uid", anotherUid, late],
      ["a deletion time", going, late],
      ["the object as it was", asItWas, { state: "unknown", message, read: true }],
      ...failedReads.map(([what, read]) => [what, read, { state: "unknown", message, read: false }] as const),
    ] as const)("when the read finds %s", async (_what, read, outcome) => {
      answers(write, read);

      const written = sendWrite(deletion);

      await vi.advanceTimersByTimeAsync(30_000);
      await expect(written).resolves.toEqual(outcome);
      expect(sent()).toEqual([`DELETE ${MACHINE}`, `GET ${MACHINE}`]);
    });
  });

  it("is sent once for each call", async () => {
    answers(() => machineWith());

    await Promise.all([sendWrite(deletion), sendWrite(deletion)]);
    expect(sent()).toEqual([`DELETE ${MACHINE}`, `DELETE ${MACHINE}`]);
  });
});

describe("a mark (SPEC-0021)", () => {
  const PATH = "/metadata/annotations/cluster.x-k8s.io~1delete-machine";
  const uid = { op: "test", path: "/metadata/uid", value: "uid-machine" };

  it.each([
    ["set", marked, [uid, { op: "test", path: PATH, value: null }, { op: "add", path: PATH, value: "" }]],
    [
      "set on an object with no annotations",
      markedBare,
      [
        uid,
        { op: "test", path: "/metadata/annotations", value: null },
        { op: "add", path: "/metadata/annotations", value: { [MARK]: "" } },
      ],
    ],
    ["taken off", unmarked, [uid, { op: "test", path: PATH, value: "yes" }, { op: "remove", path: PATH }]],
  ])("is one JSON patch when it is %s", async (_what, request, body) => {
    answers(() => machineWith());

    await expect(sendWrite(request)).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: MACHINE,
        headers: { "content-type": "application/json-patch+json" },
        body,
      },
    ]);
  });

  it("is gone after a 404, with no read", async () => {
    answers(() => failure(404));

    await expect(sendWrite(marked)).resolves.toEqual({ state: "gone" });
    expect(sent()).toEqual([`PATCH ${MACHINE}`]);
  });

  it.each([400, 403, 409])("is a refusal after a %i, with its message and no read", async (code) => {
    answers(() => failure(code));

    await expect(sendWrite(marked)).resolves.toEqual({ state: "refused", code, message: `message of ${code}` });
    expect(sent()).toEqual([`PATCH ${MACHINE}`]);
  });

  const late = { state: "accepted", late: true } as const;
  // `none`: the outcome of the last row of the table, which the answer decides.
  const rows: readonly (readonly [string, AnnotationPatch, Answering, object | "moved" | "none"])[] = [
    ["no object", marked, () => failure(404), { state: "gone" }],
    ["another uid", marked, () => machineWith({ uid: "uid-of-another" }), { state: "gone" }],
    ["the mark to be set", marked, () => machineMarked(""), late],
    ["the mark to be set, with another value", marked, () => machineMarked("theirs"), late],
    ["the mark to be set, on an object that had no annotations", markedBare, () => machineMarked(""), late],
    ["no mark, to be taken off", unmarked, () => machineWith({ annotations: { other: "1" } }), late],
    ["no annotations, with a mark to be taken off", unmarked, () => machineWith(), late],
    ["another value, to be taken off", unmarked, () => machineMarked("theirs"), { state: "changed", now: "theirs" }],
    ["annotations that came as a whole", markedBare, () => machineWith({ annotations: { other: "1" } }), "moved"],
    ["annotations that went as a whole", marked, () => machineWith(), "moved"],
    ["the mark still not set", marked, () => machineWith({ annotations: { other: "1" } }), "none"],
    ["still no annotations", markedBare, () => machineWith(), "none"],
    ["the value of before, to be taken off", unmarked, () => machineMarked("yes"), "none"],
  ];

  it.each(rows)("after a 422, when the read finds %s", async (_what, request, read, found) => {
    answers(() => failure(422, GENERIC), read);

    const refused = { state: "refused", code: 422, message: GENERIC };

    await expect(sendWrite(request)).resolves.toEqual(
      found === "moved" ? { state: "moved" } : found === "none" ? refused : found,
    );
    expect(sent()).toEqual([`PATCH ${MACHINE}`, `GET ${MACHINE}`]);
  });

  it.each(failedReads)("is a refusal after a 422, when the read finds %s", async (_what, read) => {
    answers(() => failure(422, GENERIC), read);

    await expect(sendWrite(marked)).resolves.toEqual({ state: "refused", code: 422, message: GENERIC });
  });

  describe.each([...lostWrites, ["an empty 200", () => ({ status: 200, body: "" }), NOT_IN_IT] as const])(
    "after %s",
    (_after, write, message) => {
      const send = async (request: AnnotationPatch, read: Answering) => {
        answers(write, read);

        const written = sendWrite(request);

        await vi.advanceTimersByTimeAsync(30_000);
        return written;
      };

      it.each(rows)("when the read finds %s", async (_what, request, read, found) => {
        const known = "now" in Object(found) ? { ...Object(found), unanswered: true } : found;

        await expect(send(request, read)).resolves.toEqual(
          typeof found === "string" ? { state: "unknown", message, read: true } : known,
        );
        expect(sent()).toEqual([`PATCH ${MACHINE}`, `GET ${MACHINE}`]);
      });

      it.each(failedReads)("when the read finds %s", async (_what, read) => {
        await expect(send(marked, read)).resolves.toEqual({ state: "unknown", message, read: false });
      });
    },
  );
});

const TAKEN = "A Cluster with this name exists already in default.";
const nameCause = (message: string) => [{ field: "metadata.name", message }];

// What the look finds, with the outcome of it (SPEC-0024, "The requests").
const looks = {
  sent: () => clusterWith(),
  another: () => clusterWith({ topology: { version: "v1.35.0" } }),
  none: () => failure(404),
};
const foundIt = { state: "accepted", late: true, warnings: [], answer: answered() };
const foundAnother = { state: "refused", code: 409, message: "", causes: nameCause(TAKEN) };

describe("a create (SPEC-0024)", () => {
  it("is one POST of the body to the list, with no query", async () => {
    answers(() => clusterWith());

    await expect(sendWrite(creation)).resolves.toEqual({
      state: "accepted",
      late: false,
      warnings: [],
      answer: answered(),
    });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "POST",
        url: CLUSTERS,
        headers: { "content-type": "application/json" },
        body: creation.body,
      },
    ]);
  });

  it("gives the warnings of its answer", async () => {
    answers(() => clusterWith({}, { warning: String.raw`299 - "one, \"two\"", 299 - "three"` }));

    await expect(sendWrite(creation)).resolves.toMatchObject({
      state: "accepted",
      warnings: ['one, "two"', "three"],
    });
  });

  const CAUSES = [
    { reason: "FieldValueInvalid", message: "not defined", field: "spec.topology.variables[ghost]" },
    { reason: "FieldValueRequired", message: "must be set", field: "spec.topology.variables" },
  ];

  it.each([400, 401, 403, 404, 422, 429])("is a refusal after a %i, with its causes and no look", async (code) => {
    answers(() => failure(code, `message of ${code}`, [...CAUSES, CAUSES[0]]));

    await expect(sendWrite(creation)).resolves.toStrictEqual({
      state: "refused",
      code,
      message: `message of ${code}`,
      causes: CAUSES.map(({ field, message }) => ({ field, message })),
    });
    expect(sent()).toEqual([`POST ${CLUSTERS}`]);
  });

  it("has the 409 of a name that is taken at the name, and looks at nothing", async () => {
    const message = 'clusters.cluster.x-k8s.io "demo" already exists';

    answers(() => failure(409, message));

    await expect(sendWrite(creation)).resolves.toEqual({
      state: "refused",
      code: 409,
      message,
      causes: nameCause(message),
    });
    expect(sent()).toEqual([`POST ${CLUSTERS}`]);
  });

  it("keeps the causes of a 409 that has some", async () => {
    answers(() => failure(409, "why", [{ field: "spec", message: "taken" }]));

    await expect(sendWrite(creation)).resolves.toMatchObject({ causes: [{ field: "spec", message: "taken" }] });
  });

  it.each([
    ["the text of a proxy", "not today", "not today"],
    ["an empty body", "", ""],
  ])("has no causes after a refusal with %s", async (_what, body, message) => {
    answers(() => ({ status: 403, body }));

    await expect(sendWrite(creation)).resolves.toEqual({ state: "refused", code: 403, message, causes: [] });
  });

  describe.each([
    ...lostWrites,
    ["a 201 that does not parse", () => ({ status: 201, body: '{"kind":"Clu' }), NOT_IN_IT],
    ["an empty 200", () => ({ status: 200, body: "" }), NOT_IN_IT],
    ["another object under a 200", () => ({ status: 200, body: { metadata: { name: "other" } } }), NOT_IN_IT],
    ["the text of a proxy under a 502", () => ({ status: 502, body: "bad gateway" }), "bad gateway"],
  ] as const)("after %s", (_after, write, message) => {
    it.each([
      ["every value that was sent", looks.sent, foundIt],
      ["another Cluster of that name", looks.another, foundAnother],
      ["none", looks.none, { state: "unknown", message, read: true }],
      ...failedReads.map(([what, read]) => [what, read, { state: "unknown", message, read: false }] as const),
    ] as const)("when the look finds %s", async (_what, read, outcome) => {
      answers(write, read);

      const written = sendWrite(creation);

      await vi.advanceTimersByTimeAsync(30_000);
      await expect(written).resolves.toEqual(outcome);
      expect(sent()).toEqual([`POST ${CLUSTERS}`, `GET ${DEMO}`]);
    });
  });

  it("waits 30 seconds for the answer, and not less", async () => {
    answers(noAnswer, looks.none);

    const written = sendWrite(creation);

    await vi.advanceTimersByTimeAsync(29_999);
    expect(sent()).toEqual([`POST ${CLUSTERS}`]);
    await vi.advanceTimersByTimeAsync(1);
    expect(sent()).toEqual([`POST ${CLUSTERS}`, `GET ${DEMO}`]);
    await written;
  });

  it("goes to the namespace of its target, with the parts of the path encoded", async () => {
    const target = { ...creation.target, namespace: "a/b" };

    answers(() => clusterWith());
    await sendWrite({
      ...creation,
      target,
      body: { ...creation.body, metadata: { name: "demo", namespace: "a/b" } },
    });
    expect(sent()).toEqual(["POST /apis/cluster.x-k8s.io/v1beta2/namespaces/a%2Fb/clusters"]);
  });
});

describe("the look for a create (SPEC-0024)", () => {
  it.each([
    ["every value that was sent", looks.sent, foundIt],
    ["another Cluster of that name", looks.another, foundAnother],
    ["none", looks.none, { state: "unknown", message: "", read: true }],
    ...failedReads.map(([what, read]) => [what, read, { state: "unknown", message: "", read: false }] as const),
  ] as const)("reads the name once, and finds %s", async (_what, read, outcome) => {
    answers(lost, read);

    await expect(lookFor(creation, signal())).resolves.toEqual(outcome);
    expect(sent()).toEqual([`GET ${DEMO}`]);
  });

  it("ends when it is stopped", async () => {
    answers(lost, noAnswer);

    const stop = new AbortController();
    const looked = lookFor(creation, stop.signal);

    stop.abort();
    await expect(looked).resolves.toEqual({ state: "unknown", message: "", read: false });
  });

  it("throws on a create that is not in the list", () => {
    const off = { ...creation, target: { ...creation.target, resource: "clusterclasses" } };

    expect(() => lookFor(off, signal())).toThrow("Not in ALLOWED_WRITES: create clusterclasses.cluster.x-k8s.io");
    expect(sent()).toEqual([]);
  });
});

describe("the dry run of a create (SPEC-0024, P8)", () => {
  it("is the same POST with dryRun=All, and keeps the spec and the warnings of its answer, but no uid", async () => {
    answers(() => clusterWith({}, { warning: '299 - "not reconciled"' }));

    const outcome = await checkWrite(creation, signal());

    expect(outcome).toEqual({ state: "accepted", late: false, warnings: ["not reconciled"], answer: answered() });
    expect(JSON.stringify(outcome)).not.toContain("uid-of-no-object");
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "POST",
        url: `${CLUSTERS}?dryRun=All`,
        headers: { "content-type": "application/json" },
        body: creation.body,
      },
    ]);
  });

  it.each([400, 403, 404, 422, 429])("gives the code, the message and the causes of a %i", async (code) => {
    answers(() => failure(code, "why", [{ field: "spec", message: "no" }]));

    await expect(checkWrite(creation, signal())).resolves.toEqual({
      state: "refused",
      code,
      message: "why",
      causes: [{ field: "spec", message: "no" }],
    });
    expect(sent()).toEqual([`POST ${CLUSTERS}?dryRun=All`]);
  });

  it("has a name that is taken at the name", async () => {
    answers(() => failure(409, "exists"));

    await expect(checkWrite(creation, signal())).resolves.toMatchObject({ code: 409, causes: nameCause("exists") });
  });

  it.each([
    ["a 500", () => failure(500), "message of 500"],
    ["a 201 that does not parse", () => ({ status: 201, body: "{" }), NOT_IN_IT],
    ["no answer in 5 seconds", noAnswer, "no answer in 5 seconds"],
  ])("does not know after %s, and looks at nothing", async (_after, write, message) => {
    answers(write);

    const checked = checkWrite(creation, signal());

    await vi.advanceTimersByTimeAsync(5_000);
    await expect(checked).resolves.toEqual({ state: "unknown", message, read: false });
    expect(sent()).toEqual([`POST ${CLUSTERS}?dryRun=All`]);
  });

  it("ends when it is stopped", async () => {
    answers(noAnswer);

    const stop = new AbortController();
    const checked = checkWrite(creation, stop.signal);

    stop.abort();
    await expect(checked).resolves.toEqual({ state: "unknown", message: "stopped", read: false });
  });
});

describe("what never leaves", () => {
  it.each([
    ["a deletion", deletion, "No dry run: delete machines.cluster.x-k8s.io"],
    ["a mark", marked, `No dry run: annotate machines.cluster.x-k8s.io ${MARK}`],
  ])("is the dry run of %s", (_what, request, words) => {
    expect(() => checkWrite(request as WriteRequest as CheckRequest, signal())).toThrow(words);
    expect(sent()).toEqual([]);
  });

  it("is a write that the list has as a check alone (SPEC-0025), whose dry run is sent and whose right is asked", async () => {
    expect(() => sendWrite(checkedAlone)).toThrow(
      "Only a check in ALLOWED_WRITES: patch clusters.cluster.x-k8s.io /spec/example",
    );
    expect(sent()).toEqual([]);

    answers(() => ({ status: 200, body: { metadata: { uid: "uid-demo" } } }));
    await expect(checkWrite(checkedAlone, signal())).resolves.toEqual({ state: "accepted", late: false });
    answers(() => ({ status: 201, body: { status: { allowed: true } } }));
    await expect(mayWrite(checkedAlone, signal())).resolves.toBe("allowed");
    expect(sent()).toEqual([`PATCH ${DEMO}?dryRun=All`, `POST ${REVIEWS}`]);
  });

  // SPEC-0019, P1: a write of two fields is one request, so one that is a check alone holds the other back.
  it("is a write of two fields, one of which the list has as a check alone", () => {
    (ALLOWED_WRITES as AllowedWrite[]).push({ verb: "patch", group: GROUP, resource: "clusters", path: "/spec/other" });

    const other = { path: "/spec/other", label: "spec.other", from: null, to: true };
    const { path, label, from } = checkedAlone;

    for (const both of [
      { ...checkedAlone, also: [other] },
      { ...checkedAlone, ...other, also: [{ path, label, from, to: true }] },
    ]) {
      expect(() => sendWrite(both)).toThrow("Only a check in ALLOWED_WRITES");
    }
    expect(sent()).toEqual([]);
  });

  it("is sent when another line has the same field with no such mark", async () => {
    (ALLOWED_WRITES as AllowedWrite[]).push({
      verb: "patch",
      group: GROUP,
      resource: "clusters",
      path: "/spec/example",
    });
    answers(() => ({ status: 200, body: { metadata: { uid: "uid-demo" } } }));

    await expect(sendWrite(checkedAlone)).resolves.toEqual({ state: "accepted", late: false });
  });

  it("is a new object that is not that of its target, or that holds more than it may", () => {
    const { body } = creation;
    const unsound = [
      { ...body, kind: "ClusterClass" },
      { ...body, status: {} },
      { ...body, metadata: { ...body.metadata, finalizers: ["a"] } },
    ];

    for (const off of unsound) {
      expect(() => sendWrite({ ...creation, body: off })).toThrow("Not the body of create clusters.cluster.x-k8s.io: ");
      expect(() => checkWrite({ ...creation, body: off }, signal())).toThrow("Not the body of create");
    }
    expect(sent()).toEqual([]);
  });

  it.each<[string, WriteRequest]>([
    ["a deletion", deletion],
    ["a mark", marked],
    ["a field", { ...checkedAlone, target: { ...machine, resource: "machinedeployments" }, path: "/spec/replicas" }],
  ])("is %s with no uid, whatever its type says", (_what, request) => {
    for (const uid of [undefined, null, "", 5]) {
      const off = { ...request, target: { ...request.target, uid } } as unknown as WriteRequest;

      expect(() => sendWrite(off)).toThrow("No uid: ");
      if (request.verb === "patch") expect(() => checkWrite(off as CheckRequest, signal())).toThrow("No uid: ");
    }
    expect(sent()).toEqual([]);
  });

  it.each<[string, WriteRequest]>([
    ["a deletion of another resource", { ...deletion, target: { ...machine, resource: "machinesets" } }],
    ["a deletion of another group", { ...deletion, target: { ...machine, group: "apps" } }],
    ["another annotation", { ...marked, key: "cluster.x-k8s.io/paused" }],
    ["the mark of another resource", { ...marked, target: { ...machine, resource: "machinesets" } }],
    ["a create of another resource", { ...creation, target: { ...creation.target, resource: "machines" } }],
  ])("is %s", (_what, off) => {
    expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
    expect(() => mayWrite(off, signal())).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });
});

describe("the question about the permission", () => {
  const review = (status: unknown) => host.answer.mockReturnValue({ status: 201, body: { status } });
  const askedFor = () =>
    host.requests.map(
      ({ body }) => (body as { spec: { resourceAttributes: Record<string, unknown> } }).spec.resourceAttributes,
    );

  it.each<[string, WriteRequest, Record<string, unknown>]>([
    [
      "a patch, for a mark",
      marked,
      { verb: "patch", group: GROUP, resource: "machines", namespace: "default", name: machine.name },
    ],
    [
      "a delete, on the name",
      deletion,
      { verb: "delete", group: GROUP, resource: "machines", namespace: "default", name: machine.name },
    ],
    ["a create, with no name", creation, { verb: "create", group: GROUP, resource: "clusters", namespace: "default" }],
  ])("is for %s", async (_what, request, attributes) => {
    review({ allowed: true });

    await expect(mayWrite(request, signal())).resolves.toBe("allowed");
    expect(sent()).toEqual([`POST ${REVIEWS}`]);
    expect(askedFor()).toStrictEqual([attributes]);
  });

  const target = { group: GROUP, resource: "clusters", namespace: "team-a" };
  const question: AccessQuestion = { verb: "create", target };

  it("is asked before there is a write", async () => {
    review({ allowed: true });
    await expect(mayDo(question, signal())).resolves.toBe("allowed");
    review({ allowed: false });
    await expect(mayDo(question, signal())).resolves.toBe("denied");
    expect(askedFor()).toStrictEqual([
      { verb: "create", ...target },
      { verb: "create", ...target },
    ]);
  });

  it("is of a patch with a line of a field, and with one of a mark", async () => {
    review({ allowed: true });
    await expect(mayDo({ verb: "patch", target }, signal())).resolves.toBe("allowed");
    await expect(mayDo({ verb: "patch", target: { ...target, resource: "machines" } }, signal())).resolves.toBe(
      "allowed",
    );
  });

  it("is not known after 5 seconds, or when it is stopped", async () => {
    host.answer.mockImplementation(noAnswer);

    const late = mayDo(question, signal());

    await vi.advanceTimersByTimeAsync(5_000);
    await expect(late).resolves.toBe("not-known");
    await expect(mayDo(question, AbortSignal.abort())).resolves.toBe("not-known");
    expect(sent()).toEqual([`POST ${REVIEWS}`]);
  });

  it.each<[string, AccessQuestion]>([
    ["another verb", { verb: "delete", target: { ...target, resource: "machinedeployments" } }],
    ["another group", { ...question, target: { ...target, group: "apps" } }],
    ["another resource", { ...question, target: { ...target, resource: "machines" } }],
  ])("throws on %s, and sends nothing", (_what, off) => {
    expect(() => mayDo(off, signal())).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });
});
