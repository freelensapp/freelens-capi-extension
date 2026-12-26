/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The read of one KubeadmControlPlaneTemplate, for its details while they are open (SPEC-0011, P13, P15): one `get` of
// that template, by its name in its namespace, through the API that the host registers for the kind, each time the
// details open, and nothing else. The answer holds the kubeadm configuration of the template in clear, which no model
// types and no view shows (P4), so the maintainer decided the read on 2026-12-08 in this shape and no wider: no list, no
// watch and no store of the kind. This is the one module of the extension that names the kind for a read, and the check
// of Safety holds it to that `get` (`src/renderer/read-only.test.ts`; "Safety").
//
// The template is not followed: the details show it as it was read, with the time of the answer, and read it again when
// they open again. The answer is kept in this object alone, which goes with the details.

import { Renderer } from "@freelensapp/extensions";
import { observable, runInAction, when } from "mobx";
import { failureOf, isNotFound } from "../../common/views/read-state";
import { CONTROL_PLANE_TEMPLATE_WORDS } from "../../common/views/words";
import { KubeadmControlPlaneTemplate } from "../api/kubeadm-control-plane/kubeadm-control-plane-template-v1beta2";

import type { ReadFailure } from "../../common/views/read-state";

export type ControlPlaneTemplateState =
  // Not answered yet, or the host has not registered the API of the kind yet.
  | { readonly state: "pending" }
  // As it was read, at the time of the answer.
  | { readonly state: "read"; readonly object: KubeadmControlPlaneTemplate; readonly at: number }
  | { readonly state: "not-found" }
  | { readonly state: "refused" | "failed"; readonly failure: ReadFailure };

// What the read takes of the host: the API that it registered for the kind at `v1beta2`, by its `get` alone.
export interface ControlPlaneTemplateHost {
  readonly findApi: () =>
    | {
        readonly get: (descriptor: {
          readonly name: string;
          readonly namespace: string;
        }) => Promise<KubeadmControlPlaneTemplate | null>;
      }
    | undefined;
}

export const HOST_CONTROL_PLANE_TEMPLATES: ControlPlaneTemplateHost = {
  findApi: () =>
    Renderer.K8sApi.apiManager.getApiByKind(
      KubeadmControlPlaneTemplate.kind,
      KubeadmControlPlaneTemplate.crd.apiVersions[0],
    ) as unknown as ReturnType<ControlPlaneTemplateHost["findApi"]>,
};

// Where a text of the host begins to quote an object as JSON.
const QUOTED_OBJECT = /\[?\{"/;

// A read that was refused or that failed, with its message. The client of the host quotes the whole answer, as JSON, in
// the error of a GET of one object that is answered with a list
// (freelens:packages/utility-features/kube-api/src/kube-api.ts:778-780, at v2.2.0), and the answer can hold the kubeadm
// configuration in clear (P4): a message ends where it begins to quote an object.
function failedState(error: unknown): ControlPlaneTemplateState {
  const { refused, message } = failureOf(error);
  const quoted = message.search(QUOTED_OBJECT);

  return {
    state: refused ? "refused" : "failed",
    failure: { refused, message: quoted === -1 ? message : `${message.slice(0, quoted)}...` },
  };
}

export class ControlPlaneTemplateRead {
  readonly namespace: string;
  readonly name: string;
  readonly #host: ControlPlaneTemplateHost;
  readonly #state = observable.box<ControlPlaneTemplateState>({ state: "pending" }, { deep: false });
  // Whether the one `get` has left.
  #sent = false;

  constructor(namespace: string, name: string, host: ControlPlaneTemplateHost = HOST_CONTROL_PLANE_TEMPLATES) {
    this.namespace = namespace;
    this.name = name;
    this.#host = host;
  }

  // The template, as far as it is read.
  get state(): ControlPlaneTemplateState {
    return this.#state.get();
  }

  // Sends the one `get`, as soon as the host has the API of the kind, from an effect of the details. What it returns ends
  // the wait of that call for the API, and an answer that arrives after it changes no view. A call after it waits again,
  // for an effect that React runs twice, and a call once the `get` has left sends nothing.
  start(): () => void {
    return when(
      () => this.#host.findApi() !== undefined,
      () => {
        if (this.#sent) return;
        this.#sent = true;
        void this.#read();
      },
    );
  }

  // The one request. The time is that of the answer. An answer with no object is a failure, never a template that is not
  // there: that one alone is a 404, by its code (P7, P15).
  async #read(): Promise<void> {
    const { name, namespace } = this;
    let answer: ControlPlaneTemplateState;

    try {
      const api = this.#host.findApi();
      const object = await api?.get({ name, namespace });

      answer = object
        ? { state: "read", object, at: Date.now() }
        : { state: "failed", failure: { refused: false, message: CONTROL_PLANE_TEMPLATE_WORDS.noObject } };
    } catch (error) {
      answer = isNotFound(error) ? { state: "not-found" } : failedState(error);
    }
    runInAction(() => this.#state.set(answer));
  }
}
