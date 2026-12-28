/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the views show of a message that can repeat a text that a user wrote (SPEC-0014, P12), decided by the maintainer
// on 2026-12-25, one rule for four specs: the message is shown as the project wrote it, cut as the table of that rule
// says, and cut here, in one place of the code. Whoever reads a message says what it is the message of, and each row of
// the table is a member of `MessageSource`, which comes with the pull request that needs it. Where an address ends, when
// its scheme alone shows because an `@` follows its host, and "(not shown)" for the piece of an address that an error
// quotes amend that rule, as the maintainer decided on 2026-12-26 (SPEC-0014, "Notes and deviations").

// What a message is of: an Event of Kubernetes, with its reason (SPEC-0017, P4); a condition of a kind of the Cluster API
// Operator, whose error can repeat an address of its `fetchConfig` (SPEC-0016, P7, fact 9); or a condition of an
// ExtensionConfig, whose `Discovered` repeats the URL that the discovery called, with its user, its path and its query
// (SPEC-0015, P14, fact 9); a condition of any other object, a line of which can repeat the error of a file of a kubeadm
// configuration, the refusal of such a configuration with a value of it, or the address of a runtime extension whose
// call failed; or a deprecated condition of `status.deprecated.v1beta1`, with its reason, whose message can hold the
// same, or be that error of a file alone (SPEC-0014, fact 16).
export type MessageSource =
  | { readonly of: "event"; readonly reason: string | undefined }
  | { readonly of: "operator" }
  | { readonly of: "extension-config" }
  | { readonly of: "condition" }
  | { readonly of: "deprecated-condition"; readonly reason: string | undefined };

// The reasons of the events that can repeat the kubeadm configuration of a control plane: the control plane writes under
// them the refusal of the KubeadmConfig that it makes from its own configuration, and the webhook of the project puts in
// that refusal a whole entry of its files or of its users (SPEC-0017, E10), which the views never show (SPEC-0001, A3,
// R3.36). The reason alone decides, whoever writes the event.
const KUBEADM_REASONS: readonly string[] = ["FailedInitialization", "FailedScaleUp"];

const KUBEADM_NOT_SHOWN =
  "Not shown: it can repeat the kubeadm configuration of the control plane. The details of the host show it.";

