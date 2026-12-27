// The cases of SPEC-0006, "Tests", "In Freelens", the session of the controllers (P21), with no cluster: the three
// Deployments that it makes, the status that it expects the cluster to write on each (H20), and what it reads of the
// requests of the renderer for Deployments.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import {
  BOOTSTRAP_DEPLOYMENT,
  CONTROLLERS_NAMESPACE,
  CORE_DEPLOYMENT,
  controllerDeployment,
  controllerDeployments,
  deploymentRequests,
  detailsSay,
  hiddenStaleProblems,
  PROVIDER_LABEL,
  scaledDownProblems,
  staleCauseOf,
  statusProblems,
  UNLABELLED_DEPLOYMENT,
} from "../integration/__tests__/controllers-deployments";

interface Manifest {
  metadata: { name: string; namespace: string; labels: Record<string, string> };
  spec: { replicas: number; template: { spec: { nodeSelector: Record<string, string> } } };
}

function printed(items: object[]): string {
  return JSON.stringify({ apiVersion: "v1", kind: "List", items });
}

function status(name: string, available: string, reason: string, counts: object = {}) {
  return {
    metadata: { name },
    status: { ...counts, conditions: [{ type: "Available", status: available, reason }] },
  };
}

describe("the Deployments of the session of the controllers (SPEC-0006, P21)", () => {
  it("are three, in a namespace of the scripts that no state holds, one of cluster-api that no node takes, one of bootstrap-kubeadm scaled to none and one with no label of a provider", () => {
    const [core, bootstrap, unlabelled] = controllerDeployments() as unknown as Manifest[];

    expect(ownNamespaceProblem(CONTROLLERS_NAMESPACE)).toBeUndefined();
    expect([core, bootstrap, unlabelled].map((each) => each.metadata.namespace)).toEqual([
      CONTROLLERS_NAMESPACE,
      CONTROLLERS_NAMESPACE,
      CONTROLLERS_NAMESPACE,
    ]);
    expect(core.metadata.labels[PROVIDER_LABEL]).toBe("cluster-api");
    expect(core.spec.replicas).toBe(1);
    expect(Object.keys(core.spec.template.spec.nodeSelector)).toHaveLength(1);
    expect(bootstrap.metadata.labels[PROVIDER_LABEL]).toBe("bootstrap-kubeadm");
    expect(bootstrap.spec.replicas).toBe(0);
    expect(Object.hasOwn(unlabelled.metadata.labels, PROVIDER_LABEL)).toBe(false);
    expect(unlabelled.metadata.name).toBe(UNLABELLED_DEPLOYMENT);
  });

  it("carry the label of their session, and one that another session makes its namespace and its label, with the same Pod that no node takes (SPEC-0016)", () => {
    const label = "test-environment.freelens.app/session";
    const [core] = controllerDeployments() as unknown as Manifest[];
    const other = controllerDeployment("other", "addon-alpha", 0, {
      namespace: "freelens-capi-other",
      session: "other",
    }) as unknown as Manifest;

    for (const each of controllerDeployments() as unknown as Manifest[]) {
      expect(each.metadata.labels[label], each.metadata.name).toBe("controllers");
    }
    expect(other.metadata).toEqual({
      name: "other",
      namespace: "freelens-capi-other",
      labels: { [label]: "other", [PROVIDER_LABEL]: "addon-alpha" },
    });
    expect(other.spec.replicas).toBe(0);
    expect(other.spec.template.spec).toEqual(core.spec.template.spec);
  });

  it("are written by the cluster as H20 found, or the session fails before it reads a view", () => {
    const expected = [
      status(CORE_DEPLOYMENT, "False", "MinimumReplicasUnavailable", { unavailableReplicas: 1 }),
      status(BOOTSTRAP_DEPLOYMENT, "True", "MinimumReplicasAvailable"),
    ];

    expect(statusProblems(printed(expected))).toEqual([]);
    expect(statusProblems(printed([expected[0]]))).toEqual([`no Deployment ${BOOTSTRAP_DEPLOYMENT}`]);
    expect(
      statusProblems(printed([status(CORE_DEPLOYMENT, "True", "MinimumReplicasAvailable"), expected[1]])),
    ).toHaveLength(1);
    expect(
      statusProblems(
        printed([
          expected[0],
          status(BOOTSTRAP_DEPLOYMENT, "True", "MinimumReplicasAvailable", { availableReplicas: 1 }),
        ]),
      ),
    ).toHaveLength(1);
  });

  it("gives, scaled to none, the Deployment of cluster-api Available True with no available replica", () => {
    expect(scaledDownProblems(printed([status(CORE_DEPLOYMENT, "True", "MinimumReplicasAvailable")]))).toEqual([]);
    expect(scaledDownProblems(printed([status(CORE_DEPLOYMENT, "False", "MinimumReplicasUnavailable")]))).toHaveLength(
      1,
    );
  });

  it("reads the lists and the watches of the Deployments that the renderer sent, and those without the selector", () => {
    const frame = "https://0123.renderer.freelens.app:9081/api-kube";
    const selector = `labelSelector=${encodeURIComponent(PROVIDER_LABEL)}`;
    const requests = [
      { method: "GET", url: `${frame}/apis/apps/v1/deployments?${selector}` },
      {
        method: "GET",
        url: `${frame}/apis/apps/v1/deployments?watch=1&resourceVersion=7&${selector}&timeoutSeconds=600`,
      },
      { method: "GET", url: `${frame}/apis/apps/v1/namespaces/default/deployments` },
      { method: "GET", url: `${frame}/apis/cluster.x-k8s.io/v1beta2/machinedeployments` },
    ];
    const found = deploymentRequests(requests);

    expect(found.lists).toHaveLength(2);
    expect(found.watches).toHaveLength(1);
    expect(found.withoutSelector).toEqual([`${frame}/apis/apps/v1/namespaces/default/deployments`]);
  });
});

