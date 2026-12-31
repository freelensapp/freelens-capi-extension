import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { SERVER_NOW } from "../../common/views/write-requests";
import { ALLOWED_WRITES, checkWrite, mayWrite, readClusterClass, sendWrite } from "./cluster-writes";

import type { StubAnswer } from "../../../test/freelens-extensions";
import type { AnnotationPatch, DeleteRequest, FieldPatch } from "../../common/views/write-requests";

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

// The number of an entry of the workers of a topology, in the first of its list.
const LIST = "/spec/topology/workers/machineDeployments";
const CLUSTER = { ...request.target, resource: "clusters", kind: "Cluster", name: "md", uid: "uid-md" };
const CLUSTER_PATH = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md";
const inTopology: FieldPatch = {
  verb: "patch",
  target: CLUSTER,
  guards: [{ path: `${LIST}/0/name`, value: "md-0" }],
  path: `${LIST}/0/replicas`,
  label: "spec.topology.workers.machineDeployments[md-0].replicas",
  from: 3,
  to: 5,
};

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

// U1 of SPEC-0018; the items of a list are under "a field of an item of a list".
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
  it("holds the replicas of the workers and of a control plane, on the object and in the topology, the two forms of the pause of a Cluster, that of the rollouts of a MachineDeployment, the date of a restart, on the object and in the topology, the version of a topology with the check of that of a control plane, the deletions of a Cluster and of a Machine, the three marks of a Machine, the four acts on a kubeconfig, and the creation of a Cluster, alone", () => {
    expect(ALLOWED_WRITES).toEqual([
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/replicas" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinesets", path: "/spec/replicas" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinepools", path: "/spec/replicas" },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "clusters",
        path: "/spec/topology/workers/machineDeployments/<n>/replicas",
      },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "clusters",
        path: "/spec/topology/workers/machinePools/<n>/replicas",
      },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/topology/controlPlane/replicas" },
      {
        verb: "patch",
        group: "controlplane.cluster.x-k8s.io",
        resource: "kubeadmcontrolplanes",
        path: "/spec/replicas",
      },
      { verb: "patch", group: "*", resource: "*", path: "/spec/replicas" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/paused", to: [true, null] },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "clusters",
        path: "/metadata/annotations/cluster.x-k8s.io~1paused",
        to: [null],
      },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "machinedeployments",
        path: "/spec/paused",
        to: [true, null],
      },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/rollout/after" },
      {
        verb: "patch",
        group: "controlplane.cluster.x-k8s.io",
        resource: "kubeadmcontrolplanes",
        path: "/spec/rollout/after",
      },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "clusters",
        path: "/spec/topology/workers/machineDeployments/<n>/rollout/after",
      },
      {
        verb: "patch",
        group: "cluster.x-k8s.io",
        resource: "clusters",
        path: "/spec/topology/controlPlane/rollout/after",
      },
      { verb: "delete", group: "cluster.x-k8s.io", resource: "clusters" },
      { verb: "delete", group: "cluster.x-k8s.io", resource: "machines" },
      { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/delete-machine" },
      { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/remediate-machine" },
      { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/skip-remediation" },
      { verb: "kubeconfig", group: "", resource: "secrets", act: "add" },
      { verb: "kubeconfig", group: "", resource: "secrets", act: "save" },
      { verb: "kubeconfig", group: "", resource: "secrets", act: "remove" },
      { verb: "kubeconfig", group: "", resource: "secrets", act: "open" },
      { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/topology/version" },
      {
        verb: "patch",
        group: "controlplane.cluster.x-k8s.io",
        resource: "kubeadmcontrolplanes",
        path: "/spec/version",
        checkOnly: true,
      },
      { verb: "patch", group: "*", resource: "*", path: "/spec/version", checkOnly: true },
      { verb: "create", group: "cluster.x-k8s.io", resource: "clusters" },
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
    ["another field", { ...request, path: "/spec/minReadySeconds" }],
    [
      "the replicas of a kind that is no control plane",
      { ...request, target: { ...target, resource: "clusterclasses" } },
    ],
    [
      "the replicas of a bootstrap object",
      { ...request, target: { ...target, group: "bootstrap.cluster.x-k8s.io", resource: "kubeadmconfigs" } },
    ],
    [
      "the replicas of a kind of Kubernetes",
      { ...request, target: { ...target, group: "apps", resource: "deployments" } },
    ],
    [
      "the replicas of a kind of a group of Kubernetes",
      { ...request, target: { ...target, group: "scheduling.k8s.io" } },
    ],
    ["the number of an entry whose name no guard tests", { ...inTopology, guards: [] }],
    [
      "the number of an entry with the name of another",
      { ...inTopology, guards: [{ path: `${LIST}/1/name`, value: "md-0" }] },
    ],
    [
      "the number of an entry whose guard is no name",
      { ...inTopology, guards: [{ path: `${LIST}/0/name`, value: null }] },
    ],
    ["the path of the list itself, with no index", { ...inTopology, path: `${LIST}/<n>/replicas` }],
    [
      "an entry of a list that has no line",
      {
        ...inTopology,
        guards: [{ path: "/spec/topology/variables/0/name", value: "md-0" }],
        path: "/spec/topology/variables/0/replicas",
      },
    ],
    ["another field of an entry", { ...inTopology, path: `${LIST}/0/class` }],
    [
      "a second field of an entry that no guard names",
      { ...inTopology, also: [{ path: `${LIST}/1/replicas`, label: "another", from: 1, to: 2 }] },
    ],
    ["the date of an entry whose name no guard tests", { ...inTopology, guards: [], path: `${LIST}/0/rollout/after` }],
    [
      "the date of an entry of the MachinePools",
      {
        ...inTopology,
        guards: [{ path: "/spec/topology/workers/machinePools/0/name", value: "mp-0" }],
        path: "/spec/topology/workers/machinePools/0/rollout/after",
      },
    ],
    [
      "the whole rollout of the control plane of a topology",
      { ...inTopology, guards: [], path: "/spec/topology/controlPlane/rollout" },
    ],
    ["a field under one of the list", { ...request, path: "/spec/replicas/0" }],
    ["a parent of a field of the list", { ...request, path: "/spec" }],
  ])("throws at once on %s, and sends nothing", (_what, off) => {
    const { signal } = new AbortController();

    expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
    expect(() => checkWrite(off, signal)).toThrow("Not in ALLOWED_WRITES");
    expect(() => mayWrite(off, signal)).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });

  it.each([
    ["a MachineSet", { group: "cluster.x-k8s.io", resource: "machinesets" }],
    ["a Machine of another group", { group: "machine.example", resource: "machines" }],
    ["the status of a Machine", { group: "cluster.x-k8s.io", resource: "machines/status" }],
  ])("throws at once on the deletion of %s, and sends nothing (SPEC-0021, P3)", (_what, other) => {
    const { signal } = new AbortController();
    const off: DeleteRequest = { verb: "delete", target: { ...target, ...other } };

    expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
    expect(() => mayWrite(off, signal)).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });
});

