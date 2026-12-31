// The check of "Safety" of SPEC-0004 ("Tests", "Unit", `read-only.test.ts`): the modules of the view, in
// src/renderer/ and src/common/views/, the test files left out, call no method that writes, of a store, of an API or of
// the client of the host, send no request other than a GET, and read none of the fields of R3.36, matched from
// `spec`, which hold a join token, a password, the content of a file or the credentials of a discovery (SPEC-0001, A3),
// as SPEC-0003 checks its own two folders. And those of the "Safety" of SPEC-0005 (P20): the variables and the patches,
// read in `variable-names.ts` alone, whose code names no member outside a closed list, that of the names and of the
// members that SPEC-0012, P1 lets a view show, and the annotation that `kubectl apply` writes, named in
// `annotations.ts` alone, which reads whether an object holds it and never its value. Each pattern is tried on a line
// written for it, so that a pattern that matches nothing cannot pass for a clean tree. And the two cases of the "Safety"
// of SPEC-0028: no module names the API of Secrets of the host or requests the plural `secrets`, and none reads or
// declares one of the four names under `externalClusterReference` of a KamajiControlPlane, whose presence one function
// of `tenant.ts` reads from its parent. And the KubeadmConfigs of SPEC-0008 (decided by the maintainer on 2026-12-08):
// the page of the Machines and the read of one Machine name no KubeadmConfig kind for a list, and take the references
// of a Machine through the one function that leaves the KubeadmConfig out; and so do, for a MachinePool, its page, its
// details and the read of one (SPEC-0010, P11, "Safety"). And the KubeadmConfigTemplates of SPEC-0009 (P12, P13): the
// page of the MachineDeployments, its details and the read of one name no such kind for a list either, nor does the
// page of the MachineSets, and each takes the references of its objects through the one function that leaves it out.
// The page of the control planes is held to the same rule (SPEC-0011, P13), and so is that of the providers (SPEC-0016,
// "The reads"). The KubeadmControlPlaneTemplates are held to a rule of their own: one module reads one of them, by one
// `get` of its name, `control-plane-template-read.ts`, and none lists, watches or keeps a store of the kind (SPEC-0011,
// P15, "Safety"). And the managed fields of an object, whose names can hold a value of a kubeadm configuration
// (SPEC-0011, P4): one module names the component of the host that draws them, and one row asks it for them. And the
// "Safety" of SPEC-0017: one module names the API, the store or the model of the Events of the host, `events-read.ts`,
// and one reads what an Event says, `events.ts` of the views, which gives no message but through `shownMessage`. And the
// endpoint and the settings of an ExtensionConfig of SPEC-0015 (P14), which one parser names, `extension-config.ts`,
// checked in the two folders of the model too. And the settings of an object of the Cluster API Operator (SPEC-0016,
// P9): one module reads the spec of such an object but for its version, `operator-settings.ts`, whose code names no
// member outside the closed list of that rule. And the kubeadm configuration of a KubeadmConfig and of its template
// (SPEC-0014, P10, "Safety", 2): one module names its members, `kubeadm-config-summary.ts`, whose code names none that
// holds a text. And the "Safety" of SPEC-0018 (G8, G9): one module sends the writes, `cluster-writes.ts`, which alone is
// left out of the patterns of a write and is held to rules of its own, and what it may send is a list written here by
// hand. A write is looked for in the whole of src/, the model included; the dialog alone imports from that module what
// sends to a cluster, and two modules what speaks with main; that module alone names the list; and no module imports a
// package but those of a list. The test reads the files with the modules of Node, which tests may import (AGENTS.md,
// "Biome").
// And the Nodes of the management cluster (SPEC-0026, P5, P11): one module lists them, `management-nodes-read.ts`, by one
// GET of one path, and one asks for that read, `delete-cluster-button.tsx`.
// And the "Safety" of SPEC-0022: src/main/ holds the entry and the modules of a closed list, one of which reads one
// Secret, by one GET, `secret-read.ts`; and what may keep a file, log or speak between the two processes is a list
// written here by hand.
// And the "Safety" of SPEC-0023: one module reads another cluster, `other-cluster-read.ts`, by one GET of one object of the
// kinds of a list written here by hand; no module connects a cluster; the messages between the frames and main are those
// of a table written here, each with the module that sends it; and what this feature adds writes no log and keeps nothing
// on disk. The messages, in src/common/visits/ and src/common/kubeconfig/, are read with the views.
// And the "Safety" of SPEC-0024, on the form that creates a Cluster: a second module names the variables,
// `variable-schemas.ts`, whose code names no member outside a closed list of its own; one module of the views writes YAML,
// and none reads it; and no module of the form names the console, the storage of the browser or a parameter of an address.

import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";
import { eventRowsOf } from "../common/views/events";
import {
  isKubeadmConfig,
  machineObjectReferencesOf,
  machinePoolObjectReferencesOf,
  machineReferencesOf,
  providerTemplateReferencesOf,
  templateReferencesOf,
} from "../common/views/references";
import { ASKED_KINDS } from "./reads/other-cluster-read";
import { ALLOWED_WRITES } from "./writes/cluster-writes";

import type { KubeObjectData } from "../common/status/index";

const SOURCES = join(process.cwd(), "src");
const FOLDERS = [
  join(SOURCES, "main"),
  join(SOURCES, "renderer"),
  join(SOURCES, "common", "kubeconfig"),
  join(SOURCES, "common", "views"),
  join(SOURCES, "common", "visits"),
];

interface Module {
  readonly name: string;
  readonly source: string;
}

function modulesOf(folder: string): Module[] {
  return readdirSync(folder).flatMap((file) => {
    const path = join(folder, file);

    if (statSync(path).isDirectory()) return modulesOf(path);
    if (!/\.tsx?$/.test(file) || /\.test\.tsx?$/.test(file) || /\.d\.s?css\.ts$/.test(file)) return [];
    return [{ name: relative(SOURCES, path), source: readFileSync(path, "utf8") }];
  });
}

// The methods that write: of a store of the host (`create`, `update`, `patch`, `remove`, `removeWithOptions`,
// `removeItems`, `removeSelectedItems`), of a `KubeApi` (`create`, `update`, `patch`, `delete`), of its JSON client
// (`post`, `put`, `patch`, `del`), and those that the host adds to the APIs of its own kinds, from `scale` on
// (`freelens:packages/utility-features/kube-api/src/endpoints/`). One is found as a member, called or not, whatever
// stands between its name and its call, a `?.` or its types: a store binds its methods, so one that is taken out of it
// writes too. It is found by its name in brackets, taken out in a destructuring, and through `call` or `apply`, which
// nothing here uses; and any method called by a name that is computed is found, since it can be one of these. A method
// that a function is given as an argument, under another name, is not found where it is called: it is where it is taken,
// unless a computed name takes it.
const WRITE_METHODS = [
  "create|update|patch|delete|del|post|put|remove|removeWithOptions|removeItems|removeSelectedItems",
  "scale|restart|evict|suspend|resume|setAsDefault|forceDelete|deleteWithFinalizers",
].join("|");
const WRITE_MEMBER = new RegExp(`(?<!\\.\\.)\\.\\s*(?:${WRITE_METHODS})\\b`, "g");
// The calls of a method: an optional one, and one with its types, among them.
const callOf = (name: string) => new RegExp(`\\.\\s*${name}\\s*!?\\s*(?:\\?\\.\\s*)?(?:<[^()]*>\\s*)?\\(`, "g");
const countOf = (code: string, pattern: RegExp) => [...code.matchAll(pattern)].length;