describe("what the session of the controllers reads of the views (SPEC-0006, P21)", () => {
  const CAUSE = "Controller not available, cluster-api: MinimumReplicasUnavailable";
  const TIME = "2026-12-01 20:31:07 +01:00";

  it("reads the words, the provider and the time of the cause in a tooltip, and the time of a read that is not followed", () => {
    expect(staleCauseOf(["Unhealthy", `Stale: ${CAUSE}, since ${TIME}`])).toEqual({
      words: CAUSE,
      since: TIME,
      readOnce: undefined,
    });
    expect(
      staleCauseOf([`Stale: ${CAUSE}, since ${TIME}, read once at 2026-12-01 20:33:00 +01:00, not followed`]),
    ).toEqual({
      words: CAUSE,
      since: TIME,
      readOnce: "2026-12-01 20:33:00 +01:00",
    });
    expect(staleCauseOf(["Stale: Controller not available, bootstrap-kubeadm: no replica runs"])).toEqual({
      words: "Controller not available, bootstrap-kubeadm: no replica runs",
      since: undefined,
      readOnce: undefined,
    });
    expect(staleCauseOf(["Stale: Paused, since 2026-12-01", "Healthy"])).toBeUndefined();
  });

  it("finds in the details the words and the time of the tooltip, and not another time or another reason", () => {
    const cause = { words: CAUSE, since: TIME, readOnce: undefined };

    expect(detailsSay(`stale ${CAUSE} since ${TIME}, 3m12s`, cause)).toBe(true);
    expect(detailsSay(`stale ${CAUSE} since 2026-12-01 20:31:08 +01:00, 3m12s`, cause)).toBe(false);
    expect(detailsSay(`stale Controller not available, cluster-api: no replica runs since ${TIME}, 3m12s`, cause)).toBe(
      false,
    );
    expect(detailsSay(`stale ${CAUSE}`, { ...cause, since: undefined })).toBe(false);
  });

  it("finds each stale node that the tree does not show as it opens, or shows collapsed", () => {
    const every = [
      { id: "cluster.x-k8s.io/Cluster/a", stale: true, expanded: "true" },
      { id: "controlplane.cluster.x-k8s.io/KubeadmControlPlane/a", stale: false, expanded: "true" },
      { id: "cluster.x-k8s.io/Machine/a-1", stale: true, expanded: "true" },
      { id: "bootstrap.cluster.x-k8s.io/KubeadmConfig/a-1", stale: true, expanded: null },
      { id: "infrastructure.cluster.x-k8s.io/DevCluster/a", stale: false, expanded: null },
    ];

    expect(hiddenStaleProblems(every, every)).toEqual([]);
    // The tree of a read of the providers that ended last: the Cluster alone expanded, for good (SPEC-0006, P20).
    expect(
      hiddenStaleProblems(
        [
          { id: "cluster.x-k8s.io/Cluster/a", stale: true, expanded: "true" },
          { id: "controlplane.cluster.x-k8s.io/KubeadmControlPlane/a", stale: false, expanded: "false" },
          { id: "infrastructure.cluster.x-k8s.io/DevCluster/a", stale: false, expanded: null },
        ],
        every,
      ),
    ).toEqual([
      "cluster.x-k8s.io/Machine/a-1 is stale, and not shown as the tree opens",
      "bootstrap.cluster.x-k8s.io/KubeadmConfig/a-1 is stale, and not shown as the tree opens",
    ]);
    expect(
      hiddenStaleProblems(
        [
          { id: "cluster.x-k8s.io/Cluster/a", stale: true, expanded: "true" },
          { id: "controlplane.cluster.x-k8s.io/KubeadmControlPlane/a", stale: false, expanded: "true" },
          { id: "cluster.x-k8s.io/Machine/a-1", stale: true, expanded: "false" },
        ],
        every.slice(0, 3),
      ),
    ).toEqual(["cluster.x-k8s.io/Machine/a-1 is stale, and collapsed as the tree opens"]);
  });
});
