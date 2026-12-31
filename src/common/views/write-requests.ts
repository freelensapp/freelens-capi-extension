// What an action asks to write, and what came of it (SPEC-0018, G1, G2, G7): plain data, with the words that a view
// shows of them. `src/renderer/writes/cluster-writes.ts` alone sends one.

import { fieldsOf, listOf, textOf } from "./objects";
import { RESTART_WORDS } from "./words";

import type { KubeconfigRequest } from "../kubeconfig/messages";
import type { ToldAccess } from "./cluster-access";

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

/** The time of the API server at the click, which `sendWrite` writes as a date of whole seconds in UTC (SPEC-0020, P3). */
export const SERVER_NOW = Symbol("the time of the API server at the click");

/** What places a field, or must hold beside it. */
export interface FieldGuard {
  /** A JSON pointer. */
  readonly path: string;
  /** Null for a field that is not set. */
  readonly value: string | boolean | null;
  /**
   * It must hold for the write to enter, and no longer: one that arrived has arrived whatever this field is by then. With
   * none, the field is a part of what the write is for, as the other form of a pause (SPEC-0018, "The modules").
   */
  readonly toEnter?: true;
}

/** One field of an object, from the value that the confirmation shows to the one that the user asks for. */
export interface FieldPatch {
  readonly verb: "patch";
  readonly target: WriteTarget;
  /** Tested after the uid. */
  readonly guards: readonly FieldGuard[];
  /** A JSON pointer. */
  readonly path: string;
  /** The field as the confirmation names it: `spec.topology.workers.machineDeployments[md-0].replicas`. */
  readonly label: string;
  /** The value shown, null for one that is not set. */
  readonly from: string | number | boolean | null;
  /** Null takes the field away. */
  readonly to: string | number | boolean | null | typeof SERVER_NOW;
  /** More changes of the same object, in the same request, none of them to `SERVER_NOW`. */
  readonly also?: readonly (Pick<FieldPatch, "path" | "label" | "from"> & { readonly to: FieldPatch["from"] })[];
  /** What the words of a change call the value: "number" when it is absent (SPEC-0025). */
  readonly noun?: "version";
}

/** The deletion of an object, whose uid is the precondition (SPEC-0021, SPEC-0026). It has no dry run. */
export interface DeleteRequest {
  readonly verb: "delete";
  readonly target: WriteTarget;
}

/** One annotation of an object, set or taken off (SPEC-0021). */
export interface AnnotationPatch {
  readonly verb: "annotate";
  readonly target: WriteTarget;
  /** The key as the object has it, with its slash. */
  readonly key: string;
  /** Null for one that is not there. */
  readonly from: string | null;
  /** Null for one to take off. */
  readonly to: string | null;
  /** The object had no annotations at all when the plan was made. */
  readonly bare: boolean;
}

/** The object that a create names: it has no uid yet. */
export type NewTarget = Omit<WriteTarget, "uid">;

/** The body of a create, which holds these members and no other (SPEC-0024, "The requests"; G9). */
export interface ObjectBody {
  readonly apiVersion: string;
  readonly kind: string;
  readonly metadata: {
    readonly name: string;
    readonly namespace: string;
    readonly labels?: Readonly<Record<string, string>>;
  };
  readonly spec: Readonly<Record<string, unknown>>;
}

/** A new object, never written over one that is there (SPEC-0024, P11). */
export interface ObjectCreate {
  readonly verb: "create";
  readonly target: NewTarget;
  readonly body: ObjectBody;
}

/**
 * What main does with the kubeconfig of a Cluster (SPEC-0022): it writes nothing to a cluster. Its target is the Secret
 * that it reads, with the uid of the Cluster, since nobody knows that of the Secret before it is read.
 */
export interface KubeconfigWrite {
  readonly verb: "kubeconfig";
  readonly target: WriteTarget;
  readonly message: KubeconfigRequest;
  /** What is read and written, as the confirmation lists it. */
  readonly lines: readonly string[];
  /** The name of the entry in the catalog, or of the Cluster before there is one. */
  readonly entry: string;
  /** An entry was there: an Update. */
  readonly updating: boolean;
}

