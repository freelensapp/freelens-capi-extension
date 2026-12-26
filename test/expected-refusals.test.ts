// The refusals and the throttling that a session expects, with no app (SPEC-0004, P23, P29, "Notes and deviations"):
// which 403 and which 429 that Chromium reports the error collector leaves out, and which refusals a step waited for
// and never saw, those of the lists of the events that the details of the host send among them; which refusals of a
// request for lack of resources are of a module of Freelens dev (SPEC-0005, "Notes and deviations"); and which watches
// that a change of the network aborts a session leaves out (SPEC-0008, "With the real project").

import { describe, expect, it } from "vitest";
import {
  isExpectedNetworkChange,
  isExpectedRefusal,
  isExpectedThrottling,
  isRefusedModuleLoad,
  refusalsNotSeen,
  selectedListsNotRefused,
} from "../integration/__tests__/expected-refusals";

import type {
  ExpectedNetworkChange,
  ExpectedRefusal,
  ExpectedThrottling,
  FailedRequest,
  FailedResponse,
} from "../integration/__tests__/expected-refusals";

const FRAME = "0123abcd.renderer.freelens.app:9081";
const PAGE = "/extension/freelensapp--capi-extension/clusters";
const LIST = "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-paused/clusters";
const DEFINITIONS = "/apis/apiextensions.k8s.io/v1/customresourcedefinitions";

const EXPECTED: ExpectedRefusal[] = [
  { frameHost: FRAME, page: PAGE, path: LIST },
  { frameHost: FRAME, path: DEFINITIONS },
];

// A 403 of a GET of the list of the Clusters of paused, from the frame of the identity, on the page of the Clusters.
function refused(change: Partial<FailedResponse> = {}): FailedResponse {
  return { status: "403", url: `https://${FRAME}/api-kube${LIST}`, methods: ["GET"], page: PAGE, ...change };
}

describe("the refusals that a session expects", () => {
  it("leaves out the 403 of a GET of a list that a step expects, from its frame and on its page, with its query", () => {
    expect(isExpectedRefusal(EXPECTED, refused())).toBe(true);
    expect(isExpectedRefusal(EXPECTED, refused({ url: `https://${FRAME}/api-kube${LIST}?limit=500` }))).toBe(true);
  });

  it("leaves out a refusal that names no page whatever page the frame shows, the list of the definitions that the host sends as the frame starts", () => {
    const definitions = `https://${FRAME}/api-kube${DEFINITIONS}`;

    expect(isExpectedRefusal(EXPECTED, refused({ url: definitions, page: "/workloads" }))).toBe(true);
    expect(isExpectedRefusal(EXPECTED, refused({ url: definitions, page: undefined }))).toBe(true);
  });

  it("counts a refusal on another page, from another frame, or at another path", () => {
    expect(isExpectedRefusal(EXPECTED, refused({ page: "/workloads" }))).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ page: undefined }))).toBe(false);
    expect(
      isExpectedRefusal(EXPECTED, refused({ url: `https://ffff0000.renderer.freelens.app:9081/api-kube${LIST}` })),
    ).toBe(false);
    expect(
      isExpectedRefusal(
        EXPECTED,
        refused({
          url: `https://${FRAME}/api-kube/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-paused/machines`,
        }),
      ),
    ).toBe(false);
  });

  it("counts every answer but a 403, a watch, and a request outside the API of the cluster", () => {
    expect(isExpectedRefusal(EXPECTED, refused({ status: "404" }))).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ status: "500" }))).toBe(false);
    expect(
      isExpectedRefusal(EXPECTED, refused({ url: `https://${FRAME}/api-kube${LIST}?watch=1&resourceVersion=4021` })),
    ).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ url: `https://${FRAME}${LIST}` }))).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ url: "not an address" }))).toBe(false);
  });

  it("counts the refusal of a request that was not a GET alone, or that the renderer was not seen to send", () => {
    expect(isExpectedRefusal(EXPECTED, refused({ methods: ["POST"] }))).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ methods: ["GET", "DELETE"] }))).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ methods: [] }))).toBe(false);
    expect(isExpectedRefusal(EXPECTED, refused({ methods: ["GET", "GET"] }))).toBe(true);
  });

  it("gives the refusals that a step waited for and never saw, by their paths", () => {
    const leftOut = [`403 https://${FRAME}/api-kube${LIST}?limit=500`];

    expect(refusalsNotSeen([LIST, DEFINITIONS], leftOut)).toEqual([DEFINITIONS]);
    expect(refusalsNotSeen([LIST], leftOut)).toEqual([]);
    expect(refusalsNotSeen([LIST], [])).toEqual([LIST]);
  });
});

