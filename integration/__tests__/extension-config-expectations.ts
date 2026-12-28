/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the page of the runtime extensions and the details of an ExtensionConfig must show of the seven of the fixtures
// (SPEC-0015, P10 to P12 and P15), written by hand: `test/extension-config-expectations.test.ts` holds it against the
// fixtures and against the functions of the views.

import { IP_ADDRESSES_STATE } from "./ip-address-expectations";

import type { ReadExtensionConfigRow } from "./runtime-extensions-page";

/** What the list and the details must show of an ExtensionConfig. */
export interface ExpectedExtensionConfig extends ReadExtensionConfigRow {
  // The lines of the tooltip of a cell, by its column, for the cells that have one.
  readonly tooltips: Readonly<Record<string, readonly string[]>>;
  // The words that a section of the details must hold, by its name; a section that is not named must not be there.
  readonly sections: Readonly<Record<string, readonly string[]>>;
}

/**
 * The namespace that the selector of `selected` takes beside that of the fixtures, which another set of the fixtures makes:
 * the count of the cell and of the details is right only while the cluster holds it.
 */
export const SELECTED_NAMESPACE = "freelens-capi-healthy";

/** The classes of the fixtures whose upgrade plan names a handler of `discovered`, one that it has and one that it has not. */
export const PLAN_CLASS = "freelens-capi-plan-discovered";
export const GONE_PLAN_CLASS = "freelens-capi-plan-gone";

const SELECTOR = `kubernetes.io/metadata.name in (${IP_ADDRESSES_STATE}, ${SELECTED_NAMESPACE})`;

// The answer of a discovery that failed, as the controller writes it, and its headline, the same line.
const DISCOVERY_ERROR =
  'Error in discovery: failed to discover extension "not-discovered": http call failed: Post "https://extensions.example:9443": dial tcp: lookup extensions.example on 10.96.0.10:53: no such host';

const IDLE = { word: "Idle", state: "", tone: "info" };
const PAUSED = { word: "Paused", state: "", tone: "terminated" };

const TABLE_HEAD = "Name | Hook | Timeout | Failure policy";
const NO_HANDLER = "No handler discovered yet";
const TO_BE_INJECTED = `To be injected from the Secret ${IP_ADDRESSES_STATE}/extension-ca`;
const NOT_PAUSED = "False, NotPaused since";
const CALLED = {
  machine: "Called for the Machines of the namespaces above, to update them in place",
  cluster: "Called for every Cluster with a managed topology of the namespaces above",
  patches: "Called for the ClusterClasses whose patches name it, which this view does not read",
};

// The Status of the details (P11), whose note on the controller stands in each: the cluster runs none.
function status(health: string, restsOn: string, ...lines: readonly string[]): readonly string[] {
  return [
    `Health: ${health}`,
    `Rests on: ${restsOn}`,
    ...lines,
    "The availability of the controller of cluster-api is not known.",
  ];
}

const HEALTHY = status(
  "Healthy",
  "Discovered: True",
  "Activities: Idle",
  "Summary: Discovered: True, Discovered since",
);
const NOT_WRITTEN = "Discovered, not written yet";

// An endpoint by its Service, or by the host of its URL, with what the view says of its path and of its bundle (P11, P14).
function endpoint(where: string, port: number, path: "set" | "none", bundle: "set" | "not set"): readonly string[] {
  return [where, `Port: ${port}`, `Path: ${path}`, `CA bundle: ${bundle}`];
}

const serviceOf = (name: string) => `Service: ${IP_ADDRESSES_STATE}/${name}`;

// An ExtensionConfig that no discovery answered for yet, by its Service.
function notWritten(name: string, own: Partial<ExpectedExtensionConfig>): ExpectedExtensionConfig {
  return {
    name,
    namespace: "",
    endpoint: `Service ${IP_ADDRESSES_STATE}/${name}:443`,
    handlers: "0",
    namespaces: "All",
    activities: [IDLE],
    health: "Unknown",
    stale: false,
    status: "N/A",
    tooltips: { handlers: [NO_HANDLER], status: ["Not written yet"] },
    sections: {},
    ...own,
  };
}

