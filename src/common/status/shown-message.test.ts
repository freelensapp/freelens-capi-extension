// What the views show of a message that can repeat a text that a user wrote (SPEC-0014, P12), one row of its table for
// each source of a message. The messages of the events are made up, after the calls that SPEC-0017, E8 and E10 name.
// The function is not told who writes an event, so that no writer can show such a message: events.test.ts reads one of
// each.

import { describe, expect, it } from "vitest";
import { shownMessage } from "./shown-message";

const NOT_SHOWN =
  "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.";

// The refusal of a KubeadmConfig, as the webhook of the project writes it, with an entry of its files in it.
const REFUSAL =
  'Failed to create control plane Machine demo/demo-cp-x7k2p: spec.files[0]: Invalid value: {"path":"/etc/demo.conf","content":"made up"}: content and contentFrom are mutually exclusive';

describe("the message of an event (SPEC-0017, P4)", () => {
  it.each(["FailedInitialization", "FailedScaleUp"])("does not show the message of %s", (reason) => {
    expect(shownMessage({ of: "event", reason }, REFUSAL)).toBe(NOT_SHOWN);
  });

  // The text decides nothing: it is never read, and the reason alone tells the messages that can repeat the
  // configuration.
  it("does not show it whatever the message says", () => {
    expect(shownMessage({ of: "event", reason: "FailedScaleUp" }, "timed out")).toBe(NOT_SHOWN);
  });

  it.each(["FailedScaleDown", "FailedCreate", "failedscaleup", "FailedScaleUpAgain", ""])(
    "shows the same text as written under the reason %j",
    (reason) => {
      expect(shownMessage({ of: "event", reason }, REFUSAL)).toBe(REFUSAL);
    },
  );

  it("shows the message of an event with no reason as written", () => {
    expect(shownMessage({ of: "event", reason: undefined }, REFUSAL)).toBe(REFUSAL);
  });

  // The row of the table that cuts an address is of an ExtensionConfig and of the kinds of the operator, not of an
  // event.
  it("shows a message that holds an address as written", () => {
    const message = 'Get "https://demo.example:6443/api/v1/nodes?timeout=10s": dial tcp: connection refused';

    expect(shownMessage({ of: "event", reason: "FailedDrainNode" }, message)).toBe(message);
  });
});
