import { describe, expect, it } from "vitest";
import {
  isQuiet,
  KAMAJI_GROUP,
  kamajiRequests,
  kubeadmConfigRequests,
  openWatches,
  QUIET_MILLISECONDS,
  requestLines,
  requestsBetween,
  requestsWithin,
  scaleRequests,
  secretRequests,
  v1beta1Requests,
  waitingWatches,
  watchedNamespaces,
} from "../integration/__tests__/request-checks";

import type { RecordedRequest } from "../integration/__tests__/request-checks";

// What the sessions decide of the requests of the renderer for the checks of "Safety" of SPEC-0028: the requests of
// `kamaji.clastix.io`, which the extension sends only while the Kamaji extension is enabled (P16), and the requests
// that read a Secret, which it never sends; and, for those of SPEC-0008, the requests for a kind of Cluster API at
// v1beta1 and those for the KubeadmConfigs, which the page of the Machines and the details of a Machine never send,
// read in the windows in which the frame shows them. And what they decide of its watches, for the budget of a page
// (SPEC-0004, P19): those that wait and those that are open, the namespaces that those of each kind cover, and whether
// the frame is quiet enough to read them. The addresses are those of a frame of a cluster, under the prefix of its API
// (freelens:packages/core/src/common/vars.ts:16).

const FRAME = "https://0123456789abcdef.renderer.freelens.app:9191/api-kube";
const NAMESPACE = "freelens-capi-kamaji-healthy";

function request(path: string, at = 0, method = "GET"): RecordedRequest {
  return { method, url: `${FRAME}${path}`, at };
}

describe("the requests of kamaji.clastix.io (SPEC-0028, P16, Safety)", () => {
  it("names the group of the kinds of Kamaji", () => {
    expect(KAMAJI_GROUP).toBe("kamaji.clastix.io");
  });

  it.each([
    [`/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAMESPACE}/tenantcontrolplanes`],
    [`/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAMESPACE}/tenantcontrolplanes?watch=1&resourceVersion=12`],
    [`/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAMESPACE}/tenantcontrolplanes/${NAMESPACE}`],
    ["/apis/kamaji.clastix.io/v1alpha1/tenantcontrolplanes?limit=500"],
    ["/apis/kamaji.clastix.io/v1alpha1/datastores"],
    ["/apis/kamaji.clastix.io/v1beta1/tenantcontrolplanes"],
    ["/apis/kamaji.clastix.io"],
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions/tenantcontrolplanes.kamaji.clastix.io"],
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions/datastores.kamaji.clastix.io"],
  ])("finds %s", (path) => {
    expect(kamajiRequests([request(path)])).toHaveLength(1);
  });

  it.each([
    // The KamajiControlPlanes are of the group of the control planes of Cluster API, which the views always read.
    [`/apis/controlplane.cluster.x-k8s.io/v1alpha2/namespaces/${NAMESPACE}/kamajicontrolplanes`],
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions/kamajicontrolplanes.controlplane.cluster.x-k8s.io"],
    // The list of every definition, which the host sends as a frame starts.
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions?limit=500"],
    [`/apis/cluster.x-k8s.io/v1beta2/namespaces/${NAMESPACE}/clusters`],
    ["/apis/kamaji.clastix.io.example.com/v1/things"],
    ["/apis/other-kamaji.clastix.io/v1/things"],
    [`/api/v1/namespaces/${NAMESPACE}/configmaps/kamaji.clastix.io`],
  ])("finds none in %s", (path) => {
    expect(kamajiRequests([request(path)])).toEqual([]);
  });

  it("keeps the requests that it finds as they were recorded, in their order", () => {
    const tenants = request(`/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAMESPACE}/tenantcontrolplanes`, 2);
    const stores = request("/apis/kamaji.clastix.io/v1alpha1/datastores", 5);

    expect(kamajiRequests([request("/apis/cluster.x-k8s.io/v1beta2/clusters", 1), tenants, stores])).toEqual([
      tenants,
      stores,
    ]);
  });

  it("reads an address that is no URL as a path", () => {
    expect(kamajiRequests([{ method: "GET", url: "/apis/kamaji.clastix.io/v1alpha1/datastores", at: 0 }])).toHaveLength(
      1,
    );
  });
});

