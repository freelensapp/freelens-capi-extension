/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// The widths of the table of the Members of a control plane (SPEC-0011, P10), as data: what gives way as its box gets
// narrower, in one order for every row, and the floor, under which the table keeps its widths and scrolls inside its
// box. A column is as wide as the widest mark or activity that one of its cells holds now, so that none is ever cut, and
// so that a control plane whose members say little has a table that fits a narrow drawer.
//
// The table is in the small font of the host, and the numbers come from the measure of its marks in Freelens and from
// the font that the host bundles ("Notes and deviations"): never under what the words take, and close to it. The box of
// the table has the width of the drawer less 65 px, the padding of the drawer and its scrollbar: 660 px in the drawer as
// it opens, 725 px wide.

import type { Mark } from "./cluster-cells";
import type { ControlPlaneMember, MemberConditionType } from "./control-plane-members";

// What gives way, in its order: the reasons of every cell of a condition at once, the text of the Version cell, the name
// of the Machine, but for its end, and the health of the State cell. A mark and an activity never do.
export const MEMBER_STEPS = ["reasons", "version", "name", "health"] as const;

export type MemberStep = (typeof MEMBER_STEPS)[number];

// The width of each column, in pixels, which its cells take at least; what the box has left goes to the columns too.
export interface MemberWidths {
  readonly machine: number;
  readonly version: number;
  readonly state: number;
  // In the order of the columns of the conditions.
  readonly conditions: readonly number[];
}

export interface MemberLayout {
  // The steps taken at the width, always the first ones of `MEMBER_STEPS`.
  readonly steps: readonly MemberStep[];
  readonly widths: MemberWidths;
  // The width that the table never goes under, in pixels.
  readonly floor: number;
  // The box is under the floor: it scrolls sideways, alone.
  readonly scrolls: boolean;
}

// The font of the table, in pixels: the small font of the host (`--font-size-small`,
// freelens:packages/core/src/renderer/components/app.scss:47 at v2.2.0).
const FONT = 12;

const em = (width: number) => width * FONT;

// What follows the font of the table: the padding of a cell, on its two sides; the room between two parts of a cell; and
// the longest compact duration of the host, such as `7h59m`, reserved for each one, so that a column does not change its
// width as time passes.
const PADDING = em(0.6);
const GAP = em(0.25);
const DURATION = em(3.12);

// What does not, in pixels: what a mark adds to its word, the padding of a badge of the host, 0.4rem on each side, with
// its border (freelens:packages/core/src/renderer/components/badge/badge.module.scss:34-39), and the spinner of the host
// (freelens:packages/ui-components/spinner/src/spinner.scss:8).
const BADGE = 14.8;
const SPINNER = 24;

// The letters of ASCII, from the space to the tilde, in thousandths of an em, rounded up: their advances in Roboto
// Regular, the font of the host (freelens:packages/core/src/renderer/components/fonts.scss:24-29). Any other letter
// counts as one em, more than the widest of them.
const LETTERS = [
  248, 258, 320, 616, 562, 733, 622, 175, 342, 348, 431, 567, 197, 276, 264, 413, 562, 562, 562, 562, 562, 562, 562,
  562, 562, 562, 243, 212, 509, 549, 523, 473, 898, 653, 623, 651, 656, 569, 553, 682, 713, 272, 552, 627, 539, 874,
  713, 688, 631, 688, 616, 594, 597, 649, 637, 888, 627, 601, 599, 266, 411, 266, 418, 452, 310, 544, 562, 524, 564,
  530, 348, 562, 551, 243, 239, 507, 243, 877, 552, 571, 562, 569, 339, 516, 327, 552, 485, 752, 496, 474, 496, 339,
  244, 339, 681,
];
const ELLIPSIS = em(0.67);

// The width of a text, never under that of the font of the host.
function textWidth(text: string): number {
  let thousandths = 0;

  for (const letter of text) thousandths += LETTERS[letter.charCodeAt(0) - 32] ?? 1000;
  return em(thousandths / 1000);
}

// What a part that can give way keeps before its step is taken: the reason of a condition that is met, one version, and
// the end of a name with some ten letters before it; and what a version shows once it gave way, its first letters and an
// ellipsis.
const REASON = textWidth("Running");
const VERSION = textWidth("v1.37.10");
const NAME = em(8);
const CUT = em(2.5);

// The letters of the end of a name, at most.
const LAST = 10;

