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

  // The limits of the rule, which SPEC-0014 ("Notes and deviations", "What can still show") and docs/permissions.md
  // declare: a change of the function that cuts one of these changes what they say.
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

// The refusal of a kubeadm configuration, as the topology controller writes its causes in the `TopologyReconciled` of a
// Cluster (cluster-api-v1.15.1:core/reconcilers/topology/cluster/reconcile_state.go:1321-1343) and as the API server gives
// it to the other controllers (`NewInvalid` of k8s.io/apimachinery v0.37.3, pkg/api/errors/errors.go). The messages are
// composed from the sources, and were not seen on a cluster.
describe("the refusal of a kubeadm configuration in a condition (SPEC-0014, P12)", () => {
  const shown = (message: string) => shownMessage({ of: "condition" }, message);
  const NOT_SHOWN = "(not shown: it can hold a file, a password or a token)";
  const REST = "(the rest is not shown: it can hold a file, a password or a token)";
  const SOURCE = "only one of content or contentFrom may be specified for a single file";
  const UNIQUE = "path property must be unique among all files";
  const PASSWORD = "only one of passwd or passwdFrom may be specified for a single user";
  // A content with every sign that ends a value, and with the words that open one.
  const FILE = JSON.stringify({
    path: "/etc/made-up",
    content: 'made-up "}]\\"\n: files[7]: Invalid value: {"made-up":',
  });
  const USER = JSON.stringify({ name: "made-up", passwd: "made-up", sshAuthorizedKeys: ["made-up ]}"] });

  it.each([
    [
      "an entry of the files, in the words of the topology controller",
      `failed to create KubeadmConfigTemplate.bootstrap.cluster.x-k8s.io: FieldValueInvalid: spec.template.spec.files[1].path: Invalid value: ${FILE}: ${UNIQUE}`,
      `failed to create KubeadmConfigTemplate.bootstrap.cluster.x-k8s.io: FieldValueInvalid: spec.template.spec.files[1].path: Invalid value: ${NOT_SHOWN}: ${UNIQUE}`,
    ],
    [
      "each of two entries",
      `FieldValueInvalid: spec.template.spec.files[0]: Invalid value: ${FILE}: ${SOURCE} FieldValueInvalid: spec.template.spec.users[10]: Invalid value: ${USER}: ${PASSWORD}`,
      `FieldValueInvalid: spec.template.spec.files[0]: Invalid value: ${NOT_SHOWN}: ${SOURCE} FieldValueInvalid: spec.template.spec.users[10]: Invalid value: ${NOT_SHOWN}: ${PASSWORD}`,
    ],
    [
      "the entries of a list, in the words of the API server, one of them of a discovery",
      `admission webhook "made.example" denied the request: KubeadmConfig.bootstrap.cluster.x-k8s.io "demo" is invalid: [spec.files[0]: Invalid value: ${FILE}: ${SOURCE}, spec.joinConfiguration.discovery.file.kubeconfig.user: Invalid value: {"exec":{"env":[{"name":"A","value":"made-up"}]}}: only one of authProvider or exec must be defined]`,
      `admission webhook "made.example" denied the request: KubeadmConfig.bootstrap.cluster.x-k8s.io "demo" is invalid: [spec.files[0]: Invalid value: ${NOT_SHOWN}: ${SOURCE}, spec.joinConfiguration.discovery.file.kubeconfig.user: Invalid value: ${NOT_SHOWN}: only one of authProvider or exec must be defined]`,
    ],
    [
      "a user of a control plane, in the summary of a condition, with the line after it",
      `* TopologyReconciled: spec.template.spec.kubeadmConfigSpec.users[0]: Invalid value: ${USER}: ${PASSWORD}\n* RemoteConnectionProbe: waiting`,
      `* TopologyReconciled: spec.template.spec.kubeadmConfigSpec.users[0]: Invalid value: ${NOT_SHOWN}: ${PASSWORD}\n* RemoteConnectionProbe: waiting`,
    ],
    [
      "a text, under each of the words that a value follows",
      String.raw`spec.files[0].content: Invalid value: "made \"up\\": no, spec.users[0].name: Duplicate value: "made-up", spec.files[0].encoding: Unsupported value: "made-up": supported values: "base64", spec.initConfiguration.bootstrapTokens[0].token: Not found: "made-up"`,
      `spec.files[0].content: Invalid value: ${NOT_SHOWN}: no, spec.users[0].name: Duplicate value: ${NOT_SHOWN}, spec.files[0].encoding: Unsupported value: ${NOT_SHOWN}: supported values: "base64", spec.initConfiguration.bootstrapTokens[0].token: Not found: ${NOT_SHOWN}`,
    ],
    [
      "a token that the project cannot read",
      'the bootstrap token "made-up" was not of the form "x"',
      `the bootstrap token ${NOT_SHOWN} was not of the form "x"`,
    ],
  ])("shows the field and why, and not the value: %s", (_what, message, cut) => {
    expect(shown(message)).toBe(cut);
  });

  it.each([
    ["a value cut before its end", FILE.slice(0, -2)],
    ["an object that is not JSON", 'v1beta2.File{Path:"/etc/made-up", Content:"made-up"}: no'],
    ["JSON inside a text that escapes its quotes", `${JSON.stringify(FILE).slice(1, -1)}: no" after`],
  ])("shows nothing more of the line where the value has no end that it knows: %s", (_what, value) => {
    expect(shown(`A: spec.files[0]: Invalid value: ${value}\nB: waiting`)).toBe(
      `A: spec.files[0]: Invalid value: ${REST}\nB: waiting`,
    );
  });

  it.each([
    "spec.files[0].contentFrom.secret.name: Required value: secret file source must specify non-empty secret name",
    "spec.files: Too many: 201: must have at most 200 items",
    'spec.version: Invalid value: "v1": must be a valid semantic version',
    'spec.topology.variables[files]: Invalid value: "demo": must be of type integer',
    'spec.template.spec.joinConfiguration.nodeRegistration.name: Invalid value: "demo"',
    "the bootstrap token of this Machine has expired",
  ])("shows as written a refusal that holds none of those values: %s", (message) => {
    expect(shown(message)).toBe(message);
  });

  it("shows nothing more of the line after a token whose quotes are escaped", () => {
    expect(shown(String.raw`error "the bootstrap token \"made-up\" was not of the form"`)).toBe(
      `error "the bootstrap token ${REST}`,
    );
  });

  it.each([
    { of: "deprecated-condition", reason: "BootstrapTemplateCloningFailed" },
    { of: "operator" },
    { of: "extension-config" },
  ] as const)("is cut in every condition, for $of too", (source) => {
    expect(shownMessage(source, `spec.files[0]: Invalid value: ${FILE}: ${SOURCE}`)).toBe(
      `spec.files[0]: Invalid value: ${NOT_SHOWN}: ${SOURCE}`,
    );
  });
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

// The error of a call to a runtime extension, in the condition that repeats it (SPEC-0014, P12, the sixth row; SPEC-0015,
// P14), as the client of the project words it (cluster-api-v1.15.1:pkg/runtimesdk/client/client.go:350, 480, 505, 691).
describe("the message of a condition that says that a call to a runtime extension failed", () => {
  const ADDRESS =
    "https://made-up-user:***@extensions.example:9443/made-up-path/hooks.runtime.cluster.x-k8s.io/v1alpha1/made-up?made-up-key=made-up&timeout=10s";
  const failed = (address: string) =>
    `failed to call extension handler "demo.demo": http call failed: Post "${address}": dial tcp: lookup extensions.example: no such host`;

  it.each([
    [
      "the VariablesReady of a ClusterClass",
      "VariableDiscovery failed: failed to call DiscoverVariables for patch demo: ",
    ],
    [
      "the TopologyReconciled of a Cluster",
      'error computing the desired state of the Cluster topology: failed to call extension handlers for hook "BeforeClusterUpgrade.hooks.runtime.cluster.x-k8s.io": ',
    ],
    ["the Updating of a Machine", "In-place update failed: "],
    ["what sums up that Machine", "* Machine demo:\n  * Updating: In-place update failed: "],
  ])("shows of the address its scheme, its host and its port alone: %s", (_what, words) => {
    const shown = `${words}${failed("https://extensions.example:9443")}`;

    expect(shownMessage({ of: "condition" }, `${words}${failed(ADDRESS)}`)).toBe(shown);
    expect(shownMessage({ of: "deprecated-condition", reason: "MadeUp" }, `${words}${failed(ADDRESS)}`)).toBe(shown);
  });

  it("does not show the path of a service, nor an address that the project could not compute", () => {
    expect(
      shownMessage({ of: "condition" }, failed("https://demo.demo.svc:443/made-up-path/made-up?timeout=10s")),
    ).toBe(failed("https://demo.demo.svc"));
    expect(
      shownMessage(
        { of: "condition" },
        'failed to call extension handler "demo.demo": failed to get http client: failed to compute URL: parse "https://made-up:made-up@[::1/made-up": missing \']\' in host',
      ),
    ).toBe(
      'failed to call extension handler "demo.demo": failed to get http client: failed to compute URL: parse "https://": missing \']\' in host',
    );
  });

  it("cuts the error of a file in the same message too", () => {
    expect(
      shownMessage({ of: "condition" }, `* A: ${failed(ADDRESS)}\n* B: Failed to prepare spec.files: made-up`),
    ).toBe(
      `* A: ${failed("https://extensions.example:9443")}\n* B: Failed to prepare spec.files: (the rest is not shown: it can quote a file)`,
    );
  });

  it("shows as written the address of a condition with other words", () => {
    const message = `http call failed: Post "${ADDRESS}"`;

    expect(shownMessage({ of: "condition" }, message)).toBe(message);
    expect(shownMessage({ of: "deprecated-condition", reason: undefined }, message)).toBe(message);
  });
});

// The error of a file of a kubeadm configuration (SPEC-0014, P12, fact 16), as the bootstrap provider writes it and as the
// project composes it into the message of what sums it up (cluster-api:util/conditions/merge_strategies.go:374-379,
// 559-596). What the error quotes is made up.
describe("a line that holds the error of a file (SPEC-0014, P12, the first row)", () => {
  const shown = (...lines: readonly string[]) => shownMessage({ of: "condition" }, lines.join("\n")).split("\n");
  const REST = "Failed to prepare spec.files: (the rest is not shown: it can quote a file)";

  it("is cut after the colon", () => {
    expect(
      shown("Failed to prepare spec.files: failed to resolve file source: secret not found: demo/made-up"),
    ).toEqual([REST]);
  });

  it("takes with it every line after it, when its words open a line with no indentation", () => {
    expect(shown('Failed to prepare spec.files: file "/etc/made-up', '": template: made-up', "", "made-up")).toEqual([
      REST,
    ]);
  });

  it("takes with it the lines no less indented, when its words open a bullet, and leaves the first less indented", () => {
    expect(
      shown(
        "* DataSecretAvailable:",
        "  * Failed to prepare spec.files: made-up",
        "  * :1:40: made-up",
        "      made-up",
        "* CertificatesAvailable: Please check",
        "  * more of it",
      ),
    ).toEqual(["* DataSecretAvailable:", `  * ${REST}`, "* CertificatesAvailable: Please check", "  * more of it"]);
  });

  it("takes with it the lines more indented alone, when its words follow others in the line", () => {
    expect(
      shown(
        "* DataSecretAvailable: Failed to prepare spec.files: made-up",
        "  * made-up",
        "* CertificatesAvailable: Please check",
      ),
    ).toEqual([`* DataSecretAvailable: ${REST}`, "* CertificatesAvailable: Please check"]);
  });

  it("is cut each time that the message holds it", () => {
    expect(
      shown(
        "* Machine demo-a:",
        "  * BootstrapConfigReady: Failed to prepare spec.files: made-up",
        "* Machine demo-b:",
        "  * BootstrapConfigReady:",
        "    * Failed to prepare spec.files: made-up",
        "    * made-up",
        "  * NodeHealthy: waiting",
      ),
    ).toEqual([
      "* Machine demo-a:",
      `  * BootstrapConfigReady: ${REST}`,
      "* Machine demo-b:",
      "  * BootstrapConfigReady:",
      `    * ${REST}`,
      "  * NodeHealthy: waiting",
    ]);
  });

  // The project gives no bullet to a line that holds a `* `, as a path can, and four spaces in the place of two when
  // another line of the same message has none.
  it("takes with it a line less indented than itself that the project wrote for the same error, and no line of another", () => {
    expect(
      shown(
        "* DataSecretAvailable:",
        "    Failed to prepare spec.files: file /etc/a* b",
        "  * :1:40: made-up",
        "* CertificatesAvailable: Please check",
      ),
    ).toEqual(["* DataSecretAvailable:", `    ${REST}`, "* CertificatesAvailable: Please check"]);
    expect(
      shown(
        "* DataSecretAvailable:",
        "  Failed to prepare spec.files: file /etc/a* b",
        "* CertificatesAvailable: wait",
      ),
    ).toEqual(["* DataSecretAvailable:", `  ${REST}`, "* CertificatesAvailable: wait"]);
  });

  it("does not end at a line with nothing in it", () => {
    expect(shown("* A:", "  * Failed to prepare spec.files: made-up", "", "  * made-up", "* B: wait")).toEqual([
      "* A:",
      `  * ${REST}`,
      "* B: wait",
    ]);
  });

  it("changes nothing of a message without the words, whatever its lines", () => {
    const message = "* A: failed to prepare spec.files\n\n  * Failed to prepare: https://demo.example/path\r\n";

    expect(shownMessage({ of: "condition" }, message)).toBe(message);
  });
});

describe("a deprecated condition (SPEC-0014, P12, the second row)", () => {
  const ERROR = "failed to resolve file source: secret not found: demo/made-up";

  it("is not shown at all under the reason DataSecretGenerationFailed, whose message is the error alone", () => {
    expect(shownMessage({ of: "deprecated-condition", reason: "DataSecretGenerationFailed" }, ERROR)).toBe(
      "(not shown: it can quote a file)",
    );
  });

  it.each([["CertificatesCorrupted"], ["datasecretgenerationfailed"], [undefined]])(
    "is shown under the reason %s, but for the error of a file that its words name",
    (reason) => {
      expect(shownMessage({ of: "deprecated-condition", reason }, ERROR)).toBe(ERROR);
      expect(shownMessage({ of: "deprecated-condition", reason }, `Failed to prepare spec.files: ${ERROR}`)).toBe(
        "Failed to prepare spec.files: (the rest is not shown: it can quote a file)",
      );
    },
  );
});

describe("the error of a file in the message of a kind that also cuts addresses", () => {
  it.each([{ of: "operator" }, { of: "extension-config" }] as const)("is cut too, for $of", (source) => {
    expect(
      shownMessage(
        source,
        "* A: https://user:made-up@demo.example/made-up\n* B: Failed to prepare spec.files: made-up",
      ),
    ).toBe(
      "* A: https://demo.example\n* B: Failed to prepare spec.files: (the rest is not shown: it can quote a file)",
    );
  });
});