describe("the requests that read a Secret (SPEC-0028, Safety)", () => {
  it.each([
    [`/api/v1/namespaces/${NAMESPACE}/secrets`],
    [`/api/v1/namespaces/${NAMESPACE}/secrets?limit=500`],
    [`/api/v1/namespaces/${NAMESPACE}/secrets?watch=1`],
    [`/api/v1/namespaces/${NAMESPACE}/secrets/${NAMESPACE}-admin-kubeconfig`],
    ["/api/v1/secrets"],
    ["/api/v1/secrets?limit=500"],
  ])("finds %s", (path) => {
    expect(secretRequests([request(path)])).toHaveLength(1);
  });

  it.each([
    [`/api/v1/namespaces/${NAMESPACE}/configmaps`],
    [`/api/v1/namespaces/secrets`],
    ["/api/v1/namespaces/secrets/pods"],
    [`/apis/kamaji.clastix.io/v1alpha1/namespaces/${NAMESPACE}/tenantcontrolplanes`],
    [`/api/v1/namespaces/${NAMESPACE}/secretsmanagers`],
    ["/apis/external-secrets.io/v1/externalsecrets"],
  ])("finds none in %s", (path) => {
    expect(secretRequests([request(path)])).toEqual([]);
  });

  it("finds a write of a Secret too, whatever its method", () => {
    expect(secretRequests([request(`/api/v1/namespaces/${NAMESPACE}/secrets`, 0, "POST")])).toHaveLength(1);
  });
});

describe("the requests at v1beta1 of Cluster API (SPEC-0008, Safety)", () => {
  const MACHINES = "freelens-capi-healthy";

  it.each([
    [`/apis/cluster.x-k8s.io/v1beta1/namespaces/${MACHINES}/machines`],
    [`/apis/cluster.x-k8s.io/v1beta1/namespaces/${MACHINES}/machines?watch=1&resourceVersion=12`],
    [`/apis/cluster.x-k8s.io/v1beta1/namespaces/${MACHINES}/machines/freelens-capi-healthy-d2lgq-zqlcx`],
    ["/apis/cluster.x-k8s.io/v1beta1/machines?limit=500"],
    [`/apis/infrastructure.cluster.x-k8s.io/v1beta1/namespaces/${MACHINES}/devmachines`],
    [`/apis/controlplane.cluster.x-k8s.io/v1beta1/namespaces/${MACHINES}/kubeadmcontrolplanes?watch=1`],
    ["/apis/bootstrap.cluster.x-k8s.io/v1beta1/kubeadmconfigs"],
  ])("finds %s", (path) => {
    expect(v1beta1Requests([request(path)])).toHaveLength(1);
  });

  it.each([
    [`/apis/cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/machines`],
    ["/apis/cluster.x-k8s.io/v1beta2/machines?watch=1"],
    [`/apis/infrastructure.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/devmachines`],
    // Another group, at v1beta1.
    ["/apis/policy/v1beta1/poddisruptionbudgets"],
    ["/apis/kamaji.clastix.io/v1beta1/tenantcontrolplanes"],
    ["/apis/cluster.x-k8s.io.example.com/v1beta1/things"],
    // The discovery of a group version, which names no kind.
    ["/apis/cluster.x-k8s.io/v1beta1"],
    // A definition read by its name, at the version of the API of the definitions.
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions/devmachines.infrastructure.cluster.x-k8s.io"],
    [`/api/v1/namespaces/${MACHINES}/configmaps/v1beta1`],
  ])("finds none in %s", (path) => {
    expect(v1beta1Requests([request(path)])).toEqual([]);
  });
});

