import { runInAction } from "mobx";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { host } from "../../../test/freelens-extensions";
import { APIS, FakeStore, serve } from "../../../test/host-stores";
import { listNotices, NO_READS, namespaceRead, WHOLE_CLUSTER } from "../../common/views/read-state";
import { ExtensionConfigsRead } from "./extension-configs-read";

import type { KindObjects } from "../../common/views/context";
import type { ExtensionConfigApi } from "../api/extension-config/extension-config-v1beta2";

// The reads of the panel of an ExtensionConfig (SPEC-0015, "What the views read"; SPEC-0004, P31), on the stub of the
// SDK: its two stores, their loads and their watches, a change of the filter, which reads the ClusterClasses again alone,
// a refusal, the APIs that the host registers late, and the end.

const EXTENSION_API = {
  kind: "ExtensionConfig",
  apiVersionWithGroup: "runtime.cluster.x-k8s.io/v1beta2",
  apiBase: "/apis/runtime.cluster.x-k8s.io/v1beta2/extensionconfigs",
  apiResource: "extensionconfigs",
  isNamespaced: false,
};
const EXTENSIONS = EXTENSION_API.apiBase;
const CLASSES = APIS.clusterClasses.apiBase;

interface OwnStore {
  readonly api: { readonly apiBase: string };
  readonly loadAll: { readonly mock: { readonly calls: unknown[][] } };
  readonly subscribe: { readonly mock: { readonly calls: unknown[][] } };
  failReload(error: Error): void;
  recoverReload(): void;
}

function object(kind: string, name: string, namespace?: string) {
  return {
    kind,
    metadata: { name, ...(namespace === undefined ? {} : { namespace }), uid: `${kind}-${namespace}-${name}` },
    getNs: () => namespace,
  };
}

function refusal(): Error {
  return new Error("Failed to load", {
    cause: { kind: "Status", status: "Failure", message: "forbidden", reason: "Forbidden", code: 403 },
  });
}

function select(namespaces: readonly string[]) {
  runInAction(() => {
    host.context.allNamespaces = ["a", "b", "c"];
    host.context.contextNamespaces = [...namespaces];
    host.context.hasSelectedAll = namespaces.length === 3;
  });
}

async function settled() {
  for (let turn = 0; turn < 8; turn++) await Promise.resolve();
}

let built = 0;
const stops: (() => void)[] = [];

// The stores that the read of the case loaded.
function storesOf(base: string): OwnStore[] {
  return (host.builtStores.slice(built) as OwnStore[]).filter(
    (store) => store.api.apiBase === base && store.loadAll.mock.calls.length > 0,
  );
}

function storeOf(base: string): OwnStore {
  const [store] = storesOf(base);

  if (store === undefined) throw new Error(`No store of ${base} was loaded`);
  return store;
}

const loadsOf = (base: string) =>
  storeOf(base).loadAll.mock.calls.map(
    ([options]) => options as { namespaces: string[]; reqInit: { signal: AbortSignal } },
  );
const endedOf = (base: string) =>
  storeOf(base).subscribe.mock.calls.map(
    ([options]) => (options as { abortController: AbortController }).abortController.signal.aborted,
  );
const namesOf = ({ items }: KindObjects) =>
  items.map(({ metadata }) => [metadata?.namespace, metadata?.name].filter((part) => part !== undefined).join("/"));
const stateOf = (read: ExtensionConfigsRead) =>
  namespaceRead(read.state, read.extensionConfigs().key ?? "none", WHOLE_CLUSTER).state;

function newRead(): ExtensionConfigsRead {
  return new ExtensionConfigsRead(EXTENSION_API as unknown as ExtensionConfigApi, () => 7_000);
}

function start(read: ExtensionConfigsRead): () => void {
  const stop = read.start();

  stops.push(stop);
  return stop;
}

function hold() {
  host.cluster.set(EXTENSIONS, {
    items: [object("ExtensionConfig", "one"), object("ExtensionConfig", "two")],
    failures: [],
  });
  host.cluster.set(CLASSES, {
    items: ["a", "b", "c"].map((namespace) => object("ClusterClass", "demo", namespace)),
    failures: [],
  });
  select(["a", "b"]);
}

beforeEach(() => {
  host.reset();
  serve(["clusterClasses"]);
  host.registerApi(EXTENSION_API, new FakeStore(EXTENSION_API));
  hold();
  built = host.builtStores.length;
});

afterEach(async () => {
  for (const stop of stops.splice(0)) stop();
  await settled();
});

