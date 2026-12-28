// @vitest-environment jsdom

import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { observable, runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { host } from "../../../test/freelens-extensions";
import { objectsOfStates, sourceOf } from "../../../test/view-sources";
import { deletionReadsOf } from "../../common/views/cluster-deletion";
import { StatusMemo } from "../../common/views/context";
import { ActionDialog } from "../writes/action-dialog";
import { closeAction, openedAction } from "../writes/action-state";
import { DELETE_CLUSTER, DeleteClusterButton } from "./delete-cluster-button";

import type { StubAnswer, StubRequest } from "../../../test/freelens-extensions";
import type { HostObject } from "../../../test/host-stores";
import type { DeletionReads } from "../../common/views/cluster-deletion";

// The deletion of a Cluster from its bin to the request (SPEC-0026, P3, P5, P7, P8, P10; U1, U4), with the confirmation of
// the frame and the module that writes as they are, over the client of the stub: what leaves the frame is what these
// cases read. The lines of the confirmation are the cases of `cluster-deletion.test.ts`.

const HEALTHY = "freelens-capi-healthy";
const UID = "uid-of-the-opening";
const CLUSTER = `/apis/cluster.x-k8s.io/v1beta2/namespaces/${HEALTHY}/clusters/${HEALTHY}`;
const REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";
const NODES = "/api/v1/nodes";
const SELF_MANAGED =
  "You are in this cluster: the Node node-1 is one of its machines. What deletes a Cluster runs here, and would stop halfway, leaving the rest at your provider. Move the management to another cluster first.";

type Fields = Record<string, any>;

// The set healthy with a uid of the case for its Cluster, and a change of it.
function readsOf(uid = UID, change: (cluster: Fields) => void = () => undefined): DeletionReads {
  const objects = objectsOfStates(["healthy"]);
  const cluster = objects.find(({ kind }) => kind === "Cluster") as HostObject & Fields;

  cluster.metadata = { ...cluster.metadata, uid } as never;
  change(cluster);
  return deletionReadsOf(sourceOf(objects), HEALTHY, HEALTHY, CAPTURE, new StatusMemo());
}

function providerOfAMachine(): string {
  const machine = objectsOfStates(["healthy"]).find(({ kind }) => kind === "Machine") as Fields;

  expect(machine.spec.providerID).toMatch(/./);
  return machine.spec.providerID;
}

function nodeList(node: Fields = {}): StubAnswer {
  return {
    status: 200,
    body: { kind: "NodeList", items: [{ metadata: { name: "node-1", ...node.metadata }, ...node.rest }] },
  };
}

const MARKED = {
  annotations: { "cluster.x-k8s.io/cluster-name": HEALTHY, "cluster.x-k8s.io/cluster-namespace": HEALTHY },
};
const bothProofs = () => nodeList({ metadata: MARKED, rest: { spec: { providerID: providerOfAMachine() } } });

const now = observable.box<DeletionReads>({ state: "not-read" }, { deep: false });
const source = () => now.get();
const becomes = (reads: DeletionReads) => act(async () => runInAction(() => now.set(reads)));

const said = () => screen.getByTestId("capi-action-state");
const state = () => [said().dataset.state, screen.getByTestId<HTMLButtonElement>("capi-action-confirm").disabled];
const name = () => screen.queryByTestId<HTMLInputElement>("capi-action-name");
const words = () => screen.queryByRole("dialog")?.textContent;
const type = (value: string) => act(async () => fireEvent.change(name() as HTMLInputElement, { target: { value } }));
const confirm = () => act(async () => screen.getByTestId("capi-action-confirm").click());
const pass = (seconds: number) => act(async () => vi.advanceTimersByTimeAsync(seconds * 1000));
const sent = (method: string) => host.requests.filter((request) => request.method === method);

// What the API server answers to each: the review, the list of the Nodes and the deletion.
const answers = {
  review: (): StubAnswer => ({ status: 201, body: { status: { allowed: true } } }),
  nodes: (): StubAnswer | Promise<StubAnswer> => nodeList(),
  deletion: (): StubAnswer => ({
    status: 200,
    body: { kind: "Cluster", metadata: { name: HEALTHY, uid: UID, deletionTimestamp: "2026-12-28T10:00:00Z" } },
  }),
};
let given: typeof answers;

// The view of the Cluster with the dialog of the frame beside it, and the press on the bin.
async function open() {
  runInAction(() => now.set(readsOf()));
  render(
    <>
      <ActionDialog />
      <DeleteClusterButton source={source} />
    </>,
  );
  await act(async () => screen.getByTestId(DELETE_CLUSTER).click());
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
  host.reset();
  given = { ...answers };
  host.answer.mockImplementation(({ method, url }: StubRequest) => {
    if (method === "POST" && url === REVIEWS) return given.review();
    if (method === "GET" && url === NODES) return given.nodes();
    if (method === "DELETE") return given.deletion();
    throw new Error(`no answer for ${method} ${url}`);
  });
});

