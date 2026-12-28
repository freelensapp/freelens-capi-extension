// The refusals and the throttling that a session expects, with no app (SPEC-0004, P23, P29, "Notes and deviations"):
// which 403 and which 429 that Chromium reports the error collector leaves out, and which refusals a step waited for
// and never saw, those of the lists of the events that the details of the host send among them; which refusals of a
// request for lack of resources are of a module of Freelens dev (SPEC-0005, "Notes and deviations"); and which watches
// that a change of the network aborts a session leaves out (SPEC-0008, "With the real project"). And the 404 of the one
// `get` of a template that is not there, which a step expects by its path (SPEC-0011, P13); and the answer to a write
// that a step makes and that is no success (SPEC-0018, "Tests").

import { describe, expect, it } from "vitest";
import {
  ExpectedAnswers,
  isExpectedNetworkChange,
  isExpectedNoMetrics,
  isExpectedNotFound,
  isExpectedRefusal,
  isExpectedThrottling,
  isExpectedWriteAnswer,
  isMetricsOfHost,
  isRefusedModuleLoad,
  refusalsNotSeen,
  selectedListsNotRefused,
} from "../integration/__tests__/expected-refusals";

import type {
  ExpectedNetworkChange,
  ExpectedNotFound,
  ExpectedRefusal,
  ExpectedThrottling,
  ExpectedWriteAnswer,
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

// The page of the control planes asks once for the KubeadmControlPlaneTemplate that its address names, and the cluster
// answers 404 for one that is not there (SPEC-0011, P13): the step that opens it names the object, and nothing else of
// the session is left out for it.
describe("the 404 of an object that is not there, which a step expects", () => {
  const TEMPLATES =
    "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/kubeadmcontrolplanetemplates";
  const TEMPLATE = `${TEMPLATES}/not-there`;
  const CONTROL_PLANES = "/extension/freelensapp--capi-extension/control-planes";
  const expected: ExpectedNotFound[] = [{ frameHost: FRAME, page: CONTROL_PLANES, path: TEMPLATE }];
  const missing = (change: Partial<FailedResponse> = {}): FailedResponse => ({
    status: "404",
    url: `https://${FRAME}/api-kube${TEMPLATE}`,
    methods: ["GET"],
    page: CONTROL_PLANES,
    ...change,
  });

  it("is left out for a GET of that object alone, from its frame and on its page", () => {
    expect(isExpectedNotFound(expected, missing())).toBe(true);
    expect(isExpectedNotFound(expected, missing({ methods: ["GET", "GET"] }))).toBe(true);
    expect(isExpectedNotFound([], missing())).toBe(false);
  });

  it.each<[string, Partial<FailedResponse>]>([
    ["another page", { page: PAGE }],
    ["no page known", { page: undefined }],
    ["another frame", { url: `https://ffff0000.renderer.freelens.app:9081/api-kube${TEMPLATE}` }],
    ["another object", { url: `https://${FRAME}/api-kube${TEMPLATE}-2` }],
    ["the list of the kind", { url: `https://${FRAME}/api-kube${TEMPLATES}` }],
    ["a query", { url: `https://${FRAME}/api-kube${TEMPLATE}?limit=500` }],
    ["a watch", { url: `https://${FRAME}/api-kube${TEMPLATE}?watch=1` }],
    ["an address outside the API of the cluster", { url: `https://${FRAME}${TEMPLATE}` }],
    ["no address", { url: "not an address" }],
    ["a refusal", { status: "403" }],
    ["an error of the API server", { status: "500" }],
    ["a request that is no GET", { methods: ["POST"] }],
    ["a GET beside another verb", { methods: ["GET", "DELETE"] }],
    ["a request that the renderer was not seen to send", { methods: [] }],
  ])("is counted for %s", (_what, change) => {
    expect(isExpectedNotFound(expected, missing(change))).toBe(false);
  });

  it.each([
    ["a list", TEMPLATES],
    ["a list of every namespace", "/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanetemplates"],
  ])(
    "is counted for %s even when a step names its path: a kind that is not served is no object that is not there",
    (_what, path) => {
      expect(
        isExpectedNotFound(
          [{ frameHost: FRAME, page: CONTROL_PLANES, path }],
          missing({ url: `https://${FRAME}/api-kube${path}` }),
        ),
      ).toBe(false);
    },
  );

  it("is no refusal, and gives the paths that a step waited for and never saw as the refusals do", () => {
    expect(isExpectedRefusal([{ frameHost: FRAME, page: CONTROL_PLANES, path: TEMPLATE }], missing())).toBe(false);
    expect(refusalsNotSeen([TEMPLATE], [])).toEqual([TEMPLATE]);
    expect(refusalsNotSeen([TEMPLATE], [`404 https://${FRAME}/api-kube${TEMPLATE}`])).toEqual([]);
  });
});

// The details of a Deployment in the host ask for the metrics of its pods, and a cluster with no metrics server answers 404
// (SPEC-0016, "Notes and deviations"): the walk on the demo cluster opens one from the details of a provider.
describe("the 404 of the metrics of the host, which a session expects of a cluster that has no metrics server", () => {
  const METRICS = `https://${FRAME}/api-kube/apis/metrics.k8s.io/v1beta1/namespaces/capd-system/pods?limit=500`;
  const notServed = (change: Partial<FailedResponse> = {}): FailedResponse => ({
    status: "404",
    url: METRICS,
    methods: ["GET"],
    page: "/deployments",
    ...change,
  });

  it("is left out for a GET of that group alone, from the frame that the session names, on any page", () => {
    expect(isExpectedNoMetrics([FRAME], notServed())).toBe(true);
    expect(isExpectedNoMetrics([FRAME], notServed({ page: undefined, methods: ["GET", "GET"] }))).toBe(true);
    expect(isExpectedNoMetrics([], notServed())).toBe(false);
  });

  it.each<[string, Partial<FailedResponse>]>([
    ["another frame", { url: METRICS.replace(FRAME, "ffff0000.renderer.freelens.app:9081") }],
    ["another group", { url: METRICS.replace("metrics.k8s.io", "cluster.x-k8s.io") }],
    [
      "a group whose name ends with that of the metrics",
      { url: METRICS.replace("metrics.k8s.io", "x.metrics.k8s.io") },
    ],
    ["an address outside the API of the cluster", { url: METRICS.replace("/api-kube", "") }],
    ["no address", { url: "not an address" }],
    ["a refusal", { status: "403" }],
    ["an error of the API server", { status: "500" }],
    ["a request that is no GET", { methods: ["POST"] }],
    ["a GET beside another verb", { methods: ["GET", "DELETE"] }],
    ["a request that the renderer was not seen to send", { methods: [] }],
  ])("is counted for %s", (_what, change) => {
    expect(isExpectedNoMetrics([FRAME], notServed(change))).toBe(false);
  });

  it("is told by its address alone where the walk counts the objects that a reference did not find", () => {
    expect(isMetricsOfHost(METRICS)).toBe(true);
    expect(isMetricsOfHost(METRICS.replace("metrics.k8s.io", "apps"))).toBe(false);
    expect(isMetricsOfHost("not an address")).toBe(false);
  });
});

// A MachineDeployment that a step scales, and the refusals of its PATCH that a step can expect.
const WRITTEN = "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-actions/machinedeployments/workers";
const WRITES: ExpectedWriteAnswer[] = [{ frameHost: FRAME, method: "PATCH", path: WRITTEN, status: "422" }];

function unwritten(change: Partial<FailedResponse> = {}): FailedResponse {
  return { status: "422", url: `https://${FRAME}/api-kube${WRITTEN}`, methods: ["PATCH"], page: PAGE, ...change };
}

describe("the answer to a write that is no success, which a step expects (SPEC-0018, Tests)", () => {
  it("is left out by its method, its path and its status, on any page, also with the GET that the module of the writes sends after it", () => {
    expect(isExpectedWriteAnswer(WRITES, unwritten())).toBe(true);
    expect(isExpectedWriteAnswer(WRITES, unwritten({ page: undefined }))).toBe(true);
    expect(isExpectedWriteAnswer(WRITES, unwritten({ methods: ["GET", "PATCH", "GET"] }))).toBe(true);
  });

  it.each<[string, Partial<FailedResponse>]>([
    ["another status", { status: "500" }],
    ["another method", { methods: ["POST"] }],
    ["a GET alone", { methods: ["GET"] }],
    ["another verb beside it", { methods: ["PATCH", "DELETE"] }],
    ["a request that the renderer was not seen to send", { methods: [] }],
    ["another object", { url: `https://${FRAME}/api-kube${WRITTEN}-2` }],
    ["a subresource of the object", { url: `https://${FRAME}/api-kube${WRITTEN}/scale` }],
    ["a query", { url: `https://${FRAME}/api-kube${WRITTEN}?dryRun=All` }],
    ["another frame", { url: `https://ffff0000.renderer.freelens.app:9081/api-kube${WRITTEN}` }],
    ["an address outside the API of the cluster", { url: `https://${FRAME}${WRITTEN}` }],
    ["no address", { url: "not an address" }],
  ])("is counted for %s", (_what, change) => {
    expect(isExpectedWriteAnswer(WRITES, unwritten(change))).toBe(false);
  });

  it("of a dry run is told from that of its create by the query alone (SPEC-0024, P8)", () => {
    const created = { frameHost: FRAME, method: "POST", path: WRITTEN, status: "409" } as const;
    const checked = { ...created, query: "?dryRun=All" };
    const url = `https://${FRAME}/api-kube${WRITTEN}`;
    const answer = { status: "409", methods: ["POST"] };

    expect(isExpectedWriteAnswer([checked], unwritten({ ...answer, url: `${url}?dryRun=All` }))).toBe(true);
    expect(isExpectedWriteAnswer([checked], unwritten({ ...answer, url }))).toBe(false);
    expect(isExpectedWriteAnswer([created], unwritten({ ...answer, url }))).toBe(true);
    expect(isExpectedWriteAnswer([created], unwritten({ ...answer, url: `${url}?dryRun=All` }))).toBe(false);
  });

  it("is left out while its step runs alone, in a list apart from that of the refusals", () => {
    const answers = new ExpectedAnswers();
    const response = unwritten();

    expect(answers.leavesOut(response, response.url)).toBe(false);

    const end = answers.expectWriteAnswers(WRITES);

    expect(answers.leavesOut(response, response.url)).toBe(true);
    end();
    expect(answers.leavesOut(response, response.url)).toBe(false);
    expect(answers.writeAnswersLeftOut).toEqual([`422 ${response.url}`]);
    expect(answers.refusalsLeftOut).toEqual([]);
    expect(answers.notFoundLeftOut).toEqual([]);
  });
});

describe("an answer to a DELETE that a step expects (SPEC-0026, F2)", () => {
  const CLUSTER = "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-deletion/clusters/again";
  const CONFLICT: ExpectedWriteAnswer = { frameHost: FRAME, method: "DELETE", path: CLUSTER, status: "409" };
  const conflict = (change: Partial<FailedResponse> = {}): FailedResponse => ({
    status: "409",
    url: `https://${FRAME}/api-kube${CLUSTER}`,
    methods: ["DELETE"],
    page: PAGE,
    ...change,
  });

  it("is left out at the path of its object, also where the frame reads the same object", () => {
    expect(isExpectedWriteAnswer([CONFLICT], conflict())).toBe(true);
    expect(isExpectedWriteAnswer([CONFLICT], conflict({ methods: ["GET", "DELETE"] }))).toBe(true);
    expect(isExpectedWriteAnswer([], conflict())).toBe(false);
  });

  it.each<[string, Partial<FailedResponse>]>([
    ["another status", { status: "500" }],
    ["another object", { url: `https://${FRAME}/api-kube${CLUSTER}-2` }],
    ["a path with a query, which no DELETE of the extension has", { url: `https://${FRAME}/api-kube${CLUSTER}?x=1` }],
    ["another frame", { url: `https://ffff0000.renderer.freelens.app:9081/api-kube${CLUSTER}` }],
    ["a GET alone", { methods: ["GET"] }],
    ["a PATCH of the same object", { methods: ["PATCH"] }],
    ["a DELETE beside a PATCH, one of which nobody expects", { methods: ["DELETE", "PATCH"] }],
    ["no address", { url: "not an address" }],
  ])("is counted for %s", (_what, change) => {
    expect(isExpectedWriteAnswer([CONFLICT], conflict(change))).toBe(false);
  });

  it("is kept apart from the refusals and from the 404s, and no more once the step ended", () => {
    const answers = new ExpectedAnswers();
    const ends = answers.expectWriteAnswers([CONFLICT]);

    expect(answers.leavesOut(conflict(), conflict().url)).toBe(true);
    ends();
    expect(answers.leavesOut(conflict(), conflict().url)).toBe(false);
    expect(answers.writeAnswersLeftOut).toEqual([`409 ${conflict().url}`]);
    expect([...answers.refusalsLeftOut, ...answers.notFoundLeftOut]).toEqual([]);
  });
});

describe("the answers that the steps of a session expect, as the error collector takes them", () => {
  const MISSING =
    "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/kubeadmcontrolplanetemplates/not-there";
  const SVELTOS = "/apis/config.projectsveltos.io/v1beta1/clustersummaries";
  const answer = (status: string, path: string): [FailedResponse, string] => {
    const url = `https://${FRAME}/api-kube${path}`;

    return [{ status, url, methods: ["GET"], page: PAGE }, url];
  };
  const notFound = answer("404", MISSING);
  const refusal = answer("403", LIST);
  const throttled = answer("429", SVELTOS);
  const noMetrics = answer("404", "/apis/metrics.k8s.io/v1beta1/namespaces/capd-system/pods");

  it("leave out nothing before a step expects it, nor once the step ended, and keep what they left out", () => {
    const answers = new ExpectedAnswers();
    const every = [notFound, refusal, throttled, noMetrics];

    expect(every.map((each) => answers.leavesOut(...each))).toEqual([false, false, false, false]);

    const ends = [
      answers.expectNotFound([{ frameHost: FRAME, page: PAGE, path: MISSING }]),
      answers.expectRefusals(EXPECTED),
      answers.expectThrottling([{ frameHost: FRAME, groupSuffix: ".projectsveltos.io" }]),
      answers.expectNoMetrics(FRAME),
    ];

    expect(every.map((each) => answers.leavesOut(...each))).toEqual([true, true, true, true]);
    for (const end of ends) end();
    expect(every.map((each) => answers.leavesOut(...each))).toEqual([false, false, false, false]);

    // The 404s in a list of their own, so that a check of the refusals never counts one.
    expect(answers.notFoundLeftOut).toEqual([`404 ${notFound[1]}`, `404 ${noMetrics[1]}`]);
    expect(answers.refusalsLeftOut).toEqual([`403 ${refusal[1]}`, `429 ${throttled[1]}`]);
  });

  it("are those of a step still when another that expects the same ends", () => {
    const answers = new ExpectedAnswers();
    const expected = [{ frameHost: FRAME, page: PAGE, path: MISSING }];
    const first = answers.expectNotFound(expected);

    answers.expectNotFound(expected);
    first();
    expect(answers.leavesOut(...notFound)).toBe(true);
  });
});
