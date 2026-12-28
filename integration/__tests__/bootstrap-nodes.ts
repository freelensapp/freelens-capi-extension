/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the session of the ClusterResourceSets reads and expects at the nodes of the bootstrap kinds in the tree of the
// Cluster of `bootstrap-content` (SPEC-0014, "In Freelens", case 4; P10 to P12; Safety, 4), worked out from the files
// of the fixtures with nothing of the views: the rules of P10 and P11 are written here a second time, with their words
// by hand, since what the nodes show would otherwise prove itself. Its name does not match `*.tests.ts`, so Vitest does
// not collect it as a session.

import { MARK } from "../../e2e/scripts/fixtures.mts";
import { neverShownProblems } from "./cluster-resource-sets-checks";
import { until } from "./tree-page";

import type { Locator } from "playwright";

import type { KubeObject } from "../../e2e/scripts/fixtures.mts";

/** The set whose nodes case 4 reads. */
export const BOOTSTRAP_STATE = "bootstrap-content";

const NODE_EVENTS = "capi-details-section-events";

/** The two sections of a node, and all the text of its drawer. */
export interface ReadBootstrapNode {
  // The test ids of the sections of the drawer, in their order.
  readonly sections: readonly string[];
  // Data Secret created, with the words nested under it, and Data Secret; null for a row that is not drawn.
  readonly created: string | null;
  readonly why: string | null;
  readonly secret: string | null;
  // The rows of Kubeadm configuration as `<label>: <text>`, the row Content the last.
  readonly configuration: readonly string[];
  readonly text: string;
}

/** What a node must show: `kind` and `name` of its object, the rest as `ReadBootstrapNode` has it, `why` without its age. */
export interface ExpectedBootstrapNode extends Omit<ReadBootstrapNode, "text"> {
  readonly kind: "KubeadmConfig" | "KubeadmConfigTemplate";
  readonly name: string;
  // The words that stand in the place of an error of its files (P12), which its text holds; undefined with no such
  // error.
  readonly cut: string | undefined;
}

/** A node of another kind that repeats the error of the files of a KubeadmConfig (fact 16), and what it says instead. */
export interface ExpectedMirror {
  readonly kind: string;
  readonly name: string;
  // Its place in the tree, as the parameter `details` of the page names it.
  readonly node: string;
  readonly cut: string;
}

type Fields = Readonly<Record<string, unknown>>;

function fieldsOf(value: unknown): Fields | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value) ? (value as Fields) : undefined;
}

function at(value: unknown, ...path: readonly string[]): unknown {
  return path.reduce<unknown>((item, key) => fieldsOf(item)?.[key], value);
}

function listAt(value: unknown, ...path: readonly string[]): readonly unknown[] {
  const found = at(value, ...path);

  return Array.isArray(found) ? found : [];
}

interface Condition {
  readonly type?: string;
  readonly status?: string;
  readonly reason?: string;
  readonly message?: string;
}

const conditionsAt = (object: KubeObject, ...path: readonly string[]) =>
  listAt(object, "status", ...path, "conditions") as readonly Condition[];

// The words of the last failure of the bootstrap data, by the reason of the deprecated condition (P6).
const FAILURES: Readonly<Record<string, string>> = {
  WaitingForClusterInfrastructure: "Waiting for the infrastructure of the Cluster",
  WaitingForControlPlaneAvailable: "Waiting for the control plane to be initialized",
  DataSecretGenerationFailed: "The data could not be built from this configuration",
  CertificatesGenerationFailed: "The certificates of the Cluster could not be read or made",
  CertificatesCorrupted: "The certificates of the Cluster could not be read or made",
};

// The words that P12 puts in the place of an error, by where the object holds it: after those that open the line of a
// condition, and in the place of the whole message of a deprecated one.
const PREPARE = "Failed to prepare spec.files:";
const CUT_LINE = `${PREPARE} (the rest is not shown: it can quote a file)`;
const CUT_WHOLE = "(not shown: it can quote a file)";