// The details of the host list the events of their object at one path twice, those of its namespace and, by a field
// selector, those of the object alone, which React.StrictMode sends twice in Freelens dev: a step that waits for one of
// the three refusals alone would leave the page with the others on their way.
describe("the refusals of the lists of the events that the details of the host send", () => {
  const EVENTS = "/api/v1/namespaces/freelens-capi-healthy/events";
  const url = (query: string) => `https://${FRAME}/api-kube${EVENTS}${query}`;
  const ofNamespace = url("?limit=500");
  const ofObject = url("?fieldSelector=involvedObject.uid%3D0a1b2c&limit=500");
  const ofAnother = url("?fieldSelector=involvedObject.uid%3Dffff00&limit=500");
  const own = { path: EVENTS, fieldSelector: true } as const;

  it("waits for the list of the namespace and for the one by a field selector apart, at one path", () => {
    expect(refusalsNotSeen([EVENTS, own], [`403 ${ofNamespace}`])).toEqual([own]);
    expect(refusalsNotSeen([EVENTS, own], [`403 ${ofObject}`])).toEqual([EVENTS]);
    expect(refusalsNotSeen([EVENTS, own], [`403 ${ofObject}`, `403 ${ofNamespace}`])).toEqual([]);
  });

  it("waits for as many refusals as the lists by a field selector that the frame sent at one address", () => {
    const sent = [ofNamespace, ofObject, ofNamespace, ofObject];

    expect(selectedListsNotRefused(EVENTS, sent, [`403 ${ofNamespace}`])).toEqual([ofObject, ofObject]);
    expect(selectedListsNotRefused(EVENTS, sent, [`403 ${ofNamespace}`, `403 ${ofObject}`])).toEqual([ofObject]);
    expect(selectedListsNotRefused(EVENTS, sent, [`403 ${ofObject}`, `403 ${ofObject}`])).toEqual([]);
  });

  it("does not take the refusal of the list of another object for that of a list that the frame sent", () => {
    expect(selectedListsNotRefused(EVENTS, [ofObject], [`403 ${ofAnother}`])).toEqual([ofObject]);
  });

  it("asks nothing of a watch, of a list with no field selector, or of a list at another path", () => {
    const elsewhere = `https://${FRAME}/api-kube${LIST}?fieldSelector=metadata.name%3Dalpha&limit=500`;

    expect(selectedListsNotRefused(EVENTS, [ofNamespace], [])).toEqual([]);
    expect(selectedListsNotRefused(EVENTS, [url("?watch=1&fieldSelector=involvedObject.uid%3D0a1b2c")], [])).toEqual(
      [],
    );
    expect(selectedListsNotRefused(EVENTS, [elsewhere, "not an address"], [])).toEqual([]);
  });
});