// Each of these is a write that the module could send, and that no action asks for (SPEC-0021, P3).
describe("a mark that is off the closed list", () => {
  const mark: AnnotationPatch = {
    verb: "annotate",
    target: { ...request.target, resource: "machines", kind: "Machine" },
    key: "cluster.x-k8s.io/delete-machine",
    from: null,
    to: "",
    bare: false,
  };

  it.each([
    ["the annotation of the pause", { key: "cluster.x-k8s.io/paused" }],
    ["the annotation that leaves out the drain", { key: "machine.cluster.x-k8s.io/exclude-node-draining" }],
    ["a mark of a Cluster", { target: { ...mark.target, resource: "clusters" } }],
    ["a mark of a MachineSet", { target: { ...mark.target, resource: "machinesets" } }],
    ["a mark through the status of a Machine", { target: { ...mark.target, resource: "machines/status" } }],
    ["a mark of the Machines of another group", { target: { ...mark.target, group: "machine.example" } }],
  ])("throws at once on %s, set or taken off, and sends nothing", (_what, other) => {
    const { signal } = new AbortController();

    for (const change of [
      { from: null, to: "" },
      { from: "", to: null },
    ]) {
      const off: AnnotationPatch = { ...mark, ...other, ...change };

      expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
      expect(() => mayWrite(off, signal)).toThrow("Not in ALLOWED_WRITES");
    }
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
      ["another value", reads.anotherValue, { state: "changed", now: 4, unanswered: true }],
      ["no value", reads.noValue, { state: "changed", now: null, unanswered: true }],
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

describe("a number of the topology and of a control plane (SPEC-0018, P1, P3)", () => {
  const POOLS = "/spec/topology/workers/machinePools";
  const accepted = (uid: string) => () => ({ status: 200, body: { metadata: { uid } } });
  const KUBEADM = {
    ...request.target,
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    kind: "KubeadmControlPlane",
    name: "cp",
    uid: "uid-cp",
  };
  const OTHER = {
    ...KUBEADM,
    group: "controlplane.example.com",
    version: "v1alpha2",
    resource: "geese",
    kind: "Goose",
  };

  it.each<[string, FieldPatch, string, object[]]>([
    [
      "an entry of the MachineDeployments",
      inTopology,
      CLUSTER_PATH,
      [
        { op: "test", path: "/metadata/uid", value: "uid-md" },
        { op: "test", path: `${LIST}/0/name`, value: "md-0" },
        { op: "test", path: `${LIST}/0/replicas`, value: 3 },
        { op: "replace", path: `${LIST}/0/replicas`, value: 5 },
      ],
    ],
    [
      "an entry of the MachinePools",
      { ...inTopology, guards: [{ path: `${POOLS}/12/name`, value: "mp-0" }], path: `${POOLS}/12/replicas` },
      CLUSTER_PATH,
      [
        { op: "test", path: "/metadata/uid", value: "uid-md" },
        { op: "test", path: `${POOLS}/12/name`, value: "mp-0" },
        { op: "test", path: `${POOLS}/12/replicas`, value: 3 },
        { op: "replace", path: `${POOLS}/12/replicas`, value: 5 },
      ],
    ],
    [
      "the control plane of a topology",
      { ...inTopology, guards: [], path: "/spec/topology/controlPlane/replicas" },
      CLUSTER_PATH,
      [
        { op: "test", path: "/metadata/uid", value: "uid-md" },
        { op: "test", path: "/spec/topology/controlPlane/replicas", value: 3 },
        { op: "replace", path: "/spec/topology/controlPlane/replicas", value: 5 },
      ],
    ],
    [
      "a KubeadmControlPlane",
      { ...request, target: KUBEADM },
      "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/cp",
      [
        { op: "test", path: "/metadata/uid", value: "uid-cp" },
        { op: "test", path: "/spec/replicas", value: 3 },
        { op: "replace", path: "/spec/replicas", value: 5 },
      ],
    ],
    [
      "the control plane of another provider, with no number yet",
      { ...request, target: OTHER, from: null },
      "/apis/controlplane.example.com/v1alpha2/namespaces/default/geese/cp",
      [
        { op: "test", path: "/metadata/uid", value: "uid-cp" },
        { op: "test", path: "/spec/replicas", value: null },
        { op: "add", path: "/spec/replicas", value: 5 },
      ],
    ],
  ])("is one JSON patch, whole, of %s", async (_of, write, url, body) => {
    answers(accepted(write.target.uid));

    await expect(sendWrite(write)).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url,
        headers: { "content-type": "application/json-patch+json" },
        body,
      },
    ]);
  });

  it("is checked on the control plane itself, by its uid alone (G10, P6)", async () => {
    answers(() => failure(422, "cannot be an even number when etcd is stacked"));

    await expect(
      checkWrite({ ...request, target: KUBEADM, from: 1, to: 2 }, new AbortController().signal),
    ).resolves.toEqual({ state: "refused", code: 422, message: "cannot be an even number when etcd is stacked" });
    expect(host.requests.map(({ url, body }) => ({ url, body }))).toEqual([
      {
        url: "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/cp?dryRun=All",
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-cp" },
          { op: "add", path: "/spec/replicas", value: 2 },
        ],
      },
    ]);
  });
});

