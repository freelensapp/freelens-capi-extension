/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What main does with a message of a frame (SPEC-0022, P4): it trusts none, serves one at a time, "open" apart, and logs the
// act and the state of each outcome, and nothing else.

import { Common, Main } from "@freelensapp/extensions";
import { kubeconfigRequestOf } from "../../common/kubeconfig/messages";
import { usableKubeconfigOf } from "./usable-kubeconfig";

import type {
  DroppedAnswer,
  DroppedCopy,
  KubeconfigOutcome,
  KubeconfigRequest,
} from "../../common/kubeconfig/messages";
import type { KubeconfigEntries } from "./entries";
import type { chooseFile, writeChosenFile } from "./save-file";
import type { readKubeconfigOf } from "./secret-read";

/** The channel of the extension in main, made as the extension starts. */
export class KubeconfigIpc extends Main.Ipc {}

/** What the handler calls, each a parameter so that a case can fail it. */
export interface KubeconfigServices {
  readonly entries: Pick<KubeconfigEntries, "find" | "add" | "remove">;
  /** Ends when the entries were read from the disk, with the copies that it did not publish: a message waits for it. */
  readonly started: Promise<readonly DroppedCopy[]>;
  readonly readSecret: typeof readKubeconfigOf;
  readonly chooseFile: typeof chooseFile;
  readonly writeFile: typeof writeChosenFile;
  readonly hasCluster: (id: string) => boolean;
  readonly navigate: (path: string) => Promise<void>;
}

/** What an event of the host says of the frame that sent it. */
export interface SenderEvent {
  readonly senderFrame: { readonly url: string } | null;
}

export type KubeconfigHandler = (event: SenderEvent, message: unknown) => Promise<KubeconfigOutcome | DroppedAnswer>;

/** The id of the cluster of a frame, by the first label of its host; `undefined` for the root window (T3, A1). */
export function clusterOfFrame(event: SenderEvent): string | undefined {
  const host = URL.parse(event.senderFrame?.url ?? "")?.hostname;

  return host === undefined ? undefined : /^([^.]+)\.renderer\.freelens\.app$/.exec(host)?.[1];
}

// A kubeconfig is text: bytes that are none are not replaced by others.
function textOfBytes(bytes: Uint8Array): string | undefined {
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return undefined;
  }
}

const NO_ANSWER: KubeconfigOutcome = { state: "no-answer", of: "cluster" };
// Of main itself: `read` gives an outcome for every failure of the cluster, so what is thrown is none of them.
const FAILED: KubeconfigOutcome = { state: "no-answer", of: "freelens" };

/** The handler of the channel. Its promise never rejects. */
export function kubeconfigHandlerOf(services: KubeconfigServices): KubeconfigHandler {
  const { entries, started } = services;
  let told = false;
  let busy = false;

  async function dropped(): Promise<DroppedAnswer> {
    const copies = told ? [] : started;

    told = true;
    return { state: "dropped", copies: await copies };
  }

  // Of a management cluster that is still in the catalog: a dialog can stay open for long, and the client answers 404 for
  // a cluster that is not there as for a Secret that is not (T3, A1).
  async function read({ management, namespace, name }: KubeconfigRequest) {
    const answer = services.hasCluster(management)
      ? await services.readSecret({ management, namespace, cluster: name })
      : NO_ANSWER;

    return answer.state === "no-answer" ? NO_ANSWER : answer;
  }

  async function add(request: KubeconfigRequest): Promise<KubeconfigOutcome> {
    const secret = await read(request);

    if (secret.state !== "read") return secret;

    const text = textOfBytes(secret.value);

    if (text === undefined) return { state: "not-usable", reason: "unreadable" };

    const kubeconfig = usableKubeconfigOf(text, request.name);

    if ("reason" in kubeconfig) return { state: "not-usable", reason: kubeconfig.reason };
    await started;
    return entries.add(request, kubeconfig);
  }

  async function save(request: KubeconfigRequest): Promise<KubeconfigOutcome> {
    const path = await services.chooseFile(request.name);

    if (path === undefined) return { state: "closed" };

    const secret = await read(request);

    return secret.state === "read" ? services.writeFile(path, secret.value) : secret;
  }

  async function open(request: KubeconfigRequest): Promise<KubeconfigOutcome> {
    await started;

    const entry = entries.find(request);

    if (entry === undefined) return { state: "not-there" };
    await services.navigate(`/cluster/${entry.id}`);
    return { state: "opened" };
  }

  async function outcomeOf(event: SenderEvent, request: KubeconfigRequest): Promise<KubeconfigOutcome> {
    const { act, management } = request;

    // A removal needs no Cluster and no management cluster, and comes from the catalog too (P12).
    if (act !== "remove" && !(services.hasCluster(management) && clusterOfFrame(event) === management)) {
      return { state: "not-taken" };
    }
    if (act === "open") return open(request);
    if (busy) return { state: "busy" };
    busy = true;
    try {
      if (act === "add") return await add(request);
      if (act === "save") return await save(request);
      await started;
      return await entries.remove(request);
    } finally {
      busy = false;
    }
  }

  return async (event, message) => {
    const request = kubeconfigRequestOf(message);
    let answer: KubeconfigOutcome | DroppedAnswer;

    try {
      if (request === undefined) answer = { state: "not-taken" };
      else if (request.act === "dropped") answer = await dropped();
      else answer = await outcomeOf(event, request);
    } catch {
      // Electron would add the words of the error to the rejection, and they may quote what was read (P3).
      answer = FAILED;
    }
    Common.logger.info(`[CAPI]: kubeconfig, ${request?.act ?? "a message that is none"}: ${answer.state}`);
    return answer;
  };
}
