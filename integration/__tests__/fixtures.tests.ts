/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Opens the cluster of the definitions of Cluster API with the fixtures of
// the states that TEST_FIXTURE_STATE names, separated by commas, `healthy`
// when it names none, and checks that the host loads the extension there
// with no error in either process and that it lists every object of the
// fixtures of each state, each kind found through the kinds that the scripts
// read on that cluster, the two of Kamaji among them (SPEC-0028, P6): the
// integration workflow names `healthy` and `kamaji-healthy`, so that every
// run checks that the host lists the KamajiControlPlane and the
// TenantControlPlane of a Kamaji set. The cluster, its definitions and the
// fixtures are those of the scripts of the test environment
// (docs/development/TESTING.md): the integration workflow makes them before
// it starts Freelens dev, as `pnpm e2e:cluster:up:definitions` and
// `pnpm e2e:fixtures:up <state>` do. The session changes nothing on the
// cluster.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIXTURES_FOLDER, fixtureResourcesOn, groupOf, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  extensionLoadedIn,
  hostLists,
  installExtension,
  openKindCluster,
} from "./extension-helpers";

import type { Frame } from "playwright";

import type { AppSession } from "./extension-helpers";

const states = statesOf((process.env.TEST_FIXTURE_STATE || "healthy").split(","));
// The kinds that the scripts read in a namespace of the cluster of the definitions.
const RESOURCES = fixtureResourcesOn("definitions");

// The resource of a kind in the host, by the group of its version and its plural, which the scripts name as kubectl
// does: `<plural>.<version>.<group>`.
function resourceOf(apiVersion: string, kind: string): { group: string; plural: string } {
  const group = groupOf(apiVersion);
  const singular = kind.toLowerCase();
  const resource = RESOURCES.find((item) => {
    const [plural, , ...rest] = item.split(".");

    return rest.join(".") === group && (plural === `${singular}s` || plural === `${singular}es`);
  });

  if (!resource) {
    throw new Error(`${kind} of ${group} is not a kind of the fixtures`);
  }

  return { group, plural: resource.split(".")[0] };
}

// The names of the objects of each kind of the fixtures of each state, by state and kind.
const kinds = states.flatMap((state) => {
  const objects = readFixtureSet(path.resolve(import.meta.dirname, "..", "..", FIXTURES_FOLDER, state.name));

  return [...new Set(objects.map((object) => `${object.apiVersion} ${object.kind}`))].sort().map((key) => {
    const [apiVersion, kind] = key.split(" ");

    return {
      state: state.name,
      namespace: state.namespace,
      kind,
      resource: resourceOf(apiVersion, kind),
      names: objects
        .filter((object) => object.apiVersion === apiVersion && object.kind === kind)
        .map((object) => object.metadata.name),
    };
  });
});

// Every namespace of the states named is on the cluster, each checked in its turn.
async function statesReady(): Promise<boolean> {
  for (const state of states) {
    if (!(await appReady({ cluster: true, namespace: state.namespace }))) return false;
  }
  return true;
}

describe.skipIf(!(await statesReady()))(`the fixtures of ${states.map((state) => state.name).join(" and ")}`, () => {
  let session: AppSession | undefined;
  let frame: Frame | undefined;

  beforeAll(async () => {
    session = await connectApp();
    await installExtension(session);
    frame = await openKindCluster(session);
  }, 240 * 1000);

  afterAll(async () => {
    // The errors stop being collected before the cluster is disconnected:
    // what the app logs while it disconnects says nothing about the
    // extension.
    const errors = (await session?.stopCollecting()) ?? [];

    if (session) {
      await disconnectKindCluster(session);
      await session.close();
    }

    expect(errors).toEqual([]);
  });

  // The host imports the renderer of the extension in the frame of the
  // cluster, then activates it; an error of the activation that comes after
  // this check fails the teardown, which checks the errors again.
  it("loads the extension on the cluster with no error in either process", async () => {
    if (!session || !frame) {
      throw new Error("The cluster is not open");
    }

    await extensionLoadedIn(frame);
    expect(await session.errors()).toEqual([]);
  });

  it.each(kinds)("lists every $kind of the fixtures of $state in the host", async ({ resource, namespace, names }) => {
    if (!session || !frame) {
      throw new Error("The cluster is not open");
    }

    await hostLists(frame, resource, namespace, names);
    expect(await session.errors()).toEqual([]);
  });
});