describe("the reads of the panel of an ExtensionConfig (SPEC-0015)", () => {
  it("send nothing before they start, and wait for their first load", () => {
    const read = newRead();

    expect(stateOf(read)).toBe("pending");
    expect([namesOf(read.extensionConfigs()), namesOf(read.extensionClasses())]).toEqual([[], []]);
    expect([storesOf(EXTENSIONS), storesOf(CLASSES)]).toEqual([[], []]);
  });

  it("load the two kinds, then follow them, through stores of the extension that are never registered", async () => {
    const read = newRead();

    start(read);
    await settled();

    for (const base of [EXTENSIONS, CLASSES]) {
      expect(storesOf(base)).toHaveLength(1);
      expect(loadsOf(base)).toHaveLength(1);
      expect(endedOf(base)).toEqual([false]);
      // The store of the host is neither loaded nor followed (SPEC-0004, P31).
      expect((host.stores.get(base) as FakeStore).loadAll).not.toHaveBeenCalled();
    }
    expect(host.registerStore).not.toHaveBeenCalled();
    expect(loadsOf(CLASSES)[0].namespaces).toEqual(["a", "b"]);
    expect(stateOf(read)).toBe("read");
    expect(namesOf(read.extensionConfigs())).toEqual(["one", "two"]);
    expect(namesOf(read.extensionClasses())).toEqual(["a/demo", "b/demo"]);
    expect(read.kinds()).toEqual([
      {
        key: read.extensionConfigs().key,
        kind: "ExtensionConfig",
        noun: "ExtensionConfigs",
        feeds: "rows",
        group: "runtime.cluster.x-k8s.io",
        resource: "extensionconfigs",
        scope: "cluster",
      },
      {
        key: read.extensionClasses().key,
        kind: "ClusterClass",
        noun: "ClusterClasses",
        feeds: "extension-classes",
        group: "cluster.x-k8s.io",
        resource: "clusterclasses",
      },
    ]);
  });

  it("read the ClusterClasses again alone at a change of the filter, the ExtensionConfigs still followed and shown", async () => {
    const read = newRead();

    start(read);
    await settled();
    select(["b", "c"]);
    expect(namesOf(read.extensionConfigs())).toEqual(["one", "two"]);
    expect(namesOf(read.extensionClasses())).toEqual(["b/demo"]);
    await settled();

    expect(loadsOf(EXTENSIONS)).toHaveLength(1);
    expect(endedOf(EXTENSIONS)).toEqual([false]);
    expect(loadsOf(CLASSES).map(({ namespaces }) => namespaces)).toEqual([
      ["a", "b"],
      ["b", "c"],
    ]);
    expect(endedOf(CLASSES)).toEqual([true, false]);
    expect(stateOf(read)).toBe("read");
    expect(namesOf(read.extensionClasses()).sort()).toEqual(["b/demo", "c/demo"]);
  });

  it("are refused whole by the refusal of their one list, the ClusterClasses read all the same", async () => {
    const data = host.cluster.get(EXTENSIONS);

    if (data !== undefined) data.failures = [{ namespace: "", error: refusal() }];

    const read = newRead();

    start(read);
    await settled();

    const [extensions, classes] = read.kinds();

    expect(stateOf(read)).toBe("held");
    expect(listNotices(read.state, extensions, [classes], 0).inPlaceOfRows).toMatchObject({
      id: "list:restricted",
      messages: ["forbidden"],
    });
    expect(namesOf(read.extensionClasses())).toEqual(["a/demo", "b/demo"]);
  });

  it("hold the ExtensionConfigs back while the reload of their watch fails, until it works", async () => {
    const read = newRead();

    start(read);
    await settled();
    storeOf(EXTENSIONS).failReload(new Error("expired"));
    expect(stateOf(read)).toBe("held");
    storeOf(EXTENSIONS).recoverReload();
    expect(stateOf(read)).toBe("read");
  });

  it("start each kind alone as the host registers its API, the ExtensionConfigs first", async () => {
    host.reset();
    hold();
    built = host.builtStores.length;

    const read = newRead();

    start(read);
    await settled();
    expect(read.state).toBe(NO_READS);
    expect([read.extensionConfigs(), read.extensionClasses()]).toEqual([
      { key: undefined, items: [] },
      { key: undefined, items: [] },
    ]);
    expect(read.kinds()).toEqual([]);

    host.registerApi(APIS.clusterClasses, new FakeStore(APIS.clusterClasses));
    await settled();
    expect(storesOf(CLASSES)).toEqual([]);

    host.registerApi(EXTENSION_API, new FakeStore(EXTENSION_API));
    await settled();
    expect(stateOf(read)).toBe("read");
    expect(namesOf(read.extensionClasses())).toEqual(["a/demo", "b/demo"]);

    // Another API of the classes takes their store alone.
    host.registerApi({ ...APIS.clusterClasses });
    await settled();
    expect(storesOf(CLASSES)).toHaveLength(2);
    expect(endedOf(CLASSES)).toEqual([true]);
    expect(loadsOf(EXTENSIONS)).toHaveLength(1);
  });

  it("end every watch, and a load that runs, as they stop, and follow the filter no more", async () => {
    const release = host.deferLoadsOf(CLASSES);
    const read = newRead();
    const stop = start(read);

    await settled();
    stop();
    expect(endedOf(EXTENSIONS)).toEqual([true]);
    expect(loadsOf(CLASSES)[0].reqInit.signal.aborted).toBe(true);
    release();
    select(["c"]);
    await settled();
    expect(storeOf(CLASSES).subscribe.mock.calls).toEqual([]);
    expect(loadsOf(CLASSES)).toHaveLength(1);
    expect(read.state.filter?.namespaces).toEqual(["a", "b"]);
  });

  it("leave one read running after a start, a stop and a start in one task, as the second run of an effect", async () => {
    const read = newRead();
    const stop = start(read);

    stop();
    start(read);
    await settled();
    for (const base of [EXTENSIONS, CLASSES]) {
      expect(storesOf(base)).toHaveLength(1);
      expect(loadsOf(base).map(({ reqInit }) => reqInit.signal.aborted)).toEqual([true, false]);
      expect(endedOf(base)).toEqual([false]);
    }
    expect(stateOf(read)).toBe("read");
  });
});