// The words that an object shows in the place of the error of the files, undefined for one that holds none: those of
// its conditions, else those of its deprecated ones, which a MachinePool alone shows (fact 17).
function cutOf(object: KubeObject): string | undefined {
  if (conditionsAt(object).some(({ message }) => message?.includes(PREPARE))) return CUT_LINE;
  return conditionsAt(object, "deprecated", "v1beta1").some(
    ({ status, reason }) => status === "False" && reason === "DataSecretGenerationFailed",
  )
    ? CUT_WHOLE
    : undefined;
}

// Why the data of a KubeadmConfig were not made (P6): with its `Ready` not `True`, the reason of the deprecated
// `CertificatesAvailable` when it is `False`, else that of `DataSecretAvailable`.
function whyOf(object: KubeObject): string | null {
  if (conditionsAt(object).find(({ type }) => type === "Ready")?.status === "True") return null;

  const failed = ["CertificatesAvailable", "DataSecretAvailable"].flatMap((type) =>
    conditionsAt(object, "deprecated", "v1beta1").filter(
      (condition) => condition.type === type && condition.status === "False",
    ),
  )[0];

  return FAILURES[failed?.reason ?? ""] ?? null;
}

const counted = (count: number, one: string) => `${count} ${one}${count === 1 ? "" : "s"}`;

// A list whose entries can take a value from a Secret, by the field that names it (P10).
function listRow(label: string, entries: readonly unknown[], from: string): string[] {
  const secrets = entries.filter((entry) => at(entry, from) !== undefined).length;

  if (entries.length === 0) return [];
  return [`${label}: ${entries.length}${secrets === 0 ? "" : `, ${secrets} from a Secret`}`];
}

// The rows of Kubeadm configuration of a spec, in the order of the table of P10, a row with nothing to say left out.
function configurationOf(spec: unknown): string[] {
  const format = at(spec, "format");
  const verbosity = at(spec, "verbosity");
  const sections = ["cluster", "init", "join"].filter(
    (section) => Object.keys(fieldsOf(at(spec, `${section}Configuration`)) ?? {}).length > 0,
  );
  const commands = [
    ["boot", "bootCommands"],
    ["before kubeadm", "preKubeadmCommands"],
    ["after kubeadm", "postKubeadmCommands"],
  ].map(([when, field]) => ({ when, count: listAt(spec, field).length }));
  const mounts = listAt(spec, "mounts").length;
  const partitions = listAt(spec, "diskSetup", "partitions").length;
  const filesystems = listAt(spec, "diskSetup", "filesystems").length;
  const enabled = at(spec, "ntp", "enabled");
  const servers = listAt(spec, "ntp", "servers").length;
  const time = [
    ...(typeof enabled === "boolean" ? [enabled ? "Enabled" : "Disabled"] : []),
    ...(typeof enabled === "boolean" || servers > 0 ? [counted(servers, "server")] : []),
  ];
  const strict = at(spec, "ignition", "containerLinuxConfig", "strict");
  const ignition = [
    ...(at(spec, "ignition", "containerLinuxConfig", "additionalConfig") ? ["Additional configuration set"] : []),
    ...(typeof strict === "boolean" ? [`Strict: ${strict ? "Yes" : "No"}`] : []),
  ];
  const row = (label: string, text: string, shown: boolean) => (shown ? [`${label}: ${text}`] : []);

  return [
    `Format: ${
      format === undefined
        ? "cloud-config (default)"
        : format === "cloud-config" || format === "ignition"
          ? format
          : "another value"
    }`,
    ...row("Verbosity", String(verbosity), typeof verbosity === "number"),
    ...row("Kubeadm sections", sections.join(", "), sections.length > 0),
    ...listRow("Files", listAt(spec, "files"), "contentFrom"),
    ...listRow("Users", listAt(spec, "users"), "passwdFrom"),
    ...row(
      "Commands",
      commands.map(({ when, count }) => `${when} ${count}`).join(", "),
      commands.some(({ count }) => count > 0),
    ),
    ...row("Mounts", String(mounts), mounts > 0),
    ...row(
      "Disk setup",
      `${counted(partitions, "partition")}, ${counted(filesystems, "filesystem")}`,
      partitions + filesystems > 0,
    ),
    ...row("NTP", time.join(", "), time.length > 0),
    ...row("Ignition", ignition.join(", "), ignition.length > 0),
    "Content: not shown",
  ];
}

