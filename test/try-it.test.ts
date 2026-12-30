// TRY-IT.md against what the extension writes (SPEC-0027, T4): every line of `ALLOWED_WRITES` is done by a step, which
// names it in a mark, a comment before the step and above its marks of the pass (`pre-review-walkthrough.test.ts`);
// every mark names a line of that list; and the tour has its six scenes, each with a link to a heading of the page. The
// test reads no other sentence of the document.

import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { ALLOWED_WRITES } from "../src/renderer/writes/cluster-writes";

import type { AllowedWrite } from "../src/renderer/writes/cluster-writes";

const DOCUMENT = readFileSync("docs/development/TRY-IT.md", "utf8");

const COMMENT = /^\s*<!-- .+ -->\s*$/;
const MARK = /^\s*<!-- write: (.+?) -->\s*$/;
const STEP = /^\d+\. /;
const SCENES = 6;

// A line of the list as a mark names it: the verb, the resource with its group, or `*` for the line that takes any, then
// the path or the key; of a kubeconfig the act alone.
function markOf(line: AllowedWrite): string {
  const resource = line.group === "*" ? "*" : `${line.resource}.${line.group}`;

  switch (line.verb) {
    case "patch":
      return `patch ${resource} ${line.path}`;
    case "annotate":
      return `annotate ${resource} ${line.key}`;
    case "kubeconfig":
      return `kubeconfig ${line.act}`;
    default:
      return `${line.verb} ${resource}`;
  }
}

// What is sent as a dry run alone is never written, so no step does it.
const WRITES = ALLOWED_WRITES.filter((line) => !(line.verb === "patch" && line.checkOnly === true)).map(markOf);

// What the marks of the steps say, against the writes of the extension.
function writeProblems(document: string, writes: readonly string[]): string[] {
  const lines = document.split("\n");
  const marks = lines.flatMap((line, index) => {
    const [, write] = MARK.exec(line) ?? [];
    // Other marks can stand between this one and its step, and nothing else.
    const next = lines.slice(index).find((each) => !COMMENT.test(each)) ?? "";

    return write === undefined ? [] : [{ write, isOfStep: STEP.test(next) }];
  });

  return [
    ...marks
      .filter(({ isOfStep }) => !isOfStep)
      .map(({ write }) => `The mark "${write}" stands before no numbered step`),
    ...marks
      .filter(({ write }) => !writes.includes(write))
      .map(({ write }) => `The mark "${write}" names no line of ALLOWED_WRITES`),
    ...writes
      .filter((write) => !marks.some((mark) => mark.write === write))
      .map((write) => `No step names the write "${write}"`),
  ];
}

