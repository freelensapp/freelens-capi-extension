import { describe, expect, it } from "vitest";
import {
  CONTRACT_FIELDS,
  contractFieldsOf,
  PRINTER_FIELDS,
  printerFieldsOf,
} from "../integration/__tests__/definition-fields";

// What the sessions read of a definition with no schema (SPEC-0028, "Notes and deviations", the third pull request).
// The texts are what kubectl 1.36 printed for each template, read with no cluster, from a definition written for the
// purpose, and, for the TenantControlPlane, from the definition of the chart of Kamaji at its pin, cut to its first
// printer columns here.

describe("the fields of a definition that the columns of a list of the host come from", () => {
  it("asks for the scope and, of each version, its name, whether it is served and stored, and its printer columns", () => {
    expect(PRINTER_FIELDS).toBe(
      'jsonpath={.spec.scope}{"\\n"}{range .spec.versions[*]}{.name}{"\\t"}{.served}{"\\t"}{.storage}{"\\t"}{.additionalPrinterColumns}{"\\n"}{end}',
    );
    // No schema, the part of a definition that makes its size.
    expect(PRINTER_FIELDS).not.toMatch(/schema|openAPIV3Schema|json$/);
  });

  it("reads two versions, one with printer columns and one with none", () => {
    const printed = [
      "Namespaced",
      'v1beta1\ttrue\tfalse\t[{"jsonPath":".status.ready","name":"Ready","type":"string"},{"jsonPath":".metadata.creationTimestamp","name":"Age","type":"date"}]',
      "v1beta2\ttrue\ttrue\t",
      "",
    ].join("\n");

    expect(printerFieldsOf(printed)).toEqual({
      scope: "Namespaced",
      versions: [
        {
          name: "v1beta1",
          served: true,
          storage: false,
          additionalPrinterColumns: [
            { jsonPath: ".status.ready", name: "Ready", type: "string" },
            { jsonPath: ".metadata.creationTimestamp", name: "Age", type: "date" },
          ],
        },
        { name: "v1beta2", served: true, storage: true },
      ],
    });
  });

  it("reads the definition of the TenantControlPlane, its one version with its printer columns, a priority among them", () => {
    const printed =
      'Namespaced\nv1alpha1\ttrue\ttrue\t[{"description":"Kubernetes version","jsonPath":".spec.kubernetes.version","name":"Version","type":"string"},{"description":"The actual installed Kubernetes version from status","jsonPath":".status.kubernetesResources.version.version","name":"Installed Version","type":"string"},{"jsonPath":".status.x","name":"Wide","priority":1,"type":"string"}]\n';
    const { scope, versions } = printerFieldsOf(printed);

    expect(scope).toBe("Namespaced");
    expect(versions).toHaveLength(1);
    expect(versions[0]).toMatchObject({ name: "v1alpha1", served: true, storage: true });
    expect(versions[0].additionalPrinterColumns?.map((column) => [column.name, column.priority])).toEqual([
      ["Version", undefined],
      ["Installed Version", undefined],
      ["Wide", 1],
    ]);
  });

  it("reads a cluster-scoped definition with a version that is neither served nor stored", () => {
    expect(printerFieldsOf("Cluster\nv1\tfalse\tfalse\t\n")).toEqual({
      scope: "Cluster",
      versions: [{ name: "v1", served: false, storage: false }],
    });
  });

  it("keeps a tab inside a description of a printer column, which JSON writes escaped, in its column", () => {
    const printed = 'Namespaced\nv1\ttrue\ttrue\t[{"description":"a\\tb","name":"Tabbed"}]\n';

    expect(printerFieldsOf(printed).versions[0].additionalPrinterColumns).toEqual([
      { description: "a\tb", name: "Tabbed" },
    ]);
  });

  it("refuses an answer with no scope, as that of a definition that is not there", () => {
    expect(() => printerFieldsOf("")).toThrow(/printed no scope/);
    expect(() => printerFieldsOf("\n")).toThrow(/printed no scope/);
  });
});

describe("the fields by which a session opens the details of the host of an object of a provider", () => {
  it("asks for the plural and the label of the contract v1beta2", () => {
    expect(CONTRACT_FIELDS).toBe('jsonpath={.spec.names.plural}{"\\t"}{.metadata.labels.cluster\\.x-k8s\\.io/v1beta2}');
  });

  it("reads the plural and the versions of the label", () => {
    expect(contractFieldsOf("widgets\tv1beta1_v1beta2")).toEqual({ plural: "widgets", label: "v1beta1_v1beta2" });
    expect(contractFieldsOf("kamajicontrolplanes\tv1alpha2\n")).toEqual({
      plural: "kamajicontrolplanes",
      label: "v1alpha2",
    });
  });

  it("reads a definition with no label of that contract as an empty label, and refuses an answer with no plural", () => {
    expect(contractFieldsOf("tenantcontrolplanes\t")).toEqual({ plural: "tenantcontrolplanes", label: "" });
    expect(() => contractFieldsOf("")).toThrow(/printed no plural/);
  });
});
