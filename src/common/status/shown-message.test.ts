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

  // The row of the table that cuts an address is of the conditions of an ExtensionConfig and of the kinds of the operator,
  // as the cases below hold it, not of an event.
  it("shows a message that holds an address as written", () => {
    const message = 'Get "https://demo.example:6443/api/v1/nodes?timeout=10s": dial tcp: connection refused';

    expect(shownMessage({ of: "event", reason: "FailedDrainNode" }, message)).toBe(message);
  });
});

// The addresses are made up, as the operator repeats that of its `fetchConfig` in the text of an error (SPEC-0016, fact
// 9).
describe("the message of a condition of a kind of the operator (SPEC-0014, P12; SPEC-0016, P7)", () => {
  const shown = (message: string) => shownMessage({ of: "operator" }, message);

  it.each([
    [
      "a user, a password, a path, a query and a fragment",
      "failed to get https://reader:made-up@git.example:8443/team/components?token=made-up#part from the source",
      "failed to get https://git.example:8443 from the source",
    ],
    ["a user alone", "failed to get https://made-up@git.example/x now", "failed to get https://git.example now"],
    [
      "another scheme, with a port",
      "cannot pull oci://registry.example:5000/a/b:v1 now",
      "cannot pull oci://registry.example:5000 now",
    ],
    ["the default port of its scheme", "GET https://git.example:443/a 404", "GET https://git.example 404"],
    [
      "two addresses in one message",
      "https://a.example/one redirects to http://b.example:81/two?x=1",
      "https://a.example redirects to http://b.example:81",
    ],
    [
      "double quotes around it, as Go writes the error of an address",
      'Get "https://git.example/a?token=made-up": dial tcp: connection refused',
      'Get "https://git.example": dial tcp: connection refused',
    ],
    [
      "a sign of the user in its path, which ends no user",
      "cannot pull oci://registry.example/a@sha256:made-up now",
      "cannot pull oci://registry.example now",
    ],
    ["single quotes around it", "no asset at 'https://git.example/a' yet", "no asset at 'https://git.example' yet"],
    ["backquotes around it", "no asset at `https://git.example/a` yet", "no asset at `https://git.example` yet"],
    [
      "a quote in its password, no part of which is left",
      "failed to get https://reader:made'up\"made-up@git.example/a now",
      "failed to get https://git.example now",
    ],
    [
      "a backslash in its password, which some addresses end the host at",
      "failed to get https://reader:12\\made-up@git.example/a now",
      "failed to get https://git.example now",
    ],
    ["a port that is no number", "failed to get https://git.example:made-up/a now", "failed to get https:// now"],
    ["no host", "cannot read file:///etc/made-up now", "cannot read file:// now"],
    // The mark of the sentence is a part of the address until the next space, and is cut with it.
    ["a full stop after it", "failed to get https://git.example/a?b=c.", "failed to get https://git.example"],
    [
      "a comma after it",
      "failed to get https://git.example/a, then stopped",
      "failed to get https://git.example then stopped",
    ],
    ["a parenthesis after it", "failed (https://git.example/a) twice", "failed (https://git.example twice"],
    // The operator writes with its quotes the address that it could not parse, a space and a sign not escaped among it.
    [
      "a space in its password, between quotes",
      'failed to parse repository url "https://reader:made up@git.example/a"',
      'failed to parse repository url "https://git.example"',
    ],
    [
      "a space in its user, between quotes, and words after them",
      "no asset at 'https://made up@git.example/a' yet",
      "no asset at 'https://git.example' yet",
    ],
    [
      "a quote that is escaped in its password, between quotes",
      String.raw`parse "https://reader:made\" up@git.example/a": no`,
      'parse "https://git.example": no',
    ],
    [
      "a backslash that is escaped at its end, which escapes no quote",
      String.raw`parse "https://git.example/a\\": made up`,
      'parse "https://git.example": made up',
    ],
    [
      "a quote that is not escaped in its password, between quotes",
      'parse "https://reader:made"up@git.example/a": no',
      'parse "https://git.example": no',
    ],
    [
      "quotes inside a quoted text",
      String.raw`said "parse \"https://reader:made\\\" up@git.example/a\": no"`,
      String.raw`said "parse \"https://git.example\": no"`,
    ],
    [
      "the quote of the text around it, which closes it too",
      String.raw`said "parse \"https://git.example/a" then x`,
      String.raw`said "parse \"https://git.example" then x`,
    ],
    [
      "a quote that nothing closes, to the end of its line",
      'parse "https://reader:made up@git.example/a\nnext',
      'parse "https://git.example\nnext',
    ],
    [
      "another text in quotes after it, with a sign of a user",
      '"https://a.example","x@b.example"',
      '"https://a.example","x@b.example"',
    ],
    [
      "a slash in its password, whose start would read as a port",
      "get https://reader:12/made-up@git.example/a now",
      "get https:// now",
    ],
    [
      "a slash in its user, whose start would read as the host",
      "get https://made/up@git.example/a now",
      "get https:// now",
    ],
    ["a question mark in its user", "get https://made?up@git.example/a now", "get https:// now"],
    ["a number sign in its user", "get https://made#up@git.example/a now", "get https:// now"],
    ["a slash and then a quote in its password", 'get https://reader:12/made"up@git.example/a now', "get https:// now"],
    ["a user before the digest of an image", "pull oci://made/up@registry.example/a@sha256:0f now", "pull oci:// now"],
    [
      "a piece of it that the library quotes after it, the port",
      'parse "https://reader:made-up/x@git.example/a": invalid port ":made-up" after host',
      'parse "https://": invalid port (not shown) after host',
    ],
    [
      "a piece of it that the library quotes after it, an escape",
      'parse "https://reader:%zz@git.example/a": invalid URL escape "%zz"',
      'parse "https://git.example": invalid URL escape (not shown)',
    ],
    [
      "a piece of it that the library quotes after it, a character, inside a quoted text",
      String.raw`said "parse \"https://a<b/c\": invalid character \"<\" in host name"`,
      String.raw`said "parse \"https://\": invalid character (not shown) in host name"`,
    ],
  ])("cuts an address to its scheme, its host and its port, or to its scheme alone: %s", (_what, message, cut) => {
    expect(shown(message)).toBe(cut);
  });

  // The limits of the rule, which SPEC-0014 ("Notes and deviations", "What can still show") and the README declare: a
  // change of the function that cuts one of these changes what they say.
  it.each([
    [
      "what follows a space in its password, with no quotes around it",
      "get https://reader:made up@git.example/a now",
      "get https:// up@git.example/a now",
    ],
    [
      "the whole of it, with no quotes around it and a space in its user, whose start reads as the host",
      "get https://made up:made-up@git.example/a now",
      "get https://made up:made-up@git.example/a now",
    ],
    [
      "what follows a quote and a space in its password, with no quotes around it",
      'get https://reader:made"u p@git.example/a now',
      'get https://"u p@git.example/a now',
    ],
    [
      "what follows a quote and a space in its password, between quotes",
      'parse "https://reader:made"u p@git.example/a": no',
      'parse "https://"u p@git.example/a": no',
    ],
    [
      "what follows two quotes in its password, between quotes",
      'parse "https://reader:made"u"p@git.example/a": no',
      'parse "https://"u"p@git.example/a": no',
    ],
    [
      "the start of its user, which an error names on its own as the host that it looked for",
      'Get "https://made/up@git.example/a": dial tcp: lookup made: no such host',
      'Get "https://": dial tcp: lookup made: no such host',
    ],
  ])("can still show %s", (_what, message, cut) => {
    expect(shown(message)).toBe(cut);
  });

  it("cuts an address on another line, and keeps the lines", () => {
    expect(shown("* first\n  * https://git.example/a\n* last: b://")).toBe(
      "* first\n  * https://git.example\n* last: b://",
    );
  });

  it.each(["waiting for the core provider: no address here", "a//b and c:/d are no address", ""])(
    "shows %j, which has no address, as written",
    (message) => {
      expect(shown(message)).toBe(message);
    },
  );
});

