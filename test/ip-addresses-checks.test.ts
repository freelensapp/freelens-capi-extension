// The checks of the session of the IP addresses and of the runtime extensions (SPEC-0015, "Tests"), with no app: each of
// them says nothing of what holds, and says what is wrong of the rest.

import { describe, expect, it } from "vitest";
import { EXPECTED_EXTENSION_CONFIGS } from "../integration/__tests__/extension-config-expectations";
import {
  EXPECTED_IP_ADDRESS_CLAIMS,
  IP_ADDRESSES_WINDOW_SECONDS,
} from "../integration/__tests__/ip-address-expectations";
import {
  claimListProblems,
  extensionListProblems,
  keptProblems,
  LEAST_SECONDS_FOR_THE_ROWS,
  LEAST_SECONDS_LEFT,
  listBoxesProblems,
  neverShownProblems,
  requestProblems,
  sectionProblems,
  treeSectionProblems,
  windowProblem,
} from "../integration/__tests__/ip-addresses-checks";

import type { ReadColumnBox } from "../integration/__tests__/list-page";

const CLAIMS = EXPECTED_IP_ADDRESS_CLAIMS.slice(0, 3);
const ORDER = CLAIMS.map(({ name }) => name);
const [FIRST, SECOND, THIRD] = CLAIMS;

describe("the rows of a list", () => {
  it("are as expected when each cell and the order are", () => {
    expect(claimListProblems(CLAIMS, CLAIMS, ORDER)).toEqual([]);
    expect(extensionListProblems(EXPECTED_EXTENSION_CONFIGS, EXPECTED_EXTENSION_CONFIGS)).toEqual([]);
  });

  it("are wrong by each cell that differs, with what it shows and what it should", () => {
    const wrong = {
      namespace: "other",
      cluster: "other",
      machine: "other",
      pool: "other",
      address: "other",
      activities: [],
      health: "other",
      stale: true,
      status: "other",
    };

    for (const [field, value] of Object.entries(wrong)) {
      expect(claimListProblems([{ ...FIRST, [field]: value }, SECOND, THIRD], CLAIMS, ORDER)).toEqual([
        `The ${field} of ${FIRST.name} is ${JSON.stringify(value)}, not ${JSON.stringify(FIRST[field as keyof typeof FIRST])}`,
      ]);
    }

    const [config, ...others] = EXPECTED_EXTENSION_CONFIGS;

    for (const field of ["endpoint", "handlers", "namespaces", "health", "status"] as const) {
      expect(extensionListProblems([{ ...config, [field]: "other" }, ...others], EXPECTED_EXTENSION_CONFIGS)).toEqual([
        `The ${field} of ${config.name} is "other", not ${JSON.stringify(config[field])}`,
      ]);
    }
  });

  it("are wrong by a row that is missing, that nothing expects or that comes twice", () => {
    expect(claimListProblems([FIRST, SECOND], CLAIMS, ORDER)).toEqual([`The list does not show ${THIRD.name}`]);
    expect(claimListProblems([...CLAIMS, { ...FIRST, name: "more" }], CLAIMS, ORDER)).toEqual([
      "The list shows more, which nothing expects",
    ]);
    expect(claimListProblems([FIRST, ...CLAIMS], CLAIMS, ORDER)).toEqual([
      `The list shows ${FIRST.name} more than once`,
    ]);
  });

  it("are wrong by their order", () => {
    expect(claimListProblems([SECOND, FIRST, THIRD], CLAIMS, ORDER)).toEqual([
      `The list shows ${SECOND.name}, ${FIRST.name}, ${THIRD.name}, not in the order ${ORDER.join(", ")}`,
    ]);
    expect(extensionListProblems([...EXPECTED_EXTENSION_CONFIGS].reverse(), EXPECTED_EXTENSION_CONFIGS)).toHaveLength(
      1,
    );
  });

  it("are wrong by their order also beside a wrong cell", () => {
    expect(claimListProblems([SECOND, { ...FIRST, status: "other" }, THIRD], CLAIMS, ORDER)).toEqual([
      `The status of ${FIRST.name} is "other", not ${JSON.stringify(FIRST.status)}`,
      `The list shows ${SECOND.name}, ${FIRST.name}, ${THIRD.name}, not in the order ${ORDER.join(", ")}`,
    ]);
  });

  it("are those that a filter keeps, in whatever order", () => {
    expect(keptProblems(["b", "a"], ["a", "b"])).toEqual([]);
    expect(keptProblems(["a", "c"], ["a", "b"])).toEqual(["The list still shows c", "The list does not show b"]);
  });
});

