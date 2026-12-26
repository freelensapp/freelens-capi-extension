// @vitest-environment jsdom

import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CAPTURE } from "../../../test/fixture-sets";
import { Common } from "../../../test/freelens-extensions";
import { CertificatesExpiry } from "./certificates";
import { KeptAt } from "./reference-sections";

import type { CertificatesExpiryProps } from "./certificates";

// The cases of SPEC-0008, P5 and of SPEC-0011, P12 for the one component of the expiry of the certificates of a control
// plane Machine: the instant, the time left with its tone and its tooltip, N/A with why, under the test ids that the
// caller gives. Its data are the cases of `certificates.test.ts`; the section of a Machine around it those of
// `machine-details.test.tsx`, and the rows of the members those of `control-plane-rollout.test.tsx`.

const DAY = 86_400_000;
const NO_THRESHOLD = "Its control plane sets no threshold: nothing rolls the Machine for its certificates.";

const expiring = (offset: number, fields: Partial<CertificatesExpiryProps["certificates"]> = {}) => ({
  expiresAt: { state: "written", text: new Date(CAPTURE + offset).toISOString() } as const,
  tone: undefined,
  why: undefined,
  ...fields,
});
const show = (certificates: CertificatesExpiryProps["certificates"], testIds = "capi-some") =>
  render(<CertificatesExpiry certificates={certificates} testIds={testIds} />);

beforeEach(() => {
  vi.setSystemTime(CAPTURE);
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("the expiry of the certificates of a Machine (SPEC-0008, P5; SPEC-0011, P12)", () => {
  it("is N/A with why in its tooltip for a Machine that reports no date", () => {
    show({ expiresAt: undefined, tone: undefined, why: "Not set yet." });

    expect(screen.getByTestId("capi-some-certificates-none").textContent).toBe("N/A");
    expect(screen.getByTestId("capi-some-certificates-none-tooltip").textContent).toBe("Not set yet.");
    expect(screen.queryByTestId("capi-some-certificates-left")).toBeNull();
  });

  it.each([
    ["in the tone of a warning before the date", 20 * DAY, "warning", `in ${Common.Util.formatDuration(20 * DAY)}`],
    ["in the tone of an error past it", -2 * DAY, "error", `expired ${Common.Util.formatDuration(2 * DAY)} ago`],
  ] as const)("says the instant and the time left %s, with no tooltip", (_name, offset, tone, words) => {
    const { container } = show(expiring(offset, { tone }));
    const left = screen.getByTestId("capi-some-certificates-left");

    expect(left.textContent).toBe(words);
    expect(left.dataset.tone).toBe(tone);
    expect(container.textContent).toContain(new Date(CAPTURE + offset).toISOString());
    expect(screen.queryByTestId("capi-some-certificates-why")).toBeNull();
  });

  it("says the time left with no tone, and why in its tooltip", () => {
    show(expiring(300 * DAY, { why: NO_THRESHOLD }));

    const left = screen.getByTestId("capi-some-certificates-left");

    expect(left.textContent).toBe(`in ${Common.Util.formatDuration(300 * DAY)}`);
    expect(left.dataset.tone).toBeUndefined();
    expect(screen.getByTestId("capi-some-certificates-why-tooltip").textContent).toBe(NO_THRESHOLD);
  });

  it("says a time that is not valid as the project wrote it badly, with no time left", () => {
    const { container } = show({ expiresAt: { state: "invalid" }, tone: undefined, why: undefined } as never);

    expect(container.textContent).toBe("N/A: the project wrote a time that is not valid");
  });

  it("begins its test ids with what the caller gives", () => {
    show(expiring(DAY, { why: NO_THRESHOLD }), "capi-other");

    expect(screen.getByTestId("capi-other-certificates-left")).toBeDefined();
    expect(screen.getByTestId("capi-other-certificates-why")).toBeDefined();
  });

  it("says the time left at the instant at which what a gone object showed was computed, whatever the clock says", () => {
    render(
      <KeptAt.Provider value={CAPTURE - 4 * DAY}>
        <CertificatesExpiry certificates={expiring(DAY)} testIds="capi-some" />
      </KeptAt.Provider>,
    );

    expect(screen.getByTestId("capi-some-certificates-left").textContent).toBe(
      `in ${Common.Util.formatDuration(5 * DAY)}`,
    );
  });
});
