/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the views show of a message that can repeat a text that a user wrote (SPEC-0014, P12), decided by the maintainer
// on 2026-12-25, one rule for four specs: the message is shown as the project wrote it, cut as the table of that rule
// says, and cut here, in one place of the code. Whoever reads a message says what it is the message of, and each row of
// the table is a member of `MessageSource`, which comes with the pull request that needs it.

// What a message is of: an Event of Kubernetes, with its reason (SPEC-0017, P4).
export type MessageSource = { readonly of: "event"; readonly reason: string | undefined };

// The reasons of the events that can repeat the kubeadm configuration of a control plane: the control plane writes under
// them the refusal of the KubeadmConfig that it makes from its own configuration, and the webhook of the project puts in
// that refusal a whole entry of its files or of its users (SPEC-0017, E10), which the views never show (SPEC-0001, A3,
// R3.36). The reason alone decides, whoever writes the event.
const KUBEADM_REASONS: readonly string[] = ["FailedInitialization", "FailedScaleUp"];

const KUBEADM_NOT_SHOWN =
  "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.";

// The message as a view shows it: as written, or the words that say why it is not shown.
export function shownMessage(source: MessageSource, message: string): string {
  switch (source.of) {
    case "event":
      return source.reason !== undefined && KUBEADM_REASONS.includes(source.reason) ? KUBEADM_NOT_SHOWN : message;
  }
}