describe("the requests for the KubeadmConfigs (SPEC-0008, Safety)", () => {
  const MACHINES = "freelens-capi-healthy";

  it.each([
    [`/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/kubeadmconfigs`],
    [`/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/kubeadmconfigs?watch=1&resourceVersion=3`],
    [
      `/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/kubeadmconfigs/freelens-capi-healthy-d2lgq-zqlcx`,
    ],
    ["/apis/bootstrap.cluster.x-k8s.io/v1beta2/kubeadmconfigs?limit=500"],
    ["/apis/bootstrap.cluster.x-k8s.io/v1beta1/kubeadmconfigs"],
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions/kubeadmconfigs.bootstrap.cluster.x-k8s.io"],
  ])("finds %s", (path) => {
    expect(kubeadmConfigRequests([request(path)])).toHaveLength(1);
  });

  it.each([
    [`/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/kubeadmconfigtemplates`],
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions/kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io"],
    [`/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/kubeadmcontrolplanes`],
    [`/apis/cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/machines`],
    // The list of every definition, which the host sends as a frame starts.
    ["/apis/apiextensions.k8s.io/v1/customresourcedefinitions?limit=500"],
    [`/api/v1/namespaces/${MACHINES}/configmaps/kubeadmconfigs`],
    // A plural of another kind that starts with the same letters.
    [`/apis/bootstrap.cluster.x-k8s.io/v1beta2/namespaces/${MACHINES}/kubeadmconfigsnapshots`],
  ])("finds none in %s", (path) => {
    expect(kubeadmConfigRequests([request(path)])).toEqual([]);
  });
});

describe("the requests for the scale subresource (SPEC-0010, Safety)", () => {
  const POOL = "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-machine-pools/machinepools/a-pool";

  it.each([
    ["GET", `${POOL}/scale`],
    ["PATCH", `${POOL}/scale`],
    ["PUT", `${POOL}/scale/`],
    ["GET", `${POOL}/scale?timeout=30s`],
    ["GET", "/apis/controlplane.cluster.x-k8s.io/v1beta2/namespaces/healthy/kubeadmcontrolplanes/a-plane/scale"],
  ])("finds %s %s", (method, path) => {
    expect(scaleRequests([request(path, 0, method)])).toHaveLength(1);
  });

  it.each([
    [POOL],
    [`${POOL}/status`],
    // An object whose name is scale, and its status.
    ["/apis/cluster.x-k8s.io/v1beta2/namespaces/healthy/machinepools/scale"],
    ["/apis/cluster.x-k8s.io/v1beta2/namespaces/healthy/machinepools/scale/status"],
    // The word in a query alone.
    ["/apis/cluster.x-k8s.io/v1beta2/machinepools?fieldSelector=metadata.name/scale"],
    // Another group, and one that only starts as that of the project.
    ["/apis/apps/v1/namespaces/healthy/deployments/a-deployment/scale"],
    ["/apis/cluster.x-k8s.io.example.com/v1/namespaces/healthy/things/a-thing/scale"],
    ["/apis/mycluster.x-k8s.io/v1/namespaces/healthy/things/a-thing/scale"],
  ])("finds none in %s", (path) => {
    expect(scaleRequests([request(path)])).toEqual([]);
  });
});

describe("the window of a check, and its report", () => {
  const requests = [1, 2, 3, 4, 5].map((at) => request("/apis/kamaji.clastix.io/v1alpha1/datastores", at));

  it("takes the requests sent within any of several windows, their ends included, and on from a window with no end", () => {
    expect(
      requestsWithin(requests, [
        { from: 1, to: 1 },
        { from: 3, to: 4 },
      ]).map((each) => each.at),
    ).toEqual([1, 3, 4]);
    expect(requestsWithin(requests, [{ from: 2, to: 2 }, { from: 4 }]).map((each) => each.at)).toEqual([2, 4, 5]);
    expect(requestsWithin(requests, [])).toEqual([]);
  });

  it("takes the requests sent from a moment on, that moment included", () => {
    expect(requestsBetween(requests, 3).map((each) => each.at)).toEqual([3, 4, 5]);
  });

  it("takes the requests sent between two moments, both included", () => {
    expect(requestsBetween(requests, 2, 4).map((each) => each.at)).toEqual([2, 3, 4]);
    expect(requestsBetween(requests, 6, 9)).toEqual([]);
  });

  it("takes the watches that still wait, with no answer and no failure, and no list and no watch that started or was aborted", () => {
    const watch = "/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/machines?watch=1&resourceVersion=12";
    const waiting = request(watch, 1);
    const sent = [
      waiting,
      { ...request(watch, 2), answered: 3 },
      { ...request(watch, 4), failed: 5 },
      request("/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/machines", 6),
      request("/apis/cluster.x-k8s.io/v1beta2/namespaces/freelens-capi-healthy/machines?limit=1", 7),
    ];

    expect(waitingWatches(sent)).toEqual([waiting]);
    expect(waitingWatches([])).toEqual([]);
  });

  it("writes each request on a line, with its method and its address", () => {
    expect(requestLines([request("/api/v1/secrets", 0), request("/api/v1/secrets", 1, "POST")])).toBe(
      `GET ${FRAME}/api/v1/secrets\nPOST ${FRAME}/api/v1/secrets`,
    );
  });
});

