// The one module that writes to the cluster (SPEC-0018, G8): each write, dry run and question about a permission goes
// through it, and it sends only what `ALLOWED_WRITES` holds. Beside them it reads the object of a write whose answer
// did not say what came of it (G7), one ClusterClass by its name (SPEC-0025), and nothing else.
// `src/renderer/read-only.test.ts` holds it to that.

import { Renderer } from "@freelensapp/extensions";
import {
  droppedAnswerOf,
  KUBECONFIG_CHANNEL,
  kubeconfigOutcomeOf,
  secretNameOf,
} from "../../common/kubeconfig/messages";
import { toldOf } from "../../common/views/cluster-access";
import { fieldsOf, textOf } from "../../common/views/objects";
import {
  atIndex,
  bodyProblemOf,
  causesOf,
  changesNothing,
  changesOf,
  deleteOptionsOf,
  holdsEveryValue,
  ITEM,
  indexOfItem,
  itemOf,
  jsonPatchOf,
  jsonPatchOfAnnotation,
  jsonPatchOfCheck,
  placeOfPath,
  questionOf,
  SERVER_NOW,
  valueAt,
  warningsOf,
} from "../../common/views/write-requests";
import { hearServerDate, serverNow } from "./server-clock";

import type {
  DroppedAnswer,
  DroppedQuestion,
  KubeconfigAct,
  KubeconfigRequest,
} from "../../common/kubeconfig/messages";
import type { Fields } from "../../common/views/objects";
import type {
  AccessQuestion,
  AnnotationPatch,
  CheckRequest,
  DeleteRequest,
  FieldPatch,
  JsonPatchOperation,
  KubeconfigWrite,
  NewTarget,
  ObjectCreate,
  ObjectRead,
  RefusalCause,
  WriteOutcome,
  WritePermission,
  WriteRequest,
  WriteTarget,
} from "../../common/views/write-requests";

export type AllowedWrite =
  /**
   * `checkOnly`: sent as a dry run alone, so that `sendWrite` throws on it (SPEC-0025, "The requests"). `to`: the values
   * that the field may take, null for one that is taken away; any value when there is no list.
   */
  | {
      readonly verb: "patch";
      readonly group: string;
      readonly resource: string;
      readonly path: string;
      readonly checkOnly?: true;
      readonly to?: readonly FieldPatch["to"][];
    }
  | { readonly verb: "annotate"; readonly group: string; readonly resource: string; readonly key: string }
  | { readonly verb: "delete" | "create"; readonly group: string; readonly resource: string }
  | {
      readonly verb: "kubeconfig";
      readonly group: string;
      readonly resource: string;
      readonly act: KubeconfigAct;
    };