// A later spec adds its verb here, and its line to `ALLOWED_WRITES`.
export type WriteRequest = FieldPatch | DeleteRequest | AnnotationPatch | ObjectCreate | KubeconfigWrite;

/** What can be sent as a dry run: a DELETE with a body ignores `dryRun` in its query, and would delete (SPEC-0021, K1). */
export type CheckRequest = FieldPatch | ObjectCreate;

/** A question of G6 by itself: whether the user may do the verb on the resource, with a name only when it has one. */
export interface AccessQuestion {
  readonly verb: "patch" | "delete" | "create" | "get";
  readonly target: {
    readonly group: string;
    readonly resource: string;
    readonly namespace: string;
    readonly name?: string;
  };
}

/** One error of a refusal. */
export interface RefusalCause {
  /** The path of the field as the API server writes it; empty when it gives none. */
  readonly field: string;
  readonly message: string;
}

export type WriteOutcome =
  /** Of a kubeconfig alone (SPEC-0022, "The outcomes"): its own words, and what becomes of the confirmation. */
  | ({ readonly state: "told" } & ToldAccess)
  /**
   * `late`: the answer did not say it, the read after it did. Of a create and of its dry run alone: `warnings`, the texts
   * of the header `Warning`, and `answer`, the `spec` that came back, with no uid, since that of a dry run is of no object.
   */
  | {
      readonly state: "accepted";
      readonly late: boolean;
      readonly warnings?: readonly string[];
      readonly answer?: { readonly spec: unknown };
    }
  /** `causes`: of a create and of its dry run alone, equal ones once. */
  | {
      readonly state: "refused";
      readonly code: number;
      readonly message: string;
      readonly causes?: readonly RefusalCause[];
    }
  /** `unanswered`: no answer said that nothing was written, so that it can have been, and changed again after it. */
  | { readonly state: "changed"; readonly now: unknown; readonly unanswered?: true }
  /** The same value, at another index of its list or, with `beside`, next to a guard `toEnter` that kept the write out. */
  | { readonly state: "moved"; readonly beside?: { readonly path: string; readonly now: unknown } }
  /** A 404, another uid, or no item of that name, which `item` then has. */
  | { readonly state: "gone"; readonly item?: string }
  /** `read`: the read after it found the value of before. `sent`: the date that was written for `SERVER_NOW`. */
  | { readonly state: "unknown"; readonly message: string; readonly read: boolean; readonly sent?: string };

/** What the GET of one object by its name found (SPEC-0025, "The class"). */
export type ObjectRead =
  | { readonly state: "found"; readonly object: unknown }
  | { readonly state: "not-found" }
  | { readonly state: "not-read" };

export type WritePermission = "allowed" | "denied" | "not-known";

export type JsonPatchOperation =
  | { readonly op: "test" | "add" | "replace"; readonly path: string; readonly value: unknown }
  | { readonly op: "remove"; readonly path: string };

type FieldChange = Pick<FieldPatch, "path" | "label" | "from" | "to">;

/** Every field that a write changes: its own, then those of `also`. */
export function changesOf(request: FieldPatch): readonly FieldChange[] {
  return [request, ...(request.also ?? [])];
}

/** What stands for the index of an item in the paths of `ALLOWED_WRITES`. */
export const ITEM = "<n>";

/** The item of a list that a write goes through, by its index of the plan and by the name that its guard tests (G2). */
export interface ItemOfList {
  /** The pointer of the list: `/spec/topology/workers/machineDeployments`. */
  readonly list: string;
  readonly index: number;
  readonly name: string;
  /** The rest of the pointer, from the item: `/replicas`. */
  readonly rest: string;
}