describe("the watches of a page (SPEC-0004, P19)", () => {
  const MACHINES = "/apis/cluster.x-k8s.io/v1beta2/machines";
  const inNamespace = (namespace: string, plural = "machines") =>
    `/apis/cluster.x-k8s.io/v1beta2/namespaces/${namespace}/${plural}`;
  const watch = (path: string, at = 0) => request(`${path}?watch=1&resourceVersion=12&timeoutSeconds=600`, at);

  it("takes as open the watches that were answered, and none that waits, failed or ended, nor a list", () => {
    const open = { ...watch(MACHINES, 1), answered: 2 };
    const sent = [
      open,
      watch(inNamespace("one"), 3),
      { ...watch(inNamespace("two"), 4), failed: 5 },
      // A watch that the renderer aborted once its answer had come, as at a change of the filter.
      { ...watch(inNamespace("three"), 6), answered: 7, failed: 8 },
      { ...watch(inNamespace("four"), 9), answered: 10, finished: 11 },
      { ...request(MACHINES, 12), answered: 13 },
    ];

    expect(openWatches(sent)).toEqual([open]);
    expect(openWatches([])).toEqual([]);
  });

  it("gives the namespaces that the watches of each kind cover, by the path of its list over the whole cluster", () => {
    expect(
      watchedNamespaces([
        watch(inNamespace("one")),
        watch(inNamespace("two")),
        // Two watches of one namespace are both there, and the list of a kind, or a namespace of its name, is none.
        watch(inNamespace("one")),
        request(inNamespace("three")),
        watch(inNamespace("machines", "clusters")),
        watch(MACHINES.replace("machines", "machinesets")),
        watch("/api/v1/namespaces"),
        watch("/api/v1/namespaces/one/events"),
        // The address of no kind: the frame itself, asked with the parameter of a watch.
        watch("/version"),
      ]),
    ).toEqual({
      "/apis/cluster.x-k8s.io/v1beta2/machines": ["one", "two", "one"],
      "/apis/cluster.x-k8s.io/v1beta2/clusters": ["machines"],
      "/apis/cluster.x-k8s.io/v1beta2/machinesets": [""],
      "/api/v1/namespaces": [""],
      "/api/v1/events": ["one"],
    });
    expect(watchedNamespaces([])).toEqual({});
  });

  it("takes the frame as quiet once it has sent nothing for as long as it asks, since the moment itself with no request", () => {
    const list = { ...request(MACHINES, 100), answered: 150 };

    expect(isQuiet([], 100, 100 + QUIET_MILLISECONDS)).toBe(true);
    expect(isQuiet([], 100, 99 + QUIET_MILLISECONDS)).toBe(false);
    expect(isQuiet([list], 50, 100 + QUIET_MILLISECONDS)).toBe(true);
    expect(isQuiet([list], 50, 99 + QUIET_MILLISECONDS)).toBe(false);
  });

  it("does not take the frame as quiet while a list waits for its answer, and does while a watch alone does", () => {
    const now = 100 + QUIET_MILLISECONDS;

    expect(isQuiet([request(MACHINES, 60)], 50, now)).toBe(false);
    expect(isQuiet([{ ...request(MACHINES, 60), failed: 70 }], 50, now)).toBe(true);
    expect(isQuiet([watch(MACHINES, 60)], 50, now)).toBe(true);
    // A request sent before the moment holds nothing back, whatever became of it.
    expect(isQuiet([request(MACHINES, 40)], 50, now)).toBe(true);
  });
});
