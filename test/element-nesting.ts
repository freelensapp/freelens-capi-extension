/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// Vitest runs this file before each file of tests (`setupFiles` of `vitest.config.ts`). React writes in the console,
// and nowhere else, that a view draws an element where HTML does not allow it, as a component of the host that is a
// block in a paragraph. A session in Freelens fails on that error, and with this check so does the case that draws the
// element. React says it once for each pair of elements in a file of tests, so the first case that draws them fails.

import { format } from "node:util";
import { afterEach, expect } from "vitest";

const NESTING = / cannot be a (?:child|descendant) of <| cannot contain a nested </;

const said: string[] = [];
const { error } = console;

console.error = (...message: unknown[]) => {
  const [line] = format(...message).split("\n", 1);

  if (NESTING.test(line)) said.push(line);
  else error.apply(console, message);
};

afterEach(() => {
  expect(said.splice(0), "what React says of the nesting of the elements").toEqual([]);
});
