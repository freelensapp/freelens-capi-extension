import { describe, expect, it } from "vitest";
import {
  KAMAJI_GROUP,
  kamajiRequests,
  requestLines,
  requestsBetween,
  secretRequests,
} from "../integration/__tests__/request-checks";

import type { RecordedRequest } from "../integration/__tests__/request-checks";

// What the sessions decide of the requests of the renderer for the checks of "Safety" of SPEC-0028: the requests of
// `kamaji.clastix.io`, which the extension sends only while the Kamaji extension is enabled (P16), and the requests
// that read a Secret, which it never sends. The addresses are those of a frame of a cluster, under the prefix of its
// API (freelens:packages/core/src/common/vars.ts:16).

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

describe("the window of a check, and its report", () => {
  const requests = [1, 2, 3, 4, 5].map((at) => request("/apis/kamaji.clastix.io/v1alpha1/datastores", at));

  it("takes the requests sent from a moment on, that moment included", () => {
    expect(requestsBetween(requests, 3).map((each) => each.at)).toEqual([3, 4, 5]);
  });

  it("takes the requests sent between two moments, both included", () => {
    expect(requestsBetween(requests, 2, 4).map((each) => each.at)).toEqual([2, 3, 4]);
    expect(requestsBetween(requests, 6, 9)).toEqual([]);
  });

  it("writes each request on a line, with its method and its address", () => {
    expect(requestLines([request("/api/v1/secrets", 0), request("/api/v1/secrets", 1, "POST")])).toBe(
      `GET ${FRAME}/api/v1/secrets\nPOST ${FRAME}/api/v1/secrets`,
    );
  });
});