// The scenes of the tour, a step each with the paragraphs under it, against the headings that they send to.
function tourProblems(document: string): string[] {
  const tour = document.split(/^(?=## )/m).find((section) => section.startsWith("## The tour"));

  if (tour === undefined) return ["The page has no tour"];

  // The id that GitHub gives a heading.
  const ids = [...document.matchAll(/^#+ (.+)$/gm)].map(([, title]) =>
    title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}_ -]/gu, "")
      .replaceAll(" ", "-"),
  );
  // A scene goes on to the next one, or to a new paragraph with no indentation. A line inside a paragraph can have none:
  // the formatter takes it off those that go on with the text of a link.
  const scenes = tour.match(/^\d+\. .*(?:\n(?!\d+\. |\n(?! )).*)*/gm) ?? [];

  return [
    ...(scenes.length === SCENES ? [] : [`The tour has ${scenes.length} scenes, not ${SCENES}`]),
    ...scenes.flatMap((scene) => {
      const links = [...scene.matchAll(/\]\(#([^)\s]+)\)/g)].map(([, id]) => id);
      const name = `Scene ${scene.split(".")[0]} of the tour`;

      return links.length === 0
        ? [`${name} has no link to a heading of the page`]
        : links.filter((id) => !ids.includes(id)).map((id) => `${name} has a link to #${id}, which is no heading`);
    }),
  ];
}

// A document made for the test: a tour, whose last scene writes and has its link in a second paragraph, over two lines as
// the formatter leaves it, and a walk of one step, which writes too.
const LINK = "More: [the walk](#walk-through-the-clusters-by-name).";
const COPY = [
  "# Try it",
  "",
  "## The tour, in ten minutes",
  "",
  ...[1, 2, 3, 4, 5].map((scene) => `${scene}. **A scene.** Click it. ${LINK}`),
  "<!-- write: delete clusters.cluster.x-k8s.io -->",
  "6. **A deletion.** Click the bin.",
  "",
  `   Elsewhere, click another. ${LINK.replace("the walk", "the\nwalk")}`,
  "",
  "To go back to the start, make them again.",
  "",
  "## Walk through the Clusters, by name",
  "",
  "<!-- write: patch * /spec/replicas -->",
  "<!-- pre-review: clusters demo -->",
  "1. **The page.** Open it.",
].join("\n");
const COPY_WRITES = ["patch * /spec/replicas", "delete clusters.cluster.x-k8s.io"];

describe("the steps of TRY-IT.md against the writes of the extension (T4)", () => {
  it("hold on a document whose steps name every write, each in a mark that is one of them", () => {
    expect(writeProblems(COPY, COPY_WRITES)).toEqual([]);
  });

  it("fail on a write that no step names", () => {
    expect(writeProblems(COPY, [...COPY_WRITES, "kubeconfig add"])).toEqual([
      'No step names the write "kubeconfig add"',
    ]);
  });

  it("fail on a mark that names no line of the list", () => {
    expect(writeProblems(COPY.replace("/spec/replicas", "/spec/replica"), COPY_WRITES)).toEqual([
      'The mark "patch * /spec/replica" names no line of ALLOWED_WRITES',
      'No step names the write "patch * /spec/replicas"',
    ]);
  });

  it("fail on a mark that stands before no numbered step, or apart from it", () => {
    expect(writeProblems(COPY.replace("1. **The page.**", "**The page.**"), COPY_WRITES)).toEqual([
      'The mark "patch * /spec/replicas" stands before no numbered step',
    ]);
    expect(writeProblems(COPY.replace("6. **A deletion.**", "\n6. **A deletion.**"), COPY_WRITES)).toEqual([
      'The mark "delete clusters.cluster.x-k8s.io" stands before no numbered step',
    ]);
  });

  it("name a line of ALLOWED_WRITES by its verb, its resource and its field, and none that is a dry run alone", () => {
    expect(WRITES).toEqual(
      expect.arrayContaining([
        "patch clusters.cluster.x-k8s.io /spec/paused",
        "annotate machines.cluster.x-k8s.io cluster.x-k8s.io/delete-machine",
        "delete machines.cluster.x-k8s.io",
        "create clusters.cluster.x-k8s.io",
        "kubeconfig add",
        "patch * /spec/replicas",
      ]),
    );
    expect(WRITES.filter((write) => write.endsWith(" /spec/version"))).toEqual([]);
  });

  it("hold on TRY-IT.md as it is", () => {
    expect(writeProblems(DOCUMENT, WRITES)).toEqual([]);
  });
});

describe("the tour of TRY-IT.md (T4)", () => {
  it("holds on a document with six scenes, each with a link to a heading", () => {
    expect(tourProblems(COPY)).toEqual([]);
  });

  it("fails on a document with no tour, and on a tour that has not six scenes", () => {
    expect(tourProblems(COPY.replace("## The tour", "## A tour"))).toEqual(["The page has no tour"]);
    expect(tourProblems(COPY.replace(/^5\. .*\n/m, ""))).toEqual(["The tour has 5 scenes, not 6"]);
  });

  it("fails on a scene with no link, and on a link to a heading that is not there", () => {
    expect(tourProblems(COPY.replace(LINK, ""))).toEqual(["Scene 1 of the tour has no link to a heading of the page"]);
    expect(tourProblems(COPY.replace("#walk-through-the-clusters-by-name", "#walk-through-the-clusters"))).toEqual([
      "Scene 1 of the tour has a link to #walk-through-the-clusters, which is no heading",
    ]);
  });

  it("holds on TRY-IT.md as it is", () => {
    expect(tourProblems(DOCUMENT)).toEqual([]);
  });
});