/** The item that the path of a write goes through; undefined for one through no list, or with no guard on its name. */
export function itemOf({ path, guards }: Pick<FieldPatch, "path" | "guards">): ItemOfList | undefined {
  for (const { 0: segment, 1: index, index: at } of path.matchAll(/\/(\d+)(?=\/)/g)) {
    const list = path.slice(0, at);
    const name = guards.find((guard) => guard.path === `${list}/${index}/name`)?.value;

    if (typeof name === "string") {
      return { list, index: Number(index), name, rest: path.slice(at + segment.length) };
    }
  }
  return undefined;
}

/** A path with `ITEM` in the place of the index of an item, as `ALLOWED_WRITES` has it. */
export function placeOfPath(path: string): string {
  return path.replaceAll(/\/\d+(?=\/|$)/g, `/${ITEM}`);
}

/** The index of now of the item of that name in a list of an object, by the pointer of the list. */
export function indexOfItem(object: unknown, list: string, name: string): number | undefined {
  const index = listOf(valueAt(object, list)).findIndex((item) => textOf(fieldsOf(item)?.name) === name);

  return index === -1 ? undefined : index;
}

/** The value of a field by its JSON pointer, through the items of a list too; null for one that is not set. */
export function valueAt(object: unknown, path: string): unknown {
  const keys = path
    .split("/")
    .slice(1)
    .map((key) => key.replaceAll("~1", "/").replaceAll("~0", "~"));

  return (
    keys.reduce<unknown>(
      (parent, key) =>
        Array.isArray(parent) ? (/^\d+$/.test(key) ? parent[Number(key)] : undefined) : fieldsOf(parent)?.[key],
      object,
    ) ?? null
  );
}

/** The guard and the path of a field of an item, by the index that the view found: the one place that writes them. */
export function placeOfItem({ list, index, name, rest }: ItemOfList): Pick<FieldPatch, "guards" | "path"> {
  return { guards: [{ path: `${list}/${index}/name`, value: name }], path: `${list}/${index}${rest}` };
}

/** The same write, by another index of its item: that of now, by which the object is read again (G7). */
export function atIndex(request: FieldPatch, { list, index }: ItemOfList, now: number): FieldPatch {
  const item = `${list}/${index}/`;
  const moved = <T extends { readonly path: string }>(field: T): T =>
    field.path.startsWith(item) ? { ...field, path: `${list}/${now}/${field.path.slice(item.length)}` } : field;

  return {
    ...moved(request),
    guards: request.guards.map(moved),
    ...(request.also === undefined ? {} : { also: request.also.map(moved) }),
  };
}

/** The operations of a write: the uid, each guard, the value shown of each field, then every change (G2; SPEC-0019, P1). */
export function jsonPatchOf(request: FieldPatch): readonly JsonPatchOperation[] {
  return [
    uidTestOf(request.target),
    ...request.guards.map(({ path, value }) => ({ op: "test", path, value }) as const),
    // A test with null passes on a field that is not set (K1).
    ...changesOf(request).map(({ path, from }) => ({ op: "test", path, value: from }) as const),
    ...changesOf(request).map(operationOf),
  ];
}

function operationOf({ path, from, to }: FieldChange): JsonPatchOperation {
  if (to === null) return { op: "remove", path };
  return { op: from === null ? "add" : "replace", path, value: to };
}

/** The operations of a dry run: the uid, then an `add` of the value, which also replaces one that is there (G10). */
export function jsonPatchOfCheck(request: FieldPatch): readonly JsonPatchOperation[] {
  return [uidTestOf(request.target), { op: "add", path: request.path, value: request.to }];
}

/** The operations of a mark: the uid, the key or the whole of the annotations as it was, then the change (SPEC-0021). */
export function jsonPatchOfAnnotation(request: AnnotationPatch): readonly JsonPatchOperation[] {
  const { target, key, from, to, bare } = request;
  const annotations = "/metadata/annotations";
  const path = `${annotations}/${key.replaceAll("~", "~0").replaceAll("/", "~1")}`;

  if (to === null) return [uidTestOf(target), { op: "test", path, value: from }, { op: "remove", path }];
  // Under annotations that are not there a test fails, with null too, and so does an add (SPEC-0021, K2).
  if (bare) {
    return [
      uidTestOf(target),
      { op: "test", path: annotations, value: null },
      { op: "add", path: annotations, value: { [key]: to } },
    ];
  }
  return [uidTestOf(target), { op: "test", path, value: from }, { op: "add", path, value: to }];
}