// The error that the HTTP client of the release writes of the URL that it called, after the words of the controller and
// of its client (SPEC-0015, fact 9; cluster-api-v1.15.1:pkg/runtimesdk/client/client.go:196, 692-695;
// core/reconcilers/extensionconfig/extensionconfig_controller.go:274-283): a password alone is replaced by `***`.
describe("the message of a condition of an ExtensionConfig (SPEC-0014, P12; SPEC-0015, P14)", () => {
  const shown = (message: string) => shownMessage({ of: "extension-config" }, message);
  const discovery = (error: string) => `Error in discovery: failed to discover extension "demo": ${error}`;

  it.each([
    [
      "the URL that the discovery called",
      discovery(
        'http call failed: Post "https://made-up-user:***@extensions.example:9443/made-up-path/hooks.runtime.cluster.x-k8s.io/v1alpha1/discovery?made-up-key=made-up&timeout=10s": dial tcp 192.0.2.10:9443: connect: connection refused',
      ),
      discovery(
        'http call failed: Post "https://extensions.example:9443": dial tcp 192.0.2.10:9443: connect: connection refused',
      ),
    ],
    [
      "two addresses, the second of the body of an answer",
      discovery(
        String.raw`Post "https://extensions.example/made-up": got response with status code 302 != 200: response : "see https://made-up@login.example/made-up"`,
      ),
      discovery(
        'Post "https://extensions.example": got response with status code 302 != 200: response : "see https://login.example"',
      ),
    ],
    [
      "one that does not parse",
      discovery(String.raw`failed to compute URL: parse "https://made-up:made up@[::1/made-up": missing ']' in host`),
      discovery(`failed to compute URL: parse "https://": missing ']' in host`),
    ],
  ])("shows of an address its scheme, its host and its port alone: %s", (_what, message, cut) => {
    expect(shown(message)).toBe(cut);
  });

  it("shows a message with no address as written", () => {
    const message = discovery("handler name create.extra is not valid: must not contain dots");

    expect(shown(message)).toBe(message);
  });
});