afterEach(() => {
  act(() => closeAction());
  cleanup();
  vi.useRealTimers();
});

describe("the deletion that is confirmed", () => {
  it("asks once for the permission and once for the Nodes as it opens, and deletes nothing", async () => {
    await open();
    expect(host.requests.map(({ method, url }) => `${method} ${url}`).sort()).toEqual([
      `GET ${NODES}`,
      `POST ${REVIEWS}`,
    ]);
    expect(sent("POST")[0].body).toMatchObject({
      spec: {
        resourceAttributes: {
          verb: "delete",
          group: "cluster.x-k8s.io",
          resource: "clusters",
          namespace: HEALTHY,
          name: HEALTHY,
        },
      },
    });
    expect(state()).toEqual(["name-to-type", true]);
  });

  it("sends one DELETE, whole, once the name is typed, with the uid of the opening and nothing in its query", async () => {
    await open();
    await type(HEALTHY);
    expect(state()).toEqual(["ready", false]);
    await confirm();

    expect(sent("DELETE")).toEqual([
      {
        cluster: "frame-cluster",
        method: "DELETE",
        url: CLUSTER,
        headers: { "content-type": "application/json" },
        body: {
          kind: "DeleteOptions",
          apiVersion: "v1",
          propagationPolicy: "Background",
          preconditions: { uid: UID },
        },
      },
    ]);
    expect(host.notifications).toEqual([
      { kind: "ok", message: `Asked to delete Cluster ${HEALTHY}. Its details show how far it is.` },
    ]);
    expect(words()).toBeUndefined();
    expect([sent("POST").length, sent("GET").length]).toEqual([1, 1]);
  });

  it("sends nothing for a name with one wrong letter", async () => {
    await open();
    await type(`${HEALTHY.slice(0, -1)}x`);
    expect(state()).toEqual(["name-to-type", true]);
    await confirm();
    expect(sent("DELETE")).toEqual([]);
  });

  it("is off without the permission, which it names", async () => {
    given.review = () => ({ status: 201, body: { status: { allowed: false } } });
    await open();
    await type(HEALTHY);
    expect(state()).toEqual(["not-allowed", true]);
    expect(said().textContent).toBe(`Your account may not delete clusters in the namespace ${HEALTHY}.`);
    await confirm();
    expect(sent("DELETE")).toEqual([]);
  });
});