/** The body of a DELETE: its policy and its precondition are in it, since a query beside a body is ignored. */
export function deleteOptionsOf({ target }: DeleteRequest): Readonly<Record<string, unknown>> {
  return {
    kind: "DeleteOptions",
    apiVersion: "v1",
    propagationPolicy: "Background",
    preconditions: { uid: target.uid },
  };
}

const BODY_MEMBERS: readonly string[] = ["apiVersion", "kind", "metadata", "spec"];
const METADATA_MEMBERS: readonly string[] = ["name", "namespace", "labels"];

/** Why the body of a create may not be sent: off its target, or with a member that `ObjectBody` has not (G9). */
export function bodyProblemOf({ target, body }: ObjectCreate): string | undefined {
  // Read as what it may be when it is sent, whatever its type says.
  const sent = fieldsOf(body) ?? {};
  const metadata = fieldsOf(sent.metadata) ?? {};
  const strays = [
    ...Object.keys(sent).filter((member) => !BODY_MEMBERS.includes(member)),
    ...Object.keys(metadata)
      .filter((member) => !METADATA_MEMBERS.includes(member))
      .map((member) => `metadata.${member}`),
  ];

  if (strays.length > 0) return `a new object may not hold ${strays.join(", ")}`;

  const off = [
    { member: "apiVersion", has: sent.apiVersion, wanted: `${target.group}/${target.version}` },
    { member: "kind", has: sent.kind, wanted: target.kind },
    { member: "metadata.name", has: metadata.name, wanted: target.name },
    { member: "metadata.namespace", has: metadata.namespace, wanted: target.namespace },
  ].filter(({ has, wanted }) => has !== wanted);

  if (off.length > 0) return `not that of the target: ${off.map(({ member }) => member).join(", ")}`;
  return fieldsOf(sent.spec) === undefined ? "it has no spec" : undefined;
}

/** Whether an object has every value that was sent: a member more, or an item more at the end of a list, is a default. */
export function holdsEveryValue(sent: unknown, found: unknown): boolean {
  if (Array.isArray(sent)) {
    return Array.isArray(found) && sent.every((item, index) => holdsEveryValue(item, found[index]));
  }
  if (typeof sent !== "object" || sent === null) return sent === found;
  if (typeof found !== "object" || found === null || Array.isArray(found)) return false;
  return Object.entries(sent).every(
    ([key, value]) => Object.hasOwn(found, key) && holdsEveryValue(value, (found as Record<string, unknown>)[key]),
  );
}

/** The texts of a header `Warning`, one for each: `299 - "<text>"`, joined with a comma (SPEC-0024, F14). */
export function warningsOf(header: string | null): readonly string[] {
  // The text ends at the first quote that no backslash escapes, so that a comma inside it separates nothing.
  const texts = (header ?? "").matchAll(/\b\d{3}\s+\S+\s+"((?:[^"\\]|\\.)*)"/g);

  return Array.from(texts, ([, text = ""]) => text.replace(/\\(.)/g, "$1"));
}

/** The causes of a refusal, from the `Status` in its body, equal ones once (SPEC-0024, F15, P9). */
export function causesOf(status: unknown): readonly RefusalCause[] {
  const causes = listOf(fieldsOf(fieldsOf(status)?.details)?.causes).map((entry) => ({
    field: textOf(fieldsOf(entry)?.field) ?? "",
    message: textOf(fieldsOf(entry)?.message) ?? "",
  }));

  return causes.filter(
    ({ field, message }, index) =>
      (field !== "" || message !== "") &&
      causes.findIndex((other) => other.field === field && other.message === message) === index,
  );
}

