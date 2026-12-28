/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The search of a Node from its Machine or its MachinePool, and back, with its three steps (SPEC-0023, "The search"), and
// what the button and the line under it say. It reads through the function that it is given, one GET for each call, so
// it is a function of plain data.

import { ENTRY_LABELS } from "../kubeconfig/messages";
import { isDnsName, machineIdentityOf, nodeFactsOf, poolIdentityOf, proofOf } from "./node-identity";
import { NODE_WORDS, PROOF_FIELD_WORDS } from "./node-words";
import { compareText, metadataOf, textOf } from "./objects";

import type { KubeObjectData } from "../status/index";
import type { VisitTarget } from "../visits/messages";
import type { NodeFacts, NodeIdentity, Proof, ProofField } from "./node-identity";

/** A cluster of the catalog, as `getAllClusters()` of the host gives it (H1), in the order of the catalog. */
export interface CatalogCluster {
  readonly id: string;
  readonly name: string;
  readonly status: string;
  readonly labels: Readonly<Record<string, string>>;
}

/** The answer of one cluster to one GET. */
export type OtherClusterAnswer =
  | { readonly state: "object"; readonly object: KubeObjectData }
  | { readonly state: "none" }
  /** A refusal or an error, in the words of the server. */
  | { readonly state: "refused"; readonly words: string }
  /** The "Unknown error" of the host. */
  | { readonly state: "unnamed" }
  /** None in 10 seconds. */
  | { readonly state: "late" };

/** One GET in one cluster that is connected; `other-cluster-read.ts` has the one that the views use. */
export type AskCluster = (cluster: string, target: VisitTarget, signal: AbortSignal) => Promise<OtherClusterAnswer>;

/** Where a search starts: a Machine or a MachinePool with its Node, or a Node with what it claims. */
export type SearchFrom =
  { readonly side: "owner"; readonly identity: NodeIdentity } | { readonly side: "node"; readonly node: NodeFacts };

export interface SearchInput {
  readonly from: SearchFrom;
  /** The id of the cluster of the frame. */
  readonly here: string;
  readonly clusters: readonly CatalogCluster[];
}

/** One way that is open: the entry and the object there. */
export interface FoundIn {
  readonly cluster: CatalogCluster;
  readonly target: VisitTarget;
}

/** A line of the region under the name; a part that names the Cluster is a button to its details. */
export type LinePart = string | { readonly cluster: { readonly namespace: string; readonly name: string } };
export type DoorLine = readonly LinePart[];

export type SearchEnd =
  | ({ readonly state: "opens" } & FoundIn)
  /** An entry of SPEC-0022 that is not connected: "Connect and open" sends the visit with `prove` (P6). */
  | ({ readonly state: "to-connect"; readonly prove: NodeIdentity; readonly lines: readonly DoorLine[] } & FoundIn)
  /** More than one object has the proof (F6). */
  | { readonly state: "several"; readonly found: readonly FoundIn[]; readonly lines: readonly DoorLine[] }
  | { readonly state: "nothing"; readonly lines: readonly DoorLine[] };

// One cluster that was asked: its answer and, when it has an object of that name, the proof.
interface Asked {
  readonly cluster: CatalogCluster;
  readonly answer: OtherClusterAnswer;
  readonly proof?: Proof;
}

// A status of the host other than this, `connecting` too, takes no request.
const isConnected = (cluster: CatalogCluster) => cluster.status === "connected";

const differsIn = (proof: Proof) => (proof.proved ? undefined : proof.differs);

const isProved = (asked: Asked) => asked.proof?.proved === true;

const labelIn = (cluster: CatalogCluster | undefined, label: string) =>
  cluster !== undefined && Object.hasOwn(cluster.labels, label) ? cluster.labels[label] : undefined;

// What the claims of a Node name: its Machine when it has the annotation, whatever that holds, else its MachinePool.
const ownerKindOf = (node: NodeFacts) => (node.machine === undefined ? "MachinePool" : "Machine");