// The name of a Machine gives way from its middle: the Machines of one control plane differ in what follows the last
// hyphen alone, so that end of the name is never cut. A longer one, or a name with no hyphen, keeps its last letters.
export function namePartsOf(name: string): { readonly start: string; readonly end: string } {
  const at = Math.max(name.lastIndexOf("-") + 1, name.length - LAST);

  return { start: name.slice(0, at), end: name.slice(at) };
}

// A name once its step was taken: the ellipsis, in the place of its start, and its end.
function cutNameWidth({ name }: ControlPlaneMember): number {
  const { start, end } = namePartsOf(name);

  return (start === "" ? 0 : ELLIPSIS) + textWidth(end);
}

function markWidth({ word, state, since }: Mark): number {
  return (
    BADGE +
    textWidth(state === undefined ? word : `${word} ${state}`) +
    (since === undefined ? 0 : textWidth(" ") + DURATION)
  );
}

const joined = (widths: readonly number[]) =>
  widths.reduce((total, width) => total + width, 0) + Math.max(0, widths.length - 1) * GAP;

const widest = (widths: readonly number[]) => Math.max(0, ...widths);

// A column with the room that it asks for, and once its step was taken.
interface Column {
  readonly whole: number;
  readonly given: number;
}

const columnOf = (whole: number, given: number): Column => ({
  whole: Math.ceil(Math.max(whole, given) + PADDING),
  given: Math.ceil(given + PADDING),
});

function conditionColumn(members: readonly ControlPlaneMember[], type: MemberConditionType): Column {
  const views = members.map(({ conditions }) => conditions.get(type)?.condition);
  const mark = widest(
    views.map((condition) =>
      condition === undefined ? textWidth("N/A") : markWidth({ word: condition.weight, tone: "ok" }),
    ),
  );

  return columnOf(views.some((condition) => condition?.reason !== undefined) ? mark + GAP + REASON : mark, mark);
}

function versionColumn(members: readonly ControlPlaneMember[]): Column {
  const mark = widest(members.map(({ version }) => (version.mark === undefined ? 0 : markWidth(version.mark))));

  return columnOf(mark === 0 ? VERSION : mark + GAP + VERSION, Math.max(mark, CUT));
}

// The activities of a member and then its health. Once the last step was taken, the health shows only in a cell with no
// activity, whole but for the mark of what is stale.
function stateColumn(members: readonly ControlPlaneMember[]): Column {
  const parts = members.map(({ pending, activity, health }) => {
    if (pending) return { activities: [SPINNER], health: [] };
    return {
      activities: activity.marks.map(markWidth),
      health:
        health.mark === undefined
          ? [textWidth("N/A")]
          : [
              markWidth(health.mark),
              ...(health.stale.length === 0 ? [] : [markWidth({ word: "stale", tone: "vague" })]),
            ],
    };
  });

  return columnOf(
    widest(parts.map(({ activities, health }) => joined([...activities, ...health]))),
    widest(parts.map(({ activities, health }) => joined(activities.length > 0 ? activities : health.slice(0, 1)))),
  );
}

// The layout of the table in a box of a width in pixels, for its rows and its columns of conditions, five or three. With
// a box that was not measured yet, an infinite width, no step is taken.
export function memberLayoutOf(
  width: number,
  members: readonly ControlPlaneMember[],
  columns: readonly MemberConditionType[],
): MemberLayout {
  const conditions = columns.map((type) => conditionColumn(members, type));
  // The columns that give way, in the order of the steps.
  const groups: readonly (readonly Column[])[] = [
    conditions,
    [versionColumn(members)],
    [columnOf(NAME, widest(members.map(cutNameWidth)))],
    [stateColumn(members)],
  ];
  const sum = (part: keyof Column, group: readonly Column[]) =>
    group.reduce((total, column) => total + column[part], 0);
  // The width that the table asks for once the first steps were taken, for each number of them.
  const asked = [0, ...MEMBER_STEPS.map((_step, index) => index + 1)].map((taken) =>
    groups.reduce((total, group, index) => total + sum(index < taken ? "given" : "whole", group), 0),
  );
  const fits = asked.findIndex((each) => each <= width);
  const taken = fits === -1 ? MEMBER_STEPS.length : fits;
  const widthsOf = (group: number) => groups[group].map((column) => (group < taken ? column.given : column.whole));
  const floor = asked[MEMBER_STEPS.length];

  return {
    steps: MEMBER_STEPS.slice(0, taken),
    widths: {
      conditions: widthsOf(0),
      version: widthsOf(1)[0],
      machine: widthsOf(2)[0],
      state: widthsOf(3)[0],
    },
    floor,
    scrolls: width < floor,
  };
}