// What the read after a write finds of an item: the 422 has the same words for a name that is another by now, for an
// index past the end and for a value that changed (K1).
describe("a field of an item of a list (SPEC-0018, G2, G7)", () => {
  const clusterWith =
    (machineDeployments: unknown, machinePools: unknown = [], uid = "uid-md") =>
    () => ({
      status: 200,
      body: {
        kind: "Cluster",
        metadata: { name: "md", uid },
        spec: { topology: { workers: { machineDeployments, machinePools } } },
      },
    });
  const other = { name: "md-9", replicas: 3 };
  const item = (replicas?: number) => ({ name: "md-0", replicas });

  const finds = {
    noObject: () => failure(404),
    anotherUid: clusterWith([item(3)], [], "uid-of-another"),
    noItem: clusterWith([other]),
    noList: clusterWith(undefined),
    itsNameInTheOtherList: clusterWith([other], [item(3)]),
    writtenHere: clusterWith([item(5)]),
    writtenElsewhere: clusterWith([other, item(5)]),
    changedHere: clusterWith([item(4)]),
    // The first entry has the value that was asked, and the third the one of before.
    changedElsewhere: clusterWith([{ ...other, replicas: 5 }, item(4), other]),
    unset: clusterWith([other, item()]),
    movedDown: clusterWith([other, item(3)]),
    asBefore: clusterWith([item(3), other], [{ ...item(5) }]),
    notRead: () => failure(500),
  };
  const REFUSED = { state: "refused", code: 422, message: GENERIC };

  it.each([
    ["no Cluster", finds.noObject, { state: "gone" }],
    ["another Cluster of its name", finds.anotherUid, { state: "gone" }],
    ["no entry of the name", finds.noItem, { state: "gone", item: "md-0" }],
    ["no list", finds.noList, { state: "gone", item: "md-0" }],
    ["the name in the other list alone", finds.itsNameInTheOtherList, { state: "gone", item: "md-0" }],
    ["the new value", finds.writtenHere, { state: "accepted", late: true }],
    ["the new value at another index", finds.writtenElsewhere, { state: "accepted", late: true }],
    ["another value", finds.changedHere, { state: "changed", now: 4 }],
    ["another value at another index", finds.changedElsewhere, { state: "changed", now: 4 }],
    ["no value at another index", finds.unset, { state: "changed", now: null }],
    ["the value of before at another index", finds.movedDown, { state: "moved" }],
    ["all as it was, whatever the other list has", finds.asBefore, REFUSED],
    ["nothing", finds.notRead, REFUSED],
  ])("after a 422, when the read finds %s", async (_what, read, outcome) => {
    answers(() => failure(422, GENERIC), read);

    await expect(sendWrite(inTopology)).resolves.toEqual(outcome);
    expect(sent()).toEqual([`PATCH ${CLUSTER_PATH}`, `GET ${CLUSTER_PATH}`]);
  });

  it.each([
    ["no entry of the name", finds.noItem, { state: "gone", item: "md-0" }],
    ["the new value at another index", finds.writtenElsewhere, { state: "accepted", late: true }],
    ["another value at another index", finds.changedElsewhere, { state: "changed", now: 4, unanswered: true }],
    // The request may still arrive, whose test of the name would refuse it.
    [
      "the value of before at another index",
      finds.movedDown,
      { state: "unknown", message: "message of 500", read: true },
    ],
    ["all as it was", finds.asBefore, { state: "unknown", message: "message of 500", read: true }],
    ["nothing", finds.notRead, { state: "unknown", message: "message of 500", read: false }],
  ])("after a 500, when the read finds %s", async (_what, read, outcome) => {
    answers(() => failure(500), read);

    await expect(sendWrite(inTopology)).resolves.toEqual(outcome);
  });

  it("moved up from an index that is past the end by now", async () => {
    answers(() => failure(422, GENERIC), clusterWith([item(3)]));

    await expect(
      sendWrite({ ...inTopology, guards: [{ path: `${LIST}/4/name`, value: "md-0" }], path: `${LIST}/4/replicas` }),
    ).resolves.toEqual({ state: "moved" });
  });

  it("is gone after a 404, with no name of an entry and no read", async () => {
    answers(() => failure(404));

    await expect(sendWrite(inTopology)).resolves.toStrictEqual({ state: "gone" });
    expect(sent()).toEqual([`PATCH ${CLUSTER_PATH}`]);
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
    ["pauses another kind", { ...pause, target: { ...pause.target, resource: "machinesets" } }],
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

  // The other form pauses the Cluster as well: it is not paused any more only when both are gone.
  it.each<[string, FieldPatch, () => StubAnswer, unknown]>([
    ["the field is gone and the annotation is there", fieldAlone, cluster(undefined, "true"), null],
    ["both are there", fieldAlone, cluster(true, "true"), true],
    ["the annotation is gone and the field is there", annotationAlone, cluster(true), null],
  ])("changed after a lost answer, with no word that nothing was written, when %s", async (_what, patch, read, now) => {
    answers(() => failure(504), read);

    await expect(sendWrite(patch)).resolves.toEqual({ state: "changed", now, unanswered: true });
  });
});

// U1 of SPEC-0019, for the rollouts of a MachineDeployment.
describe("the pause of the rollouts of a MachineDeployment (SPEC-0019, P7)", () => {
  const pause: FieldPatch = { ...request, path: "/spec/paused", label: "spec.paused", from: null, to: true };
  const resume: FieldPatch = { ...pause, from: true, to: null };
  const deployment = (paused?: boolean) => (): StubAnswer => ({
    status: 200,
    body: {
      kind: "MachineDeployment",
      metadata: { name: "md-0", uid: "uid-md-0" },
      spec: { replicas: 3, ...(paused === undefined ? {} : { paused }) },
    },
  });

  it.each([
    [
      "Pause",
      pause,
      [
        { op: "test", path: "/spec/paused", value: null },
        { op: "add", path: "/spec/paused", value: true },
      ],
    ],
    [
      "Resume",
      resume,
      [
        { op: "test", path: "/spec/paused", value: true },
        { op: "remove", path: "/spec/paused" },
      ],
    ],
  ])("sends a %s to the MachineDeployment itself", async (_what, patch, operations) => {
    answers(deployment());

    await expect(sendWrite(patch)).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests.map(({ method, url, body }) => [method, url, body])).toEqual([
      ["PATCH", PATH, [{ op: "test", path: "/metadata/uid", value: "uid-md-0" }, ...operations]],
    ]);
  });

  it("asks for patch on machinedeployments", async () => {
    host.answer.mockReturnValue({ status: 201, body: { status: { allowed: true } } });

    await expect(mayWrite(resume, new AbortController().signal)).resolves.toBe("allowed");
    expect(host.requests[0].body).toMatchObject({
      spec: {
        resourceAttributes: {
          verb: "patch",
          group: "cluster.x-k8s.io",
          resource: "machinedeployments",
          namespace: "default",
          name: "md-0",
        },
      },
    });
  });

  it.each<[string, FieldPatch["to"]]>([
    ["false", false],
    ["a text", "true"],
    ["a number", 1],
  ])("throws on a request that writes %s in the field, and sends nothing", (_what, to) => {
    const off: FieldPatch = { ...resume, to };

    expect(() => sendWrite(off)).toThrow("Not in ALLOWED_WRITES");
    expect(() => mayWrite(off, new AbortController().signal)).toThrow("Not in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });

  const DONE = { state: "accepted", late: true };
  const REFUSED = { state: "refused", code: 422, message: GENERIC };

  it.each<[string, FieldPatch, () => StubAnswer, unknown]>([
    ["a Resume: taken away", resume, deployment(), DONE],
    ["a Resume: a field that is there with false counts as taken away", resume, deployment(false), DONE],
    ["a Resume: as before", resume, deployment(true), REFUSED],
    ["a Pause: done", pause, deployment(true), DONE],
    ["a Pause: as before", pause, deployment(), REFUSED],
    ["a Pause: a false that was not there", pause, deployment(false), { state: "changed", now: false }],
  ])("after a 422, %s", async (_what, patch, read, outcome) => {
    answers(() => failure(422, GENERIC), read);

    await expect(sendWrite(patch)).resolves.toEqual(outcome);
    expect(sent()).toEqual([`PATCH ${PATH}`, `GET ${PATH}`]);
  });
});

// U2 of SPEC-0020: the date of a restart, P3 and "The clock". The API server is at 15:20:31 as it answers the question
// about the permission. Each case has a module that heard no answer yet.
describe("the date of a restart", () => {
  const SERVER = Date.UTC(2026, 11, 28, 15, 20, 31);
  const HEADER = "Mon, 28 Dec 2026 15:20:31 GMT";
  const OLD = "2026-12-20T10:00:00Z";
  const LOST: StubAnswer = failure(504);

  const machineDeployment: FieldPatch = {
    ...request,
    path: "/spec/rollout/after",
    label: "spec.rollout.after",
    from: null,
    to: SERVER_NOW,
  };
  const controlPlane: FieldPatch = {
    ...machineDeployment,
    target: {
      ...request.target,
      group: "controlplane.cluster.x-k8s.io",
      resource: "kubeadmcontrolplanes",
      kind: "KubeadmControlPlane",
      name: "cp",
      uid: "uid-cp",
    },
  };

  function objectOf({ target }: FieldPatch, after?: string): StubAnswer {
    return { status: 200, body: { metadata: { uid: target.uid }, spec: { rollout: { after } } } };
  }

  // A frame whose computer is that far from the API server, and what each request is answered with, in order.
  async function frameWith(computerAhead: number, ...replies: (StubAnswer | (() => StubAnswer))[]) {
    vi.resetModules();
    vi.setSystemTime(SERVER + computerAhead);

    const { host: stub } = await import("../../../test/freelens-extensions");
    const writes = await import("./cluster-writes");
    // The symbol is that of the modules of this frame.
    const { SERVER_NOW: to } = await import("../../common/views/write-requests");

    for (const reply of replies)
      stub.answer.mockImplementationOnce(() => (typeof reply === "function" ? reply() : reply));

    return {
      ask: (write: FieldPatch) => writes.mayWrite({ ...write, to } as FieldPatch, new AbortController().signal),
      send: (write: FieldPatch) => writes.sendWrite({ ...write, to } as FieldPatch),
      check: (write: FieldPatch) => writes.checkWrite({ ...write, to } as FieldPatch, new AbortController().signal),
      requests: () => stub.requests,
      dates: () =>
        stub.requests
          .filter(({ method }) => method === "PATCH")
          .map(({ body }) => (body as { value: unknown }[]).at(-1)?.value),
    };
  }

  const allowed: StubAnswer = { status: 201, body: { status: { allowed: true } }, date: HEADER };

  it.each([
    ["a MachineDeployment with no date", machineDeployment, null, "add", PATH],
    ["a MachineDeployment with a date", machineDeployment, OLD, "replace", PATH],
    [
      "a control plane with no date",
      controlPlane,
      null,
      "add",
      "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/cp",
    ],
    [
      "a control plane with a date",
      controlPlane,
      OLD,
      "replace",
      "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/default/kubeadmcontrolplanes/cp",
    ],
  ])(
    "is one JSON patch of %s, after the test of the date shown as it was read",
    async (_what, write, from, op, url) => {
      const frame = await frameWith(0, allowed, objectOf(write));

      await frame.ask(write);
      await expect(frame.send({ ...write, from })).resolves.toEqual({ state: "accepted", late: false });
      expect(frame.requests().slice(1)).toEqual([
        {
          cluster: "frame-cluster",
          method: "PATCH",
          url,
          headers: { "content-type": "application/json-patch+json" },
          body: [
            { op: "test", path: "/metadata/uid", value: write.target.uid },
            { op: "test", path: "/spec/rollout/after", value: from },
            { op, path: "/spec/rollout/after", value: "2026-12-28T15:20:31Z" },
          ],
        },
      ]);
    },
  );

  // Where the topology of the Cluster sets it, so that a date is there (P2).
  const ofEntry: FieldPatch = {
    ...inTopology,
    path: `${LIST}/0/rollout/after`,
    label: "spec.topology.workers.machineDeployments[md-0].rollout.after",
    from: OLD,
    to: SERVER_NOW,
  };
  const ofControlPlane: FieldPatch = {
    ...ofEntry,
    guards: [],
    path: "/spec/topology/controlPlane/rollout/after",
    label: "spec.topology.controlPlane.rollout.after",
  };

  it.each([
    ["an entry of the MachineDeployments", ofEntry, [{ op: "test", path: `${LIST}/0/name`, value: "md-0" }]],
    ["the control plane", ofControlPlane, []],
  ])("is one JSON patch of the Cluster for %s of its topology", async (_what, write, guards) => {
    const frame = await frameWith(0, allowed, objectOf(write));

    await frame.ask(write);
    await expect(frame.send(write)).resolves.toEqual({ state: "accepted", late: false });
    expect(frame.requests().slice(1)).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: CLUSTER_PATH,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md" },
          ...guards,
          { op: "test", path: write.path, value: OLD },
          { op: "replace", path: write.path, value: "2026-12-28T15:20:31Z" },
        ],
      },
    ]);
  });

  it.each([
    [
      "the entry moved, with the date that was sent",
      [{ name: "md-9" }, { name: "md-0", rollout: { after: "2026-12-28T15:20:31Z" } }],
      { state: "accepted", late: true },
    ],
    [
      "the entry moved, with another date",
      [
        { name: "md-9", rollout: { after: "2026-12-28T15:20:31Z" } },
        { name: "md-0", rollout: { after: "2026-12-28T15:20:30Z" } },
      ],
      { state: "changed", now: "2026-12-28T15:20:30Z", unanswered: true },
    ],
    ["no entry of the name", [{ name: "md-9", rollout: { after: OLD } }], { state: "gone", item: "md-0" }],
  ])("after a 504 of the write of an entry, when the read finds %s", async (_what, machineDeployments, outcome) => {
    const frame = await frameWith(0, allowed, LOST, {
      status: 200,
      body: { metadata: { uid: "uid-md" }, spec: { topology: { workers: { machineDeployments } } } },
    });

    await frame.ask(ofEntry);
    await expect(frame.send(ofEntry)).resolves.toEqual(outcome);
  });

  it.each([
    ["10 minutes ahead", 600_000],
    ["10 minutes behind", -600_000],
    ["10 minutes and a part of a second ahead", 600_999],
  ])("is the time of the API server at the click with a computer that is %s", async (_what, ahead) => {
    const frame = await frameWith(ahead, allowed, objectOf(machineDeployment));

    await frame.ask(machineDeployment);
    // Truncated, never rounded.
    await vi.advanceTimersByTimeAsync(2_999);
    await frame.send(machineDeployment);
    expect(frame.dates()).toEqual(["2026-12-28T15:20:33Z"]);
  });

  it("is the time of the computer, truncated, when no answer had a date", async () => {
    const frame = await frameWith(600_999, { ...allowed, date: undefined }, objectOf(machineDeployment));

    await frame.ask(machineDeployment);
    await frame.send(machineDeployment);
    expect(frame.dates()).toEqual(["2026-12-28T15:30:31Z"]);
  });

  it("is not by an answer that Freelens gives in the place of the cluster, with the time of the computer", async () => {
    const ofComputer: StubAnswer = { ...failure(500), date: "Mon, 28 Dec 2026 15:30:31 GMT" };
    const frame = await frameWith(600_000, allowed, ofComputer, objectOf(machineDeployment));

    await frame.ask(machineDeployment);
    await expect(frame.ask(machineDeployment)).resolves.toBe("not-known");
    await frame.send(machineDeployment);
    expect(frame.dates()).toEqual(["2026-12-28T15:20:31Z"]);
  });

  it.each([
    ["a question that is refused", { ...failure(403), date: HEADER }],
    ["an answer that does not parse", { status: 200, body: "{", date: HEADER }],
  ])("has the time that %s brought", async (_what, reply) => {
    const frame = await frameWith(600_000, reply, objectOf(machineDeployment));

    await expect(frame.ask(machineDeployment)).resolves.toBe("not-known");
    await frame.send(machineDeployment);
    expect(frame.dates()).toEqual(["2026-12-28T15:20:31Z"]);
  });

  it("is written though the header could not be read, which is no failure of the request", async () => {
    const frame = await frameWith(0, allowed, objectOf(machineDeployment));
    const get = vi.spyOn(Headers.prototype, "get").mockImplementation(() => {
      throw new Error("no headers");
    });

    await expect(frame.ask(machineDeployment)).resolves.toBe("allowed");
    await expect(frame.send(machineDeployment)).resolves.toEqual({ state: "accepted", late: false });
    expect(get).toHaveBeenCalledTimes(2);
    get.mockRestore();
  });

  it("is one for the request and the read after it, however long the answer took", async () => {
    const frame = await frameWith(
      0,
      allowed,
      () => {
        vi.setSystemTime(SERVER + 20_000);
        return LOST;
      },
      objectOf(machineDeployment, "2026-12-28T15:20:31Z"),
    );

    await frame.ask(machineDeployment);
    await expect(frame.send(machineDeployment)).resolves.toEqual({ state: "accepted", late: true });
  });

  it.each([
    [
      "the date of before",
      OLD,
      { state: "unknown", message: "message of 504", read: true, sent: "2026-12-28T15:20:31Z" },
    ],
    ["another date", "2026-12-28T15:20:30Z", { state: "changed", now: "2026-12-28T15:20:30Z", unanswered: true }],
    ["no date", undefined, { state: "changed", now: null, unanswered: true }],
  ])("after a 504, when the read finds %s", async (_what, found, outcome) => {
    const frame = await frameWith(0, allowed, LOST, objectOf(machineDeployment, found));

    await frame.ask(machineDeployment);
    await expect(frame.send({ ...machineDeployment, from: OLD })).resolves.toEqual(outcome);
  });

  it("says no date in the outcome of another write", async () => {
    answers(
      () => LOST,
      () => objectWith(3),
    );
    await expect(sendWrite(request)).resolves.toStrictEqual({
      state: "unknown",
      message: "message of 504",
      read: true,
    });
  });

  it("is in the dry run of such a write too", async () => {
    const frame = await frameWith(0, allowed, objectOf(machineDeployment));

    await frame.ask(machineDeployment);
    await frame.check(machineDeployment);
    expect(frame.dates()).toEqual(["2026-12-28T15:20:31Z"]);
  });
});

