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
//
// In the short scope, that of a pull request (`scope.ts`), it then opens once
// each page of the extension whose own session runs in `pnpm test:long`
// alone: its list draws a row of the fixtures of every state, and a click on
// the name opens the details of that object, with no error in either process.

import * as path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { FIXTURES_FOLDER, fixtureResourcesOn, groupOf, readFixtureSet } from "../../e2e/scripts/fixtures.mts";
import { statesOf } from "../../e2e/scripts/sets.mts";
import {
  CLUSTER_CLASSES_PAGE,
  CLUSTER_RESOURCE_SETS_PAGE,
  CONTROL_PLANES_PAGE,
  IP_ADDRESSES_PAGE,
  MACHINE_DEPLOYMENTS_PAGE,
  MACHINE_DRAIN_RULES_PAGE,
  MACHINE_HEALTH_CHECKS_PAGE,
  MACHINE_POOLS_PAGE,
  MACHINE_SETS_PAGE,
  RUNTIME_EXTENSIONS_PAGE,
} from "../../src/renderer/pages/page-ids";
import { CLUSTER_CLASS_LIST } from "./cluster-classes-page";
import { CLUSTER_RESOURCE_SET_LIST } from "./cluster-resource-sets-page";
import { CONTROL_PLANE_LIST } from "./control-planes-page";
import {
  appReady,
  connectApp,
  disconnectKindCluster,
  extensionLoadedIn,
  hostLists,
  installExtension,
  openKindCluster,
  selectNamespaces,
} from "./extension-helpers";
import { extensionPageAddress } from "./extension-pages";
import { DRAIN_RULE_LIST, HEALTH_CHECK_LIST } from "./health-checks-page";
import { IP_ADDRESS_LIST } from "./ip-addresses-page";
import { openListPage, rowsOfList } from "./list-page";
import { MACHINE_DEPLOYMENT_LIST, MACHINE_SET_LIST } from "./machine-deployments-page";
import { MACHINE_POOL_LIST } from "./machine-pools-page";
import { openProvidersPage } from "./providers-page";
import { EXTENSION_CONFIG_LIST } from "./runtime-extensions-page";
import { SHORT_SCOPE } from "./scope";
import { titleOf, until } from "./tree-page";

import type { Frame } from "playwright";

import type { AppSession } from "./extension-helpers";
import type { ListKind } from "./list-page";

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

// The pages of the extension whose own sessions the short scope does not run, each with its list; that of the providers,
// whose rows are no objects of a kind, is apart.
const PAGES: readonly { page: string; list: ListKind }[] = [
  { page: MACHINE_DEPLOYMENTS_PAGE, list: MACHINE_DEPLOYMENT_LIST },
  { page: MACHINE_SETS_PAGE, list: MACHINE_SET_LIST },
  { page: MACHINE_POOLS_PAGE, list: MACHINE_POOL_LIST },
  { page: CONTROL_PLANES_PAGE, list: CONTROL_PLANE_LIST },
  { page: CLUSTER_CLASSES_PAGE, list: CLUSTER_CLASS_LIST },
  { page: MACHINE_HEALTH_CHECKS_PAGE, list: HEALTH_CHECK_LIST },
  { page: MACHINE_DRAIN_RULES_PAGE, list: DRAIN_RULE_LIST },
  { page: CLUSTER_RESOURCE_SETS_PAGE, list: CLUSTER_RESOURCE_SET_LIST },
  { page: IP_ADDRESSES_PAGE, list: IP_ADDRESS_LIST },
  { page: RUNTIME_EXTENSIONS_PAGE, list: EXTENSION_CONFIG_LIST },
];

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

  describe.runIf(SHORT_SCOPE)("the pages whose own sessions the short scope does not run", () => {
    beforeAll(async () => {
      if (frame) {
        await selectNamespaces(
          frame,
          statesOf(["all"]).map((state) => state.namespace),
        );
      }
    });

    it.each(PAGES)("opens the page $page, and the details of an object of its list", async ({ page: id, list }) => {
      if (!session || !frame) {
        throw new Error("The cluster is not open");
      }

      const page = await openListPage(frame, list, extensionPageAddress(id));
      const row = rowsOfList(page, list).first();

      await row.waitFor({ timeout: 60 * 1000 });

      // The address that the name carries, <namespace>/<name>, with the group and the kind before it on the page of the
      // control planes, whose rows are of several kinds. The rows can move as the reads of the page end, so the click is
      // on the name of that object, wherever its row is.
      const address = (await row.locator(`[${list.nameAttribute}]`).getAttribute(list.nameAttribute)) ?? "";
      const parts = address.split("/");
      const title = `${parts.length === 4 ? parts[1] : list.kind}: ${parts.at(-1)}`;
      const drawer = frame.getByTestId(list.drawerTestId ?? `${list.cellTestId}-details`);

      await page.locator(`[${list.nameAttribute}="${address}"]`).click();
      await until(`the details titled "${title}"`, async () => (await titleOf(drawer)) === title);
      expect(await session.errors()).toEqual([]);
    });

    it("opens the page of the providers", async () => {
      if (!session || !frame) {
        throw new Error("The cluster is not open");
      }

      await openProvidersPage(frame);
      expect(await session.errors()).toEqual([]);
    });
  });
});
