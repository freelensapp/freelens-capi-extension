// The README, which npm and the marketplace show, and docs/permissions.md, against the code and the files that they name
// (SPEC-0027, T2): the kinds and their versions, the writes, the two roles, the links and the pictures. Who installs the
// extension, or grants a role, reads the two and not the code.

import { existsSync, readFileSync, statSync } from "node:fs";
import { dirname, join } from "node:path";
import { load } from "js-yaml";
import { describe, expect, it } from "vitest";
import CapiRenderer from "../src/renderer";
import { ALLOWED_WRITES } from "../src/renderer/writes/cluster-writes";

import type { AllowedWrite } from "../src/renderer/writes/cluster-writes";

interface Model {
  readonly kind: string;
  readonly namespaced: boolean;
  readonly apiBase: string;
  readonly crd?: { readonly apiVersions: readonly string[]; readonly title?: string };
}

type Extension = new (manifest: { name: string }) => { readonly customResources: readonly Model[] };

interface Role {
  readonly rules: readonly {
    readonly apiGroups: readonly string[];
    readonly resources: readonly string[];
    readonly verbs: readonly string[];
  }[];
}

interface Section {
  readonly level: number;
  readonly title: string;
  readonly text: string;
}

type Row = Readonly<Record<string, string>>;

const root = join(import.meta.dirname, "..");
const README = "README.md";
const PERMISSIONS = "docs/permissions.md";

function read(file: string): string {
  return readFileSync(join(root, file), "utf8");
}

const readme = read(README);
const permissions = read(PERMISSIONS);

// Every model of the extension: the classes of `src/renderer/api/` that say where the objects of a kind are.
const modules = import.meta.glob<Record<string, unknown>>(
  ["../src/renderer/api/**/*.ts", "!../src/renderer/api/**/*.test.ts"],
  { eager: true },
);
const models = Object.values(modules)
  .flatMap((module) => Object.values(module))
  .filter((value) => typeof value === "function" && "apiBase" in value) as unknown as readonly Model[];

// The models of the kinds that have a page.
const { customResources } = new (CapiRenderer as unknown as Extension)({ name: "@freelensapp/capi-extension" });

// The document, as long as it was, with its blocks of code blank: nothing in them is a heading, a link or a picture.
function withoutCode(markdown: string): string {
  return markdown.replace(/^( *)```.*\n[^]*?^\1```$/gm, (block) => block.replace(/[^\n]/g, " "));
}

