/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the details of a provider show (SPEC-0016, "The details"), as pure functions of the row that the list shows. This
// part holds the Summary (1) and the states of the drawer; the other sections (P7 to P10) come with the next one.

import { contractWords } from "./provider-rows";
import { PROVIDERS_PAGE_WORDS } from "./words";

import type { ProviderRow, ProvidersNotice } from "./provider-rows";

// The contracts that the objects of the operator of a provider report and that none of its definitions declares, each
// once (P7, fact 4).
function contractsReported({ contracts, operators }: ProviderRow): string[] {
  const declared: readonly string[] = contracts;

  return [
    ...new Set(
      operators.flatMap(({ contract }) => (contract === undefined || declared.includes(contract) ? [] : [contract])),
    ),
  ];
}

// The contracts of a provider, those declared and then those reported alone, as the search of the list matches them
// (P6).
export function contractsOf(row: ProviderRow): string[] {
  return [...row.contracts, ...contractsReported(row)];
}

// The Contract of the Summary (P7, fact 4): the contracts that the definitions declare, newest first, then the one that
// the operator reports where it is not among them, or alone; N/A with why.
export function contractCell(row: ProviderRow): { readonly text: string; readonly tooltip: readonly string[] } {
  const parts = [...row.contracts, ...contractsReported(row).map(PROVIDERS_PAGE_WORDS.contractReported)];
  const notListed =
    row.kinds.state === "na" && row.kinds.why === "not-listed"
      ? [PROVIDERS_PAGE_WORDS.definitionsNotListed, PROVIDERS_PAGE_WORDS.definitionsPermission]
      : undefined;

  return parts.length > 0
    ? { text: parts.join(", "), tooltip: notListed ?? [] }
    : { text: "N/A", tooltip: notListed ?? contractWords(row).tooltip };
}

// What the drawer shows for the label in the address of the page: nothing; the spinner until the first rows; the
// provider; or a label that no row holds, with the notice of each source that was not read whole, which could name it.
export type ProviderDrawerState =
  | { readonly state: "closed" }
  | { readonly state: "pending"; readonly label: string }
  | { readonly state: "shown"; readonly label: string; readonly row: ProviderRow }
  | { readonly state: "not-found"; readonly label: string; readonly notices: readonly ProvidersNotice[] };

export function providerDrawerStateOf(
  label: string | undefined,
  page: {
    // Whether the page draws its rows (`providersPartEnded`, P13).
    readonly ended: boolean;
    readonly rows: readonly ProviderRow[];
    // The notices of the page over its table, those of the definitions included.
    readonly notices: readonly ProvidersNotice[];
  },
): ProviderDrawerState {
  if (label === undefined || label === "") return { state: "closed" };
  if (!page.ended) return { state: "pending", label };

  const row = page.rows.find((each) => each.label === label);

  return row === undefined ? { state: "not-found", label, notices: page.notices } : { state: "shown", label, row };
}
