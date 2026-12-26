/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The certificates of a control plane Machine (SPEC-0008, P5, fact 8), as pure functions: the instant at which they
// expire, with the tone of the time left, which the threshold of its control plane alone gives. One place for the section
// Certificates of the details of a Machine and for the row of a member in that of its control plane (SPEC-0011, P12), so
// that a Machine reads the same in both.

import { parseTime } from "../parsers/time";
import { parsedTimeOf } from "./cluster-details";
import { countOf, fieldsOf, textOf } from "./objects";

import type { KubeObjectData, MachineObject } from "../status/index";
import type { Time, Tone } from "./cluster-cells";

export interface CertificatesSection {
  // `status.certificatesExpiryDate`: undefined when the Machine reports none, which reads N/A.
  readonly expiresAt: Time | undefined;
  // The tone of the time left: an error once the date has passed, whoever the control plane is; a warning while the
  // date is within the threshold of its KubeadmControlPlane, which is when the control plane rolls the Machine; none
  // otherwise (P5). It is no issue of the health, which the status model does not derive from dates.
  readonly tone: Tone | undefined;
  // The threshold of its control plane: the days of `spec.rollout.before.certificatesExpiryDays` of its
  // KubeadmControlPlane; none where that sets none; a control plane of another provider, for which the view knows
  // none; or a KubeadmControlPlane that the view could not read, or has not read yet.
  readonly threshold: CertificatesThreshold;
  // The tooltip of N/A, or of a time left that has no tone.
  readonly why: string | undefined;
}

export type CertificatesThreshold =
  | { readonly state: "days"; readonly days: number }
  | { readonly state: "none" }
  | { readonly state: "other-provider"; readonly kind: string }
  | { readonly state: "not-read"; readonly why: string }
  | { readonly state: "pending" };

// A time that the project wrote, with its instant when it is a time of the calendar (SPEC-0003, P30).
export interface Start {
  readonly time: Time;
  readonly instant: number | undefined;
}

export function startOf(value: unknown): Start | undefined {
  const parsed = parseTime(value);
  const time = parsedTimeOf(parsed);

  return time === undefined ? undefined : { time, instant: parsed.state === "accepted" ? parsed.instant : undefined };
}

const MILLISECONDS_PER_DAY = 86_400_000;

// The threshold that a KubeadmControlPlane sets. Unset, the field is 0, which is no threshold: the control plane rolls
// nothing for the certificates (fact 8; util/collections/machine_filters.go:235-238).
export function certificatesThresholdOf(
  controlPlane: KubeObjectData | undefined,
): Extract<CertificatesThreshold, { readonly state: "days" | "none" }> {
  const days = countOf(fieldsOf(fieldsOf(fieldsOf(controlPlane?.spec)?.rollout)?.before)?.certificatesExpiryDays);

  return days === undefined || days === 0 ? { state: "none" } : { state: "days", days };
}

// The certificates of a control plane Machine at an instant, under the threshold of its control plane.
export function certificatesOf(
  machine: MachineObject,
  threshold: CertificatesThreshold,
  now: number,
): CertificatesSection {
  const status = fieldsOf(machine.status);
  const expiry = startOf(status?.certificatesExpiryDate);

  if (expiry === undefined) {
    return {
      expiresAt: undefined,
      tone: undefined,
      threshold,
      why:
        (textOf(fieldsOf(status?.nodeRef)?.name) ?? "") === ""
          ? "Not set yet: the control plane provider writes the expiry once the Machine has a Node."
          : "Not set: the control plane provider of this Machine has written no expiry.",
    };
  }
  if (expiry.instant === undefined) {
    return {
      expiresAt: expiry.time,
      tone: undefined,
      threshold,
      why: "The project wrote a time that is not valid.",
    };
  }

  const left = expiry.instant - now;
  // The control plane rolls a Machine once the reconcile time plus the days is after the expiry (fact 8;
  // util/collections/machine_filters.go:243).
  const tone: Tone | undefined =
    left <= 0
      ? "error"
      : threshold.state === "days" && left < threshold.days * MILLISECONDS_PER_DAY
        ? "warning"
        : undefined;
  const why = (): string | undefined => {
    switch (threshold.state) {
      case "days":
        return undefined;
      case "none":
        return "Its control plane sets no threshold: nothing rolls the Machine for its certificates.";
      case "other-provider":
        return `Its control plane is a ${threshold.kind}, of another provider: the view knows no threshold for it.`;
      case "not-read":
        return `The view could not read its control plane, so it knows no threshold. ${threshold.why}`.trim();
      case "pending":
        return "Its control plane is still loading.";
    }
  };

  return { expiresAt: expiry.time, tone, threshold, why: tone === undefined ? why() : undefined };
}
