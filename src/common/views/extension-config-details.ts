/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The details of an ExtensionConfig (SPEC-0015, P11), as pure functions of its row, of the namespaces that the host holds
// and of the ClusterClasses that the view read: the sections that the page and the panel in the details of the host both
// show. The endpoint, the bundle and the settings come from `src/common/parsers/extension-config.ts` alone (P14).

import { bundleSet, endpointOf, settingKeysOf } from "../parsers/extension-config";
import { INJECT_CA_ANNOTATION } from "../status/freshness";
import { conditionOf } from "./cluster-cells";
import { conditionViews } from "./cluster-details";
import { selectorIsValid, selectorSelects, selectorText } from "./label-selector";
import { extensionConfigStatusSection } from "./node-details";
import { annotationOf, compareText, fieldsOf, listOf, nameOf, namespaceOf, textOf } from "./objects";
import { countReadOf } from "./read-state";
import { EXTENSION_CONFIG_WORDS as WORDS } from "./words";

import type { KubeObjectData } from "../status/index";
import type { ConditionView } from "./cluster-details";
import type { ExtensionConfigRow, KindObjects } from "./context";
import type { NodeStatusSection } from "./node-details";
import type { CountRead, ReadsState } from "./read-state";

// The namespaces of the store of the host, with their labels: `labelsKnown` is false when the host holds none of them,
// or no label of any, as for a user whose namespaces are written in the settings of the cluster.
export interface HostNamespaces {
  readonly labelsKnown: boolean;
  readonly items: readonly { readonly name: string; readonly labels: Readonly<Record<string, string>> }[];
}

// The selector of the namespaces, in its five cases (P10, P11, 5).
export type NamespacesView =
  // An empty selector, which matches every namespace.
  | { readonly state: "all" }
  // No selector, which matches none (fact 7).
  | { readonly state: "not-set" }
  // One that Kubernetes refuses.
  | { readonly state: "not-valid" }
  // One that the host cannot match, since it holds no labels.
  | { readonly state: "labels-not-known"; readonly selector: string }
  // The names of the namespaces that it matches, sorted.
  | { readonly state: "selected"; readonly selector: string; readonly names: readonly string[] };

// The one place that reads the selector, for the cell of the list and for the section. An absent one and an empty one are
// told apart before the functions of the selectors, which read the two alike: the first matches no namespace, the second
// every one (fact 7).
export function namespacesViewOf(extension: KubeObjectData, namespaces: HostNamespaces): NamespacesView {
  const selector = fieldsOf(extension.spec)?.namespaceSelector;

  if (selector === undefined || selector === null) return { state: "not-set" };
  if (!selectorIsValid(selector)) return { state: "not-valid" };

  const text = selectorText(selector, "") ?? "";

  if (text === "") return { state: "all" };
  if (!namespaces.labelsKnown) return { state: "labels-not-known", selector: text };
  return {
    state: "selected",
    selector: text,
    names: namespaces.items
      .filter(({ labels }) => selectorSelects(selector, labels, "all"))
      .map(({ name }) => name)
      .sort(compareText),
  };
}

// The endpoint in one text, as the cell of the list and the search show it (P10), undefined for one with none; and why.
export interface EndpointView {
  readonly text: string | undefined;
  readonly why: string | undefined;
  // The rows of the section Endpoint (P11, 3), in their order, each a name and its text.
  readonly rows: readonly EndpointRow[];
}

export interface EndpointRow {
  readonly id: "service" | "url" | "port" | "path" | "bundle";
  readonly name: string;
  readonly text: string;
  // The Secret from which the controller copies the bundle, a sentence under it.
  readonly remark?: string;
}

const NOT_WRITTEN = "N/A";

// Whether a bundle is set, and the Secret that the annotation names (fact 8): the one from which the bundle was copied,
// or, with none set, the one from which it is still to be; neither for a bundle that cannot be read.
function bundleRow(extension: KubeObjectData): EndpointRow {
  const set = bundleSet(extension);
  const secret = annotationOf(extension, INJECT_CA_ANNOTATION);

  return {
    id: "bundle",
    name: WORDS.bundle,
    text: set === true ? WORDS.bundleSet : set === false ? WORDS.bundleNotSet : WORDS.notReadable,
    ...(secret === undefined || secret === "" || typeof set !== "boolean"
      ? {}
      : { remark: set ? WORDS.injectedFrom(secret) : WORDS.toBeInjectedFrom(secret) }),
  };
}

