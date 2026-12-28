// The one module that writes to the cluster (SPEC-0018, G8): each write, dry run and question about a permission goes
// through it, and it sends only what `ALLOWED_WRITES` holds. Beside them it reads the object of a write whose answer
// did not say what came of it (G7), and nothing else. `src/renderer/read-only.test.ts` holds it to that.

import { Renderer } from "@freelensapp/extensions";
import { fieldsOf } from "../../common/views/objects";
import { jsonPatchOf, jsonPatchOfCheck } from "../../common/views/write-requests";

import type {
  JsonPatchOperation,
  WriteOutcome,
  WritePermission,
  WriteRequest,
  WriteTarget,
} from "../../common/views/write-requests";

export interface AllowedWrite {
  readonly verb: "patch";
  readonly group: string;
  readonly resource: string;
  readonly path: string;
}

/** What the extension may write, by verb, resource and field. The check of Safety holds it to a list of its own. */
export const ALLOWED_WRITES: readonly AllowedWrite[] = [
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinedeployments", path: "/spec/replicas" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinesets", path: "/spec/replicas" },
  { verb: "patch", group: "cluster.x-k8s.io", resource: "machinepools", path: "/spec/replicas" },
];

// The client of the host has no limit of time of its own (H4).
const WRITE_SECONDS = 30;
const QUESTION_SECONDS = 5;

const ACCESS_REVIEWS = "/apis/authorization.k8s.io/v1/selfsubjectaccessreviews";

/** Sends one write, once, and says what came of it. Its promise never rejects; it throws on a write off the list. */
export function sendWrite(request: WriteRequest): Promise<WriteOutcome> {
  assertAllowed(request);
  return outcomeOf(request);
}

/**
 * The same write with `dryRun=All`: nothing is stored (G10). A 4xx is `refused`, a 404 too, with its code and its
 * message, by which the confirmation tells a refusal from a check that was not made; the rest is `unknown`. Its promise
 * never rejects; it throws on a write off the list.
 */
export function checkWrite(request: WriteRequest, signal: AbortSignal): Promise<WriteOutcome> {
  assertAllowed(request);
  return checkOf(request, signal);
}

/**
 * Asks the API server whether the user may send the write (G6). A question that is refused, stopped or not answered in
 * time is `not-known`. Its promise never rejects; it throws on a write off the list.
 */
export function mayWrite(request: WriteRequest, signal: AbortSignal): Promise<WritePermission> {
  assertAllowed(request);
  return permissionOf(request, signal);
}

function assertAllowed({ verb, target, path }: WriteRequest): void {
  const allowed = ALLOWED_WRITES.some(
    (line) =>
      line.verb === verb && line.group === target.group && line.resource === target.resource && line.path === path,
  );

  if (!allowed) throw new Error(`Not in ALLOWED_WRITES: ${verb} ${target.resource}.${target.group} ${path}`);
}

async function outcomeOf(request: WriteRequest): Promise<WriteOutcome> {
  const failure = await patch(request.target, jsonPatchOf(request), {}, WRITE_SECONDS);

  if (failure === undefined) return { state: "accepted", late: false };
  if (failure.code === 404) return { state: "gone" };
  // A 422 is a value that changed as well as a refusal, with the same words (K1): the object tells them apart.
  if (isRefusal(failure) && failure.code !== 422) return { state: "refused", ...failure };

  const read = await readAgain(request);

  if (read === "gone") return { state: "gone" };
  if (read !== "not-read") {
    if (read.value === request.to) return { state: "accepted", late: true };
    if (read.value !== request.from) return { state: "changed", now: read.value };
  }
  return isRefusal(failure)
    ? { state: "refused", ...failure }
    : { state: "unknown", message: failure.message, read: read !== "not-read" };
}

async function checkOf(request: WriteRequest, signal: AbortSignal): Promise<WriteOutcome> {
  const failure = await patch(request.target, jsonPatchOfCheck(request), { dryRun: "All" }, QUESTION_SECONDS, signal);

  if (failure === undefined) return { state: "accepted", late: false };
  return isRefusal(failure)
    ? { state: "refused", ...failure }
    : { state: "unknown", message: failure.message, read: false };
}

async function permissionOf({ verb, target }: WriteRequest, signal: AbortSignal): Promise<WritePermission> {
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

// What the cluster has now, read from it and never from a store (G7). No path of `ALLOWED_WRITES` goes through a list
// yet: the line that brings one brings the search of its item by its name.
async function readAgain({ target, path }: WriteRequest): Promise<"gone" | "not-read" | { readonly value: unknown }> {
  try {
    const object = await within(WRITE_SECONDS, (signal) => clientOfFrame().get(pathOf(target), {}, { signal }));
    const uid = uidOf(object);

    if (uid === undefined) return "not-read";
    if (uid !== target.uid) return "gone";

    const value = path
      .split("/")
      .slice(1)
      .reduce<unknown>((parent, key) => fieldsOf(parent)?.[key], object);

    // A field that is not set is null in a request.
    return { value: value ?? null };
  } catch (error) {
    return failureOf(error).code === 404 ? "gone" : "not-read";
  }
}

// The client of the cluster of the frame, and of no other (G9); it shows no refusal by itself (H1, H2, H10).
function clientOfFrame() {
  const cluster = Renderer.Catalog.getActiveCluster();

  if (cluster === undefined) throw new Error("this frame has no cluster");
  return Renderer.K8sApi.KubeJsonApi.forCluster(cluster.id);
}

function pathOf({ group, version, namespace, resource, name }: WriteTarget): string {
  return `/${["apis", group, version, "namespaces", namespace, resource, name].map(encodeURIComponent).join("/")}`;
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
