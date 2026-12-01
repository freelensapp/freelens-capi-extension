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

/** A version of a definition, with the printer columns that the list of the host makes its columns from. */
export interface PrinterVersion {
  name: string;
  served: boolean;
  storage: boolean;
  additionalPrinterColumns?: { name: string; priority?: number }[];
}

/**
 * The fields that the columns of a list of the host come from: the scope of the definition on the first line, then one
 * line for each version, its name, whether it is served, whether it is stored, and its printer columns.
 */
export const PRINTER_FIELDS =
  'jsonpath={.spec.scope}{"\\n"}{range .spec.versions[*]}{.name}{"\\t"}{.served}{"\\t"}{.storage}{"\\t"}{.additionalPrinterColumns}{"\\n"}{end}';

/** What `PRINTER_FIELDS` printed, as the spec of the definition holds it. */
export function printerFieldsOf(printed: string): { scope: string; versions: PrinterVersion[] } {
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