// The extension asks for the events with one list and one watch of a field selector of its own, and the cluster may
// refuse the watch alone (SPEC-0017, P2, P6, P8, P12): the restricted session leaves out that watch by its selector, and
// no other watch.
describe("the refusals of the reads of the events of the extension (SPEC-0017, In Freelens, 4)", () => {
  const EVENTS = "/api/v1/namespaces/freelens-capi-healthy/events";
  const TREE = "/extension/freelensapp--capi-extension/cluster-tree";
  const OF_OBJECT = "involvedObject.uid=0a1b2c";
  const WARNINGS = "type=Warning";
  const expected: ExpectedRefusal[] = [
    { frameHost: FRAME, page: PAGE, path: EVENTS, fieldSelector: OF_OBJECT, watch: true },
    { frameHost: FRAME, page: TREE, path: EVENTS, fieldSelector: WARNINGS, watch: true },
  ];
  const url = (selector: string | undefined, watch = true, path = EVENTS) =>
    `https://${FRAME}/api-kube${path}?${new URLSearchParams({
      ...(watch ? { watch: "1", resourceVersion: "4021" } : { limit: "500" }),
      ...(selector === undefined ? {} : { fieldSelector: selector }),
    })}`;

  it("leaves out the watch of the events by the selector of its object, and by that of the warnings, each on its page", () => {
    expect(isExpectedRefusal(expected, refused({ url: url(OF_OBJECT) }))).toBe(true);
    expect(isExpectedRefusal(expected, refused({ url: url(WARNINGS), page: TREE }))).toBe(true);
  });

  it("counts a watch of the events by another selector, with none, of another kind, and on another page", () => {
    expect(isExpectedRefusal(expected, refused({ url: url("involvedObject.uid=ffff00") }))).toBe(false);
    expect(isExpectedRefusal(expected, refused({ url: url(undefined) }))).toBe(false);
    expect(isExpectedRefusal(expected, refused({ url: url(OF_OBJECT, true, LIST) }))).toBe(false);
    expect(isExpectedRefusal(expected, refused({ url: url(OF_OBJECT), page: TREE }))).toBe(false);
  });

  it("counts a list that an expectation of a watch names, and a watch that one of a list does", () => {
    const ofList: ExpectedRefusal[] = [{ frameHost: FRAME, page: PAGE, path: EVENTS, fieldSelector: OF_OBJECT }];

    expect(isExpectedRefusal(expected, refused({ url: url(OF_OBJECT, false) }))).toBe(false);
    expect(isExpectedRefusal(ofList, refused({ url: url(OF_OBJECT, false) }))).toBe(true);
    expect(isExpectedRefusal(ofList, refused({ url: url(WARNINGS, false) }))).toBe(false);
    expect(isExpectedRefusal(ofList, refused({ url: url(OF_OBJECT) }))).toBe(false);
  });

  it("takes nothing by an expectation of a watch that names no selector, not even a watch with none", () => {
    const everyWatch: ExpectedRefusal[] = [{ frameHost: FRAME, page: PAGE, path: EVENTS, watch: true }];

    expect(isExpectedRefusal(everyWatch, refused({ url: url(OF_OBJECT) }))).toBe(false);
    expect(isExpectedRefusal(everyWatch, refused({ url: url(undefined) }))).toBe(false);
  });

  it("waits for the refusal of a list and for that of a watch apart, each by its selector", () => {
    const list = { path: EVENTS, fieldSelector: OF_OBJECT } as const;
    const watch = { ...list, watch: true } as const;
    const leftOut = (...urls: string[]) => urls.map((each) => `403 ${each}`);

    expect(refusalsNotSeen([list, watch], leftOut(url(OF_OBJECT, false)))).toEqual([watch]);
    expect(refusalsNotSeen([list, watch], leftOut(url(OF_OBJECT)))).toEqual([list]);
    expect(refusalsNotSeen([list, watch], leftOut(url(WARNINGS), url(WARNINGS, false)))).toEqual([list, watch]);
    expect(refusalsNotSeen([list, watch], leftOut(url(OF_OBJECT), url(OF_OBJECT, false)))).toEqual([]);
  });
});

// A refusal of the read of the providers names the selector of the label of a provider, which every list of the
// Deployments of that read carries (SPEC-0006, H15, "With a restricted identity"): a list of the Deployments with no
// selector, or with another, is no such refusal.
describe("the refusals of the read of the providers", () => {
  const DEPLOYMENTS = "/apis/apps/v1/deployments";
  const SELECTOR = "cluster.x-k8s.io/provider";
  const expected: ExpectedRefusal[] = [{ frameHost: FRAME, path: DEPLOYMENTS, labelSelector: SELECTOR }];
  const url = (query: string) => `https://${FRAME}/api-kube${DEPLOYMENTS}${query}`;

  it("leaves out the 403 of a list of the Deployments that carries the selector, on any page", () => {
    expect(
      isExpectedRefusal(expected, refused({ url: url(`?labelSelector=${encodeURIComponent(SELECTOR)}`), page: "/x" })),
    ).toBe(true);
  });

  it("counts the 403 of a list of the Deployments with no selector, or with another", () => {
    expect(isExpectedRefusal(expected, refused({ url: url("") }))).toBe(false);
    expect(isExpectedRefusal(expected, refused({ url: url("?labelSelector=app") }))).toBe(false);
  });
});