// The endpoint from what the module of P14 answers, and nothing else of the two fields that it alone names.
export function endpointViewOf(extension: KubeObjectData): EndpointView {
  const endpoint = endpointOf(extension);
  const bundle = bundleRow(extension);

  switch (endpoint.form) {
    case "none":
      return { text: undefined, why: WORDS.noEndpoint, rows: [bundle] };
    case "url-not-parsed":
      return {
        text: WORDS.urlNotReadable,
        why: undefined,
        rows: [{ id: "url", name: WORDS.urlHost, text: WORDS.urlNotReadable }, bundle],
      };
    case "service":
    case "url": {
      const service = endpoint.form === "service";
      const target = service ? `${endpoint.namespace ?? NOT_WRITTEN}/${endpoint.name ?? NOT_WRITTEN}` : endpoint.host;
      const port = endpoint.port === undefined ? NOT_WRITTEN : String(endpoint.port);

      return {
        text: service ? WORDS.service(target, port) : WORDS.url(target, endpoint.port),
        why: undefined,
        rows: [
          service
            ? { id: "service", name: WORDS.serviceName, text: target }
            : { id: "url", name: WORDS.urlHost, text: target },
          { id: "port", name: WORDS.port, text: port },
          { id: "path", name: WORDS.path, text: endpoint.pathSet ? WORDS.pathSet : WORDS.pathNone },
          bundle,
        ],
      };
    }
  }
}

// A handler of the last discovery that worked (P11, 4).
export interface HandlerView {
  readonly name: string;
  readonly hook: string;
  readonly apiVersion: string | undefined;
  readonly timeout: string;
  readonly failurePolicy: string;
}

export interface HandlersView {
  // Sorted by the hook, then by the name.
  readonly rows: readonly HandlerView[];
  // Why there is none (P10).
  readonly none: string | undefined;
  // What stands above rows that `Discovered` does not confirm.
  readonly lastDiscovery: string | undefined;
}

interface Handler extends HandlerView {
  // The name as written, undefined when it is not text: no class can name it.
  readonly written: string | undefined;
}

// The handlers of the status, sorted by the hook, then by the name. A timeout of 0 is one that is not set, and means the
// default (fact 11).
function handlersOf(extension: KubeObjectData): Handler[] {
  return listOf(fieldsOf(extension.status)?.handlers)
    .flatMap((each) => {
      const fields = fieldsOf(each);

      if (fields === undefined) return [];

      const requestHook = fieldsOf(fields.requestHook);
      const seconds = fields.timeoutSeconds;
      const written = textOf(fields.name);

      return [
        {
          written,
          name: written ?? NOT_WRITTEN,
          hook: textOf(requestHook?.hook) ?? NOT_WRITTEN,
          apiVersion: textOf(requestHook?.apiVersion),
          timeout: typeof seconds === "number" && seconds > 0 ? WORDS.timeout(seconds) : WORDS.timeoutDefault,
          failurePolicy: textOf(fields.failurePolicy) || WORDS.failurePolicyDefault,
        },
      ];
    })
    .sort((one, other) => compareText(one.hook, other.hook) || compareText(one.name, other.name));
}

export function handlersViewOf({ extension, conditions }: ExtensionConfigRow): HandlersView {
  const discovered = conditionOf(conditions, "Discovered")?.status === "True";
  const rows = handlersOf(extension).map(({ written: _written, ...handler }) => handler);

  return {
    rows,
    none: rows.length > 0 ? undefined : discovered ? WORDS.answersNoHook : WORDS.noHandler,
    lastDiscovery: rows.length > 0 && !discovered ? WORDS.lastDiscovery : undefined,
  };
}

// A ClusterClass that names a handler of this extension for its upgrade plan (P11, 7).
export interface ClassOfExtension {
  readonly namespace: string;
  readonly name: string;
  // The name of the handler, as the class writes it.
  readonly handler: string;
  // Whether `status.handlers` holds it, equal as text.
  readonly discovered: boolean;
}

// A line of "Used by": the ClusterClasses of the upgrade plan, with how they were read, or a sentence for the hooks that
// it names.
export type UsedByLine =
  | {
      readonly form: "classes";
      readonly hook: string;
      readonly classes: readonly ClassOfExtension[];
      readonly read: CountRead;
    }
  | { readonly form: "sentence"; readonly hook: string; readonly text: string };