/** What G6 asks for a write: a mark is a patch, and a create has no name (SPEC-0024, P14). */
export function questionOf({ verb, target }: WriteRequest): AccessQuestion {
  const { group, resource, namespace, name } = target;

  if (verb === "create") return { verb, target: { group, resource, namespace } };
  if (verb === "kubeconfig") return { verb: "get", target: { group, resource, namespace, name } };
  return { verb: verb === "annotate" ? "patch" : verb, target: { group, resource, namespace, name } };
}

/** The value of before of a write, null for one that has none: a deletion or a create. */
export function fromOf(request: WriteRequest): FieldPatch["from"] {
  return request.verb === "patch" || request.verb === "annotate" ? request.from : null;
}

/** Whether a write would leave the object as it is when its value is `value` (G1): never so of a deletion or a create. */
export function changesNothing(request: WriteRequest, value: FieldPatch["from"]): boolean {
  switch (request.verb) {
    case "patch":
      return request.to === value;
    case "annotate":
      // The project looks at whether the key is there, and at no value (SPEC-0021, "What is written").
      return (request.to === null) === (value === null);
    default:
      return false;
  }
}

// The same name can be another object by now: its uid cannot.
function uidTestOf(target: WriteTarget): JsonPatchOperation {
  return { op: "test", path: "/metadata/uid", value: target.uid };
}

export interface WriteLine {
  /** `PATCH Cluster default/md`. */
  readonly request: string;
  /** `spec.topology.workers.machineDeployments[md-0].replicas: 3 -> 5`; none of a deletion or a create. */
  readonly field?: string;
  /** The lines of the other fields of the same request. */
  readonly also?: readonly string[];
}

const METHODS = { patch: "PATCH", annotate: "PATCH", delete: "DELETE", create: "POST" } as const;

/** The line of a write in the confirmation (G4). */
export function writeLineOf(request: WriteRequest): WriteLine {
  // Its lines are those of its spec: a removal sends nothing to a cluster (SPEC-0022).
  if (request.verb === "kubeconfig") return { request: request.lines[0] ?? "", field: request.lines[1] };

  const { kind, namespace, name } = request.target;
  const line = `${METHODS[request.verb]} ${kind} ${namespace}/${name}`;

  if (request.verb === "delete" || request.verb === "create") return { request: line };
  if (request.verb === "annotate") {
    const { key, from, to } = request;

    return { request: line, field: fieldLineOf({ label: `metadata.annotations[${key}]`, from, to }) };
  }
  return {
    request: line,
    field: fieldLineOf(request),
    ...(request.also === undefined ? {} : { also: request.also.map(fieldLineOf) }),
  };
}

function fieldLineOf({ label, from, to }: Omit<FieldChange, "path">): string {
  return `${label}: ${valueWordsOf(from)} -> ${valueWordsOf(to)}`;
}

/** The value of a field in a sentence or in the line of a write. */
export function valueWordsOf(value: unknown): string {
  if (value === null || value === undefined) return "not set";
  if (value === SERVER_NOW) return RESTART_WORDS.now;
  // A mark is set with an empty text, which is not "not set" (SPEC-0021).
  if (value === "") return '""';
  return typeof value === "object" ? JSON.stringify(value) : String(value);
}

/** What the views say of an outcome: the words of the extension, then those of the API server as they came. */
export interface OutcomeWords {
  readonly words: string;
  readonly message?: string;
}

/** What the confirmation shows of a write, by which its outcome is said. */
export interface ShownOfWrite {
  readonly kind: string;
  /** The value of before. */
  readonly from: FieldPatch["from"];
  /** Of a patch, the value asked: the words of a date are not those of a number (SPEC-0020, P8). */
  readonly to?: FieldPatch["to"];
  /** A patch of a field when it is absent. */
  readonly verb?: WriteRequest["verb"];
  /** `default/demo`. */
  readonly address?: string;
  /** Of a mark: whether it is taken off. */
  readonly takenOff?: boolean;
  readonly noun?: FieldPatch["noun"];
}

