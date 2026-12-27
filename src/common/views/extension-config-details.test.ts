import { describe, expect, it } from "vitest";
import { CAPTURE, fixtureSet, ofKind } from "../../../test/fixture-sets";
import { withCondition, withMetadata, withoutCondition, withSpec, withStatus } from "../../../test/status-objects";
import {
  EXTENSION_KINDS,
  extensionConfigFixtures,
  extensionReadsOf,
  extensionSourceOf,
  hostObjects,
} from "../../../test/view-sources";
import { extensionConfigRowOf, StatusMemo } from "./context";
import {
  endpointViewOf,
  extensionConfigDetailsOf,
  handlersViewOf,
  namespacesViewOf,
  usedByOf,
} from "./extension-config-details";
import { EXTENSION_CONFIG_WORDS as WORDS } from "./words";

import type { ExtensionSourceOptions } from "../../../test/view-sources";
import type { ExtensionConfigObject, KubeObjectData } from "../status/index";
import type { HostNamespaces } from "./extension-config-details";

// The cases of SPEC-0015, "Tests", "Unit", `extension-config-details.test.ts` (P11): the endpoint, the handlers and
// their order, the line of the last discovery, the namespaces in their five cases, "Used by" for each row of fact 12, a
// handler that the status does not hold, a field with no dot and one with two, the line of the start of the controllers,
// and that no marker of the fixtures is in what the functions answer (P14). From the ExtensionConfigs of the fixtures and
// from copies of them for what none holds.

const NAME_LABEL = "kubernetes.io/metadata.name";
const IP_ADDRESSES = "freelens-capi-ip-addresses";
const HEALTHY = "freelens-capi-healthy";

const NAMESPACES: HostNamespaces = {
  labelsKnown: true,
  items: [IP_ADDRESSES, "default", HEALTHY].map((name) => ({ name, labels: { [NAME_LABEL]: name } })),
};
const NO_LABELS: HostNamespaces = { labelsKnown: false, items: [{ name: HEALTHY, labels: {} }] };

function extensionOf(name: string): ExtensionConfigObject {
  const found = extensionConfigFixtures().find((object) => object.metadata.name === name);

  if (found === undefined) throw new Error(`No ExtensionConfig ${name}`);
  return found as unknown as ExtensionConfigObject;
}

function rowOf(extension: ExtensionConfigObject) {
  return extensionConfigRowOf(extensionSourceOf([]).index(), extension, CAPTURE, new StatusMemo());
}

// The endpoint fields are free text for the types of a view: the case writes them.
const withEndpoint = (fields: Record<string, unknown> | undefined) =>
  withSpec(extensionOf("discovered"), { clientConfig: fields });
const withSelector = (namespaceSelector: unknown) => withSpec(extensionOf("discovered"), { namespaceSelector });
const handler = (name: unknown, hook: unknown, more: Record<string, unknown> = {}) => ({
  name,
  requestHook: { apiVersion: "hooks.runtime.cluster.x-k8s.io/v1alpha1", hook },
  timeoutSeconds: 10,
  failurePolicy: "Fail",
  ...more,
});
const withHandlers = (...handlers: unknown[]) => withStatus(extensionOf("discovered"), { handlers });

const textsOf = (extension: KubeObjectData) =>
  endpointViewOf(extension).rows.map(({ name, text }) => `${name}: ${text}`);

