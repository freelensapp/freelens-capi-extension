/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The expiry of the certificates of a control plane Machine, as the details of the Machine and those of its control plane
// show it (SPEC-0008, P5; SPEC-0011, P12): the instant in the time of the host, and the time left in the tone that
// `src/common/views/certificates.ts` gives it.

import { Renderer } from "@freelensapp/extensions";
import { useContext } from "react";
import { Instant, MarkView } from "../components/marks";
import { Marks } from "./cluster-details-v1beta2";
import { duration, instantOf, KeptAt } from "./reference-sections";

import type { ReactElement } from "react";

import type { CertificatesSection } from "../../common/views/certificates";
import type { Time, Tone } from "../../common/views/cluster-cells";

const {
  Component: { WithTooltip },
} = Renderer;

export interface CertificatesExpiryProps {
  readonly certificates: Pick<CertificatesSection, "expiresAt" | "tone" | "why">;
  // What begins the test ids: `<testIds>-certificates-left`, `-why` and `-none`.
  readonly testIds: string;
}

// The time left before the certificates expire, "in <duration>" of the host from now, or "expired <duration> ago" once
// it has passed, in the tone that P5 gives it, with why it has none in its tooltip. The view that holds it renders
// again on its tick, so the words follow the clock; for a Machine, or a control plane, that is not there any more they
// are said at the instant at which the tone beside them was computed.
function TimeLeft({
  at,
  tone,
  why,
  testIds,
}: {
  at: Time;
  tone: Tone | undefined;
  why: string | undefined;
  testIds: string;
}) {
  const keptAt = useContext(KeptAt);
  const instant = instantOf(at);

  if (instant === undefined) return null;

  const left = instant - (keptAt ?? Date.now());
  const words = left > 0 ? `in ${duration(left)}` : `expired ${duration(-left)} ago`;
  const shown =
    tone === undefined ? (
      <span data-testid={`${testIds}-certificates-left`}>{words}</span>
    ) : (
      <MarkView mark={{ word: words, tone }} data-testid={`${testIds}-certificates-left`} />
    );

  return why === undefined ? (
    shown
  ) : (
    <WithTooltip tooltip={why} expandable={false} data-testid={`${testIds}-certificates-why`}>
      {shown}
    </WithTooltip>
  );
}

// The expiry and the time left, or N/A with why.
export function CertificatesExpiry({
  certificates: { expiresAt, tone, why },
  testIds,
}: CertificatesExpiryProps): ReactElement {
  if (expiresAt === undefined) {
    return (
      <WithTooltip tooltip={why ?? ""} expandable={false} data-testid={`${testIds}-certificates-none`}>
        N/A
      </WithTooltip>
    );
  }
  return (
    <Marks>
      <span>
        <Instant since={expiresAt} />
      </span>
      <TimeLeft at={expiresAt} tone={tone} why={why} testIds={testIds} />
    </Marks>
  );
}
