// The cases of SPEC-0006, "Tests", "In Freelens", the session of the controllers (P21), with no cluster: the three
// Deployments that it makes, the status that it expects the cluster to write on each (H20), and what it reads of the
// requests of the renderer for Deployments.

import { describe, expect, it } from "vitest";
import { ownNamespaceProblem } from "../e2e/scripts/commands.mts";
import {
  BOOTSTRAP_DEPLOYMENT,
  CONTROLLERS_NAMESPACE,
  CORE_DEPLOYMENT,
  controllerDeployments,
  deploymentRequests,
  PROVIDER_LABEL,
  scaledDownProblems,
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