/** What the press asks for; undefined when a name of it is no DNS name, and the name is text with no button (P9). */
export function targetOf(from: SearchFrom): VisitTarget | undefined {
  if (from.side === "owner") {
    const name = from.identity.node;

    return isDnsName(name) ? { kind: "Node", name } : undefined;
  }

  const { clusterNamespace: namespace, machine, ownerKind, ownerName } = from.node;
  const name = machine ?? (ownerKind === "MachinePool" ? ownerName : undefined);

  return isDnsName(namespace) && isDnsName(name) ? { kind: ownerKindOf(from.node), namespace, name } : undefined;
}

// The entry that a label names, step 1 of "The search". From a Machine it is one that SPEC-0022 made for this very
// Cluster, by its uid: of several a connected one first, then the one made from this management cluster, then by name.
// From a Node it is the management cluster that the entry of the frame names; not in the catalog, it is no label.
function namedEntry({ from, here, clusters }: SearchInput): CatalogCluster | undefined {
  if (from.side === "node") {
    const management = labelIn(
      clusters.find((cluster) => cluster.id === here),
      ENTRY_LABELS.management,
    );

    return clusters.find((cluster) => cluster.id === management);
  }

  const { uid } = from.identity.cluster;
  const rank = (cluster: CatalogCluster) =>
    (isConnected(cluster) ? 0 : 2) + (labelIn(cluster, ENTRY_LABELS.management) === here ? 0 : 1);

  if (uid === undefined) return undefined;
  return clusters
    .filter((cluster) => labelIn(cluster, ENTRY_LABELS.uid) === uid)
    .sort((one, other) => rank(one) - rank(other) || compareText(one.name, other.name))[0];
}

/** The tooltip of the button, before any press (P4). */
export function tooltipOf(input: SearchInput): string {
  const { from } = input;
  const named = namedEntry(input);

  if (from.side === "owner") {
    if (named === undefined) return NODE_WORDS.looksForNode;
    return isConnected(named) ? NODE_WORDS.opensNode(named.name) : NODE_WORDS.opensNodeNotConnected(named.name);
  }

  const of = ownerKindOf(from.node);

  if (named === undefined) return NODE_WORDS.looksForOwner(of);
  return isConnected(named) ? NODE_WORDS.opensOwner(of, named.name) : NODE_WORDS.managesNotConnected(named.name);
}

// The proof of an object that came back, by the one function of both ways (P5). A Machine or a MachinePool that names no
// such Node differs by its Node.
function proofIn(from: SearchFrom, target: VisitTarget, object: KubeObjectData): Proof {
  if (from.side === "owner") return proofOf(from.identity, nodeFactsOf(object));

  const identity = target.kind === "Machine" ? machineIdentityOf(object) : poolIdentityOf(object, from.node.name);

  return identity === undefined ? { proved: false, differs: "node" } : proofOf(identity, from.node);
}

const addressOf = (target: VisitTarget) =>
  target.kind === "Node" ? target.name : `${target.namespace}/${target.name}`;

// The line of an object of that name that is not the one looked for: the second of "What the line says".
function otherLine(entry: string, from: SearchFrom, target: VisitTarget, differs: ProofField | undefined) {
  if (from.side === "owner") {
    return differs === undefined
      ? NODE_WORDS.weakNode(entry, target.name)
      : NODE_WORDS.otherNode(entry, target.name, from.identity.kind, PROOF_FIELD_WORDS[differs]);
  }

  const address = addressOf(target);

  // From a Node a proof is never that weak: the annotation that named the Machine is the one more that it asks for.
  return differs === undefined
    ? NODE_WORDS.weakOwner(entry, target.kind, address)
    : NODE_WORDS.otherOwner(entry, target.kind, address, PROOF_FIELD_WORDS[differs]);
}

