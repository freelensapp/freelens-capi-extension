// The checks of the steps of the form that creates a Cluster (SPEC-0024, "Tests"), each on what passes and on each way
// in which it fails, with no Freelens and no cluster.

import { describe, expect, it } from "vitest";
import {
  addedLines,
  appliedBeforeReplaced,
  createdClusterProblems,
  creationRequestProblems,
  creationRequestsOf,
  creationReviewOf,
  leakProblems,
  objectOfPane,
  sentValueProblems,
} from "../integration/__tests__/creation-checks";
import { bodyOf, CREATION_CLASS, creationObjects, FILLED_VALUES } from "../integration/__tests__/creation-objects";
import { addedValuesOf } from "../src/common/views/variable-schemas";
import { yamlOf } from "../src/common/views/yaml-text";

import type { KubeObject } from "../e2e/scripts/fixtures.mts";
import type { CreationRequest } from "../integration/__tests__/creation-checks";
import type { TopologyVariables } from "../src/common/views/variable-schemas";
import type { ObjectBody } from "../src/common/views/write-requests";

const FRAME = "https://0a1b.renderer.freelens.app:9080";
const pathOf = (namespace: string) => `/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/clusters`;
const BODY = bodyOf({ name: "one", namespace: "a" });

function post(change: Partial<CreationRequest> = {}): CreationRequest {
  return { method: "POST", path: pathOf("a"), query: "", body: BODY, ...change };
}

const review = creationReviewOf("a");
const dryRun = post({ query: "?dryRun=All" });
const real = post();

describe("the requests of a creation (SPEC-0024, P8, P14, The requests)", () => {
  const problems = (requests: readonly CreationRequest[], creates = 1, namespaces = ["a"], forms?: number) =>
    creationRequestProblems(requests, { namespaces, creates, forms });

  it("are one review for each namespace, dry runs, and each create after a dry run of the same body", () => {
    expect(problems([review, dryRun, real])).toEqual([]);
    expect(problems([review, dryRun, post({ query: "?dryRun=All", body: { ...BODY, spec: {} } }), real])).toEqual([]);
    expect(problems([review, dryRun], 0)).toEqual([]);
    expect(problems([review], 0)).toEqual([]);

    const other = bodyOf({ name: "one", namespace: "b" });

    expect(
      problems(
        [
          review,
          creationReviewOf("b"),
          dryRun,
          post({ path: pathOf("b"), query: "?dryRun=All", body: other }),
          post({ path: pathOf("b"), body: other }),
        ],
        1,
        ["a", "b"],
      ),
    ).toEqual([]);
  });

  it("are equal in whatever order the members of the body are", () => {
    const { spec, metadata, ...rest } = BODY;

    expect(problems([review, dryRun, post({ body: { metadata, spec, ...rest } })])).toEqual([]);
  });

  it("say a create with no dry run of its body before it", () => {
    const line = `POST ${pathOf("a")} was sent with no dry run of its body`;

    expect(problems([review, real])).toEqual([line]);
    expect(problems([review, real, dryRun])).toEqual([line]);
    expect(problems([review, post({ query: "?dryRun=All", body: { ...BODY, spec: {} } }), real])).toEqual([line]);
  });

  it("say more or fewer creates than the step makes", () => {
    expect(problems([review, dryRun, real, real])).toEqual(["2 Clusters were sent, not 1"]);
    expect(problems([review, dryRun])).toEqual(["0 Clusters were sent, not 1"]);
  });

  it("are one review from each form that the step opens", () => {
    expect(problems([review, dryRun, review, dryRun], 0, ["a"], 2)).toEqual([]);
    expect(problems([review, dryRun], 0, ["a"], 2)).toEqual(["1 reviews of the permission in a, not 2"]);
  });

  it("say a review that is missing, that came twice, or that asks another question", () => {
    expect(problems([dryRun, real])).toEqual(["0 reviews of the permission in a, not 1"]);
    expect(problems([review, review, dryRun, real])).toEqual(["2 reviews of the permission in a, not 1"]);

    const { spec, ...rest } = review.body as { spec: { resourceAttributes: object } };
    const withName = { ...rest, spec: { resourceAttributes: { ...spec.resourceAttributes, name: "one" } } };

    expect(problems([{ ...review, body: withName }, dryRun, real])).toEqual([
      `a request that no step names: POST ${review.path}`,
      "0 reviews of the permission in a, not 1",
    ]);
  });

  it("say a body of another namespace than its path", () => {
    const body = bodyOf({ name: "one", namespace: "b" });

    expect(problems([review, post({ query: "?dryRun=All", body }), post({ body })])).toEqual([
      `POST ${pathOf("a")}?dryRun=All has a body of the namespace b`,
      `POST ${pathOf("a")} has a body of the namespace b`,
    ]);
  });

  it.each<[string, Partial<CreationRequest>]>([
    ["another method", { method: "PUT" }],
    ["another namespace", { path: pathOf("c") }],
    ["another resource", { path: "/api-kube/api/v1/namespaces/a/secrets" }],
    ["another query", { query: "?fieldManager=x" }],
    ["a dry run of another kind", { query: "?dryRun=None" }],
  ])("say %s", (_what, change) => {
    const { method, path, query } = post(change);

    expect(problems([review, dryRun, real, post(change)])).toEqual([
      `a request that no step names: ${method} ${path}${query}`,
    ]);
  });

  it("are read from what the frame sent, with their bodies, without the GETs and the metrics of the host", () => {
    const url = `${FRAME}${pathOf("a")}?dryRun=All`;

    expect(
      creationRequestsOf([
        { method: "GET", url: `${FRAME}${pathOf("a")}` },
        { method: "POST", url: `${FRAME}/api/metrics?step=60`, body: "{}" },
        { method: "POST", url, body: JSON.stringify(BODY) },
        { method: "DELETE", url: `${FRAME}${pathOf("a")}/one` },
        { method: "POST", url: `${FRAME}/x`, body: "no JSON" },
      ]),
    ).toEqual([
      dryRun,
      { method: "DELETE", path: `${pathOf("a")}/one`, query: "", body: undefined },
      { method: "POST", path: "/x", query: "", body: "no JSON" },
    ]);
  });
});

