// The order that the configurations of the sessions give their files (docs/development/TESTING.md, "Continuous
// integration"), with no app: the session of the overview first on the cluster of the definitions, and, in the real
// tier, the session that makes the objects of the IP addresses and of the runtime extensions last but five, the one that
// has a worker of the real project remediated last but four, the one that rolls out its MachineDeployment last but three,
// the one that scales its MachinePool last but two, the one that deletes a worker of it last but one and that of the
// actions last, whatever order Vitest gave the files; and that the step of the tests leaves out every session that has a
// configuration, and so a step or a job, of its own.

import { readdirSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import integration, {
  FIRST_SESSION,
  LAST_BUT_FIVE_REAL_PROJECT_SESSION,
  LAST_BUT_FOUR_REAL_PROJECT_SESSION,
  LAST_BUT_ONE_REAL_PROJECT_SESSION,
  LAST_BUT_THREE_REAL_PROJECT_SESSION,
  LAST_BUT_TWO_REAL_PROJECT_SESSION,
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

const root = join(import.meta.dirname, "..");

describe("the sessions with a configuration of their own", () => {
  const configurations = readdirSync(root).filter((name) => /^vitest\.integration-.+\.config\.ts$/.test(name));

  it("are those of the real tier, of the large management cluster, of the Machines, of the MachineDeployments, of the MachinePools, of the control planes, of the ClusterClasses, of the events, of the providers, of the ClusterResourceSets, of the health checks, of the IP addresses and of the actions, among others", () => {
    expect(configurations).toEqual(
      expect.arrayContaining(
        [
          "real-project",
          "large",
          "machines",
          "machine-deployments",
          "machine-pools",
          "control-planes",
          "cluster-classes",
          "events",
          "providers",
          "cluster-resource-sets",
          "health-checks",
          "ip-addresses",
          "actions",
        ].map((name) => `vitest.integration-${name}.config.ts`),
      ),
    );
  });

  it.each(configurations)("are left out of the step of the tests: %s", async (name) => {
    const { default: own } = (await import(join(root, name))) as { default: { test?: { include?: string[] } } };
    const sessions = own.test?.include ?? [];

    expect(sessions).not.toEqual([]);
    expect(integration.test?.exclude).toEqual(expect.arrayContaining(sessions));
  });
});

describe("the order of the sessions", () => {
  it("runs the session of the actions last in the real tier, the others in the order given, also when Vitest gave it first", () => {
    const others = REAL_PROJECT_SESSIONS.filter((path) => !path.endsWith(`/${LAST_REAL_PROJECT_SESSION}`));
    const largestFirst = filesOf([`integration/__tests__/${LAST_REAL_PROJECT_SESSION}`, ...others]);

    expect(others).toHaveLength(REAL_PROJECT_SESSIONS.length - 1);
    expect(namesOf(withSessionAt(largestFirst, LAST_REAL_PROJECT_SESSION, "last"))).toEqual([
      ...namesOf(filesOf(others)),
      "actions-real.tests.ts",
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

  it("runs the session of the IP addresses and of the runtime extensions last but five in the real tier, that of the health checks last but four, that of the MachineDeployments last but three, that of the MachinePools last but two, that of the Machines last but one and that of the actions last, in whatever order Vitest gave them", () => {
    const writers = [
      LAST_BUT_FIVE_REAL_PROJECT_SESSION,
      LAST_BUT_FOUR_REAL_PROJECT_SESSION,
      LAST_BUT_THREE_REAL_PROJECT_SESSION,
      LAST_BUT_TWO_REAL_PROJECT_SESSION,
      LAST_BUT_ONE_REAL_PROJECT_SESSION,
      LAST_REAL_PROJECT_SESSION,
    ];
    const [addresses, checks, deployments, pools, machines, actions] = writers;

    expect(writers).toEqual([
      "ip-addresses-real.tests.ts",
      "machine-health-checks-real.tests.ts",
      "machine-deployments-real.tests.ts",
      "machine-pools-real.tests.ts",
      "machines-real.tests.ts",
      "actions-real.tests.ts",
    ]);
    for (const name of writers) {
      expect(
        REAL_PROJECT_SESSIONS.filter((path) => path.endsWith(`/${name}`)),
        name,
      ).toHaveLength(1);
    }
    for (const given of [
      // Orders of the six, each first and last once, before, around and after the others.
      [addresses, checks, deployments, pools, machines, actions, "a.tests.ts", "b.tests.ts"],
      [actions, machines, pools, deployments, checks, addresses, "a.tests.ts", "b.tests.ts"],
      [pools, "a.tests.ts", machines, checks, actions, "b.tests.ts", deployments, addresses],
      [deployments, "a.tests.ts", addresses, checks, machines, actions, "b.tests.ts", pools],
      [machines, "a.tests.ts", pools, deployments, actions, "b.tests.ts", addresses, checks],
      [checks, "a.tests.ts", "b.tests.ts", deployments, machines, addresses, pools, actions],
      ["a.tests.ts", "b.tests.ts", addresses, actions, checks, deployments, pools, machines],
      ["a.tests.ts", "b.tests.ts", actions, addresses, machines, checks, pools, deployments],
      ["a.tests.ts", "b.tests.ts", addresses, checks, deployments, pools, machines, actions],
    ]) {
      expect(namesOf(realProjectOrder(filesOf(given))), given.join(", ")).toEqual([
        "a.tests.ts",
        "b.tests.ts",
        ...writers,
      ]);
    }
  });

  it("runs the session of the ClusterClasses, which writes nothing, before those of the health checks, of the MachineDeployments, of the MachinePools, of the Machines and of the actions, which write on the real project (SPEC-0012, With the real project)", () => {
    const [given, run] = [filesOf(REAL_PROJECT_SESSIONS), realProjectOrder(filesOf(REAL_PROJECT_SESSIONS))].map(
      namesOf,
    );
    const classes = "cluster-classes-real.tests.ts";

    const writers = [
      LAST_BUT_FOUR_REAL_PROJECT_SESSION,
      LAST_BUT_THREE_REAL_PROJECT_SESSION,
      LAST_BUT_TWO_REAL_PROJECT_SESSION,
      LAST_BUT_ONE_REAL_PROJECT_SESSION,
      LAST_REAL_PROJECT_SESSION,
    ];

    expect(run).toContain(classes);
    for (const writer of writers) {
      expect(run.indexOf(writer), writer).toBeGreaterThan(-1);
      expect(run.indexOf(classes), writer).toBeLessThan(run.indexOf(writer));
    }
    // The order given has a writer before that of the ClusterClasses, which it would run on what the write left.
    expect(writers.some((writer) => given.indexOf(writer) < given.indexOf(classes))).toBe(true);
  });

  it("runs the session of the IP addresses and of the runtime extensions after those that ask that the real project has none of their objects (SPEC-0015, P16)", () => {
    const run = namesOf(realProjectOrder(filesOf(REAL_PROJECT_SESSIONS)));

    for (const name of ["providers-real.tests.ts", "pre-review-real.tests.ts"]) {
      expect(run, name).toContain(name);
      expect(run.indexOf(name), name).toBeLessThan(run.indexOf(LAST_BUT_FIVE_REAL_PROJECT_SESSION));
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
