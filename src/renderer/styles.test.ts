import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";
import { describe, expect, it } from "vitest";

// The cases of SPEC-0004, "Tests", "Unit", `styles.test.ts`: the stylesheets of the view author no color, only the
// tokens of the theme and `transparent` (P21; kit, `docs/design.md`, "Theme"); the columns of state keep their room in
// a narrow window while those of the domain give theirs, the class and the version first and the name last (P7); and no
// cell of the list holds more than one line (kit, `docs/design.md`, "Lists"; P12). And those of SPEC-0005, "Tests",
// "Unit", `styles.test.ts` (P9, P18), for the stylesheet of the tree of a Cluster: one line in every cell, cut with an
// ellipsis by the element that holds its content; the columns of state that keep their room and those of the domain
// that give theirs, Replicas and Version first and the name last; the indentation in the spacing of the host; the
// outline of the active row; and the chain of flexible boxes down to the virtual list, each of which may shrink. And,
// for the table of the MachineSets in the details of a MachineDeployment (SPEC-0009, P9), the widths of its columns:
// their sum fits the drawer as it opens, and the widest mark of each column of state fits it whole.

const RENDERER = join(process.cwd(), "src", "renderer");

function stylesheets(folder: string): string[] {
  return readdirSync(folder).flatMap((name) => {
    const path = join(folder, name);

    if (statSync(path).isDirectory()) return stylesheets(path);
    return /\.(s?css)$/.test(name) ? [path] : [];
  });
}

// The named colors of CSS, which a stylesheet of the view never writes.
const NAMED_COLORS =
  `aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown
burlywood cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen darkslateblue
darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue firebrick floralwhite
forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew hotpink indianred indigo ivory
khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan lightgoldenrodyellow lightgray lightgreen
lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray lightslategrey lightsteelblue lightyellow lime
limegreen linen magenta maroon mediumaquamarine mediumblue mediumorchid mediumpurple mediumseagreen mediumslateblue
mediumspringgreen mediumturquoise mediumvioletred midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive
olivedrab orange orangered orchid palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum
powderblue purple rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue
slateblue slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke
yellow yellowgreen`.split(/\s+/);

// The colors that a stylesheet writes other than through a token or `transparent`.
function colorsOf(text: string): string[] {
  const values = [...text.matchAll(/^\s*[-\w]+\s*:\s*([^;{}]+);/gm)].map((match) => match[1]);
  const found: string[] = [];

  for (const value of values) {
    const bare = value.replace(/var\(--[\w-]+\)/g, "").replace(/--[\w-]+/g, "");

    found.push(...(bare.match(/#[0-9a-f]{3,8}\b/gi) ?? []));
    found.push(...(bare.match(/\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color)\(/gi) ?? []));
    found.push(...bare.split(/[^a-z]+/i).filter((word) => NAMED_COLORS.includes(word.toLowerCase())));
  }
  return found;
}

// What the rule of a column of a list sets: its flex, and the least and the most that it takes.
interface ColumnRule {
  grow: number;
  shrink: number;
  basis: string;
  minWidth?: string;
  maxWidth?: string;
}

// The rule of each column of the list, from the classes of the head cells that the layout copies to the cells.
function columnsOf(text: string): Map<string, ColumnRule> {
  const columns = new Map<string, ColumnRule>();

  for (const match of text.matchAll(/((?:&\.\w+\s*,?\s*)+)\{([^}]*)\}/g)) {
    const flex = /flex:\s*([\d.]+)\s+([\d.]+)\s+([^;]+);/.exec(match[2]);
    const minWidth = /min-width:\s*([^;]+);/.exec(match[2])?.[1];
    const maxWidth = /max-width:\s*([^;]+);/.exec(match[2])?.[1];

    if (!flex) continue;
    for (const name of match[1].matchAll(/&\.(\w+)/g)) {
      const [grow, shrink] = [Number(flex[1]), Number(flex[2])];

      columns.set(name[1], { grow, shrink, basis: flex[3].trim(), minWidth, maxWidth });
    }
  }
  return columns;
}

// The body of the rule of a selector that starts a line, the rules nested in it included, up to its closing brace.
function blockOf(text: string, selector: string): string {
  const start = text.indexOf(`\n${selector} {`);

  if (start === -1) return "";

  const open = text.indexOf("{", start);
  let depth = 0;

  for (let index = open; index < text.length; index++) {
    if (text[index] === "{") depth += 1;
    if (text[index] === "}") depth -= 1;
    if (depth === 0) return text.slice(open + 1, index);
  }
  return "";
}

// The flex of each column of the tables of the parts of the overview, from the rules nested in `.table` that name the
// cell of the host and the class of the column, `:global(.TableCell).<class>`, one or several in a list: a rule of the
// class alone gives no width, since that of the host weighs more (below, "the columns of a table of the host").
function partColumnsOf(text: string): Map<string, { grow: number; shrink: number; basis: string; minWidth?: string }> {
  const columns = new Map<string, { grow: number; shrink: number; basis: string; minWidth?: string }>();

  for (const match of blockOf(text, ".table").matchAll(/((?::global\(\.TableCell\)\.\w+[\s,]*)+)\{([^{}]*)\}/g)) {
    const flex = /flex:\s*([\d.]+)\s+([\d.]+)\s+([^;]+);/.exec(match[2]);
    const minWidth = /min-width:\s*([^;]+);/.exec(match[2])?.[1];

    if (!flex) continue;
    for (const name of match[1].matchAll(/:global\(\.TableCell\)\.(\w+)/g)) {
      columns.set(name[1], { grow: Number(flex[1]), shrink: Number(flex[2]), basis: flex[3].trim(), minWidth });
    }
  }
  return columns;
}

// A length in em as pixels, at 14 px to the em, as the session of the overview measured the columns in Freelens 2.1.0.
function pixelsOf(length: string | undefined): number {
  const match = /^([\d.]+)em$/.exec(length?.trim() ?? "");

  if (match === null) throw new Error(`Not a length in em: ${length}`);
  return Number(match[1]) * 14;
}

// What a column takes at its smallest: its room when it never shrinks, its minimum width when it does.
function smallestOf(column: { shrink: number; basis: string; minWidth?: string }): number {
  return column.shrink === 0 ? Math.max(pixelsOf(column.basis), pixelsOf(column.minWidth)) : pixelsOf(column.minWidth);
}

describe("the stylesheets of the view", () => {
  const files = stylesheets(RENDERER);

  it("are found", () => {
    expect(files.map((file) => relative(RENDERER, file)).sort()).toEqual(
      expect.arrayContaining([
        join("components", "marks.module.scss"),
        join("components", "notice.module.scss"),
        join("pages", "clusters-page.module.scss"),
        join("pages", "cluster-tree.module.scss"),
        join("pages", "overview-page.module.scss"),
      ]),
    );
  });

  it.each(files.map((file) => [relative(RENDERER, file), file]))(
    "%s holds no color but tokens and transparent",
    (_name, file) => {
      expect(colorsOf(readFileSync(file, "utf8"))).toEqual([]);
    },
  );

  // The chip is one component of every list, `FilterChip` of `pages/kind-list.tsx`, which takes it from this sheet.
  it("draw the chip of a filter in one of them alone, for every page that has one (SPEC-0008, P2; SPEC-0012, P4)", () => {
    const drawing = files.filter((file) => /\.chip\b/.test(readFileSync(file, "utf8")));

    expect(drawing.map((file) => relative(RENDERER, file))).toEqual([join("pages", "filter-chip.module.scss")]);
  });

  it("see a color written out", () => {
    expect(colorsOf(".a {\n  color: #fff;\n  border: 1px solid red;\n  background: rgb(0 0 0);\n}")).toEqual([
      "#fff",
      "red",
      "rgb(",
    ]);
  });
});

// The declarations of a rule, before the first rule nested in it.
function declarationsOf(text: string, selector: string): string {
  const start = text.indexOf(`${selector} {`);

  if (start === -1) return "";

  const body = text.slice(start + selector.length + 2);
  const end = body.search(/[{}]/);

  return body
    .slice(0, end)
    .split("\n")
    .filter((line) => !line.trim().startsWith("//") && !line.trim().startsWith("&"))
    .join(" ")
    .replace(/\s+/g, " ")
    .trim();
}

describe("the cells of the list (P12; kit, Lists)", () => {
  const page = readFileSync(join(RENDERER, "pages", "clusters-page.module.scss"), "utf8");
  const marks = readFileSync(join(RENDERER, "components", "marks.module.scss"), "utf8");

  it("hold one line: the cells of the list do not wrap and cut what overflows", () => {
    const cells = declarationsOf(page, ":global(.Table) :global(.TableCell)");

    expect(cells).toMatch(/white-space: nowrap;/);
    expect(cells).toMatch(/overflow: hidden;/);
  });

  it("hold their marks on one line, cut with an ellipsis", () => {
    const cell = declarationsOf(marks, ".cell");

    expect(cell).toMatch(/white-space: nowrap;/);
    expect(cell).toMatch(/overflow: hidden;/);
    expect(cell).toMatch(/text-overflow: ellipsis;/);
  });

  it("have their head cut as they are, in the badge of each title: the box of the host that holds it has no minimum width", () => {
    expect(declarationsOf(page, ".list :global(.TableHead) :global(.TableCell) > :global(.content)")).toBe(
      "min-width: 0;",
    );
  });

  it("line the note of a cell up with the marks before it, each at the middle of the line", () => {
    expect(declarationsOf(marks, ".cell > .mark,\n.cell > .note")).toBe("vertical-align: middle;");
  });

  it.each([
    ["pages/clusters-page.module.scss", () => page],
    ["components/marks.module.scss", () => marks],
    ["pages/cluster-tree.module.scss", () => readFileSync(join(RENDERER, "pages", "cluster-tree.module.scss"), "utf8")],
  ])("%s lets nothing wrap, but in a tooltip", (_name, text) => {
    const outsideTooltips = text().replace(/\.tooltip \{[^}]*\}/g, "");

    expect(outsideTooltips).not.toMatch(/flex-wrap:\s*wrap/);
    expect(outsideTooltips.match(/white-space:\s*[\w-]+/g)?.filter((value) => !/nowrap$/.test(value)) ?? []).toEqual(
      [],
    );
  });
});

describe("the focus of the buttons of the view (kit, Interaction and performance)", () => {
  const page = readFileSync(join(RENDERER, "pages", "clusters-page.module.scss"), "utf8");
  const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");
  const toolbarIcon = readFileSync(join(RENDERER, "details", "toolbar-icon.module.scss"), "utf8");

  // The host takes the outline away from every element, so each button of the view draws its focus itself, in a token
  // of the theme and inside its box, which the badge that holds the name would otherwise cut.
  it.each([
    ["the name of a row", () => page, ".nameButton:focus-visible"],
    ["a Cluster named in a message", () => details, ".textButton:focus-visible"],
    ["the icon of an action", () => toolbarIcon, ".toolbarIcon:focus-visible"],
  ])("draws the focus of %s with a token of the theme, inside its box", (_name, text, selector) => {
    const rule = declarationsOf(text(), selector);

    expect(rule).toMatch(/outline: 2px solid var\(--[\w-]+\);/);
    expect(rule).toMatch(/outline-offset: -2px;/);
  });

  // The walk of the pass looks for an outline in `--primary` (SPEC-0007, P11), which many themes give to the title of the
  // drawer under the icon too: the ring around it is the one that shows there (SPEC-0026, P1).
  it("draws the focus of the icon of an action in --primary, with the ring of the host around it", () => {
    const rule = declarationsOf(toolbarIcon, ".toolbarIcon:focus-visible");

    expect(rule).toMatch(/outline: 2px solid var\(--primary\);/);
    expect(rule).toMatch(/box-shadow: 0 0 0 2px var\(--icon-focus-color, var\(--blue\)\);/);
  });
});

describe("the menu of the marks of a Machine (SPEC-0021, Where the controls are)", () => {
  const menu = readFileSync(join(RENDERER, "details", "machine-marks-menu.module.scss"), "utf8");

  // The host keeps an item on one line, and the title of its drawer breaks a word anywhere: a reason is a sentence or two.
  it("wraps the reason of an item between its words, in a width of its own, against what the button is in", () => {
    expect(declarationsOf(menu, "\n.marksMenu")).toMatch(/position: relative;.*word-break: normal;/);
    expect(declarationsOf(menu, "\n.menu")).toMatch(/^width: [\d.]+em;/);
    expect(declarationsOf(menu, "\n.menu .item.item")).toMatch(/white-space: normal;/);
  });

  // The walk of the pass looks for it (SPEC-0007, P11).
  it("draws the focus of an item in --primary, inside its box", () => {
    const rule = declarationsOf(blockOf(menu, ".menu .item.item"), "&:focus-visible");

    expect(rule).toMatch(/outline: 2px solid var\(--primary\);/);
    expect(rule).toMatch(/outline-offset: -2px;/);
  });

  // In the dark theme of the host the second color of the text is the lighter of the two.
  it("draws the words of an item that is off fainter than those of one that is on, and its reason as it is", () => {
    const off = blockOf(blockOf(menu, ".menu .item.item"), '  &[aria-disabled="true"]:not(:focus)');

    expect(declarationsOf(off, "> :first-child")).toBe("opacity: 0.5;");
    expect(off.match(/opacity/g)).toHaveLength(1);
  });
});

describe("the labels that hold a long name in the details", () => {
  // A long name wraps in the column of the labels of the host, so that the marks of its row stay in line.
  it.each([
    ["a condition", ".condition"],
    ["a member of a control plane", ".member"],
  ])("wrap anywhere in the name of %s that the column does not hold", (_name, row) => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");

    expect(declarationsOf(details, `${row} > :global(.name)`)).toMatch(/^overflow-wrap: anywhere;/);
  });
});

