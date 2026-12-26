/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The search of a list of the host, as a session writes it (SPEC-0004, "Notes and deviations"). The host keeps the
// last search of a list for the namespaces of the filter, and an input of the search that mounts takes it back and
// takes the focus
// (freelens:packages/core/src/renderer/components/input/search-input-url.tsx:100-117;
// freelens:packages/core/src/renderer/components/input/search-input.tsx:28). A page of the extension mounts its list
// again as a store joins it, when the first load of its rows names the kinds of a provider (SPEC-0004, P19), so a list
// has a new input a moment after its page opens. `fill` of Playwright selects the text of the input and then inserts
// its own, in two steps: when the new input comes between them, the text lands in it after the search that it took
// back, nothing selected, and the input then holds both, which no row matches. So a session writes a search through
// `writeSearch`, which reads the input after each fill and fills again until it holds the text alone. Its name does
// not match `*.tests.ts`, so Vitest does not collect it as a session.

/** The input of a search, as a session reaches it: the two members of a `Locator` of Playwright that the write uses. */
export interface SearchInput {
  fill(text: string): Promise<unknown>;
  inputValue(): Promise<string>;
}

/** How long a write of a search may last, and the clock that it reads. */
export interface SearchWrite {
  /** The milliseconds that the write may last, from its first fill. */
  timeout: number;
  /** The time now, in milliseconds. */
  now: () => number;
}

const DEFAULT_WRITE: SearchWrite = { timeout: 60 * 1000, now: Date.now };

/**
 * Writes a text in the search of a list, and returns once the input holds that text alone, after as many fills as it
 * took, which it returns. It fails when the input still holds something else once the time is over.
 */
export async function writeSearch(
  input: SearchInput,
  text: string,
  { timeout, now }: SearchWrite = DEFAULT_WRITE,
): Promise<number> {
  const started = now();

  for (let fills = 1; ; fills += 1) {
    await input.fill(text);

    const held = await input.inputValue();

    if (held === text) return fills;
    if (now() - started >= timeout) {
      throw new Error(`The search holds "${held}" after ${fills} fills with "${text}"`);
    }
  }
}