// U4 of SPEC-0025.
describe("the upgrade of a Cluster", () => {
  const CLUSTER = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/clusters/md";
  const upgrade: FieldPatch = {
    verb: "patch",
    target: {
      group: "cluster.x-k8s.io",
      version: "v1beta2",
      resource: "clusters",
      kind: "Cluster",
      namespace: "default",
      name: "md",
      uid: "uid-md",
    },
    guards: [{ path: "/spec/paused", value: null, toEnter: true }],
    path: "/spec/topology/version",
    label: "spec.topology.version",
    from: "v1.35.2",
    to: "v1.37.0",
    noun: "version",
  };
  const clusterWith = (version: string, paused?: boolean): StubAnswer => ({
    status: 200,
    body: {
      kind: "Cluster",
      metadata: { name: "md", uid: "uid-md" },
      spec: { topology: { version }, ...(paused === undefined ? {} : { paused }) },
    },
  });

  it.each([null, false])("is one PATCH of the version, with spec.paused tested as %s", async (paused) => {
    answers(() => clusterWith("v1.37.0"));

    const guards = [{ path: "/spec/paused", value: paused, toEnter: true }] as const;

    await expect(sendWrite({ ...upgrade, guards })).resolves.toEqual({ state: "accepted", late: false });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: CLUSTER,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md" },
          { op: "test", path: "/spec/paused", value: paused },
          { op: "test", path: "/spec/topology/version", value: "v1.35.2" },
          { op: "replace", path: "/spec/topology/version", value: "v1.37.0" },
        ],
      },
    ]);
  });

  it.each([
    ["another version, which changed", "v1.36.4", { state: "changed", now: "v1.36.4" }],
    ["the version asked, which arrived", "v1.37.0", { state: "accepted", late: true }],
    ["the version of before, which was refused", "v1.35.2", { state: "refused", code: 422, message: GENERIC }],
  ])("reads the Cluster once after a 422, and finds %s", async (_what, version, outcome) => {
    answers(
      () => failure(422, GENERIC),
      () => clusterWith(version),
    );

    await expect(sendWrite(upgrade)).resolves.toEqual(outcome);
    expect(sent()).toEqual([`PATCH ${CLUSTER}`, `GET ${CLUSTER}`]);
  });

  const beside = (now: boolean | null) => ({ state: "moved", beside: { path: "/spec/paused", now } });
  const LATE = { state: "accepted", late: true };

  // A pause keeps the version out (G2), and says nothing of a version that is there.
  it.each<[string, null | false, StubAnswer, unknown, unknown]>([
    [
      "a pause beside the version of before",
      null,
      clusterWith("v1.35.2", true),
      beside(true),
      { state: "unknown", message: "message of 504", read: true },
    ],
    [
      "a false that was not there",
      null,
      clusterWith("v1.35.2", false),
      beside(false),
      { state: "unknown", message: "message of 504", read: true },
    ],
    [
      "no false any more",
      false,
      clusterWith("v1.35.2"),
      beside(null),
      { state: "unknown", message: "message of 504", read: true },
    ],
    ["a pause beside the version asked", null, clusterWith("v1.37.0", true), LATE, LATE],
    [
      "a pause beside another version",
      null,
      clusterWith("v1.36.4", true),
      { state: "changed", now: "v1.36.4" },
      { state: "changed", now: "v1.36.4", unanswered: true },
    ],
  ])("tells a pause from the version, when the read finds %s", async (_what, value, found, refused, lost) => {
    const patch: FieldPatch = { ...upgrade, guards: [{ path: "/spec/paused", value, toEnter: true }] };

    answers(
      () => failure(422, GENERIC),
      () => found,
    );
    await expect(sendWrite(patch)).resolves.toStrictEqual(refused);
    answers(
      () => failure(504),
      () => found,
    );
    await expect(sendWrite(patch)).resolves.toStrictEqual(lost);
  });

  const controlPlane = (group: string, resource: string): FieldPatch => ({
    ...upgrade,
    target: { ...upgrade.target, group, resource, kind: "ControlPlane", name: "md-x", uid: "uid-md-x" },
    guards: [],
    path: "/spec/version",
    label: "spec.version",
    to: "v1.36.4",
  });

  it.each([
    ["controlplane.cluster.x-k8s.io", "kubeadmcontrolplanes"],
    ["controlplane.cluster.x-k8s.io", "otherplanes"],
    ["planes.example.com", "hostedplanes"],
  ])("checks the first step on a control plane of %s, %s, as a dry run", async (group, resource) => {
    const request = controlPlane(group, resource);

    answers(() => ({ status: 200, body: { metadata: { name: "md-x", uid: "uid-md-x" } } }));
    await expect(checkWrite(request, new AbortController().signal)).resolves.toEqual({
      state: "accepted",
      late: false,
    });
    expect(host.requests).toEqual([
      {
        cluster: "frame-cluster",
        method: "PATCH",
        url: `/apis/${group}/v1beta2/namespaces/default/${resource}/md-x?dryRun=All`,
        headers: { "content-type": "application/json-patch+json" },
        body: [
          { op: "test", path: "/metadata/uid", value: "uid-md-x" },
          { op: "add", path: "/spec/version", value: "v1.36.4" },
        ],
      },
    ]);
  });

  it.each([
    ["controlplane.cluster.x-k8s.io", "kubeadmcontrolplanes"],
    ["planes.example.com", "hostedplanes"],
  ])("never writes the version of a control plane of %s, whose line is a check alone", (group, resource) => {
    expect(() => sendWrite(controlPlane(group, resource))).toThrow("Only a check in ALLOWED_WRITES");
    expect(sent()).toEqual([]);
  });

  it.each([
    "",
    "apps",
    "cluster.x-k8s.io",
    "bootstrap.cluster.x-k8s.io",
    "gateway.networking.k8s.io",
    "gateway.networking.x-k8s.io",
  ])('takes no control plane of the group "%s"', (group) => {
    expect(() => checkWrite(controlPlane(group, "planes"), new AbortController().signal)).toThrow(
      "Not in ALLOWED_WRITES",
    );
    expect(sent()).toEqual([]);
  });

  it("takes no other field of the control plane of another provider", () => {
    const other = { ...controlPlane("planes.example.com", "hostedplanes"), path: "/spec/paused" };

    expect(() => checkWrite(other, new AbortController().signal)).toThrow("Not in ALLOWED_WRITES");
  });
});

