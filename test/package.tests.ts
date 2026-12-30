/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The package as it goes to npm, from the files that `pnpm build` wrote (SPEC-0027, C6 to C9): `pnpm package:check`,
// after the build. Its name does not match `*.test.ts`, so the unit suite, which needs no build, does not collect it.

import { execFileSync } from "node:child_process";
import { readdirSync, readFileSync, statSync } from "node:fs";
import * as path from "node:path";
import { describe, expect, it } from "vitest";

const DIST = "dist";

// What ships, and nothing else: a file more is one that nobody chose to publish.
const FILES = [
  "LICENSE",
  "README.md",
  "dist/main.js",
  "dist/main.js.map",
  "dist/renderer.css",
  "dist/renderer.js",
  "dist/renderer.js.map",
  "package.json",
];

// The code of others in each bundle, by its map: every package with the license that it declares, once for each copy of
// it. The host gives the rest, and installs no dependency of an extension: one that a bundle lost would not be found.
const BUNDLED = {
  "main.js.map": ["@freelensapp/extensions, MIT", "js-yaml, MIT"],
  "renderer.js.map": ["@freelensapp/extensions, MIT", "js-yaml, MIT"],
};

// The most bytes of each file that Freelens loads, a quarter above its size when the ceiling was set. A change that passes
// one moves it here, in its own pull request, with the new size beside it.
const CEILINGS: Readonly<Record<string, number>> = {
  // 157,191 bytes on 2026-12-30.
  "main.js": 196_500,
  // 57,277 bytes on 2026-12-30.
  "renderer.css": 71_600,
  // 2,083,112 bytes on 2026-12-30.
  "renderer.js": 2_604_000,
};

// The folders where the files of a user are, on each system that builds the extension.
const FOLDER_OF_A_USER = /\/(?:Users|home|root|private)\/|[A-Za-z]:\\+Users\\+/;
// The checkout, wherever it is, as a source writes it, as JSON does and with the separators of an import.
const CHECKOUT = process.cwd();
const CHECKOUT_FORMS = new Set([CHECKOUT, JSON.stringify(CHECKOUT).slice(1, -1), CHECKOUT.replaceAll("\\", "/")]);

/** The folder of the package that a module of a map belongs to; undefined for a source of the extension. */
function packageFolderOf(source: string): string | undefined {
  if (source.startsWith("../src/")) return undefined;
  // The last folder of modules in the path is the one of the package, past the store of pnpm.
  return /^.*\/node_modules\/(?:@[^/]+\/)?[^/]+/.exec(source)?.[0] ?? source;
}

describe("the package", () => {
  it("has the two bundles, their maps, the stylesheet, the license and the README, and nothing else (C6)", () => {
    const packed = JSON.parse(execFileSync("pnpm", ["pack", "--dry-run", "--json"], { encoding: "utf8" }));
    const files = packed.files.map((file: { path: string }) => file.path);

    expect(files.sort()).toEqual(FILES);
  });

  it("names no folder of a user and not the checkout that it was built from (C7)", () => {
    const found = readdirSync(DIST).flatMap((file) => {
      const text = readFileSync(path.join(DIST, file), "utf8");
      const places = [text.search(FOLDER_OF_A_USER), ...[...CHECKOUT_FORMS].map((form) => text.indexOf(form))];

      return places.filter((at) => at >= 0).map((at) => `${file}: ${text.slice(Math.max(0, at - 30), at + 60)}`);
    });

    expect(found).toEqual([]);
  });

  it("bundles the code of two packages beside its own, one copy of each, both under MIT (C8)", () => {
    const maps = readdirSync(DIST).filter((file) => file.endsWith(".map"));
    const bundled = maps.map((file) => {
      const { sources }: { sources: string[] } = JSON.parse(readFileSync(path.join(DIST, file), "utf8"));
      const folders = new Set(sources.map(packageFolderOf).filter((folder) => folder !== undefined));
      // By the package that the bundle was made from, not by one of the same name elsewhere.
      const packages = [...folders].map((folder) => {
        const { name, license } = JSON.parse(readFileSync(path.join(DIST, folder, "package.json"), "utf8"));

        return `${name}, ${license}`;
      });

      return [file, packages.sort()];
    });

    expect(Object.fromEntries(bundled)).toEqual(BUNDLED);
  });

  it("keeps each file that Freelens loads under its ceiling (C9)", () => {
    const over = Object.entries(CEILINGS)
      .map(([file, ceiling]) => ({ file, bytes: statSync(path.join(DIST, file)).size, ceiling }))
      .filter(({ bytes, ceiling }) => bytes > ceiling);

    expect(over).toEqual([]);
  });
});