// The ways to write that no module has, that of the writes included: a method in one of the other spellings; a request
// with a method other than GET; a request of the view's own; and three ways through the host: its menu of an object,
// which holds Edit and Delete; a command that it sends to its terminal; and its functions of `K8s`, which read and write
// any cluster of the catalog by its id, with the stack that applies files (SPEC-0018, G8, G9, "Safety").
const OTHER_WAYS: readonly (readonly [string, RegExp])[] = [
  [
    "a method that writes, by its name in brackets",
    new RegExp(`(?:[\\w$)\\]!]|\\?\\.)\\[\\s*["'\`](?:${WRITE_METHODS})["'\`]\\s*\\]`),
  ],
  [
    "a method that writes, taken out of its object",
    new RegExp(`\\{(?:[^{}]*,)?\\s*["']?(?:${WRITE_METHODS})["']?\\s*(?:[,:=][^{}]*)?\\}\\s*(?::[^=;]*)?=(?![=>])`),
  ],
  [
    "a method by a computed name",
    /(?:[\w$)\]!]|\?\.)\[(?:[^[\]]|\[(?:[^[\]]|\[[^[\]]*\])*\])+\]\s*!?\s*(?:\?\.\s*)?(?:<[^()]*>\s*)?\(/,
  ],
  ["a method through call or apply", /\.\s*(?:call|apply)\s*(?:\?\.\s*)?\(/],
  ["a request other than a GET", /\bmethod\s*:\s*["'`](?:POST|PUT|PATCH|DELETE)["'`]/i],
  ["a request of its own", /\b(?:fetch|XMLHttpRequest|WebSocket|sendBeacon)\b/],
  ["the menu of the host on an object", /\bKubeObjectMenu\b/],
  ["a command for the terminal of the host", /\bsendCommand\b/],
  ["a function of the host on any cluster", /\bK8s\b|\b(?:apply|patch|delete)OnCluster\b|\bcreateResourceStack\b/],
];
// The answer itself of any request that its caller writes, its method among it: one module asks for one, that of the
// writes (SPEC-0024, H1).
const OWN_ANSWER = /\bgetResponse\b/g;
const WRITES: readonly (readonly [string, RegExp])[] = [
  ["a method that writes", new RegExp(WRITE_MEMBER.source)],
  ["a request whose method is that of the caller", new RegExp(OWN_ANSWER.source)],
  ...OTHER_WAYS,
];

// The keys of the annotations that hold the deletion of a Machine, which the status model names and whose text holds a
// name of those methods: each is left out as it is written there, whole and in its quotes, where nothing is called
// (SPEC-0026, P6; SPEC-0021, F8).
const HOOK_KEYS = [
  '"pre-drain.delete.hook.machine.cluster.x-k8s.io"',
  '"pre-terminate.delete.hook.machine.cluster.x-k8s.io"',
  '"pre-terminate.delete.hook.machine.cluster.x-k8s.io/kcp-cleanup"',
];

function writesIn(source: string): string[] {
  const read = HOOK_KEYS.reduce((code, key) => code.replaceAll(key, '""'), source);

  return WRITES.filter(([, pattern]) => pattern.test(read)).map(([name]) => name);
}

const VERSION_MODULE = join("common", "parsers", "kubernetes-version.ts");
const VERSION_PATCH = "sign(one.patch - other.patch)";

// What a module imports or exports from, statically, dynamically or with `require`; a name computed at run time, and a
// template literal, are said as they are written.
const IMPORTS = [
  /\b(?:import|export)\s[^;"'`]*?\bfrom\s*["']([^"']+)["']/g,
  /\bimport\s*["']([^"']+)["']/g,
  /\b(?:import|require)\s*\(\s*["']([^"']+)["']/g,
  /\b(?:import|require)\s*\(\s*(?!["'\s])([^)]*)/g,
];

function importsOf(source: string): string[] {
  return IMPORTS.flatMap((pattern) => [...codeOf(source).matchAll(pattern)].map((found) => found[1]));
}

// The packages that the extension runs with: another one could hold a client of the cluster of its own.
const PACKAGES = ["@freelensapp/extensions", "js-yaml", "mobx", "mobx-react", "react"];

function packagesOf({ source }: Module): string[] {
  return [...new Set(importsOf(source))].filter((name) => !/^\.\.?\//.test(name)).sort();
}

// The one module that writes (SPEC-0018, G8), and what it may send, by verb, group, resource and field: written here by
// hand, so that a line more in the module fails until somebody writes it here too, with the spec that asks for it.
const WRITES_MODULE = join("renderer", "writes", "cluster-writes.ts");
// The second module with a client of any path, for one GET (SPEC-0026, "Permissions, Safety, themes").
const NODES_MODULE = join("renderer", "reads", "management-nodes-read.ts");
const LISTED_WRITES = [
  // SPEC-0018, P1: the replicas of a MachineDeployment, of a MachineSet and of a MachinePool that no topology sets.
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/replicas" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinesets", path: "/spec/replicas" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinepools", path: "/spec/replicas" },
  // SPEC-0018, P3, G2: the number that a topology sets, in the Cluster, at an entry whose name is tested.
  {
    verb: "patch",
    group: "cluster.x-k8s.io",
    resource: "clusters",
    path: "/spec/topology/workers/machineDeployments/<n>/replicas",
  },
  {
    verb: "patch",
    group: "cluster.x-k8s.io",
    resource: "clusters",
    path: "/spec/topology/workers/machinePools/<n>/replicas",
  },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/topology/controlPlane/replicas" },
  // SPEC-0018, P1, P6: the number of a control plane that no topology sets, and the check of one that it sets.
  {
    verb: "patch",
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    path: "/spec/replicas",
  },
  { verb: "patch", group: "*", resource: "*", path: "/spec/replicas" },
  // SPEC-0019, P1: the pause of a Cluster, whose field is set or taken away and whose annotation is only taken away.
  { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/paused", to: [true, null] },
  {
    verb: "patch",
    group: "cluster.x-k8s.io",
    resource: "clusters",
    path: "/metadata/annotations/cluster.x-k8s.io~1paused",
    to: [null],
  },
  // SPEC-0019, P7: the pause of the rollouts of a MachineDeployment, set or taken away.
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/paused", to: [true, null] },
  // SPEC-0020, P2: the date of a restart, where no topology sets it.
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/rollout/after" },
  {
    verb: "patch",
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    path: "/spec/rollout/after",
  },
  // SPEC-0020, P2: the same date where the topology sets it, in the Cluster, at an entry whose name is tested.
  {
    verb: "patch",
    group: "cluster.x-k8s.io",
    resource: "clusters",
    path: "/spec/topology/workers/machineDeployments/<n>/rollout/after",
  },
  {
    verb: "patch",
    group: "cluster.x-k8s.io",
    resource: "clusters",
    path: "/spec/topology/controlPlane/rollout/after",
  },
  // SPEC-0026, P3: a Cluster, with what the project deletes after it.
  { verb: "delete", group: "cluster.x-k8s.io", resource: "clusters" },
  // SPEC-0021, P3: a Machine, by its uid.
  { verb: "delete", group: "cluster.x-k8s.io", resource: "machines" },
  // SPEC-0021, P3: the three marks of a Machine, one annotation each.
  { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/delete-machine" },
  { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/remediate-machine" },
  { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/skip-remediation" },
  // SPEC-0022, "The modules": what main does with the kubeconfig of a Cluster, which writes to no cluster.
  { verb: "kubeconfig", group: "", resource: "secrets", act: "add" },
  { verb: "kubeconfig", group: "", resource: "secrets", act: "save" },
  { verb: "kubeconfig", group: "", resource: "secrets", act: "remove" },
  { verb: "kubeconfig", group: "", resource: "secrets", act: "open" },
  // SPEC-0025, P4, P7: the version of a topology, and the check of its first step on the control plane, never sent.
  { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/topology/version" },
  {
    verb: "patch",
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    path: "/spec/version",
    checkOnly: true,
  },
  // The same check on the control plane of another provider.
  { verb: "patch", group: "*", resource: "*", path: "/spec/version", checkOnly: true },
  // SPEC-0024, P2: the creation of a Cluster, whole.
  { verb: "create", group: "cluster.x-k8s.io", resource: "clusters" },
];
// The list, which no other module names, so that none adds a line to it while the extension runs.
const LIST = /\bALLOWED_WRITES\b/;
// The client of any path, which two modules of the frame may ask of the host (H1): `forCluster`, and `forRemoteCluster`
// beside it, which takes an address and a token, and which none may name. In main another one asks for it,
// `secret-read.ts`, for the one read of a Secret, and is held to rules of its own (SPEC-0022, "Safety").
const HOST_CLIENT = /\b(?:KubeJsonApi|forCluster|forRemoteCluster)\b/;
// The one module that imports it: the confirmation, before which nothing is written (G4).
const DIALOG_MODULE = join("renderer", "writes", "action-dialog.tsx");
// What it exports, in the order of the module; which of it sends a request about a write; with the one that asks for a
// verb of a resource before there is a write, what the confirmation calls; and with the one that hands main what only
// main does, those that begin by asking the closed list by a request.
const WRITES_EXPORTS = [
  ...["AllowedWrite", "ALLOWED_WRITES", "sendWrite", "lookFor", "checkWrite", "mayWrite", "mayDo"],
  ...["MainChannel", "kubeconfigWriteOf", "tellMain", "askDropped"],
  "readClusterClass",
];
const SENDERS = ["sendWrite", "lookFor", "checkWrite", "mayWrite"];
const CALLED = [...SENDERS, "mayDo"];
const ASKING = [...SENDERS, "tellMain"];
const REVIEW_PATH = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";

// Whether the one POST goes to the review of access: its path is the first argument, or the constant that this names.
function postsTheReview(code: string): boolean {
  const [post] = code.matchAll(callOf("post"));
  const first = post === undefined ? "" : code.slice(post.index + post[0].length).trimStart();
  const name = /^[A-Za-z_$][\w$]*/.exec(first)?.[0];
  const path = name === undefined ? first : (code.split(new RegExp(`\\bconst ${name}\\s*=\\s*`))[1] ?? "");

  return path.startsWith(`"${REVIEW_PATH}"`);
}

// The names that a code exports; an export in any other spelling, a list, a default or a star, is said as it begins.
function exportsOf(code: string): string[] {
  return [...code.matchAll(/\bexport\s+(?:(?:async\s+)?(?:interface|type|const|class|function)\s+(\w+)|\S+)/g)].map(
    (found) => found[1] ?? found[0],
  );
}

// Whether each function that sends begins by asking the closed list, by the write or, for the last, by its verb and its
// resource.
function asksTheList(code: string): boolean {
  return (
    ASKING.every((name) =>
      new RegExp(`\\bexport function ${name}\\([^{}]*\\{\\s*(?:if \\()?assertAllowed\\(request\\)`).test(code),
    ) &&
    /\bexport function mayDo\([^{}]*\{(?:(?!\bpermissionOf\b)[^])*\bALLOWED_WRITES\.some\((?:(?!\bpermissionOf\b)[^])*\bif \(!allowed\) throw\b/.test(
      code,
    )
  );
}

// What a call of a method is given, from its parenthesis to the one that closes it, for each call.
function argumentsOf(code: string, name: string): string[] {
  return [...code.matchAll(callOf(name))].map((call) => {
    const start = call.index + call[0].length;
    let depth = 1;
    let end = start;

    for (; end < code.length && depth > 0; end++) {
      if (code[end] === "(") depth++;
      if (code[end] === ")") depth--;
    }
    return code.slice(start, end - 1);
  });
}

// Whether the one DELETE has its options in its body, with the uid as a precondition, and nothing in its query, which the
// API server ignores beside a body: with a `dryRun` there it would delete (SPEC-0021, K1).
function deletesByItsOptions(code: string): boolean {
  return argumentsOf(code, "del").every(
    (given) => /\bdata\s*:\s*deleteOptionsOf\(/.test(given) && !/\bquery\b|\bdryRun\b|\?/.test(given),
  );
}

// Whether the one request whose method its caller writes is a POST, and no other method is written anywhere.
function createsAlone(code: string): boolean {
  const given = argumentsOf(code, "getResponse");

  return (
    given.length === 1 &&
    countOf(code, OWN_ANSWER) === 1 &&
    countOf(code, /\bmethod\b/g) === 1 &&
    /\bmethod\s*:\s*"POST"/.test(given[0] ?? "")
  );
}

// The rules of that module (SPEC-0018, "Safety", G9), each with whether a code breaks it. They read the code with no
// comment, and with no path of an import, which can hold `/status`.
const WRITES_RULES: readonly (readonly [string, (code: string) => boolean])[] = [
  ["no export but those of its list", (code) => exportsOf(code).join() !== WRITES_EXPORTS.join()],
  ["the closed list asked first by each function that sends", (code) => !asksTheList(code)],
  ["one call of patch", (code) => countOf(code, callOf("patch")) !== 1],
  // Beside it, the one that reads the header of the warnings of an answer, which sends nothing.
  ["one call of get", (code) => countOf(code.replace('.headers.get("warning")', ""), callOf("get")) !== 1],
  ["one call of del", (code) => countOf(code, callOf("del")) !== 1],
  ["a DELETE with its options in the body and no query", (code) => !deletesByItsOptions(code)],
  ["one call of getResponse, a POST", (code) => !createsAlone(code)],
  ["one call of post, to the review of access", (code) => countOf(code, callOf("post")) !== 1 || !postsTheReview(code)],
  [
    "no other method that writes",
    (code) =>
      countOf(code, WRITE_MEMBER) >
      ["patch", "post", "del"].map((name) => countOf(code, callOf(name))).reduce((sum, count) => sum + count, 0),
  ],
  // But for the method of a request, which the rule of `getResponse` holds.
  [
    "no other way to write",
    (code) => OTHER_WAYS.some(([way, pattern]) => way !== "a request other than a GET" && pattern.test(code)),
  ],
  [
    "one client, that of the frame",
    (code) => countOf(code, callOf("forCluster")) !== 1 || /\bforRemoteCluster\b/.test(code),
  ],
  ["no status", (code) => /\/status\b|["'`]status["'`]/.test(code)],
  ["no finalizer", (code) => /finalizers/.test(code)],
  ["no force", (code) => /\bforce\b/.test(code)],
  // The annotations of SPEC-0001, A3 and R3.21: the two that turn off a check of the webhook of a topology, and the one
  // that turns off the preflight checks of a MachineSet.
  [
    "no annotation that turns off a check",
    (code) => /\bunsafe\.topology\b|\bdisable-update-[\w-]+-check\b|\bskip-preflight-checks\b/.test(code),
  ],
  // A merge patch replaces a list whole (K3), and an apply takes the fields of others: a JSON patch is the one kind.
  ["no patch but a JSON patch", (code) => /\b(?:merge-patch|apply-patch)\b/.test(code)],
];

const CATALOG_MENU_MODULE = join("renderer", "catalog-menu.ts");
const ENTRIES_MODULE = join("main", "kubeconfig", "entries.ts");
const IPC_MODULE = join("main", "kubeconfig", "ipc.ts");
const SAVE_FILE_MODULE = join("main", "kubeconfig", "save-file.ts");
const SECRET_READ_MODULE = join("main", "kubeconfig", "secret-read.ts");
/** The two sides of the visits to another cluster (SPEC-0023). */
const VISITS_MODULE = join("main", "visits.ts");
const VISITS_CHANNEL_MODULE = join("renderer", "visits", "channel.ts");
const USABLE_MODULE = join("main", "kubeconfig", "usable-kubeconfig.ts");
// Main has Node, with which a module can start a command: these are its modules, each with the packages that it imports.
const MAIN_PACKAGES: ReadonlyMap<string, readonly string[]> = new Map([
  [join("main", "index.ts"), ["@freelensapp/extensions", "node:path"]],
  [ENTRIES_MODULE, ["@freelensapp/extensions", "mobx", "node:crypto", "node:fs/promises", "node:path"]],
  [IPC_MODULE, ["@freelensapp/extensions"]],
  [SAVE_FILE_MODULE, ["electron", "node:fs/promises"]],
  [SECRET_READ_MODULE, ["@freelensapp/extensions"]],
  [USABLE_MODULE, ["js-yaml", "node:crypto"]],
  [VISITS_MODULE, ["@freelensapp/extensions"]],
]);

// What two modules name as a method that writes is named, and is none (SPEC-0022): the removal of an entry, which main
// asks once of its own module (P12), and the words of two buttons. That text of that one module is left out, and any
// other method that writes is found there too.
const ENTRY_REMOVAL = "entries.remove(request)";
const NO_WRITES: ReadonlyMap<string, string | RegExp> = new Map<string, string | RegExp>([
  [IPC_MODULE, ENTRY_REMOVAL],
  [join("common", "views", "cluster-access.ts"), /\bACCESS_WORDS\.(?:remove|update)\b/g],
  // The one line of the model that a pattern takes for a write: the third number of a version of Kubernetes.
  [VERSION_MODULE, VERSION_PATCH],
]);

function withoutNoWrites({ name, source }: Module): string {
  return source.replace(NO_WRITES.get(name) ?? "", "");
}

// Who imports the module of the writes beside the confirmation, by the one line that each has: what speaks with main
// alone (SPEC-0022, P13, P15, H7), and the one read of a ClusterClass, for the button of the upgrade (SPEC-0025, "The
// class"). None sends a write to a cluster.
const TO_MAIN: ReadonlyMap<string, string> = new Map([
  [CATALOG_MENU_MODULE, 'import { askDropped, kubeconfigWriteOf, tellMain } from "./writes/cluster-writes";'],
  [
    join("renderer", "details", "access-section.tsx"),
    'import { kubeconfigWriteOf, tellMain } from "../writes/cluster-writes";',
  ],
  [join("renderer", "index.tsx"), 'import { MainChannel } from "./writes/cluster-writes";'],
  [join("renderer", "details", "upgrade-button.tsx"), 'import { readClusterClass } from "../writes/cluster-writes";'],
]);

function importsToMainAlone({ name, source }: Module): boolean {
  const line = TO_MAIN.get(name);
  const code = codeOf(source);

  return (
    line !== undefined &&
    code.includes(line) &&
    !new RegExp(`\\bcluster-writes\\b|\\b(?:${CALLED.join("|")})\\b`).test(code.replace(line, ""))
  );
}

// The rules of the module that reads the Secret (SPEC-0022, "Safety"), each with whether a code breaks it.
const SECRET_READ_RULES: readonly (readonly [string, (code: string) => boolean])[] = [
  ["one call of get", (code) => countOf(code, callOf("get")) !== 1],
  ["no other verb", (code) => writesIn(code).length > 0 || callOf("getResponse").test(code)],
  [
    "one client, that of a cluster of the catalog",
    (code) => countOf(code, callOf("forCluster")) !== 1 || /\bforRemoteCluster\b/.test(code),
  ],
  ["one address of the Secrets", (code) => countOf(code, /\/secrets\b/g) !== 1],
];

function brokenReadRulesOf(source: string): string[] {
  const code = codeOf(source);

  return SECRET_READ_RULES.filter(([, breaks]) => breaks(code)).map(([rule]) => rule);
}

// What may keep a file, log, start a program or speak between the two processes (SPEC-0022, "Safety"): each pattern with
// the modules that have it, one for each time that their code does. A `broadcast` reaches every frame and is logged with
// its arguments (H7), and a store of the host writes a file that every frame is given.
const KEPT_APART: readonly { readonly what: string; readonly pattern: RegExp; readonly places: readonly string[] }[] = [
  {
    what: "the files of Node",
    pattern: /["'`](?:node:)?fs(?:\/promises)?["'`]/g,
    // The second import of `save-file.ts` is of a type.
    places: [ENTRIES_MODULE, SAVE_FILE_MODULE, SAVE_FILE_MODULE],
  },
  { what: "Electron", pattern: /["'`]electron(?:\/\w+)?["'`]/g, places: [SAVE_FILE_MODULE] },
  { what: "a program", pattern: /\bchild_process\b/g, places: [] },
  { what: "a broadcast", pattern: /\bbroadcast(?:Message)?\b/g, places: [VISITS_MODULE] },
  { what: "a store of the host", pattern: /\bCommon\s*\.\s*Store\b|\bExtensionStore\b/g, places: [] },
  {
    what: "a channel of the host",
    pattern: /\bIpc\b/g,
    places: [IPC_MODULE, VISITS_MODULE, VISITS_CHANNEL_MODULE, WRITES_MODULE],
  },
  {
    what: "a call of main",
    pattern: callOf("invoke"),
    places: [VISITS_CHANNEL_MODULE, VISITS_CHANNEL_MODULE, WRITES_MODULE],
  },
];
// The logs of main alone: a view may log what is no part of a kubeconfig.
const LOGS_OF_MAIN: typeof KEPT_APART = [
  { what: "the logger", pattern: /\blogger\b/g, places: [IPC_MODULE] },
  { what: "the console", pattern: /\bconsole\b/g, places: [] },
];

// The places that are not those of the list, or that are missing from it.
function misplacedIn(modules: readonly Module[]): string[] {
  const isOfMain = ({ name }: Module) =>
    name.startsWith(join("main", "")) || name.startsWith(join("common", "kubeconfig"));
  const differing = (rules: typeof KEPT_APART, read: readonly Module[]) =>
    rules
      .map(({ what, pattern, places }) => {
        const found = read.flatMap(({ name, source }) => (codeOf(source).match(pattern) ?? []).map(() => name));

        return found.sort().join() === [...places].sort().join() ? "" : `${what}: ${found.join(", ")}`;
      })
      .filter((words) => words !== "");

  return [...differing(KEPT_APART, modules), ...differing(LOGS_OF_MAIN, modules.filter(isOfMain))];
}

function brokenRulesOf(source: string): string[] {
  const code = codeOf(source).replace(/\bfrom\s*["'][^"'\n]*["']/g, "");

  return WRITES_RULES.filter(([, breaks]) => breaks(code)).map(([rule]) => rule);
}

// What the confirmation exports, and the one line by which it imports the functions that send: it calls them, and hands
// none of them to another module, which would write with no confirmation (G4).
const DIALOG_EXPORTS = ["ActionDialog"];
const DIALOG_IMPORT = `import { ${[...CALLED].sort().join(", ")} } from "./cluster-writes";`;
const DIALOG_RULES: readonly (readonly [string, (code: string) => boolean])[] = [
  ["no export but the confirmation", (code) => exportsOf(code).join() !== DIALOG_EXPORTS.join()],
  [
    "each function that sends named in its import and in its calls alone",
    (code) =>
      !code.includes(DIALOG_IMPORT) ||
      new RegExp(`\\bcluster-writes\\b|\\b(?:${CALLED.join("|")})\\b(?!\\()`).test(code.replace(DIALOG_IMPORT, "")),
  ],
];

function brokenDialogRulesOf(source: string): string[] {
  return DIALOG_RULES.filter(([, breaks]) => breaks(codeOf(source))).map(([rule]) => rule);
}

// The fields of R3.36 lie under these names in the spec of a KubeadmConfig, of a KubeadmControlPlane and of their
// templates, matched wherever they are read or declared, as SPEC-0003 matches them. One module names all but the last,
// `kubeadm-config-summary.ts`, and gives their numbers and no text of them; the last, the configuration of a
// KubeadmControlPlane, is named nowhere (SPEC-0014, P10, "Safety", 2).
const CONTROL_PLANE_CONFIGURATION = "kubeadmConfigSpec";
const SECRET_NAMES = [
  ...["files", "users", "clusterConfiguration", "initConfiguration", "joinConfiguration"],
  ...["bootCommands", "preKubeadmCommands", "postKubeadmCommands", "ignition", CONTROL_PLANE_CONFIGURATION],
];
const fieldNamed = (names: string) =>
  new RegExp(
    [
      `(?:\\?\\.|\\.)\\s*(?:${names})\\b`,
      `\\[\\s*["'\`](?:${names})["'\`]\\s*\\]`,
      `\\b(?:${names})\\s*\\??\\s*:`,
      `[{,]\\s*(?:${names})\\s*[,}=]`,
    ].join("|"),
  );
const SECRET_FIELD = fieldNamed(SECRET_NAMES.join("|"));
// Two modules of main have one of these names for something else, and are left out for that name alone: the users of a
// kubeconfig, which the one that Add writes has too, and the files of the folder of the copies (SPEC-0022).
const OTHER_MEANINGS: ReadonlyMap<string, string> = new Map([
  [join("main", "kubeconfig", "usable-kubeconfig.ts"), "users"],
  [join("main", "kubeconfig", "entries.ts"), "files"],
]);

function namesSecretField({ name, source }: Module): boolean {
  const other = OTHER_MEANINGS.get(name);

  if (other === undefined) return SECRET_FIELD.test(source);
  return fieldNamed(SECRET_NAMES.filter((field) => field !== other).join("|")).test(source);
}

const CONTROL_PLANE_FIELD = fieldNamed(CONTROL_PLANE_CONFIGURATION);
const SUMMARY_MODULE = join("common", "views", "kubeadm-config-summary.ts");
// The members of that configuration that hold a text, or lead to one, which the code of that module never names: of
// `contentFrom` and of `passwdFrom` it reads the presence. That it returns no text of any other member is proved by
// `kubeadm-config-summary.test.ts`, on configurations that hold a marked text in each.
const TEXT_MEMBERS = new RegExp(
  `\\b(?:${[
    ...["content", "path", "owner", "permissions", "passwd", "name", "key", "secret", "sudo", "shell"],
    ...["sshAuthorizedKeys", "device", "token", "discovery"],
  ].join("|")})\\b`,
);

// The variables of a Cluster and of the parts of its topology, the overrides of a part and the patches of a
// ClusterClass can carry the fields of R3.36, and whatever a user writes, in what they set and write (SPEC-0005, P20):
// one module of the view reads them, `variable-names.ts`, for their names, and no other names them, matched wherever
// they are read or declared, as the fields of R3.36 are, so that a read by a member, an index or any destructuring,
// with a new name, a default or a pattern of its own, finds them; the models type none of them (SPEC-0005, "Notes and
// deviations", the names of the variables and of the patches).
const VARIABLE_NAMES = "variables|overrides|patches";
const VARIABLE_FIELD = new RegExp(
  [
    `(?:\\?\\.|\\.)\\s*(?:${VARIABLE_NAMES})\\b`,
    `\\[\\s*["'\`](?:${VARIABLE_NAMES})["'\`]\\s*\\]`,
    `\\b(?:${VARIABLE_NAMES})\\s*\\??\\s*:`,
    `[{,]\\s*(?:${VARIABLE_NAMES})\\s*[,}=]`,
  ].join("|"),
);
const NAMES_MODULE = join("common", "views", "variable-names.ts");
// The patches of an object of the operator, whose number `operator-settings.ts` gives (SPEC-0016, P9), are no field of a
// ClusterClass: that one line of that one module is left out, and any other read of theirs is found there too.
const PATCH_COUNT = "listOf(members?.patches).length";

function withoutPatchCount({ name, source }: Module): string {
  return name === SETTINGS_MODULE ? source.replace(PATCH_COUNT, "") : source;
}

// The endpoint and the settings of an ExtensionConfig can hold a credential, in a URL, a path or a value (SPEC-0015,
// P14): one module names the two fields, `extension-config.ts`, matched as the variables above are, but for a quoted
// name, found wherever it stands, since the model and its parsers read a field with `fieldOf`. In that module nothing
// walks the values of a record, none of the parts of a URL that no view may show is named, nothing writes a whole URL or
// a text into another, and nothing throws, since the message of an error can quote a text.
const EXTENSION_NAMES = "clientConfig|settings";
const EXTENSION_FIELD = new RegExp(
  [
    `(?:\\?\\.|\\.)\\s*(?:${EXTENSION_NAMES})\\b`,
    `\\b(?:${EXTENSION_NAMES})\\s*\\??\\s*:`,
    `[{,]\\s*(?:${EXTENSION_NAMES})\\s*[,}=]`,
    `["'\`](?:${EXTENSION_NAMES})["'\`]`,
  ].join("|"),
);
const EXTENSION_MODULE = join("common", "parsers", "extension-config.ts");
const EXTENSION_FOLDERS = [...FOLDERS, join(SOURCES, "common", "status"), join(SOURCES, "common", "parsers")];
const HIDDEN_PART = new RegExp(
  [
    "\\bObject\\s*\\.\\s*(?:entries|values)\\b",
    "\\b(?:username|password|search|searchParams|hash|href|console|throw)\\b",
    "\\b(?:toString|toJSON|stringify|String)\\b",
    // A template literal with a value in it, and a text joined to a value.
    "\\$\\{",
    "[\"'`]\\s*\\+|\\+\\s*[\"'`]",
  ].join("|"),
);

// The icon of the host for the item "Settings" of the menu of the catalog (SPEC-0022, P13), in its one module, is no field
// of an ExtensionConfig.
const SETTINGS_ICON = 'icon: "settings"';

function withoutSettingsIcon({ name, source }: Module): string {
  return name === CATALOG_MENU_MODULE ? source.replace(SETTINGS_ICON, "") : source;
}

// The members that the code of that module may name, the closed list of SPEC-0012, P1: the fields on the way to the
// lists, the names, and the members that are a boolean, a word of a closed set or a name alone. Any other name fails the
// check without being listed, that of a value, of a default or of a JSON patch and that of a member that a later release
// adds. The condition of a patch and what is external to it are here for their presence: that no text of them is
// returned is proved by `variable-names.test.ts`, on objects whose every other member holds a marked text.
const READ_MEMBERS: ReadonlySet<string> = new Set([
  ...["apiVersion", "kind", "spec", "status", "topology", "controlPlane", "workers", "machineDeployments"],
  ...["machinePools", "variables", "overrides", "patches", "name"],
  ...["required", "schema", "openAPIV3Schema", "type", "definitionsConflict", "definitions", "from"],
  ...["enabledIf", "external", "selector", "matchResources", "infrastructureCluster"],
  ...["machineDeploymentClass", "machinePoolClass", "names"],
]);
// The methods and the properties of the language that the code of the module calls on a list, a map or a text.
const LANGUAGE_MEMBERS: ReadonlySet<string> = new Set([
  ...["find", "flatMap", "get", "has", "keys", "length", "map", "set"],
]);

// The second module that names the variables, of a ClusterClass and of what the form that creates a Cluster sends and
// gets, `variable-schemas.ts` (SPEC-0024, P13, "Safety"), and the closed list of the members that its code names: those
// on the way to a schema and to the variables of an answer, the keywords of a schema that a field can show, and the
// members of its own types and of the language. The keywords that no field shows are texts there, never members.
const SCHEMAS_MODULE = join("common", "views", "variable-schemas.ts");
const SCHEMA_MEMBERS: ReadonlySet<string> = new Set([
  ...["spec", "status", "topology", "variables", "name", "value", "definitions", "from", "required", "schema"],
  ...["openAPIV3Schema", "type", "description", "example", "default", "enum", "minLength", "maxLength", "minimum"],
  ...["maximum", "exclusiveMinimum", "exclusiveMaximum", "pattern", "format", "x-kubernetes-validations"],
  ...["properties", "message", "rule"],
]);
const SCHEMA_WORDS: ReadonlySet<string> = new Set([
  ...["asJson", "text", "isSet", "members", "form", "choices", "json", "needed", "refuses", "isRequired", "words"],
  ...["holds", "isAbove", "isBelow", "unitOf", "reason"],
  // Of `CREATION_WORDS`.
  ...["leftEmpty", "notSetValue", "emptyText", "tooLarge", "notJson", "classRequires"],
]);
const SCHEMA_LANGUAGE: ReadonlySet<string> = new Set([
  ...["at", "entries", "every", "filter", "find", "flatMap", "fromEntries", "get", "has", "includes", "isArray"],
  ...["isFinite", "isInteger", "isSafeInteger", "join", "keys", "length", "map", "parse", "push", "replace", "set"],
  ...["some", "stringify", "test", "trim"],
]);

// The members that a code reads, those among them whose name is no word of the language, as `x-kubernetes-validations`,
// which `membersOf` leaves out as a text.
function schemaMembersOf(source: string): string[] {
  const indexes = codeOf(source).matchAll(/[\w)\]?.]\[\s*["'`]([^"'`]*-[^"'`]*)["'`]\s*\]/g);

  return [...membersOf(source), ...[...indexes].map((match) => match[1])];
}

// The members outside that closed list that a code reads.
function straySchemasOf(source: string): string[] {
  return schemaMembersOf(source).filter(
    (name) => !SCHEMA_MEMBERS.has(name) && !SCHEMA_WORDS.has(name) && !SCHEMA_LANGUAGE.has(name),
  );
}

// The library of YAML (SPEC-0024, "Safety"): one module takes from it the one function that writes, by this line, and
// nothing names the library in any other way, so that nothing reads YAML.
const YAML_MODULE = join("common", "views", "yaml-text.ts");
const YAML_LINE = 'import { dump } from "js-yaml";';
const namesYaml = (code: string) => /["'`]js-yaml\b/.test(code);

// The modules of the form that creates a Cluster, which hold what is typed and the words of the cluster about it: none
// names a way to keep or to show them outside the form (SPEC-0024, P13, "Safety").
const CREATION_MODULES: readonly string[] = [
  ...["variable-schemas.ts", "cluster-creation.ts", "yaml-text.ts"].map((file) => join("common", "views", file)),
  join("renderer", "reads", "creation-reads.ts"),
  ...["create-cluster-form.tsx", "creation-field.tsx", "variable-fields.tsx", "action-button.tsx"].map((file) =>
    join("renderer", "details", file),
  ),
];
const KEPT_OR_SHOWN = new RegExp(
  [
    "\\bconsole\\b",
    "\\b(?:localStorage|sessionStorage|indexedDB|cookie|createStorage)\\b",
    "\\b(?:params|createPageParam|URLSearchParams)\\b|\\bnavigate\\s*(?:\\?\\.\\s*)?\\(",
  ].join("|"),
);

// The index of the bracket that closes the one that opens at `open`, or the end of the code.
function closeOf(code: string, open: number): number {
  let depth = 0;

  for (let index = open; index < code.length; index++) {
    if ("({[".includes(code[index])) depth++;
    if (")}]".includes(code[index])) depth--;
    if (depth === 0) return index;
  }
  return code.length;
}

// The destructuring patterns of an object, by their place, never by what they name: between braces on the left of an
// `=`, of a type or of the `of` of a loop, by themselves or anywhere inside an array that stands there, and in the place
// of a parameter, a brace that opens a parameter or an entry of an array in a list of parameters.
function patternsOf(code: string): string[] {
  const opens = (bracket: string, from: number, to: number) =>
    code
      .slice(from, to)
      .split("")
      .flatMap((each, index) => (each === bracket ? [from + index] : []));
  const groupAt = (open: number) => code.slice(open, closeOf(code, open) + 1);
  const after = (open: number) => code.slice(closeOf(code, open) + 1);
  const onTheLeft = (open: number) => /^\s*(?:=(?![=>])|:|of\b)/.test(after(open));
  const assigned = opens("{", 0, code.length).filter(onTheLeft);
  const inArrays = opens("[", 0, code.length)
    .filter(onTheLeft)
    .flatMap((open) => opens("{", open, closeOf(code, open)));
  const parameters = opens("(", 0, code.length)
    .filter((open) => /^\s*(?:=>|:|\{)/.test(after(open)))
    .flatMap((open) => opens("{", open, closeOf(code, open)))
    .filter((open) => /[(,[]\s*$/.test(code.slice(0, open)));

  return [...assigned, ...inArrays, ...parameters].map(groupAt);
}

// The members that a code reads (SPEC-0012, P1): a name after a `.` or a `?.`, a name inside an index by a text, and the
// keys of a destructuring pattern at any depth, one that takes the rest of an object said as `...name`; and an index, or
// a computed key of a pattern, by anything but one text, said as it is written, since it can hold any name. The texts of
// the code are left out, but those that are one name, which an index and a quoted key hold.
function membersOf(source: string): string[] {
  const code = codeOf(source).replace(/"[^"\n]*"|'[^'\n]*'/g, (text) => (/^.[\w$]+.$/.test(text) ? text : '""'));
  const named = (pattern: RegExp, text: string) => [...text.matchAll(pattern)].map((match) => match[1]);

  return [
    ...named(/(?<!\.)\.\s*([A-Za-z_$][\w$]*)/g, code),
    ...named(/\[\s*["'`]([^"'`]+)["'`]\s*\]/g, code),
    ...named(/[\w)\]?.](\[(?!\s*(?:["'`]|\]))[^\]]*\])/g, code),
    ...patternsOf(code).flatMap((pattern) => [
      ...named(/[{,]\s*["'`]?((?:\.\.\.)?[A-Za-z_$][\w$]*)["'`]?\s*(?=[,}=:])/g, pattern),
      ...named(/[{,]\s*(\[(?!\s*["'`][^"'`]+["'`]\s*\])[^\]]*\])\s*:/g, pattern),
    ]),
  ];
}

// The members outside the closed list that a code reads.
function strayMembersOf(source: string): string[] {
  return membersOf(source).filter((name) => !READ_MEMBERS.has(name) && !LANGUAGE_MEMBERS.has(name));
}

// The spec of an object of the Cluster API Operator can hold a credential, in the address of what it fetches, in a
// patch, in an argument or in an environment variable (SPEC-0016, P9): one module reads it, `operator-settings.ts`, but
// for `spec.version`. Its code names these members alone, those of the table of that rule with the way to them, and
// those of its own words and of the language. The three ways to fetch the components are members of its words, never of
// the object, which it asks by `Object.hasOwn`; and one call takes the values of a map, that of the feature gates, whose
// value is a switch. That no other text of the object is returned is proved by `operator-settings.test.ts`.
const SETTINGS_MODULE = join("common", "views", "operator-settings.ts");
const SETTINGS_MEMBERS: ReadonlySet<string> = new Set([
  ...["configSecret", "additionalManifests", "fetchConfig", "manifestPatches", "patches", "manager", "deployment"],
  ...["featureGates", "cacheNamespace", "maxConcurrentReconciles", "verbosity", "additionalArgs", "replicas"],
  ...["containers", "imagePullSecrets", "additionalDeployments", "name", "namespace", "args", "env"],
]);
const SETTINGS_WORDS: ReadonlySet<string> = new Set([
  ...["options", "secret", "configMap", "fetchedBy", "url", "oci", "selector", "gate", "containerArgs", "containerEnv"],
  ...["patchCount", "container"],
]);
const SETTINGS_LANGUAGE: ReadonlySet<string> = new Set([
  ...["entries", "flatMap", "get", "hasOwn", "keys", "length", "localeCompare", "map", "replace", "set", "sort"],
]);
// A way to fetch the components, read from anything but the words of the module; and a walk of the values of a map that
// is not that of the feature gates.
const FETCHED_FROM = /(?<!\bfetchedBy)\s*\??\.\s*(?:url|oci|selector)\b/;
const VALUES_WALKED = /\bObject\s*\.\s*(?:values\b|entries\b(?!\(fieldsOf\(gates\) \?\? \{\}\)))/;

// The members outside that closed list that a code reads.
function straySettingsOf(source: string): string[] {
  return membersOf(source).filter(
    (name) => !SETTINGS_MEMBERS.has(name) && !SETTINGS_WORDS.has(name) && !SETTINGS_LANGUAGE.has(name),
  );
}

// The modules through which the views hold the objects of the operator, or what they take of them.
const OPERATOR_MODULES: readonly string[] = [
  join("common", "views", "providers.ts"),
  join("common", "views", "provider-rows.ts"),
  join("common", "views", "provider-cells.ts"),
  join("common", "views", "provider-details.ts"),
  join("renderer", "reads", "providers-read.ts"),
  join("renderer", "pages", "providers-page.tsx"),
  join("renderer", "pages", "provider-parts.tsx"),
  join("renderer", "pages", "overview-page.tsx"),
  join("renderer", "details", "provider-details.tsx"),
  join("renderer", "details", "provider-details-drawer.tsx"),
];
// A read of a spec there, by a member, an index or a pattern, once those that the rule admits are out: the version, and
// the call of `operator-settings.ts`; and the spec of an object that is none of the operator, a definition, a Cluster
// and a Machine, by the names that `provider-rows.ts` gives them.
const ADMITTED_SPEC = /\bfieldsOf\(object\.spec\)\?\.version\b|\boperatorSettingsOf\(object\.spec,/g;
const OTHER_SPEC = /\b(?:definition|cluster|machine)\.spec\b/g;
const ANY_SPEC = /\.\s*spec\b|\[\s*["'`]spec["'`]\s*\]|[{,]\s*spec\s*[,}=:]/;

function readsOperatorSpec(source: string): boolean {
  return ANY_SPEC.test(codeOf(source).replace(ADMITTED_SPEC, "").replace(OTHER_SPEC, ""));
}

// The annotation that `kubectl apply` writes copies the spec of an object as it was applied, the fields of R3.36
// included, so the views never show it (SPEC-0005, P20): one module of the view names it, `annotations.ts`, whose one
// function reads whether an object holds it, with `Object.hasOwn`, and never its value, by an index, a destructuring,
// a `get` or a walk of every value of the annotations.
const LAST_APPLIED = /last-applied-configuration/;
const ANNOTATIONS_MODULE = join("common", "views", "annotations.ts");
const HOLDS_LAST_APPLIED = /Object\.hasOwn\(\s*annotations\s*,\s*LAST_APPLIED\s*\)/;
const KEY = `(?:LAST_APPLIED|["'\`][^"'\`]*last-applied-configuration["'\`])`;
const READS_LAST_APPLIED = new RegExp(
  [
    // An index, after a name, a call or another index, and never an array that holds the key.
    `(?:[\\w)\\]]|\\?\\.)\\s*\\[\\s*${KEY}\\s*\\]`,
    // A destructuring by a computed key.
    `[{,]\\s*\\[\\s*${KEY}\\s*\\]\\s*:`,
    `\\.get\\(\\s*${KEY}`,
    `\\bObject\\.(?:entries|values)\\(`,
  ].join("|"),
);

// The Secrets (SPEC-0028, "Safety"): no module of the views names the API of Secrets of the host, `secretsApi`, or its
// store; nor the model of a Secret that the extension API exports, `Secret`, whose `apiBase` is the address of the
// Secrets of the whole cluster, or the class of its API, `SecretApi`, through the namespace of that API, destructured
// from it, by that address or built; nor the kind `Secret` as a text, as `getApiByKind` or a predicate on the kind of
// an API takes it; nor the link of the host to the details of a Secret, `LinkToSecret`; nor requests the plural
// `secrets`, as a segment of an address or as the name of a resource. The views read no Secret: not the kubeconfig of
// another cluster that a KamajiControlPlane names, and not the Secrets that the provider and Kamaji make for a Cluster
// and a tenant (SPEC-0001, A3). Two modules name the plural for the kubeconfig of a Cluster (SPEC-0022): the one read of
// main, once the user has confirmed it, and that of the writes, which asks whether the user may read it.
const SECRETS = new RegExp(
  [
    "\\b(?:secretsApi|secretsStore|secretApi|secretStore)\\b",
    "\\bK8sApi\\s*\\.\\s*Secret(?:Api)?\\b",
    "[{,]\\s*Secret(?:Api)?\\s*[,}:]",
    "\\bSecret(?:Api)?\\s*\\.\\s*apiBase\\b",
    "\\bnew\\s+Secret(?:Api)?\\b",
    "[\"'`]Secret[\"'`]",
    "\\bLinkToSecret\\b",
    "(?:\\/|[\"'`])secrets(?:\\/|[\"'`]|\\b)",
  ].join("|"),
);

// The four names under `spec.deployment.externalClusterReference` of a KamajiControlPlane name the Secret of the
// kubeconfig of another cluster and its namespace (SPEC-0028, K3, P14): no module of the views reads or declares one,
// matched wherever it is read or declared, as the fields of R3.36 are. One module names the field itself, `tenant.ts`,
// whose one function reads whether its parent holds it, with `Object.hasOwn`, and never its value.
const ELSEWHERE_NAMES = "kubeconfigSecretName|kubeconfigSecretKey|kubeconfigSecretNamespace|deploymentNamespace";
const ELSEWHERE_FIELD = new RegExp(
  [
    `(?:\\?\\.|\\.)\\s*(?:${ELSEWHERE_NAMES})\\b`,
    `\\[\\s*["'\`](?:${ELSEWHERE_NAMES})["'\`]\\s*\\]`,
    `\\b(?:${ELSEWHERE_NAMES})\\s*\\??\\s*:`,
    `[{,]\\s*(?:${ELSEWHERE_NAMES})\\s*[,}=]`,
    `["'\`](?:${ELSEWHERE_NAMES})["'\`]`,
  ].join("|"),
);
const ELSEWHERE = /externalClusterReference/;
const TENANT_MODULE = join("common", "views", "tenant.ts");
const HOLDS_ELSEWHERE = /Object\.hasOwn\(\s*deployment\s*,\s*ELSEWHERE\s*\)/;
const ELSEWHERE_KEY = `(?:ELSEWHERE|["'\`]externalClusterReference["'\`])`;
const READS_ELSEWHERE = new RegExp(
  [
    // A member, an index or a destructuring that reads the value of the field, or what is under it.
    `(?:\\?\\.|\\.)\\s*externalClusterReference\\b`,
    `(?:[\\w)\\]]|\\?\\.)\\s*\\[\\s*${ELSEWHERE_KEY}\\s*\\]`,
    `[{,]\\s*(?:\\[\\s*${ELSEWHERE_KEY}\\s*\\]|externalClusterReference)\\s*[:,}=]`,
    `\\.get\\(\\s*${ELSEWHERE_KEY}`,
    `\\bObject\\.(?:entries|values)\\(`,
  ].join("|"),
);

// The Deployments (SPEC-0006, "Safety"): no module but `providers-read.ts` and the module of the model
// `ProviderDeployment` holds the literal of the kind, "Deployment", the literal of the group, "apps" or "apps/v1", the
// names under which the extension API exports the API and the store of the Deployments of the host, or its model class,
// `Renderer.K8sApi.Deployment`, whose `apiBase` reaches the store of the host through `apiManager.getStore`; and no
// module but those two names the model of the extension or the function that builds its API, with which a module could
// build another API of the Deployments. The words that name the kind and its permission to the user are built from the
// descriptor of the model, and the field `deployments` of the MachineDeployments, which the views name, is no literal of
// the kind.
const DEPLOYMENTS = new RegExp(
  [
    "[\"'`]Deployment[\"'`]",
    "[\"'`]apps(?:\\/v1)?[\"'`]",
    "\\b(?:deploymentApi|deploymentStore|DeploymentApi|DeploymentStore)\\b",
    "\\bK8sApi\\.Deployment\\b",
    "\\b(?:ProviderDeployment|providerDeploymentApi)\\b",
  ].join("|"),
);
const DEPLOYMENT_MODULES = [
  join("renderer", "reads", "providers-read.ts"),
  join("renderer", "api", "context", "context-models.ts"),
];

// The Events of Kubernetes (SPEC-0017, "Safety"): no module but `events-read.ts` names the API and the store in which
// the host keeps those of the namespaces of its filter, `eventApi` and `eventStore`, or their classes; the model class,
// `Renderer.K8sApi.KubeEvent`, whose `apiBase` reaches that store through `apiManager.getStore`, or the type of its
// data; the literal of the kind, "Event"; the address of the Events; nor the group `events.k8s.io`, which serves the
// same objects. The names that the section and its read give to parts of their own, and those of an event of the page,
// such as `KeyboardEvent`, are none of these.
const EVENTS = new RegExp(
  [
    "\\b(?:eventApi|eventStore)\\b",
    "\\bKubeEvent(?:Api|Data)?\\b",
    "\\b(?:Kube)?EventStore\\b",
    "[\"'`]Event[\"'`]",
    "\\/api\\/v1\\/(?:\\S+\\/)?events\\b",
    "\\bevents\\.k8s\\.io\\b",
  ].join("|"),
);
const EVENTS_READ_MODULE = join("renderer", "reads", "events-read.ts");

// What an Event says is read in the model of its views alone, `events.ts`, which finds the events about an object by
// `involvedObject` and gives each message through `shownMessage` (SPEC-0017, P4): `events-read.ts` names that field in
// its selector. A module that read an Event by itself could show a message that is kept back there.
const EVENTS_MODEL_MODULE = join("common", "views", "events.ts");
const INVOLVED_OBJECT = /\binvolvedObject\b/;
const SHOWN_MESSAGE = /\bshownMessage\s*\(/;

// The KubeadmConfigs (SPEC-0008, "Safety"; decided by the maintainer on 2026-12-08): the details of the host of a
// KubeadmConfig hold its edit, its delete and its whole content, the join tokens among it, and the list of the kind
// returns that content in clear (SPEC-0001, R3.36), so the tree of a Cluster is the one view that lists the kind
// (SPEC-0005, P6), and every other view opens a KubeadmConfig at its node in that tree. This check, decided while
// implementing under the delegation for M2, reads the code of the parts that it names, and no other: the module of the
// page of the Machines, the view of one Machine, the kinds of the page (`machinePageKinds`, and `machineObjectKinds`
// and `providerKinds`, by which it makes their stores) and those of the read of one Machine (`MACHINE_VIEW_KINDS`, and
// the references by which it reads what its Machine names, `#machineProviders`). None of them names a KubeadmConfig
// kind for a list, by its model, its store, its key among the kinds of a view or its plural, its definition by its name
// among them, and none takes the references of a Machine through `machineReferencesOf` or `followedReferencesOf`,
// which name the KubeadmConfig too: those that read what a Machine names take them through
// `machineObjectReferencesOf`, which leaves it out. The reads themselves, whatever function they go through, are proved
// by behaviour: the cases of the Machines in `reads/page-stores.test.ts`, of the read of one Machine in
// `reads/cluster-namespace-read.test.tsx` and of the reads that the page publishes in
// `pages/machines-page-v1beta2.test.tsx` give a Machine that names a KubeadmConfig and expect no store, list or watch of
// the kind.
const KUBEADM_CONFIG_LIST = /\bKubeadmConfig(?:Store)?\b|\bkubeadmConfigs\b|["'`]kubeadmconfigs(?:["'`]|\.)/;
const EVERY_MACHINE_REFERENCE = /\b(?:machineReferencesOf|followedReferencesOf)\s*\(/;
const OBJECT_REFERENCES = /\bmachineObjectReferencesOf\s*\(/;

// A part of a module: the whole module, or the code from a line that opens it to the first line that closes it.
interface ModulePart {
  readonly module: string;
  readonly from?: string;
  readonly to?: string;
  // Whether the part reads what a Machine names, and so takes its references.
  readonly references: boolean;
}

const MACHINE_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "machines-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "details", "machine-details.tsx"), references: false },
  // Which drain rules apply to a Machine, for its details and for the filter by a rule (SPEC-0013, P8, P12).
  { module: join("common", "views", "drain-rule-machines.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machinePageKinds(",
    to: "\n}\n",
    references: true,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machineObjectKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "function providerKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const MACHINE_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "  #machineProviders(",
    to: "\n  }\n",
    references: true,
  },
];

// The same rule for the MachinePools (SPEC-0010, P11, "Safety"): the page, its drawer, the view of one pool and the
// functions of its sections, the part of `page-stores.ts` that names the kinds of the page and those of the read of one
// pool (`MACHINE_POOL_VIEW_KINDS`, and the references by which it reads what its pool names, `#machinePoolProviders`)
// name no KubeadmConfig kind for a list, and take the references of a pool through `machinePoolObjectReferencesOf`,
// which leaves the KubeadmConfig out, never through `templateReferencesOf` or `followedReferencesOf`, which the tree
// follows and which name it. `providerKinds`, which makes the stores of the page, is among the parts of the Machines
// above. The reads are proved by behaviour here too: the cases of the MachinePools in `reads/page-stores.test.ts` and in
// `reads/cluster-namespace-read.test.tsx`, and those of `pages/machine-pools-page-v1beta2.test.tsx`, whose pools name a
// KubeadmConfig.
const EVERY_POOL_REFERENCE = /\b(?:templateReferencesOf|followedReferencesOf)\s*\(/;
const POOL_OBJECT_REFERENCES = /\bmachinePoolObjectReferencesOf\s*\(/;

const MACHINE_POOL_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "machine-pools-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "details", "machine-pool-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "machine-pool-details.tsx"), references: false },
  { module: join("common", "views", "machine-pool-details.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machinePoolPageKinds(",
    to: "\n}\n",
    references: true,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const MACHINE_POOL_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "  #machinePoolProviders(",
    to: "\n  }\n",
    references: true,
  },
];

// The rule of the KubeadmConfigTemplates for the pages of the MachineDeployments and of the MachineSets, and for the
// details and the read of one object of each (SPEC-0009, P12, P13, "Safety"): the list of the kind returns, in clear, the
// content of the files that the spec of each holds, so the tree alone lists it. Each page, what it takes of
// `replica-list.tsx` and of `kind-list.tsx`, its drawer with the frame that it takes, the view of one object and the
// functions of its sections, with those that the two kinds share and the count of its Machines, the model of its kind,
// the parts of `page-stores.ts` that name its kinds and make their stores, and those of the read of one object
// (`MACHINE_DEPLOYMENT_VIEW_KINDS`, `MACHINE_SET_VIEW_KINDS`, and the references by which it reads what its object names,
// `#templateOwnerProviders`) name no KubeadmConfigTemplate for a list, by its model, its store, its key among the kinds
// of a view or its plural, its definition by its name among them, and no KubeadmConfig, and take the references of an
// object through `providerTemplateReferencesOf`, which leaves the KubeadmConfigTemplate out, never through the functions
// that `EVERY_POOL_REFERENCE` finds, which name it. The stores themselves are proved by behaviour:
// `reads/page-stores.test.ts`, `reads/cluster-namespace-read.test.tsx` and the test of each page give an object that
// names a KubeadmConfigTemplate and expect no store of the kind.
const KUBEADM_TEMPLATE_LIST =
  /\bKubeadmConfig(?:Template)?(?:Store)?\b|\bkubeadmConfig(?:Template)?s\b|["'`]kubeadmconfig(?:template)?s(?:["'`]|\.)/;
const PROVIDER_TEMPLATE_REFERENCES = /\bproviderTemplateReferencesOf\s*\(/;

// What the two pages, their details and the reads of these take alike.
const REPLICA_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "replica-list.tsx"), references: false },
  { module: join("renderer", "pages", "kind-list.tsx"), references: false },
  { module: join("renderer", "details", "replica-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "replica-details.tsx"), references: false },
  { module: join("common", "views", "replica-details.ts"), references: false },
  { module: join("common", "views", "machine-counts.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "function providerKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "  #templateOwnerProviders(",
    to: "\n  }\n",
    references: true,
  },
];

const MACHINE_DEPLOYMENT_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "machine-deployments-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "details", "machine-deployment-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "machine-deployment-details.tsx"), references: false },
  { module: join("common", "views", "machine-deployment-details.ts"), references: false },
  {
    module: join("renderer", "api", "machine-deployment", "machine-deployment-v1beta2.ts"),
    references: false,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machineDeploymentPageKinds(",
    to: "\n}\n",
    references: true,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const MACHINE_DEPLOYMENT_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
  ...REPLICA_READS,
];

const MACHINE_SET_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "machine-sets-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "details", "machine-set-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "machine-set-details.tsx"), references: false },
  { module: join("common", "views", "machine-set-details.ts"), references: false },
  { module: join("renderer", "api", "machine-set", "machine-set-v1beta2.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machineSetPageKinds(",
    to: "\n}\n",
    references: true,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const MACHINE_SET_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
  ...REPLICA_READS,
];

// The same rule for the page of the control planes (SPEC-0011, P13, "Safety"), whose rows are objects of several kinds:
// the page, its drawer, with the module of the shell that gives it the links of a message, the sections of its details,
// of a KubeadmControlPlane and of a control plane of another provider (P14), with the modules of their data, the part of
// `page-stores.ts` that names its kinds, and the parts of `cluster-namespace-read.ts` that name those of the details
// outside the filter and of the panel (P15), name no KubeadmConfig and no KubeadmConfigTemplate for a list, and follow no
// reference of a Machine, those that the sections name among them, or of a pool: the one that they follow is that of a
// control plane to the template of its infrastructure machines (`kubeadmTemplateReferencesOf`,
// `providerTemplateOfControlPlane`). What the page reads of another provider is what a Cluster
// names as its control plane, and those templates, never another kind of Cluster API, which the cases of
// `reads/page-stores.test.ts`, of `reads/cluster-namespace-read.test.tsx` and of `pages/control-planes-page.test.tsx`
// prove by behaviour. The details of a KubeadmControlPlaneTemplate, which open in the same drawer, and the button that
// opens them are held to it too; the read of that template has the rule below.
const CONTROL_PLANE_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "control-planes-page.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "kind-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-details.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-place.tsx"), references: false },
  { module: join("renderer", "details", "other-control-plane-details.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-members.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-rollout.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-template-details.tsx"), references: false },
  { module: join("renderer", "details", "control-plane-template-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "template-door.tsx"), references: false },
  { module: join("common", "views", "control-plane-details.ts"), references: false },
  { module: join("common", "views", "other-control-plane-details.ts"), references: false },
  { module: join("common", "views", "control-plane-template-details.ts"), references: false },
  { module: join("common", "views", "control-plane-members.ts"), references: false },
  { module: join("common", "views", "control-plane-rollout.ts"), references: false },
  { module: join("common", "views", "machine-counts.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function controlPlanePageKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const KUBEADM_CONTROL_PLANE_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export function otherControlPlaneViewKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "  #controlPlaneProviders(",
    to: "\n  }\n",
    references: false,
  },
];

// The read of one KubeadmControlPlaneTemplate (SPEC-0011, P13, P15, "Safety"; decided by the maintainer on 2026-12-08):
// one template by its name, with one `get`, only while its details are open, with no list, no watch and no store of the
// kind, since each answer holds the kubeadm configuration in clear (SPEC-0001, R3.36). No module names a store or an
// API of the kind, by a class of its own or as a key among the kinds of a view; its plural stands in no text but the
// model, which names its definition, and the words, which name the permission; and the class of the model is imported,
// as a value or as a type, and the API of the kind asked of the host, by `control-plane-template-read.ts` alone. In
// that module one call of `get` is of the API, the other being that of the observable that holds the state, told apart
// by what stands before the dot; and nothing names a list, a watch, a subscription or a load, however it is called,
// takes a store, builds an API or a store, or repeats a request with time. That the one `get` leaves only while the
// details are open is proved by behaviour, in the cases of the read and of the drawer.
const TEMPLATE_READ_MODULE = join("renderer", "reads", "control-plane-template-read.ts");
const TEMPLATE_MODEL_MODULE = join(
  "renderer",
  "api",
  "kubeadm-control-plane",
  "kubeadm-control-plane-template-v1beta2.ts",
);
const WORDS_MODULE = join("common", "views", "words.ts");
const TEMPLATE_STORE = /\bKubeadmControlPlaneTemplate(?:Store|Api)\b|\bkubeadmControlPlaneTemplates\b/;
const TEMPLATE_PLURAL = /["'`][^"'`\n]*\bkubeadmcontrolplanetemplates\b/g;
const TEMPLATE_CLASS = new RegExp(
  [
    "\\b(?:import|export)\\s+(?:type\\s+)?\\{[^}]*\\bKubeadmControlPlaneTemplate\\b[^}]*\\}\\s*from\\b",
    "\\*\\s*(?:as\\s+\\w+\\s+)?from\\s*[\"'`][^\"'`]*kubeadm-control-plane-template-v1beta2",
    "\\bimport\\s*\\(\\s*[\"'`][^\"'`]*kubeadm-control-plane-template-v1beta2",
  ].join("|"),
);
const TEMPLATE_API =
  /\bgetApi(?:ByKind)?\s*\([^;]*?(?:["'`]KubeadmControlPlaneTemplate["'`]|\bKubeadmControlPlaneTemplate\b|\bCONTROL_PLANE_TEMPLATE\b)/;
const TEMPLATE_MORE_THAN_A_GET = new RegExp(
  [
    "\\b(?:list|watch|subscribe|load\\w*|reload\\w*)\\b",
    "\\b(?:getStore|storeOfModel)\\b",
    "\\bnew\\s+[\\w.]*(?:KubeApi|KubeObjectStore)\\b",
    "\\b(?:setInterval|setTimeout|reaction|autorun)\\s*\\(",
  ].join("|"),
);

// What each call of a `get` in a code is called on, in order; "" for one that stands alone, taken out of its object.
function getsIn(code: string): string[] {
  return [...code.matchAll(/([\w#$.?)\]]*?)(?:\?\.|\.|(?<![\w#$.]))\s*\bget\s*\(/g)].map(([, of]) => of);
}

// The rule of the templates of the kubeadm providers for the page of the ClusterClasses (SPEC-0012, P8, P13, "Safety"):
// the list of a KubeadmConfigTemplate and that of a KubeadmControlPlaneTemplate return the content of the files that
// each holds, so the page and the details name neither for a list, by its model, its store, its key among the kinds of a
// view or its plural. The page, what it takes of `kind-list.tsx`, its drawer with the frame that it takes, the details
// with their data and the events after them, with the module of the shell of the kinds, which gives them the links of a
// message, its cells with what counts the Clusters, and the parts of `page-stores.ts` that name its kinds are the
// modules of the rule. The stores themselves are proved by behaviour, in `reads/page-stores.test.ts` and
// `pages/cluster-classes-page-v1beta2.test.tsx`, whose classes name both.
const KUBEADM_CLASS_TEMPLATE_LIST =
  /\bKubeadm(?:Config(?:Template)?|ControlPlaneTemplate)(?:Store)?\b|\bkubeadm(?:Config(?:Template)?|ControlPlaneTemplate)s\b|["'`]kubeadm(?:config(?:template)?|controlplanetemplate)s(?:["'`]|\.)/;

const CLUSTER_CLASS_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "cluster-classes-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "pages", "kind-list.tsx"), references: false },
  { module: join("renderer", "details", "cluster-class-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "cluster-class-details.tsx"), references: false },
  { module: join("renderer", "details", "kind-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "events-section.tsx"), references: false },
  { module: join("renderer", "details", "details-drawer.tsx"), references: false },
  { module: join("common", "views", "cluster-class-cells.ts"), references: false },
  { module: join("common", "views", "cluster-class-details.ts"), references: false },
  { module: join("common", "views", "class-clusters.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function clusterClassesKind(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function classTemplateKindsOf(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function clusterClassPageKinds(",
    to: "\n}\n",
    references: false,
  },
];

// The same rule for the page of the IP addresses (SPEC-0015, "Safety"): the page, what it takes of `kind-list.tsx`, its
// notice, the details of its two kinds with their drawer and what they take of the shell of another, and the part of
// `page-stores.ts` that names its kinds name no KubeadmConfig kind for a list and follow no reference of a Machine or of
// a pool of Machines; and they name no Secret and no MachineHealthCheck, which no rule of the model of a claim reads
// ("What the views read"). What the page reads of
// a provider is the pool that a claim names, which the cases of `reads/page-stores.test.ts` and of
// `pages/ip-addresses-page-v1beta2.test.tsx` prove by behaviour.
const IP_ADDRESS_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "ip-addresses-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "pages", "kind-list.tsx"), references: false },
  { module: join("renderer", "pages", "unclaimed-addresses.tsx"), references: false },
  { module: join("renderer", "details", "ip-address-details.tsx"), references: false },
  { module: join("renderer", "details", "ip-address-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "kind-details-drawer.tsx"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function ipAddressPageKinds(",
    to: "\n}\n",
    references: false,
  },
];

// The same rule for the page of the runtime extensions (SPEC-0015, "Safety", P14): the page, the details of an
// ExtensionConfig with their drawer, the read of the panel, that of the namespaces of the host and the parts of
// `page-stores.ts` that name its kinds, with the class of the kind, name no Secret, no ConfigMap and no Service, whose
// names the cells and the details show as text alone, and list no kind that an extension is called for but the
// ClusterClasses.
const EXTENSION_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "runtime-extensions-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "details", "extension-config-details.tsx"), references: false },
  { module: join("renderer", "details", "extension-config-details-drawer.tsx"), references: false },
  { module: join("renderer", "reads", "extension-configs-read.ts"), references: false },
  { module: join("renderer", "reads", "host-namespaces.ts"), references: false },
  { module: join("renderer", "api", "extension-config", "extension-config-v1beta2.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function extensionConfigsKind(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function extensionConfigPageKinds(",
    to: "\n}\n",
    references: false,
  },
];

const UNREAD_BY_EXTENSIONS =
  /\b(?:Secret|ConfigMap|Service|Machine(?:Set|Deployment|Pool)?)s?(?:Store|Api)?\b|\b(?:secrets?|configMaps?|services?|machines?)(?:Store|Api)\b|["'`](?:secrets|configmaps|services|machines|machinesets)\b/;

const UNREAD_BY_IP_ADDRESSES = /\bMachineHealthCheck(?:Store)?\b|\bSecrets?\b|["'`](?:secrets|machinehealthchecks)\b/;

// The same rule for the page of the health checks and for the details of one (SPEC-0013, P13): the page, what it takes
// of `kind-list.tsx` and of `replica-list.tsx`, its drawer, the view of one check with the modules that it shares with
// the views of a MachineSet, the part of `page-stores.ts` that names its kinds and that of `cluster-namespace-read.ts`
// that names those of the read of one check name no KubeadmConfig kind for a list and follow no reference of a Machine
// or of a pool of Machines; and they name no Secret, no Node, no Pod and no `templateRef`, the reference of a check to
// the template of its remediation requests, which no view of the spec reads.
const HEALTH_CHECK_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "machine-health-checks-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "pages", "kind-list.tsx"), references: false },
  { module: join("renderer", "pages", "replica-list.tsx"), references: false },
  { module: join("renderer", "details", "machine-health-check-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "machine-health-check-details.tsx"), references: false },
  { module: join("renderer", "details", "replica-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "replica-details.tsx"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machineHealthCheckPageKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const MACHINE_HEALTH_CHECK_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
];

// The functions that give those details their data (SPEC-0013, P4, P6, P7) say the name of the template and the words
// of the Nodes, from the check and from the Machines that they are given, so that they name `templateRef` and a Node.
// What holds them to P13 is that they read nothing: they import no module of the renderer, whose API and stores are
// there, and none of the host, so every object that they see was read by one of the parts above; and they name no
// Secret and no Pod.
const HEALTH_CHECK_DATA: readonly ModulePart[] = [
  "health-check-cells.ts",
  "health-check-details.ts",
  "health-check-forms.ts",
  "health-check-targets.ts",
  "health-check-topology.ts",
].map((file) => ({ module: join("common", "views", file), references: false }));

const READS_BY_IMPORT = /\bfrom\s*["'][^"']*(?:\/renderer\/|@freelensapp\/)|\b(?:import|require)\s*\(|\bfetch\s*\(/;
const UNREAD_BY_HEALTH_CHECK_DATA = /\b(?:Secret|Pod)s?\b|["'`](?:secrets|nodes|pods)\b/;

const UNREAD_BY_HEALTH_CHECKS = /\b(?:Secret|Node|Pod)s?\b|["'`](?:secrets|nodes|pods)\b|\btemplateRef\b/;

// The same rule for the page of the drain rules and for the details of one (SPEC-0013, P13): the page, its drawer, the
// view of one rule, the parts that name the kinds of the two reads, and the functions that give the rows and the details
// their data, which import nothing that makes a read, name no KubeadmConfig kind for a list and follow no reference of a
// Machine or of a pool of Machines; and they name no Secret, no template and the model of no Node and of no Pod, by the
// singular of its kind or by its API. The Pods in the plural are a column and a section, since a rule is about them.
const DRAIN_RULE_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "machine-drain-rules-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "details", "machine-drain-rule-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "machine-drain-rule-details.tsx"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function machineDrainRulePageKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "cluster-namespace-read.ts"),
    from: "export const MACHINE_DRAIN_RULE_VIEW_KINDS",
    to: "\n};\n",
    references: false,
  },
];

const DRAIN_RULE_DATA: readonly ModulePart[] = [
  "drain-rule-cells.ts",
  "drain-rule-details.ts",
  "drain-rule-machines.ts",
].map((file) => ({ module: join("common", "views", file), references: false }));

const UNREAD_BY_DRAIN_RULES =
  /\bSecrets?\b|\bNodes?\b|\bPod\b|\b(?:secrets|nodes|pods)(?:Api|Store)\b|\bstore\(["'`]|\btemplateRef\b/;

// The same rule for the page of the ClusterResourceSets (SPEC-0014, "Safety"): the page, what it takes of
// `kind-list.tsx`, its drawer with the shell that it takes, its model, its cells, what tells the Clusters of a set and the
// sets of a Cluster, its details, the section Add-ons of a Cluster, and the parts of `page-stores.ts` that name the kinds of
// the two pages that read them name no KubeadmConfig kind for a list and
// follow no reference of a Machine or of a pool of Machines; and they read no Secret and no ConfigMap, whose kinds are
// words of the spec of a set and never a store or an API, and no MachineHealthCheck. None of them reads the hash of a
// binding, which no view shows (SPEC-0014, "Safety"). The stores themselves are proved by behaviour, in
// `reads/page-stores.test.ts` and `pages/cluster-resource-sets-page-v1beta2.test.tsx`.
const CLUSTER_RESOURCE_SET_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "cluster-resource-sets-page-v1beta2.tsx"), references: false },
  { module: join("renderer", "pages", "kind-list.tsx"), references: false },
  { module: join("renderer", "details", "cluster-resource-set-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "cluster-resource-set-details.tsx"), references: false },
  { module: join("renderer", "details", "kind-details-drawer.tsx"), references: false },
  {
    module: join("renderer", "api", "cluster-resource-set", "cluster-resource-set-v1beta2.ts"),
    references: false,
  },
  { module: join("common", "views", "cluster-resource-set-cells.ts"), references: false },
  { module: join("common", "views", "add-on-reach.ts"), references: false },
  { module: join("common", "views", "add-on-filter.ts"), references: false },
  { module: join("common", "views", "cluster-resource-set-details.ts"), references: false },
  { module: join("common", "views", "cluster-add-ons.ts"), references: false },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function clustersPageKinds(",
    to: "\n}\n",
    references: false,
  },
  {
    module: join("renderer", "reads", "page-stores.ts"),
    from: "export function clusterResourceSetPageKinds(",
    to: "\n}\n",
    references: false,
  },
];

const UNREAD_BY_CLUSTER_RESOURCE_SETS = new RegExp(
  [
    "\\bMachineHealthCheck(?:Store)?\\b",
    // A store or an API of the content, by the class of the host, by a store of it, or by its plural.
    "\\bK8sApi\\s*\\??\\.\\s*(?:[Ss]ecret|[Cc]onfigMap)\\w*",
    "\\b(?:secrets?|configMaps?)(?:Store|Api)\\b",
    "\\b(?:Secret|ConfigMap)(?:Store|Api)\\b",
    "\\b(?:storeOfModel|modelKind|getApi|getApiByKind|getStore)\\s*\\(\\s*[\"'`]?(?:Secret|ConfigMap)s?\\b",
    "[\"'`](?:/api/v1/\\S*)?(?:secrets|configmaps)\\b",
    // The hash of what was applied.
    "(?:\\.|\\[\\s*[\"'`])hash\\b",
    "\\{[^{}]*\\bhash\\b[^{}]*\\}\\s*=(?!=)",
  ].join("|"),
);

// The same rule for the page of the providers (SPEC-0016, "The reads"), which reads the Clusters and the Machines for
// the Clusters that each provider serves: the page, what it takes of `kind-list.tsx`, the parts that it shares with the
// overview, its drawer with what it takes of the shell of the other kinds, its read and its cells name no KubeadmConfig
// kind for a list, and follow no reference of a Machine or of a pool. A bootstrap provider is told by the group and the
// kind that a Machine names, whatever they are.
const PROVIDERS_READS: readonly ModulePart[] = [
  { module: join("renderer", "pages", "providers-page.tsx"), references: false },
  { module: join("renderer", "pages", "kind-list.tsx"), references: false },
  { module: join("renderer", "pages", "provider-parts.tsx"), references: false },
  { module: join("renderer", "details", "provider-details-drawer.tsx"), references: false },
  { module: join("renderer", "details", "provider-details.tsx"), references: false },
  { module: join("renderer", "details", "kind-details-drawer.tsx"), references: false },
  { module: join("renderer", "reads", "served-clusters-read.ts"), references: false },
  { module: join("common", "views", "provider-cells.ts"), references: false },
  { module: join("common", "views", "provider-details.ts"), references: false },
  { module: join("common", "views", "operator-settings.ts"), references: false },
  { module: join("common", "views", "kind-pages.ts"), references: false },
];

// The code of a part, its comments left out; undefined when the module has no such part.
function partOf(modules: readonly Module[], part: ModulePart): string | undefined {
  const source = modules.find((module) => module.name === part.module)?.source;

  if (source === undefined) return undefined;
  if (part.from === undefined || part.to === undefined) return codeOf(source);

  const start = source.indexOf(part.from);
  const end = start === -1 ? -1 : source.indexOf(part.to, start);

  return end === -1 ? undefined : codeOf(source.slice(start, end + part.to.length));
}

function codeOf(source: string): string {
  return source.replace(/\/\*[\s\S]*?\*\//g, "").replace(/\/\/[^\n]*/g, "");
}

// The one module that reads a cluster that is not that of the frame (SPEC-0023, "Safety"), and what it may ask for, by
// kind and version ("The requests"): written here by hand.
const OTHER_CLUSTER_MODULE = join("renderer", "reads", "other-cluster-read.ts");
const LISTED_KINDS = {
  Node: "v1",
  Machine: "cluster.x-k8s.io/v1beta2",
  MachinePool: "cluster.x-k8s.io/v1beta2",
};

// Whether a code names the functions of the host on any cluster once alone, to call `getResource` of them.
function getsOneResource(code: string): boolean {
  return countOf(code, /\bK8s\b/g) === 1 && countOf(code, /\bK8s\s*\.\s*getResource\s*(?:<[^()]*>\s*)?\(/g) === 1;
}

// The ways to connect a cluster, by an entry of the catalog (SPEC-0023, "Safety"): a method of it, called or not, one in
// brackets, one taken out of it that is called, and one taken out under another name.
const CONNECTS = new RegExp(
  [
    "\\.\\s*(?:connect|onRun)\\b",
    "\\[\\s*[\"'`](?:connect|onRun)[\"'`]\\s*\\]",
    "\\b(?:connect|onRun)\\s*(?:\\?\\.\\s*)?\\(",
    "\\{(?:[^{}]*,)?\\s*(?:connect|onRun)\\s*:[^{}]*\\}\\s*=(?![=>])",
  ].join("|"),
);

// The messages between the frames and main, by the module that sends them: the channel of each `invoke`, and every
// argument of each `broadcast`, which the host writes in its log. A module more has its lines here.
const LISTED_MESSAGES: readonly (readonly [string, string, string])[] = [
  [VISITS_MODULE, "broadcast", "ARRIVE_CHANNEL"],
  [VISITS_CHANNEL_MODULE, "invoke", "VISIT_CHANNEL"],
  [VISITS_CHANNEL_MODULE, "invoke", "TAKE_CHANNEL"],
  [WRITES_MODULE, "invoke", "KUBECONFIG_CHANNEL"],
];

// Every `invoke` and `broadcast` of a code, with what it sends; one that is named and not called sends anything.
function messagesOf(code: string): [string, string][] {
  return [...code.matchAll(/\.\s*(invoke|broadcast)\b(?:\s*\(([^()]*)\))?/g)].map(([, way, sent]) => [
    way,
    sent === undefined ? "anything" : way === "invoke" ? sent.split(",")[0].trim() : sent.trim(),
  ]);
}

// What SPEC-0023 adds, which logs nothing and stores nothing (P10).
const VISIT_MODULES = [
  join("common", "kubeconfig", "messages.ts"),
  join("common", "views", "node-identity.ts"),
  join("common", "views", "node-search.ts"),
  join("common", "views", "node-words.ts"),
  join("common", "visits", "messages.ts"),
  join("main", "index.ts"),
  join("main", "visits.ts"),
  join("renderer", "details", "node-door.tsx"),
  join("renderer", "details", "node-panel.tsx"),
  OTHER_CLUSTER_MODULE,
  join("renderer", "visits", "arrival.tsx"),
  join("renderer", "visits", "channel.ts"),
  join("renderer", "visits", "open-target.ts"),
];
const KEEPS = /\b(?:console|[lL]ogger|\w*Store|(?:local|session)Storage|indexedDB|node:fs)\b/;

describe("the view only reads (SPEC-0004, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);
  const everyModule = modulesOf(SOURCES);

  it("reads the modules of the view, and no test file", () => {
    const names = modules.map((module) => module.name);

    expect(names).toEqual(
      expect.arrayContaining([
        join("main", "index.ts"),
        join("main", "kubeconfig", "secret-read.ts"),
        join("common", "kubeconfig", "messages.ts"),
        join("renderer", "index.tsx"),
        join("renderer", "writes", "action-dialog.tsx"),
        join("renderer", "pages", "clusters-page-v1beta2.tsx"),
        join("renderer", "reads", "store-adapter.ts"),
        join("common", "views", "context.ts"),
      ]),
    );
    expect(names.some((name) => /\.test\./.test(name))).toBe(false);
  });

  it("finds no write and no request other than a GET, but in the module of the writes (SPEC-0018, G8)", () => {
    const names = everyModule.map((module) => module.name);
    const others = everyModule.filter((module) => module.name !== WRITES_MODULE);

    expect(names).toEqual(expect.arrayContaining(modules.map((module) => module.name)));
    expect(names).toEqual(expect.arrayContaining([join("common", "status", "index.ts"), VERSION_MODULE]));
    expect(others).toHaveLength(everyModule.length - 1);
    // The one line is that of the read of another cluster, which keeps every other rule (SPEC-0023, "Safety").
    expect(
      others.flatMap((module) => writesIn(withoutNoWrites(module)).map((write) => `${module.name}: ${write}`)),
    ).toEqual([`${OTHER_CLUSTER_MODULE}: a function of the host on any cluster`]);
  });

  it("imports no package that could write in its place, in any module (SPEC-0018, G8)", () => {
    const others = everyModule.filter((module) => !MAIN_PACKAGES.has(module.name));

    expect([...new Set(others.flatMap(packagesOf))].sort()).toEqual(PACKAGES);
  });

  it("has in src/main/ the modules of the kubeconfig and of the visits alone, each with the packages of its list (SPEC-0022, SPEC-0023)", () => {
    const main = modulesOf(join(SOURCES, "main"));

    expect(new Map(main.map((module) => [module.name, packagesOf(module)]))).toEqual(MAIN_PACKAGES);
  });

  it.each(HOOK_KEYS)("leaves out the key %s of a hook of a Machine alone, and no call beside it", (key) => {
    expect(writesIn(`const HOOK = ${key};`)).toEqual([]);
    expect(writesIn(`store.delete(${key});`)).toEqual(["a method that writes"]);
    expect(writesIn("const HOOK = pre-terminate.delete.hook;")).toEqual(["a method that writes"]);
  });

  it("finds a DELETE sent by another module, as the deletion of a Cluster would be (SPEC-0026, P3, Safety)", () => {
    expect(writesIn("await client.del(path, { data: options });")).toEqual(["a method that writes"]);
  });

  it("finds a field of R3.36 in kubeadm-config-summary.ts alone, and the configuration of a control plane not even there (SPEC-0014, Safety, 2)", () => {
    expect(modules.filter(namesSecretField).map((module) => module.name)).toEqual([SUMMARY_MODULE]);
    expect(modules.filter((module) => CONTROL_PLANE_FIELD.test(module.source)).map((module) => module.name)).toEqual(
      [],
    );
  });

  it("finds in the code of that module no member that holds a text, and each of the others that it counts", () => {
    const code = codeOf(modules.find((module) => module.name === SUMMARY_MODULE)?.source ?? "");

    expect(code).not.toBe("");
    expect(code.match(TEXT_MEMBERS)).toBeNull();
    expect(SECRET_NAMES.filter((name) => name !== CONTROL_PLANE_CONFIGURATION && !fieldNamed(name).test(code))).toEqual(
      [],
    );
  });
});

describe("the one module that writes (SPEC-0018, G8, G9, Safety)", () => {
  const modules = modulesOf(SOURCES);
  // A module that keeps every rule, on which each of them is seen broken.
  const SOUND = [
    'import type { WriteOutcome } from "../../common/status/index";',
    `const REVIEW = "${REVIEW_PATH}";`,
    "const client = Renderer.K8sApi.KubeJsonApi.forCluster(id);",
    "const answer = await client.patch(pathOf(target), { data, query }, { headers, signal });",
    "const found = await client.get<KubeObjectData>(pathOf(target), undefined, { signal });",
    "const review = await client.post(REVIEW, { data: question }, { signal });",
    "const erased = await client.del(pathOf(target), { data: deleteOptionsOf(request) }, { signal });",
    'const made = await client.getResponse(listPathOf(target), { query }, { method: "POST", headers, body, signal });',
    'const warnings = warningsOf(made.headers.get("warning"));',
    "return review.status?.allowed;",
    "export interface AllowedWrite {}",
    "export const ALLOWED_WRITES: readonly AllowedWrite[] = [];",
    "export function sendWrite(request: WriteRequest) {\n  assertAllowed(request);\n}",
    "export function lookFor(request: WriteRequest) {\n  assertAllowed(request);\n}",
    "export function checkWrite(request: WriteRequest) {\n  assertAllowed(request);\n}",
    "export function mayWrite(request: WriteRequest) {\n  assertAllowed(request);\n}",
    "export function mayDo(question: AccessQuestion) {",
    "  const allowed = ALLOWED_WRITES.some((line) => isOf(line, question));",
    '  if (!allowed) throw new Error("");',
    "  return permissionOf(question);\n}",
    "export class MainChannel extends Renderer.Ipc {}",
    "export function kubeconfigWriteOf(message: KubeconfigRequest) {}",
    "export function tellMain(request: WriteRequest) {\n  assertAllowed(request);\n}",
    "export async function askDropped() {}",
    "export async function readClusterClass(target: NewTarget) {",
    "  return readObject(target);\n}",
  ].join("\n");

  it("may send what the list written here holds, and nothing else", () => {
    expect(ALLOWED_WRITES).toEqual(LISTED_WRITES);
  });

  it("keeps the rules of its own", () => {
    expect(brokenRulesOf(modules.find((module) => module.name === WRITES_MODULE)?.source ?? "")).toEqual([]);
  });

  it("asks the host for the client of any path, as the read of the Nodes does, that of a Secret in main and no other module", () => {
    expect(
      modules
        .filter((module) => HOST_CLIENT.test(codeOf(module.source)))
        .map((module) => module.name)
        .sort(),
    ).toEqual([SECRET_READ_MODULE, NODES_MODULE, WRITES_MODULE]);
  });

  it("is imported by the confirmation, so that nothing is written before it (G4), for what speaks with main alone by three more modules (SPEC-0022), and for one read by the button of the upgrade (SPEC-0025)", () => {
    const importing = modules.filter((module) =>
      importsOf(module.source).some((name) => /\bcluster-writes\b/.test(name)),
    );

    expect(importing.map((module) => module.name)).toEqual([...TO_MAIN.keys(), DIALOG_MODULE].sort());
    expect(importing.filter((module) => !importsToMainAlone(module)).map((module) => module.name)).toEqual([
      DIALOG_MODULE,
    ]);
  });

  it.each([
    'import { sendWrite } from "./writes/cluster-writes";',
    'import * as writes from "./writes/cluster-writes";',
    'const { sendWrite } = await import("./writes/cluster-writes");',
    "void sendWrite(request);",
  ])("is found by what it would send to a cluster in the menu of the catalog, with the line %s", (line) => {
    const menu = modules.find((module) => module.name === CATALOG_MENU_MODULE);
    const { name, source } = menu ?? { name: "", source: "" };

    expect(importsToMainAlone({ name, source })).toBe(true);
    expect(importsToMainAlone({ name, source: `${source}\n${line}` })).toBe(false);
  });

  it("is handed on by the confirmation to no other module (G4)", () => {
    expect(brokenDialogRulesOf(modules.find((module) => module.name === DIALOG_MODULE)?.source ?? "")).toEqual([]);
  });

  it.each([
    ["no export but the confirmation", "export const sendNow = (request: WriteRequest) => sendWrite(request);"],
    ["no export but the confirmation", "export default ActionDialog;"],
    ["each function that sends named in its import and in its calls alone", "const sendNow = sendWrite;"],
    [
      "each function that sends named in its import and in its calls alone",
      "Object.assign(ActionDialog, { mayWrite });",
    ],
    [
      "each function that sends named in its import and in its calls alone",
      'import { sendWrite as sendNow } from "./cluster-writes";',
    ],
    [
      "each function that sends named in its import and in its calls alone",
      'import * as writes from "./cluster-writes";',
    ],
  ])("is handed on, by the rule %s, in a confirmation with the line %s", (rule, line) => {
    const sound = `${DIALOG_IMPORT}\nexport const ActionDialog = observer(() => void sendWrite(request));`;

    expect(brokenDialogRulesOf(sound)).toEqual([]);
    expect(brokenDialogRulesOf(`${sound}\n${line}`)).toEqual([rule]);
  });

  it("is the one that names the list, so that no other adds a line to it", () => {
    const named = modulesOf(SOURCES).filter((module) => LIST.test(codeOf(module.source)));

    expect(named.map((module) => module.name)).toEqual([WRITES_MODULE]);
    expect(codeOf("(ALLOWED_WRITES as AllowedWrite[]).push(line);")).toMatch(LIST);
  });

  it("breaks no rule in a module written to keep them", () => {
    expect(brokenRulesOf(SOUND)).toEqual([]);
    expect(brokenRulesOf(SOUND.replace("post(REVIEW,", `post("${REVIEW_PATH}",`))).toEqual([]);
  });

  it.each([
    ["no export but those of its list", "export const sendAny = (target) => patch(target, [], {}, 30);"],
    ["no export but those of its list", "export async function sendAny(target) {}"],
    ["no export but those of its list", "export { patch };"],
    ["no export but those of its list", "export default patch;"],
    ["no export but those of its list", 'export * from "./another";'],
    ["one call of patch", "await client.patch(path, { data });"],
    ["one call of patch", "await client.patch?.<KubeObjectData>(path, { data });"],
    ["one call of get", "const list = await client.get(listOf(target));"],
    ["one call of post, to the review of access", "await client.post(REVIEW, { data });"],
    ["one call of get", 'const again = made.headers.get("warning");'],
    ["one call of del", "await client.del(pathOf(target), { data: deleteOptionsOf(request) });"],
    ["one call of getResponse, a POST", 'await client.getResponse(path, {}, { "method": "POST" });'],
    ["one call of getResponse, a POST", "const send = client.getResponse;"],
    ["one call of getResponse, a POST", 'const init = { method: "DELETE" };'],
    ["one call of getResponse, a POST", "const init = { method };"],
    ["no other method that writes", "const erase = client.del;"],
    ["no other method that writes", "await client.put(path, { data });"],
    ["no other method that writes", "const send = client.patch;"],
    ["no other way to write", 'await client["del"](path);'],
    ["no other way to write", "await client[request.verb](path);"],
    ["no other way to write", 'await fetch("/apis");'],
    ["one client, that of the frame", "const other = Renderer.K8sApi.KubeJsonApi.forCluster(another);"],
    ["one client, that of the frame", "const other = Renderer.K8sApi.forRemoteCluster(config, KubeObject);"],
    ["no status", 'const path = "/status/replicas";'],
    ["no status", 'const parts = [path, "status"].join("/");'],
    ["no finalizer", 'const path = "/metadata/finalizers";'],
    ["no force", "const query = { force: true };"],
    ["no annotation that turns off a check", 'const key = "machineset.cluster.x-k8s.io/skip-preflight-checks";'],
    [
      "no annotation that turns off a check",
      'const key = "unsafe.topology.cluster.x-k8s.io~1disable-update-version-check";',
    ],
    ["no patch but a JSON patch", 'const headers = { "content-type": "application/merge-patch+json" };'],
    ["no patch but a JSON patch", 'const headers = { "content-type": "application/apply-patch+yaml" };'],
  ])("breaks the rule %s with the line %s", (rule, line) => {
    expect(brokenRulesOf(`${SOUND}\n${line}`)).toEqual([rule]);
  });

  it.each([
    ["one call of patch", "client.patch(", "send("],
    ["one call of get", "client.get<KubeObjectData>(", "read("],
    ["one call of post, to the review of access", "client.post(", "ask("],
    ["one call of post, to the review of access", "selfsubjectaccessreviews", "selfsubjectrulesreviews"],
    ["one call of post, to the review of access", "post(REVIEW,", "post(pathOf(target),"],
    ["one client, that of the frame", "KubeJsonApi.forCluster(id)", "clientOf(id)"],
    ...ASKING.map((name) => [
      "the closed list asked first by each function that sends",
      `export function ${name}(request: WriteRequest) {\n  assertAllowed(request);`,
      `export function ${name}(request: WriteRequest) {\n  void request;`,
    ]),
    ["the closed list asked first by each function that sends", 'if (!allowed) throw new Error("");', "void allowed;"],
    ["one call of del", "client.del(", "erase("],
    ["a DELETE with its options in the body and no query", "{ data: deleteOptionsOf(request) }", "{}"],
    [
      "a DELETE with its options in the body and no query",
      "deleteOptionsOf(request) }",
      'deleteOptionsOf(request), query: { propagationPolicy: "Background" } }',
    ],
    [
      "a DELETE with its options in the body and no query",
      "client.del(pathOf(target),",
      'client.del(pathOf(target) + "?dryRun=All",',
    ],
    ["one call of getResponse, a POST", 'method: "POST"', 'method: "PUT"'],
    ["one call of getResponse, a POST", 'method: "POST", ', ""],
    ["one call of getResponse, a POST", "client.getResponse(", "answerOf("],
  ])("breaks the rule %s with %s changed to %s", (rule, from, to) => {
    expect(SOUND).toContain(from);
    expect(brokenRulesOf(SOUND.replace(from, to))).toEqual([rule]);
  });

  it.each([
    ["const client = Renderer.K8sApi.KubeJsonApi.forCluster(id);"],
    ["const { forCluster } = Renderer.K8sApi;"],
    ["const api = Renderer.K8sApi.forRemoteCluster(config, KubeObject);"],
  ])("is found by the client that it asks for in %s", (line) => {
    expect(codeOf(line)).toMatch(HOST_CLIENT);
  });
});

describe("the Nodes of the management cluster, listed once by one read for one confirmation (SPEC-0026, P5, P11, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);
  const ASKING_MODULE = join("renderer", "details", "delete-cluster-button.tsx");
  const PATH = "/api/v1/nodes";
  // The path, and what the host has for the kind: its API, its store and its class.
  const NODES = /\/api\/v1\/nodes\b|\b(?:nodesApi|nodesStore|NodeApi|NodesStore)\b|\bK8sApi\s*\.\s*Node\b/;
  const NODES_READ = /["'`][^"'`\n]*\bmanagement-nodes-read\b[^"'`\n]*["'`]/;
  // A module that keeps every rule, on which each of them is seen broken.
  const SOUND = [
    'import { Renderer } from "@freelensapp/extensions";',
    `const NODES_PATH = "${PATH}";`,
    "const list = await Renderer.K8sApi.KubeJsonApi.forCluster(cluster.id).get<unknown>(NODES_PATH, {}, { signal });",
    'signal.removeEventListener("abort", stop);',
  ].join("\n");

  // Whether the first argument of the one GET is the path, or the constant that holds it.
  function getsTheNodes(code: string): boolean {
    const [get] = code.matchAll(callOf("get"));
    const first = get === undefined ? "" : code.slice(get.index + get[0].length).trimStart();
    const name = /^[A-Za-z_$][\w$]*(?=\s*[,)])/.exec(first)?.[0];
    const path = name === undefined ? first : (code.split(new RegExp(`\\bconst ${name}\\s*=\\s*`))[1] ?? "");

    return new RegExp(`^"${PATH}"\\s*[,;)]`).test(path);
  }

  const RULES: readonly (readonly [string, (code: string) => boolean])[] = [
    [
      "one client, that of the frame",
      (code) => countOf(code, /\bforCluster\b/g) !== 1 || /\bforRemoteCluster\b/.test(code),
    ],
    ["one GET, of the Nodes", (code) => countOf(code, callOf("get")) !== 1 || !getsTheNodes(code)],
    ["no other path", (code) => countOf(code, /["'`]\/?apis?\//g) !== 1],
    // `getResponse` sends any method, and a client writes with the others.
    ["no other method of the client", (code) => /\bgetResponse\b/.test(code) || countOf(code, WRITE_MEMBER) > 0],
    ["no other way to write", (code) => OTHER_WAYS.some(([, pattern]) => pattern.test(code))],
    ["no watch and no store", (code) => /\bwatch\b|\b\w*(?:Store|KubeApi|apiManager)\b/.test(code)],
    ["no Secret", (code) => /secrets?\b/i.test(code)],
  ];
  const brokenBy = (source: string) =>
    RULES.filter(([, breaks]) => breaks(codeOf(source).replace(/\bfrom\s*["'][^"'\n]*["']/g, ""))).map(
      ([rule]) => rule,
    );
  // What names a Node and reads none (SPEC-0023, P2, "Going there"): the registration of the section on one, which the
  // host hands its object, the type of what that section draws, and the way to the details of the host.
  const NO_READS: ReadonlyMap<string, string> = new Map([
    [join("renderer", "index.tsx"), "Renderer.K8sApi.detailsFor(Renderer.K8sApi.Node, {"],
    [join("renderer", "details", "node-panel.tsx"), "KubeObjectDetailsProps<Renderer.K8sApi.Node>"],
    [join("renderer", "visits", "open-target.ts"), "Renderer.Navigation.showDetails(`/api/v1/nodes/${target.name}`)"],
  ]);
  const namesOf = (pattern: RegExp) =>
    modules
      .filter(({ name, source }) => pattern.test(codeOf(source).replace(NO_READS.get(name) ?? "", "")))
      .map((module) => module.name);

  it("are listed by a module that keeps the rules of its own", () => {
    expect(brokenBy(modules.find((module) => module.name === NODES_MODULE)?.source ?? "")).toEqual([]);
  });

  it("are named by no other module, by their path or by what the host has for them", () => {
    expect(namesOf(NODES)).toEqual([NODES_MODULE]);
  });

  it("are asked for by the action that deletes a Cluster alone", () => {
    expect(namesOf(NODES_READ)).toEqual([ASKING_MODULE]);
  });

  it("break no rule in a module written to keep them", () => {
    expect(brokenBy(SOUND)).toEqual([]);
    expect(brokenBy(SOUND.replace("(NODES_PATH,", `("${PATH}",`).replace(/^const NODES_PATH.*$/m, ""))).toEqual([]);
  });

  it.each([
    [["one client, that of the frame"], "const other = Renderer.K8sApi.KubeJsonApi.forCluster(another);"],
    [["one client, that of the frame"], "const other = Renderer.K8sApi.forRemoteCluster(config, KubeObject);"],
    [["one GET, of the Nodes"], "const again = await client.get(NODES_PATH);"],
    [["one GET, of the Nodes", "no other path"], 'const pods = await client.get("/api/v1/pods");'],
    [["no other path"], 'const path = "/apis/cluster.x-k8s.io/v1beta2/clusters";'],
    [["no other method of the client"], "await client.del(NODES_PATH);"],
    [["no other method of the client"], "const send = client.patch;"],
    [["no other method of the client"], "await client.getResponse(NODES_PATH, {}, { signal });"],
    [["no other way to write"], 'await client["del"](NODES_PATH);'],
    [["no other way to write"], "await fetch(NODES_PATH);"],
    [["no watch and no store"], "const query = { watch: true };"],
    [["no watch and no store"], "const store = Renderer.K8sApi.apiManager;"],
    [["no Secret"], 'const plural = "secrets";'],
  ])("break the rules %j with the line %s", (rules, line) => {
    expect(brokenBy(`${SOUND}\n${line}`)).toEqual(rules);
  });

  it.each([
    [["one client, that of the frame"], "KubeJsonApi.forCluster(cluster.id)", "clientOf(cluster.id)"],
    [["one GET, of the Nodes"], ".get<unknown>(", ".read("],
    [["one GET, of the Nodes"], `"${PATH}"`, `"${PATH}/one"`],
    [["one GET, of the Nodes"], "(NODES_PATH,", "(`${NODES_PATH}/one`,"],
    [["one GET, of the Nodes"], "(NODES_PATH,", "(NODES_PATH + name,"],
  ])("break the rules %j with %s changed to %s", (rules, from, to) => {
    expect(SOUND).toContain(from);
    expect(brokenBy(SOUND.replace(from, to))).toEqual(rules);
  });

  it.each([
    'const list = await client.get("/api/v1/nodes");',
    "const list = await client.get(`/api/v1/nodes/${name}`);",
    "const { nodesApi } = Renderer.K8sApi;",
    "Renderer.K8sApi.nodesStore.loadAll();",
    "const store = Renderer.K8sApi.apiManager.getStore(Renderer.K8sApi.Node.apiBase);",
  ])("are found in another module by the line %s", (line) => {
    expect(codeOf(line)).toMatch(NODES);
  });

  it.each([
    'import { managementNodesRead } from "../reads/management-nodes-read";',
    'const { managementNodesRead } = await import("../reads/management-nodes-read");',
  ])("are found asked for by the line %s", (line) => {
    expect(codeOf(line)).toMatch(NODES_READ);
  });
});

describe("the read of another cluster and the visits to it (SPEC-0023, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);
  const codeAt = (name: string) => codeOf(modules.find((module) => module.name === name)?.source ?? "");

  it("asks in one module, for one object, by getResource of the host alone", () => {
    expect(getsOneResource(codeAt(OTHER_CLUSTER_MODULE))).toBe(true);
  });

  it("asks for the kinds of the list written here, and no other", () => {
    expect(ASKED_KINDS).toEqual(LISTED_KINDS);
  });

  it.each([
    ["const all = await Renderer.K8s.queryAllClusters(query);"],
    ["await Renderer.K8s.getResource(a, query); await Renderer.K8s.getResource(b, query);"],
    ["const { getResource } = Renderer.K8s;"],
    ["await Renderer.K8s.getResource(a, query); const other = Renderer.K8s;"],
    ["await fetch(address);"],
  ])("finds more than one GET of one object, or none, in %s", (line) => {
    expect(getsOneResource(line)).toBe(false);
  });

  it("connects no cluster in any module", () => {
    expect(modules.filter((module) => CONNECTS.test(codeOf(module.source))).map((module) => module.name)).toEqual([]);
  });

  it.each([
    ["await entity.connect();"],
    ["entity?.onRun?.(context);"],
    ["const go = entity.connect;"],
    ['entity["connect"]();'],
    ["const { connect } = entity; await connect();"],
    ["const { spec, onRun: run } = entity;"],
  ])("finds a cluster connected in %s", (line) => {
    expect(line).toMatch(CONNECTS);
  });

  it.each([
    ["observer.disconnect();"],
    ["if (isConnected(cluster)) return;"],
    ["const { connect, choices } = shown;"],
    ["show({ lines, connect: end });"],
    ["entry.status === connected;"],
  ])("finds none connected in %s", (line) => {
    expect(line).not.toMatch(CONNECTS);
  });

  it("sends between the frames and main the messages of the table written here, and no other", () => {
    expect(
      modules.flatMap((module) => messagesOf(codeOf(module.source)).map((message) => [module.name, ...message])),
    ).toEqual(expect.arrayContaining(LISTED_MESSAGES.map((message) => [...message])));
    expect(modules.flatMap((module) => messagesOf(codeOf(module.source)))).toHaveLength(LISTED_MESSAGES.length);
  });

  it.each([
    ["this.broadcast(ARRIVE_CHANNEL);", [["broadcast", "ARRIVE_CHANNEL"]]],
    ["this.broadcast(ARRIVE_CHANNEL, visit);", [["broadcast", "ARRIVE_CHANNEL, visit"]]],
    ["channel.invoke(TAKE_CHANNEL, cluster);", [["invoke", "TAKE_CHANNEL"]]],
    ["channel.invoke(channelOf(visit), visit);", [["invoke", "anything"]]],
    ["const send = channel.invoke;", [["invoke", "anything"]]],
  ])("reads the message of %s", (line, messages) => {
    expect(messagesOf(line)).toEqual(messages);
  });

  it("writes no log and stores nothing in what it adds", () => {
    expect(VISIT_MODULES.filter((name) => codeAt(name) === "")).toEqual([]);
    expect(VISIT_MODULES.filter((name) => KEEPS.test(codeAt(name)))).toEqual([]);
  });

  it("has in that list every module of the folders that are its own", () => {
    const own = [join("common", "visits", ""), join("renderer", "visits", "")];

    expect(
      modules
        .map((module) => module.name)
        .filter((name) => own.some((folder) => name.startsWith(folder)) && !VISIT_MODULES.includes(name)),
    ).toEqual([]);
  });

  it.each([
    ["console.log(visit);"],
    ["Main.Util.logger.info(visit.cluster);"],
    ['localStorage.setItem("visit", text);'],
    ["class Visits extends Common.Store.ExtensionStore<Kept> {}"],
    ['import { writeFile } from "node:fs/promises";'],
  ])("finds a log or a store in %s", (line) => {
    expect(line).toMatch(KEEPS);
  });
});

describe("the variables and the patches, read for their names alone (SPEC-0005, P20, and its note on their names)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it("are named by variable-names.ts and, for the form that creates, by variable-schemas.ts alone, and declared by no model (SPEC-0024, Safety)", () => {
    expect(
      modules.filter((module) => VARIABLE_FIELD.test(withoutPatchCount(module))).map((module) => module.name),
    ).toEqual([NAMES_MODULE, SCHEMAS_MODULE]);
  });

  it("are read there by the members of the closed list alone (SPEC-0012, P1)", () => {
    const source = modules.find((each) => each.name === NAMES_MODULE)?.source ?? "";

    expect(membersOf(source)).toEqual(expect.arrayContaining(["variables", "patches", "name"]));
    expect(strayMembersOf(source)).toEqual([]);
  });

  it("have in the list of the methods those alone that the module calls", () => {
    const called = membersOf(modules.find((each) => each.name === NAMES_MODULE)?.source ?? "");

    expect([...LANGUAGE_MEMBERS].filter((name) => !called.includes(name))).toEqual([]);
  });
});

describe("the schemas of the variables, read for the form that creates a Cluster (SPEC-0024, P13, Safety)", () => {
  const modules = modulesOf(SOURCES);
  const codeIn = (name: string) => codeOf(modules.find((module) => module.name === name)?.source ?? "");

  it("are read by the members of the closed list alone, each of which the module names", () => {
    const named = schemaMembersOf(codeIn(SCHEMAS_MODULE));

    expect(straySchemasOf(codeIn(SCHEMAS_MODULE))).toEqual([]);
    expect(
      [...SCHEMA_MEMBERS, ...SCHEMA_WORDS, ...SCHEMA_LANGUAGE].filter((member) => !named.includes(member)),
    ).toEqual([]);
  });

  it.each([
    ["const steps = definition.jsonPatches;", "jsonPatches"],
    ["const names = fieldsOf(topology.controlPlane)?.variables;", "controlPlane"],
    ["const { overrides } = part;", "overrides"],
    ["const list = fieldsOf(clusterClass.spec)?.patches;", "patches"],
    ["const other = schema.items;", "items"],
    ['const other = schema["x-kubernetes-int-or-string"];', "x-kubernetes-int-or-string"],
    ["const other = schema[keyword];", "[keyword]"],
    ["const all = Object.values(schema);", "values"],
  ])("are read by no other: %s", (line, member) => {
    expect(straySchemasOf(line)).toContain(member);
  });

  it("are written as YAML by one module of the views, which takes from the library the function that writes alone", () => {
    // Main reads the YAML of a kubeconfig in a module of its own (SPEC-0022), which `MAIN_PACKAGES` holds.
    const views = modules.filter(({ name }) => !name.startsWith(join("main", "")));

    expect(views.filter(({ source }) => namesYaml(codeOf(source))).map(({ name }) => name)).toEqual([YAML_MODULE]);
    expect(codeIn(YAML_MODULE).split(YAML_LINE)).toHaveLength(2);
    expect(namesYaml(codeIn(YAML_MODULE).replace(YAML_LINE, ""))).toBe(false);
  });

  it.each([
    ['import { load } from "js-yaml";'],
    ['import { dump, load } from "js-yaml";'],
    ['import * as yaml from "js-yaml";'],
    ["const { load } = await import('js-yaml');"],
    ['import { load } from "js-yaml/dist/js-yaml.mjs";'],
  ])("have no other way to that library: %s", (line) => {
    expect(namesYaml(codeOf(`${YAML_LINE}\n${line}`).replace(YAML_LINE, ""))).toBe(true);
  });

  it("leave no trace out of the form, with what is typed for them: no log, no storage, no parameter of an address", () => {
    expect(modules.map(({ name }) => name)).toEqual(expect.arrayContaining([...CREATION_MODULES]));
    expect(CREATION_MODULES.filter((name) => KEPT_OR_SHOWN.test(codeIn(name)))).toEqual([]);
  });

  it.each([
    ["console.log(input);"],
    ['localStorage.setItem("creation", text);'],
    ["window.sessionStorage.clear();"],
    ["const base = indexedDB.open(name);"],
    ["document.cookie = text;"],
    ["const kept = Renderer.Util.createStorage(key, input);"],
    ["const { region } = props.params;"],
    ["const region = Renderer.Navigation.createPageParam({ name });"],
    ["const query = new URLSearchParams({ region });"],
    ["Renderer.Navigation.navigate(`/creation?region=${region}`);"],
    ["extension.navigate(page, { region });"],
  ])("would leave one by %s", (line) => {
    expect(codeOf(line)).toMatch(KEPT_OR_SHOWN);
  });
});

describe("the settings of an object of the Cluster API Operator (SPEC-0016, P9)", () => {
  const modules = FOLDERS.flatMap(modulesOf);
  const code = codeOf(modules.find((each) => each.name === SETTINGS_MODULE)?.source ?? "");

  it("are read by the members of the closed list alone", () => {
    expect(membersOf(code)).toEqual(expect.arrayContaining([...SETTINGS_MEMBERS]));
    expect(straySettingsOf(code)).toEqual([]);
  });

  it("have in the lists of the words and of the methods those alone that the module names", () => {
    const named = membersOf(code);

    expect([...SETTINGS_WORDS, ...SETTINGS_LANGUAGE].filter((name) => !named.includes(name))).toEqual([]);
  });

  it("are read with no way to fetch taken from the object, and with no walk of a value but those of the gates", () => {
    expect(code).toContain("Object.entries(fieldsOf(gates) ?? {})");
    expect(code).toContain("gateLines(manager?.featureGates)");
    expect(code.match(/\bgateLines\(/g)).toHaveLength(2);
    expect(code).not.toMatch(FETCHED_FROM);
    expect(code).not.toMatch(VALUES_WALKED);
  });

  it("are read in a module that imports nothing of the renderer", () => {
    expect([...code.matchAll(/\b(?:from|import)\s*\(?\s*["'`]([^"'`]+)["'`]/g)].map((match) => match[1])).toEqual([
      "./objects",
      "./words",
      "./objects",
    ]);
  });

  it("are read by that module alone: no other of the providers reads the spec of an object of the operator but for its version", () => {
    const names = modules.map((module) => module.name);

    expect(OPERATOR_MODULES.filter((name) => !names.includes(name))).toEqual([]);
    expect(
      modules
        .filter((module) => OPERATOR_MODULES.includes(module.name) && readsOperatorSpec(module.source))
        .map((module) => module.name),
    ).toEqual([]);
  });
});

describe("the endpoint and the settings of an ExtensionConfig (SPEC-0015, P14)", () => {
  const modules = EXTENSION_FOLDERS.flatMap(modulesOf);

  it("are named by extension-config.ts alone, in the views and in the model", () => {
    const naming = modules
      .filter((module) => EXTENSION_FIELD.test(codeOf(withoutSettingsIcon(module))))
      .map((module) => module.name);

    expect(modules.map((module) => module.name)).toContain(join("common", "status", "freshness.ts"));
    expect(naming).toEqual([EXTENSION_MODULE]);
  });

  it("are read there with no walk of a value, no hidden part of a URL, no text of a whole one, no error and no log", () => {
    const module = modules.find((each) => each.name === EXTENSION_MODULE);

    expect(codeOf(module?.source ?? "href")).not.toMatch(HIDDEN_PART);
  });
});

describe("the annotation that kubectl apply writes, never shown (SPEC-0005, P20, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it("is named by annotations.ts alone", () => {
    expect(modules.map((module) => module.name)).toContain(ANNOTATIONS_MODULE);
    expect(
      modules
        .filter((module) => module.name !== ANNOTATIONS_MODULE && LAST_APPLIED.test(module.source))
        .map((module) => module.name),
    ).toEqual([]);
  });

  it("is read there for whether an object holds it, with Object.hasOwn, and never for its value", () => {
    const code = codeOf(modules.find((each) => each.name === ANNOTATIONS_MODULE)?.source ?? "");

    expect(code).toMatch(HOLDS_LAST_APPLIED);
    expect(code).not.toMatch(READS_LAST_APPLIED);
  });
});

// The managed fields of the host, asked for by one row, which leaves them out for an object that holds a kubeadm
// configuration: the names of the fields there can hold its values (SPEC-0011, P4). The component of the host that draws
// the metadata, these fields among them, is named by the module of that row alone, once where it takes it and once where
// it draws it. The name of the field stands as a text there alone too, in the list of the fields of that component and
// in the row, so that a `shown` that another module filled from a variable is found as one that is written out.
describe("the managed fields of the host, shown by one row alone (SPEC-0011, P4, Safety)", () => {
  const ROW_MODULE = join("renderer", "details", "cluster-details-v1beta2.tsx");
  const HOST_METADATA = /\bKubeObjectMeta\b/g;
  const SHOWN = /\bshown=\{[^}]*(?:managedFields|META_FIELDS)/g;
  const FIELD_AS_TEXT = /["'`]managedFields["'`]/g;
  const modules = FOLDERS.flatMap(modulesOf);
  // The module of each place where the code of the views has a pattern.
  const placesOf = (pattern: RegExp) =>
    modules.flatMap((module) => (codeOf(module.source).match(pattern) ?? []).map(() => module.name));

  it("are drawn by a component of the host that the module of that row alone names", () => {
    expect(placesOf(HOST_METADATA)).toEqual([ROW_MODULE, ROW_MODULE]);
    expect(placesOf(/<KubeObjectMeta\b/g)).toEqual([ROW_MODULE]);
  });

  it("are asked of the host once, by the module of that row", () => {
    expect(placesOf(SHOWN)).toEqual([ROW_MODULE]);
    expect(placesOf(FIELD_AS_TEXT)).toEqual([ROW_MODULE, ROW_MODULE]);
  });

  it.each([
    ["the component of the host", HOST_METADATA, "return <Renderer.Component.KubeObjectMeta object={object} />;"],
    ["the component of the host", HOST_METADATA, "const { KubeObjectMeta: Metadata } = Renderer.Component;"],
    ["the component of the host", HOST_METADATA, 'const Metadata = Renderer.Component["KubeObjectMeta"];'],
    ["a row that asks for them", SHOWN, '<HostMeta object={object} shown={["labels", "managedFields"]} />'],
    ["a row that asks for them", SHOWN, "<HostMeta object={object} shown={META_FIELDS} />"],
    ["the field as a text", FIELD_AS_TEXT, "const fields: MetaField[] = ['managedFields'];"],
  ])("finds %s in a planted line", (_what, pattern, line) => {
    expect(line.match(pattern)).toHaveLength(1);
  });

  it.each([
    ["const metadata: Renderer.K8sApi.KubeObjectMetadata = object.metadata;"],
    ['<HostMeta object={object} shown={["labels", "finalizers"]} />'],
    ["const entries = listOf(fieldsOf(object.metadata)?.managedFields);"],
  ])("finds nothing in a line that asks for none: %s", (line) => {
    for (const pattern of [HOST_METADATA, SHOWN, FIELD_AS_TEXT]) expect(line.match(pattern)).toBeNull();
  });
});

describe("the Secrets, never read but for the kubeconfig of a Cluster (SPEC-0028, SPEC-0022, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it("no module names the API of Secrets of the host, or requests the plural secrets, but the one read of main and the question about its permission", () => {
    expect(modules.filter((module) => SECRETS.test(module.source)).map((module) => module.name)).toEqual([
      SECRET_READ_MODULE,
      WRITES_MODULE,
    ]);
  });

  it("the frame has no address of theirs", () => {
    const code = codeOf(modules.find((module) => module.name === WRITES_MODULE)?.source ?? "/secrets");

    expect(code).not.toMatch(/\/secrets\b/);
  });
});

describe("the kubeconfig of a workload cluster (SPEC-0022, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);
  const planted = (name: string, line: string) =>
    modules.map((module) => (module.name === name ? { ...module, source: `${module.source}\n${line}` } : module));
  // A module that keeps every rule of the read, on which each of them is seen broken.
  const SOUND = [
    "const path = `/api/v1/namespaces/${namespace}/secrets/${name}`;",
    "const client = Main.K8sApi.KubeJsonApi.forCluster(management);",
    "return await client.get(path, {}, { headers, signal });",
  ].join("\n");

  it("is read in main by one GET of one address, and by nothing that writes", () => {
    expect(brokenReadRulesOf(modules.find((module) => module.name === SECRET_READ_MODULE)?.source ?? "")).toEqual([]);
    expect(brokenReadRulesOf(SOUND)).toEqual([]);
  });

  it.each([
    ["one call of get", "const list = await client.get(listOf(namespace));"],
    ["no other verb", "await client.patch(path, { data });"],
    ["no other verb", "await client.del(path);"],
    ["no other verb", 'await client.getResponse(path, {}, { method: "POST" });'],
    ["no other verb", 'await fetch("https://example.test");'],
    ["one client, that of a cluster of the catalog", "const other = Main.K8sApi.KubeJsonApi.forCluster(another);"],
    ["one client, that of a cluster of the catalog", "const other = Main.K8sApi.forRemoteCluster(config, KubeObject);"],
    ["one address of the Secrets", 'const all = "/api/v1/secrets";'],
  ])("breaks the rule %s of that read with the line %s", (rule, line) => {
    expect(brokenReadRulesOf(`${SOUND}\n${line}`)).toEqual([rule]);
  });

  it("is kept, logged and handed over by the modules of the list alone", () => {
    expect(misplacedIn(modules)).toEqual([]);
  });

  it.each([
    ["the files of Node", IPC_MODULE, 'import { writeFile } from "node:fs/promises";'],
    ["the files of Node", join("main", "index.ts"), 'const { writeFileSync } = require("fs");'],
    ["Electron", IPC_MODULE, 'import { clipboard } from "electron";'],
    ["a program", ENTRIES_MODULE, 'import { execFile } from "node:child_process";'],
    ["a broadcast", IPC_MODULE, "KubeconfigIpc.getInstance().broadcast(CHANNEL, outcome);"],
    ["a store of the host", ENTRIES_MODULE, "class Kept extends Common.Store.ExtensionStore<Model> {}"],
    ["a channel of the host", CATALOG_MENU_MODULE, "class Other extends Renderer.Ipc {}"],
    ["a call of main", CATALOG_MENU_MODULE, "await MainChannel.getInstance().invoke(CHANNEL, message);"],
    ["a call of main", WRITES_MODULE, "await MainChannel.getInstance().invoke(CHANNEL, request);"],
    ["the logger", IPC_MODULE, "Common.logger.debug(text);"],
    ["the logger", SECRET_READ_MODULE, "Common.logger.error(String(error));"],
    ["the console", SECRET_READ_MODULE, "console.log(answer);"],
    ["the console", join("common", "kubeconfig", "messages.ts"), "console.log(message);"],
  ])("finds %s in a line planted in %s", (what, name, line) => {
    const [first = "", ...more] = misplacedIn(planted(name, line));

    expect(first).toMatch(new RegExp(`^${what}: `));
    expect(first).toContain(name);
    expect(more).toEqual([]);
  });

  it("finds a write beside the removal of an entry and beside the words of the buttons, and either in any other module", () => {
    const removal = { name: IPC_MODULE, source: `return await ${ENTRY_REMOVAL};` };
    const words = { name: join("common", "views", "cluster-access.ts"), source: "label: ACCESS_WORDS.remove," };

    expect(writesIn(withoutNoWrites(words))).toEqual([]);
    expect(writesIn(withoutNoWrites({ ...words, name: CATALOG_MENU_MODULE }))).toEqual(["a method that writes"]);
    expect(writesIn(withoutNoWrites({ ...words, source: `${words.source} store.remove(object)` }))).toEqual([
      "a method that writes",
    ]);

    expect(writesIn(withoutNoWrites(removal))).toEqual([]);
    expect(writesIn(withoutNoWrites({ ...removal, name: ENTRIES_MODULE }))).toEqual(["a method that writes"]);
    for (const line of ["await entries.remove(request);", "await client.remove(object);"]) {
      expect(writesIn(withoutNoWrites({ ...removal, source: `${removal.source}\n${line}` }))).toEqual([
        "a method that writes",
      ]);
    }
  });

  it("finds the names that two modules of main have for something else in every other module, and the others in theirs", () => {
    for (const [name, field] of OTHER_MEANINGS) {
      const line = `const { ${field} } = config.spec;`;

      expect(namesSecretField({ name, source: line })).toBe(false);
      expect(namesSecretField({ name: SECRET_READ_MODULE, source: line })).toBe(true);
      expect(namesSecretField({ name, source: "const { joinConfiguration } = config.spec;" })).toBe(true);
    }
  });

  it("finds the settings of an ExtensionConfig beside the icon of the menu, and in any other module", () => {
    const item = { name: CATALOG_MENU_MODULE, source: `{ title, ${SETTINGS_ICON}, onClick }` };

    expect(withoutSettingsIcon(item)).not.toMatch(EXTENSION_FIELD);
    expect(withoutSettingsIcon({ ...item, name: WRITES_MODULE })).toMatch(EXTENSION_FIELD);
    expect(withoutSettingsIcon({ ...item, source: `${item.source} config.spec.settings` })).toMatch(EXTENSION_FIELD);
  });
});

describe("a tenant in a cluster of its own, whose Secret is never read (SPEC-0028, P14, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it("no module of the views reads or declares one of the four names under externalClusterReference", () => {
    expect(modules.filter((module) => ELSEWHERE_FIELD.test(module.source)).map((module) => module.name)).toEqual([]);
  });

  it("the field is named by tenant.ts alone, which reads whether its parent holds it, with Object.hasOwn, and never its value", () => {
    expect(modules.map((module) => module.name)).toContain(TENANT_MODULE);
    expect(
      modules
        .filter((module) => module.name !== TENANT_MODULE && ELSEWHERE.test(codeOf(module.source)))
        .map((module) => module.name),
    ).toEqual([]);

    const code = codeOf(modules.find((each) => each.name === TENANT_MODULE)?.source ?? "");

    expect(code).toMatch(HOLDS_ELSEWHERE);
    expect(code).not.toMatch(READS_ELSEWHERE);
  });
});

describe("the Deployments, read by the read of the providers alone (SPEC-0006, Safety)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it("are named, as a kind, a group or an API of the host, by providers-read.ts and the module of their model alone", () => {
    expect(modules.map((module) => module.name)).toEqual(expect.arrayContaining(DEPLOYMENT_MODULES));
    expect(
      modules
        .filter((module) => !DEPLOYMENT_MODULES.includes(module.name) && DEPLOYMENTS.test(codeOf(module.source)))
        .map((module) => module.name),
    ).toEqual([]);
  });

  it.each([
    ['const api = Renderer.K8sApi.apiManager.getApiByKind("Deployment", "apps/v1");'],
    ["const store = Renderer.K8sApi.deploymentStore;"],
    ["const { DeploymentApi } = Renderer.K8sApi;"],
    ["if (group === 'apps') return;"],
    ["const store = Renderer.K8sApi.apiManager.getStore(Renderer.K8sApi.Deployment.apiBase);"],
    ['import { ProviderDeployment } from "../api/context/context-models";'],
    ['import { providerDeploymentApi } from "../reads/providers-read";'],
  ])("finds a planted line: %s", (line) => {
    expect(DEPLOYMENTS.test(line)).toBe(true);
  });

  it.each([
    ["const deployments = index.deploymentsByCluster;"],
    ["class MachineDeploymentStore extends Renderer.K8sApi.KubeObjectStore {}"],
    ['const words = "Deployments of the providers";'],
    ["class ProviderDeploymentStore extends Renderer.K8sApi.KubeObjectStore {}"],
    ["const deployments = Renderer.K8sApi.MachineDeployment;"],
  ])("finds no word of the views: %s", (line) => {
    expect(DEPLOYMENTS.test(line)).toBe(false);
  });
});

describe("the Events of Kubernetes, read by one read and told by one model (SPEC-0017, Safety, P4)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it("have their API, their store and their model of the host named by events-read.ts alone", () => {
    expect(modules.filter((module) => EVENTS.test(codeOf(module.source))).map((module) => module.name)).toEqual([
      EVENTS_READ_MODULE,
    ]);
  });

  it("say what they hold in the model of the section alone, which gives a message through shownMessage", () => {
    expect(
      modules
        .filter((module) => INVOLVED_OBJECT.test(codeOf(module.source)))
        .map((module) => module.name)
        .toSorted(),
    ).toEqual([EVENTS_MODEL_MODULE, EVENTS_READ_MODULE]);
    expect(codeOf(modules.find((module) => module.name === EVENTS_MODEL_MODULE)?.source ?? "")).toMatch(SHOWN_MESSAGE);
  });

  // The two reasons under which the control plane writes the refusal of its own kubeadm configuration, with an entry of
  // its files or of its users in it (SPEC-0017, E10; R3.36). The words of this one are made up.
  it.each(["FailedInitialization", "FailedScaleUp"])(
    "give a view nothing of the message of %s, in any field of a row",
    (reason) => {
      const event = {
        apiVersion: "v1",
        kind: "Event",
        metadata: { name: "e", namespace: "n", uid: "of-the-event" },
        involvedObject: { kind: "KubeadmControlPlane", name: "cp", uid: "u" },
        reason,
        message: 'spec.users[0]: Invalid value: {"name":"planted"}: planted',
      } as unknown as KubeObjectData;
      const rows = eventRowsOf([event], "u");

      expect(rows.map((row) => row.reason)).toEqual([reason]);
      expect(JSON.stringify(rows)).not.toContain("planted");
    },
  );

  it.each([
    ["const { eventApi } = Renderer.K8sApi;"],
    ["const events = Renderer.K8sApi.eventStore.items;"],
    ["const api = new Renderer.K8sApi.KubeEventApi({ autoRegister: false });"],
    ["const store = Renderer.K8sApi.apiManager.getStore(Renderer.K8sApi.KubeEvent.apiBase);"],
    ["const { KubeEvent } = Renderer.K8sApi;"],
    ["type Data = Renderer.K8sApi.KubeEventData;"],
    ["class OwnStore extends Renderer.K8sApi.EventStore {}"],
    ["class OwnStore extends Renderer.K8sApi.KubeEventStore {}"],
    ['const api = Renderer.K8sApi.apiManager.getApiByKind("Event", "v1");'],
    ['const api = Renderer.K8sApi.apiManager.getApi("/api/v1/events");'],
    ["const address = `/api/v1/namespaces/${namespace}/events`;"],
    ['const group = "events.k8s.io";'],
  ])("finds a planted line: %s", (line) => {
    expect(EVENTS.test(line)).toBe(true);
  });

  it.each([
    ["<ObjectEvents object={view.cluster}>"],
    ["export const EventsSection = observer(({ object, read }: EventsSectionProps) => {"],
    ["const rows = eventRowsOf(read.events, read.uid);"],
    ['const store = eventsStoreOf({ fieldSelector: "type=Warning", onWatchRefused });'],
    ["#dispatch(event: ReadEvent): void {"],
    ["const onKeyDown = (event: KeyboardEvent<HTMLElement>) => event.stopPropagation();"],
    ["const onClick = (event: MouseEvent) => event.preventDefault();"],
    ['title: "Events",'],
    ["const read = new ObjectEventsRead({ uid, namespace });"],
  ])("finds no name of the section, of its read or of an event of the page: %s", (line) => {
    expect(EVENTS.test(line)).toBe(false);
  });
});

describe("the KubeadmConfigs, listed by the tree alone (SPEC-0008, Safety; decided by the maintainer on 2026-12-08)", () => {
  const modules = FOLDERS.flatMap(modulesOf);

  it.each(
    MACHINE_READS.map((part) => [`${part.module}${part.from === undefined ? "" : `, ${part.from.trim()}`}`, part]),
  )("are named for a list nowhere in the page of the Machines or the read of one Machine: %s", (_name, part) => {
    const code = partOf(modules, part as ModulePart);

    expect(code).toBeDefined();
    expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
    expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
    if ((part as ModulePart).references) expect(code).toMatch(OBJECT_REFERENCES);
  });

  it.each(
    MACHINE_POOL_READS.map((part) => [`${part.module}${part.from === undefined ? "" : `, ${part.from.trim()}`}`, part]),
  )(
    "are named for a list nowhere in the page of the MachinePools, in the details of a pool or in the read of one (SPEC-0010, P11): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      if ((part as ModulePart).references) expect(code).toMatch(POOL_OBJECT_REFERENCES);
    },
  );

  it.each(
    [["MachineDeployments", MACHINE_DEPLOYMENT_READS] as const, ["MachineSets", MACHINE_SET_READS] as const].flatMap(
      ([noun, parts]) =>
        parts.map((part) => [noun, `${part.module}${part.from === undefined ? "" : `, ${part.from.trim()}`}`, part]),
    ),
  )(
    "are named for a list, as their templates, nowhere in the page of the %s, in its details or in what they read (SPEC-0009, P12, P13): %s",
    (_noun, _name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_TEMPLATE_LIST);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      if ((part as ModulePart).references) expect(code).toMatch(PROVIDER_TEMPLATE_REFERENCES);
    },
  );

  it.each(
    CLUSTER_CLASS_READS.map((part) => [
      `${part.module}${part.from === undefined ? "" : `, ${part.from.trim()}`}`,
      part,
    ]),
  )(
    "are named for a list, as their templates and those of the KubeadmControlPlanes, nowhere in the page of the ClusterClasses (SPEC-0012, P8): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CLASS_TEMPLATE_LIST);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
    },
  );

  it.each([
    ['import { KubeadmControlPlaneTemplate } from "../api/context/context-models";'],
    ["const store = new KubeadmControlPlaneTemplateStore(api);"],
    ["  kubeadmControlPlaneTemplates: controlPlanes,"],
    ['const plural = "kubeadmcontrolplanetemplates";'],
    ['definitions.request("kubeadmcontrolplanetemplates.controlplane.cluster.x-k8s.io");'],
    ["const store = storeOfModel(KubeadmConfigTemplate);"],
    ["const templates = kinds.kubeadmConfigTemplates;"],
    ['const plural = "kubeadmconfigtemplates";'],
    ["const store = storeOfModel(KubeadmConfig);"],
  ])("finds a planted line that names a template of the kubeadm providers for a list (SPEC-0012, P8): %s", (line) => {
    expect(KUBEADM_CLASS_TEMPLATE_LIST.test(line)).toBe(true);
  });

  it.each([
    ["const store = storeOfModel(KubeadmControlPlane);"],
    ["  kubeadmControlPlanes: controlPlanes,"],
    ["const template = classTemplateOf(spec?.controlPlane);"],
    ['const clusters = contextClustersKind("class-clusters");'],
  ])("finds no other line of the views (SPEC-0012, P8): %s", (line) => {
    expect(KUBEADM_CLASS_TEMPLATE_LIST.test(line)).toBe(false);
  });

  it("leave their template out of the references by which the page of the MachineDeployments finds what one names, which the tree keeps (SPEC-0009, P12)", () => {
    const deployment = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "MachineDeployment",
      metadata: { name: "d", namespace: "n" },
      spec: {
        clusterName: "c",
        template: {
          spec: {
            bootstrap: {
              configRef: { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfigTemplate", name: "d" },
            },
            infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachineTemplate", name: "d" },
          },
        },
      },
    };
    const kinds = (references: readonly { reference: { apiGroup: string; kind: string } }[]) =>
      references.map(({ reference }) => `${reference.apiGroup}/${reference.kind}`);

    expect(kinds(providerTemplateReferencesOf(deployment))).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate",
    ]);
    expect(kinds(templateReferencesOf(deployment))).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachineTemplate",
      "bootstrap.cluster.x-k8s.io/KubeadmConfigTemplate",
    ]);
  });

  it.each(
    CONTROL_PLANE_READS.map((part) => [
      `${part.module}${part.from === undefined ? "" : `, ${part.from.trim()}`}`,
      part,
    ]),
  )("are named for a list nowhere in the page of the control planes (SPEC-0011, P13): %s", (_name, part) => {
    const code = partOf(modules, part as ModulePart);

    expect(code).toBeDefined();
    expect(code).not.toMatch(KUBEADM_TEMPLATE_LIST);
    expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
    expect(code).not.toMatch(EVERY_POOL_REFERENCE);
  });

  it.each(
    IP_ADDRESS_READS.map((part) => [
      part.from === undefined ? part.module : `${part.module}, ${part.from.replace(/^export |\($/g, "")}`,
      part,
    ]),
  )(
    "are named for a list nowhere in the page of the IP addresses, and neither are the Secrets and the MachineHealthChecks (SPEC-0015, Safety): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      expect(code).not.toMatch(UNREAD_BY_IP_ADDRESSES);
    },
  );

  it.each(
    EXTENSION_READS.map((part) => [
      part.from === undefined ? part.module : `${part.module}, ${part.from.replace(/^export |\($/g, "")}`,
      part,
    ]),
  )(
    "are named for a list nowhere in the page of the runtime extensions, and neither are the Secrets, the Services and the kinds that an extension is called for (SPEC-0015, Safety, P14): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      expect(code).not.toMatch(UNREAD_BY_EXTENSIONS);
    },
  );

  it.each([
    "storeOfModel(MachineSet)",
    "Renderer.K8sApi.secretsStore",
    "Renderer.K8sApi.serviceStore",
    "Renderer.K8sApi.ServiceApi",
    'store("secrets")',
    "new Renderer.K8sApi.KubeObjectStore(configMapApi)",
  ])("sees a read that the page of the runtime extensions never makes: %s", (line) =>
    expect(UNREAD_BY_EXTENSIONS.test(line)).toBe(true),
  );

  it.each(["storeOfModel(MachineHealthCheck)", 'store("secrets")', "Renderer.K8sApi.Secret"])(
    "sees a read that the page of the IP addresses never makes: %s",
    (line) => expect(UNREAD_BY_IP_ADDRESSES.test(line)).toBe(true),
  );

  it.each(
    HEALTH_CHECK_READS.map((part) => [
      part.from === undefined ? part.module : `${part.module}, ${part.from.replace(/^export |\($/g, "")}`,
      part,
    ]),
  )(
    "are named for a list nowhere in the page of the health checks and in the details of one, and neither are the Secrets, the Nodes, the Pods and the template of a remediation (SPEC-0013, P13): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      expect(code).not.toMatch(UNREAD_BY_HEALTH_CHECKS);
    },
  );

  it.each([
    "Renderer.K8sApi.Secret",
    'store("nodes")',
    "Renderer.K8sApi.podsApi, Pod",
    "check.spec.remediation?.templateRef",
  ])("sees a read that the page of the health checks never makes: %s", (line) =>
    expect(UNREAD_BY_HEALTH_CHECKS.test(line)).toBe(true),
  );

  it.each(HEALTH_CHECK_DATA.map((part) => [part.module, part]))(
    "are read nowhere by the functions of the details of a health check, which import nothing that reads and name no Secret and no Pod (SPEC-0013, P13): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      expect(code).not.toMatch(READS_BY_IMPORT);
      expect(code).not.toMatch(UNREAD_BY_HEALTH_CHECK_DATA);
    },
  );

  it.each([
    'import { Renderer } from "@freelensapp/extensions";',
    'import { MachineStore } from "../../renderer/api/machine/machine-v1beta2";',
    'const { Renderer } = await import("@freelensapp/extensions");',
    'fetch("/api/v1/nodes")',
  ])("sees an import and a request that the functions of the details of a health check never make: %s", (line) =>
    expect(READS_BY_IMPORT.test(line)).toBe(true),
  );

  it.each(["Renderer.K8sApi.Secret", "podsApi, Pod", 'store("nodes")'])(
    "sees a kind that the functions of the details of a health check never name: %s",
    (line) => expect(UNREAD_BY_HEALTH_CHECK_DATA.test(line)).toBe(true),
  );

  it.each(
    [...DRAIN_RULE_READS, ...DRAIN_RULE_DATA].map((part) => [
      part.from === undefined ? part.module : `${part.module}, ${part.from.replace(/^export |\($/g, "")}`,
      part,
    ]),
  )(
    "are named for a list nowhere in the page of the drain rules and in the details of one, and neither are the Secrets, the Nodes, the Pods and a template (SPEC-0013, P13): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      expect(code).not.toMatch(UNREAD_BY_DRAIN_RULES);
      // What gives the rows and the details their data reads nothing.
      if (DRAIN_RULE_DATA.includes(part as ModulePart)) expect(code).not.toMatch(READS_BY_IMPORT);
    },
  );

  it.each([
    "Renderer.K8sApi.Secret",
    "storeOfModel(Node)",
    "Renderer.K8sApi.podsApi",
    "storeOfModel(Pod)",
    'store("pods")',
    "spec.templateRef",
  ])("sees a read that the views of the drain rules never make: %s", (line) =>
    expect(UNREAD_BY_DRAIN_RULES.test(line)).toBe(true),
  );

  it.each(
    CLUSTER_RESOURCE_SET_READS.map((part) => [
      part.from === undefined ? part.module : `${part.module}, ${part.from.replace(/^export |\($/g, "")}`,
      part,
    ]),
  )(
    "are named for a list nowhere in the page of the ClusterResourceSets, and neither are the Secrets, the ConfigMaps and the hash of a binding (SPEC-0014, Safety): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
      expect(code).not.toMatch(UNREAD_BY_CLUSTER_RESOURCE_SETS);
    },
  );

  it.each([
    "storeOfModel(MachineHealthCheck)",
    'store("secrets")',
    'store("configmaps")',
    "Renderer.K8sApi.Secret",
    "Renderer.K8sApi.configMapApi",
    "Renderer.K8sApi.secretsStore",
    'getApiByKind("Secret", "v1")',
    "new ConfigMapStore(api)",
    'getApi("/api/v1/configmaps")',
    "resource.hash",
    'resource["hash"]',
    "const { hash, name } = resource",
  ])("sees a read that the page of the ClusterResourceSets never makes: %s", (line) =>
    expect(UNREAD_BY_CLUSTER_RESOURCE_SETS.test(line)).toBe(true),
  );

  it.each(["kind: ResourceKind;", 'fields.kind === "ConfigMap"', "`${kind} ${name}`"])(
    "takes the kind of a resource, a word of the spec of a ClusterResourceSet, for no read: %s",
    (line) => expect(UNREAD_BY_CLUSTER_RESOURCE_SETS.test(line)).toBe(false),
  );

  it.each(PROVIDERS_READS.map((part) => [part.module, part]))(
    "are named for a list nowhere in the page of the providers (SPEC-0016, The reads): %s",
    (_name, part) => {
      const code = partOf(modules, part as ModulePart);

      expect(code).toBeDefined();
      expect(code).not.toMatch(KUBEADM_CONFIG_LIST);
      expect(code).not.toMatch(EVERY_MACHINE_REFERENCE);
      expect(code).not.toMatch(EVERY_POOL_REFERENCE);
    },
  );

  it("are left out of the references by which those reads find what a MachinePool names, which the tree keeps (SPEC-0010, P11)", () => {
    const pool = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "MachinePool",
      metadata: { name: "p", namespace: "n" },
      spec: {
        clusterName: "c",
        template: {
          spec: {
            bootstrap: { configRef: { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig", name: "p" } },
            infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachinePool", name: "p" },
          },
        },
      },
    };
    const kinds = (references: readonly { reference: { apiGroup: string; kind: string } }[]) =>
      references.map(({ reference }) => `${reference.apiGroup}/${reference.kind}`);
    // A pool whose bootstrap config is of another provider: kept, as every reference but a KubeadmConfig.
    const ofAnotherProvider = structuredClone(pool);

    ofAnotherProvider.spec.template.spec.bootstrap.configRef = {
      apiGroup: "bootstrap.dev.example",
      kind: "DevConfig",
      name: "p",
    };
    expect(kinds(machinePoolObjectReferencesOf(pool))).toEqual(["infrastructure.cluster.x-k8s.io/DevMachinePool"]);
    expect(kinds(machinePoolObjectReferencesOf(ofAnotherProvider))).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachinePool",
      "bootstrap.dev.example/DevConfig",
    ]);
    expect(kinds(templateReferencesOf(pool))).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachinePool",
      "bootstrap.cluster.x-k8s.io/KubeadmConfig",
    ]);
  });

  it("are left out of the references by which those reads find what a Machine names, which the tree keeps", () => {
    const machine = {
      apiVersion: "cluster.x-k8s.io/v1beta2",
      kind: "Machine",
      metadata: { name: "m", namespace: "n" },
      spec: {
        clusterName: "c",
        bootstrap: { configRef: { apiGroup: "bootstrap.cluster.x-k8s.io", kind: "KubeadmConfig", name: "m" } },
        infrastructureRef: { apiGroup: "infrastructure.cluster.x-k8s.io", kind: "DevMachine", name: "m" },
      },
    };
    const kinds = (references: readonly { reference: { apiGroup: string; kind: string } }[]) =>
      references.map(({ reference }) => `${reference.apiGroup}/${reference.kind}`);
    // A Machine whose bootstrap object is of another provider: kept, as every reference but a KubeadmConfig.
    const ofAnotherProvider = {
      ...machine,
      spec: {
        ...machine.spec,
        bootstrap: { configRef: { apiGroup: "bootstrap.dev.example", kind: "DevConfig", name: "m" } },
      },
    };

    expect(kinds(machineObjectReferencesOf(machine))).toEqual(["infrastructure.cluster.x-k8s.io/DevMachine"]);
    expect(kinds(machineObjectReferencesOf(ofAnotherProvider))).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachine",
      "bootstrap.dev.example/DevConfig",
    ]);
    expect(kinds(machineReferencesOf(machine))).toEqual([
      "infrastructure.cluster.x-k8s.io/DevMachine",
      "bootstrap.cluster.x-k8s.io/KubeadmConfig",
    ]);
    // A bootstrap object of another provider, and a kind of that name in another group, are read as before.
    expect(isKubeadmConfig("bootstrap.cluster.x-k8s.io", "KubeadmConfig")).toBe(true);
    expect(isKubeadmConfig("bootstrap.dev.example", "KubeadmConfig")).toBe(false);
    expect(isKubeadmConfig("bootstrap.cluster.x-k8s.io", "KubeadmConfigTemplate")).toBe(false);
  });
});

describe("the KubeadmControlPlaneTemplates, one read by its name while its details are open (SPEC-0011, P15, Safety; decided by the maintainer on 2026-12-08)", () => {
  const modules = FOLDERS.flatMap(modulesOf);
  const naming = (pattern: RegExp) =>
    modules.filter((module) => codeOf(module.source).search(pattern) !== -1).map((module) => module.name);

  it("have no store and no API of their own, and no place among the kinds of a view, in any module", () => {
    expect(naming(TEMPLATE_STORE)).toEqual([]);
  });

  it("have their plural in the texts of the model and of the words alone, once for each use", () => {
    const uses = modules.flatMap((module) => {
      const found = codeOf(module.source).match(TEMPLATE_PLURAL) ?? [];

      return found.length === 0 ? [] : [[module.name, found.length]];
    });

    // The base of the API and the plural of the definition; the permission that a refused read names.
    expect(new Map(uses as [string, number][])).toEqual(
      new Map([
        [TEMPLATE_MODEL_MODULE, 2],
        [WORDS_MODULE, 1],
      ]),
    );
  });

  it("have their model imported, and their API asked of the host, by the module of the read alone", () => {
    expect(naming(TEMPLATE_CLASS)).toEqual([TEMPLATE_READ_MODULE]);
    expect(naming(TEMPLATE_API)).toEqual([TEMPLATE_READ_MODULE]);
  });

  it("are read there with one get of the API, and with nothing that lists, watches or keeps them", () => {
    const code = codeOf(modules.find((module) => module.name === TEMPLATE_READ_MODULE)?.source ?? "");

    expect(getsIn(code).toSorted()).toEqual(["api", "this.#state"]);
    expect(code).not.toMatch(TEMPLATE_MORE_THAN_A_GET);
  });

  it.each([
    ["const store = new KubeadmControlPlaneTemplateStore(api);"],
    ["const api = new KubeadmControlPlaneTemplateApi({ objectConstructor });"],
    ["  kubeadmControlPlaneTemplates: storeOfModel(model),"],
  ])("finds a planted line that builds a store or an API of the kind: %s", (line) => {
    expect(line).toMatch(TEMPLATE_STORE);
  });

  it.each([
    ['const plural = "kubeadmcontrolplanetemplates";'],
    ['definitions.request("kubeadmcontrolplanetemplates.controlplane.cluster.x-k8s.io");'],
    ["await client.get(`/apis/controlplane.cluster.x-k8s.io/v1beta2/kubeadmcontrolplanetemplates`);"],
  ])("finds a planted line that names the plural of the kind: %s", (line) => {
    expect(line.search(TEMPLATE_PLURAL)).not.toBe(-1);
  });

  it.each([
    ['import { KubeadmControlPlaneTemplate } from "../api/x/kubeadm-control-plane-template-v1beta2";'],
    ['import type { KubeadmControlPlaneTemplate } from "../api/x/kubeadm-control-plane-template-v1beta2";'],
    ['import {\n  Other,\n  type KubeadmControlPlaneTemplate,\n} from "../api/x/models";'],
    ['export { KubeadmControlPlaneTemplate as Template } from "./kubeadm-control-plane-template-v1beta2";'],
    ['import * as model from "../api/x/kubeadm-control-plane-template-v1beta2";'],
    ['const model = await import("../api/x/kubeadm-control-plane-template-v1beta2");'],
  ])("finds a planted line that takes the class of the model: %s", (line) => {
    expect(line).toMatch(TEMPLATE_CLASS);
  });

  it.each([
    ['import type { KubeadmControlPlaneTemplateSpec } from "../api/x/kubeadm-control-plane-template-v1beta2";'],
    ['import { KubeadmControlPlane } from "../api/x/kubeadm-control-plane-v1beta2";'],
    ['import { CONTROL_PLANE_TEMPLATE } from "../../common/views/references";'],
  ])("finds no class of the model in %s", (line) => {
    expect(line).not.toMatch(TEMPLATE_CLASS);
  });

  it.each([
    ['const api = apiManager.getApiByKind("KubeadmControlPlaneTemplate", version);'],
    ["const api = apiManager.getApi((each) => each.kind === CONTROL_PLANE_TEMPLATE.kind);"],
  ])("finds a planted line that asks the host for the API of the kind: %s", (line) => {
    expect(line).toMatch(TEMPLATE_API);
  });

  it.each([
    ["const all = await api.list({ namespace });"],
    ["const stop = api.watch({ namespace });"],
    ['await (api as unknown as Record<string, () => Promise<unknown>>)["list"]();'],
    ["const { list } = api as unknown as { list: () => Promise<unknown> };"],
    ["const stop = store.subscribe();"],
    ["void store.loadAll({ namespaces });"],
    ["await store.load({ name, namespace });"],
    ["const store = apiManager.getStore(api);"],
    ["const store = storeOfModel(KubeadmControlPlaneTemplate);"],
    ["const api = new Renderer.K8sApi.KubeApi({ objectConstructor });"],
    ["const store = new Renderer.K8sApi.KubeObjectStore(api);"],
    ["setInterval(() => void this.#read(), 1000);"],
  ])("finds a planted line that does more in the read than its one get: %s", (line) => {
    expect(line).toMatch(TEMPLATE_MORE_THAN_A_GET);
  });

  it("tells a get of the API from that of the observable, and counts each, one taken out of its object among them", () => {
    expect(getsIn("return this.#state.get();")).toEqual(["this.#state"]);
    expect(getsIn("await api?.get({ name }); await api.get({ name });")).toEqual(["api", "api"]);
    expect(getsIn("await this.#host.findApi()?.get({ name });")).toHaveLength(1);
    expect(getsIn("const { get } = api; await get({ name });")).toEqual([""]);
    expect(getsIn("get state() { return this.target(); }")).toEqual([]);
  });
});

describe("the patterns of the check, each on a line written for it", () => {
  it.each([
    ['kubeadmConfigs: { ...CONTEXT_KINDS.kubeadmConfigs, feeds: "machine-objects" },'],
    ['const configs = modelKind(KubeadmConfig, "KubeadmConfigs", "machine-objects");'],
    ["const store = new KubeadmConfigStore(api);"],
    ['const api = apiManager.getApiByKind("KubeadmConfig", "bootstrap.cluster.x-k8s.io/v1beta2");'],
    ['const kind = descriptorOf(store, kind, noun, feeds, group, "kubeadmconfigs");'],
    ['const definition = await crdApi.get({ name: "kubeadmconfigs.bootstrap.cluster.x-k8s.io" });'],
  ])("finds a KubeadmConfig kind for a list in %s", (line) => {
    expect(KUBEADM_CONFIG_LIST.test(line)).toBe(true);
  });

  it.each([
    ["kubeadmConfigTemplates: { model: KubeadmConfigTemplate, Store: KubeadmConfigTemplateStore },"],
    ['kubeadmControlPlanes: { ...CONTEXT_KINDS.kubeadmControlPlanes, feeds: "machine-control-planes" },'],
    ["if (isKubeadmConfig(group, kind)) return nodeReferenceView(row, cluster, reference);"],
  ])("finds none in %s", (line) => {
    expect(KUBEADM_CONFIG_LIST.test(line)).toBe(false);
  });

  it.each([
    ['const templates = modelKind(KubeadmConfigTemplate, "KubeadmConfigTemplates", "deployment-templates");'],
    ['kubeadmConfigTemplates: { ...CONTEXT_KINDS.kubeadmConfigTemplates, feeds: "deployment-templates" },'],
    ["const store = new KubeadmConfigTemplateStore(api);"],
    ['const api = apiManager.getApiByKind("KubeadmConfigTemplate", "bootstrap.cluster.x-k8s.io/v1beta2");'],
    ['const kind = descriptorOf(store, kind, noun, feeds, group, "kubeadmconfigtemplates");'],
    ['const definition = await crdApi.get({ name: "kubeadmconfigtemplates.bootstrap.cluster.x-k8s.io" });'],
    ['const configs = modelKind(KubeadmConfig, "KubeadmConfigs", "deployment-templates");'],
  ])("finds a KubeadmConfigTemplate kind, or a KubeadmConfig kind, for a list in %s", (line) => {
    expect(KUBEADM_TEMPLATE_LIST.test(line)).toBe(true);
  });

  it.each([
    ['const templates = providerKinds([...references.values()], definitions, "deployment-templates");'],
    ['kubeadmControlPlanes: { ...CONTEXT_KINDS.kubeadmControlPlanes, feeds: "machine-control-planes" },'],
    ["const isTemplate = isKubeadmConfigTemplate(group, kind);"],
  ])("finds neither of the two in %s", (line) => {
    expect(KUBEADM_TEMPLATE_LIST.test(line)).toBe(false);
  });

  it("tells the references of a Machine that leave the KubeadmConfig out from those that do not", () => {
    expect(EVERY_MACHINE_REFERENCE.test("for (const { reference } of machineReferencesOf(machine)) {")).toBe(true);
    expect(EVERY_MACHINE_REFERENCE.test("for (const { reference } of machineObjectReferencesOf(machine)) {")).toBe(
      false,
    );
    expect(OBJECT_REFERENCES.test("for (const { reference } of machineObjectReferencesOf(machine)) {")).toBe(true);
    // The references that the tree follows name the KubeadmConfig of a Machine too.
    expect(EVERY_MACHINE_REFERENCE.test("for (const { reference } of followedReferencesOf(machine)) {")).toBe(true);
    // Those of a pool, the same way (SPEC-0010, P11).
    expect(EVERY_POOL_REFERENCE.test("for (const { reference } of templateReferencesOf(pool)) {")).toBe(true);
    expect(EVERY_POOL_REFERENCE.test("for (const { reference } of followedReferencesOf(pool)) {")).toBe(true);
    expect(EVERY_POOL_REFERENCE.test("for (const { reference } of machinePoolObjectReferencesOf(pool)) {")).toBe(false);
    expect(POOL_OBJECT_REFERENCES.test("for (const { reference } of machinePoolObjectReferencesOf(pool)) {")).toBe(
      true,
    );
    // Those of a MachineDeployment, the same way (SPEC-0009, P12).
    expect(EVERY_POOL_REFERENCE.test("for (const { reference } of providerTemplateReferencesOf(deployment)) {")).toBe(
      false,
    );
    expect(
      PROVIDER_TEMPLATE_REFERENCES.test("for (const { reference } of providerTemplateReferencesOf(deployment)) {"),
    ).toBe(true);
    expect(PROVIDER_TEMPLATE_REFERENCES.test("for (const { reference } of templateReferencesOf(deployment)) {")).toBe(
      false,
    );
  });

  it.each([
    ["const secrets = Renderer.K8sApi.secretsApi;"],
    ["const store = apiManager.getStore(secretsApi);"],
    ["const { secretsApi } = Renderer.K8sApi;"],
    ["const secrets = Renderer.K8sApi.secretsStore.items;"],
    ["const url = `/api/v1/namespaces/${namespace}/secrets/${name}`;"],
    ['const api = apiManager.getApi((each) => each.apiBase.endsWith("/secrets"));'],
    ['const resource = "secrets";'],
    ["const list = await request(`/api/v1/secrets`);"],
    ["const store = Renderer.K8sApi.apiManager.getStore(Renderer.K8sApi.Secret.apiBase);"],
    ["const api = new Renderer.K8sApi.SecretApi({ objectConstructor });"],
    ["const { Secret } = Renderer.K8sApi;"],
    ["const { SecretApi: Api, apiManager } = Renderer.K8sApi;"],
    ["const store = apiManager.getStore(Secret.apiBase);"],
    ["const api = new SecretApi({ objectConstructor });"],
    ['const api = Renderer.K8sApi.apiManager.getApiByKind("Secret", "v1");'],
    ["const api = apiManager.getApi((each) => each.kind === 'Secret');"],
    ["const { LinkToSecret } = Renderer.Component;"],
  ])("finds the API of Secrets, or a request of the plural secrets, in %s", (line) => {
    expect(SECRETS.test(line)).toBe(true);
  });

  it.each([
    ["// The views never read their Secrets, nor the Secret that the field names."],
    ["const kubeconfigSecrets = 0;"],
    ['const words = "never their Secrets";'],
    ["// What is no node (P8): the tree reads no Secret, ConfigMap, MachineDrainRule, Node, remediation request,"],
    ['return [v1beta1 ? "status.ready" : "status.initialization.dataSecretCreated"];'],
  ])("finds none in %s", (line) => {
    expect(SECRETS.test(line)).toBe(false);
  });

  it.each([
    ["const name = reference.kubeconfigSecretName;"],
    ["const key = deployment.externalClusterReference?.kubeconfigSecretKey;"],
    ['const namespace = reference["kubeconfigSecretNamespace"];'],
    ["interface ExternalClusterReference { deploymentNamespace?: string }"],
    ["const { kubeconfigSecretName } = reference;"],
    ["const { deploymentNamespace: namespace } = reference;"],
    ['const name = textOf(fieldsOf(reference)?.["kubeconfigSecretName"]);'],
    ['const FIELD = "kubeconfigSecretKey";'],
  ])("finds a read or a declaration of a name under externalClusterReference in %s", (line) => {
    expect(ELSEWHERE_FIELD.test(line)).toBe(true);
  });

  it.each([
    ["const reference = deployment.externalClusterReference;"],
    ["const reference = deployment?.externalClusterReference;"],
    ["const reference = deployment[ELSEWHERE];"],
    ['const reference = deployment["externalClusterReference"];'],
    ["const { externalClusterReference } = deployment;"],
    ["const { [ELSEWHERE]: reference } = deployment;"],
    ["const { externalClusterReference: reference } = deployment;"],
    ["const reference = new Map(Object.entries(deployment)).get(ELSEWHERE);"],
    ["for (const value of Object.values(deployment)) read(value);"],
  ])("finds a read of the value of externalClusterReference in %s", (line) => {
    expect(codeOf(line)).toMatch(READS_ELSEWHERE);
  });

  it.each([
    ["return deployment !== undefined && Object.hasOwn(deployment, ELSEWHERE);"],
    ['const ELSEWHERE = "externalClusterReference";'],
  ])("finds no read of its value in %s", (line) => {
    expect(codeOf(line)).not.toMatch(READS_ELSEWHERE);
  });

  it("finds the name of the field, and whether its parent holds it", () => {
    expect(ELSEWHERE.test('const ELSEWHERE = "externalClusterReference";')).toBe(true);
    expect("return deployment !== undefined && Object.hasOwn(deployment, ELSEWHERE);").toMatch(HOLDS_ELSEWHERE);
  });

  it.each([
    ["store.remove(cluster);"],
    ["void store.removeItems(selected);"],
    ["await api.delete({ name, namespace });"],
    ["await store.patch(cluster, { metadata: { labels } }, 'merge');"],
    ["await Renderer.K8sApi.crdApi.update({ name }, data);"],
    ["await client.post(url, { data });"],
    ["await client.del(path, { data: options });"],
    ["const answer = await client.getResponse(path, { query }, init);"],
    ["const { getResponse } = client;"],
    ["await request(url, { method: 'PATCH' });"],
    ['const answer = await fetch("/apis");'],
    ["await api.patch?.({ name, namespace }, data);"],
    ["await store?.remove?.(cluster);"],
    ["await client.patch<KubeObjectData>(path, { data });"],
    ["await api.patch!(target, data);"],
    ["await patch.call(api, { name, namespace }, data);"],
    ["await api.update.apply(api, [target, data]);"],
    ["await send.call(api, target, data);"],
    ["const send = api.delete.bind(api);"],
    ["const send = store.remove;"],
    ["const { patch } = api;"],
    ["const { getByPath, remove: send } = store;"],
    ['await api["patch"]({ name, namespace }, data);'],
    ["await store?.['remove'](cluster);"],
    ["await api[request.verb]({ name, namespace }, data);"],
    ["await api?.[verb]?.(target, data);"],
    ["await api[VERBS[0]]!(target, data);"],
    ["await api[VERBS[ORDER[0]]](target, data);"],
    ["await client[verb]<KubeObjectData>(path, { data });"],
    ["await Renderer.K8sApi.deploymentApi.scale({ name, namespace }, 3);"],
    ["await Renderer.K8sApi.daemonSetApi.restart({ name, namespace });"],
    ["await Renderer.K8sApi.podApi.evict({ name, namespace });"],
    ["await Renderer.K8sApi.podApi.forceDelete({ name, namespace });"],
    ["await Renderer.K8sApi.podApi.deleteWithFinalizers({ name, namespace });"],
    ["await Renderer.K8sApi.cronJobApi.suspend({ name, namespace });"],
    ["await Renderer.K8sApi.cronJobApi.resume({ name, namespace });"],
    ["await Renderer.K8sApi.ingressClassApi.setAsDefault({ name });"],
    ["navigator.sendBeacon(`/api-kube${path}`, body);"],
    ["return <Renderer.Component.KubeObjectMenu object={cluster} toolbar />;"],
    ["const { KubeObjectMenu: Menu } = Renderer.Component;"],
    ['await Renderer.Component.terminalStore.sendCommand("kubectl scale", { enter: true });'],
    ["await Renderer.K8s.applyOnCluster(id, manifest);"],
    ["const { patchOnCluster } = host;"],
    ["await Renderer.K8sApi.createResourceStack(entity, name).kubectlApplyFolder(folder);"],
  ])("finds a write or a request in %s", (line) => {
    expect(writesIn(line)).not.toEqual([]);
  });

  it.each([
    ["const read = Renderer.K8sApi.crdApi.get({ name });"],
    ["const store = apiManager.getStore(api);"],
    ["void store.loadAll({ namespaces });"],
    ["const watchOfHost = api.watch.bind(api);"],
    ["const { getByPath, items } = store;"],
    ["const row = { ...patch, name };"],
    ["return { kind, patch };"],
    ['const verbs = ["patch"];'],
    ['readonly verb: "patch";'],
    ["const items: Renderer.K8sApi.KubeJsonApiData[] = [];"],
    ["const first = rows[index].cells.map((cell) => cell.text);"],
    ["const LABEL = /^[a-z0-9]([-a-z0-9]*[a-z0-9])?$/;"],
  ])("finds no write in the read %s", (line) => {
    expect(writesIn(line)).toEqual([]);
  });

  it("leaves the third number of a version out in its one module alone", () => {
    const source = `const last = ${VERSION_PATCH};`;

    expect(writesIn(withoutNoWrites({ name: VERSION_MODULE, source }))).toEqual([]);
    expect(writesIn(withoutNoWrites({ name: VERSION_MODULE, source: `${source} api.patch(it);` }))).not.toEqual([]);
    expect(writesIn(withoutNoWrites({ name: DIALOG_MODULE, source }))).not.toEqual([]);
  });

  it.each([
    ['import { execFile } from "node:child_process";', "node:child_process"],
    ['import type { Cluster } from "@kubernetes/client-node";', "@kubernetes/client-node"],
    ['export { sendWrite } from "../writes/cluster-writes";', "../writes/cluster-writes"],
    ['import "axios";', "axios"],
    ['const { sendWrite } = await import("./cluster-writes");', "./cluster-writes"],
    ['const { exec } = require("child_process");', "child_process"],
    ["const module = await import(name);", "name"],
    ["const module = await import(`./${name}`);", "`./${name}`"],
  ])("finds what is imported in %s", (line, name) => {
    expect(importsOf(line)).toEqual([name]);
  });

  it.each([
    ["const config = cluster.spec.kubeadmConfigSpec;"],
    ["const files = object.spec?.files;"],
    ['const users = spec["users"];'],
    ["interface Spec { joinConfiguration?: unknown }"],
    ["const { initConfiguration } = spec;"],
    // The mistake that a model of the KubeadmControlPlane could make (SPEC-0011, P3, "Safety").
    ["export interface KubeadmControlPlaneSpec { kubeadmConfigSpec?: unknown }"],
    // A read of the configuration of a template, which the one `get` of it returns whole (SPEC-0011, P4, P15).
    ["const configuration = template.spec.template.spec?.kubeadmConfigSpec;"],
    // Those that the summary of a KubeadmConfig added (SPEC-0014, "Safety", 2).
    ["const cluster = spec?.clusterConfiguration;"],
    ["const { bootCommands } = spec;"],
    ['const commands = spec["preKubeadmCommands"];'],
    ["interface Spec { postKubeadmCommands?: unknown }"],
    ["const linux = fieldsOf(spec?.ignition)?.containerLinuxConfig;"],
  ])("finds a field of R3.36 in %s", (line) => {
    expect(SECRET_FIELD.test(line)).toBe(true);
  });

  it.each([
    ['rowOf("files", BOOTSTRAP_WORDS.filesRow, countedOf(summary.fileCounts));'],
    ['readonly format: "cloud-config" | "ignition" | undefined;'],
    ['ignitionRow: "Ignition",'],
  ])("finds no field of R3.36 in the words and the ids of the summary: %s", (line) => {
    expect(SECRET_FIELD.test(line)).toBe(false);
  });

  it("finds the configuration of a control plane, which no module may name", () => {
    expect(CONTROL_PLANE_FIELD.test("const { kubeadmConfigSpec } = template.spec;")).toBe(true);
    expect(CONTROL_PLANE_FIELD.test("const sections = spec?.initConfiguration;")).toBe(false);
  });

  it.each([
    ["const text = fieldsOf(entry)?.content;"],
    ["const { path } = entry;"],
    ["const who = [entry.owner, entry.permissions];"],
    ["const hash = user?.passwd;"],
    ["const { name, key } = fieldsOf(entry?.contentFrom)?.secret;"],
    ["const rights = user.sudo ?? user.shell;"],
    ["const keys = listOf(user?.sshAuthorizedKeys);"],
    ["const disk = partition?.device;"],
    ["const joins = fieldsOf(join?.discovery)?.token;"],
  ])("finds a member that holds a text in the summary (SPEC-0014, Safety, 2): %s", (line) => {
    expect(line).toMatch(TEXT_MEMBERS);
  });

  it.each([
    ["isSet(fieldsOf(entry)?.contentFrom)"],
    ["isSet(fieldsOf(entry)?.passwdFrom)"],
    ["listOf(fieldsOf(disks)?.partitions).length"],
  ])("finds none in what the summary reads: %s", (line) => {
    expect(line).not.toMatch(TEXT_MEMBERS);
  });

  it.each([
    ["const names = cluster.spec.topology.variables;"],
    ["const list = spec?.patches ?? [];"],
    ['const list = topology["overrides"];'],
    ["const { variables } = topology;"],
    ["const { patches: list } = spec;"],
    ["for (const { overrides } of parts) {"],
    ["const { variables: list = [] } = topology;"],
    ["const { patches: Patches } = spec;"],
    ["const { variables: [first] } = topology;"],
    ["const { overrides: { length } } = part;"],
    ["const { variables = [] } = topology;"],
    ["interface Topology { variables?: ClusterVariable[] }"],
  ])("finds a read or a declaration of the variables or the patches in %s", (line) => {
    expect(VARIABLE_FIELD.test(line)).toBe(true);
  });

  it.each([
    ["readonly variableNames: readonly string[];"],
    ["const patchNames = namesOf(list);"],
    ["const overridesApplied = 0;"],
  ])("finds no read or declaration of the variables or the patches in a name that holds the word: %s", (line) => {
    expect(VARIABLE_FIELD.test(line)).toBe(false);
  });

  it("leaves the number of the patches of the operator out in its one module alone, and no other read of theirs", () => {
    const line = `const patchCount = ${PATCH_COUNT};`;
    const other = "for (const { patches } of listOf(members?.patches)) all.push(patches);";

    expect(withoutPatchCount({ name: SETTINGS_MODULE, source: line })).not.toMatch(VARIABLE_FIELD);
    expect(withoutPatchCount({ name: SETTINGS_MODULE, source: `${line} ${other}` })).toMatch(VARIABLE_FIELD);
    expect(withoutPatchCount({ name: SETTINGS_MODULE, source: `${line} topology.variables;` })).toMatch(VARIABLE_FIELD);
    expect(withoutPatchCount({ name: "another.ts", source: line })).toMatch(VARIABLE_FIELD);
  });

  it.each([
    ["const image = container.imageUrl;", "imageUrl"],
    ["const words = listOf(entry.command);", "command"],
    ["const raw = variable.value;", "value"],
    ["const from = fieldsOf(variable)?.valueFrom;", "valueFrom"],
    ["const { target } = patch;", "target"],
    ["const text = patch.patch;", "patch"],
    ["const profiler = manager?.profilerAddress;", "profilerAddress"],
    ["const added = members?.addedByALaterRelease;", "addedByALaterRelease"],
    ["const raw = args[name];", "[name]"],
    ['const raw = entry["value"];', "value"],
    ["const { name, ...rest } = entry;", "...rest"],
    ["const all = Object.values(args);", "values"],
  ])("finds a member outside the closed list in operator-settings.ts (SPEC-0016, P9): %s", (line, member) => {
    expect(straySettingsOf(line)).toContain(member);
  });

  it("finds none in a line that names the members of that list alone", () => {
    expect(straySettingsOf("const name = textOf(fieldsOf(members?.configSecret)?.name);")).toEqual([]);
  });

  it.each([
    ["const address = textOf(config.url);"],
    ["const address = fieldsOf(members?.fetchConfig)?.oci;"],
    ["const labels = fetched?.selector;"],
  ])("finds what fetches the components read from the object in %s", (line) => {
    expect(line).toMatch(FETCHED_FROM);
    expect("[fetchedBy.url, fetchedBy.oci, fetchedBy.selector]").not.toMatch(FETCHED_FROM);
  });

  it.each([
    ["const all = Object.values(fieldsOf(map) ?? {});"],
    ["const all = Object.entries(fieldsOf(map) ?? {});"],
    ["for (const [name, value] of Object.entries(args)) all.push(value);"],
  ])("finds the values of a map that is not that of the gates in %s", (line) => {
    expect(line).toMatch(VALUES_WALKED);
    expect("Object.entries(fieldsOf(gates) ?? {})").not.toMatch(VALUES_WALKED);
  });

  it.each([
    ["const manager = fieldsOf(object.spec)?.manager;"],
    ["const wanted = fieldsOf(object.spec)?.versions;"],
    ["const spec = fieldsOf(provider.spec);"],
    ["const { spec } = object;"],
    ["const { kind, spec: given } = object;"],
    ['const spec = object["spec"];'],
    ["return JSON.stringify(object.spec);"],
  ])("finds a read of the spec of an object of the operator in %s", (line) => {
    expect(readsOperatorSpec(line)).toBe(true);
  });

  it.each([
    ["const wanted = textOf(fieldsOf(object.spec)?.version) || undefined;"],
    ['const options = operatorSettingsOf(object.spec, namespaceOf(object) ?? "");'],
    ["const spec = fieldsOf(definition.spec);"],
    ["const topology = fieldsOf(cluster.spec)?.topology;"],
    ["// The rest of object.spec is never read."],
  ])("finds none in %s", (line) => {
    expect(readsOperatorSpec(line)).toBe(false);
  });

  it.each([
    ["const url = extension.spec.clientConfig.url;"],
    ["const all = spec?.settings ?? {};"],
    ['const config = spec["clientConfig"];'],
    ["const { settings } = spec;"],
    ["const { clientConfig: endpoint } = spec;"],
    ["const { settings = {} } = spec;"],
    ["interface ExtensionConfigSpec { settings?: Record<string, string> }"],
    ['const endpoint = readFields(fieldOf(spec, "clientConfig"));'],
  ])("finds a read or a declaration of the endpoint or the settings of an ExtensionConfig in %s", (line) => {
    expect(EXTENSION_FIELD.test(line)).toBe(true);
  });

  it.each([
    ['const settings = readFields(fieldOf(spec, "checks"));'],
    ["if (settings === UNREADABLE) return;"],
    ["const keys = settingKeysOf(extension);"],
    ["const clientConfigured = true;"],
  ])("finds none in a name of another thing, or in one that holds the word: %s", (line) => {
    expect(EXTENSION_FIELD.test(line)).toBe(false);
  });

  it.each([
    ["for (const [key, value] of Object.entries(record)) {"],
    ["const texts = Object.values(record);"],
    ["const user = url.username;"],
    ["const { password } = url;"],
    ["const query = url.search + url.searchParams;"],
    ["return url.hash;"],
    ["return url.href;"],
    ["console.error(error);"],
    ["const whole = `${url}`;"],
    ["const whole = JSON.stringify(url);"],
    ["const whole = url.toString();"],
    ["const whole = url.toJSON();"],
    ["const whole = String(url);"],
    ['const whole = url + "";'],
    ['const whole = "at " + url;'],
    ["throw new Error(text);"],
  ])("finds a value, a hidden part of a URL, a whole URL, an error or a log in %s", (line) => {
    expect(codeOf(line)).toMatch(HIDDEN_PART);
  });

  it.each([
    ["const preset = schema.default;", "default"],
    ["const preset = schema?.default ?? {};", "default"],
    ["const text = patch.description;", "description"],
    ["const text = fieldsOf(entry.schema)?.description;", "description"],
    ["const sample = schema.example;", "example"],
    ["const words = listOf(schema?.enum);", "enum"],
    ["const steps = definition.jsonPatches;", "jsonPatches"],
    ["const given = fieldsOf(patch.external)?.settings;", "settings"],
    ["const raw = entry.value;", "value"],
    ["const source = step.valueFrom;", "valueFrom"],
    ["const handler = external.generatePatchesExtension;", "generatePatchesExtension"],
    ["const rules = schema.addedByALaterRelease;", "addedByALaterRelease"],
    ['const raw = entry["value"];', "value"],
    ["const raw = entry?.['default'];", "default"],
    ["const { default: preset } = schema;", "default"],
    ['const { "default": preset } = schema;', "default"],
    ["const { name, example = 1 } = schema;", "example"],
    ["const { schema: { default: preset } } = entry;", "default"],
    ["const { value }: Entry = entry;", "value"],
    ["for (const { value } of listOf(entries)) all.push(value);", "value"],
    ["const all = entries.map(({ value }) => value);", "value"],
    ["function textOfOne(entry: string, { description }: Patch): string {", "description"],
    ["const all = pairs.map(([name, { settings }]) => settings);", "settings"],
    ["const [{ value }] = listOf(entries);", "value"],
    ["const [name, { settings }] = pair;", "settings"],
    ["const [[{ description: text }]]: Entry[][] = pairs;", "description"],
    ["for (const [name, { settings }] of entries) all.push(settings);", "settings"],
    ["const { name, ...rest } = entry;", "...rest"],
    ["const { [KEY]: raw } = entry;", "[KEY]"],
    ["const { name, [KEYS.first]: raw } = entry;", "[KEYS.first]"],
    ['const { ["value"]: raw } = entry;', "value"],
    ["const raw = entry[key];", "[key]"],
    ["const raw = entry?.[KEYS.first];", "[KEYS.first]"],
    ["const all = Object.values(entry);", "values"],
  ])("finds a member outside the closed list in variable-names.ts (SPEC-0012, P1): %s", (line, member) => {
    expect(strayMembersOf(line)).toContain(member);
  });

  it.each([
    ["const required = entry?.required;"],
    ['const type = textOf(fieldsOf(schema["openAPIV3Schema"])?.type);'],
    ["const isTwice = entry.definitionsConflict === true;"],
    ["const { from } = definition;"],
    ["const list = topology.variables.flatMap((entry) => []);"],
    // The four constructs that name a word before a colon or between a brace and a comma and read nothing, and a ternary.
    ['import { fieldsOf, groupOf, listOf } from "./objects";'],
    ["const NONE: VariableNames = { variableNames: [], patchNames: [] };"],
    ["function namesIn(list: unknown, description: string): string[] {\n  return [];\n}"],
    ["switch (kind) {\n  default:\n    return NONE;\n}"],
    ["export interface Names {\n  readonly description: string;\n}\n\nexport type Other = Names;"],
    ["return { variableNames: [...given], patchNames };"],
    ["const from = isNamed ? name : undefined;"],
    ["const [{ name }, second] = listOf(entries);"],
    ["return from === undefined ? [] : [{ from, isRequired: flagOf(entry) }];"],
    // A text, and a comment, that hold a name read nothing.
    ['return groupOf(text) === "cluster.x-k8s.io";'],
    ["const name = textOf(entry.name); // never its value, nor schema.default"],
  ])("finds no member outside it in %s", (line) => {
    expect(strayMembersOf(line)).toEqual([]);
  });

  it.each([
    ["const applied = annotations[LAST_APPLIED];"],
    ['const applied = annotations["kubectl.kubernetes.io/last-applied-configuration"];'],
    ["const applied = new Map(Object.entries(annotations)).get(LAST_APPLIED);"],
    ["const applied = byKey.get(LAST_APPLIED);"],
    ["for (const [key, value] of Object.entries(annotations)) shown.push(value);"],
    ["const all = Object.values(annotations);"],
    ["const { [LAST_APPLIED]: applied } = annotations;"],
    ["const applied = metadata.annotations?.[LAST_APPLIED];"],
  ])("finds a read of the value of the annotation in %s", (line) => {
    expect(codeOf(line)).toMatch(READS_LAST_APPLIED);
  });

  it.each([
    ["const held = Object.hasOwn(annotations, LAST_APPLIED);"],
    ["const value = annotations[key];"],
    ["const held = Object.hasOwn(annotations, LAST_APPLIED) ? [LAST_APPLIED] : [];"],
  ])("finds no read of its value in %s", (line) => {
    expect(codeOf(line)).not.toMatch(READS_LAST_APPLIED);
  });

  it("finds the name of the annotation, and whether an object holds it", () => {
    expect(LAST_APPLIED.test('const key = "kubectl.kubernetes.io/last-applied-configuration";')).toBe(true);
    expect("const held = Object.hasOwn(annotations, LAST_APPLIED) ? [LAST_APPLIED] : [];").toMatch(HOLDS_LAST_APPLIED);
  });
});
