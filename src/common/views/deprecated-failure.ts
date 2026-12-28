/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The failure that the project reported of an object in a deprecated condition, as the details of a ClusterResourceSet
// and the node of a KubeadmConfig say it (SPEC-0014, P6, P11): from the note of the status model, never from the message,
// which is the text of an error.

import { parsedTimeOf } from "./cluster-details";

import type { DeprecatedReason, DeprecatedReasonType, ObjectStatus } from "../status/index";
import type { Time } from "./cluster-cells";

// Its reason, the words of it, and since when.
export interface DeprecatedFailure {
  readonly reason: DeprecatedReason;
  readonly words: string;
  readonly since: Time | undefined;
}

// None with no note, for a reason that has no words among those given and, with a type, for the condition of another.
export function deprecatedFailureOf(
  status: Pick<ObjectStatus, "notes">,
  wordsOf: Readonly<Partial<Record<DeprecatedReason, string>>>,
  type?: DeprecatedReasonType,
): DeprecatedFailure | undefined {
  const note = status.notes.find(({ code }) => code === "deprecated-reason");

  if (note?.code !== "deprecated-reason" || (type !== undefined && note.type !== type)) return undefined;

  const words = wordsOf[note.reason];

  return words === undefined ? undefined : { reason: note.reason, words, since: parsedTimeOf(note.time) };
}
