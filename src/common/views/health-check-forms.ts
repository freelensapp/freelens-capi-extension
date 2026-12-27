/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The forms in which a view shows what a user wrote in a health check (SPEC-0013, P7): a value whose form says that it is
// a number, a word of a closed set or a name as it is, and any other as "not shown: not <what it should be>". One place
// for the details of a MachineHealthCheck and for the health check of a part of a ClusterClass (SPEC-0012, "The details of
// a ClusterClass", 6 and 7). Pure functions: the caller gives the duration of the host.

import { HEALTH_CHECK_DETAIL_WORDS } from "./words";

import type { ConditionCheck, RemediationTrigger } from "../status/index";

// The duration of the host for some milliseconds (`duration` of `src/renderer/details/reference-sections.tsx`).
export type DurationText = (milliseconds: number) => string;

// The type of a condition of a Machine as its schema has it (api/core/v1beta2/machinehealthcheck_types.go:250-256), which
// holds here for that of a Node too, whose schema has no form (F10).
const CONDITION_TYPE =
  /^([a-z0-9]([-a-z0-9]*[a-z0-9])?(\.[a-z0-9]([-a-z0-9]*[a-z0-9])?)*\/)?(([A-Za-z0-9][-A-Za-z0-9_.]*)?[A-Za-z0-9])$/;
const LONGEST_TYPE = 316;
const CONDITION_STATUSES = ["True", "False", "Unknown"];

// What the webhook writes for a startup timeout that is not set (core/webhooks/admission/machinehealthcheck.go:74-76).
const UNSET_STARTUP = 600;

// The timeout of the start of a Node: a duration, "off" at 0, 10 minutes when unset.
export function startupTimeoutText(seconds: number | undefined, duration: DurationText): string {
  return seconds === 0 ? HEALTH_CHECK_DETAIL_WORDS.off : duration((seconds ?? UNSET_STARTUP) * 1000);
}

// The type and the status of a condition that a check names, each as it is when it has its form.
export function conditionForms({ type, status }: Pick<ConditionCheck, "type" | "status">): {
  readonly type: string;
  readonly status: string;
} {
  const { notShown } = HEALTH_CHECK_DETAIL_WORDS;

  return {
    type: type.length <= LONGEST_TYPE && CONDITION_TYPE.test(type) ? type : notShown("a condition type"),
    status: CONDITION_STATUSES.includes(status) ? status : notShown("a condition status"),
  };
}

// "<type> <status> for more than <duration>", the type and the status each shown or not shown on its own.
export function conditionCheckText(check: ConditionCheck, duration: DurationText): string {
  const { type, status } = conditionForms(check);

  return HEALTH_CHECK_DETAIL_WORDS.forMoreThan(type, status, duration(check.seconds * 1000));
}

// The trigger: "from <a> to <b> not healthy", "at most <n> not healthy", "at most <p>%, <bound> of <expected>, not
// healthy", the percentage alone where there is no count of targets, as in a class, "no limit (100%)", or not shown.
// A range whose ends the project refuses, reversed or too great, is of the form, so it is shown.
export function triggerText(trigger: RemediationTrigger, expectedMachines: number | undefined): string {
  const words = HEALTH_CHECK_DETAIL_WORDS;

  switch (trigger.form) {
    case "range":
      return words.range(trigger.from, trigger.bound);
    case "number":
      return words.atMost(trigger.bound);
    case "percentage":
      if (!trigger.set) return words.noLimit;
      return trigger.bound === undefined || expectedMachines === undefined
        ? words.atMostPercent(trigger.percent)
        : words.atMostPercentOf(trigger.percent, trigger.bound, expectedMachines);
    case "not-valid":
      if (trigger.range !== undefined) return words.range(trigger.range.from, trigger.range.to);
      return words.notShown(trigger.of === "range" ? "a range [a-b]" : "a number or a percentage");
  }
}