/** What the extension may write, by verb, resource and field. The check of Safety holds it to a list of its own. */
export const ALLOWED_WRITES: readonly AllowedWrite[] = [
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/replicas" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinesets", path: "/spec/replicas" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinepools", path: "/spec/replicas" },
  // The number in the topology of a Cluster, `<n>` the index of an entry found by its name (SPEC-0018, P3, G2).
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
  // The number of a control plane; of another provider under the limits of `isOnLine`.
  {
    verb: "patch",
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    path: "/spec/replicas",
  },
  { verb: "patch", group: "*", resource: "*", path: "/spec/replicas" },
  // The pause of a Cluster (SPEC-0019, P1): the annotation is only ever taken away.
  { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/paused", to: [true, null] },
  {
    verb: "patch",
    group: "cluster.x-k8s.io",
    resource: "clusters",
    path: "/metadata/annotations/cluster.x-k8s.io~1paused",
    to: [null],
  },
  // The pause of the rollouts of a MachineDeployment (SPEC-0019, P7).
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/paused", to: [true, null] },
  // The date of a restart, where no topology sets it (SPEC-0020, P2).
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/rollout/after" },
  {
    verb: "patch",
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    path: "/spec/rollout/after",
  },
  // The same date where the topology of the Cluster sets it, `<n>` the index of an entry found by its name.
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
  // A Cluster, with what the project deletes after it (SPEC-0026, P3).
  { verb: "delete", group: "cluster.x-k8s.io", resource: "clusters" },
  // A Machine, by its uid (SPEC-0021, P3).
  { verb: "delete", group: "cluster.x-k8s.io", resource: "machines" },
  // The three marks of a Machine, one annotation each (SPEC-0021, P3).
  { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/delete-machine" },
  { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/remediate-machine" },
  { verb: "annotate", group: "cluster.x-k8s.io", resource: "machines", key: "cluster.x-k8s.io/skip-remediation" },
  // What main does with the kubeconfig of a Cluster: none of them writes to a cluster (SPEC-0022).
  { verb: "kubeconfig", group: "", resource: "secrets", act: "add" },
  { verb: "kubeconfig", group: "", resource: "secrets", act: "save" },
  { verb: "kubeconfig", group: "", resource: "secrets", act: "remove" },
  { verb: "kubeconfig", group: "", resource: "secrets", act: "open" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "clusters", path: "/spec/topology/version" },
  {
    verb: "patch",
    group: "controlplane.cluster.x-k8s.io",
    resource: "kubeadmcontrolplanes",
    path: "/spec/version",
    checkOnly: true,
  },
  // The control plane of another provider, under the limits of `isOnLine`: for its check alone.
  { verb: "patch", group: "*", resource: "*", path: "/spec/version", checkOnly: true },
  // A new Cluster, whole, with its dry run (SPEC-0024, P2).
  { verb: "create", group: "cluster.x-k8s.io", resource: "clusters" },
];

// The client of the host has no limit of time of its own (H4).
const WRITE_SECONDS = 30;
const QUESTION_SECONDS = 5;
// Main has 30 seconds of its own for the Secret (SPEC-0022, "The requests").
const MAIN_SECONDS = 45;

const ACCESS_REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";

/**
 * Sends one write, once, and says what came of it. Its promise never rejects; it throws on a write off the list, on one
 * that the list has as a check alone, on a new object whose body is not that of its target, and on a write with no uid.
 */
export function sendWrite(request: WriteRequest): Promise<WriteOutcome> {
  if (assertAllowed(request).some((lines) => lines.every((line) => line.verb === "patch" && line.checkOnly === true))) {
    throw new Error(`Only a check in ALLOWED_WRITES: ${wordsOf(request)}`);
  }
  assertSound(request);
  switch (request.verb) {
    case "patch":
      return outcomeOfDated(request);
    case "annotate":
      return outcomeOfMark(request);
    case "delete":
      return outcomeOfDelete(request);
    case "create":
      return outcomeOfCreate(request);
    case "kubeconfig":
      return toldByMain(request);
  }
}

/**
 * Reads, once, the object that a create may have made, after an answer that said nothing (SPEC-0024, "The requests"):
 * `accepted`, late, when it holds every value that was sent; `refused` with the 409 of a name that is taken; else
 * `unknown`, whose `read` says whether nothing is there. Its promise never rejects; it throws on a write off the list.
 */
export function lookFor(request: ObjectCreate, signal: AbortSignal): Promise<WriteOutcome> {
  assertAllowed(request);
  return lookOf(request, signal);
}

/**
 * The same write with `dryRun=All`: nothing is stored (G10). A 4xx is `refused`, a 404 too, with its code and its
 * message, by which the confirmation tells a refusal from a check that was not made; the rest is `unknown`. Its promise
 * never rejects; it throws on a write off the list, on a new object whose body is not that of its target, on a patch
 * with no uid, and on a deletion, which has no dry run here: with a body the API server ignores the one of the query,
 * and deletes (SPEC-0021, K1).
 */
export function checkWrite(request: CheckRequest, signal: AbortSignal): Promise<WriteOutcome> {
  assertAllowed(request);
  switch (request.verb) {
    case "patch":
      assertSound(request);
      return checkOf(datedOf(request), signal);
    case "create":
      assertSound(request);
      return create(request, { dryRun: "All" }, QUESTION_SECONDS, signal);
    default:
      throw new Error(`No dry run: ${wordsOf(request)}`);
  }
}

/**
 * Asks the API server whether the user may send the write (G6). A question that is refused, stopped or not answered in
 * time is `not-known`. Its promise never rejects; it throws on a write off the list.
 */
export function mayWrite(request: WriteRequest, signal: AbortSignal): Promise<WritePermission> {
  assertAllowed(request);
  // To remove a file of this computer and to open an entry ask nothing of a cluster (SPEC-0022, P12, P15).
  if (request.verb === "kubeconfig" && !READING_ACTS.includes(request.message.act)) return Promise.resolve("allowed");
  return permissionOf(questionOf(request), signal);
}

/**
 * The question of `mayWrite` for an action that asks it before it has a write, by its verb and its resource alone. It
 * throws on a verb of a resource that no line of the list has.
 */
export function mayDo(question: AccessQuestion, signal: AbortSignal): Promise<WritePermission> {
  const { verb, target } = question;
  const allowed = ALLOWED_WRITES.some(
    (line) =>
      // An annotation is a patch for the API server.
      (line.verb === "annotate" ? "patch" : line.verb) === verb &&
      line.group === target.group &&
      line.resource === target.resource,
  );

  if (!allowed) throw new Error(`Not in ALLOWED_WRITES: ${verb} ${target.resource}.${target.group}`);
  return permissionOf(question, signal);
}

/** The channel of the extension to its main process, made as the extension starts (SPEC-0022, H7). */
export class MainChannel extends Renderer.Ipc {}

// The acts for which main reads the Secret.
const READING_ACTS: readonly KubeconfigAct[] = ["add", "save"];

/** What `sendWrite` hands to main for a message, with what its confirmation says (SPEC-0022, "The modules"). */
export function kubeconfigWriteOf(
  message: KubeconfigRequest,
  { lines, entry, updating }: Pick<KubeconfigWrite, "lines" | "entry" | "updating">,
): KubeconfigWrite {
  const { namespace, name, uid } = message;

  return {
    verb: "kubeconfig",
    target: { group: "", version: "v1", resource: "secrets", kind: "Secret", namespace, name: secretNameOf(name), uid },
    message,
    lines,
    entry,
    updating,
  };
}

/**
 * `sendWrite` for what only main does, where the confirmation of the extension is not: the menu of the catalog, which
 * asks by the dialog of the host, and the button that opens an entry (SPEC-0022, P13, P15). It takes no write to a
 * cluster.
 */
export function tellMain(request: KubeconfigWrite): Promise<WriteOutcome> {
  assertAllowed(request);
  return toldByMain(request);
}

/**
 * Which clusters main dropped as it started (SPEC-0022, P8), or `undefined` when main does not answer. Its promise
 * never rejects.
 */
export async function askDropped(): Promise<DroppedAnswer | undefined> {
  return droppedAnswerOf(await answerOfMain({ verb: "kubeconfig", act: "dropped" }, MAIN_SECONDS));
}

// The outcome of main, in the words of its spec. The dialog of the system can stay open, so a save has no limit.
async function toldByMain({ message, target, entry, updating }: KubeconfigWrite): Promise<WriteOutcome> {
  const answer = await answerOfMain(message, message.act === "save" ? undefined : MAIN_SECONDS);
  const outcome = kubeconfigOutcomeOf(answer) ?? { state: "no-answer", of: "freelens" };

  return { state: "told", ...toldOf(outcome, { act: message.act, name: entry, secret: target.name, updating }) };
}

// Hands a message to main, once, and nothing of the write around it (P3): `undefined` when main refused it, whose words
// Electron made and nobody passes on, or did not answer in time.
async function answerOfMain(message: KubeconfigRequest | DroppedQuestion, seconds?: number): Promise<unknown> {
  let timer: ReturnType<typeof setTimeout> | undefined;

  try {
    const answer = MainChannel.getInstance().invoke(KUBECONFIG_CHANNEL, message);

    if (seconds === undefined) return await answer;

    const late = new Promise<undefined>((resolve) => {
      timer = setTimeout(() => resolve(undefined), seconds * 1000);
    });

    return await Promise.race([answer, late]);
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Reads one ClusterClass by its name, for the upgrade of a Cluster whose view did not read it (SPEC-0025, "The class"):
 * one GET, answered within 5 seconds or `not-read`, with no watch. Its promise never rejects.
 */
export async function readClusterClass(
  { namespace, name }: { readonly namespace: string; readonly name: string },
  signal: AbortSignal,
): Promise<ObjectRead> {
  const target = {
    group: "cluster.x-k8s.io",
    version: "v1beta2",
    resource: "clusterclasses",
    kind: "ClusterClass",
    namespace,
    name,
  };

  try {
    const object = await within(QUESTION_SECONDS, (limited) => readObject(target, limited), signal);

    if (object === "none") return { state: "not-found" };
    return object === "not-read" ? { state: "not-read" } : { state: "found", object };
  } catch {
    // It was stopped before it left.
    return { state: "not-read" };
  }
}

// The lines of the list that have the write, for each field that it changes.
function assertAllowed(request: WriteRequest): readonly (readonly AllowedWrite[])[] {
  const { verb, target } = request;
  const changes: readonly { readonly path: string; readonly to: FieldPatch["to"] | undefined }[] =
    request.verb === "patch"
      ? changesOf(request).map((change) => ({ path: placeOfChange(change.path, request), to: change.to }))
      : [{ path: placeOf(request), to: undefined }];

  return changes.map(({ path, to }) => {
    const lines = ALLOWED_WRITES.filter(
      (line) =>
        line.verb === verb &&
        isOnLine(line, target) &&
        placeOf(line) === path &&
        (line.verb !== "patch" || line.to === undefined || (to !== undefined && line.to.includes(to))),
    );

    if (lines.length === 0) {
      throw new Error(`Not in ALLOWED_WRITES: ${verb} ${target.resource}.${target.group} ${path}`.trimEnd());
    }
    return lines;
  });
}

// The place of a field on the list, with no index. A field of an item that no guard names is on no line: by its index
// alone the write could reach another item (SPEC-0018, G2).
function placeOfChange(path: string, { guards }: FieldPatch): string {
  const place = placeOfPath(path);

  return !place.includes(ITEM) || itemOf({ path, guards }) !== undefined ? place : `${path}, whose item has no name`;
}

// A body off its target, or with more than `ObjectBody` has, is a defect of the code, as a write off the list is (G9).
// So is a write with no uid, whatever its type says: a DELETE would leave with no precondition, on whatever has the name.
function assertSound(request: WriteRequest): void {
  if (request.verb === "create") {
    const problem = bodyProblemOf(request);

    if (problem !== undefined) throw new Error(`Not the body of ${wordsOf(request)}: ${problem}`);
  } else if ((textOf(request.target.uid) ?? "") === "") throw new Error(`No uid: ${wordsOf(request)}`);
}

function wordsOf(request: WriteRequest): string {
  return `${request.verb} ${request.target.resource}.${request.target.group} ${placeOf(request)}`.trimEnd();
}

// Whether a line of the list is of the resource of a target. "*" stands for the control plane of another provider, whose
// group nobody can list: one with a dot, neither the core group of the project nor that of its bootstrap, and none of
// Kubernetes, `k8s.io` and `x-k8s.io`, but for those of the providers (SPEC-0018, "The modules"). That it is a control
// plane is held by who takes it from the reference of the Cluster alone.
function isOnLine(line: AllowedWrite, { group, resource }: Pick<WriteTarget, "group" | "resource">): boolean {
  if (line.group !== "*") return line.group === group && line.resource === resource;
  return (
    group.includes(".") &&
    group !== "cluster.x-k8s.io" &&
    group !== "bootstrap.cluster.x-k8s.io" &&
    (!/(^|[.-])k8s\.io$/.test(group) || group.endsWith(".cluster.x-k8s.io"))
  );
}

// The field or the annotation of a write; none of one on the whole object.
function placeOf(write: WriteRequest | AllowedWrite): string {
  if (write.verb === "patch") return write.path;
  if (write.verb === "kubeconfig") return "act" in write ? write.act : write.message.act;
  return write.verb === "annotate" ? write.key : "";
}

// The date of the click by the clock of the API server, made once, so that the request and the read after it have the
// same (SPEC-0020, P3): truncated to the second, never rounded, since a date that is ahead of that clock holds the
// restart.
function datedOf(request: FieldPatch): FieldPatch {
  if (request.to !== SERVER_NOW) return request;
  return { ...request, to: `${new Date(serverNow()).toISOString().slice(0, 19)}Z` };
}

async function outcomeOfDated(request: FieldPatch): Promise<WriteOutcome> {
  const dated = datedOf(request);
  const outcome = await outcomeOf(dated);

  // The confirmation knows the date that was sent by this alone, when nobody could tell whether it arrived.
  return outcome.state === "unknown" && dated !== request ? { ...outcome, sent: String(dated.to) } : outcome;
}

async function outcomeOf(request: FieldPatch): Promise<WriteOutcome> {
  const failure = await patch(request.target, jsonPatchOf(request), {}, WRITE_SECONDS);

  if (failure === undefined) return { state: "accepted", late: false };
  if (failure.code === 404) return { state: "gone" };
  // A 422 is an item that moved or a value that changed as well as a refusal, with the same words (K1): the object tells
  // them apart.
  if (isRefusal(failure) && failure.code !== 422) return { state: "refused", ...failure };

  const read = await readAgain(request);

  if (read === "gone") return { state: "gone" };
  if (read !== "not-read") {
    // An item by its name, wherever it is by now, and in its own list alone.
    const item = itemOf(request);
    const index = item === undefined ? undefined : indexOfItem(read.object, item.list, item.name);

    if (item !== undefined && index === undefined) return { state: "gone", item: item.name };

    const now = item === undefined || index === undefined ? request : atIndex(request, item, index);

    if (isWritten(now, read.object)) return { state: "accepted", late: true };
    if (!isAsBefore(now, read.object)) return changedTo(valueAt(read.object, now.path), failure);
    if (isRefusal(failure)) {
      const beside = keptOutBy(now, read.object);

      if (beside !== undefined) return { state: "moved", beside };
      // The value is that of before: the 422 is of the test of the name.
      if (index !== item?.index) return { state: "moved" };
    }
  }
  return isRefusal(failure)
    ? { state: "refused", ...failure }
    : { state: "unknown", message: failure.message, read: read !== "not-read" };
}

// Another value than the one shown and the one asked. After no answer the write can have arrived before it.
function changedTo(now: unknown, failure: Failure): WriteOutcome {
  return { state: "changed", now, ...(isRefusal(failure) ? {} : { unanswered: true }) };
}

async function checkOf(request: FieldPatch, signal: AbortSignal): Promise<WriteOutcome> {
  const failure = await patch(request.target, jsonPatchOfCheck(request), { dryRun: "All" }, QUESTION_SECONDS, signal);

  if (failure === undefined) return { state: "accepted", late: false };
  return isRefusal(failure)
    ? { state: "refused", ...failure }
    : { state: "unknown", message: failure.message, read: false };
}

// The outcome of a mark (SPEC-0021, "What is written"): the project looks at whether the key is there, and at no value.
async function outcomeOfMark(request: AnnotationPatch): Promise<WriteOutcome> {
  const { target, key, from, to, bare } = request;
  const failure = await patch(target, jsonPatchOfAnnotation(request), {}, WRITE_SECONDS);

  if (failure === undefined) return { state: "accepted", late: false };
  if (failure.code === 404) return { state: "gone" };
  if (isRefusal(failure) && failure.code !== 422) return { state: "refused", ...failure };

  const object = await readObject(target);

  if (object === "none") return { state: "gone" };
  if (object !== "not-read") {
    if (uidOf(object) !== target.uid) return { state: "gone" };

    const annotations = fieldsOf(fieldsOf(object.metadata)?.annotations);
    const value = textOf(annotations?.[key]) ?? null;

    if (changesNothing(request, value)) return { state: "accepted", late: true };
    if (to === null && value !== from) return changedTo(value, failure);
    // The annotations came or went as a whole, so that the 422 is of the operations and not of the mark.
    if (isRefusal(failure) && (annotations === undefined) !== bare) return { state: "moved" };
  }
  return isRefusal(failure)
    ? { state: "refused", ...failure }
    : { state: "unknown", message: failure.message, read: object !== "not-read" };
}

// The outcome of a deletion (SPEC-0021, "What is written"). A 409 is another uid, or a conflict of the storage: the
// object tells them apart.
async function outcomeOfDelete(request: DeleteRequest): Promise<WriteOutcome> {
  const { target } = request;
  const failure = await erase(request);

  if (failure === undefined) return { state: "accepted", late: false };
  if (failure.code === 404) return { state: "gone" };
  if (isRefusal(failure) && failure.code !== 409 && failure.code !== 422) return { state: "refused", ...failure };

  const object = await readObject(target);

  if (object !== "not-read") {
    if (object === "none" || uidOf(object) !== target.uid) {
      return failure.code === 409 ? { state: "gone" } : { state: "accepted", late: true };
    }
    if (textOf(fieldsOf(object.metadata)?.deletionTimestamp) !== undefined) return { state: "accepted", late: true };
  }
  return isRefusal(failure)
    ? { state: "refused", ...failure }
    : { state: "unknown", message: failure.message, read: object !== "not-read" };
}

// The outcome of a create (SPEC-0024, "The requests"). A 4xx says it, a 422 too, since a POST has no `test`.
async function outcomeOfCreate(request: ObjectCreate): Promise<WriteOutcome> {
  const said = await create(request, {}, WRITE_SECONDS);

  if (said.state !== "unknown") return said;

  const found = await lookOf(request);

  return found.state === "unknown" ? { ...found, message: said.message } : found;
}

async function lookOf({ target, body }: ObjectCreate, stop?: AbortSignal): Promise<WriteOutcome> {
  const object = await readObject(target, stop);

  if (object === "none" || object === "not-read") return { state: "unknown", message: "", read: object === "none" };
  if (holdsEveryValue(body, object)) {
    return { state: "accepted", late: true, warnings: [], answer: { spec: object.spec } };
  }
  return {
    state: "refused",
    code: 409,
    message: "",
    causes: [nameTaken(`A ${target.kind} with this name exists already in ${target.namespace}.`)],
  };
}

// The API server gives a 409 no cause of its own: the form shows this one at the name, as any other.
function nameTaken(message: string): RefusalCause {
  return { field: "metadata.name", message };
}

async function permissionOf({ verb, target }: AccessQuestion, signal: AbortSignal): Promise<WritePermission> {
  const { group, resource, namespace, name } = target;

  try {
    const review = await within(
      QUESTION_SECONDS,
      (limited) =>
        clientOfFrame().post(
          ACCESS_REVIEWS,
          {
            data: {
              apiVersion: "authorization.k8s.io/v1",
              kind: "SelfSubjectAccessReview",
              spec: { resourceAttributes: { verb, group, resource, namespace, name } },
            },
          },
          { signal: limited },
        ),
      signal,
    );
    const allowed = fieldsOf(fieldsOf(review)?.status)?.allowed;

    if (typeof allowed === "boolean") return allowed ? "allowed" : "denied";
  } catch {
    // The API server decides when the write is sent.
  }
  return "not-known";
}

interface Failure {
  /** Of the API server or of a proxy before it; absent when no answer came. */
  readonly code?: number;
  readonly message: string;
}

function isRefusal(failure: Failure): failure is Failure & { readonly code: number } {
  return failure.code !== undefined && failure.code >= 400 && failure.code < 500;
}

// Sends the operations once, and gives why they were not accepted, if they were not.
async function patch(
  target: WriteTarget,
  operations: readonly JsonPatchOperation[],
  query: { readonly dryRun?: "All" },
  seconds: number,
  stop?: AbortSignal,
): Promise<Failure | undefined> {
  try {
    const answer = await within(
      seconds,
      (signal) =>
        clientOfFrame().patch(
          pathOf(target),
          { data: [...operations], query },
          // In lower case, as the client has its own: another case would be a second header.
          { headers: { "content-type": "application/json-patch+json" }, signal },
        ),
      stop,
    );

    // The client takes an empty body, and one that is no JSON, for a success too.
    return uidOf(answer) === target.uid ? undefined : { message: "the answer does not hold the object" };
  } catch (error) {
    return failureOf(error);
  }
}

// Deletes the object once, and gives why it was not accepted, if it was not. Its options are in the body, and nothing is
// in the query, which the API server ignores beside a body (SPEC-0021, K1).
async function erase(request: DeleteRequest): Promise<Failure | undefined> {
  const { target } = request;

  try {
    const answer = fieldsOf(
      await within(WRITE_SECONDS, (signal) =>
        clientOfFrame().del(pathOf(target), { data: deleteOptionsOf(request) }, { signal }),
      ),
    );
    // An object with no finalizer is gone at once, and the answer is a `Status` in its place.
    const erased = answer?.kind === "Status" && answer.status === "Success";

    return erased || uidOf(answer) === target.uid ? undefined : { message: "the answer does not hold the object" };
  } catch (error) {
    return failureOf(error);
  }
}

// Sends the new object once, or its dry run, and gives what the answer says: `unknown` when it says nothing. The answer
// comes whole, since the client keeps of a refusal neither its causes nor the warnings (SPEC-0024, H1). No body is
// logged, and the uid stays here: that of a dry run is of no object.
async function create(
  { target, body }: ObjectCreate,
  query: { readonly dryRun?: "All" },
  seconds: number,
  stop?: AbortSignal,
): Promise<WriteOutcome> {
  try {
    const { code, warning, text } = await within(
      seconds,
      async (signal) => {
        const response = await clientOfFrame().getResponse(
          listPathOf(target),
          { query },
          { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify(body), signal },
        );

        return { code: response.status, warning: response.headers.get("warning"), text: await response.text() };
      },
      stop,
    );
    const answer = fieldsOf(parsed(text));

    if (code >= 200 && code < 300) {
      return fieldsOf(answer?.metadata)?.name === target.name
        ? {
            state: "accepted",
            late: false,
            warnings: warningsOf(warning),
            answer: { spec: answer?.spec },
          }
        : { state: "unknown", message: "the answer does not hold the object", read: false };
    }

    const failure: Failure = { code, message: textOf(answer?.message) ?? text };

    if (!isRefusal(failure)) return { state: "unknown", message: failure.message, read: false };

    const causes = causesOf(answer);

    return {
      state: "refused",
      ...failure,
      causes: code === 409 && causes.length === 0 ? [nameTaken(failure.message)] : causes,
    };
  } catch (error) {
    return { state: "unknown", message: failureOf(error).message, read: false };
  }
}

function parsed(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    // Its error repeats a piece of the text.
    return undefined;
  }
}

// What the cluster has now, read from it and never from a store (G7): `none` after a 404.
async function readObject(target: NewTarget, stop?: AbortSignal): Promise<Fields | "none" | "not-read"> {
  try {
    const object = fieldsOf(
      await within(WRITE_SECONDS, (signal) => clientOfFrame().get(pathOf(target), {}, { signal }), stop),
    );

    return object === undefined || uidOf(object) === undefined ? "not-read" : object;
  } catch (error) {
    return failureOf(error).code === 404 ? "none" : "not-read";
  }
}

// The object of a patch as it is now. A write that goes through a list finds its item there by its name (`outcomeOf`).
async function readAgain({ target }: FieldPatch): Promise<"gone" | "not-read" | { readonly object: Fields }> {
  const object = await readObject(target);

  if (object === "not-read") return "not-read";
  return object === "none" || uidOf(object) !== target.uid ? "gone" : { object };
}

// The guards of a field that is a part of what is written; one with a text is the name of an item of a list, by which it
// was found, and one `toEnter` says nothing of a write that arrived.
function fieldGuardsOf({ guards }: FieldPatch) {
  return guards.filter(({ value, toEnter }) => typeof value !== "string" && toEnter !== true);
}

// The field beside the one written that is not as its guard tested it, for which the API server kept the write out.
function keptOutBy({ guards }: FieldPatch, object: unknown): { path: string; now: unknown } | undefined {
  const guard = guards.find(({ path, value, toEnter }) => toEnter === true && valueAt(object, path) !== value);

  return guard === undefined ? undefined : { path: guard.path, now: valueAt(object, guard.path) };
}

// Whether every field has the value that was asked and every guard still holds: a `false` counts as a field that was
// taken away (SPEC-0019, "The requests").
function isWritten(request: FieldPatch, object: unknown): boolean {
  const orNull = (value: unknown) => (value === false ? null : value);
  const has = (path: string, value: unknown) => orNull(valueAt(object, path)) === orNull(value);

  return (
    changesOf(request).every(({ path, to }) => has(path, to)) &&
    fieldGuardsOf(request).every(({ path, value }) => has(path, value))
  );
}

// Whether every field and every guard is what the request tested: the write was refused, or did not arrive.
function isAsBefore(request: FieldPatch, object: unknown): boolean {
  return (
    changesOf(request).every(({ path, from }) => valueAt(object, path) === from) &&
    fieldGuardsOf(request).every(({ path, value }) => valueAt(object, path) === value)
  );
}

// The client of the cluster of the frame, and of no other (G9); it shows no refusal by itself (H1, H2, H10).
function clientOfFrame() {
  const cluster = Renderer.Catalog.getActiveCluster();

  if (cluster === undefined) throw new Error("this frame has no cluster");

  const client = Renderer.K8sApi.KubeJsonApi.forCluster(cluster.id);
  // Every answer of the API server says its time, a refusal too (SPEC-0020, F14).
  const hear = (_body: unknown, answer: Parameters<typeof hearServerDate>[0]) => {
    try {
      hearServerDate(answer);
    } catch {
      // The client gives what a listener throws for the failure of the request, which it is not.
    }
  };

  client.onData.addListener(hear);
  client.onError.addListener(hear);
  return client;
}

function pathOf(target: NewTarget): string {
  return `${listPathOf(target)}/${encodeURIComponent(target.name)}`;
}

// Where an object is created: the path without its name.
function listPathOf({ group, version, namespace, resource }: NewTarget): string {
  return `/${["apis", group, version, "namespaces", namespace, resource].map(encodeURIComponent).join("/")}`;
}

function uidOf(object: unknown): unknown {
  return fieldsOf(fieldsOf(object)?.metadata)?.uid;
}

// A refusal of the client is no `Error`: it has its words in `toString()` alone (H3).
function failureOf(error: unknown): Failure {
  const code = Renderer.K8sApi.getStatusCode(error);

  return { ...(code === undefined ? {} : { code }), message: error instanceof Error ? error.message : String(error) };
}

// Runs a request until its limit, or until `stop`.
async function within<T>(seconds: number, run: (signal: AbortSignal) => Promise<T>, stop?: AbortSignal): Promise<T> {
  const limit = new AbortController();
  const end = () => limit.abort(new Error("stopped"));
  const timer = setTimeout(() => limit.abort(new Error(`no answer in ${seconds} seconds`)), seconds * 1000);

  stop?.addEventListener("abort", end);
  try {
    if (stop?.aborted) end();
    limit.signal.throwIfAborted();
    return await run(limit.signal);
  } catch (error) {
    // Why it was stopped, whatever the client makes of it.
    throw limit.signal.aborted ? limit.signal.reason : error;
  } finally {
    clearTimeout(timer);
    stop?.removeEventListener("abort", end);
  }
}