describe("the throttling that a session expects", () => {
  const SVELTOS: ExpectedThrottling[] = [{ frameHost: FRAME, groupSuffix: ".projectsveltos.io" }];
  const lists = (path: string) => `https://${FRAME}/api-kube${path}`;

  // A 429 of a GET of a list of the Sveltos extension, from the frame of the cluster.
  function throttled(change: Partial<FailedResponse> = {}): FailedResponse {
    return {
      status: "429",
      url: lists("/apis/config.projectsveltos.io/v1beta1/clusterconfigurations"),
      methods: ["GET"],
      page: "/extension/freelensapp--sveltos-extension/sveltos-clusters",
      ...change,
    };
  }

  it("leaves out the 429 of a GET of a group of the other extension, a list or a watch, from the frame, on any page", () => {
    expect(isExpectedThrottling(SVELTOS, throttled())).toBe(true);
    expect(
      isExpectedThrottling(
        SVELTOS,
        throttled({ url: lists("/apis/lib.projectsveltos.io/v1beta1/sveltosclusters?watch=1&resourceVersion=12") }),
      ),
    ).toBe(true);
    expect(isExpectedThrottling(SVELTOS, throttled({ page: PAGE }))).toBe(true);
  });

  it("counts a 429 of a group that this view reads, whatever the expectation, and of any other group", () => {
    const wide: ExpectedThrottling[] = [{ frameHost: FRAME, groupSuffix: ".io" }];

    expect(isExpectedThrottling(wide, throttled({ url: lists("/apis/cluster.x-k8s.io/v1beta2/clusters") }))).toBe(
      false,
    );
    expect(
      isExpectedThrottling(
        wide,
        throttled({ url: lists("/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/default/devclusters") }),
      ),
    ).toBe(false);
    expect(
      isExpectedThrottling(
        [{ frameHost: FRAME, groupSuffix: ".k8s.io" }],
        throttled({ url: lists("/apis/apiextensions.k8s.io/v1/customresourcedefinitions") }),
      ),
    ).toBe(false);
    expect(isExpectedThrottling(SVELTOS, throttled({ url: lists("/apis/cluster.x-k8s.io/v1beta2/clusters") }))).toBe(
      false,
    );
    expect(isExpectedThrottling(SVELTOS, throttled({ url: lists("/api/v1/namespaces") }))).toBe(false);
    expect(
      isExpectedThrottling(SVELTOS, throttled({ url: lists("/apis/apps/v1/namespaces/default/deployments") })),
    ).toBe(false);
  });

  it("counts every answer but a 429, a request that was not a GET alone, another frame, and an address outside the API", () => {
    expect(isExpectedThrottling(SVELTOS, throttled({ status: "403" }))).toBe(false);
    expect(isExpectedThrottling(SVELTOS, throttled({ methods: ["POST"] }))).toBe(false);
    expect(isExpectedThrottling(SVELTOS, throttled({ methods: [] }))).toBe(false);
    expect(
      isExpectedThrottling(
        SVELTOS,
        throttled({
          url: "https://ffff0000.renderer.freelens.app:9081/api-kube/apis/config.projectsveltos.io/v1beta1/clusterconfigurations",
        }),
      ),
    ).toBe(false);
    expect(
      isExpectedThrottling(
        SVELTOS,
        throttled({ url: `https://${FRAME}/apis/config.projectsveltos.io/v1beta1/clusterconfigurations` }),
      ),
    ).toBe(false);
  });
});