describe("the endpoint of an ExtensionConfig (SPEC-0015, P10, P11, 3)", () => {
  it("is a Service with its namespace, its name and its port, whether a path is set and whether a bundle is", () => {
    const view = endpointViewOf(extensionOf("discovered"));

    expect(view.text).toBe(`Service ${IP_ADDRESSES}/discovered:443`);
    expect(view.why).toBeUndefined();
    expect(textsOf(extensionOf("discovered"))).toEqual([
      `Service: ${IP_ADDRESSES}/discovered`,
      "Port: 443",
      "Path: set",
      "CA bundle: not set",
    ]);
    expect(textsOf(extensionOf("selected"))).toContain("Path: none");
  });

  it("has the port 443 for a Service that sets none", () => {
    expect(endpointViewOf(withEndpoint({ service: { namespace: "a", name: "b" } })).text).toBe("Service a/b:443");
  });

  it("is a URL by its host and its port alone", () => {
    expect(endpointViewOf(extensionOf("not-discovered")).text).toBe("URL extensions.example:9443");
    expect(textsOf(extensionOf("not-discovered"))).toEqual([
      "URL host: extensions.example",
      "Port: 9443",
      "Path: set",
      "CA bundle: not set",
    ]);
    expect(endpointViewOf(extensionOf("with-settings")).text).toBe("URL settings.example:443");
    expect(textsOf(extensionOf("with-settings"))).toContain("CA bundle: set");
  });

  it("has no port for a URL whose scheme gives none", () => {
    const view = endpointViewOf(withEndpoint({ url: "http://extensions.example" }));

    expect(view.text).toBe("URL extensions.example");
    expect(view.rows.find(({ id }) => id === "port")?.text).toBe("N/A");
  });

  it("says a URL that does not parse, with nothing of it", () => {
    const view = endpointViewOf(withEndpoint({ url: "never-shown not a URL" }));

    expect(view.text).toBe("URL not readable");
    expect(view.rows.map(({ id, text }) => [id, text])).toEqual([
      ["url", "URL not readable"],
      ["bundle", "not set"],
    ]);
    expect(JSON.stringify(view)).not.toContain("never-shown");
  });

  it("has no text and says why with neither a service nor a URL", () => {
    expect(endpointViewOf(withEndpoint(undefined))).toMatchObject({ text: undefined, why: WORDS.noEndpoint });
  });

  it("says a bundle that cannot be read", () => {
    expect(textsOf(withEndpoint({ url: "https://a.example", caBundle: 7 }))).toContain("CA bundle: not readable");
  });

  it("names the Secret of the annotation: the one of the bundle, or, with none set, the one it is still to come from", () => {
    const remark = (extension: KubeObjectData) =>
      endpointViewOf(extension).rows.find(({ id }) => id === "bundle")?.remark;
    const pending = extensionOf("ca-pending");

    expect(remark(pending)).toBe(`To be injected from the Secret ${IP_ADDRESSES}/extension-ca`);
    expect(remark(withSpec(pending, { clientConfig: { url: "https://a.example", caBundle: "eA==" } }))).toBe(
      `Injected from the Secret ${IP_ADDRESSES}/extension-ca`,
    );
    // Of a bundle that cannot be read, neither is known.
    expect(remark(withSpec(pending, { clientConfig: { url: "https://a.example", caBundle: 7 } }))).toBeUndefined();
    expect(remark(extensionOf("with-settings"))).toBeUndefined();
  });
});

describe("the handlers of an ExtensionConfig (SPEC-0015, P11, 4)", () => {
  it("are sorted by hook, then by name, each as written, with the defaults of a timeout and of a policy", () => {
    expect(handlersViewOf(rowOf(extensionOf("discovered"))).rows).toEqual(
      [
        ["create.discovered", "BeforeClusterCreate", "10 s"],
        ["patch.discovered", "GeneratePatches", "10 s"],
        ["plan.discovered", "GenerateUpgradePlan", "10 s"],
        ["update.discovered", "UpdateMachine", "10 s (default)"],
      ].map(([name, hook, timeout]) => ({
        name,
        hook,
        timeout,
        failurePolicy: "Fail",
        apiVersion: "hooks.runtime.cluster.x-k8s.io/v1alpha1",
      })),
    );

    const { rows } = handlersViewOf(
      rowOf(
        withHandlers(
          handler("b.x", "UpdateMachine", { failurePolicy: undefined, timeoutSeconds: 0 }),
          handler("a.x", "UpdateMachine", { failurePolicy: "Ignore", timeoutSeconds: 5 }),
          handler("z.x", "BeforeClusterCreate"),
          handler(7, "CanUpdateMachine"),
          "not a handler",
        ),
      ),
    );

    expect(rows.map(({ name, timeout, failurePolicy }) => [name, timeout, failurePolicy])).toEqual([
      ["z.x", "10 s", "Fail"],
      ["N/A", "10 s", "Fail"],
      ["a.x", "5 s", "Ignore"],
      ["b.x", "10 s (default)", "Fail (default)"],
    ]);
  });

  it("say why there is none: not discovered yet, or no hook once Discovered is True", () => {
    expect(handlersViewOf(rowOf(extensionOf("never")))).toEqual({
      rows: [],
      none: "No handler discovered yet",
      lastDiscovery: undefined,
    });
    expect(handlersViewOf(rowOf(withHandlers())).none).toBe("It answers no hook");
  });

  it("are from the last discovery that worked while Discovered is False or absent, and never while it is True", () => {
    const discovered = extensionOf("discovered");
    const lineOf = (extension: ExtensionConfigObject) => handlersViewOf(rowOf(extension)).lastDiscovery;

    expect(lineOf(discovered)).toBeUndefined();
    expect(lineOf(extensionOf("not-discovered"))).toBe("From the last discovery that worked");
    expect(lineOf(withoutCondition(discovered, "Discovered"))).toBe("From the last discovery that worked");
    expect(lineOf(withCondition(discovered, "Discovered", { status: "Unknown" }))).toBe(
      "From the last discovery that worked",
    );
  });
});