describe("the instants in the details", () => {
  // "since" and its instant on one line stuck out of the narrowest drawer, in the row Components of a control plane.
  it("stay whole on their line, and in the narrow columns of the tables of a provider wrap as the rest", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");

    expect(declarationsOf(details, ".instant")).toBe("white-space: nowrap;");
    expect(blockOf(details, ".table.providerRows")).toMatch(
      /\bdiv,\s+\.instant \{\s+white-space: normal;\s+overflow-wrap: anywhere;\s+\}/,
    );
  });
});

describe("the words beside a name in the details", () => {
  // Beside the long name of a handler, or of a Machine, "copy" and "tree" broke letter by letter at 1280 px.
  it("stay whole on their line, while the name takes the lines that it needs", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");

    expect(declarationsOf(details, ".label")).toBe("flex: none; margin-left: 0.5em; white-space: nowrap;");
  });
});

describe("the values of the details", () => {
  // A text with a tooltip is a box of the host that cuts what overflows: on the baseline its words rise above the text
  // beside it.
  it("line a text with a tooltip up with the text beside it, at the middle of the line", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");

    expect(
      declarationsOf(details, ".details :global(.DrawerItem) > :global(.value) div,\n.details :global(.TableCell) div"),
    ).toBe("vertical-align: middle;");
    // The rule of the tables is one: no table has its own.
    expect(details.split("vertical-align:")).toHaveLength(3);
  });

  // The selector has five classes, one of the host among them, and an element, more than the three classes of the rule
  // of the host that keeps such a text on one line. `replica-sections.test.tsx` says which elements it takes.
  it("wrap a text with a tooltip, which the host keeps on one line", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");

    expect(
      declarationsOf(
        details,
        ".details :global(.DrawerItem):not(:global(.labelsOnly)) > :global(.value) div:not([data-tone])",
      ),
    ).toBe("white-space: normal;");
  });
});

describe("the table of the parts in the details (SPEC-0004, P17)", () => {
  const table = blockOf(readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8"), ".table");
  const view = readFileSync(join(RENDERER, "details", "cluster-details-v1beta2.tsx"), "utf8");
  // The classes of the cells of its head, one for each column, in the order in which the view draws them.
  const head = /\$\{styles\.parts\}[\s\S]*?<TableHead[^>]*>([\s\S]*?)<\/TableHead>/.exec(view)?.[1] ?? "";
  const drawn = [...head.matchAll(/className=\{styles\.(\w+)\}/g)].map((match) => match[1]);
  // The flex of a column, from the rule that names the class of the table, that of the cell of the host and its own.
  const flexOf = (name: string) => {
    const flex = /flex: ([\d.]+) ([\d.]+) ([\d.]+em);/.exec(declarationsOf(table, `:global(.TableCell).${name}`));

    if (flex === null) throw new Error(`No width of the column ${name} that outweighs the one of the host`);

    const minWidth = /min-width: ([\d.]+em);/.exec(declarationsOf(table, `:global(.TableCell).${name}`))?.[1];

    // A column that never shrinks is as narrow as its room.
    return { shrink: Number(flex[2]), basis: flex[3], minWidth: minWidth ?? flex[3] };
  };

  // The host gives every cell of a table one width, `.Table.autoSize .TableCell` (freelens:table.scss:10-14 at v2.2.0),
  // a rule that a class alone, or a class in the table alone, does not outweigh: the five columns had 132 px each, with
  // the kind of a MachineDeployment broken in two and its name cut.
  it("gives each column a width of its own, with a rule that outweighs the one of the host, and the columns of state keep theirs", () => {
    expect(drawn).toEqual(["kind", "partName", "health", "activity", "replicas"]);
    for (const name of ["health", "activity", "replicas"]) expect(flexOf(name).shrink, name).toBe(0);
    for (const name of ["kind", "partName"]) expect(flexOf(name).shrink, name).toBeGreaterThan(0);
  });

  // The details open 725 px wide, and their sections leave the table 660 px, as measured in Freelens 2.1.0.
  it("holds every column in the details as they open", () => {
    const room = drawn.map((name) => pixelsOf(flexOf(name).basis));

    expect(room.reduce((sum, width) => sum + width, 0)).toBeLessThanOrEqual(660);
  });

  // Under it the box of the table scrolls, and not the drawer (SPEC-0004, "Notes and deviations").
  it("has as its floor the smallest widths of its columns", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");
    const floor = /^min-width: ([\d.]+em);$/.exec(declarationsOf(details, ".table.parts"))?.[1];

    expect(drawn.reduce((sum, name) => sum + smallestOf(flexOf(name)), 0)).toBe(pixelsOf(floor));
  });

  // The gap of the marks and the margin that a mark takes after another in a cell of one line add up, and the margin
  // alone indents the first mark of a second line.
  it("parts its marks by their gap alone, those of a second line in line with those of the first", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");
    const marks = readFileSync(join(RENDERER, "components", "marks.module.scss"), "utf8");

    expect(declarationsOf(marks, ".mark + .mark,\n.mark + .note,\n.note + .note,\n.note + .mark")).toBe(
      "margin-left: 0.25em;",
    );
    expect(declarationsOf(details, ".marks")).toMatch(/flex-wrap: wrap; gap: 0\.25em;/);
    expect(declarationsOf(details, ".marks.marks > :not(:first-child)")).toBe("margin-left: 0;");
  });

  it("wraps a name that its column does not hold, in the place of a cut", () => {
    expect(declarationsOf(table, "> div")).toBe("white-space: normal; word-break: normal; overflow-wrap: anywhere;");
  });
});

describe("the table of the parts of a topology in the details (SPEC-0012, P11, P12)", () => {
  const css = blockOf(readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8"), ".topologyParts");
  const view = readFileSync(join(RENDERER, "details", "cluster-details-v1beta2.tsx"), "utf8");
  // The classes of the cells of its head, in the order in which the view draws them, the last two while an upgrade is
  // on.
  const head = /styles\.topologyParts\}[\s\S]*?<TableHead[^>]*>([\s\S]*?)<\/TableHead>/.exec(view)?.[1] ?? "";
  const drawn = [...head.matchAll(/className=\{styles\.(\w+)\}/g)].map((match) => match[1]);
  const smallest = (name: string) => {
    const body = declarationsOf(css, `:global(.TableCell).${name}`);
    const flex = /flex: [\d.]+ ([\d.]+) ([\d.]+em);/.exec(body);

    if (flex === null) throw new Error(`No width of the column ${name}`);
    return smallestOf({
      shrink: Number(flex[1]),
      basis: flex[2],
      minWidth: /min-width: ([\d.]+em);/.exec(body)?.[1] ?? flex[2],
    });
  };
  const sumOf = (names: readonly string[]) => names.reduce((sum, name) => sum + smallest(name), 0);

  it("has as its floor the smallest widths of its columns, with those of an upgrade while one is on", () => {
    expect(drawn).toEqual(["topologyPart", "partClass", "partReplicas", "partVersions", "partStage", "partState"]);
    expect(sumOf(drawn.slice(0, 4))).toBe(pixelsOf(/^\s*min-width: ([\d.]+em);/.exec(css)?.[1]));
    expect(sumOf(drawn)).toBe(pixelsOf(/^min-width: ([\d.]+em);$/.exec(declarationsOf(css, "&.upgradedParts"))?.[1]));
  });

  // In Freelens 2.2.0 the box has 436 px in a drawer of 500, and `KubeadmControlPlane`, the longest kind of a part, takes
  // 140 px beside the 16 of the padding of its cell.
  it("holds the longest kind of a part on one line in a drawer of 500 px", () => {
    const columns = drawn.slice(0, 4).map((name) => {
      const [, shrink, basis] =
        /flex: [\d.]+ ([\d.]+) ([\d.]+em);/.exec(declarationsOf(css, `:global(.TableCell).${name}`)) ?? [];

      return { name, shrink: Number(shrink), width: pixelsOf(basis) };
    });
    const missing = columns.reduce((sum, { width }) => sum + width, 0) - 436;
    const weights = columns.reduce((sum, { shrink, width }) => sum + shrink * width, 0);
    const widths = new Map(
      columns.map(({ name, shrink, width }) => [name, width - (missing * shrink * width) / weights]),
    );

    for (const [name, width] of widths) expect(width, name).toBeGreaterThanOrEqual(smallest(name));
    expect(widths.get("topologyPart")).toBeGreaterThanOrEqual(140 + 16);
  });
});

describe("the table of the handlers of an ExtensionConfig in the details (SPEC-0015, P11)", () => {
  // The host breaks the words of a cell anywhere (`word-break: break-all`, table-cell.scss).
  it("breaks a name where the view puts a chance to, and inside a word only when the column does not hold the word", () => {
    const details = readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8");
    const view = readFileSync(join(RENDERER, "details", "extension-config-details.tsx"), "utf8");

    expect(view).toContain("<Table className={`${styles.table} ${styles.handlers}`} scrollable={false}>");
    expect(declarationsOf(details, ".table.handlers :global(.TableCell)")).toBe(
      "word-break: normal; overflow-wrap: anywhere;",
    );
  });
});

