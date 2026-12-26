/**
 * Copyright (c) Freelens Authors. All rights reserved.
 * Licensed under MIT License. See LICENSE in root directory for more information.
 */

// What the sessions read of a definition, and how they ask kubectl for those fields alone, as pure data and functions,
// which their unit test checks with no cluster: a definition printed whole carries its schema, most of its size, that
// of the TenantControlPlane of Kamaji some 1.1 MB, where a session needs a few fields. Each template is the `--output`
// of one `kubectl get customresourcedefinition <name>`, and its parser reads what that request prints: kubectl writes a
// text as it is, and a list as JSON, on one line. Its name does not match `*.tests.ts`, so Vitest does not collect it
// as a session.

/** A version of a definition, with the printer columns that the host makes the columns of its list from. */
export interface PrinterVersion {
  name: string;
  served: boolean;
  storage: boolean;
  additionalPrinterColumns?: { name: string; priority?: number }[];
}

/** What the host makes its views of a custom resource from: the scope and the versions of its definition. */
export interface PrinterFields {
  scope: string;
  versions: PrinterVersion[];
}

/**
 * The fields that the columns of a list of the host come from, and the rows of its details: the scope of the definition
 * on the first line, then one line for each version, its name, whether it is served, whether it is stored, and its
 * printer columns.
 */
export const PRINTER_FIELDS =
  'jsonpath={.spec.scope}{"\\n"}{range .spec.versions[*]}{.name}{"\\t"}{.served}{"\\t"}{.storage}{"\\t"}{.additionalPrinterColumns}{"\\n"}{end}';

/** What `PRINTER_FIELDS` printed, as the spec of the definition holds it. */
export function printerFieldsOf(printed: string): PrinterFields {
  const [scope = "", ...lines] = printed.split("\n");

  if (scope.trim() === "") {
    throw new Error(`The definition printed no scope: ${JSON.stringify(printed.slice(0, 200))}`);
  }
  return {
    scope: scope.trim(),
    versions: lines
      .filter((line) => line.trim() !== "")
      .map((line) => {
        const [name = "", served = "", storage = "", ...rest] = line.split("\t");
        const columns = rest.join("\t").trim();

        return {
          name,
          served: served === "true",
          storage: storage === "true",
          ...(columns === ""
            ? {}
            : { additionalPrinterColumns: JSON.parse(columns) as { name: string; priority?: number }[] }),
        };
      }),
  };
}

/**
 * A view that the host makes from the definition of a custom resource: its list, or the details of one object, in the
 * version that the address of the object names.
 */
export interface HostView {
  readonly group: string;
  readonly plural: string;
  readonly version?: string;
}

/** The name of the definition that a view of the host is made from. */
export function definitionOf({ group, plural }: HostView): string {
  return `${plural}.${group}`;
}

// The path of the list of the host for a custom resource, and the address of an object of an API group in the API.
const LIST_PATH = /^\/crd\/([^/]+)\/([^/]+)$/;
const OBJECT_PATH = /^\/apis\/([^/]+)\/([^/]+)\/(?:namespaces\/[^/]+\/)?([^/]+)\/[^/]+$/;

/**
 * The view of the host that the frame of a cluster shows at an address: the details of an object of an API group, when
 * they are open (`kube-details`), over whichever page; else the list for a custom resource, `/crd/<group>/<plural>`;
 * nothing at any other address.
 */
export function hostViewAt(address: string): HostView | undefined {
  const { pathname, searchParams } = new URL(address);
  const details = searchParams.get("kube-details");

  if (details !== null) {
    const object = OBJECT_PATH.exec(details);

    return object === null ? undefined : { group: object[1], version: object[2], plural: object[3] };
  }

  const list = LIST_PATH.exec(pathname);

  return list === null ? undefined : { group: list[1], plural: list[2] };
}

/**
 * The key that React names at the end of its error of a repeated key, as the host wrote it, or nothing for any other
 * message. The details of the host give their rows alone, so it is the name of the column there; the list gives its
 * heads to the table of Freelens, which takes them with `React.Children.toArray`, and that puts the place of the head
 * before its key, `.1:$Available`.
 */
export function repeatedKeyOf(message: string): string | undefined {
  const [, key] = /^Encountered two children with the same key, `%s`\. .*\. (\S.*)$/.exec(message) ?? [];

  return key?.replace(/^\.[^$]*\$/, "");
}

/**
 * The order of two versions of a definition by the priority that Kubernetes gives them, highest first: a version named
 * as `v1`, `v1beta2` or `v1alpha3` before any other, GA before beta before alpha, then the higher major and minor
 * version; any other name after them, by its code units.
 */
function byVersionPriority(left: string, right: string): number {
  const rank = (name: string) => {
    const match = /^v(\d+)(?:(alpha|beta)(\d+))?$/.exec(name);

    return match && [{ alpha: 0, beta: 1 }[match[2] ?? ""] ?? 2, Number(match[1]), Number(match[3] ?? 0)];
  };
  const [a, b] = [rank(left), rank(right)];

  if (a && b) {
    return b[0] - a[0] || b[1] - a[1] || b[2] - a[2];
  }

  if (a || b) {
    return a ? -1 : 1;
  }

  return left < right ? -1 : left > right ? 1 : 0;
}

/**
 * The keys that a view of the host gives two of its columns or rows, or more, as the host makes them from the
 * definition. The list has the name, the namespace of a namespaced resource, the printer columns of the version that it
 * reads, the stored one when it is served, else the served one of the highest priority, without those of a priority
 * above 0, which it shows in the details, and without an age, and the age. The details of an object have the printer
 * columns of its version, or, when the definition does not list it, of the version that the list reads, whatever their
 * priority, without an age (freelens:packages/core/src/renderer/components/custom-resources/printer-columns.ts:14-31 at
 * v2.2.0).
 */
export function keysRepeatedBy({ scope, versions }: PrinterFields, view: HostView): string[] {
  const stored = versions.find((version) => version.storage);
  const [served] = versions
    .filter((version) => version.served)
    .sort((left, right) => byVersionPriority(left.name, right.name));
  const read = stored?.served ? stored : (served ?? stored);
  const shown = view.version === undefined ? read : (versions.find(({ name }) => name === view.version) ?? read);
  const columns = (shown?.additionalPrinterColumns ?? []).filter(({ name }) => name.toLowerCase() !== "age");
  const keys =
    view.version === undefined
      ? [
          "name",
          ...(scope === "Namespaced" ? ["namespace"] : []),
          ...columns.filter(({ priority }) => !priority).map(({ name }) => name),
          "age",
        ]
      : columns.map(({ name }) => name);

  return [...new Set(keys.filter((key, index) => keys.indexOf(key) !== index))];
}

/**
 * The fields by which a session opens the details of the host of an object of a provider: the plural of its kind, and
 * the label of the contract `v1beta2` of its definition, which lists the versions of that contract.
 */
export const CONTRACT_FIELDS = 'jsonpath={.spec.names.plural}{"\\t"}{.metadata.labels.cluster\\.x-k8s\\.io/v1beta2}';

/** What `CONTRACT_FIELDS` printed: the plural, and the label, empty when the definition has none. */
export function contractFieldsOf(printed: string): { plural: string; label: string } {
  const [plural = "", label = ""] = printed.trim().split("\t");

  if (plural === "") {
    throw new Error(`The definition printed no plural: ${JSON.stringify(printed.slice(0, 200))}`);
  }
  return { plural, label };
}