describe("the namespaces of an ExtensionConfig, in their five cases (SPEC-0015, P11, 5)", () => {
  it("are all for the empty selector, whatever the host knows of their labels", () => {
    expect(namespacesViewOf(withSelector({}), NAMESPACES)).toEqual({ state: "all" });
    expect(namespacesViewOf(withSelector({ matchLabels: {} }), NO_LABELS)).toEqual({ state: "all" });
  });

  it("are not set for a selector that is absent, which matches none", () => {
    expect(namespacesViewOf(withSelector(undefined), NAMESPACES)).toEqual({ state: "not-set" });
    expect(namespacesViewOf(withSelector(null), NAMESPACES)).toEqual({ state: "not-set" });
  });

  it("are not valid for a selector that Kubernetes refuses", () => {
    expect(
      namespacesViewOf(withSelector({ matchExpressions: [{ key: "a", operator: "Near", values: ["b"] }] }), NAMESPACES),
    ).toEqual({ state: "not-valid" });
  });

  it("are those of the host that the selector matches, by name, with the selector in words", () => {
    const selector = `${NAME_LABEL} in (${IP_ADDRESSES}, ${HEALTHY})`;

    expect(namespacesViewOf(extensionOf("selected"), NAMESPACES)).toEqual({
      state: "selected",
      selector,
      names: [HEALTHY, IP_ADDRESSES],
    });
    expect(namespacesViewOf(extensionOf("selected"), { labelsKnown: true, items: [] })).toMatchObject({ names: [] });
    expect(namespacesViewOf(extensionOf("selected"), NO_LABELS)).toEqual({ state: "labels-not-known", selector });
  });
});

describe("whom an ExtensionConfig is used by (SPEC-0015, P11, 7; fact 12)", () => {
  const CLASSES = ofKind<KubeObjectData>(fixtureSet("ip-addresses"), "ClusterClass");

  // The classes with the handler that the upgrade plan of each names.
  const classNaming = (generateUpgradePlanExtension: unknown, name = "a-class") =>
    withMetadata(withSpec(CLASSES[0], { upgrade: { external: { generateUpgradePlanExtension } } }), { name });

  function linesOf(
    extension: ExtensionConfigObject,
    items: readonly KubeObjectData[] = CLASSES,
    options: ExtensionSourceOptions = {},
  ) {
    return usedByOf(
      extension,
      { key: options.classes === "not-served" ? undefined : EXTENSION_KINDS.classes.key, items },
      extensionReadsOf(options),
    );
  }
  const classesOf = (lines: ReturnType<typeof linesOf>) =>
    lines.flatMap((line) => (line.form === "classes" ? line.classes : []));

  it("names the ClusterClasses whose upgrade plan names a handler of it, and one whose handler it does not have, as not discovered", () => {
    expect(linesOf(extensionOf("discovered"))[0]).toMatchObject({ form: "classes", hook: "GenerateUpgradePlan" });
    expect(classesOf(linesOf(extensionOf("discovered")))).toEqual([
      { namespace: IP_ADDRESSES, name: "freelens-capi-plan-discovered", handler: "plan.discovered", discovered: true },
      { namespace: IP_ADDRESSES, name: "freelens-capi-plan-gone", handler: "gone.discovered", discovered: false },
    ]);
  });

  it("has the line of the classes with none of them for a hook of the upgrade plan that no class names", () => {
    expect(linesOf(extensionOf("discovered"), [])[0]).toMatchObject({ form: "classes", classes: [] });
  });

  it("names a class whose handler it does not have whatever its hooks", () => {
    const [line, ...others] = linesOf(extensionOf("never"), [classNaming("plan.never")]);

    expect(line).toMatchObject({ classes: [{ name: "a-class", handler: "plan.never", discovered: false }] });
    expect(others).toEqual([]);
    expect(linesOf(extensionOf("never"))).toEqual([]);
  });

  it.each([
    ["with no dot", "discovered"],
    ["of another extension", "plan.not-discovered"],
    ["that only begins as one of its own", "plan.discovered.other"],
    ["that is empty", ""],
    ["that is no text", 7],
    ["that is absent", undefined],
  ])("leaves out a class with a field %s", (_name, field) => {
    expect(classesOf(linesOf(extensionOf("discovered"), [classNaming(field)]))).toEqual([]);
  });

  it("takes a field with two dots as written: equal to no handler, and ending with the name of the extension", () => {
    expect(classesOf(linesOf(extensionOf("discovered"), [classNaming("a.plan.discovered")]))).toMatchObject([
      { handler: "a.plan.discovered", discovered: false },
    ]);
  });

  it("sorts the classes by namespace, then by name", () => {
    const classes = [
      classNaming("plan.discovered", "b"),
      classNaming("plan.discovered", "a"),
      withMetadata(classNaming("plan.discovered", "z"), { namespace: "a-namespace" }),
    ];

    expect(classesOf(linesOf(extensionOf("discovered"), classes)).map(({ name }) => name)).toEqual(["z", "a", "b"]);
  });

  it.each([
    ["GeneratePatches", WORDS.externalPatches],
    ["ValidateTopology", WORDS.externalPatches],
    ["DiscoverVariables", WORDS.externalPatches],
    ...[
      "BeforeClusterCreate",
      "AfterControlPlaneInitialized",
      "BeforeClusterUpgrade",
      "BeforeControlPlaneUpgrade",
      "AfterControlPlaneUpgrade",
      "BeforeWorkersUpgrade",
      "AfterWorkersUpgrade",
      "AfterClusterUpgrade",
      "BeforeClusterDelete",
    ].map((hook) => [hook, "Called for every Cluster with a managed topology of the namespaces above"]),
    ["CanUpdateMachineSet", "Called for the MachineSets of the namespaces above, to update them in place"],
    ["CanUpdateMachine", "Called for the Machines of the namespaces above, to update them in place"],
    ["UpdateMachine", "Called for the Machines of the namespaces above, to update them in place"],
  ])("says whom %s is called for", (hook, text) => {
    expect(linesOf(withHandlers(handler("a.b", hook)), [])).toEqual([{ form: "sentence", hook, text }]);
  });

  it("joins the hooks of one row of fact 12 in one line, those that it answers alone, and has no line for a hook that the release does not have", () => {
    const extension = withHandlers(
      handler("a.b", "UpdateMachine"),
      handler("b.b", "CanUpdateMachine"),
      handler("c.b", "DiscoverVariables"),
      handler("d.b", "GeneratePatches"),
      handler("e.b", "AnotherHook"),
    );

    expect(linesOf(extension, []).map(({ hook }) => hook)).toEqual([
      "GeneratePatches, DiscoverVariables",
      "CanUpdateMachine, UpdateMachine",
    ]);
  });

  it("has the line of the classes, with how they were read, also for an extension without the hook while they were not read, since one may name it", () => {
    const refused = { refused: true, message: "forbidden" };

    expect(linesOf(extensionOf("never"), [], { classes: refused })).toMatchObject([
      { form: "classes", read: { state: "not-counted", failures: [refused] } },
    ]);
    expect(linesOf(extensionOf("never"), [], { classes: "pending" })).toEqual([]);
    expect(linesOf(extensionOf("discovered"), [], { classes: "not-served" })[0]).toMatchObject({
      read: { state: "not-served" },
    });
  });
});