describe("the requests of the modules of Freelens dev that Chromium refuses for lack of resources", () => {
  const refusal = "Failed to load resource: net::ERR_INSUFFICIENT_RESOURCES";
  const module = (path: string) => `https://${FRAME}${path}`;

  it("are the refusals of a module that the dev server serves, as a load of the frame of a cluster met them in CI", () => {
    expect(
      isRefusedModuleLoad(
        refusal,
        module("/@fs/home/runner/work/x/freelens/packages/core/src/renderer/themes/active.injectable.ts"),
      ),
    ).toBe(true);
    expect(isRefusedModuleLoad(refusal, module("/@id/__x00__freelens-runtime-external:node:assert"))).toBe(true);
    expect(isRefusedModuleLoad(refusal, module("/@vite/client"))).toBe(true);
    expect(isRefusedModuleLoad(refusal, module("/node_modules/.vite/deps/react.js?v=0a1b2c3d"))).toBe(true);
  });

  it("are also the refusals of the four modules of a load outside the folders of the dev server: the entry of the renderer, the two sources beside it, and the runtime that the dev server adds", () => {
    expect(isRefusedModuleLoad(refusal, module("/index.ts"))).toBe(true);
    expect(isRefusedModuleLoad(refusal, module("/register-injectables.ts"))).toBe(true);
    expect(isRefusedModuleLoad(refusal, module("/node-env.injectable.ts"))).toBe(true);
    expect(isRefusedModuleLoad(refusal, module("/@react-refresh"))).toBe(true);
  });

  it("count a refusal of a source that is not at the root of the dev server, of a file at its root that is not a TypeScript source, and of a path that only starts as the runtime does", () => {
    expect(isRefusedModuleLoad(refusal, module("/api-kube/register-injectables.ts"))).toBe(false);
    expect(isRefusedModuleLoad(refusal, module("/extension/index.ts"))).toBe(false);
    expect(isRefusedModuleLoad(refusal, module("/renderer.js"))).toBe(false);
    expect(isRefusedModuleLoad(refusal, module("/index.html"))).toBe(false);
    expect(isRefusedModuleLoad(refusal, module("/@react-refresh/api-kube"))).toBe(false);
    expect(isRefusedModuleLoad(refusal, module("/@react"))).toBe(false);
  });

  it("count a refusal of another request, another failure of a module, and a message with no address", () => {
    expect(isRefusedModuleLoad(refusal, module("/api-kube/apis/cluster.x-k8s.io/v1beta2/clusters"))).toBe(false);
    expect(isRefusedModuleLoad(refusal, module("/extension/freelensapp--capi-extension/renderer.js"))).toBe(false);
    expect(
      isRefusedModuleLoad(
        "Failed to load resource: the server responded with a status of 502 (Bad Gateway)",
        module("/@fs/home/runner/work/x/freelens/packages/core/src/renderer/themes/active.injectable.ts"),
      ),
    ).toBe(false);
    expect(isRefusedModuleLoad(refusal, "")).toBe(false);
  });
});

