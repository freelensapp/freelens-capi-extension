// The test ids, the names of the rows and the words that the steps of the form that creates a Cluster read (SPEC-0024),
// written by hand in `integration/__tests__/creation-page.ts` and `creation-steps.ts`, against those of the views: a
// session with one that is gone would wait for it until its time is over.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import {
  ACCESS_REVIEWS,
  ACTION,
  ACTION_CANCEL,
  ACTION_CONFIRM,
  ACTION_STATE,
} from "../integration/__tests__/actions-page";
import { CREATION_IDS, clustersPathOf, ROWS, variableRow } from "../integration/__tests__/creation-page";
import { FIELD } from "../src/common/views/cluster-creation";
import { CREATION_WORDS } from "../src/common/views/words";

const repository = join(import.meta.dirname, "..");
const readOf = (path: string) => readFileSync(join(repository, path), "utf8");

describe("the form that creates a Cluster as the sessions find it (SPEC-0024, Tests)", () => {
  it("has the test ids of the views", () => {
    const field = readOf("src/renderer/details/creation-field.tsx");
    const table = /export const CREATION_IDS = \{([\s\S]*?)\} as const;/.exec(field)?.[1] ?? "";

    expect(Object.fromEntries([...table.matchAll(/(\w+): "([^"]+)"/g)].map(([, key, id]) => [key, id]))).toEqual(
      CREATION_IDS,
    );
    expect(field).toContain("data-capi-field={field}");

    const dialog = readOf("src/renderer/writes/action-dialog.tsx");

    for (const id of [ACTION, ACTION_STATE, ACTION_CANCEL, ACTION_CONFIRM]) {
      expect(dialog, id).toContain(` data-testid="${id}"`);
    }
    expect(dialog).toContain("data-state={");
  });

  it("names its rows as the form does, a variable and a member of it apart from every other field", () => {
    expect(ROWS).toEqual({
      name: FIELD.name,
      namespace: FIELD.namespace,
      clusterClass: FIELD.clusterClass,
      version: FIELD.version,
      controlPlane: FIELD.controlPlane,
      pods: FIELD.pods,
    });
    expect(variableRow("network")).toBe(FIELD.variable("network"));
    expect(variableRow("network", "cidr")).toBe(FIELD.variable("network", "cidr"));
    expect(variableRow("network", "cidr")).not.toBe(variableRow("network"));
    // A variable of the class can have the name of a field of the form.
    expect(variableRow("version")).not.toBe(ROWS.version);
  });

  it("sends to the path of the Clusters of a namespace, and asks at that of the reviews", () => {
    expect(clustersPathOf("a")).toBe("/apis/cluster.x-k8s.io/v1beta2/namespaces/a/clusters");
    expect(readOf("src/renderer/writes/cluster-writes.ts")).toContain("selfsubjectaccessreviews");
    expect(ACCESS_REVIEWS).toBe("/apis/authorization.k8s.io/v1/selfsubjectaccessreviews");
  });

  it("says the words that the steps wait for, which they hold by hand", () => {
    const steps = readOf("integration/__tests__/creation-steps.ts");
    const { check } = CREATION_WORDS;

    expect(steps).toContain(CREATION_WORDS.asked("${namespace}/${name}"));
    expect(steps).toContain(CREATION_WORDS.notChecked("${namespace}/${name}"));
    expect(steps).toContain(CREATION_WORDS.nameTaken("${NAMESPACE}"));
    expect(steps).toContain(CREATION_WORDS.notReady("${says}"));
    for (const words of [
      CREATION_WORDS.unchecked,
      CREATION_WORDS.olderStatus,
      CREATION_WORDS.adds,
      CREATION_WORDS.classRequires,
      check.refused,
      CREATION_WORDS.fromPatch("${CREATION_PATCH}"),
      CREATION_WORDS.leftEmpty("1500"),
      CREATION_WORDS.leftEmpty(CREATION_WORDS.notSetValue),
      CREATION_WORDS.setObject("network"),
      CREATION_WORDS.labels.network,
      `(${CREATION_WORDS.notReadyMark})`,
    ]) {
      expect(steps, words).toContain(words);
    }
    expect(readOf("integration/__tests__/creation-page.ts")).toContain(`\${name} ${CREATION_WORDS.asJson}`);
  });
});
