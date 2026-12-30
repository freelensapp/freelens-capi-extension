import { Children, createElement, isValidElement } from "react";
import { describe, expect, it } from "vitest";
import {
  CONTRACT_FIELDS,
  contractFieldsOf,
  definitionOf,
  hostViewAt,
  keysRepeatedBy,
  PRINTER_FIELDS,
  printerFieldsOf,
  repeatedKeyOf,
} from "../integration/__tests__/definition-fields";

import type { PrinterVersion } from "../integration/__tests__/definition-fields";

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

// The views of the host that repeat a key, whose errors the sessions leave out (docs/development/TESTING.md, "The keys
// that the host repeats"): the definitions
// are written for the purpose, one with the two columns `Available` of a MachineDeployment at `v1beta2`.
describe("the view of the host that an address shows", () => {
  const frame = "https://0123.renderer.freelens.app:9080";
  const object = "/apis/cluster.x-k8s.io/v1beta2/namespaces/default/machinedeployments/md-0";
  const at = (path: string, details?: string) =>
    hostViewAt(`${frame}${path}${details === undefined ? "" : `?kube-details=${encodeURIComponent(details)}`}`);

  it("is the list for a custom resource, by its group and its plural", () => {
    const view = at("/crd/cluster.x-k8s.io/machinedeployments");

    expect(view).toEqual({ group: "cluster.x-k8s.io", plural: "machinedeployments" });
    expect(view && definitionOf(view)).toBe("machinedeployments.cluster.x-k8s.io");
  });

  it("is the details that are open, with the version of their object, over a page of the extension and over a list alike", () => {
    const details = { group: "cluster.x-k8s.io", version: "v1beta2", plural: "machinedeployments" };

    expect(at("/extension/freelensapp--capi-extension/clusters", object)).toEqual(details);
    expect(at("/crd/cluster.x-k8s.io/machines", object)).toEqual(details);
    expect(at("/crd/definitions", "/apis/example.com/v1/widgets/one")).toEqual({
      group: "example.com",
      version: "v1",
      plural: "widgets",
    });
  });

  it("is none on another page, nor with the details of an object of the core group open, over a list too", () => {
    const pod = "/api/v1/namespaces/default/pods/one";

    expect(at("/extension/freelensapp--capi-extension/clusters")).toBeUndefined();
    expect(at("/crd/definitions")).toBeUndefined();
    expect(at("/pods", pod)).toBeUndefined();
    expect(at("/crd/cluster.x-k8s.io/machinedeployments", pod)).toBeUndefined();
  });
});

describe("the key that an error of a repeated key names", () => {
  // The words of React 19.3, which the console gives with the key after them.
  const said = (key: string | null) =>
    "Encountered two children with the same key, `%s`. Keys should be unique so that components maintain their identity " +
    "across updates. Non-unique keys may cause children to be duplicated and/or omitted \u2014 the behavior is " +
    `unsupported and could change in a future version. ${key}`;

  it("is the name of the column in the details of the host, whose rows are given alone", () => {
    expect(repeatedKeyOf(said("Available"))).toBe("Available");
    expect(repeatedKeyOf(said("Control Plane Ready"))).toBe("Control Plane Ready");
  });

  it("is the same name in the list, where the table of Freelens takes the heads of an array beside others", () => {
    const heads = ["Available", "Control Plane Ready"].map((key) => createElement("div", { key }));
    const keys = Children.toArray([undefined, heads]).map((head) => (isValidElement(head) ? head.key : null));

    expect(keys).toEqual([".1:$Available", ".1:$Control Plane Ready"]);
    expect(keys.map((key) => repeatedKeyOf(said(key)))).toEqual(["Available", "Control Plane Ready"]);
  });

  it("is none in any other message", () => {
    expect(repeatedKeyOf('Each child in a list should have a unique "key" prop. Available')).toBeUndefined();
    expect(repeatedKeyOf(`Warning: ${said("Available")}`)).toBeUndefined();
  });
});

describe("the keys that a view of the host repeats", () => {
  const list = { group: "example.com", plural: "widgets" };
  const details = (version: string) => ({ ...list, version });
  const version = (name: string, columns: readonly (string | [string, number])[], change = {}): PrinterVersion => ({
    ...{ name, served: true, storage: true },
    additionalPrinterColumns: columns.map((column) =>
      typeof column === "string" ? { name: column } : { name: column[0], priority: column[1] },
    ),
    ...change,
  });
  const namespaced = (...versions: PrinterVersion[]) => ({ scope: "Namespaced", versions });

  it("are the columns of one name of the version that it draws, in the list and in the details", () => {
    const definition = namespaced(
      version("v1beta1", ["Cluster", "Phase"], { storage: false }),
      version("v1beta2", ["Cluster", "Available", "Desired", "Available", "Age"]),
    );

    expect(keysRepeatedBy(definition, list)).toEqual(["Available"]);
    expect(keysRepeatedBy(definition, details("v1beta2"))).toEqual(["Available"]);
    // The details of an object draw the columns of its own version, not those of the list.
    expect(keysRepeatedBy(definition, details("v1beta1"))).toEqual([]);
  });

  it("hold a column of a priority above 0 in the details alone, which the list does not draw", () => {
    const definition = namespaced(version("v1", ["Ready", ["Ready", 1], ["Wide", 10], ["Wide", 10]]));

    expect(keysRepeatedBy(definition, list)).toEqual([]);
    expect(keysRepeatedBy(definition, details("v1"))).toEqual(["Ready", "Wide"]);
  });

  it("hold the keys of the columns that the list has of its own, which the details do not", () => {
    const definition = namespaced(version("v1", ["name", "namespace", "age", "Age", "Age"]));

    expect(keysRepeatedBy(definition, list)).toEqual(["name", "namespace"]);
    expect(keysRepeatedBy({ ...definition, scope: "Cluster" }, list)).toEqual(["name"]);
    expect(keysRepeatedBy(definition, details("v1"))).toEqual([]);
  });

  it("are those of the served version of the highest priority when the stored one is not served, or when the definition does not list that of the object", () => {
    const definition = namespaced(
      version("v1alpha3", ["Alpha", "Alpha"], { storage: false }),
      version("v1beta1", ["Beta", "Beta"], { storage: false }),
      version("v1", ["Stored", "Stored"], { served: false }),
    );

    expect(keysRepeatedBy(definition, list)).toEqual(["Beta"]);
    expect(keysRepeatedBy(definition, details("v2"))).toEqual(["Beta"]);
    expect(keysRepeatedBy(namespaced(), list)).toEqual([]);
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