const SHOWN = bodyOf({ name: "one", namespace: "a", values: FILLED_VALUES });

// The Cluster as the API server gives it back, with a change of its spec.
function createdFrom(shown: object, topology: Record<string, unknown> = {}): KubeObject {
  const { spec, metadata, ...rest } = structuredClone(shown) as KubeObject & { spec: { topology: object } };

  return {
    ...rest,
    metadata: {
      ...metadata,
      creationTimestamp: "2026-01-01T00:00:00Z",
      generation: 1,
      managedFields: [],
      resourceVersion: "12",
      uid: "u",
    },
    spec: { ...spec, topology: { ...spec.topology, ...topology } },
    status: { phase: "Pending" },
  } as KubeObject;
}

describe("the Cluster that was created (SPEC-0024, P2, P5, P12)", () => {
  it("is the object of the pane, but for what the API server writes", () => {
    expect(objectOfPane(yamlOf(SHOWN as unknown as ObjectBody))).toEqual(SHOWN);
    expect(createdClusterProblems(SHOWN, createdFrom(SHOWN))).toEqual([]);
    expect(sentValueProblems(SHOWN, createdFrom(SHOWN))).toEqual([]);
  });

  it("is told from one with a value of another type, with one less and with one more", () => {
    const [first, ...rest] = FILLED_VALUES;
    const withValues = (variables: unknown) => createdFrom(SHOWN, { variables });

    expect(createdClusterProblems(SHOWN, withValues([{ ...first, value: 5 }, ...rest]))).toEqual([
      'spec.topology.variables[0].value: "eu-west" was shown, 5 is there',
    ]);
    expect(createdClusterProblems(SHOWN, withValues(FILLED_VALUES.slice(0, -1)))).toEqual([
      'spec.topology.variables[10]: {"name":"nodeLabel","value":"gpu"} was shown, not there is there',
    ]);
    expect(createdClusterProblems(SHOWN, createdFrom(SHOWN, { extra: 1 }))).toEqual([
      "spec.topology.extra: not there was shown, 1 is there",
    ]);

    const labelled = createdFrom(SHOWN);

    labelled.metadata.labels = { a: "b" };
    expect(createdClusterProblems(SHOWN, labelled)).toEqual([
      'metadata.labels: not there was shown, {"a":"b"} is there',
    ]);
  });

  it("may have more than what was sent with the real project, and never less or another value", () => {
    const added = [...FILLED_VALUES, { name: "imageRepository", value: "" }];

    expect(sentValueProblems(SHOWN, createdFrom(SHOWN, { variables: added, extra: 1 }))).toEqual([]);
    expect(sentValueProblems(SHOWN, createdFrom(SHOWN, { version: "v1.35.0" }))).toEqual([
      'spec.topology.version: "v1.36.1" was shown, "v1.35.0" is there',
    ]);
    expect(sentValueProblems(SHOWN, createdFrom(SHOWN, { variables: FILLED_VALUES.slice(0, -1) }))).toHaveLength(1);
  });
});

