/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The section Access of the details of a Cluster, and the confirmations of what it offers (SPEC-0022, "The section Access",
// "What the confirmation says", "The outcomes"), as pure functions with their words. No module of the views names the API of
// the Secrets: `src/renderer/writes/cluster-writes.ts` makes the request (SPEC-0022, "Safety").

import { ENTRY_LABELS, entryNameOf, secretNameOf, TOKEN_CREDENTIAL, UNUSABLE_REASONS } from "../kubeconfig/messages";
import { startOf } from "./certificates";
import { fieldsOf, metadataOf, nameOf, namespaceOf, textOf } from "./objects";

import type {
  DroppedAnswer,
  DroppedCopy,
  KubeconfigAct,
  KubeconfigOutcome,
  KubeconfigRequest,
} from "../kubeconfig/messages";
import type { ClusterObject, ConditionsResult } from "../status/index";
import type { Time, Tone } from "./cluster-cells";

/** A cluster of the catalog of Freelens, as `getAllClusters()` gives it (H9). */
export interface CatalogCluster {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly labels: Readonly<Record<string, string>>;
}

export interface AccessFacts {
  /** The management cluster, of the frame. */
  readonly management: { readonly id: string; readonly name: string } | undefined;
  readonly clusters: readonly CatalogCluster[];
  /** The Cluster is not there any more: its details keep what they showed. */
  readonly gone: boolean;
  /** `spec.controlPlaneEndpoint` as text, of the section Control plane. */
  readonly endpoint: string | undefined;
  /** The word of the row Initialized (SPEC-0004, P27). */
  readonly initialized: string | undefined;
  /** The status of the condition `RemoteConnectionProbe` in the status model. */
  readonly probe: string | undefined;
  /** Of `navigator.platform` or of the user agent: the modes of a file do nothing there. */
  readonly windows: boolean;
  readonly now: number;
}

/** A button of the section: off, with why, or on. */
export interface AccessButton {
  readonly act: KubeconfigAct;
  /** An Add on an entry that is there. */
  readonly updating: boolean;
  readonly label: string;
  /** Its accessible name, which holds the name of the Cluster. */
  readonly name: string;
  readonly off: string | undefined;
}

export type CredentialView =
  | { readonly kind: "certificate"; readonly expiresAt: Time | undefined; readonly tone: Tone | undefined }
  | { readonly kind: "token" };

export interface AccessView {
  /** The four texts of a message, but its act (P3); `undefined` while the frame has no cluster or the Cluster no uid. */
  readonly place: Omit<KubeconfigRequest, "verb" | "act"> | undefined;
  /** The entry of the Cluster: that of its uid, else that of its names. */
  readonly entry: CatalogCluster | undefined;
  readonly freelens: { readonly words: string; readonly buttons: readonly AccessButton[] };
  /** With an entry of this very Cluster or of an earlier one. */
  readonly credential: CredentialView | undefined;
  /** When the server of the entry is not the endpoint of the Cluster. */
  readonly address: string | undefined;
  readonly kubeconfig: { readonly words: string; readonly buttons: readonly AccessButton[] };
}

/** What a confirmation says, in the shape of an `ActionPlan` of the renderer but its writes, which the section adds. */
export interface AccessPlan {
  readonly title: string;
  /** The lines of the one write, in "What is read and written": none of them is an address of a request. */
  readonly lines: readonly string[];
  readonly gone?: string;
  readonly problem?: string;
  readonly writesTitle: string;
  readonly placeTitle: string;
  readonly notUndoneTitle: string;
  readonly then: readonly string[];
  readonly others: readonly string[];
  readonly notUndone: readonly string[];
  readonly confirm: string;
  readonly accepted: string;
  readonly acceptedLate: string;
}

/** What an outcome is told by: the name of the entry, or of the Cluster, and whether an entry was there. */
export interface ShownOfAccess {
  readonly act: KubeconfigAct;
  readonly name: string;
  readonly secret: string;
  readonly updating: boolean;
}

/**
 * How an outcome is told. `done` and `warned` close the confirmation, with a notification that is good or an error;
 * `kept` leaves it open with these words and its button on; `back` leaves it as it was.
 */
export interface ToldAccess {
  readonly end: "done" | "warned" | "kept" | "back";
  readonly words: string;
  /** Of the API server, as it came. */
  readonly message?: string;
}

const NOTHING_KEPT = "Nothing was kept.";
const FILE_OF_BEFORE = "The file of before is still there.";

export const ACCESS_WORDS = {
  title: "Access",
  // The rows.
  freelens: "Freelens",
  credential: "Credential",
  address: "Address",
  kubeconfig: "Kubeconfig",
  notAdded: "Not added from here",
  connected: "In Freelens, connected",
  connecting: "In Freelens, connecting",
  notConnected: "In Freelens, not connected",
  earlier: "In Freelens for an earlier Cluster of this name",
  certificate: "Client certificate, ends",
  token: "Token: it can end within minutes, and Freelens cannot tell when.",
  otherAddress: (server: string) => `${server}, from the kubeconfig: it is not the endpoint of the Cluster.`,
  secret: (name: string) => `Secret ${name}`,
  // The buttons, and why one is off (P2).
  add: "Add to Freelens",
  open: "Open",
  update: "Update",
  remove: "Remove",
  download: "Download",
  // Their accessible names, each of which holds the words that its button shows.
  addName: (name: string) => `Add to Freelens: ${name}`,
  openName: (name: string) => `Open ${name} in Freelens`,
  updateName: (name: string) => `Update the kubeconfig of ${name}`,
  removeName: (name: string) => `Remove ${name} from Freelens`,
  downloadName: (name: string) => `Download the kubeconfig of ${name}`,
  noAddress: "The control plane has no address yet.",
  deleting: "The Cluster is being deleted.",
  gone: "The Cluster is not there any more.",
  noPlace: "Freelens does not say which cluster this is, so nothing can be done from here.",
  // The confirmations.
  readAndWritten: "What is read and written",
  readFrom: "Read from",
  managementCluster: "Management cluster",
  keepInMind: "Keep in mind",
  addTitle: (name: string) => `Add the cluster ${name} to Freelens`,
  updateTitle: (name: string) => `Read the kubeconfig of ${name} again`,
  downloadTitle: (name: string) => `Download the kubeconfig of ${name}`,
  removeTitle: (name: string) => `Remove ${name} from Freelens`,
  chooseFile: "Choose the file",
  get: (address: string) => `GET Secret ${address}`,
  ownFile: (forWhom: string) => `A file in the data folder of Freelens, on this computer, ${forWhom}`,
  chosenFile: (forWhom: string) => `The file that you choose next, ${forWhom}`,
  forYouAlone: "for you alone",
  asItsFolder: "with the permissions of its folder",
  removedFile: "The file of its kubeconfig, on this computer: deleted",
  willAppear: (name: string, endpoint: string) =>
    `${name} appears in the catalog. Freelens connects to it when you open it, from this computer, at the address in its kubeconfig, expected ${endpoint}.`,
  willReplace: (name: string) =>
    `The file that Freelens keeps is replaced. If ${name} is connected, it is disconnected: open it again.`,
  willSave:
    "The kubeconfig is saved as it is, unchecked. It connects to the cluster from where the address in it can be reached.",
  willLeave: (name: string) => `${name} is disconnected and leaves the catalog. The workload cluster is not touched.`,
  notUpYet: (name: string) => `The control plane is not up yet: ${name} does not answer until it is.`,
  notReached: "Cluster API itself cannot reach this cluster now, so Freelens may not either.",
  docker:
    "The docker provider gives an address that answers only on a computer with Docker Engine on Linux. Elsewhere, download the file and change its server as the book of Cluster API says.",
  administrator: (name: string) => `This is an administrator credential, with full control of the cluster ${name}.`,
  firstAccess:
    "It is meant for a first access: give it to nobody, and for lasting access make a certificate of your own.",
  notRevoked: "It cannot be taken back before it ends: deleting the file revokes nothing.",
  staysUntil: (name: string) =>
    `The file stays until you remove ${name} from Freelens, also when this extension is turned off or uninstalled.`,
  stillWorks: "Its credential still works until it ends, for who has another copy.",
  // The outcomes.
  added: (name: string) => `The cluster ${name} is in Freelens. Open it from its details or from the catalog.`,
  updated: (name: string) => `Freelens has the kubeconfig of now for ${name}.`,
  saved: (name: string, path: string) =>
    `The kubeconfig of ${name} is in ${path}. It is an administrator credential: keep it to yourself.`,
  removed: (name: string) => `The cluster ${name} is no longer in Freelens.`,
  fileLeft: (path: string) => `It could not delete ${path}, which holds a credential: delete it yourself.`,
  fileLeftBack: (path: string) =>
    `It could not delete ${path}, which holds a credential: delete it yourself, or the cluster is in the catalog again the next time that Freelens starts.`,
  refused: (kept: string) => `The cluster did not give the Secret. ${kept}`,
  notWrittenYet: "The control plane writes it once it has an address and its certificates: try again later.",
  notUsable: (reason: string, kept: string) =>
    `This kubeconfig ${reason}, so it was not added. ${kept} Download it to read it.`,
  noValue: (secret: string, kept: string) => `The Secret ${secret} holds no kubeconfig. ${kept}`,
  // The path is empty when the system did not say it.
  notWritten: (code: string, path: string, kept: string) =>
    [`The file could not be written: ${code}.`, path, kept].filter((part) => part !== "").join(" "),
  partial: (code: string, path: string) =>
    `The file could not be written: ${code}. ${path} may hold a part of the credential: delete it.`,
  busy: "Freelens is still busy with another kubeconfig, or its window to choose a file is open. End that first, then try again.",
  noAnswer: (kept: string) => `The cluster did not answer. ${kept}`,
  noAnswerOfFreelens: "Freelens did not answer: look at the section Access before you try again.",
  notThere: (name: string) => `The cluster ${name} is not in Freelens any more: add it again.`,
  notTaken:
    "Freelens did not take this request, and nothing was done. Close the details, open them again and try once more.",
  nothingKept: NOTHING_KEPT,
  fileOfBefore: FILE_OF_BEFORE,
  // The clusters that main dropped as it started (P8).
  dropped: (name: string) =>
    `The cluster ${name} left Freelens: what was kept about it could not be read, so its kubeconfig was deleted. Add it again from its details.`,
  droppedUnnamed:
    "A cluster that was added from its details left Freelens: what was kept about it could not be read, so its kubeconfig was deleted. Add it again.",
  droppedLeft: (name: string, path: string) =>
    `${name === "" ? "A cluster that was added from its details" : `The cluster ${name}`} left Freelens: what was kept about it could not be read. ${path} could not be deleted, and it holds a credential: delete it yourself.`,
  stray: (name: string) =>
    `${name === "" ? "A kubeconfig" : `The kubeconfig of ${name}`} was still on this computer, with no entry in Freelens: it is deleted now.`,
  strayLeft: (name: string, path: string) =>
    `${name === "" ? "A kubeconfig" : `The kubeconfig of ${name}`} is still on this computer, with no entry in Freelens. ${path} could not be deleted, and it holds a credential: delete it yourself.`,
  unread: (name: string, path: string) =>
    `${name === "" ? "A cluster that was added from its details" : `The cluster ${name}`} is not in the catalog now: what is kept about it could not be read this time. Its kubeconfig stays in ${path}: start Freelens again, or delete that file.`,
  // The menu of the entry in the catalog (P12, P13).
  menuRemove: "Remove from Freelens",
  menuSettings: "Settings",
} as const;

/** The last days of a certificate, in which its end is a warning (P10). */
const LAST_DAYS = 30 * 86_400_000;

const INFRASTRUCTURE_GROUP = "infrastructure.cluster.x-k8s.io";
const DOCKER_KINDS: readonly unknown[] = ["DevCluster", "DockerCluster"];

/** What the status model says of the probe of the controllers (F6). */
export function probeOf(conditions: ConditionsResult): string | undefined {
  return conditions.state === "read"
    ? conditions.conditions.find(({ type }) => type === "RemoteConnectionProbe")?.status
    : undefined;
}

/** The instants at which the tone of the end of a certificate changes, for the clock of the view (P10). */
export function credentialChangesOf(credential: CredentialView | undefined): readonly number[] {
  const end = credential?.kind === "certificate" ? endOf(credential.expiresAt) : undefined;

  // The view renders after the instant, and the warning begins with less than its days left.
  return end === undefined ? [] : [end - LAST_DAYS + 1, end];
}

/** The section of a Cluster at an instant (P1, P2, P10). */
export function accessOf(cluster: ClusterObject, facts: AccessFacts): AccessView {
  const place = placeOf(cluster, facts);
  const { entry, earlier } = entryOf(cluster, facts);
  const off = facts.gone
    ? ACCESS_WORDS.gone
    : place === undefined
      ? ACCESS_WORDS.noPlace
      : facts.endpoint === undefined
        ? ACCESS_WORDS.noAddress
        : textOf(metadataOf(cluster)?.deletionTimestamp) === undefined
          ? undefined
          : ACCESS_WORDS.deleting;
  // Open and Remove touch the entry alone, and the file outlives the Cluster (P2).
  const offOfEntry = place === undefined ? ACCESS_WORDS.noPlace : undefined;
  const name = nameOf(cluster) ?? "";
  const kubeconfig = {
    words: ACCESS_WORDS.secret(secretNameOf(name)),
    buttons: [
      {
        act: "save",
        updating: false,
        label: ACCESS_WORDS.download,
        name: ACCESS_WORDS.downloadName(name),
        off,
      },
    ],
  } as const;

  if (entry === undefined) {
    const add = {
      act: "add",
      updating: false,
      label: ACCESS_WORDS.add,
      name: ACCESS_WORDS.addName(name),
      off,
    } as const;

    return {
      place,
      entry,
      freelens: { words: ACCESS_WORDS.notAdded, buttons: [add] },
      credential: undefined,
      address: undefined,
      kubeconfig,
    };
  }

  const open: AccessButton = {
    act: "open",
    updating: false,
    label: ACCESS_WORDS.open,
    name: ACCESS_WORDS.openName(entry.name),
    off: offOfEntry,
  };
  const update: AccessButton = {
    act: "add",
    updating: true,
    label: ACCESS_WORDS.update,
    name: ACCESS_WORDS.updateName(entry.name),
    off,
  };
  const remove: AccessButton = {
    act: "remove",
    updating: false,
    label: ACCESS_WORDS.remove,
    name: ACCESS_WORDS.removeName(entry.name),
    off: offOfEntry,
  };
  const server = entry.labels[ENTRY_LABELS.server];

  return {
    place,
    entry,
    freelens: {
      words: earlier ? ACCESS_WORDS.earlier : connectionWordsOf(entry.status),
      // The cluster of an earlier Cluster is not the one of these details: they do not open it.
      buttons: earlier ? [update, remove] : [open, update, remove],
    },
    credential: credentialOf(entry.labels[ENTRY_LABELS.credential], facts.now),
    address:
      server === undefined || server === "" || facts.endpoint === undefined || isSameAddress(server, facts.endpoint)
        ? undefined
        : ACCESS_WORDS.otherAddress(server),
    kubeconfig,
  };
}

function placeOf(cluster: ClusterObject, { management }: AccessFacts): AccessView["place"] {
  const [namespace, name, uid] = [namespaceOf(cluster), nameOf(cluster), textOf(metadataOf(cluster)?.uid)];

  if (management === undefined || !namespace || !name || !uid) return undefined;
  return { management: management.id, namespace, name, uid };
}

// The entry of the uid, which holds when the management cluster got another id (H4), else the one of the three names, of an
// earlier Cluster. Only what the extension added has the label of the uid.
function entryOf(
  cluster: ClusterObject,
  { management, clusters }: AccessFacts,
): { readonly entry: CatalogCluster | undefined; readonly earlier: boolean } {
  const uid = textOf(metadataOf(cluster)?.uid);
  const added = clusters.filter(({ labels }) => (labels[ENTRY_LABELS.uid] ?? "") !== "");
  const own = added.find(({ labels }) => labels[ENTRY_LABELS.uid] === uid);

  if (own !== undefined) return { entry: own, earlier: false };

  const earlier = added.find(
    ({ labels }) =>
      labels[ENTRY_LABELS.management] === management?.id &&
      labels[ENTRY_LABELS.namespace] === namespaceOf(cluster) &&
      labels[ENTRY_LABELS.cluster] === nameOf(cluster),
  );

  return { entry: earlier, earlier: earlier !== undefined };
}

function connectionWordsOf(status: string): string {
  switch (status) {
    case "connected":
      return ACCESS_WORDS.connected;
    case "connecting":
      return ACCESS_WORDS.connecting;
    default:
      return ACCESS_WORDS.notConnected;
  }
}

// The tone is that of the time left, as in the section Certificates of a Machine: no health and no issue (SPEC-0008, P5).
function credentialOf(label: string | undefined, now: number): CredentialView | undefined {
  if (label === TOKEN_CREDENTIAL) return { kind: "token" };

  const end = startOf(label);

  if (end === undefined) return undefined;

  const left = end.instant === undefined ? undefined : end.instant - now;
  const tone = left === undefined ? undefined : left <= 0 ? "error" : left < LAST_DAYS ? "warning" : undefined;

  return { kind: "certificate", expiresAt: end.time, tone };
}

function endOf(time: Time | undefined): number | undefined {
  return time?.state === "written" ? startOf(time.text)?.instant : undefined;
}

// Two addresses by their host and their port, in any case. The project writes the host of an IPv6 with no brackets in
// `spec.controlPlaneEndpoint`, and a URL always has them.
function isSameAddress(one: string, other: string): boolean {
  return addressOf(one) === addressOf(other);
}

function addressOf(text: string): string {
  const [, host, port] = /^(.*?)(?::(\d+))?$/.exec(text) ?? [];
  const bracketed = host.includes(":") && !host.startsWith("[") ? `[${host}]` : host;

  try {
    const url = new URL(`https://${bracketed}:${port ?? "443"}`);

    return `${url.hostname}:${url.port === "" ? "443" : url.port}`;
  } catch {
    return text.toLowerCase();
  }
}

/** The confirmation of a button of the section but "open", which asks nothing. */
export function accessPlanOf(button: AccessButton, cluster: ClusterObject, facts: AccessFacts): AccessPlan {
  const view = accessOf(cluster, facts);
  const clusterName = nameOf(cluster) ?? "";
  // A first Add names the entry that main will make where the words are about the catalog, and the Cluster elsewhere (P9).
  const entryName =
    view.entry?.name ??
    entryNameOf(
      { namespace: namespaceOf(cluster) ?? "", name: clusterName },
      facts.management?.name ?? "",
      facts.clusters,
    );

  // It needs no Cluster and no permission (P12).
  if (button.act === "remove") return removalPlanOf(entryName);

  const adding = button.act === "add";
  // A download is of the Cluster alone, and says nothing of the catalog.
  const name = adding ? (view.entry?.name ?? clusterName) : clusterName;
  const problem = facts.gone ? undefined : view.kubeconfig.buttons.find(({ off }) => off !== undefined)?.off;
  const forWhom = facts.windows ? ACCESS_WORDS.asItsFolder : ACCESS_WORDS.forYouAlone;
  const title = !adding
    ? ACCESS_WORDS.downloadTitle(name)
    : button.updating
      ? ACCESS_WORDS.updateTitle(name)
      : ACCESS_WORDS.addTitle(name);
  const willBe = !adding
    ? [ACCESS_WORDS.willSave]
    : button.updating
      ? [ACCESS_WORDS.willReplace(name)]
      : facts.endpoint === undefined
        ? []
        : [ACCESS_WORDS.willAppear(entryName, facts.endpoint)];
  const accepted = button.updating ? ACCESS_WORDS.updated(entryName) : ACCESS_WORDS.added(entryName);

  return {
    title,
    lines: [
      ACCESS_WORDS.get(`${namespaceOf(cluster) ?? ""}/${secretNameOf(clusterName)}`),
      adding ? ACCESS_WORDS.ownFile(forWhom) : ACCESS_WORDS.chosenFile(forWhom),
    ],
    ...(facts.gone ? { gone: ACCESS_WORDS.gone } : {}),
    ...(problem === undefined ? {} : { problem }),
    writesTitle: ACCESS_WORDS.readAndWritten,
    placeTitle: ACCESS_WORDS.readFrom,
    notUndoneTitle: ACCESS_WORDS.keepInMind,
    then: [...willBe, ...reachLinesOf(name, cluster, facts)],
    others: [],
    notUndone: [
      ACCESS_WORDS.administrator(name),
      ACCESS_WORDS.firstAccess,
      ACCESS_WORDS.notRevoked,
      ...(adding ? [ACCESS_WORDS.staysUntil(entryName)] : []),
    ],
    confirm: !adding ? ACCESS_WORDS.chooseFile : button.updating ? ACCESS_WORDS.update : ACCESS_WORDS.add,
    // Never said: the outcome of a kubeconfig has words of its own (`toldOf`).
    accepted,
    acceptedLate: accepted,
  };
}

// What can keep the address from answering.
function reachLinesOf(name: string, cluster: ClusterObject, { initialized, probe }: AccessFacts): string[] {
  const reference = fieldsOf(fieldsOf(cluster.spec)?.infrastructureRef);
  const isDocker = reference?.apiGroup === INFRASTRUCTURE_GROUP && DOCKER_KINDS.includes(reference.kind);

  return [
    ...(initialized === "No" ? [ACCESS_WORDS.notUpYet(name)] : probe === "False" ? [ACCESS_WORDS.notReached] : []),
    ...(isDocker ? [ACCESS_WORDS.docker] : []),
  ];
}

/** The message that removes an entry of the catalog, from its labels, or `undefined` for a cluster of another source. */
export function removalOf({ labels }: Pick<CatalogCluster, "labels">): KubeconfigRequest | undefined {
  const [management, namespace, name, uid] = [
    labels[ENTRY_LABELS.management],
    labels[ENTRY_LABELS.namespace],
    labels[ENTRY_LABELS.cluster],
    labels[ENTRY_LABELS.uid],
  ];

  if (!management || !namespace || !name || !uid) return undefined;
  return { verb: "kubeconfig", act: "remove", management, namespace, name, uid };
}

/** The confirmation of a removal, the same in Access and in the catalog (P12). */
export function removalPlanOf(name: string): AccessPlan {
  return {
    title: ACCESS_WORDS.removeTitle(name),
    lines: [ACCESS_WORDS.removedFile],
    writesTitle: ACCESS_WORDS.readAndWritten,
    placeTitle: ACCESS_WORDS.managementCluster,
    notUndoneTitle: ACCESS_WORDS.keepInMind,
    then: [ACCESS_WORDS.willLeave(name)],
    others: [],
    notUndone: [ACCESS_WORDS.stillWorks],
    confirm: ACCESS_WORDS.remove,
    accepted: ACCESS_WORDS.removed(name),
    acceptedLate: ACCESS_WORDS.removed(name),
  };
}

/** The words of an outcome, and where they go ("The outcomes"). */
export function toldOf(outcome: KubeconfigOutcome, { act, name, secret, updating }: ShownOfAccess): ToldAccess {
  const kept = act === "add" && updating ? FILE_OF_BEFORE : NOTHING_KEPT;

  switch (outcome.state) {
    // The window has moved to the cluster, which says it.
    case "opened":
      return { end: "done", words: "" };
    case "added":
      return {
        end: "done",
        words: outcome.updated ? ACCESS_WORDS.updated(outcome.entry) : ACCESS_WORDS.added(outcome.entry),
      };
    case "saved":
      return { end: "done", words: ACCESS_WORDS.saved(name, outcome.path) };
    case "closed":
      return { end: "back", words: "" };
    case "removed":
      return outcome.left === undefined
        ? { end: "done", words: ACCESS_WORDS.removed(name) }
        : {
            end: "warned",
            words: outcome.back ? ACCESS_WORDS.fileLeftBack(outcome.left) : ACCESS_WORDS.fileLeft(outcome.left),
          };
    case "refused": {
      const words = ACCESS_WORDS.refused(kept);

      return {
        end: "kept",
        words: outcome.code === 404 ? `${words} ${ACCESS_WORDS.notWrittenYet}` : words,
        ...(outcome.message === "" ? {} : { message: outcome.message }),
      };
    }
    case "not-usable":
      return { end: "kept", words: ACCESS_WORDS.notUsable(UNUSABLE_REASONS[outcome.reason], kept) };
    case "no-value":
      return { end: "kept", words: ACCESS_WORDS.noValue(secret, kept) };
    case "not-written":
      return {
        end: "kept",
        words: outcome.partial
          ? ACCESS_WORDS.partial(outcome.code, outcome.path)
          : ACCESS_WORDS.notWritten(outcome.code, outcome.path, kept),
      };
    case "busy":
      return { end: "kept", words: ACCESS_WORDS.busy };
    case "no-answer":
      return {
        end: "kept",
        words: outcome.of === "cluster" ? ACCESS_WORDS.noAnswer(kept) : ACCESS_WORDS.noAnswerOfFreelens,
      };
    case "not-there":
      return { end: "kept", words: ACCESS_WORDS.notThere(name) };
    case "not-taken":
      return { end: "kept", words: ACCESS_WORDS.notTaken };
  }
}

/** The words of the copies that main did not publish as it started, one for each (P8). */
export function droppedWordsOf({ copies }: DroppedAnswer): readonly Pick<ToldAccess, "end" | "words">[] {
  return copies.map((copy) => ({
    end: copy.was === "file" && copy.left === undefined ? "done" : "warned",
    words: wordsOfCopy(copy),
  }));
}

function wordsOfCopy({ name, was, left }: DroppedCopy): string {
  switch (was) {
    case "entry":
      if (left !== undefined) return ACCESS_WORDS.droppedLeft(name, left);
      return name === "" ? ACCESS_WORDS.droppedUnnamed : ACCESS_WORDS.dropped(name);
    case "file":
      return left === undefined ? ACCESS_WORDS.stray(name) : ACCESS_WORDS.strayLeft(name, left);
    case "unread":
      return ACCESS_WORDS.unread(name, left ?? "");
  }
}