describe("the table of the MachineSets of a rollout in the details (SPEC-0009, P9)", () => {
  const sets = blockOf(readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8"), ".table.sets");
  const view = readFileSync(join(RENDERER, "details", "machine-deployment-details.tsx"), "utf8");
  // The classes of the cells of its head, one for each column, in the order in which the view draws them.
  const head = /styles\.sets[\s\S]*?<TableHead[^>]*>([\s\S]*?)<\/TableHead>/.exec(view)?.[1] ?? "";
  const drawn = [...head.matchAll(/className=\{styles\.(\w+)\}/g)].map((match) => match[1]);
  // The table is in the small font of the host, 12 px, and a cell has a padding of 0.3em on each side.
  const FONT = 12;
  const PADDING = 2 * 0.3 * FONT;
  const columns = new Map<string, { shrink: number; width: number }>();

  for (const [, names, body] of sets.matchAll(/((?::global\(\.TableCell\)\.\w+\s*,?\s*)+)\{([^{}]*)/g)) {
    const flex = /flex: [\d.]+ ([\d.]+) ([\d.]+)em;/.exec(body);

    if (flex === null) continue;
    for (const [, name] of names.matchAll(/\)\.(\w+)/g)) {
      columns.set(name, { shrink: Number(flex[1]), width: Number(flex[2]) * FONT });
    }
  }

  // Its box has 661 px of the 725 of the drawer as it opens, as measured in Freelens 2.2.0 (SPEC-0012, "Notes and
  // deviations").
  it("does not scroll in the details as they open: its floor is what its columns take, none of which shrinks", () => {
    const floor = Number(/^\s*min-width: ([\d.]+)em;/.exec(sets)?.[1]) * FONT;

    expect(drawn).toEqual(["revision", "partName", "replicas", "version", "activity", "health", "machines"]);
    expect([...columns.keys()].sort()).toEqual([...drawn].sort());
    for (const [name, { shrink }] of columns) expect(shrink, name).toBe(0);
    expect(sets).toContain("font-size: var(--font-size-small);");
    expect(sets).toMatch(/:global\(\.TableCell\) \{\s*padding-right: 0\.3em;\s*padding-left: 0\.3em;/);
    expect([...columns.values()].reduce((sum, { width }) => sum + width, 0)).toBeCloseTo(floor);
    expect(floor).toBe(618);
    expect(floor).toBeLessThan(661);
  });

  // In pixels, in that font: what a mark was measured to take in Freelens, its word with 14.8 px of its own (SPEC-0011,
  // "Notes and deviations"), and a word that a line does not break, by the widths of its letters.
  it.each([
    ["activity", "the mark Remediating Blocked 2m59s, as measured", 167.3],
    ["activity", "the mark Scaling down Unknown 7h59m, the widest", 179.1],
    ["health", "the mark Unhealthy, as measured", 67.8],
    ["revision", "10 Current", 55.9],
    ["replicas", "the title Replicas", 45.3],
    ["version", "v1.37.10", 45.9],
    ["machines", "1 Unhealthy, of the counts", 65.1],
  ])("holds whole, in the column %s, %s", (name, _what, width) => {
    expect((columns.get(name)?.width ?? 0) - PADDING).toBeGreaterThanOrEqual(width);
  });

  it("wraps the revision, the version and the counts of the Machines that their columns do not hold, as the name", () => {
    const cells = ["revision", "version", "machines"].map((name) => `:global(.TableCell).${name}`).join(",\n  ");
    const wraps = "white-space: normal; word-break: normal; overflow-wrap: anywhere;";

    expect(declarationsOf(sets, cells)).toBe(`${wraps} > div`);
    expect(declarationsOf(sets, "> div")).toBe(wraps);
  });

  // The count of the Machines is a button (P10), whose text the browser would center on its lines.
  it("starts the lines of the count of the Machines where its column does", () => {
    const machines = blockOf(sets, "  :global(.TableCell).machines");

    expect(declarationsOf(machines, "button")).toBe("text-align: start;");
  });
});

// The widths that the columns of a row take in the room that it has for them, in pixels, by the rules of a flex line
// (CSS Flexible Box Layout, "Resolving Flexible Lengths"): what is left is shared by the grow factors, what is missing
// by the shrink factors, each multiplied by its basis. A column that would go under its minimum stays at it, or, when
// those that would go over their maximum have more to give back, each of these at its own, while the others share
// again. For the lists that were measured it gives the measured widths, within the pixels of a rounding.
function widthsIn(room: number, columns: ReadonlyMap<string, ColumnRule>): Map<string, number> {
  const parts = [...columns].map(([name, column]) => ({
    name,
    grow: column.grow,
    shrink: column.shrink,
    basis: pixelsOf(column.basis),
    smallest: pixelsOf(column.minWidth),
    largest: column.maxWidth === undefined ? Number.POSITIVE_INFINITY : pixelsOf(column.maxWidth),
  }));
  const sum = (widths: readonly number[]) => widths.reduce((total, width) => total + width, 0);
  const grows = sum(parts.map(({ basis }) => basis)) < room;
  const held = new Map<string, number>();

  for (;;) {
    const free = parts.filter(({ name }) => !held.has(name));
    const left = room - sum([...held.values()]) - sum(free.map(({ basis }) => basis));
    const weightOf = (part: (typeof parts)[number]) => (grows ? part.grow : part.shrink * part.basis);
    const weights = sum(free.map(weightOf));
    const widths = free.map((part) => {
      const share = part.basis + (weights === 0 ? 0 : (left * weightOf(part)) / weights);
      const width = Math.min(Math.max(share, part.smallest), part.largest);

      return { name: part.name, width, given: width - share };
    });
    const given = sum(widths.map((column) => column.given));

    if (Math.abs(given) < 0.001) return new Map([...held, ...widths.map(({ name, width }) => [name, width] as const)]);
    for (const column of widths) {
      if (column.given * given > 0) held.set(column.name, column.width);
    }
  }
}

// What a row of a list has for its columns in a window 1280 px wide and in one 1024 px wide, as measured: beside the
// menu cell of the host, and in the list of the providers, whose rows have none (SPEC-0008 and SPEC-0016, "Notes and
// deviations", the widths of the list).
const ROW_ROOM = { at1280: 886, at1024: 630 };
const ROW_ROOM_OF_THE_PROVIDERS = { at1280: 958, at1024: 701 };

function columnsOfList(list: string): Map<string, ColumnRule> {
  return columnsOf(readFileSync(join(RENDERER, "pages", `${list}-page.module.scss`), "utf8"));
}

describe("the columns of the lists whose kinds can read Provisioning (SPEC-0004, P7, Notes and deviations)", () => {
  // The cell of "Provisioning" with its badge takes 108 px, and the ellipsis of the duration after it about 9 px more,
  // which hid its last letter in 112 px (SPEC-0015, "Notes and deviations", the widths of the two lists).
  const PROVISIONING = 108 + 9;
  const lists = [
    ["clusters", ROW_ROOM],
    ["machines", ROW_ROOM],
    ["control-planes", ROW_ROOM],
    ["machine-deployments", ROW_ROOM],
    ["machine-sets", ROW_ROOM],
    ["machine-pools", ROW_ROOM],
    ["ip-addresses", ROW_ROOM],
    ["providers", ROW_ROOM_OF_THE_PROVIDERS],
  ] as const;

  it.each(lists)("hold the word whole in the Activity of the list of the %s in a window 1280 px wide", (list, room) => {
    expect(widthsIn(room.at1280, columnsOfList(list)).get("activity")).toBeGreaterThanOrEqual(PROVISIONING);
  });

  // `v1.37.0` was whole from 62 px in the lists that measured it, and from 67, but for a rounding, in that of the
  // Machines.
  it.each(lists.filter(([list]) => list !== "ip-addresses"))(
    "hold a version whole in the list of the %s in windows 1280 and 1024 px wide",
    (list, room) => {
      for (const width of [room.at1280, room.at1024]) {
        expect(widthsIn(width, columnsOfList(list)).get("version"), `${width} px`).toBeGreaterThanOrEqual(66.5);
      }
    },
  );

  // The list of the Clusters, whose columns of state never shrink, scrolls sideways at 1024 px.
  it.each(lists.filter(([list]) => list !== "clusters"))(
    "fit in a row of the list of the %s: at their bases in a window 1280 px wide, and at their smallest in one 1024 px wide",
    (list, room) => {
      const columns = [...columnsOfList(list).values()];
      const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);

      expect(sumOf(columns.map((column) => pixelsOf(column.basis)))).toBeLessThanOrEqual(room.at1280);
      expect(sumOf(columns.map(smallestOf))).toBeLessThanOrEqual(room.at1024);
    },
  );

  // The Condition at 84 px cut "Unknown", and at 88 px held it (SPEC-0009 and SPEC-0010, "Notes and deviations").
  // The list of the IP addresses has 87.5 px there, by a measure of its own.
  it.each(lists.filter(([list]) => list !== "ip-addresses"))(
    "leave the Condition of the list of the %s the room of Unknown at 1024 px",
    (list, room) => {
      expect(widthsIn(room.at1024, columnsOfList(list)).get("condition")).toBeGreaterThanOrEqual(88);
    },
  );

  it.each(lists)("take the room of the list of the %s from the namespace first", (list) => {
    const columns = columnsOfList(list);

    for (const [name, { shrink }] of columns) {
      if (name !== "namespace") expect(columns.get("namespace")?.shrink, name).toBeGreaterThan(shrink);
    }
  });
});

// The room of a row beside the scrollbar of its list in the window that Freelens opens, 1440 px wide, as measured in
// Freelens 2.2.0. The head has no scrollbar and 16 px more, and so has a row of a list that is short.
describe("the lists in the window that Freelens opens (SPEC-0004, P7, Notes and deviations)", () => {
  const ROOM = { ofRow: 1046, ofHead: 1062 };
  // Its rows have no cell of a menu.
  const MORE_OF_THE_PROVIDERS = 56;
  // The pixels from which a cell shows each whole, its padding and the badges of its marks included, as measured there.
  // A mark that a cell does not hold whole is not there at all: an ellipsis takes its place.
  const NAMESPACE = 90.7;
  const NAMESPACE_AND_SORT = 113.7;
  const CONTROL_PLANE = 98.9;
  const PROVISIONING_FOR_HOURS = 154.7;
  const HEALTHY_AND_STALE = 126.6;
  const UNHEALTHY_AND_STALE = 141.2;
  // The longest activity of each kind, with its minutes. Of a MachineDeployment "Rollout paused" is longer, and loses
  // its duration there.
  const SCALING_DOWN = ["Scaling down 14m", 145.5] as const;
  const REMEDIATING = ["Remediating 14m", 140.5] as const;
  const PROVISIONING = ["Provisioning 14m", 139.1] as const;
  const PAUSED = ["Paused 14m", 108.9] as const;
  const withNamespace = [
    "clusters",
    "machines",
    "control-planes",
    "machine-deployments",
    "machine-sets",
    "machine-pools",
    "machine-health-checks",
    "machine-drain-rules",
    "cluster-classes",
    "cluster-resource-sets",
    "ip-addresses",
    "providers",
  ];
  const roomIn = (room: number, list: string) => room + (list === "providers" ? MORE_OF_THE_PROVIDERS : 0);

  it.each(withNamespace)("show the title Namespace whole over the list of the %s", (list) => {
    expect(widthsIn(roomIn(ROOM.ofHead, list), columnsOfList(list)).get("namespace")).toBeGreaterThanOrEqual(NAMESPACE);
  });

  it("show the title Namespace whole beside the arrow of the sort over the list of the ClusterResourceSets, which opens sorted by it", () => {
    expect(widthsIn(ROOM.ofHead, columnsOfList("cluster-resource-sets")).get("namespace")).toBeGreaterThanOrEqual(
      NAMESPACE_AND_SORT,
    );
  });

  it("show the title Control plane whole over the list of the Clusters", () => {
    expect(widthsIn(ROOM.ofHead, columnsOfList("clusters")).get("controlPlane")).toBeGreaterThanOrEqual(CONTROL_PLANE);
  });

  it.each([
    // A row of a long list of Clusters, beside its scrollbar, cuts the duration.
    [...PROVISIONING, "clusters", ROOM.ofHead],
    [...REMEDIATING, "machines", ROOM.ofRow],
    [...SCALING_DOWN, "control-planes", ROOM.ofRow],
    [...SCALING_DOWN, "machine-deployments", ROOM.ofRow],
    [...SCALING_DOWN, "machine-sets", ROOM.ofRow],
    [...SCALING_DOWN, "machine-pools", ROOM.ofRow],
    [...PROVISIONING, "ip-addresses", ROOM.ofRow],
    [...PAUSED, "machine-health-checks", ROOM.ofRow],
    [...PAUSED, "cluster-classes", ROOM.ofRow],
    [...PAUSED, "cluster-resource-sets", ROOM.ofRow],
    [...PAUSED, "runtime-extensions", ROOM.ofRow],
  ])('show "%s", from %s px, whole in the list of the %s', (_, needed, list, room) => {
    expect(widthsIn(room, columnsOfList(list)).get("activity")).toBeGreaterThanOrEqual(needed);
  });

  it('show "Control plane" whole in the column Role of the Machines, and leave no more than its room to it', () => {
    const columns = columnsOfList("machines");

    expect(widthsIn(ROOM.ofRow, columns).get("role")).toBeGreaterThanOrEqual(CONTROL_PLANE);
    expect(widthsIn(ROOM.ofRow + 480, columns).get("role")).toBeLessThan(CONTROL_PLANE + 1);
  });

  // An object of these kinds has one activity at a time as a rule, while a Cluster can have two for minutes.
  it.each(["machines", "machine-sets", "ip-addresses"])(
    'show "Provisioning 3h40m" whole in the list of the %s in a window 1728 px wide, with no more room than that',
    (list) => {
      const width = widthsIn(ROOM.ofRow + 288, columnsOfList(list)).get("activity");

      expect(width).toBeGreaterThanOrEqual(PROVISIONING_FOR_HOURS);
      expect(width).toBeLessThan(PROVISIONING_FOR_HOURS + 3);
    },
  );

  // The widest of each, 23 and 22 characters, that was whole there on the fleet of the demo before the Namespace, the
  // Role and the marks had their room.
  it.each([
    ["Node of a control plane Machine", "machines", "node", 171.5],
    ["MachineDeployment", "machine-sets", "machineDeployment", 164.4],
  ])("show the name of a %s whole in the list of the %s in a window 1728 px wide", (_, list, column, needed) => {
    expect(widthsIn(ROOM.ofRow + 288, columnsOfList(list)).get(column)).toBeGreaterThanOrEqual(needed);
  });

  // What a column that gave up a few pixels more would cut, on the fleet of the demo and on the fixtures.
  it.each([
    ["payments-prod", "control-planes", "cluster", 109.4],
    ["VariablesReady", "cluster-classes", "status", 112],
    ["fd00:10:10::11/64", "ip-addresses", "address", 126.5],
  ])('show "%s" whole in the list of the %s', (_, list, column, needed) => {
    expect(widthsIn(ROOM.ofRow, columnsOfList(list)).get(column)).toBeGreaterThanOrEqual(needed);
  });

  // The list of the Clusters holds the two at every width, and the drain rules have no health.
  it.each([
    ...withNamespace.filter((list) => list !== "clusters" && list !== "machine-drain-rules"),
    "runtime-extensions",
  ])(
    'show the mark "stale" beside "Healthy" in the list of the %s, and beside "Unhealthy" in a window 1920 px wide, with no more room than that',
    (list) => {
      const columns = columnsOfList(list);
      const room = roomIn(ROOM.ofRow, list);
      const wide = widthsIn(room + 480, columns).get("condition");

      expect(widthsIn(room, columns).get("condition")).toBeGreaterThanOrEqual(HEALTHY_AND_STALE);
      expect(wide).toBeGreaterThanOrEqual(UNHEALTHY_AND_STALE);
      expect(wide).toBeLessThan(UNHEALTHY_AND_STALE + 3);
    },
  );

  // 126 px hold about 15 characters, more than the names of most namespaces.
  it.each(["machines", "control-planes", "machine-deployments", "machine-sets", "machine-pools", "ip-addresses"])(
    "leave to the Name of the list of the %s, in a window 1920 px wide, what the Namespace does not need",
    (list) => {
      const widths = widthsIn(ROOM.ofRow + 480, columnsOfList(list));

      expect(widths.get("namespace")).toBeLessThanOrEqual(126);
      expect(widths.get("name")).toBeGreaterThan(180);
    },
  );
});

describe("the columns of the list (P7)", () => {
  const columns = columnsOfList("clusters");
  const state = ["activity", "condition", "status"];
  const domain = ["name", "namespace", "controlPlane", "workers", "version", "clusterClass", "age"];

  it("of state keep a minimum width and never shrink", () => {
    for (const name of state) {
      expect(columns.get(name)?.shrink, name).toBe(0);
      expect(columns.get(name)?.minWidth, name).toBeDefined();
    }
  });

  it("of the domain shrink, the namespace the most, then the class", () => {
    const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

    for (const name of domain) expect(shrinkOf(name), name).toBeGreaterThan(0);
    expect(shrinkOf("namespace")).toBeGreaterThan(shrinkOf("clusterClass"));
    for (const name of domain.filter((column) => column !== "namespace" && column !== "clusterClass")) {
      expect(shrinkOf("clusterClass"), name).toBeGreaterThan(shrinkOf(name));
    }
  });

  it("of the domain give their room before the name, the identity of the row, but for the version, which is never cut", () => {
    for (const name of domain.filter((column) => column !== "name" && column !== "version")) {
      expect(columns.get("name")?.shrink, name).toBeLessThan(columns.get(name)?.shrink ?? 0);
    }
    expect(columns.get("version")).toEqual({ grow: 0.5, shrink: 0.25, basis: "5em", minWidth: "4.75em" });
  });
});

describe("the tree of a Cluster (SPEC-0005, P9, P18; SPEC-0017, P10)", () => {
  const tree = readFileSync(join(RENDERER, "pages", "cluster-tree.module.scss"), "utf8");
  const columns = columnsOf(tree);
  // The columns of state that never shrink, and those that give some of their room (SPEC-0017, P10).
  const whole = ["activity", "status"];
  const giving = ["condition", "events"];
  const state = [...whole, ...giving];
  const domain = ["name", "replicas", "version", "age"];

  it("holds one line in every cell, which cuts what overflows", () => {
    const cells = declarationsOf(tree, ".table :global(.TableCell)");

    expect(cells).toMatch(/white-space: nowrap;/);
    expect(cells).toMatch(/overflow: hidden;/);
  });

  it("holds the content of every cell, the counts included, on one line in an element that cuts it with an ellipsis", () => {
    const content = declarationsOf(tree, ".content");

    expect(content).toMatch(/white-space: nowrap;/);
    expect(content).toMatch(/overflow: hidden;/);
    expect(content).toMatch(/text-overflow: ellipsis;/);
    expect(content).toMatch(/max-width: 100%;/);
  });

  it("has a rule for each column, whose class the cells of the page carry", () => {
    expect([...columns.keys()].sort()).toEqual([...state, ...domain].sort());
  });

  it("keeps a minimum width in the columns of state, of which Activity and Status never shrink", () => {
    for (const name of state) expect(columns.get(name)?.minWidth, name).toBeDefined();
    for (const name of whole) expect(columns.get(name)?.shrink, name).toBe(0);
  });

  it("shrinks Condition and Events down to their minimum, Events the more, which gives its room before Status does", () => {
    for (const name of giving) {
      const column = columns.get(name);

      expect(column?.shrink, name).toBeGreaterThan(0);
      expect(pixelsOf(column?.minWidth), name).toBeLessThan(pixelsOf(column?.basis));
    }
    expect(columns.get("events")?.shrink).toBeGreaterThan(columns.get("condition")?.shrink ?? 0);
  });

  // What a cell of the tree holds, in px, as measured in Freelens 2.2.0 on the fixtures (SPEC-0017, "Notes and
  // deviations"): the start of the counts after the two marks "Unhealthy" and "stale", each word of the cell Events, and
  // the ellipsis that follows a word when what is after it is cut, and takes the place of a mark that leaves it no room.
  // A cell has 8 px of padding on each side.
  const ELLIPSIS = 9.4;
  const MEASURED = { counts: 128.7, warning: 51.3, notFound: 62.2, warningOfTheHour: 100.5, none: 24.9 };
  const roomOf = (length: string | undefined) => pixelsOf(length) - 16;

  it("holds in the minimum of Condition the widest word of a health with stale, in that of Events the word Warning and Not found, and in those of Replicas and Version N/A, each whole beside what is cut after it", () => {
    const smallest = (name: string) => roomOf(columns.get(name)?.minWidth);

    expect(smallest("condition")).toBeGreaterThanOrEqual(MEASURED.counts + ELLIPSIS);
    expect(smallest("events")).toBeGreaterThanOrEqual(MEASURED.warning + ELLIPSIS);
    expect(smallest("events")).toBeGreaterThanOrEqual(MEASURED.notFound);
    for (const name of ["replicas", "version"]) expect(smallest(name), name).toBeGreaterThanOrEqual(MEASURED.none);
  });

  it("holds in the basis of Events a Warning with the longest age of the last hour", () => {
    expect(roomOf(columns.get("events")?.basis)).toBeGreaterThanOrEqual(MEASURED.warningOfTheHour);
  });

  // What a row has for its columns, beside the scrollbar of a long tree, in windows 1280, 1024 and 1016 px wide, as
  // measured, and in one 1100 px wide, which is as much wider than that of 1024 px as its window. The table is wider
  // than its rows by their padding and by that scrollbar, 16 px each.
  const ROOM = { at1280: 973, at1100: 793, at1024: 717, at1016: 709 };
  const BESIDE = 16 + 16;
  // The width of the table up to which the column Events is not drawn.
  const bound = /^@container \(max-width: ([\d.]+em)\) \{/m.exec(tree)?.[1];
  const withoutEvents = new Map([...columns].filter(([name]) => name !== "events"));
  const sum = (widths: readonly number[]) => widths.reduce((total, width) => total + width, 0);

  it("does not draw the column Events, its head and its cells by their one class, in a table narrower than what a window 1100 px wide gives it (SPEC-0017, P10, Notes and deviations)", () => {
    expect(declarationsOf(tree, ".tree")).toMatch(/container-type: inline-size;/);
    expect(blockOf(tree, `@container (max-width: ${bound})`)).toMatch(
      /^\s*\.table :global\(\.TableCell\)\.events \{\s*display: none;\s*\}\s*$/,
    );
    expect(pixelsOf(bound)).toBeLessThan(ROOM.at1100 + BESIDE);
    expect(pixelsOf(bound)).toBeGreaterThan(ROOM.at1100 + BESIDE - 1);
  });

  it("gives every column its basis in a window 1280 px wide, and never scrolls sideways from 1016 px up, with the column Events where it is drawn", () => {
    expect(sum([...columns.values()].map((column) => pixelsOf(column.basis)))).toBeLessThanOrEqual(ROOM.at1280);
    expect(sum([...columns.values()].map(smallestOf))).toBeLessThanOrEqual(ROOM.at1100);
    expect(sum([...withoutEvents.values()].map(smallestOf))).toBeLessThanOrEqual(ROOM.at1016);
  });

  it("shows the title Replicas whole from a window 1280 px wide up, 68.9 px with the padding of its cell, as measured", () => {
    expect(widthsIn(ROOM.at1280, columns).get("replicas")).toBeGreaterThanOrEqual(68.9);
  });

  // A row of the tree has the 87 px more at 1440 px that it has at 1280 px.
  it("shows the longest activity but one whole in the window that Freelens opens, 1440 px wide, and the name as wide as before the title Replicas had its room", () => {
    const widths = widthsIn(ROOM.at1280 + 160, columns);

    expect(widths.get("activity")).toBeGreaterThanOrEqual(145.5);
    expect(widths.get("name")).toBeGreaterThanOrEqual(297);
  });

  it("holds a version whole at every width, and gives the name the room of the column Events at 1024 px", () => {
    expect(pixelsOf(columns.get("version")?.minWidth)).toBeGreaterThanOrEqual(66.5);
    // The name had 135 px there while the column was drawn, as measured.
    expect(widthsIn(ROOM.at1024, withoutEvents).get("name")).toBeGreaterThanOrEqual(135 + 50);
  });

  it("shrinks the columns of the domain, Replicas the most, and the name less than all but the Version, which is never cut", () => {
    const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

    for (const name of domain) expect(shrinkOf(name), name).toBeGreaterThan(0);
    for (const name of domain.filter((column) => column !== "replicas")) {
      expect(shrinkOf("replicas"), name).toBeGreaterThan(shrinkOf(name));
    }
    for (const name of domain.filter((column) => column !== "name" && column !== "version")) {
      expect(shrinkOf("name"), name).toBeLessThan(shrinkOf(name));
    }
    expect(shrinkOf("version")).toBeLessThan(shrinkOf("name"));
  });

  it("indents a node by the spacing of the host, once for each level of its depth", () => {
    expect(declarationsOf(tree, ".indent")).toMatch(/width: calc\(var\(--treeDepth, 0\) \* var\(--padding\) \* 2\);/);
  });

  it("shows the focus of the tree on the active row with an outline in a token of the theme, inside its box", () => {
    const rule = declarationsOf(tree, ".tree:focus-visible .active");

    expect(rule).toMatch(/outline: 2px solid var\(--[\w-]+\);/);
    expect(rule).toMatch(/outline-offset: -2px;/);
  });

  // The list layout of the host gives its own chain (freelens:item-list-layout.scss:34-46): without it the virtual list
  // takes the height of all its rows, and never scrolls.
  it.each([".page", ".tree", ".table"])(
    "makes %s a flexible column that may shrink below its content, in the chain down to the virtual list",
    (selector) => {
      const rule = declarationsOf(tree, selector);

      expect(rule).toMatch(/display: flex;/);
      expect(rule).toMatch(/flex-direction: column;/);
      expect(rule).toMatch(/min-height: 0;/);
    },
  );

  it("lets the element of the tree and the table fill what the page leaves them", () => {
    expect(declarationsOf(tree, ".tree")).toMatch(/flex: 1 1 auto;/);
    expect(declarationsOf(tree, ".table")).toMatch(/flex: 1 1 auto;/);
    expect(declarationsOf(tree, ".page")).toMatch(/height: 100%;/);
  });
});

describe("the overview of a management cluster (SPEC-0006, P4, P6, P9, P14, P16)", () => {
  const overview = readFileSync(join(RENDERER, "pages", "overview-page.module.scss"), "utf8");

  // The width that the page has in the window that Freelens opens, 1440 px wide, and in one of 1280 px, beside the
  // sidebar as it opens: measured in Freelens 2.2.0.
  const PAGE_AT_1440 = 1089;
  const PAGE_AT_1280 = 929;

  // `auto-fit` and not `auto-fill`, which leaves an empty seventh column beside the six where one would fit.
  it("lays its panels in a grid, 16 px apart, whose six rings share one row, whole, from the window that Freelens opens up, and whose cards are at least 200 px wide, as the host lays out its own (P4; H3)", () => {
    const rule = declarationsOf(overview, ".panels");
    const ring = Number(/grid-template-columns: repeat\(auto-fit, minmax\((\d+)px, 1fr\)\);/.exec(rule)?.[1]);

    expect(rule).toMatch(/display: grid;/);
    expect(rule).toMatch(/gap: 16px;/);
    expect(6 * ring + 5 * 16).toBeLessThanOrEqual(PAGE_AT_1440);
    expect(declarationsOf(overview, ".panels.cards")).toBe(
      "grid-template-columns: repeat(auto-fit, minmax(200px, 1fr));",
    );
  });

  // A title of two lines put its ring under those beside it.
  it("keeps the title of a ring on one line, whatever its number, unless it says that the kind was read in part", () => {
    expect(declarationsOf(overview, ".ringTitle")).toBe("white-space: nowrap;");
    expect(readFileSync(join(RENDERER, "pages", "overview-page.tsx"), "utf8")).toContain(
      "className={panel.inPart ? styles.door : `${styles.door} ${styles.ringTitle}`}",
    );
  });

  // `auto-fit` and not `auto-fill`, which leaves an empty third column beside the two where one would fit.
  it("lays Why and What is changing side by side in the window that Freelens opens, one under the other in a narrower one, where their columns would hold a few letters, and never wider than the page (P9)", () => {
    const rule = declarationsOf(overview, ".parts");
    const part = gridMinimumOf(rule);

    expect(rule).toMatch(/display: grid;/);
    expect(rule).toMatch(/gap: 16px;/);
    expect(2 * part + 16).toBeLessThanOrEqual(PAGE_AT_1440);
    expect(2 * part + 16).toBeGreaterThan(PAGE_AT_1280);
  });

  it("holds one line in every cell of its tables, cut with an ellipsis, and of its list, as the list of the Clusters", () => {
    // The first rule of the cells is the one nested in `.table`, the tables of the parts.
    const cells = declarationsOf(overview, ":global(.TableCell)");
    const list = declarationsOf(overview, ":global(.Table) :global(.TableCell)");

    expect(overview.indexOf(":global(.TableCell) {")).toBeGreaterThan(overview.indexOf(".table {"));
    expect(overview.indexOf(":global(.TableCell) {")).toBeLessThan(overview.indexOf(".layout {"));
    expect(cells).toMatch(/white-space: nowrap;/);
    expect(cells).toMatch(/overflow: hidden;/);
    expect(cells).toMatch(/text-overflow: ellipsis;/);
    expect(list).toMatch(/white-space: nowrap;/);
    expect(list).toMatch(/overflow: hidden;/);
  });

  // The page, the list and the list layout of the host form a chain of flexible boxes, each of which may shrink below
  // its content, so that the layout scrolls its rows in the height of the list (P6).
  it.each([".page", ".list"])("makes %s a flexible column that may shrink below its content", (selector) => {
    const rule = declarationsOf(overview, selector);

    expect(rule).toMatch(/display: flex;/);
    expect(rule).toMatch(/flex-direction: column;/);
    expect(rule).toMatch(/min-height: 0;/);
  });

  // The list layout of the host draws twenty rows of 33 px under its header, in the height that the stylesheet gives
  // the list, 23 rows of 33 px (P6).
  it("gives the list the height in which the list layout draws twenty rows (P6)", () => {
    expect(declarationsOf(overview, ".list")).toMatch(/height: calc\(33px \* 23\);/);
  });

  it("lets the list layout fill the list, below its content too", () => {
    const rule = declarationsOf(overview, ".layout");

    expect(rule).toMatch(/flex: 1 1 auto;/);
    expect(rule).toMatch(/min-height: 0;/);
  });

  // The cell of a Cluster in "What is changing" is a flex box of the host, where a name that may shrink lost all of
  // its width to the namespace after it in the first run of the session of the overview: the name keeps its width and
  // the namespace gives way, cut with an ellipsis (P9).
  it("keeps the width of the name of a Cluster in What is changing and cuts the namespace after it (P9)", () => {
    const namespace = declarationsOf(overview, ".namespaceText");

    expect(declarationsOf(overview, ".cluster .nameButton")).toMatch(/flex-shrink: 0;/);
    expect(namespace).toMatch(/min-width: 0;/);
    expect(namespace).toMatch(/overflow: hidden;/);
    expect(namespace).toMatch(/text-overflow: ellipsis;/);
  });

  it("draws the focus of its buttons with a token of the theme, inside their box (P14)", () => {
    const rule = declarationsOf(overview, ".nameButton:focus-visible,\n.door:focus-visible");

    expect(rule).toMatch(/outline: 2px solid var\(--primary\);/);
    expect(rule).toMatch(/outline-offset: -2px;/);
  });

  // A door moves the focus to a button of the filter, pressed by definition and filled with `--primary`: the ring of
  // its focus stands outside the box, in a token other than `--primary`, so that it shows on the fill (P14).
  it("draws the focus of every button of the filter, the pressed one among them, as a ring outside the box in a token other than --primary (P14)", () => {
    const rule = declarationsOf(overview, ".filterButton:focus-visible");
    const pressed = declarationsOf(overview, '.filterButton[aria-pressed="true"]');

    expect(rule).toMatch(/outline: 2px solid var\(--[\w-]+\);/);
    expect(rule).not.toMatch(/var\(--primary\)/);
    expect(rule).toMatch(/outline-offset: [1-9]\d*px;/);
    expect(pressed).toMatch(/background: var\(--primary\);/);
    expect(pressed).toMatch(/color: var\(--textColorOnPrimary\);/);
    // No other rule draws the focus of the buttons of the filter.
    expect(overview.match(/\.filterButton[^{,\s]*:focus[\w-]*/g)).toEqual([".filterButton:focus-visible"]);
  });
});

describe("the columns of the list of the overview (SPEC-0006, P6)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "overview-page.module.scss"), "utf8"));
  const state = ["activity", "condition", "status"];
  const domain = ["name", "namespace", "where", "age"];

  it("has a rule for each column, whose class the cells of the page carry", () => {
    expect([...columns.keys()].sort()).toEqual([...state, ...domain].sort());
  });

  it("of state keep a minimum width and never shrink", () => {
    for (const name of state) {
      expect(columns.get(name)?.shrink, name).toBe(0);
      expect(columns.get(name)?.minWidth, name).toBeDefined();
    }
  });

  it("of the domain shrink, the name, the identity of the row, the least", () => {
    for (const name of domain) expect(columns.get(name)?.shrink, name).toBeGreaterThan(0);
    for (const name of domain.filter((column) => column !== "name")) {
      expect(columns.get("name")?.shrink, name).toBeLessThan(columns.get(name)?.shrink ?? 0);
    }
  });

  // In a window 1024 px wide the page gives the list 673 px, of which the head of the host takes 8 px before its first
  // cell and its cell of the menu 55 px, at 14 px to the em, as the session of the overview measured them in Freelens
  // 2.1.0: the columns at their smallest, those of state at their room and those of the domain at their minimum, fit
  // in the rest, or the head of the list reaches past the page, which scrolls across (P6; kit, Interaction and
  // performance; step 2 of the session).
  it("fit at their smallest in the width that the page gives the list in a window 1024 px wide, so that the page does not scroll across (P6; kit, Interaction and performance)", () => {
    const smallest = [...columns.values()].map(smallestOf);

    expect(smallest.reduce((sum, width) => sum + width, 0) + 8 + 55).toBeLessThanOrEqual(673);
  });
});

// The list of the control planes has eleven columns, too many for a narrow window unless those of state shrink too, as
// in the lists of the Machines and of the MachinePools (SPEC-0011, "Notes and deviations", the widths of the list).
// Its columns share the width of a row, which is that of the list, 973 px in a window 1280 px wide and 717 px in one
// 1024 px wide, less the 16 px of the scrollbar of the list, the 16 px of the padding of the row and the 55 px of its
// cell of the menu, at 14 px to the em, as measured on the page in Freelens 2.1.0.
describe("the columns of the list of the control planes (SPEC-0011, The list; SPEC-0004, P7)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "control-planes-page.module.scss"), "utf8"));
  const page = readFileSync(join(RENDERER, "pages", "control-planes-page.tsx"), "utf8");
  const besideThem = 16 + 16 + 55;
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

  it("have a rule each, for the class that the page gives them", () => {
    const given = [...page.matchAll(/className: styles\.(\w+) \}/g)].map((match) => match[1]);

    expect(given).toHaveLength(11);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("all shrink but the Age, which has one width in every window", () => {
    for (const name of [...columns.keys()].filter((column) => column !== "age")) {
      expect(shrinkOf(name), name).toBeGreaterThan(0);
    }
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
  });

  it("give their room the namespace first, and the Activity and the Condition after those of the domain but the Version", () => {
    for (const name of [...columns.keys()].filter((column) => column !== "namespace")) {
      expect(shrinkOf("namespace"), name).toBeGreaterThan(shrinkOf(name));
    }
    for (const name of ["name", "namespace", "cluster", "kind", "replicas", "initialized"]) {
      expect(shrinkOf("activity"), name).toBeLessThan(shrinkOf(name));
      expect(shrinkOf("condition"), name).toBeLessThan(shrinkOf(name));
    }
  });

  it("fit at their bases in a row of a window 1280 px wide, so that none has less than its basis there", () => {
    const bases = [...columns.values()].map((column) => pixelsOf(column.basis));

    expect(sumOf(bases) + besideThem).toBeLessThanOrEqual(973);
  });

  it("fit at their smallest in a row of a window 1024 px wide, so that the list does not scroll sideways", () => {
    expect(sumOf([...columns.values()].map(smallestOf)) + besideThem).toBeLessThanOrEqual(717);
  });

  // The words that the first widths of the list cut in a window 1280 px wide, with the pixels from which a cell shows
  // each whole, as measured: the word, the padding of its cell and, around a health, the badge of its mark.
  it.each([
    ["Unhealthy", "condition", 93],
    ["Available", "status", 73],
    ["Initialized", "initialized", 75.5],
  ])('hold "%s" whole at the basis of the column %s, from %s px', (_word, name, pixels) => {
    expect(pixelsOf(columns.get(name)?.basis)).toBeGreaterThanOrEqual(pixels);
  });

  // In a window 1024 px wide the Condition is at its minimum, which holds the longest health but "Unhealthy".
  it('hold "Degraded" whole at the minimum of the column condition, from 90.5 px', () => {
    const condition = columns.get("condition");

    if (condition === undefined) throw new Error("No rule for the column condition");
    expect(smallestOf(condition)).toBeGreaterThanOrEqual(90.5);
  });
});

// The list of the ClusterResourceSets has nine columns, which share the width of a row as those of the control planes do
// (SPEC-0014, P2; SPEC-0004, P7). The pixels from which a word is whole are those of the list of the control planes, and
// of a number or a strategy its characters, 7.2 px each, with the 16 px of padding of its cell; none of the widths was
// measured in the app yet.
describe("the columns of the list of the ClusterResourceSets (SPEC-0014, P2; SPEC-0004, P7)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "cluster-resource-sets-page.module.scss"), "utf8"));
  const page = readFileSync(join(RENDERER, "pages", "cluster-resource-sets-page-v1beta2.tsx"), "utf8");
  const besideThem = 16 + 16 + 55;
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

  it("have a rule each, for the class that the page gives them", () => {
    const given = [...page.matchAll(/className: styles\.(\w+) \}/g)].map((match) => match[1]);

    expect(given).toHaveLength(9);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("all shrink but the Age, the namespace the most, and the Activity and the Condition less than the others", () => {
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
    for (const name of [...columns.keys()].filter((column) => column !== "namespace")) {
      expect(shrinkOf("namespace"), name).toBeGreaterThan(shrinkOf(name));
    }
    for (const name of ["name", "namespace", "clusters", "resources", "strategy", "status"]) {
      for (const kept of ["activity", "condition"]) {
        expect(shrinkOf(kept), `${kept} and ${name}`).toBeLessThan(shrinkOf(name));
        expect(shrinkOf(kept), kept).toBeGreaterThan(0);
      }
    }
  });

  it("fit at their bases in a row of a window 1280 px wide, and at their smallest in one 1016 px wide, so that the list does not scroll sideways", () => {
    expect(sumOf([...columns.values()].map((column) => pixelsOf(column.basis))) + besideThem).toBeLessThanOrEqual(973);
    expect(sumOf([...columns.values()].map(smallestOf)) + besideThem).toBeLessThanOrEqual(709);
  });

  it.each([
    ["Unhealthy", "condition", 93],
    ["Reconcile", "strategy", 9 * 7.2 + 16],
    ["12 of 13", "clusters", 8 * 7.2 + 16],
  ])('hold "%s" whole at the basis of the column %s, from %s px', (_word, name, pixels) => {
    expect(pixelsOf(columns.get(name)?.basis)).toBeGreaterThanOrEqual(pixels);
  });

  // Two numbers of one digit stay whole in the narrowest window too.
  it('hold "2 of 3" whole at the minimum of the column clusters', () => {
    const clusters = columns.get("clusters");

    if (clusters === undefined) throw new Error("No rule for the column clusters");
    expect(smallestOf(clusters)).toBeGreaterThanOrEqual(6 * 7.2 + 16);
  });
});

// The list of the ExtensionConfigs has eight columns, which share the width of a row as those of the IP addresses do
// (SPEC-0015, P10; SPEC-0004, P7). The words of state take the pixels of the other lists; those of the other cells are
// their characters, 7.2 px each, with the 16 px of padding of a cell.
describe("the columns of the list of the ExtensionConfigs (SPEC-0015, P10; SPEC-0004, P7)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "runtime-extensions-page.module.scss"), "utf8"));
  const page = readFileSync(join(RENDERER, "pages", "runtime-extensions-page-v1beta2.tsx"), "utf8");
  const besideThem = 16 + 16 + 55;
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const wide = (text: string) => text.length * 7.2 + 16;

  it("have a rule each, for the class that the page gives them", () => {
    const given = [...page.matchAll(/className: styles\.(\w+) \}/g)].map((match) => match[1]);

    expect(given).toHaveLength(8);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("fit at their bases in a row of a window 1280 px wide, and at their smallest in one 1016 px wide, so that the list does not scroll sideways", () => {
    expect(sumOf([...columns.values()].map((column) => pixelsOf(column.basis))) + besideThem).toBeLessThanOrEqual(973);
    expect(sumOf([...columns.values()].map(smallestOf)) + besideThem).toBeLessThanOrEqual(709);
  });

  it("all shrink but the Age, and the words of state and the count less than the texts", () => {
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
    for (const text of ["name", "endpoint", "status"]) {
      for (const kept of ["handlers", "activity", "condition"]) {
        expect(columns.get(kept)?.shrink ?? 0, `${kept} and ${text}`).toBeLessThan(columns.get(text)?.shrink ?? 0);
      }
    }
  });

  it.each([
    ["Unhealthy", "condition", 93],
    ["Deleting", "activity", 84],
    ["99 selected", "namespaces", wide("99 selected")],
    ["Discovered", "status", wide("Discovered")],
  ])('hold "%s" whole at the basis of the column %s, from %s px', (_word, name, pixels) => {
    expect(pixelsOf(columns.get(name)?.basis)).toBeGreaterThanOrEqual(pixels);
  });
});

// The list of the IP addresses has ten columns, which share the width of a row as those of the control planes do
// (SPEC-0015, P2; SPEC-0004, P7). The pixels from which a word is whole are those of the list of the control planes, for
// the state of a claim that waits those of a measure of this list in the app (SPEC-0015, "Notes and deviations", the
// widths of the list), and of an address its characters, 7.2 px each, with the 16 px of padding of its cell.
describe("the columns of the list of the IP addresses (SPEC-0015, P2; SPEC-0004, P7)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "ip-addresses-page.module.scss"), "utf8"));
  const page = readFileSync(join(RENDERER, "pages", "ip-addresses-page-v1beta2.tsx"), "utf8");
  const besideThem = 16 + 16 + 55;
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

  it("have a rule each, for the class that the page gives them", () => {
    const given = [...page.matchAll(/className: styles\.(\w+) \}/g)].map((match) => match[1]);

    expect(given).toHaveLength(10);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("all shrink but the Age, the namespace the most, and the Activity, the Condition and the Address less than the others", () => {
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
    for (const name of [...columns.keys()].filter((column) => column !== "namespace")) {
      expect(shrinkOf("namespace"), name).toBeGreaterThan(shrinkOf(name));
    }
    for (const name of ["name", "namespace", "cluster", "machine", "pool"]) {
      for (const kept of ["activity", "condition", "address"]) {
        expect(shrinkOf(kept), `${kept} and ${name}`).toBeLessThan(shrinkOf(name));
        expect(shrinkOf(kept), kept).toBeGreaterThan(0);
      }
    }
  });

  it("fit at their bases in a row of a window 1280 px wide, and at their smallest in one 1016 px wide, so that the list does not scroll sideways", () => {
    expect(sumOf([...columns.values()].map((column) => pixelsOf(column.basis))) + besideThem).toBeLessThanOrEqual(973);
    expect(sumOf([...columns.values()].map(smallestOf)) + besideThem).toBeLessThanOrEqual(709);
  });

  it.each([
    ["Unhealthy", "condition", 93],
    ["Provisioning", "activity", 108],
    ["10.10.0.11/24", "address", 110],
  ])('hold "%s" whole at the basis of the column %s, from %s px', (_word, name, pixels) => {
    expect(pixelsOf(columns.get(name)?.basis)).toBeGreaterThanOrEqual(pixels);
  });

  it("leave the list half of the page whatever the notices over it hold, which scroll (P9)", () => {
    const notices = declarationsOf(
      readFileSync(join(RENDERER, "pages", "ip-addresses-page.module.scss"), "utf8"),
      ".notices",
    );

    expect(notices).toMatch(/max-height: 50%;/);
    expect(notices).toMatch(/overflow-y: auto;/);
  });
});

// The list of the health checks has nine columns, which share the width of a row as those of the control planes do
// (SPEC-0013, P2; SPEC-0004, P7). The pixels from which a word is whole are those of a measure of this list in the app
// (SPEC-0013, "Notes and deviations", the widths of the list), with the 16 px of padding of its cell. A health check is
// never Unhealthy (SPEC-0003, P11), so "Degraded" is the longest health here.
describe("the columns of the list of the health checks (SPEC-0013, P2; SPEC-0004, P7)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "machine-health-checks-page.module.scss"), "utf8"));
  const page = readFileSync(join(RENDERER, "pages", "machine-health-checks-page-v1beta2.tsx"), "utf8");
  const besideThem = 16 + 16 + 55;
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

  it("have a rule each, for the class that the page gives them", () => {
    const given = [...page.matchAll(/className: styles\.(\w+) \}/g)].map((match) => match[1]);

    expect(given).toHaveLength(9);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("all shrink but the Age, the namespace the most, and the Remediation, the Activity and the Condition less than the others", () => {
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
    for (const name of [...columns.keys()].filter((column) => column !== "namespace")) {
      expect(shrinkOf("namespace"), name).toBeGreaterThan(shrinkOf(name));
    }
    for (const name of ["name", "namespace", "cluster", "targets", "unhealthy"]) {
      for (const kept of ["remediation", "activity", "condition"]) {
        expect(shrinkOf(kept), `${kept} and ${name}`).toBeLessThan(shrinkOf(name));
        expect(shrinkOf(kept), kept).toBeGreaterThan(0);
      }
    }
  });

  it("fit at their bases in a row of a window 1280 px wide, and at their smallest in one 1016 px wide, so that the list does not scroll sideways", () => {
    expect(sumOf([...columns.values()].map((column) => pixelsOf(column.basis))) + besideThem).toBeLessThanOrEqual(973);
    expect(sumOf([...columns.values()].map(smallestOf)) + besideThem).toBeLessThanOrEqual(709);
  });

  it.each([
    ["12 of 12 healthy", "targets", 115.8],
    ["Allowed 10 more", "remediation", 137],
  ])('hold "%s" whole at the basis of the column %s, from %s px', (_word, name, pixels) => {
    expect(pixelsOf(columns.get(name)?.basis)).toBeGreaterThanOrEqual(pixels);
  });

  it.each([
    ["1 of 4 healthy", "targets", 100],
    ["Not allowed", "remediation", 104.9],
    ["Degraded", "condition", 91.9],
  ])('hold "%s" whole at the smallest of the column %s too, from %s px', (_word, name, pixels) => {
    const column = columns.get(name);

    expect(column === undefined ? 0 : smallestOf(column)).toBeGreaterThanOrEqual(pixels);
  });
});

// The list of the drain rules has seven columns, which share the width of a row as those of the health checks do
// (SPEC-0013, P9; SPEC-0004, P7). The pixels from which a word is whole are those of its letters in Freelens 2.2.0, with
// the 16 px of padding of its cell and, for the title, the arrow of the sort.
describe("the columns of the list of the drain rules (SPEC-0013, P9; SPEC-0004, P7)", () => {
  const columns = columnsOf(readFileSync(join(RENDERER, "pages", "machine-drain-rules-page.module.scss"), "utf8"));
  const page = readFileSync(join(RENDERER, "pages", "machine-drain-rules-page-v1beta2.tsx"), "utf8");
  const besideThem = 16 + 16 + 55;
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

  it("have a rule each, for the class that the page gives them", () => {
    const given = [...page.matchAll(/className: styles\.(\w+) \}/g)].map((match) => match[1]);

    expect(given).toHaveLength(7);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("all shrink but the Age, the namespace the most, and the Behavior and the Machines less than the others", () => {
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
    for (const name of [...columns.keys()].filter((column) => column !== "namespace")) {
      expect(shrinkOf("namespace"), name).toBeGreaterThan(shrinkOf(name));
    }
    for (const name of ["name", "namespace", "order", "pods"]) {
      for (const kept of ["behavior", "machines"]) {
        expect(shrinkOf(kept), `${kept} and ${name}`).toBeLessThan(shrinkOf(name));
        expect(shrinkOf(kept), kept).toBeGreaterThan(0);
      }
    }
  });

  it("fit at their bases in a row of a window 1280 px wide, and at their smallest in one 1016 px wide, so that the list does not scroll sideways", () => {
    expect(sumOf([...columns.values()].map((column) => pixelsOf(column.basis))) + besideThem).toBeLessThanOrEqual(973);
    expect(sumOf([...columns.values()].map(smallestOf)) + besideThem).toBeLessThanOrEqual(709);
  });

  it.each([
    ["All of the namespace", "machines", 160],
    ["Drain Deleting 10m", "behavior", 165],
    ["Namespace", "namespace", 112],
  ])('hold "%s" whole at the basis of the column %s, from %s px', (_word, name, pixels) => {
    expect(pixelsOf(columns.get(name)?.basis)).toBeGreaterThanOrEqual(pixels);
  });

  it.each([
    ["WaitCompleted", "behavior", 125],
    ["12 Machines", "machines", 105],
    ["2 selectors", "pods", 84],
  ])('hold "%s" whole at the smallest of the column %s too, from %s px', (_word, name, pixels) => {
    const column = columns.get(name);

    expect(column === undefined ? 0 : smallestOf(column)).toBeGreaterThanOrEqual(pixels);
  });
});

// The list of the providers has ten columns, three of them of state (SPEC-0016, "The page and its list"). Its rows have
// no cell of a menu, so the room of a row here is its own: what its columns took in Freelens 2.2.0, 958 px in a window
// 1280 px wide and 701 px in one 1024 px wide (SPEC-0016, "Notes and deviations").
describe("the columns of the list of the providers (SPEC-0016, The page and its list; SPEC-0004, P7)", () => {
  const sheet = readFileSync(join(RENDERER, "pages", "providers-page.module.scss"), "utf8");
  const columns = columnsOf(sheet);
  const page = readFileSync(join(RENDERER, "pages", "providers-page.tsx"), "utf8");
  const room = { at1280: 958, at1024: 701 };
  const state = ["activity", "condition", "status"];
  const sumOf = (widths: number[]) => widths.reduce((sum, width) => sum + width, 0);
  const shrinkOf = (name: string) => columns.get(name)?.shrink ?? 0;

  it("have a rule each, for the class that the page gives them", () => {
    const head = /export const COLUMNS = \[([\s\S]*?)\n\] as const;/.exec(page)?.[1] ?? "";
    const given = [...head.matchAll(/className: styles\.(\w+)/g)].map((match) => match[1]);

    expect(given).toHaveLength(10);
    expect([...columns.keys()].sort()).toEqual(given.sort());
  });

  it("have a minimum each, at most the basis, and all shrink but the Age", () => {
    for (const [name, column] of columns) {
      expect(column.minWidth, name).toBeDefined();
      expect(pixelsOf(column.minWidth), name).toBeLessThanOrEqual(pixelsOf(column.basis));
    }
    for (const name of [...columns.keys()].filter((column) => column !== "age")) {
      expect(shrinkOf(name), name).toBeGreaterThan(0);
    }
    expect(columns.get("age")).toMatchObject({ grow: 0, shrink: 0 });
  });

  it("give their room the namespace first and the three of state last", () => {
    const others = [...columns.keys()].filter((column) => column !== "age" && !state.includes(column));

    for (const name of others) {
      if (name !== "namespace") expect(shrinkOf("namespace"), name).toBeGreaterThan(shrinkOf(name));
      for (const last of state) expect(shrinkOf(last), `${last} and ${name}`).toBeLessThan(shrinkOf(name));
    }
  });

  it("fit at their bases in a row of a window 1280 px wide, and at their smallest in one of a window 1024 px wide", () => {
    const bases = [...columns.values()].map((column) => pixelsOf(column.basis));

    expect(sumOf(bases)).toBeLessThanOrEqual(room.at1280);
    expect(sumOf([...columns.values()].map(smallestOf))).toBeLessThanOrEqual(room.at1024);
  });

  // The bases leave some room at 1280 px, which the columns share by their grow factors. A word needs that of its letters
  // and 16 px of the cell, and in a mark 14 px of the badge.
  it.each([
    ["control-plane-kubeadm", "name", 160],
    ["infrastructure-docker", "name", 147],
    ["Not recorded", "recordedBy", 98],
    ["Not available", "controller", 112],
    ["Unhealthy", "condition", 93],
  ])('hold "%s" whole in the column %s of a window 1280 px wide, from %s px', (_word, name, pixels) => {
    const all = [...columns.values()];
    const left = room.at1280 - sumOf(all.map((column) => pixelsOf(column.basis)));
    const column = columns.get(name);
    const part = (column?.grow ?? 0) / sumOf(all.map(({ grow }) => grow));

    expect(pixelsOf(column?.basis) + left * part).toBeGreaterThanOrEqual(pixels);
  });

  it("leave the table half of the page whatever the notices over it hold, which scroll (P11)", () => {
    const notices = declarationsOf(sheet, ".notices");

    expect(notices).toMatch(/max-height: 50%;/);
    expect(notices).toMatch(/overflow-y: auto;/);
  });

  // The table of the host scrolls inside the page, which keeps its header and its notices in place: each box from the
  // page to the table may shrink below its content.
  it.each([".page", ".list"])(
    "are in a table that scrolls in the height of %s, a flexible column that may shrink",
    (selector) => {
      const rule = declarationsOf(sheet, selector);

      expect(rule).toMatch(/display: flex;/);
      expect(rule).toMatch(/flex-direction: column;/);
      expect(rule).toMatch(/min-height: 0;/);
    },
  );
});

// The width, in pixels, of the narrowest column that a grid gives beside another, from
// `repeat(auto-fit, minmax(min(<n>px, 100%), 1fr))`, whose column alone is never wider than the grid.
function gridMinimumOf(declarations: string): number {
  const match = /grid-template-columns:\s*repeat\(auto-fit,\s*minmax\(min\((\d+)px,\s*100%\),\s*1fr\)\);/.exec(
    declarations,
  );

  if (match === null) throw new Error(`No minimum width of a column in: ${declarations}`);
  return Number(match[1]);
}

// What a rule takes in padding on its two sides across, in pixels, from its shorthand `padding: top right bottom left`.
function acrossPaddingOf(declarations: string): number {
  const match = /(?:^|\s)padding:\s*([^;]+);/.exec(declarations);

  if (match === null) throw new Error(`No padding in: ${declarations}`);

  const [top, right = top, , left = right] = match[1].trim().split(/\s+/);

  return pixelsOf(right) + pixelsOf(left);
}

// The rules of a stylesheet that give a width to a class alone, `.<class>` with nothing beside it in its last compound,
// and the classes that a view gives the cells of its tables of the host.
function widthsOfClassesAlone(text: string): string[] {
  const css = text.replace(/\/\/.*$/gm, "");
  const found: string[] = [];

  for (const match of css.matchAll(/([^{};]+)\{([^{}]*)/g)) {
    if (!/(?:^|\s)(?:flex(?:-basis|-grow|-shrink)?|width):/.test(match[2])) continue;
    for (const selector of match[1].split(",")) {
      const alone = /(?:^|\s)\.(\w+)$/.exec(selector.trim())?.[1];

      if (alone !== undefined) found.push(alone);
    }
  }
  return found;
}

function cellClassesOf(view: string): string[] {
  const cells = /<TableCell(?:\s+(?!className)[\w-]+=(?:"[^"]*"|\{[^{}]*\}))*\s+className=\{((?:[^{}]|\{[^{}]*\})*)\}/g;

  return [...view.matchAll(cells)].flatMap((match) =>
    [...match[1].matchAll(/\bstyles\.(\w+)/g)].map((each) => each[1]),
  );
}

// The host gives every cell of a table one width, with a rule of three classes, `.Table.autoSize .TableCell`
// (freelens:packages/core/src/renderer/components/table/table.scss:10-14, at v2.2.0): a rule of the class of a column
// alone, or of two, loses to it, and only its `min-width` counts. The tables of the overview were drawn so, every column
// as wide as the others, until the pictures of the demo showed it on 2026-12-30.
describe("the columns of the tables of the host that the views draw", () => {
  const views = readdirSync(RENDERER, { recursive: true, encoding: "utf8" })
    .filter((name) => name.endsWith(".tsx") && !name.endsWith(".test.tsx"))
    .map((name) => ({ name, code: readFileSync(join(RENDERER, name), "utf8") }))
    // A table with no `autoSize` has not that rule of the host.
    .filter(({ code }) => cellClassesOf(code).length > 0 && !/<Table\b[^>]*autoSize=\{false\}/.test(code));

  it("are found, those of the overview and of the details among them", () => {
    expect(views.map(({ name }) => name)).toEqual(
      expect.arrayContaining([
        join("details", "cluster-details-v1beta2.tsx"),
        join("details", "upgrade-button.tsx"),
        join("pages", "overview-page.tsx"),
      ]),
    );
  });

  it.each(views.map(({ name, code }) => [name, code]))(
    "of %s take their width from a rule that names the cell of the host too, which outweighs the one width of the host",
    (name, code) => {
      const sheet = /import styles from "(\.[^"]+\.module\.scss)";/.exec(code)?.[1] ?? "";
      const alone = widthsOfClassesAlone(readFileSync(join(RENDERER, name, "..", sheet), "utf8"));

      expect(cellClassesOf(code).filter((column) => alone.includes(column))).toEqual([]);
    },
  );
});

// The widths that a row gives its columns, by the rules of a flex line (CSS Flexible Box Layout, 9.7): the bases, then
// what is left or what is missing shared by the grow factors, or by the shrink factors times the bases, and a column that
// goes under its minimum is held at it while the others share again.
function widthsAt(
  row: readonly { grow: number; shrink: number; basis: string; minWidth?: string }[],
  room: number,
): number[] {
  const columns = row.map(({ grow, shrink, basis, minWidth }) => ({
    grow,
    shrink,
    basis: pixelsOf(basis),
    floor: minWidth === undefined ? 0 : pixelsOf(minWidth),
  }));
  const held = new Map<number, number>();

  for (;;) {
    const free = columns.filter((_column, index) => !held.has(index));
    const sum = (of: (column: (typeof columns)[number]) => number) => free.reduce((all, column) => all + of(column), 0);
    const left = room - [...held.values()].reduce((all, width) => all + width, 0) - sum(({ basis }) => basis);
    const parts = left >= 0 ? sum(({ grow }) => grow) : sum(({ shrink, basis }) => shrink * basis);
    const widths = columns.map(({ grow, shrink, basis }, index) => {
      if (held.has(index)) return held.get(index) as number;
      return parts === 0 ? basis : basis + (left * (left >= 0 ? grow : shrink * basis)) / parts;
    });
    const under = columns.flatMap(({ floor }, index) => (!held.has(index) && widths[index] < floor ? [index] : []));

    if (under.length === 0) return widths;
    for (const index of under) held.set(index, columns[index].floor);
  }
}

// The three tables of the parts, each with the narrowest width that a window gives it. "Why" and "What is changing" lie
// in the grid of the parts, side by side where each has 520 px, and else one under the other over the whole row, and a
// part takes 1em of padding on each side of its table, 14 px each at 14 px to the em: 520 - 2 * 14 = 492 px, both read
// from the stylesheet. The whole row is 673 px in a window 1024 px wide, as for the list of the overview (above), so the
// providers have 645 px there, and in a page made narrower by a wide sidebar the columns fit down to 412 px.
describe("the tables of the parts of the overview (SPEC-0006, P8 to P10)", () => {
  const overview = readFileSync(join(RENDERER, "pages", "overview-page.module.scss"), "utf8");
  const page = readFileSync(join(RENDERER, "pages", "overview-page.tsx"), "utf8");
  const columns = partColumnsOf(overview);
  const padding = acrossPaddingOf(declarationsOf(overview, ".part"));
  // The classes of the cells of the head of a table, one for each column, in the order in which the page draws them.
  const drawnIn = (id: string) => {
    const head = new RegExp(`tableId="${id}">\\s*<TableHead>([\\s\\S]*?)</TableHead>`).exec(page)?.[1] ?? "";

    return [...head.matchAll(/className=\{styles\.(\w+)\}/g)].map((match) => match[1]);
  };
  const ruleOf = (name: string) => {
    const column = columns.get(name);

    if (column === undefined) throw new Error(`No rule for the column ${name}`);
    return column;
  };
  const why = "capi-overview-why";
  const changes = "capi-overview-changes";
  const providers = "capi-overview-providers";

  it.each([
    [why, ["kind", "health", "restsOn", "number", "number"]],
    [changes, ["cluster", "activityPart", "since", "through"]],
    [providers, ["provider", "type", "version", "namespace", "number", "contract", "controller", "number"]],
  ])("draw in %s the columns that the cases below add up", (id, names) => {
    expect(drawnIn(id)).toEqual(names);
  });

  // The page would scroll its table inside itself otherwise (P8 to P10).
  it.each([
    [why, 440],
    [changes, 440],
    [providers, 673],
  ])("hold the columns of %s, at their smallest, in the table of a page %s px wide", (id, part) => {
    const smallest = drawnIn(id).map((name) => smallestOf(ruleOf(name)));

    expect(smallest.reduce((sum, width) => sum + width, 0)).toBeLessThanOrEqual(part - padding);
  });

  it("keep the room of their columns of state, 10em, which give theirs after the others", () => {
    for (const [id, name] of [
      [why, "health"],
      [changes, "activityPart"],
      [providers, "controller"],
    ]) {
      expect(smallestOf(ruleOf(name)), name).toBeGreaterThanOrEqual(140);
      for (const other of drawnIn(id).filter((column) => column !== name && column !== "number")) {
        expect(ruleOf(name).shrink, `${name} and ${other}`).toBeLessThan(ruleOf(other).shrink);
      }
    }
  });

  // The pixels from which a cell shows a text whole: its letters at 14 px, and 16 px of the cell, and in a mark 15 px of
  // the badge. "Why" and "What is changing" have 653 px each in a window 1728 px wide, that of the pictures of the
  // README, 508 px in the one that Freelens opens, 1440 px wide, where the state alone stays whole, and 645 px in one
  // 1024 px wide, one under the other; the providers have 902 px in one 1280 px wide.
  it.each([
    ["KubeadmControlPlane", why, "kind", 157, 653],
    ["KubeadmControlPlane", why, "kind", 157, 645],
    ["Unhealthy, in progress", why, "health", 168, 653],
    ["Unhealthy, in progress", why, "health", 168, 508],
    ["Unhealthy, in progress", why, "health", 168, 645],
    ["Clusters", why, "number", 68, 653],
    ["Clusters", why, "number", 68, 412],
    ["Scaling down 3m11s", changes, "activityPart", 160, 653],
    ["Scaling down 3m11s", changes, "activityPart", 160, 508],
    ["Scaling down 3m11s", changes, "activityPart", 160, 645],
    ["2026-12-30T16:16:00Z", changes, "since", 157, 653],
    ["2026-12-30T16:16:00Z", changes, "since", 157, 645],
    ["control-plane-kubeadm", providers, "provider", 164, 902],
    ["v1beta2, v1beta1", providers, "contract", 123, 902],
    ["Clusters", providers, "number", 68, 902],
    ["Clusters", providers, "number", 68, 645],
  ])(
    'show "%s" whole in %s, column %s, which needs %s px, where the table has %s px',
    (_text, id, name, pixels, room) => {
      const drawn = drawnIn(id);

      expect(widthsAt(drawn.map(ruleOf), room)[drawn.indexOf(name)]).toBeGreaterThanOrEqual(pixels);
    },
  );

  it("give what a group rests on, the longest text of Why, more than any other column of a wide table", () => {
    const drawn = drawnIn(why);
    const widths = widthsAt(drawn.map(ruleOf), 653);

    expect(Math.max(...widths)).toBe(widths[drawn.indexOf("restsOn")]);
  });

  // A link longer than its column ended at the edge of its cell with no ellipsis, the cell of the host being a flex box.
  it("cut the part of the column Through with an ellipsis, as a name of a list", () => {
    const button = blockOf(overview, ".nameButton");

    expect(page).toMatch(
      /className=\{`\$\{styles\.nameButton\} \$\{styles\.door\}`\}\s*data-testid="capi-overview-change-through"/,
    );
    expect(button).toMatch(/max-width: 100%;/);
    expect(button).toMatch(/text-overflow: ellipsis;/);
  });
});

describe("the table of the plan of an upgrade in its confirmation (SPEC-0025, P6)", () => {
  const css = blockOf(readFileSync(join(RENDERER, "details", "upgrade-button.module.scss"), "utf8"), ".parts");
  const dialog = readFileSync(join(RENDERER, "writes", "action-dialog.module.scss"), "utf8");
  const pixelsIn = (declarations: string, pattern: RegExp) => Number(pattern.exec(declarations)?.[1]);
  const floor = pixelsIn(css, /^\s*min-width: (\d+)px;/);
  const basisOf = (name: string) =>
    pixelsOf(/flex: [\d.]+ [\d.]+ ([\d.]+em);/.exec(declarationsOf(css, `:global(.TableCell).${name}`))?.[1]);

  // The scroll bar of the content takes 16 px (measured in Freelens 2.2.0).
  it("fits in the dialog, beside its scroll bar, so that it does not scroll inside itself", () => {
    const width = pixelsIn(declarationsOf(dialog, ".dialog"), /(?:^|\s)width: (\d+)px;/);
    const side = pixelsIn(declarationsOf(dialog, ".content"), /padding: 0 (\d+)px 16px;/);

    expect(floor).toBeLessThanOrEqual(width - 2 * side - 16);
  });

  it("holds its columns in its smallest width, with the kind of a control plane, 141 px, and the title Machines, 62 px, each on one line", () => {
    expect(["part", "now", "machines", "happens"].reduce((sum, name) => sum + basisOf(name), 0)).toBeLessThanOrEqual(
      floor,
    );
    expect(basisOf("part")).toBeGreaterThanOrEqual(141 + 2 * 8);
    expect(basisOf("machines")).toBeGreaterThanOrEqual(62 + 2 * 8);
  });
});

describe("the table of the Clusters of a ClusterResourceSet in the details (SPEC-0014, P5)", () => {
  const css = blockOf(
    readFileSync(join(RENDERER, "details", "cluster-details.module.scss"), "utf8"),
    ".table.setClusters",
  );
  const view = readFileSync(join(RENDERER, "details", "cluster-resource-set-details.tsx"), "utf8");
  // The classes of the cells of its head, one for each column, in the order in which the view draws them.
  const head = /styles\.setClusters[\s\S]*?<TableHead[^>]*>([\s\S]*?)<\/TableHead>/.exec(view)?.[1] ?? "";
  const drawn = [...head.matchAll(/className=\{styles\.(\w+)\}/g)].map((match) => match[1]);
  const columnOf = (name: string) => {
    const body = declarationsOf(css, `:global(.TableCell).${name}`);
    const flex = /flex: [\d.]+ ([\d.]+) ([\d.]+em);/.exec(body);

    if (flex === null) throw new Error(`No width of the column ${name}`);

    const floor = /min-width: ([\d.]+em);/.exec(body)?.[1] ?? flex[2];

    return { shrink: Number(flex[1]), basis: pixelsOf(flex[2]), floor: pixelsOf(floor) };
  };

  it("holds every column in the details as they open, whose sections leave a table 660 px", () => {
    expect(drawn).toEqual(["partName", "reached", "applied", "lastTry"]);
    expect(drawn.reduce((sum, name) => sum + columnOf(name).basis, 0)).toBeLessThanOrEqual(660);
  });

  it("has as its floor, under which its box scrolls, the smallest widths of its columns", () => {
    const floor = pixelsOf(/^\s*min-width: ([\d.]+em);/.exec(css)?.[1]);

    expect(drawn.reduce((sum, name) => sum + columnOf(name).floor, 0)).toBe(floor);
    expect(columnOf("lastTry").shrink).toBe(0);
  });

  it("gives the resources of a Cluster the whole row", () => {
    expect(declarationsOf(css, ":global(.TableCell).setResources")).toContain("flex: 1 1 100%;");
  });
});
