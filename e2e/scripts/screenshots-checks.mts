/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What `pnpm screenshots` decides with no effect (SPEC-0027, P7, P8): its arguments, the profile of the official
// Freelens, and what no picture may show. test/screenshots.test.ts tries it; screenshots.mts acts.

import { join, resolve } from "node:path";

/** What tells the computer that takes the pictures, and what the objects of the demo hold, as one text. */
export interface PictureFacts {
  readonly hostname: string;
  readonly user: string;
  readonly home: string;
  readonly demo: string;
}

const escaped = (text: string) => text.replaceAll(/[.*+?^${}()|[\]\\]/g, "\\$&");

// Whether a text holds a name as a word of its own, whatever its case: `web` is not found in `web-prod`, whose hyphen
// goes on with the name.
function namesWord(text: string, word: string): boolean {
  return word.length > 1 && new RegExp(`(?<![\\w-])${escaped(word)}(?![\\w-])`, "i").test(text);
}

const matches = (text: string, pattern: RegExp) => [...new Set([...text.matchAll(pattern)].map((match) => match[0]))];

const ADDRESS = /(?<![\d.])(?:\d{1,3}\.){3}\d{1,3}(?![\d.])/g;
const LONG_ADDRESS =
  /(?<![\w:])(?:(?:[0-9a-f]{1,4}:){4,7}[0-9a-f]{1,4}|[0-9a-f]{1,4}(?::[0-9a-f]{1,4})*::[0-9a-f:]*)(?![\w:])/gi;
const HOST = /(?<=\bhttps?:\/\/)[^\s/:?#"'<>)]+/gi;
const MAIL = /(?<![\w.@/-])[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g;

// The forms of a credential, each with its name: what is said of one is its name, never the text that was found.
const CREDENTIALS: readonly (readonly [string, RegExp])[] = [
  ["a PEM block", /-----BEGIN [A-Z ]+-----/],
  ["a JSON Web Token", /\beyJ[\w-]{8,}\.[\w-]{8,}/],
  ["a token of GitHub", /\b(?:gh[pousr]_\w{16,}|github_pat_\w{16,})/],
  ["a token of npm", /\bnpm_[A-Za-z0-9]{16,}/],
  ["a bootstrap token of kubeadm", /(?<![\w.-])[a-z0-9]{6}\.[a-z0-9]{16}(?![\w.-])/],
];

/**
 * What a text of the window holds that no picture may show (P8): the name of the computer or of its user, a folder of a
 * user, an address that no object of the demo holds, or a credential. Empty for a text that a picture may show.
 */
export function forbiddenIn(text: string, { hostname, user, home, demo }: PictureFacts): string[] {
  const outside = (address: string) => !demo.includes(address) && !/^(?:127\.|0\.0\.0\.0$|localhost$)/.test(address);
  const names = [...new Set([hostname, hostname.split(".")[0] ?? ""])];

  return [
    ...(names.some((name) => namesWord(text, name)) ? ["the name of the computer"] : []),
    ...(user !== "root" && namesWord(text, user) ? ["the name of its user"] : []),
    ...(text.includes(home) || /(?:\/home\/|\/Users\/|[A-Z]:\\Users\\)[\w.-]+/.test(text)
      ? ["a folder of a user"]
      : []),
    ...[...matches(text, ADDRESS), ...matches(text, LONG_ADDRESS), ...matches(text, HOST), ...matches(text, MAIL)]
      .filter(outside)
      .map((address) => `the address ${address}, which no object of the demo holds`),
    ...CREDENTIALS.filter(([, pattern]) => pattern.test(text)).map(([sort]) => sort),
  ];
}

/** The pictures of the README, by their files in `docs/screenshots/`. */
export const PICTURES = [
  "overview-dark.png",
  "cluster-tree-dark.png",
  "upgrade-dark.png",
  "clusters-dark.png",
  "control-plane-dark.png",
  "rollout-dark.png",
  "scale-dark.png",
  "create-dark.png",
] as const;

export type Picture = (typeof PICTURES)[number];

/** The pictures that a list names, every one when it names none. It throws on a name that is none of them. */
export function picturesOf(names: readonly string[]): readonly Picture[] {
  const unknown = names.filter((name) => !PICTURES.some((picture) => picture === name));

  if (unknown.length > 0) throw new Error(`${unknown.join(", ")}: none of ${PICTURES.join(", ")}`);
  return PICTURES.filter((picture) => names.length === 0 || names.includes(picture));
}

/** The extension that the pictures show unless a run names another: the prerelease that npm has. */
export const PUBLISHED = "@freelensapp/capi-extension@next";

export interface ScreenshotsRun {
  /** The program of the official Freelens. */
  readonly freelens: string;
  /** What the Extensions page installs: a name on npm, or the path of a package. */
  readonly extension: string;
  readonly pictures: readonly Picture[];
}

// Where the installer of each system puts the program.
const PROGRAMS: Partial<Record<NodeJS.Platform, string>> = {
  darwin: "/Applications/Freelens.app/Contents/MacOS/Freelens",
  linux: "/opt/Freelens/freelens",
};

const USAGE =
  "Usage: pnpm screenshots [--freelens <program>] [--extension <name or package>] [<picture>...], with the demo and its fleet up";

/** The run that the arguments ask, on a system. It throws, with the usage, on anything else. */
export function screenshotsRunOf(argv: readonly string[], platform: NodeJS.Platform, cwd: string): ScreenshotsRun {
  const pictures: string[] = [];
  let freelens = PROGRAMS[platform];
  let extension = PUBLISHED;

  for (let at = 0; at < argv.length; at++) {
    const [argument, value] = [argv[at] ?? "", argv[at + 1]];

    if (argument === "--freelens" || argument === "--extension") {
      if (value === undefined || value.startsWith("--")) throw new Error(USAGE);
      if (argument === "--freelens") freelens = resolve(cwd, value);
      // A path is a package on the disk; any other word is a name on npm.
      else extension = /^(?:[./]|[A-Z]:)/.test(value) ? resolve(cwd, value) : value;
      at++;
    } else if (/^[a-z-]+\.png$/.test(argument)) {
      pictures.push(argument);
    } else {
      throw new Error(USAGE);
    }
  }
  if (freelens === undefined) throw new Error(`${USAGE}. On ${platform} it needs --freelens`);
  return { freelens, extension, pictures: picturesOf(pictures) };
}

/**
 * The user store of a new profile of the official Freelens: the cluster of the demo, and the default theme in its dark
 * variant. The preference of a new profile is the variant of the system, light where nothing says it.
 */
export function profileOfPictures(
  folder: string,
  kubeconfig: string,
): { readonly file: string; readonly store: unknown } {
  return {
    file: join(folder, "Freelens", "lens-user-store.json"),
    store: {
      preferences: {
        allowErrorReporting: false,
        theme: "freelens",
        themeVariant: "dark",
        syncKubeconfigEntries: [{ filePath: kubeconfig }],
      },
    },
  };
}