describe("the sections of a view", () => {
  const read = {
    sections: ["pool", "events"],
    texts: { pool: "Pool: AddressPool ready\nHealth: Healthy", events: "e" },
  };

  it("are as expected when each word is in a line, and each line has one", () => {
    expect(sectionProblems("it", read, { pool: ["AddressPool ready", "Health: Healthy"], events: [] })).toEqual([]);
  });

  it("are wrong by a section that is missing, that nothing expects or that is in another place", () => {
    expect(sectionProblems("it", read, { pool: [], address: [], events: [] })).toEqual([
      "it shows the sections pool, events, not pool, address, events",
    ]);
    expect(sectionProblems("it", read, { pool: [] })).toEqual(["it shows the sections pool, events, not pool"]);
    expect(sectionProblems("it", read, { events: [], pool: [] })).toHaveLength(1);
  });

  it("are wrong by a word that no line says and by a line that nothing expects", () => {
    expect(sectionProblems("it", read, { pool: ["AddressPool gone", "Health"], events: [] })).toEqual([
      'The section pool of it does not say "AddressPool gone": "Pool: AddressPool ready\\nHealth: Healthy"',
      'The section pool of it says "Pool: AddressPool ready", which nothing expects',
    ]);
  });

  it("say in the tree what they say in the details, but the state of the pool, which the tree does not read", () => {
    const details = {
      sections: ["pool", "address"],
      texts: { pool: "Pool: a\nHealth: Healthy\nReady: True", address: "Address: 10.0.0.1" },
    };
    const tree = { sections: ["pool", "address"], texts: { pool: "Pool: a", address: "Address: 10.0.0.1" } };

    expect(treeSectionProblems("the node", tree, details)).toEqual([]);
    expect(treeSectionProblems("the node", details, details)).toEqual([
      'The section pool of the node says ["Pool: a","Health: Healthy","Ready: True"], not ["Pool: a"]',
    ]);
    expect(
      treeSectionProblems("the node", { ...tree, texts: { ...tree.texts, address: "Address: 10.0.0.2" } }, details),
    ).toEqual(['The section address of the node says ["Address: 10.0.0.2"], not ["Address: 10.0.0.1"]']);
    expect(treeSectionProblems("the node", { sections: [], texts: {} }, { sections: [], texts: {} })).toEqual([
      "The details over the page show no section pool to compare the node with",
      "The details over the page show no section address to compare the node with",
    ]);
  });
});

describe("what no view may show", () => {
  it("is the marker of the fixtures, in clear and in base64, said once and with nothing of what is around it", () => {
    expect(neverShownProblems("it", "https://extensions.example:9443, never shown")).toEqual([]);
    expect(
      neverShownProblems(
        "it",
        "https://never-shown-user:word@host/never-shown-path?a=1 never-shown-path bmV2ZXItc2hvd24tYQ==",
      ),
    ).toEqual(["it shows never-shown-user", "it shows never-shown-path", "it shows bmV2ZXItc2hvd24t"]);
  });
});

describe("the boxes of the columns of a list", () => {
  const column = (title: string, own: Partial<ReadColumnBox> = {}): ReadColumnBox => ({
    title,
    width: 60,
    cut: [],
    cutWithNoEllipsis: [],
    ...own,
  });

  it("may cut a text with an ellipsis, but for the columns that must be whole", () => {
    const columns = [column("Name", { cut: ["one"] }), column("Condition")];

    expect(listBoxesProblems("it", { columns, scrolls: false }, [{ title: "Condition" }])).toEqual([]);
    expect(listBoxesProblems("it", { columns, scrolls: false }, [{ title: "Name", rows: ["two"] }])).toEqual([]);
    expect(listBoxesProblems("it", { columns, scrolls: false }, [{ title: "Name" }])).toEqual([
      "it does not show the Name of one whole",
    ]);
    expect(listBoxesProblems("it", { columns, scrolls: false }, [{ title: "Age" }])).toEqual([
      "it shows no column Age",
    ]);
  });

  it("neither cut one without an ellipsis nor scroll sideways, and are there", () => {
    const columns = [column("Name", { cut: ["one"], cutWithNoEllipsis: ["one", "two"] })];

    expect(listBoxesProblems("it", { columns, scrolls: true })).toEqual([
      "it scrolls sideways",
      "it cuts Name with no ellipsis for one, two",
    ]);
    expect(listBoxesProblems("it", { columns: [], scrolls: false })).toEqual(["it shows no column"]);
  });
});