export function shownOf(request: WriteRequest): ShownOfWrite {
  const { kind, namespace, name } = request.target;

  return {
    kind,
    from: fromOf(request),
    to: request.verb === "patch" ? request.to : undefined,
    verb: request.verb,
    address: `${namespace}/${name}`,
    takenOff: request.verb === "annotate" && request.to === null,
    ...(request.verb === "patch" && request.noun !== undefined ? { noun: request.noun } : {}),
  };
}

/** The words of a refusal told after a close by an action that repeats no message (SPEC-0024, "The notification"). */
export function quietRefusalOf(request: WriteRequest): string {
  const { kind, namespace, name } = request.target;

  return `The ${kind} ${namespace}/${name} was refused, and nothing was written.`;
}

/**
 * The words of each outcome but an accepted one, whose words are those of the action (SPEC-0018, "The confirmation").
 * `shown` is what the confirmation shows.
 */
export function outcomeWordsOf(
  outcome: Exclude<WriteOutcome, { readonly state: "accepted" }>,
  shown: ShownOfWrite,
): OutcomeWords {
  switch (outcome.state) {
    case "gone":
      if (outcome.item !== undefined) {
        return { words: `The entry ${outcome.item} is not in the topology of the Cluster any more.` };
      }
      return { words: `The ${shown.kind} is not there any more.` };
    case "changed":
      if (shown.verb === "annotate") return { words: changedMarkWordsOf(outcome.now, shown) };
      if (shown.to === SERVER_NOW) return { words: changedDateWordsOf(outcome.now) };
      return {
        words: `This ${shown.noun ?? "number"} changed while you were here: it was ${valueWordsOf(shown.from)} and is now ${valueWordsOf(outcome.now)}.`,
      };
    case "moved":
      if (outcome.beside?.path === "/spec/paused" && outcome.beside.now === true) {
        return { words: `The ${shown.kind} was paused meanwhile, and nothing was written.` };
      }
      if (shown.verb === "annotate" || outcome.beside !== undefined) {
        return {
          words: `The ${shown.kind} changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.`,
        };
      }
      return {
        words:
          "The list in the topology changed meanwhile, and nothing was written. Send it again, or open the page again if this comes back.",
      };
    case "told":
      return withMessage(outcome.words, outcome.message ?? "");
    case "refused":
      return withMessage("The API server refused this. Nothing was written.", outcome.message);
    case "unknown":
      return withMessage(unknownWordsOf(outcome.read, shown), outcome.message);
  }
}

// A mark is there or not, whatever its value (SPEC-0021, "What is written").
function changedMarkWordsOf(now: unknown, { takenOff }: ShownOfWrite): string {
  if (now === null || now === undefined) return "Somebody took the mark off meanwhile.";
  return takenOff === true ? "Somebody set this mark again meanwhile." : "Somebody marked it meanwhile.";
}

function changedDateWordsOf(now: unknown): string {
  return now === null || now === undefined ? RESTART_WORDS.takenAway : RESTART_WORDS.changed(valueWordsOf(now));
}

// `read`: the read after it found the object as it was, or nothing in the place of a new one.
function unknownWordsOf(read: boolean, shown: ShownOfWrite): string {
  const { kind, verb, address } = shown;

  switch (verb) {
    case "delete":
    case "annotate":
      return `The cluster did not say whether it was done${read ? `, and the ${kind} is as it was` : ""}. The request may still arrive: look at it before you send it again.`;
    case "create":
      return `The cluster did not say whether it was created${read ? `, and there is no ${kind} ${address} now` : ""}. The request may still arrive: look at the list before you send again, under another name too.`;
    default:
      return `The cluster did not say whether it was written${read ? stillWordsOf(shown) : ""}. The request may still arrive: look at the object before you send it again.`;
  }
}

function stillWordsOf({ from, to }: ShownOfWrite): string {
  if (to === SERVER_NOW) return `, ${RESTART_WORDS.stillThere}`;
  return from === null ? ", and the field is still not set" : `, and the object still has ${valueWordsOf(from)}`;
}

function withMessage(words: string, message: string): OutcomeWords {
  return message === "" ? { words } : { words, message };
}