// Each heading with what is under it, up to the next one of its level or of a level above.
function sectionsOf(markdown: string): Section[] {
  const headings = [...withoutCode(markdown).matchAll(/^(#+) (.+)$/gm)];

  return headings.map(({ 1: marks, 2: title, index }, at) => {
    const next = headings.slice(at + 1).find((heading) => heading[1].length <= marks.length);

    return { level: marks.length, title, text: markdown.slice(index, next?.index) };
  });
}

function sectionOf(markdown: string, title: string): string {
  const section = sectionsOf(markdown).find((candidate) => candidate.title === title);

  if (section === undefined) throw new Error(`No heading "${title}"`);
  return section.text;
}

// The rows of the tables of a text, each cell under the head of its column.
function rowsOf(markdown: string): Row[] {
  return (markdown.match(/(?:^\|.*\|$\n?)+/gm) ?? []).flatMap((table) => {
    const [head, , ...rows] = table
      .trim()
      .split("\n")
      .map((line) => line.split("|").slice(1, -1))
      .map((cells) => cells.map((cell) => cell.trim()));

    return rows.map((cells) => Object.fromEntries(head.map((name, column) => [name, cells[column]])));
  });
}

function codeOf(cell: string): string[] {
  return [...cell.matchAll(/`([^`]+)`/g)].map(([, code]) => code);
}

// A resource as `kubectl auth can-i` takes it: `clusters.cluster.x-k8s.io`, and `events` of the core group.
function placeOf(resource: string, group: string): string {
  return group === "" ? resource : `${resource}.${group}`;
}

function placeOfModel({ apiBase }: Model): string {
  const [, , group, , plural] = apiBase.split("/");

  return placeOf(plural, group);
}

// What the role under a heading of the README grants, a line for each verb on each resource.
function grantsOf(title: string): string[] {
  const [, yaml] = /^```yaml\n([^]*?)^```$/m.exec(sectionOf(readme, title)) ?? [];

  return (load(yaml) as Role).rules.flatMap(({ apiGroups, resources, verbs }) =>
    apiGroups.flatMap((group) =>
      resources.flatMap((resource) => verbs.map((verb) => `${verb} ${placeOf(resource, group)}`)),
    ),
  );
}

describe('"Supported APIs" of the README', () => {
  const groups = sectionsOf(sectionOf(readme, "Supported APIs")).filter(({ level }) => level === 3);

  it("names every kind that the extension has a model of, with its version and its scope, and no other", () => {
    const named = groups.flatMap(({ title, text }) =>
      rowsOf(text).map((row) => `${title}/${row["API Version"]} ${codeOf(row.Kind)} ${row.Scope}`),
    );
    const modeled = models.flatMap(({ kind, namespaced, crd }) =>
      (crd?.apiVersions ?? []).map((version) => `${version} ${kind} ${namespaced ? "Namespaced" : "Cluster"}`),
    );

    expect(named.toSorted()).toEqual(modeled.toSorted());
  });

  it("names the page of every kind of customResources, by its title, and a page of no other kind", () => {
    const paged = groups
      .flatMap(({ text }) => rowsOf(text))
      .map(({ Kind, Description }) => [codeOf(Kind), /^The page "([^"]+)"/.exec(Description)?.[1]])
      .filter(([, title]) => title !== undefined)
      .map(([kind, title]) => `${kind}: ${title}`);

    expect(paged.toSorted()).toEqual(customResources.map(({ kind, crd }) => `${kind}: ${crd?.title}`).toSorted());
  });
});

describe("the writes in the README", () => {
  // What main does with the kubeconfig of a Cluster writes to no cluster (SPEC-0022), and has no row.
  const lines = ALLOWED_WRITES.filter(({ verb }) => verb !== "kubeconfig");

  function isCheckOnly(line: AllowedWrite): boolean {
    return line.verb === "patch" && line.checkOnly === true;
  }

  // A field as the table says it: `/spec/rollout/after` is `spec.rollout.after`, and one below `<n>` is of one entry.
  function fieldOf(path: string): string {
    const [, annotation] = /^\/metadata\/annotations\/(.+)$/.exec(path) ?? [];
    const [list, member] = path.split("/<n>/").map((part) => `\`${part.replace(/^\//, "").replaceAll("/", ".")}\``);

    if (annotation !== undefined) return `the annotation \`${annotation.replaceAll("~1", "/")}\``;
    return member === undefined ? list : `${member} of one entry of ${list}`;
  }

  function sentByLine(line: AllowedWrite): string[] {
    const place = placeOf(line.resource, line.group);

    switch (line.verb) {
      case "patch":
        return (line.to ?? [""])
          .map((to) => (to === null ? ", taken away" : to && `, set to \`${String(to)}\``))
          .map((change) => `patch ${place} ${fieldOf(line.path)}${change}`);
      case "annotate":
        return [`patch ${place} the annotation \`${line.key}\``];
      default:
        return [`${line.verb} ${place}`];
    }
  }

  function sentByRow({ Group, Resource, Verb, Field }: Row): string[] {
    const isOfAnyProvider = Group.endsWith("or that of another provider") && Resource.endsWith("of another provider");
    const places = [placeOf(codeOf(Resource)[0], codeOf(Group)[0]), ...(isOfAnyProvider ? [placeOf("*", "*")] : [])];
    const [verb] = codeOf(Verb);
    const [fields, words = ""] = Field.split(", ");
    const change = words.includes("taken away") ? ", taken away" : words.startsWith("set to ") ? `, ${words}` : "";

    return places.flatMap((place) =>
      verb === "patch"
        ? fields.split(" and ").map((field) => `patch ${place} ${field.replace(/^The /, "the ")}${change}`)
        : [`${verb} ${place}`],
    );
  }

  it('have in the table "Write" the lines of ALLOWED_WRITES, and a dry run of nothing else', () => {
    const rows = rowsOf(sectionOf(readme, "What it writes"));
    const isDryRun = ({ Field }: Row) => Field.includes(", as a dry run alone");
    const written = rows.filter((row) => !isDryRun(row)).flatMap(sentByRow);
    const checked = rows.filter(isDryRun).flatMap(sentByRow);
    const allowed = lines.filter((line) => !isCheckOnly(line)).flatMap(sentByLine);

    expect(written.toSorted()).toEqual(allowed.toSorted());
    // A dry run is that of a write above, or of a line that is never written.
    expect(checked.filter((check) => !allowed.includes(check)).toSorted()).toEqual(
      lines.filter(isCheckOnly).flatMap(sentByLine).toSorted(),
    );
  });

  it("need the verbs that the role of the actions grants, and no other", () => {
    const needed = lines
      .filter(({ resource }) => resource !== "*")
      .map(({ verb, resource, group }) => `${verb === "annotate" ? "patch" : verb} ${placeOf(resource, group)}`);

    expect(grantsOf("The role of the actions").toSorted()).toEqual([...new Set(needed)].toSorted());
  });
});