describe("the time that the tones of the claims hold", () => {
  const after = (seconds: number) => windowProblem(0, seconds * 1000);

  it("is enough while the seconds that the session needs are left, and then says to apply the fixtures again", () => {
    const last = IP_ADDRESSES_WINDOW_SECONDS - LEAST_SECONDS_LEFT;

    expect([after(0), after(last)]).toEqual([undefined, undefined]);
    expect(after(last + 1)).toContain(`have only ${LEAST_SECONDS_LEFT - 1} seconds left`);
    expect(after(IP_ADDRESSES_WINDOW_SECONDS - 1)).toContain("have only 1 second left");
    expect(after(IP_ADDRESSES_WINDOW_SECONDS)).toContain(
      "are over. Apply them again with pnpm e2e:fixtures:up ip-addresses",
    );
  });

  it("is enough for the read of the rows with less than the session needs at its start", () => {
    const last = IP_ADDRESSES_WINDOW_SECONDS - LEAST_SECONDS_FOR_THE_ROWS;
    const beforeTheRows = (seconds: number) => windowProblem(0, seconds * 1000, LEAST_SECONDS_FOR_THE_ROWS);

    expect(beforeTheRows(last)).toBeUndefined();
    expect(beforeTheRows(last + 1)).toContain(`have only ${LEAST_SECONDS_FOR_THE_ROWS - 1} seconds left`);
  });
});

describe("the requests of the session", () => {
  const host = "https://cluster.example:1234";
  const get = (path: string, method = "GET") => ({ method, url: `${host}${path}`, at: 0 });
  const allowed = [
    get("/api-kube/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/a/ipaddressclaims?watch=1"),
    get("/api-kube/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs"),
    // The pools are read at the version of their definition, and the discovery of a version names no kind.
    get("/api-kube/apis/ipam.test-environment.freelens.app/v1alpha1/namespaces/a/addresspools"),
    // Those of a provider whose kinds are in the group of the claims, as on the real project.
    get("/api-kube/apis/ipam.cluster.x-k8s.io/v1alpha2/namespaces/a/inclusterippools?watch=1"),
    get("/api-kube/apis/ipam.cluster.x-k8s.io/v1alpha2/namespaces/a/inclusterippools/b"),
    get("/api-kube/apis/ipam.cluster.x-k8s.io/v1beta1"),
    get("/api-kube/api/v1/namespaces"),
    get("/api/metrics", "POST"),
  ];

  it("are the reads of the two groups at the version of the views, of the pools at theirs and of the namespaces", () => {
    expect(requestProblems(allowed)).toEqual([]);
  });

  it.each([
    [
      "The frame sent requests other than a GET",
      get("/api-kube/apis/ipam.cluster.x-k8s.io/v1beta2/namespaces/a/ipaddressclaims/b", "PATCH"),
    ],
    ["The frame read a Secret", get("/api-kube/api/v1/namespaces/a/secrets")],
    ["The frame read a Service", get("/api-kube/api/v1/namespaces/a/services/discovered")],
    ["The frame read a Service", get("/api-kube/api/v1/services")],
    [
      "The frame asked for a kind at a version that no view reads",
      get("/api-kube/apis/ipam.cluster.x-k8s.io/v1beta1/ipaddresses"),
    ],
    [
      "The frame asked for a kind at a version that no view reads",
      get("/api-kube/apis/ipam.cluster.x-k8s.io/v1alpha1/namespaces/a/ipaddressclaims/b"),
    ],
    [
      "The frame asked for a kind at a version that no view reads",
      get("/api-kube/apis/ipam.cluster.x-k8s.io/v1alpha1/ipaddresses"),
    ],
    [
      "The frame asked for a kind at a version that no view reads",
      get("/api-kube/apis/runtime.cluster.x-k8s.io/v1alpha1/extensionconfigs"),
    ],
    [
      "The frame asked for a kind at a version that no view reads",
      get("/api-kube/apis/cluster.x-k8s.io/v1beta1/clusters"),
    ],
  ])("hold none of those that the spec forbids: %s, %o", (what, request) => {
    expect(requestProblems([...allowed, request])).toEqual([`${what}:\n${request.method} ${request.url}`]);
  });
});