describe("the details of an ExtensionConfig (SPEC-0015, P11)", () => {
  const detailsOf = (extension: ExtensionConfigObject) =>
    extensionConfigDetailsOf(
      rowOf(extension),
      NAMESPACES,
      { key: EXTENSION_KINDS.classes.key, items: ofKind<KubeObjectData>(fixtureSet("ip-addresses"), "ClusterClass") },
      extensionReadsOf(),
    );

  it("have the keys of the settings, sorted, and the conditions of the model", () => {
    const details = detailsOf(extensionOf("with-settings"));

    expect(details.settingKeys).toEqual(["logLevel", "registry"]);
    expect(details.conditions?.map(({ condition }) => condition.type)).toEqual(["Discovered", "Paused"]);
    expect(detailsOf(extensionOf("discovered")).settingKeys).toEqual([]);
  });

  it("say of the start of the controllers while Discovered is False alone", () => {
    const notes = (name: string) => detailsOf(extensionOf(name)).status.notes;

    expect(notes("not-discovered")).toContain(WORDS.startOfControllers);
    for (const name of ["discovered", "never", "paused", "ca-pending"]) {
      expect(notes(name), name).not.toContain(WORDS.startOfControllers);
    }
  });

  it("hold no marker of the fixtures, whose places no view shows (P14)", () => {
    const fixtures = extensionConfigFixtures();

    expect(fixtures.filter((object) => JSON.stringify(object).includes("never-shown")).length).toBeGreaterThan(2);
    for (const [index, extension] of fixtures.entries()) {
      const answered = JSON.stringify(detailsOf(extension as unknown as ExtensionConfigObject));

      expect(answered, extension.metadata.name).not.toContain("never-shown");
      expect(answered, `${index}`).not.toContain("bmV2ZXItc2hvd24tYnVuZGxl");
    }
  });

  it("are the same from the objects of the host", () => {
    const [object] = hostObjects(extensionConfigFixtures().filter(({ metadata }) => metadata.name === "discovered"));

    expect(detailsOf(object as unknown as ExtensionConfigObject).endpoint).toEqual(
      detailsOf(extensionOf("discovered")).endpoint,
    );
  });
});