const UPGRADE_PLAN = "GenerateUpgradePlan";

// Whom the release calls the hooks for, but that of the upgrade plan (fact 12), each line with its sentence.
const CALLED_FOR: readonly { readonly hooks: readonly string[]; readonly text: string }[] = [
  { hooks: ["GeneratePatches", "ValidateTopology", "DiscoverVariables"], text: WORDS.externalPatches },
  {
    hooks: [
      "BeforeClusterCreate",
      "AfterControlPlaneInitialized",
      "BeforeClusterUpgrade",
      "BeforeControlPlaneUpgrade",
      "AfterControlPlaneUpgrade",
      "BeforeWorkersUpgrade",
      "AfterWorkersUpgrade",
      "AfterClusterUpgrade",
      "BeforeClusterDelete",
    ],
    text: WORDS.everyCluster,
  },
  { hooks: ["CanUpdateMachineSet"], text: WORDS.inPlace("MachineSets") },
  { hooks: ["CanUpdateMachine", "UpdateMachine"], text: WORDS.inPlace("Machines") },
];

// The text that a class writes in the one field of it that this view reads (SPEC-0015, "What the views read").
function planHandlerOf(clusterClass: KubeObjectData): string | undefined {
  const upgrade = fieldsOf(fieldsOf(clusterClass.spec)?.upgrade);

  return textOf(fieldsOf(upgrade?.external)?.generateUpgradePlanExtension);
}

// "Used by" (P11, 7), in the order of fact 12: the classes whose upgrade plan names a handler of the extension, equal as
// text, or one that would be its own, by the name after the last dot, and that the status does not hold; and the
// sentence of every other hook that a handler answers. The line of the classes is there while a handler answers the hook
// of the upgrade plan, while a class names one, and while the classes, not read or read in part, may hide one that does.
export function usedByOf(extension: KubeObjectData, classes: KindObjects, reads: ReadsState): readonly UsedByLine[] {
  const handlers = handlersOf(extension);
  const hooks = new Set(handlers.map(({ hook }) => hook));
  const names = new Set(handlers.map(({ written }) => written));
  const suffix = `.${nameOf(extension) ?? ""}`;
  const read = countReadOf(reads, classes.key);
  const named = classes.items
    .flatMap((clusterClass): ClassOfExtension[] => {
      const handler = planHandlerOf(clusterClass);

      if (handler === undefined || handler === "") return [];

      const discovered = names.has(handler);

      return discovered || handler.endsWith(suffix)
        ? [{ namespace: namespaceOf(clusterClass) ?? "", name: nameOf(clusterClass) ?? "", handler, discovered }]
        : [];
    })
    .sort((one, other) => compareText(one.namespace, other.namespace) || compareText(one.name, other.name));
  const mayHide = read.state === "not-counted" || read.state === "in-part";

  return [
    ...(hooks.has(UPGRADE_PLAN) || named.length > 0 || mayHide
      ? [{ form: "classes" as const, hook: UPGRADE_PLAN, classes: named, read }]
      : []),
    ...CALLED_FOR.flatMap(({ hooks: called, text }) => {
      const answered = called.filter((hook) => hooks.has(hook));

      return answered.length === 0 ? [] : [{ form: "sentence" as const, hook: answered.join(", "), text }];
    }),
  ];
}

export interface ExtensionConfigDetails {
  readonly status: NodeStatusSection;
  readonly endpoint: EndpointView;
  readonly handlers: HandlersView;
  readonly namespaces: NamespacesView;
  readonly settingKeys: readonly string[];
  readonly usedBy: readonly UsedByLine[];
  readonly conditions: readonly ConditionView[] | undefined;
}

// The sections of the details of an ExtensionConfig, from its row.
export function extensionConfigDetailsOf(
  row: ExtensionConfigRow,
  namespaces: HostNamespaces,
  classes: KindObjects,
  reads: ReadsState,
): ExtensionConfigDetails {
  const { extension } = row;

  return {
    status: extensionConfigStatusSection(row),
    endpoint: endpointViewOf(extension),
    handlers: handlersViewOf(row),
    namespaces: namespacesViewOf(extension, namespaces),
    settingKeys: settingKeysOf(extension),
    usedBy: usedByOf(extension, classes, reads),
    conditions: conditionViews(row.conditions),
  };
}
