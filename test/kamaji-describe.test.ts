// The row of the Cluster of each Kamaji set that `clusterctl describe cluster` printed at its capture, which the README
// of the set keeps (SPEC-0028, P6), against the details of the extension computed from the set: the status and the
// reason of its `Available`, and the counters of its control plane and of its workers, summed as the project sums them,
// a cell empty where neither writes its counter, as on `kamaji-provisioning`, as the session of the real tier compares
// them (`summedCounters` of `integration/__tests__/real-project-checks.ts`). No job runs the provider after the capture
// (SPEC-0028, P7): this compares what the view says with what the tool of the project reported of the same objects (kit,
// `docs/testing.md`, "Domain correctness").

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { FIXTURES_FOLDER } from "../e2e/scripts/fixtures.mts";
import { KAMAJI_STATES, readmeRecords } from "../e2e/scripts/kamaji.mts";
import { summedCounters } from "../integration/__tests__/real-project-checks";
import { clusterDetailsOf } from "../src/common/views/cluster-details";
import { clusterPartsOf, indexContext, StatusMemo } from "../src/common/views/context";
import { CAPTURE } from "./fixture-sets";
import { objectsOfStates, sourceOf } from "./view-sources";

import type { ClusterObject } from "../src/common/status/index";
import type { Counter } from "../src/common/views/cluster-details";

const FOLDER = join(import.meta.dirname, "..", FIXTURES_FOLDER);

// The counters of a part as the details show them, each by its label, `N/A` read as no count.
function byLabel(counters: readonly Counter[] | undefined): Map<string, number | undefined> {
  return new Map((counters ?? []).map((counter) => [counter.label, counter.count]));
}

// The row that the details of the Cluster of a set give, in the cells of the row of the tool.
function detailsRow(state: string): Record<string, string> {
  const objects = objectsOfStates([state]);
  const cluster = objects.find((object) => object.kind === "Cluster") as unknown as ClusterObject;
  const index = indexContext(sourceOf(objects).objects());
  const details = clusterDetailsOf(clusterPartsOf(index, cluster, CAPTURE, new StatusMemo()), index, []);
  const counters = summedCounters(byLabel(details.controlPlane?.counters), byLabel(details.workers?.counters));

  return {
    REPLICAS: counters.replicas,
    AVAILABLE: counters.available,
    READY: counters.ready,
    "UP TO DATE": counters.upToDate,
    STATUS: details.status.summary?.status ?? "",
    REASON: details.status.summary?.reason ?? "",
  };
}

describe("the row of clusterctl describe cluster of each Kamaji set (SPEC-0028, P6)", () => {
  it.each(KAMAJI_STATES.map((state) => [state.name]))(
    "%s: the details of its Cluster give the row that the tool printed at its capture",
    (state) => {
      const { row } = readmeRecords(readFileSync(join(FOLDER, state, "README.md"), "utf8"));

      expect(detailsRow(state)).toEqual(row);
    },
  );

  it("reads a cell that the tool left empty, on kamaji-provisioning, as no counter of either part", () => {
    const { row } = readmeRecords(readFileSync(join(FOLDER, "kamaji-provisioning", "README.md"), "utf8"));

    expect(row).toMatchObject({ REPLICAS: "0/1", AVAILABLE: "", READY: "", "UP TO DATE": "" });
    expect(detailsRow("kamaji-provisioning")).toMatchObject({ AVAILABLE: "", READY: "", "UP TO DATE": "" });
  });
});