// The sections of the two kinds in the order of the drawer: a KubeadmConfig has no fact of its kind, and a template has
// that it has no status and who names it, and no condition.
const CONFIG_SECTIONS = [
  "capi-node-section-metadata",
  "capi-node-section-place",
  "capi-node-section-status",
  "capi-node-section-bootstrap-data",
  "capi-node-section-kubeadm-configuration",
  "capi-details-section-conditions",
  NODE_EVENTS,
];
const TEMPLATE_SECTIONS = [
  "capi-node-section-metadata",
  "capi-node-section-place",
  "capi-node-section-status",
  "capi-node-section-facts",
  "capi-node-section-kubeadm-configuration",
  NODE_EVENTS,
];

function expectedNode(object: KubeObject): ExpectedBootstrapNode {
  const { name } = object.metadata;

  if (object.kind === "KubeadmConfigTemplate") {
    return {
      kind: object.kind,
      name,
      sections: TEMPLATE_SECTIONS,
      created: null,
      why: null,
      secret: null,
      configuration: configurationOf(at(object, "spec", "template", "spec")),
      cut: undefined,
    };
  }

  const made = at(object, "status", "initialization", "dataSecretCreated");
  const created = made === true ? "Yes" : at(object, "status") === undefined ? "Unknown" : "No";
  const secret = at(object, "status", "dataSecretName");

  return {
    kind: "KubeadmConfig",
    name,
    sections: CONFIG_SECTIONS,
    created,
    why: created === "Yes" ? null : whyOf(object),
    secret: typeof secret === "string" ? secret : null,
    configuration: configurationOf(at(object, "spec")),
    cut: cutOf(object),
  };
}

/** The nodes of case 4, worked out from the objects of the set: the KubeadmConfigs, then the template. */
export function expectedBootstrapNodes(objects: readonly KubeObject[]): ExpectedBootstrapNode[] {
  return ["KubeadmConfig", "KubeadmConfigTemplate"].flatMap((kind) =>
    objects.filter((object) => object.kind === kind).map(expectedNode),
  );
}

/** The place in the tree of the node of a bootstrap kind, as the parameter `details` of the page names it. */
export function bootstrapNodeOf({ kind, name }: { readonly kind: string; readonly name: string }): string {
  return `bootstrap.cluster.x-k8s.io/${kind}/${name}`;
}

/** The Machines and the MachinePools of the set that repeat the error of a KubeadmConfig, each with a mark (fact 16). */
export function expectedMirrors(objects: readonly KubeObject[]): ExpectedMirror[] {
  return objects.flatMap((object) => {
    const { kind, metadata } = object;
    const cut = cutOf(object);

    if (cut === undefined || !["Machine", "MachinePool"].includes(kind)) return [];
    if (!JSON.stringify(object).includes(MARK)) return [];
    return [{ kind, name: metadata.name, node: `cluster.x-k8s.io/${kind}/${metadata.name}`, cut }];
  });
}

/**
 * The parts of the details of a node in an element of the frame, as `readBootstrapNode` reads them all at once. Playwright
 * hands it to the page as its text: it reads nothing but its argument. A part whose box has no width or no height is not
 * drawn, and is left out. Its unit test runs it on the sections that the extension renders.
 */
