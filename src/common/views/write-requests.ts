// What an action asks to write, and what came of it (SPEC-0018, G1, G2, G7): plain data, with the words that a view
// shows of them. `src/renderer/writes/cluster-writes.ts` alone sends one.

/** The object that a request writes. */
export interface WriteTarget {
  readonly group: string;
  readonly version: string;
  /** The plural of the kind, as the path has it. */
  readonly resource: string;
  readonly kind: string;
  readonly namespace: string;
  readonly name: string;
  readonly uid: string;
}

/** One field of an object, from the value that the confirmation shows to the one that the user asks for. */
export interface FieldPatch {
  readonly verb: "patch";
  readonly target: WriteTarget;
  /** What places the field, tested after the uid: the name of an item of a list. */
  readonly guards: readonly { readonly path: string; readonly value: string }[];
  /** A JSON pointer. */
  readonly path: string;
  /** The field as the confirmation names it: `spec.topology.workers.machineDeployments[md-0].replicas`. */
  readonly label: string;
  /** The value shown, null for one that is not set. */
  readonly from: string | number | boolean | null;
  readonly to: string | number | boolean;
}

// A later spec adds its verb here, and its line to `ALLOWED_WRITES`.
export type WriteRequest = FieldPatch;

export type WriteOutcome =
  /** `late`: the answer did not say it, the read after it did. */
  | { readonly state: "accepted"; readonly late: boolean }
  | { readonly state: "refused"; readonly code: number; readonly message: string }
  | { readonly state: "changed"; readonly now: unknown }
  /** The same value, at another index of its list. */
  | { readonly state: "moved" }
  /** A 404, another uid, or no item of that name. */
  | { readonly state: "gone" }
  /** `read`: the read after it found the value of before. */
  | { readonly state: "unknown"; readonly message: string; readonly read: boolean };

export type WritePermission = "allowed" | "denied" | "not-known";

export interface JsonPatchOperation {
  readonly op: "test" | "add" | "replace";
  readonly path: string;
  readonly value: unknown;
}

/** The operations of a write, in their order: the uid, each guard, the value shown, then the change (G2). */
export function jsonPatchOf(request: FieldPatch): readonly JsonPatchOperation[] {
  return [
    uidTestOf(request.target),
    ...request.guards.map(({ path, value }) => ({ op: "test", path, value }) as const),
    // A test with null passes on a field that is not set (K1).
    { op: "test", path: request.path, value: request.from },
    { op: request.from === null ? "add" : "replace", path: request.path, value: request.to },
  ];
}

/** The operations of a dry run: the uid, then an `add` of the value, which also replaces one that is there (G10). */
export function jsonPatchOfCheck(request: FieldPatch): readonly JsonPatchOperation[] {
  return [uidTestOf(request.target), { op: "add", path: request.path, value: request.to }];
}

// The same name can be another object by now: its uid cannot.
function uidTestOf(target: WriteTarget): JsonPatchOperation {
  return { op: "test", path: "/metadata/uid", value: target.uid };
}

export interface WriteLine {
  /** `PATCH Cluster default/md`. */
  readonly request: string;
  /** `spec.topology.workers.machineDeployments[md-0].replicas: 3 -> 5`. */
  readonly field: string;
}

/** The line of a write in the confirmation (G4). */
export function writeLineOf(request: WriteRequest): WriteLine {
  const { kind, namespace, name } = request.target;

  return {
    request: `${request.verb.toUpperCase()} ${kind} ${namespace}/${name}`,
    field: `${request.label}: ${valueWordsOf(request.from)} -> ${valueWordsOf(request.to)}`,
  };
}

/** The value of a field in a sentence or in the line of a write. */
export function valueWordsOf(value: unknown): string {
  if (value === null || value === undefined) return "not set";
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/** What the views say of an outcome: the words of the extension, then those of the API server as they came. */
export interface OutcomeWords {
  readonly words: string;
  readonly message?: string;
}

/**
 * The words of each outcome but an accepted one, whose words are those of the action (SPEC-0018, "The confirmation").
 * `shown` is what the confirmation shows: the kind of the object, and the value of before.
 */
export function outcomeWordsOf(
  outcome: Exclude<WriteOutcome, { readonly state: "accepted" }>,
  shown: { readonly kind: string; readonly from: FieldPatch["from"] },
): OutcomeWords {
  switch (outcome.state) {
    case "gone":
      return { words: `The ${shown.kind} is not there any more.` };
    case "changed":
      return {
        words: `This number changed while you were here: it was ${valueWordsOf(shown.from)} and is now ${valueWordsOf(outcome.now)}.`,
      };
    case "moved":
      return { words: "The list in the topology changed meanwhile, and nothing was written. Send it again." };
    case "refused":
      return withMessage("The API server refused this. Nothing was written.", outcome.message);
    case "unknown":
      return withMessage(
        `The cluster did not say whether it was written${outcome.read ? stillWordsOf(shown.from) : ""}. The request may still arrive: look at the object before you send it again.`,
        outcome.message,
      );
  }
}

function stillWordsOf(from: FieldPatch["from"]): string {
  return from === null ? ", and the field is still not set" : `, and the object still has ${valueWordsOf(from)}`;
}

function withMessage(words: string, message: string): OutcomeWords {
  return message === "" ? { words } : { words, message };
}
