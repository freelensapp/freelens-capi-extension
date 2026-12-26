// The order that the configurations of the sessions give their files (docs/development/TESTING.md, "Continuous
// integration"), with no app: the session of the overview first on the cluster of the definitions, and, in the real
// tier, the session that scales the MachinePool of the real project last but one and the one that deletes a worker of it
// last, whatever order Vitest gave the files.

import { describe, expect, it } from "vitest";
import {
  FIRST_SESSION,
  LAST_BUT_ONE_REAL_PROJECT_SESSION,
  LAST_REAL_PROJECT_SESSION,
  REAL_PROJECT_SESSIONS,
  realProjectOrder,
  withSessionAt,
} from "../vitest.integration.config";

// The files of sessions as a sequencer holds them, by the address of their modules.
function filesOf(paths: readonly string[]): { moduleId: string }[] {
  return paths.map((path) => ({ moduleId: `/checkout/${path}` }));
}

function namesOf(files: readonly { moduleId: string }[]): string[] {
  return files.map((file) => file.moduleId.slice(file.moduleId.lastIndexOf("/") + 1));
}

describe("the order of the sessions", () => {
  it("runs the session of the Machines last in the real tier, the others in the order given, also when Vitest gave it first, as the largest file", () => {
    const others = REAL_PROJECT_SESSIONS.filter((path) => !path.endsWith(`/${LAST_REAL_PROJECT_SESSION}`));
    const largestFirst = filesOf([`integration/__tests__/${LAST_REAL_PROJECT_SESSION}`, ...others]);

    expect(others).toHaveLength(REAL_PROJECT_SESSIONS.length - 1);
    expect(namesOf(withSessionAt(largestFirst, LAST_REAL_PROJECT_SESSION, "last"))).toEqual([
      ...namesOf(filesOf(others)),
      "machines-real.tests.ts",
    ]);
    // In the middle, and already last.
    expect(
      namesOf(
        withSessionAt(
          filesOf(["a.tests.ts", "machines-real.tests.ts", "b.tests.ts"]),
          "machines-real.tests.ts",
          "last",
        ),
      ),
    ).toEqual(["a.tests.ts", "b.tests.ts", "machines-real.tests.ts"]);
    expect(
      namesOf(withSessionAt(filesOf(["a.tests.ts", "machines-real.tests.ts"]), "machines-real.tests.ts", "last")),
    ).toEqual(["a.tests.ts", "machines-real.tests.ts"]);
  });

  it("runs the session of the MachinePools last but one in the real tier and that of the Machines last, in whatever order Vitest gave them", () => {
    const [pools, machines] = [LAST_BUT_ONE_REAL_PROJECT_SESSION, LAST_REAL_PROJECT_SESSION];

    expect([pools, machines]).toEqual(["machine-pools-real.tests.ts", "machines-real.tests.ts"]);
    for (const name of [pools, machines]) {
      expect(
        REAL_PROJECT_SESSIONS.filter((path) => path.endsWith(`/${name}`)),
        name,
      ).toHaveLength(1);
    }
    for (const given of [
      [pools, machines, "a.tests.ts", "b.tests.ts"],
      [machines, pools, "a.tests.ts", "b.tests.ts"],
      ["a.tests.ts", machines, "b.tests.ts", pools],
      ["a.tests.ts", pools, "b.tests.ts", machines],
      [machines, "a.tests.ts", "b.tests.ts", pools],
      ["a.tests.ts", "b.tests.ts", pools, machines],
    ]) {
      expect(namesOf(realProjectOrder(filesOf(given))), given.join(", ")).toEqual([
        "a.tests.ts",
        "b.tests.ts",
        pools,
        machines,
      ]);
    }
  });

  it("runs the session of the ClusterClasses, which writes nothing, before those of the MachinePools and of the Machines, which write on the real project (SPEC-0012, With the real project)", () => {
    const [given, run] = [filesOf(REAL_PROJECT_SESSIONS), realProjectOrder(filesOf(REAL_PROJECT_SESSIONS))].map(
      namesOf,
    );
    const classes = "cluster-classes-real.tests.ts";

    expect(run).toContain(classes);
    for (const writer of [LAST_BUT_ONE_REAL_PROJECT_SESSION, LAST_REAL_PROJECT_SESSION]) {
      expect(run.indexOf(classes), writer).toBeLessThan(run.indexOf(writer));
      // The order given, with that of the ClusterClasses after it, would run it on what the write left.
      expect(given.indexOf(classes), writer).toBeGreaterThan(given.indexOf(writer));
    }
  });

  it("runs the session of the overview first on the cluster of the definitions, the others in the order given", () => {
    expect(FIRST_SESSION).toBe("overview.tests.ts");
    expect(
      namesOf(
        withSessionAt(filesOf(["clusters.tests.ts", "overview.tests.ts", "fixtures.tests.ts"]), FIRST_SESSION, "first"),
      ),
    ).toEqual(["overview.tests.ts", "clusters.tests.ts", "fixtures.tests.ts"]);
  });

  it("moves a file by its whole name alone: a session whose name ends with the same words stays where it is", () => {
    expect(
      namesOf(
        withSessionAt(
          filesOf(["pre-machines-real.tests.ts", "machines-real.tests.ts", "a.tests.ts"]),
          "machines-real.tests.ts",
          "last",
        ),
      ),
    ).toEqual(["pre-machines-real.tests.ts", "a.tests.ts", "machines-real.tests.ts"]);
    expect(namesOf(withSessionAt(filesOf(["a.tests.ts", "b.tests.ts"]), "machines-real.tests.ts", "last"))).toEqual([
      "a.tests.ts",
      "b.tests.ts",
    ]);
  });
});