// "The class" of SPEC-0025.
describe("the read of one ClusterClass", () => {
  const CLASS = "/apis/cluster.x-k8s.io/v1beta2/namespaces/classes/clusterclasses/quick";
  const read = (signal = new AbortController().signal) =>
    readClusterClass({ namespace: "classes", name: "quick" }, signal);
  const reads = (answer: () => StubAnswer | Promise<StubAnswer>) => answers(() => failure(500), answer);
  const clusterClass = {
    kind: "ClusterClass",
    metadata: { name: "quick", namespace: "classes", uid: "uid-quick" },
    spec: { kubernetesVersions: ["v1.36.4", "v1.37.0"] },
  };

  it("is one GET by its name, in the cluster of the frame, and gives the object", async () => {
    reads(() => ({ status: 200, body: clusterClass }));

    await expect(read()).resolves.toEqual({ state: "found", object: clusterClass });
    expect(host.requests.map(({ cluster, method, url }) => ({ cluster, method, url }))).toEqual([
      { cluster: "frame-cluster", method: "GET", url: CLASS },
    ]);
  });

  it("is not found after a 404 alone", async () => {
    reads(() => failure(404));

    await expect(read()).resolves.toEqual({ state: "not-found" });
    expect(sent()).toEqual([`GET ${CLASS}`]);
  });

  it.each([
    ["a 403", () => failure(403)],
    ["a 500", () => failure(500)],
    ["an object with no uid", () => ({ status: 200, body: { ...clusterClass, metadata: { name: "quick" } } })],
    ["a 200 that does not parse", () => ({ status: 200, body: "{" })],
  ])("is not read after %s, and is not sent again", async (_after, answer) => {
    reads(answer);

    await expect(read()).resolves.toEqual({ state: "not-read" });
    expect(sent()).toEqual([`GET ${CLASS}`]);
  });

  it("is not read after 5 seconds, and waits as long", async () => {
    reads(noAnswer);

    const settled = vi.fn();
    const found = read().then((answer) => {
      settled();
      return answer;
    });

    await vi.advanceTimersByTimeAsync(4_999);
    expect(settled).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    await expect(found).resolves.toEqual({ state: "not-read" });
  });

  it("ends when it is stopped, and sends nothing when it was stopped before", async () => {
    reads(noAnswer);

    const stop = new AbortController();
    const found = read(stop.signal);

    stop.abort();
    await expect(found).resolves.toEqual({ state: "not-read" });
    expect(sent()).toEqual([`GET ${CLASS}`]);
    await expect(read(AbortSignal.abort())).resolves.toEqual({ state: "not-read" });
    expect(sent()).toEqual([`GET ${CLASS}`]);
  });
});