// The line of a cluster that gave no answer: the third of "What the line says"; undefined when it gave one.
function silenceLine(entry: string, answer: OtherClusterAnswer): string | undefined {
  switch (answer.state) {
    case "refused":
      return NODE_WORDS.couldNotSay(entry, answer.words);
    case "unnamed":
      return NODE_WORDS.unnamedError(entry);
    case "late":
      return NODE_WORDS.didNotAnswer(entry);
    default:
      return undefined;
  }
}

// What one cluster alone made of the question, from a Machine: undefined when it has the proof.
function aloneLine(entry: string, from: SearchFrom, target: VisitTarget, answer: OtherClusterAnswer, proof?: Proof) {
  if (proof?.proved === true) return undefined;
  if (proof !== undefined) return otherLine(entry, from, target, differsIn(proof));
  return silenceLine(entry, answer) ?? NODE_WORDS.noSuchNode(entry, target.name);
}

// The lines of a search that every cluster asked has ended with no proof, each group in the order of the catalog.
function linesOf({ from, clusters }: SearchInput, target: VisitTarget, asked: readonly Asked[]): DoorLine[] {
  const ordered = [...asked].sort((one, other) => clusters.indexOf(one.cluster) - clusters.indexOf(other.cluster));
  const others = ordered.flatMap(({ cluster, proof }) =>
    proof === undefined ? [] : [otherLine(cluster.name, from, target, differsIn(proof))],
  );
  const silent = ordered.flatMap(({ cluster, answer }) => silenceLine(cluster.name, answer) ?? []);
  const whole = silent.length === 0;

  if (from.side === "owner") {
    const { namespace, name } = from.identity.cluster;
    const [before, after] = NODE_WORDS.adviceNode;

    return [
      [whole ? NODE_WORDS.noneHasNode : NODE_WORDS.noAnswerHasNode],
      ...[...others, ...silent].map((line) => [line]),
      [before, { cluster: { namespace, name } }, after],
    ];
  }

  const none = whole ? NODE_WORDS.noneHasOwner : NODE_WORDS.noAnswerHasOwner;

  return [none(target.kind, addressOf(target)), ...others, ...silent, NODE_WORDS.adviceOwner].map((line) => [line]);
}

// What a promise gives, or the reason of the signal as soon as it is aborted, whatever the promise does then.
function untilAborted<T>(promise: Promise<T>, signal: AbortSignal): Promise<T> {
  return new Promise((resolve, reject) => {
    const drop = () => reject(signal.reason);

    if (signal.aborted) drop();
    signal.addEventListener("abort", drop, { once: true });
    promise.then(resolve, reject).finally(() => signal.removeEventListener("abort", drop));
  });
}

// From a Machine the first proof wins, and nobody waits for the others: two entries that prove one Node are one cluster.
// With no proof, every answer.
function firstProofOf(answers: readonly Promise<Asked>[]): Promise<readonly Asked[]> {
  return new Promise((resolve) => {
    for (const answer of answers) {
      void answer.then((asked) => {
        if (isProved(asked)) resolve([asked]);
      });
    }
    void Promise.all(answers).then(resolve);
  });
}

// One entry for each uid among the proofs, the first in the order of the catalog: proofs of one uid are one cluster. An
// object with no uid, which no API server gives, is one of its own.
function onePerUid(proofs: readonly Asked[]): Asked[] {
  const uidOf = ({ cluster, answer }: Asked) =>
    (answer.state === "object" ? textOf(metadataOf(answer.object)?.uid) : undefined) ?? `of ${cluster.id}`;
  const uids = proofs.map(uidOf);

  return proofs.filter((_, index) => uids.indexOf(uids[index] as string) === index);
}

/**
 * The search. `looking` is told the line of each step as it begins; an aborted signal drops what is on its way, and the
 * search rejects then with the reason of the signal, and never for anything else.
 */