describe("the role of the README that reads every view", () => {
  const grants = grantsOf("The role that reads every view").map((grant) => ({ grant, place: grant.split(" ")[1] }));
  // What no table of docs/permissions.md names: what Freelens itself lists, and the kinds of the infrastructure
  // provider, which are known only at run time.
  const beside = ["namespaces", "customresourcedefinitions.apiextensions.k8s.io", "*.infrastructure.cluster.x-k8s.io"];

  it("covers every kind that the extension has a model of, the events, and nothing that no view needs", () => {
    const places = new Set(grants.map(({ place }) => place));

    expect([...places].toSorted()).toEqual([...models.map(placeOfModel), "events", ...beside].toSorted());
  });

  it("grants the verbs that docs/permissions.md gives for each resource, view by view", () => {
    const views = sectionsOf(sectionOf(permissions, "What each view reads")).filter(({ level }) => level === 3);
    const asked = views.flatMap(({ text }) => {
      const verbs = ["get", "list", "watch"].filter((verb) => text.includes(`\`${verb}\``));

      return rowsOf(text)
        .filter(({ Group }) => Group !== "the group of each provider")
        .flatMap((row) =>
          codeOf(row.Resources ?? row.Resource).map((resource) => placeOf(resource, codeOf(row.Group)[0] ?? "")),
        )
        .flatMap((place) => verbs.map((verb) => ({ grant: `${verb} ${place}`, place })));
    });
    // Which the README gives apart: a Node is in the workload cluster, and a tenant needs the Kamaji extension.
    const apart = ["nodes", "tenantcontrolplanes.kamaji.clastix.io"];

    expect(new Set(grants.filter(({ place }) => !beside.includes(place)).map(({ grant }) => grant))).toEqual(
      new Set(asked.filter(({ place }) => !apart.includes(place)).map(({ grant }) => grant)),
    );
  });
});

describe("the README on npm", () => {
  it("is under the 65,536 bytes that npm keeps of it", () => {
    expect(statSync(join(root, README)).size).toBeLessThan(65_536);
  });
});

describe.each([README, PERMISSIONS])("the links and the pictures of %s", (file) => {
  const text = withoutCode(read(file));

  // The id that GitHub gives each heading, with a number after it when one before has the same.
  function idsOf(markdown: string): string[] {
    const ids = sectionsOf(markdown).map(({ title }) =>
      title
        .toLowerCase()
        .replace(/[^\p{L}\p{N}_ -]/gu, "")
        .replaceAll(" ", "-"),
    );

    return ids.map((id, at) => {
      const before = ids.slice(0, at).filter((other) => other === id).length;

      return before === 0 ? id : `${id}-${before}`;
    });
  }

  it("go to a file and to a heading that are there, unless they leave the repository", () => {
    const targets = [...text.matchAll(/\]\(([^)\s]+)|\b(?:href|src)="([^"]+)"/g)]
      .map(([, markdown, html]) => markdown ?? html)
      .filter((target) => !/^[a-z][a-z+.-]*:/i.test(target));
    const broken = targets.filter((target) => {
      const [path, id] = target.split("#");
      const named = path === "" ? file : join(dirname(file), path);

      return !existsSync(join(root, named)) || (id !== undefined && !idsOf(read(named)).includes(id));
    });

    expect(targets).not.toEqual([]);
    expect(broken).toEqual([]);
  });

  it("have an alternative text for every picture", () => {
    const pictures = [...text.matchAll(/!\[([^\]]*)\]\([^)]*\)|<img\b[^>]*>/g)].map(([picture, alternative]) => ({
      picture,
      alternative: alternative ?? /\balt="([^"]*)"/.exec(picture)?.[1] ?? "",
    }));

    expect(pictures.filter(({ alternative }) => alternative.trim() === "")).toEqual([]);
  });
});
