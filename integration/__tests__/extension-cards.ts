/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions read on the card of an installed extension, on the Extensions page of the host: the version that is
// installed, from the text of its pill, and the word of its provenance, from the attribute of its mark
// (freelens:packages/core/src/renderer/components/extensions/extension-card/). Pure functions, which their unit test
// checks with no app; `extensionProvenance` of `extension-helpers.ts` takes the two values from the card. Its name does
// not match `*.tests.ts`, so Vitest does not collect it as a session.

// The pill reads `v1.2.3`, or, when the marketplace offers a newer version, `v1.2.3`, an arrow (U+2192) and the version
// that the update installs (freelens: extension-version-pill/extension-version-pill.tsx:15-24 at v2.2.0).
const pillPattern = /^v(\d+\.\d+\.\d+(?:[-+][0-9A-Za-z.+-]+)?)(?:\s+\u2192\s+v\S+)?$/;

/**
 * The version of an extension that is installed, from the text of its pill: with no `v`, as a manifest writes it, and
 * never the version of the update that the pill names after it. A text that is no version throws, with the text.
 */
export function cardVersion(text: string): string {
  const version = pillPattern.exec(text.trim())?.[1];

  if (version === undefined) {
    throw new Error(`The card of the extension shows no version where its version stands: "${text}"`);
  }
  return version;
}

// The word that the sessions compare for each mark of the host (freelens: use-extension-card.hook.ts:20-32 at v2.2.0).
// The host tells apart a build whose checksum it checked, `verified`, and one whose build the signed list of the
// marketplace also attests, `attested`: for a session both are verified, since what it asks is whether the host checked
// the file.
const provenances = new Map([
  ["development", "development"],
  ["attested", "verified"],
  ["verified", "verified"],
  ["unverified", "unverified"],
]);

/**
 * The word of the provenance of an installed extension, from the attribute `data-provenance` of the mark of its card:
 * "development" for a folder loaded in place, "verified" for a build whose checksum the host checked, attested or not,
 * and "unverified" for any other. A mark with no attribute, or with a word that the host does not have, throws.
 */
export function cardProvenance(mark: string | null): string {
  const provenance = provenances.get(mark ?? "");

  if (provenance === undefined) {
    throw new Error(
      `The card of the extension has no mark of its provenance that the sessions know: ${mark ?? "none"}`,
    );
  }
  return provenance;
}