// The session of the Machines on the real project deletes a Machine, which the development provider made a container of
// the machine that runs the session, and waits for its replacement: a network interface of that machine goes, another
// comes, and Chromium aborts the watches of the frame each time, as its first run on the real project met them.
describe("the watches that a change of the network aborts under a session that expects it", () => {
  const ABORTED = "Failed to load resource: net::ERR_NETWORK_CHANGED";
  const api = (path: string) => `https://${FRAME}/api-kube${path}`;
  const MACHINES = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machines";
  const WATCH = api(`${MACHINES}?watch=1&resourceVersion=2277&timeoutSeconds=600`);
  // The instant of the deletion and that at which the replacement was Running and the Cluster as before, 48.8 s later.
  const DELETED = 1_796_735_000_000;
  const REPLACED = DELETED + 48_800;
  const WAITING: ExpectedNetworkChange[] = [{ frameHost: FRAME, from: DELETED }];
  const WINDOW: ExpectedNetworkChange[] = [{ frameHost: FRAME, from: DELETED, until: REPLACED }];

  // A watch of the Machines of the namespace, from the frame of the cluster, aborted 10.7 s after the deletion.
  function aborted(change: Partial<FailedRequest> = {}): FailedRequest {
    return { text: ABORTED, url: WATCH, methods: ["GET"], at: DELETED + 10_700, ...change };
  }

  it("leaves out a watch of the frame that the change aborted in the window, both its instants included, of any kind that the frame follows, and while the session still waits", () => {
    expect(isExpectedNetworkChange(WINDOW, aborted())).toBe(true);
    expect(isExpectedNetworkChange(WINDOW, aborted({ at: DELETED }))).toBe(true);
    expect(isExpectedNetworkChange(WINDOW, aborted({ at: REPLACED }))).toBe(true);
    expect(isExpectedNetworkChange(WAITING, aborted({ at: REPLACED + 60_000 }))).toBe(true);
    expect(isExpectedNetworkChange(WINDOW, aborted({ methods: ["GET", "GET"] }))).toBe(true);
    for (const watch of [
      "/api/v1/namespaces?watch=1&resourceVersion=2276&timeoutSeconds=600",
      "/apis/apiextensions.k8s.io/v1/customresourcedefinitions?watch=1&resourceVersion=2276&timeoutSeconds=600",
      "/apis/apps/v1/deployments?watch=1&resourceVersion=2276&labelSelector=cluster.x-k8s.io%2Fprovider&timeoutSeconds=600",
      "/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/default/devmachines?watch=1&resourceVersion=2326&timeoutSeconds=600",
    ]) {
      expect(isExpectedNetworkChange(WINDOW, aborted({ url: api(watch) })), watch).toBe(true);
    }
  });

  it("counts the same error of a request that is not a watch: a list, a get, and an address that names a watch in another way", () => {
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: api(MACHINES) }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: api(`${MACHINES}?limit=500`) }))).toBe(false);
    expect(
      isExpectedNetworkChange(WINDOW, aborted({ url: api(`${MACHINES}/freelens-capi-md-md-0-abcde-fghij`) })),
    ).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: api(`${MACHINES}?watch=0&resourceVersion=2277`) }))).toBe(
      false,
    );
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: api(`${MACHINES}?watching=1`) }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: api(`${MACHINES}/watch=1`) }))).toBe(false);
  });

  it("counts the same error of a watch of another frame, of the root window, and of an address outside the API of the cluster", () => {
    const query = "?watch=1&resourceVersion=2277&timeoutSeconds=600";

    expect(
      isExpectedNetworkChange(
        WINDOW,
        aborted({ url: `https://ffff0000.renderer.freelens.app:9081/api-kube${MACHINES}${query}` }),
      ),
    ).toBe(false);
    expect(
      isExpectedNetworkChange(
        WINDOW,
        aborted({ url: `https://renderer.freelens.app:9081/api-kube${MACHINES}${query}` }),
      ),
    ).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: `https://${FRAME}${MACHINES}${query}` }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: `https://${FRAME}/@vite/client?watch=1` }))).toBe(false);
  });

  it("counts the same error of a watch of the frame before the deletion, after the window, and with no expectation", () => {
    expect(isExpectedNetworkChange(WINDOW, aborted({ at: DELETED - 1 }))).toBe(false);
    expect(isExpectedNetworkChange(WAITING, aborted({ at: DELETED - 1 }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ at: REPLACED + 1 }))).toBe(false);
    expect(isExpectedNetworkChange([], aborted())).toBe(false);
  });

  it("counts any other error of a watch of the frame in the window, a request that was not a GET alone, and a message with no address", () => {
    for (const text of [
      "Failed to load resource: net::ERR_INSUFFICIENT_RESOURCES",
      "Failed to load resource: net::ERR_CONNECTION_REFUSED",
      "Failed to load resource: net::ERR_NETWORK_CHANGED_AGAIN",
      "Failed to load resource: the server responded with a status of 403 (Forbidden)",
      "TypeError: Failed to fetch, after net::ERR_NETWORK_CHANGED",
      "",
    ]) {
      expect(isExpectedNetworkChange(WINDOW, aborted({ text })), text).toBe(false);
    }
    expect(isExpectedNetworkChange(WINDOW, aborted({ methods: ["PATCH"] }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ methods: ["GET", "DELETE"] }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ methods: [] }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: "" }))).toBe(false);
    expect(isExpectedNetworkChange(WINDOW, aborted({ url: "not an address" }))).toBe(false);
  });
});