/** The ExtensionConfigs of the fixtures in the default order of the list. */
export const EXPECTED_EXTENSION_CONFIGS: readonly ExpectedExtensionConfig[] = [
  {
    name: "not-discovered",
    namespace: "",
    endpoint: "URL extensions.example:9443",
    handlers: "2",
    namespaces: "All",
    activities: [IDLE],
    health: "Unhealthy",
    stale: false,
    status: DISCOVERY_ERROR,
    tooltips: { handlers: ["BeforeClusterDelete", "CanUpdateMachineSet"], status: [DISCOVERY_ERROR] },
    sections: {
      metadata: [],
      status: [
        ...status(
          "Unhealthy",
          "Discovered: False",
          "Activities: Idle",
          "Summary: Discovered: False, NotDiscovered since",
          DISCOVERY_ERROR,
        ),
        "When the controllers start again, they try the discovery for 60 seconds and then stop: no Cluster is reconciled until it works",
      ],
      endpoint: endpoint("URL host: extensions.example", 9443, "set", "not set"),
      handlers: [
        "From the last discovery that worked",
        TABLE_HEAD,
        "before-delete.not-discovered | BeforeClusterDelete | 5 s | Ignore",
        "can-update-set.not-discovered | CanUpdateMachineSet | 10 s | Fail",
      ],
      namespaces: ["Selector: All namespaces"],
      "used-by": [
        `BeforeClusterDelete: ${CALLED.cluster}`,
        "CanUpdateMachineSet: Called for the MachineSets of the namespaces above, to update them in place",
      ],
      conditions: ["False, NotDiscovered since", DISCOVERY_ERROR, NOT_PAUSED],
      events: [],
    },
  },
  notWritten("ca-pending", {
    stale: true,
    sections: {
      metadata: [],
      status: status(
        "Unknown",
        NOT_WRITTEN,
        "Activities: Idle",
        `Freshness: stale CA not injected, The controller runs no discovery until it can copy the CA from the Secret ${IP_ADDRESSES_STATE}/extension-ca`,
      ),
      endpoint: [...endpoint(serviceOf("ca-pending"), 443, "none", "not set"), TO_BE_INJECTED],
      handlers: [NO_HANDLER],
      namespaces: ["Selector: All namespaces"],
      conditions: [NOT_PAUSED],
      events: [],
    },
  }),
  notWritten("never", {
    activities: [{ word: "Unknown", state: "", tone: "vague" }],
    sections: {
      metadata: [],
      status: status("Unknown", NOT_WRITTEN, "Activities: Unknown"),
      endpoint: endpoint(serviceOf("never"), 443, "none", "not set"),
      handlers: [NO_HANDLER],
      namespaces: ["Selector: All namespaces"],
      events: [],
    },
  }),
  notWritten("paused", {
    activities: [PAUSED],
    stale: true,
    sections: {
      metadata: [],
      status: status(
        "Unknown",
        NOT_WRITTEN,
        "Activities: Paused",
        "Paused by its own annotation cluster.x-k8s.io/paused",
        "Freshness: stale Paused since",
      ),
      endpoint: [...endpoint(serviceOf("paused"), 443, "none", "not set"), TO_BE_INJECTED],
      handlers: [NO_HANDLER],
      namespaces: ["Selector: All namespaces"],
      conditions: ["True, Paused since", "ExtensionConfig has the cluster.x-k8s.io/paused annotation"],
      events: [],
    },
  }),
  {
    name: "discovered",
    namespace: "",
    endpoint: `Service ${IP_ADDRESSES_STATE}/discovered:443`,
    handlers: "4",
    namespaces: "All",
    activities: [IDLE],
    health: "Healthy",
    stale: false,
    status: "Discovered",
    tooltips: { handlers: ["BeforeClusterCreate", "GeneratePatches", "GenerateUpgradePlan", "UpdateMachine"] },
    sections: {
      metadata: [],
      status: HEALTHY,
      endpoint: endpoint(serviceOf("discovered"), 443, "set", "not set"),
      handlers: [
        TABLE_HEAD,
        "create.discovered | BeforeClusterCreate | 10 s | Fail",
        "patch.discovered | GeneratePatches | 10 s | Fail",
        "plan.discovered | GenerateUpgradePlan | 10 s | Fail",
        "update.discovered | UpdateMachine | 10 s (default) | Fail",
      ],
      namespaces: ["Selector: All namespaces"],
      "used-by": [
        `GenerateUpgradePlan: ${IP_ADDRESSES_STATE}/${PLAN_CLASS}: plan.discovered`,
        `${IP_ADDRESSES_STATE}/${GONE_PLAN_CLASS}: gone.discovered`,
        "Not discovered",
        `GeneratePatches: ${CALLED.patches}`,
        `BeforeClusterCreate: ${CALLED.cluster}`,
        `UpdateMachine: ${CALLED.machine}`,
      ],
      conditions: ["True, Discovered since", NOT_PAUSED],
      events: [],
    },
  },
  {
    name: "selected",
    namespace: "",
    endpoint: `Service ${IP_ADDRESSES_STATE}/selected:443`,
    handlers: "1",
    namespaces: "2 selected",
    activities: [IDLE],
    health: "Healthy",
    stale: false,
    status: "Discovered",
    tooltips: { handlers: ["CanUpdateMachine"], namespaces: [SELECTOR] },
    sections: {
      metadata: [],
      status: HEALTHY,
      endpoint: endpoint(serviceOf("selected"), 443, "none", "not set"),
      handlers: [TABLE_HEAD, "can-update.selected | CanUpdateMachine | 10 s | Fail"],
      namespaces: [`Selector: ${SELECTOR}`, "Namespaces: 2 selected", SELECTED_NAMESPACE, IP_ADDRESSES_STATE],
      "used-by": [`CanUpdateMachine: ${CALLED.machine}`],
      conditions: ["True, Discovered since", NOT_PAUSED],
      events: [],
    },
  },
  {
    name: "with-settings",
    namespace: "",
    endpoint: "URL settings.example:443",
    handlers: "1",
    namespaces: "All",
    activities: [IDLE],
    health: "Healthy",
    stale: false,
    status: "Discovered",
    tooltips: { handlers: ["ValidateTopology"] },
    sections: {
      metadata: [],
      status: HEALTHY,
      endpoint: endpoint("URL host: settings.example", 443, "none", "set"),
      handlers: [TABLE_HEAD, "validate.with-settings | ValidateTopology | 10 s | Fail"],
      namespaces: ["Selector: All namespaces"],
      "setting-keys": ["Keys: 2", "logLevel", "registry"],
      "used-by": [`ValidateTopology: ${CALLED.patches}`],
      conditions: ["True, Discovered since", NOT_PAUSED],
      events: [],
    },
  },
];
