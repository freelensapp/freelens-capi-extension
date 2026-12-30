/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The pause of the rollouts of a MachineDeployment as the sessions read it (SPEC-0019, P7, "Tests", D4 and R3): the test ids
// of its row and of its two buttons, what each step expects of a request, of the confirmation and of the object read back,
// and the objects that the step on the real project makes, as pure functions, which `test/rollout-pause-checks.test.ts`
// checks with no cluster. The words are written by hand and never taken from those of the views. The pause of a whole
// Cluster is in `pause-checks.ts`.

import { restartedPath, restartReview } from "./actions-restart-checks";
import { API_KUBE_PREFIX } from "./expected-refusals";
import { changedBesidePause, expectedPausePatch, formsOf } from "./pause-checks";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";
import type { NamedRequest, PauseVerb } from "./pause-checks";

type Fields = Record<string, any>;

/** The row Rollouts: its words before the button, those under it, which are there only when there are, and the button. */
export const ROLLOUTS_VALUE = "capi-machine-deployment-rollouts-value";
export const ROLLOUTS_REMARKS = "capi-machine-deployment-rollouts-remarks";
export const PAUSE_ROLLOUTS = "capi-pause-rollouts";
export const RESUME_ROLLOUTS = "capi-resume-rollouts";

// The field

/** `spec.paused` of a MachineDeployment as the API server has it; null for one that is not set. */
export function rolloutsFieldOf(object: KubeObject): boolean | null {
  return formsOf(object).field;
}

/** The line of "What is written" of an action, from the field that the MachineDeployment has. */
export function writtenRollouts(verb: PauseVerb, object: KubeObject): string {
  return `spec.paused: ${rolloutsFieldOf(object) ?? "not set"} -> ${verb === "pause" ? "true" : "not set"}`;
}

/**
 * What differs between a MachineDeployment before a step and after it, but `spec.paused`; none when all is well. Its own
 * annotation, which pauses it whole and which neither action writes, counts (P7).
 */
export function changedBesideRollouts(before: KubeObject, after: KubeObject): readonly string[] {
  return [
    ...changedBesidePause(before, after),
    ...(formsOf(before).annotation === formsOf(after).annotation ? [] : ["the annotation of the pause changed"]),
  ];
}

// The requests

const targetOf = ({ metadata }: KubeObject) =>
  ({ kind: "MachineDeployment", namespace: String(metadata.namespace), name: metadata.name }) as const;

/** The path of a MachineDeployment in the API of the cluster. */
export function pathOfRollouts(object: KubeObject): string {
  return restartedPath(targetOf(object));
}

/** The question about the permission that the confirmation of either action asks once as it opens (P8; SPEC-0018, G6). */
export function reviewOfRollouts(object: KubeObject): NamedRequest {
  return restartReview(targetOf(object));
}

/** The operations of the one PATCH of an action, from the field that the MachineDeployment has ("The requests"). */
export function patchOfRollouts(verb: PauseVerb, object: KubeObject): readonly unknown[] {
  // The two of a pause are those of a Cluster; a resume tests no annotation, which it does not take away.
  if (verb === "pause") return expectedPausePatch("pause", object);
  if (rolloutsFieldOf(object) !== true) throw new Error(`Nothing pauses the rollouts of ${object.metadata.name}`);
  return [
    { op: "test", path: "/metadata/uid", value: object.metadata.uid },
    { op: "test", path: "/spec/paused", value: true },
    { op: "remove", path: "/spec/paused" },
  ];
}

/** The requests of an action that was confirmed: the question, then the one PATCH. */
export function requestsOfRollouts(verb: PauseVerb, object: KubeObject): readonly NamedRequest[] {
  return [
    reviewOfRollouts(object),
    {
      method: "PATCH",
      path: `${API_KUBE_PREFIX}${pathOfRollouts(object)}`,
      query: "",
      body: patchOfRollouts(verb, object),
    },
  ];
}

// The confirmation

/**
 * What the confirmation of Resume rollouts says of the Machines, by the counters of the status: that they are not known
 * where a counter is not written, or where the spec is newer than the status, as it is for good on a cluster with no
 * controller once a step wrote the spec.
 */
export function resumeLineOf(object: KubeObject): string {
  const { observedGeneration, replicas: all, upToDateReplicas: upToDate } = (object.status ?? {}) as Fields;
  const seen = observedGeneration !== undefined && observedGeneration >= (object.metadata.generation ?? 0);

  if (!seen || all === undefined || upToDate === undefined) {
    return "Its rollout starts at once if a change of its template waits: how many of its Machines are up to date is not known here.";
  }
  if (upToDate === all) return "All its Machines are as its template asks.";
  return `Its rollout starts at once: ${upToDate} of its ${all} ${all === 1 ? "Machine is" : upToDate === 1 ? "Machines is" : "Machines are"} up to date.`;
}

// The objects of the step on the real project (R3)

const TOPOLOGY_PREFIX = "topology.cluster.x-k8s.io/";

/** The annotation that marks a Machine for its MachineHealthCheck, whatever its health. */
export const REMEDIATE_MACHINE = "cluster.x-k8s.io/remediate-machine";
/** The annotation of an object that the project made from a template, with the name of the template. */
export const CLONED_FROM_NAME = "cluster.x-k8s.io/cloned-from-name";

/**
 * A MachineHealthCheck of the Machines of a MachineDeployment, those that its own selector names, with the checks that the
 * webhook gives it. It is written whole and not copied, so that it has no label by which a topology would take it as its
 * own and delete it.
 */
export function healthCheckFor(deployment: KubeObject, name: string): KubeObject {
  const { clusterName, selector } = structuredClone(deployment.spec) as Fields;

  return {
    apiVersion: deployment.apiVersion,
    kind: "MachineHealthCheck",
    metadata: { name, namespace: deployment.metadata.namespace },
    spec: { clusterName, selector },
  };
}

/** A template under another name, with the same spec: with none of the labels of the topology, which owns the first. */
export function templateCopy(template: KubeObject, name: string): KubeObject {
  const { apiVersion, kind, metadata, spec } = structuredClone(template);

  return {
    apiVersion,
    kind,
    metadata: {
      name,
      namespace: metadata.namespace,
      labels: Object.fromEntries(
        Object.entries(metadata.labels ?? {}).filter(([label]) => !label.startsWith(TOPOLOGY_PREFIX)),
      ),
    },
    spec,
  };
}

/** The change of a MachineDeployment that makes its next Machines from another template of the same kind. */
export function withTemplate(name: string): Fields {
  return { spec: { template: { spec: { infrastructureRef: { name } } } } };
}