// What the cut looks for in a message: the scheme that opens an address; and the piece of an address that the library
// which refuses one quotes after it, as in `invalid port ":made-up" after host`, which can be a part of a password.
const CUT = /(invalid (?:port|URL escape|character) \\*)(?=")|[A-Za-z][A-Za-z0-9+.-]*:\/\//g;

// An address that no quote opens: to the next space or quote; a quote before an `@` of the same run does not end it, so
// that what follows such a quote in a password goes too.
const UNQUOTED = /(?:\S*@)?[^\s"'`]*/y;

// What follows a quote that stands inside a user or a password, and not after it: an `@` before a space or a quote.
const STILL_INSIDE = /[^\s"'`]*@/y;

// An `@` that is not that of the digest of an image, as `@sha256:`.
const AT = /@(?!sha\d+:)/;

function matchAt(pattern: RegExp, text: string, at: number): string | undefined {
  pattern.lastIndex = at;
  return pattern.exec(text)?.[0];
}

function endOfLine(text: string, at: number): number {
  const newline = text.indexOf("\n", at);

  return newline < 0 ? text.length : newline;
}

function backslashesBefore(text: string, at: number): number {
  let count = 0;

  while (text[at - count - 1] === "\\") count++;
  return count;
}

// Whether a quote with some backslashes before it closes one that was opened with `opened` of them: a text quoted
// inside a quoted text has each of its quotes and of its backslashes escaped once more, and the quote of the text
// around it closes it too.
function closes(backslashes: number, opened: number): boolean {
  if (backslashes % 2 === 0) return true;
  return opened > 0 && closes((backslashes - 1) / 2, Math.floor((opened - 1) / 2));
}

// Where the text that the quote at `open` opens ends, and where what follows its closing quote starts: at the matching
// quote that is not escaped, else at the end of the line.
function quoted(text: string, open: number): { readonly end: number; readonly next: number } {
  const lineEnd = endOfLine(text, open);
  const opened = backslashesBefore(text, open);

  for (let at = text.indexOf(text[open], open + 1); at >= 0 && at < lineEnd; at = text.indexOf(text[open], at + 1)) {
    const backslashes = backslashesBefore(text, at);

    if (closes(backslashes, opened) && matchAt(STILL_INSIDE, text, at + 1) === undefined) {
      return { end: at - Math.min(backslashes, opened), next: at + 1 };
    }
  }
  return { end: lineEnd, next: lineEnd };
}

// What comes before the first `/`, `?` or `#` of an address, from what follows its scheme.
function authorityOf(rest: string): string {
  return rest.split(/[/?#]/, 1)[0] ?? "";
}

// Whether what stands as the host of an address, from what follows its scheme, can be a part of a user or of a password:
// an `@` follows the first `/`, `?` or `#`, one of which a user or a password can hold not escaped. A message can name an
// image, whose digest is not such an `@`; the endpoint of an ExtensionConfig names none, so each one counts there
// (SPEC-0015, P14).
export function hostCanBeUser(rest: string, at: RegExp = /@/): boolean {
  return at.test(rest.slice(authorityOf(rest).length));
}

// The host of an address with its port, from what follows its scheme; none when it does not parse, nor when it can be a
// part of a user or of a password. The default port of a scheme is not written, as `URL` gives it.
function hostOf(scheme: string, rest: string): string {
  const authority = authorityOf(rest);

  if (hostCanBeUser(rest, AT)) return "";
  try {
    return new URL(`${scheme}${authority.slice(authority.lastIndexOf("@") + 1)}`).host;
  } catch {
    return "";
  }
}

// The message with each address as its scheme, its host and its port, or as its scheme alone where `hostOf` gives no
// host; the rest as written (SPEC-0014, P12). An address goes from its scheme to the quote that closes the one before
// it, spaces included, or, with no quote before it, to the next space or quote. The user and the password, before the
// last `@` of the authority, and the path, the query and the fragment never remain of what the address holds so. A mark
// of the sentence that touches an address with no quote is a part of it, and is cut with it: the safe side.
//
// What can still show, as SPEC-0014 declares it ("Notes and deviations"): what follows a space in a user or in a
// password, with no quote before the address; what follows a quote that is not escaped in one, when a space comes before
// the `@`, or another quote where a quote opened the address; and the start of a user, which reads as the host before
// such a space, or which an error names on its own as the host that it looked for.
function withAddressesCut(message: string): string {
  let shown = "";
  let from = 0;

  for (const match of message.matchAll(CUT)) {
    if (match.index < from) continue;

    const start = match.index + match[0].length;

    if (match[1] !== undefined) {
      shown += `${message.slice(from, match.index)}${match[1].replace(/\\+$/, "")}(not shown)`;
      from = quoted(message, start).next;
      continue;
    }

    const end = /["'`]/.test(message[match.index - 1] ?? "")
      ? quoted(message, match.index - 1).end
      : start + (matchAt(UNQUOTED, message, start) ?? "").length;

    shown += `${message.slice(from, start)}${hostOf(match[0], message.slice(start, end))}`;
    from = end;
  }
  return shown + message.slice(from);
}

// The words under which the bootstrap provider writes the error of a file of a kubeadm configuration, which holds the path
// of the file, the names of its Secret or a word of its content, and what stands in the place of that error.
const FILE_ERROR = "Failed to prepare spec.files:";
const FILE_REST = " (the rest is not shown: it can quote a file)";

// The reason of the deprecated condition that holds that error alone, with none of the words above it, and what stands in
// the place of its message (SPEC-0014, fact 16).
const FILE_REASON = "DataSecretGenerationFailed";
const FILE_NOT_SHOWN = "(not shown: it can quote a file)";

function indentationOf(line: string): number {
  return line.length - line.trimStart().length;
}

// The message with each line that holds the words cut after their colon, and with none of the lines that go on with the
// same error (SPEC-0014, P12): those more indented than it, or, when the words open the line or its bullet, those no less
// indented, since the project makes a bullet of each line of the error, all at one indentation. A line with nothing in it
// ends no error.
//
// One line of such an error can be deeper than the others, that of the words too: the project gives no bullet to a line
// that holds a `* ` of its own, as a path can, and indents it by two spaces more
// (cluster-api:util/conditions/merge_strategies.go:571-590). So the lines
// of an error that its own line opens are all those deeper than the line above it, the bullet of its condition or of its
// object, when that one is less indented.
function withFilesCut(message: string): string {
  if (!message.includes(FILE_ERROR)) return message;

  const shown: string[] = [];
  // The indentation from which a line belongs to the error above it; undefined outside an error.
  let from: number | undefined;
  let above = -1;

  for (const line of message.split("\n")) {
    const indentation = indentationOf(line);

    if (from !== undefined && (line.trim() === "" || indentation >= from)) continue;

    const at = line.indexOf(FILE_ERROR);

    if (at < 0) {
      from = undefined;
      shown.push(line);
    } else {
      const opensLine = /^\s*(?:\*\s+)?$/.test(line.slice(0, at));

      from = opensLine ? Math.min(indentation, above + 1) : indentation + 1;
      shown.push(`${line.slice(0, at + FILE_ERROR.length)}${FILE_REST}`);
    }
    above = indentation;
  }
  return shown.join("\n");
}

// What stands before a refused value of a kubeadm configuration that no view may show (SPEC-0001, R3.36): the path of its
// field, an entry of the files, of the users or of the bootstrap tokens, or a part of the discovery of a join, then the
// words of the library of Kubernetes, which writes the whole entry after them, as JSON
// (cluster-api-v1.15.1:bootstrap/kubeadm/webhooks/admission/kubeadmconfig.go:98-104, 147-157, 181-190, 202-212;
// `ErrorBody` of k8s.io/apimachinery, pkg/util/validation/field/errors.go, at the versions of the two releases, v0.36.3
// and v0.37.3). A token that the project cannot read has words of its own
// (cluster-api-v1.15.1:api/bootstrap/kubeadm/v1beta2/kubeadm_types.go:1026).
const REFUSED =
  /(?:\b(?:files|users|bootstrapTokens)\[\d+\]|\bjoinConfiguration\.discovery\b)[\w.[\]-]*: (?:Invalid value|Unsupported value|Duplicate value|Not found): |\bthe bootstrap token (?=\\*")/g;
const VALUE_NOT_SHOWN = "(not shown: it can hold a file, a password or a token)";
const VALUE_REST = "(the rest is not shown: it can hold a file, a password or a token)";

// Where a value that the library writes ends: the JSON of an object or of a list, on one line since JSON escapes a new
// line, or a text in quotes. None for what is neither, as an object that is not JSON, and for a value cut before its end,
// or inside a text that escapes its quotes, where no quote of it closes.
function endOfValue(text: string, start: number): number | undefined {
  const lineEnd = endOfLine(text, start);
  let depth = 0;
  let inText = false;

  for (let at = start; at < lineEnd; at++) {
    const sign = text[at];

    if (inText) {
      if (sign === "\\") at++;
      else if (sign === '"') inText = false;
    } else if (sign === '"') {
      inText = true;
    } else if (sign === "{" || sign === "[") {
      depth++;
    } else if (sign === "}" || sign === "]") {
      depth--;
    } else if (depth === 0) {
      return undefined;
    }
    if (depth === 0 && !inText) return at + 1;
  }
  return undefined;
}

// The message with none of the refused values of a kubeadm configuration (SPEC-0014, P12): the path of the field stays,
// and so does why it was refused, after the value. Where the end of a value is not found, the rest of its line goes.
function withRefusedValuesCut(message: string): string {
  let shown = "";
  let from = 0;

  for (const match of message.matchAll(REFUSED)) {
    if (match.index < from) continue;

    const start = match.index + match[0].length;
    const end = endOfValue(message, start);

    shown += `${message.slice(from, start)}${end === undefined ? VALUE_REST : VALUE_NOT_SHOWN}`;
    from = end ?? endOfLine(message, start);
  }
  return shown + message.slice(from);
}

// What a condition of any object can repeat of a kubeadm configuration: the error of one of its files, and its refusal.
function withKubeadmCut(message: string): string {
  return withRefusedValuesCut(withFilesCut(message));
}

// The words that the project puts before every error of a call to a runtime extension, whichever condition repeats it: the
// `VariablesReady` of a ClusterClass, the `TopologyReconciled` of a Cluster or the `Updating` of a Machine
// (cluster-api-v1.15.1:pkg/runtimesdk/client/client.go:350, 480, 505). The error quotes the address that the call used,
// with the user, the path and the query of the `clientConfig` of the ExtensionConfig (SPEC-0015, P14).
const EXTENSION_CALL = "failed to call extension handler";

// What a condition of an object of no kind named above, deprecated or not, can repeat: of a kubeadm configuration, and,
// where a call to a runtime extension failed, the address of that extension. The addresses of any other message stay.
function withConditionCut(message: string): string {
  const shown = withKubeadmCut(message);

  return message.includes(EXTENSION_CALL) ? withAddressesCut(shown) : shown;
}

// The message as a view shows it: as written, cut where it can repeat a text that a user wrote, or the words that say why
// it is not shown.
export function shownMessage(source: MessageSource, message: string): string {
  switch (source.of) {
    case "event":
      return source.reason !== undefined && KUBEADM_REASONS.includes(source.reason) ? KUBEADM_NOT_SHOWN : message;
    case "operator":
    case "extension-config":
      return withAddressesCut(withKubeadmCut(message));
    case "condition":
      return withConditionCut(message);
    case "deprecated-condition":
      return source.reason === FILE_REASON ? FILE_NOT_SHOWN : withConditionCut(message);
  }
}