describe("the management cluster itself (P5, P7)", () => {
  it("waits for the Nodes with the button off, also once the name is typed", async () => {
    given.nodes = () => new Promise<StubAnswer>(() => undefined);
    await open();
    await type(HEALTHY);
    expect(state()).toEqual(["reading", true]);
    expect(said().textContent).toBe("Looking whether this is the cluster that you are in.");
  });

  it("is refused by both proofs, says so, asks for no name, and deletes nothing", async () => {
    given.nodes = bothProofs;
    await open();
    expect(state()).toEqual(["input-refused", true]);
    expect(said().textContent).toBe(SELF_MANAGED);
    expect(name()).toBeNull();
    await confirm();
    expect(sent("DELETE")).toEqual([]);
  });

  it("is warned about for one proof, and may go on", async () => {
    given.nodes = () => nodeList({ metadata: MARKED });
    await open();
    const [look] = screen.getAllByTestId("capi-action-list");

    expect(look.dataset.tone).toBe("warning");
    expect(look.textContent).toContain("the Node node-1 is marked as a machine of it");
    await type(HEALTHY);
    expect(state()).toEqual(["ready", false]);
  });

  it("lets the user go on after 5 seconds with no answer, and is refused again by both proofs at the seventh", async () => {
    let answer: (answer: StubAnswer) => void = () => undefined;

    given.nodes = () =>
      new Promise<StubAnswer>((resolve) => {
        answer = resolve;
      });
    await open();
    await type(HEALTHY);
    await pass(4.9);
    expect(state()).toEqual(["reading", true]);
    await pass(0.1);
    expect(state()).toEqual(["ready", false]);
    expect(words()).toContain("Not checked whether this is the cluster that you are in: its Nodes could not be read.");

    await pass(2);
    await act(async () => answer(bothProofs()));
    expect(state()).toEqual(["input-refused", true]);
    expect(said().textContent).toBe(SELF_MANAGED);
    expect(name()).toBeNull();
    await confirm();
    expect(sent("DELETE")).toEqual([]);
  });

  it("says a refusal of the list with its words, which disables nothing (P10)", async () => {
    given.nodes = () => ({ status: 403, body: { kind: "Status", code: 403, message: "nodes is forbidden" } });
    await open();
    expect(words()).toContain(
      "Not checked whether this is the cluster that you are in: its Nodes could not be read. nodes is forbidden",
    );
    await type(HEALTHY);
    expect(state()).toEqual(["ready", false]);
  });

  it("ends the list as the confirmation closes, and lists again as the next one opens", async () => {
    given.nodes = () => new Promise<StubAnswer>(() => undefined);
    await open();

    const signal = openedAction()?.closing.signal;

    expect(signal?.aborted).toBe(false);
    await act(async () => screen.getByTestId("capi-action-cancel").click());
    expect(signal?.aborted).toBe(true);
    // Neither the list nor its limit of 5 seconds is left.
    expect(vi.getTimerCount()).toBe(0);
    await act(async () => screen.getByTestId(DELETE_CLUSTER).click());
    expect(sent("GET")).toHaveLength(2);
  });
});

describe("a Cluster that changes while its confirmation is open (P3, P8)", () => {
  it("is gone once the store has another one of its name, and nothing is sent", async () => {
    await open();
    await type(HEALTHY);
    await becomes(readsOf("uid-of-another"));
    expect(state()).toEqual(["gone", true]);
    expect(said().textContent).toBe("The Cluster is not there any more.");
    await confirm();
    expect(sent("DELETE")).toEqual([]);
  });

  it("is gone once the store has none, though the bin went with it", async () => {
    await open();
    await becomes({ state: "gone" });
    expect(screen.queryByTestId(DELETE_CLUSTER)).toBeNull();
    expect(state()).toEqual(["gone", true]);
  });

  it("is refused once somebody pauses it, with the words of the bin and no name to type", async () => {
    await open();
    await type(HEALTHY);
    await becomes(
      readsOf(UID, (cluster) => {
        cluster.spec = { ...cluster.spec, paused: true };
      }),
    );
    expect(state()).toEqual(["input-refused", true]);
    expect(said().textContent).toContain("This Cluster is paused: its deletion would wait");
    expect(name()).toBeNull();
    await confirm();
    expect(sent("DELETE")).toEqual([]);
  });
});