export async function searchFor(
  input: SearchInput,
  ask: AskCluster,
  signal: AbortSignal,
  looking: (line: DoorLine) => void,
): Promise<SearchEnd> {
  const { from, here, clusters } = input;
  const target = targetOf(from);

  signal.throwIfAborted();
  // There is no button for such a name (P9), so no press comes here.
  if (target === undefined) return { state: "nothing", lines: [] };

  const nothing = (line: string): SearchEnd => ({ state: "nothing", lines: [[line]] });
  const opens = ({ cluster }: Asked): SearchEnd => ({ state: "opens", cluster, target });

  // One GET in one cluster, and the proof of what came back.
  const askOne = async (cluster: CatalogCluster, dropped: AbortSignal): Promise<Asked> => {
    try {
      const answer = await ask(cluster.id, target, dropped);

      return answer.state === "object"
        ? { cluster, answer, proof: proofIn(from, target, answer.object) }
        : { cluster, answer };
    } catch {
      return { cluster, answer: { state: "unnamed" } };
    }
  };
  // A step with one cluster.
  const askAlone = (cluster: CatalogCluster): Promise<Asked> => {
    looking([NODE_WORDS.lookingIn(target.kind, cluster.name)]);
    return untilAborted(askOne(cluster, signal), signal);
  };

  const asked: Asked[] = [];
  const named = namedEntry(input);

  // Step 1, the label.
  if (named !== undefined && !isConnected(named)) {
    return from.side === "owner"
      ? {
          state: "to-connect",
          cluster: named,
          target,
          prove: from.identity,
          lines: [[NODE_WORDS.toConnect(named.name)]],
        }
      : nothing(NODE_WORDS.connectManagement(named.name));
  }
  if (named !== undefined) {
    const first = await askAlone(named);

    if (isProved(first)) return opens(first);
    // From a Machine it is the right one, and the search ends there, whatever it answers.
    if (from.side === "owner") {
      return nothing(aloneLine(named.name, from, target, first.answer, first.proof) as string);
    }
    asked.push(first);
  }

  // Step 2, this cluster, which step 1 may have asked.
  const connected = clusters.filter((cluster) => isConnected(cluster) && cluster !== named);
  const own = connected.find((cluster) => cluster.id === here);

  if (own !== undefined) {
    const second = await askAlone(own);

    if (isProved(second)) return opens(second);
    asked.push(second);
  }

  // Step 3, the others, all at once.
  const others = connected.filter((cluster) => cluster !== own);

  if (others.length > 0) {
    looking([
      others.length === 1
        ? NODE_WORDS.lookingIn(target.kind, (others[0] as CatalogCluster).name)
        : NODE_WORDS.lookingInMany(target.kind, others.length),
    ]);

    // What drops the requests of this step at its end, whichever it is: the first proof, or the signal.
    const rest = new AbortController();

    try {
      const answers = others.map((cluster) => askOne(cluster, rest.signal));
      const all = await untilAborted(from.side === "owner" ? firstProofOf(answers) : Promise.all(answers), signal);
      const proofs = onePerUid(all.filter(isProved));

      if (proofs.length > 1) {
        return {
          state: "several",
          found: proofs.map(({ cluster }) => ({ cluster, target })),
          lines: [[NODE_WORDS.several(proofs.length, target.kind)]],
        };
      }
      if (proofs[0] !== undefined) return opens(proofs[0]);
      asked.push(...all);
    } finally {
      rest.abort();
    }
  }

  return { state: "nothing", lines: linesOf(input, target, asked) };
}

/** What the arrival after "Connect and open" makes of its answer: undefined when it is proved, else the line. */
export function arrivalLineOf(
  cluster: Pick<CatalogCluster, "name">,
  prove: NodeIdentity,
  answer: OtherClusterAnswer,
): string | undefined {
  const from: SearchFrom = { side: "owner", identity: prove };
  const target: VisitTarget = { kind: "Node", name: prove.node };

  return aloneLine(
    cluster.name,
    from,
    target,
    answer,
    answer.state === "object" ? proofIn(from, target, answer.object) : undefined,
  );
}