describe("what The cluster adds must list (SPEC-0024, P8, F11)", () => {
  const values = FILLED_VALUES.map((each) =>
    each.name === "network" ? { name: "network", value: { cidr: "10.1.0.0/16", mtu: 1500 } } : each,
  );
  const created = createdFrom(SHOWN, {
    variables: [...values, { name: "imageRepository", value: "" }, { name: "flavor", value: "small" }],
  });

  it("are the variables and the members that were not sent, and no value that was", () => {
    expect(addedLines(SHOWN, created)).toEqual(["flavor: small", 'imageRepository: ""', "network.mtu: 1500"]);
    expect(addedLines(SHOWN, createdFrom(SHOWN))).toEqual([]);
  });

  it("read as the pane writes them", () => {
    const sent = (SHOWN.spec as { topology: TopologyVariables }).topology;

    expect(
      addedValuesOf(sent, created.spec)
        .map(({ label, text }) => `${label}: ${text}`)
        .sort(),
    ).toEqual(addedLines(SHOWN, created));
  });
});

describe("a text that must stay in the dialog (SPEC-0024, P13)", () => {
  const texts = ["closed by the test", "typed alone"];

  it("is found in each place that holds it, also as an address writes it", () => {
    expect(leakProblems(texts, { "a notification": "Refused.", "an address": "https://a/b?c=d", "a log": "" })).toEqual(
      [],
    );
    expect(
      leakProblems(texts, {
        "a notification": "It is closed by the test, typed alone",
        "an address": "https://a/b?c=typed%20alone",
      }),
    ).toEqual([
      'a notification holds "closed by the test"',
      'a notification holds "typed alone"',
      'an address holds "typed alone"',
    ]);
  });
});

describe("whether the network add-on went to a Machine that was replaced (SPEC-0024, F8, R2)", () => {
  const machine = (creationTimestamp: string) => ({ metadata: { name: "m", creationTimestamp } }) as KubeObject;

  it("is so when the add-on was applied before the newest control plane Machine was made, and at no other time", () => {
    const made = machine("2026-01-01T10:05:00Z");

    expect(appliedBeforeReplaced("2026-01-01T10:04:00Z", [made])).toBe(true);
    expect(appliedBeforeReplaced("2026-01-01T10:06:00Z", [made])).toBe(false);
    expect(appliedBeforeReplaced("2026-01-01T10:04:00Z", [machine("2026-01-01T10:00:00Z"), made])).toBe(true);
    // Nothing applied yet, or no Machine: there is nothing to apply again.
    expect(appliedBeforeReplaced(undefined, [made])).toBe(false);
    expect(appliedBeforeReplaced("", [made])).toBe(false);
    expect(appliedBeforeReplaced("2026-01-01T10:04:00Z", [])).toBe(false);
  });
});

it("the class of the steps is the one that the body names", () => {
  expect(JSON.stringify(BODY)).toContain(`"classRef":{"name":"${CREATION_CLASS}"}`);
  expect(creationObjects()[0].metadata.name).toBe(CREATION_CLASS);
});
