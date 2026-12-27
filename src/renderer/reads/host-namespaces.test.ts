import { autorun, runInAction } from "mobx";
import { beforeEach, describe, expect, it } from "vitest";
import { host, Renderer } from "../../../test/freelens-extensions";
import { hostNamespaces } from "./host-namespaces";

// The namespaces that the host holds, for the selector of an ExtensionConfig (SPEC-0015, "What the views read", P11, 5).

function namespace(name: string, labels?: Readonly<Record<string, string>>) {
  return { getName: () => name, metadata: { name, ...(labels === undefined ? {} : { labels }) } };
}

const NAMED = "kubernetes.io/metadata.name";

function hold(items: readonly unknown[]) {
  runInAction(() => {
    host.namespaceStore.items = [...items];
  });
}

beforeEach(() => host.reset());

describe("the namespaces of the host (SPEC-0015, P11)", () => {
  it("are those of its store, each with its labels", () => {
    hold([namespace("a", { [NAMED]: "a", tier: "one" }), namespace("b", { [NAMED]: "b" })]);
    expect(hostNamespaces()).toEqual({
      labelsKnown: true,
      items: [
        { name: "a", labels: { [NAMED]: "a", tier: "one" } },
        { name: "b", labels: { [NAMED]: "b" } },
      ],
    });
  });

  it("say that their labels are not known where none has one, as the namespaces that the user lists in the settings", () => {
    hold([namespace("a"), namespace("b", {})]);
    expect(hostNamespaces()).toEqual({
      labelsKnown: false,
      items: [
        { name: "a", labels: {} },
        { name: "b", labels: {} },
      ],
    });
  });

  it("know the labels of the others where one namespace has none", () => {
    hold([namespace("a"), namespace("b", { [NAMED]: "b" })]);
    expect(hostNamespaces().labelsKnown).toBe(true);
  });

  it("are none, with no label known, where the store holds none or the host gives none", () => {
    expect(hostNamespaces()).toEqual({ labelsKnown: false, items: [] });

    const held = Object.getOwnPropertyDescriptor(Renderer.K8sApi, "namespaceStore") as PropertyDescriptor;

    Object.defineProperty(Renderer.K8sApi, "namespaceStore", { configurable: true, get: () => undefined });
    try {
      expect(hostNamespaces()).toEqual({ labelsKnown: false, items: [] });
    } finally {
      Object.defineProperty(Renderer.K8sApi, "namespaceStore", held);
    }
  });

  // The store of the stub has no `loadAll`: a call of it would throw.
  it("are followed as the store of the host changes, and never loaded", () => {
    const seen: string[][] = [];
    const stop = autorun(() => seen.push(hostNamespaces().items.map(({ name }) => name)));

    hold([namespace("a", { [NAMED]: "a" })]);
    stop();
    expect(seen).toEqual([[], ["a"]]);
    expect(host.namespaceStore).not.toHaveProperty("loadAll");
  });
});