export function bootstrapNodeIn(element: Element): ReadBootstrapNode {
  const drawn = (part: Element) => {
    const { width, height } = part.getBoundingClientRect();

    return width > 0 && height > 0;
  };
  const words = (text: string | null | undefined) => (text ?? "").replace(/\s+/g, " ").trim();
  const partOf = (testId: string) => {
    const part = element.querySelector(`[data-testid="${testId}"]`);

    return part !== null && drawn(part) ? part : null;
  };
  // The text of a row of the drawer, its value alone, without the words nested in it by their test id.
  const valueOf = (part: Element | null, without?: string) => {
    if (part === null) return null;

    const value = (part.querySelector(":scope > .value") ?? part).cloneNode(true) as Element;

    if (without !== undefined) value.querySelector(`[data-testid="${without}"]`)?.remove();
    return words(value.textContent);
  };
  const why = "capi-node-bootstrap-why";

  return {
    sections: [
      ...element.querySelectorAll('[data-testid^="capi-node-section-"], [data-testid^="capi-details-section-"]'),
    ]
      .filter(drawn)
      .map((section) => section.getAttribute("data-testid") ?? ""),
    created: valueOf(partOf("capi-node-bootstrap-created"), why),
    why: valueOf(partOf(why)),
    secret: valueOf(partOf("capi-node-bootstrap-secret")),
    configuration: [...element.querySelectorAll('[data-testid^="capi-node-kubeadm-"]')]
      .filter(drawn)
      .map((row) => `${words(row.querySelector(":scope > .name")?.textContent)}: ${valueOf(row)}`),
    text: words(element.textContent),
  };
}

/** The sections of the details of a node, read once its last one, the events, is drawn. */
export async function readBootstrapNode(drawer: Locator, what: string): Promise<ReadBootstrapNode> {
  await settledNode(drawer, what);
  return drawer.evaluate(bootstrapNodeIn);
}

/** Waits until the details of a node show their events, which come last, and no spinner. */
export async function settledNode(drawer: Locator, what: string): Promise<void> {
  await until(
    `${what} to show its events, with no spinner`,
    async () =>
      (await drawer.getByTestId(NODE_EVENTS).count()) === 1 && (await drawer.locator(".Spinner").count()) === 0,
  );
}

// Whether the words under Data Secret created are those expected with an age after them, as "reported 5m" (P11). The
// age itself is not compared: the session does not know when the fixtures were applied.
function saysWhy(read: string | null, expected: string | null): boolean {
  if (read === null || expected === null) return read === expected;
  return read.startsWith(expected) && /^\W*reported\W*\d+\s?[smhdy]/.test(read.slice(expected.length));
}

/** What a node shows that it must not, or does not show, each with its place, the marked texts among them. */
export function bootstrapNodeProblems(read: ReadBootstrapNode, expected: ExpectedBootstrapNode): string[] {
  const where = `the node of ${expected.kind} ${expected.name}`;
  const parts = [
    ["the sections", read.sections, expected.sections],
    ["Data Secret created", read.created, expected.created],
    ["Data Secret", read.secret, expected.secret],
    ["Kubeadm configuration", read.configuration, expected.configuration],
  ] as const;

  return [
    ...parts.flatMap(([part, shown, wanted]) =>
      JSON.stringify(shown) === JSON.stringify(wanted)
        ? []
        : [`${where}: ${part}: ${JSON.stringify(shown)}, expected ${JSON.stringify(wanted)}`],
    ),
    ...(saysWhy(read.why, expected.why)
      ? []
      : [`${where}: why: ${JSON.stringify(read.why)}, expected ${JSON.stringify(expected.why)} with its age`]),
    ...(expected.cut === undefined || read.text.includes(expected.cut)
      ? []
      : [`${where} does not say ${JSON.stringify(expected.cut)}`]),
    ...neverShownProblems(where, read.text),
  ];
}

/** The same node with one file more than its configuration has, for a planted run. */
export function withOneMoreFile(expected: ExpectedBootstrapNode): ExpectedBootstrapNode {
  return {
    ...expected,
    configuration: expected.configuration.map((row) =>
      row.replace(/^Files: (\d+)/, (_, count: string) => `Files: ${Number(count) + 1}`),
    ),
  };
}
